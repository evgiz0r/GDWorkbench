// node tools/offgrid.js <level.gdlvl ...> [--json]
//
// OFF-GRID BLOCKS (2026-12-01, Hellgate: the timing knob nudged single blocks half a cell off the grid and 11 of them lost
// their design -- every structure design dresses blocks on the 30-unit grid). Rule: a tool may move SPIKES and SAWS off the
// grid (sectiongen tuneWindows moves only those since), never a play block. Flags each plain solid block (rotation 0, scale 1)
// whose centre is not on the grid (x - 15, y - 15 a multiple of 30, 1 unit slack). rules.js "off grid".
const path = require("path"), io = require("./io.js"), GD = io.GD;
function offgrid(level) {
  const out = [];
  for (const q of level.objects) { const inf = GD.objInfo(q.id) || {}; if (inf.kind !== "solid") continue; const p = q.props || {};
    if (+(q.rot || p[6] || 0) % 90 || (p[32] && +p[32] !== 1) || (p[128] && +p[128] !== 1) || (p[129] && +p[129] !== 1)) continue;
    const dx = ((q.x - 15) % 30 + 30) % 30, dy = ((q.y - 15) % 30 + 30) % 30, off = v => Math.min(v, 30 - v);
    if (off(dx) > 1 || off(dy) > 1) out.push({ x: +q.x.toFixed(1), y: +q.y.toFixed(1), id: q.id, dx: +(dx > 15 ? dx - 30 : dx).toFixed(1), dy: +(dy > 15 ? dy - 30 : dy).toFixed(1) }); }
  return out;
}
module.exports = { offgrid };
if (require.main === module) {
  const a = process.argv.slice(2), files = a.filter(f => f.endsWith(".gdlvl")); let bad = 0;
  for (const f of files) { const L = io.readGdlvl(f), r = offgrid(L.level);
    if (a.includes("--json")) { console.log(JSON.stringify({ file: f, offgrid: r })); continue; }
    console.log(`${r.length ? "OFF " : "ok  "} ${path.basename(f)}: ${r.length} play block(s) off the grid`);
    for (const e of r.slice(0, 10)) console.log(`   block ${e.id} at ${e.x},${e.y} (off by ${e.dx},${e.dy})`); if (r.length) bad++; }
  process.exit(bad ? 1 : 0);
}
