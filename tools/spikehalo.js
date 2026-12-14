#!/usr/bin/env node
// node tools/spikehalo.js <level.gdlvl ...>
//   -> spike glow that reads as a WIDER SPIKE instead of a halo (Evgeni 2026-12-14 on RainbowRoad v19: "the spikes on the edges
//      are now fitting, but the glow deco shines out it looks wierd, the spike is a bit too wide, doesnt look real glow just
//      extended spike"). In the minimal / crystal style (tools/minimal.js) a spike's glow is on the hazard glow channel
//      (minimal.js CH.HGLOW, 864). Per spike:
//        PLATE  glow drawn as triangles (693) round the spike: a bigger copy of its shape, not light
//        WIDE   any glow piece reaching more than PAD (10) units past the spike's drawn triangle (an edge spike made small with a
//               full-size glow was the worst: the glow was twice the spike)
//   The halo minimal.js draws now: a 1293 gradient along each slanted side, the side's own length, ~6 units out.
//   check(objects) -> [{x, y, kind, why}]; in tools/rules.js ("spike halo").
"use strict";
const SD = require("./spikedesign.js");
const HGLOW = 864, PAD = 10;
function check(objects) {
  const spikes = objects.filter(o => SD.kindOf(o.id) === "spike").map(o => ({ x: o.x, y: o.y, half: 15 * SD.sizeOf(o) }));
  const glow = objects.filter(o => o.props && +o.props[21] === HGLOW && (o.id === 693 || o.id === 1293));
  if (!spikes.length || !glow.length) return [];
  // a grid of the spikes for the nearest lookup
  const cell = new Map(), key = (x, y) => Math.floor(x / 120) + "," + Math.floor(y / 120);
  for (const s of spikes) { const k = key(s.x, s.y); if (!cell.has(k)) cell.set(k, []); cell.get(k).push(s); }
  const near = (x, y) => { let best = null, bd = 1e9; const cx = Math.floor(x / 120), cy = Math.floor(y / 120);
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const s of cell.get((cx + i) + "," + (cy + j)) || []) { const d = Math.hypot(s.x - x, s.y - y); if (d < bd) { bd = d; best = s; } }
    return best && bd < best.half * 2.5 + 20 ? best : null; };
  const out = [], seen = new Map();
  for (const g of glow) {
    const s = near(g.x, g.y); if (!s) continue;
    const sx = Math.abs(+(g.props[128] || g.props[32] || 1)), sy = Math.abs(+(g.props[129] || g.props[32] || 1));
    const ext = g.id === 1293 ? Math.hypot(15 * sx / 2, 30 * sy / 2) : 15 * Math.max(sx, sy);   // 693: a 30-unit right triangle, centred
    const reach = Math.hypot(g.x - s.x, g.y - s.y) + ext;
    const kind = g.id === 693 ? "PLATE" : reach > s.half * 1.15 + PAD ? "WIDE" : null;
    if (!kind) continue;
    const k = s.x + "," + s.y; if (seen.has(k)) continue; seen.set(k, 1);
    out.push({ x: Math.round(s.x), y: Math.round(s.y), kind, why: kind === "PLATE" ? "glow drawn as a bigger triangle round the spike" : `glow reaches ${Math.round(reach - s.half)} units past the spike` });
  }
  return out;
}
module.exports = { check };
if (require.main === module) {
  const files = process.argv.slice(2).filter(a => a.endsWith(".gdlvl"));
  if (!files.length) { console.log(require("fs").readFileSync(__filename, "utf8").split("\n").filter(l => l.startsWith("//")).join("\n")); process.exit(1); }
  const { readGdlvl } = require("./io.js"); let bad = 0;
  for (const f of files) { const L = readGdlvl(f), r = check(L.level.objects); bad += r.length;
    const by = {}; r.forEach(q => by[q.kind] = (by[q.kind] || 0) + 1);
    console.log(`${L.name}: ${r.length ? r.length + " spike(s) with a glow that is not a halo " + JSON.stringify(by) : "every spike glow is a thin halo (or none)"}`);
    for (const q of r.slice(0, 8)) console.log(`   ${q.kind.padEnd(5)} block ${(q.x / 30 - 0.5).toFixed(1)}, row ${(q.y / 30 - 0.5).toFixed(1)}: ${q.why}`); }
  process.exit(bad ? 2 : 0);
}
