# Text in a level: designed signs, never loose text

Evgeni, 2026-11-30, after beating Hellgate: "when we enter auto part, we should mention sign auto somehow. but lets not many just
sloppy text somewhere. lets design the way we present text as well". Every word a level shows (AUTO, a checkpoint, a section
name, THE END) goes through `tools/levelsigns.js`, so all levels present text one way.

## The rules
- **Mounted, part of the world.** It hangs on two chains from above the view (`hang`), stands on a post (`post`), or sits in a
  wall (`plate`). Never floating in the air on its own.
- **A plate behind the word.** A dark panel with a thin frame in the theme's line colour, so the word reads on any sky.
- **One type scale per level.** `title` (one word) 0.75 and `label` (a short line under it) 0.38 (text 914 scale).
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
- GD's font is wider than our render's; the plate width uses ~21 units a character at scale 1 (not measured in GD yet).
- Styles to add when a level needs them: a banner across a corridor, words cut into a block wall (`plate` is only a flag now).
