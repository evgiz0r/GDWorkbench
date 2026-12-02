#!/usr/bin/env node
// node tools/islandmotion.js <level.gdlvl> [...]  -- floating blocks that do not move with the light on their structures
//
// Evgeni 2026-12-02 (deco workbook): "i want the blocks in the middle to be part of the movements on the structure. if
// something moves on them but not on the blocks themselves which are on air or something, it looks wierd."
// The light motion on the blocks (tools/scenes/decochunk.js texfx: one blending square per block cell, in a group per
// pattern family) used to run as ONE world-wide pattern, so a floating island showed a slice of it -- a stripe or a few
// chess cells -- instead of moving as a piece of its own. texfx `islands: "unit"` lights each floating structure as one.
// For every island (a floating structure, no cell on the ground row, under 3 rows tall and 60 cells) of a level with a light layer:
//   BARE   none of its cells carries the light layer while the grounded structures do (it stands still beside them)
//   SLICE  its cells sit in different groups of the playing pattern: it shows a cut of the world pattern, not its own move
// check(file) -> {issues, skipped} for tools/rules.js "island motion" (a soft rule: WARN).
"use strict";
const path = require("path");
const { readGdlvl } = require("./io.js"), D = require("./structdesign.js");
const TEX0 = 6230, TEX1 = 6270, UNIT = [6270, 6271];   // decochunk.js texfx families, then the island unit groups

function scan(level) {
  const O = level.objects, gs = o => String((o.props || {})[57] || "").split(".").filter(Boolean).map(Number);
  const blocks = O.filter(o => (o.id >= 1 && o.id <= 7) || o.id === 1338).map(o => ({ id: o.id, x: o.x, y: o.y, props: o.props }));
  const light = new Map();   // cell -> its texfx groups
  for (const o of O) { const g = gs(o).filter(v => v >= TEX0 && v <= UNIT[1]); if (g.length && (o.id === 211 || o.id === 693)) light.set(Math.floor(o.x / 30) + "," + Math.floor(o.y / 30), g); }
  if (!light.size) return { skipped: "no light layer on the blocks" };
  const out = [];
  for (const st of D.structures(blocks)) {
    const cs = [...st.S].map(q => q.split(",").map(Number)).map(([c, r]) => [Math.floor((st.ox + c * 30 + 15) / 30), Math.floor((st.oy + r * 30 + 15) / 30)]);
    if (cs.some(([, r]) => r <= 0)) continue;   // stands on the ground row: one with the floor
    if (cs.length > 60 || Math.max(...cs.map(c => c[1])) - Math.min(...cs.map(c => c[1])) >= 3) continue;   // a big floating structure is a structure of its own (decochunk.js isIsland)
    const G = cs.map(([c, r]) => light.get(c + "," + r)).filter(Boolean), col = Math.min(...cs.map(c => c[0])), row = Math.min(...cs.map(c => c[1]));
    if (!G.length) { out.push({ kind: "BARE", col, row, cells: cs.length }); continue; }
    if (G.some(g => g.some(v => UNIT.includes(v)))) continue;   // lit as one piece
    if (cs.length < 2) continue;
    // the families every cell shares; a family with more than one group across the island = the pattern cuts through it
    const fam = [[6230, 8], [6238, 8], [6246, 2], [6248, 2], [6250, 2], [6252, 2], [6254, 8], [6262, 8]];
    const split = fam.filter(([b, n]) => new Set(G.map(g => g.find(v => v >= b && v < b + n))).size > 1).length;
    if (split) out.push({ kind: "SLICE", col, row, cells: cs.length });
  }
  return { islands: out };
}

function check(file) {
  const r = scan(readGdlvl(file).level); if (r.skipped) return { skipped: r.skipped, issues: [] };
  return { issues: r.islands.map(i => `${i.kind} floating structure at block ${i.col}, row ${i.row} (${i.cells} cells): ${i.kind === "BARE" ? "no light motion while the structures around it move" : "shows a slice of the world-wide light pattern; texfx islands: \"unit\" lights it as one"}`) };
}

module.exports = { scan, check };
if (require.main === module) {
  const files = process.argv.slice(2); if (!files.length) { console.log("usage: node tools/islandmotion.js <level.gdlvl> [...]"); process.exit(1); }
  for (const f of files) { const r = check(f); console.log(path.basename(f) + ": " + (r.skipped ? "skipped (" + r.skipped + ")" : r.issues.length ? "\n  " + r.issues.join("\n  ") : "ok")); }
}
