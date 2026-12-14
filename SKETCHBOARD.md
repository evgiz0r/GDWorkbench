# The sketch board

A freehand whiteboard where Evgeni sketches a level, and a layout made from it on demand (Evgeni 2026-12-14: "some kind of
whiteboard where i can sketch a level again. drawing wise, no grid ... basic placement, some kind of way for me to mark the
path, some kind of drawing/text. i will not fully draw everything everywhere. we can try to turn it into a layout, below
the whiteboard - on demand. everything collapsible"). First use: the prison escape level (PRISON.md).

It is ONE private page, `link:sketchboard` (`node tools/privlinks.js sketchboard`), a sibling of the workbench viewer
(WORKBENCH.md): the viewer shows built levels, the board is where he draws. The old whiteboard (DRAW.md, viewer/draw.html,
later the old viewer's ✏ draw) went with the retired viewers; its sketch format (lib/sketch.js) and layout fitter
(lib/sketchfit.js) are what this page runs on.

## Using it

- **✏ Board** (folds): ✋ move things / pan, ✏ draw (freehand, a colour; only on the sketch, never in the level), 〰 path
  (where the player goes: a climb in it reads as a jump), T text, 🧽 erase, ▦ place (folds open: ground / blocks / spikes
  lines, block, slab, spikes, saws, orbs, pads, mode portals, gravity, size, speed, teleport, 👆 click here), ↶ ↷, ⌂ start.
  No grid: everything stays where it was drawn. The ground line is y = 0 with block numbers under it.
- One finger / the mouse uses the tool; two fingers pan and pinch zoom; wheel zooms (Ctrl+wheel finer, trackpad sideways
  pans), right or middle drag pans. A tapped thing (✋) gets a row under the tools: turn 90°, 🗑; text gets its input there.
- **🧩 Layout** (folds, under the board): "turn into layout" runs the layout fitter on a COPY of the sketch in the page
  (~10-200 ms), plays it with its clicks in the game look (lib/scene.js, the workbench's renderer), says whether it clears and
  lists what it read or changed (jumps read from the path, jumps added, things moved). The board is never changed by it.
- ☰ lists his sketches (newest first), ＋ new, 🗑 (tap twice; the doc is only marked `deleted`, never removed).

## Where sketches are kept

The page's db collection `sketches`, one doc per sketch (lib/sketch.js format: `{v, name, speed, items, made, at, lastFit}`),
saved 0.7 s after each change, plus a copy in the device's localStorage (a change not stored yet wins on the next load). A
republish of the page never touches them. The page never writes on load (only after he changes something).

Claude reads one with db_list / db_get on the artifact, saves the doc as JSON, then
`node tools/sketch.js <file.json> --fit --wip <session>` (the same fit as 🧩, a .gdlvl, and a workbench version via wip.js).

## The 〰 path pen

`lib/sketchfit.js` `pathPresses(sk)`: along each path stroke (resampled every 5 units), a climb of 0.35+ units per unit over
12+ units and 30+ units in all is a press at its foot, unless a 👆 mark is within 1.5 blocks. These presses then go through
the fitter like drawn marks (moved, dropped, added at deaths). Flying modes take marks as hold / release toggles (the
fitter's rule), so a path through a ship part reads roughly; mark presses there with 👆 for now.

## Every lesson goes into the tools (his rule)

Evgeni 2026-12-14: "whatever we learn in the sketch->layout of whatever to deco, i want it also not to be always local
patches but something that for next time sketch->level will be easier". So when a sketch is built into a level (the prison
escape is the first), every fix found on the way -- reading a stroke, a section kind, a join, a deco choice -- lands in a
shared piece, not in that level's script:
- reading the sketch: `lib/sketch.js` (new pens / stamps / item kinds) and `lib/sketchfit.js` (how strokes, paths and marks
  become blocks and presses);
- section kinds a sketch names (a maze, flappy windows, clouds ...): a generator in `tools/sectiongen.js` / its own tool with
  a key, which the fitter or a brief can ask for -- never a hand-placed copy inside one level's builder;
- deco: the deco pass options (structdeco / minimal / bgart / designthemes) chosen by data, so a sketch's colour or note can
  pick them;
- each such piece gets a line here under "Pieces from built sketches" and is reachable from the board's 🧩 when it runs in a
  page (or from `tools/sketch.js --fit`).
A level thread that patches something only for its own level says so in its commit and logs the general version as open here.

## Pieces from built sketches

(none yet; the prison escape thread adds its pieces here)

## Code and tests

- `tools/sketchboard_page.html` (the page), `tools/sketchboard.js build [--out dir]` (inlines lib/ -> index.html, ~0.55 MB;
  publish with publish_files to `link:sketchboard`, only when the page's code changes; check his sketches' `at` first and hold
  while he is drawing).
- Checked headless (Playwright, a fake `claude.use("db")`) at 1280x800 and 390x780 touch: path, stamps, drawing, text, two-finger
  pinch, reload keeps the sketch, 🧩 clears, no page errors.

## Open

- No song or beat lines on the board yet; no "send to Claude" button (he says the sketch's name in a thread).
- The fitter reads ground / blocks / spike lines and objects; freehand drawing and text stay notes for whoever builds.
