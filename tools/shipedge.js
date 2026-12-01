// tools/shipedge.js <level.gdlvl> [--fix] [--out f] -- spikes on a cliff edge or a slope end in ship stretches.
// Evgeni 2026-12-01 on TowerOfSkill v21: "there is like a mega impossible ship corridor. lets do so that in ship corridors, we dont
// have spikes on the edge of a cliff (if you slide the slope you done instantly die) ... when we generate ship just without those
// on the edge of the cliff spikes (in both directions)". A ship sliding along a floor (or a roof) must not meet a spike where the
// surface ends or a slope starts / ends: EDGE = a hazard standing on a floor / hanging from a roof whose support cell has a
// neighbour column with no block at that row (a cliff), or a slope beside it or beside its support. Floor and roof alike.
// --fix takes them out (a hazard taken out never kills the route; the saved / planned route is replayed to make sure the level
// still clears). rules.js "ship edge"; the generator fix is the structures thread's (sectiongen). Test: node tests/shipedge.js.
const fs = require("fs"), path = require("path");
const io = require("./io.js"), GD = require("../lib/physics.js"), OBJ = require("../lib/objects.js");
const kindOf = id => (OBJ.objInfo(id) || {}).kind;

function flyRanges(L, events) {
  const r = GD.run(GD.makeWorld(L.objects, L.header), events || []), out = []; let cur = null;
  for (const s of r.path) { const fly = s.mode === "ship";   // the wave does not slide (a zigzag lined with spikes is a wave, not a trap)
    if (fly && !cur) cur = { x0: s.x, x1: s.x, mode: s.mode }; else if (fly) cur.x1 = s.x; else if (cur) { out.push(cur); cur = null; } }
  if (cur) out.push(cur); return { ranges: out, run: r };
}
function find(L, ranges) {
  const cell = (x, y) => Math.floor(x / 30) + "," + Math.floor(y / 30);
  const solid = new Set(), slope = new Set();
  for (const o of L.objects) { const k = kindOf(o.id); if (k === "solid" && !(+(o.props || {})["32"] > 1)) solid.add(cell(o.x, o.y)); else if (k === "slope") slope.add(cell(o.x, o.y)); }
  const hits = [];
  for (const o of L.objects) {
    if (kindOf(o.id) !== "hazard" || o.id === 1705 || o.id === 1706 || o.id === 1707) continue;   // saws float: not on an edge
    const rg = ranges.find(r => o.x >= r.x0 - 30 && o.x <= r.x1 + 30); if (!rg) continue;
    const cx = Math.floor(o.x / 30), cy = Math.floor(o.y / 30), rot = ((+(o.props || {})["6"] || 0) % 360 + 360) % 360, flipY = !!(o.props || {})["5"];
    const down = rot === 180 || flipY;   // hanging from a roof
    const sy = down ? cy + 1 : cy - 1;   // the support cell
    if (!solid.has(cx + "," + sy) && !slope.has(cx + "," + sy)) continue;   // not on a surface (a floating spike, a side spike)
    const at = (dx, y) => solid.has((cx + dx) + "," + y) || slope.has((cx + dx) + "," + y);
    const cliff = !at(-1, sy) || !at(1, sy), nearSlope = [-1, 1].some(dx => slope.has((cx + dx) + "," + cy) || slope.has((cx + dx) + "," + sy));
    if (cliff || nearSlope) hits.push({ o, x: Math.round(o.x), y: Math.round(o.y), mode: rg.mode, why: cliff ? "cliff edge" : "slope end", side: down ? "roof" : "floor" });
  }
  return hits;
}
function routeOf(file, L) {
  for (const f of [file.replace(/\.gdlvl$/, ".planned.json"), file.replace(/\.gdlvl$/, ".probe.json")]) if (fs.existsSync(f)) { const ev = JSON.parse(fs.readFileSync(f, "utf8")).events; if (ev && ev.length) return ev; }
  return L.solution && L.solution.events || null;
}
function check(file) {
  const R = io.readGdlvl(file), ev = routeOf(file, R.level); if (!ev) return { issues: ["no route"], hits: [] };
  const { ranges } = flyRanges(R.level, ev), hits = find(R.level, ranges);
  return { hits, issues: hits.map(h => `EDGE ${h.mode} ${h.side} spike at x ${h.x}, y ${h.y} (${h.why})`) };
}
function fix(file, out) {
  const R = io.readGdlvl(file), ev = routeOf(file, R.level), { ranges } = flyRanges(R.level, ev), hits = find(R.level, ranges);
  // and the spike's own design (tools/spikedesign.js: deco on the spike's spot, turned with it), so no fake spike is left behind
  const drop = new Set(hits.map(h => h.o));
  for (const o of R.level.objects) { const k = kindOf(o.id); if (k === "solid" || k === "slope" || k === "hazard" || k === "trigger" || (o.id >= 899 && o.id <= 3700 && /trigger/i.test((OBJ.objInfo(o.id) || {}).name || ""))) continue;
    if (hits.some(h => Math.abs(o.x - h.o.x) <= 12 && Math.abs(o.y - h.o.y) <= 12)) drop.add(o); }
  R.level.objects = R.level.objects.filter(o => !drop.has(o));
  const r = GD.run(GD.makeWorld(R.level.objects, R.level.header), ev);
  io.writeGdlvl(out || file, R.rec, R.level);
  return { removed: hits.length, deco: drop.size - hits.length, clears: !!r.done && !r.dead };
}
if (require.main === module) {
  const a = process.argv.slice(2), f = a.find(x => x.endsWith(".gdlvl")), oi = a.indexOf("--out");
  if (!f) { console.log("usage: node tools/shipedge.js <level.gdlvl> [--fix] [--out f]"); process.exit(2); }
  if (a.includes("--fix")) { const r = fix(f, oi >= 0 ? a[oi + 1] : null); console.log(`shipedge: ${r.removed} edge spike(s) taken out (+ ${r.deco} design piece(s)); route ${r.clears ? "still clears" : "DIES"}`); process.exit(r.clears ? 0 : 1); }
  const c = check(f); console.log(`${path.basename(f)}: ${c.hits.length} edge spike(s) in ship stretches`); for (const i of c.issues.slice(0, 30)) console.log("  " + i);
  process.exit(c.hits.length ? 1 : 0);
}
module.exports = { check, fix, find };
