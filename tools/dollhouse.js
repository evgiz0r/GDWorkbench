// tools/dollhouse.js -- GDLM 124 dollhouse tower, version B of the new tower (TOWERS.md): the tower cut open like a doll house. Its rooms
// slide in like drawers, and he runs back and forth up through them: the floor is lava. A sample of the idea, not the whole tower.
//   node tools/dollhouse.js [--bare] [--vet] [--out levels/lab/x.gdlvl]
// The run is planned as ONE long strip to the right (lib/beatplan.js), 8 beats a room, and then FOLDED (`Fold`): every second room is
// mirrored, and a reverse turn (2900, as in GDLM 84, exact in GD) stands on each fold. Physics is the same mirrored, so the folded level
// plays the plan press for press. Triggers are written on the strip too: the fold gives each its place and its channel.
"use strict";
if (require.main === module) require("./heavy.js").claim();
const fs = require("fs"), path = require("path");
const { GD, writeGdlvl } = require("./io.js"), BP = require("../lib/beatplan.js"), K = require("./scenekit.js"), FX = require("./effects.js"), SG = require("./signature.js"), EDGE = require("./gdedge.js"), { brush, mix, hex, rng, rights } = require("./brush.js");
const ROOT = path.resolve(__dirname, ".."), SONG = 763723, PERIOD = 0.379704, T0 = 0.0794, Y0 = 300, B = 30, TPS = 240, V = BP.V["1x"];
const NAME = "GDLM 124 dollhouse tower", BASE = "lab/gdlm_124_dollhouse_tower", CH = 40;
// each room: its first beat and the row of its floor (the lava); the last entry is the roof
const ROOMS = [["kitchen", 8, 0], ["tank", 16, 7], ["library", 24, 15], ["greenhouse", 32, 22], ["bedroom", 40, 30], ["attic", 48, 37], ["roof", 56, 44]], END = 65.4;
const row = r => Y0 + r * B;

const SW = process.env.SW ? JSON.parse(process.env.SW).map(([b, r]) => [b, row(r)]) : [[34.5, row(26.4)], [36.5, row(24)], [38.4, row(25.4)]];
function layout() {
  const log = m => { const s = P.state(); if (process.argv.includes("--log")) console.log(m, "beat", P.beatNow().toFixed(2), "row", ((s.y - Y0) / B).toFixed(2), "vy", s.vy, "grav", s.grav); };
  const P = BP.plan({ GD, period: PERIOD, t0: T0, y: row(1) + 15, speed: "1x", mode: "cube", name: "dollhouse" }), G = (s, e, q) => P.ground(s, e, Object.assign({ base: Y0 }, q));
  // garden, kitchen: the toaster throws him up through the hatch into the fish tank
  G([[1.5, "jump", { y: 1 }], [3, "jump", { y: 2 }], [4.5, "jump", { y: 1 }], [6, "jump", { y: 1, spikes: 1 }], [7.5, "jump", { y: 1 }], [9, "jump", { y: 2 }], [10.5, "jump", { y: 2, spikes: 1 }], [12, "jump", { y: 1 }], [13.8, "jump", { y: 2 }], [15.5, "bigpad"]], 16);
  P.gate("ship", 16.55, { y: 540 });
  P.fly("ship", 24, { way: [[16.8, P.state().y], [18, row(10.6)], [19.5, row(12)], [21, row(9.6)], [22.4, row(13)], [23.3, row(16.4)], [24, row(18)]], tol: 10, amp: 200, gap: 0.5, endV: 0, quiet: 0 });
  P.gate("ball", 24.9); log("ball");
  G([[25.4, "fall", { y: 16 }], [26.5, "jump", { y: 21 }], [28, "jump", { y: 16 }], [29.5, "jump", { y: 21 }], [31.7, "fall"]], 31.9); P.upTo(P.tickOf(32)); log("turn 3");
  P.gate("swing", 32.5); log("swing");
  P.fly("swing", 40.4, { way: [[32.8, P.state().y], [33.3, row(26)], ...SW, [39.1, row(28)], [39.7, row(32.6)], [40.4, row(34.8)]], tol: 14, amp: 220, gap: 1, endV: 14, quiet: 0 }); log("turn 4");
  if (P.state().grav < 0) { P.gate("down", 40.45, { tall: 5 }); } P.gate("cube", 40.65); log("cube");
  G([[41.1, "fall", { y: 31 }], [42.5, "jump", { y: 32 }], [44.2, "jump", { y: 32, spikes: 1 }], [45.7, "jump", { y: 32 }], [47.55, "bigpad"]], 48); log("turn 5");
  P.gate("spider", 48.5); log("spider");
  G([[48.7, "fall", { y: 38 }], [50, "jump", { y: 42 }], [51, "jump", { y: 38 }], [52, "jump", { y: 42 }], [53.3, "jump", { y: 39 }]], 54.4);
  P.gate("cube", 54.4); log("cube 2");
  G([[55.5, "bigpad", { y: 45 }], [58, "jump", { y: 45, spikes: 1 }], [59.5, "jump", { y: 46 }], [61, "jump", { y: 45 }]], 66); P.upTo(P.tickOf(END)); log("roof");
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
  const P = layout(), end = P.path[P.path.length - 1], F = new Fold(P), n = ROOMS.length, extra = [];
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
  let flat = P.objs.concat(roomy); const dry = GD.run(GD.makeWorld(flat.concat(P.FAR || []), P.header), P.events);
  if (!dry.done) { const e = dry.path[dry.path.length - 1]; throw new Error(`the strip itself dies at beat ${((e.tick / TPS - T0) / PERIOD).toFixed(2)} row ${((e.y - Y0) / B).toFixed(2)} ${e.mode} ${dry.why} ${JSON.stringify(dry.killer || "")}`); }
  const guards = BP.guards(GD, P, flat.concat(P.FAR), P.header).filter(g => { const k = F.room(g.x); return k < 0 || g.y > row(ROOMS[k][2]) && (k === n - 1 || g.y < row(ROOMS[k + 1][2])); });
  flat = flat.concat(guards.map(g => BP.saw(g.x, g.y, g.r)));
  // what stands just past a fold is also just in front of it: such gates and orbs are switched on by the turn itself
  const near = o => { const k = F.room(o.x); return k > 0 && o.x < F.F[k] + 240 && P.gates.concat(P.orbs || []).some(g => Math.abs(g.x - o.x) < 2) ? k : 0; }, SW = 5980, objects = flat.map(o => { const k = near(o), q = F.obj(o); if (k) q.props["57"] = String(SW + k); return q; });
  for (let k = 1; k < n; k++) if (flat.some(o => near(o) === k)) objects.push(BP.O(1049, 2, 240, { 51: String(SW + k), 56: "0", 135: "1", 36: "1" }), F.trig(BP.O(1049, F.F[k] + 4, row(ROOMS[k][2]) - 60, { 51: String(SW + k), 56: "1", 135: "1", 36: "1" })));
  for (let k = 1; k < n; k++) { const p = P.path[P.tickOf(ROOMS[k][1])], left = k % 2 === 1; objects.push(BP.O(2900, F.x(F.F[k] - 0.01, k - 1), p.y, { 166: p.grav < 0 ? "1" : "2", 167: left ? "3" : "4", 170: String(F.ch(k - 1)), 171: "1", 173: String(F.ch(k)), 135: "1" }, { flipX: left })); }
  objects.push(BP.O(1, F.x(end.x), row(40), BP.HIDE));
  return { P, F, end, guards, hatch, objects, header: P.header, events: P.events };
}
module.exports = { build, layout, Fold, ROOMS, NAME, BASE, SONG };
if (require.main === module) {
  const arg = k => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; }, L = build(), { P, F } = L; console.log("ends at beat", P.beatNow().toFixed(2), "room width", Math.round(F.W), "presses", P.events.filter(e => e.type === "press").length, "guards", L.guards.length, "hatches", L.hatch.join(" "));
  const D = process.argv.includes("--bare") || typeof dress === "undefined" ? L : dress(L), out = path.resolve(ROOT, arg("--out") || "levels/" + BASE + ".gdlvl"), rec = GD.newRecord(NAME, "Made by evgiz0r. GitHub: evgiz0r GDWorkbench"); GD.setField(rec, "k45", "i", SONG);
  writeGdlvl(out, rec, { header: D.header, objects: D.objects }); fs.writeFileSync(out.replace(/\.gdlvl$/, ".planned.json"), JSON.stringify({ events: L.events })); console.log("wrote", path.relative(ROOT, out));
  const w = GD.makeWorld(L.objects, L.header), q = GD.run(w, L.events); let worst = 0; for (let i = 0; i < Math.min(q.path.length, P.path.length); i++) { const p = P.path[i], a = GD.worldXY(q.path[i]); worst = Math.max(worst, Math.abs(a[0] - F.x(p.x)) > 5 ? 0 : Math.abs(a[1] - p.y)); }
  console.log("folded: done", q.done, q.why || "", "ticks", q.path.length, "of", P.path.length, "height off the strip by", worst.toFixed(3)); if (!q.done) { const e = q.path[q.path.length - 1]; console.log("dies at beat", ((e.tick / TPS - T0) / PERIOD).toFixed(2), GD.worldXY(e), e.mode, JSON.stringify(q.killer || "")); }
  if (process.argv.includes("--vet")) { const v = BP.vet(GD, L.objects, L.header, L.events, { t0: T0, period: PERIOD }); console.log("clears", v.clears, v.why || "", "skips", v.skips.join(" "), "\nunder 150 ms:", v.wins.filter(q => q.ms < 150).map(q => `${q.b}${q.up ? "^" : ""} ${q.mode} ${q.ms} (-${q.early}/+${q.late})`).join(", ")); }
}
