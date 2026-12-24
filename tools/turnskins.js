// tools/turnskins.js -- the fifteen times of the turning tower (TOWERS.md A) as data, from the first life to 2100: what he stands on in each, the sky over it, and for the
// two parts that TURN what the building in the middle is made of. tools/turntower.js draws them; the places between are tools/turnplaces.js.
// A part: { b, name, icon (on the counter, tools/turntime.js), ink, rail, tie, wall, ledge: { style, body, top, trim } }     what he stands on: dark body, one lit edge (never the wall's colour)
//   what things are built of moves on with the years: planks and rope, iron, brick, a circuit board, hull plates, robot joints, glass
//   a building that turns also has  { r, body, tex(w, k, s, y0, y1), marks(w) }
//   r      how wide the wall is beside the way he runs (1 = as wide)
//   tex    paints one slice of wall: w.r(x0, y0, x1, y1, col, zo) in slice units 0..W; a pure function of (s = slice within the turn, y), so
//          the same stone comes round again a turn later. CALM (Evgeni 2026-12-23: "a bit annoying visually"): what goes round sideways past
//          him is lying bands, which show no motion, and a few big things a turn (windows, dials); no upright stripes
//   marks  the big things on the wall: w.lattice(step, pitch, rise, fn(X, y, lit)), w.rect / w.disk / w.arch cut themselves over the slices
"use strict";
const rnd = (a, b, c = 0) => { let h = Math.imul(a * 73856093 ^ b * 19349663 ^ c * 83492791, 2654435761) >>> 0; h ^= h >>> 13; return (Math.imul(h, 1540483477) >>> 0) / 4294967296; };
const mod = (a, n) => ((a % n) + n) % n;
// rows of height h that touch y0..y1
const rows = (y0, y1, h, fn) => { for (let j = Math.floor(y0 / h); j * h < y1; j++) fn(j, j * h); };
// brickwork: a few stones a shade off
const stones = (w, s, y0, y1, h, p, cols, seed = 0) => rows(y0, y1, h, (j, y) => { const v = rnd(s, j, seed); if (v < p) w.r(3, y + 2, w.W - 3, y + h - 3, cols[Math.floor(v / p * cols.length)], 24); });
const L = (style, body, top, trim) => ({ style, body, top, trim });
const band = (w, y0, y1, pitch, list) => rows(y0, y1, pitch, (j, y) => { for (const [a, b, col, zo] of list) w.r(-0.4, y + a, w.W + 0.4, y + b, col, zo || 20); });
const SKINS = [
  { b: 0, name: "first life", icon: "cell", tie: "rope", ink: "#0c2c40", rail: "#2f5f74", ledge: L("reef", "#1c5264", "#eafff2", "#56b8a8") },
  // a needle of rock, full of what lived before: ribs, shells, a skull; thin veins of fire in it
  { b: 32, name: "dinosaurs", icon: "dino", tie: "rope", ink: "#2c2430", rail: "#5f443e", ledge: L("rock", "#4c3a40", "#fff2c0", "#947060"), r: 0.86, body: "#a5836c",
    tex(w, k, s, y0, y1) { band(w, y0, y1, 280, [[0, 44, "#8f6d60"], [44, 52, "#c09a7c", 21], [112, 168, "#97745f"], [168, 173, "#7d5c56", 21], [214, 240, "#b8937a"]]); stones(w, s, y0, y1, 28, 0.1, ["#b08d74", "#93705f"], 3); },
    marks(w) { const bone = "#ecdcc0", dk = "#7d5c56";
      w.lattice(32, 280, 0, (X, y) => { w.disk(X, y + 92, 34, dk, 28); w.disk(X, y + 92, 30, bone, 29); w.disk(X + 3, y + 90, 21, dk, 30); w.disk(X + 4, y + 89, 17, bone, 31); w.disk(X + 6, y + 87, 9, dk, 32); w.disk(X + 6, y + 87, 6, bone, 33); }, 8);
      w.lattice(32, 280, 140, (X, y) => { w.rect(X - 62, y + 60, X + 62, y + 67, bone, 30); for (let i = 0; i < 7; i++) { const h = [30, 40, 46, 48, 44, 36, 26][i], x = X - 54 + i * 18; w.rect(x - 2.6, y + 60 - h, x + 2.6, y + 60, bone, 29); w.rect(x - 2, y + 67, x + 2, y + 75, bone, 29); } w.disk(X + 80, y + 66, 21, bone, 30); w.rect(X + 84, y + 48, X + 112, y + 64, bone, 30); w.disk(X + 82, y + 71, 6, dk, 31); for (let i = 0; i < 3; i++) w.rect(X + 90 + i * 7, y + 44, X + 93 + i * 7, y + 49, bone, 31); }, 22); } },
  { b: 64, name: "fire", icon: "fire", tie: "rope", wall: "rock", ink: "#1c1230", rail: "#5a3a48", ledge: L("rock", "#453050", "#ffdc96", "#93637a") },
  { b: 80, name: "ice", icon: "flake", tie: "rope", wall: "ice", ink: "#1e3a60", rail: "#4a6ea0", ledge: L("ice", "#3c70a8", "#ffffff", "#a4d8f6") },
  { b: 96, name: "pyramids", icon: "pyramid", tie: "rope", ink: "#4a2c2c", rail: "#8a5a44", ledge: L("sand", "#94623f", "#fff4cc", "#dcaa68") },
  { b: 128, name: "castle", icon: "castle", tie: "iron", ink: "#2c2238", rail: "#5c4658", ledge: L("stone", "#4c3f5c", "#ffe2a4", "#8f7c98") },
  { b: 160, name: "voyage", icon: "sail", tie: "rope", wall: "plank", ink: "#2b2038", rail: "#6e4838", ledge: L("plank", "#6a4434", "#ffecc4", "#b08058") },
  { b: 184, name: "steam", icon: "train", tie: "iron", ink: "#2a1e30", rail: "#6a4450", ledge: L("girder", "#46303f", "#ffe0a0", "#b87860") },
  // a hundred floors of stone and gold: rows of windows, some lit
  { b: 200, name: "skyscraper", icon: "tower", tie: "neon", ink: "#1f1a3a", rail: "#5a4666", ledge: L("stone", "#2f2954", "#ffe3a1", "#b08a58"), r: 0.86, body: "#7a6c98",
    tex(w, k, s, y0, y1) { band(w, y0, y1, 70, [[0, 9, "#655885"], [9, 12, "#d8a868", 21]]); band(w, y0, y1, 280, [[210, 226, "#8d7fae", 21], [226, 230, "#e8c07a", 22]]); },
    marks(w) { w.lattice(4, 70, 0, (X, y, q, i) => { w.rect(X - 13, y + 19, X + 13, y + 63, "#574a78", 28); if (i % 3 === 0) w.light(X, y + 20, q, g => w.rect(X - 10, y + 22, X + 10, y + 60, "#ffd67e", 30, g)); else w.rect(X - 10, y + 22, X + 10, y + 60, i % 7 === 1 ? "#c89a78" : "#3f3560", 29); }, 1); } },
  { b: 232, name: "inside the computer", icon: "screen", tie: "chip", wall: "chip", ink: "#07181d", rail: "#2f6a5a", ledge: L("chip", "#0f3a35", "#d8ffe8", "#4fc79a") },
  { b: 264, name: "midnight", icon: "spark", tie: "chip", ink: "#120f22", rail: "#4a3a66", ledge: L("chip", "#15112c", "#fff2c4", "#6a5fa0") },
  { b: 272, name: "launch", icon: "rocket", tie: "neon", ink: "#1b2148", rail: "#3f3a66", ledge: L("hull", "#26305e", "#ffe9a8", "#5b76c0") },
  { b: 304, name: "robots", icon: "robot", tie: "neon", ink: "#141833", rail: "#3f3a66", ledge: L("robot", "#2a3358", "#ffffff", "#7fa0d8") },
  { b: 336, name: "station", icon: "planet", tie: "neon", wall: "hull", ink: "#141833", rail: "#3f3a66", ledge: L("hull", "#2a3a70", "#fff2c4", "#6d92dc") },
  { b: 368, name: "moon colony", icon: "dome", tie: "neon", ink: "#1d1a3c", rail: "#4a3a66", ledge: L("glass", "#3a3f78", "#f2fbff", "#8fc4ee") },
];
// ---- the sky from the ground up (6 colours, low to high), and when it turns to the next one: also in the middle of a floor
const SKY = [
  // the first sea, then out of it
  [0, 0, "#0f3a56 #14506c #1c6a84 #2a8a9c #4aaeb2 #8ad6cc"], [16, 12, "#14486a #1a6484 #2a86a0 #46a8b6 #7accca #bff0e0"],
  [31.2, 0.9, "#fff2c0 #e4f0c4 #b4e2c8 #86cfc8 #64b8c4 #4a9fb8"], [44, 6, "#fff0b0 #f4e8b0 #cfdcb0 #9ccab4 #74b0b4 #5a92ac"], [54, 5, "#ffdc90 #ffca84 #f4b07c #c89c8c #8f8a9c #6a7494"],
  [64.4, 0.6, "#c8584a #8f4450 #5f3852 #42304e #2e2646 #1e1c3a"], [70, 4, "#8a4a5c #5c3a60 #3f305c #2c2852 #1f2044 #151834"],
  [79.6, 0.8, "#c4def4 #a8d0f0 #86bce8 #689fd8 #4c80c0 #3764a4"], [88, 5, "#b8d4f0 #94b8e6 #7fa4dc #5f82c8 #4664ac #344c8c"],
  [95.4, 0.8, "#f8d494 #f6cc88 #f0c284 #dfb892 #b4b8b0 #80aabc"], [112, 10, "#fbcb84 #f8bf7e #ffbf88 #e8b09c #b8a8b4 #86a0c0"],
  [128, 2, "#ffd488 #ffbe70 #ffa56c #f08f80 #c87e98 #8f74aa"], [144, 10, "#ffbd68 #ffa05e #fb8468 #d96f82 #a26396 #6a5699"],
  [159.6, 1, "#f8f0d8 #d8ece0 #a4d8dc #74bed4 #4c9cc8 #3478b0"], [168, 3, "#a8c4c0 #84a8b4 #6488a4 #4a6a90 #38507c #2c3c66"], [177, 3, "#fff0cc #f0e8cc #b8dcd4 #7cc4d0 #4ea4c8 #3480b4"],
  [183.6, 1, "#f4c090 #e8a084 #cc8084 #a06884 #74547c #50446c"],
  [199.6, 1.2, "#9a5088 #744a90 #524088 #3c367a #2c2c66 #1e2450"], [216, 8, "#8d4a90 #664392 #483c84 #353572 #262a5c #1a2047"],
  [232, 1.2, "#1f625c #1a5052 #154048 #11323e #0d2632 #0a1b26"], [248, 8, "#2a6a78 #22566a #1b4459 #153549 #102739 #0c1c2b"], [264, 0.6, "#2a2240 #221d38 #1b1930 #151528 #101121 #0b0d1a"],
  [272, 0.12, "#ffd08a #ff9a4c #f0644e #a03f6c #4c3270 #1c2150"], [276, 5, "#e8604e #a83f64 #64336c #372c62 #1f244e #121838"], [292, 6, "#8a3a70 #54306c #332a5e #20254e #141b3c #0c112a"], [304, 3, "#4d316d #362c64 #242655 #181e45 #0f1535 #0a0e26"], [320, 5, "#1f7580 #1f5676 #1d3c66 #172952 #101a3b #0a1029"],
  [336, 3, "#7f3c90 #5d368c #3f2f7c #282663 #171a47 #0c102d"], [352, 5, "#2f64a6 #2f4d97 #2b3a80 #212a65 #161b47 #0c102d"], [368, 4, "#4f4192 #3e3b88 #2e3376 #20285e #151c44 #0b102c"], [384, 6, "#c28a8a #8c6a92 #5a4f88 #383a74 #222857 #111638"],
].map(([b, secs, c]) => ({ b, secs, c: c.split(" ") }));
// the count: [beat, number, unit]; between two of the same unit it runs evenly, a new unit starts at once
const YEARS = [[0, 3500, "MILLION YEARS AGO"], [20, 900], [30, 420], [31.5, 250], [44, 150], [63.5, 66], [64.6, 400, "THOUSAND YEARS AGO"], [78.5, 90], [80, 40], [94, 12], [96, 2650, "YEARS BC"], [124, 2560], [127.75, 1], [128, 1100, "THE YEAR"], [156, 1240], [160, 1480], [164, 1492], [181, 1522], [184, 1880], [197, 1889], [200, 1930], [228, 1934], [232, 1978], [262, 1998], [264, 1999], [271.9, 1999], [272, 2000], [274, 2000], [277, 2030], [301, 2038], [304, 2046], [333, 2057], [336, 2062], [365, 2074], [368, 2085], [396, 2100], [400, 2100]];
module.exports = { YEARS, SKINS, SKY, rnd, mod, rows };
