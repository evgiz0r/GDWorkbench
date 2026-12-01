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
 2. [thrown] empty ends -- 9.7: 97% of 2272 seeds; closecube 99%, ball 100%, staircase 100%
 3. [thrown] low cps -- 7.7: 77% of 2272 seeds; closecube 100%, ball 100%, staircase 99%
 4. [play-test] indicators -- 5: 2 report(s) (g004, g014), 1 not fixed at the source; ThroughHell v5.11
 5. [play-test] hard ships -- 5: 2 report(s) (g008, g017), 1 not fixed at the source; ThumperJumper v2, TowerOfSkill preview ship
 6. [thrown] too easy -- 4.1: 41% of 2272 seeds; closecube 66%, ball 100%, my-mwzejbmf 44%
 7. [patch] patched hazards -- 3.5: 7 time(s), 7 in all; my-mwz1s7po 3, wave 3, ball 1
 8. [play-test] bare hazards -- 3: 1 report(s) (g001), 1 not fixed at the source; TowerOfSkill v13
 9. [play-test] patch blocks -- 3: 1 report(s) (g007), 1 not fixed at the source; short Hellgate copy
10. [reroll] patched blocks -- 2.5: 2 time(s), 5 in all; my-mwz1637w 4, my-mwz7nxue 1
11. [play-test] empty transitions -- 2: 1 report(s) (g006), 1 not fixed at the source; TowerOfSkill v19
12. [play-test] bare blocks -- 2: 2 report(s) (g011, g012), 0 not fixed at the source; ThroughHell v5.15
13. [thrown] seam out -- 2: 20% of 2272 seeds; closecube 25%, wave 100%, my-mwzejbmf 81%
14. [play-test] black slots -- 1: 1 report(s) (g002), 0 not fixed at the source; ThumperJumper v3.3
15. [play-test] off-grid blocks -- 1: 1 report(s) (g003), 0 not fixed at the source; ThroughHell (Hellgate)
16. [play-test] end sign -- 1: 1 report(s) (g005), 0 not fixed at the source; ThroughHell v5.13
17. [play-test] spikes on slopes -- 1: 1 report(s) (g009), 0 not fixed at the source; ThumperJumper
18. [play-test] seams -- 1: 1 report(s) (g010), 0 not fixed at the source; 
19. [play-test] ending -- 1: 1 report(s) (g013), 0 not fixed at the source; ThroughHell v5.13
20. [play-test] g015 -- 1: 1 report(s) (g015), 0 not fixed at the source; ThroughHell v5.15
21. [play-test] g016 -- 1: 1 report(s) (g016), 0 not fixed at the source; ThroughHell v5.16 build
22. [thrown] sparse -- 0.9: 9% of 2272 seeds; my-mwz1s7po 93%, my-mwzejbmf 67%, wave 39%
23. [thrown] seam in -- 0.7: 7% of 2272 seeds; my-mwzejbmf 100%, my-mwz7nxue 28%, wave 14%
24. [thrown] tight -- 0.6: 6% of 2272 seeds; my-mwz1637w 32%, closecube 6%, my-mwzejbmf 19%
25. [thrown] flies around -- 0.5: 5% of 2272 seeds; wave 100%, my-mwzejbmf 15%
26. [thrown] top hug -- 0.1: 1% of 2272 seeds; wave 21%, my-mwz1s7po 1%
```
(2026-12-01 02:59 UTC, `node tools/genissues.js write`)
<!-- /RANK -->

## Notes on the data

- 2026-12-01: the first 1707 seed rows are mostly repeated builds of the short Hellgate (the patch-count test builds), so its
  types (closecube, ball, staircase, the two board stair paths) dominate. Empty ends and low cps are the same problem seen
  twice: the cube types end ~1 s before their edge, and the play-test family "empty transitions" (g006) is that too.
