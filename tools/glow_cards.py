#!/usr/bin/env python3
# python tools/glow_cards.py <shots dir> <out dir> [--full] <name> [<name> ...]   (--full: the whole frame: the backdrop lab)
#   -> one card per glow-lab station (tools/glowlab.js --shots, one frame per station, in order): the station cropped
#      from its frame, full size (zoomable in the catalogue) -> <out>/<name>.jpg. Called by `node tools/designs.js cards --glow`.
import sys, glob, os
from PIL import Image
shots, out, names = sys.argv[1], sys.argv[2], sys.argv[3:]
full = '--full' in names
names = [n for n in names if n != '--full']
fs = sorted(glob.glob(os.path.join(shots, "t*.png")))
os.makedirs(out, exist_ok=True)
for f, n in zip(fs, names):
    im = Image.open(f).convert("RGB")
    w, h = im.size  # 1920 x 1080: the station sits right of the centre, the hazards' saw near the top
    if full:
        im.save(os.path.join(out, n + '.jpg'), quality=88); print(os.path.join(out, n + '.jpg')); continue
    im.crop((int(w * 0.406), 0, int(w * 0.802), int(h * 0.74))).save(os.path.join(out, n + ".jpg"), quality=88)
    print(os.path.join(out, n + ".jpg"))
