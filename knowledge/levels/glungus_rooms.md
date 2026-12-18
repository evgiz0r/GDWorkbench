# GLUNGUS ADVENTURES (138615726): the minigame rooms, trick by trick (2026-12-18)

Why: our solver stops at 39.8 s (x 13 665, the hub) because the level leaves its run there for four minigame rooms
(knowledge/levels/glungus_minigames.md has the census; DIFFICULTY.md "GLUNGUS" the solve history). Evgeni wants the level's
machinery understood, not only a route. Sources: the level's triggers (`node tools/roommap.js 138615726 <box> [--chain G]
[--who G]`), the showcase video (local/video/community/glungus_yFQW_yfZ7oI.mp4: level time = video time), GD 2.2081's
decompile (local/src/GD-2.2081-Decompiled) and our probe runs in GD on copies with one room forced
(`node tools/fixroll.js`, `local/tmp/`, never committed; runs in `local/demons/glungus_rooms/`). Numbers only, no level data.

Room names by what the video shows: **fishing** (185), **duel** (163), **hockey** (205), **rhythm** (280).
Ticks are GD's 240 Hz steps of the attempt; "arrival" is the tick the player lands in the room (9553 from the hub).

## Status per trick

| # | trick | how it works | checked in GD | in our sim |
|---|---|---|---|---|
| 1 | hub random | 2068 at 13665,3795 picks group 257 / 258 / 259 (10 each) -> one of three 3022 teleports to rooms 185 / 163 / 205 | yes (forced copies go where forced) | 2068 yes |
| 2 | twin rooms | a teleport target group with TWO members (185: 14835,6465 + 14836.5,8085; 205: 16995,6404 + 16215,7875; 163: 15900,6391 + 14783,10353): GD lands on either, at random in our runs (identical presses, different room: 4 of 12 runs of 185 / 205 copies went to the twin) | yes | no (first member) |
| 3 | rooms played once, random order, rhythm last | each room's exit set (fishing x 15525, duel 16605, hockey 17835) has a 1912 50% between the two other rooms plus single teleports in groups the "done" chains toggle; entering a room spawns its done chain (fishing 155, duel 194, hockey 211): the other rooms' teleports into it are switched off, pickup item 2 +1; a count trigger (1611 at 13395,4995, item 2 == 3) switches group 333, which opens the teleport to 280 | partly (exits seen: hockey -> fishing, duel twin -> hockey) | spawn / toggle / pickup / count yes; order needs #4 |
| 4 | ordered spawn as a timeline | spawn 1268 with 441 = 1: GD fires the group's triggers in x order, the first at once and each other (x - x_first) / 311.58 s later (decompile `spawnObjectsInOrder`; a fixed 1x speed, not the player's). Every room's game, its exit set and its "you lost" spike run on one such timeline | yes: fishing's lose spike at +600 ticks, duel's at +406 | `GDLM_ROOMS=1` (lib/physics.js) |
| 5 | holding the player still | 4 reverse triggers 1917 (touch, multi) round the arrival spot + a 0.5x speed portal: each tick the player touches one and turns, so x alternates by ~1 unit (P1 x 16995.00 / 16996.05 in hockey) | yes | `GDLM_ROOMS=1`: a reverse fires when the player's box comes to touch it (rising edge), x runs the other way; the player stays put as in GD (fishing 14835.9 vs GD 14837.0) |
| 6 | room camera and input lock | arrival touch triggers: static camera 1914 on the room, options 2899 (165 / 199 = disable P1 / P2 controls: fishing, hockey, rhythm lock them, the duel unlocks them) | yes | camera n/a; controls no |
| 7 | the "you lost" spike | a hidden spike (id 8; 1707 in the twins) right on the arrival spot, kept off by a toggle earlier in the run (fishing: group 156, off at x 13035) and switched on by the room's timeline when you lose -- the player is standing on it, so losing = dying | yes, all deaths in the rooms are this spike | toggle yes |
| 8 | P1 and P2 buttons in a 1-player level | touch triggers 1595 with key 198 = 1 react only to player 1's button, 198 = 2 only to player 2's (decompile `GJEffectManager::playerButton`). The level is 1-player (kA10 = 0), but GD still sends the second input (right half of a phone screen / the second key) as "player 2" to touch triggers: fishing, hockey and rhythm use two buttons | yes: a P2 press (mod v0.9 `p2` event) reaches 198 = 2 triggers (fishing's miss fired) | `GDLM_ROOMS=1`: an event `{tick, type, p2: true}` is player 2's button (GD.run; the run cache steps aside for such runs); touch triggers see the raw buttons, controls lock or not |
| 9 | touch / collision / count triggers that spawn | `toggleGroupTriggered`: when a touch, collision (1815), count or custom-orb trigger ACTIVATES a group it also spawns it; deactivating only disables. A plain toggle trigger 1049 only toggles | decompile | `GDLM_ROOMS=1` (touch, collision 56, count 1611) |
| 10 | collision triggers between moving blocks | 1815 between two collision blocks (1816, "dynamic" 94 = 1) moved by move / rotate / keyframe triggers: the room's logic is geometry (a marker entering a zone, a bullet reaching a block behind you, a puck reaching the goal line). On enter (or exit with 93 = 1) the target group is activated (56 = 1, and spawned) or disabled | yes, indirectly (outcomes); the fishing marker block moves within 1 unit of GD's for 300 ticks | yes: 1816 blocks follow their move / rotate triggers (poseOf); collision 56 = activate (on + spawn) / off under `GDLM_ROOMS=1` |
| 11 | dual P2 as a separate controller | hockey: the arrival teleports P1 into a corridor with a dual + wave + mini portal, P2 is made there, and P1 is teleported back (3022 key 13 = 1) -- P2 stays in the corridor as a mini wave you steer, P1 stands still in the room | yes (P2 y 7053..7257, hold = down) | `GDLM_ROOMS=1`: P1 teleported out of the dual band leaves it (floor 0, no roof) and P2 keeps it; P2's controls are its own; a D block arms the wave before that tick's block test. Hockey's arrival matches GD tick for tick (P1 16995.9 / 6409 vs 16995.0 / 6409, P2 at 7257 vs 7257) |
| 12 | advanced random patterns | 2068 picks the cat's move / shot pattern (hockey 237 / 238 / 239 / 251 / 253 / 9999; duel draw delay 0.1-0.5 s) and a 1912 55% makes the duel's bullet hop | yes (no-input hockey: lost 3, won 1) | 2068 / 1912 yes, but the outcome is chance |
| 13 | touch triggers keep listening | a touch trigger that fires becomes a TouchToggleAction in GJEffectManager and acts on every later press, whatever happens to its groups; only a stop trigger (1616) on one of its groups ends it (controlActionsForControlID). On a press the actions act oldest first. Fishing depends on it: the zone's "catch" listener (117) is registered on each zone entry, the "miss" listener (130) on the first zone exit and never stopped, so a catch press fires the miss chain (bar slides away, 140 on) AND then the catch (140 off) -- the catch wins because it came later, and the miss chain's one-shot triggers are then used up, so the timeline's own "spawn 130" at the end does nothing | yes: the GD win shows the miss animation running after the catch and no death | `GDLM_ROOMS=1` (s.tlis, oldest first; stop removes) |
| 14 | a trigger checks its groups when it fires | a spawned trigger with a delay (an ordered timeline) is skipped if one of its groups is OFF when its time comes, not when it was scheduled (`spawnObject` tests m_isGroupDisabled at fire time): fishing's lose toggle (156) sits in group 140, which the catch switches off | yes (fishing lose on tick 10153 in GD, 10152 in the sim) | `GDLM_ROOMS=1` |
| 15 | spawning a disabled group does nothing | `spawnGroup` returns at once when the target group itself is off | decompile | `GDLM_ROOMS=1` |
| 16 | sequence trigger | 3607: key 435 = group.count pairs; each activation spawns the next group (a count n takes n activations). Rhythm: each hit takes the next note off the board | decompile names only | `GDLM_ROOMS=1` (guess: no reset / loop keys read) |
| 17 | touch rotate-gameplay on the Chapter 2 landing | a 2900 (11 = 1 touch, 166 = 2, 167 = 4) on the teleport target after the rhythm room; the rooms' reverse walls leave the player going either way, this sets it going right again | GD run 2026-12-18: the rhythm copy (sim off by a reverse) and GD both reach Chapter 2's first spike on tick 10981 | `GDLM_ROOMS=1`: a touch 2900 turns the frame and sets the travel forward (guess on the "sets forward" part: no decompiled body) |

## The rooms

### Fishing (185, arrival 14835,6465)
- Video 40.0-42.2 s: "GO!", a bar with a marker that must sit in a green zone, the cat's health bar.
- Pieces: collision block 1 (marker, group 116, y 6422), block 2 (green zone, y 6600, ~10 tall), block 3 (the zone's frame,
  y 6587). P1's button (touch, hold mode, in group 119) spawns 115: the marker moves up, then drifts down (moves of 116 by
  +15, -3, -9). Block 1 entering block 2 enables group 127 (P2's button -> 117) and disables 131; leaving it does the
  reverse (131: P2's button -> 130). Block 1 in block 3 swaps 119 / 120 (P1's reel on / off).
- How it ends: the room's ordered timeline 137 (spawned by a touch trigger the done chain switches on): marker wobble,
  then at +1.54 s spawn 130 (the reel-in animation; it switches group 140 back on), at +2.02 s (x 15435) a toggle in group
  140 switches the lose spike 156 on; exits at x 15525. Group 117 (P2 pressed with the marker in the zone) switches 140
  off and lights the health-bar piece 129: then the spike toggle, being in a disabled group, does not fire.
- GD runs (batch 1): no input, P1 taps every 120 ticks, one P1 press at +480: lost, spike at arrival + 600 ticks.
- GD runs (batch 2, the marker and zone watched, `objs` lines): P1 held = the marker does not move (hold mode spawns 115
  once per press); P1 tapped every 30 ticks = the marker climbs ~20 units a 48 ticks (log y 6514 -> 6640 in 1.3 s) and
  crosses the zone (log y ~6557-6597; the zone sits at a different height in different runs) around arrival + 250 ticks;
  a P2 press with the marker outside the zone = the miss (130: the rod drops, marker falls). Every run lost (+600).
  So the game is: tap P1 to raise the marker, press P2 once while it is in the green zone.
- **Won in GD (batch 3, `runs_r3_fish.events.json` run 1):** P1 tapped every 30 ticks from arrival + 8, P2 pressed at tick
  9805 (arrival + 252) with the marker (log y 6553) inside the zone (6558): no spike, out at arrival + 672 to the duel.
  P2 at 9795 (marker 6550, just under) and 9815..9850 (past it, the zone stays near 6558) lost: the window is ~10 ticks.
  The same run then caught the duel's bullet with its P1 taps, landed in hockey's 2-player twin and lived through it, and
  died 644 ticks into the rhythm room: three rooms passed in one GD attempt.

### Duel (163, arrival 15904,6390)
- Video 45.0-47.75 s: a desert quick-draw.
- Controls stay ON (options 165 = -1). Timeline 165 from x 15795: at +0.67 s a 2068 picks a draw delay of 0.1-0.5 s, then
  group 172: the bullet (collision block 4, group 166) flies -360 units at the player over 1.7 s; a 1912 55% makes it hop
  up 90 and back. Collision P1 vs block 4 -> 168 (you caught it: the bullet goes back +300 = win); block 5 (fixed, behind the
  player at 15831) vs block 4 -> 191 (the bullet got past you = lose).
- GD runs (batch 2, the bullet watched) turned the reading round: you WIN by touching the bullet (168: it is knocked back
  +300 at the cat), and lose when it passes behind you to block 5 (191 -> the spike). A straight shot (log y 6478) hits a
  standing cube; the hopping one (log y 6547-6560 over x 16060..15910) flies over it, so you must jump into it: a jump 0.2 s
  after the shot starts met it (won), held / fast-tapped runs met it by luck (2 of 2), a tap 0.25 s late or early lost.
  The shot starts 0.1-0.5 s apart from run to run (the 2068 delay), so it is a reaction game: watch the bullet, jump if
  it hops.
- GD runs (batch 1): no input -> dead at arrival + 406 ticks (1.69 s); a press at +480 came too late.
- Twin (14783,10353, group 1500, a 2-player variant): held or fast-tapped runs passed it and went on to hockey; a single press
  at +240 died.

### Hockey (205, arrival 16995,6404)
- Video 42.75-45.0 s: a goal on the left, the cube in it, the cat shooting a puck.
- Arrival: options lock both players, static camera, ordered spawn 213: teleport into a corridor at 16995,7245 with dual 286 +
  wave 660 + mini 101 (P2 is made there), teleport P1 back to the room (3022 key 13); P2 is a mini wave between block rows
  7035 and 7275 that you steer (hold = down, from y 7257 to 7053). Collision P2 vs blocks 6..11 (y 6974..7124, one per
  height band) spawn 226-231: they turn the stick (block 12, group 234). A 2068 picks the cat's pattern (moves of group
  157, 1357 objects). Block 12 vs 13 (the cat) -> 235 (hit, cat flashes); block 12 vs 15 (goal line, y 6375) -> 247:
  cat -600, then 0.3 s later 249 = the lose spike on the arrival spot.
- GD runs (batch 1): hold, taps every 24, one press at +480: lost (spike at arrival + 674 ticks); no input: lost twice,
  won once (then on to fishing). The win depends on the cat's random pattern.
- GD runs (batch 2, lower room forced): none, held, 120-tick hold, 30/30 holds, P2 held: lost; a 60-tick P1 hold won (on
  to fishing's twin). With batch 1's no-input win, a win depends on the cat's random pattern meeting P2's height.

### Rhythm (280, arrival 18150,6472)
- Video 48.0-52.25 s: "1", two columns of notes, the cat says "HAXXOR!!".
- Controls locked; P1's button (touch 198 = 1) -> 285, P2's button (198 = 2) -> 286: the two columns. Notes are collision
  blocks 17..60 falling onto hit zones 32 / 33: entering a zone spawns 309 / 327 (a touch trigger that scores the press),
  leaving it stops them (1056); timeline 282 ends with the teleport to the run (19500,5985 -> 338 at 19635,3795,
  "Chapter 2"). It CAN be lost: batch 3's run died 644 ticks in, on a moving spike (id 8, met at 18170,6484) -- P1 taps
  every 30 ticks are not the notes.
- How a note is scored (static study, 2026-12-18): the notes are collision blocks 16..(odd: player 1's column, even: player
  2's) moved down the board. Block 31 (P1) / 32 (P2) entering the zone block 30 / 29 activates 306 / 309, which registers a
  touch listener (198 = 1 -> 307, 198 = 2 -> 308); a note leaving (exit, 93 = 1) stops it (1057 / 1056 stop 306 / 309).
  A hit (307 / 308) stops its own listener (one press per note), flashes, and steps a SEQUENCE trigger (3607, key 435 =
  group.count list) whose next group switches the next note off (312 -> toggle 290, ...). A note that reaches block 33
  under the zone activates 327: the spiked board (group 287, spike id 8 at 18251,6919) swings onto the player.
- Mash guard: a press of either button (touch 329, no 198) adds item 1 and takes it back after 1 s; item 1 == 11
  (count 1611) also activates 327. So: one press per note, in its zone, no mashing.

## In our sim (`GDLM_ROOMS=1`, 2026-12-18)
Evgeni chose to model the rooms (2026-12-18: "Model the rooms in the sim"). Everything above marked `GDLM_ROOMS=1` is in
lib/physics.js / lib/dual.js behind that one switch (off by default). Checks:
- probeagree --all on 722 real attempts from the start: 217 agree with the switch off and the same 217 with it on (0 lost,
  0 gained; local/probeagree/rooms_base.jsonl / rooms_on.jsonl). The two runs took 21 and 24 min (more logs than the 8 min
  measured on 12-17).
- Fishing (GD's runs on the forced copy): the marker block follows GD's within 1 unit for 300 ticks; no input loses on
  tick 10152 (GD 10153); GD's winning presses with the P2 press moved to where the sim's fish is (the fish depth is a
  random roll) win, and the room is left at 10221 (GD 10225).
- Hockey: the arrival matches GD tick for tick (P1 held by the reverse triggers, P2 a mini wave in its corridor).
- Duel: 5 of 6 GD runs end the same way (won / lost); the 6th differs by the random hop of the bullet.
- `tools/roomsolve.js` plays the rooms on the whole level: from the saved route, the sim's rolls send the player hub ->
  hockey (won with no input) -> fishing; fishing is won by tapping the marker up every 30 ticks and pressing P2 the tick the
  catch listener (117) appears; the duel by holding; the rhythm room by pressing each column's button the tick its hit
  listener appears (1 family tried). With the sim's rolls the order is hub -> hockey -> fishing -> duel -> rhythm, and the
  player comes out at Chapter 2 (x 20008, tick 12969, ~54 s) -- past the 39.8 s the solver was stuck at. Route:
  local/demons/glungus_rooms/roomsolve_s0b.json (seed 0); 14 min of roomsolve in all.

## Random rolls and routes
The hub, the twins, the fish depth, the duel's draw and the cat's patterns are rolls (2068 / 1912). The sim rolls them
from the level's seed (`randPick`), GD from its own. So a sim route is the answer to ONE set of rolls: roomsolve.js
`--seed N` gives another set. What carries over to GD is the play per room (tap the marker, press on the catch), not the
ticks; difficulty should price the room's reaction, not a memorised press.

## Still open
- #2 twin targets: the sim always lands on a target group's first member; the upper twins (2-player variants) are not played.
- The rhythm room in GD (2026-12-18, 2 + 2 runs): a copy with the hub sent straight to the rhythm room
  (`fixroll.js ... 13665,3795=257 13665,3765:51=280` + the 12 note-pattern rolls fixed to the ones the sim's winning run
  used). No presses: GD and the sim both lose on tick 10197. The sim's winning presses on the very tick each note enters:
  GD loses the same way -- it reached the room 2 ticks after the sim, so each press came a tick before its note. The same
  presses 8 and 10 ticks later (a note stays in its zone ~22 ticks): GD wins the room and dies on Chapter 2's first spike on
  tick 10981, the same tick and spot as the sim. So the sim's rhythm room holds in GD; a press is safe mid-window, not on
  its first tick (roomsolve's lag 0 family is the edge).
- probeagree replays only player 1's presses of a probe log; the logs' P2 presses (btn p1 false) are not read yet.
