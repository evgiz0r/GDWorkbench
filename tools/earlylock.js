// node tools/earlylock.js [level.gdlvl ...]   (no args: every levels/*.gdlvl and levels/lab/*.gdlvl)
//   Camera locks that fire too early: a move trigger locked to the camera (901 with 141 or 142 = 1) at a level time under
//   0.8 s. GD parks the camera for ~0.65 s on the FIRST attempt after entering a level (EFFECTS.md "The camera on the FIRST
//   attempt is parked"), so such a lock keeps a wrong offset and its group sits off screen on that attempt only (Evgeni
//   2026-11-29 on Hellgate lives v6: "lives didnt show on 1st attempt"; the depth lab's first attempt before it). Known since
//   the depth lab and not caught by a tool until this one. Time = x / the start speed (the level's first 0.8 s is never
//   past a speed portal in practice). Exit 1 when any level has one.
const fs = require("fs"), path = require("path");
const { GD, readGdlvl } = require("./io.js");
const ROOT = path.join(__dirname, "..");
const files = process.argv.slice(2).length ? process.argv.slice(2) : ["levels", "levels/lab"].flatMap(d => { const p = path.join(ROOT, d); return fs.existsSync(p) ? fs.readdirSync(p).filter(f => f.endsWith(".gdlvl")).map(f => path.join(d, f)) : []; });
function check(level) {
  const w = GD.makeWorld([], level.header), v = GD.PHYS.SPEEDS[w.startSpeed != null ? w.startSpeed : 1].x * 60;
  return level.objects.filter(o => o.id === 901 && o.props && (o.props["141"] === "1" || o.props["142"] === "1") && o.x / v < 0.8 && !(o.props["62"] === "1") && !(o.props["11"] === "1"))
    .map(o => ({ x: Math.round(o.x), t: +(Math.max(0, o.x) / v).toFixed(2), group: o.props["51"] }));
}
if (require.main === module) {
  let bad = 0;
  for (const f of files) {
    let R; try { R = readGdlvl(path.resolve(ROOT, f)); } catch (e) { continue; }
    const c = check(R.level);
    if (c.length) { bad++; console.log(`${path.basename(f)}: ${c.length} camera lock(s) before 0.8 s: ${c.slice(0, 5).map(q => `x ${q.x} (${q.t} s, group ${q.group})`).join(", ")}`); }
  }
  console.log(bad ? `${bad} level(s) lock to the camera too early (off screen on the first attempt)` : "no early camera locks");
  process.exit(bad ? 1 : 0);
}
module.exports = { check };
