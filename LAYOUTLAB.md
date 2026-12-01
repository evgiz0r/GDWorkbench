# The layout lab -- two generated sections, joined, in a workbook page

Evgeni (2026-12-01): "i want to have a workbook specific about the layout generation. each of generations that i can play with
(like in the current workbook). 2 sections combined, i would be able to select two sides and generate a 2 section. then we will
see some stats - how long, how long without skips, how to add blockers, how to make them balanced, which layouts are not working
properly today".

Page: `link:genlab` (private artifact; URL in local/genlab/url.txt and local/private_links.json). Build: `node tools/genlab.js
[--out dir] [--url <artifact url>]`, then publish with the `publish.json` it writes (db + comments capabilities, as the phone page).

## What it does

- **Pick side A and side B**: section type (every sectiongen type but dual / dash), tier, seed, length, blockers (auto = typebuild's
  `BLOCK_SHARE` by tier, off, max 0.7). ⚡ generate makes both pieces **in the page** (tools/sectiongen.js through
  tools/pagebundle.js, plans replayed by lib/planreplay.js), joins them (lib/combo.js) and opens the combo in the phone viewer
  built into the page: replay it, 🎮 play it, mark it.
- **Join**: run-up | portal j0 | A | j1 | B | j2, joins by lib/scenejoin.js, 1x speed, presses placed by x. When the two plans don't
  meet in the join, `Combo.fixJoin` searches one tap / hold there; if that fails B is rerolled from the next seed (up to 3), as
  typebuild rerolls the later section.
- **Stats, streamed as each is measured** (a combo ~0.5 s, with all checks 1.5-5 s):
  - generation time: all seeds (with every thrown seed and reroll) and the kept seeds only (each made again alone);
  - seeds thrown with their reasons, join fix tries;
  - length, presses a second, longest wait for a press per side;
  - skippable presses (`Combo.skips`, ⏱ buttons jump the viewer there), lazy (clears with no press / held);
  - blockers: tools/blockers.js's spam / hold blocked share per side, blockers asked (share x gaps of 2.5+ columns) vs placed,
    gaps still open to both; 🧱 = the same seeds with the pass off and on;
  - balance: each side's v2 cost a second (lib/difficulty.js, as tools/mainhard.js), the ratio vs tools/secbalance.js's 2.5x;
    ⚖ steps the harder side down a tier (or the easier up) until it fits, each step a combo in the history.
- **Which generators misbehave today**: per type, typebuild's thrown-seed terms and post-build patches (knowledge/genissues/
  rejects.jsonl via tools/genreject.js), knowledge/gencheck.json flags, his ★ ratings; 🔬 live check = every type at normal and
  hard, seeds 1-2, made and checked in the page (~20 s for 64 pieces): plan clears, not lazy, no skippable press, no 1.6 s+ wait,
  a hard piece with few blockers. Open play-test issues and the ranked list from GENERATOR_ISSUES.md below.
- db collections: `labruns` (every combo, for Claude to read), `labcheck` (live check rows), `notes` (his note, 📨 send to
  Claude with the combo on screen), `pagework`.

## Files

- `lib/combo.js` -- build / play / fixJoin / skips / pace / lazy / balance; node and browser. Test `node tests/combo.js`.
- `tools/pagebundle.js` -- sectiongen.js as page code (`window.SectionGen`, `window.SectionGenRequire`). Also the catalogue's 🎲:
  before this, ship and wave threw "not in the page: ./corridorroom.js" there (since the corridor-room change); the catalogue page
  needs a rebuild + republish to get the fix. `node tests/sectiongen_page.js` runs this same text.
- `tools/genlab.js` + `tools/genlab_page.html` -- the page (panel around the viewer from tools/web.js, as tools/levelpage.js).

## First findings (2026-12-01, live check in headless Chromium)

- 14 of 64 pieces flagged: `fly` (flying corridor) skippable presses on every seed; `closecube` 1.8 s waits with no press on every
  seed; `my-mwz1s7po` (flying on the grounds) 2 s waits and a skip; `flappy` a skippable press.
- The blockers pass often places fewer than asked: opencube at insane, share 0.6 -> 0 placed (gaps already blocked, a wrong press
  changes nothing, or no free cell off the route).
- Same tier is not the same difficulty across types: opencube normal 0.002 vs flappy normal 0.123 (v2 cost a second), 24.6x.

## Open

- The live check does not run the ship/wave hazFill or the timing knob (`window: false`, as the catalogue).
- Duals and dash are not in the pickers.
