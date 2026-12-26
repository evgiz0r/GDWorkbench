# Community levels played in real GD: run16

Written by `tools/ladderrunmd.js`. The plays, tick by tick: `gdruns/<id>.<route>.tsv.gz`. dx, dy = simulation minus game, in units.
Same ending = both clear, or both die within 2 ticks. A gap that grows slowly is not a parting (`tools/gdruns.js` calls it a drift).

## run16: 2 plays, 0 cleared in GD, 2 died

| id | name | GD | simulation | first parting (mode, dx, dy) | same ending |
|---|---|---|---|---|---|
| 91791295 | Power #1 | died 54.4 %, tick 7832 | clears | none | NO |
| 63521554 | Power #2 | died 69.7 %, tick 13725 | clears | tick 1695, cube, 0, -6.64 | NO |

## Solver, gauntlet levels from number 31 (15 minute cap)

2 of 9 clear in the simulation (a simulation clear is not a GD clear: the table above says what GD did).

| id | name | simulation | stopped by | beamroute --back 600 |
|---|---|---|---|---|
| 81764520 | Water #3 | stops at 51.7 %, block 1154.5 | spike |  |
| 92971865 | Water #5 | stops at 6.7 %, block 146.8 | the cap | SEARCH: 13.6% -> 14.0% (local\tmp\beam_c92971865.json) |
| 108372523 | Haunted #3 | stops at 32.5 %, block 493.3 | spike |  |
| 110398067 | Haunted #2 | stops at 12 %, block 149.7 | the cap | SEARCH: 1.4% -> 8.7% (local\tmp\beam_c110398067.json) |
| 128992032 | Acid #1 | stops at 67.2 %, block 853.6 | saw |  |
| 70511594 | Haunted #4 | stops at 19.3 %, block 325.4 | the cap | SEARCH: 20.6% -> 22.1% (local\tmp\beam_c70511594.json) |
| 83158255 | Acid #5 | stops at 68.1 %, block 572.4 | skipped a portal |  |
| 91791295 | Power #1 | clears |  |  |
| 63521554 | Power #2 | clears |  |  |

## Notes

- Power #1 91791295: a dual. The first player never parts before GD died at tick 7832 (saw 1707), but the SECOND player parts at 5817 (186 partings; same on 3958fe65): look there first.
- Power #2 63521554: first parting at 1695 (cube, 6.64 lower in ours); GD died at 13725 on saw 1705.
- Acid #3 124602136 clears in the simulation; GD had already played it in Run 15 (died, tick 2497, first parting 2344), so it was not solved or played again.
- Levels 21 to 30 were finished on 2026-12-25 (local groups_done.txt), so this run starts at 31.
- Level files for the cloud: `node tools/stagecomm.js pack` wrote 111 levels to Documents/GDLevelMaker/local/xfer/ladder16 (11 parts and manifest.txt,
  archive sha256 64b977675339ff828a6417a96dbcb0f0e934b913b7189c2c4fb6d4ac0dd3974a). Not in git.
