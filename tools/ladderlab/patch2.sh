# sh tools/ladderlab/patch2.sh <id> <route> <old route> <out> [rounds 6] [secs 40]: where <route> dies, a short flood from 150 ticks before, then the old route's presses again as soon as they fit; round after round
D=local/ladder/run17; id=$1; cp $2 $D/keep/p_$id.json; old=$3; out=$4
for i in $(seq 1 ${5:-6}); do
 e=$(node -e 'process.env.GDLM_ENDGD="1";const {GD,readGdlvl}=require("./tools/io.js"),fs=require("fs");const L=readGdlvl("local/community/'$id'.gdlvl").level;const s=GD.run(GD.playWorld(GD.makeWorld(L.objects,L.header)),JSON.parse(fs.readFileSync("'$D/keep/p_$id.json'")).events,{asGame:true}).path;const z=s[s.length-1];console.log(z.done&&!z.dead?"CLEARS":s.length-1);console.error("round '$i' ends",s.length-1,"x",z.x.toFixed(0),z.why)')
 [ "$e" = CLEARS ] && break
 node tools/floodroute.js c$id --route $D/keep/p_$id.json --from-tick $((e-150)) --grain 2 --states 1500 --secs ${6:-40} --out $D/keep/pf_$id.json > $D/fl/$id.patch.log 2>&1; tail -n 2 $D/fl/$id.patch.log | head -1 | cut -c1-160
 if grep -q "^CLEARS" $D/fl/$id.patch.log; then nice node tools/ladderlab/clrg.js $id=$D/keep/pf_$id.json | grep -q CLEARS && { cp $D/keep/pf_$id.json $out; echo "the flood itself clears"; break; }; fi
 nice node tools/joinroute.js $id $D/keep/pf_$id.json $old $((e+5)) $((e+500)) $D/keep/pj_$id.json --step 4 | tail -n 2 | cut -c1-160
 cp $D/keep/pj_$id.json $D/keep/p_$id.json; cp $D/keep/p_$id.json $out
done
