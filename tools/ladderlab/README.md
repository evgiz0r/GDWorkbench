# ladderlab: the community ladder's small helpers

For the rounds on the home PC (knowledge/ladder/run17.md "Hand-off 2026-12-29 evening" says how a round goes). Run them from the work tree's root. They read recorded plays (`<id>.<route>`, tools/gdruns.js) and levels
in the shared `local/`, which are not in git. The first line of each file says what it does. The `.sh` files are copies of those in `local/ladder/run17/`, where they are run from.
- `checks.sh ["GDLM_A=0 ..."]`: the checks before a push side by side, each started only with 2.2 GB free; with the new rules' switches it also compares `saved_routes` with them off.
- `reg2.sh <name> <base> [at once]`: every recorded play against an earlier recheck, in short workers with a memory guard; stopped, it carries on with the plays still missing. Use it instead of `reg.sh`.
- `bigwave.js [min ticks]`: the recorded plays with a full-size wave flying down, read from the logs in seconds: replay only those when a wave rule needs its margin.
- `headspin.js [max rows]`: does a cube whose head a block stops go on turning, read from the logs alone.
- `small.sh <dir> <id ...>`: a 4-minute flood from 600 ticks before the end of each level's saved route, a line each in `<dir>/small.txt`.
