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

## Animated combos (2026-11-29)
Evgeni: "static designs maybe dont tell the story ... glow effect of animation, something very soft (or less soft) or patterns
moving on the structure itself ... combinations of glow / movements in the block / on the block / in the spikes".
- `tools/decoanim.js build | render | judge` -> GDLM deco anim lab (levels/lab/gdlm_deco_anim_lab.gdlvl), 12 combos of breathe
  (soft / strong), runner (a light running along every open edge), sweep (a glow wave through the blocks), spikes beat. All on a
  4 s cycle so a clip loops. Clips: `levelmap.js --clean --shapes --at t1,t2,...` (new: the map at fixed level times) cut per
  station -> local/decotaste/anim/<combo>.mp4; ~2 min for 40 frames x 12 clips (cloud).
- Motion features (`decotaste_feat.py --motion <dir>`, on 8 px cells): change, jerk, moving share, period. The motion score
  is his words as rules (soft or less soft both fine, never jumpy, a pattern that moves), NOT fitted: waits on his clip ratings.
- Caveats: the still judge swings with the breathe phase (median of 4 frames used); the runner reads as "jerky" to the jerk
  measure at 10 fps (a small light moving 12 units a frame), so its motion score is likely too low; sweep disks show a
  moire grid. Clips are the shapes render, not GD: alpha / colour / move triggers only (no pulse), checked in GD later.
- His 5 still marks: every light left the slope's slant unlit ("the slope is weak", "the slopes are not covered").
  decoround `slantLight` now lights slants (pattern top: the up-facing ones too, "the whole top path"). Refit with his 2
  numeric ratings: 25/34 held out; the new pair is missed (the judge prefers "today" over outside/6/round, he does not).

### Round 2 (bred from his round-1 clip ratings, knowledge/deco_taste/anim_ratings.json)
His ratings: breathe strong 4/10 ("decent ... quiet solid vibes"; soft "a bit too soft"), sweep 4/10 ("never fully empty again ...
same pattern again after small time"), runner + breathe 2/10 ("dont like that they dissapear and reapear", "the white circles dont
fit ... something that could pulse"), all: the round disk at the spike's root is out ("radiate from the spike itself").
- `tools/decoanim.js all --round 2` -> levels/lab/gdlm_deco_anim_lab_r2.gdlvl, 9 combos all on breathe strong: spike glow
  (fake-spike 1889 halos standing on the spike's base, breathing in phase with the blocks), spike ripple (3 halos lit outward on
  each breathe peak), wave (the sweep every 2 s, rests at 0.35, never empty), flow (dashes in the palette's light streaming round
  every open edge, one a second, each fading in / out at its edge's ends, pulsing with the breathe). Clips in local/decotaste/anim/r2/,
  scores in knowledge/deco_taste/anim_r2.json, page cards "R2 · ..." on top.
- Motion score is now ordered like his ratings (tests/decoanim.js): strength (too soft), smooth, full (new feature `empty`: share
  of the loop the moving light is all out), nopop (new `pop`: moving cells lit in one frame), calm.
