#!/usr/bin/env node
// node tools/concepts/chess.js [--vet] [--out levels/lab/x.gdlvl]    -> levels/lab/gdlm_chess_lab.gdlvl + .planned.json
//
// Concept "The living chessboard" (CONCEPTS.md): the level is a chessboard seen from above, one square = half a beat, and he is a piece on
// it. A promotion rank turns him into another piece, and each piece moves as in chess because GD's modes already do: the knight leaps (cube),
// the bishop goes along the diagonals (wave), the rook along the files (spider), the queen sweeps straight and diagonal lines (dash orbs).
// Red squares are attacked: they kill, and nothing else does. What he lands on or sweeps through is captured. It ends in checkmate.
// How: flown first (lib/beatplan.js); then every square outside the room an early or late player needs turns red, exactly as drawn.
"use strict";
if (require.main === module) require("../heavy.js").claim();
const { GD } = require("../io.js"), BP = require("../../lib/beatplan.js"), CK = require("../conceptkit.js"), { O, HIDE } = BP, { mix, rng } = CK;
const SONG = CK.songAt("554504", 94), BASE = "levels/lab/gdlm_chess_lab.gdlvl", per = SONG.period, S = 311.58 * per / 2, Y0 = 1200, h = k => k * S / 60;   // h: half squares -> rows of 30
const BISHOP = 16, ROOK = 32, QUEEN = 48, MATE = 65, END = 73;

const RISE = [[33, 3], [34, 1], [35, 4], [36, 2], [37, 4], [38, 1], [38.5, 4], [39.5, 0], [40.5, 2], [41.5, -1], [42.5, 3], [43.5, 1], [44, 3], [45, 0], [45.5, 3], [46.5, 1]];   // the rook's files: [beat, rank]
function play(rook = RISE) {
  const P = BP.plan({ GD, period: per, t0: SONG.t0, y: Y0 + 15, speed: "1x", mode: "cube", name: "chess" }), G = (s, e, q = {}) => P.ground(s, e, { base: Y0, ...q });
  G([[4, "jump", { y: h(1) }], [6, "jump", { y: h(2) }], [7.5, "jump", { y: h(1) }], [9, "jump"], [10, "yellow", { y: h(3) }], [12, "jump", { y: h(3) }], [13.5, "jump", { y: h(1) }]], BISHOP);
  P.gate("wave", BISHOP, { slide: BISHOP + 1 });
  P.wave([[17, "s"], [18, "u"], [19, "d"], [20.5, "u"], [21.5, "d"], [22, "u"], [23, "d"], [24.5, "u"], [25, "d"], [25.5, "u"], [27, "d"], [28, "u"], [28.5, "d"], [29.5, "u"], [31, "d"], [ROOK, "s"]]);
  P.setOn(P.pads[P.pads.length - 1]); P.gate("spider", ROOK);
  const base = P.on().y, r = n => n * S / 30;
  P.ground(rook.map(([b, y]) => [b, "jump", { y: r(y) }]), QUEEN, { base });   // (half a beat apart: the next ledge never lies between the last two, or its near end stands in the way)
  P.gate("cube", QUEEN);
  P.ground([[49.5, "jump"], [50, "dash", { hold: 1.5, y: r(1) }], [52.5, "jump"], [53, "dash", { hold: 1, rot: -45, y: r(4) }], [55.5, "jump"], [56, "dash", { hold: 1.5, y: r(5) }], [58.5, "jump"], [59, "dash", { hold: 1.5, rot: 45, y: r(2) }], [61.5, "jump"], [62, "dash", { hold: 2.5, y: r(2) }]], END, { base: P.on().y, tail: 700 });
  P.upTo(P.tickOf(END)); return P;
}

// every square he can need: the planned run with each press and release up to LATE early or late, followed for two entries -> a set of squares
function squares(P) {
  const gx = P.path[P.tickOf(0)].x, gy = P.pads.find(p => p.slide && p.x1 > P.path[P.tickOf(ROOK)].x).y, w = P.world(), E = P.events, N = P.path.length, safe = new Set(), reach = [], LATE = { wave: 17, spider: 24, cube: 24 };
  const half = q => q.mode === "wave" ? 5 : 15, add = (q, m = 5) => { const r = half(q) + m; for (const x of [q.x - r, q.x + r]) for (const y of [q.y - r, q.y + r]) safe.add(Math.floor((x - gx) / S) + "," + Math.floor((y - gy) / S)); reach.push(q); };
  const step = (q, p, m) => { add(q, m); if (p && Math.abs(q.y - p.y) > 40) for (let y = Math.min(q.y, p.y); y < Math.max(q.y, p.y); y += 25) add({ ...q, y }, m); };   // (a spider's teleport sweeps the whole file)
  P.path.forEach((q, i) => step(q, P.path[i - 1], 5));
  const by = x => P.pads.filter(p => Math.abs((p.x0 + p.x1) / 2 - x) < (p.x1 - p.x0) / 2 + 2 * S).map(p => p.y), out = c => c.mode !== "wave" && by(c.x).length && (c.y < Math.min(...by(c.x)) - 0.4 * S || c.mode === "spider" && c.y > Math.max(...by(c.x)) + 0.4 * S);   // past the ledges he has missed
  const go = (ev, from, till) => { const q = GD.startState(w); q.used = []; let j = 0, h = false, p = null; while (q.tick < till && !q.dead) { let pr = false; while (j < ev.length && ev[j].tick === q.tick) { h = ev[j].type === "press"; pr = h; j++; } GD.step(w, q, { press: pr, held: h }); if (q.tick > from && !q.dead) { const c = { x: q.x, y: q.y, mode: q.mode }; if (out(c)) break; step(c, p, 1); p = c; } } };
  E.forEach((e, i) => { const md = P.path[Math.min(N - 1, e.tick)].mode, L = LATE[md] || 20, tap = e.type === "press" && E[i + 1] && E[i + 1].tick - e.tick <= 14; if (e.type === "release" && i && e.tick - E[i - 1].tick <= 14) return;
    for (const d of [-L, -L >> 1, L >> 1, L]) { const ev = E.map((a, k) => k === i || tap && k === i + 1 ? { ...a, tick: a.tick + d } : a); if (ev.some((a, k) => k && a.tick <= ev[k - 1].tick)) continue; const n = E[i + (tap ? 2 : 1)]; go(ev, e.tick + Math.min(d, 0), Math.min(N, n ? n.tick + 20 : N)); } });
  for (const g of P.gates) if (!g.speed) { const t = P.path.findIndex(q => q.x > g.x); for (const way of [[], [[1, 121]], [[1, 12]], [[30, 12]]]) { const ev = E.filter(e => e.tick < t); if (ev.length && ev[ev.length - 1].type === "press") ev.push({ tick: t, type: "release" }); for (const [a, n] of way) ev.push({ tick: t + a, type: "press" }, { tick: t + a + n, type: "release" }); go(ev, t, t + 122); } }
  return { gx, gy, safe, reach, guards: guards(P) };
}
const slab = (x0, y0, x1, y1) => { const w = x1 - x0, k = y1 - y0; return O(8, (x0 + x1) / 2, (y0 + y1) / 2, { 128: (w / 6).toFixed(3), 129: (k / 12).toFixed(3), ...HIDE }); };
// the attacked squares: two deep round the way he needs
function attacked(P, q) {
  const cols = {}; for (const k of q.safe) { const [i, j] = k.split(",").map(Number); (cols[i] = cols[i] || []).push(j); } const red = [], is = Object.keys(cols).map(Number).sort((a, b) => a - b), end = Math.floor((P.path[P.tickOf(MATE - 1)].x - q.gx) / S);
  for (const i of is) { if (i < 1 || i > end) continue; const lo = Math.min(...cols[i]), hi = Math.max(...cols[i]); for (let j = lo - 2; j <= hi + 2; j++) if (!cols[i].includes(j)) red.push({ i, j, deep: j < lo - 1 || j > hi + 1 }); }
  return { red, cols, is };
}
// a button held down for good gets past more than two presses somewhere: a square it needs and he does not is attacked too, as long as every
// press and release may still come 80 ms early or late
function close(P, q) {
  const E = P.events, cell = p => Math.floor((p.x - q.gx) / S) + "," + Math.floor((p.y - q.gy) / S), own = new Set(P.path.map(cell)), taps = E.filter(e => e.type === "press"), world = () => GD.makeWorld(P.objs.concat(kills(q, attacked(P, q).red)), P.header);
  const fair = w => GD.run(w, E).done && E.every((e, i) => { const tap = e.type === "press" && E[i + 1] && E[i + 1].tick - e.tick <= 14; if (e.type === "release" && i && e.tick - E[i - 1].tick <= 14) return true; return [-19, 19].every(d => { const ev = E.map((a, k) => k === i || tap && k === i + 1 ? { ...a, tick: a.tick + d } : a), r = GD.run(w, ev); return r.done || r.path.length > e.tick + 200; }); });
  const cases = taps.flatMap(e => { const i = E.indexOf(e); return [{ e, n: 2, ev: E.filter(k => k.tick < e.tick).concat({ tick: e.tick, type: "press" }) }, { e, n: 2, skip: true, ev: E.filter((k, j) => j !== i && j !== i + 1) }]; });
  for (let round = 0, w = world(); round < 4; round++) { let hit = false;
    for (const { e, n, ev } of cases) { const r = GD.run(w, ev), way = r.path; if (!r.done && taps.filter(k => k.tick > e.tick && k.tick < way.length - 25).length <= n) continue;
      const tried = [...new Set(way.slice(e.tick + 10).map(cell))].filter(c => q.safe.has(c) && !own.has(c)).slice(0, 14); for (const c of tried) { q.safe.delete(c); const w2 = world(); if (GD.run(w2, ev).path.length < way.length - 60 && fair(w2)) { w = w2; hit = true; break; } q.safe.add(c); } }
    if (!hit) break; }
  return q;
}
const kills = (q, red) => red.map(c => slab(q.gx + c.i * S + 2, q.gy + c.j * S + 2, q.gx + (c.i + 1) * S - 2, q.gy + (c.j + 1) * S - 2)).concat(q.guards.map(g => slab(g.x - 7, Math.min(g.y - g.dir * 14, g.y + g.dir * 24), g.x + 7, Math.max(g.y - g.dir * 14, g.y + g.dir * 24))));
// a pawn at the far end of each ledge of the rook's files (dir 1: a floor, -1: a roof): whoever stays on a ledge instead of taking the next file runs into it.
// The planned run has left for the other side by then, and a press as late as the ledge allows still gets away.
const guards = P => P.pads.filter(a => a.b >= ROOK + 1 && a.b < 46.5 && !P.pads.some(n => n.dir === a.dir && n.x0 > a.x0 && n.x0 < a.x1 + 45)).map(a => ({ x: a.x1 + 28, y: a.y, dir: a.dir }));


// ---- the pieces: outlines in squares (0,0 = the middle of the foot, 1 = one square), all drawn as one dark shape with a light edge behind it
const sym = r => r.concat(r.slice().reverse().map(([x, y]) => [-x, y])), FOOT = [[-0.34, 0.03, 0.34, 0.13], [-0.27, 0.13, 0.27, 0.2]];
const SHAPE = {
  pawn: { rects: FOOT, polys: [sym([[0.2, 0.2], [0.09, 0.42], [0.09, 0.5]])], bars: [[-0.17, 0.5, 0.17, 0.5, 0.06]], disks: [[0, 0.64, 0.3]] },
  rook: { rects: [...FOOT, [-0.24, 0.68, 0.24, 0.8], [-0.24, 0.78, -0.13, 0.92], [-0.055, 0.78, 0.055, 0.92], [0.13, 0.78, 0.24, 0.92]], polys: [sym([[0.21, 0.2], [0.15, 0.32], [0.15, 0.68]])] },
  bishop: { rects: FOOT, polys: [sym([[0.19, 0.2], [0.08, 0.38], [0.08, 0.48]]), sym([[0.12, 0.5], [0.17, 0.62], [0.1, 0.8], [0.0, 0.92]])], bars: [[-0.18, 0.48, 0.18, 0.48, 0.06]], disks: [[0, 0.95, 0.09]], cut: [[0.02, 0.66, 0.13, 0.82, 0.035]] },
  knight: { rects: FOOT, polys: [[[-0.2, 0.2], [0.23, 0.2], [0.25, 0.4], [0.2, 0.62], [0.08, 0.82], [0.02, 0.86], [-0.01, 0.95], [-0.07, 0.85], [-0.14, 0.78], [-0.3, 0.58], [-0.27, 0.47], [-0.18, 0.47], [-0.07, 0.53], [-0.03, 0.5], [-0.15, 0.34]]], cut: [[-0.13, 0.69, -0.09, 0.69, 0.04]] },
  queen: { rects: FOOT, polys: [sym([[0.21, 0.2], [0.1, 0.42], [0.12, 0.6]]), [[-0.17, 0.6], [0.17, 0.6], [0.28, 0.92], [0.13, 0.74], [0.08, 0.97], [0, 0.76], [-0.08, 0.97], [-0.13, 0.74], [-0.28, 0.92]]], bars: [[-0.18, 0.6, 0.18, 0.6, 0.06]], disks: [[-0.28, 0.93, 0.08], [0.28, 0.93, 0.08], [-0.085, 0.99, 0.08], [0.085, 0.99, 0.08]] },
  king: { rects: [...FOOT, [-0.035, 0.84, 0.035, 1.08], [-0.1, 0.94, 0.1, 1.01]], polys: [sym([[0.21, 0.2], [0.11, 0.42], [0.13, 0.6]]), sym([[0.14, 0.6], [0.24, 0.8], [0.12, 0.86]])], bars: [[-0.18, 0.6, 0.18, 0.6, 0.06]] },
};
// q: { k = size in units of a square, body, rim, z, zo, g, up: -1 = upside down, w = the light edge }
function piece(K_, kind, x, y, q) {
  const s = SHAPE[kind], k = q.k || S, f = q.up || 1, m = q.flip ? -1 : 1, X = u => x + m * u * k, Yy = v => y + f * v * k, layer = (grow, col, zo) => {
    const e = grow / k; for (const [a, b, c, d] of s.rects || []) K_.rect(Math.min(X(a - e), X(c + e)), Math.min(Yy(b - e), Yy(d + e)), Math.max(X(a - e), X(c + e)), Math.max(Yy(b - e), Yy(d + e)), col, q.z, zo, q.g);
    for (const p of s.polys || []) { K_.poly(p.map(([a, b]) => [X(a), Yy(b)]), col, q.z, zo, q.g); if (grow) p.forEach((a, i) => { const b = p[(i + 1) % p.length]; if (Math.hypot(a[0] - b[0], a[1] - b[1]) > 0.02) K_.bar(X(a[0]), Yy(a[1]), X(b[0]), Yy(b[1]), grow * 2, col, q.z, zo, q.g); }); }
    for (const [a, b, c, d, w] of s.bars || []) K_.bar(X(a), Yy(b), X(c), Yy(d), w * k + grow * 2, col, q.z, zo, q.g);
    for (const [a, b, d] of s.disks || []) K_.disk(X(a), Yy(b), d * k + grow * 2, d * k + grow * 2, col, q.z, zo, q.g); };
  if (q.w !== 0) layer(q.w || 2, q.rim, q.zo); layer(0, q.body, q.zo + 1); for (const [a, b, c, d, w] of s.cut || []) K_.bar(X(a), Yy(b), X(c), Yy(d), w * k, q.rim, q.z, q.zo + 2, q.g);
}


// ---- the look: a diagram board seen from above. Pale squares: his way. Red: attacked. Black pieces give the reason, and what he lands on falls.
const INK = "#1c1826", IVORY = "#f6ead2", LIGHT = "#aebb93", DARK = "#7b9264", REDS = ["#df5140", "#cb3f3a"], DEEP = ["#8f2a3a", "#7d2233"], WAY = "#f4dd6a";
const BOARDS = [[BISHOP, "#8fa9c4", "#5d7fa6"], [ROOK, "#c9a883", "#a67c56"], [QUEEN, "#a59bc0", "#7667a0"]];   // each piece plays on a board of its own
function draw(P, q, a) {
  const sec = b => SONG.t0 + b * per, X = i => q.gx + i * S, Y = j => q.gy + j * S, N = P.path.length, R = rng(5), end = P.path[P.tickOf(END)].x;
  const k = CK.kit({ name: "GDLM Chess lab", ...SONG, path: P.path, header: P.header, bg: "#2a2433" }), { rect, disk, bar, poly, mv, al, rot, tint } = k;
  const red = {}; for (const c of a.red) red[c.i + "," + c.j] = c; const allJ = Object.values(a.cols).flat(), J0 = Math.min(...allJ) - 6, J1 = Math.max(...allJ) + 6, I0 = -10, I1 = Math.ceil((end - q.gx) / S) + 12;
  const isRed = (i, j) => !!red[i + "," + j], lo = i => Math.min(...(a.cols[i] || a.cols[0] || [0])), hi = i => Math.max(...(a.cols[i] || a.cols[0] || [0]));
  // the board, and its colours turning at every promotion
  rect(X(I0), Y(J0), X(I1), Y(J1), LIGHT, "B5", 1, null, { own: "light" }); for (let i = I0; i < I1; i++) for (let j = J0; j < J1; j++) if ((i + j) & 1) rect(X(i), Y(j), X(i + 1), Y(j + 1), DARK, "B5", 2, null, { own: "dark" });
  for (const [b, l, d] of BOARDS) { tint(sec(b) - 0.1, LIGHT, "light", l, 0.7); tint(sec(b) - 0.1, DARK, "dark", d, 0.7); }
  // the attacked squares, and one bright line where the danger begins
  for (const c of a.red) rect(X(c.i), Y(c.j), X(c.i + 1), Y(c.j + 1), (c.deep ? DEEP : REDS)[(c.i + c.j) & 1], "B4", 1);
  const edges = {}, edge = (x0, y0, x1, y1) => { for (const [w, col, z] of [[7, "#5c1424", 4], [2.6, "#ffd9c4", 5]]) rect(Math.min(x0, x1) - w / 2, Math.min(y0, y1) - w / 2, Math.max(x0, x1) + w / 2, Math.max(y0, y1) + w / 2, col, "B4", z); };
  for (const c of a.red) if (!c.deep) { const { i, j } = c; for (const [di, dj, x0, y0, x1, y1] of [[0, 1, i, j + 1, i + 1, j + 1], [0, -1, i, j, i + 1, j], [1, 0, i + 1, j, i + 1, j + 1], [-1, 0, i, j, i, j + 1]]) if (!isRed(i + di, j + dj)) edges[[x0, y0, x1, y1]] = 1; }
  const segs = Object.keys(edges).map(e => e.split(",").map(Number)).sort((u, v) => (u[1] === u[3] ? 0 : 1) - (v[1] === v[3] ? 0 : 1) || (u[1] === u[3] ? u[1] - v[1] || u[0] - v[0] : u[0] - v[0] || u[1] - v[1])), run = [];
  for (const e of segs) { const l = run[run.length - 1], flat = e[1] === e[3]; if (l && (l[1] === l[3]) === flat && l[2] === e[0] && l[3] === e[1]) { l[2] = e[2]; l[3] = e[3]; } else run.push(e.slice()); } for (const [x0, y0, x1, y1] of run) edge(X(x0), Y(y0), X(x1), Y(y1));
  // his way: every square he crosses is pale yellow and lights up under him
  const seen = {}; P.path.forEach((p, t) => { if (t > P.tickOf(END)) return; const i = Math.floor((p.x - q.gx) / S), j = Math.floor((p.y - q.gy) / S), c = i + "," + j; if (seen[c] == null) seen[c] = t; });
  for (const [c, t] of Object.entries(seen)) { const [i, j] = c.split(",").map(Number); if (isRed(i, j)) continue; rect(X(i), Y(j), X(i + 1), Y(j + 1), WAY, "B4", 2, null, { opacity: 0.42 }); const g = k.hidden(); rect(X(i) + 1, Y(j) + 1, X(i + 1) - 1, Y(j + 1) - 1, "#fff0a0", "B4", 3, g); al(Math.max(0.05, t / 240 - 0.05), g, 0.85, 0.06); al(t / 240 + 0.2, g, 0, 0.7); }
  // ---- what he stands on
  // the piece and the hub it turns round fall together: GD turns a group round where its hub is, and a hub left behind throws the piece aside
  const fall = (g, c, t, side) => { const dir = R() < 0.5 ? -1 : 1; for (const m of [g, c]) mv(t, m, dir * 26, -side * 150, 0.8, 7); rot(t, g, dir * 75, 0.8, { centre: c }); al(t + 0.45, g, 0, 0.35); };
  const hub = (x, y) => { const g = k.hidden(); k.put(k.K.obj(1764, x, y, { ch: k.C(INK), sx: 0.1, sy: 0.1, groups: [g] })); return g; };
  const leaves = p => { let t = P.path.findIndex(m => m.x > p.x0); const lim = P.path.findIndex(m => m.x > p.x1 + 4); let last = t; for (; t < (lim < 0 ? N : lim); t++) if (Math.abs(P.path[t].y - (p.y + (p.dir > 0 || p.dir == null ? 15 : -15))) < 6) last = t; return last / 240; };
  const plate = (x0, x1, y, d, face, lit) => { rect(x0 - 2, d > 0 ? y - 13 : y - 1, x1 + 2, d > 0 ? y + 1 : y + 13, "#100d18", "B1", 10); rect(x0, d > 0 ? y - 11 : y, x1, d > 0 ? y : y + 11, face, "B1", 11); rect(x0, d > 0 ? y - 3.4 : y, x1, d > 0 ? y : y + 3.4, lit, "B1", 12); };
  P.pads.forEach((p, n) => { const md = p.b == null ? "cube" : p.b >= QUEEN ? "queen" : p.b >= ROOK ? "rook" : p.slide ? "slide" : "cube", x0 = Math.max(p.x0, X(I0)), x1 = p.x1, d = p.dir === -1 || (md === "rook" && P.pads[n].dir < 0) ? -1 : 1, y = p.y;
    if (md === "rook") { // the tower walls: ivory, their teeth away from him
      const far = y - d * 11; rect(x0 - 2, Math.min(far, far - d * 30) - 2, x1 + 2, Math.max(far, far - d * 30) + 2, "#100d18", "B1", 8); rect(x0, Math.min(far, far - d * 30), x1, Math.max(far, far - d * 30), "#cdb894", "B1", 9);
      const m = Math.max(2, Math.round((x1 - x0) / 34)), w = (x1 - x0) / m; for (let i = 0; i < m; i++) { const cx = x0 + (i + 0.5) * w, y0 = far - d * 28, y1 = far - d * 46; rect(cx - w * 0.3 - 2, Math.min(y0, y1) - 2, cx + w * 0.3 + 2, Math.max(y0, y1) + 2, "#100d18", "B1", 7); rect(cx - w * 0.3, Math.min(y0, y1), cx + w * 0.3, Math.max(y0, y1), "#cdb894", "B1", 9); rect(cx - 3, far - d * 15 - 8, cx + 3, far - d * 15 + 8, "#5b4a45", "B1", 10); }
      plate(x0, x1, y, d, "#e9d8b4", "#ffffff"); return; }
    plate(x0, x1, y, d, INK, md === "slide" ? "#9fe3ff" : IVORY); if (md === "slide") return;
    // a rank of black pawns carries him, and falls as he leaves
    const t = leaves(p), m = Math.max(1, Math.round((x1 - x0) / (S * 0.95))), w = (x1 - x0) / m; if (p.b === 62) return; for (let i = 0; i < m; i++) { const x = x0 + (i + 0.5) * w, g = k.group(); piece(k, "pawn", x, y - 11 - S * 0.76, { k: S * 0.98, body: INK, rim: IVORY, z: "B2", zo: 4, g }); fall(g, hub(x, y - S * 0.5), t + 0.06 + 0.05 * (m - 1 - i), 1); } });
  // ---- the attackers: black pieces on the dark red squares, one after another coming in ahead of him, and lunging at the square he has just left
  const KINDS = ["rook", "pawn", "bishop", "pawn", "knight", "queen", "pawn"]; let n = 0; const solid = (i, j) => P.pads.some(p => p.x1 > X(i) && p.x0 < X(i + 1) && Math.abs(p.y - Y(j + 0.5)) < S * 1.3);
  for (const i of a.is) for (const up of [1, 0]) { if (i < 1 || i > a.is[a.is.length - 1] || (i + (up ? 0 : 1)) % 2) continue; const j = up ? hi(i) + 2 : lo(i) - 2; if (!isRed(i, j) || solid(i, j)) continue;
    const t = P.path.findIndex(p => p.x > X(i + 0.5)) / 240, ahead = t - 1.5 - (n % 3) * 0.12, g = ahead > 0.6 && n % 2 ? k.home(ahead, 0, (up ? 1 : -1) * S * 2, { dur: 0.35 }) : k.group(); piece(k, KINDS[n++ % KINDS.length], X(i + 0.5), Y(j) + 2, { k: S * 0.93, body: INK, rim: IVORY, z: "B3", zo: 4, g });
    if (n % 3 === 0 && t > 1) mv(t + 0.5, g, 0, (up ? -1 : 1) * S, 0.16, 6); }
  // ---- the pawns at the ends of the rook's ledges
  for (const g of q.guards) piece(k, "pawn", g.x, g.y - g.dir * 14, { k: 50, body: INK, rim: "#ff5a4d", z: "B2", zo: 6, up: g.dir });
  // ---- away from him the game goes on: white pieces take black ones on the beat
  for (let i = 3, m = 0; i < I1 - 14; i += 3, m++) for (const up of [1, 0]) { const c = Math.min(i, a.is[a.is.length - 1]), j = up ? hi(c) + 3 + (m % 2) : lo(c) - 4 - (m % 2), t = P.path.findIndex(p => p.x > X(i - 1)) / 240, g = k.group(); piece(k, ["knight", "bishop", "rook"][(m + up) % 3], X(i + 0.5), Y(j) + 2, { k: S * 0.93, body: "#fbf6ea", rim: "#4a4152", z: "B3", zo: 1, g }); if (t > 0.5) mv(sec(Math.round((t - SONG.t0) / per)), g, S * (m % 2 ? 1 : -1), 0, 0.2, 6); }
  // ---- the promotions: a white file, the new piece tall in it
  for (const [b, kind] of [[BISHOP, "bishop"], [ROOK, "rook"], [QUEEN, "queen"]]) { const g = P.gates.find(v => v.b === b), x = g.x, c = Math.floor((x - q.gx) / S), y0 = Y(lo(c)), y1 = Y(hi(c) + 1), t = P.path.findIndex(p => p.x > x) / 240;
    rect(x - 9, y0, x + 9, y1, "#fffaf0", "B2", 1, null, { opacity: 0.75 }); rect(x - 15, y0, x - 11, y1, "#e8b84a", "B2", 2); rect(x + 11, y0, x + 15, y1, "#e8b84a", "B2", 2);
    const s = k.group(), f = k.hidden(); piece(k, kind, x + S * 1.5, Math.max(y0, g.y - S * 0.8), { k: S * 1.9, body: "#fffaf0", rim: "#c78f2e", w: 3, z: "B2", zo: 5, g: s }); al(t + 0.1, s, 0, 0.5); mv(t, s, S * 2.2, 0, 0.6, 2); rect(x - 15, y0, x + S * 3, y1, "#ffffff", "B2", 3, f); al(t, f, 0.6, 0.04); al(t + 0.06, f, 0, 0.45); }
  // ---- the queen's sweeps: pieces on her line, each taken as she goes through
  for (const e of P.events.filter(v => v.type === "press")) { const b = P.beatOf ? P.beatOf(e.tick) : (e.tick / 240 - SONG.t0) / per; if (![50, 53, 56, 59, 62].some(v => Math.abs(v - b) < 0.05)) continue; const up = P.events.find(v => v.type === "release" && v.tick > e.tick).tick;
    for (let t = e.tick + 40, m = 0; t < up - 8; t += Math.round(per * 120), m++) { const p = P.path[t], g = k.group(), kind = ["pawn", "knight", "bishop", "rook"][(m + Math.round(b)) % 4]; piece(k, kind, p.x + 6, p.y - S * 0.42, { k: S * 0.82, body: INK, rim: WAY, z: "B2", zo: 4, g }); const c = hub(p.x + 6, p.y); for (const q of [g, c]) mv(t / 240, q, 90, m % 2 ? 170 : -170, 0.6, 2); rot(t / 240, g, m % 2 ? -200 : 200, 0.6, { centre: c }); al(t / 240 + 0.25, g, 0, 0.35); } }
  // ---- mate: the king falls, the red goes out of the board
  const T0 = P.tickOf(MATE + 0.5), K0 = P.path[T0], kg = k.group(), tm = T0 / 240; piece(k, "king", K0.x + 44, K0.y - 15, { k: S * 1.7, body: INK, rim: WAY, w: 3, z: "B1", zo: 20, g: kg }); const kc = hub(K0.x + 60, K0.y - 14); rot(tm, kg, 86, 0.7, { centre: kc, ease: 10 });
  k.at(tm + 0.55, k.FX.T.shake(k.xAt(tm + 0.55), 2, 0.2)); const fl = k.hidden(); rect(X(I0 + Math.floor((K0.x - q.gx) / S)), Y(J0), X(I1), Y(J1), "#fff3b8", "B4", 0, fl, { flat: true }); al(tm + 0.5, fl, 0.55, 0.05); al(tm + 0.6, fl, 0, 0.8);
  const M = k.home(tm + 0.75, 0, S * 5, { dur: 0.3, ease: 3 }), wy = K0.y + S * 1.9; for (const o of require("../glyphs.js").text(K0.x + S * 7.2, wy, "CHECKMATE", { h: S * 0.8, style: "block", ch: k.C("#fffaf0"), outline: k.C(INK), ow: 0.7, layer: 3, z: 40, g: M, wrap: 20 })) k.put(o);
  const m0 = tm + 1.1, m1 = P.path.findIndex(p => p.x + 115 >= P.path[N - 1].x - 8) / 240; mv(m0, M, k.xAt(m1) - k.xAt(m0), 0, m1 - m0);   // the word stays with the view until the view stops at the end
  const RANK = ["rook", "knight", "bishop", "queen", "king", "bishop", "knight", "rook"];   // his own side, cheering under the ledge as far as the view goes; low enough that a hop never touches it
  for (let n = 0; n < 19; n++) { const g = k.group(), x = K0.x + S * (2.2 + n), y0 = K0.y - 15 - 30 - S * 0.95; piece(k, RANK[n % 8], x, y0, { k: S * 0.93, body: "#fbf6ea", rim: "#4a4152", z: "B3", zo: 1, g }); for (let b = MATE + 2.5; b < END - 0.5; b++) { mv(sec(b) + n * 0.03, g, 0, 9, 0.12, 6); mv(sec(b) + 0.14 + n * 0.03, g, 0, -9, 0.14, 5); } }
  return { k, tm, K0, lo, hi, X, Y };
}

module.exports = { play, close, squares, attacked, kills, draw, SONG, S };
if (require.main === module) {
  const P = play(), q = close(P, squares(P)), a = attacked(P, q), objs = P.objs.concat(kills(q, a.red)), w = GD.makeWorld(objs, P.header), r = GD.run(w, P.events);
  const J = Object.values(a.cols).flat(), lo = Math.min(...J) - 2, hi = Math.max(...J) + 2, R = new Set(a.red.map(c => c.i + "," + c.j)), on = {}; P.path.forEach(p => { on[Math.floor((p.x - q.gx) / S) + "," + Math.floor((p.y - q.gy) / S)] = 1; });
  for (let from = 0; from < 141; from += 141) for (let j = hi; j >= lo; j--) console.log(String(j).padStart(3), Array.from({ length: 141 }, (_, i) => { const k = (from + i) + "," + j; return R.has(k) ? "#" : on[k] ? "o" : q.safe.has(k) ? "." : " "; }).join(""));
  console.log("done", r.done, r.dead, r.why, r.path.length, P.path.length, ((r.path[r.path.length - 1].tick || r.path.length) / 240 - SONG.t0) / per);
}
if (require.main === module && process.argv.includes("--vet")) { const P = play(), q = close(P, squares(P)), a = attacked(P, q), objs = P.objs.concat(kills(q, a.red)), v = BP.vet(GD, objs, P.header, P.events, { t0: SONG.t0, period: per, cap: 32 }); console.log("clears", v.clears, "skips", v.skips.join(" ") || "none", "\nwindows", v.wins.map(q => `${q.b}${q.up ? "up" : ""}:${q.ms}`).join(" "));
  const w = GD.makeWorld(objs, P.header), E = P.events, taps = E.filter(e => e.type === "press"); console.log("holding gets past", taps.map((e, i) => { const ev = E.filter(k => k.tick < e.tick).concat({ tick: e.tick, type: "press" }), n = GD.run(w, ev).path.length; return taps.filter((k, j) => j > i && k.tick < n - 25).length; }).join(" ")); }
if (require.main === module) {
  const P = play(), q = close(P, squares(P)), a = attacked(P, q), D = draw(P, q, a), last = P.path[P.path.length - 1].x, objs = P.objs.concat(kills(q, a.red)).filter(o => o.x < last), i = process.argv.indexOf("--out"), lane = [];
  const y = t => D.k.posAt(t).y, soft = t => { let v = 0; for (let n = -10; n <= 10; n++) v += y(t + n * 0.09); return v / 21; };
  D.k.camera(t => ({ x: D.k.xAt(t) + 115, y: soft(t) }), [[0, 0.84], [SONG.t0 + ROOK * per - 0.3, 0.81, 0.8, 1], [SONG.t0 + MATE * per, 0.9, 0.8, 1]]);
  for (const o of objs) if ([36, 1704].includes(+o.id)) o.show = true;
  D.k.save(objs, P.events, i > 0 ? process.argv[i + 1] : BASE, { cover: true, tuck: true });
}
