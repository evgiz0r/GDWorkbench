#!/usr/bin/env python3
# python tools/framediff.py <visualmatch dir> [...] [--json out.json] [--sheet out.jpg]
#   How the viewer's / sim's frame differs from GD's own frame at the same tick, as numbers (VALIDATION.md "Look against GD").
#   Reads a tools/visualmatch.js output folder (report.json + game_<tick>.png from the probe mod + sim/t<sec>.png from
#   shoot.js) and, per pair:
#     camera  the view offset between the two, found by phase correlation of their edge maps (px at 1080p and in units,
#             3.375 px a unit): + dy = things appear LOWER in the sim frame (the sim's view sits HIGHER than GD's); + dx = to the right.
#     edges   edge density sim / game after the shift (how strongly outlines and block edges read; 1 = the same)
#     contrast luma spread sim / game; bright = share of near-white px sim / game (glow, white outlines)
#     colour  mean RGB distance of the two frames' average colours (0-441)
#     struct  correlation of the two edge maps after the shift (0-1: do the same shapes sit in the same places)
#   Flags: CAMERA (|dx| or |dy| > 6 units), EDGES / CONTRAST / BRIGHT (ratio outside 0.75-1.33), COLOUR (> 25), STRUCT (< 0.3).
#   The top 6% (GD's progress bar) and, in practice mode, GD's checkpoint buttons and the hitbox trail are in the game frame
#   only: they lower struct a little; the camera fit ignores the top band. Local only (RobTop's art in both frames): the
#   numbers may go in git (knowledge/framediff/), the pictures never.
#   Needs Python 3 + numpy + Pillow (tools/toolcheck.js).
import sys, os, json, glob
import numpy as np
from PIL import Image

W, H = 960, 540
PX_UNIT = 3.375 * W / 1920          # px per unit at this working size
TOP = int(H * 0.06)

def load(f):
    im = Image.open(f).convert("RGB").resize((W, H), Image.BILINEAR)
    return np.asarray(im).astype(np.float32)

def luma(a): return a[..., 0] * 0.299 + a[..., 1] * 0.587 + a[..., 2] * 0.114

def edges(l):
    gx = np.zeros_like(l); gy = np.zeros_like(l)
    gx[:, 1:-1] = l[:, 2:] - l[:, :-2]; gy[1:-1, :] = l[2:, :] - l[:-2, :]
    return np.hypot(gx, gy)

def shift_of(ea, eb):
    """(dx, dy) such that b(x, y) ~ a(x - dx, y - dy): phase correlation, top band and borders masked"""
    m = np.zeros_like(ea); m[TOP:-8, 8:-8] = 1
    win = np.outer(np.hanning(H), np.hanning(W))
    A = np.fft.fft2(ea * m * win); B = np.fft.fft2(eb * m * win)
    R = B * np.conj(A); R /= np.abs(R) + 1e-9
    r = np.abs(np.fft.ifft2(R))
    y, x = np.unravel_index(np.argmax(r), r.shape)
    if y > H // 2: y -= H
    if x > W // 2: x -= W
    return int(x), int(y)

def overlap(a, b, dx, dy):
    """the parts of a and b that show the same world after b is moved back by (dx, dy)"""
    ys = slice(max(TOP, dy), H + min(0, dy)); xs = slice(max(0, dx), W + min(0, dx))
    ya = slice(max(TOP, dy) - dy, H + min(0, dy) - dy); xa = slice(max(0, dx) - dx, W + min(0, dx) - dx)
    return a[ya, xa], b[ys, xs]

def ratio(s, g): return float(s / g) if g > 1e-6 else None

def pair(game, sim):
    a, b = load(game), load(sim)
    la, lb = luma(a), luma(b)
    ea, eb = edges(la), edges(lb)
    dx, dy = shift_of(ea, eb)
    oa, ob = overlap(a, b, dx, dy)
    la2, lb2 = luma(oa), luma(ob); ea2, eb2 = edges(la2), edges(lb2)
    thr = 40.0
    da, db = float((ea2 > thr).mean()), float((eb2 > thr).mean())
    x, y = (ea2 > thr).astype(np.float32).ravel(), (eb2 > thr).astype(np.float32).ravel()
    corr = float(np.corrcoef(x, y)[0, 1]) if x.std() > 0 and y.std() > 0 else 0.0
    ba, bb = float((la2 > 225).mean()), float((lb2 > 225).mean())
    col = float(np.linalg.norm(oa.reshape(-1, 3).mean(0) - ob.reshape(-1, 3).mean(0)))
    r = {
        "camera": {"dxPx1080": dx * 2, "dyPx1080": dy * 2, "dxUnits": round(dx / PX_UNIT, 1), "dyUnits": round(dy / PX_UNIT, 1)},
        "edges": ratio(db, da), "contrast": ratio(lb2.std(), la2.std()), "bright": ratio(bb + 1e-4, ba + 1e-4),
        "colour": round(col, 1), "struct": round(corr, 3),
        "game": {"edgeShare": round(da, 4), "lumaSd": round(float(la2.std()), 1), "brightShare": round(ba, 4)},
        "sim": {"edgeShare": round(db, 4), "lumaSd": round(float(lb2.std()), 1), "brightShare": round(bb, 4)},
    }
    for k in ("edges", "contrast", "bright"):
        if r[k] is not None: r[k] = round(r[k], 2)
    fl = []
    if abs(r["camera"]["dxUnits"]) > 6 or abs(r["camera"]["dyUnits"]) > 6: fl.append("CAMERA")
    for k, name in (("edges", "EDGES"), ("contrast", "CONTRAST"), ("bright", "BRIGHT")):
        v = r[k]
        if v is not None and not (0.75 <= v <= 1.33): fl.append(name)
    if col > 25: fl.append("COLOUR")
    if corr < 0.3: fl.append("STRUCT")
    r["flags"] = fl
    return r, (a, b, dx, dy)

def sim_file(d, p):
    t = p.get("t", (p["n"] - 1) / 240)
    f = os.path.join(d, "sim", "t%06.2f.png" % t)
    if os.path.exists(f): return f
    # rounding: the nearest sim shot
    best = None
    for g in glob.glob(os.path.join(d, "sim", "t*.png")):
        tt = float(os.path.basename(g)[1:-4])
        if best is None or abs(tt - t) < abs(best[0] - t): best = (tt, g)
    return best[1] if best and abs(best[0] - t) < 0.02 else None

def run(d):
    rep = json.load(open(os.path.join(d, "report.json")))
    out = []
    for p in rep.get("pairs", []):
        g = os.path.join(d, "game_%d.png" % p["n"]); s = sim_file(d, p)
        if not os.path.exists(g) or not s: continue
        r, imgs = pair(g, s)
        r.update({"n": p["n"], "t": p.get("t"), "mode": p.get("mode"), "playerGapUnits": p.get("gapUnits")})
        out.append((r, imgs))
        c = r["camera"]
        print("%-22s tick %6d %5.2fs %-6s cam dx %6.1f dy %6.1f u | edges %s contrast %s bright %s colour %5.1f struct %.2f %s" % (
            rep.get("level", os.path.basename(d))[:22], p["n"], p.get("t") or 0, p.get("mode") or "", c["dxUnits"], c["dyUnits"],
            r["edges"], r["contrast"], r["bright"], r["colour"], r["struct"], " ".join(r["flags"])), flush=True)
    return rep, out

def summary(level, rows):
    if not rows: return {}
    med = lambda k: float(np.median([r[k] for r in rows if r.get(k) is not None]))
    flags = {}
    for r in rows:
        for f in r["flags"]: flags[f] = flags.get(f, 0) + 1
    return {"level": level, "pairs": len(rows), "camDyUnitsMedian": float(np.median([r["camera"]["dyUnits"] for r in rows])),
            "camDxUnitsMedian": float(np.median([r["camera"]["dxUnits"] for r in rows])), "edgesMedian": med("edges"),
            "contrastMedian": med("contrast"), "brightMedian": med("bright"), "colourMedian": med("colour"), "structMedian": med("struct"),
            "flags": flags}

def main():
    args = sys.argv[1:]
    out_json = sheet = None
    if "--json" in args: i = args.index("--json"); out_json = args[i + 1]; del args[i:i + 2]
    if "--sheet" in args: i = args.index("--sheet"); sheet = args[i + 1]; del args[i:i + 2]
    if not args: print(open(__file__).read().split("\nimport")[0]); sys.exit(1)
    allr, pics = [], []
    for d in args:
        rep, out = run(d)
        rows = [r for r, _ in out]
        s = summary(rep.get("level"), rows)
        if s: print("SUMMARY " + json.dumps(s))
        allr.append({"dir": os.path.basename(os.path.normpath(d)), "summary": s, "pairs": rows})
        pics += [(rep.get("level"), r, im) for r, im in out]
    if out_json:
        os.makedirs(os.path.dirname(out_json) or ".", exist_ok=True)
        json.dump(allr, open(out_json, "w"), indent=1)
    if sheet and pics:
        # game | sim moved back by the camera shift, half size, one row per pair (local only: GD's art)
        rows = []
        for lv, r, (a, b, dx, dy) in pics:
            bb = np.roll(np.roll(b, -dy, 0), -dx, 1)
            rows.append(np.concatenate([a, bb], 1)[::2, ::2])
        Image.fromarray(np.concatenate(rows, 0).astype(np.uint8)).save(sheet, quality=80)

if __name__ == "__main__":
    main()
