// node tools/tiercalib.js sweep [--seeds 2] [--shard i/n] [--out dir]   |   node tools/tiercalib.js fit [--out dir] [--write]
//   -> THE TIER SETS THE DIFFICULTY, IN EVERY MODE (Evgeni 2026-12-04, "for all modes", after tools/layoutstats.js found only 23%
//      of generated sections on the tier asked, the mode deciding more than the tier: easy ball / spider / ufo pieces played
//      Harder to Demon). sectiongen's numeric tier d (0 easy .. 1.4 extreme) means a different difficulty in each type, and
//      TYPE_EASE was a guess per type. Here it is measured:
//   sweep: every type layoutstats makes (cube-ud as its own key) at numeric tiers D_GRID (-1 .. 1.6; --d a,b sweeps only those), --seeds each, made with typebuild's knobs for the nearest tier, measured as layoutstats does (difficulty
//      v2 cost a second on the section's own level -> the score an 85 s level of it gets). One line a section to
//      <out>/sweep.jsonl as it goes (peek at any time).
//   fit: per key, score against d (log, made monotone), and for each tier the d that lands its score in the middle of the
//      tier's v2 band (lib/difficulty.js V2.CUTS) -> knowledge/tier_calib.json with --write. sectiongen.make uses it for a
//      tier given by name (opts.calib === false = the raw TIERS value).
//   --scale peak | blend: fit against the mains' hardest 5 s per label instead of the 85 s level scale (see SCALE below).
//   --types stepcube,stepball: sweep only those types. --window: with the timing knob on (as typebuild's chosen seed gets it).
//   Default out local/tiercalib/.
if (require.main === module && process.argv[2] === "sweep") require("./heavy.js").claim();   // fit is light
"use strict";
const fs = require("fs"), path = require("path");
const arg = (k, d) => { const i = process.argv.indexOf("--" + k); return i >= 0 ? process.argv[i + 1] : d; };
const ROOT = path.join(__dirname, ".."), OUT = path.resolve(arg("out", path.join(ROOT, "local", "tiercalib"))), SW = path.join(OUT, "sweep.jsonl");
// 0 .. 1.6: below 0 the generators extrapolate and break (2026-12-04 first sweep: a ship at -1 scored Demon -- slides, sunk
// corridors -- and no type got reliably easier), so a type too hard at 0 stays at 0 (its generator must get easier itself)
// UNDER 0 SINCE 2026-12-05: sectiongen's ctx no longer extrapolates there; a tier under 0 is the tier-0 piece with more room and
// a calmer pace (the easy floor, GENERATOR_ISSUES "The easy end"), so -0.5 and -1 are on the grid
const D_GRID = [-1, -0.5, 0, 0.35, 0.7, 1, 1.3, 1.6], SWEEP_D = (arg("d", "") || "").split(",").filter(Boolean).map(Number);
const TIERS = { easy: 0, normal: 0.35, hard: 0.7, harder: 1, insane: 1.2, extreme: 1.4 }, NAMES = Object.keys(TIERS);
// the score each tier aims at: the geometric middle of its v2 band (lib/difficulty.js CUTS; Easy 0.6 x its cut, Demon 1.47 x its floor)
const CUT = require("../lib/difficulty.js").DIFF_V2.CUTS.map(c => c[0]), mid = i => Math.sqrt(CUT[i - 1] * CUT[i]);
const TARGET = { easy: 0.6 * CUT[0], normal: mid(1), hard: mid(2), harder: mid(3), insane: mid(4), extreme: 1.47 * CUT[4] };
const REF = 85;
// --scale peak (2026-12-04, the ship / ufo study, tools/flystudy.js): the 85 s level scale charges every flown second (a ship
// in a 7-row corridor, cost 0.007 a second, reads Hard as a level), so it pushed ship / ufo to numeric tier 0 for easy-hard
// (one and the same piece) and to 0.1-0.7 for insane / extreme (a ufo asked Insane solved Normal). The peak scale puts a
// section beside the mains' hardest 5 s of each label (knowledge/mains/hard.json, tools/layoutstats.js peakCuts): a typebuild
// level is sections back to back, so its hard parts are its sections. Target per tier = the median of those windows (cost a
// second) for its label; extreme = Demon.
const SCALE = arg("scale", "level");
// --scale blend: the geometric middle of the two (a section is neither a whole level's average nor its single hardest window)
// The targets in use stay (knowledge/tier_calib.json, tools/layoutstats.js blendTargets) unless --retarget asks for new ones; then
// tools/flyphrases.js COST has to follow (tests/tierfit.js says so)
function targets() { const now = require("../knowledge/tier_calib.json"); if (now.scale === SCALE && now.target && !process.argv.includes("--retarget")) return now.target;
  if (SCALE === "level") return TARGET; const P = peakTargets(); if (SCALE === "peak") return P;
  const t = {}; for (const n of NAMES) t[n] = Math.sqrt(TARGET[n] * P[n]); return t; }
function peakTargets() { const j = require("../knowledge/mains/hard.json").levels, by = {}, LBL = { easy: "Easy", normal: "Normal", hard: "Hard", harder: "Harder", insane: "Insane", extreme: "Demon" };
  for (const L of Object.values(j)) { const h = (L.sections || []).map(q => q.cost / ((q.to - q.from) || 5)); if (h.length) (by[L.label] = by[L.label] || []).push(Math.max(...h)); }
  const med = a => { const b = a.slice().sort((x, y) => x - y); return b.length ? b[b.length >> 1] : null; }, t = {};
  for (const n of NAMES) t[n] = med(by[LBL[n]] || []) * REF;   // in the sweep's score units (rate x REF)
  return t; }
const nearest = d => NAMES.reduce((b, n) => Math.abs(TIERS[n] - d) < Math.abs(TIERS[b] - d) ? n : b, "easy");
function keys() { const LS = require("./layoutstats.js"), out = [];
  for (const [mode, types] of LS.MODES) for (const type of types) out.push({ key: type + (mode === "cube-ud" ? ":ud" : ""), type, mode });
  // the click-by-click types (tools/stepgen.js, 2026-12-09) are not in layoutstats' mix yet: calibrated here all the same
  for (const [type, mode] of [...STEP, ...FLY]) out.push({ key: type, type, mode });
  const only = (arg("types", "") || "").split(",").filter(Boolean);   // --types a,b: sweep only those (fit keeps the rest from the committed file)
  return only.length && process.argv[2] === "sweep" ? out.filter(k => only.includes(k.type)) : out; }
const STEP = [["stepcube", "cube"], ["stepball", "ball"], ["stepspider", "spider"], ["steprobot", "robot"]];
// the flown-first types (tools/smoothship.js, smoothfly.js, wavemotif.js; g153, 2026-12-23)
const FLY = [["smoothship", "ship"], ["smoothswing", "swing"], ["motifwave", "wave"]];
function sweep() { const LS = require("./layoutstats.js"), seeds = +arg("seeds", 2), [si, sn] = arg("shard", "0/1").split("/").map(Number);
  fs.mkdirSync(OUT, { recursive: true }); const done = new Set(fs.existsSync(SW) ? fs.readFileSync(SW, "utf8").split("\n").filter(Boolean).map(l => { const j = JSON.parse(l); return j.key + "|" + j.d + "|" + j.seed; }) : []);
  let n = 0; const K = keys();
  for (let s = 1; s <= seeds; s++) for (const d of (SWEEP_D.length ? SWEEP_D : D_GRID)) for (const k of K) { const seed = 500 + s * 37;   // broad first: every key at every d, then the next seed
    if ((n++ % sn) !== si || done.has(k.key + "|" + d + "|" + seed)) continue;
    const t0 = Date.now(); let row; try { row = LS.section(k.type, k.mode, nearest(d), seed, { cols: 72, tierNum: d, ...(process.argv.includes("--window") ? { window: true } : {}) }).row; } catch (e) { row = { err: String(e.message).slice(0, 80) }; }
    const line = { key: k.key, type: k.type, mode: k.mode, d, seed, rate: row.rate ?? null, score: row.rate != null ? +(row.rate * REF).toFixed(3) : null, dies: !!row.dies, err: row.err || row.measureErr || null, flags: row.flags, ips: row.st && row.st.ips, ms: Date.now() - t0 };
    fs.appendFileSync(SW, JSON.stringify(line) + "\n"); console.log(k.key, d, line.score, line.ms + " ms"); } }
// isotonic (pool adjacent violators) on log score: the closest non-decreasing curve (a running max let one wild seed set
// every point after it: the ship's 13.5 at one draw)
function iso(pts) { const b = pts.map(p => ({ v: Math.log(p[1]), n: 1, k: 1 }));
  for (let i = 0; i < b.length - 1;) { if (b[i].v > b[i + 1].v) { const m = { v: (b[i].v * b[i].n + b[i + 1].v * b[i + 1].n) / (b[i].n + b[i + 1].n), n: b[i].n + b[i + 1].n, k: b[i].k + b[i + 1].k }; b.splice(i, 2, m); if (i) i--; } else i++; }
  let j = 0; for (const q of b) for (let t = 0; t < q.k; t++) pts[j++][1] = Math.exp(q.v); return pts; }
// per key: median score at each d, made non-decreasing in d (isotonic), then for each tier the d whose
// log score is the tier's target, by straight lines between grid points (clamped to the grid's ends)
function fit() { const rows = (fs.existsSync(SW) ? fs.readFileSync(SW, "utf8") : "").split("\n").filter(Boolean).map(l => JSON.parse(l)).filter(r => r.score != null && !r.dies && D_GRID.includes(r.d)), out = {};
  const med = a => { const b = a.slice().sort((x, y) => x - y); return b.length ? b[b.length >> 1] : null; };
  // a grid point with no sweep rows here keeps the score the committed fit measured (a sweep of new points only: --d -1,-0.5)
  const old = (() => { try { return JSON.parse(fs.readFileSync(path.join(ROOT, "knowledge", "tier_calib.json"), "utf8")).types || {}; } catch (e) { return {}; } })();
  const was = (key, d) => { const p = ((old[key] || {}).scores || []).find(q => q[0] === d); return p ? p[1] : null; };
  for (const k of keys()) { const pts = D_GRID.map(d => { const v = med(rows.filter(r => r.key === k.key && r.d === d).map(r => Math.max(0.01, r.score))); return [d, v != null ? v : was(k.key, d)]; }).filter(p => p[1] != null);
    // a point under 0 counts only while it is easier than the point above it: a type the easy floor does not move (the robot:
    // no room / pace knob) or makes harder (the ship at -1: wider bands, longer legs) keeps its floor at the lowest point that helped
    while (pts.length > 1 && pts[0][0] < 0 && pts[0][1] >= pts[1][1] * 0.85) pts.shift();   // 15% easier at least: a seed or two of noise is not a floor
    if (pts.length < 3) continue; iso(pts);
    const TG = targets();
    const m = {}; for (const t of NAMES) { const y = Math.log(TG[t]); let d = null;
      if (y <= Math.log(pts[0][1])) d = pts[0][0];   // easier than its easiest point: the floor of the grid
      else if (y >= Math.log(pts[pts.length - 1][1])) d = pts[pts.length - 1][0];
      else for (let i = 1; i < pts.length; i++) { const a = Math.log(pts[i - 1][1]), b = Math.log(pts[i][1]); if (y >= a && y <= b) { d = b > a ? pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * (y - a) / (b - a) : pts[i - 1][0]; break; } }
      if (d == null) d = pts.reduce((b, p) => Math.abs(Math.log(p[1]) - y) < Math.abs(Math.log(b[1]) - y) ? p : b)[0];
      m[t] = +d.toFixed(2); }
    out[k.key] = { tiers: m, scores: pts.map(([d, sc]) => [d, +sc.toFixed(3)]) }; }
  const doc = { note: SCALE !== "level" ? "tools/tiercalib.js fit --scale " + SCALE + ": sectiongen numeric tier per type and tier name, so each tier's sections cost what the mains' hardest 5 s of that label cost (score = cost a second x 85)" : "tools/tiercalib.js fit: sectiongen numeric tier per type and tier name, so each tier's sections score in the middle of its difficulty v2 band (85 s level scale)", at: new Date().toISOString().slice(0, 10), scale: SCALE, target: targets(), grid: D_GRID, types: out };
  if (process.argv.includes("--write")) { fs.writeFileSync(path.join(ROOT, "knowledge", "tier_calib.json"), JSON.stringify(doc, null, 1) + "\n"); console.log("wrote knowledge/tier_calib.json"); }
  for (const [k, v] of Object.entries(out)) console.log(k.padEnd(16), NAMES.map(t => t + " " + v.tiers[t]).join("  "), " | ", v.scores.map(p => p.join(":")).join(" "));
  return doc; }
module.exports = { TARGET, D_GRID, fit };
if (require.main === module) { const cmd = process.argv[2]; if (cmd === "sweep") sweep(); else if (cmd === "fit") fit(); else console.log("usage: node tools/tiercalib.js sweep | fit [--write]"); }
