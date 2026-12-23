// tools/looks/clockwork.js -- CLOCKWORK: every structure is the case of a big movement. Round-shouldered steel plates with openings,
// and behind them real wheels turning against each other, half covered by the plates, so the machine goes on inside the wall.
"use strict";
module.exports = {
  name: "clockwork", about: "steel cases with openings, meshing brass wheels turning behind them, drill-tooth spikes, saw blades, huge slow wheels in the haze",
  arrive: "brassL",
  palettes: [
    m => ({ bg: [18, 30, 40], sky: [22, 40, 50], sky2: [58, 78, 76], sky3: [150, 128, 84], far: [40, 62, 66], far2: [31, 50, 57], near: [22, 37, 45],
      body: [38, 52, 62], bodyL: [58, 76, 86], bodyD: [24, 34, 43], hole: [10, 15, 20], brass: [206, 146, 62], brassL: [255, 208, 118], brassD: [132, 84, 36], copper: [176, 88, 54], copperD: [104, 50, 36], steel: [120, 146, 156], steelD: [70, 90, 100], rim: [244, 200, 124],
      hz: [8, 10, 14], hzRim: [255, 246, 226], hzCore: [255, 92, 52], glow: { rgb: [255, 160, 70], blend: true, opacity: 0.55 } }),
    m => ({ bg: [34, 20, 34], sky: [38, 24, 44], sky2: [92, 48, 62], sky3: [196, 104, 74], far: [74, 42, 60], far2: [58, 34, 52], near: [40, 25, 42],
      body: [60, 44, 62], bodyL: [86, 64, 84], bodyD: [40, 29, 45], hole: [16, 10, 20], brass: [226, 138, 74], brassL: [255, 206, 140], brassD: [146, 78, 48], copper: [186, 72, 78], copperD: [112, 40, 56], steel: [160, 134, 156], steelD: [98, 78, 100], rim: [255, 196, 140],
      hz: [10, 6, 12], hzRim: [255, 244, 232], hzCore: [80, 224, 214], glow: { rgb: [255, 140, 90], blend: true, opacity: 0.55 } }),
  ],
  sky(S) {
    const far = (par, z, zo, col, R, y, n, dir) => S.layer(par, z, (a, b) => { const g = S.group(), step = (b - a) / Math.max(1, Math.round((b - a) / n)); for (let x = a; x <= b; x += step) { const r = R * (0.75 + S.R() * 0.5); S.cog(x + S.R() * 60, y + (S.R() - 0.5) * 120, r, 12, col, z, zo, { g }); S.cog(x + r * 1.25, y + 60 + (S.R() - 0.5) * 60, r * 0.55, 10, col, z, zo, { g }); } S.spin(g, dir); });
    S.layer(1, "B5", (a, b) => { S.box(a, -260, b, 900, "sky", "B5", 0); S.grad(a, -120, b, 420, "bottom", "sky2", "B5", 1); S.grad(a, -120, b, 170, "bottom", "sky3", "B5", 2); });
    far(0.86, "B5", 4, "far2", 210, 260, 420, 5); far(0.72, "B4", 4, "far", 120, 90, 330, -9);
    S.layer(0.72, "B4", (a, b) => { for (let x = a; x < b; x += 210) { const w = 16 + S.R() * 14, h = 120 + S.R() * 200; S.box(x, -200, x + w, h, "far", "B4", 5); S.box(x - 7, h, x + w + 7, h + 9, "far", "B4", 5); } });
  },
  structures(S) {
    S.lines([[2.2, 4.4, "rim", "T1", 2.8], [6.6, 4.4, "bodyD", "T1", 2.7]]);
    const cw = S.group(), cc = S.group(), slow = S.group(), slow2 = S.group(); let n = 0;
    for (const C of S.comps) { const used = [];
      S.fill(C, "body", "T1", 0);
      for (const e of S.edges) if (e.comp === C && e.side === "top") S.box(e.a[0], e.a[1] - 13, e.b[0], e.a[1] - 8.8, "bodyL", "T1", 2.6);
      for (const p of S.panels(C, { minW: 2, minH: 2, maxW: 7, maxH: 4, inset: 13 })) {
        const { x0, y0, x1, y1 } = p, w = x1 - x0, h = y1 - y0; if (w < 30 || h < 30) continue; n++; used.push(p);
        S.box(x0, y0, x1, y1, "hole", "T1", 0.2); S.grad(x0, y0, x1, y0 + h * 0.7, "bottom", "brassD", "T1", 0.3);
        // wheels that mesh: a big one, a small one on its rim, another one the other way
        const R0 = Math.min(h * 0.62, w * 0.42, 66), wheel = (x, y, r, dir, far) => { const col = far ? "copperD" : dir > 0 ? "brass" : "copper", dk = far ? "copperD" : dir > 0 ? "brassD" : "copperD", big = r > 34, g = dir > 0 ? (big ? slow : cw) : (big ? slow2 : cc), zo = far ? 0.5 : 0.8;
          S.cog(x, y, r, big ? 12 : r > 20 ? 10 : 8, col, "T1", zo, { g }); if (far) return; S.disk(x, y, r * 0.66, dk, "T1", zo + 0.02); for (let k = 0; k < (big ? 3 : 2); k++) { const a = k * Math.PI / (big ? 3 : 2); S.bar(x - Math.cos(a) * r * 0.66, y - Math.sin(a) * r * 0.66, x + Math.cos(a) * r * 0.66, y + Math.sin(a) * r * 0.66, r * 0.15, col, "T1", zo + 0.04, { g }); }
          S.disk(x, y, r * 0.24, "brassL", "T1", zo + 0.06); S.disk(x, y, r * 0.1, "hole", "T1", zo + 0.07); };
        let x = x0 + R0 * 0.62, dir = n % 2 ? 1 : -1, y = y0 + h * (0.3 + 0.35 * S.R()), r = R0;
        for (let k = 0; k < 8 && x - r * 0.6 < x1; k++) { r = Math.min(r, Math.min(y1 - y, y - y0) + 10, x1 - x + 11, x - x0 + 11); if (r < 9) break; wheel(x, y, Math.max(12, r), dir); const r2 = k % 2 ? R0 * (0.8 + S.R() * 0.2) : R0 * (0.45 + S.R() * 0.2), dy = (S.R() - 0.5) * h * 0.4, ny = Math.max(y0 + 8, Math.min(y1 - 8, y + dy)); const d = Math.max(12, r) * 0.93 + r2 * 0.93; x += Math.sqrt(Math.max(d * d * 0.3, d * d - (ny - y) ** 2)); y = ny; r = r2; dir = -dir; }
        // the case over them: the wheels run on behind it; a frame, corner bolts
        const o = 13; S.box(x0 - o, y0 - o, x1 + o, y0, "body", "T1", 1.4); S.box(x0 - o, y1, x1 + o, y1 + o, "body", "T1", 1.4); S.box(x0 - o, y0, x0, y1, "body", "T1", 1.4); S.box(x1, y0, x1 + o, y1, "body", "T1", 1.4);
        for (const [a, b, c, d, col] of [[x0 - 3, y1, x1 + 3, y1 + 3, "bodyL"], [x0 - 3, y0 - 3, x1 + 3, y0, "bodyL"], [x0 - 3, y0, x0, y1, "bodyL"], [x1, y0, x1 + 3, y1, "bodyD"]]) S.box(a, b, c, d, col, "T1", 1.5);
        const k = 11; for (const [cx, cy, sx, sy] of [[x0, y0, 1, 1], [x1, y0, -1, 1], [x0, y1, 1, -1], [x1, y1, -1, -1]]) S.poly([[cx, cy], [cx + sx * k, cy], [cx, cy + sy * k]], "bodyL", "T1", 1.45);
      }
      // one-block bars: a rack whose teeth run along under its cap
      for (const e of S.panels(C, { minW: 2, minH: 1, maxW: 12, maxH: 1, inset: 0, not: used })) { const q = [e.x0, e.y0, e.x1, e.y1]; if (q[1] < -110) continue; const g = S.group(), y = (q[1] + q[3]) / 2; S.box(q[0] + 8, y - 6, q[2] - 8, y + 6, "hole", "T1", 0.3);
        for (let x = q[0] + 14; x < q[2] - 20; x += 15) S.poly([[x, y - 6], [x + 9, y - 6], [x + 6.5, y + 4], [x + 2.5, y + 4]], "brass", "T1", 0.6, { g });
        S.beats.forEach((t, i) => { const x = S.xOfT(t); if (x > q[0] - 420 && x < q[2] + 260) S.t(S.T.move(x, g, i % 2 ? -7 : 7, 0, S.period * 0.55, 13)); }); }
    }
    S.spin(cw, 74); S.spin(cc, -74); S.spin(slow, 34); S.spin(slow2, -34);
  },
  walls(S) { for (const c of S.curves) { S.wallFill(c, "body", "T1", -1); S.strip(c, 0, 4.4, "rim", "T1", 2.8); S.strip(c, 4.4, 9, "bodyD", "T1", 2.7); S.strip(c, 24, 40, "hole", "T1", 0.2); S.strip(c, 22, 25, "bodyL", "T1", 1.5); S.strip(c, 39, 42, "bodyL", "T1", 1.5);
    const g = S.group(), g2 = S.group(); for (let i = 2, k = 0; i < c.pts.length - 1; i += 3, k++) { const p = c.pts[i], n = c.n[i]; S.cog(p[0] - n[0] * 32, p[1] - n[1] * 32, 14.5, 8, k % 2 ? "brass" : "copper", "T1", 0.8, { g: k % 2 ? g : g2 }); S.disk(p[0] - n[0] * 32, p[1] - n[1] * 32, 4, "brassL", "T1", 0.9); } S.strip(c, 56, 60, "bodyL", "T1", 1.5); S.strip(c, 58, 82, "hole", "T1", 0.2); S.strip(c, 81, 85, "bodyL", "T1", 1.5); for (let i = 3, k = 0; i < c.pts.length - 2; i += 2, k++) if (c.fits(i, 84)) { const p = c.pts[i], n = c.n[i]; S.cog(p[0] - n[0] * 70, p[1] - n[1] * 70, 11, 8, k % 2 ? "copper" : "brass", "T1", 0.8, { g: k % 2 ? g : g2 }); } S.spin(g, 80); S.spin(g2, -80); } },
  spikes(S) {   // a cutter's teeth: each with a steep front and a hollow back, fluted, on one steel bar
    for (const r of S.spikeRuns) { const a = r[0], b = r[r.length - 1]; for (const s of r) { const L = S.at(s.base, s.u, s.v), w = s.w / 2, h = s.h, dir = s.u[0] >= 0 ? 1 : -1, q = (x, y) => L(x * dir, y);
        S.poly([q(-w - 1, 0), q(w + 1, 0), q(2.4, h + 1.6), q(-0.6, h + 1.6)], "hzRim", "T2", 0); S.poly([q(-w + 3.4, 1), q(w - 3.4, 1), q(0.8, h - 5.4)], "hz", "T2", 1);
        S.poly([q(-w + 7, 2), q(-1, 2), q(0.6, h - 11)], "steelD", "T2", 2); S.poly([q(2.4, 3), q(6.4, 3), q(1.6, h * 0.55)], "hzCore", "T2", 3); }
      const A = S.at(a.base, a.u, a.v)(-a.w / 2, 0), B = S.at(b.base, b.u, b.v)(b.w / 2, 0); S.bar(A[0] + a.v[0], A[1] + a.v[1], B[0] + a.v[0], B[1] + a.v[1], 4, "hzRim", "T2", 4); }
  },
  react(S) {   // sparks off the plate, and the rim rings out both ways
    for (const l of S.lands) { S.edgeRun(l, "brassL"); S.throw(l, dir => { for (let k = 0; k < 3; k++) { const x = l.x + dir * (6 + k * 5), y = l.y + l.side * (2 + k * 2.5); S.bar(x, y, x + dir * (7 - k), y + l.side * (3 + k), 1.5, k ? "brassL" : "hzRim", "T3", 1); } }, { dx: 30, dy: 13 }); }
  },
  saws(S) {   // a toothed blade, a dark plate, four slots, a hot hub: all turning about the hub
    const g = S.group(); for (const s of S.saws) { const r = s.r; S.cog(s.x, s.y, r * 1.32, 12, "hzRim", "T2", 0, { g }); S.cog(s.x, s.y, r * 1.16, 12, "hz", "T2", 1, { g }); S.disk(s.x, s.y, r * 0.86, "hz", "T2", 2); for (let k = 0; k < 2; k++) S.bar(s.x - Math.cos(k * Math.PI / 2) * r * 0.78, s.y - Math.sin(k * Math.PI / 2) * r * 0.78, s.x + Math.cos(k * Math.PI / 2) * r * 0.78, s.y + Math.sin(k * Math.PI / 2) * r * 0.78, r * 0.2, "steelD", "T2", 3, { g }); S.disk(s.x, s.y, r * 0.42, "hzCore", "T2", 4); S.disk(s.x, s.y, r * 0.2, "hz", "T2", 5); }
    S.spin(g, 260);
  },
};
