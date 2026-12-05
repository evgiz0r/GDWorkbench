// node tools/winspread.js [type ...] [--tiers normal,hard] [--seeds 4] [--cols 48] [--no-knob] [--out f.jsonl]
//   -> PRESSES FAR TIGHTER THAN THE REST OF THEIR PIECE (Evgeni 2026-12-05 on GDLM 110 / 105: "those cube jumps into tight
//      corridors with saw are a bit too hard compared to other timings ... very hard to aim a timing 'into' something,
//      instead of where the jumping itself happens ... its common in ball"). Each generated piece made as typebuild makes it
//      (the timing knob on it, as typebuild does on its chosen seed; --no-knob = raw), every press's player window as the
//      difficulty model measures it (later presses re-planned: lib/difficulty.js, tools/balltime.js asLevel), and OUTLIERS:
//      a press under OUT_REL x the piece's median window and under OUT_TIER x the tier's target (sectiongen WINDOW_MS).
//      Streams one line per piece to --out (default local/winspread/results.jsonl), a summary line per type x tier.
//   Exported: outliers(ms[], tier) -> [{i, ms}], spread(type, opts) -> {pieces, presses, out, rows}. GENERATOR_ISSUES.md
//   "Jumps into tight spots".
if (require.main === module) require("./heavy.js").claim();
"use strict";
const fs = require("fs"), path = require("path");
// a press is an outlier when it is BOTH far under its piece's median and under the tier's target (a tight piece all over is
// the tier's business, not an outlier; a loose piece's ordinary press is not one either)
const OUT_REL = 0.6, OUT_TIER = 0.75, LOOSE_TIER = 1.6, FREE_REL = 1.8, FREE_MS = 380;   // free: judge.js's "free press" (g119: over 1.8 x the piece's median or 380 ms)
   // loose: over 1.6 x the tier's target (the other way off, g053 "too free")
function outliers(ms, tier, target) { const s = ms.slice().sort((a, b) => a - b), med = s[s.length >> 1] || 0;
  const T = target || ({ easy: 300, normal: 250, hard: 200, harder: 160, insane: 125, extreme: 100 })[tier] || 250;
  return ms.map((m, i) => ({ i, ms: m })).filter(x => x.ms < OUT_REL * med && x.ms < OUT_TIER * T); }
function spread(type, o = {}) { const SG = require("./sectiongen.js"), LC = require("./layoutcheck.js"), { GD } = require("./io.js"); Object.assign(GD, require("../lib/difficulty.js"));
  const BT = require("./balltime.js"), tier = o.tier || "normal", rows = []; let presses = 0, out = 0, pieces = 0;
  for (let s = 1; s <= (o.seeds || 4); s++) { let z; try { z = SG.make(type, { seed: s, tier, cols: o.cols || 48 }); } catch (e) { continue; }
    if (!z || !z.presses || !z.presses.length || z.planOk === false || z.dual) continue;
    if (o.knob !== false) { const log = console.log; console.log = () => {}; try { SG.tuneWindows(type, z, LC, SG.WINDOW_MS[tier] ?? 250); } catch (e) {} finally { console.log = log; } }
    let d; try { const L = BT.asLevel(type, z); d = GD.difficulty(L.w, { events: L.ev }, { raw: true, route: false }); } catch (e) { continue; }
    const acts = d.actions.filter(a => a.type !== "release" && a.mode === z.mode), ms = acts.map(a => Math.round(a.ms)); if (!ms.length) continue;
    const ol = outliers(ms, tier, SG.WINDOW_MS[tier]); pieces++; presses += ms.length; out += ol.length;
    const srt = ms.slice().sort((a, b) => a - b), row = { type, tier, seed: s, mode: z.mode, presses: ms.length, med: srt[srt.length >> 1], min: srt[0], out: ol.map(x => x.ms), loose: ms.filter(m => m > LOOSE_TIER * (SG.WINDOW_MS[tier] ?? 250)).length, free: ms.filter(m => m >= FREE_MS || m > FREE_REL * srt[srt.length >> 1]).length, widened: (z.widened || []).length };
    rows.push(row); if (o.onRow) o.onRow(row); }
  return { pieces, presses, out, rows }; }
module.exports = { outliers, spread, OUT_REL, OUT_TIER, LOOSE_TIER };
if (require.main === module) {
  const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : d; };
  const types = a.filter((x, i, l) => !x.startsWith("--") && !(l[i - 1] || "").startsWith("--"));
  const tiers = opt("--tiers", "normal,hard").split(","), file = opt("--out", path.join(__dirname, "..", "local", "winspread", "results.jsonl"));
  fs.mkdirSync(path.dirname(file), { recursive: true });
  for (const type of types.length ? types : ["entrance", "opencube", "closecube", "staircase", "hanging", "my-mwz1637w", "ball", "my-mwz8kaem"]) for (const tier of tiers) {
    const r = spread(type, { tier, seeds: +opt("--seeds", 4), cols: +opt("--cols", 48), knob: !a.includes("--no-knob"), onRow: row => fs.appendFileSync(file, JSON.stringify(row) + "\n") });
    const meds = r.rows.map(x => x.med).sort((p, q) => p - q), mins = r.rows.map(x => x.min).sort((p, q) => p - q);
    console.log(`${type.padEnd(12)} ${tier.padEnd(7)} ${r.pieces} pieces, ${r.presses} presses: outliers ${r.out} (${(100 * r.out / Math.max(1, r.presses)).toFixed(1)}%), pieces with one ${r.rows.filter(x => x.out.length).length}; median window ${meds[meds.length >> 1]} ms, tightest press median ${mins[mins.length >> 1]} ms; loose (over ${LOOSE_TIER} x target) ${r.rows.reduce((a, x) => a + x.loose, 0)}, free (judge's rule) ${r.rows.reduce((a, x) => a + x.free, 0)}`);
  }
}
