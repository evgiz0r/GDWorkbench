// tools/looks/domino.js -- DOMINOES: structures are toy shelves with rows of dominoes standing on them. The player's passing tips them, one
// after another, all the way along. Behind, giant building blocks in a quiet play room.
"use strict";
module.exports = {
  name: "domino", about: "toy shelves whose dominoes fall one after another as the player runs past, pencil-tip spikes, giant building blocks behind",
  arrive: "d2", edge: "shelf",
  palettes: [
    m => ({ bg: [44, 40, 92], sky: [44, 40, 94], sky2: [104, 62, 122], sky3: [236, 126, 112], b1: [74, 58, 116], b1l: [90, 70, 132], b2: [54, 46, 98], b2l: [66, 56, 114], shelf: [250, 238, 214], in: [30, 28, 66], in2: [40, 37, 82], board: [214, 146, 96], board2: [168, 100, 70], d0: [255, 98, 92], d1: [255, 196, 84], d2: [84, 206, 188], d3: [120, 146, 255], pip: [255, 250, 236], hz: [14, 12, 30], hz2: [72, 68, 110], hzRim: [255, 255, 255], hzCore: [255, 84, 92] }),
    m => ({ bg: [16, 58, 64], sky: [16, 58, 66], sky2: [44, 110, 104], sky3: [214, 210, 140], b1: [30, 82, 86], b1l: [38, 98, 100], b2: [20, 66, 74], b2l: [28, 80, 86], shelf: [255, 240, 208], in: [12, 36, 46], in2: [18, 48, 58], board: [230, 180, 104], board2: [178, 124, 70], d0: [255, 118, 84], d1: [255, 214, 100], d2: [240, 240, 224], d3: [92, 186, 220], pip: [24, 50, 60], hz: [8, 18, 24], hz2: [56, 90, 98], hzRim: [255, 255, 255], hzCore: [255, 90, 84] }),
  ],
  sky(S) {
    S.layer(1, "B5", (a, b) => { S.box(a, -260, b, 900, "sky", "B5", 0); S.grad(a, -60, b, 440, "bottom", "sky2", "B5", 1); S.grad(a, -80, b, 160, "bottom", "sky3", "B5", 2); });
    const toys = (par, z, zo, c, cl, y0, s) => S.layer(par, z, (a, b) => { S.box(a, -300, b, y0, c, z, zo); for (let x = a; x < b; x += s * (1.9 + S.R() * 1.2)) { let y = y0; const N = 1 + (S.R() * 3 | 0); for (let k = 0; k < N; k++) { const kind = k === N - 1 ? 1 + (S.R() * 3 | 0) : 0, w = s * (1 - k * 0.12), X = x + (S.R() - 0.5) * s * 0.25; if (kind < 2) { S.box(X - w / 2, y, X + w / 2, y + s, c, z, zo + 0.1); S.box(X - w / 2 + s * 0.1, y + s * 0.1, X + w / 2 - s * 0.1, y + s * 0.9, cl, z, zo + 0.2); S.disk(X, y + s / 2, s * 0.24, c, z, zo + 0.3); } else if (kind === 2) { S.poly([[X - w / 2, y], [X + w / 2, y], [X, y + s * 0.9]], c, z, zo + 0.1); S.poly([[X - w * 0.3, y + s * 0.1], [X + w * 0.3, y + s * 0.1], [X, y + s * 0.64]], cl, z, zo + 0.2); } else { S.disk(X, y + s * 0.45, s * 0.45, c, z, zo + 0.1); S.disk(X, y + s * 0.45, s * 0.33, cl, z, zo + 0.2); } y += s; } } });
    toys(0.88, "B5", 5, "b1", "b1l", 60, 84); toys(0.7, "B4", 1, "b2", "b2l", -20, 116);
  },
  begin(S) { this.shy = [0, 1, 2, 3].map(() => S.group()); this.shy.forEach((g, i) => S.rock(g, 6.5, S.period / 2, i / 2)); this.rock = Array.from({ length: 6 }, () => S.group()); this.rock.forEach((g, i) => S.rock(g, 24, S.period, i / 3)); },
  structures(S) {
    const bands = new Map(), BW = 26, grp = x => { const k = Math.floor(x / BW); if (!bands.has(k)) bands.set(k, S.group()); return bands.get(k); };
    for (const C of S.comps) { S.fill(C, "board2", "T1", 0); const used = [];
      for (const p of S.panels(C, { minW: 1, minH: 1, maxW: 8, maxH: 2, inset: 8 })) { if (p.y1 < -120) continue; used.push(p); const w = p.x1 - p.x0, h = p.y1 - p.y0; S.box(p.x0, p.y0, p.x1, p.y1, "in", "T1", 0.2); S.box(p.x0, p.y0, p.x1, p.y0 + 2.6, "board", "T1", 0.3); for (let x = p.x0 + 13, k = 0; x < p.x1 - 3; x += 26, k++) S.box(x, p.y0 + 2.6, x + 6, p.y1, "in2", "T1", 0.25); S.box(p.x0, p.y1 - 3, p.x1, p.y1, "board2", "T1", 0.31);
        const H = Math.min(32, h - 6), t = H * 0.23, step = 13, lean = 27, N = Math.floor((w - 6 - H * 0.7) / step) + 1; for (let i = 0; i < N; i++) { const x = p.x0 + 5 + i * step, y = p.y0 + 2.6 + H / 2, g = grp(x), last = i === N - 1; void last; const c = "d" + (Math.floor(x / 52) % 4 + 4) % 4; S.box(x - t / 2, y - H / 2, x + t / 2, y + H / 2, c, "T1", 0.6, { g: [g, this.shy[i % 4]] }); S.box(x - t / 2 + 1.2, y - 0.7, x + t / 2 - 1.2, y + 0.7, "pip", "T1", 0.7, { g }); }
        void lean; } }
    // the fall: every domino of a band turns about its own middle and slides so that its foot stays on the shelf
    for (const [k, g] of bands) { const x = k * BW, a = 52, r = a * Math.PI / 180, H = 32, X = Math.max(0, x - 46), secs = 0.24; S.t([S.T.rotate(X, g, a, secs, { ease: 9 }), S.T.move(X, g, Math.sin(r) * H / 2 * 0.62, -(1 - Math.cos(r)) * H / 2 * 0.78, secs, 9)]); }
    S.lines([[2, 4, "shelf", "T1", 2.9], [6, 2.4, "board", "T1", 2.7]]);
  },
  walls(S) { for (const c of S.curves) { S.wallFill(c, "board2", "T1", -1); S.strip(c, 0, 4, "shelf", "T1", 2.9); S.strip(c, 4, 7, "board", "T1", 2.7); S.strip(c, 12, 40, "in", "T1", 0.2); const P = (i, d) => [c.pts[i][0] - c.n[i][0] * d, c.pts[i][1] - c.n[i][1] * d]; for (let i = 0; i < c.pts.length; i++) { const x = c.pts[i][0], g = S.group(), a = P(i, 14), b = P(i, 38); S.bar(...a, ...b, 6, "d" + (Math.floor(x / 52) % 4 + 4) % 4, "T1", 0.6, { g: [g, this.shy[i % 4]] }); S.disk(...P(i, 26), 1.5, "pip", "T1", 0.7); S.t(S.T.rotate(Math.max(0, x - 40), g, 38, 0.22, { ease: 9 })); } S.strip(c, 46, 50, "board", "T1", 0.2);
      // a deeper shelf of wooden tumblers that never stand still: each leans over a moment after the one before it
      S.strip(c, 58, 84, "in", "T1", 0.2); S.strip(c, 58, 60.6, "board2", "T1", 0.31); S.strip(c, 92, 96, "board", "T1", 0.2); for (let i = 1, k = 0; i < c.pts.length - 1; i += 1, k++) { if (!c.fits(i, 82)) continue; const [a, b, m] = [P(i, 63), P(i, 80), P(i, 82)], col = "d" + ((k >> 2) % 4), o = { g: this.rock[k % 6] }; S.bar(...a, ...b, 5, col, "T1", 0.6, o); S.disk(...m, 3.4, "pip", "T1", 0.65); } } },
  spikes(S) {   // a sharpened pencil: the cone of wood dark, the lead lit red
    for (const s of S.spikes) { const L = S.at(s.base, s.u, s.v), w = s.w / 2, h = s.h, e = q => (w - 3.6) * (1 - q); S.poly([L(-w - 0.5, 0), L(w + 0.5, 0), L(0, h + 2.4)], "hzRim", "T2", 0); S.poly([L(-w + 3.6, 1), L(w - 3.6, 1), L(0, h - 5)], "hz", "T2", 1); S.poly([L(-w + 3.6, 1), L(-1, 1), L(0, h - 5)], "hz2", "T2", 2); S.poly([L(-e(0.56), h * 0.5), L(0, h * 0.42), L(e(0.56), h * 0.5), L(0, h - 5)], "hzCore", "T2", 3); }
  },
  saws(S) {   // a spinning top with a cutting rim
    for (const s of S.saws) S.wheel(s.x, s.y, 280, () => { const r = s.r * 1.4, P = (q, a) => [s.x + Math.cos(a) * q, s.y + Math.sin(a) * q], n = 8; for (let k = 0; k < n; k++) { const a = k * 2 * Math.PI / n; S.poly([P(r * 0.62, a - 0.36), P(r, a + 0.16), P(r * 0.62, a + 0.42)], "hzRim", "T2", 0); } S.disk(s.x, s.y, r * 0.78, "hzRim", "T2", 0.1); S.disk(s.x, s.y, r * 0.68, "hz", "T2", 0.3); for (let k = 0; k < 3; k++) { const a = k * 2 * Math.PI / 3; S.poly([P(r * 0.14, a), P(r * 0.6, a - 0.1), P(r * 0.62, a + 0.5), P(r * 0.3, a + 0.8)], "hzCore", "T2", 0.4); } S.disk(s.x, s.y, r * 0.16, "hzRim", "T2", 0.5); });
  },
  react(S) { for (const l of S.lands) S.throw(l, dir => { S.box(l.x + dir * 9 - 2, l.y + l.side * 5 - 2, l.x + dir * 9 + 2, l.y + l.side * 5 + 2, "d1", "T3", 1); S.box(l.x + dir * 18 - 1.4, l.y + l.side * 4 - 1.4, l.x + dir * 18 + 1.4, l.y + l.side * 4 + 1.4, "d0", "T3", 1); }, { dx: 20, dy: 18, secs: 0.4 }); },
};
