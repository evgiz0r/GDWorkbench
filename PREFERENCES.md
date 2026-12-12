# How Evgeni likes to work with us: interaction preferences

Evgeni, 2026-11-28: "lets make some project or repo or dunno rule, that we could iterate over my interaction preferences".
This is that list: pages, messages, effects, experiments. It started after the Effects tab came out without folding
sections twice.

**How to use it:**
- Every session reads this before building or changing a page, or before writing to him.
- When he states a new preference, add it here in the same commit as the change, as one line with his words and the date.
- If a tool can check it, add the check to `tests/page_prefs.js` and mark the line **[checked]**.
- When he changes his mind, edit the line. Don't add a second line.

CLAUDE.md "Rules" has the longer story for some of these. This file is the short list, and it wins if the two disagree.

## Pages (workbooks, catalogues, boards, viewers)

- **Never break his work on a page: no refresh while he works, nothing he made is ever lost.** (2026-12-03, after a republish reloaded the Snow Games layout page mid-edit: "you deleted my layout :(", "from now on and forever in all sessions we never refresh a working on layout forever and ever we will somehow avoid breaking the user working with the ui".) Before republishing a page he may be working in, check its db / comments for activity in the last 30 min and wait (or publish to a new page) if there is any. Every edit autosaves as he makes it (device + db) and comes back BY ITSELF after any reload, as it was; kept edits are listed on load (layout pages: `tools/layoutpage_page.html` "KEPT EDITS COME BACK"; edits in progress: the layout player, LAYOUTPLAYER.md "Work in progress", checked by `tests/layoutplayer.js`).
- **Gameplay on a screen shows the whole of it, floor to roof.** (2026-12-03: "zoom out to fit the whole thingy", "when we have gameplay on a screen we always want the whole thingy on our screen".) Any page, card, picture or video that shows gameplay frames its full height; the layout player zooms out by itself (LAYOUTPLAYER.md, `tests/layoutplayer.js`).
- **Everything folds.** [checked: `tests/page_prefs.js` folds] Every top-level section has a clickable header, and the
  page remembers each fold per viewer. Long explanations start folded, and cards in a long list start folded to one line.
  (2026-11-26 "need to UI of a top level section to be always collapsible"; 2026-11-28 "the effects are not collapible,
  need to scroll a lot between these sections", and again the same day.)
- **No long scrolls.** Only one big card is open at a time: opening one folds the others. Keep a "fold all" control near
  the top. (2026-11-28)
- **More than about 4 buttons in a row go behind one ▸.** The one or two main actions stay outside. (2026-11-27)
- **A viewer fits the window: no page scroll, the timeline at the top, the path one labelled click away.** [checked:
  `tests/viewer_fit.js`] Where you are in the level and how to move is always on screen (a strip under the top bar, drag the
  level, keys); details go in a side panel. (2026-12-02 "its always streched below screen. hard to control where it is on the
  map ( its down ). i dont know where the "show path" ... is")
- **Controls never sit on the gameplay or scene view.** They go above or below it. Only his own marks and the player draw
  on it. (2026-11-27)
- **Hovering over any UI highlights it somehow** (buttons, selects, chips, summaries). [checked: `tests/hover_rule.js`] (2026-11-27 "in all workbooks forever")
- **⟳ refresh with "last refreshed HH:MM" on every page,** with a spin when clicked. Use `tools/snippets/refresh.html`.
- **When the page's DATA was last rebuilt, in one place only** (2026-11-29: "when the data was last refreshed ... dont wanna put details everywhere"): a page whose data is rebuilt by a tool sets `window.DATA_AT` (ISO) and the refresh snippet shows "data from <date, time>" instead of the load time; no per-section stamps. Example: showcase (tools/showcase_mains.js).
  (2026-11-27)
- **The page keeps its view across reloads:** tab, scroll position and folds. Republish in batches. (2026-11-27)
- **Notes autosave as he types,** with "saved" / "not saved: why". There is never a save button.
- **One 📨 send to Claude per page.** It sends only what is new. Notes go open -> seen (folded) -> fixed (removed).
  (2026-11-27)
- **Jobs he starts are buttons on the thing they are about,** with "asked Claude HH:MM". (2026-11-27)
- **Every main page shows its own done / in progress / to do** (2026-11-28 "on the main pages have the done/in-progress/todo
  relevant to that page"), for the tab on show, with estimates from measurements only. Sessions write db collection
  `pagework` ({tab, title, about, state: doing | waiting | todo | done, owner, est_min, basis, started, done_at}) when they
  start, queue or finish work on that page. [checked: `tests/page_prefs.js` workpanel, main pages] Example:
  tools/lego_page.html "THIS PAGE'S WORK". (Grew from the 2026-11-27 "🛠 being worked on" panel.)
- **Each work item carries a picture of the issue or of what is being made, where one helps** (2026-11-28 "add something
  visual if possible to represent the issue or what is being worked on", a general rule). Cheap way first: reuse a picture
  the work already made (deco sheet, 🎲 generator shot, judge frame, level map); render a new one only when it says more than
  a line; else none. `node tools/pagework.js doc ... --pic <image> [--crop x,y,w,h]` -> the doc's `pic` (480 px JPEG).
- **He works in the claude.ai workbook pages, never localhost or another browser.** A page that fails in the app is our
  bug. (2026-11-27)
- **No native dialogs** (alert / confirm / prompt). [checked: `tests/no_dialogs.js`, `tests/page_prefs.js`]
- **Short text on cards.** Show scores with a few sub-scores, not long prose.
- **A place to comment on every page,** and **markers (📍 / ✎) wherever a spot can be pointed at.** (2026-11-28)
- **No UI in viewer videos or pictures** (for now): renders, shots and recordings show only the level. (2026-11-28)
- **When we talk about a task, suggest a workbook page for it, or an addition to an existing one.** (2026-11-28)
- **A level being built has its own page, and he's told when a part is ready to look at** (2026-11-28 "in the process i dont
  play enough. or view ... 'your layout is ready to view', or 'here is a view per section' while they are progressing"):
  LEVELPAGE.md. Send the section's link (`<page>#s3`) the moment it lands.
- **Show a level in the viewer, a bit zoomed out,** so he can ✎ mark it. Don't send links while he is already working in
  the viewer. (2026-11-25)
- **A layout to look at or edit goes out as one of our layout tools, never a picture** (2026-12-01, after spotmap SVGs of
  TowerOfSkill's ship / wave: "when i ask to edit a layout i dont want a picture obviously i want one of the tools we have to
  view generate edit layouts"; "you give me pictures so you get pictures"). Send the viewer link he can ✎ mark in
  (`node tools/link.js <level> --zoom 0.5 --beats --md`, at the spot with `--t`), the level page section or the catalogue's
  🎲 generator / board -- not spotmap / levelmap images. A picture only beside the link, when it says more.

- **An answered note shows "✓ done" with a remove button** (2026-12-03: "did you get to the comments? they are stuck there. if its seen just put it below as done where i can remove it"): Claude writes `reply` + `replyAt` on the note's doc; the page shows "✓ done" on the card's line and the answer under the note with 🗑 remove (deletes note + answer), and looks again every 30 s. Example: tools/decobook_page.html `isDone` / `clearNote`.
- **One layout player for every layout, never a new UI** (2026-12-03: "we have layouts everywhere and we invent some new ui
  all the time. i want something like the viewer but not that heavy and akward for layout playing ( build when reuiqred,
  playback , path , marks ) each thread invents on its own"): `lib/layoutplayer.js` in a page, or `tools/layoutpage.js` as a
  page. Missing a feature -> add it to the player. LAYOUTPLAYER.md. [checked: `tests/layoutplayer.js`]
- **The level stays in view while browsing a list** (2026-12-03: "as i go scroll down the video stays up"): a page that pairs the viewer with a long list puts the list in its own scrolling panel (a right column on a wide screen, a sheet under the level on a phone), never under the level in the page's scroll. Example: tools/decobook_page.html `#db2`.

## Messages

- **Short.** A few lines, details only when he asks (2026-11-28 "too much text"). Lead with the result.
- **Name a level with its link** (`tools/link.js --md`).
- **Times come from measurements only.** Give the basis, or say "not measured". (2026-11-24)
- **Each note he gives becomes a soft rule plus an AI check.** Reply with the rule, which check catches it now, and what
  else it found. (CLAUDE.md "Every note he gives also asks: why didn't the AI catch it?")
- **Merge to main once tests pass** without asking him. Installing into GD, uploading and launching GD still need his
  yes.

## Look of effects and levels

- **Calm, not flashy.** Effects and block lights swell over 2 beats or more instead of flashing every beat. Pulses come
  on bars or less often. Never white flashes. (2026-11-28 "too flashy ... prolong the animation")
- **Background things stay in the background.** Clouds go behind the play, locked to the camera with parallax, never
  attached to the player. (2026-11-28)
- **Animations are tied to the level's objects.** Creatures stand on real blocks and fly fixed lines; nothing floats on
  air. (2026-11-28)
- **Riding along with the player: x only, pure deco, rare.** A scene in the blocks (pong, stick fight) rides with the
  player along x, never on y ("we dont want some scene to be jumpy as its attached to the player"). Attaching to the
  player is only for pure deco, sometimes, "and that as well pretty rare". (2026-11-28)
- **His names win.** For example "moving colors" (not "nine circles") and "tetris" (not "up and down"). (2026-11-28)

## Work and experiments

- **Everything stays in sync across projects and machines.** (2026-12-12: "i want things not to get out of sync. i dont mind even starting new projects or threads, but prefer it to be just consistent as i work on the laptop too sometimes now".) Pull main before every round, merge (never rebase / force-push), one owner thread for generators and for deco, the rest log g-issues / DECOART notes; CLAUDE.md "Working with other projects and machines".

- **Experiments can be peeked at any moment.** Each result is written as it finishes, with a running summary. Run broad
  first, then deep. (2026-11-28)
- **Self-healing generator loop.** A note becomes a gencheck flag, then many seeds, a fix, and the shares before and
  after. He likes this loop. (2026-11-28)
- **Viewer first.** Nothing is installed or uploaded until he has seen it and says so. (2026-11-24)
- **Experiments are silent:** muted viewers, test actions marked as tests. (2026-11-24)
- **Real-game lab runs** (2026-11-29): ask before each play, unless he said "you can run for a bit" or gave a time window; sound is fine when needed. GEODE.md "Playback".
- **Always some labs pending** (2026-11-29): "lets also have some pending labs in the pipeline always to test something that we dont know or not sure yet" -- LABS.md, at least 2 ready.
- **Viewer starts quiet** (2026-12-02: "can you not show the move triggers and stuff its very noisy"): 🎬 motion (trigger outlines, paths, the trigger lane) is off by default; turn it on with key T or ⚙ view.
- **Gameplay views we draw must be doable in GD** (2026-12-04, after Snow Games' editor 3D looked smoother than the GD build: "when we start implementing views of the gameplay itself lets try to make stuff we know are doable and transferable to gd"): a preview / editor view of gameplay (snow3d, 3D sketches, story views) uses only what GD can show -- the GD camera (a static camera 1914 chain, offsets, zoom, rotate 2015), objects locked to the player, triggers we have checked -- and is built from the same code the GD builder uses (tools/snowgd.js for Snow Games), so the page is the GD level, not a nicer picture of it.
