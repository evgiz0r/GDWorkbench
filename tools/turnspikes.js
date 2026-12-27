// tools/turnspikes.js -- a spike drawn as something of its own time and place (Evgeni 2026-12-27: "I want the spikes to be thematic, to the section"):
// coral, a fang, a flame, an icicle, a bronze spear, an iron lance, a harpoon, a drill, a spire, stepped pixels, a needle, a crystal, a bolt, a clock hand.
//   spike(Q, kind, [left, right, tip], { ink, z, zo, g, small, line })     Q = tools/brush.js; the points are [x, y]: any size, any way up
//   KINDS[kind].saw = the colour of a saw in the same place          for any level: only the drawing changes, the hitbox is the caller's own
// What stays the same in all of them, so that a hazard is read as one at once: a heavy dark outline, a thin bright rim, one long point, and a blade of
// two faces: the left one lit, the right one nearly black. Hard edges only: no round, stubby or candy-striped ones (Evgeni 2026-12-27: "still a bit soft").
"use strict";
// out = the outline from the left foot to the right one, u -1..1 across the foot, v 0..1 up to the tip; lit / dark = its two faces; in = shapes laid
// on it [colour, points]; s = the little one of a rail or a post: [half its foot, its height, lean]; barb = the point that sticks out of its side
// [u at the foot, u and v of its tip, v where it meets the blade]
const KINDS = {
  coral: { rim: "#ffd9cf", lit: "#ff3d55", dark: "#7a0f2c", saw: "#ff4a5e", out: [[-1, 0], [-0.62, 0.22], [-0.98, 0.72], [-0.4, 0.38], [-0.2, 0.6], [0, 1], [0.18, 0.5], [0.34, 0.3], [0.94, 0.6], [0.62, 0.18], [1, 0]], in: [], s: [0.95, 1.05, 0], barb: [0.5, 1.15, 0.62, 0.34] },
  fang: { rim: "#fffdf4", lit: "#f3d9a0", dark: "#8c4a2a", saw: "#e8463c", out: [[-1, 0], [-0.7, 0.4], [-0.2, 0.76], [0.52, 1], [0.34, 0.66], [0.62, 0.3], [1, 0]], in: [["#e0101c", [[-0.16, 0.72], [0.5, 0.97], [0.34, 0.66]]]], s: [0.95, 1.08, 0.5] },
  flame: { rim: "#fff3a8", lit: "#ff5a12", dark: "#a01208", saw: "#ff4a18", out: [[-1, 0], [-0.74, 0.3], [-1, 0.78], [-0.4, 0.46], [-0.24, 0.66], [0.1, 1], [0.24, 0.52], [0.42, 0.32], [0.98, 0.66], [0.76, 0.24], [1, 0]], in: [["#ffc21e", [[-0.42, 0.02], [0.3, 0.02], [0.04, 0.66]]]], s: [0.95, 1.1, 0.22], barb: [-0.5, -1.1, 0.72, 0.4] },
  icicle: { rim: "#ffffff", lit: "#7fd8ff", dark: "#12508e", saw: "#ff4f74", out: [[-1, 0], [-0.84, 0.44], [-0.54, 0.14], [-0.3, 0.6], [0, 1], [0.26, 0.56], [0.44, 0.12], [0.74, 0.58], [1, 0]], in: [["#ff2f5a", [[-0.12, 0.7], [0.12, 0.7], [0, 0.98]]]], s: [0.8, 1.22, 0] },
  spear: { rim: "#fff0c4", lit: "#ff9a34", dark: "#7a2c0c", saw: "#e0561f", out: [[-0.5, 0], [-0.24, 0.1], [-0.24, 0.26], [-0.86, 0.2], [-0.42, 0.56], [0, 1], [0.42, 0.56], [0.86, 0.2], [0.24, 0.26], [0.24, 0.1], [0.5, 0]], in: [["#d8101c", [[-0.24, 0.12], [0.24, 0.12], [0.24, 0.24], [-0.24, 0.24]]]], s: [0.9, 1.12, 0] },
  lance: { rim: "#ffffff", lit: "#c6d0ea", dark: "#363e62", saw: "#d8243a", out: [[-1, 0], [-0.94, 0.34], [-0.46, 0.14], [-0.26, 0.5], [0, 1], [0.26, 0.5], [0.46, 0.14], [0.94, 0.34], [1, 0]], in: [["#e8101e", [[-0.34, 0.02], [0.34, 0.02], [0.28, 0.14], [-0.28, 0.14]]]], s: [0.78, 1.2, 0] },
  harpoon: { rim: "#ffffff", lit: "#b9d2dc", dark: "#24425a", saw: "#e0392b", out: [[-0.66, 0], [-0.22, 0.12], [-0.22, 0.4], [-0.98, 0.1], [-0.42, 0.62], [0, 1], [0.42, 0.62], [0.98, 0.1], [0.22, 0.4], [0.22, 0.12], [0.66, 0]], in: [["#e8101e", [[-0.13, 0.76], [0.13, 0.76], [0, 0.97]]]], s: [0.8, 1.15, 0] },
  drill: { rim: "#ffe9d0", lit: "#ff7a2e", dark: "#6a1f12", saw: "#e0552a", out: [[-1, 0], [-1, 0.1], [-0.72, 0.1], [-0.86, 0.26], [-0.5, 0.36], [0, 1], [0.5, 0.36], [0.86, 0.26], [0.72, 0.1], [1, 0.1], [1, 0]], in: [["#2a0f12", [[-0.62, 0.22], [0.5, 0.36], [0.4, 0.45], [-0.52, 0.33]]], ["#2a0f12", [[-0.36, 0.5], [0.26, 0.62], [0.18, 0.7], [-0.28, 0.6]]]], s: [0.9, 1.1, 0] },
  spire: { rim: "#fff4c8", lit: "#ff4a3e", dark: "#6e1230", saw: "#e0393a", out: [[-1, 0], [-0.9, 0.46], [-0.62, 0.14], [-0.4, 0.34], [-0.22, 0.38], [0, 1], [0.22, 0.38], [0.4, 0.34], [0.62, 0.14], [0.9, 0.46], [1, 0]], in: [["#ffd24a", [[-0.34, 0.06], [-0.2, 0.06], [-0.2, 0.32], [-0.34, 0.32]]], ["#ffd24a", [[0.2, 0.06], [0.34, 0.06], [0.34, 0.32], [0.2, 0.32]]]], s: [0.8, 1.2, 0] },
  pixel: { rim: "#ffe0e4", lit: "#ff2348", dark: "#6e0a34", saw: "#ff2f52", out: [[-1, 0], [-1, 0.18], [-0.7, 0.18], [-0.7, 0.38], [-0.42, 0.38], [-0.42, 0.62], [-0.18, 0.62], [-0.18, 0.84], [0, 1], [0.18, 0.84], [0.18, 0.62], [0.42, 0.62], [0.42, 0.38], [0.7, 0.38], [0.7, 0.18], [1, 0.18], [1, 0]], in: [["#ffffff", [[-0.36, 0.2], [-0.14, 0.2], [-0.14, 0.34], [-0.36, 0.34]]]], s: [0.9, 1.1, 0] },
  auger: { rim: "#fff6d8", lit: "#ffb800", dark: "#8a3c00", saw: "#ff8a1e", out: [[-1, 0], [-1, 0.12], [-0.5, 0.12], [-0.86, 0.46], [-0.3, 0.38], [-0.24, 0.62], [0, 1], [0.24, 0.62], [0.3, 0.38], [0.86, 0.46], [0.5, 0.12], [1, 0.12], [1, 0]], in: [["#e8101e", [[-0.17, 0.7], [0.17, 0.7], [0, 0.97]]], ["#241436", [[-0.42, 0.16], [0.42, 0.24], [0.36, 0.34], [-0.36, 0.26]]]], s: [0.9, 1.12, 0] },
  needle: { rim: "#f4ffff", lit: "#ff3f7c", dark: "#6a1048", saw: "#ff3f78", out: [[-0.9, 0], [-0.9, 0.1], [-0.34, 0.1], [-0.34, 0.24], [-0.72, 0.3], [-0.2, 0.44], [-0.12, 0.6], [0, 1], [0.12, 0.6], [0.2, 0.44], [0.72, 0.3], [0.34, 0.24], [0.34, 0.1], [0.9, 0.1], [0.9, 0]], in: [["#c8fbff", [[-0.18, 0.14], [0.18, 0.14], [0.14, 0.36], [-0.14, 0.36]]]], s: [0.76, 1.26, 0] },
  crystal: { rim: "#fbe6ff", lit: "#ff4fc0", dark: "#5a1478", saw: "#f0489c", out: [[-1, 0], [-0.98, 0.7], [-0.56, 0.26], [-0.3, 0.68], [0, 1], [0.2, 0.6], [0.42, 0.18], [0.88, 0.54], [1, 0]], in: [["#ffc6ec", [[-0.24, 0.06], [-0.06, 0.06], [-0.04, 0.84]]]], s: [0.8, 1.18, -0.2], barb: [0.3, 1.05, 0.66, 0.1] },
  bolt: { rim: "#ffffff", lit: "#ff2fb0", dark: "#5c0c7c", saw: "#ff3fae", out: [[-1, 0], [-0.38, 0.4], [-0.72, 0.46], [0, 1], [0.12, 0.62], [0.5, 0.58], [0.16, 0.36], [1, 0]], in: [["#ffffff", [[-0.3, 0.04], [0, 0.04], [-0.14, 0.4], [0.04, 0.46], [-0.06, 0.8], [-0.3, 0.46], [-0.12, 0.4]]]], s: [0.86, 1.15, 0.34], barb: [0.3, 1, 0.52, 0.34] },
  hand: { rim: "#fff8dc", lit: "#ffc53a", dark: "#8a4208", saw: "#f0702c", out: [[-0.7, 0], [-0.16, 0.14], [-0.16, 0.34], [-0.86, 0.3], [-0.24, 0.6], [0, 1], [0.24, 0.6], [0.86, 0.3], [0.16, 0.34], [0.16, 0.14], [0.7, 0]], in: [["#e8101e", [[-0.26, 0.46], [0, 0.36], [0.26, 0.46], [0, 0.58]]]], s: [0.8, 1.2, 0] },
};
// which one belongs to which time of the turning tower (its section's name in tools/turnskins.js)
const OF = { "first life": "coral", dinosaurs: "fang", fire: "flame", ice: "icicle", pyramids: "spear", castle: "lance", voyage: "harpoon", steam: "drill", skyscraper: "spire", "inside the computer": "pixel", midnight: "pixel", "robots build": "auger", "robots cure": "needle", space: "crystal", teleport: "bolt", "space-time": "hand", "first life again": "coral" };

function spike(Q, kind, [l, r, t], { ink = "#141020", z = "B2", zo = 50, g, small = false, line = true } = {}) {
  const q = KINDS[kind], M = [(l[0] + r[0]) / 2, (l[1] + r[1]) / 2], hw = Math.hypot(r[0] - l[0], r[1] - l[1]) / 2, h = Math.hypot(t[0] - M[0], t[1] - M[1]);
  const at = (u, v) => [M[0] + u * (r[0] - l[0]) / 2 + v * (t[0] - M[0]), M[1] + u * (r[1] - l[1]) / 2 + v * (t[1] - M[1])];
  // `grow` units further out all round (less than none: further in)
  const put = (pts, grow, col, n) => { const fu = 1 + grow / hw, fv = 1 + 1.5 * grow / h; Q.poly(pts.map(([u, v]) => at(u * fu, v < 0.01 ? -0.6 * Math.max(0, grow) / h : v * fv)), col, z, zo + n, g); };
  // the half of an outline right of its tip's line, in the dark
  const right = (pts, a = 0) => { const out = [], u0 = v => a * v; for (let i = 0; i < pts.length; i++) { const p = pts[i], n = pts[(i + 1) % pts.length], dp = p[0] - u0(p[1]), dn = n[0] - u0(n[1]); if (dp >= 0) out.push(p); if (dp < 0 !== dn < 0) { const f = dp / (dp - dn); out.push([p[0] + (n[0] - p[0]) * f, p[1] + (n[1] - p[1]) * f]); } } return out; };
  if (small) {   // (there are thousands of these: few pieces each)
    const [a, b, lean] = q.s, T = [[-a, 0], [a, 0], [lean, b]], in1 = Math.min(2, hw * 0.2), k = 1 - in1 * 1.25 / hw / a, m = lean * 0.94, top = [m, b * 0.86];   // its two faces meet right under the tip: one right triangle each
    if (q.barb && Math.round(M[0] / 23) % 2) { const [u, tu, tv, mv] = q.barb, B = [[u * 0.4, 0], [u, mv], [tu, tv], [u, 0]]; put([B[0], B[2], B[3]], 0, q.rim, 1); }
    if (line) put(T, 2.8, ink, 0); put(T, 0, q.rim, 1); put([[-a * k, 0.02], [m, 0.02], top], 0, q.lit, 2); put([[m, 0.02], [a * k, 0.02], top], 0, q.dark, 3); return;
  }
  const body = q.out.map(([u, v]) => [u * 0.8, v < 0.01 ? 0.01 : 0.02 + v * 0.87]), tip = q.out.reduce((m, p) => p[1] > m[1] ? p : m)[0] * 0.8;
  put(q.out, 3.8, ink, 0); put(q.out, 0, q.rim, 1); put(body, 0, q.lit, 2); put(right(body, tip), 0, q.dark, 3); for (const [col, pts] of q.in) put(pts.map(([u, v]) => [u * 0.8, 0.02 + v * 0.87]), 0, col, 4);
}
module.exports = { spike, KINDS, OF };
