// node tools/santa.js [--bare] [--secs 20] [--ship] [--out levels/gdlm_135_santa_sleigh.gdlvl]
// GDLM 135, Santa's sleigh, the first stretch (DEPTH3D.md "Santa's sleigh"). Round 2, from Evgeni 2026-12-27 on round 1 (a sleigh 145 units long
// over a six-layer landscape): "I want the Santa to be somewhat at the size of that ski guy ... the movement to be somewhat coherent and very
// visible ... the visuals of the game movement ... the same as the regular GD".
//   size       Santa and sleigh fill the skier's box (lib/snow3d.js SKIER: ~45 units tall over the 30 x 30 hitbox)
//   movement   the sleigh turns with his flight as GD's ship icon does (tools/flyturn.js: from the real player, not from the plan), evenly and a
//              little less; each deer turns where he turned, as the skier's skis do, and the lane stands still up and down, so all his height is on the screen
//   the slope  the ski levels' view: tilted 10 degrees, striped snow, a rail on each side he can slide on; ONE plane, nothing slides on its own
//   trail      GD's streak as a gold line on his real path, the deer small behind it on the same path
// --ship: the same level with GD's own ship instead of the sleigh, to compare
"use strict";
if (require.main === module) require("./heavy.js").claim();
const fs = require("fs"), path = require("path"), { writeGdlvl, GD } = require("./io.js");
const FX = require("./effects.js"), K = require("./scenekit.js"), { brush } = require("./brush.js"), { curve } = require("./rig.js"), FT = require("./flyturn.js"), SG = require("./signature.js"), S3 = require("../lib/snow3d.js");
const TPS = 240, V = 311.58, B = 30, T = FX.T;
const SONG = { id: 785100, at: 15 };              // a stand-in: he has not picked the song
const YC = 600, LOW = YC - 112, HIGH = YC + 112;  // the lane: its middle, the rails' faces
const HIDE = { 135: "1" }, FREE = { 111: "1" }, TILT = S3.TILT_GD, ZOOM = 0.9, AHEAD = 84, SIZE = 0.86;
const O = (id, x, y, props = {}) => ({ id, x: +x.toFixed(2), y: +y.toFixed(2), rot: 0, flipX: false, flipY: false, props: Object.assign({}, props) });

// ---- the play: slow wide bends, held on their line by short taps, as a calm pilot flies them; a beam over holds and releases every 1/40 s: light, quick taps, so none of them shows
const wish = t => YC + 56 * Math.sin(t * 1.35 - 0.5) + 12 * Math.sin(t * 0.6);
function fly(secs) {
  const objects = [], SPAWN = 9990, h0 = GD.DEFAULT_HEADER, header = /(^|,)kA36,/.test(h0) ? h0.replace(/(^|,)kA36,\d+/, "$1kA36," + SPAWN) : h0 + ",kA36," + SPAWN, xEnd = secs * V;
  objects.push(O(3801, 15, YC - 20, { 57: String(SPAWN), 135: "1", 155: "1" }), O(13, 45, YC - 20, { ...HIDE, ...FREE, 116: "1", 507: "1" }));
  for (let x = -45; x < xEnd - 30; x += B) objects.push(O(1, x, LOW - 15, HIDE), O(1, x, HIGH + 15, HIDE)); objects.push(O(1, xEnd - 15, LOW - 15, HIDE));
  const w = GD.makeWorld(objects, header), step = 6, s0 = GD.startState(w); s0.used = []; while (s0.mode !== "ship" && s0.tick < 240) GD.step(w, s0, { press: false, held: false });
  let beam = [{ s: s0, h: false, ev: [], c: 0, since: 9 }];
  while (!beam[0].s.done && beam[0].s.tick < secs * TPS + 60) {
    const nx = []; for (const n of beam) for (const h of n.since < 2 ? [n.h] : [false, true]) {
      const m = { s: GD.cloneState(n.s), h, ev: h !== n.h ? n.ev.concat({ tick: n.s.tick, type: h ? "press" : "release" }) : n.ev, c: n.c + (h !== n.h ? 0.3 : 0), since: h !== n.h ? 0 : n.since + 1 }; let pr = h && !n.h;
      for (let k = 0; k < step && !m.s.dead; k++) { GD.step(w, m.s, { press: pr, held: h }); pr = false; } if (m.s.dead) continue;
      const e = m.s.y - wish(m.s.tick / TPS); const sl = (wish(m.s.tick / TPS + 0.02) - wish(m.s.tick / TPS - 0.02)) / 0.04 / 54, dv = (m.s.vy || 0) - sl; m.c += e * e * 0.06 + dv * dv * 25; nx.push(m); }
    if (!nx.length) throw new Error("santa: no flight"); nx.sort((a, b) => a.c - b.c); const seen = new Set(); beam = nx.filter(n => { const k = [Math.round(n.s.y / 5), Math.round((n.s.vy || 0) * 3), n.h, n.since].join(); return !seen.has(k) && seen.add(k); }).slice(0, 160); }
  return { objects, header, events: beam[0].ev, xEnd };
}

// ---- a pen that draws turned by `deg` about (cx, cy), at size s: the poses, and what stands upright on the tilted slope
const INK = "#1c1230";
function pen(Q, cx, cy, deg, s, z, zo, g) {
  const a = deg * Math.PI / 180, cs = Math.cos(a), sn = Math.sin(a), at = (u, v) => [cx + (u * cs - v * sn) * s, cy + (u * sn + v * cs) * s], D = {};
  D.disk = (u, v, w, h, col, d) => { const [x, y] = at(u, v); Q.put(1764, x, y, { ch: Q.C(col), z, zo: zo + d, sx: w * s / 8, sy: h * s / 8, rot: -deg, groups: g }); return D; };
  D.bar = (u0, v0, u1, v1, w, col, d) => { Q.bar(...at(u0, v0), ...at(u1, v1), w * s, col, z, zo + d, g); return D; };
  D.limb = (pts, w, col, d) => { for (let i = 0; i < pts.length; i++) { D.disk(pts[i][0], pts[i][1], w, w, col, d); if (i) D.bar(...pts[i - 1], ...pts[i], w, col, d); } return D; };
  D.poly = (pts, col, d) => { Q.poly(pts.map(p => at(...p)), col, z, zo + d, g); return D; };
  D.shape = (pts, col, d, w = 3.4, n = 1) => { const C = n > 1 ? curve(pts, n, true) : pts; D.limb(C.concat([C[0]]), w, INK, d); return D.poly(C, col, d + 1); };
  D.box = (u0, v0, u1, v1, col, d, w = 1.4) => { D.bar(u0 - w, (v0 + v1) / 2, u1 + w, (v0 + v1) / 2, v1 - v0 + 2 * w, INK, d); return D.bar(u0, (v0 + v1) / 2, u1, (v0 + v1) / 2, v1 - v0, col, d + 1); };
  return D;
}
// Santa in his sleigh, ~50 x 55 units before SIZE, the hitbox's middle at (0, 0): few big shapes, so he reads at the skier's size
function sleigh(D) {
  const run = [[-25, -14], [13, -14], [21, -11], [25, -4], [21, 0]];
  D.limb(run, 5.4, INK, 0).limb(run, 2.8, "#ffc53d", 1); for (const u of [-13, 7]) D.bar(u, -8, u - 1, -13, 5, INK, 0).bar(u, -8, u - 1, -13, 2.6, "#ffc53d", 1);
  D.box(-19, 12, -9, 24, "#37a860", 2).bar(-14, 12, -14, 24, 2.6, "#ffe07a", 4); D.disk(-14, 9, 23, 21, INK, 4).disk(-14, 9, 19.5, 17.5, "#9a6236", 5);
  D.disk(3, 7, 24, 24, INK, 6).disk(3, 7, 20.6, 20.6, "#e8283a", 7).limb([[6, 8], [17, 8]], 9.4, INK, 8).limb([[6, 8], [16, 8]], 6.2, "#ff4552", 9).disk(18, 8, 8, 8, INK, 9).disk(18, 8, 5.2, 5.2, "#2f7d4a", 10);
  D.disk(5, 19, 21, 20, INK, 10).disk(6, 21, 17, 14, "#f7c39a", 11).disk(5, 15.6, 17, 13, "#ffffff", 12).disk(12, 20, 5, 4.4, "#e2705c", 13).disk(9.4, 23.4, 2.8, 3.8, INK, 13);
  D.shape([[-5, 26], [14, 27], [7, 37], [-6, 38], [-13, 31]], "#e8283a", 14); D.limb([[-5, 27], [14, 28]], 8.4, INK, 16).limb([[-5, 27], [14, 28]], 5.4, "#ffffff", 17).disk(-13, 30, 9.6, 9.6, INK, 17).disk(-13, 30, 6.6, 6.6, "#ffffff", 18);
  D.shape([[-27, 16], [-26, 1], [-19, -9], [12, -9], [22, -2], [27, 9], [21, 10], [13, 3], [-8, 1], [-17, 6], [-21, 17]], "#d11a2c", 19); D.limb([[-21, 15], [-16, 6], [-8, 1.6], [13, 3.4], [22, 10]], 2.8, "#ffc53d", 21);
}
// a deer, ~34 x 36, running level: legs in two pairs that swing (hub: where a pair turns)
function deer(D, legs, red) {
  const a = "#a5663e", c = "#f0d9bd"; legs.forEach((L, i) => { const u = i ? 8 : -10; for (const [k, col] of [[3, "#7f4c31"], [0, a]]) L.limb([[u + k, -4], [u + k + (i ? 2 : -3), -11], [u + k + (i ? 1 : 0), -17]], 5.4, INK, k ? 0 : 6).limb([[u + k, -4], [u + k + (i ? 2 : -3), -11], [u + k + (i ? 1 : 0), -17]], 3, col, k ? 1 : 7); });
  D.limb([[-10, 1], [9, 1]], 16, INK, 3).limb([[-10, 1], [9, 1]], 12.8, a, 4).disk(-18, 5, 7, 6, INK, 3).disk(-18, 5, 4.4, 3.6, c, 5).box(-7, -4, 3, 7, "#d11a2c", 8, 0.6);
  D.limb([[11, 5], [17, 15]], 10.4, INK, 8).limb([[11, 5], [17, 15]], 7.2, a, 9).limb([[17, 17], [25, 14]], 10.6, INK, 9).limb([[17, 17], [25, 14]], 7.4, a, 10).disk(28.5, 14.6, red ? 7.4 : 5.4, red ? 7.4 : 5.4, INK, 11).disk(28.5, 14.6, red ? 5 : 3, red ? 5 : 3, red ? "#ff3140" : "#3a2028", 12).disk(20, 18, 2.6, 3.2, INK, 12);
  for (const [w, col, d] of [[4.4, INK, 12], [2.2, "#efcf9e", 13]]) D.limb([[14, 20], [9, 27], [11, 33]], w, col, d).limb([[10, 26], [4, 29]], w, col, d).limb([[18, 21], [20, 28], [26, 31]], w, col, d);
}

function dress(L, o = {}) {
  const lv = { header: L.header, objects: L.objects.slice() }, run = GD.run(GD.makeWorld(lv.objects, lv.header), L.events); if (!run.done) throw new Error("santa: the route dies at " + Math.round(run.path[run.path.length - 1].x));
  const p = run.path, x0 = p[0].x, y0 = p[0].y, t1 = (p.length - 1) / TPS, xE = p[p.length - 1].x, xS = L.xEnd - 15, out = [], trg = [], LONG = t1 + 30, c = FX.context({ path: p, ch0: 100, group0: 1001, share: true }), Q = brush({ c, out }), R = Q.rng(77), S0 = x0 + 1;
  const spawn = (t, ...gs) => { Object.assign(t.props, { 57: gs.join("."), 62: "1", 87: "1" }); trg.push(t); }, X0 = -420, X1 = xE + 720, up = (x, y, s, z, zo) => pen(Q, x, y, TILT, s, z, zo);
  // ---- one plane of snow: broad stripes across the run, so the ground's speed is plain to see; darker hill outside the rails
  for (let x = X0, i = 0; x < X1; x += 70, i++) { Q.rect(x, LOW - 12, x + 70.6, HIGH + 12, i % 2 ? "#c3d3f4" : "#b2c6ef", "B5", 2); }
  Q.rect(X0, LOW - 260, X1, LOW - 10, "#6d86c9", "B5", 1); Q.rect(X0, HIGH + 10, X1, HIGH + 280, "#6d86c9", "B5", 1);
  // the rails he may slide on: a candy cane lying along each edge
  for (const [y, d] of [[LOW, -1], [HIGH, 1]]) { Q.rect(X0, y + d * 6 - 7.5, X1, y + d * 6 + 7.5, INK, "B4", 3); Q.rect(X0, y + d * 6 - 5, X1, y + d * 6 + 5, "#ffffff", "B4", 4); for (let x = X0; x < X1; x += 26) Q.bar(x, y + d * 6 - 4.4, x + 8, y + d * 6 + 4.4, 8, "#e8283a", "B4", 5); Q.rect(X0, y + d * 16 - 3, X1, y + d * 16 + 3, "#90a7e0", "B4", 2); }
  // on the hill, upright: firs, some with lights, cottages, snowmen; nothing of it in the lane
  const Z = y => 100 - Math.round((y - 300) / 5);
  const fir = (x, y, s, lit) => { const D = up(x, y, s, "B3", Z(y)); D.disk(6, 0, 40, 9, "#5a72b6", 0).bar(0, 0, 0, 9, 6, "#4a3140", 1); [[36, 25, 6], [28, 22, 20], [19, 21, 33]].forEach(([w, h, v], i) => D.poly([[-w / 2, v], [w / 2, v], [0, v + h]], "#1c4a5e", 2 + i * 2).poly([[-w * 0.2, v + h * 0.58], [w * 0.2, v + h * 0.58], [0, v + h]], "#dfe9ff", 3 + i * 2));
    if (lit) { [[-9, 11, "#ff5668"], [2, 9, "#ffd764"], [10, 13, "#6fd8ff"], [-5, 25, "#ffd764"], [6, 27, "#ff5668"], [0, 39, "#7cf09a"]].forEach(([u, v, k]) => D.disk(u, v, 4.6, 4.6, k, 9)); D.disk(0, 54, 9, 9, "#ffe27a", 9); } };
  const cottage = (x, y, s, col) => { const D = up(x, y, s, "B3", Z(y)); D.disk(8, 0, 80, 12, "#5a72b6", 0).bar(-27, 14, 27, 14, 28, col, 1).poly([[-36, 27], [36, 27], [0, 55]], "#eef3ff", 2).poly([[-23, 27], [23, 27], [0, 45]], col, 3); for (const u of [-15, 15]) D.bar(u - 6, 15, u + 6, 15, 11, "#ffd777", 4); D.bar(0, 0, 0, 17, 10, "#4a3140", 4); };
  const snowman = (x, y, s) => up(x, y, s, "B3", Z(y)).disk(0, 9, 26, 22, "#ffffff", 1).disk(0, 25, 18, 17, "#ffffff", 2).bar(-8, 18, 8, 18, 4, "#e8283a", 3).bar(-8, 33, 8, 33, 3, INK, 3).bar(0, 33, 0, 42, 11, INK, 3).bar(2, 26, 10, 25, 3, "#ff9040", 4);
  const COT = ["#b14a48", "#c07c40", "#4c7ea0"]; for (let x = X0 + 30, i = 0; x < X1 - 60; x += 74 + R() * 42, i++) { const y = HIGH + 34 + R() * 26; if (i % 7 === 3) cottage(x + 10, y, 1.15, COT[(i / 7 | 0) % 3]); else if (i % 11 === 6) snowman(x, y, 1); else fir(x, y, 0.85 + R() * 0.4, i % 5 === 1); }
  for (let x = X0 + 60, i = 0; x < X1 - 60; x += 100 + R() * 90, i++) { const s = 0.8 + R() * 0.35, y = LOW - 34 - 58 * s - R() * 30; if (i % 6 === 2) snowman(x, y + 12, 1); else fir(x, y, s, i % 4 === 2); }
  // small flat marks in the lane, fixed to the snow
  for (let x = 420; x < X1; x += 120 + R() * 150) Q.disk(x, YC - 85 + R() * 170, 16 + R() * 12, 5, R() < 0.5 ? "#a3b9e6" : "#d7e2f9", "B4", 1);

  // ---- him: the sleigh at his own angle; his streak; the deer
  const ride = c.group(), W0 = S0; trg.push(T.lockPlayer(W0, ride, LONG)); FT.smooth({ K, c, trg, x0, y0, secs: LONG, g: ride, put: h => Q.put(211, x0, y0, { groups: [h], props: HIDE }) }); const shade = (g, x, y, w) => Q.disk(x + 5, y, w, w * 0.2, "#8ea6dc", "B2", 1, g); shade(ride, x0, y0 - 21, 46);
  const riders = [], hubAt = (x, y, g) => { const h = c.group(); Q.put(211, x, y, { groups: [...g, h], props: HIDE }); return h; };
  if (!o.ship) { trg.push(T.hidePlayer(x0 - 12)); const g = c.group(); sleigh(pen(Q, x0, y0, 0, SIZE, "T1", 60, [ride, g])); riders.push({ g, hub: hubAt(x0, y0, [ride]), wait: 0 }); }
  const chase = (g, dx, off = 0) => trg.push(K.trig(1814, W0, { 51: String(g), 10: String(LONG), 90: "1", 91: (Math.floor(dx / V * 100) / 100).toFixed(2), 92: off.toFixed(2), 105: "0" }));
  // the streak: beads on his real path, thick at the sleigh, thin at the last deer
  const beads = c.group(); trg.push(T.lockPlayer(W0, beads, LONG)); for (let dx = 18, w = 7; dx < 176; dx += 3.4, w = Math.max(2.2, w - 0.17)) { const g = c.group(); Q.disk(x0 - dx, y0, w, w, dx < 60 ? "#ffd84d" : "#ffeaa0", "B2", 4, [beads, g]); chase(g, dx, -2); }
  // GD's follow player y (1814) moves every OBJECT of its group to the height by itself, so a drawing follows a one-object helper (1347)
  [[64, true], [112, false], [160, false]].forEach(([dx, red], i) => { const g = c.group(), h = c.group(); Q.put(211, x0 - dx, y0, { groups: [h], props: HIDE }); trg.push(T.lockPlayer(W0, h, LONG)); chase(h, dx);
    trg.push(T.lockPlayer(W0, g, LONG), K.trig(1347, W0 + 0.5, { 51: String(g), 71: String(h), 72: "0", 73: "1", 10: String(LONG) })); const s = 0.8, x = x0 - dx, y = y0; shade(g, x, y - 17, 30); const body = c.group(); riders.push({ g: body, hub: hubAt(x, y, [g]), wait: dx / V, every: 2 });
    const legs = [c.group(), c.group()], hubs = legs.map((_, k) => { const q = c.group(); Q.put(211, x + (k ? 9.5 : -8.5) * s, y - 4 * s, { groups: [g, body, q], props: HIDE }); return q; }); deer(pen(Q, x, y, 0, s, "B1", 20 + i * 20, [g, body]), legs.map(q => pen(Q, x, y, 0, s, "B1", 20 + i * 20, [g, body, q])), red);
    const A = c.group(), Bq = c.group(), half = 0.26, S = 40; trg.push(K.trig(1268, W0 + 2, { 51: String(A), 63: (i * 0.07).toFixed(2) })); spawn(K.trig(1268, x0 + 20, { 51: String(Bq), 63: String(half) }), A); spawn(K.trig(1268, x0 + 20, { 51: String(A), 63: String(half) }), Bq);
    legs.forEach((q, k) => { const d = k ? 1 : -1; trg.push(K.rotate(W0, q, -d * S / 2, 0, { centre: hubs[k] })); spawn(K.rotate(x0 + 20, q, d * S, half - 0.02, { centre: hubs[k], ease: 1 }), A); spawn(K.rotate(x0 + 20, q, -d * S, half - 0.02, { centre: hubs[k], ease: 1 }), Bq); }); });

  FT.turning({ K, c, trg, x0, y0, secs: LONG, spawn, v: V, riders });

  // ---- the camera stands still up and down: his whole height shows. A cover over GD's parked first second; the sign, turned with the view
  trg.push(T.camRotate(x0 - 30, TILT, 0), T.camRotate(c.xAt(0.85), TILT, 0), T.zoom(x0 - 30, ZOOM, 0), T.zoom(c.xAt(0.85), ZOOM, 0)); const MACH = c.group(); trg.push(K.alpha(-200, MACH, 0, 0));
  for (let t = 0.85; c.xAt(t) < xS; t += 0.5) { const g = c.group(); trg.push(K.obj(211, Math.min(c.xAt(t + 0.5) + AHEAD, xS), YC, { groups: [MACH, g], props: HIDE }), K.trig(1914, c.xAt(t), { 71: String(g), 10: "0.5", 30: "0", 85: "2" })); }
  trg.push(...require("./startfade.js").cover(out, p, { group: c.group(), until: 1.0, fade: 0.4 }), T.hideGameUI(-2), K.trig(1819, x0 - 11, {}));
  const tS = c.tAt(xE) - 4, vx = c.xAt(tS) + AHEAD, a = TILT * Math.PI / 180, sig = SG.overlay({ endX: xE, xOfT: c.xAt, tOfX: c.tAt, secs: 4, cam: YC, dx: AHEAD + 178, top: -34 });
  for (const q of sig) { if (q.id === 1007 || q.id === 901) continue; const dx = q.x - vx, dy = q.y - YC; q.x = +(vx + dx * Math.cos(a) - dy * Math.sin(a)).toFixed(2); q.y = +(YC + dx * Math.sin(a) + dy * Math.cos(a)).toFixed(2); q.rot = +((q.rot || 0) - TILT).toFixed(2); }
  const SKY = [109, 134, 201]; trg.push(K.colour(-45, 1000, SKY, 0), K.colour(-45, 1001, SKY, 0));
  let deco = [...out, ...sig]; while (deco.some(q => q.x > xS)) { const n = deco.length; deco = require("./islandkit.js").tuckEnd(deco, xS, 1200, c.group()); if (deco.length < n) throw new Error("santa: a trigger past the end"); }   // past the end GD would play on
  lv.objects.push(...deco, ...trg, ...c.prelude()); lv.header = SG.header(c.header(K.channels(lv.header, { 1000: { rgb: SKY }, 1001: { rgb: SKY } })), {}); return lv;
}
module.exports = { fly, dress, sleigh, deer, pen, SIZE, ZOOM, YC, LOW, HIGH, V, SONG };
if (require.main === module) {
  const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; }, file = arg("--out", path.join(__dirname, "..", "levels", "gdlm_135_santa_sleigh.gdlvl")), L = fly(+arg("--secs", 20));
  const lv = process.argv.includes("--bare") ? L : dress(L, { ship: process.argv.includes("--ship") }), rec = GD.newRecord("GDLM 135 Santa Sleigh", "Made by evgiz0r. GitHub: evgiz0r GDWorkbench"); GD.setField(rec, "k45", "i", String(SONG.id));
  lv.header = /(^|,)kA13,/.test(lv.header) ? lv.header.replace(/(^|,)kA13,[-0-9.]+/, "$1kA13," + SONG.at) : lv.header + ",kA13," + SONG.at;
  writeGdlvl(file, rec, lv); fs.writeFileSync(file.replace(/\.gdlvl$/, ".planned.json"), JSON.stringify({ events: L.events }));
  const r = GD.run(GD.makeWorld(lv.objects, lv.header), L.events), ys = r.path.map(q => q.y); console.log(path.basename(file) + ": " + lv.objects.length + " objects, " + L.events.filter(e => e.type === "press").length + " holds, height " + Math.round(Math.min(...ys)) + " to " + Math.round(Math.max(...ys)) + ", " + (r.done ? "clears" : "DIES at x " + Math.round(r.path[r.path.length - 1].x)));
}
