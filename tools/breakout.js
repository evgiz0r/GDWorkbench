// tools/breakout.js -- GDLM 137, the prison break (BREAKOUT.md). Plays: tools/breakout/plan.js; one level: level.js; looks: places.js, art.js; people: cast.js.
//   node tools/breakout.js                 levels/gdlm_137_breakout.gdlvl: a roll per attempt. Its .planned.json is the run for the roll the viewer gets
//   node tools/breakout.js --fixed 0101110 (one digit a split: J1-J5, vents 0-3, D1-D4) a copy with no roll, for looking and for a GD test play
//   node tools/breakout.js --check         every way clears, every wrong one kills (tools/breakout/level.js)
"use strict";
if (require.main === module) require("./heavy.js").claim();
const fs = require("fs"), path = require("path"), { GD, writeGdlvl, readGdlvl } = require("./io.js"), PL = require("./breakout/plan.js"), LEV = require("./breakout/level.js"), ART = require("./breakout/art.js"), ROOT = path.join(__dirname, "..");
const NAME = "GDLM 137 Breakout", BASE = "gdlm_137_breakout";
function write(o = {}) {
  const plan = PL.load(), L = LEV.level(plan, { fixed: o.hand }), A = o.bare ? { objects: L.objects, header: L.header, counts: {} } : ART.dress(plan, L, { hand: o.hand }), rec = GD.newRecord(NAME + (o.hand ? " " + o.hand.join("") : ""), "Made by evgiz0r. GitHub: evgiz0r GDWorkbench"), file = path.join(ROOT, o.hand ? "local/breakout" : "levels", BASE + (o.hand ? "_" + o.hand.join("") : "") + ".gdlvl");
  GD.setField(rec, "k45", "i", PL.SONG); writeGdlvl(file, rec, { header: A.header, objects: A.objects }); let hand = o.hand;
  if (!hand) hand = rolled(plan, file); const events = LEV.events(plan, hand); fs.writeFileSync(file.replace(/\.gdlvl$/, ".planned.json"), JSON.stringify({ events }) + "\n"); return { file, hand, counts: A.counts, events, plan };
}
// which ways a first attempt gets in the sim (a random trigger's pick goes by its place in the file): the doors that went up tell
function rolled(plan, file) { const F = GD.parseLevel(readGdlvl(file).levelStr), w = GD.playWorld(GD.makeWorld(F.objects, F.header)), hand = LEV.SPLITS.map(() => 0), endOf = id => LEV.tickOf(id === "V" ? PL.V.end : PL.J[id].m);
  for (let k = 0; k < hand.length; k++) { const n = PL.waysOf(LEV.SPLITS[k]); for (let v = 0; v < n; v++) { hand[k] = v; const T = endOf(LEV.SPLITS[k]); if (GD.run(w, LEV.events(plan, hand).filter(e => e.tick < T), { until: T }).path.length >= T - 2) break; if (v === n - 1) throw new Error("no way open at " + LEV.SPLITS[k]); } } return hand; }
module.exports = { write, NAME, BASE };
if (require.main === module) { const a = process.argv, i = a.indexOf("--fixed"), t = Date.now(), r = write({ hand: i > 0 ? [...a[i + 1]].map(Number) : null, bare: a.includes("--bare") }); console.log(path.relative(ROOT, r.file), "ways", r.hand.join(""), JSON.stringify(r.counts), (Date.now() - t) / 1000 + " s");
  const F = GD.parseLevel(readGdlvl(r.file).levelStr), p = LEV.pathOf(r.plan, r.hand), q = GD.run(GD.playWorld(GD.makeWorld(F.objects, F.header)), r.events, { until: p.length + 400 }), e = q.path[q.path.length - 1]; console.log(q.done ? "clears" : "DIES at beat " + LEV.beatOf(q.path.length).toFixed(1) + " " + Math.round(e.x) + "," + Math.round(e.y) + " " + e.mode); process.exitCode = q.done ? 0 : 1; }
