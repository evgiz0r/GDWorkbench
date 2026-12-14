// node tools/robotfree.js <level.gdlvl ...> [--gen [tier ...]]
//   -> ROBOT PRESSES THAT ARE FREE (Evgeni 2026-11-30: "the robot platforms are too easy basically free ... its mega free at
//      both where you jump from and how far"). Per robot input of the level's route (saved, beside it, planned), its timing
//      window (lib/difficulty.js, later inputs re-planned): FREE when a take-off's early side reaches the search limit (~200 ms:
//      jump from anywhere back on the platform); a FULL hold's release is no timing (robotFullHold), a blocked hold's is, WIDE when over 330 ms. --gen: the robot platforms generator per tier (tools/balltime.js numbers).
//   Fix in the generator: sectiongen robotPlan (shorter platforms up the tiers, a spike where a longer hold flies, a low roof
//   before each take-off, fewer full holds).
//   Exported: check(file) -> {issues[], n, free, wide}.
"use strict";
const MAXT = 46, WIDE = 330;
function check(file) {
  const { GD, readGdlvl } = require("./io.js"); Object.assign(GD, require("../lib/difficulty.js"));
  const L = readGdlvl(file), R = require("./shiproom.js").routeOf(L, file);
  if (!R) return { issues: [], n: 0 };
  const w = GD.makeWorld(L.level.objects, L.level.header); require("./solutions.js").warmWindows(w, L.levelStr); const ev = R.events.filter(e => typeof e === "object");
  const acts = (GD.difficulty(w, { events: ev }, { raw: true, route: false }).actions || []).filter(a => a.mode === "robot");
  // a take-off free on its early side (jump from anywhere back on the platform) is free where Evgeni plays it. A release
  // after a FULL hold is no timing at all (Evgeni 2026-11-30: "if a robot does a full hold, it doesnt count as a timing of
  // the hold. its like jumping. so for full holds its the timing of where you jump from"): lib/difficulty.js robotFullHold.
  // A hold cut short by blocks (late side bounded) is a timing of where and how much: flagged only when WIDE.
  const full = acts.filter(a => GD.robotFullHold(acts, a)), timed = acts.filter(a => !full.includes(a));
  const free = timed.filter(a => a.type !== "release" && a.tick - a.lo >= MAXT), wide = timed.filter(a => !free.includes(a) && a.ms > WIDE);
  const issues = free.map(a => `robot take-off at ${(a.tick / 240).toFixed(2)} s (block ${Math.round(a.x / 30)}): free where from (${Math.round(a.ms)} ms, early side open)`)
    .concat(wide.filter(a => a.type === "release").map(a => `robot hold at ${(a.tick / 240).toFixed(2)} s (block ${Math.round(a.x / 30)}): blocked arc, ${Math.round(a.ms)} ms to let go`))
    .concat(wide.length > timed.length / 2 && timed.length >= 3 ? [`robot: ${wide.length} of ${timed.length} timed inputs over ${WIDE} ms`] : []);
  return { issues, n: acts.length, full: full.length, free: free.length, wide: wide.length };
}
module.exports = { check };
if (require.main === module) {
  require("./heavy.js").claim();
  const a = process.argv.slice(2);
  if (a[0] === "--gen") { const BT = require("./balltime.js");
    for (const tier of a.slice(1).length ? a.slice(1) : ["normal", "hard", "insane"]) for (const kind of ["press", "release"]) {
      const r = BT.windowsOf("my-mwzejbmf", { tier, seeds: 6, modes: ["robot"], kind }), q = p => r.ms[Math.min(r.ms.length - 1, Math.floor(p * r.ms.length))];
      console.log(`${tier.padEnd(7)} ${kind.padEnd(7)} ${r.ms.length} inputs: p10 ${q(0.1)} ms, median ${q(0.5)}, p90 ${q(0.9)}`); }
  } else for (const f of a.filter(x => x.endsWith(".gdlvl"))) { const r = check(f);
    console.log(`${f}: ${r.n} robot inputs, ${r.full || 0} full holds (no timing), ${r.free || 0} free, ${r.wide || 0} wide`); for (const i of r.issues) console.log("  " + i); }
}
