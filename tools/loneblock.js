// node tools/loneblock.js <level.gdlvl ...>  -- one or two blocks hanging alone in the air (rules.js "lone blocks")
//
// Evgeni on Hellgate 1:34 v24 (2026-12-21): "and fixing the bad structures all over the place". The generators block a way
// round a planned click (sectiongen forceAll, the skip blockers) with a single block in the sky; once dressed it is a small
// empty box that belongs to nothing (v25: 5 of them, v24: 7). A hazard in the air reads as what it is, so typebuild's join
// check turns each one into small saws, kept only while the route still clears (brief.loneFill === false = off).
//   lone(blocks, slopes, max = 2) -> [[[c, r], ...], ...]   (Sets of "col,row"; pieces of 1..max cells touching nothing)
//   ofLevel(GD, objects)          -> the same for a finished level (blocks a player can touch only)
//   toSaws(objects, comp)         -> spec objects with that piece's blocks swapped for saws, or null when something stands on it
"use strict";
const N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
function lone(blocks, slopes, max = 2) {
  const all = new Set([...blocks, ...slopes]), seen = new Set(), out = [];
  for (const k0 of blocks) { if (seen.has(k0)) continue; seen.add(k0);
    const q = [k0], cells = [];
    while (q.length) { const k = q.pop(); cells.push(k.split(",").map(Number)); const [c, r] = cells[cells.length - 1];
      for (const [a, b] of N4) { const n = (c + a) + "," + (r + b); if (all.has(n) && !seen.has(n)) { seen.add(n); q.push(n); } } }
    if (cells.length <= max && cells.every(c => blocks.has(c.join())) && cells.every(c => c[1] > 0)) out.push(cells.sort((a, b) => a[0] - b[0] || a[1] - b[1])); }
  return out.sort((a, b) => a[0][0] - b[0][0]);
}
function ofLevel(GD, objects) {
  const at = k => new Set(objects.filter(o => (GD.objInfo(o.id) || {}).kind === k && !(o.props && (o.props[121] === "1" || o.props[134] === "1"))).map(o => Math.floor(o.x / 30) + "," + Math.floor(o.y / 30)));
  // the insides of thick walls are hollowed when a level is dressed (tools/thin.js): what is left of the wall is no block in the air
  return lone(at("solid"), new Set([...at("slope"), ...require("./holes.js").insides(GD.objInfo, objects)]));
}
function toSaws(objects, comp) {
  const cell = new Set(comp.map(c => c.join())), near = new Set([].concat(...comp.map(([c, r]) => [[c, r + 1], [c, r - 1]])).map(c => c.join()));
  if (objects.some(o => Array.isArray(o) && near.has(o[1] + "," + o[2]) && !cell.has(o[1] + "," + o[2]))) return null;   // a spike, pad or orb goes with it
  const inC = o => Array.isArray(o) && cell.has(o[1] + "," + o[2]);
  if (objects.some(o => inC(o) && o[0] !== "block")) return null;
  return objects.filter(o => !inC(o)).concat(comp.map(([c, r]) => [1707, c, r]));
}
module.exports = { lone, ofLevel, toSaws };
if (require.main === module) {
  const { readGdlvl, GD } = require("./io.js"), fs = process.argv.slice(2).filter(x => !x.startsWith("--")); let bad = 0;
  if (!fs.length) { console.log("usage: node tools/loneblock.js <level.gdlvl ...>"); process.exit(1); }
  for (const f of fs) { const L = readGdlvl(f), r = ofLevel(GD, L.level.objects); bad += r.length;
    console.log(`${r.length ? "WARN" : "ok  "} ${L.name}: ${r.length} lone block(s) in the air${r.length ? " at blocks " + r.map(c => c[0].join(":")).join(", ") : ""}`); }
  process.exit(bad ? 1 : 0);
}
