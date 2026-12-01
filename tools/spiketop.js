// tools/spiketop.js -- hazards GD draws plain: no decoration drawn ABOVE the spike / saw body
//   node tools/spiketop.js <level.gdlvl>
//
// Evgeni 2026-12-01 (ThroughHell v5.17 at 40%): "still many naked spikes , its an old bug?". GD draws a spike's body black; a
// design whose parts all sit behind it (spikedesign glow / halo: a glow or a bigger spike under it) shows only a rim, so the
// spike reads bare in the game though tools/barehaz.js counted it dressed. A hazard counts as dressed here only when a
// decoration on it is drawn above it (a higher z layer, or the same layer with a higher z order). rules.js "spike top".
const { GD, readGdlvl } = require("./io.js");
const KINDS = new Set(["hazard"]);
function issues(objects) {
  const deco = objects.filter(o => (GD.objInfo(o.id) || {}).kind === "decoration"), byX = new Map();
  for (const o of deco) { const k = Math.round(o.x / 30); if (!byX.has(k)) byX.set(k, []); byX.get(k).push(o); }
  const z = o => +((o.props || {})[24] ?? 0), zo = o => +((o.props || {})[25] ?? 0), seen = o => +((o.props || {})[35] ?? 1) > 0;
  const out = [];
  for (const h of objects) {
    if (!KINDS.has((GD.objInfo(h.id) || {}).kind) || !seen(h)) continue;
    const near = [-1, 0, 1].flatMap(d => byX.get(Math.round(h.x / 30) + d) || []).filter(o => Math.abs(o.x - h.x) < 15 && Math.abs(o.y - h.y) < 15);
    if (near.some(o => z(o) > z(h) || (z(o) === z(h) && zo(o) > zo(h)))) continue;
    out.push({ x: Math.round(h.x), y: Math.round(h.y), id: h.id, behind: near.length });
  }
  return out;
}
function check(file) { const L = readGdlvl(file), q = issues(L.level.objects);
  return { issues: q.length ? [`${q.length} hazard(s) with no decoration drawn above them (plain in GD${q.filter(i => i.behind).length ? `; ${q.filter(i => i.behind).length} have a design only behind the body` : ""}): blocks ${[...new Set(q.map(i => Math.round(i.x / 30)))].slice(0, 12).join(", ")}`] : [] }; }
if (require.main === module) { const f = process.argv[2]; if (!f) { console.log(require("fs").readFileSync(__filename, "utf8").split("\n").filter(l => l.startsWith("//")).join("\n")); process.exit(1); }
  const L = readGdlvl(f), q = issues(L.level.objects); console.log(`${L.name}: ${q.length} hazard(s) plain in GD (${q.filter(i => i.behind).length} with a design only behind)`); }
module.exports = { issues, check };
