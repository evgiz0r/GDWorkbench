// node tools/sawblock.js <level.gdlvl ...>
//   -> SAWS INSIDE A STRUCTURE (Evgeni 2026-11-30: "we have some saws inside structures. just put on top of the block if
//      possible, or scale it to the size so it doesnt overlap with the blocks"): every saw (a round hazard: lib/objects radius)
//      whose drawn disc (hitbox radius / 0.75, x its scale) reaches more than 4 units into a solid block (30 x 30 boxes
//      only; slopes and slabs not counted). The generators avoid it (tools/designthemes.js sawsClear); rules.js "saw in block".
//   Exported: check(level) -> [{x, y, id, depth}].
"use strict";
function check(level) {
  const { GD } = require("./io.js"), out = [];
  const solids = level.objects.filter(o => { const i = GD.objInfo(o.id) || {}; return i.kind === "solid" && (i.w || 30) >= 29 && (i.h || 30) >= 29; });
  for (const o of level.objects) { const i = GD.objInfo(o.id) || {}; if (i.kind !== "hazard" || !i.r) continue;
    const s = +((o.props || {})[32] || 1), R = i.r / 0.75 * s;
    let depth = 0;
    for (const b of solids) { if (Math.abs(b.x - o.x) > R + 15 || Math.abs(b.y - o.y) > R + 15) continue;
      const dx = Math.max(b.x - 15 - o.x, 0, o.x - b.x - 15), dy = Math.max(b.y - 15 - o.y, 0, o.y - b.y - 15); depth = Math.max(depth, R - Math.hypot(dx, dy)); }
    if (depth > 4) out.push({ x: o.x, y: o.y, id: o.id, depth: +depth.toFixed(1) }); }
  return out;
}
module.exports = { check };
if (require.main === module) { const { readGdlvl } = require("./io.js");
  for (const f of process.argv.slice(2).filter(x => x.endsWith(".gdlvl"))) { const r = check(readGdlvl(f).level);
    console.log(`${f}: ${r.length} saw(s) inside a block`); for (const q of r.slice(0, 20)) console.log(`  block ${(q.x / 30).toFixed(1)}, row ${(q.y / 30).toFixed(1)}: ${q.depth} units in`); } }
