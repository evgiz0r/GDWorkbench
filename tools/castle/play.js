#!/usr/bin/env node
"use strict";
// tools/castle/play.js -- the play of the castle: one castle of four rooms, one above the other, gone through five times. Up as a cube at sunset,
// down as a ball at night, up as a mini cube through the crawlways, down as a ship, and up once more upside down as a robot, falling through the
// trapdoors. The same tables, shelves and lamps every time; the way between them is another one. Evgeni 2026-12-24: "reuse our own paths, with
// different modes"; "let's go with both of them". Rooms: specs/castle/rooms.json (found by tools/castle/rooms.js). CASTLE.md; lib/reuse.js.
//   node tools/castle/play.js [crossings] [--quiet]      find the presses, print every crossing as text and the checks
if (require.main === module) require("../heavy.js").claim();
const { GD } = require("../io.js"), BP = require("../../lib/beatplan.js"), RU = require("../../lib/reuse.js"), EC = require("../edgecentre.js"), { O, HIDE } = BP;
const per = 60 / 128.01, V = 311.58, FAST = 387.42 / 311.58, PRE = 4, XL = PRE * per * V, WB = 8, W = WB * per * V, XR = XL + W, T0 = XL / V, Y0 = 600, H = 210, COLS = 39, TK = b => Math.round((T0 + b * per) * 240);
const floorY = k => Y0 + k * H, CX = i => XL + i * W / COLS + W / COLS / 2;
// the crossings: which room, which way, what he is
const VISITS = [["cube", 1], ["ball", -1], ["mini", 1], ["ship", -1], ["robot", 1]];
const WAY = []; for (const [mode, up] of VISITS) for (let j = 0; j < 4; j++) { const c = WAY.length, floor = up > 0 ? j : 3 - j; WAY.push({ c, floor, mode, up, first: j === 0, last: j === 3, dir: (floor % 2 === 0) === (up > 0) ? 1 : -1, ch: c ? 40 + c : 0 }); }
WAY.push({ c: 20, floor: 4, mode: "cube", up: 1, first: true, last: true, dir: 1, ch: 60, roof: true });
const q4 = b => Math.round(b * 4) / 4, endOf = c => (c < 16 ? WB * (c + 1) : q4(WB * 16 + (c - 15) * WB / FAST)), startOf = c => (c ? endOf(c - 1) : 0), LAST = endOf(20);
const G = { on: c => 100 + c, trap: k => 130 + k };
// pads and orbs of one crossing: [id, distance from the wall he runs to (under 0: past the turn), height over that floor]. An orb works once, so each crossing has its own
const LIFT = { cube: [[1332, 52, 3], [1333, -30, 219]], mini: [[1332, 88, 3], [1333, 0, 132], [1333, -79, 205]] };
const tog = (g, on, x, y, ch, q) => O(1049, x, y, { 51: String(g), 56: on ? "1" : "0", 36: "1", ...HIDE, ...(ch ? { 170: String(ch) } : {}), ...q });
// a room: { plat: [[cell, cells, height]], gap: [[cell, spikes, post]], on: [[cell, spikes]], hang: [[cell, cells, rows, spikes]] }; cells may be fractions
function room(F, k, put) {
  const y = floorY(k);
  for (const [i, n, h] of F.plat || []) for (let j = 0; j < n; j++) put(O(1, CX(i + j), y + h, HIDE), "#", k, "plat");
  for (const [i, n, post] of F.gap || []) for (let j = 0; j < n; j++) { if (post) put(O(1, CX(i + j), y + 15, HIDE), "#", k, "post"); put(O(8, CX(i + j), y + (post ? 45 : 15), HIDE), "^", k, "gap"); }
  for (const [i, n, h] of F.on || []) for (let j = 0; j < n; j++) put(O(8, CX(i + j), y + (h || 34) + 30, HIDE), "^", k, "on");
  for (const [i, n, rows, sp] of F.hang || []) { for (let r = 0; r < rows; r++) for (let j = 0; j < n; j++) put(O(1, CX(i + j), y + 165 - r * 30, HIDE), "#", k, "hang"); const m = sp || 0; for (let j = 0; j < m; j++) put(O(8, CX(i + (n - m) / 2 + j), y + 165 - rows * 30, HIDE, { rot: 180 }), "v", k, "hang"); }
}
const TRAP = 4, trapSide = k => (k % 2 ? 1 : -1);                       // trapdoor k is in the floor of room k (4 = the roof); 1, 3 at the right, 2, 4 at the left
// a guard stands in the way of one crossing only (in its group), the others find the room as it was built
const guard = (c, x, y, kind) => { const g = { 57: String(G.on(c)) }; return [kind === "air" ? O(1705, x, y, { 32: (11 / BP.SAW_R).toFixed(3), ...HIDE, ...g }) : O(8, x, y, { ...HIDE, ...g }, kind === "down" ? { rot: 180 } : {})]; };
const ROOF = { plat: [[6, 4, 15], [12, 4, 15], [18, 4, 15], [24, 4, 15]], gap: [[10, 2, 0], [16, 2, 0], [22, 2, 0]] }, OUT = 13, SPRINGS = [1, 3, 5];
function world(rooms, only = []) {
  const objs = [O(3801, 15, Y0 + 15, { 57: "9990", 135: "1", 155: "1" }), ...BP.strip(-60, XL, Y0, 1)], cells = [], put = (o, c, k, what) => { objs.push(o); cells.push({ o, c, k, what, x: o.x, y: o.y }); };
  // the trapdoors: shut, but for the crossing that goes through
  for (let k = 1; k <= 4; k++) { const g = String(G.trap(k)); for (let j = 0; j < TRAP; j++) { const i = trapSide(k) > 0 ? COLS - 1 - j : j; objs.push(O(1, CX(i), floorY(k) - 15, { ...HIDE, 57: g })); } }
  for (const w of WAY) { const end = w.dir > 0 ? XR : XL, start = w.dir > 0 ? XL : XR, y = floorY(w.floor), g = String(G.on(w.c)), n = WAY[w.c + 1];
    if (w.c) objs.push(tog(G.on(w.c), 0, 2, Y0 - 100), tog(G.on(w.c), 1, start + w.dir * 4, y + 90, w.ch), tog(G.on(w.c - 1), 0, start + w.dir * 160, y + 90, w.ch));
    const k = n && n.floor !== w.floor ? Math.max(n.floor, w.floor) : 0;
    if (k) objs.push(tog(G.trap(k), 0, start + w.dir * 200, y + 90, w.ch), tog(G.trap(k), 1, (n.dir > 0 ? XL : XR) + n.dir * (w.mode === "robot" ? 190 : 165), floorY(n.floor) + 90, n.ch));
    if (n && w.up > 0 && !w.last) for (const [id, d, h] of LIFT[w.mode] || []) objs.push(O(id, d < 0 ? end + w.dir * d : end - w.dir * d, y + h, { 57: g }));
    if (w.first && w.c) { const x = start + w.dir * 48, q = { ...BP.QUIET, 57: g }, all = (id, e, dx = 0) => { for (const d of [30, 90, 150]) objs.push(O(id, x + dx * w.dir, y + d, { ...e, ...q })); };
      all({ ball: 47, mini: 12, ship: 13, robot: 745, cube: 12 }[w.mode], BP.FREE, w.mode === "ship" ? 36 : 0); if (w.mode === "mini") all(101); if (w.mode === "ship") all(99); all(w.mode === "robot" ? 11 : 10); if (w.mode === "robot") all(202); }
    if (n) { const left = w.dir > 0; objs.push(O(2900, end, y + 90, { 166: w.mode === "robot" ? "1" : "2", 167: left ? "3" : "4", 170: String(w.ch), 171: "1", 173: String(n.ch), 135: "1" }, { flipX: left })); } }
  // the floors, the roof, and the way off it
  for (let k = 0; k <= 4; k++) for (let i = 0; i < COLS; i++) { if (k && (trapSide(k) > 0 ? i >= COLS - TRAP : i < TRAP)) continue; put(O(1, CX(i), floorY(k) - 15, HIDE), "#", Math.min(k, 3), k === 4 ? "roof" : "slab"); }
  // off the roof: along the town wall, thrown up by a spring on every second beat, into the morning
  const yR = floorY(4), step = per * V * FAST; objs.push(...BP.strip(XR, XR + OUT * step + 500, yR, 1)); for (const b of SPRINGS) objs.push(O(35, XR + b * step + 14, yR + 2, HIDE));
  rooms.forEach((F, k) => room(F, k, put)); room(ROOF, 4, put);
  // what is there for one crossing only: [crossing, x, y, kind]
  for (const h of only) objs.push(...guard(...h));
  return { objs, cells, header: GD.DEFAULT_HEADER.replace(/(^|,)kA4,\d+/, "$1kA4,0").replace(/(^|,)kA36,\d+/, "$1kA36,9990") };
}
const HOW = { cube: { grid: 4, tap: true, gap: 0.5, D: 6 }, mini: { grid: 4, tap: true, gap: 0.5, D: 5 }, ball: { grid: 4, tap: true, gap: 0.5, D: 5 }, ship: { grid: 4, D: 5, min: 0.5, max: 1 }, robot: { grid: 4, tap: true, gap: 0.5, D: 5, holds: [10, 42] } };
const place = s => { const [x, y] = GD.worldXY(s); return [x, y]; };
function legsOf(objs, from = 0, to = 20) { return WAY.slice(from, to + 1).map(w => { const orbs = objs.filter(o => o.id === 1333 && (+o.props[57] === G.on(w.c) || +o.props[57] === G.on(w.c - 1))), y0 = floorY(w.floor), up = w.up > 0 && !w.last, b0 = startOf(w.c);
  const air = s => { const [x, y] = place(s), r = 18 + (s.mini ? 9 : 15); return orbs.some(o => Math.abs(o.x - x) < r && Math.abs(o.y - y) < r); };
  return { ...HOW[w.mode], name: w.mode + " " + w.c, to: endOf(w.c), air, quiet: w.c === 0 ? -9 : b0 + (w.first ? 1 : w.up > 0 && w.mode !== "robot" ? 0 : 0.5), calm: w.last && w.c < 20 ? 0.5 : 0,
    ...(up && w.mode !== "robot" ? { end: y0 + 170, slack: 2 } : w.up < 0 && !w.last ? { end: y0 - 10, slack: 3 } : {}),
    rule: s => { const [x, y] = place(s), u = (x - (w.dir > 0 ? XL : XR)) * w.dir; if (u > 260 && u < W - 130 && (y < y0 - 4 || y > y0 + H - 34)) return false; if (w.c === 19 && u > W - 8 && y < y0 + 190) return false; if (w.mode === "ball" && w.last && u > W - 30 && s.grav < 0) return false; return true; },
    score: s => { const [x, y] = place(s), u = (x - (w.dir > 0 ? XL : XR)) * w.dir / 30; let v = 0; const mid = u > 6 && u < 33, h = y - y0;
      if (mid && w.mode === "mini" && h > 40) v -= 0.4; if (mid && w.mode === "cube" && h < 49) v -= 0.4; if (w.mode === "ship" && (s.grounded || Math.abs(s.vy) < 0.01)) v -= 0.8; return v; } }; }); }
function show(Wd, ev, path, only) {
  for (const w of WAY.slice(0, 20)) { if (only && !only.includes(w.c)) continue; const a = w.c ? TK(startOf(w.c)) : 0, b = Math.min(TK(endOf(w.c)), path.length); if (a >= path.length) break; const g = Array.from({ length: 15 }, () => Array(COLS * 2 + 2).fill(" "));
    const cell = (x, y, c) => { const i = Math.floor((x - XL) / 15) + 1, j = Math.floor((y - floorY(w.floor) + 30) / 15); if (g[14 - j] && g[14 - j][i] !== undefined) g[14 - j][i] = c; };
    for (const q of Wd.cells) for (const dx of [-7, 7]) for (const dy of [-7, 7]) cell(q.x + dx, q.y + dy, q.c); for (let t = a; t < b; t++) cell(path[t].x, path[t].y, "*"); for (const e of ev) if (e.type === "press" && e.tick >= a && e.tick < b) cell(path[e.tick].x, path[e.tick].y, "P");
    console.log(`crossing ${w.c} ${w.mode} room ${w.floor} ${w.dir > 0 ? "->" : "<-"}\n` + g.map(l => l.join("")).join("\n")); } }
const search = (Wd, q = {}) => RU.search(GD, { objs: Wd.objs, header: Wd.header, legs: q.legs || legsOf(Wd.objs, q.from, q.to), t0: T0, period: per, keep: q.keep || 200, ...q.search });
const ROOMS = () => { try { return JSON.parse(require("fs").readFileSync(require("path").join(__dirname, "../../specs/castle/rooms.json"))); } catch { return [{}, {}, {}, {}]; } };
module.exports = { guard, OUT, SPRINGS, ROOF, HOW, world, search, legsOf, show, ROOMS, WAY, VISITS, endOf, startOf, LAST, TK, T0, per, V, FAST, XL, XR, W, Y0, H, COLS, CX, floorY, G, LIFT, TRAP, trapSide, GD, RU, EC, BP };
if (require.main === module) { const n = (+process.argv[2] || 21) - 1, rooms = ROOMS(), Wd = world(rooms), t = Date.now(), beat = e => +((e.tick / 240 - T0) / per).toFixed(2);
  try { const r = search(Wd, { to: n, search: { from: -3 } }); console.log(((Date.now() - t) / 1000).toFixed(0) + " s", r.events.filter(e => e.type === "press").map(beat).join(" ")); const path = RU.play(GD, Wd.objs, Wd.header, r.events, TK(endOf(n)) - 6); console.log(path.length, path.dead || "alive"); show(Wd, r.events, path); }
  catch (e) { console.log(e.message, (e.log || []).map(l => l.name).join()); if (!e.beam) throw e; const ev = e.beam[0].ev, path = RU.play(GD, Wd.objs, Wd.header, ev, 1e5); console.log(JSON.stringify(e.at && e.at.slice(0, 4)), path.dead); show(Wd, ev, path, [0, 1, 2].map(d => Math.max(0, (e.log || []).length - d))); process.exit(1); } }
