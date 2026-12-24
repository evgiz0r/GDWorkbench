#!/usr/bin/env node
"use strict";
// tools/castle/look.js -- the look of the castle (play: tools/castle/play.js, plan: specs/castle/plan.json by build.js). Four rooms, each one known at
// a glance: a cellar, a dining hall, a library, a throne room. What stands in a room never changes; the hour does, on every way through (sunset,
// night, candlelight, fire, dawn), and with it the colour of the marks that say where he goes on.
// Light and value: behind the play everything is dark and in three tones a room; what carries him is light with a pale edge; what kills is red with a
// pale core, whatever it is (tooth, bat, spider, spark, ghost); marks are the only saturated colour, that of the mode he is or will be.
//   node tools/castle/look.js [--out levels/gdlm_132_castle.gdlvl]        REUSED.md
if (require.main === module) require("../heavy.js").claim();
const P = require("./play.js"), B = require("./build.js"), CK = require("../conceptkit.js"), GL = require("../glyphs.js"), KIT = require("../fxkit.js"), RU = require("../../lib/reuse.js");
const { GD, XL, XR, H, V, FAST, per, T0, TK, WAY, floorY, startOf, endOf, LAST, OUT, SPRINGS, G, TRAP, trapSide, CX, COLS } = P, { mix, smooth } = CK, sec = b => T0 + b * per;
const COL = { cube: "#ffc845", ball: "#c79bff", mini: "#ff8fd0", ship: "#4fd0ff", robot: "#8cf08a" }, RED = "#ff3558", PALE = "#ffe0e4", DARK = "#0b0912";
const L0 = XL - 15, R0 = XR + 15, WALL = 95, TOP = floorY(4), XM = (L0 + R0) / 2, OUT_X = XR + OUT * per * V * FAST;
// the hours: [sky from the top down], what the light does to a wall, how much, the window glass
const HOURS = [
  { sky: ["#4d3a72", "#a8546f", "#f2a05e"], tint: "#5a2a24", k: 0.42, glass: "#f0935a" },
  { sky: ["#0b1030", "#18224f", "#31407c"], tint: "#111a44", k: 0.62, glass: "#3b57a8" },
  { sky: ["#0c2430", "#174452", "#3c7a80"], tint: "#0f3338", k: 0.55, glass: "#4f9c98" },
  { sky: ["#230d1c", "#5a1d2a", "#b4502c"], tint: "#4a1a12", k: 0.6, glass: "#e06a30" },
  { sky: ["#6f64a8", "#e08a90", "#ffd096"], tint: "#5a3c5c", k: 0.5, glass: "#ffc9a0" }];
// a room: its wall, two tones of what stands along it, and its stone: body, shade, edge
const ROOM = [
  { back: ["#1c1f1d", "#2a2e29", "#3a3f36"], body: "#8b9686", shade: "#6d7869", rim: "#dde8d2" },
  { back: ["#241916", "#35241d", "#4a3226"], body: "#b5895f", shade: "#926a46", rim: "#ffe0b0" },
  { back: ["#181c2a", "#262c40", "#38405a"], body: "#8b93bd", shade: "#6b739c", rim: "#dfe4ff" },
  { back: ["#221627", "#36213d", "#503055"], body: "#b092bd", shade: "#8c6f9b", rim: "#ffe6a8" }];
const at3 = (h, r, i) => mix(ROOM[r].back[i], HOURS[h].tint, HOURS[h].k * (i ? 0.85 : 1));

function sign(k, mode, x, y, s, col, z, zo, g, dark = DARK) {
  if (mode === "ship") return k.poly([[x - s * 1.1, y - s * 0.75], [x + s * 1.35, y], [x - s * 1.1, y + s * 0.75], [x - s * 0.55, y]], col, z, zo, g);
  if (mode === "ball") { k.disk(x, y, s * 2, s * 2, col, z, zo, g); k.disk(x, y, s * 1.1, s * 1.1, dark, z, zo + 1, g); return; }
  if (mode === "robot") { k.rect(x - s * 0.8, y - s * 0.1, x + s * 0.8, y + s, col, z, zo, g); k.rect(x - s * 0.8, y - s, x - s * 0.25, y - s * 0.3, col, z, zo, g); k.rect(x + s * 0.25, y - s, x + s * 0.8, y - s * 0.3, col, z, zo, g); k.rect(x - s * 0.4, y + s * 0.3, x + s * 0.5, y + s * 0.6, dark, z, zo + 1, g); return; }
  if (mode === "mini") s *= 0.62; k.rect(x - s, y - s, x + s, y + s, col, z, zo, g); k.rect(x - s * 0.55, y - s * 0.55, x + s * 0.55, y + s * 0.55, dark, z, zo + 1, g);
}

function draw(W, events, path, song) {
  const k = CK.kit({ name: "Five Ways Up", song: song.song, offset: song.offset, period: per, t0: T0, path, header: W.header, bg: DARK, clock: true });
  const { rect, bar, tri, poly, disk, al, mv, tint, hidden, group } = k, R = seed(5), end = path.length / 240;
  // ---- the hours
  const own = n => ({ own: n }), sky = [...Array(12).keys()], skyAt = (h, i) => { const s = HOURS[h].sky, u = i / 11 * 2, j = Math.min(1, Math.floor(u)); return mix(s[j], s[j + 1], u - j); };
  for (let h = 1; h < 5; h++) { const t = sec(startOf(h * 4)) - 0.25, d = 0.9; for (const i of sky) tint(t, skyAt(0, i), "s" + i, skyAt(h, i), d); tint(t, HOURS[0].glass, "glass", HOURS[h].glass, d); for (let r = 0; r < 4; r++) for (let i = 0; i < 3; i++) tint(t, at3(0, r, i), "r" + r + i, at3(h, r, i), d); }
  const back = (r, i, x0, y0, x1, y1, zo) => rect(x0, y0, x1, y1, at3(0, r, i), i < 1 ? "B5" : "B5", zo, null, own("r" + r + i)), backP = (r, i, pts, zo) => poly(pts, at3(0, r, i), "B5", zo, null, own("r" + r + i)), glass = (x0, y0, x1, y1, zo) => rect(x0, y0, x1, y1, HOURS[0].glass, "B5", zo, null, own("glass")), dark = (x0, y0, x1, y1, zo, op) => rect(x0, y0, x1, y1, DARK, "B5", zo, null, op ? { opacity: op } : undefined);
  for (const i of sky) rect(L0 - 1100, TOP + 380 - (i + 1) * 34 - (i === 11 ? 60 : 0), OUT_X + 900, TOP + 380 - i * 34 + (i ? 1 : 80), skyAt(0, i), "B5", 0, null, own("s" + i));
  // ---- behind the play
  for (let r = 0; r < 4; r++) { const y = floorY(r); back(r, 0, L0, y - 30, R0, y + H - 20, 1); back(r, 1, L0, y, R0, y + 26, 2); back(r, 2, L0, y + 24, R0, y + 27, 3); }
  const wide = R0 - L0, X = u => L0 + wide * u, top = r => floorY(r) + H - 30;
  { const y = floorY(0), t = top(0);                                                  // the cellar: arches, barrels, a rack of bottles
    for (let i = 0; i < 5; i++) { const a = X(i / 5), b = X((i + 1) / 5), m = (a + b) / 2, w = (b - a) / 2 - 16; back(0, 1, a - 13, y, a + 13, t, 3); back(0, 2, a - 16, y + 96, a + 16, y + 103, 4); k.band(x => t - 78 + 62 * Math.sqrt(Math.max(0, 1 - ((x - m) / w) ** 2)), () => t, m - w, m + w, 20, at3(0, 0, 1), "B5", 3, null, own("r01")); }
    for (const [u, n] of [[0.1, 3], [0.5, 2], [0.89, 3]]) for (let q = 0; q < n * (n + 1) / 2; q++) { const row = q < n ? 0 : q < 2 * n - 1 ? 1 : 2, i = row === 0 ? q : row === 1 ? q - n : 0, x = X(u) + (i - (n - 1 - row) / 2) * 50, yy = y + row * 40; back(0, 2, x - 22, yy, x + 22, yy + 36, 6); back(0, 1, x - 22, yy + 7, x + 22, yy + 11, 7); back(0, 1, x - 22, yy + 25, x + 22, yy + 29, 7); }
    for (const u of [0.3, 0.7]) { const x = X(u); back(0, 2, x - 62, y, x + 62, y + 104, 5); for (let a = 0; a < 5; a++) for (let b = 0; b < 4; b++) { dark(x - 57 + a * 23.5, y + 6 + b * 25, x - 37 + a * 23.5, y + 26 + b * 25, 6, 0.55); if ((a * 3 + b * 5) % 4) back(0, 2, x - 51 + a * 23.5, y + 11 + b * 25, x - 43 + a * 23.5, y + 20 + b * 25, 7); } } }
  const window_ = (r, x, y, w, h, zo) => { back(r, 2, x - w / 2 - 5, y - 5, x + w / 2 + 5, y + h, zo); back(r, 2, x - w / 2 - 9, y - 9, x + w / 2 + 9, y - 4, zo); tri2(x, y + h, w / 2 + 5, w / 2 + 6, r, zo); glass(x - w / 2, y, x + w / 2, y + h, zo + 1); poly([[x - w / 2, y + h - 0.5], [x + w / 2, y + h - 0.5], [x, y + h + w / 2]], HOURS[0].glass, "B5", zo + 1, null, own("glass")); back(r, 2, x - 1.5, y, x + 1.5, y + h + w / 2 - 2, zo + 2); for (let q = 1; q * 28 < h; q++) back(r, 2, x - w / 2, y + q * 28, x + w / 2, y + q * 28 + 2.5, zo + 2); };
  const tri2 = (x, y, w, h, r, zo) => backP(r, 2, [[x - w, y - 0.5], [x + w, y - 0.5], [x, y + h]], zo);
  { const y = floorY(1), t = top(1);                                                  // the dining hall: tall windows, banners, a hearth
    for (let i = 0; i < 6; i++) { const x = X((i + 0.5) / 6); if (i === 2) continue; window_(1, x, y + 56, 34, 70, 4); }
    for (let i = 0; i <= 6; i++) { const x = X(i / 6) + (i ? 0 : 20) - (i === 6 ? 20 : 0); if (i === 2 || i === 3) continue; back(1, 1, x - 17, y + 62, x + 17, t - 4, 4); backP(1, 1, [[x - 17, y + 62.5], [x + 17, y + 62.5], [x, y + 44]], 4); back(1, 2, x - 22, t - 7, x + 22, t - 3, 5); back(1, 2, x - 11, y + 76, x - 8, t - 8, 5); back(1, 2, x + 8, y + 76, x + 11, t - 8, 5); backP(1, 2, [[x - 7, y + 112], [x, y + 124], [x + 7, y + 112], [x, y + 100]], 5); }
    const x = X(2.5 / 6); back(1, 1, x - 74, y, x + 74, y + 108, 4); back(1, 2, x - 82, y + 104, x + 82, y + 114, 5); back(1, 1, x - 40, y + 114, x + 40, t, 4); dark(x - 48, y, x + 48, y + 74, 5); hearth(x, y); }
  function hearth(x, y) { for (let q = 0; q < 5; q++) { const g = group(), xx = x + (q - 2) * 15, h = 26 + (q % 2 ? 6 : 16) - Math.abs(q - 2) * 3; poly([[xx - 11, y + 5], [xx + 11, y + 5], [xx + 2, y + 5 + h]], "#a8501f", "B4", 1, g); poly([[xx - 6, y + 5], [xx + 6, y + 5], [xx - 1, y + 5 + h * 0.6]], "#d98a3a", "B4", 2, g); for (const w of WAY) if (Math.abs(w.floor - 1) < 1) for (let b = 0; b < 8; b += 0.5) { const t = sec(startOf(w.c) + b * (w.mode === "robot" || w.roof ? 1 / FAST : 1)), d = ((q * 7 + b * 2) % 3) * 1.6; if (t > 0.1) { mv(t, g, 0, d, 0.1, 1); mv(t + 0.11, g, 0, -d, 0.1, 1); } } } rect(x - 40, y, x + 40, y + 6, "#3a2018", "B4", 3); }
  { const y = floorY(2), t = top(2), books = ["r21", "r22"];                          // the library: shelves to the ceiling, a ladder, a round window
    for (let s = 0; s < 7; s++) { const a = X(s / 7) + 8, b = X((s + 1) / 7) - 8; if (s === 3) continue; back(2, 1, a - 5, y, a, t, 4); back(2, 1, b, y, b + 5, t, 4); for (let j = 0; j < 4; j++) { const yy = y + 6 + j * 43; back(2, 1, a, yy - 4, b, yy, 4); for (let x = a + 3; x < b - 8;) { const w = 7 + R() * 9, h = 22 + R() * 13; if (R() > 0.16) { const i = R() > 0.5 ? 1 : 2; rect(x, yy, Math.min(b - 1, x + w), yy + h, at3(0, 2, i), "B5", 5, null, own(books[i - 1])); if (w > 11) dark(x + 2, yy + h - 9, x + w - 2, yy + h - 6.5, 6, 0.4); } x += w + 1.6; } } }
    const x = XM; back(2, 1, x - 52, y, x + 52, y + 42, 4); back(2, 2, x - 58, y + 40, x + 58, y + 46, 5); const cy = y + 112; octo(2, 2, x, cy, 48, 4); for (let q = 0; q < 1; q++) { octG(x, cy, 41, 5); } back(2, 2, x - 41, cy - 1.5, x + 41, cy + 1.5, 6); back(2, 2, x - 1.5, cy - 41, x + 1.5, cy + 41, 6);
    const lx = X(5.45 / 7); for (const d of [0, 26]) bar(lx + d, y, lx + d + 34, t, 4, at3(0, 2, 2), "B5", 8, null, own("r22")); for (let q = 1; q < 8; q++) back(2, 2, lx + 34 * q / 8, y + q * 22, lx + 26 + 34 * q / 8, y + q * 22 + 3, 8); }
  function octo(r, i, x, y, a, zo) { const c = a * 0.414; backP(r, i, [[-a, -c], [-c, -a], [c, -a], [a, -c], [a, c], [c, a], [-c, a], [-a, c]].map(p => [x + p[0], y + p[1]]), zo); }
  function octG(x, y, a, zo) { const c = a * 0.414; poly([[-a, -c], [-c, -a], [c, -a], [a, -c], [a, c], [c, a], [-c, a], [-a, c]].map(p => [x + p[0], y + p[1]]), HOURS[0].glass, "B5", zo, null, own("glass")); }
  let crown; { const y = floorY(3), t = top(3);                                       // the throne room: pillars, drapes, the great window, the throne and its crown
    for (let i = 0; i <= 6; i++) { if (i === 3) continue; const x = X(i / 6) + (i ? 0 : 22) - (i === 6 ? 22 : 0); back(3, 1, x - 15, y, x + 15, t, 5); back(3, 2, x - 5, y + 16, x - 2, t - 16, 6); back(3, 2, x + 3, y + 16, x + 6, t - 16, 6); back(3, 2, x - 21, y, x + 21, y + 11, 6); back(3, 2, x - 21, t - 11, x + 21, t, 6); }
    for (const i of [0, 1, 4, 5]) { const x = X((i + 0.5) / 6); window_(3, x, y + 48, 44, 84, 3); }
    for (const d of [-1, 1]) { for (let q = 0; q < 4; q++) backP(3, q % 2 ? 1 : 2, [[XM + d * (62 + q * 26), t], [XM + d * (90 + q * 26), t], [XM + d * (118 + q * 16), y + 62], [XM + d * (110 + q * 16), y]].map(p => p), 4); }
    window_(3, XM, y + 58, 92, 58, 2);
    back(3, 1, XM - 64, y, XM + 64, y + 12, 6); back(3, 1, XM - 46, y + 12, XM + 46, y + 22, 6); back(3, 2, XM - 24, y + 22, XM + 24, y + 104, 6); backP(3, 2, [[XM - 24, y + 103], [XM + 24, y + 103], [XM, y + 124]], 6); back(3, 1, XM - 16, y + 48, XM + 16, y + 98, 7); back(3, 2, XM - 32, y + 22, XM - 22, y + 58, 7); back(3, 2, XM + 22, y + 22, XM + 32, y + 58, 7); back(3, 1, XM - 22, y + 40, XM + 22, y + 48, 8);
    crown = group(); const cy = y + 50; rect(XM - 13, cy, XM + 13, cy + 7, "#e8b440", "B4", 5, crown); for (const d of [-9, 0, 9]) poly([[XM + d - 5, cy + 6.5], [XM + d + 5, cy + 6.5], [XM + d * 1.25, cy + (d ? 17 : 20)]], "#e8b440", "B4", 5, crown); rect(XM - 13, cy, XM + 13, cy + 2, "#fff0b0", "B4", 6, crown); }
  // the crown is his the first time he comes by; the bell rings and it is night
  { let t = 0; for (let i = TK(startOf(3)); i < TK(endOf(3)); i++) if ((path[i].x - XM) * WAY[3].dir > -20) { t = i / 240; break; } const p = k.posAt(t + 0.3); mv(t - 0.05, crown, p.x - XM, p.y - floorY(3) - 50, 0.32, 2); al(t + 0.2, crown, 0, 0.15); }
  // ---- small things that move, in time: a clock in the library, a lamp in the hall, a mouse in the cellar, candles by the throne
  const visits = f => WAY.filter(w => w.floor === f && !w.roof).map(w => ({ w, a: sec(startOf(w.c)) - 1, b: sec(endOf(w.c)) + 0.6 }));
  { const x = X(3.12 / 7) - 26, y = floorY(2) + 46, g = group(), c = group(); back(2, 1, x - 14, y, x + 14, y + 86, 6); backP(2, 1, [[x - 18, y + 85], [x + 18, y + 85], [x, y + 99]], 6); disk(x, y + 70, 21, 21, at3(0, 2, 2), "B4", 1, null, 0); dark(x - 9, y + 8, x + 9, y + 54, 7, 0.6); rect(x - 0.8, y + 70, x + 0.8, y + 78, DARK, "B4", 2); rect(x, y + 69.2, x + 6, y + 70.8, DARK, "B4", 2);
    rect(x - 1, y + 14, x + 1, y + 52, at3(0, 2, 2), "B4", 2, g); disk(x, y + 14, 11, 11, "#b08a4a", "B4", 3, g); for (const v of visits(2)) for (let t = v.a, q = 0; t < v.b; t += per, q++) mv(Math.max(0, t), g, q % 2 ? 6 : -6, 0, per, 1); }
  { const y = floorY(1) + H - 30; for (const u of [0.2, 0.8]) { const x = X(u), g = group(); rect(x - 1, y - 38, x + 1, y, "#6b4a34", "B4", 1, g); rect(x - 32, y - 42, x + 32, y - 37, "#6b4a34", "B4", 2, g); for (const d of [-28, -10, 10, 28]) { rect(x + d - 2, y - 38, x + d + 2, y - 29, "#b59a7a", "B4", 2, g); poly([[x + d - 3, y - 29], [x + d + 3, y - 29], [x + d, y - 20]], "#e8a04a", "B4", 3, g); } for (const v of visits(1)) for (let t = v.a, q = 0; t < v.b; t += per * 2, q++) mv(Math.max(0, t), g, q % 2 ? 5 : -5, 0, per * 2, 1); } }
  { const y = floorY(3); for (const u of [0.335, 0.665]) for (const d of [-14, 0, 14]) { const x = X(u) + d, h = d ? 34 : 46; rect(x - 2.5, y + 24, x + 2.5, y + h + 8, "#a08aa8", "B4", 2); const g = group(); poly([[x - 3.5, y + h + 7.5], [x + 3.5, y + h + 7.5], [x, y + h + 19]], "#e8b04a", "B4", 3, g); for (const v of visits(3)) for (let b = 0; b < 9; b += 1) { const t = v.a + (b + (d + 14) / 40) * per; if (t > 0) { al(t, g, 0.55, 0.08); al(t + 0.1, g, 1, 0.2); } } } for (const u of [0.335, 0.665]) { rect(X(u) - 20, y + 20, X(u) + 20, y + 25, "#7a6684", "B4", 2); rect(X(u) - 2, y, X(u) + 2, y + 20, "#7a6684", "B4", 2); } }
  visits(0).forEach((v, q) => { const y = floorY(0), g = hidden(), d = v.w.dir, x = d > 0 ? X(0.3) : X(0.7), c = "#5d6a5c"; disk(x, y + 5, 16, 9, c, "B4", 4, g); disk(x + d * 8, y + 6, 8, 7, c, "B4", 4, g); disk(x + d * 6, y + 10, 5, 5, c, "B4", 5, g); bar(x - d * 7, y + 4, x - d * 20, y + 7, 1.6, c, "B4", 4, g); al(Math.max(0.05, v.a), g, 1, 0.1); mv(v.a + 1.3, g, d * wide * 0.36, 0, 2.4, 0); al(v.a + 3.7, g, 0, 0.1); });
  // ---- what carries him
  const at = new Set(W.cells.filter(c => c.c === "#").map(c => c.k + "," + Math.round(c.x) + "," + Math.round(c.y))), rows = new Map();
  for (const c of W.cells) if (c.c === "#") { const key = c.k + "|" + c.what + "|" + c.y; if (!rows.has(key)) rows.set(key, { r: Math.min(c.k, 3), k: c.k, what: c.what, y: c.y, xs: [] }); rows.get(key).xs.push(c.x); }
  const stone = (r, x0, x1, y0, y1, q = {}) => { const S = ROOM[r]; rect(x0, y0, x1, y1, S.body, "B2", 2); rect(x0, y0, x1, y0 + 7, S.shade, "B2", 3); if (q.lip !== false) rect(x0, y0, x1, y0 + 2, S.rim, "B2", 5); if (q.rim !== false) rect(x0, y1 - 3, x1, y1, S.rim, "B2", 5); };
  const joint = (r, x, y0, y1, w = 2) => rect(x - w / 2, y0, x + w / 2, y1, ROOM[r].shade, "B2", 4);
  const inside = { // the face of a piece standing in a room
    0: (x0, x1, y0, y1) => { const n = Math.max(1, Math.round((x1 - x0) / 34)), w = (x1 - x0) / n; for (let i = 0; i < n; i++) { const a = x0 + i * w, b = a + w; if (i) joint(0, a, y0 + 3, y1 - 3, 2.4); bar(a + 5, y0 + 9, b - 5, y1 - 5, 3, ROOM[0].shade, "B2", 4); } },       // crates
    1: (x0, x1, y0, y1) => { rect(x0, y0 + 13, x1, y0 + 15, ROOM[1].shade, "B2", 4); for (let x = x0 + 15; x < x1 - 5; x += 30) poly([[x - 6, y1 - 4], [x + 6, y1 - 4], [x, y1 - 12]], ROOM[1].rim, "B2", 4); },                                                          // a table with its cloth
    2: (x0, x1, y0, y1) => { rect(x0, y0 + 14, x1, y0 + 16.5, ROOM[2].shade, "B2", 4); for (let x = x0 + 5; x < x1 - 6; x += 7.5) rect(x, y0 + 17, x + 4.6, y1 - 5 - (Math.round(x * 7) % 3) * 1.6, ROOM[2].shade, "B2", 4); },                                                 // a bookcase
    3: (x0, x1, y0, y1) => { rect(x0 + 5, y0 + 10, x1 - 5, y1 - 7, ROOM[3].shade, "B2", 4); for (let x = x0 + 15; x < x1 - 5; x += 30) poly([[x - 5, (y0 + y1) / 2 + 1], [x, (y0 + y1) / 2 + 7], [x + 5, (y0 + y1) / 2 + 1], [x, (y0 + y1) / 2 - 5]], ROOM[3].rim, "B2", 5); } };        // a dais
  for (const { r, k: kk, what, y, xs } of rows.values()) { xs.sort((a, b) => a - b); for (let i = 0; i < xs.length;) { let j = i; while (j + 1 < xs.length && xs[j + 1] - xs[j] < 34) j++; let x0 = xs[i] - 15, x1 = xs[j] + 15; const y0 = y - 15, y1 = y + 15; i = j + 1;
    if (what === "slab" || what === "roof") { if (x0 < XL + 5) x0 = L0; if (x1 > XR - 5) x1 = R0; const f = what === "roof" ? 3 : Math.max(0, kk); stone(f, x0, x1, y0, y1); for (let x = Math.ceil(x0 / 46) * 46; x < x1 - 8; x += 46) if (x > x0 + 8) joint(f, x, y0 + 8, y1 - 4); }
    else if (what === "hang") { const low = !at.has(kk + "," + Math.round(xs[j]) + "," + Math.round(y - 30)); rect(x0, y0, x1, y1, ROOM[r].body, "B2", 2); rect(x0 + 5, y0 + (low ? 11 : 0), x1 - 5, y1, ROOM[r].shade, "B2", 3); if (low) { rect(x0, y0, x1, y0 + 8, ROOM[r].body, "B2", 4); rect(x0, y0, x1, y0 + 3, ROOM[r].rim, "B2", 5); } }
    else if (what === "post") stone(r, x0, x1, y0, y1, { lip: false });
    else { const f = floorY(kk); stone(r, x0, x1, y0, y1); inside[r](x0, x1, y0, y1); if (y0 > f + 4) { rect(x0 + 5, f, x1 - 5, y0, mix(ROOM[r].shade, DARK, 0.45), "B2", 1); rect(x0 + 5, f, x0 + 11, y0, ROOM[r].shade, "B2", 2); rect(x1 - 11, f, x1 - 5, y0, ROOM[r].shade, "B2", 2); } } } }
  // the trapdoors: planks that slide into the wall for the one way that goes through
  const when = (w, d) => { const x0 = w.dir > 0 ? XL : XR; for (let t = w.c ? TK(startOf(w.c)) : 0; t < path.length; t++) if ((path[t].x - x0) * w.dir > d) return t / 240; return end; };
  for (let t = 1; t <= 4; t++) { const g = group(), right = trapSide(t) > 0, x0 = right ? CX(COLS - TRAP) - 15 : L0, x1 = right ? R0 : CX(TRAP - 1) + 15, y = floorY(t), go = (right ? 1 : -1) * (x1 - x0 + 2);
    rect(x0, y - 28, x1, y - 2, "#a98a5e", "B2", 6, g); rect(x0, y - 3, x1, y, "#ffe9b8", "B2", 8, g); rect(x0, y - 30, x1, y - 27, "#ffe9b8", "B2", 8, g); for (let x = x0 + 20; x < x1 - 8; x += 22) rect(x, y - 27, x + 2.4, y - 3, "#7a6040", "B2", 7, g); rect(x0, y - 18, x1, y - 13, "#7a6040", "B2", 7, g);
    WAY.forEach((w, i) => { const n = WAY[i + 1]; if (!n || n.floor === w.floor || Math.max(n.floor, w.floor) !== t) return; const a = when(w, 200), b = when(n, w.mode === "robot" ? 190 : 165); mv(a, g, go, 0, 0.3, 2); mv(b, g, -go, 0, 0.18, 1); }); }
  // ---- what kills
  const tooth = (x, y, h, g) => { tri(x - 13, x + 13, y, h, RED, "B1", 3, g); tri(x - 5, x + 5, y, h * 0.55, PALE, "B1", 4, g); };
  for (const c of W.cells) if (c.c === "^") tooth(c.x, c.y - 15, 27); else if (c.c === "v") tooth(c.x, c.y + 15, -27);
  // a guard is there for one way through: a bat at night, a spider by candlelight, a spark of the fire, a ghost at dawn
  const beast = { cube(x, y, g) { const t = floorTop(y); for (let q = y + 14; q < t; q += 11) rect(x - 2, q, x + 2, q + 7, "#d9d0e2", "B1", 2, g); beast.ship(x, y, g); },
    ball(x, y, g) { for (const d of [-1, 1]) poly([[x + d * 5, y - 3], [x + d * 23, y + 11], [x + d * 20, y - 5], [x + d * 13, y - 2]], RED, "B1", 3, g); disk(x, y, 19, 19, RED, "B1", 4, g); for (const d of [-1, 1]) { poly([[x + d * 2, y + 7], [x + d * 8, y + 5], [x + d * 7, y + 14]], RED, "B1", 4, g); rect(x + d * 4 - 1.7, y - 1, x + d * 4 + 1.7, y + 3, PALE, "B1", 5, g); } },
    mini(x, y, g) { rect(x - 0.8, y, x + 0.8, floorTop(y), PALE, "B1", 1, g); for (const d of [-1, 1]) for (const e of [-6, 0, 6]) { bar(x + d * 5, y + e * 0.5, x + d * 15, y + e + 4, 2.2, RED, "B1", 3, g); bar(x + d * 15, y + e + 4, x + d * 19, y + e - 5, 2.2, RED, "B1", 3, g); } disk(x, y, 19, 19, RED, "B1", 4, g); rect(x - 5, y - 4, x - 2, y, PALE, "B1", 5, g); rect(x + 2, y - 4, x + 5, y, PALE, "B1", 5, g); },
    ship(x, y, g) { for (let i = 0; i < 6; i++) { const a = i * 1.0472; poly([[x + Math.cos(a - 0.35) * 8, y + Math.sin(a - 0.35) * 8], [x + Math.cos(a + 0.35) * 8, y + Math.sin(a + 0.35) * 8], [x + Math.cos(a) * 16, y + Math.sin(a) * 16]], RED, "B1", 3, g); } disk(x, y, 20, 20, RED, "B1", 4, g); disk(x, y, 9, 9, PALE, "B1", 5, g); },
    robot(x, y, g) { disk(x, y + 2, 22, 20, RED, "B1", 4, g); rect(x - 11, y - 9, x + 11, y + 2, RED, "B1", 4, g); for (const d of [-7, 0, 7]) poly([[x + d - 4, y - 8.5], [x + d + 4, y - 8.5], [x + d, y - 15]], RED, "B1", 4, g); rect(x - 6, y, x - 2, y + 5, PALE, "B1", 5, g); rect(x + 2, y, x + 6, y + 5, PALE, "B1", 5, g); } };
  function floorTop(y) { const f = Math.floor((y - P.Y0) / H); return floorY(f) + H - 30; }
  for (const [c, x, y, kind] of B.load().guards) { const g = hidden(), a = c ? sec(startOf(c)) : 0, b = sec(endOf(c)); if (kind === "up") tooth(x, y - 15, 27, g); else if (kind === "down") tooth(x, y + 15, -27, g); else (beast[WAY[c].mode] || beast.ship)(x, y, g); al(Math.max(0.02, a - 0.7), g, 1, 0.35); al(b + 0.05, g, 0, 0.3); }
  // ---- the outer walls, the door he comes in by, the town wall at the end
  const wall = (x0, x1, y0, y1, col = "#4c4560", line = "#393349") => { rect(x0, y0, x1, y1, col, "B1", 6); for (let y = y0 + 34; y < y1; y += 35) rect(x0, y, x1, y + 2, line, "B1", 7); let n = 0; for (let y = y0; y < y1; y += 35, n++) for (let x = x0 + (n % 2 ? 26 : 52); x < x1 - 6; x += 52) rect(x, y, x + 2, Math.min(y1, y + 35), line, "B1", 7); };
  wall(L0 - WALL, L0, P.Y0 - 260, P.Y0 - 30); wall(L0 - WALL, L0, P.Y0 + 70, TOP); wall(R0, R0 + WALL, P.Y0 - 260, TOP - 29); wall(L0, R0, P.Y0 - 260, P.Y0 - 30);
  rect(L0 - WALL, P.Y0, L0, P.Y0 + 70, "#15121e", "B4", 1); stone(0, L0 - 960, L0, P.Y0 - 30, P.Y0); wall(L0 - 960, L0 - WALL, P.Y0 - 260, P.Y0 - 30); for (let x = L0 - 940; x < L0 - 8; x += 46) joint(0, x, P.Y0 - 22, P.Y0 - 4);
  rect(L0 - 1100, P.Y0 - 30, L0 - WALL, TOP + 5, skyAt(0, 11), "B5", 1, null, own("s11"));
  for (const [col, h, st, zo, sd] of [["#c9785a", 118, 170, 1, 4], ["#8a4a55", 66, 120, 2, 8]]) { const q = seed(sd); for (let x = L0 - 960; x < L0 - 100; x += st) { const w = st * (0.8 + q() * 0.4), hh = h * (0.75 + q() * 0.5); poly([[x - w, P.Y0 - 27], [Math.min(x + w, L0 - 8), P.Y0 - 27], [Math.min(x + w * 0.25, L0 - 30), P.Y0 + hh], [x - w * 0.3, P.Y0 + hh * 0.86]], col, "B5", 20 + zo); poly([[x - w * 0.96, P.Y0 - 27], [Math.min(x + w * 0.94, L0 - 9), P.Y0 - 27], [Math.min(x + w * 0.2, L0 - 34), P.Y0 + hh * 0.95], [x - w * 0.24, P.Y0 + hh * 0.83]], col, "B5", 20 + zo); } }
  { const a = group(); mv(0, a, 0, 74, 0); mv(sec(0.45), a, 0, -74, 0.22); for (let x = L0 - 40; x < L0 - 4; x += 11) rect(x, P.Y0, x + 4, P.Y0 + 70, "#b9a9c9", "B2", 7, a); for (const d of [18, 48]) rect(L0 - 42, P.Y0 + d, L0, P.Y0 + d + 4, "#b9a9c9", "B2", 8, a); }
  // the roof: two turrets with their flags, seen every time he is up there
  for (const x of [L0 - WALL + 6, R0 - 6]) { if (x > XM) continue; }
  const flag = (x, y, h, col, z = "B4") => { rect(x - 2, y, x + 2, y + h, "#d9d0e2", z, 8); const a = [0, 1].map(() => group()); poly([[x + 2, y + h - 3], [x + 46, y + h - 13], [x + 2, y + h - 25]], col, z, 7, a[0]); };
  flag(L0 - 46, TOP, 118, COL.cube); wall(L0 - WALL, L0 - 4, TOP, TOP + 26);
  // ---- marks: the turn, what he will be, the way, the time
  WAY.forEach((w, i) => { const n = WAY[i + 1]; if (!n) return; const f = w.mode === "robot" ? 1 / FAST : 1, x = w.dir > 0 ? XR - 14 : XL + 14, y = floorY(w.floor), col = COL[n.mode], g = hidden(), from = sec(startOf(i)), to = sec(endOf(i)); al(i ? from + 0.4 : 0, g, 0.35, i ? 0.25 : 0); al(to - 3.5 * per * f, g, 1, 0.15); al(to + 0.6 * per, g, 0, 0.2);
    const way = Math.sign(n.floor - w.floor), ex = w.dir > 0 ? R0 : L0, y0 = way > 0 ? y + 60 : way < 0 ? y - 80 : y + 20, y1 = way > 0 ? y + 260 : way < 0 ? y + 100 : y + 160;
    rect(ex - w.dir * 5, y0, ex, y1, col, "B1", 9, g);
    for (let m = 0; m < 3; m++) { const q = group(), s = way || 0, X = x - w.dir * 6, Yq = way ? y + (way > 0 ? 118 : 12) + s * m * 18 : y + 95, xx = way ? X : X - w.dir * m * 16, d = -w.dir;
      poly(way ? [[xx - 10, Yq], [xx, Yq + s * 10], [xx + 10, Yq], [xx + 10, Yq + s * 5], [xx, Yq + s * 15], [xx - 10, Yq + s * 5]] : [[xx, Yq - 10], [xx + d * 10, Yq], [xx, Yq + 10], [xx + d * 5, Yq + 10], [xx + d * 15, Yq], [xx + d * 5, Yq - 10]], col, "B3", 6, [g, q]);
      al(0, q, 0.35, 0); for (let e = 4; e < 9; e++) { const t = from + (e + m * 0.16) * per * f; if (t > 0) { al(t, q, 1, 0.05); al(t + 0.12, q, 0.35, 0.22); } } }
    if (n.mode !== w.mode && !n.roof) { const gx = x + n.dir * 34, v = hidden(), Y = floorY(n.floor); al(to - 2.6 * per * f, v, 1, 0.2); al(to + 0.9 * per, v, 0, 0.3); rect(gx - 2.5, Y, gx + 2.5, Y + 180, col, "B3", 5, v); rect(Math.min(gx, gx + n.dir * 74), Y, Math.max(gx, gx + n.dir * 74), Y + 180, col, "B4", 9, v, { opacity: 0.2 }); sign(k, n.mode, gx + n.dir * 40, Y + 104, 15, col, "B3", 6, v); } });
  // the way: small squares, taken one by one; a bigger tilted one where the button goes down, and it is held along a bright line in the ship and the robot
  const press = events.filter(e => e.type === "press").map(e => e.tick);
  WAY.forEach((w, i) => { const t0 = i ? TK(startOf(i)) : TK(0) - 60, t1 = Math.min(TK(endOf(i)), path.length), col = mix(COL[w.mode], "#ffffff", 0.3), show = [0, 1, 2, 3].map(() => hidden()); show.forEach((g, m) => al(i ? t0 / 240 - 0.55 + m * 0.08 : 0, g, 1, i ? 0.12 : 0));
    const dot = (t, big) => { const p = path[t], u = (t - t0) / (t1 - t0), e = group(), gs = [show[Math.max(0, Math.min(3, Math.floor(u * 4)))], e]; if (big) { bar(p.x - 5.5, p.y, p.x + 5.5, p.y, 11, "#ffffff", "B3", 4, gs); k.out[k.out.length - 1].rot = 45; } else rect(p.x - 2.7, p.y - 2.7, p.x + 2.7, p.y + 2.7, col, "B3", 3, gs); al(t / 240 - 0.02, e, 0, 0.03); };
    const big = press.filter(t => t >= t0 && t < t1); big.forEach(t => dot(t, true)); for (let t = t0 + 12; t < t1; t += 27) if (!big.some(b => Math.abs(b - t) < 15)) dot(t); });
  // a board in every room: one light for every way he has been through it
  for (let f = 0; f < 4; f++) { const y = floorY(f) + 156, x0 = XM - 62; const n = WAY.filter(w => w.floor === f && !w.roof).length; back(f, 2, x0 - 15, y - 11, x0 + (n - 1) * 31 + 15, y + 11, 11);   // a dark board, so no sign sits on a bright window
    WAY.filter(w => w.floor === f && !w.roof).forEach((w, m) => { const x = x0 + m * 31, yy = y, g = hidden(); sign(k, w.mode, x, yy, 7, at3(0, f, 2), "B4", 2, null); sign(k, w.mode, x, yy, 7, mix(COL[w.mode], DARK, 0.15), "B4", 4, g); al(sec((startOf(w.c) + endOf(w.c)) / 2), g, 1, 0.15); }); }
  // a pad or an orb is on the screen for its own way only
  for (const o of W.objs) if (+o.id === 1332 || +o.id === 1333) { const i = +o.props[57] - 100, g = hidden(); o.props = { ...o.props, 57: o.props[57] + "." + g }; o.show = true; al(i ? sec(startOf(i)) + 0.05 : 0, g, 1, i ? 0.15 : 0); al(sec(endOf(i)) + 0.6 * per, g, 0, 0.1); } else if (+o.id === 35) o.show = true;
  // a landing lights the edge he comes down on
  { let was = true; const last = TK(LAST); for (let t = 240; t < last; t++) { const p = path[t], on = !!p.grounded; if (on && !was && path[t - 12] && !path[t - 12].grounded) { const g = hidden(), s = p.grav < 0 ? 1 : -1, hh = p.mini ? 9 : 15, y = p.y + s * hh; rect(p.x - 24, y - 1.6, p.x + 24, y + 1.6, "#fffaf0", "B1", 2, g); al(t / 240, g, 0.95, 0.02); al(t / 240 + 0.05, g, 0, 0.3); } was = on; } }
  // the fourth way: the fire comes after him, never faster than he is
  for (const w of WAY.filter(q => q.mode === "ship")) { const g = group(), x = (w.dir > 0 ? XL : XR) - w.dir * 250, y = floorY(w.floor), a = sec(startOf(w.c)), d = 8 * per; mv(0, g, 0, -4000, 0); mv(a - 0.05, g, 0, 4000, 0); mv(a, g, w.dir * V * d, 0, d, 0); mv(a + d + 0.05, g, 0, -4000, 0);
    for (const [q, col, zo] of [[0, "#4a2810", 1], [26, "#8a4a16", 2], [52, "#c07a26", 3], [96, "#5a2e14", 4]]) { rect(Math.min(x - w.dir * 460, x - w.dir * (q + 20)), y, Math.max(x - w.dir * 460, x - w.dir * (q + 20)), y + 180, col, "B4", zo + 10, g); for (let j = 0; j < 4; j++) { const yy = y + j * 45; poly([[x - w.dir * (q + 20.5), yy], [x - w.dir * (q + 20.5), yy + 45], [x + w.dir * ((j % 2 ? 16 : 34) - q), yy + 30]], col, "B4", zo + 10, g); } } }
  outside(k, path, { flag, wall, sign });
  // ---- the picture goes with him inside the walls; it moves on to the next room a little before he does
  const Zm = 0.88, half = 284.5 / Zm, lo = L0 - 70 + half, hi = R0 + 70 - half, LT = TK(LAST);
  const aim = t => { t = Math.max(0, Math.min(path.length - 1, t)); const p = path[t]; if (t >= LT - 60) return [p.x + 120, TOP + 96]; let i = 0; while (i < 20 && t >= TK(endOf(i))) i++; const w = WAY[i], x = p.x + w.dir * 105, free = w.roof ? 1 : 0; return [i === 0 ? Math.min(hi, x) : free ? Math.max(lo, x) : Math.max(lo, Math.min(hi, x)), floorY(w.floor) + 96]; };
  k.camera(t => { const i = Math.round(t * 240); let x = 0, y = 0, n = 0, m = 0; for (let d = -100; d <= 120; d += 10) { x += aim(i + d)[0]; n++; } for (let d = -90; d <= 190; d += 10) { y += aim(i + d)[1]; m++; } return { x: Math.min(x / n, OUT_X - 60), y: y / m }; }, [[0, Zm]]);
  k.trg.push(...KIT.streak({ group, xAt: () => -14, yAt: () => path[0].y, offAtStart() {}, pal: { light: [255, 240, 214] } }, { t0: 0, t1: end, size: 9, life: 0.3 }));
  return k;
}
const seed = s => { let a = s; return () => { a = (a * 1103515245 + 12345) & 0x7fffffff; return a / 0x7fffffff; }; };
// off the roof and along the town wall into the morning: every spring throws up a row of banners, and the sun stands over it all
function outside(k, path, { flag, wall }) { const { rect, poly, mv, al, group } = k, R = seed(9), x0 = R0 - 10, x1 = OUT_X + 500, t0 = sec(LAST) - 1.2, t1 = path.length / 240, far = f => { const g = group(); mv(t0, g, (OUT_X - XR) * f, 0, t1 - t0, 0); al(0, g, 0, 0); al(sec(startOf(16)), g, 1, 1); return g; };
  // the battlements he runs along, and the wall under them
  wall(R0 + WALL, x1, TOP - 420, TOP - 30); rect(R0, TOP - 30, x1, TOP, ROOM[3].body, "B2", 9); rect(R0, TOP - 3, x1, TOP, ROOM[3].rim, "B2", 11); rect(R0, TOP - 30, x1, TOP - 23, ROOM[3].shade, "B2", 10); for (let x = R0 + 30; x < x1; x += 46) rect(x, TOP - 22, x + 2, TOP - 4, ROOM[3].shade, "B2", 10);
  const sun = far(0.92), sx = XR + 210, sy = TOP + 128; for (const [r, op] of [[150, 0.1], [112, 0.14], [80, 0.2]]) k.disk(sx, sy, r * 2, r * 2, "#fff2c8", "B5", 12, sun, 0, { opacity: op }); k.disk(sx, sy, 104, 104, "#fff3c4", "B5", 13, sun);
  for (const [f, col, h, step] of [[0.7, "#b57a95", 78, 190], [0.45, "#8f5f88", 52, 150]]) { const g = far(f); for (let x = x0 - 300; x < x0 + (OUT_X - XR) * (1 - f) + 900; x += step) { const w = step * (0.9 + R() * 0.5), hh = h * (0.7 + R() * 0.6); poly([[x - w, TOP - 27], [x + w, TOP - 27], [x + w * 0.25, TOP + hh], [x - w * 0.3, TOP + hh * 0.86]], col, "B4", f > 0.6 ? 0 : 2, g); poly([[x - w * 0.96, TOP - 27], [x + w * 0.94, TOP - 27], [x + w * 0.2, TOP + hh * 0.95], [x - w * 0.24, TOP + hh * 0.83]], col, "B4", f > 0.6 ? 0 : 2, g); } }   // twice: GD lets the sky through the seam between two triangles
  { const g = far(0.2); for (let x = x0 + 120; x < OUT_X + 500; x += 88 + R() * 60) { const w = 34 + R() * 26, h = 16 + R() * 26; rect(x, TOP - 27, x + w, TOP + h, "#6d4a74", "B4", 4, g); poly([[x - 6, TOP + h - 0.5], [x + w + 6, TOP + h - 0.5], [x + w / 2, TOP + h + 22]], "#573a62", "B4", 5, g); rect(x + w / 2 - 3, TOP + h - 13, x + w / 2 + 3, TOP + h - 5, "#ffd98a", "B4", 6, g); } }
  // banners out of the wall, two at every spring, as he is thrown over them; birds go up
  SPRINGS.concat([7, 9, 11]).forEach((b, i) => { const x = XR + b * per * V * FAST, t = sec(LAST) + b * per / 1, col = Object.values(COL)[i % 5]; for (const d of [0, 1]) { const g = group(), X = x + 62 + d * 56; mv(0, g, 0, -110, 0); mv(sec(LAST + b * 1), g, 0, 110, 0.35, 10); rect(X - 2, TOP - 28, X + 2, TOP + 74, "#efe6f2", "B3", 1, g); poly([[X + 2, TOP + 72], [X + 40, TOP + 62], [X + 2, TOP + 46]], col, "B3", 0, g); }
    for (let q = 0; q < 3; q++) { const g = group(), X = x + 120 + q * 34, Y = TOP + 40 + q * 14; al(0, g, 0, 0); al(t, g, 1, 0.1); mv(t, g, 170, 120 + q * 20, 2.2, 2); poly([[X, Y], [X - 12, Y + 7], [X - 5, Y - 0.5]], "#4a3358", "B4", 9, g); poly([[X, Y], [X + 12, Y + 7], [X + 5, Y - 0.5]], "#4a3358", "B4", 9, g); } });
  // who made it, painted on the wall
  { const g = group(), X = OUT_X - 40, Y = TOP - 52; for (const [s, h, dy] of [["MADE BY EVGIZ0R", 14, 0], ["GDWORKBENCH", 9, -19]]) for (const q of GL.text(X, Y + dy, s, { h, style: "clean", ch: k.C("#ffe6a8"), layer: 3, z: 12, g, wrap: 60 })) k.put(q); }
}
module.exports = { draw, COL, ROOM, HOURS };
if (require.main === module) { const plan = B.load(), W = P.world(plan.rooms, plan.guards), i = process.argv.indexOf("--out"), out = i > 0 ? process.argv[i + 1] : "levels/gdlm_132_castle.gdlvl", path = RU.play(GD, W.objs, W.header, plan.events, B.END); if (path.dead) { console.log("the route dies", path.dead, path.length); process.exit(1); }
  draw(W, plan.events, path, CK.songAt(1007509, 32, T0)).save(W.objs, plan.events, out, { cover: true, tuck: true }); }
