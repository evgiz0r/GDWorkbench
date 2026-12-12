#!/bin/bash
# bash tools/mains_solvetime.sh [max_secs] -- a full solve (difficulty_solve --sweep, no checkpoint, no resume) of every main
#   level in two lanes, so the showcase can show how long our solver takes per level (Evgeni 2026-11-29: "add solve time
#   for main levels, we will update it as it improves"). Each finished solve is recorded by difficulty_solve itself
#   (knowledge/measurements.jsonl, measure "solved", detail.how "sweep", detail.secs); a solve over max_secs (default 7200)
#   is stopped (the cap is wall time and counts the wait for a slot; detail.cpu is the comparable number) and logged as such in local/solvetime.log, which shows progress at any moment. Then: node tools/showcase_mains.js.
#   RUNS ON THE PC ONLY (RobTop's levels stay local): each solve waits for a heavy slot at low priority (tools/heavy.js).
MAX=${1:-7200}; MODE=${GDLM_SOLVE_MODE---coarse};   # --coarse (default: coarse to fine, the fast solver) or GDLM_SOLVE_MODE= for the plain every-frame sweep
 LOG=local/solvetime.log; mkdir -p local
PRI=${GDLM_SOLVE_PRI:-low};   # GDLM_SOLVE_PRI=normal: share the slots with other work (2026-12-12)
lane() { for n in "$@"; do s=$(date +%s); GDLM_HEAVY_PRIORITY=$PRI timeout "$MAX" node tools/difficulty_solve.js "$n" --sweep $MODE > "local/solvetime_$n.out" 2>&1; rc=$?
  echo "$n rc=$rc wall=$(( $(date +%s) - s ))s $(tail -1 local/solvetime_$n.out | cut -c1-160)" >> "$LOG"; done; }
echo "start $(date -u +%FT%TZ) max=${MAX}s" >> "$LOG"
lane 1 2 3 4 5 6 7 9 10 11 12 13 & lane 14 15 17 18 16 19 8 20 21 22 & wait
echo "done $(date -u +%FT%TZ)" >> "$LOG"
