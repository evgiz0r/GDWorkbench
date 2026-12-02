// node tools/sawblock.js <level.gdlvl ...>
//   -> SAWS INSIDE A STRUCTURE (Evgeni 2026-11-30: "we have some saws inside structures. just put on top of the block if
//      possible, or scale it to the size so it doesnt overlap with the blocks"): every saw (a round hazard: lib/objects radius)
//      whose drawn disc (hitbox radius / 0.75, x its scale) reaches more than 4 units into a solid block (30 x 30 boxes
//      and 45-degree slopes as their solid half; slabs not counted). The generators avoid it (tools/designthemes.js sawsClear); rules.js "saw in block".
//   Exported: check(level) -> [{x, y, id, depth}].
"use strict";
function check(level) {
  const { GD } = require("./io.js"), out = [];
  const solids = level.objects.filter(o => { const i = GD.objInfo(o.id) || {}; return i.kind === "solid" && (i.w || 30) >= 29 && (i.h || 30) >= 29; });
  // 45-degree slopes as their solid half (GDLM 101 regen 2026-12-02: a saw 5 units into a slope's foot passed): the square
  // corner of a plain slope is bottom-right, a flip mirrors it, each quarter turn moves it clockwise (as lib/physics.js)
  const { triDist } = require("./designthemes.js"), slopes = [];
  for (const o of level.objects) { const i = GD.objInfo(o.id) || {}; if (i.kind !== "slope" || i.rise !== 1) continue;
    let cx = o.flipX ? 0 : 1, cy = o.flipY ? 1 : 0; const q = ((Math.round((+o.rot || 0) / 90) % 4) + 4) % 4;
    for (let k = 0; k < q; k++) [cx, cy] = [cy === 0 ? 0 : 1, cx === 0 ? 1 : 0];
    const X = v => o.x - 15 + v * 30, Y = v => o.y - 15 + v * 30;
    slopes.push({ x: o.x, y: o.y, tri: [[X(cx), Y(cy)], [X(1 - cx), Y(cy)], [X(cx), Y(1 - cy)]] }); }
  for (const o of level.objects) { const i = GD.objInfo(o.id) || {}; if (i.kind !== "hazard" || !i.r) continue;
    const s = +((o.props || {})[32] || 1), R = i.r / 0.75 * s;
    let depth = 0;
    for (const b of solids) { if (Math.abs(b.x - o.x) > R + 15 || Math.abs(b.y - o.y) > R + 15) continue;
      const dx = Math.max(b.x - 15 - o.x, 0, o.x - b.x - 15), dy = Math.max(b.y - 15 - o.y, 0, o.y - b.y - 15); depth = Math.max(depth, R - Math.hypot(dx, dy)); }
    for (const T of slopes) { if (Math.abs(T.x - o.x) > R + 15 || Math.abs(T.y - o.y) > R + 15) continue; depth = Math.max(depth, R - triDist(o.x, o.y, T.tri)); }
    if (depth > 4) out.push({ x: o.x, y: o.y, id: o.id, depth: +depth.toFixed(1) }); }
  return out;
}
module.exports = { check };
if (require.main === module) { const { readGdlvl } = require("./io.js");
  for (const f of process.argv.slice(2).filter(x => x.endsWith(".gdlvl"))) { const r = check(readGdlvl(f).level);
    console.log(`${f}: ${r.length} saw(s) inside a block`); for (const q of r.slice(0, 20)) console.log(`  block ${(q.x / 30).toFixed(1)}, row ${(q.y / 30).toFixed(1)}: ${q.depth} units in`); } }
