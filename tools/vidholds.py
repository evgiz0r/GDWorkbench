# python tools/vidholds.py <video> --from S --to S [--x0 620 --x1 800] [--min 228] [--px 2500-5000]
#   A FLYING stretch's holds read off a showcase video (Evgeni 2026-12-15: "once you have a video or showcase, you can know how
#   to play the level ... copy whatever clicks were done in the video"). Per frame: the player's screen y (median of near-white
#   pixels in the column band --x0..--x1 where the icon sits; frames whose white-pixel count is outside --px are flares or
#   text and are dropped, gaps filled), smoothed over 5 frames; the sign of its acceleration is the button (screen y grows
#   downward, so a slowing fall / a speeding climb = HOLD). Prints "t y acc HOLD|rel" per frame, then the merged segments
#   (flickers under 3 frames dropped) as "H<t> r<t> ..." in VIDEO seconds. Needs a vertically still camera (a ship / wave
#   band, the floor at a fixed row): check the floor's row in a few frames first. Video time = level time on a showcase that
#   starts at the attempt (GLUNGUS: ~0 s off, the ball portal at 6.8 s in both).
#   First use: GLUNGUS's ship after the 3022 teleport (video 26.7-31.5 s), DIFFICULTY.md "GLUNGUS from its video".
#   Download a showcase with yt-dlp into local/video/community/ (never committed). Needs numpy + ffmpeg.
import sys, subprocess, argparse
import numpy as np

ap = argparse.ArgumentParser()
ap.add_argument("video"); ap.add_argument("--from", dest="t0", type=float, required=True); ap.add_argument("--to", dest="t1", type=float, required=True)
ap.add_argument("--x0", type=int, default=620); ap.add_argument("--x1", type=int, default=800)
ap.add_argument("--min", type=int, default=228); ap.add_argument("--px", default="2500-5000")
a = ap.parse_args()
lo, hi = map(int, a.px.split("-"))
info = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height,r_frame_rate", "-of", "csv=p=0", a.video],
                      capture_output=True, text=True, creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0)).stdout.strip().split(",")
W, H = int(info[0]), int(info[1]); num, den = map(int, info[2].split("/")); FPS = num / den
p = subprocess.Popen(["ffmpeg", "-v", "error", "-ss", str(a.t0), "-i", a.video, "-t", str(a.t1 - a.t0), "-f", "rawvideo", "-pix_fmt", "rgb24", "-"],
                     stdout=subprocess.PIPE, creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
ys = {}; i = 0
while True:
    b = p.stdout.read(W * H * 3)
    if len(b) < W * H * 3: break
    f = np.frombuffer(b, np.uint8).reshape(H, W, 3)[:, a.x0:a.x1]
    r, _ = np.nonzero(f.min(axis=2) > a.min)
    if lo < len(r) < hi: ys[i] = float(np.median(r))
    i += 1
if len(ys) < 10: sys.exit("vidholds: under 10 frames with the player found -- widen --x0/--x1, lower --min, check --px")
k = sorted(ys); Y = []
for j in range(k[0], k[-1] + 1):
    if j in ys: Y.append(ys[j]); continue
    a0 = max(q for q in k if q < j); b0 = min(q for q in k if q > j); Y.append(ys[a0] + (ys[b0] - ys[a0]) * (j - a0) / (b0 - a0))
S = [sum(Y[max(0, j - 2):j + 3]) / len(Y[max(0, j - 2):j + 3]) for j in range(len(Y))]
rows = []
for j in range(1, len(S) - 1):
    acc = S[j + 1] - 2 * S[j] + S[j - 1]; t = a.t0 + (k[0] + j) / FPS
    rows.append((t, acc < 0)); print(f"{t:.3f} {Y[j]:.0f} {acc:+.2f} {'HOLD' if acc < 0 else 'rel'}")
seg = []
for t, h in rows:
    if seg and seg[-1][0] == h: seg[-1][2] = t
    else: seg.append([h, t, t])
changed = True
while changed:
    changed = False
    for j in range(1, len(seg) - 1):
        if seg[j][2] - seg[j][1] < 2.5 / FPS: seg[j - 1][2] = seg[j + 1][2]; del seg[j:j + 2]; changed = True; break
print("segments:", " ".join(("H" if h else "r") + f"{t0:.2f}" for h, t0, _ in seg))
