// node tests/towergen.js -- the tower climb generator (tools/towergen.js): a few towers per tier clear on their planned
// presses, every press is needed, no press dies, every floor is landed on, and the lab's route clears.
const T = require("../tools/towergen.js");
let fails = 0; const ok = (c, m) => { console.log((c ? "ok   " : "FAIL ") + m); if (!c) fails++; };
for (const [tier, F, climb] of [["easy", 3, "pad"], ["normal", 5, "mix"], ["hard", 5, "orb"]]) for (const seed of [1, 2]) {
  const z = T.gen({ floors: F, seed, tier, climb }), c = z.ok ? T.check(z) : { ok: false, flags: [z.why] };
  ok(c.ok, `${tier} ${F} floors ${climb} seed ${seed}: ${c.ok ? z.ticks.length + " presses, floors " + c.floorsSeen.join(",") : c.flags.join("; ")}`);
}
const z = T.gen({ floors: 5, seed: 3 }); ok(z.ok && z.map.length === z.rows && z.map.every(l => l.length === z.cols), "map is rows x cols");
const M = require("../tools/towerlab.js").make(); ok(M.r.done && !M.r.dead && M.stations.length === 5, `lab route clears, ${M.stations.length} floor stations`);
console.log(fails ? fails + " failed" : "all ok"); process.exit(fails ? 1 : 0);
