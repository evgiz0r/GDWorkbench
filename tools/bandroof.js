// node tools/bandroof.js [level.gdlvl ...]   (no args: every levels/gdlm_*.gdlvl with a saved route)
//   -> band edges the route leans on with no block behind them: a roof (or a raised floor) that exists only as the mode's band.
//
// Evgeni 2026-11-30 on HouseAdventure's ball room: "im sliding on the top with the ball and the things dont kill me, it looks
// like we dont "Reach" the end of the corridor". The autorun probe log showed why: after the TV exit (teleports 2902 -> 2064 at
// row 0, a ball portal at y 45) GD's ball had its roof at y 320, our sim's band at 240. The ball rested 80 units over every
// far-wall thing (spikes at row 7, hanging from the band roof). Where GD puts a band is not fully known (portal height, a
// teleport just before, zoom?), so a route that rides a band edge the level relies on -- hazards hung on it -- is a guess.
// The fix is a solid edge: blocks on the roof row (and the floor row when the band floor is above the ground).
//   EDGE   the route touches the band's roof (or a floor above 0) for 0.3 s+ in ship / ufo / wave / swing / ball / spider, with
//          no solid on the row past it at most of those ticks
//   HUNG   hazards hang within 2 rows of such an edge in that stretch (they are placed for a roof GD may not have)
// HUNG / WARN, never a hard FAIL until the band lab (LABS.md) says when GD moves a band edge. In tools/rules.js ("band roof"). check(file) -> {name, issues: [{sev, what}], rows}
"use strict";
if (require.main === module) require("./heavy.js").claim();
const fs = require("fs"), path = require("path"), { GD, readGdlvl } = require("./io.js"), SV = require("./sceneview.js");
const TPS = 240, BANDED = new Set(["ship", "ufo", "wave", "swing", "ball", "spider"]), MIN = 0.3 * TPS;

function check(file, o = {}) {
  const R = o.level ? { level: o.level, name: o.name || "level" } : readGdlvl(file), level = R.level, res = { name: R.name || path.basename(file || ""), file, issues: [], rows: [] };
  const route = o.events ? { events: o.events } : SV.routeOf(file, R), ev = (route.events || []).filter(e => e && typeof e === "object");
  if (!ev.length) { res.rows.push("no route"); return res; }
  const w = GD.makeWorld(level.objects, level.header), p = GD.run(w, ev).path;
  const solids = level.objects.filter(q => GD.objInfo(q.id).kind === "solid"), hazards = level.objects.filter(q => GD.objInfo(q.id).kind === "hazard");
  const byCol = new Map(); for (const q of solids) { const c = Math.floor(q.x / 30); if (!byCol.has(c)) byCol.set(c, []); byCol.get(c).push(q); }
  const solidAt = (x, y0, y1) => (byCol.get(Math.floor(x / 30)) || []).some(q => q.y > y0 && q.y < y1);
  // runs of ticks on one band edge
  const runs = []; let cur = null;
  for (let k = 0; k < p.length; k++) { const s = p[k];
    let edge = null;
    if (BANDED.has(s.mode) && !s.freeMode && isFinite(s.ceilY)) {
      if (s.y >= s.ceilY - 17) edge = "roof"; else if (s.floorY > 0 && s.y <= s.floorY + 17) edge = "floor"; }
    const key = edge && `${edge}:${s.ceilY}:${s.floorY}`;
    if (key && cur && cur.key === key && k === cur.k1 + 1) { cur.k1 = k; cur.n++; if (!solidAt(s.x, edge === "roof" ? s.ceilY : s.floorY - 30, edge === "roof" ? s.ceilY + 30 : s.floorY)) cur.bare++; }
    else if (key) { cur = { key, edge, k0: k, k1: k, n: 1, bare: 0, ceil: s.ceilY, floor: s.floorY, mode: s.mode }; runs.push(cur);
      if (!solidAt(s.x, edge === "roof" ? s.ceilY : s.floorY - 30, edge === "roof" ? s.ceilY + 30 : s.floorY)) cur.bare++; }
  }
  for (const r of runs) { if (r.n < MIN || r.bare < 0.5 * r.n) continue;
    const x0 = p[r.k0].x, x1 = p[r.k1].x, lineY = r.edge === "roof" ? r.ceil : r.floor;
    // hazards hung on that edge further on in the same band (the stretch until the mode or band changes)
    let k2 = r.k1; while (k2 + 1 < p.length && p[k2 + 1].mode === r.mode && p[k2 + 1].ceilY === r.ceil) k2++;
    const xe = p[k2].x, hung = hazards.filter(q => q.x >= x0 && q.x <= xe && (r.edge === "roof" ? q.y < lineY && q.y >= lineY - 60 : q.y > lineY && q.y <= lineY + 60)).length;
    res.issues.push({ sev: hung ? "HUNG" : "WARN", edge: r.edge, lineY, x0, xe, what: `${(r.k0 / TPS).toFixed(2)}-${(r.k1 / TPS).toFixed(2)} s, blocks ${(x0 / 30).toFixed(0)}-${(x1 / 30).toFixed(0)}, ${r.mode}: rides the band ${r.edge} at y ${lineY} with no block on it` +
      (hung ? `; ${hung} hazard(s) hang on that ${r.edge} up to block ${(xe / 30).toFixed(0)}: GD may put the ${r.edge} elsewhere (HouseAdventure's ball: 320, not 240) -- put solid blocks on row ${r.edge === "roof" ? lineY / 30 : lineY / 30 - 1}` : "") }); }
  res.rows.push(`${runs.length} edge ride(s), ${res.issues.length} without a block`);
  return res;
}
// solidify(level, events) -> {added, spans}: the fix for each EDGE / HUNG stretch -- solid blocks on the band edge's row from the
// ride's start to the end of the band (hazards hung there now hang on a real block, wherever GD puts the band), each run covered
// by one 211 in the blocks' own colour (tools/bareblocks.js) on T1. The caller re-runs the route.
// o.all (Evgeni 2026-11-30 on TowerOfSkill v15 floor 1: "there is room for fly about us in the structures ... need to either make
// sure its the roof with vision or thats its blocked"): every flying stretch (ship / ufo / wave / swing) gets its band's roof as a
// solid row (and its floor when the band floor is off the ground), whether the route rides it or not -- the space a flyer can
// reach looks closed
function stretches(level, events) {
  const p = GD.run(GD.makeWorld(level.objects, level.header), events).path, out = []; let cur = null;
  for (const s of p) { const fly = ["ship", "ufo", "wave", "swing", "ball", "spider"].includes(s.mode) && !s.freeMode && isFinite(s.ceilY);   // ball / spider too (2026-12-19: a spider rode the random tower's bare band roof 13.6 s)
    const key = fly && `${s.mode}:${s.ceilY}:${s.floorY}`;
    if (key && cur && cur.key === key) cur.xe = s.x; else { cur = key ? { key, x0: s.x, xe: s.x, ceil: s.ceilY, floor: s.floorY } : null; if (cur) out.push(cur); } }
  const iss = []; for (const c of out) { if (c.xe - c.x0 < 60) continue; iss.push({ edge: "roof", lineY: c.ceil, x0: c.x0, xe: c.xe }); if (c.floor > 0) iss.push({ edge: "floor", lineY: c.floor, x0: c.x0, xe: c.xe }); }
  return iss;
}
// o.only: one stretch from stretches() (tools/towerseal.js keeps each band edge on its own)
function solidify(level, events, o = {}) {
  const r = o.only ? { issues: [o.only] } : o.all ? { issues: stretches(level, events) } : check(null, { level, events }), added = [], spans = [];
  const solids = level.objects.filter(q => GD.objInfo(q.id).kind === "solid"), have = new Set(solids.map(q => Math.round(q.x / 30) + ":" + Math.round((q.y - 15) / 30)));
  // o.outside: the row wholly outside the band (a band edge off the 30-unit grid -- GDLM 111's ship roof at y 1658.57 -- gets
  // its nearest row 8.6 units INSIDE the band, which kills a route that rides that edge; outside, it never can)
  for (const q of r.issues) { const row = q.edge === "roof" ? (o.outside ? Math.ceil(q.lineY / 30 - 1e-6) : Math.round(q.lineY / 30)) : (o.outside ? Math.floor(q.lineY / 30 + 1e-6) : Math.round(q.lineY / 30)) - 1, cy = row * 30 + 15;
    const near = solids.filter(b => Math.abs(b.y - cy) < 200 && b.x > q.x0 - 300 && b.x < q.xe + 300 && (b.props || {})["21"]), ch = near.length ? near[0].props["21"] : null;
    let run = null; const flush = () => { if (!run) return; const w = run[1] - run[0] + 30, mx = (run[0] + run[1]) / 2;
      added.push({ id: 211, x: mx, y: cy, rot: 0, flipX: false, flipY: false, props: { 21: ch || "1", 24: "1", 25: "6", 128: String(w / 30) } }); run = null; };
    for (let c = Math.floor(q.x0 / 30) - 1; c <= Math.ceil(q.xe / 30) + 1; c++) { const x = c * 30 + 15;
      if (have.has(c + ":" + row)) { flush(); continue; }
      added.push({ id: 1, x, y: cy, rot: 0, flipX: false, flipY: false, props: ch ? { 21: ch } : {} }); have.add(c + ":" + row);
      if (run && x - run[1] < 31) run[1] = x; else { flush(); run = [x, x]; } }
    flush(); spans.push(`${q.edge} y ${q.lineY}, blocks ${Math.round(q.x0 / 30)}-${Math.round(q.xe / 30)}`); }
  return { added, spans };
}
module.exports = { check, solidify, stretches };

if (require.main === module) {
  const a = process.argv.slice(2), R = path.join(__dirname, "..");
  let files = a.filter(x => !x.startsWith("--"));
  if (!files.length) files = fs.readdirSync(path.join(R, "levels")).filter(f => /^gdlm_.*\.gdlvl$/.test(f)).map(f => path.join(R, "levels", f));
  let bad = 0;
  for (const f of files) { let r; try { r = check(f); } catch (e) { console.log(`${path.basename(f)}: error ${e.message}`); continue; }
    if (r.issues.some(q => q.sev === "HUNG")) bad++;
    console.log(`${r.name}: ${r.issues.length ? r.issues.length + " issue(s)" : "ok"}  (${r.rows.join("; ")})`);
    for (const q of r.issues) console.log(`  ${q.sev}  ${q.what}`); }
  process.exit(bad ? 1 : 0);
}
