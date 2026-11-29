# LABS.md -- the lab queue: what we test in the real game next

Evgeni (2026-11-29): "lets also have some pending labs in the pipeline always to test something that we dont know or not
sure yet". A lab is a short GDLM level built for the probe mod to play hands-off: stations, one open question each, with
the sim's prediction per station in its `.probe.json`. Since probe mod v0.7.0 a lab plays **from its file, never installed**
(GEODE.md "Playback"): nothing is left in My Levels or the save.

**Rules**
- Keep **at least 2 labs `ready`** in this queue at all times. When one runs, build the next.
- A lab is `ready` when its `.probe.json` events clear (or end where planned) in the sim on current main. Re-check after a
  physics change (the tool's `--check`).
- **Ask Evgeni before each real-game play** unless he said "you can run for a bit" or gave a time window (GEODE.md
  "When a lab run may start"); the go must be his own typed message. Announce each run: level, ~how long (40-75 s measured).
- After a run: `node tools/labvs.js <probe.json>`, write the result here (date, agree / differ) and every DIFF row in
  PHYSICS.md (the mode's section or "Orbs and pads per mode"), then queue the re-run for after the physics fix.

**Run one**
```
node tools/probe.js play file:<lab.gdlvl> --launch --events <lab.probe.json>
node tools/labvs.js <lab.probe.json>
```
(labvs.js reads stations with `{n, label, from, at, sim: {maxY, minY, grav}}`; a lab whose stations have another shape:
`node tools/probe.js result` / `tools/probe_frames.js` until labvs.js reads it.)

## The queue

| lab | files | what it tests (open question) | status | last result |
|---|---|---|---|---|
| GDLM 84 tower lab | `tools/towerlab.js` -> `levels/lab/gdlm_84_tower_lab.gdlvl` + `.probe.json` (stations: each floor's landing; watch: camera centres 9970+k, marker 9991, a shot after each landing) | the tower climb (knowledge/section_types.md "Tower climb"): 2900 reverse turns with channels 40+ land the cube on each floor where the sim does; channel 0 fires again after the last turn (marker 9991 moves); the static camera rises a floor per climb | run 1 2026-11-29: CLEARED; Q1 all 4 landings match the sim to 0.01 unit (game tick = sim step + 1); Q2 marker moved +60 (channel 0 back after the last turn); Q3 DIFF: one 1914 on a centre object raised by move triggers holds the bottom room (GD reads the target once). run 2 (v2, one 1914 per climb on its own centre object): CLEARED, same landings, the camera rises 150 a climb (0.5 s, done before each landing), cube in view on every floor. Done; centre then lowered 40 units for framing. v3 ready (round 2): 22 cols with a zoom trigger 1913 to 0.85 and back after the exit (does the whole width show, and does the zoom come back?), floors with step jumps. **run 3 (v3, 2026-11-29): CLEARED** (2844 ticks). Landings vs the sim (sim tick -> game tick, x): floor 1 769 -> 770, x 788.04 = 788.04; floor 2 1174 -> 1175, x 469.97 vs 471.56 (-1.6); floor 3 1588 -> 1590, x 767.27 vs 767.57; floor 4 1986 -> 1988, x 492.04 vs 492.33 -- y exact on every floor; floors 3-4 land one tick later than the usual +1, floor 2 1.6 units behind (all under the 2-unit bar, open). Marker 9991 +60 (channel 0 back after the last turn). Zoom: 1 -> 0.848 over ticks 140-260 (the trigger's value, exact), held through every climb, back to 1 over ticks 2392-2516 after the exit. Screenshots: the whole 22-col room shows wall to wall while zoomed, cube in view on every floor (`node tools/towervs.js`) | logs + shots: PC local/labs/tower_lab_run3/ (runs 1-2: tower_lab_run1/, tower_lab_run2/) |
| GDLM 85 same side tower lab | `tools/towerlab.js --side same` -> `levels/lab/gdlm_85_same_side_tower_lab.gdlvl` + `.probe.json` (stations: each floor's landing; watch: camera centres, markers 9991 / 9992) | the same-side tower: does 2902 -> 2064 put the cube at the exit's centre with its speed kept, as the sim guesses (Q1 landings); does channel 0 come back (9991); does a move trigger behind the teleport fire again when x jumps back (9992: sim says once, +30) | **run 1 2026-11-29: CLEARED** (2448 ticks). Q1: every landing matches the sim exactly (x 346.30, y 165 / 315 / 465 at the sim's ticks 671 / 1075 / 1479). Teleport 2902 -> 2064: the cube leaves at x 868.2 (869.2 the third time) and appears at x 345.00 = the exit's centre x, y = the exit's y (165 / 315 / 465), speed 1.298 -> 1.298 units/tick (kept), on the ground (no vy). Markers: 9991 +60 (channel 0 back), 9992 +30 ONCE (an x trigger does not fire again when the teleport walks the cube back past its x) -- all as the sim. **DIFF, camera:** the three per-floor static cameras sit at the same x (840) in channel 0, so all three fire on the first pass and the last wins: from floor 1 on the view sits on floor 3 (cam y 461), the cube below the screen on floors 1-2 (shots 732, 1136). Fix for the same-side tower: touch-triggered 1914s in each floor's lane, or one x per floor (not done: tower thread's call). Zoom 0.848 and back as GDLM 84 | logs + shots: PC local/labs/tower85_run1/ |
| GDLM 86 tower rooms lab | `tools/towerlab.js --side rooms` -> `levels/lab/gdlm_86_tower_rooms_lab.gdlvl` + `.probe.json` (stations: each room's landing; watch: camera centres 9970+k, markers 9991 / 9992) | sealed rooms with a teleport up (knowledge/section_types.md "Rooms"): does the touch-triggered static camera (key 11) move the view up a room BEFORE each teleport and hold it there (one room at a time); are the door panels (211 scaled 1.2 x 3, colours 1005 / 1006, z -5) drawn behind the portals; landings as the sim | ready, not run | |
| GDLM depth lab | `tools/depthlab.js --make` -> `levels/gdlm_depth_lab.gdlvl` (its saved route; no probe route yet) | 3D on a table (DEPTH3D.md): do the table and the cube stay put on screen with lock to camera x only (does GD's camera y bob on the pad); does the drawn cube meet each pyramid / box / orb as the real player meets the real one; does hide player keep the icon gone | ready, not run | viewer frames: the cube meets every stand-in |
| GDLM story lab | `tools/storylab.js --make` -> `levels/lab/gdlm_story_lab.gdlvl` (no probe route yet: its saved route) | the story transitions in GD (STORY.md): does the blackout on B1 z 40 cover the background art but not the blocks / player; do the multi-group moves (lock to camera + move) add up; do the drawings meet the player at the portals | ready, not run | sim check: all 4 drawings meet the player (1-4 units) |
| GDLM 82 trigger lab | `tools/triglab.js` -> `levels/lab/gdlm_82_trigger_lab.gdlvl` + `.probe.json` (with a `watch` block) | every trigger / effect against the sim, tick by tick and in pictures (section "Trigger coverage" below): move + 5 easings, lock to player, move to target, rotate, follow, toggle, spawn, pause / resume, scale, alpha, camera zoom / rotate / offset, time warp, random, colour + pulse | ran 2026-11-29 10:29 (from its record, Evgeni's go; complete, 57 frames) | first run: 13 of 15 modelled agreed; fixed the same day (time warp on moves, scale, random as seeded branches, the viewer's move to target / follow / pause): now 16 of 19 agree. Left: a square block is never turned by rotate, a toggled-on group fades in, camera rotate not drawn (PHYSICS.md "GDLM 82 trigger lab") |
| GDLM 79 dual lab | `tools/duallab.js` -> `levels/gdlm_79_dual_lab.gdlvl` + `.probe.json` | our dual physics (lib/dual.js, from the decompile) in every dual style and mode pair: band, mirroring, player 2's deaths | ran 2026-11-29 10:58 (from its record, Evgeni's go) | complete in the game and the sim; `labvs.js`: 0 of 13 stations differ (both players within 5 units; x identical to the step). Re-run after the next dual change |
| GDLM 77 missing physics lab | `tools/lab77.js` -> `specs/77_missing_physics_lab.json`, `levels/gdlm_77_missing_physics_lab.probe.json` | PHYSICS.md mismatch queue: mirror portal, pink pad in cube / ball / ship (6), pink orb (5), ship entry (7), UFO / robot / spider / swing (14), ball and ship on a 45-degree slope (4c), teleport at 0 / 45 / 90 (10), a block that lifts the cube, the green orb throw into the ground upside down (11) | ran 2026-11-29 11:44 (from its record, Evgeni's go) | death at station 19 as feared (flipped cube into the ground at vy -1.68; the sim lives); 17 of 19 agree, 12 swing differs by 5 (PHYSICS.md mismatch queue). Re-run after the fixes |
| GDLM 80 orb lab (re-run) | `tools/orblab.js` -> `levels/lab/gdlm_80_orb_lab.gdlvl` + `.probe.json` | the 8 DIFF rows after the physics fix: swing yellow / pink / red orb, swing red pad, black orb in cube and ship, wave blue pad, swing green orb | waiting for the fix | ran 2026-11-29: complete, 9 of 17 agree, 8 differ (PHYSICS.md "Orbs and pads per mode") |
| orb rows not in GDLM 80 | to build (`tools/orblab.js` + `knowledge/orb_modes.json`) | the rest of the unconfirmed rows: orbs and pads in ball, UFO, robot, spider; dash orbs in wave and swing; spider orb / pad in cube | to build | - |
| GDLM 83 trigger lab 2 | to build (`tools/triglab.js` pattern) | rotate on block ids (1, slab 40, 3D blocks, deco) and their hitboxes at 45 degrees; toggle-on fade; triggers not covered yet: count / instant count / pickup items, collision blocks + trigger, area triggers (3006+), keyframes, follow player Y 1814, shake 1520, camera static / edge / mode, gravity trigger, spawn with remaps, advanced random 2068, rotate with lock (70) | to build | - |
| turned slopes | to build | mismatch 4c: a mini ship against a 22-degree slope turned 90 degrees (Bloodbath), an upside-down dual wave sliding into a floor slope | to build | - |
| teleport variants | to build after the ids are known | 2902 / 2064 and the teleport trigger 3022 (never guess an id: ask Evgeni what they are in the editor first) | to build | - |
| rotated gameplay tap timing | to build | mismatch 8: spider taps 2-3 ticks early after Dash's turn (tools/tas_trace.js) | to build | - |

## Trigger coverage: the game against the sim for every effect (2026-11-29; thread "Match sim to game for triggers and effects")

Evgeni (2026-11-29): close the gaps so any effect or trigger can be used safely, even the random trigger "just for fun".
- **Probe mod v0.8.0 "watch"** (GEODE.md "Watch"): a play.json entry's `watch: {groups, every, ticks, shots, half}` logs
  every object of those groups each k-th tick (`objs` lines: node and m_position x / y, rotation, scale, opacity, visible,
  toggled off; camera position, zoom, angle, offset; time warp) and saves a raw frame at each `shots` tick (frame end,
  `shot` lines, `attempts/shots/*.rgba`, halved to 960 x 540). Playback only: nothing extra runs while Evgeni plays.
  `probe.js play ... --events <lab.probe.json>` passes the lab's `watch` block.
- **`tools/fxvs.js <lab.probe.json> [log] [--shots]`**: per station and object, the game against PHYS (lib/physics.js
  posedObjects: the hitboxes) and VFX (lib/vfx.js: what the viewer draws); DIFF over 2 units / 2 degrees / 5 % opacity or
  scale / on-off apart; NOSIM where no model exists. Streams `local/fxvs/<lab>/results.jsonl` (a line per station + a
  summary line), page `local/fxvs/<lab>/index.html` (with --shots: the game's frame under the sim's render of the same
  tick, an opacity slider; GD art in both, so local only). `--self` = the vfx sim as the game (tests/fxvs.js).
- **What the --self run already shows** (no game needed): the viewer's vfx does not model move to target, follow or
  pause / resume, so it draws those groups where the hitboxes are not (phys 150 / 60 / 35 units apart). Fix: draw dynamic
  groups from physics posedObjects, or teach vfx those three.
- **Next after the first run**: each DIFF row goes into PHYSICS.md "Triggers"; scale (2067) and random (1912) get a
  model from the game's numbers (random as seeded branches: the solver checks every branch, the viewer picks one);
  stations for what is still missing (count / pickup, collision, area triggers, keyframes, rotate with lock, follow
  player Y 1814, shake, camera static / edge, gravity trigger) go into a second lab.
