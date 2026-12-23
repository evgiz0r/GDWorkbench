// tools/dolltower.js -- GDLM 125 dollhouse tower: the whole doll house (TOWERS.md section B). 16 floors to Mainspring, three rooms a floor
// (another mode each) of which every attempt rolls one: 3^15 houses. Plan: tools/doll/plan.js, fold and roll: tools/doll/fold.js.
//   node tools/dolltower.js --check [n]     every room once and n rolled houses through the physics, bare
//   node tools/dolltower.js [--bare] [--fixed 0,1,2,...] [--out levels/lab/x.gdlvl]     dressed by tools/doll/art.js; --bare = the play alone
"use strict";
if (require.main === module) require("./heavy.js").claim();
const fs = require("fs"), path = require("path"), { GD, writeGdlvl } = require("./io.js"), PL = require("./doll/plan.js"), FO = require("./doll/fold.js"), { tuckEnd } = require("./islandkit.js"), BP = require("../lib/beatplan.js");
const ROOT = path.resolve(__dirname, ".."), NAME = "GDLM 125 dollhouse tower", BASE = "gdlm_125_dollhouse_tower";

function play(plan, T, objects, header, picks) { const w = GD.makeWorld(objects, header), r = GD.run(GD.playWorld ? GD.playWorld(w) : w, FO.events(plan, picks)), e = r.path[r.path.length - 1], p = FO.pathOf(plan, picks); let worst = 0; for (let i = 0; i < Math.min(r.path.length, p.length); i += 5) worst = Math.max(worst, Math.abs(GD.worldXY(r.path[i])[1] - p[i].y));
  return { ok: !!r.done, picks: picks.join(""), worst: +worst.toFixed(2), beat: +((e.tick / PL.TPS - PL.T0) / PL.PERIOD).toFixed(2), at: GD.worldXY(e).map(Math.round), mode: e.mode, why: r.why, killer: r.killer }; }
const bare = (plan, T, o) => FO.level(plan, T, o);

// the folds measured in the physics: floor by floor the tower is set where the run really is after each turn
function folded(plan) {
  const f = path.join(ROOT, "specs/125_dollhouse_folds.json"), key = plan.floors.map(q => Math.round(q.seam ? q.seam.x || 0 : 0) + ":" + q.rooms.length).join(",") + "|" + Math.round(FO.pathOf(plan).length) + "|" + FO.SHIFT, old = fs.existsSync(f) && JSON.parse(fs.readFileSync(f, "utf8")); if (old && old.key === key) return FO.tower(plan, old.nudge);
  const nudge = plan.floors.map(() => 0), picks = nudge.map(() => 0), p = FO.pathOf(plan, picks);
  for (let k = 0; k < plan.floors.length; k++) for (let i = 0; i < 5; i++) { const T = FO.tower(plan, nudge), t = k ? T.tickOf(plan.floors[k].F.b0) + 40 : 60, L = bare(plan, T, { fixed: picks }), r = GD.run(GD.makeWorld(L.objects, L.header), FO.events(plan, picks), { until: t + 1 });
    if (!r.path[t]) { console.log("!! the folded run ends before floor " + k, JSON.stringify(nudge), JSON.stringify([r.path.length, t, r.why, r.killer, GD.worldXY(r.path[r.path.length - 1])])); break; }; const d = GD.worldXY(r.path[t])[0] - T.x(p[t].x, k); if (Math.abs(d) < (k ? 0.03 : 0.004)) break; nudge[k] += k ? d : -d; }
  nudge.forEach((v, k) => { nudge[k] = +v.toFixed(3); }); fs.writeFileSync(f, JSON.stringify({ key, nudge }) + "\n"); return FO.tower(plan, nudge);
}

if (require.main === module) {
  const arg = k => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; }, plan = PL.cached({ log: m => console.log(m) }), T = folded(plan), rand = PL.rng(5);
  console.log("floors", T.floors.map(f => `${f.k}: ${Math.round(f.x0)}..${Math.round(f.x1)}`).join(", "));
  if (process.argv.includes("--check")) { const runs = [0, 1, 2].map(v => plan.floors.map((f, k) => (v + k) % Math.max(1, f.rooms.length))); for (let i = 0; i < +(arg("--check") || 0); i++) runs.push(plan.floors.map(f => Math.floor(rand() * Math.max(1, f.rooms.length))));
    for (const picks of runs) { const L = bare(plan, T, { fixed: picks }), t = Date.now(); console.log(JSON.stringify(play(plan, T, L.objects, L.header, picks)), ((Date.now() - t) / 1000).toFixed(1) + " s", L.objects.length); } process.exit(0); }
  const fixed = arg("--fixed") && arg("--fixed").split(",").map(Number), L = bare(plan, T, { fixed }), picks = fixed || FO.rolled(L.objects, plan), r = play(plan, T, L.objects, L.header, picks); console.log(JSON.stringify(r));
  if (!r.ok) process.exitCode = 1;
  if (!process.argv.includes("--bare")) { const A = require("./doll/art.js").dress(plan, T, L), ch = new Set(), gr = new Set(); for (const q of A.objects) { for (const c of [q.color, q.props && q.props["21"], q.props && q.props["22"]]) if (c) ch.add(+c); if (q.props && q.props["57"]) for (const g of String(q.props["57"]).split(".")) gr.add(+g); }
    L.objects = A.objects; L.header = A.header; console.log("dressed", JSON.stringify(A.counts), "channels", ch.size, "max", Math.max(...ch), "groups", gr.size, "max", Math.max(...gr), "NaN", A.objects.filter(q => !(isFinite(q.x) && isFinite(q.y))).length); if (process.argv.includes("--rooms")) for (const q of A.stats) console.log(q.join(" "));
    if (process.argv.includes("--again")) console.log("dressed run", JSON.stringify(play(plan, T, L.objects, L.header, picks))); }
  const out = path.resolve(ROOT, arg("--out") || "levels/lab/" + BASE + ".gdlvl"), rec = GD.newRecord(NAME, "Made by evgiz0r. GitHub: evgiz0r GDWorkbench"); GD.setField(rec, "k45", "i", PL.SONG); writeGdlvl(out, rec, { header: L.header, objects: L.objects }); fs.writeFileSync(out.replace(/\.gdlvl$/, ".planned.json"), JSON.stringify({ events: FO.events(plan, picks) })); console.log("wrote", path.relative(ROOT, out), L.objects.length);
}
module.exports = { play, bare, folded, NAME, BASE };
