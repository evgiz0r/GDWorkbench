// tools/looks/magma.js -- MAGMA: every structure is a raft of black glass plates lying on melt. Light runs along the melt and is only
// seen through the cracks; near the player the plates are pushed apart, so the cracks open and the fire shows where you are.
"use strict";
module.exports = {
  name: "magma", about: "black glass plates on running melt: the cracks open round the player; split-blade spikes, ember saws, a burning horizon",
  arrive: "melt3",
  palettes: [
    m => ({ bg: [30, 6, 10], sky: [26, 6, 12], sky2: [92, 18, 16], sky3: [222, 70, 22], far: [46, 10, 16], far2: [66, 16, 18], near: [22, 6, 12],
      hot: [168, 40, 16], hot2: [238, 92, 22], melt: [214, 52, 14], melt2: [255, 128, 22], melt3: [255, 222, 120], pl: [30, 22, 30], plL: [66, 46, 56], plLL: [118, 80, 82], plD: [17, 12, 19], rim: [255, 150, 60], rimD: [120, 34, 20],
      hz: [6, 3, 8], hzRim: [255, 244, 214], hzCore: [255, 96, 20], ember: { rgb: [255, 170, 70], blend: true, opacity: 0.8 }, haze: { rgb: [255, 90, 20], blend: true, opacity: 0.5 } }),
    m => ({ bg: [8, 14, 34], sky: [8, 14, 36], sky2: [20, 44, 92], sky3: [58, 126, 190], far: [14, 26, 56], far2: [20, 40, 78], near: [8, 14, 34],
      hot: [18, 74, 150], hot2: [40, 150, 230], melt: [20, 92, 200], melt2: [48, 186, 255], melt3: [206, 250, 255], pl: [24, 24, 40], plL: [52, 54, 82], plLL: [96, 104, 142], plD: [13, 13, 25], rim: [100, 208, 255], rimD: [24, 56, 116],
      hz: [4, 4, 12], hzRim: [240, 252, 255], hzCore: [255, 88, 60], ember: { rgb: [120, 210, 255], blend: true, opacity: 0.8 }, haze: { rgb: [40, 130, 255], blend: true, opacity: 0.5 } }),
  ],
  sky(S) {
    S.layer(1, "B5", (a, b) => { S.box(a, -260, b, 900, "sky", "B5", 0); S.grad(a, -60, b, 420, "bottom", "sky2", "B5", 1); S.grad(a, -60, b, 190, "bottom", "sky3", "B5", 2); });
    const crags = (par, z, zo, col, y, h, w, edge) => S.layer(par, z, (a, b) => { let x = a; while (x < b) { const ww = w * (0.6 + S.R() * 0.8), hh = h * (0.45 + S.R() * 0.8), top = y + hh, k = 0.3 + S.R() * 0.4; S.poly([[x - 10, -260], [x + ww + 10, -260], [x + ww * 0.92, y + hh * 0.35], [x + ww * k, top], [x + ww * 0.12, y + hh * 0.55]], col, z, zo); if (edge) S.poly([[x + ww * k, top], [x + ww * 0.92, y + hh * 0.35], [x + ww * 0.6, y - 60]], edge, z, zo + 1); x += ww * 0.8; } });
    crags(0.88, "B5", 4, "far2", 60, 280, 230, "far"); crags(0.68, "B4", 1, "far", 0, 210, 170, "near");
    const g = [S.group(), S.group()]; S.layer(0.8, "B4", (a, b) => { for (let x = a; x < b; x += 90) { const y = 40 + S.R() * 260, s = 2 + S.R() * 3; S.poly([[x, y], [x + s, y + s * 0.6], [x + s * 0.4, y + s * 1.8]], "ember", "B4", 6, { g: g[+(S.R() < 0.5)] }); } }); S.t(S.T.move(Math.max(-2, S.x0 - 60), g[0], 30, 210, S.t1 - S.t0 + 1)); S.t(S.T.move(Math.max(-2, S.x0 - 60), g[1], -20, 130, S.t1 - S.t0 + 1));
  },
  structures(S) {
    const run = S.chase({ w: 44, n: 7, secs: S.period * 4 }), W = 70, flow = [S.group(), S.group()]; let area = 0;
    for (const C of S.comps) { S.fill(C, "melt", "T1", 0);
      for (const p of S.panels(C, { minW: 1, minH: 1, maxW: 40, maxH: 40, inset: 3 })) if (p.x1 - p.x0 > 50) for (let y = p.y0 + 10, i = 0; y < p.y1 - 9; y += 19, i++) for (let x = p.x0 + 27 + S.R() * 70; x < p.x1 - 60; x += 150 + S.R() * 60) { const L = Math.min(70 + S.R() * 60, p.x1 - x - 26); if (L > 20) { S.box(x, y - 9, x + L, y + 9, "melt2", "T1", 0.2, { g: flow[i % 2] }); S.box(x + L * 0.3, y - 5, x + L * 0.75, y + 5, "melt3", "T1", 0.3, { g: flow[i % 2] }); } }
      // plates: a crooked grid of five- and four-sided slabs, each set in from its neighbours; a lit face up left
      const jx = (i, j) => (Math.sin(i * 12.9 + j * 78.2) * 43758.5 % 1) * 15, P = (i, j) => [i * W + (j % 2 ? W / 2 : 0) + jx(i, j), j * W * 0.72 + jx(j + 40, i)], bot = Math.max(C.y0, -130);
      for (let j = Math.floor(bot / (W * 0.72)) - 1; j * W * 0.72 < C.y1 + W; j++) for (let i = Math.floor(C.x0 / W) - 2; i * W < C.x1 + W; i++) { const q = [P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)], cx = q.reduce((s, p) => s + p[0], 0) / 4, cy = q.reduce((s, p) => s + p[1], 0) / 4; const at = k => q.map(p => { const dx = p[0] - cx, dy = p[1] - cy, l = Math.hypot(dx, dy); return [cx + dx * (1 - k / l), cy + dy * (1 - k / l)]; });
        const c = Math.floor(cx / 30), r = Math.floor(cy / 30), inner = [[-1, 0], [1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]].every(([a, b]) => C.full(c + a, r + b)) && C.full(c, r); 
        const near = inner && S.passing(cx, cy, 0, "away", { push: 9, reach: 150 }), a = near ? { g: near } : {}; const out = at(2.6), inn = at(8.5), tone = (i * 7 + j * 3) % 3;
        S.clip(C, out, "plL", "T1", 0.6, a); S.clip(C, inn, tone ? "pl" : "plD", "T1", 0.7, a); if (S.inside(C, ...out[3]) && S.inside(C, ...out[2])) S.bar(...inn[3], ...inn[2], 1.6, "plLL", "T1", 0.8, a); area += inner;
        // two plates of three take the heat: the whole face glows, hottest along the lower edge
        if (tone) { const h = { g: a.g ? [a.g, run(cx)] : run(cx) }; S.clip(C, inn, "hot", "T1", 0.72, h); S.clip(C, [inn[0], inn[1], [inn[1][0] + (inn[2][0] - inn[1][0]) * 0.3, inn[1][1] + (inn[2][1] - inn[1][1]) * 0.3], [inn[0][0] + (inn[3][0] - inn[0][0]) * 0.42, inn[0][1] + (inn[3][1] - inn[0][1]) * 0.42]], "hot2", "T1", 0.74, h); } } }
    flow.forEach((g, i) => S.osc(g, i ? -24 : 24, 0, S.period * 4));
    S.lines([[2.2, 4.4, "rim", "T1", 2.9], [6, 3.4, "plD", "T1", 2.8]]);
  },
  walls(S) { const run = S.chase({ w: 44, n: 7, secs: S.period * 4 }); for (const c of S.curves) { S.wallFill(c, "plD", "T1", -1);   // dark rock; the melt is drawn only round each plate, so a spot no plate fits is rock, not a flat orange patch
    S.strip(c, 0, 4.4, "rim", "T1", 2.9); S.strip(c, 4.4, 8, "plD", "T1", 2.8);
    for (let row = 0; row < 5; row++) for (let i = row % 2, k = 0; i < c.pts.length - 1; i += 2, k++) { const j = Math.min(c.pts.length - 1, i + 2), d0 = 9 + row * 19, d1 = d0 + 15, P = (m, d, e) => [c.pts[m][0] - c.n[m][0] * d + e, c.pts[m][1] - c.n[m][1] * d], w = c.pts[j][0] - c.pts[i][0]; if (w < 12 || !c.fits(i, d1) || !c.fits(j, d1)) continue; S.poly([P(i, d0 - 2, -1), P(j, d0 - 2, 1), P(j, d1 + 2, 1), P(i, d1 + 2, -1)], "melt", "T1", -0.4); S.poly([P(i, d0, 2), P(j, d0, -2), P(j, d1, -2 + S.R() * 3), P(i, d1, 2)], (k + row) % 3 ? "pl" : "plL", "T1", 0.6); if ((k + row) % 3) { const g = run(c.pts[i][0] + row * 20); S.poly([P(i, d0 + 1.5, 4), P(j, d0 + 1.5, -4), P(j, d1 - 1.5, -3), P(i, d1 - 1.5, 4)], "hot", "T1", 0.62, { g }); S.poly([P(i, d0 + 9, 4), P(j, d0 + 7, -4), P(j, d1 - 1.5, -3), P(i, d1 - 1.5, 4)], "hot2", "T1", 0.64, { g }); } } } },
  spikes(S) {   // a split blade of black glass, the melt still hot in the split
    for (const s of S.spikes) { const L = S.at(s.base, s.u, s.v), w = s.w / 2, h = s.h, d = Math.sin(s.x) > 0 ? 1 : -1;
      S.poly([L(-w - 0.5, 0), L(w + 0.5, 0), L(d * 1.5, h + 2.4)], "hzRim", "T2", 0); S.poly([L(-w + 3.4, 1), L(w - 3.4, 1), L(d * 1.4, h - 5)], "hz", "T2", 1);
      S.poly([L(d * 1, 1), L(d * 5.6, 1), L(d * 3.4, h * 0.36), L(d * 1.4, h - 9)], "hzCore", "T2", 2); S.poly([L(-d * 7.5, 1), L(-d * 4, 1), L(-d * 1.4, h * 0.45)], "hzCore", "T2", 2); }
  },
  saws(S) {   // a broken wheel: seven hooked splinters of glass round an ember
    for (const s of S.saws) S.wheel(s.x, s.y, 210, () => { const r = s.r * 1.42, P = (q, a) => [s.x + Math.cos(a) * q, s.y + Math.sin(a) * q]; S.disk(s.x, s.y, r * 0.72, "hzRim", "T2", 0); for (let k = 0; k < 7; k++) { const a = k * Math.PI * 2 / 7; S.poly([P(r * 0.62, a - 0.5), P(r, a + 0.42), P(r * 0.6, a + 0.42)], "hzRim", "T2", 0); S.poly([P(r * 0.5, a - 0.42), P(r * 0.86, a + 0.35), P(r * 0.5, a + 0.35)], "hz", "T2", 0.3); }
      S.disk(s.x, s.y, r * 0.6, "hz", "T2", 0.3); S.disk(s.x, s.y, r * 0.4, "hzCore", "T2", 0.5); for (let k = 0; k < 3; k++) { const a = k * 2.1; S.bar(...P(r * 0.08, a), ...P(r * 0.42, a + 0.3), r * 0.09, "hz", "T2", 0.6); } });
  },
  react(S) { for (const l of S.lands) { S.edgeRun(l, "melt3"); S.throw(l, dir => { for (let k = 0; k < 4; k++) { const x = l.x + dir * (5 + k * 6), y = l.y + l.side * (2 + k * 2); S.bar(x, y, x + dir * (5 - k), y + l.side * (5 - k), 1.6, k % 2 ? "melt2" : "melt3", "T3", 1); } }, { dx: 22, dy: 24, secs: 0.45 }); } },
};
