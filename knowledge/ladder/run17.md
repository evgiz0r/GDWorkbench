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
Check on every recorded play, before -> after (418 plays, three of them new): same ending 341 -> 343, no parting 293 -> 298, all 44 main-level plays the same. 104679338.part15 parted later (2067 -> 2087) but died in the simulation at 2140 where GD goes on to 7702: fixed in the fourth batch.

Open: Thinking Space II 2000 (a mini ball's flip on a 1:2 slope a tick early).

### The Golden CLEARED in real GD (2026-12-28 11:32 UTC, route run17c)
Normal mode, first attempt, 20345 ticks. Real GD clears: 80 (gauntlets 40 of 225, Top 1s 25 of 44, rated 11 of 57, demon ladder 4 of 16). The simulation clears it too, with a parting at 14552 (robot, 11.7 lower) that does no harm: open.

### Solved again on the third batch (5 min each; the simulation only)
| level | before -> after | stops at |
|---|---|---|
| The Golden | clean clear | - |
| Firework | 3.2 -> 79.2 % | tick 22622, spike, cube |
| Sonic Wave | 24.4 -> 78.9 %, passes a portal by | tick 22483, slope, wave |
| Yatagarasu | 1.0 -> 6.3 % | tick 2891, spike, ufo |
| Abyss of Darkness | 39.9 -> 39.9 % | tick 11966, spike, cube |
| Crimson Planet | 99.0 -> 99.0 %, passes a portal by | tick 15660, slope, cube |
| Tidal Wave | 32.6 -> 39.2 %, passes a portal by | tick 15484, saw, cube |

Fourth batch: BALLPOST (thrown the tick after on the way up too, and only at a line still ahead of him), BALLPUSH, DUAL90. 104679338.part15 dies on GD's tick again (7700, GD 7702) and parts at 2106.
Plasma Pulse 4271, "killed with no gap before", had one: the SECOND player, at 4181. The dual portal is 90 tall, not 86; the play now goes as in GD to its death.
Check on every recorded play, before -> after (418): same ending 343 -> 345, no parting 298 -> 299, nothing worse, all 44 main-level plays the same.

Open: Digital Descent 4908 (a mini ship pushed down under a 2:1 ceiling slope is set on a block 22 over its feet: one sighting, no mechanism); Artificial Ascent 12198 (GD names a saw 121 away from the ship). A saw on the way of a teleport does not kill in some 15 other plays.

### Two GD plays of the third batch's routes (2026-12-28 11:36-11:38 UTC): no clear
| level | GD died at | before | why the simulation did not see it |
|---|---|---|---|
| Firework | 6 %, tick 1807 | 3.2 % | a toggle orb just out of reach (first written down as luck, wrongly: ORBBOX, below) |
| Sonic Wave | 36.3 %, tick 11085 | 24.4 % | a mini wave into the upright end of a slope (WAVEWALL) |

Fifth batch: WAVEWALL, SPIKYWAVE. Sonic Wave's play and GRIEF's (1413) go in the simulation as in GD to the death tick.
Check on every recorded play, before -> after (418): same ending 345 -> 346, no parting 299 -> 299, nothing worse, all 44 main-level plays the same.

### Poison #2 (29094196) CLEARED in real GD (2026-12-28 12:17 UTC, route run17e)
Normal mode, first attempt, 16151 ticks. It had died twice at 94.4 % (15179): the simulation took a turned orb GD did not (ORBBOX), so its saved clear was wrong there; mended in 1 s.
Real GD clears: 81 (gauntlets 41 of 225, Top 1s 25 of 44, rated 11 of 57, demon ladder 4 of 16). A parting at 11845 (ball, 6.4 lower) does no harm: open.

### GD plays 11:55 to 12:17 UTC (route run17d): no clear
| level | GD died at | before | first parting |
|---|---|---|---|
| Crimson Planet | 49.3 %, 7769 | 25 % | 6480: a mini UFO just out of a wave portal, flapping, is caught by a 2:1 ceiling slope 0.96 over it: open, one sighting |
| Athanatos | 79.8 %, 14189 | 76 % | 14092: a turned teleport portal met a tick sooner (ROLLHELD); its play now goes to the death tick as in GD |
| GRIEF | 12.4 %, 5813 | 3 % | none, the simulation ends there too |
| Plasma Pulse | 14.3 %, 4246 | 14 % | 3590 (drifts 1.8 before it): not looked at yet |
| Digital Descent | 11 %, 4941 | 11 % | 4908 again: open |
| Firework | 6 %, 1807 | 6 % | the toggle orb again; a test play with the press 8 ticks earlier took it |

Society (127323087): GD kills attempt 1 on purpose (a compare trigger on the attempt count moves a block onto the start). From attempt 2 on a teleport takes him to the real start. So it
has to be played as a second attempt; the simulation plays that one, and its start works now (TOGORDER). Open: which count GD gives on the first attempt (0 or 1).

Sixth batch: TOGORDER, ROLLHELD, ORBBOX. Check on every recorded play: 421 before, same ending 348 (one of them Society's attempt 1, which the simulation does not play),
428 after, same ending 355; nothing worse but that one; all 44 main-level plays the same.

### Four more real GD clears outside the lists, and the levels that cleared only in simulation (12:31 to 12:43 UTC, route run17f)
Every saved clear replayed on the sixth batch: routes that clear now but had died in GD at a spot the simulation has since learned were played once each.
CLEARED (normal mode, first attempt): 213862, 341613, 75379535, 76000416. They are on none of the four lists, so the list total stays 81; all community levels with a GD clear: 106.
Died: Spooky #1 75191065 90.1 % (18119), Bonus #4 28270854 75.9 % (9903, before 16 %), Sonic Wave 26681070 36.3 % (11083, before 24 %), Athanatos 75455747 on another route (10637; the simulation ends there too now).
Crimson Planet test play (route lab2): the small UFO let go a tick sooner is NOT caught by the slope at 6480; first parting 6521.

Ten levels cleared in the simulation and died in GD on the same presses (tools/gdruns.js). Explained: 72282, 214523, 17250385, 151475804, 152755949, 34851342 (rules PADOGCUBE, FLYFROM, FLATUNDER, LOWFIRST twice, HFALL);
151071450 and 150410719 die on ticks 11 and 21 behind a compare on the attempt count (3620, key 476 = 5), as Society: tools/ladderplay.js `--second` plays the route as attempt 2.
Open: 152688999, 5713 (an upside-down ball set on the far side of a thin line; one play), 29416734, 11789 (a snap of 1 the simulation does not make).

Seventh batch: those five and WAVEIN (one play only, by the rule of its neighbour WAVESIDE). Every recorded play: 428 before, same ending 361 -> 365 (LOWFIRST) and up to 374 of 437 with the new plays; nothing worse, 44 of 44 main plays the same.
Five of the levels mended in 0 to 14 s each and clear in the simulation again.

### The repaired levels played (12:46 UTC on, route run17g)
CLEARED (normal mode, first attempt): Grave #4 151475804 (gauntlets now 42 of 225; the lists together 82), and 72282, 214523, 17250385, on none of the four lists. 110 community levels with a GD clear.
Plays that cleared in GD and still died in the simulation: two. 40937291, 8739: a spike a touch trigger switches off stayed solid (mended: TOUCHDYN). OPEN: 137706235, 8493: a mini ship
comes down by the peak of a scaled 2.65:1 floor slope that moves along with it; GD holds it at the peak's height (vy 0 and -11.091 in turn), the simulation lets it past (one play).
CLEARED too: Cosmic Harmony 152755949 (rated now 12 of 57; the lists together 83; 111 community levels with a GD clear). All five repaired levels cleared on their one play.
Played as attempt 2 (`--second`), both past the kill at the start: EXECUTION 151071450 died 49.5 % (7436): no gap in the simulation, an advanced random trigger (2068 at x 11355, weights 42 / 39 / 10) picks
the mode portal at 12255 and GD drew the ship where the route was solved for the UFO; about 46 % of plays draw the UFO. Blissful Anguish 150410719 died 54.8 % (8997): a robot landing with the
button down on a pink pad was held at the pad's speed (mended: PADROBOT; the simulation now dies on the same tick).

### 72 older saved clears that die on today's rules: mended, then played (13:00 UTC on, route run17h)
tools/laddermend.js, 4 min each at most: the first 26 gave 20 mended (most in under a minute), 19 of them clear on the rules after PADROBOT too. Each played once.
CLEARED (normal mode, first attempt): Spike #3 34851342, Chaos #2 4259126 (gauntlets now 44 of 225), ToE II v2 3013070 (demon ladder 5 of 16), Yellow Belly 152685340, Nullspace 146888885,
Astro III 144922805, PASSING BY 151035232 (rated 16 of 57). The lists together 90; 118 community levels with a GD clear.
Died: Cursed #5 8660411, 15140 (two UFO rules missing, now in: UFODROPBIG, FLATDEEP; the simulation dies on the same tick). Time #2 32614529, 13009: OPEN, first real parting 12717, a held cube
comes down on the edge of a slope's top (16393.67; the slope ends at 16380): GD lands it a tick later and jumps by 11.58, not 11.18. Magic #2 29416734, 12218: OPEN, 11789, after a pink pad GD's jump
snap moves the cube 1 on, last stood on the ground.
Halloween #1 75243812 has no way past 8097 in the simulation, but GD flew past it (9330): SHIPLOW mends 6675, the rest is player 2's.
Every recorded play: 453, same ending 390, nothing worse; 44 of 44 main plays the same.

The other nine of the 19, and EXECUTION (played as a second attempt; its random portal came up right on the second play of the same route): CLEARED Jawbreaker 6939821 (demon ladder), Vibrant Level 150599400,
Golden Haze 151575889, EXECUTION 151071450 (rated), Christmas #3 113410989, Power #2 63521554 (gauntlets), 9787477 (no list). The lists together 96, 125 in all.
Died: Demon #1 18025697, 6862 (DYNWALK, TAPOFF, FLIPROLL2: the simulation now dies one tick from GD), Dreams 141079854, 14992 (CTLDEAD: same tick), Spooky #1 75191065, 18787 (SPIDERSAFE mends 9996; a drift from 18490 on is open).
Second round of repairs (mend6, 49 routes): 31 mended, 33 with four of the dead ones above mended again; being played as run17i.
Every recorded play: 464, same ending 402, nothing worse; 44 of 44 main plays the same.

run17i, 33 repaired routes played once in GD: 13 CLEARED: Just Stuff Happening 137750763, 11317271, Doom #1 38427291, Force #5 90809996, 26618473, Not water 142831332, all night 139832800, Nine Circles XII 13703326,
Dreams 141079854, 199761, 1018758, Pristine 152430888, Blissful Anguish 150410719 (second attempt). The lists together 105 (rated 25 of 57, gauntlets 48 of 225, demon ladder 7 of 16, Top 1s 25 of 44), 138 in all.
Died, cause found, the simulation dies on the same tick now: Celebration Station 143564993, 7693 (AREASPEC); WORLDWIDE 145352194, 760 (ORBBOX); Chaos #3 26897899, 3431 (HUNGSLOPE, CARRYTOL); Demon #1 18025697, 17301 (DOWNTIP);
Portal #3 93878047, 2118 (LOCKONLY); Lava #5 28677296, 16716 (ROBOTCARRY, PADRISEUD, RISEWAIT); Crystal #5 36792656, 20594 (WAVECEILBOX, CLIMBTIP, BALLJOINT, HEADCUT).
Died, partly: Death #4 33244195, 15037 (DROPHELD, CARRYTOL, CUBEBY; OPEN 14783, a cube that was a ball starts to turn after 9 ticks, so a turned teleport portal is met 2 ticks later).
Died, OPEN, one sighting each: Inferno #4 57066554, 7072 (a mini wave clips a 2:1 peak 5.6 to 9 over a line others live at); Acid #2 127028328, 961 (a moving orb scaled 0.994 touched 0.04 sooner); BIRTHDAY 152554545, 1378
(a mini cube set on a moving block from 10.22 under, the reach is 10.05); Sakupen Egg 58002670, 1405 (an upside-down mini ball, yellow pad at a ceiling slope's end); Portal #2 62995779, 4659 (a swinging platform ends 2 units
sooner in GD); Death #5 35418014, 18233 (a ball flipping off a block that comes up: GD does not carry it that tick) and 17525. Not looked into yet: snow 137210453, 8165; apokalipszis 143490003, 16226; Force #2 68048356, 8612;
Grave #1 75214901, 8315; Cursed #5 8660411, 15035.
Every recorded play before this batch: 464, same ending 403, nothing worse; 44 of 44 main plays the same.

run17j and run17k (repaired again and played once each): 6 more CLEARED: Death #4 33244195 (route solved with GDLM_WAITUD=0.25), Crystal #5 36792656, Demon #1 18025697, Lava #5 28677296, Grave #1 75214901,
Celebration Station 143564993 (route solved with GDLM_SWINGFREE=1; the default simulation still dies at 12747).
Died, cause found, the simulation dies on the same tick now: WORLDWIDE 145352194, 960 (AREATURNPAD) then 5978 (LIFTBIG); Lava #5, 17441 (WAVEORB); Portal #3 93878047, 11678 (LOCKSTEP, HEADPRESS).
OPEN: Chaos #3 26897899, 3432 (GD is on the hung slope 2 ticks sooner, at 3324); Grave #1, 5971 (a spider thrown at 2.962 off a slope's top, harmless); WORLDWIDE, 4367 (0.82 on a turned block, harmless);
Celebration Station, 12513 and 15049 (0.7 and 1.3 off, harmless); why its swing has no band; snow 137210453, 7733 (an upright UFO thrown off a peak of moving slopes; 38 other peaks do not); apokalipszis 143490003, 12471 and 12843;
Death #5 35418014, 17525; Force #2 68048356, 3262 (a moving blue pad turned 178 flips a tick later in GD) and 6704; Cursed #5 8660411, 14955 (a UFO meets a plank's end).
run17l (three repaired again, three whose routes pass a portal by): 3 more CLEARED: WORLDWIDE 145352194, Shadow #5 26070995, Deadly ClubStep 1299298 (the last two pass a portal by: GD allows it).
The lists together 114 (rated 27 of 57, gauntlets 54 of 225, demon ladder 8 of 16, Top 1s 25 of 44), 147 in all. Died: Spooky #1 75191065, 18119 (WAVETURNED); Portal #3 93878047, 2517 (PUSHFOOT), both now on the same tick in the simulation;
Cougar Ambush 145226559, 12382 (OPEN: the simulation parts at 7170, a spider's teleport). The recorded plays now: 514, same ending 441, nothing worse; 44 of 44 main plays the same.

run17m: Spooky #1 75191065 CLEARED (115 on the lists: rated 27 of 57, gauntlets 55 of 225, demon ladder 8 of 16, Top 1s 25 of 44; 148 in all). Portal #3 93878047 died at 20707, 52.6 % (OPEN, a slope's tip: GDLM_FOOTMID=1).
Cougar Ambush 145226559: the simulation dies on GD's tick now, 12382 (SPIDERHELD, ORBLEFT, WARPROT). OPEN, harmless: a spider orb teleports a tick sooner in GD than in the simulation, in all 15 recorded cases.
WARPROT is the big one: GD 2.2's warp tool writes an object's turn in keys 131 / 132, which we did not read, so its spikes, pads and portals stood unturned. Not cleared and with such objects:
rated 104679338 137210453 139168426 139882519 143563955 147921736 150404577 151247337 151331147 151677971 151919974 152554545 152602754 152894176 152895958; gauntlets 113352688 116662608 127028328;
Top 1s 119550490 127323087 119544028 149992717. Their furthest GD plays go on being solved from in local/ladder/run17/mend14.
run17n: Portal #3 93878047 CLEARED (route solved with GDLM_FOOTMID=1): 116 on the lists (gauntlets 56 of 225), 149 in all.
sky highway 150404577 is a two-player level: the simulation dies with player 2 on GD's tick 885 now (SHIPPULL, TWOPLAYER); its route is pressed on both buttons from now on. GRIEF 149992717 is one too.
Four rules more, each from one play (SPIDERFAR, SWINGTHROWN, SWINGFLOOR, TPORBNOW): oSiriS 147921736 dies on GD's tick 3125 and TurnOmori 151247337 on 2196 in the simulation now; BIZARRO 152602754 has no parting left, it dies at the sky 28 ticks before GD (OPEN: GD's sky there is ~395 over the highest object, ours 300; one case).
OPEN: Buzz Wave 152894176, 436: GD takes an orb one tick later. The orb is in an area move (3006) with no move of its own, only the +- keys 238 / 240 = 6: likely GD's random shift, which is not modelled (one play). Astro, 2097: a mini cube remembering the first block it met made 26 plays worse.
run17o: BIZARRO 152602754 CLEARED: 117 on the lists (rated 28 of 57, gauntlets 56 of 225, demon ladder 8 of 16, Top 1s 25 of 44), 150 in all.
run17o, died: Artificial level 139168426 at 7913, 45 % (15.8 % before; partings from 6360 on, cause OPEN); BIRTHDAY 152554545 at 6590, 32.7 %: cause found, the simulation dies on that tick now (SPEEDX: GD never moves a speed portal sideways).
run17p, died: Acid #2 127028328 at 1321, 8.1 % (first parting 962, a cube, OPEN).
Vertical Collab 2 152895958 dies on GD's tick 9905 now (MINITIP, SLOPESIDE); Chaos #3 26897899 has no parting at 3325 any more (SHIPFOREUP).
Artificial level 139168426 dies on GD's tick 7913 now (AREAMARK: linked objects with no marked parent each go by their own place in an area move). To be solved on, like BIRTHDAY.
OPEN: Acid #2 127028328, 961: a yellow orb (scale 0.994, in a group that follows a circling object) taken a tick sooner in GD, 0.04 decides it: the scale not counted, or the follow a tick ahead (one sighting).
run17q: oSiriS 147921736 CLEARED: 118 on the lists (rated 29 of 57, gauntlets 56 of 225, demon ladder 8 of 16, Top 1s 25 of 44), 151 in all.
run17q, died: Spectral Mansion 151331147 at 15424, 80.9 % (parting 15420: an upside-down ball GD sets on a block's underside at 1320, ours lands on the slope above it at 1347); Vertical Collab 2 152895958 at 2109, 9.9 % (a spike and a size portal met in the same tick, the spike tested at full size in GD).
snow 137210453: two rules (UFOPEAK, UFOLIFT), agrees with GD to 7833 now. OPEN there: a UFO that flaps under the point where two ceiling slopes meet is stopped at once in GD (675, vy 0), a tick later in the simulation, and is not thrown down after it (one sighting).
mend15, no full route: Buzz Wave 86.3 %, sky highway 70.4 %, Astro 62.4 %, CHAOTIC 61.9 %, TurnOmori 34.4 %, Treasure #3 32.3 %, Treasure #2 24.9 %, GRIEF 23.2 %, Amethyst 17.2 %, Cycles 2k26 16.8 %.
run17r: Chaos #3 26897899 CLEARED: 119 on the lists (rated 29 of 57, gauntlets 57 of 225, demon ladder 8 of 16, Top 1s 25 of 44), 152 in all.
run17r, died: BIRTHDAY 152554545 at 9185, 51.7 % (cause: our own limit of 64 laps for a spawn loop; the saw stood still from 9100 on; LOOPCAP); Artificial level 139168426 at 12919, 81.9 % (first lasting parting 8589, a UFO 8.5 too high).
Vertical Collab 2 152895958 and Spectral Mansion 151331147 die on GD's ticks 2109 and 15424 now (SIZECELL, HEADUNDER). mend17: snow 137210453 and Vertical Collab 2 have full routes again.
run17t: BIRTHDAY 152554545 CLEARED (first attempt, normal mode, 15400 ticks; after LOOPCAP): 120 on the lists (rated 30 of 57, gauntlets 57 of 225, demon ladder 8 of 16, Top 1s 25 of 44), 153 in all.
run17s, died: snow 137210453 at 8165 again, 36.6 % (parting 7833, open); Vertical Collab 2 152895958 at 9423, 44.1 % (9.9 % before; lasting parting 9346, open).
run17t, no play: Spectral Mansion 151331147, GD's own log stops at startup before the probe mod loaded; counts for nothing, to be played again.
Artificial level 139168426: 8589 is exact now (CEILFLAT). Its run17r route clears in the simulation but died in GD at 12919, so a later parting is still to find.
run17u, died: Spectral Mansion 151331147 at 15420, 80.9 % (cause: a slope of thorns, over which the simulation lifted the ball; THORNHEAD).
Vertical Collab 2 152895958 dies on GD's tick 9423 now (JUMPFOOT), Spectral Mansion on 15420.
run17v: Spectral Mansion 151331147 CLEARED (one attempt, normal mode, 18388 ticks; after HEADUNDER and THORNHEAD): 121 on the lists (rated 31 of 57, gauntlets 57 of 225, demon ladder 8 of 16, Top 1s 25 of 44), 154 in all.
run17v, died: Vertical Collab 2 152895958 at 14215, 71.7 % (44.1 % before), OPEN.
Vertical Collab 2 152895958 dies on GD's tick 14215 now (PASTEND); Time #2 32614529 agrees to its death at 13009 in all three plays (POSTTIP; its open 12717 is explained). Artificial level 139168426: 9334 exact (PADSIZE), next 9987.
CLEARED in real GD (run17w, one play, attempt 1, not practice): Time #2 32614529 (gauntlet; 155 levels, gauntlets 58/225).
Died: Vertical Collab 2 152895958, 12639 (62.7 %): robot parts at 12229, upward speed 7.861 in GD, 11.123 in ours.
ROBOTPIN: Vertical Collab 2 152895958.run17w dies on GD's tick 12639 now. The jump 0.419 less there: ROBOTCAP.
Died: Vertical Collab 2 152895958.run17x, 12391 (61.1 %), from that jump's speed; with ROBOTCAP all three newest plays end on GD's tick.
SPIDERPOST: Artificial level 139168426, 3315 and 9987 exact; next 10008 (the spider falling onto moving copies of the slope).
Died: Vertical Collab 2 152895958.run17y, 16635 (82 %, its farthest): a mini cube's jump on a 2:1 slope landed at the tip in ours at 15996 (PINTIP); exact now to its death.
SPIDERTIP: Artificial level 139168426 exact to 10012. OPEN there: after a head bump under the moving tiles GD's spider falls at -0.804, ours at -0.129 (22 bumps, this level only).
Died: Vertical Collab 2 152895958.run17z, 18898 (91.5 %, its farthest); partings 17832, 18670.
snow 137210453: UFOTOPOFF (7867) and UFOCUT (8165) in, the simulation dies on GD's tick 8165. 7833 stays OPEN (a flap the tick after a tip's launch is stopped at 0.96 deep; it heals at 7862; a smaller TIP_DEEP makes three plays worse).
CLEARED in real GD (one play, attempt 1, not practice, 0 deaths, complete at tick 20805): snow 137210453 (rated; 156 levels, 123 on the lists, rated 32/57).
NOGRIDSNAP: Vertical Collab 2 152895958 dies on GD's tick 18898 now. Small ones left there: 17832-17888 (an upside-down ship stays on a moving ceiling slope), 18253 (set to the low point as its front reaches the next slope; ONE sighting).
CLEARED in real GD (one play, attempt 1, not practice, 0 deaths, complete at tick 21264): Vertical Collab 2 152895958 (rated; 157 levels, 124 on the lists, rated 33/57), run17ab.
HEADPOST, FLATREACH: Cursed #5 8660411.run17i agrees with GD on every tick to its death at 15035 now.
CLEARED in real GD (one play, attempt 1, not practice, 0 deaths, complete at tick 38263): Cursed #5 8660411 (gauntlet; 158 levels, 125 on the lists, gauntlets 59/225), run17ac.
FORCEMOVED, SPCELL, FORCEOBB, SPPADROT, SPPADROW: Artificial level 139168426.run17r agrees from 6905 to 11296 but for 0.05 at 10448-10460; next parting 11297 (ship). The -0.804 at 10013 was a force block (2069) in the roof.
SHIPPOST, SLOPELIFT, LIFTBOOST, TWINEDGE: Artificial level 139168426.run17r now ends in the simulation on GD's tick (12919; it was 11776). Still open there: 6525, 6898 (ball), 11982 (a mini ship leaving a ceiling slope, 0.19 lower in GD; one sighting). 541 plays, none worse; 44 of 44 main plays.
NAJNEW: Death #5 35418014.run17i now ends in the simulation on GD's tick (35198; it cleared). TURNLEFT: Force #2 68048356.run17i too (8612; it cleared). Neither level cleared in GD yet.
DASHFRAME, BALLDASH, HEADROLL, PADFLAT, ROLLTURN, ROLLFLAT, ROLLCSL, ROLLLEVEL, BALLFORE: how a ball rolls and what a dash hides: wrong ball ticks 9,998 -> 2,025 of 366,067. 541 plays: four better (68048356, 35418014, 108855943, 9229228), none worse; 44 of 44 main plays. Tried and dropped: a flat roll at any slope while held level (it made two plays worse).
CLEARED in real GD (one play, attempt 1, not practice, 0 deaths, complete at tick 15656): Force #2 68048356 (gauntlet; 159 levels, 126 on the lists, gauntlets 60/225), run17ae; solved on from 59.3 % in 12 s once TURNLEFT was in.
Solved on, not clear yet: Death #5 35418014 80.5 -> 95.5 % (time cap), Artificial level 139168426 88.4 -> 89 % (a block at block 667.9).

## Hand-off 2026-12-29

**apokalipszis 143490003** (play run17i; GD dies on a spike, object 3035 at 31995, at row 16226; no GD clear yet). Two partings explained, both rules on by default with a test; the simulation now dies on the same tick.
- 12461-12478, an upside-down UFO in a force block (2069, key 149 = 2.569): GD changes 0.249 a tick, then 0.206 past its limit; ours 0.261 and cut at 8.347. GD's push is 0.335 (0.58 of the block's), not cut. `GDLM_FORCEUFO2`.
- 15359, a falling swing at a 2:1 ceiling slope (1744): ours threw it down at -17.3 four ticks too early; GD lets it fall till its centre is on the slope's line, 15363, where a cube portal takes it. `GDLM_SWINGDOWN`.
- Left: from 15363 GD's cube has vy -2, ours -1.67 (then up to 0.9 lower, x 0.45 behind, healed by the next landing). Suspected: the portal halves the swing's speed, then the slope sets it off at -2 at least, as it does a robot. Tried: the robot's line for mode "swing" in `pushDown`; no effect, the mode is already cube there. One sighting.
- Not solved on from 16226 yet, and no new play.
- `GDLM_SWINGDOWN` broke one saved route of ours (GDLM design themes, a swing at block 492.9); mended with tools/routefix.js, one repair.

**New routes** (presses only; not played in GD, not clears): `knowledge/ladder/routes/c35418014.part.json` (Death #5, 95.5 %, stopped by the time cap at tick 40256) and `c139168426.part.json` (Artificial level, 89 %, a block at block 667.9). On the PC: `local/difficulty/c35418014.part.json`, `local/difficulty/c139168426.json`.

**Older saved routes** (`tools/ladderreplay.js --fresh` on this code, 194 levels, 65 s): 89 clean, 19 clear but skip a portal, 86 die.
- 56 of the 86 have a GD play that clears in GD and in the simulation (`gdruns`), so only the saved file is old: 1018758, 11317271, 113410989, 120432, 13703326, 139832800, 141079854, 142831332, 142942, 144922805, 145352194, 146888885, 149027, 150410719, 151035232, 150599400, 151475804, 151575889, 152430888, 152685340, 152755949, 152895958, 17250385, 18025697, 199761, 214523, 23262780, 25449475, 26618473, 26897899, 27732941, 28677296, 28794068, 29094196, 3013070, 32614529, 33244195, 34851342, 36792656, 38427291, 4243988, 4259126, 60978746, 6939821, 72282, 63521554, 75214901, 75603568, 75191065, 814678, 8660411, 90809996, 9229228, 9787477, 137750763, 137210453.
- 2 clear in GD, not in the simulation: 137706235, 143564993.
- 28 have no GD clear: 124602136, 127028328, 104679338, 143490003, 139168426, 151297066, 15619194, 24302376, 26681070, 27728679, 27786218, 29416734, 35418014, 39853981, 4284013, 41736289, 43923301, 43537990, 55520, 57066554, 58002670, 62995779, 69487890, 7116121, 75243812, 75455747, 84330334, 91791295.

**Going on, on this PC:** work tree `gdlm-om045w` in the user's home folder, branch `claude/project-thread-gnj0j2` (pushed; main not touched). Its `local/` is the shared one; helpers and logs in `local/ladder/run17/`. Run from the work tree:
- first partings of a play: `node tools/gdruns.js <id>.<route>`; both sides at a spot: `node local/ladder/run17/near.js <play> <from> <to> [radius]`; where they part and heal: `offs2.js <play> <from> <eps> <n>`.
- after a rule: `sh local/ladder/run17/chk.sh local/ladder/run17/b88.txt b89` (541 plays against this state, and the 44 main plays), `node tests/gd_rules_ladder.js`, `node tests/gd_rules_mains.js`, `node tests/fast_states.js` (stepOne 59,907 of 60,000 bytes: new code goes in helpers outside it).
- a test from a play: `node tools/spottest.js <play> <from> <to> <SWITCH> [--rot] [--eps] --write`.
- solve on, then play each clear once in GD: `node local/ladder/run17/seed28.js <ids>`, then `sh local/ladder/run17/round28.sh` (copy both with the next number; seed28 starts from the last GD play, not from the new routes above).

## 2026-12-29, second session (branch claude/project-thread-f26sxf)
GD plays (route run17af, one each): Death #5 35418014 died at 95.6 % (40334), Artificial level 139168426 at 89 % (13917), both on the simulation's own tick: the two new routes are real as far as they go.
Two deaths with no known cause explained, the simulation dies on GD's tick now: Inferno #4 57066554, 7072 (WAVEBACKMINI: the mini wave's back corner in the slope it has just passed) and
Magic #2 29416734, 12218 (HEADSNAP: the jump snap of 1 at 11789 comes from the block he bumped his head on, 77 ticks before). HEADSNAP also explains Death #3 43537990, 553 (first parting now 902).
Every recorded play: 541, same ending 486 -> 489, no parting 364 -> 366, nothing worse; 44 of 44 main plays the same.
ROTNOW, from one watched play of Acid #2 127028328 (run17ag, `ladderplay.js --watch 37,56,1 --every 1`): what a rotate trigger turns was met two ticks late. It explains 961 there, and the open spots Force #2 3262,
Power #2 5204 and Time #2 15807. Every recorded play after all three rules: same ending 491 of 541, no parting 371, nothing worse; 44 of 44 main plays the same; tests/saved_routes.js: the same 21 levels fail with the rules on and off.
Full routes in the simulation, not played yet: apokalipszis 143490003 (3 s of repair), Inferno #4 (10 s), Magic #2 (18 s), Death #5 (303 s).
Artificial level's wall at 20040 (block 667.9) cannot be passed from below: the way up is the green orb at (19851, 1431), which the route walks under. To be solved on from tick 13700, not from the wall.
CLEARED in real GD (route run17ah, one play each, attempt 1, not practice, 0 deaths, complete at ticks 17704, 42200 and 14780): apokalipszis 143490003 (rated), Death #5 35418014 and Inferno #4 57066554 (gauntlets; the last with no parting from the simulation at all). 162 levels, 129 on the lists: gauntlets 62/225, Top 1s 25/44, rated 34/57, demon ladder 8/16.
Magic #2 run17ah died at 57.1 % (14438; 50 % before). Its two partings explained, the simulation dies on GD's tick now: 13076 (SLOPESTEP) and 14036 (MINIROBOTSLOPE).
Crimson Planet 45866767.run17d explained to its end, the simulation dies on GD's tick (7768): 7514 (BLUESLOPE), 6480 (UFOREACH), 7639 (UFOONSLOPE). Left there: a turned gravity portal (-34 degrees, scale .8) met a tick early at 7649, 0.7 off till 7667.
With that the furthest GD play of every open level on the list (Death #3, Athanatos, Crimson Planet, Acid #2, GRIEF, Sonic Wave, Magic #2) ends in the simulation where it ended in GD: what is left there is solving, not physics.
UFOREACH holds only for a UFO slower than the line climbs: as first written (nearer than the line climbs in a tick) it broke 38427291.run17i at 5996. With the three rules: 541 plays, same ending 491 -> 492 (Crimson Planet), none worse; 44 of 44 main plays.
Solved on in the simulation, not played yet: Crimson Planet 49.3 -> 99 % (37 s; a turning wall at the very end), Acid #2 8.1 -> 85.9 %, Sonic Wave 36.3 -> 56.5 %, Athanatos 79.8 % -> the end, but past the gravity portal at 13515 (it takes the lower of two ways there).
Artificial level: the orb at 19851 is reached by one held robot jump off the floor before it (press 13700-13750, held 40-50 ticks, orb at 13786); then on upside down to 20210.
**Magic #2 29416734 CLEARED in GD** (run17al, attempt 1, normal mode, tick 22888): mended in 6 s once SLOPESTEP and MINIROBOTSLOPE were in. Its play still parts from the simulation in the last part without harm: 19077-19104 (spider, wave) and 21861-21938 (wave), OPEN.
GD plays run17aj / ak / am: Crimson Planet 49.3 -> 65.2 % (10160, SHRINKUFO), Acid #2 8.1 -> 16.1 % (2619; ORBSPUN and NODUR), Sonic Wave 36.3 -> 56.5 % (15970, exactly as simulated), Athanatos 66.1 % (12006, WAVEFALL). In all four the simulation dies on GD's tick now.
To see what a trigger really does: `node tools/ladderplay.js <id> --replay <f> --route <r> --watch <groups> --every 1` logs place, turn and scale of those objects each tick ("objs" lines in local/ladder/logs/): it settled NODUR in one play.
541 recorded plays after the four rules of 2026-12-29 (SHRINKUFO, ORBSPUN, NODUR, WAVEFALL): same ending 492, never part 371, none worse; 44 of 44 main plays. (Magic #2's run17al and the am plays are newer than that count.) Magic #2's 21860: a pad met exactly on its edge (0.000) turns the mini wave a tick later in GD; 19104: a wave leaving a D-tiled slope's top is held at 245 a tick, OPEN both.
The flood (tools/floodroute.js, DIFFICULTY.md): Sonic Wave 56.5 -> 100 % (37 s + 52 s), Athanatos 66.1 -> 100 % (38 s), Crimson Planet to its closing corridor (99 %, a moving wall 1744 at x 24555; is it there in GD? played next); Acid #2 mended to 100 % (365 s). All in the simulation, GD plays run17an-ap queued.

**Sonic Wave 26681070 CLEARED in GD** (run17ao, attempt 1, normal mode, tick 31020; the play never parts from the simulation): 131 on the lists (rated 34 of 57, gauntlets 63 of 225, demon ladder 8 of 16, Top 1s 26 of 44), 164 in all. The route is the flood's; it passes by one gravity portal at x 23913, as every play of it in GD had.

Acid #2 127028328 run17an died at 61.5 % (9477; 16.1 % before). Its three partings explained: DASHLAND (4751), CUBEDROP (8736), HFLIP (8775); the simulation dies on GD's tick now. Left: a stack of moving pink pads, one taken a tick later (9014), 0.05.
Crimson Planet 45866767 run17ap died at 65.8 % (10244): the route was found in the recorded play's way (asGame), where a spider's press saved it from a spike it met on that very tick: SPIKEFIRST.

541 recorded plays after DASHLAND, CUBEDROP, HFLIP and SPIKEFIRST: same ending 492, never part 372 (one more), none worse; 44 of 44 main plays. The first form of CUBEDROP (thrown off any ceiling slope's end) made 25706351 worse: the throw needs an H block at the end (three thrown with one, five not thrown without).

Athanatos 75455747 run17ao died at 74.9 % (13387; 66 % before): the solo portal was met by player 1 a tick before the simulation's player 2, so the other one went on.
SOLO90 (its box is 90 high) and HOVERPAD (a blue pad ends a robot's hover) explain it; the simulation dies on GD's tick now. 541 plays: 6939821's first parting 12649 -> 12650, none worse; 44 of 44 main plays. The flood clears it again from there in 66 s.

**Athanatos 75455747 CLEARED in GD** (run17aq, attempt 1, normal mode, tick 17519; never parts from the simulation): 132 on the lists (rated 34 of 57, gauntlets 63 of 225, demon ladder 8 of 16, Top 1s 27 of 44), 165 in all.
Crimson Planet run17aq died at 66 % (10267): a spider walked off its block on the very tick of the press, so it was in the air and did not teleport (SPEDGE).
541 plays with SPEDGE: the same, none worse; 44 of 44 main plays.

**Acid #2 127028328 CLEARED in GD** (run17aq, attempt 1, normal mode, tick 15316): 133 on the lists (rated 34 of 57, gauntlets 64 of 225, demon ladder 8 of 16, Top 1s 27 of 44), 166 in all. The flood took it from 61.5 % to the end in 2.5 minutes. A parting at 10966 (ship, 0.39) does no harm: open.

**Crimson Planet 45866767 CLEARED in GD** (run17ar, attempt 1, normal mode, tick 16088): 134 on the lists (rated 34 of 57, gauntlets 64 of 225, demon ladder 8 of 16, Top 1s 28 of 44), 167 in all. The simulation still died at 99 % then: the wall and the portals at the end go off once 42 of the 44 small coins on the way are taken (a count trigger, 1611): COUNTTRIG. Count triggers in open levels: Thinking Space II 119544028 (6 of item 99), GRIEF 149992717 (two).
Still open there: 6521 (ufo, 3.25), 8185 (ball, 0.5), 13835-13920 (spider, 0.5 to 1.9).

**Artificial level 139168426 CLEARED in GD** (run17ar, attempt 1, normal mode, tick 14805; it ends at 93.7 % by its end trigger): 135 on the lists (rated 35 of 57, gauntlets 64 of 225, demon ladder 8 of 16, Top 1s 28 of 44), 168 in all. The flood took 4 minutes from 89.8 %, with only 150-300 ways kept (a slow level). Partings left there without harm: 6526 (ball, 4.19) and on. 13385: a spider orb taken by the pressed ball a tick sooner in GD (OPEN).
541 plays with COUNTTRIG: the same, none worse; 44 of 44 main plays.

**2026-12-29, Avernus 89496627 (run18): died in GD at 63.7 % (12107), the simulation cleared.** A teleport takes the ship 137 up at 11908; GD's ship turns towards that displacement as on any tick (35.735 -> 31.04 degrees = 3.75 % of the way to -89.5), ours along its flight at once: 5 degrees more tilt, and the turned gravity portal at 19395 is met a tick early (11919). Rule TPTURN; the simulation now dies on GD's tick. OPEN, harmless: 9374, a wave made a UFO right under a block is set down from it a tick sooner in GD.
**Thinking Space II 119544028**: its doorway at block 415 is shut by three saws until item 99 reaches 6; each tap after the touch trigger at 12255 counts one (PRESSSPAWN). GRIEF 149992717 has two such counters (4 taps at 22905, 6 at 49095).
**GRIEF**: the flood's route had slipped out of the level under the dual portal at 36090 and ended at a wall at 39915 that belongs to nothing. `floodroute --must <x,...>` drops ways that go by a portal; `tools/missedportals.js` lists them.
541 plays with both rules: the same, none worse; 44 of 44 main plays.

**Honeycrisp 152275089 CLEARED in GD** (run18, attempt 1, tick 12644, no parting from the simulation at all). **Avernus 89496627 CLEARED in GD** (run17as, attempt 1, normal mode, tick 18788). Now 136 different levels on the lists (Top 1s 29 of 44, rated 36 of 57, gauntlets 64 of 225, demon ladder 8 of 16; one or more is on two lists), 170 in all: `node tools/laddertally.js`.
**Cougar Ambush 145226559 died in GD at 90.8 % (13109)**: a press on a toggle orb (12904, kA40 on) is still there for a spider orb met 9 ticks later; the simulation had spent it. Rule FRESHKEEP, the simulation dies on GD's tick now.
**SAMMAN 152688999 died in GD at 34.1 % (5714), by no object, as in run15**: an upside-down ball slides down a steep (2:1) ceiling slope onto a thin line, is set on the line's far side and squeezed. Rule LINESQUASH.
**lost in a dream 146197533: third play that dies on tick 1, by no object.** The cube starts at (0, 975) in the air, 15 over blocks that an area move trigger (3006 at -255, group 194) lifts. See below.
541 plays with FRESHKEEP and LINESQUASH: 494 end as in GD (492), none worse; 44 of 44 main plays.

**Cougar Ambush 145226559 CLEARED in GD** (run17at, attempt 1, normal mode, tick 13900): 137 different levels on the lists (rated 37 of 57), 171 in all. Left without harm: the spider orb a tick sooner in GD (7932, 9112, 12925), 13602 (0.34).

**lost in a dream 146197533 kills attempt 1 on tick 1, whatever is pressed** (four plays); attempt 2 starts from the same place and lives: play it with `ladderplay --second`. Attempt 2 (run17av) died at 8.4 % (1387), squeezed by no object: rule BALLSQUEEZE.
**SAMMAN 152688999 died at 34.2 % again (run17aw, 5729)** on a new route to the same spot: LINESQUASH now holds for a ball just flipped as well.
**GRIEF 149992717, 66 %**: the route had gone by the gravity and size portals at x 35715 (y 157-174); without them the cubes run on the ceiling and never reach the teleport on the floor (36767). A two-player level: both start alike in its duals, that is right. On with `--must 35715,36090,36767`.
**Thinking Space II 119544028, 66.3 %**: off the platform's edge and one red orb, 11898 / 11924, after a jump that works on ONE tick (11805): the search with a grain of 2 had missed it.
The spider orb "a tick sooner in GD" is only the log's row: the paths agree from the next tick on in 20 of 24 cases. Dropped.
For helpers that replay a route by hand: `GD.playWorld(GD.makeWorld(...))`, as floodroute does; without it GRIEF ends at 16576.
541 plays with both rules: 494 end as in GD, none worse; 44 of 44 main plays.

**2026-12-29, a batch of five (run18): Nine Circles 4284013, Fire #4 28225110 and Poison #4 26317634 CLEARED in GD** (attempt 1, normal mode, ticks 21031, 13408, 15627): 140 different levels on the lists (gauntlets 66 of 225, demon ladder 9 of 16, rated 37 of 57, Top 1s 29), 174 in all.
**Bonus #4 28270854 died in GD at 75.9 % (9903), the simulation cleared**: a robot on falling slopes parted at 2760 and never quite came back. Five rules: BACKJOINT, DESCROBOT, TWINTOP, SLOWROBOT, LEGTIP (PHYSICS.md); the simulation now dies on GD's tick. What the cube and ball were known to do on slopes, the robot does as well.
**Ice #4 24302376 died at 41.3 % (6565)**: a ball in an orb it touches only by a corner of its turned box; GD teleports it a tick sooner, 1.3 degrees apart by then. No rule: the route was too tight, a new one from tick 6480 with another seed clears.
**GRIEF 149992717, 66 %**: triple spikes that a trigger at x 35325 slides 180 back stand at 36465-36495 when he comes: jump at 28055-28085, then at 28314-28317 into the teleport (36767), then a mini wave at 4x that wants a grain of 1.
**lost in a dream 146197533, 74 %**: the search flew over the level's roof as a UFO; on with `--must 15825,16965,17325,17595`.
541 plays with the five rules: 496 end as in GD (494), none worse; 44 of 44 main plays.

**2026-12-29: SAMMAN 152688999, Ice #4 24302376 and Bonus #4 28270854 CLEARED in GD** (run17ax, run17ay, run17az; attempt 1, normal mode, ticks 12888, 14808, 14524): 143 different levels on the lists (gauntlets 68 of 225, rated 38 of 57), 177 in all. Bonus #4 is the check on the five robot rules.
**lost in a dream 146197533 clears in the simulation**: pink pad and yellow orb at x 16818-16873, then the timed pink dash orb at 18015 (press 12925, release 13025). GD play queued (`--second`).
**GRIEF 149992717, 66 -> 74 %**: the flood had flown under the teleport at 39659 and the ship and gravity portals at 39703 (now `--must`); the ball part 40257-41355 fell to `tools/taps.js` in 26 s (taps 29942, 29968, 30027, 30082, 30105, 30176, 30248) where the flood had died everywhere.
**`tools/taps.js`** is the exact search for a short stretch: only taps that do something, on any tick (step 1), no best-of cut, only near-equal states merged (`FINE=3` merges less).
**Thinking Space II 119544028, 72 %**: in the dual from 16395 no sequence of 3-tick taps on a 3-tick step gets past 16846 (player 2, the ball, into the spike under a moving platform), whatever the dash before it. Not proof: finer steps and longer holds are untried there. A GD play of the route is queued to see whether GD parts from the simulation in the dual.
`floodroute` in a dual no longer merges ways that differ in player 2's speed, size, footing or orbs taken.

**lost in a dream 146197533 CLEARED in GD** (run17bc, attempt 2 with `--second`: attempt 1 is always killed on tick 1; normal mode, tick 15036), after run17ba died at 27.4 % (4509): the simulation let an upside-down robot fall at the joint of two climbing ceiling slopes. Rule CLIMBROBOT.
**Thinking Space II 119544028 died in GD at 9.1 % (2035, run17bb)**: a mini ball rolling up a slope steps on to a moving slope's end 4 over its feet; run16r had the same parting at 2000. Rule MINISTEP. Its dual (12397 on): every tap that does something, on a 2-tick grid, tried to the end, nothing passes 16846. But the way there bumps the flat underside of a floating slope (674 at 16650, y 570-600; tick 12518) and the simulation pushes the cube 43 up through it (SLOPEPUSH, measured for a player who STARTS in a slope). Asked GD: run17bd.
**GRIEF 149992717, 81 %** (32240): `floodroute --must` dropped every way ~560 units past a required portal, because the simulation forgets portals far behind the player. Fixed, with a test; the old dead ends at 40530 and 41917 were that.
585 plays with both rules: 536 end as in GD, one better, none worse; 44 of 44 main plays.

**Thinking Space II, run17bd: died in GD at 19.6 % (4122).** It passed the old spot at 2000. At 3804 a mini wave becomes a ball, and the turned 0.5x portal beside the ball portal is taken a tick later in GD: the upright box of the wave is still 5.1 away from it. The quarter unit gained made the ball meet a spike 300 ticks on. Rule EARLYCELL (the old mode's upright box first, then the new mode's turned one, inside one 100-unit cell); 587 plays: 538 end as in GD, none worse; 44 of 44 main plays.
OPEN there: a ball that taps on the very ticks it reaches the falling slope's end (1998) is still set on it at 2000 (3.49 up, gone at 2037); the simulation lets him fly off.

**The floodladder's batch (run18), normal mode: Crystal #4 36301959 CLEARED (14428, never parting from the simulation), Doom #3 36966088 CLEARED (15484).** 180 levels in all.
**Demon #3 27786218 died at 12.2 % (2185)**: a sinking block sets a cube still rising at 4.48 on itself, and the held button jumps again (RISELAND: the cut was 4, a guess; now 5).
**Magic #1 37269362 died at 42.9 % (8212)**, three partings, one after the other: the same landing at the foot of a slope (7440, RISELAND), a blue pad on a steep slope that goes on lifting the cube (7505, CUBECARRY), a ship taken by a climbing ceiling slope from 0.85 off (7962, SHIPREACH). With them the simulation follows the play to its death; 38427291's clear now never parts either.
**Thinking Space II, run17be, died at 27.8 % (5961)**: a mini spider beside a climbing ceiling slope was pulled down 16.5 by it in the simulation (TIPREACH). OPEN: 4962, a mini cube landing where two 1:2 slopes overlap is set 2.9 higher by us, back together 5 ticks on.
**Force #4 15619194 died at 76.6 % (13896)**, OPEN: player 2, an upright cube pushed down along a moving 45-degree ceiling slope from 13881 on, is let go at 13894 with 1.89 extra speed down, 12 from the slope's end, and is dead two ticks later with no object named. The simulation pushes it on to 13896 and lives. One sighting: the route goes round it.
OPEN, small: Demon #3's death is 3 ticks later in GD than ours (saw 183 at 2831, 265: the box's top 6.9 in it).

**Magic #1 37269362 CLEARED in GD** (run17bf, normal mode, attempt 1, 17832), on the route searched after those rules. 181 in all. Regression with RISELAND (5), CUBECARRY, SHIPREACH and TIPREACH: 593 plays, 541 end as in GD, none worse; 44 of 44 main plays.

**Second plays, same evening.** Demon #3 (run17bg) died at 90.5 % (12722, was 12.2): the ball pair's bounce (BALLPAIR) and stacked dual portals (DUALKEEP). Force #4's OPEN death at 13896 is explained: player 2 is let go where the H blocks end, its protection counts 2, 1, 0 to that very tick (HRIDE); run17bi, round it, died at 87.4 % (15753, was 76.6): a cube rising past a ceiling slope's low end (TIPUP). Thinking Space II (run17bh) died at 55.5 % (10498, was 27.8): an upside-down ship squeezed between a floor slope and two blocks (STACKFLY). The simulation now dies on GD's own tick in all three.
Regression for BALLPAIR, DUALKEEP, HRIDE: 596 plays, 544 end as in GD, none worse; 44 of 44 mains.

**Demon #3 27786218 CLEARED in GD** (run17bj, normal mode, attempt 1, 14364). 182 in all.
Regression with TIPUP and STACKFLY as well: 598 plays, 547 end as in GD, 405 never part, none worse, Thinking Space II's run17bh now on GD's tick; 44 of 44 mains.

**Force #4 15619194 CLEARED in GD** (run17bk, normal mode, attempt 1, 18340). 183 in all. OPEN, small: 16092, a cube is stood on something 0.42 higher in the simulation 7 ticks early; both stand level at 16099.

**Two faults of the search, not of the physics** (tools/floodroute.js):
- *Slipping out long before the portal it misses.* Forest #2 86517581 "reached 99.7 %" on the ground under the whole level; it had fallen off its last platform 1500 units before the first portal missed, and the tool went back only 300. It now goes back before the last inputs too: Forest #2 41 % by the real way. `tools/floodskips.js` lists flood routes with 1500+ ticks and no input (Force #3 110772842 was the other one).
- *Tap counts.* GRIEF 149992717 has a touch trigger that counts taps from x 49095: each pulls a saw 6 nearer over the teleport at 49432, the sixth turns a spike on over it, so at most 5 taps are allowed there. Another item counts every tap of the level for one trigger that asks for 4, and kept all ways apart. Counts are now compared only up to the highest number a trigger asks for, and `--item-max 2:5@49420` drops ways over a limit.
GRIEF: 88.5 % (33946) before that spot.

**GRIEF 149992717 died in GD at 19.7 % (9319), by no object** (run17bl; the simulation had it alive to 88.7 %, no parting before): a small wave diving past the tip of a 2:1 spike slope, 11.5 from its line. Rule SPIKEMINI. Extending the plain-slope rule WAVESIDE to waves flying with their gravity was tried first and is refuted: recorded waves live at 8.3 to 11.5 from plain steep slopes (406 rows). OPEN at 88.7 %: the teleport 2902 at x 49432. Its box is right (measured on our own labs), but a static camera (1914 at 49425, no duration) moves the flying band 840 units one tick before he touches it, and the wave is pushed to the new roof. Whether GD's band moves that soon is what the next play has to show.
**Force #3 110772842's 58 % was outside the level as well**: the ball was held under a 240 band and could not reach the orbs at y 435 and 495. The portal at x 4935 has Free Mode on, but lies at the height of the one before, and the simulation skipped it. Rule FREEY; the route now takes the level's own orbs and portals to x 13400.
**Forest #2 86517581: 80.9 %** by the level's own line; the cube has to climb to the UFO portal at (27195, 1469).

**Forest #2 86517581 died in GD at 17.8 % (4401)** (run17bm), first parting at 3282. Each floating platform carries a move trigger with "touch" on, in the platform's own group, so it rides 149 units above the place it was built at; as the cube comes down the platform sinks 9 in 0.2 s. The simulation tested every touch trigger where it was BUILT and never fired it. Rule TOUCHMOVE: with it the whole play is the same at every tick, and the simulation dies on GD's step (4401).

**GRIEF 149992717's stop at 88.7 % was ours:** the static camera at x 49425 has "touch" on and lies at the EXIT of the teleport (y 87), so it can only act after the wave has gone through. The simulation let every static camera act when its x is passed, although its own comment said otherwise. Rule CAMTOUCH: touched and spawned ones are triggers that act when they fire. The old route then teleports into the last ball part (89 %). 13 open levels have such cameras in the list searched so far; the camera OFFSETS (1916) that are touched or spawned are still ignored (open).

**Forest #2 86517581: 38.2 % in GD (9264)** (run17bn; watched again as run17bp with `--watch 354,356 --every 1`). Two rules came out of it, and with them the whole play is the same to its death on GD's step:
- *8878, an orb met too early.* The orb swings: +30 degrees over 2 s, then -30 while the first still runs. GD drops the first one there, the simulation added both (13 degrees apart by x 12750). Rule ROTNEW. A first guess (a turned orb is met by its unturned box) was refuted by another orb of the same play: at 8036 it is taken at 36.66 with a turned reach of 36.77, the upright one 33.
- *9130, a yellow orb under a toggle orb.* The press goes to both. "Spent with kA40 off" came from one spot in Dash, where the other orb is a dash orb. Rule TOGGLEALL.
**Force #3 110772842: 14 % in GD (4085)** (run17bo): the level lets a spiked roof down with edit area triggers (3011), which the simulation did not know. Rule AREAEDIT; it now dies on GD's step. FREEY (the ball portal at x 4935) comes later and is still unmeasured in GD.
Open levels these rules touch: about 40 with a toggle orb and another orb on one spot (kA40 off), 12 with edit area triggers (`local/ladder/run17/newrules.js`): their searches before 2026-12-29 were made without.

**Spooky #5 84330334 and Mystery #1 39113837 CLEARED in GD** (run17bq, normal mode, attempt 1, 25784 and 23332). 185 in all, gauntlets 75 of 225. OPEN, small, all heal: Spooky 6257 (a ball put on the moving stairs four ticks earlier in GD, 149.9 against 144.8) and 10068 (a ship 12.2 lower in the simulation until 11494); Mystery 678 to 3040 (a cube on moving steps, up to 0.9).
**GRIEF 149992717's last ball part: one tick.** The ball's flip at x 49883 only works on 34354, and the search kept one way of every 1.5 units and 0.67 of speed, so a press that works on one tick was merged with its neighbours and lost. At grain 1 `tools/floodroute.js` now keeps ways a quarter unit and an eighth of speed apart (`GDLM_FLOODFINE=0` = as before) and tries that early: from the same state it passes the spot in 70 s (tick 34629), before it was stuck there after 240 s (34368). The route now clears in the simulation (39748).

**Forest #2 86517581 CLEARED in GD** (run17br, normal mode, attempt 1, 23052). 186 in all, gauntlets 76 of 225. Its ending, where platforms carry the cube, goes as in the simulation. OPEN, small: 12274 (a ball stood on something 1 lower), 13783 (a cube let go 1.5 faster).
**GRIEF 149992717 died in GD at 28 % (11042)** (run17bs, no parting before): the cube walks into a spiked slope (363). Rule SPIKEWALK, the same step as GD.
**Force #3 110772842: 25 % in GD (6600)** (run17bt), so FREEY and AREAEDIT hold (it flies through the let-down roof and the ball portal at x 4935). Rule POSTROBOT, the same step as GD. OPEN: 5294, a ball lifted 9.3 on to a moving floor 9 ticks early, heals. OPEN ahead: at x 15540 no way in the simulation past a small spike 12 from the only landing, under a force block (2069; its size is right to 0.001 in four recorded cube plays).
**Treasure #3 116662608's 32 % was ours:** event triggers (rule EVENTS). A search that gains nothing at all is worth a look at what closes the way.

**Rules EVENTS, SPIKEWALK, POSTROBOT checked** (b124): 608 recorded plays, none worse, 44 of 44 main plays as in GD. Open levels whose event triggers hear more than the button, to search again: 104679338 106517747 108372523 109432148 109780665 110044659 110473393 110610038 110774310 110774330 112482571 113352688 115688378 116177905 116270632 116284799 116285414 116285912 116285948 116662608 116791791 117912123 119544028 119731730 126094460 126539075 126765939 127401310 127997391 130891319 131048791 131860273 132751236 133175713 133405788 138615726 139508889 141052363 141525782 147921736 148904112 149290595 149992717 150796567 150941693 151374505 151423673 152133917 152602754 152785177 152804326 152843973 152848796 83256789 99230232 .

**GRIEF again** (run17bu): the new way held to 11322, 28 %, then a second spiked slope: rule SPIKY45, the same step as GD.
**Force #3 again** (run17bv, normal mode): 35 % (8838). Rules FORCERANGE, ORBCELL, the slope's tip for a ball: from 5400 on every tick as in GD, the death too. The fan at x 15495 (see above) has no range: from the cube portal at x 15426 only a cube that rises at 9 to 12 gets over the spike at 15555 in the simulation, a ship made cube has 4 at most. Still open; needs a play that gets there.
**Rules SPIKY45 (b125), FORCERANGE, ORBCELL, the ball over a tip (b126) checked:** 610 recorded plays, none worse, 44 of 44 main plays as in GD.
**Force #3's fan is solved:** it was the way in, not the fan. With the force blocks' range right, the ship arrives upside down (gravity portal at x 14834), the cube goes up from the fan and passes the spike at x 15555.
A place can look shut because the player comes to it the wrong way up: check gravity, size and mode before looking for a missing rule there.

**GRIEF twice more** (run17bw, run17bx, normal mode): both die at 11552, 25.2 %: first a third spiked peak (dead 27.46 over the line: the box 1.5 into the face, for 45 degrees and 1:2 alike),
then two overlapping pink orbs (rule ORBWALK). The simulation dies on GD's tick in all four plays now.
**The search lost ways through a funnel:** a dash orb, a slot or a small portal turns thousands of ways into a few states, and the random thinning dropped them. `tools/floodroute.js` now keeps half of
its states in even shares per kind (mode, size, gravity, dash, ground, 15 units of height). Before calling a spot shut, tap it by hand (Treasure #3's dash orb at x 18172 was open all along).
**Power #5 76421638:** clears in the simulation (35 % this morning): the older saved route reached further than the search that began before it; on from its end in five steps.
**Force #3's fan at x 15495** needs the cube coming in upside down (gravity portal, ship portal at 14873).
`tools/shutplaces.js`: is a level's stop shut in our model whatever the player does (= a rule we lack), or is it the search?

**GRIEF, plays five to nine** (run17by to run17ce, normal mode): 26.7, 31.4, 31.3, 31.4, 32 %. Every death was a rule we lacked, and the simulation now ends on GD's tick (one off at most) in all of them:
a mini wave along a 2:1 thorn slope (SPIKYMINI), a wave turning ship on a block or in a thorn slope (WAVESHIP, SHIPTHORN), a wave past a slope's tip under a block (WAVETIP), an upside-down ship set on a thorn slope's end (THORNTIP).
**Power #5 76421638, two plays:** 21.3 % (run17bz), then 25.7 % (run17cb, 5919), where a spinning wheel's thorn meets the ball only at the ball's own turn: our turn was 40 degrees out. Rules OVERTAKEN, PUSHFAST, MINIUP, MINIJUMPFOOT,
then PUSHROLL, BALLFRONT, FLIPEND and the wider ROLLHELD: now 1 to 4 degrees out, dead on GD's tick. A turned thorn is met with the ball's turned box, so a wrong roll is a wrong death: `tools/gdruns.js` compares only the place, look at the turn too.
**Search over the 206 open levels finished** (`local/ladder/flood.log`). Furthest: Magic #4 93.8 %, Monday October 26th 91.6, Buzz Wave 89.2, CHAOTIC 88.5, Death #2 88.1, Project Muse 87.4, Lava #3 86.4, Mystery #4 84.3, Cursed #3 80.2 (in the simulation).
A test layout for a rule can pass because another rule covers the same spot (PADLIFT, since LIFTJUMP): switch the rule off and see the test fail before trusting it.
**Power #5, 37.7 % in GD** (run17cf, 8667): an upside-down UFO on slopes (rule UDUFO); the simulation now fits the play to its last tick.
**A search that ran out of time looked like a wall.** 166 of the 189 levels still open after the search over all of them stopped at its 90 s, with ways still going: "time" was one reason among thousands in the printout.
`tools/floodroute.js` now says "OUT OF TIME, N ways still going, no wall", and `tools/floodladder.js` carries such a level on (`--on 6`) while it gains. Read "more searching did not help" (Force #3, Treasure #3, Acid #3 above) with that in mind:
Force #3's stop at tick 10171 has open space ahead of it, and Acid #3's at 22355 is passed by one longer robot jump.
**GRIEF, 32.4 % in GD** (run17cg, 13872): the end of a thorn slope just above an upside-down ship's feet: a unit deep it dies, less and it flies on, not set on it (THORNTIP).
**Power #5, 65.5 % in GD** (run17ch, 13004, a spike): the ship was held on a floor peak while it still rose, and thrown (SHIPTIPUP); two units lower the simulation flew on.
Also from this play: a UFO climbing with the button held leaves a slope's top at once (UFOHELDOFF), an upside-down UFO goes from one ceiling slope to the next, and a ship thrown by a lift keeps its speed over the cap (LIFTSHIP).
**Acid #3 124602136 and Power #5 76421638 clear in the simulation**; both GD plays are queued (run17cj, run17ci). Acid #3 needed one longer robot jump and then 700 s of search. Force #3 went on from x 17000 to past 19600 with 900 s.
**Correction: commit 695a6d97 was not clean.** Its message says "none worse"; the test run said WORSE for Spooky #5's clear (84330334.run17bq, dead at 10303 in the simulation), and only the end of that output had been read. SHIPTIPUP met a ship that grows on a slope.
GROWTIP is the rule that was missing there, and it closes Spooky's old open parting at 10068 as well. Tested again over all 622 plays: none worse.
**GRIEF: a dead end 1000 ticks after the mistake.** Every way died at 49 % (19748), an upside-down ball in a passage built for a normal one. The route had flown past a gravity portal at x 26339. A search from before it with `--must 26339` cleared the level in the simulation (played next as run17cl).
67 of the open levels' stops go by a portal, so `tools/floodladder.js` now searches such a level once more from before that portal, which it must then take (`floodroute.js --from-x X --must X`).
**Force #3 56.7 %** in the simulation (13878), then out of the level: it goes by the gravity portal at x 20775. **Power #5 67.6 % in GD** (run17ci, 13305).
**Power #5's death at 67.6 %** (13305): the tall side of a falling slope is a wall for a ship (SHIPSIDE); the cube had that rule already. 623 plays, none worse. A new route clears in the simulation (played next as run17cm).
**Force #3 110772842 in GD: 39.4 %** (run17ck, 9779; was 35 %): an upside-down ball rolls on past a climbing ceiling slope's high end like the cube (UDBALLEXT). 625 plays, none worse, 3 more never part. In the simulation the route went to 61.9 % (15205) once sent back through the gravity portal at x 20775 it had missed; next it must take the 3x portal at x 22341. Small open partings: 1026, 2186, 2446, 3699, 4390, 4721, 5294 (all heal), 9695 (0.07: the joint of two 1:2 slopes leaves GD's ball its own speed).
**GRIEF 149992717 in GD: 38 %** (run17cl, 15610; was 32.4 %): a ship portal and a teleport on one tick both act (TPOLD). The route it played clears in the simulation before that rule.
**GRIEF 38.4 %** (run17cn, 15710): WAVEEND. **Power #5 68.3 %** (run17cm, 13422): the ship's wall starts 15 under the peak, not 17. **Acid #3 124602136: first full play, 36.8 %** (run17cj, 9247): TPSELF, a teleport that targets itself.
**The flood search had two blind spots** (tools/floodroute.js): one slow tick halved the ways kept, for good (40 of 114 searches; Force #3's ended with 47), and tick by tick a long hold is lost among thousands of ways that tap all the time (Treasure #3: "all dead" at 15408, where a robot's 16-tick jump and an orb go on). Now the number grows back when ticks are quick again, and ways are also kept by how long the button was left alone (FLOOD_CALM). Searches that ended "all dead" before this are worth another run.
DROPNEAR: a ship is thrown off a ceiling slope wherever it leaves it (Power #5, 28794068). b145: 628 plays, none worse, never part 424, 44 of 44 main plays. **`--must` of the flood takes one list with commas**: given twice, only the first counts (Force #3: its door of saws at x 23010 opens at 8 pickups, the pads at 21330-22815; the searches before 2026-12-29 did not ask for them).
**Acid #3 124602136 CLEARED in GD** (run17cq, 24268 ticks, attempt 1, normal mode; 187 in all, 153 on the lists, gauntlets 77 of 225): the second full play, after TPSELF. `--item-min 2:8@22990` of the flood drops ways short of the pickups a door needs, asked for each one where it lies (Force #3: hitting the pad is not enough, the pickup under it is narrower).
**Searches could not open doors that a count opens** (GDLM_COUNTLIVE): `playWorld` drops triggers that only move deco, and took a count (1611) calling a spawned toggle for one. Force #3's saws at x 23010 were shut in every search and open in the whole world. When a search dies at one wall whatever it does, replay its route in both worlds (`GD.makeWorld` and `GD.playWorld(w)`) first. Levels it touched (search them again): in `local/ladder/run17/countlive.txt`.
Played: GRIEF 41.1 % (run17co, WAVEDTIP), Magic #4 26.3 % (run17cp, CARRYDASH), Monday October 26th 33.1 % (run17cp, BOTHFLIP), Buzz Wave 44.8 % (run17cp: an orb and a portal under an area move with a random part, keys 238 / 240: being measured). b147: 633 plays, none worse, never part 428, 44 of 44 main plays.

**Death #2 43923301: first full play, 37.1 %** (run17cr, 5334): POSTLEVEL, UFOPOST, PUSHCELL; with them the simulation dies on GD's tick. Open: 3306 (heals). **Power #5 74.6 %** (run17cr, 14495): SLOPEHEAD; open, all heal: 4720, 7974, 8805, 9396, 13741-13869, 13881. b148: 635 plays, none worse, never part 429, 44 of 44 main plays.
**Buzz Wave 152894176, three plays, all dead at 7889**, on a spike an area trigger shifts by a "random" amount. It is not random on a first attempt: two plays agree on 182,410 readings of moved objects (being modelled: AREAVAR).
Played: GRIEF 41.1 % (run17cu, 16491; was 16490), Magic #4 26.3 % (run17cu, 5913), Force #3 47.3 % (run17cv, 11768; the simulation dies there too: a wrong route was queued), Monday October 26th 44.9 % (run17cv, 8325: never parts from the simulation, dead on a spike with a random shift).

**Buzz Wave: the simulation follows GD from the first tick to the last** (7889) with AREAVAR, the view's centre and SHRINKFLOOR. Levels with such "random" moves, to search again: 104679338, 105693414, 110772842 (Force #3), 112995381, 113352688 (Treasure #2), 137210453, 139168426, 143563955, 150404577, 150410719, 151247337, 151297066 (Monday), 151331147, 152430888, 152602754, 152685340, 152765343, 152894176.
First full plays of **CHAOTIC 151677971: 70.7 %** (run17cw, 20886) and of the patched **Death #2 43923301: 37 %** (run17cw, 5322). With PADAIRSPIN, UFOOVERTOP, POSTORDER and WAVETIPUP, CHAOTIC, Death #2 and GRIEF (run17cu) end in the simulation on GD's own tick. BIRTHDAY cleared in the simulation before only because its area heights were 2 to 6 off; now they are GD's.
A play as attempt 2 carries `attempt: 2` (play file, route file): the simulation then starts with the view where attempt 2 has it. b150: 643 plays, none worse, same ending 594 (was 583), never part 436, 44 of 44 main plays. Open: Magic #4 39853981, 5794 (run17cu): a dashing ball 0.52 over a block that is switched on that tick is set down on it (its old place, before it sank?); CHAOTIC 20217: a jump right after a toggle orb starts at full speed.

**Third batch, 2026-12-29 (run17cx), ten GD plays, no clear**: sky highway 150404577 71.3 % (29659), CHAOTIC 151677971 75.8 % (22208, was 70.7 %), Bloodlust 42584142 59.4 % (24995), Cursed #3 69487890 53 % (10968), Force #3 110772842 47.3 % (11768, on the right route now), GRIEF 149992717 47.2 % (18744, was 41.1 %), Death #2 43923301 38.6 % (5498, was 37 %), Galaxy #4 83315343 34.1 % (5355), Inferno #1 91380905 33.4 % (5360), Strange #3 99230232 0.6 % (1011).
Rules: F32Y, WARPSPAWN, UNDERRIDE, SLOPELAND, TOGGLEONE, USEDMOVED, FRESHSPIKE, PADHERE, TWOPADS, UFOFASTER (PHYSICS.md). With them the simulation dies on GD's tick in seven of the ten; not in Galaxy #4, Cursed #3 and GRIEF. b153: 653 plays, none worse, same ending 602, never part 442, 44 of 44 main plays.
No test of their own yet (the recorded plays hold them): F32Y, USEDMOVED, PADHERE, TWOPADS, WARPSPAWN, TOGGLEONE.
Open, not explained: **GRIEF 18740-18744**: an upside-down mini UFO rising (7.529 at 0.5x) over a 2:1 floor slope that climbs faster than it does dies with no object named, its box's corner 2.1 to 2.5 into the slope and still 5 from resting on it (MINIUFOHEAD's case turned over? its limit of 15 does not fit).
**Galaxy #4 5345**: a held mini cube lands in a no-auto-jump block (1813) scaled 2.37 and GD jumps; every other landing in one stays down. **Cursed #3 10886-10930**: a mini ball squeezed between two moving slopes. Routes round both exist.
F32Y: every single step fits GD's to half a unit of rounding, yet about one in 1000 falls the other way; a 32-bit 0.225 is not the reason (tried).

**Fourth batch, 2026-12-29**: SPIKY21 (GRIEF ends on GD's tick now; first written as a rule about steep slopes and rising UFOs, which made two plays of Sakupen Hell worse: the slope was one of thorns. Measure with the MOVED position of a slope, not its start), UDJOINT, UPTICKS, UDTAPMINI (Cursed #3 exact from 10888 to 10925, one tick at 10887 is 0.59 off), HEADOVER (reasoned, not seen in GD yet).
Still open in Cursed #3: 10926-10934, the ball grows to full size while squeezed between two slopes; the new route goes round it.
**Power #5 76421638**: the "wall" at 14481 was the simulation's: a cube climbing on to the next slope 0.002 under the flat top of a ceiling slope died of its head being "in" it. When every way ends at one spot, run it with no press there and look at what kills him.
**CLEARED in GD, 2026-12-29 (run17cy, attempt 1): sky highway 150404577 (41513) and Buzz Wave 152894176 (17136).**
**Inferno #1 91380905: 98.1 % in GD (14419).** At 13062 he lands on two blocks at once (27375, a line, and 27322) and GD's jump snap compares 27322 with the take-off block first; the simulation takes the later object first and so sees no snap: 1 unit apart, a wall 1357 ticks on. With that unit forced in, the simulation dies on GD's own tick. ONE sighting of the order, no rule. The way round: every press after the landing one tick later (inferno_b).
**Force #3 110772842, 23745**: after the spider pads he must run (no tap at 13975) up the slope on to the yellow pad 35; the dual's second player then starts inside the head range of that slope and dies here at 14009. Whether GD kills him there is not known: the route as it is goes to GD to see.
b155 (fourth batch, against b153): 653 plays, none worse, same ending 603, never part 442, 44 of 44 main plays.

**Fifth batch, 2026-12-29**: SLABTHROUGH, THORNUNDER (corrects WAVEUNDER: its second sighting was misread), TIPUFO, BALLOFFT, SPEEDROLL, UDPEAK (PHYSICS.md). Halloween #1's two plays and Galaxy #4's (run17cy, 55.1 %, 8456) end in the simulation on GD's tick.
b156, the first try, made nine plays worse: SPEEDROLL used the rate of the slope the ball had last rolled on, and a tick early; TIPUFO held a UFO that a ceiling slope was pushing down. A rule read off one spot is checked on every other spot of its kind first: turn by turn against GD's angle (five were enough).
**Rows of invisible triggers a way has to fly through** (Shadow #1 26949498, stuck at 66.9 %; Project Muse 31912642 has a counter with a kill switch): missing the row lets a wall of spikes, carried along 600 ahead of him, sweep back. Tell-tale: the object that ends every way is far from its place. `node tools/traprow.js <id> <route>` names the rows, `floodroute.js --gate x0:x1:y0:y1` makes them a must. Shadow #1 clears in the simulation so.
**Power #1 91791295**: at the split into two players (8607, x 13664) P2FRESH (one sighting) lets player 2 take the gravity portal player 1 has just used, and he falls into the sky at 82.7 %. Without it the same presses follow the built way and the level clears; its GD play (run17cz) decides.
**Astro 139882519** (stuck at 62.4 %): player 2's controls are off and it died on a spike whatever was pressed. A UFO portal with free mode (key 111) in dual frees BOTH of floor and roof (DUALMODEFREE): it has a road of its own at y 1125, above a floor of spikes. When a second player dies in every way, look for a corridor nobody uses. Other levels with such a portal in dual: 100080980, 107805281, 110772842, 112995381, 114281093, 130891319, 131860273 (Spider #1), 133405788 (Spider #3), 136981369, 143523624.
**Clear in the simulation, waiting for GD**: Shadow #1 26949498, Power #4 112995381 (15505), Galaxy #4 83315343 (14749), Halloween #1 75243812 (11148), Bloodlust 42584142, Power #5, GRIEF. On the way: Project Muse 31912642 99.0 % (a diagonal beam takes 3000 points at a touch: block collision 10 / 11), Treasure #3 116662608 82.7 %.
b158 (fifth batch, against b155): 657 plays, none worse, same ending 609 (was 603), never part 444, 44 of 44 main plays.
**CLEARED in GD, 2026-12-29 (run17cz, attempt 1): Inferno #1 91380905 (14968).** Open there: at 13062 a cube landing on two blocks at once is set 1 unit back (the play before died of it at 98.1 %).
Magic #4 39853981 died at 26.3 % (5913): a dashing ball is set down on a block switched on just under it (DASHON; the block was last seen higher, reaching into him); with it the simulation follows the play to the same death.
GD plays wait while any heavy job runs (tools/ladderplay.js heavyBusy): searches back to back hold the whole line. Search in the pause right after a play (local gap.sh).
**CLEARED in GD, 2026-12-29, attempt 1: Death #2 43923301 (run17cy, 14620) and Halloween #1 75243812 (run17cz, 11394).** Magic #4 39853981 clears in the simulation again (17628) with DASHON.
Rules DASHON, SECEDGE (order of blocks), BALLFOOT, UFOPOST at the slope's own end (b159, against b158): 662 plays, none worse, 3 better, same ending 616 (was 609), never part 449, 44 of 44 mains. Lava #3 28127292 died at 51 % (8905), now followed to the same tick; Strange #3 99230232 died at 38.1 % (9503).
**Shadow #1 26949498 cleared in GD, attempt 1, 2026-12-29 (run17da, 16999).** Died: Power #5 76421638 80.3 % (15553, on ground of small overlapping slopes), Galaxy #4 83315343 67.7 % (10065), CHAOTIC 151677971 76.3 % (22339), GRIEF 149992717 51.6 % (21040), Magic #4 39853981 26.3 % (5913).
Rules LIFTUFO, SINKCUT, FLYCORNER (Strange #3), FORCEMINI (GRIEF), PADAGAIN (CHAOTIC), DASHON by where the block was built (Magic #4) (b161, against b159): 667 plays, none worse, same ending 620 (was 616), never part 451, 44 of 44 mains. A first PADAGAIN without the 'other pad' part made two plays of Force #3 worse (b160) and was narrowed. Power #4 112995381 died at 80.4 % (11815).
**Monday October 26th 151297066 CLEARED** (run17da, attempt 1, 15601): 194 in all. GRIEF 149992717 died at 52 % (21293, a moved spike; followed exactly up to there), Cursed #3 69487890 at 53 % (10968, after the parting at 10927).
Rule NAJKEEP (Galaxy #4 83315343, 9852) and stop triggers that copy each record once instead of once a firing (Project Muse 31912642: one run 432 s -> 8 s, same end) (b162, against b161): 670 plays, none worse, same ending 622, never part 452, 44 of 44 mains. New routes that clear in the simulation: Strange #3, Power #5 (searched on from where GD had the player at 15200: GDLM_RESYNC), Galaxy #4.
The made-up test of GDLM_NAJFLY used a fresh press, which NAJKEEP lets jump; in the real play (37188385, 2036) a blue orb had used it. Test corrected. Discord #1 89521875 died at 73.7 % (20157), Demon #4 27728679 at 43.3 % (6597).
Lava #3 28127292: cleared in GD (run17db, attempt 1, tick 16496).
Galaxy #4 83315343: cleared in GD (run17db, attempt 1). Died: Project Muse 31912642 (877, 5 %: player 2's points), Power #5 76421638 (16191, 99.8 %: a ramp's lower corner), Strange #3 99230232 (15582, 73 %), CHAOTIC 151677971 (24007, 82.6 %: a spider reaches 3000), Mystery #4 56026863 (9096, 51 %: a sinking roof), Force #3 110772842 (11865, 47 %: player 2 walks off an edge as he is pressed).
12 rules in (PHYSICS.md, tests/gd_rules_ladder.js): full check over 686 plays, none worse, 635 end on GD's tick, 44 of 44 main plays. Strange #3 99230232 again: 16909, 81 %; Bloodlust 42584142 again: 33538, 70 %.
Strange #3 99230232 and Power #5 76421638: cleared in GD (run17dd, attempt 1 each), after free flight that stays free (FREESTAY) and a ramp's lower corner (RISEJOINT).
Batch ten (2026-12-29): ONLINE, MINIDOWN, FREESTAY, SHIPFLAT, CAPNEAR, WALLFIRST, SPEDGE2 (PHYSICS.md). Bloodlust 42584142 run17dc died at 37207 (70 %), Mystery #4 56026863 run17dd at 9096 (56 %): both explained and new routes clear in the simulation. Check b168: 691 plays, 643 same ending, 3 better, none worse; main plays 44 of 44.
Rotate triggers (2026-12-29): ROTCUT, TURNEDSLOPE (PHYSICS.md). Played: Bloodlust 42584142 run17dd died at 37913 (93 %), Mystery #4 56026863 run17dd (second play under that name) at 13970 (88 %). Check b169: 691 plays, 1 better, none worse (Mystery's log was replaced by the newer play); main plays 44 of 44.
- 2026-12-29 evening: **Bloodlust 42584142 (former Top 1), Mystery #4 56026863 and Discord #1 89521875 cleared in GD**, first attempt, 201 in all. Rules: PASTTIP (an upside-down cube past the low end of a ceiling slope is held only a unit in), WAVECREST (a big wave just past a 45-degree peak, under 5.2 over the falling line, dies), RODEDOWN (a cube made out of a ship riding a ceiling slope is held and thrown; a blue pad restarts the riding time, an orb or gravity portal does not). Check b171: 696 plays, none worse, 44 of 44 main plays. Fantasy #4 89465157 died at 96.5 % (15570): since the landing at 5730 GD is 0.199 further right; the remembered place of the turning tile he left at 5656 is the one of tick 5651, the last drawn frame (one sample). Demon #4 27728679 died at 49.5 % (7564): a flipped mini UFO, middle 1.64 under the top of a moved block, is lifted by FLY_LIFT in ours and killed in GD.
- 2026-12-29 night: **Fantasy #4 89465157 cleared in GD**, first attempt, 202 in all. Rules: TURNLAG (a place on a turning tile is remembered from where the tile was last drawn), LIFTUP (a flipped UFO sinking into a block's top edge dies, a rising one is set on it). Check b172: 699 plays, none worse, 44 of 44 main plays. tests/flip_head.js: the slope that killed the mini ship in Theory of Everything 2 (attempt 1798148304617, 9353) is 366, made of thorns; the whole attempt goes in the simulation as in GD, dead on the same tick. The test had plain slopes; on those GD catches an upside-down mini ship steered down (Sonic Wave 26681070, 4692-4700: -2.16, caught at 12.73, carried up alive). No physics change.
Demon #4 27728679 cleared in GD (run17dl, attempt 1, 15672 ticks): 203 in all, 169 on the lists, gauntlets 89 of 225. Three rules: GDLM_WAVEFALLDYN (9135), GDLM_CAPTHROW (5397, 13826; at the portal only), GDLM_HEADLATE (Power #1 91791295, 7215-7295). Check b174: 703 plays, 2 better, none worse, 44 of 44. Power #1 dies 7832 (run17dk, dl, dm); open there: 7042.
- **Power #1 91791295 cleared in GD** (run17do, attempt 1, 14644 ticks). Six rules, each with a test: GDLM_SPIDERCOYOTE, SPSHRINK, SAWFIRST, LOCKP1, DASHPAIR (Power #4's double flip at 11141: both players take the orb), P2SAMETICK (narrows P2FRESH). Check b176: 707 plays, none worse, 44/44. Two older test scenes (SPEDGE, SPEDGE2) had the spider the other way up than their evidence: put right.
- **Power #4 112995381 cleared in GD** (run17dp, attempt 1, 15744 ticks). Its route was made with two moved blocks at 10686 met the other way round (the general order is still open).

## Hand-off 2026-12-29 evening

The order of the open levels is in DIFFICULTY.md "Where Run 17 stands: start here". Here: where things are and how they are run (home PC, shared `local/`).

**One round**: play a route once in GD -> the first place where the play leaves the simulation and never comes back before the death -> a rule in `lib/physics.js` / `lib/dual.js` behind a `GDLM_` switch, with a test that fails
with the switch off (`tests/gd_rules_ladder.js`) and a row in PHYSICS.md's table -> the check over every recorded play -> a new route -> play again. Look at every other recorded spot of the same kind before believing a rule.

**Commands** (from the work tree; scripts in `local/ladder/run17/`, routes in its `keep/`):
- check: `sh local/ladder/run17/reg.sh <new name> <base name> 3` (10-13 min; last base b177; "only in" lines and "44 of 44" at the end; none may be worse).
- search: `node tools/floodroute.js c<id> --route <file> --from-tick N --grain 2 --states 3000 --secs 600 --out <file>` (`--must x`, `--gate x0:x1:y0:y1`, `--avoid`); short mends: `patch2.sh <id> <route> <old route> <out> 8 90`.
- play: put the route at `local/ladder/run17/fl/c<id>.json`, then `sh local/ladder/run17/playfl.sh play<n> <route name> "<id>:<Name>"`. It waits until GD is closed, the PC idle for 3 minutes and no heavy job runs. Every play needs a new
  route name (used up to run17dp; play lists up to play150). A search put behind `gap.sh` runs in the pause after a play.
- record a clear: `sh local/ladder/run17/rec.sh <id>.<route name>`; commit and push: `sh local/ladder/run17/push.sh "<message>" "<line for this file>"`.
- `node tools/ladderopen.js`: levels played in GD and still open, furthest first. `node tools/laddertally.js`: the count.
- helpers in `tools/ladderlab/` (newest versions in the scratch copy `~/gdlm-exp`): `offs2.js <play> <from> <eps> <max>` (partings), `endcmp.js <play> n 1` (where the simulation ends), `two.js` / `p2two.js` (player 1 / 2 tick by tick), `map.js` and `objs.js` (what stands where at a
  tick), `clrg.js id=route` (does it clear), `both.js`, `padud.js`, `dstart.js`, `fresh.js` (all recorded spots of one kind). Only in the scratch copy: `GDLM_ORDFLIP=a,b` swaps the order of two blocks (Power #4: 21552,21553).

**Routes on the PC**: Force #3 `keep/force_h.json` (over the wall with no press) and `force_i.json` (the search from there); Power #1 `pow1_u`, Power #4 `pow4_a` (both cleared); Treasure #3 `tre_x`; CHAOTIC `chao_n`, `chao_o`; GRIEF `grief_d`; Project Muse `muse_d`;
Astro `astro_c`; Magic #4 `magic4_c`.

**Partings still open, by tick** (a play leaves the simulation there; most heal): Power #1 7042; Power #4 8562, 10686; Demon #4 3309, 5785-6862; Cursed #3 3373, 10565, 10887, 10926-10934; Fantasy #4 3976, 5044, 7166, 8045; Discord #1 2133, 13247, 17054, 19064; Death #2 3306, 7536,
8478, 12501, 12834, 13984; Inferno #1 2838, 2952, 3067; Buzz Wave 8232, 9142; CHAOTIC 8141, 14864, 15257, 17327, 20218; Power #5 4720, 7974, 8805, 9396, 13741-15171; Strange #3 27-520, 11581, 11649, 11838, 17031; Spooky #5 11305, 13909; Forest #2 7590, 12274, 13783; Mystery #4 678-3040,
9114; Force #4 16092; Force #3 1026, 2186, 2446, 3699, 4390, 4721, 5294, 8895, 9176, 9695, 9857, 11327, 11388; Acid #2 9014, 10966; Acid #3 2086, 3371, 3566, 7334; Crimson Planet 6521, 8185, 13835; Magic #1 12511; Magic #2 19104, 21860; Doom #3 6144, 13493; Thinking Space II 2000, 4962,
7094, 8135; Halloween #1 6632, 6694; Galaxy #4 671, 5922; Bloodlust 19251, 28186, 30347, 34534, 35496; 93878047 17067, 17860, 19707, 19885.

**Searches left**
- The longer flood: `node tools/floodladder.js --ids $(cat local/ladder/run17/ontime.txt) --secs 240 --on 6 --jobs 2 --dir local/ladder/flood2` (22 of 159 done, goes on where it stopped).
- Free-mode dual levels, to search again with the dual rules of today: 100080980 107805281 110772842 114281093 130891319 131860273 133405788 136981369 139882519 143523624.
- Levels whose physics changed since their last search: "random" moves 104679338 105693414 113352688 137210453 139168426 143563955 150410719 151247337 151331147 152430888 152602754 152685340 152765343 152894176; event triggers `evopen.txt` (55);
  counts `countlive.txt`; force ranges 112482571 113352688; static cameras 98150072 106517747 122545424 108372523 102341639 97472588 131860273 131048791 144576348; area edits 100080980 110774310 116284799 116285414 126539075 126765939 128000865 130891319 132687104 133175713 148904112 152270145;
  touch triggers on moving groups 151163186 151677971 65044525 44062068 40638411 43908596 106517747 91446593 49941534 131860273.
- Levels with "unlink dual gravity" (new, GDLM_UNLINK): 110772842 139882519 151163186 152702190.
- **The options trigger's key 160 "unlink dual gravity"** (GDLM_UNLINK, replaces BOTHFLIP; GDLM_DSTART, unchecked in GD): Force #3's wall at 58 % is passed with no press. Check b177: 708 plays, none worse, 44/44.

**Where the work stopped (2026-12-29, 22:46 UTC); no search, play or waiting list is left running on Home.**
- **Force #3 110772842**: the search from the hands-off way over the wall (`keep/force_h.json`, which clears the wall and dies at 14443, 59.5 %) was stopped by hand after about 11 minutes, not at a wall: 4682 ways were alive at tick 17400, x 29171, 71.1 %
  (grain 2, 3000 states, cut to 1557 from tick 16688 on because the level is slow there: 260 s for the last 400 ticks). Its best route so far is `keep/force_i.json` (copy `force_i_best.json`): it lives to tick 19230, x 31742, 77.3 %, and dies there by leaving the level
  upwards ("sky"), so it may have gone past a portal: search on from well before that, not from its end. To go on, from the work tree:
  `GDLM_HEAVY_PRIORITY=high node tools/floodroute.js c110772842 --route local/ladder/run17/keep/force_i.json --from-tick 17000 --grain 2 --states 1500 --secs 1800 --out local/ladder/run17/keep/force_j.json`
- **No GD play is queued.** The first one to make: Force #3 with `force_i.json` as it is (route name run17dq, list play151; copy it to `fl/c110772842.json`). It need not clear: past tick 14009 with player 2 the same way up as player 1 proves `GDLM_DSTART`; dead there in GD
  refutes it.
- **Cursed #3 69487890, 10926** (looked at, no rule yet): a ball, just grown from mini, taps off a ceiling slope that ends at x 20010, at x 20008. In GD it then flies free for one tick (y 914.04, vy -4.278), is set on 915.000 the next tick and falls on. The simulation catches it on the floor slope 1743 (#58767,
  x 19980-20010) at x 20010.41, past that slope's end, with vy -10.667, and it stays there. The tick of the flip agrees (GD's rows show every ball tap's flip one row early: 1150 of the 1155 or so taps where both flip at the press). To find: why the ball is taken by a slope it has already passed. No single switch with SLOPE, TAP, BALL, ROLL, CSL, TIP
  or RIDE in its name, among those tried before the time was up, puts it right (`tools/ladderlab/swoff.js` tries them; it did not get through all 137).

## 2026-12-30 (branch claude/project-thread-jqx0p7)

- **Force #3 110772842 died in GD at 49.4 % (12201, run17dq, force_i.json as it was)**, before the dual at 14003: `GDLM_DSTART` is still undecided. It left the simulation at 12048: the solo portal that ends the dual before (x 19650) is
  in free mode (key 111), and the simulation gave the spider a band with a roof at 1170 all the same. Rule SOLOFREE; the simulation then ends on GD's tick. The old route from there on (force_h, force_i) rode that roof: not usable past 12048.
- **Cursed #3 69487890, 10926 explained** (no search needed for it): the falling slope does not catch a ball that falls slower than it goes down (SLOWBALL, the cube's SLOPESLOW), and on the next tick the block under the slope stops the
  ball without holding it (SLOWLAND, one spot). Both plays (run17cx, run17da) now end on GD's tick, 10968. A new route is next.
- Check b178 against b177: 708 plays, none worse, same ending 664 (was 662), never part 466, 44 of 44 mains.
- **Magic #4 39853981, why every way died at 5913**: two platforms (467, group 340) go along with the player and sink 90 from x 6615, on to small saws; the route rides the LOWER one. The way must be on top of the upper one (y about 198 at x 6625):
  search with `--gate 6625:6700:170:270` from tick 5000.
- `tools/ladderlab/watch.js <play> <tick a> <tick b> [fields]`: every write to the player's fields in those steps with the line of lib/physics.js that made it. Found both causes above in one run each: use it first on a parting.

Later the same day, 31 open plays run through today's sim (`node tools/ladderlab/lastpart.js <id.route> ...`: does it end on GD's tick, else the last parting):

- The sim goes with GD to the death, so these need a ROUTE: 59075347, 152388952, 152750722, 62995779, 149992717, 151677971, 149517742, 38655495, 27690100, 152702190, 151247337, 119550490, 91446593, 116662608, 151163186, 151919974, 143563955, 52374843, 31912642, 86407629, 119544028.
- Explained by a new rule, each on ONE play: Abyss of Darkness 49896559 (`GDLM_ROBOTTP`, now ends on GD's tick 11564), Astro 139882519 (`GDLM_SHIPLEAVE`, now with GD to 5219), Clubslide 104679338 (`GDLM_BANDSLIDEZ`, `GDLM_SLIDEPRESS`, now with GD to 7701).
- Astro's death at 5219: a spike (217, group 72, built at 7815, 924) that GD has near (7822.8, 927.8) and the sim at (7815, 936). Two area turn triggers (3007) at x 5535 move it. Wanted: a play that watches that spike.
- Still parting: Firework 75206202 (dual ball at 1749, one gravity tick after a tap), Rever Au Fond 108855943 (UFO at 3372, a second press on a slope tip), Digital Descent 37456092 (4908), Treasure #2 113352688 (6839), Death #3 43537990 (x 1.00 off from 1549).
- Path equal, death missed: Artificial Ascent 27122654 (2 ticks after a teleport, "by" a saw 815 away; `tppath.js`: 153 other teleports past hazards live, so not a sweep of the path), 152693010 (3651).
- **Magic #4 39853981, 5913 explained (the note above, "on top of the upper one", was wrong; its gate threw the right ways away)**: the two platforms (467, group 340) are a tunnel that carries the ball. It follows the player's HEIGHT
  from x 6104 to 6603 (901 locked to y), goes along with him from x 6614, sinks 90, then rises 120 from x 6794. So the height at x 6603 less that at x 6104 sets how deep the sink goes: the old route came in 7 low, on to the floor spikes.
  The pink orb a little sooner (about 5694, y 161 at x 6603) lifts the tunnel. Search with `--from-tick 5640 --gate 6600:6612:142:180`: past it in seconds. `tools/ladderlab/twotaps.js` (every one or two taps from a saved state) showed how high that orb gets.
- Sakupen Egg 58002670: `GDLM_SHIPUFO` (one play); the sim now ends on GD's tick, 9068: needs a route.
- Force #3 110772842: 61.9 % in the sim (15206, sky; passes by the mini portal at x 21390); the play of it decides `GDLM_DSTART`.
- Cursed #3 69487890: 53 % is a wall in the sim (11012). Behind it a corridor at y 930-975 from x 20190, with a blue pad on the ceiling at x 20133-20158, y 984. Off the ceiling slope that ends at x 20040 the sim throws the ball at 9.6, up past the pad; from rest it would reach the pad (y 971).
  A play that rides that slope without a tap shows GD's throw (cursed3_e, run17dr).

**2026-12-30, night (b181)**
- **Force #3 110772842 played (run17dr): died at 15233, 61.9 % by x, with GD on every tick**: `GDLM_DSTART` holds. But the route had left the level: at 13268 (x 22290) the spider teleports up through a gap in the ceiling, 3000 up, and falls on through
  empty sky. The search liked it because nothing kills there. Real progress is about 55 %. Search on from 13130 with `--avoid 22000:41000:1600:99999`. When a search ends on "sky", look where the route left (all that comes after is worth nothing).
- **Cursed #3 69487890 played (run17dr): 11142**: two rules, `GDLM_THROWNONCE` and `GDLM_BALLSLOWREACH` (one play for both); with them the sim ends on GD's tick. The wall at 11012 was ours. OPEN: at 10926 GD turns the ball on the tick it lands, just grown by the size portal;
  ours a tick later. Over all plays (`tools/ladderlab/landflip.js`) GD turns a landing ball the tick after 87 times of 92.
- **Project Muse 31912642 is a TWO-PLAYER level (header kA10) that needs both buttons**: player 2 has to earn a note at 876 (200 points) while a tap of player 1 is a miss; short of points a hidden spike under the player goes on (tick 877). `GDLM_OWN2`, events with `p2: true`; the search tries both
  buttons in every such level (`FLOOD_TWO=0` = one). From 5 % to 34.6 % in 7 minutes, slow (45 states at the end), no wall. Not played yet.
- **Magic #4 39853981: 94 % in the sim, no wall** (`magic4_h.json`); flies over the cube and UFO portals at x 15375-15675 as a wave (a gap the level leaves open; GD decides).
- `tests/gd_rules_spots.json`, 108855943 at 2061: the cut-down spot lacked the block at x 2160 that holds the ball after the slope; made again with `tools/spottest.js`.
- **Routes that had left the level** (the % by x is hollow then): Force #3 from 54.3 % on (above), CHAOTIC 151677971 from 73.2 % on (22852, x 30714: a spider teleports 2300 down to the bare ground and rolls on under the level; both its GD play at 77.6 % and the "87 %" were that).
  `floodroute.js --inside 500` drops such ways and it now says so by itself at the end (`!! OUT OF THE LEVEL`); `tools/ladderlab/ends.js` tests a route, `outscan.js` the recorded plays. The furthest plays of 22 other open levels stay inside (Treasure #3 flags only a bare intro at 2 %).
- **Force #3 goes on through the mini portal** at x 21390: a press on the floor between the two moving columns, up the shaft, the pads send him back (`--from-tick 12650 --must 21390`): `force_m.json`, 68.5 %, no wall. Without it every way dies at x 22990 (too big for the gaps there).
- **Cursed #3 clears in the sim** (`cursed3_g.json`, 20062), **Magic #4 too** (`magic4_i.json`, 17993): GD plays run17ds. The sim ends a level 50 later than GD unless `GDLM_ENDGD=1` (the search and the plays set it): a clear can look like a death at 99.9 % without it.
- **CHAOTIC 151677971 cleared in GD** (run17ds, attempt 1, 31000 ticks, 182 inputs), with the sim to the end: 172 on the lists, 206 in all. All it took was a search kept inside the level (`--inside 500`, about 6 minutes from 22600).
- **Magic #4 39853981 in GD** (run17ds): through the tunnel, died at 13546 (69.7 %, was 26 %), a big wave over the top corner of a moved ramp: WAVECREST reached to 5.2 over the falling line, he was 6.67 over. `GDLM_CRESTLINE` = 7. Next: a new route from about 13400.
- **Cursed #3 69487890 cleared in GD** (run17ds, attempt 1, 126 presses; it was at 53 %): THROWNONCE and BALLSLOWREACH gave the way on.
- **Astro 139882519 watched in GD** (run17ds, `--watch 72 --every 5`): died at 5219 again. The killer is one of a row of spikes linked by key 108; an area trigger's turn (3007) swings such a piece around its area parent (key 279, object 3802 at (7860, 960)), ours turned each spike on the spot: `GDLM_AREASWING`. Both plays now die on GD's tick.
- **Magic #4 39853981 cleared in GD** (run17dt, attempt 1 of its new route, 185 presses): over the ramp with CRESTLINE, and the gap over the cube and UFO portals at x 15375-15675 is open in GD too.
- **Force #3 inside the level to 81.8 %** (`force_q.json`): `--must 29460,30735` (the upside-down and the mini portal it kept slipping under). **Astro 38 %** (`astro_e.json`, past the swinging spikes), **Clubslide 67.6 %** (`club_b.json`), **Sakupen Egg clears** (`saku_b.json`), all open, all in the sim.
- A wide search is slow where many objects move (Force #3 at 17200: 0.26 ms a step, 3000 ways): 600-800 ways with `--grain 4` went four times as far in the same time.
- **Sakupen Egg 58002670 died at 43.3 %** (run17dt, 6254; its route is another one than the 62.5 % play): the edge between a block and a thorn slope, `GDLM_THORNEDGE`. How near players have come to thorn slopes and lived: `tools/ladderlab/thorn.js --all`.
- **GRIEF 149992717 54.2 % in GD** (run17dt, 22428, was 52 %): a TWO-PLAYER level; player 2 started wrong in our simulation: `GDLM_TWOSTART` (turned against player 1, as in any dual) and `GDLM_BTNLATE` (a button already down is not down for him). With both, every tick of both players is GD's. New tools: `p2rows.js` (player 2 beside GD's), `twostart.js`. In the sim at 60.9 % with two buttons (`grief_h.json`), no wall.
- `GDLM_DSTART` (Force #3, unchecked until now) is what sky highway shows: its options trigger with key 160 stands before its dual.
- b184: 718 plays, none worse, 44 of 44.
- **Force #3 at 92.4 %**: the controls are OFF from x 37690 (the level flies by itself), and there the sim dies on a spike at (37935, 639): so it is the sim that is wrong. Being played (run17du).
- **Force #3 played (run17du): died at 13210, 50.8 %**, on a mini spider under a sloped ceiling: `GDLM_MINISPIDER`; with it the sim is with GD through the whole spider part and dies on its tick. b185: 719 plays, none worse, 44 of 44. New route `force_v.json`, 81 %, open.
- Force #3 from x 37695 to 37980: an options trigger (key 165) takes the controls away on purpose; the sim brushes the spike at (37935, 639) by less than a unit. Needs GD's own path there.
- **Sakupen Egg played (run17du): 6701, 46.2 %**: the thorn edge mirrored, under a ceiling (same switch). Its route must take the speed portal at x 16830 (`--must 16830`): slower, every way dies at x 19500-19800.
- **Sakupen Egg played twice more**: run17dv 66.4 % (10010, `saku_f.json`): the sim lifted a mini ship onto a block at rest (`GDLM_RISEREST`). run17dw 65.4 % (9766, `saku_g.json`): a UFO grown under a ceiling slope (`GDLM_GROWNUNDER`), then steep thorns reach further for a full-size player (`GDLM_SPIKYFULL`). The sim now ends all three plays on GD's tick.
- **Force #3 played (run17dv): died at 17022, 69 %** (was 50.8 %): the sim lost a slope's throw at a gravity portal (`GDLM_TURNRIDE`); with it exact to the death.
- **Sakupen Egg played (run17dx, `saku_h.json`): 90.6 %** (13349): a robot at the top of a steep slope took a slow portal 4 ticks early in the sim (`GDLM_STILLTOP`); with it exact to the death.
- **Sakupen Egg 58002670 CLEARED in real GD (run17dy, `saku_i.json`), attempt 1 of the route, 15564 ticks**: five plays, 43 -> 46 -> 66 -> 65 -> 91 -> clear, each death one rule: `GDLM_THORNEDGE` (floor, ceiling), `GDLM_RISEREST`, `GDLM_GROWNUNDER` + `GDLM_SPIKYFULL`, `GDLM_STILLTOP`. b188: 723 plays, 2 better, none worse, 44 of 44.
- **Force #3 played again (run17dw, `force_z.json`): 17041, 69 %**: a UFO pushed up a slope took a turned 4x portal a tick early in the sim (`GDLM_UFOMOVED`); with it exact to the death. b190: 726 plays, none worse, 44 of 44. Its tilt after the spider pad (16740) is off by up to 4 degrees: OPEN.
- GRIEF must take the teleport at x 36767 (`--must 36767`); past it the level goes on at y 600-1200, and a route that flies by is out of the level at 67 %.
- Clubslide: `club_d.json` reaches x 24031, where the level takes the controls away and turns the gameplay; the simulation knows no end there. Needs a GD play.
- **Clubslide in real GD (run17dw, `club_d.json`): 84.7 %, tick 12946.** Cause: a hovering robot under a 2:1 ceiling slope with an H block (`GDLM_ROBOTDROP`).
- **Force #3 (run17dx, `force_2b.json`): 17222, 70 %.** Causes, all UFO on moving slopes: `GDLM_PADCEIL`, `UFOBEHIND`, `ENDRISE`, `UFOONTO`, `DNUFO`. The play is exact to its death now. Small tests: see below.
- **GRIEF in real GD (run17dx, `grief_l.json`, both buttons): 65.9 %, tick 28343 (was 54.2 %).** Cause: whose button counts after the dual (`GDLM_BTNSOLO`).
- A ship lifted by a block at rest (`GDLM_RISEREST`): none in 725 plays, but only Sakupen Egg has the case at all (`tools/ladderlab/restlift.js`).
- Check b192: 729 plays, none worse, 44 of 44. (b191 had one worse, 151247337.part15: `GDLM_ENDRISE` held a swing at a slope at rest; now only where the slope rises.)
- Searches on these rules: GRIEF 96.5 % (`grief_o.json`, 38203; a mini ship at half speed, search with `--grain 1`), Force #3 82.7 % (`force_3a.json`, 19412).
- **Clubslide 104679338 CLEARED in real GD (run17dx, `club_e.json`), first play of that route**: 176 on the lists, 210 in all. The controls going off at x 24031 are the end of the level: GD completes it at 16232.
- **GRIEF again 65.9 % (run17dy, 28345)**: the simulation is with GD up to there and lives on; GD kills the wave by no object two ticks after the teleport at x 36767, 685 over the roof of its band (0-300). Artificial Ascent 27122654 dies the same way (ship, 789 over its band, two ticks, both plays; its log names a saw 815 away). `node tools/ladderlab/bandout.js` lists every recorded flyer more than 40 outside its band. Why the route was there as a wave: at x 36090 a dual portal (scaled 1.68) and a cube portal stand together, and it brushed only the dual one. The teleport is meant for a cube; the wave portal comes after it (36825, y 945). Search with `--gate 36072:36108:90:180 --must 36767`. Rule: `GDLM_FAROUT`. The survey over 731 plays: only those three stay far out; the rest are back inside after 1 to 13 ticks.
- **Force #3 17359 (run17dy, `force_3b.json`)**: a spike (458) linked (108 = 641) to a piece whose parent (279) alone is in the group an area turn (3007) takes; the simulation left the piece standing. Rules: `GDLM_AREAPIECE`, and `GDLM_EDGEZOOM` (the screen edge the turn goes by moves with the zoom); it dies one step from GD's now.
- Small tests now for UFOBEHIND, ENDRISE, PADCEIL, UFOONTO, DNUFO (`tools/spottest.js --moving`: the recorded way of moved objects goes into the test) and BTNSOLO; each fails with its switch off.
- **Astro 139882519 64.4 % (run17dy, 10800; 34 % before)**: a strip that starts just inside a 100-unit line counts only once the player's middle crosses it (`GDLM_SECNEAR`); the simulation dies on GD's tick now. The route itself had already missed the teleport at x 14795 (y 1050-1140) by falling under it: search from about 10450 with `--must 14795`.
- **Check b193 (733 plays) with the four rules**: none worse, both Artificial Ascent plays now end on GD's tick, 44 of 44; 693 end as GD did. Each rule has a small case in tests/gd_rules_ladder.js that fails with its switch off. The made-up ship of the `GDLM_TPBAND` case was lifted 1000 and lived; no play had measured that and three now say it dies, so it is lifted 480.
- **Force #3 run17dz (`force_4.json`): 18459, ~76 %**, on the tick its unfinished route ends in the simulation. On from 18000 with `--must 31200`.
- **Project Muse run17dz (`muse_g.json`): 37.1 % (6147; 5 % before)**. The level is a rhythm game: notes on two lanes (y 15 and 285), a missed note's pickup takes 1000 off item 1, small pickups beside a note (y 41, 63, 237) do the same when a player is off his lane there, a loop every 0.01 s switches a spike column that rides with him on when the item is under 0. The route brushed the pickup at (6453, 41); a hit gave 200 back a tick later, and our loop looked before the pickup. Rule `GDLM_WAITLAST`. Search again from about 6050.
- **GRIEF run17dz (`grief_p.json` + `grief_q.json`, the first full route in the simulation): 66.2 % (28476)**. Through the teleport as a cube, which works; then two partings: the teleport's "redirect force" (`GDLM_TPREDIRECT`) and a 4x portal met on a slope (`GDLM_WAVEPUSH`). With both the play is GD's to its death. New search from 28230. For replays outside floodroute use `GD.run(w, ev, { asGame: true })`; without it Force #3 dies at 12491.
- **Astro 139882519, why nothing passed x 14795**: player 2's two pink pads (at 14625 and 14550) carry key 117, "reverse": he runs back for 29 ticks and follows 61 behind (`GDLM_PADREVERSE`), and he had player 1's gravity scale of 0.82 in ours (`GDLM_GRAV2`). With both the play of run17dy is GD's for both players to its death. Every search past 10600 before this was on a wrong player 2. The gravity portals 2926 at 14780-14825 are off there (toggle at 14145), so `--must 14795` was wrong too: it named one of them, not the teleport 747.
- **GRIEF's new route**: `grief_r.json` 76.4 %, `grief_s.json` 91.7 % in the simulation. **Force #3 clears in the simulation** (`force_6.json`): floodroute's "OUT OF THE LEVEL" near x 40562 is only its own `--inside` mark; the replay runs on to the end.
- **GRIEF run17ea (`grief_t.json`): 72.3 % (29927)**: a wave made ball under a block is set under it on the portal's own tick (`GDLM_WAVEBALL`, also 14116476 and 89496627); the simulation set it a tick later, 0.1 higher, and 56 ticks on it landed where GD's fell past. One press 2 ticks earlier (`grief_u.json`) clears in the simulation again.
- **Force #3 run17ea (`force_6.json`): 20076, x 35507, ~83 %**: three rules, `GDLM_ROOFPUSH` (19485), `GDLM_ORBLAG` and `GDLM_WAVEMINIORB` (20056: a pink dash orb that follows the player's height; the wave pressed just before it reached it). The scale in the mod's object log is the drawn one (orbs pulse with the music: 0.8 of 2.499), not the hit box.
- **Astro run17ea: 66.7 % (11298)**: a paused lock (`GDLM_LOCKPAUSE`) and a platform switched on round the ball (`GDLM_RAMPSAVES`). The play is GD's to its death.
- **Check b196 (739 plays) with the eight rules since b195**: none worse, 44 of 44; the three new plays end on GD's tick. Each rule has a small case in tests/gd_rules_ladder.js that fails with its switch off.
- Do not watch a big group on every tick over a whole play (`--watch 161,112 --every 1` wrote 3.5 GB for Force #3, too long to read as one text): take `--every 15`, or a small group.
- **GRIEF run17eb (`grief_u.json`): 88.6 % (33943)**: a hidden spike (8, six times as tall) at x 49433 is switched on at the SIXTH press after x 49095, either player's (touch trigger 1595 -> pickup, item 2 -> count 1611); the simulation counted player 1's only (`GDLM_TOUCHP2`). The new route may press five times there, both players together.
- **Astro run17eb (`astro_i.json`): 67.3 % (11441)**: a teleport at 10780 took the platform locked to the ball's height along in the simulation (`GDLM_LOCKTP`). With it the play is GD's to its death; `astro_i.json`'s last stretch rode a platform that is not there.
- **Force #3 run17eb (`force_8.json`): 21475, x 38645, ~91 %**: from 20966 a mini wave and then a mini swing on slopes and in a force block, none of it seen in a play before: `GDLM_WAVECEILROUND`, `GDLM_SWINGDOWNMINI`, `GDLM_SWINGDOWNOFF`, `GDLM_FORCESWING`, `GDLM_SWINGFOOT`. Now GD's to its death.
- **Check b197 (743 plays) with the seven rules since b196**: none worse, 703 end as GD did, 473 never part, 44 of 44. Each rule has a small case in tests/gd_rules_ladder.js.
- **Force #3 run17ec (`force_9.json`): 22211, x 40330 of ~41060**: a spike of a chasing set piece (groups 667 / 697 / 740 / 138), which follows the camera's height at half its rate (`GDLM_CAMLOCKY`), and the camera of free flight (`GDLM_FREECAM`); a size portal a tick early (`GDLM_SWINGLEAN`). The chaser is 1.6 off still: keep a route 5 or more away from it.
- The first check of those three made 6 plays worse. Causes, each read off the angle or the camera GD logs: the swing tilts like the ship (not the cube's turn); a static camera holds the height and the x a lock follows (`GDLM_STATICMID`, `GDLM_CAMLOCKX`); the view goes through a teleport with a player on foot (`GDLM_CAMTP`); the glide to a band is one glide (`GDLM_BANDMID`, its shape still up to 13 off). Then 744 plays, none worse, 44 of 44.
- **GRIEF 149992717**: flood from 33700 on to the end, a full route in the simulation, 39741 ticks (`keep/grief_y1.json`). One dual portal at x 14093 passed by, as before.
- **GRIEF run17ed (`grief_y1.json`): 89.3 % (34361)**: the 2902 at x 49432 brings a wave out among ball, mini and speed portals; GD meets them a tick later (`GDLM_TP2WAIT`), 1.35 further on, and a small spike (458) is hit. With the rule the play is GD's to its death (745 plays, none worse, 44 of 44). The old ending moved 2 ticks earlier from 33945 gets to 34873 (`keep/grief_z0.json`): search on from there.
- **Force #3 110772842 CLEARED in real GD (run17ed, `force_a1.json`, attempt 1, 22651 ticks)**: a new ending from 21900, far from the chaser. 177 on the lists, 211 in all. The simulation is with GD to 22410 (a UFO in the last stretch, dx 2.40, dy -1.08: OPEN). `plays.jsonl` says "sim dies 12491" for each play of this level: its recorder replays without `asGame`.
- **Astro 139882519, the wall at 11836 (69.1 %)** was ours: in a dual a cube portal with free mode (key 111) got its band back (`GDLM_DUALCUBEFREE`, from how the level is built, not yet seen in GD). Route `astro_k.json` then reaches 12205 (70.8 %).
- **Astro run17edw / run17eds (`astro_k.json`): 66.7 % (11298)**: player 2, a ball on the ceiling, meets a spike turned 45 degrees by its corner; whether it hits hangs on his turn. Found on the way: a ball's roll after it turns over goes by a gravity trigger's strength (`GDLM_ROLLGRAV`, 7,600 ticks in three levels). His own turn after the split is still some degrees off (PHYSICS.md, the row of that switch); searches go on with `GDLM_ANYTURN=1`.
- Check b202 (747 plays): 44 of 44, one worse: Astro run17ea, 11297 -> 11303, whose exact end had been two errors cancelling out.
- **Astro run17ee (`astro_o.json`): 69.0 % (11807)**, its furthest yet. The search had lost the two taps that carry player 2 between the turned spikes: where player 1 only rolls along a floor all its states were one kind, whatever player 2 did (`FLOOD_P2KIND`, tools/floodroute.js). Then two partings: 11665 (`GDLM_CTLLATE`) and the room that grows with the player in it (`GDLM_SCALESTEP`, `GDLM_SCALELAG`). With them the simulation dies on GD's tick, on GD's spike.
- **GRIEF run17ee (`grief_y3.json`, clears in the simulation at 39740): 90.1 % (34759)**: a slab bobbing beside the flipped mini UFO lifted him 3 ticks early in ours (`GDLM_PUSHTO`). With the rule the play is GD's to its death. The old ending is good still, so `floodroute.js --join` hooks the repaired lead-in back onto it: a full route in 3 minutes (`grief_w1.json`) where the search to the end took over an hour.
- `GDLM_CTLLATE` first held for every mode and broke Force #3's cleared play (a swing in the air at 21132); now a ball on the ground alone.
- **GRIEF 149992717 CLEARED in real GD (run17ef, `grief_w1.json`, the first play of that route, 39,984 ticks)**, a Top 1. 178 on the lists, 212 in all. It passes by the dual portal at x 14093, as every route of ours did. The simulation is with GD to 39741, the last ticks of the end run (a wave, dx 1.05, dy -2.09: OPEN).
- Check b204 (749 plays) with `GDLM_SCALESTEP`, `GDLM_SCALELAG`, `GDLM_CTLLATE`, `GDLM_PUSHTO`: none worse, 44 of 44; 18257585.run14 never parts now.
- **Astro run17efw (`astro_p.json`): 69.0 % (11807) again**: GD does take the flip at 11671, and the flat underside of a ramp stops him at 11691, his head 10.74 in it (`GDLM_HEADDEEP`). With the rule the simulation dies on GD's tick, on GD's spike (1730 at 15045). Every way from 11600 on (all states followed) then ends at 11805.
- Astro, why: player 1 rolls along the floor (y 735) from 10880 on and comes into the growing room under its first block; the creator's arrows go over it. A catcher (blocks and an H block, group 304, locked to his height) holds him where he is when his controls go, about 10830, if he does not take the teleport at x 14795 (run17eaw: held at y 905). Held at 905 he is too near player 2: the two balls bounce apart at 10963, in GD as in ours, and player 2 dies at 11297. The first reading, that he has to be caught higher, was WRONG: at 925 player 2's next tap is bounced back too. He has to be caught LOWER (about 790-855), at full falling speed, and there ours crushed him in the catcher. The way down to the catcher is the gap at x 14739-14798 in the deadly line at y 990.
- **Astro run17egw (`astro_v9.json`, made to ask that): real GD's catcher saves a full-speed fall** (held at 839; died 11308, 66.7 %, player 2's spike). `GDLM_RAMPDEEP` and `GDLM_RAMPPOP`: the catch and the hop after it are then GD's on every tick in both plays. With them the search goes over the block that ended every way before (11806), by the creator's arrow, to 12168.
- **Astro run17ehw / run17eiw (`astro_x.json`, the same route twice, the second to watch a pad): 68.6 % (11722)**: the way used a yellow pad that is locked to his height; in GD it is 17.13 lower, since a lock does not follow the tick the catcher sets him up (`GDLM_RAMPLOCK`; the pad is then exact on every tick watched). Open: from 11699 he rolls on a ramp that is still growing, and GD hops there (0.967 every 2-3 ticks) where ours is thrown off at 2.326.
- **Astro run17ejw (`astro_y.json`): 70.7 % (12168), its furthest yet, and GD's to the tick and the spike** (3610 at 15405,960). Every logged piece of the room near the player is within 0.6 of ours, so the room is right; squares behind him (up to 14 off in height) and some ahead (3 to 6) are not. OPEN, why it goes on for a real player: he rides the descending ramps to x 16054, drops to the one gap in the floor spikes (x 16092-16135), taps up by 16121 at the latest, and misses the square at 16219,956 by about 4 units; past it the deadly line at y 990 would be next, so this is probably not the way. Five catch heights followed with all of player 2's ways (`astro_h*.json`): 818 stops at the same 12168; 829, 842, 861 and 878 end sooner on player 2's turned spikes or the first block. Not tried: the launch off the last ramp's end without a tap (ours dips 7 and dies under the block at 16105,853).
- **Project Muse 31912642 is a rhythm game**: the spikes ride on the players and are switched on by a missed note (item 1 falls below nothing), so "all dead" at one tick means a note nobody can play. The note at x 11237 (10722) has to be HELD: a touch trigger in hold mode switches its kill zone off, a stop trigger ends that trigger once the note is held. Ours let the stopped one go on switching (`GDLM_TOUCHSTOP`, from how the level is built, not yet seen in GD): old and new trigger cancelled each other out and no way got past. Player 1 pressing at x 11115 and holding to 11262 passes it.
- **Artificial Ascent 27122654**: its old route through the teleport (`run16/push8`) carried on by the flood from 12700 clears in the simulation (`keep/art_b.json`, 23 min). **run17ek died at 25.7 % (8643) with player 1 on the simulation to the last tick: it was PLAYER 2**, 1.9 off since the dual portal at 8488. `lastpart.js` and the play's "no parting" look at player 1 only: for a death with no object in a dual, compare `p2` of the log (death `y` tells whose it is). Rule `GDLM_DUALDROP`: all 12 splits made while standing, in 11 levels, were wrong by a tick; all exact now. New route from 8440 (`art_c`).
- **Artificial Ascent run17el (`art_c.json`): 87.2 % in real GD (30154; 36.6 % before), first attempt of the new route.** It slipped under the UFO portal at 46245 by 0.03 in ours and touched it in GD, turning into a UFO beside a spike: a green orb's throw rounded a tick late (`GDLM_ORBROUND`). OPEN, both heal by themselves: 26107, a wave turned into a mini cube under a hanging ceiling slope (40467-40497) is set down 8.49 at once in ours, in GD it goes on along the slope's 45 degrees; 26474, 0.78 for a while after a blue pad.
- **Treasure #3 116662608**: `tre_x` broke at 18841 (the spider must go back down on to the pads by 18768). With the press moved (`tre_zx`) it dies at 20933; from 20560 every way ends by 21082: the ball has to hop off the first roof (peak 38925, 2467) on to the second (39075, 2497) and take the gravity portal over its tip, and hits the second roof's side instead. Next: every way for one button from 20560 (`local/tmp/treeh.js`), what speeds he can leave the first roof with.
- Check b205 (751 plays) with `GDLM_HEADDEEP`: none worse, 44 of 44. Project Muse: route to 8737 (52.0 %) in the simulation, no wall yet (`keep/muse_i.json`).
- **Artificial Ascent 27122654 CLEARED in real GD (run17eq, `art_g.json`, the first play of that route, 34,624 ticks, 2026-12-30)**, a Top 1; 36.6 % that morning. The way there, one play each: run17ek 25.7 % (`GDLM_DUALDROP`), run17el 87.2 % (`GDLM_ORBROUND`), run17em 92.2 % (31785, player 2 under a hanging tip: `GDLM_VSTAND`, `GDLM_MINIJOINT`), run17eo 96.0 % (32989, a robot head-first into a wedge's point, no object named: `GDLM_ROBOTHEAD`), run17ep 96.6 % (33165: `GDLM_ROBOTSLOW`, `GDLM_ROBOTCARRYON`, `GDLM_FARPEAK`; after them both players end on GD's tick). Left OPEN: two ships on one blue orb at the same press (33142, 0.47 in height).
- **Project Muse 31912642 run17en: 54.9 % (9097; 37.1 % before)**: a hold note missed. Player 1's button was down since 8804, the note's touch trigger was met at 9052, he let go at 9095: ours counted the release as the note's end, GD did not (`GDLM_PRESSSEEN`, one play). The later held note (x 11237, `GDLM_TOUCHSTOP`) was NOT reached, so that rule is still unseen in GD.
- **Crystal #5 36792656**: `GDLM_VSTAND` mends its old parting (20468), and the one behind it was a joint of a 1:1 and a 1:2 slope (20656, `GDLM_DNFLAT`): its cleared play now follows GD to the level's end.
- Check b209 (762 plays) with `GDLM_DUALDROP`, `GDLM_ORBROUND`, `GDLM_VSTAND`, `GDLM_MINIJOINT`, `GDLM_ROBOTHEAD`, `GDLM_DNFLAT`, `GDLM_PRESSSEEN`, `GDLM_ROBOTSLOW`, `GDLM_ROBOTCARRYON`, `GDLM_FARPEAK`: none worse, 719 end as in GD, 477 never part, 44 of 44.
- **Treasure #3 116662608 CLEARED in real GD (run17ez, `tre_aj.json`, the first play of that route, 2026-12-30)**; 10.1 % that morning, nine plays, each to its first parting, then a rule, one sighting each: run17er 12.4 % (4378: a speed portal a rotate trigger has turned by 360 degrees is met by the player's turned box, `GDLM_FULLTURN`), run17es 19.6 % (6379: a state block, object 3640, sinks the block he lands on by 6, `GDLM_STATEBLOCK`; key 51 = its group on entering, 71 on leaving, 87 = again), run17et 70.9 % (19684: a spider's landing inside a hazard block 3610 stands, `GDLM_SPIDERDMG`; first written as "never sees one", which broke three cleared plays in check b210), run17eu 76.5 % (21008). The two pointed roofs from x 38880 were NOT a wall: GD sets the mini ball on the first peak (20759, `GDLM_BALLTIPMINI`), on to the second roof (20796, `GDLM_ONROOF`), and the gravity portal on it turns him from rest (20816, `GDLM_BALLTURN`). With the six rules the simulation follows run17eu to GD's own tick.
- **Project Muse 31912642, the life bar**: item 1 is his life: +200 a note hit, 1200 at most, -1000 a note missed, dead at nothing: about five hits between two misses. The route `keep/muse_q.json` died at 10338 of that. `tools/floodroute.js --item-best 1` keeps, of two ways alike, the one with more life, and half of the kept ones by life. Hold notes (1595 with key 81) at x 9471, 10021, 11103, 11665, 12227: press after the trigger is met, hold past the note's end.
- Treasure #3, the last quarter, an upside-down mini UFO on pointed roofs: run17ev 78.7 % (21244, two rules of the ship at a peak hold for the UFO: `GDLM_FARPEAKUFO`), run17ew 87.2 % (21803, thrown off a ceiling slope faster than its top speed: `GDLM_UFODOWNOVER`; 21252, a flap at a peak at top speed: `GDLM_UFOPEAKFLAP`), run17ex 87.2 % and run17ey 87.1 % (21799 and 21782, a flap does not take it off the slope: `GDLM_UDUFOFLAP`, two sightings), then clear. Left OPEN: 21250, GD has the UFO 0.24 lower for one tick at the far side of the peak (heals itself the tick after).
- How it went that fast: play the route, take the first parting, cut the spot out as a small world (a few slopes, the player's state from the log), run it with every `GDLM_` switch at 0 in turn: the one that changes the result is the rule to look at. Often the rule was there already for another mode or size (`GDLM_BALLTIPMINI`, `GDLM_FARPEAKUFO`, `GDLM_UFODOWNOVER`, `GDLM_UFOPEAKFLAP`).
- Check b211 (771 plays) with `GDLM_FULLTURN`, `GDLM_STATEBLOCK`, `GDLM_SPIDERDMG`, `GDLM_BALLTIPMINI`, `GDLM_ONROOF`, `GDLM_BALLTURN`, `GDLM_FARPEAKUFO`, `GDLM_UFODOWNOVER`, `GDLM_UFOPEAKFLAP`, `GDLM_UDUFOFLAP`: every old play ends as before, 728 end as in GD, 479 never part, 44 of 44; one (137210453.run15) parted a tick sooner (7733), `GDLM_FARPEAKUFO` narrowed for it afterwards: that play and Treasure's nine run again, not all.
- `GDLM_UDUFOFLAP` broke two of our own levels (GDLM 99 ThumperJumper, dead at 6938 in the simulation), found by `tests/saved_routes.js` after the push. Played once from its file: GD clears it; the speed held on the slope was right (-2, full size too), the throw at the end was missing when the flap's own speed takes it past the end (`GDLM_UDUFOOFF`, 6628: -4.628). Two parts of one lesson: run `tests/saved_routes.js` before each push, and play one of our OWN levels when a rule changes it (from its file, `tools/probe.js play file:<level> --events <route> --launch`).
- `tests/saved_routes.js` in a work tree whose `local/` is linked to the PC's: 16 of 114 fail; in one without `local/` (as in the cloud): 13, the known ones. The other three (cube timings, Hellgate full, sunny streets) have older routes in the PC's `local/`, which win over `viewer/routes.jsonl`. To compare with main: `git worktree add --detach <scratch> origin/main`, copy `lib/*.js` in, run it there.
- Check b212 found the first form of `GDLM_UDUFOOFF` too wide (8660411.run17ac and 110772842.run17dw worse: a UFO that flaps OFF the slope gets no throw), narrowed; b213 (771 plays) with it and `GDLM_TOUCHONCE`: none worse than b211, one better (137210453.run15), 44 of 44; our own saved routes as on main (13 known).
- Project Muse 31912642, why its hold notes never worked: they lie in player 2's lane (judge boxes at y 285), and player 2's press was counted in both players' steps, so the note's group went off and on again at once (`GDLM_TOUCHONCE`; the test plays it). Held by player 2 from 9060 to 9140 the first one (x 9471) gives +200 and no miss; player 1 must stay down there (boxes at y 63 cost 1000). `keep/muse_s.json` = the route to there, UNMEASURED in GD.
- **Project Muse 31912642 CLEARED in real GD (run17fa, `muse_u.json`, the first play of that route, 2026-12-30)**; 37 % on 2026-12-29, 54.9 % this afternoon. The held notes were the key (`GDLM_TOUCHONCE`): the clear fits that fix and `GDLM_TOUCHSTOP`, but does not prove them: the log has no life bar, and with 6400 of life one missed hold would not have ended the play. The way from 9150 to the end (7400 ticks) came from the new `tools/rhythmroute.js` in 10 min: taps and holds for each player every 8 ticks, 60 states, most life first; the flood search stood still at 9159 (3460 steps a second there). Parting left: 12091, a ship 0.41 lower in GD, heals itself.
- **Thinking Space II 119544028, run17fb (2026-12-30): died in GD at 60.3 % (11096, was 51.4 %).** Two partings on the way, three rules, each ONE sighting: a mini UFO slides down a steep slope however fast (`GDLM_UFOSLIDE`, 10829) and on past its end (`GDLM_DNMINI`, 10837), and a rising UFO is lifted onto a rising line from a little deeper (`GDLM_RISEREACH`, 10985). The simulation then follows GD to its death. Check b214 (773 plays): none worse, 44 of 44.
- The next route (`tsp_e.json`) passes 11096 and joins the old one at 10900; in the simulation every way still ends at 12598 (x 16832, the dual from 12397).
- **Thinking Space II, run17fc (`tsp_e.json`): died in GD at 70.6 % (12481).** Player 1 matches GD all the way; the parting is player 2's (`lastpart.js` looks at player 1 only: `with GD` and yet a death at another tick = look at player 2). Rule `GDLM_VALLEYHIDE`: the simulation then dies on GD's tick at GD's block. The dual from 12397 plays differently with it, so the old "no way past 12598 / 16846" has to be searched again.
- Check b215 (774 plays, with `GDLM_VALLEYHIDE`): none worse than b214, 44 of 44; our own saved routes as on main (13 known).
- **How Thinking Space II's dual (16395-16940) may be meant**, a first reading of the layout, NOT borne out (player 1 cannot get up there, see OPEN below): player 1 comes out a cube, player 2 a ball falling up. Both take the ONE green orb at 16575,560 late (tick 12470-12482), go up to the ceiling at 648 and hop its thorns at 16857 into the solo portal (16927, y 610-652). Player 2 reaches the orb only when it rode the ceiling slope long enough before (the throw = ride ticks / 24): the older entry misses by 3-4, entries with the last taps at 12334-12339 dip to 560-586.
- Scratch work trees for `tests/saved_routes.js`: remove only your own (`git worktree remove <path>`), never `git worktree prune`: it works on every session's trees.
- Played as run17fd (tsp_g): 71.1 %, 12541, the simulation goes with GD to the end, green orb's throw for a mini cube included (-8.984): a ROUTE is missing, no rule.
- Thinking Space II's dual, why cube + ball cannot do it: a mini cube's jump tops out at y 561, off the orb it must still clear block 329 (16596-16618, top 525), and is then at 534 at x 16713, where spike 1732@16725 needs 541. Ball + ball (from 12357 on) turns into cube + ball within a few ticks.
- OPEN: player 1 alone, from all 848 entries found, dies by 12598 at the latest (2-tick grid). Guess tested and WRONG: "the dual portal 286 and the cube portal 12 lie on one spot, so both are meant as cubes": with player 2 made a cube by hand (one flood of 5000 states, 4 entries) every way ends at 12598 too. A real entry with both as cubes is out of reach anyway: the lowest way to the box's left edge is y 618.6, it takes under 611.8. Not tried: a much earlier fork (before 11994), a cube that goes by the ball portal at 15660.
- **Portal #2 62995779, run17fe (`por_b.json`): 64 % (12499), was 54.7 %.** The way on past 10889 was there: `floodroute` from 10560 in 16 min. Parted at 12266: `GDLM_MODEHERE`, `GDLM_CUBESTANDS`; with them the simulation dies on GD's tick.
- **Abyss of Darkness 49896559:** the simulation agreed with GD to its death at 11563 (38.7 %); the drop onto the pads at 13935 just has to come 3-13 ticks earlier (press 11331-11342) for the robot to clear spike 217@14175 behind the teleport. Three floods with up to 7500 states had said "all dead" there: a hand-made scan of one press found it. When every way dies on one tick, scan the last presses by hand (`hand.js`: press tick x hold).
- **Portal #2 62995779 CLEARED in real GD** (run17ff, attempt 1, tick 20891; `por_c.json`): 12 min of flood from 12230 with the two rules above.
- **Abyss of Darkness, run17fg (`aby_d.json`): 44 % (13202)**, was 38.7 %. A cube lands on the tick a ball portal takes it: `GDLM_BALLSTANDS`; the simulation then dies on GD's tick.
- **Tartarus 59075347, run17fh (`tar_a.json`, the flood's old route, never played before): 35.1 % (6911)**, was 32.7 %. An upside-down UFO on a slope and a tilted size portal: `GDLM_UFOOWNBOX`, `GDLM_UFOOFFMAX`; the simulation then dies on GD's tick.
- **The flood threw ways away in every two-player part (mended 2026-12-30, `FLOOD_P2FINE`):** tick by tick, player 1's height and speed were compared to 0.25 and 1/8, player 2's to 2 units and 2/3. Where player 1's buttons do nothing (a spider in the air), all of player 2's orb timings were one way: 12 ways left, "all dead" at Abyss 15867 with any number of states. A small search by hand through the dual found the way (orb early, the ledge at 264, the teleport to the ceiling's pad, over the sinking saw); `ft2.js` followed it through the flood and showed the tick it was dropped. The same death counts with 3000 and 7500 states are the sign of this kind of fault. "All dead" verdicts in duals from before this (Astro, Thinking Space II, others in this file) have to be tried again.
- The rule for the fresh ball does not hold on a floor that rises under the cube (76421638, 4641: GD has him off the ground there); b217 showed it, `GDLM_BALLSTANDS` leaves it out.

## Hand-off 2026-12-31

No search and no GD play is left running on Home, and nothing is queued. 182 on the lists are clear (216 in all). Last check over all plays: b218 (779 plays, none worse, 44 of 44 mains). Main has everything up to 8700a5a0.
Where a number below is a real GD play it says GD; "sim" = only in the simulation.

**Do first: the flood was mended on 2026-12-30 (`FLOOD_P2FINE`), so every "all dead" in a two-player part from before has to be tried again.**

**Open levels, in order** (routes: `local/ladder/run17/keep/`):
1. **Abyss of Darkness 49896559**: GD 44 % (13202, run17fg), the simulation dies on GD's tick with `GDLM_BALLSTANDS`. `aby_g.json` lives in the sim to 23201, x 27901, 76 % (the search was stopped by hand, 1952 ways alive, no wall). It has not been played since 44 %.
   Two ways on, the first is better value: play `aby_g.json` as it is (route name run17fi, play 218), or search on: `--route aby_g.json --from-tick 23000`.
2. **Tartarus 59075347**: GD 35.1 % (6911, run17fh), the simulation dies on GD's tick with `GDLM_UFOOWNBOX` and `GDLM_UFOOFFMAX`. `tar_b.json` lives in the sim to 10475, x 15485, about 54 % (old flood, stopped by hand). On: `--from-tick 10300 --out tar_c.json`. A dual follows (its old search died there on player 2).
3. **Thinking Space II 119544028**: GD 71.1 % (12541, run17fd), simulation the same. In its dual from 12380 no way on was found, but only with the old flood and with small scans by hand; NOT tried with the mended one: `--route tsp_g.json --from-tick 11900 --out tsp_h.json`.
4. **Astro 139882519**: GD 70.7 % (12168, run17ejw), simulation the same; also a dual, also only the old flood: `--route astro_y.json --from-tick 11900 --out astro_z.json` (its earlier searches ran with `GDLM_ANYTURN=1`).
5. **Stopped in a two-player part by the old flood** (`local/ladder/flood/c<id>.json` and `.log`; sim % at the stop): Haunted #2 110398067 (48.2), 83313115 (39.8), Water #3 81764520 (33.4), Plasma Pulse Finale 38655495 (14.4, GD 14.4), 133405788 (11.8), Firework 75206202 (11.5, GD 6.1).
   (Of the 11 such logs, Power #1, Power #4, Bloodlust and Halloween #1 are cleared since, and Astro is no. 4 above.) The free-mode duals listed under "Searches left" in the hand-off of 2026-12-29 belong here as well.
6. **The rest, played once and open**: `node tools/ladderopen.js` (26 levels, furthest first). Play a half-way route once before searching long: Tartarus's flood route had lain unplayed and gave a parting at once.
7. The longer flood over 159 levels (`tools/floodladder.js`, 22 done), then gauntlets 61-128.

**Commands** (work tree `~/gdlm-om045w`, branch `claude/project-thread-jqx0p7`; K = `local/ladder/run17/keep`):
- search: `GDLM_HEAVY_PRIORITY=high nice node tools/floodroute.js c<id> --route $K/<in>.json --from-tick N --grain 1 --states 3000 --secs 1500 --inside 500 --out $K/<out>.json` (it writes its best route every 400 ticks, so it can be stopped). It runs from pinned code, so `lib/` may be edited meanwhile.
- play: `sh local/ladder/run17/prof/pl.sh <id> "<name>" <route file in keep, no .json> <play number> <route name>`, then `echo <id>.<route name> >> local/ladder/run16/ladder_ids.txt`. Next free: play 218, run17fi. It waits for GD closed, PC idle for 3 minutes and no heavy job. It ends its own flood searches on that id first.
- where a play parts: `node tools/ladderlab/lastpart.js <id>.<route>`; tick by tick `node local/ladder/run17/prof/vs.js <id>.<route> <from> <to>`; player 2 `prof/p2vs.js`.
- check: `sh local/ladder/run17/reg.sh b219 b218 2` (10-20 min; at most one search beside it, 16 GB). It reads the live `lib/`: do not edit `lib/` while it runs. Any "WORSE" line: find the rule with its switch at 0.
- a clear: `sh local/ladder/run17/rec.sh <id>.<route>`, then `node tools/laddertally.js` and the count in DIFFICULTY.md.
- push: merge `origin/main`; `gd_rules_ladder`, `gd_rules_mains`, `fast_states`, `floodroute`, `no_claude_links` in `tests/`; **`node tests/saved_routes.js` before every push**, once on main's and once on your `lib/` in a scratch tree (the same 13 of 114 fail on both; compare sorted, the order differs; run in the work tree itself, with the PC's `local/` linked, it lists 16: cube timings, Hellgate full and Sunny Streets as well, the same 16 with the five rules of 2026-12-30 switched off, so compare like with like);
  then commit and `git push origin HEAD:<branch>`. `tools/ladderlab/push.sh "<message>" "<line>"` does the tally line, commit and push to the branch checked out, but its pattern still says "Top 1s .. of 44" where DIFFICULTY.md now says 47, so it stops at its assert until that is changed; it runs no tests.
- helper scripts (this run's scratch, not in git): `local/ladder/run17/prof/` -- `end.js` (where a route ends), `tr.js`, `pieces.js`, `near.js` (moved objects at a tick), `orbs.js`, `cut.js` (a spot as a small world, every switch turned off in turn), `ab5.js` (a small full search from one state), `ft2.js` (follow a known way through the flood). Some have a level's id written in.
- Never `git worktree prune` (it acts on every session's trees); remove a scratch tree by name.

**Open in the physics**: Fire #1 2859 and Lava #2 13039 (a tilted speed portal, maybe `GDLM_FULLTURN`); two ships on one blue orb (33142, 0.47 off); GRIEF's last ticks; Force #3's last stretch; a scaled room 0.3-0.6 off; Treasure #3 21250; Project Muse 12091; ThumperJumper 9817 on; Thinking Space II 4962;
Portal #2 4659 (a turning platform, 0.36, heals); a spider turned into a cube by a portal on the BARE ground starts its jump 1.5 low in ours (unmeasured); older ones in the hand-off of 2026-12-29. Resting on ONE play each: `GDLM_MODEHERE`, `GDLM_UFOOWNBOX`, `GDLM_UFOOFFMAX`, the instant press after `GDLM_CUBESTANDS` and `GDLM_BALLSTANDS`.

## 2026-12-31, day (branch claude/project-thread-70miq0)

- **Abyss of Darkness 49896559**: `aby_g.json` in GD (run17fi): 51.6 % (15858; 44 % before). The simulation had it alive to 76 % only as a recorded play: a spider pressed on the tick he met a size portal, `GDLM_SIZEHERE`. It now dies one tick before GD. Left: at 13888 a UFO portal met a tick after growing, GD 1.50 lower under the roof (375.00, ours 376.50), heals at 14059.
- **Tartarus 59075347**: `tar_b.json` in GD (run17fj): tick 9039 (6911 before), in the dual. Four rules, `GDLM_P2FRESHORB`, `GDLM_LINKHOLD`, `GDLM_LINKHOLD2`, `GDLM_TPTWO` (first written as TPMID from one ball, mended by the next play); with them no parting is left for either player, and it dies a tick after GD.
- Six test runs beside a search and a replay check of three parts left 4 MB free: `tools/ladderlab/checks.sh` runs the checks before a push side by side and starts each one only with 2.2 GB free. A part of the replay check takes up to 2.4 GB: two at once beside a search.
- Check b219: 781 plays, none worse, 44 of 44 mains; Fexty 25449475.run16k now goes with GD from start to end (`GDLM_LINKHOLD` and `GDLM_LINKHOLD2`, so those two rest on two plays).
- **Both searched on and played again**: Abyss `aby_h1.json` (run18a) 57.4 % in GD (17372), three rules from there, `GDLM_VLINE`, `GDLM_WAVEUDTIP`, `GDLM_WAVEUDROUND`; Tartarus `tar_c1.json` (run18b) 48.5 % (9034), `GDLM_TPTWO`. Both plays now go with GD to their end.
- **Tartarus, a route through the whole level in the simulation** (`tar_d.json`, 20848 ticks, 11 minutes of search from 8900): in GD (run18c) it died at 9131, 48.9 %, in the same dual. `GDLM_HEADEDGE`; the play then goes with GD to its end. A search over all GD logs for one event (`local/ladder/run18/headedge.js`, about 1 minute in 4 parts over 2.8 GB) showed how long GD's flag stays up.
- Check b220 (`TPTWO`, `VLINE`, `WAVEUDTIP`, `WAVEUDROUND`): 784 plays, none worse, 44 of 44 mains. A search takes up to 2.1 GB and a replay part 2 GB: a search and two parts left 164 MB, so replay parts run with no big search beside them.
- **Both levels have a full route in the simulation** (`tar_e.json` 20845 ticks, `aby_j.json` 29923), played in GD: Tartarus 60.3 % (run18d, 12289), Abyss 57.6 % (run18e, 17451). `GDLM_LINKTAP` and `GDLM_WAVEUDTOP` from there; all four plays of the day then go with GD to their end.
- Counted over all GD logs (`local/ladder/run18/rolloff.js`): a ball that rolls off a ledge the right way up loses GD's on-ground flag at once outside a dual (793 of 797; the other 4 are the band-edge case) and upside down keeps it 15 ticks (322); in a dual where the two are turned against each other both keep it 15 ticks. The simulation had this already.
- **Both played again:** Tartarus 64.6 % (run18f, 13443, new full route in the simulation `tar_f.json`), Abyss 59.6 % (run18g, 17994, `aby_k.json` to 96 %). `GDLM_EDGE32` and `GDLM_RAMPEND` from there. `GDLM_HEADEDGE` narrowed: it broke 23262780.run16l at the level's own ground.
- **Open, Abyss 17983-17994:** the ship passes the saw 1703 at 21779, 375 (groups 814, 55, 83; its move trigger is at x 21795) 5.69-7.06 from its middle and dies of it only at 17994, radius 7.14. The lab says the radius is right, so the saw is somewhere else or not asked yet: watch group 814 in the next play. Ours dies 11 ticks early.
- Open, Abyss 13888: a mini spider grows under the roof and is made a UFO a tick later: GD 375.00, ours 376.50; heals.
- Replay check b222: 788 plays, none worse, 7 more never part from GD (GRIEF 149992717 by `GDLM_EDGE32`, 75214901 by `GDLM_RAMPEND`); main levels 44 of 44.
- **Tartarus 59075347 CLEARED in GD** (run18h, play 227, 21091 ticks, 739 inputs). Nine plays since 2026-12-28.
- Abyss: 72.5 % (run18i, x 26536), then 72.2 % (run18j, 21794). `GDLM_DASHSTALE` and `GDLM_THROWN` from there; both plays then go with GD to the end, two ticks and none apart. The odd saw of run18g sits at its built spot in GD's own log (group 814 watched), so why the ship lived beside it is still open.
- `tools/ladderplay.js` said "sim dies 17946" on a route that clears: it replayed without `asGame` (a spider's press a tick earlier). Mended; only its status line was wrong.
- Open, both heal: a ship made mini on a ceiling slope is set down the slope once more (Abyss 18097, 2.62), a mini ship comes off a ceiling slope under a flat block and GD holds it at the block with vy 0 (18143-18149).
- Replay checks b223 and b224: 791 plays, none worse; main levels 44 of 44.
- **Abyss: 94.4 % in GD** (run18k, play 230, x 34540). Player 1 goes with GD to the end; player 2 took a red orb on the tick of its ship portal (`GDLM_ORBBEFORE`).
- Open: saws kill our ship earlier than GD's (Abyss 17983 -> 17994, 21898 -> 21900, 28535 -> 28539; also 149992717, 73667628, 0.2 deep). No one radius fits, no trigger aims at the saws then, and it does not go with the ticks since the mode change (`local/ladder/run18/sawage.js`). Ours is only the stricter.
- **Abyss of Darkness 49896559 CLEARED in GD** (run18l, play 231, 30167 ticks).
- **Thinking Space II 119544028, why its dual is shut** (simulation, 12395 on; `local/ladder/run18/tsp*.js`): the mended flood stops at 12597 too. Entered with gravity down, player 1 is the cube on the lower platform, and its dip after the green orb (40 units) cannot clear both the block at 16608 (orb at x 16581 or later) and the spike at 16726 (orb at 16577 or sooner). Entered upside down the roles swap and the ball's dip is 31; the platform before the portal (16200-16315) looks made for that, the route flies over it. No way in with gravity up found yet: off the platform nearly all die on a spike at 16302,562. Next: that spike.
- Replay check b225: 792 plays, none worse; main levels 44 of 44.
- **Thinking Space II 119544028, the shut dual was ours** (run18m, play 232, a test route taken straight at the "wall"): GD stops the cube's head on the block at 16608 and lets it live, 21 ticks after its green orb; it then clears the spike at 16726 too and dies at 12609 (70.7 %). `GDLM_FLIPSAFE`: the simulation goes as GD to that death for both players. No upside-down way in is needed (the note above was wrong). The search is through the dual after that; next: the teleport 747 at x 17806, y 601-691, has to be taken (all who go by it die on the spikes at 17924-17933).
- **Astro 139882519, every way dies at 12168 or sooner** (mended flood, 5 min): from the flip at 12070 the ball rises into the spikes 3610 at 16190-16220; the floor's spike row 1730 kills every later tap, and no orb, pad or portal lies there. Without that row it still hits 3610. The parts there turn and move with groups 301 / 302 / 357: a GD play that logs group 357 (run18n) says whether they stand where ours do.
- Replay check b226: 794 plays, none worse; main levels 44 of 44.
- **Thinking Space II 119544028: 76.3 % in GD** (run18o, play 234, 13077; 71.1 % before). After the solo portal player 1 goes on from player 2's place with his own memory: the teleport at x 17806 takes him again (`GDLM_SOLOUSED`). With it the simulation goes as GD to the death for the whole play. Before the rule `tsp_l.json` cleared in the simulation, by the wrong way after 13022; the search goes on from 13000 (`tsp_m`).
- **tools/floodroute.js, two mends:** a portal only player 2 takes counts as taken (it had made the teleport at 17806 a must and thrown every way away), and a start past the route's end on today's rules is refused. The six old routes of the two-player levels end elsewhere now: Haunted #2 110398067 at 7654 (22 %), 133405788 at 3639, Firework 75206202 at 2258: start with `--back 300`.
- **Astro 139882519** (run18n, group 357 watched): the 36 colliding pieces of the room are within 0.75 of ours. The search from 11250 ends at 12168 as well. The room is right, the way in is not.
- Replay check b227: 796 plays, none worse; main levels 44 of 44.
- **Thinking Space II: 80.7 % in GD** (run18p, play 235, 13513; 76.3 % before), the simulation as GD on every tick from 13000 to the death. It died over a 1:2 spiked slope (1718) at 9.649 from its line where our cut was 9.555; the nearest that lived is 9.663 (37398911): the cut is 9.655 now (`GDLM_SPIKYDIVE`).
- **How to read a death row:** GD's log ends with the tick row BEFORE the killing move (46 of 48 plays: our death is one row further). A distance measured on GD's last row is one move too far from the thing that kills; take the next position. I had first read 10.85 for the slope above and written a rule too many.
- **Water #3 81764520** (run18q, play 236, 12939, half-way route): an upside-down ship a steep ceiling slope pushes down to its band's floor lies there at 0; we threw it off every other tick (`GDLM_EDGESTAY`). As GD to the end with it. The search had gone from 33.4 to 45 % in the simulation on the wrong rule; it goes on from 12600.
- **Haunted #2 110398067** (run18r, play 237, 7662, half-way route): a toggle orb calls group 15 with a gravity trigger (0.3) and a time warp (0.75) in it. We followed the first a tick late and the second not at all (`GDLM_RINGGRAV`, `GDLM_WARPCALL`, `GDLM_WARPROUND`). As GD on every tick to the death with them.
- Helpers used (`local/ladder/run18/`): `part.js <id.route> [from]` first lasting parting with what each took; `whop2.js` which line writes player 2's y and speed.
- Replay check b228: 799 plays, none worse; main levels 44 of 44.
- **Thinking Space II: 91.1 % in GD** (run18s, play 238, 14908; 80.7 % before). A mini wave pressed 3.0004 from a blue orb's box: GD does not take it, we did (10 x 10 box for upright orbs). It has its own 6 x 6 box for them too (`GDLM_MINIORBBOX`); the case that spoke for 10 x 10 was a yellow orb, which does nothing to a wave. The simulation as GD from 13000 to the death with it.
- **Haunted #2: 36.1 % in GD** (run18t, play 239, 11051; run18r had 7662). Two things: a teleport a toggle orb switches on takes him in the orb's own tick (`GDLM_RINGTELE`), and a cube that comes up under the low end of a ceiling slope falling the way it runs dies there (`GDLM_HEADEND`, one death). As GD to the death with both. The search before them stopped at 13949 in a spider part (47.9 %), on a route that is dead at 11051 now.
- **THINKING SPACE II 119544028 CLEARED IN GD** (run18u, play 240, 16829, 863 inputs, 2026-12-31 17:20 UTC). 14 GD plays up to the clear, the first on 2026-12-28 08:03 UTC; logged jobs at least 219 minutes, 180 of them flood. On its last day 71.1 -> 76.3 -> 80.7 -> 91.1 % -> clear: each play named one wrong rule, each search only redid the part after it (`--join` to the old route).
- Replay check b229: 801 plays, none worse; main levels 44 of 44.
