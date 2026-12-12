// node tools/opengate.js <level.gdlvl> [...]   -- mode portals entered from a flying mode in OPEN air, not through a corridor
//
// Evgeni 2026-12-12 on RainbowRoad v11's ship -> cube at 18%: "this ship transition is very bad, out transitions supposed to be
// corridor, dunno what this is" -- the ship flew open sky to a lone portal on a pillar. A transition out of a ship / ufo / wave /
// swing is a short lane: a solid over AND under the player's way in. Along the saved route, for each mode change out of a
// flying mode, the 3 blocks before the portal: OPEN when, over most of those columns, no solid (or the band's floor / the
// ground) lies within 3 blocks above the player AND within 3 blocks below.
// typebuild's joins build the lane (JOIN_CORR, brief.joinCorridor). rules.js "open gate". Exit 0 always.
"use strict";
const { readGdlvl, GD } = require("./io.js");
const FLY = new Set(["ship", "ufo", "wave", "swing"]), BACKX = 90, NEAR = 90;
function openGates(level, path) {
  const W = GD.makeWorld(level.objects, level.header), boxes = (W.solids || []).map(s => [s.x0, s.x1, s.y0, s.y1]);
  const out = [];
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1], b = path[i]; if (a.mode === b.mode || !FLY.has(a.mode)) continue;
    const x1 = GD.progressX ? GD.progressX(b) : b.x; let cols = 0, open = 0;
    for (let x = x1 - BACKX; x < x1; x += 15) {
      const s = path.slice(Math.max(0, i - 400), i).reverse().find(q => (GD.progressX ? GD.progressX(q) : q.x) <= x); if (!s) continue;
      const y = s.y, col = boxes.filter(bx => bx[0] <= x + 10 && bx[1] >= x - 10);
      const up = col.some(bx => bx[2] >= y && bx[2] - y <= NEAR), dn = col.some(bx => bx[3] <= y && y - bx[3] <= NEAR) || y <= NEAR;
      cols++; if (!(up && dn)) open++;
    }
    if (cols && open / cols > 0.5) out.push({ t: +(i / 240).toFixed(2), block: +(x1 / 30).toFixed(1), from: a.mode, to: b.mode, open: +(open / cols).toFixed(2) });
  }
  return out;
}
module.exports = { openGates };
if (require.main === module) {
  const files = process.argv.slice(2);
  if (!files.length) { console.log(require("fs").readFileSync(__filename, "utf8").split("\n").filter(l => l.startsWith("//")).join("\n")); process.exit(0); }
  for (const f of files) {
    const R = readGdlvl(f), sol = require("./solutions.js").get(R.levelStr, true);
    if (!sol || !sol.events) { console.log(`${f}: no saved route`); continue; }
    const path = GD.run(GD.makeWorld(R.level.objects, R.level.header), sol.events).path, r = openGates(R.level, path);
    console.log(`${f}: ${r.length} open transition(s) out of a flying mode`);
    for (const q of r) console.log(`   OPEN ${q.from} -> ${q.to} at ${q.t} s (block ${q.block}): ${Math.round(q.open * 100)}% of the way in has no roof + floor`);
  }
}
