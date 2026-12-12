// node tools/splitmove.js <level.gdlvl> [...]   -- a structure's drawing that comes apart: part of it moved by a trigger, part not
//
// Evgeni 2026-12-12 on RainbowRoad v11's purple robot: "the purple structures seem unconnected". One cause found in minimal.js:
// the build-in / fall-away (the reveal) moved a structure's body, outline and patterns but left its inner lines (IN2 / IN3) and
// the colour-wave inline where they were, so in a revealed section the lines stood apart from the blocks they outline.
// For each play block cell, the deco drawn on it (centre within the cell, front layers) is split by "moved" (in a group some
// move trigger 901 moves) vs "still"; SPLIT = a cell with both, once in a section of moved structure. Exit 0 always.
// FLOOR = the floor's own drawing in a moved group (Evgeni 2026-12-12 on v12 at 18%: "still deco dissapears": the reveal sank
// our floor pieces with the chunks). rules.js "split move".
"use strict";
const { readGdlvl } = require("./io.js");
const OBJ = require("../lib/objects.js");
// minimal.js: block 854, inner 855, edge 856, haz 857, line 860, core 861, inline 863, dot 866, shine 870, in2 879, in3 880, wave 881-896, pattern 897-912
const SCH = new Set([854, 855, 856, 857, 860, 861, 863, 866, 870, 879, 880, ...Array.from({ length: 32 }, (_, k) => 881 + k)]);   // wave 881-896, pattern gradient 897-912
function splitMove(level) {
  const kind = q => (OBJ.objInfo(q.id) || {}).kind, objs = level.objects;
  const moved = new Set(objs.filter(q => q.id === 901).map(q => +((q.props || {})[51] || 0)));
  const cells = new Set(objs.filter(q => kind(q) === "solid").map(q => Math.floor(q.x / 30) + "," + Math.floor(q.y / 30)));
  const per = new Map();
  for (const q of objs) { const k = kind(q); if (k === "trigger" || k === "solid" || k === "hazard") continue; const p = q.props || {};

    if (+p[24] < 0 || !SCH.has(+p[21])) continue;   // only the structure's own drawing (minimal.js channels), never background or motes
    const c = Math.floor(q.x / 30) + "," + Math.floor(q.y / 30); if (!cells.has(c)) continue;
    const gs = String(p[57] || "").split(".").filter(Boolean).map(Number), m = gs.some(g => moved.has(g));
    if (!per.has(c)) per.set(c, [0, 0]); per.get(c)[m ? 0 : 1]++; }
  const split = [...per].filter(([, v]) => v[0] && v[1]).map(([k]) => k.split(",").map(Number)).sort((a, b) => a[0] - b[0]);
  // FLOOR = floor drawing (centre under y 8, the structure's channels) in a moved group: the floor must never move (v12 at 18%)
  const floor = objs.filter(q => { const p = q.props || {}; return q.y < 8 && q.y > -400 && SCH.has(+p[21]) && String(p[57] || "").split(".").filter(Boolean).some(g => moved.has(+g)); }).map(q => Math.round(q.x / 30));
  return { cells: per.size, movedCells: [...per.values()].filter(v => v[0]).length, split, floor };
}
module.exports = { splitMove };
if (require.main === module) {
  const files = process.argv.slice(2);
  if (!files.length) { console.log(require("fs").readFileSync(__filename, "utf8").split("\n").filter(l => l.startsWith("//")).join("\n")); process.exit(0); }
  for (const f of files) { const r = splitMove(readGdlvl(f).level);
    console.log(`${f}: ${r.cells} dressed block cells, ${r.movedCells} with moved deco, ${r.split.length} SPLIT, ${r.floor.length} FLOOR` + (r.split.length ? ` (first at blocks ${r.split.slice(0, 6).map(q => q[0]).join(", ")})` : "")); }
}
