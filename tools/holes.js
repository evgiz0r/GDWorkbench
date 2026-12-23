#!/usr/bin/env node
// Usage: node tools/holes.js <level.gdlvl ...> [--max 2]
// Holes cut into a solid run: 1-2 empty cells with solid blocks / slopes' tall sides on both sides in the same row and solid behind
// them (below for a floor, above for a ceiling) -- a notch that reads as a merge bug and gives a flyer an edge to die on
// (Evgeni 2026-11-30, ThroughHell v5.6 at 80%: "there is a hole after the tranistion ( like some merge bug that feels the
// corridor is a hole ) and i insta die there on the floor with the ship"; the cause was typebuild's grace pass taking
// blocks out of the middle of a floor). check(level) -> {holes: [{block, row, w}]}; rules.js "holes".
const OBJ = require("../lib/objects.js");

// A SLOPE THAT OPENS INTO THE GAP IS NO WALL (Evgeni 2026-12-22, Hellgate: "weird glitches on the floors"): the flat bottom of a
// wave's V valley (or the flat top of a peak) between two slopes read as a notch, and handpolish --floors put a box into 14 of them.
// tallSide: the side of a slope piece where it is a full wall, "l" or "r" (right-angle corner bottom right as drawn, then flips and turns)
// (a built level keeps flips and turns on the object, a read one in its props too)
function corner(q) { const p = q.props || {}; let x = q.flipX || +p[4] ? -1 : 1, y = q.flipY || +p[5] ? 1 : -1; for (let i = ((Math.round((+q.rot || +p[6] || 0) / 90) % 4) + 4) % 4; i > 0; i--) [x, y] = [y, -x]; return [x, y]; }
const tallSide = q => corner(q)[0] > 0 ? "r" : "l";
// CRACKS (the same day): a block set against the low side of a 45 degree slope leaves a thin wedge of air between them, drawn as a
// horn sticking into the structure. cracks(level) -> [{block, row}] of the slopes with such a wedge open to the play
function cracks(level) {
  const solid = new Set(), slopes = [];
  for (const q of level.objects) { const p = q.props || {}, k = (OBJ.objInfo(q.id) || {}).kind; if ((k !== "solid" && k !== "slope") || p[128] || p[129] || +(p[32] || 1) !== 1) continue;
    const c = Math.floor(q.x / 30), r = Math.floor(q.y / 30); if (k === "solid") solid.add(c + "," + r); else if ((OBJ.objInfo(q.id) || {}).name === "slope 45") slopes.push([c, r, corner(q)]); }
  const wall = new Set([...solid, ...slopes.map(s => s[0] + "," + s[1])]);
  return slopes.filter(([c, r, [x, y]]) => !solid.has(c + "," + r) && solid.has((c - x) + "," + r) && !wall.has(c + "," + (r - y)))
    .map(([c, r]) => ({ block: c, row: r })).sort((a, b) => a.block - b.block);
}

function check(level, o = {}) {
  const max = o.max || 2, cell = new Set(), open = new Map();   // open: a slope cell -> the sides (l / r) it does NOT wall off
  for (const q of level.objects) { const k = (OBJ.objInfo(q.id) || {}).kind; if (k !== "solid" && k !== "slope") continue;
    const p = q.props || {}; if (+(p[32] || 1) !== 1 || p[128] || p[129]) continue;   // scaled pieces: not on the grid
    const key = Math.floor(q.x / 30) + "," + Math.floor(q.y / 30), full = k === "solid" ? "lr" : tallSide(q), was = cell.has(key) ? open.get(key) || "" : "lr"; cell.add(key);
    open.set(key, [...was].filter(s => !full.includes(s)).join("")); }
  // ENCLOSED CELLS ARE NOT HOLES (tools/thin.js hollows the insides of thick walls to save objects: a cell with a solid on all
  // four sides can never be touched): empty cells no path from outside the structures reaches count as solid
  { let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity; for (const k of cell) { const [c, r] = k.split(",").map(Number); if (c < x0) x0 = c; if (c > x1) x1 = c; if (r < y0) y0 = r; if (r > y1) y1 = r; }
    if (cell.size) { x0--; x1++; y0--; y1++; const W = x1 - x0 + 1, H = y1 - y0 + 1, seen = new Uint8Array(W * H), st = [];
      for (let c = 0; c < W; c++) for (const r of [0, H - 1]) st.push(r * W + c); for (let r = 0; r < H; r++) for (const c of [0, W - 1]) st.push(r * W + c);
      while (st.length) { const i = st.pop(); if (seen[i]) continue; const c = i % W, r = (i - c) / W; if (cell.has((c + x0) + "," + (r + y0))) continue; seen[i] = 1;
        if (c > 0) st.push(i - 1); if (c < W - 1) st.push(i + 1); if (r > 0) st.push(i - W); if (r < H - 1) st.push(i + W); }
      for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) if (!seen[r * W + c]) cell.add((c + x0) + "," + (r + y0)); } }
  // a hazard behind the gap counts too (GDLM 101 regen, Evgeni 2026-12-02: "wierd gap in structure, cant fall through. better
  // fill such" -- a 1-cell gap in a floor over a spike row); typebuild fillSlits fills them as the level is joined
  const haz = new Set(); for (const q of level.objects) if ((OBJ.objInfo(q.id) || {}).kind === "hazard") haz.add(Math.floor(q.x / 30) + "," + Math.floor(q.y / 30));
  // the ground (row -1) is behind a floor too, and a slit two rows deep (a hole over a hole) is one slit: rows bottom-up
  const slit = new Set(), has = (c, r) => cell.has(c + "," + r), back = (c, r) => r < 0 || has(c, r) || haz.has(c + "," + r) || slit.has(c + "," + r), holes = [];
  for (const key of [...cell].sort((a, b) => +a.split(",")[1] - +b.split(",")[1])) { const [c, r] = key.split(",").map(Number);
    for (let w = 1; w <= max; w++) {   // a solid at c, w empty cells, a solid at c + w + 1
      if (!has(c + w + 1, r)) continue; if ((open.get(key) || "").includes("r") || (open.get(c + w + 1 + "," + r) || "").includes("l")) break; let empty = true; for (let i = 1; i <= w; i++) if (has(c + i, r)) empty = false; if (!empty) break;
      let floor = true, ceil = true; for (let i = 1; i <= w; i++) { if (!back(c + i, r - 1)) floor = false; if (!back(c + i, r + 1)) ceil = false; }
      if (floor || ceil) { holes.push({ block: c + 1, row: r, w, side: floor ? "floor" : "ceiling" }); for (let i = 1; i <= w; i++) slit.add((c + i) + "," + r); }
      break; } }
  holes.sort((a, b) => a.block - b.block || a.row - b.row);
  return { holes };
}
module.exports = { check, tallSide, cracks };

if (require.main === module) {
  const { readGdlvl } = require("./io.js"), a = process.argv.slice(2), mi = a.indexOf("--max"), max = mi >= 0 ? +a[mi + 1] : 2;
  const files = a.filter((f, i) => f.endsWith(".gdlvl") && (mi < 0 || i !== mi + 1)); let bad = 0;
  for (const f of files) { const L = readGdlvl(f), r = check(L.level, { max }), k = cracks(L.level); if (r.holes.length || k.length) bad++;
    console.log(`${r.holes.length ? "HOLES" : "ok   "} ${L.name}: ${r.holes.length} hole(s) cut into a floor / ceiling${r.holes.length ? ": " + r.holes.slice(0, 12).map(h => `block ${h.block} row ${h.row} (${h.side}, ${h.w} wide)`).join(", ") : ""}`);
    if (k.length) console.log(`   CRACK ${k.length} slope(s) with a block against the low side: ${k.slice(0, 20).map(q => `block ${q.block} row ${q.row}`).join(", ")}`); }
  if (files.length > 1) console.log(`${bad} of ${files.length} levels with holes`);
}
