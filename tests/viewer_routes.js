// node tests/viewer_routes.js  -- every level in the viewer whose build planned its presses plays them, never a ghost.
// Evgeni 2026-12-02 on GDLM 102 tower regen (phone viewer): "this camera bug again in the tower" -- the level had no route in
// the viewer's list, so the viewer ran it as a ghost: a straight line at the last portal's height through the tower's ceilings,
// the camera on it (TowerOfSkill too). tools/index_levels.js now gives such a level its planned route (planned.js plannedRoute).
// Fails on a levels/ entry with no route whose plan clears it (rebuild the index: node tools/index_levels.js).
"use strict";
const fs = require("fs"), path = require("path"), assert = require("assert");
const ROOT = path.join(__dirname, ".."), { GD, readGdlvl } = require("../tools/io.js"), PL = require("../tools/planned.js");
const LIST = require("../tools/viewer_routes.js").levels();
const bad = [];
for (const l of LIST) {
  if (!/^levels\//.test(l.file) || (l.solution && l.solution.events)) continue;
  const f = path.join(ROOT, l.file); if (!fs.existsSync(f)) continue;
  const R = readGdlvl(f), r = PL.plannedRoute(l.name, f, R.level, GD);
  if (r) bad.push(l.file);
}
assert.deepStrictEqual(bad, [], "levels the viewer would ghost although their plan clears them: " + bad.join(", ") + " (run node tools/index_levels.js)");
// a merge can leave two lines for one level, one without its route: the one with the route is read
{ const VR = require("../tools/viewer_routes.js");
  for (const r of VR.lines()) if (r.solution) assert.ok(VR.lineOf(r.file, r.key).solution, r.file + ": its line with a route is the one read"); }
// the tower that showed it
const t = LIST.find(l => l.file === "levels/gdlm_102_tower_regen.gdlvl");
if (t) assert.ok(t.solution && t.solution.ok && t.solution.events.length > 50, "GDLM 102 has its planned route");
console.log("viewer routes: ok (" + LIST.filter(l => l.solution && l.solution.fromPlan && l.solution.kind === "human").length + " levels play their build's plan)");

// the viewer's camera with a route is the camera track of the whole run (lib/camera.js track), not eased frame to frame from
// wherever the last drawn frame was: the same view at any moment, after a seek and after a door teleport
{ const CAM = require("../lib/camera.js"), html = fs.readFileSync(path.join(ROOT, "viewer/index.html"), "utf8");
  assert.ok(/GD\.CAM\.track\(L\.path/.test(html) && /T\[k\][^\n]*LS\.camOff\[1\]/.test(html), "viewer/index.html: the camera follows CAM.track plus the camera offset (1916)");
  const at = (x, y, extra) => Object.assign({ x, y, mode: "cube", floorY: -Infinity, ceilY: Infinity }, extra || {});
  const p = []; for (let k = 0; k < 480; k++) p.push(at(k * 2.6, 15)); for (let k = 0; k < 480; k++) p.push(at(1300 + k * 2.6, 615));   // a door 600 up at tick 480
  // the cube's dead zone (lib/camera.js DZ_*): after a door up, the target is the zone's top edge, not the fixed follow height
  const dzOn = process.env.GDLM_CAMDZ !== "0", tgt = q => dzOn ? q.y - CAM.DZ_HI + CAM.BELOW : CAM.want(q);
  const T = CAM.track(p, { GD: { worldXY: q => [q.x, q.y] } }), w = tgt(p[480]);
  assert.ok(T[480] - T[479] >= CAM.TP_FOLLOW * (w - T[479]) - 1, "the camera follows a door teleport at once");
  assert.ok(Math.abs(T[959] - tgt(p[959])) < 30, "and has settled 2 s later"); }
console.log("viewer camera: track ok");
