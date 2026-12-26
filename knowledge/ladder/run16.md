# Community levels played in real GD: run16

Written by `tools/ladderrunmd.js`. The plays, tick by tick: `gdruns/<id>.<route>.tsv.gz`. dx, dy = simulation minus game, in units.
Same ending = both clear, or both die within 2 ticks. A gap that grows slowly is not a parting (`tools/gdruns.js` calls it a drift).

## run16: 2 plays, 0 cleared in GD, 2 died

| id | name | GD | simulation | first parting (mode, dx, dy) | same ending |
|---|---|---|---|---|---|
| 91791295 | Power #1 | died 54.4 %, tick 7832 | clears | none | NO |
| 63521554 | Power #2 | died 69.7 %, tick 13725 | clears | tick 1695, cube, 0, -6.64 | NO |

## Solver, gauntlet levels from number 31 (15 minute cap)

2 of 19 clear in the simulation (a simulation clear is not a GD clear: the table above says what GD did).

| id | name | simulation | stopped by | tick, mode, reason | beamroute --back 600 |
|---|---|---|---|---|---|
| 81764520 | Water #3 | stops at 51.7 %, block 1154.5 | spike | 19828, ship, spike |  |
| 92971865 | Water #5 | stops at 6.7 %, block 146.8 | the cap | 3205, cube, spike | SEARCH: 13.6% -> 14.0% (local\tmp\beam_c92971865.json) |
| 108372523 | Haunted #3 | stops at 32.5 %, block 493.3 | spike | 8147, cube, spike |  |
| 110398067 | Haunted #2 | stops at 12 %, block 149.7 | the cap | 4296, robot, spike | SEARCH: 1.4% -> 8.7% (local\tmp\beam_c110398067.json) |
| 128992032 | Acid #1 | stops at 67.2 %, block 853.6 | saw | 10229, spider, block (saved route, at 43.7 %) |  |
| 70511594 | Haunted #4 | stops at 19.3 %, block 325.4 | the cap | 8613, cube, spike (saved route, at 20.6 %) | SEARCH: 20.6% -> 22.1% (local\tmp\beam_c70511594.json) |
| 83158255 | Acid #5 | stops at 68.1 %, block 572.4 | skipped a portal | 10827, ufo, block (saved route, at 69.4 %) |  |
| 91791295 | Power #1 | clears |  |  |  |
| 63521554 | Power #2 | clears |  |  |  |
| 88500687 | Power #3 | stops at 16.5 %, block 200.7 | the cap | 3860, robot, spike (saved route, at 16.7 %) | SEARCH: 13.6% -> 14.1% (local\tmp\beam_c88500687.json) |
| 112995381 | Power #4 | stops at 47.1 %, block 382.8 | the cap | 7418, ship, saw | STUCK at 44.9%: no press gets past, look at the physics there |
| 76421638 | Power #5 | stops at 48.1 %, block 386.2 | the cap | 10460, ship, saw (saved route, at 48.5 %) | SEARCH: 50.9% -> 99.3% (local\tmp\beam_c76421638.json) NOT REAL: slides along the bottom floor from 10 to 90 % |
| 119731730 | Treasure #1 | stops at 29.2 %, block 349.6 | the cap | 7931, cube, spike (saved route, at 28.4 %) | SEARCH: 12.9% -> 16.1% (local\tmp\beam_c119731730.json) |
| 116662608 | Treasure #3 | stops at 5.6 %, block 95.9 | block | 2285, cube, block |  |
| 113352688 | Treasure #2 | stops at 23.1 %, block 316.7 | the cap | 6840, ship, spike (saved route, at 23.4 %) | STUCK at 23.4%: no press gets past, look at the physics there |
| 109446115 | Treasure #5 | stops at 21.9 %, block 304 | saw | 5278, cube, saw |  |
| 91446593 | Treasure #4 | stops at 9.4 %, block 97.4 | the cap | 1989, cube, spike | STUCK at 6.5%: no press gets past, look at the physics there |
| 131860273 | Spider #1 | stops at 15.8 %, block 141.9 | block | 3882, spider, block (saved route, at 23.4 %) |  |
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
