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

## Round 3: v3, seed 205, seven runs, 60 fps
| run | GD | sim |
|---|---|---|
| route | cleared, tick 11805, 49.19 s | clears |
| every press 29 ms early | cleared | clears |
| every press 21 ms late | cleared | clears |
| held 2.7-3.5 s | died 4.30 s (1031) | 4.30 |
| held 15.5-16.3 s | died 15.75 s (3781) | 15.76 |
| held 26.7-27.5 s | died 26.89 s (6453) | 26.90 |
| held 36.3-37.1 s | died 37.20 s (8929) | 37.21 |

- Route: GD and the sim within 1.05 units from start to end; all four deaths on saws, within 2 ticks.
- Free Mode gates stacked: no roof, confirmed. Keys 116 / 507 on the portals: the ring and the disc are gone (stills at 15.97 and 16.9 s).
- Seen and fixed after the run, deco only (tools/playsame.js: the same play, tick for tick): SWING and FINISH boards under GD's progress bar
  (now below the course), a grey slab on the skier's back and blank goggles at a quarter turn (lib/snow3d.js YAW_SORT), dark specks between
  the swing's lane pieces.

## Round 4: v4, seed 9 (2026-12-23, commit e57b35de)

| run | GD | sim |
|---|---|---|
| route | cleared | clears |
| every press 42 ms early / late | cleared / cleared | clears / clears |
| held 2.7-3.5 s | died tick 1023, x 1070, a saw | the same tick |
| held 12.3-13.1 s | died tick 3030, x 3170, a saw | the same tick |
| held 16.3-17.1 s, 39.5-40.3 s | cleared | clears |
| held 27.5-28.3 s | died tick 6667, x 7774, a saw | the same tick |
| held 52.3-53.1 s | died tick 13296, x 16377, a saw | the same tick |

- Path against the sim: median gap 0.00, the wave's usual 1.30, at most 3.49 units at the ship gate (27.93 s).
- 60 fps with 31,339 objects, worst frame ~20 ms (the ~50 ms hitches of run 1 are the screenshots). The mod ends a batch at the first clear, so
  held runs that clear need a launch each.
- 43 shots looked at. Drawn wrong, fixed after the run (deco only: tools/playsame.js, 15 input sets tick for tick alike): the kickers' stripes
  mixed with the painted slabs' (now a dark plate with yellow ends); a 12-unit scrap of red net between two slabs at the ship gate (slabs joined);
  the cave mouth's jagged shadow (gone); the grooming's ragged end at the gorge (a straight berm); big discs of 1764 have a soft stepped rim in
  GD, so island rings are turned bars; green squares over the snow in wave / ship / swing (GD's own glitter by the look of it: 1819 "bg effect off"
  at the start, to be seen in GD).
