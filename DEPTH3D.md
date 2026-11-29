# 3D-style gameplay: the recipe

Evgeni (2026-11-29): "if we have some other 3d gameplay we understand, set it up properly: how to define a path and gameplay
which is clear", then his sketch (a table seen from above at an angle, a dashed path running diagonally along it, the cube
jumping a pyramid on it): "where the view is from a constant direction, but the path is clear and visible, and maybe marked";
"its like 3ddash in a way... but on a table and more controls". Code: `tools/depth3d.js` (model, rules, drawing), scene
`tools/scenes/depth.js` (spec key `depth`), lab `node tools/depthlab.js --make` -> GDLM depth lab; test `node tests/depth3d.js`.

## The model

- **The real run stays a plain 2D GD run**, hidden under a cover locked to the camera. Its x, y and objects decide everything.
  The 3D is only a drawing of that run, so the sim, the solver and every gate work as before.
- **A fixed isometric view.** A point on the table, (u along it, v across it, h up), is drawn at
  `corner + u U + v V + (0, h)`, with U = (cos 25, sin 25) and V = (cos 35, -sin 35). There is no perspective: sizes never
  change and top is always top. The perspective table (cinema lab v2/v3) was hard to read; this replaces it.
- **The path is data:** keys `[t, u, v]` (level seconds -> a place on the table), straight between keys.
  - The drawn cube walks the path with one move trigger per leg.
  - It is lifted by the real player's height x 0.6 (lock to player y).
  - Its shadow stays on the path.
- **A stand-in for every real object**, drawn where the path is when the player reaches it:

  | real object | stand-in |
  |---|---|
  | spike | pyramid |
  | block | box, as high as the block x 0.6 |
  | orb | ring floating at its height x 0.6 |
  | pad | glowing plate |

  Jumping the pyramid IS jumping the spike.
- **pan** (0 to 0.3): the table is locked to the camera at x mod 1 - pan. At 0 the view stands still, which holds about
  7 s of path on one screen. Above 0 the view drifts slowly along a long table.

## The rules (`check()`: a FAIL stops the build)

1. The path is drawn and marked: a light lane, a dashed centre line, an arrow at the start, and a tick 0.35 s before each
   hazard or orb.
2. Forward is always to the right. Every leg goes right on screen, at most 40 degrees off level. In this view a turn "away"
   from you is steep (55+ degrees), so a path turns toward you or runs along the table.
3. The cube stays inside the camera's safe frame (x -190..340, y -20..205 from where the camera was at the start).
4. A jump must read as a jump OVER something: the cube moves at least 45 units a second on the table at every spike.
   Slower than that, it looks like a hop in place.
5. No turn within 0.45 s of a hazard, orb or pad.
6. The path stays on the table, 12 units in from the edge.
7. Every real object has a stand-in. A kind with no drawing is a FAIL, because an invisible hazard is unfair.

## Status

- **Lab, first build (2026-11-29).** Station 1 is the sketch: one still table with spikes, a pad, a box and a spike.
  Station 2 is a long table panning at 0.15, with a path that turns twice, plus a spike, an orb, a box and spikes.
  The viewer draws it all (locks and moves); hide player shows only in GD.
- **Open in GD:**
  - GD's camera y moves on high jumps (the pad). The table is locked to the camera's x only, so it may bob on screen.
    If it does, the fix is a static camera (1914, checked in the tower lab) or locking y too.
  - Whether the lift (0.6) feels right.
- **Next "more controls"** (3Dash-like):
  - gravity: the cube under a bridge or rail;
  - ship: a little plane flying over the table along the path;
  - speed portals: the path's pace changes.
