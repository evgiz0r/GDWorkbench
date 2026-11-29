# Usage: python3 tools/songsteps.py
# Songs that build in 5 steps (a tower's five floors): for every song with Demucs stems in knowledge/song_notes,
# the 24-60 s stretch whose instrument layers rise in 5 segments (DP fit), printed per song as it finishes, then
# the top 12. Each line: score (smallest rise between floors), window start/end s, layer level per floor, floor cuts.
# Used 2026-11-29 for the tower of faces (GDLM 89) song picks: knowledge/section_types.md "Tower climb".
import json,os,sys
import numpy as np
import pathlib
D=str(pathlib.Path(__file__).resolve().parent.parent/'knowledge/song_notes')+'/'
res=[]
for f in sorted(os.listdir(D)):
  if not f.endswith('.json') or f.startswith('official'):continue
  d=json.load(open(D+f))
  if 'stems' not in d: continue
  st=d['stems'];db=np.array(st['db'],float);step=st['step']
  lay=np.clip((db+45)/25,0,1)            # per stem 0..1
  L=lay.sum(1)                           # layers 0..4
  k=int(1/step); L=np.convolve(L,np.ones(k)/k,'same')
  n=len(L); best=None
  # 2-second blocks
  B=int(2/step); m=n//B; Lb=L[:m*B].reshape(m,B).mean(1)
  for w in range(12,31):   # 24..60 s windows
    for s in range(0,m-w):
      seg=Lb[s:s+w]
      # DP: 5 rising segments, each >=2 blocks, minimise SSE
      INF=1e9; cs=np.concatenate([[0],np.cumsum(seg)]); cs2=np.concatenate([[0],np.cumsum(seg**2)])
      def sse(a,b): t=cs[b]-cs[a]; return cs2[b]-cs2[a]-t*t/(b-a)
      # brute small: dp[j][i]
      dp=[[INF]*(w+1) for _ in range(6)];bk=[[0]*(w+1) for _ in range(6)];dp[0][0]=0
      for j in range(1,6):
        for i in range(2*j,w+1):
          for a in range(2*(j-1),i-1):
            if dp[j-1][a]<INF:
              v=dp[j-1][a]+sse(a,i)
              if v<dp[j][i]: dp[j][i]=v;bk[j][i]=a
      cuts=[w];i=w
      for j in range(5,0,-1): i=bk[j][i];cuts.append(i)
      cuts=cuts[::-1];means=[(cs[cuts[j+1]]-cs[cuts[j]])/(cuts[j+1]-cuts[j]) for j in range(5)]
      steps=np.diff(means)
      score=steps.min()*1.0 - dp[5][w]/w*0.5
      if best is None or score>best[0]: best=(score,s*2,(s+w)*2,[round(x,2) for x in means],[ (s+c)*2 for c in cuts])
  res.append((best[0],f,best[1:]))
  print(f,round(best[0],2),best[1:],flush=True)
res.sort(reverse=True)
print('TOP')
for r in res[:12]: print(r)
