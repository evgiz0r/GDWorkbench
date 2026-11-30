// node tools/behindplay.js <level.gdlvl> [...] [--area 4]  -- bright deco crowding the gameplay
//
// Evgeni 2026-11-30 on ThroughHell in GD: "it looks inconsistent structures, not clear contrasts between objects. like a big
// mess in that area" -- a lava fountain's crown blob and broken column round a floating block and two saws, all one orange.
// BRIGHT DECO = a decoration on a channel lighter than 150 (luma) at 0.5+ opacity and blending (a glow: plain backdrop
// shapes are scenery), on a layer under T1, half a
// block or more in area (a blob: a glow, a splash; sparks and lines are detail). Each play
// object (block, slope, hazard) gets a box 30 units (a block) wider on every side; the bright deco's box area inside those boxes,
// summed over a 3-block window, over --area block^2 (default 4) is CLUTTER there: the eye cannot tell the play from the deco.
// (A bright piece BEHIND a block is hidden by it, so only the rim counts, not the block itself; a piece centred
// within 20 units of a block is that block's own dressing -- its glowing edge -- and is left out.)
//   check(level, o) -> {spots: [{block, area}], worst}   rules.js "deco behind play"
"use strict";
const OBJ = require("../lib/objects.js");
function colours(header) {
  const m = /(^|,)kS38,([^,]*)/.exec(header || ""), out = new Map(); if (!m) return out;
  for (const d of m[2].split("|").filter(Boolean)) { const a = d.split("_"), f = {}; for (let i = 0; i + 1 < a.length; i += 2) f[a[i]] = a[i + 1];
    if (f[6] != null) out.set(+f[6], Object.assign([+f[1], +f[2], +f[3]], { op: f[7] != null ? +f[7] : 1, blend: f[5] === "1" })); }
  return out;
}
const RIM = 30;   // the ring round a play object where a bright blob muddles it
const NATIVE = { 1764: 8.1 };   // objects drawn smaller than a block at scale 1 (d_small_ball)
const box = q => { const p = q.props || {}, sc = +(p[32] || 1) * (NATIVE[q.id] || 30) / 30, w = 15 * sc * +(p[128] || 1), h = 15 * sc * +(p[129] || 1), t = Math.abs(+(q.rot || 0)) % 90 > 1, r = t ? Math.max(w, h) : 0;
  return t ? [q.x - r, q.y - r, q.x + r, q.y + r] : [q.x - w, q.y - h, q.x + w, q.y + h]; };
function check(level, o = {}) {
  const C = colours(level.header), lim = o.area || 4, kind = q => (OBJ.objInfo(q.id) || {}).kind;
  const play = level.objects.filter(q => ["solid", "slope", "hazard"].includes(kind(q)) && q.x > 0).map(box);
  const bright = level.objects.filter(q => { if (kind(q) !== "decoration" || q.x <= 0) return false; const p = q.props || {};
    if (+(p[24] || 0) >= 5) return false; const rgb = C.get(+(p[21] || 0)); return rgb && 0.3 * rgb[0] + 0.59 * rgb[1] + 0.11 * rgb[2] > 150 && rgb.op >= 0.5 && rgb.blend; }).map(box)
    .filter(b => (b[2] - b[0]) < 300 && (b[3] - b[1]) < 300 && (b[2] - b[0]) * (b[3] - b[1]) >= 450);   // big washes are the backdrop; small sparks and lines are detail: blobs read as mess   // big washes (sky bands) are the backdrop, not pieces
  const G = 60, grid = new Map(); play.forEach((b, i) => { for (let gx = Math.floor((b[0] - RIM) / G); gx <= Math.floor((b[2] + RIM) / G); gx++) for (let gy = Math.floor((b[1] - RIM) / G); gy <= Math.floor((b[3] + RIM) / G); gy++) { const k = gx + "," + gy; if (!grid.has(k)) grid.set(k, []); grid.get(k).push(i); } });
  const per = new Map();
  const dist = (x, y, b) => Math.hypot(Math.max(b[0] - x, 0, x - b[2]), Math.max(b[1] - y, 0, y - b[3]));
  for (const d of bright) { const seen = new Set(); let a = 0;
    // a piece centred on a block's rim is the block's own dressing (its glowing edge): only free-standing pieces count
    const cx = (d[0] + d[2]) / 2, cy = (d[1] + d[3]) / 2, cand = grid.get(Math.floor(cx / G) + "," + Math.floor(cy / G)) || [];
    if (cand.some(i => dist(cx, cy, play[i]) < 20)) continue;
    for (let gx = Math.floor(d[0] / G); gx <= Math.floor(d[2] / G); gx++) for (let gy = Math.floor(d[1] / G); gy <= Math.floor(d[3] / G); gy++) for (const i of grid.get(gx + "," + gy) || []) { if (seen.has(i)) continue; seen.add(i);
      const p = play[i]; if (p[3] <= d[1] + 8) continue;   // the floor it stands on is not crowding
      const rim = [p[0] - RIM, p[1] - RIM, p[2] + RIM, p[3] + RIM];
      const ov = (A, B) => Math.max(0, Math.min(A[2], B[2]) - Math.max(A[0], B[0])) * Math.max(0, Math.min(A[3], B[3]) - Math.max(A[1], B[1]));
      a += ov(d, rim) - ov(d, p); }
    if (a > 0) { const k = Math.floor((d[0] + d[2]) / 2 / 90); per.set(k, (per.get(k) || 0) + a / 900); } }
  const spots = [...per].filter(([, a]) => a > lim).map(([k, a]) => ({ block: k * 3, area: +a.toFixed(1) })).sort((x, y) => x.block - y.block);
  return { spots, worst: spots.reduce((m, s) => Math.max(m, s.area), 0) };
}
module.exports = { check };

if (require.main === module) {
  const a = process.argv.slice(2), files = a.filter(x => !x.startsWith("--") && !/^[0-9.]+$/.test(x)), area = a.includes("--area") ? +a[a.indexOf("--area") + 1] : undefined;
  if (!files.length) { console.log(require("fs").readFileSync(__filename, "utf8").split("\n").filter(l => l.startsWith("//")).join("\n")); process.exit(1); }
  const { readGdlvl } = require("./io.js"); let bad = 0;
  for (const f of files) { const L = readGdlvl(f), r = check(L.level, { area }); if (r.spots.length) bad++;
    console.log(`${r.spots.length ? "CLUTTER" : "ok     "} ${L.name}: ${r.spots.length} spot(s) where bright deco crowds blocks / hazards${r.spots.length ? " (worst " + r.worst + " block^2): blocks " + r.spots.slice(0, 14).map(s => s.block + " (" + s.area + ")").join(", ") : ""}`); }
  process.exit(bad ? 1 : 0);
}
