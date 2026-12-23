# The four concept labs in GD (probe mod, PC, 2026-12-23)

CONCEPTS.md has the ideas. Every run is the lab's planned route, played from its file (nothing installed), 60 fps.

## Round 1: as first built
| lab | GD | first difference from the sim | fps median / 1% low | load |
|---|---|---|---|---|
| skydive | cleared 2 of 2 | tick 4655 (19.4 s), under 1 unit | 60 / 58 | 248 ms |
| rewind | cleared 2 of 2 | none | 60 / 57 | 184 ms |
| waterline | cleared 2 of 2 | none | 60 / 58 | 152 ms |
| echo room | died 3 of 3, tick 2270 (9.46 s), on his own echo | 12 echo groups set to 0.8-2.525 s: none trails by more than 1.99 s | 60 / 55 | 149 ms |

- The cause: follow player y (1814) remembers his height for 1.99 s only, in whole 0.01 s (PHYSICS.md "Follow player y remembers 1.99 s").
  With that rule the sim dies on tick 2272.
- Seen in the pictures, not in the viewer: rewind's arrows drawn upright and a red grid in its sky (a cross-fade of many squares; now one
  colour turn), skydive's cave crystals cut flat.

## Round 2: after the fixes
| lab | GD | difference from the sim | fps median / 1% low | load |
|---|---|---|---|---|
| echo room (echoes 4, 2 and 1 beats behind) | cleared 3 of 3 | tick 458, 2.5 units in height: three jumps leave a tick early in GD, back in step after each | 60 / 58 | 115 ms |
| rewind | cleared 1 of 1 | none | | |
| skydive | cleared 1 of 1 | tick 4654, under 0.9 units | | |

- The echoes trail him by 1.600, 0.800 and 0.400 s, each within 0.8 units (rms); the second is gone by 15.1 s; the end (door, town, sun) as drawn.
- Left, small: very faint upright lines in rewind's sky at 7 s, a hairline seam in its arrows, a few flat-topped light facets in the crystals.
- Open: why a held jump leaves one tick early in the echo room (tick 458) while the other three labs match.

## Round 3: chess, giant, pinball (2026-12-23, as first built)
| lab | GD | difference from the sim | fps median / 1% low | load | objects |
|---|---|---|---|---|---|
| chess | cleared 1 of 1 | 18 ticks, one tick each (jumps leave a tick early), x never | 60 / 57 | 198 ms | 20,877 |
| giant | cleared 1 of 1 | 8 ticks, one tick each | 60 / 56 | 231 ms | 16,719 |
| pinball | cleared 1 of 1 | none during play | 60 / 55 | 199 ms | 8,031 |

- Chess: captured pieces tumbled to another spot than in the viewer, since their hub stayed behind while they moved (fixed: the hub moves too;
  the viewer's own model in lib/vfx.js `pose` is still open), and CHECKMATE left the screen half read (fixed: it goes along with the view).
- Pinball: hardly any trail behind the ball, and at 15 s GD's view sits ~22 units beside the viewer's. Giant: fine stripes in the half-faded mouth
  at 14 s, small notches where lava bands meet ledges. All small, left for a full level.
- GD's progress bar jumps back and forth in giant and pinball, because the play goes both ways: hide it (or live with it) in a full level.

## Round 4: desktop, and chess after its fixes (2026-12-23)
| lab | GD | difference from the sim | fps median / 1% low | load | objects |
|---|---|---|---|---|---|
| desktop | cleared 2 of 2 | some jumps and one spider teleport (14.65 s) one tick late, x never | 60 / 56 | 0.2 s | 18,609 |
| chess | cleared 2 of 2 | some jumps and one spider teleport (13.50 s) one tick late, x never | 60 / 58 | 0.2 s | 20,924 |

- 28 pictures match the viewer. Small faults seen in both and fixed after the run (drawing only, the play is the same; the fixes are seen in the
  viewer, not yet in GD): paper balls over the SHUT DOWN button's edge, a blank moment before the last words, light lines in the checkmate flash
  (overlapping pieces of one see-through square: `rect(..., { flat: true })`), white pieces cut by the ledge, CHECKMATE left behind in the last half second.
- Dash orbs look like small green arrows in GD and the cube spins in a dash; the viewer draws a ring and a level cube. Open in the viewer.

## Round 5: the full level, GDLM 126 Desktop chaos (2026-12-23, commit b81ce6fb)
| level | GD | difference from the sim | fps / 1% low | load | objects |
|---|---|---|---|---|---|
| desktop chaos | cleared 2 of 2, each on its first try | one spider teleport (49.49 s) one tick late, 108 of 173 jumps one tick late, x never | 60 / 57 in every stretch | 0.28 s | 43,185 |

- One frame of the whole 101.6 s took over 33 ms. 67 pictures, one every 1.5 s: programs, pointer, both turns, the restart and the sign show up as drawn.
- Found in the pictures and fixed after the run (drawing only, the play is the same): NOT AGAIN stood partly behind the walls of the crash.
  `sayFit` in tools/desktoplook.js now sets a word to where the corridor has room for it.

## Round 6: GDLM 126 with the new turns (2026-12-23, commit ccffc6d8)
| level | GD | difference from the sim | fps / 1% low | load | objects |
|---|---|---|---|---|---|
| desktop chaos | cleared 2 of 2, each on its first try | the same spider teleport (49.49 s) parts in y, 113 of 179 jumps one tick late, x never over 0.05 | 60 / 58 | 0.43 s | 43,692 |

- The hidden pads he flies into at the turns throw him in GD as in the sim. 15 pictures round the turns lie on the PC, not compared with the viewer yet.
