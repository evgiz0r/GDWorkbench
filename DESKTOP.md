# DESKTOP.md -- GDLM 126, "Clean Slate" (first name: Desktop chaos)

**Name in GD: `Clean Slate`** (his pick, 2026-12-27); the files keep gdlm_126_desktop_chaos.

## Round 5: the windows play (Evgeni 2027-01-02, 10:18 UTC)
"i want the gameplay on those untitled snapshots to actually play, maybe even to mark the route that is supposed to be there, and even not to have only the cube, and it maybe starts playing when we land
on it or a bit before"; and ideas for "thematic places where we in a way explore ideas, get ideas, play with users, ask for rate, complain". Drawing only: same presses, same solids and hazards (tools/playsame.js SAME).
69k objects (64k before), nothing added in the crash, where GD dipped last time.
- **`tools/gdmini.js`: 38 small levels that run.** Each has a route written as text ("C0,3 >2 j5,3 x"); a green player runs it in all eight modes, changes mode at portals, takes coins, dies where the level is
  unfair and tries again. The route is dotted, each click is a yellow dot. `node tests/gdmini.js` walks every route: none goes through a block or spike, every death has a cause. Any level can use it.
- Every window big enough plays (25 of them), and all twelve videos of the wave, and the one file left at the end. It starts a moment before he lands, earlier where he is soon gone, so at least ~1.2 s are seen.
  `MINI=1` on the build prints when each runs, how fast, and how big a cell is. Names are given out in order in `MADE`, `WRONG`, `TWICE`, `BIN`, `TUNE` (desktoplook.js), neighbours in different modes.
- **The sticky note** (`T.note`, lines in `notes()`): NEED AN IDEA? / DO NOT LAND ON THE NEXT ONE / I SAID DO NOT / MY IDEA: MORE WINDOWS (the pop-ups come) / OK TOO MANY / NEW IDEA: COPY THE COPY.
- Errors complain when he lands on them (OUCH, MY TITLE BAR, WHO ASKED). In the bin, ideas nobody wanted fall past (SOUP BOSS, NO JUMPING). In the chat five stars fill, one for every second bubble he reaches.
- The pointer comes 0.6 s before its click (was 0.95), so it does not stand on the small player.
- Learned: a group that rides with the camera and is scaled at the same time ended up a whole star beside its place in the viewer; use a flash there.
- Real GD (2027-01-02, home PC): cleared on the first try, 121 presses, within 1.3 units of the sim, median 60 fps. The small players were on their dotted routes
  in the stills. One fix after it, drawing only: an old chat line slid through the word under the stars, so none is at that height now. The picture in a
  window at 79 s passes behind GD's own progress number for a moment: left.
- Ideas said to him, not built: a poll in the chat on what comes next; the note draws something in PAINT and it becomes the thing he rides on; a letter that complains about the jump he just made; SEND REPORT /
  SEND ANGRY REPORT in the crash; SKIP AD 3 2 1 in the UFO.

## Round 4: more in it (Evgeni 2026-12-29, 16:03 UTC, by voice: "it's still not, I guess, enough meat in the level itself, but it is cooler")
Drawing only: the same presses, the same solids and hazards (tools/playsame.js on the plan and 12 random runs; only the draw order, key 25, of 4 hidden orbs / pads differs). 64k objects (51k before).
- **The mouse pointer closes windows and does nothing else** ("it just stays and moves awkwardly behind ... I liked it more when it used to close them"): it goes to the cross of the window he is on, waits,
  clicks as he leaves (every way a window goes starts with a click) and is off to the next; nothing to close = it is not in the picture. Between two windows it dips under the floor, never across him.
  The chat's three named pointers, which also only trailed along, are out; hearts, thumbs and stars float up off the bubbles instead, as on a stream.
- **What a title says is what its picture shows** ("i want ideally ... the levels in the tickets actually matching what the ticket is saying"): `T.tick(kinds, ...)` takes title and picture together from
  tools/gdsketch.js `book().level()`: 88 titled levels (`LEVELS`), of kinds err / copy / bin / song / show. The crash's windows show the one thing they complain about (SHIP SANK, 0 STARS).
- **PAINT (the wave)**: twelve videos and, in the dark half, live streams pinned along both walls: ZOINK CHALLENGE, TOP 150, IMPOSSIBLE JUMP, NEW TOP 1, HARDEST LEVEL, TRICK JUMP, REQUESTS IN CHAT, JOIN MY YOUTUBE,
  MY NEW HARDEST, ROAD TO 1K SUBS, 20 END DEATHS ... Each hangs where its wall leaves it the most room.
- **MAIL**: seals with icons on one envelope in three, and eighteen letters that can be read (AWKWARD JUMP, PLS BUFF, GET VERIFIED FAST); in the wide halls they drift by behind him in the page's own tones.
- **SCAN**: the lines of green dashes were "matrix text"; the scanner now lists what is wrong with a level (BAD TIMING, FRAME PERFECT PART, BLIND TRANSITION, HARD FOR NOTHING).
- **UFO**: credits roll up behind him (LAYOUT / ME, DECO / ALSO ME, PLAYTESTS / NOBODY), the endings of videos run along both walls (LINK IN DESCRIPTION, PART 2 AT 100 LIKES). The grid of lights is down to one row.
  **The black at the bottom was a fault**: under the shelf the two storeys share only a strip of the floor was drawn, and the lid over the storey below stayed black. The floor now goes as deep as the roof (`LOW` in music()).
- **Real GD, 2026-12-29 (home PC, commit 9290cb38): cleared on the first attempt**, 59.8 fps away from the pictures (1% low ~40, two other jobs running; a dip to ~30 fps at 79.4 s, as the crash starts, to look at again).
  Fixed from its 95 pictures, drawing only, not shot again: the UFO's floor is there as he lands (it came 0.8 s late), its walls stay whole while in view, wall words only where the whole word is in the picture (clear of
  the progress bar), wave cards where most of them shows (`FIT=1` prints how much is cut), envelope piles down to the picture's edge, letters in the halls clear of posts and walls, a cross on the narrow windows too.
  Left as it is: no red edge on the black over the way up at 53 s (on purpose, round 3), the step between the wheel's first two segments at 71 s (it is a step he jumps).
- Words came from real YouTube titles of the week (searched 2026-12-29). Player names are only used as jokes about levels (ZOINK CHALLENGE, DOGGIE WOULD DIE HERE), never as a credit or a claim that they played it.

## Round of 2026-12-27 (his notes, by voice, after playing it)
- **The story now**: a creator's messy desktop of levels gets cleaned up. Windows are UNNAMED 7, COPY OF COPY, FINAL 2; errors NOT SYNCED, NO DECO; the copy is MY LEVEL; mail PLS RATE,
  FREE STARS, SUB 4 SUB; the bin REJECTED, ATTEMPTS; the wheel is VERIFYING, sticks at 98% and starts ATTEMPT 4812; the chat is comments (FIX THE WAVE, MORE DECO); at home CLEAN UP is
  pressed and one file is left, this level. He did not want a "my first level" punch line.
- **54 s**: the two platforms before CTRL Z were solid and never drawn (the scanner's list ended before them). Drawn now; the throw is marked with arrows and the landing lit before he
  steps on the key, at both turns; the shelf between two storeys lies higher, so early jumps no longer hit it. New check: tools/airfloor.js (it finds exactly those two in the old version).
- **Dash orbs** `T.dash`; **windows leave** in eight ways `T.close(..., kinds)`; **gates** stand on the block and end under what hangs over them.
- **Flown parts have play in them**: MAIL a hall with stamps on poles, a landing on the tray (beat 76.75), a split round the FILTER (78-84), a landing at double speed (88.75); the UFO a landing
  (138.75); PAINT and the crash a short ride on a ledge; the crash's second half a hall. `line` / `air` / `split` in play(), as in tools/turnplay.js. lib/flyhand.js's imperfect hand dies nowhere.
- **Pictures**: PAINT has a clean line, colour poured in, chalk drawings on the walls and an eraser behind him; letters, bars and windows fall away behind him (`T.behind`); records and notes in
  the player; cogs, files and a light in the wheel; windows leaving trails in the crash, then only a terminal.
- 100.6 s, 121 clicks, 50k objects (44k before).
- **Real GD, 2026-12-27 (home PC, commit d0218a27): cleared on the first attempt, a steady 60 fps.** The climb at 54 s, the dash orbs, the wheel and the gates read well. Its pictures showed one
  real flaw: in the last wave (80-84 s) the red edge fell in pieces with the walls, so the line that kills broke and jumped, two blocks at 82 s. Now only what lies behind the edge falls, the red
  line stays whole and still (mail and music too). Also from them: files no longer fly across the wheel's words, the title at the end is clear of the sun. Drawing only (tools/playsame.js: SAME),
  not shot again in GD.

Evgeni picked it on 2026-12-23 out of the four samples of CONCEPTS.md round 2: "Desktop chaos", as the first of them built into a full level.
**The idea:** he is a file that got loose on somebody's computer. The mouse pointer is always a moment behind and closes each window he leaves; every
program turns him into what it handles. 100.9 s, 126 presses, eleven programs, own song: **Ablixa by garlagan (NG 547615, CC BY-NC-SA, 122 BPM)**.

Build: `node tools/desktopchaos.js --draw` (~20 s) -> `levels/gdlm_126_desktop_chaos.gdlvl` + `.planned.json`. `--vet i/n` checks every n-th press
(run 0/3, 1/3, 2/3 side by side: ~20 s). `PLAN=1` prints where each program starts.

| beat | s | program | mode | what happens |
|---|---|---|---|---|
| 0 | 0 | the desktop | cube | windows open under him, the pointer wakes up |
| 16 | 8.2 | pop-ups | cube | errors pile up: three steps and an orb, twice, as the drums do |
| 32 | 16 | PAINT | wave | he is the line being drawn; the page turns to night half way |
| 54 | 26.9 | COPYING | cube, small for the second copy | he dashes along the bar and it fills behind him; a zip file makes him small, another unpacks him |
| 72 | 35.7 | MAIL | ship | long glides between heaps of letters, a calm, then the junk mail at double speed |
| 96 | 47.5 | SCAN | spider | he is the bug the scanner looks for |
| 107 | 52.9 | UNDO (CTRL Z) | cube to ball | a key throws him back the other way, one storey up, into the TRASH |
| 129 | 63.8 | REDO | cube to UFO | and round again, up into the music player |
| 144 | 71.1 | PLEASE WAIT | cube | the segments of a loading wheel that turns under him |
| 160 | 79 | the crash | wave, 2x | the drawing's phrase again, faster, windows leaving trails |
| 176 | 86.9 | CHAT | robot | up a conversation, bubble by bubble |
| 192 | 94.8 | HOME | cube | the pointer hits RESTART; the screen folds to one line, and the morning after is quiet |

## How it is made
- `play()` in tools/desktopchaos.js: every press on the song's beats (lib/beatplan.js). `layout()`: the strip folded at UNDO and REDO (lib/foldplan.js),
  the killing edges round it, one shared shelf between two storeys. `tools/desktoplook.js` draws a program round what stands there.
- **One rule of colour: only hot pink kills.** Everything else, whatever its colour, is safe or background.
- The two turns fold three storeys over each other: only the storey he is in, and the one he is about to reach, are shown.
- **A turn is seen before it happens and asks for nothing** (the `lost` check of tools/awkward.js, after Evgeni's note of 2026-12-23 that a move or turn must
  show beforehand where play goes on): the red key throws him up, the screen's edge throws him back with a hidden pad in the air (`"pad"` while he
  flies, lib/beatplan.js), he lands on the next storey's window and the first click comes 0.8 s after the turn (it was 0.1 s). The view climbs
  `rise()` before the key, so that window is in the picture before he steps on it.
- What answers him: windows dip when landed on, open a moment before him and are closed by the pointer behind him, the copy bar fills with him,
  letters part, the scanner's frame locks on, the wheel turns, bars of the player follow the song.

## What the checks taught (all of it now in the shared tools)
- **A change of size needs its own settling time.** After a mini or big gate the plan waits until he stands on the ground (lib/beatplan.js `gate`).
- **A held button at a gate needs something to come to rest on**: `roof()` puts a ceiling pad over the spider's and the ball's gate; without it a player
  coming through with the button down flies into the edge within half a second (tools/transitions.js: 4 of 16 changes, now 0).
- **vet in shares**: each try is played only until the next presses are settled, and `part: [i, n]` takes every n-th press. 46 min became 20 s.
- Read past these in gaps.js / rules.js on a painted, folded level (looked at, false): "dull" (the drawing is flat shapes, not dressed blocks), "unseen" and
  portal skips between 52 and 64 s (the x of a folded strip runs back), "hole" at the very end, "spike top".
- **A word in a corridor is placed where it fits**, not in the middle of one x: `sayFit` tries places and sizes against the floor and roof over its whole width.
- **What kills is drawn, to the last column** (Evgeni 2026-12-24, "a showstopper in everything"; tools/airhaz.js): the last eleven bars of the music player's floor were
  left out so they would not cover the loading wheel, while their hidden saws stayed. They stand there now and fade as he lands on the wheel. The eight "on foot"
  lines airhaz still prints at 72-79 s are false: those saws and spikes are drawn on the turning wheel, which the check looks for where it was built.

## Round 3: every window is a level somebody started (Evgeni 2026-12-27, 20:23 UTC)
His words: "let's think of those as like GD levels, and inside we'll do some small sketch of GD ... an actual idea that you had"; "let's just not repeat even like twice in a row";
"some kind of a punch"; "more variety with the spikes according to the sections"; the eraser "looks terrible, so just remove it". The play is the same.
- **`tools/gdsketch.js`**: 44 small GD levels as pictures (each a play idea: a portal, a ball lane, a boss, a maze ...) in 12 palettes, about 40 GD things as icons. `book()` hands each
  idea, icon and word out once before any comes back; the build prints `SAID TWICE` when a text is drawn a second time. Test `node tests/gdsketch.js`.
- A window sunk in the dead pixels shows only a strip: under 62 units of it in sight it gets small icons instead of a level cut in half (`T.seen`).
- **The throw at UNDO has a cause**: a boxing glove comes out from under the CTRL Z key, a second one out of the panel by the wall sends him back. REDO: a pointing hand.
- Ten kinds of spike, one per program (loose pixels, a warning, torn paper, a plug, a bug, broken glass, the song's bars, an angry face, a cone ...), same hitbox, same hot pink.
- The chat is his list of comments first, each once; the older ones stand small and pale behind.

### After round 3's GD play: the jump before each climb
Round 3 cleared real GD on the first try (home PC, 2026-12-27). Its pictures showed the jump onto CTRL Z (55 s) passing half a block under the red underside of the REJECTED window, which did kill.
Now the whole window he lands on after a throw has a plain pale underside, with no hidden saws in it (`shaft.far`, `shaft.c` in tools/desktopchaos.js), and the key itself has an amber top, up arrows
on both sides of its words, a spring under it and three blinking arrows over it before he arrives. REDO the same. Fewer killers, same presses: clears in the sim, no click can be left out; not played in GD yet.

## Real GD
Cleared 2 of 2 on the first try, a steady 60 fps (2026-12-23; knowledge/labs/gdlm_concepts_runs.md "Round 5"). Not installed, not uploaded.
Played there as GDLM 125, renamed 126 the same evening (the doll house tower has 125).
**GD's own pictures showed slivers of background past the shelves between the storeys** (grid lines and window tops between the ragged pixel edge and the black behind it, 49-63 s): since then the black goes nearly to the other storey's edge, and `T.lid` lies over a storey that is not there yet. A drawing-only change: `tools/playsame.js` says both versions play tick for tick alike.
**With the new turns** (commit ccffc6d8, 2026-12-23): cleared 2 of 2 again on the first try, 60 fps, 1% low 58. Its 15 pictures of the turns are on the PC
(`local/shots/desktop126_turns`) and were only checked there for being complete; nobody has held them beside the viewer's yet.
Open: his verdict in the viewer. GD's progress bar runs back at the two turns, as in any level with mirror turns.
