# Minimal deco: one colour concept (2026-12-08)

Evgeni (2026-12-08): "some kind of minimal decoration of single colors, of concepts ... The background is many layers of soft
color of whatever the concept of the theme is. Purple, blue, green, whatever. And those shapes move in some kind of background
layers, where the closer, bigger layers are a bit more visible, are moving faster, and the backwards are moving slower, and it
looks like some kind of a 3D background effect. And the gameplay itself with the blocks is some kind of a solid structures ...
of the same color, and it's all ... vibrant ... And on top of that, obviously some effects and shapes moving and some other
pattern or symmetrical stuff that could happen on the screen that add to the color concept."

This is on his gaps list as "minimalistic deco (colours, shapes, unique effects/designs)".

## The tool

`node tools/minimal.js <level.gdlvl> --route <route.json> --spec <spec.json> --hue 265 --shapes orbs|tiles|shards|mix [--seed N] [--name "GDLM ..."]`

It dresses any layout in about 0.5 s and does not touch the gameplay. The route gives the camera path, so the layers fill the
height the view really visits. Then run `node tools/routesave.js <out> <route.json>` so the viewer and the checks replay it. That
step takes about 2 min, because it computes the windows.

## The style

| part | what it is | GD objects |
|---|---|---|
| palette | one hue. Sky, ground, middleground hills, 4 layers, blocks, inner shade, edge, hazards, pattern and bands are all value / saturation steps of it. Each song section turns the hue a little (0, +14, -10, +22 ... degrees) and lands on its first beat. Drops are a bit brighter, breaks a bit darker | colour 899 on channels 850-859 + 1000-1004, 1013/1014 |
| parallax | 4 layers of flat soft shapes: discs 497, squares / diamonds 211, triangles 693. Each layer is locked to the player's x at its own share. The far layer follows 88% (slides by slowly, faint, big shapes, B5), then 72%, 52%, and the near layer 30% (slides fastest, brightest, smaller, B2). The layers sway up and down on the bars, out of phase with each other. The near layers' colour breathes on each bar's first beat (in drops, every 2 beats, 3 layers) | move 901 with 58 + 143; move; colour |
| blocks | one flat colour over each run of cells (at most 8 cells a piece, so GD keeps drawing it), and a lit strip on every open top. Cells with all 8 neighbours filled are a shade darker, which gives a bevel one cell in from every edge. Slopes get a flat triangle and a lit strip | 211, 693 on T1 |
| hazards | minimal, flat (Evgeni 2026-12-10: "the spikes also to be minimal"): GD's black-bodied spike / saw is faded out by one alpha trigger on a group (hitbox untouched) and drawn again: a near-white triangle a hair inside GD's own with a vivid core triangle of the hue on its base; a saw is a near-white disc, a vivid ring and a white hub. The brightest thing on screen, no black, no glow. `--no-hazards` = the old recolour only | key 21 = 857; 693 pairs, 497 / 1764, alpha 1007 |
| outline | a thin line (3 units) on every open side and bottom of a structure, the top keeps its lit strip (Evgeni 2026-12-10: "the structures to have some kind of an out line"); runs of up to 8 cells. `--no-outline` = off | 211 on channel 860 |
| pattern | every section has two rings round the view's middle: 6 shapes and 6 discs, or 8 in a drop. The rings turn opposite ways, slowly, behind the play (B3, blending, 0.4). They are locked to the camera, fade in on the section's start and out at its end | 1764, 497 / 211 / 693, rotate 1346, lock 141/142, alpha |
| drop bands | mirrored soft light bands at the view's top and bottom that breathe on every beat | 1293 gradients, alpha |

Object budget on GDLM 110 (94 s, 3542 block cells): about 6.6k new objects (862 fills, 566 edges, 633 outline pieces, 883
hazards redrawn at ~4 objects each, ~360 layer shapes, ~110 pattern shapes, colour and alpha triggers); 11.4k in all. GD's cap
is 40k objects.

`--seeds` takes the route from the spec's seedPresses (no route file needed for a typebuild level). Dress a BARE layout: GDLM
110's file in git has the full v10 deco now (74k objects); the minimal variants use the pure v7 layout (git 74d9b13).

Channels 850-869 and groups 4001-4299 belong to this style.

## First try: GDLM 110 (the generated 1:34 Hellgate layout)

There are three variants on the same route, in the viewer's in-progress list (session `minimal`):
- violet orbs (hue 265)
- teal tiles (hue 190)
- rose shards (hue 330)

Green was dropped as a default because the default player icon is green and vanishes on green blocks. A green concept needs a
player colour check first.

Self-judged on renders (`shoot.js --shapes`):
- Round 1: the background was too busy (836 shapes, near-layer "bubbles") and too opaque. It is now ~360 shapes at 0.4-0.45.
- Round 1: the drop bands were rotated gradients that read as boxes.
- Round 1: a colour breath that ran past a section's end faded the old hue back in.
- Round 1: the edge line 1753 is not drawn by the viewer, so it is now a 211 strip.
- Round 2: GD's middleground hills stayed lavender. They now take the hue.

## Round 2 (2026-12-10): minimal hazards and outlines

Frames in /mnt/project-files/minimal/round2_*.png. Self-judged: hazards read at once (white with a strong core, nothing else
that bright: tools/hazdecoy.js 0), saws first drawn with 1764 blurred into soft squares at 8x, now 497. The outline makes every
structure a clean shape against the parallax.

## Open
- **A moving pattern / texture in the theme colour on the structures** (his "later maybe", 2026-12-10): e.g. a slow light
  sweep or drifting stripes inside the fills (alpha / move on a group clipped by the block layer). Not started.
- **Seen only in renders and the viewer, not yet in GD.** Lock to player x with a mod (143) and a move on the same group: in GD
  they should add up. The viewer adds them.
- **Vertical parallax.** The layers are fixed in y, so when the camera climbs for a ship band, all layers move together. Next
  step: lock y to the camera with a mod per layer. Not before LOCK_MIN_X: GD parks the camera on the first attempt.
- **More pattern kinds.** Mirrored shapes on the beat, a pattern that changes with the song's sections, beat-synced scale. The
  viewer does not draw scale on locked groups.
- **A spec / typebuild option.** Wire `style()` as a make.js scene, so a brief can ask for `"deco": "minimal"`.
- **Indicators.** None yet (indicators come last).

## Playful (2026-12-11, GDLM 113 v2)

Evgeni on GDLM 113 v1 (the structdeco look): "i want nothing of the default stuff in the background. much more playful
atmosphere, things moving. much less ugly spikes, lets just do pretty 2d stuff. with just good inlines and patterns. Sometimes
the background stuff look like hazards, so the real hazards and blocks need to be more understood somehow. can use some more
glowy or effect stuff".

`node tools/minimal.js <bare level> --spec <spec> --seeds --playful --looks red=0,orange=28,...` adds, on top of the style above:
- **a hue per section** (`--looks look=hue,...`, keyed by the spec's `sectionsInfo[].look`; `style({hueOf})` as a module);
- **a lighter, more saturated palette** (`playfulPalette`); yellow / green hues get extra value (a dark yellow reads olive);
- **a sky cover**: one flat 1320 x 1080 piece on B5 (channel 862) locked to the player in x and y, over GD's own background
  and hills. GD's GROUND cannot be covered (GD draws it over every object layer), so it only takes a dark shade of the hue;
- **round shapes only behind the play** (orbs), and **no pattern rings** (rings of discs read as orbs: the background must
  never look like gameplay);
- **hazards**: white body, an inline band of the hue, a white heart, a soft blending glow behind (channels 863 / 861 / 864);
  saws: 10 white teeth round a white disc with a hue band (concentric rings alone read as orbs), glow;
- **blocks**: a dot pattern (1764) on every other inner cell (channel 866);
- **motes**: glowing dots with a white heart through each section, three groups bobbing out of phase on the bars (865).
The section weather from typefx (embers, wind, sun, rain, snow, stars, sparkles) stays: build the bare level with the spec's
`structures: false` and the typefx scene, then run minimal on it.

### v3: structures that move, and the background story (2026-12-11, GDLM 113 v3)

Evgeni on v2: "i am missing some more effects on the structures. they seem just bland compared to the other movements. maybe
bit more outline in the glow or a bit more transparent structures ... could have more variaty (smaller patterns, more
structural movement)", with three sketches (rectangles like a beatbox wave, a grid of circles with a wave through it, circles
orbiting something) and "The point is mainly i cover the whole screen with my deco and its like a background story happening".
- **Structures**: GD's own block drawing hidden by an alpha-0 group (hitboxes untouched), so the flat fills are the structure
  and a little see-through (0.84 / 0.8); a **glow outline** (channel 869, blending, ~0.4 block wide, half outside) along every
  lit top, side and bottom, which flares on the beats (every beat in a drop) with the outline going white for a moment;
- **a small pattern per section** inside the blocks (dots, squares, plus signs, stripes, small rings, double dots; channel 866)
  and a **shimmer**: the pattern cells in 6 column-band groups, a light wave running left to right through them every 2 beats;
- **the background story**: `tools/bgpatterns.js`, a registry of whole-screen patterns (`eq` equalizer bars on the song's loudness
  per band from knowledge/song_notes env, `field` a grid of discs / squares / bars with a wave, shimmer or ripple through it, `orbit`
  satellites round a centre). One or two per section (`style({patterns: (s, i) => [[name, opts], ...]})`; default: a plan of 10),
  channels 867 (main, 0.5) and 868 (accent, blending). **A new pattern** = a function in its PATTERNS + a DOC line.
- Gotcha: solid dark eq bars read as pillars to land on (the green section of the first v3 render), so eq draws as light (the
  blending accent channel). Every pattern: round or rectangular, never pointed, behind the play (B5-B3).
- Groups 4001-4299 now (GDLM 113 v3 used up to ~4250). `playfulbuild.js --reuse-bare` re-dresses without remaking (~3 min, the route save).

### v4: crystal / neon (2026-12-12, GDLM 113 v4) -- the default for `--playful` (`--no-crystal` = v3)

Evgeni on v3 (four reference pictures of "really clear standing structures with good inlines ... and strong patterns, they are
very visible from the rest"; "the spikes/saws/strcutures are not glowy enough ... i want something moving on the structures";
the background "a bit too random and messy ... not to mix too much stuff"; "why do we have this ugly ground"; the v3 glow band
"hides the player ... like some wierd artifact of semi 3d"). **A general deco rule, not only this level** (his words: "its all not
just for this level but for all general deco").
- **Dark bodies, the light in the edges** (`crystalPalette`): block bodies near-black in the hue (0.97 opaque), every open side a
  **white-hot outline** then up to **three inlines of the hue** stepping inward (6, 10.6, 14.8 units in) and fading (860 / 879 / 880),
  shortened at open corners so the frames nest; thin pieces get fewer. A **lit jewel** (diamond + dark heart + white point) on a
  sparse grid inside big structures.
- **Glow only BEHIND the player**: a gradient bloom (1293, blending 869) outside each edge on **B1**. Never a glow on T1-T4 outside a
  structure: T layers draw over the player (v3's band tinted the cube). Check: `tools/overplayer.js` (rules.js "deco over player").
- **Spikes / saws as nested neon**: white outline triangle, dark band, hue inline, dark heart; saws the same in discs; their glow
  twinkles on the beats (two groups taking turns).
- **Movement on the structures**: diagonal shine facets (870) every 3rd inner cell in 8 column bands; a flash of light sweeps
  through them left to right every 2 beats (every beat in drops). And **the level builds itself**: in every other calm section the
  drawing (never the hitboxes) comes in chunk by chunk (8 columns) from below / above at the view's right edge, settled ~1 s before
  the player, and sinks away behind (`reveal: false` / `--no-reveal` = off).
- **A calm background of one family**: a darker world (sky ~0.1 value), one pattern per section from `field` discs (wave / ripple /
  shimmer) and the drops' `eq`, half the motes; the typefx moments' soft slabs, pillars and light rays (800-849 shapes) taken out.
- **No GD ground**: options 2899 hides ground + middleground; our own floor (dark body, outline + inlines, bloom, facets).
- **The rainbow** (`tools/rainbowfx.js`, sections named by colour): a small 7-arc rainbow locked to the camera top right, the
  current colour lit and breathing on the beats, a white flash + a burst of the new colour at each change; a big rainbow arch behind
  the play for a bar at each change (channels 871-878).
- Channels 850-880, groups 4001-4999 (v4 used to ~4290). Objects: 26k on 90 s (v3 22k).

### v20 (2026-12-14, Evgeni on RainbowRoad v19: "structures are still very timid ... the pattern ... barely moving", "less glow lines")
- **The pattern turns**: the shimmer's alpha 0.75 <-> 1 (~3500 triggers, read as still) is gone; each bar (2 beats in a drop) the
  motifs of each 2-block band turn a quarter about their own centres (rotate 1346, no centre group), band after band -- a wave
  rolling through the texture. A quarter turn ends on the same shape, so nothing leaves its cell. Embers twinkle 1 <-> 0.4.
- **Brighter bodies** (block 0.24, inner 0.18 value; v19 0.15 / 0.11), breathing to 0.6-0.66 with the colour wave; the spike's
  dark heart 0.08 so it still reads on them.
- **Fewer, finer glow lines**: the 4th inline (IN3) dropped; the bloom 0.14 thick (was 0.23), 2.2 units out, opacity 0.42 (0.7).
- **Spikes**: the glow is two 1293 gradients on the slanted edges (6 units), not bigger triangle copies; crystal spikes 0.86 wide.
- **Hazard art never moves**: the reveal / build-in skips any chunk holding a hazard's drawing (tools/hazart.js).
- **Background**: fields move each beat (moves shortened to fit), their colour steps through 3 tints of the hue each beat, the
  green crosses spin a quarter each beat (tools/bgpatterns.js `every`, `hues`, `spin`).
- Checks: tools/structmotion.js DULL (under 1.0x per 3 s) + STATIC; v19 fails both, the v20 dress passes (DULL 2, STATIC 2 of 33).
- **Gameplay, regenerated not patched**: the ball (s4) and the robot (s8) built again by typebuild `--section` after two
  generator changes -- flip grace probes a held press 2.2x further and clears the side away from the way in over the first
  GF*1.3 columns, and a ball leaving mid-flip gets its next portal at its own height (typebuild joinPad, g164). transitions.js:
  ufo -> ball and cube -> robot held both died in v19 / first v20 builds; 0 fails now.
