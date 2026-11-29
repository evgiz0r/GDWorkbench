// node tests/towergen.js -- the tower climb generator (tools/towergen.js): a few towers per tier clear on their planned
// presses, every press is needed, no press dies, every floor is landed on, and the lab's route clears.
const T = require("../tools/towergen.js");
let fails = 0; const ok = (c, m) => { console.log((c ? "ok   " : "FAIL ") + m); if (!c) fails++; };
for (const [tier, F, climb] of [["easy", 3, "pad"], ["normal", 5, "mix"], ["hard", 5, "orb"]]) for (const seed of [1, 2]) {
  const z = T.gen({ floors: F, seed, tier, climb }), c = z.ok ? T.check(z) : { ok: false, flags: [z.why] };
  ok(c.ok, `${tier} ${F} floors ${climb} seed ${seed}: ${c.ok ? z.ticks.length + " presses, floors " + c.floorsSeen.join(",") : c.flags.join("; ")}`);
}
const z = T.gen({ floors: 5, seed: 3 }); ok(z.ok && z.map.length === z.rows && z.map.every(l => l.length === z.cols), "map is rows x cols");
// the board's map form (letters T < >, offsets, presses in ticks) through the page's replay and layoutcheck's make.js build
{ const { GD } = require("../tools/io.js"), PR = require("../lib/planreplay.js"), SJ = require("../lib/scenejoin.js"), LC = require("../tools/layoutcheck.js");
  for (const seed of [1, 4]) { const t = T.gen({ floors: 5, seed, tier: "hard" }), a = PR.replay(t, { GD, SJ }), b = LC.planCheck(t);
    ok(a.ok && b.ok, `map form seed ${seed}: page replay ${a.ok ? "clears" : "dies " + a.why}, layoutcheck ${b.ok ? "clears" : "dies " + b.why}`); } }
const M = require("../tools/towerlab.js").make(); ok(M.r.done && !M.r.dead && M.stations.length === 5, `lab route clears, ${M.stations.length} floor stations`);
for (const seed of [1, 2, 3]) { const z = T.gen({ floors: 4, seed, tier: "hard", side: "same" }), c = z.ok ? T.check(z) : { ok: false, flags: [z.why] };
  ok(c.ok && z.side === "same", `same side seed ${seed}: ${c.ok ? z.ticks.length + " presses, floors " + c.floorsSeen.join(",") : c.flags.join("; ")}`); }
const S = require("../tools/towerlab.js").make({ side: "same" }); ok(S.r.done && !S.r.dead && S.stations.length === 4, `same-side lab clears, ${S.stations.length} floor stations`);
console.log(fails ? fails + " failed" : "all ok"); process.exit(fails ? 1 : 0);
