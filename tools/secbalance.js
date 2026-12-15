// node tools/secbalance.js <level.gdlvl ...> | --gen <tier> [type ...] [--seeds 3]
//   -> ARE A LEVEL'S SECTIONS BALANCED IN DIFFICULTY (Evgeni 2026-11-30: "if we aim for difficulty we need the sections to be
//      somewhat balanced. we can have easier stuff slightly, but cant be like stereo madness and deadlocked diff"). The level's
//      route (saved, beside it, planned) cut into its mode stretches (1.5 s+; a portal of the same mode does not cut), each
//      priced by the difficulty model v2 (lib/difficulty.js scoreV2 via tools/mainhard.js itemsOf: every press's cost +
//      every flown second's) per second. Against the level's median section: EASY when under 1/RATIO, HARD when over RATIO
//      (RATIO 2.5: a section may be a bit easier or harder, not a tier ladder apart). The level's own end is not judged.
//      --gen <tier>: each section generator at that tier, priced the same per second, side by side (which modes come out
//      easy / hard for one tier: the calibration to do in sectiongen).
//   Exported: sections(w, events) -> [{mode, t0, t1, rate, presses}], check(file) -> {issues[], sections[], median}.
"use strict";
const RATIO = 2.5, MIN_S = 1.5;
function sections(GD, w, events) {
  const MH = require("./mainhard.js"), r = MH.itemsOf(w, events), pth = GD.run(w, r.d.events).path, out = [];
  let k0 = 0;
  for (let k = 1; k <= pth.length; k++) if (k === pth.length || pth[k].mode !== pth[k - 1].mode) { out.push({ mode: pth[k0].mode, t0: k0 / 240, t1: (k - 1) / 240 }); k0 = k; }
  // tiny stretches (a portal ride) join the one before
  const secs = [];
  for (const s of out) { if (secs.length && s.t1 - s.t0 < MIN_S) { secs[secs.length - 1].t1 = s.t1; continue; } secs.push(s); }
  for (const s of secs) { const it = r.items.filter(q => q.t >= s.t0 && q.t < s.t1); s.cost = it.reduce((a, q) => a + q.cost, 0); s.presses = it.filter(q => q.press).length;
    s.rate = +(s.cost / Math.max(0.5, s.t1 - s.t0)).toFixed(3); s.t0 = +s.t0.toFixed(1); s.t1 = +s.t1.toFixed(1); }
  return secs;
}
function judge(secs) {
  const body = secs.filter((s, i) => s.t1 - s.t0 >= MIN_S && i < secs.length - 1 || secs.length === 1);
  const rs = body.map(s => s.rate).sort((a, b) => a - b), med = rs[Math.floor(rs.length / 2)] || 0;
  for (const s of body) s.verdict = med <= 0 ? "ok" : s.rate < med / RATIO ? "EASY" : s.rate > med * RATIO ? "HARD" : "ok";
  return { med, body };
}
function check(file) {
  const { GD, readGdlvl } = require("./io.js"), L = readGdlvl(file), R = require("./shiproom.js").routeOf(L, file);
  if (!R) return { issues: [], sections: [] };
  const w = GD.makeWorld(L.level.objects, L.level.header); require("./solutions.js").warmWindows(w, L.levelStr); const secs = sections(GD, w, R.events.filter(e => typeof e === "object").sort((p, q) => p.tick - q.tick));
  const { med, body } = judge(secs);
  return { median: med, sections: secs, issues: body.filter(s => s.verdict !== "ok").map(s => `${s.mode} ${s.t0}-${s.t1} s: ${s.verdict === "EASY" ? "far easier" : "far harder"} than the level (${s.rate} vs median ${med.toFixed(3)} a second)`) };
}
module.exports = { sections, check, RATIO };
if (require.main === module) {
  require("./heavy.js").claim();
  const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : d; };
  if (a[0] === "--gen") {
    const tier = a[1], SG = require("./sectiongen.js"), LC = require("./layoutcheck.js"), { build } = require("./make.js"), { GD } = require("./io.js");
    const types = a.slice(2).filter(x => !x.startsWith("--") && !/^\d+$/.test(x));
    const list = types.length ? types : ["entrance", "opencube", "staircase", "fly", "wave", "ball", "my-mwz7nxue", "my-mwzejbmf", "flappy"].filter(k => SG.GEN[k]);
    for (const type of list) { const rates = [];
      for (let seed = 1; seed <= +opt("--seeds", 3); seed++) { let z; try { z = SG.make(type, { seed, tier, cols: 48 }); } catch (e) { continue; }
        if (!z || !z.presses || z.planOk === false) continue;
        const S = LC.specOf(Object.assign({ key: type }, z)), lv = build(S.spec, "secbalance:" + type, {}).level, w = GD.makeWorld(lv.objects, lv.header), p0 = GD.run(w, []).path, dx = p0[1].x - p0[0].x;
        const T0 = Math.ceil((S.x0 * 30 - p0[0].x) / dx - 1e-9), tk = c => T0 + Math.round(c * 30 / dx), ev = [];
        for (const q of z.presses) if (Array.isArray(q)) ev.push({ tick: tk(q[0]), type: "press" }, { tick: Math.max(tk(q[0]) + 1, tk(q[1])), type: "release" }); else ev.push({ tick: tk(q), type: "press" }, { tick: tk(q) + 1, type: "release" });
        try { const secs = sections(GD, w, ev).filter(s => s.mode === z.mode || s.t1 - s.t0 > 2); const main = secs.sort((p, q) => (q.t1 - q.t0) - (p.t1 - p.t0))[0]; if (main) rates.push(main.rate); } catch (e) {} }
      rates.sort((p, q) => p - q);
      console.log(`${type.padEnd(14)} ${tier}: ${rates.length} pieces, cost a second ${rates.map(x => x.toFixed(3)).join(" ")}  median ${(rates[Math.floor(rates.length / 2)] || 0).toFixed(3)}`); }
  } else for (const f of a.filter(x => x.endsWith(".gdlvl"))) { const r = check(f);
    console.log(`${f}: ${r.sections.length} sections, median ${(r.median || 0).toFixed(3)} a second, ${r.issues.length} unbalanced`);
    for (const s of r.sections) console.log(`  ${(s.verdict || "-").padEnd(5)} ${s.mode.padEnd(7)} ${s.t0}-${s.t1} s  ${s.presses} presses  ${s.rate}/s`); }
}
