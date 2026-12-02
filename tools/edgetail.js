#!/usr/bin/env node
// Usage: node tools/edgetail.js [type ...] [--tiers hard,insane] [--seeds 6] [--cols 64] [--jsonl out]
// The empty ends of generated sections (Evgeni 2026-12-01: "what causes the empty endings" ... "arent we generating to some kind of
// clicks?"): each type x tier x seed made by sectiongen, its planned presses replayed (layoutcheck planCheck), then the seconds
// with no input from the piece's start to its first press (head) and from its last input to its end (tail) at the type's
// speed (1x unless the piece says). typebuild scores a section's tail over EDGE_S (0.5 s) down; a generator that plans its
// clicks up to its exit gives tails under that. Prints per type the median / p90 tail and the share over 0.5 s; each piece
// goes to --jsonl the moment it is measured (peekable). Test: node tests/edgetail.js.
"use strict";
const fs = require("fs");
const SG = require("./sectiongen.js");
const BPS = { "0.5x": 8.372, "1x": 10.386, "2x": 12.914, "3x": 15.6, "4x": 19.2 }, EDGE_S = 0.5;
function gaps(inputs, w, bps) { const cs = (inputs || []).flat(); if (!cs.length) return { head: w / bps, tail: w / bps, n: 0 };
  // gap: the longest stretch inside the piece with no input (a hold counts as input: from its release to the next press)
  const iv = inputs.map(x => Array.isArray(x) ? [Math.min(...x), Math.max(...x)] : [x, x]).sort((a, b) => a[0] - b[0]); let gap = 0, end = iv[0][1];
  for (const [a, b] of iv.slice(1)) { gap = Math.max(gap, a - end); end = Math.max(end, b); }
  return { head: Math.max(0, Math.min(...cs)) / bps, tail: Math.max(0, w - Math.max(...cs)) / bps, gap: gap / bps, n: inputs.length }; }
function measure(key, o = {}) {
  const LC = require("./layoutcheck.js"), q = SG.make(key, o);
  if (!q || !q.map || !q.presses) return { key, seed: o.seed, tier: o.tier, skip: "no plan" };
  const log = console.log; console.log = () => {}; let c; try { c = LC.check(Object.assign({ key, noNatural: true }, q)); } finally { console.log = log; }
  const w = q.map[0].length, bps = BPS[q.speed || o.speed || "1x"] || BPS["1x"], g = gaps(c.inputs, w, bps);
  const last = (c.inputs || []).flat().reduce((a, b) => Math.max(a, b), -1);
  return { key, mode: q.mode, seed: o.seed, tier: o.tier, ok: !!c.ok, kept: q.keptForTime || 0, forced: q.forcedForTime || 0, w, presses: g.n, head: +g.head.toFixed(2), tail: +g.tail.toFixed(2), gap: +(g.gap || 0).toFixed(2), lastCol: +last.toFixed(1) };
}
const pct = (a, p) => { if (!a.length) return NaN; const s = a.slice().sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(p * s.length))]; };
function summary(rows) { const by = {}; for (const r of rows) if (!r.skip && r.ok) (by[r.key] = by[r.key] || []).push(r);
  return Object.entries(by).map(([k, a]) => ({ key: k, mode: a[0].mode, n: a.length, tailMed: pct(a.map(r => r.tail), 0.5), tailP90: pct(a.map(r => r.tail), 0.9), over: +(a.filter(r => r.tail > EDGE_S).length / a.length).toFixed(2), pass35: +(a.filter(r => r.tail <= 0.35).length / a.length).toFixed(2), headMed: pct(a.map(r => r.head), 0.5), headP90: pct(a.map(r => r.head), 0.9), gapMed: pct(a.map(r => r.gap || 0), 0.5), gapP90: pct(a.map(r => r.gap || 0), 0.9) })); }
module.exports = { gaps, measure, summary, EDGE_S };
if (require.main === module) {
  const a = process.argv.slice(2), opt = k => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : null; };
  const skip = new Set(["--tiers", "--seeds", "--cols", "--jsonl"].flatMap(k => { const i = a.indexOf(k); return i >= 0 ? [i, i + 1] : []; }));
  let keys = a.filter((x, i) => !skip.has(i) && !x.startsWith("--")); if (!keys.length) keys = SG.KEYS.filter(k => !/^my-|dual/.test(k));
  const tiers = (opt("--tiers") || "hard,insane").split(","), seeds = +(opt("--seeds") || 6), cols = +(opt("--cols") || 64), out = opt("--jsonl");
  if (out) fs.writeFileSync(out, "");
  const rows = [];
  for (const tier of tiers) for (const key of keys) for (let s = 1; s <= seeds; s++) {
    let r; try { r = measure(key, { cols, seed: s * 101, tier }); } catch (e) { r = { key, tier, seed: s * 101, skip: e.message.slice(0, 80) }; }
    rows.push(r); if (out) fs.appendFileSync(out, JSON.stringify(r) + "\n"); }
  for (const s of summary(rows)) console.log(`${s.key.padEnd(12)} ${String(s.mode).padEnd(7)} n ${s.n}  tail med ${s.tailMed.toFixed(2)} s  p90 ${s.tailP90.toFixed(2)} s  over ${EDGE_S} s: ${Math.round(s.over * 100)}%  within 0.35 s (a tower floor's maxTail): ${Math.round(s.pass35 * 100)}%  head med ${s.headMed.toFixed(2)} p90 ${s.headP90.toFixed(2)} s  inner gap med ${s.gapMed.toFixed(2)} p90 ${s.gapP90.toFixed(2)} s`);
}
