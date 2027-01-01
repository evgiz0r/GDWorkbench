// node bigwave.js <min ticks>: the recorded plays where a full-size wave flies down for that many ticks or more (read from the logs alone, no replay) -> names, longest first
const fs=require("fs"),z=require("zlib"),D="local/ladder/gdruns/",min=+process.argv[2]||40;
const ids=fs.readFileSync("local/ladder/run16/ladder_ids.txt","utf8").split(/\s+/).filter(Boolean),out=[];
for(const k of ids){let t;try{t=z.gunzipSync(fs.readFileSync(D+k+".tsv.gz")).toString();}catch(e){continue;}if(!t.includes("\twave\t"))continue;let n=0;
for(const l of t.split("\n")){if(!l.includes("\twave\t"))continue;const c=l.split("\t");if(c[6]==="0"&&+c[3]<0)n++;}if(n>=min)out.push([k,n]);}
out.sort((a,b)=>b[1]-a[1]);for(const o of out)console.log(o[0],o[1]);
