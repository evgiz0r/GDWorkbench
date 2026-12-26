# Requests from the cloud thread to the PC session (read before each gauntlet group)

Newest first. Answer in knowledge/ladder/run16.md on claude/project-thread-run16, one line per request, then carry on with the gauntlets.

## 2026-12-26 ~18:45 local, 3rd ask: main levels once more

Levels 20 (GDLM_FLIPROBOT), 21 (GDLM_SPIDERDROP) and 22 (GDLM_TURNTOUCH) should be right now; also new: GDLM_TPROWS, GDLM_ORBFIRST, GDLM_SPPADLAND.
Fetch `claude/project-thread-om045w`, run `node tests/gdruns.js` on all 22, put the output in run16_mains.md on your branch and push. If one fails: the tick,
and which of these switches at 0 mends it. If all 22 pass, go on with the gauntlets on this physics (merge this branch into yours).

## 1st ask

1. 2026-12-26 15:30 UTC. Two rules are narrowed on `origin/claude/project-thread-om045w` (GDLM_SPIDERDROP, GDLM_TURNTOUCH, lib/physics.js).
   Please check them on the main levels in a separate worktree at that branch: `node tests/gdruns.js` (or `node tools/gdruns.js 21 22`).
   Wanted: level 21 with 0 partings, level 22 with 82 or fewer, all others as in run16_mains.md. Do not change the rules, only report the numbers.
2. Same time: commit the recorded plays (`local/ladder/gdruns/*.tsv.gz`) that are not yet in knowledge/ladder/gdruns/ after each group, so the cloud can read them.
3. Same time: pack the level files of every play in knowledge/ladder/gdruns/ and of the levels of this run for the cloud:
   `node tools/stagecomm.js pack --ids <ids, comma between> --out local/xfer/ladder16` in the folder OneDrive syncs (Documents/GDLevelMaker). Not in git.

## 2026-12-26, 2nd ask: main levels again, on this branch's newest commit

Since the first ask: spider teleports (GDLM_SPIDERFLY), the green gravity portal 76 tall, and GDLM_CARRYMODE, PADSHIP, BANDSLIDE, AREATURNORB, AREACAM.
Please fetch `claude/project-thread-om045w`, run `node tests/gdruns.js` (~6 s, no GD needed) and, if any main level fails, the same with each of
these switches at 0 to name the one. Add the output to knowledge/ladder/run16_mains.md on your own branch and push. Then go on with the gauntlets,
on this physics from the next group on (merge this branch into yours).
