// node tools/startcheck.js <level.gdlvl ...>   -- does the level start the player AT the play height, with no trick?
// Evgeni (2026-12-14): "in the begining we do some trick i guess to get somewhere high not sure how, can we just start
// somewhere else ( on height for example ) instread of teleporting or blacking the screen"; "in any level, in the first
// attempt ... it does some wierd jumps sometimes ... surely there is better solution ( than the slope for example )".
// The way: GD's level setting "spawn group" (header kA36) + a 38xx marker in that group = the start height (make.js
// spec.spawn; typebuild sets it for the first section's floor). Flags, from a run with no press over the first 0.8 s:
//   RAMP     -- the player climbs 40+ units with no press (a start ramp / slope launch)
//   TELEPORT -- the player moves 60+ units in one tick (a start lane teleport), or a teleport object / trigger by x < 300
//   COVER    -- a black start cover (tools/startfade.js) is in the level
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
