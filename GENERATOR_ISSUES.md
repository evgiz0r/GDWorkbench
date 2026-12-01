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
 1. [thrown] empty ends -- 9.6: 96% of 1707 seeds; closecube 99%, ball 100%, staircase 100%
 2. [thrown] low cps -- 7.9: 79% of 1707 seeds; closecube 100%, ball 100%, staircase 99%
 3. [patch] patched blocks -- 7.5: 3 time(s), 15 in all; my-mwz1637w 8, closecube 6, my-mwz8kaem 1
 4. [thrown] too easy -- 4.5: 45% of 1707 seeds; closecube 66%, ball 100%
 5. [play-test] indicators -- 4: 1 report(s) (g004), 1 not fixed at the source; 
 6. [play-test] bare hazards -- 3: 1 report(s) (g001), 1 not fixed at the source; TowerOfSkill v13
 7. [play-test] patch blocks -- 3: 1 report(s) (g007), 1 not fixed at the source; short Hellgate copy
 8. [play-test] empty transitions -- 2: 1 report(s) (g006), 1 not fixed at the source; TowerOfSkill v19
 9. [thrown] seam out -- 1.5: 15% of 1707 seeds; closecube 25%, my-mwz8kaem 37%, ball 0%
10. [play-test] black slots -- 1: 1 report(s) (g002), 0 not fixed at the source; ThumperJumper v3.3
11. [play-test] off-grid blocks -- 1: 1 report(s) (g003), 0 not fixed at the source; ThroughHell (Hellgate)
12. [play-test] end sign -- 1: 1 report(s) (g005), 0 not fixed at the source; ThroughHell v5.13
13. [play-test] hard ships -- 1: 1 report(s) (g008), 0 not fixed at the source; ThumperJumper v2
14. [play-test] spikes on slopes -- 1: 1 report(s) (g009), 0 not fixed at the source; ThumperJumper
15. [play-test] seams -- 1: 1 report(s) (g010), 0 not fixed at the source; 
16. [play-test] respawn run-in -- 1: 1 report(s) (g011), 0 not fixed at the source; TowerOfSkill v21
17. [play-test] fly corridor room -- 1: 1 report(s) (g012), 0 not fixed at the source; TowerOfSkill v21
18. [thrown] tight -- 0.6: 6% of 1707 seeds; my-mwz1637w 35%, closecube 6%
```
(2026-12-01 02:21 UTC, `node tools/genissues.js write`)
<!-- /RANK -->

## Notes on the data

- 2026-12-01: the first 1707 seed rows are mostly repeated builds of the short Hellgate (the patch-count test builds), so its
  types (closecube, ball, staircase, the two board stair paths) dominate. Empty ends and low cps are the same problem seen
  twice: the cube types end ~1 s before their edge, and the play-test family "empty transitions" (g006) is that too.
