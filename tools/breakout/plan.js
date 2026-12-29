// tools/breakout/plan.js -- Breakout (GDLM 137, BREAKOUT.md): the PLAY of every way of the prison break.
//   node tools/breakout/plan.js --fresh [--only J1.0,D2.1]   flies the ways side by side into local/breakout/, then joins them
//   node tools/breakout/plan.js --join                       puts them together into specs/137_breakout_plan.json.gz (kept in git) and says what is missing
//
// The run is one line that splits at JUNCTIONS: from the same ledge, on the same beat, a press takes him up and no press lets him drop; every way of a
// junction has a room of its own (tools/doll/plan.js finds its moves: each press needed, fair windows) and all end on the same ledge at the same tick,
// so any ways go together. Unlike the towers' rooms both ways stand there AT ONCE, one over the other with a slab between: he sees where he could go.
"use strict";
const path = require("path"), fs = require("fs"), zlib = require("zlib"), DP = require("../doll/plan.js"), BP = require("../../lib/beatplan.js"), { GD } = require("../io.js");
const SONG = 152047, PERIOD = 0.342855, T0 = 0.3424, S0 = 20, FILE = path.join(DP.ROOT, "specs/137_breakout_plan.json.gz"), KEEP = path.join(DP.ROOT, "local/breakout");
const M = DP.planner({ SONG, PERIOD, T0, END: 330, FLOORS: [[8, 10, "roof", "1x", 0.1, ["cube"]]], FILE });
const { row, Y0 } = M;

// ---- the junctions. b: the split, s: the ledge's row, S / X: the room starts / is over, m: the beat they meet again on row e.
// a way: {in: script to the room, f, h: its rows (lowest, how many), mode, d, ex: the room's exit ledge, out: script to the meeting}
const J = {};
const up = (j, h, mode, d, o = {}) => ({ side: "up", in: [[j.b, "jump", { y: j.s + 1 }], [j.b + (o.step || 1.25), "jump", { y: j.s + 2 }]], f: j.s + 1, h, mode, d, ex: j.s + 2 + (o.rise ?? 1), ...o });
const down = (j, h, mode, d, o = {}) => ({ side: "down", in: [[j.b + 0.1, "fall", { y: j.s - h + 1 }]], f: j.s - h, h, mode, d, ex: j.s - h + 1 + (o.rise ?? 1), ...o });
function junction(id, b, s, S, X, m, low, U, D) {
  const j = { id, b, s, S, X, m, low }; if (!low) { U[3] = { rise: 0, ...U[3] }; D[3] = { rise: D[0] - 6, ...D[3] }; } j.ways = [up(j, ...U), down(j, ...D)]; const [u, d] = j.ways; j.e = low ? d.ex + 1 : u.ex;   // (one row up from the lower way: its last jump is needed)
  u.out = low ? [[X + 0.5, "fall", { y: j.e, x0: 62 }]] : [[X + 0.12, "jump", {}], [X + 0.87, "yellow", { y: j.e }]];
  d.out = low ? [[X + 0.8, "jump", { y: j.e }]] : null; d.lifts = [["bigpad", 1.1, "yellow"], ["bigpad", 1.25, "yellow"], ["pad", 1, "yellow"], ["pad", 0.9, "red"], ["bigpad", 1, "red"], ["bigpad", 1.3, "pink"]].map(([k, a, o]) => [[X + 0.52, k, {}], [X + 0.52 + a, o, { y: j.e }]]);
  J[id] = j; return j.e;
}
// what happens between: scripts on the common line; the row of each junction follows from the one before
let s = S0;
s = junction("J1", 16, s + 1, 18.5, 33, 35.5, true, [8, "cube", 0.05], [7, "cube", 0.0]);
s = junction("J2", 45.5, s + 2, 48, 65.5, 68.5, false, [9, "ball", 0.15], [9, "ball", 0.15]);
s = junction("J3", 73.5, s + 1, 76, 90, 92.5, true, [8, "robot", 0.3], [9, "ufo", 0.2]);
s = junction("J4", 147, s + 1, 149.5, 165.5, 168.5, false, [9, "spider", 0.25, { clear: 40, guards: 10 }], [9, "ball", 0.35]);
s = junction("J5", 174.5, s, 178, 191, 193.5, true, [8, "cube", 0.45, { step: 1.5 }], [8, "robot", 0.45]);
s = junction("D1", 224, s, 226.5, 236.5, 239.5, false, [8, "cube", 0.35], [8, "robot", 0.35]);
s = junction("D2", 241, s, 243.5, 253.5, 256, true, [9, "ufo", 0.35], [9, "ball", 0.4]);
s = junction("D3", 257.5, s, 260, 270, 273, false, [9, "spider", 0.3, { clear: 40, guards: 10 }], [8, "cube", 0.5]);
s = junction("D4", 274.5, s, 277, 288, 290.5, true, [10, "ship", 0.4], [10, "swing", 0.3]);
// speed changes on the common line, always with his feet on the ground
const SPEEDS = [["2x", 170], ["1x", 195], ["2x", 294]];

// a flat run to beat b on row r: x at a beat depends on nothing but the speeds, so a way planned from here fits wherever the line really comes from
function start(b, r) {
  const P = BP.plan({ GD, period: PERIOD, t0: T0, y: row(r) + 15, speed: "1x", mode: "cube", name: "breakout" }); P.upTo(3); P.old = [];
  for (const [v, at] of SPEEDS) if (at < b - 0.5) { P.ground([], at, { base: Y0, tail: 200 }); P.upTo(P.tickOf(at)); P.speed(v, at); P.grow(P.on(), P.xAt(at + 2)); }
  P.ground([], b - 0.4, { base: Y0, tail: 40 }); P.upTo(P.tickOf(b - 0.4)); P.objs = P.objs.filter(q => q.x > P.state().x - 700 || q.id === 3801); P.put(); return P;
}
const speedAt = b => SPEEDS.reduce((v, [k, at]) => at < b ? k : v, "1x");
const seamOf = P => { const q = P.copy(); return [q.tick, +q.x.toFixed(3), +q.y.toFixed(3), q.grounded, q.mode, q.grav]; };

// one way of one junction. -> {way, room, cols, guards, tight ...}
function fly(id, v, o = {}) {
  const j = J[id], w = j.ways[v], P = start(j.b, j.s), log = o.log || (() => {}), from = seamOf(P), m0 = P.mark();
  P.ground(w.in, j.S, { base: Y0, tail: 0 }); P.upTo(P.tickOf(j.S));
  const F = { k: id.charCodeAt(0) + id.charCodeAt(1) * 3 + v, b0: j.b, b1: j.m, h: w.h, way: "roof", speed: speedAt(j.b), d: w.d, modes: [w.mode], f: w.f, bS: j.S, bX: j.X, ex: w.ex, clear: w.clear, guards: w.guards };
  const seam = P.copy(); let e, q; const soon = () => { const p = e.best.way.events.find(q => q.type === "press"); return (p.tick - P.tickOf(j.S)) / 240 < 0.62; }; for (let r = 0; r < 7 && !(e && e.best && (soon() || r > 4)); r++) { e = M.explore(P, F, w.mode, { seed: r + 10 * (o.seed || 0), ease: r < 4 ? 1 : 0.85 }); log(`${id}.${v} ${w.mode} ${e.best ? "ok " + e.best.r.tight + " ms " + e.best.way.moves.join(" ").slice(0, 90) : "none"} [${e.n}] ${JSON.stringify(e.why).slice(0, 200)}`); }
  if (!e.best) return null; const { best } = e; P.take(best.way); P.put(...best.objs, ...best.r.guards.map(g => BP.saw(g.x, g.y, g.r)));
  let why = "", ok = false; for (const out of w.out ? [w.out] : w.lifts) { const k = P.mark(); try { P.ground(out, j.m, { base: Y0, tail: 60 }); ok = true; if (!w.out) log(`${id}.${v} lift ${out.map(q => q[1])}`); break; } catch (e) { if (!e.plan) throw e; P.back(k); why = e.message; } }
  if (!ok) { log(`${id}.${v} NO WAY OUT ${why}`); return null; } P.upTo(P.tickOf(j.m)); const way = P.back(m0);
  return { id, v, mode: w.mode, f: w.f, h: w.h, from, to: [way.end.s.tick, +way.end.s.x.toFixed(3), +way.end.s.y.toFixed(3), way.end.s.grounded, way.end.s.mode, way.end.s.grav], way, moves: best.way.moves, cols: best.cols || [], guards: best.r.guards, tight: best.r.tight };
}
// ---- the vents: one tall duct, bulkheads across it with three windows each; a roll picks one of four whole flights, every other shutter is down.
// Planned through windows WIN0 narrower than the ones that are built, so each pass keeps room. Hung ducts between them (HANG) bend every flight.
const V = { b0: 92.9, gate: 96, f: J.J3.e - 5, h: 14, at: [102, 109, 116, 123, 130, 137], c: [2.2, 7, 11.8], open: 106, slim: 74, thick: 36, end: 141.6, m: 146.6,
  ROUTES: [[2, 0, 1, 2, 0, 1], [1, 2, 0, 1, 2, 0], [0, 1, 2, 1, 0, 2], [2, 1, 0, 2, 1, 2]], hang: [[105.5, 1, 4], [112.5, 0, 4], [119.5, 1, 4.5], [126.5, 0, 4.5], [133.5, 1, 4]] };
const box = (x0, x1, y0, y1) => { const out = []; for (let x = x0 + 15; x < x1 + 14; x += 30) for (let y = y0 + 15; y < y1 + 14; y += 30) out.push(BP.O(1, Math.min(x, x1 - 15), Math.min(y, y1 - 15))); return out; };
function ducts(P, open) { // -> the solids of the duct: floor, roof, bulkheads with every window open, hung ducts
  const y0 = row(V.f), y1 = row(V.f + V.h), xa = P.xAt(V.gate) - 60, xb = P.xAt(V.end) + 20, out = [];
  for (let x = xa; x < xb; x += 30) out.push(BP.O(1, x, y0 - 15), BP.O(1, x, y1 + 15));
  for (const b of V.at) { const x = P.xAt(b); let y = y0; for (const c of V.c.concat(99)) { const top = c === 99 ? y1 : row(V.f + c) - open / 2; if (top - y > 29) out.push(...box(x - 15, x + 15, y, top)); else out.push(BP.O(1, x, c === 99 ? y + 15 : top - 15)); y = row(V.f + c) + open / 2; } }
  for (const [b, high, n] of V.hang) { const x = P.xAt(b), a = high ? y1 - n * 30 : y0; out.push(...box(x - 45, x + 45, a, a + n * 30)); }
  return out;
}
// only while the flights are searched: whatever comes nearer than SLIM to an edge dies, so no flight leans on a wall
function feelers(P) { const out = [], y0 = row(V.f), y1 = row(V.f + V.h), r = 12, g = 4; for (const b of V.at) for (const c of V.c) for (const d of [-1, 1]) out.push(BP.saw(P.xAt(b), row(V.f + c) + d * (V.slim / 2 + r), r));
  for (const [b, high, n] of V.hang) for (let k = -45; k <= 45; k += 22.5) out.push(BP.saw(P.xAt(b) + k, high ? y1 - n * 30 + r - g - 4 : y0 + n * 30 - r + g + 4, r)); for (let x = P.xAt(V.gate + 1.2); x < P.xAt(V.end - 0.5); x += 20) out.push(BP.saw(x, y0 - 6, r), BP.saw(x, y1 + 6, r)); return out; }
function vent(v, o = {}) {
  const P = start(V.b0, J.J3.e), from = seamOf(P), m0 = P.mark(), mid = row(V.f + V.h / 2), R = V.ROUTES[v], walls = ducts(P, V.open).concat(feelers(P)); let why = "";
  P.gate("ship", V.gate, { y: mid, tall: 5, floor: 60 }); const n0 = P.objs.length; P.put(...walls);
  const way = [[V.gate + 0.3, P.state().y]]; V.at.forEach((b, i) => { way.push([b, row(V.f + V.c[R[i]])]); const h = V.hang[i]; if (h) { const a = V.c[R[i]], c = V.c[R[i + 1]], lim = h[1] ? V.h - h[2] - 1.9 : h[2] + 1.9, y = (a + c) / 2; way.push([h[0], row(V.f + (h[1] ? Math.min(y, lim) : Math.max(y, lim)))]); } }); way.push([V.end, row(J.J4.s + 2)]);
  P.fly("ship", V.end, { way, tol: 14, amp: 90, gap: 0.5, cost: 0.12, endV: 3, quiet: 0, beam: 1500 });
  P.objs.splice(n0, walls.length); P.put(); P.gate("cube", V.end + 0.1, { y: row(J.J4.s + 3), tall: 3 }); P.ground([[P.beatNow() + 0.02, "fall", { y: J.J4.s, x0: 80 }], [144, "jump", { y: J.J4.s, spikes: 1 }]], V.m, { base: Y0, tail: 60 }); P.upTo(P.tickOf(V.m)); const w = P.back(m0);
  return { id: "V", v, mode: "ship", from, to: seamTo(w), way: w, route: R };
}
const seamTo = w => [w.end.s.tick, +w.end.s.x.toFixed(3), +w.end.s.y.toFixed(3), w.end.s.grounded, w.end.s.mode, w.end.s.grav];
// ---- the stretches everybody runs, from meeting to split
const C = {
  C0: [1, S0, 15.6, J.J1.s, [[5, "jump", { y: S0 }], [7, "jump", { y: S0 + 1 }], [9, "jump", { y: S0 + 2 }], [11, "fall", { y: S0 }], [12.5, "jump", { y: J.J1.s }]]],
  C1: [35.5, J.J1.e, 45.1, J.J2.s, [[36.5, "jump", {}], [37.25, "yellow", { y: J.J1.e + 1 }], [40, "jump", { y: J.J1.e + 1 }], [42, "jump", { y: J.J2.s }]]],
  C2: [68.5, J.J2.e, 73.1, J.J3.s, [[70, "jump", { y: J.J3.s }]]],
  C4: [168.5, J.J4.e, 174.1, J.J5.s, [[170, "2x"], [172, "jump", { y: J.J5.s, spikes: 1 }]]],
  C5: [193.5, J.J5.e, 223.6, J.D1.s, (r => [[195, "1x"], [197.5, "jump", { y: r + 1 }], [199.5, "jump", { y: r + 2 }], [201.5, "fall", { y: r }], [204, "jump", { y: r, spikes: 1 }], [207, "jump", { y: r + 1 }], [210, "jump", { y: r + 1, spikes: 1 }], [213, "jump", { y: r + 2 }], [215, "jump"], [215.75, "yellow", { y: r + 2 }], [218.5, "fall", { y: r }], [220, "jump", { y: r, spikes: 1 }], [222, "jump", { y: r }]])(J.J5.e)],
  C6: [239.5, J.D1.e, 240.6, J.D2.s, []], C7: [256, J.D2.e, 257.1, J.D3.s, []], C8: [273, J.D3.e, 274.1, J.D4.s, []],
  C9: [290.5, J.D4.e, 326, J.D4.e + 2, (r => [[292, "jump", { y: r + 1 }], [294, "2x"], [296, "jump", { y: r + 1, spikes: 1 }], [298, "jump"], [298.75, "dash", { hold: 1.5, y: r + 2 }], [302.5, "jump", { y: r + 3 }], [304, "jump"], [304.75, "blue", { y: r + 8 }], [306.5, "jump", { y: r + 8 }], [308, "jump", { y: r + 7 }], [310, "jump"], [310.75, "blue", { y: r + 2 }], [313, "pad"], [314.5, "pink", { y: r + 4 }], [317, "fall", { y: r + 2 }]])(J.D4.e)],
};
function common(id) { const [a, r0, b, r1, script] = C[id], P = start(a, r0), from = seamOf(P), m0 = P.mark(); P.ground(script, b, { base: Y0, tail: 36 }); P.upTo(P.tickOf(b)); if (Math.abs(P.on().y - row(r1)) > 1) P.die("ends on another row"); const w = P.back(m0); return { id, v: 0, mode: "cube", from, to: seamTo(w), way: w }; }
const file = (id, v) => path.join(KEEP, `${id}.${v}.json`), r3 = (k, v) => typeof v === "number" ? +v.toFixed(4) : v;
module.exports = { J, V, C, box, ducts, vent, common, seamTo, M, SONG, PERIOD, T0, S0, SPEEDS, FILE, KEEP, start, fly, file, seamOf, speedAt, r3 };

// everything in the order it is run: a common stretch, then a junction with its ways
const ORDER = ["C0", "J1", "C1", "J2", "C2", "J3", "V", "J4", "C4", "J5", "C5", "D1", "C6", "D2", "C7", "D3", "C8", "D4", "C9"], waysOf = id => C[id] ? 1 : id === "V" ? 4 : 2;
function join() {
  const bad = [], legs = ORDER.map(id => ({ id, ways: Array.from({ length: waysOf(id) }, (_, v) => { try { return JSON.parse(fs.readFileSync(file(id, v))); } catch (e) { bad.push(id + "." + v + " is missing"); return null; } }) }));
  if (bad.length) { console.log(bad.join("\n")); return 1; } let last = null;
  const off = (a, b) => Math.max(...a.map((q, i) => typeof q === "number" ? Math.abs(q - b[i]) * (i === 1 ? 1 : 10) : q === b[i] ? 0 : 99));
  for (const L of legs) { for (const w of L.ways) { if (off(w.to, L.ways[0].to) > 0.2) bad.push(`${L.id}.${w.v} ends elsewhere ${w.to} / ${L.ways[0].to}`); if (last && Math.abs(w.from[2] - last[2]) > 1) bad.push(`${L.id}.${w.v} starts on another row`); } last = L.ways[0].to; }
  const P = start(4, S0), out = { header: P.header, legs }; bad.forEach(q => console.log("!!", q)); fs.writeFileSync(FILE, zlib.gzipSync(JSON.stringify(out, r3), { level: 9 })); console.log("written", path.relative(DP.ROOT, FILE)); return bad.length ? 1 : 0;
}
const load = () => JSON.parse(zlib.gunzipSync(fs.readFileSync(FILE)));
Object.assign(module.exports, { ORDER, waysOf, join, load });

if (require.main === module) {
  const a = process.argv, g = k => { const i = a.indexOf("--" + k); return i > 0 ? a[i + 1] : undefined; }; fs.mkdirSync(KEEP, { recursive: true });
  if (g("way")) { const [id, v] = g("way").split("."), r = (id === 'V' ? vent : C[id] ? common : fly)(...(C[id] ? [id] : id === 'V' ? [+v] : [id, +v]), { log: console.log, seed: +(g("seed") || 0) }); if (r) fs.writeFileSync(file(id, v), JSON.stringify(r, r3)); else process.exitCode = 1; }
  else if (a.includes("--join")) process.exitCode = join();
  else if (a.includes("--fresh")) { const all = (g("only") || ORDER.flatMap(k => Array.from({ length: waysOf(k) }, (_, v) => k + "." + v)).join()).split(","), t = Date.now(); let on = 0;
    const next = () => { while (on < 4 && all.length) { const w = all.shift(); on++; require("child_process").spawn(process.execPath, [__filename, "--way", w, "--seed", g("seed") || "0"], { stdio: "inherit", windowsHide: true }).on("exit", c => { on--; console.log(w, c ? "FAILED" : "done", Math.round((Date.now() - t) / 1000) + " s"); next(); }); } }; next(); }
}
