# Physics -- what the sim does, where each number comes from, how it is checked

`lib/physics.js` (one copy, used by the solver, the checker and the viewer) and `lib/objects.js`
(object ids). CLAUDE.md's Calibration section lists the facts checked in the user's own game;
this file is the map per mode and per trigger. Last full update 2026-11-22.

## The mismatch queue (ranked, 2026-11-26; owner: the physics thread "Fix physics mismatches with the real game")

Every known place where the sim and GD 2.2091 disagree, most harm first. "Data in hand" = settled from files we already
have (probe logs, recordings, gdsolver plans, the decompile), no game needed. "Game" = needs a run in the user's GD:
batched into ONE request to the user (announce first, his go; probe playback, no physics-changing mods). Times are not
measured unless a basis is given. Work top-down; when one is settled, move it to its mode's section with its source and
re-run `tests/tas_progress.js`, `tests/mechanics.js`, `tools/mains.js status` (a main route that breaks = top priority).

| # | mismatch | harm | evidence | how to verify | needs |
|---|---|---|---|---|---|
| ~~1~~ | ~~Ship rides ~0.5 unit low~~ FIXED 2026-11-26 by the jump snap and 32-bit x ("Jump snap, foot margin, 32-bit x"): Stereo Madness and Back On Track's plans now clear; most likely the "ship offset" was the x drift and missing stair snaps putting the ship a unit off (not proven per spot) | | | | |
| ~~2~~ | ~~One-step-late jumps~~ NOT A MISMATCH: the probe logs vy before the step's gravity; fresh jumps agree exactly (39 of 39). The real one was a jump on a button held through a landing (fixed, see "Landing jump and slopes from the probe logs") | | | | |
| 3 | ~~x jumps +1 unit at a ceiling/floor jump~~ SETTLED 2026-11-26: GD's jump snap, in the sim ("Jump snap, foot margin, 32-bit x") | Clubstep step 1285; the stitch drift | probe diff | -- | -- |
| 3b | Robot onto a rising 45-degree slope (2026-11-30, GDLM 93 v2, Evgeni's run, probe log 1796003478317): the game kept the robot flat ~7 ticks (y held, ticks 23653-23660) and launched it at vy 7.673 later; the sim climbs at once at 7.174; the game also kept vy through robot -> cube. It arrived 16-20 units off and died at 97% | any auto / route with a robot on a slope | probe log | probe frames on the log's ticks 23640-23700 (`tools/probe_frames.js`) | DONE 2026-12-21: the foot rule (flat ~7 ticks) and the launch by ride time (2x, 20 ticks: 9.207 x 20 / 24 = 7.673); "The launch off a slope" |
| 4 | Cube lands 4-21 ticks late (2026-11-26: the Stereo Madness, Polargeist and Dry Out plans now CLEAR with the snap + 10 margin; re-check the rest) | Polargeist, Dry Out, Can't Let Go, Jumper, Time Machine, Clutterfunk plans | plans | probe log of a landing-heavy main level vs `tas_why` | data in hand, else game |
| 4b | ~~**Slopes**~~ FIXED 2026-11-26 (GDLM 52's climb matches the game to 0.05 units through the top and the launch; Fingerdash's plan 295 -> 300; see "Landing jump and slopes from the probe logs"). Still unmeasured: the launch at other speeds, from a 2:1 slope in our logs, and from ship/ball | every slope | probe log | done | done |
| 4c | Slopes in other modes and frames: a mini ship against a 22-degree slope turned 90 degrees (Bloodbath 10565740 dies at block 85.5) and an upside-down dual wave sliding on the floor into a slope, put under it below the ground (Problematic 7116121, block ~321); from the demons thread, DIFFICULTY.md "Community demons" | 2 community demons | community solves | probe log of a slope lab (ship, wave, upside down, turned) | needs the game |
| 5 | Pink orb / pink pad too strong or low (2026-11-26: ToE's first parting is NOT the orb but a flipped cube pushed onto a block, see "The user's ToE / ToE2 / Hexagon Force / Deadlocked runs") | Theory of Everything 1 and 2 (lv12 33, lv18 105), lab 60 launch 0.5-0.63 vs sim 0.72, GDLM 60 33.9% | plans + lab video | probe playback of a pink-orb/pad lab: vy on the touch step | game |
| 6 | Pink pad strength unconfirmed (`sure:false`). **Yellow pad CONFIRMED 2026-11-26**: the user's "auto play area" run (probe log, 51 cube + 18 ship pad launches) gives vy 16.000 exactly, as the sim | pink-pad auto bricks | decompile only | probe playback of `levels/lab/auto_lab.gdlvl`: vy on each pink pad's step | game (same batch as 5) |
| 7 | Ship entry speed (0.5 vs 0.25 of a falling vy) (2026-11-26: ship -> UFO is 0.25, measured; cube -> ship still open) | Dry Out +64, Can't Let Go +118 blocks in plans, but user runs say no | plans vs user runs disagree | probe playback of GDLM 67 stations 9-10 (pad-thrown ship entries, no input) | game (same batch) |
| 8 | Rotated gameplay tap timing (spider taps 2-3 ticks early) | Dash (ratchet 22 at 75) | plan | tools/tas_trace.js on lv22 at the turn | data in hand |
| 9 | Clutterfunk pad on a hanging block not reached | user's clear dies 3.5% in sim | 1 run | probe playback of the route there / tas_why lv11 | data in hand, else game |
| 10 | Teleport at 45 degrees moves less than the game (2026-11-26: a portal at -53 degrees moves the FULL key 54, Deadlocked probe log; in the sim) | lab 60 | lab video | probe playback of a teleport lab | game (same batch) |
| 11 | Upside-down cube dies hitting the ground hard | GDLM 67 green orb 3 of 4 | lab video | needs the green orb's throw first: probe log of the lab | game (same batch) |
| 12 | GDLM 52 dies in game at x 10765 | one of our levels | probe playback 2026-11-25 | `probe.js result` on its log | data in hand |
| 13 | Back On Track ship ~1 block high after a slide | plan 493 | plan | probe after 1 | after 1 |
| 14 | UFO, robot, spider, swing, green orb mid-air: never checked in the user's game | 3 main routes with 33 ms UFO gaps | gdsolver's model | probe log of any main level with them (the user's own practice runs log too) | game |

Not mismatches but missing (board "missing"): mirror portal, teleport variants 2902/2064/3022, a player carried by a moving
block (Dash), item/pickup, scale, on-death, collision/area triggers, force blocks, platformer.

**The lab for this queue: GDLM 77 missing physics lab** (`tools/lab77.js` -> `specs/77_missing_physics_lab.json`, built
2026-11-27, kept for when we get to these rows). 19 stations, one question each, for the probe mod to play (the sim's
route on exact ticks, the game logged every tick): mirror portal (missing), pink pad in cube / ball / ship (6), pink orb
(5), ship entry rising / falling (7), UFO / robot / spider / swing (14), ball and ship up a 45-degree slope (4c), teleport
turned 0 / 45 / 90 (10), a block that lifts the cube (missing), the green orb throw into the ground upside down (11, last:
it may kill). Each station's note says what the sim predicts; `node tools/lab77.js --check` prints the sim's numbers per
station. Run: install it (with the user's yes), `node tools/probe.js play save:"GDLM 77 missing physics lab" --launch`,
then `probe.js result` and `tools/probe_frames.js` against the sim. Left out on purpose: teleport 3022 (2902 -> 2064 is in since 2026-11-29 as a guess: x, y = the target's centre, speed kept, grounded off; GDLM 85 checks it, LABS.md)
(unknown ids, never guessed) and turned slopes (a lab of their own).

## No jump snap after riding a slope (2026-12-20, GD-checked)
GD's jump snap pulls x toward the block a cube last landed on when it lands on the next stair block (SNAP_PAT, max 1 unit at
1x). A cube that RODE a slope keeps no such memory: GDLM 120's fixed-pick copy (GD run 2, tick 35479) runs up two 45-degree
slopes from a block, off the top onto a block level with it; the game moved 1.297 that tick, the sim snapped +1 (2.297). The one
unit grew into a ship 14 units lower than the game's 30 s later and a saw the game hit and the sim missed. Now `wasSlope` clears
the snap memory (lib/physics.js, `GDLM_SLOPESNAP=old` = the old rule); the sim then matches x at 35481 and dies where the game
did (tick 41089). Ledger row `slope-nosnap`. Open: a block landing after a slope left mid-way (jumped off) is checked since 2027-01-02: a 1:2 slope keeps the memory, a 45-degree one clears it (`GDLM_SLOPEMEM`, the table below).

## No upside-down coyote with "Fix Gravity Bug" on (2026-12-20, GD-checked)
GD's flipped "is falling" bug lets an upside-down cube that walked off a ledge jump for a few ticks (the mains, the user's
Clutterfunk runs). Our levels set "Fix Gravity Bug" (kA32,1), and there GD does NOT: GDLM 120 random tower, PC probe run
2026-12-20, tick 11515, a press 2 ticks after a flipped cube left a ledge did nothing; the sim jumped. lib/physics.js clears
the on-ground flag at once when `w.fixGrav` (`GDLM_COYOTE_FIX=0` = old). Routes that leaned on it (routecheck, old vs new,
4 of 208 levels): GDLM 120's room 6 (routefix: 10 repairs), Rainbow Road's planet build (1 repair); still dying, OPEN:
levels/lab/gdlm_rgb_dream (70.4%, spike: the laptop project's level, its route needs a re-plan), the outloop / hoploop labs
(100%, a saw past where GD's early end trigger stops them: harmless). Ball coyote with the fix on: unchecked.

## How physics is checked

| check | what it is | run |
|---|---|---|
| the user's recordings | tracked frame by frame (`tools/track.py`), real frame times | `node tests/jump_video.js`, `node tests/modes_video.js` |
| real-game plans | gdsolver's input plans that clear each official level in GD 2.2, played through the sim; where we die and the game did not, we are wrong | `node tools/tas.js [n]`, ratchet `node tests/tas_progress.js` |
| why a plan dies | killer, the last second of orbs/pads/landings, presses | `node tools/tas_why.js n` |
| is this id really a hazard/solid? | replays all plans with ids re-kinded | `node tools/tas_kind.js solid 661,662` |
| which triggers levels use | counts per id over official + example levels | `node tools/triggers.js [files]` |
| solve the rest from a state | `GD.solveFrom(w, state, {held})`: the sweep from any state, events in absolute ticks (for hand-made stretches, e.g. lib/natural.js) | - |
| the model's own rules | small worlds: teleport, pad table, move/rotate/stop, mini, one-way | `node tests/mechanics.js` |
| our own levels still solve | solver on every level | `node tools/check.js examples/*.gdlvl levels/*.gdlvl` (heavy: one at a time) |

Sources (read before reinventing): camila314/gdp (2.2 decompiled physics functions), iArtie
GD-2.2081-Decompiled, gdsolver/gdsolver (MIT; measured constants, notes in `dp/src/dp/*.hpp`),
OpenGD (2.1 hitboxes, via `tools/import_opengd.js`). Plans: copy gdsolver's `data/solution_lv*_dp.txt`
to `local/gdsolver/` (shared local folder, never committed).

A plan's tick t is our step t-1 (`tools/tas.js` shifts it). Plans reach, in blocks (2026-11-26, after the probe-log
fixes): 1-4 clear, 5: 176, 6: 490, 7: 231, 8: 363, 9: 382, 10: 320, 11: 295, 12: 33, 13: 142, 14: 30, 15: 267, 16: 141,
17: 295, 18: 123, 19: 100, 20: 32, 21: 54, 22: 75 (tests/tas_progress.js keeps them).

## Modes

| mode | constants (1x) | source | checked by |
|---|---|---|---|
| cube | jump 11.18, gravity 0.958/tick*0.9, fall clamp 15, foot margin 10 on a block top (before or after the tick's move; was a flat 15), jump snap, inner kill box 9 | gdp, gdsolver's collide.hpp, probe logs | video: whole jump arc 1.3 px rms; gravity 0.78 u/frame^2 |
| ship | hold +0.108/+0.086, release -0.069/-0.103, switch at 2g (world terms, also upside down), limits +8/-6.4 | gdsolver | video: hold +0.40, release -0.25 u/frame^2 |
| ball | tap = jump, flip (halves) x0.6; gravity 0.6x0.958 | gdsolver | video: +-0.47 u/frame^2 |
| UFO | flap to 7, gravity 0.086 / 0.129 (see UFO below) | gdsolver | plans only |
| wave | 1 unit up per unit forward (mini 2); contact half 5 (mini 3), dies on a solid with half 1.5, band clamp 10 (mini 6) | gdsolver + video | video: mini wave trail 2.00:1 |
| robot | jump 0.5x, gravity 0.9x, hover 67 ticks while held | gdsolver | plans only |
| spider | half 13.5; teleport = GD's spiderTestJumpInternal search (solids in a strip from the centre to 14.5 ahead, a landing up to 10 behind, hazards in +-4 kill, band face / ground when nothing; rests at face +- half, vy 1 the way it went, not grounded) | gdsolver step.hpp spiderTargetGd (2026-11-25; was a guessed +-4.5 strip at +-15) | plans only |
| swing | flips gravity a tick after a press, vy x0.8, gravity 0.086, limit 8 | gdsolver | plans only |

Swing and the solver (2026-11-23, style's report): the sweep's state key left out the pending flip, so a
swing pressed this tick merged with one still holding from an earlier press, and the cheaper one (no
flip) won: no swing past any wall. Fixed (key has `swingPend`); `tests/mechanics.js` builds style's
swing-wiggle (floor wall, roof wall, floor wall) and solves it in 7 presses.

Green orb (1022, sure:false): flips gravity, then vy = jump speed in the NEW gravity, so from normal
gravity it throws the cube down, away from its new floor (the roof). From gdp's ringJump and gdsolver,
not seen in the user's game yet.
| mini (portals 99/101) | half 9 (spider 8.1, wave 3); jumps, orbs, pads x0.8; on foot gravity unchanged; ship/UFO gravity and limits /0.85; mini UFO flap 6.8; mini swing gravity x1.5 | gdsolver (lv11) | video: mini cube turns 90 deg per 10 frames, falls at 0.78; plan lv11 through its mini part |

### Ball (sections from the decompile, gdsolver and the user's Clutterfunk video)
- Tap on a surface: vy = jump speed, gravity flips (halving it), then x0.6 -> 3.354 at 1x. Gravity
  0.6 x 0.958 per tick, both ways. Band 240 from its portal.
- Orbs x0.7 after the orb's own value (pink 0.77 base); pads from GD's table x0.6: yellow 9.6,
  pink 6.72, blue 3.84 (gdsolver measured lv9/lv22). Red pad 1.25 x 16 x 0.6.
- Checked: video gravity +-0.47 units/frame^2 (`tests/modes_video.js`); plans lv9 (Cycles) to 382,
  lv10 (xStep) to 167 (the pad table took lv10 from 109).
- Open: lv9 at 382 grazes a turned small spike by 0.8 unit after an upside-down roll.

### UFO
- A press flaps vy up to 7 (mini 6.8) if it is lower; gravity 0.086 while falling or slow, 0.129
  while rising faster than 2g (the ship's switch, in world terms); limits +8/-6.4 (mini /0.85).
  Pink orb 0.42, pink pad 0.4 x 16, red pad 0.6 x 16 (mini 0.98). Band 300.
- Ship and UFO read the button a tick later than other modes (gdsolver latOf; `tools/tas.js`).
- Checked: nothing in the user's footage yet (Deadlocked's 48-58 s stretch is a cube with
  gravity portals, not a UFO). Needs a recording: any UFO part with hitboxes on (Theory of
  Everything's UFO, official 12, is the earliest).

### Wave
- Moves in straight lines: up while held, down when not, 1 unit of height per unit forward (45
  degrees), mini 2 (63.4 degrees); y is moved by the line, and the stored vy (what the next mode
  inherits) is +-speed with no mini factor. Contact box half 5 (mini 3), dies when its 1.5 half box
  enters a solid, keeps 10 (mini 6) off the band's floor and roof.
- **A D-armed wave crossing a flat face in one tick is set on it (2026-12-14; its front face kills since GD's run of 2026-12-23, see "A slope's tip").** A mini wave at 2x moves ~3.5 units a tick, so its 1.5-unit kill box could be inside a D-tiled roof before the touch rule saw it (RainbowRoad v18, a mini wave held into its room's roof). With `s.dArm > 0` a kill-box overlap with a face it reached this tick (within its own step + 1 unit) snaps it to the face, speed 0. `GDLM_WAVE_DCROSS=old` = the kill. Needs a probe run of a mini wave held into a D roof.
- **Wave under a ceiling slope (2026-12-20, measured).** Hellgate 1:34 v16 played by the probe mod died at game tick 7479
  (31.2 s), rising into a flipped 1338 at (10245,165). From tick 7082 GD's wave sat 6.98 units above the sim's: the sim
  pulled an unarmed wave down onto the ceiling slope as it turned down (vy -5.77) and held it there 3 ticks at 7226. Now an
  unarmed wave (no D tile) is not snapped or held under a ceiling slope, and the kill test there uses the whole wave box
  (WSK 5, x0.6 mini) like floor slopes: kill box 1.5 -> step 7481, 5 -> 7478 = GD's tick (game tick n = sim step n-1). Sim y
  then equals GD's to 0.001 (step 7477: 160.193 vs 250.193 - 90). Old rules: `GDLM_WAVECEIL=1.5`, `GDLM_WAVECEILSNAP=1`.
  routecheck over 208 committed levels: only gdlm_110_hellgate_90 changes (the route GD also killed). Mains not re-run yet
  (PC only).
  **Upside down too** (v19 and v20, same night, tick 6949 / sim step 6948): an unarmed wave with gravity flipped, rising beside a
  45-degree ceiling slope 14.5 under its line, flew on in GD; the sim caught it on the slope and slid it up at 5.77, ending 5.56
  lower, and its route cleared a roof GD died on at 29.3 s. Now an unarmed wave rides no ceiling slope in either gravity, and the
  sim dies on GD's step 7031 / tick 7032. `GDLM_WAVECEILFLIP=1` = the old ride upside down; routecheck over 208 levels: no saved
  route changes.
- **No slide on a block face (2026-11-28, measured; was: slides along solid faces).** Probe logs of the live scenery lab
  (GDLM 44 v13 gameplay; attempts `*_live_scenery_7/10/16`): an upside-down cube under a ceiling row takes a wave portal,
  the wave rises at 45 degrees into the row's underside with no press and GD does not snap it: it flies on into the face
  and dies with its centre 1.97 from the face (alive at 3.27); attempt 10 the same down onto a block row's top (dies at
  2.49, alive at 3.79). No probe log has a wave held flat on a block -- every flat wave tick in 9 logs sits on the band's
  floor or roof (y 10 / 290 off the band). So without a D block (1755) armed, a wave whose centre comes within
  `WAVE_FACE_KILL` 3 (measured: 2.49-3.27) of a flat block face dies ("block face"); with D armed it slides as before.
  Slopes keep the glancing / head-on rule below. The sim now dies on the game's step (13567 -> game tick 13568, x 18507.1)
  on attempt 16's own presses. `GDLM_WAVE_SLIDE=old` = the old slide. This settles the GDLM 78 note below (Evgeni: "the
  wave doesnt slide like this, it dies for us") and likely the GDLM 44 "3 frames of flat trail" (unexplained; the
  end-of-block death rule stays for D-armed slides). Routes that slid on a face now die: 44 (x 18507), 76 (6541), 78
  (4358), design themes (7322) -- re-solved or fixed with D blocks. `node tests/wave_face.js`.
- Sliding off a block's end kills: once the wave has slid on a block, the tick its centre passes
  that face's end (no block of the same face continuing under it) is a death, not a fall. Measured:
  the user's GDLM 44 runs (2026-11-23_02-51-50.mkv): the cube lands on a block, takes the wave
  portal at the block's end, the wave sinks onto the top (3 frames of flat trail), and dies on the
  frame its centre passes the corner (game x 1638-1643; sim now 1643). Two of two attempts. The
  rule's exact shape (centre vs box, does it apply on a ceiling face or a ground row) is not seen
  yet; `tests/mechanics.js` pins it. Not hit by any official plan (none slides on a block).
- Head-on into a slope kills: a wave moving into a slope face at more than 67.5 degrees to it
  (e.g. down into a rising 45-degree floor, up into a descending ceiling: 90 degrees) does not ride
  it; it dies once its 1.5 kill box is in (so grazing a V's tip lives: Blast Processing's plan,
  block 166). Glancing (45 degrees onto flat, parallel along a slope) slides. Measured: the user's
  GDLM 44 zigzag (2026-11-23_03-11-47.mkv, ~25 s): released in the corridor, the wave died on the
  rising floor slope; the sim had let it ride up the slope (its zigzag windows of ~500 ms were
  fake). The 67.5 cut is not measured (between 45: slides, and 90: dies). Slope contact for the
  wave now uses its own 5-wide box, not the cube's 15.
- SETTLED 2026-11-28 by the probe logs ("No slide on a block face" above): the game kills a wave on a block face. Was OPEN (2026-11-28, GDLM 78 two moons rising, Evgeni: "the wave doesnt slide like this, it dies for us", with a picture
  of the wave's flat trail on the floor just after its portals): the saved route takes the ship -> wave portal at block
  143.5 (2x, just after a normal-gravity portal) falling at vy -6.5, lands on the block row's top (y 35) and slides 0.28 s
  to 147.5 before it presses up; the sim lives, the game kills it. Four more slides of 0.2-0.5 s in that route (161.7,
  175.9, 192.5, 205.2). Not explained: the GDLM 44 recording above shows a wave sliding on a block top for 3 frames.
  Candidates: landing on a top while falling from another mode, at 2x, a slide over 3 frames, the floor being a block
  row rather than the ground. Until a probe log settles it, the generators plan no wave slides (tools/sectiongen.js
  wavePlan turns a row before any floor or roof) and joins put D blocks at wave portals (lib/scenejoin.js).
- Design consequence: a wave portal right at a block's end that a cube can land on is a trap --
  the habit (enter the wave without holding) slides into the corner. `tools/press_window.js`
  measured GDLM 44's entrance: press-and-hold from 8 ticks before the portal to 13 after (92 ms)
  passes; not pressing by then dies.
- Checked: the user's Deadlocked video, mini wave trail 2.00:1 in 7 frames (`tests/modes_video.js`);
  plans: Blast Processing's wave part (blocks 147-295) survives.
- Open: Deadlocked's plan dies at 32 in the mini wave on a spike turned -63 degrees, threaded with
  2-4 tick taps (gdsolver notes GD's shape for a turned spike vs the wave is not its plain turned
  box either); the full-size 1:1 slope is not yet seen in a recording.

Bands: a flying mode's portal sets floor/ceiling 300 apart (ball 240, spider 270). Entering or
leaving a flying mode halves vy. Velocities sit on a 0.001 grid.

Open: Fingerdash (lv21, 54): a black orb drops the cube at -15 beside a column of turned thorns (458) and it touches one by 1.3 units on the tick it reaches the column -- one tick earlier drop (or GD firing the orb in a different phase of the tick) clears it; the sim's own solver cannot pass there either. Ship ~0.5 unit low (Stereo Madness 328, Hexagon Force 141); a cube that walks off a ledge and
presses just before landing jumps in the game, not in the sim; Theory of Everything 1 and 2 pink-orb
sections ~30 units low; UFO, wave, robot, spider, swing want a recording of the user's own play.

## GDLM 60 physics lab: what the user's game showed (2026-11-23, first play)

The lab level (specs/60_physics_lab.json; 14 numbered, labelled stations) was played once in practice mode
with hitboxes on: GD claude-rec 2026-11-23_04-27-50.mkv, ~57368-57465 s (26 attempts, practice complete).
Contact sheets and frames: local/shots/lab60/. Read station by station from frames and tools/track.py
(lab_read.js's time->x mapping does not survive practice-mode respawns; per-station time windows were used).
- 1 letter blocks D/J/S/H (1755/1813/1829/1859): passed on attempt 1. Harmless, as the sim now says.
- 2 teleports turned 0 / 45 / 90, key 54 = 150: all three put the cube at the SAME height (cube top ~478 px
  up each time, even when entered mid-air: the exit is absolute, portal y + offset), and the game draws the
  orange exit straight above the entry for the 45-degree one, no sideways move. So the exit is the full key 54
  straight up at every angle tried. The sim's cos(angle) rule (106 at 45) is WRONG for 45. Not changed yet:
  "full offset always" once broke Deadlocked's -53-degree portal at block 76 (see the Deadlocked notes), so
  that portal needs a look first (another key? a 2902/2064 variant?), then tas_progress.
- 3 quarter-turned slopes: the cube walks up onto the step and down off it, no wall. The new rule holds.
- 4 planks 1202 over spikes: solid (attempt 7 rides them). The 7 deaths there were missed jumps onto them.
- 6 green orb from the ground: the cube rises from rest to the ceiling in ~0.27 s (90 units): a gravity flip
  whose downward push the ground blocks, as in the sim. Mid-air (the push down) still unseen.
- 7 green dash orb: a straight horizontal dash while held (the deaths: holding into the post after it).
- 5 pink orb: launch 0.5-0.63 of a ground jump's speed from arc fits (sim 0.72); noisy (px scale from the
  ground jump's arc, 3.9 px/unit, vs 3.2 from the teleports: the camera moves). Unsettled.
- 9-14 modes: the run passes them all, but the small, mostly non-lime mode icons defeat the lime tracker
  (it locked on the green progress bar until cropped). Accelerations need a tracker for the hitbox outline
  or the icon colours (open).
Unfair stations to change in v2: 4 (plank row straight over spikes, from flat ground) and 7 (a post that
punishes holding the dash).

## GDLM 67 physics questions lab (2026-11-24; built by the dual/moving-objects session, NOT played yet)

`tools/lab67.js` -> specs/67_physics_questions_lab.json -> levels/archive/gdlm_67_physics_questions_lab.gdlvl (19 stations; the two ship-entry ones added by the physics session).
One open question per station; the label says what to do, the station's note what the sim predicts. Every station has
a ruler (deco 211 squares a block apart) so heights are read against the level in the same frame, not the moving
camera. Stations whose answer is a choice never kill either way. `node tools/lab67.js --check` plays each station's
instructed input in the sim and prints the predictions below. To run: practice mode, hitboxes on, tools/record.sh
(input log + sound); read with tools/replay_run.js and tools/lab_read.js --spec specs/67_physics_questions_lab.json.

| # | station | do | sim predicts | answers |
|---|---|---|---|---|
| 1 | landing buffer EARLY | jump, tap again while rising, no more presses | dies at the 2nd spike (a rising press is kept 40 ticks) | how long a rising press is kept |
| 2 | landing buffer AT THE TOP | tap again at the peak | lives (vy 0 counts as falling: kept until landing) | where "falling" starts |
| 3 | landing buffer on the way DOWN | tap again falling | lives | the Clutterfunk rule, once more |
| 4 | orb hold | jump and HOLD into the yellow orb (roof after the apex) | dies in the pit (a held jump press does not fire the orb) | GDLM 63's open orb hold-buffer |
| 5 | pink orb | one tap, read the apex | launch 0.72 of a ground jump | GDLM 60's 0.5-0.63 vs 0.72 |
| 6 | green orb in the air | tap it at a jump's top | thrown down first, then falls up to the roof | the mid-air green orb, never seen |
| 7 | ship heights | rest on floor, hold to roof, slide on a block | y 15 / ~272 / ~118 / back to ~20 | Stereo Madness ~0.5 low, Back On Track ~1 block high |
| 8 | ship corridor | fly it naturally | (sim needs many fast presses in such corridors) | is the ship's hover/ceiling right |
| 9 | ship entry RISING | no press: a pad throws the cube up through the ship portal | vy 11.9 -> 5.8 (halved): y ~115 at the 1st ruler, ~103 at the 2nd | how much rising speed a ship keeps on entry |
| 10 | ship entry FALLING | no press: the pad's arc comes down through the ship portal | vy -8 -> -4 (halved): y ~34 at the 1st ruler; 0.25 (gdsolver's plans) would give ~56 | the rejected falling-entry factor: plans vs the user's runs |
| 11 | mini step | try to jump onto a step 56 up | cannot land (feet peak 40.7, needs 41) | the mini jump and snap (Dash 106) |
| 12-15 | UFO, robot, spider, swing | free flight beside rulers | flap 7; hover 67 ticks; teleport; flip a tick after a press | the unmeasured modes |
| 16 | touch trigger scale | walk under two invisible touch triggers | the scaled (y 1.2) one raises its block, the unscaled one not | touch box = 30 x scale (Dash fix) |
| 17 | collision trigger | watch a block drop onto another | nothing (collision blocks not modelled) | does 1815 spawn its target group |
| 18 | stop trigger | watch a rising block | stops halfway (y ~163) | stop acts on moves fired by triggers in its group |
| 19 | dual ball | two balls | band 8 blocks: player 2 at y 225 | the assumed ball dual band |

## Trigger firing point (2026-11-24)

Gameplay triggers (move, toggle, spawn...) fire when the player's CENTRE passes their x. gd-visuals saw a colour
trigger fire when the FRONT edge (x + 15) reached it (Hexagon Force's colour 1 at x 945, frames aligned by
video.level_t), and the viewer's look triggers now fire there. Front-edge firing for the sim's triggers was tried on
gdsolver's real-game plans: nothing gains and Dash falls from 81 to 40 blocks, so the centre stays (colour and
gameplay triggers may well differ in GD).

## Landing buffer (2026-11-24): GD has none -- the button's level, one tick of grace

GD's rule (lib/physics.js `LB_GD`, the default since 2026-11-24 evening): the cube jumps on landing only if the button
is down -- `m_jumpBuffered` is a LEVEL, set by pushButton and cleared by releaseButton, and the jump gate reads it twice
a tick, so a press still down on the tick before the first grounded tick jumps (one tick of grace). A press made in the
air and released before the landing does NOTHING, however close to the landing.
- Source: gdsolver's `dp/src/dp/step.hpp` (the cube's gate in updateJump is `m_jumpBuffered && m_isOnGround && !spider &&
  !dashing`, read off GD's disassembly; their rig: a cube held down bounces forever, a robot jumps once).
- The user's game, measured with no sim (`tools/landbuf.js` on GDLM 67, 18-58-15.mkv, the raw logger, K from take-offs):
  every press RELEASED in the air before a landing left the cube on the ground -- 14 / 20 / 44 ticks before the landing
  (released 2-18 ticks before it); every press HELD through the landing jumped (0-26 ticks before). In the frames: video
  78.00-78.23 s the cube sits on the ground after the press at 77.885 (released 77.932, landing ~77.942) until the next
  press at 78.20; framecheck's rows show it again at level time 1.22 s of the 76.2 attempt.
- REPLACED: the long buffer of the morning (a press while falling kept until landing, one while rising 40 ticks).
  It came from two Clutterfunk moments in 02-45-05.mkv (taps 36 and 53 ticks before landing) whose clock was a death-%
  fit -- the same kind of fit that was 0.4 s off on 18-58-15 (see "Frames: the video as the reference") -- and from
  gdsolver's plans getting further with it. The plans' gains were covering something else: each of them is a 2-tick tap
  4-21 ticks before OUR landing tick (Polargeist block 907.7: 7 ticks; Dry Out 414.5: 10; Can't Let Go 303 and 461.7:
  9 and 21; Jumper 210: 8; Time Machine 331: 6; Clutterfunk 286: 4), which GD only jumps on if the cube is already
  down, i.e. OUR CUBE LANDS 4-21 TICKS LATE (or lands somewhere else) at those spots. Open: find why -- a landing
  height, a snap, a slope or block top the sim reads differently. tools/tas.js and the lbdiff scratch in the session
  notes find the spots.
- Cost: tests/tas_progress.js back to the pre-buffer marks (3: clear -> 909, 4: 574 -> 415, 6: 489 -> 303, 7: 248 ->
  210, 8: 362 -> 333, 11: 294 -> 288). The 37 recorded attempt lines replay as before (one GDLM 60 line was already stale).
- THE LANDING TICK: a cube that landed on the ground plane last tick cannot jump this tick, so a held cube bounces every
  104 ticks, not 103. gdsolver's rig (a press at t60 held: jump t61, land t164, jump t165) and the user's held bounce
  through GDLM 67's stations 1-4 (244.2 s: hops every 104-105 ticks; the sim drifted a tick a hop and fell in the orb
  pit). framecheck: 114.13 now follows the video to 11.2 s (was 2.4 s), 244.2's height error 18.6 -> 10.0 units rms.
  Ground only: the same wait on block landings broke an official attempt line (lv21, 02-33-44 @186.7 s); gdsolver's
  plans reach the same blocks with or without it. `GDLM_LANDWAIT=0` / `=all` for measuring.
- `GDLM_LANDBUF=old` gives the long buffer back, `=<ticks>` a countdown, for measuring only. tests/mechanics.js checks:
  a tap released 14 ticks before landing does not jump; a press held through does; one released on the first grounded
  tick still does.

## Upside-down cube and the ground (2026-11-24): in the sim since 2026-11-26 (vy < -4 kills; the cut is a guess)

The robot too (2026-11-26): the auto lab v12 probe log, tick 4742, a flipped robot at vy -7.27 dies touching the ground with
no object, where the sim had it land; lib/physics.js now applies the same cut to the robot. Ball, spider, UFO: not seen.
A flipped robot dies at ANY speed into the ground (2026-11-26, auto beat 2 v3's probe log, tick 3540): a flipped mini robot,
thrown down by a flipped yellow pad, comes down at vy -1.94 and the game kills it (no object); the sim at the -4 cut had it touch
and turn. The cube's soft touch in GDLM 67 (~-1.7) lived, so the robot has no cut (GDLM_FLIP_ROBOT=old = the cut). The game's
path and the sim's match at every logged row up to that tick. A slow flipped cube between -1.7 and -4: not seen.
**A flipped cube dies at -1.68 too (2026-11-29, GDLM 77 station 19, probe log played from its record):** after the green orb
(press at step 9696, vy -8.804 the step after, game and sim equal to the 0.01 unit and 0.001 vy all the way), the upside-down
cube decelerates to the ground and the game kills it at step 9741, y 14.85, vy -1.676, no object; the sim's -4 cut lets it
touch and go on. With GDLM 67's live soft touch (~-1.7) that is one death and one life at the same speed: the line is not a
speed (frame phase, the snap, or how it meets the ground). **Decided 2026-12-26:** community level 149027 dies the same way at -2.54
(tick 8121, 0.04 under the ground), and none of the 122 logged plays looked at has a flipped cube that touches bare ground and lives (Swaggy's two land on H blocks, `GDLM_HGROUND`), so the cube now
dies at any speed, like the robot (`GDLM_FLIP_SOFT=old` = only faster than 4). GDLM 67's soft touch was read off a video.

The released ship upside down (2026-11-26, auto lab v13 probe log, tick 17297): after a gravity portal a flipped ship at
vy -1.22 pulls 0.069 a tick (0.8, the falling factor), not 0.103 (1.2): the falling threshold is mirrored upside down, as for
the UFO. **That is GD 2.2's level setting "Fix Gravity Bug"**, not a general rule: with it, PlayerObject::playerIsFallingBugged
tests -2g < vy upside down instead of 2g < vy (gdsolver dp/upd.hpp fallingBugged, PlayerObject +0x561; their mklevel.py
saw the same 0.069 vs 0.103 split between a rig with the kA31..kA45 flags and the official levels). Six logs of levels
without the flag (Evgeni's ToE2, Hexagon Force, Deadlocked runs, the auto play area; ~2000 released flipped-ship ticks,
both sizes) all pull 1.2 below 2g; the v10 / v13 lab levels carry our DEFAULT_HEADER with the flags on and pull 0.8.
So the world gets `fixGrav` from the header and only then the ship (held or released) and the UFO mirror the threshold
(`GDLM_FIXGRAV=0|1` forces it; `GDLM_SHIP_FLIP=old`, `GDLM_UFO_FLIP=old` turn the mirror off). The KEY is ASSUMED to be
kA32 (GD's level-string docs, from memory): every other kA flag our header writes would fit these logs as well. To pin it,
a lab pair of one flipped-ship station with only kA32 differing. Ungated, the mirror broke ToE2 attempts 1-2 (the sim
died at 3224 and 8401 instead of 4069 and 8403).

GDLM 67's green orb station (18-58-15.mkv) throws the cube down with gravity flipped; it then meets the flat floor head
first. The game: attempts 58.2, 98.4 and 158.3 burst on the floor (no hazard near, frames 68.45-68.70 and framecheck's
paths: 58.2 died the frame its box reached the ground line, falling ~5.4 units a frame); attempt 114.13 came down slower
(~1.5 units a frame), touched (14.7 units, tracking error ~1) and bounced up alive -- the user went on to 95.8%.
- The sim never kills it (the ground clamps a flipped cube). Two rules were tried and taken out the same evening:
  "dies on contact" (gets 114.13 wrong) and "dies when its 9x9 inner box reaches the ground" (gets the three deaths
  wrong). A speed threshold between ~1.5 and ~5.4 units a frame fits the game, but the sim's impact speeds do not
  separate the cases (158.3 and 114.13 both hit at vy -0.81 in the sim, while the game's differ): the sim's green orb
  throw is off first -- the game's cube drops ~5 units further in the first 3 frames after the orb (58.2: 59.7 vs 65.1).
  Next: calibrate the green orb's throw (a lab station: green orb from rest, ruler), then fit the threshold.
- gdsolver: "GD's ground plane blocks the player from BELOW whatever its gravity is" (an inverted mini ship held at
  99.000); no flipped-cube floor death in their notes. Their 22 plans have one flipped-cube floor touch (Dry Out block
  291.6, one tick at vy 0).

## Frames: the video as the reference (2026-11-24)

The user (via the coordinator): "we recorded everything, have the video but never compared? it must be useful for
hitboxes and realism". Two tools read a recording frame by frame (tools/track.py: the lime icon, the ground line,
`--cols` white bars; real frame times):
- `tools/framecheck.js <level> --video <mkv> --inputs <raw csv> --at <bar start>` -- one attempt against the sim:
  1. K, the input log's clock vs the video's frames (video t = log ms/1000 + K), from ground take-offs; searched only
     within the files' own start times (the log header's UTC start vs the video name's second, minus a 0.2-1.3 s capture
     lag). 18-58-15: K = 0.374 from 10/10 take-offs; 0.40 when the take-off is placed from the icon's motion (the
     first moved frame is already ~3 ticks into the jump) -- use --k 0.40 there.
  2. D, the attempt's level start vs the progress bar's start, from GEOMETRY: white bars at known level x (GDLM 67
     v2's rulers) give the icon's level x in every frame where one is in view; 76.2: D = -0.534 s from 10 sightings,
     x vs sim 1.0 unit rms. Levels without bars fall back to a height fit (weaker; Clutterfunk's lime scenery defeats
     it). Next: any static object as a marker (spikes, block edges), not only white bars.
  3. the path (height above the ground line and x, video vs sim, per second and the first parting) and the end
     (the gap from the sim's player box to the nearest hazard at the video's last frame).
- `tools/landbuf.js --video --inputs --from --to [--k]` -- every landing with a press before it: how long before, released
  or held, and whether the game jumped. No sim at all.
WHAT THIS CHANGED: replay_run.js's clock (one offset per recording, pinned on a clear, then +-60 ms per attempt, judged
by the death %) was 0.4 s off on 18-58-15 and still showed "10 of 17 agree" -- most deaths are at spots where any clock
gives the same %. A death-% fit is not a clock: before a recording's attempts are used as physics evidence, check K
from take-offs (framecheck prints it). The morning's landing buffer was built on exactly such a clock.
Open: framecheck into the pipeline for every recording (after replay_run), bars or object markers for official levels,
hitbox gaps at every death and near-miss (the "end" lines are the start), ship / wave heights where the ground is out
of view (camera fit with gd-visuals).

## Handoff: the solver session (2026-11-24, archived; the area goes to gd-physics)

The solver session (official re-solves, human routes, dual / moving objects, labs GDLM 63/67/68) stopped here:
- **Official levels after 46672ee (no landing buffer): re-solved 2026-11-25 by `tools/mains.js run`** (DIFFICULTY.md
  "Main levels kept current"): 20/22 clear again with a human route, as before the change; Deadlocked and Dash still die
  at the same spots (open physics leads below). `tools/mains.js` now keeps them current by itself after physics changes.
- **Fingerdash (21) viewer route:** its `--replan` took 42 min on 2026-11-25 (budget 10 min per plan pass); the route clears.
- **Deadlocked: BEATEN (2026-11-25).** The teleport-spike stretch at block 695 was the teleport portal's box: the user's
  hitbox-on practice video (GD claude-rec 2026-11-24_00-33-07.mkv, ~196.33 s) shows the ship come out of the 747 at
  x 20887 ~10 units further right than the sim's, clear of spike 421. 747's box is now 25 x 90 centred 12 right of the
  object (gdsolver's 25 x 90, OpenGD's +12 offset); the resume then cleared it (32 min). Its route still has 33 ms gaps
  (`humanroute.js 20`).
- **Open physics leads (not solver gaps):** Dash -- ROTATED GAMEPLAY: in the sim since 2026-11-25 (section "Rotated
  gameplay" above); the route passes the first turned stretch. gdsolver models it (dp/src/dp/frames.hpp, cli --rotgameplay; notes at
  step.hpp "lv22 t=1,745", "t=1,753", "t=1,813"): the next big physics piece for Dash. (The older note here -- a ball
  bounce off moving platforms -- was about a later stretch the sim reached only by a wrong spider landing.) Theory of
  Everything 2 -- a UFO release-press gap of 33 ms in the route (`humanroute.js 18`): an inhuman spot, so a physics
  lead if no other route exists.
- **Labs:** GDLM 67 (`tools/lab67.js`, 19 stations; the user played v2 = commit 29303a4; stations 1-3 notes now predict
  no jump for a tap released in the air; v3 built in the tool but not rebuilt / not installed). GDLM 68 camera lab
  (`tools/lab68.js`, 14 stations, ~103.5 s, 5-wide stairs after the user's "luck based" note; installed by the
  coordinator). Both: `node tools/labNN.js --check`; rulers are art's ground-colour poles (no white bars: the
  physics session reads the poles in video). GDLM 63 rebuilt with its marker on channel 1014 (channels gate ok).
  The saved routes of 67/68 want `tools/solutions.js` again on today's physics.
- **Tools left:** `tools/stuck.js` (solver vs physics at a stuck spot; `--sweeps --trace`), `tools/humanroute.js`,
  `tools/shipstyle.js` (user vs route ship flying), `tools/pathpic.js` (before/after route pictures), `tools/profsum.js`,
  `lib/runcache.js`. Good numbers: `tests/runcache.js` 340 runs 7.7 s -> 0.4 s; `tests/tas_progress.js` all ok
  (21: 54.3, 22: 81.4 blocks); `tests/natural_tap.js`, `tests/mechanics.js`, `tests/heavy.js` pass; ship routes
  1.7-2.2 presses/s (the user flies 1.5-1.7/s), 0% taps under 75 ms.

## Objects

- Hitboxes from OpenGD's 2.1 table, overridden in `lib/objects.js`; GD 2.2's decoration list
  (`lib/objects_gd22.js`) beats it. Scale (keys 32, 128/129) grows boxes and saw radii.
- Off-grid rotations: hazards are tested by their turned box (SAT, `obbHit`); solids by the box
  around it.
- Saws: player box against the circle (GD's playerCircleCollision branch B).
- Orbs: touched at the end of either of the last two ticks; rotated orbs use turned boxes.
- **Turned orbs** (`ORB_OBB`, `GDLM_ORB_OBB=0` = old, 2026-12-23): the orb's turned box against the player's turned box, both
  ways, not the box around the orb. From the full Hellgate's GD run (15 dash orbs, all at -45 degrees at 2x, cube): 12 were
  pressed inside the orb and start on the same tick in both; three were pressed before the cube reached them, and the old test
  took them 4-7 ticks early (one death at 96%). First dash tick, x in GD / both-ways / old: 68136.34 / 68136.34 / 68131.49,
  69098.57 / 69096.95 / 69095.34, 75021.23 / 75017.34 / 75012.16. Still 1 and 3 ticks early on two of them (open; perhaps the
  player's drawn rotation lags the sim's, the log has none). So a level never leans on the edge: press a turned orb well
  inside it. `node tests/turned_orb.js`; numbers in knowledge/labs/gdlm121_full_run1.txt.
- Slopes: floor slopes, and ceiling slopes (flipped / half-turned) for the ship and an upside-down
  player. A slope turned a quarter is the slope whose square corner the turn puts where it lands
  (plain "/" has it bottom-right; turned clockwise BR -> BL -> TL -> TR), so 1338 flipped up and turned 90
  rises to the right; its turned hitbox gives the rise (a 2:1 slope turned is 1:2). Until 2026-11-23 they
  were blocks, a wall (Dash's swing part stops at 1744 turned 90, the difficulty session). UNCHECKED in
  the game: GDLM 60's station 3 walks up and down two of them (tests/mechanics.js).
- Found by plans: 143 one-way platform; 661-664, 1903-1905 slabs; slab 40 centred; 5/73/80 scenery;
  a blue pad flipped with key 5 faces down.

## Triggers

`node tools/triggers.js` over the official levels (2026-11-22): most trigger ids are looks only --
colour 29/30/899/105/221/744/915/900, pulse 1006, alpha 1007 (still collides), enter effects 22-28 /
55-59, shake 1520, animate 1585, camera 1913/1914/1916/2015/2016/2062, trail 32/33.

| trigger | id | keys | in sim | checked |
|---|---|---|---|---|
| move | 901 | 51 target, 28/29 x/y (30 = a block), 10 duration, 30 easing, 85 rate | yes, all easings | lv22: cube lands on blocks a move raises, jumps on the plan's tick |
| move to target | 901 + 100 | 71 target group (138: player 1), 395 centre group, 101 axis (1 x, 2 y) | yes (target read when it fires; 397 dynamic: no) | tests; GDLM 63 station 5 |
| move lock to player / camera | 901 + 58/59, 141 (camera X) | 143/144 mods, 10 = -1 locked for good; 142 (camera Y) not modelled | yes (`GDLM_CAMLOCK`: 141 as the player's x, mods, -1) | Spire's solve; GLUNGUS's GD run 2026-12-15 (mod -0.05, dies on GD's tick) |
| toggle | 1049 | 51, 56 on | yes | plans (lv19, 22) |
| spawn | 1268 | 51, 63 delay | yes | plans |
| rotate | 1346 | 51, 71 centre group, 68 deg + 69 turns, 70 lock | yes (hitboxes turn too) | fires in lv22; no plan depends on it yet |
| stop / pause / resume | 1616 | 51 = group of the triggers; 580: 0 stop, 1 pause, 2 resume (535 control ID: no) | yes | GDLM 82 station 11 (pause / resume, 0.25 unit) |
| count / instant count / pickup | 1611 / 1811 / 1817 | items | no (lv21 at 630, lv22 at 95) | - |
| scale | 2067 | 150/151 factors (153/154 divide), 71 centre group, 10 s, 30 easing | yes (2026-11-29: linear factor, offsets from the centre and hitboxes scale) | GDLM 82 station 12 (0.13 unit) |
| random | 1912 | 51 group A, 71 group B, 10 chance % | yes: a seeded branch (w.rseed, randPick; vfx.js the same) | GDLM 82 station 18: the game's ABBABA = seed 108 |
| on death | 1812 | | no | - |
| follow | 1347 | 71 followed group, 72/73 x/y mods, 10 duration | yes (ASSUMED keys) | tests; lv22's one moves no hitbox |
| multi-trigger | key 87 on any trigger | | yes: fires again each time it is spawned | tests; GDLM 63 station 7 |
| collision block / trigger, area triggers | 1815/1816, 3006+ | | no (no official level uses them) | - |

Firing: x passing the trigger's x; touch-triggered (11) when the player's box meets its 30x30;
spawn-triggered (62) only from a spawn trigger. Move "lock to player" X/Y (58/59): for its duration
the group moves by the player's own motion since the trigger fired, then stays (plus any dx/dy);
UNCHECKED against the game, added 2026-11-23 for Spire (community 128630430), whose upside-down
cube rides under a roof locked to the player: its solve went from block 112.7 to 327.6 (the next
stop is another "sky" death near the ball part, not looked at). Not modelled: the player carried
sideways by a moving block, scale (2067), follow player Y (1814), count/pickup, collision triggers,
keyframes and the 2.2 area triggers (no official level moves a hitbox with them).
The viewer draws moved, turned and switched-off objects where they are at each moment (GD.posedObjects).

### GDLM 82 trigger lab: the game's own numbers (2026-11-29, probe mod v0.8.0 "watch", `tools/fxvs.js`)

Played once from its record (Evgeni's go), complete; every watched object logged each frame, 57 frames. Against the sim
(log step n vs sim tick n-1, m_position; LABS.md "Trigger coverage"):
- **Agree to under 2 units (hitboxes, lib/physics.js):** move (linear and easings 1 / 6 / 9 / 12 / 16, sideways), lock to
  player x, move to target (100 / 71 / 395), rotate about a centre group (positions), follow (71, 72 / 73 = 1: keys
  confirmed), toggle off / on, spawn with 63 delay, **stop trigger 580: 1 pause / 2 resume confirmed** (was assumed).
- **A triggered move acts one tick later in the game than in the sim** (exact at n-2, ~0.25 unit off at n-1); lock to
  player is on the same tick. Too small for gameplay at 1x; not changed yet.
- **Time warp slows move triggers too**: under 1935 (120 = 0.5) a 1 s move took 2 s in the game (0.125 units a tick).
  FIXED the same day: physics.js keeps a warped trigger clock (s.wseg, wclk; only in warp levels), vfx.js the same (V.wc).
- **Scale 2067 (not in the sim):** 150 / 151 = 2 about centre group 71 doubles each object's scale and doubles its offset
  from the centre (positions 30 -> 60 out), the factor linear in time. IN the sim the same day (kind "scale" in
  readTriggers, poseOf / nearDyn / posedObjects: offset x factor, keys 128 / 129 scaled).
- **Random 1912 keys confirmed:** 51 = group A, 71 = group B, 10 = chance %; six 50 % triggers gave A, B, B, A, B, A.
  IN the sim the same day as a seeded branch: `randPick(seed, object index, n-th firing)` in physics.js and vfx.js
  (identical; tests/fxvs.js), the seed on the world (`w.rseed`, level.rseed for vfx, default 0). fxvs.js finds the seed
  whose branches are the game's (108 for this run) and compares under it: 0.42 unit. A level with random triggers is
  fair only if its route clears under every branch: run it under many seeds (not built yet: tools/randbranch.js).
- **Rotate and the square block:** a plain block (id 1) turned on its own centre (rotate 1346, 90 degrees) is drawn
  unturned and reads rotation 0 the whole way (frame game_4340.png); a spike in the same group turns as the sim says. About
  a centre group the block moves along the arc but is not turned either. Whether its hitbox turns is open (a square's
  turned box differs only at 45 degrees).
- **Camera:** zoom 1913 and offset 1916 as vfx.js has them; camera rotate 2015 turns the game's camera 30 degrees
  (`cam` angle), which neither the viewer nor shoot.js draws.
- **The viewer's vfx (not the hitboxes) was wrong for** move to target, follow and pause / resume (35-150 units off).
  FIXED the same day: vfx.js `physGroups` / `physIdx` (groups of 901 + 100, 1347, 2067, and moves a 1616 reaches) are
  drawn from GD.posedObjects in the viewer and in fxvs.js. After the fixes: 16 of 19 stations agree; left: the block
  rotation (below) and a short fade when a toggle switches a group back on.
- GD fades objects in and out at the screen edges (opacity 0-255 over ~1 block) and toggled-on objects come back with a
  short fade; fxvs.js compares opacity only well inside the view.

## Moving objects (2026-11-23; owner: the dual/moving-objects session)

Hazards, solids, orbs, pads and portals in a group a trigger reaches are "dynamic" (w.dyn): every tick
`nearDyn` puts them where the triggers have them now (moves, rotates about a centre, follows, toggles), so
they collide at their moved places at 240 Hz. Everything else stays in the static column index.
How a trigger is live: the first firing is `s.fired[k]` (the tick it acts from); a multi-trigger (87) that is
spawned again gets `s.fired["k.n"]`, its n-th repeat, each moving the group by its own amount, so loops add
up. A repeat whose tick is still ahead waits in `s.pend` (a spawn loop with a delay cannot run away; a cap of
64 repeats per trigger). Stop freezes a firing for good; pause holds it, resume carries on, and the paused
time does not count (`s.paused`, `s.psum`). A trigger inside a group a toggle switched off does not fire when
the player passes or touches it (spawned ones: not checked). Move to target measures its distance when it
fires (`s.tgt`), from the centre object (395, or the group's first object) to group 71's object.
Follow adds the followed group's own movement since it fired, times 72/73, until its time runs out.
Added 2026-11-23 (multi-trigger, move to target, follow, pause/resume, toggled-off triggers), all from the
2.2081 decompile's save keys (EffectGameObject::getSaveString) except 580 (stop mode) and 72/73 (follow
mods), which are ASSUMED; tests/mechanics.js pins each; GDLM 63's stations are for the user's game.
Alpha (1007): looks only, an object at alpha 0 still collides (the decompile's opacity actions touch no
collision); toggle is what removes a hitbox.

Which official levels move hitboxes (`node tools/movers.js`; counts of triggers whose target group holds
hitboxes): Geometrical Dominator moves 30 (+2 locked to the player), Deadlocked 58 (+3 locked, 17 toggles,
it moves portals too), Fingerdash 107 moves and 48 rotates, Dash 67 moves, 6 rotates, 10 toggles, 13
multi-triggers, 1 move to target, 1 scale. Electroman, Clubstep and Theory of Everything 2 use none (their
2.2 versions move only decoration, if anything). The stops do not move with this: Dash stops at block 220
on a static block (groups 183/191 there move only decoration), Fingerdash at 55 on a saw no trigger moves,
Deadlocked at 695 on a static spike; the re-solves on the new physics are listed below as they finish.

Lab: GDLM 63 (specs/63_dual_movers_lab.json, made by tools/lab63.js): 1-3 dual, 4 a rising platform,
5 move to target, 6 pause/resume, 7 a multi-trigger loop, 8 a toggled-off trigger. Each station's note says
what the sim expects; 9-12 orb buffering (the physics session's question).
**Played 2026-11-24** (GD claude-rec 2026-11-24_02-13-32.mkv with the input log; physics session, tools/replay_run.js):
both normal-mode clears replay to the end in the sim with the user's own presses (one clock offset, 842 ms). A station
only CONFIRMS a rule when the user's real inputs there would have died under the other rule (attempts in
local/attempts/gdlm_63_dual_and_movers_lab.jsonl; clear 1 made no press from block 88 to 151, clear 2 jumped at 6-7):
- confirmed: 7 multi-trigger loops (clear 1, no press: fired once, the spike would sit 20 up and kill the cube on the
  floor); 8 a trigger in a toggled-off group does not fire (clear 1, no press: else the spike lands on the floor);
  3 the solo portal keeps the player that touched it (keeping player 1 leaves an upside-down cube with no roof,
  flying out of the level; the game went on normally).
- consistent but not settled by deaths: dual spawn and mirroring, the band's height (player 2's roof spike is
  survived at any roof a little higher), 2 gravity portal in dual, 4 riding a rising platform, 5 move to target
  (the user jumped there anyway), 6 pause/resume (the spike is clear paused or not). Settling these needs the
  frames: player 2's height on the roof, the spike positions (tools/track.py, the physics session's tracker).
- open: 9 and 11 (the user tapped at the orb instead of holding from the jump: the hold-buffer question stays; next
  lab: a roof right after the jump's apex so a second press cannot reach the orb), 12 (the press reached the orb).

## Dual (lib/dual.js, 2026-11-23; owner: the dual/moving-objects session)

**GDLM 77 missing physics lab in the game 2026-11-29** (probe mod v0.7.0 from its record, Evgeni's go; `node tools/labvs.js
levels/gdlm_77_missing_physics_lab.probe.json`): x equal to the step all through; **17 of 19 stations agree** within 5 units --
mirror portal (jump unchanged), pink pad in cube / ball / ship, pink orb, ship entry rising / falling, UFO, robot, spider, ball
and ship up a 45-degree slope, teleport turned 0 / 45 / 90, the rising platform. Differ: 12 swing (game peak 149, sim 144) and
19 green orb into the ground (the game kills the flipped cube at vy -1.68: "Upside-down cube and the ground"). Small: in
station 5 the game's ship sits at y 15 with vy 0 where the sim's has vy 0.648 (step 2213, half a unit). So the mismatch
queue's rows 5, 6, 7, 10 and 14 (but the swing) look settled by this run.

**Checked in the game 2026-11-29 (GDLM 79 dual lab, probe mod v0.7.0 from its record, main 4f3a3034):** the lab's 54 presses
clear in GD and in the sim; `node tools/labvs.js levels/gdlm_79_dual_lab.probe.json`: all 13 stations (cube / ship / wave /
UFO mirror and holes, cube + ship / wave / UFO, ship + cube / wave, wave + cube, cube and wave swap) agree, both players within
5 units (player 2 one unit high in cube stations), x equal to the step; `probe.js diff`: fresh jumps 0 x19 / +1 x87 steps,
one 1-step y jump at the solo portal (block 560). The earlier save run (2026-11-28) died at x 21664 before the dual fixes.

**Flying duals keep their aligned states (2026-11-29, Evgeni: "reset both sides on ground/roof, to create the full
symmetry").** When the sweep cuts its front to CAP, in a dual where both players fly it keeps 80% by rank and the other 20% by
`alignErr` (mirrored: |(y1 - floor) - (roof - y2)| + 8 |vy1 + vy2|; same gravity: |y1 - y2| + 8 |vy1 - vy2|). A reset (both
pushed to floor and roof) ranks no better than drifting on, so before it the cut could drop every aligned state.
`GDLM_DUALALIGN=0` = the old cut. Not yet measured on Hexagon Force's mini dual ship (stuck at 94.5%).

**The solver's rank counts both players' wall hugging (2026-11-29, Hexagon Force dual ships).** The sweep ranked states by
skipped portals, then wall hugging of player 1 only. At block 443.1 player 2 (upside down, y 389.6 = diamond 2's tip) was
caught by the diamond's lower face and slid to the band floor while player 1 fell free under it, so both ships took the
lower lane and player 1 died on the corridor's top spike at 458.6. That route looked clean (player 2's slide was free) and
the passing one (player 1 slides diamond 2's top face, player 2 stays low) was cut. With player 2's hug counted, the resume
from block 410 gets to block 978 (~94%) instead of 459. `GDLM_DUALHUG=0` = the old rank. Open: the sim catches a ship
meeting a slope tip centre-first with a 15-unit snap onto the face; in GD its 9x9 inner box may reach the tip 2-3 ticks
later and kill it (probe mod question).

**The dual lab, GDLM 79 (2026-11-28; Evgeni: "Can we set some auto lab about duals i will run in gd")**: `node tools/duallab.js`

**The dual lab in GD, Evgeni's hand runs (2026-11-28, probe logs 1795906518138..752187)**: his 7 runs from the level start,
replayed with their own presses (`node tools/probe.js diff <log> --level levels/gdlm_79_dual_lab.gdlvl`), die on the
game's own death step in our sim, every one: cube and ship mirrors, cube holes, ufo holes, cube + ship -- so the dual
portal's spawn, the mirrored gravity, the 10-row band and mode portals in dual match. One rule was wrong: **after a solo
portal a flyer's band centres on the last CUBE (no-band) mode portal either player touched in the dual**, else on the
survivor's own last mode portal; the solo portal itself does not count, and that portal becomes the survivor's last portal
(so a same-mode portal at another height re-bands it). Fitted on three solos of the hands-off run (2026-11-28 night, log
1795908590815): ship + cube and wave + cube lift the flyer 3 rows (player 2's cube portal at y 255 -> floor 90), ship + wave
does not (player 2's wave portal at the roof leaves floor 0), and the lifted ship falls back at the next station's ship
portal (y 75). With it the whole 192-press run dies on the game's own step (16687, the spike at block 722). Open: the game
takes the solo portal ~7 steps earlier than the sim (portal box width?), and player 2 rises a little faster just after a
dual portal in "ship + wave" (2.58 / 3.44 vs 2.46 / 2.82 rows a block in); neither changed the outcome. In "2 wave + cube" player 2's cube portal at y 255 set the solo wave's floor to y 90: the wave jumped
3 rows up off the ground, the camera with it (his "screen switch"), and it flew over the ground-only cube and dual
portals of the next station to the end. Fixed in lib/dual.js (`dualPY`, `soloY`); the lab's cube portals between stations now
fill the band. Practice attempts (from a checkpoint) are not diffed yet: `probe.js diff` replays from the level start only.
-> levels/gdlm_79_dual_lab.gdlvl, 13 stations from GEN.dual (styles 1-5: cube / ship / wave / ufo mirrors and holes, cube + ship /
wave / ufo, ship + cube / wave, wave + cube, cube and wave swaps), each from a cube run-up and back to an upright cube. Its
53 planned presses clear with both players in the sim (`--check`); `.probe.json` holds them as ticks for
`node tools/probe.js play save:"GDLM 79 dual lab" --launch --events levels/gdlm_79_dual_lab.probe.json` (the probe logs p2
every tick in a dual). Not run in GD yet: a station that dies there and not in the sim is the first dual fact from the game.

**Band kept on the dual portal, every tick (2026-11-29, Hexagon Force at 48%):** a player touching a portal of the mode it is
already in (the second of a stacked pair) used to re-centre the band on THAT portal (the single-player rule), so Hexagon
Force's dual ships flew a 300-600 band instead of 240-540 and both ended in the top lane (Evgeni: "the ships ended on the same
side"). Its spikes sit on 240 and hang from 540, so 240-540 is the level's own band. dualStep now re-sets the band from the
dual portal after every dual tick. Unchecked in GD (no probe log of it yet).

Two players, one button. A level with dual portals (286 on, 287 off) steps through `GD.dualStep`; a level
without them runs exactly the old code (`w.hasDual` false). Player 1's fields stay at the top of the state
(`s.y`, `s.mode`...), player 2's are in `s.p2` (a fresh object every tick); x, tick, speed, triggers and the
band flag are shared. The viewer draws both players and the band lines.

What GD 2.2 does, read from iArtie's 2.2081 decompile (`local/src/GD-2.2081-Decompiled`, a clone for
reading only; GJBaseGameLayer `toggleDualMode`, `playerWillSwitchMode`, `flipGravity`, the DualPortal /
SoloPortal cases; PlayerObject `copyAttributes`):
| rule | source | in sim | checked |
|---|---|---|---|
| dual portal: player 2 = a copy of player 1 (place, mode, size, y speed), gravity flipped (y speed halved) | toggleDualMode -> spawnFromPlayer (body not in the decompile; copyAttributes is) | yes | tests/mechanics.js |
| same input for both; either death ends the run (`why` "player 2: ...") | update loop steps both | yes | tests |
| mode and size portals switch ONLY the player touching them | switchToFlyMode(player) / togglePlayerScale(player) | yes | tests |
| a player switching into the mode the other is in takes the other's opposite gravity (ship, cube, ball, UFO, robot, spider, swing; NO wave case in the decompile: gap or real, unknown) | playerWillSwitchMode | yes | - |
| gravity portals, blue/green orbs, gravity dash orbs, blue pads flip the other player too while both are in the same mode (they stay mirrored); ball taps, swing flips, spider teleports flip only their own | GJBaseGameLayer::flipGravity vs PlayerObject::flipGravity | yes | tests (portal) |
| solo portal: the player that touched it goes on (player 1 copies player 2 when player 2 touched it) | toggleDualMode(false) | yes | tests |
| in dual every mode has a floor and a roof | checkCollisions: `isFlyingMode = ... || m_isDualMode` | yes | - |
| band in dual: centred on the DUAL PORTAL for the whole dual part (a mode portal in dual changes only its height); height the larger of the two players' bands: cube and ball 270, floor and roof (GD, 2026-12-25, `GDLM_DUAL270`), robot 270 too (GD, 2027-01-02, `GDLM_ROBOT270`) | processCameraObject: in dual the camera object is the dual portal (m_lastActivatedPortal2); updateDualGround's body is not in the decompile | yes | centre: Hexagon Force (re-centring on a player's ship portal opened a gap over its corridor at 432; the solve flew over the spike roof and died at 499); height: 7 stretches of community levels |
| speed: shared (both players are at one x) | - | yes | - |
| camera: centred on the band (animateInDualGroundNew, tween 0.4 s) | decompile | viewer only | - |
Not modelled: two-player mode with two different buttons (both are pressed as one, GDLM_TWOPLAYER), start-in-dual (level setting), the
cube hitting the band roof head-first (treated as safe, like the ship).

Solvers: the state key has player 2's part (`GD.dualKey`); portal requirements (no-skip) count either
player's used objects and either player's distance; dual levels go to the sweep (the exact cube solver
knows one player).

Official levels (dual portals): Hexagon Force 351.7-503.4 (cube), 640.3-709.8 (mini ball), 944.8-995.2 (mini
ship); Blast Processing 512.3-554.0 (wave); Deadlocked 859.2-910.9 (wave). Before this, 286/287 were
"unsupported" (a death on touch, and NOT on the no-skip list), so Hexagon Force's "beaten" and Blast
Processing's 78% went around every dual portal: secret ways. Their saved routes, replayed with dual:
Hexagon Force dies at 362.8 (player 2 on a spike), Blast Processing at 564.4.
Re-solved with dual (2026-11-24, physics 1d59689, `difficulty_solve --resume`, checked by tools/skips.js and a replay):
- **Blast Processing: beaten** (was 78%, and that 78% went around its dual): all 18 portals taken, 0 of 46 orbs/pads
  skipped; two players from block 511.6 to 553.3 (wave dual).
- **Hexagon Force: beaten** (2026-11-24, physics 23634a9, a full solve from the start: 568 s solve, 25 min with the
  viewer's route): all 37 portals taken (11 of 75 orbs/pads untouched, none of them a skipped portal), through all
  three dual parts: 350.7-502.4 (cube, then ships), 639.5-708.9 (mini ball), 943.9-994.3 (mini ship); ends at
  block 1035.5. On 1d59689 it had stopped at 553.8 (a decoy orb, fixed by physics 36ca0ac); a `--resume` after the
  landing buffer (fee98db) died at 459.8 in the dual ships because the kept prefix was planned without the buffer,
  so after a physics change that alters cube timing, solve dual levels from the start.
- Deadlocked's wave dual (859-911) is past its current stop (695); not reached yet.

### Solver and trigger fixes from the official re-solves (2026-11-24)
- **"A portal that changes nothing" is judged at the portal's centre** in the sweep, as skipCheck judges it. Judged 15
  units past its right edge, a ball flipping gravity in Electroman's lower lane (block 804) had normal gravity there:
  its untaken normal-gravity portal passed the sweep, won, and the final skipCheck rejected the whole solve. Electroman
  is beaten since (all 21 portals). `tools/stuck.js <n> --x <units> --sweeps` found it (the real solver from the same
  start with one setting changed at a time: only `allowSkips` beat it, so the no-skip bookkeeping was the cause).
- **A touch trigger's box is 30x30 times its scale** (32, 128/129). Dash's touch spawns on its invisible platforms
  (1268 at y 195, y scale 1.1) were missed by a mini cube standing on the platform (centre 24 above; the unscaled limit
  15 + 9): the next platform never rose. With it, routes that take the mini portal get to block ~130 (they died by
  116.5). Dash's spike group 265 also uses a **collision trigger** (1815: blocks 80 = 1 and 95 = 2 collide -> spawn
  group 545, a stop on the group's drop): collision blocks/triggers are not modelled; here the platform touch spawns
  the same stop (group 540), so it matters only for timing.
- **Orbs, pads and dash orbs may be skipped** ("No secret ways" above).
- `tools/humanroute.js`: every official route's busiest second, shortest gap and holds through jumps. Ship stretches
  in Stereo Madness (358-386: 14-18 presses a second), Back On Track (459-510) and Polargeist (342-378: gaps 25-46 ms)
  clear only with inhuman input: the known ship-height mismatches (physics leads, not route bugs).

**Flying duals start with an alignment landing (Evgeni 2026-12-13).** "Almost everywhere after the dual there is some
landing/release for alignment, otherwise duals are impossible to do pretty much normally." The dual portal spawns player 2 as a
copy of player 1 with gravity flipped, so the two are mirrored only when the copy happens at the band's middle; and in a level
without "Fix Gravity Bug" (every main) a flipped ship pulls differently from an upright one (the falling-bug threshold above),
so mirrored ships drift apart even on the same presses: Hexagon Force's 2x dual ship (blocks 426-502) enters mirrored to 0.1
units and drifts to 22 (median) / 122 (max) on its saved route, which never puts both on the floor and roof together; held
ships there pull 0.108 a tick upright and 0.086 flipped. Releasing (or landing) until both sit on the band's floor and roof
lines them up again. `tools/dualalign.js <level> [--from --to --svg]` measures a route's mirror error, how often both sit
on the edges and how symmetric the stretch is; the mains' flying duals on their routes (2026-12-13): Hexagon Force 426-502
ship never aligned (median 22), 639 ufo never (8), 682-709 ship never (1: stays mirrored), 944-994 ship both on the edges
after 1.03 s (2), Blast Processing 512 wave never (43), Deadlocked 858-910 wave never (4). The solver keys both players and
does not steer toward the mirror (GDLM_DUALALIGN keeps 20% of a CUT front for aligned states; Hexagon Force's dual ship never
cut, peak front 3127, and took 81 s of a 134 s sweep); `GDLM_DUALMIRROR=N` (default 500 since 2026-12-13, 0 = off; PERF.md) ranks a flying dual's front
by mirror error first. Our generators: GEN.dual's flying pieces start on the floor and roof (no press for ~10 columns) and
`dualReset` adds a settle lane mid-way in 40+ column pieces (tools/sectiongen.js).

## Rotated gameplay (id 2900): IN the sim (2026-11-25, first version)

Only Dash (lv22) of the 22 main levels uses it: 20 triggers from block ~71 (before this, Dash stopped at block 75). The
rules are gdsolver's (github.com/gdsolver/gdsolver, MIT; dp/src/dp/frames.hpp, step.hpp, level_loader.hpp: GD's
disassembly and their mod's dumps on lv22), not yet our own recordings. Code: lib/physics.js "rotated gameplay";
test: `node tests/rotated.js`.
- **Frames.** GD turns the gameplay, not the world. A state is stepped in its FRAME's coordinates (s.hd: 0 = +X, 1 =
  -X "reverse", 2 = -Y, 3 = +Y), against the level turned into that frame (`frameWorld(w, hd)`, built once per frame and
  kept on the world: objects moved, mirrored (flipX toggled, rotation negated) and turned a quarter, move-trigger
  offsets and touch boxes turned too). So every rule stays "x is the travel, y is up". GD's local up is +Y for the two
  horizontal headings and +X for the two vertical ones (gdsolver: frames 1 and 3 both have up = +X), so 1 and 3 are
  mirrors, and s.grav / s.vy keep meaning GD's upside-down flag and y speed. `GD.worldXY(s)` = the world position.
- **Keys** (settled by gdsolver against GD's members): 167 = travel direction (gnddir: 1 up, 2 down, 3 left, 4 right;
  this, not the rotation, picks the frame), 166 = gravity direction (mvdir, same numbers: upside down when it points
  along the new frame's up), 169 edit velocity with 583 (velocity mod Y; 169 without 583 = 0), 584 override, 170
  channel, 171 change channel, 173 target channel, 172 channel only (switch, no turn), 115 ord.
- **The turn** (PlayerObject::rotateGameplay): the world point carries over; onto the other axis the y speed becomes
  583 x the travel speed (GD's local sign); a turn that only reverses keeps it (halved if the gravity flips); ground
  contact and the flying band end (floor = the ground again in a horizontal frame, none in a vertical one).
- **GD's trigger queue** (checkSpawnObjects): the triggers the player passes sit in per-channel buckets (170), each
  sorted once (ord, then the channel's axis from the first 2900 that switches to it), and each tick GD walks ONLY the
  active channel from its cursor, stopping at the first element not passed -- along world x, or world y while the frame
  is vertical, backwards when the channel's reverse bit (set by a switch whose travel is -X / -Y) is on. So Dash's move,
  spawn and toggle triggers inside turned stretches fire by their channel, and channel 0's wait. A level with no 2900
  and no channel keeps the old plain x walk (T.byX): nothing changes for the other levels (tests/tas_progress.js,
  `mains.js status`: 21/21 still clear). The turn applies at the start of the tick after the crossing (= GD's "after the
  move, before the button"), so a spider tap on that tick is taken in the new frame.
- **Progress.** x is not "how far" in such a level, so states carry s.d (distance travelled) and tools use
  `GD.progressX(s)` (= s.x elsewhere): the sweep's furthest state, difficulty_solve's resume points and dieX.
  Run length: `GD.maxTicksOf(w)` (3x the usual for a level that turns). The no-skip rule there counts a portal as passed
  when the player crosses it in its frame within 150 units across (skipsTurned / skipCheckTurned).
- **Trap portals** (lib/physics.js TRAPS, solveSweep's fallback): Dash's 1x speed portal at x 2745 (beside the cube
  portal) is not a requirement: at 1x the mini cube meets spikes a move trigger lowers into its lane at x ~3460, at 3x it
  passes first; gdsolver's real-game plan goes under it. When a strict sweep finds no way, it sweeps again ranking skips
  last; a route found that way names its skipped portals in `trapSkips` -- check them against a real-game plan, then
  add them to TRAPS. Cost: a sweep that fails runs twice, and the second (skips allowed) is much wider: Dash from block
  67 took 44 min in all against ~40 s for the strict one alone (2026-11-25). `noTraps: true` skips it.
- **Checked so far:** gdsolver's real-game plan (tools/tas.js 22) goes down Dash's first turned stretch and back with
  GD's own landings (world x 2143.5 after the first tap, the turn back at y 135), but only with two spider presses
  moved 3-5 ticks later (`tr22`-style nudges): our tap comes ~2-3 ticks before GD's relative to position there, while
  earlier spider taps in the same plan need today's timing (one tick later dies at block 40 on a saw). OPEN: the spider's
  input timing vs GD; tas_progress stays at 75 until it is understood.
  `node tools/tas_trace.js 1740,1790 22 --nudge 1742:3,1744:3,1906:5,1908:5` shows it.
- **Block ~127 (fixed 2026-11-25):** not the move units or the touch box -- a "flip on head hit" modifier (2866) locked
  to the player there; see "Gameplay modifiers" below. With it and the time warp at x 4535 the nudged plan goes on to
  block 179 (x 5366), where it dies in a swing stretch (swing physics, open).
  Our solver (difficulty_solve 22 --resume, 2026-11-25, 2.0 h) gets further than the plan: through that swing to the
  second turned stretch, where a swing turned to travel +Y dies on a block 30 ticks after the turn (world 6746, 266).
- **Dash orb line, teleport options (2026-11-30, from gdsolver's port of GD's disassembly, dp/src/dp/upd.hpp startDashing and
  modifiers.hpp TpForce):** a dash goes along the orb's angle ON SCREEN -- a = -rot (+180 flipX), mirrored into (-90, 90],
  clamped to +-70, dy per x = sin a / |cos a| -- and the gravity plays no part (the old rule was sin, times the gravity: a 45
  degree orb climbed at 35 degrees, and DOWN when upside down). A teleport's key 354 sets the gravity after the move (1 normal,
  2 flipped, 3 toggle), key 345 a static force: the velocity SET to key 346 along (portal-like exit ? 180 : 90) - the exit's
  rotation, plus 180 when the exit is flipped (since 2026-12-25, `GDLM_TPEXIT`) (443: added instead; 347 redirected force not modelled; 352 / 353 are ignore X / Y). In the mains only Dash has
  either: its 747 at block 434.5 (354 = 1, force 18) turns the upside-down cube to normal gravity going up at 18, to the yellow
  orb and the -45 degree green dash orb at 444 that carries it over the wall at 453; its 2902s at 518.5 / 525.7 (354 = 1) put
  it on top of the sky ledge at y 1800 and back down onto the ship + 3x portal. Before, every sweep rose past the room into
  the sky and walked the ledge's underside (block 562, "skipped a portal": the teleport at 525.7). UNCHECKED in our own probe
  runs; `node tests/dash_teleport.js`; GDLM_DASH_OLD=1 / GDLM_TP_OPTS=off = the old rules. `tools/stuck.js --sweeps --bounded`
  (progress x, turned gameplay) found it.
- **Dash's rotation maze, blocks 500-625 (2026-11-30, the next lead):** with the dash / teleport fixes the resume gets to block
  623.6 (65.7%, progress x 18708), "skipped a portal": the 2902 at (15555, 615). The route goes ONCE round the loop of paired
  2900s (16125 / 16131, 16005 / 16011, 15399 / 15405: up the right wall, left along y 770, down, right along y 523) and passes
  under that teleport. gdsolver's notes on GD's own runs (dp/src/dp/triggers.hpp "--chanmove", dynamics.hpp g_xTrackCh /
  "THIRD crossing of x=15,765") say GD sends the player round it TWICE: a Move on channel 10 at x 15945 fires only on the
  second pass (t 14378), the ship portal (15765, 555, group 309) is toggled off at t 10100 and on by a channel-10 Toggle at
  x 15765 on the third crossing (t 14272), and the ship flies there at t ~14673. So passing that teleport's x on the first
  pass is not a skip; a strict sweep still calls it one. Next: let the skip check count a portal in a loop only once the
  route leaves the loop (or add it to TRAPS), and check the route takes the second pass and the ship. `tools/stuck.js 22
  --x 18708 --sweeps --bounded` reproduces it in ~30 s per sweep; allowSkips gets past.
- **Dash after the maze, and Evgeni's clear (2026-11-30, evening):** with the maze's first-lap teleport a trap portal
  (lib/physics.js TRAPS), a resume went from block 856.8 to block 1249.4 of travelled distance (a spike at world (2207, 29), the
  backwards run at the end); every bounded sweep from 600 units back stops there too (`stuck.js 22 --x 37482 --sweeps
  --bounded`). Evgeni then beat Dash on a recording (Videos/Captures `GD claude-rec 2026-11-30_22-51-06.mkv`, windowed GD
  `--window 161,97,1598`, `replay_run.js ... official:22 --any`): 4 of his 5 deaths agree with the sim; his clear's presses
  (local/replays/..., also local/tmp/dash_clear_2251.json) die in the sim at world block 381 (progress 416.7) on a hidden slope
  1746 turned -90 right after the swing -> spider + gravity portals, inside two H blocks (1859, scale 2.89).
  `GDLM_HSLOPE=1` (experiment: an armed H block makes slopes head-safe as it does blocks) takes his clear 10 blocks further, to
  a spike at world 11740 (block 426.7): not settled. Next: frame-check his clear around 11300-11800 (`tools/framecheck.js`,
  the video's take-offs) to see what the spider really does there, then go on to block 1249.4 with his inputs as the guide.
- **Dash's "block 1249.4" was not real (2026-12-01):** the 2902 at (15555, 615) fired while the player was in a turned frame
  (hd 1), and the sim put the TARGET's world point straight into frame coordinates: world x -15555. The route then "travelled"
  16,000 units through empty space and back into the level's start, so the 856 -> 1249 progress was fake. Fixed (lib/physics.js:
  the target goes through toF into the frame). The honest stop is back at the maze, about block 650. Lesson: a big jump in
  progress after a teleport needs a look at the world x (tools/spotmap.js shows it at once).
- **Area triggers (3006 Area Move, 3007 rotate, 3008 scale; all three in the sim since 2026-12-25 and checked in GD, LABS.md; this note is from 2026-12-01):** Dash uses them from about
  x 16485 (an Area Move on group 387, the ship's 3x corridor after the maze). Keys (flowvix.github.io/gd-info-explorer/props,
  names only): 51 target group, 222 length, 218 move distance (220 offset, 252 offset y, 231 move angle, 241 xy mode with 237 /
  239 move x / y), 242 / 243 ease type / rate, 261 ease out on with 248 / 249 its type / rate, 262 direction (0 all, 1
  horizontal, 2 vertical), 263 / 264 mod front / back, 276 inbound, 282 deadzone, 283 two directions, 538 centre (-1 = P1;
  -3 .. -11 screen points), 287 relative. GD's formula as gdsolver ported it (dp/src/dp/dynamics.hpp areaValue / areaDisp):
  s0 = objX - (playerX + offset); s = s0 * (s0 >= 0 ? modBack : modFront), modFront negated when two-direction; x = s / length;
  r = clamp((x - dz) / (1 - dz), 0, 1); u = inbound ? 1 - r : r; no effect when u >= 1, else k = 1 - ease(u) and the object
  moves k * distance along (angle - 90) degrees (or k * (moveX, moveY)). Checked against Dash's stop at block 780: its two
  Area Moves (x 16485, groups 387 down 150 / 391 up 150, inbound, length 450, deadzone 0.2, centre P1) leave everything within
  ~90 units of the player at its editor place (u = 1 there), so they move only blocks out ahead and behind -- a look, not the
  ship's death. The 3x ship's stop at 780 is a separate question (solver or ship physics). Area Moves stay out of the sim
  until a spot needs them (an Area Move that is NOT inbound, or with a centre ahead of the player, would).
- **Dash's 3x ship at block 780: the band follows a Static Camera (2026-12-01, IN the sim):** the resume stopped at block
  780.3 (world 18176, 675), every input dead. Not the solver: a free search from world x 17400 (every tick, y merged to 2
  units) never got above y 675 past x 18030 -- the ship portal's band ceiling (portal at 15765, 555: band 390-690). Evgeni's
  clear (Videos/Captures 2026-11-30_22-51-06.mkv, ~117 s) climbs the corridor to ~y 760 over the dome at x 18200. GD: a Static
  Camera (1914) on the Y axis opens "branch A" of getMin / MaxPortalY, where the band is read off the ground sprites and
  rides with the camera (gdsolver dp/src/dp/bands.hpp "STATIC CAMERA"; level_loader.hpp). Dash's 1914 at x 17775 (axis Y,
  1.3 s, ease in-out) moves the camera to its guide at y 765, the next (18345) to 615. lib/physics.js `staticBand`: in a
  clamped band (not Free Mode, unturned) past the last x-crossing 1914 (no channel, not an exit, axis not X only), the band
  is centred on the camera's y, eased from the previous trigger's target by x; height = the portal's H. With the ceiling
  lifted the search flies through. Only Dash has 1914s among the mains: the other 21 saved routes replay the same.
  The band's own 120-tick slide: measured from halfway on (GDLM_BANDSLIDE, rule table). UNMEASURED: the zoom (GD divides the band by it), exit (110) and channel triggers.
  GDLM_STATICCAM=off = the old band. The Area Moves there (above) only shift blocks out of reach: still not in the sim.
  **A target that a trigger moves (2026-12-25, IN the sim, band UNMEASURED in GD):** Spectral Mansion's 901 (x 16410, 1710 down over 8 s)
  carries the object its camera (1914 at x 19785) aims at from y 3045 to 1335 before the camera is met. The sim read the target where
  it was built, put the ship's band at 2895-3195 and let the route fly over the rest of the level: a false clear. Now the camera takes
  the target's place as the player crosses the trigger (`staticAim`; a target moved later does not move the view, seen in GD, GDLM 84),
  or goes with it when key 212 is set (GUESS: "follow"). What moves such a target counts as gameplay (markLive). `GDLM_STATICTGT=0` = as
  built; `node tests/static_band.js`.
- **Dash BEATEN in the sim (2026-12-01, 21:28 UTC):** with the static-camera band the resume went 780 -> 854 -> 904 -> 938
  -> 1049 (the tower) -> the end in about 2.5 h of solver time, restarted from its checkpoint after each 30 min watchdog stop
  (`difficulty_solve.js 22 --resume --no-traps`); one brief stall at block 877.7 passed on a back-off. Route: 178 inputs,
  22,433 ticks = 93.5 s (Evgeni's real clear: 93.87 s). All 22 mains now clear in the sim.
- **Debugging a stuck spot: start far enough back.** `stuck.js --back 200` began at world 17976, already too low to climb
  the corridor, and read as "no way". From 30 blocks back its exact merge runs out of memory; a coarse search (y to 2 units,
  vy to 1/3, input every 4 ticks) answers in about a minute. The envelope (lowest / highest y alive per x column) shows a flat
  cap at once: here 675 = a band ceiling.
- **Not modelled yet:** touch-activated 2900s (none in Dash), a 2900 inside a toggled-off group, the dash orb's angle
  clamp in turned frames (gdsolver --dashframe3: our frame-turned rotation stands in for GD's -90 / +180 offsets, unchecked), the 2899 options trigger (disables P1 controls; consumed, no effect),
  moving objects' lock-to-player / move-to-target state across a turn, the camera turning with the gameplay (the viewer
  draws turned stretches in world coordinates, unturned).

**A turn ends slope contact (TURN_EDGE, 2026-12-14, GDLM loop lab v2; GD unchecked):** rotateGameplay clears `slopeEdge`,
so a cube turned while on a slope is not slope-launched the next tick with its new gravity (it was, and hopped inward at
every turn of the loop lab). `GDLM_TURNEDGE=0` = the old way. Checked: the ring lab and RainbowRoad move the same with it
on and off (routecheck). The new vy on a turn onto the other axis is modY x speed; a 2900 with 169 = 1 + 583 = +-1 sets
its sign (LOOP.md). A turn placed mid-way along a 45-degree cell drops the cube ~0.6 block: put turns on cell corners.
**GD run 1 of the loop lab (2026-12-14): neither rule matches GD.** Turned on a 45 with slopeEdge set, GD did NOT launch at
the lower-right turn (rot -90) but DID launch at the upper-right one (flipX): vy -7.405 into the ring (tools/turnvs.js,
LOOP.md "GD run 1"). The sim launches at both with `GDLM_TURNEDGE=0` and at neither by default. Until a lab pins the rule,
build turns where the cube is in the AIR (loop lab v3: a one-cell gap at each 45 corner), so the rule cannot matter.

## Start settings from the level header: IN the sim (2026-11-25)

GD 2.2081 LevelSettingsObject reads kA2 start mode (0 cube, 1 ship, 2 ball, 3 UFO, 4 wave, 5 robot, 6 spider, 7 swing),
kA3 mini, kA8 dual, kA11 flipped gravity; GJBaseGameLayer::setupLevelStart applies them: flip, dual (player 2 the other
way up), mini (both), then the mode with no portal. lib/physics.js startOf() / startState0(); test `node tests/start_settings.js`.
Before this only kA4 (speed) was read and every level started as a normal cube: Bloodbath (community 10565740, kA2 1)
died at block 18 as a cube. No official or GDLM level sets any of them, so no saved route changes.
- ASSUMED: the flying band of a portal-less start sits on the ground (floor 0, ceiling the mode's band); in dual it is
  the dual band at the start y. Not measured in the game.
- Not read: kA20 reverse gameplay, kA28 mirror (view only), kA2 values in platformer levels.

## Gameplay modifiers (2866, 1813, D 1755, H 1859) and the time warp (1935): IN the sim (2026-11-25; D / H 2026-11-28)

From gdsolver's reading of GD's disassembly (GJBaseGameLayer::collisionCheckObjects, PlayerObject::didHitHead) and
their dumps on Dash; code in lib/physics.js, objects in lib/objects.js; `node tests/modifiers.js`.
- Touching a modifier sets a per-player counter to 2; PlayerObject::update counts it down every tick (s.fhArm, s.najArm).
- **2866 flip on head hit:** while armed, a head that reaches a solid flips gravity and the player stands on that
  ceiling (y = face - half, on the ground at once; GD: Dash t=2,748 -> 2,749). **1813 no auto jump** ("J block"): armed
  with it, that flip also drops the held button -- no jump off the ceiling until it is released (s.najHold). Fingerdash
  has 11 1813s and no 2866: there a LANDING on one drops the hold (GD 2026-12-24, `NAJLAND`). Dash has one of each in group 59 at (3735, 165), which a move trigger
  locks to the player for 2 s from x 3735: a red pad throws the mini cube into the ceiling at x ~3790 and it lands on
  it upside down (before this the sim killed it there: block ~127). OPEN (gdsolver): GD flips 42 ticks after arming,
  where the counter says 2 -- there is a second reader of the arm in collidedWithObjectInternal not modelled.
- **1755 D block and 1859 H block** (2026-11-28; H seen in GD on Dash 2026-12-24, D's slides on Hellgate 2026-12-23; what they do is from GD Creator School: D "let the
  player safely touch blocks when in the wave gamemode", H "touch the underside of blocks in the Cube/Robot/Spider
  gamemodes"): armed the same way (s.dArm, s.hArm). With D armed the wave neither dies sliding off a block's end ("block
  edge") nor flying head-on into a slope (it slides the slope); its tiny kill box inside a block still kills. With H armed
  a cube / robot / spider whose kill box reaches a block from the head side is set under it (speed toward it dropped)
  instead of dying -- only where it would have died, so no other run changes. Before this both were decoration. Fingerdash
  (36) and Dash (22) have letter blocks: their routes can only gain from it (a death skipped), but a D-armed wave now
  slides a slope it used to pass over head-on: re-check both mains (`node tools/mains.js status`) on the PC. Our joins put
  D cells at every wave portal (lib/scenejoin.js; knowledge/section_types.md "Where each mode can slide"). The S block
  (1829, stops dash orbs) is still not simulated. To check in the game: GDLM 77-style station, a wave sliding off a ledge
  end with and without a D block.
- **1935 time warp** (key 120 = the time scale): from the tick after the player's x passes one, the x advance, the y
  move and the velocity change of each tick shrink by that factor (a scale above 1 does nothing to them: GD speeds the
  scheduler instead). Dash: 0.2 from x 4535 to 4615 (gdsolver: dx 1.950 -> 0.390, dvy 0.215 -> 0.043). Read off the
  player's world x, in levels that have one (w.warps); not a channel-queue trigger here (Dash's sit in channel 0).

## Orbs and pads per mode (2026-11-28)

Evgeni: "need to remember some gamemodes dont interact or i dont remember how exactly, with orbs (for example wave)".
`node tools/orbmatrix.js` prints what each orb / pad does in each mode in our sim (mid-air press for orbs, ground touch for
pads, against the same run without it); `--write` -> `knowledge/orb_modes.json`, which `works(mode, thing)` reads for the
generators; test `node tests/orbmatrix.js`.

| | cube, ship, ball, ufo, robot, spider | wave | swing |
|---|---|---|---|
| yellow / pink / red orb | launch (pink none in UFO) | **nothing** | takes the press instead of the swing's own flip, then the launch |
| black orb | down | **nothing** | as yellow |
| blue / green orb | flip | flip | flip |
| dash orbs (1704, 1751) | dash | dash | dash |
| spider orb (3004) | teleport the way its arrow points | teleport the way its arrow points | as blue |
| yellow / pink / red pad | launch | **nothing** | launch |
| blue / spider pad | flip | flip | flip |

Why the wave ignores them: GD's ringJump (0x4f6f50, read in gdsolver dp/src/dp/buttons.hpp) still sets a jump orb's
velocity, but the wave sets its own vertical step from the button every tick, so nothing shows; the gravity flip is kept.
Flying modes (ship, UFO, wave, swing) take an orb only on a press, never by holding into it (gdsolver constants.hpp, "Rings in
flight"). From the decompile and our sim only: **unchecked in the game for the wave with pads, the spider orb / pad in the
wave, and every swing row.**

**The lab: GDLM 80 orb lab** (`node tools/orblab.js [--check]` -> `levels/lab/gdlm_80_orb_lab.gdlvl` + `.probe.json`): 17
stations, one row each (wave over yellow / pink / red / blue / spider pads and tapping a yellow / spider orb; swing tapping
yellow / pink / red / black / blue / green orbs and over the yellow / red pad; the black orb's dive in cube and ship, put on
the sim's own path). No hazards, a roof, every station reset to an upright cube, so a different answer never ends the run.
Each station's sim prediction (taken, vy the tick after, y range, gravity) is in the probe file's `sim`. The sim's black
orb in the ship gives vy -6.3 the tick after, not the decompile's -14: one of the rows to read.

**Played 2026-11-29** (probe mod v0.7.0, from its record, not installed; Evgeni's go; hands-off, the lab's 12 presses):
complete. `node tools/labvs.js levels/lab/gdlm_80_orb_lab.probe.json` lays the log over each station (game y = node y - 90;
highest / lowest y from half a block before the object to the next station). **Agree (9):** the wave ignores the yellow /
pink / red pad and the yellow orb; the swing ignores the black orb; the swing's yellow pad (100); the wave's spider pad and
spider orb flip it to the roof (game 295, sim 290: the wave keeps 5 off a block roof in the game, our 10 is the band's
clamp); the swing's blue orb (285). **Fixed 2026-12-25 (4, `GDLM_SWINGORB`):** the swing's
yellow / pink / red orb peak at 73 / 45 / 126 and its red pad at 202 in both. **Differ (4):**
- black orb: cube 77 vs 67, ship 146 vs 137 (the highest point before the dive, ~10 higher in the game);
- wave blue pad: game reaches the roof (290), sim stops at 251;
- swing green orb: game 285, sim 245 (both end upside down).
Not fixed yet: these four rows are for the physics session (lib/physics.js orbs / pads in swing and wave).

## Not in the sim yet (the game has it)

Modes/portals: mirror. Teleport portals (747) are in, unchecked: same x, speed kept (unless a static force, key 345: see "Dash orb line, teleport options"), exit height = portal y + key 54 along the portal's turned axis (54 x cos(rotation)), but the full 54 straight up/down when key 55 is set or the portal is turned a quarter (90/-90/270: cos would make it a no-op; Deadlocked's ball part 441-561 passes only so, neither "no move" nor "x moves by 54" does -- "angle mod 90" fits the same cases) (fitted on Deadlocked, 2026-11-23: its -53 degree portal at block 76.5 needs the turned offset to pass under a spike; its -46 degree portal with 55 at 360.8 lands exactly on the gravity + speed portals 224 below; whether GD also moves x is not known; smooth teleport and the 2.2 options 345+ not modelled); first used by Deadlocked at block 77, Fingerdash 205, Dash 435. Triggers: count/pickup items,
scale, follow, on death, collision blocks, area triggers, gravity trigger. Others:
keys and user coins (collectables only), start positions (levels always start at x 0), practice
checkpoints, speed portals touched mid-air at a slant, force blocks, platformer mode, dash orbs'
unknown props 586/588.

OPEN, found by the community demon study (2026-11-25, DIFFICULTY.md "Community demons"):
- **An upside-down wave on the band floor meeting a floor slope goes UNDER the ground.** Problematic (7116121), dual
  wave at 2x, tick 6655, block 325.9: player 2 (gravity -1) slides on the dual band's floor at y 10, meets a rising
  45-degree slope (id 305, y 0..30) and the slope code seats it on the slope's underside at y -5 (onSlope, grounded):
  below the ground. The slope code takes the slope as the surface facing the player's gravity. What GD does there is
  not known (slide up the slope as a right-way-up wave does, or die head-on). Until then routes through upside-down
  waves along floor slopes are not trusted (Problematic's 13/17/33 ms wave taps at blocks 321-323 lead into it).
- **Slopes turned 90 degrees and a ship on them** are unchecked: Bloodbath (10565740) dies at block 85.5, a mini ship
  into a 22-degree slope turned 90 degrees (id 311) beside a blue pad turned 119 degrees; every state dies there.

## The probe mod: the game's own state per step (2026-11-25)

The GDLM Probe Geode mod (GEODE.md) plays our saved route inside GD 2.2091 on exact steps and logs the player every
step. `node tools/probe.js result [n]` compares a log with our sim's run of the same route. What the first logs show
(GDLM 62 low end lullaby: 2 clears, 102 presses; GDLM 44 hellgate: 2 runs, both died at x 6638 where our sim clears):
- **What is per step:** the player's `m_yVelocity` changes every step (240 Hz), the level time too. Its position
  (`m_position`) changes only once per 60 fps frame, and at a frame's first step it shows the sim's state of the step
  before; GameObject's `m_positionX/Y` doubles stay 0 on the player. So timing is read from vy, positions per frame.
- **The true per-step position (mod v0.5.0, 2026-11-26):** the player NODE's position (`getPosition()`, logged as
  `p[8], p[9]`) moves on every step. At log step n it is exactly our sim's state after step n-1 (Stereo Madness: x to
  0.01 and y to 0.001 for the first 1246 steps), and the game's y is ours + 90. The logged vy at step n is the vy before
  that step's gravity, so a jump shows vy 11.18 one step before y moves: **compare positions, not vy.** Read this way,
  the first jump of Stereo Madness (press at 348) starts on the same step in game and sim, y equal to 0.001 all through
  the arc. `probe.js result` and `probe.js table` use the node position when the log has it.
- **So "jumps start one step late" (below) was an artifact** of comparing the game's vy at step n with the sim's vy at
  step n (the game's vy is one step behind). Re-check GDLM 62 / 44 with a v0.5.0 log before using those numbers.
- **GD 2.2's jump snap (found 2026-11-26, Stereo Madness in practice mode; IN the sim since the same day, see "Jump snap, foot
  margin, 32-bit x" below):** on some landings on a
  block the game moves the player's x by exactly +1.0 in that one step (normal speed; the sim lands with no x change).
  Stereo Madness's first 3324 steps have 6 of them, all landings after a jump from one block to another 120 units
  ahead and 30 higher (steps 1247, 1352, 3053, 3146, 3235, 3324; x 1618, 1756, 3965, 4087, 4204, 4320), and nothing else
  moves x off the speed. This is `PlayerObject::checkSnapJumpToObject(GameObject*)` (local/src/GD-2.2081-Decompiled,
  src/Objects/PlayerObject.cpp ~line 278): when the player lands on an object other than the last one it snapped to, and
  the two objects are a standard jump apart (normal speed 0.9: 120 ahead / 30 up, 150 ahead / 30 down, 90 ahead / 60 up;
  other speeds have their own distances, and slow 0.7 / fast 1.1 / 1.3), x moves toward `object.x + m_snapDistance`
  (`m_snapDistance` = player x - object x at the last snap), at most `maxSnapDistance` (1 unit at 0.7 / 0.9, 2 at 1.1 /
  1.3); then the object becomes `m_objectSnappedTo`. The decompile's conditions read inverted (it snaps when NO pattern
  matches) and its x / y names are mixed up: the log says it snaps on the matching patterns.
  **Settled from the log:** `m_snapDistance` is the player's x minus the block's x at TAKE-OFF (the function runs every
  step while standing on a block and only re-measures it there). Stereo Madness, take-off offset -> landing offset before
  the snap -> after: -14.22 -> -17.38 -> -16.38; 3.09 -> -0.07 -> 0.93; -7.47 -> -10.62 -> -9.62; -5.73 -> -8.88 -> -7.88.
  So a 120-ahead / 30-up jump at normal speed lands 3.15 units behind its take-off offset and the snap moves it the
  1-unit cap forward. Landings at other offsets (120 / -30, 120 / +-68 slabs, 150 / -38, 180, 210, 300 ...) get no snap.
  Seen so far only (120, +30) at speed 0.9; the other two patterns and the other speeds are from the decompile. Open:
  which block counts when the player lands across two (GD takes the one its collision loop meets first). The data:
  `node tools/probe.js result <the Stereo Madness log>`; any v0.5.0 log has the per-step x. This is likely the "x +1.0
  in one step" the Clubstep diff found below, and the drift that kills our main-level routes in the game (see the
  2026-11-26 table in GEODE.md).
- **Press timing:** a route press made after n steps starts the jump in step n+1 in the game, as in our sim (GDLM 44's
  first press: n 104 -> vy 11.18 at step 105). Positions agree to 0.5 unit for the first 8588 steps of GDLM 62.
- **(Artifact, see above) Many jumps start one step late in the game:** GDLM 62 (offset 0): of 94 jumps, 39 start on the sim's step, 48
  one step later, 7 two or three later; the share does not depend on where the step falls in its 60 fps frame (each of
  the 4 frame steps: about half 0, half +1). GDLM 44: 15 of 25 on the sim's step. A likely reading, to check next: the
  +1 jumps are the ones made by a held button on landing (GD jumps no sooner than the step after a landing, see
  "Landing buffer"), the 0s are fresh presses. The probe log has the presses: split the jumps by "button already
  down" to settle it.
- **Clubstep, the user's first attempt from the start (2026-11-25, `node tools/probe.js diff 15`: the attempt's OWN presses
  replayed in our sim):** the sim dies 1 step and 1.1 unit after the game (game: step 2445, x 3174.4; sim: 2446, 3175.5),
  so over 10 s the sim follows the game closely. The partings, in order:
  - step 225 (0.94 s): a fresh press, the game's jump starts one step after the sim's (game vy 11.180 when the sim is
    already at 10.964). Of the 24 jumps paired: fresh presses 0 x9, +1 x8; held through a landing 0 x5, +1 x1. **So the
    one-step-late jump is NOT the held-vs-fresh split** (fresh presses are late as often as on time); open what decides it.
  - step 1121 (4.67 s): the first height gap over 0.5 unit (0.54), from such a late jump.
  - **step 1285 (5.35 s): the x parting, +1.0 unit in one step.** The cube is upside down, rises into a ceiling (game
    y 225 = our 135) and the user's press there jumps it off the ceiling (vy -11.18) -- in that same step the game moves
    x by 6.19 instead of 4 x 1.298 = 5.19 (the camera also jumps). The sim moves on at speed. x stays +1.0 after it
    (6-9 s: 0.99-1.04), +1.47 by 10 s. So the x drift the stitch thread saw (1.5, 3.3, 6.2 units at its checkpoints)
    is built of such one-unit steps at ceiling (and likely floor) jumps, not of the speed: between them x is exact.
  The practice attempts start at a checkpoint and can't be replayed in our sim from there yet (diff refuses them).
- **Heights:** the game's y is our y + 90 exactly (start: game 105, sim 15), so the death at game y 267.3 is our y 177.3.
- **GDLM 52 necromancy** (playback, 2026-11-25 18:39 UTC): dies in the game at x 10765 where the sim clears; not studied yet.
- **GDLM 44 dies in the game at x 6638, y 267** while the sim clears; the first height parting is at step 313
  (x 405: dx 1.0). Read from the level (2026-11-25, hellgate thread): x 6638 is in the SECOND SHIP (ship portal 6209,
  cube portal 7139), not the wave, 6 units before a one-block stair step of the old `ship-tunnel` corridor: at x 6644
  the roof's underside drops from y 210 to 180 (and the floor from 60 to 30). With the game's y about 90 above ours
  (confirm with `probe.js result`'s "y offset"), y 267 is ~177: the ship's top at the stepped roof's corner. It fits the
  open ship mismatch below (the game's ship rides ~0.5 unit higher than ours). Hellgate v2 replaces all three ship
  tunnels with `fly-path` slope corridors (no stair steps), so the spot is gone; the real-game re-check with the probe
  is still to run on the PC. Not yet settled: the exact ship height gap that made the corner kill.

## Jump snap, foot margin, 32-bit x (2026-11-26): IN the sim, checked step by step in the game

Four changes in `lib/physics.js`, each on by default with an off switch for comparisons (`GDLM_SNAP=0`, `GDLM_LAND=0`,
`GDLM_F32X=0`, `GDLM_OBB_PLAYER=0`). Measured on the probe mod v0.5.1 logs of the overnight batch (GEODE.md "Overnight batch
2026-11-26": 21 main levels in practice + 6 GDLM levels, per-step node position) with `node tools/probe.js diff <n>` (THIS
attempt's own presses; `probe.js result` replays today's saved route, which for Hexagon Force had been re-solved since).

| | before (all four off) | after |
|---|---|---|
| main levels: sim dies on the game's death step (within 1-6 units) | 0 of 21 (17-600 units late) | 14 of 21 (BoT, SM, Polargeist, Dry Out, BaB, CLG, Jumper, Time Machine, Cycles, ToE, Electroman, Hexagon, GD, Fingerdash); Deadlocked +17 units |
| main levels where the sim dies EARLIER than the game | -- | none |
| GDLM 44 / 64 | 7090 / 4497 (game 6638 / 4104) | 6639 / 4106, same step |
| gdsolver plans (`tests/tas_progress.js`) | SM 328, BoT 493, Polargeist 909, Dry Out 415 | all four clear; 6, 7, 8, 10, 13, 18, 21 further; 19 lower (below) |

Still parting (mostly ship / ball / wave / UFO stretches, not checked one by one): Deadlocked +17, xStep +204, Clutterfunk +86, Clubstep +354,
Electrodynamix +247, Blast Processing +255, ToE2 +48, GDLM 72 +120, GDLM 52 +361 units past the game's death.

1. **Jump snap** (`PlayerObject::checkSnapJumpToObject`, decompile PlayerObject.cpp ~278; gdsolver's port in
   dp/src/dp/collide.hpp agrees). Called for every solid block the CUBE lands on (gdsolver: not for ball, robot, spider or
   the flying modes), every step it stands there. If the block differs from the remembered one, the remembered one is a
   plain solid, and the new block sits a standard jump away (per speed: side `dx`, +30; far `dx`, -30; near `dx`, +60,
   gravity-relative; table `SNAP_PAT`), x moves toward `new block x + m_snapDistance`, at most 1 unit (2 at 2x / 3x).
   Then the block is remembered and `m_snapDistance` = player x - block x. Seen in the game: side (120, +30) many times,
   near (90, +60) at Electroman x 795; far and the other speeds only from the decompile.
   - **Which block, standing across two:** GD's box test counts touching edges, so the cube lands on EVERY block under
     it (ours set y on the first and then only touched the second: the prototype's "fits no rule" came from that).
     `GJBaseGameLayer::checkCollisions` gathers the solids section by section (100-unit x sections by the object's x,
     left to right; inside a section by uniqueID = level-string order, sorted) and collides them LAST FIRST. So the block
     remembered at take-off is the lowest section / earliest object, and on landing the highest section / latest object
     is the one compared. Stereo Madness 3195|3225 and 5325|5355 -> 5445|5475 (no snap), Dry Out 6615|6645, Clutterfunk
     4875|4905: all as in the game. Pure x order and "only the first on a fresh landing" each broke several logs.
   - **Breakable blocks (143, our "one-way block") are not type Solid**: snapping FROM one never happens (Electroman's
     column of 143s at 2685 -> 2775, a near pattern the game did not snap). `s.snapNo`.
   - GD sets the snapped x as a float (`static_cast<float>`), so the sim rounds it with F32X.
2. **Foot margin 10** (gdsolver's collide.hpp, collidedWithObjectInternal: `fVar30 = 10` for a non-platformer, 15 only
   while a platformer's size change is pending, 6 for ship / UFO / wave / swing; a foot contact when the feet before OR
   after the tick's move are within it of the top; vy must not point away). Ours was a flat 15 on the feet after the move:
   Stereo Madness's cube (x 5895, feet 14.6 under a slab at 5925) landed on it where the game kills it. `LAND`.
3. **x is a 32-bit float** like GD's CCPoint: the game's per-step x advances 1.2982 / 1.2983 / 1.2984 at normal speed,
   a float32 sum of 1.29825 matches 250 steps to 0.00005, a double drifts 0.008 in that time and 0.02 over a minute --
   Electroman's yellow orb at 2565 was missed by 0.01 on it. y is not rounded (no evidence yet). `F32X`.
4. **A turned hazard is tested against the player's box turned by its spin** (GD's hazard pass: `OBB2D::overlaps1Way` both
   ways between the object's and the player's oriented boxes; `obbHit2`). Fingerdash's route grazed a -113 degree spike
   (458 at 1645.7, 156.5) by 1 unit at a corner the spinning cube does not reach; the game passed. Fingerdash plan 54 -> 164
   with this alone.

Open: plan 19 (Geometrical Dominator) 100 -> 91: its robot tops out 1.6 units under a thin slab (id 468, block 92.5) that the
old 15 margin let it land on -- the robot jump is checked only by plans. Cycles: the sim lands an upside-down cube on a
block bottom 2 steps before the game (step 1036; both snap). The y sections (`shouldUseYSection` levels) are not modelled in
the order. Debug: `GDLM_SNAP=0` etc. above; `node tools/probe.js diff <n>` for a log, `node tools/tas.js <n>` for a plan.

## Landing jump and slopes from the probe logs (2026-11-26; the physics thread)

On top of "Jump snap, foot margin, 32-bit x" above. How to compare one step at a time: `node tools/probe_frames.js <log>
<level> steps <from> <to>` (game and sim side by side; `jumps`: every cube jump fresh / held). **Game tick n's position =
our `path[n-1]`** (positions change once a 60 fps frame); the logged vy is read before that step's gravity, so a fresh
jump's 11.180 shows one tick before our 10.964 although both start on the same step: compare POSITIONS, not vy.
- **A jump on a button held through the landing** goes the tick after the landing tick, and its first tick moves at the
  full jump speed (no gravity yet): GDLM 62 step 11750, Clubstep 1110 match to 0.001 only so. A fresh press keeps gravity
  on its first tick (39 of 39 fresh jumps exact). This replaces the "wait a tick after a ground landing" rule (EXP_LW,
  `GDLM_LANDJUMP=old` for measuring): a held cube bounces 103 ticks to its first re-jump, then 105 a hop.
- **Slopes**: the cube's foot sits on the slope at x + 15 tan(angle / 2) (6.213 on a 45-degree slope, 3.541 on a 2:1;
  gdsolver's slopes.hpp, the same as GD's line under the centre + half / cos(angle)); it rides until that point passes the
  slope's top; that tick GD holds it at the top with speed 0, and the tick after it launches like a pad (one tick of
  gravity from 0, then vy 7.405 on a 45-degree slope, 3.999 on a 2:1, at 1x; other slopes interpolated; scaled with x speed:
  2x = 9.208 MEASURED 2026-12-21; and only after 24 ticks on the slope: a shorter ride launches ticks/24 of it, "Slope launch
  speed" in CLAUDE.md Calibration, `probe_frames.js ... launches`). GDLM 52 steps 805-837 match to 0.05 units; `GDLM_SLOPE=old` = the old corner rule. Cube and wave only (the
  launch: cube only): the wave gains in gdsolver's Fingerdash plan (295 -> 300, tried mode by mode) and in GDLM 44's wave
  log (parting 1425 -> 1545); for the ball it closed Hexagon Force's ball part (block 221), and ship / UFO / robot / spider
  change nothing in the plans, so they keep the corner rule until a probe log shows them on a slope.
- **Yellow pad** 16.000 in cube and ship (the user's "auto play area" run): `sure` in lib/objects.js.
- With the jump snap above plus these two: GDLM 62's whole 62 s playback matches the game in x and y at every frame,
  Clubstep's first attempt (2445 steps) with no parting at all, GDLM 44's runs in x to the end; the 21 main-level playback
  logs die on the same steps as without them (no level worse).
- Still parting: GDLM 52 at step 5049 (0.5 unit low on a fall, cube), GDLM 44 v1 at 1545 (wave on a slope; the sim then
  dies at 1528-1548 where the game lives: the game's wave flies up through two flipped 1338 slopes at x 1987 y 195 and
  x 2017 y 165 that the sim holds solid -- check that local/tmp/h44v1.gdlvl is really the version played, then how GD
  treats a flipped 1338). Data: the logs are in GD's save folder (`%LOCALAPPDATA%/GeometryDash/geode/mods/gdlm.probe/attempts`),
  including ~120 of the user's own attempts on community levels (Sunrise Stroll, Altaria, Brillo III, chillblain
  grace...) to check once those levels are fetched.

### The user's ToE / ToE2 / Hexagon Force / Deadlocked runs (2026-11-26, second batch)

Evgeni played the four on the PC (probe mod logging, 20 attempts; logs local only). Per-tick positions are in the log:
`p[8], p[9]` are the player's x, y on EVERY tick (p[0], p[1] change once a frame) and `p[7]` is the speed factor
(0.7 / 0.9 / 1.1 / 1.3 = 0.5x / 1x / 2x / 3x), so a speed change shows on its exact tick. What they fixed, each behind a
switch for measuring:
- **Speed portals have their own widths** (lib/objects.js): 2x 51, 3x 65 (both measured to the tick: ToE2 2575, Hexagon
  2730, Deadlocked 3393), 0.5x 31-34 (ToE2 3460; OpenGD's 35 is too wide), 1x 33 and 4x 69 from OpenGD, unmeasured. The old
  common 34x44 box changed speed 6-15 units late.
- **The orb flag outlives a release by one tick** (`RING_KEEP`, `GDLM_RING_KEEP=0` = old): Deadlocked 2669 takes a blue orb
  the tick after the button came up, with the plain box. (A turned-square test for the spinning cube fitted that orb but
  took the one at 1850 a tick early: rejected.)
- **Turned portals touch by their turned box** (`touchingP`, `GDLM_PORTAL_OBB=0`): Deadlocked 858, a cube portal at 53
  degrees. **A teleport turned -53 degrees moves the player by the full key 54** (169), not 169 cos 53 (`GDLM_TP_COS=1` =
  old): Deadlocked 1745-1749.
- **The ship under a ceiling slope** (`slopeBottom(..., gd)`, `GDLM_CEILSLOPE=old`): it slides 15 / cos(angle) under the
  line (the floor's foot rule, mirrored) with vy 0, is held level with the low end on the tick its point passes it, and the
  tick after is launched down: vy -3.729 off a 2:1 slope at 2x (Hexagon Force 3010-3079; other slopes / speeds scaled like
  the floor launch, UNMEASURED). The block that carries on from the low end does not push it down meanwhile.
- **Ship -> UFO keeps a quarter of vy** (`GDLM_FLY2FLY=old`): ToE2 3452, 2.195 -> 0.549 (GD halves leaving one flying mode
  and again entering the next). Other flying pairs UNMEASURED.

Result: Deadlocked's attempt matches the game to its death (3511 steps); both Hexagon Force attempts and ToE2's
8,400-step attempt die on the game's death step; on the 21 main playback logs Electrodynamix and Deadlocked now die on the
game's step, none got worse; the plan ratchet rose (15: 267 -> 360, 17: 300 -> 311).

Still open from these runs:
- **ToE 1309** (queue 5 was the guess; it is not the pink orb): after a blue pad the upside-down cube rises with a 30x16
  block (66, top y 70) under its head side; the game pushes it ONTO the block (y = 70 + 15, on the ground, vy 0) where the
  sim's inner box dies. The cube's bottom was 11.4 under the block top, more than the 10-unit foot margin.
- **ToE2 3929**: a UFO dies on a tiny turned spike piece (720, -35 degrees) whose 2.4x3.2 box (OpenGD) misses it by 0.7;
  the game's box is a bit bigger (world height 2.7-3.35 at that angle). One sample.
- Deadlocked 3394: the wave and 3x portals now match; the attempt's last 120 steps were not checked beyond the death step.

### The auto beat lab log (2026-11-26, no presses)

Evgeni's real-game run of `levels/lab/auto_beat.gdlvl` (auto thread; log on the PC, local\tmp\autobeat_probe\). With these
five rules the sim matches it on every tick to the game's death (3793 steps, ~30 pads, portals, slopes, mini, spider):
- **A mini cube on a slope** sits by its own half (9 + 9 tan(angle/2) over the line, `slopeTop(..., ph)`), and its launch
  off a 45-degree top is 3.086 at 1x, 0.417 of the full 7.405 (`GDLM_MINI_LAUNCH=old`; 2:1 and other speeds UNMEASURED).
- **A cube falling onto a falling slope with its foot point before the high end** lands on that end's level, is held two
  ticks (vy 0), then falls off with gravity and lands on the line (`GDLM_DESC_TOP=0`; ticks 2612-2619).
- **Over a falling slope's high end the landing margin is a block top's 10**, not 17 (`GDLM_SLOPE_END=old`): a spider
  15.7 under the end falls on and dies (tick 3786).
- **A cube on the ground taking a gravity portal keeps that tick's gravity step** (moved down by it, vy halved by the
  flip): -0.024 at the next frame, then 0.108 up (`GDLM_FLIPGND=old`; tick 2675).
- **A pad touched on the tick the cube lands on a block is taken first**: the landing never snaps it up (0.55 inside the
  block's top, then 16 up; `GDLM_PADLAND=old`; tick 3283).
The auto builder (tools/autobeat.js) places by the sim, so its builds change with these: tests/autobeat.js needs a rebuild
by the auto thread (Jumper seed 2 and round 9 fail on the new physics).

Lab v10 log (2026-11-26, `/mnt/project-files/auto_bricks/probe/`, auto thread; UFO stretch with flips, mini and pads): with
these four UFO rules the sim matches every tick to the game's spike death (881 steps):
- **(Only with "Fix Gravity Bug" on, see "Upside-down cube and the ground" below the robot note.) A flipped UFO's gravity switch is the mirror of the upright one** (0.086 while player-frame vy <= +2g, 0.129 above), not
  GD's world-frame ship rule: from rest after a UFO + gravity-up portal pair the game pulls 0.086 a tick, the old rule 0.129
  (`GDLM_UFO_FLIP=old`; ticks 345-360).
- **A UFO's yellow pad leaves no boost; its red pad keeps it** (corrected by the v11 log below): yellow 16 is 8.000 the next tick
  (mini 12.8 -> 9.412, the UFO's cap), a flipped red pad's -9.6 and a mini red pad's 12.544 keep their speed
  (`GDLM_UFO_PADCAP=old`; v10 ticks 432, 851, 388; v11 tick 851). Pink pads and ship pads not measured here.
- **A mini player that grows into the band's floor or roof stops dead** there (vy 0, not only speed into it):
  `GDLM_GROW_STOP=old`; tick 682.
- **A flipped UFO whose 9x9 kill box meets a block with its centre within 4.5 under the block's top is set on that top**
  (lifted 11.3, vy 0) and lives: `GDLM_FLY_LIFT=old`; tick 807. ONE sample (a mini UFO): which modes, sizes and faces get
  it is open.
None of the four moves the 21 main logs, Evgeni's ToE / ToE2 / Hexagon / Deadlocked runs or the tas ratchet.

Lab v11 log (2026-11-26, same folder, 1057 steps): now matches every tick to the game's death, with:
- **A UFO rides a floor slope as the cube does**: GD's foot rule with its own half (a mini UFO's centre 9 + 9 tan(22.5) over a
  45-degree line, so it starts climbing ~5 units later than the old corner rule), held a tick at the top, then launched --
  5.554 for a mini UFO at 1x on 45 degrees (0.750 of the cube's 7.405); a normal UFO's launch is UNMEASURED (the cube's is
  used). On the launch tick, and when a pad launches a UFO sitting on a block, it keeps that tick's gravity step (0.023 under
  the top) instead of the block's snap (`GDLM_UFO_SLOPE=old`, `GDLM_PADLAND=old`; ticks 736-760, 851).
- **An upside-down cube that hits the ground hard dies** (no object): a flipped mini cube at vy -13.6, tick 1057. The cut is
  vy < -4, a guess inside GDLM 67's band (~-6 dies, ~-1.7 lives; section "Upside-down cube and the ground")
  (`GDLM_FLIP_GROUND=old`).

## Options 165 (player controls) and the outline spikes (2026-12-12, measured; GDLM options lab)

- **Options trigger 2899, key 165**: 1 = player 1's button does nothing (a press there does not jump), -1 = back on (the next
  press jumps as normal). A button pressed while off and still held when -1 fires counts as a press that tick (the game left
  the ground at log tick 1539, the sim a tick later: the trigger acts from the next step). Key 199 left player 1 alone (since
  2026-12-25 it is player 2's button in the sim, unmeasured: `GDLM_CTL2`). IN the
  sim (lib/physics.js kind "options"; `GDLM_OPT165=0` = off); `tests/options165.js` replays the game's presses. Other 2899
  keys (161 hide ground, 195, 532, 573-575 ...) are not modelled; 165 came before 8 of the first 11 rated-ladder stops.
- **Outline spikes 3034-3037** (gdh_spike_01..04, GD 2.2): hazards (they were decoration). 3037 killed at x 2518.6, one tick
  before a 2-wide box would: width 2.8-5.4, now 4; the others' boxes are still scaled guesses (sure: false).
- **Ladder starts lab in GD, 2026-12-13** (LABS.md "Ladder starts lab", 6 downloaded levels hands-off, 2 attempts each):
  a 747 teleport portal counts when the player's box only meets its box edge to edge (Forest #4: GD teleports up;
  `GDLM_PORTALEDGE`, now on by default; probeagree's 442 real attempts unchanged either way); the spawn group (kA36) needs
  no 38xx marker -- GD spawns at any object of the group (Acid #4: a hidden no-touch block; `GDLM_SPAWNANY`); item compare
  on the attempt count is right (Blissful Anguish dies on attempt 1, passes on 2, both to the tick). **Slope push-out, in the sim since
  the same day** (`GDLM_SLOPEPUSH`, 0 = the old kill): GD does not kill a player inside a slope; PlayerObject::
  collidedWithSlopeInternal sets it on the slope's line (clamped to the box's top + half its height; a slope whose floor
  is not on top: below its line, clamped to the box's bottom), and only the upright side is a wall, met while the centre
  is still before it (preSlopeCollision). keep it moving: 30 up in one tick, then rides down -- the sim now matches GD to
  tick 360 (parts in a spider stretch after); Fantasy #1: the ball beside a steep turned slope is pushed down along it --
  GD dies 852, sim 853 at the same block. probeagree on all 705 real attempts from the start: 195 -> 197 agree, none lost.
  Not the wave (its head-on rule stands). Fingerdash 19634 checked the same day: NOT this rule. The sixth replay's log
  (1797111759476) cannot be followed there (the sim dies at 16620, the spider-teleport tick); the seventh's (1797123151881)
  passes the same spot and parts at 19654, the same with GDLM_SLOPEPUSH on or off: the upside-down cube rising at vy 4.8
  is caught by a ceiling slope 4.9 units lower in the sim (y 288.9 vs the game's 293.7 at 19657) and the held button jumps it
  off (vy -11.2), where GD lands it at 19657, holds it with vy 0 and lets it ride the slope down 45 degrees for 2 frames,
  then falls at vy -3. FIXED the same day (no turned frame after all: a plain flipped 1338 at 26415, 225): an upside-down
  cube under a ceiling slope is set as GD's collidedWithSlopeInternal sets it, its centre h / cos(angle) under the line at
  its own x (the floor's foot rule; the sim used the box corner), rides it with vy 0 as the ship does, the block that carries
  on from the low end does not catch it, and it leaves the low end at vy -2.962 on a 45-degree slope at 1x (as a share of
  the floor launch; other slopes and speeds UNMEASURED). The log then matches GD at every frame to its end (death 19734).
  `GDLM_UDSLOPE=0` = the corner rule, `GDLM_UDLAUNCH` = the launch. probeagree: 197 -> 198 of 705, none lost.
- **Triggers modelled from the 2.2081 decompile, 2026-12-13** (each behind a switch; routecheck the same 10 BROKEN after each):
  item compare 3620 / item edit 3619 (`GDLM_ICMP`; attempts read as `GDLM_ATTEMPT`, default 2 -- Blissful Anguish clears),
  follow player y 1814 (`GDLM_PFOLLOW`; the group as one body), area scale 3008 (`GDLM_ASCALE`; scales the hitbox),
  advanced follow 3016 in its common snap form (`GDLM_AFOLLOW`; mode 0, easing <= 1, no delay / max speed / range: 45 of
  the ladder's 3016s): on the follow keyframe lab's probe log the sim's worst miss went 2414.7 -> 44.7 units (player 1) and
  189.5 -> 0.25 (a moving leader) (`tools/fxvs.js levels/lab/gdlm_follow_keyframe_lab.probe.json`). 3009 is area FADE
  (opacity only, no hitbox), keyframes DO move gameplay objects in 16 ladder levels (Run 11 below; the earlier count missed them).
- **Advanced follow 3016 and keyframes 3032 / 3033** (GDLM follow keyframe lab, same day, NOT modelled): with bare keys a
  3016 {51, 138: 1} puts its group ON the player at once and keeps it there (a solid follower crushes the player);
  {51, 71: leader} puts it on the leader and moves with it; a 3033 moves its group by the keyframe path relative to the first
  key, 1 s a segment (key 10), x even, y a smooth curve through the middle key. LABS.md has the next lab.
- **Run 11 (2026-12-13, solve6 thread): Water #4, advanced follow, keyframes** (each behind a switch, on by default;
  tests `node tests/water4_rules.js`, `node tests/afollow_full.js`, `node tests/kfanim.js`):
  - **A blue pad turned sideways faces by its rotation** (`GDLM_PADSIDE`): a pad at rot 266 (q = 1/3) used to face neither
    way in the sim; now a rotation in (90, 270), xor flip Y, faces down. gravBumpPlayer is not in the decompile: fitted on
    Water #4 (80044470), where such a pad sits at the start teleport's exit and GD flips the cube back to normal (vy -6.4).
  - **Objects after a teleport portal in GD's walk meet the teleported player the same tick** (`GDLM_TPORDER`;
    `GDLM_TPPAD=old` the old one-tick wait for all): collisionCheckObjects walks the 100-unit sections round the player's x
    BEFORE the 747 moved it, in object order; a pad / gravity portal later in that walk (a later section, or the same section
    and later in the level string) is tested with the new rect. Earlier ones wait a tick, as before.
  - **Follow 1347 follows a rotated leader** (`GDLM_FOLROT`): the follower moves by the leader group's first object's real
    move, rotate (1346) / scale triggers about a centre included (processFollowActions reads the object's position delta).
    Water #4: group 772 follows 769, which 1346 turns 173 deg about 771 over 5 s; with all three the sim dies at step 225 on
    the block where GD dies at tick 225 (both attempts; was tick 70).
  - **Advanced follow 3016 in full** (`GDLM_AFFULL`; `=0` = the snap form only, the rest skipped): modes 0 / 1 / 2 of
    processAdvancedFollowAction -- easing (the gap / easing a tick), max speed 298, range 308 (no move outside), delay 292
    (the player's position that long ago), x / y only 306 / 307, mode 1 acceleration 334 + friction 558 + near distance /
    accel / friction 359 / 357 / 561, start speed 300 / dir 563, mode 2 steering 316 / 317 with low / high 318-324 and
    break 326-332. Guesses: random variances (fast_rand) taken as their mean (+0.5 x var), m_varianceValues variances as 0;
    mode 2's steer sign (the decompile lost it) = toward the target; the group moves as one body (its main object). The
    follow keyframe lab: unchanged (44.7, 0.25: its stations use the snap form). Ladder: only TurnOmori (151247337) uses a
    non-snap 3016 on a gameplay group.
  - **Keyframe animation 3033 over 3032 keys** (`GDLM_KFANIM`): the anim group 76 moves by its keys' path (3032s in that
    group, the first keyframe group 373, sorted by index 374) relative to key 0: duration key 10 a segment (x time mod 520,
    a guess), easing 30 / 85 per segment, a natural cubic spline (tk::spline) through the keys where any has curve 378, else
    straight lines; X / Y mods 521 / 545 (absent = 0). Not modelled: rotation / scale keys (522 / 523 / 546), close loop
    376, ref only 375, spawn group 51 on a key. Follow keyframe lab station 3 "keyframe animation over 3 points": worst miss
    240 -> 0 units. Run 10's "keyframes target no gameplay object" was wrong: 16 ladder levels move hitbox objects with them.
- **Run 12 (2026-12-14, solve7 thread): the gravity trigger 2066** (`GDLM_GRAVTRIG`, on): from the 2.2081 decompile,
  GJBaseGameLayer::triggerGravityChange sets the player's m_gravityMod = key 148 (default 1) and PlayerObject::updateJump
  multiplies the mode's gravity by it (`(ball / flying / spider ? 0.9582 : m_gravity) * m_gravityMod`): cube, robot, ship,
  UFO, ball, spider, swing; the wave has none. Keys 138 / 200 = player 1 / 2 only, 201 = the player who fired it; the sim
  gives each player his own (dual: `GDLM_GRAV2`, 2026-12-30). Census 1266 triggers in 131 downloaded levels, 148 = 0.25-14.3. GUESSES: the
  "falling" thresholds (2g) stay unscaled; jump strengths unchanged (the decompile scales only gravity). UNCHECKED in GD.
  Also from the decompile: the spawn group start (header kA36) is the group's main object, else any of its objects, with x
  set to 0 (GJBaseGameLayer::resetPlayer) -- `GDLM_SPAWNANY`'s rule, now read, not guessed.
  And the touch trigger 1595 (`GDLM_TOUCHTRIG`, on; GJEffectManager::playerButton): once fired, each press toggles group 51
  (82: absent = flip, 1 = on, 2 = off), in hold mode (81) the release does the opposite; 198 = 2 = player 2's button only
  (left out), 89 dual mode = player 1's side. The decompile's non-hold toggle branch reads garbled: a flip is assumed. UNCHECKED.
  OPEN (GLUNGUS ADVENTURES probe attempt 2655, 2026-12-14): cube -> ball by a flat ball portal (47 at -90) while rising at
  slow speed: the game's vy goes 9.348 -> 9.489 -> 9.630 -> 9.771 (+0.141 a tick for 3 ticks), then falls 0.129 a tick; the
  sim falls from the first ball tick (8.574 vs 9.384 at step 1645). Found: a force block (2069) on the portal.
- **Force block 2069** (`GDLM_FORCEBLOCK`, 2026-12-14): PlayerObject::collidedWithObject adds calculateForceToTarget() (key
  149 along (90 - rotation) degrees, flipY reverses; once a tick per force ID 530) to a vector GD spends the NEXT tick. Where
  it is spent is not in the decompile: the sim adds the y part to vy scaled like gravity (0.225 x 0.6 in ball / spider /
  swing, 0.9 robot, 1 else), FITTED on GLUNGUS probe 2655 (force 2, ball: +0.270, three ticks, to 0.001). x part and the
  range options (526-529) left out. UNCHECKED beyond that one run.
  **Force ID 0 is no ID** (GLUNGUS probe 2026-12-16, robot hover at x 6345: two touched 0.1 force blocks with no key 530 gave
  -0.04 a tick, one -0.02): every block without an ID adds its own force; only blocks sharing a set ID count once a tick.
  `GDLM_FORCEID0=old` = the old rule (all ID-0 blocks once a tick).
  **The force's angle is the rotation X (key 131)** when the object has one, not key 6 (ForceBlockGameObject::
  calculateForceToTarget reads getRotationX; GLUNGUS's force block at x 7491 has 131 = 180, no 6: GD pushed the ship down,
  the sim up, GD probe 2026-12-16). `GDLM_FORCEROTX=old` = key 6. Key 6 sets both 131 and 132 in GD, so a plain rotation is unchanged.
  **Teleport ignore X / Y (352 / 353)**: the player keeps that coordinate (TeleportPortalObject's save string,
  GJBaseGameLayer::teleportPlayer). GLUNGUS's 3022 at x 7365 has 352: GD kept x, the sim had put the player 30 back on the
  target (same probe run). `GDLM_TPIGNORE=0` = off; 351 (save offset) not modelled.
  **A released ship under a ceiling slope that drops faster than it falls** (now part of `SHIPCEIL` + `launchOff`, which the main levels
  measured for every slope; only the pull back past the cap is still its own, `GDLM_SHIPOVER`; same run, ticks 6376-6440; it was not a floor
  slope): GD sets it on the line but keeps its own vy (released: -2.00 on the first tick; held: no jump; then gravity +
  force), SETS vy -7.891 off the low end whatever it was (runs 3 and 4: from -5.64 and -1.44; 2:1 slope at 3x) past the fall cap, and pulls it back toward -6.4 as if held (+0.086 a tick).
  The force block on a ship is 0.47 of the cube's (-0.211 a tick for force 2); the push is weighed by the mode that SPENDS it (`GDLM_FORCEFLY`). The sim had set vy to the line's speed (-17.3).
  With these the sim dies on GD's tick in 3 of the 4 attempts of runs 3-4 (6659, 6675, 6606); run 3's second 8 ticks off (6545 vs 6537).
  `GDLM_SHIPOVER=old`, `GDLM_FORCESHIP=old` = off. One run: other slopes and speeds UNMEASURED.
  **A group's centre is its parent (key 274)**: a rotate / scale / move-to-target aimed at a group uses the object marked as
  that group's parent, not its first object (GLUNGUS run 6, 2026-12-16, the probe watching the saw ring's groups: the sim's
  saw was ~5 off GD's and missed it). probeagree --all: +4 (3 GLUNGUS, 1 Rage Quit), 0 lost. `GDLM_GPARENT=old` = off.

## A dead hold: a press a ball used up is no hold (2026-12-03, measured; the demon ladder)

GD keeps the held button as m_jumpBuffered (+0x98d). Only a press sets it; a ball's tap, a spider's teleport, a ring taken as
a ball / swing / spider (and a spider orb in any mode) clear it while the button stays down (gdsolver's port of
PlayerObject::update and ringJump, `holdDead`). So a press held from a ball into a cube does not make the cube jump when it
lands, and a ship / wave / swing entered on it reads "released", until the button is let go and pressed again.
Seen in the game: The Hell origin (community 29386981), probe run 1642 (2026-12-03): a ball press at tick 1628 held through a
cube portal; the upside-down cube landed under a slab at step 1728 and SAT (vy 0) where the sim jumped at once, then rode
into a hanging spike. In the sim since then: lib/physics.js `HOLD_DEAD` (`s.hDead`, part of the solver's state keys),
`GDLM_HOLDDEAD=0` = the old rule. Checked: `tools/probeagree.js` over every probe log through a ball / spider / swing / ufo
stretch (98 from the start): 1 more attempt ends on the game's step (an xStep run), none fewer; tests/tas_progress.js
unchanged; `node tests/hold_dead.js`.

## Where GD ends a level (2026-12-03 and 2026-12-28, from the probe logs)

Measured on 61 cleared community levels (2026-12-28): GD takes the player over on the first tick 40 or more past the last object
(40.00 to 42.35). `GDLM_ENDGD=1` ends the simulation there; the ladder tools set it themselves (demonladder, laddermend, ladderreplay,
ladderplay, beamroute), everything else keeps `endX` = last object + 90, 50 more than the game asks. Erebus (31462941) was solved
to 81 past its last object and counted as a death.
The probe logs' completions on 9 of our levels (labs, GDLM 62 / 72 / 75 / 79, no End trigger) end at the level's last object x
+ 36.3 .. 39.6 (the first tick past), so GD's end is about the last object + 35 (EndPortalObject's spawn x - 300, gdsolver
speed.hpp). The sim's `endX` is the last object + 90: it asks ~55 units more than the game. Not changed yet: ~130 places read
`endX` (some take 90 back off it); a change wants `w.lastX` beside it first. Heaven And Hell (DIFFICULTY.md "The Top 1 ladder")
flies into a full wall in its last column, which neither end lets through: the probe run of its saved route (2026-12-03) dies
at tick 19312, x 25069 in the game, the sim at 19313, x 25076. The game agrees; the route is what is wrong.

## Three fixes from the newer Top 1s' probe runs (2026-12-03, measured)

A batch of 7 newer Top 1 demons played in GD with the sim's own first presses (Evgeni's OK), each compared tick by tick
(`probe.js diff <n> --level local/community/<id>.gdlvl`):
- **Teleport portals act before the solids** (`TP_FIRST`, `teleportsOf`; GDLM_TPFIRST=0 = old): GD acts on portals in its
  first collision pass and checks solids and hazards against the moved body. Avernus starts as a ship inside two blocks with a
  747 behind it at x -28: GD teleports it 98 up on the first step and lives; the sim died in the blocks. Now both die at x ~100.
- **Orbs and pads (but the red pad) give no exemption from the fliers' speed cap** (`CAP_BOOST`; GDLM_CAPBOOST=old = old):
  ringJump sets +0xa24, not the cap's +0x95a; bumpPlayer clears +0x95a except for the red pad (gdsolver). Sakupen Circles,
  step 1893: an upside-down ship's yellow orb gave -11.42, then -8.000 the next tick; the sim kept -11.5 for many ticks.
- **An orb taken this tick blocks the upside-down coyote jump** (`ORB_WINS`; GDLM_ORBWINS=0 = old): Acheron, step 776: an
  upside-down cube on a ceiling pressed on a pink orb went -8.05; the sim's coyote jump overwrote it with -10.96.
Checked: `tools/probeagree.js --all` (now also finds community levels played from file): 284 runs, 2 more end where the game
did (Avernus, Acheron), none fewer; tests/tas_progress.js, mechanics, hold_dead, start_settings, fix_radius unchanged.
Still apart, not understood: Abyss of Darkness (a mini cube lands a tick earlier in the sim, then jumps on a held button),
Amethyst (a spider teleport one tick later in the sim), Sakupen Circles step 1945 (0.5 unit in a ship).

## Toggle orb, the fliers' cap window, red / black orbs (2026-12-03, decompile + probe runs)

From GD 2.2081's decompile (local/src/GD-2.2081-Decompiled) while looking at the Top 1 walls:
- **Toggle orb (1594)**: an orb (a press while touching it) that moves nothing; `activateCustomRing` ->
  `toggleGroupTriggered(group 51, key 56)` = toggle the group on / off, and switching it ON also SPAWNS it; key 504 = spawn
  only. The press is not spent on it (2.2 clears m_stateRingJump), so a cube on the ground still jumps. lib/physics.js
  readTriggers kind "ring", useOrb act "toggle"; the solvers' keys carry what is on (`T.rings`). `node tests/toggle_orb.js`.
  UNCHECKED in GD. (The collision trigger and instant count use the same call: activate also spawns; the sim's coll always
  spawns, icount only toggles -- open.)
- **The fliers' speed-cap exemption is cleared only INSIDE the caps** (updateJump: m_isAccelerating goes false only while
  down < vy < up in the player's sense; the clamp runs only when it is false). The sim cleared it at up <= hi, so a flier
  falling past the cap was clamped at once. MEASURED: Amethyst's probe run (attempt 1689), step 212: a spider that took a red
  pad entered a UFO upside down at 6.64 and kept gaining (7.42 ten ticks on); with the fix the sim matches every tick and dies
  on the game's step 294 (was 297). `GDLM_ACCELWIN=old` = the old rule. Checked with the red / black orb change below on
  every probe log (`tools/probeagree.js --all`, 286 attempts): 126 end where the game did (was 125: Amethyst), none fewer.
- **Red and black orbs set the exemption** (ringJump: RedJumpRing, the drop), as the red pad does; the other orbs do not
  (the CAP_BOOST measurement above stands for the yellow orb). `GDLM_RINGACC=0` = none. knowledge/orb_modes.json refreshed:
  red orb in a ship up 72 (was 48), black orb down 91 (was 27), in a UFO red up 63, black down 124.
- **OPEN, measuring only: the landing jump's tick of grace** (`GDLM_LBGRACE=0` = none). Abyss of Darkness's probe run (1691):
  a mini cube held from tick 60 lands on tick 149 with the release logged at 148; the game does NOT jump, the sim jumps (the
  button was down the tick before the landing, "Landing buffer" above). With no grace the sim dies on the game's step 207
  (was 254). Not switched yet: on all 286 probe logs it gains Abyss and loses none, tests/tas_progress.js is unchanged,
  but tests/mechanics.js's "a press still down on the landing tick still jumps" (the GDLM 67 frames) fails, and one log is
  thin evidence. Next: a lab station (cube held into a landing, released 0 / 1 / 2 ticks before it) in a probe run.
- Also seen: Sakupen Circles (1692) step 1942: a gravity portal acts a tick earlier in the game (ship, vy halved at 1942, the
  sim at 1943): the portal's box or the ship's, open. Firework (1690): an upside-down landing snaps to 255.000 in the game,
  255.049 in the sim (no effect on the run).

## Stacked gravity portals of both colours: the last listed wins (2026-12-03, measured)

The Hell origin has 15 spots with a yellow and a blue gravity portal stacked at one x, y. The probe run (Evgeni's OK,
2026-12-03 18:23 UTC, three jump ticks 1930 / 1932 / 1934) died where the sim dies on every attempt: at x 2752 on the floor
spikes after the stack at 2701 left it in normal gravity. So GD acts on each portal touched in turn, as the sim and
gdsolver do (the last listed wins, each flip halves vy). The 1-tick jump over the four small spikes (39) is real too: 1930
and 1932 die at x 2633 in the game as in the sim. The level's wall is the route, not the physics.

## A cube falling past a slope's foot hits the block (2026-11-28, measured)
Evgeni's GDLM auto theme hellgate attempts (probe logs, steps 1607-1614 and 4201): a cube falling into a pit beside a rising
45-degree slope (1338 on a block, foot 13-15 units over the cube's feet, the foot point still short of the slope) is NOT
caught by the slope in GD: it flies into the side of the block under it and dies. The sim drew the slope's line on below the
foot and lifted the cube onto it. Now (lib/physics.js, floor slope branch): before a rising slope's foot the slope catches
only feet within LAND (10) of the foot's level; the sim then dies on the game's step 1614. `GDLM_SLOPE_FOOT=old` = the old
catch. Also seen, not fixed: at a downhill seam of two flipped slopes (x ~3030) the game loses 1.00 unit of x for good.

## Fidelity: measuring the sim against the user's game (goal: "as close as possible")

The user's standing goal (2026-11-23). Plan: a scoreboard (tools/fidelity.js, not built yet) giving, per
mechanic, the error between the player tracked in each recording and the sim replaying the same inputs, plus
death agreement; fix the biggest errors first, each with a test in tests/mechanics.js; a lab level for every
mechanic with no evidence.
What exists and what blocks it (2026-11-23):
- Checked against video so far: the cube jump arc (tests/jump_video.js, 1.3 px rms), mode accelerations from
  Clutterfunk (tests/modes_video.js: cube, ship, ball), the wave's 2:1 trail, red orb depth, the GDLM 60
  stations (section above).
- Tracking the player: tools/track.py follows the lime icon. Small mode icons work only in a narrow strip
  at the player's screen column with the UI cut out: `--crop 620,120,180,900 --tol 70` at 1080p fullscreen
  (the progress bar is lime too; the on-screen Z button sits right of x 800). In a window, shift by the window.
- BLOCKER: GD's camera moves up and down with the player (cube and robot jumps, teleports), so screen y is
  not level y. Fitted screen accelerations came out at about half the real ones (cube -0.35 vs -0.78
  units/frame^2) and the teleport heights read 478 px against 588 expected. Every per-mode number needs y
  measured against something in the level (the ground line, a block row) in the same frame: track.py
  --rows gives candidate edges; following the right one through camera moves is the next piece of work.
- Inputs (USE_CASES 29, built 2026-11-24): tools/record.sh now also runs tools/inputlog.ps1, which logs the
  user's GD inputs ONLY while recording and ONLY GD's jump keys/click while GD is in front (Space, Up, W, left
  mouse; down/up, high-resolution, wall-clock) to local/inputs/. tools/replay_run.js <video> <log> <level>
  replays each normal-mode attempt (attempts from the progress bar, tools/runs.js) in the sim: the clock offset
  is the shift at which the sim dies at the video's % (or finishes); an attempt no shift explains is a physics
  mismatch for this list. Output local/replays/<video>.json and local/attempts/<base>.jsonl (viewer ghost,
  difficulty). Sound (2026-11-24, the user's pick: no install): tools/audiolog.ps1 records the PC's own sound by
  WASAPI loopback with record.sh (Videos/Captures/GD claude-audio <time>.wav + .json with the UTC start; silence
  is written while nothing plays, so the file's time is wall time; tested: a 1.5 s tone lands where it played).
  replay_run.js matches the recorded sound around each attempt with the level's song from its offset
  (loudness envelopes, 100 Hz): the music's restart pins the attempt's start to ~10 ms (a synthetic test: 2.00 s
  found for 2.00 s), then the press shift is searched +-25 ms; without sound or the song, the bar fit (+-1.5 s).
  First real run (2026-11-24, GDLM 63 dual + movers lab, GD claude-rec 2026-11-24_02-13-32.mkv with the
  minimal "<unix ms> <down|up> <key>" log, no sound; window 172,94,1600): one clock offset for the whole
  recording, 842 ms, from the clears. BOTH CLEARS REPLAY TO THE END IN THE SIM with the user's own presses:
  every station (dual, moving objects, orbs) agrees with the game on that run. The first attempt (died 38.1%)
  needs a 1.4 s shift: its bar-detected start is late (the first attempt fades in after loading), not physics.
  The 0.9% / 3.6% "deaths" are quick restarts. Orb stations: at 9 and 11 the user pressed again at the orb
  instead of holding from the jump, so "a held jump fires an orb" is still unanswered (ask for a hold next
  time); 10 (press just before, held) fired as the sim expects; 12 fired and the run went on.
  Attempts are in local/attempts/gdlm_63_dual_and_movers_lab.jsonl (viewer "Your runs", video lines).
  Dual band height, measured (frame at 88.0 s, local/shots/rec63/d88.png, window crop 172,94,1600x900): in
  dual GD draws the roof as a band at the top of the view; floor line y 826 px, roof line y 73 px = 753 px;
  a floor spike (1 block) is 76 px tall -> 9.9 blocks. The sim's dual band is 10 blocks (player 2's top at
  y 300): agrees within the measure (+-1 px on each line = +-0.03 blocks... the spike edge, ~+-2%).
  The same recording also holds GDLM 60 (2 attempts) and Blast Processing (1): identified from the frames.
  INPUT LOGGER LESSON (02:26 recording, 2026-11-24): the first tools/inputlog.ps1 did its work (a process-name
  lookup, a file write + flush) inside the low-level hook callback. Jumper, which the user cleared, replays to a
  death at 2.6% because the log has no press at the route's 2.07 s and 2.44 s jumps: the hook MISSED real
  clicks (Windows skips a hook that takes too long, and every click waits on it until then). The user, the same
  session: "a spike killed me, probably we are running something" (Clutterfunk, 92.6%). Fixed 02:34: the
  callback only queues (clock, foreground pid, key); a writer thread does the rest. Logs from 02:13-02:34 (both
  loggers' first versions) may miss presses: judge them only where they replay a clear.
  - The first attempt after a level loads: its bar shows ~0.55 s before the level moves (GDLM 63 +580 ms, BP
    +520 ms); replay_run.js allows for it (LOAD_MS). With it: GDLM 63 all agree (2 clears, a 38.1% death,
    2 restarts not judged), Blast Processing's 15.8% death agrees (sim 15.7%, a slope), GDLM 60's 48.1% agrees.
  - OPEN, a mismatch candidate: GDLM 60 at 456.6 s died 33.9% (the green-orb station) in the game; with the
    logged presses the sim dies at block 96.9 (the pink-orb station's spike) before the user's jump there, and
    no clock shift in +-1.5 s reproduces 33.9%. Either the pink-orb station plays differently (the pink orb
    was already the unsettled lab-60 measurement), or the input log has a gap (it only logs while GD is in
    front). The other GDLM 60 attempt passes the same station in both. Needs a clean pink-orb recording.
  - FIRST RECORDING ON THE FIXED LOGGER (02:33:44, 2026-11-24): 9 normal attempts on official levels, identified from
    the frames (level page + "Attempt 1"): Electroman 13.5 s 33.2%, 43.5 s 10.3%; Hexagon Force 60.6 s 40.4%; Geometrical
    Dominator 102.9 s 12.3%, 115.6 s 13.3%; Fingerdash 138.7 s 53.0%, 186.7 s CLEAR; Base After Base 306.4 s CLEAR
    (GD: 108 jumps; the log: 126 presses -- ship presses are not jumps); xStep 404.0 s CLEAR. No attempt agrees yet:
    - Base After Base: the sim dies at 62.8% (ship, a block); the presses from 2 s before it moved +54 ms -> the sim
      BEATS it. So the log is complete and the physics holds there: a clock drift or lag of ~50 ms over the run.
    - xStep: dies at 22.7% in the ship, its bottom 0.2 unit into a floor spike's top: the known "sim ship ~0.5 unit
      low" (Stereo Madness, Hexagon Force). No shift in +-300 ms gets past it. Second real-run case of it.
    - Fingerdash: dies at 51.9% ~1 s after a spider -> ship portal, flying ~8 units into small ceiling spikes (458);
      no shift gets past it. Open.
    - Electroman 1.5%, Geometrical Dominator 6-7% (robot), Hexagon Force 31.4%: deaths on saws with every whole-run
      shift in +-3 s. The user taps fast there (~70 ms taps, ~0.17 s apart). Tried and ruled out: saws as circle vs
      the player's circle (the sim dies at the next saw instead) and a 20-40 tick landing buffer (no change).
      Next: track the cube in the video over the first 2 s of Electroman (tools/track.py) against the sim's path.
    - Tool fixes from this recording: runs.js started an attempt at the first empty-bar reading, which a menu page
      or another window also gives (Base After Base "started" 31 s early): now the last frame the bar sat at its
      lowest. replay_run.js: the sound pin locked on the wrong spot for every attempt here (all died in the first
      7% pinned): the bar fit now runs too and the closer one wins; a logger restart resets the keys at its start.
  - RECORDING 02:45:05 (2026-11-24, 30 min, fixed logger; the video file ends abruptly): 48 attempts by the bar.
    Clutterfunk 18.4 s CLEAR (81 jumps) -- its replay found the LANDING BUFFER (section above): the sim died at
    1.9% on the first saw because it dropped an in-air tap the game kept; now it reaches 3.5%, where the game's
    cube uses a pad on a hanging block that the sim's does not reach (open). The video runs ~1.05 s behind its
    file name's second here (first jump tracked at 18.28 s, logged at 19.33 s). Other groups: the user's own
    online levels page, then a 6-12 s level (264-303 s, 6 deaths then a clear) right after GDLM 44's online page
    (ID 152848491) -- but the repo GDLM 44 runs 42.6 s, so not replayed; the daily "Worldwide" (360-636 s,
    deaths 37-75%, a practice clear); Bow Wow (668 s, 91.2%); 668-1406 s practice (no attempts from the bar);
    "IS" by Crenate (1406-1618 s); Sidestep (1741-1791 s). None of the community ones are on this PC.
- OUTCOMES, TWO SIDES (2026-11-24, after xStep's and Fingerdash's clears were drawn as deaths in the viewer): each
  attempt line keeps what really happened (result / pct from the video's bar; why null -- the bar does not know the
  cause) and the sim's replay (`sim: {result, pct, x, why, tick, mode}`) apart; `agree` = tools/attempts.js agreeOf
  (same result; a death within 2.5 % of the same %); a quick restart is not judged. tests/attempts_consistency.js
  checks every line, including a fresh replay on today's physics (a physics change makes old verdicts stale).
  Lines that were wrong were removed (official 2 and 3 @274.5 s: the bad attempt start; GDLM 44 from 02:45: the level
  is not identified); backup local/attempts.bak-2026-11-24. replay_run.js now filters attempts by the level's own
  length (lib/sync.js) even with --from/--to (it had put GDLM 60's and Blast Processing's attempts in GDLM 63's file).
- THE USER'S PLAY AS A ROUTE: a clear the sim replays to the end is saved as kind "player" beside the solver's
  route (local/solutions/<key>.player.json, replay_run.js). First: GDLM 63 (the clear at 430.3 s, 02:13 recording).
  Every other clear so far stops in the sim: those first divergences are the best fidelity tests we have (a known
  good input sequence): Clutterfunk 3.5% (02:45), Base After Base 62.8% (~50 ms clock), xStep 22.7% (ship),
  Fingerdash 51.9% (ship after a spider), Jumper / Cycles (02:26, old logger with gaps: not usable).
- PIPELINE DIAGNOSIS (2026-11-24, "diagnose before blaming physics"), on the fixed-logger recordings:
  - THE HOOK LOGGER STILL MISSES CLICKS. Electroman, 02:33:44 @43.5 s: the video shows two jumps 0.6 s apart over the
    two half-buried saws (x 307, 439; gdsolver's real-game plan presses there too, 0.43 s apart); the log has the first
    (44.645) and nothing until 45.573. No clock shift can replay that: the sim dies at the second saw (1.0-1.5%) for
    every start from 43.4 to 44.4. Cause: Windows skips a low-level hook that does not answer in time (the PC was
    running solver jobs). Fix: tools/inputlog_raw.ps1 (raw input, never skipped, the event's own time) runs beside
    the hook logger from now on (tools/record.sh), so the two are compared on the next recording.
  - THE VIDEO RUNS ~1 s BEHIND ITS FILE NAME's second (0.98 s at 02:33, 1.05 s at 02:45, from tracked launches vs
    logged presses), and the bar's attempt start is 0.3-1 s late (Electroman 43.25 vs 43.53; Base After Base 305.44
    vs 306.43). Both are inside replay_run's +-1.5 s search, so they do not cause the mismatches alone.
  - CLOCK DRIFT inside a run: Base After Base's launches line up -38 ms early in the first 10 s and -9 ms in the last
    15 s. replay_run.js now re-fits the presses from 2 s before a sim death within +-60 ms (100 ms in all) and reports
    "agree after drift" apart (video.drift on the line). Hexagon Force's 40.4% death agrees after a 28 ms re-fit.
  - WHICH LEVEL each attempt is: local/runs/<video>.levels.json ({"<start s>": "official:N | levels/x.gdlvl | ?"}),
    read off the frames (level page, "Attempt 1"); when it exists replay_run uses it and not the length guess (GDLM 60
    and 63 are 30 and 21 s: length alone put one's attempts in the other's file). Written for 02:13, 02:26, 02:33, 02:45.
  - THE LEVEL'S START IN THE VIDEO: video.level_t on each attempt line = bar start + shift - the video's lag behind its
    file name (clock.json video_lag_s: 0.82 s at 02:13 from two death frames, 0.98 s at 02:33, 1.05 s at 02:45, else 1.0;
    it differs per recording, so measure it on each new one: one death or clear frame is enough). video.t is the bar start, 0.3-1 s
    late: never use it for a side-by-side (Hexagon Force: bar 60.6 s, level_t 59.40 s; checked on the frames).
  - ONE CLOCK PER RECORDING: local/runs/<video>.clock.json (offset from the recording's clears), reused when one level
    is replayed alone (Blast Processing in 02:13 agreed only with GDLM 63's clock: 15.7% vs 15.8%; alone it picked a
    far shift and died at 2.0%). 02:33 has none: its bar starts are off by 0.3-1 s per attempt.
  - The attempt filter by length now keeps an attempt near the level's own length OR this recording's clears of it
    (40%): a death's implied length (secs x 100 / %) is rough where speed portals change the pace.
- THE TABLE (2026-11-24 night, physics with the landing buffer, replay_run with drift re-fit, level maps, clocks):
  | recording | level | you | sim | agree | first divergence / cause |
  | 02:13 | GDLM 63 | 38.1%, clear, clear (+2 restarts) | 39.7%, clear, clear | yes x3 | - |
  | 02:13 | GDLM 60 | 48.1% / 33.9% | 49.5% / 30.7% | yes / no | 33.9%: pink-orb station, unknown (log may have a gap) |
  | 02:13 | Blast Processing | 15.8% | 15.7% (slope) | yes | - (needs the recording's clock) |
  | 02:33 | Hexagon Force | 40.4% | 40.6% | yes (drift 28 ms) | - |
  | 02:33 | Base After Base | clear | clear | yes (drift 52 ms) | - |
  | 02:33 | Fingerdash | 53.0% / clear | 53.2% / 61.3% | yes (drift) / no | clear: block 555.6, robot launched into ceiling spikes (458). tools/passcheck.js 550-558 from the attempt's state: our physics HAS a way (presses 53.150 53.204 53.233 53.608 53.646 s), the log has 53.158 then 53.388 -- the same recording's hook logger dropped a click in Electroman, so most likely PIPELINE (a missed press); re-check with a raw-input recording |
  | 02:33 | xStep | clear | 25.3% | no | block 211, ship into a hanging spike, after 3 drift re-fits. passcheck 205-216: our physics passes only with 35 presses in 0.9 s (a jitter no human makes); the user pressed twice there (19.875, 20.554) -> most likely PHYSICS: the ship's line in that corridor (cf. the open ~0.5-unit ship offset, Stereo Madness 328) |
  | 02:33 | Electroman | 33.2% / 10.3% | 3.5% / 1.5% | no | PIPELINE: the hook logger missed a click (2nd saw jump) |
  | 02:33 | Geometrical Dominator | 12.3% / 13.3% | 7.3% / 5.7% | no | unknown (robot; path check too noisy to tell) |
  | 02:45 | Clutterfunk | clear | 3.5% | no | block 34.6: the game's cube uses a pad on a hanging block the sim's does not reach: unknown |
  | 02:26 | Jumper, Cycles, Clutterfunk | clear, clear, 92.6% | 2.6%, 2.2%, 1.9% | no | PIPELINE: first logger (missed clicks), not usable |
  | 19:34 | GDLM 52 Necromancy (showcase v2) | 11 attempts | same | 11/11 | - (raw-input logger, landing rule of 46672ee) |
  | 19:34 | GDLM 64 Golden Hour v5 | 10.7%, 12% | 3.6-4.8% | no | CLOCK unsettled (framecheck pending), not counted as physics |
  | 19:47 | GDLM 68 camera lab (28ffa9d) | 6 deaths, 2.2-43.9% | same | 6/6 (4 judged) | - (clock -687 ms; 5 deaths in climb 1, blocks 22-32) |
  | 19:47 | Hexagon Force, Dash | 8 / 7 attempts | | 1/8, 3/7 | NOT TRUSTED: per-attempt shifts scatter -637..+1683 ms with the -687 ms clock, Hexagon "beaten" 3x by the bar (practice/menu misread) -- attempt splitting, not physics; not in the fidelity count |
- PIPELINE LESSON (19:47, 2026-11-24): `replay_run --any/--from/--to` over a free-play stretch wrote candidate lines into
  every official level it tried (official_15..21 got 7-9 wrong lines each; cleaned, backups `.bak-19-47-52`). Identify
  each attempt's level from the frames first (local/runs/<video>.levels.json), then replay per level.
- SHIP ENTRY SPEED, TRIED AND REJECTED (2026-11-24): the ship stretches that need inhuman input (Stereo Madness
  358-386, Back On Track 459-510, Polargeist 342-378, xStep 211) made the entry the suspect. On gdsolver's plans: moving
  the ship +-0.5 / 1 unit at entry changes nothing for Stereo Madness (328.8 every time); the factor on LEAVING a flying
  mode changes nothing; the factor on ENTERING does: keeping 0.25 instead of 0.5 of vy when the entry is FALLING (0.5
  when rising) takes Dry Out 575 -> 639, Can't Let Go 490 -> 608, Time Machine 363 -> 378, xStep 168 -> 189, Jumper,
  Clutterfunk a little, none less far (0.1, 0.35, 0 each less good; a smaller factor on rising entries costs Back On
  Track 50 blocks). BUT the user's own runs say no: Hexagon Force's agreeing attempt (40.4 vs 40.6) dies at 15.9, xStep
  25.3 -> 20.0. Not adopted. The plans' gain probably stands in for something else at a ship entry -- tools/tas.js
  replays with GD's 2-tick button latency in ship/UFO (playLatent), the user's replays do not: check that first.
  Checked: the same ship/UFO latency applied to the user's logged runs breaks two that agree (Hexagon Force 40.6 ->
  18.9, Base After Base's clear -> 65.8): the user's logs fit best WITHOUT it (each attempt's fitted clock shift already
  takes the constant delay). So the plans and the user's runs disagree about a ship entry; the next step needs a ship
  recording with the raw-input logger (tools/inputlog_raw.ps1): GDLM 67 stations 9-10 (pad-thrown ship entries, no input:
  falling reads y ~34 at the first ruler with 0.5, ~56 with 0.25).
- PASS CHECK (tools/passcheck.js, 2026-11-24): an exhaustive held / not-held search (states merged on position, speed,
  mode, button, orbs) from an attempt's replayed state through a stretch. NO WAY where the user got through = a physics
  difference there; a way that needs presses the log lacks = a missed input or timing. Fingerdash 550-558: a way exists
  (10 min, 5.6k states at most) -> not a physics fact. xStep 205-216: a way only by 35 presses in 0.9 s -> a
  physics lead (the search takes any way; judge whether a human could press it).
  tools/inputgap.js on that xStep attempt: one extra release+press pair at any spot in the last 3 s gets at most 0.4%
  further (493 tried, none clears) -> not one missed click: the ship's path there stays a physics lead (the video: the
  real ship flies 1-2 blocks over the floor clouds; the sim's, with the same presses, bobs between y 41 and 91 and climbs
  into the hanging saws; a smaller or shifted ship box only delays the hit). passcheck --trail / --mini / --set start
  from a solver's saved route or a state you give (Dash 22, 2026-11-24: the mini route over the invisible key-135
  platforms at 106-113 exists up to 116.5, where spikes of group 265 moved by four move triggers kill it -> moving objects). Use --max 5000 (40000 ran out of time).
- PLANNER GUARDS (2026-11-24, polish on GDLM 44 hellgate): tools/solutions.js fromRun saves a natural plan only when it
  skips no portal / orb (a fresh solve's plan walked under the wave portal at block 292 that the raw route took) and, for
  an incremental or windowed re-plan, adds no jump over nothing (else the whole-level plan). lib/natural.js mergeLegs
  (after fly): a wave leg split into short presses by the controller's dead band is merged back, the stretch's other
  inputs nudged by whole frames: hellgate's first corridor 5 presses / 5 short legs / 202 ticks near a wall -> 2 / 0 / 54.
- FRAME-SNAPPED PRESSES do not help (the user's "Click Between Steps" is off, so GD may apply a press only at a
  frame start): snapping the logged presses to 60/120/144 Hz grids (every phase) makes no stuck replay go further and
  breaks Base After Base's clear (60 Hz: 12.9%). The logged times as they are fit best.
- HABITS (tools/habits.js): median tap 120 ms (p10 88, p90 161) over 3,094 presses -- the human route's tap is 60 ms.
- PATHS, not only outcomes (tools/pathcheck.js, 2026-11-24): the icon tracked in the video (track.py) against the
  sim's path under the same presses. Height against "the lowest strong edge" failed (Base After Base: errors of
  100-350 units on a run that clears in both -- the camera rises and the edge found is a block row, not the ground),
  so the robust comparison is LAUNCHES: upward onsets in the video (faster than the camera ever moves) vs the sim's
  jumps / orb and pad launches, lined up by one time shift. It reports matched launches, the timing drift over the
  run (clock), and the first launch only in the video (the game launched, the sim did not) or only in the sim.
  STATUS: NOT RELIABLE YET. Even on Base After Base, which the sim clears with the logged presses, only 75 of ~160
  launches match: colour tracking is too noisy (lime decoration; the camera). Now: only the player's column is
  tracked (0.367 of the window; 14 s instead of minutes) and the level start is searched +-0.4 s around the known
  clock (bar start + shift - the video's ~1 s lag). Next: track the icon by its shape (template match), and the
  ground / block rows from the level's own geometry at the sim's x, so heights compare too.
- Practice-mode respawns break time -> x; per-attempt segmentation by the attempt label or a jump in x.
Lab 2 (to build): the mini cube, the pink orb (clean, at ground level so the camera stays still), 45-degree
and -53-degree teleports, the swing, dual portals, and a green orb in mid-air.

## Agent co-solve (DESIGN, not built; the user's item 5, queued after buffering and unneeded jumps)

Goal: faster solves of long levels (official, community, demons) and a second check against secret ways, by
letting a cheap model (claude-haiku-5-5) read a section and say where the intended path goes.
- Sections: cut the level at mode/speed portals and every ~40 blocks; per section a text map
  (tools/textmap.js --from --to --rows, no path) plus a legend line: ~1-2 k tokens.
- Prompt -> strict JSON only: `{"waypoints": [{"x": <block>, "y": [lo, hi], "why": "orb"|"portal"|"gap"|
  "corridor"|"over"|"under", "obj": <id or null>}], "take": [object ids that must be used]}`; validated
  against the section (ids exist, x within the section), else retried once, else ignored.
- Cache: local/cosolve/<sha1 of the section's objects + prompt version>.json. A level re-solved after a
  physics change pays nothing; a changed section pays for that section only.
- Use in the solver: solveSweep gets opts.corridor(x) -> [ylo, yhi], interpolated between waypoints with a
  margin. States outside it are ranked after all states inside (never dropped, so a wrong plan can't make a
  level unsolvable), and `take` objects join the no-skip requirements. With the beam CAP, this focuses the
  search: expect fewer states per tick, measured as time per level with and without.
- Secret-way flag: the finished route's distance from the corridor; a route leaving it for more than ~1 s on a
  rated level is reported as "off the intended path at x" (a physics-bug candidate, like a skip).
- Cost report per level: sections, tokens in/out, cache hits, model time, solve time with vs without.
- Not in lib/ (no network there): a tool, tools/cosolve.js, writes the corridor file; difficulty_solve reads it.
Open: which API key and budget (the user's call); whether text maps carry enough for orb lines (test on
Polargeist and Electroman, where secret ways were found).

## No secret ways (the user's rule, 2026-11-23, firm)

"we need to stop accepting those secret ways by the solvers. especially in official levels. if the solver
skips something, its 99% wrong. and will cause trouble. and anyway not the human way."
- A route that passes a **portal** (mode, gravity, speed, size, teleport) without taking it is REJECTED in
  every solver (lib/physics.js solveSweep: dropped from the search; solveAny: an exact cube route that skips
  falls back to the ranked sweep). Portals of the same effect stacked within 30 units of x count as one: any
  of them is enough. A portal is a requirement only when some state of the search came within 60 units
  of it (2 blocks): a decorative portal far off the play (ClockWood's ball portal 22 blocks up, Spooky
  Dash's teleport at y 1605) is not, and a finished solve names such portals in `outOfReach`. One the
  search got near and never took is the "stuck" case. A portal that would change nothing for the player
  there (a ship portal while already a ship, a speed portal at that speed, gravity already that way, the
  same size) is not a requirement either. Nor is a portal switched off by a toggle as the run goes by (2026-12-23): the start
  lane of a level with lives holds a respawn teleport per checkpoint, each off until its checkpoint is reached. And a portal
  taken by a teleport ahead counts as taken on that very tick (the tall tower's last door was dropped from the run's list
  because the player was already 80 units past it).
- **Orbs, pads and dash orbs are NOT requirements** (the user, 2026-11-24: "Skipping an orb or a dash is not bad,
  sometimes they are actually fake and should be avoided. Unlike portals or whole paths which are rarely to be
  skipped."). A route that passes one untaken is valid, and the sweep no longer ranks routes by orbs taken (it only
  counts them: `skipped.orbs`), so it neither forces a route through an orb nor avoids one. `GD.skipCheck(w, path,
  events, ignore, { orbs: true })` still reports an orb/pad the route's box came within 15 units of and left (a
  level-design warning: tools/skips.js lists them as "untouched"); the decoy test (`decoy()`, Hexagon Force's yellow
  orb at block 553.7 that kills every way it is taken) only runs then. Before 2026-11-24 such an orb was a failure:
  Cant Let Go, Time Machine, Cycles, xStep, Clutterfunk and Clubstep counted unbeaten for an orb or pad alone.
- **Portals and whole paths/sections** stay hard: skipping one is a failure (above; a whole path skipped without a
  portal is not detected yet, see the last point).
- On official and rated levels a portal stuck like that is a **physics bug at that object**: our sim cannot take
  what the game's players take. Never report a % or "beaten" that came from a skip.
- Not yet covered: leaving the intended space without skipping anything (over a ceiling, outside a
  corridor); the sky limit (300 above the highest object) is the only guard.
- `opts.allowSkips` brings back the old ranking for debugging only. Tests: tests/mechanics.js "no-skip".
- The shared check is `GD.skipCheck(w, path, events)` (null = clean; else the stuck result).

## How the route is chosen (the natural route)

- HOLDS THROUGH JUMPS become taps (lib/natural.js tapsEach), now also (2026-11-24, after gd-polish found 1-8 s holds
  in routes planned after the rule): a hold running into or out of a ship / wave part keeps the button down only
  where the mode steers; a hold one firing really needs is cut to the gaps that need it (greedy); and the pass runs
  once more last (a later pass -- an orb buffered into an auto-jump chain -- had rebuilt one). Re-planned: GDLM 44
  (36 presses, none left), 45, 61 (none), 60 (2.27 s through 6 jumps -> 0.43 s through 2: tapping there kills).
- FIRST: the level's own planned inputs (tools/planned.js plannedEvents: the build's taps, 14 ticks each as
  tools/hitbuild.js taps, and its ship schedule's own releases). When they clear the level as-is and skip nothing,
  they ARE the saved route (kind "human", source "planned"; tools/solutions.js solve), with no solving. GDLM 62:
  50 presses (43 taps + 7 ship presses), clears, 1.7 s (2026-11-24). Otherwise the natural plan below.

Status of every saved route (official and GDLM: beaten?, kind, how it was made, plan stamp vs today's rules,
skips, queued): `node tools/routes.js status [--official | --gdlm]` (saved files + one replay each, no solving).

THE DEFAULT (the user, 2026-11-23: "let's by default solve with the human route, then in the limits we will
see"): every route that is saved or shown is the human route below. tools/solutions.js fromRun is the one
door every saving path goes through (make.js, wip.js, compose via make, polish, tests/saved_routes.js --fix);
official and community viewer routes take the same pass (difficulty_solve.js toViewer). Each saved route says
`kind`: "human"; "limit" when no human route finishes (the solver's raw route is kept, `why` says so);
"unbeaten" when the solver is stuck (`why`, `skipped`). tests/saved_routes.js fails a route that dies, skips,
or holds longer than needed (over 0.15 s outside ship/wave where a tap finishes).

1. **Valid first (hard rule):** a route must finish and skip nothing ("No secret ways" above).
2. **The search** (lib/physics.js solveSweep) ranks the states it keeps by: portals skipped (rejected), orbs and
   pads skipped, ticks close to walls in flying modes, then presses.
3. **The natural plan** (lib/natural.js) makes candidates from the solver's route: one tap per jump, no
   unneeded press, a flying controller's line per ship/wave/UFO/swing stretch, taps moved ~40% into their
   windows.
4. **The judge: human cost** (lib/difficulty.js humanCost, the difficulty session's: the difficulty score of
   exactly these inputs, plus presses, distance from the window middle, missed jump marks, beat; lower is
   better). With `naturalPlan(..., { cost: true })`, which tools/solutions.js uses when it saves a route,
   every choice between two valid routes (each flying stretch: the solver's line or the controller's; at the
   end: the natural route or the solver's own) keeps the lower cost. Without it (make.js and other quick
   paths) the rules of thumb decide: fewer close passes, then fewer presses.
   Cost: the first humanCost of a level is ~30 s on GDLM 44 (window measuring); measureWindows caches each
   window on the world `w` (difficulty, 48eeeac), so later candidates of the same level cost ~0.15-2 s.
   natural.js keeps one `w` per level for that reason.
5. **Orbs are taken buffered** (the user: "usually with orbs, when possible, we want to buffer"): the press
   comes 2-6 frames before the orb and is held until the orb fires on its first tick of contact (in the sim a
   press arms s.ring, kept while held; a ground jump uses it up, so a hold carried from a jump does NOT fire an
   orb -- UNCHECKED against the game, a lab station is asked of gd-physics2). natural.js bufferOrbs;
   tests/saved_routes.js warns on orbs no buffered press can take (natural.js unbufferedOrbs).
6. **Calibration (open):** tools/human_presses.js measures where the user really presses in each window
   from recordings; the difficulty session fits humanCost's `centre` weight (and the 40%) to it.

### The ship like a person, and the tap length (2026-11-24)
- The user, comparing their run with the solver's in the viewer: "the solver ship moves weirdly". `tools/shipstyle.js`
  (ship stretches only, the user's recorded runs vs the viewer route): the user flies ~1.5-1.7 presses a second, holds
  ~280 ms, lets go ~300 ms, never taps under 75 ms; the routes flew Stereo Madness, Back On Track, Polargeist and Jumper at
  5-6 presses a second, mostly taps under 75 ms (the fly controller's bang-bang steering with no dwell).
- lib/natural.js fly(): in a ship stretch the controller keeps each button state at least 40 ticks (then 28, 18, 0 if
  nothing longer finishes) and switches early only when the ship would leave the free space within 8 ticks; dead band 8.
  A ship stretch wins on smoothness (a quarter fewer presses for at most 15% more humanCost) and never takes a line over
  2.5 presses a second that adds presses to the line it replaces. After: Stereo Madness 1.7 presses/s, Back On Track 1.9,
  Polargeist 2.0, Jumper 2.2, Time Machine 0.6, Base After Base 2.2; no taps under 75 ms; all beaten; `tools/humanroute.js`
  flags none. So the "only inhuman input clears it" ship stretches were the planner, not the ship's physics.
  `tools/pathpic.js <n> --from --to --route a --route b` draws a stretch before / after (Jumper: local/shots/pathpic/).
- Tap length (outside ship/wave): the user, "60-90 ms for humans as default ... higher skill ... slightly smaller ...
  depends on the level". `tapMsFor`: 75 ms by default; by stars 1-2: 90, 3-5: 80, 6-7: 75, 8-9: 70, 10+: 60
  (difficulty_solve passes the official stars); `opts.tapMs` a level's own; `opts.player: "user"` the user's habit
  (tools/habits.js: median 120 ms). Was 14 ticks (58 ms) everywhere. tests/natural_tap.js.

### The wave like a person (2026-11-25)
- The user, on a GDLM wave corridor of 45-degree slopes: "really unnatural 'human' play, these corridors should be just
  few holds and releases. in tighter corridors we will need to fly tighter but in general we want to follow the pattern
  of the level". The solver's wave line zigzagged with small corrections inside each leg of the corridor.
- **The wave planner** (lib/natural.js waveLine, tried first in a stretch that is all wave): it looks WAVE_LOOK (150)
  units ahead and compares keeping the button, switching once, or switching twice, at any frame; each plan scores how
  far the wave strays out of the corridor's comfortable middle (the middle of the free space less WAVE_MARGIN (45) from
  each wall, so a wide corridor leaves room to hold on and a tight one asks for a tight line) plus WAVE_SWITCH (6) per
  switch. It follows the best plan and plans again at each switch and every 16 ticks, so each leg runs until the
  corridor turns. The free space now knows slopes (slopeY) and the wave's own hitbox (halfSize: 5, mini 3; was 15).
- **When its line is taken:** only where the solver's line is off the pattern (below), the new line needs no more
  presses, no more near-wall ticks in the stretch (+24) and in every flying stretch after it (+24: a new line re-solves
  the rest of the level), and at most 30% more humanCost.
- **Timing before presses** (the user, 2026-11-25: "its better to get an extra click or two than having a terrible timing
  ... mostly in the flying sections ... we can have a tas doing little clicks but human route should avoid bad timings").
  Every flying-stretch choice in fly() (wave planner, ship dwell controller, the humanCost / cleaner choice) checks the
  tightest player window of both lines (lib/difficulty.js measureWindows, as the viewer and score.js): a line whose tightest
  window is under EASY_MS (100) and over 4 ms tighter than the old one is never taken, and a line with up to 2 more presses
  is taken when the old line's tightest is under 100 ms and the new one's is at least 1.5x it (and no closer to the walls).
  Fewest presses is a tie-breaker among easy lines, never bought with a tight window. Lab: tightest 146 -> 183 ms.
- **Slide, don't hover** (the user, 2026-11-25: "many places wave avoids ground but probably in many of them we can slide on
  it avoiding the clicks in the middle"). The sim slides the wave as GD does: along a block's top or bottom face
  (physics.js `waveOn`) and the band's floor and roof, and kills it sliding off a block's end and flying head-on into a
  slope (both from the user's recordings, Calibration in CLAUDE.md). natural.js `sliding` (a wave with vertical speed 0)
  is never a near-wall tick and no stray for the wave planner, so a line that rests on a floor and lets the corridor come
  to it wins over one hovering above it with corrections. A slide off an edge shows in the planner's look-ahead as a death,
  so a slide ends with a press before the corner. Our levels, re-planned: GDLM 45 presses 18 -> 16, slides 37 -> 76 ticks;
  GDLM 64 39 -> 37, slides 45 -> 88; GDLM 47 and 52 unchanged in presses.
- **Runs of short legs merge whole** (Evgeni 2026-11-28 on Blast Processing's second wave, blocks 517-520: "is this how we
  solve blast processing now? there are blocks on the ground it has to slide"): the route had 8 inputs 17-33 ms apart over the
  diamond where one hold rides up and slides along the band's roof (that line clears the level). mergeLegs took out one short
  pair at a time and each single merge died, so it now tries a whole run of consecutive short legs first (all of them when
  the run is even, else all but the first or the last), then pairs. Blast Processing: short legs 9 -> 0, wave presses 27 ->
  22, near-wall ticks 54 -> 31, its 8 ms press gone; ToE 2: 8 -> 1; Fingerdash 5 -> 3. Deadlocked's 3x waves keep their 91
  (legs under 100 ms at 3x may be the real pattern: open). Caught by `tools/tight.js` ("wave jitter", --fix merges and saves),
  which tools/mains.js runs after every main-level job; score.js's route gate already warned on our own levels.
- **Off the pattern** (routeCheck `offPattern`, score.js route gate WARN "N inputs for M corridor turns (off the
  pattern)"): a wave stretch's inputs beyond the corridor's turns + 2 (turns: the free space's middle changing
  direction by 20+ units, sampled every 8 ticks, open air over 280 units skipped), counted only up to the number of
  quick re-presses (legs under 150 ms). Half-second legs over open hills (GDLM 52) follow their own pattern.
- **`node tools/flystyle.js <level | official:N | spec.json> [--replan] [--cost]`**: per flying stretch presses, presses
  a second, mean leg, legs under 100 ms, the tightest window, near-wall ticks, and the wave's inputs / turns / OFF PATTERN; --replan puts
  today's plan beside the saved route.
- Results (cloud, 2026-11-25): a lab of three zigzag corridors (gaps 6, 4, 3 blocks; local/tmp/wavelab.json, made with
  patterns.js wave-zigzag): off-pattern inputs 17 -> 4, legs under 100 ms 14 -> 1, presses 18 -> 13. Our wave levels'
  saved routes were already mostly on pattern by this measure: GDLM 45 off-pattern 3 -> 1, the rest unchanged by the
  planner (it is not tried where the line is on pattern). The user's corridor screenshot came from a re-plan, so the
  re-plan of the main levels with waves on the PC is the real test.
- OPEN: re-planning some of our levels from their saved routes flies worse than the saved route by near-wall ticks,
  with or without this change (GDLM 44: 0 -> 636 ticks today, 0 -> 932 before it, presses 15 -> 16 vs 22), and GDLM 68's
  re-plan skips a ship portal at x 14715 and takes ~11 min (cloud), and GDLM 71's re-plan takes over 30 min (also before
  this change: the commit before it, run side by side, was still going at 40 min).
- **Evgeni's catalogue comments are the planner's test cases** (knowledge/lego_votes.json, 26 by 2026-11-25, most on routes:
  wave too close to walls and spikes, "could slide here", too many clicks, UFO "fake" timings in wide areas, "wrong path"):
  `node tools/flystyle.js --cases [--replan] [--level N]` prints, per comment, the flying stretch it is in, saved route vs
  today's re-plan (PC only: the main levels are local). Two are sim questions, checked with `--trace <block>-<block>` (tick by
  tick: mode, y, vertical speed, button, grounded / slid-on-block / on-slope, free space): ToE2 block 237 "ufo jumps on the
  cliff, he slides?! it shouldnt" and ToE2 block 530 "wave seems sliding, wrong". What the sim does there (read from the
  code, the levels are not in the cloud): a UFO or ship that meets a block's side is neither pushed nor killed until its
  9x9 inner box enters the block, so its outer box can overlap a wall while it rises or falls past it (drawn, that looks
  like sliding up a cliff); it lands on a top only from at most FLY_SNAP (6) below. A wave slides along flat block faces
  and the band's floor / roof (calibrated on GDLM 44, see Calibration in CLAUDE.md) and along a slope it meets at a glancing
  angle. Traced (2026-11-25, `--trace`): ToE2 237 is no sim error -- the UFO stands on the cliff while any part of its
  30-unit box is on it (the cliff ends ~237.3, the box leaves it ~237.8) and the route jumps at 237.54, off the very edge,
  which reads as sliding. Planner rule from it (built 2026-11-25, lib/natural.js `edgeJumps`): a cube / UFO / robot press made
  while its centre is already past the support's end moves earlier, 4 ticks at a time up to 48, to the first tick still
  over the block that clears (later inputs shift with it). `GD.edgePresses(w, events)` lists such presses. Sweep of our
  archive levels: 3 (GDLM 51 at block 214.5, 61 at 637.5, 64 at 952.4), all a landing on the corner with the jump at
  once, so there is no earlier standing tick and the pass leaves them. ToE2 237 itself was not caught at first: the UFO
  walks 0.1 unit off the cliff and flaps in the air a few ticks later, so a UFO press within 12 ticks of walking off
  (falling, no press between) counts too. Main routes (`node tools/edge_presses.js`, saved routes on 058065f): 65 edge
  presses, Fingerdash 11, GD 7, ToE2 and Deadlocked 6. They go when the PC re-plans the mains. ToE2 530: the saved route does not slide there (one slide tick in 500-551); it flies parallel to the slope
  ~45 units above it. The re-plan slides 66 ticks in that stretch: to be judged by Evgeni in the viewer.
- Mixed flying stretches (ship -> wave -> ship, one span in fly()): the wave planner now takes the stretch's wave part
  (ToE2 895-924, 31 inputs for 9 turns, was never given to it while it asked for an all-wave stretch).
- OPEN: GDLM 44's ship at block 206 keeps the solver's line in fly() (the easier line came 121 ticks closer to the walls),
  but its tightest window still went 96 -> 79 ms in the re-plan: a pass after fly() (early / spreadPresses / mergeLegs)
  moved a press there. Those passes do not check the tightest window yet. Not the wave planner's (no wave stretch there is off
  pattern); the fly()/solveFrom re-plan of the ship stretches. Nothing is saved by flystyle; solutions.js keeps a saved
  route whose re-plan skips.

## The press library: what good players press at each structure (2026-11-24)

The user: "we should be a good player too, and that should allow us to solve better" and "how can we gain the knowledge
of the one doing the layout or somebody of that level, that knows how to play and what is expected of structures".
`tools/presslib.js` learns it from routes that clear levels, and the solver uses it as its first guess.
- **Examples:** every 60 fps frame of a clearing route (presses happen on frame boundaries in the user's game). Each is
  the player's picture (a 16 x 12 grid of 15-unit cells ahead of the player, x scaled to 1x speed, y turned with
  gravity; a cell shows its most telling object: hazard > jump mark > orb > pad > portal > block, the flying band's
  floor and roof as blocks) and state (mode, button down, on the ground, mini, vertical speed), and the label: did the
  player press (or let go) on this frame. Kept at four levels of detail: fine grid, 30-unit grid, the near 150 x 120,
  state only. A share is smoothed from the coarsest level to the finest (ALPHA 3), so a picture seen once counts a
  little and one seen 50 times nearly decides.
- **When the library presses:** the share is over `theta` and is at its peak (no higher in the next 3 frames on the
  path without a press): a player presses at the best moment, once.
- **Sources** (`--set`): `gdlm` our levels' saved human routes (local/solutions), `official` our main-level human routes,
  `gdsolver` gdsolver's real-game plans for the 22 (a plan our sim does not finish teaches up to 1 s before where it
  dies), `user` the user's attempts (local/attempts: viewer and recordings, each on the level version it was played on,
  a death teaching up to 1 s before it), `all`. RobTop's levels and anything learned from them stay in local/presslib/.
- **Held-out test** (`test`): each level is predicted by a library built from every OTHER level (all its clears left
  out together), along its own route: recall = its presses the library makes within 3 frames, precision = the
  library's presses that are one of them. Taps and flying (ship, wave) reported apart.
- **Playing by the library** (`solve`, `test --rollout`): the library drives the level frame by frame; where it dies (or
  skips a portal), a local sweep from a calm point 1 s back (then 2.5, 6) to 6 blocks past, then the library again.
  The result is a plain replay checked by GD.skipCheck: nothing in the physics changes.
- **Creator hints** (`hints`): start positions (id 31; kA2 mode, kA4 speed, kA3 mini, kA11 flipped -- sure:false, from
  memory of the format) are the creator saying "here the player is a ship at 2x": a route that is in another state there
  is probably off the intended path (`agreeStartPos`). Jump marks (our group 990) go into the picture as their own kind.
  Coins, orbs, pads, portals are counted. RobTop's main levels have no start positions; community levels do.

Results (cloud, 2026-11-24; our 11 GDLM levels solved there, 10 learned from, 1 predicted, each in turn):
| level | presses | found +-3 frames | library's extra presses | played by the library | full sweep |
|---|---|---|---|---|---|
| GDLM 02 (cube) | 11 | 9 | 0 | clears, 1 repair, 0.1 s | 0.5 s |
| GDLM 41 (cube) | 16 | 13 | 3 | clears, 2 repairs, 0.2 s | 0.5 s |
| GDLM 42 (cube) | 20 | 15 | 0 | clears, 5 repairs, 0.1 s | 0.6 s |
| GDLM 43 (cube) | 26 | 24 | 2 | clears, 4 repairs, 0.5 s | 1.1 s |
| GDLM 44 (ship, wave) | 37 | 15 | 11 | STUCK at block 426 after 9 repairs, 30 s | 63 s |
| GDLM 45 (ship, wave, ball) | 45 | 15 | 9 | clears, 9 repairs, 69 s | 77 s |
| GDLM 46 sketch | 22 | 0 | 1 | clears, 5 repairs, 31 s | 17 s |
| GDLM 47 (modes, 109 presses) | 109 | 54 | 17 | clears, 11 repairs, 77 s | 89 s |
| GDLM 50 | 42 | 18 | 12 | clears, 6 repairs, 45 s | 54 s |
| GDLM 51 | 51 | 15 | 9 | clears, 8 repairs, 90 s | 103 s |

theta 0.2, peak rule on. Over all 11: taps (cube, ball, ufo, robot, spider, swing) 47% of the presses found at 75%
precision; flying (ship, wave) 18% at 38%. A state-only library (mode, button, ground: no picture) finds 1%: the picture
is what carries it. theta 0.15 / 0.25 / 0.35 on taps: recall 55 / 40 / 34%, precision 77 / 88 / 93%.
What it says:
- Cube levels: the library's own play clears with a few repairs, 2-5x faster than the sweep. Our 5 cube levels are
  similar, so this is the easy case.
- Levels with modes: 12-16% faster on 4 of 6, slower on GDLM 46 sketch, stuck on GDLM 44. Almost all the time is the
  local searches in ship and wave parts, which the library cannot play (ship presses are steering, not answers to a
  structure). A ship part is searched once to its end (a repair bit by bit cost 132 s on GDLM 45, then 69 s).
- So the library is a first guess for tap parts. Ship and wave stay with the sweep and natural.js's flying controller.

The PC run (2026-11-24, `test --set all`: 114 of 115 clears -- gdsolver's plans, our main-level routes, the GDLM routes,
the user's attempts; Hexagon Force, Deadlocked and Dash left out while they are re-solved): taps 4380 presses, recall 26%,
precision 75% (+-3 frames); flying 1728, 8% / 52%; all 21% / 71%; the state-only baseline 0%. Best on plain cube levels
(GDLM 42 15/20, GDLM 02 9/11), worst on the later main levels (Clubstep 1/136, Theory of Everything 4/137).
Read: precision holds across sources (what it presses is right three times in four), recall falls on the dense later
levels, where the pictures are rarely seen twice in 112 other levels. Likely causes, untested: gdsolver's plans are raw
solver inputs (holds through landings, presses at a window's edge), so they teach where a press CAN go, not where a
player puts it, and they disagree with our human routes on the same level; the picture has no memory of what the player
just did (orb chains, pad-orb pairs). Next for the library: learn from human routes and the user's attempts only and
compare; add the last action to the state. The rollout test on the main levels waits for the re-solve.

Next (not built): (1) the main-level test on the PC: `node tools/presslib.js test --set all` (light, no slot), then
`test --set gdsolver --rollout` at low priority -- 22 levels and gdsolver's real-game plans are the data that matters,
our 11 are a small, alike set. (2) The library inside the sweep instead of beside it: rank the beam's states by how
well their presses agree with the library (after portals and wall-hugging), so the search tries the good player's
press first in every mode, with no repairs. A change to lib/physics.js solveSweep (gd-physics). (3) Real start
positions from community levels: solve sections from each start position separately, then join (incsolve's section
cache). (4) The viewer: the library's press share on the button strip beside the route.

## The intended route (solver ranking)

The sweep solver (solveSweep, used for every level with modes) does not just find the fewest presses:
it ranks routes by, in order, portals passed without taking them (mode, gravity, speed, size,
teleport), then orbs and pads passed unused, then presses (`opts.anyRoute` = the old fewest-presses
only; `opts.strict` = a route that skips any portal is out, to find where the intended route dies).
Why: the user on the Deadlocked level map, 2026-11-23: "The player skips the portal ... In normal
levels you usually dont skip portals". The old cached Deadlocked run skipped the cube portal at block
38 and stayed a mini wave past 40+ portals, orbs and pads. With the ranking (and the turned teleport
exits above) Deadlocked's portal-taking route reaches block 434.9 (37%; was 26-31%), dying in the
ball part on a hanging spike near the turned teleport at 441.5. Third in the ranking, before presses:
flying ticks (ship, wave, UFO, swing) spent closer to a wall than half the way to the corridor's middle (at least 12, at most 45 units; a flat 12 left Jumper's ship 12-15 units off spike rows with 150-210 of room, now 23-41, centring 0.6 -> 0.72); two tiers, very near (12) ranked first: Deadlocked's wave/ship median clearance 28 -> 47 units, ticks within 15 units 24% -> 5%, centring 0.78; Jumper 0% within 15). The wave keeps the middle 70% (not half): it only moves at 45 degrees, and holding the middle half of a flat corridor made runs of 3-frame zigzags; Deadlocked's 14-17.5 s went from 21 to 15 presses, median clearance 47 -> 41 -- a solid, hazard, slope or the
band's floor/roof ("he waves way too close to the border"); this works on unbeaten levels too, where
lib/natural.js's mid-corridor re-fly (beaten levels only, and all-or-nothing per stretch: on Deadlocked
it died inside every stretch) cannot. GDLM 44: 8 presses instead of 6.

Deadlocked's ball lanes (2026-11-23): the solve stopped at block 436 on a row of id 1202 (a 30x3 piece
with spikes hanging under it) that the sim called a hazard. Settled without the editor: OpenGD's own
object table gives 1202 GameObjectType 0 (solid: block 1 and slab 40 are 0, spikes 2, decoration 7);
only tools/import_opengd.js's fallback ("a hitbox that is not in the solids list is a hazard") made it
a hazard. 37 ids have that mismatch, all block-outline, plank and outline pieces, among them 661-664
and 1903-1905 that real-game plans had already shown solid. lib/objects.js's SOLID0 makes them all
solid (sure:false). Check for the next import: `node -e` over lib/objects_art.js (type = field 5)
vs lib/objects_extra.js lists any id whose type is 0 but kind is hazard.
The same misfire hit the editor's lettered helper blocks D 1755, J 1813, S 1829, H 1859 (OpenGD type
40, "Special" in Geode's GameObjectType enum; invisible in play): 30x30 killers in the sim, Fingerdash's
6% stop (found by the difficulty session, 2026-11-23). Now decoration (sure:false: what each letter does
to other objects is not simulated). The real-game plans for 21 and 22 die earlier and are unchanged, so
they neither confirm nor refute it. tests/art_tables.js fails if a type-0 or type-40 id kills. Every
other hazard is type 2, except 1304 (type 7, decoration in OpenGD, but GD 2.2's decoration list leaves it
out too: left a hazard, unchecked).

2026-11-24: the user's Deadlocked practice run passes this spot (GD claude-rec 2026-11-24_00-33-07.mkv, practice
complete, 30 attempts). The teleport's exit is absolute (portal y + 54, x kept; GDLM 60 station 2), so every
player reaches the corridor mouth in the same place: the game clearing it means one of the three candidates
below is wrong in the sim. Frames of that moment (hitboxes on in practice) can now settle which: open.
With that and the quarter-turned teleports, Deadlocked's solve reaches block 695.4 (59%, physics 119344c):
a ship takes a plain teleport (20887, 54 = -94) into a low corridor and its box overlaps a sideways
spike (421) at the corridor's mouth by 1.6 units. Tried and ruled out (sweeps of
2400 units from just before, scratch flags): moving the player by 54 relative to its own height (same
death); firing the teleport at the portal's centre instead of first touch (passes only by skipping 3
portals, and kills the -53 degree portal at block 76 that fits now). Also ruled out: skipping the rest of the
tick's collisions after a teleport (the death is on the next tick: at x 20862.3 the ship's box overlaps
the spike by 1.3 units in x and 4 in y). The exit at the corridor's left mouth looks intended (the
corridor runs right to two gravity portals and the next teleport at 21561). Still open, unmeasured:
the teleport's trigger width (25, sure:false; ~22 would clear it), the ship's hazard box, spike 421's
box. Wants a hitbox-on recording of this spot (Deadlocked ~58.5 s).
## Incremental solving (lib/incsolve.js, 2026-11-23; owner: the incremental-solving session)

The user: "how can we reuse the solver data between runs, cutting, splitting. 5 minutes per re-solve sounds
too much." A re-solve no longer has to start at the level's start. Everything below is exact or checked by a
replay; nothing is trusted on a guess.

**What a saved route keeps** (tools/solutions.js `put`, via `incSave`): `checkpoints` -- the exact sim state
about every second, at a calm tick when there is one (`[tick, button down going in, state]`, 3-20 KB a level);
the level itself by hash (`local/solutions/lv/<hash>.gz`, tools/inc_store.js); and its sections in the
section cache (`local/incsolve/sections/`).

**States compare exactly** (`canon`, `sameState`): every field of the state is compared (generic: a field a
later change adds, like dual's `p2`, counts at once), with object indices (`used`, trigger keys of
`fired`/`stopped`/`offDone`/`lockAt`) turned into object identity, so two versions of a level compare. Triggers
that only move decoration are left out. Equal states at one tick under one level stretch give the same future:
that is the whole basis of rejoining.

**Calm** (`calm`): grounded, not dashing, no orb flag, not on a slope, not in dual, and every trigger that acts
on something the player can touch has finished (no pending spawn delay, no move/rotate under way).

**1. Edit re-solve** (`fromBase(oldLevel, oldRoute, newLevel)`, `resolve`): diff the objects (`objKey`: all
keys), find the x range the change can touch the player in (`influence`: hitbox x range; a moved group's
reach; a trigger's x and its group's reach; decoration nobody moves: nothing; a spawn trigger, a rotate
centre or a header change: solve whole, says why). Replay the old route on the new level, check its prefix
against the checkpoints, start from the last calm tick 1 s before the change (then 3 s, then 8 s), and search
(solveSweep from that state) with `opts.goal`: the search ends the moment a state is the old route's exact
state with the same button at a tick past the change. The old rest is spliced back, the whole new route is
replayed and must finish and skip nothing (the no-skip rule stays on). Then the natural plan runs only on
that window (`naturalPlan(..., { window: [from, to] })`; its flying controller's own solveFrom also stops when
back on the route). A decoration-only edit keeps the route as it is.
Wired in: `tools/make.js` (via `tools/check.js report(file, { base })`) re-solves an existing level from its
previous build's saved route (`--full`: the old way); `tools/solutions.js fromRun` plans only the window.

**2. Section cache** (`sectionsOf`, `cacheRoute`, `useCached`, `solveWithCache`): a route is cut at calm ticks
in a plain mode (cube, robot, ball, spider) at least 2 s apart. A section is keyed by its entry state (without
x) and the objects that can touch the player in it, their x taken from the grid column the section starts in
-- so a section moved by whole blocks (cutting, joining) keeps its key. The player's phase inside a column is
not in the key, so every cached section is replayed from the real entry state before it is used.
`solveWithCache` walks a level: a cached section wherever one fits, else a search from there until a calm
state where a cached section starts (a seam). Cutting and joining levels therefore solve only the seams.

**3. Physics / planner change** (`refresh`): replay the saved route first; kept when it still finishes and
skips nothing. Else the stretch from the first checkpoint that replays differently (or where it dies or skips)
is re-solved from the calm tick before it until the run is back in a saved checkpoint state, and the old rest
replayed under the new physics must finish. tools/solutions.js `solve` does this before a full solve.

**4. Windows** (`windowsIncremental`): an input's window depends only on the run from difficulty's MAX_SHIFT
before it to its look-ahead after the next input (difficulty's own exact cache key), so an old window is kept
when the state there, the button over that span and the objects in that x range are all unchanged.

**Tests:** `node tests/incsolve.js --quick` (no search: exact states across a reordered object list,
checkpoints restore, edit ranges, decoration-only edits, a level rebuilt from its cached sections, a cut).
`node tests/incsolve.js` adds edits of GDLM 41 re-solved both ways. The study: `node tools/incsolve.js study
<level> --edits N --seed S` -- random one-spot edits (move a hazard, solid, orb or pad a block, or delete it),
incremental vs full: both beat it or neither, incremental humanCost <= full + 0.02, time of each; rows in
`local/incsolve/study.jsonl`.

**Where a full solve's time goes** (GDLM 45, 40 s, ship + wave, 2026-11-23): 268 s = the search 128 s + the
natural plan 140 s (its flying controller's 3 solveFrom calls 38 s, 6 humanCost calls 92 s -- each measures every
window of the whole route on a fresh world). So an edit re-solve must cut all three: the search (start late, stop
at the rejoin), the natural plan (window only) and humanCost (windows carried over: difficulty's
`carryWindowCache(wOld, wNew, ranges, aToB)`, 2c577f7; fromBase and solutions.fromRun call it).

**Results** (`local/incsolve/study.jsonl`; incremental vs full on the same edited level):

| level | edit | incremental | full | cost inc / full |
|---|---|---|---|---|
| GDLM 41 (cube, 17 s) | spike moved 1 block | 5.7 s (searched to the end) | 6.5 s | 0.276 / 0.311 |
| GDLM 41 | raised spike moved 1 block | 0.8 s (rejoined after 340 ticks) | 6.2 s | 0.280 / 0.276 |
| GDLM 45 (ship/wave, 40 s) | spike moved 1 block | 252 s (rejoined; old goal check: 200 s of it) | 268 s | 1.246 / 1.246, same route |
| GDLM 45, 2026-11-23 cloud, after the speed-ups below | same spike (cube, just before the ship portal) | 25 s (search 1.2 s, rejoined at the ship's end; the rest: humanCost of the new 6.5 s ship stretch) | 106 s | 1.241 / 1.246 |
| GDLM 45, same | block moved 1 block (ball part) | 4.4 s (search 0.2 s) | 121 s | 1.148 / 1.186 |
| GDLM 45, same | another block moved (ball part) | 2.1 s (search 0.2 s) | 120 s | 1.148 / 1.186 |
| GDLM 61 (cube/ship/ball, 72 s), same | block moved 1 block (cube) | 4.4 s | 124 s | 0.928 / 0.928 |
| GDLM 61, same | hazard moved 1 block up (inside the ship) | 63 s (beam 100 died in 0.2 s; full beam 53 s) | 120 s | 0.908 / 0.935 |
| GDLM 41, cut (section cache) | cut at x 2662 | 0.5 s (4 sections reused, 1 seam) | 0.7 s | 0.153 / 0.153 |
| GDLM 41, joined with itself | +5430 | 1.6 s (7 reused) | 5.4 s | 0.566 / 0.556 |
| GDLM 61, cut | cut at x 11060 | 10 s (12 reused) | 68 s | 1.624 / 1.667 |
| GDLM 61, joined with itself | +22800 | 206 s (36 reused; 4 seams, the first 10 000 ticks: the ship and ball stretches have no cut point) | 253 s | 1.858 / 1.935 |

**Speed-ups (2026-11-23, the cloud session; every solver gains, not only re-solves):**
- **State copies were 90x too slow.** On V8 (node 22) `Object.assign({}, state)` of a 20+ field state makes a
  dictionary-mode object: 5.8 us a copy and slow field reads in every step. `{ ...state }` keeps the fast shape
  (64 ns). Changed in lib/physics.js `clone`, difficulty.js `cloneS`, natural.js, windows.js, incsolve.js,
  tools/fairness.js. **Rule: never copy a sim state with Object.assign({}, s)** (since 2026-12-23 not with a spread
  either: `GD.cloneState(s)`, PERF.md "One class of state"). GDLM 41 whole solve
  (search + natural plan + humanCost) 9.0 s -> 1.6 s, the same route (hash) and cost; a cold humanCost of GDLM 45's
  ship part 31 s -> 11.5 s (with the two below).
- `near(w, x)` (lib/physics.js) builds each column span's object list once per world (`w._near`); same order.
- fireTriggers walks every fired trigger each tick for toggles only when the level has a toggle (`T.hasToggle`).
- `resolve` searches with a narrow beam first (`opts.caps`, default [100, full]): the rejoin is exact and the
  spliced route is replayed, so a narrow beam risks only a miss (then the full 6000). GDLM 45's ship edit: the
  same rejoin tick in 1.2 s instead of 113 s.
- Measured how: `node tools/incsolve.js study ...` rows; `node --cpu-prof` on a humanCost with the ship part's
  windows removed from the cache (cloneS was 45% of it before).

**Where an edit's time goes now** (GDLM 45): an edit whose effect cannot rejoin inside a flying stretch (a ship
cannot come back to the old route's exact y and vy mid-air; it rejoins where the stretch ends) re-plans the whole
stretch: the natural plan costs 4 routes with humanCost, each measuring the stretch's windows (~6 s each for 6.5 s
of ship). Fewer humanCost calls in a window re-plan (lib/natural.js, physics) or a cheaper window measure in a
flying stretch (lib/difficulty.js, difficulty) are the next cuts; asked both in this section.
A beam between 100 and 6000 does not help inside a ship corridor: on GDLM 61's ship edit 200 and 400 die, 800 finds
a route that costs 0.954 (full solve 0.935, the full beam 0.908): the sweep's ranking keeps the fewest wall-hugs
and presses, so a narrow beam loses the heights that get through. A beam that keeps the best state per height band
(solveSweep, physics) would let a narrow search work in flying stretches too.

**Open:** the rejoin search on flying stretches keeps thousands of states a tick (the goal check now compares a few
raw fields first); humanCost on a new world in a new process starts cold until the window cache is saved with the
route (asked difficulty for export/import); sections are only cut in plain modes, so a level that is all ship has
one section; the cache keys sections on whole-block moves only.

### Incremental solving -- hand-off (2026-11-24, from the local session to a cloud session)

**Done (all on main):** lib/incsolve.js (diff, influence, exact states incl. dual p2 and every trigger-keyed
field, calm points, checkpoints, `resolve`/`fromBase` edit re-solve with rejoin, `refresh` after a physics change,
section cache + `solveWithCache`, `windowsIncremental`, `carryWindows`), tools/incsolve.js (`study`, `cutjoin`,
`profile`), tools/inc_store.js (local/ files), tests/incsolve.js. Wired in: make.js -> check.js `report(file,
{ base })` re-solves an existing level from its previous build (`--full`: whole); solutions.js `fromRun` plans
only `r.inc`'s window and carries windows from `r.world`, saves checkpoints, the level, its sections and the
window cache with every route; `solve` tries `refresh` before a full solve. tools/edit.js (gd-edit) calls
`fromBase`; it was told to pass `inc` and `world` on to fromRun (not checked that it does).

**Results so far:** the table above. In short: GDLM 41 one-spot edit rejoined: 0.8 s vs 6.2 s full, cost 0.280 vs
0.276; GDLM 45 (ship/wave): same route and cost as full, but 252 s vs 268 s -- 200 s of it the rejoin search
(fixed since: the goal compares raw fields first, NOT yet re-measured) and 50 s humanCost on a cold world (fixed
since: window cache carried, NOT yet re-measured). No row yet for GDLM 61, cuts or joins (`cutjoin` never ran).

**Done 2026-11-23 (cloud):** items 1-3 of the old list: GDLM 45 and 61 re-measured, cut/join measured, tests/incsolve.js
passes (3 GDLM 41 edits within 0.02 of full). The table above has the rows. Every incremental result passed and
cost at most full + 0.01 (most cost less: the old human route is kept outside the window).

**Next, in order:**
1. Flying-stretch edits (GDLM 45's ship 25 s, GDLM 61's 63 s): fewer humanCost calls in a window re-plan
   (natural.js `fly`/`plan` cost 4 routes; ask physics), a cheaper window measure in flying modes (ask difficulty),
   a height-diverse beam in solveSweep (ask physics) so the 100-state first try works in corridors.
2. Joins of mode levels: sections are only cut in plain modes, so a join re-searches each ship/ball stretch whole
   (GDLM 61 joined: 206 s vs 253 s). Cut flying stretches too, at a state the search can re-enter (a portal exit,
   a wall-touch), or key a flying section by its entry state and replay it.
3. Widen the study: `node tools/incsolve.js study <level> --edits 3 --seed N` over every level in levels/ and
   examples/ (cube ones are seconds now; mode ones ~2 min each for the base solve, then the full solve per edit).
4. Fill the time table in CLAUDE.md as rows come in (done for what is measured).
5. Use the rejoin goal in tools/difficulty_solve.js --resume (physics' suggestion) -- agree with gd-difficulty /
   gd-physics first.

**Cloud notes:** local/ is not there, so no saved solutions, checkpoints, sections or window caches: `study` and
`cutjoin` solve the base level fully first (1-2 min for a mode level since the speed-ups) and save it as make.js
would, so the next run of either starts from it; use only the levels in git
(levels/, examples/). The heavy lock (tools/heavy.js) still applies inside the tools.

**Agreements:**
- gd-physics (owner of lib/physics.js, natural.js): hooks `solveSweep opts.goal` and `naturalPlan opts.window`
  (d68d0df), no change when unset; the no-skip rule stays on in every partial solve (skips()/reach in the sweep,
  GD.skipCheck on every spliced route); run tests/mechanics.js, saved_routes.js, tas_progress.js before pushing
  changes to them (mechanics and tas_progress pass with the hooks; saved_routes' 4 failures were stale saved
  routes, physics is refreshing them).
- gd-physics2 (triggers, dual, moving objects): all state in `s`, plain data, copy-on-write; index-keyed fields
  `used`, `p2.used`, trigger-keyed (`k` or `k.n`) `fired stopped paused psum tgt fol offDone lockAt nfire`,
  `pend` [[tick, k]], `off` by group, `tp` a position in byX. A new index field must be added to
  lib/incsolve.js `canon` (TRIG_MAPS) or states across edits compare wrong.
- gd-difficulty: window reach is 48 ticks back, max(T, nextT) + 48 + 240 ahead; `measureWindows opts.ticks`
  (7b03ee1), `carryWindowCache(wOld, wNew, ranges, aToB)` (2c577f7), `exportWindowCache` / `importWindowCache`
  (f0d483d).
- gd-style's intended-route plan: not discussed with this session; ask gd-style how its route ranking should
  apply inside a partial re-solve before changing the sweep's ranking there.

## A portal of the mode you are in moves the band (2026-11-27, measured on the room-mover lab)
Evgeni: "swing/ship/ufo portals in the middle of the gameplay recenter the screen. people put invisible ones to move
further in the screens". lib/physics.js now sets the floor and ceiling again around a portal of the player's own mode
(before: ignored); `GDLM_SAME_PORTAL=old` = the old rule. Lab level `levels/gdlm_lab_room_mover.gdlvl` (a swing climbing
14 rows with hidden swing portals every 6 columns, tools/swingfit.js) is the real-game check.

**Measured 2026-11-27 (Evgeni's 3 attempts in GD 2.2091, probe logs; copies in local/probe/room_mover/):** #1 died at x 981
(no press, saw 1707), #2 at x 2088 (saw 1707), #3 cleared (x 5390, 21 inputs).

**The band IS re-set at every portal of the mode you are in (the new rule, `GDLM_SAME_PORTAL`), confirmed.** A first reading
said "no band at all": tools/bandcheck.js compared the log's y (game frame, ground top 90) with the level's y (file frame,
ground top 0), so every portal looked missed and the player looked 90 units out. Fixed (log y - 90). With it, on the clear
every hidden portal from x 165 to 1995 is touched, and each stretch stays inside the band of the last portal touched (one
5-unit dip after x 1815 is already inside the next portal's box at 1995); the old rule (first portal's band kept) is OUT from
x 1095 on. The camera follows the band (cam y 80 -> 344).

**What killed our sim was the saw test, not the band.** On the clear's presses the sim's path matches the game to the frame and
died on the saw at (1485, 450) at x 1498: the player's rect is 11.1 from the saw's centre (r 12: a hit), the centre is 29.2
away. The level's header has kA39 = Fix Radius Collision on: see "Fix Radius Collision" below. With it, all 3 attempts end
on the game's step (757 / 758, 1610 / 1611, clear).

## Fix Radius Collision (kA39) picks the saw test (2026-11-27, measured)
GD 2.2's level setting "Fix Radius Collision" (header kA39, LevelSettingsObject +0x1cf) is read by
GJBaseGameLayer::playerCircleCollision (gdsolver dp/src/dp/object.hpp `hazardHit`): **on**, a saw (any object with a radius)
hits when the centre distance < half the player's width + radius x scale; **off**, when the player's rect meets the circle.
Of the mains only Dash (lv22) sets it; **every level we write sets it** (lib/gd.js DEFAULT_HEADER: kA27, kA31-34, kA37-42,
kA45 = 1), as with Fix Gravity Bug (kA32). lib/physics.js `makeWorld` reads it (`w.fixRadius`); `GDLM_FIXRADIUS=1 / 0` forces
it. Test: `node tests/fix_radius.js` (the room-mover clear: clears with it, dies at x 1498 without). Effect: a corner pass
by a saw is ~4-6 units more forgiving in our levels than the rect test said; the mains (no kA39) and Dash's plan (stops at
block 75, before any saw that differs) are unchanged. Open: gdsolver adds a per-mode margin and a measured player half for
some modes (`sawRectHalfB`); we use the player's own half and no margin.

**Open (GLUNGUS run 7, 2026-12-17): GD's moving 1705 reaches ~0.5-1 unit further than the sim.** The same presses, the
player within 0.015 of GD to the end, but GD kills a ship at tick 7728 with a 1705 (scale 1.447, r 46.74, group 105, turned
about itself by 1346 triggers) whose centre is 62.3-62.8 away; the sim's 15 + 46.74 = 61.74 kills at 7730 (probeagree calls
that agreement: within 2 ticks). GD's logged saw position is the sim's of ~2 ticks earlier. A flat pad (`GDLM_SAWPAD`, even
0.3) or a radius factor (`GDLM_SAWRK` 1.0217) kills an unscaled 918 at tick 4485 that GD passed, so it is not the radius
alone: likely the turned group's timing / path (or the scale). Next: probe run with `watch` on group 105
(`local/demons/glungus_video/runs8.events.json`). Both knobs default off.
Run 8 (watch on groups 105 and 35, 2026-12-17 16:20Z) measured three things. (1) **The collision position is held per
frame**: the watch logs each object's drawn position and a second one that moves only on game ticks 1, 5, 9, ... (the
frame's first tick) and is held for the other 3 -- the one GD's death log reports. `GDLM_DYNFRAME=1` collides with that
(off: alone it kills at 4487). (2) **The 918's mover runs 2 ticks behind the sim** (GD drawn at tick n = the sim's pose at
n-2), while the 1705's turn matches tick for tick. (3) **Radii**: with the held positions GD kills the ship 62.26 from the
1.447 x 1705 (sim 15 + 46.74 = 61.74: base radius ~32.7, not 32.3) and passes 38.6 from the 918 (sim 15 + 24 = 39: its 24
too big). Watch data: `local/tmp/glungus7/w8.json` (1705 per tick, 918 at 4470-4492); scripts beside it.
**Scaled 1705s only since 2026-12-25**: GDLM 120 v10 in GD passes a normal-size 1705 at 47.52, so unscaled it is 32.52 at most (`tests/slope_launch.js`).
Fitted the same day: **1705 r = 32.7** is now the default (`SAW_R` in lib/physics.js; GDLM_SAWR=off = OpenGD's 32.3;
probeagree --all 0 lost of 719). Left as switches, off: `GDLM_MOVEROTLAG=1` (a move on a group a rotate turns gets the
rotate's 2-tick lag: matches the 918 exactly, breaks run 6's group 83 at tick 7003; answered 2026-12-29 the other way round: turns are met with no lag, `GDLM_ROTNOW`) and `GDLM_DYNFRAME=1` (collide at
the frame-held place: alone it kills at 4485). Open: the rule that tells group 35 from group 83, and the 918's radius
(GD passed 38.35 from it: under 23.35 with a 15 half-size, the table has 24).

**Carried down by a moving block (GLUNGUS run 10, 2026-12-18, measured).** A UFO grounded on a 467 of a group that four
901 moves sink (the last -150 over 1.5 s) stays grounded and sinks with it in GD (vy 0, -0.2 a tick); the sim let it
fall off. Now on (`GDLM_CARRY`, `s.gI` / `s.gMy`: the moving solid the player last landed on, from the cube and the
flying-mode landings; each tick it moves down -- up with gravity flipped -- the player moves with it): run 9 / 10 match GD
to 0.001 through it, probeagree --all 721 attempts, 0 lost, +2. A block moving sideways still does not carry (open).

## Items: pickup and instant count (2026-11-29, LIVES.md; UNCHECKED in GD)

`lib/physics.js` keeps item values in `s.it` (item id -> value). Pickup 1817 (x / touch / spawn fired like any trigger):
item 80 += 77 (139 = 1: set to 77, ASSUMED). Instant count 1811: when item 80 compares to 77 by 88 (0 equal, 1 larger,
2 smaller), group 51 is toggled on (56 = 1) or off, at once. Keys from 2.1's format and the census of 50 rated 2.2
levels (`tools/itemkeys.js`). An attempt starts with `w.itemStart` (lib/lives.js sets it from the persistent items, 3641
491 = 1, of the attempt before); the solver's state key includes the items. The lives lab GDLM 87 (LABS.md) checks it.

## OPEN: a ball band in GD 80 units taller than the sim's (2026-11-30, autorun probe log of HouseAdventure)

After the TV exit (four 2902 teleports at rows 1-10 -> 2064 at row 0, then a ball portal at y 45, zoom 0.75 in effect) GD's
ball rested at y 305 on its roof (roof 320) and y 15 on the floor; the sim's band is 0-240 (rests at 225). The ship before it
carried vy into the ball for ~280 ticks too (the sim zeroes it). Not known yet: whether the 240 band is wrong for a low ball
portal in general (the mains' ball plans clear, so likely not), or the teleport / zoom set it. Same family as the TV ship entry
below (low stacked portals, GD's band higher). A lab is queued (LABS.md); levels guard it with solid roofs (tools/bandroof.js).

## OPEN: HouseAdventure's cube -> ship entry rises in GD, not in the sim (2026-11-30, his runs)

Evgeni's 6 HouseAdventure attempts in GD claude-rec 2026-11-30_05-30-59.mkv (probe log, round 7 build 246d2ae9), replayed
with his own presses: they agree up to tick 4889, then split. That is the TV ship entry, where a yellow pad at x 6255 throws
the cube into three ship portals stacked at x 6375 (y 45 / 135 / 225; group 7011 is only hidden by an alpha trigger, nothing
moves it). In the game the ship climbs about 90 units in 12 ticks (probe y 232 -> 321, vy negative throughout, ground flag 1).
The sim stays near y 224 and later dies on block 1 at (7215, ~200), where he flew past. The frame sheet is on the PC at
local/tmp/pf_house.txt (ticks 1-5400). The cause is unknown. Guesses to test: what a stacked portal sets for the band (or for y)
when a cube enters it rising off a pad, and the probe's y frame. Until this is settled, HouseAdventure's route and checks after
the TV entry are not trusted. A lab station with pad -> stacked ship portals (LABS.md) would measure it.


## Camera offset and zoom move the band (2026-12-04)

GD moves a flying / ball band by the camera offset (1916) and makes it taller with a zoom out: the band lab run 1 (tools/bandlab.js, knowledge/labs/band_lab_20261204.jsonl) and HouseAdventure's probe run (knowledge/labs/house_tvship_probe_20261204.jsonl, died at 23 s on it). lib/physics.js `offsetBand`: the portal's band + the offset's y at that moment (eased), floor never under 0, height H / zoom (the zoom a guess, > 489 measured at 0.55). The sim now replays the lab run within 6 units (was 270). Open: a negative offset on a band above the ground, the zoom's exact height, the portal's own band glide. `GDLM_OFFSETBAND=off` / `GDLM_ZOOMBAND=off` = the old band. Since 2026-12-12 the zoom counts only as it is when the band is set (RainbowRoad v10 died in GD where a later zoom had opened the sim's roof; `GDLM_ZOOMBAND=live` = the zoom at each moment; knowledge/camera_gd.md). Details: knowledge/camera_gd.md "The band and the camera offset".

## Area move (3006) and GD's collision sections (2026-12-09, from the 2.2081 decompile; the rated ladder)

**Area move** (lib/physics.js `areaOff`, `GDLM_AREA=0` = off; GJBaseGameLayer::processAreaMoveGroupAction): each object of
the target group is moved by its distance to a centre -- P1 / P2 (538 = -1 / -2), the camera (-3, taken as the view's
centre, player x + 75: measured in GD, area lab station 18), a centre group (71) or the
origin, shifted by Offset 220 / Offset Y 252. Direction 262: 1 = x only, 2 = y only, 0 = round. Behind the centre the
distance is negative (x Mod Front 263; ahead x Mod Back 264), ratio = distance / length 222 (deadzone 282), clamped 0-1,
inbound 276 flips it; when ratio < 1 the object moves (1 - ease(ratio)) x the move: Move Dist 218 at angle 231 (0 =
down), or Move X / Y 237 / 239 in xy mode 241, or away from the centre (relative 287, faded by 288). The In ease (242 /
243) counts on BOTH sides of the centre (measured, see below); only key 261 brings the Out ease (248 / 249) in, a guess. A later area move with the same effect id 225 replaces an older one.
Two directions 283 taken as "either side" (a guess). Not modelled: variances, duration 10 (fade-in), area rotate /
scale / fade / tint and the edit-area triggers, the visible-section limit of the area pass.
**Checked in GD 2026-12-25** (`tools/arealab.js`, 21 stations, one run; log `knowledge/labs/gdlm_area_lab_run1.jsonl.gz`, `node tests/area_lab.js`
holds it): eases, two directions 283, inbound, deadzone, mod front / back, offsets, the camera's centre and two effects on one block, every logged
place within 0.005 units. The sim had used the Out ease on one side, up to 15 units off, which is what killed Celebration Station, Vibrant Level
and All the Marbles in GD (`GDLM_AREAEASE=old` = that rule). Open: on the tick the trigger fires, a marker already in reach is moved a tick
earlier in GD (stations 14 and 18). `tools/fxvs.js` on this lab prints DIFF because it reads the log at another phase; use the test.

**Collision sections** (`GDLM_SECTIONS=0` = off; GJBaseGameLayer's collision loop and addToSection): objects sit in
100-unit x sections by their CENTRE; the player is tested only against sections xs-1 .. xs+1 of its own x, plus the
objects with "extended collision" (key 511). So a long scaled strip or platform collides only near its middle. This is
why oSiriS's 3610 ground strips (centre far from the player) never kill in GD (his run, 2026-12-09, LABS.md "rated ladder
damage squares"), while Imagine a place's 3610s (511 on 291 of 318) do. Y sections (a level setting) are not modelled.
In makeWorld: a static big object gets `secLo / secHi` (near() filters by the player's x), a moving one `secCheck`
(nearDyn tests its posed centre). Of the 57 rated levels 27 have such objects; of the cleared routes only Discolite's
changed (it landed on the end of a 360-wide platform).

## Two landing facts from the visual-match runs (2026-12-12, probe logs, tools/visualmatch.js)

1. **A release one tick before landing: GD does not jump** (Clubstep, our saved route, GD died at 10.4 s on spike 3255,225).
   Held from game tick 2408, released at 2472, landed on a block at 2473: GD stays on the block; the sim jumps (vy 11.18)
   through `LB_GRACE` ("the button down on the tick before still jumps", marked MEASURING). Being checked on every probe log
   with `tools/probeagree.js --all` with and without `GDLM_LBGRACE=0` (local/probeagree/lbgrace_on|off.jsonl, `--cmp`).
2. **A held jump off a 45-degree slope piece** (The Journey 114044570, x ~11560; slope 1743 at 11557,53 on blocks at y 45):
   the sim lands on the slope a tick early (step 9328, vy 4.65 slope ride) and its held jump leaves at 10.62; GD lands a tick
   later (y 80.2, vy 0) and leaves at **10.83**. The higher arc makes every following held bounce land 3, 5, then 10 ticks later
   than the sim's (9419 vs 9416 ... 9945 vs 9935), until the route's release at 10948 falls before GD's landing and the cube
   hits the spike at 13769,166 (GD death at 11005; the sim clears). Open: GD's jump speed off a slope while held (10.83 =
   11.18 x ~0.969?), and where on the slope GD seats a falling cube.
3. **A held jump at a slope's foot** (TowerOfSkill GDWB, levels/gdlm_89_tower_of_faces.gdlvl, x ~1946; slope 1338 at 1965,45 on
   blocks with top 30): falling at vy -10.85, GD lands flat (vy 0, y 47.28) and its held jump leaves at **11.921**; the sim seats
   the cube on the slope (vy 5.77 slope ride) and jumps at 11.18. From there GD's arc is higher (+1.3 u by 8 ticks); the run
   died in GD at 30.7 s (spike 9705,735) in a robot stretch. Points 2 and 3 are one open question: what GD does with a cube
   that lands on or next to a slope with the button held (seat tick, jump speed: 10.83 vs 10.62, 11.921 vs 11.18).
All three runs matched the sim to under 0.5 units until these points (Stereo Madness the whole way).

**Settled by the GDLM 114 slope lab (2026-12-12, `tools/slopelab.js`, probe run 1797071807420, 6 of 6 stations now SAME):**
- A release on the tick the cube lands does not jump, on flat ground (station 5) or a 45 deg slope (6). `LB_GRACE` is now off by
  default (`GDLM_LBGRACE=1` = the old rule). This is Clubstep's death.
- A jump while standing on a rising slope leaves faster: 45 deg 11.921 (+0.741), the 2:1 slope (1339) 11.58 (+0.400), at 1x
  (stations 1, 2: the seat tick and y were already right). Landing just before the foot (3) or past the top on the plateau (4)
  is plain 11.18. TowerOfSkill's cube stood on the slope's foot (y 47.28), so the same +0.741. The Journey's 0.5x case: +0.21 (its piece is scaled to a third of the rise; a real 45-degree one at 0.5x gives +0.597, 2026-12-25)
  (one sample). In lib/physics.js `SLOPE_JUMP_ADD` per speed and rise; other speeds, mini and down slopes not measured (no
  change); `GDLM_SLOPEJUMP=0` = off. Why: a quarter of the slope launch at its 0.4 floor ("A ball tapped on a slope").

**Dash and the options trigger (2026-12-12).** Dash's saved route (clear on 2026-12-01 physics) stops clearing from
1dc0bb0a, the options 165 rule (bisected over the physics commits). A first fix skipped every 2899 that also sets 199. The
options lab 2 (`tools/optlab2.js`, GDLM options lab 2, played in GD) proved that wrong: 165 + 199 takes the button like
165 alone. What matters is key 170, the trigger channel: a 165 in channel 9 or 12 never fired in a level with no channel
switch. The sim's channel queue already gets all 5 stations right, so the plain rule is back. So Dash's sim death at block 554
is the CHANNEL being wrong in its turned part: the sim has channel 9 active where the game did not (the game's Dash_12 run
jumped at x 15575, inside the 165 = 1 (channel 9) .. -1 (channel 10) stretch). Open. Also, Dash's saved route played in GD dies
at 7.6 s (spider). The first difference is at 2.07 s: the cube lands on a platform that touch rotate triggers (1346, groups 38 /
39) tilt by -5 / +7 degrees. The sim lands a tick early and 0.6 higher, then jumps a tick early (an earlier landing there was
0.067 off). Open: landing on a block turned by a rotate trigger.
**The GD replay of the main levels (2026-12-12).** Every main whose saved human route clears in the sim was played in GD with
the probe (practice mode, hands-off, one GD launch per level). 13 of 19 COMPLETE: Polargeist, Dry Out, Base After Base, Can't
Let Go, Jumper, Time Machine, Cycles, xStep, ToE, Electroman, Clubstep, Electrodynamix, Blast Processing. Each of the 6 deaths
is a spot where the sim, playing the game's own presses, matched GD up to that tick:
- Back On Track (11980, ship): a yellow pad touched on the tick the cube meets a block's corner. GD takes the pad and keeps x;
  the sim's jump snap moved it 0.448 ahead, so it left the next ledge a tick early. FIXED: no sideways snap on a pad tick
  (`GDLM_PADSNAPX=old`).
- Clutterfunk (7223, ship): a downward medium spike 103. The old box (4 x 7.6, oy -2) came from memory. FIXED: a centred 4 x 8
  (2/3 of the big spike, like outline spike 3035), and the sim dies on GD's tick (`GDLM_SPIKE103=old`).
- Hexagon Force (6176): a falling ball landing on a 1:2 slope sits 5.7 lower in GD, where GD's foot rule puts it. The rule is
  opt-in (`GDLM_BALL_FOOT=1`): the ball still leaves the slope top 2 ticks after GD, and the rule changes no death in the probe logs.
- ToE2 (9318, ship): GD kills the ship with no object named (obj -1); the sim's position is exact and it lives. Open.
- Deadlocked (2581): a yellow pad at a teleport portal's exit fired on the teleport tick in the sim, a tick later in GD.
  FIXED: no pad on the tick a 747 teleports (`GDLM_TPPAD=old`); the run then matches GD to its death (a wave into a slope,
  8 ticks apart). Probe logs: no attempt changes; committed routes: no new break.
- Fingerdash (2089): the dash ends at the S block (1829) beside the gravity portal: touching it while dashing stops the dash
  and spends the hold (GD clears m_jumpBuffered; a cube landing with the button still down does not jump). FIXED: 1829 is a
  modifier now (`GDLM_SBLOCK=old` = scenery); both Fingerdash probe logs end where the game did. The dash lab showed no
  portal ends a dash.
Checked on every probe log (`tools/probeagree.js --all`, 672 attempts from the start): 169 -> 172 end where the game did
(Clubstep, Back On Track, Clutterfunk), none lost.

**Second GD replay, after the re-solves (2026-12-12).** Back On Track, Clutterfunk, Deadlocked and Fingerdash re-solved on the
fixes above and played in GD again: Back On Track COMPLETE; the 3 deaths, each matched by the sim to that tick:
- Clutterfunk (8573): a flipped ball rolls off a ceiling ledge and a press 3 ticks later (an older run: ~15 ticks) still flips
  it in GD. The upside-down coyote (GD's bugged "is falling" test keeps the on-ground flag until the fall passes 2g) holds for
  the ball, not only the cube, with one tick of slack at the 2g edge; a ball LAUNCHED away from its surface loses it (Blast
  Processing's run: an orb took that press). FIXED (`GDLM_BALLCOYOTE=0` = ground only); all 4 Clutterfunk logs end as in GD.
  Same day, GD run 2 (v43, 15 of 15 attempts): an upside-down CUBE that walked off a ceiling edge did not jump on a press 6 ticks later (64.00 s, x 19935); the sim's upside-down coyote jumped. The coyote rule (lib/physics.js "Upside-down coyote") was fitted on other runs: OPEN which case GD keeps it in; rgbdream plans no press off an edge.
  OPEN (2026-12-18, the RGB dream v42 probe run on the PC): a flipped ball rolled off a ceiling ledge at y 315 (51.57 s, x ~16150)
  and a tap ~10 ticks later did NOTHING in GD (the sim flipped it); it rolled on up to the seal spike at (16215, 405). So the
  ball coyote is not always there: unknown what differs from Clutterfunk (speed? the ledge's height? how long it rolled?).
  Until it is measured (a lab of flipped ball walk-offs, a tap at 1 .. 16 ticks), a planned route must not lean on it:
  tools/rgbdream.js builds with `GDLM_BALLCOYOTE=0`.
- Deadlocked (3591): a wave diving head-on into a rising 45-degree FLOOR slope dies once its whole box (half 5) touches the face
  (centre 8 above it: dead; 11.9: alive). FIXED for floor slopes (`GDLM_WAVESLOPE=old`); under a ceiling V the 1.5 kill box
  stays (Blast Processing's plan grazes a V's tip in GD, GDLM 89's wave climbs into one). All 4 Deadlocked logs end as in GD.
  Not once the wave's centre is past the slope's high end (2026-12-13, `GDLM_WAVEPAST=0` = test it there too): Blast
  Processing's plan dives over a 45-degree peak (309 at 5985, 75) with its centre 4.8 past the top and 4.4 over it and clears
  in GD (tas 17: 200 -> 311.9 again); the Deadlocked death was 0.3 before the top.
- Fingerdash (1255): the thorns 458 / 459 (2.6 x 4.8 from OpenGD) are 5.2 x 9.6 in GD: the cube dies 1 tick from GD's death,
  the two older runs still end as in GD (10.4 tall kills one that lived). FIXED (`GDLM_THORN=old`). **REVERTED 2026-12-13**
  (`GDLM_THORN=big` = the 5.2 x 9.6 box): on today's rules OpenGD's 2.6 x 4.8 box fits more -- gdsolver's real-game plan for
  Fingerdash passes this same thorn (block 54, was 475 with the big box), Fingerdash's attempt dying at 17253 ends as in GD,
  Chaos #2 (4259126) clears again; only the practice playback that died at 1255 now ends at 1400. No size between (3.5-4.5
  wide, 4.8-7.5 tall) keeps both: the 1255 death needs about 4 x 8 or more, the plan needs under that. Open: a thorn lab in GD. 458 is in Hexagon Force,
  ToE2, Geometrical Dominator, Deadlocked, Dash and Fingerdash: their routes need a re-check.

**Third GD replay (2026-12-12).** Clutterfunk, Hexagon Force, Deadlocked and Fingerdash re-solved on those and played again:
all 4 die, 3 of them further on, each a new rule (the sim then ends where GD did on every log of the level):
- Clutterfunk (11065): a ball going UP into a block's underside bumps its head: set 9 under the face, vy 0, then falls (step
  11028). The cube has no bump; the ball does (`GDLM_BALLHEAD=old`). 5 / 5 Clutterfunk logs.
- Deadlocked (3803): an UPSIDE-DOWN wave diving into a floor slope dies by the same whole-box rule; the sim skipped floor
  slopes upside down (`GDLM_WAVESLOPE=old`). 5 / 5 Deadlocked logs.
- Fingerdash (10305): a gravity portal at a 747's exit acts a tick after the teleport, as a pad does (step 4711,
  `GDLM_TPPAD=old`); the SPIDER takes the pink orb at the cube's 0.72 x 0.7 (vy 5.635; the ball's 0.77 is the ball's only,
  `GDLM_SPIDERORB=old`). 4 / 4 Fingerdash logs.
- Hexagon Force (6176): the same ball-on-a-1:2-slope spot as the first replay (open, `GDLM_BALL_FOOT=1`).
- Seen, not changed: GD moves the spider (teleport, orb) on the log tick of the press, a tick before the sim (every spider
  press in the Dash and Fingerdash logs). From the next tick the two are identical, so only collisions on that one tick
  could differ; the solver keeps the sim's order.

**Fourth GD replay (2026-12-12).** Clutterfunk, Deadlocked and Fingerdash re-solved and played again: all 3 die further on
(Clutterfunk at 89%), each a rule:
- Clutterfunk (20260): the upside-down coyote ends once the cube is carried AWAY from its ceiling (an orb / pad / launch),
  as the ball's does: the flag stays only for a walk off a ledge (`GDLM_COYOTE_AWAY=old`). 6 / 6 Clutterfunk logs.
- Fingerdash (12356, 12617): the robot's hover starts on the jump's own tick (no gravity: vy 5.590 = half the jump); and GD's
  ring table by mode from ringJump (12716: a robot's red orb 1.28 x yStart = 14.310): yellow 0.9 robot; red 1.28 robot,
  1.34 ball, 1.0 spider, 1.02 UFO (mini 1.36), 1.4 mini ship; a ring ends the robot's hover (`GDLM_ROBOT_LJ=old`,
  `GDLM_RINGTABLE=old`). The run now follows GD to its death.
- Deadlocked (4254): the wave's head-on slope test came after the foot rule, whose point runs past a slope's high end, so a
  wave diving at a peak's top never met it; it comes first now. 6 / 6 Deadlocked logs, and Blast Processing's second log
  (2 / 2). GDLM 105's planned route clipped a block with the robot's higher hover: repaired (tools/routefix.js).

**Fifth GD replay (2026-12-12).** Clutterfunk COMPLETE in GD. Two more rules from the other three:
- Fingerdash (12700): a press in the air no longer re-arms the robot's hover; only a jump does (`GDLM_ROBOT_LJ=old`). 6 / 6 logs.
- Deadlocked (5233-5253): the ball rides a floor slope by GD's foot rule, is held at the top a tick and launched as the cube
  is, at 0.625 of it (vy 5.755 at 2x off 45 degrees; `GDLM_BALL_FOOT=0` = the old corner rule, `GDLM_BALL_LAUNCH`). 7 / 7 logs.
- Open: Theory of Everything 2 (8834) -- a held ship rising past a rising slope's corner dies in GD (destroyPlayer with no
  object, the slope branch of collidedWithSlopeInternal). With the cube's foot rule for the ship the sim follows GD to that tick
  but lives; the sim rides the slope instead (it leaves GD at 8826). Not changed yet.

**Sixth GD replay (2026-12-12).** Deadlocked and Fingerdash re-solved and played again: both die far further on. Rules:
- The wave meets a portal turned off the grid with its square TURNED along its flight (45 degrees; half 4.75, mini 2.85 and
  63.4 degrees UNMEASURED): Deadlocked's 2x portal at 41 degrees and Fingerdash's 1x portals at 44 and 30 degrees and a mini
  portal at 38 were each taken a tick early or late by the upright square; a turned half of 4.65-4.85 fits all four (upright:
  none; `GDLM_WAVEPORTAL=old`). (Since 2026-12-25 half 5, mini 3: the wave does not turn at once, table below.) Half 4.88 since 2026-12-24: the ship portal beside that 2x portal needs 4.87, and then
  Deadlocked's mini portal at 4283, which fitted neither, is met by the ship's box. Deadlocked 8 / 8 logs.
- A size portal taken this tick does not grow the box the tick's other portals meet (Fingerdash 18531: a 1x portal beside a
  normal-size portal, taken a tick after the sim; `GDLM_PORTALSIZE=old`).
- GD teleports a spider the moment the button goes down, a tick before the sim on the same press tick (18 teleports in one
  Fingerdash run; at 16620 the sim's later teleport meets a wall). Not in the sim: tools/probe.js play sends each press that
  teleports a grounded spider a tick later (`GDLM_SPIDERPLAY=0` = as planned).
- Open: Fingerdash 19634, an upside-down cube jumping past a flipped slope's side is moved 6.1 down in one tick in GD.

**Seventh GD replay (2026-12-13).** Deadlocked and Fingerdash re-solved on the sixth's rules: Deadlocked died 3595 (earlier than
the sixth's 6832: a new route), Fingerdash 17253 (sixth: 19735). Rules:
- The wave's head-on test with a slope reads the slope's own steepness (rise and direction), not two samples a unit apart:
  within a unit of a 45-degree peak's high end the second sample was clamped to the end, the slope read as 0.3 and the
  wave glided over the peak where GD kills it (Deadlocked 3595, 0.3 before the top; `GDLM_WAVESURF=old`). The log is now
  exact to GD's death tick.
- The mini wave meets a turned portal with a square of half 3 at 63.4 degrees: Deadlocked's cube + normal-size portal at
  53 degrees, taken at log tick 848, fits half 2.95-5.35 turned (earlier half 2.85 missed it by a tick).
- Sending spider-teleport presses a tick later (sixth replay) killed Fingerdash at 17253: the route's last teleport there
  needs GD's early one. Playback sends every press as planned again (`GDLM_SPIDERPLAY=1` = the shift). Open: the sim should
  teleport the spider on the tick GD does (a look-ahead at the next tick's press), so routes are planned with GD's timing.
  Seen again 2026-12-25: 152430888, tick 10304: GD's spider is already gone when the wall 0.1 ahead is asked, the sim's dies there. Every
  spider press in the ladder plays checked (28794068, 37187779, 151575889, 152430888) is that one tick apart, and nothing else differs. A fix goes in
  `run()` AND its copy in lib/runcache.js.

## A cube's head in a ceiling slope (the full Hellgate in GD, 2026-12-23)

Probe run of GDLM 121 hellgate full (commit 8ae56648): a yellow pad throws an upright cube (vy 11.3, 2x speed) at a 45-degree ceiling
slope. Sim and GD agree to two decimals up to the last tick. The centre is 23.9 under the slope's line on GD tick 6412 and 19.7 on 6413,
where GD kills it. The limit is GD's own slope distance, h / cos(angle) = 21.2, the same one the upside-down cube rides at. The sim
only knew the 9 x 9 inner box there and then pushed the cube down (`SLOPEPUSH`, measured on a FALLING ball). Now `CEILHEAD`: cube and
robot, normal gravity, moving up, the foot point inside the slope, no H block. Open: the robot, the ball and spider rising, the
mirrored case (an upside-down cube falling head first onto a floor slope), a slow graze. No committed level's saved or planned
route changes (124 levels, old rule against new). Test `node tests/ceil_head.js`; numbers knowledge/labs/gdlm121_full_run3.txt.

The spider too (same level, probe attempt 1798033190590, commit 816d8331, 2026-12-23): a pink pad under a robot-to-spider portal throws it
at a 45-degree ceiling slope; game and sim agree within 0.04 units until GD kills it on tick 9672, 17.6 under the line, alive at 20.2 the
tick before. Its own half 13.5 gives 19.1. 22 levels with a spider and slopes: no saved or planned route changes. Still open: the robot,
the ball rising, the mirrored case. knowledge/labs/gdlm121_full_run6.txt.

### A wave sliding from a floor onto a slope going down (2026-12-23, the full Hellgate's second GD play)

GD's wave rode the 45-degree slope at 7.07 over its line (its own half 5 / cos 45, not the cube's 5 + 15 tan 22.5 = 11.2 of "Slopes"
above), left the floor the tick its middle was past the edge although its box still stood on the floor's block, and died on the first
tick its box was clear of the last D block (1755). lib/physics.js `WAVERIDE` does the same (`GDLM_WAVERIDE=0` = old): y to 0.01 and the
same death tick. Only the right-way-up wave on a floor slope is measured; upside down and rising slopes keep the old rule. Every
committed level with a wave (64) keeps its routes. Test `node tests/wave_ride.js`; numbers knowledge/labs/gdlm121_full_run4.txt.

## A slope's tip (the full Hellgate's third GD play, 2026-12-23)

GD's ship died on tick 23093 (96.2 s); the sim cleared. Four differences, read off the log's rows and now in `lib/physics.js`, each with its
switch for the old rule; with all four every sampled row up to the death is within 0.001 and the old route dies on GD's own tick:
- **A 45-degree slope met only past its end, on the point** (a floor peak from above, tick 14173; a ceiling point from below, tick 22995): the
  ship is held level with the point for one tick and thrown off it the next at 2.222 (0.4 of the launch, its floor). Under 1 unit deep it does
  not count yet, and where a flat block carries on level there is no point (`carriesOn`). The sim slid on, 34 units off a second later.
  `GDLM_SHIPTIP=0`.
- **A ship let go under a falling ceiling slope** carries vy -2, then gravity's share each tick, and stays on the line to the low end (ticks
  22249-22263). `GDLM_SHIPCEIL=0`.
- **An upside-down ball or ship rides a ceiling slope 15 / cos(angle) under its line**, as the cube does (ticks 22243-22248). `GDLM_UDRIDE=0`.
- **A full-size ball's head stops 15 under a block** (ticks 14474, 15738), the mini's 9. `GDLM_BALLHEAD=9` = 9 for both.

**The fourth play (2026-12-23, dead on tick 29511, 122.96 s) gave two more** (`knowledge/labs/gdlm121_full_run9.txt`):
- **A full-size ship lands on and rides a floor slope on the cube's foot rule**: centre 15 / cos(angle) over the line (21.21 at 45 degrees),
  held a tick at the top, then thrown by the ticks it rode (2.798 after 9). The sim had used the ship's corner. `GDLM_SHIPFOOT=0` = old.
- **A D tile does not save a wave that flies into a block's FRONT**: it dies there within 3 units of the face. Only a top or underside it
  crossed this tick (within its own step + 1 unit) sets it down. `GDLM_WAVE_DSIDE=old`.
  routecheck over 222 levels: the D rule breaks no route; the ship rule breaks four that no GD run ever checked (`gdlm_111_tower_5` at 48.6%,
  `gdlm_80_hellgate_chase` and its `_chase` at 43%, planned `gdlm_113_rainbow_road` earlier than before): likely wrong in GD too, re-solve
  before any of them is shown again.

**The fifth play cleared (2026-12-23, `knowledge/labs/gdlm121_full_run10.txt`)** and showed one more: **an upside-down spider holds on to a ceiling
slope that climbs away from it** (ticks 31181-31245): vy 0, 13.5 / cos 45 under the line, tile after tile, level again at the flat end. The sim had
let go and fallen after it. `GDLM_CEILSTICK=0` = old; `node tests/spider_slope.js`; the upside-down cube by the same rule is unmeasured. routecheck
over the 48 levels with a spider: no route changes.

`node tests/fly_tip.js`; numbers in `knowledge/labs/gdlm121_full_run8.txt`. routecheck over 226 files: two old paused levels lose their
route (`gdlm_44_hellgate_full`, `gdlm_103_hellgate_full`, not repaired), no release level does.
Lesson for flights: a ship whose route leans on a point of a wall has a window of a tick or two in GD; plan past points with room.

## A spider on a ceiling slope (GDLM 120 v9 in GD, 2026-12-21)

A spider that teleports up onto an upside-down 45-degree slope with its centre still on the slope sits level (vy 0, grounded)
while its foot point, centre + h tan(angle/2) with h 13.5, is on the slope, is held one tick at the low end, then leaves at
vy -2.962: `UD_LAUNCH`, the same number an upside-down cube leaves with. The sim had tested the bare centre and launched it at the
slope's own speed (-5.770), 3 ticks early, and so passed a saw GD dies on. Landing past the low end is the CEILSEAM rule (level
on the block). Switch `GDLM_SPSLOPE=0` = old; test `node tests/spider_slope.js`; log knowledge/labs/gdlm120_v9_death.txt. Only 45
degrees at 1x, normal size, was seen in GD; other slopes use the cube's formula unchecked. Mini spiders keep the old rule.
Open: a spider on a ceiling meeting a gravity portal shows vy +0.065 for a tick in GD (v8 log, tick 39378), the sim ~0.

## The launch off a slope (GDLM 120 v10 in GD, 2026-12-21)
From one 195 s GD run whose every difference from the sim was traced (knowledge/labs/gdlm120_v10_splits.txt, cut from probe log
1797890292494). `node tests/slope_launch.js` replays its presses: 192 logged frames, all within 0.02 units (before: up to 31).
- **Speed off the top = the slope's y speed x 0.9 x min(1.12 / angle, 1.54) x clamp(ticks ridden / 24, 0.4, 1)**; ship, UFO and
  ball take 0.75 of it. The cube: 7.405 after a whole 45-degree slope at 1x, 4.937 when it landed on the slope 16 ticks before
  the top. The ride counts over slopes in a row and through a mode portal (tick 29490: cube 7 + ball 9 ticks, ball leaves at
  3.703). It explains every share measured one by one before: mini cube 0.417 (10 ticks), upside-down cube and spider 0.4 (the
  floor), ball at 2x 0.625 (20 ticks x 0.75), mini UFO 0.75, ship off a ceiling slope 3.729, and GDLM 93's robot 7.673 at 2x
  (20 ticks). `GDLM_SLOPETIME=0` = the old fixed shares. Unchecked: slopes other than 45 degrees and 2:1; the swing.
- **The launch tick keeps its gravity step** (y 0.049 under a block level with the top): 8 of 8 launches (same switch).
- **Spider and robot meet a floor slope at the cube's foot point**, not the corner: a spider falling past a slope's top lands on
  the block after it (tick 37509; the sim caught it and threw it 28 units up). `GDLM_SPIDERFOOT=0` = the corner rule.
- **The robot's full hover: 67 ticks from a fresh press on the ground** (the jump tick counted; picks 3-3-3-3-3 run, 14305-14371),
  **68 when the button was held through the landing** (v10, 14261-14328). `GDLM_ROBOT68=0` = 67 for both.
- **Portals before the floor, for the spider too**: a ball rolling into a spider portal (32381: the smaller spider no longer
  reaches the floor) and a grounded spider in a gravity portal (35293; v8's open +0.065 at 39378) keep that tick's gravity step.
  `GDLM_SHRINKFALL=0`, `GDLM_FLIPSPIDER=0`.
- Not a difference: GD's log shows a pressed spider's teleport one row early (17161), at the same x.
- `tools/routecheck.js` old vs new, 57 routes: two change, both by SPIDERFOOT. `levels/lab/gdlm_orb_clicks_lab` repaired;
  `levels/gdlm_102_tower_regen` (a paused rebuild) dies at 75% and routefix could not repair it. Main levels not replayed (their
  files are only on the PC): `node tools/mains.js status` there.

## A ball tap held through its landing (2026-12-21)
A ball that taps because the button was already down when it landed starts at 3.354 with no gravity on that tick, the cube's
landing-jump rule. GDLM 120 picks 2-2-2-2-2, both GD runs: taps at ticks 31404 and 31602 were the only two held ones in the three
towers played, and the only ones off (up to 1.4 units); the 77 fresh taps have gravity on their tick. `GDLM_BALLHELD=old`.

## A ball tapped on a slope (2026-12-21)
A ball tapped on a rising slope takes a quarter of the slope's launch on top of its jump, and does not get the launch itself after:
0.3 x (11.420 + 0.25 x 3.729) = 3.7057, GD 3.7056 (Hexagon Force, log 1797080856014 tick 4369, a full 2:1 ride at 2x; one sample).
The sim had flipped it and then launched it the wrong way (-3.729), so Hexagon Force's saved route died at 20.2%.
The quarter is of the FULL launch however short the ride (2026-12-27, the same level played again: tapped 1 tick after it met the slope
3.706, tick 4327; after 14 ticks 3.835 with a tick of gravity, tick 4713); the sim had let it grow with the ride. `GDLM_BALLTAPFULL=0`.
`GDLM_BALLSLOPETAP=old`; `node tests/slope_launch.js`. The cube's measured +0.741 / +0.400 are the same quarter at the launch's 0.4
floor; a cube jump after a LONG ride should then get up to +1.85, no GD log has one (open; a lab would be a cube jumping after 3 slopes).

## A spider teleport past a column (2026-12-21)
GD judges the landing of a spider's teleport from where the teleport puts the player. The sim judged it from the floor the spider
left, so every block between the two heights that the player's box still overlapped counted as a landing, down to the lowest.
Seen on the GDLM 120 run with picks 2-2-2-2-2: at tick 33369 the spider's centre had just left a column (box overlap 7.6); GD took
it past the column to the band's roof and into a spike, the sim stopped it under the column's lowest block. With `landY0`
(lib/physics.js; `GDLM_SPIDERFROM=old` = the old floor) the sim dies on the same spike on the same step. Which blocks the
teleport itself finds (centre to 14.5 ahead) was right already. `node tests/spider_from.js`. A spider orb's teleport takes the
same rule, unchecked in GD.

## Night Slalom in GD: the swing's tick, a button held into a ball gate (2026-12-22)
Five probe runs of GDLM 121 (route, all presses 40 ms early, all late, two held-button runs), `node tests/ski_gates.js`:
- **A swing flips on the press's own tick.** The sim flipped one tick later, which grew to 18.6 units by the end of the swing section.
  With it, 607 rows of the log agree to 0.13 units. `GDLM_SWINGLATE=1` = the old rule.
- **A button held from the cube through a ball gate flips the ball on its first landing** (held 2.8-3.6 s: lands on tick 779, leaves on 780
  at 3.186). The sim waited for a fresh press and rolled on. With it, 269 rows agree exactly and the sim dies on GD's tick (917). One flip
  per hold. `GDLM_BALLHOLD=0` = the old rule. So every gate into a ball must be safe for a player who still holds.
- `tools/routecheck.js` on 209 level files, both rules off and on: no route changes its outcome.
- **A band read while GD's ground slides in**: under a static camera (1914) GD reads a flying band off its ground sprites. At ball (band
  240) to wave (band 300) they started crossed in mid view and threw the player up 77 units in 21 ticks, so everything drawn on the
  planned path came apart from him. Not in the sim. Cure in the level: Free Mode (key 111) on every ball / wave / ship / swing portal
  under a static camera (tools/nightski.js `FREE`). Confirmed in round 2: no jump at the gate any more (at most 1 unit a tick).
- **A second Free Mode portal of the same mode leaves no band either** (round 2, 8 runs: the wave flew over y 480 and died on the bank
  at 18.57 s; the sim had put the normal 300 band back when he touched the next copy of the gate, so its plan was wrong). Now a
  same-mode portal follows its own key 111: free = no floor, no roof; without it the normal band. All 8 runs then end within 2 ticks of
  the sim, 289 rows of the route to 1.05 units. `GDLM_FREESAME=0` = the old rule; the committed levels with Free Mode play the same.
- **A portal hidden by opacity 0 still draws its effects**: a ring as he touches it and the yellow disc over his head. Keys 116 (No
  Effects) and 507 on the portal take them off in our writer; confirmed in round 3 (stills: no ring, no disc).

## One-tick triggers behind a spawn delay (2026-12-23, confirmed in GD)

An end (3600), teleport (3022), options (2899) or gravity (2066) trigger acts in one tick. Spawned by a 1268 with a delay (key 63) it acted the moment the
spawn was read: the skydive lab's end, 20 s away, cleared the level on tick 12. It now waits in `s.pend` for its tick, as a repeated trigger already did
(lib/physics.js fireTriggers; `GDLM_ONCEWAIT=0` = the old rule). No other committed level spawns one of the four with a delay, so no saved route changes.
Test `node tests/concepts.js`. Confirmed the same day: the skydive, rewind and waterline labs end in GD where the delayed end trigger is planned.

## Follow player y remembers 1.99 s (2026-12-23, measured in GD)

The first echo room lab died in GD on tick 2270, three runs of three; the sim had it clear. Its second echo asked for his height of 2.4 s ago (1814 key 91).
All 12 follow groups of that run, delays 0.8 to 2.525 s, fit one rule at 0.9 units rms: GD counts the delay in whole 0.01 s, rounded down, and never looks
further back than 1.99 s. A longer delay is played as 1.99 s, so the picture comes early and its hitbox with it. With the rule the sim dies there too
(tick 2272). lib/physics.js `pfollow`, `GDLM_PFCAP=0` = the old rule; lib/vfx.js the same. Only the echo room uses 1814 with a delay.
Also from these runs: turned gameplay (2900 back and straight down), portals lying in the turned frame, a flat sheet of gravity gates at 2x and orbs
switched on for the way back all play in GD as in the sim, rewind and waterline on every tick. Runs: knowledge/labs/gdlm_concepts_runs.md.

## What the main levels played in GD showed (2026-12-24, measured)

All 22 main levels were played in GD by the probe mod on their saved human routes, start to end where the route held, and laid
beside the sim tick by tick with **`node tools/gdruns.js [n] [--at a-b] [--jump]`** (~6 s for all; the runs in knowledge/mains/gdruns/). Before: 16, 18, 19, 20 and 22
died in GD where the sim cleared. Now the sim dies where GD does, within two ticks, on every one, and the rest clear in both (`node tests/gdruns.js` keeps it so). Each rule has its switch (the old
behaviour) in lib/physics.js:

| rule | seen in | switch |
|---|---|---|
| an upside-down player flying into a floor slope dies within 15 / cos(angle) of its line, head first (mirror of the ceiling rule); only one who came to the line, not one who stood on the slope and flipped off it (a ball's tap) | ToE 2, tick 9353 | `GDLM_FLIPHEAD=0` |
| an upside-down wave meets a floor slope by the upright wave's rules, instead of passing through (NOT yet seen in GD: by symmetry) | the sim's own Geometrical Dominator route | `GDLM_FLIPWAVE=0` |
| a block hidden behind a ceiling slope's own face does not catch an upside-down ball, cube, spider or robot sliding down it | Blast Processing, tick 18565; the robot: 25886024 13395 | `GDLM_BEHINDSLOPE=0` |
| a solid a trigger turns keeps an upright box | Dash's swinging platform | `GDLM_TURNEDSOLID=old` |
| the jump snap compares with where the last block is NOW, not where it was at the landing | Dash 484 | `GDLM_SNAPNOW=0` |
| a player standing on a block a trigger moves goes with it, down too | Geometrical Dominator 5832 | `GDLM_CARRY=0` |
| a landed cube eases into square, 0.13125 x the speed's factor (0.7 / 0.9 / 1.1 / 1.3 / 1.6) of the rest a tick, and its box turns with it for turned portals (0.12 at every speed until 2026-12-25; 3,380 ticks of the ladder plays set it, 4x by the rule) | Dash 773 | `GDLM_LANDEASE=0`, `=0.12` the older share |
| a cube in the air meets a turned portal with its turned box | Deadlocked's 747 at -46 degrees | `GDLM_PORTALSPIN=0` |
| the wave's turned square against a turned portal is 4.92, not 4.75 (4.88 at first; Fingerdash and Dash set it) | Deadlocked 4282 | `GDLM_WAVEPK` |
| portals, pads and orbs are walked by 100-unit section, then object order (a pad then a gravity portal: -16 halved to -8) | Deadlocked 7273 | `GDLM_RESTORDER=0` |
| the round force block (3645) pushes inside a circle, weaker off its middle; FITTED on one pass | Dash 2133-2152 | `GDLM_FORCECIRCLE=0` |
| a jump off a rising slope takes a quarter of the slope's launch on top at EVERY speed (2x: 12.341) | Hexagon Force 6345 | `GDLM_SLOPEJUMPRIDE=0` |
| no slope launch on the tick after a jump off the slope's top | Hexagon Force 6384 (round two) | `GDLM_JUMPEDGE=0` |
| a MINI upside-down rider hangs under a ceiling slope by its own half size (9), as the big one does by 15 | ToE 2 3006 | `GDLM_MINICEIL=0` |
| a UFO is caught by a slope with its feet more than 10 under the slope's foot (a cube is not) | Geometrical Dominator 14916 | `GDLM_UFOFOOT=0` |
| on GD's own ground a pad or gravity portal starts from the ground's height; on a block the tick's gravity step (0.049) is kept | all 32 yellow pads and 24 gravity changes taken standing | `GDLM_FLOORSTEP=0` |
| the ball by the cube's pad rules, and blue pads too: taken before the landing, the gravity step kept | Cycles 9129, xStep 6853, Clubstep 7055 | `GDLM_BALLPAD=0` |
| an orb is touched when the boxes only share an edge | Base After Base 5568 | `GDLM_ORBEDGE=0` |
| in a dual with "Fix Gravity Bug" off, both players count as falling only past 2g downwards | Hexagon Force 8483 | `GDLM_DUALFALL=0` |
| landing on a "no auto jump" block (1813) drops the held button; not with a flip on head hit (2866) armed beside it | Fingerdash 7412, Dash 3192 | `GDLM_NAJLAND=0` |
| ... a press nothing has used yet does jump off such a block, and off the next one too while it stays down. ONE sighting of the second | Galaxy #4 83315343, 9823 and, upside down, 9852 | `GDLM_NAJKEEP=0` = only the first |
| In dual each player has his own x: a jump snap moves only the one that lands, GD never brings the two together; both move before either meets a speed portal; triggers go by player 1's x | Power #1 91791295, 7171 on (109 apart), 9787477, 13018 / 13021, Monday 151297066, 8321, Bloodlust 42584142, 19201 | `GDLM_DUALOWNX=0` |
| Player 2 starts with every teleport portal unused, as every gravity portal | Power #1 91791295, 7128 | `GDLM_P2FRESHTP=0` |
| Points, counters and sequences belong to the level: what player 2 picks up counts | Project Muse 31912642, 877, two plays | `GDLM_DUALITEMS=0` |
| A wave takes an orb turned off the grid only where it meets its turned box | GRIEF 149992717, 21246 | `GDLM_WAVEORBOBB=0` |
| A UFO's flap off a moving block does not take the block's move | Demon #4 27728679, 6170 | `GDLM_FLAPCARRY=0` |
| A cube that comes from below against a slope's flat underside dies, it is not pushed up onto the slope | Discord #1 89521875, 20157 | `GDLM_PUSHUNDER=0` |
| A roof that sinks faster than a cube falls (H block) stays on his head, his speed past 1 kept | Mystery #4 56026863, 7459-7473; Portal #3 93878047 | `GDLM_HEADPRESSON=0` |
| In a gap just his own height the floor's block, not the roof's, is what the next jump snap goes by | Mystery #4 56026863, 7957 -> 8049 | `GDLM_GAPSNAP=0` |
| A stop trigger on a spawn trigger's group also ends the wait it is in: a spawn loop goes no further round (GUESS from the level's design: no way through its end otherwise) | Project Muse 31912642, 16209 | `GDLM_STOPWAIT=0` |
| An upright spider goes 3000 up at most, also with a block further up | CHAOTIC 151677971, 23712; BIZARRO 152602754, 8029 | `GDLM_SPIDERFAR3=0` |
| A player who only reaches the corner where a ramp starts on a ceiling slope's flat top is on the ramp's line | Power #5 76421638, 16099 | `GDLM_RISEJOINT=0` |
| A player who falls past the end that a ceiling slope's flat top shares with a falling floor slope standing on it, his back edge still over both, is on the floor slope's line drawn on to him, not on the flat top | Plasma Pulse Finale 38655495, 11782 (a mini cube: 291.000, ours 294). One sighting | `GDLM_FALLJOINT=0` |
| A saw that is scaled and flipped both ways is an ordinary circle in a level with "Fix Radius Collision" on | Imagine a place 143563955, 16465 (a 3611 at 2.577: dead). One sighting | `GDLM_RNEGFIX=0` |
| A falling mini ball that meets the point where a falling ceiling slope and a rising floor slope start, its middle under the point, goes down along the ceiling slope's line drawn on before it, at its own speed | Yatagarasu 28220417, player 2, 38399. One sighting | `GDLM_BALLTIPFORE=0` |
| Player 2, made while player 1 rides a slope, counts his own ticks on it: where it ends he has the least throw (0.4) | Yatagarasu 28220417, 38377 (balls: -11.836 and -4.734). One sighting | `GDLM_P2SLOPETIME=0` |
| A time warp slows what gravity does, not the 0.8 a swing keeps when it turns round | Strange #3 99230232, 14593 | `GDLM_WARPSWING=0` |
| Carried along a slope's line onto the next slope of the same line he is on it, not over it (a rounding's worth made him land and jump again) | Bloodlust 42584142, 33479 | `GDLM_ONLINE=0` |
| A mini cube carried down a ceiling slope after a jump and turned upright by a blue orb goes on down it and is thrown off with the speed of its whole ride | Bloodlust 42584142, 33494: 22 ticks, -14.466 | `GDLM_MINIDOWN=0` |
| A camera mode trigger that turns free flight off gives a flyer no band back | Strange #3 99230232, 16852 | `GDLM_FREESTAY=0` |
| A ship that climbs a floor slope and comes within 10 under the flat top of the ceiling slope beside it is set on that top and thrown off its slope there; the next slope only carries it along, it keeps its own speed | Bloodlust 42584142, 30409-30419: 12 ticks, 5.918 | `GDLM_SHIPFLAT=0` |
| A cube that would reach its falling limit (15) in the tick of a ship portal comes in at the ship's cap, held or not, as one already at it | Bloodlust 42584142, 37078: 14.86 | `GDLM_CAPNEAR=0` |
| A spider that runs into a wall on the very tick of its press dies there, met by its own inner box (8.1 wide) | Mystery #4 56026863, 9096; the block spared in 152430888 was not touched by that box | `GDLM_WALLFIRST=0` |
| In a dual each spider by himself: one that walks off his block on the tick of the press falls | Force #3 110772842, 11837 | `GDLM_SPEDGE2=0` |
| The turn that a newer rotate trigger on the same group and centre ends has made its last step the tick BEFORE the newer one starts | Fantasy #4 89465157, 5656: a tile 0.131 lower (0.252 degrees = one tick); 91446593, 1644-1686: exact to 0.001 over 100 ticks | `GDLM_ROTCUT=0` |
| A slope a rotate trigger turns keeps the steepness it was built with, as a block keeps its upright box; only its place goes along | 93878047 run17m, 17688-17742 and 17860-17929: two 2:1 slopes turned up to 6 degrees | `GDLM_TURNEDSLOPE=0` |
| An upside-down cube that flies up past the low end of a falling ceiling slope is not held until it is a unit into it (nor by a thin line inside that end), and is then thrown with that tick's gravity step | Bloodlust 42584142, 37867-37869: 0.70 in it flies on, 1.6 in it is held; exact from there to the death at 37913 | `GDLM_PASTTIP=0` |
| A big wave that comes down onto a 45-degree peak just past it, less than 5.2 over the falling line, dies on the rising side it came over | Mystery #4 56026863, 13970: 0.04 past, 3.49 over the line; no wave in the plays of 241 levels is that low there and alive | `GDLM_WAVECREST=0` |
| ... and less than 7 over it, not 5.2 | Magic #4 39853981, 13546: 3.1 past the peak, 6.67 over the line (one play). In 316 plays with a big wave the lowest that flew on was 7.58 over; the lower ones that lived (3.2 to 7.2) all held a D tile, which the rule spares | `GDLM_CRESTLINE=0` |
| An area trigger's turn (3007) swings a linked object (key 108) around its area parent (279), the whole piece as one | Astro 139882519, watched, 4965-5220: a row of spikes about its parent at (7860, 960), 11.15 degrees, within 0.1 of GD; both its plays end on GD's tick. A turn only: whether an area scale (3008) does the same is unmeasured | `GDLM_AREASWING=0` |
| A linked piece (key 108) goes by its area parent's (279) groups: it swings with an area turn also when only the parent is in the group the trigger names. ONE level | Force #3 110772842, 17359: a spike of such a piece kills him 97 left of and 45 over where it was built; with the next row the simulation has it within 2 units and dies one step from GD's | `GDLM_AREAPIECE=0` |
| The screen's edges and corners an area trigger goes by (538 = -4 to -11) move with the zoom: the left edge is 209.5 / zoom behind the player | Force #3, GD's own camera logged: 232.8 behind at 0.9, 261.9 at 0.8. The left edge is measured; the right edge and the heights follow the same sum, unmeasured | `GDLM_EDGEZOOM=0` |
| An object counts only while the player's MIDDLE is within one 100-unit section of its own, also one that starts just inside the line (it was limited only when it reached 20 past it) | Astro 139882519, 10800: a strip from x 14804.7 with its centre at 14955 kills the ball on its first tick past 14800, not 10 ticks earlier. ONE play | `GDLM_SECNEAR=0` |
| A ship or wave more than 300 over its flying band for a second tick dies, by no object | GRIEF 149992717 (wave, 685 over after a teleport, 28345), Artificial Ascent 27122654 (ship, 789 over, two plays, 12198). The 300 is a GUESS between those and what lived (a spider 112 over for 13 ticks; balls 150 and 202 over were back a tick later); other modes and under the band are unmeasured | `GDLM_FAROUT=0` |
| A full-size flyer coming down on a block right where a 1:2 slope of thorns goes down from its corner, his middle already past the corner, dies | Sakupen Egg 58002670, 6254: an upside-down ship, 0.09 of its box over the block. And the mirror on its next route, 6700: up against a block's underside where a ceiling of thorns climbs away. Two deaths, one level; ships have lived as near to such a slope in the open (20.9 over the line, GRIEF 20670) | `GDLM_THORNEDGE=0` |
| In a two-player level (header kA10) player 2 starts turned against player 1 like in any dual; sky highway's starts alike because its options trigger (key 160) has unlinked them | GRIEF 149992717, 22344; Project Muse 31912642, tick 1; sky highway 150404577, 529 | `GDLM_TWOSTART=0` |
| ... and a button already down when the dual starts counts for player 2 only from its next press | GRIEF 149992717, 22344-22428: every tick of both players. One play | `GDLM_BTNLATE=0` |
| A mini spider hanging upside down goes along a ceiling slope as a full-size one does (`GDLM_SPSLOPE`): half / cos(angle) under its line | Force #3 110772842, 12905-12930 and 13010-13034: every tick; one play, two slopes, both falling 1:2 | `GDLM_MINISPIDER=0` |
| a rising ship passes beside a block a trigger moved that has come to rest, as beside one that never moved; only a block still in motion lifts it | Sakupen Egg 58002670, 8374: 4.1 under the top, flies on. One sighting; for UFO and swing untested. Counted over 725 recorded plays (2026-12-30, `tools/ladderlab/restlift.js`): a rising ship met a moved block at rest on 16 ticks and GD lifted it on none, but all 16 are this one spot in four plays of Sakupen Egg (4 more ticks left out: the simulation is not with GD there). So still ONE sighting: nothing speaks against it, no other level tests it | `GDLM_RISEREST=0` = lifted |
| ... nor is a UFO lifted by a moved block at rest; a swing untested | Firework 75206202 (run18bm), 16176: 0.8 under the top, rising at 6.27. ONE sighting | `GDLM_RISERESTUFO=0` |
| a robot (and a cube) held level with the top of the slope it climbs meets an upright portal where it stands, not where its climbing speed would have carried it | Sakupen Egg, 12990: a 0.5x portal 3 over a robot's head taken 4 ticks later. One sighting | `GDLM_STILLTOP=0`; `GDLM_ROBOTSTILL=0` = the cube only |
| a flipped UFO pushed up a climbing floor slope and turned upright by a gravity portal rides on: half its speed kept, held at the top, then the slope's throw for the whole ride | Force #3 110772842, 16845: 2.021, then 10.267. One sighting | `GDLM_TURNRIDE=0` = stopped, no throw |
| a UFO a slope pushes meets a turned portal where its own flight had taken it, before the push, as it does an upright one (`GDLM_PORTALMOVED`) | Force #3, 16818: a 4x portal turned -45 taken a tick later; the play before (16819) fits both ways. Its next play (run17dx, 16819) agrees: by where the slope had put it, it would be a tick early with GD's own tilt. Two sightings, one portal | `GDLM_UFOMOVED=0` |
| a robot an H block (1859) keeps alive is pushed down by a ceiling slope with speed 0, its hover over; level with the low end it is held a tick, then thrown down with the slope's launch (one more tick without gravity), as the cube (`GDLM_CUBEDROP`) | Clubslide 104679338, 12864-12867: -4.203, exact to its death at 12946. One sighting; without an H block it goes down at 2 as before | `GDLM_ROBOTDROP=0` |
| an upside-down UFO slides on past a thin line hidden in the low end of its ceiling slope | Force #3 110772842, 16755-16761. One sighting | `GDLM_UFOBEHIND=0` |
| an upside-down flyer is held level with a ceiling slope's low end for its tick, and thrown, also when the slope goes up from it by its own step | Force #3, 16761-16762: -4.129; not at a slope at rest (151247337, 1951: a swing is let go). One sighting (UFO); ship, ball, swing by the same rule, unmeasured | `GDLM_ENDRISE=0` |
| an upside-down UFO a spider pad sends to a ceiling slope lies on the slope's line on that very tick, its ride counted from there | Force #3, 16740. One sighting; other modes unmeasured, a tick later as before | `GDLM_PADCEIL=0` |
| a UFO still rising is set level with the high end of a MOVING falling slope once its middle is over the slope and its feet are just under that level; the flat block before the slope no longer holds it | Force #3, 17036-17037: 1.2 under. One sighting; the depth allowed (1.9) is a guess from `GDLM_RISESNAP` | `GDLM_UFOONTO=0` |
| a UFO goes on down a falling floor slope's line past its low end until its middle is level with it, is held a tick and thrown at 0.9 of the slope's speed, as the cube (`GDLM_DNEXT`), also down a slope that moves | Force #3, 17061-17076: 36 past the end, -4.8, exact to its death at 17222. One sighting | `GDLM_DNUFO=0` |
| two-player level: as a dual ends with player 1 taking player 2's place, he takes player 2's button with it: up, though his own is still down, till his next press | GRIEF 149992717, 28340-28342. One sighting; the other way round unmeasured | `GDLM_BTNSOLO=0` |
| a UFO that has just grown into a falling ceiling slope is set under its line at once, its speed kept, however fast it falls | Sakupen Egg, 8871: 6.7 down. One sighting | `GDLM_GROWNUNDER=0` |
| a full-size player is killed by a 2:1 thorn slope from further than a mini one: under 38 from the face (mini 24.25) | Sakupen Egg, 9766: dead at 37.36, alive at 38.67; a ship alive at 39.0 (GRIEF 18053). One death | `GDLM_SPIKYFULL=0` |
| A cube that a portal makes out of an upside-down ship on a falling ceiling slope is held on it although it brings speed along, and thrown off its end like any rider; a blue pad on the slope starts the riding time again, a blue orb or a gravity portal does not | 152895958, 11405-11406: 0, then -8.806 = 19 ticks; Bloodlust 42584142, 30202: 11.836 with the 19 ticks before the orb; 23262780, 8994: -6.352 through a gravity portal | `GDLM_RODEDOWN=0` |
| The place on a block that the jump snap remembers is measured, on a block a rotate trigger turns, from where it was last drawn (a frame every 4 ticks); blocks that are only moved do not lag | Fantasy #4 89465157, stepped on at 5656, snapped at 5730: -0.9932 = the tile's place at 5651, not 5655; 9 snaps off moved blocks in 5 levels without lag. ONE sample | `GDLM_TURNLAG=0` |
| A flipped UFO with its middle just under a block's top is set on it only while it rises or is level; sinking into it head first it dies | Demon #4 27728679, 7564: 1.64 under, -4.216, dead; 27448202, 21919 (6.4) and 112995381, 6703 (1.3) set on it | `GDLM_LIFTUP=0` |
| under an H block (1859) the head stops where the BOX meets the underside (a mini cube 9 under it) | Dash 2627 | `GDLM_HHEAD=0` |
| an upside-down ship or ball coming down to the point between two ceiling slopes is not lifted onto the rising one early | Hexagon Force 8714 | `GDLM_VTIP=0` |
| a spawn trigger's group remap (1268 key 442, "old.new..."; 441 = stop remaps from above) | Dash 6206 | `GDLM_REMAP=0` |
| spike slopes (363, 364, 366, 367, 1717, 1718, 1723, 1724) kill within half / cos(angle) of their line, 4 units of landing reach added on the side gravity pulls to; seen for one upside-down UFO, other modes and floor ones by the same rule | ToE 2 3815 | `GDLM_HAZSLOPE=0` |
| the upside-down swing rides a ceiling slope 15 / cos(angle) under its line | Dash 5165-5188 | `GDLM_SWINGRIDE=0` |
| an upright UFO let down by a falling ceiling slope follows it at the same distance, its own fall speed kept | Geometrical Dominator 15049 | `GDLM_UFOCEIL=0` |
| a thin line on its end (468) at the foot of a rising slope is not landed on, the slope takes the player | Geometrical Dominator 14916, 15179 | `GDLM_THINPOST=0` |
| a UFO flaps only while the button is down (a press released again the same tick after a landing gives nothing) | Hexagon Force 11286 (runs of 12-25) | `GDLM_UFOKEEP=1` |
| a wave flying down along a falling 45-degree floor slope keeps its own speed | ToE 2 13963 | `GDLM_WAVEPARALLEL=0` |
| the flat underside of a floor slope is a ceiling for an upside-down player (not the wave) | ToE 2 9343 | `GDLM_SLOPEUNDER=0` |
| the MINI wave's turned square against a turned portal is 2.952 | Fingerdash 15411 | `GDLM_WAVEPKM=3` |
| on a tick the mode changes, the other portals are tested with the box of the old mode and of the new one, either touches | Fingerdash 17545, Geometrical Dominator 19321, Deadlocked 4283 | `GDLM_PORTALMODE=old` |
| a block a trigger moves down onto a flyer (not the wave) already falling away pushes it along, at 1 a tick or more | Fingerdash 18067 | `GDLM_CEILPUSH=0` |
| ... only a block that comes at him: one that sinks away, or hardly moves, lets him be | GRIEF 149992717, 34661-34664: a slab bobbing beside a flipped mini UFO did nothing while it sank 0.008 and 0.003 a tick and rose 0.0005, pushed him when it rose 0.0045. One play; the cut of 0.002 is a guess between them | `GDLM_PUSHTO=0` |
| a rising flyer whose feet are within 6 under the top of a block a trigger moves is lifted onto it, its speed kept, but not when the block sinks (0.025, 0.112 and 0.26 a tick did not lift in GD; the cut, 0.02, is a guess) | Fingerdash 18160; 27448202 2940, 152554545 5366, 99230232 7533 (UFOs) | `GDLM_RISESNAP=0`; `GDLM_RISEUP=0` = whichever way the block goes; `GDLM_SINKSNAP=0` = 0.2, `GDLM_SINKCUT=-0.11` = the old cut |
| the ball rolls, and meets a turned portal with its box turned that far: 2.5 degrees a tick on the ground at 1x, 3.11 at 2x, clockwise upright and the other way upside down; after a gravity change 0.7083 of that (0.85 / 1.2, not the 1 / sqrt 2 first written) until it lands; a player made a ball in the air does not turn until he lands. Mini 1.25 times, fitted on one crossing | Vertical Collab 2 (152895958) and WORLDWIDE (145352194), 2621 of 2623 ticks (`knowledge/labs/ball_spin_run13.txt.gz`); mini: Deadlocked 8997 | `GDLM_BALLSPIN=0`, `GDLM_BALLPORTAL=old` |
| a press inside a toggle orb (1594) goes to it first; a fresh press in a level with header kA40 off is spent there where a DASH orb lies under it, which does nothing (any other orb is taken: `GDLM_TOGGLEALL`, 2026-12-29). With kA40 on, or on a button already held, the other orb is taken too, also when it is reached a tick or more later (`GDLM_TOGGLEKEEP=0` = the hold is spent; Dash 9966-9967) (PlayerObject::pushButton; three runs, a lab would settle it); a UFO's press goes on to the other orb with kA40 off too (75191065 3841 and 5083), a robot's too (8119, a black orb; `GDLM_UFOTOGGLE=0`) | Dash 10001 (spent); Cosmic Harmony 152755949, 1308 and Dash's full clear (both taken) | `GDLM_CUSTOMFIRST=1` (always spent), `=0` (one orb a press, as listed) |
| the 0.5x speed portal is 35 wide, not 34 | Lava #2: 34.54 at least, Fire #3 10710: 35.08 at most; Ice #3 25969464 then dies on GD's tick 1719 | lib/objects.js 200 |
| player 2 of a dual starts at player 1's WHOLE speed turned round, not the half a gravity flip leaves | Hexagon Force 12687 (the route died of it at 12847), Blast Processing 11819, Deadlocked 17095 | `GDLM_DUALVY=0` |
| two balls of a dual with the same gravity bounce: the one in the air comes within half the two boxes + 5 of the one on a surface, is turned round and leaves at speed 2 (GJBaseGameLayer::checkRepellPlayer; lib/dual.js `repel`) | Hexagon Force 12791, 12868 (the route died of it at 12905) | `GDLM_BALLBOUNCE=0` |
| an upside-down ball sliding down a ceiling slope is not caught by the block that carries on from its low end (as the cube, spider and ship); read from its twin below, NOT yet seen in GD | Hexagon Force, block 662 | `GDLM_BALLCARRY=0` |
| an upside-down cube falling away in front of a ceiling slope's tip is put 15 / cos(angle) under the slope's line drawn on past the tip, its speed kept; measured on one fall, other modes left alone | Fingerdash 19637 (the route died of it at 19736) | `GDLM_TIPPUSH=0` |
| an upside-down cube that flew over a ceiling slope's line, drawn on before its high end, while a flat block held it lower in the same tick, jumps with a quarter of the slope's launch on top (+0.497 at 2x on a 2:1 slope) | Hexagon Force, second player, 7742; tick 6030, 2 short of the line, has no bonus | `GDLM_SLOPETOUCH=0` |
| a cube that comes down past the top of a rising slope a falling one starts from is held only once it is over 1 unit deep, and its jump takes a quarter of the rising slope's launch | Hexagon Force 16817-16819 (the route died of it at 17116) | `GDLM_CUBETIP=0` |
| level blocks behind such a tip do not carry on from it: a cube that lands on them with its box still over the tip is thrown off at 1.989 | 25969464, tick 4049 | `GDLM_CUBETIPFLAT=0` |
| a cube that falls through the line of a falling slope lands on the slope, not on the last bit of a thin line that ends at the slope's top; one that walks along the line stays on it | Hexagon Force 5890 (walking: 7061) | `GDLM_FALLSLOPE=0` |
| a ship's box turns towards its flight by 0.0375 of the difference a tick, at every speed and size (measured on 18,000 ticks of the ladder plays; 0.025 was a fit on four ticks); a turned portal is touched by that box | Geometrical Dominator 13903, Magic #2 (29416734) 7893, Submerged (57871639) 5211 | `GDLM_SHIPTURN=1` |
| a wave's square turns the same way, 0.0625 a tick, a mini one 0.1 (4,000 ticks); with that its plain halves 5 and 3 fit every turned portal | Deadlocked 4282, Fingerdash 14937, 15411 | `GDLM_WAVETURN=0` |
| the green gravity portal (2926) is 23.8 wide, not 25; the spider pad (3005) 28.5 x 10.5, not 25 x 6; the swing portal (1933) 33, not 34 | 152685340 t9152; 152765343 t814 and t1576, 152343286 t8662 and t8681; 114044570 t7247, 152343286 t8513, 152430888 t8683 | sizes in `lib/objects.js`, no switch |
| the wave's plain box, not the wider one round its turned square, is the first thing a turned portal asks | 3013070, tick 12188 (a normal gravity portal turned 1 degree: 2 ticks later than the sim had it) | `GDLM_WAVEPBOX=0` |
| a level with "dynamic level height" on (header kA37) is cut into cells 100 high as well: an object counts only while the player is in its cell or the one above / below, and a tick's walk goes column by column, then up; a spider's teleport search still sees every height | 152430888, 8389 (spider and 0.5x portals at the exit of a teleport 900 up wait a tick); 152343286 dies on GD's tick 8104 with it (was 8107) | `GDLM_YSEC=0` |
| a wave takes an orb on a press inside it, never on a button already held; the hold stays good for the next mode | Crystal #4 (36301959) 9188-9205 | `GDLM_WAVEBUFFER=1` |
| a ship the same: no orb on a button already held | Blissful Anguish (150410719) 3362-3399, Golden Haze (151575889) 6049; tools/heldorbs.js over 2342 logs found no ship or wave that took one, and every cube, ball and robot with an unused hold did | `GDLM_SHIPBUFFER=1` |
| a block an AREA move (3006) raised does not lift a rising flyer onto its top; one a move trigger raised does | 500 Cigarettes (137706235) 6404, 7552, The Other Side 7848 | `GDLM_AREAPUSH=1` |
| a spider takes the red orb at 1.34 as the ball does, not 1.0 | Golden Haze (151575889) 3729 | `GDLM_SPIDERRED=1` |
| a mini cube jumping off a rising slope takes the same quarter of the launch, not made smaller with its jump | Discolite (152803582) 3728, 9.723 | `GDLM_MINISLOPEJUMP=0` |
| a ship carried up a rising floor slope keeps its own speed: 0 let go, 2 from the first touch and 0.086 more a tick held; the flat block that carries on from the slope's high end does not catch it while it rides | Magic #2 (29416734) 8386-8434, Magic #4 (39853981) 3609-3665, Geometrical Dominator 6114 | `GDLM_SHIPRIDE=0` |
| the lone tip of a rising slope, nothing carrying on from it, holds a falling cube once it is over 1 unit deep | Force #2 (68048356) 1713 | `GDLM_TIP2=0` |
| an upside-down cube that lands under a falling ceiling slope stands on it: held, it jumps the tick after with the slope's quarter on top | Time #2 (32614529) 3388, -11.580 | `GDLM_TIP2=0` |
| a ship held under a falling ceiling slope passes the ceiling slope that rises again from its low end | Jawbreaker (6939821) 2578-2584 | `GDLM_TIP2=0` |
| an upside-down mini cube meets a ceiling slope 9 / cos(angle) under its line | Future demoness (9229228) 1025-1046 | `GDLM_TIP2=0` |
| a jump off a block a trigger moves starts from where the player stood: the block's own move of that tick is not added | Mechanical Showdown (27786218) 7128, Sidestep (18025697) 6862, upside down | `GDLM_CARRYJUMP=1` |
| a ship thrown past its up cap (a red pad) and held comes back at 0.069 a tick, let go at 0.103 | Astro III (144922805) 116-122 | `GDLM_SHIPOVERUP=0` |
| an upside-down cube thrown up at a ceiling slope that climbs away is on it once the line is nearer than one tick's way in x (first built four times too long, a tick early: fixed the same day) | Half Past Twelve (40937291) 5331 | `GDLM_UDREACH=0` |
| a cube turns 1.7308 degrees a tick in the air at every speed, a mini one 2.25; the way it turns is set when it leaves the ground and by every orb and pad, against its gravity; a blue orb or pad sets it by the gravity from BEFORE its flip, a gravity portal leaves it alone | every Run 13 play: 150 of 150 blue orbs and pads, 81 of 82 gravity portals; it decides which tick a turned orb is touched, 19862531, 1521 | `GDLM_AIRSPIN=0` |
| a pad turned off the grid is met by its turned box and the player's, as a turned portal is | Spectral Mansion (151331147) 4 | `GDLM_PADOBB=0` |
| an upside-down mini cube that landed under a ceiling slope stays 9 / cos(angle) under it to its end | Future demoness (9229228) 556-559 | `GDLM_RIDE3=0` |
| a pad thrown off a moving block: the block's own move of that tick is not added (as for a jump) | Force #2 (68048356) 2996 | `GDLM_RIDE3=0` |
| a held ship whose own step takes it over the top of the slope it rides is thrown off at once, not held at the top a tick | Jawbreaker (6939821) 2527-2529 | `GDLM_RIDE3=0` |
| a mini cube's jump off a rising slope at 0.5x takes the launch's quarter too (9.093 = 8.496 + 0.597) | Vertical Collab 2 (152895958) 4389 | `GDLM_RIDE3=0` |
| a standing mini player that grows stands at its new height the same tick; a pad only the grown box reaches is taken a tick later | Golden Haze (151575889) 1654, the same in three plays | `GDLM_GROWSTAND=0`, `GDLM_GROWPAD=0` |
| an upside-down mini cube passes the point where a falling and a rising ceiling slope meet, as the big one does | Future demoness (9229228) 595 | `GDLM_UDVTIP=0` |
| a UFO's flap off a rising slope takes a quarter of the slope's launch on top (8.000, a plain flap is 6.871; one flap) | 75191065 3361 | `GDLM_UFOSLOPEFLAP=0` |
| a UFO let go under a falling ceiling slope follows it from vy -2 and is thrown down off its low end with the slope's launch, as the ship | 75191065 3522-3525 (-3.919), 114044570 3278 | `GDLM_UFOCEIL2=0` |
| a solid with its centre right on a 100-unit line belongs to the section before it, so a strip wider than a section is lost 100 sooner (one strip) | Discolite (152803582) 7749 | `GDLM_SECEDGE=0` |
| a spider riding a slope into a teleport portal comes out at vy 0; other modes unmeasured | 28794068 4435 | `GDLM_TPSLOPE=0` |
| an upright ball falling beside a falling ceiling slope is pushed down along it, 15 / cos(angle) under its line, and keeps its own speed | 114044570 4429-4432 (2:1) | `GDLM_BALLDOWN=0` |
| an upside-down robot rides and leaves ceiling slopes on its foot point, as the spider | 28794068 6488; 25886024 9717-9731 (off a slope's end, then a jump, exact) | `GDLM_UDROBOT=0` |
| a press let go in the tick before the ball lands is no tap, it rolls on (the orb's one tick of grace does not count, as for the spider and the UFO) | 76000416 20105, 341613 16961 | `GDLM_BALLKEEP=1` = it flips |
| a robot's jump off a rising slope takes a quarter of the slope's launch on top, not halved with the jump (6.593 and 6.642, a flat one is 5.59) | 27929950 6400, 28270854 2240 | `GDLM_ROBOTSLOPE=0` |
| a ship resting on a floor that grows is stood up in that tick too, also in the tick it lands | 75379535 19945, 76661488 11514 | `GDLM_GROWSHIP=0` = 6 deep in the floor |
| the spin is set when it starts: a cube that changes size in the air keeps the spin it had; thrown off a rising slope it turns backwards at half speed (13 of 13); a ball thrown by a pad keeps its ground roll, by an orb it turns the other way at 1 / sqrt 2 of it; on a slope the ball rolls 1 / cos(angle) as fast | every air tick of 82 plays, the turn the probe logs (`rot`): wrong ticks 11,141 -> 1,908 | `GDLM_SPINKEEP=0` |
| a ship, wave or UFO that becomes a cube or ball starts level, a ball that becomes a cube at 0 (180 upside down), a cube keeps its turn into the ball. With the row above, turned gravity portals act on GD's tick (27399722, 27732941) | 158 mode portals in the same plays | `GDLM_LEVEL0=0` |
| a spider standing on a block that turns into a cube is at the cube's height the same tick, on the band's floor a tick later | 152343286 5867, 29416734 5437; 152430888 15020 (floor) | `GDLM_CUBESTAND=0` |
| a standing spider's press teleports it at the end of the step before, before that step's blocks can stop or kill it; pads, orbs and portals at the new place act a tick later. Only replays of a GD recording do this (`GD.run(w, events, { asGame: true })`, tools/gdruns.js): plans and the solver keep the plain order, which is the same path from the press on and only stricter in the step before it | 152430888 10304 (went on to 17554), 151575889 3884 (dies on GD's tick) | `GDLM_SPIDERNOW=0` |
| a force block's push comes after the tick's fall cap, so a cube falls at 15 + the push (16.800 and 15.945); a dash ignores it | 143490003 9756-9767, Dash 21511-21521 (and 2128-2141 for the dash) | `GDLM_FORCECAP=0` |
| a ship pushed by a force block past its fall limit keeps going faster, then comes back 0.086 a tick; the push is weighed by the mode that spends it, not the one that touched the block | 143490003 9768-9800 | `GDLM_FORCEFLY=0` |
| a block a trigger lifts puts a rising spider on its top, as it does the cube and the robot | 152755949 8602 | `GDLM_SPIDERRISE=0` |
| the low end of a floor slope that goes up puts a rising cube less than 10 under its line onto the line, his speed kept (ONE sample) | 149517742 451 | `GDLM_SLOPERISE=0` |
| a pad touched on the tick a cube or ball lands on a SLOPE throws him from the slope's line; on a block from where the step left him (ONE sample) | 104679338 371 | `GDLM_PADONSLOPE=0` |
| an upright cube falling beside a falling ceiling slope is pushed down along it like the ball, his own speed kept | 151677971 3006-3018 (4:1) | `GDLM_CUBEDOWN=0` |
| ... only one that became an upright cube at most 10 ticks before (a mode or gravity portal: 14 meetings in all recorded plays, 0.13 to 3.47 too near, all alive) or has an H block (1859) near; one in longer free flight dies on a 2:1 slope on the first tick it is too near (TWO deaths; between 10 ticks and a long flight unmeasured) and passes a 1:2 one untouched; 45 degrees unmeasured, taken as steep | Plasma Pulse Finale 38655495, 11445: 0.99 too near; 93878047, 20707; untouched: Digital Descent 37456092, 15374, Power #5 76421638, 14900 | `GDLM_FALLHEAD=0` |
| a player goes with a sinking block only up to 1.25 units a tick; one that drops faster leaves him in the air, falling from rest (still with it at 1.247, left at 1.343) | 152602754 7967-7968, 151247337 453 | `GDLM_CARRYMAX=0` |
| a plank set flush with a floor slope's high end counts as inside it: up to 0.1 out of its side, its corner up to 1 unit out of its face (.05 and .73 measured) | 151267978 9152 | `GDLM_PLANKSLACK=0` |
| in dual a cube's or ball's band is 270 high (was 300 / 240, assumed); the ball's floor and roof too (a GD run played for it: dual portal at y 420, camera 405, so 270 to 540) | 7 stretches of community levels (camera centre and player 2's roof), Mirage 151267978 8081; our dual lab's GD run fits both 270 and 300 | `GDLM_DUAL270=0` |
| ... a robot's too (was 300, assumed) | the camera's centre at 135, 405, 195, 555 with two robots or a robot and a cube: Plasma Pulse Finale 38655495 9376, Demon #3 27786218 10901 and 11357, 45866767 8311, 91791295 8599; two showcases of Plasma (2021, 2024): its cube stands under a roof at 270 and jumps off it | `GDLM_ROBOT270=0` |
| an upside-down full-size ship / UFO lands on and rides a floor slope, 15 / cos(angle) over its line, launched at its end | 4259126 27083 (player 2), 34447420 5038, 44063088 9717 | `GDLM_FLIPSHIP=0` |
| a cube standing on a floor that enters a spider portal keeps that tick's gravity step, as the ball does: the smaller spider no longer reaches the floor | 141079854 3057, 151677971 2309: y -0.049, vy -0.216 | `GDLM_SHRINKCUBE=0` |
| a rising player is put on a rising block only when it rises 0.001 a tick or more (0.0012 lifts, 0.0008 does not; the cut is a guess) | 142831332, 143564993 2136 | `GDLM_LIFTMIN=0` |
| an S block (stops a dash) turned off the grid is touched by its turned box, the dashing player turned at the dash's angle; a pad taken on the tick the dash is stopped keeps its throw | 151575889 7426-7428 (vy 16 kept) | `GDLM_MODOBB=0` |
| a pad under the edge of the block a cube lands on throws it from where it had fallen to: it never lands (any depth, was under 10). One sighting, on since 2026-12-26: no other play gets worse | 146888885 13016 | `GDLM_PADFIRST=0` |
| linked objects (key 108) with area parents (key 279) among them all move by the leftmost parent's distance in an area move | 152688999 883-885 (to 0.001), 144922805 5071 (then dies on GD's own tick) | `GDLM_AREAPARENT=0` |
| a tile an AREA move lifts counts as rising for the cube going up beside it (the player's step belongs to it) | 142831332 2103, 152688999 3236 | `GDLM_AREARISE=0` |
| a robot going up is put on a rising block's top like the cube; the reach is 10 plus the block's own rise | 152688999 3236, 26618473 3260, 152685340 11583, 28200611 8175, main 19 21708 | `GDLM_ROBOTRISE=0` |
| a standing robot that turns into a cube with the button held jumps on the next tick at full speed | 141079854 2341, 26618473 3590, 35280911 17418 | `GDLM_ROBOTCUBE=0` |
| a ball a pad throws off its ceiling has no late flip on the next tick (the launched-ball rule of Blast Processing 10012, for pads) | 27786218 player 2, 6937 | `GDLM_PADOG=0` |
| a pad taken on the tick a slope would launch the player wins: the pad's throw, the slope's last step along its line, no launch after it | 34851342 8367 (ball, blue), 57871639 6894 (cube, pink), 34447420 14509 (cube, yellow): exact to 0.001 | `GDLM_PADEDGE=0` |
| an upside-down cube on a ceiling slope that climbs away stays on it with vy 0 (the spider's `GDLM_CEILSTICK`, now measured for the cube, a mini one too: 9 / cos(angle) under the line) | 43537990 6813, 9229228 968, 44063088 806 | `GDLM_UDSTICK=0` |
| an upside-down cube sliding down a ceiling slope into a steeper one is on the lower of the two lines, the steeper one drawn on past its high end | 28794068 1167-1169: 137.514, 136.467, 135.421 = the 45-degree line after a 2:1 one | `GDLM_UDSTEEP=0` |
| a spawn's delay keeps its part of a tick from hop to hop: a loop of 0.144425 s waits goes round in 34.662 ticks each, not 35 | 152554545 46-1375, moves starting on 46, 115, 185, 254 | `GDLM_SPAWNCARRY=0` |
| a rising cube lifted by a block (CUBERISE) stands on it when it rises slower than 5 (RISELAND: 4.48 stands, 6.8 flies on; the cut between is a guess): a held button jumps on the next tick | Demon #3 27786218, 1791; 152554545 1375-1376, vy 2.608 then 8.944; not at 6.8 (27483789 2923) or 9.3 (151575889 2120) | `GDLM_LIFTJUMP=0`, `GDLM_RISELAND=4` |
| a player may go up to node y 2790 (2700 over the ground) however low the level's objects end; only a recorded play is replayed that way, a search keeps its lower sky | 32614529 4260: alive at 2697.56, dead at 2700.93 | `GDLM_SKYGD=0` |
| a player a ship portal has just changed has no turn yet: it meets the other turned portals upright, on the same tick | 37187779 6578, a mini cube turned 38 degrees at a ship and a 1x portal turned 24 | `GDLM_SHIPFRESH=0` |
| a ship held under a falling ceiling slope keeps the fall it came with; one that falls away from the low end is thrown off that very tick, not held there first | 75191065 8210-8229: -2.856, then vy -4.734 after moving 0.619; its second route now dies on GD's tick (8399) | `GDLM_SHIPKEEP=0` |
| a cube held from the level's very first tick does not jump on that tick | 75214901, tick 1: a ship portal takes it there, vy 0 (the sim had half a jump, 5.482, and flew over the game's line) | `GDLM_FIRSTHOLD=0` |
| a rotate (or scale) trigger about a group of several objects with no parent (key 274) has no centre: each object turns in place | 37187779 18061: 16 thorns in three groups, each group turned about itself, one meets the ship in free air (the sim, with the first object as the centre, flew on). ONE play, scale by the same rule unmeasured; a lab station would settle it | `GDLM_CENTREONE=0` |
| a black orb throws a spider down at 16.5 (1.1 x 15). If it was rising faster than 1.916 (twice its gravity, GD's test for "falling") the first tick passes the fall cap: -16.5, -16.629, -15; a slower rise is capped at once, the button down or not; cube, ball and robot 15 | 37187779 8564 (rising 2.97), 152755949 8521 (rising 0.90, button down: capped), Geometrical Dominator 9481 (rising 0.73: capped), 152430888 13560 (falling); the others 37188385 788, 152755949 2684, 28794068 5092 | `GDLM_SPIDERDROP=0` |
| past that slope's high end the cube is carried on along its line until its centre is level with the slope's top (blocks and other slopes on the way still stop it), is held there a tick, then thrown on at 0.9 of its climbing speed | carried on: 43537990 6842-6888, 44063088 812-827 and 2569; the throw 43537990 6889, the 0.9 in 15 plays of cube, robot, spider. Mini cube and robot not checked, left alone | `GDLM_UDEXT=0` |
| two thin lines stacked closer than 10 units: a cube that lands on the lower one is lifted to the upper one the same tick | 151071450, 3555 | `GDLM_STACKLAND=0` |
| a cube turned by a pad right under a ceiling stands on it the same tick | 151071450, 1053 | `GDLM_PADFLIPLAND=0` |
| an orb turns the spin on the tick it throws the player, as a pad does; a press held into the orb turns it from one tick earlier. (The older "a tick after" was the log's row read one off.) | 151575889 3021, Dash 9871, every play with rotations | `GDLM_ORBSPIN=0` = a tick after |
| a cube that becomes a robot, a spider or a UFO is level from the entry tick on (GD then tilts a UFO a little by its path: not in the sim) | the same plays | `GDLM_ENTRYROT=0` |
| a dashing cube is drawn at the dash's angle and turns on unseen; at the dash's end it shows that turn (16 degrees a drawn frame, `GDLM_DASHFRAME` below), and spins on from there | Dash 9757 and five more dash ends | `GDLM_DASHTURN=0` |
| a ball's head is stopped under a block only when it is less than 10 in; one that comes in from the block's side is left alone and dies when its middle gets there | 39853981, ticks 5348 (13.8 deep, flies on) and 5355 (dies) | `GDLM_BALLSIDE=0` |
| a hazard's plain box kills when it is only touched, edge on edge; turned boxes and round saws as before | 393159, tick of its death (a ball rolling with its top exactly at y 558) | `GDLM_HAZEDGE=0` |
| a spiked slope on the player's floor side kills from behind its upright side as well, one on the head side only once the centre is past that side; the wave is caught 4 early whatever its gravity; the line runs on past the thin end | 8660411, 23262780 (each now dies on GD's tick) | `GDLM_SPIKEBACK=0` |
| speed, mode and size portals at a teleport's exit wait a tick, as pads and gravity portals do, unless GD's walk meets them after the teleporter | 35280911 tick 582, level 20 ticks 14903 and 15327, 34194741 tick 9940 | `GDLM_TPWAIT=0` |
| a hold that "no auto jump" dropped reads as let go in every mode but the cube | 37188385, tick 2173 (a ship falls from its first tick) | `GDLM_NAJFLY=0` |
| the options trigger that switches the controls off cuts the hold on the tick it fires | 113410989, tick 3137 | `GDLM_CTLNOW=0` |
| controls switched back on with the button still down count from that same tick | 113410989, tick 3230 | `GDLM_CTLBACK=0` |
| a HELD ship that comes in falling faster than its down cap is not caught at the cap, it climbs back at its held pull | 40937291 tick 6921, 152430888 tick 16992, 75191065 tick 8168 (all three such entries in the logs) | `GDLM_FALLHELD=0` |
| with kA40 off a toggle orb takes a held button first: the orb on the same spot acts after that tick's move, not before it | Dash 9966 | `GDLM_CUSTOMFIRST` |
| a cube falling slower than a falling slope goes down (5.77 on 45 degrees at 1x) is not caught by it until it falls faster | 32614529, from tick 2083 | `GDLM_SLOPESLOW=0` |
| a cube, robot, spider or UFO that falls faster than the slope is on its line as soon as its step ends less than a unit over it | 39853981 and the other falling slopes of the 59 plays compared on 12-25 | `GDLM_SLOPENEAR=0` |
| a cube that lands level on a falling slope's high end stands there until its middle is past the end (before: 2 ticks) | 39853981, 25886024 | `GDLM_DESCHOLD=0` |
| a pad taken while riding DOWN a slope starts from where gravity alone left the cube on that tick; going up, the slope's step stays | 28794068, tick 1774 (and 390, going up) | `GDLM_PADSLOPE=0` |
| a rising cube is put on the top of a block that a trigger moves up under it, when that top is within 10 of its feet | 75191065, tick 1540 | `GDLM_CUBERISE=0` |
| a gravity portal ends a robot's hover: one more tick without gravity, then it falls the new way | 152685340, ticks 12200-12202 (the one hovering flip in the plays) | `GDLM_HOVERFLIP=0` |
| a swing's orbs throw it at 0.6 of the cube's, and a red orb or pad is not cut to the swing's own cap of 8 (the blue orb by the same rule is unmeasured) | 152685340, ticks 10100 and 11200; the orb lab of 2026-11-29 | `GDLM_SWINGORB=0` |
| an H block touched on the same tick as its block already saves the head | 152755949, tick 2964 | `GDLM_HARMNOW=0` |
| a spider orb or pad sends the player the way its arrow points (up, or down when it is turned 180 or flipped with key 5), whatever his gravity. NOT seen in GD yet: read from three levels that cannot be played otherwise | 151267978 tick 7215, 142831332 block 166, 151872047 block 483 | `GDLM_SPIDERARROW=0` |
| an area trigger centred on an edge or corner of the screen (key 538 = -4 bottom left, -5 left, -6 top left, -7 bottom, -8 top, -9 bottom right, -10 right, -11 top right) counts from there: 284.5 beside and 160 over / under the camera's middle at zoom 1. NOT seen in GD yet, the height is a guess | 152894176: its floor drops in at the right edge, out at the left | `GDLM_AREAEDGE=0` |
| a solid marked Passable (key 134) is gone through from the front and from below, and stood on from the side the player falls to, like the breakable 143; before, it did not collide at all. cubes going in from the front seen in GD 2027-01-01 (151677971, 4638, five plays; 143490003, 16132), the ball's landing not: read off SAMMAN (152688999), whose ball has no other way on at x 3375 | 152688999 | `GDLM_PASSLAND=0` |
| a platform a trigger raised keeps its rider when another trigger starts to scale or turn it (a bug of ours, not a GD fact: the rebuilt block said it stood at its built height, so the cube fell the whole raise in one tick; Leisure 149517742, tick 4611) | 149517742 | `GDLM_SCALERIDE=0` |
| A teleport's static force (345 / 346) goes the way the EXIT faces, its flip counted: (flipped ? 180 : 0) + (a portal ? 180 : 90) - rotation. A 747's exit half has its rotation and the opposite flip; a 2902 / 3022 / 3027 takes its target object's | decompile (teleportPlayer, PlayLayer::addObject); 152750722 dies without it; no GD play yet | `GDLM_TPEXIT` |
| a block that comes at a player at over 1.25 a tick and then slows or stops throws him on at its own speed (4 x its step, 20 at most); touching it is enough | 13703326, 1194 and 1198 (3.75 a tick, vy -15) | `GDLM_BLOCKTHROW=0` |
| a normal-size ball falling past the top of a rising 45-degree slope is held there a tick, then thrown off at 2.222, a level block behind that top or not (the ship's is only without one). GD is 0.03 higher from the throw on | 75214901, 5008-5010 and 5075-5077 | `GDLM_BALLTIP=0` |
| a held jump down the steep side of a slope: while the slope falls faster than the jump carries the cube, the slope sets where he is but his own speed goes on under gravity (-10.442, then +0.215 a tick), and he leaves with that speed | 27483789, 2905-2927, a mini upside-down cube under slope 666 turned 90; he then goes with GD to its death at 13421 | `GDLM_JUMPPIN=0` |
| a full-size cube rolling down a slope that ends at ground level goes on down its line below the ground while x - 15 + 15 tan(angle / 2) is short of the slope's end, then stands at 15 with the slope's speed for one tick | 39853981, 490-499; 25886024, 1990-1997 (both 2:1) | `GDLM_SLOPEGROUND=0` |
| a wave turned cube or robot by a portal, its new feet within 10 inside a block's top, stands on the block the same tick; that tick's other portals are met with the wave's small box (turned ship, UFO or ball: turned portals with either box, upright ones with the small one, `GDLM_WAVEOUT`, 23262780, 4652; open: 18025697, 6113, a turned gravity portal listed before the mode portal is met with the small box) | 152803582, 9498; 3325797, 11489; the other modes: Geometrical Dominator 19321, Deadlocked 4283 | `GDLM_WAVELAND=0` |
| at 0.5x a full-size cube's jump off a slope takes a quarter of the launch on top as at the other speeds (45 degrees: 11.217) | 25886024, 10150 | `GDLM_HALFJUMP=0` |
| a cube landing where two rising slopes meet stands on the higher of their lines (the next one's drawn on before its foot) and jumps by that slope | 114044570, 9328-9329 | `GDLM_TWOSLOPES=0` |
| two blocks landed on at once: once the first one's jump snap has moved the cube clear of the other, the other is neither compared nor remembered for the next snap | 3325797, 15331 and 15444; the play then clears in the simulation as it did in GD | `GDLM_SNAPOFF=0` |
| the 100-unit section whose solids count is the one the player stands in after the tick's move, not before it (one strip) | Discolite (152803582) 7749: down on the very tick he passes the line | `GDLM_SECAFTER=0` |
| a robot turned upright under a falling ceiling slope he slides on goes on down its line, set to -2 at least, instead of dropping through | 28794068 6494-6498 | `GDLM_ROBOTDOWN=0` |
| a solid wholly inside a floor slope, its top under the slope's face, does not catch a robot falling past it with his foot point over the slope: he lands on the slope (the cube by the same rule, not measured) | Discolite (152803582) 10260 | `GDLM_SLOPEHIDES=0` |
| once he stands on one block, a second one whose top is lower is no longer touched in that tick: the jump snap neither compares with it nor remembers it | 151575889 1504, seen at the jump's landing 1599 (x a unit on) | `GDLM_LOWLAND=0` |
| a "no auto jump" block (1813) set into the surface he lands on is touched edge on edge, so the held button is dropped there | 151575889 1855, an upside-down cube | `GDLM_NAJEDGE=0` |
| a touch trigger turned off the grid fires when its turned box meets the player's turned box, not by the box as if it were not turned | Discolite (152803582) 11990-12000: a long move trigger at -27 degrees, 10 ticks later in GD. Triggers at right angles keep a plain box with its sides swapped and the player's box not turned (Dash 6781: the turned test came a tick late there). In turned gameplay the frame's own turn already turns the box, so its sides are not swapped a second time (Dash 9120: the sim died there with both) | `GDLM_TURNTOUCH=0`; `box90` = turned boxes at right angles too |
| a slope a trigger takes down takes the player climbing it with it, on its line every tick (a press there jumps) | Discolite (152803582) 12000-12017 | `GDLM_SINKSLOPE=0` |
| a UFO going up a floor slope has vy 2 while the button is down and 0 without, like the ship, and the block under the next slope does not lift it off the first | 75191065, ticks 3951-3964 and 4031; still open there: GD sets it a tick on the flat top of a small upside-down slope ahead and throws it off (3958, 3995), and catches it on a ceiling slope's line (3921). Upside down unmeasured | `GDLM_UFORIDE=0` |
| an upside-down ball flying up past the foot of a rising floor slope, faster than the slope climbs, is lifted out of it the tick its box meets the slope: onto 9 x 1.414 (mini, 45 degrees) over the line carried on past the foot, speed kept | 28179535, tick 12292: y 183.792, the sim 182.970; the play then follows GD to its end; full size by the same rule, unmeasured | `GDLM_HEADPUSH=0` |
| linked objects (key 108) with no area parent marked move by the leftmost linked one's distance too | 143564993 3018 (then dies on GD's own tick) | `GDLM_AREALINK=0` |
| a block a trigger lifts onto the feet of a rising cube does not put it on its top on the tick a pad there throws it: the throw starts from where the cube was | 27786218 1793 | `GDLM_PADLIFT=0` |
| a spider's teleport leaves it at the new surface with vy 1 towards it, not landed; the next tick is a plain step that lands, and a pad or gravity portal met on that tick takes it from the step (0.254 on, speed kept); a teleport by a held button on landing takes no gravity on its tick | 151575889 3576, 152755949 5664, 152343286 4069: the same y and vy as GD's at each tick | `GDLM_SPIDERFLY=0` |
| a player standing on a sinking block when a portal changes his mode stays on it, vy 0 | 141079854 5945-5960 | `GDLM_CARRYMODE=0` |
| a ship meets a pad from where its own step took it, before the block under it puts it on top or takes it along | 141079854 5960 (a tick later than the sim had it), 150599400 6908 | `GDLM_PADSHIP=0` |
| under a still camera (1914) a flying part's floor and roof slide in for 120 ticks, in-out on 2: a player meeting them is only pushed along, his speed kept, until they stand | 137706235 5735-5757, every tick; measured from halfway on, one ship band; start and other modes inferred | `GDLM_BANDSLIDE=0` |
| an orb an area turn (3007) has turned is asked by the turned boxes, his too, also once it is back at 0 degrees. ONE press | 145352194 708 (then dies on GD's own tick) | `GDLM_AREATURNORB=0` |
| while a still camera holds the view, an area trigger about the camera's centre (538 = -3) goes by the object the camera looks at, where its triggers have it; a camera that holds only the height (101 = 2) leaves x at 75 ahead | 142831332 2925-3270 (the camera's object is locked 30 ahead; the play then never parts), 139832800 1856 | `GDLM_AREACAM=0` |
| a scale trigger's factor under 0.01 counts as 0.01 | 137750763 833 (a saw shrunk to nothing and grown back is full size and kills) | `GDLM_SCALEMIN=0` |
| an object turned by less than a whole degree has an upright box, met by the player's upright box | 151035232 13401 (a spike at -0.68 degrees, to 0.001 of a unit) | `GDLM_INTROT=0` |
| a robot standing on something at a gravity portal keeps that tick's gravity step, halved by the flip, like the cube; not on a tick a teleport moved him (level 20, 8130: he stays where it put him) | 152685340 12203 (y -0.044, vy -0.098; the play now ends on GD's tick) | `GDLM_FLIPROBOT=0` |
| the swing portal (1933) is 33.5 wide | 152685340 9154 (taken 0.27 inside a box of 34) and 9152 of another play (not taken 0.23 inside) | lib/objects.js |
| the green gravity portal (2926) is 75.5 tall, not 75 | 151331147 4137 needs over 75; Haunted #2 110398067, 18901: 76 is met a tick too soon (by 0.03) | lib/objects.js |
| a mini player rising past a block's corner with its feet within 10 of the top does not die in it; the inner box stays 9 (it was taken as 5.4 before) | 146888885 13019-13025; Acheron 73667628 3254 dies 3.99 from a side | `GDLM_MINIINNER=0` |
| a mini flyer rising past a block's corner with its feet within 6 of the top does not die in it either. ONE sighting | Strange #3 99230232, 7534: a UFO 4.8 under the top | `GDLM_FLYCORNER=0` |
| an upside-down ball flying up past the low end of a lone ceiling slope is held there a tick and thrown off at 2.222 the way it falls; the level block behind does not take it | 137210453 260-262 | `GDLM_UDBALLTIP=0` |
| a UFO whose feet are more than ~18 under the foot of a rising slope when its box meets it is not lifted onto it | 137210453 8160 | `GDLM_UFODEEP=0` |
| a MINI UFO is caught by a rising slope's foot like a cube: more than 10 under it and it falls past (12 under: missed) | Hexagon Force 11541-11544 (2026-12-27) | `GDLM_MINIUFOFOOT=0` = like a full-size one |
| a black orb throws a UFO at 11.2 (0.8 x the ship's 14), not 15 | 150599400 2893 | `GDLM_UFODROP=0` |
| an upside-down cube dies on the ground at any speed, not only faster than 4 | 149027 8121, 122 plays | `GDLM_FLIP_SOFT=old` |
| but not where an H block (1859) lies in the ground: its head is safe there and it stands. The robot by the same rule is unmeasured | Swaggy 152702190 1289 (vy -2.76) and 1460 (-2.97) | `GDLM_HGROUND=0` |
| an upside-down cube that has touched the ground no longer remembers the block it last stood on: no jump snap on the next one. ONE sighting, no small level for it in the tests; upright (`all`) no play tells | Swaggy 152702190 1460: x 1.00 further in the sim | `GDLM_GROUNDSNAP=0`, `all` |
| a spider pad spends a button held since before it, as a spider orb does: no jump until a new press. ONE sighting | Happy Land 151163186 1692 | `GDLM_SPPADHOLD=0` |
| ... but a spider it took with the button down is turned once more by that hold at its next landing out of the air; a hold spent by anything else stays spent (43 landings in the recorded plays), and any other pad on the way ends it (Force #3 110772842, 11431-11600, a pink one). ONE sighting | CHAOTIC 151677971: pad 22188, off the ledge 22307, down 22338, turned 22339 | `GDLM_PADAGAIN=0` |
| UNMEASURED: an orb, pad or portal with "multi activate" (key 99) works again for each new press / touch, one without it once | Imagine a place (143563955), from its design | `GDLM_MULTIACT=0` |
| UNMEASURED: a cube that starts inside a floor slope at x 0 is put on the slope's line | Rever Au Fond (108855943): its start ramp | `GDLM_STARTRAMP=0` |
| UNMEASURED: a wave armed by a D block is carried by a floor a trigger lifts faster than a unit a tick | Just Stuff Happening (137750763), block 144 | `GDLM_WAVELIFT=0` |
| UNMEASURED: a teleport portal (747) that puts a player outside the flying band leaves him there; the band holds him again once he has been inside it | Rever Au Fond, block 319 (a static camera brings the band after him); keep it moving (152388952), block 17 (a spider falls back in from above) | `GDLM_TPBAND=0` |
| UNMEASURED: put inside the band, right against its edge too, he stays held by it | Project Muse (31912642), player 2 put exactly at the roof on tick 33 | `GDLM_TPEDGE=0` |
| UNMEASURED: a head kept safe by an H block (1859) still meets a touch trigger that fills the block it hits, though he is put back under the block | CHAOTIC (151677971), block 178: the second such block takes away a spike no other press gets past | `GDLM_BUMPTOUCH=0` |
| UNMEASURED: things to collect (1275, 1587, 1589, 1598, 1614 and the pixel items 4401-4539) act once when touched: "pickup item" (381, 2.1's 79 = 1) adds one to item 80, "toggle trigger" (382, 79 = 2) switches group 51 (56 = on). Their reach, 30 x 30 times the scale, is a guess | Spectral Mansion (151331147): the items with 381 are what its item compares count; Project Muse; nine community levels use the keys | `GDLM_COLLECT=0` |
| UNMEASURED: a camera mode trigger (2925) with free mode (key 111) crossed inside a flying / ball / spider band opens the band (one without it brings no band back: measured, `GDLM_FREESTAY`) | LiniX Land (151872047), x 16335: blocks on pillars with orbs over them hang from above the band's roof | `GDLM_CAMMODE=0` |
| UNMEASURED: the options trigger's key 199 is player 2's button as 165 is player 1's (1 off, -1 on); player 2 does not take over player 1's lock at the dual portal | Crystal drops (152750722), block 401: 165 off before the dual portal, both off after it, both on again | `GDLM_CTL2=0` |
| not a game rule but the search's: a portal whose every touching spot is deadly (behind a spike row) is a picture and may be passed | 152275089 | `GDLM_FENCED=0` |
| a spider pad's teleport lands the player on the same tick (vy 0), on the first block his whole box meets on the way, a moving one where it stood a tick before; a block outside the 100-unit rows round where he stood, or a band's own edge, takes a tick more | 152750722 4956-5029, 152430888 8591, 139832800 8125 and 9 more pads; 139168426 10461-10671 (16 of 16 to 0.001); two rows off or more: 152688999 4023 (once read as "a block on the move"), 151872047 14168, 151331147 6592, 8573, 14465; band: 114044570 7247. Open: a ground landing (152499624, 141) has vy -1 in GD, 0 in ours | `GDLM_SPPADLAND=0`, `GDLM_SPPADROW=0` |
| a spider's own teleport (or a spider orb's) comes before the tick's collisions, which are asked of the 100-high cell he is in now | 143490003 1061 (a pink pad at once), 152826956 3201, 152750722 4573 | `GDLM_TPROWS=0` |
| a spider's press on the ground goes to an orb he touches, no teleport; recorded plays (`asGame`) now too | 143490003 2276, 152755949 8464 | `GDLM_ORBFIRST=0` |
| a dual portal in free mode (key 111) sets no band: no floor or roof for either player | Treasure (116662608), 486; 151297066, 5532: both plays then end on GD's tick | `GDLM_DUALFREE=0` |
| a static camera (1914) starts from where the view stands: a cube's / robot's view holds while he is within 70 over and 40 under its middle, else closes 1/40 of the rest a tick; a band's goes to its middle in 120 ticks; a static one by GD's own easing. The band's ground slides in with that view (the "band read while GD's ground slides in" of Night Slalom, now in the sim) | Treasure (113352688), 3181-3258, GD's logged camera to 0.01 while static; cube view: 91446593, 112-447, to 0.001. Open: going down the view of 113352688 is up to 8 off (closes slower than 1/40) | `GDLM_CAMSTART=0` |
| a pad and the slope he rides on one tick: the one GD's collision loop meets first (100-unit sections, then the level's order). Slope first: thrown from the slope's step. Pad first: gravity's step alone going down, the slope's step all the same going up | 91446593, 176; 75214901, 216; 90809996, 2196; 27929950, 4447; 35280911, 2197; 35937985, 13965; 28794068, 390 and 1774 | `GDLM_PADORDER=0` |
| a move on "exponential in" (easing 11) is 0.001 of its way short all along and at its end (cocos2d's own easing: 2^(10(t-1)) - 0.001) | 63521554, 1694 (a pad 0.03 higher, fired a tick earlier) and what stands on such blocks: 105693414 0.300 of 300 units, 91446593 0.120 of 120, 139882519 0.150 of 150: all 0.000 off now | `GDLM_EXPIN=0` |
| an upside-down UFO that meets a ceiling slope past its low end is on it once it is a unit deep in the tip, as the ship | 112995381, 5652-5654 (a half-size 45-degree slope): the play agrees to its end now | `GDLM_UFOTIP=0` |
| a mini cube falling onto a rising slope before its foot, its feet well under the foot's level (more than 5: a guess between 3.2 = on the line, 152895958 at 4386, and 9.4), is set 10 over the foot at rest and falls on | 76421638, 853-860. ONE sample | `GDLM_MINIFOOT=0` |
| a random trigger with a branch of nine chances in ten or more takes it (a choice of ours, not GD's: GD draws) | 124602136, 2219 (99 to 1: ours drew the 1, a half speed portal came on) | `GDLM_RANDSURE=0` |
| a wave flying up along a slope as steep as its own way keeps its speed and is not riding it | 91791295 second player, 5811-5818: the UFO after it starts at 1.614, thrown off the top at the 0.4 share | `GDLM_WAVEALONG=0` |
| an upside-down ship / UFO whose centre is inside a floor slope's box is pushed out onto it however deep | 91791295 second player, 5817: up 24 in a tick | `GDLM_FLIPDEEP=0` |
| a cube on a slope turns square to the slope (upside down the other way round), 0.0603 of what is left a tick at x speed 0.7, 0.0772 at 0.9, 0.1351 at 1.6, and keeps that turn when it leaves; from square on 45 degrees it takes the slope's own way | the probe's own angle on 900 slope ticks of 12 plays, exact to the 4th digit; 91446593, 343 (a turned speed portal) agrees to its end now. | `GDLM_SLOPETURN=0` |
| a cube that lands on a slope meets a turned portal at the height it fell to, before the slope lifts it (the landing tick only; one play: that a portal reached only from the lower height is taken follows from it, unseen in GD) | 104679338, 355: 0.4 clear of a speed portal that its lifted box is 0.04 into | `GDLM_PORTALSLOPE=0` |
| a pad on a floor that has come up under him this tick throws him from its top | 63521554, 2097; 34851342, 10624; 27694897, 7881 | `GDLM_PADRISE=0` |
| the flat top of a ceiling slope is a floor for an upright player, within a landing's 10 of it (a flyer: only from above) | 76421638, 1295 and 1457: agrees to its end now. Also where a block covers that top and he touches only its tip by 0.26 (our GDLM 80 with its old route in GD, 2026-12-26, tick 1560: y 135.000, vy 0, jump on 1561, dead in the block on 1568, as the simulation) | `GDLM_SLOPEOVER=0` |
| a stop trigger aimed at the group of an endless lock to the player ends the lock; what it carried stays where it is | 116662608, 2138 (watched in GD: the board under him is left at x 2715.46; the sim landed a ball on it at 3595) | `GDLM_LOCKSTOP=0` |
| a robot and a spider lean on a slope to its own angle (the cube's pace on slope and flat), in the air back by 0.021878 x the speed's factor a tick; the leaning box meets turned portals and pads | every robot and spider stretch of the plays; Lava #2 28794068, 6707 (a turned 2x portal a tick later) | `GDLM_LEAN=0`, `GDLM_LEANBOX=0` |
| a robot meets a pad before the block it lands on, as the cube and ball | 28794068, 6748 to 6877, six blue pads | `GDLM_ROBOTPAD=0` |
| an unarmed wave flies through one-way / breakable blocks (143) | 28794068, 7768 to 7850, four rows | `GDLM_WAVE143=0` |
| a pad under a landing cube is met from where it was before the landing's jump snap moved it sideways | Lava #4 4243988, 9406 (yellow pad, snap 2 back) | `GDLM_PADUNSNAP=0` |
| a cube at its fall limit that enters a ship portal is a ship at the ship's own cap at once, held or not; one still speeding up, or a robot, climbs back to it | 120432, 11982; 167264, 18237 | `GDLM_CAPIN=0` |
| an unarmed wave flying down along a falling 45-degree ceiling slope made of THORNS (363 ...) dies once its box is within 0.3 of the line | 23262780, 2345. Along a plain slope it lives: Halloween #1 75243812, 9313-9329, 0.23 off for 16 ticks (first misread as a death there) | `GDLM_WAVEUNDER=0`; `GDLM_THORNUNDER=0` = plain ones too |
| an upside-down cube that falls onto the flat back of a ceiling slope is set on it once its INNER box is in the slope | 31462941, 8939; 8660411, 1970: 0.9 deep flies on | `GDLM_BACKTOP=0` |
| a D block arms the wave against the blocks of the same tick | 75603568, 6265, 6480 | `GDLM_DNOW=0` |
| a speed, mode or size portal at a teleport's exit that he already touched from where he teleported is taken on the teleport's tick | 75603568, 7107 | `GDLM_TPWAS=0` |
| a pad only the new cube's box reaches, coming out of a wave, is taken a tick after the portal | 75603568, 7290 | `GDLM_WAVEPAD=0` |
| a ball that taps off a floor slope climbing faster than its tap is carried up along the line and keeps its tap's speed; a mini ball's tap gets the slope's full share | 75603568, 10068-10071. | `GDLM_TAPSTAY=0` |
| an upside-down cube that flies up onto a block's end over the low tip of a 45-degree ceiling slope is held a tick, then thrown off | 86407629, 530-531 | `GDLM_UDTIPBLOCK=0` |
| a mini ship rides slopes by the full-size ship's rules with half 9; the throw off a ceiling's low end never slows a faster ship | 10565740, 1709-1769. Open: 137706235, 8493, a scaled slope's top | `GDLM_MINISHIPFOOT=0` |
| a mini upside-down cube thrown at a ceiling slope that climbs away is on it a tick early too (UDREACH) | 9229228, 1710 | `GDLM_MINIREACH=0` |
| a mini cube that comes down on a block's end with a slope falling from there, its middle past the end, stands one tick, then goes down the slope; a full-size one stays on the block | 9229228, 2728-2744; full size 75191065, 282; 13081515, 3605 | `GDLM_ENDSLIP=0` |
| a cube sliding down a slope stays on it when a speed portal makes the slope's pace faster | 9229228, 2736 | `GDLM_SPEEDSTAY=0` |
| an upright portal is met from where the step took the cube, before a block that moves up lifts it | 37456092, 1271 (10 up in one tick) | `GDLM_PORTALLIFT=0` |
| a ball is held level with a falling slope's high end until its middle is past it, as the cube | 37456092, 2341-2351 (over a gap of 14). Mini UNMEASURED | `GDLM_DESCBALL=0` |
| an upside-down cube flying up in front of a falling ceiling slope's high end is caught by its line drawn on before that end; a thin line (468) on the slope's back does not stop it | 38655495, 1029-1032 | `GDLM_HIGHLINE=0` |
| an upside-down cube that jumps off a steep ceiling slope and is overtaken by it is carried along the line with its own speed, not landed; a block at the low end sets it under itself | 38655495, 1039-1051 | `GDLM_UDCARRY=0` |
| a ball rolls 1.865 times faster on a 2:1 slope (not 2.236), and keeps its last ground roll for orbs and flips in the air | 38655495, 3282-3447; 75603568, 10067 (mini). Decides when it meets a turned portal | `GDLM_ROLLK=0` |
| a ball that becomes a cube in the air stays level until it falls faster than 0.25, upside down 2.1 | 47 of 47 such portals; 4243988, 9719 agrees with it, 38655495 dies on GD's tick | `GDLM_CUBEWAIT=0` |
| a mini UFO slides under a ceiling slope as the mini ship does | 9229228, 4010-4035 | `GDLM_MINIUFO=0` |
| a mini cube that comes down past the peak of two slopes, its foot point past it, is on the falling line at once, on the peak the tick after, and is then thrown off with the rising slope's launch | 31462941, 9897-9899 | `GDLM_ENDPEAK=0` |
| a ball carried up a slope (TAPSTAY) into a block over it, its inner box in the block, dies | 75603568, 10072 and 10088, two plays | `GDLM_CRUSH=0` |
| a pad leaves a button pressed in the air before it as it is: still held, it takes the next orb | Erebus 31462941, 10708 to 10730. One sighting | `GDLM_PADPRESS=0` |
| a ball, mini or full size, flying up or down into a ceiling slope that falls ahead of it is set under its line, its upward speed gone; held level with the low end for a tick, then thrown down with the slope's launch (0.4 of it, for a ride under 9 ticks) unless it already falls faster | Inferno #3 75603568, 10457 to 10465 (-5.827); 114044570, 4429 to 4433 (-3.208 stays). A longer ride UNMEASURED | `GDLM_BALLDOWN2=0` |
| an upside-down cube flying up past a ceiling slope's low end onto a block that carries on level from there stands on the block; the slope beside it does not hold or throw it | Future demoness 9229228, 11417; 6939821, 4211 | `GDLM_ENDBLOCK=0` |
| for 150 ticks after a mirror portal (45, 46) that turns the picture, the jump snap pushes its full step whatever the take-off: forward for 120 ticks, then back | demon world 72540 (1016, 1085, 1154, 1337), 199761 3048, 142942 2512, 4214 and 149027 3936, up to 84 ticks past; back: 142942 5421, 144 ticks past, ONE sighting; from 209 ticks on as ever | `GDLM_MIRRORSNAP=0` |
| an orb in the tick after a size portal: the touch left from that tick counts at the size before the portal, so a mini cube made big beside an orb takes it a tick later | Acheron 73667628, 3153 | `GDLM_ORBSIZE0=0` |
| a ship squeezed down between a falling ceiling slope and a falling floor slope keeps its own speed, stands at 0 for the tick after the ceiling lets go, and is held to the floor slope down to the block | Fexty 25449475, 3777-3795 | `GDLM_SHIPTUNNEL=0` |
| a UFO squeezed down between two parallel falling slopes too close for it sinks into the lower one at its own speed; thrown off the upper one's low end it is held to the lower one, and the time ridden counts anew from there (the launch at the next top: 14 ticks, 6.904) | Society 127323087, run18aj, 6122-6144 (one sighting) | `GDLM_UFOTUNNEL=0` |
| a lock to the player lasts its written time by the warped clock: under a 0.5 time warp a 10 s lock goes on for 20 s of ticks (at full speed exactly 2400 ticks, our locklab) | Haunted #2 110398067, run18ai with the locked group logged every 30 ticks, 22916-25896 (one level) | `GDLM_WARPLOCK=0` |
| a lock to the player's x gives the group his LAST step (one more old step where his speed changes), as a lock to his y; a robot's first tick of held rise counts at the warp's speed | Haunted #2 110398067, run18ae: carriage logged 0.523 ahead from 22946, stop 25896; 134 ticks of rise at 0.5, 25598-25731. The whole run (26122 ticks, both players) is exact with them | `GDLM_LOCKSTEPX=0`, `GDLM_HOVERWARP1=0` |
| ... a lock to his x on the level's first tick starts a step before him; a spider looks for its landing among such a group as it stood a tick before | 142831332, run17i, 9215; 39113837, run17bq, 12548 (both had gone wrong with the row above, found by the recheck) | `GDLM_LOCKSTEPX=0` |
| ... corrected: that lock counts from where he stands on the first tick, so the group is ONE step behind him as with any other; a still camera that looks at such a group sees it a step behind too | Amethyst 119550490 (run18dd), watched in GD on every third tick from 0 on; 142831332, 9215: a growing spider portal is met one tick early now (two before; OPEN, 0.5 at the portal's edge) | `GDLM_LOCKFIRST=0` |
| ... and the press of a toggle orb that calls a stop trigger on it stops it before that tick's step | Amethyst 119550490, 4764: left at 5911.673, not 5913.287; a small spike he passes by 1.0. ONE sighting; his height UNMEASURED | `GDLM_ORBSTOP=0` |
| a big or mini ship's share of a force block is 0.4697 (was 0.47) | GRIEF 149992717, 32602-32635: 0.001 a tick | `GDLM_FORCESHIP=old` |
| a 2902 lifted by an area effect takes him 13.2 before its middle, not 15.5. A FIT to one sighting (six tries alike), the cause is not known | Haunted #2 110398067, 25949 | `GDLM_TPAREA=0` |
| on the tick a mode portal takes him, a force block (2069) in the portal's own 100-unit cell is met with the box he had before: a wave made a ship gets its push a tick later | Society 127323087, run18al, 15901 | `GDLM_FORCEOLD=0` |
| a mini ship takes 1.25 times a ship's share of a force block, as the mini UFO; mini swing measured apart, other mini modes UNMEASURED | Society 127323087, run18ao, 17553: 0.045 a tick more than the sim | `GDLM_FORCEMINISHIP=0` |
| a spider that goes on the tick he reaches a speed portal at his old place takes its speed first, as a size portal's size (one only at the new place waits a tick: 6 plays); a robot's press let go before he lands is none | Water #3 81764520, run18aq, 25692 and 28275: the play is exact to its death at 29168 with both | `GDLM_SPEEDHERE=0`, `GDLM_ROBOTLET=0` |
| a ball past a ceiling slope's low end without a tick level with it is thrown down with its whole ride as its contact point passes the end; a UFO dashing down (or sliding) over a block's end is the falling slope's there, and let go it slides on down; a UFO thrown off a ceiling slope's low end is thrown though a flat block is under him | Digital Descent 37456092, run18as, 9385 (-3.927 = 17/24 of the 1:2 launch at 4x); Rever Au Fond 108855943, run18ar, 3407, 3410, 3422, 4800 and 4806: both plays are exact to their deaths | `GDLM_BALLPAST=0`, `GDLM_DASHDOWN=0`, `GDLM_DASHDOWNON=0`, `GDLM_HELDFLAT=0` |
| a gravity portal only the bigger box of the mode he just became reaches, out of a spider, waits a tick, as a pad does out of a wave: of two opposite ones on one spot the later in the level string has the last word | NOT seen in GD yet: read off Firework 75206202, 5799,375, where the way on is upside down and every upright way died (11.8 %) | `GDLM_SPIDERBOX=0` |
| an upside-down ship riding up a slope is not lifted by a flat block level with its end that begins up to 2 short of it either | 81764520, 34070 (a thin one 0.5 short: 3 ticks more, to 9 over the top) | `GDLM_SHIPNEAREND=0` |
| ... nor is one going down a ceiling slope set under such a block at its end | 81764520, 34393: 3 ticks more down the line | `GDLM_SHIPNEAREND=0` |
| an upright UFO a yellow pad throws up under a ceiling slope meets the slope anew on the next tick, its ride counted from there | Rever Au Fond 108855943, 5291-5293: 16, -2, then -3.337 off the end (the old ride's 37 ticks gave -8.342) | `GDLM_PADANEW=0` |
| a UFO that flaps up into a ceiling slope's low end with its middle already past it is stopped and not thrown | 108855943, 5294-5295: 0, then -0.086. Without a flap it IS thrown (4805-4806: -2, -4.734) | `GDLM_PASTTOUCH=0` |
| a mini ship upside down is thrown off a falling ceiling slope's low end, as a full-size one | Water #3 81764520, 34397: 32 ticks, -8.342 | `GDLM_MINITIPUD=0` |
| a UFO that flaps on the tick a ceiling slope's low end throws him down keeps the flap's way up, nothing holds him under the end | 108855943, 5293: 1.55 up, -3.337 | `GDLM_FLAPEND=0` |
| the options trigger "controls on" with the button down counts as a new press though they were never off: a swing turns over (other modes unmeasured) | 108855943, 6503 (pressed 44 ticks before) | `GDLM_CTLAGAIN=0` |
| a big wave coming down behind a 45 degree peak dies with its box (half 5) under the peak when it is less than 8.08 (PEAKCUT's limit, 5.71 straight across) over the slope's line | 126113673, 21382 and 59075347, 6562: 7.61 and 8.06, dead; ten plays alive from 8.50 on. Tidal Wave 86407629, 14501: beside a slope just moved dead a tick sooner than ours (open) | `GDLM_CRESTBOX=0` |
| a big wave flying down onto a steep falling slope's peak (2:1) dies with the peak in its box and its middle less than 5.71 straight across from the slope's line: PEAKCUT's limit at 45 degrees | Digital Descent 37456092, 10325: 5.04. One death | `GDLM_WAVEFALLBIG=0` |
| a big wave just past a rising slope's peak, either way up, dies with its box's back corner over 0.78 deep in that slope (before: 1, a guess) | Digital Descent 37456092, 11625: 0.87 past a 1:2 slope, dead; alive at 0.60 to 0.69 (45 degrees: 13703326, 73667628, 900000141), one play from each of 130 levels read. One death | `GDLM_WAVEBACKLOW=0` |
| an orb touched two ticks back counts with the box he had then: a wave's small one, when a mode portal has changed him since | Digital Descent 37456092, 12472: a mini wave 2.8 under a red orb, a cube the tick after, pressed on the next: no orb. ONE sighting | `GDLM_WAVEWAS=0` |
| a press let go on the tick a portal takes him out of the wave is over: an orb met with the new mode's box on the next tick does not get the one tick a release is otherwise given (RING_KEEP) | Amethyst 119550490, run18df, 6422-6423: wave, UFO portal, pink orb. ONE sighting; still held it takes none either; a gravity portal there changes nothing (116662608, 11681, 7 plays) | `GDLM_WAVEKEEP=0` |
| a cube whose head a block stops right after a gravity change (GDLM_FLIPSAFE) does not turn until it falls faster than 2 x gravity (1.916), nine ticks; after a plain head bump it goes on turning | Digital Descent 37456092, 15199-15209; 119544028, 12496; 75206202, 22502: the angle exact in all three; 66 plain bumps turn on | `GDLM_FLIPSTILL=0` |
| a full-size cube upside down coming down on the high end of a falling 2:1 floor slope dies as its rear corner goes under the slope's line | Digital Descent 37456092, 15467: 0.37 under; on 1:2 and 1:1 slopes it lives 1.26 and 0.77 under (75206202, 15008; 8660411, 1976). One death | `GDLM_STEEPREAR=0` |
| an upright mini cube falling slower than a ceiling slope that comes down ahead of it is set 9 / cos(angle) under its line, its speed kept, until its box is under the low end | Digital Descent 37456092, 16203-16205: exact on both ticks (20.12 under a 2:1 line) | `GDLM_MINIPUSH=0` |
| a portal one 100-unit column past a ceiling slope that pushes him down has him where the push puts him, on that tick | Digital Descent 37456092, 16204: 0.95 in once pushed, 1.6 over it before. One sighting | `GDLM_DOWNCELL=0` |
| a flipped mini wave diving along a falling slope steeper than 1.5 dies within 5 x the steepness + 1.7 of its line (before: + 3) | 12.09 over a 2:1 line alive for 20 ticks (Digital Descent 37456092, 16522-16543), 7.15 dead (73667628, 4627); the cut between is a guess | `GDLM_SIDECUT=3` |
| soon after a gravity change (GDLM_FLIPSAFE), of two blocks a cube's head is in the farther one stops it; squeezed so into the block at its feet it stands at once. In a gap just its own height it stands on the same tick upright, a tick later upside down (no H block) | Digital Descent 37456092, 20579 and 20582 (475.000, 474.000); 20271 upright, 20368 and 20374 upside down | `GDLM_TWOHEADS=0` |
| a mini wave diving over a falling floor slope dies with its back corner over 1.1 deep in it (before: 1.4) | Digital Descent 37456092, 23859: 1.27 past a 45-degree slope, dead; 0.92 alive. The cut between is a guess | `GDLM_FALLCUT=1.4` |
| of two teleport portals (747) touched at once the first in GD's walk takes him (section, then the level's order), one in a switched or moved group too | Digital Descent 37456092, 24424: two on one spot, out at 715, not 775 | `GDLM_TPWALK=0` |
| a saw whose middle is past the player's side is measured to the CORNER of his box, level with him too; only over or under him it has its whole radius. One smaller than his half does nothing from the side until its middle is at his edge (no Fix Radius Collision) | our lab (`tools/ladderlab/sawlab.js`, saw 188, r 12.6): from below 12.65 lives, 12.55 dies; straight on 15.79 from his middle lives, 14.49 dies. Digital Descent 37456092, 26446; Haunted Gauntlet #2 110398067 run18zb; Tidal Wave 86407629 run18bu, 45468. No logged saw death speaks against it (102) | `GDLM_SAWCORNER=0` |
| a FALLING cube whose front has just reached the high end of a ceiling slope that falls ahead dies, his middle within 1 under that end's level, as a rising one does (HIGHTIP) | Leisure 149517742, 1352: 0.1 under, 0.23 in. ONE death; not 30 under it beside a 2:1 slope (151677971, 3006) | `GDLM_HIGHTIPFALL=0` |
| an upside-down wave flying up past a little floor slope under a D block is left alone while its middle is under the slope's box, then set on the line, no higher than the slope's top + its half, its speed kept | Slaughterhouse 27690100, 9878-9879: 98.2, then 113.771. ONE sighting | `GDLM_UDWAVEUP=0` |
| an upside-down UFO or ship whose head is in the high end of a floor slope a trigger moves towards him is set level with it, sent off at 1 (as a moved block does, CEILPUSH) | Crystal drops 152750722, 2758 (mini UFO, 0.75 in); neon 137210453, 8941 (5.15 in). The ship UNMEASURED | `GDLM_PEAKPUSH=0` |
| while a cube rides a 1:2 slope the jump snap neither moves him nor forgets nor remembers a block: thrown off its end he is snapped, where he lands, against the block from BEFORE the slope; a 45-degree slope makes him forget | Death #3 43537990, 1549: +1.00, the block 120 on and 30 up, ONE sighting; 45 degrees: 34447420, 1315; 9229228, 11417; GDLM 120, 35479. 2:1 UNMEASURED | `GDLM_SLOPEMEM=0` |
| a cube that a size portal grows past the end of the slope it has just come off is set level with the peak, its speed kept (the ship's rule, GROWTIP) | Zodiac 52374843, 4304: 273.55 -> 285.000. ONE sighting | `GDLM_GROWTIPCUBE=0` |
| the angle an old dash ended at is gone once he was a robot or a spider | Zodiac 52374843, 4302: -5.9, ours 40; a turned wave portal met two ticks late for it | `GDLM_DASHSTALELEG=0` |
| a cube on the ground whose press goes to a toggle orb jumps at the full speed of a held button; a pad that orb switches on (itself or by the toggle trigger it calls) throws him on that very tick, after the jump's step | Amethyst 119550490, 4771: 2.570 up, then a pink pad's 10.400. ONE sighting | `GDLM_CUBEHELDT=0`, `GDLM_RINGPAD=0` |
| a flyer a teleport puts with its head more than 6 deep in a roof is set under it, stopped, in the same tick, when it was clear of it where it came from | Slaughterhouse 27690100, 8300: out at 235, a roof at 240: 225.000 at 0. ONE sighting, the ship's | `GDLM_TPROOF=0` |
| a wave on a D block riding down a slope steeper than its own way stays on it, 5 / cos(angle) over the line, tick after tick | Slaughterhouse 27690100, 16543-16567: a mini wave grown on a falling 2:1 slope. ONE sighting | `GDLM_WAVESTEEP=0` |
| a cube carried on along a falling slope past its foot that a portal makes a spider is level with the foot the next tick, then falls on at 0.9 of the slope's speed | Plasma Pulse Finale 38655495, 4165-4167. ONE sighting | `GDLM_DNSPIDER=0` |
| a ship let go that still flies up at more than some 5 keeps its own speed up a climbing slope and past its top (a throw slower than that does not slow it); slower ones are at 0 from the first tick | Slaughterhouse 27690100, 11844-11863: 7.897 to 6.867 up a 2:1 slope at 4x, 135.795 after the top at 134.273. Not one a portal made of a cube on the slope (13095). Kept in all 9 rides of the ladder plays at 5.37 and more, 0 in all 19 at 4.715 and less | `GDLM_SHIPCOAST=0` |
| an area trigger about the camera (538 = -3) goes by what a still camera looks at when that object never moves, too | Swaggy 152702190, 7818: a speed portal shrunk by it is met a tick later. ONE sighting | `GDLM_AREASTILL=0` |
| two cubes made by a dual portal under a still camera (1914) have no band, and get none when it lets go | Swaggy 152702190, 8171-8179: both fall past where the floor and the roof would be. ONE sighting, cubes | `GDLM_DUALSTILL=0` |
| a swing is set on a block from 10 deep, as a cube (the ship: 6); its head from 6; a block GD met before that one does not lift it on | Happy Land 151163186, 6058: 9.09 under the top of a thin slab; Deep 152343286, 7843: head 9.62 in, flew on. ONE sighting each | `GDLM_SWINGSNAP=0` |
| a mini cube turned upright by a gravity portal the tick before goes down a steep ceiling slope at -2, along its line drawn on before its start, not up the floor slope at the same corner | Yatagarasu 28220417, 2143-2145. ONE sighting | `GDLM_MINITURNDOWN=0` |
| a falling swing just under two slopes' peak and past it is set level with it for a tick, then thrown off, as a ball | TurnOmori 151247337, 2482: 1.35 under, vy 0, then 2.762. ONE sighting | `GDLM_SWINGTIP=0` |
| an upright swing meets a ceiling slope 15 / cos(angle) under its line while it still rises too (not by its box's corner), and goes down it at -2 at least | TurnOmori 151247337, 2515-2530. ONE play; explains apokalipszis 143490003, 15363 | `GDLM_SWINGUNDER=0` |
| an upside-down swing that moves away from a ceiling slope more slowly than that falls is on it, at vy 0 | TurnOmori 151247337, 2619, 2919. ONE play | `GDLM_SWINGUDHOLD=0` |
| on a slope a ship and a swing turn to the slope's own angle: the ship 0.03039 / 0.03899 / 0.04755 / 0.05607 / 0.06877 of the way a tick at 0.5x to 4x, the swing twice that (the UFO's share). A turned portal meets them by that box | every ladder play with its turn logged, 2027-01-02: some 4,500 ticks of the ship, 160 of the swing, to 0.0001. Open: now and then one tick, mostly where one slope piece goes over into the next, is half again as fast (1 - (1 - k)^1.5) | `GDLM_SHIPSLOPETURN=0` |
| a swing that becomes a cube starts level, at 180 upside down; a ball at 0 | all 13 such portals of the ladder plays in GD | `GDLM_SWINGLEVEL=0` |
| an upside-down cube riding, or falling along, a ceiling slope that a gravity portal turns upright stays on the line that tick and leaves at the slope's launch for the ticks it rode; it then turns half as fast, the other way | TurnOmori 151247337: 2923, -13.690 after 400 ticks at 3x; 2937, -3.683. ONE play | `GDLM_PORTALOFF=0` |
| a cube's turn in the air goes by the strength a gravity trigger (2066) has set when the turn starts (a later change leaves it) | some 15,000 ticks of 12 ladder plays, 0.35x to 1.1x. Cube turns right within 0.3 degrees: 152554545 62 to 89 %, 151677971 80 to 94 % | `GDLM_SPINGRAV=0` |
| a teleport trigger (3022) takes a flyer out of its flying band for a tick too, so that he meets the portal it aims at, and that tick does not count as far over the band | keep it moving 152388952, 11186: from 490 (roof 1005) to 2025.000 into a ship portal; found from the design, then played: dead on the simulation's tick, 423 later | `GDLM_TRIGBAND=0` |
| a rotate trigger's centre that is turned by another one takes what both turn along: a saw circling a circling saw keeps its distance | Digital Descent 37456092 run18cdw, both saws logged every tick: within 0.1 of ours, a tick behind (before: 370 off) | `GDLM_CENTRETURN=0` |
| a wave made a ball, going down, whose new box reaches into a block over it is set under that block at once, its speed kept | 108855943, 8740 (14.6 in). One sighting; ship, UFO, upside down unmeasured | `GDLM_WAVEHEAD=0` |
| a wave going down made a cube or ball (upright) or a UFO (upside down), its new box in a ceiling slope that falls ahead: half / cos(angle) under the line at once; the UFO off at -2 at least; not where a size portal takes him on the same tick | 152895958, 9058; 19862531, 4489; 35418014, 16255; 59075347, 6779, all to 0.001; with a size portal: 26681070, 15856 | `GDLM_WAVEBIGPUSH=0` |
| a wave made a cube meets a turned portal behind the mode portal with its new box on the same tick, as the ball does | 27122654, 26106: cube and mini by two portals at 45 degrees in one tick. One sighting. Open: the slope then holds him to its line in GD, ours lets him fall 0.76 over it | `GDLM_TURNEDNEW=0` |
| an upside-down ball pushed up by a floor slope meets a portal of a later section (column, then row) from where it was pushed to | 108855943, 9346 (1.8 into a speed portal). One sighting | `GDLM_BALLPUSHED=0` |
| a dashing ball is on the next slope of a row, when that slope moves, as soon as its box touches it: on the line drawn on before the foot of a rising one, level over the high end of a falling one until its front (upside down) or foot point (upright) is past the low end. At rest: none of it | 108855943, 9351, 9443-9489, 10929-10945; at rest 11004, 11021 | `GDLM_DASHNEXT=0` |
| a held button does not turn a dashing ball over when it lands | 108855943, 10925-10930. One sighting | `GDLM_DASHNOTAP=0` |
| a dashing ball does not die in the upright back of the slope behind a peak | 108855943, 11024-11030 (a mini ball, 0.9 in, every second tick) | `GDLM_DASHBACK=0` |
| an upside-down wave with a D block armed meets a falling ceiling slope round: 5 / cos(angle) under the line at its middle, not by its corner | 86407629, 16905-16912 (7.07, 45 degrees). One sighting | `GDLM_WAVEUDFALL=0` |
| an upside-down mini cube rising past the high end of a ceiling slope, its box still over that end, lands on the slope's line drawn on past the end (from 1 short of it) and rides it until it jumps | 86407629, 21550-21553 (1:2, 4.5 to 11.7 past the end; 1.46 short of the line: not yet). Society 127323087, 9178-9196: he rides on 24.2 past a 1:3 one's end, to his press. Two sightings; where it ends by itself and full size unmeasured | `GDLM_UDPASTHIGH=0` |
| a mini upside-down ship held down a ceiling slope is thrown off its low end at the full launch too, moved by its own speed on that tick | 81764520, 34396 (-5.534 moved, then -8.342: 1:1 at 3x). One sighting | `GDLM_UDMINIOFF=0` |
| a mini ship held up a slope: level with the top for a tick, its own speed kept and moved by on the next, the tick of the throw | 81764520, 19081 (3.515). One sighting; full size unmeasured | `GDLM_TOPOWN=0` |
| a falling full-size ship is held on a rising slope's top for a tick and thrown off it with level blocks behind that top too, as the ball | our rated 142, 4313-4314: 1.4 under a 45 degree top, then 2.222. One sighting | `GDLM_SHIPTIPFLAT=0` |
| split into two on the tick a mode portal is taken too, met after the dual one: player 2 is made in the OLD mode at its whole speed turned round, and takes the mode portal himself on his first step; with a gravity portal on that tick as well he also loses three quarters of his speed | all four such plays, to 0.001: 75206202, 1640; 19862531, 11053; 119544028, 12669; 91791295, 8598 (the last two with gravity) | `GDLM_OLDMODE2=0` |
| a dual portal met in the middle of player 1's dash: player 2 does not dash along, he falls | 75206202, 7913. One sighting | `GDLM_P2NODASH=0` |
| the level's own ground under a flying band counts as moving while a zoom or camera offset eases: it holds a player but does not stop him, and a SHIP with the button down (used up or not) is set 1 over it, stopped, and flies off from there | our rated 140, 5631-5675; the ship's jump to 16.000 in 13 more plays of our own levels (HouseAdventure, ThumperJumper, hellgate full) | `GDLM_GROUNDEDGE=0` |
| a flying band on the ground at a zoom out: its roof comes down with a later zoom in, the band's height / zoom over the ground, before its floor leaves the ground; a later zoom out does not lift it (RainbowRoad v10) | our rated 141, 11065-11071: 364.240, 363.598 ... to 0.001 | `GDLM_ROOFZOOM=0` |
| a portal is met where his own step took him, before a block puts him back, also when that is a few hundredths (the gravity of a standing player), not only from half a unit on | 75206202, 13695-13697: an upside-down mini cube level with a 3x portal's edge has it two ticks later. One sighting; not by a flying band's own edge, which holds him first, nor by the level's ground (62995779, tick 1) (Water #3 81764520, 33572) | `GDLM_LIFTMIN=0.5` |
| an upside-down cube going off a level block's end where a ceiling slope climbs away: the block has him level first, so the slope takes him only if his middle was under it while its line was still lower (Erebus 31462941, 11898); else he stays level to the block's end and falls on freely | Tidal Wave 86407629, 21524-21736, player 2: exact for 200 ticks. Two sightings in one rule with CEILRAMP | `GDLM_LEVELFIRST=0` |
| an upside-down cube a slope threw off on the tick before does not jump on a press | 86407629, 21737: a mini one at -7.392. One sighting | `GDLM_LATETHROWN=0` |
| player 2 made while player 1, a spider, has just been teleported onto something: as DUALDROP, with the teleport's 1 still on | 75206202, 15859: 472.154, vy -1.129; the next play, 15860, where he teleports and stands within the tick: the same. Two sightings | `GDLM_DROPLAND=0` |
| a cube rising with its front at the high end of a ceiling slope that falls the way it runs, its middle under that end and nearer than 15 / cos to the line drawn on before it, dies as its box meets it | 75206202, 16096. One death | `GDLM_HIGHTIP=0` |
| a wave just past a rising slope's top dies when the back corner of its box is over 1 deep in that slope | Stalemate Redux 37398911, 5136. ONE sighting | `GDLM_WAVEBACK=0` |
| a UFO goes up through a one-way platform (143) with its head; a ship is stopped by it (27973097, 11160) | Supreme Lab Factory 126113673, 5629 | `GDLM_FLYONEWAY=0` |
| a passable block (key 134) lets a ship up through it from below; the breakable 143 stops it | seen in GD 2027-01-01 (the clear of Society 127323087, run18ap, 18302-18318, as in the simulation); read off 33465,405, where a ship off a green orb has no other way on | `GDLM_PASSFLY=0` |
| the upright back of a falling slope is a wall for spider, robot, ball, ship, UFO and swing too: dead as the inner box (4.5) reaches it while his middle is before it, as the cube | Water #3 81764520, run18ak, 24020 (a spider; the other modes by the same rule) | `GDLM_SLOPEBACK=0` |
| ... and for an upside-down player too, under a roof flush with the slope's peak: dead as the inner box (4.5, a mini one too) reaches the back | Plasma Pulse Finale 38655495, run18de, 19279: a mini spider 8.1 under the peak, dead at 4.24, alive at 5.28; GD names no object (the other modes by the same rule) | `GDLM_SLOPEBACKUD=0` |
| an upside-down cube on a ceiling slope that takes a gravity orb leaves with the slope's launch, and the slope only pushes it | Erebus 31462941, 11653. ONE sighting | `GDLM_FLIPOFF=0` |
| a mini cube under a thin flat ceiling (under 3 high) goes up the ceiling slope at its end as soon as its foot point is past; under a full block at the block's end (9229228, 1020) | Erebus 31462941, 11898 | `GDLM_CEILRAMP=0` |
| a mini UFO rising under a ceiling slope that climbs away dies when the line is under 15 over its middle | Sakupen Hell 23262780, 9367 and 9403 (14.79 and 14.70 dead, 15.20 alive) | `GDLM_MINIUFOHEAD=0` |
| an upside-down ship pushed up along a rising floor slope keeps its own speed on it, held too; the launch at the end only makes it faster | Bloodbath 10565740, 1777-1786 | `GDLM_SHIPKEEPUD=0` |
| in a linked dual an orb player 2 takes as the button goes down turns player 1 before either moves | Erebus 31462941, 10865. ONE sighting | `GDLM_LINKPRESS=0` |
| a ship is caught on a rising slope from up to 17 under its foot, sinks at its own speed (at least 2) held and 0 let go, and made mini on it is thrown off with the launch | Fexty 25449475, 4254-4297. ONE sighting | `GDLM_SHIPDEEP=0` |
| a gravity pad a wave meets on a D-tiled face turns it before the face is asked, so the face does not hold it back that tick | Sakupen Circles 76962930, 6735. ONE sighting | `GDLM_PADTURN=0` |
| the solo portal (287) is 41 wide as the dual portal, not 34; when player 1 meets it player 2 is gone before it moves that tick | 30 of 30 duals that end in recorded plays (half width 20.49-20.78); Sakupen Circles 76962930, 7084 | `GDLM_SOLO41=0`, `GDLM_SOLOFIRST=0` |
| a mini wave flying against its gravity beside a slope steeper than 45 degrees dies as soon as its middle is within 5 x the steepness + 3 of the line | Acheron 73667628, 4627; Sakupen Hell 23262780, 10409; alive at 13.1 and more over a 2:1 slope. The limit between 11.3 and 13.1 is a guess | `GDLM_WAVESIDE=0` |
| a wave rising into the flat underside of a slope dies by its box, past the slope's end too | 6939821, 9376. ONE sighting | `GDLM_WAVEBASE=0` |
| a cube rising past a block's underside (up to 6) that turns into a ship is set under the block the same tick | ICE Carbon 814678, 496 (3.6 in); not at 9.4 (The Hell origin 29386981, 5510) | `GDLM_SHIPUNDER=0` |
| a ship thrown off a slope's top faster than 8 is not cut to 8, it comes back by itself | Fexty 25449475, 3760-3763 | `GDLM_SHIPOVERTOP=0` |
| a held ship leaves a falling slope from speed 0, not the slope's | Fexty, 4093 | `GDLM_RIDEZERO=0` |
| an upright ship made mini while a ceiling slope pushes it down is thrown off that slope | Fexty, 4277 | `GDLM_SHRINKUP=0` |
| a falling cube is not caught by the corner of a block whose top lies under a slope that rises from there | Fexty, 7042; a block only level with the slope before it does catch (28179535, 27448202) | `GDLM_BLOCKBEHIND=0` |
| an upside-down cube under a ceiling slope for one tick turns toward the slope's angle that tick | 93 ticks of recorded plays; Future demoness 9229228, 1710 | `GDLM_CEILTURN=0` |
| a cube at the top of a slope is thrown off for a tick when a less steep slope carries on | Future demoness, 2516; into an equal or steeper one it rides on, 30 of 30 | `GDLM_STEEPOFF=0` |
| a mini upside-down cube is caught by a ceiling slope's line drawn on before its high end, as a full-size one | Future demoness, 11603 | `GDLM_MINIHIGH=0` |
| a thin line with its top level with the low end of the ceiling slope does not stop the cube sliding under it | Future demoness, 11632 | `GDLM_LINELOW=0` |
| slopes made of thorns (363, 364, 366, 367) are hazards: once his box is in the slope's rectangle a player whose middle is over (under) one dies when his feet (head) are within 5.85 of the face under his middle (1:2), 9.4 (2:1; 45 degrees between them, a guess) | Erebus 31462941, 14638 and 14666; Sakupen Hell 23262780, 7606, 9367, 9403, 10409; 4243988, 16682. No play ever rode one | `GDLM_SPIKYSLOPE=0` |
| a pad whose edge the player's box just meets is taken, as a spike or a portal is | Acheron 73667628, 5891 (a UFO under a block, the blue pad's low edge at the block's) | `GDLM_PADMEET=0` |
| an upside-down UFO thrown off a steep slope over 6.4 keeps that speed and gains, as the ship does | Acheron 73667628, 5953 | `GDLM_UFOOVER=0` |
| an upside-down cube a ceiling slope throws at its end keeps that tick's gravity step, 0.0486 (not one that met the slope only the tick before) | Fexty 25449475, 7364 (then a tilted portal met a tick later) and 4 more plays | `GDLM_UDTHROW=0` |
| dual: a gravity portal player 1 has already used is new to player 2 | Fexty 25449475, 8591 | `GDLM_P2FRESH=0` |
| a cube rising faster than 5 that a rising slope catches is carried up along it without landing: keeps its speed, a held button does not jump until it is down to 5; that time counts for the throw at the top | Fexty 25449475, 10268-10280; 26095850, 6784 | `GDLM_RISEON=0` |
| an upside-down cube flying off head-first into the thin low end of a slope on its head's side dies (that point nearer its middle than 0.9 of its half) | Future demoness 9229228, 12098, ONE sample | `GDLM_TIPHEAD=0` |
| the small box (9) touching a block's side exactly kills, no overlap needed | The Hell zone 142942, 12728, ONE sample | `GDLM_INNEREDGE=0` |
| a wave past a slope's thin low end dies when its middle crosses the slope's line drawn on past that end, its small box still over the slope; with only a corner in it lives | Acheron 73667628, 8255; alive: 28794068, 76962930, 25706351 | `GDLM_WAVEPAST=0` |
| an upside-down ball or mini cube coming down slower than the ceiling slope it meets is held by it (speed 0, thrown at the low end) as one going up is | Sakupen Hell 23262780, 8986-8994; Future demoness 9229228, 12100 | `GDLM_UDBALLSLOW=0` |
| a mini cube that came so onto the slope's line before its high end is let go at the low end (0.216), not thrown | Future demoness 9229228, 12125, ONE sample | `GDLM_SLOWLINE=0` |
| an upside-down ball is pushed up along a rising floor slope at its head, keeps its own speed, and is thrown at the top if the throw is faster; pushed into a block it dies | Sakupen Hell 23262780, 9042-9079 | `GDLM_BALLUP=0` |
| a mini ball flying away from a block at its head lives with its small box still in it, its head within 10 of that side | Sakupen Hell 23262780, 9223, ONE sample | `GDLM_HEADPAST=0` |
| a cube that a portal turns into a ship is held by a block its head went into on that very tick | Future demoness 9229228, 11648, ONE sample | `GDLM_PORTALHEAD=0` |
| a cube held in a gap its own height under an H block stands again on the tick its jump is stopped: it jumps every tick, and at the floor's end is held up a tick longer | Acid #3 124602136, 2414; 141079854, 655 | `GDLM_HEADSTAND=0` |
| a ball turned over in the air rolls 0.85 / 1.2 = 0.7083 of its ground roll, not 1 / sqrt 2; 0.2 degrees over a flight decide when it meets a turned portal | 180,000 ticks of the ladder plays, every speed, both sizes; Fire #1 27732941, 5773 | `GDLM_ROLLAIR=0` |
| an upside-down robot flying up past a ceiling slope's low end is held at it a tick and thrown off, as the ball is, a level block behind or not | Lava #2 28794068, 7433, ONE sample | `GDLM_ROBOTTIP=0` |
| the hazards of a tick are met last, after its portals: a wave made UFO beside a spike dies of it at once with the UFO's box | Bloodbath 10565740, 11131, ONE sample | `GDLM_HAZLAST=0` |
| a cube a portal turns into a ship meets the other turned portals of that tick flat, as the ship | Bloodbath 10565740, 9728, ONE sample | `GDLM_CUBESHIP=0` |
| a wave meets a turned hazard with its box turned as it is drawn | Acheron 73667628, 8356, ONE sample | `GDLM_WAVEHAZ=0` |
| a wave down along the far side of a 45-degree peak, less than 8 over the line, dies once its box is clear of the peak (8.5 lives; lying on the line lives) | Supreme Lab 126113673, 21382; Stalemate Redux 37398911, 5136 | `GDLM_WAVEPEAK=0` |
| 1717, 1718, 1723, 1724 are thorn slopes too, reaching about 1 less far than 363-367; a wave rising along a rising 45-degree one dies at 12.057, falling along a falling one it lives | Stalemate Redux 37398911, 11458 and 6672; Cataclysm 3979721, 16528 and 15733 | `GDLM_SPIKYSLOPE=0` |
| a flyer standing on a block in a gap lower than itself stays on the floor | Supreme Lab 126113673, 5826-5839; Stalemate Redux 37398911, 10950 | `GDLM_FLYFLOOR=0` |
| a flyer teleported off its band's floor on the tick that floor stopped it keeps its speed | Avernus 89496627, tick 1, ONE sample | `GDLM_TPFLOOR=0` |
| an upside-down mini cube run down a ceiling slope onto a block that carries on level stays on it, no throw | Future demoness 9229228, 12127, ONE sample | `GDLM_UDSTAY=0` |
| of two orbs he touches at once a press takes the one touched longest, not the first in the level's order; two met on one tick: the level's order (stacked orbs) | Silent Club 462797, 6136 | `GDLM_ORBSEEN=0` |
| a UFO leans back as it rises: 0.0175 of the way a tick to 0.4 of its flight's angle, 5.73 degrees at most when it falls, 0.1 on its first tick; turned portals and pads meet the leaning box (5,000 ticks, to 0.0008 degrees) | Bloodbath 10565740, 11221 and 11604; Supreme Lab 126113673, 12008 | `GDLM_UFOLEAN=0` |
| a button held out of a ship or wave takes an orb after the first move in the new mode, not before it | Acheron 73667628, 9569, ONE sample | `GDLM_FLEWORB=0` |
| the late jump of an upside-down cube off its ledge ends when a portal turns it upright | Bicycle 120432, 12548, ONE sample | `GDLM_OGPORTAL=0` |
| a ship riding up a floor slope is not lifted onto a thin upright line that ends under the slope's surface | Stalemate Redux 37398911, 12301, ONE sample | `GDLM_SLOPEPOST=0` |
| a black orb taken by a standing cube counts as a landing: the held button's jump on the next tick has its full speed | Zodiac 52374843, 562, ONE sample | `GDLM_BLACKLAND=0` |
| a ship held up against a ceiling slope that climbs away goes up along it, and past its high end while the middle of its tilted top is under it | Yatagarasu 28220417, 120-144, ONE sample | `GDLM_SHIPSTICK=0` |
| a gravity portal met before the teleport portal in GD's walk flips him on the teleport's tick | Amethyst 119550490, 824, ONE sample | `GDLM_TPGRAV=0` |
| the block that stops an upside-down cube carried along a ceiling slope's line is stood on only the tick after | Plasma Pulse 38655495, 1051-1053, ONE sample | `GDLM_CARRYWAIT=0` |
| a cube riding a floor slope is not set on an upright line's end at the slope's own end | Plasma Pulse 38655495, 2989 and 3639 | `GDLM_POSTBY=0` |
| a blue orb that turns a standing cube onto the block right over it is a landing: the held button's jump on the next tick has its full speed (GDLM_BLACKLAND's twin) | Acheron 73667628, 10231, ONE sample | `GDLM_BLUELAND=0` |
| an upside-down UFO set on top of a block with less room over it than it is tall is squeezed: dead | Bloodbath 10565740, 21820, ONE sample | `GDLM_LIFTSQUEEZE=0` |
| a flyer or ball teleported under the level's own ground is back on it two ticks after | Stalemate Redux 37398911, 14463, ONE sample | `GDLM_TPGROUND=0` |
| each object of a group that follows the player's y (1814) goes by its own height: 49 speed portals spread over a level all come to the player | 49896559 5602 | `GDLM_PFEACH=0` |
| a flipped ship riding a floor slope that is a little over the end of its line is thrown at once, with no tick held level with the end | 26681070 3274 | `GDLM_EDGETHROW=0` |
| the first size portal of a level counts as a size change too: a ship made mini on a slope is thrown off it | 26681070 3341 | `GDLM_FIRSTSIZE=0` |
| a mini ship that leaves a slope's top faster than the launch keeps its own speed | 42584142 43 | `GDLM_TOPKEEP=0` |
| a flipped cube beside a floor slope is set under its flat underside with its head up to 10 over it, as at a block | 45866767 445 | `GDLM_UNDERSIDE=0` |
| two pads on one tick under a cube on the level's own floor: it stays at the floor's height as they throw it | 75206202 1 | `GDLM_FLOORPAD=0` |
| a wave that turns into a cube with its new box in a falling slope is on the slope's line the same tick | 73667628 14271 | `GDLM_WAVESLOPELAND=0` |
| a ball a blue pad turns off its ceiling has no late tap left | 10565740 26568 | `GDLM_BLUEOG=0` |
| an object a move trigger locks to the player's x goes with him on the same tick, not one behind | 28220417 324, 37187779 18061 | `GDLM_LOCKNOW=0` |
| a ball too that falls faster than a falling slope is on its line as soon as its step ends less than a unit over it | 37456092, 2389 (0.99 over) | `GDLM_BALLNEAR=0` |
| held level with a moving slope's high end, a player stands on the block that moves with it under him, and sinks with that | 37456092, 3437-3449 | `GDLM_TOPCARRY=0` |
| a ball coming up a slope to a block a trigger raises is lifted onto it from up to 10 under its top, stands a tick, then leaves with the slope's launch | 37456092, 3565-3566 (5.5 under, vy 2.999) | `GDLM_BALLRISE=0` |
| the wave past a 45-degree peak dies up to 8.07 over the falling line: 8.061 dies, 8.084 lives | GRIEF 149992717, 582 and 581 | `GDLM_PEAKCUT=8` = the old guess |
| the upside-down mini cube that stays on the level block after a ceiling slope is thrown all the same when its middle is past the slope's end on the tick it leaves the line | Artificial Ascent 27122654, 7741 (0.68 past, -6.006); Future demoness, 1.39 before the end, stays | `GDLM_UDPASTEND=0` |
| an upside-down cube falling up fast past the end of a block, beside a ceiling slope that climbs away from there, is not caught by the block's last bit | Tartarus 59075347, 5440 (0.94 over the block; the slope's spikes kill him the next tick). ONE sighting | `GDLM_SLOPEAWAY=0` |
| a ship's press on a toggle orb and another orb on one spot works both, as a UFO's and a robot's (kA40 off) | Avernus 89496627, 418: a blue orb. ONE sighting | `GDLM_SHIPTOGGLE=0` |
| a multi-activate toggle orb takes one press once, the other orb on the spot gets it next | Avernus 89496627, 418 | `GDLM_TOGGLEONCE=0` |
| a speed portal sets an air ball's turn back to its ground roll at the new speed, from the tick after | some 90 passes in the recorded plays; Amethyst 119550490, 1886 (its turn decides when a tilted portal takes it) | `GDLM_ROLLSPEED=0` |
| a size portal gives a ball still turning by its ground roll the new size's roll at once; one turned by an orb or a flip mostly keeps its turn | some 40 passes; three where the orb-turned ball changed too are open (3979721 9913, 28255647 9237, 25969464 5525); Amethyst, 1960 | `GDLM_ROLLSIZE=0` |
| a force block pushes a UFO 0.6 of the cube's push | Amethyst, 2551-2580. ONE sighting | `GDLM_FORCEUFO=0` |
| an upside-down robot meets a ceiling slope by the cube's rules | Zodiac 52374843, 4049, mini. ONE sighting | `GDLM_ROBOTUD=0` |
| an upside-down ship made mini on a ceiling slope is thrown off by the ticks it rode, without one more | Sonic Wave 26681070, 3341: -6.330 after 22 ticks; Fexty 25449475's second player, 4285 | `GDLM_SHRINKTIME=0` |
| when player 2 meets the solo portal, player 1 goes on from there with its own turn (same mode) | Bloodlust 42584142, 11381. ONE sighting | `GDLM_SOLOTURN=0` |
| BALLUP's push ends the ball's last-moment tap: a press while it is pushed up does not flip it | Sakupen Hell 23262780, 9045, ONE sample | `GDLM_BALLUP=0` |
| WAVEUNDER's death does not come from a slope that carries another one on in one line | Lava #2 28794068, 9759, ONE sample | `GDLM_WAVERUN=0` |
| a speed portal taken on a slope's last tick does not change the throw off it: the old speed's launch | Sonic Wave 26681070, 3903: a mini ship, 6.906 = the full 2x launch, now at 0.5x. ONE sighting | `GDLM_OLDSPEED=0` |
| a mini UFO leaves a falling ceiling slope the tick its point passes the end, with the slope's launch, as the full-size ship | Athanatos 75455747, 5607: -4.628 after 20 ticks, exact. ONE sighting | `GDLM_UFODROP=0` |
| an upside-down ship on a rising floor slope is held by the slope to its end; the level block after it and the slope falling away from the same end wait | Sonic Wave, 4703-4709: thrown at 2.425 = 13 ticks. A full-size UFO IS lifted by the block (137210453, 7716, 7733). ONE sighting | `GDLM_UDSHIPCARRY=0` |
| a UFO on a slope turns to the slope's angle by 0.0603 / 0.0772 / 0.0939 / 0.1105 of the way a tick (0.5x to 3x; 4x carried on, UNMEASURED), not by its lean | 22 plays, some 700 ticks: floors, ceilings, both gravities, 1:2, 45, 2:1. Decides when a turned portal takes it: Athanatos, 5708. OPEN: in 75191065, 113410989 and 114044570 the UFO rolls on at the cube's 1.74 degrees a tick | `GDLM_UFOSLOPETURN=0` |
| portals are met where the tick's own step put him, before slopes and blocks move him (every mode; the cube's PORTALLIFT was one case); a gravity portal turns a slope rider before the slope is met | Athanatos, 11769: a mini ship 3.3 lower by a slope is in the wave portal a tick later; 28794068, 6494; 25449475, 4277 (portal, shrink and throw all in one tick) | `GDLM_PORTALMOVED=0` |
| a ship under a falling ceiling slope that turns wave is thrown off it the same tick with the ship's launch | Athanatos, 11770: -4.734 = 0.4 of the 2:1 launch at 3x. ONE sighting | `GDLM_WAVEOFF=0` |
| a flyer between a block and a ceiling slope coming down on it is held by the block until his box is off its end | The Golden 60978746, 3438. ONE sighting | `GDLM_SQUEEZEHOLD=0` |
| an upside-down UFO (ship) a moved block lifts off its rising floor slope is thrown on with the slope's launch | 137210453, 7717: 3.453 after 12 ticks. ONE sighting; a flap on that same tick (7733) is open | `GDLM_LIFTEDOFF=0` |
| an upside-down ball thrown off a ceiling slope's low end stays thrown: twin slopes do not catch it again, they only push | Tidal Wave 86407629, 2835-2849. ONE sighting; when it is held again is a guess. OPEN: 2831-2833, set 15 under the slope's bottom at once | `GDLM_BALLTHROWN=0` |
| a wave a portal turns into a UFO with its new feet in a block (a one-way one too) stands on it at once | Lava #2 28794068, 10009, ONE sample | `GDLM_PORTALFEET=0` |
| an upside-down ball thrown up at a ceiling slope that climbs away from it is on it a tick sooner than it gets there, and stays on it, as the cube (UDREACH, UDSTICK) | 4243988, 8718 on: exact to 9406 with it | `GDLM_BALLREACH=0` |
| an upside-down ball's tap under a ceiling slope that falls ahead of it takes a quarter of the slope's launch, as an upright one on a rising floor slope | five taps: 4243988 (8364), 13703326 (4204), 75191065 (6304), all exact; 18025697 (6788), 19862531 (6756) at the slope's end: the tap is right, GD adds a launch a tick later (open) | `GDLM_UDBALLTAP=0` |
| a UFO off the low end of a ceiling slope whose box already touches a flatter one falling on from there is put on that one's line drawn on before its start, not thrown off | 75603568, 5008-5020; leaving that line at 5021 GD has 0.097 more speed down (open) | `GDLM_NEXTCEIL=0` |
| a touch trigger touched only edge to edge is met | Acid #3 124602136, 2385: a toggle inside the landing block puts a block right over the cube, so a held jump goes nowhere; the sim now dies on 2497, GD on 2498 (it leaves the block a tick later at 2414: open) | `GDLM_TOUCHEDGE=0` |
| a landing cube turns to the square nearest to its turn cut to whole degrees, a tie toward 0 (45.6 back, -135.9 on); the turn is then brought within 360 either way by 720 | 5,623 landings of the recorded plays; 27732941, 1944: 10 degrees off from there, so a turned speed portal was met a tick late (2279) | `GDLM_LANDINT=0` |
| a cube that walks off an edge starts to spin on its second tick in the air | every play (27732941, 1283; 12107595, 1086, 1603, 1848): rotation as in GD on all 2,283 and 2,633 cube ticks of those two | `GDLM_EDGESPIN=0` |
| a UFO held for a tick at the top of a slope it rides with the button down keeps its climbing speed 2 (other modes 0) | 75603568, 4976-4977 (then 2 less a tick of gravity: 607.921) | `GDLM_UFOTOP=0` |
| the triggers of a "spawn ordered" group (441) start one after another, each its x distance from the first one later at 1x speed (311.58 units a second), parts of a tick kept | 116662608, 493-690 (45 units = 34.66 ticks: the board under the cube agrees to 0.001; at once it was 2.3 off) | `GDLM_SPAWNDELAY=0` |
| a mini cube that comes down past a rising slope's peak is set level on it once its feet are a unit under it, and still counts as on the slope: its jump has a quarter of the launch on top | 76421638, 998-1000 (0.23 under: falls on; 1.62 under: held; jump 8.818, not 8.496) | `GDLM_PEAKTOP=0` |
| a cube that leaves a slope as it goes through a portal spins back at half speed, as without the portal | 76421638, 742 (then the upright cube dies on a small turned spike at 1695, as in GD) | `GDLM_SPINPORTAL=0` |
| the peak of `GDLM_CUBETIP` counts from a unit before it | 91446593, 1021-1022 (0.39 short, 0.04 under the line: not caught, held at the top the tick after). ONE sample; the 22 main levels and 284 community plays are no worse with it (2026-12-28) | `GDLM_TIPNEAR=0` |
| a held button that took a toggle orb (1594) as a robot does not make him jump where he lands, as after every orb | 63521554, 13651; yellow and blue orb 28200611, 27873500 | `GDLM_TOGGLEROBOT=0` |
| OPEN: an upside-down UFO sliding down a ceiling slope into the side of a block 13.4 past its underside is put under the block (level 651.25), then thrown off at -2.762; ours slides on | 91791295 second player, 7041. Our landing takes 10 at most. He flaps on that very tick (a held press that starts there) and his centre is 1.6 outside the block. About 110 plays searched for a slope rider entering a block's side 8 to 25 deep: no second case is set on it (an upright UFO 11.4 deep, 152826956 tick 8393, goes on), so no rule yet | - |
| the player's box is taken anew for every 100-unit cell of the walk over the objects: what lies in a later cell than the portal that ended the WAVE is met with the new mode's box, in the same cell still with the wave's | new box: Crimson Planet 45866767, 3717; Abyss 49896559, 6606. Old box: 75603568 7290, 3325797 11489, 152803582 9498, 23262780 4652. For every mode change (`=2`) two plays get worse: open | `GDLM_MODECELL=0` |
| a block between two slopes of one rising line, or a thin post there, does not catch a falling cube | Abyss 6627; 25706351 13081. No slope before it: it does (38655495 4038, 28179535 2975, 27448202 24285) | `GDLM_RISELEVEL=0` |
| a held button takes an orb the walk meets AFTER the portal that ended the wave or ship, the same tick | Abyss 6825. An orb before the portal waits a tick (Acheron 73667628, 9569) | `GDLM_PORTALORB=0` |
| the mini ship leaves a ceiling slope as the mini UFO does (UFODROP) | Sonic Wave 26681070, 5150: 6.906. ONE sighting for the ship | `GDLM_UFODROP=0` |
| a mini cube upside down that jumps off a slope and is caught up by it is pushed on and keeps its speed, no landing | Tidal Wave 86407629, 6768. Upright it lands (25449475, 10280). ONE sighting | `GDLM_JUMPCAUGHT=0` |
| a flyer pressed to a ceiling that moves away goes with it at 4 times its step a tick; one that takes off slower than its rising floor has the floor's speed | The Golden 60978746, 4338, 4608, 4683; 28200611, 5284-5414 (ship and UFO). Swing by the same rule, not seen | `GDLM_CEILAWAY=0` |
| ...and a gravity portal met on that very tick leaves him standing on the ceiling, at rest | The Golden 60978746, 5066. ONE sighting | `GDLM_CEILAWAY=0` |
| a ball going along a 2:1 slope that meets the end of an upright line level with the slope's end is put on (or pushed under) it at once, and thrown the tick after with the slope's launch for the ticks it was on | Sonic Wave 26681070, 8010 (up, 9.798) and 8047 (down, -6.940); 104679338, 2067 (down, -4.491). NOT on 45 degree and 1:2 slopes (27786218, 5521; 4243988, 7954). Upside down and mini not seen | `GDLM_BALLPOST=0` |
| a falling ball whose head is just inside the underside of a block a trigger moved is pushed out under it, its speed kept | Digital Descent 37456092, 2883 (0.5 deep). 4.6 and 4.9 deep it falls on (152685340, 2883; 27786218, 6916): the sim's limit is 1, the edge is open. ONE sighting | `GDLM_BALLPUSH=0` |
| the dual portal's box is 41 x 90, not 41 x 86 | Plasma Pulse 38655495, 4180: player 2 comes a tick sooner, and the play then goes as in GD to its death. ONE sighting; the solo portal too, below | `GDLM_DUAL90=0` |
| a wave that flies into the tall upright end of a slope ahead of it dies as on a block's side | Sonic Wave 26681070, 11085 (mini, 1.9 in, 6.9 under the top). 15 plays live with up to 1.15 in, or up to 0.86 from the corner: the limits are 1.2 and 1. Ceiling slopes by the same rule, not seen | `GDLM_WAVEWALL=0` |
| a wave flying along a 45 degree thorn slope of the newer kind (1717) dies as near as on the older ones (12.1 from the face), once its box is over 1 in the slope's rectangle | GRIEF 149992717, 1413 (11.72). ONE sighting for the newer kind | `GDLM_SPIKYWAVE=0` |
| an orb turned off the grid is touched only when the upright box around it meets the player's upright box too, as well as the two turned boxes | Firework 75206202, 1756 (two plays: 0.23 past the upright box, 2 in by the turned ones: not taken; a test play with the press 8 ticks earlier: taken); Poison #2 29094196, 15157 (two plays) | `GDLM_ORBBOX=0` |
| an orb that turns gravity, taken by a button already held, turns a ball's roll round a tick sooner than one pressed inside the orb | 86 of 86 held ones, 528 of 528 pressed ones not; Athanatos 75455747, 13945: 6.6 degrees off at a turned teleport portal at 14092 | `GDLM_ROLLHELD=0` |
| two toggles of one group fired on the same tick: the last one fired has the last word | Society 127323087's start (its attempt check); no recorded play else changes. Not yet seen in GD past that start | `GDLM_TOGORDER=0` |
| a press on the tick after a pad threw an upside-down cube off its ceiling is no jump | 72282, 3641 (two plays) | `GDLM_PADOGCUBE=0` |
| an upright ship or UFO flying up under a floor slope's flat underside is stopped there, vy 0; when really rising (over 1) up to 6 in | ship 17250385, 7064-7066 (two plays); UFO 8660411, 15021 (two plays); not at rest: 126113673, 21970 | `GDLM_FLATUNDER=0`, `GDLM_FLATDEEP=0.5` |
| a flyer's reach of 6 to a block's top holds where he was before the tick's move too | 214523, 10594 (two plays): 5.8 under before, 6.3 after | `GDLM_FLYFROM=0` |
| a block whose top is a little lower and that is met first is landed on for a moment: the jump snap compares with it | 152755949, 9052; 151475804, 4820 (two plays); 151247337, 1422; 149517742 | `GDLM_LOWFIRST=0` |
| an H block does not save a falling cube whose kill box meets a block's side | 34851342, 11621 (two plays) | `GDLM_HFALL=0` |
| a mini wave rising into the base of a falling 2:1 floor slope dies, less than 13 under its line | 26681070, 11083 (ONE play) | `GDLM_WAVEIN=0` |
| a group that only a touch trigger (1595) switches is switched for its spikes and blocks too (the simulation switched the group and left them solid) | 40937291, 8739: cleared in GD | `GDLM_TOUCHDYN=0` |
| a pad ends a robot's held jump, also when it lands, jumps and meets the pad in one tick | 150410719, 8806 (two plays) | `GDLM_PADROBOT=0` |
| ... not when the button goes down on the ground on the very tick he meets the pad: the hover goes on with the pad's speed (ONE sighting). 36 ticks into a hover the pad ends it (Force #3 110772842, 6206) | Plasma Pulse Finale 38655495, 10357-10382: 16.000 for 25 ticks | `GDLM_PADHOVER=0` |
| a full-size UFO off a ceiling slope's low end is thrown by the launch as the mini one is | 8660411, 14945 (two plays): -5.467 at 2x after 19 ticks | `GDLM_UFODROPBIG=0` |
| a mini ship along the floor is not lifted onto a slope whose lowest level is over its middle and 10 over its feet | 75243812, 6675 (two plays). Open there: 8097, player 2 between a moving block and a ceiling slope (the plays record player 1 only) | `GDLM_SHIPLOW=0` |
| with a moving object near, portals, pads and orbs are met in object order, 100 units after 100 units, as without one; what is left of x 0 belongs to the first hundred | 18025697, 6111 (three plays: a gravity portal a tick after the UFO portal listed behind it); 150404577, 16; WORLDWIDE 145352194, 2 | `GDLM_DYNWALK=0` |
| the tick a spider teleports in does not kill, the spike it ends in counts from the next one | 75191065, 9996 (two plays) | `GDLM_SPIDERSAFE=0` |
| a hold used up before the controls option (165) switches them off flies a ship and jumps a cube when they come back, but takes no orb | 141079854, 14961 (one play); the first half also 5976, 151872047, 152765343, 152755949 | `GDLM_CTLDEAD=0` |
| a ball that taps at the very end of a ceiling slope leaves with the slope's own launch, not the tap's speed | 18025697, 6789: 9.370 after 19 ticks; 19862531, 6757: 6.411 after 13 (five plays) | `GDLM_TAPOFF=0` |
| a ball's tap or gravity change turns it by the flat roll off 1:1 and 2:1 slopes too (an orb still by the slope's) | 13 spots in 8 levels, 0.708 every time. Open: 18025697, 6814: a ball turns wave from below the slope that lifts it in the simulation | `GDLM_FLIPROLL2=0` |
| an area trigger that names both a centre group and the player or the camera goes by the player or the camera | Celebration Station 143564993, 7693 (one play) | `GDLM_AREASPEC=0` |
| an orb a trigger may turn is touched only when the upright boxes meet too, as the other orbs | WORLDWIDE 145352194, 710 (one play). No cut-down test: it needs the level's turning group | `GDLM_ORBBOX=0` |
| a block with a falling ceiling slope hung under it from the same start does not stop an upright full-size ship, the slope's line does | Chaos #3 26897899, 3324 (one play); there the simulation is still 2 ticks late on the slope | `GDLM_HUNGSLOPE=0` |
| a UFO a floor slope carries up on that tick is not thrown off a ceiling slope | Death #4 33244195, 8399 and 8436 (one play) | `GDLM_DROPHELD=0` |
| a thin post 0.5 higher than a slope's end counts as level with it | 33244195, 8438; 26897899 needs it as well | `GDLM_CARRYTOL=0` |
| a player turned cube spins by the size and gravity he has as he meets that portal, not by those a portal met after it on the same tick gives him; a ball turned cube by the later ones | six levels: 33244195, 10284; 73667628, 4794; 12556, 4886; 3979721, 6789; 31462941, 11559; 75191065, 13261. Ball: 27122654, 5396; 73667628, 15005 | `GDLM_CUBEBY=0` |
| the block behind a ceiling slope's low end does not catch an upside-down robot riding it, as the cube, spider and ball | Lava #5 28677296, 15037 (one play) | `GDLM_ROBOTCARRY=0` |
| a wave with a D block armed is met by a ceiling slope with its own small box | Crystal #5 36792656, 15561 (one play) | `GDLM_WAVECEILBOX=0` |
| an upright cube falling past a ceiling slope's low end is not set level with it while under a unit into it | Demon #1 18025697, 16246 (one play); those 0.205 killed it at 17301 | `GDLM_DOWNTIP=0` |
| an upside-down cube flying up at the low end of a climbing ceiling slope is let be till a unit into it, then stands level with the end till the slope's line is over that | 36792656, 20464-20468 (one play) | `GDLM_CLIMBTIP=0`; replaced by `GDLM_VSTAND` (2026-12-30) |
| a ball rolling down two falling slopes in one line is not caught by the block under the first | 36792656, 2355-2400 (one play) | `GDLM_BALLJOINT=0` |
| an upside-down cube with its middle over a floor slope dies once the small kill box (4.5) reaches the slope's line, going away from it too | 36792656, 20594: ONE death, 12 over a 2:1 line; about 100 others in the plays lived, the nearest 15.4 over. Upright under a ceiling slope: not seen, left as it was | `GDLM_HEADCUT=0` |
| an axis locked to the player has no move of its own | Portal #3 93878047, 1711 (two plays) | `GDLM_LOCKONLY=0` |
| a ball turned cube upside down turns from 0.25 on in a level with "fix gravity bug" on (2.1 without) | 152685340, 13198. Open: 33244195, 14783 starts at 0.42 with the option off | `GDLM_WAITFIX=0` |
| a robot a ceiling slope has pushed down is thrown by a blue pad from there | 28677296, 15039 (one play). A cube on a moving block is not (27973097, 9794) | `GDLM_PADRISEUD=0` |
| a cube a yellow pad throws off a floor that comes up does not turn till he falls | 28677296, 15566; 27694897, 7881. A pink pad (34851342, 10624) and a red one (63521554, 2097) on such a floor turn him at once: why is OPEN | `GDLM_RISEWAIT=0` |
| a ball's tap off a moving block starts where he stood, as a cube's jump | Death #5 35418014, 18233; 152388952, 6423; 152803582, 3353; 27399722, 9113. No cut-down test (moving objects): the recorded play checks it | `GDLM_TAPCARRY=0` |
| a cube riding up a slope meets the portals GD's walk lists before that slope where he was a tick ago | Grave #1 75214901, 202; one listed after it sees him lifted: 34851342, 10040 (three plays). No cut-down test (moving objects): the recorded play checks it | `GDLM_SLOPESTILL=0` |
| a cube on a climbing slope slowed down by a portal stays on it | 75214901, 204-207 (one play). GD has him off it for one tick, 1.3 lower: not modelled | `GDLM_SLOWRIDE=0` |
| pads turned by an area turn trigger are met by their turned box, as the orbs | WORLDWIDE 145352194, 898 (one play). No cut-down test (moving objects): the recorded play checks it | `GDLM_AREATURNPAD=0` |
| the wave reaches an orb with a box of 10 x 10 (half 5, was 6) | Lava #5 28677296, 17376: 5.16 away, not taken; Death #4 33244195, 10855: 4.98, taken | `GDLM_WAVEORB=6` |
| a block locked to the player's height moves by his step of the tick before, from its first tick on; how far such a block came up is counted without his own jump of that tick | Portal #3 93878047, 9792 and 8303 (one play); Spooky #1 75191065 now dies 2 ticks from GD (was: cleared). No cut-down test (moving objects): the recorded play checks it | `GDLM_LOCKSTEP=0` |
| a cube with an H block armed, falling slower than the block over him sinks, is set under it at a speed of 1 | 93878047, 8119 and 11322 (one play). No cut-down test (moving objects): the recorded play checks it | `GDLM_HEADPRESS=0` |
| an upside-down UFO that flies into a block's side is set on its top from 2.4 under it at most, deeper he dies (was 4.5) | WORLDWIDE 145352194, 5978: 2.6 under, dead; set on it 0.6 under (27448202, 21919) and, mini, 2.2 under | `GDLM_LIFTBIG=0` |
| a player whose middle is not over a slope yet is not pushed up onto it from its low end either: he dies | Portal #3 93878047, 2517 (a cube 0.9 before the foot, 3.1 under it); snow 137210453, 8165 is the same case for a UFO (GD kills it) | `GDLM_PUSHFOOT=0` |
| a wave pressed on a block over it that turns into a cube meets the blocks listed after the portal as a cube, where its own step had taken it: dead | Spooky #1 75191065, 18119 (two routes). A block under the feet he lands on (Dash, 20728) | `GDLM_WAVETURNED=0` |
| EXPERIMENT, off: a swing has no floor or ceiling of its own | Celebration Station 143564993, 12457 and 12476-12496 (two plays); no other recorded swing touches its band, so the default stays | `GDLM_SWINGFREE=1` |
| an object turned with the warp tool has no key 6 but a turn per axis, 131 and 132; both the same = a plain turn. Read in lib/gd.js; two that differ: the x axis's is taken (a guess) | Cougar Ambush 145226559, 12176 (a pink pad stands upright); BIRTHDAY 152554545, 4435 (now dies on GD's tick). 33 of the played levels have gameplay objects turned like this, 23 of them not cleared yet | `GDLM_WARPROT=0` |
| a spider that lands with the button down teleports, also when the hold was used up before the controls option (165) went off and came back on | Cougar Ambush, 7170 (one play) | `GDLM_SPIDERHELD=0` |
| a spider's press goes to an orb he left on that very tick, no teleport | Cougar Ambush, 8252 (one play) | `GDLM_ORBLEFT=0` |
| EXPERIMENT, off: a cube on a floor dies as his box touches the foot of a rising slope level with his middle (a steep ceiling slope's tip at the same spot) | Portal #3 93878047, 20707: the only such meeting in the recorded plays; which slope does it is OPEN | `GDLM_FOOTMID=1` |
| a gravity trigger (2066) scales a ship's fall, not the pull of the held button (a swing's pull it scales both ways) | sky highway 150404577, 257-884: held 0.108 / 0.086 at 0.7, let go 0.048 / 0.072 (one play) | `GDLM_SHIPPULL=0` |
| a two-player level (header kA10): player 2 has a button of his own (how he starts: `GDLM_TWOSTART`). A route's one button is played on both, in the simulation and by tools/ladderplay.js; nothing is mirrored between them (a guess, from the start) | sky highway, 529-885: now dies on GD's tick, player 2 on the floor. GRIEF is one too | `GDLM_TWOPLAYER=0` |
| ... and a route may press player 2's button by itself (events with `p2: true`): each button then moves only its own player. The search tries both buttons in such a level (`FLOOD_TWO=0` = one on both); a route of one button still goes to both. UNMEASURED in GD until Project Muse's play | Project Muse 31912642: player 2 has to earn a note at 876 while a tap of player 1 is a miss; with one button every way died at 877 | `GDLM_OWN2=0` |
| an upside-down ball thrown off a ceiling slope's low end is not held by that end again (a twin slope in the same place too); stopped by the floor under it, it falls up past the end from rest | Cursed #3 69487890, 10928-10975, one play: 0.129 more each tick, to its death 200 ticks on the simulation is with GD | `GDLM_THROWNONCE=0` |
| ... and a ball that moves slower than a climbing ceiling slope climbs is not put on it a tick early (as the UFO) | the same play | `GDLM_BALLSLOWREACH=0` |
| an upright spider in free mode with nothing above it teleports 3000 up (its box under that line) | BIZARRO 152602754, 8029: 1183.5 to 4170 (one play) | `GDLM_SPIDERFAR=0` |
| an upside-down swing thrown off a ceiling slope is not caught again by a copy of the slope at the same spot | TurnOmori 151247337, 1951: -6.906 (one play) | `GDLM_SWINGTHROWN=0` |
| an upside-down swing coming down onto a rising floor slope glides up it as a ship let go does (2 at first, 0.086 more a tick), is thrown off its top, and past 6.4 is not held at its cap of 8 | TurnOmori 151247337, 1960-2031 (one play; mini UNMEASURED) | `GDLM_SWINGFLOOR=0` |
| what stands at a teleport orb's (3027) target is met on the tick of the teleport | oSiriS 147921736, 1449: a pad and a gravity portal (one play) | `GDLM_TPORBNOW=0` |
| a mini cube at the top end of a rising slope that nothing sloped carries on from is held on the tip's level once it is a unit deep, as the full-size one | Vertical Collab 2 152895958, 4504-4511 (two plays) | `GDLM_MINITIP=0` |
| a cube walking into the tall side of a falling slope with its feet deeper under the top than a landing reaches dies as its small box meets the side | Vertical Collab 2 152895958, 9905: 15 under (one play) | `GDLM_SLOPESIDE=0` |
| an upright ship flying up is put on the line of a ceiling slope that falls ahead of it, drawn on before the slope, as soon as its box reaches the slope; not with its middle over the slope's top | Chaos #3 26897899, 3324 (three plays); over the top: Fexty 25449475, 4254 | `GDLM_SHIPFOREUP=0` |
| ... a falling one too, the UFO as well, mini or not; a full-size one's ride counts from his foot point on, a mini one's from the touch | every first touch out of free flight in the plays, 11 of 11: World #1 83313115, 15745 (a UFO, 4.6 deep), 75191065, 8225, Power #5 76421638, 13297; minis 10565740, 3846, 26681070, 3440. The ride: Fexty 25449475, 4257-4278 (-8.573 = 20 ticks; the ship shrinks on its last tick, which may be the one not counted instead: OPEN); mini: Bloodbath 10565740, 3846-3863 (-8.384 = 17, a play that clears). The falling ship of 27786218, 5121, once read as not caught, had the slope 50 over it by then | `GDLM_FOREDOWN=0` |
| a falling UFO a ceiling slope presses into a floor slope that climbs ahead is not held by that one: on down the upper line at its own speed, dead as its middle gets to the lower line | World #1, 15757-15762, two 45-degree slopes: alive 4.1 over the line, dead where the next step has it 0.1 over (the limit 2 is a guess). ONE death. A UFO falling faster than the upper slope: UNMEASURED | `GDLM_UFOPINCH=0` |
| a spider on a ceiling slope thrown down by a pad there is stopped the tick after by the block beside the slope, its head still in it; the slope does not take it again | World #1 83313115, 18720-18722: -9.600, then 391.250 and 0; ONE place, 3 tries. Not a ball: 4284013, 7520, flies on at -9.471 with 1.67 still in the block | `GDLM_PADSLOPELAND=0` |
| a hopping cube's head on a roof block counts for the jump snap as a landing does: in a gap just his height, held at 0.5x, the roof's block 60 on and 60 over the floor's moves him 1 on | Haunted #2 110398067, 20453 (3 tries): the spider portal behind it a tick sooner | `GDLM_HEADSHIFT=0` |
| a cube hopping in such a gap that a portal makes a spider goes up till the smaller box meets the roof, speed 0, and falls from there | the same play, 20486: 1921.5 | `GDLM_SHRINKROOF=0` |
| a spider a spider orb has just put down on a block with a pad on it is thrown from its own step, the pad being met before the block | the same play, 20642: 1873.246; it misses a blue orb by 0.07 at 20764 for it | `GDLM_ORBSAT=0` |
| a mini ship whose box meets the tall side of a falling slope with its foot little under the peak is set on the peak, still | Water #3 81764520, 27166 (3 tries): foot 5.5 under; 13.9 under it is not. Taken up to the landing margin; between UNMEASURED. Not where another slope climbs to the same peak (14723 and 14833: it flies over) | `GDLM_MINIPEAK=0` |
| the tall side of a ceiling slope that climbs away is a wall to a ship's small box | the same play, 27167: dead. The big ship REASONED from the floor slope's side | `GDLM_CEILSIDE=0` |
| a stop trigger that pauses (580 = 1) ends a spawn loop's waiting call too, the one of the same tick with it | Spider #3 133405788, 6519. Only where no trigger resumes the group: a resume is UNMEASURED | `GDLM_PAUSEWAIT=0` |
| what follows player 2 (3016, key 200) is set in a chain: a group on him stands by him, a group on that one where it was a tick ago; a teleport onto it sees it one tick older still, so player 1 rides one or two ticks behind | Spider #3 133405788: each tick of the rides from 3083 (two links) and 10299 (one); the block over his head 6519. GD's rows show him ON the target with the trigger's own speed (moved at the end of a tick), ours after the next step: a shift in the book-keeping only. Following player 1: left | `GDLM_RIDELAG=0` |
| such a ride starts for player 1 when player 2 touches the loop's spawn trigger | the same play, 10299 (run18zy): player 1's smaller box is not there yet, player 2 flies on untouched | `GDLM_RIDEP2=0` |
| in a dual, the gravity a teleport sets (key 354) is that player's alone, the other is not turned the opposite way | Haunted #2 110398067 (run18zz), 22654: two robots, player 2's 2902 sets him upright, player 1 stands on. ONE sighting, none against it in 61 plays | `GDLM_TPALONE=0` |
| in a dual, a time warp acts on both players from the tick after player 1 passes it, wherever player 2 is | the same play, 22946 to its end: player 2 145 behind | `GDLM_WARPDUAL=0` |
| ... and what moves slows in the same tick as the players | the same, 22946: the lift under player 2 rises 0.375, not 0.75 | `GDLM_WARPLIFT=0` |
| a robot's held rise (67 ticks) is a time: under a warp of 0.5 it lasts twice the ticks | the same play, 23324-23395 | `GDLM_WARPHOVER=0` |
| a ball whose press goes to a toggle orb turns from the button held: no gravity on that tick | Firework 75206202 (run18aa2), 1730: -3.369, the sim -3.498; then equal to its death at 1838 | `GDLM_BALLHELDT=0` |
| an area effect centred on player 1 (538 = -1), and a group that follows player 1, go by player 1 in player 2's step too; centred on player 2 (-2) by him | read from Haunted #2's level (110398067): spikes that sink 120 behind player 1 stood in player 2's lift at 23764. UNMEASURED in GD until a play passes there | `GDLM_AREAWHO=0` |
| a saw that is scaled and flipped BOTH ways has a NEGATIVE radius (radius x max(scaleX, scaleY), a flip makes that side negative): it does nothing straight above, below or beside the player (distance <= half + radius never holds), and kills as ever past a corner of his box (distance squared <= radius squared). Flipped one way, or not scaled: an ordinary saw. (First written down as "kills nobody": wrong, corrected the same day) | Firework 75206202, saw 184 at 1.51, reach 30.80: run18ac 3140-3146 a spider straight below it lives at 30.43 down to 26.75; run18ah one at its lower left lives at 31.51 (3133) and dies at 30.10 (3134). With Fix Radius Collision unmeasured | `GDLM_SAWFLIP2=0` |
| ... such a saw kills once its middle is inside his box | Tidal Wave 86407629, 25578-25579: a 1703 at 0.4 and 0.35, 5.9 beside a big wave alive, 3.5 and 1.3 from its middle dead. One sighting | `GDLM_RNEGIN=0` |
| a rotate trigger in follow mode (394) on player 2 (200), dynamic (397), turns its group to his drawn rotation plus key 402 for as long as it is on; who is teleported onto it stands round player 2 at that angle and is thrown that way | Spider #3 133405788 (run18ab), 10318-12065: within 0.01 degrees; then GD's to the death at 12933 | `GDLM_SEATTURN=0` |
| an event trigger hears player 2's gravity turn (10 / 11) as well | the same play, 10605-10606: the seat changes sides the tick after player 2's portal. His other events: UNMEASURED, not in | `GDLM_EVENTP2=0` |
| a saw stretched one way is round all the same: the larger scale is its radius on every side, its stretched box does not limit it | purple guy 152693010 (part15), 3650: saw 1705, 2.45 x 1, kills a robot 79.0 away (circle 79.1). ONE sighting | `GDLM_SAWROUND=0` |
| key 351 on a 747 = save offset: the player's place measured from the portal (after the tick's move) is added to the exit, in x as in y | Society 127323087, 3193: portal 3357,630, key 54 = 651, touched at 3342.302,674.675, out at 3327.605,1325.675. ONE sighting; on a 2902 / 3022 unmeasured, left out | `GDLM_TPSAVE=0` |
| in a level with trigger channels (2900) the triggers go by player 1's x in a dual too | the same play, 6519 and 6537: player 2, 1.8 ahead, fired them early | `GDLM_QUEUEP1=0` |
| move triggers take a speed portal (200-203, 1334) up and down but never sideways; the mode portals and blocks of the same group go sideways | BIRTHDAY 152554545, 5356, 5363 and 6205 (three plays; it dies on GD's tick with it); by a turn or a follow UNMEASURED | `GDLM_SPEEDX=0` |
| linked objects (key 108) under an area move go by the leftmost one's distance only when it is marked, as a group parent (key 34) or an area parent (279); in a link with neither each goes by its own place | Artificial level 139168426, 7913 (1483 unmarked ones); 151475804, 9523 (three plays); all four levels with the old rule have the marks | `GDLM_AREAMARK=0` |
| a UFO on a rising slope that a trigger is lifting is put on the peak (top + 15) as its box's front passes it, if the slope falls from there, and thrown with the slope's launch at once; on slopes standing still it rides on (7 plays) | snow 137210453, 7733, 7771, 7808 | `GDLM_UFOPEAK=0` |
| a block that sets an upright, still rising UFO higher than the slope it rides: thrown with the slope's launch the tick after, if that is faster | snow 137210453, 7717. ONE sighting; the upside-down one is LIFTEDOFF | `GDLM_UFOLIFT=0` |
| a spike in the same 100-unit cell as a size portal, met after it on the same tick, meets the player at the size he came with | Vertical Collab 2 152895958, 2109 (two plays); saws and turned spikes UNMEASURED | `GDLM_SIZECELL=0` |
| an upside-down ball that meets a floor slope from the side with its middle under the flat underside is held under it like under a block (up to 10 deep), not lifted over it; not while it rides another slope | Spectral Mansion 151331147, 15420; riding: 86407629, 2844 (three plays) | `GDLM_HEADUNDER=0` |
| ... and however deep its head is, as long as its middle is under it (before: up to 10) | Astro 139882519, 11691: 10.74 deep, set 15 under it (ONE play, and the deepest seen) | `GDLM_HEADDEEP=10` |
| a trigger in a spawn loop fires as long as the level runs; the simulation stopped it after 64 laps | BIRTHDAY 152554545, 9185 (dies on GD's tick with it) | `GDLM_LOOPCAP=64` |
| an upright flier on a falling ceiling slope is set under the flat block at its low end as soon as his box's front reaches it, his speed kept, when a trigger is moving the two; the throw off the slope comes the tick after. Standing still (moved before or not) the slope takes him on to its end | Artificial level 139168426, 8589 and 11981; 75191065, 4644 (exact, the throw too); still: 41 rides of 41, 28200611, 5278. OPEN: a slope there instead of a flat block, one sighting a tick later (75191065, 4664) | `GDLM_CEILFLAT=0` |
| an upright full-size cube jumping up past the foot of a rising floor slope, faster than the slope climbs, is lifted onto the line carried on past the foot, once his middle is over the foot, his speed kept; not in a tick another slope has already set him | Vertical Collab 2 152895958, 9346 (12.7 up); Portal #3 93878047, 16921 (1.06 up); on another slope: 114044570, 9328, 76421638, 1367. Mini UNMEASURED | `GDLM_JUMPFOOT=0` |
| the lift of an upside-down ball past a rising slope's foot (HEADPUSH) is not for slopes of thorns: it dies there | Spectral Mansion 151331147, 15420 (its second play) | `GDLM_THORNHEAD=0` |
| a pad and a size portal that makes him big, met on one tick in the same 100-unit cell (as they stand now, moves counted): the one first in the level's order comes first, so a pad before the portal throws him at the mini's speed, one after it at the full | pad first: Artificial level 139168426, 9333 (7.68). Portal first: Chaos #3 26897899, 7681; 73667628, 13515. Made small on that tick, other cells UNMEASURED | `GDLM_PADSIZE=0` |
| falling past the low end of a falling floor slope, his middle beyond it and his box still in the slope's, he is not held by the block under the slope that is level with that end (without a slope GD lands him on a sliver of 0.03) | robot: Vertical Collab 2 152895958, 12646; mini UFO: Sakupen Hell 23262780, 10065; plain blocks: 151 of 152 land. Upside down UNMEASURED | `GDLM_PASTEND=0` |
| a thin upright post at a rising slope's high end does not hold a cube falling past it: the slope's tip does, a tick later | Time #2 32614529, 12717-12719 (three plays of one route part) | `GDLM_POSTTIP=0` |
| a full-size robot's jump off a floor slope that climbs faster than the jump goes up along the line at the jump's own speed and leaves with it, no launch on top | Vertical Collab 2 152895958, 12222-12229 (45 degrees at 3x; one sighting, the same rule as the cube's `GDLM_JUMPPIN`; the jump's speed: next row). Mini and upside down UNMEASURED | `GDLM_ROBOTPIN=0` |
| the slope's share of a robot's jump is 0.4 of the jump at most (7.861 = 0.7 of the full jump at 3x; a quarter of the launch would be 0.475). A cube's cap is UNMEASURED (biggest share seen 0.351) | Vertical Collab 2 152895958, 12222, two plays | `GDLM_ROBOTCAP=0` |
| a spider going up a floor slope is put on a piece that starts before the slope's end and stands over it on the first tick its 27-wide box meets it, however deep, and thrown the tick after with the slope's launch; a post level with the end does not | 139168426, 3315 and 9987 (10.7 deep both times); not: 28794068, 1996. Mini and upside down UNMEASURED | `GDLM_SPIDERPOST=0` |
| a falling spider is held a tick at a rising slope's tip and thrown off, as the ball is | 139168426, 10008; Grave #1 75214901 matches from 5972 to 6468 with it. A robot UNMEASURED (`GDLM_LEGTIP=1` tries it) | `GDLM_SPIDERTIP=0` |
| a cube still pinned to a slope's line by its own jump goes on to the slope's very end and off it at the jump's speed, not landed at the tip | mini cube, 2:1: Vertical Collab 2 152895958, 15996-15998 | `GDLM_PINTIP=0` |
| a UFO that flaps on a rising slope and gets over its top by its own step is not held there: it flies on at the flap's speed, no launch | snow 137210453, 7867 (2:1 at 2x, 7.742); two plays of 25969464 end as in GD with it | `GDLM_UFOTOPOFF=0` |
| a full-size UFO is lifted onto a rising slope's foot from 11.4 under it (Geometrical Dominator 14916), not from 16.6: the cut, 14, is a guess between | snow 137210453, 8165 (it dies in the block under the slope), two plays | `GDLM_UFOCUT=17` |
| a flying portal with GD's "disable grid snap" on (key 370) centres its band on itself, the floor is not taken down to the grid; a dual portal with the key is not checked | Vertical Collab 2 152895958, 18670-18684: ship portal at y 945, roof 1095; the play ends on GD's tick with it. In 505 other clean stretches GD's camera agrees with our band | `GDLM_NOGRIDSNAP=0` |
| a thin line standing on its end that hangs from the low point of a ceiling slope is no ceiling: the slope's tip takes a flier going up | Cursed #5 8660411, 14955-14957 (a UFO; ONE sighting, the mirror of THINPOST) | `GDLM_HEADPOST=0` |
| a falling UFO that meets a ceiling slope's flat top from the side is set on it from up to 6 under it, as on a block (half a unit before); ship and swing unmeasured | Cursed #5 8660411, 15014 (4.2 under before the move, 5.6 after); 75191065, 3995 (4.9) | `GDLM_FLATREACH=0` |
| a force block is touched where the tick's move took the player, before a block pushes him back out | Artificial level 139168426, 10012 (one sighting; at 9992 the head came 0.11 short: no push) | `GDLM_FORCEMOVED=0` |
| a full-size ship riding a 2:1 slope that meets an upright post (a block under 5 wide) inside the slope's far end is set on the post's end at once, however deep, and thrown the tick after with the slope's launch; both ways up. Not a mini one on a 1:2 slope (Stalemate Redux 12301) | Artificial level 139168426, 11297 (8.8 up, 9.798), 11649 (11.6 down, -9.798) | `GDLM_SHIPPOST=0` |
| an upside-down full-size ship riding a floor slope is lifted onto any block whose top is 6 or less over its lower edge, its speed kept, also a block an area move (3006) holds | the same play, 11603, 11614, 11689 (not at 6.5, 11688) | `GDLM_SLOPELIFT=0` |
| the throw of a ship or UFO a block lifts off its slope goes past the usual cap of 6.4 | the same play, 11615-11616 (9.798, then 9.712; one sighting) | `GDLM_LIFTBOOST=0` |
| at the end of one slope while a longer one drawn over it carries the same line on: no throw | the same play, 11674 (one sighting) | `GDLM_TWINEDGE=0` |
| the turn a dash hides goes by 16 degrees a drawn frame (every 4th tick), the first frame left out; ball and cube | 203 recorded dash ends (2026-12-29): 164 within 1 degree, 6 of 202 with the old 3.85 a tick. Open: most of the other 39 are one frame (16) off | `GDLM_DASHFRAME=0` |
| a dashing ball does not roll: it is drawn at the dash's angle, shows the hidden turn at the end, then rolls as on the ground | the ball dashes among them (29394058, 4960) | `GDLM_BALLDASH=0` |
| a ball whose far side is stopped by a block starts its roll again, flat, the way its gravity rolls it | 27 spots (13519, 2633; 27448202, 21583) | `GDLM_HEADROLL=0` |
| a pad gives a ball the flat roll, off a slope too | 13 spots (26618473, 8953; 29094196, 12394) | `GDLM_PADFLAT=0` |
| whatever turns a ball's gravity over (tap, blue / green orb, blue pad, portal) gives it the flat roll, any slope, both sizes; a yellow or pink orb leaves the slope's on | 38 of 38 turns; left on: 28794068, 13689; 38655495, 3413 | `GDLM_ROLLTURN=0` (by slope and size, FLIPROLL below) |
| once taken off, the slope's roll stays off for the next orb | 5 plays, about 970 ticks (13703326, 4601) | `GDLM_ROLLFLAT=0` |
| on a ceiling slope a ball rolls by that slope, not by the last floor slope's | 108855943, 2028 | `GDLM_ROLLCSL=0` |
| held by a flat block at a ceiling slope's low tip, already stopped, it rolls flat; flying into the slope it takes the slope's roll | 108855943, 2059; 75455747, 7744; 105693414, 9763 against 4259126, 5583; 26681070, 6930. Not explained: 27786218, 5954 | `GDLM_ROLLLEVEL=0` |
| an upside-down ball is held on a falling ceiling slope's line from the tick its box is over the slope's start, as the ship | 108855943, 2025-2027 (one sighting) | `GDLM_BALLFORE=0` |
| a press nothing has used yet does jump on landing at a "no auto jump" block (1813); one an orb or a jump used does not | Death #5 35418014, 35136 (one jump); 8 landings in 7 levels with a used press | `GDLM_NAJNEW=0` |
| a move is turned only by the turning still to come after it | Force #2 68048356, 8611 (one sighting: a door turned 45 degrees, then opened) | `GDLM_TURNLEFT=0` |
| a UFO takes 0.58 of a force block's push (0.6 before), and from the push on it is not cut to its speed limit | apokalipszis 143490003, 12462-12478: 0.249 a tick under the 2g switch, 0.206 over it, to -9.571; Amethyst 119550490's 0.013 fits | `GDLM_FORCEUFO2=0` |
| a mini UFO takes 1.25 times a UFO's share of a force block; other mini modes UNMEASURED | GRIEF 149992717, 20949-20974: 0.326 of 0.45 a tick | `GDLM_FORCEMINI=0` |
| a falling swing meets a falling ceiling slope on its centre's line (15 / cos under the slope), as ball, cube and robot do | apokalipszis 143490003, 15359-15363 (one sighting, 0.01 off the line). Open: the cube it turns into there has -2 in GD, -1.67 in ours | `GDLM_SWINGDOWN=0` |
| the MINI wave just past a rising slope's top dies with its back corner over 0.6 deep in it (the big one's limit is 1, `GDLM_WAVEBACK`) | Inferno #4 57066554, 7072 (0.89 deep past a 2:1 peak). ONE sighting; no recorded mini wave lives with over 0.2 | `GDLM_WAVEBACKMINI=0` |
| a cube that bumps its head on a block (H block armed) remembers that block for the next landing's jump snap, as one it stood on | Magic #2 29416734, 11712 -> 11789 (three plays, x +1 at the landing); Death #3 43537990, 553 | `GDLM_HEADSNAP=0` |
| what a rotate trigger turns is met where the turn is by then, with no lag against the moves (the 2 ticks of the order lab are where it is DRAWN: GD's log of tick n holds our moves of n - 2 and our turns of n, and a step collides with both of n - 2) | Acid #2 127028328, 961 (watched tick by tick), Force #2 68048356, 3262 and 6659, Power #2 63521554, 5204, Time #2 32614529, 15807. A lag of 1 fits these as well | `GDLM_ROTNOW=0` |
| a block whose top stands a step (over 0.5) above the top of the slope he climbs catches him as soon as his box is in it, and the tick after he is thrown off the slope from the block's top | Magic #2 29416734, 13076 (a mini robot, a 1:2 slope at scale .8, the block 3 over it) | `GDLM_SLOPESTEP=0` |
| a mini robot's jump on a slope takes the slope's share too, not made smaller (4.248 + 0.672 after 20 ticks on it) | Magic #2 29416734, 14036 | `GDLM_MINIROBOTSLOPE=0` |
| a cube that takes a blue orb on a rising floor slope is pushed on up the slope's line to its end, falling up slower than the line climbs, and gets the launch off it on the first tick | Crimson Planet 45866767, 7514-7519 (2:1 at 3x) | `GDLM_BLUESLOPE=0` |
| an upright UFO rising under a climbing ceiling slope slower than the line climbs is on it once it is under a unit off (the mirror of `GDLM_SLOPENEAR`) | Crimson Planet, 6480 (0.96 under; at 2.2 not); one faster than the line is not: 38427291, 5996-5998 | `GDLM_UFOREACH=0` |
| a cube that rides up a floor slope into a UFO portal is still on the slope: vy 0, held at the top, thrown off by the ticks of both | Crimson Planet, 7639-7641 (7.891 = 0.75 x 16 / 24 of the launch) | `GDLM_UFOONSLOPE=0` |
| ... and one that rides DOWN it into the portal: on the slope's line at vy 0, on past its foot while his box is over it; a pad throws him from there and the slope leaves him alone. How far past the foot without a pad: UNMEASURED | Firework 75206202 (run18bm), 16170-16176. ONE sighting | `GDLM_UFODOWNSLOPE=0` |
| a UFO made mini while a ceiling slope pushes it down is thrown off it by the ticks it rode, and the slope only pushes it on, its own speed kept | Crimson Planet 45866767, 10046: -5.827 = 0.4 of the launch at 4x. ONE sighting | `GDLM_SHRINKUFO=0` |
| an upright orb a trigger has turned is met by its turned box, not the box around it | Acid #2 127028328, 2269: an orb at 5 degrees taken a tick later | `GDLM_ORBSPUN=0` |
| a move, rotate, scale or follow trigger saved WITHOUT a duration (key 10) acts at once, not over 0.5 s | Acid #2, watched in GD every tick (tools/ladderplay.js --watch): the orb stands at 5 or 0 degrees, never between; the viewer reads it so too | `GDLM_NODUR=old` |
| a MINI wave flying down over a falling floor slope dies with its box's back corner over 1.4 deep in it (the big one's limit is `GDLM_PEAKCUT`) | Athanatos 75455747, 12006 (2.05, past a 2:1 peak); Acheron 73667628, 4627 (1.85); no recorded one lives with over 0.92 | `GDLM_WAVEFALL=0` |
| ... on a slope of a moved group too | Demon #4 27728679, 9135: 1.81 deep, 3.59 past a 2:1 peak, dead; no recorded one lives that deep in one | `GDLM_WAVEFALLDYN=0` |
| Under an H block (1859) the solids after the one a cube has just landed on are met at the place the jump snap moved it to: a head up to 10 in a block is pushed off it (compared for the snap as a landing is), and the next roof may catch it on the same tick | Power #1 91791295, player 2 upside down in a corridor of half-unit steps, 7215-7295: pushed at four steps, not at three where no landing came first; all 80 ticks exact, x too. ONE level | `GDLM_HEADLATE=0` |
| A ship that comes in faster than its fall limit with the button held climbs back only if a jump orb or pad threw it since it last stood; after a jump, a blue pad or a gravity portal it is caught at the limit the tick after | caught: Demon #4 27728679, 5397, 13826; 75603568, 15112; climbs back: 40937291, 6921; 19862531, 7992 | `GDLM_CAPTHROW=0` |
| An upside-down spider that has left its ledge still teleports on a press until it falls faster than 2g, as cube and ball do | Power #1 91791295, 8248: 9 ticks off, vy 1.161. ONE case | `GDLM_SPIDERCOYOTE=0` |
| A spider a mini portal made smaller the tick before has not left its ground: a press then teleports it | the same play, 8249, player 2. ONE case | `GDLM_SPSHRINK=0` |
| A saw met on the very tick of a spider's press kills it where it stood, as a spike does | the same level, 7832 (run17dm), player 2; pressed 15 sooner he is away. ONE case | `GDLM_SAWFIRST=0` |
| A group locked to the player's x rides with player 1, also for what player 2 meets | the same level, 7817 and 8249: player 2, 109 ahead, lands under the riding block at 675; 7441 too | `GDLM_LOCKP1=0` |
| One pink dash orb taken by both players of a dual on the same tick turns each of them twice: gravity stays, the speed is a quarter (a green orb each, or one green orb for both: once each) | Power #4 112995381, 11141: vy -2.59 -> -0.647, the play then follows GD to its death at 80 %. ONE case | `GDLM_DASHPAIR=0` |
| A gravity portal player 1 meets on the very tick the dual starts counts for player 2 too; one he was already past is new to player 2 (GDLM_P2FRESH) | Power #1 91791295, 8597 (run17do, the clear): a teleport comes out inside both; 25449475, 8591 the other kind | `GDLM_P2SAMETICK=0` |
| A dual that starts while key 160 is on gives player 2 player 1's gravity and speed. Seen in sky highway 150404577, 529 | Force #3 110772842, 14003: a pad under the dual portal must lift both over a wall; so it does with no press at all, else every way dies there | `GDLM_DSTART=0` |
| a dash up past a block's corner lands on the block once the feet are within 10 of its top (GD keeps a dashing player's own speed at 0) | Acid #2 127028328, 4751 | `GDLM_DASHLAND=0` |
| a cube that has ridden down under a ceiling slope with an H block (1859) at its low end is set level with that end, then thrown off down with the slope's launch; without the H block it only falls on | thrown: Acid #2 127028328, 8737; 151677971, 3021; 143490003, 16707. Not: 34851342, 13230; 25706351, 12469; 143490003, 15371 | `GDLM_CUBEDROP=0` |
| a cube under a ceiling with an H block on it takes a gravity portal: held level with the ceiling, speed 0 (without the H block the tick's step is kept) | Acid #2 127028328, 8775, 8821, 8867 | `GDLM_HFLIP=0` |
| a spike met on the tick of a spider's press kills it where it stood (a block there is spared) | Crimson Planet 45866767, 10244 | `GDLM_SPIKEFIRST=0` (recorded plays) |
| the solo portal's box is 41 x 90, as the dual portal's | Athanatos 75455747, 13338 (a wave 6.71 over 86: player 1 goes on, not 2); 6939821, 12649 (a mini wave, 4.28) | `GDLM_SOLO90=0` |
| a blue pad ends a robot's hover as a gravity portal does: one more tick without gravity | Athanatos 75455747, 12444-12446 | `GDLM_HOVERPAD=0` |
| a spider that walks off its block on the tick of the press is in the air by then: no teleport (the press acts at the end of the tick) | Crimson Planet 45866767, 10264 | `GDLM_SPEDGE=0` (recorded plays) |
| a count trigger (1611), once met, switches its group (56 = 1 on, else off) when its item reaches the count | Crimson Planet 45866767: 44 small coins, at 42 the end wall goes off | `GDLM_COUNTTRIG=0` |
| across a teleport up or down a ship and a wave turn towards the way they came as on any tick (3.75 % of it for the ship), nearly straight up or down | Avernus 89496627, 11908-11920: a turned gravity portal met a tick later; 49 of 54 recorded ship teleports and 29 of 34 of the wave's to 0.05 degrees | `GDLM_TPTURN=0` |
| UNMEASURED in GD outside GLUNGUS's rooms: a touch trigger (1595) that switches its group on sets off the spawn triggers in it (a tap counter) | Thinking Space II 119544028: six taps take three saws out of a doorway (block 415) | `GDLM_PRESSSPAWN=0` |
| with kA40 on a fresh press on a toggle orb is still there for an orb met later while held | Cougar Ambush 145226559, 12904-12913: a spider orb | `GDLM_FRESHKEEP=0` |
| an upside-down ball that slides down a steep (2:1; at 45 degrees it goes on under it, 86407629) ceiling slope onto a thin line (3 units or less) deep enough to have it inside its box is squeezed to death | SAMMAN 152688999, 5713: two plays | `GDLM_LINESQUASH=0` |
| the same ball just flipped the right way up, still pushed down by that slope, is set on the line too and dies at the block behind it 16 ticks on: dead at once here | SAMMAN 152688999 run17aw, 5713-5729. ONE sample | `GDLM_LINESQUASH=0` |
| an upside-down ball that comes up from the air into a gap of just its own height between two blocks a trigger has moved off the grid is squeezed to death by no object; between blocks on the grid it lives (142942, 142831332) | lost in a dream 146197533, 1387. ONE sample; why the grid matters is a guess (32-bit sums) | `GDLM_BALLSQUEEZE=0` |
| a robot (or cube) falling onto the joint of two falling slopes in one line is not caught by the flat back of a ceiling slope lying under the first one: he drops on to the second | Bonus #4 28270854 in GD, 2026-12-29, 2902 and 4426 (robot), 558, 604, 1044 (cube) | `GDLM_BACKJOINT=0` |
| a robot is held level with a falling slope's high end until its middle is past it, as cube and ball | Bonus #4 28270854 in GD, 2026-12-29, 2760-2763, 3723-3730. Mini UNMEASURED | `GDLM_DESCROBOT=0` |
| that hold goes by the place: a second slope lying on the first (its filling) does not hold him again | Bonus #4 28270854 in GD, 2026-12-29, 2764, 3731 | `GDLM_TWINTOP=0` |
| a robot falling slower than a falling slope goes down is not caught by it, as the cube | Bonus #4 28270854 in GD, 2026-12-29, 2766 | `GDLM_SLOWROBOT=0` |
| a robot let down on a rising slope's lone tip stands on its level for a tick, then is thrown off (1.989 off a 1:2 one), as ball and spider | Bonus #4 28270854 in GD, 2026-12-29, 4588 | `GDLM_LEGTIP=0` |
| an upside-down robot walks on over the joint of two ceiling slopes that climb away from it, as spider and cube | lost in a dream 146197533 in GD, 2026-12-29, 4428: the next slope .43 over its box. Mini UNMEASURED | `GDLM_CLIMBROBOT=0` = it falls off |
| a cube rising slower than 5 past the foot of a rising floor slope is set on its line and stands there: a held button jumps the next tick; one faster keeps its speed | Magic #1 37269362 in GD, 7440-7441: 4.055 up, then 11.917; not 8.7 and 10.6 up (93878047 16921, 152895958 9346) | `GDLM_RISELAND=4` |
| a cube that a blue pad turns over on a floor slope climbing faster than it falls up is carried up the line, its own speed growing | Magic #1, 7505-7512: 3.2285 a tick on a 2:1 slope, vy 6.4 to 7.9 | `GDLM_CUBECARRY=0` |
| an upright ship under a ceiling slope that climbs away is taken by it from a unit off, vy 0, and falls from 0 when let go (the -2 is for slopes that come down) | Magic #1, 7962-7968: 0.85 off; 38427291, 6000 | `GDLM_SHIPREACH=0` |
| a mini spider standing under a block, its box over the low end of a climbing ceiling slope 16.5 deep, is not taken down by that slope | Thinking Space II 119544028, 5957-5961 (the cut at 10 is a guess) | `GDLM_TIPREACH=0` |
| two balls that land on one tick, close and with the same gravity: player 2 is turned round (speed 2) and goes on counting as standing until it lands again, so a player 1 that taps near it is turned back; one turned in the air does not | Demon #3 27786218 in GD, 12524, 12525, 12532; not at 12246, 12344 | `GDLM_BALLPAIR=0` |
| a full-size upside-down UFO coming down faster than a 45-degree floor slope falls away is put on its line from up to 1 unit short (the mirror of UDUFO); with the button down it follows the line over the joint to the next slope | Yatagarasu 28220417, 31198 (0.987 short; not at 1.486 the tick before) and 31202-31204. Mini, and slower than the slope: not seen | `GDLM_UFONEAR=0`, `GDLM_UFOJOINT=0` |
| dual portals stacked at one place: the first met sets the band, one met on the same tick does not move it | Demon #3, 8571-8640: 420 and 450, a wave held under 570 | `GDLM_DUALKEEP=0` |
| a cube pushed down along a ceiling slope under H blocks (1859) dies where the H blocks end before the slope does (two ticks on in GD, at once here) | Force #4 15619194, 13894-13896, player 2 (ONE sighting) | `GDLM_HRIDE=0` |
| an upright cube still rising past a ceiling slope's low end is set level with it once it is a unit in, vy -2 | Force #4, 15674-15675: 0.25 in left alone, 1.03 set | `GDLM_TIPUP=0` |
| an upside-down ship lifted by a floor slope under two blocks is set under the lower one; squeezed so, the slope throws it every second tick and the block stops it, and off the slope between two throws it only falls | Thinking Space II 119544028, 10412-10426 (the count from ONE sighting) | `GDLM_STACKFLY=0` |
| a mini wave flying with its gravity at a 2:1 spike slope (364, 367, 1718, 1724) is caught from half / cos(angle) + 5 of the line, not + 4, once 1 of its box is past the slope's peak; on the head side 4 stays | GRIEF 149992717, 9319: 11.5 from the line, 1.03 past the peak, dead by no object; alive at 12.48 (3979721, 2026, 3 plays), at 11.3 with 0.72 past the peak (49896559, 4431), at 11.34 on the head side (GRIEF, 5812). ONE death | `GDLM_SPIKEMINI=0`; `node tests/spike_mini.js` |
| a portal of your own mode at the height of the last one still counts where it turns Free Mode on or off (the sim ignored every same-height one) | UNMEASURED in GD: Force #3 110772842's ball portals all lie at y 120, the one at x 4935 is free, and the orbs after it at y 435 and 495 are over the 240 band the sim kept | `GDLM_FREEY=0` |
| a touch trigger (key 11) moves with its groups and is touched where it is now | Forest #2 86517581, 3280: move triggers inside each floating platform, 149 over their built place; 3282-3284 and 3755 to the tick, the play the same to its death at 4401 | `GDLM_TOUCHMOVE=0`; `node tests/touch_move.js` |
| a static camera (1914) with "touch" (key 11) or spawned (62) moves the flying band when it fires, not when its x is passed | how GRIEF 149992717 is built: it lies at the exit of the teleport at x 49432; by x it took the band away one step before he got there. No recorded play disagrees (14 plays of 8 levels with such cameras); not yet seen in GD while flying | `GDLM_CAMTOUCH=0`; `node tests/cam_touch.js` |
| a press on a toggle orb also takes the other orb on the same spot, on the same tick, in every mode and with kA40 off too; only a dash orb under it gets nothing (Dash 10001; a held button takes it a tick later, 9966) | Forest #2 86517581, 9130 (cube, yellow orb); 75603568, 10970, 11022, 11073, 11124, 11174 (cube, blue and red orbs, held) and 10017, 10214 (ball) | `GDLM_TOGGLEALL=0` |
| edit area triggers (3011 move, 3012 turn, 3013 scale) change an area effect that is on: every value they name (all but -99) glides from what it is to the new one over key 10 with ease 242 / 243; the target is the area trigger's group, or with 355 its effect id | 2.2081 decompile (EnterEffectInstance::loadTransitions, updateTransitions); Force #3 110772842, 4084: a spiked roof held 45 up is let down to 15 and kills the ball. The glide itself is not measured | `GDLM_AREAEDIT=0` |
| a newer rotation (1346) of the same group about the same centre stops the one still running where it is; they do not add up (moves do) | Forest #2 86517581, two orbs watched every tick, 8440-9240: +30 degrees over 2 s, then -30 after 1.55 s, turns back from 11.85; 35280911 then agrees to 5029 instead of 1509. Two that fire on one tick: unmeasured, still added | `GDLM_ROTNEW=0` |
| an event trigger (3604) hears more than the button: orbs (8 and 34 to 44), pads (9, 45 to 49), portals (26 to 33, 50 to 59), gravity turned (10 / 11), jumps by mode (12, 13, 15, 18, 19, 20), dashes (23 / 24), landings by speed (2 to 5), falling faster than 2 / 7 / 14 (76 to 78) | 2.2081 decompile (GJGameEvent, PlayerObject); Treasure #3 116662608: a cube is walled in beside a black orb whose event 39 takes the wall away. UNMEASURED in GD; not modelled: an orb only touched (7), materials, coins, checkpoints | `GDLM_EVENTS=0` (69 and 70 only) |
| a player on the ground who walks into the low end of a spiked slope (363 and its kind) dies by the same line as one falling on it, reach 4 | GRIEF 149992717, 11042: a cube, dead at x 13519.79 before one that starts at 13530, alive at 13518.75. Upside down unmeasured | `GDLM_SPIKEWALK=0` |
| a thin post in a rising slope's tip is no floor for a robot falling past it either (POSTTIP was the cube's) | Force #3 110772842, 6537-6539: 0.58 deep, at rest on 555, then 2.402 off the tip | `GDLM_POSTROBOT=0` |
| ... nor for a ball, up to 3 before the tip | Force #3 110772842, 8246: 0.58 deep, at rest on the tip a tick later | `GDLM_POSTROBOT=0` |
| a 45-degree spiked slope kills all but the wave once the box is 1.5 into its face (12.9 over its line for a full-size cube; the same 1.5 gives the 1:2 slope's 5.85) and 1.06 to 1.24 into its rectangle | GRIEF 149992717, 11322: over the peak of two, dead 25.9 over the line and 2.01 in, alive 1.06 in; 11552: dead 27.46 over, 1.24 in; alive at 27.88 (60978746, 6207) | `GDLM_SPIKY45=0` |
| a mini wave flying along a 2:1 spiked slope (its own steepness), once its box is in the rectangle, dies up to about 12 over the line (we had 11.1) | GRIEF 149992717, 12256: dead at 11.74; 8335-8340: alive at 12.44 | `GDLM_SPIKYMINI=0` |
| a cube on a block that rises faster than it does stands on it, speed 0: a jump off such a block shows for the press's own tick and is gone | Power #5 76421638, 4571-4640: 2.62 a tick against a jump's 2.39 | `GDLM_OVERTAKEN=0` |
| a falling ball is pushed out of a moving block's face as deep as the block came at it that tick (we had up to 1) | Power #5, 4642-4647: 1.9 deep, 2.62 a tick | `GDLM_PUSHFAST=0` |
| a mini cube a slope already carries up stays on its line to the peak itself, not set on the tip a unit before it | Power #5, 1819; not one the slope only just touches: 152895958, 4504 | `GDLM_MINIUP=0` |
| a mini cube jumping up past the foot of a slope is lifted onto the foot's line, as the full-size one; not while another slope carries it | Power #5, 1950 lifted 1.2; 1817 left alone | `GDLM_MINIJUMPFOOT=0` |
| a wave that turns ship is set, that tick, on a block its new box is in while its middle is still outside | GRIEF 149992717, 13566, two plays: 10.0 and 11.7 in, a blue pad there then turns it | `GDLM_WAVESHIP=0` |
| ... and one that turns ball or UFO the same, on the side it moves to | 14116476, 5183 (ball, down); 89496627, 9374 (mini UFO, up, two plays); GRIEF 149992717, 29869 (ball, up; the play is then GD's to its death at 29927). Open: 89496627's next tick, where a held button flaps ours and not GD's | `GDLM_WAVEBALL=0` |
| a wave going up a slope under a block that held it down is set on the slope's tip once the block is behind it | GRIEF, 12584: 2.04 under the tip | `GDLM_WAVETIP=0` |
| ... and it dies on that tick when the new box is in the solid half of a thorn slope on its feet's side; one on its head's side does not kill | GRIEF, 13566 of the next play dead, 11 by 8 in; 1119 alive, 8 by 13 in. One sample each | `GDLM_SHIPTHORN=0` |
| a thorn slope an upside-down ship would be set on kills instead, its level end past the peak too | GRIEF, 13771: 1.15 under the peak dead, 0.85 the tick before alive; 13872: one above its feet, 1.08 deep dead, 0.49 alive and not set on it | `GDLM_THORNTIP=0` |
| a ball pushed out of a moving block's side rolls on from there as it would on a floor, so its turned box meets the next thorn as GD's | Power #5 76421638, 4642 and 5161; 37456092, 2883 | `GDLM_PUSHROLL=0` |
| a falling ball whose front passes the lowest point of a moved ceiling is set under that point, speed kept | Power #5, 5161: 3.9 in. One sample | `GDLM_BALLFRONT=0` |
| a ball flipped on the last tick of a rising slope leaves with the slope's throw | for the time it rode it: Power #5, 5442: 4.477 on 45 degrees; one just landed on the tip keeps the flip's own 3.995: 110772842, 8248 | `GDLM_FLIPEND=0` |
| any orb taken by a button already held turns a ball's roll a tick sooner, not only one that turns gravity | Power #5, 5174, a pink one; 17 other held orbs show nothing, the ball rolled that way already; not on the tick a portal only makes it a ball: 89496627, 1954; 119544028, 3427 | `GDLM_ROLLHELD=0` |
| an upside-down UFO is put on a ceiling slope that climbs away from up to a unit short, if it moves faster than the slope, and kept on it; it waits level with a low end ahead of it, no launch; its flap off such a slope is 8; with the button down its head stays on a floor slope that falls away | Power #5 76421638, 7408-7422, 7871-7888, 7917, 8403-8405 | `GDLM_UDUFO=0` |
| a ship past a floor peak and over a unit under it is held on the peak while it rises slower than the slope too, not only when it sinks | Power #5 76421638, 12761: vy 0.467, a 2:1 slope at 2x, 2.03 deep; thrown at 3.919 the tick after | `GDLM_SHIPTIPUP=0` |
| a ship that was on this very slope and grows past its end there (mini to normal size) is set level with the peak and flies on at its own speed, no throw | Spooky #5 84330334, 10068: 2:1 slope, 12.2 deep, on at 4.011 (the parting that had been open there) | `GDLM_GROWTIP=0` |
| the tall side of a falling slope is a wall for a ship 15 or more under the peak, met with its small box | Power #5 76421638, 13305: 35 under, dead 0.17 in, alive 1.4 before; 13422: 15.4 under (`GDLM_SIDEDEEP`) | `GDLM_SHIPSIDE=0` |
| an upside-down ball too rolls on along a climbing ceiling slope's line past its high end, until level with its top, then is thrown off at 0.9 of its climb (the cube's UDEXT) | Force #3 110772842, 9757-9773: 1:2 at 3x, 30 past the end, then 3.900; also closes an open parting in 68048356 and 4243988 | `GDLM_UDBALLEXT=0` |
| a mode, speed, size or gravity portal met before a 747 teleport on the same tick is taken from where the player was, even when the exit is clear of it | GRIEF 149992717, 15607: a mini wave comes out a ship | `GDLM_TPOLD=0` |
| a wave safe on D tiles that rides or comes down over a rising slope's tip is held on it for one tick, free the next, held again while its box is over the tip | 29416734, 19104-19107; GRIEF 149992717, 16464-16467 | `GDLM_WAVEDTIP=0` |
| a dash along a block that sinks goes down with it | Magic #4 39853981, 5802-5850 | `GDLM_CARRYDASH=0` |
| a dashing ball over a sunken block that is switched on that tick is set down on it, then goes down with it, if the block where it was built reaches into the ball | Magic #4 39853981, 5794 (0.52 over it, and 2.47 over it in another play; the block had sunk 8 units); ONE spot, four plays | `GDLM_DASHON=0` |
| a falling ball that reaches a block only with its front edge, a steep slope's foot on that block's corner, is not set on the block: it falls on until the slope has it | Lava #3 28127292, 6260-6263; ONE sighting | `GDLM_BALLFOOT=0` |
| ...at a flatter slope's foot (1:2) too: it falls on to the slope's line drawn on before the foot, 15 / cos(angle) over it | Happy Land 151163186, 1881-1883: 702.087. ONE sighting | `GDLM_BALLFOOTLOW=0` |
| a falling swing that reaches the front edge of a block or thin line (up to 6 under the foot) with a steep slope's foot over it is not set on it: the slope's line, drawn on before the foot, takes it, upside down at 0 on the first tick, then 2 up | Happy Land 151163186, 5332-5336. ONE sighting | `GDLM_SWINGTOFOOT=0` |
| an object at a multiple of 100 exactly is in the 100-unit section below it, so it is met after the ones past it (which block a landing on two at once compares with for the jump snap) | Inferno #1 91380905, 13062 (a line at 19500, a block at 19530; two plays, both then as in GD to their last tick); the strip at 13200 (touch) says the same; no other double landing tells | `GDLM_SECEDGE=0` |
| The options trigger's key 160 ("unlink dual gravity"): 1 = a flip of one dual player no longer turns the other, -1 = linked again. Replaces "both turned at once: neither turns the other" (`GDLM_BOTHFLIP`, used only with `GDLM_UNLINK=0`) | Monday October 26th 151297066, on from x 6030: 6418, 8933, 9020, a green orb each and each turned once; linked, Power #4's shared dash orb turns both twice | `GDLM_UNLINK=0` |
| A solo portal in free mode (key 111) leaves no band, as a dual portal in free mode does | Force #3 110772842, 12048: an upside-down spider flies on up through the roof the sim kept at 1170; with it the play ends on GD's tick, 12201 (one play; the other two played levels with such a portal, 119544028 and 152750722, go as before) | `GDLM_SOLOFREE=0` |
| Split into two while player 1 stands on something, player 2 leaves the surface that very tick: he is player 1's own step as if nothing held it, turned round, so his first gravity step still goes towards the surface. On the level's own ground (y 15) he cannot go in and starts from 0 a tick later | 12 splits in 11 levels, all now within 0.001 for 30 ticks: cube 0.048, 0.215; mini cube 0.212; mini ball 0.029, 0.129; ball 0.024, 0.106 (Astro 139882519, 9854); ship 0.0155, 0.069 (8660411, 26787, ONE ship); Shadow #1 26949498, 453 the one on the ground. Artificial Ascent 27122654 (run17ek, 8489) died of the 1.9 this grew to, 8643, on GD's tick with it | `GDLM_DUALDROP=0` |
| A green or blue orb's throw is rounded to 0.001 as it is given, as a jump's is | Artificial Ascent 27122654 (run17el, 29578): a mini ship off a green orb at -6.395, -6.496 a tick later (ours -6.497); the 0.03 it grew to touched a UFO portal, 30154, and the simulation now dies there with GD. Green: ONE play; blue the same way, not measured by itself | `GDLM_ORBROUND=0` |
| An upside-down cube coming up at the lowest point of a ceiling from which a slope climbs away is stopped level with that point as soon as its front is past it, stands there till its middle is past, then falls free, the slope's line let be until its back is past too. Not where a flat ceiling or a slope in the same line leads to the point | Artificial Ascent 27122654, 31657-31663 (player 2, mini, 0.77 in); Crystal #5 36792656, 20456-20465 (full size, 0.44 in): two plays | `GDLM_VSTAND=0` |
| A mini cube riding up under a climbing ceiling slope goes on to the next in its line; the flat underside of a floor slope already passed does not hold it | 27122654, 31701-31702, ONE sighting | `GDLM_MINIJOINT=0` |
| A cube or UFO carried down past a falling slope's foot (DNEXT) is on a flatter slope that goes on from there as soon as that one's line is the higher | Crystal #5 36792656, 20656: 1:1 into 1:2, ONE sighting | `GDLM_DNFLAT=0` |
| An upside-down robot flying off head-first into the thin point of a slope or wedge dies, as the cube (TIPHEAD) | 27122654, 32989, ONE death; GD a tick or two sooner than ours | `GDLM_ROBOTHEAD=0` |
| ...and an upright robot under the low corner of a ceiling slope that climbs away ahead, that corner nearer its middle than 0.86 of its half (12.9); cubes live there | Plasma Pulse Finale 38655495, 9674: 12.79 dead, 12.98 a tick before alive; cubes at 10.6 and 12.9 alive (26681070, 76421638). ONE death | `GDLM_ROBOTCORNER=0` |
| What a toggle orb (1594) calls starts in the orb's own tick: a wall it moves has gone one step by the tick after the press | Swaggy 152702190 (run18co), 11728, 11863, 12707, 12832: four orbs, 4.270 on the first tick | `GDLM_RINGSOON=0` |
| A roof coming down on a cube under an H block takes him down with it however fast it comes (up to 10 in a tick, not 2) | the same, 12707: 795.000 to 790.730 | `GDLM_HEADPRESSMAX=2` |
| A cube jumping against a low roof on a held button falls where roof and floor vanish together, he does not jump once more | the same, 12950 after a jump, 13938 after a green orb: -0.215. A fresh press off a block that goes on that tick still jumps (152895958, 9833; 116662608, 5313) | `GDLM_ROOMGONE=0` |
| An area scale (3008) that leaves out its width (233) or height (235) means 0, not 1: its blocks are lines near the player | Swaggy 152702190, 13370: a cube upside down lands on two blocks side by side and on their squeezed copies; the left one's line is met first, so the jump snap takes him 2 back; the play has 4 small partings left of 134 and ends on GD's tick | `GDLM_ASCALEZERO=0` |
| A wave that a mode portal turns into something else meets the spiked slopes with its new box in that very tick | Yatagarasu 28220417, 6780: a mini ball 16.5 under the face of a 363, dead as it becomes one (seen for the ball only) | `GDLM_THORNMODE=0` |
| An upside-down robot coming down slower than the ceiling slope it meets is held by it at once, as the ball and the mini cube, also on the line drawn on before its high end; not while the button carries its jump | 27122654, 32994: -0.487 against 45 degrees at 3x; its jump then has GD's share, 1.390. ONE sighting | `GDLM_ROBOTSLOW=0` |
| ... and jumping off it, carried along the line, it is not set under the block at the low end, as the cube is | 27122654, 33006-33009, ONE sighting | `GDLM_ROBOTCARRYON=0` |
| An upside-down ship over the rising side of a peak of two floor slopes is not lifted by the far one, whose high end its box is in | 27122654, 33099-33104, player 2, ONE sighting | `GDLM_FARPEAK=0` |
| A hold-mode touch trigger (1595, key 81) acts on a release only if it saw the press: met with the button already down it lets that release go by | Project Muse 31912642, player 1's button down since 8804, met at 9052, let go at 9095: its piece stayed on, dead 9097. ONE play; a release that acts a tick later would explain it too | `GDLM_PRESSSEEN=0` |
| A portal that a rotate trigger has taken all the way round (360 degrees) stands upright again and is still met as a turned one, by the player's own turned box, as an orb turned by an area trigger is (`GDLM_AREATURNORB`) | Treasure #3 116662608, 4017-4021: a 2x speed portal taken by a rolling ball three ticks later than by the upright boxes; ONE sighting, exact with the ball's angle | `GDLM_FULLTURN=0` |
| A state block (3640) spawns the triggers of group 51 as the player's box comes to touch it, an edge counting, and those of group 71 as he leaves it | Treasure #3 116662608, 6126-6160: a block sinks 6 under him, every tick as in GD; ONE sighting, of the entering only: the leaving is UNCHECKED | `GDLM_STATEBLOCK=0` = not modelled |
| A spider's teleport whose landing on the block straight ahead lies inside a hazard block (3610) stands: he goes there and dies. With no block straight ahead the hazard block still counts (147921736, 151677971, 152826956) | Treasure #3 116662608, 19684: up to 2671.5, not to a roof only his back was under; ONE sighting | `GDLM_SPIDERDMG=0` = it counts as a spike |
| ... the same where the landing is the band's own floor or roof | Imagine a place 143563955, 17334: up to 2401.5, past a roof 4.6 behind him. One sighting; with no hazard ahead he goes to the band's roof past a side block as well (31037168, 10399; 56026863, 11056) | `GDLM_SPIDERDMGBAND=0` |
| A mini ball that comes down past a rising slope's peak is set level with it and thrown off, as the full-size one | Treasure #3 116662608, 20759-20760: 3.25 under, then 2.218; ONE sighting | `GDLM_BALLTIPMINI=0` = it falls past |
| A ball coming down on a roof (a rising slope from the same tip as the ceiling slope under it) lands on the roof, though its foot point is still before the tip | the same play, 20796; ONE sighting | `GDLM_ONROOF=0` = pushed under the roof |
| A ball turned upside down by a gravity portal on its way up a slope starts from vy 0, is pushed on up and is thrown off the end by the ticks of the whole ride | the same play, 20816-20823: 0, 0.129 a tick, 5.544; ONE sighting | `GDLM_BALLTURN=0` = half the slope's speed, thrown by the ticks after the turn |
| The two rules for an upside-down ship at a peak (`GDLM_FARPEAK`, `GDLM_UDSHIPCARRY`: the near side takes him, the far side does not lift him) hold for the UFO, but for one that rides the near side already and flaps (137210453, 7734: lifted) | Treasure #3 116662608, 21244-21248, a mini one; ONE sighting | `GDLM_FARPEAKUFO=0` = the ship only |
| An upside-down UFO thrown down off a ceiling slope faster than its top speed keeps that speed, as the upright ship | Treasure #3 116662608, 21803: -14.567, then 0.152 a tick; ONE sighting | `GDLM_UFODOWNOVER=0` = cut to 9.412 |
| An upside-down mini UFO held at the peak of a rising floor slope flaps at its top speed | the same play, 21252: 2.11 down in the tick; ONE sighting, the full size UNMEASURED | `GDLM_UFOPEAKFLAP=0` = the plain flap |
| An upside-down UFO that flaps while it slides down a ceiling slope is pushed on along it, keeping its own speed (-2 at least while held, 0 let go), and is thrown on at the end as ever | two more plays of it (run17ex, 21794-21803; run17ey, met by the slope in its flap, 21782-21803), every tick | `GDLM_UDUFOFLAP=0` = taken for standing on the slope, no throw |
| ... and when that flap's own speed takes it past the slope's end between two ticks it is thrown on all the same, moved by its own speed on that tick. Held at -2 on the slope at full size too | our own GDLM 99 ThumperJumper played from its file, 2026-12-30: 6605-6632 every tick (-4.628 at 6628); GD cleared the level, the simulation had it dead on a saw at 6938. ONE sighting. Not when it flaps off the slope before the end (8660411, 24910; 110772842, 16762) | `GDLM_UDUFOOFF=0` = it keeps its own speed |
| A UFO a falling floor slope carries down is not held to its top speed (7.5 mini, 6.4): it stays on the line however steep | Thinking Space II 119544028, 2026-12-30, 10829-10836: a mini one on a 2:1 slope at 3x, 3.90 down a tick; ours hung in the air over it. ONE sighting | `GDLM_UFOSLIDE=0` = held to it |
| ... and a mini UFO goes on down the line past the slope's low end as a full-size one (`GDLM_DNUFO`), with its own half | the same play, 10837-10841: to the block under it, exact. ONE sighting; a mini cube is left alone | `GDLM_DNMINI=0` = level with the slope's end |
| A rising flyer is lifted onto a moving block from 6 PLUS the block's own rise of the tick under its top, as the cube and the robot | the same play, 10985: a UFO 6.11 deep, the thin line rising 0.147 a tick. ONE sighting | `GDLM_RISEREACH=0` = 6 whatever the block does |
| An upside-down ball rolling down a ceiling slope is not set on a block hidden behind it AND behind the next slope, that climbs away from the same low point | Thinking Space II 119544028, run17fc, 2026-12-30, 12406-12419, player 2: ours lost its ride count there and left at -3.45 where GD throws it at -5.909 (17 ticks of 24), and GD's death at 12481 came 117 ticks late. ONE sighting; the ball only | `GDLM_VALLEYHIDE=0` = set on it |
| A portal of another mode met on the tick the button goes down turns a spider first; the press is the new mode's (a cube jumps, no teleport) | Portal #2 62995779 (run17fe), 12266. ONE play | `GDLM_MODEHERE=0` |
| A cube on the ground, or landing on that very tick, that a portal turns into a ball is on the ground too: with the button down it turns over on the next tick, even let go in between | Abyss of Darkness 49896559 (run17fg), 13178; the plays' own flag at all 35 places with a still floor; not on a floor that rises under it (76421638, 4641) | `GDLM_BALLSTANDS=0` |
| A size portal met on the tick the button goes down sizes a spider before he teleports: he stands at the new place at his new size at once (a recorded play and the flood; as `GDLM_MODEHERE`) | Abyss of Darkness 49896559 (run17fi), 15808. ONE play | `GDLM_SIZEHERE=0` |
| Player 2 starts a dual with every orb unused, one player 1 took on that very tick too, so the next press gives it to him (pads UNMEASURED) | Tartarus 59075347 (run17fj), 8987-8990. ONE play | `GDLM_P2FRESHORB=0` |
| In a dual, a turning orb player 1 comes to with the button already down turns player 2 before he moves in that same step | Tartarus 59075347, 8991: vy -1.912, ours had -4.460; Fexty 25449475 (run16k), 11089: 2.29 off without it | `GDLM_LINKHOLD=0` |
| ... and one player 2 comes to turns player 1 before his next move | Tartarus 59075347, 9023; Fexty 25449475 (run16k), 11015. With both that play never parts from GD | `GDLM_LINKHOLD2=0` |
| A player a teleport put outside the flying band is out of it for one tick; on the second its edge holds him again (it was: once all of him is inside) | Tartarus 59075347, three balls of a dual in two plays: run17fj 9025, run18b 9019 and 9027, 435.00 under a roof at 450. The floor UNMEASURED | `GDLM_TPTWO=0` |
| A ball stopped by its band's edge head first counts as on the ground that tick and the next: a press turns it there as a tap does | Tartarus 59075347 (run18c), 9098-9100: ONE press. The flag alone, up for two ticks with ordinary gravity, also in 84330334, 11362, and 139168426, 12931; upside down with GD's old gravity bug it stays up longer (69487890, 10929), not modelled Not at the level's own ground (y 0): GD's flag stays down there and the press does nothing (23262780, 9005) | `GDLM_HEADEDGE=0` |
| In a dual, player 1's own tap (off a ledge, or at the band's edge) comes before the orb player 2 takes with the same press: he is turned once, at the tap's speed | Tartarus 59075347: run18c 9100 (-3.186) and run18d 12261 (11 ticks off a ledge, 2.549). Two presses, one level | `GDLM_LINKTAP=0` |
| An upside-down wave on D tiles flying up a slope on its head side is set on the slope's tip once its contact point is past it, its middle not yet, and flies on from there | Abyss of Darkness 49896559 (run18e), 17338: 313.00, ours 312.67. ONE sighting; upright UNMEASURED | `GDLM_WAVEUDTOP=0` |
| A portal's edges in x are compared as 32-bit numbers | Tartarus 59075347 (run18f), 13430: the wave's front at 18589.59961 takes the speed portal built at 18615.1 - 25.5; and GRIEF 149992717, 25965, eight plays | `GDLM_EDGE32=0` |
| A spider that jumps to a ramp ahead of its middle meets the ramp's line drawn on, but no higher than the ramp's top; below its foot the line goes on | Abyss of Darkness 49896559 (run18g), 17838: 373.50, ours was 5.69 higher; 14839 of the same play for the foot; and 75214901, 6468, three plays | `GDLM_RAMPEND=0` |
| The angle an old dash ended at is gone once a mode that tilts (ship, UFO, wave, robot ...) has flown since: turned ball in the air it starts at 0 and does not spin until it lands, flips or meets a speed portal; from cube it keeps its turn | the turn: over 950 changes to ball in all GD logs (`local/ladder/run18/ballrot.js`); the stale angle: Abyss of Darkness 49896559 (run18i), 21315, a turned gravity portal a tick early for it at 21783 | `GDLM_DASHSTALE=0` |
| A press on the tick a slope's end throws an upside-down ball off its surface is no tap (one just rolled off a ledge still taps) | Abyss of Darkness 49896559 (run18j), 21764. ONE sighting | `GDLM_THROWN=0` |
| A held button takes an orb the walk meets BEFORE a mode portal on the same tick still in the old mode (not a wave or ship), and the portal does its part to that throw: 15.76 halved to -7.88 | Abyss of Darkness 49896559 (run18k), 28528, player 2: cube, red orb, ship portal. ONE sighting | `GDLM_ORBBEFORE=0` |
| A cube's head that runs into a block soon after its last gravity change is stopped there, level with it and still; later on it dies | Thinking Space II 119544028 (run18m), 12496: a mini cube 21 ticks after a green orb; then GD's for both players to the death, 113 ticks on. Soonest head death after a change in the plays: 110 ticks (75206202). ONE sighting, the cut of 24 ticks is a GUESS | `GDLM_FLIPSAFE=0` |
| After the solo portal player 1 goes on from player 2's place with its OWN memory of the portals, orbs and pads used: a teleport only player 2 had met takes him again the tick after | Thinking Space II 119544028 (run18o), 13022-13023: 639.26 -> 625.00; then GD's to the death, 54 ticks on. ONE sighting | `GDLM_SOLOUSED=0` |
| A full-size wave over a 1:2 spiked slope of the 17xx kind dies within 9.655 of its line (9.555 before) | Thinking Space II 119544028 (run18p), 13513: dead at 9.649; alive at 9.66 (37398911, 6673). ONE death | `GDLM_SPIKYDIVE=0` |
| An upside-down ship that a ceiling slope has pushed down to its band's floor is not thrown off the slope there: it lies on the floor at speed 0 until its box is past the slope | Gauntlet of Water #3 81764520 (run18q), 12784-12795: 75.000 and vy 0 for 12 ticks, held or not. ONE sighting; the right way up unmeasured | `GDLM_EDGESTAY=0` |
| A time warp (1935) called by its group or touched acts from the tick after, until the player passes the next one | Haunted #2 110398067 (run18r), 7162-7663: a toggle orb's group, every tick as GD to the death. ONE sighting | `GDLM_WARPCALL=0` |
| A gravity trigger (2066) in the group a toggle orb calls counts from the orb's own tick | the same, 7162: 13.594 to 13.537 = 0.3 of a tick's 0.19 | `GDLM_RINGGRAV=0` |
| A fall under a time warp is rounded to a thousandth once, after the slowing | the same, 7168-7240: 0.044 a tick (0.04366), not 0.043 | `GDLM_WARPROUND=0` |
| A mini wave meets an upright orb with its own 6 x 6 box too, not 10 x 10 | Thinking Space II 119544028 (run18s), 14904: a blue orb 3.0004 off, not taken; 4.85 off (3742), not taken; every one taken was within 3 (3 levels). The earlier 4.78 was a yellow orb, which does nothing to a wave | `GDLM_MINIORBBOX=0` |
| A teleport (747) a toggle orb switches on takes the player in the orb's own tick, after the move, when he is in it | Haunted #2 110398067 (run18t), 9859: 1995.000. ONE sighting | `GDLM_RINGTELE=0` |
| ... and a gravity portal at that teleport's exit, after it in GD's walk, turns him on the same tick | Plasma Pulse Finale 38655495, 19233: a mini spider out at 633.00 with 2.214, half his speed. ONE sighting; other portals there not seen | `GDLM_RINGTELEGRAV=0` |
| ... and so does a size portal there | Amethyst 119550490, run18dj, 9231: a mini ship out at 63.00, full size at once, 8.000 the next tick. ONE sighting; speed and mode portals there not seen | `GDLM_RINGTELESIZE=0` |
| a pad that throws a standing spider on the tick of its press wins: no teleport, and none on the next tick either (the upside-down coyote is for a fall off a ledge, not for a throw) | Plasma Pulse Finale 38655495, run18dk, 19354: a mini spider upside down, a red pad, -9.600. ONE sighting (a spider pad: `GDLM_PADHERE`) | `GDLM_PADTHROW=0` |
| an upside-down cube riding down a ceiling slope whose front meets a block standing out before the slope's low end (underside level with that end) is set under it at once, and thrown down the tick after with the launch for the ticks it rode | Plasma Pulse Finale 38655495, run18dn, 28367: 12.9 deep, then -8.318 = 19/24 of the 2:1 launch. ONE sighting. Not on a 1:1 slope: 28794068 (1189) and 32614529 (13942) ride on past the same thin block, five plays; where between the two it changes is unknown (the cut is at 1.5) | `GDLM_LOWBLOCK=0` |
| A full-size cube coming up under the low end of a ceiling slope that falls the way it runs dies there, its middle past the end, its box not | the same, 11051: 0.72 in alive, 2.23 in dead; no counterexample in the last three plays of each level. ONE death. Alive 1.77 in with 0.2 of its width left under it (GDLM 79's saved route, played to its end in GD): the rule asks for 2 in and 3 of the width | `GDLM_HEADEND=0` |
| A spider or flyer that comes into a dual portal in free mode (key 111) is in free mode itself: no band, also not from an earlier camera offset (1916) | from the level's build, not yet from a play: with the band at the ground Haunted #2 110398067 (x 17835) put the spider 1,700 lower | `GDLM_DUALFREEIN=0` |
| A full-size upside-down ship held down along a falling ceiling slope at its own speed is thrown off the low end by the slope launch on the tick its point passes it; that tick it still moves by its own speed (as the upside-down UFO) | Gauntlet of Water #3 81764520 (run18w), 13787: -3.892 moved, then -4.505 = the full 1:2 launch at 3x; with it the whole play agrees, the death included. 39853981 (run17dt), 7478: -7.756 off a 2:1 slope at 2x. TWO sightings; the mini ship unmeasured | `GDLM_UDSHIPOFF=0` |
| A ceiling slope's low end throws an upside-down ship down, as an upright one; only a floor slope throws it up | Gauntlet of Water #3 81764520 (run18y), 13787: 239.981, -4.505. The slope decides, not his gravity: turned the right way by a gravity portal on the tick a floor slope throws him, he goes up: 127028328 (run17aq), 11029, +11.836. One sighting of each | `GDLM_CEILDOWN=0` |
| An upside-down ship thrown off that end onto the band's floor is not caught by it again until it is over a unit deep in it: it lifts off by itself, is then set back at 0 and thrown again | the same play's player 2, 12783-12794: 75.023, 75.070 ... 75.834, 75.000, then -4.734 (0.4). 127028328 (run17aq), 10966: 0.39 in it, not caught. TWO sightings; the mini one unmeasured | `GDLM_UDSHIPTIP=0` |
| A falling ball is pushed out of the underside of a moved block only while the block moves; past one at rest it falls on | Gauntlet of Water #3 81764520 (run18q, w, y), 5516 and 5564: 0.65 and 0.78 deep; the two pushes seen before (37456092, 76421638) are by blocks on the move | `GDLM_BALLREST=0` |
| ... out of one that comes towards him, up to 10 deep (GD's own margin), at his own speed | Firework 75206202 (run18bm), 16266-16267: 10.31 in its side left alone, 9.56 set under it, the block sinking 0.045 a tick. ONE sighting | `GDLM_PUSHTEN=0` |
| a flying band's edge holds a flyer before he meets a portal, however fast he moves into it: a mini wave gliding along the floor is made big at once | Digital Descent 37456092 (run18bp), 11096. ONE sighting | `GDLM_EDGELIFT=0` = only when he moves under half a unit into it |
| a wave on D tiles whose middle is over the point a 2:1 floor slope and a 2:1 ceiling slope share (a wedge pointing at him) is carried up the floor one, 3 / cos over its line, not set under the other | 37456092, player 2, 11139 (flipped, mini). ONE sighting | `GDLM_WEDGEOVER=0` |
| a mini wave on a floor slope counts as on a D tile while the arming lasts: two ticks from the last one his own step touches, though the slope has lifted him clear of it | 37456092, 11139-11142: dead on GD's tick. ONE sighting; the big wave by where the slope put it (Hellgate, 6627) | `GDLM_DKEEP=0` |
| a wave on D tiles sliding down a ceiling slope stays on it till its point, h tan(angle / 2) ahead, is past the low end; the level block there does not set it lower before | Tidal Wave 86407629 (run18bo), 31223-31225. ONE sighting | `GDLM_WAVELOWEND=0` |
| ... and those ticks are a ride: the ship it becomes there is thrown off by all of them | 86407629, 31227: -4.477 after 26 ticks (ours -1.791). ONE sighting | `GDLM_WAVECOUNT=0` |
| an upside-down ship a floor slope's end held the tick before is not riding the ceiling slope over it: under a unit deep in that one's tip it is let be | 86407629, 31229-31231 | `GDLM_UNDERIT=0` |
| ... also with the button down, when the ceiling slope's end had him the tick before | 86407629 (run18bq), 31227: 0.469 into the tip and let be, 31228 set back | `GDLM_UNDERIT=0` |
| an upside-down wave rising at the end of a level block whose neighbour is a ceiling slope climbing away is stopped by the block while his box is still under it, and flies on the tick after | Digital Descent 37456092 (run18br), player 2, 11080-11082. ONE sighting | `GDLM_WAVEBLOCKEND=0` |
| ... and a flipped wave that is not over that end's level (whatever holds him there) is not pulled down onto the slope's line drawn on before its end | 37456092 (run18bt), player 1, 11264: 264.875, ours 263.074 | `GDLM_WAVEBLOCKEND=0` |
| a flipped wave on D tiles that moves down while its box comes in under the side of a lower block is set under that block at once; the ceiling slope ending there does not lift it to its line | 37456092 (run18bt), player 2, 11153: 264.875, ours 267.167. ONE sighting | `GDLM_WAVEINUNDER=0` |
| thrown off a floor slope's end, an upside-down ship is left up to a whole unit under its level | Tidal Wave 86407629 (run18bs), 31241: a pink orb pushes it 0.903 in; ours set back to 0.5. ONE sighting | `GDLM_EDGEDEEP=0` = half a unit |
| the turn a dash hides keeps the way the dash began through gravity portals; a dash that ends before its first drawn frame has turned nothing | 182 dash ends, one play a level: flips 86407629 (30558), 75206202 (1576), 29094196 (3314: -1669, ours was -960); no frame 86407629 (22900), 75206202 (17935). The rest that differ are one drawn frame (16) off: GD's own frame luck, not a rule | `GDLM_DASHSTART=0` |
| A zoom trigger met within 4 ticks after a flying portal sets the band's height too, as one met before it | Gauntlet of Haunted #2 110398067 (run18z), portal at 11203, zoom 1.1 -> 0.8 two ticks later: GD's UFO fell to 1757.1, under the band of 1.1 (1783.6); with 0.8 the play agrees to its death. ONE sighting; the 4 is a guess (a frame), 9 and 11 ticks (110679874) say nothing | `GDLM_ZOOMSOON=0` |
| ... and the band goes with that zoom as it eases (its own easing), about the band's middle | the same level as the wave (run18zb), 11593-11596: gliding on the floor, down 0.1125 a tick, 1758.895 where 1920 - 150 / zoom gives 1758.910; both plays (wave, UFO) then agree to their deaths. Two plays, one spot. Whether a zoom under way BEFORE the portal glides too is open | `GDLM_ZOOMGLIDE=0` |
| ... in whole ticks from the first one past the trigger, not by x | the same glide read back to its time: 389.001, 390.002, 391.003, 392.002 ticks; 0.015 of height, and the wave's box touches or misses a portal 1900 ticks on by 0.01 (12133) | `GDLM_ZOOMTICKS=0` |
| A flying band off the ground goes with EVERY zoom, however long after its portal, about its middle | the same level (run18zd), 13253: a wave portal met at zoom 0.8 (12133) lays the middle at 1950, 460 ticks on a zoom back to 1 starts, and the wave stops at 1810 = 1950 - 150 + 10; GD's own view is centred on 1950 in the log, before and after. Then seen in three more plays: 110679874 (2015) and two of our own Hellgate levels, which die in GD on the tick this rule gives (10672 and 42289) and cleared without it. A band on the level's ground with no offset is left as it was (RainbowRoad v10, played by hand, no log) | `GDLM_ZOOMFOLLOW=0` |
| A zoom that starts while the one before it still runs goes on from where that one had got to (the tick before), not from its target | 110679874, 2015-2019 (one play): 0.8 to 1.5 in 2 s, 300 units on back to 0.8 in 8 s; the ball rests under a roof at 383.934 that rises 0.021 a tick, which is that ease to the thousandth, and the play then agrees to 5237 instead of 2007. Also a second sighting of the band going with a later zoom | `GDLM_ZOOMFROM=0` |
| A camera offset moves the band by its own ease (keys 30 / 85) in whole ticks, and beside a zoom the band has the zoom's size of that tick, not its target's; so both together lift a band off the ground | our GDLM 44 hellgate gameplay full (one play, 2027-01-01), 3280-3363: offset 40.5 on ease 3 and zoom 0.856, 0.35 s each from one x, a UFO on the ground lifted 4.161, 1.572, 1.145 ... to 0.002 on every tick. Left open: a floor that would go under the ground (the band stays as laid, RainbowRoad v10), an offset that cuts into another one | `GDLM_OFFTICKS=0` |
| A band's floor or roof that a zoom or offset moves holds a player but does not stop him: his speed goes on building till the edge stands still | the same play (a UFO, to -6.4 on a floor going up, then down); 110679874, 2015-2019 (a ball under a roof, 11.481 to 11.997). As a band sliding in under a still camera (`GDLM_BANDSLIDE`) | `GDLM_EDGEKEEP=0` |
| A lock on player 2's button (options trigger, key 199) set before he is there is gone when the dual portal makes him | the same play, 14370 (the lock), 14381 (the portal): his wave turns with the button on every tick up to the next lock (14416), on none after it. The play then agrees to its death, both players. ONE play | `GDLM_LOCK2DROP=0` |
| An upside-down ship coming down on a post with a floor slope standing on it, both starting at the same place, is caught by the slope's line drawn on (half / cos(angle) over it, vy 0), not by the post | Water #3 81764520, 18939-18940 (one play, a mini ship on 45 degrees: 155.142 and 157.091; the post gave 159.000); the full-size one unseen | `GDLM_POSTSLOPE=0` |
| A spider's tap in the tick his move crosses a trigger that switches the controls off (options 2899, key 165) is lost, and so is any tap while they are off: the tap acts after the move, when GD has fired what it crossed | Spider #3 133405788, two plays: 2496 (run18zl), 2500 (run18zn). One spot of one level | `GDLM_SPCTL=0` |
| A spawn loop whose wait is under a tick (0.0001 s) goes round once every tick; what acts at once in it (teleport, item compare, spawn) does not count towards the loop's cap | UNMEASURED: from the way Spider #3 is built (a teleport trigger in such a loop holds player 1 from x 2655 to 8085, let go by a stop trigger). No play has reached it | `GDLM_TICKLOOP=0` |
| The tall side of a falling slope is a wall for a mini ship too, and touching it counts (its small box's edge ON the side) | Water #3 81764520, run18zi, 27029: x + 4.5 = 44430.000, the side's own x, 18 under the peak. again 4.86 under the peak in run18zr, 27168 (`GDLM_MINISIDEDEEP=15` = from 6 under it); nearer the peak UNMEASURED | `GDLM_MINISIDE=0` |
| A cube that jumps on the very tick a portal makes it big turns as after any jump, and at the small one's pace (2.25 a tick) until something sets its turn again; not at half speed backwards, as one thrown off a slope through a portal does | World #1 83313115, run18zk, 11470: 27 degrees off at a turned wave portal at 11678, which it met a tick early. The play then agrees to its death. ONE jump | `GDLM_JUMPPORTAL=0` |
| A robot or a spider a portal makes a cube in the air does not turn on the portal's tick; a ship, UFO, wave or swing does | the plays' own angles: 196 of 198 from robot and spider stand still (the two others took a pad on that tick), the some 1,480 from the others turn (`local` count over 815 plays, 2027-01-01) | `GDLM_WALKCUBE=0` |
| An upside-down cube a steep ceiling slope carries along turns towards the slope's own angle at the slope's pace, not on by its spin; on the tick after a block has caught it, not at all | Plasma Pulse Finale 38655495, 1039-1052 (to 0.002 degrees a tick). ONE ride | `GDLM_CARRYTURN=0` |
| A ball on a 2:1 slope rolls 1.86525 times as fast as on the flat (1.865 before) | the same play, 3279-3397: 5.79816 a tick; the 0.09 degrees it was off after 120 ticks, with the cube's 1.7 (above), made it meet a turned portal a tick early at 3450 | none |
| An upside-down ship held down along a falling ceiling slope is thrown by it the tick it outruns it, half way along too (UDSHIPOFF is the same at the end) | Gauntlet of Water #3 81764520 (run18za), 13778: -4.322, then -4.505, 17 units before the end; the play then agrees to its death. ONE sighting | `GDLM_UDSHIPRUN=0` |
| A mini ship falling past a rising slope's lone peak is set on it once it is over a unit under it, then thrown, as the full-size one | Gauntlet of Water #3 81764520 (run18zc), 14833-14835: 0.995 under it falling on, 1.74 under it 189.000 and 0, then 1.802; the play then agrees to its death. 137706235 (mended2, a GD clear), 8492-8493: 0.90 not, 1.23 set on it; the simulation clears it too now. TWO sightings | `GDLM_MINISHIPTIP=0` |
| A switch (1049) set off by a touch trigger's press works in the tick of the press, before the player meets anything (the first measurement of `GDLM_PRESSSPAWN`) | Gauntlet of Water #3 81764520 (run18ze), 15652: the press switches a gravity portal on, which GD's ship meets 1.2 units before it is past it; a tick later it is missed. The play then agrees to its death. ONE sighting | `GDLM_PRESSNOW=0` |
| A ship whose point passes the top of the slope it rides is held at that top and thrown off it, although a flatter slope at the same place was looked at first in that tick (the slope ridden when the tick began counts) | 76962930 (run16j), 8156-8157: 315.000 at 0, then 8.340 = the 1:1 launch at 3x. ONE sighting, the ship's | `GDLM_RODEFIRST=0` |
| A ship carried up a rising floor slope and turned upside down there by a gravity portal stays on the slope that tick at speed 0, and its ride goes on counting: the end throws it by the whole ride | 76962930, 8302 and 8311: 41 ticks before the portal and 8 after, 4.505 = the full 1:2 launch at 3x. ONE sighting; with these four rules that clear agrees with GD to 0.0004 over all its 11,977 ticks | `GDLM_TURNSHIP=0` |
| A wave over the flat back of a ceiling slope dies as over a block's face, not by the cube's 9 x 9 box | 76962930, 8552 and 8797: 4.30 and 4.15 over it, alive. One level | `GDLM_WAVEOVER=0` |
| Saws 1701, 1702 and 1703 have radius 6, times the scale (1.19 tried, turned and flipped too): box against circle, 6.00 lives, 5.95 dies | four plays of our own lab, `tools/ladderlab/sawlab.js`, 2026-12-31 | - |
| An upside-down cube that has flown up into the falling slope before a ceiling's lowest point is on that slope's line, not level with the point (`GDLM_VSTAND`) | Abyss of Darkness 49896559 (run18a), 17306: 292.95, ours 285.00. ONE sighting | `GDLM_VLINE=0` |
| An upside-down wave on D tiles over 1 deep in the point between a falling and a climbing ceiling slope is level with it every other tick and flies free between, until its box is past (the ceiling's `GDLM_WAVEDTIP`) | 49896559, 17316-17320. ONE sighting | `GDLM_WAVEUDTIP=0` |
| ... and then rides the climbing slope half / cos(angle) under its line, vy 0, over its joints and past the block behind it; it is taken when no further off than it moves in a tick (0.65 seen) | 49896559, 17321-17373. ONE pass; at 17346 GD is 0.72 lower for one tick, not understood | `GDLM_WAVEUDROUND=0` |
| A UFO a ceiling slope pushes meets a turned portal where its own flight had taken it, by its plain box too, not only by the turned one | Tartarus 59075347 (run17fh), 6782: 0.21 over it. ONE play | `GDLM_UFOOWNBOX=0` |
| An upside-down UFO leaving the low end of a ceiling slope keeps its own speed where that is faster than the throw (as the ship) | Tartarus 59075347, 6787: 5.676 against 4.734. ONE play | `GDLM_UFOOFFMAX=0` |
| A ball, robot or spider on the ground that a portal turns into a cube is still on the ground that tick, so a press then jumps at once | the recorded plays' own ground flag: 192 of 195 (robot 59 of 59, ball 99 of 101, spider 34 of 35); the jump itself: Portal #2 62995779, 12267, ONE play, on blocks; on the bare ground the simulation's cube starts that jump from the spider's height, 1.5 low: UNMEASURED | `GDLM_CUBESTANDS=0` |
| With two players on screen a press of player 2's works a touch trigger (1595) once (the simulation did it in both players' steps, so a flip was undone at once) | a slip of ours, found on Project Muse 31912642: its hold notes lie in player 2's lane and could not be held; a route made with it clears the level in GD (run17fa; the log does not show the life bar, so no proof) | `GDLM_TOUCHONCE=0` = twice |
| OPEN: two ships taking one blue orb on the same press. GD gives player 1 the throw and halves it before he moves (4.492, 2.246, then the button), ours a tick later: 0.47 in height, 0.14 in speed | 27122654, 33142, ONE sighting | - |
| A ball falling slower than a falling slope goes down is not caught by it, as the cube and the robot (`GDLM_SLOPESLOW`) | Cursed #3 69487890, 10927 (two plays): 0.03 and 0.96 under the block's top, the line 6 over its feet, vy -4.28 against -10.67 | `GDLM_SLOWBALL=0` |
| ... and on the next tick, past the slope's end, it is set back on the top of the block under the slope and stopped, but does not stand: a held button does not turn it, and it falls on from rest | Cursed #3 69487890, 10928 (two plays, one spot); both plays then end on GD's tick, 10968 | `GDLM_SLOWLAND=0` |
| A held ship that rises off a sinking block leaves from where it stood: the block does not take it down on that tick (as a jump) | Astro 139882519, 5079: 0.91 higher (one play); the play then goes with GD to its death at 5219 | `GDLM_SHIPLEAVE=0` |
| A robot that a teleport puts on the ground jumps on a held button one tick later than one that lands; the cube at once | Abyss of Darkness 49896559, 11556-11558 (one play; it then ends on GD's tick, 11564); cube: 89496627, 1176 | `GDLM_ROBOTTP=0` |
| Under a still camera with a zoom, the whole way in of the band's ground is divided by the zoom (starts (161 - band / 2) / zoom out, still 120 ticks), and the floor goes to the camera's middle less half the zoomed band, held over the ground only after the zoom | Clubslide 104679338, 7659-7686, zoom 1.2: 9.17 out, floor 24.76 = 149.76 - 125, every tick to 0.001 (one play) | `GDLM_BANDSLIDEZ=0` |
| A ship pushed along by a band's floor that still slides in stops falling when the button goes down, then flies off from rest | Clubslide 104679338, 7685-7688: -7.452, 0, 0.127 (one play, seen only at the floor, right way up) | `GDLM_SLIDEPRESS=0` |
| A mini ship that a portal turns into a UFO on a floor slope is thrown off it on that tick (at the old speed), the slope takes it back on the next, and the ride counts from there | Sakupen Egg 58002670, 8867-8875: 4.505, then off the end with the smallest share, 0.967; the play then ends on GD's tick, 9068 (one play). `tools/ladderlab/slopemode.js` over every log: a full-size ship (28200611) and a mini cube (45866767) stay on | `GDLM_SHIPUFO=0` |
| a ship pushed down by a post that ends level with the top of a 2:1 slope takes the post's face too (before: only one that ended lower) | Death #2 43923301, 3904: 12.9 up | `GDLM_POSTLEVEL=0` |
| a UFO the right way up sliding down a 2:1 ceiling slope is set under the post at its low end at once, and thrown down on the next tick ; only a post within 6 of the end of the slope it slides on (not one 16 over it: Death #2, 6897) | Death #2, 5291: -5.827, exact | `GDLM_UFOPOST=0` (2 = the ship too, not measured) |
| a portal in a later 100-unit column than the ceiling slope that pushed the player meets him where the slope put him; in the same or an earlier column, where he was before | Death #2, 5286 (later); Athanatos 75455747, 11769, and Fexty 25449475, 4276 (same) | `GDLM_PUSHCELL=0` |
| ... and a wave a floor slope lifts the same: a portal one column on meets it where the slope put it | GRIEF 149992717, 28450: a mini wave 0.44 into a 4x portal has the speed at once, not four ticks later; the play is then GD's to its death (28476). ONE sighting; other modes on a floor slope UNMEASURED | `GDLM_WAVEPUSH=0` |
| a teleport portal (747) with "redirect force" (347) and no turn leaves no speed up or down: its exit points right | GRIEF 149992717, 28333: a cube going up at 7.1 comes out at 0 (a wave too, run17dy). ONE portal; a turned one, and what 348-350 (min, max, mod) do, UNMEASURED | `GDLM_TPREDIRECT=0` |
| a spawn whose wait ends on a tick acts after what the player passes and touches on that tick | Project Muse 31912642, 6147: a missed note takes 1000 off the score for one tick; the round of the level's checking loop (0.01 s) that ends on it sees it and switches the spikes on. ONE sighting; none of 736 plays worse | `GDLM_WAITLAST=0` |
| a pad with key 117 ("reverse") turns the player who takes it to run the other way, from the tick after | Astro 139882519, 10606 and 10635: player 2 alone runs back for 29 ticks and is 61 behind player 1 from then on; both players are then GD's to the death (10800). ONE play; orbs with the key and a single player UNMEASURED | `GDLM_PADREVERSE=0` |
| each player has his own gravity scale (2066): one from before the dual is player 1's, player 2 starts at the plain one | Astro 139882519, 10032 on: 0.129 a tick beside 0.106. ONE play. Key 200 = player 2 only, 138 = player 1 only, neither = both: from the decompile, UNMEASURED in a dual | `GDLM_GRAV2=0` |
| a touch trigger (1595) counts the presses of player 2's own button as well, unless it names one player (198 = 1 or 2) | GRIEF 149992717, 33830-33906: a counter that switches a hidden spike on at the sixth press; GD died of it at 33943 though player 1 had pressed five times. ONE play; the count itself is not in the log | `GDLM_TOUCHP2=0` |
| a touch trigger (1595) that a stop trigger (1616) stopped switches nothing any more | Project Muse 31912642: each hold note has its own touch trigger, stopped when the note is held; with the old one still at work the second hold note (x 11237) cannot be passed. From how the level is built; a route made with it cleared in GD (run17fa, 2026-12-30; no proof, the log has no life bar) | `GDLM_TOUCHSTOP=0` |
| a teleport portal (747) is no step of player 1's for a group locked to his height: it stays, and goes on with his steps from there | Astro 139882519, 10780: he jumps 205 down, the platform does not, watched on every tick. ONE teleport. Player 2's, a lock to x, 2902 and 3022: UNMEASURED | `GDLM_LOCKTP=0` |
| a wave with a D block armed slides under a falling ceiling slope half / cos(angle) under its line, vy 0 (not its box's corner) | Force #3 110772842, 20966-20986: a mini one, 2:1, 6.70. ONE pass. The 1:1 of Crystal #5 36792656 fits it too; upside down UNMEASURED | `GDLM_WAVECEILROUND=0` |
| a falling mini swing meets a falling ceiling slope on its centre's line, as the full-size one | Force #3, 20988-20989: 20.12 under a 2:1 line. ONE pass | `GDLM_SWINGDOWNMINI=0` |
| ... and is held level with its low end for a tick and thrown the tick after, by the launch's own rule | Force #3, 20990-20991: -4.734 = 0.4 x 0.75 of the full launch at 3x. ONE sample; how long it rode is not counted (always 0.4): UNMEASURED | `GDLM_SWINGDOWNOFF=0` |
| a force block (2069) gives a mini swing 0.616 of its push, and it is not cut to its speed limit from then on | Force #3, 20994-21016: 0.277 of 0.45 a tick, to -15.305. ONE pass; the full-size swing's 0.6 is a guess | `GDLM_FORCESWING=0` |
| an upright swing rides a rising floor slope half / cos(angle) over its line at vy 0, past a block or line at its end, and is thrown off the top as the ship | Force #3, 21017-21053: 45 degrees, 12.73 over the line, 8.342 off the top. ONE pass (mini); full size by the same rule, UNMEASURED | `GDLM_SWINGFOOT=0` |
| a swing tilts along its flight as the ship does, 0.0375 of the way a tick, level on entry, and meets turned portals by that box | Force #3 110772842, 21270-21276 (GD's own angle logged: 25.19 to 23.34; a size portal a tick later than upright), 151247337, 1812 (0 to -1.856), 151331147, 6111. Before, the simulation turned it like a cube | `GDLM_SWINGLEAN=0` |
| in free flight (portal key 111) the view's centre goes 1 / (4 x easing) of the way to 2 / zoom short of the player every tick; easing 10, or the portal's key 113 where 112 is set. Offset and zoom are put on after | Force #3, GD's camera logged: 1/40 for a wave over 750 ticks, to 0.04; 1/60 at easing 15 for a swing and a UFO, to 0.001 where the offset stands still. ONE level | `GDLM_FREECAM=0` |
| a group locked to the camera's height (901 with key 142) moves by mod Y (144) of the rise of the view's centre, zoom and offset in it | Force #3, 21100-22211, mod 0.5: a chasing spike 284 higher than where the simulation had it, now 1.6 off (from the banded stretch before, where the camera under a zoom is not exact). ONE spike, read at the death | `GDLM_CAMLOCKY=0` |
| ... under a static camera (1914) the view's centre is its target's height; and through a teleport the view of a player on foot goes with him at once, 70 under him | 150599400, 9225-9353 (GD's camera logged: 1055 and 2225, both exact), 152685340, 8500-8680 (as a still view). In flight through a teleport: UNMEASURED | `GDLM_STATICMID=0`, `GDLM_CAMTP=0` |
| ... and a group locked to the camera's x (141) goes by the view's centre, which a zoom, the camera's x offset (1916, key 28) and a static camera move | "lost in a dream" 146197533, 14270-14640 (GD's camera logged: the view stands at x 20895 while the cube runs on 210 further; ours within 1.6) | `GDLM_CAMLOCKX=0` |
| the view's glide to a flying band's middle is one glide of 120 ticks, though a zoom or an offset moves the view's own offset meanwhile | 146197533, 12520-12650, and Force #3 110772842, 20680-21000 (one of each). OPEN: still up to 13 off during the first and 9 during the second, so the glide's shape or its start is not right yet; and 14-25 off on the cube just after 146197533's band, 12664-12696 | `GDLM_BANDMID=0` |
| portals and pads at the exit of a 2902 teleport wait a tick by the same order as the 747's (before it in GD's walk = a tick later), and the old flying band does not pull him back meanwhile | GRIEF 149992717, 33944-34361: a wave comes out among ball, mini and speed portals; 1.35 further on, a spike hit 416 ticks later. With it the play is GD's to its death. ONE sighting; in turned play UNMEASURED | `GDLM_TP2WAIT=0` |
| a ball turned over in the air rolls 0.7083 of its ground roll times the strength a gravity trigger (2066) had set when it turned over; a change after that leaves the roll as it is | about 7,600 ticks in the air of three levels: 0.5 -> 0.354 (CHAOTIC 151677971, 21818), 0.6 -> 0.425 (Force #3 110772842, 15853), 0.82 -> 0.581 (Astro 139882519, 8492). OPEN: player 2's own turn is not in GD's log; read off GD's pictures (run17eds, run17ebs, 45 of them, `ladderplay.js --shots`) it goes as ours on the floor (0.1 degrees over 550 ticks), is 4.0 further on the ceiling, 3.4 in the flight back, 0.0 again once landed; what it starts from at the split is not known, and no one start fits all three deaths (11298, 11298, 11441), so run17ea now ends 6 ticks late where it had ended right by luck. For searches only, `GDLM_ANYTURN=1` counts a turned hazard as deadly to player 2's ball at any turn | `GDLM_ROLLGRAV=0` |
| in a dual the free mode (key 111) of a cube or robot portal counts as well: no band for either player | Astro 139882519, 11835: with the old roof back at 990, player 2 was moved from 1365 to 975 in one tick and every way died at 69.1 %. From how the level is built, NOT YET SEEN in GD | `GDLM_DUALCUBEFREE=0` |
| a scale (2067) about a centre group works tick by tick, about where the centre is in that tick: what the group or the centre moves without the other stays as it was | Astro 139882519, run17ee: a room locked to the player is let go at 15690 as it grows 1.6 times about a centre that rides on; 50 pieces logged at 11700 and 11760, 14.5 to 21 off with one formula about the centre of now, 0.3 and 0.6 with this. One level | `GDLM_SCALESTEP=0` |
| its first step comes one tick after it fires | the same pieces at five moments of two scales (10860-10980, 11700, 11760): 0.0 off, up to 12.7 without the tick | `GDLM_SCALELAG=0` |
| a button let go in the very tick the options trigger (2899) switches the controls back on still counts as down for a ball on the ground | Astro 139882519, 11665: a mini ball turns over at once. One play. A swing in the air does not (Force #3 110772842, 21132); other modes not measured | `GDLM_CTLLATE=0` |
| ...and a cube on the ground jumps | Swaggy 152702190, 9831: upside down, -11.420 on the next tick, and dead where the simulation's way went on. One play | `GDLM_CTLLATECUBE=0` |
| ...and so for player 2, whose controls (key 199) come back before his own step of that tick | Swaggy 152702190, 9942: he jumps into a spike, dead on the simulation's tick with it. One play | `GDLM_CTLLATE2=0` |
| a stop trigger that pauses (580 = 1) holds a lock to the player (901, 58 / 59) as well: the group stays where it is on that tick | Astro 139882519, 10833: a platform's y lock, watched on every tick, exact. ONE sighting; a resume (580 = 2) UNMEASURED | `GDLM_LOCKPAUSE=0` |
| a ball inside a moving floor slope and the block of the same group under it, its middle over the block, is set on the slope's line; the block does not kill it | Astro 139882519, 10838: a platform switched on round it. | `GDLM_RAMPSAVES=0` |
| ... also with its middle under the block's top (seen 5.25 under it, at full falling speed; taken up to 6) | the same place in another play, run17egw (ONE play, made to test it) | `GDLM_RAMPDEEP=0` |
| ... it stops there (speed 0), and the tick after is thrown off the slope with the smallest launch (0.4 of a ball's: 1.791 at speed 0.7), though the slope falls away before it | both plays, 10839-10925, every tick the same | `GDLM_RAMPPOP=0` |
| ... and what is locked to its height does not follow that tick at all (17.13 there): a pad under it stays that much lower for good. Set-ups of about 1 on a slope are followed | ONE play, run17eiw (made to test it), the pad watched on every tick 9840-11698: exact | `GDLM_RAMPLOCK=0` |
| a ship a pad throws off a roof a trigger moves is set under that roof all the same, the pad's speed kept | Force #3 110772842, 19485: 0.2 lower. ONE sighting; still roofs leave it (`GDLM_PADSHIP`) | `GDLM_ROOFPUSH=0` |
| an orb that follows the player's height (1814) is met where it was before the tick's step | Force #3, 20056: GD's log has the orb 4.8 behind him. ONE sighting | `GDLM_ORBLAG=0` |
| a mini wave meets an orb turned off the grid with its own box of 6 x 6, turned as it flies; an upright one: see GDLM_MINIORBBOX | Force #3, 20056: a pink dash orb at 45 degrees, 3.81 off, not taken. ONE sighting, out by only 0.02 to 0.05: press such orbs late. | `GDLM_WAVEMINIORB=0` |
| the flat underside of a rising floor slope kills a rising cube's small box past the slope's high end | Power #5 76421638, 14495: 0.45 in | `GDLM_SLOPEHEAD=0` |
| the "random" part of an area move (keys 219, 221, 223, 232, 238, 240, 253) is a fixed table on a freshly started GD: 2000 numbers from C's rand() with seed 0, each object at its own place in it (drawn in the order GD makes the objects; a portal makes two, a teleport three) | Buzz Wave 152894176: 24,822 readings of moved objects, 139 off by more than 0.15 (0.34 at most, but for objects just switched on); the order also fits Treasure #3's 101 ids. The start of the draw (7) is from ONE level; attempt 2 on draws again and is played without | `GDLM_AREAVAR=0` |
| an area effect about the camera uses the view's centre: 75 / zoom ahead of the player, never under x 299.5 on attempt 1 (the view waits there); on foot its height moves only while the player is more than 70 over or 40 under it (swapped upside down), 1/40 of the way a tick; in a band it is the band's middle; a zoom lifts it by 160 (1/z - 1), an offset (1916) is added | Buzz Wave; BIRTHDAY 152554545 at zoom 0.9: five ridden heights to 0.005 (up to 1.4 off while an offset eases); "lost in a dream" 146197533 is killed on tick 1 of attempt 1 by it, and of no later one | `GDLM_AREAVAR=0` |
| a ship climbing a floor slope that a portal makes mini is thrown off it by its ride, as off a ceiling slope | Buzz Wave, 7303: 5.918 after 12 ticks. ONE spot | `GDLM_SHRINKFLOOR=0` |
| a UFO a slope throws faster than 8 keeps that speed, as the ship does | Death #2 43923301, 5237: 8.342, 8.213. ONE spot | `GDLM_UFOOVERTOP=0` |
| a thin post at a ceiling slope's low point stops a UFO's head if GD lists it before the slope; listed after it, the slope takes him | Death #2, 5300 (before); Cursed #5 8660411, 14955 (after) | `GDLM_POSTORDER=0` |
| a wave safe on D tiles that flies up into a steep slope's tip is held on the tip too, not only one coming down | GRIEF 149992717, 16464 | `GDLM_WAVETIPUP=0` |
| a spider pad that sets a ball down in the air, its gravity the same, turns its roll about for a tick; 74 other pads that land it at once do not | CHAOTIC 151677971, 20597: the ball's angle is 5.3 degrees off without it and a turned gravity portal 110 ticks on is met a tick late | `GDLM_PADAIRSPIN=0` |
| not a rule of GD: the play world (what searches use) kept no count (1611), sequence or reverse trigger that calls a spawned one, so a door it opens stayed shut there | Force #3 110772842, x 23010 | `GDLM_COUNTLIVE=0` |
| a ship (not mini) that falls off a ceiling slope by its own speed is thrown off with the slope's launch too, not only at the end | Power #5 76421638, 12866: -3.729, 0.6 before the end; 28794068, 13039 | `GDLM_DROPNEAR=0` |
| a wave slides on a D-tiled face to the last tick its box is over the block, judged from where it was before the move | GRIEF 149992717, 15671: a mini wave at 3x, 2.3 past the end | `GDLM_WAVEEND=0` |
| a 2902 teleport may be its own target (keys 51 and 57 the same): it sets the height and gives its push | Acid #3 124602136, 9158: 3.15 added (keys 443, 346) | `GDLM_TPSELF=0` |
| a UFO that climbs a slope with the button held and whose step takes it over the top flies on, not held at the top | Power #5, 9085: 0.305 over, on at 1.871 | `GDLM_UFOHELDOFF=0` |
| a ship a rising block throws keeps that speed over its cap of 8 (0.069 less a tick) until it is back inside | Power #5, 9396 and 10820: 19.556 and 19.271 | `GDLM_LIFTSHIP=0` |
| a UFO a rising block throws keeps its speed over its cap too | Strange #3 99230232, 9208: a mini one, 17.821 and then 0.152 less a tick | `GDLM_LIFTUFO=0` |
| a cube a rising block throws keeps that speed into a ship portal: over the cap of 8, 0.103 less a tick | Death #3 43537990, 20205-20215: 20, out of the portal at 9.361. One sighting | `GDLM_LIFTCUBE=0` |
| a robot's hover that a gravity portal stops is only paused: with the button still down, a pad lets it go on at the pad's speed for the ticks that were left (67 in all) | Plasma Pulse Finale 38655495, 13736 (jump), 13776 (portal), 13790-13816 (12.800). One sighting | `GDLM_HOVERREST=0` |
| of two orbs met on one tick the press spends the one GD's walk meets first: its 100-unit cells, then the level's order, not the left one | GRIEF 149992717, 11496: two pink orbs 30 apart, the right one (earlier in the level) is gone, the next press at 11516 finds nothing | `GDLM_ORBWALK=0` |
| a force block (2069) with a range (529): the force runs from key 526 to key 527 along its push, half its longer side each way from the middle; 528 = it pushes away from its middle | ForceBlockGameObject::calculateForceToTarget (2.2081); Force #3, 8682-8721, to .001. 528 UNMEASURED (one open level, 144012996) | `GDLM_FORCERANGE=0` |
| an orb in the cell of the portal that ends a wave is taken on that tick only if the wave's own box reaches it | Force #3, 7323: a wave made a cube 0.6 under a yellow orb takes it a tick later | `GDLM_ORBCELL=0` |
| the box of the 2.2 teleport portal 2902 is the 747's: left edge 0.5 left of the object, 25 wide | our tower labs' probe logs (105, 112): a cube 15.53 left of it not taken, one step (1.3) later taken | measured, no switch |
| a player whose mode a portal has just changed meets a turned portal of the same 100-unit cell with the old mode's upright box first, then with the new mode's turned one | Thinking Space II 119544028 in GD, tick 3804: a mini wave (half 3) made a ball, a 0.5x portal's upright box 5.1 away: taken a tick later; 18025697 at 6111 and level 19 at 19321, the wave deep in the upright box: the same tick | `GDLM_EARLYCELL=0` = the new box for both |
| a mini ball rolling up a slope steps on to the high end of a falling slope in front of it (4 over its feet), is held there and thrown off; not where the two meet in a peak | Thinking Space II 119544028 in GD, two plays, tick 2000: 2.417 a tick after (the sim .09 lower: it does not carry him up with the moving slope on that tick) | `GDLM_MINISTEP=0` = it rolls on under it |
| after a spider pad sends him off, the pads in its own 100-unit cell are met from where he stood, those in a later cell from where he was put | Artificial level 139168426, 10448-10671 (16 same cell, 1 next cell); 139832800 9642 | `GDLM_SPCELL=0` |
| a force block turned off the grid is met by its turned square against the cube's own turned box | Artificial level 139168426, 10707 and 10709 (GD's logged angle 29.4; only 28 to 33 fits both) | `GDLM_FORCEOBB=0` |
| a spider pad sets the cube straight, 180 upside down, 0 upright | about 40 pads in 12 levels, GD's logged angle, 2026-12-29 | `GDLM_SPPADROT=0` |
| a cube going down a falling floor slope whose foot hangs in the air goes on down its line until its middle is level with the foot, is held there a tick, then falls on at the slope's speed; the block under the slope does not hold him, the next slope of the line does | Abyss 49896559, 9953-9977 (exact); 114044570, 8583, follows too. Mini and other modes not seen | `GDLM_DNEXT=0` |
| a ship held up against a climbing ceiling slope goes on along its line past the high end while the button is down | Yatagarasu 28220417, 145-152. ONE sighting; let go 16 past the end, how far it would go is not measured (the sim: to the slope's top) | `GDLM_SHIPEXT=0` |
| a jump pad GD's walk meets before the teleport portal, touched from where he was before the jump, throws him too, on the same tick | The Golden, 10050 (pink pad, 5.600). ONE sighting | `GDLM_TPPADWAS=0` |
| under an H block a head is stopped by the box only up to 10 deep over the underside | Firework 75206202, 1152 (14.5 deep: goes on); 151677971, 4089. In all plays the stops seen are 0 to 6 deep, a few 10 to 13: the exact edge is open | `GDLM_HDEEP=999` |
| a ball flipped off a 1:2 slope rolls in the air as off flat ground | 20 flips in the plays, all 0.708; Sonic Wave, 6935 (a turned pad a tick later). 45 degrees not measured | `GDLM_FLIPROLL=0` |
| NO RULE, luck: when a dash orb ends, the cube's angle depends on the frames GD drew (320.2, 320.1 and 305.7 degrees in three plays of the same inputs), so a portal turned off the grid met before the next landing may work a tick earlier or later | Tidal Wave 86407629, 741 and 796. Play such a route again before looking for a rule | - |
| the slope's share of a jump also uses the speed he rode at when the speed portal came on the tick before (OLDSPEED) | Abyss 6827: -13.122 | `GDLM_OLDSPEED=0` |
| the height is a 32-bit number in GD, counted from 90 under the floor (y + 90), rounded at every step | sky highway 150404577: all 29,659 ticks to the digit, with a crash that hangs on it; about 1 step in 1000 still ends one unit of rounding off (83325036, 13519), not understood | `GDLM_F32Y=0` |
| a foot that comes down exactly on a block's face has landed (upright; upside down not seen) | 13519, 16949 | `GDLM_F32Y=0` |
| a time warp (1935) marked spawn or touch triggered does not act when it is only passed | Strange #3 99230232, 16: its 0.75x belongs to a death | `GDLM_WARPSPAWN=0` |
| a cube riding a ceiling slope is not set under a floor slope's flat underside that begins behind him | Inferno #1 91380905, 2816 | `GDLM_UNDERRIDE=0` |
| a landing right after a slope moved him this tick is asked from where the slope put him (moves under 15; a teleport is not one) | Inferno #1, 5291 | `GDLM_SLOPELAND=0` |
| a toggle gravity portal (2926) turns only the one of two players that touches it | Force #3 110772842, 11659, ONE sighting | `GDLM_TOGGLEONE=0` |
| a multi-activate portal that moves with the player counts as still touched, and does not fire again | Force #3, 11660 | `GDLM_USEDMOVED=0` |
| a player made a ship this tick meets a turned hazard with his own turn at 0 | Bloodlust 42584142, 24995 | `GDLM_FRESHSPIKE=0` |
| a spider pad met on the tick the button goes down acts first, the press turns him back after it | CHAOTIC 151677971, 22188-22190 | `GDLM_PADHERE=0` |
| a second spider pad on the same tick asks for the rows round where he stood, not where the first put him | CHAOTIC, 22188 | `GDLM_TWOPADS=0` |
| a held UFO that climbs over a slope's top leaves with the slope's throw when that is faster than its own speed; one that has just flapped keeps its own | Death #2 43923301, 5359: 5.544; Power #5, 9085: 1.871 against a throw of 0.967 | `GDLM_UFOFASTER=0` |
| a 2:1 slope of thorns (364, 367, 1718, 1724) kills all but a wave 15.25 over his half size from its face | GRIEF 149992717, 18743: a mini UFO dead at 24.11, alive at 24.51; alive: a full-size ship at 39.0 (18053), a mini ship at 24.37 (25449475, 4851). ONE death | `GDLM_SPIKY21=0` |
| an upside-down ball is not held by the block over the second of two ceiling slopes that come down in one line: it goes on up to the first | Cursed #3 69487890, 10886-10902: thrown 6.417 at the end, as GD | `GDLM_UDJOINT=0` |
| an upside-down ball pushed up along a floor slope is thrown off its end by the ticks it was pushed, not always in full | Cursed #3, 10914: 4.107 after 9 ticks | `GDLM_UPTICKS=0` |
| ... and a tap on the slope does not end the ride: the ticks he rolled up it before the tap count too | Digital Descent 37456092 (run18bl), 9049-9071: 8 rolled + 14 pushed, 13.353 off a 2:1 at 4x (ours 8.498 = 14 alone). ONE sighting; the play is exact to its death with it | `GDLM_TAPRIDE=0` |
| a mini ball's tap off a ceiling slope takes the same slope share as a full-size one | Cursed #3, 10919: 0.770 at 4x | `GDLM_UDTAPMINI=0` |
| a cube climbing a floor slope with its middle over the flat top of a ceiling slope beside it does not hit that slope with its head | reasoned, UNMEASURED in GD: Power #5 76421638, 14481, 0.002 under the top it had just stood on | `GDLM_HEADOVER=0` |
| an upside-down ship that a ceiling slope carries down goes through a moved platform under it: not held, not killed; 12.4 deep (not 14.5) it is set under the platform and thrown the tick after | Halloween #1 75243812, 8094-8111, player 2, mini, two plays; still blocks UNMEASURED | `GDLM_SLABTHROUGH=0` |
| a UFO that falls past the top of a rising slope is held on the tip a tick, then thrown (as cube, ball, spider, robot, ship) | Galaxy #4 83315343, 5921: 945.000, then 5.827; 58002670, 8886 (194.042 falling, then 195.000 and 0). Not while a ceiling slope pushes it down (33244195, 8414-8455) | `GDLM_TIPUFO=0` |
| a ball a ceiling slope pushed down is thrown off its end by the time it slid (13 ticks = 13/24), not always the least share 0.4 | Galaxy #4, 6221: -6.411 | `GDLM_BALLOFFT=0` |
| a speed portal met by a ball in the air sets it rolling at that speed's plain rate from the next tick, also one of the speed he has | Galaxy #4, 8295 (a turned gravity portal caught him a tick sooner for it); Force #3 110772842, 5027: the plain rate, not the slope's he last rolled on; 205 of 206 such spots have GD's rate | `GDLM_SPEEDROLL=0` |
| an upside-down UFO thrown over a slope's peak so slowly that a tick later it is still within half a unit of it is set on the peak once more while its middle is before it | 113410989, 8078 (600.000 and 0, 0.4 before the end); that play then follows GD to 13766 (was 8077); not at 2.877 and 7.217 (137210453, 8669, 7896) | `GDLM_UDPEAK=0` |
| in dual, the last mode portal either player met decides on free mode (key 111) for both | Astro 139882519, 13965: player 2, its controls off, has a road of its own above a floor of spikes; UNMEASURED in GD | `GDLM_DUALMODEFREE=0` |
| A teleport of one player leaves the other where he is: in dual GD never brings the two to one x | Haunted #2 110398067, run18zj, 14588: player 2 alone goes 256 on and stays 253.59 apart. ONE sighting of 253 plays with a second player; player 1 alone teleported the same (Spider #3 133405788, run18zq, 3083-3949) | `GDLM_KEEPX2=0` |
| A button already down when the dual portal makes player 2 while player 1 is locked is not player 2's until the next press; player 1's own old hold counts when his controls come back (some 50 in the plays) | Spider #3 133405788, run18zq, 3450: his controls come back, his ship falls on with the button down since 2494. ONE sighting | `GDLM_P2OLDHOLD=0` |
| Advanced follow 3016 with key 200 follows player 2 (138 = player 1) | 18 of 125 levels use it; Spider #3 133405788 hangs the place player 1 is held at on it, and with it player 1 rides 1.4 beside the ship player 2 flies. Seen in GD (run18zq, 3083 on: 1.16 behind him, two ticks of his way later than ours, through all 866 ticks) | `GDLM_AFP2=0` |
| A followed group's parent (key 274) is the object put on the target; the others keep their distance from it | the same level: its parent is 600 from the object another group follows. Seen in GD there: 588.19 under him, the parent's distance to the last digit | `GDLM_AFPARENT=0` |
| A teleport trigger's target stands where advanced follows have put it, and whatever moves the target counts as gameplay | the same level. Seen in GD there | `GDLM_TPAF=0` |
| A mini cube a portal makes big is lifted onto its new size the tick AFTER when what it stands on came before the portal in GD's order: the ground, or blocks all in a lower 100-unit cell (counted from y -90) than the portal's, one of them in its column; else at once | World #1 83313115, 13257 (it meets the next speed portal a tick later too); ground 29394058, 32614529, 358750, 848722; blocks 213862, 28179535, 31462941: 8 of 8. Two more are late with the block in the portal's own cell (59075347, 10349; 27690100, 1519), one at once from moving blocks (152765343, 10780): OPEN. Balls and spiders are the other way round in 6 plays: OPEN | `GDLM_GROWLATE=0` |

The search had to follow: how long a line has ridden a slope decides its launch, so `solveSweep` no longer merges two lines that differ only there
(`GDLM_SLOPEKEY=0` = the old merge). Without it the search never found Hexagon Force's way through the two balls at block 664, which hand-placed presses did.

Open, from the same runs:
- Deadlocked 6829: size, speed and mode portals met on one tick: GD takes the size at once and the 1x speed a tick later, so x stays a little ahead.
- Geometrical Dominator 13902: a UFO takes a UFO portal turned 15 degrees a tick later in GD: most likely the UFO's own tilt, as above.
- Geometrical Dominator 21706: a ship into a robot portal on a floor slope: GD's robot already rises at 4.472 on the portal's tick, ours launches at 5.59 later,
  so it lands 8 ticks after GD's.
- Dash 5190: a swing into a cube portal, then a mini portal, upside down on a ceiling slope: GD's mini cube leaves the slope at once at -6.906, ours a
  tick later at -4.651.
- Dash 8802: a spider beside turned steep slopes (1746) and H blocks slides down them at 2:1 in GD while its speed grows as in a fall; ours falls past.
- Dash 6373 (a ball on a moving block, 0.8 off) and 6642 (x 0.84 off); ToE 2 12270 (a ball portal, vy 0.129 off).
- Hexagon Force 5944, 6928, 12733, 12814 and most of Deadlocked's: GD lands a falling player one tick before the sim, then both agree. A
  plain "falling slope reaches 1-4 units up" rule was tried (2026-12-25) and made Hexagon Force worse (4 partings -> 16-32), the others no better.
- ToE 2 20517-20551: a cube goes down 26 units more than a fall within 35 ticks, 20601: gravity turned earlier than ours.
- Dash: small x offsets (0.18 after 6643) make every spider flip and landing after them a tick apart, which is most of its count.
- Everything else agrees at every tick to under 0.02 units. `tests/gdruns.js` holds the ticks still apart per level, on the routes played 2026-12-25:
  16 has 15 (15 for player 2: a turned gravity portal and a turned dual portal met one tick apart, 8013 and 8058), 18 has 12, 19 has 16, 20 has 37 (2 for
  player 2), 22 has 91, every other level none. All 22 clear in GD on them
  (16 on its third play, 2026-12-25: died 17116 before, the sim on the same tick once three slope landings were copied in).
- Hexagon Force 4327: a ball that lands sliding on a falling slope and is flipped on the very next tick leaves at 3.706 in GD, 3.538 here (then 1.5 units apart until 4388).
- Whether the slope jump's extra grows with a long ride (the ball's does) was not seen: every jump off a slope came on its first ticks.
- The logs have no rotation. Player 2 of a dual is compared too.

## GLUNGUS's minigame rooms: two buttons, listeners, reverse (2026-12-18, `GDLM_ROOMS=1`, off by default)
From the 2.2081 decompile and GD runs on forced-room copies of GLUNGUS ADVENTURES (knowledge/levels/glungus_rooms.md has
each trick with its evidence):
- Player 2's button: an event `{tick, type, p2: true}` in GD.run (lib/runcache.js steps aside for such runs). Touch
  triggers (1595) see the raw buttons whatever the controls lock: 198 = 1 player 1 only, 2 player 2 only.
- A fired touch trigger LISTENS until a stop trigger (1616) on one of its groups ends it, whatever its groups do after
  (GJEffectManager's TouchToggleAction list); a press acts on every listener, oldest first; hold mode acts on release too.
- Touch, collision (56) and count (1611) triggers that activate a group also spawn it (toggleGroupTriggered); 56 absent =
  switch it off. Spawning a group that is off does nothing (spawnGroup). A delayed trigger checks its groups when its time
  comes. Toggles act at once.
- Sequence (3607): key 435 = group.count pairs; each activation spawns the next group (GLUNGUS's rhythm: each hit takes the next note off).
- Reverse (1917): fires when the player's box comes to touch it; x runs the other way (s.dir).
- A P1 teleported out of the dual band leaves it (no floor / roof of its own) and P2 keeps the band and its own controls;
  a wave touching a D block is safe from that tick's blocks.
- A touch-activated rotate gameplay (2900, 11 = 1) turns the frame on touch and sets the travel forward (GLUNGUS's Chapter
  2 landing; the "forward" part is a guess that GD's rhythm-copy run agrees with to the tick).
probeagree --all (722 attempts): the same 217 agree with it off and on, also with the sequence trigger in (2026-12-18).
The rhythm room against GD: no input loses on the same tick (10197), the sim's presses 8-10 ticks into each note win it and
die on Chapter 2's first spike on the same tick (10981) in both (knowledge/levels/glungus_rooms.md "Still open").
