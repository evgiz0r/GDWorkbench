// tools/mixlook.js -- the look of GDLM 139 "Shapeshift": require("./mixlook.js").dress(L) -> { objects, header }, L = tools/mixlab.js build().
// THE IDEA: a tangram. Everything is made of the same few flat pieces, and they keep folding into something else: the ledges put themselves together ahead
// of him and come apart behind him, every part of a section has its own way to lay the pieces, and far behind seven big pieces fold into what he is now.
//   - INK KILLS, PALE HOLDS: what kills is near black with a light rim; the top of what he stands on is near white; everything else has the section's colours.
//   - a section keeps its sky and its three colours through all its modes, so it stays one place; only the SHAPES change inside it (LAY below: one way a part).
//   - a moment dims the sky, so what he has to hit stands out.
// For another level made with tools/mixplan.js: give its sections a palette in PAL (by section name), the rest follows from L.parts.
"use strict";
const { GD } = require("./io.js"), K = require("./scenekit.js"), FX = require("./effects.js"), KIT = require("./fxkit.js"), SIG = require("./signature.js"), EDGE = require("./gdedge.js");
const { brush, mix, hex, rng, thorn } = require("./brush.js"), { WHOLE } = require("./widesplit.js"), { sign, COL } = require("./flatgate.js"), { tuckEnd } = require("./islandkit.js"), TPS = 240, W = 30;
// sky: from the bottom up; ink: what kills; rim: its light edge; p: the three colours of the pieces (main, second, dark)
const PAL = {
  steps: { sky: ["#0d5c6b", "#15808a", "#35a8a2", "#7fd1b4"], ink: "#06161d", rim: "#d8fff2", p: ["#ff7a59", "#ffc46b", "#c9453f"] },
  rails: { sky: ["#2a0f4d", "#571a72", "#96308a", "#dc5a93"], ink: "#0d0419", rim: "#ffdcf0", p: ["#3fd0ec", "#9a86ff", "#2a3f9c"] },
  void: { sky: ["#0c1238", "#1f2a66", "#5a4a86", "#d9805c"], ink: "#04050f", rim: "#ffe9cf", p: ["#ffb13d", "#ff7438", "#b5452f"] },
  web: { sky: ["#3a0a22", "#721735", "#b93a45", "#f2935f"], ink: "#150309", rim: "#ffe6d2", p: ["#5fdccb", "#ffe0a3", "#2a6d8c"] },
  tower: { sky: ["#0a3a35", "#12604a", "#3a935a", "#a5cf6a"], ink: "#03140f", rim: "#f4ffd9", p: ["#ffdf4a", "#ff6a9a", "#8c2f6b"] } };
const ZOOM = { cube: 0.86, robot: 0.84, ball: 0.84, spider: 0.84, ship: 0.8, ufo: 0.8, wave: 0.84, swing: 0.78, weave: 0.78, abyss: 0.76, glide: 0.74, rocket: 0.74 }, MOMENT = new Set(["weave", "abyss", "glide", "rocket"]);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), smooth = u => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); }, flying = m => ["ship", "wave", "ufo", "swing"].includes(m), hash = (a, b = 0) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };

// ---- HOW A PART LAYS ITS PIECES under a ledge: a cell w wide and D deep; t(points in 0..1, colour 0-2) draws one piece, v 0 = at the ledge
const LAY = {
  cube: { w: 45, go: (t, i) => { const f = i % 2; t([[0, 0], [1, 0], [f ? 1 : 0, 1]], 0); t([[f ? 0 : 1, 0], [1, 1], [0, 1]], 1); t([[0.5, 0.5], [0.75, 0.75], [0.5, 1], [0.25, 0.75]], 2); } },
  ball: { w: 60, round: true, go: (t) => { t([[0, 0], [1, 0], [1, 1], [0, 1]], 2); } },
  robot: { w: 34, go: (t, i) => { const h = [0.62, 1, 0.8][i % 3]; t([[0, 0], [1, 0], [1, 1], [0, 1]], 2); t([[0.08, 0], [0.92, 0], [0.92, h - 0.2], [0.5, h], [0.08, h - 0.2]], i % 2); } },
  spider: { w: 52, go: (t) => { t([[0, 0], [1, 0], [1, 1], [0, 1]], 2); t([[0, 0], [0.22, 0], [1, 1], [0.78, 1]], 0); t([[0.78, 0], [1, 0], [0.22, 1], [0, 1]], 1); } },
  ship: { w: 60, go: (t) => { t([[0, 0], [1, 0.5], [0, 1]], 0); t([[0, 0], [1, 0], [1, 0.5]], 2); t([[0, 1], [1, 0.5], [1, 1]], 1); } },
  ufo: { w: 56, go: (t) => { t([[0, 0], [1, 0], [0.5, 0.55]], 0); t([[0, 0], [0.5, 0.55], [0, 1]], 2); t([[1, 0], [1, 1], [0.5, 0.55]], 2); t([[0, 1], [0.5, 0.55], [1, 1]], 1); } },
  weave: { w: 90, go: (t) => { t([[0, 0], [1, 0], [1, 1], [0, 1]], 2); t([[0, 0.5], [0.5, 0], [1, 0.5], [0.5, 1]], 0); t([[0.25, 0.5], [0.5, 0.25], [0.75, 0.5], [0.5, 0.75]], 1); } },
  glide: { w: 120, go: (t) => { t([[0, 0], [0.5, 0], [0, 1]], 1); t([[0.5, 0], [0.5, 1], [0, 1]], 0); t([[0.5, 0], [1, 1], [0.5, 1]], 2); t([[0.5, 0], [1, 0], [1, 1]], 1); } },
  rocket: { w: 50, go: (t) => { t([[0, 0], [1, 0], [1, 1], [0, 1]], 2); for (const v of [0.05, 0.5]) t([[0, v + 0.4], [0.5, v], [1, v + 0.4], [1, v + 0.2 + 0.4], [0.5, v + 0.2], [0, v + 0.2 + 0.4]].map(([a, b]) => [a, Math.min(1, b)]), v < 0.3 ? 0 : 1); } },
  abyss: { w: 46, go: (t, i) => { t([[0, 0], [1, 0], [0.5, 0.5]], i % 2); t([[0, 0], [0.5, 0.5], [0, 1]], 2); t([[1, 0], [1, 1], [0.5, 0.5]], 2); t([[0, 1], [0.5, 0.5], [1, 1]], (i + 1) % 2); } } };
LAY.swing = LAY.ufo; LAY.wave = LAY.ship;
// ---- THE SEVEN PIECES, in a square of side 4, and where each lies for what he is (x, y about the middle, turned by degrees against the clock)
const SEVEN = [[[0, 0], [0, 4], [2, 2]], [[0, 4], [4, 4], [2, 2]], [[2, 0], [4, 0], [4, 2]], [[4, 4], [4, 2], [3, 3]], [[2, 2], [3, 1], [1, 1]], [[2, 2], [3, 3], [4, 2], [3, 1]], [[0, 0], [1, 1], [3, 1], [2, 0]]];
const MID = SEVEN.map(p => [p.reduce((s, q) => s + q[0], 0) / p.length, p.reduce((s, q) => s + q[1], 0) / p.length]), ring = (r, k = 0) => SEVEN.map((_, i) => { const a = (i + k) / 7 * 2 * Math.PI; return [r * Math.cos(a), r * Math.sin(a), (i + k) / 7 * 360]; });
const POSE = { cube: MID.map(m => [m[0] - 2, m[1] - 2, 0]), ball: ring(2.1),
  ship: [[1.9, 0, 0], [0, 0, 90], [-1.5, 1.7, 90], [-3.6, 0, 180], [-2.2, 0, 90], [-3, 0, 0], [-1.6, -1.7, 0]],
  wave: [[-3.4, 0.5, 90], [-1.7, -0.5, 90], [3.6, -0.3, 45], [4.6, 0.7, 90], [1.4, -0.6, 180], [2.5, 0.5, 0], [0.1, 0.6, 20]],
  ufo: [[-1.2, 0.2, 90], [1.2, 0.2, 180], [0, 1.6, 135], [-2.9, 0.1, 0], [0, -1.3, 180], [0, 2.9, 0], [0, -0.7, 0]],
  robot: [[-0.7, 0.2, 180], [0.7, 0.2, -90], [-1.1, -1.9, 0], [2.1, 0.6, 0], [1.1, -2.1, 0], [0, 2.5, 45], [-2.2, 0.4, 90]],
  spider: [[-0.9, 0, 180], [0.9, 0, 90], [-2.6, 1.7, 180], [2.7, 1.6, 90], [2.6, -1.6, 0], [0, 0, 0], [-2.6, -1.6, 30]],
  swing: [[-2, 1.5, 45], [2, 1.5, 135], [-2, -1.2, 90], [0, 2.6, 90], [0, -2.2, 0], [0, 0.4, 0], [2, -1.2, -45]] };

function dress(L) {
  const { P, E, end, parts } = L, grid = { t0: P.t0, period: P.period }, c = FX.context({ path: P.path, grid, ch0: 30, group0: 20, share: true }), out = [], trg = [], Q = brush({ c, out, near: 4 }), { rect, bar, poly, disk } = Q, at = P.path;
  const xB = b => c.xAt(P.beatT(b)), bAt = x => (c.tAt(x) - P.t0) / P.period, xEnd = end.x - 50, sec = (x, s) => c.xAt(Math.max(0.02, c.tAt(x) + s)), yAt = x => at[clamp(Math.round(c.tAt(clamp(x, 0, end.x)) * TPS), 0, at.length - 1)].y;
  const al = (x, g, v, d) => trg.push(K.alpha(x, g, v, d)), mv = (x, g, dx, dy, d, e = 0) => trg.push(K.move(x, g, +dx.toFixed(2), +dy.toFixed(2), d, e, 2));
  const part = x => { let q = parts[0]; for (const p of parts) if (x >= p.x0 - 40) q = p; return q; }, pal = x => PAL[part(x).name] || PAL.steps, zoomAt = x => ZOOM[part(x + 150).what], last = P.pads[P.pads.length - 1];

  // ---- the camera: a smooth line over the way, a little ahead of him
  const camK = new Map(), camC = x => { const k = Math.round(clamp(x, 0, xEnd) / 20); let v = camK.get(k); if (v == null) { let s = 0, w = 0; for (let i = -9; i <= 9; i++) { const u = 0.5 + 0.5 * Math.cos(Math.PI * i / 10); s += u * yAt(k * 20 + 60 + i * 36); w += u; } const up = parts.find(q => q.what === "rocket" && k * 20 > q.x0 - 200 && k * 20 < q.x1); camK.set(k, v = s / w + 6 + (up ? 62 * smooth((k * 20 - up.x0 + 200) / 400) * smooth((up.x1 - k * 20) / 700) : 0));   // (up the tower he looks up)
    } return v; };

  // ---- WHAT KILLS: one shape for all of it
  const shard = (pts, S, zo, g, rim = 2.4) => { const [l, r, t] = pts, M = [(l[0] + r[0]) / 2, (l[1] + r[1]) / 2], k = (p, e) => { const d = Math.hypot(p[0] - M[0], p[1] - M[1]) || 1; return [p[0] + (p[0] - M[0]) / d * e, p[1] + (p[1] - M[1]) / d * e]; };
    poly([k(l, rim), k(r, rim), k(t, rim * 2)], S.rim, "B2", zo, g); poly(pts, S.ink, "B2", zo + 1, g); poly([M, [(M[0] + r[0] * 2) / 3, (M[1] + r[1] * 2) / 3], [M[0] + (t[0] - M[0]) * 0.7, M[1] + (t[1] - M[1]) * 0.7]], mix(S.ink, S.sky[2], 0.4), "B2", zo + 2, g); };

  // ---- THE EDGES: a wall of folded dark paper with shards along it
  
  const deep = (x, d, y) => { let m = -d * 1e9; for (let q = -480; q <= 480; q += 60) { const u = clamp(x + q, 0, xEnd), v = camC(u) + d * (160 / Math.min(zoomAt(u), zoomAt(u + 200)) + 30); m = d > 0 ? Math.max(m, v) : Math.min(m, v); } return y + d * (24 + Math.max(30, d * (m - y)) - 24); };
  const SLIDES = P.pads.filter(p => p.slide), JOINS = P.pads.filter(p => !p.slide).map(p => ({ ...p }));
  for (const p of JOINS.filter(q => q.roof)) for (;;) { const i = JOINS.findIndex(q => q !== p && q.dir === p.dir && Math.abs(q.y - p.y) < 1 && q.x0 >= p.x0 && q.x0 < p.x1 + 2); if (i < 0) break; p.x1 = Math.max(p.x1, JOINS[i].x1); JOINS.splice(i, 1); }
  for (let i = 0; i < JOINS.length; i++) { const p = JOINS[i], k = JOINS.findIndex((q, j) => j !== i && q.dir === p.dir && Math.abs(q.y - p.y) < 1 && q.x0 > p.x0 && q.x0 < p.x1 + 12); if (k >= 0) { p.x1 = Math.max(p.x1, JOINS[k].x1); JOINS.splice(k, 1); i = -1; } }
  const xStop = end.x + 620;
  for (let k = Math.floor(-420 / W); k <= Math.floor(xStop / W); k++) { const x0 = k * W, x1 = x0 + W, X = x0 + W / 2, S = pal(X), q = part(X);
    for (const [f, d] of [[E.lo, -1], [E.hi, 1]]) { const a = f(Math.min(x0, end.x)), b = f(Math.min(x1, end.x)), fa = deep(x0, d, a), fb = deep(x1, d, b), h = Math.min(Math.abs(fa - a), Math.abs(fb - b)), q0 = d > 0 ? Math.max(a, b) : Math.min(a, b), q1 = d > 0 ? Math.min(fa, fb) : Math.max(fa, fb), half = (y, u, v, o) => { if (Math.abs(u - v) > 0.6) Q.tri(x0 - 0.3, x1 + 0.3, y - o * 0.4, o * (Math.abs(u - v) + 0.4), S.ink, "B2", 20, null, (v - u) * o > 0 ? 1 : 0); };
      rect(x0 - 0.3, Math.min(q0, q1), x1 + 0.3, Math.max(q0, q1), S.ink, "B2", 20); half(q0, a, b, -d); half(q1, fa, fb, d);
      // the folds: each cell one piece in a slightly lighter dark, laid the way of this part
      if (h > 70) for (let j = 0, y = Math.ceil((Math.max(d * a, d * b) + 26) / W) * W; y + W < Math.min(d * fa, d * fb) && j < 7; y += W, j++) { const u = hash(k, j + (d > 0 ? 50 : 0)), r = Math.round(y / W), way = q.what === "ship" || q.what === "wave" ? (k + r) % 2 : q.what === "swing" ? Math.floor(k / 2) % 2 : (Math.floor(k / 2) + Math.floor(r / 2)) % 2; if (u < 0.12) continue;
        const P4 = [[x0, y], [x1, y], [x1, y + W], [x0, y + W]].map(([m, n]) => [m, d * n]), t = way ? [P4[0], P4[1], P4[2]] : [P4[1], P4[2], P4[3]]; poly(t, j < 2 && flying(q.what) && u > (j ? 0.72 : 0.45) ? mix(S.ink, S.p[u > 0.86 ? 1 : 0], j ? 0.34 : 0.5) : mix(S.ink, S.sky[1], 0.1 + 0.26 * u * Math.max(0.35, 1 - j / 7)), "B2", 21); }
      if (SLIDES.some(p => p.dir === -d && x1 > p.x0 - 2 && x0 < p.x1 + 2)) continue; if (JOINS.some(p => p.dir === -d && X > p.x0 - 14 && X < p.x1 + 14 && d * (p.y - (a + b) / 2) > -44 && d * (p.y - (a + b) / 2) < 6)) continue;
      shard(thorn([x0, a], [x1, b], -d, { at: 0.5, half: 12, h: 15 + 10 * hash(k, d + 7), lift: -2, lean: 0.5 * (hash(k, d) - 0.5) }), S, 14); } }
  for (const p of SLIDES) { const f = p.dir > 0 ? E.lo : E.hi, S = pal(p.x0 + 60), n = Math.ceil((p.x1 - p.x0 + 80) / 20), w = (p.x1 - p.x0 + 80) / n, line = x => x > p.x0 && x < p.x1 ? p.y : f(Math.min(x, end.x)), gr = x => smooth(Math.min(x - p.x0 + 40, p.x1 + 40 - x) / 55);
    for (let i = 0; i < n; i++) { const a = p.x0 - 40 + i * w, b = a + w, ga = gr(a), gb = gr(b); if (Math.max(ga, gb) < 0.05) continue; const lay = (m, col, zo) => poly([[a - 0.3, line(a)], [b + 0.3, line(b)], [b + 0.3, line(b) - p.dir * m * gb], [a - 0.3, line(a) - p.dir * m * ga]], col, "B2", zo); lay(16, S.p[i % 2], 30); lay(6, "#ffffff", 31); } }

  // ---- WHAT HE RUNS ON: a white top, under it the pieces. They fold together ahead of him, and come apart once he has left
  JOINS.forEach((p, i) => { const on = JOINS.find(o => o !== p && o.dir === p.dir && o.x0 < p.x1 - 4 && o.x1 > p.x0 + 4 && p.dir * (p.y - o.y) > 12 && p.dir * (p.y - o.y) < 92), D = on ? p.dir * (p.y - on.y) - 3 : 88, q = part(p.x0 + 14), S = PAL[q.name], lay = LAY[q.what], d = p.dir, len = p.x1 - p.x0, n = Math.max(1, Math.round(len / lay.w)), w = len / n, y = v => p.y - d * v, dip = c.group(), fixed = p.x0 < 420, gs = fixed ? [null, null, null] : [c.group(), c.group(), c.group()], lt = c.hideAtStart(c.group());
    const box = (x0, v0, x1, v1, col, zo, g) => rect(x0, Math.min(y(v0), y(v1)), x1, Math.max(y(v0), y(v1)), col, "B2", zo, g);
    box(p.x0 - 2.6, -2.6, p.x1 + 2.6, D + 2.6, S.ink, 58, [dip]); box(p.x0, 0, p.x1, D, mix(S.ink, S.p[2], 0.3), 59, [dip]);
    for (let j = 0; j < n; j++) { const a = p.x0 + j * w, g = [dip, gs[j % 3]], t = (pts, k) => poly(pts.map(([u, v]) => [a + u * w, y(8 + v * (D - 8))]), S.p[k < 2 ? (k + i) % 2 : 2], "B2", Math.min(66, zo++), g); let zo = 60; lay.go(t, j);
      if (lay.round) { const r = Math.min(w, D - 12) / 2 - 2, cx = a + w / 2, cy = y(8 + (D - 8) / 2); disk(cx, cy, 2 * r, 2 * r, S.p[j % 2], "B2", 63, g); disk(cx, cy, 1.1 * r, 1.1 * r, S.p[2], "B2", 64, g); disk(cx, cy, 0.5 * r, 0.5 * r, S.p[(j + 1) % 2], "B2", 65, g); } }
    box(p.x0, 0, p.x1, 8, "#fffdf4", 68, [dip]); box(p.x0, 8, p.x1, 10.5, S.ink, 68, [dip]); box(p.x0, -1.5, p.x1, 9, S.p[1], 69, [dip, lt]);
    if (!fixed) { const x = Math.max(6, p.x0 - 480), e = p.x1 + 130, R = rng(i * 31 + 7); gs.forEach((g, k) => { const dx = 50 + 60 * R(), dy = -d * (70 + 50 * R()); al(-16, g, 0, 0); mv(-14, g, dx, dy, 0); al(x + k * 30, g, 1, 0.12); mv(x + k * 30, g, -dx, -dy, 0.42, 9); if (p.x0 !== last.x0 && e < xEnd) { mv(e + k * 22, g, -30 - 50 * R(), dy, 0.5, 2); al(e + k * 22 + 20, g, 0, 0.4); } }); }
    const land = at.findIndex((u, k) => k && u.grounded && !at[k - 1].grounded && u.x > p.x0 - 30 && u.x < p.x1 + 15 && Math.abs(u.y - d * 15 - p.y) < 6);
    if (land > 0) trg.push(...KIT.react(c, { on: "land", x0: Math.max(4, p.x0 - 60), x1: p.x1 + 6, group: dip, dy: -d * 3, out: 0.1, back: 0.32 }), ...KIT.react(c, { on: "land", x0: Math.max(4, p.x0 - 60), x1: p.x1 + 6, flash: { group: lt, from: 0, secs: 0.35 } })); });

  // ---- spikes, the saws that stop a held button, the posts in the flown parts
  for (const s of P.spikes) shard([[s.x - 15.5, s.y], [s.x + 15.5, s.y], [s.x, s.y + s.dir * (s.small ? 15 : 31)]], pal(s.x), 72, null, 2.8);
  for (const q of L.guards) { const S = pal(q.x), up = q.y > yAt(q.x), far = up ? E.hi(q.x) + 8 : E.lo(q.x) - 8, sp = c.group(), hub = c.group(), r = q.r + 5; rect(q.x - 2.2, Math.min(q.y, far), q.x + 2.2, Math.max(q.y, far), S.ink, "B3", 60); Q.put(211, q.x, q.y, { groups: [hub], props: { 135: "1" } });
    for (const [R, col, zo] of [[r + 3, S.rim, 74], [r, S.ink, 75]]) for (let i = 0; i < 2; i++) Q.put(211, q.x, q.y, { ch: Q.C(col), z: "B2", zo, s: R * 1.42 / 30, rot: i * 45, groups: [sp] }); poly([[q.x, q.y + 9], [q.x + 9, q.y], [q.x, q.y - 9], [q.x - 9, q.y]], S.p[0], "B2", 76, [sp]);
    const x = Math.max(8, q.x - 560), e = Math.min(xEnd, q.x + 380); if (e > x) trg.push(K.rotate(x, sp, -450, +(c.tAt(e) - c.tAt(x)).toFixed(2), { centre: hub, ease: 0 })); }
  for (const q of L.thorns) { const S = pal(q.x), d = q.dir, far = q.wall + d * 12, n = Math.max(1, Math.round((Math.abs(far - q.y) - 14) / 24)), h = (Math.abs(far - q.y) - 14) / n; shard([[q.x - 12, q.y + d * 14], [q.x + 12, q.y + d * 14], [q.x, q.y - d * 20]], S, 34); for (let i = 0; i < n; i++) { const y = q.y + d * (14 + (i + 0.5) * h); poly([[q.x - 12, y], [q.x, y - h / 2 - 2], [q.x + 12, y], [q.x, y + h / 2 + 2]], S.rim, "B2", 32); poly([[q.x - 9, y], [q.x, y - h / 2 + 1], [q.x + 9, y], [q.x, y + h / 2 - 1]], S.ink, "B2", 33); } }
  for (const q of E.isles) { const S = pal(q.x0), n = Math.round((q.x1 - q.x0) / 28), w = (q.x1 - q.x0) / n; for (let i = 0; i < n; i++) { const x0 = q.x0 + i * w, x1 = x0 + w, t0 = q.top(x0) - 3, t1 = q.top(x1) - 3, b0 = q.bot(x0) + 3, b1 = q.bot(x1) + 3, m = (t0 + b0) / 2; poly([[x0 - 0.4, b0], [x1 + 0.4, b1], [x1 + 0.4, t1], [x0 - 0.4, t0]], S.ink, "B2", 20); poly(i % 2 ? [[x0, b0 + 4], [x1, b1 + 4], [x1, t1 - 4]] : [[x0, t0 - 4], [x1, t1 - 4], [x0, b0 + 4]], mix(S.ink, S.sky[1], 0.3), "B2", 21);
      for (const [u, v, s] of [[t0, t1, 1], [b0, b1, -1]]) shard(thorn([x0, u], [x1, v], s, { at: 0.5, half: 11, h: 18, lift: -2 }), S, 14); if (!i) shard([[x0, m - 13], [x0, m + 13], [x0 - 24, m]], S, 14); if (i === n - 1) { const k = (t1 + b1) / 2; shard([[x1, k - 13], [x1, k + 13], [x1 + 24, k]], S, 14); } } }

  // ---- ORBS, PADS: the brightest things there are
  const OC = { yellow: "#ffd21f", pink: "#ff5fc4", red: "#ff4338", blue: "#28b4ff", green: "#35e060", black: "#3a3350", dash: "#35e060" };
  for (const o of P.orbs) { const ink = pal(o.x).ink, t = xB(o.b), col = OC[o.kind], hit = c.hideAtStart(c.group());
    if (o.kind === "dash") { for (const [r, k, zo] of [[58, ink, 720], [51, col, 721], [40, ink, 722], [34, "#0f8a3c", 723]]) disk(o.x, o.y, r, r, k, "B1", zo); const ar = (k, q, zo) => poly([[-13, 5], [0, 5], [0, 12], [15, 0], [0, -12], [0, -5], [-13, -5]].map(p => [o.x + 1 + p[0] * k, o.y + p[1] * k]), q, "B1", zo); ar(1.28, ink, 726); ar(1, "#ffffff", 727); for (const [v, l] of [[13, 15], [0, 22], [-13, 15]]) { bar(o.x - 34 - l, o.y + v, o.x - 31, o.y + v, 7, ink, "B1", 718); bar(o.x - 33 - l, o.y + v, o.x - 32, o.y + v, 4, col, "B1", 719); } }
    else { for (const [r, k, zo] of [[50, ink, 720], [44, "#ffffff", 721], [35, ink, 722], [29, col, 723]]) disk(o.x, o.y, r, r, k, "B1", zo); poly([[o.x - 8, o.y + 1], [o.x - 1, o.y + 9], [o.x + 1, o.y + 6], [o.x - 5, o.y - 1]], "#ffffff", "B1", 724); }
    for (let i = 0; i < 12; i++) { const a = i / 12 * 2 * Math.PI, b = (i + 1.1) / 12 * 2 * Math.PI, R = 28; bar(o.x + R * Math.cos(a), o.y + R * Math.sin(a), o.x + R * Math.cos(b), o.y + R * Math.sin(b), 4, "#ffffff", "B1", 730, [hit]); } al(t, hit, 1, 0.02); trg.push(FX.T.scale(t, hit, 2.1, 2.1, 0.3, { ease: 3 })); al(t + 25, hit, 0, 0.2); }
  for (const k of P.kicks) { const d = k.dir || 1, ink = pal(k.x).ink, p = (pts, col, zo) => { const q = pts.map(v => [k.x + v[0], k.y + d * v[1]]); poly(d < 0 ? q.reverse() : q, col, "B1", zo); }, big = k.kind === "bigpad" ? "#ff4338" : "#ffd21f"; p([[-29, 0], [29, 0], [20, 17], [-20, 17]], ink, 710); p([[-24, 2.5], [24, 2.5], [17.5, 14], [-17.5, 14]], big, 711); p([[0, 2.5], [24, 2.5], [17.5, 14], [0, 14]], mix(big, "#000000", 0.18), 712); p([[-11, 3.5], [0, 10.6], [11, 3.5], [5.4, 3.5], [0, 6.6], [-5.4, 3.5]], "#ffffff", 714);
    const l = c.hideAtStart(c.group()); for (const s of [-1, 0, 1]) bar(k.x + s * 11, k.y + d * 18, k.x + s * 16, k.y + d * (s ? 40 : 52), 4, "#fff3b0", "B1", 714, [l]); al(k.x - 14, l, 1, 0.03); al(k.x + 10, l, 0, 0.3); }

  // ---- THE GATES: a pane with the sign of what he becomes; as he goes through it bursts into pieces
  for (const a of P.gates) { const fl = !a.speed && (flying(a.kind) || flying(a.mode)), under = d => a.mid ? null : P.pads.filter(p => p.dir === d && a.x > p.x0 - 20 && a.x < p.x1 + 8 && d * (a.y - p.y) > 8 && d * (a.y - p.y) < (d > 0 ? 190 : 215)).sort((p, q) => d * (q.y - p.y))[0], f0 = under(1), c0 = under(-1), lo = E.lo(a.x), hi = E.hi(a.x);
    const y0 = a.mid ? Math.max(lo, a.y - 150) : f0 ? f0.y + 1 : fl ? lo : Math.max(lo + 6, c0 ? c0.y - 118 : a.y - 60), y1 = a.mid ? Math.min(hi, a.y + 150) : c0 ? c0.y - 1 : fl ? hi : Math.min(hi - 6, a.y + 100), S = pal(a.x + 60), col = COL[a.kind] || "#ffffff", tint = mix(col, "#ffffff", 0.45), w = a.speed || a.kind === "up" || a.kind === "down" ? 17 : 23, lit = c.hideAtStart(c.group()), ym = clamp(a.y, y0 + 22, Math.max(y0 + 22, y1 - 22));
    // a change of speed beside a change of mode would be a second bar: it is three open arrows, no pane (the play in GD, 2027-01-01)
    if (a.speed) { const ya = clamp(yAt(a.x), y0 + 50, Math.max(y0 + 50, y1 - 50)), f = /^0|slow/.test(a.kind) ? -1 : 1; for (const v of [-34, 0, 34]) for (const [t, k, zo] of [[10, S.ink, 741], [5, tint, 742]]) { bar(a.x - 8 * f, ya + v + 11, a.x + 8 * f, ya + v, t, k, "B1", zo); bar(a.x + 8 * f, ya + v, a.x - 8 * f, ya + v - 11, t, k, "B1", zo); } continue; }
    rect(a.x - w - 2.5, y0, a.x + w + 2.5, y1, S.ink, "B1", 740); rect(a.x - w, y0, a.x + w, y1, mix(col, S.ink, 0.3), "B1", 741); for (const s of [-1, 1]) rect(a.x + s * w - (s > 0 ? 5 : 0), y0, a.x + s * w + (s > 0 ? 0 : 5), y1, tint, "B1", 742); sign(Q, a.kind, a.x, ym, "#ffffff", undefined, 746);
    for (let v = 42; v < 420; v += 30) for (const s of [-1, 1]) { const y = ym + s * v; if (y < y0 + 14 || y > y1 - 14) continue; bar(a.x - 6, y + 7, a.x + 5, y, 4, tint, "B1", 744); bar(a.x + 5, y, a.x - 6, y - 7, 4, tint, "B1", 744); }
    Q.put(211, a.x, (y0 + y1) / 2, { ch: Q.C("#ffffff"), z: "B1", zo: 750, sx: 2 * w / 30, sy: (y1 - y0) / 30, groups: [lit], props: { ...WHOLE } }); al(a.x - 20, lit, 0.85, 0); al(a.x - 6, lit, 0, 0.4);
    if (!a.speed) { const yp = yAt(a.x); for (let i = 0; i < 7; i++) { const g = c.hideAtStart(c.group()), an = (i + 0.5) / 7 * 2 * Math.PI, R = 9 + 5 * hash(i, a.x), x = a.x + 12 * Math.cos(an), y = yp + 12 * Math.sin(an); poly([0, 2.1, 4.2].map(v => [x + R * Math.cos(an + v), y + R * Math.sin(an + v)]), i % 2 ? "#ffffff" : tint, "B3", 90, [g]); al(a.x - 8, g, 1, 0); mv(a.x - 8, g, 70 + 75 * Math.cos(an), 75 * Math.sin(an), 0.5, 3); al(a.x + 40, g, 0, 0.35); } } }

  // ---- THE SKY, in the section's colours; a moment dims it
  const cam0 = camC(c.xAt(0.75)), HX = 620, HY = 300, ST = 30, sky = c.group(), own = [], LAYERS = [{ g: sky, my: 1, xs: -99, xe: 1e9 }], skyAt = (S, v, dim) => { const u = v * 3, i = Math.min(2, Math.floor(u)), q = mix(S.sky[i], S.sky[i + 1], u - i); return dim ? mix(q, S.ink, 0.5) : q; };
  for (let i = 0; i < ST; i++) { const ch = c.channel(hex(skyAt(PAL.steps, (i + 0.5) / ST)), { own: true }), y = cam0 - HY + (i + 0.5) * 2 * HY / ST; own.push(ch); for (let j = 0; j < 9; j++) Q.put(211, -HX + (j + 0.5) * 2 * HX / 9, y, { ch, z: "B5", zo: 1, sx: (2 * HX / 9 + 1) / 30, sy: (2 * HY / ST + 1) / 30, groups: [sky] }); }
  const tint = (b, S, dim, secs) => { own.forEach((ch, j) => trg.push(K.colour(xB(b) + 0.1 * j, ch, hex(skyAt(S, (j + 0.5) / ST, dim)), secs))); figure.forEach((ch, j) => trg.push(K.colour(xB(b) + 2 + 0.1 * j, ch, hex(mix(skyAt(S, 0.6, dim), j % 2 ? "#ffffff" : S.p[1], 0.09 + 0.025 * (j % 3))), secs))); };
  const HOLD = xB(L.parts[L.parts.length - 1].e - 1), ride = (a, g, m) => { trg.push(K.lockX(a, g, +(c.tAt(HOLD) - c.tAt(Math.max(0, a))).toFixed(3), m)); trg.push(FX.T.lockCamera(HOLD, g, +(c.tAt(xEnd) - c.tAt(HOLD) + 25).toFixed(3), { modX: m, y: false })); };
  // the seven pieces far behind him fold into what he is
  const U = 84, FX0 = 130, FY = 10, fig = c.group(), figure = SEVEN.map((_, i) => c.channel(hex(mix(skyAt(PAL.steps, 0.6), i % 2 ? "#ffffff" : PAL.steps.p[1], 0.09 + 0.025 * (i % 3))), { own: true })), PG = SEVEN.map((p, i) => { const g = c.group(), h = c.group(), [x, y] = POSE.cube[i], n = out.length, X = FX0 + x * U, Y = cam0 + FY + y * U; poly(p.map(q => [X + (q[0] - MID[i][0]) * U * 0.97, Y + (q[1] - MID[i][1]) * U * 0.97]), "#000000", "B5", 20 + i, [fig, g]); for (let k = n; k < out.length; k++) { delete out[k].props["21"]; delete out[k].props["22"]; out[k].props["21"] = String(figure[i]); } Q.put(211, X, Y, { groups: [fig, g, h], props: { 135: "1" } }); return { g, h, pose: POSE.cube[i] }; });
  LAYERS.push({ g: fig, my: 1, xs: -99, xe: 1e9 });
  const fold = (x, to, secs) => PG.forEach((q, i) => { const n = to[i], dr = ((n[2] - q.pose[2]) % 360 + 540) % 360 - 180; mv(x + i * 7, q.g, (n[0] - q.pose[0]) * U, (n[1] - q.pose[1]) * U, secs, 9); if (Math.abs(dr) > 1) trg.push(K.rotate(x + i * 7, q.g, -dr, secs, { centre: q.h, ease: 9 })); q.pose = n; });
  for (const a of P.gates) if (!a.speed && POSE[a.kind]) fold(a.x + 4, POSE[a.kind], 0.55);
  parts.forEach((q, i) => { const p = parts[i - 1]; if (!i) return; if (p.name !== q.name || MOMENT.has(q.what) || MOMENT.has(p.what)) tint(q.b, PAL[q.name], MOMENT.has(q.what), p.name !== q.name ? 0.25 : 0.5); });
  // small pieces adrift between him and the big ones, half as fast as he is; up the rocket's tower they fall past as streaks
  const drift = (b0, b1, n, m, my, draw) => { const g = c.group(), xs = b0 <= 1 ? 0 : xB(b0), xe = Math.min(xEnd, xB(b1)), R = rng(Math.round(b0 * 13) + 5), span = (xe - xs) * (1 - m) + 2 * HX; for (let i = 0; i < n; i++) { const u = xs - HX + (i + R()) / n * span, px = clamp(xs + (u - xs) / (1 - m), xs, xe); draw(u, camC(px) - 180 + 360 * R() - my * (camC(px) - camC(xs)), R, [g], i); }
    if (b0 > 1) { al(-16, g, 0, 0); al(xs, g, 1, 0.4); } al(xe - 60, g, 0, 0.3); trg.push(K.lockX(xs || -5, g, +(c.tAt(xe) - c.tAt(xs)).toFixed(3), m)); LAYERS.push({ g, my, xs, xe }); };
  for (const S of new Set(parts.map(q => q.name))) { const mine = parts.filter(q => q.name === S), a = mine[0].b, b = mine[mine.length - 1].e, C = PAL[S]; drift(a, b, Math.round((b - a) * 0.9), 0.5, 0.5, (x, y, R, g, i) => { const r = 5 + 11 * R() * R(), t = R() * 6.28; poly([0, 1.9, 3.9].map(v => [x + r * Math.cos(t + v), y + r * Math.sin(t + v)]), mix(C.sky[2], i % 3 ? C.rim : C.p[0], 0.28), "B5", 40, g); }); }
  for (const q of parts.filter(q => q.what === "rocket")) drift(q.b + 1.5, q.b + 7, 26, 0.9, 0.1, (x, y, R, g) => { const l = 26 + 60 * R(); y += 200 * (R() - 0.5); rect(x - 1.5, y - l, x + 1.5, y + l, mix(PAL[q.name].sky[2], PAL[q.name].rim, 0.35), "B5", 41, g); });
  // a section begins: the pieces of its floor sweep through behind him
  parts.forEach((q, i) => { if (!i || parts[i - 1].name === q.name) return; const S = PAL[q.name], g = c.group(), x = xB(q.b), y = camC(x), R = rng(i * 7); al(-16, g, 0, 0); for (let k = 0; k < 30; k++) { const X = x + 420 + 620 * R(), Y = y - 190 + 380 * R(), r = 8 + 15 * R(), a = R() * 6.28; poly([0, 1.9, 3.9].map(v => [X + r * Math.cos(a + v), Y + r * Math.sin(a + v)]), mix(S.sky[2], S.p[k % 3], 0.35), "B4", 5 + k % 3, [g]); } const s = xB(q.b - 1); al(s, g, 0.6, 0); mv(s, g, -900, 0, 0.9, 0); al(xB(q.b) + 190, g, 0, 0.2); });
  ride(-6, sky, 1); ride(-6, fig, 1);

  // ---- the camera's triggers: a new aim every 0.4 s, one of them exactly where his speed changes
  const CAM0 = 0.75, tEnd = c.tAt(xEnd), tv = P.gates.filter(g => g.speed).map(g => { let t = P.beatT(g.b) - 0.2; const v = a => (c.xAt(a + 0.02) - c.xAt(a)) / 0.02, v0 = v(t); while (Math.abs(v(t) - v0) < 5 && t < P.beatT(g.b) + 0.6) t += 1 / TPS; return t + 0.018; }), ts = []; for (let t = CAM0; t < tEnd - 0.03;) { ts.push(t); const n = t + 0.4, s = tv.find(q => q > t + 0.02 && q < n + 0.1); t = s || n; } ts.push(tEnd);
  const MACH = c.group(); al(-16, MACH, 0, 0); let py = cam0; for (let i = 0; i + 1 < ts.length; i++) { const t = ts[i], u = ts[i + 1], x = c.xAt(u), y = camC(x), ag = c.group(), d = +(u - t).toFixed(3); out.push(K.obj(211, x, y, { groups: [MACH, ag], props: { 135: "1" } })); trg.push(K.trig(1914, c.xAt(t), { 71: String(ag), 10: String(d), 30: "0", 85: "2" })); if (Math.abs(y - py) > 0.3) { for (const q of LAYERS) mv(c.xAt(t), q.g, 0, (y - py) * q.my, d); py = y; } }
  trg.push(FX.T.zoom(-12, ZOOM[parts[0].what], 0), FX.T.zoom(c.xAt(CAM0), ZOOM[parts[0].what], 0)); parts.slice(1).forEach((q, i) => { if (ZOOM[q.what] !== ZOOM[parts[i].what]) trg.push(FX.T.zoomE(xB(q.b - 0.5), ZOOM[q.what], 1.1, 1)); });

  const z = ZOOM[parts[parts.length - 1].what], endX = end.x - 20, sg = SIG.overlay({ endX, xOfT: t => c.xAt(t), tOfX: x => c.tAt(x), secs: 1.5, scale: 0.55 / z, dx: 250, cam: camC(xEnd) - 122, group0: 9700 });
  for (const o of L.objects) if (o.id !== 211) o.props["135"] = "1";
  const cov = require("./startfade.js").cover(out, P.path, { group: c.group(), until: 0.62, fade: 0.2, rgb: hex(PAL.steps.sky[1]) }), ink = { rgb: hex(PAL.steps.ink) };
  const all = tuckEnd([...out.filter(o => !o.dead), ...cov, ...trg, ...c.prelude()], end.x - 6, 1200, c.group()).concat(sg), header = SIG.header(c.header(K.channels(L.header, { 1000: { rgb: hex(PAL.steps.sky[1]) }, 1001: ink, 1009: ink, 1002: ink })), {});
  console.log(`mixlook: ${all.length} objects, ${trg.length} triggers, last group ${c.group()}`); return { objects: EDGE.still(L.objects.concat(all)), header };
}
module.exports = { dress, PAL, LAY, POSE, ZOOM };
