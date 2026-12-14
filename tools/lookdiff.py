# python3 tools/lookdiff.py <dir>  -- the pixel half of tools/lookdiff.js: <dir>/a/tNNN.png vs <dir>/b/tNNN.png, the share of
# pixels that differ (any channel by more than 24), a side-by-side diff_*.png for frames over 0.5%, a summary line.
import sys, os
import numpy as np
from PIL import Image
d = sys.argv[1]
names = sorted(f for f in os.listdir(os.path.join(d, "a")) if f.endswith(".png"))
worst, tot, bad = 0.0, 0.0, 0
for n in names:
    pb = os.path.join(d, "b", n)
    if not os.path.exists(pb):
        print("BAD", n, "missing in after"); bad += 1; continue
    A = np.asarray(Image.open(os.path.join(d, "a", n)).convert("RGB")).astype(int)
    B = np.asarray(Image.open(pb).convert("RGB")).astype(int)
    if A.shape != B.shape:
        print("BAD", n, "sizes differ"); bad += 1; continue
    m = (np.abs(A - B).max(axis=2) > 24)
    share = 100.0 * m.mean(); tot += share; worst = max(worst, share)
    flag = share > 0.5
    print(("BAD " if flag else "ok  ") + f"{n}  {share:.3f}% of pixels differ")
    if flag:
        bad += 1
        D = np.zeros_like(A); D[m] = [255, 40, 40]
        Image.fromarray(np.concatenate([A, B, D], axis=1).astype("uint8")).save(os.path.join(d, "diff_" + n))
print(f"summary: {len(names)} frames, mean {tot / max(1, len(names)):.3f}%, worst {worst:.3f}%, {bad} over 0.5%")
