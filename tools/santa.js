// node tools/santa.js [--bare] [--secs N: under ~12 the valley alone] [--out levels/gdlm_135_santa_sleigh.gdlvl]
// GDLM 135, Santa's sleigh: a first look (DEPTH3D.md "Santa's sleigh"; Evgeni 2026-12-27: "Santa as the main guy, and the trail ... those will
// be the deers", "just some beginning like ideas ... starting just with the ship", "visually it should be ... not small").
// A plain ship flight over a snow valley at night, no obstacles: hidden soft blocks over and under the valley, a flight of long waves.
//   the sleigh rides on the real player (lock to player x and y); it tips its nose up on a press and down on a release (event trigger 3604),
//   the deer run BEHIND him on his own path: each follows his height a moment later. GD's follow player y (1814) moves every OBJECT to the
//   height by itself, so a whole drawing would close up on one line: a one-object helper follows the player, the drawing follows the
//   helper (follow 1347). The string of lights between them is one bead per delay, so it bends along his path.
// Depth: sky, mountains, town and woods slide slower the farther they are (lock to player x with a share), the snow in front slides faster.
"use strict";
if (require.main === module) require("./heavy.js").claim();
const fs = require("fs"), path = require("path"), { writeGdlvl, GD } = require("./io.js");
const FX = require("./effects.js"), K = require("./scenekit.js"), { brush } = require("./brush.js"), { rig } = require("./rig.js"), SG = require("./signature.js"), TOWN = require("./santatown.js");
const TPS = 240, V = 311.58, B = 30, T = FX.T;
const SONG = { id: 785100, at: 15 };              // a stand-in: he has not picked the song
const YC = 600, LOW = 497, HIGH = 657;            // the valley's middle; the lowest / highest his centre can get
const HIDE = { 135: "1" }, FREE = { 111: "1" };
const O = (id, x, y, props = {}) => ({ id, x: +x.toFixed(2), y: +y.toFixed(2), rot: 0, flipX: false, flipY: false, props: Object.assign({}, props) });

// ---- the play: a wish line of long waves, flown by a beam over holds and releases every 0.1 s
const valley = t => 577 + 44 * Math.sin(t * 1.15 - 0.2) + 14 * Math.sin(t * 0.73 + 1);
function fly(secs, PRESS = 25, CALM = 1) {
  const objects = [], SPAWN = 9990, h0 = GD.DEFAULT_HEADER, header = /(^|,)kA36,/.test(h0) ? h0.replace(/(^|,)kA36,\d+/, "$1kA36," + SPAWN) : h0 + ",kA36," + SPAWN, xEnd = secs * V;
  objects.push(O(3801, 15, 560, { 57: String(SPAWN), 135: "1", 155: "1" }), O(13, 45, 560, { ...HIDE, ...FREE, 116: "1", 507: "1" }));
  const town = xEnd > TOWN.T0 + 1000, wish = t => town && TOWN.wish(t * V) || valley(t), saw = (x, y, q) => O(1705, x, y, { ...HIDE, 32: (q / 32.3).toFixed(3) });
  for (let x = -45; x < xEnd - 30; x += B) { const far = town && x > TOWN.T0 - 300; objects.push(O(1, x, (far ? TOWN.LOW : LOW) - 30, HIDE), O(1, x, (far ? TOWN.HIGH : HIGH) + 30, HIDE)); }
  if (town) objects.push(...TOWN.solids(O, saw, HIDE));
  const last = O(1, xEnd - 15, (town ? TOWN.LOW : LOW) - 30, HIDE); objects.push(last);
  const w = GD.makeWorld(objects, header), step = 24, s0 = GD.startState(w); s0.used = []; while (s0.mode !== "ship" && s0.tick < 240) GD.step(w, s0, { press: false, held: false });
  let beam = [{ s: s0, h: false, ev: [], c: 0, since: 9 }];
  while (!beam[0].s.done && beam[0].s.tick < secs * TPS + 60) {
    const nx = []; for (const n of beam) for (const h of n.since < 3 ? [n.h] : [false, true]) {
      const m = { s: GD.cloneState(n.s), h, ev: h !== n.h ? n.ev.concat({ tick: n.s.tick, type: h ? "press" : "release" }) : n.ev, c: n.c + (h !== n.h ? PRESS : 0), since: h !== n.h ? 0 : n.since + 1 }; let pr = h && !n.h;
      for (let k = 0; k < step && !m.s.dead; k++) { GD.step(w, m.s, { press: pr, held: h }); pr = false; } if (m.s.dead) continue;
      const e = m.s.y - wish(m.s.tick / TPS); m.c += e * e * 0.12 + (m.s.vy || 0) ** 2 * CALM + Math.max(0, Math.abs(m.s.vy || 0) - 3.2) * 60 + Math.max(0, Math.abs(e) - 40) * 12; nx.push(m); }
    if (!nx.length) throw new Error("santa: no flight"); nx.sort((a, b) => a.c - b.c); const seen = new Set(); beam = nx.filter(n => { const k = [Math.round(n.s.y / 5), Math.round((n.s.vy || 0) * 3), n.h, n.since].join(); return !seen.has(k) && seen.add(k); }).slice(0, 160); }
  return { objects, header, events: beam[0].ev, xEnd, town };
}

// ---- the drawings, each on a rig (tools/rig.js) with its middle at (0, 0), facing right
const INK = "#1c1230";
// a filled shape with a dark line round it: the line is bars along the edge, half under the shape (a bigger dark copy came out with ragged edges)
const inked = (D, pts, col, d = 0, w = 2.2, n = 4) => { const C = require("./rig.js").curve(pts, n, true); let a = 0; C.forEach((p, i) => { const q = C[(i + 1) % C.length]; a += p[0] * q[1] - q[0] * p[1]; }); if (a < 0) C.reverse();
  D.limb(C.concat([C[0]]).map(p => [p[0], p[1], 2 * w + 0.6]), INK, d, 1); D.poly(C, col, d + 1); return D; };
const gift = (D, x, y, w, h, col, rib, d) => { D.rect(x - w / 2 - 1.6, y - 1.6, x + w / 2 + 1.6, y + h + 1.6, INK, d); D.rect(x - w / 2, y, x + w / 2, y + h, col, d + 1); D.rect(x - 2, y, x + 2, y + h, rib, d + 2); D.rect(x - w / 2, y + h * 0.5 - 1.8, x + w / 2, y + h * 0.5 + 1.8, rib, d + 2);
  D.disk(x - 4, y + h + 2.5, 8, 5.5, rib, d + 2); D.disk(x + 4, y + h + 2.5, 8, 5.5, rib, d + 2); };
function sleigh(r) {
  const D = r.on(), gold = "#f5b83d", goldD = "#b87420", red = "#d8232f", redD = "#8e1226", cream = "#fff3df";
  // the far runner, then the near one: that gap is the sleigh's width
  D.limb([[-50, -15, 3.6], [-10, -16, 3.6], [44, -15, 3.6], [68, -5, 3.6], [72, 8, 3.6], [64, 12, 3.2]], goldD, 0); for (const x of [-30, 8, 40]) D.bar(x, -16, x - 1, -4, 3, goldD, 0);
  // the inside, seen over the near side
  inked(D, [[-56, 40], [-49, 22], [-34, 12], [6, 9], [34, 13], [50, 25], [61, 31], [40, 0], [-40, 0]], redD, 2);
  // the sack and what looks out of it
  gift(D, -44, 33, 15, 15, "#3f7fe0", "#ffe07a", 5); gift(D, -23, 38, 17, 14, "#37a860", "#fff3df", 5); gift(D, -33, 43, 13, 15, "#e0518d", "#ffe07a", 4);
  inked(D, [[-52, 8], [-55, 24], [-46, 38], [-32, 42], [-17, 38], [-10, 24], [-12, 8]], "#8a5a34", 9); D.limb([[-48, 33, 4], [-32, 37, 4], [-15, 33, 4]], "#c98d52", 11); D.limb([[-44, 26, 2.4], [-40, 16, 2.4]], "#6d4426", 11); D.limb([[-24, 28, 2.4], [-22, 16, 2.4]], "#6d4426", 11);
  // Santa: coat, arms with the reins, beard, face, hat
  inked(D, [[-13, 6], [-14, 24], [-6, 36], [8, 37], [19, 26], [21, 6]], red, 13); D.limb([[-12, 12, 6], [4, 9.5, 6], [20, 12, 6]], "#2a1a26", 15); D.disk(9, 10, 8, 8, gold, 16);
  D.limb([[2, 29, 13.5], [16, 21, 12.5], [30, 23, 11]], INK, 17); D.limb([[2, 29, 10], [16, 21, 9], [28, 23, 8]], "#ef3440", 18); D.disk(29, 23, 9, 11, cream, 19); D.disk(35, 24, 10, 10, INK, 19); D.disk(35, 24, 7.4, 7.4, "#2f7d4a", 20);
  r.part("head", 5, 36); const H = r.on("head");
  H.disk(6, 46, 27, 27, INK, 20); H.disk(6, 46, 23, 23, "#f2b98f", 21);
  inked(H, [[-6, 45], [-7, 35], [-1, 25], [9, 22], [18, 28], [20, 38], [17, 42], [10, 41], [2, 44]], cream, 22, 1.8); H.limb([[5, 41, 5.5], [13, 40, 6.5], [20, 42, 3]], "#ffffff", 25);
  H.disk(17.5, 45, 7.5, 6.5, "#e8806c", 26); H.disk(11, 49.5, 3.4, 4.6, INK, 26); H.disk(11.8, 50.6, 1.3, 1.3, "#ffffff", 27); H.bar(7, 54, 14, 54.5, 2.6, "#ffffff", 26); H.disk(4, 43.5, 5, 3.6, "#e8806c", 26); H.disk(-4, 47, 5, 7, "#e8a27c", 25);
  r.part("hat", 2, 58); const h = r.on("hat"); inked(h, [[-9, 55], [-6, 66], [-2, 73], [-14, 71], [-25, 62], [-27, 57], [-20, 60], [-12, 63], [-7, 62], [17, 56]].slice(0, 6).concat([[-18, 63], [-7, 62], [6, 70], [15, 63], [18, 55]]), "#ef3440", 27, 1.8, 3); h.disk(-27, 55, 13, 13, INK, 29); h.disk(-27, 55, 10, 10, "#ffffff", 30);
  H.limb([[-8, 54.5, 11], [5, 57.5, 11], [18, 55, 11]], INK, 31, 4); H.limb([[-8, 54.5, 8], [5, 57.5, 8], [18, 55, 8]], "#ffffff", 32, 4);
  // the near side: one sweep from the tall back to the curl in front
  inked(D, [[-60, 47], [-66, 41], [-60, 36], [-55, 22], [-48, -2], [-30, -9], [22, -9], [46, -4], [60, 12], [70, 27], [64, 34], [57, 31], [58, 25], [46, 16], [30, 9], [4, 5], [-24, 7], [-40, 17], [-48, 34], [-53, 45]], red, 34, 2.4);
  D.limb([[-55, 43, 4.4], [-47, 28, 4.4], [-39, 16, 4.4], [-24, 7.5, 4.4], [4, 5, 4.4], [30, 9, 4.4], [47, 17, 4.4], [58, 27, 4.4]], gold, 36, 4); D.disk(64, 29, 9, 9, gold, 37); D.disk(-60, 42, 9, 9, gold, 37);
  D.limb([[-46, -4, 2.6], [-28, -5.5, 2.6], [22, -5.5, 2.6], [44, -1, 2.6]], redD, 36); // a gold scroll on the side
  D.limb([[-34, 1, 2.8], [-24, -1.5, 2.8], [-12, 1, 2.8], [0, -1.5, 2.8], [12, 1, 2.8], [24, 0, 2.8], [36, 4, 2.8]], gold, 37); for (const [x, y] of [[-29, 5], [-6, 1.5], [18, 3.5]]) D.disk(x, y - 1, 4.4, 4.4, "#ffe9a8", 38);
  for (const x of [-34, 2, 34]) { D.bar(x, -8, x - 3, -25, 5.6, INK, 38); D.bar(x, -8, x - 3, -25, 3.2, gold, 39); }
  const run = w => [[-64, -22, w], [-54, -26, w], [-10, -26.5, w], [46, -26, w], [70, -17, w], [79, -2, w], [74, 8, w], [66, 5, w * 0.9]]; D.limb(run(8), INK, 40, 4); D.limb(run(5), gold, 41, 4); D.limb([[-52, -25, 1.6], [-10, -25.3, 1.6], [45, -24.8, 1.6]], "#ffe9a8", 42);
  // the lantern on the front curl
  D.bar(70, 28, 78, 25, 2.6, INK, 40); D.rect(73.5, 10, 83.5, 23, INK, 41); D.rect(75.5, 12, 81.5, 21, "#ffdf86", 42);
}
// far = the one running beside him on the far side: darker
function deer(r, o = {}) {
  const t = o.far ? { a: "#7a4a35", b: "#93654a", c: "#c7a78c", hoof: "#2c1a22", ant: "#b08a62" } : { a: "#a5663e", b: "#c08656", c: "#f2dcc0", hoof: "#3a2028", ant: "#e8c592" }, red = o.far ? "#a01c30" : "#d8232f", gold = o.far ? "#c98f35" : "#f5b83d";
  const leg = (n, u, v, back, dark, d) => { r.part(n, u, v); const D = r.on(n), col = dark ? (o.far ? "#5f3828" : "#7f4c31") : t.a, L = back ? [[0, 3, 13], [-2, -7, 9], [-7, -15, 5.6], [-4, -25, 4.6], [-3, -32, 4.6]] : [[0, 3, 11], [1, -8, 7.5], [2, -17, 5.4], [0, -26, 4.4], [2, -32, 4.6]], at = (w = 0) => L.map(p => [u + p[0], v + p[1], p[2] + w]);
    D.limb(at(3.4), INK, d); D.limb(at(), col, d + 1); D.limb(at().slice(-2).map((p, i) => [p[0], p[1], 5.4 + i]), t.hoof, d + 2); };
  leg("hf", -17, -4, true, true, 0); leg("ff", 19, -5, false, true, 0);
  const D = r.on(); D.limb([[-27, 9, 9], [-35, 15, 6]], INK, 3); D.limb([[-27, 9, 6], [-34, 14.5, 3.6]], t.c, 4);
  inked(D, [[-28, 7], [-27, -5], [-15, -9], [2, -8], [18, -11], [27, -2], [28, 10], [18, 13], [-2, 10], [-18, 13]], t.a, 5); D.poly([[-20, -6], [2, -5], [17, -8], [22, -4], [4, 0], [-14, 0]], t.b, 7);
  leg("hn", -20, -3, true, false, 8); leg("fn", 16, -5, false, false, 8);
  r.part("head", 21, 7); const H = r.on("head"), ant = (dx, c, d, w) => { H.limb([[33 + dx, 39, 3.4 + w], [27 + dx, 49, 3.2 + w], [30 + dx, 59, 2.8 + w], [36 + dx, 65, 2 + w]], c, d); H.limb([[27 + dx, 48, 2.8 + w], [19 + dx, 54, 2.4 + w], [17 + dx, 60, 1.8 + w]], c, d); H.limb([[29 + dx, 56, 2.4 + w], [23 + dx, 63, 1.8 + w]], c, d); H.limb([[29 + dx, 44, 2.6 + w], [37 + dx, 50, 1.8 + w]], c, d); };
  ant(6, INK, 10, 2.4); ant(6, "#a37a55", 11, 0);
  H.limb([[17, 4, 23], [26, 18, 17], [34, 31, 14]], INK, 12); H.limb([[17, 4, 19.5], [26, 18, 13.5], [34, 31, 11]], t.a, 13); H.limb([[25, 3, 8], [32, 17, 5]], t.c, 14);
  inked(H, [[26, 34], [31, 42], [40, 41], [51, 33], [55, 27], [50, 23], [38, 25], [29, 27]], t.a, 15, 1.8); H.limb([[47, 27, 6], [52, 27, 6]], t.c, 17); inked(H, [[27, 38], [16, 43], [14, 39], [22, 34]], t.a, 15, 1.6);
  H.disk(55, 29.5, o.red ? 11 : 8, o.red ? 10.5 : 7.5, INK, 18); H.disk(55, 29.5, o.red ? 8.4 : 5, o.red ? 8 : 4.6, o.red ? "#ff3140" : "#3a2028", 19); if (o.red) H.disk(56.4, 31.2, 2.4, 2.4, "#ffd0c8", 20);
  H.disk(39.5, 35, 4.4, 5.4, INK, 18); H.disk(40.6, 36.4, 1.5, 1.5, "#ffffff", 19); ant(0, INK, 18, 2.4); ant(0, t.ant, 19, 0);
  // the harness: a collar with a bell, a blanket
  H.limb([[13, 16, 6.5], [21, 12, 6.5], [31, 6, 6.5]], red, 20); H.disk(31, 3, 8.4, 8.4, INK, 21); H.disk(31, 3, 6, 6, gold, 22);
  D.poly([[-14, 13], [7, 11.5], [8, -5], [-13, -6]], red, 20); D.bar(-13.5, -5, 8, -4, 2.6, gold, 21); D.disk(-3, 4, 7, 7, gold, 21);
}

function dress(L) {
  const lv = { header: L.header, objects: L.objects.slice() }, run = GD.run(GD.makeWorld(lv.objects, lv.header), L.events); if (!run.done) throw new Error("santa: the route dies at " + Math.round(run.path[run.path.length - 1].x));
  const p = run.path, x0 = p[0].x, y0 = p[0].y, t1 = (p.length - 1) / TPS, xE = p[p.length - 1].x, xS = L.xEnd - 15, out = [], trg = [], LONG = t1 + 30, c = FX.context({ path: p, ch0: 100, group0: 1001, share: true }), Q = brush({ c, out }), R = Q.rng(77);
  const A = { Q, c, trg, K, xB: b => c.xAt(b), xEnd: xE }, S0 = x0 + 1, ZOOM = 0.9, AHEAD = 34, HW = 285 / ZOOM + 20;
  const spawn = (t, ...gs) => { Object.assign(t.props, { 57: gs.join("."), 62: "1", 87: "1" }); trg.push(t); };
  let mx = 10; const row = () => { mx = (mx % 200) + 3; return x0 + mx; };                   // where the spawned triggers lie (they fire by group)
  const layer = (share) => { const g = c.group(); trg.push(T.lockPlayer(S0, g, LONG, { modX: share })); return g; };
  const camX = t => c.xAt(t) + AHEAD, xL = x0 + AHEAD - HW, W = 2 * HW, far = s => W + (1 - s) * (xE - x0) + 60;     // how wide a layer is built

  // ---- the sky, from the hills up; it stays where it is on the screen
  const sky = layer(1), TOP = YC + 200, HOR = 690;
  ["#0f1440", "#151b50", "#1d2560", "#2a3172", "#3c3f86", "#57539a", "#7a6aac"].forEach((col, i, a) => { const h = (TOP - HOR + 90) / a.length; Q.rect(xL, HOR - 90 + (a.length - 1 - i) * h, xL + W, HOR - 90 + (a.length - i) * h + 1, col, "B5", 1, sky); });
  for (let i = 0; i < 46; i++) { const s = 1 + R() * 1.8; const x = xL + R() * W, y = HOR + 22 + R() * 85; Q.disk(x, y, s * 1.5, s * 1.5, R() < 0.3 ? "#ffe7b0" : "#dfe6ff", "B5", 2, sky); }
  { const x = xL + W * 0.77, y = 752; Q.disk(x, y, 96, 96, "#4a4c93", "B5", 3, sky); Q.disk(x, y, 74, 74, "#7f7fb8", "B5", 4, sky); Q.disk(x, y, 56, 56, "#fff4d6", "B5", 5, sky); Q.disk(x - 9, y + 7, 13, 11, "#efdcb4", "B5", 6, sky); Q.disk(x + 11, y - 9, 9, 8, "#efdcb4", "B5", 6, sky); Q.disk(x + 7, y + 13, 6, 5, "#efdcb4", "B5", 6, sky); }
  // ---- mountains, two rows, with snow on their lit side
  const ridge = (g, w, base, hA, hB, step, col, snow, zo) => { let x = xL - 40; Q.rect(xL - 40, base - 70, xL + w, base + 1, col, "B5", zo, g); while (x < xL + w) { const b = step * (0.8 + R() * 0.7), h = hA + R() * (hB - hA), m = x + b * (0.42 + R() * 0.16); Q.poly([[x - b * 0.25, base], [m, base + h], [x + b * 1.25, base]], col, "B5", zo, g);
    const k = 0.42, L1 = [m - (m - x + b * 0.25) * k, base + h * (1 - k)], R1 = [m + (x + b * 1.25 - m) * k, base + h * (1 - k)]; Q.poly([[m, base + h], L1, [m - b * 0.05, base + h * 0.7], [m + b * 0.06, base + h * 0.56], [m + b * 0.13, base + h * 0.68], R1], snow, "B5", zo + 1, g); x += b; } };
  ridge(layer(0.96), far(0.96), 694, 40, 66, 120, "#3a3f82", "#8f97cf", 8); ridge(layer(0.9), far(0.9), 688, 22, 42, 90, "#2c3270", "#6d78b8", 11);
  // ---- the town far off: roofs with snow, lit windows, a church
  { const s = 0.8, g = layer(s), w = far(s), base = 676, walls = ["#3a2d5c", "#45305a", "#2f2f60", "#523556"]; Q.rect(xL - 20, base - 40, xL + w, base + 5, "#4d5fa8", "B5", 14, g); let x = xL, i = 0;
    while (x < xL + w - 30) { if (i % 9 === 8) { x += 60 + R() * 50; i++; continue; } const b = 16 + R() * 13, h = 11 + R() * 9, col = walls[i % 4], church = i % 11 === 4; Q.rect(x, base, x + b, base + h, col, "B5", 16, g); Q.tri(x - 3, x + b + 3, base + h - 1, 11, "#c9d5f6", "B5", 17, g); Q.tri(x + 2, x + b - 2, base + h - 1, 6.5, col, "B5", 18, g);
      for (let u = x + 4; u < x + b - 3; u += 7) if (R() < 0.85) Q.rect(u, base + h * 0.35, u + 3.4, base + h * 0.35 + 4.4, "#ffce6b", "B5", 19, g);
      if (church) { Q.rect(x + b, base, x + b + 11, base + 27, col, "B5", 16, g); Q.tri(x + b - 2, x + b + 13, base + 27, 20, "#c9d5f6", "B5", 17, g); Q.rect(x + b + 4, base + 17, x + b + 7, base + 22, "#ffce6b", "B5", 19, g); x += 12; } x += b + 2 + R() * 7; i++; } }
  // ---- a fir, its foot at (x, y): three skirts with snow on them; lit = a Christmas tree
  const fir = (x, y, s, g, z, zo, C, lit) => { Q.rect(x - 2.6 * s, y, x + 2.6 * s, y + 9 * s, C[2], z, zo, g); [[40, 26, 6], [31, 24, 20], [21, 22, 33]].forEach(([w, h, v], i) => { Q.tri(x - w * s / 2, x + w * s / 2, y + v * s, h * s, C[0], z, zo + 1 + i * 2, g); Q.poly([[x, y + (v + h) * s], [x - w * 0.29 * s, y + (v + h * 0.42) * s], [x - w * 0.12 * s, y + (v + h * 0.52) * s], [x + w * 0.02 * s, y + (v + h * 0.36) * s], [x + w * 0.2 * s, y + (v + h * 0.6) * s]], C[1], z, zo + 2 + i * 2, g); });
    if (lit) { [[-12, 11, "#ff5668"], [1, 10, "#ffd764"], [12, 13, "#6fd8ff"], [-8, 25, "#ffd764"], [6, 27, "#ff5668"], [0, 38, "#7cf09a"]].forEach(([u, v, col]) => Q.disk(x + u * s, y + v * s, 4.6 * s, 4.6 * s, col, z, zo + 8, g)); for (let k = 0; k < 5; k++) { const a = Math.PI / 2 + k * 2 * Math.PI / 5; Q.bar(x, y + 57 * s, x + Math.cos(a) * 7 * s, y + 57 * s + Math.sin(a) * 7 * s, 3 * s, "#ffe27a", z, zo + 9, g); } } };
  // the woods behind the valley: one row far, one near
  const FAR = ["#27356f", "#5a70b4", "#1f2a5c"], MID = ["#1c3a5c", "#a9c2ee", "#241f3c"], NEAR = ["#143049", "#c4d6f7", "#1c1730"];
  { const s = 0.55, g = layer(s), w = far(s); Q.rect(xL - 20, 630, xL + w, 667, "#7488c8", "B5", 21, g); for (let x = xL; x < xL + w; x += 17 + R() * 15) fir(x, 661 + R() * 5, 0.42 + R() * 0.2, g, "B5", 22, FAR); }

  // ---- the valley's snow: the ground he flies over does not slide against him at all, so its marks give the speed
  const X0 = xL - 60, X1 = xE + 700, bankF = x => 655 + 5 * Math.sin(x * 0.0061) + 3 * Math.sin(x * 0.017);
  Q.rect(X0, YC - 230, X1, 652, "#9db4e6", "B4", 1); Q.ribbon(x => bankF(x) - 4, X0, X1, 46, 13, "#c3d3f5", "B4", 2); Q.ribbon(x => bankF(x) + 2, X0, X1, 46, 3, "#e6eeff", "B4", 3);
  // drifts: long soft waves of light and shade, wider and farther apart the nearer they are
  for (let k = 0; k < 7; k++) { const y = 636 - k * k * 4.2 - k * 5, a = 2 + k * 1.3, f = 0.013 - k * 0.0011, sh = k * 1.7; Q.ribbon(x => y + a * Math.sin(x * f + sh), X0, X1, 46, 3 + k * 1.7, k % 2 ? "#8ca4dc" : "#b2c6f0", "B4", 4 + k); }
  for (let x = X0; x < X1; x += 90 + R() * 120) { const k = R(), y = 632 - k * 170, s = 0.5 + k; Q.disk(x, y, 90 * s, 11 * s, R() < 0.5 ? "#b9cbf3" : "#8099d6", "B4", 12); if (R() < 0.5) Q.disk(x + 8, y + 2.5 * s, 50 * s, 5 * s, "#d5e1fa", "B4", 13); }
  for (let x = X0; x < X1; x += 30 + R() * 34) { const y = 640 - R() * 190, s = 1.6 + R() * 1.6; Q.disk(x, y, s, s, "#ffffff", "B4", 14); }
  // the trees along its far side, a lit one now and then, a snowman, a signpost of candy canes
  for (let x = X0, i = 0; x < X1; x += 34 + R() * 40, i++) { const lit = i % 9 === 4, s = lit ? 0.95 : 0.62 + R() * 0.34; Q.disk(x + 4, 651, 38 * s, 7 * s, "#8099d6", "B4", 15); fir(x, 650 - R() * 4, s, null, "B3", 1 + (i % 3) * 12, MID, lit); }
  for (let x = 700; x < X1; x += 940) { const y = 634; Q.disk(x + 6, y, 36, 7, "#7a92d0", "B3", 40); Q.disk(x, y + 10, 25, 22, "#e9f0ff", "B3", 41); Q.disk(x, y + 26, 18, 17, "#f6f9ff", "B3", 42); Q.disk(x, y + 38, 13, 12.5, "#ffffff", "B3", 43); Q.rect(x - 7.5, y + 42.5, x + 7.5, y + 45, "#2a2140", "B3", 44); Q.rect(x - 5, y + 44, x + 5, y + 53, "#2a2140", "B3", 44); Q.bar(x - 8, y + 31.5, x + 8, y + 32, 4, "#e23c4a", "B3", 44); Q.tri(x + 2, x + 6, y + 37, 2.6, "#ff9040", "B3", 45); Q.bar(x + 2, y + 38, x + 10, y + 37, 2.4, "#ff9040", "B3", 45); Q.disk(x + 1.5, y + 41, 1.8, 1.8, "#2a2140", "B3", 45); }
  const airs = [], shades = []; let front;
  // ---- in front: dark firs and drifts going by faster than the ground
  { const s = -0.35, g = front = layer(s), w = W + 1.35 * (xE - x0) + 120; for (let x = xL + 80, i = 0; x < xL + w - 640; x += 210 + R() * 230, i++) { const k = 0.95 + R() * 0.3; fir(x, 408 - R() * 14, k, g, "T3", 1, NEAR); if (R() < 0.6) fir(x + 46, 398, k * 0.75, g, "T3", 10, NEAR); }
    Q.ribbon(x => 412 + 8 * Math.sin(x * 0.011) + 4 * Math.sin(x * 0.027), xL - 40, xL + w, 60, 40, "#5f78bd", "T3", 20, g); Q.ribbon(x => 431 + 8 * Math.sin(x * 0.011) + 4 * Math.sin(x * 0.027), xL - 40, xL + w, 60, 4, "#a9c2ee", "T3", 21, g); }
  // snow in the air, on the screen: three sizes, each falling and drifting past at its own pace
  for (const [n, s, share, dy, op] of [[60, 2, 0.8, -9, 0.75], [60, 3, 0.55, -15, 0.85]]) { const g = layer(share), w = far(share); airs.push(g); const H = -dy * LONG; for (let i = 0; i < n * w / W; i++) Q.disk(xL + R() * w, 430 + R() * (350 + -dy * t1), s, s, "#ffffff", "T2", 1, g, 0, { opacity: op }); trg.push(K.move(S0, g, 0, dy * LONG, LONG, 0)); void H; }

  // ---- Santa on the player
  const nose = (g, hub, wait, deg, secs) => [["69", 1], ["70", -1]].forEach(([ev, d]) => { const e = c.group(); trg.push(K.trig(3604, S0 + 1, { 430: ev, 51: String(e) })); let on = e; if (wait) { on = c.group(); spawn(K.trig(1268, row(), { 51: String(on), 63: wait.toFixed(3) }), e); } spawn(K.rotate(row(), g, -d * deg, secs, { centre: hub, ease: 1 }), on); });
  const rides = c.group(), SZ = 0.98; trg.push(T.lockPlayer(S0, rides, LONG, { y: true }), T.hidePlayer(x0 - 12));
  const san = rig(A, { g: rides }, x0, y0 - 2, { s: SZ, z: "T1", zo: 40 }), sHub = c.group(); Q.put(211, x0, y0, { groups: [rides, sHub], props: HIDE }); sleigh(san);
  const shadow = (g0, x, y, w) => { const own = c.group(), g = [g0, own]; shades.push(own); Q.disk(x + 6, y, w, w * 0.13, "#6f88cc", "B2", 1, g); Q.disk(x + 6, y, w * 0.72, w * 0.08, "#5d76bd", "B2", 2, g); };
  shadow(rides, x0, y0 - 46, 150); nose(san.body, sHub, 0, 11, 0.45);
  // a loop: things that swing for ever, two half swings and again
  const loop = (parts, half, phase = 0) => { const a = c.group(), b = c.group(), h = half; trg.push(K.trig(1268, S0 + 2, { 51: String(a), 63: phase.toFixed(3) })); spawn(K.trig(1268, row(), { 51: String(b), 63: h.toFixed(3) }), a); spawn(K.trig(1268, row(), { 51: String(a), 63: h.toFixed(3) }), b); for (const f of parts) { f(a, 1, h - 0.02); f(b, -1, h - 0.02); } };
  const sw = (r, n, deg) => { trg.push(K.rotate(S0, r.P[n].g, -deg / 2, 0, { centre: r.P[n].hub })); return (g, d, s) => spawn(K.rotate(row(), r.P[n].g, d * deg, s, { centre: r.P[n].hub, ease: 1 }), g); }, bob = (g0, dy) => (g, d, s) => spawn(K.move(row(), g0, 0, d * dy, s, 1), g);
  loop([sw(san, "hat", 16), sw(san, "head", 5)], 0.42);

  // ---- the deer behind him, two and two, each on his path a moment later, and the lights between them
  const chase = (dx) => { const g = c.group(), h = c.group(), wait = dx / V; Q.put(211, x0 - dx, y0, { groups: [h], props: HIDE }); trg.push(T.lockPlayer(S0, h, LONG, {}), K.trig(1814, S0, { 51: String(h), 10: String(LONG), 90: "1", 91: (Math.floor(wait * 100) / 100).toFixed(2), 92: "0", 105: "0" }), T.lockPlayer(S0, g, LONG, {}), K.trig(1347, S0 + 0.5, { 51: String(g), 71: String(h), 72: "0", 73: "1", 10: String(LONG) })); return { g, wait }; };
  const cols = ["#ff5668", "#ffd764", "#6fd8ff", "#7cf09a"], beads = c.group(); trg.push(T.lockPlayer(S0, beads, LONG, {}));
  for (let dx = 58, i = 0; dx < 330; dx += 7, i++) { const lit = i % 3 === 1, g = c.group(), sag = 3 * Math.cos(dx * 0.074); if (lit) { Q.disk(x0 - dx, y0, 7, 7, cols[(i / 3 | 0) % 4], "T1", 2, [beads, g]); } else Q.disk(x0 - dx, y0, 3.6, 3.6, "#f3e3c0", "T1", 1, [beads, g]);
    trg.push(K.trig(1814, S0, { 51: String(g), 10: String(LONG), 90: "1", 91: (Math.floor(dx / V * 100) / 100).toFixed(2), 92: (sag + 4).toFixed(2), 105: "0" })); }
  [[120, true], [206, false], [292, false]].forEach(([dx, red], i) => { const { g, wait } = chase(dx), s = 0.86; shadow(g, x0 - dx + 4, y0 - 41, 96);
    for (const far of [true, false]) { const x = x0 - dx + (far ? 17 : 0), y = y0 + (far ? 13 : -1), r = rig(A, { g }, x, y, { s, z: "T1", zo: far ? 3 : 42 + i }), hub = c.group(); Q.put(211, x, y, { groups: [g, hub], props: HIDE }); deer(r, { far, red: red && !far }); nose(r.body, hub, wait, 13, 0.4);
      const ph = (i * 0.11 + (far ? 0.13 : 0)) % 0.4; loop([sw(r, "hn", 58), sw(r, "hf", 50), sw(r, "head", -9), bob(r.body, 5)], 0.21, ph); loop([sw(r, "fn", -62), sw(r, "ff", -54)], 0.21, ph + 0.05); } });

  if (L.town) TOWN.draw({ Q, c, trg, K, T, path: p, near: front, snow: airs, shadows: shades });

  // ---- the camera: held on the valley, a little of his height in it; the first second under a cover; the sign
  trg.push(T.zoom(x0 - 30, ZOOM, 0), T.zoom(c.xAt(0.85), ZOOM, 0)); const MACH = c.group(); trg.push(K.alpha(-200, MACH, 0, 0)); const camY = YC - 2;
  for (let t = 0.85; c.xAt(t) < xS; t += 0.5) { const g = c.group(); trg.push(K.obj(211, Math.min(c.xAt(t + 0.5) + AHEAD, xS), camY, { groups: [MACH, g], props: HIDE }), K.trig(1914, c.xAt(t), { 71: String(g), 10: "0.5", 30: "0", 85: "2" })); }
  trg.push(...require("./startfade.js").cover(out, p, { group: c.group(), until: 1.0, fade: 0.5 }), T.hideGameUI(-2), K.trig(1819, x0 - 11, {}));
  const sig = SG.overlay({ endX: xE, xOfT: c.xAt, tOfX: c.tAt, secs: L.town ? 3.6 : 5, cam: camY, dx: AHEAD + 205, top: -30 });
  trg.push(K.colour(-45, 1000, [21, 27, 80], 0), K.colour(-45, 1001, [21, 27, 80], 0));
  let deco = [...out, ...sig]; while (deco.some(q => q.x > xS)) { const n = deco.length; deco = require("./islandkit.js").tuckEnd(deco, xS, 1200, c.group()); if (deco.length < n) throw new Error("santa: a trigger past the end"); }   // past the end GD would play on
  lv.objects.push(...deco, ...trg, ...c.prelude());
  lv.header = SG.header(c.header(K.channels(lv.header, { 1000: { rgb: [21, 27, 80] }, 1001: { rgb: [21, 27, 80] } })), {}); return lv;
}
module.exports = { fly, dress, sleigh, deer, YC, LOW, HIGH, V, SONG };
if (require.main === module) {
  const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; }, file = arg("--out", path.join(__dirname, "..", "levels", "gdlm_135_santa_sleigh.gdlvl")), L = fly(+arg("--secs", TOWN.END / V));
  const lv = process.argv.includes("--bare") ? L : dress(L), rec = GD.newRecord("GDLM 135 Santa Sleigh", "Made by evgiz0r. GitHub: evgiz0r GDWorkbench"); GD.setField(rec, "k45", "i", String(SONG.id));
  lv.header = /(^|,)kA13,/.test(lv.header) ? lv.header.replace(/(^|,)kA13,[-0-9.]+/, "$1kA13," + SONG.at) : lv.header + ",kA13," + SONG.at;
  writeGdlvl(file, rec, lv); fs.writeFileSync(file.replace(/\.gdlvl$/, ".planned.json"), JSON.stringify({ events: L.events }));
  const r = GD.run(GD.makeWorld(lv.objects, lv.header), L.events), ys = r.path.map(q => q.y); console.log(path.basename(file) + ": " + lv.objects.length + " objects, " + L.events.filter(e => e.type === "press").length + " holds, height " + Math.round(Math.min(...ys)) + " to " + Math.round(Math.max(...ys)) + ", " + (r.done ? "clears" : "DIES at x " + Math.round(r.path[r.path.length - 1].x)));
}
