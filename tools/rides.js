#!/usr/bin/env node
// Usage: node tools/rides.js gen [type ...] [--tiers normal,harder,insane] [--seeds 3] [--cols 64] [--max 3] [--out f.jsonl]
//        node tools/rides.js map <type> <seed> [--tier harder]   -- one piece: its map with the rides marked
// RIDES: a flying player sliding along a bare floor or roof (Evgeni 2026-12-03 on layout lab 1, flying on the grounds:
// "[no] roof or floor riding for now. Always a structure blocking"; GENERATOR_ISSUES g076; the older rule "no naked roofs /
// floors"). A ship / wave / swing / ufo whose centre sits on a block or slope surface (its edge within EPS of it) column after
// column rides it: nothing to fly. BARE: a ride of 2+ columns on GD's own ground under the map or the band's invisible roof
// over it (no structure at all; his mark at row 9.4 of a 10-row ship piece was one). A ride on a structure longer than --max columns (default 3, ~0.3 s) is counted (allowed: Evgeni 2026-12-03, "if we gonna ride on the roof, or ground ... there is one"); only BARE fails; the piece's rideShare is the
// share of its flying columns on a surface. Measured on the planned presses replayed in the real physics (lib/planreplay.js),
// the first 2 columns (the run-up) and the last 2 (the way out) left out. One line per type x tier to --out (default local/rides/results.jsonl) as it goes.
// Exported: ridesOf(map, path, o) -> {rides: [{c0, c1, side}], longest, share}; measure(type, {tier, seeds, cols, max}).
"use strict";
const fs = require("fs"), path = require("path");
const FLY = new Set(["ship", "wave", "swing", "ufo", "fly", "bird"]);
// the measure itself lives in tools/sectiongen.js (ridesOf), so the generator covers rides as it builds (coverRides) and the page has it
const ridesOf = (...a) => require("./sectiongen.js").ridesOf(...a);
function quiet(f) { const l = console.log; console.log = () => {}; try { return f(); } catch (e) { return null; } finally { console.log = l; } }
function piece(type, seed, o = {}) {
  const SG = require("./sectiongen.js"), PR = require("../lib/planreplay.js"), SJ = require("../lib/scenejoin.js"), GD = require("./io.js").GD || require("../lib/physics.js");
  const z = quiet(() => SG.make(type, { seed, tier: o.tier || "harder", cols: o.cols || 64 })); if (!z || !z.map) return null;
  if (!FLY.has(z.mode)) return { z, fly: false };
  const r = quiet(() => PR.replay(z, { GD, SJ })); if (!r || !r.path) return { z, fly: true, dead: true };
  return { z, fly: true, r, q: ridesOf(z.map, r.path, Object.assign({ mode: z.mode }, o)) };
}
function measure(type, o = {}) {
  const per = [];
  for (let s = 1; s <= (o.seeds || 3); s++) { const p = piece(type, s, o); if (!p) continue; if (!p.fly) return { type, tier: o.tier, fly: false }; if (p.q) per.push(p.q); }
  const n = per.length, withRide = per.filter(q => q.rides.length).length;
  return { type, tier: o.tier, fly: true, pieces: n, withRide, rides: per.reduce((a, q) => a + q.rides.length, 0), bare: per.reduce((a, q) => a + q.bare, 0), withBare: per.filter(q => q.bare).length, longest: per.reduce((a, q) => Math.max(a, q.longest), 0),
    share: n ? +(per.reduce((a, q) => a + q.share, 0) / n).toFixed(2) : null, verdict: !n ? "?" : per.some(q => q.bare) ? "BARE" : "ok" };
}
module.exports = { ridesOf, measure, piece, FLY };
if (require.main === module) {
  const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : d; };
  const pos = a.filter((x, i) => !x.startsWith("--") && !(a[i - 1] || "").startsWith("--")), cmd = pos.shift();
  if (cmd === "map") { const p = piece(pos[0], +pos[1], { tier: opt("--tier", "harder"), max: +opt("--max", 3) });
    if (!p || !p.q) { console.log("no flying piece"); process.exit(1); }
    const H = p.z.map.length, m = p.z.map.map(l => [...l]);
    for (const q of p.q.rides) for (let c = q.c0; c <= q.c1; c++) for (const [x, y] of p.r.path) if (Math.round(x) === c) { const i = H - 1 - Math.round(y); if (m[i] && m[i][c] === ".") m[i][c] = q.side.endsWith("floor") ? "_" : "~"; }
    console.log(m.map(l => l.join("")).join("\n")); console.log(JSON.stringify(p.q)); process.exit(0); }
  const SG = require("./sectiongen.js"), list = pos.length ? pos : Object.keys(SG.GEN).filter(k => k !== "dual"), tiers = opt("--tiers", "normal,harder,insane").split(",");
  const out = opt("--out", path.join(__dirname, "..", "local", "rides", "results.jsonl")); fs.mkdirSync(path.dirname(out), { recursive: true });
  let done = 0, bad = 0; const skip = new Set();
  for (const tier of tiers) for (const type of list) { if (skip.has(type)) continue;
    const r = measure(type, { tier, seeds: +opt("--seeds", 3), cols: +opt("--cols", 64), max: +opt("--max", 3) }); done++;
    if (!r.fly) { skip.add(type); continue; }
    fs.appendFileSync(out, JSON.stringify(Object.assign({ at: new Date().toISOString() }, r)) + "\n"); if (r.verdict === "BARE") bad++;
    console.log(`${tier.padEnd(7)} ${type.padEnd(13)} rides ${r.rides} in ${r.pieces} pieces (with one: ${r.withRide}; on GD's ground / the bare band roof: ${r.bare} in ${r.withBare} pieces)  longest ${r.longest} cols  on a surface ${Math.round((r.share || 0) * 100)}%  ${r.verdict}   so far not ok ${bad}`); }
}
