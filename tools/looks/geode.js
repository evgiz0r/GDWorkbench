// tools/looks/geode.js -- GEODE: plain rock outside, and hollows full of crystal inside. The crystals grow toward the player as they
// pass and sink back; a glint runs over them. Outside, a cave of standing crystals with light falling in.
"use strict";
// one crystal: base at p, along v, length L, half width w: a lit face, a dark face, a cut tip
const crystal = (S, p, v, L, w, cs, z, zo, a, lean = 0.25) => { const u = [v[1], -v[0]], q = S.at(p, u, v), r = w * lean; S.poly([q(-w, 0), q(r, 0), q(r, L * 0.96), q(0, L), q(-w, L * 0.8)], cs[0], z, zo, a); S.poly([q(r, 0), q(w, 0), q(w, L * 0.74), q(r, L * 0.96)], cs[1], z, zo, a); };
// the same crystal alight: its lit face goes pale, with a bright line down the cut
const gleam = (S, p, v, L, w, c, zo, a, lean = 0.25) => { const u = [v[1], -v[0]], q = S.at(p, u, v), r = w * lean; S.bar(...q((r - w) / 2, 1), ...q((r - w) / 2, L * 0.79), w + r, c, "T1", zo, a); S.bar(...q(r, 4), ...q(r, L * 0.94), 1.6, "glint", "T1", zo + 0.01, a); };
module.exports = {
  name: "geode", about: "rough rock with hollows full of crystals that grow toward the player as they pass; shard spikes, crystal star saws, a cave of standing crystals",
  arrive: "glint",
  palettes: [
    m => ({ bg: [22, 12, 44], sky: [24, 13, 48], sky2: [62, 30, 96], sky3: [150, 66, 150], far: [40, 22, 74], farL: [56, 32, 96], near: [28, 15, 55], nearL: [44, 24, 78], ray: { rgb: [190, 120, 255], blend: true, opacity: 0.42 },
      rock: [52, 44, 74], rockL: [80, 68, 106], rockD: [36, 30, 54], rim: [196, 170, 236], hole: [14, 8, 32], holeG: [96, 32, 130], a1: [246, 132, 226], a2: [178, 66, 190], b1: [128, 178, 255], b2: [74, 98, 214], c1: [214, 176, 255], c2: [134, 92, 220], glint: [255, 246, 255], g1: [255, 206, 246], g2: [214, 232, 255],
      hz: [10, 5, 20], hz2: [48, 26, 72], hzRim: [255, 252, 255], hzCore: [255, 78, 128] }),
    m => ({ bg: [6, 34, 44], sky: [6, 32, 44], sky2: [12, 74, 84], sky3: [56, 160, 140], far: [10, 52, 64], farL: [16, 72, 82], near: [6, 38, 50], nearL: [10, 54, 66], ray: { rgb: [120, 255, 214], blend: true, opacity: 0.4 },
      rock: [40, 58, 66], rockL: [64, 88, 94], rockD: [26, 42, 50], rim: [176, 236, 220], hole: [4, 18, 26], holeG: [14, 104, 104], a1: [124, 255, 214], a2: [40, 178, 160], b1: [255, 214, 120], b2: [220, 138, 66], c1: [140, 220, 255], c2: [52, 136, 200], glint: [246, 255, 252], g1: [214, 255, 242], g2: [255, 240, 196],
      hz: [4, 12, 18], hz2: [22, 48, 58], hzRim: [250, 255, 255], hzCore: [255, 104, 84] }),
  ],
  begin(S) { this.up = S.group(); this.down = S.group(); this.run = S.chase({ w: 36, n: 6, secs: S.period * 3 }); },
  sky(S) {
    S.layer(1, "B5", (a, b) => { S.box(a, -260, b, 900, "sky", "B5", 0); S.grad(a, -120, b, 420, "bottom", "sky2", "B5", 1); S.grad(a, -120, b, 130, "bottom", "sky3", "B5", 2); });
    const stand = (par, z, zo, cs, H, W, step) => S.layer(par, z, (a, b) => { for (let x = a; x < b; x += step * (0.7 + S.R() * 0.6)) { const n = 2 + (S.R() * 2 | 0); for (let k = 0; k < n; k++) { const t = (k - (n - 1) / 2) * 0.34 + (S.R() - 0.5) * 0.12, L = H * (0.5 + S.R() * 0.7) * (k === (n >> 1) ? 1.25 : 0.8); crystal(S, [x + (k - 1) * W * 0.5, -200], [Math.sin(t), Math.cos(t)], L + 200, W * (0.5 + S.R() * 0.4), cs, z, zo + k * 0.1); } if (S.R() < 0.7) crystal(S, [x + step * 0.5, 620], [(S.R() - 0.5) * 0.3, -1], H * 0.6 + 200, W * 0.5, cs, z, zo); } });
    stand(0.88, "B5", 5, ["farL", "far"], 260, 74, 300);
    S.layer(0.94, "B4", (a, b) => { for (let x = a + 80; x < b; x += 330) S.poly([[x, 720], [x + 60, 720], [x - 120, -120], [x - 260, -120]], "ray", "B4", 0); });
    stand(0.66, "B4", 5, ["nearL", "near"], 150, 52, 250);
  },
  structures(S) {
    let n = 0; const cols = [["a1", "a2"], ["c1", "c2"], ["b1", "b2"], ["a1", "a2"], ["c1", "c2"]];
    for (const C of S.comps) { S.fill(C, "rock", "T1", 0); const holes = [];
      for (const p of S.panels(C, { minW: 2, minH: 2, maxW: 9, maxH: 5, inset: 13 })) { holes.push(p); const w = p.x1 - p.x0, h = p.y1 - p.y0; S.box(p.x0 - 4, p.y0 - 4, p.x1 + 4, p.y1 + 4, "hole", "T1", 0.2); S.grad(p.x0, p.y0, p.x1, p.y0 + h * 0.85, "bottom", "holeG", "T1", 0.3);
        const row = (dir, H, g) => { for (let x = p.x0 + 4 + S.R() * 8; x < p.x1 - 6; x += 17 + S.R() * 12) { const k = (x - p.x0) / w, mid = 1 - Math.abs(k - 0.45) * 1.2, L = Math.min(h * 0.86, h * H * (0.4 + S.R() * 0.5 + mid * 0.35)), cw = 7 + S.R() * 7, lim = q => Math.asin(Math.max(-0.6, Math.min(0.6, q / (L + 7)))), t = Math.max(lim(p.x0 - 6 + cw - x), Math.min(lim(p.x1 + 6 - cw - x), (k - 0.5) * 0.7 + (S.R() - 0.5) * 0.34)), c = cols[(n++) % 5], v = [Math.sin(t), dir * Math.cos(t)], base = [x, dir > 0 ? p.y0 - 7 : p.y1 + 7];
            crystal(S, base, v, L + 7, cw, c, "T1", 0.5 + (n % 7) * 0.04, { g }); gleam(S, base, v, L + 7, cw, n % 5 === 3 ? "g2" : "g1", 0.86, { g: [g, this.run(x)] }); } };
        row(1, 0.62, this.up); if (h > 40) row(-1, 0.4, this.down);
        // the rock round the hollow: a broken inner lip, never a straight frame
        S.frame(p, 13, 0, "rock", "T1", 1.2); for (const [x0, y0, x1, y1, nx, ny] of [[p.x0, p.y0, p.x1, p.y0, 0, 1], [p.x0, p.y1, p.x1, p.y1, 0, -1], [p.x0, p.y0, p.x0, p.y1, 1, 0], [p.x1, p.y0, p.x1, p.y1, -1, 0]]) { const L = Math.hypot(x1 - x0, y1 - y0), m = Math.max(1, Math.round(L / 34)); for (let i = 0; i < m; i++) { const a = i / m, b = (i + 1) / m, k = a + (b - a) * (0.3 + S.R() * 0.4), d = 3 + S.R() * 6, at = q => [x0 + (x1 - x0) * q, y0 + (y1 - y0) * q], M = at(k); S.poly([at(a), at(b), [M[0] + nx * d, M[1] + ny * d]], "rock", "T1", 1.2); S.poly([at(a), at(k), [M[0] + nx * d, M[1] + ny * d]], ny > 0 || nx < 0 ? "rockD" : "rockL", "T1", 1.3); } } }
      for (const q of C.rects) if (Math.min(q[2] - q[0], q[3] - q[1]) < 45 && q[3] > -150 && !holes.some(p => q[0] < p.x1 && q[2] > p.x0 && q[1] < p.y1 && q[3] > p.y0)) { const hz = q[2] - q[0] > q[3] - q[1], L = hz ? q[2] - q[0] : q[3] - q[1]; for (let d = 10; d < L - 24; d += 26 + S.R() * 16) { const run = this.run, cx = hz ? q[0] + d + 8 : (q[0] + q[2]) / 2, cy = hz ? (q[1] + q[3]) / 2 : q[1] + d + 8, a = 4 + S.R() * 4, c = cols[n++ % 5]; S.poly([[cx - a * 1.6, cy], [cx, cy - a], [cx + a * 1.6, cy]], c[1], "T1", 0.6); S.poly([[cx - a * 1.6, cy], [cx + a * 1.6, cy], [cx + a * 0.4, cy + a]], c[0], "T1", 0.6); S.poly([[cx - a * 1.6, cy], [cx + a * 1.6, cy], [cx + a * 0.4, cy + a]], "g1", "T1", 0.7, { g: run(cx) }); } } }
    S.lines([[1.8, 3.6, "rim", "T1", 2.9], [6, 4.8, "rockD", "T1", 2.7]]);
    for (const e of S.edges) if (e.side === "top" && e.len > 40) for (let x = Math.min(e.a[0], e.b[0]) + 8; x < Math.max(e.a[0], e.b[0]) - 20; x += 30 + S.R() * 40) S.poly([[x, e.a[1] - 8.4], [x + 12 + S.R() * 8, e.a[1] - 8.4], [x + 5, e.a[1] - 12.5]], "rockL", "T1", 2.6);
    S.near(this.up, { len: 170, dy: 15 }); S.near(this.down, { len: 170, dy: -12 });
  },
  walls(S) { for (const c of S.curves) { S.wallFill(c, "rock", "T1", -1); S.strip(c, 0, 3.8, "rim", "T1", 2.9); S.strip(c, 3.8, 9, "rockD", "T1", 2.7); S.strip(c, 22, 56, "hole", "T1", 0.2); let n = 0;
    for (let i = 1; i < c.pts.length - 1; i += 1) { if (S.R() < 0.12 || !c.fits(i, 60)) continue; const nx = -c.n[i][0], ny = -c.n[i][1], d = 60, L = 18 + S.R() * 20, k = n++ % 5, W = 6 + S.R() * 4; const b = [c.pts[i][0] + nx * d, c.pts[i][1] + ny * d]; crystal(S, b, [-nx, -ny], L, W, [["a1", "a2"], ["c1", "c2"], ["b1", "b2"], ["a1", "a2"], ["c1", "c2"]][k], "T1", 0.5 + (n % 5) * 0.05, { g: c.roof ? this.down : this.up }); gleam(S, b, [-nx, -ny], L, W, k === 2 ? "g2" : "g1", 0.86, { g: [c.roof ? this.down : this.up, this.run(b[0])] }); }
    S.strip(c, 54, 66, "rock", "T1", 1.2); S.strip(c, 66, 69, "rockL", "T1", 1.2); S.strip(c, 82, 108, "hole", "T1", 0.2); for (let i = 2; i < c.pts.length - 2; i += 2) { if (!c.fits(i, 108)) continue; const nx = -c.n[i][0], ny = -c.n[i][1], b = [c.pts[i][0] + nx * 110, c.pts[i][1] + ny * 110], L = 14 + S.R() * 14; crystal(S, b, [-nx, -ny], L, 8, i % 4 ? ["c1", "c2"] : ["b1", "b2"], "T1", 0.5); gleam(S, b, [-nx, -ny], L, 8, "g2", 0.86, { g: this.run(b[0] + 60) }); } S.strip(c, 106, 114, "rock", "T1", 1.2); } },
  spikes(S) {   // a cluster: one tall shard off the middle, two short ones leaning on it, inside the same triangle
    for (const s of S.spikes) { const L = S.at(s.base, s.u, s.v), w = s.w / 2, h = s.h, d = Math.sin(s.x * 1.7) > 0 ? 1 : -1; S.poly([L(-w - 0.5, 0), L(w + 0.5, 0), L(w * 0.72, h * 0.42), L(d * 1.5 + 2, h + 1), L(d * 1.5 - 2, h + 1), L(-w * 0.72, h * 0.42)], "hzRim", "T2", 0);
      S.poly([L(-w + 3, 1), L(w - 3, 1), L(w * 0.6 - 2, h * 0.38), L(d * 1.5, h - 4), L(-w * 0.6 + 2, h * 0.38)], "hz", "T2", 1); S.poly([L(d * 1.5, 1), L(d * 7, 1), L(d * 6, h * 0.4), L(d * 1.5, h - 5)], "hz2", "T2", 2); S.poly([L(-d * 5.5, 1), L(-d * 1, 1), L(-d * 1.6, h * 0.5)], "hzCore", "T2", 3); }
  },
  saws(S) {   // a burst of split shards, long and short, round a hot stone; each shard has a light side and a dark side
    for (const s of S.saws) S.wheel(s.x, s.y, 190, () => { const r = s.r * 1.46, P = (q, a) => [s.x + Math.cos(a) * q, s.y + Math.sin(a) * q], n = 10; for (let k = 0; k < n; k++) { const a = k * 2 * Math.PI / n, R = k % 2 ? r * 0.8 : r; S.poly([P(r * 0.5, a - 0.4), P(R, a + 0.06), P(r * 0.5, a + 0.4)], "hzRim", "T2", 0); S.poly([P(r * 0.44, a - 0.33), P(R * 0.84, a + 0.05), P(r * 0.44, a + 0.05)], "hz2", "T2", 0.3); S.poly([P(r * 0.44, a + 0.05), P(R * 0.84, a + 0.05), P(r * 0.44, a + 0.36)], "hz", "T2", 0.3); }
      S.disk(s.x, s.y, r * 0.5, "hz", "T2", 0.4); S.poly([P(r * 0.36, 0.3), P(r * 0.36, 1.87), P(r * 0.36, 3.44), P(r * 0.36, 5.01)], "hzCore", "T2", 0.6); S.poly([P(r * 0.36, 0.3), P(r * 0.36, 1.87), [s.x, s.y]], "hzRim", "T2", 0.7); });
  },
  react(S) { for (const l of S.lands) { S.edgeRun(l, "glint"); S.throw(l, dir => { for (let k = 0; k < 3; k++) crystal(S, [l.x + dir * (6 + k * 7), l.y + l.side * (1 + k * 2)], [dir * 0.7, l.side * 0.7], 7 - k * 1.5, 1.6, ["glint", ["a1", "b1", "c1"][k]], "T3", 1); }, { dx: 20, dy: 16, secs: 0.45 }); } },
};
