# LIVES.md -- lives and checkpoints in a level

Evgeni (2026-11-29): "do we have controls over deaths, for example 5 lives, where we have checkpoints in a level". Thread
"Add lives and checkpoints to levels". Status: built in the sim and as a tool; **the lane logic CONFIRMED in GD** by the lab
GDLM 87, run 1 2026-11-29 (LABS.md; "Checked in GD" below).

## The idea, in GD 2.2 terms

A classic level restarts from the start on every death, and every item, toggle and move starts fresh. Only a
**persistent item** (3641, key 491 = 1) keeps its value over the restart (CONFIRMED in GD, GDLM 87 run 1). So the logic
runs at the **start of every attempt**, in a ~1.9 s start lane put in front of the level:

- items: L lives left (10), C checkpoint reached (11), S started (12), G game overs (13); groups from 9700 (lib/lives.js).
- first attempt of a session (S == 0): L = N, S = 1. Every later attempt (S == 1): L -= 1 -- so a death, and also a restart,
  costs a life. L == 0 = game over: L = N again, C = 0, G += 1, the run starts from the start.
- C == k: a teleport (2902) in the lane, toggled on only for k, sends the cube to checkpoint k's exit (2064), 150 units
  above its floor; it falls onto the floor and plays on. Reaching checkpoint k on foot: C == k-1 -> C += 1 (a set by
  comparison, so it is the same whether or not GD fires the x triggers a teleport jumps over).
- before the end, L, C, S go back to 0, so the next play is fresh.
- a counter label (1615, item L) with "LIVES", moved with the player (move 58 lock to player X).
- conditions are instant counts (1811: 80 item, 77 value, 88 0 = / 1 > / 2 <, 51 group, 56 on) that toggle groups of
  pickups (1817: 80 item, 77 add; 139 override ASSUMED, not used) and teleports on.

Platformer mode (header kA22 = 1) has real checkpoints (2063 respawns the player there); classic does not, as far as we
know -- the lab asks. Platformer levels are not built here yet.

## Files

- `lib/lives.js` -- `build({lives, checkpoints: [{x, floor}], endX})` -> the trigger objects; `session(GD, objects, header,
  {attempts, events})` -> attempt after attempt in the sim, persistent items carried; runs in node and the browser.
- `lib/physics.js` -- items: pickup 1817, instant count 1811 (state `s.it`; `w.itemStart` = the items an attempt starts
  with; the solver's state key includes them). `lib/liveplay.js` (the viewer's "you play"): a restart carries the
  persistent items, `lp.lives()`; the viewer's death notice says "♥ N left" / "game over".
- `tools/lives.js add <level> [--lives 5] [--every 15 | --at x,..] [--name "GDLM .."]` -- lives on any classic level that starts as a cube:
  the level shifted by the lane, checkpoints on calm spots of the saved route (cube on its floor, start speed, normal
  gravity, no press 0.4 s either side, room above for the exit), the route shifted into `<out>.planned.json`.
  `check <level> [--route] [--solve]` -- a session in the sim; `--route` (seconds) plays the level's own route from each

  checkpoint's respawn, put on its clock; `--solve` a full solve from each (slow on long levels). With no saved solve, add /

  spots / check use the build's `<level>.planned.json` if it clears.
  `spots <level>` -- the candidate spots.
- `tools/liveslab.js [--check]` -> `levels/gdlm_87_lives_lab.gdlvl` + `.probe.json` (the lab, below).
- `tools/livesvs.js [attempts dir]` -- a lives lab run per attempt from the probe logs: teleports, death / clear, the watched
  groups on / off (labvs.js does not read per-attempt stations).
- `tools/itemkeys.js [dir]` -- key census of the item / death / checkpoint objects (numbers only).
- Test: `node tests/lives.js`.

## What levels use (tools/itemkeys.js on 50 rated 2.2 levels from local/community, 2026-11-29; 1 platformer)

- on death 1812: 100 objects in 30 levels; 51 group, 56 = 1 always, mostly x-fired (66), touch 24, spawned 10.
- instant count 1811: 444 in 10 levels; 80 item, 77 value (1, -1, 2 ...), 88 = 1 or 2 in 99 (the comparison), 51, 56 = 1.
- pickup 1817: 488 in 21 levels, 455 spawned; 80 item, 77 add (1, -2, 2, 5 ...), 449 = 1 almost always (a multiplier?),
  139 = 1 in 16 (override?).
- persistent item 3641: 39 in 15 levels; 80 item, 491 = 1 in all; 493 / 494 once each.
- item edit 3619 (25 in 7) and item compare 3620 (68 in 8): keys 476-485 (types, operators, values) -- meanings not read
  yet; not used here.
- checkpoint 2063: 120 in 3 levels (114 in one), all touch (11 = 1), 156 = a group, 107, 22.
- counter label 1615: 152 in 19 levels; 80 item; 391 / 389 / 390 / 466 (special counters, alignment?) unread.
- reset 3618: none in these 50.

## The lab: GDLM 87 lives lab (LABS.md)

3 lives, one checkpoint, flat ground, no presses; a spike after the checkpoint kills until the first game over switches it
off (G == 1). The sim's session (`node tools/liveslab.js --check`): attempt 1 from the start, dies; 2 and 3 teleported to
the checkpoint, die; 4 game over -> from the start, clears; the end zeroes L, C, S. Questions for GD: do persistent items
outlive a classic restart; do 1811 / 1817 act as read; does a toggled-off 2902 stay inert and a toggled-on one teleport
from the lane; does a forward teleport fire the skipped x triggers; are 2064 / 2063 inert when run past; does the label
follow and show L. Run: `node tools/probe.js play file:levels/gdlm_87_lives_lab.gdlvl --launch --attempts 5 --events
levels/gdlm_87_lives_lab.probe.json` (run 1 done 2026-11-29, below), then compare each attempt's start x / death x / shots with the
probe.json stations.

## Checked in GD (GDLM 87 run 1, 2026-11-29; logs PC local/labs/lives87_run1/)

Four attempts played hands-off from the file, every one where the sim put it (game tick = sim step + 1):
attempt 1 from x 0, dies at the spike (tick 1847); 2 and 3 teleported at tick 313 to x 1815.0, 150 above the floor
(the 2064 exit's centre), speed kept, die at tick 761; 4 = game over: from x 0, no teleport, the spike switched off, clears.

- CONFIRMED: persistent items (3641, 491 = 1) outlive a classic restart; instant count 1811 (80 item, 77 value, 88 0 "=",
  51 group, 56 on) and pickup 1817 (80 item, 77 add) act as the sim reads them; a toggled-off 2902 is inert and not drawn,
  a toggled-on one teleports from the lane to its 2064; a 2064 run past does nothing; move 58 lock to player X carries the
  label (x follows the player, +141).
- STILL ASSUMED: the end zeroing L, C, S so the next play is fresh (attempt 5: the probe mod stops at the first clear);
  the label showing L (it sits at y 420, above the view at zoom 1: lower it into view for the next run); whether the x
  trigger a forward teleport jumps over fires (the mod logs no item values, and the comparison set makes it not matter
  here); 1817 key 139.

## v2: a respawn looks like it starts at the checkpoint (2026-11-29)

Evgeni after run 1: "i want it to look like it spawns from the checkpoint" and "when i completely die i start over with
the max lives from the start" (the second already held in run 1: attempt 4). Run 1 showed ~1.3 s of the cube running the
600-unit lane, then a drop from 150 above the checkpoint. v2 (lib/lives.js):
- the player is hidden at load (1612 at x -2) and the "Attempt N" text off (2899 532); the chain's triggers sit 6 units
  apart, so the teleport fires at x 63, tick ~37 (~0.15 s); the player is shown again at x 75 (a run from the start) or
  at the checkpoint x + 3 (a respawn);
- the exit 2064 sits ON the checkpoint's floor (EXIT_DY 15, as towergen's rooms, matched in GD): the cube stands there;
- the lane is 150 units (was 600); the LIVES label at y 255, in view;
- the lab tests the end reset too: a second spike past the reset, on until a persistent R == 1, so attempt 4 passes the
  reset and dies, attempt 5 is a fresh session (all lives, from the start) and clears.
Still to see in GD: whether the 0.15 s before the teleport shows (an empty start, then the view jumps); if it does, the
next step is a camera that starts at the checkpoint (static camera trigger at load) or a short fade-in.

## v3: after Evgeni played Hellgate with lives (2026-11-29)

His notes: "the lives are invisible", "they should be on top of the deco on the corner", "not moving", "i see that trick
portal in the start ... we dont want to see the implementation", and a death before the first checkpoint (29.6 s) sent
him to the start ("maybe checkpoint too far"). So:
- the HUD ("LIVES" + the counter) sits in the view's top left on the top layer (24 = 9, z order 60), locked to the camera's
  x and y from the load (move 141 / 142, as the end signature);
- every teleport, exit and helper portal is hidden (135); no checkpoint flag by default (`flags: true` brings it back);
  `tools/machinery.js` finds visible machinery in any level;
- checkpoints in any mode but wave / swing (no mini, no dual): a ground mode on its floor or ceiling with no press near, a
  ship / UFO where the route holds its height 0.4 s with room around; the respawn's mode, speed and gravity come from
  hidden portals at the exit, on only in that checkpoint's respawn; default one about every 8 s (was 15).

### The rule behind it

Evgeni: "we want the implementation to feel part of the level, not some trick of teleports or visible triggers". Hiding the
machinery is the floor. The goal is that a checkpoint reads as part of the level's world: a themed object (a torch or lantern
in Hellgate) that lights up when you pass it, the respawn appearing there with a short calm moment, and the HUD styled like
the level. Started (2026-11-29, Evgeni: "for checkpoints in a level we must have some visual indication"): every checkpoint gets
a marker by default -- an iron torch beside the spot (a lantern over the route in a flying mode), its flame off until the
player passes it (an x toggle just before) or respawns there or later (the lane lights 1..C); colours 990 (warm, blending) /
991 (iron) set at load; `marker: false` = none, `marker: (c, k, ctx) => {stand, light}` = a theme's own.

### Same attempt or a new one?

Evgeni: "this death counts as next attempt? ... i want it to be the same if possible". In a classic level every real death
restarts the level and counts an attempt; persistent items survive, the attempt count still goes up ("Attempt N" is hidden).
A true same attempt needs no real death: hazards that do not kill but fire a fake death (EFFECTS.md) and a teleport back to
the checkpoint (collision blocks / touch triggers on every hazard). Evgeni (2026-11-29): "removing the death trigger and replacing
with our own that has an effect of death or teleport". The plan: every hazard made non-lethal (no touch / passable, keys 121 /
134, ASSUMED), each with a hidden collision block (1816) of ONE shared block id, and ONE collision trigger (1815: player vs
that id) spawning the fake death group (effect, L -= 1, teleport to the checkpoint's exit): one rule for the whole level,
not a trigger per spike (GD has no object references: every object is written out). Open: a lab first, to see whether
GD 2.2 does it cleanly (collision keys, hitbox shapes of spikes and saws vs blocks).

## Tricks with deaths, attempts and respawns (ideas, marked by what we know)

From our census (50 rated 2.2 levels) and what we have used in labs; none of the ideas below are built yet.
- **Spawn at the checkpoint** (v2, above): hide at load, teleport in the first moment, show on arrival.
- **A lives HUD**: a counter 1615 of the persistent item, locked to the player (built; y in view since v2). Hearts instead
  of a number: N heart objects, heart j toggled off by an instant count L < j at the start.
- **Game over moment**: on L == 0, a 1-2 s "GAME OVER" text (or the level's own art) in the lane before the run starts,
  player hidden, then all lives back. Same for "CHECKPOINT" when one is reached (a pickup group also flashes a text).
- **On death 1812** (100 objects in 30 of the 50 levels, so a common tool): a group fired when the player dies, for a
  death effect at the spot, a "-1" pop, a sound, or switching something for the next attempt (with a persistent item).
- **Extra lives / 1-ups**: a touch-triggered pickup L += 1 on a coin-like object in a hard spot.
- **Deaths change the level**: a persistent death count that softens a part after K deaths (our lab's spike-off is this
  idea), or opens a shortcut; or hardens it for a "no-death" bonus path.
- **Fake deaths** (tools/effects.js, EFFECTS.md: hide player + shards + shake) for story beats that look like a death but
  keep the run.
- **Song at the checkpoint** (BUILT 2026-11-29, unchecked in GD): a Song trigger 1934 on the main song's id with a start
  point (a seek, MUSIC.md) per checkpoint, spawned (1268, the 1934 with 62 = 1) from its teleport's group, so a respawn hears the song from that
  checkpoint's moment; spawn-fired because lib/music.js skips spawned Song triggers, so the viewer does not seek a run from
  the start to the last checkpoint (it reads x-fired 1934s and ignores group toggles).
  `tools/lives.js add` also moves the song start (kA13) earlier by the lane's run time, so the lane does not make the music
  late; a song that starts before that gets a seek back to its start at the lane's end instead. Custom songs only.
- **Platformer levels**: native checkpoints 2063 (120 in 3 of the 50 levels) respawn the player there, and Reset 3618 puts
  groups back on a respawn; a different path from the lane, for later.

## v6: after Evgeni played Hellgate lives v5 (2026-11-29)

His notes: "i still dont see the lives, they just flash when i die"; "i still see the animation of the port ... i would prefer
to have time to react, like in the tower levels ... some transition that shows my life is down, not instantly continueing";
"the checkpoint is very very very dim, it has to be much more energetic and explosive in its effect. its big part of this
level concept". What changed in lib/lives.js:
- **The HUD after a respawn.** The lane's HUD was locked to the camera from the load; the respawn's teleport takes the camera
  away and the HUD stayed in the lane (seen only for the lane's ~0.2 s: the "flash"). Now each checkpoint has its own copy
  (group hud_k, off at load), placed where the view will be at its exit (`c.cam` = lib/camera.js want() at the spot, from
  tools/lives.js) and shown + locked to the camera by x triggers at the exit in tp_k. The lane's lock is an x trigger at x 3
  (crossed), not a load-fired one. UNCHECKED in GD: whether the camera eases to the respawn or snaps (an easing camera at
  the lock would offset the copy).
- **A life lost, with time to react.** The respawn comes in slow motion: a time warp (1935 key 120, CONFIRMED in GD) of 0.1
  from the exit for ~2.4 real s (`respawn: {pause, warp}`; false = off), "-1 LIFE" and a 3 / 2 / 1 over it, a glow under the
  cube; then the warp back to 1. All in tp_k, so only a respawn at k meets it. The song seeks pause * (1 - warp) s earlier so
  it is on time when play resumes (ASSUMED: GD's time warp does not slow the music). The sim honours a warp's groups now
  (lib/physics.js warpAt: a warp in a toggled-off group does nothing), so runs past a checkpoint are not slowed; checked:
  a run past it 231 ticks, a respawn 748 (+2.15 s, as planned). `check --route` aligns the clocks after the warp.
- **The checkpoint burst.** Passing a checkpoint: 12 rays and a big glow fly out of the torch's flame (move 110 units, 0.45 s,
  easing 18) and fade (alpha 0 over 0.7 s), "CHECKPOINT" pops over it (group burst_k, toggled on by the pass, off after;
  a respawn crosses none of those x triggers, so no burst there); the torch's flame and glow are bigger (1.1 / 3).
- **Machinery faded, not only 135** (the tower thread, PR 161: key 135 alone did not hide teleports in GD): every 2902, 2064
  and state portal is in one group, faded to 0 at once by an alpha trigger at x 3 (x and touch). Whether a faded 2902 still
  teleports: GDLM 86 v4 answers it.

## v7: the hearts HUD and a real pause (2026-11-29, GDLM 87 runs 2 and 3 in GD)

Evgeni on v6: "i still dont see lives", "make a nice UI for lives, like with hearts on top of the real game in the corner. like
doom", "the countdown started when the gameplay was already on", plus "text over text" and "it jumped from 3 to 0". Run 2 (v6, 5
attempts hands-off with screenshots, local/labs/lives87_run2/) gave the cause of each:
- **No HUD on the first attempt (CONFIRMED):** a camera lock (move 141 / 142) fired at x 3 never engages on the first attempt
  after entering a level -- GD parks the camera ~0.65 s there (EFFECTS.md); the HUD stayed at x -103, off screen. Every later
  attempt locked fine, and the lock RIDES A TELEPORT (the lane HUD was still in the corner after the respawn).
- **Text over text:** v6's per-checkpoint HUD copy AND the lane HUD were both shown after a respawn (3 units apart).
- **3 -> 0:** the end reset zeroes L near the end and the counter showed it.
- **Play going on during the countdown, burst on a respawn:** GD FIRES THE X TRIGGERS A FORWARD TELEPORT JUMPS OVER (CONFIRMED:
  the burst at c.x - 66 and the lane's "show player" at x 75 fired on every respawn at c.x). Not in the sim yet (lib/physics.js
  2902 skips them): open.
v7 (run 3 in GD, local/labs/lives87_run3/: all five attempts where the sim puts them):
- **Hearts:** a dark panel top left, one heart per life (two balls + a turned square, an edge behind), on the top layer, locked
  to the camera. Two copies: A for a first attempt (init, S == 0) locks at x 280 (~0.9 s in, tools/lives.js passes the camera's
  row there), B for every later attempt locks at x 21; each fades in as it locks. Heart j shows while L > j - 1 (1811, 88 = 1).
  SEEN in run 3: 3 hearts on attempt 1 from ~1 s, 2 after the first death.
- **A lost life breaks its heart:** the halves fall apart and fade under the slow motion (seen, subtle).
- **The pause:** the cube is hidden again at the exit (in tp_k) and shown at the end of the slow motion; a glow marks where it
  comes out; "-1 LIFE" + 3 / 2 / 1 over the empty spot (seen: no cube during the countdown).
- **Burst only on foot:** its toggle is an instant count C == k - 1 (a respawn at k has C == k). Seen: no burst on a respawn.
- **No more 3 -> 0:** the HUD fades out before the end reset. No per-checkpoint copies.
- lib/liveplay.js finds the lives item without a counter (the '>' instant counts).

## v8: group ids stop at 9999 (2026-11-30, Hellgate lives in GD)

Evgeni on Hellgate lives v7: "the lives instantly go away", "its like they are part of the level and not a UI", then "now 2.
and both moving from screen", "a bit too high on the first attempt". The lab (1 checkpoint) had worked. Hands-off runs of
Hellgate lives in GD (local/labs/hgl_run2, hgl_run3) found it: with 17 checkpoints lib/lives.js handed out groups up to
10171, and **GD ignores group ids past 9999 (CONFIRMED)** -- every trigger aimed at 10150+ (the hearts' lock, their fade,
their toggles) did nothing, so both copies sat in the level and scrolled away. Fix: build() sizes its groups first and puts
them in the highest free block that ends at 9999 (above the level's own groups, tools/lives.js passes `minGroup`; it throws
when they don't fit); tools/machinery.js flags any group past 9999 (v7 had 482 such references). Also the first-attempt copy
sat 18 units high: lib/camera.js want() said 18 at x 280 on Hellgate's start ramp while GD's camera was still at 0, so
tools/lives.js uses 0 there unless want() is over 90. Run 3 (fresh file, 2 attempts): ONE heart panel, top left, the same
spot on the first and the second attempt, locked to the camera; 4 hearts after a death.

## v9: time to react after a respawn (2026-11-30)

Evgeni on v8: "in some places after checkpoint i dont have much time to click, but its nice countdown". The cube comes out
0.24 s (game time) after the exit (the slow motion's crawl) and the spot rule only kept 0.4 s around the spot, so the first
press could come ~0.15 s after it appeared. `tools/lives.js spots` now wants GRACE (default 0.5 s, `--grace`) after the cube
appears: no press and nothing in the way, and prints each checkpoint's grace. Hellgate lives v9: 11 checkpoints, grace
0.6 / 1.6 / 0.7 / 0.35 / 0.29 / 0.5 / 1.6 / 0.6 / 0.7 / 1.5 / 0.6 s at 8.5 / 31.9 / 37.1 / 46.2 / 66.3 / 81.1 / 98.1 / 120.9 / 136.7 /
157.9 / 167.5 s; the 2x cube stretch (40-80 s) has no spot with 0.5 s, so two with 0.3 s fill it (fewer checkpoints than v8's 17).
"Something blocking the levels on the start on the ball": run hgl_cp1 (a respawn at checkpoint 1, ball, in GD) showed the big
3 / 2 / 1 sitting on the ceiling saws ahead. The countdown now stands behind the player under the hearts ("-1 LIFE" under the
digit, digit 1.5x) and the arrival glow is small; run hgl_cp1c shows it clear of the play.

## v10: the checkpoint marker in the level's own look (2026-11-30)

Evgeni: "1 checkpoint ... something clear in the level in the themeing of the level and the other blocks/spikes (but its deco
so much softer and bit different) ... on places we dont instantly need to hit". The default marker is now a BANNER
(lib/lives.js `banner`; the torch stays as `marker: "torch"`): a thin pole, a cloth banner with a stripe and a cap, in the
level's own colour channels near the spot (tools/lives.js reads the most used block channel within 10 blocks for the pole and
cloth, the hazards' channel for the stripe, cap and light), only plain squares (211) and balls (1764) -- nothing that reads as a
spike, saw or block edge -- in one group faded to 0.5 at x 3 (`markAlpha`), hung 45 units ABOVE the route's top within 5 blocks
of the spot (under its bottom upside down: `markY`), 1.5 blocks behind the spot. Lit (passed / respawned there): a glow in
the accent channel. `tools/lives.js check` now prints "markers: N objects, 0 gameplay-like, 0 on the route -> ok" (the marker
group's objects against the route's player box and their kinds). Hellgate lives with banners: 66 marker objects, 0 / 0;
GDLM 73 sunny streets: 42, 0 / 0. Not seen in GD yet.

## v12: the hearts after a teleport up (2026-11-30)

Evgeni on TowerOfSkill v5.1: "after i died once my life stopped showing ( but worked )", then "the lives dissapeared at some
point". His recording (GD claude-rec 2026-11-30_05-30-59.mkv): copy A shows through floor 1 and is gone from floor 2's door on,
BEFORE any death. So GD's camera lock (901, 141-144) does not carry a HUD through a teleport (2902 -> 2064) to another height,
though the sim's lock follows the camera. (GDLM 87 and Hellgate respawn on the same height: B showed there.)
- `o.hudRelock = [{x, camY}]` (lib/lives.js; `tools/lives.js add --hud-relock`: one per checkpoint, 2 blocks past it, where a
  respawn lands too): one more HUD copy per spot, placed where the camera is there and locked at x; the copies before fade out.
- tools/hudcheck.js TELEPORT: a teleport 200+ up or down with no HUD lock within 20 blocks after its exit (static: the sim cannot
  see it). A first guess (a zoom after B's lock) was ruled out by the same run: copy A kept through floor 1's zoom punches;
  tools/lives.js still puts the start setup at x 15 or less, which costs nothing.
- The copy locks where the camera has SETTLED after the door (eased camera within 6 units of its aim), not at the aim:
  placed by the aim while the camera still climbed, it sat 160 too high in the sim.
- The countdown back (Evgeni: "no slowdown when you die, you almost instantly reset, we wanted some small countdown"): the tower
  uses the slow-motion respawn again, shorter (`tools/lives.js add --respawn-pause 1.5`); rules.js "respawn" flags a lives level
  without one.
- Unconfirmed in GD: v6 of the tower is the test (LABS.md).

## v11: lives gained on the way, the tower (2026-11-30)

Evgeni on TowerOfSkill v4: "we wanted the lives implemented ( lets start with 3 , gain 1 as you go level 1 up, each level
restarts )", "1 checkpoint ... 1 per each floor in the tower", "on places we dont instantly need to hit".
- `lib/lives.js` `gain`: N lives more at each checkpoint reached on foot (in cp_k: C == k - 1 there, so a respawn at k never adds
  one); the hearts are counted again right after, so the new heart appears as the player passes. The HUD has room for
  lives + gain x checkpoints hearts (at most 10). Game over still gives the start's N.
- `tools/lives.js add ... --gain 1 --respawn off`: `--respawn off` drops the slow-motion "-1 LIFE 3 2 1" (the tower's doors have
  their own 3-2-1 on the bar before each floor's gameplay, so the respawn is shown there).
- The tower (tools/towerlab.js --side faces): 3 lives, +1 per floor, a checkpoint at each floor's door (floors 2-5), the song
  seeking to the door's moment on a respawn. Unchecked in GD: the gain pickup on foot, the hearts recount mid-run.

## v10 build notes (2026-11-30)

- The words lives shows ("-1 LIFE", the countdown digit, the burst's "CHECKPOINT") are signs now: a dark plate (channel 996,
  0.8) and a thin frame in the word's colour on T3, the word on T4 (tools/rules.js "text" LOOSE: 17 spots -> 0).
- The logic's groups go in the level's highest FREE run of ids under 10000 (`usedGroups`): Hellgate v10's re-stitched chase
  keeps its groups up to 9757, so "above the level's own" no longer fit.
- Hellgate lives v10 = the re-stitched full Hellgate (the chase's demons back: tools/splice.js had cut every 1764 ball of
  the first part, so the second splice dropped the chase's; actorview: no MISSING) + 11 banner checkpoints. rules.js on it:
  the lives text clean; 6 wave entries in Hellgate's own gameplay fail the transitions check (41.7, 55.0, 73.2, 106.4,
  126.3, 172.6 s: a player who lets go, or holds, dies within 0.5 s) -- the Hellgate thread's to fix, not lives'.

## v12 build notes (2026-11-30)

- Frames: every lives plate and the hearts panel use lib/plateframe.js (bevel, inner line, notched corners; BAREPLATE in
  tools/loosetext.js flags a plate with none). Before / after: PC local/shots/frames_before_after.png.
- Lives' own colours go on 10 channels the level does not use, under 990 (tools/lives.js picks them): tools/chanfix.js moves a
  level's channels past GD's range (1150+, drawn white) into 990-999, where lives' defaults were.
- The stitch's 2-hour hangs were tools/splice.js looping forever for a free colour channel once 600-989 were all taken
  (`c >= 990` never stopped); it now wraps to 1 and throws when none is free. The stitch takes ~2 s.
- tools/depthsplit.js in tools/hellgate_full.js: the chase's creatures in front of the fire props (depthflip 12 -> 0).
- tools/machinery.js: a hide-player (1612) in a group is conditional (lives' respawn hide): no "portal while the player is
  hidden" from it.
- Hellgate lives v12: the PR 231 ending, wave entries and exits armed (tools/wavearm.js, 145 D tiles at 12 wave portals), the
  same 11 checkpoints (all clear in the sim), channels all GD's, depthflip 0, no MISSING creature. Open in Hellgate's own
  layout (rules.js): 5 stretched gravity portals, empty views, GD ground beside structures, saw room 48-68 at four ufo saws,
  "WALK" after the last press. The wave-slide check (tower thread) was not on main yet.

## GDLM 44 Hellgate lives (2026-11-29, for Evgeni to play)

v4 (lives v3 + torches): `node tools/lives.js add levels/gdlm_44_hellgate_full.gdlvl --lives 5 --at 2685,8295,12405,15705,17805,22545,24705,27705,30075,32355,34005,34425,41085,42435,46515,55605,56685 --route <the old solve's events> --out levels/gdlm_44_hellgate_lives.gdlvl --name "GDLM 44 Hellgate lives"`:
17 checkpoints in the gameplay at 8.6 (ball), 26.6, 39.7 (ball), 48.5, 54.0, 66.3, 71.8, 79.5, 85.7, 92.9, 98.1, 99.5 (ball),
120.9, 125.2, 136.7 (ball), 159.3 (ball), 167.8 s (ball upside down); the rest cube; 48.5-85.7 at 2x. Dropped because the
route did not clear from their respawn (`check --route`): 32.0, 94.7, 101.9 / 104.8 (ball upside down) and every spot in the
auto part / ending (no deaths there; one, 201 s robot, died). Evgeni's first copy had 3 checkpoints, the first at 29.6 s: he
died at ~17 s and ~24 s and went back to the start ("checkpoint too far"). No spot fits 12-26 s (ufo / ship, nothing calm).
`machinery.js`: no visible machinery. v5: rebuilt from the full level with the 5 tight ship saws fixed (tools/shiproom.js: 0
under 40 units), `--route` = the old solve's events, which still clear the fixed level (the full level has no new solve and its
planned.json dies at x 418). v6 (lives v6: slow-motion respawn, -1 LIFE / 3 2 1, burst): the same list but 159.3 s -> 164.4 s
(x 54045 -> 55605): from 159.3 the route died after the slow-motion respawn (x 54472). Not played in GD yet.

## Open

- A mod option to keep playing past a clear, or item values in the probe log (the lab works around it in v2).
- Colour / mode / speed triggers before the checkpoint are not replayed after a teleport: checkpoints
  sit only where the route is a cube at the start speed; colours would need a per-checkpoint colour set.
- The arrival rule (tools/arrival.js): mark where the respawn lands and give a short calm moment.
- Platformer levels: 2063 checkpoints + on death (1812) instead of the lane.
- A generator / brief option (`"lives": {count, every}`) in typebuild / make.js: the keys it needs are confirmed (run 1).

### v12: the start lane shows the level's look (2026-11-30)
Evgeni on tower v5: "at first it flickered on the first 0.2 seconds from some layout". The level was shifted right by the lane, so its
instant start setup (colour, alpha, zoom, options triggers at its first 2 blocks) fired only after the lane: GD drew the default
colours, ground and the hidden machinery for ~0.2 s. `lives.js add` now moves those triggers into the lane (x <= 45, before the
lane's teleports at 63) and writes their colours into the header (kS38), so frame 0 already has them.

## v13 (2026-11-30)
- The 2 hanging spikes tools/spikebase.js found in Hellgate's gameplay (blocks ~160 and ~1666) each got a holder block above
  them; the 3 bare blocks at block ~1986 (bareblocks) and the holders were dressed by **`tools/dressblock.js`** (copies the
  nearest dressed neighbour's deco; wide structure strips cut to one block). spikebase 0, bareblocks 0, the v12 route still
  clears, all 11 checkpoints clear from their respawn. Same open flags as v12: 5 stretched gravity portals (machinery.js),
  channels.js "white" on channels only colour triggers define.
- Band roofs (tools/bandroof.js, PR 266): blocks on the band rows the route rides with nothing under it -- the ball's roof row 8
  at blocks 421-429, the UFO floor row 1 at blocks 2085-2142 (plain: the auto's "behind the scenes" stretch) and row 5 at blocks
  2161-2200 (dressed by dressblock.js). 102 blocks, bandroof 0 of 14 rides bare, the route and all 11 checkpoints still clear.
  rules.js then found the wave entry at block 435 (right after the ball-roof blocks) with 6 bare cells: tools/wavearm.js put 6 D
  tiles; a new block next to a wave entry needs wavearm again.

## v9: a death at the start costs no life (2026-11-30)

Evgeni on the tower: "if i die on the first level of the tower, (or in any place, return to the starting pos), i dont lose a
life ... otherwise the user can just restart no point continueing". So `dec` (S == 1) no longer takes the life itself: an
instant count at x 17 inside `dec` turns `decL` on only when C > 0, and `decL` holds the L - 1 pickup (x 21) and the broken
heart. A run from the start keeps every life; only a respawn at a checkpoint costs one. Both sit in the start lane, before the
respawn teleport (x 63+), so a forward teleport cannot fire them again. `tests/lives.js` checks it ("start deaths keep every
life"). The hearts panel now has as many slots as lives a run can hold (N + the checkpoints that give one, 10 at most), and
`--hud-stack` / `--hud-zoom z` put the word and face on their own row and the panel in the corner of a zoomed view.

## v14 (2026-11-30)
- PR 288's lives: a death before the first checkpoint costs no life. Rebuilt from v13's full level, same 11 checkpoints
  (`--grace 0.2 --lives 5`); hudcheck 0, groups under 10000.
- The wave slide check (tools/wavearm.js `slides`, rules.js "wave slide") flagged 2 wave exits (blocks ~920 and ~1350 in the
  full level): a wave held into the roof flew head-on into a roof step that dropped right before the exit. D tiles do not help
  there (the wave's kill box hits the face). Fix: the roof made level into the exit (block 920: filled down to 240, the cube lane's
  top after it; block 1350: the low row taken out), new blocks dressed by dressblock.js, deco on removed cells removed.
  **`tools/waveslidewho.js`** names the killing block. Wave slides 0, bandroof 0, spikebase 0, bareblocks 0, route and all 11
  checkpoints clear.

## v13: the same HUD on every attempt under a zoom (2026-11-30, TowerOfSkill v9 in GD)

Evgeni's two screenshots of v9 ("this is on att 1 on tower / and att2"): attempt 1's panel sat ~37 units left (face off screen,
first heart cut), attempt 2's in place, the cube at the same screen spot in both. Copy A locked at x 280, the zoom-1 end of GD's
first-attempt park; under the tower's 0.7 zoom the camera waits at x 15 until the player is 224.5 / 0.7 = 321 (the model
predicts 41 units off at 280, seen 37). Copy A now locks at x 224.5 / zoom + 55 (376 at 0.7, still 280 at zoom 1):
tools/earlylock.js lockX / startZoom, used by tools/lives.js and lib/lives.js's default. tools/earlylock.js is zoom-aware and
skips groups that only run on later attempts (toggled off at load, switched on only by an instant count that fails at 0:
copy B); tools/hudcheck.js FIRSTCAM flags a HUD lock before the park ends. Not seen in GD yet.

## v14: the HUD over GD's camera floor (2026-11-30, TowerOfSkill v10)
- Copy A locks after GD's first-attempt park (x 224.5 / zoom + 55: 376 at zoom 0.7; tools/earlylock.js `lockX`), so attempt 1 matches the rest; hudcheck FIRSTCAM flags a HUD that locks earlier.
- GD never takes the camera under cam y 0, so the zoom 0.7 centring offset (-68.6) does nothing on floor 1: `--hud-cam-off <comp>` places the ground-floor copies at max(camY, comp). lib/vfx.js clamps the lock the same way (was 12-14% DRIFT in hudcheck, now 0).

## v15: the HUD through doors and respawns (2026-11-30, TowerOfSkill v11)
Evgeni on v10 in GD: "can we make the lives and floor UI not to dissapear between levels ... or to just never disspaear in this
level on a constant place on the screen"; "sometimes the lives get completely away" (floor 1, 7%, no hearts).
- GD drops a camera lock when the player teleports 200+ units (v5.1), so after every door the HUD was gone until the next
  checkpoint's relock: 1.7-3.4 s in v10 (`tools/hudcheck.js` GAP now models it and flags any gap over 0.3 s).
- `--hud-relock` (towerlab passes it): a relock copy just past every landing (the first tick past the door), locked at the
  camera's height there with NO fade (`hudFade` 0), and one copy just past the start lock on EVERY attempt (li -1), so a
  respawn that jumps over its checkpoint's relock or a first attempt where copy B was parked still has a HUD.
- A respawn at a door also gets the door's camera snap (`camSnap`: the same shrinking offset as tools/doorcam.js).
- Not reproduced in the sim: the floor-1 "all gone" case (the sim does not model item-conditional groups, so copy A vs B
  cannot be told apart there); the two cures above cover both causes we could find. Needs his GD run to confirm.

## v16: measure every respawn in GD first (2026-11-30, TowerOfSkill v11 in GD)

Evgeni in GD: "the lives are going crazy" (floor 2: the HUD mid-left), "in the first floor they are not on the top as well",
"the respawn is offmap as well"; the recording (GD claude-rec 2026-11-30_22-56-36.mkv, frames PC local/labs/tower_v11_rec/):
after a death on floor 2 the respawn put the view on an empty room corner at 15-18%, "3 2 1" all on screen at once, no
player, no HUD; on floor 1 the hearts dim. Then: "yes i want solid static ui", "that we control properly", "if we just shift
infinitle on triggers and calculate the universe it sounds rough".

So the camera guesses come out (v15's camSnap pulses and landing relocks: they rest on where WE think GD's camera is after a
teleport, which the sim gets wrong), and the HUD moves to something static by design: GD 2.2's UI trigger (3613: a group
anchored to the screen, as rated levels' HUDs). Its keys from rated levels first (`node tools/teleportkeys.js --ids 3613`,
PC), then a lab across a death, a respawn, a teleport and a zoom, then the lives HUD on it.

The check that proves it, one for every lives level: **`tools/deathroute.js <level>`** plans a GD run that dies once after
every checkpoint and plays on from each respawn (attempt 1 dies before checkpoint 1: no life lost; a game over plays on from
the start to the first checkpoint not yet tested; the last attempt clears) -> `<level>.deaths.json` with one press list per
attempt (probe mod v0.9.0 `runs`) and shots 0.25 s and 1.5 s after each respawn. Tower v11: 12 attempts, respawns at all 9
checkpoints, one game over (sim). Play: `node tools/probe.js play file:<level> --events <level>.deaths.json --launch`.

### v16 results (GD, 2026-11-30)

- **UI trigger, GDLM 99 r1 + r2: CONFIRMED.** A group made UI (3613: 51 group, 71 target, 385 = 2, 386 = 6, 36 = 1, fired by x at
  the start of every attempt) sits at its offset from the target's centre, measured from the centre of an UNZOOMED 569 x 320
  screen, and stays there through a zoom 0.7 (no shrink), camera offsets, a 600-unit teleport and a restart. r2's panels at
  (+-224, +-115) landed at 2.5-18.5% / 4.5-23% from each corner, exactly as that model says. With its target at its own centre
  (r1) every group sat at the screen's middle. `tools/hudcheck.js` checks UI HUDs from the level data by this model.
- **Death run (v11, 12 attempts):** every respawn landed on its checkpoint. GD's camera already starts ABOVE the player after a
  respawn teleport; v15's camSnap pulse pushed it up to +600 more, then it slid down ~1.5 s ("the respawn comes from the skies").
  A door: cam 338 -> 683 with the full +449 pulse, settling at 477, so GD's own lag is ~0.31 of the sim's. The hearts (camera
  locks) were mid-screen, low, or gone after respawns. One sim / game mismatch: the game kills at x 5858 y 641 on floor 2
  (attempts 4 and 7), the sim does not (open).
- **v12 (tower, `--hud-ui`):** hearts and floor label on the UI trigger, solid panel, no camera locks; no respawn camera pulse:
  a black UI cover with "-1 LIFE" over the 2 s respawn pause, fading out as play resumes; door pulses x 0.31; checkpoint banner
  1.5x at full alpha ("the checkpoint is completely invislbe").
- Open (v12): lib/vfx.js's camera (camY, what the viewer and tools/sceneview.js use) does not follow a teleport like GD (lib/camera.js TP_FOLLOW 0.69); tools/doorcam.js check flags HIGH on the tower's doors until it does.

## v17 (TowerOfSkill v13, 2026-12-01)

Evgeni on v12: "the sign of floor and levels bit too big" -> `--hud-scale 0.7` (lib/lives.js `o.hudScale`: hearts, spacing,
panel and face at 0.7, the words at 0.47, just over textcover's SMALL line). "the player is too high after the first level" ->
the floors' cube / robot stretches lose the zoom's centring offset (knowledge/camera_gd.md "Ground modes keep GD's own framing").

## v18: a checkpoint you can see (TowerOfSkill v16, 2026-11-30)

Evgeni on v15 in GD: "there is nothing where the checkpoint is in the middle. there should be some VERY visible. that highlights
up or something". `tools/markvis.js` on v15: both mid-floor banners COVERED 48% / 52% -- hung 45 above the route's top they sat
inside the room's roof, on B1, under the T1 blocks; the door banner was fine. Fixes: the banner is 2x and on T2 (over blocks and
their dressing); tools/lives.js steps it up (down upside down) out of any block / slope / hazard within 150; the burst flares from
the banner's cloth (rays 190 out over 0.6 s, a scale-9 glow fading over 1.2 s, "CHECKPOINT" beside it). Check: rules.js
"checkpoint visible". Not yet seen in GD.

TowerOfSkill v17 (2026-12-01): Evgeni dropped the mid-floor checkpoints ("lets remove the checkpoints in the middle", "make it
single sections"): a floor is one run between its door checkpoints, several modes still ("i want more gameplay obviously than
just 1 game mode per floor"); towerlab `--mid` brings them back.
TowerOfSkill v18 (2026-12-01): the ending is ~4 s after the last floor (Evgeni: "the ending is too long, just finish 3-4 seconds
after last floor"): 42 columns, the trophy in by 0.8 s, its words and the signature side by side. The band roofs are dressed as
whole rows (dressblock.dressRun); bareblocks GRID flags rows dressed block by block, and only pieces drawn IN FRONT count.

## No shake on a respawn (2026-12-04)
Evgeni on the tower: "can we make the respawn in the tower without the level shaking". A forward respawn teleport fires every
x trigger it jumps over (GDLM 87), so the floor downbeat shakes (tools/towerdeco.js, 1520) all played at once on a respawn.
`tools/lives.js add` now puts each x-fired shake in a group per checkpoint span, and tp_k toggles spans 1..k off at lane x 61,
before its teleport at x 63+ (toggles reset each attempt, so a run from the start shakes as built; `--keep-shakes` = old way).
`tools/lives.js noshake <level>` does it on a finished lives level (TowerOfSkill: 2 shakes, 2 spans). Not yet seen in GD; the sim
does not model the teleport firing skipped triggers, so the check is in GD.

## The respawn teleport left the lane too early (2026-12-05, GDLM 105)

Evgeni on GDLM 105: after a respawn the raw layout showed for a while and floor 2's background deco was gone. In the sim a
respawn touches the lane's 2902 (then at x 63) ~16 units early, at x 47, so every lane trigger at x 47-63 never fired on a
respawn: GDLM 105's room pick (58), lives' own song seeks (60), the hearts' second count (51) and the quiet-shake spans (61).
Fix: the teleports at TP_X 100 + 2 (k - 1), the seeks just before them (TP_X - 19 + 2 i); lane triggers that must fire on a
respawn at x <= LANE_SAFE 80 (both exported by lib/lives.js). Check: tools/respawnlook.js (LANE RACE; RAW RESPAWN = the view
after a respawn against a normal run at the same x, colour and opacity per drawn object), rules.js "respawn look",
tests/respawnlook.js. GD's real touch point for 2902 is not measured: the new layout works whether it is at x 47 or at 63.
Levels built before it (44 lives, 87, 89, 102) still have the race until their lives are added again.
