# Generator study, cycle 4

90 / 90 pieces, 2026-11-29T11:38 UTC. Medians per tier: inputs/s, tightest window ms, median window ms, longest empty s, route span rows, (ball / spider) median flip rows and share of flips 6+ rows, share of pieces with any flag.

## closecube

| tier | n | inputs/s | tight ms | median ms | empty s | span | flips | 6+ | flagged | top flags |
|---|---|---|---|---|---|---|---|---|---|---|
| harder | 6 | 0.83 | 63 | 142 | 1.44 | 3 | 3 | 0% | 33% | sunk 2 |
| insane | 6 | 0.83 | 63 | 142 | 1.44 | 3 | 3 | 0% | 50% | loose 3, sunk 2 |
| extreme | 6 | 0.83 | 63 | 142 | 1.44 | 3 | 3 | 0% | 50% | loose 3, sunk 2 |

Falls (cube / robot, rows):

| tier | after a jump / piece | walk-offs / piece | median fall | biggest | jumps / piece |
|---|---|---|---|---|---|
| harder | 0.0 | 0.0 | - | - | 4.0 |
| insane | 0.0 | 0.0 | - | - | 4.0 |
| extreme | 0.0 | 0.0 | - | - | 4.0 |

Gradual over the tiers. (inputs/s 0.83 -> 0.83, median window 142 -> 142 ms)

## hanging

| tier | n | inputs/s | tight ms | median ms | empty s | span | flips | 6+ | flagged | top flags |
|---|---|---|---|---|---|---|---|---|---|---|
| harder | 6 | 1.25 | 63 | 142 | 1.22 | 4.1 | - | - | 83% | heldride 3, low 2 |
| insane | 6 | 1.25 | 63 | 142 | 0.99 | 4.1 | - | - | 83% | loose 5, heldride 3, low 3 |
| extreme | 6 | 1.25 | 63 | 142 | 1.23 | 4.1 | - | - | 100% | loose 6, heldride 4, low 3 |

Falls (cube / robot, rows):

| tier | after a jump / piece | walk-offs / piece | median fall | biggest | jumps / piece |
|---|---|---|---|---|---|
| harder | 0.0 | 0.7 | 2 | 2 | 6.0 |
| insane | 0.0 | 0.5 | 1 | 2 | 6.2 |
| extreme | 0.0 | 0.5 | 1 | 2 | 6.2 |

Gradual over the tiers. (inputs/s 1.25 -> 1.25, median window 142 -> 142 ms)

## opencube

| tier | n | inputs/s | tight ms | median ms | empty s | span | flips | 6+ | flagged | top flags |
|---|---|---|---|---|---|---|---|---|---|---|
| harder | 6 | 1.45 | 142 | 200 | 1.13 | 6.1 | - | - | 100% | cliff 5, heldride 4, outside 3 |
| insane | 6 | 1.45 | 100 | 158 | 0.99 | 6.1 | - | - | 100% | loose 5, heldride 3, outside 2 |
| extreme | 6 | 1.45 | 100 | 125 | 1 | 6.1 | - | - | 100% | loose 6, outside 3, offmap 2 |

Falls (cube / robot, rows):

| tier | after a jump / piece | walk-offs / piece | median fall | biggest | jumps / piece |
|---|---|---|---|---|---|
| harder | 2.7 | 0.0 | 1 | 3 | 6.7 |
| insane | 2.7 | 0.0 | 1 | 3 | 6.8 |
| extreme | 2.7 | 0.0 | 1 | 3 | 7.2 |

Gradual over the tiers. (inputs/s 1.45 -> 1.45, median window 200 -> 125 ms)

## staircase

| tier | n | inputs/s | tight ms | median ms | empty s | span | flips | 6+ | flagged | top flags |
|---|---|---|---|---|---|---|---|---|---|---|
| harder | 6 | 1.25 | 142 | 296 | 1.48 | 6.1 | - | - | 33% | heldride 2 |
| insane | 6 | 1.25 | 83 | 296 | 1.45 | 5.1 | - | - | 100% | loose 6, heldride 2, empty 1 |
| extreme | 6 | 1.25 | 83 | 296 | 1.7 | 5.1 | - | - | 100% | loose 6, heldride 2, empty 2 |

Falls (cube / robot, rows):

| tier | after a jump / piece | walk-offs / piece | median fall | biggest | jumps / piece |
|---|---|---|---|---|---|
| harder | 0.0 | 1.8 | 1 | 1 | 5.7 |
| insane | 0.0 | 0.8 | 1 | 1 | 5.2 |
| extreme | 0.0 | 1.0 | 1 | 1 | 5.0 |

Gradual over the tiers. (inputs/s 1.25 -> 1.25, median window 296 -> 296 ms)

## entrance

| tier | n | inputs/s | tight ms | median ms | empty s | span | flips | 6+ | flagged | top flags |
|---|---|---|---|---|---|---|---|---|---|---|
| harder | 6 | 0.83 | 142 | 238 | 1.29 | 5.9 | - | - | 83% | cliff 4, heldride 2 |
| insane | 6 | 0.83 | 142 | 158 | 1.48 | 5.9 | - | - | 100% | loose 6, cliff 4, heldride 2 |
| extreme | 6 | 1.04 | 142 | 142 | 1.35 | 5.9 | - | - | 100% | loose 6, heldride 4, cliff 2 |

Falls (cube / robot, rows):

| tier | after a jump / piece | walk-offs / piece | median fall | biggest | jumps / piece |
|---|---|---|---|---|---|
| harder | 0.0 | 0.0 | - | - | 3.8 |
| insane | 0.0 | 0.0 | - | - | 4.0 |
| extreme | 0.0 | 0.0 | - | - | 4.7 |

Gradual over the tiers. (inputs/s 0.83 -> 1.04, median window 238 -> 142 ms)

## Bad stats, worst first

- hanging extreme: loose on 6 of 6
- opencube extreme: loose on 6 of 6
- staircase insane: loose on 6 of 6
- staircase extreme: loose on 6 of 6
- entrance insane: loose on 6 of 6
- entrance extreme: loose on 6 of 6
- hanging insane: loose on 5 of 6
- opencube harder: cliff on 5 of 6
- opencube insane: loose on 5 of 6
- hanging extreme: heldride on 4 of 6
- opencube harder: heldride on 4 of 6
- entrance harder: cliff on 4 of 6
- entrance insane: cliff on 4 of 6
- entrance extreme: heldride on 4 of 6
- closecube insane: loose on 3 of 6
- closecube extreme: loose on 3 of 6
- hanging harder: heldride on 3 of 6
- hanging insane: heldride on 3 of 6
- hanging insane: low on 3 of 6
- hanging extreme: low on 3 of 6
- opencube harder: outside on 3 of 6
- opencube insane: heldride on 3 of 6
- opencube extreme: outside on 3 of 6
