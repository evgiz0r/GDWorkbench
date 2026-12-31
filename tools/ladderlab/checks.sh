# sh checks.sh ["GDLM_A=0 GDLM_B=0"] : the checks before a push, side by side. The quick tests all at once; saved_routes (4 parts by itself) and, given the new rules' switches, once more with them off (= main), then the levels
# that differ (none = like main). Every recorded play is its own run: reg.sh (it needs the memory for itself).
O=local/ladder/checks; mkdir -p $O; rm -f $O/*.out $O/*.rc
# each part waits for 2.2 GB free before it starts, and the next one is asked a few seconds later: six test runs on top of a search and a replay check had left 4 MB (2026-12-31)
room() { until [ $(node -p 'Math.round(require("os").freemem()/1048576)') -gt 2200 ]; do sleep 3; done; }
for t in no_claude_links fast_states floodroute gd_rules_mains gd_rules_ladder; do room; (node tests/$t.js > $O/$t.out 2>&1; echo $? > $O/$t.rc) & sleep 3; done
room; (node tests/saved_routes.js > $O/saved.out 2>&1; [ -n "$1" ] && env $1 node tests/saved_routes.js > $O/saved_main.out 2>&1) &
wait
bad=0; for t in gd_rules_ladder gd_rules_mains fast_states floodroute no_claude_links; do r=$(cat $O/$t.rc); echo "$t: $([ "$r" = 0 ] && echo ok || echo "FAIL ($r)") $(tail -n 1 $O/$t.out | cut -c1-160)"; [ "$r" = 0 ] || bad=1; done
tail -n 1 $O/saved.out; if [ -n "$1" ]; then grep ^FAIL $O/saved.out | sort > $O/a.out; grep ^FAIL $O/saved_main.out | sort > $O/b.out; if diff $O/b.out $O/a.out; then echo "saved_routes: like main"; else echo "saved_routes: DIFFERS from main (< main, > here)"; bad=1; fi; fi
exit $bad
