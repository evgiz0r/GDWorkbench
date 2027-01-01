# ladderlab: the community ladder's small helpers

For the rounds on the home PC (knowledge/ladder/run17.md "Hand-off 2026-12-29 evening" says how a round goes). Run them from the work tree's root. They read recorded plays (`<id>.<route>`, tools/gdruns.js) and levels
in the shared `local/`, which are not in git. The first line of each file says what it does. The `.sh` files are copies of those in `local/ladder/run17/`, where they are run from.
- `checks.sh ["GDLM_A=0 ..."]`: the checks before a push side by side, each started only with 2.2 GB free; with the new rules' switches it also compares `saved_routes` with them off.
