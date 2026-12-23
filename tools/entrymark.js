// node tools/entrymark.js <level.gdlvl ...> [--json]   -- threats that come into view from off screen with no mark ahead
//
// Evgeni 2026-11-30 on GDLM 95's ship part: "lets mark where the ghost is coming from, so we can aim properly". A moving
// threat (a group that carries a hazard and something drawn, moved by triggers: a wraith, a chaser) that enters the view
// across its edge gives the player no time to line up unless something tells them where it will appear. For each such
// entry (the first moment a drawn object of the group is inside the view, coming in across an edge) this looks for a MARK:
// an object of another group that shows up (opacity under 0.05 two seconds before, over 0.3 at the check time) and is in
// view, within 130 units of that edge and 90 units of the threat's height, at some sample from MIN_LEAD s to 0.2 s before
// the entry (only threats in the air, entering 45+ units over the ground: a ground one asks for a jump's timing, not a
// place to aim) -- or deco (not a block or hazard) lying at the threat's own spot, within 45 units of where it comes in (a
// skeleton's mound) -- and small (half-size 60 or less: not a beam). Entries under the ground line do not count (hidden), nor
// threats that appear in place inside the view. NO MARK = no such object; SHORT = only in the last MIN_LEAD s.
// Uses tools/sceneview.js (the route, lib/vfx.js's moves, GD's camera). check(file, {events}) -> {name, entries, issues};
// rules.js "entry marks".
"use strict";
if (require.main === module) require("./heavy.js").claim();
const fs = require("fs"), path = require("path"), SV = require("./sceneview.js"), { GD: GDi, ONE } = require("./io.js");
const MIN_LEAD = 0.8, EDGE = 130, DY = 90, STEP = 0.05, AIR = 45;

function check(file, o = {}) {
  const P = SV.prepare(file, o), objs = P.objs, out = { name: P.R.name, file, entries: [], issues: [] };
  const hazard = i => { const k = (P.level && require("./io.js").GD.objInfo(objs[i].id) || {}).kind; return k === "hazard"; };
  const drawnSet = new Set(P.drawn);
  // threat groups: moved groups (vfx moves) holding a hazard and a drawn non-hazard
  const byG = new Map();
  objs.forEach((q, i) => { for (const g of P.V.groups[i] || []) { if (!P.V.move[g]) continue; let e = byG.get(g); if (!e) byG.set(g, e = { haz: 0, drawn: [] });
    if (hazard(i)) e.haz++; else if (drawnSet.has(i)) e.drawn.push(i); } });
  const threats = [...byG].filter(([g, e]) => e.haz && e.drawn.length >= 3 && e.drawn.length < 400).map(([g, e]) => ({ g, idx: e.drawn }));
  if (!threats.length) return out;
  // walk the run once: per sample, which threats have a drawn, visible object in view
  const seen = new Map(), T = P.endT;
  for (let t = 0; t <= T; t += STEP) { if (!ONE.inSec(t)) continue;
    const st = P.state(t), v = P.view(t, st);
    for (const th of threats) { if (seen.has(th.g)) continue;
      for (const i of th.idx) { if (P.alphaOf(i, st) < 0.3) continue; const q = require("./io.js").GD.VFX.pose(P.V, st, objs[i], i) || objs[i];
        if (q.x >= v.x0 && q.x <= v.x1 && q.y >= Math.max(0, v.y0) && q.y <= v.y1) {   // under the ground line is hidden (a buried skeleton)
          // came in across an edge: a moment before, this object was visible but outside the view (else it appeared in place)
          const t0 = Math.max(0, t - 0.25), s0 = P.state(t0), v0 = P.view(t0, s0), q0 = require("./io.js").GD.VFX.pose(P.V, s0, objs[i], i) || objs[i];
          const edge = q0.x > v0.x1 ? "right" : q0.x < v0.x0 ? "left" : q0.y > v0.y1 ? "top" : q0.y < v0.y0 ? "bottom" : null;
          seen.set(th.g, { t, edge, y: q.y, x: q.x, i }); break; } } }
  }
  const group = new Map(); for (const th of threats) group.set(th.g, new Set(th.idx));
  const threatG = new Set(threats.map(th => th.g));   // a mark is never part of a threat (another wraith fading in is not a sign)
  for (const [g, e] of seen) { if (!e.edge || e.edge === "bottom" || e.edge === "top") continue;
    if (e.y < AIR) continue;   // a threat on the ground asks for a timing (a jump), not a place to aim at: no mark needed
    const own = group.get(g); let lead = 0;
    for (let t = e.t - 0.2; t >= Math.max(0, e.t - 2.5); t -= 0.1) {   // back from the entry: how long the mark has been up without a break
      const st = P.state(t), v = P.view(t, st), stB = P.state(Math.max(0, t - 2));
      const ok = P.inView(t, st, v).some(x => { if (own.has(x.i) || !drawnSet.has(x.i) || x.a < 0.3 || hazard(x.i) || objs[x.i].id === 1816 || x.w > 60 || x.h > 60 || (P.V.groups[x.i] || []).some(q => threatG.has(q))) return false;   // a mark is small (not a laser beam)
        const nearEdge = e.edge === "right" ? x.q.x > v.x1 - EDGE : x.q.x < v.x0 + EDGE;
        const kind = (GDi.objInfo(objs[x.i].id) || {}).kind, deco = kind !== "solid" && kind !== "hazard";
        const shows = P.alphaOf(x.i, stB) < 0.05, onSpot = deco && Math.abs(x.q.x - e.x) < 45;   // a sign that appears, or deco at the very spot (a skeleton's mound)
        const hit = nearEdge && Math.abs(x.q.y - e.y) < DY && (shows || onSpot);
        if (hit && process.env.ENTRYMARK_DEBUG) console.log("  mark for", g, "at", t.toFixed(2), "obj", x.i, objs[x.i].id, JSON.stringify(P.V.groups[x.i]), Math.round(x.q.x - v.x1), Math.round(x.q.y));
        return hit; });
      if (!ok) break; lead = e.t - t;
    }
    const row = { group: g, t: +e.t.toFixed(2), edge: e.edge, y: Math.round(e.y), lead: +lead.toFixed(1) };
    out.entries.push(row);
    if (!lead) out.issues.push(`NO MARK: a threat (group ${g}) comes in at ${row.t} s from the ${e.edge} at y ${row.y} with nothing showing where`);
    else if (lead < MIN_LEAD) out.issues.push(`SHORT: the mark for group ${g} (in at ${row.t} s) shows only ${row.lead} s ahead (want ${MIN_LEAD}+)`);
  }
  return out;
}
module.exports = { check };

if (require.main === module) {
  const a = process.argv.slice(2), json = a.includes("--json"), files = a.filter(x => !x.startsWith("--"));
  if (!files.length) { console.log(fs.readFileSync(__filename, "utf8").split("\n").filter(l => l.startsWith("//")).join("\n")); process.exit(1); }
  let bad = 0;
  for (const f of files) { const r = check(f); if (json) { console.log(JSON.stringify(r)); continue; }
    if (r.issues.length) bad++;
    console.log(`${r.issues.length ? "!!" : "ok"} ${r.name}: ${r.entries.length} threat entries from off screen` + (r.entries.length ? ` (leads ${r.entries.map(e => e.lead).join(", ")} s)` : ""));
    for (const s of r.issues) console.log("   " + s); }
  if (!json) console.log(`${bad} of ${files.length} with an unmarked entry`);
}
