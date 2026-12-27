# The workbench viewer

One private page (`link:workbench`, `node tools/privlinks.js workbench`) where Evgeni sees, plays and marks every level any
thread makes. It replaced, on 2026-12-14, the phone viewer, the Snow Games editor, the layout lab, layout -> video and the
per-level layout pages (his words: "unworkable", "the tower i just cant scroll"; the ask: "should be easy to zoom move see
mark. should be easily updated from anywhere i look and any thread working").

**Pads and portals as they read in GD** (2026-12-23, after the full Hellgate's pads could not be seen at all): `lib/scene.js` draws a pad
as a lit dome at its own spot (it was 11 units lower, inside the floor), mode / gravity / size portals as filled glowing ovals with a
thick rim, speed portals as chevrons, one more per speed.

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
- **Mirror portals (45 / 46)** flip the picture while the view rides with him, as GD does; looking around freely shows the level unflipped (lib/scene.js
  `mirrorAt`; a version put with an older engine simply doesn't flip).
- `names.json` = the name a level has in GD once it has one of its own (`Singularity Race`); `putRow` writes it, the list and the search use it, links and marks keep the file name.
- Only a change to the page's own code needs a republish: `node tools/workbench.js build --out <dir>` (~0.5 MB:
  tools/workbench_page.html with lib/scene.js, look, vfx, physics, camera, objects inlined), then publish_files to the same
  artifact. Before republishing, check his marks' `at` (db `marks`) and hold it while he is active (PREFERENCES.md).

A PC session has no `/mnt/project-files`, so its put writes no workbench version (DIR is empty there): a cloud thread puts it.

## Look before you post

Every `wip.js put` also draws `<stamp>__<session>.png` beside the version: `tools/wbshots.js` renders it with the page's own
code (lib/scene.js at game zoom x GD's zoom) at the start, each mode change, zoom / static-camera triggers, the death spot
and the end, and prints `!! DEATH` / `!! OFFVIEW`. The page ignores the png. The thread Reads the sheet and fixes what looks
broken before telling Evgeni (his rule 2026-12-14). `--no-shots` / `GDLM_WBSHOTS=0` = off; `--at t1,t2` for chosen moments.
A build made only to be timed or tested runs with `GDLM_WORKBENCH=0`: nothing of it reaches the viewer (2026-12-23: two timing runs of
`typebuild --run` stood there for half an hour as Hellgate 1:34's newest versions).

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

- Left list: levels newest first, search box. `#<base>` / `#<base>--t40` links open a level at a second (`tools/link.js`); `--both` at the end opens it as game + layout.
- **⬒ game + layout** (key S; 2026-12-27, Evgeni: "this view where I have the game and the layout in the bottom"): the game on top, the
  layout below it, always the same moment, on any level, remembered on his device. It looks at the middle of the next 2 s of the route, so
  the way ahead is in view in any direction. Drag or scroll it = go through the level (the game goes along), Ctrl+wheel / pinch its own
  zoom, double-click plays from there, 📍 mark works on it. Page code only (`setSplit`, `layView`, `drawLayout`): old versions have it too.
- **The layout drawing** (the lower half of game + layout, and ⋯ "layout only"; `lib/layoutlook.js`, 2026-12-27, Evgeni on a box per object:
  "it's just way too cubey ... I don't know what I'm looking at"): a plain dark board with a grid of blocks, all blocks, slopes and the
  ground as whole shapes with one outline, everything that kills in red (spikes as spikes, saws as saws), orbs, pads and gates in GD's
  colours with each gate's name, the route yellow where he holds. Flat also where the game's picture is tilted. It is page code, not part
  of a version's engine, so every old version shows it too; also drawn when the view is over 260 blocks wide. ~0.5 ms a frame. Test `node tests/layoutlook.js`.
  Orbs and pads the route sets off are bright, tied by a line to the spot on the path, and flash as they go off; passed-by ones are faint (`LAYOUTLOOK.hits`, his "it's not exactly clear which orb activates").
- Drag pans, pinch or Ctrl+wheel zooms, a plain wheel moves ALONG the route (on a tower the view climbs with the floors),
  Shift+wheel moves up / down, double-click plays from there. Keys: space play, F full screen, M mark, S game + layout, 0 whole level,
  1 game zoom, L level list, +/- zoom, arrows.
- The timeline (beat lines from viewer/song_grids.js, marks, the ghost past a death) and the overview strip below it (the
  whole level, x and y scaled apart so a tower's floors stack) both seek / move the view on click or drag.
- 📍 mark, tap the spot, type: it saves as he types (db collection `marks`, one doc per mark:
  `{level: <base>, ver: <version file>, t, x, y, text, at}`); done / 🗑 on each. Threads read them with db_list on the artifact.
- Volume (2026-12-26, Evgeni: "not to be binary"): the slider beside 🔊 in the bar, remembered for each level on his device; a level he
  never set plays at the last volume he chose, 50 at first. Squared (`audio.volume = (v / 100)^2`), so half sounds about half as loud.
- The view and moment are kept per level on his device; the page never reloads itself.
- No route yet (or the route dies): the camera runs on as a ghost along the level, the death marked.

## Code

- `lib/scene.js` (node + browser): `prepare(levelStr, events)` (the run, the look timeline, vfx, an x index), `draw(ctx, L,
  view, k, opt)` (GD layer order; layout-only past 260 blocks wide), `follow` (the game-like camera; a level with its own zoom / camera offset / static camera gets GD's view centre and zoom from lib/vfx.js centresOf + zoomAt, and the page multiplies that zoom into its scale while following), `overview`, `tickNear`.
  In a level that turns its gameplay (2900 channels) triggers are timed by lib/vfx.js `chanTimes` (the channel walk), not
  by x (2026-12-14, LOOP.md); the page has the libs inlined, but plays each version on the version's own engine (below), so only the page's own code (and rows with no engine) needs a republish.
- `tools/workbench_page.html` (the page), `tools/workbench.js` (build / put / check / engines / migrate / song / ls).
- Testing headless: open the built index.html in Playwright with a fake `claude.use` that serves `files` from
  /mnt/project-files and an in-memory `db` (how it was checked 2026-12-14: tower, rainbow road, rgb dream, phone 390x780).

## Nothing that dies gets in (2026-12-23)

Evgeni: "if you see it dies, just don't show me." Night Slalom and full Hellgate had cleared for us and died in his viewer. Cause:
the page carried the `lib/` of its last publish, while each version was solved on newer (or a branch's) physics, so the same
presses died in the page. Fixed for every level:

- **Each version names its engine.** `putRow` (tools/workbench.js) replays the version from start to end with the page's code as
  one script (every lib the page uses, `engineText`), and writes that script to `workbench/engines/<sha256, 16 hex>.js.gz`; the row
  carries `engine` and `checked {dur, at}`. The page runs the version on that engine, so what was checked is what he sees; later
  physics changes or a branch's physics need no republish and break no old version.
- **`wip.js put` refuses a replay that does not reach the end** (dies, or no route): `!!! workbench: REFUSED ...`, exit 2, nothing
  written. With no saved route it solves first in the background and puts after. `--ghost` = on purpose, a layout with no route.
  Give it the clearing route: `<level>.planned.json` or the saved one is taken by itself; `node tools/workbench.js put <level.gdlvl>
  --session <s> --route <route.json>` for a level outside wip.
- **The page skips a newest version that dies** (put by a checkout older than this): it opens the one before it and says so.
- `node tools/workbench.js check [rows]` = every version replayed on its own engine. `engines [--dry] [--from <checkout>]
  [--history <full clone>] [--shard i/n]` gives old versions theirs: today's physics, else the physics of their day; one that
  clears on none goes to `workbench/held/<base>/` (kept, not listed).
- Put from the checkout that built the level: its engine goes along. Test: `node tests/workbench_page.js` (the real page, headless).

## The main levels (2026-12-27)
`node tools/mains_view.js [n ...] [--note "20=..."] [--dry]` puts RobTop's main levels with our routes of today (knowledge/mains/routes.json) in the viewer as
"Main N: name", session `mains`, so Evgeni can say what he would not play (DIFFICULTY.md "Hard for nothing"). The levels come from `local/official_NN.json`: they
stay in `local/` and in his private viewer. Songs: `songs/90000NN.mp3`. A dual part draws the second player too (lib/scene.js), his way in light blue.

## Open

- PC sessions can't put directly (no project files on the PC).
- No GD art (RobTop's sprites stay off pages others may see; this page draws the game look itself).
- Marks are read by threads with db_list; no "send to Claude" button yet.

## Look before you put (Evgeni 2026-12-14)

"maybe take like 1-2 screenshots before posting a level in the viewer especially in more complex parts its all bugged and
could be found by you": before a `wip.js put`, render the level as this viewer draws it at its hardest moments
(`node tools/wbshot.js <level> <planned.json> <out> t1,t2`) and fix what is wrong first. The first use found the game zoom ignoring the level's own zoom / camera offset (fixed in PR 718: follow() returns GD's view and zoom).

## The player between the layers (2026-12-23)
lib/scene.js draws the player, his trail and particles after the B layers and the blocks, and before deco on T1-T4, as GD does: front deco that
covers him in GD covers him here. Before, he was drawn over everything, so a lit cap over half the cube (Canvas Run, 9.2 s) showed only in the
real game. `tools/overplayer.js` names such spots, also for deco that triggers move or fade in. Versions put earlier keep the engine they came with.
