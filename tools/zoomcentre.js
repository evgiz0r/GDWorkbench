// node tools/zoomcentre.js <level.gdlvl> [--fix]   -- zooms that leave the play off the view's middle
//
// GD zooms (1913) keep the view's BOTTOM where the camera puts it (measured: GDLM 96 zoom lock lab, DEPTH3D.md "Round 8.3";
// Evgeni's TowerOfSkill probe runs 2026-11-30: the ship band's camera sits where it would at zoom 1 while the 0.7 zoom shows
// 137 units more ABOVE it). So a zoom-out pushes the gameplay to the bottom of the screen -- the floor at the bottom edge,
// empty sky above (Evgeni: "not centered to the gameplay") -- and a zoom-in cuts the floor off. GD's own centring (the band,
// the cube's follow) only holds at zoom 1. The cure: a camera offset (1916) of comp(z) = -160 * (1/z - 1) units with every
// zoom, eased the same, so the view zooms about its middle. HouseAdventure's TV did it by hand (zoom 0.5, offset -155).
//
//   check(level) -> [{x, z, want, have}]  zooms whose offset in effect is not comp(z) (+ the offset intended before it)
//   fix(level)   -> n changed: every zoom with no camera offset at its own x gets one (comp(z) + the offset the level had
//                   there), and every offset not at a zoom's x gets comp(z of the zoom in effect) added. An offset at a
//                   zoom's own x is a hand-made framing (a story scene) and is left alone, and so is the zoom with it.
// make.js runs fix() on every write (spec "zoomCentre": false = off). tools/gdframe.js measures the result along the route.
"use strict";
const HALF_H = 160;
const comp = z => +(-HALF_H * (1 / (z || 1) - 1)).toFixed(2);
const num = (v, d) => v === undefined || v === "" ? d : +v;
const isTouchOrSpawn = o => { const p = o.props || {}; return p[11] === "1" || p[62] === "1"; };

function plan(level) {
  const objs = level.objects, zooms = [], offs = [];
  objs.forEach(o => { if (isTouchOrSpawn(o)) return; if (o.id === 1913) zooms.push(o); else if (o.id === 1916) offs.push(o); });
  zooms.sort((a, b) => a.x - b.x); offs.sort((a, b) => a.x - b.x);
  const near = (a, b) => Math.abs(a.x - b.x) < 1, stat = objs.filter(o => o.id === 1914).map(o => o.x);
  // a static camera (1914) frames its scene itself: zooms from the first one on are left alone
  if (stat.length) { const s0 = Math.min(...stat); for (let i = zooms.length - 1; i >= 0; i--) if (zooms[i].x >= s0 - 0.5) zooms.splice(i, 1); }
  const handZ = new Set(zooms.filter(z => offs.some(f => near(f, z)))), handO = new Set(offs.filter(f => zooms.some(z => near(f, z))));
  const zoomAt = x => { let z = 1; for (const q of zooms) { if (q.x > x + 0.5) break; z = num(q.props[371], 1); } return z; };
  // the framing each offset means on top of centring: a hand-made one (at a zoom's own x) already holds its zoom's centring
  const zAtOwn = f => { const q = zooms.find(z => near(z, f)); return q ? num(q.props[371], 1) : 1; };
  const orig = new Map(offs.map(f => [f, num(f.props[29], 0) - (handO.has(f) ? comp(zAtOwn(f)) : 0)]));
  const intendedAt = x => { let y = 0; for (const f of offs) { if (f.x > x - 0.5) break; y = orig.get(f); } return y; };
  return { zooms, offs, handZ, handO, zoomAt, intendedAt };
}

function check(level) {
  const P = plan(level), out = [];
  for (const z of P.zooms) { if (P.handZ.has(z)) continue; const zz = num(z.props[371], 1), want = comp(zz);
    const f = P.offs.find(o => Math.abs(o.x - z.x) < 1); const have = f ? num(f.props[29], 0) : null;
    if (have == null ? Math.abs(want) > 3 : Math.abs(have - want) > 3) out.push({ x: +(z.x / 30).toFixed(1), z: zz, want, have }); }
  return out;
}

function fix(level, o = {}) {
  const P = plan(level); let n = 0;
  if (!P.zooms.some(z => !P.handZ.has(z) && Math.abs(comp(num(z.props[371], 1))) > 3)) return 0;
  if (level.objects.some(q => q._zoomCentred)) return 0;
  // offsets first (they read the zoom in effect), then a new offset per zoom
  for (const f of P.offs) { if (P.handO.has(f)) continue; const c = comp(P.zoomAt(f.x)); if (Math.abs(c) < 0.5) continue;
    f.props[29] = String(+(num(f.props[29], 0) + c).toFixed(2)); f._zoomCentred = true; n++; }
  for (const z of P.zooms) { if (P.handZ.has(z)) continue; const c = comp(num(z.props[371], 1)) + P.intendedAt(z.x);
    const p = { 1: "1916", 2: String(z.x), 3: String(z.y + 30), 10: String(num(z.props[10], 0.5)), 28: "0", 29: String(+c.toFixed(2)), 30: String(z.props[30] || "0"), 85: String(z.props[85] || "2") };
    if (z.props[36]) p[36] = z.props[36];
    if (z.props[57]) p[57] = z.props[57];
    level.objects.push({ id: 1916, x: z.x, y: z.y + 30, rot: 0, flipX: false, flipY: false, props: p, _zoomCentred: true }); n++; }
  return n;
}
// a camera-only change keeps the gameplay, so the saved route (tools/solutions.js, by the level string) moves to the new copy
function carryRoute(file, oldStr) {
  try { const S = require("./sceneview.js").routeOf(file, { levelStr: oldStr, name: "" }); if (!S || !S.events || !S.events.length) return "no saved route to carry";
    const r = require("./routesave.js").save(require("path").resolve(file), S.events); return r.ok ? "saved route carried over" : "route NOT carried: " + r.why; }
  catch (e) { return "route NOT carried: " + e.message; }
}
module.exports = { comp, check, fix, carryRoute };

if (require.main === module) {
  const a = process.argv.slice(2), f = a.find(x => !x.startsWith("--"));
  if (!f) { console.log(require("fs").readFileSync(__filename, "utf8").split("\n").filter(l => l.startsWith("//")).join("\n")); process.exit(1); }
  const { readGdlvl, writeGdlvl } = require("./io.js"), R = readGdlvl(f), r = check(R.level);
  console.log(`${R.name}: ${r.length ? r.length + " zoom(s) off the view's middle" : "every zoom keeps the play centred"}`);
  for (const q of r.slice(0, 20)) console.log(`   block ${q.x}: zoom ${q.z}, offset ${q.have == null ? "none" : q.have} (centred: ${q.want})`);
  if (a.includes("--fix") && r.length) { const n = fix(R.level); writeGdlvl(f, R.rec, R.level); console.log(`   ${n} camera offset(s) written; ${carryRoute(f, R.levelStr)}`); }
}
