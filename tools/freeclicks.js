// node tools/freeclicks.js [type ...] [--tiers normal,hard,insane] [--seeds 3] [--cols 48] [--knob] [--out f.jsonl]
//   -> FREE CLICKS PER GENERATOR (Evgeni 2026-12-02, layout lab 10 strairpath + spider: "some clicks have timings some
//      completely free"; the rule: no free timings, every click has a window near its tier's). Every section type at each
//      tier, its planned presses' windows as the difficulty model measures them (lib/difficulty.js: a player's window,
//      searched 200 ms each way, so 400 ms = "open"): FREE = an open window, LOOSE = over 2x the tier's target, TIGHT = under half of it (sectiongen
//      WINDOW_MS); per type the free / loose share, the median window, and the v2 cost a second (the difficulty the
//      piece adds: tools/secbalance.js's measure). Streams one line per type x tier to --out (default
//      local/freeclicks/results.jsonl) as it goes. --knob: the timing knob (sectiongen tuneWindows) on each piece first.
//   Exported: measure(type, {tier, seeds, cols, knob}) -> {pieces, n, free, loose, median, rate, ms}.
if (require.main === module) require("./heavy.js").claim();
"use strict";
const fs = require("fs"), path = require("path");
const { GD } = require("./io.js"); Object.assign(GD, require("../lib/difficulty.js"));
const SG = require("./sectiongen.js"), LC = require("./layoutcheck.js"), { build } = require("./make.js");
const asLevel = (key, z) => { const S = LC.specOf(Object.assign({ key }, z)), lv = build(S.spec, "freeclicks:" + key, {}).level, w = GD.makeWorld(lv.objects, lv.header), p0 = GD.run(w, []).path, dx = p0[1].x - p0[0].x;
  const T0 = Math.ceil((S.x0 * 30 - p0[0].x) / dx - 1e-9), tk = c => T0 + Math.round(c * 30 / dx), ev = [];
  for (const q of z.presses || []) if (Array.isArray(q)) ev.push({ tick: tk(q[0]), type: "press" }, { tick: Math.max(tk(q[0]) + 1, tk(q[1])), type: "release" }); else ev.push({ tick: tk(q), type: "press" }, { tick: tk(q) + 1, type: "release" });
  return { w, ev }; };
const quiet = f => { const log = console.log; console.log = () => {}; try { return f(); } finally { console.log = log; } };
function measure(type, o = {}) {
  const tier = o.tier || "hard", target = SG.WINDOW_MS[tier] || 250, ms = []; let pieces = 0, seconds = 0, free = 0, loose = 0, tight = 0, cost = 0, t0 = Date.now();
  for (let s = 1; s <= (o.seeds || 3); s++) {
    let z; try { z = quiet(() => SG.make(type, Object.assign({ seed: s, tier, cols: o.cols || 48 }, o.make || {}))); } catch (e) { continue; }
    if (!z || !z.presses || !z.presses.length || z.planOk === false) continue;
    if (o.knob) try { quiet(() => SG.tuneWindows(type, z, LC, target)); } catch (e) {}
    let d; try { const L = asLevel(type, z); d = GD.difficulty(L.w, { events: L.ev }, { raw: true, route: false }); } catch (e) { continue; }
    pieces++; seconds += d.seconds || 0;
    for (const a of d.actions) { if (a.type === "release" && !a.hold) continue; ms.push(Math.round(a.ms)); if (a.open) free++; else if (a.ms > 2 * target) loose++; else if (a.ms < target / 2) tight++; }
    try { const SB = require("./secbalance.js"), L = asLevel(type, z), secs = SB.sections(GD, L.w, L.ev); cost += secs.reduce((p, q) => p + q.cost, 0); } catch (e) {} }
  ms.sort((a, b) => a - b);
  return { type, tier, target, pieces, n: ms.length, free, loose, tight, freeShare: ms.length ? +(free / ms.length).toFixed(2) : null, looseShare: ms.length ? +(loose / ms.length).toFixed(2) : null,
    median: ms[Math.floor(ms.length / 2)] || null, rate: seconds ? +(cost / seconds).toFixed(4) : null, knob: !!o.knob, secs: +((Date.now() - t0) / 1000).toFixed(1) };
}
module.exports = { measure };
if (require.main === module) {
  const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : d; };
  const types = a.filter((x, i) => !x.startsWith("--") && !(a[i - 1] || "").startsWith("--"));
  const list = types.length ? types : Object.keys(SG.GEN).filter(k => k !== "dual");
  const tiers = opt("--tiers", "normal,hard,insane").split(","), out = opt("--out", path.join(__dirname, "..", "local", "freeclicks", "results.jsonl"));
  fs.mkdirSync(path.dirname(out), { recursive: true });
  let done = 0; const N = list.length * tiers.length;
  for (const tier of tiers) for (const type of list) { const r = measure(type, { tier, seeds: +opt("--seeds", 3), cols: +opt("--cols", 48), knob: a.includes("--knob") }); done++;
    fs.appendFileSync(out, JSON.stringify(Object.assign({ at: new Date().toISOString() }, r)) + "\n");
    console.log(`${String(done).padStart(3)}/${N} ${tier.padEnd(7)} ${type.padEnd(13)} ${r.n} clicks  free ${r.free} (${Math.round((r.freeShare || 0) * 100)}%)  loose ${r.loose}  tight ${r.tight}  median ${r.median} ms (target ${r.target})  cost/s ${r.rate}  ${r.secs} s`); }
}
