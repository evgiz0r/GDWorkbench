#!/usr/bin/env node
// node tools/islandmotion.js <level.gdlvl> [...]  -- floating blocks that do not move with the light on their structures
//
// Evgeni 2026-12-02 (deco workbook): "i want the blocks in the middle to be part of the movements on the structure. if
// something moves on them but not on the blocks themselves which are on air or something, it looks wierd."
// Then the same evening: "it should be consistent, as if the whole board is full of bricks" -- ONE pattern over the whole
// board (every cell, floor rows and floating blocks too), each block showing its own cell of it. So the island's light is
// right when it carries its slice of the board pattern (texfx islands "world", the default) or pulses as one ("unit", an
// option); what is wrong is a floating block left out of the pattern while the structures round it move:
//   BARE   none of its cells carries the light layer while the grounded structures do (it stands still beside them)
// check(file) -> {issues, skipped} for tools/rules.js "island motion" (a soft rule: WARN).
"use strict";
const path = require("path");
const { readGdlvl } = require("./io.js"), D = require("./structdesign.js");
const TEX0 = 6230, UNIT = null;   // decochunk.js texfx groups: 6230 up to ~6330 (families, the row family is as tall as the board, then the island unit option)

function scan(level) {
  const O = level.objects, gs = o => String((o.props || {})[57] || "").split(".").filter(Boolean).map(Number);
  const blocks = O.filter(o => (o.id >= 1 && o.id <= 7) || o.id === 1338).map(o => ({ id: o.id, x: o.x, y: o.y, props: o.props }));
  const light = new Map();   // cell -> its texfx groups
  for (const o of O) { const g = gs(o).filter(v => v >= TEX0 && v < 6330); if (g.length && (o.id === 211 || o.id === 693)) light.set(Math.floor(o.x / 30) + "," + Math.floor(o.y / 30), g); }
  if (!light.size) return { skipped: "no light layer on the blocks" };
  const out = [];
  for (const st of D.structures(blocks)) {
    const cs = [...st.S].map(q => q.split(",").map(Number)).map(([c, r]) => [Math.floor((st.ox + c * 30 + 15) / 30), Math.floor((st.oy + r * 30 + 15) / 30)]);
    if (cs.some(([, r]) => r <= 0)) continue;   // stands on the ground row: one with the floor
    if (cs.length > 60 || Math.max(...cs.map(c => c[1])) - Math.min(...cs.map(c => c[1])) >= 3) continue;   // a big floating structure is a structure of its own (decochunk.js isIsland)
    const G = cs.map(([c, r]) => light.get(c + "," + r)).filter(Boolean), col = Math.min(...cs.map(c => c[0])), row = Math.min(...cs.map(c => c[1]));
    if (!G.length) { out.push({ kind: "BARE", col, row, cells: cs.length }); continue; }
    if (G.length < cs.length) out.push({ kind: "BARE", col, row, cells: cs.length - G.length });   // part of it left out of the board
  }
  return { islands: out };
}

function check(file) {
  const r = scan(readGdlvl(file).level); if (r.skipped) return { skipped: r.skipped, issues: [] };
  return { issues: r.islands.map(i => `BARE floating structure at block ${i.col}, row ${i.row} (${i.cells} cells with no light): left out of the board pattern while the structures around it move`) };
}

module.exports = { scan, check };
if (require.main === module) {
  const files = process.argv.slice(2); if (!files.length) { console.log("usage: node tools/islandmotion.js <level.gdlvl> [...]"); process.exit(1); }
  for (const f of files) { const r = check(f); console.log(path.basename(f) + ": " + (r.skipped ? "skipped (" + r.skipped + ")" : r.issues.length ? "\n  " + r.issues.join("\n  ") : "ok")); }
}
