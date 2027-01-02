#!/usr/bin/env node
// node tools/slop/measure.js  -> tools/slop/song.json (needs ffmpeg and local/songs/678497.mp3; the song itself never goes into git)
// numbers only: loudness per 1/8 beat of the whole level, 16 bands per half beat of the whole level
const fs=require("fs"),path=require("path"),b=require("child_process").execFileSync("ffmpeg",["-v","error","-i",path.join(__dirname,"../../local/songs/678497.mp3"),"-ac","1","-ar","22050","-f","s16le","-"],{windowsHide:true,maxBuffer:1e9}),x=new Int16Array(b.buffer,b.byteOffset,b.length>>1),sr=22050,P=.46875,t0=.05+32*P;
const rms=(a,c)=>{let e=0;a=Math.round(a*sr);c=Math.round(c*sr);for(let i=a;i<c;i++)e+=(x[i]||0)**2;return Math.sqrt(e/(c-a))/32768};
const amp=[];for(let i=0;i<385*8;i++)amp.push(rms(t0+i*P/8,t0+(i+1)*P/8));const mx=Math.max(...amp);
const N=4096,bands=[],ed=[];for(let i=0;i<=16;i++)ed.push(40*Math.pow(9000/40,i/16));
function spec(t){const re=new Float64Array(N),im=new Float64Array(N),s=Math.round(t*sr);for(let i=0;i<N;i++)re[i]=(x[s+i]||0)/32768*(.5-.5*Math.cos(2*Math.PI*i/N));
for(let i=1,j=0;i<N;i++){let k=N>>1;for(;j&k;k>>=1)j^=k;j^=k;if(i<j){[re[i],re[j]]=[re[j],re[i]]}}
for(let l=2;l<=N;l<<=1){const w=-2*Math.PI/l;for(let i=0;i<N;i+=l)for(let k=0;k<l/2;k++){const c=Math.cos(w*k),q=Math.sin(w*k),a=i+k,d=a+l/2,r=re[d]*c-im[d]*q,m=re[d]*q+im[d]*c;re[d]=re[a]-r;im[d]=im[a]-m;re[a]+=r;im[a]+=m}}
return ed.slice(0,16).map((f,i)=>{const a=Math.max(1,Math.floor(f*N/sr)),c=Math.max(a+1,Math.ceil(ed[i+1]*N/sr));let e=0;for(let k=a;k<c;k++)e+=re[k]**2+im[k]**2;return 10*Math.log10(e/(c-a)+1e-9)+ 3*i*16/16*.5})}
for(let i=0;i<385*2;i++)bands.push(spec(t0+i*P/2));
const M=[],L=[];for(let k=0;k<16;k++){const v=bands.map(q=>q[k]).sort((a,b)=>a-b);L[k]=v[Math.floor(v.length*.25)];M[k]=v[Math.floor(v.length*.98)]}
const B=bands.map(q=>q.map((v,k)=>+Math.max(0,Math.min(1,(v-L[k])/(M[k]-L[k]))).toFixed(2)));
fs.writeFileSync(path.join(__dirname,"song.json"),JSON.stringify({about:"Promises (NG 678497) measured: amp = loudness per 1/8 beat of the level, bands = 16 bands per half beat; numbers only",amp:amp.map(v=>+(v/mx).toFixed(2)),bands:B}));
console.log(B.slice(256,266).map(r=>r.map(v=>Math.round(v*9)).join("")).join("\n"),"\n",amp.slice(256,320).map(v=>Math.round(v/mx*9)).join(""))
