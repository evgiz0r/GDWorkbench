# The level-in-progress page: one page per level being built

> **RETIRED 2026-12-14.** The pages this doc describes were deleted at Evgeni's ask ("unworkable"). Every level is now seen, played and marked in the workbench viewer: WORKBENCH.md. Kept as history.


Evgeni, 2026-11-28: "honestly in the process i dont play enough. or view. thats an issue as things are building in the
background that i could theoryically view but they are not embedded enough in the process: 'your layout is ready to view',
or 'here is a view per section' while they are progressing. I think would be cool to have a 'level in progress' page. where
its dedicated to that level" -- "would let me give more attention".

So every level being built gets its own private claude.ai page. The build writes each stage as it lands, and the page shows
it at once, playable. A session can then tell him "section 3 is ready" with a link straight to it.

## What the page shows

The phone viewer (tools/web.js), built for this one level, with a panel around it:

- **Top** (above the viewer): the name, **now** / **next**, and the **stages** strip: song plan, sections generated, layout
  joined, solved + route, deco pass, judge report, deco sheets, your look. Each stage is ✓ / ✱ / ○ / ✗ / … , with a note and a
  measured estimate while it runs. Stages with a level (layout, deco, final) have **▶ view**.
- **The level** (the viewer itself): play, 🎮 you play, ✎ marks with their own 📨, beats, the button strip, 🎬 motion (what the triggers move, with the trigger lane: VIEWER.md "Motion").
- **Under the canvas**:
  - **Sections**: one card per section with mode, type, time span, presses, difficulty label and tightest window.
    **▶ alone** plays the section by itself, as it was generated and checked. **🎮** lets him play that section.
    **▶ in level** plays its spot in the newest whole level, and **👁** opens that spot paused, to look at and mark.
    **✎ note** opens a note box that autosaves.
  - **Judge**: Layout score with its sub-scores, the difficulty, fairness, taste and visual lines, and the top notes as
    ⏱ jumps to a second before each spot.
  - **🛠 This page's work**: the build's running and waiting steps, plus db `pagework` items (done / in progress / to do).
  - **Notes to Claude**: a whole-level note and **📨 send to Claude**, which sends only notes not sent before.

Everything folds and remembers its folds, there's a "fold all" button, and the page keeps ⟳ refresh and hover styles
(PREFERENCES.md).

Links: `<page url>#s3` opens on section 3 (the viewer's own link parser opens `lp/s3`, and the panel highlights its card).
`<page url>#<level base>--t20` opens the whole level at 20 s.

## How the data flows

```
typebuild.js (build)            -> tools/progress.js -> local/levelpage/<base>/progress.json
  plan done, each section's       (start, step, section, stage, judge, now)
  state, then its OWN level +
  checked route (layoutcheck
  returns levelStr, events, x0)
make.js putStages(layout, deco,  -> progress.stage(): the stage files are viewable during the whole solve
  final)
typebuild --run: solve, judge,   -> steps + judge (report.txt parsed) + fromLevel (times from the saved route)
  sheets, review waiting
                                    |
node tools/levelpage.js <base>   -> local/levelpage/<base>/page/ (index.html + levels.js + data.json + the viewer's files)
                                    + publish.json (the Artifact call: db, comments, downloads)
node tools/progress.js rows <base> -> one ArtifactData batch (collection "progress": doc "state" + "sec-<i>" per section)
                                    = live updates WITHOUT a republish (the page listens and adds new sections at once)
```

- `local/levelpage/<base>/url.txt` keeps the page's URL (`levelpage.js <base> --url <url>` writes it once; later builds
  put it in publish.json).
- The page's newest state wins: data.json (the publish) vs the db's `state` doc, compared by `at`.
- A full level (Two Moons' is 1.1 MB) is too big for a db row, so it goes into levels.js at publish time. Sections alone are
  a few KB and go live as rows.
- A level not built by typebuild (Hellgate's parts) is set up by hand:
  `progress.js start <base> --name ... --steps id:label,...`, then `progress.js section <base> <i> '{"label", "file", "state"}'`.
  A section with a `file` opens that level.
- A level built before this page existed: `progress.js from-level levels/<x>.gdlvl --spec specs/<x>.json` fills the sections
  from the spec's sectionsInfo, the times from the saved route, and the judge from `<level>.report.txt`.

## Keeping it live (why a page went stale, 2026-11-28)

Evgeni saw Hellgate's page say "updated 10:25 PM, judge report running" at 1:07 AM. The cause: **node jobs cannot write the
page's database.** progress.js writes only the local file, and only a Claude session's ArtifactData call reaches the page.
The judge report was stopped after 2.5 h with no output. Its step stayed "doing" locally, and nobody pushed the rows.
So the rules are:
- **After every progress change, and whenever a background job ends** (its notification wakes the session), push the rows
  in the same turn: `node tools/progress.js rows <base>` and its ArtifactData batch. A job that is stopped or dies sets its
  step to failed or waiting before the push.
- **On every wake**, run `node tools/progress.js pending`. It lists the level pages whose local progress is newer than their
  last push; push each one.
- **The page warns by itself**: a step still "doing" with no update for over an hour (or past 3x its est_min) shows
  "⚠ no update for N min: this may be out of date" next to "updated".
- Never write the db's state by hand without also writing the local file. The next `rows` would overwrite it.

## What a session does

1. **Building a level with typebuild:** nothing extra. The progress file fills in by itself. After the plan, and again each
   time something lands that he should see (the first sections, the layout, the final level, the judge), run
   `node tools/levelpage.js <base>`, then publish with its publish.json (`url` from url.txt). Between republishes,
   `node tools/progress.js rows <base>` and the ArtifactData batch it prints keep the page live.
2. **Tell him with the link**: "s3 (wave) is ready: <url>#s3". Keep it to one line.
3. **On every wake**, read the page's db `notes` (and `marks`, the viewer's ✎). Answer each open note, then set its `seen`.
4. A by-hand step (a stitch, a fix after his notes): `progress.js step <base> <id> doing|done --note ...` and `progress.js now`.

## Pages

| level | page | made |
|---|---|---|
| GDLM 78 two moons rising | `link:page78` (private) | 2026-11-28 |
| GDLM 44 hellgate (gameplay, auto, ending, stitch) | `link:page44` (private) | 2026-11-28 |

## Checked

- `node tests/levelpage.js`: the store (steps, sections in order, a stage = ready to view), the judge parse, live rows
  without level strings, and the page build (panel split around the canvas, own title, only this level's entries, the
  section's song offset, data.json, publish.json capabilities).
- Headless (Playwright on the built folder, 2026-11-28): the panel renders, ▶ in level opens GDLM 78 at s5 (26.6 s) and
  plays on.

## Open

- Sections of a level built before 2026-11-28 have no level of their own until it is rebuilt by typebuild. On those, ▶ in
  level is the way in.
- A section's song offset is planned (its beat time minus the run-up), not measured on the section's own route.
- During a build, section times come from the plan's beats. They're replaced by the route's times once the level is
  solved (fromLevel), which can shift them by ~1 s (GDLM 78: s1 planned at 4.7 s, played at 3.8 s).
- The stage levels (layout / deco) have no route while the solve runs. They play as a ghost, a camera at the level's speed.

Fixed 2026-11-28: an auto part (Hellgate's auto and ending) had no saved route, so it played as a ghost camera with no
player. Now an auto level (`.planned.json` `{auto: true}`) gets its no-press route in tools/index_levels.js and on the
level page, and it plays to the end (Hellgate auto: clears at x 12983 of 12982).

- Stage entries replay the level's human route when it clears that stage (the deco / path stages share the final gameplay), not the
  builder's raw plan: Evgeni (2026-11-28) saw the deco stage's UFO press 3 taps 33 ms apart, a plan no person presses.
