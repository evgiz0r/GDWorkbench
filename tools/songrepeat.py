#!/usr/bin/env python3
"""Where a song repeats itself, phrase by phrase: which 16 beats sound like which other 16 beats.

    python3 tools/songrepeat.py <song.mp3> --bpm 145.012 --t0 1.101 [--beats 16] [--min 0.8] [--json out.json]

A level can play the same phrase again where the music does (Evgeni 2026-12-23: "some effect that is repeating in music also
reappears in the gameplay"): tools/longparts.js puts an echo of an earlier piece on such a phrase. Each phrase is a picture of
its notes (12 pitch classes) and loudness in 5 bands, every quarter beat; two phrases are compared by correlation.
Prints: phrase, its start (s from t0), loudness, and the phrases like it. ~5 s for a 4 minute song. Needs ffmpeg and numpy.
"""
import argparse, json, subprocess
import numpy as np

SR, N, HOP = 22050, 2048, 512


def spectra(path):
    raw = subprocess.run(["ffmpeg", "-v", "quiet", "-i", path, "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True).stdout
    x = np.frombuffer(raw, dtype=np.float32)
    if len(x) < N:
        raise SystemExit("no sound read from " + path)
    frames, win = np.lib.stride_tricks.sliding_window_view(x, N)[::HOP], np.hanning(N)
    out = np.empty((len(frames), N // 2 + 1), np.float32)
    for i in range(0, len(frames), 2000):
        out[i:i + 2000] = np.abs(np.fft.rfft(frames[i:i + 2000] * win, axis=1))
    return out, len(x) / SR


def phrases(path, bpm, t0, beats):
    S, dur = spectra(path)
    fr, b = np.fft.rfftfreq(N, 1 / SR), 60 / bpm
    bins = np.where((fr > 80) & (fr < 4000))[0]
    pc = (np.round(12 * np.log2(fr[bins] / 440)) % 12).astype(int)
    chroma = np.stack([S[:, bins[pc == k]].sum(1) for k in range(12)], 1)
    bands = np.stack([S[:, (fr >= lo) & (fr < hi)].sum(1) for lo, hi in [(30, 120), (120, 400), (400, 1200), (1200, 3500), (3500, 9000)]], 1)
    step, out, loud, k = max(1, int(b / 4 * SR / HOP)), [], [], 0
    while t0 + (k + beats) * b <= dur:
        v = []
        for h in range(beats * 4):
            a = int((t0 + (k + h / 4) * b) * SR / HOP)
            c, o = chroma[a:a + step].mean(0), np.log1p(bands[a:a + step].mean(0))
            v.append(np.concatenate([c / (np.linalg.norm(c) + 1e-6), o / 6]))
        v = np.array(v)
        v = (v - v.mean(0)).ravel()
        out.append(v / (np.linalg.norm(v) + 1e-9))
        loud.append(float(np.log1p(bands[int((t0 + k * b) * SR / HOP):int((t0 + (k + beats) * b) * SR / HOP)].mean())))
        k += beats
    M = np.array(out)
    return M @ M.T, loud, beats * b


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("song"); p.add_argument("--bpm", type=float, required=True); p.add_argument("--t0", type=float, default=0)
    p.add_argument("--beats", type=int, default=16); p.add_argument("--min", type=float, default=0.8); p.add_argument("--json")
    a = p.parse_args()
    A, loud, secs = phrases(a.song, a.bpm, a.t0, a.beats)
    rows = [{"phrase": i, "t": round(i * secs, 2), "loud": round(loud[i], 2), "like": [[int(j), round(float(A[i, j]), 2)] for j in np.argsort(-A[i]) if j != i and A[i, j] >= a.min][:6]} for i in range(len(A))]
    for r in rows:
        print(f"{r['phrase']:3d}  {r['t']:7.2f} s  loud {r['loud']:.2f}  " + (", ".join(f"{j} ({v})" for j, v in r["like"]) or "-"))
    if a.json:
        json.dump(rows, open(a.json, "w"))
