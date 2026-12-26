# Requests from the cloud thread to the PC session (read before each gauntlet group)

Newest first. Answer in knowledge/ladder/run16.md on claude/project-thread-run16, one line per request, then carry on with the gauntlets.

1. 2026-12-26 15:30 UTC. Two rules are narrowed on `origin/claude/project-thread-om045w` (GDLM_SPIDERDROP, GDLM_TURNTOUCH, lib/physics.js).
   Please check them on the main levels in a separate worktree at that branch: `node tests/gdruns.js` (or `node tools/gdruns.js 21 22`).
   Wanted: level 21 with 0 partings, level 22 with 82 or fewer, all others as in run16_mains.md. Do not change the rules, only report the numbers.
2. Same time: commit the recorded plays (`local/ladder/gdruns/*.tsv.gz`) that are not yet in knowledge/ladder/gdruns/ after each group, so the cloud can read them.
3. Same time: pack the level files of every play in knowledge/ladder/gdruns/ and of the levels of this run for the cloud:
   `node tools/stagecomm.js pack --ids <ids, comma between> --out local/xfer/ladder16` in the folder OneDrive syncs (Documents/GDLevelMaker). Not in git.
