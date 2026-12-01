# Fighting the deco (STORYFIGHT.md)

Evgeni (2026-11-29), the 5th catalogue level: "interaction with the deco". A family of cubes gives the player a sword.
Skeletons rise from the ground and run at them; a jump into one cuts it down. Then the family gives a ship with a laser,
and big wraiths drift in. A corridor turns the player back into a cube, the family says it is over, the city, the end.
Monsters never kill directly: a monster that gets past reaches the family, and THEN the player dies.
Follow-up: "need a good animation when we hit the monsters so its clear they are hit. maybe will balance later for them to
have more lives than getting one shot" -> every hit flashes, shakes, slashes and chips; hit points are a setting per monster.

- Level: `specs/95_the_family.json` (GDLM 95, song Sheol by Xtrullor, CC BY-SA), scene `tools/scenes/storyfight.js`.
- Kit: `tools/storyfight.js` (base, family, hops, say, sword, skeleton, laser, wraith).
- Safe transitions: `node tools/storysafe.js <spec>` (below).
- Test: `node tests/storyfight.js` (no press -> death through the family; a jump / a shot -> a clear; the solver finds them; hp 2).

## GD's interaction triggers (keys from 48 rated 2.2 levels on the PC)

Read with `node tools/itemkeys.js --ids 3604,1815,1816,1595,1616` over local/community; the event numbers from GD's
`GJGameEvent` enum in the Geode bindings (bindings/include/Geode/Enums.hpp).

| object | keys | what |
|---|---|---|
| event trigger 3604 | 430 events, dot-separated; 51 group | once fired (x, usually at x -15 = on load) it SPAWNS group 51 each time one of its events happens. 69 JumpPush (the button goes down, any mode), 70 JumpRelease, 12 NormalJump, 16 / 17 ship boost start / end, 71-74 left / right push / release, 64 checkpoint respawn |
| collision trigger 1815 | 80 block A id, 95 block B id, 51 group, 56 activate, 93 on exit, 138 = 1 player 1 is A (200 player 2?) | spawns group 51 (the group holds spawn-triggered triggers, 62) when A meets B (glungus group 168, level 148904112 group 959) |
| collision block 1816 | 80 block id, 94 dynamic, scale 128 / 129 | no hitbox of its own for the player |
| touch trigger 1595 | 51, 82 toggle mode, 81 hold mode, 198 P1/P2 | not used here |
| stop 1616 | 51 group of triggers, 580 mode | ends the skeleton's run on its last hit |

In the sim (lib/physics.js, "listeners"): a fired 3604 / 1815 goes into `s.lis`; each tick an event trigger spawns on a
press (69) or a release (70), a collision trigger when its overlap starts (or ends, 93). The spawns are logged in `s.slog`
and lib/vfx.js plays their visual triggers in the viewer from the route's end state. The solvers' memo keys carry the
switched-off groups and the queued spawns (LISKEY), so a missed monster's later death is not merged away.

## The design, as built

- **The player looks stopped** while GD runs on at 1x: everything in view is locked to the player x (the sky and our own
  ground are bands even in x, GD's own ground is hidden by options 2899 key 161), and no world prop is in view: the scene
  keeps props out of [stop start - 280, stop end + 400].
- **The family**: three cubes with eyes behind the player (x -55, -95, -135), locked to the player x; hops are move loops.
  v2: on a back lane (z B2, behind the play blocks on B1) and locked to the player's height at 0.8 in the cube part (0.85 in
  the ship), so they go up and down the stairs with the player and never walk through a wall in front.
- **The kill (v2)**: a hidden column of spikes (opacity 0, y 0-300) rides 55 (skeleton) / 60 (wraith) behind each monster,
  in its body group: on from its wake, off on its last hit. A monster nobody cut down passes the player, reaches the family,
  and its column kills the player there, at any height. v1's way -- the monster's body block meeting a tall family block
  (collision trigger) switches on a spike locked on the player -- never killed an idle player in Evgeni's GD run
  (2026-11-30): block-on-block collision, a toggled-on hazard locked to the player or both do not behave in GD as in the
  sim. A plain moving hazard is GD's oldest mechanic, so v2 relies on it alone. Only the laser beam is a dynamic block now.
- **Skeleton**: buried upright (only the skull out), a mound of dirt; wakes `dWake` ahead (skull shakes), rises in `rise` s,
  runs at `speed` with its legs swinging; placed so it meets the player at `tHit`. Its hit box is the upper body (y 48-112
  for the 110-tall one), so only a jumping player reaches it. Measured on the test: a 0.45 s press window.
- **Hit stages (hp)**: block j on; hit j switches it off, flashes the monster white (colour to white, 0.07 s later back over
  0.25 s), shakes (1.5, the last 2.5), draws a slash over it, throws a chip; not the last: knocked back 260 ahead (it comes
  again), block j+1 on 0.35 s later; the last: the run is stopped, skull / torso / legs fly and turn, it fades, its body
  block is switched off.
- **Sword**: drawn at the first family cube, moved into the hand; a press (event 69) swings it 100 degrees about the hand
  and back. The hit is the player's own jump, the swing only shows it.
- **Laser**: a press spawns the beam on (330 long, a collision block id `laser` in it) and 0.12 s later off. A beam meeting
  a wraith's stage block hits it. After the ship part the beam is drawn at opacity 0.
- **Wraith**: a hooded soft shape (additive colour, 0.75 opacity) at height `y`, bobbing, drifting at `speed`; 180 ahead
  at `tMid`. The last hit: it swells (scale 1.35) and fades.

## v2 from Evgeni's GD run (2026-11-30)

His notes: too dark; skeletons don't kill an idle player; the start and the waits too long ("start shorter, in pause");
more skeletons; real blocks, spikes, stairs between fights with the family following naturally; hazards in the ship part;
the ending too long ("they should stop after they arrived to the town"). What changed and which check catches it now:
- 62 s (was 113): a 3.8 s opening stop, 9 skeletons 2.8 s apart on the song's 8-beat entries (6.2-28.6 s, the 7th hp 2),
  a 2.7 s stop on the ship hand-over, the ship on the drop at 32.7 s with 6 wraiths 2.8 s apart, the corridor, a short
  walk, the last stop in the town (59-62.4 s: the city locked to the player, everyone still). `storysafe.js` "wait" rows:
  a stop over 4.5 s or play over 3.5 s with no press fails (v2: 2.2 s at most).
- An obstacle in each gap between fights (spec `terrain: true`, kinds spike / double / step / stairs / ledge / gap,
  cycling; the ground stays flat where a skeleton runs); `storyplan.js` jumps whatever kills the run on the way (`fix`:
  each press tick in the 0.75 s before the death, the one that gets furthest).
- The ship part (`shipHazards: true`): spikes along the floor and hanging from the roof, a saw before each wraith at the
  height away from it; wraiths at y 80-205 (a 240 hover overshot into the roof spikes).
- Brighter: a dusk sky (52,58,110 -> 104,100,162), lit blocks, white spikes, dark silhouettes for the props.
  `tools/brightness.js <level>` renders frames and flags DARK / FLAT (v1: 8 of 8 frames).
- Dialogue plate one layer behind its words (`tools/textcover.js`: GD draws text under a block on its own layer).
- `tools/sightread.js` no longer takes a moved object's build spot as the cue (v2's columns gave 10 false PREJUMPs).

## v3 from Evgeni's second run (2026-11-30): FamilyGuard GDWB

His notes: "family works too, its kinda cool"; more deco in the background, "maybe some spooky stuff"; in the flying "mark
where the ghost is coming from, so we can aim properly"; the ending "takes a bit too long and we are still moving";
"the family is on air when we jump on a platform. they should follow just jump on platforms (and not jump when we jump)".
- The record is named by the spec's new `"title"` (make.js: the GD name, here the upload name FamilyGuard GDWB), the file
  and the saved route keep `"name"`.
- The family walks the block tops: each cube's height is `tools/grounded.js` runner over the terrain the scene places
  (spikes count as narrow tops, so they hop over them), turned into move triggers on the cube's own group. No lock to
  the player's y any more; in the ship part the family's ships fly a slow line through the heights the player shoots
  from (a little under each wraith). Caught now: `node tools/grounded.js check` (12+ objects, was 30: the family is 18;
  held items -- the sword, the beam -- are exempt), rules.js "grounded".
- Wraith marks (`markWraiths: true`, kit `wraith({mark: lead})`): a glowing double chevron at the right edge of the view
  at the wraith's height, pulsing from 1.4 s before it comes in until it is in. Caught now: `tools/entrymark.js` (a
  threat in the air entering from off screen with no small sign appearing near that edge and height 0.8 s+ ahead;
  ground threats ask for a timing, not an aim, and are skipped). v2: 6 of 6 wraiths unmarked; v3: 6 of 6 marked 1.3 s.
- Spooky world (`spooky: true`): a moon riding with the view, graves with crosses, broken fences, lanterns with a glow,
  tall dead trees in the far back, mist on the ground, bats flapping across between the fights (none in view in a stop).
- The ending (`finale: {beat}`): the town stop starts 0.35 s after the corridor (57.05 s, was 59), the level ends at
  60.6 (was 62.4), one line "Home at last!", the windows light street by street on the next beats, home lights its door
  and fireworks go up on the bar, the family jumps for joy on the bars. Nothing scrolls after the last press. Caught now:
  `tools/endscene.js` WALK (the world still scrolls 1 s+ after the last press; v2: 1.3 s after its two stray jumps in the town, 2.3 s after the corridor).

## v4 (2026-11-30): frames and steady layers

- Evgeni: "family guard is nice / lets make the text surrounded in frame there as well (as always)". Every line's plate gets
  the one frame style (lib/plateframe.js: bevel, inner line, notched corners), plate + frame on T3, the words on T4 (kit
  `say`). tools/loosetext.js BAREPLATE now picks the smallest piece behind the words as the plate (it took a sky band).
- Evgeni: "the moon is also a bit glitchy with the deco there, sometimes its hidden sometimes it hides". The moon rode with
  the view on B4 over the dead trees on B4: one layer, so GD flipped them. Now the sky bands are on B5, the moon alone on B4,
  the trees on B3, and the family (it walked past the B2 lanterns) on B1. New check `tools/depthflip.js` (rules.js "depth
  flip").

## v5 (2026-11-30): two bosses

Evgeni: "i think in both sections it would be nice to add a boss / for the 1st, bigger skeleton with 3 hits / in the flying in the
very end we have 2 at once from both sides (both marked), and after it a bit, one that you need 5 hits and its the boss".
- Sword part: the last skeleton is a boss (`{tHit: 27.6, hp: 3, h: 170, boss: true}`): horns, glowing red eyes, knocked back
  ahead after each of the first two hits, then it falls apart with a white burst (`api.burst`). A framed line "A big one! Hit
  it 3 times!" above the play (y 205).
- Laser part: the last two wraiths are a pair, low (y 80) and high (y 205), woken at the same moment (the high one's `dWake`
  is 0.6 s of closing speed longer), so both marks show at the right edge together; the player shoots the low one, then climbs.
  Then the boss wraith (`{tMid: 50.8, y: 150, hp: 5, size: 150, kb: 90, boss: true}`): red, horns, a glow, the same burst (no
  1.35 swell: it covered the view). It can only be hit once 250 ahead (well in view), and the small knockback keeps it in view
  for all 5 hits (the first build shot it at the screen's edge and knocked it off screen: the fight was unseen). Framed line "The big one! 5 hits!" at the top (y 268).
- storyplan.js holds the hover at a wraith's height 0.5 s longer per extra hp, so the plan keeps shooting the boss.
- Checked: `node tests/storyfight.js` (a boss skeleton needs 3 jumps, a boss wraith dies to the laser), make clears (138
  presses), storysafe ok, entrymark (both pair marks).

## v6 (2026-11-30): HP bars, a darker crypt

Evgeni: "lets make the final boss in family 3 hits not 5 / lets make the skeleton part a bit more dark / lets remove the hit
announcement, can we add like "hp bar" on top of them?", then "some kind of block texture which is spooky and not the base"
and "spike design".
- **HP bars** (`hits()` in tools/storyfight.js): anything with hp > 1 carries a framed bar of hp segments over its head
  (T2, light frame, dark back, red segments with a lit strip), in the monster's group so it rides and rises with it, shown
  from when it can be hit, one segment switched off by each hit (rightmost first), faded with the body. `m.bar: false` = none.
  The two "big one" signs are gone. Test: `node tests/storyfight.js` section 4.
- Boss wraith: hp 3, kb 120.
- **Darker sword part**: spec `story.dark` = {sky, ground, groundLine}, the world's colours up to the sword's end, fading
  (1.6 s) to the level's own in the stop before the ship (`api.base({turn})`).
- **Crypt stone**: spec `story.design` = a tools/blockdesigns.js palette (`crypt`: grey-violet stone, ghost-green light), the
  terrain blocks drawn as the "crypt stone" design (mortar seams, lit top, a glowing crack on every other block), the
  spikes dressed with spikedesign.js `story.spikeDesign` ("layers") in the same palette, all on B1 between the block (zo 10)
  and the family (zo 49+). Built: the block design sits on T1 over its block (as the structure deco pass does; a design on B1
  under a B2 block drew black in the viewer, which draws play blocks after all back deco), the spikes' parts on B1.
- **Ship part, a night flight** (Evgeni: "the deco in the family in the ship is still bit soso"; spec `story.shipSky`): the
  roof in crypt stone, its spikes dressed, saws `sawforge`, puffy clouds of round puffs in two depths (far B3 darker, near B2
  with a faint lit rim), 46 twinkling stars riding with the view (two sets fading against each other), a far ruined skyline
  of broken towers low behind the floor spikes.
- The scene's colour channels start at 600: from 860 they had run into the signature's 973-989 and the ship's clouds came
  out in the sign's colours. tools/effects.js `context` now prints `!!!` when a context reaches 973.
- End scene: the view locks hold 25 s past the end (tools/endscene.js DRIFT: GD keeps moving behind its level complete).
- Checked: storyplan (143 planned, make 138 presses, 36 min), storysafe ok, tests/storyfight.js all ok (bars), entrymark,
  depthflip, endscene, loosetext, brightness (sword part mean 69-72, ok) ok.

## Open (unchecked in GD: a lab before the release, LABS.md)

- Does a collision trigger fire when a block is TOGGLED ON already overlapping (the hp stages rely on the player having
  left by then; the beam is toggled on onto a wraith)?
- Does a toggled-on hazard locked on the player kill at once? Does a collision trigger see two dynamic blocks? (v1's kill
  failed on one of these; v2 avoids both. The laser beam still meets wraith blocks: dynamic beam vs static stage blocks.)
- Is GD's background texture covered by our sky bands everywhere, and does the ground strip hide the buried skeletons?
- Lock to the player with a move on top (the family walking in) adds in GD as in the sim?
- Options 2899 key 165 (disable player 1 controls, glungus uses it 20 times) is not used: a press in a stop only jumps.

## Safe transitions (Evgeni 2026-11-30, for every level)

"in transitions where no gameplay is done i shouldnt be able to die or skip anything." The stops (the family talking, the
ship hand-over) and the corridor back to the cube are played held all the way and tapped every 0.3 s by
`node tools/storysafe.js <spec>`; all 8 cases clear on GDLM 95. What made them safe: the ship portal stands two high (a jump
in the stop cannot pass over it), the ship part's roof is solid only flat at row 10 (the walls closing in are background, so
a held ship slides the roof), and the cube portal covers the corridor's whole height. Play resumes at least 0.5 s after a
stop (first skeleton 11 s after, first wraith 6.8 s after the ship portal).

**v2 dialogue (2026-11-30, the coordinator after PR 214's checks):** v2's seven lines were up 1.2-1.5 s each, under
loosetext's 1.5 s + 0.55 s a word. Now six lines, each held long enough: the line follows the player (locked over the
family), so one can run on into the play ("Keep them away from us!" 3.85-8.4 s, "...but there is more." into the ship,
"It's over. Thank you!" over the corridor) instead of lengthening a stop. "The skeletons are waking!" was dropped: the
skeletons rising show it. endscene.js: the ending passes (hops and the town in view). Soft-rule warnings left: the hidden
monster columns read as "hazard walked over" / "spike then step" (false positives, they move), and the cube part sits on
the floor 94% of the time (height rule: want 45%) -- a next round could put the fights on raised floors.

## v7 (2026-11-30)

Evgeni: "hide the last green portals, i want the scene to be pure from gd objects there" / "can we slightly improve the
ghosts visually?". The cube portals at the ship corridor's end are opacity 0 from the start (hideAtStart, like the ship
portal); `tools/machinery.js` finds no visible machinery. Each wraith now has a soft aura (its colour, blend 0.2), a dark
void under the hood the eyes glow out of (eye glow discs), and three tatters on the hem that sway with the tail
(`o.look: "v6"` = the old look). Deco only: `make.js --look` kept the route.

### Bare spikes check (2026-12-01)
tools/barehaz.js reported 62 bare spikes in FamilyGuard v7. All 62 were the kill columns: hidden spikes on channel 626,
which the header sets to opacity 0. None of them is ever drawn. barehaz now leaves out hazards nobody sees: a group an alpha
trigger hides for good, or a channel at opacity 0 that no colour trigger changes. FamilyGuard: 235/235 visible hazards
dressed, 0 bare. No rebuild needed; v7 stays the release copy. Test: `node tests/barehaz.js`.

## v8 (2026-12-01): spike front parts, deco only

- `make.js --look` on main: 12 dressed spikes with no front part (GD draws their body black; tools/spikedesign.js check)
  now have one, and 1 object on the white Obj (block 629) is coloured. 0 bare, 0 white, 0 dark slots; prejump check 12
  (v7: 13, the known story jumps cued by deco).
- Ending taps (presses after the run is done) broke three things, all fixed: the beat report crashed (lib/sync.js
  pressWindows), the window measure threw so the route was saved with no windows (lib/difficulty.js measureWindows),
  and then the prejump check took the route as unmeasured and solved the whole level from scratch -- 90+ min, a heavy
  runaway (tools/solutions.js routeOf now leaves them out). Test: `node tests/ending_taps.js`.
