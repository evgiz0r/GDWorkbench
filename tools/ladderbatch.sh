#!/bin/sh
# sh tools/ladderbatch.sh <ids file> <gauntlets|rated> <out dir> [cap min 15] [levels a group 10] [route name run14]   (PC only)
# Community levels never solved, group by group: tools/demonladder.js (2 at once), the clears judged by tools/ladderreplay.js (every
# portal taken), and each clean new one played once in the real game by tools/ladderplay.js before the next group starts.
# Everything streams to <out dir>; a group already in <out dir>/groups_done.txt is left out, so a stopped batch carries on.
ids=$1 list=$2 out=$3 cap=${4:-15} n=${5:-10} route=${6:-run14}; mkdir -p "$out"; touch "$out/groups_done.txt"
# an empty list is no list: with no id "--only" would mean every level (2026-12-26: 24 solved ones solved again)
grep -q '[0-9]' "$ids" || { echo "ladderbatch: no level ids in $ids"; exit 1; }
tr -s ' \r\n' '\n' < "$ids" | grep . | xargs -n "$n" | tr ' ' ',' | while read -r g; do
  grep -qx "$g" "$out/groups_done.txt" && continue
  echo "GROUP $(date -u +%H:%M) $g"
  GDLM_HEAVY_NOSYNC=1 node tools/demonladder.js --list "$list" --only "$g" --cap "$cap" --jobs 2 --out "$out" </dev/null 2>&1 | grep -E 'CLEAR|capped|dies|not fetched|Error' | sed 's/  -- .*//'
  node tools/ladderreplay.js --ids "$g" </dev/null > "$out/replay_last.txt" 2>&1; grep -E '^[0-9]+/[0-9]+ .* (clean|skips)' "$out/replay_last.txt"
  node tools/ladderplay.js --new --route "$route" </dev/null 2>&1 | grep -E 'GD CLEARED|GD died|no log|stopped'
  echo "$g" >> "$out/groups_done.txt"
done
echo "BATCH DONE"
