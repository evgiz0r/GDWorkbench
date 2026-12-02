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
- **New**: new backgrounds (lavasea, rift, ruins, cave behind part 12) and the old island light, to compare.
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

## Island motion (the first rule from this page)
"i want the blocks in the middle to be part of the movements on the structure. if something moves on them but not on the
blocks themselves which are on air or something, it looks wierd." The light pattern on the blocks (decochunk.js texfx) ran
level-wide, so a floating strip showed a slice of it. Now each island (no ground-row cell, under 3 rows, 60 cells) lights
as one piece, the islands taking turns on the beat (`islands: "unit"`, default; `"world"` = before; look `isl-world`).
Check: tools/islandmotion.js (rules.js "island motion"); 272 SLICE strips in levels built before.
Open: whether he meant the light (this) or the islands physically moving; ask on the page.
