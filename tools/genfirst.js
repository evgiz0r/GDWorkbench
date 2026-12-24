#!/usr/bin/env node
// Usage: node tools/genfirst.js [type ...] [--tiers hard,insane] [--seeds 6] [--cols 64] [--jsonl out] [--no-unforced]
// Does a generator get its section right the FIRST time? (Evgeni 2026-12-01: "generating something good ... without just
// generating tons and throwing"). Each type x tier x seed is made by sectiongen as typebuild makes a seed candidate, checked
// the way typebuild checks a candidate (layoutcheck, the planned presses as the route), and scored on the terms typebuild
// throws seeds for (tools/genreject.js): sparse (presses/s under partpace.js MIN_PPS), low cps (under partpace.js floorOf), empty
// end / start (over EDGE_S 0.5 s with no input), too easy / too hard (under half / over twice the tier's difficulty a second), plus gencheck's unforced
// share (planned clicks that can be left out: fake cps) and dies. "first" = none of the throw terms: the seed typebuild would
// keep as it comes. Prints per type the first-try share and each term's share; each piece goes to --jsonl as it is measured.
// Before / after numbers for each generator change go in GENERATOR_ISSUES.md "Right the first time". Test: node tests/genfirst.js.
"use strict";
const fs = require("fs");
const SG = require("./sectiongen.js");
const BPS = { "0.5x": 8.372, "1x": 10.386, "2x": 12.914, "3x": 15.6, "4x": 19.2 }, EDGE_S = 0.5;
const { MIN_PPS, floorOf } = require("./partpace.js");
const quiet = f => { const l = console.log, w = console.warn; console.log = () => {}; console.warn = () => {}; try { return f(); } finally { console.log = l; console.warn = w; } };

function measure(key, o = {}) {
  // asked with everything a build asks for at this tier: speed, orbs, blockers, quick flips, the measured tier (layoutstats.js genOpts)
  const LC = require("./layoutcheck.js"), LS = require("./layoutstats.js"), md = LS.MODES.find(([, a]) => a.includes(key)), mode = /^step/.test(key) ? key.slice(4) : md ? md[0] : { smoothship: "ship", smoothswing: "swing", motifwave: "wave" }[key] || "cube";
  const gopts = LS.genOpts(key, mode, o.tier, o.seed, { cols: o.cols || 64 }).gopts; if (o.speed) { delete gopts.speed; gopts.speedName = o.speed; }
  const z = quiet(() => SG.make(key, gopts));
  const row = { key, tier: o.tier, seed: o.seed };
  if (!z || !z.map) return Object.assign(row, { skip: "no map" });
  if (!z.presses || !z.presses.length || z.failed) return Object.assign(row, { mode: z.mode, terms: { noplan: 1 } });
  const c = quiet(() => LC.check(Object.assign({ key, noNatural: true }, z)));
  const w = z.map[0].length, bps = BPS[z.speedName || o.speed || "1x"] || BPS["1x"], secs = w / bps, terms = {};
  Object.assign(row, { mode: z.mode, w, ok: !!c.ok });
  if (!c.ok) { terms.fail = 1; return Object.assign(row, { terms }); }
  const cs = (c.inputs || []).flat(), head = cs.length ? Math.max(0, Math.min(...cs)) / bps : secs, tail = cs.length ? Math.max(0, w - Math.max(...cs)) / bps : secs;
  const cps = c.presses / Math.max(1, secs), minP = MIN_PPS[o.tier] ?? 0.8, floor = floorOf(z.mode, o.tier, key);
  const off = require("./layoutstats.js").tierOff(c, o.tier, secs);   // a second, as typebuild scores it
  Object.assign(row, { presses: c.presses, cps: +cps.toFixed(2), head: +head.toFixed(2), tail: +tail.toFixed(2), label: off ? off.label : c.label, x: off ? +off.x.toFixed(2) : null });
  if (cps < minP) terms.sparse = +(minP - cps).toFixed(2);
  if (cps < floor) terms["low cps"] = +(floor - cps).toFixed(2);
  if (tail > EDGE_S) terms["empty end"] = +(tail - EDGE_S).toFixed(2);
  if (head > EDGE_S) terms["empty start"] = +(head - EDGE_S).toFixed(2);
  if (off && off.x < 0.5 && o.tier !== "easy") terms["too easy"] = +off.x.toFixed(2);
  if (off && off.x > 2) terms["too hard"] = +off.x.toFixed(2);
  if (o.unforced !== false) { z.key = key; let f = null; try { f = quiet(() => require("./gencheck.js").checkPiece(z, o.tier)); } catch (e) { f = null; }
    if (f && f.dies) terms.dies = 1;
    if (f && f.unforced) { row.unforced = +(f.unforced.n / Math.max(1, f.unforced.of)).toFixed(2); if (row.unforced > 0.34) terms.unforced = row.unforced; } else if (f) row.unforced = 0; }
  // the terms typebuild throws a seed for (unforced is gencheck's: shown, part of "first" since fake cps is not real cps)
  row.terms = terms; row.first = !Object.keys(terms).length;
  return row;
}
function summary(rows) { const by = {};
  for (const r of rows) if (!r.skip) (by[r.key] = by[r.key] || []).push(r);
  return Object.entries(by).map(([k, a]) => { const n = a.length, t = {};
    for (const r of a) for (const name of Object.keys(r.terms || {})) t[name] = (t[name] || 0) + 1;
    const med = f => { const v = a.map(f).filter(x => x != null).sort((x, y) => x - y); return v.length ? v[Math.floor(v.length / 2)] : null; };
    return { key: k, mode: a[0].mode, n, first: +(a.filter(r => r.first).length / n).toFixed(2), cps: med(r => r.cps), tail: med(r => r.tail), unforced: med(r => r.unforced),
      terms: Object.fromEntries(Object.entries(t).sort((x, y) => y[1] - x[1]).map(([name, v]) => [name, +(v / n).toFixed(2)])) }; }); }
module.exports = { measure, summary, MIN_PPS };

if (require.main === module) {
  const a = process.argv.slice(2), opt = k => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : null; };
  const skip = new Set(["--tiers", "--seeds", "--cols", "--jsonl", "--speed"].flatMap(k => { const i = a.indexOf(k); return i >= 0 ? [i, i + 1] : []; }));
  let keys = a.filter((x, i) => !skip.has(i) && !x.startsWith("--")); if (!keys.length) keys = SG.KEYS.filter(k => !/dual|hanging/.test(k));
  const tiers = (opt("--tiers") || "hard,insane").split(","), seeds = +(opt("--seeds") || 6), cols = +(opt("--cols") || 64), out = opt("--jsonl"), speed = opt("--speed");
  if (out) fs.writeFileSync(out, "");
  const rows = []; let done = 0; const total = tiers.length * keys.length * seeds;
  for (const tier of tiers) for (const key of keys) for (let s = 1; s <= seeds; s++) {
    let r; try { r = measure(key, { cols, seed: s * 101, tier, speed, unforced: !a.includes("--no-unforced") }); } catch (e) { r = { key, tier, seed: s * 101, skip: e.message.slice(0, 80) }; }
    rows.push(r); done++; if (out) fs.appendFileSync(out, JSON.stringify(r) + "\n");
    if (!process.stdout.isTTY && out) fs.writeFileSync(out + ".summary", `${done}/${total}\n` + summary(rows).map(x => JSON.stringify(x)).join("\n") + "\n"); }
  for (const s of summary(rows)) console.log(`${s.key.padEnd(12)} ${String(s.mode).padEnd(7)} n ${s.n}  first try ${Math.round(s.first * 100)}%  cps ${s.cps}  tail ${s.tail} s  unforced ${s.unforced}  ` + Object.entries(s.terms).map(([k, v]) => `${k} ${Math.round(v * 100)}%`).join(", "));
}
