// node tools/handpolish.js <spec.json> [--joins [secs]] [--dry] [--level levels/x.gdlvl]  -- small hand edits on a BUILT level, written into its spec
//
// Evgeni 2026-12-22, for the full Hellgate: "we do by click and with many properties, and then we can iterate by hand and fix stuff.
// Then we can make the gameplay pretty smooth, even around the joins ... making some maybe gameplay there as well, just by hand".
// The generators make the parts; this is the hand after them. Two ways in:
//   specs/<name>.hand.json   the edits a hand (or an AI reading the frames) wants, in order:
//        [{"why": "...", "add": [["block", c, r, {..}], ...], "del": [["spike", c, r] | ["*", c0, c1, r0, r1], ...],
//          "press": [[t, hold], ...], "unpress": [t, ...]}]              seconds of level time, spec cells
//   --joins [0.9]            clicks put into the stretches round a mode / speed change with no input for that long:
//        a cube / robot on level ground gets a spike to jump, a ball / spider two flips over (or under) a spike, on a slab when no
//        roof is there. The press falls on the song's half-beat, the player lands back on the path it was on, so the rest of the
//        level plays exactly as before. Kept only when: the route clears, the press is needed (dies without it), its window is
//        150 ms+ (WIN) with every later input held where it is, and nothing touches the player that did not before.
//   --empty [1.2]            the same for stretches with no input INSIDE a part (tools/playnotes.js EMPTY), with --joins or alone
// Each edit is tried on the built level in the real physics first; one that kills the route is refused and said, never written.
// Writes the spec (objects, seedPresses) and the level's route; then `node tools/make.js <spec> --look` dresses it.
// Applied edits are kept in specs/<name>.hand.json with "done": true, so a level's hand work can be read back.
"use strict";
if (require.main === module) require("./heavy.js").claim();
const fs = require("fs"), path = require("path"), io = require("./io.js"), { GD } = io, M = require("./make.js");
const TPS = 240, WIN = 0.15, DECO = new Set([211, 693, 1293, 899, 1007, 914, 1346, 2067, 1520, 1915]);

// the built level without its drawing: what the player can touch or what moves it
function playOf(level) { return level.objects.filter(o => !DECO.has(o.id) && !(o.id === 901 && !level.keepMoves && /^4[0-9]{3}$/.test(String((o.props || {})[51] || "")))); }
const cell = o => [Math.floor(o.x / 30), Math.floor(o.y / 30)];
const KIND = { block: d => d.kind === "solid", spike: d => d.kind === "hazard", saw: d => d.kind === "hazard" };
function matches(o, q) { const [c, r] = cell(o), d = GD.objInfo(o.id, o) || {}; if (q[0] === "*") return c >= q[1] && c <= q[2] && r >= q[3] && r <= q[4];
  return c === q[1] && r === q[2] && (typeof q[0] === "number" ? o.id === q[0] : KIND[q[0]] ? KIND[q[0]](d) : d.name === q[0]); }
const specMatch = (e, q) => { if (!Array.isArray(e) || e[0] === "pattern") return false; if (q[0] === "*") return e[1] >= q[1] && e[1] <= q[2] && e[2] >= q[3] && e[2] <= q[4]; const o = M.toObj(e); return !Array.isArray(o) && matches(o, q); };

const evOf = P => P.flatMap(p => [{ type: "press", tick: p.a }, { type: "release", tick: p.b }]).sort((x, y) => x.tick - y.tick || (x.type === "press" ? 1 : -1));
const pressesOf = ev => { const out = []; let a = null; for (const e of ev) { if (e.type === "press") { if (a == null) a = e.tick; } else if (a != null) { out.push({ a, b: e.tick }); a = null; } } if (a != null) out.push({ a, b: a + 2 }); return out; };
function run(objs, header, P) { const r = GD.run(GD.makeWorld(objs, header), evOf(P)); return { ok: !!r.done && !r.dead, path: r.path, why: r.why, end: r.path.length }; }

// ---- clicks in the joins
function joinClicks(S, gap, inside = 0) {
  const added = [], P0 = () => S.P, T = t => t / TPS;
  let R = run(S.objs, S.header, S.P); if (!R.ok) return { added, why: "the route does not clear" };
  const g = S.grid, beatS = g ? 60 / g.bpm : 0.4, half = t => { if (!g) return 0; const b = (t + S.offset - g.t0) / (beatS / 2); return Math.abs(b - Math.round(b)) * beatS / 2; };
  const chg = []; for (let k = 2; k < R.path.length; k++) if (R.path[k].mode !== R.path[k - 1].mode || R.path[k].sp !== R.path[k - 1].sp) chg.push(k);
  const gaps = []; { const all = S.P.flatMap(p => [p.a, p.b]).sort((a, b) => a - b); for (let i = 1; i < all.length; i++) { const n = all[i] - all[i - 1]; if ((n > gap * TPS && chg.some(k => k >= all[i - 1] - 0.4 * TPS && k <= all[i] + 0.4 * TPS)) || (inside && n > inside * TPS)) gaps.push([all[i - 1], all[i]]); } }
  const log = [];
  for (const [a, b] of gaps) { let hit = null; const why = {};
    const p = R.path, cand = []; for (let k = a + 0.22 * TPS; k < b - 0.4 * TPS; k += 4) { const s = p[Math.round(k)]; if (s && s.grounded && ["cube", "robot", "ball", "spider"].includes(s.mode)) cand.push(Math.round(k)); }
    cand.sort((x, y) => half(T(x)) - half(T(y)) + (Math.abs(x - (a + b) / 2) - Math.abs(y - (a + b) / 2)) / 4000);
    const pace = k => { let j = k; while (j < p.length - 1 && p[j].mode === p[k].mode && Math.abs(p[j].y - p[k].y) < 0.5 && p[j].grav === p[k].grav) j++; return j; };
    for (const k of cand) { if (hit) break; const s = p[k], up = s.grav >= 0 ? 1 : -1, lvl = pace(k), r0 = Math.floor(s.y / 30);
      const tries = [];
      if (s.mode === "cube" || s.mode === "robot") for (const hold of s.mode === "robot" ? [24, 36] : [2]) tries.push({ add: [{ a: k, b: k + hold }] });
      else for (const d of [60, 72, 84, 96, 48]) if (k + d < b - 0.2 * TPS) tries.push({ add: [{ a: k, b: k + 2 }, { a: k + d, b: k + d + 2 }] });
      for (const q of tries) { const last = q.add[q.add.length - 1]; if (lvl < last.b + 0.3 * TPS && q.add.length === 1) { why.level = 1; continue; }
        const P1 = S.P.concat(q.add).sort((x, y) => x.a - y.a); let extra = [], del = [];
        const base = () => del.length ? S.objs.filter(o => !del.some(q => matches(o, q))) : S.objs, go = ob => run(base().concat(ob), S.header, P1);
        let r = go([]);
        if (q.add.length === 2) { // a slab over (under) the player where the flips run, when nothing is there: 4 rows off
          const top = r0 + up * (s.mode === "spider" ? 4 : 4), c0 = Math.floor(GD.progressX(p[k]) / 30) + 1, c1 = Math.floor(GD.progressX(p[last.a]) / 30) + 1; const at = c => S.objs.some(o => { const [x, y] = cell(o); return x === c && y > Math.min(r0, top + up) && y < Math.max(r0, top + up) + (up > 0 ? 0 : 1) && Math.abs(y - r0) > 0; });
          if (!r.ok || !r.path[last.a] || !r.path[last.a].grounded) { let free = true; for (let c = c0; c <= c1; c++) if (at(c)) free = false; if (!free) { why.roof = 1; continue; } for (let c = c0; c <= c1; c++) extra.push(["block", c, top], ["block", c, top + up]);
            // hazards the slab would stand in go with it (a saw drawn over a block reads as a glitch)
            for (const o of S.objs) { const d = GD.objInfo(o.id, o); if (!d || d.kind !== "hazard") continue; const [x, y] = cell(o); if (x >= c0 - 1 && x <= c1 + 1 && y >= Math.min(top, top + up) && y <= Math.max(top, top + up)) del.push(["spike", x, y]); }
            r = go(extra.map(e => M.toObj(e))); } }
        if (!r.ok) { why.dies = 1; continue; }
        const j = Math.min(r.path.length, p.length) - 1; if (Math.abs(r.path[j].y - p[j].y) > 0.01) { why.drift = 1; continue; }
        // the spike under the middle of the arc, on the ground the player left
        const mid = Math.round(q.add.length === 1 ? (() => { let m = k; while (m < r.path.length - 1 && !(m > k + 4 && r.path[m].grounded)) m++; return (k + m) / 2; })() : (k + last.a) / 2 + (s.mode === "ball" ? 8 : 0)), cm = Math.floor(GD.progressX(p[mid]) / 30);
        for (const n of [2, 1]) { if (hit) break; const sp = []; for (let i = 0; i < n; i++) sp.push(["spike", cm - (n > 1 ? 1 : 0) + i, r0, up > 0 ? {} : { rot: 180 }]);
          if (sp.some(e => S.objs.some(o => { const [x, y] = cell(o); return x === e[1] && y === e[2] && GD.objInfo(o.id, o) && GD.objInfo(o.id, o).kind !== "deco"; }))) { why.taken = 1; continue; }
          const ob = extra.concat(sp), o2 = ob.map(e => M.toObj(e)), W = base().concat(o2), t = P => run(W, S.header, P);
          if (!t(P1).ok) { why.spike = 1; continue; } if (t(S.P).ok) { why.free = 1; continue; }
          const win = i => { let lo = 0, hi = 0; for (const sg of [-1, 1]) for (let d = 6; d <= 60; d += 6) { const P2 = S.P.concat(q.add.map((v, m) => m === i ? { a: v.a + sg * d, b: v.b + sg * d } : v)).sort((x, y) => x.a - y.a); if (t(P2).ok) sg < 0 ? lo = d : hi = d; else break; } return (lo + hi) / TPS; };
          const ws = q.add.map((_, i) => win(i)); if (Math.min(...ws) < WIN) { why["window " + Math.round(Math.min(...ws) * 1000)] = 1; continue; }
          hit = { why: `a click in the ${T(b - a).toFixed(2)} s with none at ${T(a).toFixed(1)} s`, del: del.slice(), add: ob, press: q.add.map(v => [+T(v.a).toFixed(4), +T(v.b - v.a).toFixed(4)]), ms: ws.map(w => Math.round(w * 1000)), mode: s.mode }; } } }
    if (hit) { S.objs = S.objs.filter(o => !hit.del.some(q => matches(o, q))).concat(hit.add.map(e => M.toObj(e))); S.P = S.P.concat(hit.press.map(([t, h]) => ({ a: Math.round(t * TPS), b: Math.round((t + h) * TPS) }))).sort((x, y) => x.a - y.a); R = run(S.objs, S.header, S.P); added.push(hit); }
    log.push(`   ${T(a).toFixed(2)}-${T(b).toFixed(2)} s (${p[a].mode} to ${p[b].mode}): ` + (hit ? `${hit.mode} click at ${hit.press.map(q => q[0].toFixed(2)).join(", ")} s, window ${hit.ms.join(" / ")} ms` : `none fits (${cand.length} spots; ${Object.keys(why).join(", ") || "never on the ground"})`)); }
  return { added, log };
}

// one hand edit tried on the built level
function applyEdit(S, e) { const objs = S.objs.filter(o => !(e.del || []).some(q => matches(o, q))).concat((e.add || []).map(q => M.toObj(q)).flat());
  const un = (e.unpress || []).map(t => Math.round(t * TPS)); let P = S.P.filter(p => !un.some(k => Math.abs(p.a - k) <= 6)); P = P.concat((e.press || []).map(([t, h]) => ({ a: Math.round(t * TPS), b: Math.round((t + (h || 0.0083)) * TPS) }))).sort((x, y) => x.a - y.a);
  const r = run(objs, S.header, P); return { ok: r.ok, objs, P, why: r.ok ? "" : `dies at ${(r.end / TPS).toFixed(2)} s (${r.why})` }; }

function load(specFile, levelFile) { const spec = JSON.parse(fs.readFileSync(specFile, "utf8")), base = path.basename(specFile).replace(/\.json$/, ""), lf = levelFile || path.join("levels", "gdlm_" + base + ".gdlvl"), rf = lf.replace(/\.gdlvl$/, ".route.json");
  const { rec, level: L } = io.readGdlvl(lf), R = JSON.parse(fs.readFileSync(rf, "utf8")); return { spec, base, lf, rf, R, rec, L, objs: playOf(L), header: L.header, P: pressesOf(R.events), grid: spec.grid, offset: spec.offset || 0 }; }

module.exports = { joinClicks, applyEdit, load, playOf, pressesOf, evOf, run };
if (require.main === module) {
  const a = process.argv.slice(2), sf = a[0], dry = a.includes("--dry"), opt = k => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : null; };
  if (!sf) { console.log("node tools/handpolish.js <spec.json> [--joins [secs]] [--empty [secs]] [--dry] [--level x.gdlvl]"); process.exit(1); }
  const S = load(sf, opt("--level")), hf = sf.replace(/\.json$/, ".hand.json"), hand = fs.existsSync(hf) ? JSON.parse(fs.readFileSync(hf, "utf8")) : [];
  const r0 = run(S.objs, S.header, S.P); console.log(`${S.base}: route ${r0.ok ? "clears" : `DIES at ${(r0.end / TPS).toFixed(2)} s (${r0.why})`}, ${S.P.length} presses, ${S.objs.length} play objects`); if (!r0.ok && !hand.some(e => !e.done)) process.exit(1);
  const done = []; let bad = 0;
  for (const e of hand) { if (e.done) continue; const r = applyEdit(S, e); if (r.ok) { S.objs = r.objs; S.P = r.P; e.done = true; done.push(e); } else bad++; console.log(`   ${r.ok ? "ok     " : "REFUSED"} ${e.why || ""}${r.why ? ": " + r.why : ""}`); }
  if (a.includes("--joins") || a.includes("--empty")) { const g = a.includes("--joins") ? +opt("--joins") || 0.9 : 1e9, q = joinClicks(S, g, a.includes("--empty") ? +opt("--empty") || 1.2 : 0); (q.log || [q.why]).forEach(l => console.log(l)); for (const e of q.added) { e.done = true; hand.push(e); done.push(e); } console.log(`${q.added.length} stretch(es) with a click in them now`); }
  if (!dry && done.length) { for (const e of done) { S.spec.objects = S.spec.objects.filter(o => !(e.del || []).some(q => specMatch(o, q))); S.spec.objects.push("// by hand: " + (e.why || ""), ...(e.add || [])); }
    S.spec.seedPresses = S.P.map(p => ({ t: +(p.a / TPS).toFixed(6), hold: +((p.b - p.a) / TPS).toFixed(6) })); S.R.events = evOf(S.P);
    // the level file too, so the next look at it (and the next edit) starts from this one; its drawing round the edit is the old one until make --look
    for (const e of done) S.L.objects = S.L.objects.filter(o => DECO.has(o.id) || !(e.del || []).some(q => matches(o, q))).concat((e.add || []).map(q => M.toObj(q)).flat());
    io.writeGdlvl(S.lf, S.rec, S.L);
    fs.writeFileSync(sf, JSON.stringify(S.spec, null, 1)); fs.writeFileSync(S.rf, JSON.stringify(S.R)); fs.writeFileSync(hf, JSON.stringify(hand, null, 1)); console.log(`written: ${sf}, ${S.rf}, ${hf}; now node tools/make.js ${sf} --look`); }
  process.exit(bad ? 1 : 0);
}
