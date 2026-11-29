// node tools/floatspikes.js [level.gdlvl ...]   (no args: every levels/*.gdlvl and levels/lab/*.gdlvl)
//   Spikes that stand on nothing (Evgeni 2026-11-29 on GDLM 86 v3: "the 3d spike is in the air"; "always on the ground and
//   adjacent to the other spikes"). An upright spike's base -- full spike 8: centre - 15 x scale; small spike 39: centre - 6 x
//   scale (rated levels: 39 sits at the cell's bottom + 6, 1572 of 2300 in local/community) -- must touch the top of a solid or
//   the ground (y 0) within 2 units, and a small / scaled spike next to a spike group must be within 30 units of it (flush).
//   A spike with nothing under it but its base on the 30-unit grid is an air spike by design (fly sections) and is left alone.
//   Upside-down spikes (rotation 180 or flip y) are checked against a solid's bottom. Prints FLOAT / LOOSE spots; exit 1 on any.
//   knowledge/checklist.md "Spikes stand on the floor".
const fs = require("fs"), path = require("path");
const { readGdlvl } = require("./io.js");
const O = require("../lib/objects.js");
const ROOT = path.join(__dirname, "..");
const args = process.argv.slice(2);
const files = args.length ? args : ["levels", "levels/lab"].flatMap(d => fs.readdirSync(path.join(ROOT, d)).filter(f => f.endsWith(".gdlvl")).map(f => path.join(d, f)));
const BASE = { 8: 15, 39: 6 };
function check(objects) {
  const sc = o => Number((o.props || {})["32"] || 1);
  const solids = objects.filter(o => { const i = O.objInfo(o.id); return i && i.kind === "solid" && !(o.props || {})["121"]; })
    .map(o => { const i = O.objInfo(o.id), h = (i.hit ? i.hit.h : 30) * sc(o) / 2, w = (i.hit ? i.hit.w : 30) * sc(o) / 2; return { x0: o.x - w, x1: o.x + w, top: o.y + h, bot: o.y - h }; });
  const spikes = objects.filter(o => BASE[o.id] && !((o.rot || 0) % 360 !== 0 && (o.rot || 0) % 360 !== 180));
  const out = [];
  for (const s of spikes) {
    const down = (s.rot || 0) % 360 === 180 || s.flipY, b = BASE[s.id] * sc(s), base = down ? s.y + b : s.y - b;
    const on = down ? solids.some(q => s.x > q.x0 && s.x < q.x1 && Math.abs(q.bot - base) <= 2)
      : Math.abs(base) <= 2 || solids.some(q => s.x > q.x0 && s.x < q.x1 && Math.abs(q.top - base) <= 2);
    // a spike whose base sits ON the grid with nothing under it is an air spike by design (ship / ball / wave rows); one whose
    // base is OFF the grid was meant to stand on a cell and is offset from it (the GDLM 86 small spike: +9)
    const gap = +(base - Math.round(base / 30) * 30).toFixed(1);
    if (!on && Math.abs(gap) > 0.5) out.push({ kind: "FLOAT", id: s.id, x: s.x, y: s.y, gap });
    if (s.id === 39 || sc(s) < 1) { const nb = spikes.filter(q => q !== s && q.id === 8 && sc(q) === 1 && Math.abs(q.y - 15 * (down ? -1 : 1) - (base + (down ? -0 : 0))) < 40 && Math.abs(q.x - s.x) < 45);
      const near = nb.reduce((m, q) => Math.min(m, Math.abs(q.x - s.x)), 1e9);
      if (nb.length && near > 30.5) out.push({ kind: "LOOSE", id: s.id, x: s.x, y: s.y, gap: +(near - 30).toFixed(1) }); }
  }
  return out;
}
if (require.main === module) {
  let bad = 0;
  for (const f of files) { let R; try { R = readGdlvl(path.isAbsolute(f) ? f : path.join(ROOT, f)); } catch (e) { continue; }
    const c = check(R.level.objects); if (!c.length) continue; bad++;
    console.log(`${path.basename(f)}: ${c.filter(q => q.kind === "FLOAT").length} floating, ${c.filter(q => q.kind === "LOOSE").length} loose -- ` +
      c.slice(0, 6).map(q => `${q.kind} ${q.id} x ${Math.round(q.x)} y ${q.y} (${q.gap > 0 ? "+" : ""}${q.gap})`).join("; ")); }
  console.log(bad ? `${bad} level(s) with spikes off the floor` : "every spike stands on something");
  process.exit(bad ? 1 : 0);
}
module.exports = { check };
