// node tools/layoutstats.js [--bpm B] [--doors off] [--runs 4] [--tiers easy,normal,...] [--cols 72] [--pieces 3] [--shard i/n] [--out dir] [--mirror dir: a copy of summary.md after each run] [--summary]
//   -> HOW GOOD ARE TODAY'S GENERATED LAYOUTS, AND DO THEY HIT THE DIFFICULTY ASKED (Evgeni 2026-12-04: "whats the quality of
//      the current layouts? and how much the difficulty matches per request? how many reverse/orbs ... some experiment on not
//      that small layouts (besides the empty ones like entrance and hanging)").
//   Each RUN is a short level of --pieces sections (--cols each, ~7 s at 1x), made the way typebuild makes them for a requested
//   tier (its per-type tier map, blockers, quick flips, orb rate and kinds, release windows, upside down on every 2nd flying
//   section from hard up) and joined by lib/combo.js (the layout lab's joins, a join fix where a plan dies in a join). The modes
//   go round robin so every mode meets every tier; entrance / hanging (near-empty pieces) are left out. Per section:
//     gencheck.checkPiece flags (dies, unforced, empty, bareride, cliff, pass, ...), inputs / s, longest no-click gap,
//     orbs by colour, pads, gravity portals, unforced orbs (an unforced press on an orb's column), free clicks (open windows),
//     upside-down share outside ball / spider / swing, the difficulty v2 cost a second -> the label an 85 s level at that rate
//     gets (the mains' median length; lib/difficulty.js CUTS);
//   per run: clears with its plan (+ join fix), skippable presses, the fixers' finders (tools/needs.js: dead ends, slides,
//     floating spikes, confusing drops ...), no-click time across joins, the whole run's label.
//   Streams one line a run to <out>/results.jsonl and rewrites <out>/summary.md (done / total, the confusion table, quality
//   and counts per tier and mode) as it goes; --summary only rewrites it. Default out local/layoutstats/.
//   Also per section (2026-12-08, Evgeni: "geenration time, cps and matching to beats"): genMs = sectiongen.make's own time
//   (door search included), and the planned presses against a half-beat grid at --bpm (default grid 140 when the pieces are
//   made with no tempo, as a chance baseline): onHalf / onBeat = share of press starts within BEAT_TOL s of a half beat / beat.
//   --bpm B makes the pieces with that tempo (sectiongen bpm: presses snapped to half beats), as a song-built level does.
//   Exported: run(tier, idx, o), summary(rows), labelOfRate(rate).
if (require.main === module) require("./heavy.js").claim();
"use strict";
const fs = require("fs"), path = require("path");
const arg = (k, d) => { const i = process.argv.indexOf("--" + k); return i >= 0 ? process.argv[i + 1] : d; };
const ROOT = path.join(__dirname, "..");
const quiet = f => { const l = console.log, w = console.warn; console.log = console.warn = () => {}; try { return f(); } finally { console.log = l; console.warn = w; } };
const med = a => { const b = a.filter(x => x != null && isFinite(x)).sort((x, y) => x - y); return b.length ? b[b.length >> 1] : null; };

// typebuild's knobs (tools/typebuild.js: BLOCK_SHARE, QUICK_FLIP, ORB_RATE / ORB_KINDS_T, the per-type tier map)
const BLOCK_SHARE = { easy: 0, normal: 0.15, hard: 0.3, harder: 0.45, insane: 0.6, extreme: 0.7 };
const QUICK_FLIP = { hard: 0.25, harder: 0.45, insane: 0.6, extreme: 0.75 };
const ORB_RATE = { easy: 0.2, normal: 0.3, hard: 0.45, harder: 0.55, insane: 0.6, extreme: 0.6 }, ORB_KINDS_T = t => t === "easy" ? ["Y"] : ["Y", "B"];
const DOWN = { easy: "easy", normal: "easy", hard: "normal", harder: "hard", extreme: "harder", insane: "harder" }, TYPE_EASE = { "my-mwz1637w": 1 };
const { WAVE_TIER } = require("./partpace.js"), SHIP_TIER = { extreme: "insane" };
const TIERS = ["easy", "normal", "hard", "harder", "insane", "extreme"], LABEL = { easy: "Easy", normal: "Normal", hard: "Hard", harder: "Harder", insane: "Insane", extreme: "Demon" };
const LABELS = ["Easy", "Normal", "Hard", "Harder", "Insane", "Demon"];
// modes and the types typebuild picks for them (TYPES), minus entrance / hanging
const MODES = [["cube", ["opencube", "closecube", "staircase", "my-mwz1637w", "my-mwz2haf0"]], ["ship", ["fly", "my-mwz1s7po"]], ["ball", ["ball", "my-mwz8kaem"]],
  ["wave", ["wave"]], ["robot", ["my-mwzejbmf"]], ["ufo", ["flappy"]], ["spider", ["my-mwz7nxue"]], ["cube-ud", ["closecube", "my-mwz1637w"]], ["swing", ["my-mwz1890c"]]];
const FLYING = new Set(["ship", "wave", "ufo"]), REV_FREE = new Set(["ball", "spider", "swing"]);
const COLS_PER_SEC = 311.58 / 30, BEAT_TOL = 0.035, BASE_BPM = 140;
// the planned presses (columns, before any trim) against a half-beat grid from column 0, as sectiongen ctx lays it
function beatsOf(presses, bpm) { const hb = COLS_PER_SEC * 60 / bpm / 2, tol = BEAT_TOL * COLS_PER_SEC, st = (presses || []).map(q => Array.isArray(q) ? q[0] : q).filter(c => isFinite(c));
  if (!st.length) return null; const off = (c, p) => { const r = ((c % p) + p) % p; return Math.min(r, p - r); };
  return { n: st.length, onHalf: +(st.filter(c => off(c, hb) <= tol).length / st.length).toFixed(3), onBeat: +(st.filter(c => off(c, 2 * hb) <= tol).length / st.length).toFixed(3), chance: +(2 * tol / hb).toFixed(3) }; }
const REF_SECS = 85;   // the mains' median length (knowledge/mains/hard.json): a section's cost a second x 85 s -> the label
// the PEAK scale: the mains' hardest 5 s (knowledge/mains/hard.json), per label the median of each main's hardest window; cuts at
// the geometric middle between neighbouring labels. A section is all gameplay (no rests), so it is also put beside the hard parts
// of a main of each label, not only its average.
let PEAK = null;
function peakCuts() { if (PEAK) return PEAK; const j = require("../knowledge/mains/hard.json").levels, by = {};
  for (const L of Object.values(j)) { const h = (L.sections || []).map(q => q.cost / ((q.to - q.from) || 5)); if (h.length) (by[L.label] = by[L.label] || []).push(Math.max(...h)); }
  const m = LABELS.map(l => med(by[l] || [])); PEAK = [];
  for (let i = 0; i + 1 < LABELS.length; i++) if (m[i] != null && m[i + 1] != null) PEAK.push([Math.sqrt(m[i] * m[i + 1]), LABELS[i]]);
  return PEAK; }
function peakLabel(rate) { for (const [c, l] of peakCuts()) if (rate < c) return l; return "Demon"; }
// the BLEND scale: what a second of a section of each tier costs (x 85 s), a section getting the label whose target is nearest in
// log. The targets are the ones the generators were set to (knowledge/tier_calib.json `target`, his pick of 2026-12-04, last fitted
// 12-10), not worked out again from the main levels: a better reading of the mains' own difficulty moves their labels, and must not
// quietly change what "Hard" asks of every generator (2026-12-24: it would have asked Easy to be a third easier overnight).
// `tools/tiercalib.js fit --retarget` sets new ones on purpose
let BLEND = null;
function blendTargets() { if (BLEND) return BLEND; const T = require("../knowledge/tier_calib.json").target;
  BLEND = LABELS.map(l => [T[l === "Demon" ? "extreme" : l.toLowerCase()], l]); return BLEND; }
function blendLabel(rate) { const v = Math.log(Math.max(1e-4, rate * REF_SECS)); return blendTargets().reduce((b, t) => Math.abs(Math.log(t[0]) - v) < Math.abs(Math.log(b[0]) - v) ? t : b)[1]; }
// how far a checked piece (layoutcheck's c, secs long) is from the tier asked, on that scale: { x: got / target, label }. NOT
// c.label: that reads a 5-7 s piece as a whole level, so a piece right on its tier came out one or two tiers under it and typebuild
// threw it away as "too easy" (2026-12-24)
function tierOff(c, tier, secs) { const cost = c && (c.cost != null ? c.cost : c.log), T = blendTargets().find(t => t[1].toLowerCase() === String(tier).toLowerCase());
  if (cost == null || !T || !(secs > 0)) return null;
  const rate = cost / secs; return { x: Math.max(1e-3, rate * REF_SECS / T[0]), label: blendLabel(rate) }; }
function labelOfRate(rate) { const GD = require("./io.js").GD; Object.assign(GD, require("../lib/difficulty.js")); return GD.difficultyLabel(rate * REF_SECS); }
// objects by kind (tools/designthemes.js sampleOf ids)
const ORB = { 36: "yellow", 84: "blue", 1022: "green", 1333: "red", 1330: "black", 1704: "dash green", 1751: "dash pink" }, PAD = { 35: "yellow", 67: "blue", 1332: "red" };

function genTier(type, mode, tier, ud) {
  let g = type === "wave" ? (WAVE_TIER[tier] || tier) : TYPE_EASE[type] ? (DOWN[tier] || tier) : mode === "ship" ? (SHIP_TIER[tier] || tier) : tier;
  if (ud && !REV_FREE.has(mode)) g = DOWN[g] || g;   // typebuild: a section upside down outside the click-flip modes, one tier down
  return g;
}
function countsOf(map) { const DT = require("./designthemes.js"), S = DT.sampleOf(map), o = { orbs: {}, pads: {}, grav: 0, orbCols: [] };
  for (const q of S) { const id = q[0];
    if (ORB[id]) { o.orbs[ORB[id]] = (o.orbs[ORB[id]] || 0) + 1; o.orbCols.push(q[1]); }
    else if (PAD[id]) o.pads[PAD[id]] = (o.pads[PAD[id]] || 0) + 1;
    else if (id === 10 || id === 11) o.grav++; }
  return o; }

// one section: made as typebuild would, checked alone
// a click-by-click cube / robot runs at its tier's speed, as typebuild gives its section (tools/stepgen.js tierSpeed)
const STEP_SP = (type, m, tier) => /^step/.test(type) ? require("./stepgen.js").tierSpeed(m, tier) : null;
// what a build asks the generator for (also tools/genfirst.js: without the tier's orbs, blockers and flips a Normal cube read four times
// easier than the one a build gets, 2026-12-24)
const SPEED_X = { "0.5x": 0.807, "1x": 1, "2x": 1.243, "3x": 1.502, "4x": 1.849 };
function genOpts(type, mode, tier, seed, o) { const SG = require("./sectiongen.js");
  const ud = mode === "cube-ud" || (o.ud && FLYING.has(mode)), gt0 = genTier(type, mode, tier, ud), m = mode === "cube-ud" ? "cube" : mode;
  // a measured tier (tools/tiercalib.js): the numeric tier for the tier ASKED; o.calib === false = the old downshifts
  const cd = o.tierNum == null && o.calib !== false ? SG.calibTier(type, tier, mode === "cube-ud") : null, gt = gt0;   // the knobs (orbs, blockers, quick flips) stay the tier's: orbs and gravity by tier are rules of their own (2026-12-04: the calibrated tier's knobs halved the orbs)
  // o.tierNum (tools/tiercalib.js): the generator's numeric tier as given (no calibration, no ease), the knobs still by `tier`
  const gopts = { cols: o.cols, seed, ...(o.design ? { design: o.design } : {}), tier: o.tierNum != null ? o.tierNum : cd != null ? cd : gt, ...(o.tierNum != null || cd != null ? { ease: false, calib: false } : {}), ud, ...(ud && m === "ufo" ? { reverse: true } : {}), ...(o.speedName ? { speedName: o.speedName, speed: SPEED_X[o.speedName] } : STEP_SP(type, m, tier) ? { speedName: STEP_SP(type, m, tier) } : { speed: 1 }), window: o.window ?? false, blockers: BLOCK_SHARE[gt] ?? 0,
    quickFlip: QUICK_FLIP[gt] ?? 0, orbs: ORB_RATE[gt] ?? 0.3, orbKinds: ORB_KINDS_T(gt), releaseWin: true, knobTier: gt, ...(o.paceMul ? { paceMul: o.paceMul } : {}), ...(o.roomAdd ? { roomAdd: o.roomAdd } : {}), ...(type === "wave" ? { gap: 7, grav: false } : {}), ...(o.bpm ? { bpm: o.bpm } : {}), ...(o.gen || {}) };
  return { gopts, gt, ud, m, cd }; }
// a generated piece as a level of its own, with its planned presses as inputs
function playOf(z, type) {
  const GD = require("./io.js").GD;
  const LC = require("./layoutcheck.js"), { build } = require("./make.js"), S = LC.specOf(z), lv = quiet(() => build(S.spec, "layoutstats:" + type, {}).level);
  const w = GD.makeWorld(lv.objects, lv.header), p0 = GD.run(w, []).path, dx = p0[1].x - p0[0].x, T0 = Math.ceil((S.x0 * 30 - p0[0].x) / dx - 1e-9), tk = cc => T0 + Math.round(cc * 30 / dx), ev = [];
  for (const q of z.presses) if (Array.isArray(q)) ev.push({ tick: tk(q[0]), type: "press" }, { tick: Math.max(tk(q[0]) + 1, tk(q[1])), type: "release" }); else ev.push({ tick: tk(q), type: "press" }, { tick: tk(q) + 1, type: "release" });
  return { lv, w, ev, S };
}
function section(type, mode, tier, seed, o) {
  const SG = require("./sectiongen.js"), GC = require("./gencheck.js"), FC = require("./freeclicks.js"), { gopts, gt, ud, m, cd } = genOpts(type, mode, tier, seed, o);
  const row = { type, mode, tier, gt, ud, seed, ...(cd != null ? { d: cd } : {}) };
  // LEGO DOORS (lib/combo.js aim): o.door = the row the section before leaves at; this one is made to come in there
  let z; const tg = Date.now(); try { if (o.door != null) { const C = require("../lib/combo.js"), SJ = require("../lib/scenejoin.js");
      const a = quiet(() => C.door(e => SG.make(type, Object.assign({}, gopts, { entry: e })), o.door, type, SJ, o.off)); z = a.z; row.door = { at: o.door, got: a.got, miss: a.miss, raised: a.raised || 0 }; }
    else z = quiet(() => SG.make(type, gopts));
    row.genMs = Date.now() - tg; if (z && z.presses) row.beats = beatsOf(z.presses, o.bpm || BASE_BPM);
    if (o.doors && z && z.map) { z = require("../lib/combo.js").trim(z); if (z.trimmed) row.trimmed = z.trimmed; } } catch (e) { row.err = String(e.message).slice(0, 100); return { row }; }
  if (!z || !z.map || !(z.presses || []).length) { row.flags = ["noplan"]; return { row, z: null }; }
  z.key = type; z.tier = tier; if (o.speedName) z.speedName = o.speedName; const c = countsOf(z.map); Object.assign(row, { orbs: c.orbs, pads: c.pads, grav: c.grav, rows: z.map.length, cols: z.map[0].length });
  const st = {}; let f = {}; try { f = quiet(() => GC.checkPiece(z, gt, st)); } catch (e) { f = { error: { why: e.message } }; }
  row.flags = Object.keys(f); row.st = { secs: st.secs, ips: st.ips, gapS: st.gapS, spanRows: st.spanRows };
  // unforced orbs: an unforced press on an orb's column (+-1.5)
  const un = (f.unforced && f.unforced.cols || []).flatMap(q => String(q).split("+").map(Number));
  row.orbsN = c.orbCols.length; row.orbsUnforced = c.orbCols.filter(oc => un.some(u => Math.abs(u - oc) <= 1.5)).length;
  row.unforced = un.length; row.presses = (z.presses || []).length;
  if (f.dies) row.dies = f.dies;
  // free clicks, cost a second and upside-down share, on the section's own level and plan (freeclicks.js / secbalance.js measure)
  try { const GD = require("./io.js").GD; Object.assign(GD, require("../lib/difficulty.js"));
    const { lv, w, ev, S } = playOf(z, type);
    if (!f.dies) { const d = quiet(() => GD.difficulty(w, { events: ev }, { raw: true, route: false })), acts = d.actions.filter(a => !(a.type === "release" && !a.hold));
      row.free = acts.filter(a => a.open).length; row.clicks = acts.length;
      const secs = require("./secbalance.js").sections(GD, w, ev).filter(q => q.mode === m || (m === "cube" && q.mode === "cube"));
      const cost = secs.reduce((a, q) => a + q.cost, 0), dur = secs.reduce((a, q) => a + Math.max(0.5, q.t1 - q.t0), 0);
      row.rate = dur ? +(cost / dur).toFixed(4) : null; row.label = row.rate != null ? labelOfRate(row.rate) : null; row.peak = row.rate != null ? peakLabel(row.rate) : null;
      const pth = GD.run(w, ev).path, x0 = S.x0 * 30, x1 = S.x1 * 30, inS = pth.filter(s => GD.worldXY(s)[0] >= x0 && GD.worldXY(s)[0] <= x1);
      row.upside = inS.length ? +(inS.filter(s => s.grav < 0 && !REV_FREE.has(s.mode)).length / inS.length).toFixed(2) : 0;
      row.flips = inS.slice(1).filter((s, i) => s.grav !== inS[i].grav && !REV_FREE.has(s.mode)).length; } } catch (e) { row.measureErr = String(e.message).slice(0, 100); }
  return { row, z };
}

// a run: --pieces sections of the requested tier, joined
function run(tier, idx, o) {
  const GD = require("./io.js").GD; Object.assign(GD, require("../lib/difficulty.js"));
  const C = require("../lib/combo.js"), SJ = require("../lib/scenejoin.js"), PR = require("../lib/planreplay.js");
  const t0 = Date.now(), out = { tier, idx, secs: [], at: new Date().toISOString() }, zs = [];
  let flyK = 0;
  for (let k = 0; k < o.pieces; k++) { const [mode, types] = MODES[(idx * o.pieces + k + TIERS.indexOf(tier)) % MODES.length];
    const seed = 1 + idx * 7 + k * 101 + TIERS.indexOf(tier) * 13, type = types[(idx + k) % types.length];
    const ud = FLYING.has(mode) && tier !== "easy" && tier !== "normal" && (flyK++ % 2 === 1);   // songplan: every 2nd flying section
    const prevOk = k > 0 && zs.length && out.secs[k - 1] && !out.secs[k - 1].dies && !out.secs[k - 1].err && (out.secs[k - 1].flags || []).indexOf("noplan") < 0;
    const door = o.doors !== false && prevOk ? C.doorOf(zs[zs.length - 1], SJ, "exit") : null;
    let s; try { s = section(type, mode, tier, seed, { cols: o.cols, bpm: o.bpm, ud, door, doors: o.doors !== false, off: o.off || (o.off = {}) }); } catch (e) { s = { row: { type, mode, tier, err: String(e.message).slice(0, 100) } }; }
    out.secs.push(s.row); if (s.z && !s.row.dies) zs.push(s.z); }
  // the run joined (only the sections whose plan clears alone)
  if (zs.length >= 2) try {
    const Cb = quiet(() => C.buildN(o.doors !== false ? C.level(zs, SJ) : zs, { GD, SJ, PR })); let r = quiet(() => C.play(Cb, GD)), fixes = 0;
    for (let g = 0; g < zs.length && !r.ok && r.where === "join"; g++) { const f = quiet(() => C.fixJoin(Cb, GD, { join: r.join })); if (!f.events) break; Cb.events = Cb.events.concat(f.events).sort((p, q) => p.tick - q.tick); fixes++; r = quiet(() => C.play(Cb, GD)); }
    out.combo = { pieces: zs.length, ok: r.ok, where: r.ok ? null : r.where, joinFixes: fixes, seconds: +r.seconds.toFixed(1) };
    let pace = {}; if (r.ok) { pace = C.pace(Cb); out.combo.across = (pace.joins || []).map(q => q.across);
      try { const d = quiet(() => GD.difficulty(Cb.world, { events: Cb.events }, { raw: true, route: false })), v = d.v2 || {};
        out.combo.v2 = +(v.score || 0).toFixed(3); out.combo.rate = +((v.score || 0) / r.seconds).toFixed(4); out.combo.label = labelOfRate(out.combo.rate); out.combo.peak = peakLabel(out.combo.rate); } catch (e) {}
      // PORTALS BY TIER (Evgeni 2026-12-09, "Mix by tier", g095): each mode change between sections walked into on the ground (as
      // judge.js "walked portal": grounded 2 ticks before) or taken in the air, and the joins that jump into theirs
      try { const pth = GD.run(Cb.world, Cb.events).path, ch = []; let c = Cb.secs[0].x1 * 30 - 30;
        for (let k = 2; k < pth.length; k++) if (pth[k].mode !== pth[k - 1].mode && GD.worldXY(pth[k])[0] > c) { ch.push(!!pth[k - 2].grounded); c = GD.worldXY(pth[k])[0] + 60; }
        out.combo.portals = { changes: ch.length, walked: ch.filter(Boolean).length, jumps: (Cb.joins || []).filter(j => j.jump != null).length }; } catch (e) {}
      try { const sk = quiet(() => C.skips(Cb, GD)); out.combo.skips = sk.length; out.combo.skipAt = sk.map(q => q.side); } catch (e) {}
      // THE JOINS IN DETAIL (Evgeni 2026-12-04, his lego sketch: "how are we not just connecting two sections like legos"):
      // per join the no-click columns it is made of -- the section before's tail, the join's own columns, the next one's head --
      // the heights it has to bridge (exit floor / row vs entry floor) and whether the mode changes
      out.combo.joins = Cb.secs.slice(1).map((R, i) => { const L = Cb.secs[i], ea = SJ.edgesOf(zs[i]), eb = SJ.edgesOf(zs[i + 1]), pj = (pace.joins || [])[i] || {};
        return { modes: L.mode + ">" + R.mode, tail: ea.exit && ea.exit.tail, cols: R.x0 - L.x1, head: eb.entry && eb.entry.head, across: pj.across,
          exitFloor: ea.exit && ea.exit.floor, exitRow: ea.exit && ea.exit.row, entryFloor: eb.entry && eb.entry.floor }; });
      try { const N = require("./needs.js"), fnd = quiet(() => N.find(GD, { objects: Cb.objects, header: Cb.header }, Cb.events, { skip: ["lastclick"] }));
        const cnt = {}; for (const q of fnd.list || []) if (!q.error) cnt[q.kind] = (cnt[q.kind] || 0) + 1; out.combo.needs = cnt; } catch (e) { out.combo.needsErr = String(e.message).slice(0, 80); }
      if (o.keep) { out.combo.level = C.levelStr(Cb, GD); out.combo.events = Cb.events; } } } catch (e) { out.combo = { err: String(e.message).slice(0, 100) }; }
  out.ms = Date.now() - t0; return out;
}

// ---- the summary ----
function summary(rows, total) {
  const S = rows.flatMap(r => r.secs.map(s => Object.assign({ run: r.idx }, s))), ok = S.filter(s => !s.err && s.flags && !s.flags.includes("noplan"));
  const pct = (a, b) => b ? Math.round(100 * a / b) + "%" : "-";
  const L = [`# Layout stats: quality and difficulty of generated layouts`, "", `${rows.length} / ${total} runs (${S.length} sections), ${new Date().toISOString().slice(0, 16)} UTC. Sections ~${med(ok.map(s => s.st && s.st.secs)) ?? "?"} s each, made as typebuild makes them for the requested tier; entrance / hanging left out.`, ""];
  // 1. requested tier vs measured label (sections), on two scales
  const conf = (title, note, items, key) => { L.push(title, "", note, "", "| asked \\ got | " + LABELS.join(" | ") + " | exact | within 1 | median off |", "|---" + "|---".repeat(LABELS.length + 3) + "|");
    for (const t of TIERS) { const R = items.filter(s => s.tier === t && key(s)); if (!R.length) continue; const want = LABELS.indexOf(LABEL[t]);
      const c = LABELS.map(l => R.filter(s => key(s) === l).length), w1 = R.filter(s => Math.abs(LABELS.indexOf(key(s)) - want) <= 1).length, off = med(R.map(s => LABELS.indexOf(key(s)) - want));
      L.push(`| ${t} | ${c.join(" | ")} | ${pct(c[want], R.length)} | ${pct(w1, R.length)} | ${off > 0 ? "+" : ""}${off} |`); }
    const all = items.filter(s => key(s)), ex = all.filter(s => key(s) === LABEL[s.tier]).length; L.push("", `Exact: ${ex} of ${all.length} (${pct(ex, all.length)}).`, ""); };
  conf("## Requested tier vs measured difficulty: as a level", "Each section's difficulty v2 cost a second x 85 s (a main level's length) -> the label a level made of such sections gets (lib/difficulty.js cuts). Rows: asked; columns: got; off: label steps, + = harder than asked.", ok, s => s.label);
  conf("## The same against the mains' hardest 5 s", "Each section's cost a second against the hardest 5 s of the main levels of each label (knowledge/mains/hard.json): is it as hard as the hard parts of a main of the tier asked.", ok, s => s.peak);
  conf("## The same on the blend scale (the one tier_calib.json aims at)", "Per label the geometric middle of the level scale and the mains' hardest 5 s; a section takes the label whose middle is nearest (log).", ok.map(s => Object.assign({}, s, { blend: s.rate != null ? blendLabel(s.rate) : null })), s => s.blend);
  const R2 = rows.filter(r => r.combo && r.combo.label).map(r => ({ tier: r.tier, label: r.combo.label, peak: r.combo.peak }));
  if (R2.length) conf("## Whole runs (sections joined), as a level", "", R2, s => s.label);
  // 2. per mode: measured label offset (got - asked) and quality
  L.push("", "## Per mode", "", "| mode | n | dies | label off (median steps, + = harder) | inputs/s | longest no-click s | free clicks | unforced presses | flagged | top flags |", "|---|---|---|---|---|---|---|---|---|---|");
  for (const [mode] of MODES) { const R = S.filter(s => s.mode === mode); if (!R.length) continue; const G = R.filter(s => s.label);
    const off = med(G.map(s => LABELS.indexOf(s.label) - LABELS.indexOf(LABEL[s.tier]))), cnt = {};
    for (const s of R) for (const f of s.flags || []) cnt[f] = (cnt[f] || 0) + 1;
    const top = Object.entries(cnt).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([k, v]) => `${k} ${v}`).join(", ");
    const fr = R.reduce((a, s) => a + (s.free || 0), 0), cl = R.reduce((a, s) => a + (s.clicks || 0), 0), un = R.reduce((a, s) => a + (s.unforced || 0), 0), pr = R.reduce((a, s) => a + (s.presses || 0), 0);
    L.push(`| ${mode} | ${R.length} | ${R.filter(s => s.dies || (s.flags || []).includes("noplan") || s.err).length} | ${off ?? "-"} | ${med(R.map(s => s.st && s.st.ips)) ?? "-"} | ${med(R.map(s => s.st && s.st.gapS)) ?? "-"} | ${pct(fr, cl)} | ${pct(un, pr)} | ${pct(R.filter(s => (s.flags || []).length).length, R.length)} | ${top} |`); }
  // 2b. generation time per mode, clicks a second and beats per tier
  const pctl = (a, q) => { const b = a.filter(x => x != null && isFinite(x)).sort((x, y) => x - y); return b.length ? b[Math.min(b.length - 1, Math.floor(q * b.length))] : null; };
  const bt = S.filter(s => s.beats); if (S.some(s => s.genMs != null)) {
    L.push("", "## Generation time per mode (sectiongen.make, the door search included)", "", "| mode | n | median s | p90 s | max s |", "|---|---|---|---|---|");
    for (const [mode] of MODES) { const g = S.filter(s => s.mode === mode && s.genMs != null).map(s => s.genMs / 1000); if (g.length) L.push(`| ${mode} | ${g.length} | ${med(g).toFixed(1)} | ${pctl(g, 0.9).toFixed(1)} | ${Math.max(...g).toFixed(1)} |`); }
    const g = S.filter(s => s.genMs != null).map(s => s.genMs / 1000); L.push(`| all | ${g.length} | ${med(g).toFixed(1)} | ${pctl(g, 0.9).toFixed(1)} | ${Math.max(...g).toFixed(1)} |`); }
  if (bt.length) { L.push("", `## Clicks a second and the beat, per tier (presses within ${BEAT_TOL * 1000} ms of the grid; chance ${Math.round(100 * bt[0].beats.chance)}% on half beats)`, "", "| tier | inputs/s (median) | p90 | on half beats | on beats |", "|---|---|---|---|---|");
    const share = (R, k) => { const n = R.reduce((a, s) => a + s.beats.n, 0); return n ? Math.round(100 * R.reduce((a, s) => a + s.beats[k] * s.beats.n, 0) / n) + "%" : "-"; };
    for (const t of TIERS) { const R = bt.filter(s => s.tier === t); if (!R.length) continue; const ips = S.filter(s => s.tier === t).map(s => s.st && s.st.ips);
      L.push(`| ${t} | ${med(ips) ?? "-"} | ${pctl(ips, 0.9) ?? "-"} | ${share(R, "onHalf")} | ${share(R, "onBeat")} |`); }
    L.push("", "| mode | on half beats | on beats |", "|---|---|---|"); for (const [mode] of MODES) { const R = bt.filter(s => s.mode === mode); if (R.length) L.push(`| ${mode} | ${share(R, "onHalf")} | ${share(R, "onBeat")} |`); } }
  // 3. per tier: quality + counts
  L.push("", "## Per tier: quality and what is in the sections", "", "| tier | sections | dies | empty | bareride | unforced presses | free clicks | orbs / section (Y B G other) | unforced orbs | pads / section | gravity portals / section | upside-down share | reverse sections |", "|---|---|---|---|---|---|---|---|---|---|---|---|---|");
  for (const t of TIERS) { const R = S.filter(s => s.tier === t); if (!R.length) continue; const n = R.length, f = k => R.filter(s => (s.flags || []).includes(k)).length;
    const o = col => (R.reduce((a, s) => a + ((s.orbs || {})[col] || 0), 0) / n).toFixed(1), oth = (R.reduce((a, s) => a + Object.entries(s.orbs || {}).filter(([k]) => !["yellow", "blue", "green"].includes(k)).reduce((p, [, v]) => p + v, 0), 0) / n).toFixed(1);
    const on = R.reduce((a, s) => a + (s.orbsN || 0), 0), ou = R.reduce((a, s) => a + (s.orbsUnforced || 0), 0), pads = (R.reduce((a, s) => a + Object.values(s.pads || {}).reduce((p, v) => p + v, 0), 0) / n).toFixed(1);
    const fr = R.reduce((a, s) => a + (s.free || 0), 0), cl = R.reduce((a, s) => a + (s.clicks || 0), 0), un = R.reduce((a, s) => a + (s.unforced || 0), 0), pr = R.reduce((a, s) => a + (s.presses || 0), 0);
    L.push(`| ${t} | ${n} | ${R.filter(s => s.dies || (s.flags || []).includes("noplan") || s.err).length} | ${f("empty")} | ${f("bareride")} | ${pct(un, pr)} | ${pct(fr, cl)} | ${o("yellow")} ${o("blue")} ${o("green")} ${oth} | ${on ? `${ou} of ${on} (${pct(ou, on)})` : "-"} | ${pads} | ${(R.reduce((a, s) => a + (s.grav || 0), 0) / n).toFixed(1)} | ${med(R.map(s => s.upside)) ?? "-"} (mean ${(R.reduce((a, s) => a + (s.upside || 0), 0) / n).toFixed(2)}) | ${R.filter(s => s.ud || (s.upside || 0) > 0.3).length} |`); }
  // 4. runs
  const J = rows.filter(r => r.combo && !r.combo.err);
  if (J.length) { const okR = J.filter(r => r.combo.ok), nd = {}; for (const r of okR) for (const [k, v] of Object.entries(r.combo.needs || {})) nd[k] = (nd[k] || 0) + v;
    const acr = okR.flatMap(r => r.combo.across || []);
    L.push("", "## Runs (sections joined)", "", `${okR.length} of ${J.length} runs clear with their plans (${J.reduce((a, r) => a + (r.combo.joinFixes || 0), 0)} join fixes; failing at: ${Object.entries(J.filter(r => !r.combo.ok).reduce((m, r) => (m[r.combo.where] = (m[r.combo.where] || 0) + 1, m), {})).map(([k, v]) => k + " " + v).join(", ") || "-"}).`,
      `Skippable presses: ${okR.reduce((a, r) => a + (r.combo.skips || 0), 0)} in ${okR.length} runs (runs with any: ${okR.filter(r => r.combo.skips).length}).`,
      `Fixer findings (tools/needs.js, never patched): ${Object.entries(nd).map(([k, v]) => `${k} ${v}`).join(", ") || "none"}; runs with any: ${okR.filter(r => Object.keys(r.combo.needs || {}).length).length}.`,
      `No-click time across joins: median ${med(acr) ?? "-"} s, over 1.4 s: ${acr.filter(x => x > 1.4).length} of ${acr.length}.`);
    // portals by tier (g095): Easy / Normal walk in, Hard+ jump in
    const pt = TIERS.map(t => { const R = okR.filter(r => r.tier === t && r.combo.portals); const s2 = k => R.reduce((a, r) => a + (r.combo.portals[k] || 0), 0);
      return R.length ? `| ${t} | ${s2("changes")} | ${s2("walked")} | ${s2("jumps")} |` : null; }).filter(Boolean);
    if (pt.length) L.push("", "Mode changes between sections (Easy / Normal walk onto a ground portal, Hard+ jump in: g095):", "", "| tier | changes | walked in | joins that jump in |", "|---|---|---|---|", ...pt); }
  // 4b. the joins in detail: what a no-click gap across a join is made of (columns at 1x: 10.4 a second)
  const JJ = rows.filter(r => r.combo && r.combo.joins).flatMap(r => r.combo.joins);
  if (JJ.length) { const sk = rows.filter(r => r.combo && r.combo.skipAt).flatMap(r => r.combo.skipAt), sc = {};
    for (const w of sk) sc[/^[A-Z]$/.test(w) ? "in a section" : w] = (sc[/^[A-Z]$/.test(w) ? "in a section" : w] || 0) + 1;
    const row = (name, R) => `| ${name} | ${R.length} | ${med(R.map(q => q.tail)) ?? "-"} | ${med(R.map(q => q.cols)) ?? "-"} | ${med(R.map(q => q.head)) ?? "-"} | ${med(R.map(q => q.across)) ?? "-"} | ${R.filter(q => q.across > 1.4).length} |`;
    const mc = q => q.modes.split(">")[0] !== q.modes.split(">")[1];
    L.push("", "## Joins in detail", "", "Columns at 1x (10.4 a second). tail = the section before's columns after its last press, cols = the join's own columns, head = the next section's columns before its first press.", "",
      "| joins | n | tail | join cols | head | across s (median) | over 1.4 s |", "|---|---|---|---|---|---|---|",
      row("all", JJ), row("mode change", JJ.filter(mc)), row("same mode", JJ.filter(q => !mc(q))), "",
      `Skippable presses by where they are: ${Object.entries(sc).map(([k, v]) => `${k} ${v}`).join(", ") || "none"}.`); }
  // 5. worst
  const bad = []; for (const s of S) { if (s.dies) bad.push(`- ${s.tier} ${s.mode} (${s.type} seed ${s.seed}): plan dies at col ${s.dies.col} ${s.dies.why || ""}`); else if ((s.st || {}).gapS > 2.5) bad.push(`- ${s.tier} ${s.mode} (${s.type} seed ${s.seed}): ${s.st.gapS} s with no click`); }
  L.push("", "## Worst sections", "", ...bad.slice(0, 25), "");
  return L.join("\n");
}
module.exports = { run, section, genOpts, playOf, summary, labelOfRate, peakLabel, blendLabel, blendTargets, tierOff, MODES, TIERS };

if (require.main === module) {
  const OUT = path.resolve(arg("out", path.join(ROOT, "local", "layoutstats"))), RES = path.join(OUT, "results.jsonl"), SUM = path.join(OUT, "summary.md");
  const tiers = arg("tiers", TIERS.join(",")).split(","), RUNS = +arg("runs", 4), o = { cols: +arg("cols", 72), pieces: +arg("pieces", 3), keep: true, bpm: arg("bpm") ? +arg("bpm") : null, doors: arg("doors", "on") !== "off" };
  const [si, sn] = (arg("shard", "0/1")).split("/").map(Number), total = tiers.length * RUNS;
  fs.mkdirSync(OUT, { recursive: true });
  const read = () => fs.existsSync(RES) ? fs.readFileSync(RES, "utf8").split("\n").filter(Boolean).map(l => JSON.parse(l)) : [];
  if (process.argv.includes("--summary")) { fs.writeFileSync(SUM, summary(read(), total)); console.log(SUM); process.exit(0); }
  const done = new Set(read().map(r => r.tier + "|" + r.idx)); let n = 0;
  for (let idx = 0; idx < RUNS; idx++) for (const tier of tiers) {   // broad first: every tier a run, then the next round
    if ((n++ % sn) !== si || done.has(tier + "|" + idx)) continue;
    const r = run(tier, idx, o); fs.appendFileSync(RES, JSON.stringify(r) + "\n");
    fs.writeFileSync(SUM, summary(read(), total));
    if (arg("mirror")) try { fs.mkdirSync(arg("mirror"), { recursive: true }); fs.copyFileSync(SUM, path.join(arg("mirror"), "summary.md")); } catch (e) {}
    console.log(`${tier} run ${idx}: ${r.secs.map(s => `${s.mode}:${s.label || (s.dies ? "DIES" : s.err ? "ERR" : "?")}`).join(" ")} | run ${r.combo ? (r.combo.ok ? r.combo.label : "fails " + r.combo.where) : "-"} ${(r.ms / 1000).toFixed(0)} s`); }
}
