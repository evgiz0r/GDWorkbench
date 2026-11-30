// node tools/songfit.js --at 20.6,32.9,45.45,60.1 [--len 66] [--free] [--top 10] [id ...]
//   Which song fits a story level: its instrument layer changes (Demucs stems in knowledge/song_notes, drums / bass / vocals /
//   other: an instrument coming in or dropping out, or a big loudness step) against the level's part changes, with the best
//   start offset (the song's start point, kA13; MUSIC.md). Prints per song the offset, each part change's nearest song
//   change and its error, and a score (mean error, capped at 2 s each). --free = only the Creative Commons songs
//   (knowledge/free_songs.json), which may go public. Works in the cloud: the stems are committed numbers.
//   Evgeni 2026-11-29 (the 3D story level): songs whose changes land on our transitions, not the robot songs.
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, ".."), MIN_DB = +process.env.SONGFIT_DB || 10;

// the song's layer changes: per stem, its loudness smoothed over 1 s; "on" while within 16 dB of its own loud level; a change
// is a stem switching on or off and staying so 1.5 s, or the summed loudness stepping 6+ dB between the 2 s before and after
function changes(st) {
  const n = st.db.length, step = st.step, S = st.names.length, out = [];
  const sm = Array.from({ length: S }, (_, k) => { const a = st.db.map(r => r[k]), r = []; let acc = 0; const w = Math.round(1 / step);
    for (let i = 0; i < n; i++) { acc += a[i]; if (i >= w) acc -= a[i - w]; r.push(acc / Math.min(i + 1, w)); } return r; });
  for (let k = 0; k < S; k++) { const s = sm[k], hi = s.slice().sort((a, b) => a - b)[Math.floor(n * 0.9)], on = s.map(v => v > hi - 16);
    const hold = Math.round((+process.env.SONGFIT_HOLD || 4) / step);
    const w2 = Math.round(2 / step), mean = (a, b) => { const x = s.slice(Math.max(0, a), Math.min(n, b)); return x.reduce((p, q) => p + q, 0) / Math.max(1, x.length); };
    for (let i = 1; i + hold < n; i++) if (on[i] !== on[i - 1] && on.slice(i, i + hold).every(v => v === on[i])) {
      const strength = Math.abs(mean(i, i + w2) - mean(i - w2, i));        // how big the step is (dB): a whisper of a stem is no change
      if (strength >= MIN_DB) out.push({ t: +(i * step - 0.5).toFixed(1), what: `${st.names[k]} ${on[i] ? "in" : "out"}`, strength: +strength.toFixed(1) }); } }
  const tot = Array.from({ length: n }, (_, i) => 10 * Math.log10(sm.reduce((a, s) => a + Math.pow(10, s[i] / 10), 0) + 1e-9)), w2 = Math.round(2 / step);
  for (let i = w2; i + w2 < n; i += 1) { const a = tot.slice(i - w2, i).reduce((x, y) => x + y) / w2, b = tot.slice(i, i + w2).reduce((x, y) => x + y) / w2;
    if (Math.abs(b - a) >= 6 && !out.some(e => Math.abs(e.t - i * step) < 2)) { out.push({ t: +(i * step).toFixed(1), what: b > a ? "louder" : "quieter" }); i += w2; } }
  return out.sort((a, b) => a.t - b.t);
}
function fit(evs, at, len, dur) {
  let best = null; const all = [];
  for (let off = 0; off + len <= dur + 0.01; off = +(off + 0.1).toFixed(1)) {
    const per = at.map(b => { let e = null; for (const x of evs) if (!e || Math.abs(x.t - off - b) < Math.abs(e.t - off - b)) e = x; return { b, e, err: e ? Math.abs(e.t - off - b) : 9 }; });
    const score = per.reduce((s, p) => s + Math.min(2, p.err), 0) / at.length;
    all.push(score); if (!best || score < best.score) best = { off, score, per };
  }
  // how much better than a random start the best one is: a song with a change every few seconds fits anywhere (lift ~1)
  if (best) best.lift = +(all.reduce((a, b) => a + b, 0) / all.length / Math.max(0.05, best.score)).toFixed(1);
  return best;
}
if (require.main === module) {
  const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
  const at = arg("--at", "").split(",").filter(Boolean).map(Number), len = +arg("--len", Math.max(...at) + 6), top = +arg("--top", 10);
  if (!at.length) { console.log("usage: node tools/songfit.js --at t1,t2,... [--len s] [--free] [--top N] [id ...]"); process.exit(1); }
  const free = JSON.parse(fs.readFileSync(path.join(ROOT, "knowledge", "free_songs.json"), "utf8"));
  const freeList = Array.isArray(free) ? free : (free.songs || free.free || Object.values(free));
  const titleOf = id => { const f = free.songs.find(s => String(s.id) === String(id)); return f ? `${f.song || f.title} (${f.artist})` : ""; };
  let ids = process.argv.slice(2).filter(a => /^\d+$/.test(a) && !at.includes(+a) && a !== String(len) && a !== String(top));
  const dir = path.join(ROOT, "knowledge", "song_notes");
  if (!ids.length) ids = fs.readdirSync(dir).filter(f => /^custom_\d+\.json$/.test(f)).map(f => f.slice(7, -5));
  if (process.argv.includes("--free")) ids = ids.filter(id => titleOf(id));
  const rows = [];
  for (const id of ids) { const j = JSON.parse(fs.readFileSync(path.join(dir, "custom_" + id + ".json"), "utf8"));
    if (!j.stems) continue; const dur = j.stems.db.length * j.stems.step, evs = changes(j.stems); if (dur < len) continue;
    const b = fit(evs, at, len, dur); rows.push({ id, title: titleOf(id), dur, n: evs.length, ...b }); }
  rows.sort((a, b) => (a.score - a.lift * 0.05) - (b.score - b.lift * 0.05));
  for (const r of rows.slice(0, top)) {
    console.log(`${r.id} ${r.title}  ${Math.round(r.dur)} s  start at ${r.off} s  mean error ${r.score.toFixed(2)} s, ${r.lift}x better than a random start, ${r.n} strong changes`);
    for (const p of r.per) console.log(`   level ${p.b} s -> song ${p.e ? p.e.t : "-"} s (${p.e ? p.e.what : ""}), off by ${p.err.toFixed(1)} s`);
  }
}
module.exports = { changes, fit };
