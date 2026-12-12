// node tools/optlab.js [--check] [--out levels/lab/gdlm_options_lab.gdlvl]
//   -> the options + outline spike lab (LABS.md; 2026-12-12, the rated ladder: the options trigger 2899 comes before 8 of the
//   first 11 stuck stops, and GD 2.2's outline spikes 3034-3037 fell through to decoration). A flat cube run, one planned
//   press per marker; the sim models neither question, so it predicts every press jumps and the outline spikes kill.
//   Stations:
//     1  options 165 = 1 (the census: 277 uses, always 1 then -1 a few blocks on, often with 199) -> press -> 165 = -1 ->
//        press. GUESS: 165 = disable player 1's controls, so in GD the first press does NOTHING, the second jumps.
//     2  options 199 = 1 alone -> press -> 199 = -1. GUESS: 199 = player 2's controls, so player 1 still jumps.
//     3  options 165 = 1 and NO -1 for 4 blocks, held press across the -1: does a press held through the switch-back jump?
//     4  outline spike 3037 (gdh_spike_04, 10 units, sim box 2 x 4) on the ground in the lane: does it kill, and where?
//     5  (reached only if 4 does not kill) outline spike 3034 (30 units, sim box 6 x 12)
//   The probe log answers each: jump or not at each press (vy after the press tick), and the death x against the sim's.
//   Writes the level, <level>.probe.json ({level, stations, events}) and the planned route. In GD (Evgeni's go first):
//     node tools/probe.js play file:levels/lab/gdlm_options_lab.gdlvl --launch --events levels/lab/gdlm_options_lab.probe.json
//   --check: build in memory, print the stations and the sim's run.
const fs = require("fs"), path = require("path");
const { GD, writeGdlvl, readGdlvl } = require("./io.js"), { build } = require("./make.js");
const arg = (k, d) => { const i = process.argv.indexOf("--" + k); return i >= 0 ? process.argv[i + 1] : d; };
const OUT = path.join(__dirname, "..", arg("out", "levels/lab/gdlm_options_lab.gdlvl"));
const NAME = "GDLM options lab";
const b64 = s => Buffer.from(s).toString("base64");
const quiet = f => { const log = console.log; console.log = () => {}; try { return f(); } finally { console.log = log; } };

const objs = [], stations = [], presses = [];
const T = (id, c, props) => objs.push([id, c, 2, { props: Object.assign({ 36: "1" }, props) }]);
const label = (c, text) => objs.push([914, c, 6, { props: { 31: b64(text), 32: "0.45" } }]);
let col = 22;   // past GD's "Attempt N" text
function station(name, note, buildIt, width = 18) { const from = col, n = stations.length + 1; label(from + 1, `${n} ${name}`);
  const S = { n, name, note, from, to: from + width, presses: [] }; buildIt(from, S); stations.push(S); col += width; }
const press = (S, c, hold = 0.1) => { S.presses.push({ col: c, hold }); presses.push({ col: c, hold, station: S.n }); };

station("options 165 on, press, 165 off, press", "GUESS 165 = disable P1 controls: GD ignores the first press", (c, S) => {
  T(2899, c + 2, { 165: "1" }); press(S, c + 5); T(2899, c + 9, { 165: "-1" }); press(S, c + 13); });
station("options 199 on, press, 199 off", "GUESS 199 = P2 controls: player 1 still jumps", (c, S) => {
  T(2899, c + 2, { 199: "1" }); press(S, c + 5); T(2899, c + 9, { 199: "-1" }); press(S, c + 13); });
station("165 on, a press held across 165 off", "a press from 2 blocks before the switch-back to 2 blocks after: does it jump when controls come back?", (c, S) => {
  T(2899, c + 2, { 165: "1" }); press(S, c + 6, 4 * 30 / (311.58 / 240) / 240); T(2899, c + 8, { 165: "-1" }); });
station("outline spike 3037 (10 units) in the lane", "the sim: a hazard, box 2 x 4 (guessed): dies here", (c, S) => { objs.push([3037, c + 8, 0, { props: {} }]); });
station("outline spike 3034 (30 units) in the lane", "reached only if 3037 does not kill; the sim: box 6 x 12", (c, S) => { objs.push([3034, c + 8, 0, { props: {} }]); });

function spec() {
  return { name: NAME, desc: "Options + outline spike lab. Made by evgiz0r", objects: objs, speed: "1x", endCol: col + 10, structures: false, signature: false };
}
function make() {
  const B = quiet(() => build(spec(), "optlab", {})), w = GD.makeWorld(B.level.objects, B.level.header);
  const r0 = GD.run(w, []), tickAt = x => { const k = r0.path.findIndex(s => GD.progressX(s) >= x); return k < 0 ? null : k; };
  // the cube runs flat at 1x: a press tick from the zero-press run's x (the zero-press run dies at the spikes, after every press)
  const events = [];
  for (const p of presses) { const t = tickAt(p.col * 30); if (t == null) continue; events.push({ tick: t, type: "press" }, { tick: t + Math.max(4, Math.round(p.hold * 240)), type: "release" }); p.tick = t; }
  const r = GD.run(w, events);
  return { B, r, events };
}
if (require.main === module) {
  const { B, r, events } = make();
  for (const S of stations) console.log(`${S.n} ${S.name.padEnd(48)} blocks ${S.from}-${S.to}  presses ${S.presses.map(p => p.col).join(", ") || "-"}  ${S.note}`);
  const e = r.path[r.path.length - 1];
  console.log(`sim with the planned presses: ${e.dead ? "dies at block " + (GD.progressX(e) / 30).toFixed(2) + " (" + e.why + ")" : "clears"}, ${events.length / 2} presses`);
  if (process.argv.includes("--check")) process.exit(0);
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  writeGdlvl(OUT, B.rec, B.level);
  fs.writeFileSync(OUT.replace(/\.gdlvl$/, ".probe.json"), JSON.stringify({ level: NAME, from: "tools/optlab.js", stations, events,
    predict: { simDeathBlock: e.dead ? +(GD.progressX(e) / 30).toFixed(2) : null, simWhy: e.why || null } }, null, 1));
  console.log("wrote", path.relative(process.cwd(), OUT), "+ .probe.json");
}
module.exports = { make, stations };
