// node tests/gdruns.js  -- the main levels as real GD played them, against today's simulation (tools/gdruns.js, PHYSICS.md "What the
// main levels played in GD showed"): the simulation ends where GD did, within 2 ticks, and parts from it only at the spots known on
// 2026-12-25 (17 of the 22 nowhere). A physics change that moves it away from the game fails here. The level files are the player's
// own GD install's (local/), so without them it has nothing to compare and says so. ~6 s.
"use strict";
const assert = require("assert"), G = require("../tools/gdruns.js");
// partings of more than 0.3 units that last, still open: PHYSICS.md, the list under the table
// fewer than listed is an improvement: lower the number then. Most are landings and flips one tick apart after a small x offset.
// 20: 43 since the 0.5x portal is 35 wide (was 37): the simulation runs 0.88 behind there from an earlier spot; the 34 wide portal, taken a tick
// late, had hidden part of it. It now slows on GD's own tick (20482).
// 20's second player: 3 since portals at a teleport's exit wait a tick (GDLM_TPWAIT, seen in this very run at 14903 and 15327): the first player is
// 0.03 nearer to GD at 17094 and so misses the dual portal's edge by a hair, one tick late.
// 16: 3 and 5 before GDLM_SPINKEEP. Its second player lands on a slope a tick early at 7822 and stands 1.97 off GD from 7874; with the right spin
// he then meets the turned gravity portal at 8013 a tick early (the wrong spin had hidden it). To fix: the landing at 7822.
// 19: 11 before GDLM_ROBOTRISE, which lifts its robot at 21708 as GD does; the jump there still starts two ticks late (a ship on the ground, held, into a
// robot portal), so it comes down later and parts on three more ticks of the same stretch. To fix: that jump.
// "NN.roomy": the easier routes (tools/roomy.js) as GD played them on 2026-12-27, all 22 cleared; same open spots as above.
const OPEN = { 18: 2, 19: 14, 20: 33, 22: 82, "07.roomy": 2, "18.roomy": 5, "19.roomy": 15, "20.roomy": 46, "22.roomy": 82 }, OPEN2 = { 16: 5, 20: 3 };
let seen = 0, bad = 0;
const roomy = G.list().map(n => String(n).padStart(2, "0") + ".roomy");
for (const n of [...G.list(), ...roomy]) {
  let run, sim;
  try { ({ run, sim } = G.compare(n)); } catch (e) { if (/ENOENT|not found|no level|install/i.test(e.message)) { console.log(`skip ${n}: ${e.message.split("\n")[0]}`); continue; } throw e; }
  seen++;
  const parts = G.partings(sim, run).length, parts2 = G.partings2(sim, run).length, died = run.outcome === "died";
  const ends = died ? sim.dead && Math.abs(sim.path.length - 1 - run.tick) <= 2 : !sim.dead;
  const ok = ends && parts <= (OPEN[n] || 0) && parts2 <= (OPEN2[n] || 0);
  if (!ok) bad++;
  console.log(`${ok ? "ok  " : "FAIL"} ${n}: game ${run.outcome} ${run.tick}, sim ${sim.dead ? "died" : "cleared"} ${sim.path.length - 1}, ${parts} parting(s)${OPEN[n] ? ` (${OPEN[n]} known)` : ""}${run.rows2 ? `, second player ${parts2}${OPEN2[n] ? ` (${OPEN2[n]} known)` : ""}` : ""}`);
}
console.log(seen ? `${seen - bad} of ${seen} plays go in the simulation as in GD` : "no level files or GD runs here: nothing compared");
assert.equal(bad, 0);
