# Community levels played in real GD: run16, stop16

Written by `tools/ladderrunmd.js`. The plays, tick by tick: `gdruns/<id>.<route>.tsv.gz`. dx, dy = simulation minus game, in units.
Same ending = both clear, or both die within 2 ticks. A gap that grows slowly is not a parting (`tools/gdruns.js` calls it a drift).

## run16: 2 plays, 0 cleared in GD, 2 died

| id | name | GD | simulation | first parting (mode, dx, dy) | same ending |
|---|---|---|---|---|---|
| 91791295 | Power #1 | died 54.4 %, tick 7832 | clears | none | NO |
| 63521554 | Power #2 | died 69.7 %, tick 13725 | clears | tick 1695, cube, 0, -6.64 | NO |

## stop16: 5 plays, 0 cleared in GD, 5 died

| id | name | GD | simulation | first parting (mode, dx, dy) | same ending |
|---|---|---|---|---|---|
| 76421638 | Power #5 | died 6.7 %, tick 1537 | dies, tick 22845 | tick 853, cube, 0, -4.19 | NO |
| 112995381 | Power #4 | died 47 %, tick 7417 | dies, tick 7418 | tick 5652, ufo, 0, -0.38 | yes |
| 113352688 | Treasure #2 | died 23.4 %, tick 6835 | dies, tick 6840 | tick 3185, ball, 0, -66.62 | NO |
| 91446593 | Treasure #4 | died 5.1 %, tick 917 | dies, tick 1989 | tick 176, cube, 0, 2.34 | NO |
| 116662608 | Treasure #3 | died 5.6 %, tick 2514 | dies, tick 2285 | tick 486, cube, 0, 1.75 | NO |

## Solver, gauntlet levels from number 31 (15 minute cap)

2 of 19 clear in the simulation (a simulation clear is not a GD clear: the table above says what GD did).

| id | name | simulation | stopped by | tick, mode, reason | beamroute --back 600 |
|---|---|---|---|---|---|
| 81764520 | Water #3 | stops at 51.7 %, block 1154.5 | spike | 19828, ship, spike | not finished |
| 92971865 | Water #5 | stops at 6.7 %, block 146.8 | the cap | 3205, cube, spike | SEARCH: 13.6% -> 14.0% (local\tmp\beam_c92971865.json) |
| 108372523 | Haunted #3 | stops at 32.5 %, block 493.3 | spike | 8147, cube, spike | not finished |
| 110398067 | Haunted #2 | stops at 12 %, block 149.7 | the cap | 4296, robot, spike | SEARCH: 1.4% -> 8.7% (local\tmp\beam_c110398067.json) |
| 128992032 | Acid #1 | stops at 67.2 %, block 853.6 | saw | 10229, spider, block (saved route, at 43.7 %) | not finished |
| 70511594 | Haunted #4 | stops at 19.3 %, block 325.4 | the cap | 8613, cube, spike (saved route, at 20.6 %) | SEARCH: 20.6% -> 22.1% (local\tmp\beam_c70511594.json) |
| 83158255 | Acid #5 | stops at 68.1 %, block 572.4 | skipped a portal | 10827, ufo, block (saved route, at 69.4 %) | not finished |
| 91791295 | Power #1 | clears |  |  |  |
| 63521554 | Power #2 | clears |  |  |  |
| 88500687 | Power #3 | stops at 16.5 %, block 200.7 | the cap | 3860, robot, spike (saved route, at 16.7 %) | SEARCH: 13.6% -> 14.1% (local\tmp\beam_c88500687.json) |
| 112995381 | Power #4 | stops at 47.1 %, block 382.8 | the cap | 7418, ship, saw | STUCK at 44.9%: no press gets past, look at the physics there |
| 76421638 | Power #5 | stops at 48.1 %, block 386.2 | the cap | 10460, ship, saw (saved route, at 48.5 %) | SEARCH: 50.9% -> 99.3% (local\tmp\beam_c76421638.json) NOT REAL: slides along the bottom floor from 10 to 90 % |
| 119731730 | Treasure #1 | stops at 29.2 %, block 349.6 | the cap | 7931, cube, spike (saved route, at 28.4 %) | SEARCH: 12.9% -> 16.1% (local\tmp\beam_c119731730.json) |
| 116662608 | Treasure #3 | stops at 5.6 %, block 95.9 | block | 2285, cube, block | not finished |
| 113352688 | Treasure #2 | stops at 23.1 %, block 316.7 | the cap | 6840, ship, spike (saved route, at 23.4 %) | STUCK at 23.4%: no press gets past, look at the physics there |
| 109446115 | Treasure #5 | stops at 53.8 %, block 747.8 | the cap | 11883, cube, saw | not finished |
| 91446593 | Treasure #4 | stops at 9.4 %, block 97.4 | the cap | 1989, cube, spike | STUCK at 6.5%: no press gets past, look at the physics there |
| 131860273 | Spider #1 | stops at 15.8 %, block 141.9 | block | 3882, spider, block (saved route, at 23.4 %) | not finished |
| 144576348 | Spider #4 | stops at 73.4 %, block 682.6 | the cap | 18112, spider, spike (saved route, at 73.7 %) | SEARCH: 73.7% -> 75.2% (local\tmp\beam_c144576348.json) |

## Notes

- Power #1 91791295: a dual. The first player never parts before GD died at tick 7832 (saw 1707), but the SECOND player parts at 5817 (186 partings; same on 3958fe65): look there first.
- Power #2 63521554: first parting at 1695 (cube, 6.64 lower in ours); GD died at 13725 on saw 1705.
- Acid #3 124602136 clears in the simulation; GD had already played it in Run 15 (died, tick 2497, first parting 2344), so it was not solved or played again.
- Levels 21 to 30 were finished on 2026-12-25 (local groups_done.txt), so this run starts at 31.
- Level files for the cloud: `node tools/stagecomm.js pack` wrote 111 levels to Documents/GDLevelMaker/local/xfer/ladder16 (11 parts and manifest.txt,
  archive sha256 64b977675339ff828a6417a96dbcb0f0e934b913b7189c2c4fb6d4ac0dd3974a). Not in git.
- Tick, mode, reason: the level's saved stop replayed on main at PR 950. "(saved route, at N %)" = the file kept is another try than the solve's own stop.
- Power #5 76421638: beamroute's 99.3 % is not a way through. The cube drops to the bottom floor (y 15) at about 10 % and slides along it to 90 % with no press.
  Either GD has something down there that kills and ours lacks it, or it is a real secret way; not tried in GD. The 48.1 % stop itself is a normal one.
- Treasure #5 109446115, retried on PR 950: 53.8 % at the cap (21.9 % before).
- Retried on PR 950's physics: Treasure #3 116662608 stops at the same 5.6 % (tick 2285, a block, after 7.5 s level at y 405 with nothing to jump over),
  Spider #1 131860273 at the same 15.8 %. Treasure #2, Treasure #4 and Power #4 are STUCK for beamroute too: look at the physics at those ticks first.

## Where three plays part (asked 2026-12-26 16:30 UTC; physics 3958fe65)

Made by `node tools/partinglook.js <id.route> --at <tick> [--p2]`. dx, dy = box centre minus GD's player; objects posed as the simulation has them. Only what is near
one spot, and no raw keys: those are on the PC, `local/ladder/run16/raw_<id>.json`. GD's log shows a jump's or pad's new speed on the tick before the first move.

- Power #1, second player, 5817: he turns from a mini wave to a big UFO at 5816 beside a slope and a gravity portal. GD sets him 24.2 further up (667.5) on the next tick; ours stays.
- Power #2, 1695: a pad in a moved group. GD's pad acts one tick before ours, so ours falls one tick longer (6.6 lower).
- Acid #3: 2344 is only where the gap first jumps. The paths first differ at 2260: ours takes a 0.5x speed portal in a moved group, GD never does and stays at 1x.
  Either the portal is somewhere else in GD at that tick, or GD does not take it: the log cannot say which.

### 91791295.run16, second player

```
   tick |   sim x         y       vy          |   game x         y       vy
5811 . |   9898.58   626.374   14.349 wave^ mini |   9898.58   626.374    6.457 wave^ mini
5812 . |   9900.20   629.603   14.349 wave^ mini |   9900.20   629.603    6.457 wave^ mini
5813 . |   9901.81   632.831   14.349 wave^ mini |   9901.81   632.831    6.457 wave^ mini
5814 . |   9903.43   636.060   14.349 wave^ mini |   9903.43   636.060    6.457 wave^ mini
5815 . |   9905.04   639.288   14.349 wave^ mini |   9905.04   639.288    6.457 wave^ mini
5816 . |   9906.65   642.517    3.587 ufo^ (normal size portal) |   9906.65   642.517    1.614 ufo^
5817 . |   9908.27   643.343    3.673 ufo^ |   9908.27   667.500    2.000 ufo^
5818 . |   9909.88   644.189    3.759 ufo^ |   9909.88   667.969    3.919 ufo^
5819 . |   9911.50   645.054    3.845 ufo^ |   9911.50   668.870    4.005 ufo^
5820 . |   9913.11   645.939    3.931 ufo^ |   9913.11   669.791    4.091 ufo^
5821 . |   9914.73   646.842    4.017 ufo^ |   9914.73   670.731    4.177 ufo^
5822 . |   9916.34   647.766    4.103 ufo^ |   9916.34   671.690    4.263 ufo^
5823 . |   9917.95   648.708    4.189 ufo^ |   9917.95   672.668    4.349 ufo^
```

| id | kind | dx | dy | box | turn | flip | scale | triggers |
|---|---|---|---|---|---|---|---|---|
| 1755 | modifier | -23.27 | -45.00 | 60.0 x 60.0 | 0 | - | 2 | - |
| 1859 | modifier | -1.61 | -67.50 | 30.0 x 30.0 | 0 | - | 1 | off |
| 467 | solid | -1.61 | -67.50 | 30.0 x 30.0 | 0 | - | 1 | off |
| 11 | gravity | 36.73 | -7.50 | 75.0 x 25.0 | 270 | - | 1 | - |
| 111 | mode | 36.73 | -6.50 | 86.0 x 34.0 | 270 | - | 1 | - |
| 99 | size | 36.73 | -7.50 | 90.0 x 31.0 | 270 | - | 1 | - |
| 1744 | slope | -8.27 | -45.00 | 30.0 x 60.0 | 90 | y | 1 | - |

### 63521554.run16

```
   tick |   sim x         y       vy          |   game x         y       vy
1689 . |   2192.74  1019.670  -12.440 cube mini |   2192.74  1019.670  -12.440 cube mini
1690 . |   2194.04  1016.822  -12.656 cube mini |   2194.04  1016.822  -12.656 cube mini
1691 . |   2195.34  1013.926  -12.872 cube mini |   2195.34  1013.926  -12.872 cube mini
1692 . |   2196.63  1010.981  -13.088 cube mini |   2196.63  1010.981  -13.088 cube mini
1693 . |   2197.93  1007.988  -13.304 cube mini |   2197.93  1007.988  -13.304 cube mini
1694 . |   2199.23  1004.946  -13.520 cube mini |   2199.23  1004.946   16.000 cube mini
1695 . |   2200.53  1001.855   16.000 cube mini (red pad) |   2200.53  1008.497   15.784 cube mini
1696 . |   2201.83  1005.407   15.784 cube mini |   2201.83  1012.000   15.568 cube mini
1697 . |   2203.13  1008.910   15.568 cube mini |   2203.13  1015.454   15.352 cube mini
1698 . |   2204.42  1012.364   15.352 cube mini |   2204.42  1018.860   15.136 cube mini
1699 . |   2205.72  1015.769   15.136 cube mini |   2205.72  1022.217   14.920 cube mini
1700 . |   2207.02  1019.126   14.920 cube mini |   2207.02  1025.525   14.704 cube mini
1701 . |   2208.32  1022.435   14.704 cube mini |   2208.32  1028.785   14.488 cube mini
```

| id | kind | dx | dy | box | turn | flip | scale | triggers |
|---|---|---|---|---|---|---|---|---|
| 1736 | hazard | -40.53 | -33.59 | 12.5 x 12.5 | 0 | - | 0.5 | moved |
| 470 | solid | -25.53 | -33.59 | 30.0 x 30.0 | -90 | - | 1 | moved |
| 1332 | pad | -25.53 | -16.09 | 29.0 x 7.0 | 0 | - | 1 | moved |
| 1332 | pad | 4.47 | -16.09 | 29.0 x 7.0 | 0 | - | 1 | moved |
| 470 | solid | 4.47 | -33.59 | 30.0 x 30.0 | -270 | - | 1 | moved |
| 1736 | hazard | 19.47 | -33.59 | 12.5 x 12.5 | 0 | - | 0.5 | moved |

### 124602136.run15

```
   tick |   sim x         y       vy          |   game x         y       vy
2254 # |   2928.30   947.630    8.156 cube |   2928.30   947.630    8.156 cube
2255 # |   2929.60   949.416    7.940 cube |   2929.60   949.416    7.940 cube
2256 # |   2930.90   951.154    7.724 cube |   2930.90   951.154    7.724 cube
2257 # |   2932.20   952.843    7.508 cube |   2932.20   952.843    7.508 cube
2258 # |   2933.50   954.484    7.292 cube |   2933.50   954.484    7.292 cube
2259 # |   2934.79   956.076    7.076 cube |   2934.79   956.076    7.076 cube
2260 # |   2935.84   957.620    6.864 cube |   2936.09   957.620    6.860 cube
2261 # |   2936.89   959.117    6.652 cube |   2937.39   959.114    6.644 cube
2262 # |   2937.93   960.566    6.440 cube |   2938.69   960.561    6.428 cube
2263 # |   2938.98   961.967    6.228 cube |   2939.99   961.958    6.212 cube
2264 # |   2940.03   963.321    6.016 cube |   2941.29   963.307    5.996 cube
2265 # |   2941.07   964.627    5.804 cube |   2942.58   964.608    5.780 cube
2266 # |   2942.12   965.885    5.592 cube |   2943.88   965.860    5.564 cube
```

| id | kind | dx | dy | box | turn | flip | scale | triggers |
|---|---|---|---|---|---|---|---|---|
| 209 | solid | -11.09 | -72.62 | 30.0 x 30.0 | 0 | - | 1 | - |
| 208 | solid | 18.91 | -72.62 | 30.0 x 30.0 | 0 | x | 1 | - |
| 208 | solid | 48.91 | -72.62 | 30.0 x 30.0 | 0 | x | 1 | - |
| 200 | speed | 18.91 | -6.71 | 35.0 x 44.0 | 0 | - | 1 | moved |

## Five stops played in GD (route stop16, 2026-12-26 17:39-17:42 UTC; physics: main at PR 951)

Each part of these is from `node tools/partinglook.js <id>.stop16 --at <tick>`, only the objects at the spot.
Power #5's floor slide is still open: GD parted at 853 and died at 1537 at y 690 (hazard 392), before any drop to the floor.

### Power #5, 853

a mini cube comes down fast on a slope (1744). GD puts it 4.2 higher than ours with speed 0 and lets it go again at once; ours stays on the slope and slides up it.

```
   tick |   sim x         y       vy          |   game x         y       vy
847 . |    886.39   386.782   -6.869 cube mini |    886.39   386.765   -6.870 cube mini
848 . |    887.44   385.189   -7.081 cube mini |    887.44   385.172   -7.082 cube mini
849 . |    888.48   383.548   -7.293 cube mini |    888.48   383.530   -7.294 cube mini
850 . |    889.53   381.859   -7.505 cube mini |    889.53   381.842   -7.506 cube mini
851 . |    890.58   380.123   -7.717 cube mini |    890.58   380.105   -7.718 cube mini
852 . |    891.62   378.339   -7.929 cube mini |    891.62   378.321   -7.930 cube mini
853 . |    892.67   382.712    2.326 cube mini |    892.67   386.904    0.000 cube mini
854 . |    893.72   383.236    2.326 cube mini |    893.72   386.856   -0.212 cube mini
855 . |    894.76   383.759    2.326 cube mini |    894.76   386.761   -0.424 cube mini
856 . |    895.81   384.282    2.326 cube mini |    895.81   386.618   -0.636 cube mini
857 . |    896.86   384.805    2.326 cube mini |    896.86   386.427   -0.848 cube mini
858 . |    897.90   385.329    2.326 cube mini |    897.90   386.188   -1.060 cube mini
859 . |    898.95   385.852    2.326 cube mini |    898.95   385.902   -1.272 cube mini
```

| id | kind | dx | dy | box | turn | flip | scale | triggers |
|---|---|---|---|---|---|---|---|---|
| 1744 | slope | -81.49 | -25.00 | 60.0 x 30.0 | 0 | - | 1 | - |
| 1744 | slope | 38.51 | 5.00 | 60.0 x 30.0 | 0 | - | 1 | - |
| 1744 | slope | 57.98 | 9.23 | 60.0 x 30.0 | 0 | - | 1 | - |

### Power #4, 5652

an upside-down UFO rising to a half-size slope pair (1338, scale 0.5). Ours is stopped at 285 two ticks before GD, then makes the same move two ticks early.
(From 1532 to 1535 it is also 0.03 off, standing on a moved block; gone after the teleport.)

```
   tick |   sim x         y       vy          |   game x         y       vy
5646 . |   8580.73   282.583    1.772 ufo^ |   8580.73   282.583    1.772 ufo^
5647 . |   8582.68   283.001    1.858 ufo^ |   8582.68   283.001    1.858 ufo^
5648 . |   8584.63   283.438    1.944 ufo^ |   8584.63   283.438    1.944 ufo^
5649 . |   8586.58   283.895    2.030 ufo^ |   8586.58   283.895    2.030 ufo^
5650 . |   8588.53   284.371    2.116 ufo^ |   8588.53   284.371    2.116 ufo^
5651 . |   8590.48   284.867    2.202 ufo^ |   8590.48   284.866    2.202 ufo^
5652 . |   8592.43   285.000    0.000 ufo^ |   8592.43   285.381    2.288 ufo^
5653 . |   8594.38   285.019   -3.337 ufo^ |   8594.38   285.916    2.374 ufo^
5654 . |   8596.33   284.298   -3.208 ufo^ |   8596.33   285.000    0.000 ufo^
5655 . |   8598.28   283.605   -3.079 ufo^ |   8598.28   285.019   -3.337 ufo^
5656 . |   8600.23   282.941   -2.950 ufo^ |   8600.23   284.298   -3.208 ufo^
5657 . |   8602.18   282.306   -2.821 ufo^ |   8602.18   283.605   -3.079 ufo^
5658 . |   8604.13   281.701   -2.692 ufo^ |   8604.13   282.941   -2.950 ufo^
```

| id | kind | dx | dy | box | turn | flip | scale | triggers |
|---|---|---|---|---|---|---|---|---|
| 39 | hazard | 2.57 | 23.62 | 6.0 x 5.6 | 0 | y | 1 | - |
| 39 | hazard | 32.57 | 23.62 | 6.0 x 5.6 | 0 | y | 1 | - |
| 1338 | slope | 10.07 | 22.12 | 15.0 x 15.0 | 0 | xy | 0.5, 0.5 | - |
| 1338 | slope | -4.93 | 22.12 | 15.0 x 15.0 | 0 | y | 0.5, 0.5 | - |
| 1338 | slope | 10.07 | 37.12 | 15.0 x 15.0 | 0 | x | 0.5, 0.5 | - |
| 1338 | slope | -4.93 | 37.12 | 15.0 x 15.0 | 0 | - | 0.5, 0.5 | - |

### Treasure #2, 3185

three ticks after a ball portal. Both are set to the band's edge (975) at 3182; GD then puts the ball back up at 1031.5 at 3185 and holds it there, sinking slowly; ours falls on.
No object's box is within 60 units, so it looks like the band (or something moving it), not a block.

```
   tick |   sim x         y       vy          |   game x         y       vy
3179 . |   4329.79  1147.215  -15.000 cube |   4329.79  1147.215  -15.000 cube
3180 . |   4331.09  1143.840  -15.000 cube |   4331.09  1143.840  -15.000 cube
3181 . |   4332.39  1140.465  -15.000 ball (ball portal) |   4332.39  1140.465  -15.000 ball
3182 . |   4333.68   975.000  -15.000 ball |   4333.68   975.000  -15.000 ball
3183 . |   4334.98   971.625  -15.000 ball |   4334.98   971.625  -15.000 ball
3184 . |   4336.28   968.250  -15.000 ball |   4336.28   968.250  -15.000 ball
3185 . |   4337.58   964.875  -15.000 ball |   4337.58  1031.496  -15.000 ball
3186 . |   4338.88   961.500  -15.000 ball |   4338.88  1031.389  -15.000 ball
3187 . |   4340.18   958.125  -15.000 ball |   4340.18  1031.189  -15.000 ball
3188 . |   4341.47   954.750  -15.000 ball |   4341.47  1030.895  -15.000 ball
3189 . |   4342.77   951.375  -15.000 ball |   4342.77  1030.507  -15.000 ball
3190 . |   4344.07   948.000  -15.000 ball |   4344.07  1030.027  -15.000 ball
3191 . |   4345.37   944.625  -15.000 ball |   4345.37  1029.453  -15.000 ball
```

### Treasure #3, 486

a falling cube lands at y 405 in ours and GD falls straight through. The only box near is a moved block far lower, so ours stands on something GD does not have there.
Ours then runs level into the block at 2285 that stopped every solve; GD goes over that spot at y 505 and dies at 2514. The stop is the simulation's, not the search's.

```
   tick |   sim x         y       vy          |   game x         y       vy
480 . |    533.29   423.496  -15.000 cube |    533.29   423.496  -15.000 cube
481 . |    534.58   420.121  -15.000 cube |    534.58   420.121  -15.000 cube
482 . |    535.88   416.746  -15.000 cube |    535.88   416.746  -15.000 cube
483 . |    537.18   413.371  -15.000 cube |    537.18   413.371  -15.000 cube
484 . |    538.48   409.996  -15.000 cube |    538.48   409.996  -15.000 cube
485 . |    539.78   406.621  -15.000 cube |    539.78   406.621  -15.000 cube
486 . |    541.08   405.000    0.000 cube |    541.08   403.246  -15.000 cube
487 . |    542.37   405.000    0.000 cube |    542.37   399.871  -15.000 cube
488 . |    543.67   405.000    0.000 cube |    543.67   396.496  -15.000 cube
489 . |    544.97   405.000    0.000 cube |    544.97   393.121  -15.000 cube
490 . |    546.27   405.000    0.000 cube |    546.27   389.746  -15.000 cube
491 . |    547.57   405.000    0.000 cube |    547.57   386.371  -15.000 cube
492 . |    548.87   405.000    0.000 cube |    548.87   382.996  -15.000 cube
```

| id | kind | dx | dy | box | turn | flip | scale | triggers |
|---|---|---|---|---|---|---|---|---|
| 1 | solid | 43.92 | -63.91 | 150.5 x 30.0 | 0 | - | 5.017, 1 | moved |

### Treasure #4, 176

a cube sliding down a moving slope meets a red pad on the way. GD moves it down the slope that tick as well (798.4), ours leaves it where it was (800.8); 2.3 too high from there.
(Before it, GD is up to 1.6 higher for single ticks: 84, 97, 172.) GD died at 917, ours at 1989.

```
   tick |   sim x         y       vy          |   game x         y       vy
170 . |    408.00   812.743  -10.667 cube |    408.00   812.743    0.000 cube
171 . |    410.40   810.360  -10.667 cube |    410.40   810.360    0.000 cube
172 . |    412.80   807.976  -10.667 cube |    412.80   809.562    0.000 cube
173 . |    415.20   805.592  -10.667 cube |    415.20   805.592    0.000 cube
174 . |    417.60   803.207  -10.667 cube |    417.60   803.207    0.000 cube
175 . |    420.00   800.821  -10.667 cube |    420.00   800.821    0.000 cube
176 . |    422.40   800.772   20.000 cube (red pad) |    422.40   798.435   20.000 cube
177 . |    424.80   805.224   19.784 cube |    424.80   802.886   19.784 cube
178 . |    427.20   809.627   19.568 cube |    427.20   807.289   19.568 cube
179 . |    429.60   813.981   19.352 cube |    429.60   811.643   19.352 cube
180 . |    432.00   818.286   19.136 cube |    432.00   815.949   19.136 cube
181 . |    434.40   822.543   18.920 cube |    434.40   820.206   18.920 cube
182 . |    436.80   826.752   18.704 cube |    436.80   824.414   18.704 cube
```

| id | kind | dx | dy | box | turn | flip | scale | triggers |
|---|---|---|---|---|---|---|---|---|
| 1338 | slope | -47.40 | 26.20 | 30.0 x 30.0 | 90 | - | 1 | moved |
| 1338 | slope | -17.40 | -3.80 | 30.0 x 30.0 | 90 | - | 1 | moved |
| 1332 | pad | 12.60 | -16.30 | 29.0 x 7.0 | 0 | - | 1 | moved |

## 2026-12-28, the round while Evgeni is away (jobs in pc_requests.md)

1. **GDLM_TIPNEAR is on by default now**: the main levels' plays 44 of 44 as in GD; 284 community plays with it off and on: same ending 205 and 205, never part 166 and
   166, nothing worse, one better (Treasure #4 91446593: first parting 1022 -> 1643).
3. **The routes the stray run of 2026-12-26 overwrote** (23 levels, not 24 as first reported): GD had cleared 14 of them. 13 are back from GD's recording and clear in the
   simulation (9 of them were the same presses already; changed: 27399722, 27448202, 27483789, 29071134). 25969464's GD clear dies in today's simulation (first parting 5709),
   so its newer simulation route stays in place and GD's presses stay in its play file. 8 had no GD clear; Lava #3 never cleared.
2. **Treasure #3 (116662608), tick 3595: found and mended.** One more play in GD (`watch1`, the board's group 4 recorded every 15 ticks). The board is locked to the player's x
   for ever (move time -1); a stop trigger at x 2685, aimed at the group of that lock trigger (13), ends the lock at tick 2138 and the board is left behind at x 2715.46 for the
   rest of the level. It is not switched off. The simulation did stop the trigger but no longer looked at an endless lock after its first tick, so the board stayed under the
   player and the ball landed on it. Rule `GDLM_LOCKSTOP`; the play now agrees to GD's death (3734 = 3734). Main levels 44 of 44; 284 plays: nothing worse, same ending 205 -> 206.
4. The eight solves: stopped once for the video work, started again on merged main (01:44, 2026-12-28 on the PC's clock); results below as they land.
   First four (15 min each): Acid #3 clears in the simulation (164 s; its GD play is still owed: `ladderplay --new` passed over levels with an older play, mended), Inferno #3 clears in the
   simulation (178 s) but **died in GD at 47.8 %**, Power #4 69.3 % and Haunted #2 7.6 % at the cap.
   Inferno #3's first parting (tick 4977) is mended: a UFO held at a slope's top keeps its climbing speed 2 (`GDLM_UFOTOP`; main levels 44 of 44, 132 plays with a UFO: none changed).
   Open, the next one (tick 5008): the UFO slides down under a 2:1 ceiling slope, passes its low end, and the same moment its box (not yet its foot point) touches a flatter 1:2 ceiling
   slope that starts 10 units on. GD puts it on that second slope's line carried on past its end (555 + 10.6 / 2 - 15 = 545.32, GD 545.319; vy -3.29, gravity only); the simulation
   throws it off the first one's end at vy -7.89 (`slopeBottom` gives null before the slope's start). stepOne has 4 bytes left under its limit: something has to move out first.
   Last four: Treasure #5 29.7 %, Portal #4 23.8 %, Inferno #5 21.1 %, Portal #5 19.7 %, all at the cap.
   GD plays (route `run16d`): Acid #3 died 8.3 % (tick 2498), Fire #1 12.9 % (2869), Lava #2 50.6 % (7872), Lava #4 56.6 % (12875); Top 1: demon world 7.9 % (1821) and
   **demons time machine CLEARED in GD, no parting** (the portal it passes by was a decoy).
   **Found from Fire #1: which way a landing cube turns square.** GD cuts the turn to whole degrees first, a tie goes toward 0, and then brings the turn within 360 by 720 (5,623 landings);
   and a cube that walks off an edge spins from its second tick in the air. Rules `GDLM_LANDINT`, `GDLM_EDGESPIN`. A cube, ship or robot meets a turned portal with its own turned box
   (`node tools/portalfit.js --turned`: the sizes of all five speed portals are right to the unit), so 10 degrees off meant a speed portal one tick late: Fire #1 now dies in the simulation on
   GD's tick 2869. 285 plays: same ending 206 -> 207, 4 better (151575889 now agrees to its end), 1 worse (108855943: its turn was wrong from tick 696 before, on a slope the
   simulation does not see as one); main levels 44 of 44.
   **Then, one cause after another (all rules in PHYSICS.md's table, 291 plays checked after each, none worse, main levels 44 of 44):**
   Lava #2 28794068: robots lean on slopes (LEAN), robot pads (ROBOTPAD), waves pass block 143 (WAVE143): the simulation dies on GD's tick, no parting left.
   Lava #4 4243988: the ball's tap and reach under ceiling slopes (UDBALLTAP, BALLREACH), a pad before the snap (PADUNSNAP): dies on GD's tick; one parting of 1.4 at 9719.
   Acid #3 124602136: a touch trigger met edge to edge (TOUCHEDGE): dies one tick from GD's.
   Inferno #3 75603568: the UFO passes onto the next ceiling slope (NEXTCEIL): exact to 5293 now, was 5008.
   Open, by tick: Inferno #3 5021 (leaving that slope GD falls 0.097 faster), so its ball lands a tick late at 5293; Acid #3 2414 (blocked jump at a block's edge: a tick more on it);
   demon world 72540 1016 (jump snap 1155 -> 1305: GD moves +1.0, the simulation's stored offset gives -0.6); 18025697 6789 and 19862531 6757 (a tap at a 2:1 ceiling slope's low end:
   GD adds the slope's launch a tick later); Fire #1 27732941 2859 (ship, 6.24); 108855943 696.
5. **The Top 1 race.** a) The 17 saved clears on today's rules: 6 hold (demon park, To the Grave, Extreme Park, FINAL DESTINATION, Heaven And Hell, Cataclysm), 2 reach the end but
   pass a portal by (demon world 4725, demons time machine 7395: taken for decoys on 12-03), 9 die on the way (Stereo Demoness 64 %, Bicycle 59 %, The Hell World 41 %, Sakupen Hell
   30 %, The Hell zone 27 %, Sakupen Circles 17 %, ICE Carbon Diablo X 12 %, Sonic Wave 10 %, Future demoness 8 %): the rules found since then moved them, and in GD three of those
   nine (The Hell World, Sakupen Hell, Future demoness) died within two ticks of where today's simulation has them die. Table: top1.md (`node tools/top1table.js`).
6. **16 GD plays of 2026-12-28 (route `run16e`), and why the twelve died.** CLEARED in GD: Fire #1 27732941, Lava #2 28794068, and of the Top 1s The Hell World 149027 and Stereo Demoness
   260693 (it passes a portal by: a trap). Died: Bicycle 65.2 %, Erebus 47.8 %, Inferno #3 64.3 %, Future demoness 9.6 %, Sakupen Hell 20.9 %, Lava #4 76.3 %; and the stuck routes Bloodbath
   6.6 %, Digital Descent 8.7 %, Silent Club 25.1 %, Sakupen Circles 39.6 %, Tidal Wave 1.6 %, Plasma Pulse 12.7 %.
   18 rules came out of them (PHYSICS.md's table, CAPIN to CUBEWAIT; a small test each in tests/gd_rules_spots.json). The simulation now dies on GD's tick with no parting on Bicycle, Erebus, Sakupen
   Hell, Tidal Wave, Bloodbath and Lava #4, on GD's tick on Plasma Pulse, one tick off on Future demoness. Silent Club and Sakupen Circles never parted: their stops are the search's.
   291 plays: never part 173 -> 178; main levels 44 of 44. One worse: 137706235 (mini ship at a scaled slope's top, 8493); 57871639 ends otherwise, past a parting it had before.
   Open, by tick: Digital Descent 3565 (a ball on a moving 1:2 slope is set on the rising block ahead of it, 5.5 deep, with the block's speed 0.47, and thrown at 2.999 the tick after; ours rides
   on), 2389 and 2883 (0.5 for one or two ticks); Plasma Pulse 1052 (stands one tick longer under the line at the slope's end), 1169 / 1260 (mini, a tick early), 3639; Future demoness 1762 (a turned blue pad
   taken a tick early); Inferno #3 4990 (UFO under a block at a slope's point: 613.5, GD goes on to 618.25);
   18025697 6789 and 19862531 6757 as above.
7. **Second and third GD plays of the mended routes (`run16f`, `run16g`, 2026-12-28).** All of these cleared in the simulation first. CLEARED in GD: Lava #4 4243988 (`run16f`). Died, `run16f` -> `run16g`: Erebus
   56.6 -> 59.5 %, Future demoness 14.4 -> 43 %, Sakupen Hell 48.1 -> 78.2 %, Inferno #3 64.3 -> 67.9 %.
   Rules from them: MINIUFO, WAVEOUT, ENDPEAK, CRUSH, then PADPRESS, BALLDOWN2, ENDBLOCK. With them the simulation dies on GD's tick in the `run16g` plays of Erebus, Inferno #3 and Future demoness.
   316 plays: same ending 237, never part 193; none worse; main levels 44 of 44.
   Open: Sakupen Hell 23262780 9402 (mini UFO, no parting: GD kills it 1.3 units short of the ceiling slopes 364 at 15930, 270; cause not known) and 8993 (its flap off a 2:1 floor slope at 0.5x after a
   35-tick ride: GD 9.368, ours 8.765; one sample); Inferno #3 4990 as above.
8. **Twelve new clears played in GD (`run16h`, 2026-12-28).** CLEARED in GD: Inferno #3 75603568 and The Hell origin 29386981 (Top 1). Top 1s cleared in GD: 9 of 44. Died: Acheron 16.6 % (tick 3254), Sakupen
   Circles 53.7 % (7090), Fexty 32.8 % (4448), Bloodbath 7.5 % (1963), The Hell zone 40.3 % (9301), Stalemate Redux 20.9 % (5136), Supreme Lab Factory 20 % (5643), Erebus 68 % (11912),
   Future demoness 44.6 % (11797), Sakupen Hell 78 % (9367).
   13 causes, one rule each (PHYSICS.md's table, MIRRORSNAP to PADTURN; MINIINNER corrected: the inner box of a mini cube is 9 as ever, it passes a corner only with its feet within 10 of the top).
   The simulation now dies on GD's tick in all of them but Sakupen Circles and Future demoness (parts at 1762, comes back, dies elsewhere).
   316 older plays: same ending 237 -> 242, never part 193 -> 196, none worse; main levels 44 of 44. demon world's 1016 and Sakupen Hell's 9402 (above) are explained by them.
   Acid #3's 2414 is one tick now (2497, GD 2498).
   Open then, solved since: Sakupen Circles 7084 (SOLO41, SOLOFIRST: the end of a dual; dies on GD's tick), Future demoness 1762 (CEILTURN). Still open: Sakupen Hell 8996-8999.
9. **Six more (`run16i`, 2026-12-28), all solved in the simulation first, none cleared in GD.** Erebus 86.7 % (tick 14666), Sakupen Hell 84.2 % (10409), Fexty 48.5 % (7216), Future demoness 44.6 % (11797), Acheron
   26 % (4627), ICE Carbon 3.2 % (673). 11 causes, one rule each (PHYSICS.md's table, WAVESIDE to LINELOW). The simulation now dies on GD's tick with no parting in five of the six.
   334 plays: same ending 254 -> 261, never part 206 -> 216, none worse; main levels 44 of 44.
   Erebus 14666: the slopes 363, 364, 366, 367 are thorns, touching their face kills (SPIKYSLOPE); all six now die in the simulation on GD's tick.

10. **Six more GD plays (run16j, 2026-12-28): Sakupen Circles 76962930 CLEARED in real GD (Top 1 number 10); the five others died, all causes found the same night.** Every one of the five now dies in the simulation on GD's tick with no parting on the way (Fexty one tick early).

| level | GD died | cause | rule |
|---|---|---|---|
| Erebus | 86.6 %, 14638 | thorn slopes reach further than one sample had shown | SPIKYSLOPE, measured again |
| Sakupen Hell | 63.3 %, 7606 | the same, met on the tick a twin slope set the ship on top | SPIKYSLOPE |
| Acheron | 35.5 %, 6033 | 5891 a blue pad met edge to edge; 5953 a UFO thrown over its speed limit | PADMEET, UFOOVER |
| Fexty | 73.7 %, 10310 | 7364 a throw 0.05 off, so a portal turned 45 was met a tick early; 8591 player 2 and a used gravity portal; 10268 no jump while still rising into a slope | UDTHROW, P2FRESH, RISEON |
| Future demoness | 45.7 %, 12098 | a slope's thin end against the head | TIPHEAD |

   A tilted portal met one tick off (also Fire #1, Lava #2) can be a height a few hundredths off much earlier, not the portal's size: look for the first drift over 0.02 (Fexty 7364) before touching the portal.

11. **Six more GD plays (run16k, 2026-12-28): Erebus 31462941 and Fexty 25449475 CLEARED in real GD (Top 1 number 11 and 12); the four others died, all causes found.** All four now die in the simulation on GD's tick with no parting on the way.

| level | GD died | cause | rule |
|---|---|---|---|
| Sakupen Hell | 77.3 %, 9230 | 8993 a mini ball held by a ceiling slope; 9042 a ball pushed up by a slope at its head; 9223 a slab at its head | UDBALLSLOW, BALLUP, HEADPAST |
| The Hell zone | 55.1 %, 12728 | the small box touching a slab's side exactly | INNEREDGE |
| Acheron | 50.4 %, 8255 | a wave over the line of a slope's thin end, behind it | WAVEPAST |
| Future demoness | 45.9 %, 12156 | 11648 a block above a ship portal; 12100 a slope's line met slowly, let go at its end | PORTALHEAD, UDBALLSLOW, SLOWLINE |

   346 plays: same ending 271 -> 274, never part 223 -> 225, none worse; main levels 44 of 44. INNEREDGE, SLOWLINE, HEADPAST and PORTALHEAD rest on one sample each.
   Open: Erebus's own clear (run16k): the simulation parts at 15227 (a mini cube, 0.29 high) and dies at 16718 where GD went on.

   Acid #3 124602136, 2414 (its fall came one tick early, 3.4 high at the end): solved, HEADSTAND. It now dies on GD's tick 2498 with no parting.
   The tilted portal one tick off, Fire #1 27732941 5774: solved, not the portal but the ball's roll in the air (ROLLAIR); no parting left in its GD clear. Lava #2 28794068 7435, 9759, 10009: solved (ROBOTTIP, WAVERUN, PORTALFEET); its GD clear is a clear
   in the simulation too now. Next there: 13039. 346 plays: same ending 275, never part 228, none worse; main levels 44 of 44.

## 12. Eight Top 1s played once in GD (run16l, 2026-12-28): none cleared, all eight causes found

Routes that clear in the simulation of rules f783afec (mended or from the 5 min search), one play each. With the new rules (PHYSICS.md's table) the simulation dies on GD's tick in all eight.

| level | died in GD | cause |
| --- | --- | --- |
| Cataclysm 3979721 | 82.4 %, tick 16528 | thorn slope beside a rising wave (SPIKYSLOPE) |
| Supreme Lab 126113673 | 81.2 %, 21382 | wave down the far side of a peak (WAVEPEAK); before it a gap lower than the UFO (FLYFLOOR) |
| Sakupen Hell 23262780 | 77 %, 9173 | a tap the ball does not take while pushed up a slope (BALLUP) |
| Stalemate Redux 37398911 | 58.7 %, 11458 | 1718 is a thorn slope (SPIKYSLOPE) |
| Acheron 73667628 | 51.2 %, 8356 | a turned thorn against the wave's turned box (WAVEHAZ) |
| Future demoness 9229228 | 45.9 %, 12158 | no throw off a ceiling slope onto a level block (UDSTAY) |
| Bloodbath 10565740 | 38.3 %, 11131 | hazards met after the portals (HAZLAST); before it CUBESHIP |
| Avernus 89496627 | 1.1 %, 254 | speed kept through the start's teleport (TPFLOOR) |

Check: 346 recorded plays, none worse, two better (151331147.part15 dies 5 ticks off GD's now). Open: Supreme Lab 12008 (UFO, a turned gravity portal one tick off), Stalemate Redux 10942-10949 (a mini ship squeezed between two slopes).

## 13. Ten Top 1s played once in GD (run16m, 2026-12-28): five cleared, five causes found

| level | GD | cause of the death, and the rule |
| --- | --- | --- |
| Cataclysm 3979721, Sakupen Hell 23262780, Future demoness 9229228, Supreme Lab 126113673, The Hell zone 142942 | **CLEARED** | - |
| Silent Club 462797 | 31.1 %, tick 6188 | two orbs at once: the one touched first takes the press (ORBSEEN) |
| Bloodbath 10565740 | 45.3 %, 13144 | a UFO leans, a turned gravity portal takes it a tick earlier (UFOLEAN) |
| Acheron 73667628 | 61.8 %, 9877 | an orb on a button held out of a ship (FLEWORB) |
| Stalemate Redux 37398911 | 66 %, 12410 | lifted off a slope onto a post inside it, half the launch (SLOPEPOST) |
| Bicycle 120432 | 69.4 %, 13008 | a late jump after a gravity portal (OGPORTAL) |

With the five rules the simulation dies on GD's tick in all five. Supreme Lab and The Hell zone leave a portal out in the simulation's count; GD clears them, so those were decoys.
Search: `tools/beamroute.js` clicks orbs stacked on one spot two to four times in a row, and `--miny Y` ends a run that falls onto a floor under the course: Silent Club from 49 % to the end.
Supreme Lab 12008 (section 12) is solved by UFOLEAN. Open: Stalemate Redux 10942-10949 (a mini ship squeezed between two slopes, back in step at 10950).

## 14. Five stuck Top 1s played once in GD (run16n, 2026-12-28)

Their best routes from the search, to see whether the wall is ours. In four of five GD parts from the simulation in the first 4 %, so the wall further on said nothing.

| level | GD died | the simulation went to | cause |
| --- | --- | --- | --- |
| Amethyst 119550490 | tick 1161, 4 % | 17.2 % | gravity portal on a teleport's tick (TPGRAV) |
| Zodiac 52374843 | 608, 0.9 % | 25 % | a jump off a black orb (BLACKLAND) |
| Yatagarasu 28220417 | 324, 0.7 % | 6.2 % | a ship held on a climbing ceiling (SHIPSTICK); open: a saw locked to the player's x, GD hits it at 324, the simulation 5 ticks later (its place one tick behind) |
| Slaughterhouse 27690100 | 3419, 12.8 % | the same tick | none: the wall is real or not met yet |
| Society 127323087 | 2, 0 % | 61 | open: GD names no object at the death; the level's start works with items and toggles |

Check of sections 13 and 14's eight rules: 369 recorded plays (346 before), same ending 299, never part 251, none worse, eight better; main levels 44 of 44.

## 15. The five mended and played again (run16o, 2026-12-28): two more cleared, 19 of 44

| level | GD | cause of the death, and the rule |
| --- | --- | --- |
| Silent Club 462797, Bicycle 120432 | **CLEARED** | - |
| Acheron 73667628 | 65.4 %, 10344 | the jump after a blue orb under a low roof (BLUELAND) |
| Bloodbath 10565740 | 83.4 %, 21820 | a UFO pushed into a gap it does not fit (LIFTSQUEEZE) |
| Stalemate Redux 37398911 | 78.7 %, 14463 | a mini ball teleported under the ground (TPGROUND) |

Plasma Pulse Finale's play (run16e) now goes in the simulation as in GD to its death: CARRYWAIT, POSTBY.
What the eight rules of sections 13 and 14 opened, 5 min each: Tidal Wave 8.5 -> 32.3 %, Zodiac 25 -> 55 %, Plasma Pulse 16.3 -> 35.6 %; Amethyst stays at 17.2 %.
Open: Stalemate Redux 13924 (a ball falling on a falling 1:2 slope is on it 0.39 before its line; 1.2 high for a while).

## 16. Thirteen half-way routes once each in GD (run16p, 2026-12-28)

No clears expected: each route is the search's best so far, played to see whether the walls are ours.

| level | GD died | the simulation went to | cause |
| --- | --- | --- | --- |
| Athanatos 75455747 | 76.3 %, 13683 | the same tick | none; open: a mini UFO on a falling slope 5607 (0.3 slower in GD) |
| ICE Carbon Diablo X | 66.2 %, 13838 | the same tick | none |
| Artificial Ascent 27122654 | 22.6 %, 12198 | 7759 | open: a flipped mini cube over the end of a 1:2 ceiling slope is thrown at -6 (7741) |
| Tartarus 59075347 | 24.5 %, 5441 | 6437 | open: a flipped cube put on a spike slope 0.08 before GD kills it there (5440) |
| Abyss of Darkness 49896559 | 17.8 %, 5656 | 11615 | speed portals that follow the player's height (PFEACH); now the same tick |
| Sonic Wave 26681070 | 12.8 %, 4329 | 19358 | EDGETHROW, FIRSTSIZE; open: a mini ship at 3903, a speed portal on a slope's last ticks |
| The Golden 60978746 | 2.8 %, 758 | the same tick now | the rules of sections 13 to 15 |
| Crimson Planet 45866767 | 1.9 %, 455 | 6678 | a flipped cube beside a floor slope is set under its flat underside (UNDERSIDE); now the same tick |
| Firework 75206202 | 1.1 %, 414 | 8289 | two yellow pads under the start on one tick (FLOORPAD); now the same tick |
| GRIEF 149992717 | 1.1 %, 582 | 585 | open: a wave and a slope on a moving group, 3 ticks late |
| Avernus 89496627, Thinking Space II 119544028 | 1.1 %, 0.9 % | the same tick now | the rules of sections 13 to 15 |
| Bloodlust 42584142 | 0.5 %, 240 | 12485 | a mini ship keeps its own speed off a slope's top (TOPKEEP); now the same tick |

Check of the eight rules of sections 15 and 16: 374 recorded plays, same ending 304, never part 257, none worse; main levels 44 of 44.

## 17. The three mended again (run16q, 2026-12-28): two more cleared, 21 of 44

| level | GD | cause, and the rule |
| --- | --- | --- |
| Acheron 73667628 | **CLEARED** | a small parting at 14271: a wave turned cube on a falling slope (WAVESLOPELAND) |
| Stalemate Redux 37398911 | **CLEARED** | - |
| Bloodbath 10565740 | 99.5 %, 26751 | a ball tapped two ticks after a blue pad turned it: no flip in GD (BLUEOG) |

Yatagarasu 28220417 (run16n) now dies on GD's tick, 324: what is locked to the player's x goes with him on the same tick (LOCKNOW; also 37187779, 18061). 390 plays: none worse; main levels 44 of 44.
Digital Descent 37456092 (run16e): BALLNEAR, TOPCARRY and BALLRISE; it now dies on GD's tick, 3729. Open there: 2883 (0.51 lower on one tick in the air, nothing near), 3612. 390 plays: none worse; main levels 44 of 44.
Tartarus 59075347 (run16p) dies on GD's tick 5441 (SLOPEAWAY). GRIEF 149992717 (run16p) dies on GD's tick 582 (PEAKCUT). Artificial Ascent 27122654, 7741: UDPASTEND, no parting now up to its death. Its death is open: 12198, two ticks after a teleport from y 152 to 1089, by a saw (398) at rest at x 19369, y 273, which lies between the two; 16 other teleports of the plays cross spikes or a saw and live.
Open: Future demoness 12126, the same shape at 45 degrees, is not);
Sonic Wave 3903 (a speed portal met while riding a slope: off it for one tick, with the launch); GRIEF 582.

## 18. The Top 1 race, last lap (2026-12-28): 24 of 44 cleared in real GD

22 levels pushed 5 minutes each, then every level left played once in GD (route run16r). New clears in GD: **Bloodbath, ICE Carbon Diablo X, demon world**. The full
table with the cause per level: [top1.md](top1.md). In the simulation only: The Golden (GD died at 16 %), Avernus (2 %) and Bloodlust (26 %) reach the end.

Playing the half-way routes once in GD was worth more than another lap of search: of 19 levels not cleared, 13 part from GD early, long before their wall, so
the search had been working on a way that GD does not allow. First parting per level (tick):

| level | tick | what |
|---|---|---|
| Avernus | 418 | a ship's press on a toggle orb and a blue orb on one spot: both work (SHIPTOGGLE, TOGGLEONCE) |
| Amethyst | 1886, 1960 | speed and size portals set a ball's roll anew (ROLLSPEED, ROLLSIZE); then a force block and a UFO (2551) |
| The Golden | 3424, 3904 | mini UFO between two slopes; a tilted gravity portal a tick late |
| Zodiac | 4049 | flipped mini robot at the end of a steep ceiling slope with a block behind it |
| Sonic Wave | 3341 | mini ship off a ceiling slope: -6.330, the simulation -6.618 |
| Tidal Wave | 2849 | flipped ball thrown off a ceiling slope onto the flat |
| Yatagarasu | 145 | ship under a moving ceiling slope |
| Crimson Planet | 3717 | a wave turned cube and a yellow pad on one tick |
| Abyss | 6607 | a turned 1x speed portal taken a tick early |
| Bloodlust | 11383 | a tilted ship portal taken a tick late |
| Firework 1152, Thinking Space II 2000, Digital Descent 2883 | | not looked at yet |
| GRIEF 1413, Plasma Pulse 4271, Artificial Ascent 12198 | | killed with no gap before |

## 19. Handover (2026-12-28, 10:15 UTC)

**Rules since the race** (each a row in PHYSICS.md with its switch): SHIPTOGGLE, TOGGLEONCE, ROLLSPEED, ROLLSIZE, FORCEUFO, ROBOTUD, SHRINKTIME, SOLOTURN. Checked together: 390 recorded
plays against the state before, none worse, one better (Acheron run16q); 44 of 44 plays of the 22 main levels go as in GD; tests/gd_rules_ladder.js and tests/fast_states.js ok. stepOne
is 59,488 bytes of 60,000: new code goes in helper functions. No cut-down test for TOGGLEONCE, FORCEUFO and SOLOTURN. With them the run16r plays of Avernus, Amethyst, Bloodlust and
Zodiac end on GD's tick with no parting. **Not done: none of these levels has been solved again on the new rules**, so their saved routes (and the "simulation now" column of top1.md,
taken before the rules) are out of date.

**Next, in this order**
1. Solve again on the new rules, 5 minutes each, then one GD play per clean clear: Avernus, Bloodlust (both reached the end before), Zodiac, Amethyst, Sonic Wave.
2. The other first partings of the run16r plays (`node tools/gdruns.js <id>.run16r`):

| level | tick | what is seen |
|---|---|---|
| The Golden 60978746 | 3424 | a mini UFO on the ground between two slopes sinks 0.25 every other tick; leaves the edge a tick later (3438) |
| The Golden | 3904 | a small gravity portal (scale 0.22, turned 11 degrees): 0.89 inside by our box and not yet taken, taken at 1.95 |
| Sonic Wave 26681070 | 3912 | mini ship on a slope, 0.03 in speed; run16p 3903 the same place |
| Tidal Wave 86407629 | 2849 | a flipped ball comes off a 45-degree ceiling slope onto the level: thrown down at -5.562 the tick after, the sim stays on |
| Yatagarasu 28220417 | 145 | a ship held under a moving ceiling slope goes on up its line past the slope's end; the sim lets go at the end |
| Crimson Planet 45866767 | 3717 | a wave turned cube by a tilted portal takes the yellow pad on the same tick (vy -16), the sim a tick later |
| Abyss 49896559 | 6607 | wave to cube on the ground, a 1x portal turned 90 degrees (a trigger moves it): taken one tick before the sim |
| Firework 75206202 | 1152 | cube, first tick of the gap is 14.5 in speed; not looked at |
| Thinking Space II 119544028 | 2000 | ball, 3.76 in speed; not looked at |
| Digital Descent 37456092 | 2883, 3612 | ball 0.51 lower for a tick |
| Athanatos 75455747 | 5607, 5708 | the two players part and meet again |
| GRIEF 149992717 | 1413 | killed in GD, no gap before |
| Plasma Pulse 38655495 | 4271 | killed in GD, no gap before |
| Artificial Ascent 27122654 | 12198 | killed two ticks after a teleport past a saw; 16 other teleports across hazards live |

3. Same end in GD and in the simulation, so a matter of search: Slaughterhouse 3419 (pad, yellow orb, moving saw), Tartarus 6562 (its way to 89 % is from before SLOPEAWAY).
4. Acid #3 124602136: the 12 minute push was stopped before it started; its run16d play dies at 2498. Society 127323087: dies on tick 2, not understood.
5. Older open spots: Fire #1 2859 and Lava #2 13039 (tilted speed portal, a tick), Lava #4 15750, Artificial Ascent 8491 and Plasma Pulse 2289 (size portal near a ceiling, a tick),
   Inferno #3 4990 and 5021, Supreme Lab 21970, Cataclysm 18111, Stalemate 13924, Erebus run16k 15216, 63521554 5204, Treasure #2 3185, #3 2292, #4 1643, Power #1 7041.
6. Not run: Power #5 76421638, Treasure #3 116662608, gauntlets 61-128.

**Where things are on the home PC** (all under the shared `local/`, never in git): routes `ladder/run16/push8/c<id>.json`, `ladder/run16/mend17/routes/`, `ladder/run16/push4..7/`,
`difficulty/c<id>.json`; the best route per level `ladder/run16/best8.jsonl` (made by `ladder/run16/bestrows.js`); GD plays `ladder/gdruns/<id>.run16r.tsv.gz`, raw logs `ladder/logs/`;
helpers `ladder/run16/d.js`, `driftat.js`, `rotat.js` (turn against GD), `chk.sh <base> <new>` (all plays; newest baseline `lad_q4`), `addrow.py`; measurement rows of the solving copy
`ladder/run16/meas_re16.jsonl`. Work trees: `C:\Users\evgbo\gdlm-om045w` (this branch), `C:\Users\evgbo\gdlm-re16` (solving copy, at 6f9a9858: move it to the newest commit first).
Gotchas: tools/heavy.js takes a dead job's slot for a live one when Windows gives its pid to another program; tools/bestrows picks by the rules of the checkout it runs in.
