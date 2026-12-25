# Where the sim leaves the real game for good (ladder routes, sim 85cd0c87, 2026-12-25)

One row per level: the split that is never made up again on its newest play. Tick = GD log step (sim path index + 1); GD y = sim y + 90 in the logs.
Ranked by how many levels each family blocks. The grouping is by what is nearby and how the numbers part, not a proven cause.

## 1. A portal acts 1-2 ticks early or late in the sim (8 levels)
| level | id | tick | mode | portal | GD | sim |
|---|---|---|---|---|---|---|
| Poison #2 | 29094196 | 12498 | ball | gravity 10, turned -76 | flips at 12498 | not yet at 12501 |
| Ice #3 | 25969464 | 5709 | ball | cube 12 + 0.5x 200 + gravity 10, turned -45 | speed 5709, cube 5710 | not yet at 5711 |
| Ice #5 | 27399722 | 3787 | cube | gravity 11 turned -40 scale 0.64, ball 47 turned -44 | flips at 3788 | 3787 |
| Spike #4 | 36500807 | 4386 | cube | 0.5x 200, turned 45 | slows at 4387 | 4386 |
| ToE II v2 | 3013070 | 12188 | wave | gravity 10, turned 359 | flips at 12189 | 12188 |
| The Other Side | 152343286 | 8663 | cube | gravity 2926, not turned | flips at 8664 | 8663 |
| Crystal #3 | 37187779 | 13156 | wave | 1x 201 beside wave 660, not turned | full wave speed from 13157 | still the 0.5x speed at 13160 |
| Pristine | 152430888 | 15021 | spider | to cube, x already 0.25 apart | cube at 15021 | 15022 |

## 2. Slopes: launch speed and landing (6 levels)
| level | id | tick | mode | slope | GD | sim |
|---|---|---|---|---|---|---|
| Magic #2 | 29416734 | 8434 | ship | 1743 | leaves at vy 6.906 | 2.877 |
| Magic #4 | 39853981 | 3609 | ship | 1338 | vy 2.000 | 5.770 |
| Future demoness | 9229228 | 1025 | small cube, upside down | 343 | leaves, vy 0.216 | stays, vy 5.77 |
| Force #2 | 68048356 | 1713 | cube | near 1339 | lands at y 45 | falls on |
| Time #2 | 32614529 | 3388 | cube, upside down, held | near 1744 | jumps at 3388 | does not jump |
| Jawbreaker | 6939821 | 2578 | ship, held, sliding 45 degrees down | 651 turned | slides on to y 166 at 2583 | at y 166 already at 2578 |

## 3. Orbs (3 levels)
| level | id | tick | mode | orb | GD | sim |
|---|---|---|---|---|---|---|
| Golden Haze | 151575889 | 5969 | ship | red 1333, fresh press | taken at 5969 | 5970 |
| Spooky #1 | 75191065 | 8121 | robot | black 1330 + toggle orb 1594 on one spot, fresh press | black taken at 8121 | black not taken by 8124 |
| Blissful Anguish | 150410719 | 3362 | ship | green dash 1704, held since 3280 | not taken | taken |

## 4. One level each
| level | id | tick | mode | what | GD | sim |
|---|---|---|---|---|---|---|
| Crystal #1 | 37188385 | 2174 | cube to ship portal 13 | speed after the change | 5.962 | 6.151 |
| Christmas #3 | 113410989 | 3231 | ship, held | thrust starts | 3231 | 3232 |
| Cosmic Harmony | 152755949 | 2964 | cube | head on a block with an H block 1859 | stopped at 2964 | 2965 |
| Grave #1 | 75214901 | 5010 | ball | leaves blocks / turned slopes 1338 | in the air at vy 2.222 | still rolling |
| Nine Circles XII | 13703326 | 1195 | cube, upside down | blue pad 67 after a pink orb | thrown at 1195 (vy -15) | not by 1196 |

## 5. Same path, but only GD dies (2 levels)
| level | id | tick | mode | x, y | object |
|---|---|---|---|---|---|
| Cursed #5 | 8660411 | 2003 | cube | 3088.4, 180.8 | none named in the log |
| Fire #5 | 27448202 | 2940 | ship | 3076.6, 92.5 | 919 at (3105, 79.5) |

Seen on the plays before 85cd0c87 and not replayed since: Lava #2 7768 (wave), Fire #1 6512 (gravity portals turned 45, sim 1-2 ticks late),
Spike #1 old route 11638 (0.5x portal turned 67; its other play cleared), Yellow Belly 6769, Finestra 3444, Portal #2 7115 (death), Bonus #2 6388.
