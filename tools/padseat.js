// node tools/padseat.js <level.gdlvl ...>  -- pads that hang off their surface (rules.js "pad seat")
//
// GD pictures of the full Hellgate (2026-12-23, 226-229 s): the pads of the beat ending hung half a block over the floor and under
// the roof. A spec entry ["yellow pad", col, row] stands in the MIDDLE of its cell; a pad on a floor needs dy -12, on a roof dy 12
// with rot 180. A pad reads as part of the block it lies on, so: from the pad's flat side to the nearest solid or slope that way
// (the ground counts) at most MAX units. Hidden pads (key 135) and pads turned on their side are left out.
//   hanging(GD, objects) -> [{ x, y, id, gap }]    (gap null = nothing within two blocks)
"use strict";
const MAX = 6, REACH = 60;
function hanging(GD, objects) {
  const pads = [], cols = new Map();
  for (const o of objects) { const i = GD.objInfo(o.id); if (!i) continue; const p = o.props || {};
    if (i.kind === "pad") { if (p[135] !== "1") pads.push(o); continue; }
    if ((i.kind !== "solid" && i.kind !== "slope") || p[121] === "1") continue;
    const s = (+p[32] || 1), w = ((i.hit && i.hit.w) || 30) * (+p[128] || s) / 2, h = ((i.hit && i.hit.h) || 30) * (+p[129] || s) / 2;
    for (let c = Math.floor((o.x - w + 0.1) / 30); c <= Math.floor((o.x + w - 0.1) / 30); c++) { if (!cols.has(c)) cols.set(c, []); cols.get(c).push([o.y - h, o.y + h, i.kind]); } }
  const out = [];
  for (const o of pads) { const p = o.props || {}, rot = (((o.rot || 0) % 360) + 360) % 360; if (rot % 180 > 1 && rot % 180 < 179) continue;
    const down = (rot < 90 || rot > 270) !== (p[5] === "1"); let gap = down ? o.y : Infinity;
    for (const [a, b, k] of cols.get(Math.floor(o.x / 30)) || []) { if (k === "slope" && o.y > a - 4 && o.y < b + 4) { gap = 0; break; }
      const g = down ? o.y - b : a - o.y; if (g > -15 && g < gap) gap = Math.max(0, g); }
    if (gap > MAX) out.push({ x: o.x, y: o.y, id: o.id, gap: gap > REACH ? null : Math.round(gap) }); }
  return out.sort((a, b) => a.x - b.x);
}
module.exports = { hanging, MAX };
if (require.main === module) {
  const { readGdlvl, GD } = require("./io.js"), fs = process.argv.slice(2).filter(x => !x.startsWith("--")); let bad = 0;
  if (!fs.length) { console.log("usage: node tools/padseat.js <level.gdlvl ...>"); process.exit(1); }
  for (const f of fs) { const L = readGdlvl(f), r = hanging(GD, L.level.objects); bad += r.length;
    console.log(`${r.length ? "WARN" : "ok  "} ${L.name}: ${r.length} pad(s) hang off their surface${r.length ? " at blocks " + r.slice(0, 12).map(p => (p.x / 30).toFixed(1) + (p.gap == null ? " (nothing there)" : ` (${p.gap} units)`)).join(", ") : ""}`); }
  process.exit(bad ? 1 : 0);
}
