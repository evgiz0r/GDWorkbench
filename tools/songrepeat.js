#!/usr/bin/env node
// Which bars of a song come back, and when: what stepgen's `design.phrases` wants, so a small pattern of play returns where the
// music does (Evgeni 2026-12-23: "small repetitions ... some effect that is repeating in music also reappears in the gameplay").
// Usage: node tools/songrepeat.js <song key> [--from s --to s] [--like 0.75]     (song seconds; key as in knowledge/song_notes)
//        bars(key) -> [{t, id, like}]      every 4-beat bar with the id of its music: the same id = the same bar again
//        of(key, t0, t1) -> [{from, to, id}]   the whole bars inside a piece, in seconds from its start, or null (no notes of the song)
// Two bars are the same when their onsets match: strength per 1/16 step in three bands (low / mid / high), cosine LIKE or more.
// Test: node tests/songrepeat.js
"use strict";
const fs = require("fs"), path = require("path"), DIR = path.join(__dirname, "..", "knowledge", "song_notes"), LIKE = 0.75;
const BAND = { low: 0, mid: 1, high: 2 }, cache = new Map();
const cos = (a, b) => { let d = 0, x = 0, y = 0; for (let i = 0; i < a.length; i++) { d += a[i] * b[i]; x += a[i] * a[i]; y += b[i] * b[i]; } return d / (Math.sqrt(x * y) || 1); };
// notes: [[seconds, strength, band]]; period: a beat; first: the first bar's downbeat (seconds); count: bars
function label(notes, period, first, count, like = LIKE) {
  const F = Array.from({ length: count }, () => new Float64Array(48)), step = period / 4;
  for (const [t, s, b] of notes) { const k = Math.round((t - first) / step); if (k >= 0 && k < count * 16) F[k >> 4][(k & 15) * 3 + (BAND[b] ?? 1)] += s; }
  const out = [];
  F.forEach((f, i) => { let best = -1, m = 0; if (f.some(v => v > 0)) for (let k = 0; k < i; k++) { const c = cos(f, F[k]); if (c > m + 1e-9) { m = c; best = k; } }
    out.push({ t: +(first + i * 4 * period).toFixed(3), id: m >= like ? out[best].id : i, like: +m.toFixed(2) }); });
  return out;
}
function bars(key, like = LIKE) {
  const id = key + "|" + like; if (cache.has(id)) return cache.get(id);
  const f = path.join(DIR, key + ".json"); let r = null;
  if (fs.existsSync(f)) { const j = JSON.parse(fs.readFileSync(f, "utf8")); if ((j.notes || []).length > 8 && j.period) { const first = j.t0 + (j.downbeat || 0) * j.period; r = label(j.notes, j.period, first, Math.floor((j.beats - (j.downbeat || 0)) / 4), like); r.len = 4 * j.period; } }
  cache.set(id, r); return r;
}
function of(key, t0, t1, like) { const B = bars(key, like); if (!B) return null;
  return B.filter(b => b.t >= t0 - 0.15 && b.t + B.len <= t1 + 0.15).map(b => ({ from: +Math.max(0, b.t - t0).toFixed(3), to: +(b.t + B.len - t0).toFixed(3), id: b.id })); }
module.exports = { bars, of, label, LIKE };
if (require.main === module) { const a = process.argv.slice(2), arg = (k, d) => { const i = a.indexOf(k); return i < 0 ? d : +a[i + 1]; };
  const B = a[0] && bars(a[0], arg("--like", LIKE)); if (!B) { console.log("no notes for " + a[0]); process.exit(1); }
  const S = B.filter(b => b.t >= arg("--from", 0) && b.t < arg("--to", 1e9)); for (const b of S) console.log(`${b.t.toFixed(1).padStart(6)} s  bar ${String(b.id).padStart(3)}  ${b.like}`);
  console.log(`${S.length} bars, ${new Set(S.map(b => b.id)).size} different`); }
