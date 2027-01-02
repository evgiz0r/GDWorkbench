// node tools/ratedcompare.js [--file knowledge/levels/rated_cleared.json.gz] [--top 8]   -- what goes with the official rating in the measured levels (tools/ratedscore.js pack)
//   Rank correlation of each measure with the rating, the medians per band, and the levels with the hardest 5 seconds and where they are. Seconds, no solving. DIFFICULTY.md "What the cleared levels say about difficulty".
const fs = require("fs"), path = require("path"), z = require("zlib"), R = require("../lib/rating.js"), A = process.argv, val = (k, d) => { const i = A.indexOf("--" + k); return i < 0 ? d : A[i + 1]; };
const q = (v, p) => { v = v.filter(x => x != null).sort((x, y) => x - y); return v.length ? v[Math.min(v.length - 1, Math.floor(p * v.length))] : null; };
function rank(v) { const s = v.map((x, i) => [x, i]).sort((a, b) => a[0] - b[0]), r = []; for (let i = 0; i < s.length;) { let j = i; while (j < s.length && s[j][0] === s[i][0]) j++; for (let k = i; k < j; k++) r[s[k][1]] = (i + j - 1) / 2; i = j; } return r; }
function cor(x, y) { const n = x.length, mx = x.reduce((a, b) => a + b, 0) / n, my = y.reduce((a, b) => a + b, 0) / n; let s = 0, p = 0, t = 0; for (let i = 0; i < n; i++) { s += (x[i] - mx) * (y[i] - my); p += (x[i] - mx) ** 2; t += (y[i] - my) ** 2; } return p && t ? s / Math.sqrt(p * t) : 0; }
// one level's measures: acts = [tick, kind, window ms, mode, ...], fly = [second, mode, room, ...]
function measures(l) {
  const w = l.acts.map(x => x[2]).filter(x => x > 0), cost = ms => Math.min(1, (40 / Math.max(8, ms)) ** 2); let best = 0, at = 0;
  for (let t = 0; t < l.secs * 240; t += 240) { const c = l.acts.reduce((s, x) => s + (x[0] >= t && x[0] < t + 1200 ? cost(x[2]) : 0), 0); if (c > best) { best = c; at = t / 240; } }
  const gd = l.gd || {}; return { tightest10: q(w, 0.1), hardest5s: best, at, v2: l.v2, medianWindow: q(w, 0.5), under50PerSec: l.acts.filter(x => x[2] < 50).length / l.secs, flyRoom: q(l.fly.map(f => f[2]), 0.2), pressesPerSec: l.acts.length / l.secs, searchMin: gd.searchMin, gdPlays: gd.plays };
}
module.exports = { measures, rank, cor };
if (require.main === module) {
  const all = JSON.parse(z.gunzipSync(fs.readFileSync(val("file", path.join(__dirname, "..", "knowledge", "levels", "rated_cleared.json.gz"))))), L = all.filter(l => l.ok && l.step != null && l.acts && l.acts.length).map(l => ({ ...measures(l), id: l.id, name: l.name, step: String(l.step), y: R.STEPS.indexOf(String(l.step)), secs: l.secs }));
  console.log(`${L.length} levels with a rating (of ${all.length})`); const M = ["tightest10", "hardest5s", "v2", "medianWindow", "under50PerSec", "flyRoom", "pressesPerSec", "searchMin", "gdPlays"];
  for (const m of M) { const u = L.filter(l => l[m] != null); console.log(m.padEnd(15), cor(rank(u.map(l => l[m])), rank(u.map(l => l.y))).toFixed(2).padStart(6), " n", u.length); }
  const B = { "2-5 stars": l => l.y < 4, "6-9 stars": l => l.y >= 4 && l.y < 8, "easy demon": l => l.y === 8, "medium demon +": l => l.y > 8 };
  for (const b in B) { const u = L.filter(B[b]); console.log(b.padEnd(15), "n", u.length, M.map(m => `${m} ${u.length ? +(q(u.map(l => l[m]), 0.5) || 0).toFixed(2) : "-"}`).join(", ")); }
  for (const l of L.sort((a, b) => b.hardest5s - a.hardest5s).slice(0, +val("top", 8))) console.log(`${l.id} ${l.name} (${l.step}): hardest 5 s from ${l.at} s of ${l.secs}, cost ${l.hardest5s.toFixed(1)}`);
}
