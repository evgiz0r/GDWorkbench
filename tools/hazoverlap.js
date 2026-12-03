// node tools/hazoverlap.js <level.gdlvl ...>
//   -> SAWS MERGED INTO SPIKES OR OTHER SAWS (Evgeni 2026-12-02 on layout lab 10: "saw inside spike, should be on top of, no
//      merged saws into other saws or spikes"; GENERATOR_ISSUES g066): every saw (a round hazard: lib/objects radius) whose
//      drawn disc (hitbox radius / 0.75, x its scale) reaches more than 2 units into a spike's drawn triangle (id 8, its
//      scale and turn) or another saw's disc. The generators avoid it (tools/designthemes.js hazardsClear); rules.js
//      "hazard overlap". A saw ring that is ONE design (a spike design's own parts) is not gameplay: only hazards count.
//   Exported: check(level) -> [{x, y, with, depth}].
"use strict";
function check(level) {
  const { GD } = require("./io.js"), saws = [], tris = [];
  for (const o of level.objects) { const i = GD.objInfo(o.id) || {}; if (i.kind !== "hazard") continue; const s = +((o.props || {})[32] || 1);
    if (i.r) saws.push({ x: o.x, y: o.y, R: i.r / 0.75 * s });
    else if (o.id === 8) { const a = ((+o.rot || 0) + (o.flipY ? 180 : 0)) * Math.PI / 180, h = 15 * s, pt = (dx, dy) => [o.x + dx * Math.cos(a) + dy * Math.sin(a), o.y - dx * Math.sin(a) + dy * Math.cos(a)];
      tris.push({ x: o.x, y: o.y, T: [pt(-h, -h), pt(h, -h), pt(0, h)] }); } }
  const { triDist } = require("./designthemes.js"), out = [];
  for (let i = 0; i < saws.length; i++) { const a = saws[i]; let depth = 0, w = null;
    for (const t of tris) { if (Math.abs(t.x - a.x) > a.R + 30 || Math.abs(t.y - a.y) > a.R + 30) continue; const d = a.R - triDist(a.x, a.y, t.T); if (d > depth) { depth = d; w = "spike"; } }
    for (let j = 0; j < saws.length; j++) { if (j === i) continue; const b = saws[j]; const d = a.R + b.R - Math.hypot(a.x - b.x, a.y - b.y); if (d > depth) { depth = d; w = "saw"; } }
    if (depth > 2) out.push({ x: a.x, y: a.y, with: w, depth: +depth.toFixed(1) }); }
  return out;
}
module.exports = { check };
if (require.main === module) { const { readGdlvl } = require("./io.js");
  for (const f of process.argv.slice(2).filter(x => x.endsWith(".gdlvl"))) { const r = check(readGdlvl(f).level);
    console.log(`${f}: ${r.length} saw(s) merged into a spike or saw`); for (const q of r.slice(0, 20)) console.log(`  block ${(q.x / 30).toFixed(1)}, row ${(q.y / 30).toFixed(1)}: ${q.depth} units into a ${q.with}`); } }
