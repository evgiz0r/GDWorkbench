// tools/dollhouse.js -- GDLM 124 dollhouse tower, version B of the new tower (TOWERS.md): the tower cut open like a doll house. Its rooms
// slide in like drawers, and he runs back and forth up through them: the floor is lava. A sample of the idea, not the whole tower.
//   node tools/dollhouse.js [--bare] [--vet] [--map 0,20] [--out levels/lab/x.gdlvl]
// The run is planned as ONE long strip to the right (lib/beatplan.js), 8 beats a room, and then FOLDED (`Fold`): every second room is
// mirrored, and a reverse turn (2900, as in GDLM 84, exact in GD) stands on each fold. Physics is the same mirrored, so the folded level
// plays the plan press for press. Triggers are written on the strip too: the fold gives each its place and its channel.
"use strict";
if (require.main === module) require("./heavy.js").claim();
const fs = require("fs"), path = require("path");
const { GD, writeGdlvl } = require("./io.js"), BP = require("../lib/beatplan.js"), K = require("./scenekit.js"), FX = require("./effects.js"), SG = require("./signature.js"), EDGE = require("./gdedge.js"), { tuckEnd } = require("./islandkit.js"), { brush, mix, hex, rng, rights } = require("./brush.js");
const ROOT = path.resolve(__dirname, ".."), SONG = 763723, PERIOD = 0.379704, T0 = 0.0794, Y0 = 300, B = 30, TPS = 240, V = BP.V["1x"];
const NAME = "GDLM 124 dollhouse tower", BASE = "lab/gdlm_124_dollhouse_tower", CH = 40;
// each room: its first beat and the row of its floor (the lava); the last entry is the roof
const ROOMS = [["kitchen", 8, 0], ["tank", 16, 7], ["library", 24, 15], ["greenhouse", 32, 22], ["bedroom", 40, 30], ["attic", 48, 37], ["roof", 56, 44]], END = 66.6;
const row = r => Y0 + r * B;

// what he steers between in the two flying rooms: [beat, half the opening]
const PILLARS = [[18.3, 58], [20.2, 58], [22.1, 60], [34.6, 62], [36.4, 62], [38.2, 64]];
function layout() {
  const log = m => { const s = P.state(); if (process.argv.includes("--log")) console.log(m, "beat", P.beatNow().toFixed(2), "row", ((s.y - Y0) / B).toFixed(2), "vy", s.vy, "grav", s.grav); };
  const P = BP.plan({ GD, period: PERIOD, t0: T0, y: row(1) + 15, speed: "1x", mode: "cube", name: "dollhouse" }), G = (s, e, q) => P.ground(s, e, Object.assign({ base: Y0 }, q));
  // garden, kitchen: the toaster throws him up through the hatch into the fish tank
  G([[4.5, "jump", { y: 1 }], [6, "jump", { y: 1, spikes: 1 }], [7.5, "jump", { y: 1 }], [9, "jump", { y: 2 }], [10.5, "jump", { y: 2, spikes: 1 }], [12, "jump", { y: 1 }], [13.8, "jump", { y: 2 }], [15.5, "bigpad"]], 16);
  P.gate("ship", 16.55, { y: 540 });
  P.fly("ship", 24, { way: [[16.8, P.state().y], [18, row(10.6)], [19.5, row(12)], [21, row(9.6)], [22.4, row(13)], [23.3, row(16.4)], [24, row(18)]], tol: 10, amp: 200, gap: 0.5, endV: 0, quiet: 0 });
  P.gate("ball", 24.9); log("ball");
  G([[25.4, "fall", { y: 16 }], [26.5, "jump", { y: 21 }], [28, "jump", { y: 16 }], [29.5, "jump", { y: 21 }], [31.7, "fall"]], 31.9); P.upTo(P.tickOf(32)); log("turn 3");
  P.gate("swing", 32.5); log("swing");
  P.fly("swing", 40.4, { way: [[32.8, P.state().y], [33.3, row(26)], [34.5, row(26.4)], [36.5, row(24)], [38.4, row(25.4)], [39.1, row(28)], [39.7, row(32.6)], [40.4, row(34.8)]], tol: 14, amp: 220, gap: 1, endV: 14, quiet: 0 }); log("turn 4");
  if (P.state().grav < 0) { P.gate("down", 40.45, { tall: 5 }); } P.gate("cube", 40.65); log("cube");
  G([[41.1, "fall", { y: 31 }], [42.5, "jump", { y: 32 }], [44.2, "jump", { y: 32, spikes: 1 }], [45.7, "jump", { y: 32 }], [47.55, "bigpad"]], 48); log("turn 5");
  P.gate("spider", 48.5); log("spider");
  G([[48.7, "fall", { y: 38 }], [50, "jump", { y: 42 }], [51, "jump", { y: 38 }], [52, "jump", { y: 42 }], [53.3, "jump", { y: 39 }]], 53.9);
  P.gate("cube", 53.9); log("cube 2");
  G([[55.5, "bigpad", { y: 45 }], [58, "jump", { y: 45, spikes: 1 }], [59.5, "jump", { y: 46 }], [61, "jump", { y: 45 }]], 68); P.upTo(P.tickOf(END)); log("roof");
  // half a second after each gate belongs to whoever is late or still holds: a shelf over the way in to the library and the attic, a pane under the greenhouse roof
  for (const [a, b, r] of [[3080, 3227, 21], [3905, 4040, 29], [5745, 5890, 42]]) P.pad(a, b, row(r), -1);
  return P;
}

// the strip <-> the tower. k = -1 is the garden, 0.. the rooms; odd rooms run left
class Fold {
  constructor(P) { this.F = ROOMS.map(r => P.path[P.tickOf(r[1])].x); this.XL = this.F[0]; this.W = this.F[1] - this.F[0]; this.XR = this.XL + this.W; }
  room(x) { let k = -1; while (k + 1 < ROOMS.length && x >= this.F[k + 1]) k++; return k; }
  x(x, k = this.room(x)) { return k < 1 ? x : k % 2 ? this.XR - (x - this.F[k]) : this.XL + (x - this.F[k]); }
  ch(k) { return k < 1 ? 0 : CH + k; }
  obj(o, k = this.room(o.x)) { const q = Object.assign({}, o, { x: +this.x(o.x, k).toFixed(2), props: Object.assign({}, o.props) }); if (k > 0 && k % 2) { q.flipX = !o.flipX; q.rot = -(o.rot || 0); } return q; }
  trig(o) { const k = this.room(o.x), q = Object.assign({}, o, { x: +this.x(o.x, k).toFixed(2), props: Object.assign({}, o.props) }); if (k > 0) q.props["170"] = String(this.ch(k)); return q; }
}
function build() {
  const P = layout(), F = new Fold(P), n = ROOMS.length, extra = []; P.path.forEach((p, i) => { p.tick = i; }); const end = P.path[P.path.length - 1];
  // the hatches: the slab under room k is open beside the wall as far as he needs it on his way up
  const hatch = ROOMS.map(([, , f], k) => { if (!k) return 0; let m = 0; for (const p of P.path) if (Math.abs(p.x - F.F[k]) < 400 && Math.abs(p.y - row(f)) < 42) m = Math.max(m, Math.abs(p.x - F.F[k])); return Math.round(m + (k === 2 || k === 4 ? 70 : 34)); });
  const r = 15, add = (x, y, q = r) => extra.push(BP.saw(x, y, q));
  // garden and rooms: the floor is lava, and the lava of the room above glows through the ceiling
  for (let x = 190; x < F.F[0] - 10; x += 26) add(x, Y0 - 3);
  for (let k = 0; k < n - 1; k++) { const a = F.F[k], b = F.F[k + 1]; for (const [j, y] of [[k, row(ROOMS[k][2])], [k + 1, row(ROOMS[k + 1][2])]]) for (let x = a + 12; x < b - 8; x += 26) if (!(j === k && k && x < a + hatch[k]) && !(j > k && x > b - hatch[j])) add(x, y - 4);
    // whoever misses the way up is stopped at the wall, before the turn sends him back
    const yT = P.path[P.tickOf(ROOMS[k + 1][1])].y; for (let y = row(ROOMS[k][2]) + 20; y < Math.min(row(ROOMS[k + 1][2]) - 10, yT - (ROOMS[k][0] === "greenhouse" ? 150 : 62)); y += 20) add(b + 13, y, 12); }
  // the hidden saws keep off the run as it lies in the tower: next to a wall he passes the same place twice
  const way = P.path.filter(p => p.tick % 3 === 0).map(p => [F.x(p.x), p.y]), roomy = extra.filter(s => { const x = F.x(s.x), r = +s.props["32"] * BP.SAW_R; return !way.some(([a, b]) => Math.abs(a - x) < 60 && Math.abs(b - s.y) < 60 && Math.hypot(a - x, b - s.y) < r + 15 + (r > 13 ? 12 : 20)); });
  const pillars = []; for (const [b, h] of PILLARS) { const p = P.path[P.tickOf(b)], k = F.room(p.x), lo = row(ROOMS[k][2]), hi = row(ROOMS[k + 1][2]);
    for (const [d, a, e] of [[1, lo, p.y - h], [-1, hi, p.y + h]]) { if ((e - a) * d < 26) continue; pillars.push({ k, x: F.x(p.x), dir: d, base: a, tip: e }); for (let y = e - d * 13; (y - a) * d > 0; y -= d * 22) roomy.push(BP.saw(p.x, y, 13)); } }
  let flat = P.objs.concat(roomy); const dry = GD.run(GD.makeWorld(flat.concat(P.FAR || []), P.header), P.events);
  if (!dry.done) { const e = dry.path[dry.path.length - 1]; throw new Error(`the strip itself dies at beat ${((e.tick / TPS - T0) / PERIOD).toFixed(2)} row ${((e.y - Y0) / B).toFixed(2)} ${e.mode} ${dry.why} ${JSON.stringify(dry.killer || "")}`); }
  const guards = BP.guards(GD, P, flat.concat(P.FAR), P.header).filter(g => { const k = F.room(g.x); return k < 0 || g.y > row(ROOMS[k][2]) && (k === n - 1 || g.y < row(ROOMS[k + 1][2])); });
  flat = flat.concat(guards.map(g => BP.saw(g.x, g.y, g.r)));
  // what stands just past a fold is also just in front of it: such gates and orbs are switched on by the turn itself
  const near = o => { const k = F.room(o.x); return k > 0 && o.x < F.F[k] + 240 && P.gates.concat(P.orbs || []).some(g => Math.abs(g.x - o.x) < 2) ? k : 0; }, SWITCH = 5980, objects = flat.map(o => { const k = near(o), q = F.obj(o); if (k) q.props["57"] = String(SWITCH + k); return q; });
  for (let k = 1; k < n; k++) if (flat.some(o => near(o) === k)) objects.push(BP.O(1049, 2, 240, { 51: String(SWITCH + k), 56: "0", 135: "1", 36: "1" }), F.trig(BP.O(1049, F.F[k] + 4, row(ROOMS[k][2]) - 60, { 51: String(SWITCH + k), 56: "1", 135: "1", 36: "1" })));
  for (let k = 1; k < n; k++) { const p = P.path[P.tickOf(ROOMS[k][1])], left = k % 2 === 1; objects.push(BP.O(2900, F.x(F.F[k] - 0.01, k - 1), p.y, { 166: p.grav < 0 ? "1" : "2", 167: left ? "3" : "4", 170: String(F.ch(k - 1)), 171: "1", 173: String(F.ch(k)), 135: "1" }, { flipX: left })); }
  objects.push(BP.O(1, F.x(end.x), row(40), BP.HIDE));
  return { P, F, end, guards, hatch, pillars, objects: tuckEnd(objects, F.x(end.x), 1800, 5979), header: P.header, events: P.events };
}

// ---- the drawing. Deco is written where it stands in the tower; triggers are written on the strip (x of the moment) and folded at the end
const { room, ROOMS: ART, PADS, INK } = require("./dollrooms.js"), ZOOM = 0.8, FARVIEW = 0.42;
// what lies in each slot until the right room slides over it: another room, with its own furniture [from, to, row over the floor, dir]
const WRONG = [["attic", [[60, 260, 2, 1], [330, 520, 3, 1], [600, 860, 1, 1]]], ["bedroom", [[40, 220, 2, 1], [320, 640, 1, 1], [720, 900, 3, 1]]], ["kitchen", [[80, 340, 1, 1], [420, 560, 2, 1], [640, 900, 1, 1]]], ["library", [[60, 200, 2, 1], [260, 420, 3, 1], [500, 640, 1, 1], [700, 880, 2, 1]]], ["tank", []], ["library", [[60, 300, 1, 1], [380, 520, 2, 1], [600, 860, 1, 1]]]];
function dress(L) {
  const { P, F, end, hatch } = L, c = FX.context({ path: P.path, grid: { t0: T0, period: PERIOD }, ch0: 60, group0: 6001, share: true }), out = [], trg = [], Q = brush({ c, out }), { rect, disk, bar, grad, tri, poly } = Q;
  const xB = b => c.xAt(P.beatT(b)), al = (b, g, v, d) => trg.push(K.alpha(typeof b === "string" ? +b : xB(b), g, v, d)), mv = (b, g, dx, dy, d, e, r) => trg.push(K.move(xB(b), g, dx, dy, d, e, r));
  const XL = F.XL, XR = F.XR, x0 = XL - 14, x1 = XR + 14, MID = (XL + XR) / 2, n = ROOMS.length, TOP = row(ROOMS[n - 1][2]), W2 = x1 - x0 + 40, back = c.group(), wx = k => k % 2 ? XR : XL;
  const E0 = "#ffd9a0", LAVA = ["#a31526", "#e8371c", "#ff7a22", "#ffd36b"];

  // ---- the rooms: the one that stays, over the one that was there; a shade over both until he is nearly in
  const live = [];
  for (let k = 0; k < n - 1; k++) { const y0 = row(ROOMS[k][2]), y1 = row(ROOMS[k + 1][2]), g = c.group(), was = c.group(), parts = {}, R = room({ Q, x0, x1, y0, y1, z: "B4", zo: 100, groups: [g], back, live: true }); R.part = t => R.parts[t] = R.parts[t] || c.group(); live[k] = R;
    ART[ROOMS[k][0]](R); const [kind, pads] = WRONG[k], O = room({ Q, x0, x1, y0, y1, z: "B5", zo: 100, groups: [was], live: false }); ART[kind](O); for (const [a, b, r, d] of pads) PADS[kind](O, x0 + a, x0 + b, y0 + r * B, d);
    for (const p of P.pads) if (F.room(p.x0 + 1) === k) pad(R, p, k);
    if (k) { R.rect(x0 - 14, y0 - 10, x0, y1 + 10, INK, 60); R.rect(x0 - 11, y0 - 10, x0 - 3, y1 + 10, "#a596d1", 61); }   // the front of the drawer
    const at = k < 2 ? 6 + k : ROOMS[k - 1][1] + 3; trg.push(K.move(-14, g, W2, 0, 0, 0), K.alpha(-14, g, 0, 0)); al(at - 1.3, g, 1, 0); mv(at - 1.25, g, -W2, 0, 1.25 * PERIOD, 1, 2.2); al(at + 0.1, was, 0, 0);
    const dim = c.group(); rect(k ? x0 : x0 - 22, y0 + 10, x1, y1 - 19, "#0c0a22", "T2", 5, dim, { opacity: 0.62 }); al(ROOMS[k][1] - 1, dim, 0, 0.3); }
  // a piece of furniture gives a little when he comes down on it
  function pad(R, p, k) { const a = Math.min(F.x(p.x0 + 0.5, Math.max(k, 0)), F.x(p.x1 - 0.5, Math.max(k, 0))), b = Math.max(F.x(p.x0 + 0.5, Math.max(k, 0)), F.x(p.x1 - 0.5, Math.max(k, 0))), t = "p" + Math.round(p.x0); R.part(t); PADS[k < 0 ? "stone" : ROOMS[k][0]](R, a, b, p.y, p.dir, t);
    let was = true; for (const q of P.path) { if (q.x < p.x0 - 15) { was = false; continue; } if (q.x > p.x1) break; const on = Math.abs(q.y - (p.y + p.dir * 15)) < 0.7; if (on && !was) { const x = c.xAt(q.tick / TPS), g = R.parts[t]; trg.push(K.move(x, g, 0, -4 * p.dir, 0.06, 3), K.move(x + 0.07 * V, g, 0, 4 * p.dir, 0.28, 1)); } was = on; } }
  const yard = room({ Q, x0: -500, x1: XL - 40, y0: Y0, y1: row(7), z: "B3", zo: 100, live: true }), deck = room({ Q, x0, x1, y0: TOP, y1: TOP + 240, z: "B3", zo: 100, live: true }); yard.part = deck.part = function (t) { return this.parts[t] = this.parts[t] || c.group(); };
  for (const p of P.pads) { const k = F.room(p.x0 + 1); if (k < 0) pad(yard, p, k); if (k === n - 1) pad(deck, p, k); }

  // ---- things that live in the rooms, each only while he is there
  const swing = (k, t, hx, hy, deg, b0, b1, per) => { const g = live[k].parts[t], hub = c.group(); Q.put(211, hx, hy, { groups: [hub], props: { 135: "1" } }); let s = 1; for (let b = b0; b < b1; b += per, s = -s) trg.push(K.rotate(xB(b), g, s * deg * (b === b0 ? 1 : 2), per * PERIOD, { centre: hub, ease: 1 })); };
  const sway = (k, t, d, b0, b1, per) => { let s = 1; for (let b = b0; b < b1; b += per, s = -s) mv(b, live[k].parts[t], s * d * (b === b0 ? 1 : 2), 0, per * PERIOD, 1); };
  for (let i = 0; i < 4; i++) swing(0, "pan" + i, x0 + 600 + [22, 68, 112, 156][i], row(7) - 38, i % 2 ? 5 : -5, 8 + i * 0.25, 17, 2);
  sway(1, "weed0", 6, 15, 25, 2); sway(1, "weed1", -6, 15, 25, 2); mv(15, live[1].parts.fishA, 560, -14, 10 * PERIOD, 1, 1.4); mv(15.5, live[1].parts.fishB, 470, 22, 9 * PERIOD, 1, 1.4); for (const b of [15, 19, 23]) { const g = live[1].parts.bubbles; mv(b, g, 0, 60, 3.4 * PERIOD, 0); al(b, g, 1, 0.2); al(b + 2.8, g, 0, 0.2); mv(b + 3.6, g, 0, -60, 0, 0); }
  sway(3, "leaf0", 5, 31, 41, 2); sway(3, "leaf1", -5, 31, 41, 2); [190, 420, 826].forEach((d, i) => { const q = P.path.find(p => p.tick > P.tickOf(32.1) && F.x(p.x) < x0 + d + 60), g = c.hideAtStart(live[3].parts["bloom" + i]); trg.push(K.alpha(c.xAt(q.tick / TPS), g, 1, 0.25)); });
  { let s = 1; for (let b = 39; b < 49; b += 2, s = -s) mv(b, live[4].parts.kite, 6 * s, 9 * s, 2 * PERIOD, 1); }

  // ---- the frame of the house: two cut walls, the floors between them with a hatch each, the door from the garden
  const wall = (a, b, ya, yb) => { rect(a - 3, ya, b + 3, yb, INK, "B2", 20); rect(a, ya, b, yb, "#6d5f96", "B2", 21); rect(a, ya, a + 5, yb, "#a596d1", "B2", 22); for (let y = ya + 16, i = 0; y < yb - 8; y += 24, i++) rect(a + (i % 2 ? 9 : 17), y, b - (i % 2 ? 9 : 3), y + 9, "#5a4d82", "B2", 22); };
  const DOOR = Y0 + 176; wall(x0 - 34, x0, DOOR, TOP - 14); wall(x1, x1 + 34, Y0 - 14, TOP - 14); rect(x0 - 40, DOOR - 9, x0 + 5, DOOR + 1, INK, "B2", 23); rect(x0 - 37, DOOR - 6, x0 + 2, DOOR - 2, E0, "B2", 24);
  // inside, both walls go back a little into the picture
  for (let k = 0; k < n - 1; k++) { const a = row(ROOMS[k][2]) + 6, b = row(ROOMS[k + 1][2]) - 16, far = mix("#0c0a22", "#3a2f63", 0.6); if (k) poly([[x0, a], [x0 + 16, a + 12], [x0 + 16, b - 10], [x0, b]], far, "B4", 135); poly([[x1, a], [x1 - 16, a + 12], [x1 - 16, b - 10], [x1, b]], far, "B4", 135); }
  // lava on each floor; it glows through the ceiling under it
  const waves = [c.group(), c.group()], lava = (a, b, y, deep) => { rect(a, y - (deep || 2), b, y + 6, LAVA[1], "B1", 12); rect(a, y + 3, b, y + 6, LAVA[2], "B1", 13); for (let x = a + 22, i = 0; x < b - 20; x += 44, i++) { const g = waves[i % 2]; tri(x - 20, x + 20, y + 5.5, 6, LAVA[2], "B1", 11, g, i % 2 ? 0.35 : 0.6); bar(x - 9, y + 6.5, x + 9, y + 6.5, 2.2, LAVA[3], "B1", 14, g); } grad(a, b, y + 6, 34, "#ff5a1f", "B3", 90, null, 0.5); };
  for (let k = 0; k < n; k++) { const y = row(ROOMS[k][2]); let a = x0, b = x1; if (k && k % 2) b = XR - hatch[k]; else if (k) a = XL + hatch[k];
    if (k) { rect(a - 3, y - 20, b + 3, y + 1, INK, "B2", 30); rect(a, y - 14, b, y - 2, "#6d5f96", "B2", 31); rect(a, y - 5, b, y - 2, "#a596d1", "B2", 32); rect(a, y - 19, b, y - 14, LAVA[1], "B2", 33); for (let x = a + 30, i = 0; x < b - 20; x += 78, i++) tri(x - 9, x + 9, y - 18.5, -(6 + (i * 5) % 7), LAVA[1], "B2", 33); grad(a, b, y - 19, -22, "#ff5a1f", "B3", 90, null, 0.36);
      const e = k % 2 ? b : a, s = k % 2 ? 1 : -1; rect(e - 7, y - 22, e + 7, y + 13, INK, "B1", 30); rect(e - 4, y - 19, e + 4, y + 10, "#a596d1", "B1", 31); rect(Math.min(e - 4 * s, e), y - 19, Math.max(e - 4 * s, e), y + 10, "#6d5f96", "B1", 32); }
    lava(k ? a + 5 : x0, k ? b - 5 : x1, y); }
  for (const w of waves) { let s = w === waves[0] ? 1 : -1; for (let b = 0.5; b < 64; b += 4, s = -s) mv(b, w, s * (b === 0.5 ? 6 : 12), 0, 4 * PERIOD, 1); }
  // the red-hot pipe up the wall under each way up
  for (let k = 0; k < n - 1; k++) { const X = k % 2 ? XL - 8 : XR + 8, ys = L.objects.filter(o => o.props["32"] && Math.abs(o.x - (k % 2 ? XL - 13 : XR + 13)) < 1 && o.y > row(ROOMS[k][2]) + 12 && o.y < row(ROOMS[k + 1][2]) - 8 && +o.props["32"] * BP.SAW_R < 12.5).map(o => o.y); if (!ys.length) continue; const a = row(ROOMS[k][2]), b = Math.max(...ys) + 9; rect(X - 9, a, X + 9, b + 3, INK, "B1", 40); rect(X - 6, a, X + 6, b, "#e8232f", "B1", 41); rect(X - 3.5, a, X - 0.5, b - 3, "#ff9a7a", "B1", 42); for (let y = a + 26; y < b - 6; y += 40) { rect(X - 10, y, X + 10, y + 8, INK, "B1", 43); rect(X - 7.5, y + 2, X + 7.5, y + 6, "#ffc9a8", "B1", 44); } }

  // ---- what kills: red with a light rim, on everything
  const RED = "#e8232f", RIM = "#fff1dc";
  for (const s of P.spikes) { const X = F.x(s.x), h = 31; tri(X - 19, X + 19, s.y - 1, h + 6, INK, "B1", 700); tri(X - 16, X + 16, s.y, h + 1, RIM, "B1", 701); tri(X - 11.5, X + 11.5, s.y, h - 7, RED, "B1", 702); }
  for (const q of L.guards) { const X = F.x(q.x), S = q.r + 7; for (const [w, col, zo] of [[S * 1.5 + 5, INK, 690], [S * 1.5, RIM, 691], [S * 1.5 - 7, RED, 692]]) for (let i = 0; i < 4; i++) Q.put(211, X, q.y, { ch: Q.C(col), z: "B1", zo, s: w / 30, rot: i * 22.5 }); disk(X, q.y, q.r, q.r, "#8d1020", "B1", 693); }
  // coral in the tank, thorn vines in the greenhouse: a stem with thorns left and right
  for (const p of L.pillars) { const { x, dir: d, tip, base } = p, stem = p.k === 1 ? "#7a2456" : "#4a2350", hi = p.k === 1 ? "#c04a86" : "#8a4a86", a = base + d * 4, y = tip - d * 16; const q = (u, v) => [Math.min(u, v), Math.max(u, v)]; let r = q(a, y); rect(x - 10, r[0], x + 10, r[1], INK, "B1", 100); rect(x - 7, r[0], x + 7, r[1], stem, "B1", 105); rect(x - 4.5, r[0], x - 1.5, r[1], hi, "B1", 106);
    for (const [w, h, col, zo] of [[14, 22, INK, 102], [11, 17, RIM, 103], [7, 12, RED, 104]]) tri(x - w, x + w, y - d * 2, d * h, col, "B1", zo + 6);
    for (let v = y - d * 16, i = 0; (v - a) * d > 12; v -= d * 21, i++) { const s = i % 2 ? 1 : -1; for (const [w, l, col, zo] of [[12, 25, INK, 101], [9, 20.5, RIM, 102], [5.5, 15, RED, 103]]) poly([[x + s * 4, v - w], [x + s * 4, v + w], [x + s * l, v + d * 4]], col, "B1", zo); } }

  // ---- toaster, trampoline, jack-in-the-box: the yellow plate that throws him one floor up
  P.kicks.forEach((k, i) => { const X = F.x(k.x), y = k.y, g = c.group(), up = c.group(); rect(X - 27, y - 28, X + 27, y + 3, INK, "B1", 705); rect(X - 24, y - 25, X + 24, y, ["#cfdde2", "#ff9fc0", "#5fc7e0"][i], "B1", 706); rect(X - 24, y - 25, X + 24, y - 19, mix(["#cfdde2", "#ff9fc0", "#5fc7e0"][i], INK, 0.3), "B1", 707); for (const s of [-12, 0, 12]) rect(X + s - 2, y - 16, X + s + 2, y - 5, INK, "B1", 707);
    rect(X - 23, y, X + 23, y + 9, INK, "B1", 710, g); rect(X - 20, y, X + 20, y + 6, "#c98a12", "B1", 711, g); rect(X - 15, y, X + 15, y + 10, "#ffd21f", "B1", 712, g); rect(X - 8, y, X + 8, y + 13, "#fff0b8", "B1", 713, g); const x = xB(k.b); trg.push(K.move(x, g, 0, 12, 0.07, 3), K.move(x + 0.12 * V, g, 0, -12, 0.35, 1));
    if (!i) for (const s of [-13, 13]) { rect(X + s - 9, y - 24, X + s + 9, y - 2, INK, "B2", 80, up); rect(X + s - 6.5, y - 22, X + s + 6.5, y - 5, "#e0a25c", "B2", 81, up); rect(X + s - 4, y - 19, X + s + 4, y - 8, "#ffdc9a", "B2", 82, up); } if (!i) trg.push(K.move(x, up, 0, 74, 0.32, 3), K.move(x + 0.33 * V, up, 0, -92, 0.42, 2)); });
  // the gates: a ring he goes through, half of it in front of him (one ring where a gravity gate stands right beside a mode gate)
  for (const a of P.gates.filter(a => a.kind !== "down" || !P.gates.some(b => b !== a && Math.abs(b.x - a.x) < 60))) { const col = { ball: "#ff7a3c", ship: "#ff6fd0", cube: "#62e06a", swing: "#ffd84a", spider: "#a86bff", down: "#4fd8ff" }[a.kind], h = 15 * a.tall + 12, X = F.x(a.x); for (let i = 0; i < 24; i++) { const t0 = i / 24 * 2 * Math.PI - Math.PI / 2, t1 = (i + 1) / 24 * 2 * Math.PI - Math.PI / 2, left = F.room(a.x) % 2 === 1, z = (i < 12) !== left ? "T1" : "B1", p = t => [X + 17 * Math.cos(t), a.y + h * Math.sin(t)], u = p(t0 - 0.05), v = p(t1 + 0.05); bar(...u, ...v, 13, INK, z, 890); bar(...u, ...v, 8, col, z, 891); bar(u[0] - 1, u[1] + 1, v[0] - 1, v[1] + 1, 2.4, mix(col, "#ffffff", 0.55), z, 892); } }

  // ---- outside: the night, a sleeping town, the moat of lava he comes over, the garden
  const SK = [[60, "#6b4a8a"], [330, "#594488"], [520, "#3f3a7e"], [760, "#2b2f6c"], [1100, "#1f2658"], [1500, "#182049"], [2300, "#10163a"]]; for (let i = 0; i < SK.length - 1; i++) { const [a, u] = SK[i], [b, v] = SK[i + 1], m = Math.ceil((b - a) / 60); for (let j = 0; j < m; j++) rect(-600, a + (b - a) * j / m, 3100, a + (b - a) * (j + 1) / m + 1, mix(u, v, j / m), "B5", 1); }
  const town = [c.group(), c.group()], r = rng(11);
  disk(180, 610, 96, 96, "#8f7fc0", "B5", 3, town[0]); disk(180, 610, 78, 78, "#f7ecc9", "B5", 4, town[0]); disk(166, 620, 15, 13, "#e0d2aa", "B5", 5, town[0]); disk(196, 598, 11, 10, "#e0d2aa", "B5", 5, town[0]);
  for (const [q, col, lit, base, step] of [[0, "#4a3f80", "#8f7ab8", 360, 66], [1, "#332d66", "#ffcf7a", 310, 88]]) for (const [from, to, g] of [[-560, 1000, town[q]], [XR + 60, 3040, null]]) for (let x = from, i = 0; x < to; x += step * (0.8 + r() * 0.5), i++) { const w = step * (0.7 + r() * 0.35), h = 60 + r() * 90, y = base + h, z = 10 + q * 10; rect(x, 120, x + w, y, col, "B5", z, g); if (i % 3 !== 1) tri(x - 5, x + w + 5, y, 24 + r() * 26, col, "B5", z, g, i % 3 ? 0.5 : 0.3); else rect(x + w * 0.6, y, x + w * 0.78, y + 22, col, "B5", z, g); const m = Math.floor(w / 24); for (let u = 0; u < m; u++) for (let v = 0; v < 3; v++) if (r() < 0.3) rect(x + 9 + u * 22, y - 26 - v * 30, x + 19 + u * 22, y - 12 - v * 30, lit, "B5", z + 1, g); }
  // the moat round the house and the stones it stands on
  for (const [a, b] of [[-600, x0 - 40], [x1 + 40, 3100]]) { lava(a, b, Y0, 4); for (let i = 0; i < 6; i++) rect(a, Y0 - 4 - (i + 1) * 34, b, Y0 - 4 - i * 34 + 0.5, mix("#d92f1f", "#3a1030", i / 5), "B1", 10); }
  { rect(x0 - 40, 90, x1 + 40, Y0 - 2, INK, "B2", 10); for (let y = 100, j = 0; y < Y0 - 14; y += 32, j++) for (let x = x0 - 36 + (j % 2 ? 0 : -26), i = 0; x < x1 + 30; x += 62, i++) rect(Math.max(x, x0 - 36), y, Math.min(x + 58, x1 + 36), y + 28, mix("#51467c", "#3b3264", ((i * 7 + j * 3) % 5) / 4), "B2", 11); }
  // a lantern post and a letter box by the door
  for (const X of [444, 958]) { const y = X < 900 ? Y0 : Y0 - 14; rect(X - 5, y - 10, X + 5, y + 122, INK, "B4", 60); rect(X - 2, y - 8, X + 2, y + 120, "#7a6fae", "B4", 61); poly([[X - 15, y + 122], [X + 15, y + 122], [X + 11, y + 150], [X - 11, y + 150]], INK, "B4", 60); poly([[X - 11, y + 125], [X + 11, y + 125], [X + 8, y + 147], [X - 8, y + 147]], "#ffd98a", "B4", 61); tri(X - 18, X + 18, y + 149, 14, INK, "B4", 60); }

  // ---- the roof: tiles over the eaves, a chimney, a telescope, the moon with its stars, and the sign
  { const y = TOP; for (const [a, b] of [[x0 - 74, x0 - 2], [x1 + 2, 2330]]) { rect(a, y - 22, b, y + 1, INK, "B2", 30); rect(a + 3, y - 19, b - 3, y - 2, "#6d5f96", "B2", 31); rect(a + 3, y - 6, b - 3, y - 2, "#a596d1", "B2", 32); } for (let i = 0; i < 3; i++) { const X = x1 + 60 + i * 90; poly([[X, y - 20], [X + 46, y - 20], [X, y - 70]], INK, "B2", 28); } rect(x1 + 34, y - 74, x1 + 40, y - 18, INK, "B2", 28);
    const cx = XL + 60; rect(cx - 34, y - 4, cx + 34, y + 176, INK, "B4", 20); rect(cx - 31, y, cx + 31, y + 173, "#7a5273", "B4", 21); for (let j = 0; j < 8; j++) for (let i = 0; i < 2; i++) rect(cx - 27 + i * 28 + (j % 2 ? 4 : 0), y + 8 + j * 20, cx - 5 + i * 28 + (j % 2 ? 4 : 0), y + 20 + j * 20, "#94677f", "B4", 22); rect(cx - 42, y + 172, cx + 42, y + 188, INK, "B4", 23); rect(cx - 39, y + 175, cx + 39, y + 185, "#a596d1", "B4", 24);
    const tx = XL + 330, ty = y + 118; for (const s of [-34, 0, 34]) bar(tx, ty - 6, tx + s, y - 4, 6, INK, "B4", 30); bar(tx - 40, ty - 22, tx + 62, ty + 38, 26, INK, "B4", 31); bar(tx - 37, ty - 20, tx + 59, ty + 36, 19, "#7f73b8", "B4", 32); bar(tx + 40, ty + 25, tx + 66, ty + 40, 32, INK, "B4", 33); bar(tx + 43, ty + 27, tx + 63, ty + 38, 25, "#c9bdf0", "B4", 34); bar(tx - 35, ty - 14, tx + 40, ty + 30, 4, "#c9bdf0", "B4", 34);
    disk(XL + 470, y + 250, 150, 150, "#2b3170", "B5", 3); disk(XL + 470, y + 250, 112, 112, "#f7ecc9", "B5", 4); disk(XL + 450, y + 266, 22, 19, "#e0d2aa", "B5", 5); disk(XL + 492, y + 236, 16, 14, "#e0d2aa", "B5", 5); disk(XL + 476, y + 284, 11, 10, "#e0d2aa", "B5", 5);
    for (const q of [[[1080, 250], [1130, 290], [1190, 270], [1230, 310], [1210, 350]], [[1760, 150], [1820, 190], [1880, 175], [1900, 225], [1840, 245], [1820, 190]], [[2020, 260], [2070, 300], [2140, 280], [2170, 330]]]) q.forEach(([x, v], i) => { disk(x, y + v, 8, 8, "#fdf3d4", "B5", 7); if (i) bar(q[i - 1][0], y + q[i - 1][1], x, y + v, 1.6, "#5a6196", "B5", 6); });
    const cloud = (x, v, q, col, o) => { for (const [a, b, h] of [[-120, 120, 16], [-84, 92, 34], [-46, 40, 52], [-20, 22, 62]]) { rect(x + a * q, v, x + b * q, v + h * q, col, "B5", o); for (const e of [a, b]) disk(x + e * q, v + h * q / 2, h * q, h * q, col, "B5", o); } };
    for (const [x, v, q, col, o] of [[1240, y + 60, 1.1, "#222a60", 3], [2150, y + 96, 1.5, "#222a60", 3], [1960, y - 90, 1.7, "#283069", 4], [2230, y - 330, 1.9, "#2f3672", 4], [1560, y + 330, 1.2, "#222a60", 3], [900, y + 330, 1.3, "#222a60", 3], [820, y - 240, 1.6, "#2f3672", 4]]) cloud(x, v, q, col, o);
    const sx = 1740, sy = y + 208, S = [c.group()]; for (const s of [-1, 1]) { rect(sx + s * 176 - 6, y + (s > 0 ? 28 : -4), sx + s * 176 + 6, sy + 52, INK, "B4", 40); rect(sx + s * 176 - 3, y + (s > 0 ? 28 : -4), sx + s * 176 + 3, sy + 50, "#a596d1", "B4", 41); } rect(sx - 190, sy - 40, sx + 190, sy + 42, INK, "B3", 60); rect(sx - 186, sy - 36, sx + 186, sy + 38, "#3a3068", "B3", 61); rect(sx - 186, sy + 33, sx + 186, sy + 38, "#a596d1", "B3", 62);
    const on = c.hideAtStart(S[0]); for (const [t, h, dy, col] of [["MADE BY EVGIZ0R", 24, 13, "#ffe2a8"], ["GDWORKBENCH", 15, -19, "#a5d8ff"]]) for (const o of require("./glyphs.js").text(sx, sy + dy, t, { h, ch: Q.C(col), layer: 2, z: 65, g: on, wrap: 60 })) out.push(o); al(57.2, on, 1, 0.3); }

  // ---- the camera: a floor at a time, a little to the side he is on; after the last jump it goes back as far as GD lets it (zoom 0.4): the sign, the roof and the lit rooms under it
  const N = P.path.length, lim = v => Math.max(-215, Math.min(215, v)), rawX = i => { const p = P.path[Math.max(0, Math.min(N - 1, i))], t = p.tick / TPS, b = (t - T0) / PERIOD; if (b > 62.2) return MID + 150; const f = F.x(p.x); return b < 7 ? f + 130 : MID + lim((f - MID) * 0.46); };
  const rawY = i => { const p = P.path[Math.max(0, Math.min(N - 1, i))], b = (p.tick / TPS - T0) / PERIOD; if (b > 62.2) return TOP - 5; let k = 0; while (k + 1 < n && b > ROOMS[k + 1][1] - 0.4) k++; return k === n - 1 ? TOP + 135 : (row(ROOMS[k][2]) + row(ROOMS[k + 1][2])) / 2 + 34; };
  const soft = (f, i, w) => { let s = 0, q = 0; for (let j = -8; j <= 8; j++) { const u = 0.5 + 0.5 * Math.cos(Math.PI * j / 9); s += u * f(i + Math.round(j / 8 * w * TPS)); q += u; } return s / q; }, cam = t => { const i = Math.round(t * TPS); return [soft(rawX, i, 0.5), soft(rawY, i, 0.75)]; };
  const STEP = 0.25, CAM0 = 0.75, xEnd = end.x, aims = []; for (let t = CAM0; c.xAt(t) < xEnd - 20; t += STEP) { const x = Math.min(xEnd - 7, c.xAt(t + STEP)); aims.push({ t, at: cam(Math.min(t + STEP, (N - 1) / TPS)), d: +Math.min(STEP, (x - c.xAt(t)) / V).toFixed(3) }); }
  const MACH = c.group(); trg.push(K.alpha(-16, MACH, 0, 0)); let was = cam(CAM0); const b0 = (was[0] - MID) * 0; let bx = 0; trg.push(K.move(-13, back, bx = -8, 0, 0, 0));
  for (const a of aims) { const ag = c.group(), x = c.xAt(a.t), [X, Y] = a.at, dx = X - was[0], b = Math.max(-8, Math.min(8, (X - MID) * 0.1)); out.push(K.obj(211, X, Y, { groups: [MACH, ag], props: { 135: "1" } })); trg.push(K.trig(1914, x, { 71: String(ag), 10: String(a.d), 30: "0", 85: "2" })); if (a.t < P.beatT(9)) { trg.push(K.move(x, town[0], +(dx * 0.86).toFixed(2), 0, a.d, 0), K.move(x, town[1], +(dx * 0.7).toFixed(2), 0, a.d, 0)); } if (Math.abs(b - bx) > 0.15) { trg.push(K.move(x, back, +(b - bx).toFixed(2), 0, a.d, 0)); bx = b; } was = a.at; }
  trg.push(FX.T.zoom(-12, ZOOM, 0), FX.T.zoom(c.xAt(CAM0), ZOOM, 0), FX.T.zoomE(xB(61.3), FARVIEW, 2.6 * PERIOD, 1), FX.T.hideGameUI(-2), K.trig(1819, -11, {}));

  const cov = require("./startfade.js").cover(out, P.path, { group: c.group(), until: 0.9, fade: 0.25 });
  for (const o of L.objects) if (o.id !== 211 && o.id !== 2900) o.props["135"] = "1";
  // a trigger right on a fold waits until the turn is done; then all of them go to where he is at that moment
  const fold = o => { for (const f of F.F) if (o.x > f - 4 && o.x < f + 8) o.x = f + 8; return F.trig(o); };
  // GD ends the level behind its last object: what stands past the end is stored before it and moved out at the start
  const late = c.group(), BACK = 1800, xStop = F.x(xEnd) - 6, kept = []; for (const q of out) { if (q.x > xStop) { q.x = +(q.x - BACK).toFixed(2); q.props["57"] = (q.props["57"] ? q.props["57"] + "." : "") + late; } kept.push(q); }
  const all = [...kept, ...[...cov, ...trg, ...c.prelude(), K.move(-13, late, BACK, 0, 0, 0)].map(fold)], ink = { rgb: hex("#10163a") }, header = SG.header(c.header(K.channels(L.header, { 1000: ink, 1001: ink, 1009: ink, 1002: ink })), {});
  console.log(`dollhouse: ${all.length} objects, ${trg.length} triggers`); return { objects: EDGE.still(L.objects.concat(all)), header };
}
// the folded tower as text, two characters a block: # solid, _ slab, ^ hidden saw, P portal, T turn, o orb / pad, * his path
function map(L, r0, r1) {
  const S = 15, g = {}, put = (x, y, ch) => { const i = Math.round(x / S), j = Math.round((y - Y0) / S); (g[j] = g[j] || {})[i] = ch; }, kind = id => id === 1705 ? "^" : id === 2900 ? "T" : id === 1 ? "#" : [10, 11, 12, 13, 47, 111, 660, 745, 1331].includes(id) ? "P" : id === 40 ? "_" : "o";
  for (const o of L.objects) if (o.id === 1) { for (const a of [-7, 7]) for (const b of [-7, 7]) put(o.x + a, o.y + b, "#"); } else put(o.x, o.y, kind(o.id));
  GD.run(GD.makeWorld(L.objects, L.header), L.events).path.forEach((s, i) => { if (i % 6 === 0) { const a = GD.worldXY(s); put(a[0], a[1], "*"); } });
  for (let j = r1 * 2; j >= r0 * 2 - 2; j--) { let s = ""; for (let i = 0; i < Math.ceil((L.F.XR + 300) / S); i++) s += (g[j] || {})[i] || " "; console.log(String(j / 2).padStart(5), s.trimEnd()); }
}
module.exports = { build, layout, dress, Fold, ROOMS, NAME, BASE, SONG };
if (require.main === module) {
  const arg = k => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; }, L = build(), { P, F } = L; console.log("ends at beat", P.beatNow().toFixed(2), "room width", Math.round(F.W), "presses", P.events.filter(e => e.type === "press").length, "guards", L.guards.length, "hatches", L.hatch.join(" "));
  if (arg("--map")) { map(L, ...arg("--map").split(",").map(Number)); process.exit(0); }
  const D = process.argv.includes("--bare") ? L : dress(L), out = path.resolve(ROOT, arg("--out") || "levels/" + BASE + ".gdlvl"), rec = GD.newRecord(NAME, "Made by evgiz0r. GitHub: evgiz0r GDWorkbench"); GD.setField(rec, "k45", "i", SONG);
  writeGdlvl(out, rec, { header: D.header, objects: D.objects }); fs.writeFileSync(out.replace(/\.gdlvl$/, ".planned.json"), JSON.stringify({ events: L.events })); console.log("wrote", path.relative(ROOT, out));
  const w = GD.makeWorld(L.objects, L.header), q = GD.run(w, L.events); let worst = 0; for (let i = 0; i < Math.min(q.path.length, P.path.length); i++) { const p = P.path[i], a = GD.worldXY(q.path[i]); worst = Math.max(worst, Math.abs(a[0] - F.x(p.x)) > 5 ? 0 : Math.abs(a[1] - p.y)); }
  console.log("folded: done", q.done, q.why || "", "ticks", q.path.length, "of", P.path.length, "height off the strip by", worst.toFixed(3)); if (!q.done) { const e = q.path[q.path.length - 1]; console.log("dies at beat", ((e.tick / TPS - T0) / PERIOD).toFixed(2), GD.worldXY(e), e.mode, JSON.stringify(q.killer || "")); }
  if (process.argv.includes("--vet")) { const v = BP.vet(GD, L.objects, L.header, L.events, { t0: T0, period: PERIOD }); console.log("clears", v.clears, v.why || "", "skips", v.skips.join(" "), "\nunder 150 ms:", v.wins.filter(q => q.ms < 150).map(q => `${q.b}${q.up ? "^" : ""} ${q.mode} ${q.ms} (-${q.early}/+${q.late})`).join(", ")); }
}
