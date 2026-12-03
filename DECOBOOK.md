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
Check: tools/islandmotion.js BARE (rules.js "island motion"). Open: a check for a pattern that pauses; structure-to-structure
patterns ("every second platform different", "one pattern on top and one on the bottom") as a look option.
