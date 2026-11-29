# Generator study, cycle 21

128 / 128 pieces, 2026-11-29T10:51 UTC. Medians per tier: inputs/s, tightest window ms, median window ms, longest empty s, route span rows, (ball / spider) median flip rows and share of flips 6+ rows, share of pieces with any flag.

## entrance

| tier | n | inputs/s | tight ms | median ms | empty s | span | flips | 6+ | flagged | top flags |
|---|---|---|---|---|---|---|---|---|---|---|
| easy | 4 | 0.62 | 238 | 250 | 1.65 | 5.9 | - | - | 75% | cliff 3, empty 1 |
| normal | 4 | 0.62 | 238 | 254 | 1.52 | 5.9 | - | - | 75% | cliff 3, empty 1 |
| harder | 4 | 0.83 | 142 | 238 | 1.29 | 5.9 | - | - | 75% | cliff 3, heldride 1 |
| extreme | 4 | 1.04 | 142 | 142 | 1.15 | 5.9 | - | - | 100% | loose 4, heldride 2 |

Falls (cube / robot, rows):

| tier | after a jump / piece | walk-offs / piece | median fall | biggest | jumps / piece |
|---|---|---|---|---|---|
| easy | 0.0 | 0.0 | - | - | 2.8 |
| normal | 0.0 | 0.0 | - | - | 2.8 |
| harder | 0.0 | 0.0 | - | - | 3.8 |
| extreme | 0.0 | 0.0 | - | - | 4.8 |

Gradual over the tiers. (inputs/s 0.62 -> 1.04, median window 250 -> 142 ms)

## opencube

| tier | n | inputs/s | tight ms | median ms | empty s | span | flips | 6+ | flagged | top flags |
|---|---|---|---|---|---|---|---|---|---|---|
| easy | 4 | 1.04 | 158 | 242 | 1.41 | 6.1 | - | - | 100% | cliff 3, offmap 2, outside 1 |
| normal | 4 | 1.25 | 158 | 242 | 1.46 | 6.1 | - | - | 100% | cliff 3, outside 2, offmap 2 |
| harder | 4 | 1.66 | 142 | 204 | 1.13 | 6.1 | - | - | 100% | cliff 4, outside 3, heldride 2 |
| extreme | 4 | 1.66 | 83 | 125 | 0.93 | 6.1 | - | - | 100% | loose 4, outside 3, offmap 2 |

Falls (cube / robot, rows):

| tier | after a jump / piece | walk-offs / piece | median fall | biggest | jumps / piece |
|---|---|---|---|---|---|
| easy | 1.8 | 0.0 | 2 | 3 | 4.8 |
| normal | 1.8 | 0.0 | 2 | 3 | 5.3 |
| harder | 2.5 | 0.0 | 2 | 3 | 7.0 |
| extreme | 2.5 | 0.0 | 2 | 3 | 7.5 |

Gradual over the tiers. (inputs/s 1.04 -> 1.66, median window 242 -> 125 ms)

## closecube

| tier | n | inputs/s | tight ms | median ms | empty s | span | flips | 6+ | flagged | top flags |
|---|---|---|---|---|---|---|---|---|---|---|
| easy | 4 | 0.83 | 238 | 283 | 1.5 | 3 | 3 | 0% | 25% | sunk 1 |
| normal | 4 | 0.83 | 142 | 238 | 1.5 | 3 | 3 | 0% | 25% | sunk 1 |
| harder | 4 | 0.83 | 142 | 142 | 1.41 | 3 | 3 | 0% | 25% | heldride 1, sunk 1 |
| extreme | 4 | 0.83 | 142 | 142 | 1.41 | 3 | 3 | 0% | 100% | loose 4, heldride 1, sunk 1 |

Falls (cube / robot, rows):

| tier | after a jump / piece | walk-offs / piece | median fall | biggest | jumps / piece |
|---|---|---|---|---|---|
| easy | 0.0 | 0.0 | - | - | 3.8 |
| normal | 0.0 | 0.0 | - | - | 3.8 |
| harder | 0.0 | 0.0 | - | - | 4.0 |
| extreme | 0.0 | 0.0 | - | - | 4.0 |

Gradual over the tiers. (inputs/s 0.83 -> 0.83, median window 283 -> 142 ms)

## staircase

| tier | n | inputs/s | tight ms | median ms | empty s | span | flips | 6+ | flagged | top flags |
|---|---|---|---|---|---|---|---|---|---|---|
| easy | 4 | 1.45 | 296 | 363 | 1.32 | 6.1 | - | - | 25% | end 1 |
| normal | 4 | 1.25 | 242 | 404 | 1.61 | 6.1 | - | - | 0% |  |
| harder | 4 | 1.25 | 142 | 288 | 1.7 | 6.1 | - | - | 50% | heldride 2 |
| extreme | 4 | 1.25 | 121 | 296 | 1.25 | 6.1 | - | - | 100% | loose 4, heldride 2 |

Falls (cube / robot, rows):

| tier | after a jump / piece | walk-offs / piece | median fall | biggest | jumps / piece |
|---|---|---|---|---|---|
| easy | 0.0 | 1.5 | 1 | 1 | 6.3 |
| normal | 0.0 | 1.8 | 1 | 1 | 5.8 |
| harder | 0.0 | 1.8 | 1 | 1 | 5.8 |
| extreme | 0.0 | 1.5 | 1 | 1 | 6.3 |

Not gradual: inputs/s falls easy -> normal (1.45 -> 1.25); median window widens easy -> normal (363 -> 404 ms). (inputs/s 1.45 -> 1.25, median window 363 -> 296 ms)

## hanging

| tier | n | inputs/s | tight ms | median ms | empty s | span | flips | 6+ | flagged | top flags |
|---|---|---|---|---|---|---|---|---|---|---|
| easy | 4 | 1.04 | 242 | 254 | 1.27 | 4.1 | - | - | 50% | low 2, sunk 1 |
| normal | 4 | 1.04 | 142 | 300 | 1.52 | 4.1 | - | - | 50% | low 2, sunk 1 |
| harder | 4 | 1.25 | 142 | 142 | 1.12 | 4.1 | - | - | 100% | heldride 2, low 2 |
| extreme | 4 | 1.45 | 142 | 142 | 1.18 | 4.1 | - | - | 100% | loose 4, heldride 2, low 2 |

Falls (cube / robot, rows):

| tier | after a jump / piece | walk-offs / piece | median fall | biggest | jumps / piece |
|---|---|---|---|---|---|
| easy | 0.0 | 0.8 | 2 | 2 | 4.8 |
| normal | 0.0 | 1.5 | 2 | 2 | 4.8 |
| harder | 0.0 | 0.5 | 2 | 2 | 6.3 |
| extreme | 0.0 | 0.5 | 2 | 2 | 6.5 |

Not gradual: median window widens easy -> normal (254 -> 300 ms). (inputs/s 1.04 -> 1.45, median window 254 -> 142 ms)

## my-mwz1637w

| tier | n | inputs/s | tight ms | median ms | empty s | span | flips | 6+ | flagged | top flags |
|---|---|---|---|---|---|---|---|---|---|---|
| easy | 4 | 1.87 | 246 | 271 | 1.05 | 8 | 2 | 0% | 100% | cliff 4 |
| normal | 4 | 1.87 | 221 | 267 | 0.85 | 7.1 | 0 | 0% | 100% | cliff 4 |
| harder | 4 | 1.66 | 221 | 283 | 1.27 | 7 | 1 | 0% | 100% | heldride 4, cliff 4 |
| extreme | 4 | 1.66 | 221 | 279 | 1.25 | 7 | 2 | 0% | 100% | heldride 4, cliff 4 |

Falls (cube / robot, rows):

| tier | after a jump / piece | walk-offs / piece | median fall | biggest | jumps / piece |
|---|---|---|---|---|---|
| easy | 1.0 | 0.3 | 1 | 3 | 8.5 |
| normal | 2.0 | 0.3 | 1 | 5 | 8.8 |
| harder | 2.3 | 1.0 | 1 | 2 | 7.8 |
| extreme | 1.8 | 0.8 | 1 | 4 | 7.5 |

Not gradual: inputs/s falls normal -> harder (1.87 -> 1.66); median window widens normal -> harder (267 -> 283 ms). (inputs/s 1.87 -> 1.66, median window 271 -> 279 ms)

## my-mwz2haf0

| tier | n | inputs/s | tight ms | median ms | empty s | span | flips | 6+ | flagged | top flags |
|---|---|---|---|---|---|---|---|---|---|---|
| easy | 4 | 1.45 | 238 | 246 | 1.36 | 9.2 | - | - | 75% | sunk 2, tight 1, low 1 |
| normal | 4 | 1.66 | 238 | 263 | 1.09 | 8.7 | 4.6 | 0% | 50% | sunk 2, cliff 1 |
| harder | 4 | 1.66 | 83 | 250 | 1.19 | 8.7 | 4.8 | 0% | 75% | heldride 2, sunk 1, cliff 1 |
| extreme | 4 | 1.87 | 83 | 242 | 0.96 | 8 | 3.9 | 0% | 75% | heldride 2, sunk 1, cliff 1 |

Falls (cube / robot, rows):

| tier | after a jump / piece | walk-offs / piece | median fall | biggest | jumps / piece |
|---|---|---|---|---|---|
| easy | 0.8 | 0.0 | 3 | 4 | 5.8 |
| normal | 0.8 | 0.0 | 3 | 4 | 7.0 |
| harder | 0.8 | 0.0 | 3 | 4 | 7.8 |
| extreme | 1.0 | 0.0 | 2 | 4 | 9.0 |

Not gradual: median window widens easy -> normal (246 -> 263 ms). (inputs/s 1.45 -> 1.87, median window 246 -> 242 ms)

## my-mwzejbmf

| tier | n | inputs/s | tight ms | median ms | empty s | span | flips | 6+ | flagged | top flags |
|---|---|---|---|---|---|---|---|---|---|---|
| easy | 4 | 0.83 | 179 | 296 | 1.65 | 7.3 | - | - | 100% | outside 3, sunk 2, cliff 1 |
| normal | 4 | 1.04 | 179 | 338 | 1.07 | 7.3 | - | - | 100% | outside 3, cliff 2, sunk 2 |
| harder | 4 | 1.25 | 208 | 338 | 1.37 | 7.3 | 3.8 | 0% | 100% | unforced 2, cliff 2, outside 2 |
| extreme | 4 | 1.25 | 200 | 363 | 1.23 | 9.3 | 7.1 | 100% | 100% | cliff 3, sunk 2, low 1 |

Falls (cube / robot, rows):

| tier | after a jump / piece | walk-offs / piece | median fall | biggest | jumps / piece |
|---|---|---|---|---|---|
| easy | 1.3 | 0.0 | 3 | 4 | 4.3 |
| normal | 1.5 | 0.0 | 3 | 4 | 5.0 |
| harder | 2.3 | 0.0 | 2 | 4 | 5.8 |
| extreme | 2.8 | 0.0 | 2 | 4 | 5.8 |

Not gradual: median window widens easy -> normal (296 -> 338 ms); median window widens harder -> extreme (338 -> 363 ms). (inputs/s 0.83 -> 1.25, median window 296 -> 363 ms)

## Bad stats, worst first

- entrance extreme: loose on 4 of 4
- opencube harder: cliff on 4 of 4
- opencube extreme: loose on 4 of 4
- closecube extreme: loose on 4 of 4
- staircase extreme: loose on 4 of 4
- hanging extreme: loose on 4 of 4
- my-mwz1637w easy: cliff on 4 of 4
- my-mwz1637w normal: cliff on 4 of 4
- my-mwz1637w harder: heldride on 4 of 4
- my-mwz1637w harder: cliff on 4 of 4
- my-mwz1637w extreme: heldride on 4 of 4
- my-mwz1637w extreme: cliff on 4 of 4
- staircase: inputs/s falls easy -> normal (1.45 -> 1.25)
- staircase: median window widens easy -> normal (363 -> 404 ms)
- hanging: median window widens easy -> normal (254 -> 300 ms)
- my-mwz1637w: inputs/s falls normal -> harder (1.87 -> 1.66)
- my-mwz1637w: median window widens normal -> harder (267 -> 283 ms)
- my-mwz2haf0: median window widens easy -> normal (246 -> 263 ms)
- my-mwzejbmf: median window widens easy -> normal (296 -> 338 ms)
- my-mwzejbmf: median window widens harder -> extreme (338 -> 363 ms)
- entrance easy: cliff on 3 of 4
- entrance normal: cliff on 3 of 4
- entrance harder: cliff on 3 of 4
- opencube easy: cliff on 3 of 4
- opencube normal: cliff on 3 of 4
- opencube harder: outside on 3 of 4
- opencube extreme: outside on 3 of 4
- my-mwzejbmf easy: outside on 3 of 4
- my-mwzejbmf normal: outside on 3 of 4
- my-mwzejbmf extreme: cliff on 3 of 4
- entrance extreme: heldride on 2 of 4
- opencube easy: offmap on 2 of 4
- opencube normal: outside on 2 of 4
- opencube normal: offmap on 2 of 4
- opencube harder: heldride on 2 of 4
- opencube harder: offmap on 2 of 4
- opencube extreme: offmap on 2 of 4
- staircase harder: heldride on 2 of 4
- staircase extreme: heldride on 2 of 4
- hanging easy: low on 2 of 4
