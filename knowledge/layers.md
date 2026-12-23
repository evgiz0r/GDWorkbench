# The layer plan: what is in front of what

Evgeni (2026-11-30, ThroughHell in GD): "maybe its something with how we layer things ... usually people have many layers ...
and then its consistent what is behind what".

## GD's three drawing rules (measured in the game)

1. **Blending under plain, per layer.** On one z layer (key 24), GD draws every blending object (glows, the 1764 disks, any
   object on a blending channel) under every plain one, whatever their z order (key 25). GDLM 84 render lab;
   `tools/blendlayer.js` (rules.js "blend layer"), and make.js lifts the covered glows a layer on every write.
2. **Order only inside one sprite sheet.** Key 25 sorts pieces only inside one batch (one sheet, plain or blending). Two
   pieces of one layer from different sheets are drawn by batch, not by order (textcover.js: a word under its plate;
   depthflip.js: the moon in front of, then behind, the hills). `tools/sheetorder.js` (rules.js "sheet order") flags deco of
   two sheets overlapping on one layer. Sheets: `lib/objects_art.js` column 7 (`b` = blocks, fire, smoke, lava tops; `d` =
   the shapes 211 / 693 / 1764, glows 1293, skulls, chains, thorns, spike shapes).
3. **Key 25 is a whole number, and 0 means "none given"** (42 GD screenshots of the looks demo, 2026-12-23). GD cuts 0.6 to 0, and a 0
   gives the piece its own default order: 211 / 693 -7, 1764 -5, glows and gears 9, blocks and spikes 2 (`lib/objects_art.js` column 2).
   So a square at 0 or 0.4 goes under everything, a gear at 0 over everything: magma's bricks vanished behind their own wall, saws lost
   their discs. `tools/zorder.js` rewrites every level on writing (whole numbers, same sequence, never 0; `GDLM_ZWHOLE=0` = off),
   the viewer sorts as GD does (`LOOK.zOrder`), rules.js "z order" lists old files (about 70 of 200 have some). Builders may go on using fractions.

## The stack (back to front)

| layer | family | made by |
|---|---|---|
| B5 | sky: gradient, moon, far stars | hellsky.js, backdrops.js |
| B4 | far scenery: far hills, skyline | hellsky.js, backdrops.js |
| B3 | near scenery: near hills, motes, lava fountains and falls, prop halos | hellsky.js, lavafall.js, themeprops.js |
| B2 | behind the play: background towers, lava streams' splashes, smoke, sign plates' backs | bgfill.js, lavafall.js, themeprops.js |
| B1 | the structures' 3D: side faces, far rim, holders, the block light (its glow is lifted to T1 by rule 1) | structdesign.js depth(), connect.js, scenes/decochunk.js |
| T1 | structure fronts and their designs, flames, lava tops, cracks, the heat wave | structdesign.js, themeprops.js, lavafall.js |
| T2 | hazard dressing and its glow, beat effects | spikedesign.js, effects.js |
| T3 | front glow, particles, sign plates | effects.js, levelsigns.js |
| T4 | words, HUD | levelsigns.js, signature.js |

A family keeps to its row. A new deco family picks a row here first; if two sheets must share a row, they must not overlap
(sheetorder.js), and a glow that has to sit over plain pieces goes one row up.

## Measured (2026-11-30)

- 2026-12-14 (bgart lab, PC GD run): play blocks with NO key 24 drew UNDER the background art kit's B3 scenery (palms, coral,
  lit windows over the shelf). Anything in front of tools/bgart.js scenery sets its layer: play T1, hazards T2.

- 107 levels: 95 clean on rule 2, 12 with a few overlaps (the most: 50, the full Hellgate's fires and smoke (sheet b) over
  B4 glows; 18, the lava tops (b) over spike glows on T1). The ThroughHell look F and the section looks G-I are clean.
- His "the 3d has no glow" was not a layer flip: the block light was laid along the FRONT edges only, so the side faces 7-14
  units behind had none. scenes/decochunk.js capsules() now lights the back silhouette, washes the lit faces and puts a hot
  rim on the far edge.

## Open

- The 12 levels with overlaps: move fires / smoke (sheet b) a row off the glows they overlap.
- Not caught by a tool yet: a family placed on the wrong row on purpose (e.g. a prop on B1 that should stand in front of a
  structure's 3D): the census sees sheets, not families.
