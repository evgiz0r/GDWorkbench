#!/usr/bin/env python3
# python tools/endbright.py <level.gdlvl> [--every 4] [--tail 0.15]
#   Is the END of a level as lively as the rest? (Evgeni 2026-11-30 on GDLM 93 v3 in GD: "its still a bit dim in the end i
#   wonder what could do to lively it up".) Renders a frame every `every` seconds with tools/shoot.js (the game look) and
#   measures each one: mean light (Rec.709 luma, 0..255), the share of bright pixels (luma > 140) and colourfulness (mean
#   saturation of the lit pixels). DIM END when the last `tail` of the level has a mean light under 85% of the level's
#   median or a bright share under 70% of it. One line per frame, then the verdict. Frames stay in local/shots/<level>/.
import sys, os, re, subprocess, statistics
from PIL import Image
args = sys.argv[1:]
if not args: print(open(__file__).read().split("\n\n")[0]); sys.exit(0)
lvl = args[0]
opt = lambda k, d: float(args[args.index(k) + 1]) if k in args else d
every, tail = opt("--every", 4), opt("--tail", 0.15)
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
env = dict(os.environ, GDLM_HEAVY=os.environ.get("GDLM_HEAVY", "off"))
# the level's length from its run
L = float(subprocess.run(["node", "-e", f"const {{GD,readGdlvl}}=require('./tools/io.js');const l=readGdlvl({lvl!r}).level;console.log(GD.run(GD.makeWorld(l.objects,l.header),[]).path.length/240)"],
  cwd=ROOT, capture_output=True, text=True, env=env).stdout.strip())
ts = [round(t, 2) for t in [every / 2 + i * every for i in range(int(L / every))] if t < L - 0.3]
out = subprocess.run(["node", "tools/shoot.js", lvl, "--at", ",".join(map(str, ts))], cwd=ROOT, capture_output=True, text=True, env=env).stdout
files = [l.strip() for l in out.splitlines() if l.strip().endswith(".png")]
def measure(f):
  im = Image.open(os.path.join(ROOT, f)).convert("RGB"); im.thumbnail((320, 180)); px = list(im.getdata())
  lum = [0.2126 * r + 0.7152 * g + 0.0722 * b for r, g, b in px]
  lit = [(r, g, b) for (r, g, b), l in zip(px, lum) if l > 40]
  sat = statistics.mean([(max(p) - min(p)) / max(1, max(p)) for p in lit]) if lit else 0
  return statistics.mean(lum), sum(1 for l in lum if l > 140) / len(lum), sat
rows = []
for f in files:
  m = re.search(r"t(\d+\.\d+)\.png", f); t = float(m.group(1)) if m else 0
  light, bright, sat = measure(f); rows.append((t, light, bright, sat))
  print(f"{t:7.2f} s  light {light:5.1f}  bright {100*bright:5.1f}%  colour {sat:.2f}")
body = [r for r in rows if r[0] < L * (1 - tail)]; end = [r for r in rows if r[0] >= L * (1 - tail)]
if not body or not end: print("too short"); sys.exit(0)
mL, mB = statistics.median(r[1] for r in body), statistics.median(r[2] for r in body)
eL, eB = statistics.mean(r[1] for r in end), statistics.mean(r[2] for r in end)
dim = eL < 0.85 * mL or eB < 0.7 * mB
print(f"level median light {mL:.1f}, bright {100*mB:.1f}% | end (last {int(tail*100)}%) light {eL:.1f}, bright {100*eB:.1f}% -> " + ("!! DIM END" if dim else "ok"))
sys.exit(1 if dim else 0)
