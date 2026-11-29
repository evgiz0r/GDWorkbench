# Generator study, cycle 3 (extras {"pads":0.5})

408 / 408 pieces, 2026-11-29T11:31 UTC. Medians per tier: inputs/s, tightest window ms, median window ms, longest empty s, route span rows, (ball / spider) median flip rows and share of flips 6+ rows, share of pieces with any flag.

## entrance

| tier | n | inputs/s | tight ms | median ms | empty s | span | flips | 6+ | flagged | top flags |
|---|---|---|---|---|---|---|---|---|---|---|
| easy | 4 | 0.62 | 238 | 242 | 2.15 | 7.1 | - | - | 75% | offmap 2, cliff 2, empty 1 |
| normal | 4 | 0.62 | 238 | 250 | 2.37 | 7.1 | - | - | 75% | empty 2, offmap 2, cliff 2 |
| hard | 4 | 0.62 | 142 | 233 | 2.6 | 8.1 | - | - | 100% | offmap 3, empty 2, cliff 2 |
| harder | 4 | 0.62 | 200 | 238 | 2.79 | 8.1 | - | - | 100% | offmap 3, empty 2, cliff 2 |
| insane | 4 | 0.62 | 142 | 200 | 2.63 | 8.1 | - | - | 100% | loose 4, offmap 3, empty 2 |
| extreme | 4 | 0.83 | 142 | 229 | 2 | 8.1 | - | - | 100% | offmap 4, loose 3, empty 1 |

Falls (cube / robot, rows):

| tier | after a jump / piece | walk-offs / piece | median fall | biggest | jumps / piece |
|---|---|---|---|---|---|
| easy | 0.0 | 0.0 | - | - | 2.3 |
| normal | 0.0 | 0.0 | - | - | 2.3 |
| hard | 0.0 | 0.0 | - | - | 2.5 |
| harder | 0.0 | 0.0 | - | - | 2.8 |
| insane | 0.0 | 0.0 | - | - | 2.8 |
| extreme | 0.0 | 0.0 | - | - | 3.3 |

Not gradual: median window widens insane -> extreme (200 -> 229 ms). (inputs/s 0.62 -> 0.83, median window 242 -> 229 ms)

## opencube

| tier | n | inputs/s | tight ms | median ms | empty s | span | flips | 6+ | flagged | top flags |
|---|---|---|---|---|---|---|---|---|---|---|
| easy | 4 | 0.83 | 200 | 263 | 1.89 | 6.4 | - | - | 100% | outside 3, cliff 2, offmap 2 |
| normal | 4 | 1.04 | 158 | 242 | 1.83 | 6.4 | - | - | 75% | outside 2, offmap 2, cliff 2 |
| hard | 4 | 1.45 | 200 | 258 | 2.04 | 7.4 | - | - | 100% | cliff 4, heldride 3, outside 3 |
| harder | 4 | 1.45 | 158 | 242 | 1.18 | 7.4 | - | - | 100% | outside 4, offmap 4, cliff 3 |
| insane | 4 | 1.45 | 100 | 158 | 1.27 | 7.4 | - | - | 100% | loose 4, offmap 3, heldride 2 |
| extreme | 4 | 1.45 | 100 | 142 | 1.17 | 7.4 | - | - | 100% | offmap 4, outside 3, loose 2 |

Falls (cube / robot, rows):

| tier | after a jump / piece | walk-offs / piece | median fall | biggest | jumps / piece |
|---|---|---|---|---|---|
| easy | 1.8 | 0.0 | 2 | 3 | 3.5 |
| normal | 1.8 | 0.0 | 2 | 3 | 4.5 |
| hard | 2.3 | 0.0 | 2 | 3 | 5.3 |
| harder | 2.5 | 0.0 | 2 | 3 | 6.0 |
| insane | 2.5 | 0.0 | 2 | 3 | 6.3 |
| extreme | 2.5 | 0.0 | 2 | 3 | 6.5 |

Not gradual: median window widens normal -> hard (242 -> 258 ms). (inputs/s 0.83 -> 1.45, median window 263 -> 142 ms)

## closecube

| tier | n | inputs/s | tight ms | median ms | empty s | span | flips | 6+ | flagged | top flags |
|---|---|---|---|---|---|---|---|---|---|---|
| easy | 4 | 0.83 | 238 | 283 | 1.5 | 3 | 3 | 0% | 25% | sunk 1 |
| normal | 4 | 0.83 | 142 | 238 | 1.5 | 3 | 3 | 0% | 25% | sunk 1 |
| hard | 4 | 0.83 | 142 | 142 | 1.5 | 3 | 3 | 0% | 25% | heldride 1, sunk 1 |
| harder | 4 | 0.83 | 142 | 142 | 1.41 | 3 | 3 | 0% | 25% | heldride 1, sunk 1 |
| insane | 4 | 0.83 | 142 | 142 | 1.41 | 3 | 3 | 0% | 100% | loose 4, heldride 1, sunk 1 |
| extreme | 4 | 0.83 | 142 | 142 | 1.41 | 3 | 3 | 0% | 100% | loose 4, heldride 1, sunk 1 |

Falls (cube / robot, rows):

| tier | after a jump / piece | walk-offs / piece | median fall | biggest | jumps / piece |
|---|---|---|---|---|---|
| easy | 0.0 | 0.0 | - | - | 3.8 |
| normal | 0.0 | 0.0 | - | - | 3.8 |
| hard | 0.0 | 0.0 | - | - | 3.8 |
| harder | 0.0 | 0.0 | - | - | 4.0 |
| insane | 0.0 | 0.0 | - | - | 4.0 |
| extreme | 0.0 | 0.0 | - | - | 4.0 |

Gradual over the tiers. (inputs/s 0.83 -> 0.83, median window 283 -> 142 ms)

## staircase

| tier | n | inputs/s | tight ms | median ms | empty s | span | flips | 6+ | flagged | top flags |
|---|---|---|---|---|---|---|---|---|---|---|
| easy | 4 | 1.04 | 296 | 363 | 2.13 | 8.4 | - | - | 100% | offmap 3, empty 1, end 1 |
| normal | 4 | 1.04 | 296 | 333 | 1.94 | 8.5 | - | - | 100% | offmap 4 |
| hard | 4 | 1.04 | 217 | 296 | 2.14 | 7.4 | - | - | 75% | offmap 3, heldride 1, empty 1 |
| harder | 4 | 1.04 | 217 | 279 | 2.81 | 8.4 | - | - | 100% | offmap 3, empty 2, heldride 1 |
| insane | 4 | 1.04 | 83 | 221 | 1.97 | 7.4 | - | - | 100% | loose 4, offmap 2, heldride 2 |
| extreme | 4 | 1.25 | 121 | 225 | 1.7 | 8.4 | - | - | 100% | loose 4, offmap 3, heldride 1 |

Falls (cube / robot, rows):

| tier | after a jump / piece | walk-offs / piece | median fall | biggest | jumps / piece |
|---|---|---|---|---|---|
| easy | 0.0 | 1.5 | 1 | 1 | 5.0 |
| normal | 0.0 | 1.8 | 1 | 1 | 4.5 |
| hard | 0.0 | 1.5 | 1 | 1 | 4.5 |
| harder | 0.0 | 1.8 | 1 | 1 | 4.5 |
| insane | 0.0 | 1.0 | 1 | 1 | 5.3 |
| extreme | 0.0 | 1.5 | 1 | 1 | 5.5 |

Gradual over the tiers. (inputs/s 1.04 -> 1.25, median window 363 -> 225 ms)

## hanging

| tier | n | inputs/s | tight ms | median ms | empty s | span | flips | 6+ | flagged | top flags |
|---|---|---|---|---|---|---|---|---|---|---|
| easy | 4 | 1.04 | 242 | 254 | 1.27 | 4.4 | - | - | 25% | low 1, sunk 1 |
| normal | 4 | 0.83 | 142 | 300 | 2.35 | 6.1 | - | - | 75% | empty 2, sunk 1, low 1 |
| hard | 4 | 1.04 | 142 | 146 | 1.68 | 4.4 | - | - | 25% | heldride 1, sunk 1 |
| harder | 4 | 1.25 | 142 | 142 | 1.12 | 4.1 | - | - | 100% | heldride 2, low 2 |
| insane | 4 | 1.25 | 142 | 142 | 1.28 | 4.1 | - | - | 100% | loose 4, heldride 3, low 2 |
| extreme | 4 | 1.45 | 142 | 142 | 1.18 | 4.1 | - | - | 100% | loose 4, heldride 2, low 2 |

Falls (cube / robot, rows):

| tier | after a jump / piece | walk-offs / piece | median fall | biggest | jumps / piece |
|---|---|---|---|---|---|
| easy | 0.0 | 0.8 | 2 | 2 | 4.5 |
| normal | 0.0 | 1.5 | 2 | 2 | 4.3 |
| hard | 0.0 | 0.8 | 2 | 2 | 5.0 |
| harder | 0.0 | 0.5 | 2 | 2 | 6.3 |
| insane | 0.0 | 0.5 | 2 | 2 | 6.3 |
| extreme | 0.0 | 0.5 | 2 | 2 | 6.5 |

Not gradual: inputs/s falls easy -> normal (1.04 -> 0.83); median window widens easy -> normal (254 -> 300 ms). (inputs/s 1.04 -> 1.45, median window 254 -> 142 ms)

## fly

| tier | n | inputs/s | tight ms | median ms | empty s | span | flips | 6+ | flagged | top flags |
|---|---|---|---|---|---|---|---|---|---|---|
| easy | 4 | 2.91 | 175 | 292 | 0.66 | 6.2 | - | - | 50% | sunk 1, tight 1 |
| normal | 4 | 2.91 | 183 | 304 | 0.59 | 6.2 | - | - | 50% | sunk 2 |
| hard | 4 | 2.91 | 108 | 296 | 0.86 | 7 | - | - | 25% | end 1 |
| harder | 4 | 3.32 | 171 | 296 | 0.89 | 7.4 | - | - | 25% | sunk 1 |
| insane | 4 | 3.32 | 100 | 283 | 0.78 | 7.7 | - | - | 50% | unforced 1, tight 1 |
| extreme | 4 | 4.15 | 163 | 371 | 0.65 | 8 | - | - | 75% | end 3 |

Falls (cube / robot, rows):

| tier | after a jump / piece | walk-offs / piece | median fall | biggest | jumps / piece |
|---|---|---|---|---|---|
| easy | 0.0 | 0.0 | - | - | 14.0 |
| normal | 0.0 | 0.0 | - | - | 14.0 |
| hard | 0.0 | 0.0 | - | - | 14.5 |
| harder | 0.0 | 0.0 | - | - | 15.5 |
| insane | 0.0 | 0.0 | - | - | 16.0 |
| extreme | 0.0 | 0.0 | - | - | 21.0 |

Not gradual: median window widens insane -> extreme (283 -> 371 ms). (inputs/s 2.91 -> 4.15, median window 292 -> 371 ms)

## wave

| tier | n | inputs/s | tight ms | median ms | empty s | span | flips | 6+ | flagged | top flags |
|---|---|---|---|---|---|---|---|---|---|---|
| easy | 4 | 2.08 | 354 | 404 | 0.88 | 8.2 | 5.7 | 33% | 50% | sunk 2 |
| normal | 4 | 2.49 | 317 | 367 | 0.84 | 8.2 | 4.6 | 0% | 100% | sunk 4, unforced 1 |
| hard | 4 | 3.32 | 213 | 371 | 0.9 | 8.2 | 4.8 | 0% | 75% | sunk 2, busy 1 |
| harder | 4 | 3.74 | 246 | 325 | 0.87 | 7.2 | 1 | 0% | 100% | sunk 3, busy 1 |
| insane | 4 | 4.99 | 225 | 329 | 0.64 | 8.1 | 2.8 | 0% | 100% | busy 3, sunk 2 |
| extreme | 4 | 5.4 | 225 | 338 | 0.89 | 8.1 | 4.9 | 0% | 100% | sunk 3, busy 2, unforced 1 |

Falls (cube / robot, rows):

| tier | after a jump / piece | walk-offs / piece | median fall | biggest | jumps / piece |
|---|---|---|---|---|---|
| easy | 0.0 | 0.0 | - | - | 9.0 |
| normal | 0.0 | 0.0 | - | - | 11.5 |
| hard | 0.0 | 0.0 | - | - | 17.0 |
| harder | 0.0 | 0.0 | - | - | 19.0 |
| insane | 0.0 | 0.0 | - | - | 22.0 |
| extreme | 0.0 | 0.0 | - | - | 25.5 |

Gradual over the tiers. (inputs/s 2.08 -> 5.4, median window 404 -> 338 ms)

## flappy

| tier | n | inputs/s | tight ms | median ms | empty s | span | flips | 6+ | flagged | top flags |
|---|---|---|---|---|---|---|---|---|---|---|
| easy | 4 | 3.74 | 275 | 404 | 1.25 | 8 | - | - | 50% | short 1, end 1 |
| normal | 4 | 3.74 | 300 | 404 | 1.25 | 8 | - | - | 25% | short 1 |
| hard | 4 | 3.74 | 267 | 363 | 1.25 | 8 | - | - | 50% | end 1, short 1 |
| harder | 4 | 4.15 | 271 | 383 | 1.25 | 8 | - | - | 0% |  |
| insane | 4 | 3.74 | 271 | 367 | 1.25 | 8 | - | - | 100% | loose 4, end 1, short 1 |
| extreme | 4 | 4.15 | 250 | 379 | 1.35 | 8 | - | - | 100% | loose 4, end 1 |

Falls (cube / robot, rows):

| tier | after a jump / piece | walk-offs / piece | median fall | biggest | jumps / piece |
|---|---|---|---|---|---|
| easy | 0.0 | 0.0 | - | - | 15.5 |
| normal | 0.0 | 0.0 | - | - | 16.5 |
| hard | 0.0 | 0.0 | - | - | 16.5 |
| harder | 0.0 | 0.0 | - | - | 18.5 |
| insane | 0.0 | 0.0 | - | - | 18.5 |
| extreme | 0.0 | 0.0 | - | - | 18.0 |

Not gradual: median window widens hard -> harder (363 -> 383 ms); inputs/s falls harder -> insane (4.15 -> 3.74). (inputs/s 3.74 -> 4.15, median window 404 -> 379 ms)

## ball

| tier | n | inputs/s | tight ms | median ms | empty s | span | flips | 6+ | flagged | top flags |
|---|---|---|---|---|---|---|---|---|---|---|
| easy | 4 | 1.04 | 388 | 404 | 1.22 | 7 | 3.9 | 29% | 25% | sunk 1 |
| normal | 4 | 1.04 | 346 | 388 | 1.2 | 7 | 3.9 | 29% | 50% | sunk 1, end 1 |
| hard | 4 | 1.25 | 296 | 375 | 1.01 | 7 | 3.9 | 25% | 50% | nobigflip 1, end 1 |
| harder | 4 | 1.25 | 279 | 388 | 0.96 | 7 | 3.9 | 25% | 50% | nobigflip 1, end 1 |
| insane | 4 | 1.25 | 117 | 279 | 0.96 | 7 | 3.9 | 25% | 100% | loose 4, nobigflip 1, end 1 |
| extreme | 4 | 1.25 | 117 | 254 | 0.96 | 7 | 3.9 | 25% | 100% | loose 4, nobigflip 1, end 1 |

Falls (cube / robot, rows):

| tier | after a jump / piece | walk-offs / piece | median fall | biggest | jumps / piece |
|---|---|---|---|---|---|
| easy | 0.0 | 0.0 | - | - | 5.3 |
| normal | 0.0 | 0.0 | - | - | 5.3 |
| hard | 0.0 | 0.0 | - | - | 6.0 |
| harder | 0.0 | 0.0 | - | - | 6.0 |
| insane | 0.0 | 0.0 | - | - | 6.0 |
| extreme | 0.0 | 0.0 | - | - | 6.0 |

Gradual over the tiers. (inputs/s 1.04 -> 1.25, median window 404 -> 254 ms)

## my-mwz1637w

| tier | n | inputs/s | tight ms | median ms | empty s | span | flips | 6+ | flagged | top flags |
|---|---|---|---|---|---|---|---|---|---|---|
| easy | 4 | 1.66 | 246 | 271 | 1.05 | 8 | 2 | 0% | 100% | cliff 4 |
| normal | 4 | 1.87 | 221 | 271 | 0.96 | 7.1 | 0 | 0% | 100% | cliff 4 |
| hard | 4 | 1.87 | 246 | 267 | 1.23 | 7.1 | 0 | 0% | 100% | heldride 4, cliff 4 |
| harder | 4 | 1.66 | 221 | 283 | 1.27 | 7 | 1 | 0% | 100% | heldride 4, cliff 4 |
| insane | 4 | 1.66 | 242 | 283 | 1.32 | 7 | 2.5 | 0% | 100% | heldride 4, cliff 4 |
| extreme | 4 | 1.45 | 242 | 279 | 1.36 | 7.4 | 2 | 0% | 100% | heldride 4, cliff 4, empty 1 |

Falls (cube / robot, rows):

| tier | after a jump / piece | walk-offs / piece | median fall | biggest | jumps / piece |
|---|---|---|---|---|---|
| easy | 0.8 | 0.3 | 1 | 3 | 8.0 |
| normal | 1.8 | 0.3 | 1 | 5 | 8.5 |
| hard | 2.0 | 0.5 | 1 | 5 | 8.3 |
| harder | 2.0 | 1.0 | 1 | 2 | 7.5 |
| insane | 2.5 | 0.8 | 1 | 3 | 7.8 |
| extreme | 1.5 | 0.8 | 1 | 4 | 6.5 |

Not gradual: inputs/s falls hard -> harder (1.87 -> 1.66); median window widens hard -> harder (267 -> 283 ms); inputs/s falls insane -> extreme (1.66 -> 1.45). (inputs/s 1.66 -> 1.45, median window 271 -> 279 ms)

## my-mwz1890c

| tier | n | inputs/s | tight ms | median ms | empty s | span | flips | 6+ | flagged | top flags |
|---|---|---|---|---|---|---|---|---|---|---|
| easy | 4 | 4.15 | 117 | 146 | 0.63 | 5.2 | 0.6 | 0% | 25% | end 1 |
| normal | 4 | 4.57 | 108 | 158 | 0.61 | 4.8 | 0.7 | 0% | 0% |  |
| hard | 4 | 4.99 | 71 | 133 | 0.61 | 4.5 | 0.7 | 0% | 25% | end 1 |
| harder | 4 | 4.99 | 63 | 146 | 0.61 | 4.2 | 0.7 | 0% | 25% | unforced 1, end 1 |
| insane | 4 | 5.4 | 79 | 133 | 0.64 | 4.9 | 0.7 | 0% | 50% | end 2 |
| extreme | 4 | 5.82 | 79 | 142 | 0.66 | 4.6 | 0.7 | 0% | 25% | end 1 |

Falls (cube / robot, rows):

| tier | after a jump / piece | walk-offs / piece | median fall | biggest | jumps / piece |
|---|---|---|---|---|---|
| easy | 0.0 | 0.0 | - | - | 19.5 |
| normal | 0.0 | 0.0 | - | - | 21.0 |
| hard | 0.0 | 0.0 | - | - | 24.0 |
| harder | 0.0 | 0.0 | - | - | 24.5 |
| insane | 0.0 | 0.0 | - | - | 25.5 |
| extreme | 0.0 | 0.0 | - | - | 28.0 |

Not gradual: median window widens easy -> normal (146 -> 158 ms); median window widens hard -> harder (133 -> 146 ms); median window widens insane -> extreme (133 -> 142 ms). (inputs/s 4.15 -> 5.82, median window 146 -> 142 ms)

## my-mwz1s7po

| tier | n | inputs/s | tight ms | median ms | empty s | span | flips | 6+ | flagged | top flags |
|---|---|---|---|---|---|---|---|---|---|---|
| easy | 4 | 1.25 | 263 | 404 | 0.85 | 7 | - | - | 0% |  |
| normal | 4 | 1.66 | 275 | 404 | 1.05 | 6.4 | - | - | 50% | offmap 1, sunk 1 |
| hard | 4 | 1.66 | 233 | 404 | 0.68 | 6 | - | - | 75% | sunk 2, offmap 1, unforced 1 |
| harder | 4 | 2.08 | 238 | 404 | 0.64 | 6 | - | - | 50% | unforced 2, sunk 1 |
| insane | 4 | 1.66 | 242 | 404 | 0.89 | 6 | - | - | 75% | unforced 3, outside 1, offmap 1 |
| extreme | 4 | 2.08 | 246 | 404 | 0.57 | 6 | - | - | 50% | outside 1, offmap 1, unforced 1 |

Falls (cube / robot, rows):

| tier | after a jump / piece | walk-offs / piece | median fall | biggest | jumps / piece |
|---|---|---|---|---|---|
| easy | 0.0 | 0.0 | - | - | 6.5 |
| normal | 0.0 | 0.0 | - | - | 7.0 |
| hard | 0.0 | 0.0 | - | - | 8.0 |
| harder | 0.0 | 0.0 | - | - | 9.0 |
| insane | 0.0 | 0.0 | - | - | 8.5 |
| extreme | 0.0 | 0.0 | - | - | 10.5 |

Not gradual: inputs/s falls harder -> insane (2.08 -> 1.66). (inputs/s 1.25 -> 2.08, median window 404 -> 404 ms)

## my-mwz7nxue

| tier | n | inputs/s | tight ms | median ms | empty s | span | flips | 6+ | flagged | top flags |
|---|---|---|---|---|---|---|---|---|---|---|
| easy | 4 | 1.45 | 329 | 375 | 1.29 | 6.1 | 5.1 | 26% | 50% | nobigflip 1, end 1 |
| normal | 4 | 1.45 | 142 | 292 | 1.15 | 6.1 | 5.1 | 32% | 25% | nobigflip 1 |
| hard | 4 | 1.66 | 142 | 233 | 1.08 | 6.1 | 5.1 | 29% | 25% | tight 1, nobigflip 1 |
| harder | 4 | 1.87 | 142 | 196 | 1 | 6.1 | 4.1 | 30% | 25% | nobigflip 1 |
| insane | 4 | 2.08 | 138 | 196 | 0.93 | 6.1 | 4.1 | 24% | 100% | loose 4, nobigflip 1, sunk 1 |
| extreme | 4 | 2.28 | 138 | 196 | 0.87 | 6.1 | 4.1 | 25% | 100% | loose 4, nobigflip 1 |

Falls (cube / robot, rows):

| tier | after a jump / piece | walk-offs / piece | median fall | biggest | jumps / piece |
|---|---|---|---|---|---|
| easy | 0.0 | 0.0 | - | - | 5.8 |
| normal | 0.0 | 0.0 | - | - | 6.5 |
| hard | 0.0 | 0.0 | - | - | 7.0 |
| harder | 0.0 | 0.0 | - | - | 7.8 |
| insane | 0.0 | 0.0 | - | - | 8.3 |
| extreme | 0.0 | 0.0 | - | - | 9.0 |

Gradual over the tiers. (inputs/s 1.45 -> 2.28, median window 375 -> 196 ms)

## my-mwz8kaem

| tier | n | inputs/s | tight ms | median ms | empty s | span | flips | 6+ | flagged | top flags |
|---|---|---|---|---|---|---|---|---|---|---|
| easy | 4 | 1.04 | 338 | 400 | 1.07 | 7 | 3.9 | 4% | 75% | unforced 1, shortflip 1, portalgap 1 |
| normal | 4 | 1.04 | 308 | 379 | 1.07 | 6.2 | 3.9 | 4% | 50% | shortflip 1, portalgap 1, end 1 |
| hard | 4 | 1.45 | 300 | 371 | 1.03 | 6 | 3.9 | 8% | 50% | portalgap 2, nobigflip 2, portalclicks 1 |
| harder | 4 | 1.45 | 279 | 371 | 1.11 | 6 | 3.9 | 8% | 75% | portalgap 2, nobigflip 2, end 1 |
| insane | 4 | 1.25 | 188 | 258 | 1.1 | 7 | 3.9 | 8% | 100% | loose 4, portalclicks 2, end 1 |
| extreme | 4 | 1.45 | 163 | 263 | 1.09 | 6 | 3.9 | 8% | 100% | loose 4, portalgap 2, nobigflip 2 |

Falls (cube / robot, rows):

| tier | after a jump / piece | walk-offs / piece | median fall | biggest | jumps / piece |
|---|---|---|---|---|---|
| easy | 0.0 | 0.0 | - | - | 5.8 |
| normal | 0.0 | 0.0 | - | - | 5.8 |
| hard | 0.0 | 0.0 | - | - | 6.3 |
| harder | 0.0 | 0.0 | - | - | 6.5 |
| insane | 0.0 | 0.0 | - | - | 6.0 |
| extreme | 0.0 | 0.0 | - | - | 6.5 |

Not gradual: inputs/s falls harder -> insane (1.45 -> 1.25). (inputs/s 1.04 -> 1.45, median window 400 -> 263 ms)

## my-mwz2haf0

| tier | n | inputs/s | tight ms | median ms | empty s | span | flips | 6+ | flagged | top flags |
|---|---|---|---|---|---|---|---|---|---|---|
| easy | 4 | 1.45 | 238 | 246 | 1.36 | 9.2 | - | - | 75% | sunk 2, tight 1, low 1 |
| normal | 4 | 1.66 | 242 | 263 | 1.73 | 8.7 | 4.6 | 0% | 50% | sunk 2, cliff 1, empty 1 |
| hard | 4 | 1.66 | 221 | 263 | 1.54 | 8.7 | 4.8 | 0% | 75% | sunk 2, cliff 1, empty 1 |
| harder | 4 | 1.66 | 100 | 258 | 1.35 | 8.7 | 4.8 | 0% | 50% | cliff 1, heldride 1 |
| insane | 4 | 1.87 | 104 | 258 | 0.96 | 8 | 3.9 | 0% | 50% | cliff 1, heldride 1, loose 1 |
| extreme | 4 | 1.87 | 104 | 258 | 0.96 | 8 | 3.9 | 0% | 50% | cliff 1, heldride 1, loose 1 |

Falls (cube / robot, rows):

| tier | after a jump / piece | walk-offs / piece | median fall | biggest | jumps / piece |
|---|---|---|---|---|---|
| easy | 0.8 | 0.0 | 3 | 4 | 5.5 |
| normal | 0.8 | 0.0 | 3 | 4 | 6.5 |
| hard | 0.8 | 0.0 | 3 | 4 | 6.5 |
| harder | 0.8 | 0.0 | 3 | 4 | 7.3 |
| insane | 1.0 | 0.0 | 2 | 4 | 8.8 |
| extreme | 1.0 | 0.0 | 2 | 4 | 8.8 |

Not gradual: median window widens easy -> normal (246 -> 263 ms). (inputs/s 1.45 -> 1.87, median window 246 -> 258 ms)

## my-mwzejbmf

| tier | n | inputs/s | tight ms | median ms | empty s | span | flips | 6+ | flagged | top flags |
|---|---|---|---|---|---|---|---|---|---|---|
| easy | 4 | 0.83 | 179 | 296 | 1.65 | 7.3 | - | - | 100% | outside 3, sunk 2, cliff 1 |
| normal | 4 | 1.04 | 179 | 338 | 1.07 | 7.3 | - | - | 100% | outside 3, cliff 2, sunk 2 |
| hard | 4 | 1.04 | 229 | 338 | 1.46 | 7.3 | 3.6 | 0% | 100% | outside 3, sunk 2, cliff 1 |
| harder | 4 | 1.25 | 208 | 338 | 1.37 | 7.3 | 3.8 | 0% | 100% | unforced 2, cliff 2, outside 2 |
| insane | 4 | 1.45 | 208 | 363 | 1.18 | 8.3 | 2.4 | 0% | 100% | unforced 3, cliff 3, outside 1 |
| extreme | 4 | 1.25 | 200 | 363 | 1.23 | 9.3 | 7.1 | 100% | 100% | cliff 3, sunk 2, low 1 |

Falls (cube / robot, rows):

| tier | after a jump / piece | walk-offs / piece | median fall | biggest | jumps / piece |
|---|---|---|---|---|---|
| easy | 1.3 | 0.0 | 3 | 4 | 4.3 |
| normal | 1.5 | 0.0 | 3 | 4 | 5.0 |
| hard | 2.3 | 0.0 | 2 | 4 | 5.0 |
| harder | 2.3 | 0.0 | 2 | 4 | 5.8 |
| insane | 2.3 | 0.0 | 2 | 4 | 6.5 |
| extreme | 2.8 | 0.0 | 2 | 4 | 5.8 |

Not gradual: median window widens easy -> normal (296 -> 338 ms); median window widens harder -> insane (338 -> 363 ms); inputs/s falls insane -> extreme (1.45 -> 1.25). (inputs/s 0.83 -> 1.25, median window 296 -> 363 ms)

## dual

| tier | n | inputs/s | tight ms | median ms | empty s | span | flips | 6+ | flagged | top flags |
|---|---|---|---|---|---|---|---|---|---|---|
| easy | 4 | 2.08 | 275 | 367 | 1.37 | 3.3 | 1 | 0% | 100% | sunk 4, pass 3, outside 2 |
| normal | 4 | 2.08 | 275 | 300 | 1.57 | 3.3 | 1 | 0% | 100% | sunk 4, pass 2, unforced 2 |
| hard | 4 | 2.49 | 271 | 300 | 1.57 | 3.3 | 1 | 0% | 100% | sunk 4, pass 2, unforced 2 |
| harder | 4 | 2.49 | 229 | 338 | 1.38 | 3.1 | 1 | 0% | 100% | sunk 4, pass 3, slide 3 |
| insane | 4 | 2.49 | 192 | 317 | 1.4 | 3.3 | 1 | 0% | 100% | sunk 4, pass 3, slide 3 |
| extreme | 4 | 2.91 | 271 | 317 | 1.57 | 3.1 | 1 | 0% | 100% | sunk 4, pass 2, slide 2 |

Falls (cube / robot, rows):

| tier | after a jump / piece | walk-offs / piece | median fall | biggest | jumps / piece |
|---|---|---|---|---|---|
| easy | 0.0 | 0.3 | 1 | 1 | 8.8 |
| normal | 0.0 | 0.5 | 1 | 1 | 6.5 |
| hard | 0.0 | 0.5 | 1 | 1 | 8.0 |
| harder | 0.0 | 0.5 | 1 | 1 | 9.8 |
| insane | 0.0 | 0.5 | 1 | 1 | 9.8 |
| extreme | 0.0 | 0.8 | 1 | 1 | 9.0 |

Not gradual: median window widens hard -> harder (300 -> 338 ms). (inputs/s 2.08 -> 2.91, median window 367 -> 317 ms)

## Bad stats, worst first

- staircase harder: an empty stretch of 2.81 s (median)
- entrance harder: an empty stretch of 2.79 s (median)
- entrance insane: an empty stretch of 2.63 s (median)
- entrance hard: an empty stretch of 2.6 s (median)
- entrance normal: an empty stretch of 2.37 s (median)
- hanging normal: an empty stretch of 2.35 s (median)
- entrance easy: an empty stretch of 2.15 s (median)
- staircase hard: an empty stretch of 2.14 s (median)
- staircase easy: an empty stretch of 2.13 s (median)
- opencube hard: an empty stretch of 2.04 s (median)
- entrance insane: loose on 4 of 4
- entrance extreme: offmap on 4 of 4
- opencube hard: cliff on 4 of 4
- opencube harder: outside on 4 of 4
- opencube harder: offmap on 4 of 4
- opencube insane: loose on 4 of 4
- opencube extreme: offmap on 4 of 4
- closecube insane: loose on 4 of 4
- closecube extreme: loose on 4 of 4
- staircase normal: offmap on 4 of 4
- staircase insane: loose on 4 of 4
- staircase extreme: loose on 4 of 4
- hanging insane: loose on 4 of 4
- hanging extreme: loose on 4 of 4
- wave normal: sunk on 4 of 4
- flappy insane: loose on 4 of 4
- flappy extreme: loose on 4 of 4
- ball insane: loose on 4 of 4
- ball extreme: loose on 4 of 4
- my-mwz1637w easy: cliff on 4 of 4
- my-mwz1637w normal: cliff on 4 of 4
- my-mwz1637w hard: heldride on 4 of 4
- my-mwz1637w hard: cliff on 4 of 4
- my-mwz1637w harder: heldride on 4 of 4
- my-mwz1637w harder: cliff on 4 of 4
- my-mwz1637w insane: heldride on 4 of 4
- my-mwz1637w insane: cliff on 4 of 4
- my-mwz1637w extreme: heldride on 4 of 4
- my-mwz1637w extreme: cliff on 4 of 4
- my-mwz7nxue insane: loose on 4 of 4
