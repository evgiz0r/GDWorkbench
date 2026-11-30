// node tools/genscore.js calibrate          -- the reference numbers from the main levels -> knowledge/genscore_ref.json
//      node tools/genscore.js gen <type> [...] [--tier hard] [--seeds 6] [--cols 64]   -- generated pieces scored, a row per seed
//      node tools/genscore.js <level.gdlvl> [...]   -- a finished level's play along its saved route, the same terms
//   -> WHAT A GOOD GENERATION IS, one score every best-of-N uses (Evgeni 2026-11-30: "not that easy to define a "good"
//      generation, but lets have some ideas": a "balanced" spider -- some short some long some middle; not too much on the
//      ground; balanced across all heights; reverse portal / orb / dash = points for interesting; too low cps in some parts =
//      bad; too long without gameplay = bad). typebuild's seed score, towergen's floor pick and autobeat's playScore add it.
//   Terms, each weighted by W (higher total = better; the report lists every term so a pick can be read):
//      mix      ball / spider / swing moves: a mix of short (< 2.5 rows), mid and long (4.5+); 0..10 (flipsizes.js)
//      heights  how evenly the route spends its time over the piece's open rows (normalised entropy); 0..10
//      flat     2 s windows whose height range is under the official p10 for the mode (knowledge/move_study.json yRange)
//      ground   time on the piece's bottom row past the official p90 "grounded" share for the mode
//      interest gravity portals, orbs and dash orbs the route passes (+3 / +2 / +3, capped at 12)
//      lowcps   2 s windows with under 0.4 x the piece's own press rate (or the tier's floor), past the mains' p75 share
//      dead     the longest stretch with no input (press or release) past the mains' p99 gap
//   Reference (calibrate): the 21 mains' human routes in knowledge/mains/routes.json (inputs only, no level data) and
//   move_study.json's official brick numbers; the cloud has both. Exported: score(piece, o), fromSection(map, check, mode,
//   bps), fromRun(samples, ticks, o), fromPath(path, events, o), REF, W. Test: node tests/genscore.js.
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, ".."), REF_FILE = path.join(ROOT, "knowledge", "genscore_ref.json");
const FS = require("./flipsizes.js");
const q = (a, p) => { const s = a.filter(x => x != null && isFinite(x)).sort((x, y) => x - y); return s.length ? s[Math.min(s.length - 1, Math.floor(p * s.length))] : null; };

// weights: one place to tune them (each term already in points)
const W = { mix: 1, heights: 1, flat: 1, ground: 1, interest: 1, lowcps: 1, dead: 1, blockers: 1, release: 1 };
const FLIP = new Set(["ball", "spider", "swing"]);
// the fallback reference (2026-11-30 calibrate) so a session with no knowledge file still scores
let REF = { gapP97: 1.37, gapP99: 1.89, maxGapMed: 2.75, lowShareP75: 0.145, lowShareMed: 0.105,
  yRangeP10: { cube: 2.13, ship: 0.77, ball: 1.79, ufo: 1.61, wave: 2.25, robot: 1.06, spider: 1.86, swing: 1.5 },
  groundP90: { cube: 0.33, ship: 0.1, ball: 0.54, ufo: 0.21, wave: 0.1, robot: 0.48, spider: 0.6, swing: 0.1 } };
try { REF = Object.assign(REF, JSON.parse(fs.readFileSync(REF_FILE, "utf8")).ref); } catch (e) {}

// piece = { mode, secs, rows (band height), open (rows the player can be in), inputs: [t...] every press AND release (s),
//           presses: [t...] (s), path: [[t s, row]], things: {grav, orb, dash}, blockers: n, release: [ms] } ;
//           o = {floor: tier's press/s floor, tier}
function score(pc, o = {}) {
  const parts = {}, notes = [], mode = pc.mode || "cube", ys = pc.path.map(p => p[1]);
  // MIX: a balanced spider / ball / swing, not all one size
  if (FLIP.has(mode) && ys.length > 8) { const m = FS.mix(FS.movesOf(ys));
    if (m.n >= 3) { const lack = ["short", "mid", "long"].reduce((a, k) => a + Math.max(0, 0.2 - m[k]), 0);
      parts.mix = +(10 * (1 - lack / 0.6) - 5).toFixed(1); if (lack > 0.15) notes.push(`moves ${Math.round(m.short * 100)}/${Math.round(m.mid * 100)}/${Math.round(m.long * 100)}% short/mid/long`); } }
  // HEIGHTS: balanced over the rows the piece has room in
  const open = Math.max(2, pc.open || pc.rows || 8), hist = new Array(Math.ceil(open)).fill(0);
  for (const y of ys) hist[Math.max(0, Math.min(hist.length - 1, Math.floor(y)))]++;
  const N = ys.length || 1, ent = -hist.reduce((a, n) => a + (n ? n / N * Math.log(n / N) : 0), 0), even = ent / Math.log(hist.length);
  parts.heights = +(10 * even - 4).toFixed(1); if (even < 0.45) notes.push(`keeps to few heights (${Math.round(even * 100)}% even)`);
  // FLAT: 2 s windows that hardly move
  const p10 = (REF.yRangeP10 || {})[mode] ?? 1.5; let wins = 0, flat = 0;
  if (pc.path.length) { const t1 = pc.path[pc.path.length - 1][0];
    for (let t = pc.path[0][0]; t + 2 <= t1 + 1e-9; t += 0.5) { const w = pc.path.filter(p => p[0] >= t && p[0] < t + 2).map(p => p[1]); if (w.length < 3) continue; wins++; if (Math.max(...w) - Math.min(...w) < p10) flat++; } }
  parts.flat = wins ? +(-10 * flat / wins).toFixed(1) : 0; if (wins && flat / wins > 0.3) notes.push(`${Math.round(flat / wins * 100)}% of 2 s windows flat`);
  // GROUND: too long on the bottom row (spider: the floor alone, its roof time is the other half)
  const base = ys.length ? Math.min(...ys) : 0, gShare = ys.filter(y => y < base + 0.6).length / N, gLim = (REF.groundP90 || {})[mode] ?? 0.33;
  parts.ground = +(-20 * Math.max(0, gShare - gLim)).toFixed(1); if (gShare > gLim + 0.05) notes.push(`${Math.round(gShare * 100)}% on the ground (mains p90 ${Math.round(gLim * 100)}%)`);
  // INTEREST: reverse portals, orbs, dashes on the way
  const th = pc.things || {}; parts.interest = Math.min(12, 3 * (th.grav || 0) + 2 * (th.orb || 0) + 3 * (th.dash || 0));
  // LOW CPS: parts of the piece with too little to do
  const pr = (pc.presses || []).slice().sort((a, b) => a - b), secs = pc.secs || (pc.path.length ? pc.path[pc.path.length - 1][0] - pc.path[0][0] : 0);
  if (secs >= 2 && pr.length) { const rate = Math.max(pr.length / secs, o.floor || 0); let n = 0, lo = 0;
    for (let t = 0; t + 2 <= secs + 1e-9; t += 0.5) { n++; if (pr.filter(x => x >= t && x < t + 2).length / 2 < 0.4 * rate) lo++; }
    const sh = n ? lo / n : 0; parts.lowcps = +(-40 * Math.max(0, sh - REF.lowShareP75)).toFixed(1); if (sh > REF.lowShareP75) notes.push(`${Math.round(sh * 100)}% of 2 s windows with little to press (mains p75 ${Math.round(REF.lowShareP75 * 100)}%)`); }
  // BLOCKERS: hazards put on purpose where a spammed tap or a held press would get through (tools/blockers.js; Evgeni
  // 2026-11-30: "people put a "blocker" to a jump, to avoid just somebody clicking too much. or holding"); 2 a blocker, at most 8
  if (pc.blockers) parts.blockers = Math.min(8, 2 * pc.blockers);
  // RELEASE: presses that must be let go fast (a held press jumps or flips again; Evgeni 2026-11-30: "you click and have to
  // release not to jump again ... from a blue orb ... really really hard"), windows under 200 ms: wanted at hard+ (+2 each,
  // at most 6), kept out of easy / normal (-4 each)
  if (pc.release && pc.release.length) { const n = pc.release.filter(ms => ms < 200).length;
    if (n) parts.release = /^(easy|normal)$/.test(o.tier || "") ? -4 * n : /^(hard|harder|insane|extreme)$/.test(o.tier || "") ? Math.min(6, 2 * n) : 0; }
  // DEAD: the longest stretch with no input at all
  const inp = (pc.inputs || pc.presses || []).slice().sort((a, b) => a - b); let gap = 0;
  for (let i = 1; i < inp.length; i++) gap = Math.max(gap, inp[i] - inp[i - 1]);
  parts.dead = +(-8 * Math.max(0, gap - REF.gapP99)).toFixed(1); if (gap > REF.gapP99) notes.push(`${gap.toFixed(1)} s with no input (mains p99 ${REF.gapP99} s)`);
  let total = 0; for (const k in parts) total += (W[k] ?? 1) * parts[k];
  return { score: +total.toFixed(1), parts, notes, gap: +gap.toFixed(2) };
}
const report = r => `${r.score >= 0 ? "+" : ""}${r.score}  ` + Object.entries(r.parts).map(([k, v]) => `${k} ${v}`).join(", ") + (r.notes.length ? "  | " + r.notes.join("; ") : "");

// a section map + its layoutcheck result (route [[col, row]] every 8 ticks, inputs [[press col, release col]]) -> a piece
function fromSection(map, c, mode, bps, z) {
  const H = map.length, W0 = map[0].length, route = (c && c.route) || [], inputs = (c && c.inputs) || [];
  const path = route.filter(p => p[0] >= 0 && p[0] <= W0).map(p => [p[0] / bps, p[1]]);
  const at = (cc, r) => r < 0 || r >= H || cc < 0 || cc >= W0 ? "." : map[H - 1 - r][cc];
  const near = (cc, r, d) => route.some(p => Math.abs(p[0] - cc - 0.5) < d && Math.abs(p[1] - r) < d + 0.5);
  const things = { grav: 0, orb: 0, dash: 0 }, seenG = new Set();
  for (let r = 0; r < H; r++) for (let cc = 0; cc < W0; cc++) { const ch = at(cc, r);
    if ((ch === "G" || ch === "N") && !seenG.has(cc) && route.some(p => Math.abs(p[0] - cc - 0.5) < 0.8)) { seenG.add(cc); if (route.some(p => Math.abs(p[0] - cc - 0.5) < 0.8 && Math.abs(p[1] - r) < 1.6)) things.grav++; }
    else if ("YBEOF".includes(ch) && near(cc, r, 1.2)) things.orb++;
    else if ("QM".includes(ch) && near(cc, r, 1.2)) things.dash++; }
  const open = [...Array(H).keys()].filter(r => [...map[H - 1 - r]].some(ch => !"#/\\7r".includes(ch))).length;
  return { mode, secs: W0 / bps, rows: H, open, path, presses: inputs.map(x => x[0] / bps), inputs: inputs.flat().map(x => x / bps), things, blockers: z && z.blockers ? z.blockers.length : 0, release: z && z.release ? z.release.filter(r => !r.open).map(r => r.ms) : [] };
}
// a sim run's samples ({t ticks, Y units}) inside a band from `top` (units) + the press ticks -> a piece (towergen floors)
function fromRun(samples, ticks, o) {
  const t0 = o.t0 || 0, path = samples.filter(p => p.t >= t0 && (o.t1 == null || p.t <= o.t1)).map(p => [(p.t - t0) / 240, (p.Y - o.top) / 30 - 0.5]).filter((p, i) => i % 4 === 0);
  const pr = ticks.map(t => (t - t0) / 240);
  return { mode: o.mode || "cube", secs: o.secs || (path.length ? path[path.length - 1][0] : 0), rows: o.rows, open: o.rows, path, presses: pr, inputs: o.inputs || pr, things: o.things || {} };
}
// a whole route: GD.run path (per tick: x, y, mode, grav) + events -> a piece per mode stretch, and the level's numbers
function fromPath(p, events, o = {}) {
  const pieces = []; let a = 0;
  for (let i = 1; i <= p.length; i++) if (i === p.length || p[i].mode !== p[a].mode) {
    if (i - a > 240) { const seg = p.slice(a, i), ys = seg.map(s => s.y / 30), lo = Math.min(...ys), hi = Math.max(...ys);
      const ev = (events || []).filter(e => e.tick >= a && e.tick < i);
      let g = 0; for (let k = 1; k < seg.length; k++) if (seg[k].grav !== seg[k - 1].grav) g++;
      pieces.push({ mode: p[a].mode, secs: (i - a) / 240, rows: Math.max(4, Math.ceil(hi - lo) + 1), open: Math.max(4, Math.ceil(hi - lo) + 1),
        path: seg.filter((_, k) => k % 8 === 0).map((s, k) => [k * 8 / 240, s.y / 30 - lo]),
        presses: ev.filter(e => e.type === "press").map(e => (e.tick - a) / 240), inputs: ev.map(e => (e.tick - a) / 240),
        things: { grav: FLIP.has(p[a].mode) ? 0 : g } }); }
    a = i; }
  return pieces;
}

function calibrate() {
  const R = require(path.join(ROOT, "knowledge", "mains", "routes.json")).levels, G = [], MX = [], LOW = [];
  for (const k in R) { const v = R[k]; if (!v.events || !v.events.length) continue;
    const ts = v.events.map(e => e.tick / 240).sort((a, b) => a - b), pr = v.events.filter(e => e.type === "press").map(e => e.tick / 240);
    const g = []; for (let i = 1; i < ts.length; i++) g.push(ts[i] - ts[i - 1]); const end = ts[ts.length - 1], rate = pr.length / end;
    let lo = 0, n = 0; for (let t = 0; t + 2 <= end; t += 0.5) { n++; if (pr.filter(x => x >= t && x < t + 2).length / 2 < 0.4 * rate) lo++; }
    G.push(...g); MX.push(Math.max(...g)); LOW.push(lo / n); }
  const MS = require(path.join(ROOT, "knowledge", "move_study.json")).modes, yr = {}, gr = {};
  for (const m in MS) { yr[m] = MS[m].official.yRange[0]; gr[m] = m === "spider" ? 0.6 : Math.max(0.1, MS[m].official.grounded[2]); }
  const r2 = v => +v.toFixed(3);
  const ref = { gapP97: r2(q(G, 0.97)), gapP99: r2(q(G, 0.99)), maxGapMed: r2(q(MX, 0.5)), lowShareP75: r2(q(LOW, 0.75)), lowShareMed: r2(q(LOW, 0.5)), yRangeP10: yr, groundP90: gr };
  fs.writeFileSync(REF_FILE, JSON.stringify({ made: new Date().toISOString().slice(0, 10), note: "tools/genscore.js calibrate: the 21 mains' human routes (knowledge/mains/routes.json, inputs only) and move_study.json's official bricks; numbers only", n: MX.length, ref }, null, 1) + "\n");
  return ref;
}

module.exports = { score, report, fromSection, fromRun, fromPath, calibrate, W, get REF() { return REF; } };

if (require.main === module) {
  const argv = process.argv.slice(2), arg = (k, d) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : d; };
  if (argv[0] === "calibrate") { console.log(JSON.stringify(calibrate(), null, 1)); process.exit(0); }
  if (argv[0] === "gen") {
    const SG = require("./sectiongen.js"), LC = require("./layoutcheck.js"), tier = arg("--tier", "hard"), n = +arg("--seeds", 6), cols = +arg("--cols", 64);
    const types = argv.slice(1).filter((x, i, a) => !x.startsWith("--") && !(a[i - 1] || "").startsWith("--"));
    for (const t of types) for (let s = 1; s <= n; s++) { let z = null; try { z = SG.make(t, { seed: s, tier, cols }); } catch (e) {}
      if (!z || !z.map) { console.log(`${t} seed ${s}: no piece`); continue; }
      const c = LC.check(z); if (!c.ok) { console.log(`${t} seed ${s}: no solve`); continue; }
      console.log(`${t} seed ${s}: ${report(score(fromSection(z.map, c, z.mode, 10.386)))}`); }
    process.exit(0); }
  const { GD, readGdlvl } = require("./io.js"), GR = require("./gravrepeat.js");
  for (const f of argv.filter(x => !x.startsWith("--"))) { try {
    const L = readGdlvl(f), w = GD.makeWorld(L.level.objects, L.level.header); let ev = null;
    try { const S = require("./solutions.js").get(L.levelStr, true); if (S && S.events) ev = S.events; } catch (e) {}
    if (!ev) { try { global.window = global.window || {}; if (!window.GD_LEVELS) require("../viewer/levels.js"); const e = (window.GD_LEVELS || []).find(l => l.file && f.replace(/\\/g, "/").endsWith(l.file)); if (e && e.solution) ev = e.solution.events; } catch (e) {} }
    if (!ev) ev = GR.routeOf(f); if (!ev) { console.log(`${path.basename(f)}: no route`); continue; }
    const r = GD.run(w, ev), ps = fromPath(r.path, ev);
    console.log(path.basename(f)); for (const pc of ps) console.log(`  ${pc.mode.padEnd(7)} ${pc.secs.toFixed(1).padStart(5)} s  ${report(score(pc))}`);
  } catch (e) { console.log(`${f}: ${e.message}`); } }
}
