# The deco workbook (2026-12-02)

Evgeni: "lets restore or reopen some deco thread, and see the different intended deco in each part, how they connect. and
maybe some new items/background or whatever. i want to be able to play a small snippet with the theme. and comment. all
collapsible. efficient so i dont have to wait too long, the layout itself doesnt really matter. i want to see the different
results".

Page: `link:decobook` (`node tools/privlinks.js decobook`). Private: it carries GD art through the phone viewer.

## What is on it
- **ThroughHell parts**: each of its 16 parts' deco (structures section + its decochunk section) on the snippet.
- **Joins**: part N on the left half, part N+1 on the right (the switch at column 52, the middle), on the same structures:
  how two looks connect.
- **New**: new backgrounds (lavasea, rift, ruins, cave behind part 12), the island "unit" light to compare, and moving lines (mv-*: part 2's cracks jolting on the beat in turns / all on the bar, the light running down them on the beat).
- **Design themes**: the 5 presets of tools/designthemes.js.
- **Deco chunk looks**: tools/decochunk.js's variants (a-s, w1-w20) on the snippet.
Every card: ▶ play, 👁 look (the join opens at it), 🎮 play it yourself, a note box (db `decobook`, autosave), 📨 send.

## How it works (and how long)
- `node tools/decobook.js base` -- the snippet: designthemes.SAMPLE with ThroughHell's song, two sections; solved once
  (4 s), its route in local/decochunk/.
- `node tools/decobook.js build [--group parts|joins|new|themes|chunk] [--only id,...]` -- each look = a spec on the snippet,
  built with make.js `--look` on a copy of the solved base (the gameplay is the same, so no solve): ~1.3 s a look, 80 looks
  in 1.5 min (cloud, 2026-12-02). Levels in local/decobook/levels/ (local only: no viewer index, GDLM_NO_INDEX=1).
- `node tools/decobook.js page [--url <artifact>]` -- the phone viewer (tools/web.js) + the panel; each look is its own
  small .gdlvl under db/, fetched when opened, so the page is ~7 MB and opens at once. Then publish
  local/decobook/page/publish.json's files with the Artifact tool.
- New looks: add to `NEW` / the `new` block in `looks()` in tools/decobook.js.

## One board (the first rules from this page, 2026-12-02)
His first note: "i want the blocks in the middle to be part of the movements on the structure". Tried first: each floating
strip lit as one piece (`islands: "unit"`, look `isl-unit`). His notes on the page then made it clear: "it should be
consistent, as if the whole board is full of bricks"; "if there is a block or the screen, it should be part of the pattern
... you project the pattern only the existing blocks". So the rule (decochunk.js texfx, default since):
- ONE pattern over the board: every cell's groups come from its world cell, for floor rows and floating blocks alike
  (`islands: "world"`, default); the row family counts absolute rows over the whole height, so a band sweeps every row (it was
  row mod 8: "it stops in the middle instead of going over all the structure blocks").
- Always running ("it stops sometimes and kills the flow, needs to be constant"): off cells rest at 0.3 of the peak, the layer
  is on from the first tick, a new pattern takes over at that rest (no dark gap), the layer's opacity at least 0.3.
- Extras of the first section run to the left of x 0 and the last to the level's end ("a black thingy in the start": the
  floor left of x 0 had no wave light).
- Consistent structures ("one odd one with an eye"; "all/most structures have to be similar"): structdesign's drawn motif is
  one per section (opts.motif, structdeco passes the section index; eye last), glowlab lamps sit on a world grid (every 3rd
  column, every 2nd row).
- More cracks (share 0.4) and lines that move: cracks `shake` (mv-* looks). His soft note: "the blocks also moving might be
  cool, the patterns shaking ... the lines might move to the beat, doesnt have to all together ... somewhat consistent".
Check: tools/islandmotion.js BARE (rules.js "island motion").

## Round 2 (2026-12-03)
- A quarter lit, always, from the first frame ("still nothing happens in the start ... at least on like 1/4 of the blocks
  ... always ... some repeating pattern that we always see ... fully vibrant from the start"): the light layer at 0.55 (was
  0.3), bands repeat every 8 rows with 3 lit (one band used to sweep the whole height, mostly up in the sky), breathe rests
  at 0.65, the first pattern is in its first step at x 0, patterns cross-fade (the old one stops half a beat before; a step on
  the switch beat once undid the fade). Check: tools/islandmotion.js DIM (under a quarter of the blocks in view lit for 0.5 s+;
  it found part 1's start at 0% for 1.8 s). All 84 looks pass.
- 3D blocks, 3D hazards ("non 3d spikes and saws dont fit the 3d vibe"; "if we have 2d structure, then nice 2d spikes are
  good ... if 3d structures ... spike and hazards also bit of 3d. the deco / background and so can be flat"): spikedesign.js
  prism / disc (the hazard's shape swept up-right by the block depth, 7 or 14), structdeco.js adds them under the section's
  design whenever its blocks carry depth (fire spikes too). Check: tools/hazard3d.js FLAT (rules.js "hazard 3d").
- His layout marks on part 1 (the snippet is the hand-drawn design-theme scene, not a generated piece): a free jump that looks
  timed (a 400 ms window over a 3-spike pit), a saw sunk into a block top, a slope corner that reads as a spike. Logged in
  GENERATOR_ISSUES as notes on the snippet; the fix is to make the snippet a generated piece.

## Round 3 (2026-12-03, his marks on parts 2, 4, 5, 11)
- "Those cutting lines" / "this line in the middle ... we like the structures clean with their patterns": the edge halo of
  every bottom edge standing on the ground, lifted over the blocks by make.js's blend fix, cut a lit line across the
  structures at ground level. glowlab.js edgeLines() now leaves bottom edges on the ground out (every edge light uses it).
  Check: tools/edgeglow.js GROUND (rules.js "edge glow"); it found 15 of our levels, among them the ThroughHell release (35).
- "Missing texture, seems out of place": structures under 5 cells took bars only; now the section texture from 2 cells.
- "Why such long ending into no texture": each deco pass reached a screen past the last OBJECT, including deco an earlier
  pass had stretched (46 blocks after the last play); structdeco.js measures from the last gameplay object now (the
  snippet's tail 4.2 -> 2.4 s, tools/endscene.js WALK).
- The slope at the step down (block 48.7): looks like spikes, the pole stops under it, the slope's colour is off. Logged
  (g082, g083), open. His idea for the poles: let them shake, break or move.
- "Why the pattern starts only here" / "only now it appears and starts moving, needs from time 0" (parts 1, 2): the board
  light's first beat was dropped (tOfX(0) came back a hair past 0), so the board stood still up to a bar (1.7 s on part 1).
  scenes/decochunk.js starts the first segment at time 0. Check: tools/islandmotion.js STILL (first move past 0.6 s).


## Round 4 (2026-12-03, the spikes)
- "This is the 3d spikes?" / "no sides not a closed shape just two 2d spikes": the prism was three see-through copies stacked
  up-right, and the decochunk spike halos (two bigger flat copies) sat over it. Now spikedesign.js prism / disc draw solid side
  faces (the edges facing the depth swept up-right as 693 triangles; the saw a back disc joined by a band), a 3D spike wears no
  halo / double, and scenes/decochunk.js leaves its spike halos off 3D sections (structdeco.depthAt). hazard3d.js reads the faces.
- "More variance in the spikes. more small small spikes on the side, bit more texture": flank (little spikes on the base beside
  each spike, one of 6 sets picked by its place, only on a side with something under it) on every spike, grain (four bands
  nested round the centroid) on every other one; section `flank` / `grain` false = off.
## Round 5 (2026-12-03, brighter backgrounds)
- His references: "the background is still bit too empty ... our deco and background are very dim compared some levels";
  symmetric shapes, slices, patterns not at random, a glowing focal body, a framed centrepiece, crystal clusters, lightning,
  demonic clouds. Four new background scenes in tools/hellsky.js SCENES, each placed on a fixed period and mirrored about its
  own centre: sanctum (a glowing body in a hexagon frame with rays, two pillars with crystal caps, a diamond row), storm (a
  cloud bank of mirrored mounds with lit rims, lightning on the blending light so it never reads as a hazard), crystals (fans of
  five crystals with lit cores), slices (tall lit / dark slices stepping in height, a chevron row). A knob for all of them and the
  old ones: `structures.sky.bright` (0..1) lifts every rung colour toward its own hue at full value. Workbook looks bg-sanctum,
  bg-storm, bg-crystals, bg-slices (bright 0.35) and bg-bright (part 12's lava sea at 0.35, to compare with bg-lavasea).
- A slip in one scene made structdeco skip the whole deco pass with a quiet line; now it says `!!! ... FAILED` and the workbook
  build fails on it (GDLM_DECO_STRICT); tests/hellsky.js draws every scene.
Open: from the references still: shaking holders, lightning hanging from the hazards, fountains top to bottom. Earlier: "the
background is still bit too empty ... our deco and background are very dim compared some levels": symmetric shapes, slices,
patterns not put at random, shaking holders, a big glowing focal body behind the play, a framed centrepiece, crystal clusters,
lightning lines hanging from the hazards, fountains top to bottom, demonic clouds); structure-to-structure patterns ("every
second platform different", "one pattern on top and one on the bottom"); gradient colour changes on structures; poles / holders that shake, break or move.

## Round 6 (2026-12-03, sketched spikes and saws)
Evgeni's sketches: "A bit more spike designs. Its very crude. And some saw designs. I imagine spinning or static lava thingies"
and "some more ideas of the general shape of the 'spike' itself". tools/spikedesign.js: thorns, flame, spires (nested inner
lines + thin side spikes / flame tongues, `sx`/`sy` parts), donut / slash / swirl saws, slashspin / swirlspin (structdeco wires
the rotate triggers), and shapes snake / vase / totem (the spike faded out, the shape over its hitbox). Looks hz-* on part 12.
Viewer fix found on the way: a hazard on a back layer (B1, spikes on structures) was drawn after ALL back deco, so its design's
front parts (inner lines, grain) were hidden in every render; it is now drawn in its layer's order (viewer/index.html isBackHaz).
Open: the snake's body is built of straight bars (joints show); the gallery level does not fade the shape spikes or spin saws;
shape spikes' alpha trigger not checked in GD yet (lab).

## Round 7 (2026-12-03, stronger spikes, no fake spikes, a real 3D spike)

His notes: "we just need more veriaty, and the spikes are still much weaker than the structures"; "there is still that fake
spike lines which are confusing ... those non hazards should have weaker features than the hazards themelves"; and of the
old prism: "i dont want a strentched two 2d phases. i want an actual 3d ( or close ) ... the sides are not marked".

- Spike bodies lit: chevrons and grain bands in the core / inner colours (were deep), every hazard gets a glow by default.
- No spike-shaped deco beside hazards: flank is round dim pebbles; thorns, flame tongues, spires side spikes, crowns and
  crystals draw in deep at half value (`dim: true`).
- Variety: each section mixes its design with 2 others (`SPK.mix`), one design per 3-block cell.
- 3D spike = a pyramid: the base swept back by the block depth, three faces lit differently, every edge a lit bar.
- Check: `tools/hazdecoy.js` (rules.js "hazard decoy"). Sweep of levels/: 0 decoys; WEAK spikes only in older builds
  (14 of 81 levels), left as they are (no local fixes: they change on their next build).
- Next: his new spike drawings, and more kinds of hazards.
