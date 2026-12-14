# LOOP.md -- gameplay that goes round in a circle, the whole loop on one screen

Evgeni (2026-12-14, his sketch "sketch Dec 14" on the sketch board): "can we work on making gameplay going in circural
pattern like in the sketch. so that the whole thing is visible on the screen at it plays natively somehow if possible".
Then, on the first (square) version: "loop like a total flat circle i am going on, not square, not 4 directions".

## What we built: GDLM loop lab (`tools/looplab.js`)

`node tools/looplab.js [--check] [--laps 3] [--zoom 0.45]` -> `levels/lab/gdlm_loop_lab.gdlvl` + `.planned.json`.
Test `node tests/looplab.js`.

- **A round ring, ridden on its INSIDE.** The ring's hitbox is a 16-gon of slopes (1339 2:1 and 1338 45 degrees, radius
  10 blocks, centre (22, 13)), hidden (alpha 0); what is drawn is a smooth round ring of 64 rotated bars (ch 801) with a lit
  inner edge (ch 802), a dark disk behind (1764, ch 803, never 497: it pulses) and a spiral. The cube runs round it
  counterclockwise: floor (right) -> right wall (up) -> roof (left) -> left wall (down) -> floor.
- **GD turns gameplay in quarter turns only** (2900), so the four turns sit on the diagonals (centre +- 7.07 blocks), where
  the ring is at 45 degrees and the cube already runs on a slope: the turn swaps which slope it stands on, so it reads as
  one smooth roll, not a corner. Each lap has its own four channels (40 + 4L + 1..4; GD walks only the active channel).
- **One static screen**: a static camera (1914) on the ring's centre at zoom 0.45 (view ~1264 x 711 units), fired again
  at x 270 (GD parks the camera before ~0.8 s on a first attempt). Check: 0 route ticks off screen on the ring.
- **In / out**: a ramp up from the start runway onto the ring's floor (our blocks, the ring floor row always on), the last
  lap's left wall switches the exit on (BR on, its deco DBR fades out) and the cube rolls off along the floor to the end.
- **Laps get harder, all planned**: per lap a spike on each face (PLAN in looplab.js), the next lap's spikes fading in on the
  roof and switched on past the left wall's own spike; LAP n/3 in the middle.
- **Sim result** (2026-12-14): clears in 21.96 s, 3 laps, 11 taps, windows 108-229 ms, radius while turned 7.2-9.7 blocks.

## Seen in the viewer

The workbench viewer follows the player (it does not draw the static camera / zoom); the timeline's map shows the whole
loop. Before 2026-12-14 the viewer fired every trigger when the player's x passed it, which is wrong once gameplay turns
(lap 2's deco fired at lap 1's x): lib/vfx.js `chanTimes` now walks each trigger channel as GD does (the active channel
reached along its own axis, from the run's raw path) and lib/scene.js times vfx and look triggers by it in any level with
a 2900 queue.

## Open

- **The hop at each turn**: the sim launches the cube off the slope top at each diagonal turn (slopeLaunch), so it hops
  inward ~0.5-2.5 blocks (3.6 s of 22 under 8.5 blocks radius). Whether GD does the same is unknown: the probe run says.
- Not run in GD yet (LABS.md row): do the per-lap channels loop three times, does the static camera hold. Needs Evgeni's go.
- Next: the sketch's spiral as gameplay (a smaller ring inside), other modes round the ring (ball flips, ship).
