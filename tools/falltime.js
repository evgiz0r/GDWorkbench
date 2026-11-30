// node tools/falltime.js <level.gdlvl> [...] [--lim 0.8]
//   -> how long a MISSED press takes to kill (Evgeni 2026-11-30 on ThroughHell v5.2: "if i die in the reverse mode in the cube
//      for example i just die to the top flying a lot of time and its annoying, we need to die sooner if we fall. same as we
//      would on the bottom"). Along the saved route, every cube / robot press is dropped with everything after it; the run
//      goes on with no input, and the time from the missed press to the death is its fall time. LONG = over LIM seconds (a
//      fall into the sky, or a long drop with nothing under it); UP = it happened upside down. A clear without the press is a
//      skip, not a fall (tools/skippress.js). rules.js "fall time". The generators' fix: sectiongen udCeiling (hanging spikes
//      over a cube piece's upside-down columns).
//   Exported: fallsOf(GD, world, events, o) -> [{t, secs, up, mode, long}], LIM.
"use strict";
const LIM = 0.8, MODES = new Set(["cube", "robot"]);
function fallsOf(GD, w, ev, o = {}) {
  const lim = o.lim ?? LIM, base = GD.run(w, ev), P = base.path || [], out = [];
  const presses = ev.filter(e => e.type === "press" || e.type == null);
  for (const e of presses) { const s = P[e.tick]; if (!s || !MODES.has(s.mode)) continue;
    const r = GD.run(w, ev.filter(x => x.tick < e.tick)); if (!r.dead) continue;
    const secs = ((r.path || []).length - e.tick) / 240;
    out.push({ t: +(e.tick / 240).toFixed(2), secs: +secs.toFixed(2), up: s.grav < 0, mode: s.mode, long: secs > lim }); }
  return out;
}
module.exports = { fallsOf, LIM };

if (require.main === module) {
  const a = process.argv.slice(2), lim = +(a.includes("--lim") ? a[a.indexOf("--lim") + 1] : LIM);
  const { GD, readGdlvl } = require("./io.js"), GR = require("./gravrepeat.js"), path = require("path");
  for (const f of a.filter(x => x.endsWith(".gdlvl"))) { try {
    const L = readGdlvl(f), w = GD.makeWorld(L.level.objects, L.level.header); let ev = null;
    try { const S = require("./solutions.js").get(L.levelStr, true); if (S && S.events) ev = S.events; } catch (e) {}
    if (!ev) { try { global.window = global.window || {}; if (!window.GD_LEVELS) require("../viewer/levels.js"); const e = (window.GD_LEVELS || []).find(l => l.file && f.replace(/\\/g, "/").endsWith(l.file)); if (e && e.solution) ev = e.solution.events; } catch (e) {} }
    if (!ev) ev = GR.routeOf(f); if (!ev) { console.log(`${path.basename(f)}: no route`); continue; }
    const fs = fallsOf(GD, w, ev, { lim }), bad = fs.filter(q => q.long);
    console.log(`${path.basename(f)}: ${fs.length} missed presses, ${bad.length} LONG (over ${lim} s)${fs.length ? `, longest ${Math.max(...fs.map(q => q.secs))} s` : ""}`);
    for (const q of bad.slice(0, 12)) console.log(`  LONG ${q.secs} s at ${q.t} s (${q.mode}${q.up ? ", upside down" : ""})`);
  } catch (e) { console.log(`${f}: ${e.message}`); } }
}
