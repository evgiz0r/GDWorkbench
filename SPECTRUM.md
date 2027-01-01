# SPECTRUM.md -- GDLM 138, the new Rainbow Road

Evgeni, 2026-12-29: "Let's also improve the Rainbow Road. It's a bit boring having all 7 planets ... variety in the gameplay, not just planets ... just doesn't look as good as your
new stuff. In the beginning, there is also a glitch where we see the original gameplay. So if you think, just start over ... new ideas or shapes around moving parts."

Started over. The old one (LOOP.md, `gdlm_rainbow_road`, online ID 154040748) stays as it is, his drawing too. Name in GD: `RainbowRoad`, same song (Wishful, AeronMusic, NG 664389), from its 36th beat.

**The idea: a colouring book.** The world begins as an empty page with pale outlines. On the drop he dashes through a glass prism and his white light falls into seven colours; he runs
through them one by one, and what he runs on carries every colour he has so far as a stripe. At the end the page is coloured in and the seven stripes are the road.
The song has exactly seven parts of 32 beats between its break and its outro, so each colour is one part (16 s) and every change falls on a change of the song.

| beat | s | colour | shape and how it moves | he is |
|---|---|---|---|---|
| 0 | 0 | none yet | outlines on paper; the prism | cube, slow |
| 20 | 10.4 | red | triangles that fold: a pop-up book, ledges swing up like pages, paper cranes | cube, 2x from the middle |
| 52 | 26.6 | orange | circles that roll: on top of a rolling orange, from beat 68 inside its peel | robot |
| 84 | 42.8 | yellow | hexagons that pop out: honeycomb, bees; when he turns small the cells turn huge | ball |
| 116 | 59.1 | green | curves that slither: one snake as long as the place, its head at the end; decks to land on, a split way, once upside down | ship |
| 148 | 75.3 | blue | waves that roll, a whale jumps twice, a great wave at the end; three slides | wave (the song's calm part) |
| 180 | 91.5 | indigo | lines that are drawn: every click draws the next line between stars; the pictures are the crane, the bee, the snake and the whale | spider, 2x from the middle |
| 212 | 107.7 | violet | crystals that grow | swing, then cube, half of it under the roof |
| 244 | 124 | all | seven steps, then the dash along the road | cube, 2x |

131 s, 160 clicks, 117,344 objects in the file, about 7,000 of them triggers.

## Files
- `tools/spectrum/play.js` = the run on the beats (lib/beatplan.js). `--parts 3` tries one part alone (1 s), `--vet` = skips and windows (12 s).
- `tools/spectrum/look.js` = the rules of the picture, what he runs on, what kills, gates, camera, the wheels, how a colour pours in. `tools/spectrum/places.js` = the nine painters, and per place
  how a ledge comes and goes (`enter`), what hangs under it (`ledge`), what lies in the dark walls (`wall`), the edge of the colour that pours in (`wipe`).
- `node tools/spectrum/build.js` = 8 s, everything. Then `node tests/spectrum.js` (35 s), `tools/wip.js put ... --plan levels/gdlm_138_rainbow_road.planned.json`.
- `node tools/spectrum/hand.js [module]` = how often an unsteady hand dies in each flown part of ANY level planned with lib/beatplan.js, and where.

## The rules of its picture
- **Black kills, pale holds.** Whatever kills is ink black with a thin light rim, in every colour; what he may touch is near white with stripes. Everything else has a shade of its place, never black, never
  pale. So one glance tells play from picture, though each place is loud in its own colour.
- One shape per place, down to the thorns: triangles, cloves, stings, fangs, breakers, stars, crystals.
- Every real object is hidden by key 135. The old level hid 25 blocks by a trigger on the start line: it fires after the first picture, and that was the glitch he saw. `tools/startcheck.js` PLAIN finds it now.

## How the wheels work
A point (X, y) of the straight run is drawn at the angle (X - x0) / R of a round thing that is locked to his x and turns as fast as he runs (look.js `WH`, `roll`): on top of it (centre below) or inside it
(centre above). Under him everything is exactly where the run has it, further ahead it comes over the horizon. No turned camera, no turned gameplay. Pieces are there only within ~1.1 radians of him,
or what is long gone hangs over the picture. tools/airhaz.js looks where the run has things, not where the wheel shows them: its "on foot" lines at 31-43 s are false.

## Where it stands
- 2026-12-29: in the viewer (session rainbow-spectrum). Clears in the sim, no click can be left out, every change gives half a second, an unsteady hand flies every flown part. About 140 frames looked at.
- **Real GD, first play 2026-12-29 (home PC): cleared first try**, 131.8 s, path as the sim. Median 58 fps, but the orange part ran at 31-45: GD turned a whole wheel of 4000+ objects at once. Round 2 the same evening: each wheel
  is small bins turned only while in view (look.js `turning`, 900-1350 turned at once; `node tools/turnload.js`), plus the drawing flaws its 57 pictures showed. Not installed, not uploaded.
- **Real GD, second play the same evening (commit 46a16ab8): cleared twice, first try, 60 fps in every part**, no frame over 55 ms, the ten faults of the first play gone or small. After it, drawing only and not re-shot: the falling stars are out (white slivers behind ledges), the orange's rim
  has its missing thorn and goes on further to the left. Left as they are: tiny overlaps in half-faded rims, the snake's outline still a little stepped at 60-66 s.
- Lessons of the first play: a pouring sheet must lie over everything of the old place (B4 over the wheels); a slanted front needs its full block to start past the slant; a ledge that crosses onto a wheel stays straight as a whole;
  a black wall that ends tapers to a point; a bent band is drawn from edge point to edge point, never as turned rectangles; a flash over a gate is one piece (two see-through pieces show their seam); nothing pale hangs in points.
- Known: the ship's clicks at 60-61 s are short; the flip at 68.7 s forgives 40 ms, not 100.
