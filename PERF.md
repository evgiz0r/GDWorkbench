# Where the time goes: solver and generator (profiled 2026-11-29)

The page: `link:perf` (source `tools/perf_page.html`, republish after a new profile run).

How to profile any tool: `NODE_OPTIONS="--cpu-prof --cpu-prof-dir=<dir>" node tools/<tool>.js ...` writes one
`.cpuprofile` per node process (children too). Read them with `node tools/profsum.js <dir or files> [--by fn|file|incl]
[--under <function>]`: self + total time per function by default, `--by file`, or `--under <fn>` for the time under each of its callees.

## A switch set for one tool reached the builders' children (2027-01-01)
typebuild asks tools/ratesections.js for a seed's rating (brief `"rating"`); loading it set `GDLM_ENDGD` / `GDLM_WINPAR` for the whole process. The children that make
the pieces in parallel inherited them, and GDLM_ENDGD is part of the generators' code key (tools/gencache.js), so they kept every piece under a key the parent
never read: it made the whole pool again alone, 15 min and not half done for a 47 s level. **The sign: two folders of local/gencache/ growing at once.** A tool
another tool loads sets a switch only in its own process (tools/ratedscore.js checks `require.main`; `node tests/rating.js`).

## The size of stepOne (2026-12-25)

V8 never optimizes a function of more than 61,440 bytes of bytecode (`--max-optimized-bytecode-size`): it stays in the baseline
compiler for good. `stepOne` (lib/physics.js) had grown to 60,945; ten more rules made it 62,071, and every simulated tick went from
~4 us to ~8.5 us, so every solve, window measure and test took twice as long with nothing in a profile to show why. The speed by mode,
the drawn turn and the coin checks are functions of their own now (`speedOf`, `turnOf`, `coinsMissed`): 55,582 bytes, 4.0-4.3 us again,
same play. `node tests/fast_states.js` fails once stepOne passes 60,000. When it does, move another self-contained part out.

## Where the solver and cleanup work stands (2026-12-24, end of the thread "Improve the solver and clean up code")

Done, PRs 839-904, each in its own section below or in GENERATOR_ISSUES.md: one section of a built level swapped in ~1 min; a new 45-48 s
level from nothing in 4.0-5.0 min; one simulation step 2-6x faster; the full Hellgate solved in 19 s and replayed in ~1 s; every test on
all cores (tools/testall.js, 14 known failures with reasons in tests/known_failing.json); generated parts as hard as their tier and busy
to their end in every mode. Open, by what it would give:
1. (The time outside the sections is done: "Pools searched for nothing" below, a new 45 s level in 4-5 min.) ~70 s of seeds and 22 s of join check in a section swap, ~10 s to write a big level.
2. Easy cubes about half of the difficulty asked, Normal robots three quarters, easy balls about 2x (GENERATOR_ISSUES.md g277). Other open rows: g244, g245, g264, g253-rob.
3. The 14 known failures, and the levels with no route that clears today (GDLM 102, 105, 44 auto, 44 auto hover, Snow Games sketch).
4. PR 797's physics (saw 1705, UFO on a sinking block) is not merged.
Before a change to the physics' speed: tools/tickhash.js --against <checkout of main> must say "all paths identical"; after a change to its
rules: tools/routefix.js --all. Some tests rewrite viewer/routes.jsonl and knowledge/*.jsonl: `git checkout` those afterwards.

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

## The smooth ship, over 40 s -> 9-20 s a long piece (2026-12-23)

A 143-column smooth ship in a typebuild took over 40 s a seed (7 of 9 seeds), so one join pass of the flyers demo took 6 min.
Two causes, both work that changed nothing; the pieces are the same to the byte (hash of map, presses, free pieces, path, 6 seeds):
- the exit loop (sectiongen make0, `DOOR_TYPES`) made it again up to 4 times with another exit asked, and the smooth ship does not
  read the exit (`EXIT_AS_FLOWN`): one make now. A generator that starts to read `o.exit` comes off that list.
- the orb pass tried orbs a smooth ship can always fly past: 0 placed in 24 pieces over 4 tiers, a third of the time. Skipped.

What is left of one pass (seed 13011, 9.4 s): holds and slides ~3 s, the flight 1.2 s, garbage collection a quarter.

## Regenerating Hellgate and the tower as new levels, profiled (2026-12-02)

Evgeni: "lets try with new layouts, on new levels" + "obviously we want to profile while we do those stuff". Cloud, 4 cores,
both builds side by side, `NODE_OPTIONS=--cpu-prof` on every process, `tools/profsum.js` per run.

**GDLM 102 tower regen** (`towerlab.js --side faces --floors5 --slots 3,4,5 --bars 12 --seed 202 --name ... --out ...`):
**16.6 min** cold, clears (64.4 s, 76 presses). Floors 793 s of 998 s main-process time. Floor 1 alone ~10.5 min: 5 tries
thrown ("too big for the room", "dies at a join"), its 10 min budget hit, then try 3 kept; try 5 spent 279 s in solver checks
of 22 maps (one seed pool). Floors 2 and 3: ~2 and ~3 min. Self time: physics step 29%, GC 13%, state clones 9%.
**Next win: floor 1's thrown tries** -- the room limit and the join should be inputs to the floor's typebuild brief, not
judged after a whole floor build (GENERATOR_ISSUES "generators pass on the first try").

**GDLM 101 hellgate regen** (`briefs/101_hellgate_regen.types.json`, 7 sections): five runs to a beatable level.
- run 1 died in make after a 5 min layout: the description was 18 characters too long. Fixed: typebuild checks it first.
- run 2: **19.9 min**, NOT beatable. Layout 63 s of section builds; the join check spent its 4 rounds on the ball -> wave
  join (block 234.6, fixed in round 5), then found the spider -> ufo join dead with no rounds left; make's seeded solve said
  "likely a dead join" in 41 s and then **a whole-level sweep ran 13 min** (788 s of check.js report -> solveAny) and died on
  the same block. Fixed: a seeded DEAD JOIN (no 1-tick move gets past it) stops make (`tools/check.js`; the run after: 50 s).
- runs 3-5 (`--section`): the spider -> next mode join stayed dead for every spider and ufo / cube seed (GENERATOR_ISSUES
  g037: the next mode's gate 3 rows over the spider's floor exit, walled round). The spider moved to the last section.
- run 6 (`--section 5,6`): **7.5 min**, beatable, 59 presses. Make 349 s: the seeded solve looped the same 4 repairs 120
  times (28 s) on the run-on past the last section (block 525.4), then a whole sweep found the route.
  **Next win: seedsolve must not repeat a repair it already made** (and the run-on past the end should never need one).

## The short Hellgate build, 89 -> 36 min, and 8 min to rebuild (2026-11-30)

Evgeni: "this iteration is wierd to take 45min". `typebuild.js briefs/44_hellgate_short.types.json --run --jobs 4` in
the cloud (4 cores), cold (no section checks on disk), was 89 min:

| stage | cold, before | after the fixes (first run) | rebuild, nothing changed |
|---|---|---|---|
| sections: 4 beat-alignment passes, ~9 seeds a section | 79 min (14 / 23 / 21 / 21) | 33 min | 4.5 min (~1 min a pass) |
| join check (seeded solve) | 11 s | 9 s | 4 s |
| make.js (solve replay, deco, human route) | 4.6 min | 1.7 min (same gameplay: incremental) | 1.7 min |
| judge (report.js) | 247 s | 91 s | 91 s |
| skips, outside, inview, deco sheet, joints, decogeom | 26 s | 25 s | 23 s |
| **whole build** | **89 min** | **36 min** | **8.2 min** |

The level came out byte-identical, and every seed printed the same line (presses, tier, tightest window) as before.
The "after" column still had the base section checks of the cold run on disk, so it measures the new caches filling
up, not a fully cold run.

Where it went, and what fixed it:
1. **Slide and facing-spike re-checks ran one at a time, uncached** (most of the 79 min). Every seed that a lazy-slide
   spike or a facing spike changed got a full `LC.check` in the main process, serially, and again in every beat
   pass. Now each seed's polish is a generator (`polishSteps` in tools/typebuild.js): all seeds of a batch are advanced
   in lockstep, each round's checks go to lc_batch.js in parallel, and every result lands in MEMO (memory + disk). A
   rebuild or the next beat pass finds them. `tests/typebuild_polish.js`: the lockstep path gives the same maps, scores
   and log lines as the serial one.
2. **The timing knob** (`tuneWindows`, ~600-2000 replays) ran again in every pass: its result is now in MEMO too,
   keyed by the target and the map.
3. **MEMO key collision**: the key held the offsets' JSON *length*, so two nudge sets of the same length shared a
   result. It now holds the JSON (an empty one still keys as before, so old caches stay valid).
4. **Moving objects in the judge** (`groupOffset` in lib/physics.js, ~55% of report.js): every pose lookup walked all
   fired triggers to find the moves of one group. A per-world index (group -> its move / follow triggers) walks only
   those, in the same ascending order (a JS object's integer keys), so the sums are identical. report.js 237 -> 93 s,
   the same report.
5. `GDLM_TYPEBUILD_CACHE=off` turns the on-disk MEMO off, to time a cold run.

Still open: make.js's human-route windows (~200 s of the cold make; a changed level can't reuse windows across worlds
exactly, the unchanged one already goes incremental); the cached pass still costs ~1 min (generation and the seed
scores); carrying a check's window cache into its slide re-check (one spike changed) would make the re-checks
themselves cheaper (lib/incsolve.js `carryWindows`).

## Rebuilds in about a minute: generation cache, windows kept (2026-11-30)

Evgeni: "4.5 min for sections, is it the generation itself?" Yes. typebuild now prints where each section pass goes
(`time: sections ... -- checks, slide/spike polish, timing knob, generation, seed scores`). Short Hellgate, cloud, `--jobs 4`:

| | cold pass | cached pass, before | cached pass, now |
|---|---|---|---|
| solver checks of new maps | 7.8-9.9 min (63-73 maps) | 0 | 0 |
| ... of it the slide / facing-spike re-checks | 5.5-7.5 min | 0 | 0 |
| timing knob | 2.1-2.4 min | 0 | 0 |
| generation (sectiongen make, ~0.6-2.2 s a call, ~66 calls) | ~55 s | ~55 s | 0.1-0.4 s |

1. **Generation cached** (`tools/gencache.js`, test `node tests/gencache.js`): `SG.make(type, opts)` is a pure function of its
   options and the generator's code, so each piece is kept in `local/gencache/<code key>/`, the key a hash of sectiongen.js,
   layoutcheck.js, the files those two require, lib/ and the layout_sections data (+ GDLM_* env switches). A hit is the same
   value a generation returns (checked: deep-equal, JSON-clean; the generator's own `opts._check` hook is dropped, as every
   JSON copy typebuild makes already did). `GDLM_GENCACHE=off` = generate always.
   (2026-12-14, RainbowRoad v20: after a killed typebuild run, two `--section 4` runs stopped at once with "s1: no shipmoves
   for ship" on a PINNED section; the same run with `GDLM_GENCACHE=off` went through (61 min cold instead of ~10). Cause not
   found -- a bad cache entry is the guess, unproven; `--fresh` alone did not help.) Found the same day: 60 cache files held
   `{"z": null}` (a generation that gave nothing, kept as JSON-equal), and anyCode handed the newest one to the pinned section;
   gencache now never keeps or returns a null piece.
2. **make.js keeps the timing windows** (tools/solutions.js humanPlan): a rebuild measured every window again (~95 of make's
   ~115 s). Now the window cache is saved per level (local/solutions/wc/, keyed by the level and the physics / plan / window
   commits): the same level again -> its whole cache; another level -> the previous build's windows carried by lib/incsolve's
   exact carry wherever the gameplay did not change. make 115 -> 17 s.
3. Whole `typebuild --run` with nothing changed: **8.2 min -> 1 min 17 s** (sections 4 x 0.1 s, join check 1 s, make 17 s,
   slidefix + make again 2 + 16 s, judge 26 s, 3D joints 11 s); the level byte-identical to the cold build's, and the spec
   identical after the cached passes.

**A one-section change was ~31 min** (a new seed for s2): the changed section's 9 seeds need real checks, the next section
changes too (its join and width move), and every align pass shifted the leads so passes 2-3 met new maps again.

## One-section changes and matched seams (2026-11-30)

Evgeni OK'd changes that make levels come out different ("yes, all three", then "1,2" and "aim for them to match"):
- **Leads kept** (`specs/<name>.leads.json`): the align passes start from the last build's leads, a join that lands where it
  landed last time keeps its lead (frozen), leads tried already end the passes.
- **Polish re-checks are local** (layoutcheck `z.baseEvents`): a slide spike / facing-spike map keeps the parent's route when
  it still clears; no solve, no natural plan (`node tests/lc_incremental.js`).
- **Fairness cache** (tools/fairness.js `SWITCH_CACHE`, `local/fairness_cache/<code hash>.json`, `GDLM_FAIRCACHE=off`): each
  mode switch's survival keyed by the canonical state there, the sub-column phase and the objects round it; judge 26 -> 14 s on
  a rebuild (`node tests/faircache.js`: off = cold = warm).
- **Follow portals have no x reach** (lib/physics.js `reach`: a y-only move-to-target, key 101 = 2): before, every edit's
  influence covered the whole level and make carried 0 windows. Stretched follow portals are numbered left to right.
- **joinCheck blames the section before** after 3 stuck rounds at a section's first 15 columns (the s2 -> s3 join).
- First one-section change with these: **31 -> 15.7 min**.

What a seed check costs, per mode (60-col normal piece, one seed): ship 34-40 s, wave 18-19 s (~96% the natural plan,
lib/natural.js `fly()` -> `tightestMs`), ufo 5 s, swing 2-3 s (difficulty windows), cube / ball / spider under 1 s; the timing
knob on the chosen seed: cube 5-9 s, ball 20-24 s, spider 34-42 s. Generation 0.1-1.8 s a piece. In the cold log the checks
reject almost no seed; they place slide spikes (47) and take facing spikes out (50, 9 kept).

Then (Evgeni: "1,2" and "aim for them to match"):
- **Raw candidates** (typebuild `RAW_PLAN`, layoutcheck `z.noNatural`, MEMO key `|raw`): ship / wave seeds are checked with
  the solver's own route; the chosen seed is checked again in full ("THE WINNER IN FULL"). Measured on 12 ship / wave seeds:
  raw 12-28 s vs full 29-61 s (with other jobs running), the same label on all 12, presses within 3, tightest window the same
  on 9.
- **The timing knob once**: the first build and the align passes run with it off, then one build on the kept leads tunes
  the chosen seeds (everything else of that build comes from the check cache).
- **Matched seams**: a section is generated to come in where the previous one leaves (sectiongen's `entry` aimed at the exit
  row, measured on the piece's planned presses with lib/planreplay.js and regenerated with the miss), and a pool of 16 seeds
  is generated first (no solve) and ranked by how far their planned way in / way out are from the previous exit and from the
  rows the next type can come in at (`entryRange`, probed per type); the checks go through them in that order. Seeds past the
  first 10 of the pool are 14 rows high for staircase / opencube / ball / spider (their planned exits reach rows 7-12 there,
  1-5 at their default height). The seed score takes 15 a row off a way in 3+ rows from the exit, 10 a row off a way out 2+
  rows outside the next type's rows. `brief.match: false` = off, `brief.seedPool` = the pool's size.
  Planned exits over 30 seeds (entry 4, default height): wave always row 0 (it leaves on the ground by design), fly 2-3, cube
  1-5, ball 0-7, flappy / spider 0-9; at 14 rows the ship planner dies 7 of 8, so ship and wave are not made taller (open).

Measured with all of it (cloud, 4 jobs, 2026-11-30): the short Hellgate **cold 30.2 min** (was 36; the knob build 79 s), the
join check cleared in its first round (no stuck join; Layout 7.2). The **one-section change (s2's seed) 19.9 min**, join check
first round, Layout 7.3 -- the same change before matched seams took 22.5 min with 4 stuck join rounds. Where those 20 min go
now: three align passes (sections 219 + 326 + 301 s: real checks of the new seeds 139-188 s, generation of the seed pools
60-116 s a pass -- the entry asked changes with the exit before it, so gencache misses), the knob build 91 s, make 130 + 77 s,
judge 28 s. Next: fewer align passes when only one section moved; the pool generated once per pass, not again per width.
Open: the wave planner always leaves on the ground; the ship planner fails at 14 rows with an entry of 3+ (falls back to the
shape-first fly, which dies); a planned path that dies in planreplay (the flying types, often) reads its way out from z.path.

## Under 10 min cold (2026-11-30, Evgeni: "wtf are we doing 30 minutes", "bring ship and wave generations down")

typebuild prints a **TIME TABLE** at the end of every run: per section (summed over the run's builds) its generation, solver
checks, timing knob and the rest; per build kind and per --run step. Short Hellgate, cold (no check / generation / fairness
cache, no saved leads), 4 jobs:

| run | whole | builds | ship section | make (x2) | judge |
|---|---|---|---|---|---|
| before (PR 279) | 30.2 min | 5 | ~360 s | 3.2 min | 0.8 min |
| plan as the route + ship generation | 15.5 min | 5 | 361 s | 2.4 + 0.8 min | 0.8 min |
| + the chosen ship seed checked in full once | 10.5 min | 5 | 221 s | 0.5 + 0.5 min | 0.8 min |
| + local align, lead 13, one generation a seed | **8.4 min** | 2 | 97 s | 2.3 + 1.0 min | 0.5 min |

- **The plan is the route** (layoutcheck): a generated piece's planned presses, when they clear it, are its route -- no
  solve, no natural plan. Candidates (`z.noNatural`, now every mode) measure windows with the route's own later inputs
  (difficulty `planOnly`: one replay a shift instead of a search, ~1 s an input in a ship): a ship / wave candidate
  35 / 18 s -> ~0.5 s, same label (`node tools/planroute.js fly wave`); windows read tighter (40-80 vs 120-270 ms). The chosen
  seed is checked in full, and only in the build that keeps it (not in align passes).
- **Ship generation 2-4x** with identical pieces (hash on 18 pieces, 6 types): planCheck keeps the world and each result per
  spec + inputs (sectiongen's unhold asked the same ~200 times a piece), and the plan's nearby points by binary search.
- **Local align** (typebuild `localPre`): a join that puts its portal 0.5+ columns late (or more than FLEX early) re-makes only
  the section before it with the lead moved, up to 2 times a join; an early one gets up to FLEX (5) flat lead columns. The
  default lead is 13 (joins measured 12.5-13.9). The align passes stay as a fallback and found nothing to do. The knob build
  starts from the first build's leads.
- **One generation a seed**: the piece is generated at the width the last seed's join left, again only when its own join
  comes out another length (every seed was generated twice).
- Ship exits aimed at the next section (sectiongen fly `o.exit`, typebuild EXIT_AIM; `tools/exitaim.js`).
- Tried and left: trimming a plain end off the section before a late join -- section ends are hardly ever plain (hazards in
  the last columns), it never fired.

Left in the 8.4 min: make 2.3 min + make again after the slide spikes 1.0 min, the knob build 2.5 min (its knob ~55 s and
generating every section again with the generation cache off), judge 0.5 min. Next: the full Hellgate (30 sections).

## A fresh tower floor, cold (2026-12-01, Evgeni: "why 9 minutes", "its so short")

A new 2-floor tower (`towerlab.js --side faces --seed N`, ~12 s of play a floor), cold, cloud, profiled:
- **Before: 4.0 min** (seed 77). Floor 1 was built in full **5 times**: tries 1, 2, 4 and 5 came out over the dead-time limit
  (press gaps 2.24-2.85 s against 2.2 s, an end 2.88 s against 1.6 s), try 3 too wide; then try 1 (2.24 s) was kept anyway.
  ~100 s of the 4 min were those thrown-away builds. Then `lastfix`'s last-click measure took 37 s: it measured every input's
  window of the whole level (`difficulty()` raw), ship and wave too. The rest: typebuild's seed pools ~45 s a floor try
  (generation ~25 s, solver checks ~15 s), the winner's full check, portalpass 9 s.
- **Fixes:** towergen passes its limits into the floor's typebuild brief (`maxGap` 0.9 x 2.2 s, `maxTail` 0.6 x 1.6 s) and
  typebuild scores a seed over them under every seed within them (`dead`, logged), so the floor is picked within the limits
  before it is built; a best try within the 15% slack is kept after 2 tries, not 6; `lastclick.lastOf` measures only the
  inputs inside the stretches it checks (same numbers, 38 -> 6 s on the test tower).
- **After: 1.8 min (seed 91, every floor on its first try) and 2.3 min (seed 123, two tries each)** -- about 50-65 s a floor,
  ~4-6 s of build per second of play, from ~20 s (the 18 min tower: ~45 s per second of play).
- Next: the seed pools' generation (sectiongen ~0.15 s a call, ~180 calls a floor try), and the winner's full check.

## From a note to a dressed level (2026-12-23, Evgeni: "making a level, fixing a level much quicker")

The full Hellgate (3:51, 158k objects, 362 presses) took **25-50 min** for `make.js --look`; now **25 s** (cloud, 4 cores; by the evening it was 169 s again, then 60 s: "One section of a built level made again" below). What it was:

| what | before | after | how |
|---|---|---|---|
| the full solve ran again although the play was the same | 20+ min | 0 | `lookOnly()` said "gameplay changed" for exact doubles `objopt.js` had taken out and for the run-on under the end sign; it now compares the set of pieces up to the last input and names the first one that differs (solids were compared by number only before) |
| deco-only triggers fired in every replay | up to 18% of stepping | 0 | **play worlds**, below |
| timing windows, one after another | 100 s | 68 s | `tools/winpar.js`: worker threads, 4 presses at a time |
| `thin.js` cull | 167 s | 5.7 s | the view per column once, not per object |
| the viewer's list (109 MB) read, changed, written on every make | ~15 s and git's file limit | ~1 s | routes in git, the list built when asked |

- **Play worlds** (`GD.playWorld(w)`, lib/physics.js): the same world without the triggers that only move or recolour deco. Tick for
  tick the same player (`node tests/play_world.js all`: 82 levels, 54k triggers left out; `tools/tickhash.js`: 236 levels, 2.33M
  ticks, against the commit before). Deco objects do NOT move in one: never draw from it. A tool that only replays, solves or
  measures passes `GD.playWorld(w)`. `GDLM_GAMEONLY=0` = off.
- **Windows on all cores** (`tools/winpar.js`; `node tools/winpar.js --check <level>` = the same windows as one core): used by
  itself from 24 presses up; the batch checkers' children (lc_batch, gen_batch) never split again. `GDLM_WINPAR=0` = off. The gain is small on a level with one very slow press.
- **viewer/levels.js is not in git.** `viewer/routes.jsonl` holds each level's saved route, one line a level (345 KB, merge=union);
  `tools/viewer_routes.js` reads it, `node tools/index_levels.js` rebuilds list and routes (16 s for 101 levels), `tools/serve.js`
  builds the list when it is stale. A branch that still changes the old file: `git rm viewer/levels.js` in the merge.
- `make.js --look` does not run `thin.js` (a full make does): run it by hand on a level near GD's limits.
- **Overriding NODE_OPTIONS** (say for `--cpu-prof`) drops the 8 GB heap flag of the cloud containers, and a 158k-object make then
  dies out of memory: keep `--max-old-space-size=8192` in it.
- `tools/tickhash.js` runs on all cores less one (`--jobs`): every level in ~3 min.

**The checks after a fix** (2026-12-23, the same level, 4 cores):

| what | before | after | how |
|---|---|---|---|
| `rules.js`, all 145 rules | did not finish in 9 min on GDLM 113, 573 s on GDLM 111 | 49 s warm, 95 s cold | one read level, one world and one route shared by all rules (`io.js` `ONE`), rules on all cores, and the slowest scans looked up by column |
| `rules.js` after a one-spot fix | the same | 21 s | `--since <old.gdlvl>` or `--from B --to B`: only the presses, moments and pieces there, the same findings |
| timing windows after one spike went | 68 s | 13 s | windows carried from the last version (`carryWindowCache`): only a press whose searched ticks could meet a changed piece is measured again; a deco change costs 4 s |
| "deco over player" | 27 s | 7 s | `VFX.poseAt(V, t)`: a group is posed when asked for, not every group at every moment |
| the tests | one by one | all cores | `node tools/testall.js [--changed]` |
| routes that die after a physics change | a full solve each, 13-50 min | full Hellgate remade (GDLM 103): 10 repairs in 4.5 s of search; with every timing window measured again, 202 s beside three other jobs | `node tools/routefix.js --all`: searched only where the route dies |
| a section's seed pool made in parallel | every piece made twice from 2026-12-23 morning on: the children ran with `GDLM_WINPAR=0`, which was part of the cache key, so the parent never found their pieces | made once (`tests/gencache.js`); a swing piece holding a `-0` is kept too |
| a section piece, generated (`SG.make`, one core) | step ball 11.4 s, ship moves 13.2 s (3 and 4 pieces) | 8.2 s, 9.8 s | the same pieces to the last cell: the objects round the player come sorted by kind, so the portal and body loops of `step()` skip the rest; a window check that stands where the solution stood again reads the rest off the solution (`difficulty.js` `follows`: 59% of a step ball's window ticks); small worlds take the environment once per 50 ms (`GD.pieceWorld`); no text made to round a number |
| helper threads for a few small windows | 17.0 s for two hard ship pieces | 13.4 s | threads only when there is work left for them (`difficulty.js` POOL) |
| `make.js` after a play change on a built 1:34 level (GDLM 110, 60k objects) | 420-575 s (builds of 2026-12-21) | 109 s with four tests running beside it (85 s of CPU) | windows carried over and measured on all cores, `playWorld` in every replay (the prejump check too), objopt once |

**One section of a built level made again** (2026-12-23, `typebuild --run --section N --jobs 4`, GDLM 110: 94 s of level, 13 sections):

| what | before | after | how |
|---|---|---|---|
| layout + solve + deco | ~7 min | 34-40 s | windows carried over, play worlds, all cores (above) |
| the hand's round (`handround.js`) | 298 s, 83 s with today's 17 steps | 39 s (the full 3:51 level 443 -> 151 s, both the same spec and route to the byte) | its 17 steps and 11 looks at the level in ONE warm worker (`tools/inproc.js`): each node of its own read, compiled and warmed up the same `make.js` and physics again. In it a build of the level is 0.3 s after the first 1.3 s (`make.js` keeps its last route run, `lib/pixelart.js` the end sign's drawing). Before that, 298 -> 36 s with fewer steps: its grace checks (`transitions.js`) start each try where the change is: the route runs once in the same world, then every try carries on from it |
| each make inside it (dressed level, 60k objects) | 32 s | 23 s, the same file to the byte | its timing windows are carried from build to build now (below); garbage collection is 6 s of what is left |
| would-be patches, the swapped section (`needs.js --sections`) | 36 s | 5 s | the orbs, dead ends and landings of that stretch only, in one play world |
| would-be patches, the whole level | 284 s | 9 s (54 s at first), the same findings | the same; "unplanned landings" (tools/landskip.js) tries each press from the route's own state and stops once back on it: 28 s -> 4 s, checked by tests/landskip.js against whole runs |
| where the next section can start (`entryRange`) | 60 s, one core | 111 -> 72 s for the sections stage it sits in, then the trials of EVERY section asked in one batch | its 6-8 trial pieces made side by side |
| a click-by-click piece (`stepcube` and the other step types) | 8.8 s, 6.3 s (two cubes), robot 2.5 s, ball 2.4 s, spider 1.7 s | 3.5, 2.8, 1.2, 1.4, 1.2 s, the same pieces | `lib/planreplay.js` keeps its last 16 built maps with their worlds (`built()`), and stepgen's spike table shares one cache over its tries: the same map was built again for each question about it |
| the whole swap | 12.2 min | 3.2 min from an empty piece cache | 6.4 with the first four rows, 5.1 with the pieces side by side, 5.2 -> 4.2 min with the warm hand's round, the batch of entries and the quicker pieces (old and new code run from the same clean start, empty piece cache: the same level file to the byte). Then 3.2 with entry rows from drafts and the timing windows kept: sections 71, join check 22, make 29, needs 4, hand's round 41, make again 21 s |
| one section and NOTHING else (`swapsection.js --write`, then `make.js`) | not possible | 1 min: 29 s for 8 seeds tried in the level, 31 s for the dressed level | see below: this is the one to use on a built level |

- **A try stopped early starts the next one** (`lib/runcache.js` "parts"): the cache kept only runs that reached their own end, so a tool that
  asks about one spot after another in a level nobody had run whole replayed it from its first tick each time. A run stopped by
  `until` is now kept to start from (never joined, never handed out as an ended run). `node tests/runcache.js`, ~30 s.
- **Timing windows are kept from one build to the next** (2026-12-23; before, a build said "0 carried" and measured all of them again, twice).
  Five causes, each enough to lose them: an empty cache of the same level counted as a hit; edits at both ends of a level were one stretch,
  the whole level (`influence().ranges` now has each edit's own); windows measured on the unfinished level were saved under the finished
  one with the wrong object numbers (`solutions.js` `writtenWorld`; this also gave the last inputs windows of a level with another end); an object in
  memory and the same one read from its file had two keys (`incsolve.js` `objKey`, places to a millionth); the 2,800 buried blocks that `thin.js`
  takes out read as 2,800 edits (`playDiff`). `node tests/written_windows.js`: carried windows equal a measurement from nothing.
  They are kept where the play is the same at the same place: after `swapsection.js` 146 of them, none after a `typebuild --section` that
  changed every section (next line).
  Two more causes on the full 3:51 Hellgate (2026-12-23): the end sign's floor is lifted by a trigger at the level's START, so one changed group number
  made one stretch out of the whole level (`influence` now marks the trigger's own place and its group's reach, not what lies between), and
  every saved state named the old trigger (`pairMoves` pairs a move trigger with the same one under a new group). 406 of its 462 windows
  now come over.
- **The full 3:51 Hellgate, one section changed: about 1 min 20 s** (was 3 min 10 s): `swapsection.js --write` 21 s, `make.js --look` 60 s on top of the last build
  (76 s from nothing, 169 s before), the same file to the byte, the same saved route, plan and windows. What did it: the windows above, and
  everything that only asks about play (`thin.js`, `solutions.js`, `sightread.js`) runs in `GD.playWorld`.
- **A state field that names an object or a trigger belongs in `GD.STATE_REFS`** (lib/physics.js): `afs`, `pf` and `lis` were missing, so a state
  carried to another version of a level could point at the wrong trigger. `node tests/written_windows.js`.
- **Specs are written one object a line** by every tool (`specjson.js` `write(file, spec)`), as git holds them: a one-column change is a few
  lines of diff, not the whole file.
- **`typebuild --section` on an older level changes the whole level** (found 2026-12-23): it pins a section's SEED, and today's generators
  make another piece from it, and the hand's edits go. Hellgate 1:34, section 8 asked: all 13 came out new. It says so now (`!!`).
  `tools/swapsection.js` works on the built spec: the same columns, the rest untouched to the object, nothing after it moves in time.
- **A build no longer looks at the one before it for the end**: the ground under the end sign (and the outro's portals) came from the last
  build's route, so the first build after a change could put it on the roof where the old level had ended. `make.js` plays the spec's own
  presses on the level it is building first (`ownRun`), and falls back to the old route only when they do not get there. All specs
  that build in the cloud come out the same; the swapped Hellgate now comes out right the first time (`tests/end_runon.js`).
- **Entry rows from drafts**: `typebuild.js` `entryAsks` only asks which row a trial piece starts on, so its trials are drafts (no timing
  polish): the same rows, 33 of 33 compared.
- **A tool that tries many changes on one level** runs the route once first in the world it will use, passes `from` and `until`
  (`maxTicks` is not an option of `GD.run`: it was silently ignored in `orbneed.js`, whose every try ran to the level's end), and works in
  `GD.playWorld(w)`.
- **The piece cache's key** (`tools/gencache.js` `codeKey`) held every file in lib/, so an edit to the viewer (scene.js, vfx.js: several a
  day) threw every generated piece away; and it missed `flyphrases.js` and `sightread.js`, so an edit there kept handing out the
  old pieces. Now: the generator's files, what they load, and the lib/ files those load (`tests/gencache.js` checks it).
- **A build made only to be timed or tested: `GDLM_WORKBENCH=0`**, or `typebuild --run` puts it in his viewer as the level's newest version.

- A new rule that loops over presses, moments or pieces asks `ONE.inTick(t)`, `ONE.inSec(s)`, `ONE.inX(x)` first (or takes `at`): all
  true on a full run. Its findings must name a place ("block N", "at N s"), or they land in the "not about one place" list.
- A field that holds object indices inside a state goes into `STATE_REFS` (lib/physics.js), or carried windows are lost when an
  object is inserted before it. Changing physics, difficulty or incsolve empties every window cache once.

- **The human plan of a solved run** (lib/natural.js, lib/difficulty.js), the longest part of `make` on a level with no route and of
  `routefix --solve`. After a flying stretch was flown anew the search went on past the point where it was back on the old route's exact
  state; it stops there now. And a window was measured again whenever the state differed in something that is not read (the drawn trail,
  the wave's last rise outside wave, a head hit after the button was up); the cache's key leaves those out. CPU: GDLM 99 90 -> 36 s, 113
  Rainbow Road's bare layout 281 -> 132 s, 116 and 78 5-7% less, 114 (all flying) 4% more. Same route on 99, 78 and 116; 113 has 138 presses
  against 139 and costs 2% more (7.23 / 7.08), its tightest windows the same.
- **A saved route for every level**: on 2026-12-23 32 of 105 levels in levels/ failed tests/saved_routes.js. `node tools/routefix.js
  <levels> --solve --jobs 3` solved, mended or borrowed them (1-60 s of search a level, 40-370 s with the human plan and every timing window,
  beside other jobs); `--taps` split long holds (11 levels, 1-30 s each). What is left is in tests/known_failing.json.
- **`tools/testall.js`-size checks**: tests/saved_routes.js runs in 4 processes on play worlds (over 2 min -> 43 s). A long test that answers
  `--parts` with one argument a line is run as that many jobs: tests/sectiongen.js, over 7 minutes and always stopped at the time limit, is
  27 parts, 226 s on 3 cores, all pass. Its last check (wall fill) had never been reached.

### One class of state (2026-12-23)

A step of the sim read its state and its world through V8's slowest path, because hardly any two states had the same hidden class. Three
causes, each fixed in lib/physics.js; every level's run is the same tick for tick (`tools/tickhash.js` on both trees).

- **States of many shapes.** `{ ...s }` keeps a state fast but gives it the shape of whatever fields it had so far, in the order they came.
  Now every state is made by `State(s)`: all fields, always in one order; `GD.cloneState(s)` is the copy, in every solver and tool. Six
  fields that change every tick (`STATE_NUM`: x, y, vy, rot, floorY, ceilY) are kept as plain numbers in place; as "anything" fields each
  write made a new number object.
- **The play world was a dictionary.** `Object.assign(p, w, {...})` in `playWorld` turned the world into a hash table, ~65 slow lookups a
  step. It is made once by a spread, then only changed fields are copied. The same for moved and turned copies of objects.
- **Camera lists walked from the start each tick** (offAt, staticBand, offsetBand): a binary search now.

| | before | after |
|---|---|---|
| a step, Hellgate short | 2141-2578 ns | 1037-1085 ns |
| a step, Clubstep (100) | 3750-3907 ns | 1012-1069 ns |
| a step, GDLM 116 | 3034-4951 ns | 875-934 ns |
| a step, Hellgate 1:34 (110) | 5861-7386 ns | 993-1016 ns |
| generating a shipmoves section (2 seeds) | 5.5 s | 0.9 s |
| stepball / motifwave | 3.6 / 0.6 s | 2.2 / 0.4 s |
| smoothship, smoothswing, stepspider, stepcube | 5.2 / 9.5 / 5.3 / 5.3 s | the same within 5% |

**A new state field** gets a line in `State`, or it is lost at the next copy: `node tests/fast_states.js` lists fields the sim sets that `State`
does not copy, and fails when a replay's states are not one class or a world is a dictionary. **How it was found**: a CPU profile shows only
"step" being slow. `node --prof` + `--prof-process` names the builtins, and much time in `LoadIC` / `KeyedLoadIC` means reads that miss;
`node --allow-natives-syntax` with `%HasFastProperties(o)` and `%HaveSameMap(a, b)` then says which object it is.

### What has fired, in two layers (2026-12-24, the checks on the 3:51 Hellgate)

The player's state holds which triggers have fired and when. On every trigger that fired the simulator copied that whole
list; the full Hellgate ends with 11,621 of them (nearly all deco), so one run of its route spent most of its 5.5 s copying.
- `layerFired` (lib/physics.js): a level with 512+ triggers keeps a big shared layer and a small one on top, so firing copies only the
  small one. Read one trigger as before (`s.fired[k]`); to go through ALL of them use `GD.firedAll(s.fired)`, because `Object.keys` sees
  only the top layer. JSON gives the whole record. `GDLM_FIREDLAYER=0` = the plain copy. Copy a state with `GD.cloneState` only
  (`structuredClone` loses the shared layer; two tools did that).
- `locksOf`: only locks to the player that still run are looked at each tick, not every lock of the level.
- One run of the full Hellgate: 5.5 -> about 1 s. Weak spots (tools/gaps.js round) over 7 min -> 97 s (it also plays in `GD.playWorld` now).
- `tools/actorview.js` (creatures the player can't see): pieces that share their groups move as one, so `GD.VFX.spanX` tells at once
  that a creature is nowhere near him; `GD.VFX.place` = `pose` without a copy of the object. 76 -> 21 s, same findings on three levels.
- The judge's report on the full Hellgate 177 -> 94 s; score.js on GDLM 130 (48 s) 87 -> 16 s.
- A route kept without its timing windows (a build's own presses: GDLM 95 the family) made the report plan a new human route and measure that,
  over 3 minutes every time, and judge presses nobody saved. It measures the saved route's own windows once and keeps them now: 74 s, then 6 s.
- **`node tools/tickhash.js --against <checkout of main>`** steps both checkouts' physics side by side and names the first tick and field that
  differ: 259 levels, 2.09M ticks, identical in 3.4 min. It found a mistake in the first `locksOf` (a lock's last tick) that a hash
  could only have called "differs".

**Three layers (2026-12-30, Project Muse 31912642).** A level whose triggers fire without a pause (19,510 by tick 6050) filled the 256 of the top layer every few ticks and rebuilt the
whole record each time: 77 % of a step. Now: the last 64, up to 2048 in a middle layer, the rest under them. 0.78 -> 0.35 ms a step there. `GDLM_FIRED3=0` = two layers. Checked: every state and the
whole record (keys in their order, and as JSON) the same with it on and off on four levels' routes; the other three never fire enough to use it (208-228).

### Fights and levels the exact search loses (2026-12-24, tests/storyfight.js and tests/prisonv4.js never finished)

- `GD.solveAny` on a level with listeners (presses and hits that switch things: a fight) goes to the coarse search at once. A boss with
  5 lives: every frame searched took over 5 min, every tenth frame 0.5 s. tests/storyfight.js over 7 min -> 5 s.
- When the every-frame search dies on any other flying / mixed level, the coarse one gets a second look (its first pass and its fine
  zones, no ladder). The exact search keeps one run of many near twins and can lose the one that fits a tight gap: it died in a
  UFO gap of GDLM 76 (block 136) that every tenth frame passes; solved in 3 s now, "not beatable" before.
- The every-frame search still goes first where it works: on GDLM 99 / 130 / 131 (40-48 s) it takes 15-30 s against 1-2.5 s, but the
  coarse route of GDLM 99 has 63 presses against 54. `{ coarse: true }` where any route will do.
- What has fired is compared (lib/runcache.js) and written into the search's keys (`LISKEY`) once per list, not once per state; the
  prison tools copy states with `GD.cloneState`. tests/prisonv4.js over 7 min -> 104 s.

## A deco-only change (2026-12-01, Evgeni: "no 14minutes" for a Hellgate re-deco)

The deco pass alone (`decochunk.js build --spec specs/44_hellgate_short.json --only h` = make.js --look on the saved route)
took 99 s, 81 s of it lib/natural.js re-planning the saved route to place the jump marks. A saved route stamped with
today's planner already IS that plan, so --look now uses it as it is: 99 -> 14 s (the rest: structure deco, the viewer index
7 s, the replay check). The 14 min he saw was a whole `typebuild --run` (sections, make, fix passes, judge, sheets) for a
look change: a look change needs only `decochunk.js build --only <letter>` (or `make.js <spec> --look`), never a layout run.

## The tower and the after-make fixes (2026-11-30, Evgeni: "whats taking stuff so long i thought we got fast on genertors")

`towerlab.js --side faces` (TowerOfSkill, 5 floors, each floor a small typebuild of 3 sections), cloud, profiled: **23.8 min
cold**. tbFloor (the floors) 1015 s of the main process's 1280: 37 floor builds for 5 floors -- floors 3 and 4 built all 12 tries,
none met the dead-time limits, and the forced pass kept their best (built a second time). Inside the builds: the seed pools
(16 generations a section) 394 s, the timing knob on every try's chosen seeds 187 s, checks 133 s; the generator's own
skip-blocking replays (sectiongen unhold) 157 s. After the floors, lastfix 187 s: a whole-level difficulty score each round.
Cut:
- **no tries in vain** (towergen `floorPatience`, 4): once the slack is on and the best try is within it, or 4 tries in a row
  have not beaten the best, the best is kept now; the forced pass reuses the best try's typebuild result (no second build).
- **lastfix**: spots tried first where the moved press really runs (its kill box on the moved player's path); after the first
  round only the last presses' windows are measured (the stretch medians kept).
Same floors, same level, warm caches on both: **7.7 -> 3.4 min** (20 floor builds, was 33).
typebuild --run's after-make fixes (slides, last clicks, dead ends, spikes on nothing, flat ground) each made the level again
when they added anything (~25-140 s each, the short Hellgate: 3 remakes, 3.5 min): now slides + last clicks + dead ends run on
one level and make once, then spikes on nothing + flat ground and make once (`brief.fixBatch: false` = one at a time; a batch
whose make fails goes back to one at a time).

## The full Hellgate, cold (2026-11-30, Evgeni: "50 minutes? we aimed for 5")

The full 195 s gameplay (`briefs/44_hellgate_seeded.types.json`, 29 sections), cold (no check / generation / fairness cache),
4 jobs, on the code of "Under 10 min cold": **126 min**. The layout 33 min (first build + 2 align passes + knob build, ~8-10 min
each; ~5.5 min of every build is generating pieces again with the generation cache off), make ~52 min, make again ~38 min.

**make on the full level: ~50 -> 8 min.** Its solve is 1-2 s (the pieces' presses + 0-1 local searches); a profile showed the
rest was the whole-level natural plan (solutions.js humanPlan) re-planning a route that is already the pieces' own planned
presses. Now a seeded route with at most 3 join repairs is taken as the human route when it clears, skips nothing and has no
jump over nothing (`GDLM_SEEDED_HUMAN=0` = the old way). Left in the 8 min (profile, 510 s sampled): 388 s measuring the
saved route's 247 timing windows (solutions.js put -> difficulty `survives`), the rest sightread, deco, writing.

Next, in order of size: the saved route's windows from the sections' own checks (each section's winner is checked in full
already) instead of measuring them again; one make instead of two (the slide spikes placed in the sections); generation once
per run (an in-memory layer under the gencache, so align / knob builds never regenerate a seed); then the align passes.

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

**Make and judge report, second round (2026-11-29, cloud, GDLM 78 Two Moons, no saved route):**
- make.js plans the human route ONCE (tools/solutions.js `humanPlan`) and uses it for the jump indicators, the saved
  solution and the prejump check; sightread judges the saved route with its windows (`routeOf`) instead of solving the
  level again. **Cold make 42 -> 19 min** (natural plan 1432 -> 597 s, sightread 398 -> ~0 s, the solve 298 s). The
  indicators now follow the human route (the one the viewer replays), not a plain naturalPlan; on GDLM 78 the prejump
  check still reads "sight-readable".
- report.js judged fairness on a third natural plan and measured every window again: 77% of its 12.7 min. It now
  judges a saved human route as it is, as score.js does. **Report 12.7 -> 1.7 min**, same layout score, same 6 unfair
  spots (one moved a block), ~43 -> ~44 attempts.
- So Two Moons v12's 2.5 h after its sections (make + judge, before these fixes and the end-sign fix): ~42 min make,
  ~13 min report per run, more than one run of each (the v12 build was redone after portalpass --fix and re-dressed),
  plus the deco checks. Today the same make + report is ~21 min.

Where a make goes now: the natural plan's flying stretches (lib/natural.js `fly`, 574 s: it runs solveSweep per
stretch), the solve (298 s), window measuring (242 s); `fireTriggers` is still 27% of all stepping.

## Ideas weighed (Evgeni, 2026-11-29)

- **"Solve it like a human sightreading, one pass"**: that is what the planned presses already are (typebuild's
  `seedPresses`, tools/seedsolve.js: the plan is played and the search runs only where it dies). On Hellgate the solve
  itself is 3.4 min of a 50 min make; the rest was repeat work (now cut). A softer first pass for levels with no plan
  (presslib's learned presses) helps the solve, but the solve is no longer the big part.
- **Solve by section, in parallel**: cut where the state is known (a cube on flat ground: y and vy fixed; right after a
  mode / speed / gravity portal), solve each part in its own process (tools/lc_batch.js already runs parallel
  checks), join with lib/incsolve.js solveWithCache, re-solve a seam locally where exit and entry states differ. The
  best target is the natural plan's `fly` (the biggest stage, and its stretches are independent between portals),
  then main-level solves (Hexagon Force, Deadlocked: hours). Not built yet.

## Next wins (not done)

1. ~~Plan the human route once in make.js~~ done (2026-11-29, above).
2. Beat-alignment passes: keep each section's chosen seed and only re-check sections whose length changed (4 passes
   on Hellgate; the on-disk MEMO misses because the lengths move).
3. ~~sightread.js re-solves the whole level~~ done: make.js hands it the saved route.
4. ~~The serial re-checks in typebuild (slide spikes, facing spikes) as a batch in lc_batch.js~~ done 2026-11-30 (above).
5. Mains: Deadlocked / Fingerdash resumes take 2-6 h; the trigger fix should help them (not measured on the PC yet);
   their estimate keys are 10-40x off (runaway flags every time).

## Sweep grain (2026-11-29, Evgeni: "how grained do we test the clicks in the solver")

The sweep (lib/physics.js solveSweep) lets the button change every K = 4 ticks (one 60 fps frame: the game's own input
grain with Click Between Steps off) and keeps the best 6000 states, merged by y (1 unit) and vy (0.5). Timing windows
are then measured tick by tick (240 Hz). `node tools/sweepgrain.js <level> --every 4,8,12` on GDLM 78 (cloud):

| every | s | clears | presses |
|---|---|---|---|
| 4 (1 frame) | 357 | yes | 113 |
| 8 | 258 | yes | 118 |
| 12 | 182 | yes | 123 |
| 20 | 116 | yes | 128 |
| 40 (10 frames) | 12 | yes | 109 |

### Coarse to fine (Evgeni: "start with some not that per frame search ( even like 10 frames !? ) ... if not backtrack to lower grained")

`solveSweep(w, { coarse: true })` (check.js, so make.js): a 40-tick sweep; where it dies, a fine zone (every frame) from
20 blocks before the death to 5 after, and the coarse sweep again (up to 4 zones, a zone widened when it dies inside one);
then the 8-tick sweep, then the 4-tick one. Same 6000 states and merge, so a coarse sweep is cheaper per tick AND
explores far less. `node tools/sweepgrain.js <level | official:N> --every coarse,4`, cloud, 2026-11-29:

| level | coarse | zones | 1-frame (K4) | presses coarse / K4 |
|---|---|---|---|---|
| GDLM 78 Two Moons (60 s, many modes) | 13.5 s | 0 | 357 s | 109 / 113 |
| GDLM 76 Night Shift | 27.5 s | 1 (blocks 116-141) | 278 s (K8 212 s) | 71 / 82 |
| GDLM 73 Sunny Streets | 13.6 s | 0 | 260 s (K8 160 s) | 76 / 69 |
| GDLM 44 Hellgate | 10.1 s | 0 | 154 s (K8 112 s) | 54 / 58 |
| GDLM 77 physics lab | 12.6 s | 0 | 100 s | 24 / 21 |
| GDLM 79 dual lab | 61.6 s | 0 | not done in 25 min | 101 / - |

Fewer presses is fine: the human plan (solutions.js humanPlan) re-times every press after, so the sweep's route only seeds
it. A level where 10 frames never finds the way pays the coarse tries on top (seconds each) before the old ladder.

**Bigger merge buckets** (Evgeni: "similar to Go and chess ... hash maps"; the sweep's state map is that table):
`loose` merges y to 3 units and vy to 1 (was 1 and 0.5). Coarse pass, cloud: GDLM 78 13.0 -> 9.1 s, 73 16.4 -> 8.1 s,
44 12.3 -> 7.4 s, 76 30.1 -> 11.8 s; all clear, presses within 4. On by default in the 40-tick pass (the fallback
ladder keeps the fine buckets).

**Where the steps go, by mode** (`sweepgrain` byMode: share of state steps vs share of sweep ticks). GDLM 78: ship 24%,
UFO 29%, swing 22%, wave 20% of the steps; cube 3% of the steps for 18% of the ticks. GDLM 73: cube 23% of the steps for
57% of the ticks, ship + UFO 62% for 17%. The flying modes hold most of the states (every height is open to them).

**A coarser ship grain** (main-levels thread: the human ship plan dwells 64-96 ticks): `--modek '{"ship":80}'`, on top
of the loose 40-tick pass. GDLM 78 9.1 -> 14.7 s (one fine zone opened), 73 8.1 -> 8.1 s, 44 7.4 -> 6.1 s; ship + UFO at
80: 49 s / 8.6 s / 22 s (fine zones everywhere). Not a win on our tight corridors, so off by default; worth trying on
open mains (Stereo Madness).

**The grain as a tier check** (Evgeni: pros press frame-perfect at 60 fps, finer is impossible): no search goes under
1 frame, and check.js prints the grain that found the way. "only the 1-frame search found a way" = too tight for Easy /
Normal; fine zones name the spots that needed 1 frame.

**Benchmark: Stereo Madness cold solve** (Evgeni: "stereo madness solved in 1.3 seconds"): no saved route, no cache,
`node tools/sweepgrain.js official:1 --every coarse,4` on the PC (main levels are local only). **Measured 2026-11-29 (main
e0be5dbb, PC with 1-2 other heavy jobs running): coarse 47.8 s (clears, 59 presses; it used every 40 ticks, no fine zones),
every 4 ticks 110.1 s (clears, 39 presses).** Against the 1.3 s target: 37x off for coarse, 85x for the fine sweep. The coarse
route takes 20 more presses than the fine one (a coarser grid lands presses where a finer one would hold through), so it is
a start, not the human route. Log: local/logs/mains_run/sweepgrain1.log.
Mains (difficulty_solve) still use the fine sweep.

### Deco triggers skipped in the search (2026-11-29)

The profile showed 18% of a coarse sweep in `fireTriggers`: every state fired every deco move / rotate / spawn on its
own and copied `s.fired` for each. `markLive` (lib/physics.js) marks the triggers that can touch gameplay (a group with
a hitbox object, a live trigger's target / centre / followed group, spawns and toggles reaching live triggers); the
sweep fires only those (`GDLM_GAMEONLY=0` = all). Same routes byte for byte, coarse sweep in the cloud:

| level | before | after |
|---|---|---|
| GDLM 78 Two Moons | 8.4 s | 5.7 s |
| GDLM 44 Hellgate | 7.0 s | 5.4 s |
| GDLM 73 sunny streets | 7.5 s | 5.6 s |

### Flying, the calmest corridor (2026-11-29)

Evgeni: flying is "so free ... reduce the flying into a cube game". First step: in the coarse pass, the flying front
(ship / wave / swing / UFO, not duals) keeps only its 16 calmest states (`flyCap`: fewest skips, most room to the nearest
wall, fewest presses), the rest of the front as before; inside a fine zone the whole front. If that pass dies, the cap is
dropped and the usual zones / ladder follow (a gamble: worst case about the uncapped time). Coarse sweep, cloud:

| level | uncapped | flyCap 16 |
|---|---|---|
| GDLM 78 Two Moons | 5.4 s (414k steps) | 2.8 s (133k) |
| GDLM 44 Hellgate | 5.4 s | 3.3 s |
| GDLM 73 sunny streets | 4.9 s | 2.6 s |
| GDLM 77 physics lab | 4.8 s | 1.7 s |
| GDLM 76 night shift | 6.8 s | 6.9 s (capped pass died, uncapped after) |
| GDLM 79 dual lab | 36.9 s | 31.7 s |

Caps of 4-12 die more often and their reruns cost more; 24 was no better than 16. `--flycap N` / `--flymerge Q` in
tools/sweepgrain.js (flyMerge, coarser buckets in open air, gave ~1.2x alone and nothing on top of the cap: off).
Next: a corridor planner (which gap per column) and a controller that follows it, the fine search only where it fails.

### The solving performance workboard (2026-11-29)

`link:solveperf` (`tools/solveperf_page.html`; private: main-level numbers go on it).
Evgeni: "a solving performance workboard ... stereo, jumper, cluterfunk, deadlocked ... the initial breakdown of the
toplevel, per section, and then we will see the next level of details". Data lives in its db: `levels/<id>` = the JSON of
`node tools/sweepgrain.js <level | official:N> --every coarse --json <out> --name "<name>"` plus `kind: "main" | "ours"`
(main ids: stereo-madness, jumper, clutterfunk, deadlocked); `mains/mNN` = one row per main level for "All 22 main levels" ({n, name, cpu s, ok, pct, state done | running | queued, where, label}: update it when a PC full solve lands; Evgeni 2026-11-30 asked for all mains there, in short bar rows, no long tables); `genprof/latest` = local/genprof/summary.json of
`node tools/genprof.js` (one section of each type through make + planCheck + lazyCheck + layoutcheck.check, time split by
stage). First generator run (60 cols, normal, 2 seeds, cloud, 16 min): solve 77%, difficulty 11%, natural plan 10%, the
generator's own code under 1%; dual 200 s a piece, fly 83 s, the cube types 3-5 s. The section check solves each piece
from scratch at K4 though its planned presses already clear it: the next generator win.
Also from the Hellgate thread: typebuild's "portals off the beat" passes regenerate and re-check every section (~55 min a
pass on the full 30-section brief) -- Next wins 2 above.

### Section check: the coarse solve (2026-11-29)

tools/layoutcheck.js check() now solves with `{coarse: true}` (`GDLM_LC_FULL=1` = the old full 1-frame sweep). genprof,
60 cols, normal, seed 1, cloud: fly 101 -> 46 s, flappy 34 -> 7 s, my-mwz1890c 44 -> 2.6 s, dual 261 -> 28 s; wave and the
cube types unchanged (wave's time is the natural plan; cube-only pieces use the exact solver). tests/sectiongen.js passes.
New since 12:16 (0ae5858, tuneWindows): the generators' own planCheck calls -- 600-2000 per cube / ball piece, 6-18 s each,
~75% of those pieces now; reported to the generators thread. genprof labels them "generator: plan check".

Per-section grain (`sweepgrain.js --grains`): each section of the route solved alone from its start state at every 80, 40,
20, 12, 8, 4 ticks; the coarsest that clears is its "grain" on the workboard (Evgeni: "its good indication for ship wave
section how low grained can you go"). GDLM 78: cube / ball 20 frames, every flying section 10 frames; ~10 s for the level.

## Aiming ahead, tried (2026-11-29)

Evgeni: "reduce the flying into a cube game", "if i need to fly to a corridor up i see it early like 3 seconds ahead".
Tried as a ranking inside the flyCap sweep: `GD.aimTable(w, lo, hi, h)` reads each flying band as a grid (blocks x
15-unit rows, a cell shut where the player's box would touch, up to 2 rows a block, rows near a wall cost more, the
middle free), a backward cost-to-go to the next portal, and the sweep (`opts.aim`) keeps the flyers with the lowest cost
at where they are and where their line goes in 24 ticks (`aim: "dead"` = only drop the ones the grid calls a dead end).

Result (cloud, coarse pass only, flyCap 16): GDLM 73 clears either way (2.7 -> 1.9-2.3 s), but GDLM 78 and Hellgate
44 clear without aim and DIE with it, both variants. Two reasons: ranking by one line makes the 16 kept flyers alike
(the cap needs them spread out), and the grid is wrong in places (it marks reachable states as dead ends: moving
objects, passable objects, the coarse 2-rows-a-block climb). So it stays off; `--aim` in tools/sweepgrain.js tries it.

Where it belongs instead: the human route, not the search. Evgeni (2026-11-29) on Clutterfunk's ship: "slightly easier
to fly through the middle", and "i am not THAT good at controlling so sometimes i do 'adjust' with the ground/floor
... flying perfectly through the middle is hard for me. its very possible by better players". So the search finds any
clear fast; the route planner (lib/natural.js) picks the line by skill: a mid player rides floor / roof as resets, a
better one holds the aim line through the middle. Next: aimTable as the target line in the natural ship / wave plan,
with a skill knob, checked against his real ship inputs (the main-levels thread is pulling them from the PC logs).

### Our own flying test layouts (cloud)

`node tools/flylab.js [--seed N] [--gap A,B] [--speed 2|3] [--check]` -> levels/lab/gdlm_flylab_a.gdlvl (mini ship, 3x,
a 3-row corridor that turns every few blocks: Clutterfunk-like) and gdlm_flylab_b.gdlvl (ship 1x, walls every 12 blocks
with one 5-row gap far from the last: Clubstep-like aiming). The flying planner is worked on these in the cloud; the
mains on the PC only confirm. Coarse solve, 2026-11-29: A 7.9 s, 107 presses, 1.14 M steps (a 4-row gap: 0.9 s, so
the corridor's width is the cliff); B 3.1 s, 32 presses, 1.7 M steps (most of it the open air between walls).

Layout M (`--only m [--speedm 2] [--coinsm 0.8]`, 2026-11-30): a mini cube over steps, pits, floor spikes and low
ceilings, for Clutterfunk's mini-cube cost (Evgeni: "i wonder why its hard"). It solves in 0.4-0.9 s on the seeds that
clear (10-15 presses), so it does NOT reproduce Clutterfunk's last stretch (blocks 814-986: 1528 states at once, grain 20).
Coins (`--coinsm`: secret coins over the spikes) cost under 0.01% of the steps; their bit now enters the merge keys only
when the solve must take coins (needCoins; lib/physics.js COINKEY), since a plain solve need not keep twins apart by a coin.

### What keeps the front wide

`node tools/frontwhy.js <level | official:N> [--from B --to B]`: at the widest fronts in a window, how the states differ
per part of the merge key and how many would be left with that part left out or made coarser (numbers only, so it runs
on the mains on the PC). Clutterfunk (official:11 --from 814 --to 986, PC 2026-11-30, coarse: clears, 2.23 M steps): the
widest fronts there are ~215-230 states (not the 1528 the sweepgrain run logged; its options differ, open), all distinct,
at ~50 heights over 5 blocks (y 87-394) and vy -15..15. Left out of the key, y leaves 21-30% of them, the orb flag `ring`
53-62%, y to 15 units 69-74%, vy 93%; held, gravity, used objects and coins ~100% (they split nothing). So the mini cube's
cost there is many live heights with orbs, not twins: the next try is a looser y bucket in open air for the cube (as
flyMerge does for flyers).

### Aiming, round 2 (same day)

Three fixes to the grid: a block shuts only the cells whose middle its box covers (it had shut its neighbours too, so a
turning 3-row corridor read as solid); speed and size portals no longer end the look-ahead (the ship portal's band
started with no aim at all, and the open-air rule sent every flyer up); and flyers within 8 blocks of a corridor under
6 rows (`tight`) are never capped -- the cap is for open air only. `aim: "line"` ranks by distance to the grid's best
line (the middle of the cheapest rows) instead of the cost. Coarse solve, cloud:

| level | plain cap | aim | aim line |
|---|---|---|---|
| flylab B (aiming, Clubstep-like) | 2.7 s | **0.8 s** | 0.9 s |
| flylab A (3x mini corridor) | 7.3 s | 7.8 s | 7.1 s |
| GDLM 78 | 2.6 s | 4.7 s | 4.7 s |
| Hellgate 44 | 3.2 s | 3.3 s | 3.5 s |
| GDLM 73 | 2.7 s | 3.2 s | 3.4 s |

All clear. So aiming pays where the answer is "be at the right height early" (B), costs where the plain cap already
had it right (78: more flyers kept by `tight`). Still opt-in (`--aim` in sweepgrain). A (the tight fast corridor) is
not a ranking problem: the whole level is tight, and the K8 front (2504 states) is the real cost there -- merging
near-twin states in a corridor (by y and vy relative to the line) is the next thing to try for it.

### The backtrack tries loose K8 first (same day)

When the coarse pass fails, the fallback now runs K8 with the loose buckets (y 3 units, vy 1) before the plain K8
(`opts.ladder` default `["8L", 8]`). flylab A (3x mini corridor): 7.3 -> 3.0 s (front 2504 -> 575 states, 116
presses instead of 107). A failed loose pass costs about a third of the plain one. Clutterfunk on the PC fell back to
K8 (75.6 s): the first main to re-time with it.

### The coarse pass resumes from a save, and refines longer (same day)

Evgeni on Deadlocked (coarse 40 + five fine zones, still dead after 4 rounds, then the whole level at 2 and 1 frames:
51 min): "we straight go down from 10->1?", "the whole point of checkpoints and sections is just to redo things
quicker". Now: the sweep saves its front every 480 ticks (`opts.snaps`; nodes never change, so a save is a list copy),
and each zone round carries on from the last save before the zone that changed (`opts.resume`) instead of from the
level's start; up to 8 rounds (was 4); and it stops refining when the zones cover a third of the level (hard all
through: the whole-level ladder is cheaper then). Tried and dropped: making a zone's merge stricter on each death in
it -- under the 6000 cap the bigger front loses the good states (flylab A 2.7 -> 31.6 s). Cloud: no change on levels
that clear in the first rounds (GDLM 76 8.3 -> 7.9 s, its prefix is cheap); the gain is on many-round levels like
Deadlocked (PC re-time pending). `GDLM_NORESUME=1` = the old full reruns, `GDLM_ZDBG=1` prints each round's zones.

## The cloud bench (2026-11-29)

Evgeni: "we need to make some layout which is not too easy. or sets of layouts so we dont have to wait for pc".
`node tools/solvebench.js run [--label L] [--vs L] [--only re]` solves a fixed set of 19 cases the way layoutcheck
does (`GD.solveAny` coarse) and streams local/solvebench/<L>/results.jsonl + summary.md; `--vs` gives each case's
ratio against an earlier run. The set: 13 frozen files in levels/bench/ (`solvebench.js make` rewrites them: the
flylab corridors -- 3x / 2x mini at 3 rows, 3x at 4 rows, two seeds; the aiming band at 5 and 4 rows -- and the
generators fly, wave, flappy, ball, staircase, opencube, dual at the insane tier, 120 columns), plus GDLM 78, 44, 73,
76, 77, 79 as they are. Whole run ~90 s in the cloud; run-to-run noise is about +-15% per case.

First find: a cube-only piece went to the exact solver first (fewest presses), then firmUp (every click's window
replayed tick by tick) and a skip check -- 8-9 s of extra work where the coarse sweep alone takes 0.5 s. With
`coarse` (layoutcheck, the bench) solveAny now goes straight to the sweep: staircase insane 10.4 -> 0.4 s, open cube
6.2 -> 1.0 s. make.js's own solve (no `coarse`) is unchanged.

Aim as a default, measured on the bench (`GDLM_AIM=1 node tools/solvebench.js run --vs coarse-cube`): wins on the
aiming band (2.7 -> 1.1 s), flappy insane (1.7 -> 0.6 s), fly insane (1.6 -> 1.3 s); losses on GDLM 77 (1.7 -> 5.2
s) and 78 (2.3 -> 3.4 s); the bench total about the same. So it stays opt-in: `GDLM_AIM=1` (or `line`) turns it on
for any solve. On the PC, Clubstep: 97 s plain -> 41 s with aim.

### Dual: one copy of player 2 a tick, not two (2026-11-29)

lib/dual.js dualStep copied player 2's fields twice a tick (own() into q, then own() again into s.p2) with for-in loops and
a fresh key array. Now q (a `{ ...p2 }` spread, shared fields overwritten) IS the next p2, and the copy loops are indexed
over hoisted arrays. Same fronts and presses (GDLM 79: 101). Cloud bench: gen_dual_insane 7.3 -> 5.4 s, GDLM 79 dual lab
31.6 -> 25.7 s. What is left (profile): dualStep self 27%, GC 21%, clone 11% -- the state copies themselves; next would
be a smaller state (player fields in a flat sub-object stepped in place).

### Moving objects: a list per column, not a scan of all (2026-11-29)

Evgeni: "work on smaller sections on layouts ... no need to wait on pc for full main levels". Deadlocked's cube parts cost
57 us a step on the PC; the cloud stand-in is tools/flylab.js layout C (a 2x cube held under bobbing spike bars on move
triggers; `crowd` = more moving blocks a bar), bench cases `move_c_1` (90 moving objects) and `move_c_crowd_1` (990).
The step cost grew with the level's moving-object count: nearDyn scanned every moving object each call (9 us a step with
90, 32 with 990). Now it keeps, per 30-unit column, the moving objects whose reach meets it (built on first visit, in the
same order), and a moved copy is kept on its object while its offset stays (no copy a step for a parked group). Bench,
same presses and steps on all 21 cases: move_c_crowd_1 1.88 -> 0.75 s, move_c_1 0.62 -> 0.38 s, the whole bench 75.0 ->
68.7 s. Tried and dropped: a moves-only shortcut past poseOf (no gain, and (x + dx) - x is not always dx in floats).
Next: re-time Deadlocked on the PC (confirmation only); a y cull of far moving objects needs every caller checked first.

**The long levels** (`run --modern`, 2026-12-23): the 24 cases above end in 0.1-15 s, so a slowdown on a real level of today did not show.
`--modern` solves six instead, on the play world, from nothing. The search before and after "Passes
that start over" below, run side by side at the same time: 116 smooth flying 27.8 -> 7.7 s, 113 Rainbow Road's bare layout 40.4 -> 11.5 s,
121 the full Hellgate (3:51) 58.7 -> 19.2 s, 44 the older full Hellgate (not one of the six) 35.2 -> 19.0 s. All six clear at the same grain; five give the same presses, the full Hellgate
327 against 326 (two lines that count the same, met in another order).

**Passes that start over** (2026-12-23). `node tools/sweepgrain.js <level> --every coarse --passes` prints every sweep a solve took. On a
long level most of the time went into passes that play again what the one before had played:
- After a strict pass (no portal skipped) fails, the same search runs with skips allowed. That was the whole search a second time, to add
  the few lines the strict one had dropped at a skipped portal. Now the strict pass leaves a log: each dropped line, and per tick from the first
  of them the keys its front held, what changed in the portals' reach and how many flyers it kept. The second pass plays only the dropped
  lines and loses a line where a strict one had the same key (a line with no skip always wins there), so its result is the one the
  whole search gives. No dropped line: no second pass at all. The full Hellgate's steps 5.55 M -> 1.89 M, 113's 3.73 M -> 0.74 M.
  The whole search still runs where the log cannot speak for it: over 1e6 keys, a front cut by the cap or by the dual mirror rule, a
  goal or a corridor (`goal`, `keep`), a strict route turned down at the end. `GDLM_SKIPLOG=0` = always.
  Tried first and dropped: the dropped lines alone, without the keys. Lines a strict twin should have ended lived on and changed the
  grain and the route (fly_a_g3_s2_1 3.4 -> 11.6 s).
- A line that does not split is stepped in place; only a split copies the state. Each tick used to copy every state and keep it for
  good. The button's changes hang on the line as a chain instead of a parent per tick. Turned gameplay still copies (skipsTurned reads
  the state before the step). Same presses, grain and steps on all 24 short cases.
- What is left: the pass that wins is now most of the time. Next: several grains at once in workers (tools/winpar.js has the pattern),
  and the key strings (`fkey`).

## Per section, one level deeper (2026-11-29)

Evgeni: "the next level of details breakdown of section, per level". `tools/sweepgrain.js --json` gives each section a
`detail`: the real seconds the search spent there, µs a state step, the mean front, the share searched again in a later
pass (fine zones, the K8 / K4 ladder, the skip check), and the work that led nowhere split by how its line ended (wDead /
wMerge / wCut: when a line dies, loses a merge to a twin or is cut, the steps it ran since it split off at a click point).
A first "kept" column (steps alive at the next tick) sat at ~98% everywhere -- a line only splits at click points, so
nearly every step lives one more tick -- and was dropped. Counters in lib/physics.js (`SWEEPSTATS.*ByCol`), only when the
caller gives the arrays, so normal solves pay nothing. On the board each level card has a "what the steps did" table.
First reads (cloud): GDLM 79's dual cube parts cost 26-35 µs a step against 11 for solo cube; GDLM 76 ran 5 passes, so
75-100% of everything after its UFO was searched twice. Dead-end work ends mostly in merges in ship (GDLM 76: 96% of its
ship dead ends are twins: duplicate work) and in deaths in wave / ball / swing (61-73%): the ship is where a coarser grain
or an earlier merge would save work; wave and ball pay for obstacles.

## Deadlocked on the PC, before the moving-object fix (2026-11-29, PC run f7dd15d9, `sweepgrain --grains`)

3783 s, clears, 223 presses. The coarse pass's 8 fine-zone rounds reached blocks 16 / 37 / 82 / 204 / 309 / 385 / 399 /
424 / 439 -- from round 5 each gains only 15-25 blocks -- then it stalled at 439 and the every-4 fallback ran the whole
level: 85.3M steps at 44.3 µs a step, the front at the cap. That fallback is most of the hour. Steps vs level time per
mode: ship .29 / .08, ufo .24 / .10, robot .18 / .07, wave .18 / .14, cube .07 / .44, ball .04 / .17. Section 16 needs
grain 4. Next: a zone round that gains under ~30 blocks should widen its zone or resume from a checkpoint near the stall,
not hand the whole level to the every-4 pass. The PR 119 re-run (39fda66d) gives the after numbers.

## A rebuilt level took the incremental path (2026-11-29)

Hellgate's 180 s gameplay make (`specs/44_hellgate_gameplay_seeded.json`, 205 seedPresses) ran 70+ min with no output.
The level file already existed with a saved route, so tools/check.js tried `incsolve.fromBase` before the seeds. A
typebuild rebuild changes gameplay everywhere, so that meant a fine-grain sweep from the first change to the end, up to
6 tries (backoffs 1/3/8 s x caps 100/full); the seeded solve of the same level takes ~3.4 min. Now: with seeds in hand
and a gameplay change wider than 60 blocks (or a header change), check.js runs the seeded solve first; a small edit or a
deco-only change still goes incremental. Each path prints a "solving: ..." line as it starts, so a silent log says where it is.

## Refine from the save (2026-11-29)

When the coarse pass's fine zones cover a third of the level, it gave up and ran the K8 / K4 ladder over the whole level
from the start. Now the ladder first carries on from the coarse pass's save ~2 zone lengths (5 s) before the death that
stopped it (`bailX`); only when that finds nothing does it start over. The resumed front is real states, so a route found
is a real run. flylab E (spiked ship patterns, 27 s): 61.5 -> 38.1 s (steps 5.1 M -> 3.5 M); the 24-case bench otherwise
unchanged (label `tail` vs `dyn1`: 68.7 -> 71.6 s on the same 21 cases, noise). What is left on E is the coarse zone
rounds themselves (~34 s): open rooms where the coarse pass keeps every height, then dies at the tight corridor after a
gravity flip -- the case for aiming in the coarse pass (Evgeni: "in such stuff we need to somehow see ahead and aim").

Seeded repairs (tools/seedsolve.js) now try the coarse ladder before the 1-tick sweep (flylab E with 6 of 53 seeds dropped: one repair to the end of the ship stretch, 155 s at 1 tick -> 5.9 s coarse), and print each repair as it ends
(make.js / check.js pass `verbose`). Hellgate's seeded make had sat 30+ min silent in 1-tick repairs; its seeds first die
at block 191.9 in a UFO stretch, which a repair searches to the stretch's end.

A dead join ends fast (2026-11-29, Hellgate make10: a generated join at block 1926 with no way through cost 169 s + 365 s of
1-tick repairs and still failed). Once a 1-tick repair finds nothing past the death spot, the further-back windows try only
the coarse ladder, and the repair ends with "nothing gets past it: likely a dead join" (the join is the generator's to
fix, typebuild's BANDED gate there). Test: `node tests/seedsolve.js`.

## One section rebuilt, the rest pinned (2026-12-01, `typebuild --section`)

Short Hellgate (46 s, 6 sections), cloud, 4 jobs. Whole build: 16.7 min (layout 7.1 min of it, the robot section alone
266 s of generation; fix passes with 2 rerolls 7.5 min). `--section 3` (the wave): **3.8 min** -- sections 11 s (the five
pinned ones from their seed, the robot after it regenerated in 6 s for its new way in), make 50 s, fix passes 88 s, checks
77 s. The map differs only in columns 245-258, inside s3. What is left is whole-level: make's solve + deco (50 s) and the
checks (77 s); next win = checks and fix passes limited to the changed columns.

## Section rebuilds keep the fixers' work (2026-12-01, GDLM 100 Clubstep, 90 s, 15 sections)

A `--section` rebuild of 5 sections took 51 min while the sections themselves took 129 s. Two causes:
- **The fixers redid the pinned sections.** typebuild writes the spec fresh, so every spike slidefix / lastfix / deadend /
  landskip had placed in the pinned sections was gone and found again, each round followed by a whole-level make.
  `carryFixes` now puts the old spec's fixer objects back in each pinned section whose generated objects came out the same
  (moved by how far the section moved); a pinned section that changed gets its fixes found again. 20-31 kept on GDLM 100.
- **The beat report was 42% of every make** (profile of a 71 s make: `beatReport` -> `SYNC.pressWindows` 29.9 s, printed
  only). typebuild's makes set `GDLM_MAKE_BEATS=0`; a make run by hand still prints it.

Measured: a make inside typebuild 191-243 -> 88-114 s; the full cold build (8 modes) 54 -> 43 min; `--section` of 2
sections 19 min. What is left in a section rebuild: a reroll round (~6 min: make, slidefix 64 s, lastfix 43 s, two makes),
the judge 169 s, slidefix still measuring the whole level. Next: run the fixers only over the rebuilt sections' columns.

## Tower: one section of one floor (2026-12-01, `towerlab --section F:mode` / `--keep`)

The v23 layout (3 floors: opencube+ball+ship, cube+robot+wave, cube+ship+ball+spider), cloud, 4 cores. Fresh, cold caches:
1492 s (floor 1 alone used its 10 min budget: 5 tries, 4 dying at a join). `--section 2:wave` from the floor record (floor 2
built once, its wave on new seeds; floors 1 and 3 from the record): **170 s**. `--keep 1,2,3`: 140 s -- the floor of what a
tower build costs today (route, lives, sealing, deco after the floors). So a one-section redo costs ~30 s of its own. Before
the record, pinned pieces were not bit-for-bit (the join-length guess and learned entry offset differ by build; the forced try
reused an earlier try's typebuild result with a later brief): fixed by `sectionsInfo[].gen` and the per-try brief.

### Where a cold 90 s build's time goes (GDLM 100 Clubstep, 2026-12-01)

From the TIME TABLE that typebuild prints at the end of a run (logs v2 and v4; the parser is ad hoc, the numbers come straight from those lines):

| stage | v2, 54.1 min | v4, 42.5 min |
|---|---|---|
| re-makes after fixes / rerolls (9 makes of the whole level) | 23.4 min, 43% | 14.9 min, 35% |
| generating sections (first build, align, knob, join-check rebuilds) | 10.4 min, 19% | 10.8 min, 25% |
| fixer checks (lazy slides alone: 2.8 / 6.8 min; last clicks, landings, dead ends ...) | 6.0 min, 11% | 10.4 min, 24% |
| reroll rounds: new sections | 9.6 min, 18% (one round 557 s) | 1.8 min, 4% |
| judge | 2.7 min, 5% | 2.7 min, 6% |
| first make (solve + deco) | 1.7 min, 3% | 1.7 min, 4% |
| final checks (view, joints, deco) | 0.3 min | 0.2 min |

The solve plus deco itself is about 100 s. Three quarters of the time goes to the fix and reroll loop: each of 3 rounds
re-makes the level twice and re-runs every fixer on the whole level. In v2 a make took up to ~4 min, before beatReport
was switched off inside typebuild.

Next wins, in order:
1. Re-make only the sections a fixer touched. seedsolve already has every section's route, so only that section and its
   joins need replaying.
2. Run the fixer checks (slides first) per section, in parallel with `--jobs`.
3. Fewer reroll rounds: generate it right first (GENERATOR_ISSUES.md).

## No fixing after the build (2026-12-01, short Hellgate copy, 46 s, 6 sections, cold, --jobs 4)

Evgeni: "the fixing ... adds a lot of quirks and inconsistent. i want the joining at least to be almost instant, with the solving
being the hard part". The fix passes (slidefix, lastfix, deadend, landskip, spikebase, portalflat, dropread) each bolted spikes or
blocks on and re-made the whole level: 7.5 of the 16.7 min cold build here, 15-23 of the Clubstep build's 43 min. Now
`tools/needs.js` runs their finders read-only: on each seed's own check (0.1-0.25 s a section, cached with the check) and once
on the built level (25 s). typebuild --run patches nothing and re-makes nothing for a fix (`--patch` = the old way).
Measured run (with 2 rerolls still on, since off by default): whole 16.9 min = layout 11.8 (of it the 2 reroll builds 5.6) +
make 0.6 + the reroll makes and finders 3.3 + checks 1.2. With no rerolls that run's stages add to about 8.5 min (not yet timed
as one run). Rerolls were dropped as the default: 12 findings -> 12 (not kept, make back), then 12 -> 9, for ~5.5 min.
A section swap (`--section 3`) since: 2.3 min -> 42 s: layout + join check 4 s, make 34 s, finders on the swapped part 3 s
(was 23 s: lastclick 16 s over the whole level), judge and sheets in the background (22 s). The solve is now the only real
step.
What is left is generation and checks: s4 (robot, my-mwzejbmf) 172 s generating, s1 (ship) 154 s of checks.

## GDLM 103's make: one jump over nothing cost 16 minutes (2026-12-03)

Evgeni 2026-12-02: "what takes so long for the generators these days". The full Hellgate rebuild (33 sections, 197 s) measured
5561 s: layout 2526 s (2,990 seeds solved, most thrown), make 2433 s, checks 460 s. A CPU profile of make (cloud, 27 min) put
16 min in `humanPlan` -> the whole-level natural plan. The seeded route (the pieces' own 257 presses, 0 repairs) was refused
for ONE cube jump over nothing at block 906. Now humanPlan drops such jumps and re-times the next presses
(`natural.js dropPointless`, the natural plan's own last step) before giving up on the seeded route; the repair cap also
grows with the level (a fifth of the pieces' presses, was 3). `node tools/seedwhy.js <spec> [level]` prints why a build's
seeded route is refused. Typebuild also puts the level in the viewer right after make, with the checks in the background.

## A machine restart costs only the section in progress (2026-12-03)

Two cloud restarts in one night each lost a whole layout run of the full Hellgate (~40 min). typebuild now journals each section
a build call accepts, the moment it is picked (local/typebuild_resume/<brief + arguments>.jsonl: call number, section, its pin
-- seed, place in the seed loop, tier, the width / entry it was generated at -- plus the leads the run started from). The same
command again pins those sections in each call (one seed each, cache hits, any generator code) and searches only from the
section in progress. Tested on the short Hellgate: killed after s2, the rerun printed `resume: 3 section(s)` and made s0-s2 from
one seed each. A clean finish deletes the journal; `--fresh` starts over.
**Only on the same generator code (2026-12-15).** A resumed pin is made "with any generator code" (gencache anyCode), so a
journal from before a generator fix brought the old pieces back: five Hellgate v13 restarts in a row rebuilt the 12:38 run's
smooth ship with its closed roof, and its grace check failed the same spot each time while the fix sat on main. The journal's
head now carries gencache's code key; a stopped run on other code (or with no stamp) is not resumed, the build starts fresh.


## A capped flying front keeps every height (2026-12-03)

lib/physics.js `CAP_SPREAD` (GDLM_CAPSPREAD=0 = off): when a flying sweep front passes its cap (6000), 70% is kept by rank and
the rest goes round-robin to each 10-unit height, best ranked first. Heaven And Hell's end wall has a one-block hole at the
top, reached by climbing early: the ranked cut kept only low states and the solve stuck at 99.6%; with the spread it clears
(`tools/sweepheights.js c167264 --from 24300 --fine`: the front's heights per column). Cloud bench (`tools/solvebench.js`,
spread_off vs spread_on): 24 of 24 ok, every case 0.89-1.10x (most never reach the cap).

## The orb skip solves capped (2026-12-04, layout stats thread)

A generated piece's time went mostly to `orbClicks` (tools/sectiongen.js): each orb placed is proven needed by a full
`layoutcheck` solve of the piece without it, and that solve also planned the natural route, slides, difficulty and windows,
none of which the test reads. Profiled (one robot piece at extreme, 113 s): 70-75% of make time in those solves.
- `layoutcheck.check(z)` takes `z.routeOnly` (return the solved route at once) and `z.deadline` (the coarse solver stops,
  `{timeout: true}`); orbClicks passes both: 2.5 s a solve (`GDLM_ORB_SOLVE_MS`), the whole orb pass inside `GDLM_ORB_MS`
  (6 s). A timed-out solve counts as "not proven needed": no orb there (the page's rule).
- Robot extreme 113 s -> 6 s, robot hard ~11 -> 9 s, flappy 10.5 -> 6.7 s, staircase 9.4 -> 7.6 s (one seed each, cloud, 4 cores
  shared with a sweep). Orbs per section before / after: GENERATOR_ISSUES.md "Layout stats".
- **Done 2026-12-05 (wins 1 and 2):** typebuild `--jobs N` now generates each section's seed pool in parallel first:
  `GC.record()` runs the pool's loop with every gencache miss written down (and answered null; what the loop learns is put back),
  `GC.prefetch()` makes them in N child processes (`tools/gen_batch.js`, sectiongen loaded once a child), up to 3 rounds; the
  loop then reads hits. Short Hellgate cold, first pass: generation 585 s serial (with other jobs beside it) -> 174 s in
  parallel + 98 s serial for the calls the recording could not foresee (a seed's second call after its first came back).
  `GDLM_GENPAR=0` = off. And the align passes stop at the first pass that is not better than the best.


## GDLM 110's hour: section generation, run one at a time (2026-12-05, 94 s Hellgate, 8 sections, cold, --jobs 4, pure)
Evgeni: "1 hour yeah? hmm". The time table of the pure rebuild (`"pure": true`, no deco) on the cloud's 4 cores:
- align pass 1 (gencache warm from a killed run): sections 299 s, of it generation 271 s (584 generator calls).
- align pass 2 (new leads = every piece new): sections 1517 s, of it **generation 1442 s (555 calls, ~2.6 s each)**;
  the solver checks of new maps only 40 s (164, these run on 4 jobs), seed scores 24 s.
- pass 3 and the knob build cost the same again; make + the checks come after.
So ~95% of a pass is `sectiongen.make`, called one seed after another in typebuild's seed pool (rankSeeds: 16 seeds a
section, genBoth also re-generates to aim the entry row), while `--jobs` only spreads the solver checks.
Next wins, in order: (1) generate the seed pool in `--jobs` worker processes (prefetch each seed's first call into
tools/gencache.js, the serial loop then hits the cache: ~3.5x on 4 cores); (2) stop the align passes when a pass is not
better than the best so far (pass 2 here was worse, worst 4.3 columns off the beat, and pass 3 still ran); (3) a
smaller pool (`seedPool`) once the generators pass on the first try (GENERATOR_ISSUES "Right the first time").
## Draft seed pools (2026-12-06)

typebuild ranks a section's seed pool by where each seed's planned presses come in and go out. Those ends do not move in
sectiongen's finishing passes, so the pool is generated with `make(type, {draft: true})` (orb clicks, free-click tightening,
slide closing and hazard gaps skipped) and only the seeds that get checked are made in full. Per piece 2-6x faster, same ends
on 15 of 15 test pieces; a 4-section 42 s test build 15.3 -> 4.9 min (pool generation 499 -> 63 s). Off: `brief.draftPool:
false` or `GDLM_DRAFT=0`. GENERATOR_ISSUES.md "GDLM 110 v4 leftovers".

## Objects and lag (2026-12-12)

Evgeni: "lets think a bit about object and other optimizations ... we probably can optimize many stuff". 40k objects is not a
hard cap (HouseAdventure 94k uploaded); lag is the limit.

**What GD pays for** (web: the GD docs at uhdanke.github.io/gd_docs, pages area_performance, collisions/performance_optimization,
extra_object_options; ludo.guide on object limits):
- Area triggers (3006-3024) re-apply every tick; area scale / rotate with object links are the worst.
- Collisions are checked every tick for the 100-unit chunks near the player, on screen or not: few solids / hazards per chunk.
- Move / alpha / rotate / scale / lock triggers walk every object of their group each frame they run, on screen or not. A
  colour-channel change costs one channel, not N objects.
- "Hide" still counts as drawn. High Detail objects are left out in Low Detail Mode.
- GD (and our viewer) cull an object by where its CENTRE is: a very long scaled object vanishes while its end is still in view.

**Measured on our levels** (`node tools/levelbudget.js <level>`, its "trigger work" line = objects x seconds per kind):

| level | objects | trigger work | heaviest |
|---|---|---|---|
| HouseAdventure | 93.6k (81k triangles 693) | lock 2.8M, move 1.3M | group 4171 (41k objects) shaken by 18 short moves; 8001 (17.8k) and 4102 (20k) locked to the camera 10-53 s |
| Hellgate 90 | 71.9k | alpha 314k | structdeco texfx pattern groups 6200+ (68 groups, 30k objects, 1.9k alpha triggers) |
| BoringAuto | 21.6k | lock 169k | group 1901 (1.2k objects) locked to the camera |

**`tools/objopt.js` -- lossless, on every make.js write** (spec `"objopt": false` = off; on a copy, so later passes see the
level as built): DUP exact copies, COVERED deco wholly under an opaque square drawn above it (layer / order written on both),
MERGE touching or overlapping squares 211 of one look (never past 150 units or the biggest piece: centre culling; never across
another object of the same layer and order; translucent ones only when they touch), GROUPS twin groups moved / faded by the very
same triggers become one. Checked by rendering 36 fixed views of each level before / after (`shoot.js --frames`): Hellgate 90
0.001% of pixels differ, TowerOfSkill 0.004%. The first version merged long strips and lost TowerOfSkill's rims (centre culling)
and dropped a door's fill (a missing key 24 read differently): both rules above come from that. `node tests/objopt.js`.
**Turned pieces (2026-12-21, found on Hellgate 1:34's new deco):** objopt read a piece's turn and flips from its raw keys (4, 5, 6)
while builders often set only `o.rot` / `o.flipX`, so slanted stripes and X braces counted as upright: touching ones were merged
into 3-block bars, crossed ones dropped as copies, and thin.js took a turned square for a cover. `syncTurn` writes the fields into
the keys first; every level whose builder makes turned 211s was hit ("the bad structures"). `tests/objopt.js` "turned pieces".
**Fixed 2026-12-23: the turn of a freshly built object is `o.rot`, not key 6** (key 6 is only there on objects read from a file; the same for
flips, `o.flipX` / `o.flipY`). objopt read the key, so on every make a piece turned 90 degrees counted as unturned: the two side lines of a 1-block
notch became one line down its middle, turned triangles on one spot were dropped as copies, covered deco was judged by the wrong box. Levels built
before that date can carry stray lines or miss pieces; a rebuild cures them. Any tool that works on objects before they are written reads `o.rot`.

| level | before | after | saved |
|---|---|---|---|
| Hellgate 90 | 71,854 | 69,069 | 2,785 objects (incl. 1,079 triggers) |
| BoringAuto | 21,552 | 19,048 | 2,504 (803 triggers) |
| ThroughHell | 39,853 | 38,006 | 1,847 |
| TowerOfSkill | 27,153 | 25,626 | 1,527 |
| FamilyGuard | 11,200 | 9,692 | 1,508 |
| tower 105 | 37,783 | 36,336 | 1,447 |
| HouseAdventure | 93,563 | 93,454 | 109 |

**Next, bigger wins (not lossless, need his OK or builder changes):** HouseAdventure's scenes as a static camera / shake
trigger instead of moving and locking 20-41k objects; structdeco's texfx pattern driven by colour-channel opacity instead of
group alpha (one channel, not 30k objects); coarser triangle fitting in the HouseAdventure scenes; High Detail on background
glow; thin.js's cull of never-seen deco on every build, not only the tower.

The viewer's ghost camera (no saved route, `shoot.js` on a big level) follows the level's objects, so a before / after render
without a route can differ by a few pixels of camera; compare with fixed views (`--frames`) instead.

### The released levels optimized (2026-12-13, thread "Optimize the released levels for lag")

Evgeni: "lets try the optimize on the levels that show by claude in the end sign" (and "what about hellgate?"). The 5 release
levels and GDLM 110 hellgate 90 got objopt's lossless pass written into their files (they were built before objopt ran on every
make). The four with the old sign also got today's sign (`tools/resign.js`). Each checked twice before it was kept:
- play: `tools/playsame.js <before> <after>` -- the route plus no press, a held button and random tap patterns, tick for tick,
  and every object a player can touch the same apart from its groups (a route that dies early still covers the whole level);
- look: `tools/lookdiff.js <before> <after> --route ...` -- 16 fixed world views along the timeline, both drawn with the SAME
  presses (with no route shoot.js solved in the page or followed the objects, and the two versions differed by camera alone).

| level | objects before -> after | look: worst frame | note |
|---|---|---|---|
| ThroughHell | 39,798 -> 37,951 (-1,847) | 0.003% | sign swapped |
| HouseAdventure | 94,189 -> 94,006 (-183) | 0.000% | its sign had no Claude already |
| TowerOfSkill | 27,101 -> 25,574 (-1,527) | 0.019% | sign swapped |
| BoringAuto | 21,497 -> 18,993 (-2,504, 803 triggers) | 1.2% | sign swapped; only the 1-px rims of merged platform strips |
| FamilyGuard | 11,145 -> 9,637 (-1,508) | 0.057% | sign swapped |
| hellgate 90 (GDLM 110 v11) | 37,370 -> 34,479 (-2,891, 2,383 triggers) | 0.21% | |

Where the lag really is, per frame (trigger work / length): HouseAdventure ~53k object updates a frame (locks and moves of
18-41k-object scenes) is the one heavy level; ThroughHell ~2.6k and hellgate 90 ~3.8k (texfx alpha), BoringAuto ~1.3k (a
1.2k-object HUD locked to the camera), TowerOfSkill / FamilyGuard well under 1k. So the next win is HouseAdventure's scenes
(static camera instead of locking the scene), not texfx: moving texfx to colour channels would need one channel per cell
class (8 columns x up to 40 rows) and ~8x the triggers for a small per-frame cost. None of these levels uses area triggers
(3006-3024); those re-apply every tick and would cost more, not less.

### HouseAdventure's scenes: moved only where seen (2026-12-13, same thread; Evgeni: "yes, rework House scenes")

The kitchen tables (groups 4102, 20k objects; 4171, 41k) and the ball room (8001, 18k) are scenes locked to the camera and
slid by move triggers for 10-25 s each; GD moves every object of a moving group every frame, seen or not.
- **Tried first: a static camera** (hold the scene still in the world, move the VIEW with a 1914 chain; GD's static camera
  measured in the static camera lab, knowledge/camera_gd.md "Static camera"). It played the same and cut the work to 0.8M,
  but the look failed (lookdiff --camera, mean 53%): the cube runs along a table that slides under it, and where the player
  stands against a world object does not depend on the camera. A camera can only replace motion that everything on screen
  shares. The tool was dropped; the sim and viewer kept the static-camera facts (exit 110, x only 101, offsets on a held view).
- **Kept: `tools/chunkmove.js`** -- each group of 3000+ objects cut into 120-unit chunks along x; a chunk jumps to its place
  in one instant move just before it can be seen (GD's view + 120 units + how far other groups move its objects, 0.25 s
  ahead) and gets the group's moves and locks only while it can be seen; a chunk whose unmoved or left-behind spot would show
  gets a longer window. Moves cut by a window become straight pieces within 0.5 units. A check pass measures each chunk
  against the original in the new level and puts the rest (a trigger fires on the tick after) into its jump.
- Result: trigger work 4.2M -> 1.75M object-seconds (lock 2.8M -> 1.1M, move 1.4M -> 0.65M), 871 triggers added;
  playsame 15 input sets the same; lookdiff --camera 24 views: 22 identical, worst 1.6% (1-2 unit edges).
- Gotchas: a lock under a time warp ends by GD's warped clock (tools/lockfall.js) but lib/vfx.js ends it in real seconds;
  chunkmove makes a cut lock cover its window either way. A 901 with 142 but no 59 is a camera-y lock (vfx `camY`, not
  `lockY`). `--cam <camprobe log>` takes the camera-y travel before a chunk comes in from GD's own camera (here 3 units at
  most). Not wired into make.js: run it on a finished level (`node tools/chunkmove.js <lvl> --route r.json --cam log`).

## Click-by-click sections in builds (2026-12-12, thread "Speed up generators and check sync")

Since click by click is the default for cube / ball / robot / spider (CLAUDE.md), a stepgen piece is the build's main cost:
stepcube ~10-25 s a 95-column piece, steprobot ~15-26 s, stepball / stepspider ~1.5-5 s. A stepcube piece ran ~4300 replays
(~220 ticks each; physics step 46%, GC 18%), a quarter of them the same map + presses again; steprobot's time is mostly the v2
price (lib/difficulty.js, 57%). Test build (36 s of song 720737, sections cube / ball / robot, Hard, cloud, --jobs 4, cold):

| | before | after |
|---|---|---|
| whole run | 29.9 min | 18.1 min |
| first build | 1075 s | 985 s |
| knob build | 721 s | 99 s |
| s0 stepcube / s1 stepball / s2 steprobot (all builds) | 289 / 195 / 1189 s | 109 / 91 / 486 s |

What changed (each gives the same pieces, checked by hashing stepcube / ball / robot / spider seeds 500-501 with it off):
- **stepgen replay memo** (`GDLM_RUNMEMO=0` = off): the last 400 replays kept by map + presses; stepcube -20%.
- **sparse resume paths** in lib/planreplay.js resumeRun (`RESVERIFY=1` checks every resumed run against a plain one): a kept run stores every 8th state, not every
  tick (less copying and GC).
- **the knob build keeps the picks** (`GDLM_KNOBPIN=0` = off): pinned to the kept build's seeds instead of ranking each 16-seed
  pool again; a pin that no longer clears on the kept leads sends the knob build back to the full search.
- **no draft pool for step types**: a stepgen draft costs as much as the piece, so drafts made every checked seed twice.
Next: steprobot's price (measure + sectiongen's free tightening run v2 per placed click); the first build's pool (16 pieces a
section) is still ~2/3 of the run.

## The 5-floor tower, cold, in 38 min (2026-12-13, thread "Rebuild the tower with 5 floors")

Evgeni: "lets try to make 1 5 floor tower, see how long it takes and see where we can optmize". GDLM 111 (Mainspring, 5 floors x
24 bars, 1 life), `towerlab.js --side faces --floors5 --bars 24 --song 763723:158.02:0.0794:8,32,56,80,104 --lives 1`, a fresh
worktree with an empty local/ (no gencache, no check cache), cloud 4 cores, --jobs 3:

| | first build (de3fa4ca) | with the fixes (5786e79a) |
|---|---|---|
| floors 1-5 (min, tries) | 4.9, 10.7, 26 (2), 17+9 (2), 9+10 (2) | 3.9, 4.4, 10.2, 3.9, 8.0 (1 each) |
| all floors | 87 min | 31 min |
| finishing (deco, seal, checks, lives, thin) | 6.5 min | 6.5 min |
| whole | 94 min | 38 min |

Before both runs (the first try crashed twice): click-by-click pieces get a seed pool of 6 (`GDLM_STEPPOOL`, was 16) and no
timing knob (stepgen places every click at the tier's window; `brief.stepKnob: true` = on): floor 1 5.9 -> 4.9 min, floor 2 19.2 ->
10.7. Then:
- **local align redoes the pick, not the pool** (typebuild `picked` / `redoPin`; `brief.redoPool: true` = the old way): a portal
  late on its beat made the section before again from its whole seed pool, 4-9 pools a floor at ~55 s each (floor 4: 519 s of
  1006); now the seed it picked is made again at the new lead, and only a pick that no longer solves sends it to the pool.
- **ALIGN_TOL 1.5 columns** (`brief.alignTol`, `GDLM_ALIGNTOL`; was 0.5): half the redos were 0.5-1.2 columns (~0.1 s) late.
- **a floor within the 15% dead-time slack is kept on its first try** (towergen `o.floorSlackFirst`): floors 3 and 5 built a 2nd
  full try for a door gap 4-10% over 2.8 s, and floor 3 kept its 1st anyway. A sparse try is still built again (a busier pace).
Where a floor's time goes now: seed pool generation ~40-60%, solver checks ~25-45% (the smooth ship's checks are most of
floor 3's: g158). Next: the smooth ship in towers (g158), stepgen's replays, floors in parallel (each floor is independent of the
others except its door height).

## Flying duals: the mirror-first front (2026-12-13, GDLM_DUALMIRROR)

Evgeni (2026-12-13, Hexagon Force's dual ship at 2x, blocks 426-502, 81 s of a 134 s sweep): "almost everywhere after the dual
there is some landing/release for alignment, otherwise duals are impossible". The solver keys both players, and nothing kept the
two flyers mirrored (in the mains a flipped ship pulls 0.086 a tick held where an upright one pulls 0.108, so they drift; PHYSICS.md
"Dual"). `GDLM_DUALMIRROR=N` cuts a flying dual's front to the N most mirror-aligned states (alignErr in 5-unit steps, then the
usual rank). Whole-level coarse sweeps (`tools/sweepgrain.js official:N --every coarse --json --keep`, PC, other jobs running),
the mirror error from `tools/dualalign.js --route` (position, median / max, units):

| level, stretch | off | N = 500 | N = 200 |
|---|---|---|---|
| Hexagon Force, whole sweep | 335 s, clears, 175 presses | **85.6 s**, clears, 182 presses | fails |
| HF dual ship 2x 426-502 | 116.6 s, peak 6000, mirror 10.2 / 73.7 | 11.2 s, mirror 1.4 / 18.5 | |
| HF dual ship 2x 682-708 | 33.0 s, peak 6000, mirror 7.5 / 86.3 | 4.8 s, mirror 2.6 / 28.7 | |
| HF dual ship 1x 943-994 | 118.5 s, peak 6000, mirror 7.5 / 62.3 | 10.1 s, mirror 2.7 / 40.6 | |
| Deadlocked, whole sweep | 258.7 s, 217 presses | 259.4 s | 260.1 s |
| DL dual wave 3x 858-910 | 8.5 s, peak 1551, mirror 0 / 1.1 | 6.5 s | 3.6 s |

Hexagon Force's three dual ships go from 268 s to 26 s and the whole sweep 3.9x faster, with routes that stay near the
mirror; N = 200 is too few (the sweep fails). Deadlocked's dual wave was already mirrored (waves do not drift), so nothing to
win there. Still off by default: next, the other levels with flying duals (Blast Processing's wave, our dual sections and the
gauntlet / rated ladders' failures in duals) before it becomes the default.

The rest (2026-12-13, coarse sweeps, off -> 500): Blast Processing 18.9 -> 16.8 s (its dual wave 1.64 -> 1.49 s, same 148
presses); GDLM 79 dual lab 12.6 -> 11.7 s (its dual UFO 2.55 -> 1.93 s, peak 1279 -> 500; 15 dual stretches, same 101
presses). The ladders: of the 24 failed gauntlet / rated levels with dual portals, only Haunted #5 dies inside a dual, and a
cube one (the front is only cut in flying duals), so none is touched. Helps or does no harm everywhere: **the default since
2026-12-13 (N = 500; `GDLM_DUALMIRROR=0` = off).**

## Open-air flyers merged on every pass (2026-12-13, GDLM_FLYMERGE)

Deadlocked's 2x mini ship (blocks 204-252) took 134 s alone at every-4 (peak front 6000): ship / UFO / wave states with lots
of room kept tiny y / vy differences apart. `GDLM_FLYMERGE Q` (lib/physics.js solveSweep, the merge key `fkey`): a flyer
more than 2Q units from the nearest wall is merged by y to Q units and vy to 1; near walls nothing changes. On that stretch:
Q 15 -> 16.0 s (peak 1517), Q 30 51 s, `--loose` 29.8 s. Whole levels, off -> 15 (tools/sweepgrain.js, all clear):

| level | coarse off | coarse 15 | presses |
|---|---|---|---|
| Deadlocked | 259 s | 135 s | 217 -> 215 |
| Hexagon Force | 89.7 s | 73 s | 182 -> 184 |
| Blast Processing | 17.2 s | 9.5 s | 148 -> 150 |
| Clubstep | 13.4 s | 8.9 s | 127 -> 124 |
| GDLM 79 dual lab | 15.1 s | 12.1 s | 101 -> 101 |
| Cycles | 3.5 s | 2.7 s | 98 -> 96 |

Deadlocked at every-4 (the fine pass alone): 819 -> 257 s, the same 213 presses. tools/routecheck.js unchanged (it replays
saved routes). **The default since 2026-12-13 (Q = 15; `GDLM_FLYMERGE=0` = off).** The older note above (flyMerge ~1.2x, off)
was the coarse-bucket version before the wall-room test.

## One state shape: the physics tick 2.3x faster (2026-12-15, thread "Speed up solver and generators")
Evgeni: "lets run some more solver and generator performance improvements on the hard parts we have". The profile of a
click-by-click piece (steprobot hard, 2365 runs, ~2.6M ticks) had ~70% in lib/physics.js step / stepOne, and of that most in
V8's generic property loads (`--prof`: LoadIC_Megamorphic 25%, KeyedLoadIC, CloneObjectIC): every state and world item came in
many hidden classes, so every `s.x` in the tick was a dictionary-style lookup. Four changes, no rule changed:
- **process.env in the tick.** `ENV = process.env` was read per tick (`ENV.GDLM_*` switches): every read goes through
  node's getenv interceptor. Now a snapshot of the GDLM_ variables, taken again at makeWorld / solve / solveSweep /
  solveAny and at most every 50 ms in run(), so a tool that sets a switch between runs still sees it.
- **No closures per tick.** stepOne made ~7 small functions every tick (feet, jumpSnap, applySnap, the wave head-on test,
  the seam `some`, the used filter); hoisted to module level (feetOf, secOf, applySnap, waveHeadOn, faceGoesOn, usedNear).
- **One state shape.** startState0 lists the 34 fields the tick may add later (as undefined), so a state keeps one hidden
  class from its first tick. All 109 assigned fields made it 2.5x SLOWER (the spread copy costs per field): only the common
  ones. World items (makeWorld) are one literal with their optional fields too, then the hitbox's extra keys.
- **Dual player 2 keeps player 1's shape** (lib/dual.js `own`: a spread of the state with the shared fields set undefined,
  not a fresh object built key by key).
Results, cloud, idle, same output (piece hashes / routes identical):

| case | before | after |
|---|---|---|
| steprobot hard seed 1 (one piece) | 24.2 s | 10.5 s |
| steprobot hard seed 2 | 22.6 s | 9.6 s |
| stepcube hard seed 1 | 14.1 s | 7.1 s |
| solvebench, 24 cases (same presses each) | 74.8 s | 49.7 s |
| solvebench flying corridors (fly_a / fly_b / fly_e) | 22.3 s | 9.9 s |
| solvebench lv_79 dual lab | 23.2 s | 14.1 s |

Full levels (lv_44/73/76/78) gained only 0-12%: their time is in the sweep's own work (fkey strings, clones, GC), the next
target. **Tick-exact check: `node tools/tickhash.js --out base.json` on main, then `--vs base.json` on the change** (every
level in levels/, levels/lab, examples/: planned presses + 3 seeded random tap lists, every state hashed with sorted keys,
undefined dropped; 219 levels, 1.86M ticks, all identical). Run it after any physics speed change.
Also fixed tests/fast_states.js's 5 slow `Object.assign({}, s)` copies (planreplay, layoutplayer, paintfit, storyboard).
Next: the sweep's fkey (a joined string per state per tick, with a used-list filter) and per-tick copies of player 2 (GC
24% in the dual lab).

## Plan checks: one long key hashed once, not three times (2026-12-22)

A smooth ship's check spec is a 365 KB string (its curved walls are ~3000 off-grid objects), and `tools/layoutcheck.js planCheck`
kept its results under spec + inputs in one key, so every check hashed that string three times: 40% of a piece's time. Results now
live on their world, under the inputs only. Three smooth ships 11.3 -> 9.3 s, the pieces byte for byte the same. Left there:
building and writing out the spec for each check (~5.5 ms of the 5.8 ms a remembered check still costs).

**A flying piece's windows carried between its passes** (same day): 72% of a hard wave's generation was `lib/difficulty.js` measuring
the same piece's player windows again with one hazard more (`hazGaps`, the wave floor, the slide closer). `tools/sectiongen.js
pieceActions` now carries every window the change cannot reach (`lib/incsolve.js` influence + carryWindows). Hard waves of 90-120
columns 26.6 -> 17.2 s and 27.6 -> 17.1 s; ufos ~a third faster; smooth ships and `fly` no gain. The pieces are the same with and without it
(`node tests/piecewindows.js`, 6 pieces). Flying modes only. Its first version was wrong on a ufo: `lib/incsolve.js diffObjects`
keyed an in-memory object by its extra props alone, so a new saw read as another block and a window it cut was carried over whole;
the key holds id and place now.

## A join-check rebuild searches one section (2026-12-22)

Hellgate's full song (29 sections): one wave had no way in when the level was joined, and the join check's rebuild searched all 29
sections again (~4 min each, ~2 h), since only a `--section` run pinned the others. `joinCheck` now pins every section but the one
with the new seed to the build's own picks (as the knob build does), so a rebuild replays 28 sections (a few seconds each) and
searches one. `GDLM_TYPEBUILD_JCPIN=0` = the old way. A run stuck in such a rebuild can be saved: stop it, take the last call's lines
out of its journal (`local/typebuild_resume/<key>.jsonl`), start the same command again.

The same build showed a second waste: a section already at its shortest was made again twice to pull a late portal onto the beat (the 3.7 s
glide, 12 columns late each time), with the pool of the section after it walked again. A section of 16 columns (the shortest a piece can be) is no longer made again for a late portal.

## Runs that never join again (2026-12-23)
lib/runcache.js joins a changed run to the cached one only when every field is equal. After a portal that follows the player
(move-to-player-y + lock, every typebuild join) the state keeps where that portal stood (`tgt`, `lockAt`) for good, and a robot keeps
its last `hover`: a press moved in a wave was replayed to the end of the level each time (0.45 s a try on the 3:51 Hellgate).
tools/edgecentre.js ignores those three fields to join (its result is replayed on the whole level): 1 h -> 78 s, same windows as full
replays on Hellgate 1:34. make.js's timing windows (tools/solutions.js measureWindows) still pay it: 10+ min after `thin:` on that level.

## Plan checks find their world by a cheap key (2026-12-23)

A smooth corridor carries thousands of off-grid objects (`z.free`), and tools/layoutcheck.js `planCheck` turned all of them into a
string on every call just to look its world up. The key now holds the map and the few settings, plus a 64-bit hash of `z.free` kept per
array (`freeHash`). A 132-column smooth ship piece generates in 11.5 s instead of 25 s, the output bit for bit the same (ship, swing
and wave hashed against `GDLM_PC_MEMO=0`).

**Smooth ship / swing seeds are made in parallel (2026-12-23).** A smooth ship or swing plans its flight from the real run-up, so
each seed is made twice (typebuild `runUp`), and the second make was never in the parallel pre-pass: a 13 s ship section made its
16 seeds one after another in the main process (~11 s each, 10+ min). The pre-pass now records the second make too (`runTwice`), the
seeds that get checked are pre-made the same way, there is no draft pass for them (a draft costs as much as the piece), and their
pool is 8 seeds, not 16 (15 of 16 already met both seams).
The larger cause sat in tools/gencache.js: a piece with a `-0` in it (the smooth walls' rotations) did not equal its JSON copy, so no
smooth ship, swing or phrased wave was ever kept: every parallel round's work was thrown away and made again one by one. `-0` now counts as 0.
And gen_batch's children run with GDLM_WINPAR=0, which was part of the cache key: they wrote to another folder than the parent read, so the
parallel pre-pass helped NO type since that switch came in. The switch is out of the key (speed only); `node tests/gencache.js` had caught it.
And each smooth seed starts from the guesses its section began with (entry offset, join length), so no seed waits for the one before it.

## A new 45 s level from nothing: 9.2 min -> 5.5 to 7.3 (2026-12-24, GDLM 131 flow lab, cube / ball / ship / spider / cube)

`typebuild.js briefs/131_flow_lab.types.json --run --jobs 4`, cloud, 4 cores, no caches. (The 17 min row in builds.jsonl for the same brief is from
another run on 12-23, cause not looked into.) A changed pool order picks other seeds, so whole builds vary by minutes: compare the section rows, not only totals.

| | whole run | sections | first build |
|---|---|---|---|
| before | 9.2 min | 279 s | |
| the ship's pieces kept (1) + quick windows (2) | 5.5 and 7.3 min | 196 and 274 s | 266 and 330 s |
| + every pool made in parallel (3) | not run whole | 175 s | 238 s, its ball built three times |
| + the join's length guessed first (4) | not run whole | 141 s | 207 s, its ball built three times |

1. **A smooth ship behind a ball / robot / spider was never cached.** sectiongen.js read the run-up's mode as a number (`+"ball"` = NaN), and a piece
   with a NaN does not come back from JSON, so every candidate was made up to seven times in parallel and once more, one after another, in
   the parent. gencache.js now says it out loud once per type (`!! gencache: a smoothship piece is never kept ... z.opts.runMode`).
2. **Timing windows: one run that lives is looked for first** (lib/difficulty.js `findsOne`): the planned inputs moved by the same shift, and where
   that dies the last frame with another choice, up to 4000 steps; only then every run side by side. 2-4x less CPU on six real
   levels (904 inputs: 54 wider, none narrower), 8x on the three short ones of `node tests/one_run.js`.
3. **The pool's parallel pass stopped after 3 rounds** for every type but the smooth ship / swing, and each seed's entry guess leaned on the seeds
   before it, so what the pass had not foreseen was made one seed at a time in the parent (73% of a profile of it; the spider: 59 s). Every seed
   now starts from the same guesses and the pass goes on until no seed asks for anything new (`PRE_ROUNDS`): 0-1 s a section left in the parent.
4. **Every seed was first made for a join of 4 columns** and then again at the join's real length (7 to 14), so a third of each pool was made at a
   width nobody used. The length is now read from the type's small trial pieces before the first seed (`joinFirst` in typebuild.js; right for 4 of
   5 joins at once, the ball after its own rebuild).
5. Child processes that make and check pieces get a 64 MB young generation (`ROOMY`): ~5% less time, less garbage collection.

Next: the pools themselves (10-26 s a section, 9 candidates re-aimed up to twice).

### Pools searched for nothing: 8.5 -> 5.0 min (2026-12-24, same thread's follow-up)

What the TIME TABLE called "outside the sections" (149 s of a cold GDLM 131 build) was no joining work: a section's time is only written down when
it is kept, so a pool made, checked and then thrown away counted as outside. That happened 5 times: a section's portal missed its beat, the section
BEFORE it was made again with another lead, and the whole pool of this one was searched again behind it. Why it did not settle after one redo:
- **A faster stretch that came and went.** A click-by-click piece whose faster stretch runs on into the next section gave the stretch up
  when under 3.8 s of the piece were left. The same seed a few columns wider came out with or without it, which is ~1 s (10 columns) in time, so
  each redo missed the beat on the other side. As it runs on anyway, 2 s of it here are enough now (tools/stepgen.js `changeStep`): of 80 pieces (4 modes,
  5 seeds, 4 widths) every one has it; before 7 of 48 did not.
- **The miss is seen before the pool.** The type's small trial pieces give the join's length to a few columns, so a clear miss makes the section
  before again first (one seed, ~4 s), then the pool is searched once. `GDLM_EARLYJOIN=0` = off. Alone it gave nothing (8.8 min: the stretch
  still came and went); the two were not timed the other way round.

| cold, `--run --jobs 4`, 4 cores | before | now |
|---|---|---|
| GDLM 131 flow lab (45 s, 5 sections) | 8.5 min: sections 310 s, "outside" 149 s, a second whole pass | 5.0 min: 216 s, 42 s, no second pass |
| GDLM 130 three flyers (48 s, 4 sections) | 6.5 min (earlier the same day) | 4.0 min: 163 s, 2 s |

Both clear, and no part idles before its join (tools/joinparts.js: last click 0.01-0.49 s before it). One run each: seeds differ from run to run, so
expect minutes of spread. What is left of "outside" is still thrown-away pools (one in GDLM 131).

## The judge after a build: 233 s -> 33 s (2026-12-24, GDLM 130 three flyers, 48 s of cube / ship / swing / wave)

A second new level from nothing with everything above: `typebuild.js briefs/130_three_flyers.types.json --run --jobs 4` = **6.5 min** (sections
208 s, first build 321 s), it clears. But its checks then ran for almost four more minutes, 201 s of them the judge (tools/report.js):
- `fairness.js` replayed the full world, with every trigger that only moves deco: 142 s. It now asks `GD.playWorld`, like every other tool that
  only wants to know about play, and its "how long may the player do nothing after a portal" loop goes on from the last state instead of starting
  again 91 times: 18 s.
- `actorview.js` posed every object in front of a creature once for every piece of that creature: 34 s. Now once per moment: 5 s.
- The seven checks ran one after another. Now two lanes side by side (`tools/lanes.js`): the judge alone, the six small ones behind each other.

| | before | after |
|---|---|---|
| judge, Three Flyers | 201 s | 29 s |
| judge, GDLM 131 flow lab | 95 s | 26 s (three judges at once) |
| judge, GDLM 122 Canvas Run | 91 s | 40 s (three judges at once) |
| judge, short levels (GDLM 99, 80, 44 short) | 7-36 s | the same: few deco triggers |
| all seven checks, Three Flyers | 233 s | 33 s |

The report is the same text, word for word, on all six. The deco sheet also failed on every level whose spec has a `title` (the name in GD differs from
the spec's name); visualjudge.js now finds the spec by either.

## Opening a level with 50,000 triggers (2026-12-23, the turning tower)

`SCENE.prepare` (every picture tool and the viewer) took 70 s and 4.3 GB on GDLM 123 (186k objects, 54k triggers), so several judge tools at
once ran out of memory. Two causes, both quadratic in the number of triggers, both fixed: 8 s and 1.2 GB.
- `lib/physics.js` copied the whole "which triggers fired" record at every firing. Runs made for a picture (`world.drawRun`, set by
  scene.js and sceneview.js) keep the last 256 firings on a shared base (`layerFired`). The solver's states are untouched.
- `lib/vfx.js` sorted its queue again for every event: the level's own triggers are sorted once, only the spawned ones wait in a small queue.
Checked: fires, events and posed objects hash the same before and after on 11 levels (Hellgate, House, Canvas Run, Rainbow Road ...).
`tools/gaps.js` also starts only as many measures at once as fit the free memory (1.6 GB per MB-scale level).

## The main levels replayed without their drawing (2026-12-24)

The tools that search and judge the mains' routes (difficulty_solve, tight, mainquirks, orbskip, mainhard, mains, balance, difficulty)
now run on `GD.playWorld(w)`: the same player tick for tick, without the triggers that only move deco. One replay of the saved route, ms:
Can't Let Go 128 -> 76, Theory of Everything 137 -> 76, Clubstep 108 -> 62, Electrodynamix 131 -> 68, Hexagon Force 232 -> 95, ToE 2
202 -> 82, Deadlocked 704 -> 550, Dash 6778 -> 1543; Fingerdash 1272 -> 1279, whose triggers nearly all move something solid. All results
identical. A route that a physics change broke is now mended from its own presses (`node tools/mains.js mend <n>`: Blast Processing 1 s)
where the runner used to search the level again for up to half an hour.

### Groups with repeated triggers (2026-12-25)

Dash's 21,695 ticks took 21 s: 53% of it copied the whole record of what has fired, once per tick for every group with a multi
trigger (`groupOffset`). It now reads only the group's own triggers and their repeats: 2.1 s, `tickhash.js --against` all paths
identical on 263 levels. The viewer's sliced replay (lib/runner.js) looks at the clock every 64 ticks (was 256): worst slice 40 ms.

## Sweep memory on a trigger-heavy level (2026-12-18, GLUNGUS after its rooms)
A `--from` resume of GLUNGUS ran out of its 4 GB within 3-11 minutes. Measured on the start state:
- The prefix replay kept a copy of every tick's state (13 000 ticks): `difficulty_solve.js replay(w, events, keepFrom)` now
  keeps them only from 600 units before the resume point.
- s.fired had 12 963 keys, 1 329 of them for gameplay triggers. The sweep fires only those (GAMEONLY), so a start state is
  cut to them (sweepOnce0).
- fireTriggers copied s.fired before every fire attempt, even one that writes nothing. It now copies only on a write.
- Every searched node kept its state through the parent chain: 485 front states had used 1.7 GB, with ~20 kB a state. An
  expanded node now drops its state (routes are read back from the nodes' held flags); nodes in a snap and the furthest
  dead one keep theirs.
Same routes and times before and after on 5 of our levels (solveSweep, md5 of the events). With these in, the resume got
1 000 units further (to progress 18 330) before running out again at 16 min. Next lever: the snaps (a full front every 480
ticks), or a bigger heap for this one level.
