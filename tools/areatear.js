// Drawings an area move trigger tears apart. GD 2.2's area move (3006) shifts every OBJECT by its own distance to the player,
// so a crystal made of five triangles comes apart into slices as the player passes (seen in GD 2026-12-23, the geode look;
// the viewer draws no area triggers, so it never shows there). Pieces that touch must move alike: give the drawing one group
// and an ordinary move (tools/looks/kit.js S.passing), or keep area moves for things made of one piece.
//   node tools/areatear.js <level.gdlvl ...> [--gap 5]     TEAR = touching pieces moved more than `gap` units apart
"use strict";
const num = (p, k, d) => p && p[k] !== undefined ? +p[k] : d;

// how far apart two objects can be pushed: the move's size over its length, times how far apart they stand (at most the whole move)
function check(level, o = {}) {
  const GAP = o.gap || 5, by = new Map(), out = [];
  for (const q of level.objects) for (const g of String((q.props || {})[57] || "").split(".")) if (g) { if (!by.has(g)) by.set(g, []); by.get(g).push(q); }
  for (const t of level.objects) {
    if (t.id !== 3006) continue;
    const p = t.props || {}, len = num(p, 222, 0), dir = num(p, 262, 0), push = p[287] === "1", size = p[241] === "1" ? Math.hypot(num(p, 237, 0), num(p, 239, 0)) : Math.abs(num(p, 218, 0));
    if (!len || !size) continue;
    const half = q => { const r = q.props || {}, s = Math.max(Math.abs(num(r, 128, num(r, 32, 1))), Math.abs(num(r, 129, num(r, 32, 1)))); return 15 * s; };
    const G = (by.get(String(p[51])) || []).slice().sort((a, b) => a.x - b.x), reach = G.reduce((m, q) => Math.max(m, half(q)), 0); let n = 0, worst = 0, at = null;
    for (let i = 0; i < G.length; i++) for (let j = i + 1; j < G.length && G[j].x - G[i].x < half(G[i]) + reach; j++) {
      const a = G[i], b = G[j], dx = Math.abs(a.x - b.x), dy = Math.abs(a.y - b.y); if (dx > half(a) + half(b) || dy > half(a) + half(b)) continue;
      const d = dir === 1 ? dx : dir === 2 ? dy : Math.hypot(dx, dy), tear = Math.min(size * (push ? 2 : 1), size * d / len * (push ? 2 : 1));
      if (tear > GAP) { n++; if (tear > worst) { worst = tear; at = a; } } }
    if (n) out.push({ group: +p[51], n, worst: Math.round(worst * 10) / 10, x: Math.round(at.x), block: Math.round(at.x / 30) });
  }
  return out;
}
module.exports = { check };

if (require.main === module) {
  const GD = require("./io.js"), a = process.argv.slice(2), k = a.indexOf("--gap"), gap = k >= 0 ? +a.splice(k, 2)[1] : 5; let bad = 0;
  for (const f of a) { const L = GD.readGdlvl(f), r = check(L.level, { gap }); bad += r.length; console.log(r.length ? `TEAR  ${f}: ${r.slice(0, 6).map(e => `group ${e.group}: ${e.n} touching pairs, up to ${e.worst} units apart (block ${e.block})`).join("; ")}` : `ok    ${f}`); }
  process.exit(bad ? 1 : 0);
}
