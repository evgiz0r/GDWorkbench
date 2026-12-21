#!/usr/bin/env node
// node tools/decoair.js <level.gdlvl ...> [--fix [--narrow]] [--out f] [--top N]   -- structure deco hanging over empty cells
//
// 2026-12-20, GDLM 120 random tower (room 7, floor 2 and 3): a pale yellow column stood 3 rows over the top of a wall by a portal,
// and dark design slabs covered rooms the ship flies through. The structure deco pass (tools/structdeco.js) draws a structure's
// design as row / column strips on layer T1 (key 24 = 5); a fixer that adds a block later (portalflat, dropread, towerseal) had
// it dressed by tools/dressblock.js, which copied a neighbour's strip whole -- 4 rows tall onto one block -- so the strip hung
// over air. A drawn piece over air reads as a wall the player passes through (or one that is not there).
// AIR = a cell the player's space reaches: flooded from the route (<level>.planned.json beside it), so a structure's hollowed
// inside (tools/thin.js) is not air; with no route, a cell with no solid that is not boxed in on 4 sides.
// over(level, events) -> [{o, cells}]: T1 squares / triangles (no moved group, turned by 0 / 90 / 180 / 270, under 600 units) covering
// 24 x 24+ units of an AIR cell. fix(level, events): each square's ends (whole columns / rows of cells under it that are all AIR) cut off;
// a piece over air only is dropped; air in the middle of a piece is left and listed. dressblock.js clips its copies to the cell
// since the same day, so new builds should not make these; this cleans built levels. rules.js "deco over air".
"use strict";
const { GD, readGdlvl, writeGdlvl } = require("./io.js");

function grid(level, events) {
  const solid = new Set(), K = (c, r) => c + "," + r; let c0 = Infinity, c1 = -Infinity, r1 = 0;
  for (const o of level.objects) { const k = (GD.objInfo(o.id) || {}).kind; if (k !== "solid" && k !== "slope") continue;
    const c = Math.floor(o.x / 30), r = Math.floor(o.y / 30); solid.add(K(c, r)); c0 = Math.min(c0, c); c1 = Math.max(c1, c); r1 = Math.max(r1, r); }
  // AIR = cells the player's space reaches: flood from the route's cells (tools/thin.js hollows a structure's whole inside, so
  // "4 solid neighbours" misses deep cells). With no route: every cell with no solid that is not boxed in on 4 sides.
  if (!events) return { filled: (c, r) => r < 0 || solid.has(K(c, r)) || (solid.has(K(c - 1, r)) && solid.has(K(c + 1, r)) && solid.has(K(c, r - 1)) && solid.has(K(c, r + 1))) };
  const air = new Set(), q = [], run = GD.run(GD.makeWorld(level.objects, level.header), events), path = run.path || [];
  for (let i = 0; i < path.length; i += 6) { const [x, y] = GD.worldXY(path[i]), k = K(Math.floor(x / 30), Math.floor(y / 30)); if (!air.has(k) && !solid.has(k)) { air.add(k); q.push(k); } }
  while (q.length) { const [c, r] = q.pop().split(",").map(Number);
    for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const c2 = c + dc, r2 = r + dr; if (c2 < c0 - 2 || c2 > c1 + 2 || r2 < 0 || r2 > r1 + 3) continue;
      const k = K(c2, r2); if (air.has(k) || solid.has(k)) continue; air.add(k); q.push(k); } }
  return { filled: (c, r) => !air.has(K(c, r)) };
}
function routeOf(file) { try { const j = JSON.parse(require("fs").readFileSync(file.replace(/\.gdlvl$/, ".planned.json"), "utf8")); return Array.isArray(j) ? j : j.events; } catch (e) { return null; } }
function boxOf(o) { const p = o.props || {}, s = +(p[32] || 1); let w = 30 * s * +(p[128] || 1), h = 30 * s * +(p[129] || 1);
  if (Math.abs(+(o.rot || 0)) % 180 === 90) [w, h] = [h, w]; return { x0: o.x - w / 2, x1: o.x + w / 2, y0: o.y - h / 2, y1: o.y + h / 2, w, h }; }
function candidate(o) { if (o.id !== 211 && o.id !== 693) return false; const p = o.props || {}; if (String(p[24]) !== "5" || p[57]) return false;
  if (Math.abs(+(o.rot || 0)) % 90) return false; const b = boxOf(o); return b.w < 600 && b.h < 600; }
// cells[c][r] of the piece: {c, r, air} for each it covers 24 x 24+
function cellsOf(o, filled) { const b = boxOf(o), out = [];
  for (let c = Math.floor(b.x0 / 30); c * 30 < b.x1; c++) for (let r = Math.floor(b.y0 / 30); r * 30 < b.y1; r++) {
    const ox = Math.min(b.x1, c * 30 + 30) - Math.max(b.x0, c * 30), oy = Math.min(b.y1, r * 30 + 30) - Math.max(b.y0, r * 30);
    if (ox >= 24 && oy >= 24) out.push({ c, r, air: !filled(c, r) }); }
  return out; }
function over(level, events) { const { filled } = grid(level, events), out = [];
  for (const o of level.objects) { if (!candidate(o)) continue; const cs = cellsOf(o, filled); if (cs.some(q => q.air)) out.push({ o, cells: cs.filter(q => q.air) }); }
  return out; }
function fix(level, events, opt = {}) { const { filled } = grid(level, events), drop = new Set(); let cut = 0, left = 0;
  for (const o of level.objects) { if (!candidate(o) || (opt.narrow && boxOf(o).w > 31 && boxOf(o).h > 31)) continue; const cs = cellsOf(o, filled); if (!cs.some(q => q.air)) continue;
    if (cs.every(q => q.air)) { drop.add(o); continue; }
    if (o.id !== 211) { left++; continue; }   // a triangle cannot be cut; its solid part keeps it
    const cols = [...new Set(cs.map(q => q.c))].sort((a, b) => a - b), rows = [...new Set(cs.map(q => q.r))].sort((a, b) => a - b);
    const colAir = c => cs.filter(q => q.c === c).every(q => q.air), rowAir = r => cs.filter(q => q.r === r).every(q => q.air);
    let c0 = 0, c1 = cols.length - 1, r0 = 0, r1 = rows.length - 1;
    while (c0 <= c1 && colAir(cols[c0])) c0++; while (c1 >= c0 && colAir(cols[c1])) c1--;
    while (r0 <= r1 && rowAir(rows[r0])) r0++; while (r1 >= r0 && rowAir(rows[r1])) r1--;
    if (c0 > c1 || r0 > r1) { drop.add(o); continue; }
    const b = boxOf(o), x0 = c0 ? cols[c0] * 30 : b.x0, x1 = c1 < cols.length - 1 ? cols[c1] * 30 + 30 : b.x1, y0 = r0 ? rows[r0] * 30 : b.y0, y1 = r1 < rows.length - 1 ? rows[r1] * 30 + 30 : b.y1;
    if (x0 === b.x0 && x1 === b.x1 && y0 === b.y0 && y1 === b.y1) { left++; continue; }
    const p = { ...(o.props || {}) }, s = +(p[32] || 1), turned = Math.abs(+(o.rot || 0)) % 180 === 90; delete p[32];
    const sx = +(p[128] || 1) * s, sy = +(p[129] || 1) * s, nw = (x1 - x0) / 30, nh = (y1 - y0) / 30;
    p[128] = String(+(turned ? sx : nw).toFixed(3)); p[129] = String(+(turned ? nh : sy).toFixed(3));
    if (turned) { p[128] = String(+nh.toFixed(3)); p[129] = String(+nw.toFixed(3)); } else { p[128] = String(+nw.toFixed(3)); p[129] = String(+nh.toFixed(3)); }
    o.props = p; o.x = (x0 + x1) / 2; o.y = (y0 + y1) / 2; cut++; }
  if (drop.size) level.objects = level.objects.filter(o => !drop.has(o));
  return { cut, dropped: drop.size, left };
}
module.exports = { over, fix };

if (require.main === module) {
  const a = process.argv.slice(2), files = a.filter(x => x.endsWith(".gdlvl")), opt = k => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : null; };
  if (!files.length) { console.log(require("fs").readFileSync(__filename, "utf8").split("\n").filter(l => l.startsWith("//")).join("\n")); process.exit(1); }
  for (const f of files) { const R = readGdlvl(f), L = R.level, ev = routeOf(f), hits = over(L, ev);
    console.log(`${f}: ${hits.length} deco piece(s) over empty cells`);
    for (const h of hits.slice(0, +(opt("--top") || 8))) console.log(`  block ${(h.o.x / 30).toFixed(1)}, row ${(h.o.y / 30).toFixed(1)}: id ${h.o.id} ch ${(h.o.props || {})[21]} over ${h.cells.length} empty cell(s)`);
    if (a.includes("--fix")) { const r = fix(L, ev, { narrow: a.includes("--narrow") }), left = over(L, ev).length; console.log(`  fixed: ${r.cut} cut to their structure, ${r.dropped} dropped, ${left} left (wide designs, or air inside a piece)`);
      writeGdlvl(opt("--out") || f, R.rec, L); } }
}
