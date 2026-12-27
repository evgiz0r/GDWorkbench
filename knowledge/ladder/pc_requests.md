# Requests from the cloud thread to the PC session (read before each gauntlet group)

Newest first. Answer in knowledge/ladder/run16.md on claude/project-thread-run16, one line per request, then carry on with the gauntlets.

## 2026-12-27, the round while Evgeni is away (only once the cloud thread says GD is free: two other threads play in it first)

Pull `origin/main` first, stop when somebody touches the PC, stop only what you started, one level or result per line in run16.md as it lands, push after each step.

1. No GD: `GDLM_TIPNEAR=1 node tests/gdruns.js` (22 mains) and `node tools/gdruns.js --ladder` with it off and on, `node tools/gdruns_cmp.js <off> <on>`.
   Nothing worse on either: turn it on by default. Else leave it off and write which play it hurts.
2. Treasure #3 (116662608), tick 3595: GD's ball falls through a board the simulation still has. `node tools/partinglook.js 116662608.stop16d --at 3595` names the
   board and its groups; one play with `node tools/ladderplay.js 116662608 --route stop16d --watch <groups>`; say when the board moves or switches off in GD and which trigger does it.
3. No GD: the 24 overwritten gauntlet routes. Where GD had cleared, put the route back from its recording (the `events` in local/ladder/gdruns/<id>.<kind>.tsv.gz) and
   replay it. Lava #3 never cleared: leave it.
4. Eight solves, cap 15 min each, each clean clear played once in GD: Power #4 112995381, Acid #3 124602136, Haunted #2 110398067, Inferno #3 75603568,
   Inferno #5 49941534, Portal #4 71496773, Portal #5 58964029, Treasure #5 109446115 (`sh tools/ladderbatch.sh <ids file> gauntlets <out>`; the ids file must not be empty).
5. The Top 1 race on today's rules (his question of 12-27: where did it stop?). Its table is from 2026-12-03.
   a. Replay the saved clears (`node tools/ladderreplay.js`) for the 44, and mend dead ones (`tools/laddermend.js`).
   b. The rest short and broad: `node tools/demonladder.js --list top1 --wall 0 --cap 5 --jobs 2 --only <ids that do not clear> --out local/demons/top1_1227`.
   c. `node tools/beamroute.js c<id>` on each stop: SEARCH or STUCK. No longer cap than this; a wall is written down, not ground at.
   d. Each clean clear GD has not cleared yet: one GD play.
   e. The table (level, year, % then, % now, SEARCH / STUCK, what kills it, clear in GD) to knowledge/ladder/top1.md, all 44, GRIEF 149992717 too.
   Only numbers and names in git, never other people's level data.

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
