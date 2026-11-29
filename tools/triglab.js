// node tools/triglab.js [--check] [--out levels/lab/gdlm_82_trigger_lab.gdlvl]
//   -> GDLM 82 trigger coverage lab (LABS.md; Evgeni 2026-11-29: close the gaps between the sim and the game so any
//   trigger or effect can be used safely). One station per trigger / effect, each moving a few marker blocks well above
//   the player's lane; the cube runs flat with NO press, so a different answer in the game never ends the run.
//   Played with the probe mod's "watch" (v0.8.0): every marker group's objects logged each frame (position, rotation,
//   scale, opacity, on / off, camera zoom / angle / offset, time warp) and a screenshot at three moments per station.
//   Then `node tools/fxvs.js levels/lab/gdlm_82_trigger_lab.probe.json` lays the game over the sim tick by tick.
//   Stations (keys from EFFECTS.md "Trigger keys" and PHYSICS.md "Triggers"; ASSUMED ones say so in their note):
//     move (linear, 5 easings, sideways), lock to player x, move to target, rotate (about a centre / own centre),
//     follow, toggle off / on, spawn with delay, pause / resume (580 assumed), scale 2067, alpha 1007,
//     camera zoom 1913 / rotate 2015 / offset 1916 (the sim's vfx only), time warp 1935 with a move inside it,
//     random 1912 (51 / 71 / 10 = groups A / B / chance %; a seeded branch in the sim), colour 899 + pulse 1006 (pictures).
//   Writes the level, <level>.probe.json ({level, stations, events: [], watch: {groups, every, shots}}) and its route
//   (no presses). In GD (Evgeni's go first, LABS.md):
//     node tools/probe.js play file:levels/lab/gdlm_82_trigger_lab.gdlvl --launch --events levels/lab/gdlm_82_trigger_lab.probe.json
//   --check: build in memory, print the stations and whether the zero-press run clears.
const fs = require("fs"), path = require("path");
const { GD, writeGdlvl, readGdlvl } = require("./io.js"), { build } = require("./make.js");
const arg = (k, d) => { const i = process.argv.indexOf("--" + k); return i >= 0 ? process.argv[i + 1] : d; };
const OUT = path.join(__dirname, "..", arg("out", "levels/lab/gdlm_82_trigger_lab.gdlvl"));
const NAME = "GDLM 82 trigger lab";
const b64 = s => Buffer.from(s).toString("base64");
const quiet = f => { const log = console.log; console.log = () => {}; try { return f(); } finally { console.log = log; } };
const r3 = v => String(Math.round(v * 1000) / 1000);
const W = 26, FIRE = 3;   // station width (blocks); its triggers sit FIRE blocks in

let G = 100;              // marker groups 101+ (effects.js owns 2001-3999, the signature 960+)
const newG = () => ++G;
const objs = [], stations = [];
const T = (id, c, props, extra) => objs.push([id, c, 9, Object.assign({ props: Object.assign({ 36: "1" }, props) }, extra || {})]);
const block = (c, row, g, extra) => objs.push([1, c, row, Object.assign({ group: g }, extra || {})]);
const label = (c, text) => objs.push([914, c, 8.3, { props: { 31: b64(text), 32: "0.45" } }]);
const move = (c, g, dx, dy, secs, ease = 0, more) => T(901, c, Object.assign({ 51: String(g), 28: r3(dx), 29: r3(dy), 10: r3(secs), 30: String(ease), 85: "2" }, more || {}));

let col = 22;             // GD's "Attempt N" text covers the first ~12 blocks
function station(name, note, buildIt, o = {}) {
  const n = stations.length + 1, from = col, groups = [];
  const g = () => { const q = newG(); groups.push(q); return q; };
  label(from + 1, `${n} ${name}`);
  buildIt(from, g);
  stations.push({ n, name, note, from, to: from + (o.width || W), fire: from + FIRE, groups, sim: o.sim || "phys+vfx", secs: o.secs || 1.2 });
  col += o.width || W;
}

// ---- moves
station("move up 2 blocks, 1 s, linear", "move 901 dy 60 in 1 s, easing 0: the sim's physics and vfx both move it", (c, g) => {
  const a = g(); block(c + 10, 4, a); block(c + 11, 4, a); move(c + FIRE, a, 0, 60, 1);
});
station("move easings: in-out, elastic out, bounce out, expo out, back in-out", "five blocks, each up 2 blocks in 1 s with easing 1 / 6 / 9 / 12 / 16", (c, g) => {
  [1, 6, 9, 12, 16].forEach((e, k) => { const a = g(); block(c + 8 + 2 * k, 3, a); move(c + FIRE, a, 0, 60, 1, e); });
});
station("move sideways 3 blocks, 1 s, ease out", "move dx 90 in 1 s, easing 3", (c, g) => { const a = g(); block(c + 9, 5, a); move(c + FIRE, a, 90, 0, 1, 3); });
station("lock to player x, 1 s", "move 901 with 58 (lock x), 143 = 1: rides with the player for 1 s, then stays", (c, g) => {
  const a = g(); block(c + 9, 5, a); move(c + FIRE, a, 0, 0, 1, 0, { 58: "1", 143: "1" });
});
station("move to target", "move 901 + 100 (target mode), 71 = the target group, 395 = the centre group: the block goes to the marker's place in 1 s", (c, g) => {
  const a = g(), t = g(); block(c + 9, 3, a); objs.push([1, c + 13, 6, { group: t, props: { 21: "1004" } }]);
  move(c + FIRE, a, 0, 0, 1, 0, { 100: "1", 71: String(t), 395: String(a) });
});
// ---- rotate, follow
station("rotate 180 about a centre, 1 s", "rotate 1346: 68 = 180, 71 = the centre block's group; the pair turns about it", (c, g) => {
  const a = g(), ctr = g(); block(c + 10, 5, a); block(c + 12, 5, a); block(c + 11, 5, ctr);
  T(1346, c + FIRE, { 51: String(a), 71: String(ctr), 68: "180", 69: "0", 10: "1", 30: "0", 85: "2" });
});
station("rotate 90 on its own centre, 1 s", "rotate 1346 with no centre group: each object turns 90 about itself", (c, g) => {
  const a = g(); block(c + 10, 5, a); objs.push([8, c + 12, 5, { group: a }]);
  T(1346, c + FIRE, { 51: String(a), 68: "90", 69: "0", 10: "1", 30: "0", 85: "2" });
});
station("follow", "a leader moves up 2 blocks in 1 s; follow 1347 (71 = the leader, 72 / 73 = 1, 10 = 1.5 s) makes the follower copy it (72 / 73 ASSUMED)", (c, g) => {
  const lead = g(), fol = g(); block(c + 9, 3, lead); block(c + 12, 3, fol);
  move(c + FIRE, lead, 0, 60, 1); T(1347, c + FIRE, { 51: String(fol), 71: String(lead), 72: "1", 73: "1", 10: "1.5" });
});
// ---- toggle, spawn, pause
station("toggle off, then on", "toggle 1049 56 = 0 at the start, 56 = 1 nine blocks on: the block goes and comes back", (c, g) => {
  const a = g(); block(c + 12, 4, a); block(c + 13, 4, a);
  T(1049, c + FIRE, { 51: String(a), 56: "0" }); T(1049, c + FIRE + 9, { 51: String(a), 56: "1" });
});
station("spawn, 0.5 s delay", "spawn 1268 (63 = 0.5) calls a spawn-triggered (62) move: the block rises 0.5 s after the player passes", (c, g) => {
  const a = g(), tg = g(); block(c + 10, 3, a);
  T(1268, c + FIRE, { 51: String(tg), 63: "0.5" });
  objs.push([901, c + FIRE + 1, 10, { props: { 36: "1", 57: String(tg), 62: "1", 51: String(a), 28: "0", 29: "60", 10: "1", 30: "0", 85: "2" } }]);
});
station("pause, then resume", "a 1.5 s move up 3 blocks; 1616 with 580 = 1 (pause, ASSUMED key) 4 blocks on, 580 = 2 (resume) 10 blocks on", (c, g) => {
  const a = g(), mg = g(); block(c + 12, 3, a);
  objs.push([901, c + FIRE, 9, { props: { 36: "1", 57: String(mg), 51: String(a), 28: "0", 29: "90", 10: "1.5", 30: "0", 85: "2" } }]);
  T(1616, c + FIRE + 4, { 51: String(mg), 580: "1" }); T(1616, c + FIRE + 10, { 51: String(mg), 580: "2" });
}, { secs: 2.4 });
// ---- not in the sim, or looks only
station("scale x2, 1 s", "scale 2067: 150 / 151 = 2 in 1 s about the centre group 71 (in the sim since GDLM 82's first run: linear factor, offsets from the centre grow with it)", (c, g) => {
  const a = g(), ctr = g(); block(c + 10, 5, a); block(c + 12, 5, a); block(c + 11, 5, ctr);
  T(2067, c + FIRE, { 51: String(a), 71: String(ctr), 150: "2", 151: "2", 10: "1", 30: "0", 85: "2" });
});
station("alpha to 20 %, 1 s", "alpha 1007: 35 = 0.2 in 1 s (vfx only; hitboxes stay)", (c, g) => {
  const a = g(); block(c + 10, 4, a); block(c + 11, 4, a); T(1007, c + FIRE, { 51: String(a), 35: "0.2", 10: "1" });
}, { sim: "vfx" });
station("camera zoom 1.5, then back", "zoom 1913: 371 = 1.5 in 1 s, then 1 again 12 blocks on (vfx camera; our shots and the game's side by side)", (c, g) => {
  const a = g(); block(c + 10, 4, a); T(1913, c + FIRE, { 371: "1.5", 10: "1", 30: "0", 85: "2" }); T(1913, c + FIRE + 12, { 371: "1", 10: "0.5", 30: "0", 85: "2" });
}, { sim: "vfx", secs: 2.2 });
station("camera rotate 30, then back", "camera rotate 2015: 68 = 30 in 1 s, then 0 (the viewer does not turn the camera yet)", (c, g) => {
  const a = g(); block(c + 10, 4, a); T(2015, c + FIRE, { 68: "30", 10: "1", 30: "0", 85: "2" }); T(2015, c + FIRE + 12, { 68: "0", 10: "0.5", 30: "0", 85: "2" });
}, { sim: "vfx", secs: 2.2 });
station("camera offset up 2 blocks, then back", "camera offset 1916: 29 = 60 in 1 s, then 0", (c, g) => {
  const a = g(); block(c + 10, 4, a); T(1916, c + FIRE, { 28: "0", 29: "60", 10: "1", 30: "0", 85: "2" }); T(1916, c + FIRE + 12, { 28: "0", 29: "0", 10: "0.5", 30: "0", 85: "2" });
}, { sim: "vfx", secs: 2.2 });
station("time warp 0.5 with a move inside", "time warp 1935 (120 = 0.5) then a 1 s move up 2 blocks; warp back to 1 at +14. In the sim the warp slows the player; does it slow the move too?", (c, g) => {
  const a = g(); block(c + 10, 3, a);
  T(1935, c + FIRE - 1, { 120: "0.5" }); move(c + FIRE, a, 0, 60, 1); T(1935, c + FIRE + 14, { 120: "1" });
}, { secs: 2.4 });
station("random 50 / 50, six times", "random 1912 (51 = group A, 71 = group B, 10 = 50 %: keys confirmed) spawns A (up) or B (down) for six markers; the sim takes a branch by its seed, fxvs.js finds the seed whose branches are the game's", (c, g) => {
  for (let k = 0; k < 6; k++) {
    const m = g(), A = newG(), B = newG(); block(c + 8 + 2 * k, 4, m);
    objs.push([901, c + FIRE + 1, 10, { props: { 36: "1", 57: String(A), 62: "1", 51: String(m), 28: "0", 29: "30", 10: "0.3", 30: "0", 85: "2" } }]);
    objs.push([901, c + FIRE + 1.5, 10, { props: { 36: "1", 57: String(B), 62: "1", 51: String(m), 28: "0", 29: "-30", 10: "0.3", 30: "0", 85: "2" } }]);
    T(1912, c + FIRE + k * 0.25, { 51: String(A), 71: String(B), 10: "50" });
  }
});
station("colour to red + pulse", "colour 899 on channel 850 to red in 1 s (the markers use it), then a group pulse 1006 to white; pictures only", (c, g) => {
  const a = g(), b = g(); objs.push([1, c + 10, 4, { group: a, props: { 21: "850" } }], [1, c + 12, 4, { group: b }]);
  T(899, c + FIRE, { 23: "850", 7: "255", 8: "40", 9: "40", 10: "1", 35: "1" });
  T(1006, c + FIRE + 4, { 51: String(b), 52: "1", 7: "255", 8: "255", 9: "255", 45: "0.2", 46: "0.3", 47: "0.4" });
}, { sim: "vfx" });

function spec() {
  const floor = [];
  for (const S of stations) for (let k = S.from; k < S.to; k++) floor.push(["block", k, 11]);   // a roof well over the markers
  return { name: NAME, desc: "Trigger coverage lab: every trigger and effect against the sim. Made by humans, with Claude",
    objects: objs.concat(floor), speed: "1x", endCol: col + 10, structures: false, signature: false };
}

// three screenshots per station: as the effect starts, half way, at its end (ticks of the zero-press run)
function plan(r) {
  const tickAt = x => { const k = r.path.findIndex(s => GD.progressX(s) >= x); return k < 0 ? r.path.length - 1 : k; };
  const shots = [];
  for (const S of stations) {
    const t0 = tickAt(S.fire * 30 + 15);
    S.ticks = [t0, t0 + Math.round(S.secs * 120), t0 + Math.round(S.secs * 240)];
    S.span = [tickAt(S.from * 30), tickAt(S.to * 30)];
    shots.push(...S.ticks);
  }
  return { groups: stations.flatMap(S => S.groups), every: 4, shots, half: true };
}

function make() {
  const B = quiet(() => build(spec(), "triglab", {})), w = GD.makeWorld(B.level.objects, B.level.header), r = GD.run(w, []);
  return { B, r, watch: plan(r) };
}

if (require.main === module) {
  // not a solve: one build and one zero-press run (measured: see LABS.md), so no heavy slot
  const t0 = Date.now(), { B, r, watch } = make();
  console.log(`built and ran in ${((Date.now() - t0) / 1000).toFixed(1)} s, ${Math.round(process.memoryUsage().rss / 1e6)} MB`);
  for (const S of stations) console.log(`${String(S.n).padStart(2)} ${S.name.padEnd(62)} blocks ${S.from}-${S.to}  groups ${S.groups.join(",")}  sim ${S.sim}`);
  console.log(r.done ? `the zero-press run clears (${((r.path.length - 1) / 240).toFixed(1)} s, ${watch.shots.length} shots, ${watch.groups.length} groups)` : `the zero-press run DIES at block ${(GD.progressX(r.end) / 30).toFixed(1)} (${r.why || ""})`);
  if (process.argv.includes("--check")) process.exit(r.done ? 0 : 1);
  if (!r.done) process.exit(1);
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  writeGdlvl(OUT, B.rec, B.level);
  fs.writeFileSync(OUT.replace(/\.gdlvl$/, ".probe.json"), JSON.stringify({ level: NAME, from: "tools/triglab.js", stations, events: [], watch }, null, 1));
  const sols = require("./solutions.js"), lv = readGdlvl(OUT); sols.put(lv.levelStr, { ok: true, events: [], kind: "planned", plan: sols.planCommit(), name: NAME });
  console.log("wrote", path.relative(process.cwd(), OUT), "+ .probe.json + its saved route (no presses)");
}
module.exports = { make, stations };
