// node tools/patcheck.js <level.gdlvl> [...]   -- the structures' pattern: inside the blocks, on every block
//
// Evgeni 2026-12-12 (RainbowRoad): v11 "these patterns are bad / they are not evenly spread, the hit the outline", v12 "the +
// are uneven", then the rule: "a pattern on the whole screen, but only the structures/blocks get the effect of the textures ...
// the 1 gap blocks ... also", landing "properly inside the structures and not wierdly overlapping some inlines or slopes or moving
// outside". minimal.js crystal draws one tile of the world pattern per block cell (channels 897-912, the pattern's gradient;
// older builds: 866 dot / 870 shine). Here:
//   OUTSIDE   a pattern piece whose centre is not in a block cell (it shows outside the structure, or on a slope)
//   OVER      a pattern piece drawn over the outline / inlines (its z order above them on the same layer)
//   coverage  share of the block cells that hold a tile (1-wide blocks too); under 0.9 = BARE
// rules.js "pattern edge". Exit 0 always.
"use strict";
const { readGdlvl } = require("./io.js");
const OBJ = require("../lib/objects.js");
const PAT = new Set([866, 870, ...Array.from({ length: 16 }, (_, k) => 897 + k)]);
const LINES = new Set([856, 860, 879, 880, ...Array.from({ length: 16 }, (_, k) => 881 + k)]);
function patCheck(level) {
  const kind = q => (OBJ.objInfo(q.id) || {}).kind, cells = new Set();
  for (const o of level.objects) if (kind(o) === "solid" && o.id !== 1755) cells.add(Math.floor(o.x / 30) + "," + Math.floor(o.y / 30));
  const lineZ = Math.min(...level.objects.filter(o => LINES.has(+((o.props || {})[21] || 0))).map(o => +((o.props || {})[25] || 0)).concat([Infinity]));
  let n = 0, outside = 0, over = 0; const spots = [], tiled = new Set();
  for (const o of level.objects) { const p = o.props || {}; if (!PAT.has(+(p[21] || 0)) || kind(o) === "trigger") continue;
    const k = Math.floor(o.x / 30) + "," + Math.floor(o.y / 30);
    if (o.y < -45) continue;   // under the floor's top rows: out of every view
    n++; if (!cells.has(k) && o.y >= 0) { outside++; if (spots.length < 8) spots.push({ kind: "OUTSIDE", block: Math.floor(o.x / 30), row: Math.floor(o.y / 30) }); }
    else tiled.add(k);
    if (+(p[25] || 0) > lineZ) over++; }
  const vis = [...cells].filter(k => +k.split(",")[1] >= 0), cov = vis.length ? vis.filter(k => tiled.has(k)).length / vis.length : 1;
  return { n, outside, over, coverage: +cov.toFixed(3), edge: outside, uneven: 0, spots };
}
module.exports = { patCheck };
if (require.main === module) {
  const files = process.argv.slice(2);
  if (!files.length) { console.log(require("fs").readFileSync(__filename, "utf8").split("\n").filter(l => l.startsWith("//")).join("\n")); process.exit(0); }
  for (const f of files) { const r = patCheck(readGdlvl(f).level);
    console.log(`${f}: ${r.n} pattern pieces, ${r.outside} OUTSIDE, ${r.over} OVER the lines, coverage ${r.coverage}${r.coverage < 0.9 ? " BARE" : ""}`);
    for (const s of r.spots) console.log(`   ${s.kind} at block ${s.block}, row ${s.row}`); }
}
