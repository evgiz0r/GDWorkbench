# sh reg2.sh <name> <base> [at once 3] [plays a worker 16]: every recorded play in today's simulation against an earlier recheck, in many short workers (a worker keeps each level it has loaded: 18 long ones at 5 at once
# left 100 MB free, 2027-01-01), plays of one level together, each started only with 3.5 GB free (one big level alone takes over 2 GB). Stopped or not, run again it does only the plays still missing. The main levels beside them (kept too once done)
cd "$(git rev-parse --show-toplevel)"; O=local/ladder/run17; L=local/ladder/run16/ladder_ids.txt; export O R=$1
[ "$(tail -n 1 $O/$1.main 2>/dev/null | grep -c "go in the simulation")" = 1 ] || nice -n 12 node tests/gdruns.js > $O/$1.main 2>&1 &
cat $O/$1.p.* 2>/dev/null | grep " game " | sed 's/ .*//' | sort -u > $O/$1.have
tr -s " \r\n" "\n" < $L | grep . | sort -u | comm -23 - $O/$1.have > $O/$1.todo; echo "$(wc -l < $O/$1.todo) plays to do"
xargs -n ${4:-16} < $O/$1.todo | awk '{print NR "|" $0}' | tr '\n' '\0' | xargs -0 -P ${3:-3} -I{} sh -c 'j="{}"; f=$O/$R.p.$(date +%s)_${j%%|*}; until [ $(node -p "Math.round(require(\"os\").freemem()/1048576)") -gt 3500 ]; do sleep 3; done; nice -n 12 node tools/gdruns.js ${j#*|} > $f 2>&1'
wait; cat $O/$1.p.* > $O/$1.txt; node tools/gdruns_cmp.js $O/$2.txt $O/$1.txt; tail -n 1 $O/$1.main
