// node headspin.js [max rows]: GD's own angle of a cube whose head a block stops (speed toward his head, then 0, then falling), read from the logs alone: the turn a tick before it, how many ticks he stands still after
// it, his fall speed on the last still tick and the first turning one
const fs=require("fs"),z=require("zlib"),D="local/ladder/gdruns/",seen=new Set(),max=+process.argv[2]||60;let n=0;const sum={};
for(const f of fs.readdirSync(D)){if(!f.endsWith(".tsv.gz"))continue;let t;try{t=z.gunzipSync(fs.readFileSync(D+f)).toString();}catch(e){continue;}
const R=t.split("\n").filter(l=>/^\d/.test(l)).map(l=>{const c=l.split("\t");return{t:+c[0],x:+c[1],y:+c[2],vy:+c[3],m:c[4],g:+c[5],mi:c[6],sp:c[7],a:+c[10]};});
const d=(i)=>((R[i].a-R[i-1].a)%360+540)%360-180;
for(let i=3;i<R.length-25;i++){const a=R[i-1],b=R[i],c=R[i+1];if(a.m!=="cube"||b.m!=="cube"||c.m!=="cube"||a.g!==b.g||b.g!==c.g||!(a.vy*a.g>1)||b.vy!==0||!(c.vy*c.g<-0.1&&c.vy*c.g>-0.5)||R[i+2].vy*b.g>-0.25)continue;
const key=f.split(".")[0]+" "+b.x.toFixed(0)+" "+b.y.toFixed(0);if(seen.has(key))continue;seen.add(key);let k=i+1;while(k<i+25&&R[k]&&R[k].m==="cube"&&Math.abs(d(k))<0.02)k++;
const still=k-i-1,w=(still?"stops "+still:"turns on")+" mini"+a.mi;sum[w]=(sum[w]||0)+1;
if(n++<max)console.log(f.replace(".tsv.gz",""),b.t,"g"+b.g,"mini"+b.mi,"sp"+b.sp,"before",d(i-1).toFixed(2),"at",d(i).toFixed(2),"still",still,"vy last still",(R[k-1].vy*b.g).toFixed(3),"first turn",(R[k].vy*b.g).toFixed(3),"turn",d(k).toFixed(2),"dy",(b.y-a.y).toFixed(2));}}
console.log(n,"bumps",JSON.stringify(sum));
