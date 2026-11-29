# Where the time goes: solver and generator (profiled 2026-11-29)

The page: https://claude.ai/artifact/PeFbPiPRsYiW2AkMWfUAG4 (source `tools/perf_page.html`, republish after a new profile run).

How to profile any tool: `NODE_OPTIONS="--cpu-prof --cpu-prof-dir=<dir>" node tools/<tool>.js ...` writes one
`.cpuprofile` per node process (children too). Read them with `node tools/profsum.js <dir or files> [--by fn|file|incl]
[--under <function>]`: self + total time per function by default, `--by file`, or `--under <fn>` for the time under each of its callees.

## Runs measured

**Generator: `typebuild.js briefs/44_hellgate.types.json --run --jobs 4`, cloud, 48.6 min wall** (it stopped at make: the
stairpath section did not solve alone). The main process held 2918 s; the parallel seed checks (tools/lc_batch.js) only
327 s of wall in all. Inside the main process:

| part | s | share |
|---|---|---|
| the end sign (signature.js overlay -> pixelart rects) drawn into every section-plan check | 2113 | 72% |
| waiting on the parallel seed checks (checkMany) | 328 | 11% |
| serial re-checks (slide spikes, facing spikes: LC.check in the main process) | 219 | 8% |
| the rest of the plan checks (unhold, pits) | 77 | 3% |
| make + judge + pictures (cut short) | 29 | 1% |

The whole section loop ran 4 times (portals off the beat -> "pass 2/3/4 with the leads set").

**Solver side: `make.js specs/78_two_moons_rising.json`, cloud, no saved route, 42 min wall, 2531 s CPU:**

| part | s | share |
|---|---|---|
| natural plan for the jump indicators (make.js ~641) | 652 | 26% |
| natural plan again when the route is saved (solutions.js fromRun) | 780 | 31% |
| prejump check (sightread.js: solves the level again) | 398 | 16% |
| the solve itself (check.js report -> solveAny) | 322 | 13% |
| windows when saving (66) + beat report (40) | 106 | 4% |
| deco, build, start-up, GC | 273 | 11% |

Across all of it, `fireTriggers` self time was 47%: its toggle loop walked every fired trigger key on every tick
(a decorated level fires hundreds).

**PC, heavy jobs since 2026-11-27 12:00 (local/timings.jsonl):** difficulty_solve 25 runs / 1412 min (Fingerdash resumes
375 + 275 + 127 min, Deadlocked 231 + 165 + 166 min, all runaways vs estimates of 4-15 min), tight.js 326 min (one run
179 min), flystyle 137 min (Fingerdash 58 + 56 min), quality.js 100 min once.

## Fixed (same results, checked)

- **No end sign in a layout check** (tools/layoutcheck.js specOf: `signature: false`). Its name starts "GDLM", so make.js
  drew the sign's pixel-art badge into every one of thousands of plan checks. Same maps (hash) for every type tried:
  fly 21.0 -> 1.5 s, wave 6.7 -> 0.6 s, flappy 4.8 -> 0.2 s, ball 2.6 -> 0.2 s, ball portals 3.9 -> 0.3 s, stair path
  11.2 -> 0.5 s per section at 60 cols. tests/sectiongen.js 38 s.
- **Toggles walk only the toggles** (lib/physics.js fireTriggers). Same path tick for tick on GDLM 78's route (hash),
  replay 215 -> 165 ms; tests mechanics / modifiers print the same as before.

**Re-timed with the fix (2026-11-29, same command, empty check cache): 9.7 min against 48.6 min**, the same 4 passes,
the same portal offsets and the same chosen seeds (only a rejected seed's "sky at col" moved: the sky limit counts the
highest object, and the badge was one).

## Next wins (not done)

1. Plan the human route once in make.js and use it for the indicators too (~26% of a make). The two plans differ today
   (indicators: plain naturalPlan; saved route: `cost: true, planned`), so the indicators would move to the human route:
   a choice, not a pure speed-up.
2. Beat-alignment passes: keep each section's chosen seed and only re-check sections whose length changed (4 passes
   on Hellgate; the on-disk MEMO misses because the lengths move).
3. sightread.js re-solves the whole level: start from the route make already has (16%).
4. The serial re-checks in typebuild (slide spikes, facing spikes) as a batch in lc_batch.js (8%).
5. Mains: Deadlocked / Fingerdash resumes take 2-6 h; the trigger fix should help them (not measured on the PC yet);
   their estimate keys are 10-40x off (runaway flags every time).
