# The feature loop: one GD feature from study to viewer

Evgeni, 2026-11-28: "how to make this somewhat of an iterative process over features, maybe with me directly: study about X
-> simulate -> some reasoning and understanding about the feature -> long lab in gd for testing -> adding to generators ->
adding to viewer (might be earlier if needs me somewhere in the loop for feedback)". And on the visuals: "part of the
visuals is also understanding the vibe of the feature (quick, soft, long ...)". He said yes to this loop the same night.

A **feature** is one thing GD can do that our levels should use well: a game mode or object (duals, red / black orbs,
portals), a look (glow, hazard looks, backgrounds) or a scene (creatures chasing). Each one moves through six fixed
stages, owned by ONE thread from start to end. Evgeni's own steps are stages 4 and 6; feedback from him can come at any
stage.

## The board

**The feature board**: a private claude.ai artifact (https://claude.ai/artifact/PWPmkAdpoc6Y8RZNjQx9Nb), one card per feature:
the stage it is in, what waits on him, the vibe, every stage's note and links, the intent check, a 📍 note per card,
🔨 move it on (asks Claude), 📨 send. Page `features/page.html`, data `tools/features_data.js` from
`knowledge/features.json`. Follows PREFERENCES.md (folds, one card open, refresh, autosave notes, this page's work).

**Moving a card (every session that owns a feature):**
- Live: ArtifactData `set` / `update` on the board's db collection `features`, doc `<feature id>`, with the fields that
  changed: `{stage, waiting, stages: {<key>: {state, note}}, at}`. A new feature: a doc with `name`, `owner`, `vibe` too.
- Lasting: when a stage lands, write the same into `knowledge/features.json` in the commit that lands it, and republish
  with fresh data now and then (`node tools/features_data.js --out <scratch>/data.json`, Artifact publish
  `features/page.html` with `files: {"data.json": <that file>}`).
- `waiting` names what he must do, in one line, or is empty. Never leave a stage `doing` that waits only on him: say so in
  `waiting`.
- Read his notes each wake: ArtifactData `list` on `marks` (newest revision per `item`; mark one seen with a new revision
  `{..., seen: true, reply}`); `pagework` lists this page's own work (PREFERENCES.md).

## The six stages

| # | stage | done when | who |
|---|---|---|---|
| 1 | **Study** | what it is, where the main levels and rated levels use it (with times / ids), a few examples measured | Claude |
| 2 | **Sim** | in lib/physics.js (gameplay) or drawn by the viewer / shoot.js (looks), with a test; open mismatches listed in PHYSICS.md | Claude |
| 3 | **Understand** | rules for easy / hard, its difficulty cost (DIFFICULTY.md), **its vibe** (quick, soft, long, sharp, airy ...: how it should feel, which the deco, effects and pacing then match), and its **intent list** | Claude |
| 4 | **GD lab** | the intent check passes on the sim first; then a long auto lab he runs in GD with the probe mod, probe log vs sim compared, mismatches into PHYSICS.md Calibration | **Evgeni** runs it |
| 5 | **Generator** | in the section generators or the deco pass with an **amount control** the orchestrator sets; gencheck + intentcheck over many seeds | Claude |
| 6 | **Viewer + catalogue** | shown in the viewer and the catalogue with votes; his feedback folded back as soft rules | **Evgeni** looks |

A stage can be `skip` (a look feature has no physics). A note from him at any stage goes back to the stage it concerns.

## The vibe

Every feature has one line of vibe from stage 3 on (Evgeni 2026-11-28). It is what the visuals are judged against: a red
orb is "a big launch, airy", a chase is "menacing, fast, never in the way". The intent list's vision check asks the judge
whether the frames feel that way, and a generator's deco and effects around the feature take their pace from it (quick
-> short moves on beats; soft / long -> swells over 2+ beats, PREFERENCES.md "Calm, not flashy").

## The intent loop: Claude catches its own misses (tools/intentcheck.js)

Evgeni, 2026-11-28: "if you plan 3 demons chasing or whatever, you would be able to catch on your own somehow". Before a
scene, effect or feature lab is built, the builder writes what it must do as an **intent list**
(`knowledge/intents/<name>.intents.json`; example: `knowledge/intents/examples/chase.intents.json`). Then:

1. `node tools/intentcheck.js check <intents.json>`: the mechanical intents on the level's own run (lib/vfx.js, as the
   viewer draws it): `visible` (at least N groups in view), `clear` (never within B blocks of the player), `moves`
   (travels at least U units), `hidden` (not in view yet). Seconds. Exit 2 on a miss.
2. `node tools/intentcheck.js shots <intents.json>`: frames at the `vision` intents' times + a prompt naming each intent
   and the vibe; a session (or its Haiku helper, as tools/visualjudge.js) answers `<id> | PASS or MISS | why`, then
   `node tools/intentcheck.js put <intents.json> <answer.txt>`.
3. The builder fixes each miss and runs again, until it passes or it says plainly which misses it could not fix. Evgeni
   sees only that version. A builder can call `check()` inside its own loop with `{level, path}` (no files).
Results go to `knowledge/intents/<name>.json` stamped with the level's version (stale when the level changes); the board
shows them on the feature's card.

First run (2026-11-28, the Hellgate chase lab): the mechanical checks passed for the chase window, and a check from t = 0
caught the three demons drawn over the player for the first half second, before their lock-to-player move fires. The
vision check called "dark silhouettes" a MISS (they are bright red, the back one half cut by the frame's edge) and the
vibe a PASS.

## Seeded features (2026-11-28)

Duals (lab stage), red and black orbs (understand), portal looks and play (study), glow and hazard looks (viewer),
backgrounds (waits on his A-E colour pick), scenes: creatures chasing (understand, first intent list).
`knowledge/features.json` has each card.

## Open

- Vision answers are by a session's look or a Haiku helper; `intentcheck.js review` with an API key is not built (copy
  visualjudge.js `review` when a key is around).
- The camera window in the mechanical checks is popin.js's generous one (6.5 blocks behind, 12 ahead); the frame can cut
  a thing it calls visible (seen on the chase lab). Tighten it from lib/camera.js when it matters.
- Not yet wired into typebuild / generators: each generator that makes scenes should carry its intent list and run check().

Test: `node tests/intentcheck.js`.
