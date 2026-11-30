// tools/cutcompare_page.js -- the page for tools/cutcompare.js (`node tools/cutcompare.js --page out.html`): one timeline per
// main level, our orchestrator's sections (type + mode) over where RobTop's level really changes (mode spans, change marks),
// with the agreement scores and the baselines. Private page only: it carries RobTop's mode timelines (times and modes).
"use strict";
const fs = require("fs"), path = require("path");
const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

function write(rows, sum, out, o = {}) {
  const data = rows.filter(r => !r.skip).map(r => ({ n: r.n, name: r.name, marks: r.marks || false, T: r.tEnd, score: r.score, before: r.before, base: r.base,
    secs: r.sections.map(s => [s.t0, s.t1, s.type, s.drop || "", s.real.mode, s.vibeOk ? 1 : 0, s.why, s.real.cpsRel]),
    real: r.real.map(c => [c.t, c.what.join(", "), c.hit ? 1 : 0, c.kinds.includes("mode") || c.kinds.includes("bg") || c.kinds.includes("mark") ? 1 : 0, c.kinds.every(k => k === "play" || k === "new") ? 1 : 0]),
    cuts: r.ourCuts.map(c => [c.t, c.hit ? 1 : 0]), fills: r.fills || [], booms: r.booms || [], layers: r.layers || [], spans: r.spans,
    times: require("./cutcompare.js").pairTimes(r.ourCuts.map(c => c.t), r.real).map(x => [x.ours, x.his, x.d == null ? null : x.d, x.what ? x.what.join(", ") : ""]) }));
  const skipped = rows.filter(r => r.skip).map(r => `${r.name} (${r.skip})`);
  // the songs to play beside each level (Evgeni 2026-11-29: "the play song button with the full length near each song"):
  // {<level n>: <url>} -- the private page's uploaded assets (RobTop's songs: private artifact only, never git)
  let songs = o.songs || {}; try { if (!o.songs) songs = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "local", "cutcompare", "songs.json"), "utf8")); } catch (e) {}
  const html = PAGE.replace("/*DATA*/", JSON.stringify({ data, sum, skipped, songs, tol: o.tol || 1, made: new Date().toISOString().slice(0, 16).replace("T", " ") }).replace(/</g, "\\u003c"))
    .replace("/*HOVER*/", fs.readFileSync(path.join(__dirname, "snippets", "hover.css"), "utf8"))
    .replace("<!--REFRESH-->", fs.readFileSync(path.join(__dirname, "snippets", "refresh.html"), "utf8"));
  fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true }); fs.writeFileSync(out, html);
}
module.exports = { write, esc };

const PAGE = `<title>Section cuts vs mains</title>
<meta name="claude:viewport-fit-sides" content="cover">
<link rel="preconnect" href="https://fonts.googleapis.com"><link href="https://fonts.googleapis.com/css2?family=Inter+Tight:wght@500;600;700&family=Inter:wght@400;500;600&display=swap" rel="stylesheet">
<style>
/* VOICE work: a test report of the orchestrator's cut step
   IDEA a mixing desk's arrangement view: song lanes stacked, ours above, RobTop's below
   PICTURE per level a two-lane timeline at true time scale, our cuts dropped as ticks onto his changes
   COLOUR white / near-black, one green for "agrees", warm red for drops; mode colours on his lane
   TYPE Inter Tight + Inter
   LAYOUT finding + figures row, then the level lanes full width; phone: lanes full width, labels above */
:root{color-scheme:light dark;--bg:light-dark(#ffffff,#0f1114);--ink:light-dark(#111318,#e9ebef);--dim:light-dark(#5d6470,#9aa1ad);--line:light-dark(#e2e5ea,#2a2f37);--panel:light-dark(#f5f6f8,#171a1f);--acc:light-dark(#0a8f55,#2fc17f);--miss:light-dark(#b9bec7,#4a505a)}
:root[data-theme=light]{color-scheme:light}:root[data-theme=dark]{color-scheme:dark}
*{box-sizing:border-box;min-width:0}
body{background:var(--bg);color:var(--ink);font:15px/1.5 Inter,system-ui,sans-serif;margin:0;overflow-x:clip}
.band{padding-block:44px 28px;padding-left:max(4vw,16px,env(safe-area-inset-left,0px));padding-right:max(4vw,16px,env(safe-area-inset-right,0px));max-width:1320px;margin:0 auto}
h1{font:700 clamp(26px,3.6vw,40px)/1.08 "Inter Tight",sans-serif;letter-spacing:-.02em;margin:0 0 8px;max-width:22em}
.lede{color:var(--dim);max-width:62em;margin:0 0 18px}
.figs{display:grid;grid-template-columns:repeat(auto-fit,minmax(9.5em,1fr));gap:10px;margin-bottom:6px}
.fg{border-top:2px solid var(--ink);padding-top:6px}.fg.k{border-color:var(--acc)}
.fg b{display:block;font:600 28px/1.1 "Inter Tight",sans-serif;font-variant-numeric:tabular-nums}.fg span{font-size:13px;color:var(--dim)}
.fold-h{cursor:pointer;user-select:none;font:600 19px/1.2 "Inter Tight",sans-serif;margin:22px 0 10px;display:flex;gap:8px;align-items:baseline}
.fold-h::before{content:"▾";font-size:13px;color:var(--dim)}.folded>.fold-h::before{content:"▸"}.folded>.fold-b{display:none}
.key{display:flex;flex-wrap:wrap;gap:6px 14px;font-size:13px;color:var(--dim);margin-bottom:10px}.key i{display:inline-block;width:12px;height:12px;border-radius:2px;vertical-align:-2px;margin-right:4px}
.lv{border-top:1px solid var(--line);padding:10px 0 12px}
.lh{cursor:pointer;user-select:none;display:flex;flex-wrap:wrap;gap:4px 14px;align-items:baseline;margin-bottom:6px}.lh::before{content:"▾";font-size:12px;color:var(--dim)}.lv.sfold>.lh::before{content:"▸"}.lv.sfold>.lb{display:none}.lh strong{font:600 16px "Inter Tight",sans-serif}
.sc{font-size:13px;color:var(--dim);font-variant-numeric:tabular-nums}.sc em{font-style:normal;color:var(--ink);font-weight:600}
.lane{position:relative;height:30px;border-radius:3px;background:var(--panel);overflow:hidden}
.lane.r{height:22px}
.seg{position:absolute;top:0;bottom:0;border-right:1px solid var(--bg);font-size:11px;line-height:30px;padding-left:4px;white-space:nowrap;overflow:hidden;color:#fff}
.lane.r .seg{line-height:22px}
.seg.bad{background-image:repeating-linear-gradient(135deg,transparent 0 5px,rgba(0,0,0,.22) 5px 7px)}
.gap{position:relative;height:30px}
.tl{position:relative;cursor:pointer}.ph{position:absolute;top:0;bottom:0;width:2px;background:var(--ink,#fff);opacity:.85;pointer-events:none;display:none;z-index:3}
.pl{display:flex;flex-wrap:wrap;align-items:center;gap:6px 10px;margin:0 0 6px}.pl audio{height:32px;width:min(100%,360px)}.pl small{opacity:.7}
.sk{display:flex;align-items:center;gap:8px;width:100%}.sk input[type=range]{flex:1;min-width:0;accent-color:var(--acc)}.sk b{font:600 14px ui-monospace,monospace;min-width:64px;text-align:right}
.sk button{font:12px ui-monospace,monospace;padding:2px 7px}td.nt input{width:100%;min-width:140px;font:13px Inter,sans-serif;padding:3px 6px;border:1px solid var(--line);border-radius:4px;background:var(--bg);color:var(--ink)}td.nt small,.fn small{display:block;color:var(--dim);font-size:11px}.rep{color:var(--acc);font-size:12px;margin-top:2px}.nbar{display:flex;gap:10px;align-items:center;margin:10px 0}.nbar span{color:var(--dim);font-size:13px}.fn .fr{display:flex;gap:8px;align-items:flex-start;margin:4px 0}.fn .fr b{font:600 13px ui-monospace,monospace;min-width:52px;cursor:pointer;color:var(--acc)}.fn .fr div{flex:1}.fn input{width:100%;font:13px Inter,sans-serif;padding:3px 6px;border:1px solid var(--line);border-radius:4px;background:var(--bg);color:var(--ink)}td.jt{cursor:pointer;color:var(--acc);text-decoration:underline dotted}
.tk{position:absolute;top:0;width:2px;height:18px;margin-left:-1px;background:var(--miss)}.tk.hit{background:var(--acc)}
.ly{position:absolute;top:2px;margin-left:-8px;width:16px;height:16px;border-radius:3px;background:#2a9d8f;color:#fff;font-size:9px;line-height:16px;text-align:center;pointer-events:auto;z-index:2}
.bm{position:absolute;top:2px;margin-left:-7px;width:14px;height:14px;color:#ff6a3d;font-size:13px;line-height:14px;text-align:center;font-weight:700;pointer-events:auto;z-index:2}.fl{position:absolute;bottom:2px;margin-left:-8px;width:16px;height:16px;border-radius:50%;background:#b46ae8;color:#fff;font-size:11px;line-height:16px;text-align:center;font-weight:700;pointer-events:auto;z-index:2}
.rk{position:absolute;bottom:-4px;width:0;height:0;margin-left:-5px;border:5px solid transparent;border-top-color:var(--ink)}.rk.minor{border-top-color:var(--miss)}.rk.pl{border-top-color:#e9a23b}.rk.hit{border-top-color:var(--acc)}
.axis{position:relative;height:14px;font-size:11px;color:var(--dim);margin-top:2px}.axis span{position:absolute;transform:translateX(-50%)}
.det{font-size:13px;margin-top:8px}.det summary{color:var(--dim)}
.scroll{overflow-x:auto}table{border-collapse:collapse;font-size:13px;font-variant-numeric:tabular-nums}th,td{padding:4px 8px;border-bottom:1px solid var(--line);text-align:left;white-space:nowrap}
.ok{color:var(--acc);font-weight:600}
.note{font-size:13px;color:var(--dim);max-width:62em}
#tip{position:fixed;pointer-events:none;background:var(--ink);color:var(--bg);font-size:12px;padding:5px 8px;border-radius:4px;max-width:300px;z-index:50;display:none}
/*HOVER*/
</style>
<!--REFRESH-->
<div class="band">
  <h1 id="title"></h1>
  <div class="nbar"><button id="nsend">📨 send notes to Claude</button><span id="nst">notes save as you type</span></div>
  <p class="lede" id="lede"></p>
  <div class="figs" id="figs"></div>
  <section data-fold="how"><div class="fold-h" role="button">How it is measured</div><div class="fold-b note" id="how"></div></section>
  <section data-fold="types"><div class="fold-h" role="button">Does the real level do what our section type says?</div><div class="fold-b"><div class="scroll"><table id="types"></table></div><p class="note" id="typenote"></p></div></section>
  <section data-fold="levels"><div class="fold-h" role="button">Level by level</div><div class="fold-b"><div class="key" id="key"></div><div id="levels"></div></div></section>
</div>
<div id="tip"></div>
<script>
{
const D=/*DATA*/;
const TYPE={bridge:"#9b6bd6",drop:"#d8452b",build:"#e0941c",entry:"#1d9a5b",groove:"#7d8592",break:"#3b73c8"};
const MODE={cube:"#4a5260",ship:"#c2417f",ball:"#c0392b",ufo:"#d48a12",wave:"#2b8fc4",robot:"#8b7fd1",spider:"#7a45b8",swing:"#b9a21a"};
const mc=m=>MODE[m.replace("-ud","")]||"#666";
const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);
const S=D.sum,f=x=>(+x).toFixed(2);
document.getElementById("title").textContent="How the song should split, against RobTop's levels: cut on the song's 4-bar phrases, our sections line up with RobTop's: F1 "+f(S.beforeF1)+" → "+f(S.f1);
document.getElementById("lede").textContent="The orchestrator's split step (songplan: sections.js cuts + character) run on "+S.levels+" main levels' songs, against where each real level changes (mode, speed, gravity, size, dual portals the route takes, and background colour changes). Free cuts read from the music scored no better than evenly spaced cuts; RobTop changes on 4-bar phrase starts, so cuts now snap there.";
const figs=[["F1 now",S.f1,"cuts within "+D.tol+" s of a real change",1],["F1 before",S.beforeF1,"free cuts (old songplan)"],["every 4 bars",S.grid16F1,"a dumb grid, for scale"],["evenly spaced",S.evenF1,"same count, no music"],["vibe agrees",S.vibe,"real level does what our type says"]];
document.getElementById("figs").innerHTML=figs.map(x=>'<div class="fg'+(x[3]?" k":"")+'"><b>'+f(x[1])+'</b><span>'+esc(x[0])+' · '+esc(x[2])+'</span></div>').join("");
document.getElementById("how").innerHTML="<p>Real changes come from replaying each main's saved human route (knowledge/mains/routes.json) in the sim: a change in game mode, speed, size, dual, or gravity <i>through a gravity portal</i> (orb flips are gameplay), and a background colour change that holds 2 s+. Changes within 0.6 s merge. Recall = real changes we cut within "+D.tol+" s; precision = our cuts that land on one. A real change comes every "+f(S.realGap)+" s on average, ours every "+f(S.ourGap)+" s, so chance alone lands about a third of cuts.</p><p>Vibe: drop = the real section is denser or faster than the level's own; break = not denser, not faster; build = busier second half or dense; entry = a real change at its start (±1.5 s); bridge = a real change at the build-up's start or end; groove = 0.8-1.25x the level's density.</p><p>Skipped (no clean saved route): "+esc(D.skipped.join("; ")||"none")+". Made "+esc(D.made)+" UTC.</p>";
const bt=S.byType;document.getElementById("types").innerHTML="<tr><th>our type</th><th>sections</th><th>real agrees</th><th>real clicks vs level</th></tr>"+Object.keys(bt).map(k=>"<tr><td><i style='display:inline-block;width:10px;height:10px;background:"+TYPE[k]+";margin-right:6px'></i>"+k+"</td><td>"+bt[k].n+"</td><td>"+f(bt[k].okShare)+"</td><td>"+f(bt[k].cpsMedian)+"x</td></tr>").join("");
document.getElementById("typenote").textContent="RobTop's density hardly follows the song: his breaks and drops both sit near 1.0x the level's clicks a second. Entries are the best read (a real change at the start two times in three).";
document.getElementById("key").innerHTML=Object.entries(TYPE).map(([k,c])=>"<span><i style='background:"+c+"'></i>"+k+(k==="bridge"?" (build-up between sections)":"")+"</span>").join("")+"<span>top lane: our sections (hatched = his level does something else there)</span><span>thin lines: our cuts · <b style='color:var(--acc)'>green</b> = one of his changes within "+D.tol+" s · grey = none</span><span>▼ his changes · <b style='color:var(--acc)'>green</b> = we cut there too · white = a mode / background change we missed · grey = a small one we missed (gravity, speed, size) · <b style='color:#e9a23b'>orange</b> = a gameplay change in the same mode we missed (more intense / calmer, or something new shows up: an orb, pad, saw kind)</span><span><b style='color:#2a9d8f'>▲▼</b> an instrument comes in / drops out (Demucs layers): an in-game event, not a cut</span><span><b style='color:#ff6a3d'>✸</b> big hit: a deco moment on the hit, with the gameplay already going</span><span><b style='color:#c98bf0'>♪</b> drum fill: we give it a small in-game event, not a cut</span><span>bottom lane: the mode he plays</span>";
const pct=(t,T)=>(100*t/T).toFixed(3)+"%";
const nk=(n,t)=>n+"_"+Math.round(t*10);
const ntd=(r,t,kind)=>'<td class="nt"><input data-k="'+nk(r.n,t)+'" data-n="'+r.n+'" data-t="'+t+'" data-kind="'+kind+'" placeholder="note on '+t.toFixed(1)+' s"><small></small></td>';
const L=document.getElementById("levels");
L.innerHTML=D.data.map((r,i)=>{const T=r.T,s=r.score;
 const top=r.secs.map(x=>'<div class="seg'+(x[5]?"":" bad")+'" data-tip="'+esc(x[0]+"-"+x[1]+" s · we read: "+x[2]+(x[3]?" ("+x[3]+" drop)":"")+" · his level: "+x[4]+", "+x[7]+"x clicks · "+(x[5]?"agrees":"disagrees")+" ("+x[6]+")")+'" style="left:'+pct(x[0],T)+';width:'+pct(Math.min(x[1],T)-x[0],T)+';background:'+TYPE[x[2]]+'">'+esc(x[2]+(x[3]?" · "+x[3]:""))+'</div>').join("");
 const ticks=r.cuts.map(c=>'<div class="tk'+(c[1]?" hit":"")+'" data-tip="our cut '+c[0].toFixed(1)+' s'+(c[1]?" · on a real change":" · no real change near")+'" style="left:'+pct(c[0],T)+'"></div>').join("");
 const sp=r.spans.map((x,k)=>{const e=k+1<r.spans.length?r.spans[k+1][0]:T;return '<div class="seg" data-tip="'+esc(x[0]+"-"+e.toFixed(1)+" s · "+x[1]+" "+x[2])+'" style="left:'+pct(x[0],T)+';width:'+pct(e-x[0],T)+';background:'+mc(x[1])+'">'+(e-x[0]>T*0.05?esc(x[1]):"")+'</div>';}).join("");
 const rk=r.real.map(c=>'<div class="rk'+(c[2]?" hit":c[4]?" pl":c[3]?"":" minor")+'" data-tip="'+esc(c[0].toFixed(1)+" s · "+c[1]+(c[2]?" · we cut here":""))+'" style="left:'+pct(c[0],T)+'"></div>').join("");
 const fls=(r.fills||[]).map(t=>'<div class="fl" data-tip="drum fill '+t.toFixed(1)+' s · a small in-game event, not a cut (his levels do not change on fills)" style="left:'+pct(t,T)+'">♪</div>').join("");
 const bms=(r.booms||[]).map(b=>'<div class="bm" data-tip="big hit '+b[0].toFixed(1)+' s (strength '+b[1]+') · a deco moment on the hit, the gameplay already going (the portal a little before it)" style="left:'+pct(b[0],T)+'">✸</div>').join("");
 const lys=(r.layers||[]).map(l=>'<div class="ly" data-tip="'+esc(l[1]+(l[2]>0?" comes in":" drops out")+" at "+l[0].toFixed(1)+" s ("+l[2]+" dB) · an in-game event inside the section")+'" style="left:'+pct(l[0],T)+'">'+(l[2]>0?"▲":"▼")+'</div>').join("");
 let ax="";for(let t=0;t<T;t+=T>120?30:15)ax+='<span style="left:'+pct(t,T)+'">'+t+'s</span>';
 const rows=r.secs.map(x=>"<tr><td>"+x[0]+"-"+x[1]+"</td><td>"+x[2]+(x[3]?" ("+x[3]+" drop)":"")+"</td><td>"+esc(x[4])+", "+x[7]+"x clicks</td><td>"+(x[5]?"✓":"✗")+" "+esc(x[6])+"</td></tr>").join("");
 return '<div class="lv" data-sf="'+r.n+'"><div class="lh"><strong>'+(r.marks?"":r.n+". ")+esc(r.name)+'</strong><span class="sc">F1 <em>'+f(s.f1)+'</em> (was '+f(r.before.f1)+', 4-bar grid '+f(r.base.grid16)+') · recall '+f(s.recall)+' of '+s.nReal+(r.marks?' of your marks':'')+' · precision '+f(s.precision)+' of '+s.nOurs+(r.marks?' · ▼ = your marks (no level yet: no mode lane, no vibe)':' · vibe '+f(s.vibe))+'</span></div><div class="lb">'+
  (D.songs[r.n]?'<div class="pl"><audio controls preload="metadata" data-i="'+i+'" src="'+esc(D.songs[r.n])+'"></audio><small>whole song · click the lanes or a time in the table to jump there</small><div class="sk"><button data-d="-0.1">-0.1</button><input type="range" min="0" max="'+T+'" step="0.1" value="0" data-i="'+i+'"><button data-d="0.1">+0.1</button><b>0.0 s</b><button class="nat" data-i="'+i+'">📍 note here</button></div></div>':'')+
  '<div class="tl" data-i="'+i+'"><div class="ph"></div><div class="lane">'+top+'</div><div class="gap">'+ticks+rk+fls+bms+lys+'</div><div class="lane r">'+sp+'</div></div><div class="axis">'+ax+'</div>'+
  '<details class="det" open><summary>our times vs his times</summary><div class="scroll"><table><tr><th>ours</th><th>his</th><th>his change is</th><th>what he changes</th><th>your note</th></tr>'+r.times.map(x=>{const ok=x[2]!=null&&Math.abs(x[2])<=D.tol;const jt=v=>v!=null?'<td class="jt" data-i="'+i+'" data-t="'+v+'">'+v.toFixed(1)+" s</td>":"<td>·</td>";return "<tr>"+jt(x[0])+jt(x[1])+"<td"+(ok?" class=ok":"")+">"+(x[2]!=null?(Math.abs(x[2])<0.05?"on ours":Math.abs(x[2]).toFixed(1)+" s "+(x[2]>0?"earlier":"later")):"")+"</td><td>"+esc(x[3])+"</td>"+ntd(r,x[0]!=null?x[0]:x[1],x[0]!=null?"ours":"his")+"</tr>";}).join("")+'</table></div><div class="fn" data-i="'+i+'"></div></details>'+
  '<details class="det"><summary>sections</summary><div class="scroll"><table><tr><th>s</th><th>we read</th><th>his level there</th><th>vibe agrees?</th></tr>'+rows+'</table></div></details></div></div>';}).join("");
// songs: one plays at a time, a playhead runs over the lanes, a click on the lanes jumps the song there
const AU=[...document.querySelectorAll(".pl audio")];
AU.forEach(a=>{const i=+a.dataset.i,T=D.data[i].T,ph=document.querySelector('.tl[data-i="'+i+'"] .ph'),pl=a.parentNode,rg=pl.querySelector("input"),rd=pl.querySelector(".sk b");
 a.addEventListener("loadedmetadata",()=>{if(isFinite(a.duration))rg.max=a.duration.toFixed(1);});
 a.addEventListener("play",()=>AU.forEach(b=>{if(b!==a)b.pause();}));
 const show=()=>{const t=a.currentTime;ph.style.display=t>0&&t<=T?"block":"none";ph.style.left=pct(Math.min(t,T),T);rd.textContent=t.toFixed(1)+" s";};
 let drag=false;a.addEventListener("timeupdate",()=>{show();if(!drag)rg.value=a.currentTime.toFixed(1);});
 rg.addEventListener("input",()=>{drag=true;a.currentTime=+rg.value;show();});rg.addEventListener("change",()=>{drag=false;});
 pl.querySelectorAll(".sk button[data-d]").forEach(b=>b.onclick=()=>{a.currentTime=Math.max(0,a.currentTime+ +b.dataset.d);rg.value=a.currentTime.toFixed(1);show();});
 const tick=()=>{if(!a.paused){show();}requestAnimationFrame(tick);};requestAnimationFrame(tick);});
document.addEventListener("click",e=>{const c=e.target.closest&&e.target.closest("td.jt");if(!c)return;const a=AU.find(b=>+b.dataset.i===+c.dataset.i);if(!a)return;a.currentTime=Math.max(0,+c.dataset.t);a.play().catch(()=>{});});
document.querySelectorAll(".tl").forEach(tl=>tl.addEventListener("click",e=>{const i=+tl.dataset.i,a=AU.find(b=>+b.dataset.i===i);if(!a)return;
 const R=tl.getBoundingClientRect();a.currentTime=Math.max(0,(e.clientX-R.left)/R.width*D.data[i].T);a.play().catch(()=>{});}));
const tip=document.getElementById("tip");
document.addEventListener("mousemove",e=>{const t=e.target.closest&&e.target.closest("[data-tip]");if(!t){tip.style.display="none";return;}tip.textContent=t.dataset.tip;tip.style.display="block";tip.style.left=Math.min(e.clientX+12,innerWidth-310)+"px";tip.style.top=(e.clientY+14)+"px";});
// NOTES on the times (Evgeni 2026-11-29: "give me controls on the times, i want to add comments"): one note per time row,
// plus 📍 a note at the song's current time; saved as typed (db cutnotes, doc = <level>_<tenths>), one 📨 sends what is new
// since the last send (db cutsend/last); Claude answers with reply + state seen (WORKBOOKS.md rows 9-12)
const N={},NS={};let DB=null,CM=null,LAST="";const nst=document.getElementById("nst");
const say=t=>{nst.textContent=t;};
const lvOf=n=>D.data.find(r=>r.n===+n);
const isNew=x=>x&&x.note&&x.by!=="claude"&&String(x.at)>String(LAST);
const status=()=>{const k=Object.values(N).filter(isNew).length;document.getElementById("nsend").textContent="📨 send "+(k?k+" new ":"")+"notes to Claude";};
const paint=k=>{const x=N[k];document.querySelectorAll('input[data-k="'+k+'"]').forEach(inp=>{if(document.activeElement!==inp)inp.value=(x&&x.note)||"";const sm=inp.parentNode.querySelector("small");if(sm)sm.innerHTML=(NS[k]?esc(NS[k]):x&&x.note?(isNew(x)?"saved · not sent yet":"sent"):"")+(x&&x.reply?'<div class="rep">Claude'+(x.state?" ("+esc(x.state)+")":"")+": "+esc(x.reply)+"</div>":"");});};
const free=()=>{document.querySelectorAll(".fn").forEach(el=>{const r=D.data[+el.dataset.i],rows=new Set(r.times.map(x=>nk(r.n,x[0]!=null?x[0]:x[1])));
 const fs=Object.values(N).filter(x=>x.n===r.n&&!rows.has(x.k)).sort((a,b)=>a.t-b.t);
 const have=new Set([...el.querySelectorAll("input")].map(q=>q.dataset.k));if(fs.length===have.size&&fs.every(x=>have.has(x.k)))return;
 el.innerHTML=fs.length?"<small>your notes at other times</small>"+fs.map(x=>'<div class="fr"><b class="jt2" data-i="'+el.dataset.i+'" data-t="'+x.t+'">'+x.t.toFixed(1)+' s</b><div><input data-k="'+x.k+'" data-n="'+x.n+'" data-t="'+x.t+'" data-kind="at" placeholder="note on '+x.t.toFixed(1)+' s"><small></small></div></div>').join(""):"";});
 Object.keys(N).forEach(paint);};
const T0={};
const put=async(k,inp)=>{const x={k,n:+inp.dataset.n,name:(lvOf(inp.dataset.n)||{}).name||"",t:+inp.dataset.t,kind:inp.dataset.kind,note:inp.value.trim(),at:new Date().toISOString()};
 const old=N[k];if(old&&old.reply){x.reply=old.reply;x.state=old.state||"";}N[k]=x;
 try{if(!DB)throw new Error("saves on the claude.ai page");await DB.collection("cutnotes").doc(k).set(x);NS[k]="";}catch(e){NS[k]="not saved: "+(e.message||e);}paint(k);status();};
document.addEventListener("input",e=>{const inp=e.target.closest&&e.target.closest("input[data-k]");if(!inp)return;const k=inp.dataset.k;NS[k]="saving…";paint(k);clearTimeout(T0[k]);T0[k]=setTimeout(()=>put(k,inp),700);});
document.addEventListener("keydown",e=>{const inp=e.target.closest&&e.target.closest("input[data-k]");if(!inp||e.key!=="Enter")return;clearTimeout(T0[inp.dataset.k]);put(inp.dataset.k,inp);inp.blur();});
document.addEventListener("click",e=>{const b=e.target.closest&&e.target.closest(".nat");if(b){const i=+b.dataset.i,r=D.data[i],a=AU.find(q=>+q.dataset.i===i),t=Math.round((a?a.currentTime:0)*10)/10,k=nk(r.n,t);
  if(!N[k])N[k]={k,n:r.n,name:r.name,t,kind:"at",note:"",at:""};free();const inp=document.querySelector('input[data-k="'+k+'"]');if(inp){inp.focus();inp.scrollIntoView({block:"center"});}return;}
 const j=e.target.closest&&e.target.closest(".jt2");if(j){const a=AU.find(q=>+q.dataset.i===+j.dataset.i);if(a){a.currentTime=+j.dataset.t;a.play().catch(()=>{});}}});
const send=async()=>{const nw=Object.values(N).filter(isNew).sort((a,b)=>a.n-b.n||a.t-b.t);if(!nw.length){say("nothing new to send");return true;}
 if(!CM||!CM.sendToClaude){say("not sent: only on the claude.ai page");return false;}
 const text="Cut compare notes (db cutnotes):\\n"+nw.map(x=>x.name+" "+x.t.toFixed(1)+" s ("+x.kind+"): "+x.note).join("\\n");
 try{const el=document.querySelector('input[data-k="'+nw[0].k+'"]')||document.body;await CM.sendToClaude({anchor:await CM.anchorFor(el),text:text.slice(0,4000)});}
 catch(e){say("not sent ("+((e&&e.code)||e.message||e)+"): press 📨 again in a few seconds");return false;}
 LAST=new Date().toISOString();try{if(DB)await DB.collection("cutsend").doc("last").set({at:LAST});}catch(e){}
 say("sent "+nw.length+" note"+(nw.length>1?"s":"")+" to Claude "+LAST.slice(11,16)+" UTC");Object.keys(N).forEach(paint);status();return true;};
document.getElementById("nsend").onclick=send;window.rfBeforeReload=async()=>Object.values(N).some(isNew)?send():true;
addEventListener("error",e=>say("page error: "+(e.message||e)));
(async()=>{try{if(window.claude&&window.claude.use){DB=await window.claude.use("db");try{CM=await window.claude.use("comments");}catch(e){}}}catch(e){}
 if(!DB){say("notes save on the claude.ai page only");return;}
 const tm=setTimeout(()=>say("notes can't be reached yet"),10000);
 DB.collection("cutsend").doc("last").onSnapshot(sn=>{const d=sn.exists?JSON.parse(JSON.stringify(sn.data())):null;LAST=(d&&d.at)||"";Object.keys(N).forEach(paint);status();},()=>{});
 DB.collection("cutnotes").onSnapshot(sn=>{if(!sn.metadata||!sn.metadata.fromCache){clearTimeout(tm);say("notes save as you type");}
  for(const d of sn.docs){const x=JSON.parse(JSON.stringify(d.data()));if(!x||!x.k)continue;if(NS[x.k]==="saving…")continue;if(!N[x.k]||String(x.at)>=String(N[x.k].at)||x.replyAt)N[x.k]=x;}
  free();status();},e=>say("notes not loaded: "+((e&&e.code)||e)));})();
// folds + keep the view
const K="cutcmp:view";let V={};try{V=JSON.parse(localStorage.getItem(K)||"{}");}catch(e){}
const save=()=>{try{localStorage.setItem(K,JSON.stringify(V));}catch(e){}};
V.f=V.f||{how:1};
document.querySelectorAll("[data-fold]").forEach(s=>{const k=s.dataset.fold;if(V.f[k])s.classList.add("folded");s.querySelector(".fold-h").onclick=()=>{s.classList.toggle("folded");V.f[k]=s.classList.contains("folded")?1:0;save();};});
V.s=V.s||{};
document.querySelectorAll(".lv[data-sf]").forEach(s=>{const k=s.dataset.sf;if(k==="0"?V.s[k]===1:V.s[k]!==0)s.classList.add("sfold");s.querySelector(".lh").onclick=e=>{if(e.target.closest("a,button,input"))return;s.classList.toggle("sfold");V.s[k]=s.classList.contains("sfold")?1:0;save();};});
addEventListener("scroll",()=>{V.y=scrollY;save();},{passive:true});
if(V.y)requestAnimationFrame(()=>scrollTo(0,V.y));
}
</script>`;
