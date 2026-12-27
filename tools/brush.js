// tools/brush.js -- the brushes a hand-painted level is drawn with, as one kit: brush({ c, out }) -> { rect, disk, bar, grad, tri, poly, ribbon, ... }.
// Taken out of tools/gallerylook.js (Canvas Run) so the next painted level does not copy them. c = effects.js context(), out = the list
// the pieces go to. Colours are "#rrggbb"; z = "B5".."T4", zo = the order inside a layer (whole numbers, 1 and up), g = group or [groups].
//   rect(x0, y0, x1, y1, col, z, zo, g, o)      bar(xa, ya, xb, yb, w, ...) a line      disk(x, y, w, h, ...) an ellipse
//   tri(xa, xb, y, h, ..., lean) a spike shape  poly([[x, y], ...], ...)                grad(x0, x1, y, h, ..., op) light that fades out towards y + h
//   ribbon(f, x0, x1, step, w, ...) a line of even width along y = f(x)                 o: { opacity, blend }
// Nothing is wider than 140 units (GD hides a piece by its centre), big ellipses are built from squares (gdedge.js).
"use strict";
const K = require("./scenekit.js"), T2 = require("./svg2gd.js"), EDGE = require("./gdedge.js");
const MAXW = 140, DEG = 57.2957795;
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const mix = (a, b, k) => { a = hex(a); b = hex(b); return "#" + a.map((v, i) => Math.round(v + (b[i] - v) * k).toString(16).padStart(2, "0")).join(""); };
const rng = s => { let a = s >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
// any triangle -> the right triangles GD has: one when it has a right angle itself, else two standing on its longest side
function rights([A, Bp, D]) {
  const L = (p, q) => Math.hypot(q[0] - p[0], q[1] - p[1]); let a = A, b = Bp, d = D;
  for (const [c, p, q] of [[A, Bp, D], [Bp, D, A], [D, A, Bp]]) { const w = L(c, p), h = L(c, q); if (w < 0.5 || h < 0.5 || Math.abs((p[0] - c[0]) * (q[0] - c[0]) + (p[1] - c[1]) * (q[1] - c[1])) > 0.02 * w * h) continue;
    const left = (c[0] - p[0]) * (q[1] - c[1]) - (c[1] - p[1]) * (q[0] - c[0]) > 0, e = left ? p : q;   // from e to the corner, the third point on the left
    return [{ x: (p[0] + q[0]) / 2, y: (p[1] + q[1]) / 2, w: (left ? w : h) + 0.4, h: (left ? h : w) + 0.4, rot: -Math.atan2(c[1] - e[1], c[0] - e[0]) * DEG, fx: false }]; }
  const ab = L(a, b), bd = L(b, d), da = L(d, a);
  if (bd >= ab && bd >= da) [a, b, d] = [b, d, a]; else if (da >= ab && da >= bd) [a, b, d] = [d, a, b];
  if ((b[0] - a[0]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[0] - a[0]) < 0) [a, b] = [b, a];
  const l = L(a, b); if (l < 0.5) return []; const ux = (b[0] - a[0]) / l, uy = (b[1] - a[1]) / l, s = (d[0] - a[0]) * ux + (d[1] - a[1]) * uy, h = -(d[0] - a[0]) * uy + (d[1] - a[1]) * ux; if (h < 0.8) return [];   // under a unit: nobody sees it, GD still pays for it
  const rot = -Math.atan2(uy, ux) * DEG, at = (u, v) => [a[0] + ux * u - uy * v, a[1] + uy * u + ux * v], r = [];
  if (s > 0.9) { const [x, y] = at(s / 2, h / 2); r.push({ x, y, w: s + 0.4, h: h + 0.4, rot, fx: false }); }
  if (l - s > 0.9) { const [x, y] = at((s + l) / 2, h / 2); r.push({ x, y, w: l - s + 0.4, h: h + 0.4, rot, fx: true }); }
  return r;
}
// four points that make a rectangle (to half a unit): one square in place of two or four triangles; null = they do not
function square(p) {
  if (p.length !== 4) return null; const [a, b, c, d] = p, v = (q, r) => [r[0] - q[0], r[1] - q[1]], u = v(a, b), w = v(b, c), l = Math.hypot(...u), h = Math.hypot(...w), e = v(c, d), f = Math.hypot(u[0] + e[0], u[1] + e[1]);
  if (l < 0.5 || h < 0.5 || l > MAXW || h > MAXW || f > 0.5 || Math.abs(u[0] * w[0] + u[1] * w[1]) / Math.max(l, h) > 0.5) return null;
  const [L, H, t] = l >= h ? [l, h, u] : [h, l, w]; return { x: (a[0] + c[0]) / 2, y: (a[1] + c[1]) / 2, w: L, h: H, rot: -Math.atan2(t[1], t[0]) * DEG };
}
function brush({ c, out, near = 0 }) {
  // near = 5: a colour hardly another than one already used takes that one's channel (GD has 999 of them, a long level with many tinted drawings runs out)
  const used = [], pick = q => { if (!near) return q; const s = used.find(u => Math.abs(u[0] - q[0]) <= near && Math.abs(u[1] - q[1]) <= near && Math.abs(u[2] - q[2]) <= near); if (s) return s; used.push(q); return q; };
  const C = (h, o) => c.channel(pick(hex(h).map(v => Math.min(255, Math.round(v / 5) * 5))), o), gl = g => { const q = [].concat(g).filter(v => v != null); return q.length ? q : undefined; };   // null = rides on nothing
  const B = { C, hex, mix, rng, K, out };
  B.put = (id, x, y, o) => { if (o && o.groups) o = { ...o, groups: gl(o.groups) }; const q = K.obj(id, x, y, o); out.push(q); return q; };
  B.rect = (x0, y0, x1, y1, col, z, zo, g, o) => {
    if (x1 - x0 < 0.2 || y1 - y0 < 0.2) return; const nx = Math.ceil((x1 - x0) / MAXW), ny = Math.ceil((y1 - y0) / MAXW), w = (x1 - x0) / nx, h = (y1 - y0) / ny, ch = C(col, o), lap = o && o.opacity < 1 ? 0 : 0.8;
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) B.put(211, x0 + (i + 0.5) * w, y0 + (j + 0.5) * h, { ch, z, zo, sx: (w + (nx > 1 ? lap : 0)) / 30, sy: (h + (ny > 1 ? lap : 0)) / 30, groups: gl(g) }); };
  B.bar = (xa, ya, xb, yb, w, col, z, zo, g, o) => { const l = Math.hypot(xb - xa, yb - ya), n = Math.max(1, Math.ceil(l / MAXW)), a = -Math.atan2(yb - ya, xb - xa) * DEG;
    for (let i = 0; i < n; i++) { const k = (i + 0.5) / n; B.put(211, xa + (xb - xa) * k, ya + (yb - ya) * k, { ch: C(col, o), z, zo, sx: (l / n + (n > 1 ? 0.8 : 0)) / 30, sy: w / 30, rot: a, groups: gl(g) }); } };
  B.disk = (x, y, w, h, col, z, zo, g, rot, o) => {
    if (!rot && !o && EDGE.blocky(w, h)) { const r = EDGE.round(w, h); for (const q of r.fill) B.rect(x + q[0], y + q[1], x + q[2], y + q[3], col, z, zo, g); for (const q of r.bars) B.bar(x + q[0], y + q[1], x + q[2], y + q[3], q[4], col, z, zo, g); return; }
    if (!rot && EDGE.blocky(w, h)) return slabs(x, y, w, h, col, z, zo, g, o); // see-through: pieces that never overlap, or the overlaps show
    B.put(1764, x, y, { ch: C(col, o), z, zo, sx: w / 8, sy: h / 8, rot, groups: gl(g) }); };
  // a big see-through ellipse from flat slabs (a square with a right triangle at each end), side by side
  const slabs = (x, y, w, h, col, z, zo, g, o) => { const a = w / 2, b = h / 2, n = Math.max(3, Math.min(9, Math.round(Math.sqrt(Math.max(w, h)) / 1.6))), P = i => [a * Math.cos(i / n * Math.PI / 2), b * Math.sin(i / n * Math.PI / 2)];
    for (let i = 0; i < n; i++) { const [xa, ya] = P(i), [xb, yb] = P(i + 1), H = yb - ya, d = xa - xb; for (const s of [1, -1]) { const cy = y + s * (ya + yb) / 2, k = { ch: C(col, o), z, zo, groups: gl(g) };
      if (xb > 0.3) for (let m = Math.ceil(2 * xb / MAXW), j = 0; j < m; j++) B.put(211, x - xb + (j + 0.5) * 2 * xb / m, cy, { ...k, sx: 2 * xb / m / 30, sy: H / 30 });
      if (d > 0.3) { B.put(693, x + xb + d / 2, cy, { ...k, sx: d / 30, sy: H / 30, flipX: true, flipY: s < 0 }); B.put(693, x - xb - d / 2, cy, { ...k, sx: d / 30, sy: H / 30, flipY: s < 0 }); } } } };
  B.grad = (x0, x1, y, h, col, z, zo, g, op = 1) => { const n = Math.ceil((x1 - x0) / MAXW), w = (x1 - x0) / n; for (let i = 0; i < n; i++) B.put(1293, x0 + (i + 0.5) * w, y + h / 2, { ch: C(col, { opacity: op }), z, zo, sx: (w + 0.4) / 15, sy: Math.abs(h) / 30, flipY: h < 0, groups: gl(g) }); };
  B.tri = (xa, xb, y, h, col, z, zo, g, lean = 0.5) => { const m = xa + (xb - xa) * lean, H = Math.abs(h);
    if (m - xa > 0.5) B.put(693, (xa + m) / 2 + 0.15, y + h / 2, { ch: C(col), z, zo, sx: (m - xa + 0.3) / 30, sy: H / 30, flipY: h < 0, groups: gl(g) });
    if (xb - m > 0.5) B.put(693, (m + xb) / 2 - 0.15, y + h / 2, { ch: C(col), z, zo, sx: (xb - m + 0.3) / 30, sy: H / 30, flipX: true, flipY: h < 0, groups: gl(g) }); };
  B.poly = (pts, col, z, zo, g, o) => { const q = square(pts); if (q) { B.put(211, q.x, q.y, { ch: C(col, o), z, zo, sx: q.w / 30, sy: q.h / 30, rot: q.rot, groups: gl(g) }); return; } for (const t of T2.triangulate(pts)) for (const r of rights(t)) B.put(693, r.x, r.y, { ch: C(col, o), z, zo, sx: r.w / 30, sy: r.h / 30, rot: r.rot, flipX: r.fx, groups: gl(g) }); };
  B.ribbon = (f, x0, x1, step, w, col, z, zo, g, o) => { const n = Math.max(1, Math.ceil((x1 - x0) / step)), d = (x1 - x0) / n;
    for (let i = 0; i < n; i++) { const a = x0 + i * d, b = a + d, ya = f(a), yb = f(b), l = Math.hypot(d, yb - ya); B.put(211, (a + b) / 2, (ya + yb) / 2, { ch: C(col, o), z, zo, sx: (l + w * 0.35) / 30, sy: w / 30, rot: -Math.atan2(yb - ya, d) * DEG, groups: gl(g) }); } };
  return B;
}
// a thorn that stands on a sloping edge a -> b: its foot lies along the edge and its point is square to it, over it (side 1) or under it (side -1).
// An upright triangle on a steep edge hangs in the air on one side (Evgeni 2026-12-23: "it looks like the spike is on the air"). Three points for
// B.poly. at = where on the edge (0..1), half = half the foot, h = the height from `lift` units over the edge, lean = how far the point leans along it
function thorn(a, b, side, { at = 0.5, half = 10, h = 22, lift = 0, lean = 0 } = {}) {
  const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, ux = dx / l, uy = dy / l, nx = -side * uy, ny = side * ux, x = a[0] + dx * at + lift * nx, y = a[1] + dy * at + lift * ny;
  return [[x - half * ux, y - half * uy], [x + half * ux, y + half * uy], [x + h * (nx + lean * ux), y + h * (ny + lean * uy)]];
}
module.exports = { brush, hex, mix, rng, rights, square, thorn, MAXW };
