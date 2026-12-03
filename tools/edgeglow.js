#!/usr/bin/env node
// node tools/edgeglow.js <level.gdlvl ...>
//   -> EDGE LIGHTS ON EDGES THAT ARE NOT THERE (Evgeni 2026-12-03, deco workbook th-p5 / th-p11: "this line in the middle which is
//      seen is a bit annoying, we like the structures clean with they patterns, those artifacts ruin it"; "those cutting lines"):
//      an edge halo (a 1764 glow stretched along an edge, 4x longer than thick) lying on the ground line under a structure that
//      stands on the ground. The body goes on into the floor there, so the halo (lifted over the blocks by make.js's blend fix)
//      drew a lit line across every structure at ground level.
//        GROUND  N halos along the ground under structures (first at block B)
//   glowlab.js edgeLines() leaves bottom edges on the ground out, so every edge light (decochunk capsules, decoround, glowlab)
//   skips them. rules.js "edge glow". Exported: check(level) -> {ground: [{x, w}]}
"use strict";
function check(level) {
  const O = level.objects, solid = new Set(O.filter(o => o.id === 1 || o.id === 1338 || (o.id >= 2 && o.id <= 7)).map(o => Math.floor(o.x / 30) + "," + Math.floor(o.y / 30)));
  const ground = [];
  for (const o of O) { if (o.id !== 1764) continue; const p = o.props || {}, k = +p[32] || 1, sx = (+p[128] || k) * 30, sy = (+p[129] || k) * 30;
    if (+(p[6] || 0) % 180 !== 0 || sx < 4 * sy || sx < 60 || Math.abs(o.y) > 4) continue;
    let n = 0, m = 0; for (let x = o.x - sx / 2 + 15; x < o.x + sx / 2; x += 30) { m++; if (solid.has(Math.floor(x / 30) + ",0")) n++; }
    if (m && n / m >= 0.5) ground.push({ x: o.x, w: sx }); }
  return { ground };
}
module.exports = { check };
if (require.main === module) { const { readGdlvl } = require("./io.js"); let bad = 0;
  for (const f of process.argv.slice(2).filter(x => x.endsWith(".gdlvl"))) { const r = check(readGdlvl(f).level); if (r.ground.length) bad++;
    console.log(`${r.ground.length ? "GROUND" : "ok    "} ${f}: ${r.ground.length} edge halos along the ground under structures` + (r.ground.length ? ` (first at block ${(r.ground[0].x / 30).toFixed(1)})` : "")); }
  process.exit(bad ? 1 : 0); }
