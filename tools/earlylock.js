// node tools/earlylock.js [level.gdlvl ...]   (no args: every levels/*.gdlvl and levels/lab/*.gdlvl)
//   Camera locks that fire too early: a move trigger locked to the camera (901 with 141 or 142 = 1) at a level time under
//   0.8 s. GD parks the camera for ~0.65 s on the FIRST attempt after entering a level (EFFECTS.md "The camera on the FIRST
//   attempt is parked"), so such a lock keeps a wrong offset and its group sits off screen on that attempt only (Evgeni
//   2026-11-29 on Hellgate lives v6: "lives didnt show on 1st attempt"; the depth lab's first attempt before it). Known since
//   the depth lab and not caught by a tool until this one. Time = x / the start speed (the level's first 0.8 s is never
//   past a speed portal in practice). Exit 1 when any level has one.
// The park is a place, not a time: GD's camera waits at x 15 until the player is 209.5 units past it at zoom 1 (x 224.5);
// under a start zoom z it waits until x 224.5 / z (TowerOfSkill v9 in GD, 2026-11-30, zoom 0.7: the hearts copy locked at
// x 280 sat 37 units left of its place on attempt 1 only -- the model says 321 - 280 = 41; Evgeni: "this is on att 1 on
// tower / and att2"). So a lock is early when x < 0.8 s or x < parkEnd(z) + 30. parkEnd(z), lockX(z) (= parkEnd + 55: 280 at
// zoom 1, 376 at 0.7) and startZoom(level) for the builders; lib/lives.js copy A locks at lockX of the start zoom.
const fs = require("fs"), path = require("path");
const { GD, readGdlvl } = require("./io.js");
const ROOT = path.join(__dirname, "..");
const files = process.argv.slice(2).length ? process.argv.slice(2) : ["levels", "levels/lab"].flatMap(d => { const p = path.join(ROOT, d); return fs.existsSync(p) ? fs.readdirSync(p).filter(f => f.endsWith(".gdlvl")).map(f => path.join(d, f)) : []; });
const PARK_X = 224.5;
const parkEnd = z => PARK_X / (z || 1), lockX = z => Math.round(parkEnd(z) + 55);
// the zoom in effect when the level starts: an x-fired zoom (1913) at x 30 or less
function startZoom(level) {
  const zs = level.objects.filter(o => o.id === 1913 && o.x <= 30 && !((o.props || {})["62"] === "1") && !((o.props || {})["11"] === "1")).sort((a, b) => a.x - b.x);
  return zs.length ? +((zs[zs.length - 1].props || {})["371"] || 1) || 1 : 1;
}
// groups that never run on a first attempt: toggled off at load (1049, 56 = 0, x < 15) and switched on only by instant counts
// (1811) that fail with the item at 0 -- a session's first attempt starts with every item at 0 (lib/lives.js copy B: S == 1)
function laterOnly(level) {
  const offAt = new Set(), on = new Map();
  for (const o of level.objects) { const p = o.props || {};
    if (o.id === 1049 && p["56"] === "0" && o.x < 15) offAt.add(String(p["51"]));
    if (o.id === 1049 && p["56"] === "1") { if (!on.has(String(p["51"]))) on.set(String(p["51"]), []); on.get(String(p["51"])).push(true); }
    if (o.id === 1811 && p["56"] === "1") { const n = +(p["77"] || 0), m = +(p["88"] || 0), ok0 = m === 1 ? 0 > n : m === 2 ? 0 < n : 0 === n;
      if (!on.has(String(p["51"]))) on.set(String(p["51"]), []); on.get(String(p["51"])).push(ok0); } }
  return new Set([...offAt].filter(g => !(on.get(g) || []).some(Boolean)));
}
function check(level) {
  const later = laterOnly(level);
  const w = GD.makeWorld([], level.header), v = GD.PHYS.SPEEDS[w.startSpeed != null ? w.startSpeed : 1].x * 60, z = startZoom(level), pe = parkEnd(z);
  return level.objects.filter(o => o.id === 901 && o.props && (o.props["141"] === "1" || o.props["142"] === "1") && (o.x / v < 0.8 || o.x < pe + 30) && !(o.props["62"] === "1") && !(o.props["11"] === "1") && !String(o.props["57"] || "").split(".").some(g => later.has(g)))
    .map(o => ({ x: Math.round(o.x), t: +(Math.max(0, o.x) / v).toFixed(2), group: o.props["51"], zoom: z, park: Math.round(pe), off: Math.round(Math.max(0, pe - Math.max(o.x, 15)) ) }));
}
if (require.main === module) {
  let bad = 0;
  for (const f of files) {
    let R; try { R = readGdlvl(path.resolve(ROOT, f)); } catch (e) { continue; }
    const c = check(R.level);
    if (c.length) { bad++; console.log(`${path.basename(f)}: ${c.length} camera lock(s) before GD's first-attempt park ends (x ${c[0].park} at zoom ${c[0].zoom}): ${c.slice(0, 5).map(q => `x ${q.x} (${q.t} s, group ${q.group}, ~${q.off} units off on attempt 1)`).join(", ")}`); }
  }
  console.log(bad ? `${bad} level(s) lock to the camera too early (off screen on the first attempt)` : "no early camera locks");
  process.exit(bad ? 1 : 0);
}
module.exports = { check, parkEnd, lockX, startZoom, PARK_X };
