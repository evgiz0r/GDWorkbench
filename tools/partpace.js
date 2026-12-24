// THE PACE OF A PART: how many presses a second it needs, one table for every tool that asks (typebuild, genfirst, genstages, towergen).
// Usage: const { MIN_PPS, floorOf } = require("./partpace.js")   |   node tools/partpace.js = the table
//   MIN_PPS[tier]            under it a part is "sparse": the seed ranks below every other (Evgeni 2026-12-01 on TowerOfSkill v19: "some
//                            sections have almost no clicks" -- 0.55-0.72 a second at hard to insane)
//   floorOf(mode, tier, type)  under it a part is "low cps": scored down a little a press short
// BY MODE (2026-12-24): one floor for every mode called every ship at Hard and Insane too calm whatever it did (12 of 12 test parts), because a
// ship's press is a hold AND a release, and asked robots and cubes for more clicks than any real level gives. Presses a second in newer popular
// levels / the main levels / ours (knowledge/levels/play_flow.json): ship 1.56 / 1.18 / 1.21, robot 1.22 / - / 1.53, cube 0.53 / 1.07 / 1.54.
"use strict";
const MIN_PPS = { easy: 0.5, normal: 0.7, hard: 0.9, harder: 1.05, insane: 1.2, extreme: 1.4 };
const CPS_FLOOR = { easy: 1, normal: 1.2, hard: 1.5, harder: 1.8, insane: 1.9, extreme: 2 };
// (sectiongen's own SHIP_PPS, what shipBusy fills a bar corridor to, goes higher at Insane and Extreme: a goal there, a lower limit here)
const SHIP_PPS = { easy: 0.65, normal: 0.9, hard: 1.17, harder: 1.3, insane: 1.4, extreme: 1.5 };
const WAVE_TIER = { normal: "easy", hard: "normal", harder: "normal", extreme: "hard" };               // a wave is asked a tier down (GDLM 78 v10: "too cps heavy")
const SHARE = { robot: 0.85, cube: 0.9 };
function floorOf(mode, tier, type) { const m = String(mode || "").replace(/-ud$/, "");
  if (m === "ship") return SHIP_PPS[tier] || 0.9;
  if (type === "wave" || type === "motifwave") return CPS_FLOOR[tier === "insane" ? "hard" : WAVE_TIER[tier] || tier] || 1.2;   // (ours at Insane 1.3-1.6 a second, the main levels' waves 1.32, newer levels' 2.7)
  return +((CPS_FLOOR[tier] || 1.2) * (SHARE[m] || 1)).toFixed(2); }
module.exports = { MIN_PPS, CPS_FLOOR, SHIP_PPS, WAVE_TIER, floorOf };
if (require.main === module) for (const t of Object.keys(CPS_FLOOR)) console.log(t.padEnd(8), "sparse under", MIN_PPS[t], "| low under:", ["cube", "robot", "ball", "ship", "wave"].map(m => `${m} ${floorOf(m, t, m)}`).join(", "));
