// node tools/releasewin.js <level.gdlvl> [...] [--short 120]
//      node tools/releasewin.js gen <type ...> [--tier hard] [--seeds 3] [--cols 48] [--quick 1]
//   -> THE RELEASE WINDOW of every press: how long the button may stay down before it changes the run (Evgeni 2026-11-30: "its
//      a "known" difficulty spike if you click and have to release not to jump again. for example from a blue orb. if the blue
//      orb is close to the ground its sometimes really really hard"). Along the saved route, each cube / robot / ball / spider
//      press's release is moved later in 8-tick steps (33 ms) until the run dies; the release window is the press to the last
//      release that still clears (capped at the next press, or MAX_MS: "open"). A short window means the player must let go
//      fast: a held press through a landing jumps (or flips) again. SHORT = under --short ms (default SHORT_MS).
//      gen: generated pieces with and without sectiongen's quick flips (opts.quickFlip: a blue / green orb's flip landing a
//      column later, the orb piece my-mwz2haf0; typebuild asks at hard+).
//   Exported: releaseOf(GD, world, events, o) -> [{tick, t, mode, ms, open}], SHORT_MS, MAX_MS.
"use strict";
const SHORT_MS = 120, MAX_MS = 600, STEP = 8, MODES = new Set(["cube", "robot", "ball", "spider"]);
const msOf = t => Math.round(t / 240 * 1000);
function releaseOf(GD, w, ev, o = {}) {
  ev = ev.slice().sort((a, b) => a.tick - b.tick);
  const base = GD.run(w, ev), P = base.path || [], end = P.length, out = [];
  const clears = list => { const r = GD.run(w, list); return !r.dead && (r.path || []).length >= end - 2; };
  if (base.dead) return out;
  for (let i = 0; i < ev.length; i++) { const e = ev[i]; if (e.type !== "press") continue; const s = P[e.tick]; if (!s || !MODES.has(s.mode)) continue;
    const ri = ev.findIndex((x, k) => k > i && x.type === "release"); if (ri < 0) continue;
    const nxt = ev.find((x, k) => k > i && x.type === "press"), cap = Math.min(nxt ? nxt.tick - 2 : end, e.tick + MAX_MS * 0.24);
    let ok = ev[ri].tick, open = true;
    for (let t = ev[ri].tick + STEP; t <= cap; t += STEP) { const list = ev.map((x, k) => k === ri ? { tick: t, type: "release" } : x);
      if (clears(list)) ok = t; else { open = false; break; } }
    out.push({ tick: e.tick, t: +(e.tick / 240).toFixed(2), mode: s.mode, ms: msOf(ok - e.tick), open }); }
  return out;
}
// press tick -> release window ms (closed windows only), for lib/difficulty.js scoreV2 opts.release
const releaseMap = rows => new Map(rows.filter(r => !r.open).map(r => [r.tick, r.ms]));
module.exports = { releaseOf, releaseMap, SHORT_MS, MAX_MS };

if (require.main === module) {
  const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : d; }, path = require("path");
  const { GD, readGdlvl } = require("./io.js"), short = +opt("--short", SHORT_MS);
  const sum = rows => { const c = rows.filter(r => !r.open), s = c.filter(r => r.ms < short); return { n: rows.length, closed: c.length, short: s.length, min: c.length ? Math.min(...c.map(r => r.ms)) : null }; };
  if (a[0] === "gen") {
    const SG = require("./sectiongen.js"), { specOf } = require("./layoutcheck.js"), { build } = require("./make.js");
    const types = a.slice(1).filter((x, i, l) => !x.startsWith("--") && !(l[i - 1] || "").startsWith("--"));
    const tier = opt("--tier", "hard"), n = +opt("--seeds", 3), cols = +opt("--cols", 48), rel = +opt("--quick", 1);
    const asLevel = z => { const S = specOf(z), lv = build(S.spec, "releasewin:" + z.key, {}).level, w = GD.makeWorld(lv.objects, lv.header), p0 = GD.run(w, []).path, dx = p0[1].x - p0[0].x;
      const T0 = Math.ceil((S.x0 * 30 - p0[0].x) / dx - 1e-9), tk = c => T0 + Math.round(c * 30 / dx), ev = [];
      for (const q of z.presses || []) if (Array.isArray(q)) ev.push({ tick: tk(q[0]), type: "press" }, { tick: Math.max(tk(q[0]) + 1, tk(q[1])), type: "release" }); else ev.push({ tick: tk(q), type: "press" }, { tick: tk(q) + 1, type: "release" });
      return { w, ev }; };
    for (const t of types) { const tot = { off: [], on: [] };
      for (let s = 1; s <= n; s++) for (const [k, r] of [["off", 0], ["on", rel]]) { let z; try { z = SG.make(t, { seed: s, tier, cols, quickFlip: r }); } catch (e) { continue; }
        if (!z || !z.presses || z.planOk === false) continue; const L = asLevel(Object.assign({ key: t }, z)); tot[k].push(...releaseOf(GD, L.w, L.ev)); }
      const f = x => { const q = sum(x); return `${q.short}/${q.closed} short of ${q.n}${q.min != null ? `, min ${q.min} ms` : ""}`; };
      console.log(`${t.padEnd(13)} off: ${f(tot.off)}   on (quickFlip ${rel}): ${f(tot.on)}`); }
    process.exit(0); }
  const GR = require("./gravrepeat.js");
  for (const f of a.filter(x => x.endsWith(".gdlvl"))) { try {
    const L = readGdlvl(f), w = GD.makeWorld(L.level.objects, L.level.header); let ev = null;
    try { const S = require("./solutions.js").get(L.levelStr, true); if (S && S.events) ev = S.events; } catch (e) {}
    if (!ev) { try { global.window = global.window || {}; if (!window.GD_LEVELS) require("../viewer/levels.js"); const e = (window.GD_LEVELS || []).find(l => l.file && f.replace(/\\/g, "/").endsWith(l.file)); if (e && e.solution) ev = e.solution.events; } catch (e) {} }
    if (!ev) ev = GR.routeOf(f); if (!ev) { console.log(`${path.basename(f)}: no route`); continue; }
    const rows = releaseOf(GD, w, ev), q = sum(rows);
    console.log(`${path.basename(f)}: ${q.n} presses, ${q.closed} with a closed release window, ${q.short} SHORT (under ${short} ms)${q.min != null ? `, shortest ${q.min} ms` : ""}`);
    for (const r of rows.filter(r => !r.open && r.ms < short).slice(0, 12)) console.log(`  SHORT ${r.ms} ms at ${r.t} s (${r.mode})`);
  } catch (e) { console.log(`${f}: ${e.message}`); } }
}
