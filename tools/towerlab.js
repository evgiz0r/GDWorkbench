// node tools/towerlab.js [--check] [--seed 5] [--floors 5]   (also: node tools/towergen.js lab)
// -> levels/lab/gdlm_84_tower_lab.gdlvl + .probe.json: GDLM 84 tower lab, for the probe mod to play hands-off from its file
// (LABS.md). One generated tower climb (tools/towergen.js: back and forth, one floor higher each turn, red-pad and pad+orb
// climbs, low ceilings) with the static camera rising a floor per climb. Questions for the game:
//   1. the reverse: does each rotate-gameplay turn (2900, 167 = 3 / 4, channels 40+) land the cube on the next floor where
//      the sim does (stations: one per floor, the landing tick and world x / y) -- the sim's 2900 is gdsolver's model,
//      checked in GD only on Dash's turns (PHYSICS.md "Rotated gameplay")
//   2. channel 0 after the last turn: a move trigger past the exit (group 9991, a marker square) must fire
//   3. the static camera: one 1914 per climb (key 71 = centre groups 9970+k, one a floor): does the view hold the room
//      still and rise a floor at a time (screenshots at each landing: watch shots). Run 1 (one centre object moved up
//      150 a climb, group 9990) cleared Q1 / Q2 but the view stayed on the bottom room: GD reads the target once.
// --check: the sim's numbers per station only (no file written).
"use strict";
const fs = require("fs"), path = require("path");
const { GD, writeGdlvl } = require("./io.js");
const T = require("./towergen.js");
const NAME = "GDLM 84 tower lab", OUT = path.join(__dirname, "..", "levels", "lab", "gdlm_84_tower_lab.gdlvl"), HOLD = 18;

function make(o = {}) {
  const z = T.gen({ floors: o.floors ?? 5, cols: o.cols ?? 22, seed: o.seed ?? 5, tier: o.tier ?? "hard", climb: "mix" });
  if (!z.ok) throw new Error("tower: " + z.why);
  const L = T.level(z, { camera: "static" });
  // question 2: a marker past the exit moved up by a channel-0 trigger 3 columns after the room
  L.objects.push({ id: 211, x: L.end - 60, y: (z.floors - 1) * z.pitch * 30 + 90, rot: 0, flipX: false, flipY: false, props: { "57": "9991" } });
  L.objects.push({ id: 901, x: L.x0 + (z.cols + 3) * 30, y: (z.floors - 1) * z.pitch * 30 + 60, rot: 0, flipX: false, flipY: false, props: { "51": "9991", "28": "0", "29": "60", "10": "0.5", "30": "1", "85": "2" } });
  const events = L.ticks.flatMap(t => [{ tick: t, type: "press" }, { tick: t + HOLD, type: "release" }]);
  const w = GD.makeWorld(L.objects, L.header), r = GD.run(w, events);
  // stations: each floor's landing (world x, y in level units; tick) and each turn
  const stations = []; let last = -1;
  r.path.forEach(s => { if (!s.grounded) return; const [X, Y] = GD.worldXY(s), k = Math.round((Y - 15) / (z.pitch * 30));
    if (k !== last && Math.abs(Y - 15 - k * z.pitch * 30) < 1) { stations.push({ n: stations.length + 1, label: "lands on floor " + k, at: s.tick, sim: { X: +X.toFixed(2), Y: +Y.toFixed(2), hd: s.hd || 0 } }); last = k; } });
  const fired = r.end.fired || {};
  return { z, L, events, r, stations, marker: Object.keys(fired).length };
}

function main(argv = process.argv.slice(2)) {
  const arg = (k, d) => { const i = argv.indexOf("--" + k); return i >= 0 ? argv[i + 1] : d; };
  const M = make({ seed: +arg("seed", 5), floors: +arg("floors", 5) });
  console.log(M.z.map.join("\n"));
  console.log(M.r.done && !M.r.dead ? `the route clears in the sim (${((M.r.path.length - 1) / 240).toFixed(1)} s, ${M.L.ticks.length} presses held ${HOLD} ticks)` : "the route DIES: " + M.r.why);
  for (const s of M.stations) console.log(`  station ${s.n}: ${s.label} at tick ${s.at}, world ${s.sim.X}, ${s.sim.Y}${s.sim.hd ? " (reversed)" : ""}`);
  if (argv.includes("--check")) return;
  if (!M.r.done || M.r.dead) process.exit(1);
  const rec = GD.newRecord(NAME, "Tower climb lab: back and forth, one floor up a turn. Made by humans, with Claude");
  writeGdlvl(OUT, rec, { header: M.L.header, objects: M.L.objects });
  const shots = M.stations.map(s => s.at + 60);
  fs.writeFileSync(OUT.replace(/\.gdlvl$/, ".probe.json"), JSON.stringify({ level: NAME, from: "tools/towerlab.js", stations: M.stations, events: M.events,
    watch: { groups: [...Array(M.z.floors).keys()].map(k => T.CAM_G + k).concat([9991]), every: 4, shots, half: true } }, null, 1));
  console.log("wrote", path.relative(process.cwd(), OUT), "+ .probe.json");
}
module.exports = { make, main };
if (require.main === module) main();
