// node tools/zorder.js <level.gdlvl> [...]  -- pieces GD draws in another order than the builder asked for (key 25)
//
// GD keeps the order inside a z layer (key 25) as a WHOLE number, and 0 means "none given": the object's own default order (a flat
// square / triangle -7, a disc -5, a glow strip or a gear 9). So 0.2 and 0.6 are both "none given", and an order of 0 can jump over
// everything (a gear) or under everything (a square). Seen in GD 2026-12-23 on the looks demo: magma's brickwork lay under its own
// wall fill, saws lost their discs, geode crystals broke up. The viewer had sorted the numbers as they were written, so it looked right there.
//   FLIP  overlapping pieces of one layer that GD draws the other way round, with where (blocks)
// whole(level) (tools/io.js writeGdlvl runs it on every write; GDLM_ZWHOLE=0 = off) gives every layer that has a fraction or a 0
// whole numbers in the same order, never 0; a piece with no order of its own counts at its default and gets a number only when
// that has to move. Layers with neither are left as they are, so writing a level twice changes nothing. Test: node tests/zorder.js
"use strict";
const ART = require("../lib/objects_art.js").ART || {}, { LOOK } = require("../lib/look.js"), GD = require("../lib/objects.js");
const own = o => { const v = (o.props || {})[25]; return v != null && v !== "" && Number.isFinite(+v) ? +v : null; };
// orbs, pads and portals are not in the art table: they count at 12 (assumed: over the deco of their layer), so renumbering never buries one
const TOP = 12, kindOf = o => (GD.objInfo(o.id) || {}).kind || "decoration", defOf = o => (ART[o.id] ? ART[o.id][1] || 0 : TOP);
const layerOf = o => +((o.props || {})[24] || 0) || (ART[o.id] || [])[0] || 5;
const asked = o => { const v = own(o); return v == null ? defOf(o) : v; };
const loose = v => v === 0 || !Number.isInteger(v);
const drawn = o => !!ART[o.id] || !/^(decoration|trigger)$/.test(kindOf(o));

function layers(level) { const m = new Map(); for (const o of level.objects) if (drawn(o)) { const L = layerOf(o); if (!m.has(L)) m.set(L, []); m.get(L).push(o); } return m; }

function whole(level) {
  let n = 0;
  for (const list of layers(level).values()) {
    if (!list.some(o => { const v = own(o); return v != null && loose(v); })) continue;
    const vals = [...new Set(list.map(asked))].sort((a, b) => a - b), to = new Map();
    let p = 0; for (const v of vals) if (v > 0) { p = Math.max(p + 1, Math.ceil(v)); to.set(v, p); }
    p = 0; for (const v of vals.slice().reverse()) if (v <= 0) { p = Math.min(p - 1, Math.floor(v)); to.set(v, p); }
    for (const o of list) { const v = to.get(asked(o)); if (own(o) == null ? v === defOf(o) : own(o) === v) continue; (o.props = o.props || {})[25] = String(v); n++; }
  }
  return n;
}

const box = o => { const p = o.props || {}, s = +(p[32] || 1), u = o.id === 1764 ? 4 : 15, w = u * s * Math.abs(+(p[128] || 1)), h = u * s * Math.abs(+(p[129] || 1)), a = (o.rot || 0) * Math.PI / 180, c = Math.abs(Math.cos(a)), d = Math.abs(Math.sin(a));
  return [o.x - w * c - h * d, o.x + w * c + h * d, o.y - w * d - h * c, o.y + w * d + h * c]; };
// -> [{layer, n, spots, ids}]: overlapping pairs of one layer whose asked order and GD's order disagree (different colours only)
function check(level) {
  const res = [];
  for (const [L, list] of layers(level)) {
    if (!list.some(o => { const v = own(o); return v != null && loose(v); })) continue;
    const cells = new Map(), e = { layer: L, n: 0, spots: new Set(), ids: {} };
    const all = list.map((o, i) => ({ o, i, a: asked(o), g: ART[o.id] ? LOOK.zOrder(o) : Math.trunc(own(o) || 0) || TOP, b: box(o), c: (o.props || {})[21] || "" }));
    for (const q of all) for (let c = Math.floor(q.b[0] / 90); c <= Math.floor(q.b[1] / 90); c++) { if (!cells.has(c)) cells.set(c, []); cells.get(c).push(q); }
    for (const [c, l] of cells) for (const q of l) { if (!(own(q.o) != null && loose(own(q.o)))) continue;
      for (const r of l) { if (r === q || r.c === q.c || Math.max(Math.floor(q.b[0] / 90), Math.floor(r.b[0] / 90)) !== c) continue;
        if (own(r.o) != null && loose(own(r.o)) && r.i < q.i) continue; // a pair of two loose ones counts once
        const want = Math.sign(q.a - r.a) || Math.sign(q.i - r.i), gd = Math.sign(q.g - r.g) || Math.sign(q.i - r.i); if (want === gd) continue;
        if (Math.min(q.b[1], r.b[1]) - Math.max(q.b[0], r.b[0]) <= 2 || Math.min(q.b[3], r.b[3]) - Math.max(q.b[2], r.b[2]) <= 2) continue;
        e.n++; e.spots.add(Math.round(q.o.x / 30)); const k = [q.o.id, r.o.id].sort((a, b) => a - b).join("/"); e.ids[k] = (e.ids[k] || 0) + 1; } }
    if (e.n) res.push({ layer: L, n: e.n, spots: [...e.spots].sort((a, b) => a - b), ids: Object.entries(e.ids).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([k, n]) => k + " x" + n) }); }
  return res.sort((a, b) => b.n - a.n);
}
module.exports = { whole, check };

if (require.main === module) {
  const files = process.argv.slice(2).filter(x => !x.startsWith("--"));
  if (!files.length) { console.log(require("fs").readFileSync(__filename, "utf8").split("\n").filter(l => l.startsWith("//")).join("\n")); process.exit(1); }
  const { readGdlvl } = require("./io.js"); let bad = 0;
  for (const f of files) { const R = readGdlvl(f), r = check(R.level), n = r.reduce((s, e) => s + e.n, 0); if (n) bad++;
    console.log(`${n ? "FLIP " : "ok   "} ${R.name}: ${n} overlap(s) GD draws the other way round`); for (const e of r) console.log(`   layer ${e.layer}: ${e.n} (ids ${e.ids.join(", ")}; blocks ${e.spots.slice(0, 10).join(", ")}${e.spots.length > 10 ? " ..." : ""})`); }
  process.exit(bad ? 1 : 0);
}
