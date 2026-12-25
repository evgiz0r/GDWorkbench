# Orbs met on a held button: GD against the sim

Made by `node tools/heldorbs.js --table` on 2026-12-25 from 2342 probe logs (764 more have no level file any more; the rest are duals, very short or repeated logs), sim = main 85cd0c87. A case = the player first touches an orb with the button down 4+ ticks. "used" = that press already made a jump, flip or orb. Counted: sim on the same path, orb not moved by a trigger, GD's answer clear.

779 cases, 411 spots; 222 spots counted (sim on the same path, orb fixed, answer clear)

### Flying modes

| mode | orb | press before | began in | GD taken | GD not | sim taken | sim not | disagree |
|---|---|---|---|---|---|---|---|---|
| ship | blue | used | same mode | 0 | 22 | 0 | 22 |  |
| ship | dash | unused | same mode | 0 | 1 | 1 | 0 | 1 |

### Control

| mode | orb | press before | began in | GD taken | GD not | sim taken | sim not | disagree |
|---|---|---|---|---|---|---|---|---|
| ball | blue | unused | same mode | 9 | 0 | 9 | 0 |  |
| ball | blue | used | same mode | 0 | 1 | 0 | 1 |  |
| ball | jump | unused | same mode | 13 | 0 | 13 | 0 |  |
| cube | black | used | same mode | 0 | 1 | 0 | 1 |  |
| cube | blue | unused | same mode | 29 | 0 | 29 | 0 |  |
| cube | blue | used | same mode | 0 | 12 | 0 | 12 |  |
| cube | green | unused | same mode | 1 | 0 | 1 | 0 |  |
| cube | green | used | same mode | 0 | 4 | 0 | 4 |  |
| cube | jump | unused | same mode | 72 | 0 | 72 | 0 |  |
| cube | jump | used | same mode | 0 | 49 | 0 | 49 |  |
| robot | blue | unused | same mode | 2 | 0 | 2 | 0 |  |
| robot | blue | used | same mode | 0 | 1 | 0 | 1 |  |
| robot | dash | used | same mode | 0 | 1 | 0 | 1 |  |
| robot | green | unused | same mode | 1 | 0 | 1 | 0 |  |
| robot | green | used | same mode | 0 | 2 | 0 | 2 |  |
| robot | jump | unused | same mode | 1 | 0 | 1 | 0 |  |

### Disagreements

| level | tick | mode | held | press began in | used by | orb | scale | GD | sim | GD vy, next 5 |
|---|---|---|---|---|---|---|---|---|---|---|
| GDLM c150410719 | 3362 | ship | 82 | ship | - | dash | 1.35 | not | taken | 2.261 2.347 2.433 2.519 2.605 2.691 |

### Flying modes, every case with an unused press (also where the sim is not on the same path)

| level | log | tick | mode | orb | button down from | overlap until | GD |
|---|---|---|---|---|---|---|---|
| Blissful Anguish | 1798184472605 | 3362 | ship | green dash 1704, scale 1.35 | 3280 | 3399 | not taken |
| Crystal #4 | 1798180286973 | 9195 | wave | dash 1751 | 9152 | 9222 | not taken |
| Golden Haze | 1798186792229 | 6049 | ship | black 1330 | 6040 | 6080 | not taken |
| GDLM 110 | 1797784370456 | 8872 | wave | yellow 36 (a wave ignores it anyway) | 8840 | 8895 (released 8880) | not taken |
