// tools/dollrooms.js -- the rooms of a doll house, each hand drawn on one slot of a cutaway tower (tools/dollhouse.js, TOWERS.md).
//   ROOMS[kind](R)              the back wall and what stands before it.  R = room({ Q, x0, x1, y0, y1, z, zo, groups, part })
//   PADS[kind](R, a, b, y, dir, tags)   the piece of furniture he runs on (dir 1) or under (dir -1) from a to b, its face at y
// R draws with rect / tri / poly / bar / disk / ribbon (x, y in the world), order 1..60 inside the room, and `tag`:
//   "back" = the far wall (it shifts a little with the camera, that gives the room its depth), or a part name R.part gave a group of its own.
// The same painter draws a room that stays and one that is only a drawer sliding away. Colours: the back wall is dim and quiet, what he
// stands on has the one bright edge, red is left to what kills.
"use strict";
const { mix, rng } = require("./brush.js");
const INK = "#15122b";
function room({ Q, x0, x1, y0, y1, z, zo, groups = [], back, live }) {
  const R = { Q, x0, x1, y0, y1, w: x1 - x0, h: y1 - y0, live, parts: {} }, g = tag => groups.concat(tag === "back" ? [back] : tag && R.parts[tag] ? [R.parts[tag]] : []).filter(v => v != null);
  R.rect = (a, b, c, d, col, o, tag, q) => Q.rect(a, b, c, d, col, z, zo + o, g(tag), q); R.disk = (x, y, w, h, col, o, tag) => Q.disk(x, y, w, h, col, z, zo + o, g(tag));
  R.tri = (a, b, y, h, col, o, tag, lean) => Q.tri(a, b, y, h, col, z, zo + o, g(tag), lean); R.poly = (p, col, o, tag, q) => Q.poly(p, col, z, zo + o, g(tag), q);
  R.bar = (a, b, c, d, w, col, o, tag) => Q.bar(a, b, c, d, w, col, z, zo + o, g(tag)); R.ribbon = (f, a, b, s, w, col, o, tag) => Q.ribbon(f, a, b, s, w, col, z, zo + o, g(tag));
  // a box with an ink outline; a ring of bars; a row of n things
  R.box = (a, b, c, d, col, o, tag, e = 2.5) => { R.rect(a - e, b - e, c + e, d + e, INK, o, tag); R.rect(a, b, c, d, col, o + 1, tag); };
  R.ring = (x, y, rx, ry, w, col, o, tag, n = 14, t0 = 0, t1 = 2 * Math.PI) => { for (let i = 0; i < n; i++) { const p = t0 + (t1 - t0) * (i - 0.06) / n, q = t0 + (t1 - t0) * (i + 1.06) / n; R.bar(x + rx * Math.cos(p), y + ry * Math.sin(p), x + rx * Math.cos(q), y + ry * Math.sin(q), w, col, o, tag); } };
  R.wall = (col, dark) => { R.rect(x0 - 14, y0 - 12, x1 + 14, y1 + 12, col, 1, "back"); if (dark) R.rect(x0 - 14, y0 - 12, x1 + 14, y0 + 78, dark, 2, "back"); };
  // a lamp hanging from the ceiling, and the soft cone under it
  R.lamp = (x, len, col, tag) => { const y = y1 - 16 - len; R.bar(x, y1 - 10, x, y + 12, 2.5, INK, 34, tag); R.poly([[x - 21, y - 3], [x + 21, y - 3], [x + 8, y + 15], [x - 8, y + 15]], INK, 35, tag); R.poly([[x - 17, y], [x + 17, y], [x + 6, y + 13], [x - 6, y + 13]], col, 36, tag); R.disk(x, y - 3, 15, 11, "#fff3c4", 37, tag); };
  R.night = (a, b, c, d, moon) => { const n = 5; for (let i = 0; i < n; i++) R.rect(a, b + (d - b) * i / n, c, b + (d - b) * (i + 1) / n + 0.5, mix("#4b4a8e", "#1a2050", i / (n - 1)), 5, "back"); if (moon) { R.disk(moon[0], moon[1], moon[2], moon[2], "#f7ecc9", 6, "back"); R.disk(moon[0] + moon[2] * 0.2, moon[1] + moon[2] * 0.12, moon[2] * 0.8, moon[2] * 0.8, "#25295f", 7, "back"); } };
  return R;
}
const ROOMS = {
  kitchen(R) {
    const { x0, x1, y0, y1 } = R, W = "#43909a", T = "#54a1a9"; R.wall(W, "#2f7480");
    for (let y = y0 + 88; y < y1; y += 24) R.rect(x0 - 14, y, x1 + 14, y + 2, T, 3, "back"); for (let x = x0 + 20, i = 0; x < x1; x += 40, i++) R.rect(x, y0 + 80, x + 2, y1 + 6, T, 3, "back"); R.rect(x0 - 14, y0 + 76, x1 + 14, y0 + 83, "#5b98a4", 4, "back");
    // the window over the sink, with short curtains
    const wx = x0 + 470; R.rect(wx - 66, y0 + 92, wx + 66, y1 - 26, "#7fb0b6", 4, "back"); R.night(wx - 58, y0 + 100, wx + 58, y1 - 34, [wx + 28, y1 - 62, 26]); R.rect(wx - 2.5, y0 + 98, wx + 2.5, y1 - 32, "#7fb0b6", 8, "back"); R.rect(wx - 60, y0 + 134, wx + 60, y0 + 138, "#7fb0b6", 8, "back");
    for (const s of [-1, 1]) R.poly([[wx + s * 68, y1 - 24], [wx + s * 14, y1 - 24], [wx + s * 36, y1 - 58], [wx + s * 68, y1 - 86]], "#d9a066", 9, "back"); R.rect(wx - 74, y1 - 27, wx + 74, y1 - 21, INK, 10, "back");
    // fridge, stove hood, a rail with pans
    R.box(x0 + 44, y0 + 8, x0 + 122, y0 + 172, "#8fb7b8", 12); R.rect(x0 + 44, y0 + 112, x0 + 122, y0 + 115, INK, 14); R.rect(x0 + 108, y0 + 122, x0 + 113, y0 + 152, "#e6f1e8", 14); R.rect(x0 + 108, y0 + 72, x0 + 113, y0 + 104, "#e6f1e8", 14); R.rect(x0 + 47, y0 + 10, x0 + 56, y0 + 170, "#a9cbca", 14);
    R.poly([[x0 + 214, y1 - 92], [x0 + 336, y1 - 92], [x0 + 300, y1 - 42], [x0 + 250, y1 - 42]], INK, 12); R.poly([[x0 + 220, y1 - 89], [x0 + 330, y1 - 89], [x0 + 297, y1 - 44], [x0 + 253, y1 - 44]], "#6f98a0", 13); R.rect(x0 + 255, y1 - 44, x0 + 295, y1, "#56808a", 12); R.rect(x0 + 212, y1 - 97, x0 + 338, y1 - 90, "#d9e4da", 14);
    const rx = x0 + 600; R.bar(rx, y1 - 38, rx + 180, y1 - 38, 4, INK, 14); [[22, 34, "#c9803f"], [68, 26, "#a9b9c0"], [112, 38, "#c9803f"], [156, 24, "#a9b9c0"]].forEach(([d, s, c], i) => { const t = R.live ? "pan" + i : null; if (t) R.part(t); R.bar(rx + d, y1 - 38, rx + d, y1 - 70, 3.5, INK, 15, t); R.disk(rx + d, y1 - 70 - s / 2, s + 5, s + 5, INK, 15, t); R.disk(rx + d, y1 - 70 - s / 2, s, s, c, 16, t); R.disk(rx + d - s * 0.12, y1 - 70 - s * 0.4, s * 0.55, s * 0.55, mix(c, "#ffffff", 0.3), 17, t); });
    R.disk(x0 + 850, y1 - 62, 52, 52, INK, 12, "back"); R.disk(x0 + 850, y1 - 62, 45, 45, "#f1e6cc", 13, "back"); R.bar(x0 + 850, y1 - 62, x0 + 850, y1 - 46, 3, INK, 14, "back"); R.bar(x0 + 850, y1 - 62, x0 + 861, y1 - 68, 3, INK, 14, "back");
    R.lamp(x0 + 390, 34, "#ffb84d", "lamp");
  },
  tank(R) {
    const { x0, x1, y0, y1 } = R, n = 9, r = rng(4); for (let i = 0; i < n; i++) R.rect(x0 - 14, y0 - 12 + (R.h + 24) * i / n, x1 + 14, y0 - 12 + (R.h + 24) * (i + 1) / n + 0.5, mix("#0f3a6e", "#2f8fb8", i / (n - 1)), 1, "back");
    for (const [a, w] of [[130, 60], [330, 90], [610, 70], [800, 40]]) R.poly([[x0 + a, y1 + 4], [x0 + a + w, y1 + 4], [x0 + a + w - 90, y0], [x0 + a - 120, y0]], "#7fd0e0", 3, "back", { opacity: 0.13 });
    // hills of rock, a sunken arch, a castle
    R.poly([[x0 - 14, y0 - 10], [x0 + 330, y0 - 10], [x0 + 250, y0 + 40], [x0 + 170, y0 + 52], [x0 + 90, y0 + 92], [x0 + 30, y0 + 84], [x0 - 14, y0 + 104]], "#1d4f82", 4, "back"); R.poly([[x0 + 560, y0 - 10], [x1 + 14, y0 - 10], [x1 + 14, y0 + 96], [x1 - 60, y0 + 70], [x1 - 150, y0 + 78], [x1 - 250, y0 + 34], [x1 - 330, y0 + 30]], "#1d4f82", 4, "back");
    const cx = x0 + 440, S = "#285f92"; for (const [d, w, h] of [[-62, 34, 112], [62, 34, 96], [0, 100, 60]]) { R.rect(cx + d - w / 2, y0 - 10, cx + d + w / 2, y0 + h, S, 5, "back"); for (let i = -1; i <= 1; i++) if (w < 50 || i) R.rect(cx + d + i * w * 0.36 - 5, y0 + h, cx + d + i * w * 0.36 + 5, y0 + h + 9, S, 5, "back"); } R.disk(cx, y0 + 18, 38, 62, "#123f70", 6, "back"); for (const d of [-62, 62]) R.rect(cx + d - 4, y0 + 64, cx + d + 4, y0 + 82, "#8fe0e0", 7, "back");
    // weed: long blades that sway
    [[70, 118, 0], [92, 150, 1], [118, 96, 0], [560, 110, 1], [582, 142, 0], [606, 90, 1], [880, 130, 0], [902, 100, 1]].forEach(([d, h, k], i) => { const t = R.live ? "weed" + k : null; if (t && !R.parts[t]) R.part(t); const c = i % 2 ? "#1f8f8a" : "#2bb39a", x = x0 + d; let a = [x, y0 - 4]; for (let j = 1; j <= 5; j++) { const b = [x + 9 * Math.sin(j * 1.5 + i), y0 - 4 + h * j / 5]; R.bar(...a, ...b, 11 - j * 1.5, c, 9, t); a = b; } });
    // fish: two that swim across
    const fish = (t, x, y, s, c) => { R.poly([[x + 24 * s, y], [x + 10 * s, y + 13 * s], [x - 10 * s, y + 11 * s], [x - 22 * s, y], [x - 10 * s, y - 11 * s], [x + 10 * s, y - 12 * s]], c, 12, t); R.poly([[x - 18 * s, y], [x - 36 * s, y + 13 * s], [x - 31 * s, y], [x - 36 * s, y - 13 * s]], mix(c, "#ffffff", 0.25), 12, t); R.rect(x - 1 * s, y - 10 * s, x + 4 * s, y + 10 * s, mix(c, "#ffffff", 0.55), 13, t); R.disk(x + 14 * s, y + 3 * s, 6 * s, 6 * s, INK, 14, t); };
    if (R.live) { R.part("fishA"); R.part("fishB"); } fish(R.live && "fishA", x0 + 190, y1 - 62, 0.85, "#e9b44c"); fish(R.live && "fishA", x0 + 132, y1 - 86, 0.6, "#e9b44c"); fish(R.live && "fishB", x0 + 330, y0 + 118, 0.9, "#c98be0");
    if (R.live) R.part("bubbles"); for (const [d, y, s] of [[-14, 30, 9], [-6, 58, 12], [-16, 88, 8], [-4, 118, 14]]) { R.disk(cx + 118 + d, y0 + y, s, s, "#bff0f2", 15, R.live && "bubbles"); R.disk(cx + 118 + d, y0 + y, s - 3.5, s - 3.5, "#3a8fb4", 16, R.live && "bubbles"); }
    R.rect(x0 - 14, y1 - 26, x1 + 14, y1 - 22, "#bff0f2", 18, "back");
  },
  library(R) {
    const { x0, x1, y0, y1 } = R, r = rng(R.live ? 21 : 33), COL = ["#7d3f55", "#8f5f45", "#45658a", "#5c4d85", "#a8794a", "#3f6f7d", "#70405f"]; R.wall("#3a2438");
    // cases of books from wall to wall, a posts every 135
    for (let c = 0; c < 7; c++) { const a = x0 + c * R.w / 7, b = a + R.w / 7; R.rect(a - 5, y0 - 12, a + 5, y1 + 12, "#6a4040", 6, "back"); R.rect(a - 5, y0 - 12, a - 2, y1 + 12, "#865447", 7, "back");
      for (let s = 0; s < 4; s++) { const y = y0 + 4 + s * R.h / 4; R.rect(a, y - 7, b, y, "#6a4040", 6, "back"); R.rect(a, y - 2, b, y, "#865447", 7, "back"); let x = a + 7; if (c === 3 && s > 0) continue; while (x < b - 18) { const w = 9 + r() * 9, h = 27 + r() * 17; if (r() < 0.1) { R.poly([[x, y], [x + 10, y], [x + 24, y + 34], [x + 15, y + 37]], COL[Math.floor(r() * 7)], 4, "back"); x += 27; continue; } const k = COL[Math.floor(r() * 7)]; R.rect(x, y, x + w - 1, y + h, k, 3, "back"); if (r() < 0.45) R.rect(x + 1, y + h - 9, x + w - 2, y + h - 6, "#d9b36a", 4, "back"); x += w; } } }
    // the middle case is a tall window seat
    const wx = x0 + R.w / 2; R.rect(wx - 56, y0 + 62, wx + 56, y1 - 14, "#865447", 4, "back"); R.night(wx - 47, y0 + 70, wx + 47, y1 - 22, [wx - 16, y1 - 66, 34]); for (const d of [-16, 16]) R.rect(wx + d - 1.5, y0 + 68, wx + d + 1.5, y1 - 20, "#865447", 9, "back"); R.rect(wx - 50, y0 + 128, wx + 50, y0 + 131, "#865447", 9, "back");
    // a ladder on its rail, a globe
    const lx = x0 + 196; R.bar(x0, y1 - 30, x1, y1 - 30, 3.5, "#d9b36a", 11); for (const d of [0, 30]) R.bar(lx + d - 22, y0, lx + d + 10, y1 - 30, 5, "#b98352", 12); for (let i = 1; i < 8; i++) { const k = i / 8, x = lx - 22 + 32 * k, y = y0 + (R.h - 30) * k; R.bar(x, y, x + 30, y, 4, "#b98352", 12); }
    R.lamp(x0 + 330, 22, "#5fc79a", "lamp"); R.lamp(x0 + 742, 22, "#5fc79a", "lamp");
  },
  greenhouse(R) {
    const { x0, x1, y0, y1 } = R, n = 7; for (let i = 0; i < n; i++) R.rect(x0 - 14, y0 - 12 + (R.h + 24) * i / n, x1 + 14, y0 - 12 + (R.h + 24) * (i + 1) / n + 0.5, mix("#4a9a68", "#1c6272", i / (n - 1)), 1, "back");
    R.disk(x0 + 640, y0 + 150, 96, 96, "#58a08c", 2, "back"); R.disk(x0 + 640, y0 + 150, 72, 72, "#f4ecd0", 3, "back"); R.disk(x0 + 628, y0 + 160, 16, 14, "#dccfae", 4, "back"); R.disk(x0 + 656, y0 + 138, 11, 10, "#dccfae", 4, "back");
    // glass and iron: posts, a rail, arches
    const F = "#8fc4c0"; for (let c = 0; c <= 7; c++) { const a = x0 + c * R.w / 7; R.rect(a - 3, y0 - 12, a + 3, y1 + 12, F, 8, "back"); if (c < 7) { const m = a + R.w / 14, q = R.w / 14; R.ring(m, y1 - 68, q, 56, 3.5, F, 8, "back", 8, 0, Math.PI); R.poly([[a + 18, y0 + 90], [a + 34, y0 + 90], [a + 64, y0 + 160], [a + 48, y0 + 160]], "#bfe6e0", 5, "back", { opacity: 0.12 }); } } R.rect(x0 - 14, y0 + 78, x1 + 14, y0 + 84, F, 8, "back");
    // big leaves from the bottom, two shades, swaying
    const leaf = (x, y, l, a, w, c, t, o) => { const u = [Math.cos(a), Math.sin(a)], v = [-u[1], u[0]], p = (k, s) => [x + u[0] * l * k + v[0] * w * s, y + u[1] * l * k + v[1] * w * s]; R.poly([p(0, 0), p(0.3, 0.8), p(0.62, 0.9), p(1, 0), p(0.62, -0.9), p(0.3, -0.8)], c, o, t); R.bar(...p(0, 0), ...p(0.94, 0), 2, mix(c, "#ffffff", 0.3), o + 1, t); };
    [[96, 0], [300, 1], [510, 0], [736, 1], [896, 0]].forEach(([d, k]) => { const t = R.live ? "leaf" + k : null; if (t && !R.parts[t]) R.part(t); const x = x0 + d, y = y0 - 6; for (const [a, l, c] of [[2.7, 62, "#1f7a74"], [0.45, 66, "#1f7a74"], [2.15, 92, "#2a9a86"], [1.0, 88, "#2a9a86"], [1.57, 104, "#39b795"]]) leaf(x, y, l, a, l * 0.19, c, t, 12); });
    // baskets hanging from the roof, with flowers that open as he comes past
    [[190, 40], [420, 26], [826, 34]].forEach(([d, l], i) => { const x = x0 + d, y = y1 - 20 - l, t = "bloom" + i; for (const s of [-15, 15]) R.bar(x, y1 - 10, x + s, y, 2, INK, 16); R.poly([[x - 21, y + 3], [x + 21, y + 3], [x + 13, y - 17], [x - 13, y - 17]], INK, 17); R.poly([[x - 18, y], [x + 18, y], [x + 11, y - 14], [x - 11, y - 14]], "#c98a5a", 18); for (const [a, c] of [[-2.5, "#39b795"], [-0.6, "#39b795"], [-1.9, "#2a9a86"], [-1.2, "#2a9a86"]]) leaf(x + Math.cos(a) * 12, y, 34, a, 6, c, null, 15); if (R.live) R.part(t); for (const [dx, dy, c] of [[-12, 6, "#ff9ad0"], [3, 11, "#ffd27a"], [15, 4, "#ff9ad0"]]) { for (let k = 0; k < 5; k++) { const q = k / 5 * 2 * Math.PI + 0.3; R.disk(x + dx + 5 * Math.cos(q), y + dy + 5 * Math.sin(q), 8, 8, c, 19, R.live && t); } R.disk(x + dx, y + dy, 6, 6, "#fff6d8", 20, R.live && t); } });
  },
  bedroom(R) {
    const { x0, x1, y0, y1 } = R; R.wall("#865296", "#6a3f82"); for (let x = x0 + 8, i = 0; x < x1; x += 32, i++) R.rect(x, y0 + 80, x + 14, y1 + 12, "#945ea2", 3, "back"); R.rect(x0 - 14, y0 + 76, x1 + 14, y0 + 83, "#a58fd6", 4, "back");
    const wx = x0 + 300; R.rect(wx - 72, y0 + 92, wx + 72, y1 - 20, "#cbb6ee", 5, "back"); R.night(wx - 63, y0 + 100, wx + 63, y1 - 29, [wx - 22, y1 - 62, 38]); R.rect(wx - 2.5, y0 + 98, wx + 2.5, y1 - 26, "#cbb6ee", 8, "back"); for (const s of [-1, 1]) { R.poly([[wx + s * 90, y1 - 12], [wx + s * 40, y1 - 12], [wx + s * 60, y0 + 124], [wx + s * 72, y0 + 86], [wx + s * 92, y0 + 86]], "#e58fb8", 9, "back"); R.poly([[wx + s * 90, y1 - 12], [wx + s * 74, y1 - 12], [wx + s * 80, y0 + 88], [wx + s * 92, y0 + 86]], "#c26f9f", 10, "back"); } R.bar(wx - 100, y1 - 12, wx + 100, y1 - 12, 5, INK, 11, "back");
    // wardrobe with one door ajar, pictures, a kite
    const wa = x0 + 40; R.box(wa, y0 + 6, wa + 104, y1 - 30, "#8f6fb8", 12); R.rect(wa + 50, y0 + 8, wa + 54, y1 - 32, INK, 14); for (const d of [10, 62]) { R.rect(wa + d, y0 + 24, wa + d + 32, y0 + 88, "#7a5ca3", 14); R.rect(wa + d, y0 + 100, wa + d + 32, y1 - 44, "#7a5ca3", 14); } R.disk(wa + 45, y0 + 94, 6, 6, "#ffd98a", 15); R.disk(wa + 59, y0 + 94, 6, 6, "#ffd98a", 15);
    const pic = (x, y, w, h, c, fn) => { R.rect(x - w / 2 - 5, y - h / 2 - 5, x + w / 2 + 5, y + h / 2 + 5, "#e8c987", 12, "back"); R.rect(x - w / 2, y - h / 2, x + w / 2, y + h / 2, c, 13, "back"); fn(x, y); };
    pic(x0 + 470, y1 - 78, 70, 52, "#f0b48a", (x, y) => { R.tri(x - 34, x + 14, y - 26, 34, "#7d5a99", 14, "back", 0.5); R.tri(x - 6, x + 35, y - 26, 24, "#9a6fae", 15, "back", 0.4); R.disk(x + 18, y + 10, 13, 13, "#fff0c0", 14, "back"); }); pic(x0 + 562, y1 - 66, 40, 50, "#7fb8d8", (x, y) => { R.poly([[x - 13, y - 8], [x + 13, y - 8], [x + 8, y - 17], [x - 8, y - 17]], "#8a4f5f", 14, "back"); R.tri(x - 10, x + 11, y - 5, 24, "#fff4e0", 14, "back", 0.4); });
    const kx = x0 + 760, ky = y1 - 66; if (R.live) R.part("kite"); R.poly([[kx, ky + 34], [kx + 24, ky + 4], [kx, ky - 30], [kx - 24, ky + 4]], INK, 15, R.live && "kite"); R.poly([[kx, ky + 30], [kx + 20, ky + 4], [kx, ky + 4]], "#ffc65c", 16, R.live && "kite"); R.poly([[kx, ky + 30], [kx - 20, ky + 4], [kx, ky + 4]], "#5fc7e0", 16, R.live && "kite"); R.poly([[kx, ky - 25], [kx + 20, ky + 4], [kx, ky + 4]], "#e58fb8", 16, R.live && "kite"); R.poly([[kx, ky - 25], [kx - 20, ky + 4], [kx, ky + 4]], "#ffc65c", 16, R.live && "kite"); { let a = [kx, ky - 30]; for (let i = 1; i < 6; i++) { const b = [kx + 9 * Math.sin(i * 1.6), ky - 30 - i * 13]; R.bar(...a, ...b, 2.5, "#f4e6ff", 15, R.live && "kite"); a = b; } }
    R.lamp(x0 + 650, 30, "#ff9fc0", "lamp");
  },
  attic(R) {
    const { x0, x1, y0, y1 } = R; R.wall("#6e4c3c"); for (let y = y0 + 6; y < y1 + 8; y += 26) R.rect(x0 - 14, y, x1 + 14, y + 2, "#5e3f33", 2, "back"); for (let i = 0; i < 24; i++) { const x = x0 + (i * 211) % R.w, y = y0 + 8 + ((i * 7) % 8) * 26; R.rect(x, y, x + 2, y + 24, "#5e3f33", 2, "back"); }
    // the round window with the moon behind it
    const wx = x0 + 420, wy = y0 + 122; R.disk(wx, wy, 132, 132, "#d9b076", 4, "back"); R.disk(wx, wy, 116, 116, "#2a3478", 5, "back"); R.disk(wx + 16, wy + 8, 62, 62, "#f7ecc9", 6, "back"); R.disk(wx + 6, wy + 18, 12, 10, "#e0d2aa", 7, "back"); R.disk(wx + 28, wy - 4, 9, 8, "#e0d2aa", 7, "back"); R.rect(wx - 2.5, wy - 60, wx + 2.5, wy + 60, "#d9b076", 8, "back"); R.rect(wx - 60, wy - 2.5, wx + 60, wy + 2.5, "#d9b076", 8, "back");
    // timbers
    for (const a of [130, 640]) { for (const s of [-1, 1]) { R.bar(x0 + a + 80 + s * 150, y0 - 4, x0 + a + 80, y1 + 6, 17, INK, 10); R.bar(x0 + a + 80 + s * 150, y0 - 4, x0 + a + 80, y1 + 6, 12, "#9a7050", 11); R.bar(x0 + a + 78 + s * 150, y0 - 2, x0 + a + 78, y1 + 8, 3, "#c89a68", 12); } R.box(x0 + a - 20, y0 + 134, x0 + a + 180, y0 + 146, "#9a7050", 13); }
    // old things: a rocking horse, a dress form, boxes, a cobweb in the corner
    for (const [a, b, w, h, c] of [[20, 0, 70, 52, "#a8845f"], [28, 54, 50, 40, "#8f6f5a"], [868, 0, 66, 60, "#a8845f"]]) { R.box(x0 + a, y0 + b, x0 + a + w, y0 + b + h, c, 15); R.rect(x0 + a + w / 2 - 5, y0 + b, x0 + a + w / 2 + 5, y0 + b + h, mix(c, "#ffffff", 0.25), 17); }
    const m = x0 + 548; R.bar(m, y0, m, y0 + 50, 5, INK, 14); R.poly([[m - 19, y0 + 46], [m + 19, y0 + 46], [m + 11, y0 + 74], [m + 21, y0 + 104], [m + 6, y0 + 116], [m - 6, y0 + 116], [m - 21, y0 + 104], [m - 11, y0 + 74]], INK, 14); R.poly([[m - 16, y0 + 49], [m + 16, y0 + 49], [m + 8, y0 + 74], [m + 17, y0 + 102], [m + 5, y0 + 112], [m - 5, y0 + 112], [m - 17, y0 + 102], [m - 8, y0 + 74]], "#c98fa6", 15);
    for (const [k, s] of [[x0 + 4, 1], [x1 - 4, -1]]) { for (const a of [0.1, 0.5, 0.95, 1.4]) R.bar(k, y1 - 14, k + s * 70 * Math.cos(a), y1 - 14 - 70 * Math.sin(a), 1.6, "#a9a5d0", 16); for (const q of [26, 46, 64]) { const p = [0.1, 0.5, 0.95, 1.4].map(a => [k + s * q * Math.cos(a), y1 - 14 - q * Math.sin(a)]); for (let i = 0; i < 3; i++) R.bar(...p[i], ...p[i + 1], 1.6, "#a9a5d0", 16); } }
    R.lamp(x0 + 300, 20, "#ffc65c", "lamp");
  },
};
// what he runs on. t = tag of its own part (it gives under him), the last 30 units under the face are the solid ones
const slab = (R, a, b, y, d, top, body, h, t, o = 40) => { const q = (u, v) => [Math.min(y - d * u, y - d * v), Math.max(y - d * u, y - d * v)]; let p = q(-2.5, h + 2.5); R.rect(a - 2.5, p[0], b + 2.5, p[1], INK, o, t); p = q(0, h); R.rect(a, p[0], b, p[1], body, o + 1, t); p = q(0, 7); R.rect(a, p[0], b, p[1], top, o + 2, t); p = q(7, 9.5); R.rect(a, p[0], b, p[1], INK, o + 2, t); };
const legs = (R, a, b, y, y0, col, t) => { if (y - 30 - y0 < 4) return; for (const x of [a + 9, b - 9]) { R.rect(x - 7, y0 - 6, x + 7, y - 28, INK, 38, t); R.rect(x - 4.5, y0 - 6, x + 4.5, y - 28, col, 39, t); } };
const PADS = {
  kitchen(R, a, b, y, d, t) { slab(R, a, b, y, d, "#fff3d6", "#7fb3b0", 28, t); const n = Math.max(1, Math.round((b - a) / 44)), w = (b - a) / n; for (let i = 0; i < n; i++) { const x = a + i * w; R.rect(x + 4, y - 25, x + w - 4, y - 13, "#9acac4", 43, t); R.rect(x + w / 2 - 7, y - 18, x + w / 2 + 7, y - 15, INK, 44, t); } legs(R, a, b, y, R.y0, "#7fb3b0", t); },
  library(R, a, b, y, d, t) { if (d > 0) { slab(R, a, b, y, d, "#ffdc9a", "#5a3548", 28, t); const r = rng(Math.round(a)), C = ["#d98a5f", "#6fa6c9", "#b98bd9", "#e0b35c"]; for (let x = a + 5; x < b - 12;) { const w = 7 + r() * 7; R.rect(x, y - 27, x + w - 1.2, y - 13 - r() * 3, C[Math.floor(r() * 4)], 43, t); x += w; } legs(R, a, b, y, R.y0, "#5a3548", t); }
    else { slab(R, a, b, y, d, "#ffdc9a", "#b98352", 14, t); for (const x of [a + 12, b - 12]) R.rect(x - 3, y + 14, x + 3, R.y1 - 10, "#d9b36a", 38, t); } },
  bedroom(R, a, b, y, d, t) { if (b - a > 250) { slab(R, a, b, y, d, "#fff0f6", "#e58fb8", 28, t); for (let x = a + 14, i = 0; x < b - 24; x += 34, i++) R.poly([[x, y - 18.5], [x + 11, y - 11], [x + 22, y - 18.5], [x + 11, y - 26]], "#ffc3dc", 43, t); for (const [x, h] of [[a - 4, 52], [b + 4, 34]]) R.box(x - 5, R.y0 - 6, x + 5, y + (x < a ? h * 0.35 : 4), "#b98352", 38, t); legs(R, a, b, y, R.y0, "#b98352", t); } else { slab(R, a, b, y, d, "#fff0f6", "#7a68c0", 28, t); for (let x = a + 10; x < b - 14; x += 38) { R.rect(x, y - 25, x + 26, y - 13, "#9a88dc", 43, t); R.disk(x + 13, y - 19, 5, 5, "#ffd98a", 44, t); } legs(R, a, b, y, R.y0, "#7a68c0", t); } },
  attic(R, a, b, y, d, t) { if (d > 0) { slab(R, a, b, y, d, "#ffe2a8", "#9c6b52", 28, t); for (let x = a + 16; x < b - 10; x += 52) { R.rect(x, y - 27, x + 9, y - 9.5, "#e0b35c", 43, t); R.rect(x + 2.5, y - 20, x + 6.5, y - 15, INK, 44, t); } legs(R, a, b, y, R.y0, "#9c6b52", t); } else { slab(R, a, b, y, d, "#ffe2a8", "#7a5f7d", 26, t); for (let x = a + 14; x < b; x += 40) R.disk(x, y + 17, 6, 6, INK, 43, t); for (const x of [a + 10, b - 10]) R.rect(x - 4, y + 26, x + 4, R.y1 - 10, "#7a5f7d", 38, t); } },
  stone(R, a, b, y, d, t) { slab(R, a, b, y, d, "#dfe6ff", "#5d679c", 28, t); const n = Math.max(1, Math.round((b - a) / 38)), w = (b - a) / n; for (let i = 1; i < n; i++) R.rect(a + i * w - 1.5, y - 28, a + i * w + 1.5, y - 9, "#444c80", 43, t); R.rect(a, y - 20, b, y - 17.5, "#444c80", 43, t); },
};
PADS.greenhouse = (R, a, b, y, d, t) => d > 0 ? PADS.stone(R, a, b, y, d, t) : slab(R, a, b, y, d, "#e4fff4", "#4f9d8e", 13, t);
PADS.tank = PADS.stone; PADS.roof = PADS.stone;
module.exports = { room, ROOMS, PADS, INK };
