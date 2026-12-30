// node tools/ladderlab/slopemode.js [ids file] : every mode change while the player rides a slope (GD's log alone: vy 0, y going up or down with x), and GD's speed on the tick of the change
const {load}=require("../gdruns.js");const ids=require("fs").readFileSync(process.argv[2]||"local/ladder/run16/ladder_ids.txt","utf8").split(/\s+/).filter(Boolean);
for(const id of ids){let r;try{r=load(id).rows}catch(e){continue}
  for(const k in r){const t=+k,a=r[t-2],b=r[t-1],c=r[t],d=r[t+1];if(!a||!b||!c||!d||b.mode===c.mode)continue;
    const dy=b.y-a.y,dx=b.x-a.x;if(b.vy!==0||a.vy!==0||Math.abs(dy)<0.2||Math.abs(dy)>5||!(dx>0.5))continue;
    console.log(id,t,b.mode+">"+c.mode,"slope",(dy/dx).toFixed(2),"g"+b.grav+">"+c.grav,b.mini?"mini":"big",b.mini!==c.mini?"SIZE":"","sp",b.sp+">"+c.sp,"vy",c.vy,d.vy,"dy",(c.y-b.y).toFixed(3),(d.y-c.y).toFixed(3))}}
