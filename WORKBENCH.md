# The workbench viewer

One private page (`link:workbench`, `node tools/privlinks.js workbench`) where Evgeni sees, plays and marks every level any
thread makes. It replaced, on 2026-12-14, the phone viewer, the Snow Games editor, the layout lab, layout -> video and the
per-level layout pages (his words: "unworkable", "the tower i just cant scroll"; the ask: "should be easy to zoom move see
mark. should be easily updated from anywhere i look and any thread working").

## Why it is fast to iterate

The old phone viewer baked every level (~105 MB of levels*.js) into the page, so every change meant a 5-minute republish in
batches, and each level had its own page. The workbench page bakes in NO level: it reads them from the project files through
the artifact `files` capability. A level reaches it without any republish:

- `node tools/wip.js put <level.gdlvl> --session <s> --note "..."` (every level thread does this already) writes one
  version: `/mnt/project-files/workbench/levels/<base>/<YYYYMMDDTHHMMSS>__<session>.json.gz`, a gzipped JSON row
  `{name, session, level, song: {id, offset}, note, version, made, solution: {events}}` (tools/workbench.js `putRow`).
  Or directly: `node tools/workbench.js put <level> --session <s> [--route r.json]`.
- The page rescans the list every 45 s and shows a green dot on a level with a version he hasn't opened. The level he has
  open is never swapped under him: a newer version is flagged in the version menu.
- Only a change to the page's own code needs a republish: `node tools/workbench.js build --out <dir>` (~0.5 MB:
  tools/workbench_page.html with lib/scene.js, look, vfx, physics, camera, objects inlined), then publish_files to the same
  artifact. Before republishing, check his marks' `at` (db `marks`) and hold it while he is active (PREFERENCES.md).

A PC session has no `/mnt/project-files`, so its put writes no workbench version (DIR is empty there): a cloud thread puts it.

## Look before you post

Every `wip.js put` also draws `<stamp>__<session>.png` beside the version: `tools/wbshots.js` renders it with the page's own
code (lib/scene.js at game zoom x GD's zoom) at the start, each mode change, zoom / static-camera triggers, the death spot
and the end, and prints `!! DEATH` / `!! OFFVIEW`. The page ignores the png. The thread Reads the sheet and fixes what looks
broken before telling Evgeni (his rule 2026-12-14). `--no-shots` / `GDLM_WBSHOTS=0` = off; `--at t1,t2` for chosen moments.

## Songs

`/mnt/project-files/workbench/songs/<id>.mp3`, never in git (Newgrounds songs belong to their artists; this private page only).
Evgeni 2026-12-15: "I need the songs of the levels we are creating in the viewer when I'm viewing them." So **every put carries
its song**: `putRow` (wip.js put, workbench.js put) copies `<id>.mp3|ogg` in from `local/songs/` or GD's own folder
(tools/gdpaths.js SAVE) when this machine has it; else it adds the id to `songs/wanted.json` (with the levels that need it) and
prints `song N is not in the viewer yet`. `node tools/workbench.js songs` = every level's song, here / MISSING / no song set.

Getting a missing one (the cloud can't reach Newgrounds or boomlings): from a cloud thread linked to his PC or laptop --
1. look in GD's folder (`AppData/Local/GeometryDash/<id>.mp3`, songs he played) and the checkout's `local/songs/` with
   `device_list_dir`; or on the PC `node tools/songs.js <id>` (fills local/songs);
2. else the built-in browser: open `newgrounds.com/audio/listen/<id>`, read the `audio.ngfiles.com/...mp3` url from the page,
   fetch it in the page and save it as `<id>.mp3` (lands in Downloads; 2026-12-15 for 1072970);
3. `device_stage_files`, then `node tools/workbench.js song <id> <staged file>` and drop it from wanted.json.
The page lists songs on its 45 s rescan and loads a level's song when the level is opened: reopen the level to hear a new one.
A level with no custom song (`official: 0`, GD's default) shows "no song": give it a song in its spec / brief.
2026-12-15: every level with a custom song has it (11 songs, incl. 1072970 the sun will shine and 592012).

## Using it

- Left list: levels newest first, search box. `#<base>` / `#<base>--t40` links open a level at a second (`tools/link.js`).
- Drag pans, pinch or Ctrl+wheel zooms, a plain wheel moves ALONG the route (on a tower the view climbs with the floors),
  Shift+wheel moves up / down, double-click plays from there. Keys: space play, F follow, M mark, 0 whole level, 1 game zoom,
  L layout only, +/- zoom, arrows.
- The timeline (beat lines from viewer/song_grids.js, marks, the ghost past a death) and the overview strip below it (the
  whole level, x and y scaled apart so a tower's floors stack) both seek / move the view on click or drag.
- 📍 mark, tap the spot, type: it saves as he types (db collection `marks`, one doc per mark:
  `{level: <base>, ver: <version file>, t, x, y, text, at}`); done / 🗑 on each. Threads read them with db_list on the artifact.
- The view and moment are kept per level on his device; the page never reloads itself.
- No route yet (or the route dies): the camera runs on as a ghost along the level, the death marked.

## Code

- `lib/scene.js` (node + browser): `prepare(levelStr, events)` (the run, the look timeline, vfx, an x index), `draw(ctx, L,
  view, k, opt)` (GD layer order; layout-only past 260 blocks wide), `follow` (the game-like camera; a level with its own zoom / camera offset / static camera gets GD's view centre and zoom from lib/vfx.js centresOf + zoomAt, and the page multiplies that zoom into its scale while following), `overview`, `tickNear`.
  In a level that turns its gameplay (2900 channels) triggers are timed by lib/vfx.js `chanTimes` (the channel walk), not
  by x (2026-12-14, LOOP.md); the page has the libs inlined, so a lib change shows only after a rebuild + republish.
- `tools/workbench_page.html` (the page), `tools/workbench.js` (build / put / migrate / song / ls).
- Testing headless: open the built index.html in Playwright with a fake `claude.use` that serves `files` from
  /mnt/project-files and an in-memory `db` (how it was checked 2026-12-14: tower, rainbow road, rgb dream, phone 390x780).

## A dying cube means a version with no route (or a stale one)

The page plays the row's `solution.events`; with none, or with a route made for an older build, the cube dies and the camera
goes on as a ghost. Put a level WITH its clearing route: `wip.js put` takes `<level>.planned.json` or the saved route by
itself; `node tools/workbench.js put <level.gdlvl> --session <s> --route <route.json>` for a level outside wip (name the
file by its base: the folder is the file name). Check first with the page's own code: `lib/scene.js` `prepare(levelStr,
events).death` is null when it clears. 2026-12-14: RGB dream v26 (its planned.json), prison v2 maze (f0-0-0-0) and
RainbowRoad v19 (an old 12-12 route on a rebuilt level; v19's ring ending needed 3 presses past the spec's seedPresses,
now levels/gdlm_113_rainbow_road.planned.json) were put again with clearing routes. The prison lab's random 1912 roll
can't be one route: the viewer shows a fixed pick.

## Open

- PC sessions can't put directly (no project files on the PC).
- No GD art (RobTop's sprites stay off pages others may see; this page draws the game look itself).
- Marks are read by threads with db_list; no "send to Claude" button yet.

## Look before you put (Evgeni 2026-12-14)

"maybe take like 1-2 screenshots before posting a level in the viewer especially in more complex parts its all bugged and
could be found by you": before a `wip.js put`, render the level as this viewer draws it at its hardest moments
(`node tools/wbshot.js <level> <planned.json> <out> t1,t2`) and fix what is wrong first. The first use found the game zoom ignoring the level's own zoom / camera offset (fixed in PR 718: follow() returns GD's view and zoom).
