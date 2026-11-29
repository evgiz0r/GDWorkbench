// node tools/intentcheck.js check <intents.json> [--json]      -- does a scene / effect do what it was meant to? (fast, no picture)
// node tools/intentcheck.js shots <intents.json> [--out dir]    -- frames for the "vision" intents + a judge prompt (incl. the vibe)
// node tools/intentcheck.js put   <intents.json> <review.txt>   -- store a vision review's PASS / MISS per intent
// node tools/intentcheck.js show  <intents.json>                -- the stored result, mechanical + vision, and what still misses
//
// The self-iteration stage of the feature loop (FEATURES.md "Intent loop"; Evgeni 2026-11-28: "if you plan 3 demons chasing
// or whatever, you would be able to catch on your own somehow", and "part of the visuals is also understanding the vibe of
// the feature (quick, soft, long ...)"). A builder writes down what a scene must do BEFORE building it, as an intent list:
//   { "level": "levels/lab/x.gdlvl", "route": "optional solution.json", "vibe": "quick, menacing",
//     "intents": [
//       { "id": "three",  "say": "3 demons visible while they chase", "check": "visible", "groups": [101,102,103], "t0": 2, "t1": 8, "min": 3 },
//       { "id": "clear",  "say": "never covering the player",         "check": "clear",   "groups": [101,102,103], "blocks": 1.5 },
//       { "id": "chase",  "say": "they move the whole time",          "check": "moves",   "groups": [101], "t0": 2, "t1": 8, "units": 60 },
//       { "id": "dark",   "say": "demons read as dark silhouettes",   "check": "vision",  "t": [3, 6] } ] }
// Mechanical checks walk the level's own run 60 times a second with lib/vfx.js (moves, toggles, alpha, as the viewer draws it)
// in the camera window popin.js uses (6.5 blocks behind, 12 ahead, 8 up / down of the player):
//   visible  at least `min` of the groups shown (a member in view, not toggled off, alpha > 0.1) on `share` (0.8) of the samples
//   clear    no shown member of the groups within `blocks` (1.5) of the player's centre, ever in [t0, t1]
//   moves    each group's offset travels at least `units` (30) in [t0, t1]
//   hidden   none of the groups in view in [t0, t1] (a thing that must not show yet)
//   vision   only a picture can tell: frames at its times go to the visual judge with the vibe (tools/visualjudge.js's way)
// A builder calls require("./intentcheck.js").check(file | {level, path}, intents) inside its own loop: build -> check ->
// fix what misses -> again, and Evgeni sees only a version that passes (or the misses it could not fix, said plainly).
// Results: knowledge/intents/<base>.json, stamped with the level's version (a changed level shows them stale).
"use strict";
const fs = require("fs"), path = require("path"), cp = require("child_process");
const ROOT = path.join(__dirname, ".."), STORE = path.join(ROOT, "knowledge", "intents");
const TPS = 240, BACK = 6.5 * 30, AHEAD = 12 * 30, UPDOWN = 8 * 30;

function loadGD() { const io = require("./io.js"); io.GD.VFX = io.GD.VFX || require("../lib/vfx.js").VFX; return io; }

function routeOf(spec, levelStr, file) {
  if (spec.route) { const j = JSON.parse(fs.readFileSync(path.resolve(ROOT, spec.route), "utf8")); return (j.solution || j).events || []; }
  try { const s = require("./solutions.js").get(levelStr, true); if (s && s.events) return s.events; } catch (e) {}
  try { const w = {}; new Function("window", fs.readFileSync(path.join(ROOT, "viewer", "levels.js"), "utf8"))(w);
    const e = (w.GD_LEVELS || []).find(x => x.level === levelStr || (file && file.endsWith(x.file))); if (e && e.solution) return e.solution.events; } catch (e) {}
  return [];   // an auto level, or a ghost: no presses
}

// the level + its run: from a file, or straight from a builder ({level, path})
function prepare(src, spec = {}) {
  const { GD, readGdlvl } = loadGD();
  if (src && src.level && src.path) return { GD, level: src.level, path: src.path, name: src.name || "level", ver: src.ver || "" };
  const L = readGdlvl(path.resolve(ROOT, src)), w = GD.makeWorld(L.level.objects, L.level.header), run = GD.run(w, routeOf(spec, L.levelStr, src));
  return { GD, level: L.level, path: run.path || run, name: L.name, ver: require("./measures.js").verOf(L.levelStr), levelStr: L.levelStr };
}

function check(src, intents, spec = {}) {
  const { GD, level, path: P } = prepare(src, spec), V = GD.VFX.build(level, P, null), objs = level.objects, members = new Map();
  objs.forEach((q, i) => { if (V.trigIdx && V.trigIdx.has(i)) return; for (const g of V.groups[i] || []) { if (!members.has(g)) members.set(g, []); members.get(g).push(i); } });
  // where object i is drawn at state st: every group it is in adds its offset (as lib/vfx.js pose does); hidden if any group is off
  const at = (st, i) => { let dx = 0, dy = 0, a = 1; for (const g of V.groups[i] || []) { if (st.off[g]) return null; const v = st.offsets[g]; if (v) { dx += v[0]; dy += v[1]; } if (st.alpha[g] != null) a = Math.min(a, st.alpha[g]); }
    return a > 0.1 ? [objs[i].x + dx, objs[i].y + dy] : null; };
  const endT = (P.length - 1) / TPS, base = { col: {}, alpha: {}, zoom: 1 }, out = [];
  for (const it of intents) {
    const kind = it.check || "vision", r = { id: it.id, say: it.say, check: kind };
    if (kind === "vision") { r.pending = true; out.push(r); continue; }
    const gs = (it.groups || []).map(Number), t0 = it.t0 || 0, t1 = Math.min(it.t1 == null ? endT : it.t1, endT);
    const missing = gs.filter(g => !members.has(g)); if (missing.length) { r.pass = false; r.why = `no objects in group ${missing.join(", ")}`; out.push(r); continue; }
    let n = 0, okN = 0, worst = Infinity, worstT = null, seenT = null, travel = Object.fromEntries(gs.map(g => [g, 0])), last = {};
    for (let k = Math.round(t0 * TPS); k <= Math.round(t1 * TPS); k += TPS / 60) {
      const t = k / TPS, st = GD.VFX.stateAt(V, t, base), p = P[Math.min(k, P.length - 1)], px = GD.progressX ? GD.progressX(p) : p.x;
      let inView = 0; n++;
      for (const g of gs) {
        const ms = members.get(g), p0 = at(st, ms[0]);   // travel: where the group's first object is drawn
        if (p0 && last[g]) travel[g] += Math.hypot(p0[0] - last[g][0], p0[1] - last[g][1]); if (p0) last[g] = p0;
        let vis = false;
        for (const i of ms) { const q = at(st, i); if (!q) continue; const [x, y] = q;
          if (x > px - BACK && x < px + AHEAD && Math.abs(y - p.y) < UPDOWN) vis = true;
          const d = Math.hypot(x - px, y - p.y); if (d < worst) { worst = d; worstT = t; } }
        if (vis) { inView++; if (seenT == null) seenT = t; }
      }
      if (inView >= (it.min || gs.length)) okN++;
    }
    if (kind === "visible") { const share = n ? okN / n : 0; r.pass = share >= (it.share || 0.8); r.got = `${Math.round(share * 100)}% of the time ${it.min || gs.length}+ in view`; }
    else if (kind === "clear") { const lim = (it.blocks || 1.5) * 30; r.pass = worst >= lim; r.got = `closest ${(worst / 30).toFixed(2)} blocks` + (r.pass ? "" : ` at ${worstT.toFixed(2)} s`); }
    else if (kind === "moves") { const lim = it.units || 30, low = gs.filter(g => travel[g] < lim); r.pass = !low.length; r.got = gs.map(g => `g${g} ${Math.round(travel[g])} u`).join(", "); }
    else if (kind === "hidden") { r.pass = seenT == null; r.got = r.pass ? "never in view" : `in view at ${seenT.toFixed(2)} s`; }
    else { r.pass = false; r.why = "unknown check " + kind; }
    out.push(r);
  }
  return out;
}

// vision intents -> frames + one prompt that names each intent and the vibe
const PROMPT = (spec, vis) => `You are checking whether a Geometry Dash scene does what its builder intended. Level: ${spec.name || spec.level}.
The intended VIBE of this feature: ${spec.vibe || "(not given)"}. Judge the motion and look against that vibe too.
Each tile's yellow label is the level time. Check ONLY these intents, from what you can see:
${vis.map(i => `- ${i.id}: ${i.say} (frames at ${(i.t || []).join(", ")} s)`).join("\n")}
- vibe: does it feel ${spec.vibe || "as intended"}?
Answer one line per intent, exactly: <id> | PASS or MISS | <one short sentence on what you see>. No other lines.`;

function shots(file, opt = {}) {
  const spec = JSON.parse(fs.readFileSync(file, "utf8")), vis = spec.intents.filter(i => (i.check || "vision") === "vision");
  if (!vis.length) return { sheets: [], prompt: "", out: null };
  const { name, levelStr } = prepare(spec.level, spec), times = [...new Set(vis.flatMap(i => i.t || []))].sort((a, b) => a - b);
  const out = opt.out || path.join(ROOT, "local", "intents", path.basename(file, ".json")); fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out, { recursive: true });
  const job = path.join(out, "level.json"), fr = path.join(out, "frames");
  fs.writeFileSync(job, JSON.stringify({ name, level: levelStr, solution: { events: routeOf(spec, levelStr, spec.level) } }));
  cp.execFileSync(process.execPath, [path.join(__dirname, "shoot.js"), job, "--at", times.join(","), "--out", fr], { stdio: "inherit", windowsHide: true, env: Object.assign({}, process.env, { GDLM_HEAVY_NOSYNC: "1" }) });
  const sheets = cp.execFileSync(process.platform === "win32" ? "python" : "python3", [path.join(__dirname, "contactsheet.py"), fr, path.join(out, "sheet"), "--cols", "2", "--rows", "2", "--w", "960"], { encoding: "utf8", windowsHide: true }).trim().split(/\r?\n/).filter(Boolean);
  const prompt = PROMPT(Object.assign({ name }, spec), vis); fs.writeFileSync(path.join(out, "prompt.txt"), prompt);
  return { sheets, prompt, out };
}

function parseReview(text) {
  const r = {}; for (const ln of String(text).split(/\r?\n/)) { const m = /^\s*[-*]?\s*([\w-]+)\s*\|\s*(PASS|MISS)\s*\|\s*(.+)$/i.exec(ln); if (m) r[m[1]] = { pass: /pass/i.test(m[2]), got: m[3].trim() }; }
  return r;
}

const storeOf = file => path.join(STORE, path.basename(file, ".json") + ".json");
function save(file, results, extra = {}) {
  const spec = JSON.parse(fs.readFileSync(file, "utf8")), { ver } = prepare(spec.level, spec), p = storeOf(file);
  let old = {}; try { old = JSON.parse(fs.readFileSync(p, "utf8")); } catch (e) {}
  const byId = Object.fromEntries((old.ver === ver ? old.results || [] : []).map(r => [r.id, r]));
  for (const r of results) byId[r.id] = Object.assign(byId[r.id] || {}, r);
  const rec = Object.assign({ level: spec.level, vibe: spec.vibe || "", ver, at: new Date().toISOString().slice(0, 16) + "Z" }, extra, { results: Object.values(byId) });
  fs.mkdirSync(STORE, { recursive: true }); fs.writeFileSync(p, JSON.stringify(rec, null, 1) + "\n"); return rec;
}
const misses = rec => rec.results.filter(r => r.pass === false || r.pending);
const line = r => `${r.pending ? "…   " : r.pass ? "PASS" : "MISS"} ${r.id}: ${r.say || ""}${r.got ? " -- " + r.got : ""}${r.why ? " -- " + r.why : ""}`;

module.exports = { check, shots, parseReview, save, misses, PROMPT };

if (require.main === module) {
  const a = process.argv.slice(2), oi = k => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : null; }, [cmd, file] = a;
  if (!cmd || !file) { console.log(fs.readFileSync(__filename, "utf8").split("\n").filter(l => l.startsWith("//")).join("\n")); process.exit(1); }
  const spec = JSON.parse(fs.readFileSync(file, "utf8"));
  if (cmd === "check") { const res = check(spec.level, spec.intents, spec), rec = save(file, res);
    if (a.includes("--json")) console.log(JSON.stringify(rec)); else rec.results.forEach(r => console.log(line(r)));
    process.exit(res.some(r => r.pass === false) ? 2 : 0); }
  else if (cmd === "shots") { const r = shots(file, { out: oi("--out") });
    console.log(r.sheets.length ? r.sheets.join("\n") + "\nprompt: " + path.join(r.out, "prompt.txt") + "\nthen: node tools/intentcheck.js put " + file + " <answer.txt>" : "no vision intents"); }
  else if (cmd === "put") { const rv = parseReview(fs.readFileSync(a[2], "utf8"));
    const res = spec.intents.filter(i => (i.check || "vision") === "vision").map(i => Object.assign({ id: i.id, say: i.say, check: "vision", pending: false }, rv[i.id] || { pending: true }));
    if (rv.vibe) res.push(Object.assign({ id: "vibe", say: "feels " + (spec.vibe || "as intended"), check: "vision", pending: false }, rv.vibe));
    const rec = save(file, res, { model: oi("--model") || "haiku-5.5" }); rec.results.forEach(r => console.log(line(r))); }
  else if (cmd === "show") { let rec = null; try { rec = JSON.parse(fs.readFileSync(storeOf(file), "utf8")); } catch (e) {}
    if (!rec) { console.log("nothing stored: run check first"); process.exit(1); }
    const { ver } = prepare(spec.level, spec); if (rec.ver !== ver) console.log("STALE: the level changed since " + rec.at);
    rec.results.forEach(r => console.log(line(r))); console.log(`${misses(rec).length} open`); }
  else { console.error("unknown command " + cmd); process.exit(1); }
}
