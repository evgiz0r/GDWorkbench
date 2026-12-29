// node tools/zlayer.js [level.gdlvl ...]   (no args: levels/*.gdlvl)   -- objects on a z layer GD does not have
// GD's z layers (key 24) are B5 -5, B4 -3, B3 -1, B2 1, B1 3, T1 5, T2 7, T3 9, T4 11 (0 / none = the object's default). Any
// other value (2, 4, -2 ...) is not a layer: the viewer sorts it by number, GD does not, so the order seen in the viewer is lost
// in the game (12-15 Rainbow Road v5 in GD: the spikes' white outline copies on z 2 drew OVER their planet-coloured bodies on
// B1 3, "they're all white"). Writers must use scenekit's names (z: "B1") or these numbers. rules.js "z layer".
const fs = require("fs"), path = require("path");
const VALID = new Set([-5, -3, -1, 0, 1, 3, 5, 7, 9, 11]);
function check(level) {
  const bad = {};
  for (const o of level.objects) { const z = o.props && o.props[24]; if (z == null || z === "") continue; const v = +z; if (!VALID.has(v)) bad[z] = (bad[z] || 0) + 1; }
  return Object.entries(bad).map(([z, n]) => ({ z, n }));
}
module.exports = { check, VALID };
if (require.main === module) {
  const io = require("./io.js");
  let files = process.argv.slice(2);
  if (!files.length) files = fs.readdirSync("levels").filter(f => f.endsWith(".gdlvl")).map(f => path.join("levels", f));
  let total = 0;
  for (const f of files) { let L; try { L = io.readGdlvl(f).level; } catch (e) { continue; } const b = check(L);
    if (b.length) { total++; console.log(`${path.basename(f)}: ` + b.map(q => `${q.n} on z ${q.z}`).join(", ") + " (not a GD layer)"); } }
  console.log(total ? `${total} level(s) with objects on a z GD does not have` : "z layer: all ok");
  if (total) process.exitCode = 1;
}
