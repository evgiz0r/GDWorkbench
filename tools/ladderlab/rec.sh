# sh rec.sh <id.route> ... : a cleared play -> knowledge (log, route, id list) and the tally
for p in "$@"; do cp local/ladder/gdruns/$p.tsv.gz knowledge/ladder/gdruns/; grep -qx "$p" local/ladder/run16/ladder_ids.txt || echo "$p" >> local/ladder/run16/ladder_ids.txt
node -e 'const G=require("./tools/gdruns.js"),p=process.argv[1],r=G.load(p),id=p.split(".")[0];if(r.outcome!=="cleared")throw p+" "+r.outcome;require("fs").writeFileSync("knowledge/ladder/routes/c"+id+".clear.json",JSON.stringify({n:"c"+id,events:r.events}));console.log(p,"cleared",r.tick,r.events.length+" inputs")' $p; done
node tools/laddertally.js 2>&1 | tail -2
