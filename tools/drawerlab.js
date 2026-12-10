// node tools/drawerlab.js [--check] [--seed N] [--out levels/lab/gdlm_112_drawer_lab.gdlvl]
//   -> GDLM 112 drawer lab (DRAWER.md): "pick one of two helpers who draw the level in front of you" (Evgeni 2026-12-08/09).
//   A fork at the start with the two helpers waiting at two doors:
//     PIP (blue, neat)       no press           -> the low door   -> path A: cube + ball at easy, drawn left to right,
//                                                                    each stroke fades in calmly
//     SCRAWL (orange, messy) jump, then the red orb -> the high door  -> path B: spider + wave at normal, drawn out of order,
//                                                                    each stroke snaps into place from a scribbled offset
//   Both paths are generated (tools/sectiongen.js pieces joined by lib/combo.js, the layout lab's way), their planned presses
//   go with them. Every object of a path starts switched off and invisible (toggle 1049 + alpha 1007 at x 30); a trigger
//   LEAD seconds (v2: 0.7-0.75, on screen) of running before each 2-column chunk switches it on and draws it in. The helper rides that far ahead of the
//   player (lock to player x) at the height the route will have there (move triggers, smoothed), so it is where the drawing
//   happens. A path's end door sends to the shared ending.
//   GD-doable only: toggle, alpha, move, lock to player x, 2902 -> 2064 teleports (all confirmed in earlier labs).
//   Checks (sim): both plans clear, each stays in its own path, every chunk with gameplay is drawn >= MIN_LEAD s before the
//   player reaches it, and any single tap at the fork goes to Pip's door alive (only the jump + orb picks Scrawl).
//   GD known difference: a forward teleport FIRES the x triggers it jumps over (CLAUDE.md Calibration), the sim does not:
//   Scrawl's door jumps over path A (A's chunks get drawn off screen, harmless), A's end door over path B (the same).
//   Then (his go first): node tools/probe.js play file:levels/lab/gdlm_112_drawer_lab.gdlvl --launch --events levels/lab/gdlm_112_drawer_lab.probe.json
"use strict";
const fs = require("fs"), path = require("path");
const { GD, writeGdlvl } = require("./io.js"), { build } = require("./make.js");
const SG = require("./sectiongen.js"), C = require("../lib/combo.js"), SJ = require("../lib/scenejoin.js"), PR = require("../lib/planreplay.js");
const G = require("./grounded.js");
const arg = (k, d) => { const i = process.argv.indexOf("--" + k); return i >= 0 ? process.argv[i + 1] : d; };
const OUT = path.join(__dirname, "..", arg("out", "levels/lab/gdlm_112_drawer_lab.gdlvl"));
const NAME = "GDLM 112 drawer lab", SEED = +arg("seed", 1);
const quiet = f => { const l = console.log, w = console.warn; console.log = () => {}; console.warn = () => {}; try { return f(); } finally { console.log = l; console.warn = w; } };
const o = (id, x, y, p, e) => Object.assign({ id, x: +x.toFixed(2), y: +y.toFixed(2), rot: 0, flipX: false, flipY: false, props: Object.fromEntries(Object.entries(p || {}).map(([k, v]) => [k, String(v)])) }, e || {});
const txt = t => Buffer.from(t).toString("base64").replace(/\+/g, "-").replace(/\//g, "_");
const r3 = v => String(Math.round(v * 1000) / 1000);
const trig = (id, x, p, y) => o(id, x, y == null ? 600 : y, Object.assign({ 36: 1 }, p));
const toggle = (x, g, on) => trig(1049, x, { 51: g, 56: on ? 1 : 0 });
const alpha = (x, g, to, s) => trig(1007, x, { 51: g, 35: r3(to), 10: r3(s) });
const move = (x, g, dx, dy, s, ease = 0) => trig(901, x, { 51: g, 28: r3(dx), 29: r3(dy), 10: r3(s), 30: ease, 85: 2 });
const lockX = (x, g, s) => trig(901, x, { 51: g, 28: 0, 29: 0, 10: r3(s), 58: 1, 143: 1, 85: 2 });
const colour = (x, ch, rgb) => trig(899, x, { 23: ch, 7: rgb[0], 8: rgb[1], 9: rgb[2], 10: 0, 35: 1 });
const addGroup = (ob, g) => { const k = ob.props[57]; ob.props[57] = k ? k + "." + g : String(g); };
const TPS = 240, U = 311.58;      // 1x: units a second

// the two helpers: who they are, what they draw, how they draw it
const HELPERS = {
  A: { name: "PIP", sub: "neat", ch: 50, rgb: [80, 170, 255], tier: "easy", types: [["opencube", "cube"], ["ball", "ball"]],
       lead: 0.7, jitter: 0, fade: 0.5, scribble: 0, g0: 2000, gHelper: 1990 },
  B: { name: "SCRAWL", sub: "messy", ch: 51, rgb: [255, 150, 50], tier: "normal", types: [["my-mwz7nxue", "spider"], ["wave", "wave"]],
       lead: 0.75, jitter: 0.1, fade: 0.12, scribble: 24, g0: 3000, gHelper: 2990 },
};
const SEEN_LEAD = 0.95;   // the most draw-ahead time GD's view shows at 1x (~1.1 s to the right edge, less the helper's width)
const CH = 2, MIN_LEAD = 0.55, LAND = 14;                     // chunk width (columns); the least draw-ahead time a played chunk may get
const XA = 50, GAP = 24, END_W = 20;                // path A's first column; columns between areas; the ending's length

function pathOf(h, seed0) {
  for (let s = seed0; s < seed0 + 16; s++) {
    let zs; try { zs = h.types.map(([t], k) => { const z = quiet(() => SG.make(t, { cols: 60, seed: s + k * 17, tier: h.tier, speed: 1, window: false })); return z && z.map && (z.presses || []).length ? C.trim(z) : null; }); } catch (e) { continue; }
    if (zs.some(z => !z)) continue;
    const Cb = quiet(() => C.buildN(C.level(zs, SJ), { GD, SJ, PR })); let r = quiet(() => C.play(Cb, GD));
    for (let g = 0; g < 3 && !r.ok && r.where === "join"; g++) { const f = quiet(() => C.fixJoin(Cb, GD, { join: r.join })); if (!f.events) break; Cb.events = Cb.events.concat(f.events).sort((a, b) => a.tick - b.tick); r = quiet(() => C.play(Cb, GD)); }
    if (r.ok) return Object.assign(Cb, { seed: s });
  }
  throw new Error("no clearing path for " + h.name);
}

// the helper: a little figure with a pencil, its own group, in the helper's colour channel
function figure(x, y, g, ch, mirror) {
  const p = (id, dx, dy, sc, rot, extra) => o(id, x + dx, y + dy, Object.assign({ 21: ch, 57: g, 24: 9, 25: 20, 32: sc }, extra || {}), { rot: rot || 0 });
  return [p(211, 0, 0, 0.6), p(211, 0, 22, 0.45), p(211, -5, 24, 0.1, 0, { 21: 1010 }), p(211, 5, 24, 0.1, 0, { 21: 1010 }),   // body, head, eyes
    p(211, mirror ? -16 : 16, 8, 0.15, 45), p(693, mirror ? -26 : 26, -2, 0.25, mirror ? 135 : -45, { 21: 1011 })];            // arm, pencil tip
}

function make() {
  const B = quiet(() => build({ name: NAME, desc: "Pick a helper: Pip draws neat, Scrawl draws messy.", objects: [["block", 600, 20]] }, "drawerlab", {}));
  const L = B.level; L.objects = [];
  const P = { A: pathOf(HELPERS.A, SEED), B: pathOf(HELPERS.B, SEED + 40) };
  const X = { A: XA }; X.B = XA + P.A.xEnd + GAP; const END = X.B + P.B.xEnd + 2;
  const objs = [], tgt = {}, plan = {};
  let eg = 8100; const exit = (k, col) => { tgt[k] = ++eg; objs.push(o(2064, col * 30 + 15, 15, { 57: eg, 135: 1 })); };
  exit("A", X.A - LAND); exit("B", X.B - LAND); exit("end", END + 1);   // land LAND columns before a path: the helper is drawing ahead already
  const door = (col, r0, r1, to) => { for (let r = r0; r <= r1; r++) objs.push(o(2902, col * 30 + 15, r * 30 + 15, { 51: tgt[to], 11: 1, 36: 1, 350: 1, 135: 1 })); };

  // ---- the fork (columns 0-30): the low lane to Pip's door, a ledge to Scrawl's door reached by a jump and the orb
  const FORK = { orbCol: +arg("orbcol", 12), orbRow: +arg("orbrow", 2), ledgeRow: +arg("ledge", 4), c0: +arg("c0", 14), door: 30 };
  for (let c = FORK.c0; c <= FORK.door; c++) objs.push(o(1, c * 30 + 15, FORK.ledgeRow * 30 + 15));
  objs.push(o(1333, FORK.orbCol * 30 + 15, FORK.orbRow * 30 + 15));
  // one 90-tall portal per door, apart: stacked portals overlap the next lane (a ledge runner touched door A's top one)
  objs.push(o(2902, FORK.door * 30 + 15, 45, { 51: tgt.A, 11: 1, 36: 1, 350: 1, 135: 1 }),
    o(2902, FORK.door * 30 + 15, (FORK.ledgeRow + 1) * 30 + 60, { 51: tgt.B, 11: 1, 36: 1, 350: 1, 135: 1 }));
  for (let r = FORK.ledgeRow + 5; r <= FORK.ledgeRow + 8; r++) objs.push(o(1, FORK.door * 30 + 15, r * 30 + 15));   // no way over the top
  objs.push(...figure((FORK.door - 2) * 30, 30, 1980, HELPERS.A.ch, true), ...figure((FORK.door - 2) * 30, (FORK.ledgeRow + 1) * 30 + 15, 1981, HELPERS.B.ch, true));
  objs.push(o(914, 6 * 30, 270, { 31: txt("PICK A HELPER"), 32: 0.6, 24: 9 }),
    o(914, (FORK.door - 4) * 30, 75, { 31: txt("PIP: neat"), 32: 0.4, 21: HELPERS.A.ch, 24: 9 }),
    o(914, (FORK.door - 4) * 30, (FORK.ledgeRow + 3) * 30, { 31: txt("SCRAWL: messy"), 32: 0.4, 21: HELPERS.B.ch, 24: 9 }));
  objs.push(colour(3, HELPERS.A.ch, HELPERS.A.rgb), colour(3, HELPERS.B.ch, HELPERS.B.rgb));

  // ---- the two paths, every object in a 2-column chunk group, off and invisible from the start
  const chunks = { A: [], B: [] };
  for (const k of ["A", "B"]) { const h = HELPERS[k], dx = X[k] * 30;
    const byChunk = new Map();
    for (const ob of P[k].objects) { const q = Object.assign({}, ob, { x: ob.x + dx, props: Object.assign({}, ob.props) }); const c = Math.floor(ob.x / 30 / CH);
      if (!byChunk.has(c)) byChunk.set(c, { c, g: h.g0 + byChunk.size + 1, x0: (c * CH) * 30 + dx, objs: [] });
      const ch = byChunk.get(c); addGroup(q, ch.g); ch.objs.push(q); objs.push(q); }
    chunks[k] = [...byChunk.values()].sort((a, b) => a.c - b.c);
    // path end: a door to the ending (path A), path B runs straight into it
    if (k === "A") door(X.A + P.A.xEnd, 0, 12, "end");
    for (const ch of chunks[k]) {
      const sc = h.scribble ? [((ch.c * 37) % 7 - 3) * h.scribble / 3, ((ch.c * 53) % 5 - 2) * h.scribble / 2] : null;
      objs.push(toggle(30, ch.g, false), alpha(30, ch.g, 0, 0));
      if (sc) objs.push(move(31, ch.g, sc[0], sc[1], 0));
      ch.scribble = sc; }
  }
  // the ending: a cube portal wall, flat ground, the level's last object
  for (let r = 0; r <= 12; r++) objs.push(o(12, (END + 3) * 30 + 15, r * 30 + 15));
  objs.push(o(914, (END + 10) * 30, 150, { 31: txt("DRAWN FOR YOU"), 32: 0.6, 24: 9 }), o(1, (END + END_W) * 30, 600));
  L.objects = objs;

  // ---- plans: the fork's inputs, then the path's own presses from the tick the door lands the player there
  const forkEv = { A: [], B: forkPressB(L, X.B) };
  for (const k of ["A", "B"]) {
    const w = GD.makeWorld(L.objects, L.header), p = GD.run(w, forkEv[k]).path;
    const tIn = p.findIndex(s => s.x >= X[k] * 30 && s.x < X[k] * 30 + 120);   // the landing is LAND columns before: run up to the path
    if (tIn < 0) throw new Error("the fork does not reach path " + k);
    const own = GD.run(GD.makeWorld(P[k].objects, P[k].header), P[k].events).path, xIn = p[tIn].x - X[k] * 30;
    const oIn = own.findIndex(s => s.x >= xIn);
    let shift = tIn - oIn, best = null;
    for (const d of [0, 1, -1, 2, -2, 3, -3]) { const ev = forkEv[k].concat(P[k].events.map(e => ({ tick: e.tick + shift + d, type: e.type })));
      const r = GD.run(GD.makeWorld(L.objects, L.header), ev); if (r.done) { best = ev; break; } }
    plan[k] = best || forkEv[k].concat(P[k].events.map(e => ({ tick: e.tick + shift, type: e.type })));
  }
  // ---- the drawing: a chunk is switched on, faded in (Pip) or snapped back from its scribble (Scrawl) LEAD s ahead
  const runs = {}, leads = {};
  for (const k of ["A", "B"]) { const h = HELPERS[k];
    runs[k] = GD.run(GD.makeWorld(L.objects, L.header), plan[k]).path;
    const xIn = runs[k].find(s => s.x >= (X[k] - LAND) * 30 && s.x < (X[k] - LAND) * 30 + 120).x + 30;
    for (const ch of chunks[k]) { const j = h.jitter ? (((ch.c * 29) % 11) / 10 - 0.5) * 2 * h.jitter : 0;
      const xr = Math.max(xIn, ch.x0 - (h.lead + j) * U); ch.xr = xr;
      objs.push(toggle(xr, ch.g, true), alpha(xr, ch.g, 1, h.fade));
      if (ch.scribble) objs.push(move(xr, ch.g, -ch.scribble[0], -ch.scribble[1], 0.25, 6)); }  // 6: bounce out
    // the helper rides LEAD s ahead at the route's coming height (smoothed), from the landing to the path's end
    const rt = G.route(runs[k]), xEndK = (X[k] + P[k].xEnd) * 30, i0 = runs[k].findIndex(s => s.x >= xIn), i1 = runs[k].findIndex(s => s.x >= xEndK - h.lead * U);
    const t0 = i0 / TPS, t1 = (i1 < 0 ? runs[k].length - 1 : i1) / TPS, xAt = t => rt.at(t).x;
    const yAhead = t => { let s = 0, n = 0; for (let d = -0.3; d <= 0.3; d += 0.05) { const st = rt.atX(rt.at(t).x + h.lead * U + d * U); s += GD.worldXY(st)[1]; n++; } return s / n + 50; };
    const hx = xIn + h.lead * U, hy0 = yAhead(t0);
    objs.push(...figure(hx, hy0, h.gHelper, h.ch, false), alpha(31, h.gHelper, 0, 0), alpha(xIn, h.gHelper, 1, 0.3), lockX(xIn, h.gHelper, t1 - t0 + 0.3));
    const T = { move: (x, g, dx, dy, s, e) => move(x, g, dx, dy, s, e) };
    objs.push(...G.moves(T, xAt, h.gHelper, t0, t1, t => yAhead(t) - hy0, { tol: 6, dt: 1 / 30 }));
    objs.push(alpha(xEndK - h.lead * U, h.gHelper, 0, 0.5));
    // how far ahead each played chunk was drawn (time from its trigger to the player reaching the chunk)
    const tAt = x => { const i = runs[k].findIndex(s => s.x >= x); return i < 0 ? Infinity : i / TPS; };
    leads[k] = chunks[k].filter(ch => ch.objs.some(q => q.id !== 2064)).map(ch => ({ c: ch.c, lead: tAt(ch.x0 - 15) - tAt(ch.xr) }));
  }
  L.objects = objs;
  return { B, L, P, X, END, plan, chunks, leads, FORK };
}

// where the first door of a run lands: the path's first column (X.A or X.B) the landing belongs to, or null
function doorOf(p) { for (let i = 1; i < p.length; i++) if (p[i].x - p[i - 1].x > 60) return Math.round((p[i].x - 15) / 30) + LAND; return null; }
// Scrawl's door: a jump, then a tap on the orb at the top of the jump (searched, so a fork change keeps working)
function forkPressB(L, xb) {
  const w = GD.makeWorld(L.objects, L.header);
  for (let a = 10; a < 300; a += 2) for (let b = a + 8; b < a + 120; b += 2) {
    const ev = [{ tick: a, type: "press" }, { tick: a + 3, type: "release" }, { tick: b, type: "press" }, { tick: b + 3, type: "release" }];
    if (Math.abs(doorOf(GD.run(w, ev).path) - xb) <= 2) return ev;   // the first door lands at Scrawl's path
  }
  throw new Error("no jump + orb reaches Scrawl's door");
}

const M = make(), w = () => GD.makeWorld(M.L.objects, M.L.header);
let ok = true; const say = (good, line) => { console.log((good ? "  ok  " : "  !!  ") + line); if (!good) ok = false; };
for (const k of ["A", "B"]) { const h = HELPERS[k], r = GD.run(w(), M.plan[k]), p = r.path;
  const xs0 = M.X[k] * 30, xs1 = (M.X[k] + M.P[k].xEnd) * 30, other = k === "A" ? [M.X.B * 30, (M.X.B + M.P.B.xEnd) * 30] : [M.X.A * 30, (M.X.A + M.P.A.xEnd) * 30];
  say(r.done, `${h.name}: path ${k} (${h.types.map(q => q[1]).join(" + ")}, ${h.tier}, seed ${M.P[k].seed}) ${r.done ? "clears" : "dies at x " + Math.round(p[p.length - 1].x)}, ${M.plan[k].filter(e => e.type === "press").length} presses, ${(p.length / TPS).toFixed(1)} s`);
  say(!p.some(s => s.x > other[0] + 60 && s.x < other[1] - 60), `${h.name}: never enters the other helper's path`);
  const L = M.leads[k], lo = L.filter(q => q.lead < MIN_LEAD);
  say(lo.length === 0, `${h.name}: ${L.length} chunks drawn, least lead ${Math.min(...L.map(q => q.lead)).toFixed(2)} s` + (lo.length ? `; under ${MIN_LEAD} s: cols ${lo.map(q => q.c * CH).join(",")}` : ""));
  // SEEN: GD's view at 1x and zoom 1 shows ~1.1 s ahead of the player (GD run 1, tools/drawervs.js: chunks first appear at
  // screen x ~560 of ~569, 1.02-1.11 s ahead). A reveal or a helper further ahead happens off screen. A warning only
  // (v1's leads 1.4 / 1.3 s fail it; MIN_LEAD 1.0 leaves little room under it); DRAWER.md "GD run 1".
  // v2 (Evgeni 2026-12-09, "lead 0.7 s, easier paths"): a check now, the paths one tier easier for the shorter warning.
  const far = L.filter(q => q.lead > SEEN_LEAD);
  say(!far.length && h.lead <= SEEN_LEAD, `${h.name}: drawing seen on screen: helper lead ${h.lead} s, ${far.length} of ${L.length} chunks drawn more than ${SEEN_LEAD} s ahead (off the view's right edge)`);
}
// any single tap at the fork (or none) goes to Pip's door alive
let bad = []; for (let a = 0; a < 260; a += 4) { const p = GD.run(w(), [{ tick: a, type: "press" }, { tick: a + 3, type: "release" }], ).path, e = p[p.length - 1], d = doorOf(p);
  if (d == null) bad.push(a + (e.dead ? ":dies" : ":nodoor")); else if (Math.abs(d - M.X.A) > 2) bad.push(a + ":Scrawl"); }
say(!bad.length, `fork: one tap at any of 65 ticks -> Pip's door, alive` + (bad.length ? `; not: ${bad.slice(0, 8).join(" ")}` : ""));
console.log(ok ? "drawer lab as planned" : "!! drawer lab NOT as planned");
if (process.argv.includes("--check")) process.exit(ok ? 0 : 1);
fs.mkdirSync(path.dirname(OUT), { recursive: true });
writeGdlvl(OUT, M.B.rec, M.L);
fs.writeFileSync(OUT.replace(/\.gdlvl$/, ".planned.json"), JSON.stringify({ events: M.plan.A, alt: { scrawl: M.plan.B } }));
fs.writeFileSync(OUT.replace(/\.gdlvl$/, ".probe.json"), JSON.stringify({ level: NAME, from: "tools/drawerlab.js", attempts: 2,
  runs: [{ label: "PIP (no fork press)", events: M.plan.A }, { label: "SCRAWL (jump + orb)", events: M.plan.B }],
  note: "does each helper's path get drawn ahead (toggle + alpha / move-in) and the helper ride ahead; a forward teleport fires the skipped path's x triggers in GD (off screen)",
  watch: { groups: [HELPERS.A.gHelper, HELPERS.B.gHelper, ...M.chunks.A.slice(0, 6).map(c => c.g), ...M.chunks.B.slice(0, 6).map(c => c.g)], every: 6, shots: [480, 900, 1500, 2100, 2800, 3500, 4100], half: true } }, null, 1));
console.log("wrote", path.relative(process.cwd(), OUT), "+ .planned.json + .probe.json");
