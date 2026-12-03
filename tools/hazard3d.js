#!/usr/bin/env node
// node tools/hazard3d.js <level.gdlvl ...>
//   -> FLAT HAZARDS ON 3D STRUCTURES (Evgeni 2026-12-03, deco workbook: "non 3d spikes and saws dont fit the 3d vibe"; "if we
//      have 2d structure, then nice 2d spikes are good ... if 3d structures we need to make sure spike and hazards also bit of
//      3d. the deco / background and so can be flat"): a spike or saw within 3 blocks of a structure drawn with depth
//      (structdesign.js depth(): its side faces are B1 copies darkened to hsv value 0.5 / 0.35) that has no depth sweep of its
//      own (spikedesign.js prism / disc: copies of its shape 7 or 14 units up-right).
//        FLAT  N of M hazards next to 3D structures have no depth
//   structdeco.js gives every hazard of a section with depth blocks its prism / disc (section "hazards3d": false = off).
//   rules.js "hazard 3d". Exported: check(level) -> {flat: [{x, y, id}], near3d}
"use strict";
const SPK = require("./spikedesign.js");
function check(level) {
  const O = level.objects, hsvOf = o => String((o.props || {})[43] || "");
  const faces = O.filter(o => +((o.props || {})[24]) === 3 && /^0a1a0\.(5|35)a0a0$/.test(hsvOf(o)));
  if (!faces.length) return { flat: [], near3d: 0 };
  const near = new Set(faces.map(o => Math.floor(o.x / 90) + "," + Math.floor(o.y / 90)));
  const is3d = h => { const c = Math.floor(h.x / 90), r = Math.floor(h.y / 90); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) if (near.has((c + a) + "," + (r + b))) return true; return false; };
  // the depth sweep since 2026-12-03 (spikedesign.js prismFaces / discFaces): solid side faces (693 triangles, a 211 band,
  // a 87 back disc) darkened to 0.35 / 0.55 / 0.8, centred up-right of the hazard within its depth
  const sweep = O.filter(o => (o.id === 693 || o.id === 211 || o.id === 87) && /^0a1a0\.(35|55|8)a0a0$/.test(hsvOf(o)));
  const has = h => sweep.some(o => o.x - h.x >= -6 && Math.hypot(o.x - h.x, o.y - h.y) <= 36);
  const H = O.filter(o => SPK.kindOf(o.id) && is3d(o)), flat = H.filter(h => !has(h)).map(h => ({ x: h.x, y: h.y, id: h.id }));
  return { flat, near3d: H.length };
}
module.exports = { check };
if (require.main === module) { const { readGdlvl } = require("./io.js"); let bad = 0;
  for (const f of process.argv.slice(2).filter(x => x.endsWith(".gdlvl"))) { const r = check(readGdlvl(f).level); if (r.flat.length) bad++;
    console.log(`${r.flat.length ? "FLAT" : "ok  "} ${f}: ${r.flat.length} of ${r.near3d} hazards next to 3D structures have no depth` + (r.flat.length ? ` (first at block ${(r.flat[0].x / 30).toFixed(1)}, row ${(r.flat[0].y / 30).toFixed(1)})` : "")); }
  process.exit(bad ? 1 : 0); }
