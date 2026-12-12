// node tools/advlab.js [--check] [--out levels/lab/gdlm_follow_keyframe_lab.gdlvl]
//   -> the advanced follow + keyframe lab (LABS.md; 2026-12-12, the rated ladder: advanced follow 3016 comes before 5 of the
//   first 11 stuck stops, keyframes 3032 / 3033 before 2 -- 286 keyframes in abyssal shrine and Dreams). Neither is in the
//   sim. Hands-off cube on a flat floor (nothing can kill it), marker blocks well above the lane, the probe mod's "watch" logs
//   every marker group's objects each 4 ticks plus shots, as tools/triglab.js does. Keys are copied from the rated levels'
//   own triggers (the census, 2026-12-12), their meaning GUESSED:
//     1  advanced follow 3016 {51: marker, 138: 1} (49 of 55 uses carry 138 = 1: "follow player 1"?): the marker 4 blocks
//        above the lane -- does it chase the player, how fast, does it keep its height?
//     2  advanced follow as Dreams uses it {51, 71: a target group, 11: touch}: follows a moving leader group instead
//     3  keyframe animation 3033 {51: marker, 76: keyframe group, 520-523 / 545 / 546 = 1 (every use)} over three keyframe
//        objects 3032 (group K; 10 = 1 s each, 85 = 2 easing rate, 374 = 0 / 1 / 2 its order, 378 = 1, 524 = 1, as Dreams'):
//        does the marker walk the three points, 1 s apart, in that order?
//   Then `node tools/fxvs.js levels/lab/gdlm_follow_keyframe_lab.probe.json` (the game against the sim; the sim leaves the
//   markers still, so every row will differ -- the rows are the answer). In GD (Evgeni's go first):
//     node tools/probe.js play file:levels/lab/gdlm_follow_keyframe_lab.gdlvl --launch --events levels/lab/gdlm_follow_keyframe_lab.probe.json
const fs = require("fs"), path = require("path");
const { GD, writeGdlvl } = require("./io.js"), { build } = require("./make.js");
const arg = (k, d) => { const i = process.argv.indexOf("--" + k); return i >= 0 ? process.argv[i + 1] : d; };
const OUT = path.join(__dirname, "..", arg("out", "levels/lab/gdlm_follow_keyframe_lab.gdlvl"));
const NAME = "GDLM follow keyframe lab";
const b64 = s => Buffer.from(s).toString("base64");
const quiet = f => { const log = console.log; console.log = () => {}; try { return f(); } finally { console.log = log; } };
const W = 30, FIRE = 3;
let G = 100; const newG = () => ++G;
const objs = [], stations = [];
const T = (id, c, row, props) => objs.push([id, c, row, { props: Object.assign({ 36: "1" }, props) }]);
// markers are deco squares (211), not blocks: run 1 in GD (2026-12-12) died at the first follow trigger, the solid marker
// brought onto the cube (death object -1, a crush)
const block = (c, row, g) => objs.push([211, c, row, { group: g }]);
const label = (c, text) => objs.push([914, c, 9.3, { props: { 31: b64(text), 32: "0.45" } }]);
let col = 22;
function station(name, note, buildIt) {
  const n = stations.length + 1, from = col, groups = [], g = () => { const q = newG(); groups.push(q); return q; };
  label(from + 1, `${n} ${name}`); buildIt(from, g);
  stations.push({ n, name, note, from, to: from + W, fire: from + FIRE, groups, sim: "none (not modelled)", secs: 3 }); col += W;
}
station("advanced follow player 1", "3016 51 = marker, 138 = 1 (census: 49 of 55)", (c, g) => {
  const a = g(); block(c + 10, 4, a); T(3016, c + FIRE, 9, { 51: String(a), 138: "1" });
});
station("advanced follow a moving leader", "3016 51 = follower, 71 = leader (Dreams' form); the leader moves up 2 blocks in 1 s", (c, g) => {
  const lead = g(), fol = g(); block(c + 8, 3, lead); block(c + 14, 5, fol);
  T(901, c + FIRE, 9, { 51: String(lead), 28: "0", 29: "60", 10: "1", 30: "0", 85: "2" }); T(3016, c + FIRE, 10, { 51: String(fol), 71: String(lead) });
});
station("keyframe animation over 3 points", "3033 51 = marker, 76 = K; keyframes 3032 in K at (c+12,4) (c+16,6) (c+20,4), 1 s each", (c, g) => {
  const m = g(), K = g(); block(c + 10, 4, m);
  [[12, 4], [16, 6], [20, 4]].forEach(([dx, row], k) => objs.push([3032, c + dx, row, { group: K, props: { 36: "1", 10: "1", 85: "2", 374: String(k), 378: "1", 524: "1" } }]));
  T(3033, c + FIRE, 9, { 51: String(m), 76: String(K), 520: "1", 521: "1", 522: "1", 523: "1", 545: "1", 546: "1" });
});
function spec() {
  const roof = []; for (const S of stations) for (let k = S.from; k < S.to; k++) roof.push(["block", k, 12]);
  return { name: NAME, desc: "Advanced follow + keyframe lab. Made by evgiz0r", objects: objs.concat(roof), speed: "1x", endCol: col + 10, structures: false, signature: false };
}
function make() {
  const B = quiet(() => build(spec(), "advlab", {})), w = GD.makeWorld(B.level.objects, B.level.header), r = GD.run(w, []);
  const tickAt = x => { const k = r.path.findIndex(s => GD.progressX(s) >= x); return k < 0 ? r.path.length - 1 : k; };
  const shots = [];
  for (const S of stations) { const t0 = tickAt(S.fire * 30 + 15); S.ticks = [t0, t0 + 240, t0 + 480, t0 + 720]; shots.push(...S.ticks); }
  return { B, r, watch: { groups: stations.flatMap(S => S.groups), every: 4, shots, half: true } };
}
if (require.main === module) {
  const { B, r, watch } = make();
  for (const S of stations) console.log(`${S.n} ${S.name.padEnd(36)} blocks ${S.from}-${S.to} groups ${S.groups.join(",")}  ${S.note}`);
  console.log(r.done ? `the zero-press run clears (${((r.path.length - 1) / 240).toFixed(1)} s, ${watch.shots.length} shots)` : `the zero-press run DIES at block ${(GD.progressX(r.end) / 30).toFixed(1)}`);
  if (process.argv.includes("--check") || !r.done) process.exit(r.done ? 0 : 1);
  fs.mkdirSync(path.dirname(OUT), { recursive: true }); writeGdlvl(OUT, B.rec, B.level);
  fs.writeFileSync(OUT.replace(/\.gdlvl$/, ".probe.json"), JSON.stringify({ level: NAME, from: "tools/advlab.js", stations, events: [], watch }, null, 1));
  console.log("wrote", path.relative(process.cwd(), OUT), "+ .probe.json");
}
module.exports = { make, stations };
