// node tools/blendlayer.js <level.gdlvl> [...] [--fix]  -- blending deco GD hides under the plain pieces of its own layer
//
// Evgeni 2026-11-30, ThroughHell v5.2 in GD: "no lava from the game", no glowing cracks on the structures; the viewer showed
// both. GDLM 84 render lab (tools/renderlab.js) settled it in the game: GD draws all of a z layer's BLENDING objects under
// all its plain ones, whatever their z order. The cracks (blending, T1, order 12-13) went under the T1 brick pieces (order
// 4-11); with blending off, or on T2, they showed. The fountains' hot cores (blending, B3) went under their dark bodies (B3).
// The viewer (lib/art.js) draws it the same way since then.
//   COVERED  a blending object over a plain one of the same layer that has a LOWER z order (so it was meant to be on top)
//   check(level) -> {covered: n, byChannel: {ch: n}, spots: [blocks]}
//   fix(level)   -> each covered object lifted one layer (again, up to 4 rounds, while the next layer covers it too) (B5 -5, B4 -3, B3 -1, B2 1, B1 3, T1 5, T2 7, T3 9, T4 11), its order
//                   kept; make.js runs it on every write, rules.js gates on check()
"use strict";
const A = require("../lib/objects_art.js");
const LAYERS = [-5, -3, -1, 1, 3, 5, 7, 9, 11];

function blendChannels(header) {
  const out = new Set([1005, 1006, 1007]), m = /(^|,)kS38,([^,]*)/.exec(header || "");
  if (m) for (const d of m[2].split("|").filter(Boolean)) { const a = d.split("_"), f = {}; for (let i = 0; i + 1 < a.length; i += 2) f[a[i]] = a[i + 1];
    if (f[6] == null) continue; if (f[5] === "1") out.add(+f[6]); else out.delete(+f[6]); }
  return out;
}
const art = id => (A.ART || {})[id];
const layerOf = o => { const z = +((o.props || {})[24] || 0); return z || ((art(o.id) || [])[0]) || 5; };
const orderOf = o => { const z = (o.props || {})[25]; return z != null && z !== "" ? +z : ((art(o.id) || [])[1] || 0); };
const chOf = o => +((o.props || {})[21] || 0) || ((art(o.id) || [])[2] || 0);
const box = o => { const p = o.props || {}, s = +(p[32] || 1), w = 15 * s * +(p[128] || 1), h = 15 * s * +(p[129] || 1), r = Math.max(w, h);
  return +(o.rot || 0) % 90 ? [o.x - r, o.x + r, o.y - r, o.y + r] : [o.x - w, o.x + w, o.y - h, o.y + h]; };

function covered(level) {
  const bl = blendChannels(level.header), cells = new Map(), out = [];
  const drawn = level.objects.filter(o => art(o.id) && o.id !== 914 && String((o.props || {})[135] || "") !== "1");   // key 135 = hidden: it covers nothing
  for (const o of drawn) { if (bl.has(chOf(o))) continue; const b = box(o);
    for (let c = Math.floor(b[0] / 90); c <= Math.floor(b[1] / 90); c++) { if (!cells.has(c)) cells.set(c, []); cells.get(c).push([o, b]); } }
  for (const o of drawn) {
    if (!bl.has(chOf(o))) continue;
    const b = box(o), L = layerOf(o), Z = orderOf(o), seen = new Set();
    let hit = false;
    for (let c = Math.floor(b[0] / 90); c <= Math.floor(b[1] / 90) && !hit; c++) for (const [q, qb] of cells.get(c) || []) {
      if (seen.has(q)) continue; seen.add(q);
      if (layerOf(q) !== L || orderOf(q) >= Z) continue;
      const ox = Math.min(b[1], qb[1]) - Math.max(b[0], qb[0]), oy = Math.min(b[3], qb[3]) - Math.max(b[2], qb[2]);
      if (ox > 2 && oy > 2) { hit = true; break; } }
    if (hit) out.push(o);
  }
  return out;
}
function check(level) {
  const c = covered(level), byChannel = {};
  for (const o of c) byChannel[chOf(o)] = (byChannel[chOf(o)] || 0) + 1;
  return { covered: c.length, byChannel, spots: [...new Set(c.map(o => Math.round(o.x / 30)))].slice(0, 12) };
}
function fix(level) { let n = 0; for (let k = 0; k < 4; k++) { const m = fixOnce(level); n += m; if (!m) break; } return n; }
function fixOnce(level) {
  const c = covered(level);
  for (const o of c) { const L = layerOf(o), i = LAYERS.indexOf(L); if (i < 0 || i === LAYERS.length - 1) continue;
    o.props = o.props || {}; o.props[24] = String(LAYERS[i + 1]); if (o.props[25] == null) o.props[25] = String(orderOf(o)); }
  return c.length;
}
module.exports = { check, fix, blendChannels };

if (require.main === module) {
  const a = process.argv.slice(2), files = a.filter(x => !x.startsWith("--"));
  if (!files.length) { console.log(require("fs").readFileSync(__filename, "utf8").split("\n").filter(l => l.startsWith("//")).join("\n")); process.exit(1); }
  const { readGdlvl, writeGdlvl } = require("./io.js"); let bad = 0;
  for (const f of files) { const R = readGdlvl(f), r = check(R.level);
    console.log(`${r.covered ? "UNDER" : "ok   "} ${R.name}: ${r.covered} blending object(s) GD draws under plain pieces of their layer${r.covered ? " -- channels " + Object.entries(r.byChannel).map(([c, n]) => c + " x" + n).join(", ") + "; blocks " + r.spots.join(", ") : ""}`);
    if (r.covered && a.includes("--fix")) { const n = fix(R.level); writeGdlvl(f, R.rec, R.level); console.log(`   lifted ${n} a layer -> ${f}`); }
    else if (r.covered) bad++; }
  process.exit(bad ? 1 : 0);
}
