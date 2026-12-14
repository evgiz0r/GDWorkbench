// node tools/doorjoin.js <level.gdlvl> [--spec specs/NN.json] [--json]  -- how the route meets each mode change (the doors)
//
// Evgeni / the coordinator, 2026-12-13 on RainbowRoad (GDLM 113): "no join should climb several rows into a flying mode, and
// flying pieces should leave within ~1 row of their door". Along the saved route (tools/shiproom.js routeOf), at each mode
// change the route takes:
//   CLIMB  into a flying mode (ship / wave / ufo / swing): the player rose more than CLIMB_ROWS rows in the CLIMB_COLS columns
//          before the portal (the join made it climb to a door far above the way out)
//   MISS   out of a flying mode: the player moved more than MISS_ROWS rows in the MISS_COLS columns before the portal (the
//          piece did not leave at its door: it had to steer to the portal at the last moment)
// With --spec, each change is labelled with the typebuild section it starts (sectionsInfo). Static replay: seconds.
// ofLevel(file, specFile) -> {from, changes: [{col, from, to, rise, steer, sec, flags}], climbs, misses}
"use strict";
const fs = require("fs");
const FLY = new Set(["ship", "wave", "ufo", "swing", "bird"]);
const CLIMB_COLS = 12, CLIMB_ROWS = 2, MISS_COLS = 6, MISS_ROWS = 1, B = 30;
function ofLevel(file, specFile) {
  const { readGdlvl, GD } = require("./io.js"), { routeOf } = require("./shiproom.js");
  const L = readGdlvl(file), R = routeOf(L, file); if (!R) return null;
  const w = GD.makeWorld(L.level.objects, L.level.header), path = GD.run(w, R.events).path;
  const secs = specFile && fs.existsSync(specFile) ? (JSON.parse(fs.readFileSync(specFile, "utf8")).sectionsInfo || []) : [];
  const px = s => (GD.progressX ? GD.progressX(s) : s.x), py = s => (GD.worldXY ? GD.worldXY(s).y : s.y);
  const changes = [];
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1], b = path[i]; if (a.mode === b.mode || b.dead) continue;
    const x = px(b), col = x / B, yP = py(b);
    const back = n => { const lo = x - n * B; let mn = Infinity, mx = -Infinity, y0 = null;
      for (let j = i - 1; j >= 0 && px(path[j]) >= lo; j--) { const y = py(path[j]); mn = Math.min(mn, y); mx = Math.max(mx, y); y0 = y; }
      return { mn, mx, y0 }; };
    const c = back(CLIMB_COLS), m = back(MISS_COLS);
    const rise = c.y0 == null ? 0 : (yP - c.mn) / B, steer = m.y0 == null ? 0 : (m.mx - m.mn) / B;
    const sec = secs.find(s => col >= s.from - 8 && col < s.to - 8);
    const flags = [];
    if (FLY.has(b.mode) && !FLY.has(a.mode) && rise > CLIMB_ROWS) flags.push("CLIMB");
    if (FLY.has(a.mode) && steer > MISS_ROWS) flags.push("MISS");
    changes.push({ col: +col.toFixed(1), t: +(i / 240).toFixed(2), from: a.mode, to: b.mode, rise: +rise.toFixed(1), steer: +steer.toFixed(1), sec: sec ? "s" + sec.i + " " + sec.type : null, flags });
  }
  return { from: R.from, changes, climbs: changes.filter(c => c.flags.includes("CLIMB")).length, misses: changes.filter(c => c.flags.includes("MISS")).length };
}
if (require.main === module) {
  const a = process.argv.slice(2), file = a.find(x => !x.startsWith("--") && x.endsWith(".gdlvl")), si = a.indexOf("--spec");
  if (!file) { console.log(fs.readFileSync(__filename, "utf8").split("\n").slice(0, 2).join("\n")); process.exit(1); }
  const r = ofLevel(file, si >= 0 ? a[si + 1] : null); if (!r) { console.log("no route"); process.exit(1); }
  if (a.includes("--json")) { console.log(JSON.stringify(r, null, 1)); process.exit(0); }
  console.log(`${file} (${r.from}): ${r.changes.length} mode changes, ${r.climbs} CLIMB into flying, ${r.misses} MISS out of flying`);
  for (const c of r.changes) console.log(`  ${c.t.toFixed(2).padStart(6)} s col ${String(c.col).padStart(6)} ${c.from} -> ${c.to}${c.sec ? " (" + c.sec + ")" : ""}: rise ${c.rise} rows in ${CLIMB_COLS} cols, steer ${c.steer} rows in ${MISS_COLS} cols ${c.flags.join(" ")}`);
}
module.exports = { ofLevel, CLIMB_ROWS, MISS_ROWS };
