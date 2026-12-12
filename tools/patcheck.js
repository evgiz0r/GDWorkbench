// node tools/patcheck.js <level.gdlvl> [...]   -- patterns inside structures: clear of the outline, evenly spread
//
// Evgeni 2026-12-12 on RainbowRoad v11: "these patterns are bad / they are not evenly spread, the hit the outline. their effect
// is small". A pattern piece (minimal.js crystal worlds: channels 866 dot / 870 shine, drawn inside a block cell) must sit on a
// cell whose 8 neighbours are all structure, so it stays a block clear of the edge and its nested inlines:
//   EDGE   pieces on a cell with an open neighbour (it reaches the outline)
//   UNEVEN pattern cells off the level's 2-block lattice (random spread)
// rules.js "pattern edge". Exit 0 always.
"use strict";
const { readGdlvl, GD } = require("./io.js");
const PAT = new Set([866, 870]), OBJ = require("../lib/objects.js");
function patCheck(level) {
  const cells = new Set();
  for (const o of level.objects) { const k = (OBJ.objInfo(o.id) || {}).kind; if (k === "solid") cells.add(Math.floor(o.x / 30) + "," + Math.floor(o.y / 30)); }
  let n = 0, edge = 0, uneven = 0; const spots = [];
  for (const o of level.objects) {
    const ch = +((o.props && o.props[21]) || 0); if (!PAT.has(ch)) continue;
    const c = Math.floor(o.x / 30), r = Math.floor(o.y / 30); if (!cells.has(c + "," + r)) continue;   // not inside a structure
    n++;
    const in8 = [-1, 0, 1].every(dx => [-1, 0, 1].every(dy => cells.has((c + dx) + "," + (r + dy))));
    if (!in8) { edge++; if (spots.length < 8) spots.push({ kind: "EDGE", block: c, row: r }); }
    if (Math.abs(o.x - (c * 30 + 15)) > 8 || Math.abs(o.y - (r * 30 + 15)) > 8 || r % 2) uneven++;
  }
  return { n, edge, uneven, spots };
}
module.exports = { patCheck };
if (require.main === module) {
  const files = process.argv.slice(2);
  if (!files.length) { console.log(require("fs").readFileSync(__filename, "utf8").split("\n").filter(l => l.startsWith("//")).join("\n")); process.exit(0); }
  for (const f of files) { const r = patCheck(readGdlvl(f).level);
    console.log(`${f}: ${r.n} pattern pieces inside structures, ${r.edge} EDGE, ${r.uneven} UNEVEN`);
    for (const s of r.spots) console.log(`   ${s.kind} at block ${s.block}, row ${s.row}`); }
}
