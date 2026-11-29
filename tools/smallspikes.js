// node tools/smallspikes.js <level.gdlvl> [...] [--json]  -- small spikes that float or stand apart
//   Evgeni 2026-11-29 (the squished triple): "3rd spike has to be smaller, on the floor, tight to the other spike", "the
//   bigger the 3rd spike the harder it is, but always on the ground and adjustent to the other spikes". Every small spike
//   (id 39, or a spike 8 scaled under 1 by key 32) is checked:
//     FLOAT     its base (the flat side) is not on a block face or the ground: 2+ units of air under it
//     APART     it stands in a spike row (a full spike within a block of it on the same surface) but does not touch one
//   Geometry: a spike 8 scaled s is 30s wide and tall, its base 15s from its centre (turned with key 6). Id 39's sprite is
//   taken as 30 x 14 (base 7 under the centre): a GUESS, not measured in the game -- our generators no longer place 39.
//   -> [{x, y, kind, why}]; report.js notes them ("floating small spike"), gencheck flags the maps ("smallspike").
"use strict";
const OBJ = require("../lib/objects.js");
const EPS = 2;

function check(objects) {
  const kind = o => { const d = OBJ.objInfo(o.id); return d ? d.kind : null; };
  const solids = objects.filter(o => kind(o) === "solid" || o.id === 1338);
  const sc = o => +((o.props && (o.props["32"] ?? o.props[32])) || 1) || 1;
  const spikes = objects.filter(o => o.id === 8 || o.id === 39).map(o => {
    const s = sc(o), turn = ((+(o.rot || 0) % 360) + 360) % 360, up = o.flipY ? turn === 0 : turn !== 180;
    const half = o.id === 39 ? 7 * s : 15 * s, hw = 15 * s;
    return { o, s, small: o.id === 39 || s < 0.95, up, base: up ? o.y - half : o.y + half, x0: o.x - hw, x1: o.x + hw, sideways: turn === 90 || turn === 270 }; });
  const out = [];
  for (const k of spikes) { if (!k.small || k.sideways) continue;
    // a surface right at the base: the ground (rising spikes), a block's top (rising) or bottom (hanging)
    const onGround = k.up && Math.abs(k.base) < EPS;
    const onBlock = solids.some(b => { const s = sc(b), hw = 15 * s, hh = 15 * s; if (b.x + hw <= k.x0 + 1 || b.x - hw >= k.x1 - 1) return false;
      return k.up ? Math.abs(b.y + hh - k.base) < EPS : Math.abs(b.y - hh - k.base) < EPS; });
    if (!onGround && !onBlock) { out.push({ x: +k.o.x.toFixed(1), y: +k.o.y.toFixed(1), kind: "FLOAT", why: "nothing under its base (" + (k.up ? "floor" : "roof") + " side)" }); continue; }
    // in a row of spikes on the same surface: must touch one
    const row = spikes.filter(q => q !== k && q.up === k.up && !q.sideways && Math.abs(q.base - k.base) < EPS);
    const near = row.filter(q => q.x0 < k.x1 + 30 && q.x1 > k.x0 - 30), touch = row.some(q => q.x0 <= k.x1 + EPS && q.x1 >= k.x0 - EPS);
    if (near.length && !touch) out.push({ x: +k.o.x.toFixed(1), y: +k.o.y.toFixed(1), kind: "APART", why: "a gap of " + Math.round(Math.min(...near.map(q => Math.max(q.x0 - k.x1, k.x0 - q.x1)))) + " units to the spike beside it" });
  }
  return out;
}
module.exports = { check };

if (require.main === module) {
  const a = process.argv.slice(2), files = a.filter(x => !x.startsWith("--"));
  if (!files.length) { console.log(require("fs").readFileSync(__filename, "utf8").split("\n").filter(l => l.startsWith("//")).join("\n")); process.exit(1); }
  const { readGdlvl } = require("./io.js"), all = {};
  for (const f of files) { const L = readGdlvl(f), r = check(L.level.objects); all[f] = r;
    if (!a.includes("--json")) { console.log(`${L.name}: ${r.length} small spike(s) floating or apart`); for (const q of r.slice(0, 12)) console.log(`   ${q.kind} x ${q.x} (block ${(q.x / 30).toFixed(1)}), y ${q.y}: ${q.why}`); } }
  if (a.includes("--json")) console.log(JSON.stringify(all));
}
