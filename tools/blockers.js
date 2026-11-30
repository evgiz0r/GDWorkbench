// node tools/blockers.js <level.gdlvl> [...]                    -- a finished level along its saved route
//      node tools/blockers.js gen <type ...> [--tier hard] [--seeds 4] [--cols 48] [--share 0.5]
//   -> HOW MUCH A LEVEL PUNISHES SPAM AND HOLDS (Evgeni 2026-11-30: "in many cases people put a "blocker" to a jump, to avoid
//      just somebody clicking too much. or holding in some cases. thats an "increase" in difficulty in many places, we are not
//      doing almost any of those ( they are there but by accident usually )"). Per gap between two presses (0.25 s+), two wrong
//      ways are played: SPAM = an extra tap halfway, HOLD = the first press held until just before the second. A gap is
//      BLOCKED for a wrong way when it dies inside the gap (by 0.1 s after it: a death later comes from the next press landing in the air, not from a blocker) or changes nothing (a tap in the air, a held ball). Prints the share of gaps that block spam,
//      hold, and either. gen: generated pieces with and without sectiongen's blockers pass (opts.blockers = share).
//   Exported: blockersOf(GD, world, events) -> {gaps, spam, hold, any, rows: [{t, spam, hold}]}.
"use strict";
const MIN_GAP = 60;   // ticks (0.25 s)
function blockersOf(GD, w, ev) {
  const base = GD.run(w, ev), P = base.path || [], pr = ev.filter(e => e.type === "press").map(e => e.tick).sort((a, b) => a - b);
  const rel = t => { const r = ev.find(e => e.type === "release" && e.tick > t); return r ? r.tick : t + 1; };
  const rows = [];
  for (let i = 0; i + 1 < pr.length; i++) { const a = rel(pr[i]), b = pr[i + 1]; if (b - a < MIN_GAP) continue;
    const s = P[a]; if (!s || s.mode === "wave") continue;   // the wave is all holds and releases: not a tap gap
    // spam: extra taps a quarter, half and three quarters into the gap; one that changes nothing (a tap in the air) is no way
    // at all. A gap is OPEN to spam when a tap changes the run and lives; BLOCKED otherwise. The same for the hold.
    const differs = r => (r.path || []).some((q, t) => t > a && t <= b + 60 && P[t] && Math.abs(q.y - P[t].y) > 6);
    let eff = 0, died = 0;
    for (const f of [0.25, 0.5, 0.75]) { const m = Math.round(a + (b - a) * f), list = ev.concat([{ tick: m, type: "press" }, { tick: m + 2, type: "release" }]).sort((x, y) => x.tick - y.tick);
      const r = GD.run(w, list); if (!(r.dead && r.path.length < b + 24) && !differs(r)) continue; eff++; if (r.dead && r.path.length < b + 24) died++; }
    const spam = died === eff;
    const hr = GD.run(w, ev.map(e => e.type === "release" && e.tick === a ? { tick: b - 12, type: "release" } : e).sort((x, y) => x.tick - y.tick));
    const hold = (!!hr.dead && hr.path.length < b + 24) || !differs(hr);
    rows.push({ t: +(a / 240).toFixed(2), next: b, mode: s.mode, spam, hold }); }
  const n = rows.length, f = k => n ? +(rows.filter(k).length / n).toFixed(2) : 0;
  return { gaps: n, spam: f(r => r.spam), hold: f(r => r.hold), any: f(r => r.spam || r.hold), both: f(r => r.spam && r.hold), rows };
}
// the press ticks after a blocked gap, for lib/difficulty.js scoreV2 opts.blocked
const blockedTicks = r => new Set(r.rows.filter(x => x.spam || x.hold).map(x => x.next));
module.exports = { blockersOf, blockedTicks, MIN_GAP };

if (require.main === module) {
  const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : d; }, path = require("path");
  const { GD, readGdlvl } = require("./io.js");
  if (a[0] === "gen") {
    const SG = require("./sectiongen.js"), LC = require("./layoutcheck.js"), { specOf } = LC, { build } = require("./make.js");
    const types = a.slice(1).filter((x, i, l) => !x.startsWith("--") && !(l[i - 1] || "").startsWith("--"));
    const tier = opt("--tier", "hard"), n = +opt("--seeds", 4), cols = +opt("--cols", 48), share = +opt("--share", 0.5);
    // a piece as a level with its plan as events (layoutcheck's own build, so the joins are the same as its check)
    const asLevel = z => { const S = specOf(z), lv = build(S.spec, "blockers:" + z.key, {}).level, w = GD.makeWorld(lv.objects, lv.header), p0 = GD.run(w, []).path, dx = p0[1].x - p0[0].x;
      const T0 = Math.ceil((S.x0 * 30 - p0[0].x) / dx - 1e-9), tk = c => T0 + Math.round(c * 30 / dx), ev = [];
      for (const q of z.presses || []) if (Array.isArray(q)) ev.push({ tick: tk(q[0]), type: "press" }, { tick: Math.max(tk(q[0]) + 1, tk(q[1])), type: "release" }); else ev.push({ tick: tk(q), type: "press" }, { tick: tk(q) + 1, type: "release" });
      return { w, ev }; };
    for (const t of types) { const tot = { off: [0, 0, 0, 0, 0], on: [0, 0, 0, 0, 0] };
      for (let s = 1; s <= n; s++) for (const [k, b] of [["off", 0], ["on", share]]) { let z; try { z = SG.make(t, { seed: s, tier, cols, blockers: b }); } catch (e) { continue; }
        if (!z || !z.presses || z.planOk === false) continue; const L = asLevel(Object.assign({ key: t }, z)), r = blockersOf(GD, L.w, L.ev);
        tot[k][0] += r.gaps; tot[k][1] += Math.round(r.spam * r.gaps); tot[k][2] += Math.round(r.hold * r.gaps); tot[k][3] += Math.round(r.any * r.gaps); tot[k][4] += Math.round(r.both * r.gaps); }
      const pc = (x, y) => y ? Math.round(100 * x / y) + "%" : "-";
      console.log(`${t.padEnd(13)} gaps ${tot.off[0]}: spam blocked ${pc(tot.off[1], tot.off[0])} -> ${pc(tot.on[1], tot.on[0])}, hold ${pc(tot.off[2], tot.off[0])} -> ${pc(tot.on[2], tot.on[0])}, both ${pc(tot.off[4], tot.off[0])} -> ${pc(tot.on[4], tot.on[0])}`); }
    process.exit(0); }
  const GR = require("./gravrepeat.js");
  for (const f of a.filter(x => x.endsWith(".gdlvl"))) { try {
    const L = readGdlvl(f), w = GD.makeWorld(L.level.objects, L.level.header); let ev = null;
    try { const S = require("./solutions.js").get(L.levelStr, true); if (S && S.events) ev = S.events; } catch (e) {}
    if (!ev) { try { global.window = global.window || {}; if (!window.GD_LEVELS) require("../viewer/levels.js"); const e = (window.GD_LEVELS || []).find(l => l.file && f.replace(/\\/g, "/").endsWith(l.file)); if (e && e.solution) ev = e.solution.events; } catch (e) {} }
    if (!ev) ev = GR.routeOf(f); if (!ev) { console.log(`${path.basename(f)}: no route`); continue; }
    const r = blockersOf(GD, w, ev);
    console.log(`${path.basename(f)}: ${r.gaps} gaps, spam blocked ${Math.round(r.spam * 100)}%, hold blocked ${Math.round(r.hold * 100)}%, both ${Math.round(r.both * 100)}%`);
  } catch (e) { console.log(`${f}: ${e.message}`); } }
}
