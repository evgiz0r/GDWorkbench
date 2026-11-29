# Deco taste judge

A small judge of how deco LOOKS, fit on Evgeni's own verdicts, used inside generation (Evgeni 2026-11-29: "close the cycle":
not only "yes it's good" but what is wrong, where, and which knob fixes it). Page: https://claude.ai/artifact/EKQSQYvd2UdXP3BcSiK3vy

## How it works
- `tools/decotaste_feat.py <png...>`: 11 picture features, each one a thing he said (crisp, soft, reach, squareglow, banding,
  edges, flat, oddangle, hueclash, white, spread; the file's header gives the quote per feature) + `where` (the worst cell).
- `tools/decotaste.js data` renders the lab levels (glowlab, backdroplab rounds, block designs) with `levelmap.js --clean
  --shapes` and crops each station; `fit` fits Bradley-Terry weights on pairs inside a group of `labels.json`, pulled to his
  rules' signs (L2 lam 5, no sign flips); `score <png...>` = 0-10 + reasons (feature, where, the generator knob to move).
- `tools/decoround.js [--rounds N] [--n N] [--min-light 0.03]`: block lights from knobs (where, width, shape, opacity,
  pattern) -> the judge scores all -> the best one's reasons become knob moves -> next round. Streams
  local/decotaste/rounds/progress.jsonl; result knowledge/deco_taste/round_lights.json.
- `tools/decotaste_pagebuild.js` -> local/decotaste/page/ (publish as the page above). His ratings land in db `ratings`;
  dump them to a dir and `node tools/decotaste.js labels <dir>` adds them as a new label group, then `fit` again.

## Results (2026-11-29, 33 pairs)
- Held out (leave one group out): 25/33 = 76%. His rules alone, no fit: 26/33. In sample 29/33. Chance 50%.
- By group: lights 5/5, hazards 5/7, backdrops 3/6 (weak: "depth" vs "a place" look alike to it), hell blocks 5/5, blocks 7/10.
- With 33 pairs the fit adds little over his rules: the value is the reasons and the loop, not the number.
- Caveats: hueclash was redefined (sky hue vs structure-line hue) after seeing false hits on drawn blocks; lam 5 was picked
  while seeing held-out numbers. Both make 76% a bit optimistic.
- Rounds: glow lab's best (inner rim) 4.3 -> r1 6.2 -> r2 6.8 (inside the block, width 14, strip, opacity 0.7, all edges),
  then stalls: the moves it knows run out. Without the lit-area gate it picks "no light" (min-light 0.03 fixes it).

## Open / not caught by a tool yet
- squareglow counts any glow along straight edges, not only glows that end square at a corner.
- Empty backgrounds (he said "bit more empty") have no feature.
- Round outside lights look fine by eye but score low for banding: check with his ratings.
