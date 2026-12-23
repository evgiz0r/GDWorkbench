// tools/turnskins.js -- the thirteen floors of the turning tower (TOWERS.md A) as data and painters: what the wall is made of, what he stands
// on, what lies behind it, floor after floor, morning at the bottom and open space at the top. tools/turntower.js draws them on its drum.
// A floor: { b, name, r, body, ink, ledge, rail, tex(w, k, s, y0, y1), marks(w), sky(v) }
//   r      how wide the wall is beside the way he runs (1 = as wide); narrow floors show more sky
//   ledge  { style, body, top, trim }  what he stands on: dark body, one lit edge (never the wall's colour)
//   tex    paints one slice of wall: w.r(x0, y0, x1, y1, col, zo) in slice units 0..W; a pure function of (s = slice within the turn, y), so
//          the same stone comes round again a turn later
//   marks  the big things on the wall: w.lattice(step, pitch, rise, fn(X, y, lit)), w.rect / w.disk / w.arch cut themselves over the slices
//   sky    what floats behind: v.layer(i) ... (see turntower.js "the world behind")
"use strict";
const rnd = (a, b, c = 0) => { let h = Math.imul(a * 73856093 ^ b * 19349663 ^ c * 83492791, 2654435761) >>> 0; h ^= h >>> 13; return (Math.imul(h, 1540483477) >>> 0) / 4294967296; };
const mod = (a, n) => ((a % n) + n) % n;
// rows of height h that touch y0..y1
const rows = (y0, y1, h, fn) => { for (let j = Math.floor(y0 / h); j * h < y1; j++) fn(j, j * h); };
// brickwork: a few stones a shade off
const stones = (w, s, y0, y1, h, p, cols, seed = 0) => rows(y0, y1, h, (j, y) => { const v = rnd(s, j, seed); if (v < p) w.r(3, y + 2, w.W - 3, y + h - 3, cols[Math.floor(v / p * cols.length)], 24); });
const SPIRAL = (s, n, pitch) => pitch * s / n;

const SKINS = [
  { b: 0, name: "lighthouse", r: 0.86, body: "#f3e8d2", ink: "#2a2f55", ledge: { style: "iron", body: "#3a4670", top: "#fff6d2", trim: "#6d7db0" }, rail: "#5a3d6a",
    tex(w, k, s, y0, y1) { const P = 300; for (let n = Math.floor(y0 / P) - 1; n * P < y1 + P; n++) { const ya = SPIRAL(s, w.N, P) + n * P, yb = SPIRAL(s + 1, w.N, P) + n * P; w.slab(ya, yb, 128, "#58a9b4", 20); w.slab(ya, yb, 7, "#3d8594", 21); w.slab(ya + 121, yb + 121, 7, "#8fd0d2", 21); }
      stones(w, s, y0, y1, 16, 0.07, ["#e4d5ba", "#dccbb0"]); },
    marks(w) { w.lattice(16, 300, 300, (X, y, q) => w.window(X, y + 190, q, { frame: "#b99f86", glass: "#38517c", lit: "#ffd873" }), 4); } },
  { b: 32, name: "harbour", r: 0.86, body: "#fbf4ea", ink: "#2a2f55", ledge: { style: "plank", body: "#2f4a7c", top: "#ffffff", trim: "#6f94c8" }, rail: "#5a3d6a",
    tex(w, k, s, y0, y1) { if (mod(s, 8) < 4) w.r(-0.4, y0, w.W + 0.4, y1, "#f4a28a", 20); if (mod(s, 4) === 0) w.r(0, y0, 3, y1, mod(s, 8) < 4 ? "#dd8570" : "#e6d6c4", 21); rows(y0, y1, 240, (j, y) => { w.r(-0.4, y, w.W + 0.4, y + 12, "#4f7fb4", 22); w.r(-0.4, y + 12, w.W + 0.4, y + 16, "#a9d0ea", 22); }); },
    marks(w) { w.lattice(16, 240, 0, (X, y, q) => w.port(X, y + 128, 25, q, { frame: "#4f7fb4", glass: "#38517c", lit: "#ffe08a" }), 2);
      // bunting under every blue ring: it swings
      w.lattice(2, 240, 0, (X, y, q, i) => w.flag(X, y - 1, [ "#ffd24a", "#58a9b4", "#ffffff" ][mod(i, 3)])); } },
  { b: 64, name: "lantern room", r: 0.46, body: "#fff0bd", ink: "#2a2f55", ledge: { style: "iron", body: "#3a5a80", top: "#fff6d2", trim: "#7fb4d0" }, rail: "#5a3d6a",
    tex(w, k, s, y0, y1) { rows(y0, y1, 46, (j, y) => { w.r(-0.4, y, w.W + 0.4, y + 5, "#d8a94e", 21); w.r(-0.4, y + 20, w.W + 0.4, y + 28, "#fff8dc", 20); }); if (mod(s, 4) === 0) { w.r(8, y0, 20, y1, "#b9853a", 23); w.r(10, y0, 13, y1, "#f0c670", 24); } },
    marks(w) { w.lattice(8, 184, 0, (X, y) => { w.disk(X, y + 92, 34, "#d8a94e", 25); w.disk(X, y + 92, 27, "#fffbe6", 26); w.disk(X, y + 92, 15, "#ffd873", 27); }, 2); } },
  { b: 96, name: "iron gallery", r: 0.82, body: "#8fbcb8", ink: "#26304f", ledge: { style: "iron", body: "#37405f", top: "#ffe9a8", trim: "#7787a8" }, rail: "#5a3d6a",
    tex(w, k, s, y0, y1) { if (mod(s, 4) === 0) { w.r(0, y0, 9, y1, "#6a9c9c", 21); w.r(0, y0, 2.5, y1, "#b9dbd4", 22); } rows(y0, y1, 120, (j, y) => { w.r(-0.4, y, w.W + 0.4, y + 10, "#6a9c9c", 22); w.r(-0.4, y + 8, w.W + 0.4, y + 10.5, "#b9dbd4", 23); const q = mod(s, 4), a = q * 27.5, up = mod(j + Math.floor(s / 4), 2) === 0; w.line(0, y + 10 + (up ? a : 110 - a), w.W, y + 10 + (up ? a + 27.5 : 82.5 - a), 7, "#79aaa8", 21); }); rows(y0, y1, 30, (j, y) => { if (mod(s, 4) === 0) w.r(3, y + 3, 7, y + 7, "#d6ece4", 24); }); },
    marks(w) { w.lattice(16, 240, 0, (X, y, q) => w.port(X, y + 66, 24, q, { frame: "#4c7678", glass: "#2b4460", lit: "#ffd873" }), 6); } },
  { b: 128, name: "great tree", r: 0.56, body: "#a8714c", ink: "#3a2440", ledge: { style: "bark", body: "#4c2f45", top: "#ffd98a", trim: "#8a5a5c" }, rail: "#6a4038",
    tex(w, k, s, y0, y1) { rows(y0, y1, 74, (j, y) => { const a = rnd(s, j) * 16, b = rnd(s, j + 1) * 16; w.line(4 + a, y, 4 + b, y + 74, 4, "#8a5a3e", 21); if (rnd(s, j, 3) < 0.4) w.line(9 + a, y + 8, 9 + b, y + 60, 2.5, "#c48c60", 22); }); },
    marks(w) { w.lattice(16, 260, 130, (X, y) => { w.disk(X, y + 100, 26, "#8a5a3e", 24); w.disk(X, y + 100, 18, "#6d4434", 25); w.disk(X, y + 100, 9, "#8a5a3e", 26); }, 5); w.boughs(["#f5b53f", "#e98a35", "#ffd564"]); } },
  { b: 160, name: "tree houses", r: 0.66, body: "#9a6750", ink: "#33213f", ledge: { style: "plank", body: "#4a2f4c", top: "#ffd98a", trim: "#98697a" }, rail: "#6a4038",
    tex(w, k, s, y0, y1) { rows(y0, y1, 74, (j, y) => { const a = rnd(s, j) * 16, b = rnd(s, j + 1) * 16; w.line(4 + a, y, 4 + b, y + 74, 4, "#7d5044", 21); if (rnd(s, j, 3) < 0.35) w.line(9 + a, y + 8, 9 + b, y + 60, 2.5, "#b57f62", 22); }); },
    marks(w) { w.lattice(16, 250, 125, (X, y, q) => { w.arch(X, y + 60, 62, 78, "#5b3a3e", 24); w.window(X, y + 84, q, { frame: "#d8a070", glass: "#40304e", lit: "#ffcf5e", w: 20 }); w.rect(X - 38, y + 52, X + 38, y + 60, "#d8a070", 26); }, 2);
      w.lattice(8, 250, 62, (X, y, q) => w.lamp(X, y + 24, q, "#ffb84a"), 6); w.boughs(["#d9703c", "#b9504a", "#f09a45"]); } },
  { b: 200, name: "clock tower", r: 0.86, body: "#7d77a6", ink: "#211c3e", ledge: { style: "stone", body: "#2f2a54", top: "#ffe3a1", trim: "#5f5890" }, rail: "#4a3a66",
    tex(w, k, s, y0, y1) { rows(y0, y1, 40, (j, y) => { w.r(-0.4, y, w.W + 0.4, y + 2.5, "#625c8a", 21); if (mod(s + (j & 1) * 2, 4) === 0) w.r(0, y, 2.5, y + 40, "#625c8a", 21); }); stones(w, s, y0, y1, 40, 0.1, ["#8b85b5", "#716b99"], 4); if (mod(s, 32) === 16 || mod(s, 32) === 24) { w.r(6, y0, 24, y1, "#928cbc", 23); w.r(6, y0, 9, y1, "#aaa5d0", 24); } },
    marks(w) { w.lattice(32, 280, 140, (X, y, q, i) => w.dial(X, y + 120, 58, i, { rim: "#e2b45a", face: "#fbeecb", hand: "#2f2a54" }), 4); w.lattice(32, 280, 140, (X, y, q) => w.window(X, y + 100, q, { frame: "#aaa5d0", glass: "#2b2650", lit: "#ffcf5e" }), 20); } },
  { b: 232, name: "clockwork", r: 0.74, body: "#3d3560", ink: "#17132c", ledge: { style: "stone", body: "#241e44", top: "#ffd07a", trim: "#5a4c84" }, rail: "#4a3a66",
    tex(w, k, s, y0, y1) { if (mod(s, 8) === 0) { w.r(0, y0, 14, y1, "#7a5a3c", 22); w.r(0, y0, 3, y1, "#c99a50", 23); } rows(y0, y1, 170, (j, y) => { w.r(-0.4, y, w.W + 0.4, y + 14, "#7a5a3c", 22); w.r(-0.4, y + 11, w.W + 0.4, y + 14.5, "#c99a50", 23); }); },
    marks(w) { w.gears(["#6d5670", "#7a5f62", "#5f4d74"]); } },
  { b: 264, name: "midnight", r: 0.8, body: "#241f3f", ink: "#120f22", ledge: { style: "stone", body: "#15112c", top: "#fff2c4", trim: "#4c4478" }, rail: "#4a3a66",
    tex(w, k, s, y0, y1) { rows(y0, y1, 40, (j, y) => w.r(-0.4, y, w.W + 0.4, y + 2, "#1b1732", 21)); }, marks(w) { w.countdown([[265.5, "3"], [267.5, "2"], [269.5, "1"]], "#ffd07a"); } },
  { b: 272, name: "rocket", r: 0.86, body: "#e8ecf6", ink: "#1b2148", ledge: { style: "hull", body: "#26305e", top: "#ffe9a8", trim: "#5b76c0" }, rail: "#3f3a66",
    tex(w, k, s, y0, y1) { rows(y0, y1, 150, (j, y) => { w.r(-0.4, y, w.W + 0.4, y + 3, "#b4bdd6", 21); if (mod(j, 2) === 0) { w.r(-0.4, y + 20, w.W + 0.4, y + 62, "#4a6fd0", 20); w.r(-0.4, y + 62, w.W + 0.4, y + 68, "#9db8f2", 20); } if (mod(s, 2) === 0) w.r(12, y + 8, 16, y + 12, "#b4bdd6", 22); }); if (mod(s, 8) === 0) w.r(0, y0, 3, y1, "#b4bdd6", 21); },
    marks(w) { w.lattice(16, 300, 0, (X, y, q) => w.port(X, y + 112, 27, q, { frame: "#8f9cc4", glass: "#24305c", lit: "#8ff0ff" }), 4); w.lattice(16, 300, 0, (X, y) => { w.rect(X - 26, y + 188, X + 26, y + 262, "#cdd5ea", 24); for (let i = 0; i < 4; i++) w.rect(X - 20, y + 198 + i * 15, X + 20, y + 205 + i * 15, "#9aa6c8", 25); }, 12); } },
  { b: 304, name: "engines", r: 0.8, body: "#4b5478", ink: "#141833", ledge: { style: "hull", body: "#1d2444", top: "#8ff0ff", trim: "#4a68a8" }, rail: "#3f3a66",
    tex(w, k, s, y0, y1) { const q = mod(s, 8); if (q < 2) { w.r(-0.4, y0, w.W + 0.4, y1, "#3a4262", 21); if (q === 0) w.r(0, y0, 3, y1, "#7a86b0", 22); } if (q === 5) { w.r(6, y0, 22, y1, "#6a75a0", 22); w.r(9, y0, 13, y1, "#a0acd4", 23); } rows(y0, y1, 200, (j, y) => { w.r(-0.4, y, w.W + 0.4, y + 9, "#3a4262", 23); w.r(-0.4, y + 9, w.W + 0.4, y + 12, "#7a86b0", 23); }); },
    marks(w) { w.chase(8, 50, "#ffb03a"); w.lattice(16, 200, 0, (X, y) => { w.disk(X, y + 105, 34, "#2b3152", 24); w.disk(X, y + 105, 27, "#7a86b0", 25); w.disk(X, y + 105, 21, "#2b3152", 26); w.disk(X, y + 105, 10, "#ffb03a", 27); }, 3); } },
  { b: 336, name: "station", r: 0.4, body: "#6f86c0", ink: "#141833", ledge: { style: "hull", body: "#2a3a70", top: "#fff2c4", trim: "#6d92dc" }, rail: "#3f3a66",
    tex(w, k, s, y0, y1) { if (mod(s, 4) === 0) { w.r(0, y0, 7, y1, "#b9c6ea", 23); } rows(y0, y1, 60, (j, y) => { w.r(-0.4, y, w.W + 0.4, y + 5, "#b9c6ea", 22); const q = mod(s, 4), up = mod(j, 2) === 0, a = q * 14; w.line(0, y + 4 + (up ? a : 56 - a), w.W, y + 4 + (up ? a + 14 : 42 - a), 4, "#a9bce8", 21); }); },
    marks(w) { w.panels("#5d6299", "#7b81ba"); w.lattice(8, 240, 60, (X, y, q) => w.port(X, y + 90, 17, q, { frame: "#dbe4fb", glass: "#24305c", lit: "#ffe08a" }), 2); } },
  { b: 368, name: "moon tower", r: 0.86, body: "#b9b6d8", ink: "#1d1a3c", ledge: { style: "stone", body: "#322d5e", top: "#fff7dc", trim: "#6d67a8" }, rail: "#4a3a66",
    tex(w, k, s, y0, y1) { rows(y0, y1, 60, (j, y) => { w.r(-0.4, y, w.W + 0.4, y + 2.5, "#9d99c2", 21); if (mod(s + (j & 1) * 3, 6) === 0) w.r(0, y, 2.5, y + 60, "#9d99c2", 21); }); stones(w, s, y0, y1, 60, 0.09, ["#c8c5e4", "#aaa7cc"], 8); rows(y0, y1, 240, (j, y) => { w.r(-0.4, y - 4, w.W + 0.4, y + 14, "#5a5490", 23); w.r(-0.4, y + 14, w.W + 0.4, y + 17, "#ffe3a1", 24); }); },
    marks(w) { w.lattice(16, 240, 0, (X, y, q, i) => w.star(X, y + 122, 30, i, "#5a5490", "#ffe3a1"), 4); } },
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
