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

Open: The Golden 3425 (a mini UFO squeezed between two slopes 0.25 lower for 7 ticks, no effect after). (Abyss 9953 stood here: fixed in the third batch.)

### Solved again on the second batch (5 min each), and three GD plays (2026-12-28 11:01-11:06 UTC): no clear
| level | in the simulation, before -> after | in GD | why it died there |
|---|---|---|---|
| The Golden | clean clear | 52.7 %, tick 10373 (before 19.6 %) | a pad met just before a teleport (TPPADWAS) |
| Sonic Wave | 15.9 -> 71.3 %, passes a portal by | 24.4 %, tick 8132 (before 15.9 %) | a thin line at a steep slope's end (BALLPOST) |
| Tidal Wave | 15.8 -> 32.6 %, passes a portal by | 2.8 %, tick 949 | luck: the angle after a dash orb (PHYSICS.md); the same inputs passed there twice before |
| Athanatos | 76.3 -> 99.8 %, passes a portal by | not played yet | |
| Crimson Planet | 24.5 -> 99.0 %, passes a portal by | not played yet | |

Third batch of rules: BALLPOST, DNEXT, SHIPEXT, TPPADWAS, HDEEP, FLIPROLL, and CEILAWAY at a gravity portal. The Golden's, Sonic Wave's, Firework's and Yatagarasu's plays now go in the simulation as in GD to the death tick; Abyss of Darkness until 11557 (death 11564).
Check on every recorded play, before -> after (418 plays, three of them new): same ending 341 -> 343, no parting 293 -> 298, all 44 main-level plays the same. 104679338.part15 parts later (2067 -> 2087) but now dies in the simulation at 2140 where GD goes on to 7702: open.

Open: 104679338 at 2087 (ball); Digital Descent 2883 (a ball beside a sinking block pushed 0.5 down); Thinking Space II 2000 (a mini ball's flip on a 1:2 slope a tick early).

### The Golden clears in real GD (2026-12-28 11:32 UTC)
Solved again on the third batch, one play in normal mode, 20,345 ticks. Real GD clears: 80 (gauntlets 40 of 225, Top 1s 25 of 44, rated 11 of 57, demon ladder 4 of 16).
