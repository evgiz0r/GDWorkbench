// node tools/barehaz.js <level.gdlvl ...> [--fix]   -- spikes and saws left bare in a dressed level
//
// Evgeni 2026-12-01 on TowerOfSkill v13 (floor 2, before the spider portal): "spike without deco ( there are some more )".
// The deco pass dresses every hazard of a section with its design (tools/spikedesign.js through structdeco); spikes added
// AFTER it (lastfix's closers, deadend's blockers, spikebed, portalflat) came out as GD's plain spike. A hazard is DRESSED
// when a decoration object sits on it (centre within 0.6 of its size); BARE otherwise, in a level where most are dressed.
//   check(objects) -> {bare: [{i, id, x, y}], dressed, total}     rules.js "bare hazards"
//   PLAIN = a saw whose dressing is all behind its opaque black body (reads as a plain saw in GD)
//   dress(objects) -> n: each bare hazard gets a copy of the dressing of the nearest dressed hazard of the same id (offsets
//   turned by the difference in rotation and flipped with it), so it wears its section's design.
"use strict";
const fs = require("fs");
const O = require("../lib/objects.js");
const kind = q => (O.objInfo(q.id) || {}).kind;
const HAZ_R = id => (id === 8 || id === 39 || id === 103 || id === 392 || id === 1705 || id === 1706 || id === 1707) ? 15 : 20;
function parts(objects) {
  const haz = [], deco = [];
  objects.forEach((q, i) => { const k = kind(q); if (k === "hazard") haz.push(i); else if (k !== "solid" && k !== "slope" && k !== "trigger" && k !== "portal" && q.id !== 914) deco.push(i); });
  // a grid of deco by 30-unit cell
  const cell = new Map(); for (const i of deco) { const q = objects[i], key = Math.round(q.x / 30) + ":" + Math.round(q.y / 30); if (!cell.has(key)) cell.set(key, []); cell.get(key).push(i); }
  const on = h => { const q = objects[h], r = HAZ_R(q.id) * +((q.props || {})[32] || 1) * 0.6, out = [];
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (const i of cell.get((Math.round(q.x / 30) + dx) + ":" + (Math.round(q.y / 30) + dy)) || [])
      if (Math.hypot(objects[i].x - q.x, objects[i].y - q.y) <= r) out.push(i);
    return out; };
  return { haz, on };
}
// PLAIN: dressed, but nothing in front of a saw (Evgeni 2026-12-01 on GDLM 99 v3.3 in GD: "saws also plain no deco"): GD's
// saw body is an opaque black disc, so a dressing all behind it (a cog, a glow) reads as a plain black saw
const LAYER = q => +((q.props || {})[24] || 5);   // key 24: B5 -5 .. B1 3, T1 5 .. T4 11; a hazard's default is T1
const isSaw = q => (O.objInfo(q.id) || {}).shape === "saw";
const looksPlain = (objects, h, p) => isSaw(objects[h]) && !p.some(i => LAYER(objects[i]) > LAYER(objects[h]) || (LAYER(objects[i]) === LAYER(objects[h]) && +((objects[i].props || {})[25] || 0) > +((objects[h].props || {})[25] || 0)));
function check(objects) {
  const { haz, on } = parts(objects), bare = [];
  let dressed = 0; for (const h of haz) { const p = on(h); if (p.length && !looksPlain(objects, h, p)) dressed++; else bare.push({ i: h, id: objects[h].id, x: Math.round(objects[h].x), y: Math.round(objects[h].y), plain: p.length > 0 }); }
  return { bare: dressed >= haz.length * 0.5 ? bare : [], dressed, total: haz.length };
}
function dress(objects) {
  const { haz, on } = parts(objects), dressedBy = new Map();
  for (const h of haz) { const p = on(h); if (p.length && !looksPlain(objects, h, p)) dressedBy.set(h, p); }
  if (dressedBy.size < haz.length * 0.5) return 0;
  const add = []; let n = 0;
  for (const h of haz) { if (dressedBy.has(h)) continue; const q = objects[h];
    let best = null, bd = Infinity; for (const [d] of dressedBy) { const s = objects[d]; if (s.id !== q.id) continue; const dd = Math.abs(s.x - q.x) + Math.abs(s.y - q.y) * 0.5; if (dd < bd) { bd = dd; best = d; } }
    if (best == null) continue; const s = objects[best];
    const da = ((q.rot || 0) - (s.rot || 0)) * Math.PI / 180, flip = (!!q.flipY) !== (!!s.flipY), c = Math.cos(da), sn = Math.sin(da);
    for (const i of dressedBy.get(best)) { const p = objects[i]; let dx = p.x - s.x, dy = p.y - s.y; if (flip) dy = -dy;
      const nx = dx * c + dy * sn, ny = -dx * sn + dy * c;
      add.push(Object.assign({}, p, { x: +(q.x + nx).toFixed(2), y: +(q.y + ny).toFixed(2), rot: (p.rot || 0) + ((q.rot || 0) - (s.rot || 0)), flipY: flip ? !p.flipY : !!p.flipY, props: Object.assign({}, p.props) })); }
    n++; }
  objects.push(...add); return n;
}
module.exports = { check, dress };
if (require.main === module) {
  const a = process.argv.slice(2), files = a.filter(x => x.endsWith(".gdlvl"));
  if (!files.length) { console.log(fs.readFileSync(__filename, "utf8").split("\n").filter(l => l.startsWith("//")).join("\n")); process.exit(1); }
  const { readGdlvl, writeGdlvl } = require("./io.js"); let bad = 0;
  for (const f of files) { const R = readGdlvl(f), r = check(R.level.objects); bad += r.bare.length;
    console.log(`${r.bare.length ? "!!" : "ok"} ${R.name}: ${r.dressed}/${r.total} hazards dressed, ${r.bare.length} bare` + r.bare.slice(0, 12).map(b => `\n   ${b.plain ? "PLAIN" : "BARE"} id ${b.id} at x ${b.x} y ${b.y} (block ${(b.x / 30).toFixed(1)})`).join(""));
    if (a.includes("--fix") && r.bare.length) { const n = dress(R.level.objects); writeGdlvl(f, R.rec, R.level); console.log(`   dressed ${n}`); } }
  process.exit(bad ? 1 : 0);
}
