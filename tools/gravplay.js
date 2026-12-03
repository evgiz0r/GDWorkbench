#!/usr/bin/env node
// Usage: node tools/gravplay.js [type ...] [--tiers normal,hard,harder,insane,extreme] [--seeds 3] [--cols 64] [--out f.jsonl]
// GRAVITY PLAY BY TIER (Evgeni 2026-12-03: "For harder and higher we would want some kind of gravity play almost every section and
// as difficulty increases more changes of those until they are must in long insane+ sections; in normal very minimal gravity
// (portal, blue orb)"; GENERATOR_ISSUES g075): each generated section type at each tier, the gravity changes it puts in the
// player's way -- yellow gravity portals (11), blue / green orbs (84 / 1022), blue pads (67) -- per piece and per 10 s, against
// the tier's target (GRAV_TARGET: changes per 10 s, min and max). Ball / spider / swing flip by themselves: their own flips are not
// counted, only the objects. One line per type x tier to --out (default local/gravplay/results.jsonl) as it goes.
// Exported: count(map) -> gravity objects in a section map; TARGET; measure(type, {tier, seeds, cols}).
"use strict";
const fs = require("fs"), path = require("path");
const GRAV_IDS = new Set([11, 10, 84, 1022, 67]);   // a portal wall counts once (sampleOf merges a column); the normal portal (10) after an upside-down one is a change too
// changes per 10 s of a section, by tier: [min, max]. normal: at most a rare one; harder: most sections have one; insane+: several
const TARGET = { easy: [0, 0.5], normal: [0, 1], hard: [0.5, 2], harder: [1, 3.5], insane: [1.5, 4], extreme: [2, 5] };
const COLS_PER_SEC = 10.386;
function count(map) { const DT = require("./designthemes.js"); return DT.sampleOf(map).filter(q => GRAV_IDS.has(q[0])).length; }
function measure(type, o = {}) {
  const SG = require("./sectiongen.js"), tier = o.tier || "harder", per = [];
  for (let s = 1; s <= (o.seeds || 3); s++) {
    let z; const log = console.log; console.log = () => {}; try { z = SG.make(type, { seed: s, tier, cols: o.cols || 64 }); } catch (e) { z = null; } finally { console.log = log; }
    if (!z || !z.map) continue; const secs = z.map[0].length / COLS_PER_SEC / (+z.speed || 1); per.push({ n: count(z.map), secs }); }
  const n = per.reduce((a, b) => a + b.n, 0), secs = per.reduce((a, b) => a + b.secs, 0), with1 = per.filter(p => p.n > 0).length;
  const rate = secs ? +(n * 10 / secs).toFixed(2) : null, [lo, hi] = TARGET[tier] || [0, 9];
  return { type, tier, pieces: per.length, changes: n, withAny: per.length ? +(with1 / per.length).toFixed(2) : null, per10s: rate, target: [lo, hi], verdict: rate == null ? "?" : rate < lo ? "FEW" : rate > hi ? "MANY" : "ok" };
}
module.exports = { count, measure, TARGET, GRAV_IDS };
if (require.main === module) {
  const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : d; };
  const SG = require("./sectiongen.js"), types = a.filter((x, i) => !x.startsWith("--") && !(a[i - 1] || "").startsWith("--"));
  const list = types.length ? types : Object.keys(SG.GEN).filter(k => k !== "dual"), tiers = opt("--tiers", "normal,harder,insane").split(",");
  const out = opt("--out", path.join(__dirname, "..", "local", "gravplay", "results.jsonl")); fs.mkdirSync(path.dirname(out), { recursive: true });
  let done = 0; const N = list.length * tiers.length, few = {};
  for (const tier of tiers) for (const type of list) { const r = measure(type, { tier, seeds: +opt("--seeds", 3), cols: +opt("--cols", 64) }); done++;
    fs.appendFileSync(out, JSON.stringify(Object.assign({ at: new Date().toISOString() }, r)) + "\n"); if (r.verdict !== "ok") few[r.verdict] = (few[r.verdict] || 0) + 1;
    console.log(`${String(done).padStart(3)}/${N} ${tier.padEnd(7)} ${type.padEnd(13)} gravity ${r.changes} in ${r.pieces} pieces (any: ${Math.round((r.withAny || 0) * 100)}%)  ${r.per10s}/10 s  target ${r.target.join("-")}  ${r.verdict}   so far ${JSON.stringify(few)}`); }
}
