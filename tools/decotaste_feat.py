#!/usr/bin/env python3
# python3 tools/decotaste_feat.py <crop.png> [...]   |   --motion <clip dir>  (motion features of a looping clip, see motion())
#   -> one JSON line per picture: the deco taste judge's picture features
#                                               (tools/decotaste.js calls it; numpy + PIL only)
# Each feature is a thing Evgeni said about a look, measured on the pixels (knowledge/deco_taste/README.md):
#   crisp       share of the picture's edge strength carried by hard edges ("crisp structure", "doesnt look pixelated")
#   soft        share of the area lit by soft gradients (glow, fog, light)                 ("radiates", "glow too wide")
#   reach       share of lit soft pixels more than 4 units from any hard edge ("much smaller radiation size", "capped to the block")
#   squareglow  share of soft-gradient pixels whose gradient runs along x or y           ("too rectangular", "unnatural radiation")
#   banding     light that falls off in visible steps (rings, scallops)                  ("doesnt look pixelated")
#   edges       share of the area on hard edges (thin lines, busy patterns)              ("thin lines", "unclear everything")
#   flat        share of the area in calm flat colour (big clean shapes)                 ("few large flat shapes read as crisp")
#   oddangle    share of hard-edge pixels at random angles (not 0/45/90 degrees)         ("random lights, without a pattern")
#   hueclash    the two main saturated hues, weighted, when they are 35-120 degrees apart ("ugliest red on purple")
#   white       share of near-white pixels                                                 (white-hot, "the brightest thing")
#   spread      how unevenly the deco detail sits over the picture (coefficient of variation of edge density per cell)
#               ("half of the structure is empty ... distribute evenly or in some pattern")
# A map per feature (8 x 4 cells) goes in "where": the cell with the most of each bad feature, for reasons with a spot.
import sys, json
import numpy as np
from PIL import Image

def feats(path, unit_px=2.0):
    im = np.asarray(Image.open(path).convert("RGB")).astype(np.float32) / 255.0
    H, W, _ = im.shape
    L = 0.2126 * im[..., 0] + 0.7152 * im[..., 1] + 0.0722 * im[..., 2]
    gy, gx = np.gradient(L)
    mag = np.hypot(gx, gy)
    ang = np.degrees(np.arctan2(gy, gx)) % 90.0           # 0..90, axis = near 0 or 90
    axis = np.minimum(ang, 90 - ang) < 12
    diag = np.abs(ang - 45) < 8
    hard = mag > 0.12
    soft = (mag > 0.004) & (mag < 0.06)
    bg = np.percentile(L, 20)
    lit = L > bg + 0.06
    tot = mag[mag > 0.01].sum() + 1e-9
    f = {}
    f["crisp"] = float(mag[hard].sum() / tot)
    softlit = soft & lit
    f["soft"] = float(softlit.mean())
    # distance from hard edges by dilation (no scipy): pixels within r of a hard edge
    near = hard.copy(); r = int(round(4 * unit_px))
    for _ in range(r):
        n = near.copy(); n[1:, :] |= near[:-1, :]; n[:-1, :] |= near[1:, :]; n[:, 1:] |= near[:, :-1]; n[:, :-1] |= near[:, 1:]; near = n
    far = softlit & ~near
    f["reach"] = float(far.sum() / (softlit.sum() + 1e-9)) * min(1.0, softlit.mean() * 20)
    f["squareglow"] = float((softlit & axis).sum() / (softlit.sum() + 1e-9)) * min(1.0, softlit.mean() * 20)
    # banding: light in visible steps (rings, scallops, stair edges) instead of a smooth fall: medium-strength gradient
    # pixels round the lit soft area ("doesnt look pixelated")
    mid = (mag >= 0.025) & (mag <= 0.12) & lit
    f["banding"] = float(mid.sum() / (softlit.sum() + mid.sum() + 1e-9)) * min(1.0, (softlit.sum() + mid.sum()) / L.size * 20)
    f["edges"] = float(hard.mean())
    f["flat"] = float((mag < 0.004).mean())
    f["oddangle"] = float((hard & ~axis & ~diag).sum() / (hard.sum() + 1e-9))
    # hue clash: the sky's hue (saturated pixels far from any hard edge) against the structures' line hue (saturated pixels
    # on hard edges); a clash is two strong hues 35-120 degrees apart ("ugliest red on purple"). A small drawing inside a block
    # is not the sky, so it does not count.
    mx, mn = im.max(-1), im.min(-1); sat = (mx - mn) / (mx + 1e-6)
    def huehist(mask):
        if mask.sum() < 50: return None, 0.0
        r_, g_, b_ = im[..., 0][mask], im[..., 1][mask], im[..., 2][mask]; M = mx[mask]; c = M - mn[mask] + 1e-6
        h = np.where(M == r_, ((g_ - b_) / c) % 6, np.where(M == g_, (b_ - r_) / c + 2, (r_ - g_) / c + 4)) * 60
        hist, _ = np.histogram(h, bins=36, range=(0, 360)); hist = hist.astype(float)
        hist = (hist + np.roll(hist, 1) + np.roll(hist, -1)) / 3
        return int(hist.argmax()), float(mask.mean())
    colourful = (sat > 0.35) & (mx > 0.12)
    edge1 = hard.copy(); edge1[1:, :] |= hard[:-1, :]; edge1[:, 1:] |= hard[:, :-1]
    hb, wb = huehist(colourful & ~near)
    hf, wf = huehist(colourful & edge1)
    clash = 0.0
    if hb is not None and hf is not None:
        d = min(abs(hb - hf), 36 - abs(hb - hf)) * 10
        if 35 <= d <= 120: clash = float(min(1.0, wb * 4) * min(1.0, wf * 40))
    f["hueclash"] = clash
    f["white"] = float(((im.min(-1) > 0.9)).mean())
    # evenness of detail over 8 x 4 cells (only cells that hold structure count)
    cy, cx = 4, 8; dens = []
    for i in range(cy):
        for j in range(cx):
            cell = hard[i * H // cy:(i + 1) * H // cy, j * W // cx:(j + 1) * W // cx]
            dens.append(cell.mean())
    dens = np.array(dens); act = dens[dens > 0.002]
    f["spread"] = float(act.std() / (act.mean() + 1e-9)) if len(act) > 2 else 0.0
    # where each bad feature is strongest (cell centre, as a share of the width / height)
    where = {}
    for k, mask in (("reach", far), ("squareglow", softlit & axis), ("edges", hard), ("soft", softlit)):
        best, at = -1, None
        for i in range(cy):
            for j in range(cx):
                v = mask[i * H // cy:(i + 1) * H // cy, j * W // cx:(j + 1) * W // cx].mean()
                if v > best: best, at = v, [round((j + 0.5) / cx, 3), round((i + 0.5) / cy, 3)]
        where[k] = at
    f["where"] = where
    return f

def motion(d):
    """a clip (a folder of NNN.png, one loop) -> how it moves; writes the mean frame beside it for the still judge.
    change  mean per-frame change of brightness, x100 (how much moves at once: "very soft (or less soft)")
    jerk    second difference over first: a smooth fade or glide is low, steps / flicker are high ("junky")
    moving  share of the picture whose brightness swings by > 0.04 over the loop (how much of the structure is animated)
    period  the strongest repeat in the loop's brightness, in frames (a pattern, not noise)"""
    import os
    fs_ = sorted(f for f in os.listdir(d) if f.endswith(".png") and f[:3].isdigit())
    V = np.stack([np.asarray(Image.open(os.path.join(d, f)).convert("RGB")).astype(np.float32) / 255.0 for f in fs_])
    L = 0.2126 * V[..., 0] + 0.7152 * V[..., 1] + 0.0722 * V[..., 2]
    # on 8 x 8 px cells (~4 units): a light gliding a few units a frame reads as a smooth change, not a jump
    n, H, W = L.shape; L = L[:, :H // 8 * 8, :W // 8 * 8].reshape(n, H // 8, 8, W // 8, 8).mean((2, 4))
    d1 = np.abs(np.diff(L, axis=0)); d2 = np.abs(np.diff(L, n=2, axis=0))
    act = d1.mean(0) > 0.002
    change = float(d1.mean() * 100)
    jerk = float(d2[:, act].mean() / (d1[:, act].mean() + 1e-6)) if act.any() else 0.0
    moving = float(((L.max(0) - L.min(0)) > 0.04).mean())
    sig = L[:, act].mean(1) if act.any() else L.mean((1, 2)); sig = sig - sig.mean()
    ac = [float((sig[:-k] * sig[k:]).mean()) if k < len(sig) else 0 for k in range(1, len(sig) // 2 + 1)]
    period = int(np.argmax(ac) + 1) if ac and max(ac) > 0 else 0
    # empty: share of the loop the moving light is (nearly) all out ("never fully empty again"); pop: share of the moving cells that
    # light up in one frame (things that "disappear and reappear")
    if act.any():
        e = (L[:, act] - L[:, act].min(0)).sum(1); empty = float((e < 0.2 * e.max()).mean())   # share of the loop it is (nearly) all out
        rng = L[:, act].max(0) - L[:, act].min(0); rise = np.diff(L[:, act], axis=0).max(0)
        big = rng > 0.04; pop = float((rise[big] / rng[big] > 0.5).mean()) if big.any() else 0.0
    else: empty, pop = 0.0, 0.0
    mean = os.path.join(d, "mean.png"); Image.fromarray((V.mean(0) * 255).clip(0, 255).astype(np.uint8)).save(mean)
    return {"frames": len(fs_), "change": round(change, 3), "jerk": round(jerk, 3), "moving": round(moving, 4), "period": period, "empty": round(empty, 3), "pop": round(pop, 3), "mean": mean}

if __name__ == "__main__":
    if sys.argv[1:2] == ["--motion"]:
        print(json.dumps(motion(sys.argv[2]))); sys.exit(0)
    for p in sys.argv[1:]:
        print(json.dumps({"file": p, **feats(p)}))
        sys.stdout.flush()
