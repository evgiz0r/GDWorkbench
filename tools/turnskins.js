// tools/turnskins.js -- the times of the turning tower (TOWERS.md A) as data, from the first life to 2400 and back to the first life: what he stands on in each, the sky over it, and for the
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
    // what is on the rock is another thing every few beats, none of it twice (Evgeni 2026-12-24: "it looks all the same when we climb the tower")
    marks(w) { const B = "#d9c09c", dk = "#7d5c56", dd = "#654850", lt = "#eedcb8", at = (b, dy) => [w.xB(b), w.yAt(w.xB(b)) + dy], TAU = 2 * Math.PI;
      // a shell as big as he is ten times over, wound up in the stone
      { const [X, y] = at(35.2, 84), p = Array.from({ length: 37 }, (_, i) => { const t = i / 36 * 2.6 * TAU, q = 74 * Math.exp(-0.11 * t); return [X + q * Math.cos(t), y + q * Math.sin(t), 46 * Math.exp(-0.11 * t) + 2]; }); w.limb(p, dk, 26, 1); w.limb(p.map(q => [q[0], q[1], q[2] * 0.74]), B, 28, 1); for (let i = 0; i < 17; i++) { const t = i / 17 * 1.6 * TAU, q = 74 * Math.exp(-0.11 * t), h = 17 * Math.exp(-0.11 * t); w.bar(X + (q - h) * Math.cos(t), y + (q - h) * Math.sin(t), X + (q + h) * Math.cos(t + 0.08), y + (q + h) * Math.sin(t + 0.08), 4, dk, 30); } }
      // three toes, again and again: somebody heavy went up here
      for (let i = 0; i < 5; i++) { const [X, y] = at(37.4 + i * 0.75, -96 + i * 13 + (i % 2) * 34), a = 0.5 + 0.2 * (rnd(i, 4) - 0.5); for (const [d, l] of [[-0.6, 26], [0, 34], [0.6, 25]]) w.limb([[X, y, 13], [X + l * 0.6 * Math.cos(a + d), y + l * 0.6 * Math.sin(a + d), 11], [X + l * Math.cos(a + d), y + l * Math.sin(a + d), 4]], dd, 27, 2); }
      // the whole of a long neck, head to tail, half a turn of the rock long
      { const X0 = w.xB(40.6), y0 = w.yAt(X0 + 300) + 74, P = (u, v) => [X0 + u, y0 + v], neck = [[-10, 66, 9], [24, 62, 10], [70, 40, 11], [120, 14, 13], [170, 4, 15], [230, 12, 17], [290, 14, 17], [350, 6, 15], [410, -8, 12], [470, -26, 9], [530, -36, 7], [590, -34, 4]].map(q => [...P(q[0], q[1]), q[2]]);
        w.limb(neck.map(q => [q[0], q[1] - 3, q[2] + 7]), dk, 26, 3); w.limb(neck, B, 28, 3); for (let i = 0; i < 46; i++) { const f = i / 46 * 11, k = Math.floor(f), t = f - k, a = neck[k], b = neck[Math.min(11, k + 1)], x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t, h = a[2] + (b[2] - a[2]) * t; w.bar(x, y + h * 0.4, x + 2, y + h * 1.05, 4, B, 28); w.bar(x + 5, y - h * 0.5, x + 5, y + h * 0.5, 1.8, dk, 29); }
        w.poly([P(-12, 72), P(-34, 70), P(-52, 58), P(-50, 52), P(-14, 56)], B, 28); w.poly([P(-50, 49), P(-16, 52), P(-18, 47), P(-46, 45)], B, 28); w.disk(...P(-22, 63), 4.5, dk, 30);
        for (let i = 0; i < 9; i++) { const u = 176 + i * 14, h = [44, 60, 70, 76, 77, 74, 66, 54, 40][i]; w.limb([[...P(u, 4), 6], [...P(u - 13, -h * 0.5), 5.4], [...P(u + 2, -h), 3]], B, 27, 2); }
        for (const [u, k, f] of [[178, 1, 0], [198, -1, 0], [308, 1, 1], [330, -1, 1]]) w.limb([[...P(u, 0), 13], [...P(u + 12 * k, -52), 9], [...P(u + 4 * k, -58), 10], [...P(u - 2 * k, -106), 8], [...P(u + 8 * k, -114), 7]], k > 0 ? B : "#c2a688", k > 0 ? 28 : 25, 2); }
      // a hollow with a nest in it: eggs, no two of a size, one of them open
      { const [X, y] = at(47.6, -70); w.limb([[X - 86, y + 6, 40], [X - 40, y + 18, 84], [X + 10, y + 22, 96], [X + 64, y + 8, 52], [X + 92, y, 20]], dd, 26, 3); w.limb([[X - 74, y + 4, 26], [X - 36, y + 16, 66], [X + 10, y + 18, 76], [X + 60, y + 4, 34]], "#4b3542", 27, 3); w.limb([[X - 62, y - 16, 12], [X - 10, y - 21, 16], [X + 46, y - 14, 11]], "#a98a5c", 30, 3); for (let i = 0; i < 12; i++) w.bar(X - 60 + i * 9, y - 20 + 5 * rnd(i, 8), X - 46 + i * 9, y - 13 + 7 * rnd(i, 9), 2.4, "#c8a872", 31); for (const [u, v, r2, k] of [[-34, 0, 13, 0], [-8, 5, 17, 1], [20, 1, 14, 0], [38, -3, 10, 0]]) { { const o = Array.from({ length: 14 }, (_, i) => { const t = i / 14 * TAU, h = Math.sin(t); return [X + u + r2 * 0.78 * Math.cos(t), y + v - 10 + r2 * (h > 0 ? 1.25 : 0.75) * h * (k && h > 0.3 ? 0.62 + 0.2 * (i % 2) : 1)]; }); w.poly(o, k ? "#efe4c8" : "#dccba4", 29); } } }
      // water breaks out of a crack and falls down the wall
      { const [X, y] = at(50.8, 118), p = ["#8fc4cc", "#b8e0e0", "#74b0bc"], run = [0, 1, 2].map(() => w.c.group()); w.limb([[X - 34, y + 10, 8], [X, y + 4, 22], [X + 36, y + 12, 9]], dd, 28, 3); for (let i = 0; i < 7; i++) w.rect(X - 21 + i * 6, y - 420 + 14 * rnd(i, 5), X - 14.6 + i * 6, y + 2 - 5 * rnd(i, 6), p[i % 3], 29); for (let i = 0; i < 7; i++) for (let k = 0; k < 9; k++) w.rect(X - 20 + i * 6, y - 34 - k * 45 - 30 * rnd(i, k), X - 17.4 + i * 6, y - 12 - k * 45 - 30 * rnd(i, k), "#f0fbf8", 30, run[(k + i) % 3]); run.forEach((g, k) => { w.al(-16, g, k ? 0 : 1, 0); for (let q = 46; q < 58; q += 0.75) { w.al(w.xB(q + k * 0.25), g, 1, 0.03); w.al(w.xB(q + k * 0.25 + 0.25), g, 0, 0.1); } }); }
      // a hunter's skull, taller than he can jump
      { const [X, y] = at(54.4, -52), P = (u, v) => [X + u * 1.25, y + v * 1.25], q = (l, col, zo) => w.poly(l.map(v => P(...v)), col, zo); for (const [col, zo, e] of [[dk, 26, 4], [B, 28, 0]]) { q([[-72 - e, 4], [-66 - e, 26 + e], [-20, 44 + e], [-20, 0 - e]], col, zo); q([[-20, 44 + e], [34, 54 + e], [62 + e, 40], [62 + e, 0 - e], [-20, 0 - e]], col, zo); q([[-70 - e, -14], [-62, -4], [56 + e, -10], [66 + e, 6], [60, -26 - e], [-30, -32 - e]], col, zo); }
        q([[-8, 30], [6, 36], [14, 18], [-2, 10]], dd, 30); q([[24, 42], [42, 38], [38, 20], [22, 24]], dd, 30); q([[-52, 24], [-40, 28], [-36, 18], [-50, 16]], dd, 30); q([[-70, 4], [58, 0], [56, -10], [-62, -5]], dd, 29); for (let i = 0; i < 9; i++) { const u = -66 + i * 11, h = 13 + 6 * rnd(i, 12); q([[u, 5], [u + 9, 4], [u + 4, 5 - h]], lt, 31); if (i < 8) q([[u + 5, -6], [u + 12, -6], [u + 9, 4]], lt, 31); } }
      // fire in the cracks: one lights up after another as the stone comes nearer
      for (let k = 0; k < 9; k++) { let [X, y] = at(56 + k * 1.05, -150 + 250 * rnd(k, 14)), a = 0.5 + 2 * rnd(k, 15); const g = w.c.group(); for (let i = 0; i < 6; i++) { const l = 18 + 24 * rnd(k, i, 16), X2 = X + l * Math.cos(a), y2 = y + l * Math.sin(a), t = 7 - i; w.bar(X, y, X2, y2, t + 7, dd, 27); w.bar(X, y, X2, y2, t + 3, "#ff8838", 28, g); w.bar(X, y, X2, y2, t * 0.6, "#ffe08a", 29, g); if (i === 2) w.bar(X2, y2, X2 + 26 * Math.cos(a - 1), y2 + 26 * Math.sin(a - 1), 3.4, "#ff9040", 28, g); X = X2; y = y2; a += (rnd(k, i, 17) - 0.5) * 1.7; } w.al(-16, g, 0, 0); w.al(w.xB(54.5 + k * 1), g, 1, 0.5); }
      // roots and moss hang where they like
      for (let k = 0; k < 11; k++) { const [X, y] = at(33 + k * 2.75 + 1.3 * rnd(k, 18), 190), n = 2 + Math.floor(3 * rnd(k, 19)); for (let i = 0; i < n; i++) { const l = 60 + 130 * rnd(k, i, 20), u = X + i * 13; w.limb([[u, y + 40, 7], [u + 6, y - l * 0.4, 6], [u - 5, y - l * 0.75, 5], [u + 4, y - l, 3]], k > 7 ? "#6a5a50" : i % 2 ? "#5f8a64" : "#4f7a5e", 33, 3); } } } },
  { b: 64, name: "fire", icon: "fire", tie: "rope", wall: "rock", ink: "#1c1230", rail: "#5a3a48", ledge: L("rock", "#453050", "#ffdc96", "#93637a") },
  { b: 80, name: "ice", icon: "flake", tie: "rope", wall: "ice", ink: "#1e3a60", rail: "#4a6ea0", ledge: L("ice", "#3c70a8", "#ffffff", "#a4d8f6") },
  { b: 96, name: "pyramids", icon: "pyramid", tie: "rope", ink: "#4a2c2c", rail: "#8a5a44", ledge: L("sand", "#94623f", "#fff4cc", "#dcaa68") },
  { b: 128, name: "castle", icon: "castle", tie: "iron", ink: "#2c2238", rail: "#5c4658", ledge: L("stone", "#4c3f5c", "#ffe2a4", "#8f7c98") },
  { b: 160, name: "voyage", icon: "sail", tie: "rope", wall: "plank", ink: "#2b2038", rail: "#6e4838", ledge: L("plank", "#6a4434", "#ffecc4", "#b08058") },
  { b: 184, name: "steam", icon: "train", tie: "iron", ink: "#2a1e30", rail: "#6a4450", ledge: L("girder", "#46303f", "#ffe0a0", "#b87860") },
  // a hundred floors of stone and gold: rows of windows, some lit
  { b: 200, name: "skyscraper", icon: "tower", tie: "neon", ink: "#1f1a3a", rail: "#5a4666", ledge: L("stone", "#2f2954", "#ffe3a1", "#b08a58"), r: 0.86, body: "#7a6c98",
    tex(w, k, s, y0, y1) { band(w, y0, y1, 70, [[0, 9, "#655885"], [9, 12, "#d8a868", 21]]); band(w, y0, y1, 280, [[210, 226, "#8d7fae", 21], [226, 230, "#e8c07a", 22]]); },
    marks(w) { const at = (b, dy) => [w.xB(b), w.yAt(w.xB(b)) + dy], holes = [[208.4, 60, 150, 92], [214.6, -84, 62, 80], [220.4, 86, 84, 84], [227.2, -62, 262, 470]].map(([b, dy, h, v]) => [...at(b, dy), h, v]);
      w.lattice(4, 70, 0, (X, y, q, i) => { if (holes.some(o => Math.abs(X - o[0]) < o[2] + 14 && Math.abs(y + 40 - o[1]) < o[3])) return; w.rect(X - 13, y + 19, X + 13, y + 63, "#574a78", 28); if (i % 3 === 0) w.light(X, y + 20, q, g => w.rect(X - 10, y + 22, X + 10, y + 60, "#ffd67e", 30, g)); else w.rect(X - 10, y + 22, X + 10, y + 60, i % 7 === 1 ? "#c89a78" : "#3f3560", 29); }, 1);
      // a hall two floors high where they dance
      { const [X, y, h] = holes[0]; w.rect(X - h, y - 58, X + h, y + 58, "#574a78", 28); w.rect(X - h + 6, y - 52, X + h - 6, y + 52, "#f0bc70", 29); for (let i = 0; i < 6; i++) { w.rect(X - h + 6 + i * 48 - 3, y - 52, X - h + 6 + i * 48 + 3, y + 52, "#574a78", 34); w.poly([[X - h + 14 + i * 48, y + 46], [X - h + 46 + i * 48, y + 46], [X - h + 30 + i * 48, y + 24]], "#ffe6a8", 30); } for (let i = 0; i < 9; i++) { const x = X - h + 24 + i * 32 + 8 * rnd(i, 3), t = 34 + 6 * rnd(i, 4); w.poly([[x - 9, y - 52], [x + 9, y - 52], [x + 3, y - 52 + t], [x - 3, y - 52 + t]], "#5a3f66", 32); w.disk(x, y - 48 + t, 5, "#5a3f66", 32); w.bar(x, y - 58 + t, x + 13 * (i % 2 ? 1 : -1), y - 50 + t, 3, "#5a3f66", 32); } }
      // the clock of the house
      { const [X, y] = holes[1]; w.dial(X, y, 54, 0, { rim: "#d8a868", face: "#f4e2c0", hand: "#4a3a62" }); }
      // a wing of stone over the street
      { const [X, y] = holes[2]; for (let i = 0; i < 7; i++) for (const s of [-1, 1]) w.poly([[X + s * 8, y - 34 + i * 7], [X + s * 8, y - 24 + i * 7], [X + s * (70 - i * 2), y + 6 + i * 9], [X + s * (74 - i * 2), y - 2 + i * 9]], i % 2 ? "#d8a868" : "#b98a68", 29 + i % 2); w.poly([[X - 13, y - 44], [X + 13, y - 44], [X + 8, y + 40], [X - 8, y + 40]], "#e8c07a", 31); w.poly([[X - 8, y + 38], [X + 8, y + 38], [X + 3, y + 58], [X - 6, y + 54]], "#e8c07a", 31); }
      // not finished yet: bare steel, the evening behind it, and the men who build it have their lunch on a beam
      { const [X, y] = [holes[3][0], holes[3][1]], S0 = "#3a2f5e", x0 = X - 250, x1 = X + 420; w.rect(x0, y - 420, x1, y + 490, "#8a5a8c", 28); w.rect(x0, y - 420, x1, y - 120, "#a8688c", 29); for (let i = 0; i < 13; i++) w.rect(x0, y - 420 + i * 70 - 4, x1, y - 420 + i * 70 + 4, S0, 32); for (let i = 0; i < 7; i++) { const x = x0 + i * 110; w.rect(x - 5, y - 420, x + 5, y + 420, S0, 33); if (i < 6) for (let k = 0; k < 12; k++) if (rnd(i, k, 7) < 0.4) w.bar(x, y - 420 + k * 70, x + 110, y - 350 + k * 70, 4, "#54447a", 31); }
        for (let i = 0; i < 8; i++) { const x = X - 92 + i * 27, v = y + 4, C = "#241c40"; w.rect(x - 4, v, x + 4, v + 21, C, 36); w.disk(x + (i % 3 - 1), v + 27, 5, C, 36); w.rect(x - 6, v + 29, x + 7, v + 32, C, 36); w.bar(x - 2, v + 2, x + 6, v - 3, 4, C, 36); w.bar(x + 6, v - 3, x + 5 + (i % 3 - 1) * 3, v - 17, 3.4, C, 36); w.bar(x, v + 15, x + 9 * (i % 2 ? 1 : -1), v + 9, 3, C, 36); } } } },
  { b: 232, name: "inside the computer", icon: "screen", tie: "chip", wall: "chip", ink: "#07181d", rail: "#2f6a5a", ledge: L("chip", "#0f3a35", "#d8ffe8", "#4fc79a") },
  { b: 264, name: "midnight", icon: "spark", tie: "chip", ink: "#120f22", rail: "#4a3a66", ledge: L("chip", "#15112c", "#fff2c4", "#6a5fa0") },
  { b: 272, name: "robots build", icon: "robot", tie: "neon", ink: "#1b2148", rail: "#3f3a66", ledge: L("robot", "#26305e", "#ffe9a8", "#5b76c0") },
  { b: 304, name: "robots cure", icon: "heart", tie: "neon", ink: "#1d2440", rail: "#4a4a78", ledge: L("glass", "#344070", "#ffffff", "#8fd0d8") },
  { b: 336, name: "space", icon: "rocket", tie: "neon", wall: "hull", ink: "#141833", rail: "#3f3a66", ledge: L("hull", "#2a3a70", "#fff2c4", "#6d92dc") },
  { b: 368, name: "teleport", icon: "jump", tie: "neon", ink: "#1d1a3c", rail: "#4a3a66", ledge: L("glass", "#2c3a72", "#f2fbff", "#7fe0ea") },
  { b: 384, name: "space-time", icon: "planet", tie: "neon", ink: "#1a1636", rail: "#4a3a66", ledge: L("hull", "#352c66", "#fff2c4", "#b08ae0") },
  { b: 400.8, name: "first life again", icon: "cell", tie: "rope", ink: "#0c2c40", rail: "#2f5f74", ledge: L("reef", "#1c5264", "#eafff2", "#56b8a8") },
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
  [272, 0.12, "#ffd08a #ff9a4c #f0644e #a03f6c #4c3270 #1c2150"], [275.5, 1.2, "#ffd9a8 #ffbf94 #ee9c98 #b886ac #7f7cb8 #5470b4"], [283, 5, "#fbeed0 #e8e8dc #bcdcea #92c6e8 #6aa8dc #4a88c8"], [297, 4, "#fff0c8 #ffe4b8 #e8d8c8 #b4cce0 #80b0dc #5890cc"],
  [304, 2, "#f4fbe8 #dcf2e4 #b4e2e4 #8accde #64b0d4 #4694c4"], [319.4, 0.5, "#8c3f66 #7c365f #6a2f58 #5a294f #4a2246 #3c1c3c"], [326, 4, "#9a4c6c #8a4268 #74365f #602e56 #4e264c #3e1e40"], [332.8, 0.6, "#ff9e78 #d8687a #94487a #5a3670 #302a5e #161c44"],
  [337, 4, "#7f3c90 #5d368c #3f2f7c #282663 #171a47 #0c102d"], [352, 5, "#2f64a6 #2f4d97 #2b3a80 #212a65 #161b47 #0c102d"],
  // the worlds he is sent through
  [367.6, 0.6, "#4f4192 #3e3b88 #2e3376 #20285e #151c44 #0b102c"], [372.5, 0.25, "#bff0e0 #8adcd8 #56bccc #3a94b8 #2c6c9c #20487c"], [376.5, 0.25, "#ffcf90 #f8a878 #dc7c74 #a85a78 #6c4474 #3c305c"], [380.5, 0.25, "#a8c0f8 #8898ec #6e74d4 #5454b0 #3a3a88 #242660"],
  [384, 0.8, "#5a2f7c #41286c #2c205a #1c1a48 #121336 #0a0c24"],
  // and back through everything
  [390.6, 0.9, "#e8604e #a83f64 #64336c #372c62 #1f244e #121838"], [393.6, 0.9, "#8d4a90 #664392 #483c84 #353572 #262a5c #1a2047"], [396.4, 0.9, "#f4c090 #e8a084 #cc8084 #a06884 #74547c #50446c"], [398.9, 0.9, "#fbcb84 #f8bf7e #ffbf88 #e8b09c #b8a8b4 #86a0c0"], [401.4, 0.9, "#b8d4f0 #94b8e6 #7fa4dc #5f82c8 #4664ac #344c8c"], [404.0, 1.2, "#8ad0b0 #6ab4a8 #4a949c #347890 #245c7c #184668"], [407.2, 1.6, "#0f3a56 #14506c #1c6a84 #2a8a9c #3f9ca4 #5cb4b4"],
].map(([b, secs, c]) => ({ b, secs, c: c.split(" ") }));
// the count: [beat, number, unit]; between two of the same unit it runs evenly, a new unit starts at once
const YEARS = [[0, 3500, "MILLION YEARS AGO"], [20, 900], [30, 420], [31.5, 250], [44, 150], [63.5, 66], [64.6, 400, "THOUSAND YEARS AGO"], [78.5, 90], [80, 40], [94, 12], [96, 2650, "YEARS BC"], [124, 2560], [127.75, 1], [128, 1100, "THE YEAR"], [156, 1240], [160, 1480], [164, 1492], [181, 1522], [184, 1880], [197, 1889], [200, 1930], [228, 1934], [232, 1978], [262, 1998], [264, 1999], [271.9, 1999], [272, 2000], [274, 2000], [275, 2020], [277, 2027], [288, 2030], [302, 2032], [304, 2033], [333, 2036], [336, 2037], [365, 2040], [368, 2100], [383, 2118], [384, 2150], [388.5, 2400], [389, 2400], [392.5, 1930], [395.5, 1500], [398.5, 1], [399, 1, "YEARS BC"], [401.2, 9000], [401.6, 12, "THOUSAND YEARS AGO"], [404.6, 900], [405, 1, "MILLION YEARS AGO"], [411, 3500], [416, 3500]];
module.exports = { YEARS, SKINS, SKY, rnd, mod, rows };
