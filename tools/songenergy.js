#!/usr/bin/env node
// How loud each stretch of a song is, 0..1 against the whole song: what stepgen's `design.energy` wants, so calm parts of the
// music get fewer clicks and loud ones more (knowledge/levels/play_flow.md; Evgeni 2026-12-23: "slow and dynamic sections not balanced").
// Usage: node tools/songenergy.js <song key> --from <s> --to <s> [--n 8]     (song seconds; key as in knowledge/song_notes)
//        of(key, t0, t1, n) -> [n numbers]      n values along the piece, or null when the song has no loudness data
// Percentiles over the whole song, not over the piece: a drop section comes out high all through (a busy section), a breakdown low.
"use strict";
const fs = require("fs"), path = require("path"), DIR = path.join(__dirname, "..", "knowledge", "song_notes");
const cache = new Map();
function curve(key) {
  if (cache.has(key)) return cache.get(key);
  const f = path.join(DIR, key + ".json"); let c = null;
  if (fs.existsSync(f)) { const j = JSON.parse(fs.readFileSync(f, "utf8")), E = j.env;
    if (E && E.db.length) { const lin = E.db.map(r => r.reduce((a, d) => a + Math.pow(10, d / 20), 0)), w = Math.max(1, Math.round(2 * (j.period || 0.45) / E.step));
      const pre = [0]; for (const v of lin) pre.push(pre[pre.length - 1] + v);   // smoothed over a bar, so a single kick is not a loud part
      const sm = lin.map((_, i) => { const a = Math.max(0, i - w), b = Math.min(lin.length, i + w + 1); return (pre[b] - pre[a]) / (b - a); });
      c = { step: E.step, sm, sorted: [...sm].sort((a, b) => a - b) }; }
    else if ((j.bars || []).length > 3) {   // older notes have no sound levels: each bar's own loudness (bars[4])
      const B = j.bars, step = 0.1, end = B[B.length - 1][0] + (B[1][0] - B[0][0]), sm = []; let k = 0;
      for (let t = 0; t < end; t += step) { while (k + 1 < B.length && B[k + 1][0] <= t) k++; sm.push(B[k][4]); }
      c = { step, sm, sorted: [...sm].sort((a, b) => a - b) }; } }
  cache.set(key, c); return c;
}
function of(key, t0, t1, n = 8) {
  const c = curve(key); if (!c) return null;
  const pct = v => { let lo = 0, hi = c.sorted.length; while (lo < hi) { const m = (lo + hi) >> 1; if (c.sorted[m] < v) lo = m + 1; else hi = m; } return lo / Math.max(1, c.sorted.length - 1); };
  return Array.from({ length: n }, (_, k) => { const a = t0 + (t1 - t0) * k / n, b = t0 + (t1 - t0) * (k + 1) / n, i0 = Math.max(0, Math.floor(a / c.step)), i1 = Math.min(c.sm.length, Math.max(i0 + 1, Math.ceil(b / c.step)));
    let s = 0, m = 0; for (let i = i0; i < i1; i++) { s += c.sm[i]; m++; } return m ? +Math.min(1, pct(s / m)).toFixed(2) : 0; });
}
module.exports = { of, curve };
if (require.main === module) { const a = process.argv.slice(2), arg = (k, d) => { const i = a.indexOf(k); return i < 0 ? d : +a[i + 1]; };
  const r = of(a[0], arg("--from", 0), arg("--to", 30), arg("--n", 8)); console.log(r ? JSON.stringify(r) : "no loudness data for " + a[0]); process.exit(r ? 0 : 1); }
