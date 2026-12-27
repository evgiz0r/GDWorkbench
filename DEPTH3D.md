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
8. Nothing of the 2D level ever shows (Evgeni on v2: "i dont want to see anything from the original gameplay in such
   mode"). From the level's start to the depth part's end, some cover is always up (`coverGaps`, the scene stops on a gap):
   a cover placed IN the level for the first ticks (GD's camera is not settled before ~0.8 s), then each station's
   camera-locked room, and to the level's end when the last station ends within 3 s of it.
9. A settle: no hazard, orb or pad in the first 1.0 s after a scene starts (Evgeni: "that small delay gives the adjusting
   for the new gameplay").
10. A thing that falls onto the path lands at least 1 s before the cube gets there, and lands in view.
11. Big things stand behind the path, never in front (Evgeni 2026-11-30, his sofa sketch: "we play infront of it and not
   behind. if the path would be behind it might have been a bit annoying"). Every prop box nearer the camera than the path
   (larger v) is projected; where its screen shape covers the cube, its jump arc (75 units up) or the next 2 s of path, the
   check notes it: a FAIL over a hazard, orb or pad or for 0.3 s+ in a row, else a WARN (a bit of edge overlap is fine).
   Boxes come from the station's closet, shelf and tv, plus `occluders: [{name, u0, u1, v0, v1, h0, h1}]` for anything else
   (the room's sofa, desk, door frame).

## Holding the view (v4)

Evgeni on v3: "the gameplay slowly goes up and away off screen" and "the ground of the real gameplay still seen".
- `followY` (default 1): the table also moves down by the path's climb on the screen, so the cube keeps one height. The view
  still follows only `follow` of the forward move, so the cube walks right. Rule 3 now fails a station whose cube drifts
  more than 45 units up or down (`RULES.drift`).
- GD draws its ground over every object below about y 0, so the scene sits higher. The cube stays at y 80 or more (the
  frame's y0), and the ground, its second layer and its line take the room's colour from the first tick (the scene sets the
  header). Still open: the far end of the table behind the cube goes under that dark band at the bottom left. Hiding the
  ground outright (options trigger 2899, or a camera offset) is untested.

## Transitions (v3)

Evgeni (2026-11-29, for every new place, not only towers): "when there is a new place where we come out and its not clear,
we should give some indication. usually its moving the camera early to that location, and marking where the gameplay will
begin"; "that small delay gives the adjusting for the new gameplay". So a joined table arrives EARLY: it slides in over
0.9 s (`preview`) BEFORE the hand-over and docks against the old table's end, with a start gate blinking where the cube
steps on (gone 0.3 s after). And rule 9: no hazard, orb or pad in a scene's first second (`RULES.settle`).


Stations less than 3 s apart are JOINED (tools/scenes/depth.js): the next one takes over at the first one's end. Its table
is placed so its cube starts on the very spot where the first cube ends, and the two cubes swap on the same tick, so the
player never jumps. The old table slides out to the left (0.5 s, ease in) and the new one slides in from the right
(0.5 s, ease out), while the old room cover stays until the new one is up. Not yet: other kinds of hand-over (a fade to
black on a strong beat, a wipe, the cube driving off the edge). A transition lab that compares them in GD is proposed.

## Drawing pieces stay small

GD stops drawing an object once its CENTRE is off screen, whatever its size. So v2's long table, drawn as a few huge
triangles, lost pieces near the end and showed a bare triangle (Evgeni: "the table is wrapped in some cases"). `poly()`
now cuts every triangle until no edge is over `MAX_EDGE` (90 units), and the start cover is tiled the same way
(`tiles()`). The same cause as the LONG check in tools/decogeom.js.

## The cube turns with the path

Evgeni on v2: "when the cube moves to the sides in diagonal, it doesnt turn, it stays the same plane". `cubePoses()` keeps
one set of roll views per leg heading, and two in-between headings shown across each bend (0.12 s). The roll runs in the
set of the leg the cube is on.

## Status

- **v1 (2026-11-29), played by Evgeni:** "it works". Two issues, both fixed in v2:
  - the first attempt was off screen (rule 3);
  - it was too slow (rule 4).
- **v2, played by Evgeni** (cleared on the first try, the first-attempt fix confirmed): the 2D level showed at the start
  and between the tables, the cube did not turn at the bends, the table end broke into a triangle, and the roll read as a
  tilt (a 30-45 degree lean, not GD's half turn).
- **v3:** rule 8 with joined stations and a start cover, small pieces, the cube turning at the bends. Roll speed is
  unchanged (430 degrees a second, 6 views per quarter turn); check in GD whether the tilt still reads short.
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

## v5 (Evgeni on v4, 2026-11-29)

- "better to stay around the same place in the view": stations use follow 1 -- the cube holds one screen spot, the table moves under it.
- "the transition between the tables was pretty weak, they like merged for a second ... if the table would approach its location
  slowly during the previous part ... so the transitions are not jumpy": a joined table rides along with the old table's scroll for
  `preview` (3) s while gliding in from beyond the far end along the path (ease out), docking end to end; the old table keeps
  scrolling away for 3 s after the hand-over and fades (`tableVel`, `GLIDE_OUT` in tools/depth3d.js). General rule: no
  "poof, next phase" -- the next scene is seen coming.
- "there is still initial screen ... black everything and start from our gameplay": the start cover is black and an options
  trigger 2899 at x -2 hides GD's ground (161), middle ground (195) and the "Attempt N" text (532) -- keys inferred from the
  decompile's field order against community levels (Rage Quit uses 532 at x -2), unconfirmed in our game until v5's run.
  The viewer does not honour 2899 yet (it still draws the ground).

## v6 (Evgeni on v5, 2026-11-29: "the landing on the spike is still a bit wierd. maybe something with the visuals of distance ... the jump curve is not big enough to tell exactly where you land")

The angled table puts "how far along" and "how high" both on the screen's up/down, so the jump needs its own cues:
- LIFT 0.6 -> 0.9: the drawn jump is 1.5x taller.
- The shadow stays on the table under the cube; while it is up the wide part fades to 0.15 and a small dark core marks the
  landing spot (alpha only; a scale trigger was not drawn by the viewer).
- A red kill strip on the lane under each ground spike: where the cube's centre may not touch the ground (spike x +- 18 units,
  half the player plus half the spike's box), mapped onto the path.
v5's run confirmed in GD: options 2899 at x -2 (161 / 195 / 532 = 1) hides the ground, middle ground and attempt text.

## v7: props on the table -- the cat scene (2026-11-29)

Evgeni: "a closed closet just behind the table / on table as we play there is a cat pushing a cup slowly of the table, while we
play. until it falls and breaks. / then the cat notices us and starts chasing a bit, when we are about to finish it jumps on us.
and thats the transition where we escape from the cat". And: "if i can iterate not on gd somehow (video, player) would be
better ... once in a while we will check gd" -- so each round is a viewer video + the level on his viewer page; GD now and then.

`tools/depthprops.js` (a station's `props`, drawn by depth3d build; test `node tests/depthprops.js`):
- **closet** `{u0, u1}`: a tall wardrobe on the floor just behind the back edge, two doors, knobs; behind the table (zo -27).
- **cat** `{u, v, push, taps, fall, notice, chase, runTo, pounce, land, leap}`: a box-built cat in three poses (A faces the
  front edge, C looks back at the cube, B runs), swapped by alpha. It taps a mug to the edge over `push`, the mug falls past the
  front face and breaks (shards + a coffee puddle on the floor), a "!" at `notice`, a side step to the front strip, the run with
  small hops, and a pounce arc that lands on the cube's spot at the hand-over -- the cube is already on the next table.
- Everything is move / alpha triggers (no scale, no pulse), so the viewer and GD draw it the same.
- **The check** (`propCheck`, FAIL / WARN printed by the build): the cat never within reach of a stand-in the cube meets in the
  next 1.2 s, and never on the lane ahead of the cube. Seen on frames: the run must start with a side step off the lane, or the
  cat stands on the spike the cube just jumped (looks like a hit).
- The real player is hidden at x -2, before the start (Evgeni on v7b: "i still see our cube on the start"; at x 1 GD drew it for the first frames); tests/depthprops.js checks.
- Jump height (Evgeni on v7c: "can we jump even more, like 1.5 distance of now"): LIFT 0.9 -> 1.35; the table moved down (y 130 -> 30) so the pad bounce stays in view, rule 3 frame y0 80 -> 0.
- Framing (Evgeni: "the gameplay is a bit too much on the left, can we center it a bit"): station 1 table x -35, the cube at ~40% across.
- Station 1: cup pushed 1.9-3.9 s, falls 3.95-4.35, cat notices 4.45, runs 5.15-7.45 (behind the cube), pounces 7.45-8.2.
- Open: GD check of the scene; a viewer video once the viewer runs the hide-ground / hide-player / camera-lock triggers.

## The story level: GDLM 90 cat and tv (2026-11-29)

Evgeni's three-part design, built as one level (`node tools/story3d.js --make`; spec `specs/90_story3d.json`, scene
`tools/scenes/story3d.js`):

1. **Two kitchen tables** (depth3d, as the lab): the cat pushes a cup off, notices, chases, pounces at the hand-over; the second
   table shakes and two cups standing by the path hop onto it (rule 10, fallers: each lands `FALL_LEAD` = 1 s before the cube
   gets there, in view). Every hazard, block, pad and orb is drawn by the **kitchen theme** (`tools/depththeme.js`: mugs and
   glasses with a spoon for spikes, a loaf for a block, a sponge for a pad, a soap bubble for an orb; footprint and height
   rules in its header). The cube jumps at a TV standing at the end of table 2 (`depthprops.js` `tv`).
2. **In the TV** (`tools/tvscene.js`): the real 2D ship run seen through a bezel locked to the camera, zoom 0.7 -- Evgeni's
   "stick it into a screen", which sidesteps the 3D problems (the play is plain 2D on the screen, nothing hidden by depth).
   Clouds over the hidden blocks, a channel switch (static bars, the sky changes), the desert with planes (three hidden saws
   per plane, a move trigger; the FAIL rule: each plane seen `PLANE_LEAD` 0.9 s before it reaches the player), the push in
   (zoom to 1.15), a plane that homes on the player (locked to its y) and the hit. The bezel's hole is centred on the zoomed
   view: GD zooms round the screen's centre, 0.14 of a 1x view right of the player.
3. **The room** (`tools/roomscene.js`): side-on, the ball between the floor and the wall shelf (the band 0-240: whatever height
   the hit came at, a column of 2902 teleports puts the hidden ship on the floor before the ball portal). Sneakers are floor
   spikes, socks hang from the shelf as ceiling spikes, the sleeping cat, the sofa (arms rows 0-3, seat rows 0-2, the remote on
   it), a door into the study, the desk under a hanging lamp, the mouse is the pad that throws the ball into the monitor, then
   the screen shuts down (storyfx `sceneCut`) and opens on THE END with the signature. The room waits hidden until the white
   cut out of the TV (it is world-placed ahead and would show through the screen view).

**The song** is Swirl! by Waterflame (CC BY-NC-SA, his pick), from 169.633 s: `tools/songfit.js` matched its instrument layer
changes (Demucs stems) to the part changes -- song 190.1 / 202.6 / 215.4 / 229.6 s against level 20.6 / 32.9 / 45.45 / 60.1.

**The self-iteration loop** (`tools/storyloop.js <builder | spec> [--from --to]`): build, gates (the saved route clears with
taps, not one long hold; rule notes; every depth station themed; story beats inside the level), a video, one frame per story
beat captioned with what it must show -> `local/storyloop/<slug>/sheet.jpg`, judged by eye against his priorities (coherent
views, no out-of-screen play, nothing hiding the gameplay, solid transitions), fixed, run again. Rounds in
`local/storyloop/<slug>/rounds.jsonl`. The table taps are seeded (`seedPresses`, `tools/taproute.js`): the solver's
fewest-press route held the button over a whole table and the cube bounced all the way.

**How far real 3D goes with what GD gives us** (his question): the depth tables work while the play stays low and close to
the lane; height is where a projected 3D view starts hiding things (a high jump covers what is behind it, the camera has to
hold more). So the level uses depth where it reads (the tables), puts fast or tall play on a screen (the TV) or side-on (the
room), and moves between them with a cut. A full shutdown between scenes (`sceneCut`, his fallback) is there for any change
that would otherwise look awkward.

Open: his play in GD (never installed), the song only in the viewer on the PC (the cloud video is silent), the hit plane is
drawn at the saved route's height (a player at another height sees it come in at theirs: it is locked to the player's y).


## The ball room (GDLM 90 part 3, 2026-11-30; `tools/ballroom.js`)

**Round 9 (2026-11-30, his sofa note: "its like the ball is on it. instead of being behind ... wierd spinning moves ... maybe the over angling"):**
the drawn ball's across move had an x part (-LEAN per unit up) replayed from the SAVED route, so on any other route (the coin lane,
an early flip) the ball was drawn up to 130 units off its real spot -- on the sofa, through things, swinging round. The across axis
is straight up the screen now (LEAN 0, KS 0.42 -> 0.63 so the floor is as deep, cy -35 -> -60 for rule 3): the ball rides the
player's y lock alone. The sofa is drawn on T3 over the ball (below the coins), its front set back PUSH units so a ball in front
never crosses it, its back 40 high (was 56) so a ball against the far wall in the lane shows its top over it; the cat's leap lands
40 up. lib/vfx.js draws follow triggers (1347) whose followed group rides a lock (tried first; a follow keeps its axes, so it can't
do this). The remote (a low roof spike) is no floor thing in the depth sort any more.

Evgeni's sketches: the ball on a 3D floor between two walls (two parallel diagonals), past a box, a door frame, "jump on
something", "computer here in 3d"; "we play infront of [the sofa] and not behind". The model: **the ball's run as a floor
plan**. Level x runs along the walls (16 degrees up-right), level y runs ACROSS the floor (straight up the screen), both scaled
by 0.55. The ball's floor (y 0) is the near wall, the band's roof (y 240) the far wall, so a gravity flip IS the ball rolling
across the room, and the drawn ball rides the real player's y (lock to player y x 0.55). Floor spikes = things by the near wall
(shoes, slipper, yarn, a duck), roof spikes = things by the far wall (socks on pegs, the cat's paw, the remote in front of the
sofa), floor block runs = low crates, **roof block runs = the furniture against the far wall** (the cat's bed, the sofa, the
desk): we always play in front of big things by construction. A pad = the mouse. Rules in check(): the ball over everything,
near things low, every object a stand-in, the ball and the next 2 s in the frame, a 1 s settle. The same cat as on the tables
(depthprops catParts x2): asleep, wakes, swipes, chases along the far wall, sits on the sofa's back. The hand-over: the ship
flies out of the room's TV over 1.2 s and becomes the ball (his "the transition to the last part is a bit too quick").

## The ending: GD inside the computer (`tools/monitorscene.js`)

Evgeni 2026-11-30: no black screen at the end, the last scene goes on; "we play gd level inside computer inside gd ... making
the screen slightly bigger ... and a level complete inside the computer". The ball jumps into the desk's monitor; the camera
zooms to 0.6 on a 3D monitor (bezel, top / side faces, desk, keyboard, mug, the cat sitting beside it), centred on the screen
hole by a camera offset; inside, a short cube level with GD's own blocks and spikes on a blue sky and ground; then our own
"LEVEL COMPLETE!" with stars, the cat hops with a heart, and the room stays lit under the signature. Checks: the hole holds the
inner band with a margin, no monitor piece reaches into it. Open: GD's camera centre in cube mode at zoom 0.6 (camY 177 is a
guess; the TV's ship band measured 305) -- check on his next run.

### v2: one continuous shot into the room's own monitor (2026-11-30, round 5)

Evgeni on v1: "i dont want it flashing back a new computer. i want to play in that computer we jumped in. in that scene. and it
goes sllooooooooooowly bigger until its full screen ... with the whole scene around". So there is no second monitor now:
- the room's desk monitor is frontal with a real hole: every room piece behind it is cut round it (211 tiles split, other
  shapes inside dropped), so the small level (monitorscene `buildWindow`, the world's own blocks and spikes) shows through it;
- from `ending.a0` the room is locked to the camera on both axes and moved so the hole comes to the screen's centre while the
  zoom goes 0.85 -> `zS` 1.5 and the camera offset puts the inner band (Yh) in the hole (`camY`, 195 from his r4 run at 0.6);
- GD's zoom stops at 3, so the room cannot grow 5x by zoom alone: at a1 - 0.5 a copy of the room near the monitor, scaled by
  `s` 3.3 about the hole's centre, is toggled on as the original goes and the zoom drops to zS / s in the same frame (nothing
  moves on screen). A scale trigger (2067) did it smoothly in GD terms, but it made the room physics-posed in the viewer;
- then the zoom creeps to `zEnd` 1.75 by `tFull` while the room and the camera offset move together (`endShift`) so the hole ends
  centred and fills the view, LEVEL COMPLETE inside it, the room still round the edges.
- the room's dark canvas is tall and wide enough for the zoomed-out swap, and the level's background goes the room's dark at the
  cut (round 19: the TV part's orange sky showed round the room).
Open, to check on his next run: the swap frame in GD (copy vs original exact?), camY at zoom 1.5-1.75, endShift (tuned on the
viewer's camera).

## Screens: the hole is checked (2026-11-30)

His clear of a27e27f9 measured the TV hole showing only y 17-332: `D3.tiles()` overshot its last row and column by up to 84
units (the bezel reached 50 units into the hole), and GD's ship camera sat at y ~305 with the hole centred at 150. Fixed:
tiles are exact, the view is offset onto the hole (`camY`), and tvscene / monitorscene FAIL when a bezel piece reaches into
the band's rows + 15 or the hole does not hold the band.

## Round 6 (Evgeni on GDLM 90, 2026-11-30)

- **One cat drawing:** `depthprops.drawCat(o)` is the table cat as a function; the TV part's cat on the sideboard (reaching
  into the screen with a slow arm, 1.6 s in / out) and the framed picture behind the TV (the cat holding a mug) both use it.
- **The room in the table's projection** ("the view we had on the table, but somehow extending it to floor"): ballroom.js
  THETA 25, across lean -V (0.819 / 0.574), KS 0.42, KX 0.9, cy -35. The ball is drawn at the near wall, its height locked
  to the player, its x moved by triggers made from the saved route's y(t) (looked up by x, since the hit's time warp shifts ticks).
- **No jump cuts:** table -> TV = `handFade` (everything but the TV fades while the camera slowly zooms onto it), a short dark
  dip, then the TV view eases in from zoom 0.8 / tilt 0 over 1.4 s; TV -> room = a dark dip and a 1.25 -> 0.85 zoom-out over 1.2 s.
- **Slower motion** for hands and the cat (1.2-1.6 s moves). Ambient loops start on a beat and last 5-6 beats, so no tween ends
  just before a hit (rules.js "beat early": 0).
- The review video runs from 0 s (`--from 0`), not from the first scene change.

## Round 7 (Evgeni on round 6, 2026-11-30)

- **The room ball was never drawn in the viewer**: the ending's scale trigger (2067) on the ball's group sent it to the
  physics' pose, which has no camera / player locks, so it was drawn where it was built, far behind the view. lib/vfx.js now
  keeps a locked + scaled group (`node tests/vfx_lockscale.js`). The round-6 FRAME box was also wrong (the view's bottom was
  at y -68 at zoom 0.85, not -40): ballroom.js `frameAt(zoom)` from the camera's own rule, and rule 3 checks the ball's spot
  and the far wall level with it (where the cat sleeps and runs). The room is at zoom 0.75, cx -30.
- **The TV cat** jumps from the sideboard onto the TV's top (an arc), leans down as its near front leg reaches over the screen
  (the body dips toward the paw and bobs with each pat), pulls back, sits, and jumps off later; it sits low on the TV's top (catSink) so it stays in the view (the viewer ignores a camera offset in y, so no lift).
- **The room cat's chase** ends 0.9 s ahead of the ball (on the sofa's back), so it stays in the frame.
- **The ending**: no GD level inside the monitor (Evgeni: "just the regular effect of finishing a level"). The ball goes into
  the computer, the room's slide eases to a stop and pans the computer to the middle, the screen flashes, confetti, a glow on
  every other beat, the signature, and GD's own level complete over the room (story3d.js `ROOM.finale`). The ball hops into the
  screen (lift 45, 0.6 s up, 0.5 s down) and shrinks, so the flash lands on the strong beat at 61.70 s (rules.js beat early 0).
- **Portals while the player is hidden** (Evgeni: "when i enter the last computer, i see the portal spam behind me"):
  tools/machinery.js now flags a real portal on screen between hide-player and show-player, in rules.js; GDLM 90: 0.

## Round 8 (2026-11-30): cat over the screen, the arm, the sphere, a game in the computer

Evgeni's notes: "the cat to be really above the ship obscuring part of the view"; "when the cat rises the leg it kinda just
dissapears"; the ball "looks somewhat wrapped"; "some gameplay in that computer in the end ... few more jumps"; "an orb ... i dont
need to take. i want some orb used".
- tvscene.js: the cat sits lower and bigger over the screen (`catK` 7, `catSink` 140, `pawDrop` 230). The arm is a stack of short
  segments behind the body that slide out and back like a telescope (each its own distance), so no part fades on or off.
- ballroom.js: the ball is a shaded sphere (rim, body, highlight, spark) with a flat shadow ellipse on the floor, and no spin
  (a spinning flat disc read as "wrapped").
- The ending: the camera holds the room on y (`FIN.yLock`), pans the monitor to the view centre (`pan` [177, -162], measured) and
  zooms in (1.8). A small cube on the screen (lockPlayer, modY 0.27) jumps four drawn spikes, each crossing it when the hidden real
  cube jumps a real spike; then confetti. The signature is placed for that zoom (spec `signature` dx / top / scale).
- The orb is needed now: orb on row 1 at 14.0 s and four spikes after it; with no orb press the level dies. tools/rules.js "orbs used"
  flags orbs the route never takes and presses on an orb that can be left out.

### Round 8.1: the computer stayed on screen only in the viewer (2026-11-30; WRONG model, see Round 8.3)

Evgeni in GD: "the computer goes off screen in house adventure cant see the gameplay". His probe log shows how GD's camera
zooms: the follow camera keeps the player 0.36 of the view's width (569 / zoom) from its left edge, so the 0.75 -> 1.8 zoom
moved the camera 163 units ahead of the player (cam.x - player.x -276.7 -> -113.8), and the room, locked to the camera's x
(141), rode it off the right edge (the hole's centre at 0.83 of the view). The viewer had locked camera-x moves to the
player and zoomed round the middle, so it showed the computer centred. Fixed in three places: lib/vfx.js (a 141 lock follows
GD's camera through a zoom, the zoom eased by its key 30), tools/sceneview.js (the view pivots at the player's 0.36 and keeps
its bottom), tools/ballroom.js (`tools/camzoom.js` `hold()` cancels the slide for the room, its cover and the ball in both
zooms; the pan is now [147, -156]). The hole ends at 0.50 / 0.44 of the view. The check: `node tools/camzoom.js <level>`
(camera-locked deco a zoom pushes off screen). It still flags the TV push at 43 s (the TV is camera-locked through 0.5 -> 1)
-- in GD the TV slides right ~200 units there, unconfirmed whether it looked wrong; and its every-0.25 s sampler is noisy on
huge groups.

### Round 8.3: measured in GD, the hold was wrong (2026-11-30)

Round 8.1's hold made it worse: Evgeni's 92% screenshot had the room and computer at the bottom left. The GDLM 96 zoom lock
lab (run 1, `knowledge/labs/gdlm96_run1.log`) measured it: the view's left edge is 0.36 * 569 / z behind the player and its
bottom stays put (cam.y 0), and an object locked to the camera (141 / 142) keeps its WORLD offset from the view's CENTRE
(x = cam.x + c + 284.7 / z, y = cam.y + c' + 160 / z). On screen, locked deco zooms about the view's centre: a computer
brought near the middle stays there, but anything held against the zoom (Round 8.1's hold) is pushed out by (1/z1 - 1/z0)
* (80, 160) units (left and down). Fixed: lib/vfx.js (the measured formula, `node tests/zoomlock.js` checks it against the
lab's numbers to 0.5 units), tools/camzoom.js (`shift()` / `hold()` on that formula), tools/ballroom.js (no hold), and the
pan is now [216, -30]: the monitor ends right of centre (0.41-0.79 x 0.26-0.73 of the view), clear of the signature plate,
in view the whole zoom.

### Round 8.2: room to flip early in the ball room (2026-11-30)

Evgeni: "in the last section i always click early in the ball thinking it would go further". His four r8 attempts (probe logs,
the sim re-based on the game's state at 45.5 s: it matches his deaths to the tick): before each flip 0-300 ms of room, after it
450-600+; both ball deaths on the last ceiling sock (57.7 s) after a flip at 57.2 s (the clear flipped at 57.7). The sock moved
to 57.4 s; the level still clears (incremental re-solve, 0.3 s; make 2 min).

## Round 9 (Evgeni on round 8.3, 2026-11-30)

His notes: "the ending moves a bit from the screen and the end screen our screen is half split ant see if there is a win
there"; "the cat moves somewhat wierd in the ball section"; "some items \"merge\" with the ball path looks like it scratches them".
- **The computer, centred.** With the measured zoom model (camera-locked deco keeps its world offset from the view's centre)
  the screen's centre sat at 0.60 of the view's width after the zoom to 1.918 (shoot.js frames, the screen's run of pixels);
  the pan moved 216 -> 186.6 units, so it sits at 0.506 from the zoom to the end. A zoom keeps a centred thing centred, an
  off-centre one is pushed out by the zoom's factor: centre the focal thing BEFORE the zoom.
- **The win, in the screen.** After the little level (FIN.mini) the screen turns to ink and "YOU WIN!" in gold pixel letters
  (ballroom `GLYPH`, 211 cells, `FIN.winText`) fills it from the confetti to the end, 1.6 s; the end moved 68.2 -> 69.21 s (a
  beat) so it reads before GD's own level complete covers the view. Open: what "half split" was in GD -- the auto run's
  frames of the end will show it (the screen had a lighter top band; it is now covered by the ink).
- **The cat ran backwards.** It was drawn facing the ball as it comes and kept that facing for the chase; now two cats in the
  same spot (gL facing the ball, gR facing the run), swapped on the chase's first take-off, and the leap onto the sofa's back
  is timed from the sofa's arm (a body and a third before it, on a hop's landing) instead of 0.4 s before the run's end,
  which had the cat inside the arm.
- **Things vs the ball's path.** The ball is drawn over everything (rule 1), so rolling BEHIND a thing on the near floor it
  was drawn across it. Things on the near floor now go over the ball (T3 zo 7-29, under the hand-over ship); the build
  checks every thing's drawn box against the drawn ball at each tick it passes and FAILs where the nearer one is drawn under
  (`merge:` notes; GDLM 90: 1 of 14 things crossed -- the remote -- 0 wrong after the sort, 1 wrong before).

Round 10 (2026-11-30, Evgeni: "the lines from top to bottom cannot be orthogonal in 3d", "i want the 3d not full 2d plane front view"; he picked "gentler diagonal room"): the room's angle THETA 14, the across axis placed straight (LEAN 0) so the drawn ball sits exactly where the real one is on any route, and each thing's depth geometry leaned locally (ballroom.js DLEAN 0.5) around its own front anchor, so its depth edges are diagonal again while its hitbox stays where it is drawn. Sofa parts share one anchor; the ball's shadow is the depth cue. Videos: /mnt/project-files/house/room_v10*.mp4.

Round 11 (2026-11-30, Evgeni: "we need to be on the ramp to get on the pc / a hazard where my arrow is, and a real ramp to the pc ... now it looks like telekinesis"): the mouse pad by the near wall is a hazard (a spike drawn as the mouse with its cable), so the ball must flip up to the desk's front; a wooden ramp leans on the desk's front under the monitor (ballroom.js `o.ramp`, RAMP_H 44 = the desk's top) and the drawn ball is lifted along it, then hops into the screen from its top. coinroute 3/3, main route 0.

Round 12 (2026-11-30, Evgeni on 51d7a892: "the pc is again not centred after play"; "when the ball jumps into the pc, it slowly turns into a lightning, and like the reverse of a geenee goes inside the compuer. and we are the wave. and something easy"; and on the TV: "the plan crash sometimes doesnt hit us, and its a bit too fast ... slower motion in those transitions ... we can see the ball jumping out into the next scene"):
- **No zoom on the camera-locked room.** The old ending zoomed 0.75 -> 1.8 into the computer; GD moves camera-locked deco through a zoom differently from our viewer (tools/camzoom.js), and the monitor ended cut off at the view's right edge in GD (91%). Now the room pans the computer to the view's middle at the room's own zoom (`finale.pan: "auto"`: the screen's middle to the view's middle as drawn at the lock; ballroom.js `build.genie` has the numbers) and everything drawn rides the camera's height from the stop (`yLock`).
- **The genie** (ballroom.js `genie()`): the ball on the ramp's top glows, sparks flicker, a bolt grows out of it as the ball fades (60.95 -> 61.70); on the song's entry 16 bolt pieces stream into the screen along a spiral that closes on its middle, wide end first, each shrinking (61.70 -> 62.5); the screen lights; a white plate over the view, and at the cut (62.55) the room is gone, the zoom back to 1, the player shown.
- **Inside the computer** (tools/insidepc.js, spec `inside`): an easy wave (sectiongen "wave", easy, 10 rows, seed 3) joined from the cube by lib/scenejoin.js; GD's blocks black with cyan edges (key 21 on their outline), hazards pink, a faint grid, circuit traces whose nodes blink on the beat, confetti on the way out; everything hidden until the cut.
- **The plane** (tvscene.js `hit.approach`, `hit.follow`): shows 2.4 s before the hit at the view's edge and drifts in; a move to target (the player's y, centre object key 395) then a lock to the player's y, so it meets the ship at any height (it used the saved route's height before, so it missed other routes).
- **Slow motion over the crash and the hand-over**: time warp 0.4 from the hit until the ball has hopped out (the BALL now hops out of the room's TV: `room.handBall`); the music dips at the hit and a Song trigger seeks the main song back to the right second at the warp's end (GD keeps the song at full speed through a warp).
- **A bug the checks had** (found here): the scene replayed the saved route on the gameplay objects alone, without the TV's triggers (the planes' moves, the warp), so every room check (the ball-vs-things merge, the finale's ball spot) read another path after 45 s. tools/scenes/story3d.js now replays it with the TV part's triggers in.

## Round 13 (Evgeni on round 12, 2026-11-30)

"no. i liked to play on the computer. not on a new screen. i want the scene to continue from that compter exactly. with that gray
blocks. something very easy ... and that exact screen zooms slowly towards full screen ( you can keep just the pc and fade the rest
after i jump in )"; and "there is a music spike in the transition to the ball".
- The inside wave and tools/insidepc.js are out of the level (the tool stays). After the genie's bolt is in, the little level
  plays ON the monitor's screen again (ballroom.js FIN.mini: the real cube on 4 hidden spikes 1 s apart, drawn small in grey).
- `FIN.fadeRest [t, secs]`: four dark plates in the room's own group (they ride its pan and locks) cover everything but the
  monitor's frame.
- `FIN.zoomIn [t, "full", secs]`: the zoom that fills the view with the monitor's frame, capped at 3 (GD's zoom trigger limit;
  the frame then fills about 70% of the view's height). The genie's pan centres the monitor BEFORE the zoom, and GD zooms
  camera-locked deco about the view's centre, so it stays centred.
- Music: the Song trigger that resyncs the song after the slow motion fades in over 1.2 s (it jumped from the 0.15 dip to full).
- Round 13b (Evgeni: "there is no gdworkboard sign"): at zoom 3 the camera-locked sign (view's top right) is pushed off screen,
  because GD zooms locked deco about the view's centre. After YOU WIN the camera pulls back to 1 (`FIN.zoomOut`), and the sign
  shows its last 3.4 s over the dark room. The dark plates moved under it (T3 zo -5).

## Round 14 (Evgeni on round 13b, 2026-11-30)

- "there is still a music glitch in the trasition to the ball ... not sure why we change the music": no Song triggers at all
  now. GD plays the song at full speed through the hit's time warp, so the song comes out ahead; the slow motion's scale is
  set (story3d `SLOW`, 0.462) so that lead is exactly one bar and the beats after it stay on the level's grid. The bolt now
  streams in one bar after the song's entry. New check: `tools/songjump.js` (rules.js "song jump").
- "a blue line on the pc on the bottom in the end ( and a bit on the sides )": the screen's fill and the little level were
  drawn over the bezel; the bezel is now on top (zo + 12).
- "the explosion seems to happen in the wrong place": the burst was drawn at the saved route's height, the plane rides the
  player's; the burst's group is moved to the player's y (move to target) at the hit.
- "make the ball completely invisible if it goes behind the sofa": a collision block on the lane behind the sofa; the player
  entering it fades the drawn ball out, leaving fades it back (1815 enter / exit).
- "the pc is bit ugly and idk what that black thing under it": the dark plates round the monitor were single 3000-unit
  objects; GD culls by an object's centre, so only the bottom one showed, as a black block. Now 84-unit tiles that go round
  the whole PC (chin, neck, foot); the monitor got a chin with a power light, a lit lip round the glass and a top highlight.

## Round 15 (Evgeni on the release, 2026-12-02)

- "add two yellow orbs, instead of 1 in the table section": a second bubble at 14.443 s on the first one's way down, 4 things
  under its fall (sim: no press there dies, a press 14.39-14.53 s clears). The tap plan now jumps at 13.8 s and presses the
  orbs at 14.0 / 14.46 (13.95 alone died in today's sim). Table 2's second turn moved 0.5 s on (15.5-16.3 s: depth3d rule 5).
- "some yellow glow to those ball so its clear those are jumpable": the kitchen bubble got a yellow halo and rim (depththeme `orbGlow`, `orbRim`).
- "the ball is not fully hidden behind the sofa all the way": the sofa's back is as tall as the lane's highest drawn ball + 14
  (ballroom `BACK_H`, was 40), the cat leaps onto the new top, and a FAIL note if a hidden ball could show over it.
- "a cat trophy on a shelf, family picture": the cube family's portrait over the sofa, a shelf with a gold cat trophy between
  the cat's bed and the sofa. "on the table a bit more stuff": `dress.every` 30 (was 46).
- "remove that gate when going to the second table": station option `gate: false` (depth3d).
- "the plane we crash, its pure white": a livery on the hit plane (tvscene): red and blue cheat lines, windows, cockpit, engine, tail stripe.
- "we have 3 gold coins, its common to have grey coins no?": yes -- user coins are silver in GD (bronze until RobTop
  verifies them); the drawn coins are silver now (coinkit `SILVER`). The real coins are user coins 1329 either way.

## Round 16 (Evgeni on round 15 in GD, 2026-12-02)

- "this is what is expected of the TV size? it was smaller before and the picture on the left is not seen" (his frame at 47%,
  the channel switch at 32.9 s: the grey bars are its planned static). At the TV's zoom 0.7 GD's view is 813 units wide: the
  TV (734 with its side face) filled ~85% of it and the cat picture hung 189 units past the left edge. Cause: the zoom went
  0.5 -> 0.7 on 2026-11-30 to lift the ship band in the view (GD never takes the camera under the ground), and nothing checked
  the set pieces around the TV against GD's view. Now: zoom 0.55 (camY 281 = -10 + 160 / 0.55, the view's bottom on the
  ground), the picture hung over the TV's left (150 x 110), and tvscene FAILs any set piece (TV, picture, remote hand, the
  person's head) not whole in GD's view at the TV's zoom -- GD's model from Round 8.3 (centre 0.14 * 569 / z right of the
  player at the lock, half-width 284.7 / z). The old spec fails it (picture 189, hand 46, head 101 units out). Trade-off: the
  ship band sits in the lower half of the view again (the view cannot go under the ground); the TV's bezel frames it.
- "the hand clicking the channel i think is also gone": it was switched off in round 9 ("an arm ... not connected to a
  body"). Back (`tv.remote`), now with its body: a person in front of the TV at the bottom right, seen from behind (head,
  hair, shoulders), the arm resting low beside the head; it rises with the remote 1.4 s before the switch, the thumb presses,
  and it goes down again. All locked with the TV.
- "therer are some wierd artifacts on the sofa and i see the ball behind the sofa": the sofa's back is a parallelogram cut
  into right triangles (693) and GD draws each with soft edges: every seam between two lets what is behind show through as a
  streak -- the darker faces under it, and the ball in the lane behind (its outline and glint). The viewer fills polygons
  exactly. Fix: `depth3d.under()` lays strips of 211 in the face's colour inside each face, under its triangles; ballroom
  (every face over 300 sq units) and tvscene's TV faces use it. `node tools/triseams.js <level>` counts big triangles with
  no backing (HouseAdventure before: 7607; most of our levels have hundreds -- slopes' deco, tables: open, a WARN-only measure).
- "lets make the 2 orb section a bit easier, 1 less hazard on each side": three things after each orb (was four); both
  orbs still needed (rules.js "orbs used").

## Round 21 (Evgeni's 9 notes on the release, 2026-12-04)

Every fix is in the builders (tools/tvscene.js, ballroom.js, depth3d.js, depthprops.js, scenes/story3d.js), none on the level.
- "that hand is wierd it stays there forever, it should just come and click on that red button 1 second before the cloud
  section ends": the person with the remote (tvscene `remote`, group gP) now waits under the view, rises 1.4 s before the
  channel switch (o.channel 32.9, the clouds end 32.6), the thumb presses at the switch, and it sinks away 0.6 s after.
- "the ball when it pops our of the tv it does some wierd teleporting between bottom to top": out of the TV GD's camera
  glides from the ship's band to the ball's while the room was locked in x only, so the room slid up and down under the cut.
  The room, its cover, the hop and the ball now ride the camera's height from the cut until it settles (ballroom `yHold`,
  o.camAt = lib/camera.js on the saved route), shifted at the cut by the glide still to come. With make.js's zoom centring on
  (the default) a lock already follows the view's centre, so the shift is the glide alone; the first try also took off the
  zoom's 160 (1/z1 - 1/z0) and the room ended 53 units low (tools/focuscentre.js found it at the ending).
- "the cat is ugly ... including the pc/keyboard": catParts (every cat: tables, TV, room) gains a light muzzle, chest and
  socks, two tabby stripes, tapered ears, a dark-tipped tail (kind "light", CAT_COL.light); the room cat a face (slit pupils,
  shine, nose, whiskers); the desk keys in rows, a mouse on a pad, two speakers.
- "in the end the screen is not centered": the room is x-locked while the zoom is still 1.1, so the pan to the monitor used
  the wrong zoom (genie `mid` now at zoomAt(tL)); measured off by 33.5 units (9-33% of the half view) before, 0 now.
  **`node tools/focuscentre.js <level> --group <g>`**: a group's posed box against GD's view centre over the last 3 s
  (OFFCENTRE past 8%); ballroom prints the monitor's focus group.
- "the table is missing a leg": four square legs (prisms), far ones first, and an apron rail under the top.
- "more things on the walls - medals, shelves with flowers": depthprops `wallKinds` 4 (a medal board: gold / silver / bronze
  on ribbons, a name plate) and 5 (a shelf with three vases of flowers and a book), `wallEvery`.
- "make things more organized ... a real family meal": depthprops `meal` (story3d both tables): a place setting every 64
  units on each side (mat, plate with food, fork, knife, glass) and shared dishes along the middle (a roast, bottles, bread,
  salad, a jug).
- "the picture of the cat above the tv is ugly": a painted portrait (warm sky, round grey tabby head, green slit eyes, pink
  ears and nose, whiskers, red collar with a bell).
- Colour channels: the meal colours ran the tables into the TV's channels (and the TV into the signature's 973+). Effects
  contexts take `share: true` now (one channel per colour; never for a channel a colour trigger changes: `o.own`), and
  scenes/story3d.js throws on two parts sharing a channel, signature included: tables 500-723, tv 812-927, room 100-286.
- Name "HouseAdventure" (no GDWB, Evgeni 2026-12-04) and the sign / description without Claude (PR 497). A renamed level is a
  new level to GD: installing it adds "HouseAdventure" beside "HouseAdventure GDWB", and its Share makes a new upload.

## Round 22 (Evgeni 2026-12-04, after round 21)

- "it looks bad, the 3d doesnt make sense. lets get back to the easy 2 orb jumps": story3d drops `orbsNeeded` (orbneed's roof spike
  and 4-high column stood as tall pillars on the table in 3D); the two spikes after each orb keep the orbs the easy way.
- "add an extra height on that next longer block where we jump on the top": the loaf (18.0-18.7 s) is two blocks high.
- "the dishes are too organized, and they are far from the table ... align like a real meal" + his sketch (plate, spoon, glass at the
  table's edges): depthprops `meal` seats people at the far / near edge (one side or both, uneven gaps), the spoon beside the
  plate, the glass beside it; shared dishes between the far seats and the lane, not in every slot.
- "its not exactly what we see in game, we see the top of the screen" (the page's video cut the TV's top): the viewer's camera now
  stops at GD's ground floor (cam y 0) when a camera offset would take it lower (`camFloor` in viewer/index.html; knowledge/camera_gd.md).
- The GD name stays "HouseAdventure GDWB": the server refuses a rename of a shared level (PUBLISH.md), so Share updates ID 153374442.

### The HouseAdventure layout page

`node tools/videolayout.js` (default: GDLM 90) -> local/videolayout/house/: THE layout player on the level's gameplay only (1.3k of 82k objects;
the deco and look-only triggers stripped, and the stripped level must play the saved route to the same tick), with the level's video
(`tools/video.js --route --no-trail --fps 30 --size 960x540`: no trail / path line, Evgeni 2026-12-04 "can we not show the path on top video"; ~16 s render per 2 s in the cloud) on top that follows ▶ play, scrubs and clicks.
💾 keep / marks / unkept edits as in the Snow Games editor. Page `link:houselayout`. Any level: `--video`, `--key`, `--title`.
Open (Evgeni 2026-12-04: "its not updated as we change? its 6 min rerender every time?"): the video is a recording, so edits
don't show in it; a whole re-render is ~6 min, a changed 2 s ~15 s. Next idea offered: draw the top view live in the page.

## Round 23 (Evgeni 2026-12-04, on round 22 and the layout page)

- "as the cat moves on the plates, they all fall on where it goes": depthprops `knockT` -- every table setting on the cat's run
  (between its chase start and where it pounces, within 16 units of its lane) is drawn in its own group and falls off the near edge
  as the cat passes (a hop, a drop to the floor, shards); settings in that range always sit at the near edge so the run reaches them.
- "bit more detailed things on picture": napkin with a fold, fork with tines, plate rim shine, ice in the glass, grill marks on the roast.
- "i see through things i shouldnt" (the two-high loaf drawn as two stacked rows): depth3d makes a column of blocks ONE box as high
  as its top block (`colTop`), never one box per row.
- "remove the skip where you can jump in the middle": story3d `orbsNeeded: "low"` -- orbneed's `--low` blockers are only floor
  cells in the gap after the orb (singles, then pairs), so nothing tall stands on the table in 3D (round 22's pillars).
- "the body is hanging of the ground": the TV watcher's shoulder slab reaches the screen bottom (tvscene).
- "the ball teleports at around 47.61": the hand-over ball's camera lock was in seconds while the swap to the room's ball fires
  by x, ~1.2 s later in the room's slow motion; the lock now runs 3 s past it (ballroom). Soft rule: a lock that must last
  until an x-fired swap is timed on the slow-motion clock, or padded.
- "i should get on the ramp, not from under it": shoes close the floor in front of the desk (ROOM.shoes 59.5, 59.75), so the
  flip comes before the ramp's foot.
- "make the spikes red so its clearer, with indicators where to jump" (the computer's mini level): red spikes with a dark rim and a
  yellow chevron over each jump.

## Round 24 (Evgeni 2026-12-04, his own edit on the house layout page)

- He saved a layout in the page (db `layouts`, "the path clears"): the first bubble one column on (146), one run of five things
  under both bubbles (146-150), nothing after the second. Five in a row should be past any plain jump, so both orbs needed by
  themselves, we hoped. tools/orbneed.js: either orb ALONE carries the cube over the run (no blocker set changes that), none clears with neither. `orbsNeeded` off; he chose to keep it so.
- "the strucuture is too high compared to other hazards height and their spike height" (the two-high loaf at 18.0-18.7 s, drawn
  as a tall wall beside 1-high spikes in 3D): his edit lowers its first half (187-190) and keeps the back half (191-194) two high, a step drawn as a low box with a taller one behind it. (The first round-24 build lowered all of it by mistake.) Soft rule: in a 3D table scene a structure on the lane stands
  no higher than the hazards round it unless the route rides on top of it.

## Round 25 (2026-12-04, his GD runs and two probe runs)

- The TV ship died at 23 s in GD: GD moves a flying band with the camera offset, and a +200 offset eased in at the ship portal
  (PR 535; knowledge/camera_gd.md "The band and the camera offset", tools/bandcam.js). Portals moved past the offset, a hidden roof.
- "the ball goes up the ramp and "drops" down instead of jumping into the pc": the drawn ball rides the real one by a lock to
  player Y. Round 24 padded its duration by the hit's slow motion (1.7 s), as if a lock ran in real seconds; under a time warp a
  trigger's clock runs at the warp (GDLM 82), so the lock ran to level 62.05, past the cube + normal gravity portals at 60.62, and
  the drawn ball fell with the cube before the genie. The pad is gone (tools/ballroom.js PAD 0). New check `tools/lockfall.js`
  (rules.js "lock fall"): a lock to the player's height still running, its group shown, through a mode change. 1 before, 0 after.
- Camera probe run 2 (knowledge/labs/gdlm_90_cat_and_tv_cam.jsonl, the attempt log beside it): the whole level clears in GD.
  In the ball room GD's camera sits at its floor (cam y 0) from 47.75 s on, and the ball's centre is at pixel ~570 of 640: the
  play hugs the bottom edge, the floor's front cut off ("the ballgameplay is now too down"). The finale zoom keeps the monitor
  centred (screen 280-890 x 70-450 at 68 s, the stand cut at the bottom); YOU WIN and the sign are on screen at the end.
  Open: lift the ball room's drawing (or the camera) so the ball sits mid-screen; GD will not take the camera under y 0.


GD probe of the raised room (build acf66564, knowledge/labs/house_room2_probe_20261204.jsonl): one ball only (8065 stays at y 227, then sinks into the glow and fades by 63.0 s); the ball at 48 / 52 / 56 s sits at screen y 477 / 312 / 393 of 640 with the floor edge in view; the bolt ends inside the screen (63.5 s) and the mini level plays at 64 s; 68 s and 69.78 s fine. Left: the monitor's top was cut until ~60.5 s (the pan only started at 60.6 s) -> round 25b starts the pan at the desk (finale `panAt` = desk - 0.2, 1.6 s). Open: faint grid lines over the picture at 64.0-64.5 s (likely the dark fade tiles' seams).

GD probe of 25b (main 21295e85, knowledge/labs/house_room3_probe_20261204.jsonl): one ball, bolt into the screen, ending fine; the monitor whole from ~60.5 s (was 61.0), still cut 59.5-60.25 s; a faint square grid (~115 px) over the picture at 64.0-64.5 s. Round 25c: the pan starts 0.6 s earlier (desk - 0.8, 2 s long), and the dark fade tiles round the monitor butt with no overlap (depth3d `tiles(..., lap)`: a 0.3 overlap is drawn twice at partial alpha, the grid).

### Round 26 (2026-12-05): a held / early press on table 2, a held button into the ball

Evgeni: "sometimes in houseadventure if i hold at the start the cube glitches" and "the ball also glitches in the last transition
now starting from the top". (1) Table 2's height lock fired with its preview at 5.2 s, 0.08 s before a planned jump: a button
held from the start (or bouncing) through it left the drawn cube 89 units under the lane for the whole table. depth3d now fires a
station's lock at the level's start whenever the replayed route is back on the start's ground at the lock (scenes/depth.js passes
`yOf`, even from a held route), else at the latest moment with LOCK_CALM (0.35 s) of ground ahead. tools/holdstart.js now also
holds THROUGH each lock in the first 20 s and moves each press just after a lock up to 0.35 s early (FAIL); it found this one.
(2) A button held from the ship into the ball portal is GD's first ball flip, so the ball rolled in on the roof (portalpress OFF):
a normal-gravity column at 45.75 s puts it back on the floor before the room shows.

## Snow Games: the 3D sketch (2026-12-03)

Evgeni's idea (2026-12-03): a 3D "snow games" level in four events, sketched first "to see how the 3d feels".
Page `sketches/snow_games.html` (private page `link:snowgames`): a canvas sketch in this file's fixed iso view (U tilted
downhill, so forward is down-right), the run underneath plain 2D, watch (a look-ahead bot) or play (click / Space).
- **Ball hike**: the ball's gravity flip is drawn as a move ACROSS the slope (2D height -> v), with a small hop.
- **Robot stunt**: height is real height; the hold is a flamethrower boost, the robot spins in the air.
- **Wave slalom**: the wave's up / down is also drawn across the slope; slalom gates with fences force each line.
- **Cliff glide**: off the cliff as a ship; height is height again, the valley drops away, pines and hanging rocks as gates.
Open: the song (a CC song not used yet, e.g. Waterflame "Race around the world"); whether a lane-crossing move reads well
in GD (the depth3d stand-ins only lift by height today: a v mapping from the 2D y is new); the real build on depth3d.js.
Round 2 (Evgeni: "a bit widening road of 3d from more top to bottom so it feels more 3d", "widen skating area like half the
screen"): the iso view gets a mild perspective (`PK`: scale 1 + 2 PK y/H about the player, so the road widens toward the
bottom, sizes too), and the lane is 8 blocks (about half the screen high). A real build would need the same perspective in
depth3d.js's drawing (today: pure iso, sizes never change).
Round 3 (Evgeni: the ball "feels like spider", "lets go without flying for now", "hike jumps, like slopes that throw you a
bit", wave "needs more room between targets", "bit more down"): ball gravity 9 lane/s^2 with a speed cap (was 30, a snap),
a steady forward roll, no fake hop; snow kickers that throw (ball: over a log on its side; event 4 "Kicker run", a skier
cube, replaces the ship glide); wave gates 6-7.5 blocks apart and 0.46 of the lane wide; the slope turned 31 degrees down
(was 20), perspective PK 0.32.

### Round 4 (2026-12-03): banks instead of kickers, a winding run, a scrub bar
Evgeni: ramps were passed through ("i go through them"), the play sat in the middle, the wave hugged the centre; "we could
'hike' around, using a slope ... that would avoid the akward jumping". What changed in `sketches/snow_games.html`:
- **No kickers.** The run's sides are snow banks (`surf(u,v)`): the ball hikes across and rolls up the other bank, around
  bars and hikers that stick out from one side; cones in the middle forbid crossing there. The ball's course is planned
  first (flip list -> its path in the same physics -> bars where the path is not), the watch bot only replays the flips.
- **The near bank stays low** (0.5 vs 1.2 far): in this view a surface rising toward the camera faster than 0.75 per block
  faces away and vanishes (screen y = -0.75 v - h). Rule for any 3D bank / slope toward the viewer.
- **The run winds** (`cR(u)`, `hw(u)`) under a fixed camera, so the play moves round the screen like the cube on
  HouseAdventure's tables; the robot and skier follow their own lines inside it; the skier carves up the banks at turns.
- Robot: platforms to land on, then tall towers you can only clear from them. Wave: wide gates on alternating sides
  (zigzag with hysteresis, not a dither round the gate centre), slanted chutes it slides along (shallow, never straight).
- Long things (bars, chute rails, gate panels) are cut into short pieces, each sorted on its own: one sort key for a long
  object drew it over the player (his ramp screenshot).
- A scrub bar seeks anywhere (the bot replays up to that point, ~2k steps, instant). Bot: 0 deaths over the whole run;
  no presses dies in every event.
- Round 4b: the wave chutes have ice spikes on their rails (switch rails inside), and the area outside a chute is off
  limits along its whole length (drawn blue), so you can't go round it. **The layout editor** under the 3D view: a top view
  (u across, the run's width up), drag to move, add / delete per event, Check run (the watch bot over every event, red X
  where it crashes), double-click to play from there; saved per browser, "Copy layout" for handing it to Claude. The ball's
  watch bot is now reactive (hikes when a bar on its side comes, waits out cones), so it plays edited layouts too.

### Snow Games round 4c: a grid editor (2026-12-03)

Evgeni: "give me a normal editor with the current layout grid where i can place/remove spikes orbs blocks". The layout panel
(`sketches/snow_games.html`) is now a grid: one column = one block. Ball and wave show a top view with 8 rows across the run.
Robot and skier show a side view with 7 height rows. Tools: Move (the old drag of generated obstacles), Block, Spike, Orb and
Erase. A click places, a click on the same piece or a right-click removes it, and a drag paints. Grid pieces live in the sim:
- Ball and wave: anything but an orb kills on touch. A ball orb flips gravity in the air. The wave has no orbs, as in GD.
- Robot and skier: blocks are solid (land on top, a side hit kills, a head hit bumps you down), spikes kill, and an orb jumps you in the air.
The watch bots read them too. Ground stacks become obstacles to jump; floating pieces can be passed under; a wave column's
widest free gap is aimed at. The robot bot now jumps a 3-high wall from 2.5 blocks out. Saved per browser as
`snowGames.layout.v5` {ob, cells}; Copy layout gives the same JSON.

### Snow Games round 4d: classic ball, sliding, watch never stops (2026-12-03)

- **Watch and scrub never restart.** Evgeni: "i cant move forward because its not solved". Where the watch bot can't solve a
  spot, it now goes through it faded, and the spot is marked "bot stuck" in orange on the map. Check run and You play still crash.
- **5th event, Classic ball.** Evgeni: "show me the normal ball". It is the GD ball seen from the side of the run: it rolls
  on the snow, or under see-through ice slabs at height 3, and a tap flips gravity. It is generated presses first:
  1. flips are planned;
  2. the ball is played between the snow and the slab height;
  3. slabs go over each ceiling stretch;
  4. a spike goes where the ball has just left, on the snow or hanging under a slab.

  Its bot simulates ahead and flips at the last moment that still lives. In 3D the slabs must be see-through, and the ball
  is drawn after them: from a camera above the run, a solid ceiling hides the ball rolling under it.
- **Sliding.** Evgeni: "we can slide the blocks". The Move tool drags one grid piece by whole squares; Shift drags the whole
  touching structure.

### 4e: the run in 2D, in THE layout player (2026-12-03)

Evgeni on the 3D sketch: "this ball goes through walls. i dont see the gamemode. can we use the main layout viewer now". A first
try generated fresh sections ("thats a different layout no?"), so `tools/snowlevel.js` now converts the sketch's OWN layout
(its obstacles + grid cells, read headless, or a JSON from its Copy button) into `specs/snow_games.json`: ball hike (banks =
floor / ceiling), robot stunt, wave slalom (gates, chutes), bank carve (cube), classic ball (the cells as they are), u x 1.2 =
columns. `node tools/make.js specs/snow_games.json` solves it: 45 s, 39 presses, clears. Page: `node tools/layoutpage.js
levels/snow_games.gdlvl --key snowgames` (`link:snowlayout`).

### The Snow Games editor: one page, the layout editor with the 3D view on top (2026-12-03)

**Shared 2026-12-04: "Snow Games" online ID 153471009** (v1, commit a636089b / PR 566, 38,708 objects; Evgeni: "looks good for v1"). A re-share updates the same ID (install.js keeps it).

**In GD: `tools/snowgd.js`** (2026-12-04) builds the 3D look into the level (snow lane, banks, flag poles, crash boards, a skier locked to the player, a 6 degree tilt from frame 1 behind a white start cover, a static camera chain on the lane's middle). Evgeni: views of the gameplay must be doable in GD (PREFERENCES.md); the editor's 3D view should be moved onto what snowgd.js does, not the other way round.

**Spike walls cover every spike** (2026-12-04, "i keep dying to air" in the ship): runs are drawn along a spine through each column's
mean, and a column whose members spread across the run gets a cross wall from its first to its last spike plus a post at each end
(`hazRuns` -> `segs`, `posts`). Before, a spammed cluster's outer spikes (hidden, hitbox kept) were up to a cell off any drawing: 54 of
377. tests/snoweditor.js fails on any hidden spike more than 8 units off a wall or post.

Evgeni 2026-12-03: "these all layouts everywhere communicating on changes is impossible and the viewer sux always switches levels
and if i click on edit by mistake its just a mess and jumps ... we open a new view for the 3d sketch, with a proper layout editor
together with the 3d view on top of it". Page `link:snoweditor`, built by `node tools/snoweditor.js [--level <gdlvl | kept.json>]`
(panel `tools/snoweditor_page.html`, 3D `lib/snow3d.js`, test `node tests/snoweditor.js`).
- ONE level, no picker, nothing switches it. It opens the newest doc of its db `layouts` (his 💾 keep), else the bundled
  `levels/snow_games_sketch.kept.json` (his kept edit mx83kwcl, with the presses the page's 🧭 found up to the robot portal at
  column 105; past it the path plays on as a ghost). 💾 keep always writes a NEW doc. An edit not kept comes back on reload
  (the player's work in progress, one fixed work id "snow").
- The editor is THE layout player (LAYOUTPLAYER.md); the 3D view listens to its `draw` / `edit` / `check` events and redraws:
  the camera follows the player while it is in the editor's view, else the part he is looking at, so an edit shows at once.
- The 3D view: ball / wave sections are seen from above (the editor's height = across the run, floor and roof rows = snow banks,
  the hiker on skis points along the movement: +-0.05 s window, up to 1440 deg/s, 2026-12-04); a ball after a cube and every other
  mode are side-on (height is height; roof spikes hang). Path green, dashed orange past an unsolved spot, red X where it dies.
- The hiker is drawn 1.74x a block and stands taller (Evgeni 2026-12-04: "20% bigger, bit higher, we have room there"); the
  📏 real size button (remembered per viewer) draws the player at its gameplay size instead: the hiker's skis one block long,
  the side-view cube a full block ("an option so i see only the actual size of the gameplay").
- The hiker's jacket shows the gravity, in the portals' colours: blue = normal, yellow = upside down (Evgeni 2026-12-04: "lets have
  a blue and yellow shirts. according to our gravity"); the player's `draw` event carries `up` for it, also in 🎮 you play.
- Every portal gate also lays a glowing strip of its colour on the snow under it: this camera sees a gate across the run edge-on,
  so the thin frame alone vanished beside the path (Evgeni 2026-12-04: "the view is too thin of the portal ... too close to the
  gameplay to be so unseen").
- Top (sliding) sections have their own camera: the run goes DOWNHILL (tilt 0.62 rad, top to bottom) and shows about one GD
  screen of run, 4 blocks back to 22 ahead (Evgeni 2026-12-04: "i want the sliding to be more from top to bottom i want to view
  like i would see in the game not x5 screen"); side sections keep the wide left-to-right camera (`CAM` in lib/snow3d.js). The top
  camera makes the lane FILL the frame: the banks run edge to edge on a gentle downhill (tilt 0.36 rad), the lane 62% of the
  height, the lane's middle through the screen centre (lower, 0.68, for the perspective) with the hiker left of it, the run drawn as far as the frame shows (his sketch, 2026-12-04: "no gaps between
  gameplay and map"; an earlier fit that framed the whole lane with snow around it left the play small). 🖥 game screen shows the 3D view as a 16:9 screen (▶ play, Esc back); previews for him are taken that way.
- A republish of this page reloads it: hold it while he is active (lpwork / layouts written in the last 10 min) and ask first. The
  work id is ONE fixed "snow" whatever the build bundles (a build-specific id once opened his 3-hour-old work over his newest
  layout, 2026-12-04), and 💾 keep saves silently (no comment to Claude).
- Open: no deco / colours from the real level yet (a plain snow look); a section's view is chosen by mode, not by his say.
- Round 3 (Evgeni 2026-12-03): fences grey, low and sparse (posts every 3 blocks, one mid wire: "really close to those red flags in
  color. greyish for the fence would be better"); the hiker 1.45x ("the players is a bit bigger, while the barriers are a bit smaller");
  in a WAVE run a block is a red / white crash board with ice teeth (it kills: "clear you can die on the walls"), a block face with a
  slide tile (🧊, D block 1755) is a blue ice cushion (the wave slides it).
- The start gate is a small hut over the lane the player starts on, with a sign above it showing a ball ("it looks like he sneaks
  on the side of the gate. make a smaller gate just in the bottom for him ... a textbox above it, with clear ball drawing").
- Round 4 (Evgeni 2026-12-03): the 3D camera higher (TILT 0.17: "the path goes off screen bit too fast"); the start gate fixed
  at the start (it rode the view's left edge: "the gate is stuck during gameplay"); seen from above, every portal is a small
  gate like the start gate at its own place across the run, in its colour and named ("the gravity and the normal portals, in
  the size of the first gate"); the ship flies across the run seen from above (x-y, the snow plane), the robot jumps in real
  height (z) ("i wan the robot on the Z , and ship on the X Y"); a ship's along-run blocks are slide cushions (it slides block
  faces by itself). Side-on sections have a track: a groomed lane with rails and a dashed centre line, the path drawn at the
  player's feet on it and every hazard standing on it ("remember how we put a path in the house adventure ... the hazards
  should be on there"). The track runs ON the blocks the path stands on, a strip per column at that block's top with a riser
  between heights ("the track should go "on" the blocks not stay on the ground"); the player, the hazards (bold red spikes)
  and the path are drawn over the see-through slabs, so nothing on a block top is hidden in the next block ("hazards should
  be visible if they are on the top", "the robot is jumping wierd inside the blocks").
- Every hazard has a glowing red ring on the ground under it; orbs are glowing poles of their colour (yellow, teal) with a ring
  at the foot; portal gates are thin glowing outlines, mostly see-through, so they never hide the play (Evgeni 2026-12-04).
- In a wave section the floor and roof edges glow red where they are blocks (touching them kills) and blue where a slide tile
  lets the wave slide (Evgeni 2026-12-04).
- The stripes end exactly on the field (per lane run, never over the banks); a crowd stands on the far bank only, just behind the
  roof's fence (heights go up the screen, away from the lane, so no viewer covers the play): standing, sitting on a bench, holding a
  sign, with a dog; cheering arms and signs bob every 0.25 s in two groups (GD: a move trigger per group). Shared code: lib/snow3d.js
  `crowd` / `crowdParts`, built by tools/snowgd.js (Evgeni 2026-12-04: "some viewers cheering ... without obstructing the gameplay").
- Next: fit the gameplay to Race around the World's beats; check the zoom framing in GD.
- 0.5x and zoomed out (Evgeni 2026-12-04: "zooming a bit more out making the field bigger, us smaller. and playing on 0.5speed"):
  his 12:23 layout at start speed 0.5x (header kA4 1) with the route re-planned by place (`tools/respeed.js`: 2 repairs, 26 s);
  GD zoom 0.75 (lib/snow3d.js ZOOM_GD; whether GD's static camera keeps its aim centred at that zoom is unchecked), skier 0.8;
  song Race around the World (Waterflame, NG 110798, CC BY-NC-SA) from 0 s (`snowgd.js --song 110798`, started 0.026 s in: lib/snow3d.js SONG_AT puts every input on its beat, `tools/snowbeats.js` checks), not fitted to
  its beats yet.

**Snow Games skier and scenery (2026-12-04, Evgeni: "for every movement, we want the skates to match the pattern on the game"; "our player ...
face ... no eyes popping on top of the head"; "the current game mode on our shirt"; "some grass some flowers").** The skis are no longer
the planned route's rotate chain: five pre-turned pairs (lib/snow3d.js `SKI_ANGLES`), one shown, picked by GD's event triggers (3604) on what
the player does (`skiMap`: ball gravity 10 / 11 -> +-45, landings -> flat; wave push / release 21 / 22; ship boost 16 / 17, landings;
swapped upside down), per stretch between mode / gravity changes (`skiSegments`, toggled on / off), a 0.1 s cross-fade (`SKI_FADE`).
UNCHECKED in GD: that toggled-off spawn groups ignore events and that these event ids fire as named. The body is `skierParts()` (a profile
looking down the run: goggles, nose, mouth only on that side), the chest badge `iconParts(mode)`, the crowd has faces / scarves / hats,
`flora()` puts grass, flowers and stones outside the fences; the editor and tools/snowgd.js draw the same lists.

### Snow Games: lag budget and grounded props (2026-12-04)
- Lag: the wind, flora, hops and cheers moved groups of 2.5-3.9k objects all level long. tools/snowgd.js now splits them into 1200-unit
  chunks along x, each animated only from 900 units before it to 600 after, starting and ending at rest. `node tools/levelbudget.js`:
  biggest animated group 3891 -> 708 objects, none over 1000 (48.4k objects, 3.8k triggers, ~2.7k in the busiest 20 blocks).
- Cross-lane crash boards are upright panels: foot on the ground line, top the same line raised BOARD_H (15) straight up, as stacked
  1-unit strips (his sketch: not a slab lying on the snow).
- Cones end at the snow in the front arc of an oval as wide as the body (no darker foot disk: "it feels like they are flying"); the
  shadow sits beside the foot. Pennants are two right triangles with their straight edge flush on the pole.
- Ship strips walled off by hazards (Evgeni 2026-12-04: "in the ship, in blocked areas from both sides, lets remove the fences. and let
  the people stand inside those empty areas"): lib/snow3d.js lanes().open marks columns where a hazard wall (this column and both
  neighbours) stands between the route and the lane's edge, on spans of 4+ columns; there the fence and red edge go and crowd() puts
  viewers on the snow (facing us over a top wall, from behind under a tall bottom wall). Cross boards carry no patches (they stuck out
  edge on). Orb halos sit on B1 (one orb in GD showed only its halo). Flora keeps off orbs and pads too.

### Snow Games: ship pockets and a skier the size of the hitbox (2026-12-04)

- **Pockets** (Evgeni: "cut the fences till they really match the red fences and let more room in that pocket ... i want these
  pockets to be clean"): lib/snow3d.js `lanes()` floods the ship's lane from the route, walled by hazards and the red fences as
  DRAWN (hazRuns' segments); every cell it never reaches is `dead`. A lane edge next to a dead cell has no grey fence or red edge;
  `fence(run, side)` returns the fence pieces, cut at the red fence's post (half the wall column), none where a red fence runs along
  the edge between two pockets; `fencePosts` puts a post at each cut. `crowd()` fills every pocket, viewers a clear cell back from the
  walls (a shallow pocket: its own two cells). Ship level: 11 pockets, all with viewers. Animated chunks 900 units wide since the
  infield crowd (biggest group 858 objects; `node tools/levelbudget.js`).
- **Skier** (Evgeni: "draw something thicker matching more the hitbox", so a death reads as a hit): `SKIER` 1 (skis 30 across =
  the player's 30 x 30 hitbox), the body `BODY_W` 1.3 wider. Hitboxes unchanged.

## Snow Games: the auto ending and ski marks (2026-12-04)

- **Ending** (tools/snowgd.js `ending()`, on by default, `--no-ending` = off; Evgeni's sketch: "up a ramp, flips, land through a finish"):
  the presses stop right after the last hazard (40.54 s); an ending skier locked to his x only takes over, so nothing he presses shows
  or matters (sim: route, held, tapped all clear). It glides to the lane's middle, rides a snow wedge (ice-blue near face, red lip),
  jumps with a full flip over its shadow, lands and skis over a chequered line with GG painted on the snow and a chequered flag pole
  at each lane edge (an arch across the run is edge-on from above). Level 43.9 s.
- **Ski marks** (tools/skitrail.js `tracks`, on by default, `--trail off`): the trail lab in GD (LABS.md) showed only the free,
  long-lived "trail" emitter leaves a line along the path he really flies; spray and grouped spray read as faint puffs, and a
  toggled-off emitter stops. `tracks` = that setting, darker blue-grey, bigger, 2.4 s life, two emitters (one per ski), off at the ending.

### Snow Games: a static skier, pattern skis, people's sides, a short end (2026-12-04, evening)
- **The skis follow his real motion (latest):** one pair drawn along +x on an Advanced Follow (3016) on Player 1 with Rotate Dir
  {138 1, 339 1, 340 -90, 298 50000, 316 1000}, no 901 lock and no 367 (froze the group). Found by the PC's follow lab 2 in GD
  (tools/followlab.js --v2, knowledge/gdkeys/advanced_follow.md: median 0 deg off his movement in cube / ball / wave / ship, p90 <= 9).
  The follower moves each object of its group onto him (the ski check: one bar at his centre), so since lab 3 it is an invisible
  one-object follower F; the skis are locked to him (901) and a 1346 in Follow mode (394 1, 401 F, 71 the middle) copies F's turns,
  fired at 0.3 s on the straight opening run so F and the skis start at the same heading (lab 3's -82 deg offset came from firing early).
  Replaces the event-picked pre-turned pairs, which missed the first click and wall-slide landings ("the skis were turned where the ball
  was just sliding on the wall"). The editor still draws the planned route's angles.
- No width change at all now ("our player still pulsing": every click cross-faded the body between widths); only the skis turn.
- (Reverted the same evening: the pattern followed the PLANNED route, so off-plan play showed the wrong way; the skis take the pairs his own presses pick again, the body squeeze only off the ship.)
- Evgeni: "i want our player to be more static ( not pumping to music ) only changing width/visuals when rotating, in the ball , wave ,
  to the direction of the pattern we are going, in the ship, angled to the ship direction". Every press lands on a beat, so the old
  per-press ski / body swaps pumped with the song. Ball and wave now follow the PATTERN (lib/snow3d.js `patternAngles`: the route's
  direction over +-0.4 s, a change held 0.35 s), x-placed in GD; the editor draws the same. The ship keeps the press pairs (+-20, eased).
- In the ship only the skis tip on a press (+-20); the body keeps its width ("the main charachter still pumping": every press is on a beat).
- The 1346 Follow-P1 rotation for the ship skis came out ~90 deg off the flight in GD and spun backwards upside down: removed.
- People's depth: the darker side copy now steps sideways (SIDE_D 2.5 along x, one copy), not back along y, which drew a second head.
- The level ends right after the jump: the lane and every trigger / camera aim past the finish + 0.3 s are cut (`END_AFTER` 2.55 s
  past the hand-off): the finish at 42.8 s, the level 43.3 s (was ~45 s of bare snow).

- Gate names (Evgeni 2026-12-05: "lets add 'Ball, Wave, Ship' in the section gates"): the ball, wave and ship gates carry their
  mode's name in its colour on a word plate over the icon plate (lib/snow3d.js `MODE_WORD` / `WORD`, text scale 0.65 so it reads at
  zoom 0.75; snowgd.js and the editor's GD view draw the same). +9 objects (38,717).

#### The skier's body, skis and end sign (2026-12-04, evening)
- Finish judges (Evgeni 2026-12-04): three judges behind a table in the field past the finish, a bit above GG; at the top of the jump
  their cards rise and each shows 9.0 .. 10.0 picked in GD on every attempt (a chain of random triggers 1912, value k with
  1 / (11 - k)). FLORA_STEP 18 -> 20 paid for them; it still went in at 40,084, so 20 -> 23 (38,708). snowgd.js now prints the whole count and fails over levelbudget MARGIN_OBJ 39,500. The mode icon sits mid-chest (ICON_AT 0, 20), off the head.
- Wave edges (Evgeni chose "both kill"): the wave's floor was GD's own ground under a row of blocks at row -1, so it always slid while
  the roof's plain blocks killed. Past the entry sliders the floor now has a row of plain blocks at row 0 (in
  levels/gdlm_snow_games.gdlvl, route re-planned by tools/routefix.js); a fresh cut from the editor needs the same row.
- Speed gates close the whole path (Evgeni 2026-12-04: "stretch the speed gates to close the whole path (some have 1 block gap)"): a
  speed portal's gate runs from the nearest block / slope / hazard below the route to the nearest above, in its own column
  (lib/snow3d.js `gateSpan(..., full)`); mode and gravity gates stay small. Cones and the wave rope carry a yellow band, never white.
- Skis (latest, 2026-12-04 late): NO copy. Every ski piece is centred on 0,0 (lib/snow3d.js `skiCentred`: sole, ski, snow line,
  boot, all along +x), so the Advanced Follow (3016, Rotate Dir) moving each object of its group onto him puts the whole pair on his
  centre and turns it with his motion directly: one mechanism, nothing to drift (Evgeni: "it has to be consistent ... no wierd
  shifts"). In the cube run-up the pair rides a 901 lock to him until the first mode gate, where the 3016 starts. Why: the PC's 9-attempt
  probe on the 1346 Follow-copy build (d3b9bbe4) had F right at the gate every time but the skis off by a random 17-166 deg from the
  moment the copy began (1 of 9 right), so the copy was the bug.
- Body: no longer turned with the skis ("it turns too much ... looks janky", "the player should tilt less, it looks like shaking, and
  should rotate more with the body"). It leans 1 / BODY_K (8) of the route's pattern (S3.bodyAngles, eased 0.4 s) and shows one of
  five pre-turned views (S3.YAWS -50..50, skierParts(yaw): parts with a depth z turned about the up axis, cross-faded 0.12 s, by
  S3.bodyYaws); none in the cube. tools/skiersheet.js draws the views.
- End sign: placed on the static camera's centre at its first frame (S3.camAt, x lead AHEAD) and turned with the camera tilt, since
  GD keeps a camera-locked object's offset from the view centre; it was placed for GD's own camera and fell off this view.
- Trees (Evgeni 2026-12-04: "some trees behined the people, with some veriaty"): S3.trees / treeParts, a loose row TREE_DY past the
  far bank's fence behind the crowd: fir, snowy fir, round, autumn, birch, sizes 1.8-2.6, TREE_DY 78 behind the crowd (his "more on the back, and bigger"), still (no wind); 124 trees, 1434 objects,
  the level at 39.6k objects (GD's 40k line: little room left for more deco).
- Nothing white on the snow (Evgeni 2026-12-04: "some people have white stuff which are hidden in the snow"): sign boards cream in a dark frame (signFr), the white hat yellow, white petals blue, birch bark cream; tests/snoweditor.js fails on any crowd / flora / tree colour within 10% of the snow's lightness unless it sits on another body.

## Night ski: GDLM 121 Night Slalom (2026-12-22)

Evgeni: "reusing the same concept as the snow game one ... a ball, wave, ship, and the swing ... the skis are really pointing to the direction
of the gameplay ... our shirt yellow or blue ... I don't want the pulses ... the vibes to be more of a night ski course with maybe some
lighting". `node tools/nightski.js` (the layout, then the look; seconds) -> `levels/gdlm_121_night_slalom.gdlvl`, then
`node tools/routesave.js <level>`. Test `node tests/nightski.js`. Song Glorious Morning 2 (Waterflame, CC BY-NC-SA, 554504) from 188.33 s, 150 bpm.

**v3 was rejected (2026-12-23), v4 is a new course and a new look.** His words: "the lights are way too strong", "I can't see the red pillars",
"the gameplay is just too little of the screen", "just back and forth in the ball", "the deco is just the same across everything", "zero flow",
"those people that have this lighting, it also looks terrible". v3 had cleared in GD and passed every check: clearing is not being good. What
changed, and what catches it now: `tools/seeplay.js` (SMALL, LIGHTS, WASHED, SAME; run on every `wip.js put`) flags v3 three times and v4 never.

- **The course** (`tools/nightski.js`, seed 9, 57 presses, tightest window 167 ms against 83): the piste is a wide hill and things stand IN it.
  Ball: ice islands to land on in mid piste, orbs, gravity portals, the painted boxes of a snow park in the second one. Wave: long slides on
  ice between short dives through an open forest. Then a gorge to jump as the breather, the ship down the ravine ahead of an avalanche and into a
  cave, the park, the swing through a village street, the finish. Sections in beats: `SEC`. `--search a b` tries seeds, `--vet` prints the checks.
- **One language for the play** (`tools/nightlook.js`): RED kills, CYAN edge holds, WHITE chevrons = click here. Same colours in every place,
  nothing else on the piste uses them, and no added (blending) light lies over the play. The night is in the palette, not in glows.
- **Seven places, each its own palette, props and one event**: summit, forest (long shadows, deer), ravine (the avalanche behind him), ice
  cave, park (crowd, painted boxes), village (street, church, bulbs), finish. Colours fade over at each boundary (`PLACES`).
- **Close, and the camera breathes**: GD zoom 1 by default, out only where the run needs it (`ZOOM`: .72 over the gorge, .84-.96 later); v3 was .75 all along.
- An event group (the avalanche) is hidden from the start and shown when it begins: it once sat at its build spot on top of him.
- **The skis point along his motion**: Advanced Follow 3016 on the ski group (keys 138, 339, 340), so GD turns them itself.
  `lib/vfx.js` `riders` draws the same in the viewer (it drew them straight before).
- **The jacket** is yellow upside down, blue the right way up, and turns at portals only. Every MODE gate sets it too, to the gravity he leaves
  the gate with: the ball's clicks flip him, and v1 skied the whole wave the right way up in yellow.
- **The end**: 2.8 s from the finish line to the level's end. What stands past the level's end would make the level longer, so it is built
  900 units back in the `late` group and moved out at the start; camera targets must never be in that group (the view slid back 900 units).
  Camera and trail locks last 25 s past the end, so nothing lets go early.
- A wave sliding on a D-armed strip dies running off its end unless a D block stands one past it.
- GD draws a layer's blending objects under its plain ones: the light pools have layer B4 to themselves, the banks are on B5.
- **Lights are written for GD**: blending adds the opacity squared, so `glow(rgb, g)` writes sqrt(g) (VISUALS.md "Blending at part opacity").
- GD runs: knowledge/labs/gdlm121_runs.md (round 1 on v1: 60 fps with 30.9k objects; what it changed is v2). Open: no swing-specific scenery.

## Santa's sleigh (GDLM 135, 2026-12-27)

Evgeni: a ski-style level with Santa as the main figure and the deer as the trail behind him, first only a ship stretch with no layout. Later: town,
chimney (his yes), the wave, the ball (deer jumping from side to side), mountains, a bridge. Build: `node tools/santa.js` (~5 s) ->
`levels/gdlm_135_santa_sleigh.gdlvl`; `--ship` = the same level with GD's own ship, to compare; test `node tests/santa.js`. Song 785100 from 15 s is a stand-in.

- **Round 1, "it's all bad"**: a sleigh 145 units long over a horizon with six layers sliding at their own speeds, then a town and a chimney built the
  same way (all of it in git at b270c2f8, tools/santa.js + tools/santatown.js). His words: "I want the Santa to be somewhat at the size of that ski guy ...
  the movement to be somewhat coherent and very visible ... the visuals of the game movement ... the same as the regular GD". The rules it teaches: a
  drawn player keeps to the hitbox's size (the skier: ~37 units tall on screen, Santa now 44); he turns fully with his flight, not by a token tilt; the
  ground is ONE plane with marks on it, no layers sliding against it; the view stands still up and down so every click shows; prove the plain
  movement before places are drawn.
- **Round 2, "way too glitchy ... moving way too much"**: the sleigh drawn once per 4 degrees with one picture on at a time showed every tap as a jump, and the
  deer all faced along the axis. He wants them to turn "just like the skis of the original ski guy".
- **Round 3: `tools/flyturn.js`**, for any drawn flyer and what follows it. One drawing, turned by the REAL flight: a one-object probe rides at his height
  0.36 s ago (1814), nested boxes (1816) are locked on him, one per degree (2 in round 3); each box the probe goes into turns the sleigh by that much over 0.3 s, leaving
  it turns it back (1815 -> rotate), so nothing drifts. The averaging is about one tap long, so single taps do not shake him, only his bends turn him (5.4
  turns back a second -> 1), and he turns ~0.3 s late. Each deer gets the same turns by a spawn delay (1268), where it runs. The planned flight is slow
  wide bends. tests/santa.js checks the angles of all four for the plan and for random presses.
- **Round 4, "way too jumpy ... the player itself, I want it to be a bit smoother"** (the deer may stay a bit jumpy). Three causes, measured: (1) the viewer
  moved what is locked to the player on whole ticks while the page draws him and the camera between ticks, so the sleigh shook 1.3 units against the
  ground: `between` in lib/vfx.js, 0.02 now, for every level with a drawn player; (2) every tap showed in his height: the drawing now follows the MEAN of
  his heights over the last 0.16 s (flyturn.js `smooth`: five 1814 helpers, each followed by a fifth, 1347) and the planned flight taps lighter and
  quicker (change of speed 0.39 a frame -> 0.11; the drawing is off the hitbox by 8.6 units at most, so with obstacles leave that room or shorten SPREAD);
  (3) he turns in 1 degree steps, 34 each way (69 angles), blended over 0.3 s; the deer keep 2 degrees (`every: 2`).
- The ski view (tilt 10), striped snow, candy cane rails he can slide on, trees and cottages on the hill only.
- **The deer** run on HIS path 0.2 / 0.36 / 0.51 s later. Follow player y (1814) moves each OBJECT of its group to the height by itself, so a drawing would
  close up on one line: a one-object helper follows him, the drawing follows the helper (1347); lib/vfx.js draws that chain. His streak is one bead
  per delay. Legs swing by two spawned rotates in a loop that spawns itself (1268).
- **Played in real GD** (2026-12-27, the PC): round 4 cleared 2 of 2 at 60 fps (1% low 55), the player's logged positions change evenly, the deer follow in a
  smooth curve (from stills; the turn and height chain was not compared tick by tick). Its end sign ran off the right edge there and in the viewer: moved in
  by 37 units since (deco only, not replayed; signclear.js passed the old place, it flags only a fifth or more outside).
- Open: his verdict on round 4; the song.

