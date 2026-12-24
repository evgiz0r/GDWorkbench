// node tests/gdruns.js  -- the main levels as real GD played them, against today's simulation (tools/gdruns.js, PHYSICS.md "What the
// main levels played in GD showed"): the simulation ends where GD did, within 2 ticks, and parts from it only at the spots known on
// 2026-12-24. A physics change that moves it away from the game fails here. The level files are the player's own GD install's
// (local/), so without them it has nothing to compare and says so. ~4 s.
"use strict";
const assert = require("assert"), G = require("../tools/gdruns.js");
// partings of more than 0.3 units that last, still open: PHYSICS.md, the list under the table
const OPEN = { 4: 1, 5: 2, 9: 2, 10: 2, 12: 1, 13: 5, 14: 2, 20: 29 };
let seen = 0, bad = 0;
for (const n of G.list()) {
  let run, sim;
  try { ({ run, sim } = G.compare(n)); } catch (e) { if (/ENOENT|not found|no level|install/i.test(e.message)) { console.log(`skip ${n}: ${e.message.split("\n")[0]}`); continue; } throw e; }
  seen++;
  const parts = G.partings(sim, run).length, died = run.outcome === "died";
  const ends = died ? sim.dead && Math.abs(sim.path.length - 1 - run.tick) <= 2 : !sim.dead;
  const ok = ends && parts <= (OPEN[n] || 0);
  if (!ok) bad++;
  console.log(`${ok ? "ok  " : "FAIL"} ${n}: game ${run.outcome} ${run.tick}, sim ${sim.dead ? "died" : "cleared"} ${sim.path.length - 1}, ${parts} parting(s)${OPEN[n] ? ` (${OPEN[n]} known)` : ""}`);
}
console.log(seen ? `${seen - bad} of ${seen} levels play in the simulation as in GD` : "no level files or GD runs here: nothing compared");
assert.equal(bad, 0);
