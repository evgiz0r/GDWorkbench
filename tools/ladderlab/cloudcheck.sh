# sh tools/ladderlab/cloudcheck.sh <branch> : the cloud thread's check of a PC ladder branch before it is merged to main (just under 2 min on 4 cores, all busy; ~half a minute more when main's list is not kept from the last check).
# Merges origin/<branch> and origin/main in a fresh worktree (a long-used clone's own local/ gives false fails), runs the physics tests there and
# compares tests/saved_routes.js with origin/main; prints the changed files for the look for level data. "SAME" and no "FAILED" = fit to merge.
set -e
cd "$(git rev-parse --show-toplevel)"; git fetch -q origin main "$1"
D=$(mktemp -d); git worktree add -q --detach "$D/a" origin/main; git worktree add -q --detach "$D/b" origin/main
trap 'git worktree remove --force "$D/a"; git worktree remove --force "$D/b"; rm -r "$D"' EXIT
(cd "$D/b"; git merge -q --no-edit "origin/$1") || { echo "FAILED: merge conflict"; exit 1; }
git log --oneline "origin/main..origin/$1"; (cd "$D/b"; git diff --stat origin/main | cat)
set +e
# (one after the other: both at once ran out of memory on 15 GB, 2026-12-30, and "a part ended early" looks like a difference)
# a run's list is kept by the git tree it ran on: a merged branch's tree is the next check's main, which then need not run again (same files = same list). CLOUDCHECK_FRESH=1 = run both
K="${TMPDIR:-/tmp}/cloudcheck_saved"; mkdir -p "$K"
(for s in a b; do cd "$D/$s"; T="$K/$(git rev-parse 'HEAD^{tree}').txt"
  if [ $s = a ] && [ -z "$CLOUDCHECK_FRESH" ] && [ -s "$T" ]; then echo "saved_routes on main: kept from the last check of this same tree"; cp "$T" "$D/$s.txt"
  else node tests/saved_routes.js 2>&1 | sort > "$D/$s.txt"; grep -q "a part ended early" "$D/$s.txt" || cp "$D/$s.txt" "$T"; fi; done) &
# (gd_rules_ladder is a minute by itself, so it starts at once and the others go beside it)
(cd "$D/b"; for t in gd_rules_ladder slope_launch gd_rules_mains fast_states fly_tip area_lab ceil_head flip_head fix_radius spider_slope band_retake spider_from wave_ride turned_orb; do echo $t; done |
  D="$D" xargs -P2 -I{} sh -c 'node tests/{}.js > "$D/{}.txt" 2>&1 && echo "ok     {}" || { echo "FAILED {}"; tail -5 "$D/{}.txt" | cut -c1-300; }') &
# our own levels that lean on triggers, their planned presses on both physics (a rule of the ladder's may change them): where one DIFFERS look which rule does it (GDLM_<RULE>=0) and whether it still clears
cp tools/ladderlab/pathcmp.js "$D/pathcmp.js"
# (beside the tests, two at a time, each started only with 4 GB free; the longest first, so none is left alone at the end)
(cd "$D/b"; for l in lab/gdlm_125_dollhouse_tower gdlm_123_turning_tower gdlm_44_hellgate_lives gdlm_136_house_of_cards gdlm_126_desktop_chaos gdlm_137_breakout gdlm_122_canvas_run gdlm_105_random_tower gdlm_121_night_slalom lab/gdlm_chess_lab; do echo levels/$l.gdlvl; done |
  D="$D" xargs -P2 -I{} sh -c 'until [ "$(awk "/MemAvailable/ {print int(\$2/1024)}" /proc/meminfo)" -gt 4000 ]; do sleep 2; done; node "$D/pathcmp.js" "$D/a" {} || echo "FAILED {}"') &
wait
[ -s "$D/a.txt" ] && diff "$D/a.txt" "$D/b.txt" && echo "saved_routes: SAME as main" || echo "FAILED: saved_routes differs from main"
