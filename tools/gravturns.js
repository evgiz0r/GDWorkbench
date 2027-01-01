// node tools/gravturns.js <community id> <route.json> <from x> <to x>: where a route changes gravity, mode or size there, and the gravity / mode / size portals and turning orbs of that stretch.
// For a route that drifts out of its level: which turn did it leave out? (Water #3 81764520, x 48000.)
const {GD,readGdlvl}=require("./io.js"),fs=require("fs"),[,,id,f,a,b]=process.argv;const L=readGdlvl(__dirname+"/../local/community/"+id+".gdlvl").level,w=GD.playWorld(GD.makeWorld(L.objects,L.header));
const A=GD.run(w,JSON.parse(fs.readFileSync(f)).events,{asGame:true}).path;let p={};
for(let t=0;t<A.length;t++){const s=A[t];if(s.x<+a||s.x>+b){p=s;continue;}if(s.grav!==p.grav||s.mode!==p.mode||!!s.mini!==!!p.mini)console.log(t,"x",s.x.toFixed(0),"y",s.y.toFixed(0),s.mode,s.mini?"mini":"","g"+s.grav,s.act||"");p=s;}
for(const q of w.items)if(q.o.x>+a&&q.o.x<+b&&(/gravity|mode|size|dual/.test(q.kind)||/blue|green|spider/.test(q.d.act||"")))console.log("   there:",q.o.id,q.kind,q.o.x,q.o.y,q.dyn?"dyn":"",q.d.mode||q.d.act||"");
