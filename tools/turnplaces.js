// tools/turnplaces.js -- the places the turning tower's run passes between the buildings that turn (TOWERS.md A; Evgeni 2026-12-23: "We can't have
// all the level like rotating ... just like some rotation in some bigger paths ... other stuff than towers, some other buildings"). One painter a
// time (Evgeni 2026-12-24, "time moving forward"): harbour 1500, windmills, steam viaduct, iron tower, rooftops,
// city, circuit board, launch, robots, station, moon colony 2085. tools/turntower.js calls paint(kit).
//   A layer (kit.layer) is a depth: it slides at mx of his speed while he runs and climbs my of his climb, stands still while a building turns in
//   front of it, and is gone when its place is over. Ly.at(b, sx, sy) = where a thing is built that stands (sx, sy) from the middle of the view at
//   beat b; Ly.U(b) = the built x in the middle of the view then; Ly.Y(u, sy) = the height for a thing built at x u, as it comes past the middle.
//   Near things (A.near) stand in the world and go by at his own speed. Everything is on B5, behind buildings, rails and ledges, and in colours
//   that lean towards the sky (A.hz), so nothing here reads as play. Nothing red, nothing round of an orb's size.
"use strict";
const { rnd } = require("./turnskins.js");
const Z = "B5";

function harbour(A) {
  const { Q, mix, poly, rect, bar, tri } = A, far = A.layer(0.66, 0.62, 0, 32), mid = A.layer(0.42, 0.42, 0, 32), [f0, f1] = far.span, [m0, m1] = mid.span;
  // the sea falls away as he climbs; islands, sails
  const [, sea] = far.at(0, 0, -72); for (let i = 0; i < 7; i++) rect(f0, sea - (i + 1) * 40, f1, sea - i * 40 + 0.5, mix("#7fc4d8", "#2f7fae", i / 6), Z, 10, far.g);
  for (let i = 0; i < 40; i++) { const v = rnd(i, 1), w = 18 + v * 70, a = f0 + rnd(i, 2) * (f1 - f0); rect(a - w / 2, sea - 8 - v * 200, a + w / 2, sea - 5.5 - v * 197, i % 3 ? "#a9dfe6" : "#fff0c0", Z, 11, far.g); }
  for (let u = f0 + 40, i = 0; u < f1; u += 260 + rnd(i, 4) * 150, i++) { const w = 170 + rnd(i, 5) * 90, h = 30 + rnd(i, 6) * 40; poly([[u - w / 2, sea - 2], [u + w / 2, sea - 2], [u + w * 0.3, sea + h * 0.6], [u + w * 0.08, sea + h], [u - w * 0.12, sea + h * 0.75], [u - w * 0.34, sea + h * 0.35]], "#8db7c4", Z, 9, far.g); }
  for (let i = 0; i < 6; i++) { const u = f0 + (i + 0.6) * (f1 - f0) / 6, y = sea - 22 - (i % 3) * 26, s = 0.8 + (i % 3) * 0.35, g = A.bob(far, 5 + i % 3 * 2, 2 + i * 0.3, 0, 34), sail = ["#ffffff", "#ffe2b4", "#ffd0c4"][i % 3];
    poly([[u - 26 * s, y], [u + 28 * s, y], [u + 18 * s, y - 11 * s], [u - 18 * s, y - 11 * s]], "#5f7ca6", Z, 14, g); bar(u, y, u, y + 58 * s, 2.4, "#5f7ca6", Z, 13, g); poly([[u + 3 * s, y + 5 * s], [u + 30 * s, y + 7 * s], [u + 3 * s, y + 56 * s]], sail, Z, 14, g); poly([[u - 3 * s, y + 5 * s], [u - 22 * s, y + 7 * s], [u - 3 * s, y + 44 * s]], mix(sail, "#7fb4d8", 0.25), Z, 14, g); }
  // the town climbs the hill beside him
  const hill = u => mid.Y(u, -96) + 12 * Math.sin(u / 70), wall = ["#f3d9ba", "#f0c4b4", "#d5e4ee", "#f3deae", "#dccbe6"], roof = ["#c98f86", "#a88fae", "#7f9fc0"];
  for (let u = m0; u < m1; u += 40) { const y = hill(u + 20); rect(u, y - 330, u + 40.5, y, "#9fc9cf", Z, 34, mid.g); rect(u, y - 5, u + 40.5, y, "#bfe0dc", Z, 35, mid.g); }
  for (let u = m0 + 10, i = 0; u < m1; i++) { const w = 46 + rnd(i, 1) * 26, h = 52 + rnd(i, 2) * 46, y = hill(u + w / 2) - 4, c = wall[i % 5], r = roof[i % 3];
    rect(u, y, u + w, y + h, c, Z, 38, mid.g); rect(u + w * 0.72, y, u + w, y + h, mix(c, "#7f8fb8", 0.24), Z, 39, mid.g); poly([[u - 5, y + h], [u + w + 5, y + h], [u + w * 0.72, y + h + 26], [u + w * 0.28, y + h + 26]], r, Z, 40, mid.g);
    for (let k = 0; k < 2; k++) for (let j = 0; j < Math.floor((h - 14) / 26); j++) { const x = u + w * (0.16 + 0.36 * k); rect(x, y + 14 + j * 26, x + w * 0.18, y + 28 + j * 26, "#7d94b8", Z, 41, mid.g); } u += w + (i % 4 === 3 ? 44 : 7); }
}

function windmills(A) {
  const { mix, poly, rect, bar } = A, far = A.layer(0.76, 0.75, 64, 96), mid = A.layer(0.46, 0.5, 64, 96);
  const mill = (Ly, u, y, s, tone, i, z) => { const t = c => mix(c, "#bfe4f0", tone), h = 175 * s, w = 34 * s, hy = y + h + 4 * s; poly([[u - w, y - 160 * s], [u + w, y - 160 * s], [u + w * 0.62, y + h], [u - w * 0.62, y + h]], t("#f4e2cb"), Z, z, Ly.g); poly([[u + w * 0.2, y - 160 * s], [u + w, y - 160 * s], [u + w * 0.62, y + h], [u + w * 0.12, y + h]], t("#cdb9b4"), Z, z + 1, Ly.g);
    poly([[u - w * 0.82, y + h], [u + w * 0.82, y + h], [u + w * 0.5, y + h + 24 * s], [u - w * 0.5, y + h + 24 * s]], t("#8a7fa6"), Z, z + 2, Ly.g); for (const v of [0.28, 0.62]) rect(u - 6 * s, y + h * v, u + 6 * s, y + h * v + 18 * s, t("#6f7fa8"), Z, z + 2, Ly.g);
    const [g, hub] = A.spin(Ly, u, hy, (i % 2 ? -1 : 1) * 32, 60, 98); for (let k = 0; k < 4; k++) { const a = (k * 90 + 20 + i * 25) * Math.PI / 180, e = Math.cos(a), f = Math.sin(a), l = 118 * s, q = 26 * s; bar(u, hy, u + l * e, hy + l * f, 5 * s, t("#7f7396"), Z, z + 4, g);
      poly([[u + l * 0.2 * e, hy + l * 0.2 * f], [u + l * e, hy + l * f], [u + l * e - q * f, hy + l * f + q * e], [u + l * 0.2 * e - q * f, hy + l * 0.2 * f + q * e]], t(k % 2 ? "#e4e8ea" : "#f0d8b8"), Z, z + 3, g); } rect(u - 6 * s, hy - 6 * s, u + 6 * s, hy + 6 * s, t("#7f7396"), Z, z + 5, g); void hub; };
  const ridge = (Ly, dy, col, z, seed) => { const [a, b] = Ly.span; const f = u => Ly.Y(u, dy) + 26 * Math.sin(u / 97 + seed) + 14 * Math.sin(u / 41); for (let u = a; u < b; u += 30) { const y = f(u), y1 = f(u + 30); rect(u, y - 260, u + 30.5, Math.min(y, y1) + 0.5, col, Z, z, Ly.g); poly([[u, Math.min(y, y1)], [u + 30.4, Math.min(y, y1)], y < y1 ? [u + 30.4, y1] : [u, y]], col, Z, z, Ly.g); } };
  ridge(far, -84, "#a5dbe4", 12, 1); ridge(mid, -140, "#7cc3d2", 32, 4);
  const [a, b] = far.span; for (let u = a + 60, i = 0; u < b; u += 170 + rnd(i, 3) * 90, i++) mill(far, u, far.Y(u, -70), 0.5, 0.45, i, 14);
  const [m, n] = mid.span; for (let u = m + 150, i = 0; u < n; u += 330 + rnd(i, 8) * 60, i++) mill(mid, u, mid.Y(u, i % 2 ? -70 : -40), 1.05, 0.2, i + 1, 36);
}

function viaduct(A) {
  const { mix, rect, bar, disk, poly, trg, K, c, xB } = A, far = A.layer(0.8, 0.78, 96, 128), mid = A.layer(0.45, 0.45, 96, 128);
  const arches = (Ly, top, w, deep, col, lit, dark, z) => { const [a, b] = Ly.span, st = 10; for (let u = a; u < b; u += w) { const Y = Ly.Y(u + w / 2, top), Y2 = Ly.Y(u + w * 1.5, top), r = w * 0.38, pier = w * 0.12;
      for (let x = 0; x < w; x += st) { const m = x + st / 2 - w / 2, y = Y + (Y2 - Y) * x / w, in0 = Math.abs(m) < r, low = in0 ? y - 34 - r + Math.sqrt(r * r - m * m) - 0 : y - deep; rect(u + x, low, u + x + st + 0.4, y, col, Z, z, Ly.g); }
      const y0 = Y - 4; rect(u - 0.4, y0 - deep, u + pier * 0.35, y0 - 12, lit, Z, z + 1, Ly.g); rect(u + w - pier * 0.5, y0 - deep, u + w, y0 - 12, dark, Z, z + 1, Ly.g); bar(u, Y + 3, u + w, Y2 + 3, 9, lit, Z, z + 2, Ly.g); bar(u, Y - 9, u + w, Y2 - 9, 3, dark, Z, z + 2, Ly.g); } };
  arches(far, -58, 110, 420, "#eec3a8", "#f8dcc0", "#d8a698", 12); arches(mid, -118, 200, 420, "#dca184", "#f3c9a4", "#b98083", 32);
  // the train crosses on the far one, slowly, with its smoke
  const [u0] = [far.U(100)], n = 6, step = 46; for (let k = 0; k < n; k++) { const u = u0 + 330 - k * step, g = c.group(), G = [far.g, g], y = far.Y(u, -58) + 9, front = k === 0;
    rect(u - 20, y + 4, u + 20, y + (front ? 21 : 26), front ? "#6b5f8c" : ["#8f7fae", "#a98cae"][k % 2], Z, 17, G); if (front) { rect(u - 20, y + 4, u - 5, y + 34, "#6b5f8c", Z, 17, G); rect(u + 8, y + 21, u + 14, y + 34, "#6b5f8c", Z, 17, G); } else for (const q of [-13, -2, 9]) rect(u + q, y + 12, u + q + 6, y + 20, "#ffe6a6", Z, 18, G); for (const q of [-12, 12]) disk(u + q, y + 4, 9, 9, "#574c78", Z, 18, G); bar(u - 24, y + 7, u - 20, y + 7, 3, "#574c78", Z, 17, G);
    if (front) for (let j = 0; j < 7; j++) disk(u - 4 - j * 22, y + 46 + j * 5 + (j % 2) * 4, 22 + j * 6, 15 + j * 3, mix("#ffffff", "#f3c9b8", j / 8), Z, 15, G); trg.push(K.move(xB(98), g, 380, +(far.Y(u0 + 610, -58) - far.Y(u0 + 230, -58)).toFixed(1), +((A.xEndOf(126) - 0) && (c.tAt(xB(126)) - c.tAt(xB(98)))).toFixed(2), 0)); }
  const cols = [["#ffffff", "#f2a36f"], ["#fff0c9", "#7fa3cf"], ["#ffffff", "#b58cc0"]];
  [[101, -250, 70, 1], [110, 240, 96, 0.72], [118, -120, 104, 0.6], [124, 250, 60, 1]].forEach(([b, sx, sy, s], i) => { const Ly = s > 0.9 ? mid : far, [x, y] = Ly.at(b, sx, sy), g = A.bob(Ly, 9, 3.2, 96, 128), [p, q] = cols[i % 3], z = s > 0.9 ? 40 : 20;
    disk(x, y, 88 * s, 96 * s, q, Z, z, g); disk(x, y, 54 * s, 96 * s, p, Z, z + 1, g); disk(x, y, 20 * s, 96 * s, q, Z, z + 2, g); poly([[x - 28 * s, y - 36 * s], [x + 28 * s, y - 36 * s], [x + 9 * s, y - 62 * s], [x - 9 * s, y - 62 * s]], q, Z, z, g); for (const e of [-1, 1]) bar(x + 9 * e * s, y - 62 * s, x + 8 * e * s, y - 78 * s, 1.8, "#8a6f7a", Z, z, g); rect(x - 10 * s, y - 92 * s, x + 10 * s, y - 77 * s, "#8a6f7a", Z, z + 1, g); });
}

function launch(A) {
  const { mix, rect, bar, disk, poly, c, trg, K, xB } = A, far = A.layer(0.78, 0.8, 272, 304), mid = A.layer(0.45, 0.6, 272, 304), [m, n] = mid.span;
  // gantries with lamps that run upwards
  const lamps = [0, 1, 2].map(() => c.hideAtStart(c.group())); for (let b = 272; b < 304; b++) for (let k = 0; k < 3; k++) { if ((b + 0) % 1 === 0) trg.push(K.alpha(xB(b + k / 3), lamps[k], 1, 0.03), K.alpha(xB(b + k / 3 + 0.4), lamps[k], 0, 0.16)); }
  for (let u = m, i = 0; u < n; u += 250, i++) { const y = mid.Y(u + 40, 0), w = 62, s = "#5a4a80", t = "#8a6a9c"; for (const x of [u, u + w]) rect(x - 5, y - 360, x + 5, y + 360, s, Z, 34, mid.g); for (let j = -6; j < 6; j++) { const a = y + j * 60; rect(u, a - 3, u + w, a + 3, s, Z, 34, mid.g); bar(u, a, u + w, a + 60, 4, t, Z, 33, mid.g); bar(u + w, a, u, a + 60, 4, t, Z, 33, mid.g); rect(u - 9, a + 10, u - 4, a + 22, "#ffd98a", Z, 36, [mid.g, lamps[(j + 6) % 3]]); rect(u + w + 4, a + 10, u + w + 9, a + 22, "#ffd98a", Z, 36, [mid.g, lamps[(j + 6) % 3]]); }
    if (i % 2) { const x = u + w + 60, yy = y - 60; rect(x - 32, yy - 200, x + 32, yy, "#73619a", Z, 34, mid.g); disk(x, yy, 64, 44, "#73619a", Z, 34, mid.g); rect(x - 32, yy - 200, x - 20, yy, "#9d86b8", Z, 35, mid.g); for (const q of [-30, -90, -150]) rect(x - 32, yy + q - 6, x + 32, yy + q, "#5a4a80", Z, 36, mid.g); } }
  // one goes up out there, on fire, faster and faster
  for (const [b, sx] of [[274, 60], [284, 120], [294, 40]]) { const [x, y] = far.at(b, sx, -150), g = c.group(), G = [far.g, g], h = "#e9e4f4"; poly([[x - 15, y], [x + 15, y], [x + 15, y + 74], [x + 7, y + 98], [x, y + 108], [x - 7, y + 98], [x - 15, y + 74]], h, Z, 20, G); rect(x + 4, y, x + 15, y + 74, "#b9aed4", Z, 21, G); poly([[x - 15, y + 26], [x - 29, y - 4], [x - 15, y + 4]], "#8f7fb8", Z, 20, G); poly([[x + 15, y + 26], [x + 29, y - 4], [x + 15, y + 4]], "#8f7fb8", Z, 20, G); rect(x - 15, y + 58, x + 15, y + 64, "#6f8fd8", Z, 22, G); rect(x - 5, y + 74, x + 5, y + 86, "#6f8fd8", Z, 22, G);
    poly([[x - 12, y], [x + 12, y], [x, y - 80]], "#ffb04a", Z, 19, G); poly([[x - 7, y], [x + 7, y], [x, y - 46]], "#fff3b8", Z, 20, G); for (let j = 0; j < 9; j++) disk(x + (j % 2 ? 1 : -1) * (4 + j * 3), y - 80 - j * 30, 30 + j * 9, 34 + j * 6, mix("#ffd9a4", "#8a5a7c", j / 9), Z, 18, G); trg.push(K.alpha(-16, g, 0, 0), K.alpha(xB(b - 1), g, 1, 0.2), K.move(xB(b - 1), g, 0, 620, +(c.tAt(xB(b + 9)) - c.tAt(xB(b - 1))).toFixed(2), 2, 2), K.alpha(xB(b + 8.5), g, 0, 0.3)); }
}

// the hull he flies between is blue, so nothing behind it is: the station stays mauve, close to the nebula
function station(A) {
  const { mix, rect, bar, disk, poly } = A, far = A.layer(0.8, 0.7, 336, 368), mid = A.layer(0.46, 0.45, 336, 368), [m, n] = mid.span, [a, b] = far.span;
  const mod = (Ly, u, y, w, h, z, k) => { const t = q => mix(q, "#4b3a86", k); rect(u - w / 2, y - h / 2, u + w / 2, y + h / 2, t("#8e97c6"), Z, z, Ly.g); rect(u - w / 2, y + h * 0.2, u + w / 2, y + h / 2, t("#b4bbe0"), Z, z + 1, Ly.g); rect(u - w / 2, y - h / 2, u + w / 2, y - h * 0.28, t("#6a71a4"), Z, z + 1, Ly.g); for (const s of [-1, 1]) { rect(u + s * (w / 2 + 5) - 5, y - h * 0.36, u + s * (w / 2 + 5) + 5, y + h * 0.36, t("#5a6096"), Z, z, Ly.g); } for (let x = -w / 2 + 16; x < w / 2 - 10; x += 26) rect(u + x, y - 6, u + x + 14, y + 8, (x | 0) % 3 ? t("#ffe3a1") : t("#8fe6ff"), Z, z + 2, Ly.g); };
  const panel = (Ly, u, y, w, h, z, k) => { rect(u - w / 2, y - h / 2, u + w / 2, y + h / 2, mix("#7a4f9e", "#4b3a86", k), Z, z, Ly.g); for (let i = 1; i < 5; i++) rect(u - w / 2 + i * w / 5 - 1, y - h / 2, u - w / 2 + i * w / 5 + 1, y + h / 2, mix("#a878c4", "#4b3a86", k), Z, z + 1, Ly.g); rect(u - w / 2, y - 1, u + w / 2, y + 1, mix("#a878c4", "#4b3a86", k), Z, z + 1, Ly.g); };
  for (let u = a, i = 0; u < b; u += 300, i++) { const y = far.Y(u, i % 2 ? 84 : -70); mod(far, u, y, 96, 34, 14, 0.66); for (const s of [-1, 1]) { bar(u + s * 58, y, u + s * 84, y, 4, "#5c5a94", Z, 13, far.g); panel(far, u + s * 114, y, 60, 46, 14, 0.7); } }
  for (let u = m, i = 0; u < n; u += 420, i++) { const lo = i % 2, y = mid.Y(u + 100, lo ? -112 : 118); bar(u - 210, y, u + 210, mid.Y(u + 310, lo ? -112 : 118) * 0 + y, 6, "#5f4f92", Z, 32, mid.g); for (let x = -210; x < 210; x += 30) bar(u + x, y - 12, u + x + 30, y + 12, 2.6, "#5f4f92", Z, 31, mid.g); for (const s of [-1, 1]) bar(u - 210, y + s * 13, u + 210, y + s * 13, 3.5, "#6d5b9e", Z, 32, mid.g);
    mod(mid, u, y, 170, 64, 34, 0.6); for (const s of [-1, 1]) { const x = u + s * 150; bar(x, y - 90, x, y + 90, 5, "#5f4f92", Z, 33, mid.g); panel(mid, x, y + 66, 84, 66, 34, 0.5); panel(mid, x, y - 66, 84, 66, 34, 0.5); }
    const d = lo ? 1 : -1, g = A.sway(mid, u + 40, y + d * 32, 22, 3.4, 336, 368); bar(u + 40, y + d * 32, u + 40, y + d * 54, 4, "#6d5b9e", Z, 36, g); poly([[u + 12, y + d * 74], [u + 68, y + d * 74], [u + 54, y + d * 54], [u + 26, y + d * 54]], "#8f84bc", Z, 37, g); bar(u + 40, y + d * 70, u + 40, y + d * 92, 2.6, "#8f84bc", Z, 36, g); }
}

// ---- the shared things: roofs with chimneys and lit windows, balloons, a row of ground
// a house u..u + w that stands on nothing: its wall runs down out of the view
const house = (A, Ly, u, y, w, h, q, z, i) => { const { rect, poly } = A, g = Ly.g; rect(u, y - 420, u + w, y, q.wall, Z, z, g); rect(u + w * 0.74, y - 420, u + w, y, q.side, Z, z + 1, g); rect(u - 4, y - 5, u + w + 4, y + 1, q.lit, Z, z + 2, g);
  poly([[u - 2, y + 1], [u + w + 2, y + 1], [u + w - w * 0.13, y + h], [u + w * 0.13, y + h]], q.roof, Z, z + 1, g); rect(u + w * 0.1, y + h - 1, u + w * 0.9, y + h + 4, q.lit, Z, z + 2, g);
  const n = Math.max(1, Math.round(w / 46)); for (let k = 0; k < n; k++) { const x = u + (k + 0.5) * w / n; rect(x - 7, y + 5, x + 7, y + h * 0.62, q.lit, Z, z + 3, g); rect(x - 4.5, y + 7, x + 4.5, y + h * 0.56, q.lamp, Z, z + 4, g); for (let j = 0; j < 4; j++) rect(x - 5, y - 40 - j * 46, x + 5, y - 18 - j * 46, rnd(i, k, j) < 0.35 ? q.lamp : q.dark, Z, z + 3, g); }
  const cx = u + w * (i % 2 ? 0.24 : 0.7); rect(cx - 9, y + h * 0.5, cx + 9, y + h + 24, q.side, Z, z, g); rect(cx - 11, y + h + 22, cx + 11, y + h + 27, q.lit, Z, z + 1, g); for (const s of [-5, 5]) rect(cx + s - 2.5, y + h + 27, cx + s + 2.5, y + h + 36, q.dark, Z, z, g); };
const houses = (A, Ly, dy, q, z, seed, w0 = 84) => { const [a, b] = Ly.span; for (let u = a, i = 0; u < b; i++) { const w = w0 * (0.85 + rnd(i, seed) * 0.6), step = Math.round(rnd(i, seed, 2) * 3) * 12; house(A, Ly, u, Ly.Y(u + w / 2, dy) + step, w - 3, 34 + (i % 3) * 5, q, z, i + seed); u += w; } };
const balloon = (A, Ly, x, y, s, q, p, z, b0, b1) => { const { disk, poly, bar, rect } = A, g = A.bob(Ly, 9, 3.2, b0, b1); disk(x, y, 88 * s, 96 * s, q, Z, z, g); disk(x, y, 54 * s, 96 * s, p, Z, z + 1, g); disk(x, y, 20 * s, 96 * s, q, Z, z + 2, g); poly([[x - 28 * s, y - 36 * s], [x + 28 * s, y - 36 * s], [x + 9 * s, y - 62 * s], [x - 9 * s, y - 62 * s]], q, Z, z, g); for (const e of [-1, 1]) bar(x + 9 * e * s, y - 62 * s, x + 8 * e * s, y - 78 * s, 1.8, "#8a6f7a", Z, z, g); rect(x - 10 * s, y - 92 * s, x + 10 * s, y - 77 * s, "#8a5f6a", Z, z + 1, g); };
const go = (A, g, b0, b1, dx, dy) => A.trg.push(A.K.move(A.xB(b0), g, dx, dy, +(A.c.tAt(A.xB(b1)) - A.c.tAt(A.xB(b0))).toFixed(2), 0));

// 1889: one great tower of iron, new that year. He climbs beside it from its feet to its lamp, over the roofs of the town
function ironTower(A) {
  const { rect, bar, poly, disk } = A, far = A.layer(0.8, 0.72, 128, 160), mid = A.layer(0.93, 0.5, 128, 160);
  houses(A, far, -150, { wall: "#e3a183", side: "#cf8a7a", roof: "#a9738a", lit: "#f7c79a", lamp: "#ffe9ac", dark: "#b87a80" }, 12, 3, 70);
  const u = mid.at(144, 0, 0)[0], lo = mid.at(128, 0, -330)[1], hi = mid.at(160, 0, 150)[1], H = hi - lo, N = 15, g = mid.g, C = "#8f5a5c", D = "#7a4a58", LIT = "#c98a6c", out = v => 24 + 270 * Math.exp(-3.1 * v), leg = v => 30 + 62 * Math.pow(1 - v, 2), inn = v => Math.max(0, out(v) - leg(v) * 1.15);
  rect(u - 420, lo - 400, u + 420, lo, D, Z, 20, g);
  for (let i = 0; i < N; i++) { const v0 = i / N, v1 = (i + 1) / N, y0 = lo + v0 * H, y1 = lo + v1 * H, o0 = out(v0), o1 = out(v1), i0 = inn(v0), i1 = inn(v1), w = 7 - 3 * v0, one = i0 < 9;
    for (const s of [-1, 1]) { const a0 = u + s * o0, a1 = u + s * o1, c0 = u + s * i0, c1 = u + s * i1; bar(a0, y0, c1, y1, w * 0.5, D, Z, 21, g); bar(c0, y0, a1, y1, w * 0.5, D, Z, 21, g); bar(a1, y1, c1, y1, w * 0.6, C, Z, 22, g); bar(a0, y0, a1, y1, w, s < 0 ? LIT : C, Z, 24, g); if (!one) bar(c0, y0, c1, y1, w * 0.8, C, Z, 23, g); }
    if (one) { bar(u - o0, y0, u + o1, y1, w * 0.5, D, Z, 21, g); bar(u + o0, y0, u - o1, y1, w * 0.5, D, Z, 21, g); } }
  // the arch between its feet, three floors with lamps, a flag and the lamp at the top
  const ay = lo + 6, ar = inn(0.04); for (let k = 0; k < 14; k++) { const p = k / 14 * Math.PI, q = (k + 1) / 14 * Math.PI; for (const [r, w, col] of [[1, 7, C], [0.88, 3, LIT]]) bar(u + ar * r * Math.cos(p), ay + ar * 0.62 * r * Math.sin(p), u + ar * r * Math.cos(q), ay + ar * 0.62 * r * Math.sin(q), w, col, Z, 25, g); }
  for (const v of [0.27, 0.53, 0.86]) { const y = lo + v * H, w = out(v) + 16; rect(u - w, y - 8, u + w, y + 8, C, Z, 26, g); rect(u - w - 5, y + 6, u + w + 5, y + 11, LIT, Z, 27, g); for (let x = -w + 8; x <= w - 6; x += 22) rect(u + x - 3, y - 4, u + x + 3, y + 2, "#ffe2a0", Z, 27, g); }
  rect(u - 17, hi, u + 17, hi + 30, C, Z, 26, g); rect(u - 11, hi + 8, u + 11, hi + 24, "#fff0c0", Z, 27, g); poly([[u - 21, hi + 30], [u + 21, hi + 30], [u, hi + 54]], D, Z, 26, g); rect(u - 2, hi + 50, u + 2, hi + 120, D, Z, 25, g); const f = A.sway(mid, u, hi + 112, 6, 1.2, 128, 160); poly([[u, hi + 119], [u + 46, hi + 112], [u + 46, hi + 94], [u, hi + 98]], "#ffe2a0", Z, 27, f);
  for (const [b, sx, sy, s, p, q] of [[136, -255, 60, 0.6, "#ffe2b8", "#c58aa0"], [152, 262, 40, 0.75, "#fff0d0", "#b57f9c"]]) { const [x, y] = far.at(b, sx, sy); balloon(A, far, x, y, s, q, p, 18, 128, 160); } void disk;
}

// 1908: over the roofs of the same town, among the first things that fly
function rooftops(A) {
  const { rect, bar, poly, disk, c } = A, far = A.layer(0.8, 0.7, 160, 184), mid = A.layer(0.5, 0.45, 160, 184);
  houses(A, far, -86, { wall: "#c9687c", side: "#b75a78", roof: "#a4527c", lit: "#dc8486", lamp: "#ffc98a", dark: "#a4507a" }, 12, 5, 74);
  houses(A, mid, -158, { wall: "#9a4a70", side: "#833f6a", roof: "#6d3a6c", lit: "#bd6a7e", lamp: "#ffd98a", dark: "#74386a" }, 32, 8, 150);
  // an airship crosses, two flying machines overtake him
  { const [x, y] = far.at(171, 120, 96), g = c.group(), G = [far.g, g], hull = "#e9a08c", lit = "#f7c2a0", dk = "#b8688a"; disk(x, y, 250, 66, hull, Z, 22, G); disk(x - 4, y + 9, 226, 40, lit, Z, 23, G); for (const [u, h] of [[-60, 28], [0, 33], [60, 28]]) bar(x + u, y - h, x + u, y + h, 2, dk, Z, 24, G); poly([[x - 98, y + 6], [x - 142, y + 34], [x - 142, y + 4]], dk, Z, 21, G); poly([[x - 98, y - 6], [x - 142, y - 34], [x - 142, y - 4]], dk, Z, 21, G);
    rect(x - 34, y - 46, x + 34, y - 33, "#7a4470", Z, 24, G); for (const u of [-24, -8, 8, 24]) rect(x + u - 4, y - 43, x + u + 4, y - 37, "#ffe0a0", Z, 25, G); go(A, g, 158, 186, -250, 18); }
  for (const [b, sy, s] of [[163, 92, 1], [174, -84, 0.8]]) { const [x, y] = far.at(b + 3, -470, sy), g = c.group(), G = [far.g, g], w = "#ffe3bd", k = "#6d3a6c"; poly([[x + 30 * s, y + 5 * s], [x + 30 * s, y - 6 * s], [x - 34 * s, y - 1 * s], [x - 34 * s, y + 4 * s]], k, Z, 27, G); for (const v of [14, -7]) rect(x - 6 * s, y + v * s, x + 26 * s, y + (v + 4) * s, w, Z, 28, G); for (const v of [0, 18]) bar(x + v * s, y - 5 * s, x + v * s, y + 15 * s, 1.8, k, Z, 27, G); poly([[x - 34 * s, y + 3 * s], [x - 42 * s, y + 15 * s], [x - 28 * s, y + 3 * s]], w, Z, 28, G); rect(x + 31 * s, y - 11 * s, x + 33.5 * s, y + 11 * s, w, Z, 28, G);
    go(A, g, b, b + 9, 1050, 40); }
  { const [x, y] = mid.at(178, 250, 100); balloon(A, mid, x, y, 1, "#b56a9a", "#ffd9a8", 40, 160, 184); }
}

// 1931: towers of stone and light that step back as they rise
function city(A) {
  const { rect, poly, mix } = A, far = A.layer(0.8, 0.78, 184, 200), mid = A.layer(0.55, 0.6, 184, 200);
  const tower = (Ly, u, y, w, h, tone, z, i) => { const t = q => mix(q, "#8a4a86", tone), g = Ly.g, S = [[1, 0, 0.56], [0.7, 0.56, 0.82], [0.42, 0.82, 1]]; for (const [f, a, b] of S) { const W = w * f / 2, y0 = a ? y + h * a : y - 380, y1 = y + h * b; rect(u - W, y0, u + W, y1, t("#4b3a72"), Z, z, g); rect(u - W, y0, u - W * 0.62, y1, t("#6d5490"), Z, z + 1, g); rect(u - W - 2, y1 - 5, u + W + 2, y1, t("#d79a6a"), Z, z + 3, g);
      const n = Math.max(2, Math.round(W * 2 / 19)); for (let k = 0; k < n; k++) { const x = u - W + (k + 0.5) * 2 * W / n; rect(x - 3.4, y0 + 6, x + 3.4, y1 - 10, t("#352a5c"), Z, z + 2, g); for (let v = Math.max(y0 + 12, y - 190); v < y1 - 22; v += 22) if (rnd(i * 7 + k, Math.round(v / 22)) < 0.42) rect(x - 3.4, v, x + 3.4, v + 11, t("#ffd98a"), Z, z + 3, g); } }
    if (i % 2) { poly([[u - w * 0.21, y + h], [u + w * 0.21, y + h], [u, y + h + w * 0.8]], t("#d79a6a"), Z, z + 1, g); rect(u - 1.6, y + h + w * 0.7, u + 1.6, y + h + w * 1.2, t("#ffe3a1"), Z, z + 1, g); } else for (const s of [-1, 1]) rect(u + s * w * 0.12 - 2, y + h, u + s * w * 0.12 + 2, y + h + 26, t("#6d5490"), Z, z + 1, g); };
  const [a, b] = far.span; for (let u = a, i = 0; u < b; u += 92, i++) tower(far, u, far.Y(u, -90), 74, 110 + rnd(i, 3) * 120, 0.55, 12, i); const [m, n] = mid.span; for (let u = m + 40, i = 0; u < n; u += 250, i++) tower(mid, u, mid.Y(u, -120), 116, 170 + rnd(i, 6) * 90, 0.12, 32, i + 1);
}

// 1984: into the machine. Buses of copper on a green board, chips that think, and the count down to the new thousand
function board(A) {
  const { Q, mix, rect, bar, c, trg, K, xB } = A, far = A.layer(0.8, 0.75, 232, 272), mid = A.layer(0.5, 0.5, 232, 272), [a, b] = far.span, cu = "#1f7466", lo = "#195a56";
  for (let r = 0; r < 8; r++) { let u = a, v = 0; for (let i = 0; u < b; i++) { const L = 70 + rnd(i, r) * 150, y = far.Y(u, -230 + r * 66) + v, u1 = u + L, col = r % 3 ? lo : cu; const y1 = far.Y(u1, -230 + r * 66) + v; bar(u, y, u1, y1, 4, col, Z, 12, far.g); if (i % 3 === 1) { rect(u - 6, y - 6, u + 6, y + 6, cu, Z, 13, far.g); rect(u - 2.5, y - 2.5, u + 2.5, y + 2.5, "#0c2a30", Z, 14, far.g); } const nv = (rnd(i, r, 3) < 0.5 ? -1 : 1) * 22 * (v ? 0 : 1); const y2 = far.Y(u1 + 22, -230 + r * 66) + nv; bar(u1 - 1, y1, u1 + 23, y2, 4, col, Z, 12, far.g); v = nv; u = u1 + 22; } }
  const lamps = [0, 1, 2].map(() => c.group()); lamps.forEach((g, k) => { trg.push(K.alpha(-16, g, k ? 0.15 : 1, 0)); for (let q = 232 + k; q < 272; q += 3) trg.push(K.alpha(xB(q), g, 1, 0.05), K.alpha(xB(q + 1), g, 0.15, 0.3)); });
  const [m, n] = mid.span; for (let u = m + 80, i = 0; u < n; u += 285, i++) { const y = mid.Y(u, i % 2 ? 96 : -104), w = i % 3 ? 74 : 98, h = 44, g = mid.g; for (let x = -w + 12; x < w - 4; x += 21) for (const s of [-1, 1]) { rect(u + x - 4, y + (s < 0 ? -h - 15 : h), u + x + 4, y + (s < 0 ? -h : h + 15), "#4a9a86", Z, 33, g); } rect(u - w, y - h, u + w, y + h, "#103239", Z, 34, g); rect(u - w, y + h - 6, u + w, y + h, "#1d5558", Z, 35, g); rect(u - w + 8, y - h + 8, u - w + 20, y - h + 20, "#1d5558", Z, 35, g);
    for (let k = 0; k < 3; k++) rect(u - w * 0.55, y + 14 - k * 14, u + w * (0.5 - 0.22 * ((k + i) % 3)), y + 18 - k * 14, "#2c7a74", Z, 35, g); for (let k = 0; k < 3; k++) rect(u + w - 40 + k * 11, y - h + 9, u + w - 33 + k * 11, y - h + 16, "#a8ffd8", Z, 36, [g, lamps[(k + i) % 3]]); }
  // three, two, one: written large behind him before the start
  const GL = require("./glyphs.js"); [["3", 265.5], ["2", 267.5], ["1", 269.5]].forEach(([t, bt]) => { const x = xB(bt) + 40, y = A.camC(x) + 26; for (const [col, z, lit] of [["#20605e", 50, 0], ["#c8ffe6", 52, 1]]) { const g = c.hideAtStart(c.group()); if (!lit) trg.push(K.alpha(xB(264.6), g, 1, 0.4)); A.out.push(...GL.text(x, y, t, { h: 150, style: "block", ch: Q.C(col), layer: -5, z, g })); if (lit) { trg.push(K.alpha(xB(bt), g, 1, 0.04), K.alpha(xB(bt + 1.4), g, 0, 0.05)); } else trg.push(K.alpha(-16, g, 0, 0), K.alpha(xB(bt - 3), g, 1, 0.5)); } });
}

// 2046: they fly with him. A great robot keeps level with him on its own fire, small ones behind it
function robots(A) {
  const { mix, rect, bar, poly, c, trg, K, xB } = A, mid = A.layer(0.965, 0.93, 304, 336), far = A.layer(0.88, 0.85, 304, 336), h = "#7a74ae", lit = "#9d98cc", dk = "#5d5890", ink = "#3c3a6c";
  const box = (x, y, w, h2, col, z, g, r = 8) => { rect(x - w + r, y - h2, x + w - r, y + h2, col, Z, z, g); rect(x - w, y - h2 + r, x + w, y + h2 - r, col, Z, z, g); for (const s of [-1, 1]) for (const t of [-1, 1]) poly([[x + s * (w - r), y + t * h2], [x + s * w, y + t * (h2 - r)], [x + s * (w - r), y + t * (h2 - r)]], col, Z, z, g); };
  const blink = c.group(); trg.push(K.alpha(-16, blink, 1, 0)); for (const b of [307, 311.5, 315, 321, 325.5, 331]) trg.push(K.alpha(xB(b), blink, 0, 0.04), K.alpha(xB(b + 0.35), blink, 1, 0.06));
  const robot = (Ly, x, y, s, k, z, g, big) => { const t = q => mix(q, "#3f3f7c", k), H = t(h), L = t(lit), D = t(dk), I = t(ink), B = (dx, dy, w, h2, col, zz, r, q = g) => box(x + dx * s, y + dy * s, w * s, h2 * s, col, z + zz, q, r * s);
    // arms that swing a little, each about its shoulder
    for (const e of [-1, 1]) { const q = big ? A.sway(Ly, x + e * 86 * s, y + 30 * s, 9, 1.6 + 0.1 * e, 304, 336) : g; B(e * 98, 18, 15, 34, H, 0, 8, q); B(e * 98, -34, 11, 26, D, 0, 5, q); for (const f of [-1, 1]) poly([[x + (e * 98 + f * 4) * s, y - 58 * s], [x + (e * 98 + f * 16) * s, y - 70 * s], [x + (e * 98 + f * 11) * s, y - 90 * s], [x + (e * 98 + f * 5) * s, y - 72 * s]], L, Z, z + 1, q); B(e * 84, 34, 13, 13, L, 1, 5); }
    B(0, 0, 74, 58, H, 2, 14); B(-58, 0, 8, 42, L, 3, 4); B(48, 0, 22, 50, D, 3, 10); B(0, -72, 40, 16, D, 1, 6); B(0, 64, 20, 12, D, 1, 3);
    B(0, 112, 58, 40, H, 2, 14); B(-42, 112, 7, 28, L, 3, 3); B(4, 112, 44, 22, I, 4, 8); for (const e of [-1, 1]) B(4 + e * 20, 112, 8, 10, t("#ffd9a0"), 5, 3, big ? [].concat(g, blink) : g); B(0, 160, 3, 12, D, 1, 1); B(0, 174, 6, 6, t("#ffd9a0"), 2, 2);
    if (big) { B(0, 2, 34, 26, I, 4, 6); for (let i = 0; i < 5; i++) rect(x + (-26 + i * 11) * s, y - 16 * s, x + (-19 + i * 11) * s, y + (-8 + 22 * rnd(i, 4)) * s, "#8fd8d0", Z, z + 5, g); for (const e of [-1, 1]) for (const f of [-1, 1]) B(e * 58, f * 44, 3, 3, L, 6, 1); } };
  const [x, y] = mid.at(320, 6, 4), g = A.bob(mid, 9, 1.6, 304, 336), foot = y - 88; robot(mid, x, y, 1, 0, 24, g, true);
  // its fire: three lengths that take turns on the half beat
  const F = [0, 1, 2].map(() => c.group()); F.forEach((q, k) => { for (const e of [-20, 20]) for (const [ww, len, col, z] of [[17, 88 + k * 26, "#f08a5a", 20], [11, 60 + k * 18, "#ffc46a", 21], [6, 34 + k * 10, "#fff1c4", 22]]) poly([[x + e - ww, foot], [x + e + ww, foot], [x + e + (k - 1) * 7, foot - len]], col, Z, z, g.concat(q)); });
  F.forEach((q, k) => { trg.push(K.alpha(-16, q, k ? 0 : 1, 0)); for (let b = 304, i = 0; b < 337; b += 0.5, i++) { const on = i % 3 === k, was = (i + 2) % 3 === k; if (on || was) trg.push(K.alpha(xB(b), q, on ? 1 : 0, 0.1)); } });
  for (const [sx, sy, s] of [[-296, 92, 0.3], [288, -92, 0.36], [-262, -120, 0.24]]) { const [u, v] = far.at(320, sx, sy), G = A.bob(far, 7, 1.9 + s, 304, 336); robot(far, u, v, s, 0.55, 12, G, false); poly([[u - 12 * s * 2, v - 86 * s], [u + 12 * s * 2, v - 86 * s], [u, v - 170 * s]], mix("#f08a5a", "#3f3f7c", 0.35), Z, 11, G); } void bar;
}

// 2085: domes with gardens under them, needles with a landing plate, on rocks that float below the moon
function colony(A) {
  const { mix, rect, poly, bar } = A, far = A.layer(0.8, 0.8, 368, 401), mid = A.layer(0.5, 0.62, 368, 401), half = (x, y, r, q = 1, n = 14) => Array.from({ length: n + 1 }, (_, i) => [x + r * Math.cos(i / n * Math.PI), y + r * q * Math.sin(i / n * Math.PI)]);
  const rock = (Ly, u, y, w, col, lit, z) => { poly([[u - w / 2, y], [u + w / 2, y], [u + w * 0.3, y - w * 0.22], [u + w * 0.06, y - w * 0.52], [u - w * 0.14, y - w * 0.36], [u - w * 0.36, y - w * 0.18]], col, Z, z, Ly.g); rect(u - w / 2, y - 5, u + w / 2, y + 4, lit, Z, z + 1, Ly.g); };
  const dome = (Ly, u, y, r, k, z) => { const t = q => mix(q, "#5a56a0", k), g = Ly.g; poly(half(u, y, r), t("#6f86d0"), Z, z, g); poly(half(u, y, r - 4), t("#4a5cae"), Z, z + 1, g); for (const [d, h] of [[-0.5, 0.36], [-0.18, 0.62], [0.16, 0.48], [0.48, 0.3]]) { rect(u + r * (d - 0.11), y, u + r * (d + 0.11), y + r * h, t("#c3cdf2"), Z, z + 2, g); for (let v = 8; v < r * h - 6; v += 12) rect(u + r * d - 3, y + v, u + r * d + 3, y + v + 5, t("#ffd98a"), Z, z + 3, g); } for (let i = 2; i < 5; i++) { const a = (i * 24 + 24) / 57.3, b = (i * 24 + 42) / 57.3; bar(u + r * 0.82 * Math.cos(a), y + r * 0.82 * Math.sin(a), u + r * 0.82 * Math.cos(b), y + r * 0.82 * Math.sin(b), Math.max(2, r * 0.05), t("#b9d8ff"), Z, z + 4, g); } rect(u - r - 5, y - 3, u + r + 5, y + 5, t("#aeb6e6"), Z, z + 5, g); };
  const needle = (Ly, u, y, h, w, k, z) => { const t = q => mix(q, "#5a56a0", k), g = Ly.g; poly([[u - w, y], [u + w, y], [u + w * 0.35, y + h], [u - w * 0.35, y + h]], t("#8f98d6"), Z, z, g); poly([[u - w, y], [u - w * 0.4, y], [u - w * 0.1, y + h], [u - w * 0.35, y + h]], t("#c3cdf2"), Z, z + 1, g); poly([[u - w * 3.4, y + h * 0.72], [u + w * 3.4, y + h * 0.72], [u + w * 2.2, y + h * 0.72 - w * 1.2], [u - w * 2.2, y + h * 0.72 - w * 1.2]], t("#7d86c8"), Z, z + 2, g); rect(u - w * 3.4, y + h * 0.72, u + w * 3.4, y + h * 0.72 + 3.5, t("#e6ecff"), Z, z + 3, g); for (const d of [-2, -0.7, 0.7, 2]) rect(u + d * w - 2, y + h * 0.72 - w * 0.8, u + d * w + 2, y + h * 0.72 - w * 0.35, t("#ffd98a"), Z, z + 3, g); rect(u - 1.2, y + h, u + 1.2, y + h + w * 2.6, t("#c3cdf2"), Z, z, g); };
  const [a, b] = far.span; for (let u = a + 40, i = 0; u < b; u += 250, i++) { const y = far.Y(u, i % 2 ? 26 : -84); rock(far, u, y, 130, "#4a4690", "#6660a8", 12); dome(far, u - 18, y, 34, 0.55, 14); needle(far, u + 40, y, 78, 5, 0.55, 14); }
  const [m, n] = mid.span; for (let u = m + 160, i = 0; u < n; u += 400, i++) { const y = mid.Y(u, i % 2 ? -20 : -104); rock(mid, u, y, 290, "#3f3a78", "#7a72b4", 32); dome(mid, u - 62, y, 62, 0.25, 34); dome(mid, u + 104, y, 32, 0.25, 34); needle(mid, u + 36, y, 168, 9, 0.25, 40); }
}

// what holds the ledges between the buildings: a post down from each floor ledge, a rod up from each roof ledge, in the colour of the place
const POST = [["#7f97b4", 0, 32], ["#86b6cc", 64, 96], ["#b98083", 96, 128], ["#8f5a5c", 128, 160], ["#833f6a", 160, 184], ["#5a4682", 184, 200], ["#1f7466", 232, 272], ["#6a5890", 272, 304], ["#5d5890", 304, 336], ["#6a71a4", 336, 368], ["#6660a8", 368, 399]];
function posts(A) { for (const [col, b0, b1] of POST) for (const p of A.P.pads) { if (p.slide || p.land || p.x0 < A.xB(b0) - 40 || p.x1 > A.xB(b1) - 20) continue; const w = p.x1 - p.x0, d = p.dir, n = w < 100 ? [0.5] : w < 260 ? [0.18, 0.82] : [0.1, 0.5, 0.9]; for (const f of n) { const x = p.x0 + f * w, y0 = p.y - d * 18, y1 = p.y - d * 420; A.rect(x - 4.5, Math.min(y0, y1), x + 4.5, Math.max(y0, y1), col, Z, 52); A.rect(x - 4.5, Math.min(y0, y1), x - 1.5, Math.max(y0, y1), A.mix(col, "#ffffff", 0.22), Z, 53); if (w >= 100) A.bar(x, p.y - d * 58, x + (f < 0.5 ? 1 : f > 0.5 ? -1 : 0) * 34, p.y - d * 22, 5, col, Z, 52); } } }

const PLACES = [[0, 32, harbour], [64, 96, windmills], [96, 128, viaduct], [128, 160, ironTower], [160, 184, rooftops], [184, 200, city], [232, 272, board], [272, 304, launch], [304, 336, robots], [336, 368, station], [368, 401, colony]];
function paint(A) { for (const [b0, b1, fn] of PLACES) if (A.vis(b0 - 6, b1 + 4)) fn(A); posts(A); }
module.exports = { paint, PLACES };
