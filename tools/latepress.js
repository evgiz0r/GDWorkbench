#!/usr/bin/env node
// node tools/latepress.js <level.gdlvl ...>
//   -> LATE: route presses on the late edge of their timing window (Evgeni 2026-12-02 on GDLM 101's 2x spider: "solver clicking
//      way too late" -- a flip on the last tick of its platform). From the saved route's measured windows (solutions.js
//      `windows`: [kind, tick, lo, hi]): a press past 85% of its window and 12 ticks (50 ms) or less from its end. The route
//      planner keeps planned beats out of a window's last 30% (lib/natural.js) and moves ball / spider flips off a platform's
//      last tick (EDGE_MODES); rules.js "late press".
//   Exported: check(file) -> [{t, tick, lo, hi, at}]
"use strict";
function check(file) {
  const { readGdlvl } = require("./io.js"), L = readGdlvl(file), s = require("./solutions.js").get(L.levelStr, true);
  if (!s || !Array.isArray(s.windows)) return [];
  return s.windows.filter(w => w[0] === 0 && w[3] > w[2]).map(w => ({ t: +(w[1] / 240).toFixed(2), tick: w[1], lo: w[2], hi: w[3], at: +((w[1] - w[2]) / (w[3] - w[2])).toFixed(2) }))
    .filter(q => q.at > 0.85 && q.hi - q.tick <= 12);
}
module.exports = { check };
if (require.main === module) for (const f of process.argv.slice(2).filter(x => x.endsWith(".gdlvl"))) { const r = check(f);
  console.log(`${r.length ? "LATE" : "ok  "} ${f}: ${r.length} press(es) on the late edge of the window`); for (const q of r.slice(0, 12)) console.log(`   ${q.t} s: ${Math.round(q.at * 100)}% into its window, ${q.hi - q.tick} ticks before its end`); }
