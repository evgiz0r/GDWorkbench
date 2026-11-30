// node tools/storysafe.js specs/<story spec>.json  -- are a story fight level's no-gameplay transitions safe (Evgeni 2026-11-30:
//   "in transitions where no gameplay is done i shouldnt be able to die or skip anything")? Each stop (the family talking,
//   the ship hand-over) and the corridor back to the cube is played held all the way and tapped every 0.3 s: the level must
//   still clear. Stops before the ship are re-planned around the presses (tools/storyplan.js extra), later ones replay the
//   seeded route with the zone's presses swapped. STORYFIGHT.md "Safe transitions".
"use strict";
if (require.main === module) require("./heavy.js").claim();
const fs = require("fs"), { GD } = require("./io.js"), { build } = require("./make.js"), { plan } = require("./storyplan.js");
function check(spec) {
  const S = spec.story, out = [], log = console.log; console.log = () => {};
  let B; try { B = build(spec, "story"); } finally { console.log = log; }
  const w = GD.makeWorld(B.level.objects, B.level.header), base = [];
  for (const p of spec.seedPresses || []) { const t = Math.round(p.t * 240); base.push({ tick: t, type: "press" }, { tick: t + Math.max(1, Math.round(p.hold * 240)), type: "release" }); }
  const zones = S.stops.concat([[S.corridor[0], S.corridor[1] + 0.3]]);
  for (const [a, b] of zones) for (const how of ["hold", "taps"]) {
    const add = [];
    if (how === "hold") add.push({ tick: Math.round(a * 240) + 1, type: "press" }, { tick: Math.round(b * 240) - 1, type: "release" });
    else for (let t = a + 0.1; t < b - 0.1; t += 0.3) add.push({ tick: Math.round(t * 240), type: "press" }, { tick: Math.round(t * 240) + 12, type: "release" });
    let ok, why;
    if (b <= S.ship[0]) { const r = plan(spec, { extra: add }); ok = r.ok; why = r.why || (r.dieT != null ? "dies at " + r.dieT.toFixed(2) + " s" : ""); }
    else { const r = GD.run(w, base.filter(e => e.tick < a * 240 || e.tick > b * 240).concat(add).sort((x, y) => x.tick - y.tick));
      ok = r.done && !r.dead; why = ok ? "" : "dies at " + (r.end.tick / 240).toFixed(2) + " s"; }
    out.push({ zone: [a, +b.toFixed(2)], how, ok, why });
  }
  return out;
}
module.exports = { check };
if (require.main === module) {
  const r = check(JSON.parse(fs.readFileSync(process.argv[2], "utf8")));
  for (const q of r) console.log(`${q.ok ? "ok    " : "UNSAFE"} ${q.zone[0]}-${q.zone[1]} s ${q.how}${q.why ? ": " + q.why : ""}`);
  process.exit(r.every(q => q.ok) ? 0 : 1);
}
