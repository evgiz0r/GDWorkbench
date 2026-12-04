// usage: node tools/snowtidy.js <in.gdlvl | lpwork.json> <out.gdlvl> -- tidy a hand-edited layout without changing what it means
// (Evgeni 2026-12-04, Snow Games: "the spikes im placing are not aligned, but smoothen out any wierd stuff in the layout"):
//   - every play object on its cell centre (x = 30c + 15, y = 30r + 15; a pad keeps its own drop), nearest cell wins;
//   - one play object per cell (a later copy of the same thing is dropped; a hazard inside a block goes);
//   - a gravity wall within 3 blocks of a speed gate moves onto it (stackSpeed);
//   - a lone 1-cell hole in a straight spike wall (spike left and right, nothing else there, the run does not need it) is left:
//     the 3D look joins those into one wall anyway (lib/snow3d.js hazRuns).
// Prints what moved. The caller re-checks the route (tools/routefix.js).
"use strict";
const fs = require("fs"), { GD, readGdlvl, writeGdlvl } = require("./io.js");
function tidy(lv) { const log = { snapped: 0, dup: 0, inBlock: 0 };
  const play = o => { const d = GD.objInfo(o.id); return d && d.kind !== "decoration" && d.kind !== "trigger"; };
  const kind = o => (GD.objInfo(o.id) || {}).kind;
  for (const o of lv.objects) { if (!play(o)) continue; const inf = GD.objInfo(o.id); if (inf && inf.hit && inf.hit.h > 40) continue;   // tall portals stay where their band is
    const dy = o.id === 35 || o.id === 67 || o.id === 140 || o.id === 1332 || o.id === 3005 ? -13 : 0;   // pads sit low in their cell
    const x = Math.round((o.x - 15) / 30) * 30 + 15, y = Math.round((o.y - dy - 15) / 30) * 30 + 15 + dy;
    if (Math.abs(x - o.x) > 0.01 || Math.abs(y - o.y) > 0.01) { o.x = x; o.y = y; log.snapped++; } }
  const solid = new Set(lv.objects.filter(o => kind(o) === "solid" || kind(o) === "slope").map(o => Math.floor(o.x / 30) + "," + Math.floor(o.y / 30)));
  const seen = new Set();
  lv.objects = lv.objects.filter(o => { if (!play(o)) return true; const cell = Math.floor(o.x / 30) + "," + Math.floor(o.y / 30), k = o.id + "@" + cell;
    if (seen.has(k)) { log.dup++; return false; } seen.add(k);
    if (kind(o) === "hazard" && solid.has(cell)) { log.inBlock++; return false; } return true; });
  // a gravity wall next to a speed gate goes onto it, one gate with both signs (Evgeni 2026-12-04: "can you unite that x1 portal with
  // the normal gravity"; tools/snowfit.js --stack does it for mode portals, a layout edited after it lost it)
  log.stacked = stackSpeed(lv);
  return log; }
const SPEED = new Set([200, 201, 202, 203, 1334]), GRAV = new Set([10, 11]);
function stackSpeed(lv, D = 90) { let n = 0;
  for (const sp of lv.objects.filter(o => SPEED.has(o.id))) for (const g of lv.objects.filter(o => GRAV.has(o.id) && Math.abs(o.x - sp.x) <= D && o.x !== sp.x)) { g.x = sp.x; n++; }
  return n; }
module.exports = { tidy, stackSpeed };
if (require.main === module) { const [, , f, out] = process.argv;
  let rec, lv; if (f.endsWith(".json")) { const d = JSON.parse(fs.readFileSync(f, "utf8")); lv = GD.parseLevel(d.level); rec = GD.newRecord("GDLM Snow Games", ""); }   // the GD name stays fixed (the editor's layout names are not level names: a new name installs as a second level)
  else { const r = readGdlvl(f); rec = r.rec; lv = r.level; }
  const log = tidy(lv); writeGdlvl(out, rec, lv); console.log("tidy:", JSON.stringify(log), "->", out); }
