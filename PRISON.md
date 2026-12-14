# PRISON.md -- the prison escape level: follow the other prisoner

Evgeni 2026-12-13 (voice): "a randomized level ... there is a character in front of me ... he says follow me, we will escape
prison ... the path is completely randomized"; "everything looks like one big spikes but the prisoner jumps through them and
either they just vanish somehow or remain without hitboxes ... we have to follow him and it's randomized. If we just randomly
jump, it doesn't work." Sections small: "four jumps here, then some other section with maybe five jumps, then maybe five
windows you fly ... not way too many stuff". His own "RandomStep" (ID 129580149, a joke level) was the spark, not a model.

## v3 (his whiteboard sketches + notes, 2026-12-14 evening), same lab, `tools/prisonlab.js`

His order: the prison feel first ("i want to see the prison vibe with decent deco, the other prisoners, the movement of our
roommate ... how the hazards move away"), exact details later.

- **Opening (fixed, no roll):** our long cell on the ground. The roommate calls ("FOLLOW ME!"), the gate in the roof slides
  open, he takes the red pad. Past our wall the floor holds 3 barred cell roofs with live bars (a jump each), with inmates in
  the cells below and hanging cells above. Each inmate hops as we pass. The guard on our roof shouts STOP! and runs after us
  at 0.97x. A hole drops us into the hall.
- **Hall of cells (fixed):** a corridor under the cell block, 3 blue orbs flip us past live floor / roof bars.
- **Door maze (UFO, random, 12 paths):** 5 walls of 3 cell doors. The door on his path slides up and dims; it loses its
  hitbox after FADE. Nothing pops.
- Clouds (ship) and the last maze are still v2: next round they are replaced by his board's ship corridor and the code gates.
- **Guards** (`chase()`): waves of 1 (opening), 2 (they drop through the hole into the hall and hop its live bars), 3 (doors),
  4 (clouds), 5 (up the last maze's ramp, they stop at the ledge with STOP!). They run at RUN = 0.97x on the floor, a layer
  behind the walls, and fade once they fall out of view behind us.
- **Maze spikes sink** into their platform (they sit on B1, under the T1 block) instead of fading.
- **Prison deco** (`stoneDress`, `prisonWall`): every plain block gets a concrete face (T1), a darker side pushed up-right
  behind it (soft 3D), a lit top edge, a shade under it and a crack by rule. Behind: a brick wall with mortar (in 600-unit
  pieces: one huge square is culled by its centre in the viewer), concrete pillars, barred windows with light, caged lamps.
  Nothing random. Channels 73-81. ~10.3k objects.
- **Viewer copy:** the fixed copy (`--fixed 0,0,0,0`) keeps only the picked paths' triggers. The viewer ran every path's
  triggers at once and drew all their doors open, so the player seemed to fly into closed walls (his "the corridor hits us").
  The game only runs the rolled room's.

### Next (his board, version 190)
After the door maze: the ship portal, a wide curving corridor with saws, gravity up / down, a cube portal; "here the other
prisoner falls"; "the prisoner shouts a 4 digit number"; "each of the numbers correlate to one of the gates in front, we need
to see the number a bit earlier to react"; then blue orb, yellow orb, yellow pad through 4 gate columns to "escape". His
rule: at the end the hazards move away only when it is too late to do anything else, so the numbers alone lead.

## v2 (his sketches, 2026-12-13 evening), GDLM 119 prison lab, `tools/prisonlab.js`

v1 (a flat floor of spikes sinking under him) was rejected: "I dont like these jumps into mass spikes ... a bit more zoomed back
so we have time to see ... the spikes dont dissapear the effect is too sudden, their color fades, or it flashes". Then: "I want
the other character to also be a cube or whatever mode, and feel as if its a real gamemode as much as possible that we are following".

Four small sections, camera at zoom 0.75 (centring offset), the prisoner 1 s ahead, the path random in every section:

1. **The maze** (cube): 3 lanes x 5 platforms, every platform spiked on top, a spike floor under them. At each platform's end he
   jumps (same lane) or walks off (one lane down): 16 paths. Where he lands the rim flashes green and stays lit, the spikes fade
   (alpha) and then lose their hitbox (toggle).
2. **The windows** (UFO, flappy): 5 walls of 3 barred windows, 12 random paths (one window a wall, steps of at most one
   window). The window he flies through flashes green, fades and opens.
3. **The clouds** (ship): 5 banks of 3 clouds, 12 random paths; the cloud he flies into lights green, fades, lets you through.
4. **The last maze**: the maze again, its safe platforms already marked from the roll on; he is gone.

- **He is a real player**: a 30-unit orange cube (stripes, eyes, a grin) that spins through each air time like GD's cube
  (to the next quarter turn), a UFO (his cube in a dome on a saucer) and a ship (his cube on a hull tilting with the climb);
  he swaps at the same portals, 1 s ahead. Locked to the player's x, his height moved along the route.
- **Random every attempt**, each section on its own: its triggers in its variants' room groups (off at x 1), a 1912 chain per
  section turns ONE on before his first light there (spawn-only links, RANDOM_LAYOUTS.md).
- **Planned presses first**: the mazes from the lattice (a press 24 units before each jump edge), the flying sections by a beam
  search through that variant's open cells (aimed at the cells' middles, presses at a human pace: UFO >= 0.12 s apart, ship
  >= 0.1 s), with the zoom in the planning world (the zoom sets GD's band: H / zoom).
- **Checks** (`node tools/prisonlab.js --check`, `node tests/prisonlab.js`, ~2 min): per section and path, it clears with its
  own inputs; every other path's inputs die; no press and holding die; random input clears <= 4% (now: maze 11/640, windows
  2/480, clouds 0/480, last maze 10/640); maze presses may move 42 ms, flying ones 29 ms (UFO) and 8 ms (ship) at the tightest;
  section 1 lights 1.00 s ahead; the rolls pick every path over 96 seeds; every path leaves its section the same way.
- Files: `levels/lab/gdlm_119_prison_lab.gdlvl` (random) and `_f0-0-0-0.gdlvl` (fixed picks, for a probe run: GD rolls its
  own), each with its `.planned.json`. `--fixed a,b,c,d` writes other fixed copies.

## v3.1 (2026-12-14, his notes on v3)

- "the initial spikes to look like the cells doors", "out of the ground it looks bad": the roof spikes are cell hatches flush
  with the floor (prisonkit `hatch`: grate + red rail, a hidden small spike as the hitbox).
- "a corridor in the middle": a ceiling over the roofs; the upper cells hang on it.
- "all hazards thematic": plain spikes became live fences (prisonkit `liveFence`), on the shelves and the floor.
- "the end spike maze ... jump either up or down": shelves in lanes [14, 10, 6] rows, no press = down, jump = stay,
  jump + yellow orb = up; 16 paths each with an up and a down. Sim checks pass (each clears with its own inputs only,
  random input 0/640).
- Viewer: the camera stayed at the floor all run on levels with a zoom but no camera lock (lib/vfx.js computed the camera
  height only for 142 locks / static cameras); fixed. The random copy cannot replay in the viewer (it runs every room's
  triggers), so only the fixed copy `_f0-0-0-0` goes there; the random one stays for GD.
- Open: the run touches GD's ground at the joins (x ~2180, 5600, 7480) and after the maze: against "no ground".

## Open (v2)

- Not played in GD yet (needs his go): the four rolls on a respawn, the fades, his figure and its spins, the band at zoom 0.75
  (the walls go to row 14 in case GD's band is taller).
- The ship's tightest press (8 ms moved with its release) is a sim margin, not a feel: watch the clouds in GD.
- His original idea also had him falling into something and the roles reversing (he chases you): not built.

## v1 notes (kept for history)

## The plan (his, from the call)

1. **Cube spike floor** (built as a lab, below): the whole floor is spikes, the prisoner jumps through, his path is the only safe one.
2. **~5 jumps** of another kind (next section).
3. **Flying: ~5 rows of prison windows** (flappy corridors), only the window he goes through is open.
4. He jumps into something, falls, we land; **roles reverse**: he chases us, "I prepared the rest".
5. **A real maze** at the end: marks help, you still have to solve it.

## How the spike floor works (GDLM 119 prison lab, `tools/prisonlab.js`)

- One spike (8) per floor cell, each in its own group. A prisoner figure (orange jumpsuit, stripes) is locked to the player's x
  LEAD = 0.7 s ahead (on screen: DRAWER.md GD run 2), his height moved along the run's path (tools/grounded.js `moves`).
- **K = 4 paths**, generated presses first: walk 1-4 cells, then 4 jumps with 1-5 cells of ground after each landing. A path's
  safe cells = every cell the cube's box would touch a spike in (y < 36) along its presses, each press moved +-14 ticks
  (the timing slack: the first jump's window is ~240 ms). The rest of the floor stays spikes.
- Where the prisoner's feet come down, the spikes **sink into the floor** (move -30 over 0.15 s, then toggle off), 0.72 s
  before the player gets there. Nothing shows the path before he reaches it.
- **Random every attempt**: all paths' triggers carry their room group R(v), off at x 30; a 1912 chain at x 300 (past the
  first-attempt dead zone, RANDOM_LAYOUTS.md) spawns ONE "R(v) on". No persistent item, so a death gives a new path: the
  path can only be followed, never learnt. (A persistent pick per run, lib/layoutpick.js, is one flag away if he prefers.)
- Checks (`node tools/prisonlab.js --check`, `node tests/prisonlab.js`): each path clears with its own presses; every other
  path's presses die on it; no press, holding, and 200 random 3-6 tap patterns die (0 of 200); the safe floor shows
  0.72-0.73 s ahead (>= 0.55 fair, <= 0.95 seen); the chain picks all 4 over 64 seeds.
- Files: `levels/lab/gdlm_119_prison_lab.gdlvl` (random), `_p1.._p4.gdlvl` (fixed pick, for probe runs: GD rolls its own),
  each with its `.planned.json`.

## Open

- Not played in GD yet (needs his go): the 1912 chain on a respawn, the spikes sinking under GD's ground, the prisoner on screen.
- Spikes that remain between jumps are 2-4 in a row: a read on the sunk floor 0.7 s ahead. If it reads too easy, a narrower
  slack (fewer sunk cells) or jumps over taller spike stacks.
- Deco: a real cell-block look (walls, bars, lights), a sink effect (dust), his "FOLLOW ME" as a levelsigns sign.
- Sections 2-5 above.
