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
 1. [patch] patched blocks -- 10: 10 time(s), 31 in all; my-mwz1637w 20, closecube 6, my-mwz7nxue 3, my-mwz8kaem 1, my-mwz1s7po 1
 2. [thrown] empty ends -- 9.3: 93% of 3232 seeds; closecube 99%, ball 100%, my-mwz8kaem 96%
 3. [thrown] low cps -- 7.8: 78% of 3232 seeds; closecube 100%, ball 100%, staircase 99%
 4. [thrown] too easy -- 5.1: 51% of 3232 seeds; ball 100%, closecube 66%, my-mwzejbmf 78%
 5. [play-test] indicators -- 5: 2 report(s) (g004, g014), 1 not fixed at the source; ThroughHell v5.11
 6. [patch] patched hazards -- 3.5: 7 time(s), 7 in all; my-mwz1s7po 3, wave 3, ball 1
 7. [play-test] bare hazards -- 3: 1 report(s) (g001), 1 not fixed at the source; TowerOfSkill v13
 8. [play-test] patch blocks -- 3: 1 report(s) (g007), 1 not fixed at the source; short Hellgate copy
 9. [play-test] hard ships -- 3: 3 report(s) (g008, g018, g017), 0 not fixed at the source; ThumperJumper v2, TowerOfSkill v20 floor 1 (harder), all ship / wave, TowerOfSkill preview ship
10. [thrown] sparse -- 2.7: 27% of 3232 seeds; my-mwzejbmf 87%, my-mwz1s7po 96%, opencube 100%
11. [reroll] patched blocks -- 2.5: 2 time(s), 5 in all; my-mwz1637w 4, my-mwz7nxue 1
12. [play-test] empty transitions -- 2: 1 report(s) (g006), 1 not fixed at the source; TowerOfSkill v19
13. [play-test] bare blocks -- 2: 2 report(s) (g019, g020), 0 not fixed at the source; ThroughHell v5.15
14. [thrown] seam out -- 1.5: 15% of 3232 seeds; closecube 25%, wave 43%, my-mwzejbmf 32%
15. [play-test] black slots -- 1: 1 report(s) (g002), 0 not fixed at the source; ThumperJumper v3.3
16. [play-test] off-grid blocks -- 1: 1 report(s) (g003), 0 not fixed at the source; ThroughHell (Hellgate)
17. [play-test] end sign -- 1: 1 report(s) (g005), 0 not fixed at the source; ThroughHell v5.13
18. [play-test] spikes on slopes -- 1: 1 report(s) (g009), 0 not fixed at the source; ThumperJumper
19. [play-test] seams -- 1: 1 report(s) (g010), 0 not fixed at the source; 
20. [play-test] respawn run-in -- 1: 1 report(s) (g011), 0 not fixed at the source; TowerOfSkill v21
21. [play-test] fly corridor room -- 1: 1 report(s) (g012), 0 not fixed at the source; TowerOfSkill v21
22. [play-test] ending -- 1: 1 report(s) (g013), 0 not fixed at the source; ThroughHell v5.13
23. [play-test] g015 -- 1: 1 report(s) (g015), 0 not fixed at the source; ThroughHell v5.15
24. [play-test] g016 -- 1: 1 report(s) (g016), 0 not fixed at the source; ThroughHell v5.16 build
25. [play-test] corridor room -- 1: 1 report(s) (g021-3ck), 0 not fixed at the source; Hellgate v5.17
26. [play-test] speed -- 1: 1 report(s) (g022-dxa), 0 not fixed at the source; ThumperJumper
27. [thrown] flies around -- 0.9: 9% of 3232 seeds; wave 53%, opencube 45%, my-mwzejbmf 24%
28. [thrown] tight -- 0.7: 7% of 3232 seeds; my-mwz1637w 27%, closecube 6%, wave 13%
29. [thrown] seam in -- 0.6: 6% of 3232 seeds; my-mwzejbmf 48%, my-mwz7nxue 19%, wave 6%
30. [thrown] top hug -- 0.4: 4% of 3232 seeds; wave 35%, my-mwz1s7po 11%, fly 100%
31. [thrown] lazy slide -- 0.2: 2% of 3232 seeds; my-mwz1s7po 18%, fly 100%, my-mwz7nxue 1%
32. [thrown] slide blocked -- 0.1: 1% of 3232 seeds; fly 67%, my-mwz1s7po 4%
33. [thrown] flat flight -- 0.1: 1% of 3232 seeds; fly 100%, my-mwz1s7po 1%
34. [thrown] spam -- 0: 0% of 3232 seeds; wave 0%
```
(2026-12-01 03:19 UTC, `node tools/genissues.js write`)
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
| GDLM 44 hellgate short | 12-01 02:21 | 6 | 94.2 | 99% | 0% | 16 | empty ends 100%, low cps 73%, sparse 37% |
| tower floor 1 | 12-01 02:21 | 3 | 92 | 99% | 0% | 24.7 | low cps 100%, sparse 99%, empty ends 91% |
| tower floor 2 | 12-01 02:27 | 3 | 140 | 99% | 0% | 19.8 | empty ends 90%, too easy 69%, low cps 66% |
| tower floor 3 | 12-01 02:47 | 4 | 66 | 98% | 0% | 5.4 | too easy 100%, low cps 86%, empty ends 65% |
<!-- /STATS -->

## Evgeni's rating per section type (snapshot, re-rate after each round)

Not a gameplay rule: where each generator stands on the date. Re-ask him after each fix round and add a row.

| date | stair path | ball | spider | ship | ufo | robot | wave | swing |
|---|---|---|---|---|---|---|---|---|
| 2026-12-01 | strong | strong | strong | ok, too hard | random: sometimes hard, sometimes easy | too easy, sometimes two ways | ok | a bit hard (maybe fixed), playable |
| 2026-12-01 03:10, after the wider corridors + no cliff-edge spikes (tower v22) | | | | "back to not extreme" | | | | |

Plan from it (2026-12-01, in order): (1) click plan to the exit (empty section ends); (2) robot: one forced route (second
ways blocked) and harder; (3) ufo: a tighter difficulty spread between seeds at one tier; (4) ship re-measured after the
wider corridors and the no-edge-spike rule; (5) swing checked against the tier windows; (6) re-rate. Stair path, ball and
spider are the reference: their numbers (gencps, gencheck, genscore) are what the others are moved toward.

## Notes on the data

- 2026-12-01: the first 1707 seed rows are mostly repeated builds of the short Hellgate (the patch-count test builds), so its
  types (closecube, ball, staircase, the two board stair paths) dominate. Empty ends and low cps are the same problem seen
  twice: the cube types end ~1 s before their edge, and the play-test family "empty transitions" (g006) is that too.
