# Advanced Follow (3016) and Rotate (1346) keys, census

Made 2026-12-04 on the PC (tools: scratch census over local/community .gdlvl + local/official_NN.json; 601 levels read).
Numbers only. Columns: key, objects that set it, distinct values, the most common values with counts.
Which key is which is NOT confirmed here: read it against GD 2.2's editor (or a lab).

## Lab result (2026-12-04, tools/followlab.js run 1 in GD)

- 339 = Rotate Dir: CONFIRMED (only groups with it turned). 340 = rotation offset: CONFIRMED (+90 exactly). 361: no visible effect.
- Heading convention: rot = 90 - theta (theta = angle of the aim, ccw from +x): art drawn along +x needs 340 = -90.
- 138 = 1 with mode 367 = 1 / 2 and no max speed (298) did NOT move the group: it stayed put and only turned to face Player 1.

## Lab 2 result (2026-12-04, tools/followlab.js --v2, read by tools/followvs.js)

- **Follow P1 and turn with his motion: 3016 {51 group, 138 = 1, 339 = 1, 340 = -90 (art along +x), 298 = 50000, 316 = 1000}, no 367.** The group sits on the player (1 unit) and its heading matches his movement over the last 6 ticks: median 0 deg in cube / ball / wave / ship, p90 at most 9 (wave turns).
- 292 = delay: 0.05 trails 14-19 units behind, about 0.1 s late.
- 367 = 1 or 2 with 298 = 50000: the group does not move at all (as in lab 1).
- A group locked to P1 (901) aiming at a trailing helper with 339 points backwards (131-146 deg off with 340 = 90).

## Lab 3 result (2026-12-04, tools/followlab.js --v3)

- 3016 moves EACH object of its target group onto the centre: a multi-piece shape collapses to one point (also with 279 = 1).
- 274 = parent groups (the middle piece made the group's parent): the shape stays intact and follows P1 within 3-7 units, but Rotate Dir no longer follows his motion.
- **Recipe that keeps the shape and turns with him:** an invisible one-object follower F (3016 {138 1, 339 1, 340 -90, 298 50000, 316 1000}) + the shape locked to P1 (901 lock x + y) + a rotate 1346 in Follow mode {51 shape, 71 its middle piece's group, 394 1, 401 F, 397 1}. The shape's angle = F's angle + the offset the two had when the 1346 fired (here -82, as F was still settling): fire it when F's heading equals the shape's drawn heading, or cancel the offset with 402.

## What the keys most likely mean (best guess, UNCONFIRMED: check in GD 2.2's editor or a lab before relying on it)

Goal (Snow Games, 2026-12-04): the ski group locked to the player and turned to his flight direction in the ship.

Advanced Follow (3016):
- 51 = target group (the group that moves), set on every one; 71 = follow group (centre); 138 = Player 1 as the centre (411 x `1`),
  200 / 201 = Player 2 / other centre flags (rare).
- 339 = **Rotate Dir** (rotate the target to its movement direction): a 0/1 flag, set on 46. With it, 340 = rotation offset
  (`-90`, `180` seen), and 361 / 362 / 363 most likely the rotation easing / easing variance / deadzone (361 values 2, 27.77, 100 ...).
- 367 = mode (values 1 / 2: 2 on 32 triggers), 292 = delay, 298 = max speed, 300 = max range, 316 = steer force, 334 = friction-like
  (0.1 ... 10), 306 / 307 = flags set together (start speed / start dir "ignore"?), 36 = trigger, 62 / 87 = spawn / multi trigger.
- So "skis locked to P1 and turned to his direction" = 3016 with 51 = ski group, 138 = 1, 339 = 1, 340 = offset to the skis'
  drawn angle, 361 = some easing. The field's 10 deg tilt is a fixed part of that offset.

Rotate (1346), the aim / follow modes:
- 51 target, 71 centre, 68 degrees, 69 times 360, 70 lock object rotation, 10 time, 30 easing, 85 easing rate (known).
- 100 = **Aim mode** (159 x `1`), 394 = **Follow mode** (102 x `1`), 397 = Dynamic mode (349), 401 = the aim / follow target group
  (220), 402 = rotation offset (180, -90, 90 ...), 403 = dynamic easing (20, 100, 8 ...), 138 / 200 = target Player 1 / 2,
  516-519 = min / max X / Y id (rare).
- So a rotate trigger in Follow mode (394 = 1) with 138 = 1 (P1) and 397 = 1 (dynamic, 403 easing) should turn the ski group
  with the player's own rotation, which in the ship follows the flight angle: the other way to the same goal.

## 3016 (844 objects in 96 levels)

| key | set on | distinct | common values |
|---|---|---|---|
| 6 | 1 | 1 | `-90.000000` 1 |
| 11 | 30 | 1 | `1` 30 |
| 18 | 6 | 6 | `14644` 1, `15783` 1, `19708` 1, `49675` 1, `52912` 1, `52913` 1 |
| 20 | 325 | 55 | `1` 76, `8` 42, `3` 21, `11` 21, `647` 19, `53` 18, `2` 13, `5` 11 |
| 21 | 1 | 1 | `586` 1 |
| 24 | 153 | 4 | `5` 131, `11` 19, `-1` 2, `1` 1 |
| 25 | 133 | 3 | `2` 131, `1` 1, `-7` 1 |
| 36 | 844 | 1 | `1` 844 |
| 51 | 844 | 571 | `118` 20, `2` 9, `27` 9, `9617` 9, `9618` 9, `9619` 9, `9620` 9, `9621` 9 |
| 57 | 461 | 289 | `3` 61, `9405` 15, `136` 14, `28` 7, `9293` 7, `55` 5, `659` 5, `9411` 5 |
| 61 | 64 | 9 | `6` 32, `2000` 21, `14` 5, `21` 1, `32` 1, `45` 1, `200` 1, `400` 1 |
| 62 | 227 | 1 | `1` 227 |
| 64 | 457 | 1 | `1` 457 |
| 67 | 430 | 1 | `1` 430 |
| 71 | 396 | 208 | `94` 18, `105` 18, `9629` 17, `4519` 16, `9628` 16, `9627` 15, `9632` 15, `9626` 14 |
| 87 | 107 | 1 | `1` 107 |
| 96 | 385 | 1 | `1` 385 |
| 103 | 1 | 1 | `1` 1 |
| 108 | 160 | 30 | `54` 100, `3290` 18, `12719` 15, `11` 1, `779` 1, `2035` 1, `2044` 1, `2045` 1 |
| 116 | 34 | 1 | `1` 34 |
| 128 | 21 | 5 | `1.067000` 15, `0.630000` 2, `1.5` 2, `2.03` 1, `0.64` 1 |
| 129 | 6 | 4 | `0.630000` 2, `1.5` 2, `2.03` 1, `0.5` 1 |
| 138 | 411 | 1 | `1` 411 |
| 155 | 844 | 31 | `1` 575, `2` 107, `3` 44, `10` 36, `5` 16, `7706` 16, `2340` 6, `4` 5 |
| 170 | 6 | 4 | `4` 3, `2` 1, `3` 1, `6` 1 |
| 200 | 20 | 1 | `1` 20 |
| 201 | 15 | 1 | `1` 15 |
| 292 | 56 | 29 | `0.1` 4, `0.01` 3, `1.05` 3, `0.07` 3, `0.13` 2, `0.12` 2, `0.14` 2, `0.21` 2 |
| 293 | 1 | 1 | `1.45` 1 |
| 298 | 45 | 17 | `5` 13, `4.99` 6, `0.6` 4, `50000` 3, `1` 2, `2` 2, `12` 2, `3.5` 2 |
| 299 | 2 | 1 | `0.86` 2 |
| 300 | 8 | 4 | `100000` 3, `10` 2, `20` 2, `0.52` 1 |
| 301 | 1 | 1 | `3.7` 1 |
| 305 | 6 | 1 | `1` 6 |
| 306 | 74 | 1 | `1` 74 |
| 307 | 72 | 1 | `1` 72 |
| 308 | 4 | 2 | `200000` 3, `170` 1 |
| 316 | 36 | 12 | `2.31` 10, `5` 6, `10` 6, `1` 3, `1000` 3, `4.17` 2, `50` 1, `60` 1 |
| 318 | 16 | 1 | `5` 16 |
| 320 | 16 | 1 | `0.25` 16 |
| 324 | 16 | 1 | `2` 16 |
| 326 | 17 | 2 | `0.25` 16, `1.04` 1 |
| 328 | 16 | 1 | `70` 16 |
| 330 | 17 | 2 | `0.2` 16, `40` 1 |
| 332 | 16 | 1 | `2` 16 |
| 334 | 26 | 10 | `0.1` 10, `2` 3, `10.000000` 3, `10` 2, `0.5` 2, `0.2` 2, `6` 1, `3.33` 1 |
| 335 | 2 | 1 | `2.9` 2 |
| 336 | 24 | 1 | `1` 24 |
| 337 | 16 | 1 | `1` 16 |
| 338 | 16 | 1 | `1` 16 |
| 339 | 46 | 1 | `1` 46 |
| 340 | 5 | 2 | `-90` 3, `180` 2 |
| 356 | 1 | 1 | `1` 1 |
| 357 | 1 | 1 | `-30` 1 |
| 359 | 1 | 1 | `200` 1 |
| 361 | 31 | 14 | `2` 8, `27.77` 6, `100` 3, `4` 2, `10` 2, `50` 2, `5` 1, `20` 1 |
| 362 | 6 | 1 | `29.62` 6 |
| 363 | 1 | 1 | `5` 1 |
| 365 | 2 | 1 | `1` 2 |
| 367 | 37 | 2 | `2` 32, `1` 5 |
| 372 | 8 | 1 | `1` 8 |
| 507 | 40 | 1 | `1` 40 |
| 534 | 2 | 2 | `47` 1, `614` 1 |
| 558 | 1 | 1 | `1` 1 |
| 561 | 1 | 1 | `100` 1 |
| 562 | 1 | 1 | `50` 1 |
| 564 | 1 | 1 | `293` 1 |
| 572 | 6 | 2 | `2` 4, `1` 2 |

## 1346 (47867 objects in 331 levels)

| key | set on | distinct | common values |
|---|---|---|---|
| 4 | 250 | 1 | `1` 250 |
| 5 | 47 | 1 | `1` 47 |
| 6 | 4514 | 40 | `7.39` 3840, `7.18` 132, `-90` 98, `-90.000000` 66, `-12` 65, `-36` 30, `-21` 29, `-62` 28 |
| 10 | 42124 | 1365 | `0.5` 8716, `1` 3185, `2` 1590, `0.3` 1450, `0.070000` 1248, `0.1` 1205, `0.2` 1024, `10` 978 |
| 11 | 579 | 1 | `1` 579 |
| 18 | 1070 | 1068 | `42417` 2, `42418` 2, `155` 1, `595` 1, `904` 1, `905` 1, `1565` 1, `2106` 1 |
| 20 | 28966 | 258 | `5` 2204, `1` 2128, `4` 2120, `3` 2047, `6` 1884, `2` 1787, `10` 1231, `9` 797 |
| 21 | 480 | 29 | `391` 144, `1` 73, `1004` 55, `7` 45, `1003` 28, `5` 20, `905` 18, `1011` 18 |
| 24 | 4170 | 9 | `5` 2948, `11` 711, `9` 180, `3` 137, `1` 102, `-1` 38, `7` 27, `-3` 23 |
| 25 | 6408 | 12 | `2` 6270, `1` 37, `-1` 36, `12` 27, `3` 17, `47` 7, `-5` 5, `-13` 4 |
| 30 | 33423 | 21 | `1` 7804, `13` 5391, `18` 5340, `12` 3343, `0` 1916, `15` 1725, `6` 1496, `14` 976 |
| 32 | 50 | 8 | `0.5` 17, `2` 8, `0.75` 6, `0.83` 6, `1.5` 5, `0.85` 4, `1.25` 3, `2.5` 1 |
| 34 | 3 | 1 | `1` 3 |
| 36 | 47867 | 1 | `1` 47867 |
| 41 | 239 | 1 | `1` 239 |
| 43 | 239 | 17 | `0a1a0.8a0a0` 144, `23a1a1a0a0` 43, `-7a1a0.9a1a0` 12, `0a1a0a0a0` 10, `5a0.4a1.58a0a0` 4, `150a1a1a0a0` 4, `0a1a0.76a0a0` 3, `-40a0.3a1a1a0` 3 |
| 51 | 47856 | 3689 | `702` 398, `16` 271, `8` 215, `17` 198, `10` 192, `145` 177, `9` 173, `149` 157 |
| 57 | 17919 | 1470 | `702` 1459, `686` 575, `54` 488, `989` 464, `2794` 459, `433` 404, `634` 360, `3477` 307 |
| 61 | 4909 | 122 | `67` 697, `455` 445, `1300` 304, `51` 281, `200` 223, `600` 158, `102` 142, `70` 137 |
| 62 | 5668 | 1 | `1` 5668 |
| 64 | 25435 | 1 | `1` 25435 |
| 67 | 22064 | 1 | `1` 22064 |
| 68 | 42029 | 956 | `90` 2208, `135` 1973, `-135` 1957, `10` 1734, `-10` 1711, `20` 1538, `-20` 1437, `5` 1325 |
| 69 | 13266 | 133 | `0` 5663, `1` 2061, `-1` 887, `2` 631, `3` 443, `10` 435, `-2` 421, `5` 315 |
| 70 | 7034 | 2 | `0` 6784, `1` 250 |
| 71 | 43378 | 3319 | `0` 1530, `702` 397, `563` 275, `138` 243, `136` 218, `148` 209, `196` 195, `10` 190 |
| 85 | 47867 | 129 | `2` 42655, `2.000000` 3607, `3.45` 165, `1.1` 149, `4` 140, `1.73` 132, `3.27` 71, `0.320000` 60 |
| 87 | 4445 | 1 | `1` 4445 |
| 96 | 10894 | 1 | `1` 10894 |
| 100 | 159 | 1 | `1` 159 |
| 103 | 2381 | 1 | `1` 2381 |
| 108 | 6558 | 1008 | `943` 413, `3668` 216, `1010` 127, `1` 73, `1008` 71, `1011` 70, `1006` 66, `1007` 66 |
| 116 | 1713 | 1 | `1` 1713 |
| 121 | 19 | 1 | `1` 19 |
| 128 | 2491 | 137 | `0.5` 782, `0.372000` 120, `0.500000` 111, `0.671` 109, `0.798` 92, `0.67` 70, `0.58` 66, `2` 63 |
| 129 | 1964 | 95 | `0.5` 703, `0.171` 123, `0.411000` 120, `0.500000` 111, `2.21` 70, `0.25` 68, `2` 64, `1.652` 62 |
| 131 | 65 | 8 | `270` 24, `267.730011` 13, `-7` 9, `15.89` 9, `-4` 4, `-1` 3, `3.77` 2, `0` 1 |
| 132 | 65 | 6 | `-90` 24, `0` 22, `268.000000` 13, `1.87` 3, `10.25` 2, `0.24` 1 |
| 134 | 5 | 1 | `1` 5 |
| 135 | 50 | 1 | `1` 50 |
| 138 | 78 | 1 | `1` 78 |
| 155 | 41028 | 233 | `1` 22923, `2` 5750, `3` 3639, `5` 2003, `33` 691, `6` 638, `1717` 517, `8461` 463 |
| 170 | 711 | 13 | `14` 173, `9` 128, `6` 94, `3` 83, `4` 78, `8` 57, `13` 48, `1` 17 |
| 200 | 93 | 1 | `1` 93 |
| 279 | 2 | 1 | `1` 2 |
| 343 | 15 | 2 | `1` 12, `9` 3 |
| 356 | 72 | 1 | `1` 72 |
| 372 | 302 | 1 | `1` 302 |
| 394 | 102 | 1 | `1` 102 |
| 397 | 349 | 1 | `1` 349 |
| 401 | 220 | 65 | `94` 18, `105` 18, `5220` 18, `312` 16, `313` 16, `250` 12, `263` 12, `352` 12 |
| 402 | 103 | 29 | `180` 40, `-90` 9, `90` 5, `8` 4, `-240` 3, `7` 2, `14` 2, `21` 2 |
| 403 | 53 | 5 | `20` 35, `100` 9, `8` 6, `5` 2, `1` 1 |
| 444 | 4 | 1 | `1` 4 |
| 507 | 2248 | 1 | `1` 2248 |
| 516 | 5 | 3 | `1` 3, `256` 1, `289` 1 |
| 517 | 13 | 1 | `1106247680` 13 |
| 518 | 2 | 2 | `204` 1, `289` 1 |
| 519 | 13 | 1 | `1` 13 |
| 534 | 101 | 1 | `23` 101 |

