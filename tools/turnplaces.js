// tools/turnplaces.js -- the places the turning tower's run passes between the buildings that turn (TOWERS.md A; Evgeni 2026-12-23: "We can't have
// all the level like rotating ... just like some rotation in some bigger paths ... other stuff than towers, some other buildings"). One painter a
// place: harbour, windmills, viaduct, lantern forest, clockwork, launch, station, star castle. tools/turntower.js calls paint(kit).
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

function forest(A) {
  const { mix, rect, bar, poly } = A, far = A.layer(0.78, 0.7, 160, 200), mid = A.layer(0.45, 0.42, 160, 200);
  const trunk = (Ly, u, w, col, lit, z) => { const y = Ly.Y(u, 0), n = 5, H = 760; for (let j = 0; j < n; j++) { const y0 = y - H / 2 + j * H / n, v = w * (1.25 - 0.1 * j); rect(u - v / 2, y0, u + v / 2, y0 + H / n + 0.5, col, Z, z, Ly.g); rect(u - v / 2, y0, u - v * 0.26, y0 + H / n + 0.5, lit, Z, z + 1, Ly.g); }
    for (let j = 0; j < 7; j++) { const yy = y - 300 + j * 92 + rnd(u | 0, j) * 40; rect(u - w * 0.05 + rnd(j, u | 0) * w * 0.2, yy, u + w * 0.01 + rnd(j, u | 0) * w * 0.2, yy + 44, mix(col, "#4a2450", 0.2), Z, z + 1, Ly.g); }
    for (const s of [-1, 1]) for (const v of [0, 1]) { const yy = y + (v ? 150 : -120) + rnd(u | 0, s + 3 + v) * 70; bar(u + s * w * 0.4, yy, u + s * (w * 0.5 + 62), yy + 34, 9, col, Z, z, Ly.g); bar(u + s * (w * 0.5 + 58), yy + 32, u + s * (w * 0.5 + 100), yy + 74, 5.5, col, Z, z, Ly.g); } };
  const [a, b] = far.span; for (let u = a, i = 0; u < b; u += 100 + rnd(i, 3) * 60, i++) trunk(far, u, 34 + rnd(i, 4) * 16, "#bb5f7c", "#d07c84", 12);
  const [m, n] = mid.span, T = []; for (let u = m + 60, i = 0; u < n; u += 235 + rnd(i, 3) * 40, i++) { trunk(mid, u, 74, "#94486f", "#b0607a", 32); T.push(u); }
  T.forEach((u, i) => { const y = mid.Y(u, i % 2 ? 30 : -52), wood = "#8c4a72", warm = "#ffcf73";
    rect(u - 70, y - 7, u + 70, y, wood, Z, 38, mid.g); for (const s of [-1, 1]) bar(u + s * 60, y - 5, u + s * 28, y - 40, 5, wood, Z, 37, mid.g);
    rect(u - 46, y, u + 46, y + 54, "#b56a7c", Z, 38, mid.g); rect(u + 20, y, u + 46, y + 54, "#a05a75", Z, 39, mid.g); poly([[u - 62, y + 52], [u + 62, y + 52], [u + 12, y + 90], [u - 12, y + 90]], "#7d4070", Z, 40, mid.g); rect(u - 34, y + 18, u - 16, y + 40, warm, Z, 41, mid.g); rect(u - 4, y, u + 14, y + 34, wood, Z, 41, mid.g); rect(u + 25, y + 18, u + 39, y + 40, warm, Z, 41, mid.g); for (const x of [-25, 32]) rect(u + x - 1, y + 18, u + x + 1, y + 40, wood, Z, 42, mid.g);
    // a rope bridge to the next, and lanterns that hang from it
    const v = T[i + 1]; if (v) { const y1 = mid.Y(v, (i + 1) % 2 ? 30 : -52), N = 9, P = k => { const t = k / N; return [u + 70 + (v - u - 140) * t, y + (y1 - y) * t - 4 - 26 * 4 * t * (1 - t)]; }; for (let k = 0; k < N; k++) { const p = P(k), q = P(k + 1); bar(p[0], p[1], q[0], q[1], 4.5, wood, Z, 38, mid.g); bar(p[0], p[1] + 20, q[0], q[1] + 20, 2, wood, Z, 38, mid.g); rect(p[0] - 1, p[1], p[0] + 1, p[1] + 20, wood, Z, 38, mid.g); }
      for (const k of [2, 6]) { const p = P(k), g = A.sway(mid, p[0], p[1], 9, 1.7 + k * 0.07, 160, 200); rect(p[0] - 1, p[1] - 16, p[0] + 1, p[1], wood, Z, 42, g); rect(p[0] - 9, p[1] - 40, p[0] + 9, p[1] - 17, "#ff9f52", Z, 43, g); rect(p[0] - 5.5, p[1] - 37, p[0] + 5.5, p[1] - 20, "#ffe7a3", Z, 44, g); rect(p[0] - 11, p[1] - 18, p[0] + 11, p[1] - 14.5, wood, Z, 44, g); } } });
}

function clockwork(A) {
  const { Q, mix, rect, bar, disk, poly, c, trg, K, xB } = A, far = A.layer(0.8, 0.75, 232, 272), mid = A.layer(0.48, 0.5, 232, 272);
  const gear = (Ly, u, y, r, col, lit, z, dps) => { const [g] = A.spin(Ly, u, y, dps, 226, 274), n = Math.round(r / 9); for (let k = 0; k < n; k++) { const a = k / n * 2 * Math.PI; bar(u + (r - 6) * Math.cos(a), y + (r - 6) * Math.sin(a), u + (r + 12) * Math.cos(a), y + (r + 12) * Math.sin(a), r * 0.3, col, Z, z, g); }
    disk(u, y, 2 * r, 2 * r, col, Z, z + 1, g); disk(u, y, 1.62 * r, 1.62 * r, lit, Z, z + 2, g); disk(u, y, 1.5 * r, 1.5 * r, mix(col, "#1b1736", 0.45), Z, z + 3, g); for (let k = 0; k < 3; k++) { const a = k * Math.PI / 3; bar(u - r * 0.8 * Math.cos(a), y - r * 0.8 * Math.sin(a), u + r * 0.8 * Math.cos(a), y + r * 0.8 * Math.sin(a), r * 0.17, col, Z, z + 4, g); } rect(u - r * 0.2, y - r * 0.2, u + r * 0.2, y + r * 0.2, lit, Z, z + 5, g); };
  const [a, b] = far.span; for (let u = a, i = 0; u < b; u += 118, i++) { const r = 46 + (i % 3) * 14; gear(far, u, far.Y(u, (i % 2 ? 1 : -1) * (62 + rnd(i, 1) * 30)), r, "#3b3468", "#4a4280", 12, (i % 2 ? 1 : -1) * 1500 / r); }
  const [m, n] = mid.span; for (let u = m, i = 0; u < n; u += 265, i++) { const x = u + 120, r = 92 + (i % 2) * 22; gear(mid, x, mid.Y(x, i % 2 ? 128 : -120), r, "#54437a", "#8a6a86", 30, (i % 2 ? 1 : -1) * 2400 / r); }
  // beams and pendulums that beat the time
  for (let u = m; u < n; u += 265) { const y = mid.Y(u, 0); rect(u - 11, y - 330, u + 11, y + 330, "#2d264e", Z, 38, mid.g); rect(u - 11, y - 330, u - 6, y + 330, "#463c70", Z, 39, mid.g); }
  for (let i = 0, u = m + 238; u < n; u += 530, i++) { const y = mid.Y(u, 190), g = A.sway(mid, u, y, 24, 2 * A.PERIOD, 230, 272, true); bar(u, y, u, y - 150, 5, "#8a6a86", Z, 40, g); poly([[u - 34, y - 150], [u + 34, y - 150], [u + 22, y - 176], [u, y - 186], [u - 22, y - 176]], "#7a5f88", Z, 41, g); poly([[u - 26, y - 154], [u + 26, y - 154], [u + 17, y - 172], [u, y - 179], [u - 17, y - 172]], "#96748c", Z, 42, g); }
  // three, two, one: written large behind him before the start
  const GL = require("./glyphs.js"); [["3", 265.5], ["2", 267.5], ["1", 269.5]].forEach(([t, bt]) => { const x = xB(bt) + 40, y = A.camC(x) + 26; for (const [col, z, lit] of [["#4a4280", 50, 0], ["#ffe3a1", 52, 1]]) { const g = lit ? c.hideAtStart(c.group()) : c.group(); A.out.push(...GL.text(x, y, t, { h: 150, style: "block", ch: Q.C(col), layer: -5, z, g })); if (lit) { trg.push(K.alpha(xB(bt), g, 1, 0.04), K.alpha(xB(bt + 1.4), g, 0, 0.05)); } else trg.push(K.alpha(-16, g, 0, 0), K.alpha(xB(bt - 3), g, 1, 0.5)); } });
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

function castle(A) {
  const { mix, rect, poly, bar } = A, far = A.layer(0.8, 0.8, 368, 401), mid = A.layer(0.5, 0.62, 368, 401);
  const spire = (Ly, u, y, w, h, k, z, i) => { const t = q => mix(q, "#5a56a0", k); rect(u - w / 2, y, u + w / 2, y + h, t("#8d86c0"), Z, z, Ly.g); rect(u - w / 2, y, u - w * 0.28, y + h, t("#b2abdc"), Z, z + 1, Ly.g); rect(u - w * 0.62, y + h - 8, u + w * 0.62, y + h, t("#b2abdc"), Z, z + 1, Ly.g); poly([[u - w * 0.64, y + h], [u + w * 0.64, y + h], [u, y + h + w * 1.7]], t("#5f6cc0"), Z, z + 1, Ly.g); poly([[u - w * 0.64, y + h], [u - w * 0.2, y + h], [u, y + h + w * 1.7]], t("#8791dc"), Z, z + 2, Ly.g);
    for (let v = 22, j = 0; v < h - 26; v += 40, j++) rect(u - w * 0.1 + (j % 2 ? 4 : -4), y + v, u + w * 0.12 + (j % 2 ? 4 : -4), y + v + w * 0.4, t("#ffe3a1"), Z, z + 2, Ly.g); const fy = y + h + w * 1.7, g = A.sway(Ly, u, fy + 14, 7, 1.1 + i % 3 * 0.1, 368, 398); bar(u, fy - 3, u, fy + 24, 2.2, t("#b2abdc"), Z, z, Ly.g); poly([[u, fy + 24], [u + 26, fy + 19], [u + 26, fy + 12], [u, fy + 9]], t("#ffd07a"), Z, z, g); };
  const rock = (Ly, u, y, w, col, lit, z) => { poly([[u - w / 2, y], [u + w / 2, y], [u + w * 0.3, y - w * 0.22], [u + w * 0.06, y - w * 0.52], [u - w * 0.14, y - w * 0.36], [u - w * 0.36, y - w * 0.18]], col, Z, z, Ly.g); rect(u - w / 2, y - 5, u + w / 2, y + 4, lit, Z, z + 1, Ly.g); };
  const [a, b] = far.span; for (let u = a + 40, i = 0; u < b; u += 250, i++) { const y = far.Y(u, i % 2 ? 26 : -84); rock(far, u, y, 130, "#4a4690", "#6660a8", 12); spire(far, u - 26, y, 22, 46, 0.6, 14, i); spire(far, u + 8, y, 28, 74, 0.6, 14, i + 1); spire(far, u + 42, y, 18, 34, 0.6, 14, i + 2); }
  const [m, n] = mid.span; for (let u = m + 160, i = 0; u < n; u += 400, i++) { const y = mid.Y(u, i % 2 ? -20 : -104), g = null; void g; rock(mid, u, y, 270, "#3f3a78", "#7a72b4", 32); [[-96, 32, 60], [-54, 40, 118], [0, 52, 86], [52, 40, 140], [98, 30, 70]].forEach(([d, w, h], j) => spire(mid, u + d, y, w, h, 0.3, 34 + (j % 2) * 4, i + j)); }
}

// what holds the ledges between the buildings: a post down from each floor ledge, a rod up from each roof ledge, in the colour of the place
const POST = [["#7f97b4", 0, 32], ["#86b6cc", 64, 96], ["#b98083", 96, 128], ["#8c4a72", 160, 200], ["#463c70", 232, 272], ["#6a5890", 272, 304], ["#6a71a4", 336, 368], ["#6660a8", 368, 399]];
function posts(A) { for (const [col, b0, b1] of POST) for (const p of A.P.pads) { if (p.x0 < A.xB(b0) - 40 || p.x1 > A.xB(b1) - 20) continue; const w = p.x1 - p.x0, d = p.dir, n = w < 100 ? [0.5] : w < 260 ? [0.18, 0.82] : [0.1, 0.5, 0.9]; for (const f of n) { const x = p.x0 + f * w, y0 = p.y - d * 18, y1 = p.y - d * 420; A.rect(x - 4.5, Math.min(y0, y1), x + 4.5, Math.max(y0, y1), col, Z, 52); A.rect(x - 4.5, Math.min(y0, y1), x - 1.5, Math.max(y0, y1), A.mix(col, "#ffffff", 0.22), Z, 53); if (w >= 100) A.bar(x, p.y - d * 58, x + (f < 0.5 ? 1 : f > 0.5 ? -1 : 0) * 34, p.y - d * 22, 5, col, Z, 52); } } }

const PLACES = [[0, 32, harbour], [64, 96, windmills], [96, 128, viaduct], [160, 200, forest], [232, 272, clockwork], [272, 304, launch], [336, 368, station], [368, 401, castle]];
function paint(A) { for (const [b0, b1, fn] of PLACES) if (A.vis(b0 - 6, b1 + 4)) fn(A); posts(A); }
module.exports = { paint, PLACES };
