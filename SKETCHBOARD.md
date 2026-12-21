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

A thread may write a sketch for him (e.g. `rgbdream_v28`, the RGB dream's beats): the page checks the list every 30 s, and
a newer save of the OPEN sketch loads by itself when he has not drawn since opening it; otherwise `⤓ newer version` appears
and loads it on a tap, his own strokes kept one undo back (Evgeni 2026-12-14: "maybe it doesnt update as i touched it" --
before this the open sketch never took another save until reopened).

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

## Reading the design: clean, like the generators (his rule)

Evgeni 2026-12-14: "i will try to use this sketch mode a bit more ... i will require reasoning in a way of generation. i just
dont want it to be mega slopy with the placements and deco. now that you can translate sketches, you should be able to
understand some of the symetry or thematic patterns that maybe not that easy to do in generations".

So sketch mode is a main design path for every level, not only the prison. A sketch is his intent drawn by hand: wobbly
lines, a motif drawn three times a bit differently, two halves of a room that are meant to match. The translation must
read what he MEANT and build it as cleanly as a generator would: on the grid, level where it is nearly level, the same
piece exactly the same each time, mirrors exact, spacing even. Then deco follows the same reading: a repeated piece gets
the same dressing each time, a mirrored pair a mirrored dressing.

**Built (phase 1): `lib/sketchread.js`**, run by `lib/sketchfit.js` `fit()` before anything else (`{read: false}` = off)
and listed in the board's 🧩 change list with ≡:
- grid: blocks / spikes / saws to their cell, orbs / pads / portals to the half row, turns to 45 degrees;
- level: a nearly flat ground / platform / spike line made level at its block height;
- repeats: pieces (things drawn within 2 blocks of each other) of the same make-up and shape within 0.8 block are one
  motif: every copy becomes the best-drawn one, moved by whole blocks; 3+ copies nearly evenly spaced -> exactly even
  (a rhythm, e.g. "every 8 blocks"); nearly one height -> one height;
- mirrors: two pieces that mirror left-right (or a floor / roof pair top-bottom) made exact mirrors about a block line;
  a piece symmetric inside itself (stamps pairing round one axis) made exact;
- anything 📌 pinned is never moved. Test `node tests/sketchread.js`.

**Next, in order:**
1. Deco by motif: the found list goes to the deco pass, so every copy of a motif gets one design and a mirror pair a
   mirrored one (structdeco / minimal take a "same as" map instead of choosing per spot).
2. Sections from the sketch: a stretch he labels (text "maze", "windows", a section bracket) asks the matching sectiongen
   key at that spot, keeping his drawn parts as fixed pieces (the pieces from built sketches below).
3. Rhythm to the song: an even step read from the sketch snaps to the beat grid once the sketch has a song.
4. Themes: a word he writes ("prison", "ice") picks the theme kit for that stretch.
Each step lands in the shared tools, so the next sketch is cleaner without its own script.

## Pieces from built sketches

- **Prison theme kit** `tools/prisonkit.js` (GDLM 119): `palette`, `stoneDress(objs)` (blocks -> concrete with a soft 3D side,
  lit top, cracks), `prisonWall(x0, x1, top)` (brick wall, pillars, barred windows, caged lamps), `liveFence(x, y, g)` (a hazard
  drawn as iron bars with live red tips, hidden spike hitbox), `hatch(x, yTop)` (a cell hatch flush with a floor), `inmate`,
  `guardFig`. A sketch with a prison theme dresses with these. Open: a `theme: "prison"` hook in lib/sketchfit.js.
- **Up / stay / down shelf maze** (tools/prisonlab.js `maze()`, not a sectiongen key yet): shelves in lanes 4 rows apart, a
  gap of 3, a yellow orb 45 / 75 units past each edge: no press = drop a lane, jump = same lane, jump + orb = up a lane.
  Measured: 3 rows apart the stay jump hits the shelf above. Open: lift into sectiongen as `GEN.shelfmaze`.
- **Random rooms by 1912 per section** (doors that slide open, clouds that open on touch, the maze): each room in its own
  group, a fixed copy (`--fixed a,b,c,d`) keeps one room per section for the viewer (it runs every room's triggers).

- **From prison v4 (tools/prisonv4.js, 2026-12-14)**, all reusable:
  - `lib/sketchink.js` `frame(o)` / `shapes(sk, F)` (his freehand boxes, red marks and dashed trail in GD units) / `columns(boxes, reds)`
    (boxes stacked in columns with the red door gaps between them) / `pathY(trail, x)`; `read()` marks every door in a column:
    `it.door = "open"` where his trail runs through, `"locked"` elsewhere (with `doorCol`, `doorIdx`). lib/sketch.js slides only
    open doors; a random maze opens its own. Test `node tests/sketchink.js` ("columns ok").
  - **Door-column maze, random per attempt**: one door per column picked by a 1912 roll at the run's start, his drawn path as
    variant 0, each variant a room group; the UFO flown through by a beam search (prisonv4 `flyPlan`); the fixed copy
    (`--fixed N`) keeps one room for the viewer. Checks: each path clears with its own presses, every other path's presses die.
  - **Blue-orb corridor** (cell -> flip to the roof -> back): jump + orb tap pairs planned by a sim sweep, window middles.
  - prisonkit v4 pieces: `T` (trigger helpers), `barsRow` (3D bars + live wire over a hidden spike row), `cellRoom` (a cell's
    inside behind bars; `v` 0-5 = each cell different: tint, item, layout, light), `doorSlab` (a 3D sliding door), `pipes`, `camera`, `prisonerFig` + `poseMoves` (the guide shown as a
    real cube / UFO / ship, upside down with gravity), `faceDetail(objs)` (big concrete masses: panel seams, inset barred
    windows with a lit sill, bolts).
  - Rule learnt: background pieces never use the play blocks' colours (stone pillars behind the maze read as walls).
- **From prison v4 round 7 (2026-12-15)**: kit `prisonerFig` up / down copies + `flipMoves` (a figure that turns upside down with
  the gravity of the route it rides); kit `T.scale` + `pivot` (doors that squeeze to a slit about a hinge instead of fading);
  kit `scratch` / `scratchSize` (a hand-scratched stroke font from thin bars, sized before placing so words never cross a
  block); kit `speech` / `speechShow` (speech bubbles riding with a speaker, easing in and out); a portal mouth sealed by block
  walls (never a stack of portals: the band follows whichever is hit); tools/bgart.js scenes behind a held camera (`mods: false`).
- **From prison v4 round 8 (2026-12-15)**: `tools/glyphs.js` -- themed lettering from GD shapes (4 x 6 stroke font, styles clean /
  stencil / block / thin, `THEMES` per theme for signs and speech, same in GD and the viewer); kit `speech` uses it, so every
  bubble a sketch level gets reads clean. 🧩 candidate: any text a sketch has -> glyphs in the sketch's theme.
- **From prison v4 round 6 (2026-12-15, his notes: "we should die if we fly anything other path than his", "i dont want anything
  dissapearing or appearing")**:
  - Gate doors from drawn gates (tools/prisonv4.js `SH.doors`, `doorsOf`, `SH.laneDoors`): the spans of each cut not covered by
    a drawn gate (to floor, to roof, between gates, cut at rock) become live doors; a route's doors = the ones its planned flight
    goes through in a world with every door open; every other door is shut. Use it for any drawn "gate line" in flying parts.
  - `follow(..., {rise: {x, y, secs}})`: a chaser that starts exactly at a spot (a sleeper, a doorway) and eases onto the route;
    with `wake(x, g)` (no fade any more: the lying figure is switched off as his chaser is switched on, same x) nothing ever
    vanishes or pops in.
  - Sleepers in open air on 2-block ledges by rule: air cells 5+ blocks from every way's line (point-to-segment, not vertices),
    3+ from rock, 14 blocks apart.
  - `prisonWall` bricks: big bricks, per-brick hash shades on see-through channels (shadeDk / shadeLt follow any section's
    brick colour), missing bricks, cracks. The roommate trail: a 2065 emitter in the figure's group (skitrail `settings`, pos 1).
- **From prison v4 round 5 (2026-12-15, his ship re-sketch: islands, red gates, blue circles = "sleeping guards that join the
  gang and i need to avoid")**:
  - `lib/sketchink.js` `clipX(pts, x0, x1)` (a stroke cut to an x range, ends interpolated: splice a re-sketch into an older
    sketch), `trimGates(gates, blockers, need)` (pull each drawn gate's ends back until each end has `need` units of room to the
    nearest wall / saw / guard / other gate: his gaps become flyable ways, never sealed), `ways(reg, from, to, {cuts, k, apart,
    block})` (up to k air routes, each one forced into another gap at every cut: the drawn gaps as the random roll's ways).
  - round 11 (prison v4): `shutter(x, y0, y1, g, cg)` (a live roller shutter, every piece unrotated so a scale trigger about its
    top rolls it up / down), `follow(..., {dy})` (a chaser's height offset while it flies: a spread pack, not one dot),
    lib/sketchink.js `gateTunnel({at: [cols]})` (gate columns placed by hand, for a few gates and a section change).
  - `tools/prisonkit.js` `liveGate(pts)` (his red gate stroke as a thick barred live gate: plate, rails, crossbars, live core,
    hidden small saws along it), `sleeper(x, y, g, {nx, ny})` (a guard asleep on any surface, "z Z" over him, a hidden hitbox:
    kills), `wake(x, g)` (at player x: the z's go, a "!" pops, he is swapped on the spot for (round 6, was: fades) a `follow` chaser that
    starts right behind us and falls back off the screen in 1.6 s: he joins the gang, few triggers).
  - Where to put sleepers by rule (tools/prisonv4.js): a blue circle snaps to the nearest wall within 3 blocks (24 off it), one
    in the open gets a 2-block ledge; every UFO door gets one on its sill (the aim keeps a row over him); cube parts get them only
    where every planned way already jumps over that floor with 4+ units to spare (`cubeSleepers`), so the presses stay.
  - `stoneDress` round 5: panels 1x1 / 2x1 / 1x2 / 2x2 by a hash, three concrete shades, zigzag cracks on ~1 in 6, a dark outline
    round each mass (his "more variety, cracks, different sizes, more outlines").
- **From prison v4 round 4 (2026-12-15, his notes: chasers that follow our path, gates that look different, props, the ending)**,
  all in `tools/prisonkit.js`:
  - `follow(GG, D, t0, t1, o)`: any figure chases on OUR route a gap D(t) s behind (number or function; knots make guards close
    in slowly then fall back). The route per part comes from `o.segs` ([{a, b, path, wrap}]): in a random part each roll's own
    path wrapped in its roll group, so the chaser takes the way the player took. Modes switch, cubes spin, ships tilt with the
    route; `o.y` / `o.x` give an own line (the roommate's run in his cell), `o.fade` fades it in at a doorway. Off the screen
    when D > ~0.94 s at zoom 0.7, so a chaser "comes in" by D going down, never by popping in.
  - `gateSlab(x, y0, y1, g, {style: cell | blast | vault, digit})` (one door look per part; a code vault door shows its digit
    big), `codeSign`, `controlRoom`, `panCam`, `window`, `switchBox`, `smoke`, `graffiti`, `beacon` + `flash` (sirens), `car`
    (police or not, wheels in their own groups to spin), `sectionColours` (the deco palette per part, faded), `liveFaces` (killing
    flying walls: a hidden small saw + red strip on every wall face next to air).
  - prisonv4 `pathProps(path, solids, ...)`: a wall prop every ~260 units of the route where no solid is within 1 block, cycling
    window / switch / panning camera / graffiti word / smoke vent / tally; `skip` ranges keep them off set pieces. `massFill()`:
    concrete in every non-air pocket of a flying region (no thin walls with empty brick round them: his "holes").
  - The ending pattern (`endScene`): the structure never ends in view: the building's front with a door, the street floor and a
    skyline run far past the end; at the end the player is hidden, a static camera holds the view, the getaway drives off, the
    chasers burst out and police come in; 3600 ends the level.
- **From prison v4 round 3 (2026-12-14)**: code gates (`tools/prisonv4.js` codeSolids / codeLook / planCode): a gate = a wall
  column with a low and an upper door, each a hidden hitbox group + a doorSlab with its digit; a 1912 per gate picks the open one;
  the open door's slide + hitbox toggle sit in a choice group the roll toggles on, so the same machinery gives the fixed copy (his
  choice toggled on) and the random one. The rule that makes the presses shareable: every way through a gate ends grounded on the
  same floor (same state at the next gate), so a plan per gate and door composes into all 2^n codes. A HUD that rides with the
  player: lockX on its group, alpha in, move to follow a drop.
- **From prison v4 round 2 (2026-12-14)**:
  - **The board's y points UP** (the page draws `sy = H/2 - (y - cy) * scale`). `lib/sketchink.js` `frame()` reads y-up since
    then (`{down: true}` = the old mirrored read); v4's first round was built upside down because of it.
  - `lib/sketchink.js` `regions(lines, seeds, o)`: freehand wall strokes -> a cell grid (stroke ends bridged within `o.bridge`),
    air flood-filled from the seeds, `o.thick` rings of solid, `runs(c)` = the open runs of a column (the lanes);
    `airPath(reg, from, to, o)`: the path through the air keeping off the walls (clearance cost, `o.block` cells avoided);
    `trailPath(reg, trail, o)`: his dashed trail made flyable (points in free air joined by airPath). Test "regions ok".
  - **Lanes behind a random gate**: the open runs at a red gate column are lanes; a 1912 roll opens one (hidden blocks in the
    others, 3D door slabs slide up on the open one); each lane's own flight planned by the beam search.
  - prisonkit: `shopSaw(x, y, r, g)` (a drawn saw with hidden hitbox), `sawRail(pts)` + `railRide(g, pts, at, x0, x1)` (his red
    line with circles on it = saws riding a rail back and forth), `chase(waves)` (guards in waves that drop in, run behind the
    player on the ground, hop bars, stop with a STOP! sign; start close behind so they are SEEN: the first try started them
    260 units back and they never showed on screen), `liveWire`.

## Your path is the route; floating play is sealed (his rule, 2026-12-14)

Evgeni: "When i mark a path in a sketch, i prefer that the same exact path is taken into account as the route with the solver
helping maybe finding secret ways and stuff, but softly" and "it should be completely blocked by spikes from top and bottom ( if
i fall up or down i die ) cant use the ground or floor ... we can even make it hidden." Both are in lib/sketchfit.js `fit()`:
- **Path = route.** When the sketch has a drawn path (〰 pen or a dashed trail), `pathLine(sk)` turns it into y(x) and the
  timing search pays for every block the run strays from it (`opts.pathY`, weight `pathW` 4), so presses follow his line. Strict
  mode (default with a path; `strict: false` = the old fitter): the fitter never takes out or moves his own pieces (no orb pulls,
  no hazard removed). If his path runs into one of his pieces it stops there and says so ("your drawing stays as it is"). Only
  a portal is still pulled onto his route.
- **Sealed play.** `sealPlay(sk, changes)`: when the play is on floating structures (2+ own platforms, 4+ island blocks, no
  plain ground pen), a row of kill spikes lies on GD's ground under them and a row hangs over them (2 rows over the highest
  structure / path), from the first island to the last, gaps left only where his path passes or a column already reaches the
  ground. The spikes are on colour channel 799 at opacity 0 (hidden, hitboxes intact; lib/sketch.js `convert` seal items).
  `seal: false` = off. Prison v190 opening: sealed blocks 18 to 95, still clears with 17 presses.
- Tests: tests/sketchfit.js "path is the route / sealed" block (clears, both rows hidden, a no-press run dies on the floor
  seal, a path into his spikes stops and keeps them, `strict: false` still removes).

## Code and tests

- `lib/sketchread.js` (the design reading above, test `node tests/sketchread.js`), `lib/sketchfit.js` (the layout fitter).
- `tools/sketchboard_page.html` (the page), `tools/sketchboard.js build [--out dir]` (inlines lib/ -> index.html, ~0.55 MB;
  publish with publish_files to `link:sketchboard`, only when the page's code changes; check his sketches' `at` first and hold
  while he is drawing).
- Checked headless (Playwright, a fake `claude.use("db")`) at 1280x800 and 390x780 touch: path, stamps, drawing, text, two-finger
  pinch, reload keeps the sketch, 🧩 clears, no page errors.

## Open

- No song or beat lines on the board yet; no "send to Claude" button (he says the sketch's name in a thread).
- The fitter reads ground / blocks / spike lines and objects; freehand drawing and text stay notes for whoever builds.

### Themes in 🧩 (lib/sketchfit.js THEMES)
A built sketch's look becomes a theme kit that 🧩 applies after the fit, gameplay untouched (same solids and hazards, the same
route clears): picked by `fit(sk, {theme})`, `sk.theme`, or the theme's word in the sketch's name or notes ("prison escape").
`prison` = tools/prisonkit.js `dress()` (palette, concrete blocks, live fences for upright spikes, the brick wall). A new theme =
one kit with `dress(level)` + a THEMES line. Test `node tests/sketchtheme.js`.

### Next: complete the scene, not only tidy it (his rule, 2026-12-14)
"the point is not just slop placement to match exact, but to complete the whole scene coherently if needed. considering the
paths, difficulty ect. not sloping, keeping symmetry and thematic stuff". 🧩 fills what he left undrawn: structure round the
path at the tier's difficulty, in the sketch's own repeats / mirrors and theme.

### Hand-off, 2026-12-15 (the first sketch board thread closes)
Done in that thread: the board (PR 715), shared lessons (720), the design read (721), the prison theme (725), the freehand pen
(728/729), flown trails + portal pull (734), the board update bug (732), path = route + sealed floating play (745). Board page
`link:sketchboard`, last republished 2026-12-14 23:27 UTC. Still open, in this order:
1. Complete the undrawn scene (the section above).
2. Wire the prison kit pieces into 🧩 (lists "From prison v4 round 3 .. 6" above): red gate columns with numbers -> code gates;
   gate columns -> doors, only the way's doors open; blue circles -> sleepers (sleeper + wake, follow rise); sectionColours per
   sketch section, pathProps, endScene on every fitted level.
3. His "cirlce movement" sketch (db `sketches`, id smxnpw4u76iq) not read yet.
4. The path-as-route + seal rules are untested on his RGB dream sketch (rgbdream_v28, only in the db).
Before any board republish: his sketches' `at` must be over ~10 min old.

## Reading the freehand pen (lib/sketchink.js, 2026-12-14)

Evgeni draws with the note pen only: white boxes and lines, red lines, dashed coloured trails. Before anything else,
`fit()` reads such a sketch (one with no play pens or presses) as he means it:
- white / grey loops = blocks (a box), open white strokes = platform lines; red strokes = hazards;
- 3+ short strokes of one other colour in a chain = a dashed trail = the path (the 〰 pen);
- scale: a drawn box = one block high (median small-box height); the trail's start moves to x 90, off GD's ground;
- the way in: a 45-degree ramp from GD's ground up to the floor under the trail's start (everything moved right for it);
- a trail that climbs / drops 2+ blocks with no floor of its own under most of it (and no orb / pad on it) is flown:
  in his own ship / UFO / wave portal's mode when he drew one at its start, else a UFO stretch (portal at its start,
  back to cube at its end unless he drew a portal there); `followFly` flies it in the real physics along his line
  (UFO: a tap when it sinks under the line; ship / wave: held under it, let go over it; a few styles tried, the one that
  gets furthest kept) and the taps become marks the timing rounds polish;
- a red upright line the trail runs through = a cell door that slides up 8 blocks ahead of the player (lib/sketch.js
  convert: group 950+, a 901 move); red lines the trail passes by stay hazards.
- a box drawn a little tilted is one flat box (2026-12-21, RGB dream v50): readLayout gives each column of one drawn shape the
  shape's median middle and height when the column middles spread under half a block; a drawn staircase (bigger steps) stays
  per column (a tilted box read column by column had split into two rows touching at a corner).
Also: a ground line drawn at 45 degrees or less is a slope now, steeper a wall (sketchfit tidy `gentle`).
Round 2 (2026-12-14 night, his "complete the whole scene coherently ... considering the paths, difficulty"):
- room to play: he draws corridors tighter than a player fits; along each trail the gap between the strokes under and
  over it is measured, and the whole sketch scaled so 80% of it has 2 blocks (3 where red lines it), at most 3x
  ("your corridors scaled up ...");
- roofs: an open white line the trail runs under (within 3 blocks) hangs its blocks ABOVE the line (lib/sketch.js
  platform `roof: true`), so the drawn gap stays the gap;
- the ramp ends on 5 flat blocks (a 45-degree top launches the cube 7.4 vy into whatever is over it);
- an orb his trail runs through (within a block) is a press there, and the climb it makes is not read as a jump
  (sketchfit pathPresses): the blue-orb corridor flips to the roof over the floor spikes as drawn;
- a flown stretch with 3+ structures is closed by a floor and a roof (ink "seal") round them, so his doors are the
  only way through (no flying over the maze);
- followFly replays the route the timing found up to the trail from the FARTHEST run's own events (timing `far.ev`;
  numbers = taps as G.run reads them), taps at least 18 ticks apart (no spam);
- a drawn portal the CLEARING route goes past is moved onto it too (pullPortal), not only when the route dies.
Test `node tests/sketchink.js` (his prison opening, tests/fixtures/sketch_ink_prison_open.json: clears with no drawn
hazard taken out, the UFO flies his whole trail through the doors, reaches his ship portal). Open: the rest of his sketch
(ship corridor, the fall, the 4 code gates); filling what he left undrawn round the path (deco + structure in his theme);
the y frame: lib/sketch.js is y UP (the board draws `H/2 - (y - cy)*scale`), tools/prisonv4.js reads y down.

## A whole level drawn 1:1 (Evgeni 2026-12-14, the RGB dream sketch)

His words: "i sketchet the whole RGB layout. with the path. to keep the slop minimal, i used no saws. all are floating
structures, 1 block gaps. only spikes". Drawn on the board at 1:1 (board x = GD units, y up), white boxes, V / Λ spikes,
one cyan path, stamps for portals / orbs / gravity. Read and fitted by shared pieces, not by the RGB dream's own code:

- `lib/sketchink.js` `readLayout(sketch, {white, close, bridge})`: his WHITE strokes only (every channel >= 235). A stroke
  whose extreme point is mid-stroke and far from its ends' mean is a spike (V = down, Λ = up), spread over round(w/40)
  columns and set on the nearest box edge; a small loop round an orb stamp is the orb's ring (skipped); everything else is
  rasterised (5 units, dots of 8), stroke ends bridged to the nearest end within 45 (his boxes are not always closed), the
  outside flooded, and each closed shape cut into 30-unit columns (rows from the shape's centre, so a box drawn 2.6 rows
  tall is 2 or 3 rows by where it sits). Lines that close nothing are reported ("open line at x ..."). ~0.1 s for 727 blocks.
- `lib/pathroute.js` `follow(GD, world, path)`: a beam over hold / let go per 60 fps frame that stays alive and closest to his
  drawn path (any mode: cube, ball, spider, gravity, orbs); `lineOf(path)` reads his back-and-forth strokes as y(x).
- `tools/sketchlevel.js build(sketch)`: lift to 2 rows clear of GD's ground, a hidden spike pit over GD's ground (a missed
  jump dies instead of running on the hidden ground), the spawn group (kA36 + 3802) on his first box, a 12-block runway
  after his last box. Where no input gets on, the box (or orb) near it is moved a row / a block at a time, the smallest move
  that lets the run go furthest kept and reported: his heights are a sketch (an orb drawn where the jump should go, a box a
  row higher than a jump reaches). His RGB sketch: 5 such moves, 90 presses, ~4 min.
- `tools/sketchlayout.js <sketch.json> --out sheet.png`: the reading drawn over his ink in strips (blocks white, spikes red,
  path cyan), to check by eye.
- `o.thin` (his v29 note "i asked only 1 gap blocks structures"): a box read 2+ rows thick becomes ONE row over its width,
  the row on his path's side (path under the box = its lowest row, else its top row); spikes on it re-set. 9 boxes in the
  RGB sketch.
- `o.seal` (his v29 note "completely blocked by spikes from top and bottom ... cant use the ground or floor ... we can even
  make it hidden"): hidden spikes (group 61, alpha 0) under and over the play in every column, from an envelope of his boxes
  + HIS PATH (+-4 columns, 2 rows clear), cut to the mode's band, filled as stepped walls (single rows let the ball slip
  under a raised row). The route is then found again INSIDE the seals; where it can't get on, the box / orb moves above
  are tried first, else the seal opens a row there. It replaces the pit. RGB sketch: 1671 seals, no band-edge rides left.
- `o.prune` (v30 note "some are redundant"): structures the final sealed route never touches are taken out (all kept if it
  then fails). Spikes drawn one block apart are packed side by side (lib/sketchink.js).
- His path is THE route: `follow` stays closest to it; a box moves only where no input gets past (reported). The solver
  as a soft secret-way finder on top is not built yet.
- Test `node tests/sketchlevel.js`. Used by tools/rgbdream.js v29-v30 (RECURSION.md "v29", "v30").
