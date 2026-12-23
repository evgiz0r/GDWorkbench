// tools/looks/tanks.js -- TANKS: every structure is a glass tank on a steel frame, filled to a line. The water rolls, jumps when the
// player lands on it, small fish turn away and bubbles go up as the player comes past. Behind: a dim hall of taller tanks.
"use strict";
const surf = (S, x0, x1, yb, y, amp, len, c, z, zo, a, ph = 0) => { const n = Math.max(2, Math.round((x1 - x0) / (len / 5))), f = x => y + Math.sin((x / len + ph) * Math.PI * 2) * amp; for (let i = 0; i < n; i++) { const xa = x0 + (x1 - x0) * i / n, xb = x0 + (x1 - x0) * (i + 1) / n, ya = f(xa), yc = f(xb), lo = Math.min(ya, yc); S.poly(ya > yc ? [[xa, lo - 0.4], [xb + 0.3, lo - 0.4], [xa, ya]] : [[xa - 0.3, lo - 0.4], [xb, lo - 0.4], [xb, yc]], c, z, zo, a); S.box(xa - 0.3, y - amp - 1, xb + 0.3, lo, c, z, zo, a); } S.box(x0, yb, x1, y - amp, c, z, zo, a); };
module.exports = {
  name: "tanks", about: "glass tanks full of rolling water that jumps when the player lands, fish and bubbles, harpoon spikes, propeller saws, a dim hall of tall tanks",
  arrive: "bub",
  palettes: [
    m => ({ bg: [10, 22, 38], sky: [10, 22, 40], sky2: [18, 52, 78], sky3: [38, 110, 130], far: [18, 44, 66], farW: [22, 74, 96], farL: [34, 96, 118], near: [12, 28, 46],
      frame: [34, 48, 66], frameL: [82, 106, 126], frameD: [20, 30, 44], rim: [196, 234, 240], air: [16, 34, 54], w1: [24, 112, 140], w2: [34, 150, 172], w3: [92, 214, 210], deep: [14, 62, 96], f1: [255, 150, 74], f2: [255, 214, 120], f3: [255, 98, 110], bub: [186, 244, 240], weed: [28, 130, 110],
      hz: [8, 10, 20], hz2: [44, 54, 78], hzRim: [255, 252, 244], hzCore: [255, 84, 74] }),
    m => ({ bg: [28, 14, 36], sky: [30, 14, 40], sky2: [74, 28, 78], sky3: [166, 62, 104], far: [54, 26, 64], farW: [102, 36, 86], farL: [142, 56, 104], near: [30, 16, 40],
      frame: [52, 36, 62], frameL: [120, 90, 128], frameD: [32, 22, 42], rim: [250, 214, 232], air: [40, 20, 50], w1: [156, 44, 96], w2: [206, 70, 104], w3: [255, 156, 140], deep: [92, 24, 74], f1: [255, 226, 140], f2: [255, 250, 216], f3: [120, 224, 214], bub: [255, 218, 214], weed: [110, 40, 120],
      hz: [12, 6, 18], hz2: [58, 40, 74], hzRim: [255, 250, 246], hzCore: [70, 226, 206] }),
  ],
  begin(S) { this.wv = [S.group(), S.group()]; },
  sky(S) {
    S.layer(1, "B5", (a, b) => { S.box(a, -260, b, 900, "sky", "B5", 0); S.grad(a, -120, b, 480, "bottom", "sky2", "B5", 1); S.grad(a, -120, b, 120, "bottom", "sky3", "B5", 2); });
    const hall = (par, z, zo, W, step, H) => S.layer(par, z, (a, b) => { for (let x = a; x < b; x += step * (0.8 + S.R() * 0.5)) { const w = W * (0.7 + S.R() * 0.6), h = H * (0.7 + S.R() * 0.6), lv = h * (0.35 + S.R() * 0.45); S.box(x - 7, -260, x + w + 7, h + 12, "far", z, zo); S.box(x, -260, x + w, h, "near", z, zo + 0.1); S.box(x, -260, x + w, lv, "farW", z, zo + 0.2); S.box(x, lv - 4, x + w, lv, "farL", z, zo + 0.3); S.box(x + w * 0.16, -260, x + w * 0.24, h - 12, "far", z, zo + 0.4); S.box(x + w * 0.4, h + 12, x + w * 0.52, 760, "far", z, zo); S.box(x - 12, h + 2, x + w + 12, h + 14, "far", z, zo + 0.5); } });
    hall(0.87, "B5", 5, 90, 190, 230); hall(0.68, "B4", 2, 130, 330, 150);
  },
  begin2(S) { return S.chase({ w: 18, n: 6, secs: S.period * 2, wide: 1.7 }); },
  structures(S) { const flow = this.flow = this.begin2(S);
    const land = S.lands.map(l => ({ l, C: l.edge.comp })), fish = [];
    for (const C of S.comps) { S.fill(C, "frame", "T1", 0); const inTank = [];
      for (const p of S.panels(C, { minW: 2, minH: 2, maxW: 14, maxH: 7, inset: 11 })) { inTank.push(p); const w = p.x1 - p.x0, h = p.y1 - p.y0, lv = Math.max(p.y0 + h * 0.6, p.y1 - 30 - S.R() * 10), am = Math.min(5, h * 0.09), g = S.group(); S.box(p.x0 - 3, p.y0 - 3, p.x1 + 3, p.y1 + 3, "air", "T1", 0.2);
        surf(S, p.x0 - 1, p.x1 + 1, lv - am * 2 - 2, lv + 4, am, 78, "w1", "T1", 0.3, { g: [this.wv[0], g] }); surf(S, p.x0 - 1, p.x1 + 1, p.y0 - 8, lv, am, 62, "w2", "T1", 0.4, { g: [this.wv[1], g] }, 0.4); S.grad(p.x0, p.y0 - 3, p.x1, lv - am - 1, "bottom", "deep", "T1", 0.5);
        for (let x = p.x0 + 12; x < p.x1 - 20; x += 40 + S.R() * 50) { const L = 14 + S.R() * 22; if (L < p.x1 - x - 14) S.box(x, lv - am - 5, x + L, lv - am - 3.4, "w3", "T1", 0.6, { g: [this.wv[0], g] }); }
        for (let x = p.x0 + 14 + S.R() * 20; x < p.x1 - 12; x += 46 + S.R() * 50) for (let k = 0; k < 3; k++) { const H = (lv - p.y0) * (0.35 + S.R() * 0.4), t = (k - 1) * 0.24; S.poly([[x + k * 5 - 2.4, p.y0 - 2], [x + k * 5 + 2.4, p.y0 - 2], [x + k * 5 + t * H * 0.6 + 2, p.y0 + H * 0.6], [x + k * 5 + t * H, p.y0 + H]], "weed", "T1", 0.45, { g: this.wv[k % 2] }); }
        // a fish or two: it darts on ahead when the player comes, so it always swims the way it looks
        for (let k = 0; k < Math.min(3, w / 90); k++) { const s = 6 + S.R() * 4, x = p.x0 + 16 + (w * 0.45) * S.R(), y = p.y0 + 8 + (lv - am * 2 - p.y0 - 18) * S.R(), go = p.x1 - x - s * 2.6 - 6; if (go < 24 || lv - p.y0 < 26) continue; const f = S.group(), c = ["f1", "f3", "f1"][k]; S.in(() => { S.poly([[x - s * 1.1, y], [x - s * 0.2, y + s * 0.62], [x + s * 1.2, y + s * 0.1], [x + s * 1.2, y - s * 0.1], [x - s * 0.2, y - s * 0.62]], c, "T1", 0.7); S.poly([[x - s * 0.9, y], [x - s * 1.9, y + s * 0.7], [x - s * 1.6, y], [x - s * 1.9, y - s * 0.7]].slice(0, 3), c, "T1", 0.7); S.poly([[x - s * 0.9, y], [x - s * 1.6, y], [x - s * 1.9, y - s * 0.7]], c, "T1", 0.7); S.box(x - s * 0.25, y - s * 0.5, x + s * 0.1, y + s * 0.5, "f2", "T1", 0.75); S.disk(x + s * 0.7, y + s * 0.14, s * 0.15, "hz", "T1", 0.8); }, f); fish.push([f, x, go]); }
        // bubbles let go as the player passes
        for (let x = p.x0 + 20 + S.R() * 40; x < p.x1 - 10; x += 60 + S.R() * 60) { const b = S.group(), y = p.y0 + 5; S.in(() => { for (let k = 0; k < 4; k++) S.disk(x + (S.R() - 0.5) * 12, y + k * 6, 1.4 + S.R() * 2, "bub", "T1", 0.7); }, b); const H = lv - am - y - 22; if (H < 12) continue; S.t(S.T.alpha(-2, b, 0, 0)); const X = Math.max(0, x - 200 + S.R() * 120); S.t(S.T.alpha(X, b, 1, 0.1)); S.t(S.T.move(X, b, 0, H, 0.5 + H / 90, 15)); S.t(S.T.alpha(S.xOfT(S.tOfX(X) + 0.35 + H / 90), b, 0, 0.2)); }
        // a landing on this tank: the whole surface drops and swings back
        for (const { l, C: D } of land) if (D === C && l.x > p.x0 - 40 && l.x < p.x1 + 40) { const x = S.xOfT(l.t), d = Math.min(7, h * 0.12); S.t([S.T.move(x, g, 0, d, 0.14, 15), S.T.move(S.xOfT(l.t + 0.15), g, 0, -d * 1.6, 0.22, 13), S.T.move(S.xOfT(l.t + 0.38), g, 0, d * 0.6, 0.3, 13)]); }
        // glass: a light edge, two reflections; steel posts with bolts
        S.frame(p, 11, 0, "frame", "T1", 1.4); S.box(p.x0, p.y1 - 2.2, p.x1, p.y1, "rim", "T1", 1.3); S.box(p.x0, p.y0, p.x0 + 2.2, p.y1, "frameL", "T1", 1.3); S.box(p.x1 - 2.2, p.y0, p.x1, p.y1, "frameD", "T1", 1.3); if (w > 60 && h > 40) { S.poly([[p.x0 + 16, p.y1 - 4], [p.x0 + 24, p.y1 - 4], [p.x0 + 12, p.y1 - 30], [p.x0 + 8, p.y1 - 30]], "rim", "T1", 1.25); } }
      for (const q of C.rects) if (Math.min(q[2] - q[0], q[3] - q[1]) < 45 && q[2] - q[0] > 50 && q[3] > -150 && !inTank.some(p => q[0] < p.x1 && q[2] > p.x0 && q[1] < p.y1 && q[3] > p.y0)) { const y = (q[1] + q[3]) / 2; S.box(q[0] + 8, y - 5, q[2] - 8, y + 5, "deep", "T1", 0.3); S.box(q[0] + 8, y - 5, q[2] - 8, y + 1.5, "w2", "T1", 0.4); for (let x = q[0] + 10; x < q[2] - 24; x += 18) S.box(x, y - 4, x + 14, y + 0.5, "w3", "T1", 0.45, { g: flow(x) }); for (let x = q[0] + 30; x < q[2] - 20; x += 60) S.box(x - 3, y - 7, x + 3, y + 7, "frameL", "T1", 0.6); } }
    S.lines([[1.8, 3.6, "rim", "T1", 2.9], [6, 4.8, "frameD", "T1", 2.7]]);
    // lamps in the frame, all the way round every tank, lit in turn
    for (const e of S.edges) if (e.len > 26) { const N = Math.max(1, Math.round((e.len - 24) / 19)), k = e.n; for (let i = 0; i <= N; i++) { const d = 12 + (e.len - 24) * i / N, x = e.a[0] + e.u[0] * d - k[0] * 6.2, y = e.a[1] + e.u[1] * d - k[1] * 6.2; if (y < -130) continue; const b = (l, c, zo, o) => S.bar(x - e.u[0] * l, y - e.u[1] * l, x + e.u[0] * l, y + e.u[1] * l, 3.6, c, "T1", zo, o); b(4.5, "w1", 2.75); b(4.5, "w3", 2.76, { g: flow(x + y) }); } }
    this.wv.forEach((g, i) => S.osc(g, i ? -9 : 9, 0, S.period * 2, i * 0.5)); void fish; for (const [f, x, go] of fish) { S.t(S.T.move(Math.max(0, x - 110), f, go, 0, 0.9 + go / 160, 15)); }
  },
  walls(S) { for (const c of S.curves) { S.wallFill(c, "frame", "T1", -1); S.strip(c, 0, 3.8, "rim", "T1", 2.9); S.strip(c, 3.8, 9, "frameD", "T1", 2.7); S.strip(c, 20, 52, "w1", "T1", 0.3); S.strip(c, 34, 52, "deep", "T1", 0.35); S.strip(c, 20, 22.4, "frameL", "T1", 1.3); S.strip(c, 50, 53, "frameL", "T1", 1.3);
    for (let i = 3; i < c.pts.length - 3; i += 7) { const at = d => [c.pts[i][0] - c.n[i][0] * d, c.pts[i][1] - c.n[i][1] * d]; S.bar(...at(18), ...at(54), 6, "frameL", "T1", 1.4); } const P = (k, d) => [c.pts[k][0] - c.n[k][0] * d, c.pts[k][1] - c.n[k][1] * d];
    // the water runs: foam and lighter water in stripes, and a second, thinner pipe behind that runs the other way about
    S.strip(c, 66, 88, "deep", "T1", 0.3); S.strip(c, 66, 68, "frameL", "T1", 1.3); S.strip(c, 87, 89, "frameL", "T1", 1.3);
    for (let i = 0; i < c.pts.length - 1; i++) { const x = c.pts[i][0]; if (c.fits(i, 46)) { S.bar(...P(i, 36), ...P(i + 1, 36), 24, "w2", "T1", 0.4, { g: this.flow(x) }); S.bar(...P(i, 26 + (i % 3) * 7), ...P(i + 1, 26 + (i % 3) * 7), 3.4, "w3", "T1", 0.5, { g: this.flow(x + 24) }); } if (c.fits(i, 86)) { S.bar(...P(i, 77), ...P(i + 1, 77), 12, "w1", "T1", 0.4, { g: this.flow(x + 60) }); if (i % 6 === 3) S.bar(...P(i, 64), ...P(i, 91), 5, "frameL", "T1", 1.4); } } } },
  spikes(S) {   // a harpoon: a long head with two barbs, a bright core
    for (const s of S.spikes) { const L = S.at(s.base, s.u, s.v), w = s.w / 2, h = s.h; S.poly([L(-w - 0.5, 0), L(w + 0.5, 0), L(w * 0.42, h * 0.46), L(0, h + 2.4), L(-w * 0.42, h * 0.46)], "hzRim", "T2", 0); S.poly([L(-w * 0.5, h * 0.4), L(w * 0.5, h * 0.4), L(0, h + 2.4)], "hzRim", "T2", 0);
      S.poly([L(-w + 3.6, 1), L(w - 3.6, 1), L(w * 0.3, h * 0.42), L(-w * 0.3, h * 0.42)], "hz", "T2", 1); S.poly([L(-w * 0.32, h * 0.44), L(w * 0.32, h * 0.44), L(0, h - 4.6)], "hz", "T2", 1); S.poly([L(-w + 3.6, 1), L(0, 1), L(0, h * 0.42), L(-w * 0.3, h * 0.42)], "hz2", "T2", 2); S.poly([L(-2, 1), L(2, 1), L(0, h * 0.62)], "hzCore", "T2", 3); }
  },
  saws(S) {   // a ship's screw in a cutting ring: three broad twisted blades, dark, their edge lit
    for (const s of S.saws) S.wheel(s.x, s.y, 300, () => { const r = s.r * 1.42, P = (q, a) => [s.x + Math.cos(a) * q, s.y + Math.sin(a) * q]; for (let k = 0; k < 9; k++) { const a = k * Math.PI / 4.5; S.poly([P(r * 0.66, a - 0.34), P(r, a + 0.2), P(r * 0.66, a + 0.36)], "hzRim", "T2", 0); } S.disk(s.x, s.y, r * 0.8, "hzRim", "T2", 0.1); S.disk(s.x, s.y, r * 0.7, "hz", "T2", 0.2);
      for (let k = 0; k < 3; k++) { const a = k * 2 * Math.PI / 3; S.poly([P(r * 0.1, a), P(r * 0.46, a - 0.5), P(r * 0.64, a - 0.1), P(r * 0.64, a + 0.55), P(r * 0.4, a + 0.8)], "hz2", "T2", 0.3); S.poly([P(r * 0.64, a - 0.1), P(r * 0.64, a + 0.55), P(r * 0.5, a + 0.3)], "hzCore", "T2", 0.4); } S.disk(s.x, s.y, r * 0.2, "hzRim", "T2", 0.5); S.disk(s.x, s.y, r * 0.1, "hz", "T2", 0.6); });
  },
  react(S) { for (const l of S.lands) S.throw(l, dir => { for (let k = 0; k < 4; k++) S.disk(l.x + dir * (5 + k * 6), l.y + l.side * (3 + (k % 2) * 4), 2.6 - k * 0.45, k % 2 ? "w3" : "bub", "T3", 1); }, { dx: 20, dy: 17, secs: 0.42 }); },
};
