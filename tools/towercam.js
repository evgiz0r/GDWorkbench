// node tools/towercam.js <level.gdlvl ...> [--tol 30]   -- is the view framed the same on every floor of a tower
//
// Evgeni 2026-11-30 on TowerOfSkill v7: "in the towers, at all levels the screen should be consistent. we shouldnt be higher or
// lower per floor". Each door dropped the player at its floor's piece start height (0-5 rows over the room's floor), and GD's
// cube camera keeps the framing the teleport gave it until the player moves out of its band, so every floor sat differently on
// screen (and the floor sign, placed by the camera, met the path on some). For every teleport landing on the route (an x or y
// jump of 200+ units) this measures, 0.25 s and 0.5 s after it:
//   lift  the player's height over its room's floor (the lowest block top under it ahead, within 8 rows)
//   row   the player's height over the view's bottom edge (lib/camera.js, GD's look, as towerdeco places its signs)
// UNEVEN when lift or row differ by more than --tol units (default 30, a block) between floors; HIGH when a landing sits over
// 62% of GD's view (sceneview: zooms and offsets) 0.5 or 1.5 s in.
// check(file) -> {name, floors: [{t, x, y, lift, row}], issues}; rules.js "tower framing".
"use strict";
const fs = require("fs");
const { GD, readGdlvl } = require("./io.js");
const CAM = require("../lib/camera.js");

function check(file, o = {}) {
  const tol = o.tol ?? 30, R = readGdlvl(file), level = R.level, out = { name: R.name, floors: [], issues: [] };
  if (!level.objects.some(q => q.id === 2902)) return out;
  const ev = o.events || require("./sceneview.js").routeOf(file, R).events;
  if (!ev || !ev.length) { out.note = "no route"; return out; }
  const run = GD.run(GD.makeWorld(level.objects, level.header), ev), P = run.path, xy = P.map(s => GD.worldXY(s));
  const cam = new Float64Array(P.length); { let c = null; for (let i = 0; i < P.length; i++) { const w = CAM.want(P[i], { look: true }); c = c == null ? w : CAM.ease(c, w, 1 / 240, P[i], true); cam[i] = c; } }
  const solids = level.objects.filter(q => (GD.objInfo(q.id) || {}).kind === "solid");
  // the room's floor: the lowest block top over the next 10 blocks that is under the player and within 8 rows of it
  const floorUnder = (x, y) => { let best = Infinity; for (const q of solids) if (q.x >= x - 15 && q.x <= x + 300 && q.y + 15 <= y - 14 && q.y + 15 > y - 15 - 240 && q.y + 15 < best) best = q.y + 15; return isFinite(best) ? best : y - 15; };
  for (let i = 1; i < P.length; i++) {
    if (Math.abs(xy[i][0] - xy[i - 1][0]) < 200 && Math.abs(xy[i][1] - xy[i - 1][1]) < 200) continue;
    if (xy[i][0] < 200) continue;   // a lives lane's respawn
    const at = d => Math.min(P.length - 1, i + Math.round(d * 240)), a = at(0.25), b = at(0.5);   // v8: the row 0.5 s in, as the floor comes on screen (by 1.5 s the v8 ramps have lifted the player 0-5 rows, and the camera with it)
    const f = floorUnder(xy[a][0], xy[a][1]);
    out.floors.push({ t: +(i / 240).toFixed(2), x: Math.round(xy[i][0]), y: Math.round(xy[i][1]), lift: Math.round(xy[a][1] - 15 - f), row: Math.round(xy[b][1] - (cam[b] - CAM.BELOW)) });
  }
  // HIGH (the PC's v11 numbers, 2026-12-01: rows 294-327 on all 4 floors, "even" but every one at the view's top -- Evgeni:
  // "the player is too high after the first level"): the landing's height as a share of GD's view (tools/sceneview.js: zooms,
  // offsets), 0.5 s and 1.5 s in; over 0.62 = the room above cut off
  try { const SV = require("./sceneview.js"), V = SV.prepare(file, { events: ev });
    for (const f of out.floors) { f.frac = [0.5, 1.5].map(d => { const t = f.t + d, st = V.state(t), v = V.view(t, st), yy = v.py; return +((yy - v.y0) / (v.y1 - v.y0)).toFixed(2); });
      if (Math.max(...f.frac) > (o.high ?? 0.62)) out.issues.push(`HIGH: at ${f.t} s (x ${f.x}) the player lands at ${f.frac.map(q => Math.round(q * 100) + "%").join(" / ")} of the view's height (0.5 / 1.5 s in; want 62% or less)`); } }
  catch (e) { out.note = (out.note ? out.note + "; " : "") + "no view: " + e.message; }
  for (const k of ["lift", "row"]) { const v = out.floors.map(f => f[k]); if (v.length < 2) continue;
    const lo = Math.min(...v), hi = Math.max(...v);
    if (hi - lo > tol) out.issues.push(`UNEVEN ${k}: the player lands ${k === "lift" ? "over its floor" : "over the view's bottom"} at ${v.join(", ")} units on the ${v.length} floors (spread ${hi - lo}, want ${tol} or less)`); }
  return out;
}
module.exports = { check };

if (require.main === module) {
  const a = process.argv.slice(2), tol = a.includes("--tol") ? +a[a.indexOf("--tol") + 1] : 30, files = a.filter(x => x.endsWith(".gdlvl"));
  if (!files.length) { console.log(fs.readFileSync(__filename, "utf8").split("\n").filter(l => l.startsWith("//")).join("\n")); process.exit(1); }
  let bad = 0; for (const f of files) { const r = check(f, { tol }); bad += r.issues.length;
    console.log(`${r.issues.length ? "!!" : "ok"} ${r.name}: ${r.floors.length} landing(s)${r.note ? " (" + r.note + ")" : ""}`);
    for (const fl of r.floors) console.log(`   ${fl.t} s  x ${fl.x} y ${fl.y}: ${fl.lift} over its floor, ${fl.row} over the view's bottom`);
    for (const s of r.issues) console.log("   " + s); }
  process.exit(bad ? 1 : 0);
}
