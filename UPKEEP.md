# Upkeep: the checks that run by themselves

Evgeni, 2026-12-29, asked whether to scan every push: "Every push sounds too much ... it would waste, I think, way too much. We just need some sense of general security and some
more recurring checks", for security, performance "and just some recurring maintenance tasks". So nothing runs on a push. Two things run:

| when | what | costs |
|---|---|---|
| every day, 02:23 UTC | `.github/workflows/daily.yml`: secrets and risky workflows in the repo and its newest 400 commits, and the local servers' guard | nothing (GitHub's machine, no Claude) |
| once a week | a scheduled task: Claude runs `node tools/upkeep.js --tests`, mends what is safe to mend, and writes to him only when something needs him | one small Claude run |

`node tools/upkeep.js` runs the same by hand (~1.5 min; `--tests` adds the whole test suite, ~20 min; `--only security,speed,upkeep,tests` = parts of it). It prints a LOOK line for each thing that needs somebody:

- **security**: `secscan.js --history`, `tests/webguard.js`, pull requests and issues by strangers (number and link, never their words), the newest run of each workflow, and whether the daily scan still runs.
- **speed**: the solver on the 18 frozen bench levels (17 s) against the baseline in `knowledge/upkeep.json`: 1.25x the search steps on a level (steps are the same on every computer), a level it no longer solves,
  or 1.6x the time a step takes. Slower on purpose: `node tools/upkeep.js --accept` makes today the baseline; say why in the commit.
- **upkeep**: sizes against their limits (CLAUDE.md, all files, the biggest file, the repository, branches, the viewer's folder), our three public pages answer, undefined names in the code, saved routes that stopped clearing, own pull requests that
  stand still for a week.
- **tests**: tests that fail and are not in `tests/known_failing.json`.

## What the weekly round does

1. `node tools/upkeep.js --tests` on a fresh main. Nothing to do: end quietly, no message.
2. Mend only what is small and safe: a route (`tools/routefix.js`), a missing require, a test that needs a new number, a stale note. One pull request, merged when its tests pass.
3. Bigger things are told to him in one short message, the most important first: a leaked secret (replace the key first, SECURITY.md rule 1), something by a stranger, a real slowdown, a broken page.
4. Known and fine: raise its limit in `knowledge/upkeep.json`, or add it to `oldPulls` / `oldRoutes` there, with the reason in the commit, so nobody hears it twice.
5. Deleting (branches, old files, closing pull requests) needs his yes. Branches: a list in `knowledge/upkeep/` + `tools/branchclean.js`,
   run on his laptop or PC (a cloud thread gets a 403). Before closing an old pull request, look for work main lacks: on 2026-12-29 two of six had some (the uploaded
   Rainbow Road's source, prison round 16). The 2026-12-29 list keeps the branches with work main lacks and those under two days old. No subagents, no other work, at most about half an hour.

Cloud sessions start with a partial copy of the repo: run `git fetch --unshallow origin` before `--tests`, or chunkmove, edit_replays, judge and measures fail for nothing. A test that hits the suite's 240 s
limit (tierfit, prisonlab) is run again by itself before it counts.

A new recurring check goes in here: free and silent ones in `daily.yml`, the rest as a part of `tools/upkeep.js`. Never a new scheduled task of its own.
Not checkable from here (only he sees them, in GitHub's settings): two-step login, protection of main, push protection.
