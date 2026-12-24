#!/usr/bin/env node
"use strict";
// tools/concepts/keep.js -- a castle tower of three floors that is played three times: up as a cube over the platforms, back down through the
// same rooms as a ship, and up once more as a mini cube through the gap under the platforms. One set of blocks; nobody is teleported, he turns at
// the walls. Evgeni 2026-12-24: "we can, in theory, also reuse our own paths, with different modes". CONCEPTS.md round 3; lib/reuse.js.
//   node tools/concepts/keep.js [crossings] [--save]   find the presses, print every crossing as text and the checks; --save writes the lab level
if (require.main === module) require("../heavy.js").claim();
const { GD } = require("../io.js"), BP = require("../../lib/beatplan.js"), RU = require("../../lib/reuse.js"), CK = require("../conceptkit.js"), EC = require("../edgecentre.js"), { O, HIDE } = BP, { mix } = CK;
const per = 60 / 118.3, V = 311.58, XL = 330, W = 4 * per * V, XR = XL + W, T0 = XL / V, Y0 = 600, H = 210, COLS = 21, TK = b => Math.round((T0 + b * per) * 240);
// the three floors, top one first. Each: hanging from the roof (two rows), standing on the platforms, the platforms, the crawlway under them, the slab
const FLOORS = [
  { hang: ["......##........##...", "......v.............."], on: ".....................", plat: "......####....#######", gap: "....A......^^........", slab: "....#################", dx: [15, 22, 30] },
  { hang: [".....##.....##.......", "............v........"], on: ".....................", plat: ".....##....####......", gap: "........^^...........", slab: "#################....", dx: [-28, -20, -13] },
  { hang: [".......##.....##.....", "...............v....."], on: ".....................", plat: ".......###....##.....", gap: "....^......^^........", slab: "#####################", dx: [15, 22, 30] },
];
const floorY = k => Y0 + k * H, CX = i => XL + i * 30 + 15, N = 9;
// the crossings: which floor, which way, what he is
const WAY = [[0, 1, "cube"], [1, -1, "cube"], [2, 1, "cube"], [2, -1, "ship"], [1, 1, "ship"], [0, -1, "ship"], [0, 1, "mini"], [1, -1, "mini"], [2, 1, "mini"]].map(([floor, dir, mode], c) => ({ c, floor, dir, mode, ch: c ? 40 + c : 0 }));
// pads and orbs of one crossing: [id, distance from the wall he runs to, height over that floor's slab]. An orb works once, so each crossing has its own
const MINI = [[1332, 88, 3], [1333, 0, 132], [1333, -79, 205]];
const LIFT = { 0: [[1332, 52, 3], [1333, -30, 219]], 1: [[1332, 52, 3], [1333, -30, 219]], 6: MINI, 7: MINI };
const G = { on: c => 100 + c };
const tog = (g, on, x, y, ch, q) => O(1049, x, y, { 51: String(g), 56: on ? "1" : "0", 36: "1", ...HIDE, ...(ch ? { 170: String(ch) } : {}), ...q });
function world(n = N) {
  const objs = [O(3801, 15, Y0 + 15, { 57: "9990", 135: "1", 155: "1" }), ...BP.strip(-60, XL, Y0, 1)], cells = [], put = (o, c, i, k, what) => { objs.push(o); cells.push({ c, i, k, what, x: o.x, y: o.y }); };
  [...FLOORS].reverse().forEach((F, k) => { const y = floorY(k), [dl, dg, dr] = F.dx, pl = i => (i < 11 ? dl : dr), each = (l, f) => [...l].forEach((c, i) => c !== "." && f(c, i));
    each(F.slab, (c, i) => put(O(1, CX(i), y - 15, HIDE), "#", i, k, "slab")); each(F.plat, (c, i) => put(O(1, CX(i) + pl(i), y + 34, HIDE), "#", i, k, "plat"));
    each(F.on, (c, i) => put(c === "#" ? O(1, CX(i) + pl(i), y + 64, HIDE) : O(8, CX(i) + pl(i), y + 64, HIDE), c, i, k, "on")); each(F.gap, (c, i) => { if (c === "A") put(O(1, CX(i) + dg, y + 15, HIDE), "#", i, k, "post"); put(O(8, CX(i) + dg, y + (c === "A" ? 45 : 15), HIDE), "^", i, k, "gap"); });
    F.hang.forEach((l, r) => each(l, (c, i) => put(c === "#" ? O(1, CX(i), y + 165 - r * 30, HIDE) : O(8, CX(i), y + 165 - r * 30, HIDE, { rot: 180 }), c, i, k, "hang"))); });
  for (let i = 0; i < COLS; i++) objs.push(O(1, CX(i), floorY(3) - 15, HIDE));          // the roof
  objs.push(...BP.strip(XR - 6, XR + 900, floorY(2), 1));                                // the way out at the top, over the wall
  for (const w of WAY.slice(0, n)) { const end = w.dir > 0 ? XR : XL, start = w.dir > 0 ? XL : XR, y = floorY(w.floor), g = String(G.on(w.c));
    if (w.c) objs.push(tog(G.on(w.c), 0, 2, Y0 - 100), tog(G.on(w.c), 1, start + w.dir * 4, y + 90, w.ch), tog(G.on(w.c - 1), 0, start + w.dir * 160, y + 90, w.ch));
    for (const [id, d, h] of LIFT[w.c] || []) objs.push(O(id, d < 0 ? end + w.dir * d : end - w.dir * d, y + h, { 57: g }));
    // the mini cube's gate stands before the wall, on the way down: he is down and turned well before the first click
    const q = w.mode === "mini" ? String(G.on(w.c - 1)) : g;
    if (w.c && WAY[w.c - 1].mode !== w.mode) for (const d of [30, 90, 150]) { objs.push(O(w.mode === "ship" ? BP.ID.ship : BP.ID.cube, start + w.dir * 48, y + d, { ...BP.FREE, ...BP.QUIET, 57: q })); if (w.mode === "mini") objs.push(O(BP.ID.mini, start + w.dir * 48, y + d, { ...BP.QUIET, 57: q })); }
    if (w.c < N - 1) { const left = w.dir > 0; objs.push(O(2900, end, y + 90, { 166: "2", 167: left ? "3" : "4", 170: String(w.ch), 171: "1", 173: String(WAY[w.c + 1].ch), 135: "1" }, { flipX: left })); } }
  objs.push(O(1, XR + 560, Y0 - 1000, HIDE));
  return { objs, cells, header: GD.DEFAULT_HEADER.replace(/(^|,)kA4,\d+/, "$1kA4,0").replace(/(^|,)kA36,\d+/, "$1kA36,9990") };
}
const HOW = { cube: { grid: 4, tap: true, gap: 0.5, D: 6 }, mini: { grid: 8, tap: true, gap: 0.5, D: 5 }, ship: { grid: 4, D: 5, min: 0.5, max: 1 } };
function legsOf(n, objs) { return WAY.slice(0, n).map(w => { const orbs = objs.filter(o => (o.id === 36 || o.id === 1333) && [G.on(w.c), G.on(w.c - 1)].includes(+o.props[57]));
  const at = s => { const [x, y] = GD.worldXY(s); return [(x - XL) / 30, y - floorY(w.floor)]; };
  return { ...HOW[w.mode], name: w.mode + " " + w.c, to: 4 * w.c + 4, calm: w.c === 2 ? 1.1 : 0, quiet: 4 * w.c + (w.c === 0 ? 0.6 : LIFT[w.c - 1] ? 0 : 0.4), ...(LIFT[w.c] ? { end: floorY(w.floor) + 170, slack: 2 } : WAY[w.c + 1] && WAY[w.c + 1].floor < w.floor ? { end: floorY(w.floor) - 10, slack: 2 } : {}), rule: s => { const [i, y] = at(s), u = w.dir > 0 ? i : COLS - i; return !(u > 5 && u < 17 && (y < 0 || y > H)); }, air: s => { const [x, y] = GD.worldXY(s); return orbs.some(o => Math.abs(o.x - x) < 32 && Math.abs(o.y - y) < 32); },
    score: s => { const [i, y] = at(s), u = w.dir > 0 ? i : COLS - i; let v = 0;
      if (w.mode === "mini" && u > 6 && u < 15 && y > 45) v -= 0.6; if (w.mode === "cube" && u > 6.5 && u < 14 && y < 49) v -= 0.6; if (w.mode === "ship" && (s.grounded || Math.abs(s.vy) < 0.01)) v -= 0.8; if (y < 0) v -= 3; return v; } }; }); }
function show(Wd, ev, ticks) { const p = RU.play(GD, Wd.objs, Wd.header, ev, ticks); console.log("path", p.length, p.dead || "alive");
  for (const w of WAY) { const a = TK(4 * w.c), b = Math.min(TK(4 * w.c + 4), p.length); if (a >= p.length) break; const g = Array.from({ length: 28 }, () => Array(COLS + 2).fill("."));
    const cell = (x, y, c) => { const i = Math.floor((x - XL) / 30) + 1, j = Math.floor((y - Y0 + 30) / 15); const r = 27 - (j - w.floor * 14); if (g[r] && g[r][i] !== undefined) g[r][i] = c; };
    for (const q of Wd.cells) { cell(q.x, q.y - 7, q.c); cell(q.x, q.y + 7, q.c); } for (let t = a; t < b; t++) cell(p[t].x, p[t].y, "*"); for (const e of ev) if (e.type === "press" && e.tick >= a && e.tick < b) cell(p[e.tick].x, p[e.tick].y, "P");
    console.log(`crossing ${w.c} ${w.mode} ${w.dir > 0 ? "->" : "<-"}\n` + g.slice(6).map(l => l.join("")).join("\n")); } return p; }
const run = W => { const legs = legsOf(N, W.objs), r = RU.search(GD, { objs: W.objs, header: W.header, legs, t0: T0, period: per, keep: 300 }), q = RU.prune(GD, W.objs, W.header, r.events, TK(4 * N) - 6); return { legs, events: EC.easeAll(GD, GD.playWorld(GD.makeWorld(W.objs, W.header)), q.events, { room: 4 }).events }; };   // (and the tight clicks moved to where a hand has room)

// ---- the look: a stone keep at dusk, at night and at dawn. Each way through has its colour; the next one's gate, arrows and marks are lit in
// that colour before he gets there, and every floor keeps a lamp for each time he has crossed it.
const COL = { cube: "#ffc845", ship: "#4fd0ff", mini: "#ff8fd0" }, GLASS = { cube: "#8a4350", ship: "#1f3f73", mini: "#a8705a" }, BACK = { cube: "#231a26", ship: "#131b2c", mini: "#2a2030" };
const STONE = "#8d849b", STONE2 = "#776e87", RIM = "#d9d0e2", RED = "#ff3558", PALE = "#ffd9df", DARK = "#0b0912", XM = (XL + XR) / 2, L0 = XL - 15, R0 = XR + 15, OUT_B = 3.2;
function sign(k, mode, x, y, s, col, z, zo, g) {
  if (mode === "ship") return k.poly([[x - s * 1.1, y - s * 0.75], [x + s * 1.35, y], [x - s * 1.1, y + s * 0.75], [x - s * 0.55, y]], col, z, zo, g);
  if (mode === "mini") s *= 0.62; k.rect(x - s, y - s, x + s, y + s, col, z, zo, g); k.rect(x - s * 0.55, y - s * 0.55, x + s * 0.55, y + s * 0.55, DARK, z, zo + 1, g);
}
function draw(W, events, path, song) {
  const k = CK.kit({ name: "GDLM keep lab", song: song.song, offset: song.offset, period: per, t0: T0, path, header: W.header, bg: DARK, clock: true }), { rect, bar, tri, poly, al, mv, tint, hidden, group } = k, sec = b => T0 + b * per, top = floorY(3);
  const back = { own: "back" }, glass = { own: "glass" };
  // behind the play: the back wall, a few darker courses of stone, two windows a floor
  rect(L0, Y0 - 30, R0, top, BACK.cube, "B5", 0, null, back);
  for (const [b, m] of [[12, "ship"], [24, "mini"]]) { tint(sec(b), m === "ship" ? BACK.cube : BACK.cube, "back", BACK[m], 0.6); tint(sec(b), GLASS.cube, "glass", GLASS[m], 0.6); }
  for (let f = 0; f < 3; f++) { const y = floorY(f); for (const u of [0.26, 0.74]) { const x = L0 + (R0 - L0) * u; rect(x - 27, y + 62, x + 27, y + 142, DARK, "B5", 2, null, { opacity: 0.55 }); rect(x - 21, y + 68, x + 21, y + 136, GLASS.cube, "B5", 3, null, glass); rect(x - 2, y + 68, x + 2, y + 136, DARK, "B5", 4); rect(x - 21, y + 100, x + 21, y + 103, DARK, "B5", 4); } }
  // the stone he plays on: one row at a time, joined up, lit along the top
  const stone = (x0, x1, y0, y1) => { rect(x0, y0, x1, y1, STONE, "B2", 2); rect(x0, y0, x1, y0 + 8, STONE2, "B2", 3); rect(x0, y1 - 3, x1, y1, RIM, "B2", 5); rect(x0, y0, x1, y0 + 2, DARK, "B2", 5); for (let x = Math.ceil(x0 / 45) * 45 + 8; x < x1 - 10; x += 45) rect(x, y0 + 9, x + 2, y1 - 4, STONE2, "B2", 4); };
  const rows = new Map(); for (const c of W.cells) if (c.c === "#") { const key = c.k + c.what + c.y; if (!rows.has(key)) rows.set(key, []); rows.get(key).push(c.x); }
  const at = new Set(W.cells.filter(c => c.c === "#").map(c => Math.round(c.x) + "," + Math.round(c.y)));
  for (const [key, xs] of rows) { const y = W.cells.find(c => c.k + c.what + c.y === key).y; xs.sort((a, b) => a - b); for (let i = 0; i < xs.length;) { let j = i; while (j + 1 < xs.length && xs[j + 1] - xs[j] < 34) j++; const slab = key.includes("slab"), x0 = slab && xs[i] < XL + 20 ? L0 : xs[i] - 15, x1 = slab && xs[j] > XR - 40 ? R0 : key.includes("plat") && xs[j] > XR - 40 ? R0 : xs[j] + 15;
    if (key.includes("hang")) { const low = !at.has(Math.round(xs[i]) + "," + Math.round(y - 30)); rect(x0, y - 15, x1, y + 15, STONE2, "B2", 2); if (low) { rect(x0 - 3, y - 15, x1 + 3, y - 7, STONE, "B2", 4); rect(x0 - 3, y - 15, x1 + 3, y - 12, RIM, "B2", 5); } } else stone(x0, x1, y - 15, y + 15); i = j + 1; } }
  stone(L0, R0, top - 30, top);
  // over the roof: the sky of the hour, and battlements against it
  rect(L0 - 70, top, R0 + 34, top + 160, GLASS.cube, "B5", 0, null, glass); for (let x = L0 + 10; x < R0 - 20; x += 62) stone(x, x + 34, top, top + 24);
  // chains hold what hangs free over a floor
  for (const [key, xs] of rows) if (key.includes("plat")) { const f = +key[0], y = floorY(f) + 49; for (let i = 0; i < xs.length;) { let j = i; while (j + 1 < xs.length && xs[j + 1] - xs[j] < 34) j++; for (const x of [xs[i] - 5, xs[j] + 5]) rect(x - 1, y, x + 1, floorY(f + 1) - 28, "#4a4260", "B4", 1); i = j + 1; } }
  // what kills: red with a pale core, the way up on a floor, the way down from a roof
  const tooth = (x, y, h) => { tri(x - 13, x + 13, y, h, RED, "B1", 3); tri(x - 5, x + 5, y, h * 0.55, PALE, "B1", 4); };
  for (const c of W.cells) if (c.c === "^") tooth(c.x, c.y - 15, 27); else if (c.c === "v") tooth(c.x, c.y + 15, -27);
  // the two outer walls, with the door he came in by (it falls shut) and the one at the top he leaves by (it opens for the last way up)
  const wall = (x0, x1, y0, y1) => { for (let y = y0; y < y1; y += 35) { const h = Math.min(35, y1 - y); rect(x0, y, x1, y + h, "#4c4560", "B1", 6); rect(x0, y + h - 2, x1, y + h, "#2f2a3e", "B1", 7); } };
  wall(L0 - 70, L0, Y0 - 220, Y0); wall(L0 - 70, L0, Y0 + 66, top); wall(R0, R0 + 34, Y0 - 220, floorY(2)); wall(R0, R0 + 34, floorY(2) + 66, top); rect(L0, Y0 - 220, R0, Y0 - 30, "#4c4560", "B1", 6);
  rect(L0 - 70, Y0, L0, Y0 + 66, DARK, "B4", 1);
  const bars = (x0, x1, y0, col, g) => { for (let x = x0 + 5; x < x1; x += 11) rect(x, y0, x + 4, y0 + 66, col, "B2", 7, g); for (const d of [16, 44]) rect(x0, y0 + d, x1, y0 + d + 4, col, "B2", 8, g); };
  { const a = group(), b = group(); mv(0, a, 0, 70, 0); mv(sec(0.45), a, 0, -70, 0.25); bars(L0 - 34, L0, Y0, "#b9a9c9", a); bars(R0, R0 + 34, floorY(2), "#b9a9c9", b); mv(sec(32.5), b, 0, 70, 0.5); rect(R0, floorY(2), R0 + 34, floorY(2) + 66, "#ffd9a0", "B4", 1); }
  // the turns: where he goes on, up or down, in the colour of what he will be; and the gate that changes him
  WAY.forEach((w, i) => { const n = WAY[i + 1]; if (!n) return; const x = w.dir > 0 ? XR - 14 : XL + 14, y = floorY(w.floor), col = COL[n.mode], g = hidden(), from = sec(4 * i); al(i ? from + 0.1 : 0, g, 0.4, i ? 0.25 : 0); al(from + 2 * per, g, 1, 0.15); al(from + 4.5 * per, g, 0, 0.2);
    const way = Math.sign(n.floor - w.floor), ex = w.dir > 0 ? R0 : L0, y0 = way > 0 ? y + 60 : way < 0 ? y - 80 : y + 60, y1 = way > 0 ? y + 260 : way < 0 ? y + 100 : y + 150;
    rect(ex - w.dir * 5, y0, ex, y1, col, "B1", 9, g);
    for (let m = 0; m < 3; m++) { const q = group(), s = way || 0, X = x - w.dir * 4, Yq = way ? y + (way > 0 ? 120 : 10) + s * m * 17 : y + 105, xx = way ? X : X - w.dir * m * 15, d = -w.dir;
      poly(way ? [[xx - 9, Yq], [xx, Yq + s * 9], [xx + 9, Yq], [xx + 9, Yq + s * 4], [xx, Yq + s * 13], [xx - 9, Yq + s * 4]] : [[xx, Yq - 9], [xx + d * 9, Yq], [xx, Yq + 9], [xx + d * 4, Yq + 9], [xx + d * 13, Yq], [xx + d * 4, Yq - 9]], col, "B3", 6, [g, q]);
      al(0, q, 0.3, 0); for (let e = 0; e < 5; e++) { const t = from + (e + m * 0.16) * per; if (t > 0) { al(t, q, 1, 0.05); al(t + 0.12, q, 0.3, 0.22); } } }
    if (n.mode !== w.mode) { const gx = x + n.dir * 34, v = hidden(), Y = floorY(n.floor); al(from + 2 * per, v, 1, 0.2); al(from + 4.6 * per, v, 0, 0.3); for (const [a, b] of [[0, 180]]) rect(gx - 2, Y + a, gx + 2, Y + b, col, "B3", 5, v); rect(gx, Y, gx + n.dir * 70, Y + 180, col, "B4", 2, v, { opacity: 0.18 }); sign(k, n.mode, gx + n.dir * 38, Y + 100, 13, col, "B3", 6, v); } });
  // the way: small squares, taken one by one; a bigger tilted one where the button goes down
  const press = events.filter(e => e.type === "press").map(e => e.tick);
  WAY.forEach((w, i) => { const t0 = TK(4 * i), t1 = Math.min(TK(4 * i + 4), path.length), col = mix(COL[w.mode], "#ffffff", 0.3), same = i && WAY[i - 1].floor === w.floor, show = [0, 1, 2, 3].map(() => hidden()); show.forEach((g, m) => al(i ? sec(4 * i) - (same ? 0.12 : 0.6) + m * 0.07 : 0, g, 1, i ? 0.12 : 0));
    const dot = (t, big) => { const p = path[t], u = (t - t0) / (t1 - t0), e = group(), gs = [show[Math.min(3, Math.floor(u * 4))], e]; if (big) { bar(p.x - 5, p.y, p.x + 5, p.y, 10, "#ffffff", "B3", 4, gs); k.out[k.out.length - 1].rot = 45; } else rect(p.x - 2.7, p.y - 2.7, p.x + 2.7, p.y + 2.7, col, "B3", 3, gs); al(t / 240 - 0.02, e, 0, 0.03); };
    const big = press.filter(t => t >= t0 && t < t1); big.forEach(t => dot(t, true)); for (let t = t0 + 12; t < t1; t += 26) if (!big.some(b => Math.abs(b - t) < 14)) dot(t); });
  // a lamp on every floor for each time he has been through it
  WAY.forEach((w, i) => { const m = Math.floor(i / 3), x = XM + (m - 1) * 26, y = floorY(w.floor) + 118, g = hidden(); sign(k, w.mode, x, y, 8, "#4a4260", "B5", 6); sign(k, w.mode, x, y, 8, COL[w.mode], "B4", 6, g); al(sec(4 * i + 2), g, 1, 0.15); });
  // a pad or an orb is on the screen for its own crossing only
  for (const o of W.objs) if (+o.id === 1332 || +o.id === 1333) { const i = +o.props[57] - 100, g = hidden(); o.props = { ...o.props, 57: o.props[57] + "." + g }; o.show = true; al(i ? sec(4 * i) + 0.05 : 0, g, 1, i ? 0.15 : 0); al(sec(4 * i + 4.6), g, 0, 0.1); }
  outside(k);
  // the picture stands still from side to side; it goes up and down with the floors, and starts for the next one a little before he does
  const floorAt = b => { const i = Math.max(0, Math.min(N - 1, Math.floor(b / 4))), w = WAY[i], n = WAY[i + 1], u = b - 4 * i, mid = f => floorY(f) + 92; if (!n) return mid(w.floor); const go = (n.floor - w.floor) * H; return mid(w.floor) + go * 0.22 * CK.smooth((u - 1.6) / 1.4) + 0; }, cy = b => { const i = Math.floor(b / 4), u = b - 4 * i; if (i > 0 && i < N && u < 1.3) { const w = WAY[i - 1], a = floorY(w.floor) + 92 + (WAY[i].floor - w.floor) * H * 0.22; return a + (floorAt(b) - a) * CK.smooth((u + 0.5) / 1.8); } if (i < N - 1 && u > 3.5) { const w = WAY[Math.max(0, i)], a = floorAt(b), z = floorY(WAY[Math.max(0, i) + 1].floor) + 92; return a + (z - a) * CK.smooth((u - 3.5) / 1.8); } return floorAt(b); };
  k.camera(t => { const b = (t - T0) / per, u = CK.smooth((b - 4 * N + 0.7) / 2.2), p = k.posAt(t); return { x: XM + u * (Math.min(p.x + 90, path[path.length - 1].x - 10) - XM), y: cy(b) }; }, [[0, 0.8]]);
  return k;
}
// over the wall at last: the sun comes up, a walk along the battlements
function outside(k) { const { rect } = k, x0 = R0 + 34, x1 = x0 + 1100, y = floorY(2), S = ["#ffc07a", "#ffa277", "#ee8480", "#b96f95", "#7d6aa6"];
  for (let i = 0; i < 20; i++) { const u = i / 19 * 4, j = Math.min(3, Math.floor(u)); rect(x0, y - 300 + i * 40, x1, y - 255 + i * 40, mix(S[j], S[j + 1], u - j), "B5", 1 + i); }
  const u = 14, sx = x0 + 300, sy = y + 78; for (let i = -4; i <= 4; i++) { const h = Math.sqrt(20 - i * i) * u; rect(sx + i * u, sy - h, sx + (i + 1) * u + 1, sy + h, "#fff0b8", "B5", 30); }
  [[60, 70, 300], [380, 110, 260], [660, 60, 380]].forEach(([x, h, w]) => { for (let i = 0; i < 4; i++) rect(x0 + x + i * 28, y - 60, x0 + x + w - i * 28, y - 60 + h * (i + 1) / 4, "#8a5a86", "B4", 3); });
  rect(x0, y - 320, x1, y, "#5a5070", "B2", 1); rect(x0, y - 3, x1, y, RIM, "B2", 5); for (let q = 1; q < 7; q++) rect(x0, y - q * 38, x1, y - q * 38 + 2, "#463e59", "B2", 2);
}
module.exports = { world, legsOf, run, draw, WAY, TK, T0, per, XL, XR, floorY };
if (require.main === module) { const n = +process.argv[2] || N, W = world(), legs = legsOf(n, W.objs), beat = e => +((e.tick / 240 - T0) / per).toFixed(2);
  try { const r = n === N ? run(W) : RU.search(GD, { objs: W.objs, header: W.header, legs, t0: T0, period: per, keep: 300 }); console.log(r.events.filter(e => e.type === "press").map(beat).join(" ")); show(W, r.events, TK(4 * n) - 6);
    if (n === N) console.log(RU.report(GD, { ...W, events: r.events, legs, t0: T0, period: per, probe: { min: 2 } }).text.join("\n"));
    if (n === N && process.argv.includes("--save")) { const path = RU.play(GD, W.objs, W.header, r.events, TK(4 * N + OUT_B)), i = process.argv.indexOf("--beat"); console.log("path", path.length, path.dead || "to the end");
      draw(W, r.events, path, CK.songAt(664389, i > 0 ? +process.argv[i + 1] : 64, T0)).save(W.objs, r.events, "levels/lab/gdlm_keep_lab.gdlvl", { cover: true, tuck: true }); }
  } catch (e) { console.log(e.message, (e.log || []).map(l => l.name).join()); if (!e.beam) throw e; show(W, e.beam[0].ev, e.beam[0].vs[0].tick + 130); process.exit(1); } }
