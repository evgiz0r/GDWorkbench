// node tools/ladderlab/watch.js <play> <tick a> <tick b> [fields y,vy] : every write to the player's fields inside those steps, with the line of lib/physics.js that wrote it
const fs=require("fs"),M=require("module"),path=require("path");const root=process.cwd();
const P=path.join(root,"lib","physics.js");const [play,a,b,F="y,vy"]=process.argv.slice(2);
const ex=M._extensions[".js"];M._extensions[".js"]=function(m,f){if(path.resolve(f)!==P&&path.resolve(f)!==P.replace("physics.js","physics.next.js"))return ex(m,f);let t=fs.readFileSync(f,"utf8");t=t.replace(/(  function stepOne\(w, s, inp\) \{)/,"$1 if(globalThis.__W)globalThis.__W(s);");m._compile(t,f)};
process.env.GDLM_RUNCACHE="0";
globalThis.__W=s=>{const tk=s.tick;if(tk<+a-1||tk>+b)return;for(const k of F.split(",")){let v=s[k];if(Object.getOwnPropertyDescriptor(s,k)?.get)continue;Object.defineProperty(s,k,{enumerable:true,configurable:true,get:()=>v,set(n){if(n!==v&&s.tick>=+a-1&&s.tick<=+b)console.log("t",s.tick,k,typeof v==="number"?v.toFixed(3):v,"->",typeof n==="number"?n.toFixed(3):n,(new Error().stack.split("\n").slice(2,5).map(l=>(l.match(/at (\S+) .*:(\d+):\d+/)||[]).slice(1).join(":")).join(" < ")));v=n}})}};
const G=require(path.join(root,"tools/gdruns.js"));G.compare(play);
