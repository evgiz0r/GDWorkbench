# python tools/stems_py.py <song.mp3> <out_dir>   -- the Demucs half of tools/stems.js (run that, not this).
# Separates the song with htdemucs (CPU) into drums / bass / vocals / other, then prints one JSON line:
#   {"step": 0.1, "names": ["drums","bass","vocals","other"], "db": [[d, b, v, o], ...]}
# each number = the stem's level in dB over a 0.1 s window, minus that stem's own median (0 = its usual loudness;
# silent windows clamp to -60). The separated audio goes to <out_dir> (local/ only, never committed).
import sys, json, os
import numpy as np

def main():
    src, out = sys.argv[1], sys.argv[2]
    os.makedirs(out, exist_ok=True)
    import torch
    from demucs.pretrained import get_model
    from demucs.apply import apply_model
    from demucs.audio import AudioFile
    torch.set_num_threads(max(1, (os.cpu_count() or 2) // 2))
    model = get_model("htdemucs"); model.eval()
    wav = AudioFile(src).read(streams=0, samplerate=model.samplerate, channels=model.audio_channels)
    ref = wav.mean(0)
    wav = (wav - ref.mean()) / (ref.std() + 1e-8)
    with torch.no_grad():
        sources = apply_model(model, wav[None], device="cpu", split=True, overlap=0.25, progress=False)[0]
    sources = sources * (ref.std() + 1e-8) + ref.mean()
    names = list(model.sources)  # drums, bass, other, vocals
    sr, hop = model.samplerate, int(model.samplerate * 0.1)
    want = ["drums", "bass", "vocals", "other"]
    cols = []
    for nm in want:
        s = sources[names.index(nm)].mean(0).numpy()
        n = len(s) // hop
        rms = np.sqrt(np.mean(s[: n * hop].reshape(n, hop) ** 2, axis=1) + 1e-12)
        db = 20 * np.log10(rms)
        loud = db[db > db.max() - 60]
        med = float(np.median(loud)) if len(loud) else float(np.median(db))
        cols.append(np.clip(db - med, -60, 30))
        try:
            import soundfile as sf
            sf.write(os.path.join(out, nm + ".wav"), sources[names.index(nm)].numpy().T, sr)
        except Exception:
            pass
    rows = [[round(float(c[i]), 1) for c in cols] for i in range(min(len(c) for c in cols))]
    print(json.dumps({"step": 0.1, "names": want, "db": rows}))

if __name__ == "__main__":
    main()
