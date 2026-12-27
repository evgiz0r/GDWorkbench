// tools/xmas/kit.js -- winter and Christmas pieces for looks drawn on tools/looks/kit.js (S = its section API): snow blankets on every
// top edge, hazards with a red rim, pines, mountains, falling snow, houses, deer, light strings, a sleigh. Used by tools/xmas/places.js.
// One rule through every place: RED KILLS. Nothing else near the play is red; snow lies on what can be stood on.
"use strict";
const COMMON = { snow: [240, 247, 255], snow2: [176, 204, 238], snow3: [120, 156, 206], hz: [30, 8, 22], hz2: [92, 14, 36], hzRim: [255, 58, 78], hzTip: [255, 226, 226], pit: [12, 14, 34], pit2: { rgb: [120, 20, 44], opacity: 0.55 },
  bulbY: [255, 214, 110], bulbG: [110, 226, 140], bulbB: [110, 190, 255], bulbW: [255, 246, 214], wire: [34, 40, 58], flake: { rgb: [226, 238, 255], opacity: 0.75 }, puff: [236, 244, 255] };
const pal = o => Object.assign({}, COMMON, o);
const enter = S => (S.x0 < 0 ? -2 : S.x0 - 40);
// where a thing in a layer of parallax `par` must stand so that it is `off` units from the player at time t
const lx = (S, par, t, off = 0) => { const X = S.xOfT(t); return X - par * (X - enter(S)) + off; };
const hills = (S, par, z, zo, c, y, H, W, o = {}) => S.layer(par, z, (a, b) => { ridge(S, a, b, z, zo, c, y, H, W, o); if (o.on) o.on(a, b); });
// a rounded snow hill line, or peaks (o.peak) with snow on their light side (o.cap)
function ridge(S, a, b, z, zo, c, y, H, W, o = {}) { let x = a, h = y; const tops = [];
  while (x < b) { const w = W * (0.7 + S.R() * 0.6), t = y + H * (0.45 + S.R() * 0.55), e = y + H * 0.1 * S.R(), base = y - 40;
    if (o.peak) { const m = x + w * (0.42 + S.R() * 0.16), P = [[x - w * 0.12, base], [m, t], [x + w * 1.12, base]]; S.poly(P, c, z, zo, { grow: 0.6 });
      if (o.cap) { const k = 0.34, l = [m + (P[0][0] - m) * k, t + (base - t) * k], r = [m + (P[2][0] - m) * k, t + (base - t) * k], q = i => [l[0] + (r[0] - l[0]) * i, l[1] + (r[1] - l[1]) * i];
        S.poly([[m, t], l, [q(0.2)[0], q(0.2)[1] + H * 0.05], [q(0.42)[0], q(0.42)[1] - H * 0.09], [q(0.6)[0], q(0.6)[1] + H * 0.04], [q(0.8)[0], q(0.8)[1] - H * 0.06], r], o.cap, z, zo + 0.1, { grow: 0.2 });
        if (o.shade) S.poly([[m, t], [m + (P[2][0] - m) * 0.2, base], P[2]], o.shade, z, zo + 0.05); }
      tops.push([m, t]); x += w * 0.8; continue; }
    const P = []; for (let i = 0; i <= 6; i++) { const u = i / 6, s = Math.sin(Math.PI * u) ** 1.3; P.push([x + w * u, h + (e - h) * u + (t - Math.max(h, e)) * s]); } tops.push(P[3]);
    S.poly(P.concat([[x + w, base], [x, base]]), c, z, zo, { grow: 0.8 }); h = e; x += w; }
  S.box(a, -420, b, y - 38, c, z, zo); return tops; }
// a pine: tiers of boughs, snow lying on them
function pine(S, x, y, h, c, sn, z, zo, o = {}) { const n = o.n || 4, w = h * (o.w || 0.42); S.box(x - h * 0.03, y - 6, x + h * 0.03, y + h * 0.2, o.trunk || c, z, zo - 0.02);
  for (let i = 0; i < n; i++) { const u = i / n, y0 = y + h * (0.12 + u * 0.72), H = h * (0.46 - u * 0.2), W = w * (1 - u * 0.74) / 2 * 1.1, d = zo + i * 0.02;
    S.poly([[x - W, y0], [x - W * 0.45, y0 + H * 0.2], [x, y0 + H], [x + W * 0.45, y0 + H * 0.2], [x + W, y0], [x + W * 0.4, y0 + H * 0.05], [x, y0 - H * 0.05], [x - W * 0.4, y0 + H * 0.05]], c, z, d, { seams: false });
    if (sn) { S.poly([[x - W * 0.98, y0 + H * 0.02], [x - W * 0.45, y0 + H * 0.21], [x, y0 + H], [x - W * 0.1, y0 + H * 0.4], [x - W * 0.42, y0 + H * 0.12]], sn, z, d + 0.01, { seams: false }); } } }
// snow lies on every top edge: flat where he stands, hanging in soft lobes below it
function blanket(S, o = {}) { const c = o.c || "snow", c2 = o.c2 || "snow2", z = "T1", th = o.th || 7;
  const lay = (x0, x1, y, max) => { const t = Math.min(th, max * 0.45); S.box(x0 - 2, y - t, x1 + 2, y, c, z, 3); let x = x0 - 2;
    while (x < x1 + 1) { const w = Math.min(12 + S.R() * 24, x1 + 2 - x), r = Math.max(4, w / 2), d = Math.min(max * 0.55, t * (0.45 + S.R() * 0.9)), m = Math.min(x1 + 2 - r, x + r); S.disk(m, y - t, r + 1.5, c2, z, 2.8, { ry: d + 2.4 }); S.disk(m, y - t, r, c, z, 3.05, { ry: d }); x += w * 0.86; } };
  for (const e of S.edges) if (e.side === "top" && (!o.keep || o.keep(e))) { const C = e.comp; let d = 30; if (C) { const cc = Math.floor((e.a[0] + e.b[0]) / 60), r = Math.round(e.a[1] / 30); d = 0; while (d < 90 && C.has(cc, r - 1 - d / 30)) d += 30; } lay(Math.min(e.a[0], e.b[0]), Math.max(e.a[0], e.b[0]), e.a[1], Math.max(14, Math.min(40, d))); }
  if (!o.noThin) for (const q of S.thins) lay(q.x0, q.x1, q.y1, (q.y1 - q.y0) * 1.1); }
// hazards: dark, red-rimmed, a bright tip: the same in every place
function spikes(S) { for (const s of S.spikes) { const L = S.at(s.base, s.u, s.v), w = s.w / 2, h = s.h; if (h < 16) { for (const [m, k, hh] of [[-w * 0.5, 0.7, h * 0.92], [w * 0.5, 0.72, h * 1.14]]) { S.poly([L(m - w * k, -1), L(m + w * k, -1), L(m + 1, hh + 1)], "hzRim", "T2", 0); S.poly([L(m - w * k + 3.2, -1), L(m + w * k - 3.2, -1), L(m + 1, hh - 4.6)], "hz", "T2", 1); } continue; }
    S.poly([L(-w, 0), L(w, 0), L(0, h + 1)], "hzRim", "T2", 0); S.poly([L(-w + 4.4, 1.4), L(w - 4.4, 1.4), L(0, h - 7)], "hz", "T2", 1); S.poly([L(1.2, 1.4), L(w - 4.4, 1.4), L(0, h - 7)], "hz2", "T2", 1.2); S.poly([L(-2.3, h - 4.2), L(2.3, h - 4.2), L(0, h + 1.4)], "hzTip", "T2", 2); } }
// under a pit's thorns: a dark bed with a red breath at its top, going down out of the view
function pits(S, o = {}) { for (const row of S.spikeRuns) { if (row[0].v[1] < 0.9 || Math.abs(row[0].base[1]) > 8) continue; for (const [p0, p1] of S.pits) { const a = Math.max(p0, row[0].base[0] - 15), b = Math.min(p1, row[row.length - 1].base[0] + 15); if (b - a < 20) continue; S.box(a, -330, b, 0.5, "pit", "B2", 1); S.grad(a, -46, b, 0, "top", "pit2", "B2", 1.1); if (o.deco) o.deco(a, b); } } }
// falling snow behind the play: soft flakes in a layer of their own that sinks all through the place
function snowfall(S, o = {}) { const par = o.par == null ? 0.45 : o.par, v = o.v || 46, z = o.z || "B3", dur = S.t1 - S.t0 + 1.5, fall = v * dur, g = S.group(), n = o.per || 5;
  S.layer(par, z, (a, b) => S.in(() => { const N = Math.round((b - a) / 300 * (fall + 460) / 300 * n); for (let i = 0; i < N; i++) { const r = (o.r || 2) * (0.6 + S.R() * 0.9); S.disk(a + (b - a) * S.R(), -150 + (fall + 480) * S.R(), r, o.c || "flake", z, 20); } }, g));
  S.t(S.T.move(Math.max(-2, enter(S)), g, (o.wind || -14) * dur, -fall, dur, 0)); }
// a string of bulbs hanging between two points
function lights(S, x0, y0, x1, y1, o = {}) { const L = Math.hypot(x1 - x0, y1 - y0), n = Math.max(2, Math.round(L / (o.step || 13))), sag = o.sag == null ? L * 0.09 : o.sag, z = o.z || "T1", zo = o.zo || 3.4, P = u => [x0 + (x1 - x0) * u, y0 + (y1 - y0) * u - 4 * sag * u * (1 - u)], C = o.cols || ["bulbY", "bulbG", "bulbB", "bulbY"];
  for (let i = 0; i < n; i++) { const a = P(i / n), b = P((i + 1) / n); S.bar(...a, ...b, 1.1, "wire", z, zo); if (i || o.first) { S.disk(a[0], a[1] - 2.2, o.r || 2.3, C[(i + (o.k || 0)) % C.length], z, zo + 0.1, { g: o.g }); } } }
// a deer (or a reindeer in harness): a dark shape, side on, looking right for dir 1
function deer(S, x, y, s, c, z, zo, o = {}) { const d = o.dir || 1, P = (a, b) => [x + a * s * d, y + b * s], pl = (l, k = 0) => S.poly(l.map(q => P(...q)), c, z, zo + k, { seams: false, g: o.g }), br = (a, b, e, f, w) => S.bar(...P(a, b), ...P(e, f), w * s, c, z, zo, { g: o.g });
  pl([[-13, 17], [-15, 23], [-9, 26], [6, 25], [12, 28], [14, 21], [9, 16], [-4, 15]]); pl([[7, 24], [13, 38], [17, 39], [16, 30], [13, 20]]); pl([[12, 37], [13, 42], [18, 43], [25, 37], [24, 35], [16, 35]]); pl([[-15, 22], [-19, 24], [-15, 25]]);
  if (o.run) { br(-12, 18, -20, 9, 2.6); br(-20, 9, -26, 6, 1.7); br(-10, 18, -14, 8, 2.6); br(-14, 8, -20, 3, 1.7); br(10, 18, 18, 12, 2.4); br(18, 12, 25, 13, 1.6); br(8, 17, 15, 9, 2.4); br(15, 9, 21, 6, 1.6); }
  else { br(-12, 19, -13, 9, 2.8); br(-13, 9, -12, 0, 1.8); br(-8, 17, -8, 0, 2); br(9, 18, 9, 0, 2); br(12, 20, 13, 0, 1.8); }
  for (const [a, b] of [[0, 0], [2.4, -0.6]]) { br(14 + a, 42 + b, 9 + a, 52 + b, 1.3); br(9 + a, 52 + b, 11 + a, 59 + b, 1.1); br(11 + a, 48 + b, 17 + a, 54 + b, 1); br(9.4 + a, 52 + b, 4 + a, 56 + b, 1); } }
// a sleigh drawn by reindeer, a dark shape against the sky
function sleigh(S, x, y, s, c, z, zo, o = {}) { const n = o.n || 3, P = (a, b) => [x + a * s, y + b * s]; S.poly([P(-22, 4), P(-26, 22), P(-20, 24), P(-14, 12), P(6, 11), P(12, 17), P(15, 15), P(10, 3)], c, z, zo); S.bar(...P(-26, -2), ...P(12, -2), 1.8 * s, c, z, zo); S.bar(...P(12, -2), ...P(19, 4), 1.8 * s, c, z, zo); for (const a of [-16, 4]) S.bar(...P(a, -2), ...P(a, 5), 1.5 * s, c, z, zo);
  S.poly([P(-20, 12), P(-23, 30), P(-14, 36), P(-7, 26), P(-9, 11)], c, z, zo + 0.01); S.poly([P(-6, 11), P(-4, 24), P(0, 27), P(4, 24), P(5, 11)], c, z, zo + 0.01); S.disk(...P(0, 29), 4 * s, c, z, zo + 0.02); S.poly([P(-4, 30), P(4, 31), P(-6, 39)], c, z, zo + 0.02);
  for (let i = 0; i < n; i++) { const q = P(48 + i * 46, 3 + i * 5); deer(S, q[0], q[1], s * 0.85, c, z, zo, { run: true }); } S.bar(...P(12, 14), ...P(40 + (n - 1) * 46, 27 + (n - 1) * 5), 0.9 * s, c, z, zo); }
// what a landing throws up: a little snow
function puffs(S, o = {}) { for (const l of S.lands) S.throw(l, dir => { for (let k = 0; k < 3; k++) S.disk(l.x + dir * (5 + k * 7), l.y + l.side * (2.4 + k * 1.6), 3.4 - k * 0.8, o.c || "puff", "T3", 1); }, { dx: 16, dy: 11, secs: 0.42, alpha: 0.85 }); }
// a small house: a wall, a gable roof under snow, lit windows, a chimney
function house(S, x, y, w, h, z, zo, o = {}) { const r = h * 0.62, wall = o.wall || "bwall", win = o.win || "bwin", sn = o.snow || "bsnow", dk = o.dark || wall; S.box(x, y - 30, x + w, y + h, wall, z, zo); if (o.chim !== false) S.box(x + w * 0.68, y + h, x + w * 0.8, y + h + r * 0.95, dk, z, zo - 0.01);
  S.poly([[x - w * 0.1, y + h - 2], [x + w * 1.1, y + h - 2], [x + w / 2, y + h + r]], sn, z, zo + 0.02); S.poly([[x + w * 0.06, y + h - 3], [x + w * 0.94, y + h - 3], [x + w / 2, y + h + r * 0.74]], wall, z, zo + 0.03);
  const nx = Math.max(1, Math.round(w / 26)), ny = Math.max(1, Math.round(h / 30)); S.in(() => { for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) if (S.R() < 0.86) { const cx = x + w * (i + 0.5) / nx, cy = y + h * (j + 0.52) / ny; S.box(cx - 4.4, cy - 5.6, cx + 4.4, cy + 5.6, win, z, zo + 0.05); S.box(cx - 0.6, cy - 5.6, cx + 0.6, cy + 5.6, wall, z, zo + 0.06); } }, o.g); }
// what stands on the ground or hangs over it, apart from the ground itself: each touching group of blocks -> { x0, y0, x1, y1, cells, w, h, up }
// (up = its lowest block does not stand on the ground), and the ground runs [x0, x1]
function things(S) { const W = S.W, seen = new Set(), k = (c, r) => c + "," + r, out = [], roofs = [], a = Math.floor(Math.max(S.x0, -900) / 30), b = Math.ceil(S.x1 / 30);
  for (let c = a; c < b; c++) for (let r = 0; r < 14; r++) { if (!W.cells.has(k(c, r)) || seen.has(k(c, r))) continue; const q = [[c, r]], cells = []; seen.add(k(c, r));
    while (q.length) { const [x, y] = q.pop(); cells.push([x, y]); for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + i, Y = y + j; if (Y >= 0 && X >= a && X < b && W.cells.has(k(X, Y)) && !seen.has(k(X, Y))) { seen.add(k(X, Y)); q.push([X, Y]); } } }
    const xs = cells.map(q => q[0]), ys = cells.map(q => q[1]), t = { x0: Math.min(...xs) * 30, x1: Math.max(...xs) * 30 + 30, y0: Math.min(...ys) * 30, y1: Math.max(...ys) * 30 + 30, cells };
    t.w = (t.x1 - t.x0) / 30; t.h = (t.y1 - t.y0) / 30; t.has = (x, y) => cells.some(q => q[0] === x && q[1] === y); t.cols = [...new Set(xs)].sort((p, q) => p - q).map(c => { const l = cells.filter(q => q[0] === c).map(q => q[1]); return { c, x: c * 30, lo: Math.min(...l), hi: Math.max(...l) + 1 }; });
    t.up = t.y0 > 0 || !W.cells.has(k(Math.round(t.x0 / 30), -1)); (t.y1 > 330 ? roofs : out).push(t); }
  const ground = []; for (let c = a; c < b; c++) if (W.cells.has(k(c, -1))) { const l = ground[ground.length - 1]; if (l && l[1] === c * 30) l[1] += 30; else ground.push([c * 30, c * 30 + 30]); }
  return { things: out, roofs, ground }; }
// the cells a structure encloses: not reachable from where he plays. Returns {has(c, r), runs: [[x0, y0, x1, y1]]}
function hollows(S) { const W = S.W, k = (c, r) => c + "," + r, a = Math.floor(S.x0 / 30), b = Math.min(Math.ceil(S.x1 / 30), 1 + Math.max(...S.W.blocks.map(q => q.c == null ? Math.floor(q.x / 30) : q.c))), seen = new Set(), q = [], R1 = 15; for (const s of W.path) if (s.x > S.x0 && s.x < S.x1) { const e = k(Math.floor(s.x / 30), Math.floor(s.y / 30)); if (!seen.has(e)) { seen.add(e); q.push(e.split(",").map(Number)); } }
  while (q.length) { const [x, y] = q.pop(); for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const c = x + i, r = y + j, e = k(c, r); if (c >= a && c < b && r >= -1 && r < R1 && !W.cells.has(e) && !seen.has(e)) { seen.add(e); q.push([c, r]); } } }
  const has = (c, r) => c >= a && c < b && r >= -1 && r < R1 && !seen.has(k(c, r)) && !W.cells.has(k(c, r)), runs = []; for (let r = -1; r < R1; r++) for (let c = a; c < b; c++) if (has(c, r)) { let e = c; while (has(e + 1, r)) e++; runs.push([c * 30, r * 30, e * 30 + 30, r * 30 + 30]); c = e; } return { has, runs }; }
// a thing's blocks as the fewest upright rectangles: runs of columns of one height
const rects = t => { const l = []; for (const q of t.cols) { const e = l[l.length - 1]; if (e && e[2] === q.x && e[1] === q.lo * 30 && e[3] === q.hi * 30) e[2] += 30; else l.push([q.x, q.lo * 30, q.x + 30, q.hi * 30]); } return l; };
// the change from one place to the next: something wide sweeps across the picture BEHIND the play while the background changes under it.
// draw(x0, x1) draws it (it must cover x0+150 .. x1-150 whole); the default is a gust of snow
function gust(S, c, c2 = c + "2", draw) { if (S.t0 < 1) return; const g = S.group(), z = S.sec.zoom || 0.85, half = 330 / z + 60, W = half + 150, v = S.xOfT(S.t0 + 0.5) - S.xOfT(S.t0 - 0.5), t = 0.62, run = 2 * (W + half) - v * 2 * t, cx = S.xOfT(S.t0) + 118 / z + run / 2, a = cx - W, b = cx + W;
  S.in(() => { if (draw) return draw(a, b); S.box(a + 110, -420, b - 110, 720, c, "B3", 20); for (let y = -400; y < 700; y += 62) { const r = 60 + S.R() * 44; S.disk(a + 110 - S.R() * 20, y, r, c, "B3", 20); S.disk(b - 110 + S.R() * 20, y + 30, r, c, "B3", 20); } for (let i = 0; i < 9; i++) { const x = a + 170 + S.R() * (b - a - 420), y = -180 + i * 85 + S.R() * 30, L = 120 + S.R() * 170; for (const [d, r] of [[0, 15], [0.22, 24], [0.48, 30], [0.72, 21], [0.92, 12]]) S.disk(x + L * d, y, r, c2, "B3", 21, { ry: r * 0.72 }); S.box(x, y - 11, x + L * 0.92, y, c2, "B3", 21); } for (let i = 0; i < 46; i++) S.disk(a + 40 + S.R() * (b - a - 80), -260 + S.R() * 860, 2 + S.R() * 3, "flake", "B3", 22); }, g);
  S.t(S.T.alpha(-2, g, 0, 0)); S.t(S.T.alpha(S.xOfT(S.t0 - t), g, 1, 0)); S.t(S.T.move(S.xOfT(S.t0 - t), g, -run, 0, 2 * t, 0)); S.t(S.T.alpha(S.xOfT(S.t0 + t), g, 0, 0)); }
module.exports = { gust, hollows, things, rects, pal, COMMON, lx, enter, hills, ridge, pine, blanket, spikes, pits, snowfall, lights, deer, sleigh, puffs, house };
