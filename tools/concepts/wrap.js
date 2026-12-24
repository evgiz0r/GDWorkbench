#!/usr/bin/env node
"use strict";
if (require.main === module) require("../heavy.js").claim();
const { GD } = require("../io.js"), BP = require("../../lib/beatplan.js"), RU = require("../../lib/reuse.js"), CK = require("../conceptkit.js"), EC = require("../edgecentre.js"), { O, HIDE } = BP, { mix, rng } = CK;
const per = 60 / 110, V = 311.58, X0 = 330, Y0 = 600, T0 = X0 / V, LEN = 4 * per * V, X1 = X0 + LEN, TK = b => Math.round((T0 + b * per) * 240), row = r => Y0 + r * 30, COLS = 22, ROWS = 13;
const MAP = [
  "######################", // 12
  "......................", // 11
  "......................", // 10
  "......................", // 9
  "..................####", // 8
  "........###...........", // 7
  "######..v.............", // 6
  "...v..................", // 5
  "......................", // 4
  "...................###", // 3
  ".............######...", // 2
  "######..#####.........", // 1
  "......................", // 0
];
// the passes: a bar each. in: the height he comes in at (rows), out: the door on the right, mode and size
// the height a pass leaves at is the height the next one comes in at
const winOf = (legs, k) => { const m = legs[k + 1] ? legs[k + 1].in : 10.4, h = legs[k].room || 1.1; return [m - h, m + h]; };
const LEGS = [
  { name: "cube", mode: "cube", in: 2.5, calmIn: 1, out: "low", orbs: [[36, 3.45, 5.6]] },
  { name: "cube", mode: "cube", in: 7.5, out: "high", orbs: [[36, 2.5, 8.75]], rule: (x, y) => y > 7 },
  { name: "ship", mode: "ship", in: 9.5, out: "low" }, { name: "ship", mode: "ship", in: 4.5, out: "high", rule: (x, y) => x < 16.5 || y > 9.35 },
  { name: "ball", mode: "ball", in: 9.5, out: "low", rule: (x, y) => x < 14 || y < 8 }, { name: "ball", mode: "ball", in: 4.5, out: "high" },
  { name: "wave", mode: "wave", in: 9.5, out: "low" }, { name: "wave", mode: "wave", in: 4.5, out: "high", room: 1.6, rule: (x, y) => x < 17 || y > 8 },
];
const HOW = { cube: { grid: 4, tap: true, gap: 0.5, D: 6 }, ball: { grid: 4, tap: true, gap: 0.5, D: 7 }, ship: { grid: 4, D: 5, min: 0.5, max: 1 }, wave: { grid: 8, D: 5, min: 0.5, max: 1.25 } };
const G = { pass: k => 100 + k, target: k => 130 + k, shut: k => 160 + k, on: k => 190 + k }, half = m => m === "wave" ? 5 : 15;
const GATE = 62;   // how far in he changes: early, so a stray tap still leaves time to see the first spike
const n8 = l => l.length === LEGS.length;
function world(map = MAP, legs = LEGS) {
  const M = RU.parse(map, { x: X0, y: Y0 }), objs = [O(3801, 15, row(legs[0].in), { 57: "9990", 135: "1", 155: "1" }), ...BP.strip(-60, X0, row(legs[0].in) - 15, 1), ...M.objs];
  for (let x = X0 - 1; x < X1 + 60; x += 22) objs.push(BP.saw(x, row(0) - 4, 13));                                    // the bottom of the picture
  // the right edge: every pass has its own way out, a bit over two blocks high, and saws everywhere else
  const WIN = legs.map((L, k) => winOf(legs, k)), shutAt = new Map();
  for (let y = row(0); y < row(ROWS); y += 15) { const r = (y - Y0) / 30, no = WIN.map((d, k) => k).filter(k => r < WIN[k][0] - 0.35 || r > WIN[k][1] + 0.35), put = g => { const v = BP.saw(X1 + 2, y, 9); if (g) v.props = { ...v.props, 57: g }; objs.push(v); };
    if (no.length === legs.length) put(); else no.forEach(k => put(String(G.shut(k)))); }
  const tog = (g, on, x, y, q) => O(1049, x, y, { 51: String(g), 56: on ? "1" : "0", 36: "1", ...HIDE, ...q });
  legs.forEach((L, k) => { const g = String(G.pass(k)), last = k === legs.length - 1, N = legs[k + 1], [a, b] = winOf(legs, k), cy = row((a + b) / 2);
    if (k) { objs.push(tog(G.pass(k), 0, 2, Y0 - 100), tog(G.shut(k), 0, 2, Y0 - 100)); for (const d of [-30, 0, 30]) objs.push(tog(G.shut(k), 1, X0 + 56, row(L.in) + d, { 11: "1", 57: g }), tog(G.shut(k - 1), 0, X0 + 56, row(L.in) + d, { 11: "1", 57: g }));  for (const d of [-30, 0, 30]) objs.push(tog(G.pass(k - 1), 0, X0 + 56, row(L.in) + d, { 11: "1", 57: g })); }
    // the gate just inside the left edge
    if (!k || legs[k - 1].mode !== L.mode) if (k) for (const d of [-60, 0, 60]) objs.push(O(BP.ID[L.mode], X0 + GATE, row(L.in) + d, { ...BP.FREE, ...BP.QUIET, 57: g }));
    for (const [id, b, r] of L.orbs || []) objs.push(O(id, X0 + b * per * V, row(r), { 57: g }));
    if (last) return;
    const hx = X1 + half(L.mode) - (k ? 14.7 : 14);   // his front meets the door's face as he reaches X1
    for (const d of [-30, 0, 30]) { objs.push(O(1268, hx + 9, cy + d, { 11: "1", 36: "1", 51: String(G.on(k + 1)), 63: "0.1", ...HIDE, 57: g })); if (!d) objs.push(O(2902, hx + 15, cy, { 11: "1", 36: "1", 350: "1", 116: "1", ...HIDE, 51: String(G.target(k + 1)), 57: g })); }
    objs.push(tog(G.pass(k + 1), 1, 6, Y0 - 160 - 30 * k, { 62: "1", 57: String(G.on(k + 1)) }));   // 0.1 s later, on the other side: his way out must not touch the next pass's switches
    objs.push(O(2064, X0, row(N.in), { ...HIDE, 57: String(G.target(k + 1)) })); });
  // a wave comes in over ground it can slide on, and under a roof it can slide on: nobody dies before he has seen what he is
  for (const [c, r] of [[0, 6], [1, 6], [2, 6], [3, 6], [4, 6], [5, 6], [0, 1], [1, 1], [2, 1], [3, 1], [4, 1], [5, 1], [2, 12], [3, 12], [4, 12], [5, 12], [6, 12], [7, 12]]) objs.push(O(1755, X0 + c * 30 + 15, row(r) + 15, HIDE));
  for (const [c, r] of [[6, 6], [6, 1]]) objs.push(O(1755, X0 + c * 30 + 12, row(r) + 23, HIDE));   // and off the end of it
  // out of the screen he is a cube again, on real ground
  if (n8(legs)) for (const d of [-60, 0, 60]) objs.push(O(BP.ID.cube, X1 + 74, row(10.4) + d, { ...BP.FREE, ...BP.QUIET }));
  if (n8(legs)) objs.push(...BP.strip(X1 + 48, X1 + 48 + 30 * 40, row(6) + 15, 1));
  if (n8(legs)) objs.push(O(1, X1 + OUT_B * per * V, Y0 - 1000, HIDE));   // the level ends out there
  return { M, objs, header: GD.DEFAULT_HEADER.replace(/(^|,)kA4,\d+/, "$1kA4,0").replace(/(^|,)kA36,\d+/, "$1kA36,9990") };
}
const legsOf = legs => legs.map((L, k) => ({ ...HOW[L.mode], name: L.name + " " + k, to: 4 * k + 4, quiet: 4 * k + (L.calmIn ? L.calmIn : L.mode === "cube" ? 1 : 1), calm: 0.25, end: row(legs[k + 1] ? legs[k + 1].in : 10.4), slack: legs[k + 1] ? 0.9 : 1, air: L.orbs && (s => true), rule: L.rule && (s => (s.tpd || 0) !== k || L.rule((s.x - X0) / 30, (s.y - Y0) / 30)) }));
// ---- the look: an old arcade screen that wraps. Each way through has the colour of its mode; the door he leaves by and the gate he comes
// back in by share the NEXT one's colour and its sign, so where to go and where he will be is on the screen a whole crossing ahead. Small
// squares lie along the way and are eaten as he goes.
const COL = { cube: "#ffd23e", ship: "#38d5ff", ball: "#6dff9a", wave: "#cf8bff" }, SKY = { cube: "#120d1c", ship: "#07141f", ball: "#08170f", wave: "#150b22" };
const RED = "#ff3558", PALE = "#ffd9df", WALL = "#3a50b4", WALL2 = "#26378a", DARK = "#05060e", XM = (X0 + X1) / 2, YM = Y0 + ROWS * 15, OUT_B = 3.2;
function sign(k, mode, x, y, s, col, z, zo, g) {   // the mode as a plain sign, s = half its size
  if (mode === "cube") { k.rect(x - s, y - s, x + s, y + s, col, z, zo, g); k.rect(x - s * 0.62, y - s * 0.62, x + s * 0.62, y + s * 0.62, DARK, z, zo + 1, g); k.rect(x - s * 0.28, y - s * 0.28, x + s * 0.28, y + s * 0.28, col, z, zo + 2, g); }
  if (mode === "ship") { k.poly([[x - s * 1.1, y - s * 0.75], [x + s * 1.35, y], [x - s * 1.1, y + s * 0.75], [x - s * 0.55, y]], col, z, zo, g); }
  if (mode === "ball") { k.disk(x, y, s * 2.1, s * 2.1, col, z, zo, g); k.disk(x, y, s * 1.3, s * 1.3, DARK, z, zo + 1, g); k.bar(x - s * 0.6, y - s * 0.6, x + s * 0.6, y + s * 0.6, s * 0.36, col, z, zo + 2, g); }
  if (mode === "wave") { const p = [[-1.2, -0.6], [-0.4, 0.6], [0.4, -0.6], [1.2, 0.6]].map(([a, b]) => [x + a * s, y + b * s]); for (let i = 0; i < 3; i++) k.bar(...p[i], ...p[i + 1], s * 0.42, col, z, zo, g); }
}
function draw(W, events, path, song, legs = LEGS) {
  const k = CK.kit({ name: "GDLM wrap lab", song: song.song, offset: song.offset, period: per, t0: T0, path, header: W.header, bg: DARK, clock: true }), { rect, bar, tri, disk, at, al, mv, tint, hidden, group } = k, sec = b => T0 + b * per, n = legs.length;
  const { solid } = cellsOf(MAP), X = i => X0 + i * 30, own = { own: "trim" }, sky = { own: "sky" };
  rect(X0 - 60, Y0 - 90, X1 + 6, Y0 + 480, SKY.cube, "B5", 0, null, sky);
  legs.forEach((L, i) => { if (i && legs[i - 1].mode !== L.mode) { tint(sec(4 * i), COL.cube, "trim", COL[L.mode], 0.25); tint(sec(4 * i), SKY.cube, "sky", SKY[L.mode], 0.25); } });
  // the walls: dark blue, one clean line round each in the colour of the moment
  const has = (i, j) => solid.has(i + "," + j);
  for (let j = 0; j < ROWS; j++) for (let i = 0; i < COLS; i++) { if (!has(i, j) || has(i - 1, j)) continue; let e = i; while (has(e, j)) e++; const right = j === ROWS - 1 ? X1 + 60 : e >= COLS ? X1 - 8 : X(e), left = i ? X(i) : X0 - 60; rect(left, row(j) - (has(i, j - 1) ? 0.5 : 0), right, row(j + 1) + (j === ROWS - 1 ? 40 : 0), WALL, "B2", 2);
    if (j < ROWS - 1) rect(left + (i ? 7 : 0), row(j) + 7, right - 7, row(j + 1) - 7, WALL2, "B2", 3); }
  const line = (x0, y0, x1, y1) => rect(x0, y0, x1, y1, COL.cube, "B2", 6, null, own);
  for (let j = 0; j < ROWS; j++) for (let i = 0; i < COLS; i++) if (has(i, j)) { const x1 = i === COLS - 1 ? X1 - 8 : X(i + 1); if (!has(i, j + 1) && j < ROWS - 1) line(X(i), row(j + 1) - 3, x1, row(j + 1)); if (!has(i, j - 1)) line(X(i), row(j), x1, row(j) + 3); if (i && !has(i - 1, j)) line(X(i), row(j), X(i) + 3, row(j + 1)); if (i < COLS - 1 && !has(i + 1, j)) line(X(i + 1) - 3, row(j), X(i + 1), row(j + 1)); }
  // what kills: red with a pale core, always
  const tooth = (x0, x1, y, h, g) => { tri(x0, x1, y, h, RED, "B1", 3, g); const m = (x0 + x1) / 2, w = (x1 - x0) * 0.2; tri(m - w, m + w, y, h * 0.55, PALE, "B1", 4, g); };
  [...MAP].forEach((l, q) => [...l].forEach((c, i) => { const j = ROWS - 1 - q; if (c === "v") tooth(X(i) + 2, X(i) + 28, row(j + 1), -27); if (c === "^") tooth(X(i) + 2, X(i) + 28, row(j), 27); }));
  rect(X0 - 60, Y0 - 60, X1 + 6, Y0 - 8, RED, "B1", 2); for (let x = X0 - 10; x < X1 - 10; x += 22) tooth(x, x + 22, Y0 - 8.5, 19);
  // the right edge: teeth everywhere but where this crossing leaves
  const shut = i => (y => { const r = (y - Y0) / 30, [a, b] = winOf(legs, i); return r < a - 0.35 || r > b + 0.35; });
  for (let y = row(0); y < row(ROWS - 1); y += 15) { const s = legs.map((L, i) => shut(i)(y)), g = s.every(v => v) ? null : group(), h = 7.5; rect(X1 - 4, y - h, X1 + 6, y + h, RED, "B1", 5, g); k.poly([[X1 - 3.5, y - h], [X1 - 3.5, y + h], [X1 - 14, y]], RED, "B1", 5, g);
    if (g) { al(0, g, s[0] ? 1 : 0, 0); s.forEach((v, i) => { if (i && v !== s[i - 1]) al(sec(4 * i) - (v ? 0 : 0.02), g, v ? 1 : 0, 0.15); }); } }
  // doors: a way out on the right and the way in on the left, both in the next one's colour with its sign
  rect(X0 - 60, Y0 - 60, X0 - 9, row(ROWS), "#0b1026", "B1", 8); rect(X1 + 6, Y0 - 90, X1 + 48, Y0 + 480, "#0b1026", "B1", 8);
  legs.forEach((L, i) => { const N = legs[i + 1], col = N ? COL[N.mode] : "#ffffff", [a, b] = winOf(legs, i), y0 = row(a), y1 = row(b), from = sec(4 * i), g = hidden();
    al(i ? from + 0.05 : 0, g, 1, i ? 0.2 : 0); al(from + 4 * per + 0.02, g, 0, 0.15);
    rect(X1 + 6, y0, X1 + 48, y1, col, "B1", 9, g); for (const y of [y0, y1]) rect(X1 - 12, y - 2, X1 + 8, y + 2, col, "B1", 10, g);
    for (let m = 0; m < 3; m++) { const q = group(), x = X1 - 62 + m * 15, y = row((a + b) / 2); k.poly([[x, y - 10], [x + 9, y], [x, y + 10], [x + 4, y + 10], [x + 13, y], [x + 4, y - 10]], col, "B3", 5, [g, q]); al(0, q, 0.25, 0); for (let e = 0; e < 4; e++) { const t = from + (e + m * 0.16) * per; if (t > 0) { al(t, q, 1, 0.05); al(t + 0.12, q, 0.25, 0.22); } } }
    if (!N) return; const e = hidden(), y = row(N.in), lit = hidden();   // the way in, on the screen a whole crossing ahead, bright for the last beat
    al(i ? from + 0.05 : 0, e, 0.55, i ? 0.2 : 0); al(from + 3 * per, e, 1, 0.1); al(from + 5.4 * per, e, 0, 0.3); al(from + 3 * per, lit, 1, 0.1); al(from + 4.6 * per, lit, 0, 0.3);
    rect(X0 - 16, y - 34, X0 - 9, y + 34, col, "B1", 9, e); for (const d of [-34, 34]) rect(X0 - 12, y + d - 2, X0 + 8, y + d + 2, col, "B1", 10, e);
    if (L.mode !== N.mode) { for (const d of [-1, 1]) for (let m = 0; m < 3; m++) rect(X0 + 82, y + d * (16 + m * 11) - 4, X0 + 86, y + d * (16 + m * 11) + 4, col, "B3", 6, e); }
    sign(k, N.mode, X0 + 34, y, 11, col, "B3", 6, e); rect(X0 - 9, y - 34, X0 + 120, y + 34, col, "B4", 2, lit, { opacity: 0.16 }); });
  // the way: little squares, eaten one by one; a bigger tilted one where the button goes down
  const press = new Set(events.filter(e => e.type === "press").map(e => e.tick));
  legs.forEach((L, i) => { const f = path.findIndex(p => p.tp === i), t0 = i ? f : TK(0), t1 = TK(4 * i + 4), col = mix(COL[L.mode], "#ffffff", 0.35), show = [0, 1, 2, 3].map(() => hidden()); show.forEach((g, m) => al(i ? sec(4 * i) - 0.12 + m * 0.07 : 0, g, 1, i ? 0.1 : 0));
    const dot = (t, big) => { const p = path[t], u = (p.x - X0) / LEN; if (u < 0.09 || u > 0.93) return; const e = group(), gs = [show[Math.min(3, Math.floor(u * 4))], e], y = p.y; if (big) { bar(p.x - 5.5, y, p.x + 5.5, y, 11, "#ffffff", "B3", 4, gs); k.out[k.out.length - 1].rot = 45; } else rect(p.x - 3, y - 3, p.x + 3, y + 3, col, "B3", 3, gs); al(t / 240 - 0.02, e, 0, 0.03); };
    const big = [...press].filter(t => t >= t0 && t < t1); big.forEach(t => dot(t, true)); for (let t = t0 + 12; t < t1; t += 26) if (!big.some(b => Math.abs(b - t) < 14)) dot(t); });
  // the lamps on the top wall: one more for every crossing done; low in it, as GD's progress bar lies over the top 20 units or so
  for (let i = 0; i < n; i++) { const x = XM + (i - (n - 1) / 2) * 42, y = row(ROWS - 1) + 11.5, g = hidden(), c = COL[legs[i].mode]; sign(k, legs[i].mode, x, y, 7.5, "#8fa2f0", "B2", 8); sign(k, legs[i].mode, x, y, 7.5, c, "B1", 2, g); al(sec(4 * i + 4), g, 1, 0.12); }
  // an orb is on the screen for its own crossing only
  for (const o of W.objs) if (+o.id === 36) { const i = +o.props[57] - 100, g = hidden(); o.props = { ...o.props, 57: o.props[57] + "." + g }; al(i ? sec(4 * i) + 0.05 : 0, g, 1, i ? 0.15 : 0); al(sec(4 * i + 4), g, 0, 0.1); }
  outside(k, path, sec, n);
  { const g = k.hidden(); for (const o of W.objs) if (+o.id === 2902 || +o.id === 2064) o.props = { ...o.props, 57: o.props[57] + "." + g }; al(0, g, 0, 0); }   // GD draws these even when they are set not to show
  k.camera(t => { const b = (t - T0) / per - 4 * n, u = CK.smooth((b + 0.7) / 2.2), p = k.posAt(t); return { x: XM + u * (Math.min(p.x + 90, path[path.length - 1].x - 10) - XM), y: YM }; }, [[0, 0.76]]);
  return k;
}
// out of the machine at last: morning, a square sun, the side of the cabinet left behind
function outside(k, path, sec, n) { const { rect } = k, x0 = X1 + 48, x1 = x0 + 1100, z = "B5";
  const S = ["#ffb36b", "#ff9a76", "#f77f86", "#d96a94", "#a95c9f"]; for (let i = 0; i < 20; i++) { const u = i / 19 * 4, j = Math.min(3, Math.floor(u)); rect(x0, Y0 - 500 + i * 55, x1, Y0 - 430 + i * 55, mix(S[j], S[j + 1], u - j), z, i / 100); }
  const sx = x0 + 270, sy = YM + 75, u = 16; for (let i = -5; i <= 5; i++) for (let w = 0, j = -5; j <= 5; j++) if (i * i + j * j < 29) { if (j === -5 || (i * i + (j - 1) * (j - 1) >= 29)) { let e = j; while (e <= 5 && i * i + e * e < 29) e++; rect(sx + i * u, sy + j * u, sx + (i + 1) * u, sy + e * u, "#fff0b8", z, 2); } }
  const top = row(6) + 15;   // the ground out there: steps of grass over earth, and far hills
  [[120, 60, 260], [430, 95, 200], [700, 50, 330]].forEach(([x, h, w]) => { for (let i = 0; i < 4; i++) rect(x0 + x + i * 26, top, x0 + x + w - i * 26, top + h * (i + 1) / 4, "#b0567f", "B4", 3); });
  rect(x0, top - 300, x1, top, "#4a2348", "B2", 1); rect(x0, top - 9, x1, top, "#ffd98a", "B2", 3);
  for (let x = x0 + 8, i = 0; x < x1 - 30; x += 46, i++) { const h = [9, 15, 6, 12, 18][i * 7 % 5]; rect(x, top - 9 - h, x + 24, top - 8, "#ffd98a", "B2", 3); }
  [[80, 150, 150], [420, 210, 190], [250, -230, 210], [640, -60, 170], [560, 120, 120]].forEach(([x, y, w]) => { rect(x0 + x, YM + y, x0 + x + w, YM + y + 18, "#ffe3cf", "B4", 1); rect(x0 + x + 30, YM + y + 18, x0 + x + w - 40, YM + y + 36, "#ffe3cf", "B4", 1); });
}
// the presses for these passes; for the whole run also moved to where a hand has room
function found(W, legs) {
  const r = RU.search(GD, { objs: W.objs, header: W.header, legs: legsOf(legs), t0: T0, period: per, keep: 300 });
  if (legs.length === LEGS.length) r.events = EC.easeAll(GD, GD.playWorld(GD.makeWorld(W.objs, W.header)), RU.prune(GD, W.objs, W.header, r.events, TK(4 * legs.length) - 6).events, { room: 4 }).events;
  return r;
}
function cellsOf(map) { const solid = new Set(); map.forEach((l, q) => [...l].forEach((c, i) => { if (c === "#") solid.add(i + "," + (map.length - 1 - q)); })); return { solid }; }
module.exports = { winOf, draw, MAP, LEGS, world, legsOf, TK, row, per, T0, X0, X1, Y0 };
if (require.main === module) {
  const n = +process.argv[2] || LEGS.length, legs = LEGS.slice(0, n), W = world(MAP, legs); const t = Date.now();
  try { const r = found(W, legs); console.log(r.log, Date.now() - t, r.events.filter(e => e.type === "press").map(e => +((e.tick / 240 - T0) / per).toFixed(2)).join(" ")); show(W, r.events, TK(4 * n) - 6); if (n === LEGS.length) console.log(RU.report(GD, { ...W, cells: W.M.cells, events: r.events, legs: legsOf(legs), t0: T0, period: per, probe: { min: 2 } }).text.join("\n")); if (n === LEGS.length) { const w = GD.makeWorld(W.objs, W.header), run = GD.run(w, r.events); console.log("a clumsy hand dies: " + legs.map((L, i) => L.mode === "ship" || L.mode === "wave" ? L.mode + i + " " + JSON.stringify(require("../../lib/flyhand.js").rate(GD, w, run, { mode: L.mode, events: r.events, a: TK(4 * i) + 20, b: TK(4 * i + 4) - 30, trials: 12, seed: 3 })).slice(0, 260) : "").filter(Boolean).join("\n")); } }
  catch (e) { console.log(e.message, Date.now() - t, e.log); if (!e.beam) throw e; const n0 = e.beam[0], q = RU.play(GD, W.objs, W.header, n0.ev, n0.vs[0].tick + 120), z = q[q.length - 1]; console.log("goes on to", q.length, ((z.x - X0) / 30).toFixed(1), ((z.y - Y0) / 30).toFixed(1), q.dead); show(W, n0.ev, q.length); process.exit(1); }
}
function show(W, ev, ticks) { const p = RU.play(GD, W.objs, W.header, ev, ticks); for (let k = 0; k < 9; k++) { const q = p.filter(a => a.tp === k); if (!q.length) break; const g = [...MAP].map(l => [...l.replace(/ /g, ".")]);
  for (const a of q) { const i = Math.floor((a.x - X0) / 30), j = 12 - Math.floor((a.y - Y0) / 30); if (g[j] && g[j][i] !== undefined) g[j][i] = g[j][i] === "." ? "*" : g[j][i] === "*" ? "*" : "@"; }
  for (const e of ev.filter(e => e.type === "press")) { const a = p[e.tick]; if (a && a.tp === k) { const i = Math.floor((a.x - X0) / 30), j = 12 - Math.floor((a.y - Y0) / 30); if (g[j] && g[j][i]) g[j][i] = "P"; } } console.log("pass " + k + " " + q[Math.min(60, q.length - 1)].mode + " " + (p.dead || "") + "\n" + g.map((l, r) => String(12 - r).padStart(3) + " " + l.join("")).join("\n")); } }
if (require.main === module && process.argv.includes("--save")) {
  const W = world(), r = found(W, LEGS), path = RU.play(GD, W.objs, W.header, r.events, TK(LEGS.length * 4 + OUT_B + 1)), beat = +(process.argv[process.argv.indexOf("--beat") + 1] || 0) || 66;
  console.log("path", path.length, path.dead || "to the end"); const k = draw(W, r.events, path, CK.songAt(720737, beat, T0));
  for (const o of W.objs) if (+o.id === 36) o.show = true;
  k.save(W.objs, r.events, "levels/lab/gdlm_wrap_lab.gdlvl", { cover: true, tuck: true });
}
