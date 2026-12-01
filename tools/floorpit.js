// node tools/floorpit.js <level.gdlvl> [...]   -- a dark ridge on the floor that reads as a hole in the ground
//
// Evgeni 2026-11-30, ThumperJumper v2's UFO corridor in GD: "corridor in jumper still is like hole in the ground". The
// background's NEAR ridge (hellsky's B3 range, a rung's darkest colour) ran along the floor in near-black under a bright
// sky: between the structures the floor line had a black band over it, so the ground read as a pit. Every 300 units, with
// the colours the header and colour triggers give there: backdrop pieces (B2-B5, not blending) standing on the floor
// (bottom at or under 15, top 20-220 up), the nearest of them covering half the strip with no blocks standing on the floor
// there, in a colour under PIT x the luminance of the floor's lit top line: a near-black band right over a lit edge = a pit.
// PIT strips in a row are one spot. hellsky.js now lifts its near ridge toward the mid range (nearOf). rules.js "floor pit".
"use strict";
const path = require("path"), LOOK = require("../lib/look.js").LOOK;
const PIT = 0.12, BLACK = 0.06;     // near-black: a dark-red ridge with a glow at its base still reads as mountains (j, 2026-11-30)
// a channel set to blend in the header or a colour trigger (hellsky's light / fog) is a glow, not a ridge
const lum = c => (0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]) / 255;
function spots(L) {
  const tl = LOOK.timeline({ header: L.header, objects: L.objects }, x => x);
  const BL = (tl.flags && tl.flags.blend) || {}, isGlow = p => p[174] === "1" || BL[+p[21]];
  const W = { 693: 30, 211: 30, 1764: 30, 1753: 30 };
  const back = L.objects.filter(o => { const p = o.props || {}, z = +(p[24] || 0); return o.x != null && z < 0 && W[o.id] && !isGlow(p); })
    .map(o => { const p = o.props || {}, s = +(p[32] || 1), w = W[o.id] * s * +(p[128] || 1), h = W[o.id] * s * +(p[129] || 1);
      return { x0: o.x - w / 2, x1: o.x + w / 2, y0: o.y - h / 2, y1: o.y + h / 2, ch: +(p[21] || 0), z: +(p[24]), zo: +(p[25] || 0) }; })
    .filter(q => q.y0 <= 15 && q.y1 >= 40 && q.y1 <= 220 && q.ch);   // a ridge under 40 high hides behind the floor glow
  // the floor's lit top line (structdeco's floor rows: a T-layer strip at the ground line) and the blocks standing on it
  const tops = L.objects.filter(o => { const p = o.props || {}; return o.x != null && Math.abs(o.y) < 6 && +(p[24] || 0) > 0 && p[21] && !isGlow(p); })
    .map(o => { const p = o.props, w = 30 * +(p[32] || 1) * +(p[128] || 1); return { x0: o.x - w / 2, x1: o.x + w / 2, ch: +p[21] }; });
  const glows = L.objects.filter(o => { const p = o.props || {}; return o.x != null && +(p[24] || 0) < 0 && p[21] && isGlow(p); })
    .map(o => { const p = o.props, s = +(p[32] || 1), w = 30 * s * +(p[128] || 1), h = 30 * s * +(p[129] || 1); return { x0: o.x - w / 2, x1: o.x + w / 2, y0: o.y - h / 2, y1: o.y + h / 2, ch: +p[21], z: +(p[24] || 0), zo: +(p[25] || 0) }; });
  const O = require("../lib/objects.js"), sol = L.objects.filter(o => o.x != null && o.y > 0 && o.y < 60 && (O.kindOf ? O.kindOf(o.id) === "solid" : o.id === 1));
  const maxX = Math.max(0, ...L.objects.filter(o => o.x != null).map(o => o.x)), out = [];
  for (let x0 = 0; x0 < maxX; x0 += 300) {
    const st = LOOK.stateAt(tl, x0 + 150), cov = (set, x0, x1) => set.reduce((n, q) => n + Math.max(0, Math.min(q.x1 || q.x + 15, x1) - Math.max(q.x0 || q.x - 15, x0)), 0);
    if (cov(sol, x0, x0 + 300) > 240) continue;   // blocks stand on most of the floor here: they hide the ridge
    let top = 0; for (const q of tops) if (q.x0 < x0 + 300 && q.x1 > x0 && st.col[q.ch]) top = Math.max(top, lum(st.col[q.ch]));
    if (top < 0.3) continue;   // no lit floor line: the ridge can't read as the floor's far edge
    let near = null; for (const q of back) { if (q.x1 <= x0 || q.x0 >= x0 + 300) continue; if (!near || q.z > near.z) near = q; }
    if (!near) continue; const ws = back.filter(q => q.ch === near.ch && q.x1 > x0 && q.x0 < x0 + 300), c = st.col[near.ch];
    if (!c || cov(ws, x0, x0 + 300) < 150) continue;
    // a glow in front of the ridge low on the floor (hellsky's floor glow) adds to it, as GD blends it
    const seen = c.slice(); for (const g of glows) if ((g.z > near.z || (g.z === near.z && g.zo > near.zo)) && g.x0 < x0 + 150 && g.x1 > x0 + 150 && g.y0 < 20 && g.y1 > 30 && st.col[g.ch]) { const a = (st.opacity && st.opacity[g.ch] != null) ? st.opacity[g.ch] : 1; st.col[g.ch].forEach((v, j) => seen[j] = Math.min(255, seen[j] + v * a * 0.5)); }
    if (Math.max(...seen) / 255 < BLACK && lum(seen) < PIT * top) { const last = out[out.length - 1];
      if (last && last.ch === near.ch && last.x1 === x0) last.x1 = x0 + 300; else out.push({ x0, x1: x0 + 300, ch: near.ch, col: c.map(Math.round), top: +top.toFixed(2), block: Math.round(x0 / 30) }); }
  }
  return out;
}
module.exports = { spots, PIT };
if (require.main === module) {
  const io = require("./io.js"); let bad = 0;
  for (const f of process.argv.slice(2)) { const s = spots(io.readGdlvl(f).level); bad += s.length;
    console.log(`${path.basename(f)}: ${s.length ? s.length + " PIT" : "ok"}`);
    for (const q of s) console.log(`  PIT blocks ${q.block}-${Math.round(q.x1 / 30)}: ridge ch ${q.ch} rgb(${q.col}) right over the floor's lit line (luma ${q.top})`); }
  process.exit(bad ? 1 : 0);
}
