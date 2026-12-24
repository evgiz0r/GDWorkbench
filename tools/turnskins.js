// tools/turnskins.js -- the fourteen times of the turning tower (TOWERS.md A) as data, from 1500 to 2100: the year, what he stands on in each, the sky over it, and for the
// two parts that TURN what the building in the middle is made of. tools/turntower.js draws them; the places between are tools/turnplaces.js.
// A part: { b, year, name, ink, rail, tie, wall, ledge: { style, body, top, trim } }     what he stands on: dark body, one lit edge (never the wall's colour)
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
  { b: 0, year: 1500, name: "harbour", tie: "rope", wall: "plank", ink: "#2a2f55", rail: "#5a3d6a", ledge: L("plank", "#2f4a7c", "#ffffff", "#6f94c8") },
  { b: 32, year: 1620, name: "lighthouse", tie: "rope", ink: "#2a2f55", rail: "#5a3d6a", ledge: L("iron", "#3a4670", "#fff6d2", "#6d7db0"), r: 0.86, body: "#f3e8d2",
    tex(w, k, s, y0, y1) { band(w, y0, y1, 280, [[0, 120, "#6fb3bd"], [0, 7, "#4c93a2", 21], [113, 120, "#9fd6d8", 21]]); stones(w, s, y0, y1, 20, 0.04, ["#e6d9c0"]); },
    marks(w) { w.lattice(16, 280, 0, (X, y, q) => w.window(X, y + 168, q, { frame: "#b99f86", glass: "#38517c", lit: "#ffd873" }), 4); } },
  { b: 64, year: 1720, name: "windmills", tie: "rope", wall: "plank", ink: "#26304f", rail: "#5a3d6a", ledge: L("plank", "#3a5a80", "#fff6d2", "#7fb4d0") },
  { b: 96, year: 1840, name: "steam", tie: "iron", ink: "#26304f", rail: "#5a3d6a", ledge: L("iron", "#37405f", "#ffe9a8", "#7787a8") },
  { b: 128, year: 1889, name: "iron tower", tie: "iron", ink: "#33203a", rail: "#6a4038", ledge: L("girder", "#46303f", "#ffe0a0", "#a8705e") },
  { b: 160, year: 1908, name: "rooftops", tie: "iron", wall: "brick", ink: "#33213f", rail: "#6a4038", ledge: L("brick", "#6a3a48", "#ffe2b0", "#a0606a") },
  { b: 184, year: 1931, name: "city", tie: "neon", ink: "#241c3c", rail: "#6a4a4a", ledge: L("stone", "#352c56", "#ffe3a1", "#c79a5a") },
  { b: 200, year: 1955, name: "clock tower", tie: "iron", ink: "#211c3e", rail: "#4a3a66", ledge: L("stone", "#2f2a54", "#ffe3a1", "#5f5890"), r: 0.86, body: "#7d77a6",
    tex(w, k, s, y0, y1) { band(w, y0, y1, 280, [[0, 26, "#6a6493"], [22, 26, "#a29cc8", 21]]); band(w, y0, y1, 40, [[0, 2, "#716b99", 21]]); stones(w, s, y0, y1, 40, 0.07, ["#867fb0", "#746e9c"], 4); },
    marks(w) { w.lattice(32, 280, 0, (X, y, q, i) => w.dial(X, y + 152, 62, i, { rim: "#e2b45a", face: "#fbeecb", hand: "#2f2a54" }), 4); w.lattice(32, 280, 0, (X, y, q) => w.window(X, y + 122, q, { frame: "#aaa5d0", glass: "#2b2650", lit: "#ffcf5e" }), 20); } },
  { b: 232, year: 1984, name: "inside the computer", tie: "chip", wall: "chip", ink: "#07181d", rail: "#2f6a5a", ledge: L("chip", "#0f3a35", "#d8ffe8", "#4fc79a") },
  { b: 264, year: 1999, name: "midnight", quiet: true, tie: "chip", ink: "#120f22", rail: "#4a3a66", ledge: L("chip", "#15112c", "#fff2c4", "#6a5fa0") },
  { b: 272, year: 2030, name: "launch", tie: "neon", ink: "#1b2148", rail: "#3f3a66", ledge: L("hull", "#26305e", "#ffe9a8", "#5b76c0") },
  { b: 304, year: 2046, name: "robots", tie: "neon", ink: "#141833", rail: "#3f3a66", ledge: L("robot", "#2a3358", "#ffffff", "#7fa0d8") },
  { b: 336, year: 2062, name: "station", tie: "neon", wall: "hull", ink: "#141833", rail: "#3f3a66", ledge: L("hull", "#2a3a70", "#fff2c4", "#6d92dc") },
  { b: 368, year: 2085, name: "moon colony", tie: "neon", ink: "#1d1a3c", rail: "#4a3a66", ledge: L("glass", "#3a3f78", "#f2fbff", "#8fc4ee") },
];
// ---- the sky from the ground up (6 colours, low to high), and when it turns to the next one: also in the middle of a floor
const SKY = [
  [0, 0, "#ffe2b0 #ffd9b0 #cfe2e2 #93cdea #66b6e6 #4a9fdc"], [16, 12, "#fff0cc #e6ecd8 #b8e0ea #84cbec #58b0e6 #3f98da"], [32, 6, "#e2f5f2 #c3eaf3 #95d8f1 #6ac3ed #49aae5 #3892d8"],
  [64, 3, "#fff2cf #d3f0f1 #90daf0 #56beeb #2fa3df #1f88cd"], [96, 8, "#ffe9bc #ffdca6 #f3d6b4 #bcd3dc #82bbdb #5ca1d2"], [112, 10, "#ffdc9a #ffcb88 #fcb98c #e0b0a4 #a7a6c0 #7391c4"],
  [128, 4, "#ffd488 #ffbe70 #ffa56c #f08f80 #c87e98 #8f74aa"], [144, 10, "#ffbd68 #ffa05e #fb8468 #d96f82 #a26396 #6a5699"], [160, 5, "#ff9f5e #ff8160 #ec6675 #bc5188 #804792 #533c86"], [184, 8, "#f27460 #d25875 #9f4a89 #6e3e8b #48367b #2d2b65"],
  [200, 3, "#bb578c #874d96 #5e4691 #433e83 #2e326e #202657"], [216, 8, "#8d4a90 #664392 #483c84 #353572 #262a5c #1a2047"], [232, 1.2, "#1f625c #1a5052 #154048 #11323e #0d2632 #0a1b26"], [248, 8, "#2a6a78 #22566a #1b4459 #153549 #102739 #0c1c2b"], [264, 0.6, "#2a2240 #221d38 #1b1930 #151528 #101121 #0b0d1a"],
  [272, 0.12, "#ffd08a #ff9a4c #f0644e #a03f6c #4c3270 #1c2150"], [276, 5, "#e8604e #a83f64 #64336c #372c62 #1f244e #121838"], [292, 6, "#8a3a70 #54306c #332a5e #20254e #141b3c #0c112a"], [304, 3, "#4d316d #362c64 #242655 #181e45 #0f1535 #0a0e26"], [320, 5, "#1f7580 #1f5676 #1d3c66 #172952 #101a3b #0a1029"],
  [336, 3, "#7f3c90 #5d368c #3f2f7c #282663 #171a47 #0c102d"], [352, 5, "#2f64a6 #2f4d97 #2b3a80 #212a65 #161b47 #0c102d"], [368, 4, "#4f4192 #3e3b88 #2e3376 #20285e #151c44 #0b102c"], [384, 6, "#c28a8a #8c6a92 #5a4f88 #383a74 #222857 #111638"],
].map(([b, secs, c]) => ({ b, secs, c: c.split(" ") }));
module.exports = { SKINS, SKY, rnd, mod, rows };
