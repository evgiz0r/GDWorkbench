# Run 17: why each stuck community level is stuck (home PC, from 2026-12-28)

Results as they land, on branch `claude/project-thread-gnj0j2` (the coordinator checks and merges). A clear counts only when real GD clears it in a normal play.

## Step 1: small tests for three rules
Done, commit 21f4c930: TOGGLEONCE, FORCEUFO, SOLOTURN.

## Step 2: five levels solved again, 5 min each, on the rules of 2026-12-27
No clean clear. How far the route got, before -> after:

| level | before | after | stops at |
|---|---|---|---|
| Avernus | 2.0 % | 13.9 %, passes a portal by | tick 3099 |
| Bloodlust | 26 % | 64.9 %, passes a portal by | tick 27548, spike, ball |
| Amethyst | 9.8 % | 17.2 % | tick 4823, spike, cube |
| Zodiac | 6.4 % | 6.4 % | tick 4059, spike, robot |
| Sonic Wave | 14.2 % | 62.8 %, passes a portal by | tick 18334, saw, cube |

## Step 3: first partings
Nine rules (PHYSICS.md table, each with a switch and a small test): OLDSPEED, UFODROP, UDSHIPCARRY, UFOSLOPETURN, PORTALMOVED, WAVEOFF, SQUEEZEHOLD, LIFTEDOFF, BALLTHROWN.
These recorded plays now go in the simulation as in GD to the end, death tick included: Sonic Wave (died 4769), Athanatos (13683, both players), The Golden (4025), Tidal Wave (2900).

Check on every recorded play, before -> after: same ending 331 -> 334 of 412, no parting at all 282 -> 286, all 44 main-level plays the same.
One play is worse: 113410989.mended2, already apart at tick 8091, now at 8089.
Seven of the nine rest on ONE sighting (named in the table).

Open: Tidal Wave 2831-2833 (a ball set 15 under a slope's bottom at once), 137210453 at 7734 (a flap on the tick a block lifts the UFO), a UFO that rolls on a slope in three levels.
