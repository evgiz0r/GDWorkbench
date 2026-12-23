// node tools/zoomcentre.js <level.gdlvl> [--fix]   -- zooms that leave the play off the view's middle
//
// GD zooms (1913) keep the view's BOTTOM where the camera puts it (measured: GDLM 96 zoom lock lab, DEPTH3D.md "Round 8.3";
// Evgeni's TowerOfSkill probe runs 2026-11-30: the ship band's camera sits where it would at zoom 1 while the 0.7 zoom shows
// 137 units more ABOVE it). So a zoom-out pushes the gameplay to the bottom of the screen -- the floor at the bottom edge,
// empty sky above (Evgeni: "not centered to the gameplay") -- and a zoom-in cuts the floor off. GD's own centring (the band,
// the cube's follow) only holds at zoom 1. The cure: a camera offset (1916) of comp(z) = -160 * (1/z - 1) units with every
// zoom, eased the same, so the view zooms about its middle. HouseAdventure's TV did it by hand (zoom 0.5, offset -155).
//
// TRUE FOR GROUND MODES AND BANDS ON THE GROUND ONLY (GD's logs, 2026-12-23, knowledge/camera_gd.md "Zoomed bands"): a band above the
// ground keeps its middle under a zoom, so there the offset pushes the play down. fix() cannot know the band; a zoom with an offset of
// its own (0 for such a band) is left alone.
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
// GROUND MODES KEEP GD'S OWN FRAMING (Evgeni 2026-12-01 on TowerOfSkill v12: "the player is too high after the first level";
// his v11 probe log: on floor 2 the climbing cube sat at 71-82% of the view's height for good). GD's cube / robot camera is a
// dead zone (knowledge/camera_gd.md): it climbs only once the player's screen y passes ~250 of the camera's 320, so a cube that
// keeps climbing rides that edge -- at zoom 0.7 (bottom fixed) that is 250 / 457 = 55% of the view, and the -68.6 centring
// lifted it to 70%. The centring is for BANDS (ship, ufo, wave, swing, ball, spider: GD holds the band's floor at the view's
// bottom); in ground modes the zoom's centring is taken off again, eased 0.4 s at each mode change on the route.
//   groundModes(level, events, GD) -> {stretches, changed}: run AFTER fix(); a level with no zoom off 1 is left alone.
const GROUND = new Set(["cube", "robot"]);
function groundModes(level, events, GD, o = {}) {
  const P = plan(level); if (!P.zooms.some(z => Math.abs(comp(num(z.props[371], 1))) > 3)) return { stretches: [], changed: 0 };
  const path = GD.run(GD.makeWorld(level.objects, level.header), events).path, X = s => GD.worldXY(s)[0];
  const runs = []; let cur = null;
  // o.highBand: a flying stretch whose player is above this y (a band GD does not clamp at the ground) is left uncentred too:
  // TowerOfSkill v15 floor 2's wave in GD sat with the play in the view's top quarter and the room's floor mid-screen, ~80
  // lower than the sim's bottom-pivot view with the -68.6 offset -- GD's zoom there behaves as if about the band's centre
  // (knowledge/camera_gd.md "High bands"); without the offset the band sits centred
  for (const s of path) { const g = GROUND.has(s.mode) || (o.highBand != null && GD.worldXY(s)[1] > o.highBand), x = X(s);
    if (g && !cur) cur = { a: x, b: x }; else if (g) cur.b = Math.max(cur.b, x); else if (cur) { runs.push(cur); cur = null; } }
  if (cur) { cur.b = Infinity; runs.push(cur); }
  const inG = x => runs.some(r => x >= r.a - 0.5 && x < r.b + 0.5);
  const offs = () => level.objects.filter(q => q.id === 1916 && !isTouchOrSpawn(q)).sort((p, q) => p.x - q.x);
  const valAt = x => { let v = 0; for (const f of offs()) { if (f.x > x - 0.5) break; v = num(f.props[29], 0); } return v; };
  let changed = 0; const ease = o.ease != null ? o.ease : 0.4, y0 = o.rowY != null ? o.rowY : 3360;
  const put = (x, dy) => { level.objects.push({ id: 1916, x, y: y0, rot: 0, flipX: false, flipY: false, props: { 1: "1916", 2: String(x), 3: String(y0), 10: String(ease), 28: "0", 29: String(+dy.toFixed(2)), 30: "2", 85: "2" }, _ground: true }); changed++; };
  // the offsets already in a ground stretch lose the centring
  for (const f of offs()) if (inG(f.x)) { const c = comp(P.zoomAt(f.x)); if (Math.abs(c) < 0.5) continue; f.props[29] = String(+(num(f.props[29], 0) - c).toFixed(2)); changed++; }
  // a switch at each mode change: into ground = the offset in effect minus the centring, out of it = plus
  for (const r of runs) { if (r.a > 1) { const x = Math.round(r.a) + 1, c = comp(P.zoomAt(x)); if (Math.abs(c) >= 0.5) put(x, valAt(x) - (inG(x - 3) ? 0 : c)); }
    if (isFinite(r.b)) { const x = Math.round(r.b) + 1, c = comp(P.zoomAt(x)); if (Math.abs(c) >= 0.5) put(x, valAt(x) + c); } }
  return { stretches: runs.map(r => [Math.round(r.a), isFinite(r.b) ? Math.round(r.b) : null]), changed };
}
// a camera-only change keeps the gameplay, so the saved route (tools/solutions.js, by the level string) moves to the new copy
function carryRoute(file, oldStr) {
  try { const S = require("./sceneview.js").routeOf(file, { levelStr: oldStr, name: "" }); if (!S || !S.events || !S.events.length) return "no saved route to carry";
    const r = require("./routesave.js").save(require("path").resolve(file), S.events); return r.ok ? "saved route carried over" : "route NOT carried: " + r.why; }
  catch (e) { return "route NOT carried: " + e.message; }
}
module.exports = { comp, check, fix, groundModes, carryRoute };

if (require.main === module) {
  const a = process.argv.slice(2), f = a.find(x => !x.startsWith("--"));
  if (!f) { console.log(require("fs").readFileSync(__filename, "utf8").split("\n").filter(l => l.startsWith("//")).join("\n")); process.exit(1); }
  const { readGdlvl, writeGdlvl } = require("./io.js"), R = readGdlvl(f), r = check(R.level);
  console.log(`${R.name}: ${r.length ? r.length + " zoom(s) off the view's middle" : "every zoom keeps the play centred"}`);
  for (const q of r.slice(0, 20)) console.log(`   block ${q.x}: zoom ${q.z}, offset ${q.have == null ? "none" : q.have} (centred: ${q.want})`);
  if (a.includes("--fix") && r.length) { const n = fix(R.level); writeGdlvl(f, R.rec, R.level); console.log(`   ${n} camera offset(s) written; ${carryRoute(f, R.levelStr)}`); }
}
