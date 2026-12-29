# PRISON.md -- the prison escape level: follow the other prisoner

**Replaced 2026-12-29 by GDLM 137, built new from the same idea: BREAKOUT.md.** What follows is the old level (GDLM 119).

Evgeni 2026-12-13 (voice): "a randomized level ... there is a character in front of me ... he says follow me, we will escape
prison ... the path is completely randomized"; "everything looks like one big spikes but the prisoner jumps through them and
either they just vanish somehow or remain without hitboxes ... we have to follow him and it's randomized. If we just randomly
jump, it doesn't work." Sections small: "four jumps here, then some other section with maybe five jumps, then maybe five
windows you fly ... not way too many stuff". His own "RandomStep" (ID 129580149, a joke level) was the spark, not a model.

## STATE 2026-12-20 late: round 16 BUILT (thread "Add gameplay to the prison code tower")

The tower's lanes got real play (tools/prisonv4.js CODE.LN, `laneItems` / `laneSolids` / `laneDeco`, planCode `laneBeats`):
- Each lane after the split is 960-1050 units (round 15: ~500); a floor takes ~5.4 s (was ~3.3 s). Doors of both lanes still
  sit at one x per floor (the next floor's state has to be one tick for every combo: evFor concatenates absolute ticks).
- Lane items, a different sequence in each of the 8 lanes (no mirrors): `f` live fence, `p` platform (w, h rows), `o` a
  3-col pillar behind its yellow orb (jump + orb press, too tall to jump alone), `r` reverse (blue orb flips you onto the
  lane's roof over a live bars floor, a roof fence to hop "down" over, gravity portals flip you back). Max 2 of a concept a lane.
- planCode beats are generic now: a single tap / robot hold, or a PAIR (jump, then the orb's own press), judged on the floor
  or the roof (gs -1); each in the middle of its longest good run; windows printed as "tower floor N: ...". Tightest: the
  two cube orb presses onto h3 pillars, 63 ms; the rest 96-340 ms.
- Orb need: every lane with an orb is planned again with its orbs gone (NO_ORB) and must fail (planCode throws otherwise).
- Digits late: the lane-start signs (groups 4940+2g+k) hang at 7% alpha, flicker, and light ~1.2 s before the split.
- Lessons: a robot can't reach a 4-row pillar's orb in time (use h3); a fence right after a reverse needs ~120 units for the
  fall after the gravity portals (laneBeats clamps windows after `r`); a platform's end needs ~170 units before a fence.
- GD 2026-12-21: f0 CLEARS in real GD on the laptop first try (probe attempt 460, `--events f0.planned.json`, 64 s, 166
  presses); game vs sim x gap 0.00 all run, worst y 0.57 unit (robot, tower floor 2). Random copy rebuilt (109k objects,
  followdrift 0 over 160 rolls) in project files `prison/not_in_viewer`. Open: his verdict, his "install".
- 2026-12-29: merged into main (it had stood on its own branch, PR 819). The fixed copy f0 clears on today's physics; the random copy's saved
  presses are f0's, so in the sim, which rolls other doors, they die at block 122: play the f0 copy to check a route.

## STATE 2026-12-20: round 16 asked (his note 2026-12-20 20:17 UTC, after round 15 cleared in GD)

Round 15 (the 4-floor code tower, f0 in the viewer, random copy in project files `prison/not_in_viewer`) clears in real GD
on the laptop first try (probe attempt 459, `--events f0.planned.json`; game vs sim within x 0.05 / y 0.5; all 4 doors land
as planned). Not installed on his laptop yet.

His words: "I want to have some gameplay in the last sections ... not only just choosing a path, but also some kind of
obstacles and make it longer. Maybe some orbs, maybe you need to use some orbs, some reverse, the paths not symmetrical, and
the numbers not exactly visible immediately. Just a bit more complexity to that part to make the paths slightly longer and
more interesting."

Plan for round 16 (tools/prisonv4.js CODE block, planCode, codeSolids, codeLook):
- Longer floors: each floor's lane after the split ~1.5-2x as long (CODE.F / door x), the doors move out; the tower's
  zoom stays 0.5 so both lanes still read early.
- Real play on every lane, presses planned (planCode taps), max ~3 of one concept a floor (DESIGN_RULES 5): yellow / blue
  orbs that must be used (orbneed), a gravity flip (blue orb or portal) so part of a lane runs upside down, spikes / prison
  hazards (live fences, bars) between, a pad.
- Lanes NOT mirror images: forward and down lanes get different obstacle sequences and lengths (each its own plan; both
  must still reach a door at a time that works for the floor above: planCode no longer needs both lanes to meet at the
  same tick, only each lane its own door).
- Digits revealed late: the vault door digits start dark / covered and light up (alpha / colour fade, a lamp) when the
  player is ~1-1.5 s before the split decision, so you read them in time but not from far away; the code shout stays.
- Keep: guards through the door (chaseview), all 16 codes clear and 64 wrong doors die, escape.js 0, followdrift with BOTH
  `--rolls 2100-2109/10 --rolls 2700-2739/10` (one family alone flags false drift), tpcheck, wbshots sheet read, f0 to the
  viewer, then a GD probe run (`probe.js play file:... --events <f0>.planned.json`; solutions.js runs out of memory on the
  laptop) before telling him.

## STATE 2026-12-19 night: round 15, the code tower (thread "Build the prison code tower")

BUILT, as the round 14 plan below asked:
- The 4 code gates are gone; after the roommate's shout the hall leads into a TOWER of 4 floors (cube, robot, cube, robot), each
  300 units higher. Every floor splits at a 4-block hole: jump it and stay on the upper lane (forward), or drop through it to the
  lower lane (down). Each lane ends at a vault door with its digit; the door that is not in the code stays shut and kills. The
  digit is lit big in each lane right past the split, the view is zoomed out to 0.5 from the drop into the tower (TZOOM), so the
  digit and the way read early. A door's opening glows as it opens.
- Both lanes of a floor end in a 2902 door that teleports up to the next floor's arrival (a vault door there flashes as we come
  out); the last floor's doors lead out to the street (EXIT), the car ending as before. Floor labels FLOOR 1-4 in stencil.
- Guards and the roommate follow through the same door: prisonkit `follow` finds the doors in each chaser's path (a jump over 60
  units between ticks), hides the chaser 2 ticks before our teleport and fades it in (0.15 s) when it reaches the door itself, so
  it comes out of the arrival door behind us. The roommate's dotted trail skips the door jumps.
- Font: tools/glyphs.js letters have round joints (a still 1764 disc at every vertex, the bars cut to the exact length) and an
  optional `outline` rim; the shout's 4 digits are glyphs now (style block, red with a dark rim, one roll group per digit), not
  GD's 914 text.
- Planner `planCode`: per lane a tap list searched over its window (cube: taps, robot: holds 3-40 ticks), both lanes must land on
  the next floor at the same tick and height. Windows 138-254 ms. `C.*` in the CODE block holds the geometry (FH, U, F, hole, gx,
  fence, DIG, HIS, TP, ESC, street0).
- Checks: all 16 codes clear with their presses, all 64 wrong-door runs die at that door, tpcheck ok, escape.js no escape,
  followdrift 0, chaseview: nothing in the tower (the rest unchanged from round 14). GD.run's step cap grows by a level length per
  2902; worldFor now caps it at one (a wrong-door run that lived took minutes): the code check went from 25+ min to ~12.
- tools/chaseview.js: a POP within reach of a 2064 landing is a door (not flagged), events within 2.5 frames before a camera cut
  and JUMPs during a camera pan (a held camera swinging away) are skipped.

Open: the random copy is not rebuilt yet (needs ~80 min); GD play-test of f0 asked by Remote Control on the laptop; the tower's
outside is the plain concrete mass (no bricks or windows outside the floors).

## STATE 2026-12-19: round 14 (thread "Build prison escape round 13", his voice notes 19:05 and 19:09)

DONE (this round): the woken sleepers ("guards on the edges of the screen ... just transfer magically into the pack, they don't move
slowly"). Measured with the new `tools/chaseview.js` (chasers in GD's view at the level's zoom: POP / GONE / JUMP) and a timeline
of each chaser's distance to the view's left edge: they fell back at up to 0.5 s a second and stopped ON the edge (1.05 s = ~295
units behind, the edge at zoom 0.7 is 293), half shown, then switched off. Now they drop back at the hall guards' pace (0.25 s a
second) to 1.5 s (~470 units) and switch off well off screen. f0 rebuilt, in the viewer; followdrift 0. The random copy is NOT
rebuilt for this (the code tower below replaces its end anyway).

NEXT (his decision 19:09, the code section redesigned; build it in a fresh thread, this one is over a day old):
- KEEP the roommate's code shout, but the text must read better and fit the theme: a higher-resolution themed font (tools/glyphs.js
  is still "pretty rough to read ... not theme like"; "everything need to be themed").
- REPLACE the last stretch (the 4 code gates in the low hall) with a TOWER of 4 floors, each one higher than the last.
- On each floor the gameplay SPLITS in two (any mode: cube, robot, ...): forward or down (his words "whether to jump forward or jump
  downward"). The camera a bit zoomed out so you see from afar where the floor's digit is and which way leads there; the choice
  is made EARLY, and both ways are real gameplay with some hazards and spikes. The wrong way dies (as the code doors do now).
- Between floors a teleport up (a door), like the tower levels (towergen `--side rooms`, tools/doorfx.js, doorcam.js, arrival.js).
- The guards follow the same way: they do not teleport or run through the screen, they go through the same door and come up after
  us (prisonkit follow on the floor's route, toggled at the door with a door animation; check with tools/chaseview.js: 0 GONE, no
  POP away from a door).
- The digits are still rolled per attempt (the 1912 roll per floor that the code gates use now); f0 = code 3762.

## STATE 2026-12-18 late: round 13 (thread "Build prison escape round 13", his voice notes after round 12)

His notes: the blue orbs at the start are hard to see; "add a trail to the ... roommate. So in a way we will see at some level
where it also goes"; the start zoom "a bit too high ... make the rooms slightly more visible"; besides "LET'S ESCAPE PRISON" also
"FOLLOW ME"; "the pad where the six is not really visible"; ship gates "slightly prettier instead of just red columns". He took
back "leave the code text longer" (kept as is).

Built (`tools/prisonv4.js`, `tools/prisonkit.js`):
- **Play marks**: prisonkit `playMark(x, y, "blue" | "yellow" | "pad")`: two soft 1764 glows behind each orb we must take
  (channels 137 / 138); for a pad a wide flat glow on T1 resting on the floor (up chevrons tried first sat over the gate's number tile in GD and muddled with it). The opening's blue
  orbs, gate 1's blue orb, gate 2's yellow orb and gate 3's pad have them.
- **The pad was under the floor block in GD** (playtop.js: COVERED id 35 under id 1): pads sit at YL + 2 with a 4-unit box, so
  half the sprite is inside the floor and the block draws over it. prisonv4 now runs `playtop.fix` before writing (7 lifts: the
  pad, gravity / mode portals and an orb under deco). Key 24 values: B1 3, T1 5 (a mark on 1 is B2, behind the blocks).
  The workbench viewer draws pads 11 units under their centre (lib/scene.js `ellipse(0, -11, ...)`), so there it still looks
  sunk into the floor: a viewer quirk, not the level.
- **FOLLOW ME!** (GR.sign2 2087): "LET'S ESCAPE PRISON!" fades out 0.35 U after the go, "FOLLOW ME!" fades in then and out at
  2.2 U.
- **Start zoom** 0.6 (ZOOM0) eased to 0.7 over 1.2 s just before the cell gate. GD keeps the view's bottom when zooming, so the
  rooms under the corridor gain the most.
- **Roommate trail**: a dot every 0.1 s on his own path (orange, channel 139, opaque 1764 at 0.85 / 1.1, layer 4), each dot in
  a ring of 40 groups from GR.trail 4700: it fades in as he passes and out 3 s later, so a short dotted line shows where he went
  (base route, and each rolled part only in its own room groups). The round 6 GD particle trail is kept under it.
- **Ship gates** (prisonkit `liveGate`): hazard chevrons in yellow / stripe along the plate, rivets, and an emitter housing at
  each end (shadow, iron box, rim, red lamp, spark glow). Hitboxes unchanged.

GD run 12-19 07:40 (PC, probe, f0): CLEARS first try (12391 ticks, x 15869); rooms below visible at the start, both texts readable, the trail clearly visible in the corridor and the ship, ship gates read well, the yellow orb glow big and bright.

His note 12-19 09:19: the trail "a bit too much ... just few dots behind him. More like our own trail": dots now 0.6 / 0.75, opacity 0.8, fade out 0.35 s after they appear over 0.5 s (a few dots behind him). The workbench viewer does not fade these per-group dots, so there the whole line still shows; GD fades them.

Still open (his older notes): paths can feel alike between attempts; the roommate's fall + code scene is hard to read.

## STATE 2026-12-18: round 12 (thread "Build prison escape round 11", his notes after playing round 11 on the laptop)

His notes (16:21-16:25 UTC, voice): a song (Chaoz Impact, NG 152047, now in the laptop's GD folder); "some of the policemen in
the end are flying on air"; "in the beginning, we are way too much up on the screen ... I can't find myself in the first
second"; "the chat with the code is blocking too much. The jump there"; "the prison rooms are a bit too much alike"; "it seems
to take always the same path ... No, it seems to change a bit"; the roommate's fall + chat "hard to understand", "the code is
still a bit too far apart ... the gameplay seems like stuck".

Built (`tools/prisonv4.js`, `tools/prisonkit.js`):
- **Start**: GD's spawn group (header kA36 = `GR.spawnG` 2089, a 3801 marker at the cell's height) instead of a teleport from
  the ground; the cell and its wall run 3 blocks further left, so the view at the first frame is the corridor with us in it.
  The start camera offsets and the black start cover are gone. startcheck still says "TELEPORT 101 units" (the x hop into the
  cell at tick 1: kept, it is only sideways).
- **Cells differ**: prisonkit `cellRoom(..., {v: 0..5})`: a see-through wall tint per cell (channels 131-136, colour with
  opacity: key 35 does nothing on a 211), its own item (poster, tally marks, shelf, small window, rug + chair, sink), bunk and
  toilet swapped on some, the bulb off / dim on some.
- **Code bubble** 0.7 x and lower in the hall, off the roof jump. **Code gates** 660 / 600 / 780 apart (were 750 / 600 / 870;
  gate 4 needs its 645 of platform run-up, closer fails "no low door presses").
- **Floating cops** (bug): prisonkit `follow()` built each figure ON the route and then moved it by its flight spread's deltas
  (`dy`), so every member that joined mid-flight ended `dy` under or over the street (35-65 units) for the rest of the level.
  The figure is now built where its first move starts, and the spread eases to 0 at every inner window edge. Check:
  **`tools/followdrift.js <level>`** (where each chaser ends once all its y moves ran; old f0: 4 drift, new: 0). On the random copy `--rolls 2100-2109/10 --rolls 2700-2739/10` sums every roll combination: it found 3 cops sinking up to 200 units in some maze rolls (in round 11's copy too), because a guard that joins inside a rolled part (the ship) was built on the first roll's height only; follow now starts each roll at its own height and snaps each part onto the next. After: 0 drift in all 40 combinations.
- Open: the paths really do change per attempt (maze, ship ways, code); a rolled run can look like the last one. The
  roommate's fall + shout is only smaller / lower, not re-staged.

## STATE 2026-12-17 late: round 11 BUILT (thread "Build prison escape round 11")
What changed, note by note (his notes below):
1. Red floor: a bug. The filter that keeps the live wire off our cell's floor compared GD props (strings, `'72'`) with numbers, so
   the wire and sparks stayed. Now `+q.props[21]` (prisonv4 `noWire`). Lesson in knowledge/checklist.md.
2. Opening: the corridor runs under our whole cell (from x 0), a row of cells under the corridor floor with a hopping prisoner
   each, and the view starts 110 units lower (camera offset 1916 at x 1; 150 put us at the view's top edge) and eases back over 1.2 s before the gate.
3. UFO maze: the floor is a plain floor (no hidden spikes), sleepers lie on the entry side of their door, and the steps between
   door rows are at most 255 units (MAXDY, was 330).
4. Ship: 150 columns (was 264), band 13 rows (was 11). Section A (normal gravity): 3 sliding-door gates (gateTunnel `at`).
   Section B (after his gravity-up portal, upside down): 3 SHUTTER stations, every window open as you come; as the roommate
   passes, the two windows that are not his roll live shutters down (prisonkit `shutter`, a scale about the bar above, all pieces
   unrotated). His way is the open one. Groups: shutter = GR.sdoor + n, pivot GR.shutC 4600 + n.
5. Pack: follow() `dy` = a height offset while flying; members 2 -> 4 -> 7 (opening / maze / ship x2), spread by height and 0.6-0.8 s
   time gaps, plus the 3 control-room guards.
6. Code gates 750 / 600 / 870 apart (were 870 / 900 / 870; gate 4 keeps its 495-long platform before it), 570 from the drop to gate 1, the way out 450 after gate 4.
7. Song: Chaoz Impact (ParagonX9, NG 152047, CC BY-SA), his pick on the card.
Bugs found by the self-check: the fixed copy's door check ran every OTHER variant with the fixed room still on (worldFor
kept the fixed build's own `toggle(ROLL_X, room)`), so with shutters (which close doors) variant 1 died in a window variant 0
had closed. worldFor now drops it. The pack's height spread lifted guards off the yard floor by the car (the car ride flies):
follow() `dyEnd` (route time after which there is no spread), set to the code room's start.
Build: `--fixed 0 --nv 2` ~7 min now (the ship is 150 columns; was ~41 min); the random copy `--nv 10` 79 min (78.7k objects, 12-18).

### His round 11 notes (21:22-21:25 UTC, voice, after playing round 10 on the laptop)
Done in this round so far: the gang (guards + roommate) rode our route 0.03-0.1 s apart and piled into one tilted blob (seen in
the viewer frames): each chaser now has its own slot 0.16 s apart (prisonv4 `guard(...)`, control-room `De`); no props / words in
the maze's door columns (a word sat half behind a door rail). f0 rebuilt with the gang slots (PV4_ONLY=none: no checks, deco only); the door-column change lands in the next build.
His notes, to build next (a fresh thread):
1. The opening floor must not be red: red = hazard later, and we stand on it at the start. Use a plain floor there.
2. Opening scene: show the whole corridor and other cells with prisoners below us at the start, not just our own cell.
3. UFO maze: dropping a level down kills too often (fall into the next corridor's floor, no save even with a jump a bit early).
   More clearance under each drop, a tap before landing must save it; or pack the columns so the falls are shorter.
4. Ship part: corridors a bit too tight (harder than the rest of the level), and 9 gates of one concept in a row is far too
   repetitive. His rule (DESIGN_RULES section 5): at most ~3 of one concept in a section. Make it TWO sections that do
   different things: one this ship gate tunnel, a bit wider, ~3 gates; the other something else that is also random per
   attempt (not gates).
5. The chasing pack: spread out behind us like a pack (not one dot), growing as we go. The slot fix above is a start; spread wider
   (vertically too) and add members part by part.
6. Code gates at the end: pack them closer, too much nothing between them.
7. Song: not Stereo Madness. Offer him a few Creative Commons Newgrounds songs (knowledge/free_songs.md, not used by another level).

## STATE 2026-12-16: round 10 (thread "Fix prison escape flying and hazards", his notes after playing round 9 on the laptop)

His words: "I don't like the flying section. We need to fly way too much up, and I can't see anything. ... go back to some other
tunnels that you don't need to fly that much higher. And let's not block exactly the path ... block something more soft, like
some gates that we pass during the flights as well. Those just blocking the entire path looks really ugly. But we need to follow
the other roommate. Let's make also the cops that are sleeping a bit more outlined so we can see them as a hazard. And let's
remove the text of the roommate ... Just keep the last text of the code and the first one ... replace follow me with let's
escape prison."
- The ship part is a LOW TUNNEL now: `lib/sketchink.js` `gateTunnel()` (reusable: any flying stretch that must be followed):
  11 rows of air, its floor steps a row at most between gates and stays within 3 rows of the entry, a gate every 16 columns
  with 3 windows (one per way, the ways swap windows gate by gate so each weaves), the rolled way's window slides open
  (lowest into the floor, the others up) as the roommate gets there, the others stay live. His two gravity portals stay where
  he drew them; the end corridor is at the entry's height, so the cube room and code gates moved down with it. His tall cave
  (re-sketch, 60 rows, ways climbing 30+ rows) is kept behind `--cave`; the round 9 live-wire tubes along each way only run with
  it. Sleeping guards / still saws lie on the tunnel floor or roof where no way flies within ~3.5 rows.
- Sleeping cops: kit `sleeper` draws a red danger rim (the live wire's red) with a thin light edge under the body (`outline:
  false` = off).
- Words: only "LET'S ESCAPE / PRISON!" (was FOLLOW ME) and the code shout; the inmates' and the roommate's UFO / ship bubbles
  are gone.
- A `--fixed N` copy keeps only its own way's door triggers, so its check prints "!!" for the other ways (they die at the
  first shut window): expected; the random build checks every way.
- Bug found by the code check: with 16 gates x 3 windows the ship doors' groups (GR.sdoor 2570 + n) ran into the code doors'
  (2600+), so a ship door's slide moved code gate 1's upper door and a flip through the shut door lived. GR.sdoor is 4400 now
  with a 100-door guard. `PV4_ONLY=code` runs only the code checks (~9 min) when hunting such a thing.

## STATE 2026-12-15 night: round 9 (thread "Make prison escape work in GD")
What his first GD play (laptop, 20:11 UTC) was: the RANDOM copy from 4aeb8d54 (before round 8), byte-identical to the
installed one; it died at code gate 2 (so the code gates block in GD). Found and fixed, each as a general rule:
- "deco cuts behind me": 2700 plain squares (211) wider than 150 units; GD culls by the centre. tools/widesplit.js, run by
  io.js writeGdlvl on every write; rules.js "wide pieces". Caught before only for the bgart kit.
- "no numbers on the gates" / "text invisible": the 914 digits sat on their plate's layer (GD sorts z only inside a sheet) and
  the old copy's words were GD's small font (round 8 replaced them with glyphs). Digits now a layer over plate, bubble and orbs;
  textcover.js COVERED is the check.
- "I can fly anywhere": tools/escape.js found 18 escapes, all in the ship cave (open air off his ways); the door checks only fly
  the OTHER doors. Now a live-wire TUBE per lane along the lane's flights (+-78), group tube 4100+lane, on by each room
  flying that lane; drawn only in the cave's air. First build: 18 -> 1 (a gap over a gate, closed). Build --fixed 0: 39 min.
Next: rebuild f0, f1, random; escape.js 0; viewer shots; ask him before installing the random copy on the laptop.

## NEXT: round 9 = his FIRST GD play of round 8 (12-15 ~20:13 UTC, laptop, the copy the RGB thread's laptop session installed)

His words: "the text is invisble, the deco starts cutting behind me. the structures lose their deco and so on. and i dont see
the randomization part, i can just fly anywhere i dont follow at all. ALL paths need to be blocked, besides the randomzied one.
each randomization there is a different path across the sections. same in the end, its randomized"; "in the end, I don't see
the numbers on the gates with the code"; a shot: the roommate's ship bubble runs off the view's right edge (moved to his left in
round 8's last build).
What to do first (a fresh thread), each with "why didn't a check catch it":
1. Find which copy is in his GD (fixed _f0 = his drawn path every time, so it never looks random; the random copy has never been
   played). He wants the RANDOM copy in GD, a new path per attempt in EVERY section incl. the end.
2. "Fly anywhere": in GD the maze / ship doors that should block did not. The sim checks each wrong door dies (ship 12 / 12,
   maze per door), so GD differs from the sim: look at a GD probe run (his go) or the door's hitbox objects (hidden 1705 on a
   moving group: does GD move hitboxes of a group the way the sim does? toggled groups?).
3. "Text invisible": glyph bars (211 on layer 9, z 29) or the 914 digits not drawn in GD. Check the channels (tools/channels.js),
   layer / blend (blendlayer, sheetorder), and textcover COVERED: it already flags the gate digits "3" / "8" / "1" under a 211
   or a block on the SAME layer (GD sorts z only inside one sheet) -- that is his "no numbers on the gates". Fix: digits a layer
   above their plate.
4. "Deco cuts behind me, structures lose deco": GD culls / an object-count or group-move issue (59k objects; trigger work),
   or chunkmove-style toggles. levelbudget.js + a GD shot sheet (visualmatch) at his spot.

## STATE 2026-12-15: v4 round 8 (his notes 18:53-18:54 UTC) -- HAND-OFF: the next round goes in a fresh thread

His notes and what was built:
- "The font of the code and the whole text there is the worst I've seen ... we need to do things according to the theme ...
  the letters are cluttered": every word in the level is now drawn lettering, **tools/glyphs.js** (thick GD bars on a 4 x 6
  stroke grid, chamfered round letters; styles clean / stencil / block / thin; `THEMES.prison` = stencil signs, clean speech).
  Bubbles (kit `speech`), the code shout, FOLLOW ME, EXIT, GATE n, CONTROL ROOM, GRAVITY use it. The big code digits stay GD
  text ("the numbers are okay"). Check: tools/textcover.js WORDS warns on sentences left in GD's small font.
- "another guard on the ground that I want to jump on above in the cube from the start" (his mark x ~2143): a sleeping guard
  at x 2145 (`JUMPG`), its hitbox live; the opening plans a third stage, one tap over it (its window in the --check line).
- "in my initial cell another like 2 people ... They don't come with us": two cellmates in his cell, hop as we pass.
- His mark "wierd gate, seems off, the room is very empty too" (x 15461, 49 s): the gravity column after gate 1 was a bare
  stack of 3 portals; now a doorway (posts, lintel, striped sill, GRAVITY plate). The control room looked empty because its
  window was an OPAQUE dark sheet: key 35 (opacity) does nothing on a 211, only a channel's opacity does (kit SHADE
  `pane`, CH.pane 130). The room now shows two operators at desks, a wall map with the route and a hanging lamp.
- Builds: `--fixed N` copies need all checks (~25 min each with the ship checks; two at once ran out of memory in the cloud);
  `--check` exits BEFORE writing, so write with the same command minus --check.
Open (for the fresh thread): no song set (his pick); cops as hazards only if he wants (the laptop has a red danger glow on the
sleepers in local branch laptop-prison-r7-dup, not on main); the random copy never played in GD; his laptop's GD still has
round 6 (with the 6% bug) until he types "install".

## STATE 2026-12-15: v4 round 7 (his notes 18:11-18:16 UTC, after round 6 went on his laptop)

His notes and what was built (tools/prisonv4.js, tools/prisonkit.js):
- His GD run of round 6: "starts at 6% and dies": the start teleport's target group 2096 was also the cell gate's group
  (GR.gate), GD took a gate bar as the target. The target has its own group (GR.spawn 2099; GR.tp 2097 from the evening fix clashed with GR.up); tools/tpcheck.js checks every
  level (rules.js "teleport target", and prisonv4's own checks).
- The roommate turns upside down in reverse parts (kit `prisonerFig` with GR.up / GR.down: a mirrored copy of every part,
  `flipMoves` swaps them by alpha at each gravity change of the route he rides; the chasers too).
- His fall: a taller bubble, "RUN FORWARD, I'M COMING!" / "THE CODE IS" over the big digits, 3 s, then closes.
- Wall writing: checked free of blocks over its whole size + a cell, smaller, a scratched stroke font (kit `scratch`,
  `scratchSize`: thin bars on a 4x6 grid, per-letter jitter) instead of GD's text font.
- Gates no longer fade: maze doors and code doors SQUEEZE to a slit about their hinge end (scale trigger 2067, kit `T.scale`,
  `pivot` = a hidden centre object at the slab's end); the hitbox goes as before.
- UFO -> ship: one ship portal and a block wall from floor and roof leaving only its mouth (a stack of 3 portals set the ship
  band by whichever was hit and broke the ship plan); `--check` "UFO -> ship": 9 ways (nothing, hold, 5 tap rates, hug floor,
  hug roof) all die or turn ship.
- Ending: the cops are scenery (no hitbox, they come after we're in the car). The hand-made skyline is replaced by the
  background art kit's night "city" (tools/bgart.js, unlocked: bgart `mods: false` now spans the sky over the stretch itself),
  the sky colour follows it, and a ground block runs under the street to below the view (the black area at the bottom right).
- Two inmates speak as we pass ("DON'T GO!", "BE CAREFUL OF THE GUARDS!"), and the roommate at the UFO ("I KNOW WHAT GATES ARE
  OPEN. COME QUICKLY!") and the ship ("I KNOW THESE TUNNELS LIKE THE BACK OF MY HAND!"): kit `speech` / `speechShow` (bubbles
  that ease in and out, riding with the speaker).
- Randomness: the sim checks every rolled path each random build (--nv 10); the viewer now also has a second fixed copy
  (`_f1`, another door path) so he can see a different roll. The random copy itself has not been played in GD yet.
Open: no song set (his pick); cops as hazards only if he wants; the random copy in GD.

## FIX 2026-12-15 evening: "starts at 6% and dies" (his GD run)

The start teleport (2902 at x 20) targeted group GR.cover + 1 = 2096, which is also GR.gate (the cell gate's 52 bars at x
1413-1515). The sim lands on the first object of the group (the 2064 at x 105, in the cell); GD picked a gate bar, so the
player appeared ~6% in, inside the bars, and died. Fixed: its own group (GR.tp 2097, since round 7 GR.spawn 2099) (tools/prisonv4.js), both built copies
patched in place (only those two objects changed; sim replays as before: f0 clears to the end). New check tools/tpcheck.js
(swept every level: only this one). Needs his GD run to confirm.

## STATE 2026-12-15: v4 round 6 (his 12 notes, 16:46 UTC)

His notes: flying another way than the roommate's must kill; sleepers never vanish or pop in (they stay, or get up and join
the pack); a bit more 3D everywhere; more sleepers in the open flying space, not all on the ground; a trail for the roommate;
"FREE ME" once; long prison sentences on the walls; which song (none set: GD's default plays, he picks one); the corridor
between the cells in its own colours; more brick variety, fewer and less simple bricks; "not bad overall".

Built (tools/prisonv4.js, kit pieces in SKETCHBOARD.md "From prison v4 round 6"):
- Ship gate doors: every gap of every red gate (between gates, gate to floor, gate to roof, cut where it runs through rock) is a
  live door (`SH.doors`, groups GR.sdoor + n). A way's doors = the doors its first planned flight goes through (planned with all
  doors open, `doorsOf(path)`, `SH.laneDoors`); in the built level every other door is shut and the way's own slide into their
  gate as the roommate gets there. Check: a ship steered through each of the 11 other doors (planned where it is open, from his
  flight 1.5 s before that gate) dies in his world.
- Sleepers: `PK.wake` no longer fades him: z's go and "!" pops 0.3 s before, then on the same x the lying guard is switched off
  and his chaser switched on at the very spot (`follow` `o.rise`), who gets up and eases onto our route in 0.35 s, rides with
  the pack, and drops out 1.05 s behind (off screen). 20 ship sleepers now (15 on small ledges): the new ones where the cave is
  open, 5+ blocks from every way's line and 3+ from rock.
- The roommate leaves an orange particle trail (2065 in his group, particles left in the world; GD only, the viewer draws his
  glow), and a faint glow round him.
- More 3D: stone depth 7 -> 10, depth faces on gates / doors (and a lit edge), figures (cube / UFO / ship looks), sleepers.
- Writing: FREE ME once, then long sentences ("LIFE + 99 YEARS", "SENTENCE 847 YEARS", "3 LIFE TERMS", "PAROLE NEVER",
  "200 YEARS FOR A SANDWICH", ...) and others.
- The cell corridor painted: dark green dado, pale green wall, yellow line, skirting and panel joints (channels corrA / corrB /
  corrLine).
- Bricks 90 x 40 (were 60 x 30), each shaded darker / lighter / plain by a hash (see-through shade channels, so they follow
  every section's brick colour), about 2% missing (a dark hole with a lit lip), 2% cracked.
- Fixed copy: 54078 objects (was 58232), --fixed 0 build ~4 min with the door check.

Open: song (his pick); a sleeper getting up passes through his own ledge for a moment; ship ways down to 2 drawn (one flyable).

## STATE 2026-12-15: v4 round 5 (his 7 notes + his ship re-sketch)

His notes (00:32): longer start in the cell; no code kept written; big code near the roommate for a few seconds then closed;
the roommate a bit more behind at the end; more variety in block deco (cracks, sizes, outlines); guards at every UFO gate who
join the gang as we pass; more guards here and there, deadly. 00:37: he re-sketched the ship part up to the gravity-up portal
(board doc smxnywdmxaqu v57, copy knowledge/sketches/prison_ship_resketch.json): white = walls / islands / two saws, red = live
gates, blue circles = sleeping guards ("trying to make sure they influence every path and its not too easy or hard").

Built (tools/prisonv4.js, kit pieces in SKETCHBOARD.md "From prison v4 round 5"):
- Start: DX 660 -> 1440 (the cell is ~4.3 s long); he starts beside us, says FOLLOW ME and runs out to his 1 s lead. Fixed an
  old bug: his x lock started 84 units too far ahead (the spawn teleport), so at the end he ran almost on top of us.
- Code: no CODE plate; his shout is a big bubble (digits x1.5) in his own group, so it rides with him, 3 s, then closes.
- Roommate DR 0.32 -> 0.5 s behind; guards 0.6 / 0.7 / 0.8, control-room guards from 0.62.
- Ship: the re-sketch spliced at sketch x 2063 onto the old tail (gravity, rail saws, end corridor kept); his gates trimmed so
  every gap is a way; 2 separate ways found (`ways`), the variants rotate through them (no lane roll any more: the open air
  between islands is free, the prisoner just takes a way); his 2 saws spin; 11 sleepers (ones drawn in the open get a ledge).
- Sleepers also on every maze door's sill (16) and in cube parts where every planned way jumps over the floor. Each wakes
  ("!") as we pass and joins the gang behind us for 1.6 s.
- Concrete: panel sizes, 3 shades, cracks, outlines (58k objects in the fixed copy; GD's 40k mark is not a hard cap, watch lag).
Open: his verdict; GD run (needs his go); ways only 2 in his cave (his gaps mostly join up).

## STATE 2026-12-15: v4 round 4 (his notes on v4)

Built (tools/prisonv4.js + kit pieces, SKETCHBOARD.md "From prison v4 round 4"):
- The roommate falls, shouts, then runs after us (out of his cell's door, under our roof, over the live bars) and rides our way
  through the code gates 0.32 s behind; at the street he gets into the car.
- Guards follow our own route (each roll's path) and close in slowly: 1 from the cell, 1 from the maze, 1 from the ship; they come
  in from off screen (gap down from 1.3 s), stay near, drop back in the hall. A control room between gate 1 and 2 (doorway where
  every way is on the floor) lets out 3 more as the alarm and sirens start.
- Gates: maze doors (cell bars), ship lanes (blast doors), code gates (vault doors with the digit big + a big lit number sign);
  all code doors one size (90 high: low YL..YL+90, upper YL+120..YL+210; middle wall one block).
- Ship part: every wall face next to air kills (hidden small saws + a red strip); the empty pockets round thin walls are concrete
  now (his screenshot's "holes": thin walls with empty brick round them, plus a dark pillar shaft).
- Props every ~260 units on our route (windows, switch boxes, panning cameras, smoke vents, graffiti words / tallies / marks),
  deco colours per part (cold maze, green ship, warm hall, red alarm, night outside).
- Ending: the building's front with an EXIT door that opens before us, the street and skyline run on past the end; the car with
  the roommate drives off, the view held by a static camera, the guards burst out, 2 police cars come in; 3600 at END.
Checks: opening ok, path 0 clears, all 16 codes clear, wrong door dies (64), 10 random rolls; wbshots sheets looked at.
Open: a GD run (his go); guards bunch together at the gate-4 step; the roommate overlaps us at the gates (0.32 s).

## STATE 2026-12-14 night 3: v4 round 3 (his cube room, the code, the 4 gates, out)

`tools/prisonv4.js` now runs his whole sketch v190 to the end (CODE block, sketch x 2900-5160 at 2.4 GD units a sketch unit):
- the ship leaves his corridor through a cube portal onto the roof of a cell; the roommate (still 1 s ahead) reaches the trapdoor
  (his green line), the hatch drops open, he falls in, lands and shouts the code in a bubble; a CODE plate then rides with us
  (lockX, top of the view) to the last gate. We run over the cell roof (one jump over a 4-block gap above the cell's live floor),
  drop to the hall floor.
- his 4 gates: each a wall column with a LOW door (2 rows) and an UPPER door (5 rows), a digit on each (low/up: 3/8, 1/7, 4/6, 2/9).
  Each attempt rolls each gate (1912, 50%); the open one slides away (into the floor / the wall above) only when we are 150 units
  (~0.45 s) from it, so the code is the only way to know. His mechanics per gate: 1 blue orb on the floor under a low ceiling
  (up = tap it, run the ceiling, gravity portal back after the gate), 2 yellow orb (up = jump + orb), 3 yellow pad (up = ride it,
  low = jump over it), 4 a ramp to a platform, a gap, a shelf through the gate (up = jump the gap, low = fall in). Every way ends
  on the hall floor in the same state, so the presses are shared (one plan, `planCode`): roof gap 154 ms, gates 208 / 442+213 /
  142 / 150 ms windows. Checks: all 16 codes clear; at each gate the other door's presses die there (64 tries).
- out through a hole in the outer wall into the yard at night (moon, stars, fence, FREE).
- his drawn trail = low, up, up, low = code 3 7 6 2 (the fixed copy, `--fixed 0`).
Open: his gate gaps are wider than a cube jump (the roof gap is 4 blocks, his ~8); the code plate is near the view's top in
the low hall (check in GD); a 4th guard wave in the hall was not built; GD run needed (the 1912 per gate, the hatch, the plate).

## STATE 2026-12-14 night 2: v4 round 2 (the right way up, ship corridor, guards)

- v4's first round was MIRRORED: the sketch board's y points up and sketchink read it y-down. Fixed in `frame()`; the opening
  rebuilt the right way up: drop from our cell (on the corridor roof) through the gate, floor bars, blue orb to the roof over
  them, second orb back under the roof bars. Same press windows.
- Ship corridor from his strokes (knowledge/sketches/prison_escape_v190_rest.json, x 1086-2990 of the sketch, 3x): walls by
  `regions()`, 3 lanes at his red gate column, one open per attempt (his trail = his lane), gravity portal stacks where he drew
  grav up / down, his red line with two circles = saws riding a rail. Variants = maze doors x lane; 10 planned and checked
  (`--check --nv 10`, ~3.5 min). Plan worlds use the level header (with `{}` a gravity flip differed by 0.5 y).
- Guards (prisonkit `chase`): 1 drops through our gate and runs the corridor, 2 come out of the maze, 3 drop into the ship exit.
- Next from his board: the cube room (the roommate falls, shouts a 4-digit code seen early), blue orb / grav / yellow orb / pad,
  the 4 code gates (upper or lower opening per digit), escape.

## STATE 2026-12-14 late: v4 built from his sketch v190 (tools/prisonv4.js, PR this round)

Built straight from his strokes (knowledge/sketches/prison_escape_v190_opening.json, read by lib/sketchink.js; shift 660 units,
zoom 0.7), up to the first maze:
- his cell with bars and a gate that slides away at the red pad; the corridor between cells below and above (barred floor and
  roof, live wire); two blue-orb flips (jump + orb tap), planned by a sim sweep (windows 506-588 / 726-832 ticks, +-33 ms each);
- his door maze: 5 columns, doors 2/3/4/3/2, UFO; one door per column random per attempt (1912 at x 300), his own path 0-1-2-1-0
  is variant 0 and the viewer copy (`--fixed 0`, `_f0`); 10 variants in the GD copy, all checked;
- a ship exit corridor, "TO BE CONTINUED" plate. Concrete boxes with inset barred windows, pipes, cameras, the brick wall.
- `node tools/prisonv4.js [--check] [--fixed N] [--nv 10]` (~22 s), test `node tests/prisonv4.js`.
Not done this round: guards; then his next sections (ship corridor with saws + gravity, the roommate's 4-digit code, the 4 code
gates, the escape).

## STATE 2026-12-14 night: v3.1 is thrown away, v4 is built straight from his sketch (hand-off to a fresh thread)

**His verdict on v3.1 (2026-12-14 21:07 UTC):** "you are doing the things according to my sketch? the thing in the current
viewer is not my scenario or layout"; and "i also want the prison/details to be more detailed . more 3d ( structures/hazards )
more details". He is right: v3.1 = v2's level (door maze UFO, flappy windows, clouds, shelf maze) with his notes patched on;
the opening corridor was our own reading. **Throw away** prisonlab.js's section layout (`maze()`, windows, clouds, the
v2 door maze). **Keep**: `tools/prisonkit.js` (CH, palette, stoneDress, prisonWall, liveFence, hatch, inmate, guardFig),
the 1912-roll-per-section machinery + fixed copy `_f<code>` for the viewer, the guard waves, `--check`, tests/prisonlab.js.

**The sketch:** sketch board artifact `link:sketchboard` (slug 09f7212f-95c0-47e9-9216-28a42299e8ba), db `sketches`, doc
`smxnny5r80hc` "prison escape", **v190** (last edit 2026-12-14 19:54 UTC). Read it with db_get. He draws everything with the
freehand NOTE pen: white = structure outlines, red = hazards / locked doors / gates, dashed green / yellow / blue = the
path (green = our start, yellow = the maze, blue = ship + gates), stamps = orbs / portals / gravity. Sketch units, y down.
What it shows, left to right (x in sketch units):
1. **x 95-180 our cell** (box 132-178, y 87-123); red line across its top = the cell door / bars; green dashes 136-190 = we
   jump out and up.
2. **x 110-445 the hall of cells**: a row of cells above (box 208-294, y 20-57, floor line y 52 from x 111) and below
   (box 318-413, y 93-130, line y 96 from 185); red lines along their floors (y 55, y 95) = bars, thematic hazards;
   blue orbs at (204, 78) and (300, 77) between the rows; green path 136-397 rises y 89 -> 67 (a corridor in the middle).
3. **x 450-1010 the door maze**: 5 columns of stacked cell boxes (x ~500, 580, 680, 790, 910; 4-6 boxes each, y -58..268),
   red vertical lines between the boxes of each column (x ~520, 603, 700, 810, 934) = locked doors; the yellow path
   (457-1008) weaves down and up through the open doors of one roll. Rule (his, v3): doors on the path open smoothly, no
   instant animations; the rest stay locked.
4. **x 1003-1118 exit corridor** (lines y 72-77 and 148-153), **ship portal (1086, 115)**.
5. **x 1115-2930 the ship**: one long curving corridor (roof 1117 -> 1567 climbing to y -115 then flat to 1832, down again
   1840 -> 2196; floor 1115 -> 1781 dropping to y 424, then 1896 -> 2210 rising, 2198 -> 2600 falling to y 485, 2600 -> 2914
   rising to y 388); curving islands inside it (x 1334-1872, y 185-320 and 1361-1897, y 13-89) split it into lanes; red
   column at x ~1815-1829 = a gate across the lanes; **grav:up (2207, 212)**; red lines along the slopes 2440-2747 = spike /
   saw lining, circles at (2535, 288) and (2648, 352) = saws; **grav:down (2908, 342)**; blue path 1142 -> 2980 stays in the
   middle lane, dips with the floor at 3220-3340.
6. **x 2925-3465 the cube room, cube portal (2947, 357)**: floor y ~297 with gaps (2984-3079, 3248-3347), roof box
   2968-3350 at y 181; red bit under the roof 3278-3314; green dashes 2993-3075 = the roommate's jump over the first gap.
   His texts here: "here the other prisoner falls", "the prisoner shouts a 4 digit number", "each of the numbers correlate
   to one of the gates in front, we need to see the number bit earlier to react".
7. **x 3450-5165 the four code gates and the escape**: blue orb (3562, 305), grav:down (3837, 329), yellow orb (3992, 339),
   yellow pad (4333, 339); platforms at several heights; **4 red gate columns at x ~3710, 4075, 4444, 4807**, each split
   by a gap into an upper and a lower opening; the blue path goes up / down through them; "escape" at (5163, 423), a wall
   down at 5148. Board v190 (and his 19:56 note): "the hazards should move away when its too late for us to do anything
   else, it should be according to the numbers alone" -- the digit tells which opening is open; a wrong guess has no way
   to react. The digits must be shown early enough to react.

**His standing notes that still apply** (all in this file above): 2D-realistic with slight 3D; prison deco only, nothing from
GD's default deco; all characters are game modes (cubes in cells, guards); guards chase slowly, growing in numbers, never
awkwardly through stuff; hazards thematic (bars, live fences), nothing sticking out of the floor; no instant animations on
the random parts; NO GROUND (never GD's ground); random jumping must fail; zoomed out enough to see.
**New (21:08): more detail and more 3D on structures AND hazards** -> grow prisonkit: bevelled concrete with a lit top
face and a side face (depth), bars as 3D rods with highlights and shadows, cell interiors (bunk, toilet, light), wall
lamps, pipes, cameras; hazards as 3D bar sets / live fences with sparks, never flat spikes.

**Build plan for the fresh thread (v4):**
1. Read v190 (or the newest version: check `at`) and map sketch units to grid: measure his cube-path dash spacing
   against a jump; keep his heights relative.
2. Rebuild `tools/prisonlab.js` sections in HIS order: cell -> hall of cells -> door maze (random) -> ship corridor
   (random lane?) -> cube room with the falling roommate + code -> 4 code gates (random code) -> escape. Use
   lib/sketchread.js / sketchfit.js where they help, and put every reusable piece in tools/prisonkit.js or a GEN key
   (SKETCHBOARD.md "Pieces from built sketches"; tell the sketch board thread via the coordinator).
3. One section at a time into the viewer, opening first. Before each put: `wip.js put ... --plan <planned>` (never
   --no-solve), read the wbshots sheet (`<stamp>__<session>.png`), and for a video look at an ffmpeg tile sheet to
   LEVEL COMPLETE. Only the fixed copy goes in the workbench.
4. Open from v3.1: the run touched GD's ground at the joins (no-ground rule) -- the new build must not.

## v3 (his whiteboard sketches + notes, 2026-12-14 evening), same lab, `tools/prisonlab.js`

His order: the prison feel first ("i want to see the prison vibe with decent deco, the other prisoners, the movement of our
roommate ... how the hazards move away"), exact details later.

- **Opening (fixed, no roll):** our long cell on the ground. The roommate calls ("FOLLOW ME!"), the gate in the roof slides
  open, he takes the red pad. Past our wall the floor holds 3 barred cell roofs with live bars (a jump each), with inmates in
  the cells below and hanging cells above. Each inmate hops as we pass. The guard on our roof shouts STOP! and runs after us
  at 0.97x. A hole drops us into the hall.
- **Hall of cells (fixed):** a corridor under the cell block, 3 blue orbs flip us past live floor / roof bars.
- **Door maze (UFO, random, 12 paths):** 5 walls of 3 cell doors. The door on his path slides up and dims; it loses its
  hitbox after FADE. Nothing pops.
- Clouds (ship) and the last maze are still v2: next round they are replaced by his board's ship corridor and the code gates.
- **Guards** (`chase()`): waves of 1 (opening), 2 (they drop through the hole into the hall and hop its live bars), 3 (doors),
  4 (clouds), 5 (up the last maze's ramp, they stop at the ledge with STOP!). They run at RUN = 0.97x on the floor, a layer
  behind the walls, and fade once they fall out of view behind us.
- **Maze spikes sink** into their platform (they sit on B1, under the T1 block) instead of fading.
- **Prison deco** (`stoneDress`, `prisonWall`): every plain block gets a concrete face (T1), a darker side pushed up-right
  behind it (soft 3D), a lit top edge, a shade under it and a crack by rule. Behind: a brick wall with mortar (in 600-unit
  pieces: one huge square is culled by its centre in the viewer), concrete pillars, barred windows with light, caged lamps.
  Nothing random. Channels 73-81. ~10.3k objects.
- **Viewer copy:** the fixed copy (`--fixed 0,0,0,0`) keeps only the picked paths' triggers. The viewer ran every path's
  triggers at once and drew all their doors open, so the player seemed to fly into closed walls (his "the corridor hits us").
  The game only runs the rolled room's.

### Next (his board, version 190)
After the door maze: the ship portal, a wide curving corridor with saws, gravity up / down, a cube portal; "here the other
prisoner falls"; "the prisoner shouts a 4 digit number"; "each of the numbers correlate to one of the gates in front, we need
to see the number a bit earlier to react"; then blue orb, yellow orb, yellow pad through 4 gate columns to "escape". His
rule: at the end the hazards move away only when it is too late to do anything else, so the numbers alone lead.

## v2 (his sketches, 2026-12-13 evening), GDLM 119 prison lab, `tools/prisonlab.js`

v1 (a flat floor of spikes sinking under him) was rejected: "I dont like these jumps into mass spikes ... a bit more zoomed back
so we have time to see ... the spikes dont dissapear the effect is too sudden, their color fades, or it flashes". Then: "I want
the other character to also be a cube or whatever mode, and feel as if its a real gamemode as much as possible that we are following".

Four small sections, camera at zoom 0.75 (centring offset), the prisoner 1 s ahead, the path random in every section:

1. **The maze** (cube): 3 lanes x 5 platforms, every platform spiked on top, a spike floor under them. At each platform's end he
   jumps (same lane) or walks off (one lane down): 16 paths. Where he lands the rim flashes green and stays lit, the spikes fade
   (alpha) and then lose their hitbox (toggle).
2. **The windows** (UFO, flappy): 5 walls of 3 barred windows, 12 random paths (one window a wall, steps of at most one
   window). The window he flies through flashes green, fades and opens.
3. **The clouds** (ship): 5 banks of 3 clouds, 12 random paths; the cloud he flies into lights green, fades, lets you through.
4. **The last maze**: the maze again, its safe platforms already marked from the roll on; he is gone.

- **He is a real player**: a 30-unit orange cube (stripes, eyes, a grin) that spins through each air time like GD's cube
  (to the next quarter turn), a UFO (his cube in a dome on a saucer) and a ship (his cube on a hull tilting with the climb);
  he swaps at the same portals, 1 s ahead. Locked to the player's x, his height moved along the route.
- **Random every attempt**, each section on its own: its triggers in its variants' room groups (off at x 1), a 1912 chain per
  section turns ONE on before his first light there (spawn-only links, RANDOM_LAYOUTS.md).
- **Planned presses first**: the mazes from the lattice (a press 24 units before each jump edge), the flying sections by a beam
  search through that variant's open cells (aimed at the cells' middles, presses at a human pace: UFO >= 0.12 s apart, ship
  >= 0.1 s), with the zoom in the planning world (the zoom sets GD's band: H / zoom).
- **Checks** (`node tools/prisonlab.js --check`, `node tests/prisonlab.js`, ~2 min): per section and path, it clears with its
  own inputs; every other path's inputs die; no press and holding die; random input clears <= 4% (now: maze 11/640, windows
  2/480, clouds 0/480, last maze 10/640); maze presses may move 42 ms, flying ones 29 ms (UFO) and 8 ms (ship) at the tightest;
  section 1 lights 1.00 s ahead; the rolls pick every path over 96 seeds; every path leaves its section the same way.
- Files: `levels/lab/gdlm_119_prison_lab.gdlvl` (random) and `_f0-0-0-0.gdlvl` (fixed picks, for a probe run: GD rolls its
  own), each with its `.planned.json`. `--fixed a,b,c,d` writes other fixed copies.

## v3.1 (2026-12-14, his notes on v3)

- "the initial spikes to look like the cells doors", "out of the ground it looks bad": the roof spikes are cell hatches flush
  with the floor (prisonkit `hatch`: grate + red rail, a hidden small spike as the hitbox).
- "a corridor in the middle": a ceiling over the roofs; the upper cells hang on it.
- "all hazards thematic": plain spikes became live fences (prisonkit `liveFence`), on the shelves and the floor.
- "the end spike maze ... jump either up or down": shelves in lanes [14, 10, 6] rows, no press = down, jump = stay,
  jump + yellow orb = up; 16 paths each with an up and a down. Sim checks pass (each clears with its own inputs only,
  random input 0/640).
- Viewer: the camera stayed at the floor all run on levels with a zoom but no camera lock (lib/vfx.js computed the camera
  height only for 142 locks / static cameras); fixed. The random copy cannot replay in the viewer (it runs every room's
  triggers), so only the fixed copy `_f0-0-0-0` goes there; the random one stays for GD.
- Open: the run touches GD's ground at the joins (x ~2180, 5600, 7480) and after the maze: against "no ground".

## Open (v2)

- Not played in GD yet (needs his go): the four rolls on a respawn, the fades, his figure and its spins, the band at zoom 0.75
  (the walls go to row 14 in case GD's band is taller).
- The ship's tightest press (8 ms moved with its release) is a sim margin, not a feel: watch the clouds in GD.
- His original idea also had him falling into something and the roles reversing (he chases you): not built.

## v1 notes (kept for history)

## The plan (his, from the call)

1. **Cube spike floor** (built as a lab, below): the whole floor is spikes, the prisoner jumps through, his path is the only safe one.
2. **~5 jumps** of another kind (next section).
3. **Flying: ~5 rows of prison windows** (flappy corridors), only the window he goes through is open.
4. He jumps into something, falls, we land; **roles reverse**: he chases us, "I prepared the rest".
5. **A real maze** at the end: marks help, you still have to solve it.

## How the spike floor works (GDLM 119 prison lab, `tools/prisonlab.js`)

- One spike (8) per floor cell, each in its own group. A prisoner figure (orange jumpsuit, stripes) is locked to the player's x
  LEAD = 0.7 s ahead (on screen: DRAWER.md GD run 2), his height moved along the run's path (tools/grounded.js `moves`).
- **K = 4 paths**, generated presses first: walk 1-4 cells, then 4 jumps with 1-5 cells of ground after each landing. A path's
  safe cells = every cell the cube's box would touch a spike in (y < 36) along its presses, each press moved +-14 ticks
  (the timing slack: the first jump's window is ~240 ms). The rest of the floor stays spikes.
- Where the prisoner's feet come down, the spikes **sink into the floor** (move -30 over 0.15 s, then toggle off), 0.72 s
  before the player gets there. Nothing shows the path before he reaches it.
- **Random every attempt**: all paths' triggers carry their room group R(v), off at x 30; a 1912 chain at x 300 (past the
  first-attempt dead zone, RANDOM_LAYOUTS.md) spawns ONE "R(v) on". No persistent item, so a death gives a new path: the
  path can only be followed, never learnt. (A persistent pick per run, lib/layoutpick.js, is one flag away if he prefers.)
- Checks (`node tools/prisonlab.js --check`, `node tests/prisonlab.js`): each path clears with its own presses; every other
  path's presses die on it; no press, holding, and 200 random 3-6 tap patterns die (0 of 200); the safe floor shows
  0.72-0.73 s ahead (>= 0.55 fair, <= 0.95 seen); the chain picks all 4 over 64 seeds.
- Files: `levels/lab/gdlm_119_prison_lab.gdlvl` (random), `_p1.._p4.gdlvl` (fixed pick, for probe runs: GD rolls its own),
  each with its `.planned.json`.

## Open

- Not played in GD yet (needs his go): the 1912 chain on a respawn, the spikes sinking under GD's ground, the prisoner on screen.
- Spikes that remain between jumps are 2-4 in a row: a read on the sunk floor 0.7 s ahead. If it reads too easy, a narrower
  slack (fewer sunk cells) or jumps over taller spike stacks.
- Deco: a real cell-block look (walls, bars, lights), a sink effect (dust), his "FOLLOW ME" as a levelsigns sign.
- Sections 2-5 above.
