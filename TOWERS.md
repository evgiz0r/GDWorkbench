# TOWERS.md -- two new towers to choose from

Evgeni, 2026-12-23: "We didnt finish the tower and maybe the whole concept van be improved. Go try to think about 2 different possjble
versions." Each version below is a **sample of about 27 seconds**, not a tower: enough to judge the idea by watching. Nothing bigger is
built until he picks (thread "Design two new tower versions").

What was weak in the old one (GDLM 120, RANDOM_LAYOUTS.md): it never looks like a tower. He runs to the right through one corridor after
another and a teleport says "floor 2". You never see how high you are, never see the floor you left or the one that is coming.

## A. The turning tower (GDLM 123, `tools/turntower.js`)

A lighthouse stands still in the middle of the screen and TURNS while he climbs the ledge round its outside. Windows come round the edge,
pass behind him and go away; the sea sinks, the evening gets dark, and at the top the lamp is lit. Cube, ball, ship, cube.

- **How it works.** The play is an ordinary run to the right. The tower is cut into upright slices 24 units wide, and each slice slides so
  that it stands where a round wall would show it: `R sin(a)` from the axis instead of `R a`. Under the player that shift is zero, so what
  he touches is where it is drawn. One turn is 1584 units, 5.1 s.
- **Cost.** 747 slices, 6,400 move triggers, 18.8k objects for 27 s. Only slices in view move.
- **Hard in GD.** The picture is right at ONE speed: the moves run on time and the play on x, so a speed change inside a floor needs its
  moves planned again (possible, the drum takes the times from the run). He sees about 1.3 s ahead, the edge of the tower hides the
  rest, so it cannot be a fast or a very hard level. Random floors multiply objects and moves: by the sample's count three
  minutes are 125k objects and 43k moves for ONE tower, three rooms to roll on every floor three times that. GDLM 120 ran 216k objects at 60
  fps, but no level of ours had that many moves; it would need wider slices or only some floors that roll.
- **A whole tower would be:** three or four landmarks stacked (lighthouse, clock, tree, rocket), one per part of the song.

## B. The doll house tower (GDLM 124, `tools/dollhouse.js`, rooms in `tools/dollrooms.js`)

A house cut open. Every floor is a room and the floor is lava. He runs right through the kitchen, is thrown up through the ceiling and
runs back LEFT through the fish tank above it, and so on to the roof. Rooms slide in like drawers just before he gets there: that is the
random tower made visible, you see the house choosing your next room. At the end the camera goes back and the whole lit house is there.
Cube, ship, ball, swing, cube, spider, cube.

- **How it works.** The run is planned as one long strip to the right and then FOLDED (`Fold`): every second room is mirrored and a reverse
  turn (2900) stands on each fold. Mirrored physics is the same physics, so the folded level plays the plan press for press.
  Triggers are written on the strip too; the fold gives each its place and its channel (a turned room walks its own channel).
- **Cost.** About 9.8k objects and 400 triggers for 27 s.
- **Hard in GD.** The turns: a trigger in the wrong channel never fires, and next to a wall he passes the same x twice, so a hazard there is met twice. The
  drawers in the sample show rooms sliding, but the solids he plays on are fixed. A real random house needs every room of a floor built in
  the same slot, with its solids, and one 1912 roll per floor (the machinery of RANDOM_LAYOUTS.md); by the sample's count three minutes with three
  rooms a floor are near 200k objects, which is what GDLM 120 already ran at 60 fps. Play to the left is new to read for some players.
- **A whole tower would be:** about 30 rooms in one house, some of them rolled from three at the start of a run, so no two houses are the same.

### The full level: GDLM 125 dollhouse tower (Evgeni 2026-12-23: "Build both towers")

`node tools/dolltower.js [--replan] [--fixed 0,1,2,...] [--bare] [--out f]` (~7 s from the saved plan) -> `levels/lab/gdlm_125_dollhouse_tower.gdlvl`,
2:33 on Mainspring (763723), 16 floors, 117k objects; test `node tests/dolltower.js` (~75 s).
- `tools/doll/plan.js` flies every floor first: three rooms a floor, each its own mode and path, all from the same way in to the same way
  out, clicks on the beats, no click that can be left out, 0.5 s of grace at each change. Saved in `specs/125_dollhouse_plan.json.gz`.
- `tools/doll/fold.js` folds the strip into floors that run back and forth and puts in the roll: a random room per floor, picked at the
  start, so every attempt is another house (3^15). The sim rolls by `w.rseed`; `FO.rolled(objects, plan)` = the house it rolled.
- `tools/doll/rooms.js` 15 kinds of room, `tools/doll/art.js` the house, the child outside, the camera, the ending.
- **The camera leaves for the next floor 0.52 s before he is through the hole** (`LEAD`), and never leaves him under the picture (`FOOT`): the
  landing upstairs is in the picture before the last click. **Furniture never hangs in the hole** (`rooms.js clearHole`): the first GD pictures
  showed a fridge standing on planks that were not there yet and a lamp hanging from them.
- GD run 2 (knowledge/labs/gdlm125_runs2.txt): three houses that use every room cleared at the first attempt, 60 fps, 1% low 58, load 0.5 s; the
  random level rolls another house at each start. The camera and furniture changes came after it: same play, not re-shot in GD.
- Known: GD's progress bar goes up and down, as he runs back and forth. tools/sceneview.js (and with it ~40 picture checks) reads levels with
  reverse turns right since this level.

## Checks (both)

The planned route clears, no press can be left out, every mode change gives half a second with the button up or held, tightest player window
A 200 ms+ on the ground (ship 80 ms with the other presses fixed), B 146 ms. The first jump comes 0.6 s after the picture is up (the first
second is covered: GD parks the camera on a first attempt).
`node tests/towers.js`. State of the real game: "GD runs" below.

- `node tools/dollhouse.js --map 0,20` prints the folded tower as text (rows 0-20): solids, saws, turns `T`, his path `*`.
- **A trap found here:** with the start covered, a first jump before 1.4 s is blind. `tools/startfade.js` only asks for the cover, not for the jump.

## GD runs

**GD kills a player left of about x -30** (GDLM 125 bare, 2026-12-23, one death: alive at x -29.16, dead at -30.46, no object; the sim has no such limit): keep every room's path right of x 0. `knowledge/labs/gdlm125_runs.txt`.

**Run 1, 2026-12-23** (PC, probe mod, planned routes; `knowledge/labs/gdlm123_runs.txt`, `gdlm124_runs.txt`): both cleared 3 of 3 on the first attempt, 60 fps (1% low 57-58), loaded in 0.17 / 0.15 s. The sim and GD agree apart from single ticks at spider teleports. Turning wall, folds, turns and sliding rooms all work in GD. What the pictures showed, fixed after it:
- 123's last 0.6 s: the tower slid away while the view stood still. Not GD's camera: 28 hidden blocks of the last platform reached 256 units past the planned end, so GD went on after the camera and the turning had stopped. Now they move out at the start (`tuckEnd`), and view, tower and sky stop together 60 units before the end while he runs on along the balcony.
- 124's end was cramped and cut the sign (see run 2).
- 124's view came late at the turns (he was 7-11 units from the screen's edge); now about 70 inside it.
- 124's length label read Tiny (its x is 7 s wide for 25 s of play): `tools/install.js` takes the last planned press into account.
- The first 0.7 s is black in both on purpose (`tools/startfade.js`); the first press comes after 1.6 s.

**Run 2, 2026-12-23** (after those fixes): both cleared first try again, 60 fps. 123: view, tower and sky stop together, no black strip; the wall stopped 8 units later than its slices (the locks ran 6 units long). 124: he stays 71-76 units inside the screen at every turn. Asking for zoom 0.185 to show the whole house failed: **GD never zooms out past 0.4** (knowledge/camera_gd.md), so a house taller than 27 blocks can't be shown whole. Fixed after it, checked in the viewer only: the lock length, a loose painted brick under the roof, double window bars, and 124's end now frames sign, roof, attic and bedroom at zoom 0.42 and holds still about 0.8 s. The viewer now clamps zoom at 0.4 too.

For the full doll house: to show the whole house at the end, build a small drawn copy of it (the house standing on a shelf), not a wider zoom.
