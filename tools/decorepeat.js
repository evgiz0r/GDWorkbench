// node tools/decorepeat.js <level.gdlvl> [...] [--min 16] [--max 4]  -- set pieces that look the same everywhere
//
// Evgeni 2026-11-30 on ThroughHell v5.4 in GD: "Those lava foutians look the same everywhere". Each fountain had its own height,
// but one shape, one width, one crown and one beat, so the eye reads one piece stamped along the level. A SET PIECE = deco
// objects of one z layer joined by touching (boxes within 4 units), 8..600 of them, at least 2.5 blocks across (--span 75 units). Its SHAPE = each object's id, colour channel and
// turn with its place as a share of the piece's box (tenths), so a taller copy of the same piece is the same shape. A shape
// seen more than --max times (default 4) in a level is REPEAT; the next copy should change shape, width, crown or timing.
// Repeats that are meant (a row of lamps, chain links) are small: --min (default 16) objects keeps them out (jump indicators, rivets).
//   check(level, o) -> {pieces, shapes, repeats: [{n, size, blocks: [..]}]}   rules.js "deco repeat"
"use strict";
const NOT_DECO = new Set(["block", "hazard", "slope", "mode", "speed", "gravity", "size", "dual", "orb", "pad", "trigger", "portal", "coin"]);
function check(level, o = {}) {
  const GD = require("./io.js").GD, min = o.min || 16, maxRep = o.max || 4;
  const deco = level.objects.filter(q => { const k = (GD.objInfo(q.id) || {}).kind; return !NOT_DECO.has(k) && q.x > 0; });
  const byZ = new Map(); for (const q of deco) { const z = (q.props || {})[24] || "0"; if (!byZ.has(z)) byZ.set(z, []); byZ.get(z).push(q); }
  const shapes = new Map(); let pieces = 0;
  for (const [z, L] of byZ) {
    const par = L.map((_, i) => i), f = i => par[i] === i ? i : (par[i] = f(par[i])), cell = new Map(), C = 30;
    L.forEach((q, i) => { const k = Math.floor(q.x / C) + "," + Math.floor(q.y / C); if (!cell.has(k)) cell.set(k, []); cell.get(k).push(i); });
    // touching = the boxes (turned pieces by their longer side) overlap, or come within 4 units
    const half = q => { const p = q.props || {}, sc = +(p[32] || 1), w = 15 * sc * +(p[128] || 1), h = 15 * sc * +(p[129] || 1), t = Math.abs(+(q.rot || 0)) % 90 > 1;
      return t ? [Math.max(w, h), Math.max(w, h)] : [w, h]; };
    const hb = L.map(half), reach = 3;   // a piece over 1.5 blocks half-size (a backdrop band, a sky bar) is not part of a set piece
    const big = hb.map(h => Math.max(...h) > 45);
    L.forEach((q, i) => { const cx = Math.floor(q.x / C), cy = Math.floor(q.y / C);
      for (let dx = -reach; dx <= reach; dx++) for (let dy = -reach; dy <= reach; dy++) for (const j of cell.get((cx + dx) + "," + (cy + dy)) || [])
        if (j > i && !big[i] && !big[j] && Math.abs(L[j].x - q.x) <= hb[i][0] + hb[j][0] + 4 && Math.abs(L[j].y - q.y) <= hb[i][1] + hb[j][1] + 4) par[f(i)] = f(j); });
    const groups = new Map(); L.forEach((q, i) => { const r = f(i); if (!groups.has(r)) groups.set(r, []); groups.get(r).push(q); });
    for (const g of groups.values()) { if (g.length < min || g.length > 600) continue; pieces++;
      const x0 = Math.min(...g.map(q => q.x)), x1 = Math.max(...g.map(q => q.x)), y0 = Math.min(...g.map(q => q.y)), y1 = Math.max(...g.map(q => q.y));
      const W = Math.max(1, x1 - x0), H = Math.max(1, y1 - y0);
      // the shape, loosely: the kinds of piece in it (id + channel + turn, as shares of the whole), its width, and its
      // outline as the share of its box filled per tenth of its height -- a copy that only grew taller is the same shape
      const kinds = new Map(); for (const q of g) { const k = q.id + ":" + ((q.props || {})[21] || 0) + ":" + Math.round(+(q.rot || 0)); kinds.set(k, (kinds.get(k) || 0) + 1); }
      const prof = Array(5).fill(0); for (const q of g) prof[Math.min(4, Math.floor(5 * (q.y - y0) / H))] = Math.max(prof[Math.min(4, Math.floor(5 * (q.y - y0) / H))], Math.abs(q.x - (x0 + x1) / 2));
      const sig = z + "|" + [...kinds].sort().map(([k, n]) => k + "x" + Math.round(4 * n / g.length)).join(";") + "|w" + Math.round(W / 20) + "|" + prof.map(v => Math.round(4 * v / (W / 2 || 1))).join("");
      if (Math.max(W, H) < (o.span || 75) || Math.min(W, H) < 10) continue;   // and a line (one column of a pattern) is not a piece   // a small mark (a rivet, an ember, a block design's motif) may repeat: the eye reads big pieces
      if (!shapes.has(sig)) shapes.set(sig, { n: 0, size: g.length, w: Math.round(W / 30 * 10) / 10, h: Math.round(H / 30 * 10) / 10, ids: [...new Set(g.map(q => q.id))].slice(0, 5), blocks: [] }); const s = shapes.get(sig); s.n++; s.blocks.push(Math.round(x0 / 30)); } }
  const repeats = [...shapes.values()].filter(s => s.n > maxRep).sort((a, b) => b.n * b.size - a.n * a.size);
  return { pieces, shapes: shapes.size, repeats };
}
module.exports = { check };

if (require.main === module) {
  const a = process.argv.slice(2), files = a.filter(x => !x.startsWith("--") && !/^\d+$/.test(x)), opt = k => a.includes(k) ? +a[a.indexOf(k) + 1] : undefined;
  if (!files.length) { console.log(require("fs").readFileSync(__filename, "utf8").split("\n").filter(l => l.startsWith("//")).join("\n")); process.exit(1); }
  const { readGdlvl } = require("./io.js"); let bad = 0;
  for (const f of files) { const L = readGdlvl(f), r = check(L.level, { min: opt("--min"), max: opt("--max") }); if (r.repeats.length) bad++;
    console.log(`${r.repeats.length ? "REPEAT" : "ok    "} ${L.name}: ${r.pieces} set pieces, ${r.shapes} shapes${r.repeats.length ? ", " + r.repeats.length + " shape(s) used more than " + (opt("--max") || 4) + " times" : ""}`);
    for (const s of r.repeats.slice(0, 8)) console.log(`   ${s.n}x a ${s.size}-object piece (${s.w} x ${s.h} blocks, ids ${s.ids.join("/")}) at blocks ${s.blocks.slice(0, 10).join(", ")}${s.blocks.length > 10 ? " ..." : ""}`); }
  process.exit(bad ? 1 : 0);
}
