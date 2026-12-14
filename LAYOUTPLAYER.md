# The layout player: ONE way to show, play, mark and edit a layout

> **RETIRED 2026-12-14.** The pages this doc describes were deleted at Evgeni's ask ("unworkable"). Every level is now seen, played and marked in the workbench viewer: WORKBENCH.md. Kept as history.


Evgeni (2026-12-03): "we have layouts everywhere and we invent some new ui all the time. i want something like the viewer but
not that heavy and akward for layout playing ( build when reuiqred, playback , path , marks ) each thread invents on its own".

**The rule: any page that shows a layout uses `lib/layoutplayer.js`** (inside a page of its own: `LayoutPlayer.mount`), or
`tools/layoutpage.js` (a ready page of layouts). Never a new canvas, replay loop or marks UI. If the player lacks something,
add it to the player (or a hook) so every page gets it. `node tests/layoutplayer.js` checks both.

The full viewer (`viewer/`, the phone viewer) stays for GD art, the song, beats, the camera and video. The layout player is
for layouts: their objects as shapes, the path, presses, marks and edits. It is 7 small scripts against the viewer's ~40, and it
opens in about a second.

## What it does

- **Build when required.** An entry is `{name, level}` (a level string or `{header, objects}`), `{gdlvl}` (the file's text),
  `{build: async () => level}` (made only when opened), or `{ask: "..."}` (not built yet; the page shows 🔨 ask Claude to build it).
  Its presses are `events` (`[{tick, type: "press" | "release"}]` or ticks), `plan` or `solution.events`.
- **A plain editor** (Evgeni 2026-12-03: "i just want a normal layout editor, with a path and easy way to mark erase and
  iterate"; the old look / ✏ edit / ▸ view menus were too much). Top bar: ▶ / ⏸ (Space), the time, a scrub bar, ⤢ fit.
  Bottom bar: ONE tool row -- ✋ move, 📍 mark, ⬛ block, ▲ spike, ● orb, ● blue, ▬ pad, 🧊 slide block, 🧽 erase, ✂ end (click: everything after that column is cut; Evgeni 2026-12-04: "maybe a control of end would help") -- then ↶ undo (Ctrl+Z),
  ↺ start over (only when edited), 🎮 try it, 🧭 always there: "find a path" while the path dies, "solve again" when it clears (Evgeni 2026-12-03: "where is the letting solve"). On a phone the labels fold to icons.
  The path, the presses and follow are always on; speed is 1x. The players' mode icons are the game's own (look.js
  `drawPlayer`, PR 484).
- **Playback never starts by itself.** ▶ / ⏸ (Space), the scrub bar, ←/→ one second.
- **It plays THROUGH unsolved spots.** Where the presses die, the spot gets a ✕ "not solved", and the run goes on from just past
  it (`core.runThrough`: tries a few small steps forward and up until the player lives 36 ticks), drawn as a dashed orange path.
  The replay never restarts. The line under the bars says "the path clears ✓" or "the path dies at N spot(s)".
- **✋ move.** Drag to pan, wheel or pinch to zoom (any tool: a right or middle drag pans too). A tap says what is there: the objects
  within a block, a planned press, an unsolved spot, plus the host's `explain`.
- **📍 mark.** Tap to pin a note. It saves as you type to db collection `marks`, with the viewer's fields (`id, level, file, t, x,
  y, note, made, at`) plus `view: "layout"`. With no db it saves to localStorage. `bindList(node)` lists the marks: → go there,
  "✓ done" when Claude wrote `reply` + `replyAt`, and 🗑 remove. `sendMarks(extra)` sends only what is new. The list is
  checked again every 30 s.
- **Paint and erase.** With block / spike / orb / blue / pad, click or DRAG to paint cells (one thing per cell); 🧽 erase rubs
  out what it passes. The RIGHT (or middle) button drags the view with any tool (Evgeni 2026-12-03: "move around the layout with my right mouse click", for every layout); erasing is the 🧽 tool only. One stroke is one edit: it re-checks the path at once
  (milliseconds), emits `edit`, and one ↶ undo takes the whole stroke back. (`core.slide` stays for code; the page has no slide.)
- **🎮 you play.** Hold the button, Space or the layout. A death goes back 2 s and is marked.
- **The whole gameplay height is on screen when a layout opens** (Evgeni 2026-12-03: "when we have gameplay on a screen we always want the whole thingy on our screen"): the first fit shows floor to roof. After that the view is his: no edit, mark, resize or restore ever zooms it (Evgeni 2026-12-03: "everytime i place it reset zoom in the layout"; "if i place a mark it zooms out. these zoom reset are super annoying"). A resize (a mark box opening, the window) keeps the scale and the middle of the view; a restored view comes back exactly as it was; only ⤢ / ↔ refit.
- **🧊 slide block** (Evgeni 2026-12-03: "that corridor in the wave i made, i want it to be slidable. maybe you can give a 'slidable'
  block i can place"; "by slider i mean in a way block + Dblock"): paints a block plus GD's D block (1755) in the open cell on its
  top and under its bottom (the wave touches the D and slides that face instead of dying; lib/physics.js `dArm`, unchecked in GD).
  Over an existing block it keeps the block and arms it; a D never takes a cell something holds. The D cells draw as icy waves;
  🧽 erases them. `core.place(GD, objs, "dblock", x, y)`; test `node tests/layoutplayer.js`.
- **🌀 portal + its dropdown** (Evgeni 2026-12-03: "give me to place the portals ( dropdown ill pick which )"): every mode (cube ... swing), gravity down / up / flip, mini / normal size, 0.5x-4x speed, dual on / off (`core.PORTALS`); picking one arms the tool, a click places it (one per click; it clears its 3 cells), 🧽 erases it by a click anywhere along it; the sim sets a mode portal's band from its y. The pick is remembered.
- **Spikes hang from roofs** (Evgeni 2026-12-03: "rotate spikes that attach to roofs"): `core.attach` turns a spike with a solid right above and nothing under it upside down, and one with a solid or the ground under it upright; every place / erase and a restored edit run it. It looks along the whole column: the nearest solid above against the nearest below, the ground counting as below; the closer one holds it (a roof 3 rows up beats a floor 6 rows down). Spikes turned sideways stay as they are. The band's invisible roof does not count yet.
- **auto: on solves by itself after an edit that leaves the path dying** (Evgeni 2026-12-03: "just tell me when this is solved", then "it solved after every edit its annoying i cant turn it off": the "auto" button beside 🧭, OFF by default, remembered per viewer): half a second after the edit, "🧭 solving…", then "🧭 solved ✓ N presses" (the plan is replaced) or "no way through: every path dies by column X (the killer)" or "ran out of time"; `opts.autoSolve: false` = off. With no full path the plan becomes the solver's FURTHEST run (`solveWhy` `.trail`, the further of the coarse and exact passes), drawn up to its ✕ with the killer named (Evgeni: "at least for the first jump into the portal"). Placed portals carry their name on the layout (ship, ball, gravity up, 2x speed ...).
- **🧭 keeps your path before the edit** (Evgeni 2026-12-03: "it always resolves from the start even if i changed nothing in the first 30 sec"): `core.solveKeep(GD, level, events, ms)` replays the current plan on the edited layout, then sweeps only from its state 1, 2, 4, 8, 16 or 32 s before the first death (each try gets most of the time left, 15 s in all: a 3 s try was cut off mid-search on his wave gate, Evgeni 2026-12-04 "go back further more then") (button held or not as the plan has it) and joins the result to the untouched presses before it; the joined plan is replayed to the end before it counts. Only when that finds nothing does it fall back to the whole-level `solveWhy`. On his Snow Games level: 0.8 s and 18 s of his own path kept, where the whole-level solve ran out of time at 8 s. The message says "your path kept up to N s". Then `core.simplify` drops press / release pairs while the run gets as far (the sweep zigzags where holds would slide: his D-armed wave corridor, 61 -> 19 presses in 0.3 s, the wave slides the walls).
- **🧭 find a path.** The page's own solver (`core.solveWhy`: `GD.solveAny` coarse, then exact with the time left, 6 s in all) replaces
  the presses with its path. When there is none it says which: "no way through" (the exact search finished: every path dies
  by column N, killed by what) or "ran out of time" (no proof). Evgeni 2026-12-03 ("why cant it solve"): his Snow Games edit had
  closed the ball's way at column 28 (floor spikes under a low block, roof blocks after it); the coarse sweep alone timed out
  at 4 s, the exact one proved it closed in 0.7 s.

## API

```js
// page: gd.js, objects_extra.js, objects_gd22.js, objects.js, dual.js, physics.js, then layoutplayer.js
const lp = LayoutPlayer.mount(el, { key: "mypage", marks: "marks", hooks: {
  bands: () => [{ x0, x1, label, color, sel, join }],      // sections / joins behind the layout
  rings: () => [{ x, y, label, color, r }],                // e.g. blockers
  pressRing: () => new Set([tick, ...]),                   // presses ringed orange (skippable)
  pressColor: tick => "#b48cff" | null,                    // a press dot's colour
  explain: (wx, wy, r) => ["a line", ...] } });            // added to what a tap says
await lp.load({ name, level, events });                    // or null to clear
lp.on("edit" | "check" | "tap" | "play" | "marks" | "solved" | "you", fn);
lp.play(); lp.pause(); lp.seek(seconds); lp.draw(); lp.fit(all); lp.levelString(); lp.state; // {t, playing, run, events, marks, ...}
lp.bindList(node); await lp.sendMarks("extra text");
```

Node: `require("lib/layoutplayer.js").core` has `prepare(GD, level, events)` -> `{w, level, run: {xs, ys, ghost, deaths, ok,
done, ticks, seconds}}`, `runThrough`, `decodeGdlvl`, `place / remove / slide / nearest`, `describe`, `solve` and `solveWhy`.

## A page of layouts in one command

`node tools/layoutpage.js <level.gdlvl | layouts.json> ... [--out dir] [--key name] [--title T] [--url U]` writes index.html,
lib/, layouts.js and publish.json (the Artifact call, with `db` + `comments`). A .gdlvl's presses come from its
`.planned.json`, then from the solutions cache, then nothing (it plays as a ghost through every spot). The page has a picker,
📂 open a .gdlvl from the device, the player, and a side panel that scrolls on its own: 📍 marks with 📨, ✏ edits with
💾 keep (db `layouts` plus a message to Claude), 📝 a note per layout (db `layoutnotes`). A URL hash opens a layout by name.

## Events a host page can follow

`draw` fires on every frame the player draws, with `{t, x, y, you, ghost, x0, x1, y0, y1}` (the moment, the player, the editor's
view in level units): a host view can follow the editor (the Snow Games editor's 3D view, DEPTH3D.md). Esc puts the tool back
to ✋ move, so a stray paint tool never sticks.

## Who uses it

- `tools/layoutpage.js` -- the standalone page.
- The layout lab (`tools/genlab.js`, LAYOUTLAB.md) -- since 2026-12-03, with hooks for section / join bands, blocker rings,
  skippable presses and join-fix presses.
- To move next: the deco workbook's snippet (DECOBOOK.md) when it shows only gameplay, the level page's section previews
  (LEVELPAGE.md), and the catalogue's 🎲 generator.

## Open

- A press timeline strip, like the viewer's button strip, is not built yet.
- Edits change gameplay objects only; deco is not drawn.
- `runThrough`'s resume is a guess at "just past the spot" (forward up to 12 blocks, up / down up to 6 rows). A spot it cannot
  pass ends the run there (`done: false`).

## Work in progress survives every republish and refresh

Evgeni 2026-12-03, for every session: "from now on and forever in all sessions we never refresh a working on layout forever
and ever we will somehow avoid breaking the user working with the ui".

- Every ✏ edit (and ↶ undo, and a 🧭 path on an edited layout) is saved within ~0.6 s: on the device (localStorage
  `lp:work:<id>`) and in the page's db collection `lpwork` (doc id `<mount key>__<entry.workId | id | name>`), with the edited
  level string, the events, the moment `t` and the view. The moment and the view alone are saved on the device as he moves.
- `load(entry)` looks the work up (the newer of device and db) and puts it back: the edited layout, "edited", the moment and
  the view; the info line says "your edits are back (HH:MM)". A page that loads entries must give each a stable, unique
  `workId` (or `id` / unique `name`): the lab passes its combo's key.
- Only his **↺ discard my edits** (shown while edited) drops it (`discardWork()`; the page hears `on("discard")`).
  `clearWork()` exists for a page that must drop it itself; 💾 keep does NOT clear it, he goes on looking at his edit.
- `mount(el, {keepWork: false})` turns it off (tests only); `{work: store}` swaps the store, `{workCol}` the collection.
- Pages: never generate or rebuild on load (the lab restores its last combos and waits for ⚡); keep page state (folds, tab,
  scroll, typed notes) per viewer as PREFERENCES.md says.
- Test: `node tests/layoutplayer.js` (an edit, a reload: the same level, edited, the same moment, ↺ discard shown; discard; reload as built).


## Layout -> video (2026-12-04)

Evgeni: "a thread with similar layout -> video" ... "what i see in the game thats the video". `node tools/layoutvideo.js page`
builds the layout page with one band of its own (`tools/layoutvideo_band.html`, via layoutpage.build `extra` + `capabilities`):
🎬 make the video stores the layout as it is now (edits included) and its presses in db `videoasks` and sends a comment. The
session then: ArtifactData list `videoasks` -> file -> `node tools/layoutvideo.js pull <file>` -> on the PC `render <id>`
(tools/video.js: GD's own art, the song if the level has one, under 19 MB for the asset store) -> stage the mp4 -> Artifact publish
`{url, file_path, asset: true}` -> `row <id> <url> <secs>` -> ArtifactData set `videos/<id>` and update the ask's `state`
(asked -> rendering -> done | failed). The band lists the videos of the open layout. The video has GD's art: private page only.
Page `link:layoutvideo`. Open: a real in-game capture (probe mod playback + recorder) instead of the viewer's GD-art render.

## Entry extras (2026-12-08, tools/genstages.js)

An entry of `tools/layoutpage.js` may carry `about` (a short text shown in an ℹ band above the marks), `lines` ([{x, color, w, label}] in world units: beat lines), `bands` ([{x0, x1, label, color}]: a stretch framed), `fit: "all"` (opens on its whole length) and `group` (entries of one group keep the view between them, so stages compare in place). ◀ ▶ beside the picker step through the list.
