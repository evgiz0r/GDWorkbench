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
- **follow** (0 to 0.9): the view follows the cube along the table. On each leg the table moves back by f of the cube's
  move and the cube moves on by 1 - f, so the cube walks fast on the table while staying on screen. The view's direction
  never changes, which is the 3Dash feel. At 0 the view stands still, but then only about 6 s of slow path fit on one screen.
- **The roll.** GD can't turn a shape in 3D, so the cube is a flipbook: 6 views rolled forward 0..75 degrees about the
  axis across the path, each in its own group. While the cube is in the air they are swapped at GD's ~430 degrees a second,
  and the cube lands square. A plain cube looks the same after a quarter turn, so 6 views cover the whole roll.
  - The air spans come from the last build's saved route, replayed on the level (`airOf`). A first build guesses them
    around each spike and pad, so rebuild with `make.js --look` after it.
  - The icon's eye sits on the face toward you and turns with the roll.

## The rules (`check()`: a FAIL stops the build)

1. The path is drawn and marked: a light lane, a dashed centre line, an arrow at the start, and a tick 0.35 s before each
   hazard or orb.
2. Forward is always to the right. Every leg goes right on screen, at most 40 degrees off level. In this view a turn "away"
   from you is steep (55+ degrees), so a path turns toward you or runs along the table.
3. The cube stays inside the camera's safe frame (x -190..340, y -20..205 from where the camera was at the start). Nothing
   locks to the camera before 1.2 s. On the FIRST attempt after entering a level, GD holds the camera at x 15 for ~0.65 s;
   later attempts start it at -178, and all agree from 0.75 s. Probe logs of Evgeni's 8 attempts on v1, which locked at
   0.1 s: "the first attempt is offscreen and dies".
4. A jump must read as a jump OVER something: the cube moves at least 100 units a second along the table at every
   spike. Evgeni on v1 at ~46: "too slow, i cant time the jumps ... the visuals still stacked too close together per
   block. like 2-3 times faster". v2 runs 120.
5. No turn within 0.45 s of a hazard, orb or pad.
6. The path stays on the table, 12 units in from the edge.
7. Every real object has a stand-in. A kind with no drawing is a FAIL, because an invisible hazard is unfair.

## Status

- **v1 (2026-11-29), played by Evgeni:** "it works". Two issues, both fixed in v2:
  - the first attempt was off screen (rule 3);
  - it was too slow (rule 4).
- **v2:** 120 u/s along the table with follow 0.75, the stations start at 1.7 s, and the cube rolls in 3D. Viewer frames
  look right. GD not played yet.
- **Open in GD:**
  - The table is locked to the camera's x only, so it may bob on screen when GD's camera follows a high jump (the pad).
    If it does, use a static camera (1914, checked in the tower lab) or lock y too.
  - Whether the lift (0.6) feels right.
  - The roll follows the planned jumps. A jump much earlier or later than planned drifts the spin. An event trigger
    (3604) on the player's own jump would fix that, but its event id is not confirmed (Rage Quit uses 3.4.5 / 12 / 64 /
    76-78): a probe test.
- **Next: every mode with its own feel** (Evgeni: "im thinking about all modes eventually but making 3d take the basic feel
  of the game in 3d is nice step"):

  | mode | its feel on the table |
  |---|---|
  | cube | the roll (done) |
  | ship | pitch views picked by vy, plus a trail |
  | ball | constant spin; only its stripes turn |
  | UFO | a hop with a tilt and wobble |
  | wave | the 45-degree zigzag, its trail a ribbon on the table |
  | robot | a crouch frame on a held jump |
  | spider | a snap flip between the floor and a rail above |
  | swing | sway with a tilt and the gravity flip |

  Portals are drawn as 3D frames standing on the path.
