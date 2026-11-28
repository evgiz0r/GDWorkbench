# Handoff: "Make deco look like real art" (2026-11-28)

The thread that owned the deco look, the lego catalogue page and the visual judge's deco side, relaunched fresh because its
context grew too long. Read CLAUDE.md, PREFERENCES.md and WORKBOOKS.md first, then this.

## What this thread owns

- **The lego catalogue**: https://claude.ai/artifact/HNZF2JRKi7XkQ8SawvF4Kr (private; version 143; capabilities assets,
  comments, db). Tabs: Themes (theme cards, the theme layout board, 🎲 section generators), Effects, Designs, ...
  - Build: `node tools/designs.js page --out <scratch>/lp2`, copy `designs.js designs.json fx.json fxtab.js layout_check.json`
    into the publish folder next to `index.html`, publish with Artifact (url above, `root` = that folder, `files` = those 5).
  - `index.html` is the PUBLISHED page (skeleton + the LOOK script + injected data). Get it with Artifact `read` on the url;
    patch changes from `tools/lego_page.html` into it with the same edit. Never rebuild it from the template (loses data).
  - If a publish is refused for a file another session published (layout_check.json), `read` it with `path`, compare, merge.
  - db collections: `designdraw` (his board drawings, revision docs {at, design: "layout:sec:<key>", tiles: [{c, r (from
    the bottom), t}]}), `designsecs` (his added sections), `pagework` / `themework` (work panel rows), `genrating`,
    `genroute`, `claudestatus`, `fxrating` / `fxnotes`, `comments`. Comments wake the owning session: read with
    ArtifactComments, answer in the thread, resolve when done.
- **Themes / Effects tabs**: tools/designs_tab.js, tools/fxtab.js, tools/blockfx.js; the page side of the 🎲 generator.
- **Deco pipeline pieces**: tools/structdeco.js, tools/livescene.js, tools/decogeom.js, tools/grounded.js.
- **Visual judge, deco side**: tools/visualjudge.js (`shots <level> --sections` = the deco sheet, 2 frames per song
  section; `put ... --focus deco|joints`), tools/joints.js (zoomed crops of joints), report.js "Deco look" and "Joints" lines.
  knowledge/visual_judge.md has the method and results.

Other threads: the generator thread owns tools/sectiongen.js and gencheck (send it generator notes from the page); the dual
thread owns GEN.dual.

## Done in the last day

- Deco sheet per section after the deco pass (typebuild --run makes it; report "Deco look").
- Page work panel on every main page (done / in progress / to do, with pictures from assets): PREFERENCES.md rules,
  tests/page_prefs.js `workpanel`.
- tools/joints.js: crops of holders, seams, inner corners, outer-corner `edge`s and decogeom spots, reviewed by a Haiku
  helper. Evgeni: "the issues were with the 3d usually", so the prompt asks about 3D faces first and treats the short lit
  stripe / dark round shapes / hollow outlines as the look; `--3d` = only the 3D kinds. Theme Hellgate: 6 notes (side faces
  meeting with a step at cols 74, 76, 186 = decogeom MERGE3D; doubled depth strip col 300; spike and saw against 3D edges).
- Board: dash orbs Q / M and the D block (▢, 1755, the wave slides) in the tool row; sections can be `explain: true`
  (📖 "explanation only, not generated": `dash`, `my-mx0r2s2c` wave dashes) in knowledge/layout_sections_added.json;
  `tools/designs.js layout --apply` keeps the flag and repo-only sections.
- Dash patterns (knowledge/section_types.md "Dash: Evgeni's four patterns", "Explanation-only sections, and wave dashes"):
  cube dash forces all 6 dashes; wave dashes follows his drawn path (9 presses, Harder, a ~100 ms jiggle after dash 2).

## Rules he gave (in the docs already; the short list)

- Joints / deco judging: zoomed crops of connection and holding points; 3D faces are where the faults are.
- Spikes leak (6 x 12 box): block the way around with blocks. Put a hazard where you land after the intended release: the
  release is part of the timing. A dash is a hold like wave / ship / robot. A ~1 frame skip of something minor is fine.
- Wave layouts: D blocks on floor and roof so it can slide, otherwise the solver spams.
- "Explanation" sections are marked and never generated.
- Every work item carries a picture where it helps; every main page shows its own done / in progress / to do.
- Short messages. Workbook (artifact) first. Republish in batches.

## Open / next

1. DONE 2026-11-28 (relaunch): typebuild --run writes the 3D joint sheet + decogeom line into the report; theme hellgate
   rebuilt clean (DECOART.md "Geometry, checked"); slides.js tests a held dash. Still open: joints on GDLM 78 once it has a
   current route; a "dash orb left out" count in layoutcheck.
2. Spikes / saws placed tight against structures (theme hellgate cols 68, 270, 286): layout's, not deco's.
3. make.js falls back to viewer/song_grids.js when local/beats has no grid (cloud sessions can make song levels now).
4. The real game is unchecked for: a hanging spike blocking a dash, D blocks (1755) under the wave.
5. Effects are not judged yet (he: "will need to think how to express flow, sudden changes and pace... slowly").
6. tests/dualgen.js "normal: no hold gets past 3 taps" fails on main (likely stale: holds are allowed at normal); the dual
   thread's call.

## Key files

tools/designs.js, tools/designs_tab.js, tools/lego_page.html, tools/layoutsections.js, tools/layoutcheck.js,
tools/visualjudge.js, tools/joints.js, tools/decogeom.js, tools/structdeco.js, tools/structdesign.js, tools/report.js,
tools/pagework.js, knowledge/layout_sections.json, knowledge/layout_sections_added.json, knowledge/section_types.md,
knowledge/visual_judge.md, DECOART.md, PREFERENCES.md, WORKBOOKS.md.
