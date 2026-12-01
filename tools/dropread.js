// node tools/dropread.js <level.gdlvl ...> | --all        -- drops off a ledge that read like a jump (CONFUSING DROP)
// node tools/dropread.js --fix <spec.json> [--level levels/x.gdlvl] [--dry]   -- extend the landing back so it reads as a step down
//   Evgeni 2026-11-30 (tower floor 2): "if we have a gap that we fall ( and its pretty close ), then its not obvious we cant
//   jump, and ideally we would just extend the structure a bit so its not too confusing to jump or not to jump". Along the
//   saved route, every cube / robot walk-off (leaves its ground with no press in the 0.2 s before) that lands within GAP
//   blocks across an open gap (no ground under the edge's next column at the landing's height) is DROP when a jump taken at
//   the edge dies: the player sees a short gap and a near structure, jumps, and dies. A drop that a jump also survives is a
//   free choice, not flagged. The fix fills the gap's columns at the landing's height (the landing structure extended back to
//   the ledge's foot), taking out hazards in those cells, kept when the route still clears -- the drop then reads as a step.
//   Generators avoid it the same way: sectiongen's walk-offs step the floor down with no gap (setF), and typebuild --run runs
//   the fix after make. Exported: drops(GD, objects, header, events) -> [{t, x0, x1, drop, gap}], check(file), fixSpec().
"use strict";
const GAP = 4, PRE = 48;
function drops(GD, objects, header, events) {
  const w = GD.makeWorld(objects, header), run = GD.run(w, events); if (!run.done) return [];
  const p = run.path, ev = events.slice().sort((a, b) => a.tick - b.tick), out = [];
  const solidAt = (x, y) => objects.some(q => { const k = (GD.objInfo(q.id) || {}).kind; return (k === "solid" || k === "slope") && Math.abs(q.x - x) < 15 && Math.abs(q.y - y) < 15; });
  for (let t = 1; t < p.length - 1; t++) {
    const a = p[t - 1], b = p[t]; if (!(a.grounded && !b.grounded) || !/cube|robot/.test(b.mode) || (b.grav || 1) < 0 || (a.grav || 1) < 0) continue;
    // (a.grav < 0: a gravity portal flipped an upside-down cube off its block's underside -- the stair path's turn back down;
    // the portal says what happens, it is not a walk-off. tools/needstudy.js 2026-12-01: every stair path "drop" was one)
    if (ev.some(e => e.type === "press" && e.tick > t - PRE && e.tick <= t + 1)) continue;   // a jump, not a walk-off
    let t2 = t + 1; while (t2 < p.length && !p[t2].grounded) t2++; if (t2 >= p.length) continue;
    if (p.slice(t, t2 + 1).some(q => (q.grav || 1) < 0)) continue;   // gravity flipped in the fall: a portal ride, not a walk-off
    const l = p[t2], gap = (l.x - b.x) / 30, dy = (b.y - l.y) / 30;
    if (gap > GAP || dy < 0.5) continue;
    // an open gap: the column past the edge has no top at the landing's height
    const c = Math.floor(b.x / 30) + 1, ry = Math.round((l.y - 15) / 30) * 30 - 15;
    if (solidAt(c * 30 + 15, ry)) continue;
    // a jump from the edge (pressed 1-6 ticks before it walks off): does it die?
    let jumpDies = true;
    for (const k of [2, 6, 12]) { const r = GD.run(w, ev.filter(e => e.tick < t - k).concat([{ tick: t - k, type: "press" }, { tick: t - k + 20, type: "release" }]));
      if (!r.dead || r.path.length - 1 > t2 + 240) { jumpDies = false; break; } }
    if (!jumpDies) continue;
    out.push({ t: +(t / 240).toFixed(2), x0: Math.round(b.x), x1: Math.round(l.x), yLand: Math.round(l.y), drop: +dy.toFixed(1), gap: +gap.toFixed(1) });
  }
  return out;
}
function check(file) {
  const { GD, readGdlvl } = require("./io.js"), L = readGdlvl(file), R = require("./shiproom.js").routeOf(L, file);
  if (!R) return { issues: [], n: 0 };
  const d = drops(GD, L.level.objects, L.level.header, R.events.filter(e => typeof e === "object"));
  return { n: d.length, drops: d, issues: d.map(s => `confusing drop at ${s.t} s (block ${Math.round(s.x0 / 30)}): walks off ${s.drop} rows down over a ${s.gap}-block gap, a jump there dies`) };
}
function fixSpec(spec, level, events) { const { GD } = require("./io.js"), log = []; let objs = level.objects.slice(), n = 0;
  const clears = o2 => GD.run(GD.makeWorld(o2, level.header), events).done;
  if (!clears(objs)) return { n, log: ["the saved route no longer clears: nothing done"] };
  for (const d of drops(GD, objs, level.header, events)) {
    const c0 = Math.floor(d.x0 / 30) + 1, c1 = Math.floor(d.x1 / 30) - 1, top = Math.round((d.yLand - 15) / 30) - 1, add = [], drop = [];
    for (let c = c0; c <= c1; c++) for (let r = 0; r <= top; r++) { const cx = c * 30 + 15, cy = r * 30 + 15;
      const here = objs.filter(q => Math.abs(q.x - cx) < 15 && Math.abs(q.y - cy) < 15 && ["solid", "slope", "hazard"].includes((GD.objInfo(q.id) || {}).kind));
      if (here.some(q => (GD.objInfo(q.id) || {}).kind === "solid")) continue; drop.push(...here); add.push([c, r]); }
    for (const q of objs) if ((GD.objInfo(q.id) || {}).kind === "hazard" && q.x > c0 * 30 && q.x < (c1 + 1) * 30 && Math.abs(q.y - (top + 1.5) * 30) < 20) drop.push(q);
    if (!add.length) continue;
    const o2 = objs.filter(q => !drop.includes(q)).concat(add.map(([c, r]) => ({ id: 1, x: c * 30 + 15, y: r * 30 + 15, rot: 0, flipX: false, flipY: false, props: {} })));
    if (!clears(o2)) { log.push(`block ${c0}: left (filling the gap breaks the route)`); continue; }
    if (!spec) { objs = o2; n++; log.push(`block ${typeof c0 !== "undefined" ? c0 : c}: fixed on the objects`); continue; }
    const idx = [...new Set(drop)].map(q => spec.objects.findIndex(e => Array.isArray(e) && Math.floor(q.x / 30) === e[1] && Math.floor(q.y / 30) === e[2] && /spike|slope|saw/.test(String(e[0]))));
    if (idx.some(i => i < 0)) { log.push(`block ${c0}: left (what is there is not a plain spec entry)`); continue; }
    for (const i of [...new Set(idx)].sort((a, b) => b - a)) spec.objects.splice(i, 1);
    for (const [c, r] of add) spec.objects.push(["block", c, r]);
    objs = o2; n++; log.push(`block ${c0}-${c1}: drop at ${d.t} s, landing extended back (${add.length} block(s))`); }
  return { n, log, objects: objs };
}
module.exports = { drops, check, fixSpec };
if (require.main === module) {
  require("./heavy.js").claim();
  const fs = require("fs"), path = require("path"), a = process.argv.slice(2);
  if (a[0] === "--fix") { const specF = a[1], spec = JSON.parse(fs.readFileSync(specF, "utf8")), { readGdlvl } = require("./io.js"), i = a.indexOf("--level");
    const lvlF = i >= 0 ? a[i + 1] : path.join(__dirname, "..", "levels", spec.name.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "") + ".gdlvl");
    const L = readGdlvl(lvlF), R = require("./shiproom.js").routeOf(L, lvlF);
    if (!R) { console.log(`${L.name}: no saved route, nothing to check`); return; }
    const r = fixSpec(spec, L.level, R.events.filter(e => typeof e === "object"));
    for (const l of r.log) console.log("  " + l); console.log(`${L.name}: fixed ${r.n}`);
    if (r.n && !a.includes("--dry")) { fs.writeFileSync(specF, JSON.stringify(spec, null, 1)); console.log("wrote " + specF); } return; }
  let files = a.filter(x => x.endsWith(".gdlvl")); if (a.includes("--all")) files = fs.readdirSync(path.join(__dirname, "..", "levels")).filter(f => f.endsWith(".gdlvl")).map(f => path.join("levels", f));
  let n = 0, lv = 0; for (const f of files) { let r; try { r = check(f); } catch (e) { console.log(f + ": error " + e.message); continue; }
    if (r.issues.length || !a.includes("--all")) { console.log(`${f}: ${r.issues.length} confusing drop(s)`); for (const i of r.issues.slice(0, 12)) console.log("  " + i); }
    n += r.issues.length; lv += r.issues.length ? 1 : 0; }
  if (files.length > 1) console.log(`== ${n} drop(s) in ${lv} of ${files.length} levels`);
}
