// node tools/tptarget.js <level.gdlvl ...>  -- every teleport (2902 portal, 3022 trigger, 3027 orb) aims at a group that holds
// exactly ONE object. Evgeni (2026-12-15, prison escape round 6 in GD): "The prison escape level starts at 6% and dies" -- the
// start teleport's target group (2096) was also the cell gate's group, so GD sent him to a gate bar at ~6% while our sim took
// the 2064 target. GD's pick in a shared group is not modelled; never share. Flags SHARED (n objects in the target group) and
// EMPTY (no object). rules.js "teleport target"; test tests/tptarget.js.
"use strict";
const TP = { 2902: 51, 3022: 51, 3027: 51 };
function check(level) {
  const byG = new Map(), issues = [];
  for (const q of level.objects) for (const g of String((q.props && q.props[57]) || "").split(".").filter(Boolean)) byG.set(g, (byG.get(g) || 0) + 1);
  for (const q of level.objects) { const k = TP[q.id]; if (!k) continue; const g = String((q.props && q.props[k]) || "");
    if (!g || g === "0") continue; const n = byG.get(g) || 0;
    if (n === 0) issues.push(`EMPTY: teleport ${q.id} at x ${Math.round(q.x)} aims at group ${g}, which has no object`);
    else if (n > 1) issues.push(`SHARED: teleport ${q.id} at x ${Math.round(q.x)} aims at group ${g}, which holds ${n} objects (GD may pick any)`); }
  return { issues };
}
module.exports = { check };
if (require.main === module) {
  const { readGdlvl } = require("./io.js"); let bad = 0;
  for (const f of process.argv.slice(2)) { const L = readGdlvl(f), r = check(L.level || L); bad += r.issues.length;
    console.log(f + ": " + (r.issues.length ? "\n  " + r.issues.join("\n  ") : "ok")); }
  process.exitCode = bad ? 1 : 0;
}
