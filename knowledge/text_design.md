# Text in a level: designed signs, never loose text

Evgeni, 2026-11-30, after beating Hellgate: "when we enter auto part, we should mention sign auto somehow. but lets not many just
sloppy text somewhere. lets design the way we present text as well". Every word a level shows (AUTO, a checkpoint, a section
name, THE END) goes through `tools/levelsigns.js`, so all levels present text one way.

## The rules
- **Mounted, part of the world.** It hangs on two chains from above the view (`hang`), stands on a post (`post`), or sits in a
  wall (`plate`). Never floating in the air on its own.
- **A plate behind the word.** A dark panel with a thin frame in the theme's line colour, so the word reads on any sky.
- **One type scale per level, sized for the zoom.** `title` (one word) 0.75 and `label` (a short line under it) 0.5 (text 914
  scale; label was 0.38: GDLM 93 v3, "the fotnt bit too small"). Text shrinks with the camera's zoom, so a sign shown at zoom
  0.5 is made 2x (`zoom` option). Nothing under 0.45 on screen: `tools/textcover.js` SMALL (warning).
- **Letters spaced for GD's font** (GDLM 93 v3's pong "BORING", one 914 per letter, came out mangled in GD; the viewer's
  stand-in font is narrower): GD's big font is ~25 units a capital at scale 1 (I and punctuation 0.5, M / W 1.2:
  arcadefx.js GLYPH_W). Single letters on one row closer than that: textcover.js LETTERS (fails).
- **Small and high.** About two blocks tall, its bottom 3+ blocks over the player's lane: it never crowds the play.
- **Arrives, never pops.** Fades in over 0.5 s while it settles on its chains (ease out), ~1.5 s before the player reaches it;
  its frame brightens once as the player passes under it; it fades away ~1.2 s after.
- **Out of the play.** Placed where no block or hazard is, behind the player, nothing with a hitbox.
- **Long enough to read, in view** (GDLM 93 v2: "doesnt stay for enough time to read in vision"): readable 1.5 s + 0.55 s a
  word (levelsigns.js readHold), and a sign that stays longer rides with the camera's x so it never scrolls out of view.
- **Words one layer in front of their plate** (plate, frame, mount on B2; words on B1). GD sorts z order only inside one
  sprite sheet, and a text object (914) uses the font's sheet, so a word on the same layer as a plain block behind it is
  drawn under it: GDLM 93 v1's pong word "BORING" on its B1 glass never showed in GD while the tetris text beside its well
  (on the sky) did (Evgeni's run, 2026-11-30). The best explanation, to be confirmed on the next run of GDLM 93 v2.
- **Over the gameplay, always** (Evgeni 2026-11-30 on GDLM 93: "we need the signs above the gameplay ( the blocks sometimes
  hide them )"): blocks and spikes draw on T1 by default (catalogue.tsv), so a sign on B2 / B1 slid under any structure it
  rode past. Plate, frame and studs on T3, words on T4 (still a layer over their plate); only the mount (chains, post) stays
  behind the play on B2. The signature's figure and words too. `tools/textcover.js` COVERED fails a text with anything drawn
  over it along the way it rides (first sweep: 24 levels and labs built before, mostly the old B-layer signature).
  Since 2026-11-30 the signature's three lines sit on their own dark framed plate too (`tools/signature.js` `plate()`, sizes
  0.6 / 0.48 / 0.45 on screen), and loosetext no longer exempts it: a level built before shows LOOSE on its sign until rebuilt.
- **Machinery hidden.** Only trusted triggers; no marker objects (tools/machinery.js).

## Use
```js
const kit = require("./levelsigns.js").kit({ g0: 9600, ch0: 1180, palette: { plate, frame, text, glow, chain } });
objects.push(...kit.sign(ctx, { t, text: "AUTO", sub: "sit back", style: "hang", objects }));
header = kit.header(header);
```
Lab: `node tools/levelsigns.js lab` -> levels/lab/gdlm_signs_lab.gdlvl (hang, hang with label, a long word, post, THE END).
First use: Hellgate's auto part (`tools/hellgate_auto.js`, "AUTO / sit back" as the cube lands for the run, fire palette).

## Open
- GD's font is wider than our render's; the plate width uses 25 units a character at scale 1 (from GDLM 93 v3's overlap in GD;
  not measured letter by letter yet).
- Styles to add when a level needs them: a banner across a corridor, words cut into a block wall (`plate` is only a flag now).
