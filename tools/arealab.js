// node tools/arealab.js [--turn] [--check] [--out levels/lab/gdlm_area_lab.gdlvl]
//   --turn: GDLM area turn lab instead (levels/lab/gdlm_area_turn_lab.gdlvl): the area rotate (3007), by the angle of each marker.
//   -> GDLM area lab (LABS.md, 2026-12-25): how GD 2.2's area move (3006) and area scale (3008) really place an object, one
//   question per station. Three rated levels that clear in the sim die in GD beside area-moved blocks (All the Marbles,
//   Celebration Station, Vibrant Level: spikes 5 units off, a slab under the cube's corner lower than ours), and
//   lib/physics.js areaOff is read from a decompile that no run ever checked.
//   Marker blocks hang well above a cube that runs flat with NO press, so a different answer never ends the run. Played
//   with the probe mod's "watch" (every marker's place each 4th tick, and each tick while the player passes the markers):
//     node tools/probe.js play file:levels/lab/gdlm_area_lab.gdlvl --launch --events levels/lab/gdlm_area_lab.probe.json
//     node tools/fxvs.js levels/lab/gdlm_area_lab.probe.json [log]      (game against sim, station by station)
//   --check: build in memory, print the stations and whether the zero-press run clears.
const fs = require("fs"), path = require("path");
const { GD, writeGdlvl, readGdlvl } = require("./io.js"), { build } = require("./make.js");
const TURN = process.argv.includes("--turn"), NAME = TURN ? "GDLM area turn lab" : "GDLM area lab", W = 26, FIRE = 1, MID = 13;   // station width, its trigger's and its markers' column (blocks)
const LEN = 300;                                            // the area's length: over before the next station's markers
// the keys every area move of the three levels carries: duration 0.5, ease rates 2, both sides' factors 1, centre = the player
const BASE = { 10: "0.5", 103: "1", 222: String(LEN), 243: "2", 249: "2", 263: "1", 264: "1", 538: "-1" };
const UP = { 218: "-60" };                                  // 60 units up (angle 231 = 0 is down)

let group = 100, effect = 0, col = 22;                      // GD's "Attempt N" text covers the first ~12 blocks
const objs = [], stations = [];
const trigger = (id, c, props) => objs.push([id, c, 12, { props: Object.assign({ 36: "1" }, props) }]);
const block = (c, row, g) => objs.push([1, c, row, { group: g }]);
const move = (c, g, dx, dy, secs, ease = 0) => trigger(901, c, { 51: String(g), 28: String(dx), 29: String(dy), 10: String(secs), 30: String(ease), 85: "2" });
const area = (c, g, keys, id = 3006) => trigger(id, c, Object.assign({}, BASE, { 51: String(g), 225: String(++effect) }, keys));

// markers: [columns from the station's middle, row]; keys = what this station changes on the plain area move
function station(name, note, keys, markers, more) {
  const from = col, groups = [], g = () => { groups.push(++group); return group; };
  const main = g();
  for (const [dc, row] of markers || [[0, 5]]) block(from + MID + dc, row, main);
  if (keys) area(from + FIRE, main, keys);
  if (more) more(from, main, g);
  stations.push({ n: stations.length + 1, name, note, from, to: from + W, fire: from + FIRE, groups, sim: "phys", secs: 3.5 });
  col += W;
}

if (!TURN) {
station("x only, in ease 1, out ease 0", "which of the two eases counts on which side of the player", Object.assign({ 262: "1", 242: "1" }, UP));
station("x only, in ease 0, out ease 1", "the same with the eases swapped", Object.assign({ 262: "1", 248: "1" }, UP));
station("x, two directions, in 1 / out 0", "key 283: Celebration Station's own keys", Object.assign({ 262: "1", 242: "1", 283: "1" }, UP));
station("x, two directions, in 0 / out 1", "key 283 with the eases swapped", Object.assign({ 262: "1", 248: "1", 283: "1" }, UP));
station("x, inbound, in 1 / out 0", "key 276: Vibrant Level's own keys", { 262: "1", 242: "1", 276: "1", 241: "1", 237: "60", 239: "60" });
station("x, inbound, two directions", "276 and 283 together", Object.assign({ 262: "1", 242: "1", 276: "1", 283: "1" }, UP));
station("round, in ease 3, above", "All the Marbles' own keys, markers over the player", { 242: "3", 241: "1", 237: "60" }, [[0, 4], [4, 8]]);
station("round, out ease 3, above", "the same with the ease on the other side", { 248: "3", 241: "1", 237: "60" }, [[0, 4], [4, 8]]);
station("round, in ease 3, below the centre", "Offset Y 252 lifts the centre over the markers", { 242: "3", 241: "1", 237: "60", 252: "300" }, [[0, 4], [4, 8]]);
station("y only, in 1 / out 0", "262 = 2, markers at three heights", { 262: "2", 242: "1", 241: "1", 237: "60" }, [[0, 4], [3, 6], [6, 8]]);
station("x, two directions, deadzone 0.3", "282 with 283", Object.assign({ 262: "1", 282: "0.3", 283: "1" }, UP));
station("x, front 0.5, back 2", "263 / 264: which is ahead of the player", Object.assign({ 262: "1", 263: "0.5", 264: "2" }, UP));
station("round, front 0.5, back 2", "263 / 264 without a direction", { 263: "0.5", 264: "2", 241: "1", 237: "60" });
station("x, two directions, offset 150", "220 shifts the centre: which way", Object.assign({ 262: "1", 283: "1", 220: "150" }, UP));
station("round, on a block a move carries", "is the distance taken from the moved place or the built one", { 241: "1", 239: "60" }, [[-4, 4]],
  (c, g, newG) => { const plain = newG(); block(c + MID - 4, 8, plain); for (const q of [g, plain]) move(c + 6, q, 240, 0, 2); });
station("overlapping moves with ease 3", "All the Marbles: -30 in 0.5 s, +30 in 0.2 s, one every 105 units; one block with the area move, one without",
  { 242: "3", 241: "1", 237: "60", 222: "150" }, [[0, 4]],
  (c, g, newG) => { const plain = newG(); block(c + MID, 8, plain); for (let k = 0; k < 6; k++) for (const q of [g, plain]) move(c + 2 + 3.5 * k, q, k % 2 ? 30 : -30, 0, k % 2 ? 0.2 : 0.5, 3); });
station("away from the centre", "287 relative, 288 fade", { 218: "60", 287: "1", 288: "150" }, [[0, 4], [4, 6]]);
station("x, centre = the camera", "538 = -3, two directions: where GD's camera centre is", Object.assign({ 262: "1", 283: "1", 538: "-3" }, UP));
station("switched on beside the block", "does the duration (key 10) fade it in: 2 s, 0 s", null, [[0, 5]],
  (c, g, newG) => { const now = newG(); block(c + MID, 8, now); area(c + MID - 3, g, Object.assign({ 262: "1", 283: "1", 10: "2" }, UP)); area(c + MID - 3, now, Object.assign({ 262: "1", 283: "1", 10: "0" }, UP)); });
station("two area moves on one block", "other effect ids add up, the same id replaces", null, [[0, 4]],
  (c, g, newG) => { const same = newG(), k = { 262: "1", 283: "1" }; block(c + MID, 8, same);
    area(c + FIRE, g, Object.assign({}, k, UP)); area(c + FIRE + 1, g, Object.assign({}, k, { 218: "-30" }));
    area(c + FIRE, same, Object.assign({}, k, UP)); area(c + FIRE + 1, same, Object.assign({}, k, { 218: "-30", 225: String(effect) })); });
station("area scale 2, x, two directions", "3008 with 233 / 235 = 2", null, [[0, 5]],
  (c, g) => area(c + FIRE, g, { 262: "1", 283: "1", 233: "2", 235: "2" }, 3008));
} else {
  const turn = (c, g, keys) => area(c, g, keys, 3007), X2 = { 262: "1", 283: "1" };
  station("turn 90, x, two directions", "which way 270 turns, and about what", null, [[0, 5]], (c, g) => turn(c + FIRE, g, Object.assign({ 270: "90" }, X2)));
  station("turn -270, round, in ease 1", "a big turn: the ratio times the angle, or the short way", null, [[0, 4], [4, 8]], (c, g) => turn(c + FIRE, g, { 270: "-270", 242: "1" }));
  station("turn 90, x, inbound", "276: turned far off, straight at the player", null, [[0, 5]], (c, g) => turn(c + FIRE, g, { 270: "90", 262: "1", 276: "1" }));
  station("turn and move, the same effect id", "does an effect id replace across kinds of trigger", null, [[0, 4]],
    (c, g) => { turn(c + FIRE, g, Object.assign({ 270: "90" }, X2)); area(c + FIRE + 1, g, Object.assign({}, X2, UP, { 225: String(effect) })); });
  station("turn, then turn again", "other effect ids add up, the same id replaces", null, [[0, 4]],
    (c, g, newG) => { const same = newG(); block(c + MID, 8, same); turn(c + FIRE, g, Object.assign({ 270: "90" }, X2)); turn(c + FIRE + 1, g, Object.assign({ 270: "45" }, X2));
      turn(c + FIRE, same, Object.assign({ 270: "90" }, X2)); turn(c + FIRE + 1, same, Object.assign({ 270: "45" }, X2, { 225: String(effect) })); });
  station("turn on a moved block", "with a move of its own", null, [[0, 4]], (c, g) => { turn(c + FIRE, g, Object.assign({ 270: "90" }, X2)); move(c + 4, g, 0, 60, 1.5); });
  station("turn on a turning block", "added to a rotate trigger's own turn", null, [[0, 4]],
    (c, g) => { turn(c + FIRE, g, Object.assign({ 270: "90" }, X2)); trigger(1346, c + 4, { 51: String(g), 68: "90", 10: "1.5" }); });
}

function spec() {
  const roof = []; for (let c = stations[0].from; c < col; c++) roof.push(["block", c, 14]);   // so the markers are not near the sky's end
  return { name: NAME, desc: "Area move lab: every way an area trigger places a block. Made by evgiz0r",
    objects: objs.concat(roof), speed: "1x", endCol: col + 10, structures: false, signature: false, objopt: false };
}

function make() {
  const log = console.log; console.log = () => {}; let B; try { B = build(spec(), "arealab", {}); } finally { console.log = log; }
  const r = GD.run(GD.makeWorld(B.level.objects, B.level.header), []);
  const tickAt = x => { const k = r.path.findIndex(s => GD.progressX(s) >= x); return k < 0 ? r.path.length - 1 : k; };
  const ticks = [];
  for (const S of stations) {
    const t = tickAt((S.from + MID) * 30 + 15);
    S.ticks = [t - 120, t, t + 120]; S.span = [tickAt(S.from * 30), tickAt(S.to * 30)];
    for (let k = t - 12; k <= t + 12; k++) ticks.push(k);   // every tick as the player passes: which tick's player GD measures from
  }
  return { B, r, watch: { groups: stations.flatMap(S => S.groups), every: 4, ticks, shots: [], half: true } };
}

if (require.main === module) {
  const { B, r, watch } = make();
  const out = process.argv.indexOf("--out"), OUT = path.join(__dirname, "..", out > 0 ? process.argv[out + 1] : `levels/lab/gdlm_area_${TURN ? "turn_" : ""}lab.gdlvl`);
  for (const S of stations) console.log(`${String(S.n).padStart(2)} ${S.name.padEnd(42)} blocks ${S.from}-${S.to}  groups ${S.groups.join(",")}  ${S.note}`);
  console.log(r.done ? `the zero-press run clears (${((r.path.length - 1) / 240).toFixed(1)} s)` : `the zero-press run DIES at block ${(GD.progressX(r.end) / 30).toFixed(1)} (${r.why || ""})`);
  if (!r.done || process.argv.includes("--check")) process.exit(r.done ? 0 : 1);
  writeGdlvl(OUT, B.rec, B.level);
  fs.writeFileSync(OUT.replace(/\.gdlvl$/, ".probe.json"), JSON.stringify({ level: NAME, from: "tools/arealab.js", stations, events: [], watch }));
  const sols = require("./solutions.js"); sols.put(readGdlvl(OUT).levelStr, { ok: true, events: [], kind: "planned", plan: sols.planCommit(), name: NAME });
  console.log("wrote", path.relative(process.cwd(), OUT), "+ .probe.json + its saved route (no presses)");
}
module.exports = { make, stations };
