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

## v3 (2026-12-14): every turn in the air, so GD's rule at a turn on a slope cannot matter

After GD run 1 (below): GD throws the cube off a 45 at some turns and not others, so v3 puts no turn where the cube touches
anything. `tools/looplab.js` defaults:
- **radius 10, shape 3,2,1** (per quarter: 3 flat, two 2:1, ONE 45, two 1:2; `--r 8` = 4,1,1): rounder than v2's (more 2:1
  pieces), the ring 84% of the view's height at zoom 0.4;
- **the 45 cell at each corner is a gap** (`--corner gap`, the default; `--corner slope` = v2): the cube leaves the 2:1,
  flies the one-cell gap, the 2900 turns it in the air, it lands on the 1:2. The drawn ring runs on over the gap, so it
  looks the same. `--check` now fails on any turn whose tick before has the cube on a surface;
- the lap toggles sit just BEFORE the left wall's turn (in that lap's channel; v2's were past it, in the next lap's channel,
  and the viewer never showed laps 2-3's spikes);
- looplab also writes `levels/lab/gdlm_loop_lab.probe.json` (each tap as press + release, a shot every 2 s).
Sim: clears 3 laps in 21.7 s with 13 taps, the SAME path with `GDLM_TURNEDGE` on and off; 0 ticks off screen; off the line
away from taps worst 0.29 block; jumps go 2.1 blocks in. Frames: lap 1 one spike a face, lap 2 doubles, lap 3 an orb jump
over a double; the lower-right quarter opens on the way out. GD run 2 = the same probe command on the new files.

## GD run 1 (2026-12-14, probe mod, the planned taps): died on lap 1 at the second turn

`node tools/probe.js play file:levels/lab/gdlm_loop_lab.gdlvl --events levels/lab/gdlm_loop_lab.probe.json --launch` (the
.probe.json = the 16 planned taps as press + release a tick later, and shots at 1 / 3 / 5 / 7.5 / 10 / 12.5 / 15 / 17.5 s).
Compared with `node tools/turnvs.js levels/lab/gdlm_loop_lab.gdlvl <attempt>` (world coordinates; probe.js diff compares the
sim's frame x, wrong once a 2900 turns it). Summary: knowledge/labs/gdlm_loop_lab_20261214-2150.json.

- **Result: death at tick 1063 (4.43 s), lap 1**, on lap 1's spike at world (720, 645) (the game logs y + 90), after 3 of the
  16 taps. The sim of the same inputs clears (17.82 s).
- **The path matches to the tick up to the turns**: runway, ramp, the ring's lower-right quarter -- gap 0-1.3 units (the
  1.3 is the log's repeated tick), one 5.4-unit blip for 8 ticks at the ramp crest (1.02 s).
- **Turn 1** (tick 696, 2.90 s, lower-right -> up the right wall): the game runs up to 9 units AHEAD of the sim along the wall
  (ticks 700-753; the sim restarts vy at 0 on the turn and is caught by the wall at tick 754, the game keeps going), then both
  are on the wall at x 945 and match again to 0.0 by tick 760. No hop on screen.
- **Turn 2** (tick 957, 3.99 s, upper-right -> along the top): **the game throws the cube inward**: vy -7.405 at the turn (the
  45-degree slope launch, 7.405), where the sim gives +5.409 (583 edit sign +1). The cube leaves the line, falls across the
  ring (gap 59 units by tick 995), lands back on the right-hand wall going the wrong way and dies on the lap-1 spike.
  So **v1's cause (1) is real in GD**: a turn with slopeEdge set fires slopeLaunch with the new gravity. The sim's
  `TURN_EDGE` (clear slopeEdge on a turn) is wrong for GD; it hid the throw instead of the level avoiding it.
- **Camera**: the static camera at zoom 0.4 holds and shows the whole ring with margin (shots at 1 s and 3 s, local only:
  local/shots/looplab/run1_t240.png, run1_t720.png). Lap 1's sets toggle in as planned (the left wall's set appears by 3 s).
- **Fix to try (v3)**: no turn where the cube is on a slope cell's launching edge -- put each 2900 where the cube rides a FLAT
  (the faces), or make the 45 run end a cell before the turn; and model GD's launch at a turn in the sim (`GDLM_TURNEDGE=0`
  as the default) so the sim dies where GD does. Turn 1 shows the game also keeps more speed through a turn than the sim.

## GD run 2 (2026-12-15, v3: every turn in the air, radius 10): CLEARED, 3 laps

Same command as run 1 (the .probe.json from looplab: 12 taps, a shot every 2 s); `node tools/turnvs.js
levels/lab/gdlm_loop_lab.gdlvl <attempt>`; summary knowledge/labs/gdlm_loop_lab_20261214-2150.json (runs 1 and 2 grouped: under 10 min apart).

- **Cleared** on the first attempt, 5060 ticks (21.08 s); the sim clears the same taps in 21.70 s (the game's run stops at the
  end trigger, x 1045).
- **Every turn**: the turn's vy sign is right in GD at all 12 (583 edit +-1 works; the air turns avoid the slope launch).
  Gap at each turn (max in the 10 ticks before to 40 after): 8.6 / 8.9 / 3.6 / 3.8 (lap 1), 9.3 / 9.7 / 4.8 / 5.0 (lap 2),
  10.2 / 10.6 / 6.1 / 6.2 units (lap 3): the game lands a few units further along after each right-side turn, then rejoins.
- **One drift the sim lacks**: the game's vy at a turn grows by 0.216 (one tick of gravity) once a lap, at the lower-left turn:
  5.409 -> 5.625 -> 5.841 -> 6.057; the sim stays 5.409. The path gap grows with it (0-1.5 units in lap 1, 2-3 in lap 2,
  ~4.5 in lap 3) -- harmless at 3 laps, worth modelling before a longer loop (likely the edit-velocity trigger lands a tick
  later / earlier in GD than in the sim at that turn).
- **Laps and camera**: lap 2's doubles and lap 3's jump + yellow orbs toggle in on the left wall of the lap before, as planned;
  the exit opens the lower-right quarter in lap 3; zoom 0.4 static camera shows the whole ring all run. Frames (local, GD's
  art): local/shots/looplab/run2_t*.png every 2 s, sheet run2_sheet.png.

## Outside the ring (2026-12-14): an island ridden on its outside, `tools/outlooplab.js`

Evgeni after GD run 2: "we can play only inside the structure, how about outside in a circle as well?" -> GDLM outloop lab
(`node tools/outlooplab.js [--check]` -> `levels/lab/gdlm_outloop_lab.gdlvl` + `.planned.json` + `.probe.json`; test
`node tests/outlooplab.js`). The same machinery as the inside lab turned inside out:

- a solid island (radius 8, shape 4,1,1: a 4-block half flat, one 2:1, one 45, one 1:2 per quarter), hitboxes hidden, drawn as
  a disc with a lit rim on the outline's own radius; the cube runs CLOCKWISE over it, gravity always toward the centre;
- each 45 cell is cut away (a notch). The cube runs off the 2:1 slope's low end, flies over the notch, and the turn (2900)
  fires there in the air, as in v3 inside. It then lands on the next quarter's slope. Turns: top right travel down / gravity
  left (rot 90), bottom right travel left / gravity up (flipX), bottom left travel up / gravity right (rot -90), top left
  travel right / gravity down;
- the turn's place: 1.1 blocks past the notch's middle along the travel (`--turn`). Earlier (0.4-0.9) the cube turns before
  it has passed the next face's row and hits it; 1.0-1.2 clears 3 laps with NO taps for every 583 setting (`--vs`, default 0)
  and with `GDLM_TURNEDGE=0` too;
- the way in: a runway at the island's top height from x 0, the player spawned up there by the level's spawn group (header
  kA36 + a 3802 marker: no ramp from GD's ground), taken away once the cube is on top; the way out: a bridge off the top to
  the right, switched on during the last lap;
- slope pieces per quarter: GD flips a piece in its own frame BEFORE the quarter turn (steep pieces: TR rot 90, TL rot 90 +
  flipY, BR rot 90 + flipX, BL rot 90 + both); the first try had TL / BR swapped and the cube died on the 1:2 slope.

Sim (2026-12-14): clears 3 laps in 21.2 s with 18 taps, windows 83-296 ms; whole island on one static screen at zoom 0.4
(71% of the view's height); off the line away from taps worst 0.59 block (the hop across each notch and the small launch
off each uphill slope's top); no turn on a surface. Frame sheet: /mnt/project-files/loop/outloop_v1_frames.png. Not run in
GD yet (LABS.md row).

### GD run 1 (outside, 2026-12-15, laptop, attempt 285): GD ended the level early; then rounder (v2)

- GD and the sim agree to the tick (the spawn group put the cube on the runway; 2 taps on time) until tick 644 (2.68 s):
  GD freezes the cube on the top-right corner slope at x 834.8 and calls level complete at tick 885. Cause: the **end
  trigger (3600) fires ~335-395 units BEFORE its x in GD** (here 3600 at x 1230 -> frozen at 835; the inside lab too:
  complete at x 1045 with its 3600 at 1380, where the exit was already past the ring, so it looked right). The sim fires it
  at its x. Rule for now: put the 3600 far past any play (outside lab v2: on the exit bridge, 28 blocks right of the island).
  The exact rule (player x + half a view? the static camera?) is open; model it in lib/physics.js once a lab measures it.
- Evgeni on the picture: "its not circle" (radius 8, shape 4,1,1: an 8-block flat a side reads as a rounded square). v2 is a
  proper 16-gon: **radius 10, shape 2,2,2** (per quarter a 2-block half flat, two 2:1, a two-cell 45 notch, two 1:2: sides
  4 / 4.5 / 2.8 / 4.5 blocks), turns 1.4 past the notch's middle (`--turn`; 0.6-1.2 need taps at the corners, 1.4 none).
  Island 86% of the view's height at zoom 0.4. Each lap adds a spike on the 2:1 slope before every corner: a single, a
  double, a triple (u 3 / 2.6+3.2 / 2.6+3.2+3.8); the landing zone after a turn holds no spike until ~1.5 past the flat's
  middle (spikes at u -1..1 die or get 11-tick windows). Sim: clears 3 laps in 24.3 s, 12 taps, windows 48-74 ticks, off the
  line worst 0.57 block (the hop over each notch), no turn on a surface; OK with `GDLM_TURNEDGE=0` too.
- GD run 2 (v2, 2026-12-15): the cube died on GD's ground: the island's bottom was 3 blocks up and the hops off its
  underside came down to y ~11. The sim does not kill there. Fix: the island's bottom 8 blocks up (CY 18, lowest route point
  y 161), and --check now fails a route that comes under y 60.
- The inside lab can be just as round: `node tools/looplab.js --shape 2,2,2 --turnh 0.5` clears 3 laps (worst 0.60 off the
  line, over its 0.5 bar); not switched yet.

### Outside lab in GD (probe runs, 2026-12-14)

- **v1** (r 8, 4,1,1): GD ended the level at tick 644 (2.68 s) in lap 1, the cube frozen on the top-right corner at x 834.8,
  GD's level complete at tick 885; the sim clears 3 laps. GD's 3600 fired ~400 units before its x (1230). Also: the island
  read as a rounded square (Evgeni: "its not circle").
- **v2** (r 10, 2,2,2, 3600 on the exit bridge; round now): **died at tick 1283 (5.35 s), lap 1**, under the island
  (bottom-left), x 564.6, y 14.8 over GD's ground, object -1 = GD's own ground: upside down under the island, the cube jumps
  off its bottom face (tap at 1243) down onto GD's ground and dies with vy -2.76 (frame). The sim lives there (y 16.8):
  its upside-down-on-the-ground death cut (vy -4, a guess) is too lenient -- GD killed a -2.76 touch. Fix: raise the island so
  its bottom is 3+ blocks over the ground (or hide the ground lower); the sim cut wants lowering to match. Game vs sim along
  the way: within 1.3-10.6 units; turn 1 vy equal (-0.216), turn 2 game 0.648 vs sim 0.216 (+2 gravity ticks; the inside lab
  added 0.216 once a lap). Frame: local/shots/looplab/out2_t1200.png. Summaries knowledge/labs/gdlm_outloop_lab_*.json.

- **v3** (island 5 blocks higher): **CLEARED, 3 laps** (attempt 1; GD's level complete at tick 5567). GD froze the cube for the
  end at tick 5325 (22.19 s), x 1433.1 on the exit bridge -- 367 units before the 3600 (x 1800); the sim reaches 1742 at that
  tick. So GD's 3600 fires early every time: v1 395 units, this run 367, the inside lab 335 (x 1045 vs 1380) -- not measured
  why yet; place it ~400+ units past where the level should end, or test it in a lab. Game vs sim along the way: within 1.8-5.4
  units at 4 / 8 / 12 / 20 s, the worst 27.7 at 16 s (lap 3, after turn 10), rejoining. vy at the turns, game / sim:
  -0.216/-0.216, 0.648/0.216, 1.08/0.216, 8.429/-0.216, -8.645/-0.216, 0.216/0.216, 0.648/0.216, -1.08/-0.216, 0/-0.216,
  1.944/0.216, 0.648/0.216, -0.648/-0.216: the game is a few gravity ticks off at most turns (by 0.216 steps, never in a
  pattern), and at turns 4 and 5 the cube is mid-jump in GD (|vy| 8.4-8.6, a tap one turn earlier or later in its arc), still
  landing. Laps 2-3 spikes (doubles, triples) in place; frames local/shots/looplab/out3_t*.png, sheet out3_sheet.png.

- **v4** (hazards at every angle: notch saws at the 4 diagonals, slope spikes and saws): **died at tick 1367 (5.70 s), lap 1**, on
  the bottom-left notch saw (1707 at 451, 331 world), cube at 455.5, 303.0, just before turn 3. The sim lives (closest pass
  33.4). Closest pass to each notch saw, game / sim: top-right 29.5 / 33.4, bottom-right 29.4 / 33.4, bottom-left 28.4 / 33.4
  (died): GD passes ~4-5 units closer at every notch (its few-gravity-tick drift at the turns), and the sim's margin over the
  kill distance (~29 by this run: 29.4 lived, 28.4 died) is only ~4 units. The slope saws passed at 12.0 in both (on their
  line, timed by the plan). Turns: 1 -0.216 / -0.216, 2 0.648 / 0.216. Fix: notch saws 8-10+ units further out (or smaller),
  so GD's drift fits. Frames out4_t240 / 720 / 1200.png, sheet out4_sheet.png.

## Off the four axes: where gameplay can go round a ring

Evgeni: "how good is our circle if we place the gameplay not exaclty on those 0 90 180 ..". GD points gravity 4 ways, so a
round ring is flats (the 4 axes), 2:1 slopes (~27 degrees off) and the 45 corners, which are the turn gaps. Measured in both
labs' sims (spikes turned to the slope, `spikeAt`):

- **The 2:1 slope BEFORE a corner works** (inside: u +4 on R 10, windows ~210 ms; outside: u +4.4 on R 8, 70 ticks): a
  spike there is jumped like on a flat. Lap 3 of the outside lab has one.
- **The slope AFTER a corner is the landing zone**: a spike there sits where the cube lands from the turn (inside u -4 /
  -4.5: windows of 6 ticks or a death; outside u -4.2 to -5: dies on the landing or a jump carries the cube into the next
  notch). Keep it empty, or put a breather there.
- **Right at the corner (45)**: the turn itself; nothing solid. Orbs or saws in the air there are untested.
- **Jumps that carry over a corner break the turn** (the cube turns high and falls into the notch): hazards on the outside's
  downhill end at u 5 fail. Leave ~1 block before each notch free.
- So per face: the flat + the slope before the corner hold the play, about 3/4 of the ring. Smaller angles than 27 degrees
  are only drawn (deco over the hidden hitboxes, as the rim already is).

## The lap gimmick, as a section type

Evgeni 2026-12-14: "I like that lap idea in a circle as a gimmic, lets also have that idea somewhere. in each lap the
gameplay is added (more spikes, orbs, blocks, maybe completely changes)". The pattern, ready to use in a level:

- **What it is**: a ring (inside or outside) on one static screen, ridden N times (2-4), each lap its own set of items
  that fades in during the lap before (on the last face, past its last item) and fades out as the next comes; the way
  out opens on the last lap. One lap at 1x is ~7 s on R 8-10, so 3 laps = ~21 s, a song section.
- **How a lap changes**: add (lap 1 one spike a face, lap 2 a double, lap 3 a spike pair or a slope spike), or change
  (orbs instead of spikes, blocks / pillars on a face, the other side of the ring, a mode portal on a flat: ship / ball
  laps are open), a colour / palette step per lap, "LAP n/N" in the middle.
- **Rules from the labs**: every turn in the air over the 45 gap; no item in the landing zone after a corner or in the
  last block before a gap; each lap's 2900s in their own channels; items toggled in where the cube will not see them pop.
- **Where it goes in a level**: a section of its own between two normal ones (the ring's entry / exit on a runway at the
  section's door height), e.g. a drop or a loop in the song; the camera goes static at the entry and back at the exit.
  Not wired into typebuild yet (open: a `loop` section type in sectiongen with laps from the tier).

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
- Outside lab v2: run it in GD again (the same probe command on `gdlm_outloop_lab`); the 3600-early rule measured; orbs / saws in the air at the corners; a
  `loop` section type for typebuild (the lap gimmick above).
- Next: the sketch's spiral as gameplay (a smaller ring inside), other modes round the ring (ball flips, ship).


## Hazards at every angle (outside v4, 2026-12-15)

Evgeni 12-15: "can we make the radial play bit cleaner. put some hazards/blocks in many angles along the play so we know it looks
fine". The angle sweep (`node tools/outlooplab.js --check --laps 1 --faces f --plan '[[u]]'`, one spike on one face, u along the
face from its middle, the 2:1 slopes at |u| 2..6, the 45 notch past 6):
- u -4 .. -1.5 and 1 .. 4.5: a spike holds on every face (one tap each).
- u -6 .. -4.5: the cube lands there after the turn: dies on 3 of 4 faces.
- u -1 .. 0.5: dies on the right side only (the cube lands later there); the other faces take it.
- u 5+: the tap to clear it lands the cube's turn on a surface.
- the notch (45 deg): a saw sticking out up to 0.55 block is passed in the air during the turn, no tap (0.6 kills).
v4 default plan: a small saw (1707) in every notch (0.35 out), a spike before each corner, lap 2 + a saw on the slope after the
landing, lap 3 a double spike before the corner: hazards every ~30 deg round the ring by lap 3; 20 taps, the tightest window
39 ticks (162 ms, the saw right after a landing). Items: number = spike, `s<u>@h` saw, `n@h` notch saw, `o<u>@h` orb.
Risk in GD: the notch saw and the post-landing saw sit where GD's turn vy differs from the sim (GD run 3: 1-8 gravity ticks).

### v5 (2026-12-15): no corner saws
GD run 4 died on the bottom-left notch saw (GD passes 4-5 units closer; its turns fire 1-3 ticks earlier than the sim's), and
Evgeni: "the jumps over saws look wierd there is no jump animation" (the notch saws were glided over, no tap). GD's logs
(knowledge/labs/turn_vy_gd.md) show a 2900 SETS vy (583 x travel speed), whatever it was: no jump carries across a corner, and
`tools/outlooplab.js` with a spike at the slope's end plus a notch saw has no single tap that clears both (swept every tick,
turn 0-1.4, 583 +-0.8). Corner hops from 583 alone stay under 0.6 block. So v5 keeps hazards on the faces only (u -4 .. -1.5 and
1 .. 4.5), each a real tap jump. 2026-12-23: the post-landing saw moved from u -3 to -4 (since the slope rules of 12-20 .. 12-22 lap 3
had no tap through at -3); 20 taps, tightest 42 ms (that saw on the bottom and left faces). Open ideas: a camera that turns with the cube (the island spins under it), corners as ramps.

## Real movement, round two: the wave lap (2026-12-15)

Evgeni 12-15: keep real movement ("i want to experiment with how to make more non linear gameplay"), use zoom / rotate / scale /
move freely to sell the circle; the turning-world version (the ring turns under the cube, the camera turns with it so the ring
stands still on screen) stays queued as experiment 5. Experiments in order: 1 wave lap, 2 ship / UFO lap in a ring corridor,
3 corner ramps for the cube, 4 the lap gimmick changing mode each lap, 5 the turning world.

`tools/waveringlab.js [--check]` -> GDLM wavering lab (test `node tests/waveringlab.js`): a free-mode wave (111, no band, as Dash)
flies 3 laps clockwise in a round corridor of spikes, an outer ring pointing in and an inner ring pointing out (radius 7 / 12, about
a block apart: hazards at every angle round the circle); the island is deco only. Turns (2900) on the diagonals, gravity to the
centre, a lap's four in their own channels. Why the wave: its 45 degree legs read the same on every side after a quarter turn, and
it never lands, so no slope rule and no corner snap. Lap 2 adds saw pinches on the four axes, lap 3 the other side plus four in
the middle of the lane between the axes. The route is flown by a lane-keeping hand (hold under its lane, let go over it, the lane
leaning away from a saw), 88 holds; sim 22.2 s, 3 laps, nothing off screen. v1 frames: /mnt/project-files/loop/wavering_v1_frames.png.
Gotchas: the wave portal must sit past the runway's end (a wave started on a block with no D tile dies on its face); a lap's
next saws come in only after the lap's last saw (they were toggled in before the 180 degree pinch and the hand flew into them).
Not in GD yet: does GD keep a free-mode wave unbanded through the turns (the sim ends the band at a turn).

### The ship lap (experiment 2, 2026-12-15)

`node tools/waveringlab.js --mode ship` -> GDLM shipring lab: the same ring flown by a ship, and its path comes out almost
round (the ship carries its speed through the quarters, so the 4-way gravity hardly shows). Sim: clears 3 laps, 22.5 s, 103 holds.
What it needed: each 2900 gives an outward kick (169 / 583 = 0.6 x the travel speed; a face's start points the travel inward,
and the ship hit the inner ring before it could climb); the hand looks 0.15 s ahead; lap 3's between-axis saws sit by the walls,
each on the same side as the axis saw it pairs with (a ship cannot cross a 3-block lane in 30 degrees). Frames:
/mnt/project-files/loop/shipring_v1_frames.png. `--mode ufo` does not clear yet: a flap climbs ~1.5 blocks, too much for a
3-block lane with sideways gravity near the diagonals (a wider ring or a mini UFO next).

### Corner hops for the cube (experiment 3, 2026-12-15)

Evgeni on the cube laps: "the jumps over saws look weird there is no jump animation ... you are jumping like an actual jumpy
object on earth would look from far". GD's 2900 SETS vy at a turn (knowledge/labs/turn_vy_gd.md), so a tap jump cannot carry
over a corner; instead the TURN itself is the jump: `node tools/outlooplab.js --hop 2` gives every turn 583 = +-2 outward
(vy 10.8, about a cube jump's 11.18), so the cube runs off the 2:1 slope's low end and arcs over the corner onto the next
face, with no press. That arc clears a saw in each notch on its own (`n@0.5`), and the taps stay on the faces, never across a
turn. Built: `--hop 2 --plan '[["n@0.5"],["n@0.5",2.5],["n@0.5",2.5,3.1]]' --name "GDLM hoploop lab" --out
levels/lab/gdlm_hoploop_lab.gdlvl` -> sim clears 3 laps, 8 taps of 246 ms and more (lap 1 none: only the corner hops), lowest y 161 (2026-12-23: new items, the
old ones had no tap through on today's slope rules). The off-line
measure skips a hop's arc (turn to landing). Kick 2.5 also clears; 1 is a small lift. Not in GD yet: GD fires a turn 1-3 ticks
early, which with a fixed kick only moves the arc a little (the vy is set, not added).

## The planet lab: turn the world, not the cube (2026-12-15), `tools/planetlab.js`

Why: on the ring labs he saw "the player dies in the circle and the jumps look bad and uneven across all angles", and wants the
round play "very close to what i sketched" (his "cirlce movement" sketch: a planet, structures sticking out of it, the path
round its outside). The death in the viewer was the hop lap put with no route (no presses: dies at the first saw). The uneven
jumps are the ring itself: GD points gravity 4 ways only, so on a diagonal face a jump goes along an axis, not straight out,
and every corner turn launches or kicks the cube. No ring of 2900 turns can fix that.

His own idea (12-15: "the circle is rotating under the cube ... the camera is rotating from the middle") does:
- the real play is a straight line at y F = 660 (above GD's camera floor: at zoom 0.4 the view's centre can't go under y 307),
  invisible floor and hazards, plain cube jumps at 1x;
- a drawn planet, radius RR = 1500 / 2 pi (one lap = 50 blocks = 4.81 s), carries a copy of every obstacle "rolled" onto it:
  (x, y) on the line -> angle pi/2 - (x - X0) / RR, radius RR + (y - F), turned to point outward;
- the planet (and its centre C, and the stars) is locked to the player's x (901 key 58), so C stays under the cube; the planet
  turns about C counterclockwise at v / RR (one 1346 for the run), so what is under the cube is what the line has there;
- a chain of static cameras (1914, one every 0.5 s, linear) keeps C in the middle of the view at zoom 0.4, and camera rotate
  (2015) turns the view by the planet's angle: on screen the planet stands still and the cube runs round it clockwise, every
  jump straight out from the planet, the same at every angle; the stars wheel by;
- laps: 4, each its own obstacles (spikes; his stepped teeth; an arch with a spike on top and an orb over a spike row; all
  of it), the copies faded in half a lap ahead (on the far side) and out half a lap after, in 8 bins a lap;
- every trigger that must agree (lock, rotate, 2015, the camera chain) sits at X0 + 15: GD fires at the player's front edge.
- Steps stay 1 high: rim 8 + a step + a jump (+ an orb) must stay inside the view's half height (13.3 blocks) at every angle.

Sim: clears 4 laps, 24 taps, highest point 12.8 blocks from the centre. Viewer: lib/scene.js now draws 2015 (the view turned
about its centre, culling by the view's circle, no straight route line under a turned view); a page rebuild + republish shows it.
The viewer's lock / rotate (lib/vfx.js) fire at the player's centre, its 2015 (lib/look.js) at the front edge, so in the viewer
the planet sits ~3.6 degrees behind the view; GD fires both alike.

Open, for its GD run (his "go"): the sign of 2015 in GD (the viewer: + = the world clockwise on screen; if GD turns the other
way the planet spins twice as fast instead of standing still: flip key 68); does a 1346 about a centre a lock carries stay
exact over 24 s; does the 1914 chain pan smoothly at 0.5 s steps. His sketch runs counterclockwise: a mirror portal would turn
it round. Next: per-lap mode changes (ship / ball laps are as easy here: the line is straight), deco on the planet.

### Planet lab in GD, and his verdict (2026-12-15)
- GD run 1 (laptop, his "go"): CLEARED 23.5 s, within 1.3 units of the sim; the planet STANDS STILL (2015 + degrees cancels a 1346 - degrees turn, same sign as the viewer), centre within 1 px in 18 of 21 shots; two ~9 px jerks (4 s, 8 s: likely the 1914 chain); the first ~2.5 s the camera is still turning in. Numbers: knowledge/labs/gdlm_ring_labs_gd_20261215.md.
- His verdict: wave / ship rings "a bit glitchy", the off-axis tricks at set angles not great; "the last cube looks more decent": **focus on the cube planet** and build something consistent from it.
- His "the last lap hits the spikes": past lap 4 the line ran on 30 blocks with lap 4's items never faded, so they rolled round under the cube again. Fixed: every lap fades out half a lap after, TAIL 10 blocks.
- The viewer drew every x trigger 15 units late (lib/vfx.js fired at x; GD fires at the front edge, x - 15, as lib/look.js): fixed, so the drawn planet no longer lags ~3.6 deg behind the view.
- v3 (12-15): a 1.3 s run-up under a black cover (GD parks the camera ~0.65 s on a first attempt and drops camera triggers fired then: the static camera and zoom fire again, instant, at 0.8 s; the cover fades out as the turn starts at X0); the 1914 chain steps every 0.25 s (was 0.5) against the two ~9 px jerks. Not in GD yet.
- v4 (12-15, his notes "deco spinning exactly at my speed ... keep bg empty", "the circle spins a bit until it ends up in the middle", "that initial transition from the base gameplay"): stars off (`--stars` brings them back), no run-up (spawn 15, the turn at 90 as v1), a black cover over the first 0.55-0.85 s while GD's camera is parked, the zoom re-fired at 0.8 s; the 0.25 s camera chain picks the view up after the park. Viewer: centred from the first frame.
- v5 (12-15): the black cover is off by default (his standing rule: start plainly at play height, no blackout; `--cover` brings it back); GD run will show how the parked first ~0.8 s looks.
- GD start camera (12-15 probe log, knowledge/labs/gdlm_planet_lab_startcam_20261215.json, tools/probecam.js): the player starts at x 0 (a spawn group sets y only); GD's camera never shows x < 15, so at zoom 0.4 the view's centre sits at 669 (half view 654) till the player gets there (~2.1 s), then follows (cam x = player x - 654); y and zoom set by tick 9, offsets 0. The view turned about the screen's middle with the planet 650 units left of it made the planet circle the screen: his "spins / drops from up".
- v6 (12-15, his card's first option pending): the view's turn (2015) starts at x 669; before it the planet rolls under the cube (cube on top, planet spinning) and slides in from the left in GD (the viewer does not clamp the camera's x yet).
- Planet hop (12-15 his "can we dash into another planet and continue from there ... smoothly transitioning"): `tools/planetlab.js --hop` -> GDLM planet hop lab. Planet A (laps 1-2 + a short third) lets go on whole view laps, so the view is upright as the cube reaches A's top; a green dash orb there (drawn on A, it comes round to the top with it), an 18-block gap (hidden spikes under it), held across; one eased static camera pans from A (now resting) to B's centre for the length of the dash; a hidden S block on B's top ends the dash; then B (warm colours, laps 3-4) locks, turns, and the view turns again (2015 is an absolute angle, so its target goes on from A's). Sim: clears, 26 taps + 1 dash, 26 s. Not in GD yet.
- Planet hop v2 (12-15 his "we need the dash animation and icon", "dash a bit further", "3 of those dashes, a bit less gameplay on each planet"): 4 planets (blue, red, violet, green), about a lap each, 3 dashes over 26-block gaps (2.8 s each); GD's own dash orb shown in the last 2.5 blocks before it (the drawn copy rides the planet till then); the viewer draws a dash flame (lib/look.js drawPlayer, s.dashing). Sim: clears in 32 s, 26 taps + 3 dashes.

### Planet hop v3 (12-15): the runway start and the camera-rotate edge
- His notes on the hop lab: "in the beginning i am static and the planet rotates, the planet starts rotating only after a second or so",
  and "the planets do like 5 degree rotation after i land".
- Start: GD's camera never shows x < 15, so at zoom 0.4 the view's centre can't be left of 669. The first planet now sits there
  (its top at x 669): the cube runs in on a straight plank at play height (faded just before the turn starts), and the planet, its
  lock and the view's turn all start together on its top. A zoom-in start was tried and dropped: centred on the planet's centre, the
  cube is out of a close view.
- The 5 deg: the 12-15 probe log shows a camera rotate (2015) at x 105 starting with the player's CENTRE at 105, while the planet's
  rotate at O + 15 fires by the front edge (centre O). So each planet turned 15 units (3.6 deg) alone first. The 2015 now sits at O;
  lib/look.js fires 2015 by the centre. Unchecked: whether 1914 / 1913 camera triggers fire by the centre too.
- Hop planet A is one lap now (the view turns from its start). Each planet has a hidden watched marker (group 90 + i) so the next probe
  run logs the planet's turn beside the camera's angle.
- GD run of v3 (12-15, laptop, knowledge/labs/gdlm_planet_hop_v3_20261215.json, tools/planetvs.js): cleared, sim matches. The planet
  started turning 12 ticks after the camera: GD fires the lock / rotate (and 1914 / 2015) when the player's CENTRE reaches them, so
  O + 15 was 15 units late, the planet 4 deg behind the view all turn long. v4: lock, rotate, camera rotate and the camera chain all
  at the centre x; lib/vfx.js fires x triggers by the centre again (PR 750's front edge was a guess). The pan between planets is
  linear (an eased pan came to rest, then the follow jumped to the player's speed).
- GD run of v4 (12-15, laptop, knowledge/labs/gdlm_planet_hop_v4_20261215.json): cleared, sim matches. Planet and camera now turn
  together within one log row (4 ticks), but GD still moves the planet 2-3 ticks after it applies the camera rotate: planet minus
  camera angle 0.62 deg on planet 1 (against its centre group 30), ~0.3-1.0 deg on planets 2-4 (centre taken at player x). His
  note: "still a tint correction, like 1 2 degrees ... in each of the planets on arrival"; "in gdviewer looks ok". So the viewer
  does not model this 2-3 tick order (the rotate / lock applied after 2015 in GD). Planets 2-4: camera x steady (+5.19-5.20 per 4
  ticks). Planet 1: camera x parked at 29 until the turn starts, then +5.19 at once (GD's start camera). Next: the planet's rotate
  ~3 ticks (0.2 block) ahead of the 2015, checked by `tools/planetvs.js` (planet - camera angle 0.0 from the first tick).
- The trigger order, measured (12-15, GDLM order lab, LABS.md, knowledge/labs/gdlm_order_lab_20261215.json): a 2015 turns the
  view from the tick the player's centre reaches its x; a 1346 rotate takes its first step 2 ticks later, whatever the string
  order and also spawn-fired; 901 moves and locks step once a frame (4 ticks). So the planet's 2-tick lag is GD's rule for 1346,
  to be modelled in lib/vfx.js / lib/physics.js (a 1346 starts 2 ticks after it fires), not nudged per level.
- Planet hop v5 (12-15): the order lab's rule (GD makes a rotate's first step 2 ticks after it fires; a camera rotate, zoom
  and static camera move on the firing tick) is now in the sim and the viewer (lib/physics.js `ROT_LAG`, lib/vfx.js `ROTLAG`,
  `GDLM_ROTLAG=<ticks>`), and planetlab places each planet's rotate `GD.ROT_LAG` ticks before O from it, so the planet turns
  with the view from O in GD too (v4: 0.6 deg behind at every arrival, his "1-2 degree correction"). Routecheck over the 77
  committed levels with rotates: the same 9 broken with the lag on and off (none newly broken).
- GD run of v5 (12-15, laptop, PR 761: the rotate 2 ticks before O by the order lab's rule; knowledge/labs/gdlm_planet_hop_v5_20261215.json):
  cleared, sim matches; on all 4 planets the marker's rotation and the camera angle start on the same tick (520, 2320, 4124,
  5924) and camera turn + planet turn stays 0.00 deg on every logged row. The arrival tilt is gone in GD.
- Planet hop v6 (12-15, his "dash to another planet from an angle ... to the bottom, or to the top or to anywhere, and
  continue on that planet from the same orientation"): `--angles a,b,c` (default 90,180,270): planet i lets go a_i degrees past
  its top, clockwise on screen (its lap that much longer). The view keeps its angle over the dash, so the next planet lies
  that way and the cube lands on it at the same screen angle and runs on tilted. Angles add up: 90 + 180 + 270 = the last planet
  upside down. `--angles 0,0,0` = v5. Sim clears, 39.3 s.
- Planet hop v7 (12-15, his "force the dash all the way, so you cant skip or release anywhere otherwise you will die"): the
  gap's hidden spikes sit right under the line (top 9 under the cube's feet, was 60): no press at the orb or a release anywhere
  dies at once; only a release within ~20 units of the next planet's floor lives (`node tools/dashforce.js <level>` checks
  every dash). Drawn dash orbs are GD's 1704, No Touch (v6.1, his "looks like a green circle until you press it").

**Planet hop, forced dash, GD run (2026-12-15 17:02Z, main 32369aa8).** Hands off: clears, GD = sim on x / y / vy every
tick through dash 1 (8.150 -> 10.958 s) and the landing; the y 795 hops at 11.7 / 12.2 s are the raised rim, planned. The
"glitch" is the camera: its turn stops dead (75 deg/s -> 0 in one tick, n1961) as the dash starts and restarts at full rate in
one tick at n2608, 0.096 s BEFORE the dash ends (planet 2's rotate fires at its centre x while still dashing). On screen the
planet stops sliding and the cube starts running down its side in the same tick, and the dash meets planet 2 tangentially
(no fall onto it). knowledge/labs/gdlm_planet_hop_forced_20261215.json.

**Planet orbit lab (12-15, after that run).** `node tools/planetlab.js --hop --orbit` -> GDLM planet orbit lab: the view keeps
turning at the same rate across each dash gap (one 2015 from a planet's O to the next planet's O), so on screen the cube never
stops going round the screen centre; the planet left behind drifts away turning and the next one comes in under the cube and
settles. Nothing changes speed in one tick. Gameplay, presses and the forced dash are the same as the hop lab. Viewer only, not
in GD yet; the plain hop lab is kept to compare.

## Rainbow planets (12-15, `tools/planetlab.js --rainbow [--orbit]`)

His ask (12-15): hold every dash all the way, dash orbs that look like dash orbs, planets in rainbow order, a reverse stretch
off clouds a bit outside a planet, and killing clouds round each dash that blend the two planets' colours.
- 7 planets red .. violet, a lap each (rows: laps 1, 2, reverse 1, 3, 4, reverse 2, 4), dashes off at 0 / 90 / 0 / 180 / 0 / 270 deg.
  Each planet's steps, spikes, rim and disc in its hue (channels 800 + 20 i + 1..10).
- Reverse laps (plan items g / c / h / n): a yellow gravity portal up to a cloud ceiling CH = 4 blocks over the floor (hidden
  solid blocks drawn as puffs), spikes hanging from it, a blue portal back down. Fits the view (12.76 of 13.33 blocks).
- Dash tunnels: puffs under and over the dash line, colour stepped A -> B over 5 channels (935+), hidden hanging spikes over
  the corridor; faded in as the cube nears the orb and out after it lands (left in, they would swing round with the view).
- Hold all the way: the gap's hidden spikes sit with their hitbox top 3 under the dash line, so a release falls onto one at once;
  `tools/dashforce.js` (reads exact-tick planned.json pairs now): a release only lives within ~20 units of the next floor
  (the 30-wide cube lands on its corner), every earlier release and every skip dies.
- The workbench viewer draws dash orbs (1704 / 1751) as dash orbs: a toothed ring with a double chevron and dash lines
  (lib/scene.js), not the plain ring every orb had.
- Sim: clears 61.8 s, 40 taps, 6 dashes. Not in GD yet.

**Rainbow planets in GD (12-15 17:32Z, laptop, main 894e5394).** Both labs clear on the first attempt, GD = sim on x / y every
tick; the reverse laps flip at 19.40 / 21.32 s and 44.34 / 46.46 s as in the sim; dash 1 let go at half its hold dies 11 ticks
later on the hidden gap spike, same tick as the sim. Tunnels show and fade, but swing round with the view while fading. The
non-orbit lab still stops / restarts the camera turn in one tick round each dash; the orbit lab keeps it steady.
knowledge/labs/gdlm_rainbow_planets_20261215.json.

### Rainbow planets v2 (12-15 evening, his notes)
- Inside each planet: 7 rings red (outside) .. violet (centre), soft (74% sky) but the planet's own ring, which is lit, outlined
  by dotted rings and has a dot pattern, turning against the planet at 30 deg/s (group 420 + planet).
- Our own sky: opaque 150-unit tiles (B5, channel 990) over every view the turning camera can show, so GD's spinning default
  background never shows (his "remove the background deco ... put everything on our own").
- Soft radial clouds (B4, channels 992 + planet) round each planet, behind the play, turned at 0.8 of the planet's turn: on
  screen they drift the cube's way at a fifth of its speed (his "spinning, but pretty slowly ... not as fast as the player").
- Richer clouds: mixed lump sizes, a darker belly, lit caps (channel 991), sparkles; tunnels use 3 colour steps (TUNK 3).
- The start is a dash too: a dash orb right after the spawn and a white-to-red cloud tunnel onto the red planet (no runway),
  so the level has 7 dashes (his "gliding on the clouds ... a fitting entrance").
- The labs carry the song (k45 1072970). Song sketch for his layout: sketch board doc "rainbowroad_song" (bars, sections,
  planets, 7 dash holds of ~2.8 s each ending on a section change: 13, 39, 55, 69, 82, 103, 122 s).
- v3 (his reference pictures: soft cumulus, rainbow arcs, starry pastel skies; "deco on the level of these pictures, detail,
  lighting"): round each planet, all radial so the view's turn never shows: a 9-step tinted sky gradient (982 + planet, HSV
  steps), a rainbow aura ring just outside the play (opaque discs 700-706), the planet's own blending glow (710 + planet),
  shaded cumulus banks (planetlab `cumulus()`: flat dark base, billowing body, lit caps; one channel 992 + planet with HSV
  tones), 110 stars with sparkle crosses. All in the planet's slow cloud group (fades with it). ~11k objects.
- v4 (his 12-15 18:04 notes): planet insides = a rainbow swirl (7 spiral arms of discs, own colour vivid + edged, others
  softer, turning 55 deg/s on screen); own colour strongest in the aura (HSV); tunnels rebuilt as shaded cumulus banks
  (lit tops just under the dash line, flat base as the ceiling); each planet fades out (its whole group) 0.45 s as its dash
  starts; the last planet dashes too, through rainbow ribbons (channels 730-737) to the end (FIN, 900 units; 3600 at
  FIN + 420); the entrance is a HANDS-FREE glide on the line through the cloud tunnel (his "no inputs until we reach the
  planet"): no orb, no spikes. 6 planet dashes + the final one = 7 holds.
- v4.1 (his 12-15 GD look: "we still have white clouds"): every cloud in its planet's colour (light = hue + 28% white; caps tinted; entrance clouds red).
- SONG (12-15 his card pick, replacing "the sun will shine"): "Wishful" by AeronMusic, NG 664389, 118 BPM, 2:33. Plan (sketch
  board doc rainbowroad_song v3): glide 0-2.1, red 2.1-27.7, orange -44.9, yellow -61.2, green -74.4, blue -108.8 (calm break
  97.7 then the dash into the drop), indigo -125.6, violet -150, final rainbow dash 150-152.8. Labs carry k45 664389.
- v4.2 (his 12-15 evening notes: "patterns inside the planets different at every planet", "spikes ... strong outlines ... otherwise
  pretty hidden", "the rainbow behind a bit softer", clouds in the planet's colour): each planet its own inside (INSIDES: swirl,
  bead rings, flower petals, star rays, honeycomb sectors, galaxy, wavy rings; every other one turning the other way), every
  spike (and hanging spike) over a light copy 1.35x its size (channel 989), the aura rings 74% sky (were 62%) and the planet's
  own ring x1.1 / x1.3 (was x1.4 / x1.9), the reverse ceilings' lit caps in the planet's tint. Gameplay unchanged.
- Even skeleton (his 12-15 evening "cut evenly towards all the planets ... just with the dashes without any gameplay ... then I'll
  add the layout"): `node tools/planetlab.js --rainbow --orbit --even 85 --out levels/lab/gdlm_rainbow_planets_even_lab.gdlvl
  --name "GDLM rainbow planets even"`: no obstacles; entrance 2.1 s (the camera's left clamp sets it), 7 planets of 8.85 s each
  (each lets go wherever its time ends: any angle), 6 dashes 2.8 s, the final dash 3 s to the end; clears at 85.2 s with 0 taps,
  7 dash holds (11.1, 22.7, 34.4, 46.0, 57.7, 69.3, 81.0 s). `--even <s>` sets the total; dashes need no song spot.
- v4.3 (his 12-15 19:19 notes): spikes hanging from cloud ceilings get DARK rims (CHO2 761), ceiling clouds darker (yellow
  "too strong"); the middle dash (HOLE = 3, green -> blue) flies through a BLACK HOLE (planetlab `blackhole()`): a black core on
  the dash line, a rainbow accretion disc of bead rings spinning 720 deg, light streaks turning the other way, an indigo glow,
  a zoom out to 0.3 and back, and one extra full turn of the view across the gap (its own 2015, eased). Not with --even.
  Open: his "the physics there are a bit awkward" on the reverse (upside-down) laps, not pinned down yet.
- v4.4 (his "not exactly clear where the ground is" on the cloud ceilings): a solid band + lit edge line drawn along each ceiling's running surface.
- v4.5 (his 12-15 21:31: "this black hole was terrible ... I don't want more spins ... moving in a non-ultra very linear way ...
  clouds exactly the same for 5 seconds ... details crude"): black hole OFF (HOLE = -1, function kept); planet patterns turn
  in eased bursts (one a bar of Wishful, sizes 30-200 deg, both ways, rests between) instead of a steady spin; every background
  cloud bank drifts on its own (eased move, own period 2.6-4.8 s, own direction, groups 3000 + 12 planet + bank); stars twinkle
  in two out-of-step groups (3000 + 12 planet + 10/11), every 4th star an 8-point sparkle. All only while that planet is in view.
  Still open from his note: "details crude, just circles" (the patterns are bead circles).

### NEXT: build Rainbow Road from his layout (12-15 19:48, handed to a fresh thread)
His layout is drawn on the sketch board doc `rainbowroad_even` (v225 copied to specs/rainbowroad_even.sketch.json; the planet /
dash / beat strip sits under y 380 in the same doc). It has 628 freehand strokes, 6 yellow orbs, gravity portals and spider /
robot / ship / ufo / ball portals: many modes and reverse play on the planets, with the whole path marked.
His rules for it:
- NO SKIPS. Anywhere off his path must kill: a spider flip with no roof, a ball flip, a fall the wrong way in reverse, flying out.
  Every way off is sealed by hidden hazards, like sketchlevel's seal rows: on a planet, "up" is outward, so seal the band over
  the play and the line under it.
- Visuals must look good in every mode he used.
- Base: tools/planetlab.js --rainbow --orbit (v4.5: Wishful, 90 s even split, hands-free glide, 6 dashes + final rainbow dash,
  per-planet insides, drifting clouds, cloud-tunnel dashes, no black hole). The modes ride the straight invisible line that
  the planet turns under, so each mode's band must sit on that line (F = 660) and its roof at F + band.
- Read his strokes with lib/sketchink.js (boxes = blocks, red = hazards, dashed trail = path). x maps to time (sketch speed
  1 = 311.6 u/s, the same as the planet line), so his x is the line's x.

(Started over on 2026-12-29, seven different places instead of seven planets: SPECTRUM.md.)

### BUILT: Rainbow Road from his layout (12-15 ~20:15 UTC, v1/v2 in the workbench as `gdlm_rainbow_road`)
`node tools/planetlab.js --layout specs/rainbowroad_even.sketch.json [--check] [--seal 5]` -> levels/gdlm_rainbow_road.gdlvl (GDLM Rainbow Road, song 664389,
kA13 0.854 s), ~30 s a build. Pieces:
- **`lib/planetsketch.js`** reads his sketch: planets (red..violet), dashes, final dash, his path (`pathAt`), blocks / spikes / hanging spikes /
  cloud ceilings / orbs / gravity and mode portals, line x = sketch x - 266, heights (y - 5) x 0.4. Boxes touching the drawing strip count
  (they were dropped once: the yellow ball had no ceiling); a ceiling just after a gravity-up portal reaches back over it.
- **`lib/followplan.js`** plays his drawn path: greedy presses that keep the cube on the drawn height (dev ~17 units mean), a
  `GD.solveFrom` rescue where nothing keeps to it. planetlab's fit loop then fits the hand-drawn bits to the physics: an orb moved onto
  the run's arc (<= 2.5 blocks), a ceiling reached back where the flipped cube comes up.
- **No skips** (his rule): every press must be needed. A tap that changes nothing is dropped; a jump over a bare floor gets a spike under
  its highest point (one so far: red x 3225). Checked by `tools/skippress.js` (0 SKIP) and `tools/slides.js` (none).
- **Seal**: everywhere without his ceiling, hidden hanging spikes under a solid row 5 rows up (2 over his path where it climbs, never past
  6: the view ends at ~4.6 blocks over the rim at zoom 0.4); up to the dash tunnel. Flying (ship / ufo) under his clouds = spike teeth,
  drawn and real (the ship rode the indigo ceiling before). **`tools/offroute.js <level>`** checks it: from every 0.5 s, hold / let go /
  fast / slow taps, OFF when alive 0.75 s+ 2.5 blocks off the route: 0 (the one left is after the final dash, where GD's 3600 has ended it).
- Open: GD run (his go), the viewer draws the player at changing angles in shots (camera rotate), richer per-mode looks if he asks.
- **Round 2 (12-15 ~20:30, his notes):** spikes he draws side by side are ONE hazard: `lib/planetsketch.js rows()` turns a drawn row
  (feet < 45 apart, same base) into that many spikes touching, centred on the drawn row (no landing between them), so his first-cube
  orb carries the route over it (`node tests/planetsketch.js`). Entrance clouds + final rainbow were hidden: lap fade groups (BIN 300 +)
  ran into TUN 400 +; BIN is 600 and a guard throws on any clash. IN VIEW pass: an orb is lowered 15 at a time (kept while the follow
  clears) where the route goes over the view's ~4.6 blocks. Orbs drawn as GD orbs (id 36 copy, No Touch + glow); the viewer draws jump
  and dash orbs like GD's. Colour: a wave through each planet's insides once a bar, sky drifts to the next planet's hue, finale sky
  through dark rainbow tints. Less round: angular shards at varied radius inside, wavy aura rings, a ring of uneven rock teeth on the rim.
- **Round 3 (12-15 ~21:20, his viewer marks + notes, wip v5):** his marks on the built level live beside his sketch in
  `specs/rainbowroad_even.edits.json` (`drop` / `add` items in line x; planetlab applies it, the sketch stays as he drew it):
  the first spike of the red planet's row of 4 out ("remove the first one the 4"), the blue cloud 3 blocks longer (his "this
  jump is really hard": the robot's dive into the low gravity portal, now ~200 ms windows). Spikes hanging from clouds are
  black on a light rim ("yellow spikes on clouds ... just black"). Every planet's pattern runs on to the rim: an outer band of
  shards in two staggered rows over the dark rock teeth ("big space from the edge"). The final rainbow dash fills the view:
  17 wavy rainbow bands above and below the ribbons, the halves swaying against each other on every beat, a colour wave
  through them each half beat, two layers of warp streaks rushing past, the view zooming out to 0.3 and back to 0.45 as it
  lands (no spins). 0 SKIP, offroute 1 OFF after the last dash (as before), 26.8k objects.
- **Round 4 (12-15 ~21:45, his notes after playing v5 in GD, wip v6):** "all the spikes in the color of their planets", "end the
  level a bit earlier", "effects inside the clouds", "the new warping techniques slightly". Root cause of the white spikes: this
  file put deco on z 2 / 4, which are not GD layers (only -5 -3 -1 1 3 5 7 9 11); GD drew the white rims (z 2) over the planet
  bodies on B1. Now 2 -> B1 under, 4 -> B1 over (key 25 keeps the order), rims in the planet's light tint (ch 19), the line's
  hidden spikes black; `tools/zlayer.js` / rules.js "z layer" catch it (14 older lab levels still have z 2). FIN = fin.end - 750
  (clears at 88.1 s, was 89.5). Cloud banks: glints in two sets lit in turn every half beat (groups 300 + 2 planet + set) and a
  light swell on the cloud body (ch 9) every bar. Shaders (warp lab's lightest, GD only): setup 2904, a shock-wave ripple at
  every dash start, bulge 0.25 + chromatic 0.7 through the final dash, off as it lands. Checks: 0 skips, 1 OFF after the last
  dash, zlayer clean.
- **Round 5 (12-15 ~21:50, his notes after playing v6 in GD, wip v7):** the dash-start shock wave (strength 2, the warp lab's
  "lightest") was "way, way, way too strong": now strength 0.4, thickness 2, width 8. He saw no other effect: the warp lab had
  already found bulge 0.3 at radius 0 "barely shows", so the final dash now uses bulge 0.45 at radius 400 + chromatic 1.3
  (the lab's playable caps 0.5 / 1.5); cloud glints 1.1-1.8 (were 0.28-0.58, about 2 px at zoom 0.4) and the bar swell to
  50% toward white. First reverse cube (16.6 s): the cloud one block longer before the jump into the two orbs (edits.json):
  before, most of that jump's window was after the cloud's end, a press in the air that only GD's upside-down ledge bug
  allows; now the whole ~100 ms window is on the cloud. 0 SKIP, 1 OFF after the last dash, zlayer clean.
- **Round 6 (12-15 ~22:15, his notes after playing v7, wip v8):** v7's orb chain at 16.6 s was "impossible" (the fitter had
  moved his yellow orb a step right). Cause: orbs drawn at ceiling height are only touched by the box corner, and the seal over
  the gap killed just above them. Fix by design in planetlab: the seal rises 60 over every orb, and an ORB CHAINS pass lays
  each upside-down orb in a gap without a ceiling where the reference arc (from half a block before the cloud end, or the middle
  of the time spent in the previous orb's box) comes back to the orb's height, kept only while the follow still clears. Player
  windows 175 / 75 / 125 ms (v7 25 / 58 / 33). His "infinite dots ... symmetric circles look like texture bugs": the dot rings
  inside the planets are gone, replaced by a crust (ch 10 slivers to a waving coast) and 7 land masses of overlapping discs at
  uneven angles, the planet's own colour biggest with a lit coast. "Every white line rainbow": block tops and cloud undersides
  use CHRL 750-756 (non-blend, rainbow by x), planet rims CHF bands. Slight breathing warp: bulge 0.16/0.05 every 4 bars per
  planet. Open from his list: textures / patterns on the structures, more shine, small radial snow in the planets, cloud detail.
- Round 7 (12-15, v9, his "orbs still far apart ... much easier", "rectangular rainbow doesn't fit", "let go after a second", "no end signature"): the two orbs are pink (id 141) at scale 1.5, 89 units apart (yellow's dip reached the planet: ~100 ms windows); clouds 5595-6045 added (edits.json `add`, new `set` op); chain windows 229 / 238 / 254 ms. Final dash: 17-row 211 bands replaced by rainbow cloud banks (1764 discs, lit caps); hold is free 1.0 V after the last planet (FIN.rel), finish 2.0 V after; signature.js overlay (ch 680+, groups 960+) visible bottom right through the end.
- Round 8 (12-16, after he uploaded v9 as ID 154040748, his balance notes, v10): first cube, the spike before the gap now stands against the block (x 2475 -> 2535): the jump onto the block went from ~100 ms (strict) to ~300 ms. The orb over the red spikes: one block lower (drawn 108 -> 75) and the first spike of the three out (2925); in v9 that orb was out of reach (the route jumped the three spikes plain, 46 ms). Now a plain jump also clears the two spikes, so the orb is optional there (no secret way off his path: offroute as v9). Clouds: no dark band, no rainbow edge line in --layout (his "remove any lines ... the gameplay is okay now"; `--cloud-lines` = the old look). All in specs/rainbowroad_even.edits.json + tools/planetlab.js `cloudBase`.
