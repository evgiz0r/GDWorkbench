#!/usr/bin/env node
// node tools/hazdecoy.js <level.gdlvl ...>
//   -> FAKE HAZARDS AND WEAK HAZARDS (Evgeni 2026-12-03, deco workbook: "there is still that fake spike lines which are
//      confusing, better to find something doesnt resemble that much to a hazard, those non hazards should have weaker
//      features than the hazards themelves"; and "the spikes are still much weaker than the structures"):
//        DECOY  pointed deco (a fake spike 1889, spike art 8 / 39 / 103 / 392, deco spikes 20 / 21) standing within 2 blocks
//               of a real spike or saw but outside it, drawn bright (its colour's brightest channel x hsv value >= 120 of 255):
//               it reads as one more hazard
//        WEAK   a dressed spike whose drawn parts have nothing bright (no part >= 200): a dark spike beside lit blocks
//   spikedesign.js draws every part outside a hazard in the dark deep colour (flank = round pebbles) and lights the bands
//   inside; structdeco.js gives every hazard a glow. rules.js "hazard decoy". Exported: check(level) -> {decoy, weak, dressed}
"use strict";
const SPK = require("./spikedesign.js");
const POINTED = new Set([1889, 8, 39, 103, 392, 20, 21]);
function channels(header) { const m = /(?:^|,)kS38,([^,]*)/.exec(header || ""), out = {};
  if (m) for (const c of m[1].split("|")) { const a = c.split("_"), f = {}; for (let i = 0; i + 1 < a.length; i += 2) f[a[i]] = +a[i + 1]; if (f[6] != null) out[f[6]] = [f[1] || 0, f[2] || 0, f[3] || 0]; }
  return out; }
function check(level) {
  const O = level.objects, ch = channels(level.header);
  // colour triggers (899: key 23 target, 7 / 8 / 9 rgb) set a channel later in the level: take the brightest it gets
  for (const t of O) if (t.id === 899 && t.props) { const c = +t.props[23], rgb = [+t.props[7] || 0, +t.props[8] || 0, +t.props[9] || 0]; if (c && (!ch[c] || Math.max(...rgb) > Math.max(...ch[c]))) ch[c] = rgb; }
  const bright = o => { const p = o.props || {}, c = +(p[21] || 0), rgb = ch[c]; if (!rgb) return null;
    const v = String(p[43] || "").split("a"), val = v.length >= 3 && v[2] !== "" ? +v[2] : 1; return Math.max(...rgb) * val; };
  const H = O.filter(o => SPK.kindOf(o.id)), deco = O.filter(o => !SPK.kindOf(o.id) && o.id !== 899);
  const half = h => (SPK.kindOf(h.id) === "saw" ? 15 * SPK.sizeOf(h) * 1.1 : 17 * SPK.sizeOf(h));
  // a spike draws a 30 x 30 square cell: anything whose centre is inside it (fork tips, inner bands) is the hazard itself
  const within = (o, h) => SPK.kindOf(h.id) === "saw" ? Math.hypot(o.x - h.x, o.y - h.y) <= half(h) : Math.abs(o.x - h.x) <= half(h) && Math.abs(o.y - h.y) <= half(h);
  const decoy = [], weak = []; let dressed = 0;
  // a grid of hazards for the "near" test
  const cell = new Map(); for (const h of H) { const k = Math.floor(h.x / 60) + "," + Math.floor(h.y / 60); (cell.get(k) || cell.set(k, []).get(k)).push(h); }
  const nearH = o => { const out = []; const cx = Math.floor(o.x / 60), cy = Math.floor(o.y / 60);
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const h of cell.get((cx + a) + "," + (cy + b)) || []) if (Math.hypot(o.x - h.x, o.y - h.y) <= 60) out.push(h); return out; };
  const parts = new Map();
  for (const o of deco) { const nh = nearH(o); if (!nh.length) continue;
    const inside = nh.some(h => within(o, h));
    for (const h of nh) if (Math.hypot(o.x - h.x, o.y - h.y) <= half(h) * 1.1) (parts.get(h) || parts.set(h, []).get(h)).push(o);
    if (inside || !POINTED.has(o.id)) continue;
    const b = bright(o); if (b != null && b >= 120) decoy.push({ x: o.x, y: o.y, id: o.id, b: Math.round(b) }); }
  for (const h of H) { if (SPK.kindOf(h.id) !== "spike") continue; const ps = parts.get(h) || []; if (!ps.length) continue; dressed++;
    const top = Math.max(...ps.map(bright).filter(v => v != null), 0); if (top < 200) weak.push({ x: h.x, y: h.y, top: Math.round(top) }); }
  return { decoy, weak, dressed };
}
module.exports = { check };
if (require.main === module) { const { readGdlvl } = require("./io.js"); let bad = 0;
  for (const f of process.argv.slice(2).filter(x => x.endsWith(".gdlvl"))) { const r = check(readGdlvl(f).level); if (r.decoy.length || r.weak.length) bad++;
    console.log(`${r.decoy.length ? "DECOY" : r.weak.length ? "WEAK " : "ok   "} ${f}: ${r.decoy.length} bright pointed deco beside hazards, ${r.weak.length} of ${r.dressed} dressed spikes with nothing bright`
      + (r.decoy.length ? ` (first decoy at block ${(r.decoy[0].x / 30).toFixed(1)}, row ${(r.decoy[0].y / 30).toFixed(1)})` : "")); }
  process.exit(bad ? 1 : 0); }
