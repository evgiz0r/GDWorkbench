# The layout lab -- generated sections, joined, in a workbook page

> **RETIRED 2026-12-14.** The pages this doc describes were deleted at Evgeni's ask ("unworkable"). Every level is now seen, played and marked in the workbench viewer: WORKBENCH.md. Kept as history.


Evgeni (2026-12-01): "i want to have a workbook specific about the layout generation. each of generations that i can play with
(like in the current workbook). 2 sections combined, i would be able to select two sides and generate a 2 section. then we will
see some stats - how long, how long without skips, how to add blockers, how to make them balanced, which layouts are not working
properly today".

Page: `link:genlab` (private artifact; URL in local/genlab/url.txt and local/private_links.json). Build: `node tools/genlab.js
[--out dir] [--url <artifact url>]`, then publish with the `publish.json` it writes (db + comments capabilities, as the phone page).

## v2 (2026-12-01): any number of sections, the static layout, performance per section and join, feedback

Evgeni: "i want the layout just static with the path. Where i can view the path. No snapping to grid. I want to be able and do
also more sections. I want performance per section, joining. It should be easy to generate, view the result, feedback the
specific generation, or feedback on specific generator. All collapsible and organized data i want to iterate with it on the phone".

- **Sections**: 1-8 cards (add / copy / move / remove), each type, tier, seed, length, blockers. `Combo.buildN(zs)` joins any
  number: run-up | j0 | A | j1 | B | ... | jEnd. A plan that dies in join k gets `fixJoin(c, GD, {join: k})`; else the section
  after it (or the one it dies in) is remade from the next seed, up to 3 rounds per section.
- **Layout** (the lab's main view, a canvas): every gameplay object drawn at its exact float position (no grid lines, no snap),
  section bands with their names, join bands, the path the planned presses fly (real physics), press dots, holds as thick
  lines, skippable presses ringed, join-fix presses purple, a death ✕. Drag to pan, wheel / pinch to zoom, ⤢ fit height,
  ↔ all. Tap a section to pick it for feedback. **Since 2026-12-03 this is THE shared layout player** (lib/layoutplayer.js,
  LAYOUTPLAYER.md): always on top while the bands scroll under it, ▶ playback that never starts by itself and plays through
  unsolved spots, 📍 marks with their own list band, ✏ grid edits with a re-check, 🎮 you play. The lab passes hooks for
  its bands, blocker rings (🧱 toggle), skippable presses and join-fix presses. The viewer build (tools/web.js) is gone.
- **Performance**: a card per section (generation all / first try, seeds thrown, length, presses a second, longest wait,
  skippable presses, spam / hold blocked, blockers asked / placed, difficulty bar), a card per join (plans meet or fixed, fix
  search time, rerolls, presses in the join, no-click gap across it, difficulty step to the next), and the whole combo.
- **Feedback**: this generation (the whole combo or one section: 👍 / 👎 + a note) -> db `genfb` (doc `<run>-<part>` with type,
  tier, seed, cols, blockers); this generator (0-10 + a note) -> db `gennotes` and `genrating` (`{key, score, at}`, which
  `node tools/genrating.js set` reads, so typebuild picks by it); past notes on that type shown under it. One 📨 send sends every
  vote / note not sent yet. Read them with ArtifactData `list` genfb / gennotes.
- `labruns` docs now hold `secs[]` and `joins[]` (one row each).

## What it does (v1, still true for the checks)

- **Pick side A and side B**: section type (every sectiongen type but dual / dash), tier, seed, length, blockers (auto = typebuild's
  `BLOCK_SHARE` by tier, off, max 0.7). ⚡ generate makes both pieces **in the page** (tools/sectiongen.js through
  tools/pagebundle.js, plans replayed by lib/planreplay.js), joins them (lib/combo.js) and shows the combo in the layout player:
  replay it, 🎮 play it, mark it, edit it.
- **Join**: run-up | portal j0 | A | j1 | B | j2, joins by lib/scenejoin.js, 1x speed, presses placed by x. When the two plans don't
  meet in the join, `Combo.fixJoin` searches one tap / hold there; if that fails B is rerolled from the next seed (up to 3), as
  typebuild rerolls the later section.
- **Stats, streamed as each is measured** (a combo ~0.5 s, with all checks 1.5-5 s):
  - generation time: all seeds (with every thrown seed and reroll) and the kept seeds only (each made again alone);
  - seeds thrown with their reasons, join fix tries;
  - length, presses a second, longest wait for a press per side;
  - skippable presses (`Combo.skips`, ⏱ buttons jump the player there and play), lazy (clears with no press / held);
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

- `lib/combo.js` -- build / play / fixJoin / skips / pace / lazy / balance, and the lego doors (2026-12-04: `door` makes each section
  enter at the previous exit's height, `trim` cuts plain lead-in / tail columns, `level` raises earlier boxes to a higher next door;
  the page's `doorSide` runs them after each make / reroll); node and browser. Test `node tests/combo.js`.
- `tools/pagebundle.js` -- sectiongen.js as page code (`window.SectionGen`, `window.SectionGenRequire`). Also the catalogue's 🎲:
  before this, ship and wave threw "not in the page: ./corridorroom.js" there (since the corridor-room change); the catalogue page
  needs a rebuild + republish to get the fix. `node tests/sectiongen_page.js` runs this same text.
- `tools/genlab.js` + `tools/genlab_page.html` -- the page: its own, around lib/layoutplayer.js (LAYOUTPLAYER.md); libs in
  `genlab.LIBS`. Headless check in `node tests/layoutplayer.js` (first combo loads paused, no page scroll).

## First findings (2026-12-01, live check in headless Chromium)

- 14 of 64 pieces flagged: `fly` (flying corridor) skippable presses on every seed; `closecube` 1.8 s waits with no press on every
  seed; `my-mwz1s7po` (flying on the grounds) 2 s waits and a skip; `flappy` a skippable press.
- The blockers pass often places fewer than asked: opencube at insane, share 0.6 -> 0 placed (gaps already blocked, a wrong press
  changes nothing, or no free cell off the route).
- Same tier is not the same difficulty across types: opencube normal 0.002 vs flappy normal 0.123 (v2 cost a second), 24.6x.

## Open

- The live check does not run the ship/wave hazFill or the timing knob (`window: false`, as the catalogue).
- Duals and dash are not in the pickers.
- Balance across sections is a generator target, not a page button: the ⚖ "balance it" post-fix, 🎰 random types and
  🧱 "off vs on" were removed 2026-12-02 (Evgeni: "why do we need this button and not fix the generator"; he could not tell
  what they did). The perf card still shows the balance ratio as a measure.

## State and handoff (2026-12-02, the thread that built v1 / v2 closes)

- Page: `link:genlab`. Rebuild on current main: `node tools/genlab.js --out <dir>`, then publish `<dir>/index.html` with the
  files in `<dir>/publish.json` to the same artifact (list its files first if a publish is refused as unread).
- Blockers are visible (Evgeni 2026-12-02: "i cant see if its on or off"): each section card says `🧱 blockers ON` / `OFF`
  in a coloured chip with how many the generator placed; the layout rings each placed blocker in yellow ("spam" / "hold");
  the layout toggles say their state in words (`path: on`, `blockers: off`). Blocker cell `[col, row]` (row from the
  bottom) of section k sits at world ((secs[k].x0 + col) * 30 + 15, row * 30 + 15).
- Orbs and speeds (Evgeni 2026-12-03: "do we have orbs/speeds?"): each section has `speed` (0.5x / 1x / 2x / 3x) and
  `orbs` (on at typebuild's ORB_RATE by tier / off), with an "orbs ON: n orb clicks" chip. A piece is made and checked at
  its speed (the replayer gets `speedName`); lib/combo.js `buildN` reads `z.speed` (a ratio of 1x's blocks a second), puts
  a speed-portal column one column before the section and counts ticks through the speed changes from where the player's
  box touches the portal (counting from the column put presses ~2 ticks late at 2x). Mini is not in any generator yet.
- Tap to explain (Evgeni 2026-12-03 on a mark: "Idk what im looking at"): a plain tap on the layout says, under it, what is
  there: the section or join, the objects within a block by name, a blocker and why, a planned press, where the plan dies,
  or "empty space".
- 📍 mark on the layout (Evgeni 2026-12-03: "let me mark on the layout without the viewer starting to play"): `📍 mark: on`
  then a tap pins a note at that spot (time from the path), saved as the viewer's own mark (db `marks`, same fields plus
  `view: "layout"`). Since v3: the player's 📍 mark tool and the "📍 Marks on this layout" band (✓ done, 🗑 remove, 📨).
- tools/sectiongen.js reads its debug env vars through `ENV` ({} in a page): the orb pass's bare `process.env` threw in the
  page ("process is not defined") as soon as the lab asked for orbs.
- Built on main with PRs 439 / 442 (ball / spider orbs, less empty space): the live check shows the generators as they are.
- Open: the rows under "Open" above; a reply path for his per-generation notes (db `genfb`) is read by whoever owns the
  generators, not by this page.
