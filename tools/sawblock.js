// node tools/sawblock.js <level.gdlvl ...>
//   -> SAWS INSIDE A STRUCTURE (Evgeni 2026-11-30: "we have some saws inside structures. just put on top of the block if
//      possible, or scale it to the size so it doesnt overlap with the blocks"): every saw (a round hazard: lib/objects radius)
//      whose drawn disc (hitbox radius / 0.75, x its scale) reaches more than 4 units into a solid block (30 x 30 boxes
//      and 45-degree slopes as their solid half; slabs not counted). The generators avoid it (tools/designthemes.js sawsClear); rules.js "saw in block".
//   node tools/sawblock.js --row <spec.json> [--dry]
//   -> SAWS SET INTO A ROW OF BLOCKS (full Hellgate 2026-12-23: 24 big saws of the ball / spider pieces stood in the ceiling's
//      own row, half a disc stuck on the edge of the ceiling): the saw becomes a block of that row, and where the cell on the play's side is
//      empty a spike mounted on it, as far out as the saw reached. The caller re-runs the route.
//   Exported: check(level) -> [{x, y, id, depth}]; fix(spec) -> [{c, r, side}] (changes spec.objects).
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
// spec rows: a full-size round hazard on a whole cell with blocks left and right of it in its own row
function fix(spec) {
  const { GD } = require("./io.js"), rows = spec.objects, solid = new Set(), full = new Set(), out = [];
  const isBlock = r => r[0] === "block" || (GD.objInfo(+r[0]) || {}).kind === "solid" && +r[0] !== 1755;
  for (const r of rows) { if (!Number.isInteger(r[1]) || !Number.isInteger(r[2])) continue; const k = r[1] + "," + r[2]; if (isBlock(r)) { solid.add(k); full.add(k); } else if (r[0] === "spike" || r[0] === "slope" || (GD.objInfo(+r[0]) || {}).kind) full.add(k); }
  const add = [];
  for (let i = rows.length - 1; i >= 0; i--) { const [id, c, r, o] = rows[i], inf = GD.objInfo(+id) || {};
    if (inf.kind !== "hazard" || !(inf.r > 15) || !Number.isInteger(c) || !Number.isInteger(r) || o && (o.dx || o.dy || o.group || o.props && (o.props[32] || o.props[128]))) continue;
    if (!solid.has((c - 1) + "," + r) || !solid.has((c + 1) + "," + r)) continue;
    // the open side: nothing for two cells there, the structure (or nothing at all) on the other
    const free = d => !full.has(c + "," + (r + d)) && !full.has(c + "," + (r + 2 * d)), dn = free(-1), up = free(1), roofed = [...Array(12)].some((_, k) => solid.has(c + "," + (r + 3 + k))),   // up is the play's side only under a roof: on top of a ceiling nobody comes
      side = dn && r >= 4 ? -1 : up && (roofed || r < 4) ? 1 : 0;
    rows.splice(i, 1); add.push(["block", c, r]); if (side && r + side >= 0) add.push(side < 0 ? ["spike", c, r - 1, { rot: 180 }] : ["spike", c, r + 1]); out.push({ c, r, side }); }
  rows.push(...add); return out.reverse();
}
module.exports = { check, fix };
if (require.main === module) { const { readGdlvl } = require("./io.js"), k = process.argv.indexOf("--row");
  if (k > 0) { const fs = require("fs"), f = process.argv[k + 1], S = JSON.parse(fs.readFileSync(f, "utf8")), q = fix(S); console.log(`${f}: ${q.length} saw(s) in a row of blocks -> block + spike: ${q.map(z => z.c + "," + z.r + (z.side < 0 ? " hanging" : z.side ? " standing" : " no spike")).join("; ")}`); if (!process.argv.includes("--dry")) fs.writeFileSync(f, JSON.stringify(S)); }
  for (const f of process.argv.slice(2).filter(x => x.endsWith(".gdlvl"))) { const r = check(readGdlvl(f).level);
    console.log(`${f}: ${r.length} saw(s) inside a block`); for (const q of r.slice(0, 20)) console.log(`  block ${(q.x / 30).toFixed(1)}, row ${(q.y / 30).toFixed(1)}: ${q.depth} units in`); } }
