// tools/looks/city.js -- NIGHT CITY: every structure is a building seen from the front. Its windows switch on as the player runs past, floor
// by floor; roofs carry tanks, dishes and railings. Behind, the rest of the town at dusk, a train on its bridge.
"use strict";
module.exports = {
  name: "city", about: "structures as buildings whose windows switch on as the player comes past, rooftop tanks and railings, traffic-cone-sharp spikes, a dusk skyline with a train",
  arrive: "on3",
  palettes: [
    m => ({ bg: [26, 24, 60], sky: [24, 24, 62], sky2: [92, 48, 110], sky3: [255, 128, 110], sun: [255, 196, 140], far: [62, 40, 92], far2: [42, 32, 76], farW: [150, 86, 122], near: [28, 24, 58], train: [255, 200, 120],
      wall: [22, 24, 48], wall2: [30, 33, 62], wall3: [40, 44, 78], ledge: [88, 92, 140], rim: [214, 222, 255], off: [14, 16, 34], on: [255, 206, 112], on2: [255, 158, 96], on3: [120, 214, 255], cur: [196, 120, 70], roof: [36, 38, 70],
      hz: [8, 8, 20], hz2: [54, 50, 84], hzRim: [255, 255, 255], hzCore: [255, 66, 92] }),
    m => ({ bg: [6, 28, 42], sky: [6, 26, 42], sky2: [16, 76, 92], sky3: [94, 196, 170], sun: [214, 255, 226], far: [16, 58, 74], far2: [10, 44, 60], farW: [50, 128, 128], near: [6, 30, 46], train: [255, 236, 170],
      wall: [12, 28, 42], wall2: [18, 40, 56], wall3: [26, 54, 72], ledge: [70, 122, 136], rim: [206, 255, 240], off: [6, 16, 28], on: [120, 255, 214], on2: [255, 236, 150], on3: [255, 128, 150], cur: [40, 150, 140], roof: [16, 40, 56],
      hz: [4, 10, 18], hz2: [36, 60, 80], hzRim: [255, 255, 255], hzCore: [255, 92, 84] }),
  ],
  sky(S) {
    S.layer(1, "B5", (a, b) => { S.box(a, -260, b, 900, "sky", "B5", 0); S.grad(a, -60, b, 480, "bottom", "sky2", "B5", 1); S.grad(a, -60, b, 230, "bottom", "sky3", "B5", 2); S.disk(a + (b - a) * 0.6, 120, 74, "sun", "B5", 3); });
    const town = (par, z, zo, c, base, H, W, win) => S.layer(par, z, (a, b) => { for (let x = a; x < b;) { const w = W * (0.6 + S.R() * 0.9), h = base + H * (0.25 + S.R() * S.R() * 1.1); S.box(x, -300, x + w + 1, h, c, z, zo); if (S.R() < 0.4) S.box(x + w * 0.3, h, x + w * 0.7, h + 14, c, z, zo); if (S.R() < 0.25) S.box(x + w * 0.48, h, x + w * 0.52 + 1, h + 52, c, z, zo); if (win) for (let y = h - 18; y > h - 130; y -= 17) { const k = S.R(); if (k < 0.35) S.box(x + 8, y, x + 8 + (w - 16) * (0.3 + S.R() * 0.7), y + 4.6, "farW", z, zo + 0.1); } x += w + (S.R() < 0.2 ? 10 : 0); } });
    town(0.9, "B5", 5, "far", 60, 260, 70, true); town(0.74, "B4", 1, "far2", 20, 220, 96, true);
    // the elevated line and a train on it, faster than the town it runs through
    S.layer(0.6, "B3", (a, b) => { S.box(a, 66, b, 76, "near", "B3", 1); S.box(a, 84, b, 86.4, "near", "B3", 1); for (let x = Math.floor(a / 110) * 110; x < b; x += 110) { S.box(x, -300, x + 12, 70, "near", "B3", 1); S.poly([[x - 14, 66], [x + 26, 66], [x + 12, 44], [x, 44]], "near", "B3", 1); S.box(x + 40, 76, x + 42, 85, "near", "B3", 1); } });
    const g = S.group(), T0 = S.t0; S.layer(0.6, "B3", (a) => { S.in(() => { for (let c = 0; c < 5; c++) { const x = a - 700 - c * 122; S.box(x, 78, x + 116, 104, "near", "B3", 0.6); S.box(x + 6, 90, x + 110, 98, "train", "B3", 0.7); for (let k = 1; k < 6; k++) S.box(x + 6 + k * 17, 89, x + 10 + k * 17, 99, "near", "B3", 0.8); } }, g); }); for (let t = T0 + 1.5, k = 0; t < S.t1 - 3; t += 9, k++) { const x = S.xOfT(t); S.t(S.T.move(x, g, 2500, 0, 4.2, 0)); S.t(S.T.move(S.xOfT(t + 4.4), g, -2500, 0, 0, 0)); }
  },
  structures(S) {
    const bands = new Map(), key = (x, r) => Math.floor(x / 60) + "," + (((r % 3) + 3) % 3), band = (x, r) => { const k = key(x, r); if (!bands.has(k)) bands.set(k, [S.group(), Math.floor(x / 60), ((r % 3) + 3) % 3]); return bands.get(k)[0]; };
    for (const C of S.comps) { S.fill(C, "wall", "T1", 0); const style = Math.abs(Math.round(C.x0 / 30)) % 3;
      for (const [c, r] of C.cells) { if (r < -4) continue; const x = c * 30, y = r * 30, up = C.has(c, r + 1), dn = C.has(c, r - 1), l = C.has(c - 1, r), rt = C.has(c + 1, r), on = ["on", "on2", "on", "on3", "on"][Math.abs(c * 7 + r * 13) % 5];
        if ((c + (style === 1 ? 0 : r)) % 4 === 0) S.box(x, y, x + 30, y + 30, "wall2", "T1", 0.1);
        const inL = l ? 6 : 11, inR = rt ? 6 : 11, b = dn ? 7 : 10, t = up ? 5 : 10; S.box(x + inL - 1.6, y + b - 1.6, x + 30 - inR + 1.6, y + 30 - t + 1.6, "wall3", "T1", 0.2); S.box(x + inL, y + b, x + 30 - inR, y + 30 - t, "off", "T1", 0.3);
        const X0 = x + inL, X1 = x + 30 - inR, Y0 = y + b, Y1 = y + 30 - t, g = band(x + 15, r), v = Math.abs(c * 5 + r * 3) % 7; S.box(X0, Y0, X1, Y1, on, "T1", 0.4, { g });
        if (v === 1) S.box(X0, Y0 + (Y1 - Y0) * 0.55, X1, Y1, "cur", "T1", 0.5, { g }); else if (v === 3) { S.disk((X0 + X1) / 2, Y0 + 7, 2.6, "off", "T1", 0.5, { g }); S.box((X0 + X1) / 2 - 3.4, Y0, (X0 + X1) / 2 + 3.4, Y0 + 5, "off", "T1", 0.5, { g }); } else if (v === 5) for (let k = 1; k < 4; k++) S.box(X0, Y0 + (Y1 - Y0) * k / 4 - 0.7, X1, Y0 + (Y1 - Y0) * k / 4 + 0.7, "cur", "T1", 0.5, { g });
        S.box((X0 + X1) / 2 - 0.9, Y0, (X0 + X1) / 2 + 0.9, Y1, "wall3", "T1", 0.6); if (style !== 1) S.box(X0, y + 17, X1, y + 18.6, "wall3", "T1", 0.6); S.box(X0 - 3, Y0 - 3.4, X1 + 3, Y0 - 1.2, "ledge", "T1", 0.6); }
      for (const t of C.tris) { const c = [(t[0][0] + t[1][0] + t[2][0]) / 3, (t[0][1] + t[1][1] + t[2][1]) / 3], q = 0.5, g = band(c[0], 0); const P = t.map(p => [c[0] + (p[0] - c[0]) * q, c[1] + (p[1] - c[1]) * q]); S.poly(P, "off", "T1", 0.3); S.poly(P, "on", "T1", 0.4, { g }); } }
    S.lines([[2, 4, "rim", "T1", 2.9], [6.2, 4.6, "roof", "T1", 2.8]]);
    // on: floor after floor, a little before the player is level with them; they stay on
    for (const [g, k, r] of bands.values()) { const x = k * 60 - 190 + r * 46 + ((k * 37) % 5) * 9; S.t(S.T.alpha(-2, g, 0, 0)); S.t(S.T.alpha(Math.max(0, x), g, 1, 0.08)); }
    // roofs
    for (const e of S.edges) if (e.side === "top" && e.len > 100 && e.a[1] > 0) { const x0 = Math.min(e.a[0], e.b[0]), x1 = Math.max(e.a[0], e.b[0]), y = e.a[1], clear = (x, w) => !S.spikes.some(s => Math.abs(s.base[0] - x) < w && Math.abs(s.base[1] - y) < 30) && !S.saws.some(s => Math.hypot(s.x - x, s.y - y) < 80);
      for (let x = x0 + 26 + S.R() * 40; x < x1 - 40; x += 110 + S.R() * 130) { if (!clear(x, 50)) continue; const k = S.R() * 4 | 0; if (k === 0) { S.box(x - 9, y + 9, x + 9, y + 24, "far2", "B2", 1); S.poly([[x - 11, y + 24], [x + 11, y + 24], [x, y + 31]], "far2", "B2", 1); S.box(x - 8, y, x - 6, y + 10, "far2", "B2", 1); S.box(x + 6, y, x + 8, y + 10, "far2", "B2", 1); } else if (k === 1) { S.box(x - 1, y, x + 1, y + 26, "far2", "B2", 1); S.box(x - 7, y + 20, x + 7, y + 21.4, "far2", "B2", 1); S.box(x - 5, y + 15, x + 5, y + 16.4, "far2", "B2", 1); } else { for (let i = 0; i < 6; i++) S.box(x + i * 9, y, x + i * 9 + 1.6, y + 9, "far2", "B2", 1); S.box(x, y + 8, x + 47, y + 9.8, "far2", "B2", 1); } } }
  },
  walls(S) { for (const c of S.curves) { S.wallFill(c, "wall", "T1", -1); S.strip(c, 0, 4, "rim", "T1", 2.9); S.strip(c, 4, 9, "roof", "T1", 2.8); const P = (i, d) => [c.pts[i][0] - c.n[i][0] * d, c.pts[i][1] - c.n[i][1] * d]; for (let i = 0; i + 3 < c.pts.length; i += 3) for (const d of [15, 38, 61]) { const a = P(i, d), b = P(i + 3, d), e = P(i, d + 14), f = P(i + 3, d + 14), l = (p, q, k) => [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k], Q = [l(a, b, 0.2), l(a, b, 0.8), l(e, f, 0.8), l(e, f, 0.2)], g = S.group(); S.poly(Q, "off", "T1", 0.3); S.poly(Q, ["on", "on2", "on", "on3"][(i / 3 + d) % 4 | 0], "T1", 0.4, { g }); S.t(S.T.alpha(-2, g, 0, 0)); S.t(S.T.alpha(Math.max(0, c.pts[i][0] - 170 + (d % 7) * 14), g, 1, 0.08)); } } },
  spikes(S) {   // a roof spike: steel, with a warning band
    for (const s of S.spikes) { const L = S.at(s.base, s.u, s.v), w = s.w / 2, h = s.h, e = q => (w - 3.6) * (1 - q); S.poly([L(-w - 0.5, 0), L(w + 0.5, 0), L(0, h + 2.4)], "hzRim", "T2", 0); S.poly([L(-w + 3.6, 1), L(w - 3.6, 1), L(0, h - 5)], "hz", "T2", 1); S.poly([L(0, 1), L(w - 3.6, 1), L(0, h - 5)], "hz2", "T2", 2); S.poly([L(-e(0.42), h * 0.36), L(e(0.42), h * 0.36), L(e(0.64), h * 0.54), L(-e(0.64), h * 0.54)], "hzCore", "T2", 3); }
  },
  saws(S) {   // a cooling fan in a cutting ring
    for (const s of S.saws) S.wheel(s.x, s.y, 260, () => { const r = s.r * 1.38, P = (q, a) => [s.x + Math.cos(a) * q, s.y + Math.sin(a) * q]; S.cog(s.x, s.y, r, 12, "hzRim", "T2", 0); S.disk(s.x, s.y, r * 0.8, "hzRim", "T2", 0.1); S.disk(s.x, s.y, r * 0.7, "hz", "T2", 0.3); for (let k = 0; k < 5; k++) { const a = k * Math.PI * 0.4; S.poly([P(r * 0.12, a), P(r * 0.6, a - 0.3), P(r * 0.62, a + 0.34), P(r * 0.3, a + 0.6)], "hz2", "T2", 0.4); } S.disk(s.x, s.y, r * 0.24, "hzCore", "T2", 0.5); S.disk(s.x, s.y, r * 0.1, "hzRim", "T2", 0.6); });
  },
  react(S) { for (const l of S.lands) S.throw(l, dir => { for (let k = 0; k < 3; k++) S.box(l.x + dir * (6 + k * 8) - 2.6 + k * 0.6, l.y + l.side * (3 + k * 3) - 0.9, l.x + dir * (6 + k * 8) + 2.6 - k * 0.6, l.y + l.side * (3 + k * 3) + 0.9, "on", "T3", 1); }, { dx: 24, dy: 12, secs: 0.35 }); },
};
