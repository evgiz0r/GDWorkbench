// node tools/portalflat.js [level.gdlvl ...] [--all]   -- flat ground before a portal entered on the ground
//   Evgeni 2026-11-30 (ThroughHell ~52%): "there is a hole in the ground before the portal ... we want to have at least like
//   2 blocks of flat space before the portals". Per portal column (mode / gravity / size / speed / dual portals stacked at one
//   x count once): the floor under its lowest portal (a block / slope top, or GD's ground, within 2 blocks under it); none =
//   a flying entry, skipped. The FLAT cells before it (default 2, centres x - 30 and x - 60) must each have a solid top at that
//   floor's height (+-6) and no hazard on it. HOLE = no top there, STEP = a top at another height, HAZARD = a spike / saw on it.
//   --fix <spec.json> [--level lvl] [--dry]: each bad cell filled with blocks up to the floor (a slope / spike in it out of
//   the spec), kept when the saved route still clears (typebuild --run runs it after spikebase).
//   Exported: check(file) -> {issues, spots}, spotsOf(objects, opts), fixSpec(spec, level, events).
"use strict";
// THE RULE BY TIER (Evgeni 2026-12-09, "Mix by tier" on g095): Easy / Normal walk onto a ground portal over FLAT blocks; from
// Hard up the join jumps into it over a small spike (lib/scenejoin.js jumpsIn, shared with typebuild and the judge)
const { jumpsIn, JUMP_IN_FROM } = require("../lib/scenejoin.js");
const FLAT = 2, KINDS = new Set(["mode", "gravity", "size", "speed", "dual", "mirror"]);
function spotsOf(GD, objects, o = {}) {
  const info = q => GD.objInfo(q.id) || {}, flat = o.flat || FLAT;
  const portals = objects.filter(q => KINDS.has(info(q).kind) && !(q.props && (q.props[57] || q.props["57"])) || KINDS.has(info(q).kind) && o.moving);
  const solids = objects.filter(q => ["solid", "slope"].includes(info(q).kind)), hazards = objects.filter(q => info(q).kind === "hazard");
  const top = q => { const h = (info(q).hit || { h: 30 }).h * (+(q.props && q.props[32]) || 1); return q.y + h / 2; };
  const covers = (q, x) => Math.abs(q.x - x) <= 15 * (+(q.props && q.props[32]) || 1) + 0.5;
  const cols = []; for (const p of portals.sort((a, b) => a.x - b.x)) { const c = cols.find(k => Math.abs(k.x - p.x) < 10); if (c) c.ps.push(p); else cols.push({ x: p.x, ps: [p] }); }
  const out = [];
  for (const c of cols) {
    const low = c.ps.reduce((a, b) => a.y < b.y ? a : b), bot = low.y - (info(low).hit || { h: 86 }).h / 2;
    let floor = null; for (const q of solids) if (covers(q, low.x) && top(q) <= bot + 15 && top(q) >= bot - 60) floor = Math.max(floor ?? -1e9, top(q));
    if (floor == null && bot <= 60 && !solids.some(q => covers(q, low.x) && q.y < bot && top(q) > bot - 60)) floor = 0;
    if (floor == null) continue;   // nothing to stand on under it: a flying entry
    const bad = [];
    for (let k = 1; k <= flat; k++) { const x = low.x - 30 * k;
      const tops = floor === 0 ? [0] : solids.filter(q => covers(q, x) && top(q) <= floor + 40 && top(q) >= floor - 60).map(top);
      const ok = tops.some(t => Math.abs(t - floor) <= 6);
      const hz = hazards.some(q => Math.abs(q.x - x) < 15 && q.y > floor - 5 && q.y < floor + 35);
      if (!ok) bad.push({ k, x, why: tops.length ? "STEP" : "HOLE" }); else if (hz) bad.push({ k, x, why: "HAZARD" }); }
    // a JUMP-IN spike (Evgeni 2026-12-06, g095: cube / robot joins jump into their portal): a spike 2 blocks before it on the
    // ground under it (a row lower at most: the join's ramp) -- the player is in the air over the portal's column, not walking
    // onto it, so the flat-ground rule (for portals entered on the ground) does not apply
    if (bad.some(b => b.k === 2) && hazards.some(q => Math.abs(q.x - (low.x - 60)) < 15 && q.y > floor - 35 && q.y < floor + 35 && /spike/i.test(info(q).name || "spike"))) bad.length = 0;
    if (bad.length) out.push({ x: Math.round(low.x), block: Math.round(low.x / 30), floor: Math.round(floor), kinds: [...new Set(c.ps.map(p => info(p).name))], bad });
  }
  return out;
}
function check(file, o = {}) { const { GD, readGdlvl } = require("./io.js"), L = readGdlvl(file), objs = L.level.objects;
  const end = Math.max(...objs.map(q => q.x)), spots = spotsOf(GD, objs, o);
  return { spots, issues: spots.map(s => `${(100 * s.x / end).toFixed(0)}% (block ${s.block}): ${s.kinds[0]} with ${s.bad.map(b => b.why + " " + b.k).join(", ")} block(s) before it: ${FLAT} blocks of flat ground before a portal`) }; }
function fixSpec(spec, level, events) { const { GD } = require("./io.js"), log = []; let objs = level.objects.slice(), n = 0;
  const clears = o2 => !events || GD.run(GD.makeWorld(o2, level.header), events).done;
  if (events && !clears(objs)) return { n, log: ["the saved route no longer clears: nothing done"] };
  for (const s of spotsOf(GD, objs)) for (const b of s.bad) {
    const c = Math.floor(b.x / 30), fr = Math.round(s.floor / 30), add = [], drop = [];
    for (let r = 0; r < fr; r++) { const here = objs.filter(q => Math.abs(q.x - (c * 30 + 15)) < 14 && Math.abs(q.y - (r * 30 + 15)) < 14 && ["solid", "slope", "hazard"].includes((GD.objInfo(q.id) || {}).kind));
      if (here.some(q => (GD.objInfo(q.id) || {}).kind === "solid")) continue; drop.push(...here); add.push(r); }
    for (const q of objs) if ((GD.objInfo(q.id) || {}).kind === "hazard" && Math.abs(q.x - b.x) < 15 && q.y > s.floor - 5 && q.y < s.floor + 35) drop.push(q);
    if (!add.length && !drop.length) continue;
    const o2 = objs.filter(q => !drop.includes(q)).concat(add.map(r => ({ id: 1, x: c * 30 + 15, y: r * 30 + 15, rot: 0, flipX: false, flipY: false, props: {} })));
    if (!clears(o2)) { log.push(`block ${c}: left (filling it breaks the route)`); continue; }
    if (!spec) { objs = o2; n++; log.push(`block ${typeof c0 !== "undefined" ? c0 : c}: fixed on the objects`); continue; }
    const idx = drop.map(q => spec.objects.findIndex(e => Array.isArray(e) && Math.floor(q.x / 30) === e[1] && Math.floor(q.y / 30) === e[2] && /spike|slope|saw/.test(String(e[0]))));
    if (idx.some(i => i < 0)) { log.push(`block ${c}: left (what is there is not a plain spec entry)`); continue; }
    for (const i of idx.sort((a, b) => b - a)) spec.objects.splice(i, 1);
    for (const r of add) spec.objects.push(["block", c, r]);
    objs = o2; n++; log.push(`block ${c}: ${b.why} before the ${s.kinds[0]} at block ${s.block}: ${add.length} block(s) in, ${drop.length} out`); }
  return { n, log, objects: objs };
}
module.exports = { check, spotsOf, fixSpec, FLAT, jumpsIn, JUMP_IN_FROM };
if (require.main === module) {
  const fs = require("fs"), path = require("path"), a = process.argv.slice(2);
  if (a[0] === "--fix") { const specF = a[1], spec = JSON.parse(fs.readFileSync(specF, "utf8")), { readGdlvl } = require("./io.js"), i = a.indexOf("--level");
    const lvlF = i >= 0 ? a[i + 1] : path.join(__dirname, "..", "levels", spec.name.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "") + ".gdlvl");
    const L = readGdlvl(lvlF), R = require("./shiproom.js").routeOf(L, lvlF), r = fixSpec(spec, L.level, R ? R.events.filter(e => typeof e === "object") : null);
    for (const l of r.log) console.log("  " + l); console.log(`${L.name}: fixed ${r.n}${R ? "" : " (no saved route: not checked)"}`);
    if (r.n && !a.includes("--dry")) { fs.writeFileSync(specF, JSON.stringify(spec, null, 1)); console.log("wrote " + specF); } return; }
  let files = a.filter(x => x.endsWith(".gdlvl")); if (a.includes("--all")) files = fs.readdirSync(path.join(__dirname, "..", "levels")).filter(f => f.endsWith(".gdlvl")).map(f => path.join("levels", f));
  let n = 0, lv = 0; for (const f of files) { let r; try { r = check(f); } catch (e) { console.log(f + ": error " + e.message); continue; }
    if (r.issues.length || !a.includes("--all")) { console.log(`${f}: ${r.issues.length} portal(s) without flat ground before`); for (const i of r.issues.slice(0, 12)) console.log("  " + i); }
    n += r.issues.length; lv += r.issues.length ? 1 : 0; }
  if (files.length > 1) console.log(`== ${n} spot(s) in ${lv} of ${files.length} levels`);
}
