# PRISON.md -- the prison escape level: follow the other prisoner

Evgeni 2026-12-13 (voice): "a randomized level ... there is a character in front of me ... he says follow me, we will escape
prison ... the path is completely randomized"; "everything looks like one big spikes but the prisoner jumps through them and
either they just vanish somehow or remain without hitboxes ... we have to follow him and it's randomized. If we just randomly
jump, it doesn't work." Sections small: "four jumps here, then some other section with maybe five jumps, then maybe five
windows you fly ... not way too many stuff". His own "RandomStep" (ID 129580149, a joke level) was the spark, not a model.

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
