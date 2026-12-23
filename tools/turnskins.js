// tools/turnskins.js -- the thirteen parts of the turning tower (TOWERS.md A) as data: what he stands on in each, the sky over it, and for the
// four parts that TURN what the building in the middle is made of. tools/turntower.js draws them; the places between are tools/turnplaces.js.
// A part: { b, name, ink, rail, ledge: { style, body, top, trim } }     what he stands on: dark body, one lit edge (never the wall's colour)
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
  { b: 0, name: "harbour", ink: "#2a2f55", rail: "#5a3d6a", ledge: L("plank", "#2f4a7c", "#ffffff", "#6f94c8") },
  { b: 32, name: "lighthouse", ink: "#2a2f55", rail: "#5a3d6a", ledge: L("iron", "#3a4670", "#fff6d2", "#6d7db0"), r: 0.86, body: "#f3e8d2",
    tex(w, k, s, y0, y1) { band(w, y0, y1, 280, [[0, 120, "#6fb3bd"], [0, 7, "#4c93a2", 21], [113, 120, "#9fd6d8", 21]]); stones(w, s, y0, y1, 20, 0.04, ["#e6d9c0"]); },
    marks(w) { w.lattice(16, 280, 0, (X, y, q) => w.window(X, y + 168, q, { frame: "#b99f86", glass: "#38517c", lit: "#ffd873" }), 4); } },
  { b: 64, name: "windmills", ink: "#26304f", rail: "#5a3d6a", ledge: L("plank", "#3a5a80", "#fff6d2", "#7fb4d0") },
  { b: 96, name: "viaduct", ink: "#26304f", rail: "#5a3d6a", ledge: L("iron", "#37405f", "#ffe9a8", "#7787a8") },
  { b: 128, name: "great tree", ink: "#3a2440", rail: "#6a4038", ledge: L("bark", "#4c2f45", "#ffd98a", "#8a5a5c"), r: 0.62, body: "#a8714c",
    tex(w, k, s, y0, y1) { rows(y0, y1, 92, (j, y) => { if (rnd(s, j, 3) < 0.34) w.r(8 + rnd(s, j) * 10, y + 8, 12 + rnd(s, j) * 10, y + 70, rnd(s, j, 5) < 0.5 ? "#99643f" : "#b57f5a", 21); }); },
    marks(w) { w.lattice(16, 260, 130, (X, y) => { w.disk(X, y + 100, 26, "#8a5a3e", 24); w.disk(X, y + 100, 18, "#6d4434", 25); w.disk(X, y + 100, 9, "#8a5a3e", 26); }, 5); w.boughs(["#f5b53f", "#e98a35", "#ffd564"]); } },
  { b: 160, name: "lantern forest", ink: "#33213f", rail: "#6a4038", ledge: L("plank", "#4a2f4c", "#ffd98a", "#98697a") },
  { b: 200, name: "clock tower", ink: "#211c3e", rail: "#4a3a66", ledge: L("stone", "#2f2a54", "#ffe3a1", "#5f5890"), r: 0.86, body: "#7d77a6",
    tex(w, k, s, y0, y1) { band(w, y0, y1, 280, [[0, 26, "#6a6493"], [22, 26, "#a29cc8", 21]]); band(w, y0, y1, 40, [[0, 2, "#716b99", 21]]); stones(w, s, y0, y1, 40, 0.07, ["#867fb0", "#746e9c"], 4); },
    marks(w) { w.lattice(32, 280, 0, (X, y, q, i) => w.dial(X, y + 152, 62, i, { rim: "#e2b45a", face: "#fbeecb", hand: "#2f2a54" }), 4); w.lattice(32, 280, 0, (X, y, q) => w.window(X, y + 122, q, { frame: "#aaa5d0", glass: "#2b2650", lit: "#ffcf5e" }), 20); } },
  { b: 232, name: "clockwork", ink: "#17132c", rail: "#4a3a66", ledge: L("stone", "#241e44", "#ffd07a", "#5a4c84") },
  { b: 264, name: "midnight", ink: "#120f22", rail: "#4a3a66", ledge: L("stone", "#15112c", "#fff2c4", "#4c4478") },
  { b: 272, name: "launch", ink: "#1b2148", rail: "#3f3a66", ledge: L("hull", "#26305e", "#ffe9a8", "#5b76c0") },
  { b: 304, name: "rocket", ink: "#141833", rail: "#3f3a66", ledge: L("hull", "#1d2444", "#8ff0ff", "#4a68a8"), r: 0.84, body: "#b4bfdc",
    tex(w, k, s, y0, y1) { band(w, y0, y1, 300, [[0, 62, "#5f7fcb"], [62, 68, "#9db8f2", 21], [180, 183, "#93a0c4", 21]]); if (mod(s, 16) === 12) { w.r(4, y0, 26, y1, "#8f9cc0", 22); w.r(4, y0, 8, y1, "#d3dcf2", 23); } },
    marks(w) { w.lattice(16, 300, 0, (X, y, q) => w.port(X, y + 124, 29, q, { frame: "#7583ad", glass: "#24305c", lit: "#8ff0ff" }), 4); w.lattice(16, 300, 0, (X, y) => { w.rect(X - 26, y + 208, X + 26, y + 272, "#9ba8ca", 24); for (let i = 0; i < 4; i++) w.rect(X - 20, y + 215 + i * 14, X + 20, y + 221 + i * 14, "#7c89b0", 25); }, 4); } },
  { b: 336, name: "station", ink: "#141833", rail: "#3f3a66", ledge: L("hull", "#2a3a70", "#fff2c4", "#6d92dc") },
  { b: 368, name: "star castle", ink: "#1d1a3c", rail: "#4a3a66", ledge: L("stone", "#322d5e", "#fff7dc", "#6d67a8") },
];
// ---- the sky from the ground up (6 colours, low to high), and when it turns to the next one: also in the middle of a floor
const SKY = [
  [0, 0, "#ffe2b0 #ffd9b0 #cfe2e2 #93cdea #66b6e6 #4a9fdc"], [16, 12, "#fff0cc #e6ecd8 #b8e0ea #84cbec #58b0e6 #3f98da"], [32, 6, "#e2f5f2 #c3eaf3 #95d8f1 #6ac3ed #49aae5 #3892d8"],
  [64, 3, "#fff2cf #d3f0f1 #90daf0 #56beeb #2fa3df #1f88cd"], [96, 8, "#ffe9bc #ffdca6 #f3d6b4 #bcd3dc #82bbdb #5ca1d2"], [112, 10, "#ffdc9a #ffcb88 #fcb98c #e0b0a4 #a7a6c0 #7391c4"],
  [128, 4, "#ffd488 #ffbe70 #ffa56c #f08f80 #c87e98 #8f74aa"], [144, 10, "#ffbd68 #ffa05e #fb8468 #d96f82 #a26396 #6a5699"], [160, 5, "#ff9f5e #ff8160 #ec6675 #bc5188 #804792 #533c86"], [184, 8, "#f27460 #d25875 #9f4a89 #6e3e8b #48367b #2d2b65"],
  [200, 3, "#bb578c #874d96 #5e4691 #433e83 #2e326e #202657"], [216, 8, "#8d4a90 #664392 #483c84 #353572 #262a5c #1a2047"], [232, 3, "#5f4188 #493a78 #373265 #292853 #1e2044 #161838"], [264, 0.6, "#2a2240 #221d38 #1b1930 #151528 #101121 #0b0d1a"],
  [272, 0.12, "#ffd08a #ff9a4c #f0644e #a03f6c #4c3270 #1c2150"], [276, 5, "#e8604e #a83f64 #64336c #372c62 #1f244e #121838"], [292, 6, "#8a3a70 #54306c #332a5e #20254e #141b3c #0c112a"], [304, 3, "#4d316d #362c64 #242655 #181e45 #0f1535 #0a0e26"], [320, 5, "#1f7580 #1f5676 #1d3c66 #172952 #101a3b #0a1029"],
  [336, 3, "#7f3c90 #5d368c #3f2f7c #282663 #171a47 #0c102d"], [352, 5, "#2f64a6 #2f4d97 #2b3a80 #212a65 #161b47 #0c102d"], [368, 4, "#4f4192 #3e3b88 #2e3376 #20285e #151c44 #0b102c"], [384, 6, "#c28a8a #8c6a92 #5a4f88 #383a74 #222857 #111638"],
].map(([b, secs, c]) => ({ b, secs, c: c.split(" ") }));
module.exports = { SKINS, SKY, rnd, mod, rows };
