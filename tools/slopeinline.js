#!/usr/bin/env node
// node tools/slopeinline.js <level.gdlvl ...>  -- slopes left bare in a dressed level (no inline along them)
//
// Evgeni 2026-12-12 on RainbowRoad v4: "the slopes on the wave dont have effect its not too bad but a bit incosistent", and
// with a screenshot: "bugs in the structures where either it doesnt connect or the line has no texture at all like the other
// pieces of the structure". In a level whose flat edges carry nested inlines (several lit lines stepping in from the face),
// BARE = a slope (1338 / 1339 family, kind "slope") with fewer than 2 lit lines parallel to it (a 211 turned +-45 deg within
// 16 units of its centre). Levels with no inlines on their flat edges are skipped. rules.js "slope inline".
//   bare(level) -> [{x, y}] | null (no inline style)
"use strict";
const { GD, readGdlvl } = require("./io.js");

function bare(level) {
  const lines = [], flat = { n: 0 };
  for (const o of level.objects) { if (o.id !== 211) continue; const p = o.props || {}, rot = ((+(p[6] || o.rot || 0) % 180) + 180) % 180;
    const sy = +(p[129] || p[32] || 1);
    if (sy > 0.2) continue;   // a line, not a fill
    if (rot === 45 || rot === 135) lines.push(o); else if (rot === 0) flat.n++; }
  if (flat.n < 50) return null;
  const out = [];
  for (const o of level.objects) { const i = GD.objInfo(o.id) || {}; if (i.kind !== "slope") continue;
    const n = lines.filter(l => Math.abs(l.x - o.x) < 16 && Math.abs(l.y - o.y) < 16).length;
    if (n < 2) out.push({ x: o.x, y: o.y, n }); }
  return out;
}
module.exports = { bare };

if (require.main === module) {
  for (const f of process.argv.slice(2)) { const r = bare(readGdlvl(f).level);
    if (!r) { console.log(`${f}: no inline style, skipped`); continue; }
    console.log(`${f}: ${r.length} bare slope(s)` + r.slice(0, 8).map(q => `\n  BARE  block ${(q.x / 30).toFixed(1)} row ${(q.y / 30).toFixed(1)} (${q.n} line)`).join("")); }
}
