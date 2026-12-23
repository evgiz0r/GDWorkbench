// tools/dolltower.js -- GDLM 125 dollhouse tower: the whole doll house (TOWERS.md section B). 16 floors to Mainspring, three rooms a floor
// (another mode each) of which every attempt rolls one: 3^15 houses. Plan: tools/doll/plan.js, fold and roll: tools/doll/fold.js.
//   node tools/dolltower.js --check [n]     every room once and n rolled houses through the physics, bare
//   node tools/dolltower.js [--bare] [--fixed 0,1,2,...] [--out levels/lab/x.gdlvl]
"use strict";
if (require.main === module) require("./heavy.js").claim();
const fs = require("fs"), path = require("path"), { GD, writeGdlvl } = require("./io.js"), PL = require("./doll/plan.js"), FO = require("./doll/fold.js"), { tuckEnd } = require("./islandkit.js"), BP = require("../lib/beatplan.js");
const ROOT = path.resolve(__dirname, ".."), NAME = "GDLM 125 dollhouse tower", BASE = "gdlm_125_dollhouse_tower";

function play(plan, T, objects, header, picks) { const w = GD.makeWorld(objects, header), r = GD.run(GD.playWorld ? GD.playWorld(w) : w, FO.events(plan, picks)), e = r.path[r.path.length - 1], p = FO.pathOf(plan, picks); let worst = 0; for (let i = 0; i < Math.min(r.path.length, p.length); i += 5) worst = Math.max(worst, Math.abs(GD.worldXY(r.path[i])[1] - p[i].y));
  return { ok: !!r.done, picks: picks.join(""), worst: +worst.toFixed(2), beat: +((e.tick / PL.TPS - PL.T0) / PL.PERIOD).toFixed(2), at: GD.worldXY(e).map(Math.round), mode: e.mode, why: r.why, killer: r.killer }; }
function bare(plan, T, o) { const L = FO.level(plan, T, o), n = T.n - 1, last = T.path[T.path.length - 1]; L.objects.push(BP.O(1, T.x(last.x), T.floors[n].y0 - 200, BP.HIDE)); return L; }

if (require.main === module) {
  const arg = k => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; }, plan = PL.cached({ log: m => console.log(m) }), T = FO.tower(plan), rand = PL.rng(5);
  console.log("floors", T.floors.map(f => `${f.k}: ${Math.round(f.x0)}..${Math.round(f.x1)}`).join(", "));
  if (process.argv.includes("--check")) { const runs = [0, 1, 2].map(v => plan.floors.map((f, k) => (v + k) % Math.max(1, f.rooms.length))); for (let i = 0; i < +(arg("--check") || 0); i++) runs.push(plan.floors.map(f => Math.floor(rand() * Math.max(1, f.rooms.length))));
    for (const picks of runs) { const L = bare(plan, T, { fixed: picks }), t = Date.now(); console.log(JSON.stringify(play(plan, T, L.objects, L.header, picks)), ((Date.now() - t) / 1000).toFixed(1) + " s", L.objects.length); } process.exit(0); }
  const fixed = arg("--fixed") && arg("--fixed").split(",").map(Number), L = bare(plan, T, { fixed }), picks = fixed || FO.rolled(L.objects, plan), r = play(plan, T, L.objects, L.header, picks); console.log(JSON.stringify(r));
  const out = path.resolve(ROOT, arg("--out") || "levels/lab/" + BASE + ".gdlvl"), rec = GD.newRecord(NAME, "Made by evgiz0r. GitHub: evgiz0r GDWorkbench"); GD.setField(rec, "k45", "i", PL.SONG); writeGdlvl(out, rec, { header: L.header, objects: L.objects }); fs.writeFileSync(out.replace(/\.gdlvl$/, ".planned.json"), JSON.stringify({ events: FO.events(plan, picks) })); console.log("wrote", path.relative(ROOT, out), L.objects.length);
}
module.exports = { play, bare, NAME, BASE };
