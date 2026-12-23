// tools/looks/canopy.js -- CANOPY: structures are thick bunches of leaves on dark wood. Grass on top bends away as the player runs
// through it, vines hang and sway below, moonlight falls between far trunks.
"use strict";
const leaf = (S, p, v, L, w, c1, c2, z, zo, a) => { const q = S.at(p, [v[1], -v[0]], v); S.poly([q(0, 0), q(w, L * 0.42), q(0, L)], c1, z, zo, a); S.poly([q(0, 0), q(0, L), q(-w, L * 0.42)], c2, z, zo, a); };
module.exports = {
  name: "canopy", about: "bunches of leaves on dark wood, grass that bends away from the player, swaying vines, hooked thorns, thorn-flower saws, a moonlit forest",
  arrive: "fl",
  palettes: [
    m => ({ bg: [10, 34, 44], sky: [10, 36, 48], sky2: [24, 86, 88], sky3: [120, 176, 128], moon: [216, 244, 206], far: [18, 62, 68], far2: [14, 48, 56], near: [9, 33, 42], ray: { rgb: [150, 230, 180], blend: true, opacity: 0.34 },
      wood: [28, 22, 32], woodL: [58, 44, 50], l1: [54, 148, 100], l1d: [34, 104, 82], l2: [38, 118, 92], l2d: [22, 78, 70], l3: [96, 184, 104], l3d: [56, 136, 88], rim: [170, 226, 122], g1: [128, 206, 104], g2: [70, 156, 92], fl: [255, 140, 170], fl2: [255, 214, 130],
      hz: [18, 6, 16], hz2: [74, 22, 44], hzRim: [255, 246, 236], hzCore: [255, 60, 96] }),
    m => ({ bg: [44, 20, 40], sky: [48, 22, 44], sky2: [122, 50, 60], sky3: [236, 142, 86], moon: [255, 226, 176], far: [84, 34, 54], far2: [66, 28, 48], near: [40, 18, 38], ray: { rgb: [255, 180, 110], blend: true, opacity: 0.34 },
      wood: [34, 18, 28], woodL: [70, 38, 44], l1: [206, 92, 56], l1d: [152, 58, 50], l2: [168, 62, 58], l2d: [112, 38, 48], l3: [240, 150, 66], l3d: [198, 104, 54], rim: [255, 206, 120], g1: [250, 176, 84], g2: [210, 104, 60], fl: [255, 236, 180], fl2: [120, 214, 190],
      hz: [16, 6, 18], hz2: [48, 24, 60], hzRim: [255, 250, 240], hzCore: [60, 214, 200] }),
  ],
  begin(S) { this.gr = S.group(); this.sw = [0, 1, 2, 3].map(() => [S.group(), S.group()]); this.lv = [S.group(), S.group(), S.group()]; },
  sky(S) {
    S.layer(1, "B5", (a, b) => { S.box(a, -260, b, 900, "sky", "B5", 0); S.grad(a, -60, b, 460, "bottom", "sky2", "B5", 1); S.grad(a, -60, b, 210, "bottom", "sky3", "B5", 2); S.disk(a + (b - a) * 0.62, 168, 36, "moon", "B5", 3, { off: 0.25 }); });
    const trunks = (par, z, zo, col, W, step, br) => S.layer(par, z, (a, b) => { for (let x = a; x < b; x += step * (0.6 + S.R() * 0.8)) { const w = W * (0.6 + S.R() * 0.7), t = (S.R() - 0.5) * 60; S.poly([[x - w * 0.75, -260], [x + w * 0.75, -260], [x + t + w * 0.4, 760], [x + t - w * 0.4, 760]], col, z, zo); for (let k = 0; k < br; k++) { const y = 120 + S.R() * 330, d = S.R() < 0.5 ? -1 : 1, L = 50 + S.R() * 80, X = x + t * (y + 260) / 1020; S.poly([[X, y - w * 0.22], [X, y + w * 0.2], [X + d * L, y + L * 0.55 + 3], [X + d * L, y + L * 0.55]], col, z, zo); for (let j = 0; j < 4; j++) leaf(S, [X + d * L * (0.5 + j * 0.16), y + L * (0.28 + j * 0.09)], [Math.sin(j * 1.6 + k) * 0.8, 0.6], 30 + S.R() * 24, 11, col, col, z, zo); } } });
    trunks(0.88, "B5", 5, "far", 34, 150, 2); S.layer(0.94, "B4", (a, b) => { for (let x = a; x < b; x += 280) S.poly([[x, 760], [x + 70, 760], [x - 150, -160], [x - 300, -160]], "ray", "B4", 0); }); trunks(0.68, "B4", 4, "far2", 46, 240, 2);
    S.layer(0.5, "B3", (a, b) => { for (let x = a; x < b; x += 46) { const r = 34 + S.R() * 34; const y = -46 + S.R() * 26; S.poly([-60, ...[0, 30, 62, 90, 118, 150, 180].map(q => q * Math.PI / 180)].map((q, i) => i ? [x + Math.cos(q) * r, y + Math.sin(q) * r] : [x + r * 0.94, -60]).concat([[x - r * 0.94, -60]]), "near", "B3", 1); } S.box(a, -300, b, -50, "near", "B3", 1); });
  },
  structures(S) {
    for (const C of S.comps) { S.fill(C, "wood", "T1", 0); const bot = Math.max(C.y0, -140);
      // rows of leaves from the bottom up, each row over the feet of the one above it
      for (let y = C.y1 + 4, j = 0; y > bot - 10; y -= 21, j++) for (let x = C.x0 - 10 + (j % 2) * 14; x < C.x1 + 12; x += 28) { const jx = Math.sin(x * 3.1 + y * 1.7), t = jx * 0.34, L = 40 + jx * 6, tip = [x + Math.sin(t) * L, y - Math.cos(t) * L]; if (!S.inside(C, x, y - 5) || !S.inside(C, tip[0], tip[1] - 2) || !S.inside(C, x - 11, y - 17) || !S.inside(C, x + 11, y - 17)) continue; const k = (j * 2 + Math.floor(x / 88) + Math.floor(y / 60)) % 3; leaf(S, [x, y], [Math.sin(t), -Math.cos(t)], L, 14.5, ["l1", "l2", "l3"][k], ["l1d", "l2d", "l3d"][k], "T1", 0.2 + j * 0.02, { g: this.lv[j % 3] }); }
      // a platform one block thick: leaves lying along it, tips to both sides
      for (const q of C.rects) if (q[3] - q[1] < 45 && q[2] - q[0] > 40 && q[3] > -100 && !C.has(Math.floor(q[0] / 30), Math.round(q[3] / 30)) && !C.has(Math.floor(q[0] / 30), Math.round(q[1] / 30) - 1)) for (let x = q[0] + 12, k = 0; x < q[2] - 34; x += 13, k++) leaf(S, [x, (q[1] + q[3]) / 2 + (k % 2 ? 3 : -3)], [0.94, k % 2 ? 0.2 : -0.2], 27, 9.5, ["l1", "l2", "l3"][k % 3], ["l1d", "l2d", "l3d"][k % 3], "T1", 0.2 + (k % 8) * 0.03, { g: this.lv[k % 3] }); }
    S.lines([[1.7, 3.4, "rim", "T1", 2.9], [5.4, 4.2, "wood", "T1", 2.8]]);
    this.lv.forEach((g, i) => S.osc(g, i === 1 ? -3 : 3, 1, S.period * 2, i * 0.3));
    for (const e of S.edges) { const x0 = Math.min(e.a[0], e.b[0]), x1 = Math.max(e.a[0], e.b[0]), y = e.a[1], clear = x => !S.spikes.some(s => Math.abs(s.base[0] - x) < 24 && Math.abs(s.base[1] - y) < 20) && !S.saws.some(s => Math.hypot(s.x - x, s.y - y) < 60);
      if (e.side === "top") for (let x = x0 + 5; x < x1 - 5; x += 5 + S.R() * 6) { if (!clear(x)) continue; const h = 6 + S.R() * 9, d = (S.R() - 0.5) * 7; S.poly([[x - 1.8, y - 1], [x + 1.8, y - 1], [x + d, y + h]], S.R() < 0.5 ? "g1" : "g2", "B1", 1 + S.R(), { g: this.gr }); }
      if (e.side === "bottom" && y > 0) for (let x = x0 + 14 + S.R() * 24; x < x1 - 10; x += 34 + S.R() * 60) { if (!clear(x)) continue; const n = 2 + (S.R() * 3 | 0), p = S.R() < 0.5 ? 0 : 1; for (let k = 0; k < n; k++) { const Y = y - k * 11; S.bar(x, Y + 1, x, Y - 11, 1.8, "g2", "B1", 1, { g: this.sw[Math.min(3, k)][p] }); leaf(S, [x, Y - 6], [k % 2 ? 0.9 : -0.9, -0.45], 9, 2.6, "g1", "g2", "B1", 1.2, { g: this.sw[Math.min(3, k)][p] }); } if (S.R() < 0.5) { const Y = y - n * 11, g = this.sw[Math.min(3, n)][p]; for (let k = 0; k < 3; k++) leaf(S, [x, Y + 2], [(k - 1) * 0.7, -0.8], 8, 2.8, "fl", "fl2", "B1", 1.4, { g }); } } }
    S.near(this.gr, { len: 60, push: 9, x: true });
    this.sw.forEach((q, k) => q.forEach((g, p) => S.osc(g, (p ? -1 : 1) * (k * 2.2 + 0.4), 0, S.period * 2, p * 0.5)));
  },
  walls(S) { for (const c of S.curves) { S.wallFill(c, "wood", "T1", -1); S.strip(c, 0, 3.4, "rim", "T1", 2.9); S.strip(c, 3.4, 7.4, "wood", "T1", 2.8); for (let row = 3; row >= 0; row--) for (let i = 0; i < c.pts.length; i++) { if ((i + row) % 2) continue; const d = 6 + row * 17, k = (i + row) % 3, p = [c.pts[i][0] - c.n[i][0] * d, c.pts[i][1] - c.n[i][1] * d]; leaf(S, p, [-c.n[i][0] + 0.2, -c.n[i][1]], 31, 11, ["l1", "l2", "l3"][k], ["l1d", "l2d", "l3d"][k], "T1", 0.2 + (3 - row) * 0.1, { g: this.lv[row % 3] }); } } },
  spikes(S) {   // a hooked thorn, bent to one side near the tip, its spine lit
    for (const s of S.spikes) { const L = S.at(s.base, s.u, s.v), w = s.w / 2, h = s.h, d = Math.sin(s.x * 0.9) > 0 ? 1 : -1; S.poly([L(-w - 0.5, 0), L(w + 0.5, 0), L(w * 0.62, h * 0.5), L(d * 2, h + 2), L(-w * 0.62, h * 0.5)], "hzRim", "T2", 0);
      S.poly([L(-w + 3, 1), L(w - 3, 1), L(w * 0.52 - 1.5, h * 0.46), L(d * 2, h - 5), L(-w * 0.52 + 1.5, h * 0.46)], "hz", "T2", 1); S.poly([L(-d * 8, 1), L(-d * 2, 1), L(d * 1.4, h - 8), L(-d * 4.4, h * 0.46)], "hz2", "T2", 2); S.poly([L(d * 1, 1), L(d * 4.4, 1), L(d * 1.6, h * 0.6)], "hzCore", "T2", 3); }
  },
  saws(S) {   // a flower with thorns for petals, a dark heart turning the other way, a red eye
    for (const s of S.saws) { const r = s.r * 1.45, P = (q, a) => [s.x + Math.cos(a) * q, s.y + Math.sin(a) * q]; S.wheel(s.x, s.y, 130, () => { for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; S.poly([P(r * 0.3, a - 0.6), P(r * 0.66, a - 0.3), P(r, a + 0.12), P(r * 0.5, a + 0.45)], "hzRim", "T2", 0); S.poly([P(r * 0.3, a - 0.5), P(r * 0.6, a - 0.22), P(r * 0.84, a + 0.08), P(r * 0.42, a + 0.3)], k % 2 ? "hz2" : "hz", "T2", 0.3); } S.disk(s.x, s.y, r * 0.4, "hz", "T2", 0.5); S.disk(s.x, s.y, r * 0.24, "hzCore", "T2", 0.6); S.disk(s.x - r * 0.05, s.y + r * 0.05, r * 0.09, "hzRim", "T2", 0.7); }); }
  },
  react(S) { for (const l of S.lands) S.throw(l, dir => { for (let k = 0; k < 3; k++) leaf(S, [l.x + dir * (6 + k * 7), l.y + l.side * (3 + k * 3)], [dir * 0.8, l.side * (0.3 + k * 0.3)], 9 - k, 2.4, k % 2 ? "fl2" : "g1", k % 2 ? "fl" : "g2", "T3", 1); }, { dx: 26, dy: 20, secs: 0.6 }); },
};
