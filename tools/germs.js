// tools/germs.js -- microbes, no two alike (Evgeni 2026-12-24 on eight copies of one cell: "I want the patterns of the microbes to be a bit more random ...
// a bit less copy-paste"). Flat drawings on tools/rig.js; the seed gives outline, colours, what is inside, size and the way it drifts.
//   germ(A, L, x, y, { kind, seed, s, zo, drift: [b0, b1] }) -> rig      kind: one of KINDS, else the seed picks one
//     amoeba (a ragged bag with feelers), rod (with whips behind), slipper (a fringe of hairs), spiral, diatom (a ribbed glass shell), chain
//   blobby(r, n, rough, seed) = the points of an uneven round shape
"use strict";
const { rig, hash } = require("./rig.js"), TAU = 2 * Math.PI, KINDS = ["amoeba", "rod", "slipper", "spiral", "diatom", "chain"];
// [skin, body, light, inside]
const TINTS = [["#4a9a8c", "#7cc8ae", "#a8e2c4", "#2f7a78"], ["#a86a86", "#cf94a6", "#e8bcc0", "#80506e"], ["#a8864a", "#cdb070", "#e6d49c", "#7c6240"], ["#6a78b4", "#94a4d4", "#bccaea", "#4c5890"], ["#7c9a58", "#a4c07c", "#c8dca0", "#5a7648"], ["#9a6cae", "#bc94cc", "#d8bce2", "#6c4c88"]];
const blobby = (r, n, rough, seed, flat = 1) => Array.from({ length: n }, (_, i) => { const a = (i + 0.5 * hash(seed, i + 20)) / n * TAU, q = r * (1 - rough + 2 * rough * hash(seed, i + 3)); return [q * Math.cos(a), q * flat * Math.sin(a)]; });
const DRAW = {
  amoeba(r, C, h) { const n = 8 + Math.floor(h(1) * 4), P = blobby(33, n, 0.27, h(2) * 999, 0.85), k = v => P.map(p => [p[0] * v, p[1] * v]); r.on().blob(k(1.1), C[0], 0, 2).blob(P, C[1], 1, 2).blob(k(0.66).map(p => [p[0] - 4, p[1] + 4]), C[2], 2, 2);
    const u = 14 * (h(4) - 0.5), v = 12 * (h(5) - 0.5); r.on().blob(blobby(9 + 4 * h(6), 6, 0.2, h(7) * 99).map(p => [p[0] + u, p[1] + v]), C[3], 3, 2); for (let i = 0; i < 3 + 4 * h(8); i++) { const a = h(i + 30) * TAU, q = 15 + 9 * h(i + 40), w = 3 + 5 * h(i + 50); r.on().disk(q * Math.cos(a), q * 0.8 * Math.sin(a), w, w * 0.85, i % 2 ? C[0] : C[3], 3); } },
  rod(r, C, h) { const l = 22 + 26 * h(1), w = 17 + 11 * h(2), b = 10 * (h(3) - 0.5), M = k => [[-l, 0, w * k], [0, b, w * k * 1.04], [l, 0, w * k]]; r.part("tail", -l, 0); for (let i = 0; i < 1 + Math.floor(3 * h(4)); i++) { const p = [], a = (i - 1) * 7 * h(5); for (let j = 0; j < 7; j++) p.push([-l - j * (9 + 3 * h(6)), a * j * 0.5 + (4 + 3 * h(7)) * Math.sin(j * 1.5 + i), 3.4]); r.on("tail", -1).limb(p, C[0], 0, 2); }
    r.on().limb(M(1), C[0], 0).limb(M(0.8), C[1], 1).limb([[-l * 0.8, w * 0.17, 4], [l * 0.6, w * 0.2 + b * 0.5, 4]], C[2], 2); for (let i = 0; i < 2 + 3 * h(8); i++) r.on().disk((h(i + 20) - 0.5) * 1.5 * l, b * 0.6 - w * 0.12, 5 + 4 * h(i + 30), 5, C[3], 3); r.swing("tail", 10, 0.7 + 0.6 * h(9), r.b0, r.b1); },
  slipper(r, C, h) { const l = 40 + 12 * h(1), w = 15 + 6 * h(2), P = [[l, 2], [l * 0.6, w * 0.8], [-l * 0.2, w], [-l * 0.9, w * 0.5], [-l, -2], [-l * 0.5, -w * 0.9], [l * 0.1, -w * 0.62], [l * 0.7, -w * 0.7]]; for (let i = 0; i < 22; i++) { const a = i / 22 * TAU, e = 0.96, t = 5 + 3 * h(i + 60); r.on().bar(l * e * Math.cos(a), w * e * Math.sin(a), (l + t) * Math.cos(a) - 4, (w + t) * Math.sin(a), 2.4, C[0]); }
    r.on().blob(P, C[0], 1, 2).blob(P.map(p => [p[0] * 0.88, p[1] * 0.8]), C[1], 2, 2).blob([[l * 0.5, 0], [l * 0.1, w * 0.4], [-l * 0.3, w * 0.1], [l * 0.05, -w * 0.35]], C[3], 3).disk(-l * 0.55, w * 0.1, 11, 9, C[2], 3).disk(-l * 0.32, -w * 0.4, 6, 5, C[2], 3); },
  spiral(r, C, h) { const n = 9 + Math.floor(6 * h(1)), q = 7 + 6 * h(2), w = 7 + 4 * h(3), p = Array.from({ length: n }, (_, i) => [(i - n / 2) * 8.5, q * Math.sin(i * 1.05), w * (i === 0 || i === n - 1 ? 0.6 : 1)]); r.on().limb(p, C[0], 0).limb(p.map(v => [v[0], v[1] + 1.4, v[2] * 0.45]), C[2], 1); },
  diatom(r, C, h) { const m = 3 + Math.floor(3 * h(1)), leaf = h(2) < 0.45, R = 30 + 9 * h(3), P = leaf ? [[-R * 1.5, 0], [-R * 0.6, R * 0.42], [R * 0.6, R * 0.42], [R * 1.5, 0], [R * 0.6, -R * 0.42], [-R * 0.6, -R * 0.42]] : Array.from({ length: 2 * m }, (_, i) => { const a = i / m * Math.PI, q = i % 2 ? R * 0.52 : R; return [q * Math.cos(a), q * Math.sin(a)]; }), k = v => P.map(p => [p[0] * v, p[1] * v]); r.on().blob(P, C[0], 0, 2).blob(k(0.84), C[1], 1, 2);
    if (leaf) { r.on().bar(-R * 1.3, 0, R * 1.3, 0, 3, C[3], 3); for (let i = -4; i <= 4; i++) { const u = i * R * 0.27, v = R * 0.33 * (1 - Math.abs(i) / 6.5); r.on().bar(u, -v, u, v, 2.2, C[2], 2); } } else { for (let i = 0; i < m; i++) { const a = 2 * i / m * Math.PI; r.on().bar(0, 0, R * 0.78 * Math.cos(a), R * 0.78 * Math.sin(a), 3, C[3], 2); } r.on().blob(k(0.34), C[2], 3); } },
  chain(r, C, h) { let x = -46, y = 0, a = h(1) - 0.5; for (let i = 0; i < 4 + Math.floor(3 * h(2)); i++) { const w = 12 + 12 * h(i + 10), P = blobby(w * 0.62, 7, 0.1, h(i + 4) * 99); r.on().blob(P.map(p => [x + p[0], y + p[1]]), C[0], i % 2, 2).blob(P.map(p => [x + p[0] * 0.76, y + p[1] * 0.76]), i % 3 ? C[1] : C[2], 2 + i % 2, 2).disk(x + 2, y - 1, w * 0.3, w * 0.28, C[3], 4); x += w * 1.02 * Math.cos(a); y += w * 1.02 * Math.sin(a); a += (h(i + 20) - 0.5) * 1.5; } },
};
function germ(A, L, x, y, o) {
  const h = k => hash(o.seed * 1.37, k * 3.1 + 0.7), r = rig(A, L, x, y, o), [b0, b1] = o.drift || [0, 0]; r.b0 = b0; r.b1 = b1; r.kind = o.kind || KINDS[Math.floor(h(90) * 6)]; const C = o.tints || TINTS[Math.floor(h(91) * 6)]; DRAW[r.kind](r, C, h);
  // it wanders: another length, way and turn each time
  if (o.wander !== 0) for (let b = b0 + 2 * h(92), i = 0; b < b1 - 1; i++) { const n = 1.6 + 2.6 * h(i + 100), t = h(i + 140) * TAU, d = (o.wander || 24) * (0.5 + h(i + 180)); if (b + n > b1) break; r.move(b, d * Math.cos(t) + (o.go ? o.go[0] * n : 0), d * 0.7 * Math.sin(t) + (o.go ? o.go[1] * n : 0), n * 0.95, 1).roll(b, (h(i + 220) - 0.5) * 100, n * 0.95, 1); b += n; }
  return r;
}
module.exports = { germ, blobby, KINDS, TINTS };
