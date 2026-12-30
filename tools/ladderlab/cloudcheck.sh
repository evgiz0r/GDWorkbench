# sh tools/ladderlab/cloudcheck.sh <branch> : the cloud thread's check of a PC ladder branch before it is merged to main (2 min 30 s on 4 cores).
# Merges origin/<branch> and origin/main in a fresh worktree (a long-used clone's own local/ gives false fails), runs the physics tests there and
# compares tests/saved_routes.js with origin/main; prints the changed files for the look for level data. "SAME" and no "FAILED" = fit to merge.
set -e
cd "$(git rev-parse --show-toplevel)"; git fetch -q origin main "$1"
D=$(mktemp -d); git worktree add -q --detach "$D/a" origin/main; git worktree add -q --detach "$D/b" origin/main
trap 'git worktree remove --force "$D/a"; git worktree remove --force "$D/b"; rm -r "$D"' EXIT
(cd "$D/b"; git merge -q --no-edit "origin/$1") || { echo "FAILED: merge conflict"; exit 1; }
git log --oneline "origin/main..origin/$1"; (cd "$D/b"; git diff --stat origin/main | cat)
set +e
for s in a b; do (cd "$D/$s"; node tests/saved_routes.js 2>&1 | sort > "$D/$s.txt") & done
(cd "$D/b"; for t in gd_rules_ladder gd_rules_mains flip_head spider_slope spider_from slope_launch wave_ride fly_tip band_retake ceil_head turned_orb fix_radius area_lab fast_states; do
  node tests/$t.js > "$D/$t.txt" 2>&1 && echo "ok     $t" || { echo "FAILED $t"; tail -5 "$D/$t.txt" | cut -c1-300; }; done) &
wait
# our own levels that lean on triggers (a rule of the ladder's may change them): "changed" is no failure by itself; look which rule does it (GDLM_<RULE>=0) and whether the level still clears
L=""; for n in gdlm_105_random_tower gdlm_126_desktop_chaos gdlm_136_house_of_cards gdlm_137_breakout gdlm_44_hellgate_lives lab/gdlm_119_prison_v4 lab/gdlm_125_dollhouse_tower lab/gdlm_chess_lab; do L="$L levels/$n.gdlvl"; done
(cd "$D/b"; GDLM_HEAVY_PIN=0 timeout 240 node tools/tickhash.js $L --against "$D/a" --taps 0 --jobs 3 2>&1 | grep -i "changed\|identical\|error" | cut -c1-300 || echo "tickhash: not finished")
[ -s "$D/a.txt" ] && diff "$D/a.txt" "$D/b.txt" && echo "saved_routes: SAME as main" || echo "FAILED: saved_routes differs from main"
