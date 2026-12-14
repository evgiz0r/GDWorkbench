# LOOP.md -- gameplay that goes round in a circle, the whole loop on one screen

Evgeni (2026-12-14, his sketch "sketch Dec 14" on the sketch board): "can we work on making gameplay going in circural
pattern like in the sketch. so that the whole thing is visible on the screen at it plays natively somehow if possible".
Then, on the first (square) version: "loop like a total flat circle i am going on, not square, not 4 directions".

## v2 (2026-12-14): a round ring, the cube on its line, play all round it

His verdict on v1: "the loop looks like a hack. first i want it to be zoomed out even more in the game. second i want actual
movement that would place gameplay across the whole thing. and the cube to look also normal and not shaky . actual radial
play as if i screen shot any point it will look ok". v2 is a rebuild, not a patch:

`node tools/looplab.js [--check] [--laps 3] [--r 8|9|10] [--zoom 0.4] [--shape flat,m,n] [--plan JSON]` ->
`levels/lab/gdlm_loop_lab.gdlvl` + `.planned.json`. Test `node tests/looplab.js`.

- **Why v1 shook** (two sim causes, found tick by tick): (1) after a 2900 turn the cube kept `slopeEdge`, so the next tick
  fired slopeLaunch with the new gravity and threw it inward; lib/physics.js now clears it on a turn (`TURN_EDGE`,
  `GDLM_TURNEDGE=0` = off; GD unchecked). (2) the turn's new vy came out with the wrong sign on two of the four turns:
  each 2900 now sets 169 = 1 + 583 = +-1 (edit velocity; lower-right / upper-right +1, upper-left / lower-left -1).
  (3) a turn in the middle of a 45-degree cell stands the cube on the cell edge and drops it ~0.6 block: turns sit on a
  cell CORNER of the 45 run. Result: off the drawn line by at most 0.29 block, 0.24 s over 0.25 (v1: 1.84 block).
- **The ring**: a 16-gon of hidden slopes, quarter shape [flat, 2:1 cells, 45 cells]: r 8 = (3,1,2) (default: radius
  8.0-8.6, 69% of the view height), r 9 = (1,2,2), r 10 = (2,2,2) (roundest, 84% of the height, but wall jump windows only
  13-15 ticks). GD has only 2 slope angles, so the ring is a slightly rounded 16-gon, flattest at the 4 faces. The drawn ring
  (128 bars, ch 801 band + ch 802 lit line) follows the hitbox outline, so the cube rolls ON the line at every point.
- **Zoom 0.4** (believed GD's lowest; not verified), static camera 1914 on the ring centre; 0 route ticks off screen.
- **Play all round**: PLAN = per lap an item on every face (lap 1 one spike, lap 2 a double, lap 3 a jump + a yellow orb
  over a triple), upright on flats, tilted on 2:1 slopes, never on a 45 or within ~2.5 blocks after a turn (a turn resets
  the speed, so a jump across it is cut short). Each lap's set toggles in (fade 0.2 s) on the left wall of the lap before;
  the last lap switches its set off there too, plus the ring's lower-right quarter, for a clear way out.
- **No GD ground**: ground / middleground / line channels painted the background colour; the runway and ramp are hidden
  hitboxes drawn as one band that runs under the ring.
- **Sim** (2026-12-14): clears in 17.82 s, 3 laps, 16 taps, windows 117-183 ms (min 28 ticks).
- Self-check frames: tools/wbshots.js at 2.0 / 4.4 / 9.0 / 12.6 / 16.0 / 17.6 s, no findings.

## Seen in the viewer

The workbench viewer follows the player (it does not draw the static camera / zoom); the timeline's map shows the whole
loop. Before 2026-12-14 the viewer fired every trigger when the player's x passed it, which is wrong once gameplay turns
(lap 2's deco fired at lap 1's x): lib/vfx.js `chanTimes` now walks each trigger channel as GD does (the active channel
reached along its own axis, from the run's raw path) and lib/scene.js times vfx and look triggers by it in any level with
a 2900 queue.

## Open

- **Does GD keep the cube on the line at the turns** (TURN_EDGE and the 583 signs are read from the sim, not GD): the probe
  run says. Also: is 0.4 GD's real minimum zoom.
- Not run in GD yet (LABS.md row): do the per-lap channels loop three times, does the static camera hold. Needs Evgeni's go.
- Next: the sketch's spiral as gameplay (a smaller ring inside), other modes round the ring (ball flips, ship).
