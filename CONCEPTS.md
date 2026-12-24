# CONCEPTS.md -- new kinds of gameplay, proved small before a level is built

Evgeni (2026-12-23): "go explore more possible new gameplay designs that might be applicable as levels or ideas" (after ski, planets, towers,
3D). So: think wide, rank by **how new** (nobody's level is about it), **how fun** (does it change what a click means) and **how doable** (GD's own
triggers, GD's own icon as the player), prove the best few as ~20 s levels in the viewer, and build a full level only after he picks one.
Thread "Explore novel gameplay concepts". **Round 1 is turned down (below); from round 2 he picked Desktop chaos (2026-12-23 20:44): the full level is GDLM 126, DESKTOP.md.**

## What counts as novel (his verdict on round 1, 2026-12-23)

"There could be more weirder concepts. Again, I invented that we kill skeletons, lives, towers, rotating planets, ski. I mean, that kind of even
novel thoughts or directions." So a concept is **a real thing everybody knows, put into GD, that changes the rules, and is understood at one look**
(a ski run, a planet, a fight), not an abstract mechanic that needs a sentence to explain. Tests before building one: can he name it from one
frame? Does the thing itself decide what is safe and what kills? Has GD seen it?

| round 1 | what he said | what stays |
|---|---|---|
| waterline | "not very interesting" | nothing planned |
| rewind | "I don't really get the point ... it doesn't have to be the same one" | **the mirror turn as a feature**: go back the other way on a NEW path, higher or lower, as a change of direction. Built: `lib/foldplan.js` |
| echo room | "I didn't understand what's happening" | nothing planned |
| long fall | "not bad having this top to bottom play sometimes, but it's not really novel" | a stretch played downwards now and then, more alive than ours |
| turning tower (TOWERS.md) | "pretty nice ... a bit annoying visually" | **rotation as a stretch** of a varied level, also round other buildings, never a whole level |

## Round 3: a place that is used again (in the viewer, session `reuse`, 2026-12-24)

**Both samples became full levels (GDLM 132 the castle, GDLM 133 the big field): REUSED.md.**

Evgeni: "we can reuse our own paths, with different modes ... one time we can be a cube, and then from another place we might re-enter as a ship".
"It could be a tower of some levels, or just a single big playing field". On skips: "ideally we would not block everything, because that would be
against the point". An exact replay of the same play has no point (round 1's rewind), so every pass must use the SAME blocks in another way.

- **The field** (`tools/concepts/wrap.js` -> GDLM wrap lab, 21 s, song Friends): one screen that never moves. Out on the right, in again on the left at the lit
  gate; eight passes: cube, cube, ship, ship, ball, ball, wave, wave. Every outline takes the colour of the mode that is on.
- **The keep** (`tools/concepts/keep.js` -> GDLM keep lab, 21 s, song Wishful): a tower of three floors with no teleport, he turns at the walls. Up as a cube
  over the platforms, down through the same rooms as a ship, up as a mini cube through the gap under the platforms. Dusk, night, dawn.

What it taught:
- **The tool is `lib/reuse.js`**: draw the place as text, name the passes (`legs`: mode, press grid, where it must end, which part of the room it should
  use), and `search` finds presses for all of them on the beat; `prune` takes out clicks that do nothing; `report` says how many blocks two or more
  passes meet, which click can be left out, and which careless player (holds, lets go, taps) reaches the end of a pass past two or more clicks.
- One spike serves several modes: on the floor it stops the cube and the mini, hanging under a roof it stops the ship and the ball. A post (a block with a spike on
  top) stops a ship that slides on the floor and is a jump for a cube.
- A mini cube jumps 1.36 blocks high and 3.5 long, a cube 2.13 and 4.5: a gap a mini needs is a gap a cube cannot use, so size alone splits the ways.
- Skips are measured, not blocked: the field lets 13 of 1116 careless tries past two or more clicks, the keep 27 of 1164 (nearly all slow taps in one ship
  pass). No click of either can be left out.
- An orb or pad works once an attempt: each pass has its own set, switched on for it and drawn only then.
- Marks that carry the reading: the next gate and arrows in the next mode's colour, lit half a pass early; small squares along the way of this pass only; a row of
  signs that fills up. The viewer draws the route line for this pass only (lib/scene.js), else all passes lie over each other.
- A camera aim past the last hidden block is tucked away by the kit (`tuck`) and the view jumps back: let the camera stop 10 units short of the path's end and
  he runs on out of the picture (tools/wbshots.js OFFVIEW at the end frame caught it).
- A mode gate goes BEFORE a turn, not after it: 0.35 s from the turn to the first click was too little with a new mode on top (tools/transitions.js caught it).

- **Round two (2026-12-24)**: every mode gate stands well before the teleport, so a tap, a hold or nothing lives 0.5 s after it (tools/transitions.js: 0 kills); the first click after a
  re-entry comes 0.54 s or later (more than one beat of `quiet` finds no way on for the ship and the ball); `EC.easeAll` (tools/edgecentre.js) moves the clicks inside their
  windows after the search, so none has under 2 ticks either way; hidden saws stand exactly behind the drawn teeth (same step), or tools/airhaz.js calls the gap between two teeth an undrawn killer.

- **Played in real GD (2026-12-24)**: both cleared on the first try, twice each, 60 fps (1% low 58); every tick within 0.004 units of the simulator but the field's wave (1.3 at most, from
  14.7 s). All 7 teleports land where planned with the camera still; no camera jump at the keep's turns. Found there: GD's progress bar lies over the top 20 units or so of the picture at
  zoom 0.8, so nothing to read goes there (the field's row of mode signs moved lower, zoom 0.76; that version has not been in GD); GD's % goes up and down in a level that goes back
  in x; the viewer left out the second orb, as it asked touch triggers once by x (fixed in lib/vfx.js: by the player's box, at every visit, when the run goes back).

Open: the ball in the field and the ship in the keep still let a careless player past a few clicks (25 of 1116 and 12 of 1164 tries); the keep's
turns ask for a click 0.1 to 0.35 s after them; no robot, spider or swing pass tried; his verdict.

## Round 2: a known thing with its own rules (in the viewer, session `concepts`)

| sample | the idea | what he does | how it is built | tool |
|---|---|---|---|---|
| **Living chessboard** (GDLM chess lab, 30 s, 40 presses) | he is a chess piece on a huge board, and moves as that piece moves: knight = cube hops, bishop = wave along the diagonals, rook = spider along the files, queen = dash orbs in straight and slanted lines; checkmate at the end | squares the enemy attacks are red and kill, pale squares are his way | play first (lib/beatplan.js), then every square he can reach within 80 ms early or late is safe, the ring round it is attacked; black pieces stand where they explain it | `tools/concepts/chess.js` |
| **Waking giant** (GDLM giant lab, 35 s, 35 presses) | the hills he runs over are a sleeping giant: it breathes, wakes, stands up and carries him from hand to shoulder to head, and ends with him in its palm | runs over it, climbs it with mirror turns (left, right, left), is thrown from hand to hand | the giant is drawn round the planned path and moves only where he does not stand; the turns are `lib/foldplan.js` | `tools/concepts/giant.js` |
| **Pinball** (GDLM pinball lab, 27 s, 34 presses) | he is the ball: flippers, bumpers worth 100, slingshots that throw him back, a plunger, a wire ramp, three balls at once, jackpot | every press is a flipper hit; a miss rolls into a hole | ball mode; orbs are the bumpers, pads the springs, `Fold` turns at the slingshots; for each missed or held press the sim's own way is followed and a kickout hole put on it | `tools/concepts/pinball.js` |
| **Desktop chaos** (GDLM desktop lab, 30 s, 34 presses) | he is a file loose on a computer: the mouse pointer is always a moment behind and closes each window he leaves; each program turns him into what it handles | jumps over windows and error pop-ups (cube), is the line in a drawing program (wave), dashes along a COPYING bar that fills behind him, is scanned (spider), mailed (ship), thrown in the bin (ball); then SHUT DOWN is clicked and the screen collapses | play first, then a window drawn under each landing; the pointer is led from window to window by the plan; only hot pink kills | `tools/concepts/desktop.js` |

All four cleared in real GD on the first try, 60 fps (knowledge/labs/gdlm_concepts_runs.md "Round 3", "Round 4"). Pitched with them and not
built: **Ten times bigger** (one run through a town as a normal cube, then as a giant one that kicks cars and breaks roofs, then as an ant between grass
blades). The desktop sample uses NG 575768, which another level of ours has too: a full level needs its own song.

Lessons of round 2:
- **Draw the thing round a finished run.** The play comes first (presses on the beat, windows 100 ms+), then the board, the body or the table is fitted
  to it; the thing's own parts (attacked squares, holes) sit where a wrong press really goes, so they are both the story and the seal.
- **Follow the wrong press.** For every press left out or held too long, run the sim and put the hazard on that way (pinball's holes, chess's `close`).
- **A chess file for the spider needs roofs that do not repeat**: with three ledges at one height he sits there and skips six presses.
- **Turn and move a piece together with its hub.** GD turns a group round where its centre object really is; when the piece moves and the hub stays,
  GD throws the piece somewhere else than our viewer draws (chess's captured pieces, seen only in GD's pictures). Give the hub the same move.

## Round 1: four proofs (turned down as levels, kept as code)

| proof | the idea in one line | what he does | how GD does it | tool |
|---|---|---|---|---|
| **The long fall** (GDLM skydive lab, 20.5 s, 24 presses) | on the drop he runs off the last roof and the level goes DOWN: balconies, a glass roof, a cave, the water | hold = steer right, let go = left; later every press swaps the pull; at last a wave | one rotate gameplay trigger (2900) turns the run to straight down, the camera stays upright; ship, swing, wave are GD's own in that frame | `tools/concepts/skydive.js` |
| **Rewind** (GDLM rewind lab, 21.1 s, 22 presses) | he runs out while the bridge falls apart behind him; at the hourglass time turns, and he runs home while every stone flies back under his feet | the same cube run twice, the second time backwards, with other clicks | 2900 reverse; one speed, so `s` seconds after the turn he is where he was `s` before it: every move out has its mirror; what he stands on is hidden and never moves | `tools/concepts/rewind.js` |
| **Echo room** (GDLM echo room lab, 22.7 s, 22 presses) | one room on one screen; his own past selves run his run again, first 4 beats behind, then 2, then 1, and meet him | jump over (or run under) himself: he made the obstacle | 2900 reverse at the walls; an echo's sideways part is timed moves, its height is follow player y (1814) with a delay, so it copies what he REALLY did | `tools/concepts/echo.js` |
| **Waterline** (GDLM waterline lab, 19.4 s, 18 presses) | the ship is a dolphin: gravity always pulls to the sea's surface, from both sides | hold = away from the water (higher over it, deeper under it), let go = back; leap the rocks, dive under the hulls | a sheet of hidden gravity gates lying flat along the surface | `tools/concepts/waterline.js` |

My ranking: 1 the long fall (new and at once readable, a real drop for a song's drop, any mode works in it, long enough for a level), 2 rewind (a story with
an ending; the second half is free variety), 3 echo room (the newest rule, but it is hard to read past ~40 s: best as one section), 4 waterline (a new feel for the
ship; a section or a short calm level).

Build one: `node tools/concepts/<name>.js --vet` (each ~10-60 s) -> `levels/lab/gdlm_<name>_lab.gdlvl` + `.planned.json`; test `node tests/concepts.js` (both rounds).
All on Creative Commons songs (720737, 743197, 592012, 644761).

**In real GD (2026-12-23, probe mod on the PC): all four clear, at 60 fps**, and the pictures match the viewer. Rewind and waterline match the sim
on every tick, skydive to within a unit, the echo room to within 2.5 units. The echo room died first: GD remembers his height for 1.99 s only,
so its echoes now run at most 4 beats (1.6 s) behind. Runs and what is left: `knowledge/labs/gdlm_concepts_runs.md`.

## The other ideas, ranked

| # | idea | what is new | GD way | risk |
|---|---|---|---|---|
| 5 | **Polarity**: every press swaps which colour is solid; he jumps by making the floor under him, or takes it away to fall | the click changes the WORLD, not him | event trigger 3604 (69 = press) -> toggles of two block groups; jumps come from pads and orbs | a press jumps too (needs orbs / ball so both meanings agree) |
| 6 | **The train from the side**: the level is a moving train; carriages swing, uncouple, a tunnel forces him down, a second train passes on the next track | the level moves through the world, not he | background and near scenery run fast, carriages bob by moves, he runs at 1x | blocks that move sideways under a player are not modelled: only up / down |
| 7 | **Comic page**: one page on screen, he runs from panel to panel, each its own style (ink, manga, blueprint) and mode; he breaks out of the last frame | the level is a page read left to right, top to bottom | static camera, teleports 2902 at a panel's edge, a look per panel (LOOKS.md) | small player: 4 panels a page at most; near the towers' rooms |
| 8 | **Shadow theatre / reflection**: the hazards are plain only in their shadow on the screen behind (or upside down in the lake) | he reads one place and plays in another | two copies of the drawing, the real one dim, never hidden | readability: a section, not a level |
| 9 | **Bullet time zones**: time slows to a third inside a bubble, he threads what is impossible at full speed | the same obstacle twice, fast then slow | time warp 1935, the song is not warped | music sync inside the zone |
| 10 | **The same place in four seasons**: one terrain run four times; snow lifts the floor, spring floods it, autumn leaves are the platforms | he knows the way, and it is not the way | teleport back or a loop, layers switched by toggles | needs a run short enough to repeat (~15 s) |
| 11 | **Instrument**: the level is one giant piano / harp; what he lands on sounds and moves | he plays the tune | blocks react (tools/fxkit.js), landings planned on the melody (lib/beatplan.js) | GD's own sound triggers are not in our viewer |
| 12 | **Rope swings**: he hangs on a pendulum, press lets go at the right angle | timing by angle, not by place | drawn rope + dash / custom orbs at the release | GD has no pendulum physics: faked per swing |
| 13 | **Growing small**: the world grows round him from a street to a desk to a circuit, one zoom, no cut | scale as the journey | mini portals + tools/recurselab.js's similarity map | near RECURSION.md: use it as a transition |
| 14 | **Sonar**: a dark cave, each press sends a ring that lights what it passes | he pays a click to see | 3604 -> spawned alpha rings | blind phrases are unfair (STYLE.md): faint outlines always on |
| 15 | **Möbius ribbon / folding pop-up book / pinball table** | shapes of world | round play as LOOP.md, folds as scaled moves (pinball: built, round 2) | mostly looks: good as sets for the ones above |

Done before, so not repeated here: the helper that draws (DRAWER.md), follow the prisoner (PRISON.md), loops and planets (LOOP.md), nested dreams (RECURSION.md),
random towers (RANDOM_LAYOUTS.md), story fights (STORYFIGHT.md), 3D tables and rooms (DEPTH3D.md), arcade games (AUTO.md), paintings (GALLERY.md), portal ideas
(knowledge/section_types.md "Portal play"). The towers' new versions are another thread's.

## What building them taught (tools/conceptkit.js does most of it)

- **A run that turns round crosses the same x twice**, so x-placed triggers mean nothing: `clock: true` fires everything by spawn delays from one start
  (one 1268 per moment). A one-tick trigger behind such a delay used to act at once in our sim: fixed (PHYSICS.md "One-tick triggers behind a spawn delay").
- **Never move what he stands on.** The bridge that falls is only drawn; the floor under him is hidden and still. No moving ground to get wrong in GD.
- **An echo that copies the plan is a lie** the moment he clicks late. 1814 with a delay copies him; the sim and the viewer model it.
- **An orb is used up**: a level that goes back over its own orbs needs a second set, switched on at the turn.
- **`tuck` (nothing past the end of the path) moves hidden camera aims too**: keep aims at last x - 10 or less, or the last second jumps back. Never tuck a
  level that turns round.
- **A turn's centre is `centre`**, spelled so, in T.rotate / T.scale; a wrong name turns each piece about itself and the thing flies apart.
- **A hazard inside the black first second hurts whoever holds the button**: the first one comes after ~1.6 s, in view.
- **He stays in view to the last frame**: the end trigger goes where he still runs on screen, not at the last object.
- Hold / let go tried from every 1/6 s finds the lazy ways; each proof got hidden killers (or a visible weight, gate) where one lived long.
- **GD remembers his height for 1.99 s, no longer** (1814 key 91): an echo further back than that lies, in the picture and in its hitbox. Follow echoes stay
  within 1.99 s; the sim, the viewer and the test know the limit now.
- **Never cross-fade two pictures built from many squares**: half seen, every seam shows as a grid in GD. Draw it once and change its colours (`k.tint`).
- **A scale that rounds to 0 is drawn at full size by GD** (the rewind arrows had an upright triangle under each point): scenekit writes 0.001 at least.
