#!/usr/bin/env node
// Usage: node tools/holes.js <level.gdlvl ...> [--max 2]
// Holes cut into a solid run: 1-2 empty cells with solid blocks / slopes on both sides in the same row and solid behind
// them (below for a floor, above for a ceiling) -- a notch that reads as a merge bug and gives a flyer an edge to die on
// (Evgeni 2026-11-30, ThroughHell v5.6 at 80%: "there is a hole after the tranistion ( like some merge bug that feels the
// corridor is a hole ) and i insta die there on the floor with the ship"; the cause was typebuild's grace pass taking
// blocks out of the middle of a floor). check(level) -> {holes: [{block, row, w}]}; rules.js "holes".
const OBJ = require("../lib/objects.js");

function check(level, o = {}) {
  const max = o.max || 2, cell = new Set();
  for (const q of level.objects) { const k = (OBJ.objInfo(q.id) || {}).kind; if (k !== "solid" && k !== "slope") continue;
    const p = q.props || {}; if (+(p[32] || 1) !== 1 || p[128] || p[129]) continue;   // scaled pieces: not on the grid
    cell.add(Math.floor(q.x / 30) + "," + Math.floor(q.y / 30)); }
  // a hazard behind the gap counts too (GDLM 101 regen, Evgeni 2026-12-02: "wierd gap in structure, cant fall through. better
  // fill such" -- a 1-cell gap in a floor over a spike row); typebuild fillSlits fills them as the level is joined
  const haz = new Set(); for (const q of level.objects) if ((OBJ.objInfo(q.id) || {}).kind === "hazard") haz.add(Math.floor(q.x / 30) + "," + Math.floor(q.y / 30));
  // the ground (row -1) is behind a floor too, and a slit two rows deep (a hole over a hole) is one slit: rows bottom-up
  const slit = new Set(), has = (c, r) => cell.has(c + "," + r), back = (c, r) => r < 0 || has(c, r) || haz.has(c + "," + r) || slit.has(c + "," + r), holes = [];
  for (const key of [...cell].sort((a, b) => +a.split(",")[1] - +b.split(",")[1])) { const [c, r] = key.split(",").map(Number);
    for (let w = 1; w <= max; w++) {   // a solid at c, w empty cells, a solid at c + w + 1
      if (!has(c + w + 1, r)) continue; let empty = true; for (let i = 1; i <= w; i++) if (has(c + i, r)) empty = false; if (!empty) break;
      let floor = true, ceil = true; for (let i = 1; i <= w; i++) { if (!back(c + i, r - 1)) floor = false; if (!back(c + i, r + 1)) ceil = false; }
      if (floor || ceil) { holes.push({ block: c + 1, row: r, w, side: floor ? "floor" : "ceiling" }); for (let i = 1; i <= w; i++) slit.add((c + i) + "," + r); }
      break; } }
  holes.sort((a, b) => a.block - b.block || a.row - b.row);
  return { holes };
}
module.exports = { check };

if (require.main === module) {
  const { readGdlvl } = require("./io.js"), a = process.argv.slice(2), mi = a.indexOf("--max"), max = mi >= 0 ? +a[mi + 1] : 2;
  const files = a.filter((f, i) => f.endsWith(".gdlvl") && (mi < 0 || i !== mi + 1)); let bad = 0;
  for (const f of files) { const L = readGdlvl(f), r = check(L.level, { max }); if (r.holes.length) bad++;
    console.log(`${r.holes.length ? "HOLES" : "ok   "} ${L.name}: ${r.holes.length} hole(s) cut into a floor / ceiling${r.holes.length ? ": " + r.holes.slice(0, 12).map(h => `block ${h.block} row ${h.row} (${h.side}, ${h.w} wide)`).join(", ") : ""}`); }
  if (files.length > 1) console.log(`${bad} of ${files.length} levels with holes`);
}
