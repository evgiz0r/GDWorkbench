// node tools/optlab2.js [--check]  -> GDLM options lab 2 (LABS.md; PHYSICS.md "Dash and the options trigger")
//   The first options lab (tools/optlab.js) showed a lone 2899 key 165 = 1 takes player 1's button. But Dash's ten 2899s set
//   165 WITH 199 (and most with 170 = 9..14), and the game's Dash run jumped inside their 165 = 1 .. -1 stretch. So which of
//   199 / 170 changes it? A flat cube run, no hazards; each station turns the button off, presses, turns it back on, presses:
//     1  165 alone (the control: the first press should do nothing)
//     2  165 + 199
//     3  165 + 170 (9 on, 10 off)
//     4  165 + 199 + 170, exactly as Dash's first pair (on: 165 1, 199 1, 170 9; off: 165 -1, 199 -1, 170 10)
//     5  Dash's other shape: on 165 1, 199 1 (no 170); off 165 -1, 199 -1, 170 12
//   The probe log answers each: did the station's first press jump (vy after the press tick)? `--vs [log]` prints it.
//   The sim (today's rule: a 2899 with 199 is skipped) predicts: 1 and 3 ignore the first press, 2 / 4 / 5 jump.
//   In GD: node tools/probe.js play file:levels/lab/gdlm_options_lab2.gdlvl --events levels/lab/gdlm_options_lab2.probe.json
const fs = require("fs"), path = require("path");
const { GD, writeGdlvl } = require("./io.js"), { build } = require("./make.js");
const OUT = path.join(__dirname, "..", "levels/lab/gdlm_options_lab2.gdlvl"), NAME = "GDLM options lab 2";
const b64 = s => Buffer.from(s).toString("base64");
const quiet = f => { const log = console.log; console.log = () => {}; try { return f(); } finally { console.log = log; } };
const objs = [], stations = [], presses = [];
const T = (id, c, props) => objs.push([id, c, 2, { props: Object.assign({ 36: "1" }, props) }]);
const label = (c, text) => objs.push([914, c, 6, { props: { 31: b64(text), 32: "0.45" } }]);
let col = 22;
function station(name, on, off) { const from = col, n = stations.length + 1; label(from + 1, `${n} ${name}`);
  const S = { n, name, on, off, from, presses: [] };
  T(2899, from + 2, on); S.presses.push(from + 5); T(2899, from + 9, off); S.presses.push(from + 13);
  for (const c of S.presses) presses.push({ col: c, station: n });
  stations.push(S); col += 18; }
station("165 alone", { 165: "1" }, { 165: "-1" });
station("165 + 199", { 165: "1", 199: "1" }, { 165: "-1", 199: "-1" });
station("165 + 170", { 165: "1", 170: "9" }, { 165: "-1", 170: "10" });
station("165 + 199 + 170 (Dash)", { 165: "1", 199: "1", 170: "9" }, { 165: "-1", 199: "-1", 170: "10" });
station("Dash's other pair", { 165: "1", 199: "1" }, { 165: "-1", 199: "-1", 170: "12" });
function make() {
  const B = quiet(() => build({ name: NAME, desc: "Options lab 2. Made by evgiz0r", objects: objs, speed: "1x", endCol: col + 10, structures: false, signature: false }, "optlab2", {}));
  const w = GD.makeWorld(B.level.objects, B.level.header), r0 = GD.run(w, []);
  const tickAt = x => r0.path.findIndex(s => GD.progressX(s) >= x);
  const events = [];
  for (const p of presses) { const t = tickAt(p.col * 30); p.tick = t; events.push({ tick: t, type: "press" }, { tick: t + 24, type: "release" }); }
  const P = GD.run(w, events).path;
  for (const S of stations) S.sim = S.presses.map(c => { const t = presses.find(p => p.col === c).tick; return P[t + 2] && P[t + 2].vy > 1 ? "jumps" : "nothing"; });
  return { B, events };
}
function vs(logFile) {
  const p = JSON.parse(fs.readFileSync(OUT.replace(/\.gdlvl$/, ".probe.json"), "utf8"));
  if (!logFile) { const d = path.join(process.env.LOCALAPPDATA || "", "GeometryDash/geode/mods/gdlm.probe/attempts");
    logFile = fs.readdirSync(d).filter(f => /options_lab_2/.test(f)).map(f => path.join(d, f)).sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs)[0]; }
  const T = new Map(); for (const l of fs.readFileSync(logFile, "utf8").split("\n")) { try { const j = JSON.parse(l); if (j.t === "tick" && j.p) T.set(j.n, j.p); } catch (e) { } }
  console.log(`${NAME} vs ${path.basename(logFile)}`);
  const ticks = p.events.filter(e => e.type === "press").map(e => e.tick);
  let k = 0;
  for (const S of p.stations) { const game = S.presses.map(() => { const t = ticks[k++]; const q = [1, 2, 3, 4].map(d => T.get(t + d)).filter(Boolean); return q.some(x => x[2] > 1) ? "jumps" : "nothing"; });
    console.log(`  ${S.n} ${S.name.padEnd(26)} game: ${game.join(" / ")}   sim: ${S.sim.join(" / ")}   ${game.join() === S.sim.join() ? "SAME" : "DIFF"}`); }
}
if (require.main === module) {
  if (process.argv[2] === "--vs") { vs(process.argv[3]); return; }
  const { B, events } = make();
  for (const S of stations) console.log(`${S.n} ${S.name.padEnd(26)} first press: sim ${S.sim[0]}, second: ${S.sim[1]}`);
  if (process.argv.includes("--check")) process.exit(0);
  writeGdlvl(OUT, B.rec, B.level);
  fs.writeFileSync(OUT.replace(/\.gdlvl$/, ".probe.json"), JSON.stringify({ level: NAME, from: "tools/optlab2.js", stations, events }, null, 1));
  console.log("wrote", path.relative(process.cwd(), OUT), "+ .probe.json");
}
module.exports = { make, vs };
