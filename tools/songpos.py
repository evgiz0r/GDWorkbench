# python tools/songpos.py <recording.wav> <song.mp3> [--from s] [--to s] [--step 0.25] [--win 2.0] [--json out.json]
#   Where in the song the recording is, moment by moment (2026-11-30, GDLM 89's Song triggers: does each holding lane's
#   seek land, and where does each floor's part start). Both files are decoded by ffmpeg to mono 2 kHz; their onset
#   envelopes (100 frames / s) are matched: for each window of the recording the best offset in the song by normalised
#   correlation. Prints "rec_t  song_t  score" per step, and a JUMP line wherever song_t - rec_t changes by more than
#   0.3 s (a seek, a restart, a pause). A score under ~0.3 is noise or silence (menus, loading). numpy only.
#   With tools/audiolog.ps1's WAV (+ .json start_utc) and a probe log's start wall_ms, rec_t lines up with level time.
import sys, json, subprocess
import numpy as np

def arg(k, d=None):
    return sys.argv[sys.argv.index(k) + 1] if k in sys.argv else d

def decode(path, rate=2000):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", path, "-ac", "1", "-ar", str(rate), "-f", "f32le", "-"],
                         capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype=np.float32)

def envelope(x, rate=2000, fps=100):
    hop = rate // fps
    n = len(x) // hop
    frames = x[: n * hop].reshape(n, hop)
    e = np.log1p(100 * np.sqrt((frames ** 2).mean(axis=1)))
    d = np.diff(e, prepend=e[:1])
    d[d < 0] = 0
    return d

def main():
    rec, song = sys.argv[1], sys.argv[2]
    fps, step, win = 100, float(arg("--step", 0.25)), float(arg("--win", 2.0))
    er, es = envelope(decode(rec)), envelope(decode(song))
    t0, t1 = float(arg("--from", 0)), float(arg("--to", len(er) / fps))
    W = int(win * fps)
    # sliding normalised correlation of every window against the whole song, via FFT
    es_c = es - es.mean()
    out, prev = [], None
    t = t0
    while t + win <= t1:
        a = er[int(t * fps): int(t * fps) + W]
        if a.std() < 1e-6:
            out.append({"rec": round(t, 2), "song": None, "score": 0}); t += step; continue
        a = (a - a.mean()) / (a.std() * W)
        n = len(es) + W
        c = np.fft.irfft(np.fft.rfft(es_c, n) * np.conj(np.fft.rfft(a, n)), n)[: len(es) - W]
        # local std of the song for normalisation
        cs = np.cumsum(np.concatenate([[0], es])); cs2 = np.cumsum(np.concatenate([[0], es ** 2]))
        m = (cs[W:W + len(c)] - cs[:len(c)]) / W
        sd = np.sqrt(np.maximum((cs2[W:W + len(c)] - cs2[:len(c)]) / W - m ** 2, 1e-12))
        c = c / sd
        i = int(np.argmax(c))
        out.append({"rec": round(t, 2), "song": round(i / fps, 2), "score": round(float(c[i]), 2)})
        t += step
    for o in out:
        line = f"{o['rec']:8.2f}  {'' if o['song'] is None else f'{o['song']:8.2f}'}  {o['score']:.2f}"
        if o["song"] is not None and o["score"] >= 0.3:
            d = o["song"] - o["rec"]
            if prev is not None and abs(d - prev) > 0.3:
                line += f"   JUMP {d - prev:+.2f} s"
            prev = d
        print(line)
    if arg("--json"):
        json.dump(out, open(arg("--json"), "w"))

main()
