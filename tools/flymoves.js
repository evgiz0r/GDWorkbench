// node tools/flymoves.js [--mains] [official:N ...] [level.gdlvl ...] [--gen [--types fly,my-mwz1s7po,flappy] [--seeds 4]]
//   [--out <dir>] [--write]  -- what MOVES a ship / ufo stretch is made of, along its route.
//   Evgeni 2026-12-05: "ship and UFO, they are still somewhat bland path finding corridors ... compared to some more unique
//   patterns needed usually ( not always ). ship is very very unique gameplay creator as its so dynamic and interacts with
//   everything". So a ship / ufo stretch is cut into moves (each ~0.5-1.5 s), named by what the player does there:
//     flip      a gravity portal taken (gravity flip pass)          mini     a mini size portal taken (time flown small: 'small')
//     speed     a speed portal taken                                kick     a pad / orb that throws the player
//     gate      a moving block / hazard close to the path           saw      a saw within 2 rows of the path
//     weave     the nearest wall swaps roof <-> floor 2+ times (pillars from both sides)
//     tunnel    a tight corridor (room <= 4 rows both sides) that bends little; zigzag: one that bends a lot
//     climb / dive  the path rises / falls 4+ rows in the chunk     ride     hugging a floor or roof (within 1 row)
//     open      7+ rows of room or an unbounded side                straight anything else (flat flight)
//   An event move (flip, mini, speed, kick, gate, saw) takes its columns first; the rest is cut into ~10-column chunks
//   named by their shape. Per stretch: the move list, distinct moves, the share of each, moves a second.
//   Streams one line per stretch to <out>/results.jsonl (default local/flymoves/) with a running summary.md (broad first:
//   every main, then the generators). Mains need the level files (node tools/setup.js on a computer with GD); --gen runs
//   anywhere. --write -> knowledge/fly_moves.json (numbers only). GENERATOR_ISSUES.md "Ship and ufo moves".
"use strict";
if (require.main === module) require("./heavy.js").claim();
const fs = require("fs"), path = require("path");
const TPS = 240, ROOT = path.join(__dirname, "..");
const MOVES = ["flip", "mini", "speed", "kick", "gate", "saw", "weave", "zigzag", "tunnel", "climb", "dive", "ride", "open", "straight"];
const EVENT = new Set(["flip", "mini", "speed", "kick", "gate", "saw"]);

// one stretch of a flying mode: columns with room, bounds, nearby things -> moves
function measure(w, ev, opts = {}) {
  const { GD } = require("./io.js"), p = GD.run(w, ev).path, out = [], modes = opts.modes || ["ship", "ufo"];
  const items = w.items || (w.base || w).items;
  const cols = new Map(), put = (q, pad) => { const a = Math.floor((q.x0 - pad) / 30), b = Math.floor((q.x1 + pad - 0.01) / 30);
    for (let c = a; c <= b; c++) { if (!cols.has(c)) cols.set(c, []); cols.get(c).push(q); } };
  for (const q of items) put(q, q.kind === "hazard" ? 12 : 0);
  const dynOf = q => !!(q.dyn || (w.dyn && w.dyn.has && w.dyn.has(q.i)));
  for (let t = 0; t < p.length; t++) {
    if (!modes.includes(p[t].mode)) continue;
    const mode = p[t].mode, a = t; while (t < p.length && p[t].mode === mode && !p[t].dead) t++;
    const secs = (t - a) / TPS; if (secs < 1) continue;
    const ins = ev.filter(e => e.tick >= a && e.tick < t && e.type !== "release");
    const per = []; let lastC = null;
    for (let k = a; k < t; k++) { const s = p[k], c = Math.floor(GD.progressX ? GD.progressX(s) / 30 : s.x / 30); if (c === lastC) continue; lastC = c;
      const here = cols.get(Math.floor(s.x / 30)) || [], y = s.y; let up = Infinity, dn = Infinity, ub = "open", db = "open";
      const ev2 = new Set();
      for (const q of here) {
        const hz = q.kind === "hazard", y0 = hz ? Math.min(q.y0, q.y1) - 9 : q.y0, y1 = hz ? Math.max(q.y0, q.y1) + 9 : q.y1;
        if (q.kind === "solid" || q.kind === "slope" || hz) {
          if (y0 >= y && y0 - y < up) { up = y0 - y; ub = hz ? "hazard" : q.kind; }
          if (y1 <= y && y - y1 < dn) { dn = y - y1; db = hz ? "hazard" : q.kind; }
          const near = Math.min(Math.abs(y0 - y), Math.abs(y1 - y), (y >= y0 && y <= y1) ? 0 : Infinity);
          if (hz && q.r > 0 && near < 60) ev2.add("saw");
          if (dynOf(q) && near < 90) ev2.add("gate"); }
        else if (y >= q.y0 - 15 && y <= q.y1 + 15) {
          if (q.kind === "gravity") ev2.add("flip"); else if (q.kind === "speed") ev2.add("speed");
          else if (q.kind === "size" && /mini/.test(q.d.name)) ev2.add("mini");
          else if (q.kind === "pad" || q.kind === "orb") ev2.add("kick"); } }
      if (s.mini) ev2.add("small");
      if (y < 30 && dn === Infinity) { dn = y; db = "ground"; }
      per.push({ c, k, y: y / 30, up: up / 30, dn: dn / 30, ub, db, ev: ev2 }); }
    // orbs count only when pressed in them: a kick from an orb needs an input there
    // (pads act by touch; a passing orb with no press is scenery here)
    for (const q of per) if (q.ev.has("kick")) { const s = p[q.k]; const orb = (cols.get(Math.floor(s.x / 30)) || []).some(o => o.kind === "orb" && s.y >= o.y0 - 15 && s.y <= o.y1 + 15);
      const pad = (cols.get(Math.floor(s.x / 30)) || []).some(o => o.kind === "pad" && s.y >= o.y0 - 15 && s.y <= o.y1 + 15);
      if (orb && !pad && !ins.some(e => Math.abs(e.tick - q.k) < 30)) q.ev.delete("kick"); }
    // event moves: a run of columns sharing an event, padded 2 columns each side
    const mv = new Array(per.length).fill(null);
    for (const kind of ["flip", "kick", "speed", "gate", "saw", "mini"]) for (let i = 0; i < per.length; i++) if (per[i].ev.has(kind)) {
      const lo = Math.max(0, i - 2), j0 = i; while (i < per.length && per[i].ev.has(kind)) i++; const hi = Math.min(per.length, i + 2);
      for (let k = lo; k < hi; k++) if (!mv[k]) mv[k] = kind; }
    const moves = []; let i = 0;
    while (i < per.length) {
      if (mv[i]) { const k = mv[i], j = i; while (i < per.length && mv[i] === k) i++; moves.push({ m: k, c0: per[j].c, cols: i - j }); continue; }
      const j = i; while (i < per.length && !mv[i] && i - j < 10) i++;
      const ch = per.slice(j, i); if (ch.length < 4 && moves.length) { moves[moves.length - 1].cols += ch.length; continue; }
      moves.push({ m: shape(ch), c0: ch[0].c, cols: ch.length }); }
    // merge neighbours of one kind (a tunnel 30 columns long is one move)
    const merged = []; for (const q of moves) { const l = merged[merged.length - 1]; if (l && l.m === q.m) l.cols += q.cols; else merged.push(Object.assign({}, q)); }
    const share = {}; for (const q of merged) share[q.m] = (share[q.m] || 0) + q.cols / per.length;
    for (const k in share) share[k] = +share[k].toFixed(2);
    const ys = per.map(q => q.y);
    out.push({ mode, from: per[0].c, to: per[per.length - 1].c, secs: +secs.toFixed(2), inputs: ins.length, sp: p[a].sp, small: +(per.filter(q => q.ev.has("small")).length / per.length).toFixed(2),
      moves: merged.map(q => q.m), nMoves: merged.length, distinct: new Set(merged.map(q => q.m)).size, perSec: +(merged.length / secs).toFixed(2),
      eventShare: +(merged.filter(q => EVENT.has(q.m)).reduce((s, q) => s + q.cols, 0) / per.length).toFixed(2), share, yRange: +(Math.max(...ys) - Math.min(...ys)).toFixed(1) });
  }
  return out;
}

// a chunk of columns with no event: its shape
function shape(ch) {
  const fin = ch.filter(q => Number.isFinite(q.up + q.dn)), room = fin.map(q => q.up + q.dn);
  const open = ch.filter(q => !Number.isFinite(q.up + q.dn) || q.up + q.dn >= 7).length / ch.length;
  // weave: which side is near (within 2 rows) swaps 2+ times
  let swaps = 0, side = 0; for (const q of ch) { const s = q.up < 2 && q.up < q.dn ? 1 : q.dn < 2 && q.dn < q.up ? -1 : 0; if (s && side && s !== side) swaps++; if (s) side = s; }
  const ys = ch.map(q => q.y), dy = ys[ys.length - 1] - ys[0], span = Math.max(...ys) - Math.min(...ys);
  const tight = room.length ? room.filter(r => r <= 4).length / ch.length : 0;
  let bends = 0, dir = 0; for (let i = 2; i < ys.length; i++) { const d = Math.sign(Math.round((ys[i] - ys[i - 2]) * 2)); if (d && dir && d !== dir) bends++; if (d) dir = d; }
  const hug = ch.filter(q => Math.min(q.up, q.dn) <= 1).length / ch.length;
  if (swaps >= 2) return "weave";
  if (tight >= 0.6) return bends >= 2 || span >= 3 ? "zigzag" : "tunnel";
  if (dy >= 4) return "climb"; if (dy <= -4) return "dive";
  if (open >= 0.6) return "open";
  if (hug >= 0.7) return "ride";
  return "straight";
}

const med = a => { const s = a.filter(v => v != null && Number.isFinite(v)).sort((x, y) => x - y); return s.length ? +s[Math.floor(s.length / 2)].toFixed(2) : null; };
// totals over stretches: share of flown columns per move, distinct per stretch, moves a second, event share
function summary(rows) {
  const o = { n: rows.length, secs: +rows.reduce((s, r) => s + r.secs, 0).toFixed(1), distinct: med(rows.map(r => r.distinct)), perSec: med(rows.map(r => r.perSec)),
    eventShare: med(rows.map(r => r.eventShare)), small: +(rows.reduce((s, r) => s + (r.small || 0) * r.secs, 0) / (rows.reduce((s, r) => s + r.secs, 0) || 1)).toFixed(2), share: {} };
  const w = rows.reduce((s, r) => s + r.secs, 0) || 1;
  for (const m of MOVES) { const v = rows.reduce((s, r) => s + (r.share[m] || 0) * r.secs, 0) / w; if (v > 0) o.share[m] = +v.toFixed(2); }
  return o; }
function table(groups) {
  const L = ["| group | stretches | flown s | flown small | distinct moves / stretch | moves / s | event share | " + MOVES.join(" | ") + " |", "|" + "---|".repeat(7 + MOVES.length)];
  for (const [k, rows] of Object.entries(groups)) { if (!rows.length) continue; const s = summary(rows);
    L.push(`| ${k} | ${s.n} | ${s.secs} | ${Math.round(s.small * 100)}% | ${s.distinct} | ${s.perSec} | ${s.eventShare} | ` + MOVES.map(m => s.share[m] ? Math.round(s.share[m] * 100) + "%" : "").join(" | ") + " |"); }
  return L.join("\n"); }
module.exports = { measure, shape, summary, table, MOVES };

if (require.main === module) {
  const a = process.argv.slice(2), arg = (k, d) => { const i = a.indexOf("--" + k); return i >= 0 ? a[i + 1] : d; };
  if (!a.length) { console.log(fs.readFileSync(__filename, "utf8").split("\n").filter(l => l.startsWith("//")).join("\n")); process.exit(1); }
  const { GD, readGdlvl } = require("./io.js"), OUT = arg("out", path.join(ROOT, "local", "flymoves"));
  fs.mkdirSync(OUT, { recursive: true }); const res = path.join(OUT, "results.jsonl"); fs.writeFileSync(res, "");
  const all = [], stars = { 1: 1, 2: 2, 3: 3, 4: 4, 5: 5, 6: 6, 7: 7, 8: 8, 9: 9, 10: 10, 11: 10, 12: 10, 13: 10, 14: 10, 15: 10, 16: 9, 17: 9, 18: 10, 19: 10, 20: 10, 21: 10, 22: 10 };
  const grp = r => r.src.startsWith("gen") ? `ours ${r.type ? r.type + " " : ""}${r.mode} ${r.tier}` : r.level ? `mains ${r.mode} ${r.stars <= 5 ? "1-5*" : r.stars <= 9 ? "6-9*" : "10*"}` : `levels ${r.mode}`;
  const flush = () => { const g = {}; for (const r of all) (g[grp(r)] = g[grp(r)] || []).push(r);
    const keys = Object.keys(g).sort(); const G = {}; for (const k of keys) G[k] = g[k];
    fs.writeFileSync(path.join(OUT, "summary.md"), `# Ship / ufo moves: ${all.length} stretches, ${new Date().toISOString().slice(0, 16)} UTC\n\nShare of flown time per move.\n\n${table(G)}\n`); return G; };
  const putRows = (src, extra, rows) => { for (const r of rows) { const q = Object.assign({ src }, extra, r); all.push(q); fs.appendFileSync(res, JSON.stringify(q) + "\n"); }
    flush(); console.log(`${src}: ${rows.length} stretch(es): ${rows.map(r => r.mode + " " + r.moves.join(" ")).join(" || ").slice(0, 300)}`); };
  const targets = a.filter(x => !x.startsWith("--") && !(a[a.indexOf(x) - 1] || "").startsWith("--"));
  if (a.includes("--mains")) for (let n = 1; n <= 22; n++) targets.push("official:" + n);
  const routes = (() => { try { return JSON.parse(fs.readFileSync(path.join(ROOT, "knowledge", "mains", "routes.json"), "utf8")).levels; } catch (e) { return []; } })();
  for (const t of targets) { try { let w, ev, extra = {}; const m = /^official:(\d+)$/.exec(t);
      if (m) { const n = +m[1], j = JSON.parse(fs.readFileSync(path.join(ROOT, "local", `official_${String(n).padStart(2, "0")}.json`), "utf8"));
        const L = require("../lib/gd.js").parseLevel(j.level); w = GD.makeWorld(L.objects, L.header);
        // the route that gets furthest: the committed one, the local solve, the difficulty cache
        const cands = [(routes.find(q => q.n === n) || {}).events, j.solution && j.solution.events];
        try { cands.push(JSON.parse(fs.readFileSync(path.join(ROOT, "local", "difficulty", String(n).padStart(2, "0") + ".json"), "utf8")).events); } catch (e) {}
        let best = -1; for (const c of cands.filter(Boolean)) { const q = GD.run(w, c).path, l = q[q.length - 1], d = l.dead ? (GD.progressX ? GD.progressX(l) : l.x) : Infinity; if (d > best) { best = d; ev = c; } }
        extra = { level: n, stars: stars[n] }; }
      else { const L = readGdlvl(t), S = require("./solutions.js").get(L.levelStr, true); w = GD.makeWorld(L.level.objects, L.level.header); ev = S && S.events; extra = { level: L.name }; }
      if (!ev) { console.log(`${t}: no route`); continue; }
      putRows(t, extra, measure(w, ev)); } catch (e) { console.log(`${t}: ${e.message}`); } }
  if (a.includes("--gen")) { const SG = require("./sectiongen.js"), PR = require("../lib/planreplay.js"), seeds = +arg("seeds", 4);
    const types = arg("types", "fly,my-mwz1s7po,flappy").split(","), tiers = arg("tiers", "normal,hard,harder,insane").split(",");
    for (let seed = 1; seed <= seeds; seed++) for (const tier of tiers) for (const type of types) { try {
      const l = console.log; console.log = () => {}; let z; try { z = SG.make(type, { cols: 72, seed: seed * 101 + 7, tier }); } finally { console.log = l; }
      if (!z || !z.map) continue; const r = PR.replay(z, { GD, SJ: require("../lib/scenejoin.js") }, { raw: true });
      putRows(`gen ${type} ${tier} ${seed}`, { type, tier, seed, ok: r.ok }, measure(r.world, r.events)); } catch (e) { console.log(`gen ${type} ${tier} ${seed}: ${e.message}`); } } }
  const G = flush(); console.log("\n" + fs.readFileSync(path.join(OUT, "summary.md"), "utf8"));
  if (a.includes("--write")) { const f = path.join(ROOT, "knowledge", "fly_moves.json"); let old = {}; try { old = JSON.parse(fs.readFileSync(f, "utf8")); } catch (e) {}
    for (const [k, rows] of Object.entries(G)) old[k] = Object.assign({ made: new Date().toISOString().slice(0, 10) }, summary(rows));
    fs.writeFileSync(f, JSON.stringify(old, null, 1) + "\n"); console.log("wrote " + f); }
}
