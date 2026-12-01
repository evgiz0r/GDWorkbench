#!/usr/bin/env node
// Usage: node tools/floorskip.js <level.gdlvl ...>
// A floor skip: a floor of hazards with a free cell between them (h . h . h) under a stretch the saved route flies or climbs
// over (2+ rows up) -- a cube drops to the floor and hops along it, skipping the planned way (Evgeni 2026-11-30, ThroughHell's
// first 5 s: "the "intended" way is a skip on the floor", "need those floors unskillpable"). typebuild fills such cells
// (brief.floorFill). check(level, path) -> {spots: [{block}]}; rules.js "floor skip".
const OBJ = require("../lib/objects.js");

function check(level, path, GD) {
  const low = new Map();
  for (const st of path || []) { const c = Math.floor((GD ? GD.progressX(st) : st.x) / 30), y = GD ? GD.worldXY(st)[1] : st.y; low.set(c, Math.min(low.has(c) ? low.get(c) : 1e9, y)); }
  const haz = new Set(), solid = new Set();
  for (const o of level.objects) { const k = (OBJ.objInfo(o.id) || {}).kind, c = Math.floor(o.x / 30);
    if (k === "hazard" && o.y < 25) haz.add(c); else if ((k === "solid" || k === "slope") && o.y < 30) solid.add(c); }
  const spots = [];
  for (const c of haz) { const g = c + 1; if (haz.has(g) || solid.has(g) || !haz.has(c + 2)) continue;
    if ([g - 1, g, g + 1].some(cc => (low.has(cc) ? low.get(cc) : 1e9) < 75)) continue;
    spots.push({ block: g }); }
  spots.sort((a, b) => a.block - b.block);
  return { spots };
}
module.exports = { check };

if (require.main === module) {
  const io = require("./io.js"), GD = io.GD;
  for (const f of process.argv.slice(2).filter(f => f.endsWith(".gdlvl"))) {
    const L = io.readGdlvl(f), sol = require("./solutions.js").get(L.levelStr, true);
    if (!sol || !sol.events) { console.log(`?     ${L.name}: no saved route`); continue; }
    const r = check(L.level, GD.run(GD.makeWorld(L.level.objects, L.level.header), sol.events).path, GD);
    console.log(`${r.spots.length ? "SKIP " : "ok   "} ${L.name}: ${r.spots.length} free floor cell(s) between hazards under the route${r.spots.length ? ": blocks " + r.spots.slice(0, 20).map(s => s.block).join(", ") : ""}`); }
}
