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

### GD plays of the routes solved again (one each, 2026-12-28 10:43-10:45 UTC): no clear
| level | GD died at | before | why the simulation did not see it |
|---|---|---|---|
| The Golden | 19.6 %, tick 4949 | 4025 | a mini ship pressed to rising blocks (CEILAWAY) |
| Tidal Wave | 15.8 %, tick 6800 | 2900 | a jump caught up by its slope (JUMPCAUGHT) |
| Sonic Wave | 15.9 %, tick 5254 | 4769 | a mini ship leaving a ceiling slope (UFODROP) |

Second batch of rules: MODECELL, RISELEVEL, PORTALORB, JUMPCAUGHT, CEILAWAY, and UFODROP and OLDSPEED widened. The three plays above and Crimson Planet's now go in the simulation as in GD to the death tick; Abyss of Darkness parts at 9953 instead of 6606.
Check on every recorded play, before -> after: same ending 334 -> 339, no parting 286 -> 292 (415 plays, three of them new), nothing worse, all 44 main-level plays the same.

Open: Abyss 9953 (a cube goes on down a 1:2 slope's line 34 past its foot, to where its middle is level with the foot: one sighting, no mechanism) and 10095 (a robot portal turned 45 degrees works a tick later in GD); The Golden 3425 (a mini UFO squeezed between two slopes 0.25 lower for 7 ticks, no effect after).
