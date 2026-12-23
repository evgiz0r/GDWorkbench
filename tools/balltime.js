// node tools/balltime.js [tier ...] [--type ball] [--seeds 4] [--cols 48] [--knob] [--tight 0..1] [--modes robot] [--kind press|release]
//   -> HOW TIMED A GENERATED BALL IS (Evgeni 2026-11-30 on ThroughHell: "the ball is too free, like no timings almost at
//      all"). Per tier: the ball / spider presses' timing windows as the difficulty model measures them (a player's window,
//      later presses re-planned: lib/difficulty.js), p10 / median / p90 against the tier's target (sectiongen WINDOW_MS),
//      and presses a second. --knob runs typebuild's timing knob (sectiongen tuneWindows) on each piece first, as a build
//      does on its chosen seed; --tight overrides rollers' `tight` (0 = the old, untimed ball).
//   Exported: windowsOf(type, opts) -> {presses, ms[], seconds}.
if (require.main === module) require("./heavy.js").claim();
"use strict";
const { GD } = require("./io.js"); Object.assign(GD, require("../lib/difficulty.js"));
const SG = require("./sectiongen.js"), LC = require("./layoutcheck.js"), { build } = require("./make.js");
const asLevel = (key, z) => { const S = LC.specOf(Object.assign({ key }, z)), lv = build(S.spec, "balltime:" + key, {}).level, w = GD.makeWorld(lv.objects, lv.header), p0 = GD.run(w, []).path, dx = p0[1].x - p0[0].x;
  const T0 = Math.ceil((S.x0 * 30 - p0[0].x) / dx - 1e-9), tk = c => T0 + Math.round(c * 30 / dx), ev = [];
  for (const q of z.presses || []) if (Array.isArray(q)) ev.push({ tick: tk(q[0]), type: "press" }, { tick: Math.max(tk(q[0]) + 1, tk(q[1])), type: "release" }); else ev.push({ tick: tk(q), type: "press" }, { tick: tk(q) + 1, type: "release" });
  return { w, ev, h: lv.header }; };
function windowsOf(type, o = {}) { const ms = []; let seconds = 0, pieces = 0;
  for (let s = 1; s <= (o.seeds || 4); s++) { let z; try { z = SG.make(type, Object.assign({ seed: s, tier: o.tier || "hard", cols: o.cols || 48 }, o.tight != null ? { ballTight: o.tight } : {})); } catch (e) { continue; }
    if (!z || !z.presses || z.planOk === false) continue;
    if (o.knob) { const log = console.log; console.log = () => {}; try { SG.tuneWindows(type, z, LC, SG.WINDOW_MS[o.tier || "hard"]); } catch (e) {} finally { console.log = log; } }
    const L = asLevel(type, z), d = GD.difficulty(L.w, { events: L.ev }, { raw: true, route: false }); seconds += d.seconds; pieces++;
    for (const a of d.actions) if ((o.modes || ["ball", "spider"]).includes(a.mode) && (!o.kind || (o.kind === "release") === (a.type === "release"))) ms.push(Math.round(a.ms)); }
  return { pieces, ms: ms.sort((a, b) => a - b), seconds };
}
module.exports = { windowsOf, asLevel };
if (require.main === module) {
  const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : d; };
  const tiers = a.filter((x, i, l) => !x.startsWith("--") && !(l[i - 1] || "").startsWith("--") || false).filter(x => SG.WINDOW_MS[x] != null);
  for (const tier of tiers.length ? tiers : ["normal", "hard", "harder", "insane"]) {
    const r = windowsOf(opt("--type", "ball"), { tier, seeds: +opt("--seeds", 4), cols: +opt("--cols", 48), knob: a.includes("--knob"), tight: opt("--tight") != null ? +opt("--tight") : null, modes: opt("--modes") ? opt("--modes").split(",") : null, kind: opt("--kind") });
    const q = p => r.ms[Math.min(r.ms.length - 1, Math.floor(p * r.ms.length))];
    console.log(`${tier.padEnd(8)} ${r.pieces} pieces, ${r.ms.length} presses (${(r.ms.length / Math.max(r.seconds, 1e-9)).toFixed(2)}/s): window p10 ${q(0.1)} ms, median ${q(0.5)}, p90 ${q(0.9)} (target ${SG.WINDOW_MS[tier]})`);
  }
}
