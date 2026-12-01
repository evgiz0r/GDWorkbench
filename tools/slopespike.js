#!/usr/bin/env node
// node tools/slopespike.js [level.gdlvl ...] [--json]  (no args: levels/*.gdlvl)  -- spikes standing upright on a slope
//
// Evgeni 2026-12-01, on the 40 s jumper: "a spike cannot be on a slope like this. either rotated to the ground, or a flying
// hazard". A spike whose base (rot 0 down, 180 up, 90 / 270 sideways, flipY turns it) sits on a slope object's box while the
// spike is square to the grid (rot a multiple of 90) stands on the slant: ON SLOPE. Fix: turn it to the slope's angle, or a
// saw. sectiongen make() turns them into small saws (opts.slopeSpike); rules.js "spike on slope" runs this on every build.
//   onSlope(level) -> [{x, y, rot, id}]
"use strict";
const fs = require("fs"), path = require("path");
const { GD, readGdlvl } = require("./io.js");
const isSpike = o => { const i = GD.objInfo(o.id) || {}; return i.kind === "hazard" && /spike/i.test(i.name || "") && !/saw|blade|orb/i.test(i.name || ""); };
function onSlope(level) {
  const slopes = [];
  for (const o of level.objects) { const i = GD.objInfo(o.id) || {}; if (i.kind !== "slope") continue;
    const p = o.props || {}, s = +(p[32] || 1), w = 30 * s * +(p[128] || 1), h = 30 * s * +(p[129] || 1);
    slopes.push({ x0: o.x - w / 2, x1: o.x + w / 2, y0: o.y - h / 2, y1: o.y + h / 2 }); }
  if (!slopes.length) return [];
  const out = [];
  for (const o of level.objects) { if (!isSpike(o)) continue;
    let rot = ((Math.round(+(o.rot || 0)) % 360) + 360) % 360; if (rot % 90) continue; if (o.flipY) rot = (rot + 180) % 360;
    const half = 15 * +((o.props || {})[32] || 1), d = [[0, -1], [-1, 0], [0, 1], [1, 0]][rot / 90];   // the base's side (rot 90: base left)
    const bx = o.x + d[0] * (half + 3), by = o.y + d[1] * (half + 3);
    if (slopes.some(b => bx > b.x0 && bx < b.x1 && by > b.y0 && by < b.y1)) out.push({ x: +o.x.toFixed(1), y: +o.y.toFixed(1), rot, id: o.id, block: +(o.x / 30).toFixed(1) }); }
  return out;
}
module.exports = { onSlope };
if (require.main === module) {
  const a = process.argv.slice(2), files = a.filter(x => !x.startsWith("--"));
  const list = files.length ? files : fs.readdirSync(path.join(__dirname, "..", "levels")).filter(f => f.endsWith(".gdlvl")).map(f => path.join("levels", f));
  let n = 0, lv = 0;
  for (const f of list) { let r; try { r = onSlope(readGdlvl(f)); } catch (e) { continue; } if (!r.length) continue; n += r.length; lv++;
    if (a.includes("--json")) console.log(JSON.stringify({ file: f, spikes: r })); else console.log(`${path.basename(f)}: ${r.length} spike(s) on a slope at block ${r.slice(0, 8).map(q => q.block).join(", ")}${r.length > 8 ? " ..." : ""}`); }
  if (!a.includes("--json")) console.log(`${n} spike(s) on slopes in ${lv} of ${list.length} levels`);
}
