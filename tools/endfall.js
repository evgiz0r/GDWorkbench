// node tools/endfall.js <level.gdlvl> ...   -- does the player stand on something until GD ends the level?
// GD ends a classic level 35 units past its LAST OBJECT, and every object counts: a trigger, a sky tile, a glow far right pushes
// the end away. Our sim's end follows the play, so a level can "clear" here while in GD the player runs off the last platform and
// dies in front of the end (the RGB dream with the real player, 2026-12-22: platform to x 23849, a leftover trigger at 24706).
//   FALL   the route's player dies between its last press and GD's end
//   LONG   GD's end is over 6 s after the route's last press (`last` names what stands there)
// The cure for a picture that must fill the last view: tools/islandkit.js tuckEnd (stored left, moved into place at load).
// rules.js "end fall"; test tests/endfall.js.
"use strict";
const { GD, readGdlvl } = require("./io.js");
const GD_END = 35, LONG_S = 6;

function check(level, events) {
  const turned = level.objects.some(o => o.id === 2900 || o.id === 3600);   // turned gameplay (x is not the way travelled), an end trigger: another end
  if (turned || !level.objects.length) return { issues: [], skipped: true };
  const last = level.objects.reduce((a, o) => o.x > a.x ? o : a, level.objects[0]), gdEnd = last.x + GD_END;
  const w = { ...GD.makeWorld(level.objects, level.header), endX: gdEnd };
  const r = GD.run(w, events || []), path = r.path || [], end = path[path.length - 1] || { x: 0, y: 0 };
  const lastPress = (events || []).reduce((a, e) => Math.max(a, e.step === undefined ? e.tick || 0 : e.step), 0), issues = [];
  const at = path[lastPress], dead = !!(r.dead || (r.end && r.end.dead));
  if (dead && !at) return { issues: [], skipped: true };   // the route itself is stale (dies before its last press): another check's finding
  if (dead) issues.push(`FALL: dies at x ${Math.round(end.x)}, y ${Math.round(end.y)}, after the last press and ${Math.round(gdEnd - end.x)} units before GD's end (${Math.round(gdEnd)}; the last object is id ${last.id} at x ${Math.round(last.x)})`);
  const secs = (path.length - lastPress) / 240;
  if (!dead && at && lastPress && secs > LONG_S) issues.push(`LONG: ${secs.toFixed(1)} s from the last press to GD's end at x ${Math.round(gdEnd)} (the last object is id ${last.id} at x ${Math.round(last.x)})`);
  return { issues, gdEnd, last, dead, secs };
}
function checkFile(file) {
  const R = readGdlvl(file), rt = require("./sceneview.js").routeOf(file, R);
  if (rt.from === "none") return { issues: [], skipped: true };
  return Object.assign(check(R.level, rt.events), { from: rt.from });
}
module.exports = { check: (a, ev) => typeof a === "string" ? checkFile(a) : check(a, ev) };
if (require.main === module) {
  let bad = 0;
  for (const f of process.argv.slice(2).filter(a => /\.gdlvl$/.test(a))) { let r; try { r = checkFile(f); } catch (e) { r = { issues: ["error: " + e.message] }; }
    console.log(`${r.issues.length ? "!!" : "ok"} ${require("path").basename(f)}${r.skipped ? ": skipped (no route, or an end of its own)" : r.gdEnd ? `: GD ends at x ${Math.round(r.gdEnd)}, ${r.secs.toFixed(1)} s after the last press` : ""}`);
    for (const i of r.issues) { console.log("   " + i); bad++; } }
  process.exitCode = bad ? 1 : 0;
}
