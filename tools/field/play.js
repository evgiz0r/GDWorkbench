#!/usr/bin/env node
"use strict";
// tools/field/play.js -- the play of the big field: an old arcade machine whose screen wraps. Three screens side by side; in each he leaves at the
// right and comes back in at the left at another height, as something else, through the same blocks (a cube, a ship, a ball, a mini cube, a wave,
// a cube under the roof ...). A passage leads on to the next screen, and at the end he goes through all three in one go, twice, at double speed.
// Evgeni 2026-12-24: "a single big playing field ... re-enter the same sections and go through different paths"; "let's go with both of them".
// The screens: specs/field/maps.json (found by tools/field/maps.js). GALLERY of ideas: CONCEPTS.md "Round 3"; REUSED.md; lib/reuse.js.
//   node tools/field/play.js [--to N] [--quiet]      find the presses of the first N crossings, print every crossing as text
if (require.main === module) require("../heavy.js").claim();
const fs = require("fs"), path = require("path"), { GD } = require("../io.js"), BP = require("../../lib/beatplan.js"), RU = require("../../lib/reuse.js"), { O, HIDE } = BP;
const per = 0.545451, V1 = 311.58, SPEED = { 1: 1, 2: 387.42 / 311.58 }, X0 = 330, Y0 = 600, T0 = X0 / V1, LEN = 4 * per * V1, COR = 600, COLS = 22, CCOLS = 20, ROWS = 13;
const row = r => Y0 + r * 30, TK = b => Math.round((T0 + b * per) * 240), fx = f => X0 + f * (LEN + COR), GATE = 62, half = L => (L.mode === "wave" ? 5 : 15) * (L.mini ? 0.6 : 1);
// what he is in each crossing: f = the screen (0-2), in = the height he comes in at (rows), on = true: he goes on to the right, no wrap
const LO = 3.4, HI = 8.4, DOOR = [HI - 1.5, HI + 1.5];                              // both edges have two doors, low and high; the passages lead on from the high one
const WAY = [
  { f: 0, mode: "cube", in: LO, lane: [1.9, 7] }, { f: 0, mode: "cube", in: HI, lane: [5.5, 12] },
  { f: 0, mode: "ship", in: HI }, { f: 0, mode: "ship", in: LO },
  { f: 0, mode: "ball", in: HI }, { f: 0, mode: "ball", in: LO },
  { f: 0, mode: "cube", mini: 1, in: HI, lane: [2.5, 12] }, { f: 0, mode: "cube", mini: 1, in: LO, lane: [1.9, 7] },
  { f: 0, mode: "wave", in: LO }, { f: 0, mode: "wave", in: HI },
  { f: 0, mode: "cube", grav: -1, in: HI, on: 1 },
  { f: 1, mode: "spider", in: HI, cor: 1 }, { f: 1, mode: "spider", in: LO },
  { f: 1, mode: "ufo", in: HI }, { f: 1, mode: "ufo", in: LO },
  { f: 1, mode: "robot", in: LO, lane: [1.9, 8] }, { f: 1, mode: "robot", in: HI, on: 1 },
  { f: 2, mode: "cube", in: HI, cor: 1, hole: 1 }, { f: 2, mode: "cube", in: LO, hole: 1 },
  { f: 2, mode: "swing", in: HI }, { f: 2, mode: "swing", in: LO },
  { f: 2, mode: "ball", v: 2, in: HI }, { f: 2, mode: "ball", v: 2, in: LO },
  { f: 2, mode: "wave", v: 2, in: HI }, { f: 2, mode: "wave", v: 2, in: LO },
  { f: 2, mode: "ship", mini: 1, in: HI }, { f: 2, mode: "ship", mini: 1, in: LO },
  { f: 0, mode: "ship", v: 2, in: HI, on: 1, all: 1, pre: 1 }, { f: 1, mode: "ship", v: 2, in: HI, cor: 1, on: 1, all: 1 }, { f: 2, mode: "ship", v: 2, in: HI, cor: 1, all: 1 },
  { f: 0, mode: "cube", v: 2, in: HI, on: 1, all: 1, pre: 1 }, { f: 1, mode: "cube", v: 2, in: HI, cor: 1, on: 1, all: 1 }, { f: 2, mode: "cube", v: 2, in: HI, cor: 1, all: 1, out: 1 },
];
WAY.forEach((w, k) => { w.k = k; w.v = w.v || 1; w.grav = w.grav || 1; w.name = `${w.grav < 0 ? "roof " : ""}${w.mini ? "mini " : ""}${w.mode}${w.v > 1 ? " 2x" : ""} ${k}`; });
// when each starts, in beats: the change of speed is at the gate, GATE in from the edge
const gateIn = w => w.k && (WAY[w.k - 1].mode === "wave") !== (w.mode === "wave") ? 24 : GATE;
// pre: he comes back to the first screen from the third, a place he has not seen for a while: one beat of tube first (at 2x), so he sees where he is before
// the first click. xin = where the door puts him
const LEAD = per * 387.42, ENTRY = { x: 60, map: Array.from({ length: ROWS }, (_, i) => (/^(6|10)$/.test(ROWS - 1 - i) ? "#" : ".").repeat(9)) };
{ let t = 0, v = 1; for (const w of WAY) { w.x0 = fx(w.f); w.xin = w.x0 - (w.pre ? LEAD : 0); w.from = t; w.len = LEN + (w.on ? COR : 0) + (w.pre ? LEAD : 0); const GATE = gateIn(w); t += (GATE / SPEED[v] + (w.len - GATE) / SPEED[w.v]) / (per * V1); v = w.v; w.to = t; w.edge = w.from + ((GATE / SPEED[v]) + (LEN - GATE + (w.pre ? LEAD : 0)) / SPEED[v]) / (per * V1); } }
const q4 = b => Math.floor(b * 4 + 0.02) / 4, same = (a, b) => a && b && a.mode === b.mode && !a.mini === !b.mini && a.v === b.v && a.grav === b.grav;
const winOf = k => { const w = WAY[k], n = WAY[k + 1]; if (w.on) return DOOR; if (!n) return [LO - 1.5, LO + 1.5]; return [n.in - 1.5, n.in + 1.5]; };
const G = { pass: k => 100 + k, target: k => 140 + k, shut: k => 180 + k, on: k => 220 + k, lid: 260, hop: k => 265 + k };
const HOLE = [9, 3];                                                                // the third screen's hole in the floor: its first cell and its width; whoever falls out there comes in through a hatch in the roof
const holeX = j => fx(2) + HOLE[0] * 30 + j;
const tog = (g, on, x, y, q) => O(1049, x, y, { 51: String(g), 56: on ? "1" : "0", 36: "1", ...HIDE, ...q });
const D = (x, y) => O(1755, x, y, HIDE);
const cells = (map, x, y) => RU.parse(map, { x, y });
// the floor of saws under a screen, but for the hole
function floorSaws(x0, x1, f) { const out = []; for (let x = x0 + 10; x < x1; x += 22) { if (f === 2 && x > holeX(-6) && x < holeX(HOLE[1] * 30 + 6)) { const s = BP.saw(x, row(0) - 4, 13); s.props = { ...s.props, 57: String(G.lid) }; out.push(s); } else out.push(BP.saw(x, row(0) - 4, 13)); } return out; }
function holePortals(g, k) { const out = []; for (let j = 0; j < HOLE[1] * 2 + 2; j++) { const x = holeX(-15 + j * 15 + 7), t = String(300 + k * 10 + j); out.push(O(2902, x, row(-0.9), { 11: "1", 36: "1", 350: "1", 116: "1", ...HIDE, 32: "0.4", 51: t, ...(g ? { 57: g } : {}) }), O(2064, x, row(ROWS - 1) + 13, { ...HIDE, 57: t })); } return out; }
// a wave (and a stray tap) needs ground and roof it can slide on where it comes in and at the narrow door where it goes out
const slideIn = (map, x0) => { const out = [], N = map.length, at = (i, j) => map[N - 1 - j] && map[N - 1 - j][i] === "#"; for (let i = 0; i < map[0].length; i++) if (i < 7 || i > map[0].length - 4) for (let j = 0; j < N; j++) if (at(i, j) && (!at(i, j + 1) || !at(i, j - 1))) out.push(D(x0 + i * 30 + 15, row(j) + 15)); return out; };
const tallOf = w => w.cor ? [-90, -60, -30, 0, 30, 60, 90] : [-60, -30, 0, 30, 60];
// what changes at the way in: mode, size, speed, gravity. A wave that slides in low turns at once, before the bigger body is inside the floor
const gateX = w => w.xin + gateIn(w);
function gates(k, g) { const w = WAY[k], p = WAY[k - 1], out = []; if (!p || same(p, w)) return out; const gate = (id, e, dx = 0) => { for (const d of tallOf(w)) if (d % 60 === 0) out.push(O(id, gateX(w) + dx, row(w.in) + d, { ...BP.QUIET, ...e, ...g })); };
  if (p.mode !== w.mode) gate(BP.ID[w.mode], BP.FREE); if (!p.mini !== !w.mini) gate(w.mini ? 101 : 99, {}, w.pre && p.mini ? -38 : 0); if (p.v !== w.v) gate(w.v > 1 ? 202 : 201, {}); if (p.grav !== w.grav || /ball|spider|swing/.test(p.mode)) gate(w.grav < 0 ? 11 : 10, {}); return out; }
// one crossing alone, from where he comes in: its map, its gates, its way out (tools/field/maps.js judges a map by all of them)
function alone(k, field, hall) { const w = WAY[k], p = WAY[k - 1] || w, x0 = w.x0, [a, b] = winOf(k), X1 = x0 + LEN, F = cells(field, x0, Y0), H = w.on ? cells(hall, X1, Y0) : { objs: [], cells: [] }, fly = /ship|ufo|swing|wave/.test(p.mode), y = !w.cor ? w.in : p.grav < 0 ? 9.5 : fly ? HI : 7.5;
  const objs = [O(3801, x0, row(y), { 57: "9990", 135: "1", 155: "1" }), ...BP.strip(x0 - 90, x0 - 15, row(y) - 15, 1), ...F.objs, ...H.objs, ...slideIn(field, x0), ...gates(k, {})]; for (const s of floorSaws(x0 - 10, X1 + 10, w.f)) if (!(w.hole && s.props[57])) objs.push(s); if (w.hole) objs.push(...holePortals("", k).map(o => o));
  for (let r = 0; r < ROWS; r += 0.5) if (r < a - 0.35 || r > b + 0.35) objs.push(BP.saw(X1 + 2, row(r), 9)); objs.push(O(1, X1 + COR + 900, Y0 - 1000, HIDE));
  if (p.mode !== "cube") objs.push(O(BP.ID[p.mode], x0 + 4, row(y), { ...BP.FREE, ...BP.QUIET }));   // through a portal with Free Mode, not by the start mode: that one brings GD's band
  const set = { kA2: 0, kA3: p.mini ? 1 : 0, kA4: p.v > 1 ? 2 : 0, kA11: p.grav < 0 ? 1 : 0, kA36: 9990 }; let header = GD.DEFAULT_HEADER; for (const [q, v] of Object.entries(set)) { const re = new RegExp(`(^|,)${q},[^,]*`); header = re.test(header) ? header.replace(re, `$1${q},${v}`) : header + `,${q},${v}`; }
  const put = objs.map(o => ({ ...o, x: o.x - x0, props: { ...o.props, 2: String(o.x - x0) } }));   // a level always starts at x 0
  return { objs: put, header, t0: -w.from * per, leg: legOf({ ...w, x0: 0 }) }; }
// GD draws a wave's trail as one line from where he left to where the teleport put him, right across the screen (GD pictures, 2026-12-24). So he is no wave when the
// door takes him: a hop of a few units lifts him off the ledge into the middle of the doorway (sliding on it he died in GD the tick he met the ship portal),
// the next mode's portal stands there, then the real door. A wave that stays one is a ship until 24 units into the next screen.
// WAVE_FIX: where the landing moves so that he is back on the planned path to the unit { crossing: [x, y] }.
const WAVE_FIX = { 8: [9.09, 0], 9: [9.09, 0], 23: [9.69, 0], 24: [9.69, 0] }, HOP = 10;
function waveOut(objs, w, n, cy, g) {
  const q = { 11: "1", 36: "1", 116: "1", 135: "1", ...BP.FREE }, mid = n.mode === "wave" ? "ship" : n.mode, X1 = w.x0 + LEN;
  objs.push(O(2064, X1 + HOP, cy, { ...HIDE, 57: String(G.hop(w.k)) }), O(BP.ID[mid], X1 + HOP + 16, cy, { ...q, 57: g }), O(2902, X1 + HOP + 24, cy, { 11: "1", 36: "1", 350: "1", 116: "1", ...HIDE, 51: String(G.target(w.k + 1)), 57: g }));
  if (n.mode === "wave") for (const d of [-30, 0, 30]) objs.push(O(BP.ID.wave, n.xin + 24, row(n.in) + d, { ...q, 57: String(G.pass(n.k)) })); }
function world(maps, only = []) {
  const [F, C] = [maps.fields, maps.halls], objs = [O(3801, 15, row(WAY[0].in) - 30, { 57: "9990", 135: "1", 155: "1" }), ...BP.strip(-60, X0, row(WAY[0].in) - 45, 1)], cs = []; { const E = cells(ENTRY.map, ENTRY.x, Y0); objs.push(...E.objs); }   // (level with the first door's floor: from a row up, a button held from the start flew into the wall over it)
  F.forEach((m, f) => { const M = cells(m, fx(f), Y0); objs.push(...M.objs, ...slideIn(m, fx(f)), ...floorSaws(fx(f) - 10, fx(f) + LEN + 10, f)); M.cells.forEach(c => cs.push({ ...c, f }));
    // the right edge: every crossing has its own way out, and teeth everywhere else
    const mine = WAY.filter(w => w.f === f), X1 = fx(f) + LEN; for (let y = row(0); y < row(ROWS); y += 15) { const r = (y - Y0) / 30, no = mine.filter(w => { const [a, b] = winOf(w.k); return r < a - 0.35 || r > b + 0.35; }), put = g => { const v = BP.saw(X1 + 2, y, 9); if (g) v.props = { ...v.props, 57: g }; objs.push(v); }; if (no.length === mine.length) put(); else no.forEach(w => put(String(G.shut(w.k)))); } });
  // the first two columns of a tube and its last are only its floor and its roof: the doors out of the screen are there
  C.forEach((m, h) => { const X1 = fx(h) + LEN, M = cells(m, X1, Y0), door = o => (o.x < X1 + 60 || o.x > X1 + COR - 30) && !(o.y > row(6) && o.y < row(7)) && !(o.y > row(10) && o.y < row(11)); objs.push(...M.objs.filter(o => !door(o))); M.cells.forEach(c => cs.push({ ...c, f: 3 + h })); });
  for (const w of WAY) { const k = w.k, g = String(G.pass(k)), n = WAY[k + 1], p = WAY[k - 1], [a, b] = winOf(k), X1 = w.x0 + LEN, tall = tallOf(w), inY = row(w.in);
    if (k) { objs.push(tog(G.pass(k), 0, 2, Y0 - 100), tog(G.shut(k), 0, 2, Y0 - 100)); for (const d of tall) { const q = { 11: "1", 57: g }; objs.push(tog(G.shut(k), 1, w.xin + 56, inY + d, q), tog(G.shut(k - 1), 0, w.xin + 56, inY + d, q), tog(G.pass(k - 1), 0, w.xin + 56, inY + d, q)); if (w.f === 2 && !!w.hole !== !!(p.hole)) objs.push(tog(G.lid, w.hole ? 0 : 1, w.xin + 56, inY + d, q)); } }
    if (k) objs.push(...gates(k, { 57: g }));
    if (w.hole) objs.push(...holePortals(g, k));
    if (!n) continue;
    // a wave sliding out on the floor needs that floor until the door has taken it: the last column goes on for one more, for this crossing only
    if (w.mode === "wave") F[w.f].forEach((l, i) => { if (l[l.length - 1] === "#") objs.push(O(1, w.x0 + l.length * 30 + 15, row(ROWS - 1 - i) + 15, { ...HIDE, 57: g }), O(1755, w.x0 + l.length * 30 + 15, row(ROWS - 1 - i) + 15, { ...HIDE, 57: g })); });
    if (w.on) { for (let y = row(6); y < row(12); y += 30) objs.push(tog(G.pass(k + 1), 1, X1 + 200, y, { 11: "1", 57: g })); continue; }
    const cy = row((a + b) / 2), hx = X1 + half(w) - 14.5;
    for (const d of [-30, 0, 30]) { objs.push(O(1268, hx + 9, cy + d, { 11: "1", 36: "1", 51: String(G.on(k + 1)), 63: "0.1", ...HIDE, 57: g })); if (!d) objs.push(O(2902, hx + 15, cy, { 11: "1", 36: "1", 350: "1", 116: "1", ...HIDE, 51: String(w.mode === "wave" ? G.hop(k) : G.target(k + 1)), 57: g })); }
    objs.push(tog(G.pass(k + 1), 1, 6, Y0 - 160 - 30 * k, { 62: "1", 57: String(G.on(k + 1)) }), O(2064, n.xin + (WAVE_FIX[k] || [0, 0])[0], row(n.in) + (WAVE_FIX[k] || [0, 0])[1], { ...HIDE, 57: String(G.target(k + 1)) }));
    if (w.mode === "wave") waveOut(objs, w, n, cy, g); }
  for (const h of only) objs.push(...guard(...h));
  { const X1 = fx(2) + LEN; for (const d of [-60, 0, 60]) objs.push(O(BP.ID["1x"], X1 + 80, row(LO) + d, { ...BP.QUIET })); objs.push(...BP.strip(X1 + 48, X1 + 48 + 30 * 60, row(1), 1), O(1, X1 + 1100, Y0 - 1000, HIDE)); }
  return { objs, cells: cs, header: GD.DEFAULT_HEADER.replace(/(^|,)kA4,\d+/, "$1kA4,0").replace(/(^|,)kA36,\d+/, "$1kA36,9990") };
}
const guard = (c, x, y, kind) => { const g = { 57: String(G.pass(c)) }; return [kind === "air" ? O(1705, x, y, { 32: (11 / BP.SAW_R).toFixed(3), ...HIDE, ...g }) : O(8, x, y, { ...HIDE, ...g }, kind === "down" ? { rot: 180 } : {})]; };
const HOW = { cube: { grid: 4, tap: true, gap: 0.5, D: 6 }, ball: { grid: 4, tap: true, gap: 0.5, D: 6 }, spider: { grid: 4, tap: true, gap: 0.5, D: 6 }, robot: { grid: 4, tap: true, gap: 0.75, D: 6, holds: [10, 42] }, ufo: { grid: 4, tap: true, gap: 0.5, D: 6, air: () => true }, swing: { grid: 4, tap: true, flip: true, gap: 0.5, D: 5, air: () => true },
  ship: { grid: 8, D: 5, min: 0.5, max: 1 }, wave: { grid: 8, D: 5, min: 0.5, max: 1.25 } };
// a crossing's leg for lib/reuse.js. at: its own clock starts at beat `at` (tools/field/maps.js plays each alone)
function legOf(w, at) { const b0 = at === undefined ? q4(w.from) : at, off = b0 - w.from, end = q4(w.to + off), H = HOW[w.mode], [a, b] = winOf(w.k), last = w.x0 + LEN;
  return { ...H, ...(w.mini && H.tap ? { D: 5 } : {}), name: w.name, to: end, ...(w.out ? { tail: 1 } : {}), quiet: b0 + (w.mode === "wave" || (w.mode === "cube" && w.v < 2) ? 0.75 : 0.5), calm: 0.25,
    rule: (s, beat) => { const x = s.x, r = (s.y - Y0) / 30; if (s.tick % 6 || beat < b0 + 0.5) return true; const u = (x - w.x0) / 30; if (r < -1.5 || r > 12.6) return false; if (u < 0 || x > last + 20) return true; if (w.lane && u > 5 && u < 12 && (r < w.lane[0] || r > w.lane[1])) return false; if (w.hole && u > HOLE[0] + HOLE[1] + 1 && u < (b < 6 ? 18 : 21) && r < 3.4) return false; if (u > 21.9 && u < 22.6 && (r < a - 0.3 || r > b + 0.3)) return false; return true; },
    score: s => { const u = (s.x - w.x0) / 30, off = Math.max(0, Math.abs((s.y - Y0) / 30 - (a + b) / 2) - 1.2); return (H.tap ? 0 : (s.grounded || Math.abs(s.vy) < 0.01 ? -0.6 : 0)) - (u > 4 && u < 22 ? off * (u - 4) * 0.06 : 0); } }; }   // the second half leans to the way out
const legsOf = (from = 0, to = WAY.length - 1) => WAY.slice(from, to + 1).map(w => legOf(w));
const MAPS = () => JSON.parse(fs.readFileSync(path.join(__dirname, "../../specs/field/maps.json")));
function text(map, pts, press, x0, y0 = Y0) { const N = map.length, g = Array.from({ length: N * 2 + 3 }, () => Array(map[0].length * 2 + 3).fill(" ")), cell = (x, y, c) => { const i = Math.floor((x - x0) / 15), j = Math.floor((y - y0) / 15) + 1, r = g[N * 2 + 1 - j]; if (r && i >= 0 && i < r.length) r[i] = c; };
  map.forEach((l, q) => [...l].forEach((c, i) => { if (c !== ".") for (const a of [4, 20]) for (const b of [4, 20]) cell(x0 + i * 30 + a, y0 + (N - 1 - q) * 30 + b, c); })); for (const p of pts) cell(p[0], p[1], "*"); for (const p of press) cell(p[0], p[1], "P"); return g.map(l => l.join("")).join("\n"); }
module.exports = { WAVE_FIX, ENTRY, gateX, alone, gates, GD, BP, RU, O, WAY, DOOR, winOf, G, HOLE, holePortals, floorSaws, slideIn, guard, world, HOW, legOf, legsOf, MAPS, text, row, TK, q4, fx, half, per, V1, SPEED, X0, Y0, T0, LEN, COR, COLS, CCOLS, ROWS, GATE };
if (require.main === module) { const i = process.argv.indexOf("--to"), n = i > 0 ? +process.argv[i + 1] : WAY.length - 1, maps = MAPS(), W = world(maps), t = Date.now(); let ev, dead;
  try { const r = RU.search(GD, { objs: W.objs, header: W.header, legs: legsOf(0, n), t0: T0, period: per, keep: 150, from: 0 }); ev = r.events; } catch (e) { if (!e.beam) throw e; ev = e.beam[0].ev; dead = e.message; }
  const p = RU.play(GD, W.objs, W.header, ev, TK(WAY[n].to) - 6); console.log(((Date.now() - t) / 1000).toFixed(0) + " s", dead || "found", p.dead || "alive", (p.length / 240).toFixed(2));
  if (!process.argv.includes("--quiet")) WAY.slice(0, n + 1).forEach(w => { const a = TK(w.from), b = Math.min(TK(w.to), p.length); if (a < p.length) console.log(w.name + "\n" + text(w.on ? maps.fields[w.f].map((l, q) => l + maps.halls[w.f][q]) : maps.fields[w.f], p.slice(a, b).map(q => [q.x, q.y]), ev.filter(e => e.type === "press" && e.tick >= a && e.tick < b).map(e => [p[e.tick].x, p[e.tick].y]), w.x0)); }); }
