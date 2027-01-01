# sh reg.sh <name> [base b91] [at once 3]: every recorded play in 18 small parts (each starts fresh, so memory stays low; a part waits while under 1.8 GB is free), then the main plays; prints the comparison
O=local/ladder/run17; L=local/ladder/run16/ladder_ids.txt; K=18; export O L K R=$1
rm -f $O/$1.p.*
seq 0 $((K-1)) | xargs -P ${3:-3} -I{} sh -c 'i={}; until [ $(node -p "Math.round(require(\"os\").freemem()/1048576)") -gt 1800 ]; do sleep 4; done; nice -n 12 node tools/gdruns.js $(tr -s " \r\n" "\n" < $L | awk "NR%$K==$i") > $O/$R.p.$i 2>&1'
nice -n 12 node tests/gdruns.js > $O/$1.main 2>&1
cat $O/$1.p.* > $O/$1.txt; node tools/gdruns_cmp.js $O/${2:-b91}.txt $O/$1.txt; tail -n 1 $O/$1.main
