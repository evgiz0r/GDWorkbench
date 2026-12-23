// node tools/portalseat.js <level.gdlvl ...>  -- portals drawn half sunk into the floor or roof (rules.js "portal in block")
//
// GD pictures of the full Hellgate (2026-12-23, 122 s and 179 s): "the floor covers the bottom of the ship portal". A portal's
// height is play: it sets the band of a flying mode, so it often stands lower than its picture has room for, and GD draws a
// portal's back half under the blocks whatever its layer. So the real portal stays where it is, not drawn (key 135), and a
// picture of it that nothing touches (key 121, No Touch) stands clear of the blocks, at most MAX units away. A portal squeezed from
// both sides, or one that would need more than MAX, is left as it is (tools/playtop.js inBlock still lists it).
//   seats(GD, objects) -> [{ o, dy, tall }]   tall = the picture's height scale
//   fix(GD, level)     -> how many portals got their picture moved; make.js runs it on every level with "dress" (spec "portalSeat": false = off)
"use strict";
const MAX = 27, W = 12, H = 36, KINDS = new Set(["mode", "gravity", "speed", "size", "dual"]);
function seats(GD, objects) {
  const cols = new Map(), out = [], P = o => o.props || {};
  for (const o of objects) { const i = GD.objInfo(o.id); if (!i || i.kind !== "solid" || P(o)[121] === "1" || P(o)[32] || P(o)[128] || P(o)[129]) continue;
    const c = Math.floor(o.x / 30); (cols.get(c) || cols.set(c, []).get(c)).push(o); }
  const near = (x, y, H) => { const v = []; for (let c = Math.floor((x - 27) / 30); c <= Math.floor((x + 27) / 30); c++) for (const b of cols.get(c) || []) if (Math.abs(b.x - x) < W + 15 - 4 && Math.abs(b.y - y) < H + 15 - 0.5) v.push(b); return v; };
  for (const o of objects) { const i = GD.objInfo(o.id), p = P(o); if (!i || !KINDS.has(i.kind) || p[135] === "1" || p[121] === "1" || p[32] || (((o.rot || 0) % 180) + 180) % 180) continue;
    const own = Math.abs(+p[129]) || 1, now = near(o.x, o.y, H * own); if (!now.length) continue;
    for (const tall of own > 1 ? [own, 1] : [own]) {   // its own height first, then the normal one
      const h = H * tall, v = near(o.x, o.y, h), under = v.filter(b => b.y < o.y), over = v.filter(b => b.y >= o.y); if (under.length && over.length) continue;
      const dy = under.length ? Math.max(...under.map(b => b.y)) + 15 + h - o.y : over.length ? Math.min(...over.map(b => b.y)) - 15 - h - o.y : 0;
      if ((tall === own && Math.abs(dy) < 4) || Math.abs(dy) > MAX * own || near(o.x, o.y + dy, h).length) { if (tall === own && Math.abs(dy) < 4) break; continue; }
      out.push({ o, dy, tall }); break; } }
  return out;
}
function fix(GD, level) {
  const s = seats(GD, level.objects);
  for (const { o, dy, tall } of s) { const props = Object.assign({}, o.props, { 121: "1" }); if (props[129]) props[129] = String(tall);
    level.objects.push(Object.assign({}, o, { y: o.y + dy, props })); o.props = Object.assign({}, o.props, { 135: "1" }); }
  return s.length;
}
module.exports = { seats, fix, MAX };
if (require.main === module) {
  const { readGdlvl, GD } = require("./io.js"), fs = process.argv.slice(2).filter(x => !x.startsWith("--")); let bad = 0;
  if (!fs.length) { console.log("usage: node tools/portalseat.js <level.gdlvl ...>"); process.exit(1); }
  for (const f of fs) { const L = readGdlvl(f), r = seats(GD, L.level.objects); bad += r.length;
    console.log(`${r.length ? "WARN" : "ok  "} ${L.name}: ${r.length} portal(s) drawn into the floor or roof${r.length ? " at blocks " + r.slice(0, 12).map(q => (q.o.x / 30).toFixed(1) + ` (${Math.round(Math.abs(q.dy))} units)`).join(", ") : ""}`); }
  process.exit(bad ? 1 : 0);
}
