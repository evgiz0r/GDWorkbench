"use strict";
// Two things GD draws and our viewer does not, seen in Canvas Run's first GD shots (2026-12-23):
//  BLOCKY  a big circle made of the still disc 1764 scaled up. The sprite is 8 units wide, so from ~8x its edge is a staircase of
//          pixels in GD (the viewer draws a clean circle). `round(w, h)` = the same ellipse from flat squares: bars along its
//          edge (their outer sides make a polygon within 0.35 units of the curve) over a few slabs that fill it.
//  FADES   GD fades every object in and out at the screen's sides by its own centre, so a picture made of many small pieces goes
//          grey and patchy there. `still(objects)` sets key 64 (don't fade) and 67 (don't enter) on all of them.
// Usage: node tools/gdedge.js <level.gdlvl ...>     counts both (exit 1 on BLOCKY)
//        const E = require("./gdedge.js"); E.round(w, h) -> { fill: [[x0, y0, x1, y1]], bars: [[xa, ya, xb, yb, thick]] } about 0, 0
const DISC = 1764, UNIT = 8, BIG = 58, THIN = 24;   // a disc is blocky when it is over BIG units long and over THIN across
const FLAT = new Set([211, 693, 1764, 1293]);
const cache = new Map();
const inside = (x, y, a, b) => (x / a) ** 2 + (y / b) ** 2 <= 1;
function round(w, h) {
  const key = w.toFixed(1) + "x" + h.toFixed(1); if (cache.has(key)) return cache.get(key);
  const a = w / 2, b = h / 2, n = 2 * Math.ceil(Math.PI / Math.acos(1 - 0.35 / Math.max(a, b)) / 2), t = 0.2 * Math.min(w, h), bars = [], P = i => [a * Math.cos(2 * Math.PI * i / n), b * Math.sin(2 * Math.PI * i / n)];
  for (let i = 0; i < n; i++) { const [x0, y0] = P(i), [x1, y1] = P(i + 1), l = Math.hypot(x1 - x0, y1 - y0), nx = -(y1 - y0) / l * t / 2, ny = (x1 - x0) / l * t / 2; bars.push([x0 + nx, y0 + ny, x1 + nx, y1 + ny, t]); }
  // slabs: as few rows as leave no hole between them and the bars
  let fill = []; for (let k = 3; k <= 31; k += 2) { fill = []; for (let i = 0; i < k; i++) { const y0 = -b + i * h / k, y1 = y0 + h / k, m = Math.max(Math.abs(y0), Math.abs(y1)), hw = a * Math.sqrt(Math.max(0, 1 - (m / b) ** 2)); if (hw > 1) fill.push([-hw, y0 - (i ? 0.4 : 0), hw, y1 + (i < k - 1 ? 0.4 : 0)]); } if (holes({ fill, bars }, w, h) === 0) break; }
  const r = { fill, bars }; cache.set(key, r); return r;
}
const covers = (s, x, y) => s.fill.some(q => x >= q[0] && x <= q[2] && y >= q[1] && y <= q[3]) || s.bars.some(([xa, ya, xb, yb, t]) => { const l = Math.hypot(xb - xa, yb - ya), ux = (xb - xa) / l, uy = (yb - ya) / l, u = (x - xa) * ux + (y - ya) * uy, v = (y - ya) * ux - (x - xa) * uy; return u >= -0.01 && u <= l + 0.01 && Math.abs(v) <= t / 2 + 0.01; });
// points of the ellipse (half a unit inside its edge) no piece covers
function holes(s, w, h) { let n = 0; const d = Math.max(1, Math.min(w, h) / 40); for (let x = -w / 2; x <= w / 2; x += d) for (let y = -h / 2; y <= h / 2; y += d) if (inside(x, y, w / 2 - 0.6, h / 2 - 0.6) && !covers(s, x, y)) n++; return n; }
const blocky = (w, h) => Math.max(w, h) > BIG && Math.min(w, h) > THIN;
function still(objects) { for (const o of objects) { o.props = o.props || {}; o.props["64"] = "1"; o.props["67"] = "1"; } return objects; }
function check(objects) {
  const big = [], fades = { n: 0, of: 0 };
  for (const o of objects) { const p = o.props || {}; if (p[135] === "1") continue; if (FLAT.has(o.id)) { fades.of++; if (p[64] !== "1") fades.n++; }
    if (o.id === DISC) { const w = UNIT * +(p[128] ?? p[32] ?? 1), h = UNIT * +(p[129] ?? p[32] ?? 1); if (blocky(w, h)) big.push({ x: o.x, y: o.y, w: Math.round(w), h: Math.round(h) }); } }
  return { big, fades };
}
module.exports = { round, still, check, blocky, holes, covers, BIG };
if (require.main === module) { let bad = 0; for (const f of process.argv.slice(2)) { const r = check(require("./io.js").readGdlvl(f).level.objects); if (r.big.length) bad++;
  console.log(`${f}: BLOCKY ${r.big.length} big discs${r.big.length ? " (first at block " + r.big.slice(0, 4).map(q => `${Math.round(q.x / 30)}: ${q.w}x${q.h}`).join(", ") + ")" : ""}; FADES ${r.fades.n} of ${r.fades.of} flat pieces fade at the screen's sides`); } process.exit(bad ? 1 : 0); }
