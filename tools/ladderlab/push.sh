# sh push.sh "<message>" "<line for run17.md>" : DIFFICULTY's tally from laddertally, the line, commit, push to the branch
python - "$2" <<'P'
import re,subprocess,sys
o=subprocess.run("node tools/laddertally.js",shell=True,capture_output=True,text=True).stdout
g=re.search(r"gauntlets: (\d+)",o)[1];r=re.search(r"rated: (\d+)",o)[1];d=re.search(r"demon ladder: (\d+)",o)[1];T=re.search(r"Top 1s: (\d+)",o)[1];l,a=re.search(r"on the lists: (\d+); cleared in all: (\d+)",o).groups()
p='DIFFICULTY.md';t=open(p,encoding='utf-8',newline='').read()
t,n=re.subn(r"\d+ different levels on the lists \(gauntlets \d+ of 225, Top 1s \d+ of 47, rated \d+ of 57, demon ladder \d+ of 16; \d+ in all; [\d-]+",f"{l} different levels on the lists (gauntlets {g} of 225, Top 1s {T} of 47, rated {r} of 57, demon ladder {d} of 16; {a} in all; "+__import__("datetime").date.today().isoformat(),t);assert n==1
open(p,'w',encoding='utf-8',newline='').write(t);print(l,g,T,r,d,a)
if len(sys.argv)>1 and sys.argv[1]:
  p='knowledge/ladder/run17.md';t=open(p,encoding='utf-8',newline='').read();nl='\r\n' if '\r\n' in t else '\n'
  open(p,'w',encoding='utf-8',newline='').write(t.rstrip('\r\n')+nl+sys.argv[1]+nl)
P
git add -u; git add -A knowledge/ladder lib tests tools 2>/dev/null; git commit -qm "$1

Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>"; git push origin "HEAD:$(git rev-parse --abbrev-ref HEAD)" 2>&1 | tail -1
git status --short | sed "s/^/NOT IN THE PUSH: /"
