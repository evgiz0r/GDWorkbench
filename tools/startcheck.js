// node tools/startcheck.js <level.gdlvl ...>   -- does the level start the player AT the play height, with no trick?
// Evgeni (2026-12-14): "in the begining we do some trick i guess to get somewhere high not sure how, can we just start
// somewhere else ( on height for example ) instread of teleporting or blacking the screen"; "in any level, in the first
// attempt ... it does some wierd jumps sometimes ... surely there is better solution ( than the slope for example )".
// The way: GD's level setting "spawn group" (header kA36) + a 38xx marker in that group = the start height (make.js
// spec.spawn; typebuild sets it for the first section's floor). Flags, from a run with no press over the first 0.8 s:
//   RAMP     -- the player climbs 40+ units with no press (a start ramp / slope launch)
//   TELEPORT -- the player moves 60+ units in one tick (a start lane teleport), or a teleport object / trigger by x < 300
//   COVER    -- a black start cover (tools/startfade.js) is in the level
//   SPAWNGROUP -- the spawn group (kA36) holds anything but ONE 38xx marker, or a trigger moves / rotates / hides it: GD
//               spawns the player on an object of that group (RGB dream v38, 2026-12-15: group 60 was also the drawn
//               avatar's, and in GD the cube spun at the start and died at once on attempt 2). Give it a group of its own.
//   PLAIN    -- real blocks / hazards by the start that only a trigger hides, one at x >= 0: it fires after the first picture, so the
//               plain level shows for a moment (Evgeni 2026-12-29 on Rainbow Road: "a glitch where we see the original gameplay").
//               Hide them by themselves: key 135 on each.
// rules.js "start height"; test tests/startcheck.js.
"use strict";
const { GD, readGdlvl } = require("./io.js");
const TP_IDS = new Set([747, 2902, 3022, 3027]);

function check(level) {
  const issues = [], w = GD.makeWorld(level.objects, level.header), run = GD.run(w, []), path = run.path || [];
  const n = Math.min(path.length, Math.round(0.8 * 240)), y0 = path[0] ? path[0].y : 15;
  let maxRise = 0, jump = 0;
  for (let k = 1; k < n; k++) { maxRise = Math.max(maxRise, path[k].y - y0);
    jump = Math.max(jump, Math.hypot(path[k].x - path[k - 1].x, path[k].y - path[k - 1].y)); }
  if (maxRise >= 40) issues.push(`RAMP: the player climbs ${Math.round(maxRise)} units in the first 0.8 s with no press -- start it on the floor (spawn group, make.js spec.spawn)`);
  if (jump >= 60) issues.push(`TELEPORT: the player moves ${Math.round(jump)} units in one tick at the start -- start it there (spawn group)`);
  const tp = level.objects.filter(o => TP_IDS.has(o.id) && o.x < 300);
  if (tp.length) issues.push(`TELEPORT: ${tp.length} teleport object(s) by the start (x < 300)`);
  if (level.objects.some(o => o.props && /startfade|start cover/i.test(String(o.props[31] || "")))) issues.push("COVER: a black start cover");
  const spawn = (/(?:^|,)kA36,(\d+)/.exec(level.header || "") || [])[1];
  if (spawn && spawn !== "0") {
    const inG = level.objects.filter(o => String((o.props || {})[57] || "").split(".").includes(spawn));
    const marks = inG.filter(o => o.id >= 3800 && o.id < 3900), other = inG.length - marks.length;
    if (marks.length !== 1 || other) issues.push(`SPAWNGROUP: spawn group ${spawn} holds ${marks.length} marker(s) and ${other} other object(s) -- one 38xx marker, alone in its group`);
    const hit = level.objects.filter(o => o.props && [51, 71].some(k => String(o.props[k]) === spawn));
    if (hit.length) issues.push(`SPAWNGROUP: ${hit.length} trigger(s) act on spawn group ${spawn} (ids ${[...new Set(hit.map(o => o.id))].join(", ")})`); }
  const late = new Set(level.objects.filter(o => o.id === 1007 && o.x >= 0 && o.x < 200 && +(o.props[35] || 0) === 0 && o.props[62] !== "1" && o.props[11] !== "1").map(o => String(o.props[51])));
  const plain = late.size ? level.objects.filter(o => o.x < 700 && (o.props || {})[135] !== "1" && String((o.props || {})[57] || "").split(".").some(g => late.has(g)) && ["solid", "hazard", "slope"].includes((GD.objInfo(o.id, o) || {}).kind)).length : 0;
  if (plain) issues.push(`PLAIN: ${plain} real block(s) / hazard(s) by the start are hidden only by a trigger at x >= 0, so they show in the first picture -- hide them by key 135`);
  return { issues, spawn: spawn && spawn !== "0" ? +spawn : null, y0 };
}

module.exports = { check };
if (require.main === module) {
  const files = process.argv.slice(2); if (!files.length) { console.log("usage: node tools/startcheck.js <level.gdlvl ...>"); process.exit(1); }
  let bad = 0;
  for (const f of files) { const r = check(readGdlvl(f).level); bad += r.issues.length ? 1 : 0;
    console.log(`${r.issues.length ? "FAIL" : "ok  "} ${f}  (starts at y ${Math.round(r.y0)}${r.spawn ? ", spawn group " + r.spawn : ""})`);
    for (const i of r.issues) console.log("   " + i); }
  process.exit(bad ? 1 : 0);
}
