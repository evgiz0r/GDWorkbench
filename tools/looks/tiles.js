// tools/looks/tiles.js -- TILES: every block is one square tile cut along its diagonal in two colours. As the player comes by, the tiles
// turn a quarter, one diagonal row after another, so the pattern in the wall is always being laid again round the player.
"use strict";
module.exports = {
  name: "tiles", about: "two-colour tiles that turn a quarter row by row as the player comes by, so the wall's pattern keeps changing; flat poster shapes behind",
  arrive: "t2",
  palettes: [
    m => ({ bg: [24, 40, 72], sky: [24, 40, 72], s1: [32, 54, 92], s2: [40, 68, 110], s3: [48, 84, 128], sun: [238, 118, 84], t1: [20, 30, 54], t2: [244, 196, 92], t3: [230, 92, 74], t4: [90, 178, 170], t5: [240, 232, 212], rim: [250, 240, 220], rimD: [14, 22, 42], hz: [8, 10, 22], hz2: [52, 44, 72], hzRim: [255, 255, 250], hzCore: [255, 74, 66] }),
    m => ({ bg: [58, 22, 44], sky: [58, 22, 44], s1: [78, 28, 54], s2: [100, 36, 62], s3: [124, 46, 68], sun: [250, 178, 88], t1: [40, 16, 36], t2: [250, 126, 86], t3: [70, 140, 160], t4: [250, 200, 120], t5: [252, 232, 214], rim: [255, 236, 214], rimD: [32, 12, 28], hz: [14, 6, 16], hz2: [62, 34, 62], hzRim: [255, 254, 248], hzCore: [64, 214, 208] }),
  ],
  sky(S) {
    S.layer(1, "B5", (a, b) => { S.box(a, -260, b, 900, "sky", "B5", 0); const x = a + (b - a) * 0.64; S.disk(x, 210, 112, "sun", "B5", 1); for (let k = 0; k < 5; k++) S.box(x - 120, 190 - k * 24, x + 120, 190 - k * 24 + 4 + k * 3, "sky", "B5", 1.1); });
    const zig = (par, z, zo, c, y, w, h) => S.layer(par, z, (a, b) => { for (let x = Math.floor(a / w) * w; x < b; x += w) { const H = h * (0.6 + ((Math.sin(x) + 1) / 2) * 0.6); S.poly([[x, y], [x + w, y], [x + w / 2, y + H]], c, z, zo); S.poly([[x + w / 2, y], [x + w, y], [x + w / 2, y + H]], "s1", z, zo + 0.1); } S.box(a, -300, b, y, c, z, zo); });
    zig(0.86, "B5", 4, "s2", 40, 300, 330); zig(0.68, "B4", 1, "s3", -40, 220, 190);
  },
  structures(S) {
    const bands = new Map(), band = d => { if (!bands.has(d)) bands.set(d, S.group()); return bands.get(d); }, cols = ["t2", "t3", "t4", "t5"], done = new Set();
    // the picture: big chevrons and diamonds, one motif over 6 x 6 tiles
    const rotOf = (c, r) => { const a = ((c % 6) + 6) % 6, b = ((r % 6) + 6) % 6; return (a < 3 ? (b < 3 ? 90 : 180) : (b < 3 ? 0 : 270)); }, colOf = (c, r) => { const a = Math.floor(c / 6), b = Math.floor(r / 6), q = ((c % 6) + 6) % 6, s = ((r % 6) + 6) % 6, ring = Math.max(Math.abs(q - 2.5), Math.abs(s - 2.5)) | 0; return cols[(((a * 2 + b * 3 + ring) % 4) + 4) % 4]; };
    for (const C of S.comps) { S.fill(C, "t1", "T1", 0); for (const [c, r] of C.cells) { if (r < -6) continue; const x = c * 30 + 15, y = r * 30 + 15, g = band(c + (r >> 0)); done.add(c + "," + r); S.t([S.K.obj(693, x, y, { ch: S.ch(colOf(c, r)), z: 5, zo: 0.4, s: [[1, 0], [-1, 0], [0, 1], [0, -1]].every(q => C.full(c + q[0], r + q[1])) ? 0.92 : 0.7, rot: rotOf(c, r), groups: [g] })]); }
      for (const t of C.tris) { const m = [(t[0][0] + t[1][0] + t[2][0]) / 3, (t[0][1] + t[1][1] + t[2][1]) / 3]; S.poly(t.map(p => [m[0] + (p[0] - m[0]) * 0.72, m[1] + (p[1] - m[1]) * 0.72]), colOf(Math.floor(m[0] / 30), Math.floor(m[1] / 30)), "T1", 0.4); } }
    S.lines([[2, 4, "rim", "T1", 2.9], [5.4, 3.2, "rimD", "T1", 2.8]]);
    // each diagonal row turns three times: ahead of the player, level with them, behind them
    for (const [d, g] of bands) for (const [k, off] of [[0, -250], [1, -60], [2, 110]]) { const x = d * 30 + 15 - 90 + off; if (x > S.x0 - 300 && x < S.x1 + 200) S.t(S.T.rotate(Math.max(0, x + k), g, 90, 0.42, { ease: 13 })); }
  },
  walls(S) { for (const c of S.curves) { S.wallFill(c, "t1", "T1", -1); S.strip(c, 0, 4, "rim", "T1", 2.9); S.strip(c, 4, 7, "rimD", "T1", 2.8); for (let row = 0; row < 3; row++) for (let i = 0; i < c.pts.length - 2; i += 2) { const d0 = 10 + row * 22, d1 = d0 + 20, P = (k, d) => [c.pts[k][0] - c.n[k][0] * d, c.pts[k][1] - c.n[k][1] * d], q = [P(i, d0), P(i + 2, d0), P(i + 2, d1), P(i, d1)], v = ((i >> 1) + row) % 2; S.poly(v ? [q[0], q[1], q[2]] : [q[0], q[1], q[3]], ["t2", "t3", "t4", "t5"][((i >> 3) + row) % 4], "T1", 0.4); } } },
  spikes(S) {   // a poster triangle: black, white border, one red band
    for (const s of S.spikes) { const L = S.at(s.base, s.u, s.v), w = s.w / 2, h = s.h, k = q => (w - 3.6) * (1 - q); S.poly([L(-w - 0.5, 0), L(w + 0.5, 0), L(0, h + 2.4)], "hzRim", "T2", 0); S.poly([L(-w + 3.6, 1), L(w - 3.6, 1), L(0, h - 5)], "hz", "T2", 1); S.poly([L(-k(0.18), 5.5), L(k(0.18), 5.5), L(k(0.42), 11.5 * s.s), L(-k(0.42), 11.5 * s.s)], "hzCore", "T2", 2); }
  },
  saws(S) { for (const s of S.saws) S.wheel(s.x, s.y, 200, () => { const r = s.r * 1.42, P = (q, a) => [s.x + Math.cos(a) * q, s.y + Math.sin(a) * q]; for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3; S.poly([P(0, a), P(r, a), P(r * 0.66, a + Math.PI / 3)], "hzRim", "T2", 0); S.poly([P(0, a), P(r * 0.82, a + 0.07), P(r * 0.56, a + 0.98)], k % 2 ? "hzCore" : "hz", "T2", 0.3); } S.disk(s.x, s.y, r * 0.24, "hzRim", "T2", 0.5); S.disk(s.x, s.y, r * 0.12, "hz", "T2", 0.6); }); },
  react(S) { for (const l of S.lands) S.throw(l, dir => { for (let k = 0; k < 3; k++) { const x = l.x + dir * (8 + k * 7), y = l.y + l.side * (4 + k * 2), w = 3.4 - k * 0.6; S.poly([[x - w, y - w], [x + w, y - w], [x + w * dir, y + w]], ["t2", "t3", "t4"][k], "T3", 1); } }, { dx: 24, dy: 16, secs: 0.45 }); },
};
