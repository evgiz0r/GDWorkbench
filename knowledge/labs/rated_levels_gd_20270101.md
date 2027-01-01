# Our rated levels in GD, one play each (2027-01-01)

Played from file by `tools/playtest.js` on the presses saved in each spec. Logs: `gdlm_<name>_20270101.tsv.gz` (the form of tools/gdruns.js); compared by `tools/ladderlab/ourplay.js`.

| level | GD | killed by | GD and the simulation first part | cause | lowest full second |
|---|---|---|---|---|---|
| GDLM 142, 4 stars (48 s) | died 22.07 s, tick 5297, block 260, ship | saw 1705 at 7817.9, 82.7 | 17.98 s, tick 4314, x 6523, ship | thrown off a slope's top that level blocks follow (SHIPTIPFLAT) | 58.9 fps |
| GDLM 140, 8 stars (48 s) | died 29.19 s, tick 7005, block 385, ship | saw 1705 at 11564.6, 194.1 | 23.46 s, tick 5631, x 9749, spider then ship on the ground | the zoom and offset at x 9742.5 still easing (GROUNDEDGE) | 59.1 fps |
| GDLM 141, medium demon (81 s) | **CLEARED**, first try, 81.67 s, 19600 ticks | - | 23.43 s, tick 5624, one tick, 0.5 | (16.5 s and 46 s were the simulation's mistakes: CRESTBOX, ROOFZOOM) | 57.0 fps |

- With these rules the simulation follows each play to its end. The levels are unchanged; their routes need planning again.
- 142: the spec's last presses die in the simulation at 46.6 s (wave, a block), on main's simulation too, so its last second was searched again for this play. GD never got that far.

## New routes, the same evening (presses in viewer/routes.jsonl; logs `gdlm_<name>_20270101_b.tsv.gz`)

| level | GD | GD and the simulation first part | lowest full second | worst frame |
|---|---|---|---|---|
| GDLM 142, 4 stars | **CLEARED**, one play, 48.50 s, 11639 ticks | 47.48 s, tick 11396, in the last second | 43.4 fps | 122 ms at x 151 |
| GDLM 140, 8 stars | **CLEARED**, one play, 49.25 s, 11820 ticks | 48.25 s, tick 11579, in the last second | 59.0 fps | 34.5 ms at x 0 |

All three rated levels are cleared in GD now.

## GDLM 141, its new version (built again by the judge, route with a margin), 2027-01-02

Level `a30571ab`, route `levels/gdlm_141_rated_medium_demon.planned.json` `0e5c335a` (git blobs), 432 inputs; log `gdlm_141_rated_medium_demon_20270102.tsv.gz`.

| level | GD | GD and the simulation first part | lowest full second | worst frame |
|---|---|---|---|---|
| GDLM 141, medium demon (80 s) | **CLEARED**, first try, 80.77 s, 19384 ticks | 55.84 s, tick 13401: a swing held under blocks is made a wave a tick sooner in GD, 1.97 apart for 6 ticks, then together again (the same at 47.2 s for one tick; for good only in the last second, 79.77 s) | 52.3 fps | 128.8 ms at x 19210 (28 of 4896 over 20 ms, 2 over 33 ms) |
