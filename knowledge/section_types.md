# Section types: what each layout section is, so a builder can make one at any length

Evgeni, 2026-11-27, on the theme layout board's sections: "theser are decent layouts imo ( dont need save these copy by
copy, but to understand for the future how to make similar according to bears [beats], or invent new ones that are
coherent in general ( shorter, longer, as the game suggest ) today probably we dont have too long corridors due to how to
make the level but such corridors or longer sections of similar type should be able to exist".

So the sections on the board (tools/layoutsections.js, his edits in knowledge/layout_sections.json and
knowledge/layout_sections_added.json) are **examples of types**, not pieces to paste. This page writes down what makes each
type, so a builder can make a new one of any length, synced to the song, and so a new type can be added the same way.

## The rules for every type

- **A type is an idea plus a motif.** The idea is what the player does there (climb, weave, flip between floors). The motif
  is the smallest stretch that shows it: one step, one zigzag leg, one pipe. A section is the motif repeated, with
  something changed each time.
- **Length comes from the song.** A section fills its song section (tools/sections.js, tools/songplan.js): 4 to 32 bars.
  One motif takes 1 or 2 beats at the type's speed. A section has 4 to 64 motifs. A long corridor is fine (Evgeni: "such
  corridors or longer sections of similar type should be able to exist"). Today's builder (tools/brickpick.js) joins short
  bricks, so it never makes them. That is a gap in the builder, not a rule.
- **Shorter:** cut at a motif boundary, and keep the entry and the exit. **Longer:** repeat the motif, and change one or
  two of its parameters every repeat (height, gap, spacing, a hazard's place). Change more at phrase starts (every 4 or 8
  bars). Never use the same motif three times in a row. The family rule for that is in tools/repeat.js.
- **Build it in three parts: entry, body, exit.** The entry and exit meet the joins (lib/scenejoin.js: the floor and the
  ceiling slope to the next section's heights). Give the body a peak in its middle: the denser motif, as in the wave's
  quick zigzag (Evgeni: "in the middle some different pattern like more cps").
- **Beats:** a motif starts on a beat, and the denser part sits on the song's loud bars (tools/impacts.js). Put portals,
  including gravity portals, on bar starts (SYNC.md).
- **Hazards say which way is safe.** Spikes and saws close the wrong paths. They never sit on the only path.
- **Where each mode can slide** (Evgeni 2026-11-28: "should somehow differentiate in general places where we can slide and
  where we cant (cube/robot/wave...)"; the rules are lib/physics.js's, the measured ones are in CLAUDE.md Calibration):

  | mode | slides / stands on | dies on | safe-maker |
  |---|---|---|---|
  | cube, robot | the floor side (tops; ceilings upside down), slopes up and down | its 9x9 kill box in a block: a wall, a head hit from below (a graze of the outer box is fine) | H block (1859): head hits bump |
  | ball, spider | both sides (it flips), slopes | the kill box in a block (walls) | H block (1859) for the spider |
  | ship, ufo, swing | floors and ceilings both, ceiling slopes (a ship slides one and is launched off its low end) | head-on into a wall | none needed |
  | wave | only the band's floor and roof; with a D block armed also flat tops and bottoms and glancing slopes | ANY block face it reaches without a D block (2026-11-28 probe logs: centre ~3 from the face), sliding off a D-slid block's END, flying head-on into a slope | **D block (1755)**: faces, ends and slopes slide |

  So: a wave must never touch a block face without a D block (nor slide where a surface ends or turns into a slope). Joins (lib/scenejoin.js) do it by
  themselves: into or out of a wave, every floor top and ceiling bottom from 5 columns before the portal to 4 after
  (into) or from 4 columns before the join to the portal (out of) gets a "D" cell (3 rows tall in the level, invisible,
  drawn faint green on the board). Inside a wave section the plan must not slide off an end: give the surface a seam
  block (the same face goes on) or a D cell. A cube or robot section may ask for a head hit only with an H cell. The D
  and H blocks are UNCHECKED in the game (PHYSICS.md "Gameplay modifiers").
- **Gravity portals** (board pieces G 🟡 upside down and N 🔵 back, ids 11 and 10; Evgeni: "i need also reverse gravity
  portals in the layouts") turn any type upside down for a while. The mirrored motif repeats there, then an N brings
  gravity back. In a corridor, a flip mid-motif reads well. A flip right before a jump does not: no input may be forced
  right after a portal (DIFFICULTY.md "Fairness").
- **A portal sits in the middle of its corridor**, across the band the player flies or runs in, so no path goes around it
  (Evgeni 2026-11-27: "the portal should be not in the middle of the screen but in the middle of the corridors (
  everywhere )"). The solver's route must pass through every portal (tools/layoutcheck.js shows it).
- **Play over the whole height** (Evgeni 2026-11-27: "can we try 100% spread or close in all generations if possible. should
  be doable hitting the ground here and there"; "play over the whole screen is usually rewarded"; only the entrance may stay
  low). Every section touches the ground and the top at some point: a flying corridor tours from the ground to the band's
  roof (tools/sectiongen.js `tour`), cube types climb or flip to the top (opencube platform climbs, staircase flip onto a
  hanging staircase), ball / spider surfaces sit on the ground and under the bar now and then, orb landings go at any
  height. No full-length spike floor or roof: leave stretches to land or slide on ("removing the full ground spikes to allow
  it when needed. landing/sliding on either ground or roof as additional gameplay"), and a blocker line never runs where the
  play goes up there. Measured by tools/layoutcheck.js `spread.used` = rows the player visits / rows a player can be in
  (not solid or hazard all across, inside the mode's band unless the map has band movers); target near 1.
- **Taller than the band: hidden band movers** (`bandMovers`: a ship H / ufo U / wave A portal at the corridor's middle each
  time it has moved 3 rows from the band's centre; swing uses R pairs). Every portal inside a section is softly blocked on
  both sides so it can't be flown round (a spike on the floor and one on the roof in its column when the corridor is 6+
  rows; Evgeni: "if there is no room in the corridor no need to block"). Check: `node tools/layoutcheck.js <keys> --skips`.
- **Ball, ball portals and spider in tall maps climb** (Evgeni 2026-11-28: "make the height of the ball/spider ( or others
  with the same ) to be able and have increased height"; tools/sectiongen.js `climber`). Their band portal (L / P) can
  only centre the band on the player, and the floor / ceiling flips alternate up and down, so the band random-walked and
  used 5-9 of 20 rows. Now the band has a target (drawn like `tour`: from the middle, by chance, not forced); while it is
  off by 2+ rows the flip toward it steps 3-4 rows (to the band's edge if need be) and the flip back 2 (spider 1), and a
  band portal goes in only when it moves the band toward the target. Outside the band the map is solid (a player who
  skipped a band portal rolled the open ground under the raised band: 2 presses for a 17-press plan). Default heights
  unchanged. Measured (`node tools/genheight.js ball my-mwz7nxue my-mwz8kaem --seeds 1,2,3,4,5,6`, 80 cols, 20 rows,
  normal): rows visited ball 6.0 -> 9.8, spider 7.2 -> 9.3, ball portals 6.5 -> 8.5 (13/20 best); 30 rows x 120 cols up to
  21. Plans clear 80/80 (90 cols, 20 / 30 rows, easy / harder, seeds 1-10). Open: the bottom two rows are rarely visited
  (the band starts on the ground and the first target usually lies above).
- **Upside-down stretches get the mirrored obstacles**: if the floor has spike pits, the ceiling the player runs on upside
  down gets pits too (Evgeni on closer cube: "wierd assymery with the spikes on the grown on the bottom but no such on the
  top").

- **Presses first** (Evgeni 2026-11-27: "our generating solves by design and we just patch the timings and search secret
  ways with the solver? ... shape first is not great"): a type plans its clicks (gap by tier and the beat, its window as a
  late / early margin), the sim's arc of each click places the next surface (tools/sectiongen.js `cubeArc`, `ballTravel`,
  tick-stepped like lib/physics.js), and hazards go where a wrong press lands. The type returns `presses` (columns of the
  player's centre); `require("./tools/layoutcheck.js").planCheck(z)` plays exactly those taps, and `node tests/sectiongen.js`
  fails any type whose plan dies. The solver is then only the check for secret ways. Done: open cube, closer cube, staircase, orbs, spider, ball, ball portals,
  fly (holds and releases -> `shipStep` path -> the corridor fitted around it: each column edge's floor between the path's
  margins, slopes of a row a column at most, hazards only where the path clears them by 8; presses are [press, release]
  column pairs, plus the planned `path` for the board; a draw that doesn't fit the grid is drawn again a little flatter;
  the band's floor and roof count as safe surfaces, so the corridor never has to reach past them: 0 in 180 fall back to
  the old shape). **Gentle general flight** (Evgeni 2026-11-27: "the flying corridor is a bit too wavy, flying should have
  some kind of a smaller degree in the general flight"): climbs and dives capped at vy 3.2 (was 4.6), each state played
  forward to the tick it would pass the cap and ended on the last beat before it, and the corridor steps a row every 2
  columns at most (`fitCorridor` option `run`). On 64 draws (60 cols, 10 / 20 rows): mean path angle 19-21 -> 15 degrees,
  steeper than 30 degrees 20-25% -> 0%, clicks the same, height used 90 -> 81% (10 rows), 70 -> 67% (20 rows). Feathering
  at the cap (short opposite states) kept all the height but doubled the clicks: not taken. planCheck maps a plan column to a tick exactly (tick 0 = the first tick at or past
  the section's start): rounding a column to the nearest tick put presses a tick early and the ship drifted 15 units off.
  Wave (wavePlan): legs from the tier and the style (a quick middle, one ground slide, every turn on a beat when there is
  one), the exact 45-degree path, the same fitter (`fitCorridor`, which now follows the path's own centre so the tunnel
  zigzags with the flight). The gravity pair makes two turns itself (the portal stands where the wave touches it at that
  turn). It starts and ends on the ground (a wave sliding off the last floor block into the exit dies), and never rides
  an invisible band edge (that looked like flying straight in the open for 15 columns, and GD 2.2091 may hold no band for
  the wave at all): it turns a row before one. 1 in 240 falls back to the old shape; 75-81% of turns on half beats.
  Flying on the grounds (my-mwz1s7po): tried 2026-11-27 (`groundsPlan`, not registered): the side switches planned, the
  climbs and drops force the roof / floor side, spikes on the side not ridden. It clears at 56-80 x 10, but with a beat
  4 of 6: after riding a sloped roof the real ship stays pinned up there ~50 ticks past the release, which the page-side
  `shipStep` doesn't copy, so later spikes it thinks are clear are hit. Needs the ship's slope contact from
  lib/physics.js in the stepper; until then the shape-first version is in use.
  Flappy (ufo, up to the band's 10 rows): taps on the style's rhythm (quicker while climbing to a higher target, skipped
  above it), `ufoStep` as lib/physics.js, poles 1-4 wide whose gaps are fitted around the path over their columns (margin
  8, at least the tier's room); taller maps keep the shape-first version with its U portals. 1.8-2.7 taps a second,
  all taps on half beats with a bpm.
  Closer cube (2026-11-27): a press on the rhythm (or beat), its jump played in the page's own cube run (`cubeTry`:
  floor tops per column, pits, hazard boxes, the 10-unit foot margin), and the hazard under it -- 1-3 spikes or a 2-3
  wide pit -- picked and placed so the press's measured timing window (`cubeWin`, ticks early + late) is near the tier's
  (64 ticks easy -> 24 harder) and about centred. Hanging spikes come down a row between jumps (a block at f+4, the spike
  at f+3): walking passes, a jump there dies, so a stray press or a held button is caught. Taller than 10 rows the
  corridor climbs (a press lands a row up) and comes down (walk-offs), and the gravity pair is a short 12-column one late;
  the flipped span is planned upright and drawn mirrored. Measured: every plan clears (60 x 8 / 14, 90 x 20), every press
  needed, holding the button clears 1 of 8, 1.0-1.4 presses a second, 100% of presses on half beats at 140 / 175 bpm.
  Orbs (my-mwz2haf0, 2026-11-27): it already built each orb on the arc of the last; now it returns those presses (the jump
  off the start, a tap as the cube passes each orb, the jump off each landing's end), the plan flies on from where the
  cube really is (no snap to the orb's centre), and a landing whose side would catch an arc coming in is moved on. With
  beats each orb takes the tick of its arc nearest a beat, a landing's jump-off goes on a beat. Every plan clears, every
  press needed, holding clears none; on half beats 94% at 140 bpm, 63-74% at 120 / 175 (a cube orb jump lasts ~0.43 s,
  two half beats at 140, so an arc can only carry an orb onto some beats).
  A landing reversed on the ceiling is taken only when the jump off its end reaches a flip orb (Evgeni 2026-11-28: "some
  of the orb generations end on the floor death": a ceiling landing near the top bar left an arc too shallow for any orb,
  the plan ended reversed and the cube rode back into the hanging spikes; 6 of 144 plans). 192/192 and 144/144 at 140 bpm
  clear now (30-120 columns, 14-24 rows).
  Spider (my-mwz7nxue, 2026-11-27, rebuilt; the rollers-based one is gone): taps on the rhythm (or beat), each with a
  window of `win` columns (2.4 easy -> 1.0 harder) and its two surfaces built from it: the one left ends where a late tap
  walks the spider off (its box past the last block), the one teleported to starts where an early tap finds nothing above
  and flips into the band's spikes; each surface runs to the next tap, on the other side, 2-4 rows on, now and then on the
  band's floor or roof. Taller than the band: a hidden P on a long surface re-bands. Every plan clears (30-90 cols, 10 to
  30 rows), holding clears none, 67 of 70 presses needed, 1.3-2.1 taps a second, 100% on half beats at 140 / 175 bpm.
  Staircase (2026-11-27): each press a jump onto a step a row up, the step's edge placed where the press's measured window
  is near the tier's (an early press lands short and walks into the step, a late one hits its side), 1-3 chained jumps
  right off each landing, then a landing walked on the rhythm's gap; now and then a spike or a pit on a landing. At the
  top a G drops the cube onto a bar along the top and a staircase hanging from it comes down 4-6 rows (planned upright,
  drawn mirrored), an N at its end drops it to the floor; with no room for that it walks back down. Every plan clears
  (40-120 cols, 9-20 rows), every press needed, holding clears 1 of 8, 100% on half beats at 140 / 175 bpm.
  `cubeTry` now starts a run where the cube last landed: a press while still in the air is a miss, so a window's early
  edge never reaches back past the landing.
  Stair path (my-mwz1637w, 2026-11-27; Evgeni chose "B, but if possible somewhere close to the beats": keep the lattice 3
  apart, plan its presses from it): the lattice is drawn as before, but a column goes 1-2 further on only where the cube
  can't land on it with a press PD after its landing (PD 0.4 columns easy -> 0.2 harder, the window to press in; the air
  time per height change is in the code). `latticePresses` then plans one press per hop with a search over the hops in
  the page's cube run (`cubeTry` with the hop's other blocks and hazards as boxes, mirrored upside down): the presses
  that land the cube on the next way block a little inside its ends, the one nearest the beat first, then the earliest
  landings (a late landing on a 1-wide block leaves the next hop no time), undone when a later hop has none; a gravity
  turn needs no press, a 1-column gap at the same height is walked. A lattice whose presses can't all be planned (1 in
  ~12 at 200 columns) is drawn again (shorter wait, then the next seeds). Every plan clears (30-200 cols, 13-20 rows),
  holding clears none, every press needed, ~1.9 taps a second; the presses sit NEAR the beat, not on it (mean 25-40 ms
  off at 140 / 175 bpm against 43-54 for a random press), since the lattice fixes where a jump can be.
  **GD's jump snap is in the page physics now** (cubeTry with `sn`, the real sim's applySnap): landing on a block a stair
  step from the last one (90 on and 2 up, 120 on and 1 up, 150 on and 1 down, at 1x) moves the cube up to 1 unit so it
  keeps its offset; on a stair path most hops snap, and without it the cube ran 0.3 columns ahead of the press times
  after ~25 hops and a press came before its landing (the plan dies late in long sections). With `sn` a press is a
  time (column = tick * dx / 30, as planCheck plays it), and the jump's own tick moves x only (the page's arc was 2.4
  units too high). The other cube types do not use `sn` yet (their stairs are short; worth doing if long ones die late).
  Not yet: swing (the board thread's tools/swingbuild.js); fly's gravity pair (the planner flies upright only).
- **The wave is wavy** (g215, Evgeni 2026-12-22 on Hellgate 1:34 v25: "too tight, a bit too straight ... too many clicks too little
  holds and releases"): below insane, `waveLeg` draws each leg LONG (most of the band's room, 5-8 columns), MID (3-4.5) or QUICK
  (1.6-2.2, once or twice, never more often than every ~5 columns), no quick middle, a long leg after each gravity portal; the
  walls `WAVY_ROOM` 0.5 row further off on each side (6 rows open at normal; lowest player window 200-290 ms over 8 seeds).
  `wavy: false` = the old even zigzag. **No mini stretch in a short wave** (g220): each size portal needs 0.75 s of flat open
  room, three in a row read as a big empty square (`mini: false` in the brief's `gen`).
- **The planned path, for every presses-first type** (the board's 🎲 draws it with no solve, 2026-11-28): fly, wave
  and flappy return `path` from their planner; the cube, ball and spider types (open / closer cube, staircase, stair
  path, orbs, ball, ball portals, spider) get it from `tracePath` in `make()`: the presses played over the map in the
  page's physics (blocks, G / N, orbs Y / B / E, GD's jump snap, a rising cube landing on a top corner within 10 units),
  [column, bottom row] every 8 ticks. tests/sectiongen.js "path": it reaches the end and is within 0.25 rows of the real
  sim at most (60 columns, 13 and 20 rows).
- **A random entry height** (Evgeni 2026-11-28: "lets make the initial spot in the generation random, so that the
  entrance is not always at the same place. could be at any height (for the non starting cube)"): ctx's `entry(lo, hi)`
  draws the row a section comes in at from its own seeded stream (`o.entry` sets it), and every presses-first type starts
  there with its floor run up from the ground at column 0, so the join before it ramps to it: open / closer cube,
  staircase and stair path (below the first turn, so a climb still comes first), orbs (the start platform), ball, ball
  portals, spider (taller maps any height, in the band the join's portal sets: 3 rows under the entry; short maps 2-3),
  fly and wave (the corridor's floor at column 0, flat for its first column; the planner holds the ship on it, then lets
  it down at the corridor's slope; short maps up to row 4 so the band stays at the ground), flappy (a pillar over the
  first 3 columns, up to row 4). Over 12 seeds a 20-row map comes in at 5-10 heights (tests/sectiongen.js "entry"); every
  plan still clears (30-200 cols). Not moved: the entrance (it starts the level), swing (the board thread's), the
  shape-first fallbacks and flying on the grounds.
  Two joins changed with it: lib/scenejoin.js ends a climb 4 columns before a portal into a flying mode (ship, wave,
  ufo, swing: a cube leaving a 45-degree slope is launched up for ~3 columns and met the portal still rising: a ship
  planned from rest flew 1-3 rows off its plan; into ball / spider / robot / cube it is the plain ramp again, since the
  longer joins moved the theme gallery's layout and it stopped clearing, 2026-11-28), and tools/layoutcheck.js's planCheck now builds the join in front as a level does, the mode portal in its gated
  last column (it stood before the join, so a ball rode a tall ramp and died there). tracePath knows the ball's and the
  spider's band edges (within 0.1 rows of the sim).
- **Open idea: mixing variants inside one type** (Evgeni 2026-11-27, for later: "eventually we might want to make the
  sections of the same kind mixed (for example ball layouts could be mixed in a way). either by generator from the go or
  by some cutting. currently the sections have defined gameplay, which is also nice. if you overmix gameplay, sometimes it
  looks too random."). A soft mix: one section of a type may borrow a variant of the same type for a stretch (e.g. a ball
  section with a portal-ball part), either generated so from the start or cut and joined from two generations, but the
  section's motif stays clear and leads; a mix is the exception, not every section, and never so many changes that it
  reads as random. Not built; when it is, measure it like the rest (the motif share per section, the variety score).
- **From a beat** (Evgeni 2026-11-27: "i want to be able to generate according to a beat as well, so its not just random
  stats, should be applicable in a level ... in the long run much more efficient than solving"): `make(key, {bpm})` or
  `{beats: [seconds | {t, s}]}` (a song section's hits with strength, tools/hits.js / impacts.js). ctx() turns them into
  beat columns (a bpm grid: half beats, a bar's first beat strength 1, beats 0.7, half beats 0.35) and `onBeat(want, min)`
  moves each press the style wants to the nearest beat, a strong one counted up to half a beat nearer. The style's
  density sets how far apart the wants are, so the share of beats taken. Measured at 140 / 175 bpm: open cube, ball, ball
  portals 100% of presses on half beats; fly ~85% of press and release ends (the rest are turns the steepness cap
  forces with no beat near); every plan still clears (tests/sectiongen.js checks both).
- **A song's real hits, not only a bpm** (Evgeni 2026-11-27: "i hope we can now/later generate to clicks or around, not just
  to some bpm. so that the generation process will be able to take into account beats to some extend"): `beats` takes
  the section's real hits as {t, s}; `node tools/sectionbeats.js <song key> --from <s> [--cols N]` (and
  `songBeats(key, from, to)`) reads them from the committed knowledge/song_notes/<key>.json -- every note onset with
  strength >= 0.3, near-twins merged, impacts raised to full strength -- and `node tools/sectiongen.js show <type> --song
  <key> --from <s>` builds from them; the board's 🎲 does the same in the page. onBeat's strength bonus reaches at least 2
  columns (~0.2 s): with notes ~10 a second the nearest weak one used to win, now a strong one up to a column nearer does.
  Measured (60 cols, easy + harder, 3 seeds): Back On Track from 10 s / custom 1086693 from 40 s: open cube, closer cube,
  staircase, ball, ball portals, spider 100% of presses on a note, flappy 74-100%, wave 64-75%, fly 22-61% of hold ends,
  orbs 10-57% (sparse hits leave arcs few to take); every plan clears; the notes taken average strength 0.63-0.77 against
  0.66 for all notes in the stretch.
- **One click style per generation, a small drift inside it** (Evgeni 2026-11-27: "the click pattern/holds/cps differs
  between generations. not consistent across the whole section, some have bit more cps, some have bit less. some hold more
  some hold less"): ctx() gives `style` -- a density (x0.82-1.22) and hold factor (x0.7-1.4) per generation, and
  `pace(c)` / `holdAt(c)` drifting +-6-12% over 25-45 columns. A press planner draws ONE base gap per generation, jitters
  each click +-15% and adds a rest one click in 8; never a fresh pick from the whole range per click (that gave 2x swings
  between quarters of one section). Measured at 120 cols, normal: open cube 0.8-1.6 cps between generations, ball 1.1-2.0,
  quarters within one click of each other. Holds (fly, wave, swing) use holdAt when those types go presses-first.

## The types (the board's examples)

| type | mode | idea | motif | change it by | longer looks like |
|---|---|---|---|---|---|
| entrance | cube | up a ramp onto the level's blocks, then a first spike and a small pit | ramp + flat + one hazard | ramp height (3 rows by default, tools/startramp.js) | not used long: an entry only |
| staircase | cube | climb, then step down | a step up of 1 row, ONE JUMP wide (4 cols at 1x, 5 at 2x) | chains of 1-3 such steps, then a landing two jumps wide (spike or saw a jump in); pits, a step back; never odd widths (Evgeni 2026-11-27: "should be a proper jump otherwise its impossible to adjust or predict") | more steps, more hazards on landings |
| open cube corridor | cube | a floor with pits and nothing overhead; platforms float in the middle | a floor run + a pit (2-3 wide spikes) | pit width, a platform over the pit | the run lengths change, platforms at 2 heights |
| closer cube corridor | cube | the ceiling comes down to 4 rows over the floor and hangs spikes | a floor spike or pit + a hanging spike, out of step | the gap from floor to ceiling, a block pushed down from the ceiling | the ceiling steps up and down by 1 |
| hanging structures | cube | structures hang from the top over a floor with spike pits | one hanging mass + a pit under or between | mass width and depth, its hanging spikes | more masses at different heights, holders from the theme |
| flying corridor | ship | a floor and a ceiling that rise and fall together | a hill: slope up, flat, slope down | hill height 1-4, a saw in the gap | hills of changing height; a long ship stretch is fine |
| wave corridor | wave | a 45-degree zigzag tunnel whose ceiling is its floor lifted (tools/layoutsections.js tunnel) | one leg up + one down | leg length (slow 5-6 blocks, quick 2) | slow legs, then a quick middle, then slow again |
| flappy bird corridors | ufo | pipes from the floor and the ceiling with a 4-row gap at changing heights | one pipe pair | the gap's height, the spacing | the gap height walks up and down |
| ball corridors | ball | floors and ceilings at several heights; the ball flips from one to the next | a floor run then a ceiling run | run length, height step | more levels, a spike under each switch |
| stair path (his) | cube | a lattice of single blocks: many paths in theory, every wrong one blocked by a hazard | a column of blocks 3 apart; each hop up 2 or down 1 | which block of each column stays clear | more columns; the clear route climbs and falls |
| swing (his) | swing | round movement: a big up-and-down corridor whose sides are curves, not slopes or blocks | one wave of the path (3 rows up and down, about 18 columns) | amplitude, period, the gap | waves of changing size. Ship can use it too (Evgeni: "the swing ( and the ship in a way, can do big up and down patterns )"). Since 2026-11-28 (GDLM 78): the tall swell from 24 columns on, starting on the ground, the gap at least 5 rows, both saw chains inside the map, a saw curtain every 8 columns from the 16th and whole swells (it leaves at the height it came in; shorter than 60 columns a lower swell), so it is flown inside, never under or over (the old one was flown along the ground under its lower chain). Later the same day, after Evgeni's play ("the swing is way too hard, too tight, way much higher cps needed"): it stays inside its portal's 10-row band with no R movers, the gap 6-7 rows, swells 34-52 columns long: 1.9-2.6 presses a second, tightest 150-250 ms. Since 2026-12-02 (Evgeni on Clubstep GDWB's swing: "too ugly deco and structurling ... not just saws like this"): the same tube drawn as two block walls that follow it, a 45-degree slope wherever the wall steps a row, the faces lined with spikes, small saws on the slopes and a big saw every 7-11 columns as an accent; the deco pass dresses them as structures (`o.wall: "saws"` = the old chains) |
| dual | the base's (dual) | the dual of one of our types: its piece on the floor half, the same piece upside down on the roof half, the same clicks; some hazards off one side (round 2's own-terrain dual cubes: `base: "cubes"`) | one tap = an obstacle on the floor side, the roof side or both, each side's own kind | which side needs it (`split`), the kind per side (spike, two spikes, pit `pits`, step up / bump / jump down `steps`), the same kind both sides (`same`), the gap to the next tap | more taps, more one-sided ones; later: one path read from both together |

## Orb and pad sets (a mechanic any type can use)

Evgeni, 2026-11-27 (remember it, not built yet: "its a bit harder creating timings with those, but probably not that needed
at the moment"): beside blocks and hazards, a section can be built from orbs (and pads). Sets that work:
- **a set of yellow orbs**: a chain of jumps in the air;
- **a set of blue orbs**: gravity flips back and forth, a zigzag movement;
- **a set of green orbs**: forward movement, but flipping gravity each time;
- **a mix of those**: harder to time.
The click-first generator (tools/clickfirst.js: kinds O / B orbs, pads) is the closest piece; timings come from the sim.

## How to test a section

- **🎲 on the board** (Themes tab, under the sections): pick a type, a length and a difficulty, press 🎲 generate, and a fresh
  section from tools/sectiongen.js shows at once (it runs in the page). Evgeni's comment on it goes to Claude with 📨 as
  "🎲 generated <type> (seed, cols, tier)", so it can be rebuilt exactly (`node tools/sectiongen.js show <type> --seed ..
  --cols .. --tier ..`) and the generator fixed from it.

- Its layout: the board's current scene (Themes tab), with soft markers where each section starts.
- Its play: the gallery build (🔨 on a theme card, then make.js solves it). A type is right when the solver's route clears
  it with player windows and no secret way (tools/score.js gates).
- Round sides without hazards (swing) need a round piece on the board and a GD object for it. Not chosen yet. Never guess
  an id: lib/objects.js, ask him in the editor.

## Sections as templates in a level build

Evgeni, 2026-11-27: "besides the option to use the official structures lego, it will be possible to use one of such
possible sections, as a template ( not copy this exactly ), and create somewhat approriate layout for the specific beat and
difficulty needed". So a builder (tools/planbuild.js, compose) has two sources for a section: the lego (verified official
or own bricks joined on the hits, tools/brickpick.js) or a **section type from this page used as a template**: its idea and
motif, generated fresh at the song section's length, with its presses on that section's beats and its windows / cps at the
level's tier. Never the board's example pasted as drawn, and not the drawing nudged a block or two left or right either (Evgeni,
2026-11-27: "the template is not building one or two blocks right and left, but lets have a more abstrct concept that might
create it in various difficulty and length"): a type is an abstract concept -- its idea, its motif and the parameters it
can change (table above) -- and the generator builds a new layout from that concept at any length and difficulty. The generators (tools/sectiongen.js, the "Generate our own
structures" thread) take `{cols, rows, seed}` today; for this they also need the beats (press times in the section) and a
difficulty target (tier: cps and tightest window), and are checked by tools/layoutcheck.js (solves, windows, tier).

**Which type a build picks is weighted by Evgeni's rating** (2026-11-28: "ill put a scale of how good i think it is. if
something is very low it should be used very rarely"): a 0-10 slider per generator under the catalogue's 🎲 panel (db
`genrating`), copied to knowledge/gen_ratings.json by `tools/genrating.js set`; tools/typebuild.js picks a section's type among
those its mode and song kind allow by (score/10)^2 (unrated = 5; a 10 is 4x an unrated one, a 1 is 1/25), a type not used yet in
the level first. Soft: a low type is rare, never banned. The level's opening cube section stays the entrance unless he rates it 0.

## Open

- **Generators: tools/sectiongen.js** (2026-11-27). One per type, built from the concept, not from the drawing:
  `GEN[key]({cols, rows, seed, tier, bpm | beatCols})` -> `{map, mode}`; `make(key, opts)` adds name and concept.
  `tier` (easy..harder, or 0..1) moves every parameter of the type toward its hard end; `bpm` snaps motif lengths to half
  beats (the press inside a motif is not put on its beat yet). Check: `node tools/sectiongen.js check [key] --cols 30,60,120
  --tiers easy,hard` (layoutcheck.js per map); test `node tests/sectiongen.js`.
  First check (seed 1, 30 / 60 / 120 columns, easy and hard): every type solves at every length except the stair path.
  Its lattice solves on some seeds only (2 of 4), with 8-29 ms windows from the 2-up hop, and its gravity pair dies as
  placed. ~~Rule: no gravity portals in a generated stair path~~ -- a misreading: "never gravity in generating stairpath" was
  a complaint, and "still no reverse portals on generation" confirmed it. **Stair path v3:** the gravity pair is on by
  default. The way hops +1 (never more than three times running: measured, a fourth +1 from a 1-wide block lands past the
  next one), +2 or -1 back, never flat. At the top step the gravity portal stands right after the block at the player's
  height, the next step hangs 5 rows up (the flipped cube meets its underside a block later), it climbs back down on the
  undersides and the normal portal turns it back (forced at the last chance, so it ends on its feet). 1 pair in 40
  columns, 2 in 80 (more on harder: lower turn). 12 of 12 solve (40 / 80 cols, easy / harder) and 12 of 12 (30 / 60,
  normal / hard).
- **Swing:** GD holds a swing in a 10-block band set by its portal (lib/physics.js BAND), so a taller swing means filling
  the band: the corridor's middle swings edge to edge (the band edge is the far wall at a peak), waves 20-34 columns.
  12 of 12 solve. **Taller (default, 20 rows, 40+ columns):** Evgeni: "swing/ship/ufo portals in the middle of the
  gameplay recenter the screen. people put invisible ones to move further in the screens". The corridor rides a slow
  swell over the whole map with the quick waves on top (together under ~0.7 rows a column), and an `R` pair (ship portal +
  swing portal, a quarter column apart; board letter R, tools/designthemes.js sampleOf) re-sets the 10-block band around
  the player each time the swell has moved 3 rows. The pair works under both rules: the old sim rule (a same-mode portal does nothing,
  gdsolver) and today's (lib/physics.js re-centres on a same-mode portal at a new height, PHYSICS.md "same-mode portal",
  so a lone hidden W would do too). The real game decides; "GDLM lab room mover" is queued to test it. 12 of 12 solve (60 / 100 columns). In the
  game UNCHECKED: the ship tick between the two portals. If the lab shows a lone swing portal re-bands, switch R to one W.
- **Portals on joins:** a wave or fly gravity portal goes where one movement of the path ends and the next begins
  (`joinNear`: in a fly, between two sweeps at least 3 columns long when there are some), at the corridor's middle height,
  never mid-leg.
- **Ball v3** (Evgeni: "the height of the gameplay is too similar ... more balanced across the y axis, in both
  directions"; "in the jumping modes, that the average length of movement is below the half of the full length"): moves
  of 2-4 rows (mean ~2.3 in the 8-row band), the height wandering over the band, pieces in the middle and masses only at
  the band edges. Against his drawing: cps 1.09, height changes 1.10, step 0.73, heights 1.13; middle pieces many more
  than his (11x share): open, maybe hold them to the floor or the bar. 12 of 12 solve.
- **Wave v2** (Evgeni: "a bit more veriaty on the screen, again a bit more split. and we can add 1 ground slide"): legs of
  every size (1-5 rows), short flats between some, one ground slide (the floor drops to the ground and the wave slides along
  it 4-7 columns), 13 rows with hidden wave portals (board letter A) moving the 10-block band with the corridor. 12/12 solve.
- **The three newest board sections** (Evgeni: "dont have the last 3 sections in the generator"): **spider corridors**
  (the ball's surfaces in a 9-row band, the next surface right where the last ends: the spider teleports), **ball portals**
  (the ball corridor, ~45% of flips made by a G / N at a surface's end), both via `rollers()` in tools/sectiongen.js, 12/12
  each; **orb gameplay** (cube over a spike floor, orbs in sets of yellow / blue / green / red / black and mixes (red and black a little, 2026-11-28), easy yellow and red only, each
  orb on the cube's own arc computed in the generator with GD's numbers -- the page can't run the sim --, a flip orb only
  where the flipped arc has a next orb, a blue at the end if the gravity is still reversed, the end platform where the
  last arc comes down). 12/12 solve.
- **Round 5 (Evgeni's 🎲 notes):** wave: the hidden band portals are gone ("no need portals inside the wave sections if they
  reach"); fly: valleys go down to the ground now and then, the ship slides along it ("the flying should also be able and hit
  the ground/floor as part of the path"); ball portals: each portal is the way past spikes (the surface runs 3 columns on
  past it with spikes, so not flipping there dies), portal flips ~30%; orb gameplay: a landing platform after every set of
  2-4 orbs where the arc comes down, the cube runs along it and jumps off its end; `make()` returns `zoom: 0.85` for a
  section over 12 rows (the builder zooms the camera out over it). Height spread over the whole band is the aim for every
  type (layoutcheck `spread`, tools/heightspread.js, target >= 0.6).
- **Tier extreme** (Evgeni: "lets increase the cps of harder ... or add 1 more level", "the wave seems a bit too hard for
  harder, too tight"): `extreme` (1.4) goes past harder on pace only (shorter runs, more presses a second); room --
  corridor gaps -- stops at harder's (`room()` in ctx). The wave's gap is now 6 rows (easy) to 5 (harder and extreme); it was 5 to 3 (Evgeni: "still too tight gaps, need bigger gaps, even for harder").
  The tier moves the layout (narrower gaps, shorter runs) but the difficulty model still rates most hard ones Easy. So
  the knob needs a stronger hard end per type, measured against layoutcheck's label.
- **Measured against his drawings** (Evgeni 2026-11-27: "the generator is bad, i compare the cps, the variaty, height
  changes, blocks in the middle. unparable. per section we will need to understand how to build a specific generator for
  that task"): `node tools/sectionstats.js <key> --gen N` scores his drawing and N generated ones on those axes (cps; height
  changes a second, step size, distinct heights; spread of press gaps and rests, distinct piece shapes; share and count of
  pieces floating in the middle) and prints generated / his per axis. Each type gets its own generator, tuned until the
  ratios sit near 1. **Ball, v2:** surfaces on alternate sides (floor and ceiling masses, and pieces floating in the
  middle), each one starting where a late flip on the one before lands (the ball's travel time across the height step),
  short / medium / long surfaces, spikes along the ground and under the ball band's ceiling (row 7: the band holds the
  ball, so an early flip must die there). Against his drawing (8 seeds, 34 columns): cps 1.03, height changes 1.00, step
  0.92, heights 0.91, press-gap spread 0.59, rest spread 0.64, shapes 0.88, middle pieces 0.63. 16 of 16 solve (34 and 90
  columns, easy and hard). Open: rhythm spread is still lower than his, and the hard end is still rated Easy.
- **Orb and pad sets** (Evgeni 2026-11-27, not needed yet: "set of yellow, set of blue (zigzag movement), set of green
  (forward movement but reverse) and a combination of any of those"; board section my-mwz2haf0 "orb gameplay", letters Y B
  E J K). As drawn the solver skips most orbs, so this type needs its orbs placed by the sim, each one the orb you must
  take: tools/clickfirst.js's build() places orbs that way for the ball, and is the start.
- Lengths measured on rated levels per type: how long one of these runs before the level changes it.

- **No spike walls; spikes stand on something** (Evgeni 2026-11-27, on the 🎲 ball and spider sections: "just blocking like that with a wall of spike is rough, lets place proper hazards, spikes not on the ground is bad"). A route is never closed with a long row of spikes. Use proper hazards instead: spike groups of 1 to 3, saws, or blocks with spikes on them. A spike always stands on the ground or a block, or hangs from a ceiling. It never floats in the air. This holds for the generators and for hand fixes on the board.

**The mode's band (2026-11-27).** A ball, spider or flying portal sets a floor and a ceiling around the portal (lib/physics.js
BAND: ball 240 = 8 rows, spider 270 = 9, ship / ufo / wave / swing 300 = 10). Entered from the ground, nothing above
that line is reachable; the spider's flip lands on the band's roof. Every generator keeps its play inside the band; the
board draws the line on each such section. A swing "taller than the screen" needs GD 2.2's portal free mode (no band),
which the sim does not have yet (PHYSICS.md open).

**Open from the whole-height round (2026-11-27):**
- **Holding is a secret way on flat cube runs** (GDLM 76 v1 judge, "Generate a new 1-minute level" thread): entrance,
  staircase and opencube at normal tier were played as one held press for 6-7 s, since a held cube jumps every flat-run
  hazard in a row. layoutcheck counts the natural plan's taps, so it doesn't see it. Fix in the generators: a hazard right
  after a landing at another height, low ceilings over some runs, gaps the held bounce overshoots; and a hold check.
- **Spider: top and bottom aligned** (Evgeni: "that alignment decides the difficulty in a way as a timing and cps"; "the
  platforms you jump still dont overlap in possible gameplay"): DONE 2026-11-27, each piece starts before the last ends;
  the overlap (3 columns easy, ~1 harder, +-1 now and then) is the teleport window. 11 of 12 solve (easy 80 cols seed 2
  dies on an end spike: open).
- **Stair path**: runs of jumps broken softly by a rest (a 3-wide way block, the next column 5 on): chance 0 / 0 / 0.25 /
  0.6 / 0.85 after 0..4+ hops (Evgeni: "max 3 jumps in a row", "when i say max, i mean distribute so that anything more
  much lower chances ... dont want to set hard limits"). Tall maps turn lower so a flip and back fits. 19 of 20 solve
  (40-90 cols, 13 and 19 rows; 90x19 harder seed 1 fails on a saw). Still open: blockers along the top, play reaching
  rows 0-1 and the very top (spread 46-79%), looser timing (Evgeni: "allowing more timing will need blocks not snapped":
  off-grid x as a per-tile dx, the board would draw it).
- **"Max" means a soft distribution** (Evgeni 2026-11-27): wherever he says "max N" (jumps in a row, orbs in a run), make
  longer runs much less likely, not impossible.
- **Speed (0.5x / 2x / 3x)**: the generators are built for 1x (tools/sectiongen.js COLS_PER_SEC = 311.58 / 30). At
  another speed every size in columns that comes from time (gap lengths, jump spans, flip windows, ball travel, spider
  overlap, beat columns) scales by the speed ratio, and heights don't. GD's 2x is only ~1.25x faster than 1x (lib/physics.js
  SPEEDS: x per tick 0.9 * 5.77 vs 1.1 * 5.87), 3x ~1.5x, 0.5x ~0.81x; jump height stays nearly the same. Not built yet:
  a `speed` option for GEN that scales those columns.
- **Ball, spider and ball portals taller than the band** (2026-11-27, Evgeni: "spider and ball still dont generate more
  than the original height regardless if i am in height x100"): a hidden ball (L) / spider (P) portal on a surface re-bands
  around it, so the band wanders the map; the ground spikes and ceiling bar follow the band. At 80 cols x 20 rows: 10 of 12
  solve, 25-75% of the rows (a random walk: more movers or a drift toward unvisited rows is next).
- **Cube types and wave at 2x rows** (2026-11-27): closecube's corridor steps a row up or down every 8-14 columns,
  wandering the map (80x16: 88-89%, was fixed at 5 rows); opencube climbs up to (rows - 2) / 2 platforms (80x16: 73-87%);
  staircase scales by itself (80x18: 50-82%); wave over 13 rows gets hidden A portals (80x20: 79-92%). All solve.
- **Flappy taller than 10 rows, presses first** (2026-11-28, Evgeni: "try to extend the generators to use full height when
  possible"): the taps' tour now spans the whole map; where the planned path comes within 2 rows of the ufo's 10-row band
  edge a U (ufo portal in a ufo, the band set again) goes on the path itself, so the poles' gap holds it. 24/24 plans clear
  at 14, 20 and 24 rows (40 and 80 cols); the path spans 8-12 rows at 14, up to 17 at 20, up to 21 at 24 (80 cols). The old
  shape-first version is `shape: true`.
- **Out of a flying section into a gated portal** (2026-11-28, lib/scenejoin.js): a section that ends flying in the open
  (no floor or ceiling at its exit, e.g. the tall swing's saw corridor 14 rows up) gets a descent in the join from its exit
  corridor's middle to the mouth, 1.5 columns a row, with a band mover of its mode (R swing, H ship, U ufo, A wave) every 3
  rows. The theme gallery clears again with it (107 presses).
- **Secret ways and skips** (2026-11-28, Evgeni: "be careful for secret ways and skipping the structures (in wave for
  example)"): `node tools/secretways.js` solves each generated section and compares the solver's route with the plan (SKIP:
  over a quarter of its route 3+ rows off the plan, or outside the map). First sweep, 44 sections at 60 cols: one real skip,
  the spider landing on bare ground in the column between two ground spike groups and tapping up from it (5 presses for a
  9-press plan); that column now holds a half-buried saw (ball, ball portals, spider: 0 of 18 flagged after). Fly, wave and
  flappy are often flown with far fewer presses on the same path (LOOSE: the corridor roomier than the plan's rhythm).
  Tightened 2026-11-28: fly and wave gap by tier 6 / 5 / 4 rows (was 6 / 5.5 / 5): the solver now needs 9-12 presses on
  60-col harder fly (was 8) and 8-10 on harder wave (was 6-9); every plan clears (fly 144/144, wave 90/90). What did not
  work: making every fly hold / release a real turn of 1-2 rows (under the gentle-angle cap each state ends at the cap,
  so every seed drew the same zigzag), a 3-row fly gap (still half the plan's presses: a ship hovers through quick taps;
  the plan's taps at harder are feathering, so the clicks a corridor really asks for come from its turns and its gap),
  and a tighter flappy gap (the same solver counts, one plan died). Also: a wave draw whose floor slopes at column 0 is
  drawn again (it died as it came in), a tall fly plan that slides the map's top is drawn again (the roof slopes there
  caught the ship), and the closer cube steps quicker over 12 rows (mean span of the path 3.7 -> 4.3 rows).
- **A minimum length per type** (Evgeni: some need room for real play, robot and orbs).
- Height at 1.5x rows, 60 cols (easy/harder, 2 seeds): wave 93%, fly 76%, ship corridor 80%, staircase 85%, closecube 80%,
  ball 75%, spider 67%, opencube 68%, flappy 60%, orbs 55%. The cube types need their climbs scaled to the taller map.

## Ideas for more sections (not drawn yet)
Evgeni 2026-11-27 ("lets remind ourselves more idea for sections, bit tired designing for now"):
- **ship orb play**: a ship corridor with orbs in it (yellow / blue / green) that are clicked while flying.
- **pads**: some pad addition (yellow / blue pads launching the player between platforms; in cube, ball and ufo).
- **orbs** (built 2026-11-29, `extras: {orbs: 0..1}`, cube types): a yellow orb on a planned jump's arc, its tap carrying the
  run over the next ground jump (which is dropped; the later presses stay). Kept only when needed (its tap left out dies),
  in the open and on the map. Pads (`extras.pads`) the same way: a pad at a jump's take-off.
- **duals**: two players, one button (dual portals; lib/dual.js): mirrored or asymmetric halves.
- **dash orbs** (Evgeni 2026-11-27: "we dont use dashes yet, that also adds a hold to the gameplay other than the flying and
  robot"): dash orb stretches (green / pink dash orbs: hold to dash at the orb's angle, release to stop), a hold in a
  jumping mode. The sim has dash orbs (PHYSICS.md; the props 586 / 588 on them unknown); beware dash-orb skips.
- **wall climbs** (Evgeni 2026-11-27: "going in reverse and forward from walls (climbing a tower for example)"): bouncing
  between two walls up a tower, the gameplay going backwards and forwards (2.2 reverse: the direction / reverse portals).
- **turns of the camera and the play** ("camera movement and movement change (for example 90 degree change of gameplay)"):
  a section that pans or turns the camera, or turns the gameplay 90 degrees (rotated gameplay 2900: lib/physics.js
  `frameWorld`, PHYSICS.md "Rotated gameplay"; the "Beat Dash with rotated gameplay" thread built a first one).
- **Duals from one click pattern** (Evgeni 2026-11-27): generate two sections, top and bottom, from the same clicks, in any
  modes; then make it a real asymmetric dual by removing some hazards on one side, so the path is forced by both
  gameplays together. lib/dual.js simulates duals (lab GDLM 63).
  **First one built 2026-11-28: `GEN.dual` (dual cubes)**, presses first: a dual portal X at the way in (player 2 spawns on
  the roof of the 10-row dual band and falls up to it in ~4.5 columns, so the first tap comes after column 8), a solo portal
  Z at the way out (the floor player touches it and goes on). One cube plan in the page's physics fits both players (their
  arcs mirror about the band's middle), and each tap's obstacle is drawn on the floor (^ row 1, a spike pit in row 0), on
  the roof (v row 8, a pit of hanging spikes in row 9) or both. `split` = the share of one-sided taps (default by tier
  0.3 easy .. 0.85 harder), `pits` = how often an obstacle is a pit. make() replays it in lib/physics.js (the dual is
  real there: the roof player dies on its own spikes), forces every tap and blocks the held button as for the cube types.
  The solver's first hunt (2026-11-28) found a secret way on a harder piece: one press at column 8 held to column 29 rode
  four taps' obstacles, its landings out of phase with the plan's (the cube types hold only from the start or a tap). So
  `dualUnhold` holds from every half column and blocks any hold that passes 3+ taps: a spike where it comes down while
  the plan is in the air (floor or roof), or a low block over one walker where the plan walks. 6 of 6 test pieces then
  have no such hold; a piece's make takes ~25-40 s for it (was ~2 s). A solve of a dual piece takes 2-10 min (two players
  double the solver's states). Open: the low blocks read as floating junk; a rhythm that is not the held cadence by
  construction would need fewer of them. Solver on 3 pieces after it: normal and easy at the plan's own press count, harder
  4 for 5 (a held landing jump over two pits right after each other: a 2-tap hold, below the 3-tap line). The same out-of-phase hold may exist in the single cube types (not swept yet).
  **Round 2, 2026-11-28** (Evgeni on the catalogue: "too dim, no height changes on sides. just jumps. no different
  obsicles. making their path together might be a harder task (we should aim there). but making them for now more
  distant. giving room for some variad but inconnected"): each side is now its own cube section planned in its own frame
  (the roof side mirrored, its terrain hanging from the band's top) -- its own steps up, bumps, drops on the walk, jumps
  down over a spike, spikes, double spikes, spike pits -- and the same taps play both. Per tap one side needs it (or
  both); a side that doesn't may drop a row. The two terrains never take more than 5 of the 10 rows together (5+ open
  rows: a jump never reaches the other side's hazards). The card draws the roof player's own path (`path2`). Found on
  the way: the planner's spike boxes carried `r: <row>`, which cubeTry reads as a saw's radius, so the page physics
  never saw those spikes (only the real-sim replay did); dual now uses `row`. The entrance type (line ~169) has the same
  slip. Aim later: one shared path both players read together (harder).
  **Round 3, 2026-11-28: the dual of ANY section type** (Evgeni: "the whole point of duals is to reuse the other sections
  (until we start mixing), dual cubes sounds like not it"). `GEN.dual` now takes one of our types (`base`, else drawn
  from DUAL_BASES: entrance, opencube, staircase, ship (fly; the bar corridor my-mwz1s7po needs ~7 rows), wave, flappy; picked in the catalogue's 🎲 generator as "dual of"), generates it at half the dual band's
  height with its own planned presses, and puts the same piece upside down in the other half (letters turned: ^ v, / 7,
  \ r, G N). The way in is a short floor-and-roof lane after the dual portal: the floor player sits on the floor, player 2
  (spawned on it, gravity flipped) rises to the roof, so they start as exact mirror images (checked: their heights sum to
  the band every tick). Ship and swing get a divider through the middle (their planners fly up to the piece's top; the
  band goes on above it); the wave gets no lane floor (it dies on a block face). Then `dualThin` takes hazard runs off one
  side, at random, where the plan still clears and every press is still needed: the halves differ and the click is read
  from both. Real physics, 12 pieces (6 types x 2 seeds): all clear, 3-43 s a piece in node; the page's way (real-physics replayer, no layoutcheck), 54 pieces (6 types x 30 / 60 / 100 columns x 3 seeds): 53 clear, each its own type, 0.1-1.8 s a piece. Not yet: ball and spider (they flip
  between the band's floor and roof, so in a dual the two players swap halves; the piece must be the whole band), pads / room movers (letters that don't turn yet), and mixing (a different type per side, same clicks).
  The own-terrain dual cubes of round 2 stay as `base: "cubes"`, demoted.
  **Dual styles (Evgeni, 2026-11-28, his ladder "for starters", easiest first; `dualStyle` in make(), the catalogue's
  "style" next to "bottom" / "top")**: 1 same mode, a plain mirror (no thinning); 2 two modes, the same clicks: the roof is
  a piece of `top` (cube / ship / wave / ufo, or `auto`) built AROUND the floor piece's presses (`dualWrap`: a cube's taps
  become holds while it is in the air, scaled until the roof flyer stays in its half; a corridor of blocks around a flyer's
  path, spikes on its walls, spikes under a cube's jumps; whatever its replay dies on comes out; the roof player's mode
  portal C / H / A / U in the way in; cells the floor player's jumps pass through stay open); 3 same mode, holes on one
  side (the old default); 4 two modes + holes (dualThin over both halves as they are); 5 intertwined (`dualSwap`): two
  mirrored pieces with a G / N gravity portal pair between them -- GD flips the other player the opposite way, so the two
  cross and each plays the other's half after it; 6 (two modes intertwined) not yet. Page mode, 96 pieces of styles 2 / 4
  (6 bottoms x 4 tops x 2 seeds): 90 clear; a wave bottom cannot carry a ship / ufo roof (its long holds lift it out of
  its half), so it falls back to the same mode and says so (`dualTopFailed`). Difficulty: a press within 1 s after the
  two players changed places pays DUAL_CROSS_PEN (lib/difficulty.js, a prior; Evgeni: "if paths intertwine in a dual its
  a 'bonus' effect, and an increase in diffiulty").
  **Fixes after his first tries (2026-11-28 evening)**: a top mode picked by hand wins over the style (style 3 had forced
  the same mode: "even if i pick different mode in the duals sometimes its the same"), so the catalogue's style menu is
  only symmetric / holes / intertwined and the top select picks the mode (1 + a top = 2, 3 + a top = 4); intertwined is
  same-mode only and a ship (divider) gets the whole unswapped piece with a note (`dualSwapFailed`); both drawn paths are
  the last two-player replay of the finished piece (layoutcheck / planreplay `path2`), not the planner's lines ("did we
  run any of those in real physics": our sim, yes; GD itself, not yet); a flying piece's input that nothing forces is left
  out when the piece still clears and no gap over 12 columns opens (the page rang it red). Page sweep, 132 pieces (6
  bottoms x same / cube / ship / wave / ufo x styles 1, 3 + style 5, 2 seeds, harder): 132 clear, 8 fall back (wave
  bottom + ship / ufo top). `node tests/sectiongen_page.js` runs every type and these duals as the page does (no
  `process`, no layoutcheck): a node-only line once broke the 🎲 generator ("process is not defined").
  **Height (Evgeni, 2026-11-28: "the height still doesnt change almost at all ... same after 20 columns")**: GD's dual band is
  ~10 rows and mirrored, so each half has ~5 rows and a side's height line moves at most ~3 rows. GEN.dual now makes 6
  candidates and keeps the one whose height line moves most (`dualFlat`: range x 3 - longest flat run / 4; `out.dualRange`,
  `out.dualFlat`). 12 seeds x 60 columns, longest flat stretch before -> after: entrance 27 -> 18, opencube 11.5 -> 7.5,
  staircase 15 -> 8.6, ship 7.1 -> 6.3, wave 5.8 -> 3.8, flappy 10 -> 7.1 columns. Bigger swings need unmirrored sides (mixing).
  Test `node tests/dualgen.js`. Next, one at a time: duals in other modes (ship / wave / ball top and bottom), the two
  sides at different floor heights (the players land at different times: real asymmetry), and modes that differ per side.
  **After his GD run of the lab (2026-11-28 night)**: hold vs tap pairs (ship / wave with cube / ufo) are the hard ones, the
  other asymmetric pairs "are not so bad": `top: "auto"` draws a top of the same kind (hold: ship, wave; tap: cube, ufo) below
  hard, any pair at hard / harder; a hand-picked top is kept. Scored by DIFFICULTY.md's DUAL_HOLDTAP_PEN.

## Never a dying piece, sub-block offsets (2026-11-28)

- `sectiongen.make()` replays every presses-first piece in real physics (node: layoutcheck planCheck inside its joins) and,
  when the plan dies, makes it again from the next seeds (up to 8, `seedUsed`); the replay is the drawn path
  (`pathFrom: "replay"`). Still dying after 8: `planOk: false`, `planDies {col, row, why}`. `verify: false` skips it (the
  browser can't replay and keeps the first piece). Evgeni: "any failing generation of physics is obviously a bug".
- `z.offsets = {"c,r": [dx, dy]}` (units; c, r the section cell from the left and the ground): the cell's objects move by
  that much (make.js extra `dx` / `dy`; designthemes `withOffsets`, used by layoutcheck and typebuild). Blocks stay on the
  grid; spikes, saws, orbs and pads may move to centre a press's window or to sit where a wrong press lands.
- Flying on the grounds (my-mwz1s7po) is presses first: its holds are replayed in lib/physics.js through the bare corridor
  and the spikes go against that real path (the old stepper drifted after sloped floors); the browser keeps the shape-first one.
- **Every cube press needed** (gencheck "lazy" / "unforced", 2026-11-28): in node make() replays the button held all the
  way and each plan minus one tap; where that still clears, a spike goes where that run touches a surface under a planned
  jump, or a low block two rows up where it hops while the plan walks (`r.forced`). A tap nothing can force (it only
  replaces a fall off a ledge's end) leaves the plan (`r.dropped`): that stretch is a fall. Measured: entrance lazy 75% -> 0,
  closecube 88% -> 0, staircase 38% -> 0, opencube unforced 75% -> 0 (8 seeds, 40 cols, normal).
- Tall wave pieces head home when the columns left get short for the rows to come down (4 of 6 tall extreme pieces had no
  plan; now 6 of 6, using rows 0-17 of 26).
- **Ball / spider skips** (Evgeni 2026-11-28, played in GD: "if you can just not click and it passes you to the next
  clicks then thats a skip"): make() also leaves out each flip and each flip + flip back pair and blocks the run that
  still clears (a spike where it touches down, a hanging one under a roof, a saw in the open). Flying modes the same for
  held / no press / each hold. gencheck after (8 seeds, 40 cols, normal): spider and orbs clean, ball unforced 25% (one
  flip at the way out), fly unforced 75% / wave 88% (one input near the exit each), slideable 0.
- **Open, slowly: "where" and "distribution" controls** (Evgeni 2026-11-28: "some kind of positioning, or distribution of
  something ... for the section designer also to control a bit over where things happen, but slowly"). Wanted over time:
  anchors (a jump at column X or beat Y), where the dense / hard part sits in the section, how orbs, portals and hazards
  spread. Hooks today: `entry` (the entry row), `beats` / `bpm` (where presses go), `tier`. Add new ones as plain options of
  `make()` passed through `ctx`, one at a time, each with a gencheck line.
- **No long ship slide** (Evgeni 2026-11-28: "the ship has a lot of places it could slide, as these are slopes, need to
  block full sliding"): for ship pieces make() also plays, from every 6th column, the plan then the button held (or let go)
  to the end, and blocks any such run that gets more than 8 columns on. Measured by `node tools/genslides.js <types>`
  (6 seeds, 40 cols): fly 33 of 60 slides -> 0; flying on the grounds 38 -> 26 (open: it rides its floor and roof by
  design and its slopes leave no cell for a spike; it needs shorter rides by construction). Level side: tools/slides.js.
  **Flying on the grounds, forced by construction** (GDLM 78 v11's first ship, harder, 3-row corridor: held from block 54
  through 7 presses and from 76 through 13; 2026-11-28): (1) every ride reaches its side -- on a flat stretch a ride's
  clock starts only once the ship touches the floor or roof it rides (up to 3 columns' wait), so the side it is not on is
  free for spikes; (2) a column the plan crosses gets its spike where the wrong input lands (climbing: on the floor,
  falling: under the roof), not on a random side; (3) in node the corridor's slopes are 3 rows at most with a flat run
  between (the real ship slides a slope whichever way it is pressed, and a spike never stands on one); (4) unhold's slide
  blocker also takes a floor / hanging spike a row off the plan (not 1.1 rows), kept only if the plan's inputs near it,
  moved ~21 ms either way, still clear. `node tools/genslides.js my-mwz1s7po --tier harder --cols 76 --seeds 4 --solve`:
  long slides 47 -> 26 of 88 starts, longest 33 -> 18 columns, lazy slides on the solver's route 60 -> 43 skipped presses;
  gencheck (8 seeds) harder: lazy 13% -> 0, slideable 25% -> 0, unforced 100% -> 88%; normal: unforced 100% -> 38%.
  Still open: the solver's route for these pieces has ~3x the planned presses (20-24 vs 7-8), so the level's lazy-slide
  count (route presses) runs high even where the plan's slide is only ~1.5 s; and sunk 25% -> 38%.
- **Longer ball / spider flips** (Evgeni 2026-11-28: "not some, like all"): a flip steps 3-6 rows, 4-5 most often
  (`flipStep`, a distribution; the band's edges still clamp). Legs under 3 rows: ball 41% -> 0%, spider 40% -> 12%, ball
  portals 68% -> 14% (6 seeds, 48 cols). gencheck flag `shortflip` (over 30% of a piece's flips under 3 rows).
- Next, one at a time (Evgeni 2026-11-28: "with pads, with orbs, with portals, with dashes ... control how much ... not all
  at once"): `make(key, {extras: {pads, orbs, portals, dashes}})`, each 0..1 (0 = none, 1 = as many as the type can take),
  pads first. **Pads are in** for the cube types (`withPads`: a planned jump made by a yellow pad where the cube takes off,
  kept only when the plan still clears and the pad is needed; amount 1 = up to ~60% of the taps tried; 4 seeds at 1:
  opencube 3, staircase 6, entrance 4, closecube 0 -- its low ceilings take no pad launch). `r.pads` = how many.
- **Robot platforms (my-mwzejbmf) has a generator** (Evgeni 2026-11-27 on the board: "we want some full jumps in some of
  the platforms"): presses first by real replays (node only) -- each take-off near a platform's end with a hold, a FULL one
  (held past the whole boost) 35% easy to 50% harder, else short / middle; the next platform where the replayed arc comes
  down through a row within 4 of the last; spike floor under it. 60 cols: 5-7 jumps, all plans clear. The browser 🎲 has no
  replay, so it gets a plain floor there.
- **Flappy reverse** (Evgeni 2026-11-28: "need revesre in flappy"): `reverse: true` (else 40% of seeds): the piece turned
  upside down under a ceiling row, a 6-column run-in with a gravity portal on the ground; 8 of 8 seeds clear on their own
  seed. gencheck: robot platforms shows `outside` 75% -- its route flies over floating platforms with open sky above by
  design (his drawing), not a skip.

## The page's own pieces never fail either (2026-11-28)

Evgeni on the catalogue's 🎲 stairpath: "some failed generations". The page runs the generators with no replay (no
layoutcheck in the browser), so a piece is only as good as the generator's own stepper. Found and fixed:
- stairpath: with a song's hits, a press was pulled to the very edge of its window (where the page's cube run and the real
  one part): 5 of 72 died. The press now stays a sixth of a column inside: 0 of 216.
- robot platforms had no page version (a plain floor): `robotStep` steps the robot as lib/physics.js does (half a cube
  jump, a 67-tick hover while held, 0.9 gravity); 0 of 24 die in the real sim. A song whose hits leave no room for three
  platforms gets the same piece off the beat.
- swing (1890c): the stepper left the entry pillar half a column early; with a song's hits 1 in 3 died. Fixed: 0.
- **Check:** `node tools/gencheck.js --page [--song <key>] [--hf 1.5]` runs every type as the page does (`verify:false,
  pageSim:true`; `--song` = a song's real hits from a start second per seed). Run it after any generator change.

## Swing up off the ground; "sunk" (2026-11-28)

Evgeni on 1890c: "better, still bit too low on the screen maybe". A taller piece (rows > 12, the page's x1.5) lifts the
band to the middle of its rows, and the first climb goes past the band's middle. Mean height 0.48 -> 0.64 of the rows.
gencheck's new **sunk** flag: the route's mean height in the lowest 35% of the rows.

## Fly: real holds and releases (2026-11-28)

Evgeni: "the flying has no holds or releases properly, the pattern is too straight". Measured on 36 draws: a state lasted
1.6 columns and moved the ship 0.36 rows (3.2 presses a second, a feathered line: the 3.2 climb cap cut each state
short). Now states of 100 / 110 ticks (easy) to 60 / 66 (harder) and a cap of 4.2 to 5.2: peak-to-trough swings 0.51 ->
1.44 rows (median), 1.6 presses a second; slides 1 / 60 (genslides), no deaths. Knobs: `flyCap`, `flyH0`, `flyR0`.

## Staircase: spikes before a step (2026-11-28)

Evgeni: "it is common to put 0,1,2 spikes just before the staircase jump. it sometimes even helps as it makes the gameplay
more clear". An up-jump takes 0, 1 or 2 spikes on its floor right before the step (drawn 0.5 / 0.4 / 0.1 easy to 0.35 / 0.4
/ 0.25 harder, a count that doesn't fit the arc falls back to fewer); measured on 60 draws' steps: 0 / 1 / 2 = 32 / 32 / 36%
(the landings' own spike pairs count too). gencheck staircase: clean (node and page).

## A spike on the lip: no free cliff jumps (2026-11-28)

Evgeni on the orb generator: "we should make the jumps off the plantform to be more determined with a spike. those free jumps
off the cliff are too hard to predit, and a spike on that cliff will force us to a bit more specific path. happens in
robot/cube sometimes". The take-off platform runs a column or two past the jump and that last column carries a spike (85%,
kept only where the planned arc clears it by 4 units, and the plan still clears): orbs (start platform and each landing,
hanging spikes on ceiling landings), robot platforms, open cube. **Check:** gencheck `cliff` = a planned grounded jump with
the support gone within 2 columns and no hazard on the platform's last 3 columns or the 2 past it (platforms of 1-2 columns
count as set already). After, 8 seeds: orbs 13%, open cube 63% (where the next platform starts right after), robot 100%
(platforms a column apart leave no room: open), stairpath's entry jump flagged (open).

## Flappy: no skipped tap, in the page too (2026-11-28)

Evgeni: "in some places where i am on the ground, i dont need to jump. need to apply those (if i dont click im getting to the
next point test - making it a 'skip to intended')". The page has no replay, so flappy forces its own taps with its stepper
(`ufoRun`: blocks landed on from above, hit from the side = death, spikes by GD's box): each tap left out, and if the ufo
still lives a column past the next tap, a floor spike where it sits, else a one-column pole pair fitted to the plan and
widened away from the skip; kept when the plan still clears and the skip dies. Measured in page mode (16 pieces, real
physics): taps that can be left out mid-piece 62 of 141 -> 13 of 128 (the last tap at the exit stays open, as elsewhere).
The reversed flappy's run-in is 11 columns (was 6): the flipped ufo reached the ceiling 3.5 columns late, mid-fall.
**Check:** gencheck `unforced` (= the skip test, every type), `--page` for what the page makes.

## Held rides and spike tips (2026-11-28, from the duals and decogeom threads)

- gencheck **heldride** (cube taps): a hold begun at any column rides 3+ planned taps. 4 seeds: staircase and stairpath
  100%, orbs 75%, open cube 50%. Not always wrong: a staircase that jumps right off each landing IS the held rhythm (and
  holding into orbs presses them in GD 2.2). Shown, not fixed: Evgeni's call whether a held rhythm counts as a skip.
- **No spike tip into a block** (tools/decogeom.js INTO / WEDGED came from the layouts): make() turns a floor spike under a
  platform, a hanging spike over a floor and a spike in a 1-cell slot into block, and drops a spike tip to tip with a
  hanging one; replayed in node, kept only if the plan still clears. gencheck **into** flags any left: 0 in every type
  (it was ball 50%, spider 75%, ball portals 75%, grounds and robot).

## Swing on a taller piece: one entry height (2026-11-28)

Evgeni on 1890c: "the swing looks buggt the paths are not close on bigger heights". The lifted band drew its entry height
twice (`entry()` draws a new value each call): the map was sized for one height, the path flown from another, so on taller
pieces the path ran out of the map, off its corridor. Now the same entry is passed in (`e0`), and a lifted band gets a floor
at its foot. **Check:** gencheck **offmap** (the drawn path leaves the map's rows): 38% of page pieces at height x2 before,
0 now.

## A portal never stands in for a click (2026-11-28)

Evgeni on ball portals (8kaem): "we shouldnt replace a click with a portal, it feels like we skip clicks. portals are fine but
instead of clicks". Measured: a portal flip cost 1.5 clicks a piece (4.5 vs the plain ball's 6.0, 36 draws at 50 columns),
because the clicks around it came two flights and two rolls apart. Now the portal is decided a surface ahead, stands where
the click it replaces would have been, both rolls around it are short (1 and 2 columns), its flip is 2 rows, and never two
portal flips run: 5.6 clicks a piece with 1.0 portal. **Check:** gencheck **portalgap** (ball / spider: the clicks around a
portal over 1.8x the piece's usual gap): 50% -> 13% of seeds. tracePath now lands on the ground under the map (row -1).

Then his pick on the decision card (16:09): **"Keep all clicks, portal on top"**. GEN my-mwz8kaem builds the plain ball at
the same seed, length and tier first, then retries the portal piece (14 tries, other seeds, rolls a little shorter each
try) until it has at least the plain ball's clicks; if none does, it ships the plain ball. 6.6 clicks a piece with 1.3
portals vs the plain 6.0 (36 draws). **Check:** gencheck **portalclicks** (a portal piece with fewer clicks than
`plainClicks`): 6% of 16 seeds in node (the verifier dropped a click the portal made unneeded), 0 of 8 on the page.
gencheck's shortflip no longer counts a leg with a portal flip in it.

Still seen by Evgeni on 2026-11-29 ("almost any ball portal generation", harder seed 28622: three clicks and two portal flips in
40 columns): matching the plain ball's click COUNT was not enough. A portal flip still took the time of a click, and the
clicks around it ran up to 2x the plain gap apart (gencheck portalgap 31% of seeds). The rule now: every portal stands
between two clicks that are at most 1.25x the plain twin's median click gap apart (`PORTAL_GAP`, z.plainGap), as well as the
count; 40 tries, then the plain ball. gencheck portalgap now measures against z.plainGap at 1.25x: 31% -> 0, portalclicks
38% -> 0 (16 seeds, normal and harder). The catch: pieces that keep a portal fell to 14/24 at normal and 6/24 at harder,
because a ball flip takes time and a portal flip in the click rhythm nearly always stretches the gap.

**Click into a portal** (his pick on the card, 2026-11-29). The type no longer flips the ball by portal in place of a click.
Instead, a surface ends in a spike, the click lifts the ball, and a gravity portal 1.5-2.5 rows up in its flight turns it
back, so it lands on the same side past a pit. The click is the hop's own press, so the portal adds a move and takes no
click. The arc uses the sim's numbers (ballTravel's steps, a flip halving vy); `rollers(..., { hops })`, drawn as `s.hop`.
gencheck at 24 seeds per tier (easy / normal / harder): no dies, no portalgap, no portalclicks, no pass. Pieces with a
portal: 15/24 at normal and 17/24 at harder (was 14 and 6), with 4.8-5.3 clicks a piece against the plain 4.1-4.5.

## Flappy: fewer clicks (2026-11-28)

Evgeni: "this is way too much cps and clicks for intended path". Measured 2.0 / 2.2 / 2.6 taps a second (easy / normal /
harder, 30 draws at 50 columns). Now: longer gaps between taps (0.85 s easy to 0.55 s harder; a climb at 0.45 of it), a
look again a third of a gap on when it didn't tap (else a falling ufo tapped a whole gap late and slid the floor), and up to
2 short rests on the floor a piece (0.6-1.2 of a gap): 1.75 / 1.83 / 2.16 taps a second. A tall map (bands, H > 10) keeps
the old rhythm (its band movers need it); its taps are not forced yet (open). A replay that ends with the level before the
piece's end goes on with the planner's own path (no false "short").

## Big flips in ball and spider (2026-11-28)

Evgeni: "we can allow bigger spider patterns along the y, dont have to be such short jumps all the time" / "the spider
patterns still dont do big jumps, max half screen im seeing. same for ball". Cause: `flipStep` capped a flip at BT - 3
(5 rows for the ball's 8-row band) and a surface rarely sat at the band's edge. Now, now and then (18% of flips, 30% on a
tall map) a flip goes to the band's edge and the next one crosses the whole band, floor to ceiling (7 rows ball, 8 spider).
The band itself is physics (lib/physics.js BAND), so a flip can't be taller than it. Measured on the real route
(gencheck, 8 seeds, 40 cols): flips of 6+ rows ball 0% -> 36% (x2 height 7% -> 11%), spider 9% -> 29% (x2 11% -> 19%);
biggest ball 5 -> 7, spider 6.1 -> 8.1. Spec knob `bigFlip` (share). **Check:** gencheck **nobigflip** (5+ flips, none
of 6 rows): 1-3 of 8 -> 0-1 of 8.

## Staircase holds by tier (2026-11-28)

Evgeni: "in some staircases in early levels you can just hold and thats the intended human way. pros just click but its
like fake cps ... which is fine for easier levels. if you just hold on a click and it skips a click, then we could make it
'proper' gameplay and block it, forcing a release ... the difficulty of a staircase is surely smaller due to the hold".
Now a setting, `holds: "allow" | "block"`, default by tier: easy / normal allow (the chained steps jump right off each
landing, the held rhythm; lib/difficulty.js `holdableOf` already scores such taps easier, `tools/holds.js` lists them), hard
up block: each step is walked 1.7-2.5 columns before the next jump, under a low ceiling two rows over the step (one open
row: the walking cube passes, a held one jumping the tick it lands hits it with its head); make() also runs its hold pass
(unhold from every tap and every 2 columns) for cube-tap types with holds blocked. **Check:** gencheck **heldride** now only
from hard up: staircase hard / harder 100% -> 13% of 8 seeds.

## Squished triples (2026-11-28)

Evgeni: "these thicc triples are bit too hard, can we squish triples a bit, like half a block or something like stereo.
usually by making a small spike ... instead of the 3rd one". Below hard (`triples: "squish"`, the default there; `"full"`
from hard up), make() turns three full spikes in a row on a surface (cube, robot; a dual's roof too) into two spikes and a
small one: new map letters **i** (small spike, GD's 39) and **j** (the same, hanging), read by designthemes.js sampleOf, drawn
on the board (designs_tab.js), counted as hazards by gencheck / outside / typebuild / layoutcheck. In node the plan is
replayed after. **Check:** gencheck **triple** (three full floor or roof spikes below hard): entrance 25%, opencube 25%,
dual 63% of 8 normal seeds -> 0 (11 of 24 pieces had one squished). Not checked in the game yet: where GD puts a small
spike's hitbox in its cell (lib/objects.js 39 is `sure: false`, centred).

**On the floor, touching, sized by tier (2026-11-29).** Evgeni on the tower lab: "that triple spike is not good / the 3d spike
is in the air ... 3rd spike has to be smaller, on the floor, tight to the other spike / the bigger the 3rd spike the harder it
is, but always on the ground and adjustent to the other spikes". GD's 39 at the cell centre floated and left a gap, so **i** /
**j** are now built as spike 8 scaled by key 32 (`s`), pushed 15(1-s) down onto the surface (up for **j**) and 15(1-s) toward
the full spike beside it (lib/planreplay.js `smallSpike` / `smallGeom`, used by planreplay cells and designthemes sampleOf).
The size is the knob: make() writes it per cell into `z.offsets["c,r"][2]` -- easy 0.4, normal 0.5, hard 0.6, or
`opts.smallSpike`. **Checks:** gencheck **smallspike** (an i / j with no surface under it, or no spike beside it) and
`tools/floatspikes.js` on built levels (FLOAT / LOOSE, report.js "floating spike"). Sweep of 85 repo levels: 65 floating small spikes in
7 older levels (GDLM 44 easy, 74 icy part v1-v3 ...), all id 39 at a cell centre (tools/floatspikes.js: 39's base is 6 under its centre, measured on rated levels).

## The page verifies its pieces too (2026-11-28)

Evgeni found real deaths near the start of pieces on Clubstep's song hits (stairpath seed 73794 at col 6.9, others). In
node, make() replays each plan with layoutcheck and retries the next seed when it dies; the page had no such loop, so it
showed the first try's death. Now make() takes `opts.replayer` (lib/planreplay.js `replay` in the real physics, 0.2-2 s for
200 columns in node) and uses it the same way when layoutcheck isn't there: the catalogue's 🎲 passes it, and gencheck's
page mode too. Also closecube: at insane (target window 16 ticks) a press 2-3 ticks from its window's edge died upside down
in the real physics (3 of 6 pieces); each side of a window is now at least 6 ticks (0 of 8 die at every tier, 100 cols).
Also fixed: the basic staircase stayed flat on its top at a fast pace (the walk-down never fired: seed 50004, 200 cols,
extreme, 178 bpm), and robot platforms ran flat to the end after three platforms (each platform gets 4 tries, a last
platform over a third of the piece retries the seed).

## No free clicks from insane up (2026-11-28)

Evgeni, at the top tier (ball portals, seed 43364, 100 cols, Jumper 178 bpm): "the clicks cannot be too free (the first 2
and some more after) need something not to allow too easy timing", and the top tier is "insane" for now (TIERS insane 1.2;
extreme hidden until timings can be controlled). Measured: each tap moved 0.75 columns (~70 ms) early or late with the
other taps kept, replayed in the real physics -- at insane 92% of the ball's and 65% of the cube types' moved taps still
cleared (the planned window is ~±56 ms). Cause in the ball: a surface ran on past the latest press, the next began before the
earliest landing, and the band's bare edges caught a late or early flip. Now make() (`free: "tight"`, default from 1.15 up)
runs a pass after the plan clears, for ball and cube taps (not duals): where a moved tap still clears, a hazard goes in the
player's row just past the press (late) or just before the landing (early), or that surface's end block is taken away; kept
only when the plan clears, the moved tap dies, and the tap moved ~21 ms either way still clears (never too tight). It uses
layoutcheck in node and the page's real-physics `replayer` in the browser (~0.5 s a 60-column piece in node). Result,
12 pieces each: ball 92% -> 40%, cube types 65% -> 47%; no tight windows. **Check:** gencheck **loose** (insane up: over 30%
of taps moved ~70 ms still clear). Open: the cube types still show loose on most pieces; the walk before a jump is the
usual slack (a spike in front of the take-off would close it, as the orbs' lip spikes do).

## Pieces run to their end; parameters stop at harder (2026-11-28)

- **Orb gameplay loops** (Evgeni on a 200-column insane piece that stopped at column 114: "it should loop then or
  something"): wherever the orb chain gets stuck before the last 16 columns (no spot for an orb, an orb on an earlier
  one, a landing that didn't fit) it lands somewhere in the height (high rows first: a ground landing gives a jump too
  low for any orb) and starts a new set. Seed 85572: orbs to column 176 of 200. gencheck `empty` flags a piece whose
  gameplay stops early.
- **A tier past harder does not stretch every number past harder's.** `mix(easy, harder)` runs on past harder at
  insane (d 1.2); for spider corridors the teleport window went to 0.72 columns and 8 seeds of 8 died (catalogue,
  seed 94272, Clubstep from 0 s). The window now stops at harder's 1.0 column; insane gets its harder timing from the
  faster rhythm and make()'s tighten pass, not from geometry the surfaces' whole columns can't hold. Check any knob of a
  new type at insane with `node tools/gencheck.js <type> --tier insane --cols 200`.
- **Entrance and dual spikes are spikes in the checks.** They were stored as `{c, r: row}`, and cubeTry reads any
  hazard with an `r` as a saw's radius, so the arcs were checked against circles. The field is `row` now.
- `tools/gencheck.js --seed S --seeds 1 --from <s>` reproduces one piece the page showed (its seed and song start).
## Dash: Evgeni's four patterns (2026-11-28, draft on the board)

Evgeni drew a "dash (draw here)" section on the theme layout board (60 x 8, `knowledge/layout_sections.json` "dash"; Q = green
dash orb 1704, M = pink 1751). His note: "few patterns. dash over obstacle that i cant jump over. then a corridor i cant jump i
have to dash through. then a corridor from both sides im dashing though. then a series of dashes i have to take. i block all
dashes so have to release and cant skip (maybe this spike doesnt fully block ingame)".
- **over**: a dash orb before a spike field too long to jump (cols 5-11).
- **through**: a corridor too low to jump in, the dash carries the cube through (cols 13-24).
- **both sides**: spikes below and above the dash line (cols 27-35).
- **series**: dash after dash, each ended by a hanging spike in its line, so the player must release, fall, and take the next
  (cols 44-59).
The sim plays dash orbs (lib/physics.js: horizontal at the orb's angle while held, release ends it). First check
(`node tools/layoutcheck.js dash --show`): it solves, 6 presses, Easy, but the route dashes on only about 2 of the 6 orbs and
jumps around the rest: the drawing does not force them yet. After his update (18:41, more blocks behind each dash): 10 presses,
Easy, the route now dashes on 4 of 6 (cols 5, 20, 44, 49); it still goes over the both-sides corridor's orb (col 29) and rides
past the last one (col 54). Evgeni: "i guess the spike hitboxes are allowing a lot of skips" -- yes: a spike kills only on its
6 x 12 centre box, so a cube passes its corners and a wall of spikes leaks; to force a dash, block the way around with blocks
(#, the whole cell) and keep spikes where a touch surely kills (the dash's own line). Done for the both-sides corridor (a
block roof with hanging spikes over cols 30-33, his ask "put a hazard there on the blocking path"): now 5 of 6 dashes taken;
col 54 is still left (release after the col-49 dash, fall onto the exit). His rule for such skips: "if its like a 1 frame skip
sometimes its whatever depending on what it skips" -- a skip counts by its window and by what it leaves out, not just that
it exists (tools/skippress.js reports the window; a skip under ~1 frame (17 ms) of a minor piece is fine). And: "better to
block path after intended release (thats part of the timing)" -- the place you land if you let go early or late gets a hazard,
so the release is a timed input too. With spikes where the col-49 dash's release lands: all 6 dashes taken, 6 dash presses.
Evgeni: "these are holds similar to wave ship robot" -- a dash is a hold with a press and a release, so it gets the same
treatment as a wave / ship / robot hold: both ends timed with windows, the path blocked past the intended release, and the
lazy-hold check (tools/slides.js: hold or let go for good from each input) should cover dash holds too (open: slides.js
looks only at flying modes today). The spike in a dash's line does block (the cube's box meets a
hanging spike's 6 x 12 box at any height the orb's 36 x 36 reach lets it start from) -- in the sim; in the game not checked.
Open: a generator `GEN.dash` (presses first: the dash press and release ticks, then the blocks that make jumping around fail),
a gencheck kind "dash skipped" (a dash orb the plan uses that the solver's route leaves out), the game check of the blocking spike.

## Explanation-only sections, and wave dashes (2026-11-28)

Evgeni: "(not for generation - lets mark those somehow, just explanation for now)". A board section with `"explain": true` in
`knowledge/layout_sections_added.json` is an explanation of an idea, not a section type: the board shows it with 📖 and the note
"explanation only, not generated", it gets no 🎲 generator and typebuild never picks it (typebuild builds only from
tools/sectiongen.js GEN keys). `tools/designs.js layout --apply` keeps the flag and keeps sections only the repo has. Marked so
- **A dash only where the flight to it is told** (2027-01-02): a swing or ship that has to hang in the air to meet its dash orb gets a third to half of its clicks as the player's own rhythm. `dashOr` (tools/sectiongen.js) flies such a part again without one and keeps the better. Hard, seeds 1-8: 6 of 8 without a fault each, dashes in 2 of 8 swings and none of the ships (open: a ship phrase that leads INTO the orb, off a pillar). `dashes: n` in a brief = the odds, kept as asked.
far: `dash` (the four cube dash patterns above) and `my-mx0r2s2c` "wave dashes".
**Wave dashes** (50 x 15, after dual): two places the wave cannot fly (it would need very high cps) and must dash through a hole.
The first is taken from a release (easier). The second is harder: you hold into a hold, then must release and hold again after
the tunnel. Paths are blocked again after each intended release. First check (layoutcheck): solves in 2 presses, Insane (~37
attempts) -- but the route takes the first dash and rides it straight through the second tunnel without the release, so the
release-and-hold-again is not forced yet in the sim.
- **Robot platforms jump from the ground and go upside down** (Evgeni 2026-11-28 on the 🎲: "never jumps on the
  ground, no reverse play"): the ground is a landing now and then (blocks in place of the spike floor, 35% when an arc
  reaches it), and in about half the pieces a jump flies through a yellow gravity portal onto platforms hanging from a
  roof of hanging spikes, two or more of them, until a blue portal on a later jump brings it back (always before the
  end). The page's robot stand-in (robotStep) flips with the portals. Measured: ground jumps in 11 of 12 pieces,
  upside down in 5 of 12, none dying, page and node. `o.reverse` = the share of pieces with it (0 = never).
release-and-hold-again is not forced yet in the sim. Evgeni: "for the wave i just spammed spikes, it should be blocked properly
hazards or blocks whatever" and "it should be able to slide the ground in this layout and the roof, lets add D blocks somehow
... otherwise the solver will spam there". Then his picture of the path ("thats the desired pattern here": up, down into dash 1, dash, dive to the ground, slide, up
into dash 2, dash, climb out the top, come down on the right) and "maybe in the double hold there is a small release so its a
small jiggle". So his own drawing was kept with every spike turned into a block (spikes leak), D tiles along the band's floor
and roof rows, dash 2 one row lower (col 27, the rise from the ground reaches it centred) and the two blocks under its line
taken out. layoutcheck: 9 presses, Harder (~6 attempts), both dashes taken, after dash 2 a release-press-release-press jiggle
with ~100 ms windows, then the climb -- his line. (Before the move the solver needed two 8 ms presses there: sub-frame.)

## Portal play and portal looks (2026-11-28, on the list)

Evgeni: "will need to worry about visuals of such portal chain. we didnt talk about portals btw, we can play with them too,
thats what 'modern' levels do". Done: a gate that must span a corridor is ONE portal stretched over the run (key 129 = span/85,
sectiongen `gateFill` letters -> designthemes / planreplay `portalRun`, portalpass `--fix`), never a stack of copies; ball / spider
keep one portal and get guard spikes instead. Open, as generator work: portal play as gameplay -- the ideas with his votes are on the
portal ideas page (`link:portalideas`, db `portalideas`, page `tools/portalideas_page.html`):
portal off an orb, two ways two portals, mode rush on a drop, gravity zipper, mini squeeze, speed on the music, moving portal,
teleport hop, dual split, mirror (not simulated), pad into a portal. Unchecked in the game: whether a scaled portal's touch box
grows with key 129 as our sim assumes.


### Reset spots in flying duals (Evgeni 2026-11-29)

"the point of some duals (anything that flies), is that usually we need to reset both sides on ground/roof. to create the full
symmetry. otherwise if they are not aligned sometimes its just impossible." A long flying dual (ship / wave / ufo, 40+ columns,
same mode on both sides) is built as two pieces with a press-free lane between them (`dualReset` = its columns): both players
settle on the band's floor and roof there, so the second half starts mirrored whatever the first left (tests/dualgen.js:
off by 0.0 units at the lane's end). `reset: false` = one piece. The solver side: lib/physics.js keeps a fifth of each cut
front for the best-aligned flying dual states (`alignErr`; `GDLM_DUALALIGN=0` = off), so a reset move is not cut for ranking no
better than drifting on.

## Tower climb (2026-11-29, thread "Build a tower climb section")

**Always the same side (built 2026-11-29, unchecked in GD):** `towergen.make({side: "same"})` / `node tools/towerlab.js --side same`
-> GDLM 85. Every floor runs left to right; at its right end a teleport portal 2902 (key 51 = target group 9950+k) sends the cube
to a 2064 exit at the left end of the floor above (keys from knowledge/teleport_keys.md). The sim's 2902 (lib/physics.js) sets x
and y to the target's centre and keeps speed: a guess. GDLM 85 asks it: where the cube comes out, its vy, and whether a move
trigger it walks past on floor 0 fires again after the jump back in x (marker 9992). Board map letters "@" (2902) and "%" (2064)
are not in lib/planreplay.js yet, so a same-side tower is not a board piece until GD confirms the teleport.
**Checked in GD (GDLM 85 run 1, 2026-11-29):** the teleport is as the sim guessed -- the cube comes out at the 2064's centre (x and y), speed kept (1.298 units/tick), landings exact; an x trigger walked past again after the teleport does NOT fire again. That last fact breaks the same-side camera: its per-floor 1914s share one x in channel 0, so all fire on floor 0 and the top one wins (the view sits on floor 3 from floor 1 on). A same-side tower needs its cameras touch-triggered in each floor's lane (or at distinct x): done the same day (below).

**Rooms (2026-11-29, Evgeni after GDLM 85: "you teleport (or something) to the next, not jumping into it. isolated parts", "the
camera is static, goes 1 level at a time up", "small delay between the levels, and an entrance / exit which is marked"):**
`towergen.gen({side: "rooms"})` / `node tools/towerlab.js --side rooms` -> GDLM 86. Each floor is its own sealed box (floor
slab, ceiling, two walls) with an empty row between boxes (pitch + 2); a 2902 at the right end of each box sends the cube to the
2064 at the left of the box above. Every arrival gets a LEAD-IN (also on the plain same-side tower): a touch-triggered static
camera ~0.35 s before the teleport moves the view up a box early (eased 0.5 s), a door panel (211, colour 1005) behind the
exit and one (1006) behind each way out, and a calm run-in (first jump >= 120 units after the arrival). tools/arrival.js checks
it in towergen's check; the general rule is in knowledge/checklist.md. Checked in GD (GDLM 86 run 1): the touch camera moves
94 / 94 / 54 ticks before each teleport, a room at a time; the doors show (drawn pale yellow / cyan).
**The 3-2-1 pause** (Evgeni 2026-11-29, after run 1: "a delay in the gameplay, and a marker, and then the gameplay continues.
lets say 3 2 1 countdown per level"): a normal GD cube can't stand still, so each teleport sends it to a hidden HOLDING LANE
high above the tower (out of the static camera's view; hide player 1612 by touch at the teleport), it runs there `pause` s
(default 3 in rooms, max 3.3), while the next room shows a big 3 / 2 / 1 (text 914, groups 9800 + 3k + i, toggled by touch
triggers in the lane, one a second); 0.25 s before the lane's end the player is shown (1613) and a second 2902 puts it at
the room's door. Every channel-0 trigger the lane would cross (first camera, zooms) is touch-triggered. tools/arrival.js
skips arrivals while the player is hidden and counts the camera's "early" time only while seen. Other ways (the PC's
suggestion, not built): a time warp 1935 at ~0.1 for the pause (sim has it; GD's lowest value and the song unchecked), or a
longer calm runway. `pause: 0` = no pause. Unchecked in GD: hide / show player by touch, text toggles by touch, the lane
out of view. GDLM 86 v2 in GD (2026-11-29, Evgeni played it, recording GD claude-rec 2026-11-29_18-35-26.mkv): the
towers work; died 4 times on the full triple at x 615, cleared on attempt 19. His notes -> v3: a mark (a player-sized
square + ">>", group 9850 + k) at the way in for the whole pause; the last room's camera never came (its touch camera sits
where the cube is mid-jump: GD likely missed it), so room touch triggers are now room-tall (key 129) and the lane fires
the room's camera again; triples squished up to hard. Evgeni's reference for minigames inside a level: "glungus" (studied on the PC).

Checked in GD (GDLM 84, 2026-11-29): the turns and channels play exactly as the sim (4 of 4 landings to 0.01 unit, channel 0 fires after the last turn). The static camera does NOT follow a moved centre object: the tower now puts one static camera trigger per climb, each on its own centre object (v2: checked in GD the same day, the view rises a floor per climb with the cube in view on every floor).
Evgeni: "a gameplay (like in the end of dash), where you just play on the same static (or rising) screen. back and forth or
always same side, each time 1 level higher. obviously this is just a template for many things."

**Built: back and forth** -- `tools/towergen.js` (`show | check | svg | lab`), its own generator for now (not in sectiongen's
GEN / KEYS: its presses are ticks, not columns, because the travel reverses; see "Not yet" below).
- One room a screen wide (18 cols = 540 units, a 16:9 screen is ~569), F floors stacked (odd F: the top floor runs right
  and leaves on the right), pitch 5 rows (1-row slab + 4 rows of air: a cube jump's head reaches 3.1 rows).
- At each floor's far end a shaft; the **climb**: a red pad (auto, no press) or a yellow pad + a yellow orb at its arc (one
  press, needed: without it the cube falls back and runs into the outer wall). `climb: pad | orb | mix`.
- The **turn**: a rotate-gameplay trigger 2900 (167 = 3 left / 4 right, the reverse Dash uses), its x picked in the middle of
  the window of x's whose reversed run lands on the next floor (tried on the sim's own arc every 2 ticks).
- **Channels**: turn k sits in channel 40+k and switches to the next; the last turn switches back to channel 0, so the rest of
  the level's triggers run on after the tower (GD walks only the active channel). A second tower in one level needs another
  `chanBase`.
- **Floors presses first**: jumps drawn by the tier, the sim flies them, spikes (1-3, a squished third below hard) go where the
  arc is high; low ceilings (2 rows of air, a block or a hanging spike) over stretches the plan runs flat, so stray jumps die
  there; a floor that repeats an earlier floor's jumps is drawn again.
- **Checks** (`check`): plan clears, no press dies, every press dropped dies, floors landed in order, fits a screen across,
  screens tall, stray-tap survival share; `--solve`: the solver's fewest presses vs the plan (no secret way) + difficulty.
  2026-11-29: 108/108 (F 3/5/7, easy/normal/hard, 12 seeds) pass; solver fewest = plan on the ones tried; ~1 s a tower.
- **Camera** (view only, UNCHECKED in GD): static camera 1914 (key 71 = centre group) on a deco centre object that a move
  trigger raises one floor as each climb starts (in that floor's channel). How to let a static camera go after the exit is
  not known.
- **Lab**: GDLM 84 tower lab (`tools/towerlab.js`, LABS.md) -- the reverse turns and channels in GD, channel 0 after the
  tower, the static camera.
- Picture: `node tools/towergen.js svg --seed 5 > t.svg` (green = running right, orange dashed = reversed, white dots = presses).

**Round 2 (2026-11-29, richer floors)** -- Evgeni asked for the tower again: richer floors and the same-side variant.
- **Jump kinds** per floor: `spike` (over 1-3 spikes), `step` (onto a 1-row block 2-4 long and walked off; no press = into its
  face), `orb` (a jump, then a yellow orb on the way DOWN carries it over 2-4 spikes; no orb press = lands in them). Weights by
  tier; never three of one kind in a row; `o.kinds` fixes the list (tests).
- **Orbs need pitch 6**: an orb's hop is a fresh jump (centre +78.8, head +93.8), so under a 4-row ceiling it bonks; the orb
  sits where centre y < top + (P-1)*30 - 97. Hard+ tiers pick pitch 6 half the time; a pitch-6 tower climbs by red pad only
  (its turn window is 14-20 ticks; the yellow pad + orb climb's only 4-8 there). Every turn now needs a window of 12+ ticks.
- **Wider rooms**: 22 cols by default (was 18): a zoom trigger (1913, 371 = 560 / room width, 0.85 at 22) fires with the
  first static camera and back to 1 after the exit. UNCHECKED in GD: GDLM 84 lab v3 asks it.
- **Every press needs room**: on top of "dropped, it dies", each press moved 3 ticks (12 ms) early or late must still get
  through its floor, else the floor is drawn again (a board run-up 1 tick off once killed a step jump: the map form now
  clears on 96 of 96).
- One part per map cell (an orb low over a spike could not be held by the board's map).
- 2026-11-29 sweep: 96 of 96 towers (18 / 22 cols, easy to harder, pad / orb / mix, 4 seeds) pass check and the map-form
  replay; kinds 214 step / 359 spike / 34 orb; ~1 s a tower. Picture: /mnt/project-files/tower/towers_v3.png.

**Not yet**
- Into typebuild / the board's own list: the map form works since 2026-11-29 (letters T red pad, < > turns with their
  channels from the map, `z.offsets` for exact turn / orb spots, `z.ticks` = presses in ticks after the section's start,
  `z.presses` = their columns as labels only) in lib/planreplay.js, tools/layoutcheck.js planCheck, designthemes sampleOf and
  tools/gencheck.js checkPiece; tools/genstudy.js studies it as type "tower". Not yet in sectiongen's GEN (the catalogue's
  generator list) or typebuild's type picker.
- More floor gameplay: other modes on floors (ship floors, ball), gaps, orb chains up the shaft, a "rising" room
  with no slabs (just ledges), mini cube for 4-row pitch, wall-bounce look.
- Speed: every sim rebuilds the level from tick 0 (~1 s a tower); a world cache per floor would cut it.

**The tower of faces (GDLM 89, Evgeni 2026-11-29: "different color theme each level, we zoom out a bit. the color is the face
difficulty (normal -> demon) ... slightly crisp design ... not too flashy ... 5 each levels, each level we increase the
difficulty").** `towergen.gen({side: "rooms", tiers: [...], theme: true})`: a tier per floor (`o.tiers`; every jump rule reads
its floor's tier), each floor in its difficulty face's colours (towergen FACES: dark blocks of the hue, a crisp light line on the
floor and under the ceiling with a blended glow band, doorways in the floor's light, the tier's name over the room), a rail with
a tick and the floor's number outside both walls, the sky and ground fading to the next floor's colours over each 3-2-1, the view
zoomed to 0.92 of the room fit. A 22-column room only fits 2 jumps a floor whatever the tier, so the themed tower is 30 columns
(seed 2: 2, 2, 3, 3, 4 jumps up the floors; the demon floor has full triples). Open: the floors are towergen's own cube runs,
not the section generators' types (a ship or ball room needs a portal in and out inside a sealed room); a "demon" floor of ~2 s
is demon in look and density, not in length.

**A song for the tower: one that builds in five steps** (Evgeni 2026-11-29: a Newgrounds song per level whose section changes
land on our transitions, not RobTop's). `python3 tools/songsteps.py` fits five rising stem-layer segments into every song with
stems. Free (CC) picks it found: Sheol (Xtrullor, 592012, CC BY-SA) 48-94 s -- lead alone, drums enter 52, full drums + melody
56, busier 60, bass drop 68-94 (the demon floor); Glorious Morning 2 (Waterflame, 554504) 0-42 s -- melody, more melody 4,
drums 12, bass 16, everything 38; Nirmiti (Xtrullor, 730246, CC BY) 158-200 s -- bass, lead 162, drums creep 176, full drums
180, vocals 194. His pick: **Sheol** ("Sheol is cool"), one song, five parts.

**The big 5-floor tower, song length** (Evgeni 2026-12-02: "i eventually want a big 5 level tower again, how long is the music so every
floor makes sense"; "20s into? no , like 5sec"): each floor ~24 bars (3 sections of 8, ~35 s at 150-170 bpm), the intro, door
hand-offs and ending together ~5 s, so ~3:00 of song for the climb. The level never outlasts the song (tools/songend.js). Fresh songs
only (Evgeni: "lets not reuse songs we did already for now"): Mainspring (Waterflame, 5:14, 158 bpm: 24 bars = 36 s a floor) or Time
Shaper (DJ-Zyzyx, 4:43, 150 bpm: 38 s);
pick the 3:00 stretch that grows in 5 steps with tools/songsteps.py.
The play (Evgeni 2026-12-02: "should be rather packed on cps, no dead time (besides just after start of each floor). increasing in
difficulty"): every floor packed with clicks (typebuild MIN_PPS by tier as the floor, aim above it), no stretch without a press
except the short grace right after each floor's arrival (tools/arrival.js), and each floor a tier harder than the last
(normal -> hard -> harder -> insane -> demon). Checks: tools/clickdensity.js (SPARSE, JOIN), tools/secbalance.js (the climb
rises), tools/songend.js (the song lasts).

**GDLM 111, the 3-minute 5-floor tower** (Evgeni 2026-12-07: "the tower - 5 floors, starting with 1 life. in the difficulty jumps we
have ... a long level ( 3 min !? )"; song by his pick: Mainspring, Waterflame 763723, CC BY-NC-SA). Built with
`node tools/towerlab.js --side faces --floors5 --bars 24 --song 763723:158.02:0.0794:8,32,56,80,104 --lives 1 --name "GDLM 111 tower of skill 5" --out levels/gdlm_111_tower_5.gdlvl`
(floors normal / hard / harder / insane / extreme faces, generated a notch above; 24 bars = 36.4 s a floor; song bars 8-128 =
12.2-194.5 s, ending before the break at 196.8 s). New knobs: `--lives N` (lives at the start, +1 a floor stays) and
`--budget M` (a floor's minutes; default 10 x bars / 8, since a 24-bar floor's try takes ~15 min: the old flat 10 min threw
floor 3 with its first try unfinished). Measured in the cloud (4 cores): floor 1 31 min (2 tries: try 1 too sparse), floor 2
~25 min. Rebuild one floor: `--keep` the others (floor record `levels/gdlm_111_tower_5.floors.json`), `--reroll k:seed`.
v1 (2026-12-07/08, 4.5 h in the cloud incl. failures): floor 3's stair path (opencube + stair path + ship, insane) failed 11 of
11 tries -- the joined route skipped its gravity flip or died on its first spike after the join ramp (g128, open) -- so floors
3 / 4 were built as `--layouts ",,opencube+spider+ship,closecube+ball+ship"`. Result: 189.8 s, 285 presses, clears in the sim,
every portal taken, 1 life + 4 door checkpoints. OPEN: 84,663 objects (deco +62.8k, 1411 dressed hazards) -- over GD's
editor cap, the deco must be thinned before GD; floor 5 kept a sparse try (budget ran out); clickdensity GAPs 1.6-3.0 s and a
2.1 s join into floor 5's ship; escape.js 2 ways out at 31.3 s; 6 extra-press deaths in floor 3-4 run-ins / run-outs.
Layout page `link:tower111` (THE layout player, gameplay only: 12.4k objects).
**GDLM 111 v3, rebuilt on the generators of 2026-12-13** (Evgeni: "can we make 5 floors again, according to the currecnt difficulty"):
cold 38 min (PERF.md "The 5-floor tower, cold, in 38 min"), clears in the sim (189.2 s, 375 presses), 2 lazy ship slides left,
54.9k objects (detail level 10, over the 40k mark: he allows it if it is smooth). A tower floor is ONE speed (the door is timed on
the song part): its brief turns off click-by-click's tier speed (`stepSpeed: false`, 2x from harder ran floor 2 into its wall 2.9 s
early) and the smooth ship / swing speed gates (`speedGates: false`, 3x ran floor 1 into its wall 4 s early), and the tower drops a
piece's own zoom pair (1913 / 1916: it owns zoom 0.7). g159; open: a per-floor speed with the room width from it. The smooth ship
comes out Demon in the floors (g158). `TG_FAILDUMP=f.gdlvl` writes a failed floor's layout; the fail line names the death spot.

**GDLM 111 skips (2026-12-08, his mark "23.46 s ... Full sip. Dont do full relayout ... fully block top bot with structures"):**
8 lazy slides (`node tools/slides.js levels/gdlm_111_tower_5.gdlvl --route levels/gdlm_111_tower_5.planned.json`): the towerlab seal
step dropped every flying band edge when ONE killed the route, and never ran slides.js. General fix, uncommitted work finished
here: `tools/towerseal.js` (`seal(level, events, {tierAt})`): (1) band edges solid one stretch at a time, kept where the route
clears; (2) blocker columns (hung / standing, ROOM units off the route by tier) at each slide's earliest column, kept when the
slide goes or halves; (3) spikes via slidefix.js where the route hugs the edge. towerlab runs it in every faces build;
`towerlab.js --side faces --slides-only --out levels/gdlm_111_tower_5.gdlvl` applies it to the built level (no relayout).
Measured before step 3: 4 band edges solid, 2 left open, 812 blocks, 7 slides left (1 of 8 closed); each run 5-7 min. With
step 3 the run took 40+ min (killed by a cloud restart, not finished). NEXT: profile why step 3 is slow (slidefix re-runs the
whole 190 s route per candidate; limit it to the slide's floor / a window), run --slides-only, check slides.js + escape.js +
object count (84.7k, over GD's cap), wip put, republish link:tower111, reply to his mark.
**Done 2026-12-08 (second thread):** each blocker is now checked over its own window (`tools/winrun.js`: from the base run's
state where the route first comes near it, joined back once the state matches; 0 differences from a full replay in
`tests/winrun.js`), so a `--slides-only` pass takes 6-10 min, not 40+. Three more general fixes: slidefix tries spots
earliest first (middle first never closed a 30-press slide), a band edge off the 30-unit grid (the ship roofs at y 1658.57 /
2948.57, 3000/7 tall bands) gets its solid row just outside the band when the nearest row kills the route (bandroof
`outside`), and step 2b hangs a spike scaled x1.45 from that row so its hitbox reaches 8 units into the band. After 4 passes:
all 6 band edges solid, every HOLD slide closed (his 23.5 s one: 30 presses -> gone), escape.js none (was 2). Left: 4
let-go slides of 3-7 presses (28.3, 31.7, 104.5, 178.0 s) where the route flies 1 row over the structures' tops, so letting go
rides those tops: no spike fits without touching the route -- the generator's to fix (g135). Objects 87.9k (deco), still
over the 40k mark: thinning is open.
**Thinned under GD's cap (2026-12-09, general, no hand edits):** towerdeco now spends an object budget (levelbudget.js
MARGIN_OBJ 39,500): effects at a lite level (contactFlash rings spaced, path glow sparser), then the structure deco pass at the
richest detail level that fits (tools/structdeco.js levels 0-10, DECOART.md "An object budget"), and towerlab ends with
`tools/thin.js` (deco never in view, unreachable block insides). On GDLM 111 the pass lands at detail level 8 (3D blocks as lit
faces, 3D spikes / saws plain, insides a flat fill): 67.4k -> 21.3k; the whole level 87.9k -> 38,719 (effects level 2, detail level 8, thin.js after; renders old vs new kept the 3D look,
losing inner panels, spike flanks and most contact rings). The seal pass then ran twice more (`--slides-only`, 0.7-2.2 min
each): lazy slides 4 -> 2 (31.8 s let go, 176.1 s hold). escape.js --every 0.1 finds a tap-fast ship out of floor 1's
room at 32.7-33.6 s in the build before thinning too (g136, open). A rebuild with every floor
kept (`--keep 1,2,3,4,5 --layouts ",,opencube+spider+ship,closecube+ball+ship"`) takes 10-11 min in the cloud. What towerlab adds
after the deco varies (3.5-4.4k in two builds), so towerdeco's reserve is the high one; a build that ends over 39.5k says "!!".
**Rebuild on the latest generators (2026-12-11, after PR 625):** a cold relayout of all 5 floors with the same command (no --keep / --layouts). Result (v2, ~7 h in the cloud incl. one failed start): typebuild's portal walls had grown the hard floor to 19-20 rows against the room's 18 (g137, fixed: brief.maxRows caps the wall at the room's roof); floor 3 (opencube + cube-ud + ship, insane) threw 4 tries (one a column too wide, two riding past their gravity portals: g138, one too sparse) and kept its best: the shipped route still rides past 2 gravity portals at 96-100 s; floor 5 kept a sparse first try. 38,408 objects (deco level 8, thin.js), 1 life, 4 door checkpoints, route clears. Open: 4 lazy slides (99, 108, 171-180 s: a 12-press hold through floor 5's ship, 182 s), gaps 1.6-2.1 s inside floors (83, 91, 164 s). Rebuild floors 1-5 kept: `--keep 1,2,3,4,5`; next fix g138 in the generator, then `--reroll 3:<seed>`. **Next after it (Evgeni 2026-12-11): the many-seeds tower** (RANDOM_LAYOUTS.md: K rooms a floor, one picked per run) -- "go above the object count if needed (and see that it's not too laggy)": for that try the 40k cap may be passed; check lag with tools/levelbudget.js (animated groups under ~1000) and his play.
**v3, re-assembled (2026-12-12, g138):** the v2 floors kept (`--keep 1,2,3,4,5`, 13.8 min in the cloud), assembled again after the
towergen fix: in a long tower every object of a generated floor now takes its own floor's x shift (before, a follow portal's
lock-to-player trigger sat a row above its floor's top and was shifted a whole room right, so the portal stood still and the
upside-down cube flew past it at 96 / 100 s). tools/portaltaken.js: 0 portals ridden past (was 2); 189.2 s, 279 presses, clears,
38,367 objects. Open: 2 lazy slides (ship, my-mwz1s7po at insane / extreme: let go 108.1-110.2 s, hold 171-179.9 s; g135), 3
run-in transition deaths on floor 3 (extra press every 0.1 s), no-click joins 1.4-2.2 s across floor doors (clickdensity JOIN).
Next for more look in the same budget: scaled gameplay blocks (one object per block run) need a GD lab first (collision of scaled
solids, GD's section culling).

**GDLM 89 v2, floors from the generators, on the song** (Evgeni 2026-11-29: "using our generators", "we can reset the music in
the tower per level right?", "make sure the song times correctly with all the porting waiting"). `towergen.gen({floorGen:
true, song: {id, parts, bpm, t0}})`, rooms only:
- each floor is a tools/sectiongen.js cube piece (entrance, opencube, closecube, staircase, hanging; never the floor below's
  type) made at that floor's tier, 8 rows tall (the room's air; pitch = 8 + 1 + 2), with flat run-ins at its entry / exit
  heights (floor 0: a ramp up), the arrival and the teleport at those heights; its presses timed one at a time on the sim;
- 6 candidates a floor, the one kept nearest the tier's pace and window (sectiongen WINDOW_MS), never easier than the floor
  below (median window), a press that can be left out costing it; from harder up the generators' timing knob (tuneWindows)
  first. v2: medians 238, 138, 113, 113, 96 ms. The cube generators top out at ~1 press/s however hard the tier (a jump's
  air time and the land + gap rule): the ramp comes from the windows, not the press rate -- the generators' to raise.
  v3 (main 01078ad, the cube press rate rising with the tier): 10 candidates a floor, the pace target 0.9 + 0.35 x tier, no
  extra paceMul (the generators pace themselves now). Medians 238, 154, 129, 121, 96 ms -- but still 3 presses a floor: on a
  30-column piece the faster generators give 3-4 presses (1.0-1.3 a second; their 1.4-1.6 shows on 46+ columns) and the
  4-press ones lost on window or score. More presses a floor needs wider rooms, i.e. zooming out further than 0.57;
- the song: the level starts at kA13 so floor 0's part plays as the cube passes the room's left wall; each holding lane
  starts with a touch Song trigger (1934, the main song's id = a seek, 250 ms fade in) seeking to part(k+1) minus the
  lane's own run time, read off the sim's ticks (gen's SEEK pass, z.sync), so the countdown plays the 3 s leading into
  the part and the part starts as the cube comes out. A death restarts the level (no checkpoints in the tower), so kA13
  covers it. The pieces get the song's beats (sectiongen o.beats), so presses sit on beats: z.beatMs = 1-7 ms off in the
  sim. Unchecked in GD: whether a touch 1934 seeks on time, and the 250 ms fade. The viewer skips touch Song triggers
  (lib/music.js), so it plays the song straight through: off after the first teleport (open);
- sectiongen's new knob `paceMul` (busier styles; barely moves cube pieces, see above);
- notation: beside each room a strip of 5 squares in the faces' colours, lit up to this floor (where you are on the way to
  demon); the view glides up to the next room over 1.2 s (was 0.5).

**GDLM 89 v4, TowerOfSkill GDWB: long floors on one unbroken song** (Evgeni 2026-11-30, after the v3 run cleared in GD:
"lets make somethjing not only 1 screen length. the camera is stuck on our level, but lets make it longer. and it gets harder
each level ... now the song is cut off on each level its not smooth. if i just 1 attempt it i should not hear any jumps").
`towergen.gen({..., song: {id, starts, bpm, t0}, long: {bars, cd, zoom}})`:
- every floor lasts exactly `bars` bars of the song (8 at Sheol's 170 bpm = 11.3 s): a one-bar run-in from the door with a
  3 / 2 / 1 on its beats (touch toggles, room-tall), the generated piece (~4 screens, 117 columns), a short run-out, a
  teleport straight to the next room's door. No holding lane, no Song trigger: the song is never touched, a death restarts
  it with the level. Each teleport's x is tuned on the sim until the next floor's piece starts on its bar to the tick
  (z.sync: 56.697 / 67.993 / 79.289 ... against 56.6975 / 67.9916 / 79.2857). Sheol's bar lines from its stems: 56.70
  drums + melody, 67.99 the bass drop, 79.29, 90.58, 101.88 the loudest stretch (demon), out at 113.17 as the drums drop;
- a STAIRCASE of rooms: room k sits k room-widths to the right of room 0 (towergen floorShift, applied in assemble), so
  level x only goes forward. Every x trigger fires on its own floor -- the whole standard deco kit works (structdeco by
  sections, block lights, effects.js) -- and each teleport is a lift straight up. No static camera: GD's own camera
  follows the cube along the floor (zoom 0.8);
- a transition you can't die in or skip (Evgeni 2026-11-30, for every level: "in transitions where no gameplay is done i
  shouldnt be able to die or skip anything"): the teleport is stacked to the ceiling (a jump in the run-out still takes it;
  a single one let a jump fly over it into the far wall), and towerlab checks an extra press every 0.1 s in each run-in and
  run-out (v4: never dies);
- seed 2: closecube, opencube, staircase, hanging, entrance; 0.95 -> 1.27 presses a second, median windows 238, 196, 163,
  113, 96 ms; 56 presses in 60 s;
- the deco pass, tools/towerdeco.js (Evgeni 2026-11-30: "nice block and structures designs and effects. this song is very
  hype so decently big effects would be nice"): a design theme per floor (toxic, temple, hellgate fire, void, hellgate
  charred) through structdeco, hazards dressed, block lights; rings on every take-off and landing, glow dots on the path;
  from the drop the sky swells on every beat, the room's lines flare and the camera punches in on every bar, a shake and a
  camera breath on each floor's first downbeat; the signature over the last 5 s. Not checked in GD yet.

**GDLM 89 v5: mixed-mode floors, arch doors, lives** (Evgeni 2026-11-30 after playing v4: "the gameplay is very bland, all

v5 in GD (Evgeni 2026-11-30): the first ~0.2 s showed default colours (the room's colour triggers sat after the lives' start lane; now moved into it + into the header); at floor 1's end the ball flew out: the run-out's stretched cube / gravity gate missed (or GD does not grow a portal box with key 129) and part of floor 1's ceiling was missing. towerlab `seal()` now fills each floor's ceiling, stacks normal-size gate portals (hidden, MACH_G) over each stretched gate and runs the teleport column to the ceiling; `tools/escape.js --unscaled` finds no way out.

v5.1 against rules.js (2026-11-30; the checks had judged the tower on a ghost: planned.js did not read towerlab's exact `{events}` file, fixed): the end went near black (after the demon floor the cube ran out on one row of blocks under the demon sky) -- towerdeco `summit()` now puts the tower's roof under the run-out (top floor's block colour, its light line), lifts the sky to a lit red after the last flare and stands light pillars along it that breathe on every beat to the end; the floor names and FLOOR k / 5 labels are on plates (towergen `plateLabel`: block-colour plate, light frame, T3 / words T4; label 0.6, name 0.7 so they read at the 0.8 zoom); the rail digits moved to T4 (glows covered them); the end signature rebuilt with today's signature.js (the old one had its words on B1, behind the tower's blocks).
cube. i want good variance, more gameplay per section", "the doors should be nicer visually", lives "start with 3, gain 1 as
you go level 1 up, each level restarts", one checkpoint per floor). `towergen.gen({..., floorBuild: [{modes: [{mode, type?}],
pace?}], genRows, floorPace})`:
- each floor is a little tools/typebuild.js level: one section per mode (cube first, at the door), cut evenly over the floor's
  bars, joined with typebuild's portal walls (follow portals, wave arms), each section's seeds checked by the solver and the
  best kept; its map goes in the room after the run-in (padded: walls up to the ceiling), its checked presses (holds too:
  towergen `holds`, `L.events()`) timed from where the sim crosses the map's column 0; where the stitched presses die (the
  joins) tools/seedsolve.js repairs only there, with a goal at the floor's end (`opts.through`). Out of a flying or flipping
  last section one stretched cube + gravity portal in the run-out, so every door is a cube on its feet. The follow-portal
  groups get their own range per floor (7600 + 120 (k + 1)). The rooms 17 rows tall (wave / spider maps are 16);
- the floors (towerlab FACE_FLOORS): opencube + ship + ball, staircase + ufo + wave, closecube + spider + ship, opencube + wave
  + swing, staircase + ball + wave; pace 1.45 on top of the tier (typebuild brief / section `pace` -> sectiongen paceMul;
  at pace 1 floor 1 had 9 presses in 9 s);
- the doors (towergen archDoor): an arch in the floor's colours -- a lit outline round a dark doorway with the floor's soft
  glow, jambs with light capitals, a keystone, a threshold, a chevron over the way up;
- lives: towerlab runs `tools/lives.js add --lives 3 --gain 1 --respawn off --at <each door>` on the written level (LIVES.md
  "v11"): a checkpoint in each door's calm bar, the lives' marker in the floor's colours, the song seeking there on a respawn.

**GDLM 89 v5.1 in GD (Evgeni 2026-11-30 05:11, TowerOfSkill GDWB 7efd12de, no recording; probe logs 1796008104983 / 126312 /
133936):** "its not bad". Three attempts with lives: died twice in the UFO room, then cleared on the next life.
- **The saw in the UFO is too hard.** Both deaths are at x ~5983-6021: a saw 1706 at (6015, 780), scale 1.3, in a room from
  the floor top at 720 to the roof bottom at 870 (150 units). The gap above the saw is ~2 blocks and the gap below ~1 block,
  for a UFO that hops. Death 1: the saw itself (tick 4503, UFO, y 802 level). Death 2: obj -1 at (6021, 869), the roof by
  the gap over the saw. Fix: smaller saw or a taller room (3+ blocks of room on the side the route takes:
  tools/shiproom.js's rule, which should flag it -- check why it didn't, UFO may not be covered).
- **After the first death the lives HUD stopped showing, though the lives still worked** (LIVES.md: the HUD's groups or
  its show trigger are not re-fired after a respawn teleport).
- **Apart from the UFO saw it is maybe slightly too easy.**


### GDLM 89 v10 (2026-11-30)
- Floors choose types by tier through typebuild; `TYPE_MAX_TIER` keeps closecube / staircase to hard and below. A floor is 8 bars at 170 bpm (~11.3 s), joined by typebuild's matched seams.
- towerlab runs portalpass `fixGate` after the zoomcentre fix (floor 4's stair -> ball portal at 39.6 s no longer passable). The summit settles 0.6 s after the trophy (towerdeco `tCalm`).

### GDLM 89 v11 (2026-11-30, his notes on v10 in GD)
- The stair path's pit was a saw every other column: 36 units of bare floor between saws, a place to land and hop along under the
  stairs ("i could skip through the floor", ~43%). A saw in every column now (sectiongen `stairPath`); `tools/spikebed.js`
  (rules.js "spike bed") found 3 such beds in v10, all stair paths.
- Each door now carries a camera offset that cancels GD's ~2 s climb after the teleport (`tools/doorcam.js add`, towerlab), and the
  HUD relocks at every landing (LIVES.md v15). v10 sat at 0.84 of the view 0.5 s after a door (doorcam HIGH on all 4 doors).

## The timing knob: every click's window to a target (2026-11-29)

Evgeni: "for every obstacle ... and every click there is a timing, and the timing comes from something, and there should be
a way to change it ... to make the timing as tight or as big as we want"; "We cannot change structures for timings ... by
extending the spikes or removing spikes or extending the block"; and speed is not the answer ("2x ... is just a different
gameplay").

- **What sets a window:** each side (early, late) of a click's window ends at one object: the one the run shifted a tick past
  that side dies on (a spike, a block edge, a pit lip). `sectiongen.tuneWindows` finds it by replaying the shifted run in the
  real physics and taking the cells next to where it dies.
- **The knob:** that object is nudged off the grid (`z.offsets`, `{"c,r": [dx, dy]}` units, at most 15 = half a block; a spike
  keeps what holds it) until the side is at half the target window; a side under 60% of that is widened the same way. The
  structure, the cells and the plan stay; only sub-block positions change. Target in ms per tier, `WINDOW_MS`: easy 300,
  normal 250, hard 200, harder 160, insane 125, extreme 100; `make(type, {window: ms | false})`.
- **Where it runs:** opt-in since 2026-11-29 (the knob made every node `make()` ~3x slower: 600-2000 plan checks a cube /
  ball piece, measured by tools/genprof.js): `make(type, {window: true | <ms>})` on tap types (cube, ball, robot, spider
  taps; not holds, not duals); typebuild runs it only on each section's chosen seed and checks it again; genstudy passes
  `window: true` (`--no-window` skips it); the page only when `window` is set. Next speed-up: build the world once a piece
  and move only the nudged object, bisect the nudge.
- **Measured (genstudy cycle 5 vs 2, knowledge/genstudy/c5-knob.md):** "loose" at insane / extreme (a 70 ms early or late
  press still clears) closecube 4/4 -> 0/4, hanging 4/4 -> 0/4, opencube 4/4 -> 0-1/4, entrance 4/4 -> 0-1/4; median windows
  at extreme now 96-113 ms. Still loose: staircase (its steps bound the window from both sides), ball 2-3/4, spider 4/4
  (window set by teleports, not by one nudgeable edge), robot (holds: not tuned yet).
- **The whole window (2026-12-05, g112):** each press must reach 60% of its piece's median window (60-100% of the target); a
  side's range follows the other side; saws (o, q, s) are bounders and move up / down too; the result checked on the player's
  windows (lib/difficulty.js), a press made worse and an outlier left untuned. Measured with `tools/winspread.js`
  (GENERATOR_ISSUES.md "Jumps into tight spots").
- **Open:** spike scale (a taller or wider spike) as a further knob; robot holds; a per-click target from the
  orchestrator (a hard click on the drop, easy ones around it); the page.

## Ball: which face of a floating ledge is played (2026-11-29)

Evgeni on the full Hellgate's ball: "not sure if intended to play on the top or there supposed to be structures above it".
A thin ledge floating in the middle of a ball / spider piece (1-2 rows, touching nothing) read as neither floor nor ceiling:
ceiling-side ledges had a spike on top only 30-60% of the time, floor-side ones never had a hazard under them. Now every
thin ledge carries a hazard on the face that is NOT played (one in the middle, or one near each end on a ledge of 6+ columns):
hanging spikes under a ledge rolled on top, spikes on a ledge rolled under. `node tools/gencheck.js ball --seeds 24` flags a
played ledge with no hazard on the other face (`ambig`): easy 17% -> 0%, hard 21% -> 0%, no new deaths or other flags.


## Wave shapes (2026-11-29)

Evgeni: "all wave sections suffer from major gameplay issues and transitions into them. all very basic, no wave shapes almost
just open space." Measured with `tools/wavestudy.js` along the replayed flight, column by column:

| | room p50 (rows) | open share | slope-lined | spike-lined | inputs/s |
|---|---|---|---|---|---|
| RobTop mains 7-9 stars | 5 | 0.24 | 0.76 | 0.65 | 2.8 |
| RobTop mains 10 stars | 3 | 0.17 | 0.92 | 0.28 | 3.9 |
| ours before (easy / normal / hard / harder) | 6 / 5 / 5 / 4 | 0.51 / 0.32 / 0.40 / 0.23 | ~0.55 | 0.01-0.05 | |
| ours now | 5 / 4 / 3.4 / 3 | 0.25 / 0.22 / 0.16 / 0.14 | ~0.8 | 0.15 / 0.21 / 0.30 / 0.24 | 1.8 / 2.0 / 2.9 / 3.7 |

How (sectiongen `hugWave`, after the planned flight is fitted): for every column edge the flight's lowest / highest y, a
clearance by tier (1.3 rows easy down to 0.4 at the top), then 45-degree envelopes so floor and roof are slopes the wave can
follow; column 0 keeps its floor (the player starts resting on it), portals / D / band movers stay. Flats the flight passes
clear of get a spike, full where it passes 18+ over the tip, else a small one of the tier's size (0.4 / 0.5 / 0.6, z.offsets).
Wave entries get D blocks from typebuild `waveArm`. `GDLM_WAVEHUG=0` (or `hug: false`) = the old open tunnel. gencheck
`openwave` flags a piece that is still open. Open: the flight itself rides low in tall pieces (gencheck `sunk`, before and
after) and the hard tiers are `busy` on some seeds (before and after).

## Cube press rate by tier (2026-11-29, the tower thread)

"The cube section generators top out at about 1 press per second at any tier ... make press rate scale with tier, measured
against the main levels' cube press rates." The rhythm was a gap from press to press, and the jump's own air time (~0.43 s,
~4.5 columns) swallowed it from normal up, so every tier ran at the floor `land + 0.6`. Now it is counted from the
LANDING (`cubeAfter` in tools/sectiongen.js): 0.4 s x e^(-1.6 d) x the generation's style (0.7-1.2), a rest one click in 8
at easy, 1 in 30 at extreme. Presses a second over a 60-column piece, 6 seeds (before -> after):

| type | easy | normal | hard | harder | insane | extreme |
|---|---|---|---|---|---|---|
| opencube | 0.89 -> 0.89 | -> 1.24 | -> 1.44 | -> 1.59 | -> 1.59 | 1.53 -> 1.59 |
| hanging | 1.04 -> 0.89 | -> 1.21 | -> 1.41 | -> 1.44 | -> 1.44 | 1.41 -> 1.44 |
| entrance | 0.69 -> 0.81 | -> 1.10 | -> 1.30 | -> 1.50 | -> 1.53 | 1.21 -> 1.56 |
| staircase | 1.33 -> 1.24 | -> 1.33 | -> 1.15 | -> 1.44 | -> 1.24 | 0.92 -> 1.21 |
| closecube | 0.72 (kept) | 0.84 | 0.95 | 0.87 | 0.87 | 0.87 |

References: the mains' cube pieces 1.35-1.65 presses/s (knowledge/lego.json), their intense cube stretches 2.1-2.5 (with
orbs, knowledge/mains/moments.json), rated bricks' median 1.8-2.15. Pure jumps cap near 1.9/s (one arc + a tick); above
that a type needs orbs or pads in the air (open).

- Staircase: the walk that beats a held button shrinks from 1.7-2.5 columns at hard to 1.25-1.7 at extreme; going down,
  the wait for a walk-off comes 70% -> 45% of the time. Its hard dip (1.15) is that walk starting at hard.
- Closecube is unchanged: no jump may cross a gravity flip, so ~1 s around each portal has no press. Moving the portal to
  the last landing took it to 1.21/s but let a held button ride every piece (gencheck heldride 25% -> 100%), so it was
  backed out. Open: another way past its portals.
- The cost: a press right after each landing is close to the held rhythm. gencheck heldride from hard up (before -> after,
  8 seeds a tier): entrance 13-75% -> 50-100%, opencube 50-75% -> 50-100%, hanging and staircase about the same. Tried and
  not enough: a gap past the last window's early side (hanging / staircase, `holdGapOf`), a hold-clears candidate scored
  last, a 1.6-column minimum in the entrance. Open: obstacles placed where a held jump lands (the entrance's heldLands
  idea) in every cube type.
- gencheck `slowcube`: a cube piece under its tier's floor (`CUBE_CPS`: easy 0.7, normal 0.9, hard 1.05, harder 1.2,
  insane 1.25, extreme 1.3). Today it flags closecube at hard up and a few staircase pieces.

## Upside down (opts.ud)

Evgeni 2026-11-30: "im missing some more reverse play though". `SG.make(type, {ud: true})` on a ship or wave type builds the piece, mirrors it top to bottom (spikes, slopes, G/N swapped) and puts a lead in front: a G gate on the lowest 6 rows (a 12-row stretched G did not fire in the sim), an N gate at the end; the wave lead leaves its floor open (GD ground: no slide death), is H + 4 columns (45 degree climb) and has a band mover A on its line so the band follows. Planned replays: fly 6/6, my-mwz1s7po 6/6, wave 8/8 clear. A ufo flies upside down by GEN.flappy `reverse`. songplan sets `ud` on every 2nd flying section; typebuild passes it.

## Corridor ends (2026-11-30)

Evgeni: "the point of the generation that we start and end in a small corridor of any height (we can force the start at
least), and even the ending if we just spam generations". `SG.make(type, {corridor: true | {len, gap, tries}})`:
- **start, forced**: `len` columns (4, ~0.4 s at 1x) of a lane `gap` rows tall (cube / robot 4, ball / spider / ship / ufo /
  swing 3, wave 5 with D-block walls) at the piece's own start height, floor under it, roof over it; presses shifted.
- **end, found**: seeds are made (up to `tries`, 16) until one's last `len` columns are a clear lane over one floor with the
  replayed route level in it; its roof is added. Ground types (cube, ball, spider, robot) find one on the first seed nearly
  always. Flying types almost never fly level at the end (wave 0/4, swing 0/4, ship 1/4), so the lane is added after the
  piece at the route's exit height and the plan checked again (`end.added`).
- `z.corridors = {start: {row, gap, len}, end: {row, gap, len, added?}}`. Sweep: 15 types x 4 seeds, all clear, all with
  both lanes, 0.1-1.1 s a piece. Test `node tests/corridor.js`. Typebuild's side (joining two lanes with no re-solve across
  the seam) is the ThroughHell thread's.

## Blockers against spam and hold (2026-11-30)

Evgeni: "in many cases people put a "blocker" to a jump, to avoid just somebody clicking too much. or holding in some cases.
thats an "increase" in difficulty in many places, we are not doing almost any of those ( they are there but by accident
usually )". `make(type, {blockers: share})`: for that share of press gaps (2.5+ columns), the wrong ways are played -- an
extra tap a quarter, half and three quarters in (a tap in the air changes nothing and does not count), and the press held
to just before the next one. Where one gets through (or dies only later, from the next press landing in the air), a hazard
goes on its path at least 1.2 rows off the plan's (a spike on a floor, a hanging one under a roof, else a saw), kept only
when the plan still clears and the wrong way now dies inside the gap. `z.blockers` lists them. typebuild asks by tier
(BLOCK_SHARE: easy 0, normal 0.15, hard 0.3, harder 0.45, insane 0.6, extreme 0.7).

Measured with `node tools/blockers.js gen <type> --seeds 3` (tier hard, 48 columns, share 0.5; spam blocked / hold blocked
/ both, off -> on): closecube 22 -> 67% / 22 -> 67% / 11 -> 56%; opencube 20 -> 67% / 7 -> 47% / 0 -> 47%; ball spam
27 -> 73%; fly hold 81 -> 94% (a ship's spammed tap barely moves it, so spam rarely gets one); stairpath already blocks
all spam. ThroughHell short (v5): spam blocked in 30% of 54 gaps, holds 83%.

## Release windows (2026-11-30)

Evgeni: "its a "known" difficulty spike if you click and have to release not to jump again. for example from a blue orb. if
the blue orb is close to the ground its sometimes really really hard". The release window of a press = how long it may stay
down before the run changes (a held cube jumps again on landing, a held flip flips again): `tools/releasewin.js` moves each
release later in 33 ms steps until the run dies; sectiongen `releaseWin` does the same on a piece (halving, 0.25 column).
Measured: every level in levels/ has none under 167 ms (most 240-500 ms); generated pieces at harder none under 214 ms --
we never made this spike. `make("my-mwz2haf0", {quickFlip: p})`: after a blue / green orb, with chance p, the flipped cube
lands on a platform a row or two on, a column after the orb. 6 seeds at harder: 5 quick flips, 2 windows of 87 and 124 ms
(0 without); the other 3 stay open (holding there harms nothing) -- the next step is a blocker on the held re-jump.
typebuild asks QUICK_FLIP by tier (hard 0.25, harder 0.45, insane 0.6, extreme 0.75); easy / normal have no blue orbs.


## Reaction after portals, and a timed ball (2026-11-30)

Evgeni on ThroughHell (short Hellgate): "i kinda like the staircase difficulty / its harder than other a lot because of quick
reaction after portal swaps we need to do, compared to inputs after portals in other places. / the ball is too free, like no
timings almost at all".

- **Reaction after a portal** (`tools/portalreact.js`): per press, the ms from the last portal switch to the end of its window
  (a window that opens before the portal needs no reaction). `gen` at hard, 3 pieces each: the stair path (my-mwz1637w) has 4
  presses at 371-404 ms after its gravity portals; staircase, entrance, opencube, ball portals, flappy, spider: none under
  600 ms. lib/difficulty.js already cut a window closing under SETTLE (300 ms) after a switch, so the stair path's flips cost
  nothing extra; v2 now has a REACT term (REACT_MS 600, REACT_PEN 0.1, a prior) and `portalreact.js mains` fits it on the PC
  (v2 per setting vs his ranking, Spearman -> knowledge/mains/react.json). The stair path keeps its flips: he likes them.
- **A timed ball** (sectiongen `rollers`, `tight` 0 at easy, 0.35 at normal, 1 at harder (was 0 up to normal: at normal the median window was 392 ms against 250, now 313), `o.ballTight`): the ball's windows were 300-500
  ms at hard because a surface ran on past its press with no end (a late flip rolled off the edge and still landed) and the
  band edge before a landing was bare (an early flip landed there). Now every surface ends in a spike, the band edge right
  before a landing carries spikes, the flip window narrows a quarter. Median window (tools/balltime.js, the player's window,
  4 seeds): hard 371 -> 283 ms, harder 313 -> 254, insane 258 -> 196; with typebuild's timing knob (on the chosen seed) hard
  233, harder 183, insane 138 (targets 200 / 160 / 125). gencheck ball / ball portals at harder: no new flags.
- **Faster at higher tiers:** the roll between flips is divided by `rollFast` (1 + 0.6 tight, + 0.5 per tier step past
  harder): planned presses a second inside a 64-column piece (10 seeds) normal 1.28 (as before), hard 1.36 -> 1.46, harder
  1.38 -> 1.59, insane 1.40 -> 1.62 (the official ball moves 3.3 legs a second against our generated 1.65, dwell 0.26 vs 0.6:
  knowledge/move_study.json). More flips made "no big flip" pieces show (gencheck nobigflip 38%), so a timed ball takes a
  big flip after 3 without one (nobigflip 0 at harder / insane, 8 seeds).
- **Open:** the mains' own ball press rate (PC) to set rollFast against; "loose" stays at insane before the build's timing knob.

## Cube press rate (2026-11-30)

Evgeni: "man those cube sections are so bad with so little cps compared to some other modes". Measured with `tools/gencps.js`
(4 seeds, 60 columns = 5.8 s a piece, presses + releases for flying modes, presses for the rest):

| tier | opencube | staircase | closecube | hanging | flappy | ball | ship (inputs) | wave (inputs) |
|---|---|---|---|---|---|---|---|---|
| normal | 1.21 | 1.25 | 0.82 | 1.17 | 1.73 | 1.17 | 3.03 | 2.16 |
| hard | 1.43 | 1.08 | 0.95 | 1.43 | 1.77 | 1.34 | 3.12 | 3.38 |
| insane | 1.56 | 0.95 | 0.95 | 1.56 | 1.95 | 1.51 | 3.38 | 4.67 |

The rate BETWEEN a cube piece's clicks was already ~1.9-2.1/s at hard up (median gap 0.53-0.58 s; a jump's own air time
is ~0.43 s, the ceiling without orbs). What dragged it down: 1.3-3.2 s of each 5.8 s piece with no press at all -- the
first click 4-6 columns in, opencube stopping 8-11 columns before its end. Now (`cubeLead` in tools/sectiongen.js) the first
click comes 2-3 columns in (opencube, closecube, hanging, my-mwz7nxue; the join gives its own 0.25 s calm) and opencube
plays on to 5 columns from its end. After: opencube 1.30 / 1.60 / 1.73 (normal / hard / insane), hanging 1.17 / 1.43 /
1.56, my-mwz7nxue 1.60 / 1.82 / 1.99 (those two not measured before). gencheck over 60 opencube seeds at hard: outside 37% -> 48%,
heldride 42% -> 47% (within the seed noise of a reshuffle, watched). Open: staircase (its gravity settles; the early lead
made it holdable, so it keeps the old one) and closecube (~0.9/s, bounded by its portal pairs), and going past ~2/s needs
mid-air orbs that ADD a press (withOrbs replaces the next ground jump, so it keeps the rate).

- Stair path (my-mwz1637w) at 2x, tier harder (GDLM 99, 2026-11-30): 8 of 9 seeds die on their planned replay and the 9th found no way in the join check (solver stuck at block 343 for 10+ min); opencube at 2x built in 2 min. Use opencube / closecube for 2x cube drops until the stair path is fixed at 2x.
**The door contract (TowerOfSkill v15, 2026-11-30).** A floor = a layout between a fixed entrance (the room's floor) and the door at its far end; its brief depends only on its plan, its slot's song part and `plan.seed`, so `towerlab.js --reroll k:n` / `--layouts` regenerate one slot and the others come from the cache. A one-floor swap on the 2-floor Glorious Morning 2 tower: 3.4 min for the whole build (lives, deco, checks included). Reordering floors regenerates both (each layout is synced to its slot's song part). `--out <file>` writes a trial beside the real level.

## Orb clicks in every generator (2026-12-02)

Evgeni: "the no orb play is really felt"; "orbs have a lot of veriaty in general. the pure orb cube is just 1 only orb
gameplay. in general any click could be orb, or a click in the air for some kind of orb"; "we can start with yellow and then
blue". Measured first: rated 2.0-2.1 levels have 25 / 28 / 54 / 69 orbs + pads a minute at Easy / Normal / Hard / Harder
(knowledge/levels/variety.md); Clubstep GDWB and GDLM 101 had 0.

`tools/sectiongen.js` `orbClicks` runs in `make()` after a piece's plan clears, when `opts.orbs` > 0 (orb clicks asked per 10
columns; `opts.orbKinds`, default `["Y"]`). It walks the planned presses and tries an orb on the path between one press and
the next (the top of the arc, its far side, the middle) with a tap there; a hold over it is split (let go a little before,
pressed again at the orb). The later presses stay, or the next tap goes (the orb carries it), or the next press is re-timed
by up to 1.5 columns. An orb is kept only when: the plan clears, the run stays on the map, the orb is in the open, the piece
leaves at its old height (the join contract), the plan with the orb tap left out dies, and the same presses with the orb
gone die (a free orb, or a tap that only re-times a ground jump, is not kept). typebuild asks `ORB_RATE` by tier (0.2 easy
to 0.6 insane; yellow only at easy, yellow + blue above). Lab: `node tools/orbclicklab.js [--tier T]` ->
levels/lab/gdlm_orb_clicks_lab.gdlvl with its planned presses. Test `node tests/orbclicks.js`.

What takes orbs today (60 columns, normal + hard, 3 seeds each, asked 0.6): spider 22 (blue), robot 16 (yellow), stair path 13,
closecube 11 (blue), staircase 9, ufo 5, ship 5. NONE yet: opencube, ball (both), wave, swing, the grounds ship -- an orb's
throw there lands the run on a spike the plan cannot re-time round; those need the orb in the generator's own plan (the orb
cube my-mwz2haf0 does it for its arcs). Cost: a piece takes ~0.1-0.5 s more.

**Every way must need the orb (2026-12-02, round 2).** Evgeni on the first lab: "you could just skip that orb, need to check
that cant skip an orb and path is blocked. seems like it generated the path below and then the orb so both paths are left";
the ball: "i could skip it and just reverse myself a bit later. need to block a later click here"; the ship: "if you could fly
there anyway and skip the yellow orb ... the normal flying path has to be somewhat blocked"; the good one: "this is ok, i must
hit it, and some timing". Measured: 17 of 17 of the first lab's orbs could be skipped by the solver (the plan-only check never
let it look for another way). Now `orbClicks` `mustHit`: the solver (layoutcheck `check`, no plan) on the piece with the orb
taken out; while it clears, a hazard goes where its route leaves the orb's path near the orb (a spike on a surface, a saw or a
short saw wall in the air), kept only while the orb plan still clears and leaves the same way; at most 8 hazards and 7 rounds
an orb, else no orb there; 6 s of skip solves a piece at most (`GDLM_ORB_MS`; a robot's solve takes ~25 s). `GDLM_ORB_LOOSE=1`
= the old plan-only check. `tests/orbclicks.js` re-solves every non-robot orb without it.

**Orbs per mode** (the same notes, 5.80 s in the ufo: "this orb does nothing. in the ufo orbs work in order to - not do the
full ufo jump, maybe red or spider orb, or blue that reverses"): an orb must change the move, not repeat the mode's own tap
(`ORB_MENU`): in the ufo a yellow becomes a red (a bigger throw); blue stays. No spider orb yet (it has no map letter).

What it costs: far fewer orbs. 48 columns, normal, seeds 1-2, asked 0.6: spider 1-3 a piece (blue, 4-7 hazards each), closecube
1 (blue, 10-12 hazards: a spike floor under the throw), staircase 0-1, robot 1-2 (5-12 hazards); stair path, ufo and ship NONE
(the open ship / ufo find a new way round every saw wall; the maze cube's other way stays within a row of the orb's). So in the
open modes an orb has to be part of the generator's own plan -- a climb or a gap no tap of the mode can do -- not added after.
That is the next step (gen issues g057-g060).

Next (Evgeni 2026-12-02, queued after the orbs): MINI as a modifier like a speed change, not a mode -- most layouts still play
in mini, harder (the wave's pattern may differ); a knob on the existing generators with a tier step and sim checks.

## Click by click (tools/stepgen.js, 2026-12-08)
**A gravity portal has a click of its own** (g216, 2026-12-22, "too many portals that just replace a click. it doesnt have to replace
the click"): `portalAdd` hangs the portal in the air of a jump or flip the player presses anyway; the free ones (a fall into a
portal) stay under 1 in 5 of a part's flips (tools/playnotes.js FREE FLIP). Pieces start with a click right after the entry and end
close to the last one (g217, `ENDC`, `UPC`).

**The default in builds since 2026-12-12** (Evgeni: "yes lets try the new generators, they were better a bit"): typebuild gives a
cube / ball / robot / spider section with no type in the brief its step type (`STEP_TYPES` in tools/typebuild.js); flying modes and
the upside-down cube keep the old types; `brief.clickByClick: false` = off. Its pieces hang the sky spikes from a roof row
(g157). Open: step seeds come out under the tier asked in typebuild (g156).

Evgeni (2026-12-08, with a sketch): "we don't build the full layout of a section. We actually build click by click ... we are in a
platform of the cube. So this is like the basic play of the section, and we jump. Then we have another jump ... we now have options
what to choose to do our jump. We can choose a yellow orb ... a blue orb ... and we continue in reverse mode or just another jump ...
we get the continuation of our section either shifted or reversed and shifted up or down." Also: portals "along the way, even without
a click"; the option odds are a balance knob ("how wacky it gets depends on the probabilities"); aesthetics (symmetry, repeats) built
into the patterns; patching after only for timings and secret ways. Scope: non-flying modes first.

Today's generators plan a whole motif and then fit things in (orbs and most gravity are post-passes: `orbClicks`, `gravPairs`).
`GEN.stepcube` instead keeps a state (column, platform height, gravity) and at each click slot (beat, tier pace) draws an action:

| action | what | clicks |
|---|---|---|
| spike | a jump over 1-3 spikes on the platform (the base play) | 1 |
| up / down | a jump onto a platform 1-2 rows up / over a pit 0-3 rows down | 1 |
| orb | walk off the edge, a yellow orb met in the air past it, land 0-3 rows up (rare: Evgeni 2026-12-08 "yellow orbs mostly on the air") | 1 |
| jorb | a jump, then a yellow orb in the air, land 1-4 rows up | 2 |
| flip / jflip | the same with a blue orb: the section goes on upside down on a ceiling (jflip, in the air, the likelier) | 1 / 2 |
| portal | a gravity portal (G / N) in the jump's arc: no click of its own | 1 |
| fall | the platform walks off 1-2 rows down between clicks | 0 |

Each is placed by the real physics on the piece so far (everything not yet built is a spike pit both ways): the landing platform
under the real arc, the orb where the cube really is at the press; kept only if the press clears, the press moved by the tier's
window (DELTA, 0.5 -> 0.25 columns each side) still lands, and the run without any one of its presses dies. Odds `MENU` by tier,
gravity actions times GRAV(d) (none at easy, few at normal), a repeat of the last action (same sizes) 35% for motifs, at most 3 alike,
the way back from upside down weighted up the longer it lasts, upright by the end. Platforms over 4 rows float as 3-row slabs.

First numbers (cloud, 64 columns, 6 seeds each): normal / hard / insane 6 / 6 clear each, 1-2 s a piece. make() then forces and
adds blockers as for any piece; orbClicks, hazPattern and udCeiling are skipped (`r.steps`). Open: ball / robot / spider in the same
mode (flip = the ball's click), tier calibration (no tier_calib row yet), symmetry beyond repeats.

**The section designer's knobs and a longer layout** (Evgeni 2026-12-08: "we dont need to hit every beat of the plan exactly, that and
the features of the layout should be somewhat controllable by the section designer"). `o.design` = {menu: {action: weight x},
beat: share of clicks snapped to the beat (default 0.6), repeat, fall, pace, grav}; `o.segments` = [{to, tier, name, design}]
changes tier and design along ONE piece (no joins). `stepgen.PLANS.long` (intro normal on the beat -> orb run hard -> reversed
harder -> drop insane), `node tools/stepgen.js long [--seed N] [--cols 400]`: 38 s, 67 clicks, clears, 1-2 min to build (every
check replays from the start: the next speed-up).

**Orb timing: buffer and aim** (Evgeni 2026-12-08: "if you can jump into the orb pretty much wherever and click pretty much wherever
(or buffer) its pretty easy. Anytime you cannot just buffer an orb its a difficulty spike"). Measured by `tools/stepwin.js` (every
click's window, SKIP / SPAM, per orb BUFFER = a click held from early takes it, aim = the jump's window into it with the orb
buffered). First long layout: yellow orbs all bufferable with 170-320 ms aims, blue never bufferable (by accident). Now planned per
orb (`shapeOrb`): a share by tier must NOT be bufferable (0 easy, 15% normal, 35% hard, 55% harder, 70% insane; designer
`design.noBuffer`), the rest must be (an accidental no-buffer orb is thrown); at hard+ an orb whose jump-in window is over 1.6x the
tier's WINDOW_MS is thrown (`design.aim`, `design.aimSlack`); small saws ('s') go where a buffered / off-aim run passes and the
planned run (+-delta) does not. Long layout after: 6 of 11 orbs not bufferable, aims 140-280 ms past the intro. Open: saws rarely
separate runs closer than a row (aim stays loose where the arcs nearly coincide); SPAM still clears on ~15% of clicks.

**Exact inputs: scripts, counts, motifs** (Evgeni 2026-12-08: "lets say we want 3 blue orbs in a row ... or 8 reverse portals. or long
patterns here short here"). A segment's design takes `script: [action, ...]` (tried first at each click; a click that can't take it
waits a column instead of placing a filler, so the script lands in a row; given up after 8 columns and reported), `counts:
{action: n}` (weighted up by how many are left for the room left, never once n is reached; a gravity count overrides the tier's
gravity weight) and `motif: [min, max]` (each action repeats as a run of min..max; a repeat that can't be placed waits up to 4
columns). The result's `asked` lists per segment what was asked and placed. `node tools/stepgen.js long --plan exact` (PLANS.exact:
3 blue orbs in a row, 8 reverse portals, runs of 4-6, no repeats), 480 cols ~2-3.5 min: seeds 2 and 3 hit the script and the count
exactly; long runs come out 4 and 6 with 1-2 click breaks where the shape couldn't repeat; the way back upright after an even
portal count is one more portal in the next part.

**Orb chains** (Evgeni 2026-12-08: "3 orb clicks in a row without landing ... we could chain orbs and portals without resetting to
the gameplay ... such sequences are probably cool according to the vibe"): action `chain` = a jump, then 2-4 links in the air (Y
yellow orb, B blue orb, G a gravity portal on the way, no click), each orb placed where the run is 1.2-2.2 columns after the last
link, then one landing under the last arc; every click checked like any other (needed, +-delta still lands). Script one exactly as
`"chain:YBG"`, or draw them (MENU chain, links by tier: 2 at hard, up to 4 at insane+, blue / portal links by the gravity knob).
A count that falls behind (what is left needs 40%+ of the clicks left) now goes first and waits up to 3 columns, so counts land
exactly more often. PLANS.exact (560 cols, seed 2, ~4-7 min): chains YYY, YBG, BY as asked, 8 portals, 3 chains on an insane drop,
all clear; seed 3 got 0 of the drop's 3 drawn chains (drawn chains at insane often hit the band's top: open). A script of single
actions (jorb x3) can still lose the 3rd when no landing fits within 8 columns: a chain is the way to ask for clicks in a row.
Two chains in a row (YYY then YBG) often find no landing for the second where every press +-delta still lands (with hazards on
both sides a shifted blue orb flies into the ceiling row): open.

**Green orbs, ball and spider, speed** (Evgeni 2026-12-08: "we can add green orbs ... preferably not on the floor ... lets do next
modes ... a section of ball or spider with long swipes around the level or short swipes"; then "speed first that sounds like a
bug"). Green orb = map letter `E` (1022): cube actions `jgreen` (jump into it) and walk-off `green`, chain link `E`; the same AIR
rule as yellow. `GEN.stepball` / `GEN.stepspider` (= stepcube with `stepMode`, MENUS per mode): `swipe` = a click on the surface,
the old surface ends in a guard spike, the new one D rows away on the other side (the spider teleports: its new surface is under the
click column); `design.swipe: [min, max]` rows sets long or short swipes (PLANS.swipes: short [1,2], long [5,7], mixed with orbs). Open: walk-off orbs on the way in ball / spider (0 placed), robot.
Speed: every replay ran from column 0 (a piece cost O(columns^2)); lib/planreplay.js `resumeRun` now starts each replay from a kept
state left of the first changed column (same pieces, tests/stepgen.js "resume"). make() per piece, before -> after: stepcube 64 cols
4.0 / 4.6 / 1.6 -> 2.2 / 2.8 / 1.4 s (hard / insane / normal), 120 cols 12.9 / 7.2 / 5.3 -> 5.7 / 5.1 / 3.5 s, ball 80 cols 3.0 ->
2.7, spider 3.6 -> 3.1. Half of what is left is sectiongen's shared passes (free-click tightening via layoutcheck, closePrejumps,
unhold), which every generator runs; the old opencube is 0.3-1.7 s. Hazards on both sides of every gap (render, `oneSide` = old)
cut prejumps from portal / flip actions 4 -> 1 in 8 seeds. `GDLM_RESUME=0` = replays from column 0.

**Orbs in ball / spider, the robot** (Evgeni 2026-12-09 "go", after the swipe layouts). Walk-off orbs never cleared the AIR rule (the
edge was one column before the click: no fall yet), so none were placed in any mode: the edge now moves up to 5 columns earlier, or the
click later, until the fall is 1.2 rows. The ball's map is now its band (8 rows; spider 9): on 13 rows an upside-down ball rolled on the
band's invisible roof under bare hazards. Ball orbs are hit in the air on a swipe (`jorb` / `jflip` / `jgreen`: the first click flips
it, the orb on the way across). `GEN.steprobot`: the cube's spike / up / down with a HOLD per jump (0.4-2.5 columns, `design.hold`
[min, max]); the press, the whole hold +-delta and the release +-0.6 delta each still land, and a hold of 1+ column must matter (a tap
there does not land where it does). PLANS.robot: low hops, high jumps, a mix with orbs. Spider orbs stay rare (1-2 per 80 columns): its
surfaces start right after its landings and its floor is often row 0. Bug found on the way: a resumed run that inherited snapshots
from another map's run remapped their orbs with the wrong map's keys -- snapshots now keep their objects by key (`RESVERIFY=1` checks
every resumed run against a plain one).

**The UFO click by click** (Evgeni 2026-12-09, "balance the ship ufo wave and maybe add dashes": UFO first, as the closest to
the cube). `GEN.stepufo` (map = its 10-row band): spikes as the cube, and `hops`: 1-4 clicks in the air over a pit (spaced
1.3-2.4 columns: closer clicks stack like a hold, so one left out still made it), landing on a new platform. Every click is
needed by construction: the arc with each click left out is flown first, and a platform up stands above all of those arcs
(each meets its face); a level / lower one stands past where they come down (check() says). The "needed" test for the UFO:
a click left out must never land again (it may fly on a while: a UFO hop keeps it in the air). First 12 pieces (normal to
insane, 3 seeds): 30 hops, 56 spikes, 17 blue orbs, 29 s. PLANS.ufo: hops, hops + spikes faster, reversed with blue orbs.
Open: yellow orbs almost never pass (a plain hop at the orb's click lands as well), gravity portals after a jump neither (the
portal flips it anyway). Next: ship, wave, dash orbs.
**Verdict on the UFO click by click (Evgeni 2026-12-09, after seeing it): bad.** "You could fly a different path on the air.
These clicks are very cube like. Almost no ufo clicks or proper patterns. Just flying works so all this planning is useless.
The previous corridors or gates with gravity were better for flying for now." So click by click stays for the GROUNDED modes
(cube, ball, spider, robot); flying modes (UFO, ship, wave) keep their corridor / gate generators (fly, shipmoves, flappy, wave),
to be made more coherent later. `GEN.stepufo` stays in the code as a shelved experiment; no builder picks it.

**Dash orbs, click by click** (Evgeni 2026-12-09: "dashing has big skip potential just holding more. A dash is a forced hold
like some other gamemodes ... Dashes could in theory be angled ... a click and release timing. And similar to orbs, there is a
preparation somewhere before. So in theory these have 3 separate timings ... Dashes can be skipped a lot of times, like orbs").
The cube's `dash` action: a jump (the preparation), the dash orb 1.2+ rows up in the air, pressed and HELD along its line, the
release, a landing. Map letters: `Q` flat, `↗` / `↘` the orb turned -45 / 45 degrees (lib/planreplay.js, designthemes sampleOf).
All three timings keep their window (check(): each press +-delta, the release +-0.6 delta); a 0.15-column tap must not land;
the jump and the dash press are each needed (without either it falls into the pit). Against holding more (the skip): a small
saw on the line past the release (1.5-2.1 columns on a flat line, 1.1-1.3 on one rising away from the fall); a line going the
way the cube falls has no saw (the released cube stays by it) and its platform is placed so the late holder meets its face.
Then a release a column late or a column early must not land. Angles by tier: flat only under hard, +-45 from hard
(`design.dashRot`, `design.dashLen`); an angled dash may land 2 rows higher than a jump's platform. MENU `dash` [0.1, 0.8];
PLANS.dash: flat, then up / down, then mixed. First sweep: default menus 8 dashes in 12 pieces (harder / insane, all flat);
with the dash menu up, 2-4 a piece, angled ones too. Open: no pink (gravity) dash orb yet; a dash into another orb (chains).

**A jump instead of a walk-off orb** (Evgeni 2026-12-09 mark on the robot layout, 21.3 s: "This is easily skippable with a jump.
A robot is decent at aiming so it will always prefer a jump over the orb in something like this. Especially if the orb is low
and you need no jump to get it"). The family: any walk-off orb (yellow, blue, green; cube and robot; ball / spider swipe from
the surface the same way) whose landing a jump from the platform also reaches. stepgen's shapeOrb now flies those jumps
(takeoffs 0.3-2.6 columns before the edge; the robot with holds of 0.15 / 0.8 / 1.6 / 2.5 columns): each must not land where the
plan does -- a saw on its path, else hanging spikes over the end of the platform one row over the cube (it walks off under them,
any jump meets them: reads "walk off here"), else another landing (`design.jumpRound: false` = off). Sweep: robot walk-off orbs
kept as before (6 in 9 pieces); in one sample piece 2 of 5 needed a blocker against a landing jump. Dashes have the same check
built in (a tap, an early / late release must not land).

**No way without the orb, and portals in every ground mode (g197, 2026-12-21).** Evgeni marked two green ball orbs on Hellgate
1:34 v24 as redundant: dropping the press dies, but a ball taps a little earlier and again a little later and lands on the plan's
landing. stepgen now takes the orb out and flies lines of 0-2 plain taps; one that lands there gets a saw on its way, else another
landing is drawn (`design.orbNeed: false` = off). The whole level: `tools/orbneed.js <level> --all` (v24: 4 of 25 skippable). The
ball, spider and robot menus also draw `portal` (a gravity portal met on the way, no click), and `design.counts.portal: N` asks
for N in each piece. Section fields `gen` / `genB` (any sectiongen option, e.g. `{"reverseWave": true, "mini": true}` or
`{"gateKinds": ["grav","speed"]}`) and `tierB` pass a section's own knobs through typebuild.

**Ways round, closed on the finished piece (2026-12-24, `tools/closeways.js`).** The checks above run while a piece is being placed,
but later passes change it: the room made at a ball's way in took away the roof spikes that made its first orb needed (33 ways round
it on stepball hard seed 2). So `make()` asks the finished cube / ball / robot / spider piece once more: an orb a player can get past,
or a fall off the route that kills only 0.75 s later, gets one hazard on that way (the piece's own first, then a spike on a surface,
then a small saw), kept only while the plan clears, every change keeps its grace and no window gets under 60 ms or its own.
Measured on the four step types, hard and insane: 7 of 24 pieces had a way round, now none; same presses, same difficulty, same
time to make (1-5 s). `opts.closeWays: false` = off; `node tools/closeways.js` = the study. Open: `ball` insane seed 5 (orb at column
18), and a much freer search (LC.check with the orb out) still passes 2 of 82 orbs with three or more exact presses; left alone.

**Click by click: difficulty and speed, measured 2026-12-09** (tools/layoutstats.js `section`, 80 cols, seeds 1-3,
normal / hard / harder / insane; label on the blend scale). The step types are NOT in knowledge/tier_calib.json yet, so
the tier asked is used raw. Ball and spider land 1-2 tiers high (normal -> Harder/Insane, hard+ -> Demon as a level);
cube and robot land low and do not climb with the tier (cube Normal-Insane by seed, robot mostly Easy-Normal), with many
free clicks (cube harder/insane seed 2: 14 of 14 open, robot 8-9 of 10) because the timing knob is off in these runs.
Generation 1.7-3.0 s a piece (SG.make, hard); with the full checks 3-7 s, robot ~19 s (its hold windows). Calibrated the same
day: `node tools/tiercalib.js sweep --types stepcube,stepball,stepspider,steprobot` (tiercalib's keys now include the step
types; `--types`, `--window`), fit `--scale blend --write`. The timing knob changed nothing on cube / robot (their windows are
set by check(), not by an edge the knob moves), and both stopped getting harder past hard; stepgen now asks a share of the
actions to be TIGHT from hard up (the press moved by +-tightL must fail on one side: +-154 ms at hard .. +-67 ms at d 1.6;
`design.tight` = the share) and the pace keeps rising past d 1. Asked vs got on the blend scale (48 pieces, seeds 1-3, 80
cols): exact 11 -> 15, within one tier 32 -> 42. Ball / spider now land on or one off; cube is the weak one (normal / hard come
out easy, harder / insane split harder / easy by seed: the piece's difficulty swings with the seed more than with the tier),
robot is one low at harder / insane.

**Robot holds by tier, tried and reverted (2026-12-09).** Hold lengths per tier (easy 3 long, insane 9 incl. short) plus a
tight-release test from hard up (the release moved by +-0.6 tightL must fail on one side). The sweep (4 seeds) got harder but
far noisier: at d 0.7 two seeds scored 0.65-0.71 and two 4.9-5.0, at d 1.6 0.6 to 5.8. The fit then put harder at d 0.65,
and asked vs got fell from 2 exact / 11 within one to 0 / 5 of 12. Reverted. The robot's difficulty is set by the seed more
than the tier: a few presses decide a piece's cost (one very tight hold makes it Demon). Next before any per-tier hold
grain: cap each press's cost against the tier (tools/winspread.js outliers) so pieces of one tier cluster, then calibrate.

**One click never far harder than its tier (2026-12-09, Evgeni: cap it, "just for non ship and ufo").** stepgen's window floor
per press is now 0.75 x the tier's target window (sectiongen WINDOW_MS: 300 ms easy .. 100 extreme; the winspread outlier
line), orb / dash clicks 0.6 of that (a ball orb could not keep the full floor; orbs had vanished). Was a fixed +-48 .. +-24
ms. Re-calibrated (`tiercalib sweep --seeds 3 --types stepcube,stepball,stepspider,steprobot --d -0.5,...,1.6`, fit blend).
Asked vs got (48 pieces): exact 15 -> 18, within one 42 -> 43. Ball / spider cluster per tier (hard reads normal). Cube and
robot can no longer reach insane at all: their hardest (d 1.6) scores 1.35 / 1.1 against harder's 2.5 and insane's 5.5, so
harder = insane = d 1.6 for both, and cube still swings by seed. Their difficulty now has to come from density (clicks a
second, shorter holds), not from single tight clicks: the next step.

**How others rate difficulty, and the density step (2026-12-09).** Research (Evgeni: "videos and probably tools that give some
difficulty number"): GD has no formula -- RobTop's rating guide leaves difficulty to community votes then his own call
(robtopgames.com/files/GDRating.pdf); the demon lists (GDDL, AREDL, Pointercrate) place levels by votes / victors; no public tool
found that scores a level from its inputs. Rhythm games do it in code: osu's star rating gives each click a strain (distance
or precision over the time since the last click), lets strain decay over time, keeps the hardest stretches (top strains
weighted most) and joins the skills as sqrt(a^2 + b^2) (osu wiki "Star rating", ppy/osu difficulty calculators). Our v2 is that
kind of model already (timing cost + slips per press, per second). So with single clicks capped, cube / robot get their
difficulty from density: the pace keeps rising past d 1 (gap x 0.55 at 1.6), every action tight at the top (tightShare 1,
tightL >= 1.3 delta), robot tries short holds first from d 1. Ceiling at d 1.6 (median of 3): cube 1.24 -> 2.12, robot 1.1 ->
4.8 (insane target 5.5); re-fit. Asked vs got on cube / robot did not move (6 -> 7 exact, 19 -> 17 within one of 24): the seed
still decides more than the tier. Cube's clicks a second stay ~2 at every tier (a jump's airtime): its density needs air
clicks (orbs) or shorter hops. Next: make the generator steer toward a per-tier strain target as it builds (measure the
running cost, pick the next gap / action to hit it) instead of fixed knobs, so seeds of one tier land together.

**Difficulty steered while building: first try (2026-12-09).** Evgeni: "the difficulty should be accounted from the start".
stepgen now can measure each placed click's window as it is placed (the press moved early / late until the run dies,
binary search, releases too), price it Gaussian like v2 (SIGMA 25 ms) and steer the next action (tight + sooner under the
tier's target, loose + later over it): `design.strain: true`, z.strain = {rate, target, wins}. OFF by default: on 32 pieces
this cheap cost against v2's measured rate was 0.1x .. 50x (cube harder: ours 0.023, v2 0.003; robot normal: ours 0.0002, v2
0.010; ball: ours ~0 at 300 ms windows while v2 prices its flips, gravity and FLIP_DIST). The steering only works on v2's own
per-press cost: v2's human window (lib/windows.js: later presses re-planned, the earlier one free), MODE_K / REV_K /
FLIP_DIST, the gravity and slip terms, route bugs (windows under 17 ms cost nothing). Next: price each placed action with
lib/difficulty.js scoreV2 on the piece so far (measured cost unknown; v2 on a whole 80-column piece is 1-15 s today).

**Difficulty steered on v2's own price (2026-12-09, second try).** Each placed click is now priced with lib/difficulty.js itself
(tools/stepgen.js `measure`): after every commit the piece so far is replayed (lib/planreplay.js), and v2 measures the new presses plus
every earlier press whose look-ahead (MAX_SHIFT + 2 x HORIZON ticks) reaches the new geometry. The per-press v2 cost goes into
z.strain.price; steering (`design.strain: true`) reads that running cost a second. `design.strain: "measure"` prices without
steering. Study tool: `node tools/stepsteer.js [--types ...] [--d ...] [--seeds N] [--steer] [--perpress]`, which streams to
local/stepsteer/<label>.jsonl, the generator's price against v2 on the finished piece measured the way layoutstats measures it.
- **The price matches v2 once nothing changes the piece after the generator.** Two passes in sectiongen.make cut windows after it:
  hazGaps put a "beside the path" saw that took a walk-off orb 213 -> 50 ms, and the "no free clicks" tightening added up to 11
  hazards to a ball piece. Fixes: hazGaps keeps a hazard only when no press's player window drops under its own and 0.75 x the
  tier's target (every generator). The no-free-click rule is built into each step click as it is placed: half the tier's target
  either way must die on at least one side (both sides were too strict for hard cube pieces). sectiongen skips its pass for
  stepcube / stepball / steprobot. The spider still gets the pass: its swipes land wherever the next surface is, and with the rule
  built in it placed no piece at all from 1.3 up.
- Price against v2 on 48 pieces: 0.8-1.4x (geometric mean 1.16). Cube reads about 1.35x (the rate's time base is from its first
  click, not the whole stretch). Cost: 0.3-4 s a piece on top of 1-20 s, and robot 10-30 s (most of its generation time).
- **Steering on vs off (v2 rate / the tier's target, 2 seeds, raw d, calib off; local/stepsteer/steer1 + base1):**
  ball 0: 2.8 -> 1.0, 0.7: 2.8 -> 1.8, 1.3: 1.5 -> 1.4; spider 0: 2.3 -> 0.6, 0.7: 0.14 -> 1.0; cube 0.7: 0.34 -> 0.62.
  Cube and robot stay far under their targets from harder up, steered or not: cube 1.3 = 0.05, robot 1.3 = 0.07.
- **Why the cube / robot can't reach harder+: the per-click cap.** A click's window is floored at 0.75 x WINDOW_MS (160 ms at
  harder), which v2 prices at about 0.0017 a press (mostly the slip). Harder's target, 0.0297 a second, then needs about 17 presses
  a second. At a playable 2 a second, it needs windows of about 105 ms. The ball gets there through MODE_K, flips and gravity. This
  needs Evgeni's pick (asked 2026-12-09): let single clicks go tighter at harder+ (floor from v2), or keep the cap and price the
  cube / robot tiers on their own scale.
- Steering stays off by default until that pick, and tier_calib's step rows were not re-fitted.
- **His pick (2026-12-10): tighter clicks from Harder up.** stepgen `needMs()`: from d 1 the cube / robot floor is the window v2
  needs for the tier's target at the piece's pace (about 110 ms at harder, 90 at extreme, never under 45), `design.need: false` =
  off; the tight bound (`tightL`) follows it for ground clicks. Measured (tools/stepsteer.js `floor1`, steering on, 2 seeds): cube
  harder 0.49 / 0.12 x target, 1.3 0.10 / 0.03; robot harder 0.09 / 0.12 -- no better than before. The floor is a minimum, and the
  cube / robot actions (spike jumps, steps, hops at 1x) give windows of 150-300 ms by their shape: asking both sides bounded at
  ~125 ms left pieces with 2-3 clicks. So the floor is not the limit; the geometry is. Next lever: faster speed from harder up
  (a jump window in ms shrinks with speed, as the mains do it) or new narrow actions (asked 2026-12-10). The step rows of
  tier_calib stay as they are until cube / robot can reach the targets.
- **His pick (2026-12-10): both, faster speed and narrow actions.**
  - Speed: a cube / robot piece with no speed given runs at 2x from harder and 3x from extreme (by the tier as asked, `KD()`).
    Every replay and v2 price plays at that speed, and the piece returns `speedName` / `speed`. `design.speed: false` = 1x.
    o.speed / o.speedName from the caller (typebuild's feel) win.
  - Gravity and speed now go by the asked tier (`o.tier0`, sectiongen's `knobTier` -> `o.knobD`), not the calibrated d. The calibrated
    d of an easy cube was 0.6, which let gravity into easy pieces; it also sent a "harder" cube to 3x.
  - Measured (tools/stepsteer.js `spd2`, steering on, 2 seeds), v2 / target:
    - harder: cube 0.77 / 0.46, robot 0.91 / 0.75 (was about 0.1)
    - insane (1.3): cube 0.43 / 0.43, robot 0.25 / 0.39
    - extreme (1.6): cube 0.30 / 0.34, robot 0.18 / 0.25
    - Generation takes 2-30 s a piece.
  - Narrow action `gap`: two spike groups with a gap in which the jump lands, then a jump out. The jump out is a "follower" press,
    moved with the one before in the window checks (`pr.followers`), as a player reacts to the landing.
    - It is OFF by default (`design.menu.gap` turns it on). At 2x a 2-column gap can't be landed in: the arc comes down over the
      first spikes. 3-4 columns are loose (v2 0.001 a press), so with the gap on, pieces came out easier (`gap1` / `gap2`).
  - Open, next round:
    - insane / extreme are still at 0.2-0.45 of target.
    - A landing gap that is tight at speed: spikes A only near the gap, or a lower landing step.
    - Why the 3x cube places few clicks.
    - After that, re-fit tier_calib's step rows. Its stepcube map (easy 0.6 .. harder+ 1.6) is stale.
- **Round 3 (2026-12-10, "continue until it is more stable"): steering on, the tiers land on the build path.**
  - Spike runs sized from a measured table (stepgen `spikeTable(mode, speed, hold)`): for 1-6 spikes on flat ground (plus a
    trailing half / small spike) the first and last press that clear, found once per speed by bisection. The spike action picks
    the run whose window is nearest the tier's (0.85x of it when the steering says "harder"), and moves the press to its centre.
    2x: 1 spike 275 ms, 2 200, 3 120, 4 41; 3x: 1 278, 3 149, 4 87, 5 20. Before it the 3x cube threw nearly every spike "loose"
    (1-3 spikes are free at that speed) and placed few clicks. `design.spikeFit: false` = the old 1-3 random.
  - From harder (by the tier asked, `HI()`) a spike jump must be bounded on both sides (`TL2`, cube / robot), the fitted spike is
    weighted up while under target (`SPIKE_UP`), and the mean gap is never under 0.5 s (a cube's airtime + landing at any speed).
  - The price's time base (`PAD`, 16 columns; `STRAIN.t0` from the piece's start): the generator's price had been 1.37x v2 on the
    finished piece, now ~1.05-1.2x.
  - Steering is ON by default (`design.strain`; ufo and `GDLM_STEPSTEER=0` off), and its target is the tier ASKED, not the
    calibrated d (`design.targetBy: "d"` = the old way). A column where no action meets the steering's "tighter" is tried once
    more without that pull (`EASED`; a spider at insane+ placed 2 clicks and stopped). `design.easeRetry: false` = off.
  - The speed reaches the level: typebuild sets a step cube / robot section's speed to stepgen `tierSpeed(mode, tier)` when that
    is faster than the feel's (`brief.stepSpeed: false` = off), and tools/layoutstats.js passes it too. Both had passed 1x, which
    switched the speed off in every build and in the tiercalib sweep.
  - The step rows of knowledge/tier_calib.json are set by hand from **`tools/stepasked.js --around 0.3`** (the build path: tier by
    name, its speed and knobs, d swept round the row, 3 seeds; `--sum` prints x = got / target). tiercalib's own sweep picks the
    knob (and the speed) from d, so its step fit was 2x off; don't `fit --write` over them without rerunning stepasked.
  - Asked vs got at the new rows, x = v2 / target (geometric mean of 3 seeds; the spread by seed in brackets):
    - cube: normal 0.3-1.4 (a cliff between d 0.66 and 0.72; row 0.7), hard 0.6 (0.4-1.4), harder 0.7 (0.4-1.4), insane 1.0,
      extreme 0.7 (d at its top, 1.6)
    - ball: normal 1.0, hard 1.1, harder 0.5 (0.1-1.8), insane 0.95, extreme 1.1
    - spider: normal 1.0, hard 0.85, harder 1.0, insane 0.95 (0.5-1.8), extreme 1.0
    - robot: normal 1.0 (0.3-2.7), hard 0.7, harder 1.1, insane 1.2, extreme 1.0
  - Still open: the seed spread (one seed 0.4x, the next 1.4x at the same tier: a build's best-of-N evens it, a single piece
    does not); the extreme cube under target at d 1.6; the cube's normal cliff.

### Changes, pace and dashes inside a piece (2026-12-23, from knowledge/levels/play_flow.md)

171 real levels change gravity, size or speed about 3 times per 10 s INSIDE a section, breathe between calm and busy, move ball and
spider in short steps and leave dashes 200 ms+ of room. The click-by-click generator now does the same; every option is a `design` key:

| option | what it does | default |
|---|---|---|
| `dashSecs: [min, max]`, `dashLate` | how long a dash orb is held; how many seconds a late release still lands and makes the next click | 0.4 to 0.7 s, 0.2 s |
| `swipeLong`, `fall` | share of long ball / spider moves; chance to leave a surface while waiting instead of rolling flat | short moves of 1-3 rows, a longer one now and then |
| `size`, `speedIn`, `speedTo` | how many mini / speed stretches the piece gets (there and back, on the beat), and the speed's name | one mini stretch from Hard up in 6 s+, no speed stretch |
| `energy: [0..1, ...]`, `swell` | loudness along the piece: quiet = fewer clicks, longer moves, falls; loud = more clicks, shorter moves. From a song: `tools/songenergy.js` `of(key, t0, t1, n)` | 8-beat phrases that build up and rest, strength 1 |
| `speedAt` | where the speed stretch starts, 0..1 along the piece (the loud part of its music); a mini stretch moves out of its way | spread over the piece |
| `pads`, `rest` | ball / spider: chance a pad throws the player on in a gap with room; `rest: false` = a click is not pulled up to soon after a landing | 0.8 (less when loud), on |
| `pace` | clicks overall, 1 = the tier's | 1 (ball / spider 1.6) |

**Second verdict, same day** (Evgeni on the full Hellgate: stretches "with like one click", gravity portals "back and forth", "small
repetitions" missing). It overrides the table where they differ:

| option | what it does | default |
|---|---|---|
| `stretch: [min s, clicks]` | a mini or fast stretch lasts at least this, else the piece has none (a piece under ~8 s has none) | `[4.2, 5]` |
| `speedStay` | the fast stretch does not turn back: it runs on into the next section (`z.endSpeed`); typebuild asks for it when that section has this speed and is not a flying one | off |
| `udMin` | clicks played upside down before cube / robot may turn back; at most one there-and-back a piece; ball / spider meet a gravity portal at most every 5 s | 4 |
| `phrases: [{from, to, id}]` | the bars of the song inside the piece, in seconds; the same id = the same bar again, and its clicks come back with it (`phraseMax`, 2 times). From a song: `tools/songrepeat.js` `of(key, t0, t1)` | from the song, by typebuild |
| `bank: {id: clicks}` | what earlier sections of this mode played on those bars (`z.motifs`), so a pattern returns across the level too | filled by typebuild |

- **Clicks on the beat** (`design.beat`, 0.9 since 2026-12-23, was 0.6): share of clicks within 35 ms of a half beat, Hard, 4 seeds a mode:
  cube 63 -> 90%, robot 34 -> 88%, ball 45 -> 91%, spider 51 -> 86% (chance is 30%), clicks a piece the same but robot 8.8 -> 8.5 and
  spider 12.8 -> 10.8. A fitted spike jump now moves at most half a column (48 ms) to centre its run, either way.
- **The first click comes sooner**: a spider's 9.6 -> 4.4 columns after its portal at 1x (0.92 -> 0.42 s), a ball's 3.4-5.9 -> 4.4: the entry
  sweep up to the join's own roof (`rep.full`) had been cut to 3 rows by the short sweeps and never fitted. No drop before the first click.
  **Open**: 2 balls in 10 still end with 1.8 s of nothing; typebuild's seed score passes them over.
- **Loud and quiet survive the beat**: a ball / spider clicks every 2-3 half beats, so rounding ate the difference (loud half 1.3x / 1.07x
  the clicks of the quiet one); `loudLean` picks the half beat before in loud parts and the one after in quiet ones: 1.45x / 1.48x.
- **A stray tap right after the portal lives**: the entry sweep is tried with taps in the first 0.3 s, and `keepGrace` now covers the way in
  too (a filler spike 5 columns after the portal killed one). `node tools/gengrace.js stepcube steprobot stepball stepspider`: 0 of 48.
- A stretch that finds no way back before the piece ends is taken out and the piece made again (`noStretch`): it used to leave mini or at 2x
  into a join planned for the start state.
- `z.returned` = [clicks that came back, clicks that should]. Hard, 5 seeds a mode, six bars of which two to four return: ball 40 of 52,
  spider 40 of 58, robot 23 of 26, cube 12 of 28 (its jumps depend most on what stands before them). **Open**: cube.
- **Open**: a mini stretch never runs on across a section; the joins (lib/scenejoin.js) and the pieces' entries assume normal size.

- **A speed stretch keeps its presses in columns of the piece's start speed** (`clock: "base-speed"`); `z.timeOff` (seconds, negative) is how
  much sooner the piece ends, so whoever joins pieces on a song adds it to everything after.
- **Grace after a size change is kept to the end**: sectiongen's later passes (blockers, orb tests, gap filling) used to put a spike or
  a block back into the calm spot after a portal; `keepGrace` restores those cells last (`z.graceKept`, `z.graceLeft`).
- **A spider can only change when its next surface is clear of the portal**: things on the far surface (4+ rows away) no longer count as in the way.
- **Measured** (hard, bpm 130): 32 of 32 pieces with a size and a speed stretch clear and pass tools/gengrace.js; changes inside a piece
  0.9 to 4.6 per 10 s (was about 0; newer levels 3.0, mains 1.4). A loud half gets 1.7 to 2 times the clicks of a quiet half in ball and
  spider, 1.2 to 1.6 in cube and robot (96 columns, 6 seeds each, all clear).
- **typebuild gives every click-by-click section its music by itself** (2026-12-23): the loudness of its own bars as `energy`, and from Hard up,
  where it moves 0.2+ inside one section of 6 s+, a faster stretch in its loudest third (never two sections running). `brief.sectionMusic: false`, or a section's own
  `design.energy` / `speedIn`, choose otherwise; sections pinned from an older build keep the piece they had. Speed portals inside a piece (also a
  swing's or wave's gates) now count in the build's time line, so the next section still starts on the music. Costs almost no clicks (14 pieces a mode).
- **Ball / spider, second round** (2026-12-23): up to 3 falls or pad hops between clicks, a click soon after a landing, falls to the end of the
  piece. Flat share 60-80% -> 47-69%; clicks a second ball 1.35-1.6, spider 0.9-1.5 (real 1.45 / 1.7).
- **No click far tighter than its section, dashes in measure** (2026-12-23, after the flow lab played Normal where Hard was asked). In v2 one
  window of ~46 ms costs as much as 30 loose flips, so one tight click set the whole piece's difficulty. Now: a click whose human window falls
  under 0.7 x the tier's (`design.spikeCap`, 0 = off) is taken back and another drawn; the passes after the plan (orbs, blockers, blocks on a
  bare ride, the extra last click) must leave a click half the tier's window (`tapRoom()` / `tightens()` in sectiongen, make option `tapRoom`);
  a robot's letting go counts as a click; a dash is drawn a third as often while the piece is behind its target (`design.dashMore: true` = off),
  and the clicks that can be tight take up to 1.8 x their share then (`design.catchUp`).
  Got / asked, median of 5-6 seeds (Normal, Hard, Harder, Insane): ball 1.4, .9, .9, .6 (was 3.5, 2.4, 1.2); spider 1.1, .7, .8, .8 (was 3);
  cube .3, .7, .8, .7 (Hard was .5); robot .5, .3, .9, .6 (Harder was 1.7). **Open**: a Hard robot and a Normal cube still come out easy; the
  calibrated tier barely moves them, it is the choice of actions.
- **Open**: that is still flatter than real levels (20 to 35%). What is left is mostly the calm spot after a size change, a column or two after each
  landing and the two ends. `tools/stepflow.js` measures all of this.

## Smooth swing: curved walls and gates (tools/smoothfly.js, GEN.smoothswing, 2026-12-12)

Evgeni (2026-12-12, two sketches): "flying smooth structures, both corridors and 'gates' (where you can place reverse /
speeds). these are not made of regular blocks, but the hitboxes should be decent and the view smooth. those will be used for
swings (and maybe ufo / wave) as well." Sketch 1: a corridor whose roof and floor curve roughly together; sketch 2: gates, the
roof bulging down and the floor up round the portal.

- **The pieces**: GD's two slope shapes with real triangle hitboxes -- 1338 (45 degrees, one cell) and 1339 (2:1, two cells,
  `sure: false` in lib/objects.js: its exact hitbox in GD is not lab-checked yet). New map letters (lib/planreplay.js `SHALLOW`,
  tools/designthemes.js): floor rising `a b`, floor falling `c d`, roof falling `e f`, roof rising `g h` (the first letter is
  the 1339 object, the second its tail cell); speed portals `0 1 2 3 4` = 0.5x .. 4x (`SPEEDCH`). sectiongen's flip tables and
  `SOLID` know them; the layout player draws 1339 two cells wide.
- **Presses first, in the real physics**: the swing is flown tick by tick on a map of only the entry floor and the gate
  portals. A flip happens on a beat when there is one, as late as it can while the turn stays in a slowly meandering zone (the
  corridor's middle); out of the zone with the pull still outward = flip now.
- **Gates**: one per ~22-30 columns. A *gravity* gate is a click the level makes for you (portals are no-click path elements):
  in the 3 columns round its place it stands where the swing would have to flip anyway, so the portal turns it. A *speed* gate
  (or a plain pinch) gets one flip timed so the swing's turn (its top or bottom) lands on the gate, level there, so both walls
  can come in. The last gate puts gravity and speed back as they came in. Presses are base-speed time columns (as every
  `z.presses`), so speed portals inside the piece replay right.
- **Smooth walls, the default** (Evgeni 2026-12-12, after seeing the slope walls: "no, i want something better. I want the
  deco to look like the path, while some hazards behind the scenes match the hitboxes. so it looks like a smooth path instead
  of a block corridor"): each wall is a curve y(x) sampled every 5 units -- the flown path's envelope over a window minus the
  tier's margin, relaxed 600 rounds toward it (never past the hard limit = the envelope +-0.6 col minus the margin), so it
  never bends sharply (largest second difference ~1.3 units over 5). The LOOK is flat deco, `z.free` (off-grid objects, x / y
  in units from the piece's corner; lib/planreplay.js `freeCells`, layoutcheck specOf): per 10 units a skin square (211)
  turned to the curve, an upright column from the band's edge under it, a lit edge line and a dim inner line (channels 890
  fill / 891 edge / 892 line, `z.colours` -> spec `channels` -> the header). The HITBOX is hidden saws (1705, key 135) whose
  tops lie on the curve along its normal, every 18 units (scallop < 1.5 units): touching a wall kills. The grid keeps only
  the entry floor, the last column (the exit join reads it) and the portals. sectiongen's gateFill / hazPattern / hazGaps
  skip pieces with `free` (the walls are the hazards). `smooth: false` = the slope-block walls below. The layout player draws
  211 squares in their channel colour and hidden objects faintly (key H shows them).
- **Walls (grid, `smooth: false`)**: a dynamic program per wall over surface heights in half rows: flat, 2:1 (paired halves) or 45-degree steps, the
  slope changing one step at a time (flat -> 2:1 -> 45), hugging the flown path's envelope (window +-3 / 2 columns, margin by
  tier) and hard on it at the gates (margin `gm`, weight 10). Solid under the surface is plain blocks (the deco pass dresses
  them); at least one block row over the band's floor. Spikes only on flat wall stretches the path clears.
- **Numbers** (cloud, 2026-12-12): 30 / 30 pieces clear on their planned clicks, easy .. insane, 60 columns, 2-11 s each;
  80 columns normal 13-19 clicks. Test `node tests/smoothfly.js`.
- **Smooth numbers** (cloud, 2026-12-12): 32 / 32 clear, easy .. extreme, 60 columns, 9-35 s each; ~1530 deco pieces + ~200
  hidden saws per 64 columns (object budget: merge the upright columns if it matters). A press-less run dies on a saw at col ~4.
- **The roof stays under the band's own edge (2026-12-24).** The rounded roof stood 12-15 units over GD's unseen band roof, so a held
  button rode that edge past up to 22 presses. `curvedWalls` bends the roof into the edge (`yU`) everywhere but in the way in and round
  a size gate, where a wrong press needs the room to live. 4 seeds, 90 columns, presses that holding or letting go skips: normal 8 -> 0,
  harder 13 -> 0, insane 52 -> 15; same shape numbers (flybench) and same time to make. Test `node tests/flyslides.js`.
- **Closing slides (sectiongen `closeSlides`, all flying types)** counts the squares of what each slide skips, so cutting a long one in
  two is progress; a wave gets a small two-slope tooth in the slide's way (`toothMaps`); with no spot far enough from the route it looks a bit closer.
  shipmoves insane 11 -> 8, wave insane 48 -> 41. **Open:** the block wave at insane: after its mini / normal-size gates the room
  is open to the band's roof (a held wave must live half a second), and the plan taps there many times, so a hold skips 7-16 presses. It
  needs calmer legs in those rooms, not blockers; `motifwave`, the newer wave, has none.
- **Open (smooth)**: in GD, key 135 hiding a saw with its hitbox kept, 211 stretched with 128 / 129, and the z layers (24 / 25)
  are not lab-checked; the deco pass (structdeco / minimal) doesn't dress `free` walls yet (channels 890-892 only); the
  hitbox outline against the drawn edge in GD (a lab with hitboxes on).
- **Consistent corridors** (Evgeni 2026-12-12 on the smooth page: "very consistent corridors with the same heights or close"):
  curvedWalls `consistent` (default; `o.consistent: false` = the old envelope walls) puts both walls one fixed gap apart round
  a centre line (the path's middle smoothed over `centreWin` columns); the gap is what the path needs at 90% of the piece +
  the margin, and the hard limit bulges one wall out where a spot needs more. Swing: 3.3-3.8 rows off the gates.
- **Smooth ship** (`GEN.smoothship`, tools/smoothship.js; his notes: "more up down play in the ship", "more releases and
  more holds", "if the space is limited then we can zoom out a bit"): a target line of legs (climbs / dives of 1.5-6.5 rows at a
  tier slope, now and then a level leg), flown tick by tick (hold while the line ahead is above, a dwell before switching, so
  a climb is one long hold and a dive one long release); gates on level legs, portals where the flight crosses. The legs'
  span sets a ZOOM (0.75-1) put 1.5 columns before the ship portal with a camera offset 0 at the same x (zoomcentre leaves the
  pair alone), so GD's band is 10 / z rows; back to 1 at the end by the zoom alone (no camera offset there: it re-takes the band and
  threw the ship 60-100 units in one tick, 2026-12-24). Legs get shorter with the tier (1.35 + 0.9 x tier; `legs` sets it by hand). Corridor consistent, centre window 0.6-0.9 column (it follows
  each leg). Numbers (cloud, 80 columns): 15 / 15 clear easy .. extreme, 10-21 holds, longest 4-7.6 columns, up and down over
  4.4-9.3 rows, corridor 2.2-3.9 rows, 3-5 s a piece; test `node tests/smoothship.js`. Open: in GD, whether the band really is
  10 / z with the zoom eased in before the portal (lab GDLM 117, tools/smoothlab.js), the page version.
- **typebuild picks them first** (Evgeni 2026-12-12: "lets do the flying smooth thingy"): a ship section is smoothship, a swing
  section smoothswing; their off-grid walls (z.free) and channels go into the spec; brief `"smooth": false` or `GDLM_SMOOTH=0` =
  the block corridors. Test level briefs/116_smooth_flying.types.json.
- **Open**: the 1339 / hidden-saw hitboxes in GD (labs GDLM 117 / 118, tools/smoothlab.js); the deco pipeline (outline.js loops, structdeco) knows only 45-degree slopes
  (DECOART.md "Open: 2:1 slopes"); UFO / wave versions (the same walls round a flown wave / ufo path); the page (browser)
  version (node only: `o.pageSim` gives null).
- **Slack by tier (2026-12-21, g198):** every input may be 5 ticks early or late at easy, 2 at insane (was 2 everywhere, so an easy ship solved Harder). Measured at easy: v2 cost 0.0141 to 0.0074 a second; normal hardly changes. `o.roomAdd` adds rows but gave nothing more at easy.

## Flying that is fun: swing, wave and ship (2026-12-23)

Evgeni on the full Hellgate: "the swing is not swingy enough yet", "swing easier and there is also some double swing portal, one after the
other, super awkward and hard"; "in the wave ... we are sliding way too much ... there is no reason in a way to slide"; "the ship looks a bit
too open at many times ... it's lacking some variety"; "more holds/releases in ship/wave"; no loose saws and spikes in the air. All three
generators were changed, for every level. **Judge a change with `node tools/flybench.js`** (its `WANT` is the table below), never by one seed.

| | what it is made of | what a good piece measures (80 columns, 145 bpm, hard; medians of seeds 1-8) |
|---|---|---|
| `smoothswing` | phrases roll / hall / flutter / tunnel, structures to swing round, walls round the flown path | 1.7 clicks/s, 6.4 rows/s up and down, moves of 5.8 rows, 1.3% of imperfect players die at normal, 0.4% at hard |
| `motifwave` | a form such as ABAB or AABA whose letters are tube / stairs / peaks / teeth phrases, one open room or slide at most; legs of 1-3 half beats | 2.6 inputs/s, 9.8 rows/s, moves of 4.3 rows, flat 6-9% of the time, longest slide 0.25 s, 60 of 68 presses on a half beat |
| `smoothship` | phrases roll / spires / windows / tunnel, one of them comes back; two or three together are mini or faster, 2.4 s at least | 2.4 inputs/s, 4.8 rows/s, corridor 4-7 rows with structures in it, never an unmoving pipe |

- **Never the same phrase twice running** (`tools/flyphrases.js` `cut`), and something to go over or under in the middle that grows out of the floor or
  the roof: never a loose saw or spike in the air.
- **No gravity portals in a swing** unless asked (`gravGates: true`), and **one swing portal at a join** (lib/scenejoin.js `oneDoor`).
- **A slide needs a reason**: D tiles lie only on the wave's grace room, under the slide phrase's hanging block and on the way out. Every other floor kills.
- **Presses on the beat**: a climb and the dive after it add up to whole half beats. A leg cut by the band's top gives its rest to the dive.
- **An imperfect hand** (`lib/flyhand.js`): 60 ms late and off by some ms, it steers back to the route. A spot where most die is a wall in the wrong
  place, even where each press has a wide window. Two clicks nearer than ~0.1 s were such spots in the swing: they are not made any more. The hand
  must know gravity: one that aims at the route's height alone clicks during a right fall, and calls good swings deadly.
- **Best seeds** (80 columns, 145 bpm, hard): swing 1, 3, 4, 5, 8; ship 2, 3, 4, 5, 6; wave 1, 2, 3, 4, 5, 6, 8.
- **The way out of a wave is one more tap** (2026-12-24): it lands on whatever row is near and leaves 0.3 s later, no long dive to the lowest row. And a
  wave uses 5 rows or more of its height (`tools/wavemotif.js` `span`; before, only that last dive did).
- **Open**: a UFO made the same way.

**The way in (2026-12-23).** Ship, swing and wave start at the row they are asked for, 1 to 8-10 (`entry`), so a join has no drop to
make. Never row 0: that is GD's own ground, and the floor's hidden saws stood in the run-up there (every such piece died before its
portal). Checked in `node tests/flyphrases.js`.

**The way out, and flyer into flyer (2026-12-23).** The smooth SHIP's floor (`exitSnug`; not the swing's: its last climb needs that air, 94% of imperfect hands died) rises to 16 units under the flight over its last 6 columns
(`exitSnug: false` = off), and lib/scenejoin.js no longer slopes the floor between two flying sections: the join is as long as the
height the flyer has to change, the next floor one box in its last column. Ship -> swing was 11 columns, 1.6 s with nothing to press.

**The tier is mostly the room (2026-12-23, g153).** v2 prices a swing by the free height round it, not by its flips: the same flight
(seed 537) reads 2.9 with 30 units of air to its walls, 1.2 with 45, 0.7 with 60, 0.6 with 75. The air was about the same at every tier,
so every swing read Harder. `smoothfly.js` now gives 76 units at easy down to 30 at harder: easy 0.5, normal 0.6-0.8, hard 1.2-1.3,
harder 2.3 (blend targets .35, .78, 1.12, 2.5). The ship's median over 6 seeds is 0.9 at normal and 1.3 at hard, the wave's 0.4-0.9 and
0.7-1.0, so neither needs a row in knowledge/tier_calib.json (`tools/tiercalib.js sweep --types smoothship,smoothswing,motifwave`).

**Priced, not only flyable (2026-12-24).** The walls opened step by step till the tier's hand could fly them, which was nearly always the first and
tightest step, so ship and wave played alike at every tier. `tools/flyphrases.js` `priced(q)` now draws every width, prices its flight as v2 does, a
second, and takes the nearest to the tier's cost (`targetCost(d)`, the middle of each tier in knowledge/tier_calib.json) that the hand can fly. A corridor
over ~11 rows or past -14 of air pays extra (an empty hall). Faster stretches get more air (`smoothfly.js fastRoom`, `GDLM_FASTROOM=0` = off).
`byCost: false` = the old walk. Got / asked: swing .84-.99 at normal and hard, ship .78-1.36, wave .5-1.3. Test `node tests/tierfit.js`.

**The wave's beat and its seeds (2026-12-23).** typebuild hands a piece the beat as `beatCols` (columns a beat at that section's speed), not
as `bpm`. `motifwave` read `bpm` only, so every wave in a built level ran at 120 a minute whatever its song; a new generator with beats
takes both (tests/flyphrases.js "beatCols"). Its seeds also ended in the same piece: the best of 90 tries has one winner, and only a few
tries fit the length. Now it tries until 12 good ones fit and takes any of those near the best, a faster stretch is drawn per try, and no
slide may be the last phrase (the way out lies on the floor already). 6 of 6 normal seeds are good in tools/flybench.js.

**A wave with a clear path, and phrases that come back (2026-12-23).** Evgeni on the full Hellgate: "the path itself maybe is not so well
defined as usually you have in the waves", "it's not really clear where you can slide or not", "small repetitions ... where similar gameplays
reappears". A piece used to be five different ideas with flat rooms between them. Now (`tools/wavemotif.js` `FORMS`) it draws a form and flies
a returning letter with the same legs from the same height, so its walls repeat too (18-20 of 24 seeds have one). Both walls follow the
flight at one distance through a phrase. The two kinds with a flat floor and roof (`KEEP`: open, gates) come once in a long piece at
most, in 4 pieces of 10 and never first. A slide is planned in 3 of 10, and only there (and on the way in and out) do floors hold.
A faster stretch lasts 2.4 s (`FAST_S`), in pieces of 7.5 s or more. Phrase list with repeats: `z.phrases` {k, a, b, same}.

**Ship and swing: phrases that come back, changes that last (2026-12-23, g263).** Evgeni on the full Hellgate: "moving back and forth, gravity
portals are just really annoying", "the switch up between speeds and mini games ... is too short", "small repetitions ... where similar
gameplays reappears".
- **A phrase comes back** (A B A) with the same structures at the same turns, in 9 of 10 pieces of 100 columns, and is FLOWN like the first
  time: `tools/flyphrases.js` `echo` searches the switches on the song's beats that keep closest to the first flight's line. Measured (100
  columns, seeds 1-10): 0.58 rows away in the ship, 0.66 in the swing. Copying only the heights of the turns did not do it: 1.1 rows, where
  any two phrases are 1.0-1.3 apart, so nobody would have seen it. A phrase further than 1.1 / 1.2 rows off is not called a repeat.
- **A mini or faster stretch lasts 2.4 s**, over two or three phrases, at least one in a ship of 100+ columns. The portals stand where phrases
  start, so a phrase keeps one speed. **No gravity portals** in either unless asked (`gravGates`).
- A ship that keeps to one height (under 3.8 rows) is drawn again. Test: `node tests/flyphrases.js`.

**The path says when to click (2027-01-02).** Evgeni on GDLM 141: "a lot of spam ... just some forced way to make a path", while in Deadlocked and Theory of Everything "the path is much more defined". An input is the player's own rhythm
when over ~60% of the time between its neighbours is free; 41% of an easy swing's were.
- **Swing:** a flip every 64-90 ticks (was 20-38); sooner only where waiting would leave the band. **Ship:** 36-60 ticks between a hold and a release. Taps that only keep the player in the air decide nothing.
- **Wave:** each wall keeps close to the corner it makes (`legAir`: the wall's air as a share of the two legs that meet there, 0.3-0.39). Corridors under 0.62 rows fell back to the old wave.
- **But not only walls (same day, Evgeni on the new Hellgate: "you basically just fly in the middle and click a bit ... very repetitive"; "I like those transitioning orbs ... dashes, inside the flying, jumping into them"):**
  a clear corridor alone is rolling hills. From Hard up the ship and the swing have a `dash` phrase: an orb on the flight, held straight or aslant down a narrow shaft for 10-13 columns
  (`o.dashes` = its odds; 14-18 columns read as dead time and were never picked), and the ship's spires and windows stand in walls drawn further back so that there are things to fly round.
  typebuild marks a flying part down by 90 when it has neither a dash nor three structures. Pillars in the swing's halls (`o.pillars: 90`) are off: between them half the flips were the player's own.
- Harder = tighter walls at the input, not more inputs. Measured by `flybench` `own` (16% at most). `o.defined: 0` = the old pieces.

**Portals inside a flying part (2026-12-23).** A speed, size or gravity portal in a wide room could be flown past (g261). `tools/gatecatch.js`
puts hidden copies (key 135) above and below it up to the walls, and keeps them only while the route clears; tools/handround.js runs it on
every built level. Test `node tests/gatecatch.js`.

**What the demo's first build showed (2026-12-23, GDLM 130).** Three faults no single piece shows, all fixed where they are made:
- **A join that kills a tap.** At two mode changes a stray tap or letting go died within 0.5 s. typebuild answered with new seeds, and the
  last swing seed left 3 rows off its door, so the join grew to 20 columns and 2 s without a click. Now the join check runs
  `tools/gateopen.js` `fix()` on the built level first (a level roof, a fill block, kept only while the route clears; `brief.gateFill:
  false` = off): both gates open in 3 s, no new seed needed.
- **A wave that ends a level** came down on the run-on floor and died 0.1 s before the end. The forge's floor past the end carries D tiles.
- **Speed portals on a half beat.** The wave's faster stretch puts its two portals on the song's full beats when the flight allows it.
- **A swing seed that hardly swings** (3 of 6 at normal, under 5.2 rows a second up and down) is not made any more: the flight is asked for 5.3
  rows a second and a middle turn of 2.4 rows before its walls are built (`minSweep`), else the next draw. Normal, seeds 1-6: 6 of 6 good,
  the middle turn 3.0 -> 3.6 rows, the big ones 4.6 -> 5.8, clicks 2.2 -> 1.8 a second.

**Long pieces (2026-12-23, GDLM 130: 13 s of ship and 13 s of swing with no change, and mostly open air).** The bench judged 80 columns; a
section of a song is often 135. Judge both (`tools/flybench.js --cols 135`). What was wrong and what it is now:
- **Changes.** A long ship gets mini or faster stretches of 2.4 s+, about one per 65 columns, each over two or three phrases
  (mostly faster: a slower phrase reads as a wait). A long swing always gets one pair of speed gates.
- **Open air.** The walls stay clear of flights with one input 3 ticks early or late. Those flights ran on uncorrected to the end, so the
  further into a piece, the wider they spread and the wider the corridor: 65% of the time in 6.5+ free rows. Now a moved input's flight
  counts for 1.2 s (a hand corrects by then) and only a 1-tick shift counts to the end: 37%, no imperfect hand dies, strict windows 5+
  ticks (`tools/genedge.js`). 10-13 more units of air on each side keep the tier: v2 over target 0.6 before, 1.1-1.2 now.
- **Structures in what is left.** `flyphrases.js structures` `fill: 14`: a stretch over 14 columns with nothing in it gets a tower where the
  room is widest.
- **Size gates with room.** A wrong press right after a small or big gate inside the ship died on the wall 0.2 s in, in 10 of 10 long pieces
  (`tools/gengrace.js --cols 135`; the check had only seen the way in). The walls now bulge round what a held, a let-go and a tapped ship
  does for 0.54 s after each size gate, there only (`P.bulge` in smoothfly.js `curvedWalls`), and dip under the band's floor where the
  fall reaches it, so the ship slides instead of meeting the saws. 0 of 10 die; open air 37% -> 46% at normal, 22% -> 40% at hard.
- **No notch in a wave's floor or roof.** Two pillars either side of a turn stood 1-3 columns apart and left a slot in the top of the peak
  (GDLM 130 at 37 s): 95 of them in 36 waves. `wavemotif.js` now fills every such slot (`pits(rows)`, up to three wide, upright sides) where
  the flight keeps 0.8 block of room; 6 are left, all in spots the wave itself flies near. Tests/flyphrases.js checks it.
- **What a built level adds.** The joins of a flying piece were closed as if its walls were blocks, so a curved wall got a loose L of blocks
  beside it: `joinseal.js` leaves a column with hidden saws to curvejoin, and fills the slot over or under a ledge 1-2 columns long (LIP).
  `slidefix.js` refuses a spike that takes a gate's half second away. `handround.js` puts a click into a join over 1.4 s
  (`handpolish.js --joins 1.4 --route r.json`), and `joinparts.js` counts the clicks inside the join (it had called 1.02 s "over 1.4 s").
- **A swing on the roof.** Where no flip turned on a speed gate, the swing drifted up and rode the band's roof to it; that draw is thrown away.


### The swing that did not swing in a real level (2026-12-23, GDLM 130)

The bench said the swings were good and the demo's swing still made 19 one-row ripples. Two causes, both general:

- **The bench asked for no entry row, every real build does.** A flying portal set after a zoom out has a band that grows about its
  middle, so its floor drops too (knowledge/camera_gd.md). `tools/smoothfly.js` placed the lowest row as if the zoom were 1 and gave
  away ~1.7 rows whenever the swing came in high. It now counts the zoomed band; `smoothship.js` was measured with the same line, no
  difference there. `tools/flybench.js` asks for an entry row by seed (6, 3, 9, 1) unless `--opts` names one.
- **Nothing in typebuild knew a dull swing.** The ripple swing won with genscore's "short moves", which is a ball's measure. Each
  smoothswing / smoothship / motifwave seed now loses 15 points per `flybench.faults` (log line `flying: sweep 3.98, ...`).

With it a swing is drawn up to 18 times for a wide one (5.3 rows a second, then 4.8) before any flight is taken (`GEN.smoothswing`), and
the zoom never leaves an easy piece under ~3 rows to swing in. Entry asked, 90 columns, 8 seeds: easy 4, normal 5, hard 8 of 8 with no
fault (normal was 3 of 6 before the redraws; median sweep 5.25 -> 5.45). The wave's last dive is held to ~0.6 s more strictly (0.8-0.9 s
before; 4 of 6 now, the rest 0.77).
**The way out of the swing could be skipped, twice.** Holding the button through the swing -> wave gate flew out of a hole in the roof (6 s,
11 clicks), holding before it dropped into five open columns between the swing's curved floor and the gate's block (3 clicks).
- `tools/handround.js` looked for ways over the picture before "fair doors" opened that roof; it now looks a second time ("over it again").
- `tools/rideover.js` closes a wave's roof or floor with D tiles, so the held wave slides on it instead of dying in the gate's half second of
  grace, and makes a slope square that the new block would leave a black wedge beside (`square`).
- `tools/curvejoin.js` closes gaps up to 6 columns wide (was 3).
