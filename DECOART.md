# DECOART -- deco as a picture: paint the scene first, then build it from GD shapes

The wave's slope walls take another lining in each part (`WALL` in forgedeco.js): a glowing pipe, masonry joints or girder braces, all on one inner course 16 deep. A second course 40 deep was taken out: where the wall is only two cells thick its bits read as loose scratches, and joints drawn outward poked through the outline.

All deco options in one list, by who chooses them: knowledge/deco_toolbox.md.

Why (Evgeni, 2026-11-26): "upgrading our deco, doing some iterative testing on how we can decorate more picture like, or
more esthetically, im not pleased with those tasteless decos [...] almost like video/picture generation [...] thats a big gap
in skill". Our kits (ART.md "Theme kits") place good pieces by rules -- ranges of triangles, glows, embers -- but nobody
composed a PICTURE: no focal point, no light, no value plan, the same mountains in front of the play on every screen.
Owner: the deco-art thread (2026-11-26). Read ART.md, CRAFT.md, TASTE.md first.

## The idea

A painter works thumbnail -> values -> colour -> detail, and image generators work from a picture, not from rules. So the
backdrop of a section is made as ONE picture first (a matte painting: sky, light source, clouds, far ranges, a landmark),
and only then turned into GD objects. The picture is where the taste lives; turning it into objects is a solved,
mechanical step that we can measure (how close the objects redraw the picture).

Three ways to turn a picture into a level's backdrop, all built and compared on the same stretch:

| | how | look | objects (GDLM 44, blocks 0-88) |
|---|---|---|---|
| **A fit** | a painted target picture (`tools/paintscene.js raster`) fitted with GD shapes one at a time, each the best of many random tries refined by hill climbing, its colour solved exactly (`lib/paintfit.js`, the "primitive" method) | soft, painterly | 500 shapes, 18 channels, rmse 4.5 / 255, 12 s |
| **B vector** | the same scene's items straight as shapes: sky as bands, glows as stacked see-through disks, ridges as squares + right triangles (`paintscene.js vector`) | clean, flat, designed (Dreamy-like) | 152 shapes, 30 channels, instant |
| **C image** | approach A on ANY picture: Evgeni's drawing, a photo, a generated image (`tools/decoart.js --image pic.png`) | whatever the picture is | as A |

The shapes are GD's flat pieces whose outline we know: square 211 (30 units), right triangle 693 (30 units, rising to the
right), disk 497 (50 units), each stretched with keys 128 / 129 and turned with key 6. No pixel grid (ART.md: staircase
edges read as low-res). Each shape's exact colour = a base channel (k-means over the shapes' colours, one set per opacity)
turned by the object's HSV (keys 41 / 43): any colour from ~6 channels per opacity.

**Placement** (`tools/decoart.js`): the back picture (sky, sun, clouds, far ranges, the gate) on B5, locked to the player's
x at 0.9 (far: it barely drifts); the near ridge on B4 at 0.75 (parallax). The picture spans y -30..270, what a cube
part shows (~8 blocks over the ground; the first try at 420 put the sun above the view). The focal point (the sun) is put
at 68% of the screen's width half way through the stretch, from the camera's place (left edge ~260 units behind the
player, view ~570 wide at 1080p, measured on the viewer's frames). The stretch's old back-layer deco (B5 / B4 / B3) goes;
the play's own dressing stays.

## Round 1 (2026-11-26): GDLM 44 hellgate, blocks 0-88 (cube + ball), scene "hellgate"

Three copies in the viewer's in-progress list (session `deco-art`): `kit` (the fire kit as built), `fit` (A), `vector` (B).
Sheet: project files `decoart/round1_sheet.png` (art-free shapes render: kit / fit / vector rows, 1 s, 4 s, 7.5 s).
- Both pictures read as a place with a light source; the kit reads as a wall of triangles behind the play.
- B (vector) is cleaner; its glow shows rings (7 stacked disks) -- a blending channel or the soft gradient pieces (503-505,
  1011-1013) could smooth it. A (fit) is softer but muddier at 500 shapes over ~2 screens (the sun's edge breaks up).
- Lessons on the way: dark small triangles along the floor read as SPIKES (removed from the near layer); a big dark
  landmark must stay lighter than the play's black (the gate is a hazy dark red); a picture taller than the view loses its
  top (the sun).
- Not checked: the GD-art render on the PC and the real game (z order inside one layer = object order? 497's edge soft or
  hard? 30 channels fine?).

## Round 2 (2026-11-26): the mix, Evgeni's pick

`tools/decoart.js ... --variants mix`: only the sky, the sun's glow and the clouds are painted and fitted (400 shapes,
rmse 1.5, 10 s); the sun's disk, the ranges and the gate go on top as clean vector shapes (one B5 group, lock 0.9), the near
ridge as before. The first mix fitted the sun's disk too and its edge came out ragged: a focal shape with a hard edge is
vector, only soft light is fitted. In the viewer: deco-art / gdlm_44_hellgate_mix. Sheet: project files
`decoart/round2_mix.png`. Next: a picture per section of the full level (flying sections need a taller picture).

## Round 3 (2026-11-26): the blocks, `tools/blockart.js`

Evgeni on round 2: "The blocks are still very timid. No effects. No good texture. All single filled color. Very basic."
`blockart.rock(level, x0, x1, {pal})` dresses every play block of the stretch (T1, in front of the skins, deco only) and
replaces designBlocks' flat fill / edge lines / glow there: a body square per cell lit from the top and darker with depth
(value noise per cell), 1-2 turned see-through triangles per cell (a faceted rock surface), glowing veins walking down from
open tops (blending channel + soft glow, in the fire kit's seam group 532, so they flash with its beat pulses), a hot rim
and glow on open tops, dim side lines, a dark band under open bottoms, a see-through shadow down-left (B1), embers drifting
up. Palettes `lava` and `ice`. ~540 objects on blocks 0-88 (299 flat ones removed). First cut: veins too thick and many,
body as bright as the sky -> thinner veins, 30% of tops, darker body (top [92,28,26], deep after ~2 cells).
The art-free viewer now draws front-layer deco (key 24 >= T1) OVER the blocks, as the game does (it drew all deco
under them, which hid any painted block body).
Open: in GD art and in the game (does 211 on T1 cover the skin as in our render?); a facet pattern less grid-like;
slopes and spikes dressed the same way; a per-theme set (ice veins = cracks with frost).

## Block design: what GD creators teach (Evgeni's six steps, 2026-11-26)

Evgeni sent six steps with 8 tutorial videos (their auto-caption transcripts: project files
`decoart/block_design_transcripts.md`, not in git). What the videos agree on, as rules for `tools/blockart.js`:

1. **Structure first** (one tutor: "up to 50 percent of how your block is going to look"). Not plain squares: random
   rectangles, slopes, half blocks, a step up then down; keep it simple rather than exaggerated. Spikes are part of the
   structure's shape. For us the play blocks are fixed by the layout, so structure means the DRESSING's outline: extra
   non-solid pieces, cut corners, pillars in front, a cap on top -- never changing the hitboxes.
2. **Outline, then an inline.** A solid outline around the whole mass, then a second line a fixed distance inside it
   (often black), corner pieces at the corners ("don't forget about the corner pieces"). Line rule: the thinner the line,
   the more it must contrast with what is behind it.
3. **Base fill + texture.** Fill with 2-3 colours from one palette with value steps and a little hue shift (one tutor:
   base hue, +90 / -90 hue for the variants), not monochrome. Break up flat space with low-opacity patterns, bricks,
   default blocks on blending colours ("remove continuity").
4. **Details: small = high contrast, big = low contrast.** Connectors, crystals, mechanical bits; "the more the detail
   contrasts with the block design, the smaller it should be". Don't fill every cell; details fit the structure.
5. **Light sparingly.** Low-opacity blending glow on top edges, low-opacity black glow at the bottom (shadow); one
   highlight, not glow everywhere ("don't spam the glow"). Black inner outlines go IN FRONT of the glow, or not at all.
   A drop shadow from one light direction (black, ~30% opacity, never stacked twice).
6. **3D, one direction.** 3D lines from every edge in exactly the same direction, darker than the base; a dark base under
   the 3D; outlines on the 3D too.
Plus: decorate the spikes the same way (outline, inner line, glow), and particles rising from open tops.

Round 4 (2026-11-26): `blockart.layered()` (`decoart.js ... --blocks layered [--tag _layered]`) builds the blocks by these
steps: base in 3 colours by 3x2-cell patches (top row lighter), a brick texture at 20% opacity and a few big blended
diamonds at 10%, a bright outline on every open edge with a black inline 6 units inside (in front of the glow), glow
under top edges and a dark band over bottom edges, small bright bits in some inner cells, 3D up-right (8 units) behind
the block with its corner triangles and a dim rim. ~1050 objects on blocks 0-88 (~12 per cell). Sheet: project files
`decoart/round4_layered_blocks.png` (top: round 3 rock, bottom: layered). In the viewer: deco-art /
gdlm_44_hellgate_mix_layered. Open: spikes dressed the same way, cut corners / pillars in front (structure), fewer
objects (one 3D square per cell is wasteful inside a mass), the GD-art render.

Ice twin (2026-11-26, Evgeni: "give me some of the best looks of firy and icy"): `paintscene.js` scene `frozen` (night
sky, moon, aurora ribbons, moonlit snowy ranges, an ice spire landmark) and `--blocks layered-ice`, on GDLM 72 Frostbite
blocks 0-88: `decoart.js levels/archive/gdlm_72_frostbite.gdlvl --from 0 --to 88 --scene frozen --variants mix --blocks
layered-ice --tag _ice`. Viewer: deco-art / gdlm_72_frostbite_mix_ice. The best looks of each theme are listed in
`local/decoart/best.json` ({group, png, caption, level}); `tools/deco_page.js` puts them first on the phone page's deco page.

## Why it still looks bland: the fire / ice looks vs rated levels (measured 2026-11-26)

Evgeni: "it looks bland compared to real levels". `node tools/modern_look.js <level>` and `node tools/decocomp.js <level>`
on the two best looks (hellgate_mix_layered, frostbite_mix_ice), against knowledge/levels/modern_look.md and
knowledge/decocomp_ref.json (featured 2.2, median):

| | ours (fire / ice) | rated 2.2 | gap? |
|---|---|---|---|
| objects per block | 26 / 16 | 32-46 | a bit thin |
| colour channels, HSV share | 82, 38-50% | 54-179, 40-43% | fine |
| front layers (T2+) | 0% / 0.8% | 17-26% (featured22 median 22%) | **none** |
| big set pieces per screen | 0 | 11 | **none** |
| deco kinds | 85% flat squares + triangles, disks | gradients 6-9%, particles, dots + pulsing rings, 3D outlines, clouds / grass / animated water, pixel art | **one kind** |
| particles | 0 | 56-153 emitters / min | **none** |
| alpha / toggle (fade in, show, hide) | 7 / min | 186-574 / min | **almost none** |
| camera (zoom, offset, rotate, shake) | 0 | 44-107 / min | **none** |
| shaders (blur, hue, lens, glitch) | 0 | 14-44 / min | **none** |
| scene changes | one scene for the stretch | a new scene / palette / frame at each portal | **none** |

So colour and amount are near the rated levels; what is missing is everything that is not a flat shape: soft glow and
gradients, things in front of the player, set pieces, particles, fades, the camera and shaders. Next: real glow sprites
(1293, gradients), a front layer (thin see-through silhouettes), one big set piece per screen, ember / snow particles,
fade-ins at section starts, a camera zoom or shake on the drop.

## Round 5 (2026-11-26): not only flat shapes, `tools/decofx.js`

Evgeni: "yes, i want to iterate on looks" after the table above. One pass over a dressed stretch adds what the rated levels
have and we lacked (each switchable with `--fx`):
- **glow**: GD's soft glow strip 1293 (15 x 30, solid at the bottom, fading up; flipY the other way) replaces blockart's stacked
  see-through squares: one gradient inside each open block top (blockart's glowTop channel, opacity 0.75) and a halo rising
  above it (B1, blending, 0.35). Lay them edge to edge at exact widths (sx 2 = 30 units): an overlap of even 1 unit shows as
  a bright seam on a blending channel. lib/look.js now draws 1293 as a gradient, so it shows on the phone and in cloud shots.
- **front**: dark hanging silhouettes (stalactites / icicles: two flipped 693 halves) on T3 with a blended lit edge, hung from
  y 300 and kept 75 units over the play beneath them (tests/decofx.js checks 55+); a low see-through haze over the ground.
  Too high (from y 420 down to 200) and they never showed: the cube screen tops out near y 250.
- **set**: one set piece a screen on B2 (fire: a gate with a glowing core and rays; ice: a crystal cluster). Behind the lane a
  set piece must stay near the sky's value (ice: opacity 0.85, a mid blue); the first dark version fought with the cube and
  spikes, the first light one blew out.
- **motes**: embers rising / snow falling, big and few on T2, small and many on B2, each depth its own move.
- **fade**: front layer and set pieces fade in (1007); **camera**: zoom 0.85 at the first mode portal and back, a flash on the
  glow; **scene**: the glow, outline and halo turn hotter / colder at that portal.
Not yet: real particle objects (2065: their settings string is not known to us and the viewer can't draw them), camera
shake (the viewer does not model it), a new background per section.

Results: fire +441 objects (26 -> 30 per block), ice +403. Pictures: project files decoart/round5_fx.jpg and
round5_before_after.jpg. Viewer: deco-art / gdlm_44_hellgate_mix_layered_fx and gdlm_72_frostbite_mix_ice_fx.
```
node tools/decofx.js local/decoart/gdlm_44_hellgate_mix_layered.gdlvl --theme fire [--fx glow,front,set,motes,fade,camera,scene]
node tests/decofx.js
```
Lesson: run `node tools/channels.js` on every deco build. A swallowed line left the set pieces' core and rim channels
undefined, which the game would draw white.

## Round 5b (2026-11-26): corners and layers, and the Woofel video

Evgeni: "the structures are not exactly coherent in the corners, the layers are not proper on the blocks", with Woofel's
"Building with Woofel 2: block design and coloring" (https://youtu.be/Xbt003ZWuQM; notes in project files
decoart/block_design_transcripts.md, not in git).
- **The cause:** our beat-first levels put blocks off the 30-unit grid (GDLM 44: x mod 30 = 8.9, 9.4, 20.2 by structure).
  blockart snapped each block to the grid, so its dressing sat up to 11 units off the block, and two structures with
  different offsets got doubled outlines. Now every piece is drawn from the block's real centre (cells are still keyed by
  grid step for the neighbour tests). decofx's glow too. **Rule: never place dressing at `c * 30`; use the block's x, y.**
- **Corners:** at each end of an open edge the line turns (convex: shortened by the inset), runs on (straight), or meets a
  wall rising from the neighbour (concave: the inline runs 6 units on into the wall, the outline 2.4 to close the notch).
- **Layers:** the black inline sits one z-order under the bright outline (Woofel: inner outlines under the outlines), over
  the glow. One base colour per structure (connected cells) with a small value jitter, instead of 3x2 patches that showed
  as rectangles across a body; the lava "b" colour is a dark red now, not purple.
- Woofel's other points, still open for us: outline colour between primary and highlight (not pure); a second, smaller
  glow on T2 over the outlines, desaturated; 3D glow as sheared tiny glow; a secondary block design for small structures
  (same families, plainer); detail scaled to block size; an inner base with inverted colours; lighting balanced with
  shadows below.
Test: `node tests/decofx.js` (off-grid L shape: bases on the real centres, inner-corner inline, z-orders).
Pictures: project files decoart/round5b_corners.jpg.

## Lessons as rules (soft; for the generator)

- **Paint the section's picture before placing deco**: one focal point (light / landmark) at a third of the screen in the
  section's middle, values from light far to dark near, the play band against a mid value.
- **Nothing in the backdrop reads as gameplay**: no small dark triangles near the floor, no black outlines, landmarks a
  value lighter than the play's black.
- **Hard edges are vector, soft light is fitted**: a disk, a ridge, a tower drawn as exact shapes; glow, haze and
  clouds fitted (round 2).
- **Fit the picture to the view**: cube parts show ~8 blocks above the ground; flying parts need their own picture height.

## How to run

```
node tools/paintscene.js hellgate --out local/decoart/hellgate.png     # the painting and its vector version (PNG)
node tools/decoart.js levels/gdlm_44_hellgate.gdlvl --from 0 --to 88 [--shapes 500] [--image pic.png]
node tools/shoot.js local/decoart/gdlm_44_hellgate_fit.gdlvl --shapes --at 1,4,7.5   # art-free frames (cloud too)
node tools/wip.js put local/decoart/gdlm_44_hellgate_fit.gdlvl --session deco-art
node tests/paintfit.js
```
The art-free view (lib/look.js) now draws 211 / 693 / 497 / 1764 as their real shapes with scale, HSV, channel opacity and
blending, so paintings (and the kits' triangles) show on the phone page and in cloud renders too.

## Time (measured on this round, cloud container)

- fit, 500 shapes on a 441 x 120 picture (88 blocks): 12 s; a whole 740-block level, one picture per section: ~2-3 min
  (12 sections x 12 s, not measured end to end).
- vector: under a second. Art-free frames (shoot.js --shapes, 3 frames): 4 s. wip put of the 88-block copy: 1 s solve.

## Open / next

- Evgeni's pick between A / B / C (and the parts he marks).
- More scenes than "hellgate": a scene per theme (ice, space, ...) and per section role (intro, drop, breather), from
  SCENES.md's section planner; light and palette follow the song (the drop brightens the light source).
- A picture per FLYING section (taller view) and the camera's real y per section.
- Soft glows: blending channels / gradient pieces instead of stacked disks; check 497's edge in GD art.
- Fit weights: more detail at the focal point, less behind the play band (a readability weight).
- C with real pictures: Evgeni's own drawings or generated images as targets.
- Into the pipeline: theme.js / compose call decoart per section (spec "picture": {scene, approach}).

## Round 6 (2026-11-26): a small icy part, almost no gameplay -- where it stands against rated levels

Evgeni: "lets make a small part with icy deco, really like almost no gameplay. but decent amount of spikes bricks and deco,
in some coherent not too random way. and see where we compare". `tools/icypart.js` builds it as one structure repeated in
five bays of 32 columns (a one-block ice walkway, a pit with spikes ending each bay, a hanging ice mass with a row of
icicle spikes that arches up over each jump; bay 3 a double spike, bay 4 a wider pit with a lip spike), then the ice kit
(variant caves), `decoart.js --scene frozen --variants mix --blocks layered-ice` and `decofx.js --theme ice`. 17 s of play
and 5-7 taps, then the outro and the signature. Three versions (specs/74_icy_part*.json, wip deco-art/gdlm_74_icy_part*_fx):
v1 icicles high (row 6), v2 a low tunnel (row 3) everywhere, v3 the two alternating bay by bay.

| measure | v1 high | v2 low | v3 mixed | rated (featured 2.2 median / range) |
|---|---|---|---|---|
| hazards: threat / guard / fill % | 9 / 6 / 86 | 11 / 89 / 0 | 9 / 35 / 56 | 14-23 / 39-50 / 31-43 |
| guard above / below the lane % | 3 / 3 | 86 / 3 | 32 / 3 | 10-23 / 22-30 |
| hazards near the player per s | 1.2 | | 3.4 | 6-11 |
| hazards per obstacle | 1.2 | 1.3 | 1.2 | 2.2-3.3 |
| deco rhythm cv (even = low) | 0.25 | 0.27 | 0.30 | 0.94 |
| quiet / peak segments | 0.05 / 0 | 0.05 / 0 | 0.05 / 0 | 0.12 / 0.16 |
| focal (densest 4 blocks of a screen) | 0.23 | 0.23 | 0.23 | 0.35 |
| big pieces (9+ blocks^2) per screen | 0 | 0 | 0 | 11 |
| front (T2+) share | 1.8% | 1.4% | 1.6% | 22% |
| objects per block | 37 | | 41 | 32-46 |

What it says: amount and colour are at the rated levels now, and spikes in one repeated structure read as designed. Still
off: (1) the hazards: rated levels keep spikes close to the lane on both sides (guard below 22-30%: spikes beside and
under the path, a hazard floor) and 2-3 per obstacle; ours sit far (v1), or all overhead (v2); v3 is near on guard but
has no hazard floor and too few near the player. (2) the deco is spread evenly: no quiet stretches, no big moments, no
focal spot per screen (cv 0.3 vs 0.94). (3) almost nothing in front of the player, and no big set pieces by decocomp's
measure (our diamonds are 4 blocks^2 after scale). Next: a hazard floor (spike rows in the pits under the walkway, low
spikes beside its edges), one big set piece per screen with a quiet stretch after it, and a T2/T3 front frame.

Gotcha: `shoot.js` on a level with no saved route draws a ghost camera, far off the play (the first v1 frames showed the
lane at the top of the picture); `wip.js put` first (it solves and saves the route), then shoot.

ID ranges kept apart (2026-11-26): decoart 700-799 channels; blockart 900-911; block designs gallery 912-932; spike designs (tools/spikedesign.js) 933-946; decofx channels 950-957; the signature 973-989, groups 1201-1215
(set pieces 1210 + n); theme kits 80-117 channels, 450-529 groups; tools/effects.js (EFFECTS.md) channels 800-849, groups
2001-3999. A new deco tool takes a free range and adds it here.

## Block designs: single blocks with something inside (2026-11-26)

Evgeni: "and similar stuff for singular blocks" (next to the hazards thread's spike designs), and "one of the designs could
be just an interesting drawing". `tools/blockdesigns.js` is a library of 22 designs for ONE block (`node tools/blockdesigns.js
list`): outline, layered, inner base (swapped colours), inner diamond, nested frames, corner brackets, bevel, glow core,
facets, vein, dots, split, 3D, double glow, window, cross, and six drawings (snowflake and moon from shapes; flame, eye,
skull, key as small pixel maps, `pixels()`: one row a string, runs merged). Each is `draw(cx, cy, C)` with C a role ->
channel map (base, deep, inner, line, inline, glow, hi, shadow, detail, core), so any palette fits (PAL.ice, PAL.fire);
the play block stays and keeps its hitbox. Gallery: `node tools/blockdesigns.js spec` -> specs/lab_block_designs.json,
`make.js` it (scene tools/scenes/blockgallery.js): every design in fire (row 5) and ice (row 2), numbered, no click, outro
and signature. Pictures: project files decoart/block_designs_v1.jpg. Open: Evgeni's marks pick the keepers, then blockart
uses them on structures (a design per structure, a plainer one for small structures, Woofel), and the spike designs share
the roles and palettes.
Gotcha: the signature takes channels 973-989; the gallery's first fire palette at 970-979 was overwritten by it.

## Design catalogue: Evgeni votes on blocks, spikes and saws (2026-11-26)

Evgeni: "lets make a catalogue of designs blocks spikes ill comment/vote", in the structure catalogue, but light ("its a bit
heavy now"). So it is a **Designs** tab in the lego catalogue (private claude.ai page, link in memory): 22 block designs (fire
beside ice), 10 spike designs + plain, 4 saw designs, one small card each with 👍 / 👎 / 💬 on the card. The tab's code and
pictures (`designs.js`, `designs.json`, `cards/`) load only when it is opened.
- Build: `node tools/designs.js cards` (shoot.js frames of levels/gdlm_block_designs.gdlvl with each third design centred ->
  `tools/design_cards.py` crops; spikes and saws cut from the hazards thread's gallery sheet) then `node tools/designs.js page
  --out <page folder>`; `tools/lego.js page` adds the tab by itself (not on the public page: GD art in the cards).
- Votes: the page's database, collection `designvotes`. Fetch them with one ArtifactData `list` into
  `local/designs/votes_phone.json`, then `node tools/designs.js votes` -> `knowledge/design_votes.json`. Generators pick a
  design with `require("./designs.js").weight(kind, name)` (3 liked, 1 unvoted, 0.25 disliked: a weight, never a ban).
- Open: blockdesigns / spikedesign do not call weight() yet (nothing voted); wire it in once votes exist.

## Structure designs: one design on every join, 3D effects, extending (2026-11-26)

Evgeni, after voting (10 liked, vein down; "those that i voted down are meh rest are good"): "extending to bigger
structures. i think in GD they make some 1 mega structure that contains all possible connectors corners and 3 in a row
[...] to have that second layering proper on any connection of any structure", "and ability to extend structures", "3d
effects for the blocks".
- `tools/structdesign.js`: a design is a stack of layers, each the STRUCTURE's shape inset by d (a cell cut 3 x 3 at d and
  30 - d; a side piece in when that neighbour is a block, a corner piece when both sides and the diagonal are; pieces
  merged, each grown 0.3 units so merged pieces do not show a seam). So outline, inline and inner base run round the whole
  shape, turn at outer corners, notch at inner corners, and nothing is drawn where blocks meet (a row of three is one piece).
  Designs (the liked singles): outline, layered, inner base, nested frames, corner brackets (L pieces at outer corners, small
  ones in inner corners), inner diamond and drawn (motifs in the inside blocks, else every third block of a thin shape).
- 3D effects on any design: depth (the body darkened, pushed up-right on B1 with a dim rim and 693 triangles at the two
  outer corners), bevel (lit top / left, dark bottom / right inside the outline), long depth (twice as far, darker),
  depth + bevel. The palette's shadow role is invisible on a dark sky: the side face is the body with HSV value 0.5.
- The connector sheet `SHEET` (single, row of 3, column, L, T, plus, 2x2, 3x3, ring with a hole, U, stairs, bridge): the
  test card for a design; `node tools/structdesign.js sheet` prints it.
- `extend(rows, w, h, {cols, rows})`: 9-slice: first and last line stay, the repeated inside lines grow (a ring's sides, a
  frame's gap), or the lines named (a T grows its arms with cols [0, 2]).
- Gallery: `levels/gdlm_structure_designs.gdlvl` (spec `node tools/structdesign.js spec`, scene tools/scenes/structgallery.js),
  wip deco-art/gdlm_structure_designs; picture /mnt/project-files/decoart/structure_designs_v2.jpg. Test: `node tests/structdesign.js`.
- Open: wire `dress()` into make.js / the theme kits as a spec key (blocks of a level dressed per structure), the votes of
  this round, a design that varies along long runs (every Nth block), slopes.

## One look per section, and slopes (2026-11-26)

**Rule (Evgeni):** "we usually dont want to mix multiple spike or blocks near each other ( maybe one day ). but for different
sections and different vibes we surely would want to change. but probably not too much according to the director of the level".
So a level's design plan picks ONE block design (+ its 3D effect) and ONE spike design per section; it changes only where a
section's vibe changes, and the plan keeps the number of looks small (2-3 a level; going back to an earlier look is free).
Jump indicators are not part of it: one indicator style for the whole level, never in a block's or spike's colours
("stylish indicator, maybe regardless of the designs ( dont want to confuse blocks and indicators imo )").
To do when dress() is wired into make.js: the spec key carries the plan per section, and a check warns on two designs
inside one section or more looks than the plan allows.

**Slopes** (Evgeni: "you have also triangle shape ( half of the block , 2 ways )?"): tools/structdesign.js treats a 1338
half block as a cell of kind br / bl / tr / tl (the corner of its right angle: as placed, flipX, flipY, both; a turn of 90
moves it clockwise). It joins its neighbours only along its two legs. Every layer insets its slant by d (a smaller 693 under
the same flips), so outline, inline and base turn up the slope; where a slant runs on past a block's corner (a ramp of two
slopes), a small triangle fills that corner so no step shows. The glow and bevel follow the slant (lit facing up, shadow
facing down); depth shifts the triangles too. Connector sheet: slopes alone, peak, ramp up, ramp down, hill, a hanging
arch. Gallery: deco-art/gdlm_structure_designs v4. Viewer fix: the art-free look drew slopes over front-layer deco; it now
draws them with the blocks (T1+ deco covers them, as in the game).

## Indicator styles (2026-11-26)

**Every mark points into a block (2026-11-30).** Evgeni on Hellgate: "they should always point to a block, not outside". decorate.js jumpIndicators centres each mark on the block the jump goes off, 30 units from its face; spark and halo (no direction) now draw as caret and drop (indstyles.js POINTS). Check: rules.js "indicator target".

Evgeni: "and stylish indicator, maybe regardless of the designs ( dont want to confuse blocks and indicators imo )".
`tools/indstyles.js`: 8 styles, each a few flat pieces round the mark's spot, all in the indicator group (faded soft by its
alpha trigger) on the indicator's own channel (white 1011), never in a block's or spike's colours, never shaped like a hazard.
chevron (the old one, the default), double chevron, caret (thin line v), drop (dot + fading line), halo (small dot in a faint
glow: kept small, a big round mark reads as an orb), spark (four-point star), pointer (small down triangle on a dim disk),
bracket (line v with a dot). Spec: `"indicators": {"style": "caret"}` (make.js expands every mark, --look too); a list
`[[column, style], ...]` changes it by x, "none" = no marks there. Gallery: deco-art/gdlm_indicator_styles
(`node tools/indstyles.js spec`, specs/lab_indicators.json); picture /mnt/project-files/decoart/indicator_styles.jpg.
Test: `node tests/indstyles.js`. Rule: one style for the whole level (checklist "One block design and one spike design").
No house default (Evgeni: "each level is unique, can balance colors design whatever needed"): each level's plan picks its
indicator style and colour with the rest of its look; the chevron is only what a spec without a style gets.

Found on the way (natural plan, lib/natural.js, not fixed here): with spikes 7 blocks apart on a flat run the solver holds
one press through 3 jumps (ticks 160-579) and naturalPlan keeps the hold, so empty jumps get indicators (marks at blocks 8 and
17 for spikes at 14 and 21). The hold-to-taps step finds no split that finishes. Repro: the 7-block version of
specs/lab_indicators.json (`per = 4, gap = 7` in tools/indstyles.js spec); the gallery uses 9 blocks.

Catalogue (2026-11-26, Evgeni: "i cant see in the catalogue those bigger structures"): the Designs tab now has
Structures (one wide card per design / 3D effect: the whole connector sheet with slopes, stitched from gallery frames,
scrolls sideways) and Indicators (one card per style), voted like the rest. `node tools/designs.js cards --more`
(tools/design_strips.py), then `designs.js page` and republish the catalogue with the new files.

Indicator colour (Evgeni: "indicators can also have color ingame, probably something different from the hazard spike design
of that level"): `"indicators": {"colour": "auto"}` puts the marks on their own channel 970 in a soft colour whose hue is
opposite the hazards' (their channels plus the spike-design dressing within a block of them, weighted by saturation);
white or grey hazards give a soft cyan; `[r, g, b]` sets it. On our levels: Hellgate (hazards hue 21) -> soft blue, Icy part
(hazards hue 196) -> soft orange. Open: keep it away from the block design's hue too.

## Connected structures: holders for islands (2026-11-26)

Evgeni: "connect structures slightly better visually, making a level look like an extended one and not a set of island
structures"; "structures should in general connect, unless something else happens on the level ( bigger space, transition )";
"if we have "island" structures, it is common to add something soft like chain/rope/holder/soft extender to one of his
upper/bottom layer. as if something is holding it ( from either top or bottom ) [...] usually to place those on the
edges/middle of the structures ( like 2 ropes holding a brick, or from the other side a brick floating on top of two ropes )".
2026-11-27 (GDLM 75, an auto): when the route passes an island's end, its holder slides inward to the nearest clear cell (a
wide one with no clear pair gets one in the middle); before, the island got none (21 -> 31 holders). And the "depth" effect
fails the roles gate on plain blocks (its dark extrusion merges with the black body): bevel instead (AUTO.md "GDLM 75").

Measured first (`tools/islands.js`, gameplay solids per 25-block window): RobTop's pieces have MORE islands than ours
(cube/jump pieces 5.3 a screen, 15% of solid cells floating; flip 5.0 / 32%; fly 3.9 / 0%) vs Hellgate v10 3 / 15%, Sunny
streets 2 / 0%, Icy part 3 / 67%. So the gameplay stays islands; the joining is VISUAL, in deco behind the play.

`tools/connect.js`: a floating island gets two holders near its ends (one in the middle of a 1-wide one), hanging up to the
top of the view or a structure above (a high island, row 4+) or standing on them down to the ground or a structure below;
two islands at one height 1-4 blocks apart get a rope across. Never where the route passes (`--route`, the player's box and a
block round it), never across a portal or a gap over 4 blocks. Styles: rope, chain (diamond links), rod (with end plates),
gdchain (GD's hanging chain 41: shows with GD's art only). Thin, on B1, in the design's line colour a bit darker.
Gallery: deco-art/gdlm_holders (`node tools/connect.js spec`, specs/lab_holders.json); picture decoart/holders.jpg.
Test: `node tests/connect.js`. Also `tools/seedsolve.js --out route.json` writes the route it finds (to get a level's route
without a whole make).
Hellgate with holders: wip deco-art/gdlm_44_hellgate_held (v1: 12 stand, 8 hang, 3 bridges; before: _islands).
Open: holders in make.js / the theme kits as a spec key, a check that counts islands without holders.

Ends tucked in (2026-11-28, Evgeni's Hellgate card: "the connection of the ropes to structures is not complete"): a chain's
links used to sit at (k + 0.5) / n of its length, so the last link only touched the block's edge and read as loose under
its glow and 3D face. Every attached end now goes `TUCK` (6) units into the structure, links run end to end, and
`looseEnds(conns, {style})` flags an end that is not 3+ units in (tests/connect.js, a warning from structdeco on a build).

## The inside of big structures (2026-11-26)

Evgeni, on Hellgate with holders: "the big ones feel very empty inside". The design layers sit within ~15 units of the edge,
so a body 3+ blocks thick was one flat colour. `interior()` in tools/structdesign.js, on by default in `dress()` for every
design (`interior: false` = off), dresses the whole body of a structure that has a core (3+ cells whose 8 neighbours are
blocks): panel seams in a brick pattern (plates 3 x 2, every other row shifted), dark with a faint lit lip, stopped 9 units
short of an open side; rivets where seams meet; a lamp (a lit slot with light fading up and down) in one of ~5 plates deep
inside (2+ blocks from every side). The plates are fixed to the level grid, so structures side by side line up.
First try, dropped: the panels only in a recessed core (the body inset by 4): in jagged shapes (slopes, steps) the core
came out as random dark holes. Texture the whole body instead.
Hellgate: wip deco-art/gdlm_44_hellgate_held v2; picture decoart/hellgate_inside.jpg (left v1, right v2).
Then (Evgeni: "more decent, can we have small gradients in colors? or maybe some layers along the structure"): `shade()`,
in the same pass: one more thin dim line along the whole outline at inset 12 (a layer), and inside it a top-lit gradient --
a cell k cells below its column's surface runs from 1 - 0.13k to 1 - 0.13(k+1) of the body colour (a solid fill and a
1293 gradient over it), so rows join into one ramp, down to 0.45. A first try darkened by erosion levels (k blocks from
every side): in jagged shapes that came out as blotches. Also fixed: 1293 is 15 units wide, so the designs' top glow
covered only half of each top edge (sx was len / 30). Hellgate v5; picture decoart/hellgate_shade.jpg.
Open: steps show where the ramp meets a slope (columns under a slope start lower); other interior textures per theme (ice: cracks / facets, fire: veins), lamps rare on Hellgate (few cells are 2+ deep).

## The structure deco pass: all of it in the deco stage (2026-11-26)

Evgeni: "i want to use the deco knowledge we now gaining later during the deco stage". `tools/structdeco.js` is the one
place that applies this thread's findings; make.js runs it after the solve (deco only, the route is kept; `--look` too),
compose and planbuild turn it on by default (`"structures": false` in a brief / plan = off). Spec key `"structures"`:
`true` (layered, fire palette or ice for an ice theme, chain holders, inside on), or `{design, pal, effects, holders,
interior}`, or `{sections: [{from, design, pal, effects}], holders}` -- one look per section, a structure takes the look of
the section its left end is in (never two looks on one structure), more than 3 looks warns. Palettes take channels 912,
922, 933. Indicators stay in make.js's indicator step (`"indicators": {"style", "colour": "auto"}`).
What it applies: Structure designs (slopes, notches), 3D effects, the inside of big structures (seams, rivets, lamps, a
layer line, a top-lit gradient), holders and bridges off the route and not across portals.
Test: `node tests/structdeco.js`. CLI: `node tools/structdeco.js <level> --route <route.json> [--spec '<json>']`.
Open: a palette from a theme kit's variant (today only ice / fire, or rgb by role), indicator colour away from the block
hue too, a director that picks the per-section looks from the song's sections by itself.

**An object budget (2026-12-09, GDLM 111 at 87.9k objects, GD caps a level at 40k).** `pass(level, events, {budget, lod})`
draws the deco at detail level `lod` (0 full) and, with a budget, steps down the ladder until it fits (`r.lod`, a note with
every level tried; each level ~1 s on the 3-minute tower). The ladder (`LOD_NOTE`), cheapest losses first:
1 lite 3D sides (one sweep copy, one strip per face), no spike flanks / grain; 2 the insides' shade every 2 rows, plates 2x,
no costly spike shapes (`spikedesign.cost()` over 8: snake 46, totem 18, vase 10); 3 shade every 3 rows, plain seams, lite 3D
spikes (`prismlite`: only the faces and edges that show outside the front triangle AND outside the block or ground the spike
stands on, `h._held`); 4 one shade band, no seams; 5 the insides one flat fill (still covers the body); 6 3D spikes faces only
(`prismmin`), no hazard glow, designs of cost 3 or less; 7 3D blocks as lit faces only (no groove, rim or corner edge;
bevel keeps its top); 8 3D spikes / saws plain (the prism / disc alone); 9 flat hazards (rules.js "hazard 3d" warns); 10 no 3D blocks.
GDLM 111's pass: 67.4k at level 0 -> 37.8k at 5 -> 31.1k at 6 -> 28.1k at 7 -> 23.0k at 8 (3D blocks and 3D spikes kept)
-> 22.6k at 9 -> 20.3k at 10.
tools/towerdeco.js spends the budget (`o.budget`, default levelbudget.js MARGIN_OBJ 39500, `o.reserve` 4400 - 500 - the block insides thin.js will hollow, for what towerlab
adds later): the effects first at effects level 0-2 (contactFlash `gap` 0 / 0.35 / 0.7 s, `glow` off at 2; pathGlow 1x / 2x /
3x apart), then the structure pass with what is left; the first effects level whose detail level fits at 8 or under (3D kept)
wins. Last, **`tools/thin.js`** takes out what nobody sees or reaches: decoration with no group never in GD's view along the
route (tools/sceneview.js, 90 units round the window), and plain grid blocks with a block on all 4 sides (route re-run, undone
if it changes; tools/holes.js counts enclosed cells as solid). Test `node tests/thin.js`, the ladder in `node tests/structdeco.js`.


**Geometry, checked (2026-11-28, `tools/decogeom.js`).** After Evgeni's play of the live scenery lab ("the blocks sometimes
lose their texture", "a lot of structures have 3d or merging issues") and the visual judge's 3D sweep, the deco is checked
by geometry, not by picture: MERGE3D (a 3D side face in another structure's cells), WEDGED (hazards facing each other in
a row or tip to tip), INTO (a spike's tip in a block), BARE (a play block with no design over it), LONG (a deco piece over
10 blocks wide). Findings and fixes:
- **Lost textures = LONG pieces.** The design merged each row of a structure into one 211 (Hellgate's floor: up to 160 blocks
  wide, centre far from where it is seen). Every bare block in Hellgate (857) was covered only by such a piece; cut into
  9-block pieces, 0 are left. The cause (GD draws an object by its centre's section) is likely, NOT confirmed in the game:
  the live scenery lab v-after is the test. `dress()` now cuts every long 211 / 1293 (`scenekit.splitLong`, 270 units).
- **3D into a neighbour.** A block meeting a structure only at a corner is one structure for the design (8-connected) but
  its own group for the 3D (`edgeGroups`): a face overlapping another group's cell by over 3 units is left out
  (`foreignFace`). Re-dressing theme hellgate's blocks: MERGE3D 18 -> 0 with depth, long depth and depth + bevel.
- WEDGED / INTO are the layout's (generators / older builds), reported to the generator thread.
- **Theme hellgate rebuilt (2026-11-28, relaunch):** the committed lab predated the fixes (MERGE3D 18, LONG 463, BARE 106).
  Rebuilt on today's code: clean. Two more: backdrop strips (tools/backdrops.js, 15 blocks wide near the ground) are cut by
  `splitLong` in the structure deco pass too, and the 3D corner wedge (693 at an outer corner where the swept face turns)
  takes the lit face's colour (right face at the bottom-right, top face at the top-left): in the body's dark shade it read
  as a dark notch with the bevel line hanging below the corner (the joint sheet, cols 62 / 145 / 174 / 294 / 409).
## Design themes (2026-11-26)

**The sides carry the design (2026-11-28, Two Moons 46 s).** Evgeni: "the 3d looks hollow again, with the sides not having the pattern". Two causes. GDLM 78 v11 was dressed on a branch without PR 25, so its corner wedges were still the body's dark shade (a notch at the top of each side face); and the lit faces were flat fills while the front runs the theme's inline inside its edge. depth() now draws the inline as a groove down the middle of each lit face (top and right, meeting at the far corner). `tools/decogeom.js` flags both: HOLLOW3D (a corner wedge whose channel matches no lit strip it touches) and PLAIN3D (a lit strip with no groove). Before the fix: GDLM 78 HOLLOW3D 79 / PLAIN3D 224, Hellgate 166 / 190, theme hellgate 0 / 68.

Evgeni: "lets set up themes, where we will see the combination of blocks, and then a sample segment with some structures
spikes and saw. (and holders and indicators)"; "in the theme we might already include [...] background or a set of
backgrounds. and background deco ( stars/clouds/geometrical stricutures) maybe also few options"; "we dont always have to
pick from the set of themes we have, we should be able to change or extend on the fly as needed when making a level".
`tools/designthemes.js`: a theme = palette (blocks, spikes and saws share its roles) + structure design + 3D + spike design +
saw design + holder style + indicator style + a set of skies + named backdrop options (`tools/backdrops.js`: stars, clouds,
skyline, mountains, geometry, rings, rays, motes, horizon, rocks). Five presets: hellgate (fire), frost (ice), toxic, void,
temple (gold); palettes toxic / void / gold added to tools/blockdesigns.js PAL.
Presets, not a menu: in a spec `"structures": {"theme": "frost"}`, per section `{"from": 120, "theme": "void", "backdrop":
"b", "sky": 1}`, a theme with fields changed (`{"theme": "frost", "spikes": "glow", "pal": {"extends": "ice", "line": [..]}}`)
or a whole new one inline (every field given, no theme). The structure deco pass (tools/structdeco.js) applies all of it:
sky colour triggers at each section start (bg, ground and the middleground 1013 / 1014: left undefined the game draws lilac
hills), the backdrop, the designs, the hazards' dressing, the holders; make.js takes each section's indicator style and an
"auto" colour opposite that section's hazards (indstyles applyColour per section: channels 970, then 960-969). The pass now
runs BEFORE the indicators, so their colour sees the dressed hazards. Channels: blocks 912 / 922 / 933, hazards 943 / 950 /
957, backdrops 880 + 4 per palette (a spec's ch0 / hazCh0 / bgCh0 lists change them).
Gallery: deco-art/gdlm_design_themes (`node tools/designthemes.js spec`, specs/lab_design_themes.json, levels/
gdlm_design_themes.gdlvl): ONE scene per theme (Evgeni 2026-11-27: "i dont want 2 pictures, just 1 full scene with pieces";
"the part should have variaty ( some big structures, hanging , stuff, some slopes, connecting structures")): `SCENE` in
designthemes.js, a text map. Since Evgeni 2026-11-27 ("i want the gameplay in these themes to be mostly above ground. with
the scene having much more structures, and more connected ones. less open space. the spikes are normal. i dont see the pieces
making the theme") the cube runs UP ON masses that reach the ground (heights 1-4, slope ramps, a step up), with pits of
spikes between them, two held islands over a spike floor, ceiling masses with hanging spikes and a small saw on a corner,
spikes and a sunk saw on the tops. Ceiling rule: a ceiling's bottom stays above the jump peak there (path top + 2 rows +
the cube). Sky 0, backdrop a.
"The spikes are normal" was the picture, not the level: the art-free render drew deco behind or under the spikes and did not
know 1889 / 503 / 1011, so the inner spike designs never showed in a cloud picture. lib/look.js now draws them (FLAT) and
the viewer draws front deco above a hazard's order (T1 order > 2) after the hazards.
Bug found on the way: a scene script (tools/scenes/*) that returned `objects.concat(out)` doubled every play object (the five
gallery scenes of this thread did); scenes return only their new objects, and make.js now drops the level's own objects if
a scene returns them (with a `!!` note). Galleries built before 2026-11-27 (holders, structure designs, block designs,
indicator styles) still carry the doubled objects until rebuilt.
Catalogue: the lego catalogue's Themes tab, one picture per theme (`node tools/designs.js cards --themes`: `levelmap.js
--clean --rows 1`, the scene from one fixed camera, cut at its ends; joined shots had seams where the camera moved).
Each theme's KIT comes first, beside its scene in the same picture (Evgeni 2026-11-27: "i wanted near each theme, the set
of objects/spikes whatever it uses"): `KIT_MAP` -- a single block, a row, an L, a hill, a spike on a block, a hanging spike,
the two saws and a big block, up out of the cube's lane, held like any island.
Marks (Evgeni: "give me a tool to mark specific spots in the scene"): a theme card's 📍 button, then a tap on the picture
Since 2026-11-27 (Evgeni: "if i click new the text is gone", "many marks ... need something like \"uve seen it\" ... and delete after improved", "send marks to chat"): a note saves as it is typed (shown "saved" / "not saved: why"); 📨 sends a theme's open marks to Claude as a comment (the comments capability); Claude sets `seen: true` + `reply` on a mark it has read (the page folds those under "✓ N seen") and deletes it once fixed; `designs.js marks` keeps every mark in knowledge/design_marks.json, the deleted ones with `fixed`.
and a note -> the page's db collection `designmarks` (fx / fy on the picture, level x / y, the scene's column and row);
`node tools/designs.js marks` (after an ArtifactData list into local/designs/marks_phone.json) prints each with what the
gallery level has there -> knowledge/design_marks.json.
The theme layout board (Evgeni 2026-11-27): one shared section above the themes, one part per kind of play
(tools/layoutsections.js: entrance, basic staircase, open / closer cube corridor, hanging structures, flying, wave, flappy
bird, ball corridors; plus the pieces and the current scene), each shown alone or together by its chip. Tap to place a
block, floor or ceiling slope, spike, hanging spike or saw; drag paints, ⌫ erases. Cells are drawn at 26 px with −/＋
zoom, with no picture under them: the first board lay over a 130 px picture and zoom never reached it ("i cant draw on the
layout properly, zoom doesnt work"). Every edit saves itself; 💾 save saves the shown parts again and says when, without
sending ("i need a save there, without sending"); 📨 sends. `node tools/designs.js layout [--apply]` reads the edits back
(sections -> knowledge/layout_sections.json). Spikes point away from what holds them ("i put spikes on the roof so
reverse them if needed"): a spike under a block with nothing below hangs, on the board and when applied (orient()). Each
section has its own note line ("give me place for comments on each of the sections"): saved as typed to collection
"designnotes" ({part, note, sentNote, at}, newest per part), sent with 📨 when changed. The wave corridor has a quick zigzag
in the middle (a turn every 2 blocks; "in the middle some different pattern like more cps"). The current scene is the
sections joined in order, built on the page from each section as it stands, so it follows every edit and is not edited
itself ("lets make the current scene the combination of the layouts for now"). The current scene takes edits too ("let me also edit the current scene and it will edit the proper section, put some soft marker on where the sections are"): a tap goes to the section under it (tools/designs_tab.js SCENE_SEGS), the joins follow and can't be drawn; a dashed line and the name mark where each section starts, a faint band each join. **＋ section** on the board ("give me option to add one more section"): a name, a mode, a size and the section it follows; saved to collection "designsecs", drawn like the others, 📨 tells Claude; `node tools/designs.js layout --apply` (after listing designsecs and designdraw into local/designs/db) writes knowledge/layout_sections_added.json and its drawing, and tools/layoutsections.js puts it in the joined scene. Between two sections a join (lib/scenejoin.js, one copy for node and the page): the floor ramps by 45-degree slopes, two corridors' ceilings merge into one sloping ceiling at both ends, and a ceiling with nothing on the other side tapers up instead of ending as a wall ("it should merge in the same y locations, where some merging is done on both entrances like regular structures"). The theme cards are rebuilt from it only
when he asks ("dont want to burn updating the whole universe for single changes"). Next: build the gallery scene from the sections, each with its mode's portal.
▶ play on a theme card (Evgeni: "theme animations, so we might see how it looks in the game if we press play"): the
gallery's saved route, 60 points a second in card units (designs.js animOf), moves the camera and a player over the
picture at 1x, 0.5x or 0.25x. Asked next: several animations to pick per theme, like the backdrop options (effects that
move: pulses, glows, drifting backdrop); a picture can't show those, so they need rendered clips. Not built yet.
Contrast (Evgeni 2026-11-27: "the background and the blocks look too alike, they should have some contrast to the blocks
and hazards"): the old skies were dark versions of the blocks' own hue and the backdrops were mixed toward the block colour.
Now: each theme's skies are in another hue (40-176 degrees from the blocks), the backdrop pieces stay in the SKY's hue a few
steps lighter (`backdrops.colours`), and the pass lifts every sky (same hue, brighter) until the block body stands out at a
luminance ratio of 1.6 (`backdrops.fit`). `backdrops.check(pal, sky)`: block/sky and block/backdrop ratio >= 1.5 (or >= 1.25
with hue >= 60 apart), hazard line vs sky >= 2; the pass prints a `!! contrast` note when a section fails, tests/structdeco.js
checks every preset. Our blocks' bodies are dark, so the sky goes mid-tone (blocks read as dark masses with lit rims).
Test: `node tests/structdeco.js`. The art-free render shows the spike / saw dressing only faintly (1889, 503 ...): judge
those in GD art on the PC or in the game.
Open: a theme from a theme kit (tools/themes/*) or from the song's mood; backdrops b and c are not in the gallery (only a); the scene's seams between shots move a little when the camera rises.

**Next (Evgeni, 2026-11-27): a "claude" design theme**, beside hellgate / frost / toxic / void / temple ("lets have a claude
theme as well (work on it later)"). Not started. Ideas to try: Claude's warm clay / orange on a cream or deep-ink sky,
the signature's robot + human motifs as set pieces, soft rounded blocks, the end-screen sign's look carried through.


### Fire backgrounds, concepts first (2026-11-28)

Evgeni (00:00): "post some possible decos, lets remember that this is a firy theme. but we want it decently contrasted from the
blocks and hazards" -- "i mean even pictures". Six concept pictures (`node tools/bgconcepts.js`, SVG, not GD objects) behind
the hellgate blocks and spikes: A ash and smoke, B volcano at dusk, C lava sea, D burnt city, E obsidian shards, F bright
inferno sky. **He liked D, F, B, A.** Lessons: the fire reads from embers, smoke and one glowing focal point (a crater, ember
windows), not from a red / orange sky; C's lava band behind the play hid the spikes (the same "background hides blocks"
note), so hot bands stay below the playfield; F (blocks as dark silhouettes on a bright sky) needs dark spikes, the orange
ones vanish. Not built yet: he said not to redo the theme backgrounds for now; build D / F / B / A as hellgate backdrop
options (tools/backdrops.js pieces) when he says.

**Backgrounds move with the level** (Evgeni, 2026-11-28: "background deco ( and effects ) may change in transitions. its common to
change the background as you go ... we can also play with it during the section ( dimming or getting lighter slow depending on
the music, or beating on the beat"; "about the extra deco items and movement, i guess we are more into the art, and how it fits
into the level"). So: a section change may swap the backdrop (one of the theme's options) and its effects; inside a section
the backdrop's channels may dim or lighten slowly with the song's loudness (tools/impacts.js heaviness per bar) and may beat
on strong hits, with colour / alpha fades on the backdrop channels only (EFFECTS.md; not pulse triggers, still untrusted,
and never the blocks or hazards). Extra moving deco pieces are second to the art itself and how it sits in the level.

## Theme card animation styles (2026-11-27)

Evgeni: "lets add several animations possible to play, in the dropdown. we will start with - static, nine circles styles".
Next to a theme card's ▶ there is a style dropdown (tools/designs_tab.js `FXS`). **static** plays the scene as it is.
**More styles** (Evgeni 2026-11-27: "some rotating movement - some pulsing effects in the cube - smaller/arbitrary slice than a single block * going up and down * beats with the song or when the player has to jump"): rotating (wheel slices round the screen centre), pulse in the blocks (light grows from each block's centre on the beat), slices (3 strips a block, the diagonal flow strip by strip), up and down (a line of light rising and falling through the rows), on the beat (every block flashes, next colour each beat), on the jumps (a ring of light out of every press of the route: an indicator). A colour picker sets 1-8 colours (more than the theme's 4 light roles are blended between them). Each style is one `light(cell, frame)` entry in designs_tab.js FXS. Play stops at the last section's end.

**nine circles** (corrected by Evgeni: "when our structure has 4 channels and it does waves, not the background"): the play blocks are split into 4 colour bands of 2 columns each, and each beat lights the next band, so stripes of colour flow along the structures.
Its colours are the theme's own light roles (glow, inner, hi, core of its palette; Evgeni: "the colors of the effect should match the vibe of the level"). Slopes light as their triangle, not a square (designs.js cellsOf, the 4th field). The animation ends with the scene. The bands run diagonally (column + row) and move every half beat, faster than the player (Evgeni: "original vibe was ... diagonal"); "nine circles, along" keeps stripes by column, one a beat.
song. These styles are a preview in the page only. The in-game version would be built with the effects toolkit
(tools/effects.js, EFFECTS.md), which is not done yet. A new style is one entry in `FXS`.

## Theme props: GD's own deco, dressed (2026-11-27)

Evgeni: "lets find some more decorations around the firy helish theme. and do we have background examples?" and "usually
the basic blocks are very bland without some kind of effect, glow, hue, screen wrap". `tools/themeprops.js`: GD's hellish
pieces from the catalogue -- looping fire (920-924, 1936-1939), skulls (1596/1597), smoke (1849/1850), lava tops
(1591/1593), chains (41, 106, 107, 498, 499), thorns (123-128) -- never placed plain: tinted on the theme's prop channels
(860-865, from its palette), lit (a big soft circle on a blending channel behind, GD's glow strip 1293 under fire and
lava), gathered in focal spots about every 16 blocks with one quiet screen in three, kept off the route (connect.js
routeCells) and off hazards. A theme's `props` list names them (hellgate has fire, skull, smoke, lava, chain, flame); the
structure deco pass places them per section. **Background examples:** `node tools/themedemo.js <theme>` -> a short lab
level with the theme's scene once per sky + background option (a, b, c), labelled, props on (`--no-props` to compare).
Open: GD's art is only on the PC, so the cloud pictures show the props as shapes; his verdict in the viewer / game; the
animated fire objects' speed; thorns not in hellgate yet (black on dark rock).

## Living scenery (2026-11-28)

Evgeni: "dragons flying shooting something behind us, war of zombies appearing here and there walking. initially can be just
the surrounding, but as it gets better it can also become part of the hazards". Plan: the Claude Doc "Living scenery in
gameplay" (`link:livescene`). Tool: `tools/livescene.js` (test `node tests/livescene.js`).

- **Events, deco only (phase 1):** `horde` (zombie silhouettes, ~9 objects each, standing on a real block top -- `ledgeAt()`:
  a block-top run 3+ blocks long, clear above, in view, no hazard on it -- legs swung on half beats, walking in steps only
  while on screen and only within their ledge), `flyby` (a chase-kit dragon flying a fixed line through the level, its
  lock-to-player trigger taken out), `strafe` (a fly-by that spits fireballs into layer B2, aimed under and ahead of the
  route). Groups 6001-6999, channels 1101+.
- **Tied to the level, never to the player** (Evgeni 2026-11-28, a rule for every animation: "animations should somewhat be
  together with the gameplay objects", no "akeward movements"): the first try locked dragons to the player (they copied
  his jumps) and floated zombies in open air rising and sinking. Now walkers stand on block tops and flyers fly fixed world
  lines; checked by FLOATING (a walker's feet not within 4 units of a solid's top) and LOCKED (a lock-to-player trigger on
- **Scene switch, sea, sky islands (2026-12-14, after the SM build notes):** a switch between two scenes never mixes their scenery (it was
  every layer of both at half alpha for ~1.5 s: a wreck in a burning city). bgart `scene()` fade = [xIn, xOut] switch points: the old
  scenery fades out nearest first, the new sky + under rows fade in on top (`order` lifts their zo), then the new scenery grows in
  farthest first; bgdress / bgartlab pass `order` and switch at the same x; tests/bgart.js checks the order. The beach sea has depth
  (light horizon to dark shore, wave lines, glints, foam), not one band. Sky islands: deeper sky, no horizon glow behind the cloud sea,
  blue-white near clouds, waterfalls as strands ending in spray; floating kinds (island, boat, cloud ...) never get a base (`FLY`).
  Render deco/bgart/fix_switch_sea_sky.jpg. Laptop GD run 3 (c7fbacc9, #711-713): cleared, 80 s in 87 s; shelves solid, feet
  fixed. Its notes fixed after: a trees row with no ground of its own gets no depth spread (canyon prickly pears hung 26 units up),
  pear pads overlap, frame pieces (boughs, chains, ledges) hang from a stem rising out of the view top (GD shows more sky than our
  render), near clouds tinted blue, a softer sea horizon line, no falls on the far small islands.
  our groups).
- **Placed where it can be seen:** `openBand()` = a band in GD's cube camera view (player 205 over the view's bottom, view 320
  tall, lib/camera.js) for the event's whole length, mostly clear of blocks and hazards, and (sky events) 35+ units off the
  route's own heights. Finding: Hellgate 5-55 s has ONE strip of sky that passes (47-50 s, for a 62-unit dragon); dense
  levels need small actors and short (3 s) sky events, or events in the open parts (auto, flights).
- **Silhouettes:** the kit's creature colours pulled 70% to a dark backdrop tone (`hellgate_chase.kit({tint})`), so a
  dragon behind the play never reads as a hazard (the first try, in the kit's red, sat by the spikes looking like one).
- **Checks (`check()`, `node tools/livescene.js check <level> --route-of <base>`):** FAKE HAZARD (fire-coloured deco on a
  front layer by the route), IN THE WAY (our pieces on a play layer within 60 units of the route), BUDGET (1500 in 10 s),
  CROWDING (events under 8 s apart), HIDDEN (an event with no open band in view), FLOATING, LOCKED.
- **Lab:** `node tools/livescene.js lab` -> `levels/lab/gdlm_lab_live_scenery.gdlvl` (GDLM 44 + a horde at 6-19 s and a
  strafe at 47-50 s; same gameplay, its route copied). The viewer draws movers where they start: the walking and flying
  show only in GD or video.js.
- **Open:** placement by song impacts and feel (impacts.js, feel.js) and the theme kit's creatures; a make.js deco stage
  `"live": true` (off by default); the zombie in GD art terms checked in the game; phase 2, events that turn into hazards
  (presses first, a ~1 s warning glow).

### Creatures move by the level's objects (tools/grounded.js, 2026-11-28)

Evgeni, on Hellgate's chase: "it seems like they are jumping on air" (demons locked to the player's y), "the dragons are
jumping too. they should be like part of the level", "if we follow the route, the gravity and motion will feel weird. cube is
easy its symmetrical. such demon is very awkward in its relation to the other objects", and as a rule for every session:
"animations should somewhat be together with the gameplay objects". So:
- **walkers** (demons, zombies, anything with feet): `grounded.runner` -- on the player's own footing where the player is an
  upright cube on the ground, else on the highest block top under them at or below the player's height (the ground if none);
  a jump up (a cube's gravity, a little over the top), a fall down. Never floating, upside down, or flying with the ship.
- **flyers** (dragons, birds): `grounded.glide` -- a terrain line (route height or the floor + 15, averaged over 1.6 s), eased
  moves every ~0.6 s; no single jump shows. The kit's old +-30 drift is off by default (`drift: true` brings it back).
- the running bob moves the body only (hellgate_chase.js `body` group): feet stay on the ground.
- as move triggers (`grounded.moves`, Douglas-Peucker 2 units: ~12 triggers per second of jumping), never lock-to-player y.
- `node tools/grounded.js check <level>` lists every 30+ object group locked to the player's y for 2 s+ (report.js note
  "floating creature"); every level in levels/ was clean after GDLM 44 auto was moved over. Test `node tests/grounded.js`.
- **Planned, in view, never through blocks** (Evgeni, on the first runner: "sometimes they drop off screen", "they go through a
  lot of blocks"; then "maybe they are flying towards the player? from left to right ... pure movement"): `grounded.walker` --
  a cheapest-path search over 0.05 s steps where the walker may run a little faster or slower than the player (its dx in a
  range) so it always stands on a block top inside the camera window (lib/camera.js), with room for its body and never on a
  spike; faded out only where nothing fits (GDLM 44 auto: ~12% of the time). `grounded.flyer` -- a hovering flyer's height
  in view and clear of blocks. `grounded.pass` -- a fly-by: in from the left behind the player, out on the right, one sloped
  line (+ a dip) clear of blocks along the whole sweep; a pass may come 0.3-0.6 s earlier or later to find open air.
  hellgate_auto.js `--dragons flyby` (default) / `hover` builds both for a side-by-side look.
- livescene.js places its hordes in open space without a floor yet: next to move onto `grounded.walker`.

## Block lights: a calm light on the blocks, by section (2026-11-28)

Evgeni, on Hellgate's gameplay: "i want some kind of effect on the blocks on the whole level. changing per sections or
sometimes less. maybe gradiant in change" -- "not too junky for this one, usually fitting the style" -- "(no pong)".
`tools/blocklights.js`, run by the structure deco pass (spec `"structures": {"lights": true | false | {amount, styles}}`,
on by default). Only colour triggers on the section palette's light roles (line, glow, inner, core, hi), group 992. The
bodies never change, and there are no pulses or flashes. Styles: **breathe** (glow swells and settles over 2 bars),
**bar** (rims warm on each bar's first beat, then settle), **drift** (glow and rims slide 25° in hue over half the section
and back), **rise** (glow builds bar by bar toward the section's end), still (only when asked). Picked by section kind:
break and calm sections breathe or drift, drops get bar or rise, grooves drift or bar. One section in three keeps the style
before it, never three in a row. Every section opens with a one-bar fade to its palette, so neighbouring sections blend.
`node tools/blocklights.js <level> --spec <spec> --apply` puts them into a finished level without a rebuild (GDLM 44 v13:
drift, drift, breathe, drift, breathe, bar, drift, 80 triggers, gameplay identical). Test `node tests/blocklights.js`.
Open: his look in GD (the viewer shows colour triggers; GD is the truth), and a rating per style like the Effects tab.


## Asymmetry around obstacles (2026-11-28, round 1)

Evgeni: "i wanna think how assymetrical structures around spikes or blocks can help". Our deco is symmetric round every
obstacle (the same frame both sides), so it tells the player nothing about direction or timing. `tools/asymlab.js`
(-> levels/lab/gdlm_asym_lab.gdlvl, `--shots` -> local/shots/asym_lab/) puts six stations side by side, deco only:
1 symmetric (today), 2 heavy behind (a slanted mass after the spike, a light lip before), 3 narrows in (steps shrinking to
the take-off block: the shape is the timing cue), 4 own crowns (each spike of a triple dressed differently), 5 leans up
(wedges tilting up before a rise), 6 leans down (wedges tilting down after a drop). Lit edges on slants: the line-colour
copy of the wedge 3 units up, behind it (`litTri`). Open: his pick, then the chosen ones as options in the deco pass
(structdeco.js), placed from the route (take-off points, rises, drops).

## Glow and light on blocks, and hazards that stand out (2026-11-28, round 1)

Evgeni: "what about glowy designs? the current thing in the themes like nested is not bad. but we can explore more. the
blocks have room for improvement in some glowy or some lighting"; and "our saws are really dim hazards. we could make much
more energetic, and highlighter things". GD's own block glow (the blur round every block) is off since the same day (key 96,
"Geometry, checked"): light is placed on purpose, from the soft strip 1293 on blending channels.

`node tools/glowlab.js [--pal toxic] [--design "nested frames"] [--shots]` -> levels/lab/gdlm_glow_lab.gdlvl (auto), frames in
local/shots/glow_lab/. Seven block lights on one set of structures (shelf, step, slope, hanging piece): today, halo (thin glow
outside every edge), inner rim (light inside every edge), top light (hot top, soft wash down, shadow from the bottom), neon
(one bright tube inset, glow both sides), lamps (small lamps in inside blocks), backlight (wide soft glow behind). Then five
hazard looks on a shelf: H1 today (layers / sawforge in the blocks' palette), H2 own hue (a hot hue against the blocks),
H3 blazing (opaque glow, white cores), H4 white-hot (white edges), H5 lights up (H4 + a glow it throws on the shelf and the air).

Findings so far: hazards in the blocks' own hue are what made them dim -- a hazard needs its own hue (and value) against the
structures, as "Colour by role" says for the sky. Open: the halo / backlight strips end square at outer corners (1293 has no
round piece; a corner piece is needed), and the viewer draws glows weaker than GD. Waiting for his pick; the chosen ones go
into tools/structdeco.js as options (STYLES / HAZARD_LOOKS are exported for that). In the catalogue's Designs tab as "Block lights" and "Hazard looks" (cards: `node tools/designs.js cards --glow`; run it before a page build on a computer that has no glow cards yet, or the build leaves them out).

## Backgrounds that carry the vibe (2026-11-28, backdrop lab)

Evgeni: "we could really project the vibe with effects, the layout and layoutdeco is like the book we need to 'color'
around to provide the vibe. our backgrounds are pretty weak so far too." `node tools/backdroplab.js [--round 2] [--shots]`
-> levels/lab/gdlm_backdrop_lab.gdlvl (round 1: five backgrounds behind the same structures) and gdlm_backdrop_lab2.gdlvl
(round 2: the depth background in five colour schemes, `SCHEMES`); cards in the catalogue's "Backgrounds" group
(`designs.js cards --glow`).

His verdicts on round 1:
- **2 depth: the most solid** -- "it is 'clear' in its contrast view. with crisp separation of objects (doesnt look
  pixelated). the colors are not amazing as its close to the blocks but its decent." A sky bright at the horizon, three
  flat ranges each a step darker toward the viewer, big plain moons: few large flat shapes with clean edges read as crisp.
- **4 graphic: out** -- "just unclear everything, both colors and its all bad" (striped sun + grid floor: thin lines and a
  warm disk fighting the blocks).
- **3 light + fog: too chaotic** -- "without clear pattern like random lights, without a feel to the pattern": shafts at
  random angles and widths read as noise; light needs a rule (even spacing, one fan, a rhythm).
- **5 a place: not bad, "bit more empty"** -- one ruin is not enough; a place wants more of itself in view.
Rules from it: background colour away from the blocks' hue (round 2 tries teal, ember, cold dawn, green); big flat layers
with clean edges over many thin lines; no thin line patterns behind gameplay; light in a clear pattern (a rhythm or one ordered fan), never random.

### Round 3: the hell ladder (2026-11-29)
Evgeni: "For hellish theme with need hellish colors ... most/almost all the way. For softer music like in the beginning we can
think to put something softer, but for the speedy we need more hellish and faster paced deco." **Rule: a theme's colours hold
the whole level; the song's energy moves along a ladder inside the theme, never out of it.** `node tools/backdroplab.js
--round 3 --shots` -> levels/lab/gdlm_backdrop_lab3.gdlvl: the depth background in five rungs (`HELL`, lvl 0-4): calm smoulder
(dim wine reds, still) -> embers (a few drifting) -> hellfire (red horizon, lava glow on the ground) -> inferno (flame tongues
behind the far range, dense embers) -> inferno, fast (hottest horizon, ember streaks, fastest drift). "Faster paced" = more
pieces and quicker drift (bob triggers, 3 s -> 1.1 s), never flashes. Pick a rung per section from its feel (FEEL.md energy);
neighbours one or two rungs apart. His verdict (2026-11-29): "all look ok in backdrop. depending on the vibe (very dark, very lively hell)" -- all five rungs are good; the rung follows the vibe wanted, from very dark to very lively hell.
Then (2026-11-29): "you use this ugliest red on purple style just to trick me? -.-" -- the lab kept the void purple blocks
in every station; on a red sky they clash. **A backdrop is judged with blocks and hazards of its own theme**: round 3 now
uses charred blocks with ember lines and gold spikes. (Not caught by a tool yet: roles.js checks contrast, not whether the
block hue belongs with the sky's.)

### The hell ladder in the level (2026-11-29)
Evgeni on the full Hellgate: "make the background a bit more darkish and lava-ish. Today it's the basic or something very not
that exciting. It has to feel dark and fiery as a background." The hellgate theme had purple skies and the generic
mountains / geometry backdrop. Now (`tools/hellsky.js`, test `node tests/hellsky.js`): the theme carries `ladder: "hell"` and
charred blocks (`pal: "charred"`, round 3's HELLBLK: dark rock, fire in the lines); the structure deco pass draws round 3's depth
background over each hellgate section on ONE set of channels (860-868, embers group 7900+), each section fading to its rung's
colours over 1 s at its start. The rung comes from typebuild (`hellsky.rungOf`: break 0, entry 1, groove 2, build / drop 3, the
main drop 4, the silence 0), so the heat follows the song inside the theme. ~7k pieces on a 180 s level. Open: his verdict in
the game; the background colour 1000 is near black, check it is not lost behind the dark ground.

## Deco taste judge and judge-driven lights (2026-11-29)

A judge fit on his verdicts (knowledge/deco_taste/README.md): 11 picture features from his own words, 76% agreement held out
(his rules alone 79%, chance 50%), each low score comes with what is wrong, where and the knob to move. `tools/decoround.js`
runs it inside generation: block lights 4.3 (glow lab's best) -> 6.8 in two rounds, light kept inside the block ("capped to
the block"). Page to rate them: `link:decotaste`; his ratings refit the judge.

Round 2 (same day): animated combos -- breathe, a light running round the edges, a sweep through the blocks, spikes that beat,
mixed -- as looping clips on the same page (`tools/decoanim.js`, knowledge/deco_taste/README.md "Animated combos"). Lights now
cover slope slants (his marks on every round-1 light).

## The goal: deco tools that guide a creator who is not an expert (2026-11-29)

Evgeni: deco is likely the bottleneck ("there is a limit I can reach with deco that is infinite"), and the tools should
"coherently help the user, even if he's maybe not the best, like me, and have some tools to assist with him and give the
ideas to guide him" -- not open-ended, and "not an end state yet". So every deco tool answers three things for the person
in the loop: what works, what to fix, what to try next -- each in plain words, with the principle and why.
- `knowledge/deco_taste/guide.md` -- the principles (one lead motion, hazards match the blocks, light from the outline, never
  empty, no popping, visible, palette colours, whole outline, smooth falloff, on the beat), each with the note it came from.
- `tools/decoguide.js` -- `advise(look)` -> keep / fix / next lines; the deco taste page shows it as "💡 what to try" under
  every clip. A new note of his becomes a principle in guide.md and a rule in decoguide.js in the same change.
- `tools/decoprofile.js` -- whose eye the judge scores with: `evgeni` (knowledge/deco_taste/, his verdicts) or another
  person's profile (knowledge/deco_taste/profiles/<name>/; `default` = rules only). `GDLM_DECO_PROFILE=<name>`.
- `tools/decopacks.js` -- a deco style as data (palette, block / spike design, light, motion knobs), built-in `workbench` =
  his best-rated so far. Later: packs others contribute; not wired into the generators yet.
Next: round 3 built from the guide's "next" lines on his top picks, so each round is the guide's suggestion + his verdict.

## Colour combinations: why ours looked like PowerPoint (2026-11-29)

Evgeni: "I don't know if we are using anything specific or just randomly putting colors, but it's like PowerPoint."
**What we did:** each design theme's block palette is one hue (fire, ice, toxic, void, gold), and each theme has three skies
picked for contrast against the blocks, each a different hue (frost: orange, magenta, green). typebuild gives each section
kind its own theme (calm = void, drop = hellgate, break = frost) and rotates the skies, so a level's section base hues went
188 -> 288 -> 20 -> 210 -> 257 -> 40 -> 300 -> 328: 5 families, 4 of 7 changes to an unrelated hue. `tools/palettecheck.js
themes`: 14 of 15 theme skies break a rule (no dominant family, or blocks 40-80 deg off the sky).
**What GD creators do** (GD Creator School colour series C1-C4, the GJ editor guide, RobTop's Jumper / xStep in CRAFT.md):
one dominant family with accents sparingly; schemes are analogous, complementary, split complementary, triadic; polychromatic
"easily becomes messy"; ground the sky's hue and darker; one hue per section, switched at portals / phrases; glow not near
white; most important thing = most contrast. Rules as data: knowledge/deco_taste/guide.md "Colour combinations".
**The tools:** `tools/palettecheck.js` (`check` a section palette, `checkLevel` a level's sections, `harmonSection` /
`levelPlan` = the harmonised version: sky + ground in the blocks' family, one small split-complement accent for orbs /
portals, one theme family per level with a small hue walk between sections); `decoguide.adviseColours` says it in plain
words. Before / after on the deco taste page ("Colour combinations"): 0 of 15 harmonised skies break a rule.
**The orchestrator decides the colours** (Evgeni 2026-11-29: "color should be decisions, I guess, by the orchestrator
providing a palette or whatever, and maybe for the section to do whatever it needs with that subset"). typebuild makes ONE
level palette (`palettecheck.levelPalette`: a base hue -- the drop look's block hue unless the brief says `"palette": {hue,
accent, walk}` --, one accent at the split complement, and a subset per section: a small hue walk and a value step by its
kind, the drop brightest, one sky per kind so structdeco's 5 backdrop slots hold). Each section keeps its look's design, 3D,
spikes and holders and recolours its blocks into the level hue (`sectionTheme`, `recolour`: every role keeps its value and
saturation and its offset from the base, clamped to 22 deg). `"palette": false` = the old per-look skies. The palette goes
into the spec (`spec.palette`) for later stages (backdrops, effects, Hellgate's hell sky). The judge reads the colours back
from the built level (`palettecheck.js built <level>`, `judgeLevel`: sections cut at the sky's colour triggers): report.js
"Colour" line + a "colour" note, never a gate. GDLM 76's gameplay dressed both ways (tests/palettecheck.js): 3 of 9 sections
and 2 level issues before, 0 after.
**Open:** (1) the numbers (70%, 40-80 deg) come from guides and two RobTop levels; measure rated 2.2 levels' section palettes
on the PC (header + colour triggers per section) and refit them. (2) The harmonised skies are calmer but risk a flat,
monochrome look (C3 warns about it): his eye decides, then designthemes' skies and typebuild's looks follow.


**Mud (Evgeni 2026-11-30):** "green + poop color together look bad. teal seems to mix better with darker things, but i think not in the yellow range" (a teal block under an olive-yellow sky). palettecheck rule `mud`: a green / teal (hue 80-200) beside an olive / mustard (40-75) or a dull brown (20-40), neither under value 0.25, is a soft warning; `levelPalette` turns its accent on round the wheel until it is clear. First sweep: 1 of 70 levels (GDLM 73 sunny streets, a green ground under yellow blocks, 4 of 7 sections). He called it partly taste: a warning, never a gate.
## Deco chunk variants: our deco labs on a real level (2026-11-29)

All looks (ThroughHell's parts and joins, themes, these variants) now play side by side on the deco workbook: DECOBOOK.md.

Evgeni: "lets even start on 30 second chunk based on all our latest deco ideas, we could have several tries for different
patterns/deco/effects and compare"; "i never saw our latest glow/structure effects/deco on blocks ( skeletons / birds / dunno )
being actually used effectively". So: one 30 s gameplay chunk (`briefs/44_deco_chunk.types.json`, Hellgate song 27-57 s,
typebuild, one solve), dressed five ways by `tools/decochunk.js` (VARIANTS; extras in `tools/scenes/decochunk.js`), every
variant reusing the base route through `make.js --look`, so only the deco differs. Page with the five clips in lockstep, a
rating and notes per look (db `chunknotes`, 📨 send): `link:decochunk`.

- a today: the pipeline as it is. b breathing light: his best block light (outside/6/round/0.5/all) breathing on 2 beats,
  spike halos (1889) from each spike's own base in phase, per-section lights off. c living hell: today + zombie horde, dragon
  strafe on the drop, a fly-by at the end. d dark, lit from above: rung 0 all through, glow lab "top light". e: b + c, the sky
  climbing the hell ladder with the song.
- Object budget: decoround's round light (5 disks every 2 units of edge) made 74k objects on this chunk; `capsules()` draws
  the same falloff as one stretched disk (1764) per edge and ring, plus one per slope slant: 1.4k pieces.
- A dense level has no open band for a whole fly-by (livescene openBand), so the dragon then flies a fixed line 120 units over
  the route's highest point there (the scene's `sky()`); in the videos it mostly passes along the top edge -- open.
- Times (cloud): typebuild of the chunk 50 min (the ship's slide blocking ~5-10 min a seed, use `--seeds 5 --min-seeds 3`);
  each variant 15-40 s; each 30 fps video 32-39 s. Any built level can be the base: `--spec specs/X.json`.

### Round 2 (2026-11-30): coherent, then energetic

His verdict on round 1: "all bad. the colors are too similar to the ground. the contrasts are too strong between some
structures. in the middle there is a black bulb. if its mountains it has to be coherent"; and for Hellgate (via the
coordinator): "energetic a bit more than we do usually ... the glow and pulses was a good step in feel ... less spaces around
the map without anything". What was behind each:
- **A channel clash (a bug in every hellgate-themed level):** tools/hellsky.js used colour channels 860-869, and
  tools/themeprops.js uses 860-865. Until the first section's colour fade, the mountains took the props' colours, so the
  opening range came out peach-white next to black blocks. The sky is on 1150-1159 now, and tests/hellsky.js fails if the
  two ever overlap again.
- **Not coherent:** hellsky drew a new range and moon in each section, at rungs 0/3/0/4/2 and hues 344-14, so it read as
  five different places. `structures.sky: {continuous: true, moon: false}` draws one horizon and one range through the whole
  level, and the sections only fade its colours. Neighbouring rungs only (2-3), one hue.
- **The black bulb:** the moments put a darkHandoff (a blackout with a dark ball flying in) at the middle section change,
  and the sky top is near black where the ball section's camera climbs. The coherent base keeps only cameraBreath, and in
  continuous mode the sky top is lifted halfway to the far range and the ground to the mid range.
- **Blocks the colour of the ground:** the charred palette's base [26,8,8] sat on a ground of [10,2,2]. The base lifts the
  block body to warm rock (78,30,22 / 52,18,14).
- **Section effects:** typefx's clouds and screen frames drew the "city" bars. They are off in the base.
- **Energy:** his best light (capsules) breathing every 2 beats, spike halos in phase, rungs 2-3 (lava glow, flame tongues,
  more embers).
- Open: the big block bodies of the ship stretch are still wide plain areas ("spaces without anything").

### Round 3 (2026-11-30): one floor, one sky
Evgeni on round 2: "they all seem like they have a cut in the middle it looks bad / if we hide the background or do something
i think we just to do something over all of it. this half old half new looks ugly". Two causes: GD's own ground (hexagon
tiles) under our designed structures (the bottom third of every cube screen looked like another level), and the hell sky's
horizon strip ending at y 330 with the fog band's top at 150, mid-screen once the camera rose. Fixes:
- `structures.floor: N` (tools/structdeco.js): an options trigger 2899 hides GD's ground and middleground (161, 195;
  confirmed in GD; the ground still holds the player) and N rows of deco cells under y 0 are dressed with the structures,
  so blocks that stand on the ground grow out of the same floor. Past its end one wide slab, its centre inside the level.
- hellsky continuous: the horizon gradient y -60..560 and the fog 20..260, so one sky covers the whole view; a wide last
  piece covers the run to the end wall.
- GD puts a level's end 90 units after its LAST OBJECT'S CENTRE, deco included (lib/physics.js makeWorld): deco drawn past
  the gameplay lengthens the level. Cover the tail with one wide piece whose centre stays inside instead.
- The check: `tools/bgseam.js` (rules.js "background"). First sweep (58 levels, most without a current route: a ghost run on the ground): GD's ground beside designed structures in 27, a sky layer's edge mid-view in 13, the sky stopping in view in 19; round 2's F is flagged (ground + the fog band's edge), round 3's F is clean.
- Open: the mesa tops of the ranges still form flat lines; the floor's tail slab is plain.

### Round 4 (2026-11-30): a smooth sky that pulses, brighter rock

Evgeni on round 3: "there are sometimes orthogonal cuts on the background ... if it was smooth it would be nice ... maybe can
try some small pulses on those mountains" and "some effects in the structure (we have many can do some soft) / we need the
structures more vibrant in general". The cuts were three things: the flame tongues (1293 strips 30-70 wide with hard sides),
the lava glow drawn per section (a vertical edge at each section change), and splitLong overlapping see-through 1293 pieces
by 0.3 units (a bright line every ~270 units). Fixes: hellsky continuous draws `peaks()` (two slopes per peak, overlapping,
no flat tops), no tongues, one lava glow; splitLong no longer overlaps 1293 pieces; `sky.pulse` adds a blending copy of the
far and mid ranges on channel 1159 that the deco chunk scene lifts on every beat (`skyPulse`). The rock went from
[78,30,22] to [150,44,24] with the glow lab's "inner rim" inside every edge. bgseam.js got CUT (narrow tall glow strips).

### Round 5 (2026-11-30): calmer, even, moving

Evgeni on round 4: "its a bit too flashy, maybe every strong beat or just somehow slower / the structure is not consistent in
color / there is still no movement in the structure (no moving wave, beats, something fiery)". The uneven colour was the
glow lab's "inner rim" (a lit strip inside every edge, on top): a 1-block structure is all edge, so it glowed through,
while a big wall stayed dark inside. Fixes: inner rim out; the sky pulse and the breathe on each bar's first beat (B and E:
every 2 beats); the scene's `wave` -- one blending square (211, T2) per column run of block cells and the designed floor,
one group per world column (5000+), all at a rest alpha 0.35, and once a bar a wave rolls through the view left to right at
700 units/s (rise 0.35 s, fall 1.4 s). A wave must run well past the view (it once stopped in view and left a hard edge),
and per-cell soft disks (1764) bled into blobs past the blocks and sat under the walls' interior: squares, not disks.

### Round 6 (2026-11-30): seams you can see, one colour, a full ending, no empty views

Evgeni on round 5: "the patterns on the structures are too soft, i dont see them at all, more visible / and still there
are different colors on hte sections / also in some places the background is just squares idk what happens in the end /
some very empty sections - as a rule we need to check for such, and think how to add more deco or structures".
- Patterns: the wave's resting tint (T2, alpha 0.35) lay over the panel seams. The wave is now on T1 zo 9, under the seams
  (zo 11), rests at 0, and the even glow went into the rock's colour (base [186,64,30], deep [134,46,22]); the seams are
  2.6 units wide (structdesign SW, was 1.4) in a darker inline [24,5,4].
- Colour per section: one hell rung through the chunk (the rung changed per section); the wave a narrow heat streak (rise
  0.12 s, fall 0.35 s, opacity 0.3: its 1.4 s trail had tinted half the screen, so one part of a wall read brighter).
- The ending: the mountains end in one long low ridge (hellsky `peaks` tail, 1600: its centre at the range's end, its slope
  running 800 past), the horizon, fog and lava glow in one wide tail piece each (the strips stop where it starts: see-through
  1293 overlaps draw bright seams), and the floor's slab past its last block is 3000 wide in the floor's deep colour with
  its row seams and lit top line. All centred inside the level, so it is no longer.
- Empty views: `tools/emptyview.js` (rules.js "empty views") rasters the view along the run in 30-unit cells against the play
  layers (B2 up, glows and anything under 30% opacity left out) and flags 1 s+ with a 6x6 block hole and under 60% filled;
  on round 5's F it found the ship stretch at 11-12 s (his screenshot) and the run-out. `tools/bgfill.js` stands a background
  tower in every such hole as the level is built (scene `fill`): a dark silhouette of the rock on B2 from the floor or hanging
  from above the view, a lit outline, a cap, glowing windows. Round 6 F: the ship stretch is filled; the last 3 s (the run-out
    past the last jump, 26.3-29.5 s) still flagged in the first build. Fixed the same day (the coordinator: background deco
  needs no extra length): a run-out skyline (bgfill `runout`) -- 3-4 towers built in the 300 units past the last gameplay,
  each in its own group locked to the player's x at 0.7-0.97 (scenekit lockX), so they start on the right of the view and fan
  out slowly into the end screen while their build positions stay inside the level. emptyview passes, F stays 29.1 s.
  Gotcha: every object counts for the level's end, triggers too, and structdeco's floor and sky run to the furthest object +
  600: a scene object (a tower, an alpha trigger timed past the rock) beyond the gameplay pushed the end out 0.9-1.4 s.

### Round 7 (2026-11-30): cracks and lava

Evgeni on round 6: "i still dont see any clear patterns, its too soft. the buildings and deco look nicer. im thinking some
more deco in missing places. some lava things flowing from top to bottom here and there in the structures especially where
its empty, behind the gameplay". `tools/lavafall.js` (scene keys `cracks`, `lava`):
- cracks: from 28% of the open-top cells a crooked walk down through the rock (blockart's veins), a soft glow under a hot
  tapering core, on T1 zo 12-13 above the panel seams: a pattern that reads at a glance (45% of cells read as lightning).
- lava streams down the rock: from an open top down a column of 3+ cells, one every ~7 blocks, over the design (T1).
- lava falls in empty sky: from the underside of rock above the player's band (or from above the view) down to rock or the
  floor, on B2, never across the route's band +-60 (lava there reads as a hazard), with a splash glow.
- fountains (round 8; Evgeni: "in the middle of gameplay we need some more deco too ... the lava to go behind the game play as a
  soft fountain"): `fountains()` -- every ~9-12 blocks, in the column with the most air nearby, a jet from the floor up to
  55-85% of the room under the roof (2+ blocks left for the crown), opening into two curtains of drops falling back; on B3
  behind the towers and every play object, a dark-red sheath at 0.6 so it reads on the bright sky and a blended hot core; it
  may cross the player's band since it is faint and far. A band runs UP it every 2 beats. Short where corridors are low.
- flowing: every lava column is cut in 15-unit segments in 4 groups by height; every 2 beats a bright band runs down
  (alpha triggers), the groups resting at 0.55.

## Worlds from a section's request (2026-11-30)

Evgeni: "create like 20 variations now all around the same hellish theme ... there is some relations after the pace of
patterns, how glowy, compared to the vibe of the song. some things the section might need to 'request'".
`tools/worldgen.js` turns a request {energy, glow, pace, dark} (each 0..1) into a whole bundle for tools/decochunk.js:
energy = the hell rung, the sky's value and which effects (calm: cracks, spike glow, breathe; hot: fountains, lava, sky
pulse, the heat wave); glow = the light layer's opacity (+ spike glow); pace = how fast the light pattern on the blocks
steps (a step a beat or every 2) and changes (every 1, 2 or 4 bars), and which patterns (slow: breathe, big chess, swaps,
rise / fall; fast: chess, strips, diagonals, up-down). The rest (background world, material, spikes, saws, holders,
props) is drawn at random from what fits. `variants(20, 1)` spreads 20 requests over the space: decochunk ids w1-w20,
on the section looks page (`link:looks`). The 20 levels are not in git (the viewer's
levels.js is past 60 MB): rebuild with `node tools/decochunk.js build --spec specs/44_hellgate_short.json --only w1,...,w20`
(~22 s each). Open: which request fits which song moment -- the section's own request from tools/sectionlook.js energy.

## Hazards apart from the background (2026-12-11, the default)

Evgeni on Hellgate 1:30 v11: "its hard to tell from background to the actual hazards ... super black or thoe fountians, just
look like hazards ... the background seems way too random ... as if the whole screen is one big board with holes ... the
patterns on the structures are barely visible and seem to be moving very slow". What was wrong, measured on v11's GD-art frames:
hazards wore the section's structure palette (a red spike on an orange block), bgfill's towers and the hell sky's ranges were
near black, the fountains white-hot, and the structure light sat at opacity 0.2-0.3 stepping every 1-2 beats.

Three directions were rendered side by side (A black hazards + board, B own-hue hazards + board, C black hazards + sweeping
bands; frames in project files deco/contrast/). His pick: **C**, now the default for every dressed level (`spec.structures`):

- `spec.contrast` (tools/structdeco.js `contrastOf`, default `{hazards: "black", board: "bands", pace: true}`, `false` = the old look):
  `hazards: "black"` = near-black bodies, a white-hot rim and core, a glow in the hue opposite the structures (`"hue"` = one bright
  reserved hue instead; `hazardHue` fixes it); `board` = a screen-wide board of 120-unit background tiles (B3) over the camera's view
  along the route, each tile a dim resting panel + a light in the structures' pattern families, tiles touched by play objects left
  out (`tile`, `boardOpacity`, `restOpacity`, `boardRgb`); `"bands"` = the sections' motion styles become sweeping bands
  (diagonal, rise, antidiag, fall); `pace: true` = the light steps every half beat, rests near dark and is near full strength, in
  the fire hue (`light`), never white.
- With the board: the halo light, its breathe, the fiery wave, the glowing cracks and lava streams, the structure glows (rim, lamps, neon), the lava fountains and bgfill's towers go (`contrast.keep` brings one
  back); the hell sky's ranges are lifted (`skyBright`, default 0.45) so nothing big behind the play is near black.
- The structure pass takes an object budget by itself (what is left under tools/levelbudget.js's 39.5k mark after the gameplay and
  the scene, less a 200 reserve, after taking out the scene deco never in view (tools/thin.js; the block insides are hollowed after the pass and counted in); `structures.budget` / `reserve` to set it, `false` = none) and steps its detail level down to fit.
- Check: tools/hazcontrast.js (BLEND / LOOKALIKE / HOT), rules.js "hazard contrast".

## Walls, rims and flight arrows (2026-12-12)

Evgeni 2026-12-12, with reference shots of top community levels (an extreme in the top 70, Astral Divinity): wall
structures "just more interesting than the block + slopes ... much cleaner corridors and gameplay"; a clear split between
the background and structures / hazards ("the outline + small shadows, or clearer edges and consistent coloring"); ship /
UFO "arrows" that show the general path ("the wave is usually obvious so no need"); deco mostly behind the play,
sometimes in front; "people dont leave almost any space on the structures with nothing". This thread owns the deco
pipeline now (the minimal-spikes thread folded in).

- **Walls** -- `tools/sectiongen.js` `wallFill(map, path)`, run by make() after the seed loop on the replayed path: a
  platform the route only touches from one side (above it, or under a roof piece) grows into a wall down to row 0 (or up
  to the top), only through empty cells and hazards, its side columns already block or hazard; kept only if the planned
  presses still clear (`o._check`). `r.wallGrown` = cells added. First test (40 cols, hard, seed 3): opencube +24, ball
  +24, staircase +5 (thin 1-column pillars: watch these), fly / flappy / hanging / wave / stepball unchanged. Off:
  `walls: false` or `GDLM_WALLS=0`. Built levels need a typebuild rebuild to show it (GDLM 114 walls demo).
- **Rim + shadow** -- `tools/structdeco.js` `separation` (default on, `{rim: 4, shadow: 9, dx: 5, dy: -5}`, `false` = off):
  the structures' outline loops (`tools/outline.js` loops / inlines with a negative offset) drawn just outside as a dark
  rim (channel 836, the first section's deep colour at 18%) and a soft black shadow (837, opacity 0.45) offset down
  right, on B2 behind the blocks, none on the floor line. GDLM 110: 120 outlines, 1860 pieces. hazcontrast on GDLM 110
  vs main's copy: BLEND 177 -> 8, LOOKALIKE 53 -> 46, HOT 32 -> 0 (the rims add no lookalike).
- **Path arrows** -- `tools/patharrows.js`: chevrons every 75 units along the route's ship / UFO ticks (never wave /
  swing), pointing where the general path goes (UFO hops averaged over 0.3 s, ship over 0.12 s), none in the first
  0.25 s of a stretch, none within 35 units of a block or hazard; channel 838 (a pale tint of the section light, 50%),
  B2. make.js runs it after the structure pass in both the full make and `--look` (dressed levels, `spec.pathArrows`
  false = off). GDLM 110: 84 chevrons on its UFO and ship. rules.js "path arrows" flags a dressed level's ship / UFO
  stretch over 1.5 s with none.
- Open: a dense pattern inside walls (no empty structure faces; the object budget flattens insides at detail level 8),
  deco in front of the play only now and then at the edges (tools/overplayer.js is the guard), a moving pattern in the
  theme colour (from the minimal thread), checks for a missing rim and for walls on built levels.
## Background art kit: trees, clouds, cities, hills in layers (2026-12-13)

Evgeni (2026-12-13): "how do people do real art in the background, like good looking trees, clouds, cities, layers". How GD
creators do it, and our kit for it, `tools/bgart.js`:
- **A picture from a few primitives**: disks (497) for canopies, clouds, hills, moons; squares (211) for trunks, buildings,
  windows; right triangles (693) for pines, roofs, mountains (an isosceles peak = two halves + a thin seam bar under the seam);
  vertical gradients (1293) for sky, haze and glow. Each element is a few dozen pieces at most: round tree 16, pine 13, poplar
  4, dead tree 15, bush 4, cloud 14, building 10 (roofs flat / gable / dome / spire / stepped / antenna, lit windows), sun /
  moon with a soft glow.
- **One colour per depth layer, three tones**: every layer is ONE channel; shade / base / light are additive HSV value shifts
  on it, so a whole layer recolours with one 899. Aerial perspective: a layer's colour is pulled toward the horizon colour by
  its depth (d^2 x 0.8, at most 0.85): far = pale and low contrast, near = saturated and darker. A shared "lit" channel
  (snow, windows, crescents), a blending "glow" channel and a fog channel.
- **Rows build layers**: hills (sunk disks + a lit crescent, small trees on top), mountains (jagged ridge, shaded right face,
  snow caps), trees (a mix of kinds, bushes, a ground strip), city (skyline of buildings), clouds, orb (sun / moon). A haze
  band (1293 in the horizon colour) sits at the foot of every layer d >= 0.5, so layers separate.
- **Parallax**: each layer is a group locked to the player's x with its own mod (far 0.94-0.98, near 0.5); content is laid
  out over the span that layer scrolls past, so it never runs out (`effects.js T.lockPlayer`, locks after x 250 for the
  first-attempt camera). Sky gradient tiles go edge to edge (overlapping see-through gradients make light strips).
- **Scenes** (`node tools/bgart.js list`): meadow (~1150 objects over a 60-block section), forest at dusk (~1600), night city
  (~750), hell (~480), snow (~1330). `scene(name, x0, x1, {ch0, g0, seed, xLock, fade: [in, out, hideX]})` returns objects,
  channels, groups; it fades in / out with the section (group alpha), so sections can each have their own scene.
- **Rules kept**: near layers never reach hazard black (darkest tone luma >= 55, `NEAR_LUMA`; hazcontrast LOOKALIKE / BLEND),
  so black hazards stay the darkest thing; every big triangle has its seam backed (triseams); no animated group over 1000.
- **Lab**: `node tools/bgartlab.js [--shots]` -> `levels/lab/gdlm_bgart_lab.gdlvl` (37.8 s auto, 5 stations, 5523 objects,
  clears with no press; levelbudget: 28 groups, biggest 824, lock work 56k objects x s). Test `node tests/bgart.js`.
- **Checks changed with it**: triseams counts a thin same-channel bar laid along a triangle's side as its seam backing;
  hazcontrast reads additive HSV value (`...a1` last flag) as an add, not a multiply, and no longer takes background layers
  behind a spike for the spike's own parts.
- **Open**: not seen in GD yet (lab needs his go: do 1293 sky tiles and the additive tones look the same in the game); not
  wired into structdeco / sectionlook per theme yet (next: a section look's `bgart: "<scene>"`); more elements (rocks,
  castles, lanterns, bridges, waterfalls); beat-driven light per layer (backgrounds-move rule: slow value fades, no flashes).

### First GD run (laptop, 2026-12-13): flashing, and GD's own background

The lab cleared in GD with the sim matching exactly, and all 5 scenes draw as in the renders, parallax and crossfades included. Evgeni
saw two problems: "something is flashing from time to time ... on the left bottom/middle" (in several sections), and "i dont like the
default pixelated stuff in the background. the quality contrast is annoying. we should do full our own".
- **Flashing = GD culls an object by its centre.** The ground strips were single rects up to 5240 units wide, and the sky and haze
  gradients were tiles up to 1800 wide. When a strip's centre left the view, the whole strip vanished while its other half was still on
  screen. Now no rect or gradient is wider than `MAXW` 150 (the same cap tools/objopt.js uses for merged squares). Opaque pieces
  overlap by 2 units, so no seam line shows. tests/bgart.js fails on anything wider. Disks are still up to ~600 wide (big cloud and
  hill disks); if a flash remains, they are next.
- **Fully our own.** Opaque sky tiles (150 x 150, B5, behind the gradient) cover the whole view height: the horizon colour below it and
  the top colour behind and above it. GD's background texture never shows. The lab also hides GD's ground and middleground
  (2899 keys 161 / 195, as structdeco's floor does). The night tops were lifted (city 22/30/70, hell 62/10/14) so the sky cover is
  not hazard black (hazcontrast LOOKALIKE).
- Run 2 (fixed build): no flashes but one, "a bit after i enter the oak trees": the first scene was hidden at x 1 (a frame late, so
  shown for a frame) and faded in again at x 408. A scene in view at the start is now never hidden; later ones hide by a load
  trigger at x -2 (popin.js: 0 FLASH).
- Run 2 frames: a grid of thin lines over the picture while scenes crossfade (the 2-unit overlaps of the opaque pieces doubled
  their alpha: overlaps removed, pieces abut), the sun / moon lost their halo (blending glow on B5 drawn under the new sky cover:
  the orb row is on B4 now), a lighter flat strip at the view's right edge at each station start (open: run 3 checks it), stepped
  edges on the misty mountains (open).
- Run 3 (all frames): halos back, no crossfade grid. Found: the sky gradient's last tile culled ~42 units before the right view edge
  (gradients now 45 wide, `GMAXW`); one-pixel seams sliding along the snow ground (pieces on fractional edges: every piece now on
  whole units, exactly 150 wide but the last); the trees jumped for one frame at 0.9 s where the meadow's lock engaged at x 250 in
  view (a lock that would start before 250 is now a load trigger at x -2). Thin edges (lit windows, branch tips) shimmer while
  layers scroll at fractional speeds: open.
- Evgeni after run 3: "its not bad. can we make a bit more detailed", "i dont like when my cube is above the trees, we need the deco
  line to start slightly up", "some kind of structure on the ground to see it fits". So: every scene sits `LIFT` 45 units over the
  play floor; more detail (grass tufts, rocks, birds, street lamps, snow / embers); the lab has its own 3-row floor and a step
  structure per station. His open question: more scenes, or better ones + general rules (we proposed: better ones first).
- Still open from the run: the black shelf blocks of the lab read as a black-to-light fade in GD (block 1's own texture). The lab's
  station labels were too high to see (moved down).
- Run 4 (all frames, 60 fps, game = sim): snow seams gone, the 0.9 s jump down to a 1-px edge. Left: a band of other sky along the
  view's left, right and top edges. Cause: the 1293 sky gradient tiles are culled at the view edges differently from 211, and a
  150-tall cover row whose centre sat over the view top was dropped (culling by centre works in y too); a fog band at bird height
  made a pale strip across the top. Fix: **the sky is opaque 211 rows** (10 units, overlapping 1 unit: opaque, so overlap is safe)
  on one channel, each row its own colour by exact additive HSV from the horizon colour (`SKY_ROW`); cover rows 50 tall
  (`COVER_ROW`); fog bands only on ground layers (hills / mountains / trees / city). Steps of ~5 RGB show faintly in the dusk sky.
- Run 5 (all frames): no edge bands, buildings apart from the street, still frames smooth (2-4 RGB steps unseen). Found: in the
  crossfades the 1-unit row overlaps doubled their alpha (stripes like blinds): rows now abut on whole units, as many as keep each
  step <= 5 RGB (`SKY_STEP`; forest 42, city 8). Dead-tree branches thinner than ~4 units flickered while scrolling: bars >= 4 wide.
  ~50 fps with a screenshot every frame (run 4: 60) at 11.2k objects; now 10.6k, true fps to be measured without capture.

### Stereo Madness test and the "no dancing" rule (Evgeni 2026-12-13)
`tools/bgdress.js` dresses any level with the kit (a main level's copy stays local). Stereo Madness, private on the laptop: only its
gameplay kept, our scenes swapping at its mode portals (+1 swap mid cube), enter / fade effects off (keys 64 / 67 on every object).
- **Background art never moves or pulses as a whole** -- not on the beat, not with the camera on each jump ("all trees are dancing
  together ... anti pattern"). Vertical camera follow 0.9 (near) .. 0.99 (far), never ~0.3. Life comes from small staggered details:
  drifting specks in groups on their own loops, city windows lighting one at a time, slow clouds.
- **GD pulses some round pieces with the music by itself** (pulse lab, laptop, 2026-12-13, with Ichor): 497 (the 50-unit disk, in
  every form: key 32, 128 / 129, No Touch or not; 0.8x-1.4x), 236, 50, 148, 405 scale up and down with no trigger; 1764, 1765, 222,
  1293, 211 stay still. That was the first trees "still pulsing". `tools/io.js` writeGdlvl swaps every 497 for 1764 (8 units) at
  scale x 6.25 on every write (`GDLM_STILLDISK=0` = off), so every kit and every level gets still disks. Never use the pulsing ids.
- **More detail (his ask: "fruit, birds, some signs, some more detailed structures here and there"):** fruit on some round trees (`o.fruit`), more bird flocks, a `props` row of cottages / signposts / fences spaced far apart (hue-shifted wood and roofs on the layer's channel), a mid pine row in snow so its middle is not bare.
- **Trees stand on the ground, not on rectangles** (his note: "add some kind of roots ... they look too simple on the bottom"):
  `trunk()` gives near trees a soft flat ground shadow, a flared foot (two right triangles), a root running out and a lit strip
  (far / small trees keep a plain trunk for the object budget). Hell got a mid row of smaller dead trees and more embers ("the
  part with the red is also slightly empty").
- **Light pass + fine detail (his pick 2026-12-13, "how to improve detail, realism"):** one light, upper left: suns and moons
  moved left with soft shafts down-right (`rays`, a faint blending channel, segments <= 140); trees cast a longer shadow to the
  right, round canopies get a lighter rim behind their upper-left edge, big trunks a bark line, every trunk foot a grass tuft, big
  pines needle teeth under each tier. Budget: forest ~2.9k objects over 60 blocks (test cap 3000).
- **Depth inside one row:** trees stand at their own depth (`o.spread`), farther ones higher and smaller, drawn behind; the ground
  in front gets soft scattered items (`o.fill`: streaks, bushes, tufts, rocks) so climbing never shows a bare plane.

### General rules (Evgeni after run 4, 2026-12-13: "lets improve")

His notes: "the buildings are ok, just the connection with the ground is the same color so it looks like 1 thing instead of
buildings"; "maybe empty a bit more in some than others, we could increase the 3d effect even more and give more details"; the blocks
"pretty visible", the background "can be maybe softer at some places to make sure doesnt look like the gameplay". As rules:
- **Every object stands apart from what it stands on**: a building gets a dark plinth, a lit left edge and ledges, and the street is its
  own darker tone with a lit kerb line; a tree row's ground has a lit edge line. Never draw a thing and its ground in one tone.
- **Clusters and gaps, not an even fill**: rows take `open` (share 0..1): a slow seeded wave along x where the row places nothing
  (`openAt`), larger on near layers (0.25-0.4) than far ones; cities keep gaps between some buildings.
- **Depth by spread**: parallax mods from ~0.93 (far) to ~0.3-0.4 (near); haze `d^1.6 * 0.95` toward the horizon colour; the shading
  range shrinks with depth (`tk` = 0.9 - 0.65 d, at least 0.35: far layers flat and pale). Nearest layers bigger.
- **Softer than the play**: no layer keeps its full shading (tk <= 0.9), near layers get a touch of haze (>= 0.08), so the solid
  black play blocks stay the strongest shapes.
- **Detail inside shapes, not more shapes**: leaf clumps in canopies, a shaded bough under pine tiers, foothills in ridges, roof tanks,
  doors. Budget stays per scene (forest ~2350 over 60 blocks, biggest group < 1000).

### Detail round (2026-12-14, Evgeni: "crude details ... reusing plain circles too much ... cant have just 1 big circle ... missing some 3d on the flat buildings")
- Rule in code: bgart `el()` runs `texture()`: any body piece over BIG_SHARE (0.3) of its element's area gets DETAIL (5) marks per 10k units inside it (crack / band / plank / rivet / speck / leaf / puff by kind, lit left, dark right). `bgjudge.js --blobs` flags any kind that misses it (BLOB); tests fail on one.
- Shapes: `oval()` (stretched, turned disks) for tree clumps; poplar tufts; palm = a solid curved trunk + fronds of leaflets on a bending rib; cactus ribs, spines, flowers; barrel / prickly pear pads.
- 3D: `box3d()` (side + top faces) on city buildings and factory halls; halls get panel lines, mullions, a roll-up door. Crystals get side shards and pebbles.
- Render: /mnt/project-files/deco/bgart/sheet_v7_detail.jpg. Laptop GD run 12-14: cleared, no slowdown.
- FLOATING (Evgeni 12-14 after the laptop run: "some objects are in the air. their bottom is in a lake or just air"): rows move at different parallax rates, so a piece standing on ANOTHER row's ground drifts off it. Rule: a foot sits on a piece moving at its own rate, or behind a nearer row's full ground strip. focal / props rows draw a foot skirt (`skirt()`, own darker base 200 down; o.skirtHsv / skirtT), the cave crystal row has its own dark rock ground (o.groundHsv / groundT). Check `bgjudge.js --floats` (FLOAT; elements record their feet via bgart `feet()`). Lab: the black shelf hangs on chains, play blocks have a solid backing (GD's block 1 fades see-through at its foot).

### GD run 4 (laptop, 2026-12-14, main 7552a399): cleared, 81.6 s for 80.6 s, no GD ground / background shown
- Fixed from run 3: canyon cactus pads stand on the ground; beach horizon clean.
- HANGING FRAME PIECES are gone from the open-sky scenes (meadow bough, forest needles, hell branch, beach fronds, canyon ledge,
  factory chain). A piece hung at a fixed world height sits mid-sky whenever GD's camera is higher (it follows the player), so even
  with stems it read as hanging from nothing (forest needles as stalactites). Rule: framing silhouettes only under a real overhead
  (the cave's drips under its ceiling); open-sky scenes frame with near ground rows. A full-width mass above each piece was tried
  and drew big boxes in the sky.
- Scene switch: run 4 showed ~400 units of bare sky gradient over the old floor at each switch. Now the new sky is in over half a
  phase and the new scenery starts the moment the old is out (tests/bgart.js still checks they never overlap).
- Sky islands: islands warmer brown, less haze (fog 0.2, tk 0.85); waterfalls only on the big focal islands (thin falls on the
  mid row read as grey poles).
- Not checked by 4 stills a scene: flashing while scrolling (needs a dense-shots run).

### Art principles from his reference picture (2026-12-14)

Evgeni sent a stylised low-poly landscape ("how is this so pretty"; "not exactly this, but the concepts, and if we can recreate
things just by the concepts it would be nice"). Its concepts became kit-wide rules in tools/bgart.js, so every scene follows them,
and checks in tools/bgjudge.js:

| concept | rule in the kit | check |
|---|---|---|
| each row further back is lighter, bluer, lower in contrast | `ladder()`: ground rows near to far at least LADDER (60) luma per unit of depth lighter (an even add, so paler too); haze = the horizon pulled HAZE_SKY (0.3) toward the sky's top; shading kept falls to a quarter far (tk) | HAZE |
| one warm light side, cool shadows | `toObjects` turns a lit tone's hue toward the light (`pal.glow`, up to WARM 12 deg) and a shade toward the sky top (up to COOL 14 deg, +8% saturation), less far away; pieces with their own hue keep it | NOTEMP |
| a busy foreground, a quiet soft background | texture marks scale with depth (`detailAt`: full near, none past d 0.75); on rows at d >= 0.75 an element drops body pieces under (0.1 x size)^2 (`simple`), lights stay | BUSYFAR (far row > 0.65 x the busiest near row's density) |
| one detailed focal set piece in front of simple clumped shapes | the focal row (d < 0.75) gets 1.6x the texture and keeps 80%+ contrast; new element `facet`: a low-poly tree, crown of 4 clumps cut into facets toned by their facing, a square under each clump (triseams) | -- |
| a tight harmonious palette | -- (scenes already 1-3 families) | LOUD (> 3 hue families in the ground rows) |

The finding behind the ladder: the dark scenes (city, hell, factory) had every row at the NEAR_LUMA floor, luma ~94 front to back,
so no depth from value at all. Under a dark haze (cave, horizon luma < 70) the ladder is off: far recedes into the dark there.
The old kit fails the new checks on 10 of 11 scenes; now 0. Meadow's near row mixes facet / round / poplar (facet costs ~25% more
objects than round; meadow stays under the 4200 budget). Before / after render: /mnt/project-files/deco/bgart/concepts_before_after_*.jpg.
Not yet in GD.

## Open: 2:1 slopes (1339) in the deco pipeline (2026-12-12, smooth swing thread)

GEN.smoothswing (tools/smoothfly.js, knowledge/section_types.md "Smooth swing") builds its walls from 45-degree AND 2:1 slopes
(map letters a-h, object 1339, two cells wide). The deco pipeline's owner: outline.js `loops()` traces only cells and 45-degree
triangles, and structdeco / minimal draw slope dressing for 1338 only, so a dressed smooth-swing piece will show the 2:1 slopes
bare or outlined as steps. Needed: 1339 in outline.js loops / inlines and the slope dressing (and slopeinline.js).
- Smooth curved walls (tools/smoothfly.js, 2026-12-12): sections may carry `z.free` deco (211 squares on channels 890 fill /
  891 edge / 892 line) drawn along a curve, with hidden saws as the hitbox. The deco pass should dress these walls in the
  level's look (recolour 890-892 per section, maybe a texture along the curve) and never put block deco on them.
- Smooth walls should look like the block structures (Evgeni 2026-12-12: "we need to think how to make the deco of these
  structures consistent, similar to the block structures"): GEN.smoothship / smoothswing walls are free 211 strips (fill /
  edge / inner line); the structure designs (structdesign.js layers following the shape, rims, inlines, 3D) should run along a
  curve too, so a level's smooth walls and block walls share one look. Needs a curve input in structdesign / outline (the
  curves are in z.curves: floor / roof heights every 5 units). Owner: the deco pipeline thread.

## Area effects: deco that reacts to the player (2026-12-13)

Evgeni 2026-12-13: "we dont use any area move rotate something, or just triggers for effects? ... those are pretty common to
make things more lively". Until then every deco animation was timed (move / alpha / pulse on the beat); creators also animate
by DISTANCE with GD 2.2's area triggers. `tools/areafx.js` (make.js runs it in the deco stage after the path arrows; spec
OPT-IN per level: `"areafx": true` or `{styles, max}`; off by default) picks background deco 2+ blocks from any play object,
cuts it into small pieces (at most 45 units and 6 objects: an area move offsets each object by its OWN distance, so pieces come
in one after another, never as one big block) and gives each structure section one style: rise (1.5 blocks low, rises into
place as the player comes), drop (from above), lean (1 block back toward the player) -- 3006 inbound on player 1 (538 -1), x
distance (262 1). swell (3008 to 1.3x) only when a level names it: Evgeni 2026-12-13, "when i say pulsing i mean that object
scale up and down" -- many / big objects scaling together read as crude, so the default never scales, and stays subtle. One group and one trigger per section; keys as Dash's own area triggers (10 0.5, 538 -1, 262, 276, 222, 282,
248 / 249) and the 2.2081 decompile (EnterEffectObject::getSaveString). Lag: GD runs an area effect on every object of its
group each frame to the level's end, so the level total is capped at 300 objects; `tools/levelbudget.js` counts it as
`area` work (Hellgate v11: 386 objects, 23k objects x s vs alpha's 357k). Test `node tests/areafx.js`.
GD-doable: 3006 / 3008 are simulated (lib/physics.js areaOff) and the viewer draws them. Open: area rotate 3007 / fade 3009 /
tint 3010 (Dash tints with 3010: 260 channel, 265 amount) are not drawn yet, so not used; a GD lab to check 3006 / 3008 on
our deco (LABS.md); a key census on the rated levels (`node tools/areafx.js census <files>`, needs the PC's local/community).

### Moving structures: the play arrives as you come (2026-12-18)
Evgeni 2026-12-18 on the Hellgate 1:34 rebuild: "very vibrant ... the structures very moving". `tools/areafx.js` `structPlan`
(spec / brief `"areafx": {"structures": true | {len, dz, lift, styles, max}}`): the gameplay itself -- blocks, slopes, hazards,
orbs, pads and the deco within 3 blocks of them -- gets one group and one 3006 per section (inbound, player 1, x distance):
far ahead it sits 3 blocks low (rise) or high (drop, alternating by section), glides in over the last 18 blocks, and from 9
blocks ahead (282 dz 0.5 of len 540) and everything behind it is exactly where it was built. Each object moves by its own
distance, so a structure comes in column by column. The route never meets a moved object (lib/physics.js areaOff; the route is
replayed after the deco stage). Left out: portals, groups any trigger moves, text, the first 2 s, the last 5 s. Test on the v13
build: 20,947 objects in 8 groups, route still clears, wbshots clean. Lag: the area cap above (300) was for deco; this pass is
capped at 8000 objects split evenly over the sections until a GD run measures frame times on it (probe frame log,
`tools/lagstress.js gd`). Test `node tests/areafx.js`.

### Acts: a long level with phases you can feel (2026-12-23, `tools/actdeco.js`)

Evgeni on the full Hellgate: "a 4-minute song and it has a lot of different phases and vibes. And these are not felt at all"; "much
more dark ... colour changing, much more effects that are seen but not ruining the gameplay"; "structures ... half empty, half with
squares"; "189 seconds, one of the biggest beats ... nothing is felt". So the living forge takes ACTS (one per phase of the song):

    "dress": { "style": "forge", "bang": { "t": 189.09 },
      "acts": [ { "t": 0, "look": "abyss", "turn": "storm", "skins": ["strata"], "fx": ["beams"], "scenes": ["graves"] }, ... ] }   (t = level seconds)

- **looks** (12 night palettes: `node tools/actdeco.js list`): a dark body, one bright outline, a sky that is dark on top. One hue
  family per act and a `turn` it goes to half way through a long section. The lake, lamps and falls take the look's own hue: molten
  orange mixed into a blue sky is brown.
- **skins**: one material over every structure of the act (`skins` = one per section in turn), also on
  pieces one cell thick (most of a generated level is). No windows, no empty insides. Light falls in from the edge in three thin
  steps (unbroken inlines, mitred): gradient tiles per edge read as patches, and fan out into spokes on a curve.
- **fx**: rain of fire, lightning, light shafts, sky sweeps, sky curtains, a burst turning behind the play. All behind the structures; a shaft is two strips of plain squares turned a little apart
  (blended triangles show their seams).
- **the bang**: three beats before it the light goes out (sky, structures, lake; hazards stay), then on the hit everything is lit in
  the new act's colours at once, shards fly out and the screen shakes. One a level.
- Belts, the breaking lake wave and lightning belong to the burning acts only: an effect everywhere is felt nowhere.

**Round 2 (2026-12-23), after his play of the 3:51 Hellgate.** "a lot of places with structures that are almost empty from deco, and
nothing moves on them"; "the spikes and the saws ... can be much prettier"; the lightning "was much better ... much more thin"; the trail
"really looks bad ... too crude ... much more subtle ... effects in the structures when we jump".

- **Skins, each with a part that moves on the beat:** `strata` (nested lines, a light running along them), `facet` (cut stone, facets light
  in turn), `hatch` (slanted bars sliding in light), `flute` (columns of light climbing), `arrows` (lanes of nested chevrons, a lit one
  running, lanes alternate direction), `circuit` (tracks with pulses), `louvre` (slats that catch the light), `vein` (cracks).
  `contour` and `brick` are aliases of strata and louvre. `turnSkin` = another skin from the act's half-way turn.
  Rule: judge a skin on the piece one cell thick AND on the big wall; nothing may be left with only a border.
- **Cracks (`vein`)**: a core at most 2.6 units thick, white-hot, plus ONE tight glow; light runs along it in three groups. A wide glow at
  half opacity is what made them dim (GD adds opacity squared).
- **Hazards** (`HAZ` = a design per skin, act keys `spikes` / `saws` to choose): spikes blade / horn / crystal / prong / flame, saws buzz
  (twelve teeth) / claw (hooked) with an inner blade turning the other way. All: a bright rim, a dark body, an inner detail lit from one
  side that brightens every other beat. No dots, no concentric rings (they read as orbs).
- **What the player causes** (act key `touch`: `edge` | `sparks` | `both` | false): two short lights run out along the edge from where the player lands
  or a spider jumps; a few sparks at a take-off or a flown turn. Placed from the route in the world, never locked to the player.
  The fx `tail` and `slash` are gone (old specs that name them just draw nothing).
- **Smooth walls**: one thin course under the lit edge (round 3; five of them down to 149 units left no room for the material). Each point deep in a wall belongs to one curve
  only (the one over its column, between two curves the nearer end), so the fold lines of neighbours meet and never cross (`owns`).
  The `flute` pistons stamp 22 units down: they start 23 over the pipe's foot.
- **Background**: a flock of bats in the quiet places (`FLOCK` in tools/hellscenes.js) and two sheets of mist in every place. The flock flies
  above the route's height there: a dark bat among the spikes reads as a hazard.
- **Cost**: beat triggers only for groups something is in; a triangle with a right angle is ONE 693 (`oneRight` in forgedeco.js;
  svg2gd's triToRight always cuts it in two): 7000 objects less on this level. Total 146.5k -> 160.1k.
- **`node tools/actlab.js <spec> --route r.json [--at t,...] [--keys '{"acts":[...]}']`**: a built level dressed with other act keys
  and drawn in under a minute, without make.js. Compare the same moments before and after.
- **Open**: none of it seen in GD yet (light over plain pieces: tools/blendlayer.js lifts on make). hazcontrast.js takes each channel's
  brightest moment, so flashing block channels give BLEND warnings (109 of 3600 here) on blocks that are dark when passed.
  The living forge's level is far over GD's 40k object mark: measure the frame rate on the laptop.

**Round 3 (2026-12-23), his notes after the next play.** "In the flying, I think the structures are still a bit too empty. I would like
something to happen in them ... the thing on the structures are just blank colors"; "I like the bit darkening ... it could happen even
more during the level ... not only on the transition"; the wave: "It's not really clear where you can slide or not on the structure".

- **Works in the walls** (`tools/wallworks.js`, act key `works`: a list of kinds | false; default three kinds by the skin): long slanted
  cut-aways through the big walls, corridors and islands, as long as the wall has room for and leaning as it leans, with something
  travelling or stamping in them on the beat: carts, hammers, auger, flow, links, press. Slanted mouths, never a framed window; clear of
  the outline; darker than the hazards. Neighbours are never the same kind.
- **The corridors' curved walls carry the act's material** up to 28 units from their edge (`margin`, `fine` = half-size pieces where the
  curve cuts a cell); the lower wall another material than the upper one (`OTHER`, act key `wallSkin`), both in the same colours.
- **The light turns inside the parts** (`breath`: beats between two changes, 8; false = none; per act or for the whole dress): between a
  section's start, its half-way turn and its end come dusk, warm, glow, clear, ink, cold (`LIGHTS`), in that order through the level, so
  never two alike in a row; put on a hit of the song within 2.6 beats when there is one (knowledge/song_notes), 3.5 beats clear of
  every other change, none round the bang; a fade of 0.5 s on a hit, 1 s elsewhere. Only the sky and the bodies change: outlines,
  hazards, orbs and the wave's faces keep their colours. A bright sky is never made brighter, an orange one never turned to yellow green.
  Every light that runs on the beat falls back to the colours in force then (`palAt`): a new beat run must use it too.
- **What a wave can touch** (`tools/wavesurf.js`, dress key `waveSurfaces`: false = off): a face the wave can lie on (a D tile reaches it) has a
  thick bright solid lip; a face that kills has a black band with coloured teeth inside the block's own edge; one that looks away from
  the flight is a plain dark edge. So in a wave part the only bright unbroken line is a slide. `node tools/wavesurf.js <level>` lists
  the slides. Inside, line materials follow the outline's slants (`nested`): the teeth of a wave corridor are too narrow for a pattern.
- **Cost** on the 3:51 Hellgate: 144.6k -> 152.5k objects after objopt and thin, half of it triggers (moves 7.4k -> 10.1k, colours 11.3k -> 12.6k);
  trigger work the same (302k -> 309k object-seconds of moves). All of a kind near each other in the walls move as ONE group: a tunnel is
  a whole number of steps long (`STEP` in wallworks.js); lengths fitted freely gave each its own triggers. `"works": false` = 6-7k less.
  None of it seen in GD yet.
- **Outlines at a sharp tip** stop where the two lines meet (`tools/outline.js` `inlines(.., {blunt: true})`): no thorns sticking out.

### The living forge: structures that work to the song (2026-12-21, `tools/forgedeco.js`)

**Its light, as bright as meant (2026-12-22):** the horizon's heat (0.3) and the light shafts / torch glows (0.1) were written as plain
opacities; GD adds the square, 9% and 1%, so up to v26 they were nearly gone in the game. `SEE` uses `LOOK.glowOpacity` now; check
`tools/dimglow.js`.
Evgeni 2026-12-21 on Hellgate 1:34 v24: "i want solid movements on strcutures i dont understand how it can be so dim. and why we
dont invent new deco , and more moving structures. and fixing the bad structures all over the place". Measured on v24
(`tools/structmotion.js`): structures' visible change 0.01x their area a window, movement 0x, static in all 36 windows -- the only
motion was a breath of a few percent on near-black bodies. The forge draws every structure from scratch in solid saturated colour
and moves SOLID PIECES a real distance on the beat, always inside the structure's own cells: hazard-tape belts that step a stripe
a beat, furnace windows (a stamping hammer, sliding doors, a pumping engine), pipes with running billets, hydraulic pillars under
and over floating structures, floating pieces that drop into the lava once the player is past, a white-hot stretch running along
each outline (one line, `tools/outline.js`), a lava lake with waves instead of GD's ground, and a flat-layer hell behind
(volcanoes, foundries). Same measure: 0.37x, movement 0.1x, static in 0 of 36.
- **Use:** `"dress": "forge"` in the brief or the spec. make.js then builds the level bare (`bareSpec`: no structure pass, scene,
  decochunk, areafx) and dresses it in the deco stage; `make.js <spec> --look` redoes only the look. Alone: `node
  tools/forgedeco.js <bare.gdlvl> --route r.json --spec s.json --out f.gdlvl` (seconds).
- **Looks** (`LOOKS`): one hell, a different fire per section (ember, gold, blood, violet, white). A new theme = a new row.
- **Smooth walls** (ship / swing corridors, tools/smoothfly.js): their inner courses are drawn again as unbroken lines, every point
  exactly its depth from the edge (one loose piece per edge piece had read as dashes and tangles), with cells of hot brick between
  the joints; one cell in four lights up on each beat (channels 893-896), so the heat runs along the wall. Everything of a wall lies
  on B1: body 5, cells 6, lines 7. The lit line of a stair of blocks uses all 8 neighbours, else each corner leaves a pale square.
- **Layers:** sky B5, the far place B4, the near place B3, the lava surge alone on B2, pillars / lava / wall fill / spikes that stand on a
  structure on B1 (in that z order), bodies and machines T1, hazards in the air T1 above them. Nothing on the player's side.
- **Hazards** are black with a white-hot rim, so nothing behind them may be near-black: `paletteOf` lifts MID and FAR.
- **Banned for good** (same message: "i dont like that rectangular deco that pops up between background and strcutures its bad,
  same for the "camera: deco"): gateShut's bars, riseReveal's pillars, slabsFall's slabs (moments.js `PLAIN`) and `screenFrame`.
  Section changes use `surge` instead (effects.js: a lava wave rolls through behind the structures on the hit).
- Test `node tests/forgedeco.js` (deco only, plays the same, channel and group limits, banned effects never picked).

### The world under the floor (2026-12-13)
Evgeni on the SM test: "i dont like that half of the screen is that ugly stuff ... make the floor a single line of blocks and let the
deco be visible below as well. in modern levels there is no such half ass screen with the nothings". The floor is now ONE lit line
(tools/bgdress.js, tools/bgartlab.js); every scene has an `under` row (tools/bgart.js ROWS.under, styles pond / soil / street /
lava / ice) from the floor line down in 50-unit rows (GD culls by the centre vertically too), each a step darker, parallax 0.1.
Nothing in it rises over the floor line (no pointed shapes beside the hazards). The field over the floor gets its dressing
(streaks, bushes, tufts, rocks) every ~34 units between the floor and the trees (`fillDepth` defaults to base - 10). A dark B5 fill
stays far behind for the 0.6 s scene crossfades. Cottages: the chimney sits in the roof with a cap, and a darker wall side + roof
depth band give a slight 3D. ~200 objects a scene per 60 blocks. Open: its big circles still use the 1764 swap (blocky
edge in GD); `tools/gdedge.js` `round(w, h)` builds such a circle from flat squares (2026-12-23).

Round 2 (his notes the same night): no lit line on the floor ("mega annoying"); the play runs on ONE row of the level's own
gameplay block (tools/bgdress.js picks its most used block skin with its channels), top on GD's hidden ground, no ramp (a ramp
up to a raised floor launches the cube ~1 block in GD). The under row's top is never one straight line ("way too straight ...
very unnatural"): `under()` starts each style with a ragged edge under the block row (o.cut 30) -- bank lumps over the water,
soil clods, rubble, a lava crust with glow at each dip, snow drifts (no white line on snow). Renders deco/bgart/ragged_edges.jpg.
Laptop build on 1bf0810: cleared first try, 165 fps, 24.9k objects. Not installed (his "install"). Still flat: city / hell under
edges in tone, the meadow horizon line.

### NEXT (Evgeni 2026-12-14): all six new scenes + fixes 1, 2, 3, 6
His pick from the list offered: "All scenes. Fixes 1 2 3 6". Order: fixes 1 + 2 on the five scenes first, then the new scenes on
that base, then 3, then 6. Fix 4 (small staggered motion) and 5 (scene palette from the level's blocks) were NOT picked.
1. **Light first.** One light direction per scene (sun / moon / glow source); every shape gets a lit edge on that side and a shade
   on the other (additive HSV on its channel, as now); far layers fade into the sky colour (aerial perspective, stronger than now).
2. **Better shapes.** Fewer plain circles / rectangles: each tree, building, rock, mountain gets 3-5 hand-made variants (art/src
   SVG -> tools/svg2gd.js, or built from 693 triangles + 1764 disks) varying size and lean; no two neighbours alike.
3. **Composition.** One focal set piece per screen (big tree, tower, waterfall, crystal, mesa ...) every ~1 screen, calm stretches
   between; now and then a dark foreground silhouette (front layer, out of the play lane, weaker than hazards) framing the view.
6. **A quality bar.** Our scenes rendered beside rated 2.2 levels (local only: other people's levels) and scored: flat / empty /
   unlit views flagged (a `tools/bgjudge.js`, with emptyview / brightness / decotaste as parts), run on the lab every round.
New scenes (each a `scene(name, x0, x1, o)` in tools/bgart.js + a lab station + a test line): **beach** (sunset sea with shimmer,
palms, pier, low sun), **canyon** (layered mesas, cacti, heat haze, pale sky), **underwater** (kelp, coral, light shafts, bubbles;
rendered as a background only, gameplay stays as is), **cave** (glowing crystals, stalactites, dark depth), **skyislands** (floating
rocks, waterfalls, clouds below), **factory** (pipes, gears, smokestacks, warm windows). Every rule above still holds: GD-doable
only, culling sizes, no group pulses, deco weaker than hazards, opaque sky, ragged under rows. Check in the lab render, then a
laptop GD run on his "go"; the SM copy can show 3 of them by its swaps.
Also offered (not picked yet): direction B, "the level is the art" (glowing block outlines, big geometric back shapes, colour
sweeps at drops, one hue per section, dark sky lit by the structures), or a hybrid: calm places turning neon at drops. More scene
ideas: night lake with fireflies, jungle ruins, autumn orchard, harbour with a lighthouse, storm, space planet horizon, candy world,
inside a machine, volcano at night, Japanese garden, aurora tundra. Craft ideas: blocks dressed per scene (moss, snow caps, lit
windows, embers), walk-in transitions instead of crossfades, silhouette test by blurring frames.

**DONE in the cloud 2026-12-14 (not yet run in GD):**
- *Light (1):* `scene()` sets one light side per scene (`S.light` "left" / "right", else from the orb's `at`); every element is drawn
  lit from the left and mirrored to the light by `el()` / `xform()` (also leans it); mountains get a shaded face and a lit rim on the
  light side; the sun / moon gets a soft stepped horizon glow (5 faint disks: one disk read as an orange hill in hell); far layers
  fog harder (`fog = d^1.3`). Forest's sun and snow's new sun sit right, so their light comes from the right.
- *Shapes (2):* 3-4 variants each for round trees (ball / oak / tall oval / twin crowns), pines (spruce / slim / fir / ragged),
  clouds (cumulus / stratus / tower / puff), rocks (disks / boulder / lumps), mountains (sharp / twin / worn / banded mesa),
  cacti and coral; `vpick` never repeats a neighbour; a lean per kind (`LEAN`: palms 22 deg, dead trees 14, round 7 ...).
- *Six scenes:* beach, canyon, underwater, cave, skyislands, factory, with new pieces (palm, boat, pier, lighthouse, cactus,
  kelp, coral, fish, wreck, crystal, stalagmite, island with a waterfall, gear, factory hall, tank, windmill, volcano, arch) and
  rows (sea, shafts, ceiling, islands, pipes); under rows surf / sand / pool / cloudsea / grate. 1700-2300 objects per 60 blocks.
  A scene with a palm / cactus row puts its ground on a sand-tinted rock row in front (`ground: false` on the plants), else the
  ground took the plants' green.
- *Composition (3):* a `focal` row (one set piece every `gap`: windmill, spire, volcano, lighthouse, arch, wreck, big crystal,
  big island, gear) and a `frame` row on B1 (dark silhouettes hanging from the view's top edge: bough, needles, branch, fronds,
  ledge, drip, chain). Snow's needles were dropped: dark triangles at the top read as hanging spikes.
- *Quality bar (6):* `tools/bgjudge.js [--shots <lab frames>]` -> knowledge/bgjudge.json. Static half against modern_look.md
  (rated 2.2: HSV on ~40%, 20-50 objects a block for a whole level); picture half on the lab frames (value spread, the play
  band's luma behind black hazards, empty upper view, hue variety). All 11 pass but FLAT on forest (48) and city (55): dusk and
  night, the near layers held at luma 55 so hazards stay apart. Open: the picture reference measured on rated levels' frames
  (PC / laptop, GD art) to replace the kit's own thresholds; a GD run of the lab (~15.6k objects).
- Render: /mnt/project-files/deco/bgart/sheet_v6.jpg. Test cap raised 3600 -> 4200 objects (meadow / forest ~3.4-3.7k).

### A place for each part (2026-12-22, `tools/hellscenes.js`)

Evgeni on Hellgate 1:34 v25: "need more background deco variation". v25 had one place, volcanoes and hammer foundries, behind all
95 seconds; only its colours changed, and the same three sky stripes stood at the same height in every frame. Now:
- **Another place in each part.** 11 scenes (`node tools/hellscenes.js list`): forge, burnt city, castle, cages, cave, serpent,
  skulls, lava falls, oil field, viaduct, cathedral. A section longer than 9.5 s gets a second place halfway. Neighbours differ.
- **Each has its own moving thing** (stamping hammers, lit windows, a swinging crane, a portcullis, banners, cages on chains, a
  sinking lava fall, a swimming serpent, jaws, nodding pumps, ore trains, bells), all on the beat grid, all slow and big.
- **Each has its own sky:** bands, cloud banks, light shafts, smoke, flames; it crossfades over two beats.
- **The change:** the old place sinks into the lake and the new one rises over 4 beats, what hangs is pulled up. No pop-ups.
- **The place stands at the camera's height** in its part (lifted up to 140 units): before, high parts looked over its roofs.
- **Rules kept:** flat silhouettes in FAR / MID colours, weaker than the structures; no discs, rings, gears or plain slabs;
  uneven sizes and gaps. The lit eyes of the skulls and serpent are the only bright spots.
- **Traps found:** a part's sky is built in the level at its own x, so it must be hidden from the level's start, not from its
  portal (a dark rectangle came in at 84 s); nothing may stand past the level's end (GD ends there), so a short last part keeps
  the place before it.
- **Prettier, round 2** (Evgeni 2026-12-22: "make it prettier as well. Even with more variety"): 8 more places (hell's gate, dead
  forest, floating islands, wrecked ships, a colossus, a dragon, crystals, stairs): 19 in all, an order of 29 with repeats far apart.
  The sky is 14 colour steps instead of 5 wide stripes and turns to a second colour halfway through a part; behind the place stand
  a far row (BACK) with its lit edges (BACKLIT), light and lamps, and a mist that thins upwards, so depth reads as three planes.
  Every big shape has a lit face towards the light. Trap: a sky band cut to fit was centred as if it were whole, which left a
  dark line across the view at the same height in every part. Look at a new place first: `node tools/scenelab.js <place>` (5 s).
- **Round 3, for the full 3:51** (2026-12-22): 6 more, 25 in all: a volcano that throws rocks, a graveyard, a ruined arena, a ropeway
  with ore buckets, a lightning storm, giant hands. The order is 39 long. What still travels past the part's end is built inside
  the part and put in place as the level starts (GD ends a level at its furthest object).
- **The end** (`dress.finale`): from the last hazard on, a row of iron torches stands in the lake; each catches fire on its beat as
  the player passes, the rest all at once on the last beat, with the biggest lava wave. Riding a roof, the flames stand under the player.
- **Lighter** (for a long level): saw stars as two turned squares a layer (16 objects -> 2), thin.js last in every dressed make (deco never
  in view, block insides): Hellgate 1:34 61.1k -> 54.4k objects, busiest 20 blocks 1626 -> 1340.
- **Cost:** about 7,000 objects on Hellgate 1:34 (300 to 1,000 a place). Each place is locked to the player only while it is up.

**Another machine in each part** (2026-12-22, the full song: "if we make it even longer, then we need that variety really evident"):
the openings hold one of six machines by part (hammer, ore carts on a rail, shutters, eyes behind a heavy lid, two pistons, two rams
on a hot billet) and the belt along the edge is one of four (hazard tape, crawler track, chevrons, ingots), so twelve parts pass
before a pair comes back. What holds a floating structure changes too: hydraulic pillars, hoist chains, lattice masts with a lift. They ride the groups that were there (no new triggers). A wall that runs through several parts takes each
part's own machine by place. `node tools/machinelab.js` shows all of them on one sheet; a new one = a branch in `win()` / `slot()`.

## The level answers the player, and the picture goes on past the end (2026-12-23)
Evgeni on the 8-act Hellgate: "some effects in the structures when we jump, or some effect behind us, or some small trail", not the
crude light and square that followed the player; "we end when the structure is cut off, and it looks weird".
- `tools/answers.js` (make.js, every dressed level): each orb, pad and mode portal on the route throws a few thin streaks as it is
  taken; a landing sends a line out along the surface (forge acts do their own, `actdeco.js` touch); a dash gets marks ahead of it; one
  small particle trail in the act's colour. All off until used, own groups and channels, no play object. Test `node tests/answers.js`.
- `tools/forgedeco.js` tail: GD ends a level 35 units past its furthest object, so the last picture showed the floor stop. The last
  column's rows run on 26 columns as drawn structure (and 7 columns of hidden real floor under the player), stored 1500 units back in the file and moved
  home by a trigger. `endfall.js` checks the floor.
- Two layers that must not share an order: a smooth wall's own lines are B1 order 5-7, the slab that fills it to the top of the view order 4
  (it hid the lines above 5 rows: a wall that looked cut off flat).
