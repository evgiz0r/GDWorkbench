// node tools/ramplaunch.js [--modes ball,spider,robot,cube] [--next ship,wave] [--h 4]
//   -> HOW HIGH A WALKING PLAYER IS THROWN OFF A RAMP'S TOP, AND WHERE A FLYING MODE IT TURNS INTO SETTLES (g149 step 2,
//      2026-12-13). A join into a higher flying floor ramps up 45 degrees (lib/scenejoin.js); the old rule put 4 flat columns
//      between the ramp's top and the portal (`modeUp`, +5) so the player met the portal at rest. Two tables, no level needed:
//   1. launch: rows over the top floor at 0..8 columns past the ramp's top, per mode, speed (1x / 2x) and ramp height (1-6);
//   2. portal: the flying mode's height / vy 0, 2, 4, 6 columns after a portal at the top +0 / +1 / +3 columns, no input.
//   First run: the rise is the same for any ramp height; ball 0.57 / 0.93 rows at 1x / 2x, spider 0.85 / 1.37, robot 0.59 / 0.92,
//   cube 0.89 / 1.44; a ship is at rest on its floor 2-4 columns after the portal wherever it stands.
"use strict";
const GD = require("./io.js").GD;
const arg = (k, d) => { const i = process.argv.indexOf("--" + k); return i >= 0 ? process.argv[i + 1] : d; };
const MID = { ball: 47, spider: 1331, robot: 745, cube: 12 }, NID = { ship: 13, wave: 660, ufo: 111, swing: 1933 }, R0 = 12;
function world(mode, h, speed, portal) { const o = [], N = R0 + h + 30;
  for (let c = 0; c < N; c++) { const top = c < R0 ? 0 : c < R0 + h ? c - R0 : h; for (let r = 0; r < top; r++) o.push({ id: 1, x: c * 30 + 15, y: r * 30 + 15 });
    if (c >= R0 && c < R0 + h) o.push({ id: 1338, x: c * 30 + 15, y: (c - R0) * 30 + 15 }); }
  o.push({ id: MID[mode], x: 45, y: 45 }); if (speed === 2) o.push({ id: 202, x: 75, y: 15 });
  if (portal) o.push({ id: NID[portal.mode], x: portal.c * 30 + 15, y: (h + 2) * 30 });
  return GD.makeWorld(o, {}); }
const yAt = (p, X, h) => { const s = p.find(s => GD.worldXY(s)[0] >= X); return !s || s.dead ? null : { y: (GD.worldXY(s)[1] - 15) / 30 - h, vy: s.vy || 0, mode: s.mode }; };
function launch(mode, h, speed) { const p = GD.run(world(mode, h, speed), []).path, top = (R0 + h) * 30, out = [];
  for (let k = 0; k <= 8; k++) { const q = yAt(p, top + k * 30, h); out.push(q ? +q.y.toFixed(2) : null); if (!q) break; } return out; }
function portal(mode, next, h, speed, k) { const pc = R0 + h + k, p = GD.run(world(mode, h, speed, { mode: next, c: pc }), []).path, out = [];
  for (const d of [0, 2, 4, 6]) { const q = yAt(p, (pc + d) * 30 + 15, h); out.push(q ? `${q.mode[0]}${q.y.toFixed(2)}/${q.vy.toFixed(1)}` : "dead"); if (!q) break; } return out.join(" "); }
module.exports = { launch, portal };
if (require.main === module) {
  const modes = arg("modes", "ball,spider,robot,cube").split(","), nexts = arg("next", "ship").split(","), H = +arg("h", 4);
  console.log("1. rows over the top floor, 0..8 columns past the ramp's top");
  for (const m of modes) for (const sp of [1, 2]) for (const h of [1, 2, 4, 6]) console.log(`  ${m.padEnd(7)} ${sp}x h${h}: ${launch(m, h, sp).join(" ")}`);
  console.log(`2. the flying mode (mode letter, rows / vy) 0, 2, 4, 6 columns after its portal, ramp ${H} rows`);
  for (const m of modes) for (const n of nexts) for (const sp of [1, 2]) for (const k of [0, 1, 3]) console.log(`  ${m.padEnd(7)} -> ${n} ${sp}x portal at top+${k}: ${portal(m, n, H, sp, k)}`);
}
