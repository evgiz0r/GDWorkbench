// node tools/sheetorder.js <level.gdlvl> [...]  -- pieces whose "what is in front" GD may draw the other way
//
// Evgeni 2026-11-30, ThroughHell in GD: "maybe its something with how we layer things ... usually people have many layers ...
// and then its consistent what is behind what". GD keeps the z order (key 25) only inside one batch: one sprite sheet, plain
// or blending. Two pieces of ONE z layer from different sheets (or one blending, one plain: tools/blendlayer.js) are drawn by
// batch, not by their order -- so the deco's depth can flip from place to place (textcover.js and depthflip.js found two such
// cases). This is the general check: on every z layer, a plain piece that overlaps a plain piece of ANOTHER sheet with a
// lower z order (so it was meant to be on top).
//   MIXED  layer, the two sheets, how many pairs, where (blocks)
// The fix is the layer plan (knowledge/layers.md): each deco family on its own layer, so the order never rests on key 25
// across sheets.
"use strict";
const A = require("../lib/objects_art.js"), BL = require("./blendlayer.js");
const NAME = { "-5": "B5", "-3": "B4", "-1": "B3", "1": "B2", "3": "B1", "5": "T1", "7": "T2", "9": "T3", "11": "T4" };
const art = id => (A.ART || {})[id];
const layerOf = o => { const z = +((o.props || {})[24] || 0); return z || ((art(o.id) || [])[0]) || 5; };
const orderOf = o => { const z = (o.props || {})[25]; return z != null && z !== "" ? +z : ((art(o.id) || [])[1] || 0); };
const chOf = o => +((o.props || {})[21] || 0) || ((art(o.id) || [])[2] || 0);
const sheetOf = o => (art(o.id) || [])[6] || "?";
const box = o => { const p = o.props || {}, s = +(p[32] || 1), w = 15 * s * +(p[128] || 1), h = 15 * s * +(p[129] || 1), r = Math.max(w, h);
  return +(o.rot || 0) % 90 ? [o.x - r, o.x + r, o.y - r, o.y + r] : [o.x - w, o.x + w, o.y - h, o.y + h]; };

function check(level) {
  const bl = BL.blendChannels(level.header), cells = new Map(), pairs = new Map();
  // deco against deco only: the play blocks and hazards are dressed over on purpose (the dressing draws over them in GD)
  const { GD, ONE } = require("./io.js"), deco = o => { const k = (GD.objInfo(o.id) || {}).kind; return !k || k === "decoration" || k === "deco"; };
  const drawn = level.objects.filter(o => art(o.id) && o.id !== 914 && deco(o) && !bl.has(chOf(o)) && +((o.props || {})[1007] || 1) > 0);
  for (const o of drawn) { const b = box(o); for (let c = Math.floor(b[0] / 90); c <= Math.floor(b[1] / 90); c++) { if (!cells.has(c)) cells.set(c, []); cells.get(c).push([o, b]); } }
  for (const o of drawn) { if (!ONE.inX(o.x)) continue;
    const b = box(o), L = layerOf(o), Z = orderOf(o), S = sheetOf(o), seen = new Set();
    for (let c = Math.floor(b[0] / 90); c <= Math.floor(b[1] / 90); c++) for (const [q, qb] of cells.get(c) || []) {
      if (seen.has(q)) continue; seen.add(q);
      if (layerOf(q) !== L || sheetOf(q) === S || orderOf(q) >= Z) continue;
      const ox = Math.min(b[1], qb[1]) - Math.max(b[0], qb[0]), oy = Math.min(b[3], qb[3]) - Math.max(b[2], qb[2]);
      if (ox <= 2 || oy <= 2) continue;
      const k = `${NAME[L] || L} ${S} over ${sheetOf(q)}`, e = pairs.get(k) || { n: 0, spots: new Set(), ids: new Set() };
      e.n++; e.spots.add(Math.round(o.x / 30)); e.ids.add(o.id + "/" + q.id); pairs.set(k, e); }
  }
  return [...pairs].map(([k, e]) => ({ what: k, n: e.n, spots: [...e.spots].sort((a, b) => a - b).slice(0, 10), ids: [...e.ids].slice(0, 6) })).sort((a, b) => b.n - a.n);
}
module.exports = { check, sheetOf, layerOf };

if (require.main === module) {
  const files = process.argv.slice(2).filter(x => !x.startsWith("--"));
  if (!files.length) { console.log(require("fs").readFileSync(__filename, "utf8").split("\n").filter(l => l.startsWith("//")).join("\n")); process.exit(1); }
  const { readGdlvl } = require("./io.js"); let bad = 0;
  for (const f of files) { const R = readGdlvl(f), r = check(R.level);
    console.log(`${r.length ? "MIXED" : "ok   "} ${R.name}: ${r.reduce((s, e) => s + e.n, 0)} overlap(s) where pieces of two sprite sheets share a layer and GD may flip which is in front`);
    for (const e of r.slice(0, 8)) console.log(`   ${e.what}: ${e.n} (ids ${e.ids.join(", ")}; blocks ${e.spots.join(", ")})`);
    if (r.length) bad++; }
  process.exit(bad ? 1 : 0);
}
