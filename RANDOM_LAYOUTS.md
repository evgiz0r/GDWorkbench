# RANDOM_LAYOUTS.md -- a different tower every run, the same tower inside a run

Evgeni (2026-12-04): "lets ... work on the many possible random layouts in the tower, without actually building the layouts
yet. just checking how the replacement and placing and respawning and lives all will work. and how the 'remembering'
solutions works with such random thing. but we want the player to have different layouts every time he starts over (not in
the middle of the run)"; "allocating proper sizes for the layouts, limits, whats possible, whats breaks in the solver";
"the random should be decided on start somehow, i think on the fly random will be annoying to reproduce".

Status: design + sim proof (`lib/layoutpick.js`, `node tests/layoutpick.js`); nothing built into the tower yet.
GD lab v1 (GDLM 104, 2026-12-04): the pick is kept through respawns (attempts 2 and 3 played the same rooms), the toggled
doors send to the picked rooms, the counter label shows the tower number. But on the FIRST attempt the roll at x 21 wrote no
pick (its x-fired N += 1 did fire), so that attempt hit the NO DOOR wall and attempt 2 rolled. Lane now starts later (`x0`)
and the number is written by the picks; v2 lab ready (LABS.md).

## The idea in one paragraph

A tower floor is a SLOT with K ROOMS (variants). All rooms of all slots are in the level, each in its own x span. The first
attempt of a run rolls one room per slot with GD's random trigger and STORES it in a persistent item (one per slot), so the
draw is made once and the run is a fixed **layout code** like `2-1-3`. Every later attempt (respawns, lives) reads the code
and opens the same doors. The end of the level (and, if he wants, a game over) puts the items back to 0, so the next run rolls
again. Routes are remembered per ROOM, not per level, and composed by the code.

## How it works in GD terms

| step | GD objects | known? |
|---|---|---|
| store the pick | persistent item 3641 (491 = 1), one per slot | survives a classic restart: CONFIRMED (GDLM 87) |
| roll only on a fresh run | instant count 1811: P_s == 0 -> roll group ON | CONFIRMED (lives lane) |
| the roll | random 1912 chain: link j at 100/(K-j+1) % -> pick j, else the next link (K=3: 33.3 %, then 50 %) | 1912 keys CONFIRMED (GDLM 82); spawned links (62) CONFIRMED (GDLM 104 v3) |
| write it | pickup 1817 P_s += v, spawn-only (62 = 1) | pickup and spawn-only pickup CONFIRMED (GDLM 104 v3) |
| open the room | instant count P_s == v -> door_s_v ON (K teleport stacks 2902 in the door, only the run's is on) and room_s_v ON | toggled 2902 CONFIRMED (GDLM 87) |
| keep the other rooms quiet | every trigger of room v (colour, alpha, camera, song, effects, its markers) carries group room_s_v, OFF unless picked | needed: a forward teleport FIRES the x triggers it jumps over (CONFIRMED, GDLM 87) and x triggers fire whatever the y |
| leave the room | its own always-on door (2902) to the next slot's way in | as the tower today |
| next run rolls | at the end: P_s == v -> reset group -> P_s -= v (as lives.js resets L/C/S) | as lives.js |

Advanced random (2068) would pick K at once, but the sim does not model it; the 1912 chain is modelled and seeded, so we use it.

**Reproducible for us (his note):** GD's random cannot be seeded, but it is drawn only once, and everything after is fixed by
the layout code. The sim takes the code directly (`world.itemStart = {P_s: v}`), or a seed (`w.rseed`, `lives.session`
`rseed(k)` = a new draw per attempt as GD does).

**Tower number (Evgeni 2026-12-04: "add in the beginning the seed, like 'tower number X'"):** every layout has a number 1 ..
K^F (`LP.number(slots, picks)`, back with `LP.picks(slots, n)`; slot 0 the lowest digit: 3 x 3 rooms -> towers 1-9). The lane
writes it into its own persistent item N as it rolls (N += 1, then N += (v-1) x the earlier slots' K product per pick), the end
reset takes it back, and `LP.sign` shows "TOWER NUMBER" + a counter label (1615) on N at the start. It is not a seed in the
random sense: one number = one layout, so a note "tower 7, floor 2" opens exactly that in the sim (`itemStart` from
`LP.picks`). Sim-checked in tests/layoutpick.js; the counter label's look in GD unchecked (the lives hearts use one).

## Respawns and lives

- A respawn is a new attempt: the lane runs, P_s != 0, so no roll, the same doors open. Shown in the sim: attempt 1 rolls 3-3
  and dies, attempt 2 under a NEW seed still plays 3-3 and clears, attempt 3 (after the clear reset) rolls afresh.
- Checkpoints at the doors (the tower's only ones since v17): lives' teleport tp_k lands at the start of the room the run has.
  Two ways: (a) one exit per (checkpoint, room): the lane's teleport gets TWO groups, tp_k and door_k_v, so it is on only when
  C == k AND P_k == v (an object in two groups is off if either is off; the sim does it, GD ASSUMED); K teleports per
  checkpoint instead of 1. (b) the checkpoint in a short shared hall before the door, and the door sends on: no change to
  lives.js but two teleports in a row. Recommended: (a).
- Mid-room checkpoints (off since v17) would need (a) too, per room.
- Game over (L == 0, lives.js `over`): DECIDED (Evgeni 2026-12-04): a game over gives a NEW layout -- lives.js's over group
  spawns the reset groups too, so the next attempt rolls with full lives. Leaving the level and coming back: whether persistent items reset on exit is NOT known
  (lives has the same question); a lab asks it.
- Practice mode: no lane on a practice respawn, so nothing re-rolls.

## "Remembering" routes with randomness

- Today a saved route is keyed by the level's hash (tools/solutions.js); a random level has K^F routes for one hash. A plain
  `GD.solve` of the whole level solves only the branch its seed takes (seed 0: one layout) and says nothing of the others.
- The door contract (Evgeni, PR 348: "its just entrance and exit") makes rooms independent: every room starts from the same
  state (the teleport lands at its exit, speed kept, the room's own portal sets the mode). So: **solve each room once, keep its
  presses counted from its door, compose by the layout code.** Shown in the sim: 3 solves (combos 1-1, 2-2, 3-3) give 6 room
  routes that clear all 9 layouts.
- Checks per room + per door join (K x F, not K^F), plus whole-layout runs: all of them when K^F is small (<= ~30), else every
  room at least once and a random sample.
- Probe runs in GD: GD rolls its own layout, so either (a) a TEST build of the same rooms with the roll replaced by fixed
  pickups (`pick: [2,1,3]`) -- deterministic, nothing to change in the mod, recommended; or (b) the mod reads P_s after the lane
  and plays that code's composed route (mod change).
- The viewer's "you play": roll on a fresh start, keep across restarts (the carried items already do it); the replay needs a
  layout picker (code), a route composed per code.
- The human's memory: the run can't be learned by order, only room by room, so every room must be sight-readable (no prejumps)
  and the K rooms of a slot in one difficulty band (a v2 spread check per slot), or the roll decides how hard the run is.

## Sizes and limits (measured on the tower today)

GDLM 102 / 89 (3 floors): a floor room is 6,800-10,100 objects (300-450 of them triggers), 147-172 groups, ~6,100 units wide,
floors 630 units apart; lane ~800 objects; ending ~600.

| rooms | objects (8k a room) | groups (~165 a room) | build (v20: 15 min cold for 3 floors) |
|---|---|---|---|
| 3 floors x 2 | ~50k | ~1,000 | ~30 min |
| 3 floors x 3 | ~73k | ~1,500 | ~45 min |
| 3 floors x 4 | ~98k: over the 80k we aim for | ~2,000 | ~60 min |
| 5 floors x 3 | ~122k: over the 80k we aim for | ~2,500 | ~75 min |

- Objects: we stay under GD's editor limit of 80,000 first (Evgeni 2026-12-04: "we can try to be in the limits first"). It is
  the editor's limit, not the game's: levels with far more (up to millions) exist, so going past it is possible later if
  load time and lag on his PC allow. At today's deco that is ~9 rooms; more rooms within the limit need lighter rooms (shared
  backgrounds: one sky per floor row drawn once, not per room) -- 5k a room gives 3 x 4 or 5 x 3.
- Groups stop at 9999 (CONFIRMED, LIVES.md v8): fine (machinery ~6 K F + rooms ~165 each). Items: one per slot.
- Colour channels: rooms of a slot play at different times, so they can SHARE channels (only the picked room's colour
  triggers fire).
- Lag: unpicked rooms are far off in x and their triggers are off, so per-frame cost is one room's; the cost is load time and
  memory (load time with 70k objects: not measured). `tools/levelbudget.js` per room.
- Placing: each room its own x span, a screen of empty space between neighbours (GD's view is ~570 units wide unzoomed, more
  zoomed out), all rooms of a floor on the floor's row; the level is K times longer in x. GD's % bar follows x, so it jumps
  (it already does in the tower).
- Time: every room of a slot is the same number of bars (the slot contract), so the next floor's song seek lands on the beat
  whichever room was played; width may differ with speed.

## What breaks in the solver and the tools, and the fix

| what | why | fix |
|---|---|---|
| one route per level hash | K^F layouts | routes per room, composed by code (shown) |
| whole-level checks judge one branch | rseed 0 | per-room checks + layout sample |
| advanced random 2068 | not in the sim | 1912 chain (done) |
| triggers of skipped rooms fire | forward teleport fires them | room groups OFF (shown: unpicked markers stay 0); a check that every room trigger is in its room group (not built) |
| difficulty / judge / report on the level | sees one branch, or all rooms as one long level | per room, then the slot's spread |
| probe playback | GD rolls on its own | fixed-pick test build |
| viewer replay | one route | a layout picker |

## Open

- GD lab READY (`tools/layoutlab.js` -> GDLM 104, LABS.md; needs his go): the counter label showing the tower number, spawn-only pickup, 1912 chain, a teleport with two groups (AND), persistent items after leaving the
  level and coming back, load time of a 70k-object level.
- Built 2026-12-05: K rooms a floor as K whole towers joined (`tools/towervariants.js`, below). Not built: the room-group check, the tower number sign's look (levelsigns plate),
  the viewer's layout picker, per-room solutions in tools/solutions.js.

- v2 lab in GD (2026-12-04): floor 1 picked from the first attempt; floor 2 never did. The lane had toggled the chain's spawn-only links off, and GD ignores a spawn into an off group. Fixed (links stay on); the sim models the rule now. v3 lab ready.

- v3 lab in GD (2026-12-05): everything as the sim says -- both floors roll on attempt 1, the run keeps its rooms through respawns, the tower number shows (7), the end reset clears. Open: two fresh plays both rolled 7. If GD's random draws the same on every fresh load, every first run is the same tower and the variety only comes after a clear or a game over (reset -> a new roll in the same session). One more play tells.

## GDLM 105 Random Tower (built 2026-12-05)

The first playable one: 2 floors x 3 rooms = 9 towers, song Time Shaper (DJ-Zyzyx, CC BY-NC-SA; 743197), 37.8k objects.

- The rooms: 3 towers from the latest generators, one song, the same floor bars, different seeds and layouts
  (`node tools/towerlab.js --side faces --seed 5|6|7 --layouts "<floor1>,<floor2>" --song 743197:150:0.0416:42,50 --no-lives`),
  kept in `levels/random_tower/v1..3.gdlvl` with their `.planned.json`.
- The join: `node tools/towervariants.js --rooms levels/random_tower/v1.gdlvl,v2,v3 --out levels/gdlm_105_random_tower.gdlvl`
  (its header says how: slot-major x order, halls with the checkpoint and the slot's doors, groups renumbered per tower, every
  room trigger in its room group, one fade group for all teleports / exits, the pick lane in lives' lane, a game over re-rolls).
- Each room's entry sits on a tick of its own tower's run (the tower's x and y there), so a room plays its tower's route tick
  for tick. The first try put entries on round x values: 3 of 9 towers died in the sim from a quarter-tick phase in a tight spot.
- Checks it prints: every tower's composed route clears (9 / 9), and a 9-attempt session (rolled tower kept through respawns, the
  rooms entered are the picked ones, the attempt after the game over rolls again). `<out>.routes.json` = every tower's route;
  `<out>.planned.json` = the tower the sim rolls with no seed (the viewer replays that one: tower 9).
- Unchecked in GD: the respawn shake fix (tools/lives.js quietShakes) and the respawn look fix below.

### First play in GD (Evgeni, 2026-12-05) and the respawn fix

"during the respawn (and in the start i think), i see the layout for a bit before the level "appears". and i think the background
deco is lost on floor2 after respawn". Cause found in the sim: lives' respawn teleport (2902 at x 63) is touched ~16 units before
its x, so a respawn left the lane at x 47 -- before the pick lane's door / room switches (x 57.5 / 57.7). The chosen rooms stayed
off, so their colour triggers (jumped over by the teleport) never fired: the hall and floor 2 showed the header's colours and
missed their deco. The same race hit lives' own song seeks (x 60) and the shake spans (x 61) in every lives level.
Fix (general, lib/lives.js): the teleports sit at TP_X 100, and lane triggers that must fire on a respawn sit at x <= LANE_SAFE 80.
Check: `node tools/respawnlook.js <level>` (rules.js "respawn look"; test `node tests/respawnlook.js`): LANE RACE, RAW RESPAWN
(the view after a respawn vs a normal run at the same x), START FADE. GDLM 105 rebuilt: no race, the respawn view = a normal run.
The start did not reproduce in the sim (0% of the view off in the first 1.5 s); if he still sees it there, it is GD-side (camera
parked on the first attempt, tools/startfade.js) and wants a probe run.
The older lives levels (GDLM 44 Hellgate lives, 87 lab, 89 TowerOfSkill, 102 tower regen) all show the LANE RACE: they were built
before the fix and need a rebuild of their lives (`tools/lives.js add`) the next time they are touched.

### Where this thread stopped (2026-12-05)

Done: PR 526 (branch claude/project-thread-119quy, not merged): lib/layoutpick.js, the GD labs GDLM 104 v1-v3 (the random chain
works in GD), tools/towervariants.js, GDLM 105 Random Tower, the "TOWER NUMBER X" sign, game over re-rolls, quiet shakes,
the respawn look fix. Open: two fresh loads in GD both rolled the same tower (is GD's random seeded per load?); a GD run of
GDLM 105 after the fix (respawn look, no shake); more floors / rooms (K^F layouts, the 80k object cap) once he likes this one.

## Lag stress: how many rooms a many-seeds tower takes (2026-12-13)

Evgeni: "generate just large amount of simple layouts, and see if we have some lags when we get high amount of objects ... with
the many seeds and swaps into new towers". `node tools/lagstress.js build --rooms a.gdlvl,b.gdlvl --k 2,6,12` builds a random tower
with K rooms a floor (the rooms repeated round robin through tools/towervariants.js), streams a row per K to
local/lagstress/results.jsonl and measures what one run meets (`measure`). Rooms: GDLM 105's v1 / v2 (2 floors, ~12-15k objects,
~6.2k units long each; v3 no longer clears on today's physics).

| rooms a floor | layouts | objects | file | length (units) | objects in view along a run (peak / mean) | solids + hazards near the player | build |
|---|---|---|---|---|---|---|---|
| 2 | 4 | 27,272 | 212 KB | 26.6k | 1,701 / 856 | 224 | 6 s |
| 6 | 36 | 80,346 | 618 KB | 75.0k | 1,501 / 790 | 228 | 42 s |
| 12 | 144 | 159,957 | 1.26 MB | 147.5k | 1,488 / 797 | 227 | 6 min |
| 24 | 576 | 318k | - | ~295k | - | - | layout 1-1 dies in the sim |

- What a frame costs does not grow with the rooms: the view and the collision sections near the player hold the same ~1.5k / ~230
  objects at 27k and at 160k, and only the picked rooms' triggers run (the others are in OFF room groups). What grows: the file,
  GD's load time and memory (not measured yet: probe mod v0.12.0 logs both, below), the groups (2,860 at 12 rooms; the room
  pool ends at 8000, so ~2 x 33 rooms of this size), and the x span.
- **The wall is x, not objects: 32-bit x.** The sim (as GD) keeps x as a 32-bit float; past 2^18 = 262,144 units its step is
  1/32 of a unit and a route timed near x 0 no longer holds. Room v1 shifted along x with its route (`node tools/lagstress.js shift <room>`,
  2026-12-13): clears at +200k and +250k, dies at +270k on a spike at room x 811 -- right past 2^18. At 24 rooms a floor the second slot starts past
  that line and its first room dies. So a slot-major layout fits ~260k units of rooms: ~40 of these rooms, or ~23 rooms of
  GDLM 111's 36 s floors (5 floors x 4). More rooms need rooms that share x: a slot's rooms stacked in y (one x span, K bands)
  instead of side by side. Open: is GD's own drift past 262k the same (a lab: one room at +300k in GD)? Is there a y limit in GD?
- GD numbers (load ms, fps median / 1% low, frames over 20 / 33 ms, where): probe mod v0.12.0 (`frame` and `load` lines), build it
  on the PC (`tools\geode_build.cmd`), then play rt2 / rt6 / rt12 from file with his go (`probe.js play file:local/lagstress/rt12.gdlvl`)
  and read them with `node tools/lagstress.js gd <attempt.jsonl>`. Never while he plays.
- **GD run 2026-12-13** (probe mod v0.12.0 built from this branch and installed; played from file, muted, one attempt each):

  | rooms a floor | objects GD made | load | fps median / 1% low | frames > 20 / > 33 ms | run |
  |---|---|---|---|---|---|
  | 2 (rt2) | 27,351 | 946 ms | 60 / 51 | 4 / 2 (worst 41 ms, in the first frames) | died at tick 1974 (8.2 s), x 9378 y 377; sim on the route there x 9380 y 160 |
  | 6 (rt6) | 80,579 | 582 ms | 60 / 49 | 4 / 1 (worst 35 ms at x 0; the rest ~20 ms at x ~25.3k) | died at tick 845 (3.5 s), x 25846; sim at x 7915 |
  | 12 (rt12) | - | - | - | - | not run: Steam stopped launching GD (below) |

  So at 80k objects GD loads in about half a second and holds 60 fps; the only long frames are the first ones. The second load
  was faster than the first with 3x the objects, so this is warm against cold cache, not a measure of object count. Both
  deaths come from the roll, not physics: GD rolls its own rooms (rt6 was teleported to x ~25.8k by tick 845) while the
  planned route is layout 1-1. For runs that follow the route: `node tools/lagstress.js fixed local/lagstress/rtK.gdlvl` writes
  rtKf.gdlvl, with every random link at 100 % so GD always picks layout 1-1, plus its route. All three clear in the sim (32.9 s).
  They were written but did not run: after rt6, `steam://rungameid` no longer started GD (a Steam window came up, likely a
  sign-in prompt), and the waiting play.json was moved to play.json.notrun-20261213 in the mod's folder. Next: rt2f / rt6f /
  rt12f once Steam is signed in. These runs play layout 1-1, so they stay near the tower's start. A test that reaches far x
  needs other fixed picks (later rooms).
- **GD run 2026-12-13, fixed picks** (`lagstress.js fixed`, layout 1-1, the route followed to the end):

  | rooms a floor | objects | load | fps median / 1% low | frames > 20 / > 33 ms | run |
  |---|---|---|---|---|---|
  | 2 (rt2f) | 27,351 | 312 ms | 60 / 57 | 1 / 1 (35.5 ms at x 0) | CLEARED (tick 8004; sim 32.9 s) |
  | 6 (rt6f) | 80,579 | 514 ms | 60 / 56 | 2 / 1 (35.6 ms at x 0) | CLEARED (tick 8012) |
  | 12 (rt12f) | 160,421 | 795 ms | 60 / 58 | 2 / 1 (34.8 ms at x 0) | CLEARED (tick 8012; run 07:25 UTC, after the Steam dialog was closed) |

  The route clears in GD as in the sim. Load grows with the objects (0.3 s at 27k, 0.5 s at 80k, 0.8 s at 160k), and frames
  don't: at 160k the 1% low is still 58 fps and the only frame over 33 ms is the first one. So for one run, object count is not
  the limit up to 160k; x past 2^18 is (above). Steam pops a dialog after about two quick launches in a row, so space the
  launches out or run them as one batch. Open: these runs stay in layout 1-1 near the start, and nobody has played far-x rooms
  in GD yet.
- A new room on today's main (click by click default, smooth flying, walls, objopt; `towerlab.js --side faces --seed 11 --song
  743197:150:0.0416:42,50 --no-lives`, 2 floors): 21.5 min in the cloud (4 cores), 13.9k objects after thin.js. So K new rooms
  cost ~K x 22 min, about 4 at a time in parallel on 4 cores if memory allows (not measured).
- Fixed on the way: `Math.max(...objects.map())` overflowed the stack at 160k objects in tools/lives.js and towervariants.js
  (now a reduce). 21 more such spreads in tools/ over whole-level object lists: fix each when a big level reaches it.

## GDLM 120 random tower: the 5-floor tower, many seeds (2026-12-19, in progress)

Evgeni 2026-12-19 (voice): "redo the full tower again ... with the replacement of the levels and the seeds ... no skips, no
unusual paths ... that the replacement makes sense, that it's not laggy". The rooms are 5-floor Mainspring towers built one seed
each: `node tools/towerlab.js --side faces --floors5 --bars 24 --song 763723:158.02:0.0794:8,32,56,80,104 --no-lives --seed N
--out levels/random_tower5/rN.gdlvl` (cloud: ~1.5 h a seed, ONE at a time: two at once ran the container out of memory and
the kernel killed one; its kept floors came back with `--keep 1,2,3,4`). Joined by
`node tools/towervariants.js --rooms levels/random_tower5/r6.gdlvl,levels/random_tower5/r5.gdlvl --lives 1
--credit "Mainspring by Waterflame (CC BY-NC-SA)" --name "GDLM 120 random tower" --out levels/random_tower5/gdlm_120_random_tower.gdlvl`.

- **v1 (2 rooms a floor, seeds 6 + 5):** 32 towers, 143k objects, 194.5 s; all 32 clear in the sim; the session check rolls,
  keeps the roll through respawns and re-rolls after game over; respawnlook clean (4 checkpoints, one per hall); levelbudget:
  no animated group over 1000, trigger work low. In the workbench viewer (session `tower`).
- **32-bit x drift (found here, fixed in towervariants):** a room moved to another x steps its sub-unit positions differently
  (GD's x is a float), and over a 36 s floor that drifts: floor 2 at x 31k was 0.5 unit off the tower's own run after 2 s and
  hit a block 30 s in. The 2-floor GDLM 105 never showed it (short floors). The joiner now re-checks each room where it lands
  and repairs its presses once (seedsolve from the room's own presses, 1-7 repairs a room), reused by every layout. A player is
  not affected (nothing is tight to half a unit); only our planned routes were.
- **The seal pass now closes ball / spider band-edge rides** (tools/towerseal.js step 2b + tools/bandroof.js): seed 6's spider let
  go on its band's bare roof rode 13.6 s past 26 presses; the roof is made solid and spiked one block of room from the route.
- Left in the rooms: short ship let-go slides of 3-5 presses (~1 s each, GENERATOR_ISSUES g135: seed 6 x6, seed 5 x4) and one
  ball edge ride of 3 presses (seed 5, 17 s); no-click gaps of 1.5-3 s at a few joins.
- **v2 (3 rooms a floor, seeds 6 + 5 + 7, 2026-12-19 23:38 UTC):** 243 towers, 215.6k objects, under 2^18 in x; all 243
  clear in the sim (each room repaired once at its x: 1-7 repairs), session rolls / keeps / re-rolls right, respawnlook clean,
  levelbudget: no animated group over 1000 (biggest 337), trigger work low. Seed 7 (72k objects) has 2 short ship slides only.
  The joined check of 243 layouts takes ~30 min in the cloud. In the viewer (session `tower`, v2).
- Open (next round): flat bright yellow columns by some mode portals (seen at 60 s, floor 2 of seed 7) -- not bare blocks
  (dressblock --bare on the room changed nothing there, and added 11k objects for the seal's roof rows: not kept); find what
  draws them. The ship slides (g135). Not played in GD yet (needs his go: probe runs on the PC).

### GD run 1 (2026-12-20, PC probe, fixed-pick copy `gdlm_120_random_towerf`, rooms 1-1-1-1-1)
- Died at 48.2 s (tick 11565, x 48548, ~25%), upside-down cube. Game and sim agreed frame by frame to tick 11513, where the
  flipped cube walked off a ledge; the planned press 2 ticks later jumped in the sim (the upside-down "coyote") and did nothing
  in GD. The coyote is GD's "is falling" bug, and our levels turn "Fix Gravity Bug" on (kA32,1): with it the flipped cube is
  falling at once. Fixed in lib/physics.js (`GDLM_COYOTE_FIX=0` = old); the sim now dies at x 48550, the game's spot.
- Lag: load 1.0 s for 215,883 objects; 2952 frames, median 60 fps, 1% low 58, one 33.8 ms frame at the start, then <= 19 ms.
- probe.js fixes from the run: `play file:` falls back to the level's `.planned.json`; batch scans read only each attempt's
  first line (an old 512 MB attempt file threw ERR_STRING_TOO_LONG).
- **v3 (2026-12-20):** the 3 rooms re-joined on the fixed rule (room 6's own route: 10 repairs; at their new x the joiner
  repaired floor 2/3 rooms 1-15 presses), 215,569 objects, **243 of 243 layouts clear in the sim**, respawnlook clean,
  the fixed-pick copy clears (194.6 s). In the viewer as v4 (session `tower`). Next: GD run 2 of the fixed-pick copy.

### GD run 2 (2026-12-20, PC probe, the v3 fixed-pick copy at 14cd3f4)
- Died at 171.2 s (tick 41088, x 205916, ~88%), ship into a saw at y 2923; the sim cleared the same presses.
- Cause: at tick 35479 a cube ran off a slope's top onto a level block and the sim's jump snap moved it 1 unit more than GD
  (PHYSICS.md "No jump snap after riding a slope"). Small passing gaps before it (robot boost a tick longer, spider teleports
  a tick later, ball up to 19 units) all closed again. Fixed in the sim; with it the sim dies at the game's spot.
- Lag: load 1.33 s, 10,332 frames, median 60 fps, 1% low 58, worst 37 ms at load. Not laggy.
- **v4 (2026-12-20):** rooms 5 and 6 re-planned on the new rule (7 / 5 repairs), re-joined: 215,569 objects, **243 of 243
  layouts clear**, respawnlook clean, the fixed-pick copy clears (194.6 s). Next: GD run 3.

### GD run 3 (2026-12-20, PC probe, v4 fixed-pick copy at 1767d10): CLEARED first try
- 46,820 ticks to x 213033, 365 planned presses over 195 s, the whole 5-floor tower in real GD.
- Lag: load 1.03 s for 215,883 objects, 11,766 frames, median 60 fps, 1% low 58; 2 frames over 20 ms (33.4 ms at load,
  23 ms at x 201750). Not laggy.
- Open: GD rolls its own rooms on a random-pick copy, so other picks are checked in the sim only (all 243 clear); polish
  (flat yellow columns by portals seed 7 floor 2, ship slides g135, no-click gaps).

### v6 polish (2026-12-20, thread "Polish the random tower")
- Yellow columns by the portals (room 7 floor 2): a block a fixer added late (portal flat / drops) was dressed by
  tools/dressblock.js with its neighbour's whole design strip, 4 rows tall, so it hung over air. dressblock now clips every copy to
  its cell (`clip`); new check tools/decoair.js (rules.js "deco over air", test tests/decoair.js) found 75 / 141 / 212 such
  one-block strips in rooms 5 / 6 / 7; `--fix --narrow` cut or dropped them all. Wide designs over air (~200-450 a room, mostly
  outlined slabs the seal pass extended) are left: cutting them breaks the outline (tried, looked worse).
- Slides: `towerlab --slides-only` re-run on each room: band floors made solid (r7 311, r6 46, r5 72 blockers + dressing).
  Left: ship holds / releases inside the smooth corridors (r7 26.3 s, 99.7 s; r6 28.1 s: the tube's hidden saws keep the ship
  in it, so the "skip" is only the tube being easy), ball ceiling ride r5 17.05 s and spider edge ride r6 66.2 s (no blocker spot
  keeps the route).
- Not done: in-floor no-click joins (r6 134.5 / 155.9 / 163.8 s 1.5-2.4 s, r5 162.0 s 2.15 s, r7 156.0 s 1.6 s) need a floor
  reroll (~1.5 h a room cold).
- Rejoined: 217,171 objects, 243 of 243 layouts clear in the sim, fixed copy clears (194.6 s), respawn look worst 0.09;
  workbench version put (session `tower`).
- GD run (home PC, commit 70c063b0, played from file): the fixed copy CLEARED first try, 365 presses over 195 s; load 1.2 s at
  217k objects, 60 fps median, 1% low 58, only 2 frames over 33 ms (both at the start), worst later ~21 ms. Next: in-floor
  gaps (floor rerolls), then other picks in GD.

### v7 gaps (2026-12-21, same thread): 12 floors rerolled with a 1.4 s gap cap
- `towerlab ... --max-gap 1.55` (towergen's brief cap 0.9 x 1.55 = 1.4 s) with `--keep` for the good floors and `--reroll k:seed`:
  room 6 floors 3-5 (seeds 631/641/651, 62 min), room 5 floors 1,2,4,5 (511/521/541/551, 89 min), room 7 floors 1-4 (711-741)
  + its old floor 5 (the new one came out worse: swapped back in the floor record, then `--keep 1,2,3,4,5`, ~20 min).
- Longest in-floor gaps now: r6 1.43 / 1.41 / 1.29 / 1.49 / 1.62, r5 1.42 / 1.49 / 1.33 / 1.61 / 1.83, r7 1.60 / 1.63 / 1.22 /
  1.69 / 1.62 s (were up to 2.4). Not all under 1.4: floors 4-5 hit their 30 min budget (8 tries each) and kept the best try;
  their ball / spider joins at 122.5 and 134.5 s come out ~1.5-1.6 s in every room (the piece's empty start + the join pad):
  a generator issue, not a seed one. Door gaps (1.8-2.7 s) are the floors' respawn grace, left as designed.
- Rooms in one cloud container: ONE at a time (a room peaks ~7.5 GB of 16).
- Rejoined: 216,184 objects, 243 of 243 clear in the sim, fixed copy clears (194.7 s), respawn look worst 0.03, no deco over air
  in any room. Workbench version 20261221T005245__tower. Slides left: r6 ship hold 107.2 s, spider edge 66.2 s (as before).

- GD run of the v7 fixed copy (commit 5a4e21d9, PC, 2026-12-21 ~01:00 UTC): DIED at tick 15243 (~63.5 s, x 53316), room r6
  floor 2 spider stretch. That floor was KEPT bit for bit from v6, whose fixed copy CLEARED in GD; the sim's spider teleports
  there are the same in both (52404 -> roof 1002, 52505 -> 913, ...). GD and the sim split at tick ~14538 (the first flip):
  GD lands lower (~944 sim y). The only layout difference near it: objopt dropped two blocks at x 52258 (one 1:52258:1005,
  one duplicate 52288:1035). Load 1.07 s at 216k objects, 60 fps. Open: the two probe logs compared tick by tick (asked on
  the PC, output to knowledge/labs/gdlm120_v6v7_split.txt), then fix and run again. The 1.5-1.6 s ball / spider joins: g180.

### v8 (2026-12-21, same thread): the sim fixed where GD killed v7
The v6 (clear) and v7 (death) probe logs side by side (tools/probecmp.js, knowledge/labs/gdlm120_v6v7_split.txt) showed two
sim rules wrong in room r6 floor 2's spider part: GD's spider band under zoom 0.7 is grown about its middle (roof 957.9, the sim
had 1015.7), and a spider landing teleports only with the button down (v7's press was released a tick before landing). Both in
lib/physics.js (CLAUDE.md Calibration); with them the sim dies on v7's route at x 53320, 63.52 s, where GD died (53316, 63.51 s).
tools/routecheck.js before / after: the same 14 already-broken routes, nothing new. Rejoined: 243 of 243 clear, fixed copy
194.7 s, respawnlook worst 0. Next: GD run of this fixed copy.

### Handoff (2026-12-20): where GDLM 120 stands, and the polish list for the next thread
- State: v4 on branch `claude/project-thread-d06thv` (draft PR 814, commit 1767d10+). Files in levels/random_tower5/
  (rooms r5/r6/r7 = towerlab seeds 5/6/7, the joined `gdlm_120_random_tower.*`, fixed-pick copy `gdlm_120_random_towerf.*`).
  Workbench viewer version v5 (session `tower`). Fixed-pick copy cleared in GD (run 3); 243/243 picks clear in the sim.
- Rejoin: `node tools/towervariants.js --rooms levels/random_tower5/r6.gdlvl,levels/random_tower5/r5.gdlvl,levels/random_tower5/r7.gdlvl
  --lives 1 --credit "Mainspring by Waterflame (CC BY-NC-SA)" --name "GDLM 120 random tower" --out levels/random_tower5/gdlm_120_random_tower.gdlvl`
  (~35 min), then `node tools/lagstress.js fixed <it>`, `node tools/respawnlook.js <it>`, `wip.js put ... --plan <it>.planned.json`.
  A room whose route breaks on a physics change: `node tools/routefix.js levels/random_tower5/rN.gdlvl` first.
- GD runs: Remote Control on the home PC (folder GDLevelMaker, scratch worktree ../gdwb-rt120, safe to remove with
  `git worktree remove`): `node tools/probe.js play file:levels/random_tower5/gdlm_120_random_towerf.gdlvl --launch --events
  levels/random_tower5/gdlm_120_random_towerf.planned.json`, then `lagstress.js gd`, and on a death `probe_frames.js <log> <level> steps a b`.
  Evgeni gave a standing go for PC runs (one at a time, announce each).
- Polish list (do these next, then GD run again):
  1. Flat yellow columns by the portals in floor 2 of room seed 7 (r7): bare-looking deco strips, dress or remove.
  2. Ship slides (g135): lazy hold / let-go slides left in the ship stretches; tools/slides.js, towerseal `--slides-only`.
  3. Long no-click gaps at joins and floor starts: tools/clickdensity.js / joinparts.js on the joined tower.
  4. Then: Evgeni looks in the viewer; PR 814 out of draft once he is happy.

### GDLM 120 v8 in GD (2026-12-21): died in the last part, a spider teleport onto a slope / block seam

- Fixed-pick copy at bad09c68: past v7's death (tick 15243), then death at tick 39577 (165 s of 195 s), x 203955, on a saw as the
  ship. 216,495 objects, load 1.3 s, fps median 60, 1% low 58, one frame over 20 ms (the first).
- The run leaves the sim for good at tick 39351 (x ~203662): the spider teleports up to a ceiling at the seam of a flipped 45 slope
  (1338) and a flat block. GD keeps it on the ceiling (vy 0); the sim drops it the next tick at vy -5.77 (likely its slope launch, not
  confirmed). Found: Numbers: `knowledge/labs/gdlm120_v8_death.txt`.
- Cause (cloud, same day): not the launch. An upside-down rider on a ceiling slope got the slope's speed (vy = -5.77, the line's
  slope) even with its centre past the slope's low end, where only the slope's corner still touched and a flat block carried
  on. GD keeps it level there. lib/physics.js now gives it vy 0 past the low end (`GDLM_CEILSEAM=0` = old). With it the sim dies
  on GD's death spot (x 203956, 164.9 s) on the v8 route, so the route was repaired (routefix r6) and the tower rejoined (v9).

### Handoff (2026-12-21, end of thread "Polish the random tower"): v9 state and open items
- State: v9 on branch `claude/project-thread-kok1yq` (PR 816), commit d63c9137. 243/243 picks clear in the sim, 216,184 objects,
  fixed-pick copy clears in 194.7 s, respawnlook worst 0. Workbench viewer: `gdlm_120_random_towerf` (session `tower`).
- GD history of the fixed-pick copy: v4 / v6 CLEARED; v7 died 63.5 s (fixed: zoom band about its middle, spider teleport only
  while held); v8 died 165 s (fixed: CEILSEAM, above). v9 run in GD 2026-12-21 23:3x (commit fb64f4d2, knowledge/labs/gdlm120_v9_run.txt +
  gdlm120_v9_death.txt): DIED at 164.9 s, same saw as v8 (x 203955, tick 39577); 60 fps, 1% low 58, load 0.98 s, 216.5k
  objects. The sim still clears this plan. Split 1 s before: the spider press at tick 39341 teleports up onto an upside-down
  45-degree slope (1338 at x 203643.975, y 2745) beside a flat block, centre still ON the slope (CEILSEAM covers only past its
  low end, x 203659). GD sits level ~4 ticks, then leaves at tick 39346 with vy -2.962; the sim leaves at 39343 with vy -5.770
  (about half the speed, 3 ticks later in GD; why the half is not known yet). NEXT: model this landing (an upside-down rider
  teleported onto a ceiling slope: a few level ticks, then about half slopeV) from that log, or move the press clear of the
  slope; routefix r6; rejoin; GD run again. Check that no other thread's GD batch is running on the PC first (the RGB dream
  thread runs there). Don't close a GD you didn't start.
- Open items: g180 ball / spider joins of 1.5-1.6 s, over the 1.4 s cap; some in-floor no-click gaps still over 1.4 s; the
  smooth-corridor ship "slides" (harmless). Other picks have been played in the sim only. tools/labsummary.js crashes on very
  big probe logs.

### v10 (2026-12-21, thread "Get the random tower clearing GD"): the spider on a ceiling slope
- The half speed is `UD_LAUNCH`, the launch an upside-down cube already had: GD rides a slope at the player's foot point
  (centre + h tan(angle/2)), level while on it, one tick at the end, then leaves at -2.962. The sim had the spider on the bare
  centre with the slope's full speed. Now the spider uses the cube's rule (`GDLM_SPSLOPE=0` = old; PHYSICS.md "A spider on a
  ceiling slope"; `node tests/spider_slope.js`).
- With it the v9 plan replays GD's log with 0 differing frames in the logged ranges and dies on the same saw one tick from GD's.
  `tools/routecheck.js` old vs new: no level changes. Room r6 needed one repair (routefix), r5 and r7 none.
- Rejoining is faster: tools/towervariants.js checks the layouts in worker threads (`--jobs N`, default 3), each layout's world
  built once instead of about 7 times: this rejoin took under 9 min in the cloud. 243 of 243 clear, 216,184 objects.
- Open: on the v8 plan the sim is 0.07-0.4 units off GD from tick 39381, where a spider on a ceiling meets the gravity portal
  (GD shows vy +0.065 at tick 39378, the sim ~0). One sample, not modelled.
- **v10 in GD (2026-12-21, commit 7736c3a2, knowledge/labs/gdlm120_v10_run.txt): the fixed-pick copy CLEARED on its one attempt**,
  195.1 s, 60 fps, 1% low 58, load 1.1 s, 216.5k objects. One path (room 1 on every floor); the other 242 are sim only.
  No frame differs from the sim in the spider stretch that killed v8 / v9.
- The four splits of 1+ units in that run are explained and modelled (PHYSICS.md "The launch off a slope"): the sim now follows
  every logged frame. All 243 saved routes still clear on it (`node tools/layoutroutes.js`), so the tower did not change.
- **Rooms 2 and 3 in GD (2026-12-21, knowledge/labs/gdlm120_f22222_run*.txt, gdlm120_f33333_run.txt):** 3-3-3-3-3 CLEARED first try
  (195.1 s). 2-2-2-2-2 died at 139.0 s on a spider teleport the sim got wrong (PHYSICS.md "A spider teleport past a column"); room
  r5's route repaired, tower rejoined (243 of 243 clear, level unchanged), then CLEARED (194.9 s). All three at 60 fps, 1% low 58,
  load 1.0-1.1 s. So every room of every floor has been cleared once in GD; mixed picks (1-3-2-1-2 ...) are sim only.
- Two more sim rules came out of the logs: the robot's hover from a fresh press (67) or a held landing (68), and the ball's held tap.
  What still differs by a frame in the logs is the spider's teleport row, written one row early at the same x.
- Next for the tower: g180 and the other open items in the handoff above.

## The next random tower: concepts (2026-12-27; he picked HOUSE OF CARDS the same evening, balanced: TOWERS.md section C)

Evgeni (2026-12-27, voice): redo the swapping tower; 3 or 5 floors; perhaps other decor per seed; towers of different difficulty, so you know at the
end how hard the one you beat was; themes that join lives, respawns and towers. "The current live system is pretty bad": three
lives on the first floor is out, a life is gained by passing a floor, "but not probably just having one life on the first floor".

- **Lives (reading of his note):** two on floor 1, one more for each floor passed, a death goes back to the start of the same floor, game over = a new tower.
- **Hotel** (recommended): a lift whose doors open on another world each floor; lives = room keys, one more at each reception; the end says how many
  stars the hotel had = the tower's difficulty. 5 floors x 3 rooms.
- **House of cards**: five cards dealt at the start, suit = look, number = how hard; lives = hearts. 5 floors.
- **Knight's tower**: 3 long floors; lives = pieces of armour; the dragon at the top is bigger the harder the tower.
- **Tower score** (`node tests/towerscore.js`, sim only): the pick that opens a room also adds its points (0 / 1 / 2) to a persistent item; instant counts read it
  as easy / middle / hard. Right in 300 of 300 rolls. The sum must be taken back in the end reset and on game over, as the tower number is.
- **What GD allows:** 216k objects run at 60 fps (GDLM 120, above); more is not tried with real decor. A look of its own per room costs nothing extra (only the rolled
  room is seen). The same room in several looks costs the room again for each look. GD rolls another tower at each start (GDLM 125, knowledge/labs/gdlm125_runs2.txt).
- **Build it** from planned floors (lib/beatplan.js, as tools/doll/), not from towerlab rooms (~1.5 h a room). To solve first: lives on floors that
  run back to the left (the respawn teleport must land in the right 2900 channel); not tried anywhere yet.
