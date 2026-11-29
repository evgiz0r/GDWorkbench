# Generator study, cycle 5

128 / 128 pieces, 2026-11-29T12:00 UTC. Medians per tier: inputs/s, tightest window ms, median window ms, longest empty s, route span rows, (ball / spider) median flip rows and share of flips 6+ rows, share of pieces with any flag.

## closecube

| tier | n | inputs/s | tight ms | median ms | empty s | span | flips | 6+ | flagged | top flags |
|---|---|---|---|---|---|---|---|---|---|---|
| easy | 4 | 0.83 | 238 | 288 | 1.5 | 3 | 3 | 0% | 25% | sunk 1 |
| harder | 4 | 0.83 | 83 | 133 | 1.45 | 3 | 3 | 0% | 25% | sunk 1 |
| insane | 4 | 0.83 | 104 | 142 | 1.45 | 3 | 3 | 0% | 25% | sunk 1 |
| extreme | 4 | 0.83 | 104 | 104 | 1.45 | 3 | 3 | 0% | 25% | sunk 1 |

Falls (cube / robot, rows):

| tier | after a jump / piece | walk-offs / piece | median fall | biggest | jumps / piece |
|---|---|---|---|---|---|
| easy | 0.0 | 0.0 | - | - | 3.8 |
| harder | 0.0 | 0.0 | - | - | 4.0 |
| insane | 0.0 | 0.0 | - | - | 4.0 |
| extreme | 0.0 | 0.0 | - | - | 4.0 |

Not gradual: median window widens harder -> insane (133 -> 142 ms). (inputs/s 0.83 -> 0.83, median window 288 -> 104 ms)

## hanging

| tier | n | inputs/s | tight ms | median ms | empty s | span | flips | 6+ | flagged | top flags |
|---|---|---|---|---|---|---|---|---|---|---|
| easy | 4 | 1.04 | 242 | 263 | 1.27 | 4.1 | - | - | 50% | low 2, sunk 1 |
| harder | 4 | 1.25 | 79 | 142 | 1.22 | 4.1 | - | - | 25% | low 1 |
| insane | 4 | 1.25 | 83 | 129 | 1.24 | 4.1 | - | - | 50% | low 2 |
| extreme | 4 | 1.25 | 92 | 113 | 1.24 | 4.1 | - | - | 75% | low 2, heldride 1 |

Falls (cube / robot, rows):

| tier | after a jump / piece | walk-offs / piece | median fall | biggest | jumps / piece |
|---|---|---|---|---|---|
| easy | 0.0 | 0.8 | 2 | 2 | 4.8 |
| harder | 0.0 | 0.8 | 2 | 2 | 6.0 |
| insane | 0.0 | 0.5 | 2 | 2 | 6.0 |
| extreme | 0.0 | 0.5 | 2 | 2 | 6.0 |

Gradual over the tiers. (inputs/s 1.04 -> 1.25, median window 263 -> 113 ms)

## opencube

| tier | n | inputs/s | tight ms | median ms | empty s | span | flips | 6+ | flagged | top flags |
|---|---|---|---|---|---|---|---|---|---|---|
| easy | 4 | 1.04 | 167 | 242 | 1.41 | 6.1 | - | - | 100% | cliff 3, offmap 2, outside 1 |
| harder | 4 | 1.66 | 129 | 208 | 1.13 | 6.1 | - | - | 100% | cliff 4, heldride 3, outside 3 |
| insane | 4 | 1.66 | 92 | 138 | 0.99 | 6.1 | - | - | 75% | outside 2, offmap 2, cliff 2 |
| extreme | 4 | 1.66 | 83 | 96 | 0.93 | 6.1 | - | - | 75% | outside 3, offmap 2, heldride 1 |

Falls (cube / robot, rows):

| tier | after a jump / piece | walk-offs / piece | median fall | biggest | jumps / piece |
|---|---|---|---|---|---|
| easy | 1.8 | 0.0 | 2 | 3 | 4.8 |
| harder | 2.5 | 0.0 | 2 | 3 | 7.0 |
| insane | 2.5 | 0.0 | 2 | 3 | 7.3 |
| extreme | 2.5 | 0.0 | 2 | 3 | 7.5 |

Gradual over the tiers. (inputs/s 1.04 -> 1.66, median window 242 -> 96 ms)

## staircase

| tier | n | inputs/s | tight ms | median ms | empty s | span | flips | 6+ | flagged | top flags |
|---|---|---|---|---|---|---|---|---|---|---|
| easy | 4 | 1.45 | 246 | 354 | 1.32 | 6.1 | - | - | 25% | unforced 1 |
| harder | 4 | 1.25 | 142 | 267 | 1.7 | 6.1 | - | - | 75% | heldride 2, unforced 1 |
| insane | 4 | 1.25 | 92 | 263 | 1.3 | 5.1 | - | - | 100% | loose 4, heldride 2 |
| extreme | 4 | 1.25 | 104 | 254 | 1.25 | 6.1 | - | - | 100% | loose 4, heldride 2 |

Falls (cube / robot, rows):

| tier | after a jump / piece | walk-offs / piece | median fall | biggest | jumps / piece |
|---|---|---|---|---|---|
| easy | 0.0 | 1.5 | 1 | 1 | 6.3 |
| harder | 0.0 | 1.8 | 1 | 1 | 5.8 |
| insane | 0.0 | 1.0 | 1 | 1 | 5.8 |
| extreme | 0.0 | 1.5 | 1 | 1 | 6.3 |

Not gradual: inputs/s falls easy -> harder (1.45 -> 1.25). (inputs/s 1.45 -> 1.25, median window 354 -> 254 ms)

## entrance

| tier | n | inputs/s | tight ms | median ms | empty s | span | flips | 6+ | flagged | top flags |
|---|---|---|---|---|---|---|---|---|---|---|
| easy | 4 | 0.62 | 238 | 263 | 1.65 | 5.9 | - | - | 75% | cliff 3, empty 1 |
| harder | 4 | 0.83 | 133 | 238 | 1.29 | 5.9 | - | - | 75% | cliff 3 |
| insane | 4 | 0.83 | 121 | 138 | 1.48 | 5.9 | - | - | 100% | cliff 2, heldride 2, loose 1 |
| extreme | 4 | 1.04 | 96 | 104 | 1.15 | 5.9 | - | - | 50% | heldride 2 |

Falls (cube / robot, rows):

| tier | after a jump / piece | walk-offs / piece | median fall | biggest | jumps / piece |
|---|---|---|---|---|---|
| easy | 0.0 | 0.0 | - | - | 2.8 |
| harder | 0.0 | 0.0 | - | - | 3.8 |
| insane | 0.0 | 0.0 | - | - | 3.8 |
| extreme | 0.0 | 0.0 | - | - | 4.8 |

Gradual over the tiers. (inputs/s 0.62 -> 1.04, median window 263 -> 104 ms)

## ball

| tier | n | inputs/s | tight ms | median ms | empty s | span | flips | 6+ | flagged | top flags |
|---|---|---|---|---|---|---|---|---|---|---|
| easy | 4 | 1.04 | 329 | 404 | 1.22 | 7 | 3.9 | 29% | 25% | sunk 1 |
| harder | 4 | 1.25 | 196 | 342 | 0.96 | 7 | 3.9 | 25% | 25% | nobigflip 1 |
| insane | 4 | 1.25 | 117 | 250 | 0.96 | 7 | 3.9 | 25% | 75% | loose 3, nobigflip 1 |
| extreme | 4 | 1.25 | 100 | 238 | 0.96 | 7 | 3.9 | 25% | 75% | loose 2, nobigflip 1 |

Falls (cube / robot, rows):

| tier | after a jump / piece | walk-offs / piece | median fall | biggest | jumps / piece |
|---|---|---|---|---|---|
| easy | 0.0 | 0.0 | - | - | 5.3 |
| harder | 0.0 | 0.0 | - | - | 6.0 |
| insane | 0.0 | 0.0 | - | - | 6.0 |
| extreme | 0.0 | 0.0 | - | - | 6.0 |

Gradual over the tiers. (inputs/s 1.04 -> 1.25, median window 404 -> 238 ms)

## my-mwz7nxue

| tier | n | inputs/s | tight ms | median ms | empty s | span | flips | 6+ | flagged | top flags |
|---|---|---|---|---|---|---|---|---|---|---|
| easy | 4 | 1.45 | 329 | 342 | 1.29 | 6.1 | 5.1 | 26% | 25% | nobigflip 1 |
| harder | 4 | 1.87 | 138 | 196 | 1 | 6.1 | 4.1 | 30% | 25% | nobigflip 1 |
| insane | 4 | 2.08 | 138 | 192 | 0.93 | 6.1 | 4.1 | 24% | 100% | loose 4, nobigflip 1, sunk 1 |
| extreme | 4 | 2.29 | 138 | 188 | 0.87 | 6.1 | 4.1 | 25% | 100% | loose 4, nobigflip 1 |

Falls (cube / robot, rows):

| tier | after a jump / piece | walk-offs / piece | median fall | biggest | jumps / piece |
|---|---|---|---|---|---|
| easy | 0.0 | 0.0 | - | - | 5.8 |
| harder | 0.0 | 0.0 | - | - | 7.8 |
| insane | 0.0 | 0.0 | - | - | 8.3 |
| extreme | 0.0 | 0.0 | - | - | 9.0 |

Gradual over the tiers. (inputs/s 1.45 -> 2.29, median window 342 -> 188 ms)

## my-mwzejbmf

| tier | n | inputs/s | tight ms | median ms | empty s | span | flips | 6+ | flagged | top flags |
|---|---|---|---|---|---|---|---|---|---|---|
| easy | 4 | 0.83 | 179 | 296 | 1.65 | 7.3 | - | - | 100% | outside 3, sunk 2, cliff 1 |
| harder | 4 | 1.25 | 208 | 338 | 1.37 | 7.3 | 3.8 | 0% | 100% | unforced 2, cliff 2, outside 2 |
| insane | 4 | 1.45 | 208 | 363 | 1.18 | 8.3 | 2.4 | 0% | 100% | unforced 3, cliff 3, outside 1 |
| extreme | 4 | 1.25 | 200 | 363 | 1.23 | 9.3 | 7.1 | 100% | 100% | cliff 3, sunk 2, low 1 |

Falls (cube / robot, rows):

| tier | after a jump / piece | walk-offs / piece | median fall | biggest | jumps / piece |
|---|---|---|---|---|---|
| easy | 1.3 | 0.0 | 3 | 4 | 4.3 |
| harder | 2.3 | 0.0 | 2 | 4 | 5.8 |
| insane | 2.3 | 0.0 | 2 | 4 | 6.5 |
| extreme | 2.8 | 0.0 | 2 | 4 | 5.8 |

Not gradual: median window widens easy -> harder (296 -> 338 ms); median window widens harder -> insane (338 -> 363 ms); inputs/s falls insane -> extreme (1.45 -> 1.25). (inputs/s 0.83 -> 1.25, median window 296 -> 363 ms)

## Bad stats, worst first

- opencube harder: cliff on 4 of 4
- staircase insane: loose on 4 of 4
- staircase extreme: loose on 4 of 4
- my-mwz7nxue insane: loose on 4 of 4
- my-mwz7nxue extreme: loose on 4 of 4
- closecube: median window widens harder -> insane (133 -> 142 ms)
- staircase: inputs/s falls easy -> harder (1.45 -> 1.25)
- my-mwzejbmf: median window widens easy -> harder (296 -> 338 ms)
- my-mwzejbmf: median window widens harder -> insane (338 -> 363 ms)
- my-mwzejbmf: inputs/s falls insane -> extreme (1.45 -> 1.25)
- opencube easy: cliff on 3 of 4
- opencube harder: heldride on 3 of 4
- opencube harder: outside on 3 of 4
- opencube extreme: outside on 3 of 4
- entrance easy: cliff on 3 of 4
- entrance harder: cliff on 3 of 4
- ball insane: loose on 3 of 4
- my-mwzejbmf easy: outside on 3 of 4
- my-mwzejbmf insane: unforced on 3 of 4
- my-mwzejbmf insane: cliff on 3 of 4
- my-mwzejbmf extreme: cliff on 3 of 4
- hanging easy: low on 2 of 4
- hanging insane: low on 2 of 4
- hanging extreme: low on 2 of 4
- opencube easy: offmap on 2 of 4
- opencube harder: offmap on 2 of 4
- opencube insane: outside on 2 of 4
- opencube insane: offmap on 2 of 4
- opencube insane: cliff on 2 of 4
- opencube extreme: offmap on 2 of 4
- staircase harder: heldride on 2 of 4
- staircase insane: heldride on 2 of 4
- staircase extreme: heldride on 2 of 4
- entrance insane: cliff on 2 of 4
- entrance insane: heldride on 2 of 4
- entrance extreme: heldride on 2 of 4
- ball extreme: loose on 2 of 4
- my-mwzejbmf easy: sunk on 2 of 4
- my-mwzejbmf harder: unforced on 2 of 4
- my-mwzejbmf harder: cliff on 2 of 4
