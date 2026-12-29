# TOWERS.md -- two new towers

Evgeni, 2026-12-23: "We didnt finish the tower and maybe the whole concept van be improved. Go try to think about 2 different possjble
versions." Each version below began as a **sample of about 27 seconds**. He then asked for
both in full, 2026-12-23: "Build both towers, and always let's try to reuse all the latest deco and ideas".

What was weak in the old one (GDLM 120, RANDOM_LAYOUTS.md): it never looks like a tower. He runs to the right through one corridor after
another and a teleport says "floor 2". You never see how high you are, never see the floor you left or the one that is coming.

## A. The turning tower = SINGULARITY RACE in GD, online ID 154695147 (GDLM 123, `tools/turntower.js`), BUILT IN FULL 2026-12-23, round three (a climb through time) 2026-12-24

161 s on Time Shaper (NG 743197): a run through twelve places, 243 clicks, seven modes. **Only two stretches turn, one each way round** (lighthouse
and clock tower: 16% of the run); between them he runs past places that stand still (harbour, windmills, viaduct, great tree, lantern forest,
clockwork, launch pad, a rocket flying beside him, space station, star castle). The first full version turned all the way; Evgeni on the sample, 2026-12-23: "a bit annoying
visually ... We can't have all the level like rotating. It could be just like some rotation in some bigger paths ... maybe even other stuff than
towers", and a mirror portal as a change of direction is fine. So at the top of the tree a mirror portal turns the picture round (he runs to the
left through the forest and the clock tower) and a second one turns it back.

- **The files.** `turnplay.js` = the play, flown first on the beats (lib/beatplan.js). `turnskins.js` = every part as data (rail, ledge, sky, and the
  wall of the four that turn). `turnplaces.js` = one painter per standing place. `drum.js` = the turning, a kit for any level. `flatgate.js` =
  gates that are one whole flat shape. `turntower.js` puts them together. `--only 128-200` draws just those beats, for a quick look.
- **How it turns.** The play is an ordinary run to the right. A building is cut into upright slices 30 units wide, and each slides so that it
  stands where a round wall would show it: `R sin(a)` from the axis instead of `R a`. Under him that shift is zero, so what he touches is where it
  is drawn. The moves run on time and the play on x, so the drum takes its times from the run and works through speed changes.
- **What made it calm.** What goes round sideways is lying bands (they show no motion) and a few big things a turn, never upright stripes. One
  building at a time; the background stands still while it turns.
- **How it reads.** Dark ledge with one pale edge = stand. Purple rail with red thorns = kills. Arrow on a ledge = jump there. The gate is as high
  as the way through. A place never wears the rail's or the ledge's colour (the first space station had blue panels beside blue walls: now mauve).
- **Cost.** 142.8k objects, about 31k triggers, 60 fps in GD all the way, loaded in 0.64 s. A record of all firings per drawn tick made the viewer
  need 4 GB; see PERF.md "Opening a level with 50,000 triggers".
- **Mirror portals (45 / 46)** flip only the picture. The sim plays on as before; the viewer and `wbshots.js` flip while the view rides with him
  (`lib/scene.js` `mirrorAt`), and stand unflipped when you look around freely.
- **Round two** (he played it to 32% on the laptop, 2026-12-23 20:35 UTC: "up to the point that I played, it's pretty decent"). The swing round the
  tree ("doesn't exactly fit") is a cube climb from bough to bough, with a hop along the under side of a bough. The UFO ("a bit too tight") has the
  ship's room (`turnplay.js` ROOM). The thorns on the rails stood upright on slopes and hung in the air: each now stands square on its edge
  (`thorn()` in brush.js). Two turning towers instead of four ("I guess 2 times tower is enough. 1 in both direction"). After each mirror portal
  he lands on a long flat step with arrows that light up the new way, and nothing is asked for three beats; ledges stand in place earlier.
  Found by our own checks: the blue orb at 1:52 had its ceiling so near that a normal tap jumped again off it (70 -> 210 ms to let go), and a
  guard saw stood over the ball gate (`BP.guards` now keeps 95 units clear before a gate).
- **Round two in GD** (PC, 2026-12-23, main ccd6c807): cleared on the first attempt, 60 fps in every stretch, loaded in 0.6 s; GD and the sim apart by at
  most 1.5 units in height. Its pictures showed thorn tips through the wave's floor and ledges that fell apart into steps behind him: drawing
  only, fixed after it (no thorns under a ledge, a ledge he has left fades with its arrow), not shot in GD again. Left as it is: for the half
  second of a mirror turn GD draws only what its normal view holds, so the rails end 15-30 pixels before the sides of the squeezed picture.
- **Round three: a climb through TIME** (2026-12-24; he had cleared round two: "probably the best so far by like a tier", then "it would be nice that it
  would be like time moving forward ... add years somewhere on the screen ... the whole deco will be thematic part of some climb up in time").
  - *The year* (`tools/turntime.js`, for any level whose parts are times): a counter in the corner behind him ticks every second beat and races through
    the two beats before a change, while the hands of a great clock spin behind him; then the new year stands large in the sky and the new place
    grows up as the old one sinks. A digit is seven bars, so a change costs a few alpha triggers; between the mirror portals the bars are lit in
    mirrored order, so it still reads right.
  - *The times* (`turnskins.js`): harbour 1500, lighthouse 1620 (turns), windmills 1720, steam viaduct 1840, iron tower 1889, rooftops with an airship
    and biplanes 1908 (the odd forest houses are gone), city 1931, clock tower 1955 (turns), inside a computer 1984, midnight 1999 -> 2000,
    launch 2030, robots 2046, space station 2062, moon colony 2085 -> 2100. What he runs on is built of its time too: planks and rope, iron, girders,
    brick, circuit board, hull plates, robot joints with warning stripes, glass.
  - *The flying parts* ("a bit boring ... obstacles that block some parts, some splitting path, landing somewhere at times where you must land"): in
    lib/beatplan.js `P.fly(.., { hall, lands })` and `P.fork`: walls stand flat and wide with posts hanging into the pockets, a deck under a low lid he
    has to land on (four of them), three islands with a way round each side, both checked (`BP.ways`), arrows into both.
  - *Slides* ("it looks like somebody patched just the slider over it"): `BP.edges(P, { decks: true })`: the wall itself runs level there and its edge is lit.
  - *Variety:* half the robot part upside down, a mini stretch of 5 s in the ball, the city at 2x, four orbs in the spider, a third dash in the city.
  - *No saw floats:* each guard saw hangs on a rod from the wall, each post is red-thorned all the way (nothing in the way is undrawn: `tools/airhaz.js`).
- **Round three in GD** (PC, 2026-12-24, commit a08a4ae5, `knowledge/labs/gdlm123_round3_runs.txt`): cleared on the first attempt, 60 fps, loaded in 0.76 s. Drawing fixes after it
  (large years ahead of the gate, the count down hidden until the picture is turned back), not shot in GD again. In the viewer, session tower-concepts. Not installed.
- **Round four: things HAPPEN in every time** (2026-12-24; on round three: "I want it to be clear somewhere that that's the year ... the flashing of the year is not that
  amazing ... I want something more thematic things happening along the whole timeline ... dinosaurs, bacteria, fire, pyramids ... if you have a rocket ship, it's not 5 times
  in a row the same rocket ship ... thematic points in the tower sections as well"; "the gameplay is fine"). The play is unchanged; the drawing is new from end to end.
  - *The counter* says what it counts: a picture of the time, the words ("MILLION YEARS AGO", "THOUSAND YEARS AGO", "YEARS BC", "THE YEAR") and four digits. It starts 3500 million
    years ago (`turnskins.js` YEARS). The flash and the large year are gone.
  - *Fifteen times, one story each* (`turnplaces.js` has the list at its top), none used twice: a cell divides on the beat; round the first tower dinosaurs look in, flying ones lap
    it and an asteroid comes down over 18 beats and hits on the change; camp fires light up; a mammoth herd and a glacier that breaks; a pyramid that grows course by course; a castle
    and a dragon; a caravel, a whale and a sea monster; a steam engine beside him; round the second tower a great ape climbs and biplanes circle; invaders and a loading bar;
    2000 with fireworks; ONE rocket that drops its boosters, its first stage and its nose; a robot that puts itself together and is the one that makes him small and big; a
    station wheel, an astronaut, a saucer; domes, a shuttle and the Earth.
  - *Every change has its own event* instead of one repeated effect: the sea's surface, the blow, a blizzard, a sandstorm, banners, a breaking wave, steam, searchlights, a screen
    that shuts to a line, the count down, hangar doors.
  - *In GD* (2026-12-24, commit 26a89ba): cleared on the first try, 60 fps, 45 pictures looked at (knowledge/labs/gdlm123_round4_runs.txt). Drawing flaws they showed are fixed
    since, the play is the same to the press; that last drawing was not shot in GD again. Not installed (his laptop has round two), not uploaded. His verdict is open.
  - *Kits for any level:* **`tools/rig.js`** (a flat drawing with parts that turn, walk on, act and leave; `stream` = smoke, snow, bubbles), **`tools/actors.js`** (nineteen drawn
    actors; `node tools/actors.js <out>` = a sheet of them), `kit.stage` in turntower.js (a layer that stays in the view, so an actor goes where it is told to).
- **Round five: his own timeline** (2026-12-24, on round four: microbes and dinosaurs "less copy-paste", "it looks all the same when we climb the tower", the dragon and the mammoth "too
  draw-ish ... too cartoonish", "2028 there starts to be more robots ... build for us ... cure us ... skyscrapers ... then going into space ... 2100 teleportation ... space-time itself ... in the end
  we invent a time machine, and in some way it all reverts back to the start"). The play is the same tick for tick (`tools/playsame.js`), the drawing is not.
  - *First life:* **`tools/germs.js`**: six kinds of microbe, outline, colours, size, insides and wandering from a seed; no two alike. Two divide in their own time, one is swallowed; vents, mounds, fans, tubes and
    ribbons at uneven steps; shells, a school of fish.
  - *Dinosaurs:* what is ON the rock is another thing every few beats (`turnskins.js` marks): a spiral shell, tracks, a whole skeleton half a turn long, a nest, a fall of water, a hunter's skull, fire in the cracks.
    Live ones are shapes in the haze. New for any turning wall: `M.poly`, `M.bar`, `M.limb` (any shape cut over the slices), `M.yAt`. The second tower the same way: a hall with dancers, a clock, stone wings, bare steel with
    the men who build it at lunch.
  - *No cartoon faces:* the mammoths are people with torches crossing the ice, the dragon is a siege (burning arrows, stones that hit, roofs that burn); ape, whale, arms, fish and hunter are dark shapes.
    **Rule: an animal is a shape against the light, never a face.**
  - *After 2000* (**`tools/turnfuture.js`**): 2028 a robot, then a crew that builds towers floor by floor; 2045 gardens, a heartbeat over the sky, and at the size gate he goes INTO a body where small machines clean sick
    cells, one a beat; 2065 the rocket and the station; 2100 teleportation: each jump of the spider opens a ring on both floors, three times the whole world is another; 2150 a galaxy, a black hole, rings round it;
    at beat 389 the clock turns backwards and rocket, tower, engine, ship, pyramid, ice and dinosaur go past the wrong way, until the count is 3500 million again and he lands by the first cell, his name on it.
  - *In GD* (2026-12-24, commit d74d8e0f, PC): cleared twice, first try each time, 60 fps in all 15 stretches (1% low 55-58), loads in 0.9 s, 57 pictures looked at: nothing missing, white or over the player;
    game vs sim 1.6 units at most. Fixed after it, drawing only (not shot again): two labels of the counter over each other while they swap; the folds before and after the body did not reach the middle. Left:
    GD's percentage touches the counter's corner while the picture is turned round. Not installed, not uploaded; his verdict is open.
  - Looked wrong and changed: sick cells with spikes read as saws; white towers glared round the player; round smoke puffs read as orbs. 170k objects (143k before).
- **Not done:** no random floors (three rooms per floor would triple the objects), no lives.

- **Round six: notes from his live stream** (2026-12-27, playing it in GD). Where it stands: in the viewer, sim clears, **not yet played in real GD by us**; about 224,000 objects
  (181,000 before), so watch the frame rate on the first run. What changed, and why:
  - Play: both ways of all three splits are as hard as each other and flyable (`BP.ways` prints []), the ship's exit is easier, ledges of one height with a small hole between them are
    one (`tidy`), no post right behind a landing deck (`SOLID.thorns.deck`), three slow steps up under the rewind; it ends at beat 416 instead of 400.
  - A flight that ends on a ledge: the gate stands on the ledge, a pier with spikes closes the way below (`P.piers`), and no ceiling begins over the gate ("I hit it like 4 times"; test).
  - The view: at a split it stands in the middle between both ways and is further out (`FORK`, `ZOOMS` 0.66). GD's camera cannot know which way he takes, so he flies up to 80% off the middle there.
  - No jump marks ("it makes your brain dead"); arrows after a turn, at a split and along a dash stay. A dash orb looks like GD's own: green ring, white arrow, streaks.
  - `tools/turnspikes.js`: spikes as things of their time. `tools/turntrim.js`: what sits on rails, walls and ledge ends, per time. Both work for any level.
  - Scenes: camps by the fire and in the ice with everybody on the hill's own line (`CAST.folk`), the pyramid with its outer ramp, a new sphinx, a ship with crew and guns, one building
    from 1930 to 1979 (`era` in turnskins.js), nanotech that sets a tree and a house cell by cell and then eats them, starships without flames (`CAST.starship`), planets, a city and fleets that teleport.
  - Animals as they came (`CAST.beast`, 15 kinds; `CAST.upright` = from all fours to a man with a spear): shapes, no faces.
  - Years: slow from 2027, towers in 2030, everything up to space by 2040; the rewind takes 22 beats.
  - Open: "when it's reversed, it looks weird, by the way, in the viewer" = the wave part between the two mirror portals drawn in the workbench viewer. He said later; not looked at.
- **Round seven: the second half of his stream** (2026-12-27). Where it stands: PR 972 was played twice in real GD on the PC the same day and cleared both
  times, median 60 fps, 1% low 56. What its pictures showed is fixed below (sim and viewer checked, not re-shot in GD); 221,075 objects in the file. Same presses as round six.
  - "Things happen on the tower": `ride` (tools/rig.js) puts a drawn actor on the wall, so it goes round with it and is hidden behind it: dinosaurs, lizards and a waterfall on the
    rock, a crane, lifts, window cleaners and planes on the skyscraper. An actor crossing the screen in front of a turning tower looks loose.
  - From the GD pictures: an animal on the wall is only there while all of it is on the wall (`ride` measures its width, `reach`; the T. rex had stood half off the edge), and the year's
    plate is away for the ~0.8 s GD takes to turn the picture over at a mirror portal and for the last 4 beats, where it slid to the side (tools/turntime.js). Known and left: cloud
    slices for a moment in GD's own turn, small steps in ledges at the tower's curved edges (they are made of 30-unit slices).
  - A split's two ways have the same height (`forkMs`, `forkPad` in lib/beatplan.js `edges`; test: within 5%).
  - Spikes are hard-edged: dark outline, lit face, dark face. The wave's slide begins and ends inside the wall it belongs to.
  - Cost: a right-angled triangle is one GD piece and a rectangle one square (`rights`, `square` in tools/brush.js); the builder runs objopt before it writes. **Count objects from the
    file** (`readGdlvl`): the builder's own number leaves out the play and had said 8,000 too few.
- **Round eight: SINGULARITY RACE** (2026-12-27, notes from the laptop, `Singularity Race` is its name in GD; file names and the key 123 stay). **PUBLISHED by Evgeni 2026-12-27 19:44 UTC,
  online ID 154695147** (the version of commit f26f6e94, installed on the laptop from GD closed; he had just played it there). The probe mod played it on the PC the same evening:
  cleared on the first attempt, median 60 fps, no lag; flips, year sign and turns look right, GD's cave background is gone. Fixed on main after it, drawing only and not in the published
  version: the whale at 66 s hung whole in the air, it stays in the water with its tail now. Left: clouds have stepped edges for 0.2 s in the mirror turns; 211,615 objects, 232 presses. **Install with GD closed** (`node tools/install.js levels/gdlm_123_turning_tower.gdlvl` after a pull) or queued: the mod's
  running install only takes `GDLM ...` names. It comes in beside the old "GDLM 123 turning tower".
  - The play changed in three places only: a gravity gate and one back in each long flight (ship 85.5-93.5, ufo 162.5-170.5, ship 340-348, in beats), a loft to rest UNDER in two of them.
    `P.fly` `lands` works upside down; none in the wave ("a bit too hard").
  - The year sign was cut on a 16:10 laptop at both sides (GD keeps the height, shows 512 units across, not 569): `NARROW_HW`, `hudcheck.js` NARROW.
  - The year runs until he is over the line, a clock turns backwards round the last cell, the rewind goes 1.3 times as fast. All that rides with him is held to the camera for the last
    6 beats (`ride` in tools/turntower.js), because GD's camera stops before he does.
  - After 2030: a tower of seven big floors, few machines, one that goes wrong, five cells, two worlds of 3 s instead of four of 1.6, a curtain of light between them. `CAST.starship`
    kind 4: a ray with wings that open and a ring that carries it, instead of the rocket.
  - Pads drawn like the spikes. Behind the two mirror turns every row of sky is one square 80 pictures wide (`WHOLE` in tools/widesplit.js), so GD's own cave never shows.
- **Round nine: played on the phone** (2026-12-27 evening; PUBLISHED as an update of 154695147 the same night, commit d7218a29). Play changed at the ufo only (beats 160-184, 64-73.6 s), cleared
  twice in real GD on the PC the same evening. Evgeni played the update on the phone, 21:55 UTC: "seems fixed ... I didn't find any of the old issues".
  - "the entrances into the UFO are pretty annoying ... even if you jump there a bit awkwardly, you still can save yourself": a deck runs on under the gate, the walls stand 260 units off
    until beat 166.4, the gravity turns at 165.5 (was 162.5) and back at 173, and the first bar upside down stays level, so no hop has to be exact. **`tools/gatehand.js`** counts how often
    a clumsy hand dies on the way into each flying part: every gate 0%.
  - "flashing forward ... seeing the future" while the tower spins: slices of the drum still to come stood in their built place until their turn; they are off from the start now (tools/drum.js).
  - "the next thing appears a bit too early, like the ship and the water": an era's scene comes in 0.6 beats before its gate, not earlier, and fades.
  - "we don't see the full screen": a 20:9 phone shows 711 units across (16:9: 569). The dark storm sheets and the sky rows ended inside that; they are 1170 wide now (`HX`).
    **`tools/phoneview.js`** (GONE / POPS / SHORT) and `wbshots.js --phone` look at that width.
  - After those GD plays (same play, drawing only): sand streaks, castle and its banners, the palm islands and the dim "3 2 1" wait for their own gate or beat; things that came or went
    in one frame at a phone's sides fade over 0.25-0.3 s (stages, rigs, riders on the towers). phoneview 38 -> 15 findings. Accepted: flickering fire (32 s), the swap at the jump
    out of the body (133 s), teleporting planets and ships (146-154 s), the fast rewind (157-160 s), the countdown digit (106 s, not a sheet). Played in real GD after it (d7218a29):
    cleared first try, nothing early at 38, 51 and 105 s. Open, for a later version: the old scene stays as a faint ghost just after two gates (castle to 64.8 s, palms at 74.2 s).
    A phone's side strips cannot be shown by GD on the PC (GEODE.md "Test plays on the home PC").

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
- GD run 3 (knowledge/labs/gdlm125_runs3.txt), with those changes: cleared, 60 fps, 34 pictures: no teleports, landings in view, no furniture in the
  holes. Two flaws seen and fixed after it (not re-shot in GD): the start cover was never written (`cover()` returns a list, art.js read `.triggers`),
  so the first 0.1 s showed the hidden teleport's jump and trail; wall stripes ran past the ceiling and stood up as stubs in the holes.
- **The way up you can read** (Evgeni 2026-12-23, 20:39: the change between floors "looks a bit awkward. It's not clear if the icon jumps or not ... some
  kind of teleportation. I cannot sight read it"). Every change now goes the same readable way: he runs to the wall on the ground, over one spike, turns there
  (a turn sign on the wall says so), and climbs in the open on things that already hang there: two steps and a ledge, a spring, orbs, or through a door
  (`WAYS` in plan.js, never the same twice in a row). First climb press 2 beats (0.76 s) after the turn, on the next floor by 5 beats. What makes it readable:
  - the camera shows the steps and the landing before the turn, and the marks for the way back light only as he turns (before, they pointed against him);
  - a gate he has used fades (`gateAt(..., once)`), so it never stands in front of the first step;
  - the first hanging step is solid only on the way back (`lowStep` in fold.js), so a jump or a hold at the exit gate cannot die on it;
  - the spike he hopped slides away before he comes back over it (`hopOf`).
  Check: `tools/awkward.js --only lost` 16 -> 0. A button held through a change never carries anybody up a floor.
- GD run 4 (knowledge/labs/gdlm125_runs4.txt), with the new way up: three houses cleared at the first attempt, 60 fps, GD and the sim within 0.0003 in x. Its
  80 pictures showed drawing flaws only GD has, fixed after it: GD's own orb sat UNDER our plate and read as a plain disc (now plate, ring and core on B2 and
  the orb on layer 3 over them; `tools/playtop.js`), used gates stood in front of ledges and saws (now B2 240, behind both), a ledge made of two pieces tore
  when it dipped, loose lava stubs beside the shaft's wall, a flash at the hidden teleports (key 116).
- GD run 5 (knowledge/labs/gdlm125_runs5.txt), after those fixes: house A cleared at the first attempt, 60 fps, 48 pictures looked at. Left as they are: a
  climb's first yellow orb looks a little different until the turn (GD's own orb is off until then), a dull ring end behind the spring step at 74-76 s.
- Nothing invisible kills (`tools/airhaz.js`, 2026-12-24): 0 on the version in the viewer and on three houses that between them have every room of every floor.
- Known: GD's progress bar goes up and down, as he runs back and forth. tools/sceneview.js (and with it ~40 picture checks) reads levels with
  reverse turns right since this level.

## C. House of Cards (GDLM 136, `tools/cardtower.js`, `tools/cards/*.js`): the random tower redone, BUILT 2026-12-27

**TURNED DOWN by Evgeni, 2026-12-29:** "didn't like at all". The play is "way too bland", the theme "is not applied at all" ("just 5 cards and then 5 sections"),
and "it doesn't feel like a tower ... we continue and we don't climb up". Nothing more is built on it. What he wants instead, and five ideas: section D.

Evgeni (2026-12-27): redo the tower whose rooms swap, with a theme that joins lives, respawns and towers; of three concepts (RANDOM_LAYOUTS.md) he
picked this one, with "the difficulty ... balanced somehow", "average or some other calculation", and "the theming is also maybe a different gameplay".

- **The idea:** five playing cards are dealt at the start and turned over floor by floor. SUIT = how you move and how it looks: hearts jump (cube, robot),
  clubs roll and flip (ball, spider), diamonds fly (ship, UFO), spades cut (swing, wave). NUMBER = how hard that card is, measured. The house stands on
  leaning cards and burns: fire along every floor and ceiling. 5 floors of 13.5 s + a roof that plays itself, 75 s, "Walking In Style" (NG 753562, CC BY).
- **Balance (`tools/cards/deal.js`):** a hand counts as the average of its five floors. Dealt are only hands within 6% of the middle one, no suit twice in a
  row, three suits or more, no floor over 40% of its tower; of those 32, picked so every card comes up equally often. Any five cards would differ 2.5
  times in difficulty, the 32 differ 1.1 times. The hand and its points stand on the roof at the end.
- **How hard a card is (`costs` in tools/cardtower.js):** the geometric mean of difficulty v2 and of how often a hand 42 ms off misses a click. v2 alone
  made every club 3 to 8 times any other card, and a wave of 117 ms clicks the easiest of all; the second measure evens that out.
- **Lives:** two hearts, one more for each floor reached. A fall costs one and puts him back at the door of the same floor, in the same tower. A fall on the
  first floor costs nothing. No hearts left = a new deal.
- **How a random tower is dealt here (`tools/cards/level.js`):** ONE persistent item holds the hand's number (not one per floor), so only allowed hands can
  come; 1912 chain -> pickup -> count -> five toggles. The way back is a "balcony", a card laid out before the floor's door only for who comes back.
- **What a forward teleport fires:** every trigger he jumps over. Each floor's drawing, camera and zoom triggers ride in a group (`SPAN(k)` in
  tools/cards/art.js) that the way back switches off first; the balcony has its own camera. Use this in any level with come-backs and a static camera.
- **Rebuild:** `node tools/cardtower.js --check` (~12 s, every hand and six evenings of falls). The play is kept in `specs/136_cards_plan.json.gz`;
  `node tools/cards/plan.js --fresh` plans it anew (four suits side by side), `--suit 1` one suit, no argument = join.
- **Lessons:** a wave asked at tier 0.1 is never found (its clicks cannot be that wide), 0.4 takes seconds; the way up on two yellow orbs killed half of the
  imperfect players, stairs do not; `tools/awkward.js` on a level with no camera triggers reports landings out of view that are not. A robot jump
  that only just gets there is held longer when the plan is put together (`longer` in tools/cards/plan.js).
- **The viewer** draws what GD's UI trigger (3613) pins to the screen since this level (lib/scene.js `drawPinned`), and shows or hides what a count (1811)
  switches (lib/vfx.js), so the hearts can be judged there.
- **Open:** hearts on a real 16:10 screen, GD's own roll of a fresh start; the court figures on the wall are the same four kinds in every suit.
- Test `node tests/cardtower.js`. **Played in real GD** 2026-12-28 (knowledge/labs/gdlm136_runs.md): five hands with all twenty
  cards and a come-back on floor 3, all cleared, median 60 fps, game and sim together to the end. Its six drawing flaws are fixed since (the +1 LIFE sign over a saw
  is now a heart that leaves the door card, over before the room begins); same presses, not shot in GD again. Not installed, not uploaded.

## D. The next tower: five ideas, nothing built (2026-12-29)

**What he asks of any tower** (voice, 2026-12-29): real climbing; play that is interesting and varied; a theme that means something and changes the play. Free to use many
floors that get harder slowly, or fewer and longer themed floors. Lives "do add a bit", not a must. His own direction: "the same paths, you need to go different ways
according to your card or to whatever you have ... your card decides how you should play. Everything else kills you. Like in that prison level".

Pitched as one private page, `link:towerideas` (source `/mnt/project-files/tower-ideas/`); his pick is open. Do not pitch these again as new:

| idea | what he holds | how it climbs | floors, length | start | hard part |
|---|---|---|---|---|---|
| **The Big Heist** (recommended) | a disguise: cook (rooms, food lift), window cleaner (outside), electrician (ceilings, shafts), guest (front way) | hotel, garage to roof; parachute down past it at the end | 5 long, ~2:00 | order of disguises rolled; caught = that disguise is gone, the same floor again another way | 20 ways that share rooms; a come-back on a floor that runs left (channel of the respawn teleport, never tried in GD) |
| **Rock Paper Scissors** (second) | a hand: rock = ball, paper = ship / wave, scissors = robot / spider; take the door you beat | ladder of fighters who throw on the beat | 9 short, faster and faster, ~1:45 | throws rolled | time to read (prison tower: ~1.2 s), each fighter needs his own floor |
| **Seven Stones** | seven stones, one falls off per level: heavy breaks floors, light needs the high way, none = flying; gold always kills | mountain, out of the dark to the sky (Dante) | 7, ~2:10 | always the same, no lives | the mood; "gold kills" clear at once |
| **Get Well Soon** | a blood type: only its veins let him in | inside a person, foot to brain; heart valves on the beat, lungs breathe him up and down | 6, ~2:00 | type rolled | not the microbes of Singularity Race again |
| **Promotion** | a badge that changes on the way: old doors shut, deadly ones open | office, mail room to boss | 11 short, ~1:50 | same or rolled | stands on its jokes; near Clean Slate |

Lengths are plans, not measured. First step for any pick: ONE floor of ~20 s with every way through it playable, then the tower.

## Checks (both)

The planned route clears, no press can be left out, every mode change gives half a second with the button up or held, tightest player window
A 200 ms+ on the ground (ship 80 ms with the other presses fixed), B 146 ms. The first jump comes 0.6 s after the picture is up (the first
second is covered: GD parks the camera on a first attempt).
`node tests/towers.js`. State of the real game: "GD runs" below.

- `node tools/dollhouse.js --map 0,20` prints the folded tower as text (rows 0-20): solids, saws, turns `T`, his path `*`.
- **A trap found here:** with the start covered, a first jump before 1.4 s is blind. `tools/startfade.js` only asks for the cover, not for the jump.

## GD runs

**123 in full, third round, 2026-12-23** (`knowledge/labs/gdlm123_full_runs.txt`): 3 of 3 cleared, 60 fps in all twelve stretches (1% low 57-58). What its
pictures still showed, changed after it (drawing only, the play is the same):
- **A mirror turn shows GD's own background at both sides** while the picture is squeezed (0.3 s), so its colour channel (1000) has to follow the
  sky: here the middle of the sky mixed with a dark plum. The viewer paints it too since then (`lib/scene.js`); before, it left the last frame there.
- **The moon at the end showed a notch and a loose dark triangle** at its top right in GD, not in the viewer. Drawing its cream twice did not help, nor did
  its own layer (B4) with a second, turned rim (fourth run: castles showed through the notch, so a real hole). Leaving out two pieces gives the same
  picture: they belong to different rims but were built 3 units apart (x 49, y 491). Why GD drops pieces built round one spot is not known. **So a big
  round thing needs pieces of several lengths over the same bit of rim, their middles well apart**; the moon has that since the fifth build, seen whole in GD (cleared first try, 60 fps).
- **First mirror turn:** the sides are calm since the plum mix, but darker than the scene, so the edge stays plain for 0.3 s; the second blends in.
- Decals on a turning wall go out just before the wall's edge, ledges and rails a little after it (`drum.js` `SEE` 1.22, was 1.4: past that the
  slices stand like stairs).
**GD kills a player left of about x -30** (GDLM 125 bare, 2026-12-23, one death: alive at x -29.16, dead at -30.46, no object; the sim has no such limit): keep every room's path right of x 0. `knowledge/labs/gdlm125_runs.txt`.

**Run 1, 2026-12-23** (PC, probe mod, planned routes; `knowledge/labs/gdlm123_runs.txt`, `gdlm124_runs.txt`): both cleared 3 of 3 on the first attempt, 60 fps (1% low 57-58), loaded in 0.17 / 0.15 s. The sim and GD agree apart from single ticks at spider teleports. Turning wall, folds, turns and sliding rooms all work in GD. What the pictures showed, fixed after it:
- 123's last 0.6 s: the tower slid away while the view stood still. Not GD's camera: 28 hidden blocks of the last platform reached 256 units past the planned end, so GD went on after the camera and the turning had stopped. Now they move out at the start (`tuckEnd`), and view, tower and sky stop together 60 units before the end while he runs on along the balcony.
- 124's end was cramped and cut the sign (see run 2).
- 124's view came late at the turns (he was 7-11 units from the screen's edge); now about 70 inside it.
- 124's length label read Tiny (its x is 7 s wide for 25 s of play): `tools/install.js` takes the last planned press into account.
- The first 0.7 s is black in both on purpose (`tools/startfade.js`); the first press comes after 1.6 s.

**123 in full, 2026-12-23** (commit 749f3175; `knowledge/labs/gdlm123_full_runs.txt`): cleared first try, 38,664 ticks, 60 fps in every stretch (1% low
57-58). x never parts by more than 0.05 units, y first by 1.5 at 153.65 s.

**Run 2, 2026-12-23** (after those fixes): both cleared first try again, 60 fps. 123: view, tower and sky stop together, no black strip; the wall stopped 8 units later than its slices (the locks ran 6 units long). 124: he stays 71-76 units inside the screen at every turn. Asking for zoom 0.185 to show the whole house failed: **GD never zooms out past 0.4** (knowledge/camera_gd.md), so a house taller than 27 blocks can't be shown whole. Fixed after it, checked in the viewer only: the lock length, a loose painted brick under the roof, double window bars, and 124's end now frames sign, roof, attic and bedroom at zoom 0.42 and holds still about 0.8 s. The viewer now clamps zoom at 0.4 too.

For the full doll house: to show the whole house at the end, build a small drawn copy of it (the house standing on a shelf), not a wider zoom.
