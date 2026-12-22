# RECURSION.md -- a level where you see yourself recursively

Evgeni (2026-12-12), with a sketch of nested screens, each a smaller copy of the play in the top-right corner of the one
before: "we see ourselves recursively ... with many layers inside as much as possible"; "something between each screen
zooms slowly out, and replaces the previous"; "when you hit a reverse, the recursion moves down, and you play on the roof".
Then: zoom out a bit for vision, the play at the bottom (or top) with the screens moved to fit; "each time the previous
screen shuts down, and I enter the next smaller screen"; each screen a different colour or deco; a consistent story where
the recursion is thematic. Owner: the thread "Explore a recursive self-view level". Status: lab v1 built and judged in
renders (PR 644), not played in GD yet. Story: first GD updates (lab v2), then (12-12 evening) replaced by **a dream
within a dream: an escape** (lab v3, below).

## How GD can do it (no render-to-texture: every copy is real objects)

- **One similarity map.** Frame k = M^k(the view), M = scale s about a fixed point P near the top-right corner (a 2.5% / 3%
  margin round every frame falls out of P). A copy of a level object is the same id at M^k of where it is on screen,
  scaled by key 32 = s^k, with 121 (no touch).
- **Scrolling at s^k of the speed**: each layer's copies are one group, locked to the player's x with mod 1 - s^k (901
  keys 58 + 143). Then a copy stays exactly where M^k puts the real object, at any moment. The frames (plate, border,
  ground strip) lock x with mod 1, so they stay put on screen.
- **The mini players**: a deco square per layer, locked to the player's x (mod 1) and y (mod s^k, a second 901 with 59 +
  144). The real player is hidden (1612) and layer 0 uses the same square, so every layer looks alike and the dive's snap
  is seamless. No spin yet.
- **Clipping without clipping**: GD cannot clip, so each copied column fades in (0.08 s) when the real column's centre
  enters the view's right edge and out when it leaves the left edge -- the same moment in every layer, so one alpha group
  per column serves all layers: 3 triggers a column whatever the depth.
- **The dive** ("enter the next smaller screen"): zoom 1913 + camera offset 1916 in 16 linear steps along
  lambda = s^(i/16), with offset ((P.x - 0.36 W) (1 - lambda), P.y (1 - lambda)) so P stays fixed (GD's zoom keeps the
  player 0.36 of the view from the left and the bottom fixed: DEPTH3D.md "Round 8.3"). During it the outer screen dims
  ("shuts down"); at the end zoom and offset snap back while every layer's colour channels move one palette step on, so
  frame 1 has become the screen and the next screen has a new colour. The play goes on through the dive: frame 1 is an
  exact copy, so you play by it.
- **Keep the play out of the frames**: zoom 0.6 (more room ahead: ~20 blocks), nothing over 1 block high, the player at
  0.36 of the view -- left of frame 1's left edge (0.395 at s 0.58), so even a high jump never runs under a frame.

## Lab v1 (`node tools/recurselab.js`) -> `levels/lab/gdlm_recursion_lab.gdlvl`

28 s cube run, 7 layers at s 0.58, dives at 7, 14, 21 s, 5 palettes. 1076 objects: 61 play, 427 copies, 557 triggers
(budget: play x (1 + layers) + 3 triggers a column + ~60 a dive). Frame 7 is 42 px wide at 1080p; 8+ layers would be
specks. Renders (viewer shapes look): `/mnt/project-files/recursion/` (lab_v1_frames.png, dive_v1.gif). Route: 33 presses,
clears in the sim. Viewer fix on the way: blocks and spikes now draw at their key 32 / 128 / 129 size (they had drawn full
size, only their hitbox scaled).

## Lab v2 (2026-12-12): the reveal and 1.0 -> 1.x

`node tools/recurselab.js` (defaults `--reveal 5 --dives 16,26`): screens coloured by release (ERA / PAL in the tool). 0-5 s
a plain 1.0 level at zoom 1 (every inner screen's channels at opacity 0: 899 key 35); 5-7.5 s the camera eases back to
zoom 0.6; from 7.8 s each screen boots, 0.45 s apart (its border flashes white, then plate, copies and avatar fade in).
The first dive (16 s) enters 1.x: a mini portal and small hops, a normal portal, pink orbs over 6-spike beds (era objects
start only after the snap, so the outer 1.0 screen never shows them). Copied portals / orbs are deco stand-ins (211 bars
in the layer's avatar colour), never touchable. 1241 objects, 38 presses, clears.
Viewer fix with it: a colour channel's opacity now fades play objects on it too (viewer drawObj, lib/look.js drawBlocks),
as GD does (it did only for flat deco). Renders: project files recursion/reveal_dive_v2.gif, lab_v2_frames.png.
Open for the zones after 1.x: ball / UFO / ship / wave bands move GD's camera (lib/camera.js: the band is centred), so the
screens, fixed to the view's bottom, would shift; candidates: a static camera y (1914) for the whole level, or keep those
modes in low tunnels and lock the frames to the camera's y outside the dives.

## Open in GD (lab questions, ask before playing)
1. Does a 901 player-x lock honour mod 143 for deco groups (parallax does); two locks (x and y, different mods) on one group.
2. Are the stepped zoom + offset exact enough that the snap back is invisible; is the colour swap on the same frame.
3. B4 plates under the copies; 121 copies never kill; zoom 0.6 set at x 0 on the first attempt (camera parked?).
4. Hidden player: does GD still show the death burst (tools/deathvis.js wants one).

## The story now: a dream within a dream, an escape (Evgeni 2026-12-12, late evening) -- lab v3

He dropped the GD-updates story and the tour of every mode ("not a fan of all these gamemodes ... hard to put good vision
on all of those"; "the story is ... a bit weak"). Picked: a dream within a dream, then his own shape for it:
"start is happy, then some event happens and we are being chased, we 'activate' the dream and jump into and in the
transition we jump into the next screen (1 at a time). we escape each time from something chasing, near the transition,
and we jump into the next ... in the end, when we 'break' free, we zoom back into full screen slowly back into the happy
mood. each transition has to look like we are 'jumping' into the next screen." And: "we dont need exact generations for
now, maybe ill build most of the layout myself ... the point for now is the deco, transitions, atmosphere." So: cube (maybe
ship), an easy layout he may draw, the work is atmosphere + transitions.

Lab v3 (`node tools/recurselab.js`, defaults `--reveal 5 --dives 15,25,35,45 --free 55`, 63 s, ~2k objects, 40 presses):
- **Dreams** (one per zone, a screen k levels in shows dream n + k, so the nightmare waits deep inside from the start):
  day, daydream (pastel pink), dusk (mauve, a low sun, first stars), night (blue, stars, a crescent moon), nightmare (dark
  red, black blocks, eyes in the dark that blink), then abyss / void for the deepest screens. The avatar stays lime: that is you.
- **The event** (`--reveal`): a dark pulse and a shake (1520, GD only), the chaser comes in from the left, the camera
  eases back to `--zoom` and the screens boot up one by one (v2's boot).
- **The chaser**: one per dream (groups 40+), a shadow disk with a ragged top, glowing eyes and a mouth (~16 objects),
  locked to the player's x; it comes in from off the left edge, hops every 0.5 s and creeps up until the jump. Bigger every
  dream (diameter 85 -> 195 units), its eyes yellow -> orange -> red. Layer 0 only (copies carry no deco).
- **The jump into the next screen**: drawn in screen space. While the camera dives into frame 1 (zoom + offset, 16 steps,
  P fixed), the avatar arcs up 5 blocks and back down onto the same screen spot with one turn (rotate 1346), so it lands
  exactly on frame 1's avatar as frame 1 becomes the screen. Its world offset per step = P + (A - P) lam - spot, A the
  screen arc. The real player runs on the ground meanwhile; the ground is kept clear round every jump.
- **Break free** (`--free`): a white pulse, the screens shut from the inside out (border flash, then every channel to
  opacity 0), the last chaser falls away, a slow 4 s zoom back to 1 and the day palette; clouds again.
- Atmosphere is cheap by design: colour channels recolour every copy at once; scenery (clouds, stars, moon, eyes) lives in
  layer 0 only, so the object count does not multiply by the depth.
- Render: /mnt/project-files/recursion/dream_v3.gif (viewer's shapes look; GD's own background will differ).

Open: his look at v3; the song (~1:00-2:00, a drop per jump); his layout (we keep the jump spots clear); a ship part?;
the reverse / roof idea; GD checks (below), the shake and pulse show only in GD.

## Lab v11 (12-13): straight up in, straight down out

His v10 notes: no forced movements at the end (the slide after the gem and the pans to a dream's edge), the frozen blocks left in
the outer dreams look weird, don't jump off a dream's edge (can't see what's coming), mark the jumps in and out, deco in every dream
so the freeze reads, the avatar must spin like a cube. v11 (tools/dreamlab.js): the nest's fixed point is the avatar's own x
(`PR = PL = BACK`), so every avatar sits at the same screen x: a jump in goes straight up into the next window, a jump out drops
straight down, from the middle of play; no slide, no pans (timeline: gem 34 s, outs 42 / 50 / 58 s, end 66 s). Chevrons over each
jump's ledge (gold up = in, cyan down = out; channels 856 / 857). A frozen dream fades its blocks + marks (group `pc` 100 + k) and
keeps its own scenery (`sceneOf`: day hills, dusk hills + trees, night towers + stars, nightmare dead trees, channels 851-854). The
avatar spins half a turn over each of its own jumps (1346 per press). Frames: /mnt/project-files/recursion/dream_v11.png.
Sound (his ask): happy -> scary by two song channels and Edit Song fades (MUSIC.md); songs proposed, not built.
v11 probe run (laptop, cleared, 70 s): jumps and marks read right, but in GD deco with 128 / 129 ignored the scale 32 (towers
3-5x tall, poking out of their windows) and the dream deco stayed white until the jump (its colour set only then). His verdict:
"very messy ... the whole screen is just one big mess": 3-4 nested frames at once is the mess. Offered: full-screen dreams with a
zoom dive (recommended), two layers only, or clean up v11.
His pick: keep the nesting ("the point is to show the power of AI in GD"), and make it work by design, not by patching.
v11.2: every dream object goes through one emit: its size read as GD reads it (128 / 129 replace 32; lib/look.js now draws it
that way too, as lib/art.js and the hitboxes already did), its clip width from its real extent, and an object reaching out of
its window's height stops the build. A frozen dream's look and the frame style are one switch each: `--frozen dim | grey | dark`,
`--border cloud | line` (his pick: C = line + dark, the default; sheet /mnt/project-files/recursion/dream_looks.png).

## RGB dream v17

His v16 notes (laptop run with Ichor, cleared): "not bad", deco still weak, transition OK but the indicator could be "a cloud of the color", structures more interesting "so that the freeze looks cooler".
- Jump indicator: the chevrons are gone; a small puffy cloud (7 discs, shade / body / light) in the colours of the world the jump takes you to (green, blue, green, red), channels 760 + 3i + tone.
- Block motifs per world in every tile (channel 877 + k): red diamonds, green round seeds (ringed on a checker), blue lit slats (two on a checker).
- Freeze: the frozen world's lines and motifs flash white at the press, then settle to frost (its washed colour a third of the way to white), so the frozen structures read as a still picture.
- v17b SYNC (his: jumps in "with some song transition", jumps out "softer syncs"; "we could extend/regenerate a section"): Ichor measured on the laptop (tools/impacts.js; OneDrive local/xfer/ichor/ichor_impacts.txt): drops 12.5 / 18.7 / 24.8, break 46.4, big hit 49.4, break 95.6, drop 98.7, entries 140.2 / 160.2, ~207 s. Landings now on 12.5 (drop, in), 24.8 (strongest drop, in), 37.1 (entry, out), 46.4 (break, out), each within 0.04 s: `node tools/rgbdream.js --fit` regenerates the section before a leap (coarse) and sets the leap's run-up (8-18 cols, fine); result in specs/rgbdream.sync.json, read on every build (`--nosync` = the old lengths). 53.3 s.
- v17b NO PLAIN SPIKES (his: "i dont want normal spikes"): every spike drawn from 693 triangles as its world's hazard (red crystal shards, green hooked thorns, blue icicle crowns), pale body + dark core; the hidden real spike keeps the hitbox. 19.2k objects.
- v17b laptop run with Ichor (18:04 UTC): cleared; landings 12.54 / 24.86 / 37.09 / 46.43 s in GD. His note: "the ball went 1 row high and from there it was glitched" -> cause: only the spider's avatar took the collision-spawned moves on spider flips; the other avatars ride the same y lock, so the green ball came back 0.68 x 30 over its floor. v17c: every avatar takes the move (s^j of the flip).
- v17c deco (his: "grab the deco designs the other thread is building"): each world's backdrop is a whole bgart scene (red hell, green meadow, blue city) in its hue by depth; still pictures (parallax inside a clipped window is open).
- Option for a longer level: song from ~40 s (break 46.4, hit 49.4, drop 52.5; later break 95.6 + drop 98.7).

## Lab v10 (12-13): dreams close by group alpha too

v9's probe run (laptop, cleared, 84 s): the windows stay hidden till they open (group alpha works) and no big icon shows
inside the dreams any more. So v8's "real icon" over the dream was avatar 0 (full size, on channels whose opacity 0 GD
ignores), not the player: 1612 does hide it. v8's GD frames beside the viewer (/mnt/project-files/recursion/v8_gd_vs_sim.png)
show every drawn dream where the sim puts it. Left in v9: a dream you jump out of stayed as a white cloud box (its channels
set to opacity 0 only), and at 34 s the climax pulse on channel 1000 lit only GD's background round the still sky plate
(white). v10: `layers` closes a dream by alpha on its window group (90 + k) too; the 1000 pulse is gone.
v10 probe run (laptop, 12-13, cleared first try, 84 s): each dream left fades out (red, navy, peach, pink), no white
patch, the end is the clean home screen; v9's wins hold. The lab's mechanics now work in GD. Open: deco per dream, song,
monster, fxvs station matching (stations lack `sim`).

## RGB dream v16 (2026-12-13) -- his notes on v15, fixed

v15 cleared twice on the laptop (no Ichor there). His notes: transitions hide the gameplay, clouds too early and too big,
the spider avatar stands still, the ball looks off its floor / roof, deco ugly, slopes bare, "something more impressive".
- **Spider**: GD's lock to player Y (901 key 59) does NOT follow spider teleports (v15 log: the blue avatar stayed at
  y 357.6 through 7 flips; ball x0.68 and cube 1:1 follow fine; 59 + 142 locks on one group add up). v16 puts a collision
  block (1816) on the real path at every spider flip; its collision trigger (1815, P1) spawns a move of the avatar by
  s^k x the flip. lib/vfx.js lockY now skips spider teleports, so the viewer shows what GD does.
- **Windows** open 1.1 s before the leap (was 2.5) in the world's own colours and fade in over 0.5 s; smaller cloud puffs.
- **Frozen worlds** keep their hue (darken + 25% grey per depth) instead of turning grey; copies of portals / orbs drop
  particles (507) and real hidden objects drop effects (116).
- **Deco**: an inner tile on every block, a lit edge bar along every slope, a backdrop per world from tools/bgart.js
  (red: moon, mountains, city; green: moon, mountains, hills with trees; blue: moon, two city depths), clipped to the window.
- Window z = 20k + layer (plate 1, backdrop 2, ground 4, scenery 5, fill 6, tile 7, edges / hazards 8, clouds 16-18).
- Open: the ball's floor / roof gap (bandfloor not checked yet), a bigger "wow" for the transitions (zoom / burst).
  Frames: /mnt/project-files/recursion/rgb_v16.jpg.

## RGB dream v15 (`tools/rgbdream.js`, 2026-12-13) -- start here

His redesign below, built as its own tool (dreamlab.js stays as the v5-v14e lab). `node tools/rgbdream.js [--fresh]` ->
levels/lab/gdlm_rgb_dream.gdlvl (GD name "GDLM RGB dream", 45.7 s, 8.8k objects, 2.7k triggers) + .planned.json + .probe.json +
saved route; ~30 s warm (generated pieces cached in local/rgbdream/, `--fresh` makes them again). Frames
/mnt/project-files/recursion/rgb_v15.png.
- **Gameplay** = one real run: walk -> stepcube (red) -> leap -> stepball (green) -> leap -> stepspider (blue) -> leap -> stepball
  (green) -> leap -> stepcube (red), joined by lib/combo.js buildN. A leap = a flat cube piece with two spikes and its press, the
  only place a world changes. A join that dies gets one searched press (Combo.fixJoin); a join no press fixes takes the piece's
  next seed (the generator's own pick, never a patched block). Today both ball pieces needed a reseed (ball -> leap joins).
- **Worlds** red / green / blue (WORLD palettes), D = 2, windows open 2.5 s before each jump in (colour fade 2 s), mode avatars per
  world (cube, ball with a rolling bar, spider with legs flipping with gravity) swapped at the path's mode changes.
- **Camera-proof**: every drawn group also locks to the camera's y (901 key 142, mod 1), so GD's camera following a cube
  staircase or a ball / spider band never moves the picture. In the viewer the spider stretch still sits ~half a block low
  (viewer camera vs lib/vfx camY): check in GD.
- **Slide left before a jump out**: the inner dream's layer eases left over 3 s (130 / 191 units) so you land on the outer world's
  own spot: no home pan, no ending far right.
- **Deco**: lit block edges in 4 bands chasing on the beat (Ichor 156 bpm), sky breathing per bar, 3-tone cloud puffs (shade,
  body, light) with a shimmer + bob, scenery per world (red shards, green trees on hills, blue towers + stars).
- Bug found on the way: a group id collision (avatar mode groups 24-32 overlapped the frame group 30), so hiding the blue cube
  avatar hid every window. Group ids are now apart; keep G's ranges disjoint when adding any.
- Open: GD probe run ("run v15"), the song (Ichor is not on the laptop), richer deco (structdeco / Hellgate patterns per world),
  story layer later (his 12-13: no dialog / clocks for now).

## The RGB dream ask (his redesign, 2026-12-13 18:44 local)

v14e is the last lab of the daydream-clock story (all v13k..v14e cleared in GD first try, laptop + PC). His new direction:
- **Three worlds, not four:** red (outside) -> green (dream 1) -> blue (dream 2). "The fourth is a bit too much ... too small and
  makes the mechanics weird" -> D = 2.
- **Real generated gameplay, our better generations:** red = cube, green = ball, blue = spider (sectiongen pieces). Every jump in /
  out is still done as the cube; the mode changes happen INSIDE each dream (a portal after landing, back to cube before the ledge).
- **Rich deco per dream**, our best: Hellgate-style effects, patterns running on the structures, block lights, everything we know
  from the other levels, each world in its colour. The outer one freezes properly when you jump in.
- **Prettier clouds:** the v14e puffs look "too simple and basic"; make them pretty, to show how much we control (freezing, moving).
- **The dream moves left again before a jump out** (v14 stopped that, which is why you end too far right), and it all stays smooth:
  "the game continues as if it's all very smooth", each world's deco and background effects start properly.
- **Windows appear later**, close to the jump, when there is little gameplay left, so the play has more room.
- Clocks / dialog: OFF for now (his 18:46: "no dialog or clocks for now"; `--clock off --say off`). First goal: the RGB worlds with good
  deco and effects, all smooth, done properly by design ("needs proper coding") -- "then it would already be pretty nice". Later
  story layers he floated: a clock for blue running out, something thematic with the colours, transitions between dreams.

Proposed approach (not built):
1. One continuous real level as now (`dreamlab.js` frame: real player invisible, dreams drawn as scaled copies), with D = 2 and each
   dream's stretch built from a sectiongen piece: cube lead-in -> mode portal -> ball / spider piece -> cube portal -> the ledge.
2. Avatars per mode per dream (cube / ball / spider drawn shapes), swapped by alpha at each portal's x.
3. Deco: run the deco pass (structdeco / minimal) on each dream's full-size map, scale-copy the static deco into the dream;
   colour-driven effects (block lights, patterns on channels) work unchanged per dream's own channels; move / rotate effects need a
   scaled trigger per copy (start with colour / alpha only). Check the object budget with tools/levelbudget.js.
4. Clouds: layered puffs in 2-3 tones (light top, shaded underside), a soft 1293 halo outside, a slow breathe / drift.
5. Jump out: the inner dream drifts left while you still play it, freezes at your press, outer dream still until you land.
6. OPEN = IN - ~2.5 s.

## Lab v14e (cloud borders back, less rectangular)

His ask: "surround the dreams back with the clouds ... slightly less rectangular ... soft like now". `--border cloud` is the default
again; the puffs swell and shrink in slow waves along each edge (two sines) and each corner gets a big round puff, so the outline
bulges like a cloud. `--border line` = v14d. Frames /mnt/project-files/recursion/dream_v14e.png.

## Lab v14d (lines inside the dream you are in, slower home pan)

His v14c notes: "the screen in the end moves a bit too fast backwards" -> `--homepan` 5 s; "could be inside the dream panel" -> each
line sits in the ground band of the dream you are in when it is said, fitted to its width, hidden with its window, dark words on
night's pale ground (channel 887). Two long lines shortened. His worry: deco too empty, story not strong enough yet.
Frames /mnt/project-files/recursion/dream_v14d.png.

## Lab v14c (his script as subtitles, home spot, clock contrast)

His 12-13 notes on v14b: the 3rd clock's hands hard to see (night's blocks as pale as its border: hands / ticks / rim now take
whichever of the dream's blocks or plate stands out most from its face); "playing a bit too much to the right after i exit" (after
the last landing and the camera's settle, a 2.5 s ease of the camera offset by AOUT[0] (`--homepan`), the frame group counter-moved
the same so the clock, sky and subtitles stay put: you end at BACK again); his dialog, the cube talking to itself, NOT on the player:
white subtitles in the bottom band under the play (dream 0's ground), screen-fixed in the frame group, one line at a time by group
alpha (groups 160+i, channel 886, `--say off`). Clocks: noon in dream 1, the outside clock runs 2 minutes over the whole level
("just 2 minutes passed"). Frames /mnt/project-files/recursion/dream_v14c.png.

## Lab v14b (clocks + a real freeze on the way out)

His pick on the story card: A, the daydream clock. Each dream has a clock (rim, face, 12 ticks, hands) in its top left,
ticking by rotate triggers (1346) only while that dream is live: 9:00 outside, later in the day each dream deeper, the deepest
strikes midnight at the climax; a frozen dream's clock stops with it (`--clock off` = none). Groups 130+k / 140+k / 150+k.
His note on the way out: "the two gameplays start moving together". v14b: the dream you leave freezes AT THE PRESS (frozen()
gets [xp, xl + 1.5 s]); no slide-left before a jump out; the dream around stays still until you land, then plays on from where
you land -- forward over the spikes by `--outfwd` (0.5 of the air time, default). The drawn world of each outer dream is shifted by
AOUT[k] (computed deepest -> outer so each landing spot is exactly where the leap ends), so nothing snaps after landing. Because
dream 0 is drawn shifted too, avatar 0 stays to the end (no swap to the real player, which would snap back by AOUT[0]); the
home spot ends ~0.68 W from the left (less room ahead than before). Frames /mnt/project-files/recursion/dream_v14b.png.

## Lab v13m (12-13)

- No events (his: "remove the event in the last dream and that spooky in the start"): no dark flash + shake at 4 s, no gem +
  burst + shake at 34 s (`--events on` brings them back). His verdict on v13k: "the mechanisms are solid". Next: the story.

## Lab v13l (12-13)

- Jump OUT over the spikes too (his note: "we like jump down"): the dream you jump out of runs on through the jump and
  freezes as you land, so its two spikes pass under you; both avatars draw the bigger dream's arc.

## Lab v13k (12-13)

- Closing dreams go BY COLOUR: every channel of a closing dream fades to the plate of the deepest dream still open, then
  its group drops to alpha 0 once invisible (group-alpha fades striped where bar pieces overlap).
- Deep dreams bigger without zoom: S 0.58 -> 0.68 (dream 3 about 31% of the screen, was 20%).
- Song: Ichor by Xtrullor (NG 644761, CC BY-SA), his pick; header k45, `--song <id>`. No crossfade yet.

## Lab v13 (2026-12-13): keep the dream, simpler (`tools/dreamlab.js`, PR 655 branch)

His card pick: no chaser, plain flat colours. What GD runs on the laptop taught (each by a probe run, every one cleared):
- **Two spikes at the take-off** (his sketch): the floor ends in two spikes, the chevron stands where you press, you jump OVER
  them into the window. A dream freezes at the press, so an object just past it was squashed onto the take-off point; objects
  inside a frozen span are now drawn where they stand at the freeze (`off()`).
- **Windows creep in**: group alpha stripes where bar pieces overlap, a plain colour fade still pops (a sharp box shows at 12%
  off), so each channel steps along u^3 over 5 s, the frame last (u^4). v13h run: 0-4 colour off for the first second.
- **No zoom between dreams** (`--fz 0`): our zoom + y offset made GD's cube camera rise and sink back by itself (32 / 62 / 88).
- **No camera shift on the slide before a jump out** (`--camsign 0`): it swung back after landing (v13i run).
- **Flicker at the left edge**: a 297 x 2133 still-sky tile culled by its centre; the sky is now a grid of 100 x 200 cells.
- Open: closing windows still fade by group alpha (stripes); dream 3 is small without zoom; songs (Glorious Morning 2 + Ichor
  proposed).

## Lab v9 (12-12)
v8's probe run on the laptop (cleared, 61 presses, 84 s): the climb in and out reads right, but the dreams ahead showed from the
start as white windows with lime avatars in them. GD ignored the channel opacity 0 from the load colour triggers AND from the
header kS38 (the colour itself was applied). v9 hides by group alpha too: windows + their copies carry group 91-93 (alpha 0 at x -2,
alpha 1 when each opens), avatars get an alpha with every show / hide, the real layout group 5 alpha 0. The probe file now has
stations (phases) so tools/fxvs.js reads it. Open: the white flash at ~40 s, the real icon after 1612 (needs the raw log).

## Lab v8 (2026-12-12, after his v7 run in GD)

His v7 notes: the later dreams were all visible from the start; his real icon still showed over the avatar after the first jump;
after jumping in the hitboxes no longer matched what he saw ("we fall into the spikes"); the slide after the gem was too fast to
read with hazards in it; a slightly early press at a jump-in killed him without a visible cause.
- Hidden at start: every load colour (window plates, grounds, borders, objects, avatars at opacity 0) now also goes into the
  level header (kS38), the way EFFECTS.md confirmed in GD ("hide by channel opacity"); x -2 triggers alone did not hide them.
- The slide takes 4.5 s (was 2.5) and no hazards stand while any view moves (slide, pan to the edge, pan back); the jumps out
  moved to 48 / 60 / 72 s, the level is 82 s.
- Jump ledges have 3 spikes (were 5): the press window is ~0.24 s (57 ticks); falling off the ledge still dies.
- The icon and the hitbox mismatch are not explained by the sim (the viewer draws both right), so v8 ships a probe run:
  `levels/lab/gdlm_dream_lab.probe.json` (the route, watch groups real / frame / copy / avatar / layer, 22 shots), played on
  his go with `node tools/probe.js play file:levels/lab/gdlm_dream_lab.gdlvl --launch --events levels/lab/gdlm_dream_lab.probe.json`,
  read with `node tools/fxvs.js levels/lab/gdlm_dream_lab.probe.json --shots`.

## Lab v7 (2026-12-12): fixed for GD, real jumps, his icon (`tools/dreamlab.js`)

His v6 run in GD (laptop): "works in concept", but the dreams opened early, the original kept moving, the real blocks showed
(black, over the drawn ones: "we fall into the spikes"), hidden things showed white. **Cause: every setup trigger sat on the
start line (x 0 / 15); GD fires load triggers only at x < 0** (EFFECTS.md). New check: rules.js "load triggers" (it flags 91 of
160 committed levels, labs and two release levels included: not all of those are known to misbehave, only the dream lab is).
v7, all from his notes:
- Every load trigger at x -2; a camera-locked sky plate on BG over GD's scrolling background; 2899 hides ground + middleground.
- Zoom 0.6 from the start; the player at 0.2 of the view (offset 1916 = 0.36 W / F - BACK - c / F), low (window 1 at 0.25 H).
- Freeze = one more x lock of s^k on the copy for the frozen span (lock + lock = the camera), no linear move.
- His own icon: the real player plays dream 0 until the first jump press (1612 hides it, avatar 0 shows on the same spot),
  and again once home (1613); inside, a drawn icon-1 cube (outline, lime, inner square) at each dream's size.
- REAL jumps: every jump in / out is a ledge (a step, 2 high) over a 5-spike pit; the press off its end is the player's own.
  Two passes: solve the run, then read each leap's press / landing tick and height from the route; both avatars move along it
  (lerp + the y lock's arc; the inner one gets (s0 - s1) h(t) back), cross-fade mid-air, camera zoom over ~1.1 s.
- Every dream pans: before a jump out its view slides (play and avatar together) till you are by its right edge; after you land
  in the outer dream (right of the window you left) its view slides back so you are at 0.2 again, the play going on all the way.
- Play in the inner dream after the gem (35-42 s), then out at 43 / 51 / 59 s, home by ~63 s.
- Build 2207 objects (234 play, 1271 triggers), 69 s, route 73 presses. Renders /mnt/project-files/recursion/dream_v7_frames_in.png,
  dream_v7_frames_out.png (viewer look). Not played in GD yet.
- Open: dreams still cover most of the view when deep (the nest's fixed point); deco per dream; the song; his own layout.

## Lab v6 (2026-12-12): a clean freeze, the dream goes on, jump off its edge (`tools/dreamlab.js`)

His notes on v5: "make sure the external stuff actually freeze when we jump in, and the gameplay doesnt go off the dream.
everything freezes outside, deco spikes and so on. and when we jump back, it actually continutes that same screen without
twitches or jumps"; "when we jump out, we can literraly jump off the the dream, us moving forward on the dream"; "each time we
iterate we need some kind of gameplay".
- v5's freeze was a swapped picture and the dream came back at a LATER spot of the level (every copy showed the same x). Now
  every dream, dream 0 too, is drawn from its own play (copies, no-touch; the real blocks are invisible, collision only), and
  a frozen dream rides the camera: a linear move of s^k per unit run, on top of its lock, for as long as it is frozen
  (`FROZEN`, `eOf`). Nothing is swapped, so it cannot twitch; when the move ends it scrolls on from the same picture.
- A dream we come back to goes on from where it froze: its second stretch of play stands at real x = X + offset
  (`offBack`), so what the player meets is what that dream showed. Day clouds are in dream 0's group and freeze with it.
- Each copy shows only while it is whole inside its window (alpha per object, times from eOf), so no play leaves a dream.
- Jumping out: dream d stops, its avatar runs forward on it to the window's right edge and leaps off, forward and down, into
  dream d - 1, landing right of the inner window (A_OUT = edge + 0.07 of the outer window); dream d - 1 unfreezes on the
  landing, the inner window closes. The two avatars fly the same path and cross-fade mid-air (no size pop).
- Play in every stretch (an easy low cube run, calm 0.8-0.9 s round each jump). Timeline (s): event 4; jumps in 10 / 18 / 26;
  gem 34; slide 35.5-38; runs out 40 / 48 / 56 (land 43.5 / 50.8 / 58.8); zoom back 64. 41 presses, solves in seconds
  (`maxStates` 40M: the default ran out on the long flat run).
- Open in GD: a move trigger and a lock on one group at once must stay in step (a frozen dream must not creep); renders
  /mnt/project-files/recursion/dream_v6.gif, dream_v6_frames.png. Not played in GD.

## Lab v5 (2026-12-12): dreams in and out (`tools/dreamlab.js` -> GDLM dream lab)

His notes on v4: "not zoom all the way each time, so we keep the original screen frozen. we can zoom slightly but i want the
original thing to remain"; "each next dream to appear one by one"; "after such few, we reach some climax (collect artifact or
some event)"; "then the dreams move left and i start now jumping out of them ... until i am back to the original screen. it
unfreezes as i jump out in the reverse steps"; the monster "more simple like some ghost flying" (maybe a Clubstep monster later).

- Back to the v1-v3 copies (dream k = the play again at s^k, mod 1 - s^k locks), but only ONE dream is live (depth d). Dreams
  under d are frozen pictures (their blocks in view when we left, camera-locked, dimmed a step more per dream deeper); their
  live copies are hidden by colour opacity. Windows deeper than the next one are not there yet.
- The camera zooms only slightly toward the nest's fixed point P: F_k = s^(-fz k) (fz 0.35: windows on screen 70 / 49 / 35 %),
  so the original stays round every window. 3 dreams deep: day, dusk, night, nightmare.
- Timeline (s): event 5 (ghost drifts in, zoom out to 0.75); window k opens 2.5 s before each jump (border flash, fade in) at
  8.5 / 17 / 25.5; jumps in 11 / 19.5 / 28; gem 34 (white flash, shake, burst, ghost gone); slide 36-38.5; jumps out 40 / 46 / 52;
  zoom back to full screen 55.5.
- The slide: dream k moves by (PL - PR)(1 - s^k) -- the same nest about a fixed point on the left -- one move trigger per
  dream group (layer groups 81-83), the camera's fixed point with it. Jumping out leaps down into the outer window.
- Ghost: round head, body, three tail bumps, oval eyes, 75% opacity, bobbing; one per dream, the one we leave drifts toward the
  next window and fades, the next dream's comes in. A Clubstep-style monster needs GD's own monster objects: ids not checked yet.
- Open in GD: two locks + moves on one group (the slide on locked copies), channel opacity on copies, 2067-free (no scale).
  Renders: /mnt/project-files/recursion/dream_v5.gif, dream_v5_frames.png. Not played in GD.

## Lab v4 (2026-12-12): freeze, the monster follows, cloud screens

Evgeni on v3: "after i jump in, the original screen freezes on where i was, and i continue from the screen within. The
monster is waiting, and it jumps in into the screen with me ... i want the recursion to look like actual dreams (surrounded
with clouds), it doesnt have to be perfect rectangle". v4 (`node tools/recurselab.js [--ring 0.72] [--py 0.33]`):
- **Freeze ring.** After each dive the play sits in a window scaled RING (0.72) about Q = the view's bottom-right; around
  it a frozen, dimmed copy of the dream you left (the outer view mapped by M^-1: P + (pt - P) / S), one ring per dive,
  shown at the swap, the older ring hidden. Its own channels 950+n / 960+n / 970+n, groups 70+n.
- **GD's camera never goes under its ground** (knowledge/camera_gd.md), so the window must touch the screen's bottom
  edge: the frozen dream shows only on the LEFT and TOP of the window (mostly sky plus some frozen obstacles), never
  below. Tried: lifting the play (GY 300 + a 747 teleport + floor blocks) -- the viewer's cube follow (205 over the bottom)
  is not GD's dead zone (120), so the camera y was unpredictable; reverted.
- **Camera model.** screen = c + F x (x window coords); 1913 zoom = ZW F (ZW = Z / RING), 1916 offset =
  (-c_x / F - BACK (1 - 1/F), -c_y / F) (y >= 0 or it is under the ground: the builder warns). Dives go from (CR, RING)
  to (c1 = Q (1 - RING) + RING P (1 - 1/S), RING / S) as one similarity (camPath), so the next screen grows into the window.
- **The monster follows.** Chaser n >= 1 waits on cloud disks in the frozen ring where the last one stood, leaps in
  (arc + 360 spin) 0.5 s after the swap, then creeps and hops as before.
- **Cloud screens.** Every screen edge is puffs (about one each 38 units, scale 0.75-1.35) instead of a bar; the
  window's own clouds take each dream's cloud colour (white -> peach -> lilac -> smoky red).
- **Break free:** the last ring and clouds fade, the camera eases back to full screen, then zoom 1.
- Build: 2506 objects (82 play, 574 copies, 1129 triggers), 63 s, saved route 40 presses. Renders
  /mnt/project-files/recursion/dream_v4.gif, dream_v4_frames.png.
- Open: his verdict; GD check (zooms + 1916 offsets in GD, ask first); the frame px print still uses Z.

## (Earlier) The story: GD's own updates (Evgeni 2026-12-12, evening)

His words: "something about time", not "impossible to make"; "going through the updates of GD, and each time adding more
and more features of that release"; "go all the way up to the latest release ... understanding somewhat what was added
each release and improving the levels inside (deco/objects/triggers)". The level "starts normal for a few seconds, then
some event happens that reveals the recursion (not instantly, slowly)"; each zoom in = a new "zone"; the zooms are the
level's transitions, "spaced decently". Finale open: zoom on while recursion remains, or the last screen is the last
thing seen. Proposed: the last screen is the latest release, with no screen inside it ("the present").

### What each release added (sources: the GD wiki's Update 2.0 / 2.1 / 2.2 pages, versionmuseum.com's GD history)

| release | year | gameplay | editor / look |
|---|---|---|---|
| 1.0 | 2013 | cube, ship, yellow pad + orb, gravity portals | plain grid blocks, spikes, stock background + ground, few colours |
| 1.1-1.5 | 2013 | mirror portal (1.1), ball (1.2), mini portal (1.4), UFO + pink orb (1.5) | stars, demons |
| 1.6-1.7 | 2014 | secret coins, fade-in blocks (1.6), speed portals (1.7) | map packs |
| 1.8-1.9 | 2014 | dual (1.8), wave (1.9) | slopes (1.8), more block sets |
| 2.0 | 2015 | robot, green orb, teleport portals | move / alpha / toggle / pulse / spawn triggers, groups, unlimited colour channels, Z layers, scale, text, monsters, flames, new backgrounds and grounds |
| 2.1 | 2017 | spider, dash orb, red pad, black orb, 4x speed | rotate / follow / shake / count triggers, glow, fireballs, lava, waterfall, stone blocks, D block |
| 2.2 | 2023-24 | swing, spider orb + pad, green gravity portal, platformer | camera triggers (zoom, offset, rotate, static), shaders, area triggers, particles, keyframes, SFX, random, time warp, 1000+ pixel art pieces, 39 backgrounds; patches 2.201-2.209 |

### Zone plan (7 zones, ~2:00 song, a dive every ~16 s)

| zone | release | modes | look | new on screen |
|---|---|---|---|---|
| 0 | 1.0 | cube, ship | grid blocks, flat blue bg, plain ground | nothing moves; 6 s normal, then the reveal |
| 1 | 1.2-1.5 | ball, mini, UFO | same blocks, more colours | the first pink orb |
| 2 | 1.6-1.9 | wave, dual, speed | slopes, coins, fade-in blocks | blocks fade in as you come |
| 3 | 2.0 | robot | moving blocks, pulses, flames, monsters, a new bg | the level starts to move |
| 4 | 2.1 | spider, dash orb, 4x | glow, rotating saws, lava, shake | glow everywhere |
| 5 | 2.2 | swing, spider orb | particles, area moves, camera rotate, our full deco pass | the camera itself plays |
| 6 | now | all | the innermost screen; no screen inside it | the recursion ends here |

Notes: the reveal = zone 0's frame "boots up" (an outline fades in, a pulse) and the camera eases back to the recursion
zoom while copies fade in layer by layer. The mirror portal is skipped (the sim has no mirror and the copies would mirror
too). Shaders are GD-only (no viewer render): at most one in the 2.2 zone, flagged for a GD lab. Inner screens show the
next zone's look, so layer k carries zone (z + k)'s palette and block skin; only play objects plus light deco are copied
(the budget). Open: the song (CC Newgrounds, ~2:00, clear drops for the dives).

## Next
- **Reverse = recursion moves down, play on the roof**: a second copy set with P at the bottom-right, switched at the
  gravity portal by per-column alpha (set A columns cut at the switch, set B from it; no object in two alpha groups).
  Blocker: GD's cube camera follows an upside-down player at the roof, so the view moves in y; copies would then need a
  camera-y lock (142) with mod 1 - s^k, and camera locks keep their offset from the view's centre under a zoom, which
  breaks the copies during a dive. Options: no dive while on the roof, or a static camera (1914) for the roof part.
- **The story is a dream within a dream** (labs v3-v6 above); the GD-updates zone plan is shelved. Next: his notes on v6, the song, his layout.
- The avatar's spin (rotate trigger on jumps from the route), a frame look per theme, a song.

### RGB dream v18a: a soft sun per world (2026-12-13)
Evgeni: the kit's sun was "very crude with big black ... not that crude as its a main element". The kit's orb (glow discs
darkened by HSV on an opaque channel = the black rings) is left out of the backdrops; tools/rgbdream.js draws its own: four
halo rings stepping from the sky to a core in the world's light hue (backdrop channels bd 4-7, so it freezes / washes with its
world), a rim, the body and a lit cap. Red's sun stands in front of the burnt city (it was hidden by a tower), green's behind
all, blue's moon in front of the far skyline. Frames /mnt/project-files/recursion/rgb_v18_sun.jpg.

### RGB dream v18: the longer version, the song from 40 s (2026-12-13)
His pick "1" (the longer version starting the song at ~40 s): `--songstart 40` (default now; GD kA13 40, beat lights on the song's
own beats). Landings in song time: in at the drop 52.5 and the loudest drop 81.7, out at the entry 101.7 and the groove 112.5;
red runs on to the accent at 127.5. `--fit` landed 12.53 / 41.71 / 61.73 / 72.52 level s (52.53 / 81.71 / 101.73 / 112.52 song s),
4 rounds, 2 min; cols in specs/rgbdream.sync40.json. 88.6 s, 33.1k objects, 101 presses. `--songstart 0` = v17's short level
(specs/rgbdream.sync.json). Frames /mnt/project-files/recursion/rgb_v18.jpg. Next: parallax inside the windows (his "2").

### RGB dream v19: jumps in on the biggest hits, shorter sections, mechanics (2026-12-13)
His v18 notes: "the sections a bit too long", "i want some orb/dash/portals/speeds whatever we have", "the biggest up beats should
be when i jump into the dream". Song from 15 s (kA13 15). Jumps IN land on Ichor's drop at 24.8 (0.83) and its biggest hit, the
accent at 49.4 (1.00); jumps OUT on soft moments, the entry at 61.8 and the accent at 74.0; red runs to the loudest drop at 81.7.
Sections ~10-13 s; the first green dream goes ball -> cube through a mode portal inside the dream. Each piece asks stepgen for
its mechanics by `design.counts` (PLAN's 4th field): yellow / blue / green orbs, dash orbs, gravity portals, an orb chain. Cube
pieces place them all; ball / spider pieces mostly don't (g159: the swipes fill the room). `--fit` 6 rounds, 2 min: landings
24.84 / 49.39 / 61.81 / 74.04 song s. 69.3 s, 27.2k objects, 81 presses. Speed portals NOT yet: the builder converts x to time
with one speed (V1: beat lights, freeze timing), so speeds need that made speed-aware first. The probe shots now sit round each
landing. Frames /mnt/project-files/recursion/rgb_v19.jpg.

## RGB dream v20: orbs in the ball and spider, fuller deco, softer suns

His v19 notes: 0 orbs in the spider and ball pieces, the deco "a bit soft and empty", the moons too strong.
- Orbs: stepgen's window check asked a ball / spider orb to survive a press moved +-0.68 columns as a bare tap, and moved the
  swipe before a two-click orb on its own (the orb press then missed). Now, for ball / spider only: an early press is held
  into the orb (GD buffers a held click), the orb click follows its swipe, and walk-off blue / green orbs get the orb window
  (`design.orbBuffer: false` = off; the generator's owner should judge it -- logged). rgbdream takes each ball / spider piece
  as the best of 6 seeds by orbs placed (`--orbtries`). v20: ball 3 + 3 orbs, spider 1.
- The plan is now checked under the level's own zoom (GD sets the ball band from the camera): a ball piece that rolled on its
  band roof at zoom 1 flew into a block at zoom 0.6. A piece that dies inside takes its next seed.
- Deco: each world's own layer list on the kit's rows (red: smoke clouds, two mountain depths, burnt city, two dead-tree rows;
  green: clouds, mountains, tree hills, two tree rows; blue: clouds, mountains, three city depths), fewer gaps, more contrast
  far to near (0.08 + 0.55 (1 - d)^0.8). Backdrop channels are 16 per world now (700 + 16k + i).
- Suns / moons ~25% smaller, core in the world's light hue (no white), three halo rings barely off the sky.
Frames /mnt/project-files/recursion/rgb_v20.jpg.

## RGB dream v21 (2026-12-13)

His v20 notes: "i dont like those pulses on all the objects its very crude anti patternish"; "the inner dreams look a bit
less and less like gd, a bit hard to see and inlines of strcutures and the gamemode".
- Beat pulses gone: no edge / sky-plate / channel flashes on the beat (the project rule "no group pulsing"). Only the slow
  window bob stays.
- Structure inlines are steady and lit (EDGE = 85% from the world's lo to hi colour) and thicker deeper in
  (T = 0.12 S^(-k/2)), so they keep their on-screen width inside the small dreams.
- The avatar inside a dream is drawn bigger (S^(0.7k) instead of S^k), so the mode reads.
- Backdrops get quieter deeper in (f (1 - 0.3k)), so play stands out from the scenery.
- Build: 27,531 objects, 88 presses, route saved. Frames /mnt/project-files/recursion/rgb_v21.jpg.
- Open: the spider's blue orb is placed but the route passes it without a press; GD's own portal / orb colours
  (red-orange ball portal in green / blue) kept for now.

### RGB dream v22 (2026-12-13)

- v21 laptop run: cleared first try, landings exact, the spider's blue orb at 36.4 s IS taken (v20's note was wrong).
- His note: "when i say pulsing i mean that object scale up and down, its still there". Cause: the window bob (move on group
  hi every 1.6 s) moved only each cloud puff's highlight circle, the puff bodies stayed, so every puff seemed to swell and
  shrink. No scale trigger was involved. v22 drops the bob: nothing in the level moves on a period now.
- General rule (his: "lets do that general rule"): DESIGN_RULES.md section 6 "No growth pulses over the level", checklist line,
  `tools/growpulse.js` (GROW = scale trains on big / many groups, BOB = a part of each piece moved back and forth) in
  rules.js "grow pulse". It flags v21's groups 41 / 42 and passes v22. GD's circles 497 / 236 / 1764 do not pulse by
  themselves (checked in GD by the bgart thread).
- Pulse lab answer: GD scales every 497 disk with the music by itself (all forms), so every cloud / tree / moon disk grew and
  shrank. tools/io.js now writes 1764 (still, 8 units) at x 6.25 in place of 497 on every level write; v22 has 0 x 497.

## Real play (2026-12-13, his pick after v22)

Evgeni on v22b: "wouldnt it be easier to just zoom/use the actual game play, controlling the player ... i do feel we are losing
the actual gameplay feel ... as you dont draw and feel exactly like the real icons"; card "Real play in each dream" picked.
Also on v22b: "i thought the point of the deco is that its moving in the dreams" -- the dream deco only rode the camera
(laptop v22b log: groups 91 / 92 move only by the camera lock), so moving deco comes back in the real-play build.

Only one world is live at a time, so the world you are in is real GD gameplay with the real icon; only pictures are drawn:
the dream ahead (a window, the next world's view at scale S) and the world you left (a frozen copy at 1/S round the window).
`tools/realdream.js` -> GDLM real dream lab (one dive): red at zoom 1, jump up into the window through a 2902 teleport into
the real green world (far away in x), zoom snaps to S = 0.68 so green lands where its drawing was; red's frozen copy (no
touch, T2) rides the player's x; at green's end the camera stops, you run to the window's right edge and jump out through a
second 2902 into red part 2 (a real copy of red's screen as you left it), zoom 1, the frozen green window left behind.
Cameras: static 1914 chains on hidden aims (player x + offset, fixed y per world). Cost: the icon shrinks x S at the window.
Gotcha found in the viewer: a lock to the player's x still running at a teleport carries its group along the jump (the
preview showed up in green): end the lock before the teleport and switch the group off.
Open (needs GD): static camera + zoom keeps the view centre on the aim? one clean frame at each teleport? Next: blue at
S^2 = 0.46 (GD's zoom floor is 0.4), moving deco per world (parallax rows, drifting clouds) that stops when a world freezes.

### Real lab run 1 in GD (2026-12-13 20:20 UTC, laptop)
Cleared, game = sim, but NOTHING of ours was drawn: GD read every colour trigger with no key 35 as opacity 0 (blocks,
spikes, ground and pictures all invisible; only GD's background tinted). Fixed in realdream.js (35 always, load colours
in kS38) and caught from now on: tools/channels.js FAILs "OPACITY 0" (also flags old towers 89 / 102 / 111 and the
camera / UI labs), and lib/look.js draws such a channel at opacity 0 like GD. His note "all movements are bad": the
camera was a chain of static-camera aims every 0.25 s; v2 uses one linear move per stretch. The teleports still cut
the camera in one step (by design: the drawn window should make that cut invisible, untested while nothing drew).
The icon's trail draws a streak across the screen at each teleport (open).

### Real play dropped (2026-12-13 20:33)
v2 in GD (gameplay visible): the teleport is a hard cut and the window does not match what you land in (floor ~13% of
the screen off); his verdict "looks way worse with the teleport ... 1 million miles worse looking and feeling". A no-teleport
dive (green built at 0.6 inside the window, mini portal + zoom 1 -> 1.67) was proposed: "nah mini solution is bad".
Back to the DRAWN dreams (v22b). Next, v23: the dreams' deco moves (parallax rows, drifting clouds) and stops when a
world freezes; the drawn icon made closer to his real one. tools/realdream.js stays as the record of the teleport try.

### v23 (2026-12-13 21:20): the dreams move
His note on v22: "the point of the deco is that its moving in the dreams, its just static now". In each world the cloud
row drifts to and fro (40 units x s^k, 7 s each way, clipped 40 inside its window); nine motes per world (embers rising
in red, fireflies wandering in green, sparks falling in blue), each its own group, fading in, travelling, fading out,
staggered; nothing moves while its world is frozen (moves and fades only in live stretches). Only clouds drift: trees /
hills / buildings sliding would read as the ground swaying. Trees and hills get 2.2x the kit's light / shade (his
"textureless blobs"). growpulse.js clean, channels clean.

### v23b (2026-12-13 21:40): after the v23 laptop run
v23 cleared in GD first try (game = sim on all 352 inputs). Seen in GD's frames: motes read as dark specks (the kit's speck
draws its halo darker than the sky), clouds never seen (drawn at 0.95 depth = almost the sky colour, and high enough that
most were cut by the window), red still had the flat dead-tree silhouettes. And a real bug found reading the groups: the
drift (300+) and mote (400+) groups overlapped the clip groups (200 + n, n up to ~780), so a drift move also moved clip
groups. v23b: drift 2000+, motes 2100+, G.clip throws past 1800; motes on their own channels (CH.mote: a bright core and a
soft halo in the world's light, 6-10 units); clouds at depth 0.6, base 250; red's tree rows are shaded pines. The puffs in
the next world's colour on the take-off (green on red, green in blue, red in green) are the jump indicators, by design.
v23c (21:50, after the v23b laptop run, cleared): motes were orb-sized (could pass for gameplay) -> 2.5-4.5 units x s, a
dimmer halo; the "dark leaning single-colour poles" were sceneOf's old flat props (red shards, green stick trees, blue
towers) -> off (RGB_PROPS=1 brings them back). The puffs at 47 / 59 s are the jump-out markers (by design).

### v24 (2026-12-13 22:20): the near scenery scrolls with the play
His v23c note: "the deco is still weak compared to the moving background in the real one"; dashes seen at the screen's left
edge in the inner dreams. Each world's NEAREST backdrop row (red pines, green round trees, blue near skyline) is now laid
along that world's own stretches of play (real x, like the play copies) and scrolls with it, cut by the same per-column clip
groups at the window's edges and freezing with its world; the far rows, sun and clouds stay put behind it (depth). Bars cut
to the window's height, others crossing it left out. 35.2k objects (was 29k), 740 clip groups. The dashes = the hidden real
player's dash flames (1612 hides the icon only): + options 2899 key 162 (hide P1) at the first leap, unconfirmed in GD.
v24b (22:25, his v24 run: no player in the first section, dashes still off place, the dream "vanishes kinda suddenly" on
the way out): options key 162 hid the player from the very start (GD), so it is gone again; no dash orbs inside the dreams
any more (GD draws the hidden real player's dash flames where the REAL player is, off the drawn avatar in every inner world;
the red outside keeps its dashes, its avatar is the real spot); a dream you leave melts into the outer world's colour over
1.6 s (was 0.6) and then its frame fades over 0.5 s (was an instant alpha 0).

### v24c (2026-12-14): the red player is back

The PC recorded v24b (it cleared; video in project files `recursion/rgb_v24b.mp4`). The player was missing in red from about 2% to 11%. The cause: v24b's revert left `alpha(X_LOCK + 2, G.av(0), 1, 0)` inside a comment. So 1612 hid the real icon, and drawn avatar 0 stayed at alpha 0 until the first leap. v24c puts the alpha back.

Lesson: when you revert a line, check that the code next to it was not swallowed by a trailing `//` comment.

### v25 (2026-12-14): every tree row moves (parallax)

His note on v24c: "the green trees in the first dream. some moving some static". Cause: only each world's nearest row
scrolled with the play (v24); the rows of trees / buildings behind it were still pictures, and the green hills carried
still trees too. Now every tree and city row is laid along its world's play and locked to the player's x at 1 - f s^k
(f = 0.25-0.85 by depth: the farther, the slower), frozen with its world like the play; the hills lost their trees. Only
sky, clouds, sun, mountains and hills stay put. The red world's slower rows have no clip groups (a clip kept them off the
screen's edges, and behind the first window when red froze). 44.7k objects (was 35.9k), 1189 clip groups. Lesson: when
one row of a kind moves, every row of that kind must move, at its own depth's speed.

v25 laptop run (2026-12-14 18:45 local): cleared first try, game = sim, the green trees scroll. Installed on his "install v25".

### v26 (2026-12-14): his v25 notes, each as a rule with its check

His notes: "when i jump into the dream a bit early and i die, it looks weird"; "if i jump in the start it desyncs"; "a
yellow orb in the ball ... should have been a blue orb ... the timing is too hard there".
- Death with no burst: the real player is hidden (1612) the whole level, so GD's own death burst is hidden too; the
  avatar just stopped. Now every avatar has a death burst group (G.die, discs + a ring of squares in its world's colours)
  that an on-death trigger (1812) shows, off at the load. Caught by tools/deathvis.js NODEATH (it flagged v25).
- Desync at the start: the lock to player y (901 key 59) follows height CHANGES from when it fires; at x 330 a player who
  held from the start was mid-air, so the avatars stayed 30-66 units low all level. The y-locks now fire at the load
  (X0 = -2). Caught by tools/holdstart.js (3 FAILs on v25, 0 now).
- Too-tight clicks: the first ball's yellow orb was 75 ms (tick 44 after a flip) and a blue orb 71 ms; after the first fix
  a green cube release was 79 ms. rgbdream now measures every step piece's tightest press / release window (each input
  moved alone, `minWin`, cached in the piece file) and picks, among 6-12 seeds, the one with the most orbs whose tightest
  window is >= 120 ms (`--minwin`). Tightest piece windows now 123-156 ms; tools/windows.js on the whole level: 104 ms min
  (was 71). The generators still make such clicks right after a flip: logged for the stepgen owner.
- 49.6k objects (v25 44.7k; main's bgart detail round). Not run in GD yet: check the burst and the start hold there.
- v26 laptop run (2026-12-14 ~21:00 local, from the file): saved route CLEARED first try (17171 ticks, x 21979.8); a run held
  from tick 0 to 240 then the route also CLEARED, and shots at 4 moments match the normal run (player, avatars, windows,
  scenery in place): the start-hold desync is gone in GD. Light watch (groups 5, 30 every 480 ticks) = ~17 MB logs; old
  2 GB logs moved to gdlm.probe\attempts_old_2026-12-14. probe diff needs a saved solution (tools/solutions.js) first.
- v26 deliberate death (route cut after 9.0 s): GD died at tick 2286, x 2966.6 on a spike, green window open; the probe
  mod stops shooting at death, so the burst is NOT seen in GD yet (probe mod gap: shots through the respawn delay).
  Seen only when he dies by hand.

STATE FOR THE NEXT THREAD (2026-12-14): v27 (below) on top of v26 = branch claude/project-thread-ovj4tr (PR 678, open, merge only on his word).
Laptop has v25 installed; v26 waits his "install v26". Open: death burst unseen in GD; 49.6k objects; g161 (stepgen tight
clicks after a flip); RC laptop probe runs work from file with light watch.

### v27 (2026-12-14, his 4 viewer marks on v26 + his asks)

- "it starts ugly, we have that non red block on the start": the red world's frame ground (ch 811) was near-black and showed
  left of the scenery's floor until the camera locks engage at X_LOCK (they can't fire earlier: GD parks the camera on a first
  attempt). Red `gnd` = the floor's own colour [91, 25, 28].
- "levels not on the ground, all these ground blocks are just hard to watch": a block with blocks over it is body, not
  surface: the top row gets tile + motif, the second row the tile, deeper rows only the dark fill. Structures read as lit
  platforms over a dark mass.
- "the slope is ugly": slopes are drawn with the flat right triangle 693 (1338's own art is a black wedge with a thin outline
  whatever its colour), a tile-coloured inset to the right-angle corner, and the lit line on the face.
- "the green dream drops down here (21.6 s) ... glitch?": the WORKBENCH VIEWER's camera, not the level. lib/scene.js `follow`
  used its own camera, so deco locked to GD's camera y (901 key 142) drifted when the ball became a cube. It now follows
  lib/vfx.js camYLock / camY when a level has camera locks or a static camera. GD runs always held the picture still.
- His "make the patterns on the structures actually move": every motif sits in one of 4 groups per world by its diagonal
  band ((col + row) % 4); each sways (red up / down 3.5, green and blue back / forth) in eased half swings of 0.6 s, each band
  a quarter swing after the one before: a wave over every structure, never all together (no group pulse); a frozen world's
  motifs hold. Groups `pat(k, b)` = 2300 + 10k + b. Trigger work for it: ~170k object-seconds (small groups).
- "some more effects on the deco": motes per world 9 -> 15.
- "the gamemode look and feel like a zoomed real one": ball gets the real ball's cross (two bars), spider an eye. Movement
  already follows the real rules (cube spins 180 per jump over its air time, ball rolls 1190 deg/s and flips with gravity,
  spider flips). Not done yet: the ground particles behind a real cube / ball (needs a particle emitter locked to each avatar,
  tools/skitrail.js knows the settings string), and a side-by-side with a real zoomed icon.
- Checks: holdstart 0 issues, deathvis ok, routecheck clear; 49.4k objects. Not played in GD yet.

### v28 (Evgeni 2026-12-14: "make the external, the first red also with the clouds on the perimeter")
The red outside world gets the same three-tone puff border as the dreams, round the screen's edge a little in (14 / 12 units),
screen-fixed in the frame group on red's own cloud channels, so it washes with red when red freezes. Checked in the workbench
viewer (tools/wbshot.js) at 2.5 / 12.8 / 36 / 47 s. Not in GD yet.

### Sketch board copy (2026-12-14)
`node tools/rgbsketch.js --beats-only` writes the RGB dream's bars (song time), dream sections, dive in / jump out lines
and portals as a sketch (lib/sketch.js format); written to the sketch board's db `sketches/rgbdream_v28`, named
"RGB dream beats + transitions". His rule: only beats and transitions, no level, so he can draw on it. Without the flag
it also draws the level (blocks, spikes, path, presses).

### v29 (Evgeni 2026-12-14: "ok i sketchet the whole RGB layout. with the path. to keep the slop minimal, i used no saws. all are floating structures, 1 block gaps. only spikes")

The gameplay is HIS drawing now (sketch board doc `sketches/rgbdream_v28`, copied to `specs/rgbdream_v29.sketch.json`),
read 1:1 by the shared sketch tools (SKETCHBOARD.md "A whole level drawn 1:1"): `tools/rgbdream.js` `gameplaySketch()`
calls `tools/sketchlevel.js build` (cached in local/rgbdream/sketchfit_<hash>.json, ~4 min cold). `--gen` = the old
generated gameplay (v15-v28).
- Fit: lifted 2 rows, hidden spike pit over GD's ground, spawn group on his first box, a 12-block run-in (the frame locks
  at x 330; the song starts 1.16 s earlier, kA13 13.84, so his board x 0 is still song 15 s), a 12-block runway after his
  last box. The route follows his path under the level's zoom 0.6 (it sets the ball band). Moved where no jump reached:
  box 58-71 up 1, box 74-109 up 1, box 632-639 down 1. 90 presses, 75 s.
- Worlds switch at his mode portals: red -> green at the first ball portal, green -> blue at the first spider portal, blue ->
  green at the first cube portal after it, green -> red at the last cube portal (a press before the portal = the jump).
- No ground: no ground bands drawn (red or in the windows), ground colours = sky, backdrop rows without ground strips, no
  ground props (sceneOf). The camera's start (CAMB) follows lib/camera.js for a high start: UNCHECKED in GD with a spawn
  group at zoom 0.6 (if GD starts the camera at rest, the picture sits ~110 lower).
- Open: under the backdrop's tree line the red sky is plain (may still read as a floor); the first second shows the frame
  off its place (as before: locks at x 330); not played in GD.

### v30 (Evgeni 2026-12-14, his v29 notes: "off sync on like the 2nd dream like 1 row", "only 1 gap blocks structures", "completely blocked by spikes from top and bottom", "the same exact path ... as the route"; later "why the cube in RGB looks a bit off in the feel and movement from the real cube")
- Drift: each leap aimed the avatar at the START floor height, so the green avatar sat ~14 units (half a row) off its copy
  after leap 1. leap() now aims at the copy's own spot and keeps the avatar's offset (MY). Check: the live world's avatar
  vs its copy is 0 units after every leap (frozen worlds hold still).
- Sketch: thin (one-block structures) + seal (hidden spikes over and under the play, route found inside them), fit on:
  6 spots of his drawing moved where no input gets past (boxes 58-71 +2 rows, 632-639 -1, 160-164 +1, 534-547 -1,
  592-595 -1, blue orb at block 578.7 a block down). SKETCHBOARD.md "A whole level drawn 1:1".
- Cube feel: the drawn cube turned 180 over any air and not at all on falls. Now GD's way: one speed (180 / 0.425 s ~ 424
  deg/s, the sim's flat jump), every air stretch jumped or fallen, reversed upside down, landing on the nearest quarter turn.
- 41k objects, 89 presses, 75 s. Workbench v21 (20261214T234608). Not in GD yet.

### v31 (Evgeni 2026-12-15, his v30 notes + viewer mark at 58.37 s)
- "late in the blue dream transition by like a second", "the first dream ... like 1.5 bars late": his portals sit ~1.1 s
  after the song's two big hits on his beats board. A sketched level now sets the song start (kA13) from its dives: each
  jump IN lands on its hit (song 24.83 / 49.44 s); now 24.86 / 49.41 (song start 12.56 s).
- "a triple spike jump (with just 2 spikes and 1 missing in the middle)": lib/sketchink.js packs a row's spikes drawn one
  block apart together round their middle (4 spots).
- "the red portal is stuck in the dream": the mode portal a dive goes through is no longer drawn (the dive is the change).
- "an indicator under the cloud that we have to jump": the cloud stands over the press spot, two up-chevrons under it.
- "clouds prettier and covering the whole surrounding": puffs() = one unbroken bank (puffs ~1.15 radius apart, pushed out
  a quarter radius, size swelling along the edge) + a smaller inner row for a scalloped rim + corner puffs.
- "some structures ... are redundant": tools/sketchlevel.js `prune`: structures the final sealed route never touches taken
  out (6: blocks 58, 128-129, 420-437, 522, 543, 706). "no ends" not found yet (asked for marks).
- 43k objects, 88 presses. Workbench 20261215T001042. Not in GD.
- v32 (his marks on v31: "those blocks on end" at 12.3 s, "dont know what happens in this gameplay its wierd" at 58.37 s):
  what a world holds between the press that leaves it and its leap was still drawn, though never played there. On the
  way in, it sat frozen under the world's own resumed part (a stair of blocks running into it). On the jump out at 58 s,
  it showed the orb and gravity portal you never see used. Now taken out. Open: at 58.4 s the landing back in red is on
  the step right under the green window's bottom edge.
- v33 (his "the spider is broken again... i asked to check it like 8th time / and the gameplay issues not fixed"). Two root
  causes, both now checked by a tool:
  - The drawn spider kept the 180 deg the leap turned the whole avatar, and each gravity flip turned the spider shape about
    its first object (the eye): legs up on floors, down under ceilings. Now every avatar has a hidden centre dot (G.avc,
    group 70+k); the leap / air spins turn only the cube shape about it, and the spider turns 180 about it at each flip.
  - The sketch route let a spider TELEPORT past the hidden seal spikes onto GD's ground and flip back 50 ms later (40.37,
    42.25 s): a flicker, and ground play. tools/sketchlevel.js seals now also spike the landing surfaces (GD floor / band
    floor under every column, the band roof over it). lib/pathroute.js plans no two presses under 80 ms (`minGap`, 19
    ticks): the ball's flip + orb 33 ms apart at 17.02 s ("dont think i need to click here").
  - tools/avatarsync.js <level> (sidecar <level>.avsync.json from rgbdream): each world's avatar on its play's floor, spider
    legs on its gravity side, cube flat when grounded, no double taps under 80 ms. Exit 1 on any BAD. Run after every build.
  - The start: until the frame locks (x 330, GD's camera parked before ~0.8 s) nothing can be drawn in place, so you ran on
    nothing at the horizon ("non red block on the start", "levels not on the ground"). Now a black cover locked to your x
    fades out 0.75-1.06 s: the first thing seen standing is the red world's platform.
  - GENERATOR_ISSUES g165.
- v34 (his 12-15 notes: "all the transitions out and in the dreams in the cube mode", "the spider is broken in the viewer",
  "spikes ... some kind of color according to the section"; marks 17.38 "the double click looks impossible", 40.4 "this
  yellow orb makes no sense in the spider"):
  - Every leap (red->green, green->blue, blue->green, green->red) is a cube jump now: the ball / spider portal stamp moves
    onto the box you land on (landing x + 60), the sketch is refitted, up to 3 rounds (`--modeleap` = the old way). Each
    leap: 0.43 s of air, cube to cube.
  - The spider's odd hop at 38.6-39.2 s was his yellow orb flipping it off the ceiling (vy -6.3): yellow orbs between a
    spider portal and the next non-spider portal are taken out (a yellow orb makes no sense to a spider).
  - Presses at least 40 ticks apart (`--mingap`, 167 ms; pathroute minGap): the ball's 17.0 s double click is gone.
  - Spikes tinted per world (red / green / blue), not near-white.
  - Main's lib/vfx.js now starts a 1346 rotate 2 ticks late (GD's lag); rgbdream fires its spins ROT_LAG = 2 ticks early so
    the cube lands flat (avatarsync all ok).
  - tools/wbshots.js `--zoom Z --shift dx,dy`: close-ups round the player (how the spider was checked).
  - Open: 58.4 s landing under the green window edge (moved since), 21.65 s camera needs the workbench republish.
- v35 (his mark "off" at 45.06 s): the blue spider pressed at 44.77 s before the platform above began, floated up 0.29 s and
  caught the platform's corner. A spider press is a teleport, so: lib/pathroute.js prices a spider press that does not land at
  once (o.spiderFall, 1e5), and tools/sketchlevel.js `spiderReach` lengthens the box across back to the flip column where no
  route avoids it (here the box at blocks 456+, 5 blocks). tools/avatarsync.js checks "spider flips land at once".

## RGB dream v36 (2026-12-15 evening, his marks at 8.5 / 10.8 s)

- **The jump into green lands on Ichor's drop** (his card pick "On the drop (song 24.8 s)"): the song start comes from the
  FIRST dive alone (kA13 13.6008; it was the mean of both dives, which left the first ~0.4 s early). The second dive now lands
  at song 50.26 s, on the beat two after the 49.44 hit (the sketch's distance between the dives is 0.8 s longer than the song's).
- **Glowing structures** (his "very weak deco structures, need some life. glow. blur. blend"): a soft 1293 strip rising off
  every open top edge and a fainter one under every open bottom edge, on a blending glow channel per world (CH.glow 883-885,
  opacity 0.6, the colour triggers carry key 17 so it keeps blending); it washes with its world when frozen. No beat pulses.
- **No dive portals in the dreams**: since v34 a cube leap's mode portal stands on the box it lands on, so it was drawn just past
  the landing (the red ball-portal ring at 11.6-13 s). Mode and gravity portals from 450 units before a leap's press to 480
  after its landing are machinery now and not drawn.
- Viewer (lib/scene.js + tools/workbench_page.html, republished 19:02 UTC): the camera and the trigger-driven deco are drawn
  between ticks too, so they glide with the drawn player (his "not smooth compared to the real game").
- Open: his "still some open structures" at 10.76 s (asked him to point at one).

## RGB dream v37 (2026-12-15 night, his notes after v36)

- **Both dives on their hits again** (his "now the part is off when we enter the blue dream ... fix by moving parts of the level
  forward"): the first dive stays on Ichor's drop (song 24.83), and the green world plays 0.77 s shorter, so the second lands
  at 49.49 (hit 49.44). One block column comes out of each of 8 plain walks on a box (rgbdream `--cuts`, checked: grounded,
  no press near, only the box there). The cut is made in the FITTED layout with the inputs moved 30 units earlier. Cutting the
  sketch itself moved the fit's choices and his spider stopped clearing. The fraction of a tick per cut tipped one tight spot
  at block 692, which seedsolve repairs from his own presses (2 repairs).
- **Spider portal drawn again**: the v36 "no dive portals" rule is now opt-in (`--hideportals`).
- **Spider hole**: the 2-block hole after his yellow orb is 2 blocks wider and the orb stays. The v34 rule keeps a spider
  yellow orb that sits right before a hole of 2+ blocks.
- **His spider spikes are back**: tools/sketchlevel.js prune no longer takes out a structure that carries his spikes. The low
  box at blocks 420-439 with his 3 spike groups had been pruned as "never touched".
- **Jump out**: the window you leave slides out of the view to the left as you land (0.9 s, eased in) while it melts. It had
  sat over the outer world's next platforms for ~2 s (his "I just can't see the gameplay for a few seconds").
- **Ending**: the route hopped along his last plain box (following his path's wiggle), then ran off the runway into the pit.
  Now the play ends when you land on his last box: no presses after it, a 0.5 s walk, and the level ends with the box still
  under you (the box runs 8 blocks past the end). 72.2 s, was 75.

## RGB dream v38 (2026-12-15 22:00, his 40.5 s mark "it skips the gameplay ... THE INTENDED WAY OF THE LAYOUT MUST BE THE ONE")
- Cause: the route rode ON TOP of his spider tunnel (sketch blocks 408-426) while his path ran inside it, 4 rows off. The
  height cost alone let it through, and the v34 removal of his yellow orb at sketch 12167 had closed the only way in.
- The orb could not take the spider in anyway (it jumps down, then gravity pulls it back up before the mouth). Planned
  instead: the tunnel floor runs back under his drop (to sketch 12150), the spider flips down onto it, walks in, flips over
  his floor spikes, under his hanging spikes and out, as drawn. The orb is taken out (tools/rgbdream.js `tunnelAfter`).
- By design from now on: lib/pathroute.js `follow` gets `walls` (a structure wholly between the route and his line), and such a
  frame costs `wrongSide` (3000); tools/sketchlevel.js passes the level's cells. lib/pathroute.js `wrongSide()` checks the
  finished run, and rgbdream STOPS the build when the route leaves his way (`--offway` = only warn).

## NEXT: the warp shader lab (his pick 2026-12-15 22:20: "Shader lab, then pick")
His ask (2026-12-15 22:03): "something more warping in the level ... I want the dreams just not to be completely the same
static gameplay ... change the view that it's still playable, but ... looks a bit more warped ... not just straight lines ...
It's still geometry dash in that feel and gameplay." Plan: a short GD lab (tools/warplab.js -> GDLM warp lab) with one
station per GD 2.2 shader trigger inside a drawn dream window: bulge, pinch, lens circle, a shock wave at a dive, radial blur
(and maybe chromatic). Ids are in the 2904-2925 range (tools/objopt.js lists them; tools/decostudy.js names them Sh_*); read
their keys from rated 2.2 levels or a trusted source before writing them, never guessed. The viewer cannot draw shaders: the
lab is judged in GD (laptop RC, his go for the install/run), with probe screenshots. Then he picks; the pick goes into
rgbdream per dream (deeper dream = stronger warp), gameplay untouched.
State at hand-off: v38 on branch claude/project-thread-ovj4tr (PR 678 open, merge only on his word), workbench version
20261215T201415__rgbdream. All his RGB marks answered.

## v39 (2026-12-15): the start fixed, a light warp in the dreams

- His GD run of v38 on the laptop: "the cube is spinning in the start", "it spins if i dont clck anything? and died
  instantly on attempt 2". Cause: the spawn group (kA36) was 60, which is also `G.avm(0,0)`, the outer avatar's cube
  shape that 1346 rotate / 1007 alpha triggers act on, so GD spawned the player on a spinning avatar piece. Now the
  spawn group is 9990 (rgbdream SPAWN_G and sketchlevel `spawnGroup`), the marker 3801 alone in it. Check:
  tools/startcheck.js SPAWNGROUP (one 38xx marker alone in the group, no trigger acting on it); the sweep of every level
  found only RGB.
- Warp (his warp-lab verdict, knowledge/shaders.md "GD run"): green dream bulge 0.3 (r 400) + chromatic 1, blue dream
  bulge 0.5 + chromatic 1.5, a soft shock wave (strength 2) on each landing, faded back to none on the way home (2.5 s).
  `--warp 0` = off. Only GD draws shaders: judge it in the game.
- Planned route clears (73.8 s, 79 presses); no press dies at 3.8 s on the first spikes; startcheck / avatarsync ok.

## v40 (2026-12-15): the cube spins only when you jump; the warp a whisper

His laptop run of v39: "still the bugged version where it spins on the start" and "the wrapiing is way too strong".
- The real cause was not the spawn group (v39 fixed that one too). Every spin of the drawn cube was a rotate (1346) fired by
  x where the ROUTE leaves the ground. With no click the real player stays on the floor, but the avatar still spun at the
  first planned jump (x 353, 0.1 s after the locks). Now a jump's spin is fired by the jump: a hidden 15 x 30 collision
  block (1816, ids 1001+) sits up in the arc, out of reach of a player on the ground, and spawns that spin (groups 4000+,
  once an attempt). A fall (no press) keeps its x spin. 53 jump spins are gated this way. The builder also checks that
  no block lies where the route was in the 1 s before its jump: a held re-jump starts where the last jump lands, and a
  wide block there spun the cube twice at once (avatarsync caught it: 35 deg off on the ground at 2.5 s).
- Checks: with no press the cube stays flat until it dies on the first spikes (3.83 s); the route clears (73.8 s);
  startcheck and avatarsync pass. NOT CAUGHT BY A TOOL YET: a check that plays the level with no presses and random taps
  and wants the avatar flat whenever the player is on the ground (avatarsync only plays the route).
- Warp about a quarter of v39: bulge 0.08 / 0.12 (r 350), chroma 0.3 / 0.45, shock wave 0.3.

## v41 (2026-12-17): polish round 1, self-judged from viewer frames

His 12-17 ask: iterate without him, judge many frames first, local clean fixes allowed. v40 rendered at ~40 moments
(tools/wbshots.js, scratch probes of what sits where at a time); found and fixed:
- A frozen world's orb / pad / portal copies (ids 36, 84, 35, 10-12, 47, 1331 ...) drew OVER the next dream's window: they
  are on another sprite sheet than the window plates, so key 25 cannot put them under (knowledge/layers.md rule 2), in GD
  as in the viewer. They now carry group icon(k) (120 + k) and fade out (0.3 s) while you are in a deeper dream, back on
  the way out. Nothing in a frozen picture is played, so they are not missed.
- A big dark-green disc in the green dream: the bgart "hills" row (channel bd(1, 2)) is drawn as big circles meant to sit
  in a ground strip; with no ground (v29, his "no ground") each hill showed as a bare disc. Hills left out when the level is
  built from his sketch.
- A button held from the start died at 0.09 s on the hidden seal: the over seal sat 2 rows over his drawn path, which a
  plain cube jump on a flat stretch reaches. tools/sketchlevel.js now keeps 3 rows clear over the play (`sealOver`, default
  max(sealClear, 3)); the under seal stays at 2. Held 0.2 s now lives; held 0.5 s jumps into his own drawn spikes at x 162
  (his hazard, kept). The fresh sketch fit moved 12 of his boxes a row to clear, as v40's did (11-13), none of his orbs.
- Checks: avatarsync and startcheck pass, the route clears (77 presses, 74.3 s, dives land 24.83 / 49.49 on the hits).
- Seen and left: the viewer's route trail does not sit on the drawn worlds (they ride the camera's y, the trail is the real
  run's): a viewer matter. tests/sketchlevel.js fails on main too ("spawn group in the header"), not from this change.
- v41b: the blue dream's city rows a step out of the sky (backdrop factor 0.62, was 0.4) and its windows lit near white;
  the city now reads. Still flat: the band under the city's base in the blue window.
- Open for round 2: the blue dream is still sparse (small spider, few lights), the red return (60-72 s) has his orb rows
  in open air with no scenery near the play.

## v42 / v43: fair in real GD before he plays (2026-12-18)

His v41 laptop run ("why am I playing this? just play"): uneven jumps, an impossible green orb, a broken spider.
- **GD run 1 (v42, PC probe, his go):** the spider (35.5-45.5 s) and the leaps at 10.80 / 35.46 / 45.51 s match the sim
  tick for tick. The spider "broken" was human timing (a 25 ms double flip) plus the tiny drawn avatar, not the physics.
  It died at 51.99 s: the sim let a flipped ball tap ~10 ticks after leaving a ceiling ledge, GD did not
  (PHYSICS.md "Second GD replay", OPEN). rgbdream now builds with GDLM_BALLCOYOTE=0 (`--coyote` = old).
- **v43 fair pass** (tools/rgbdream.js, cached by layout + route + code): transitions.js grace, then tools/slackfix.js gives every
  press >= 100 ms (hazard out, seal run moved, a 1-6 cell step raised to meet the box ahead, a gravity portal nudged / made
  taller; his orbs never move), a button held from the first frame moves the seal run it dies on, and a transition still
  without grace gets its portal 1-3 blocks earlier. Results: 51.56 s 0 -> 200 ms, 39.63 s spider 25 -> 200, 10.80 s 42 -> 229,
  57.61 s orb 58 -> 129 (the gravity portal after it, not the orb), 29.64 s gravity portal 30 units earlier.
- Open: 48.19 s cube -> ball, held through the portal flips into the over seal (a tap 0.275 s in too); GD run 2 (full clear
  + early / late presses at the hard spots); the look (visible spikes, trail, ball / spider that read as GD's, deco).
- **GD run 2 (v43, 18 attempts: route + the 12 tightest presses moved up to 40 ms):** the 3 attempts the sim said die
  died on the sim's tick; the other 15 all died at 64.00 s on a hanging spike: an upside-down cube 6 ticks off a ceiling
  edge did not jump in GD (the sim's upside-down coyote did). Every early / late press before it passed in GD. Ball gap at
  18.45 s (<= 17.5 units, back by 18.92 s) as in run 1. v44: rgbdream moves any cube / ball press made in the air just off a
  surface back onto the surface (63.92 s: 8 ticks); PHYSICS.md open note on the cube coyote too.
- **GD run 3 (v44, 9 attempts): the full route CLEARS in GD (76.07 s)**, and the tightest presses moved up to 40 ms early / late
  (spider 45.03, ball 49.41 / 52.00 / 57.61, cube 60.63) clear too; the one the sim said dies died on its tick. Only gaps:
  the ball at 18.45 s (<= 17.5 units, back by 18.92) and one-tick spider teleport frames. Next: the look.
- **v45 (deco only, gameplay = v44):** spikes drawn white-hot with a dark rim and the world's colour as the core (his
  "spikes almost invisible"). STATE for the next thread: v44/v45 gameplay is proven fair in GD (runs 1-3, PC probe; files
  in the PC's local\xfer\rgb_v4*_run\). Open: 48.19 s holding through the ball portal flips into the over seal (kept as a
  soft exception: a fresh flip has no roof there); the look -- a trail, a ball and spider that read as GD's, stronger deco
  and outlines, prettier dream clouds; push protection on the level files (they stay out of git until he answers).
  Rerun GD after any gameplay change: tools/rgbdream.js, then /tmp-style runs file (route + tightest presses +-40 ms,
  the probe `runs` format) through the PC's Remote Control session (his standing go 12-18, one run at a time with GLUNGUS).

## v46 (2026-12-18): avatars like GD's, a trail, bold spikes, and the 48.2 s hold fixed
- **Look:** cube from his icon (concentric squares), ball = an 8-tooth sawblade with a cyan star, spider with hooked
  two-segment legs (black bar + lime bar, knee discs) and a slanted head. The spider's flip is two drawings toggled by
  alpha (standing in avm(k,2), hanging in G.spf(k) = 125+k), not a 180 rotate, so it swaps on the gravity tick
  (avatarsync checks alpha by gravity). A lime square trail (2065 emitter per avatar, `--trail 0` = off). Spikes: bolder
  shard shapes per world with a near-white rim, near-black body and a world-coloured core. Platform tops: one 1293 strip per
  run of open tops (per-block strips read as teeth). Scenery a step back (BGF 0.6). Group registry now holds cover / spf /
  avc (a literal 76 had collided with the spider group: black screen at 39-41 s).
- **GD run 4 (v46h, 16 runs, PC):** route clears; every +-40 ms death the sim predicts happened on its tick; 18.46 s +40
  lives in GD but dies in the sim (the sim is stricter at the roof spike, x 5766). A jump held 48.0-48.6 s through the ball
  portal died at 48.69 s as the sim said: the held flip rises into the over seal before his roof starts (x 15225).
- **v46k fix:** the fairness pass, after the portal nudges fail, puts a short lip of blocks over the entry (here 3 blocks
  at y 315, x 15135-15195, one row under his roof), kept only when the route clears and the transition gets its 0.5 s of
  grace. His boxes are not moved. Sim: hold 48-49 s clears; 48-48.6 dies 0.9 s later under his roof (past the grace).
- **Probe notes:** the probe `runs` batch stops at the first attempt that clears, so the RC plays each run in its own GD
  launch. A watched log of this level is ~2.3 GB, more than `probe.js result` can read (Node's 512 MB string limit): use a
  light watch or no watch. `tools/fairruns.js <level> --at t,.. --ms 40 --hold a-b,.. --watch probe.json --out runs.json`
  builds the run list with the sim's verdict per run.

### v46k GD run 5 (2026-12-18, PC, 17 launches)
12 clear / 5 die; 16 of 17 as the sim said. Route clears. Hold 48-48.6 s now lives past the 48.2 s ball entry (lip works)
and dies at 49.08 s (x 15286) on the sim's tick; hold 48-49 s clears. The four -/+40 ms deaths (49.67, 52.43, 57.77,
61.23 s) die on the sim's tick. Only mismatch, as on v46: 18.46 s press +40 ms lives in GD, the sim dies on the spike at
x 5766 (sim stricter there; open). Results: OneDrive local/xfer/rgb_v46k_run/ (result.txt, probe_diff_per_run.txt, shots).

## v46l + his 12-18 evening call notes (the v47 plan; NEXT THREAD STARTS HERE)
v46l (on the branch, same gameplay as v46k): the trail was there in GD but weak (PC shots: 5-10 dim lime specks, lost on
the green world; the workbench viewer draws no 2065 particles at all, so he saw none). Now two emitters per avatar: squares
white -> lime, 120/s, size 7, 0.5 s; and a soft glow streak (texture 25, 360/s). Not seen in GD yet.
His notes (voice, 2026-12-18 ~21:50 UTC), to do in order:
1. Ball / spider must never live on the roof or the ground: "we should just die". The seal (sketchlevel `seal`) still lets
   the route ride band edges in places (build log "band edge ridden N ticks"); the solver takes weird paths. Make every band
   edge a seal in ball / spider stretches and check the route never rides one (fail the build if it does).
2. Unfinished structures: "in the spider and the ball, half of the structures don't have the proper edge ... the same
   inline like the rest". Every structure (ball / spider worlds too) gets the closed edge + inline (tools/outline.js loops).
3. Structures and spikes must stand out from the same-colour background: 3D depth (like structdeco depth), more vibrant,
   a bigger movement effect ON the structures themselves (not only the motif wave).
4. Clouds less symmetric / balanced (vary sizes, spacing, heights).
5. Soft view effects inside the dreams (gentle shader / camera touches, knowledge/shaders.md; nothing drastic).
6. "Jumping into the spider, into the green dream ... looks very awkward ... let's remove that" -- asked him which jump
   (thread message 2026-12-18 ~21:53 UTC); not answered yet.
Then: self-check frames, a PC GD run (his standing go for PC runs is saved on the PC since 12-18), short report.

## v47 (2026-12-18 evening, his call notes 1-7)
- **Smooth ball entry (his 7):** the 48.2 s cube -> ball portal no longer needs a jump up. A ball / spider portal that is
  not a dive and not on a box goes onto the next box, and that box is brought down level with the one before it when
  they differ by 2-50 units (here 12 units down, sketch x 14941-15084). One flat floor at y 90, portal at y 120.
- **Never on the roof or ground (his 2):** tools/sketchlevel.js puts a hidden "face seal" spike (group 61) on every top /
  bottom face of his boxes the route does not use (714 here), then drops the ones near a death until the route clears.
  `L.bandRides` is counted on the final route. **`tools/bandride.js <level> [--route r]`** lists route stretches on the
  ground / band floor / band roof and exits 1 on any: v47 rides 0 ticks.
- **Closed edges (his 3):** where a window cuts a structure, a cap inline (own group per cut, shown only while the
  neighbour column is hidden) closes it with the same edge as the rest (859 caps). Clip fades 0.08 s (`--clipfade`), so no
  half-faded ghost columns at the window edges.
- **Stand out (his 4):** a 3D side face on every block / slope (`--depth3d 7`, channel 905+k), brighter edges (25% toward
  white), a light sheen sweeping the edges every 8 beats in live dreams (`--sheen 0` = off).
- **Clouds (his 5):** puffs with random billows, uneven sides (top heavier), random spacing and corner sizes.
- **Soft view (his 6):** a slow camera lean inside the green (1.2 deg) and blue (2 deg) dreams, alternating every 16 beats,
  back to 0 before each leap (`--sway 0` = off).
- Trail (his 1): v46l's two emitters kept; still to see in GD (the workbench draws no 2065).
- Checks: 49.5k objects, 74.3 s, 78 presses, avatarsync ok, offroute 0 OFF at 2.5 rows; the old warnings at 16.78 s
  (a ball press 18 ticks off the edge) and the start-floor lock note remain. Workbench 20261218T223226.

### v47 GD run (2026-12-18, PC, 17 fairness runs)
- 14 of 17 match the sim. The route clears; the -/+40 ms deaths at 49.67 / 52.43 / 57.77 / 61.23 s die on the same tick in GD.
- Run 4 (18.46 s press +40 ms): GD lives, sim dies on the spike at x 5766 (as v46 / v46k; the sim is stricter there).
- The holds through the flat ball entry meet one spike (tick 11797, 49.15 s, x ~15313) with opposite results in GD and sim:
  it is decided by under a tick. NEXT: move it so a held entry is clearly safe or clearly dead.
- Run 0 shots: the trail shows in all three worlds; 3D side faces visible; cut edges closed. Camera lean needs a video.
  From 22 s the capture filled only the top-left 70% of the frame (likely the capture under the zoomed-out camera, unchecked).
- Files: OneDrive local/xfer/rgb_v47_run/ (result.txt, probe_diff_per_run.txt, shots/).

## v48 (2026-12-19): the window cut, the spider portal, uneven clouds

His notes 12-19: "some of the blocks disappear ... some of them don't end", "the spider portal disappears after I enter it",
"the clouds are still spread way too uniformly ... in all dreams".
- It was the level, not the viewer: GD's probe frames (they come vertically flipped) show the same picture as the viewer.
- Cause: each clip column had its own half-width (v47 capped them at 40 while blocks measure 45-52), so the columns of one
  structure came in and out of the window out of order, each closed by its caps as a hollow box. Now one half-width per
  world (the median column), caps and glow strips left out of it; only a column over twice that (a lone wide piece) keeps
  its own. Columns also stay `TUCK` = 12 units further under the cloud bank, so the spider portal copy behind the player
  is kept a moment longer.
- Clouds: 3-4 billows per edge (top heavy), puff sizes that jump, clumps pushed inward; no even rows.
- Checks: avatarsync ok, bandride 0, offroute 0 OFF of 604; gameplay unchanged. `HWDUMP=1` prints the clip widths.
- Open: GD run of v48 on the PC; the knife-edge spike after the 49.15 s ball entry.

## v49 (2026-12-19 evening): calm after the jumps out, no lone blocks, a ball that rolls
His 12-19 notes: "when you exit one of the dreams, you just don't see the gameplay. You need to jump immediately ... in the
exits it looks bad"; "the ball was not spinning"; "structures in the spider ... like some unconnected structure".
- Exits: the route hopped along his flat box right after landing out of blue (a press 0.01 s after the 45.94 s landing, then
  hops at 47.3 / 47.8 / 48.2): his line is drawn a little above the box, so hopping cost less than walking. A calm pass drops
  each press in the first `--calm 2.5,1` s after a jump-out landing while the whole route still clears (rgbdream.js "calm").
  Now the first press after landing is 46.46 s (the spikes need it). The window you leave slides out from a quarter into the
  leap (was: at the landing), so the box you land on is in view. A groundSlack in lib/pathroute.js was tried first: it
  changed the whole sketch fit and broke the route; do not.
- Ball: his icon has 8 teeth, so the 1190 deg/s spin strobed (looked still). `--balldps 540`.
- Lone blocks: where a window's edge cut a box to its last block, that block stood alone, closed by its caps. A box's end
  block now shows only while its neighbour in the box does (a `_need` cap group), so boxes leave and come in two blocks wide.
- Checks: clears, on his drawn path's side everywhere, avatarsync ok, bandride 0, offroute 0 of 604.

## STATE 2026-12-20 (thread "Make RGB dream structures stand out" handed off)
- v49 (branch claude/project-thread-v70wwk, 2a017300): calm after jump-outs (`--calm 2.5,1`), ball spin 540 deg/s
  (`--balldps`), `_need` caps so lone end blocks at a window edge hide with their neighbour. PC GD run 12-19: cleared first
  try, game = sim. Workbench row 20261219T193204.
- 12-20, the "no upside-down coyote with Fix Gravity Bug on" rule (PR 814): rebuilt with it, the planned presses come out
  byte for byte the same as v49 and routecheck says saved + planned clear. The 70.4% death routecheck reported on main was
  main's OLD v40 copy of this level (main never got the v49 .gdlvl: GitHub push protection flagged the file once).
- Open: faint one-block edge stubs in the blue window at 42-43 s (PC frames OneDrive local/xfer/rgb_v49/), the press
  0.5 s after the first jump-out (the spikes need it), the knife-edge spike after the 49.15 s ball entry, the diagonal
  spider step at blocks 441-449 (his sketch).

## The RGB dream with the real player (2026-12-22): the way on from v52

Evgeni played v52 in GD on his laptop: the cube does not spin on the first jumps ("looks like fake GD"), walking into the ball or
spider portal on the floor shows a mode he is not in ("what I'm seeing is a lie on the screen"), off the path "it just all glitched
out". **Root cause:** v14-v52 hide the real player (1612) and draw one that replays the planned route. Any other press makes the
picture lie; no patch fixes that. His pick (A): redo it with the real player, "much prettier", "much more thematic", play "slightly
more interesting in those doors ... along the whole path, adding a bit more here and there".

- **Built by** `node tools/rgbreal.js` (~10 s; `--play` = the play layer and its checks only) -> `levels/lab/gdlm_rgb_real.gdlvl`,
  GD name "RGB Dream". Play data: `specs/rgbreal.play.json` (his sketch as v52 played it: blocks, face spikes, orbs, portals, route).
- **Nothing about the player is drawn.** GD's icon, real portals and orbs, one level left to right: red volcano -> green forest ->
  blue deep sea -> forest -> volcano -> a last gate into the forest. The recursion is scenery: each gate is a hole in a cloud bank
  showing the next world, with a smaller gate inside it; small dreams float behind the play.
- **Moves are only ADDED** (`MOVES`, 19 presses, on half / quarter beats); his boxes, orbs, path and presses never move. Portals may
  (`STAND`: dropped to where a player on the floor also takes them). Gates at 11.12 / 35.84 / 46.82 / 59.79 / 74.35 s.
- **Look:** `tools/islandkit.js` (islands, hazards, sea / roof, gates, plants, jellyfish, volcanoes; 16 channels a world). The play
  objects are hidden; what is drawn is exactly where you land or die.
- **Off the path you die, quickly and visibly.** Killers sit just past every band's floor and roof, two rows deep: a floor-0 band let
  the spider run under a single row to the end.
- **The ending:** GD ends 35 units past the last object, triggers included, so the first build's player ran off the last platform.
  `tuckEnd` stores what stands past the end to the left and moves it in at load; `tools/endfall.js` checks it on any level.
- **Checks:** route clears (91 presses), offroute 0 of 608, bandride 0, portalpass 0, portalskip ok, endfall ok, press windows 96 ms+.
  Known and small: at the 36.29 s spider portal a player who holds lives 0.48 s, not 0.5; 6 presses can be left out; two slides skip
  3 presses (38.7 s spider, 51.6 s ball). 38.1k objects.
- **GD check:** `levels/lab/gdlm_rgb_real.probe.json` = the route, all presses 17 / 33 ms early / late, and running into each mode
  portal with no press (what broke v52), each with the sim's own end to compare.
- **GD run (PC, 2026-12-22, f3af42cd, 11 runs):** the route clears; the path stays within 0.10 units of the sim (a one-tick difference at
  each spider teleport), GD's end animation takes over at 75.4 s (x 23497), complete at 76.43 s. All 10 off-route runs die on the sim's
  tick: all presses 17 ms early 1245, 17 late 6834, 33 early 921, 33 late 2309; no press before a mode portal: dead 0.6-1.4 s after it,
  the icon in the portal's own mode (what v52 got wrong). 20 GD frames looked at: worlds, gates, spin, modes and the sign as in the viewer.
- **Shifting EVERY press 17 ms kills, yet no press is tight:** each press has 96-404 ms once the next ones may answer it
  (`node tools/windows.js`); the saved plan just has some presses near an edge (6.38, 26.39, 27.92, 51.56, 63.88 s), so a shifted plan
  falls there. A player's window is the fairness number, the shift runs only compare GD with the sim.

## v52 (2026-12-21): no shock wave on the landings

- **The torn picture at 46.5 s was the landing's shock wave (2905).** Four versions in GD on the PC, only the shaders changed
  (tools/warpvariants.js; sheets OneDrive local/xfer/rgb_warp_run/): strength 0.3 tears platforms and clouds along a front from
  46.12 to 46.92 s, 0.1 still tears at about a third of the size, without it every shot is clean, as clean as with no shaders at all.
- So all three landings lose it (x 3499, 11183, 14313; only the middle one was looked at in GD). The bulge and colour fringe stay.
  `--wave 0.3` puts it back.
- Same play as v51b (playsame.js: SAME on 15 input sets), so its GD fairness runs stand. The version run in GD ("off") has the same
  objects as v52; only the height of six shader triggers in the editor differs. rules.js "shock wave" flags it in any level now.
- Replayed on main's physics after PR 823 (slope launches, spider past a column, robot hover, held ball tap): the saved and planned routes
  still clear and avatarsync is ok, so nothing was rebuilt.

## v51 (2026-12-21): window columns cut in order

- **v50 GD run (PC, 20 runs):** the route clears in GD at 73.97 s (GD's own clock); 19 of 20 fairness runs end as the sim said,
  deaths on the same tick (holds through the 48.5 s ball entry too). The one miss: 18.46 s +40 ms, the sim dies on the spike at x 5766,
  GD lives (same as v46 / v47: the sim is too strict there).
- **What its frames showed at 42.5-43.1 s:** a lone block, a gap, then its platform at the window's edges; a spike left after its block.
  Cause: a play column shared its clip group with the near scenery standing in it (a wide piece made that column switch 20-80 units
  off its neighbours), and columns were measured from a grid 30 units right of the blocks (cut ~50 units inside the window on the right).
- **Fix (rgbdream.js emit / clipping):** play columns are their own clips keyed by the block's real column, centred on it, one half-width
  for every column with a block; scenery clips by itself; the red world (full screen) is never cut while in view; a cut-edge inline also
  looks at the column DRAWN beside it (a dream's two parts meet in the picture where it goes on after a deeper one).
- Same play as v50 (tools/playsame.js: SAME on 15 input sets), so the v50 fairness runs stand. 50,454 objects, 1785 of 1800 clip groups:
  a longer sketch needs the clip range moved.
- **v51 GD run (PC):** clears, 73.95 s; the blue window's edges are right in all 8 frames. It showed one new flaw, a glow strip past the
  green window's left clouds (a run's strip counted blocks v32 leaves undrawn, so nothing switched it off), and an old one, two studs
  overlapping where the green dream's two parts meet. **v51b** fixes both (strips end at undrawn columns; the overlapping block keeps
  its body, not its tile) and the build prints `!! a cap / strip with a column missing never switches` if it comes back.
- **v51b GD run (PC, ec375866):** clears, 73.95 s; the strip and the doubled studs are gone, the blue edges clean.
  Open, small: a passed portal draws over the cloud border for a moment (58.7 s; the same in v50: portals are on another sprite
  sheet), a tiny step in the platform's top outline at 47.5 s, the red start floor comes in only at ~1.07 s (X_LOCK).
- The ragged cut through the picture at 46.5 s in GD frames falls 0.56 s after the 45.94 s landing: most likely the landing's own
  shock wave (v39 warp). Confirmed in GD and taken out in v52.

## v50 (2026-12-21): the v49 open items
- **Faint edge stubs (blue window, 42-43 s):** a clip column faded over 0.08 s while already in view, so blocks at the window
  edges showed half-drawn with their spikes at full strength over them. Columns now switch at once (`--clipfade 0`, the
  default), tucked under the cloud bank. Frames at 41.8-43.2 s show no stubs.
- **Diagonal spider step (blocks 441-449):** his box at sketch x 13090-13337 is drawn a little tilted; read column by column it
  split into two rows touching at a corner. lib/sketchink.js readLayout now gives every column of one drawn shape the shape's
  median middle and height when its column middles spread under half a block (a drawn staircase stays per column). Other
  spots it evened out: cols 46, 462-463, 604-616, 750-751 (his last box is now one flat box, so the play ends 0.5 s after you
  land on it at 70.63 s; the level is 72.2 s, was 74.3).
- **49.15 s held ball entry:** the fairness pass ran before the calm pass, so the 48.48 s cube -> ball transition was never
  checked on the final route: a flip held from the portal died on his hanging spike at (15225, 315) 0.35 s in. The grace check
  now runs once more on the final route (rgbdream.js "v50"); that spike comes out. transitions.js: 17 transitions, 0 kills.
- Checks: route clears, his way on every structure, avatarsync ok, bandride 0, offroute 0 of 588, holdstart ok, 48.8k
  objects, 74 presses. Workbench 20261221T173444. Next: PC GD probe run (route + the +-40 ms fairness runs + the 48.5 s hold).
