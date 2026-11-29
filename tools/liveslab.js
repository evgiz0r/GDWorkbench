// node tools/liveslab.js [--check] [--lives 3] [--out levels/gdlm_87_lives_lab.gdlvl]
//   -> GDLM 87 lives lab (LIVES.md, LABS.md): a classic level with 3 lives and one checkpoint, built by lib/lives.js, for
//   the probe mod to play hands-off over several attempts (no presses at all). The cube runs flat ground; a spike (group
//   KILL) kills it after the checkpoint until the first game over, which switches the spike off (item G == 1). Predicted:
//     attempt 1  from the start, lives 3, passes the checkpoint (C = 1), dies at the spike
//     attempt 2  lives 2, teleported to the checkpoint from the start lane, dies at the spike
//     attempt 3  lives 1, the same
//     attempt 4  game over: lives back to 3, C back to 0, from the start, the spike off -> clears; the end zeroes L, C, S
//   What it asks GD: do persistent items (3641) outlive a classic restart; do instant count (1811) / pickup (1817) act as
//   the sim reads their keys; does a toggled-off 2902 do nothing and a toggled-on one teleport; does a run that jumps
//   forward by teleport fire the x triggers it skipped; is the exit 2064 / checkpoint 2063 inert when run past; does the
//   counter label (1615) follow the player (move 58) and show L. Watch: the toggle groups per attempt + shots of the label.
//     node tools/probe.js play file:levels/gdlm_87_lives_lab.gdlvl --launch --attempts 5 --events levels/gdlm_87_lives_lab.probe.json
//   --check: build in memory and print the sim's session only.
const fs = require("fs"), path = require("path");
const { GD, writeGdlvl } = require("./io.js"), { build } = require("./make.js");
const LV = require("../lib/lives.js");
const arg = (k, d) => { const i = process.argv.indexOf("--" + k); return i >= 0 ? process.argv[i + 1] : d; };
const OUT = path.join(__dirname, "..", arg("out", "levels/gdlm_87_lives_lab.gdlvl"));
const NAME = "GDLM 87 lives lab", N = +arg("lives", 3), KILL = 9690;
const quiet = f => { const log = console.log; console.log = () => {}; try { return f(); } finally { console.log = log; } };

function make() {
  // the base level: flat ground to col 90 (a far block ends it); everything is placed after the lane (LV.LANE)
  const B = quiet(() => build({ name: NAME, desc: "Lives lab: 3 lives, one checkpoint. Play it hands-off.", objects: [["block", 90, 8]] }, "liveslab", {}));
  const L = B.level, dx = LV.LANE;
  for (const o of L.objects) o.x += dx;
  const endX = Math.max(...L.objects.map(o => o.x)) + 90;
  const CP = 40 * 30 + 15 + dx, SPIKE = 60 * 30 + 15 + dx;
  const sys = LV.build({ lives: N, checkpoints: [{ x: CP, floor: 0 }], endX });
  const lab = [
    { id: 8, x: SPIKE, y: 15, props: { 57: String(KILL) } },                       // the kill spike
    { id: 1811, x: 225, y: 300, props: { 80: String(LV.ITEMS.G), 77: "1", 51: String(KILL), 56: "0", 88: "0" } },  // G == 1 -> spike off
    { id: 914, x: CP, y: 75, props: { 31: Buffer.from("CHECKPOINT").toString("base64"), 32: "0.5" } },
  ];
  L.objects.push(...sys.objects.map(o => Object.assign({ rot: 0, flipX: false, flipY: false }, o)), ...lab.map(o => Object.assign({ rot: 0, flipX: false, flipY: false }, o)));
  return { B, L, sys, CP, SPIKE, endX };
}

const M = make(), S = LV.session(GD, M.L.objects, M.L.header, { attempts: 5 });
const lives = s => s.items[LV.ITEMS.L] || 0;
for (const a of S) console.log(`attempt ${a.k}: in L ${a.items0[LV.ITEMS.L] || 0} C ${a.items0[LV.ITEMS.C] || 0} S ${a.items0[LV.ITEMS.S] || 0} G ${a.items0[LV.ITEMS.G] || 0}`
  + ` -> starts x ${a.startX}${a.startTick ? " (teleport tick " + a.startTick + ")" : ""}, ${a.done ? "CLEARS" : "dies x " + a.deathX + " (" + a.why + ")"}; out L ${lives(a)} C ${a.items[LV.ITEMS.C] || 0} G ${a.items[LV.ITEMS.G] || 0}`);
const want = [[0, false], [M.CP, false], [M.CP, false], [0, true], [0, true]];
const ok = S.every((a, i) => (want[i][0] ? Math.abs(a.startX - want[i][0]) < 2 : a.startX === 0) && a.done === want[i][1]);
console.log(ok ? "sim session as planned" : "!! sim session NOT as planned");
if (process.argv.includes("--check")) process.exit(ok ? 0 : 1);
const G = M.sys.groups;
const watch = { groups: [G.init, G.dec, G.over, G.tp(1), G.reset(1), G.cp(1), G.label, KILL], every: 0, ticks: [20, 60, 300, 700], shots: [240, 700], half: true };
writeGdlvl(OUT, M.B.rec, M.L);
fs.writeFileSync(OUT.replace(/\.gdlvl$/, ".probe.json"), JSON.stringify({ level: NAME, from: "tools/liveslab.js", attempts: 5, events: [],
  stations: S.map(a => ({ n: a.k, label: `attempt ${a.k}`, sim: { startX: a.startX, startTick: a.startTick, done: a.done, deathX: a.deathX, itemsIn: a.items0, itemsOut: a.items } })),
  items: LV.ITEMS, groups: { init: G.init, dec: G.dec, over: G.over, tp1: G.tp(1), reset1: G.reset(1), cp1: G.cp(1), label: G.label, kill: KILL }, watch }, null, 1));
console.log("wrote", path.relative(process.cwd(), OUT), "+ .probe.json");
