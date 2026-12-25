# Effects: music-synced visual effects written into a level

Evgeni (2026-11-26): "i want to gain the controls, my imagination is not strong enough yet. from dancing blocks on the
screen, to small glows along the path with clouds around us to a dancing circle around us pulsing to the song".
So this is a toolkit of effects that any builder can call, and a gallery level that shows each one, labelled, so he
can see in the game what is possible and pick from it. Mainly for AUTO levels (AUTO.md): with no click, the player's
path is known in advance, so an effect can be timed to the player's exact position on a note, and the gameplay can be
hidden so only the effects show.

Owner: the effects thread (2026-11-26, "Build a visual effects toolkit for auto levels"). Works with the auto thread
(AUTO.md, the auto levels) and the deco-art thread (DECOART.md, tools/decofx.js: glow, front layer, set pieces).

## The pieces

- `tools/effects.js` -- the effects. `node tools/effects.js` lists them with their parameters.
- `tools/fxgallery.js` -- the gallery level `levels/lab/fx_gallery.gdlvl` ("GDLM fx gallery"), ~4 s to build.
- `tests/effects.js` -- the gallery clears with no press, the effects leave the run unchanged, every effect object is
  deco or a trigger, pads launch on their beat (~5 s).

## How to use it

```js
const FX = require("./effects.js");
const ctx = FX.context({ path, grid, notes });   // path: GD.run(world, []).path (zero-press run), grid {t0, period}, notes [{t, strength}]
objects.push(...FX.ring(ctx, { t0: 57, t1: 64.5 }));          // any effect: (ctx, {t0, t1, ...params}) -> objects
objects.push(...FX.clouds(ctx, { t0: 50, t1: 57, n: 4 }));
objects.push(...ctx.prelude());     // once: the groups the effects hide / toggle off from the first tick
header = ctx.header(header);        // once: the effects' colour channels (kS38)
```
`notes` from `require("./autobeat.js").musicOf(song).notes` (tools/impacts.js's committed song notes), `grid` from
`autobeat.loadGrid(song)`. `t0` / `t1` are level seconds. "At time t" always means at the x the player has at t in the
run (`ctx.xAt`), so pads, falls and speed portals are taken into account. `ctx.beats(t0, t1, every)`,
`ctx.notes(t0, t1, minStrength)`, `ctx.contacts(t0, t1)` (take-offs and landings) are there for new effects.

## The effects

| effect | triggers | what it does | params |
|---|---|---|---|
| `label` | lock to camera, alpha | text that stays on the screen for a section | text, sub, y |
| `fadeBlocks` | alpha | a checkerboard of squares, the halves trading places on every beat | cols, rows, every, lo, fade, rgb |
| `chase` | toggle | a row of lights, one of n groups on at a time, on every half beat | n, count, every, rgb |
| `dancers` | move (+ lock to camera) | n blocks hopping on every beat, one after the other (a wave); bigger on the bar | n, dy, stagger, up, down, rgb |
| `screenFrame` | lock to camera (mod 1 and 0.5) | a structure riding the screen + a far layer at half speed (depth) | rgb |
| `surge` | move on the hit | a lava wave rolls through behind the structures (2026-12-21; replaces gateShut / riseReveal / slabsFall at section changes, which with `screenFrame` are never picked any more) | palette |
| `contactFlash` | alpha, scale | a ring and a glow at every take-off and landing, growing and fading | rgb, size, secs |
| `hitLines` | alpha, move | a line flashes in on every strong note, slides, fades | minS, rgb, len |
| `pathGlow` | alpha | glow dots along the player's own path, lit as it passes, fading behind | every, rgb, linger |
| `clouds` | lock to player (x and y), move | clouds around the player, following it, bobbing on the beats | n, rgb, opacity |
| `ring` | lock to player, rotate, scale | a circle with orbiting dots around the player, turning, swelling on every beat, bigger on strong notes | r, dots, swell, spin, rgb |
| `fall` | move (exp in), rotate, alpha | shapes drop from the top on the beats (or notes), land ON the beat with a small bounce, fade (Evgeni: "something falling") | every, minS, rgb, size, spin |
| `beatFlash` | colour 899 | the background flashes on the beats and settles back | every, rgb, back, ch |
| `pulseFlash` | **pulse 1006 (untested)** | the same flash with pulse triggers | every, rgb, ch |
| `zoomPunch` | zoom 1913 | the camera punches in on the strongest notes | to, minS |
| `weather` | move, rotate, alpha, scale (+ lock to camera for sun / stars) | a section's weather: `kind` snow, rain, leaves, wind (streaks + leaves), embers (rising), sparkles (pop on the beat), sun (light shafts swelling on the bar + motes), stars (light up and twinkle); particles in batches on the beat grid, in parallax (`par`), one group a batch (Evgeni 2026-12-11, the rainbow level: "vibes according to that color feeling (sunny snowy windy ...)"). Not checked in GD yet | kind, every, n, rgb, rgb2, par, size, life |

Hidden gameplay: alpha never changes collision, so a pad (or block) at alpha 0 still works. The gallery's demo 5b hides
its pads that way (group 3990, set to alpha 0 from the first tick); only the contact flashes show where they are.

A section's own effects (typebuild, 2026-12-11): `brief.sections[i].fx` = a name, `{effect, ...options}` or a list of them;
the options go to the effect (e.g. `{"effect": "weather", "kind": "snow"}`), in place of the calm effect picked by the section's
kind. A per-section colour list: `brief.palette.hues` = one hue per section (blocks and sky in that hue; GDLM 113 rainbow road).

## Moments (2026-11-28)
One event on one strong beat at a section change, planned by the orchestrator (tools/moments.js, BUILDING.md "Transition
moments"): `gateShut`, `riseReveal`, `slabsFall`, `cameraBreath` ({t, y, size, hue}), and `skyTurn` (sky and ground change on the
beat). Their triggers carry group 991 so the judge can tell them from the section effects' beat triggers. Not yet seen in the
real game: the camera offset (1916) easing key 30 and the moves' bounce are from the trigger table, unchecked.

## The Effects tab in the catalogue (2026-11-28, `tools/fxtab.js`)

Evgeni: "give me one in strcutures after themes. where i can see on some small structure and play. and rate. and comment".
The lego catalogue's **Effects** tab (after Themes) has one folded card per effect of this file, each on the same small
auto structure (two pads, two pillars, 140 bpm, 8.5 s): ▶ plays it, the slider scrubs, a 0-10 rating (db `fxrating`) and a
note (db `fxnotes`, part `fx:<name>`) save as they change, one 📨 sends what is new, Claude answers in `claudestatus` with
part `fx:<name>`. The page plays the triggers with its own small interpreter (`tools/fxtab_page.js`: move with GD's easings,
lock to player / camera, alpha, toggle, rotate and scale about a centre group, colour, pulse, zoom, camera offset, shake):
a preview, GD is the truth. Built into the catalogue by `tools/designs.js page` (fx.json + fxtab.js); test `node tests/fxtab.js`.
His ratings should steer which effects builders use (not wired yet: like `tools/genrating.js` for the generators).

**On the blocks** (Evgeni 2026-11-28: "i also meant in effects, the thing we do on the blocks"): the theme cards' block light
styles (moving colors, moving colors along, rotating, pulse, slices, up and down, on the beat, on the jumps) are cards too, under their own
heading, lighting the structure's two ground rows and pillars in the fire colours. One copy of the styles: `tools/blockfx.js`
(`window.BlockFX`), shared by the Themes tab (designs.js) and this tab (fxtab.js); ratings and notes use the style's name as
the key, like the effects.

## The gallery level (`node tools/fxgallery.js`)

Electrodynamix, 76 s, no click. Flat ground; 15 yellow pads on beats (each moved by replays until the launch is on the
beat tick: all within 2 ms) where a demo wants movement. 16 beats a demo, each labelled on the screen:
intro, 1 ALPHA (fadeBlocks), 2 TOGGLE (chase), 3 MOVE (dancers), 4 LOCK TO CAMERA (screenFrame), 5 CONTACT FLASH,
5b HIDDEN PADS, 6 HIT LINES + ZOOM, 7 PATH GLOW + CLOUDS, 8 DANCING CIRCLE (ring), 9a COLOUR FLASH (899),
9b PULSE FLASH (1006, untested), then the beat ending (tools/beatend.js) and the Claude signature.
v1: 823 effect triggers, 108 groups, the zero-press run identical with and without the effects. v2 (the quality pass
below): 816 triggers, a hue per demo.

**The viewer is not the test.** lib/vfx.js draws alpha, move, lock to player, rotate, toggle and colour, but not the
scale trigger, lock to camera, or text in the cloud render; most of the gallery only shows in GD. GD is the real test:
`node tools/install.js levels/lab/fx_gallery.gdlvl` with the game closed, play it from My Levels.

## Rules
- Animated things with a ground or a flight path move by the level's objects, not by a lock to the player (Evgeni 2026-11-28: "animations should somewhat be together with the gameplay objects"): tools/grounded.js (runner / glide), DECOART.md "Creatures move by the level's objects".

- Deco only: effect objects are decoration (no hitbox) or triggers, and groups are only on effect objects (the one
  exception: hidden pads, alpha only). A move or toggle never touches gameplay; tests/effects.js checks.
- Trusted triggers first: alpha, move, rotate, scale, toggle, colour. Pulse only where labelled.
- Ranges: groups 2001-3999, colour channels 800-849 (signature 960+ / 976-996, decofx 1201+ / 950-957, blockart
  900-911, decoart 700-799 and groups 1101-1111).
- The screen: at 1x on the ground about 7.5 blocks show above the ground, 6.5 behind and 12 ahead of the player; keep
  screen-locked pieces inside x0 - 150 .. x0 + 350, y 0 .. 215 (x0 = the player's x when the lock starts).

## How rated levels move (the numbers the defaults follow)

Evgeni on v1 (2026-11-26): "the quality is still lacking but i see its infinite control pretty much over the view". So v2
measured the same 8 rated 2.2 levels (scratch study over local/community, median and p10-p90 per trigger) and retuned:
- **Easing** (move, 16k): none 25%, exponential out (12) 16%, back out (18) 11%, ease in-out (1) 9%, sine in-out (13) 9%,
  sine out (15) 5%. Scale and rotate the same top three. v1 used plain ease in / out (2, 3): rare there. Now hits are
  exponential out, settling is sine in-out, accents back out (`FX.E`).
- **Move**: 0.35 s (p10 0 .. p90 1.4), about a block (31 units; the p90 of 600 is screen-wide slides). v1 hopped 24-38
  units; now 15 (24 on a bar's first beat, with a 12 degree back-out wobble).
- **Rotate**: 15 degrees in 0.33 s typical; big spins are the p90 (240 degrees).
- **Scale**: by 1.25 in 0.25 s (p90 1 s). v1's ring swelled 1.3-1.6; now 1.15 (1.32 on the strongest notes).
- **Alpha**: in almost at once (median 0.04 s), out over up to 0.5 s; mostly to 0 or 1. Now every flash comes in at once
  and fades out over 0.3-0.4 s.
- **Pulse**: fade in 0, hold 0, fade out 0.2 (p90 0.7). The colour flash now does the same.
- **Density**: 35 motion triggers per screen (p10 15, p90 57). The gallery's sections run 8-50, the dancers ~80.
- **Colour**: v1 used pure white and full colours. Now each effect takes its colours from one hue (`FX.palette(hue)`:
  accent, warm, cool, a near-white tinted by the hue, soft, deep, bg), blending channels for glows, 0.35-0.85 opacity,
  and smaller shapes (dots 0.6-1.3, glow strips 1293 instead of dots on the dancers). The gallery gives each demo a hue.

**What popular 2.2 levels do, with numbers and recipes: knowledge/levels/popular_effects.md. Effects that answer the player (jump,
landing, orb, hold), a soft trail, lit hazards, thin lightning, portal doors: tools/fxkit.js.** (2026-12-23)

## Trigger keys

Checked on 8 rated 2.2 levels from the PC's local/community (2026-11-26), counted per key over 17k move, 5k rotate,
5k scale, 6k alpha, 12k toggle, 10k pulse, 1.6k spawn triggers:
- all: 51 target group, 10 duration, 30 easing, 85 easing rate (2), 36 "is trigger", 57 the trigger's own groups,
  62 spawn-triggered, 87 multi-trigger.
- move 901: 28 / 29 offset (units), 58 / 59 lock to player x / y, 141 / 142 lock to camera x / y, 143 / 144 the x / y
  mod (0.1 = a far layer), 100 move to target with 71 the target group.
- rotate 1346: 68 degrees, 69 whole turns, 71 centre group, 70 lock own rotation.
- scale 2067: 150 / 151 scale x / y, 71 centre group, 153 / 154 divide by the value (undo an earlier scale), 133 only
  move (not used).
- alpha 1007: 35 opacity. toggle 1049: 56 on. spawn 1268: 63 delay.
- pulse 1006: 7-9 rgb, 45 / 46 / 47 fade in / hold / fade out, 52 group (1) or channel (0), 48 HSV mode, 210 (on 87% of
  them, meaning unknown).

## Used in

- `tools/hellgate_ending.js` (HELLGATE.md): a whole animation from these triggers -- a stage locked to the player's x,
  pieces that fly in and land ON a beat (move, exponential in 11, started `secs` before the beat), a ring turned about a
  centre object that rides with the stage, alpha chases, colour 899 on the sky. Pattern for any no-gameplay scene.

## Camera and player triggers (the cinema lab, 2026-11-28)

**Options trigger 2899: hide ground / MG / attempt text -- CONFIRMED in GD** (depth lab v5, Evgeni's runs 2026-11-29 18:32):
one 2899 at x -2 with `161:1` (hide ground), `195:1` (hide MG), `532:1` (hide "Attempt N") -- the run starts black, no
ground band, no attempt text. Values: 1 = on, -1 = off, absent = no change (GD 2.2081 decompile, GameOptionsSetting). The
other keys by the decompile's field order, matched to the keys rated levels use (inferred, not yet seen in our game):
159 streak additive, 160 unlink dual gravity, 162 / 163 hide P1 / P2, 165 / 199 disable P1 / P2 controls, 573 + 574 edit
respawn time + seconds, 575 audio on death, 576 no death SFX. Triggers at x < 0 fire on load.

**The camera on the FIRST attempt is parked** (probe logs of the depth lab, 2026-11-29, 8 attempts): on the first attempt
after entering a level the camera stays at x 15 for ~0.65 s, then catches up; on every later attempt it starts at -209 and
moves at once. From 0.75 s (x ~ 240) both are the same (24.185). A lock-to-camera move (141 / 142) that fires earlier keeps
the offset it found, so on the first attempt the whole camera-locked scene sat ~193 units off: Evgeni, "the first attempt
is offscreen and dies, attempts after are on the gameplay". Rule: start a camera-locked scene (lock, fade-in, its moves) at
x >= 0.8 s of the level, or hold the view with a static camera (1914) on a group instead of a lock. Caught since
2026-11-29 by `tools/earlylock.js` (a 141 / 142 move trigger under 0.8 s; it found 9 levels, mostly the `clouds` effect at
x 93), and `T.lockCamera` in tools/effects.js now never fires before x 250. It bit again in Hellgate lives v6: the lives HUD,
locked at the lane's x 3, was off screen on every session's first attempt ("lives didnt show on 1st attempt").

**Checked in GD (GDLM 87 lives lab run 2, 2026-11-29, probe screenshots; PC local/labs/lives87_run2/):**
- Lock to camera (901, 141 / 142, 143 / 144 = 1) WORKS, and a group locked after a 2902 teleport keeps its place on the
  screen at the teleport's far end (a lock fired after the camera is moving: see the first-attempt rule above).
- Time warp 1935 (120 = 0.1) in a group toggled on only for a respawn: the game runs at 0.1x until the 1935 with 120 = 1,
  ~2.4 s real for 75 units at 1x, as the sim (lib/physics.js warpAt honours a warp's toggled-off groups since that day).
- A 2902 / 2064 faded to alpha 0 (1007, 35 = 0, 10 = 0) still teleports; nothing of it is seen. Key 135 alone does not
  hide them (the tower thread, GDLM 86 v3).
- Text (914) and counters (1615) on top layer 24 = 9, z 60 show over the deco.
- **A forward 2902 teleport FIRES every x trigger it jumps over** (the lives lab's later runs, 2026-11-29: a show-player 1613
  and the checkpoint burst between the lane and the exit fired at once on the respawn, so the countdown ran with the cube
  visible). So anything a teleport must not set off lies behind its exit or is touch / spawn fired, or sits in a group
  that is off then. (Walking past an x trigger AGAIN after a teleport back does not re-fire it: knowledge/section_types.md
  "Tower climb", GDLM 85.) The sim does not fire the skipped ones yet.

Read from 583 rated levels (numbers only); every one of them writes 10 = seconds, 30 = easing, 85 = 2. Easing 30: 0 none,
1-3 ease (in-out / in / out), 4-6 elastic, 7-9 bounce, 10-12 exponential, 13-15 sine, 16-18 back.

**Checked in GD (GDLM 84 tower lab, 2026-11-29):** a static camera (1914, key 71) eases to its target group over key 10 and stays. Moving the target object later with move triggers does NOT move the view (the object moved +150 three times, the view held). To pan again, fire another 1914 aimed at another object (tools/towergen.js `cameraObjs`): checked in run 2, each one eases over key 10 as the first did.

| id | what | keys | helper in tools/effects.js |
|---|---|---|---|
| 1913 | zoom | 371 zoom | `T.zoomE(x, to, secs, ease)` |
| 2015 | camera rotate | 68 degrees; 70 = 1 rotate BY (else TO); 394 snap? | `T.camRotate(x, deg, secs, {ease, add})` |
| 1916 | camera offset | 28 dx, 29 dy; 101 axis (1 x only, 2 y only) | `T.camOffset(x, dx, dy, secs, ease)` |
| 1914 | static camera | 71 centre group; 10 time; 30 easing; 212 follow (probably; 213 is on nearly all) | GDLM 84 (holds, one per pan); the viewer draws it since 2026-11-29 (lib/vfx.js `static`) |
| 1520 | shake | 75 strength, 10 seconds | `T.shake(x, strength, secs)` |
| 1612 / 1613 | hide / show player | none | `T.hidePlayer(x)`, `T.showPlayer(x)` |
| 32 / 33 | ghost trail on / off | none | `T.trailOn(x)`, `T.trailOff(x)` |
| 2065 | particles | everything packed in key 145 | not yet |

Recipes: a continuous spin = 2015 with 68 360, 70 1, re-fired every T seconds (ease in on the first, out on the last). A
fake death = hide player + shards and a ring on channel 1005 (the player's colour) moved out + shake + a short zoom punch,
then show player a second later. Pumping circle round the icon (Evgeni 2026-11-30, GDLM 93 v4: "like in those electronic videos"): `FX.pump(ctx, {t0, t1, r, k, kBar, rgb, rgb2})`, a neon ring locked to the player that punches on every beat (harder on bars) with a ghost ring flying out each bar; 497 is a filled disk, so the hole is a disk in the sky's channel (1000) and the whole thing sits on B4 behind the play (two blended disks on T2 read as a white plate). As an effect: `FX.fakeDeath(ctx, {t, back, flip})` in tools/effects.js (a deco spike drawn like the real one at the player's front; GDLM 93 v3). "Onto a table" v1 = zoom out + turn + offset (a flat desk seen from above: Evgeni "my thought was more like actual 3d
table"). v2, the fake 3D: a room + a table in true perspective (one eye, one vanishing point) covering the screen on T2, all
locked to the camera; the player hidden; a drawn cube (top, front with the icon's face, side; depth drawn at 0.55 or it reads
as a long box) moved + scaled (2067 about a centre object) in 4 legs that follow the projection, lifted by lock to player y
(59, mod smaller with depth); every real spike under the cover a pyramid where the cube is when the player reaches it. All of it shows only in GD: the viewer and shoot.js draw none of these yet.
**v5 = DEPTH3D.md** (his sketch: a fixed iso view, the path marked, stand-ins for every real object; `tools/depth3d.js`).
Lab: `node tools/cinemalab.js --make` -> levels/gdlm_cinema_lab.gdlvl (scene tools/scenes/cinema.js); Evgeni's ideas after
playing a story level. Open: whether the game agrees with these readings (needs his run), static camera, particles.

## Open

- Evgeni on v1: "the control is nice", "the quality is still lacking". v2 = the numbers above; his look at v2 in the game.
- Quality beyond the numbers: composition (where effects sit against the path, framing, restraint per section), shapes
  that look good in GD art (needs GD-art pictures from the PC: tools/shoot.js), with the deco-art thread's taste rules.
- Not checked in GD yet (lock to camera: checked 2026-11-29, above): scale with a centre group while the group is locked to the player,
  rotate about a centre that is itself moving, text locked to the screen, the 236 circle's look (a ring or a disk?).
- More effects: spawn-loops (one spawn trigger repeating a pattern without a trigger per beat), particles (2065),
  camera shake (1520), area triggers (2.2's "move near the player"), shaders. Effects that follow a whole auto level's
  path (autobeat.js) instead of a gallery.
- The viewer: draw scale and camera lock (lib/vfx.js) so the gallery can be judged before the game.

## Held items (the cube holds a sword / flashlight)

Evgeni 2026-11-28: "can we also make our own cube different ingame, like holding a sword, or a flashlight". Scene
`tools/scenes/held.js` (spec key `held`), lab `node tools/heldlab.js --make` -> GDLM held items lab. Pure deco on T2 (the
flashlight's cone on B1, blended, 0.22 opacity), locked to the player x + y (`T.lockPlayer`) only for its window, faded in /
out. Rules: fire the lock while the player is on the ground (the offset is taken when it fires: place the item at x(t0),
y 15); the item does not turn with the cube's spin; fade out before the lock ends (after it, the item stays behind); in a
dark part give each spike a pale rim behind it so nothing hides a hazard. Checked in GD 2026-11-28 (Evgeni: "it works").

**Gotcha: hide by channel opacity, not by an alpha-0 prelude.** v1 hid the sword with `ctx.hideAtStart` (an alpha 0 trigger
at the level start); in GD the sword still stood in the middle of the screen at the start (Evgeni: "in the beginnign i see
the knife ... in the middle the screen"). v2 gives the item's colour channels opacity 0 in the header and fades them in /
out with colour triggers (key 35 opacity, 17 blending kept for the cone). Why the prelude missed is not known yet (likely the
trigger sits before the player's real start x and never fires) -- use channel opacity for anything that must be unseen until
later. The viewer now plays a colour trigger's opacity too (lib/look.js `chop`).
Confirmed in GD 2026-11-28 20:24 (Evgeni on v2: "ok no sword at start"). On the prelude: v1's hide sat at x 3, AFTER the
start, so GD drew the first frames before the player crossed it; since PR 34 the prelude sits at x -15. Triggers behind the
start do fire on load in GD: Rage Quit keeps 109 triggers at x < 0, and its toggle at x -285 that switches off the early End
group worked (Evgeni's first attempts there ran past 10.7 s; only after the persistent counter turned it back on did a run end
at 10.7 s). Not yet seen on our own level: an x -15 alpha alone, without channel opacity.

### Sword fight: foes that meet the blade

Evgeni (2026-11-28): "add the element of interaction with some deco, like something moving on my path or flies to me ... and
once we hit them, they do some death animation". Scene `tools/scenes/swordfight.js` (on top of `held.js`), lab
`node tools/swordlab.js --make` -> `levels/gdlm_sword_fight_lab.gdlvl` (goblins hop at the cube along the ground, bats dive at it).
- A foe is deco only (no hitbox, B1, behind the player). The hit is TIMED ON THE ROUTE: the death triggers sit at x(t), the
  foe is placed so it reaches the blade (player x + ~24) at t. GD has no "deco touched the player" event for plain deco, so
  keep hits on flat stretches (no spike within 0.9 s: swordlab.js throws) so the cube really is at blade height.
- The approach starts out of view (~1 s before the hit is when it enters: player 311 u/s + foe speed against ~360 units ahead).
- Death: the blade swings (rotate the sword group about its grip group, -75 then back), a slash arc and 7 sparks (hidden at
  start), the foe's top half flies up and spins about its own centre object, the bottom slumps, both fade. All of it plays in
  the viewer too (move / rotate / alpha triggers).

## Computed panels: Game of Life, equalizer, snake, waveform (tools/gridfx.js, 2026-11-30)
Evgeni on GDLM 93 BoringAuto: "game of life is crazy i like it", a live equalizer, the song's waveform, "snake that plays itself
and eats dots on the beat". Things worked out in code that nobody would place by hand.
- **One trick for the grids** (life, snake, equalizer): one object per cell that is ever lit, its own group, and an alpha
  trigger only where a cell changes between frames (`cells()`). Life 26x12: ~170 cells, ~45 triggers a generation with embers
  (a dying cell keeps 0.25 for one generation); the equalizer 8 bars x 10 LEDs: 160 cells, ~21 triggers a half beat; the snake
  ~2 a step plus its gliding head and dot.
- Panels: arcadefx's screen, locked to the player's x, slid in from out of the view and out again (no pop-in: popin.js 0 / 0).
- Life: a soup in the middle, a generation per beat, a glider / R-pentomino poked in on the song's impacts and every 8 beats
  (never dies out, never settles). Snake: a move per half beat, each dot placed an even number of moves away within 10, so
  every eat lands on a beat; the frame flashes on it. Equalizer: knowledge/song_notes env bands + Demucs stems, each bar
  scaled to its own loud end (range 24 dB), green / yellow / red rows, falling peak caps. Waveform: bars laid in the world
  where the player is when that bit of the song plays (scrolls with no trigger), between the stretch's p5 and p98 loudness.
- Lab: `node tools/gridlab.js` -> levels/lab/gdlm_grid_lab.gdlvl (all four on one flat run). Test: `node tests/gridfx.js`.
- Open: all four in GD (thousands of alpha triggers on separate groups: smooth in GD? the lab's GD run says).
