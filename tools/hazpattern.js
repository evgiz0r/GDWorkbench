#!/usr/bin/env node
// node tools/hazpattern.js <level.gdlvl ...>
//   -> SCATTER: hazards strewn along a roof / floor off the played path with no pattern (Evgeni 2026-12-02 on GDLM 101's ball,
//      21.5 s: "prertty ugle structuring. we want some patterns instead of randomness ... 1-2-3-3-2-1"). Along every roof
//      underside / floor top, a run of 4+ cells 2+ rows off the saved route with spikes on it is fine when it is full, or its
//      spike groups and the gaps between them read as a pattern (all groups one size and all gaps one size, or a palindrome);
//      anything else is SCATTER. The generators draw them as patterns (tools/sectiongen.js hazPattern); rules.js "hazard pattern".
//   Exported: check(file) -> [{block, row, side, cells}]
"use strict";
function check(file) {
  const { GD, readGdlvl } = require("./io.js"), L = readGdlvl(file), R = require("./shiproom.js").routeOf(L, file);
  const solid = new Set(), spike = new Map();
  for (const o of L.level.objects) { const i = GD.objInfo(o.id) || {}, k = Math.floor(o.x / 30) + "," + Math.floor(o.y / 30);
    if (i.kind === "solid" && (i.w || 30) >= 29 && (i.h || 30) >= 29) solid.add(k);
    else if (i.kind === "hazard") spike.set(k, true); }
  const near = new Set();
  if (R) { const P = GD.run(GD.makeWorld(L.level.objects, L.level.header), R.events.filter(e => typeof e === "object")).path;
    for (let t = 0; t < P.length; t += 4) { const [x, y] = GD.worldXY(P[t]), c0 = Math.floor(x / 30), r0 = Math.floor(y / 30);
      for (let c = c0 - 1; c <= c0 + 2; c++) for (let d = -1; d <= 1; d++) near.add(c + "," + (r0 + d)); } }
  const xs = [...solid].map(k => +k.split(",")[0]), C0 = Math.min(...xs), C1 = Math.max(...xs), out = [];
  for (const [side, back] of [["floor", -1], ["roof", 1]]) {
    const rows = new Set([...solid].map(k => +k.split(",")[1] - back));
    for (const r of rows) { let c = C0;
      while (c <= C1) { const ok = q => (r + back < 0 || solid.has(q + "," + (r + back))) && !solid.has(q + "," + r) && !near.has(q + "," + r);
        if (!ok(c)) { c++; continue; } let e = c; while (e + 1 <= C1 && ok(e + 1)) e++;
        const cells = []; for (let q = c; q <= e; q++) cells.push(spike.has(q + "," + r) ? 1 : 0);
        const n = cells.reduce((a, b) => a + b, 0);
        if (cells.length >= 4 && n >= 2 && n < cells.length) {
          const s = cells.join("").replace(/^0+|0+$/g, ""), groups = s.split(/0+/).map(x => x.length), gaps = (s.match(/0+/g) || []).map(x => x.length);
          const even = new Set(groups).size === 1 && new Set(gaps).size <= 1, pal = groups.join() === groups.slice().reverse().join() && gaps.join() === gaps.slice().reverse().join();
          if (!even && !pal) out.push({ block: c, row: r, side, cells: cells.join("").replace(/1/g, side === "floor" ? "^" : "v").replace(/0/g, ".") }); }
        c = e + 1; } } }
  return out.sort((a, b) => a.block - b.block);
}
module.exports = { check };
if (require.main === module) for (const f of process.argv.slice(2).filter(x => x.endsWith(".gdlvl"))) { const r = check(f);
  console.log(`${r.length ? "SCATTER" : "ok     "} ${f}: ${r.length} hazard run(s) off the path with no pattern`); for (const q of r.slice(0, 12)) console.log(`   block ${q.block} row ${q.row} (${q.side}): ${q.cells}`); }
