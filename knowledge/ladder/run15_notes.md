# Run 15 on the PC (2026-12-26): what the plays show

The plays, one line each: `run15.md` (written by `tools/ladderrunmd.js`). What killed a player whose path matches: `tools/ladderdeath.js <id.route>`.
Simulation = origin/main b261de25. No physics code was changed here.

## Recorded plays against that simulation

- `tests/gdruns.js`: 18 of 22 main levels inside the known partings (all 22 clear in both). `dash_teleport`, `gd_rules_mains` pass.
- 197 community plays: 152 end alike, 103 never part.
- Causes of the four fails (partings now / allowed / with that one switch at 0): 19 `GDLM_WAVELAND` 20 / 14 / 14, 20 `GDLM_WAVELAND` 41 / 39 / 35,
  21 `GDLM_SPIDERDROP` 2 / 0 / 0, 22 `GDLM_TURNTOUCH` 87 / 82 / 82. What these three gain on the community plays: not measured.
- `GDLM_COLLECT`, `GDLM_BUMPTOUCH`, `GDLM_TPEDGE` at 0 change none of the 197. `GDLM_SHIPKEEP` at 0 loses 75191065's ending, `GDLM_CENTREONE` at 0 loses 37187779's.

## Saved clears replayed

184 levels: 106 clean, 16 pass a portal by, 62 die. Clean per list: rated 25 of 57, gauntlets 46 of 225, demon ladder 4 of 16, top 1s 6 of 44.

## Deaths the paths do not explain (one sighting each)

- 151035232 t13401: hazard 1327 turned -0.68 degrees. GD kills on the first tick the UPRIGHT player box overlaps it (0.06); with his spin it is 3.4 away.
- 152895958 (part15) t2109: a mini portal on the dying tick. The full-size box overlaps spike 216 at 3105,225 by 0.2: hazards before the size change?
- 149027 t8121: an upside-down cube reaches the ground at vy -2.54 (y 14.96) and dies, no object named; ours lands and lives.
- 137750763 t833: saw 679 (group 22) at its placed spot overlaps the mini wave by 0.8; ours has it moved or off (not checked which).
- 152693010 (part15) t3651: saw 1705 (group 47) is 71.4 right of its placed spot in GD; ours does not hit it there.
- 31912642 (part15) t877: GD names spike 8 placed at x 105 (groups 29.1.420) with the player at x 917.
- 151331147 (part15) t4830: a swing, no object named; ours jumps from vy 0.58 to -2.67 on that tick.
- 152554545 (part15) t4435: spike 3610 at 5572.02,358.36, 8.3 below the ship's box: its hitbox or the ship's is taller in GD?
- 152430888 (part15): the plain run matches GD to its death (10479); with `asGame: true`, as `tools/gdruns.js` runs it, the simulation dies at 10111.

## Deaths in the first ticks: these three routes are NOT tested

151071450 t11 (spike, group 46), 150410719 t21 (spike, group 73), 146197533 t1 (no object, y 975). A second play of each (routes run15b, part15b) died
on the same tick. `tools/ladderplay.js` plays attempt 1 only. Blissful Anguish's first spikes go away from attempt 2 on (DIFFICULTY.md, `GDLM_ATTEMPT`),
and the first two both got past their start in an older play (`try2`: 7436 and 8997). EXECUTION is probably the same case, 146197533 is unknown.
To test them: a play whose first attempt has no presses and whose second has the route (probe.js `"runs"`, `--attempts 2`), recording attempt 2;
ladderplay.js cannot do that yet. Today's routes for both differ from try2's (first different press at t2892 and t516), so try2 does not answer it.

## The 33 partial routes

GD never went on where the simulation is stuck, but for one case below; it says little about most of the stuck spots, because GD died before reaching 25 of them.
Same tick (within 2): 152343286, 139832800, 152430888, 152388952, 144922805, 151919974, 143563955: those spots are as deadly in GD on these presses.
Further than the simulation: 151247337 only (GD 2196, ours 1960); the two part at t453, so GD was not on the same path.
