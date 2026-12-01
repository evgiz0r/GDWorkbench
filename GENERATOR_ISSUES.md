# Generator issues -- what the generator gets wrong, ranked

Evgeni (2026-12-01): "we need to store all those issues and come back to the generator" -- "same for throwing things due to
quality". Every problem we find goes here as data, so we fix the generator where the biggest causes are, not one level at a
time.

## The two logs (committed, merge=union)

- **`knowledge/genissues/issues.jsonl` -- every issue found playing a level.** One line each: level, where (% or s), what he
  saw (his words), the cause, the general rule, the family, the source (generator / joins / deco / make / fixer), where it is
  fixed (`fixedAt`: generator, joins, deco or make = fixed where it is made; check = only caught afterwards; patch = bolted on
  afterwards; open) and the check that catches it.
  Add one: `node tools/genissues.js add '{"level":"...","where":"42%","seen":"...","cause":"...","rule":"...","family":"...","source":"generator","fixedAt":"open","check":"..."}'`.
  Fixed later: `node tools/genissues.js fixed g004 generator "what changed"`.
- **`knowledge/genissues/rejects.jsonl` -- everything thrown for quality.** typebuild writes a line per seed it scores (kind
  `seed`, with the terms that scored it down), per section it rerolls (`reroll`: the join check found no way, or the fixers
  patched it) and per section the post-build fixers patched (`patch`: patched blocks / hazards). `node tools/genreject.js`
  tallies them per type and reason (code: `tools/genreject.js` `record()`).

## Every level thread adds to it

- A play-test note from Evgeni -> `genissues.js add` in the same change as its fix (and the usual checklist line + check).
- typebuild builds log their rejects, rerolls and patches by themselves. A builder that throws generations away for quality
  in its own way (towergen floors, autobeat seeds) calls `require("./genreject.js").record({kind, level, type, seed, terms})`.
- Before generator work, run `node tools/genissues.js` and take the top row.

## Ranked

Weights: a play-test family scores 1 per report fixed at the source, 2 caught by a check only, 3 patched, 4 open; a reject
reason 10 x its share of seeds; patches and rerolls by count. Rewrite with `node tools/genissues.js write`.

<!-- RANK -->
```
 1. [patch] patched blocks -- 10: 21 time(s), 99 in all; my-mwz1637w 84, closecube 6, my-mwz1s7po 5, my-mwz7nxue 3, my-mwz8kaem 1
 2. [patch] patched hazards -- 10: 20 time(s), 20 in all; wave 8, my-mwzejbmf 5, ball 4, my-mwz1s7po 3
 3. [reroll] patched blocks -- 10: 6 time(s), 23 in all; my-mwz1637w 20, my-mwz1s7po 2, my-mwz7nxue 1
 4. [thrown] empty ends -- 9.4: 94% of 4040 seeds; closecube 99%, ball 100%, my-mwzejbmf 99%
 5. [thrown] low cps -- 7.6: 76% of 4040 seeds; closecube 100%, ball 100%, my-mwz1s7po 100%
 6. [play-test] indicators -- 5: 2 report(s) (g004, g014), 1 not fixed at the source; ThroughHell v5.11
 7. [thrown] too easy -- 4.7: 47% of 4040 seeds; ball 100%, closecube 66%, my-mwzejbmf 53%
 8. [play-test] bare hazards -- 3: 1 report(s) (g001), 1 not fixed at the source; TowerOfSkill v13
 9. [play-test] patch blocks -- 3: 1 report(s) (g007), 1 not fixed at the source; short Hellgate copy
10. [play-test] hard ships -- 3: 3 report(s) (g008, g018, g017), 0 not fixed at the source; ThumperJumper v2, TowerOfSkill v20 floor 1 (harder), all ship / wave, TowerOfSkill preview ship
11. [play-test] corridor room -- 3: 3 report(s) (g021-3ck, g023-z7a, g024-y30), 0 not fixed at the source; Hellgate v5.17, tower / Hellgate (after the corridor change)
12. [thrown] sparse -- 2.7: 27% of 4040 seeds; my-mwz1s7po 95%, my-mwzejbmf 59%, opencube 100%
13. [play-test] empty transitions -- 2: 1 report(s) (g006), 1 not fixed at the source; TowerOfSkill v19
14. [play-test] bare blocks -- 2: 2 report(s) (g019, g020), 0 not fixed at the source; ThroughHell v5.15
15. [thrown] seam out -- 1.7: 17% of 4040 seeds; wave 63%, closecube 25%, my-mwzejbmf 35%
16. [play-test] black slots -- 1: 1 report(s) (g002), 0 not fixed at the source; ThumperJumper v3.3
17. [play-test] off-grid blocks -- 1: 1 report(s) (g003), 0 not fixed at the source; ThroughHell (Hellgate)
18. [play-test] end sign -- 1: 1 report(s) (g005), 0 not fixed at the source; ThroughHell v5.13
19. [play-test] spikes on slopes -- 1: 1 report(s) (g009), 0 not fixed at the source; ThumperJumper
20. [play-test] seams -- 1: 1 report(s) (g010), 0 not fixed at the source; 
21. [play-test] respawn run-in -- 1: 1 report(s) (g011), 0 not fixed at the source; TowerOfSkill v21
22. [play-test] fly corridor room -- 1: 1 report(s) (g012), 0 not fixed at the source; TowerOfSkill v21
23. [play-test] ending -- 1: 1 report(s) (g013), 0 not fixed at the source; ThroughHell v5.13
24. [play-test] g015 -- 1: 1 report(s) (g015), 0 not fixed at the source; ThroughHell v5.15
25. [play-test] g016 -- 1: 1 report(s) (g016), 0 not fixed at the source; ThroughHell v5.16 build
26. [play-test] speed -- 1: 1 report(s) (g022-dxa), 0 not fixed at the source; ThumperJumper
27. [thrown] tight -- 0.9: 9% of 4040 seeds; my-mwzejbmf 27%, my-mwz1637w 28%, closecube 6%
28. [thrown] seam in -- 0.9: 9% of 4040 seeds; my-mwzejbmf 65%, my-mwz7nxue 26%, wave 6%
29. [thrown] flies around -- 0.8: 8% of 4040 seeds; wave 34%, my-mwzejbmf 27%, opencube 45%
30. [thrown] top hug -- 0.6: 6% of 4040 seeds; wave 49%, my-mwz1s7po 8%, fly 100%
31. [thrown] lazy slide -- 0.2: 2% of 4040 seeds; my-mwz1s7po 15%, fly 100%, my-mwz7nxue 0%
32. [thrown] slide blocked -- 0.1: 1% of 4040 seeds; fly 67%, my-mwz1s7po 2%
33. [thrown] flat flight -- 0.1: 1% of 4040 seeds; fly 100%, my-mwz1s7po 1%
34. [thrown] spam -- 0: 0% of 4040 seeds; wave 0%
```
(2026-12-01 03:32 UTC, `node tools/genissues.js write`)
<!-- /RANK -->

## Each fix: seeds thrown and time, before / after

One row per typebuild build from the reject log (`node tools/genstats.js --write`), with the generator commits that landed
between builds in italics: a fix's effect is the rows before vs after it. Thrown = every seed scored but the kept one;
fail = seeds whose plan died. Minutes per section from the log's timestamps (other jobs on the PC count in it).

<!-- STATS -->
| build | start (UTC) | sections | seeds / section | thrown | fail (no plan) | min / section | top reasons (share of seeds) |
|---|---|---|---|---|---|---|---|
| GDLM 80t patch test | 12-01 00:52 | 6 | 284.5 | 100% | 0% | 16.4 | empty ends 96%, low cps 79%, too easy 45% |
| *fix landed: 18f13a36 Merge branch 'main' of https://github.com/evgiz0r/gdworkbench* | | | | | | | |
| *fix landed: 88f95576 Generator issue log: play-test issues + every seed thrown, re* | | | | | | | |
| *fix landed: c9ec106e TowerOfSkill v21: hard dead-time limits, shorter doors with a* | | | | | | | |
| *fix landed: b5cadba7 Timing knob moves only spikes and saws; offgrid check (#374)* | | | | | | | |
| *fix landed: a247bb94 TowerOfSkill v20: harder, longer, denser (3 floors, 12 bars, * | | | | | | | |
| *fix landed: 358fa0df typebuild: count patched blocks per build, reroll a patched s* | | | | | | | |
| GDLM 44 hellgate short | 12-01 02:21 | 6 | 257 | 100% | 0% | 69.6 | empty ends 98%, low cps 71%, sparse 33% |
| tower floor 1 | 12-01 02:21 | 3 | 92 | 99% | 0% | 24.7 | low cps 100%, sparse 99%, empty ends 91% |
| tower floor 2 | 12-01 02:27 | 3 | 140 | 99% | 0% | 19.8 | empty ends 90%, too easy 69%, low cps 66% |
| tower floor 3 | 12-01 02:47 | 4 | 66 | 98% | 0% | 5.4 | too easy 100%, low cps 86%, empty ends 65% |
| *fix landed: 8f87a358 Merge main; genissues: unique ids (renumber the colliding g01* | | | | | | | |
| *fix landed: a176f325 Ship corridors: no spike on a cliff edge or by a slope (floor* | | | | | | | |
| *fix landed: 2d221e1c TowerOfSkill v22: wider ship / wave corridors, safe door resp* | | | | | | | |
| *fix landed: 4aeedaef Merge branch 'main' of https://github.com/evgiz0r/gdworkbench* | | | | | | | |
| *fix landed: eece381d Ship / wave corridors by tier: +2 rows up to harder, +1 insan* | | | | | | | |
| *fix landed: 0b2b4eab ThroughHell v5.16: one mode per section, 2% ending with the s* | | | | | | | |
| tower floor 1 | 12-01 03:07 | 3 | 198 | 99% | 0% | 17.9 | low cps 100%, sparse 100%, empty ends 90% |
| *fix landed: c24ec2c8 Empty section ends: the cube / robot tail jump fires (window * | | | | | | | |
| tower floor 2 | 12-01 03:11 | 4 | 121.5 | 99% | 0% | 14.6 | too easy 99%, empty ends 78%, low cps 72% |
| *fix landed: 6e56ad6f Empty ends, flying modes: blockers may force inputs up to 2 c* | | | | | | | |
| *fix landed: f0933294 Merge branch 'main' of https://github.com/evgiz0r/gdworkbench* | | | | | | | |
| *fix landed: 4cba4055 Ship corridors: the grounds ship type takes the corridor rule* | | | | | | | |
| *fix landed: 590f08bc typebuild --section: rebuild only the named sections (#381)* | | | | | | | |
| tower floor 3 | 12-01 03:30 | 4 | 72 | 99% | 0% | 5.1 | low cps 90%, too easy 85%, empty ends 74% |
| *fix landed: e70773b0 Merge remote-tracking branch 'origin/main' into claude/projec* | | | | | | | |
| *fix landed: b306b3a4 ThroughHell v5.18: ship regenerated, portals sealed, no plain* | | | | | | | |
| *fix landed: 9c1fb084 Merge branch 'main' of https://github.com/evgiz0r/gdworkbench* | | | | | | | |
| *fix landed: cc44fae8 Dead time planned, not left over: the passes that drop unforc* | | | | | | | |
| *fix landed: 084dd26e TowerOfSkill v23: floor 2 rebuilt, portal-skip check, Obj col* | | | | | | | |
| *fix landed: 9b82c1d2 Ship corridors +1 row below extreme (was +2 up to harder): Ev* | | | | | | | |
| *fix landed: 5783b93c Wave corridors widen less than the ship: +1 row up to harder,* | | | | | | | |
| tower floor 1 | 12-01 03:46 | 3 | 54 | 98% | 1% | 4.2 | low cps 99%, sparse 99%, too easy 85% |
| tower floor 2 | 12-01 03:50 | 3 | 46 | 98% | 0% | 2.6 | too easy 100%, low cps 80%, sparse 58% |
<!-- /STATS -->

## Evgeni's rating per section type (snapshot, re-rate after each round)

Not a gameplay rule: where each generator stands on the date. Re-ask him after each fix round and add a row.

| date | stair path | ball | spider | ship | ufo | robot | wave | swing |
|---|---|---|---|---|---|---|---|---|
| 2026-12-01 | strong | strong | strong | ok, too hard | random: sometimes hard, sometimes easy | too easy, sometimes two ways | ok | a bit hard (maybe fixed), playable |
| 2026-12-01 03:10, after the wider corridors + no cliff-edge spikes (tower v22) | | | | "back to not extreme" | | | | |
| 2026-12-01 03:31 | | | | | | | "a bit too easy" (wave widened like the ship; now +1 row to harder, +0 from insane: harder 5 -> 4 rows, insane 4 -> 3) | |
| 2026-12-01 03:31 | | | | "a bit too easy" too: +1 row below extreme (was +2 to harder): harder 6.3 -> 5.3 rows, insane 4 / 4.3 as before; edges and wall margin kept | | | | |

Plan from it (2026-12-01, in order): (1) click plan to the exit (empty section ends); (2) robot: one forced route (second
ways blocked) and harder; (3) ufo: a tighter difficulty spread between seeds at one tier; (4) ship re-measured after the
wider corridors and the no-edge-spike rule; (5) swing checked against the tier windows; (6) re-rate. Stair path, ball and
spider are the reference: their numbers (gencps, gencheck, genscore) are what the others are moved toward.

## Notes on the data

- 2026-12-01: the first 1707 seed rows are mostly repeated builds of the short Hellgate (the patch-count test builds), so its
  types (closecube, ball, staircase, the two board stair paths) dominate. Empty ends and low cps are the same problem seen
  twice: the cube types end ~1 s before their edge, and the play-test family "empty transitions" (g006) is that too.
