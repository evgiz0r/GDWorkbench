# GDLM 121 Night Slalom in GD (probe mod, PC, 2026-12-22)

## Round 1: seed 89, five runs, 60 fps in every run
| run | GD | sim before | sim now |
|---|---|---|---|
| route | cleared | cleared | cleared |
| button held 2.8-3.6 s (into the ball gate) | died 3.82 s, a saw (tick 917) | lived | died, tick 917 |
| every press ~40 ms early | cleared | cleared | |
| every press ~40 ms late | cleared | cleared | |
| held 15.6-16.4 / 26.8-27.6 / 36.4-37.2 / 46-46.8 s | died 16.82 / 26.90 / 37.55 / 46.21 s | 16.82 / 26.91 / 37.55 / 46.21 | |

- Swing: GD flips on the press's tick, the sim one later (max gap 18.6 units; 0.13 over 607 rows after the fix).
- Held ball: lands on tick 779, leaves on 780 at vy 3.186; 269 rows exact after the fix.
- Wave gate: y pushed up 77 units over 21 ticks right at the gate (the band's floor and roof crossed), the drawn skier's body lost its skis.
- Lights: the ball gate's column at 3.4 s, red channel 79 -> 81 / 90 / 235 under 1, 2 and 3 blending layers of 0.1, 0.2, 0.75.

## Round 2: v2, seed 268, eight runs, 60 fps
| run | GD | sim before | sim now |
|---|---|---|---|
| route | died in the wave, 18.57 s (tick 4457) | cleared | within 2 ticks |
| every press early | died 18.53 s (4447) | cleared | within 2 ticks |
| every press late | died 18.60 s (4465) | cleared | within 2 ticks |
| held 2.8-3.6 s | died 4.30 s | 4.30 | 4.30 |
| held 15.6-16.4 s | died 16.62 s | 16.62 | 16.62 |
| three later holds | died 18.57 s, before the hold | later | within 2 ticks |

- The cause: the gate is several Free Mode wave portals in a column; the sim gave him a roof at 480 on the second one (PHYSICS.md).
- Fixed since round 1: no jump at the wave gate, the skier stays on his skis, floodlights as bright as the viewer (80.9 against 81.7 mean luma).
- Seen: a ring and a yellow disc at the wave gate (now off by keys 116 / 507), the white pools slightly pinker in GD.
