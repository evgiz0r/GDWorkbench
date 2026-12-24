// node tests/seedsolve.js -- tools/seedsolve.js: a missing press is repaired; a wall nothing gets past ends fast as a dead join; a repair past its time limit is stuck
require("../tools/io.js");
const GD = require("../lib/physics.js"), { solveSeeded } = require("../tools/seedsolve.js");
let bad = 0; const ok = (c, m) => { console.log((c ? "ok   " : "FAIL ") + m); if (!c) bad++; };
const world = objs => GD.makeWorld(objs, {});
// one spike, no seed: one repair puts the jump in
let r = solveSeeded(world([{ id: 8, x: 615, y: 15 }, { id: 1, x: 1500, y: 15 }]), []);
ok(r.ok && r.events.length >= 1, `spike with no seed repaired (${r.repairs} repair(s))`);
// a full-height wall: no way, said as a likely dead join, in seconds
const wall = []; for (let y = 15; y < 900; y += 30) wall.push({ id: 1, x: 615, y });
const t = Date.now(); r = solveSeeded(world(wall.concat([{ id: 1, x: 2400, y: 15 }])), []);
ok(!r.ok && /dead join/.test(r.log.join(" ")), "wall: no local repair, flagged as a dead join");
ok(Date.now() - t < 20000, `wall gave up in ${((Date.now() - t) / 1000).toFixed(1)} s`);
// a repair past its time limit stops as stuck (PR 159), not a whole-level solve
r = solveSeeded(world([{ id: 8, x: 615, y: 15 }, { id: 1, x: 1500, y: 15 }]), [], { repairMs: 1, level: "test-seedsolve" });
ok(!r.ok && r.stuck && /STUCK/.test(r.log.join(" ")), "a repair over its time limit stops as stuck");
// g122: a flight's repair goes back onto the planned presses, not a sweep of the whole flight (GDLM 110's ship: one bad seed
// made the ship fly 21 presses where the plan has 17)
{ const io = require("../tools/io.js"), L = io.readGdlvl(__dirname + "/../levels/gdlm_110_hellgate_90.gdlvl"), w = GD.makeWorld(L.level.objects, L.level.header);
  const seeds = require("../specs/110_hellgate_90.json").seedPresses.map(q => Object.assign({}, q)), inS = seeds.filter(q => q.t >= 64.6 && q.t < 73.7);
  inS[3].t += 0.2; const r2 = solveSeeded(w, seeds, {}), n = r2.events.filter(e => e.type === "press" && e.tick / GD.PHYS.TPS >= 64.6 && e.tick / GD.PHYS.TPS < 74.7).length;
  // (the level's ship is a smooth corridor since v17: a 0.2 s shift leaves no way back at once, so a few presses round it
  // change; what must hold is that the plan's presses past the repair are kept -- g194 -- not swept on a 40-tick grid)
  const pr = r2.events.filter(e => e.type === "press").map(e => e.tick / GD.PHYS.TPS), kept = inS.slice(5).filter(q => pr.some(t => Math.abs(t - q.t) < 0.02)).length;
  ok(r2.ok && n <= inS.length + 3 && kept === inS.length - 5, `ship with one shifted seed: ${n} presses, plan ${inS.length}; ${kept} of the plan's last ${inS.length - 5} kept`); }
// g202: a flight whose whole plan came out a few ticks late (a join's drift) keeps every planned input, each shifted a few ticks,
// instead of short repair taps
{ const io = require("../tools/io.js"), B = process.env.SEEDTEST_LEVEL || __dirname + "/../levels/gdlm_110_hellgate_90.gdlvl", S = process.env.SEEDTEST_SPEC || __dirname + "/../specs/110_hellgate_90.json";
  const L = io.readGdlvl(B), w = GD.makeWorld(L.level.objects, L.level.header), seeds = require(S).seedPresses.map(q => Object.assign({}, q)), base = solveSeeded(w, seeds, {}), T = GD.PHYS.TPS;
  const P = GD.run(w, base.events).path, a = P.findIndex(s => s.mode === "ship") / T, b = P.findLastIndex(s => s.mode === "ship") / T, inn = e => e.tick / T > a + 0.3 && e.tick / T < b - 0.3;
  const late = base.events.map(e => inn(e) ? { ...e, tick: e.tick + 6 } : e), sd = []; for (const e of late) if (e.type === "press") { const up = late.find(q => q.type === "release" && q.tick > e.tick); sd.push({ t: e.tick / T, hold: ((up ? up.tick : e.tick + 6) - e.tick) / T }); }
  const plain = GD.run(w, late).done, r3 = solveSeeded(w, sd, {}), n0 = base.events.filter(inn).length, n1 = r3.events.filter(inn).length;
  ok(r3.ok && Math.abs(n1 - n0) <= 2, `a ship planned 25 ms late${plain ? " (clears as it is)" : ""}: ${n1} inputs, plan ${n0}`); }
// a level that turns its gameplay (2900, tests/rotated.js's made-up one: right, up, right again) with a spike after each stretch: the
// spots are found by the distance travelled, not world x (Dash's old route died 35 times and no repair started, 2026-12-24)
{ const objs = []; for (let x = 15; x < 1500; x += 30) objs.push({ id: 1, x, y: -15, props: {} });
  objs.push({ id: 1, x: 1500, y: 300, props: {} }, { id: 8, x: 195, y: 15, props: {} }, { id: 8, x: 1100, y: 15, props: {} },
    { id: 2900, x: 300, y: 15, rot: -90, props: { "166": "3", "167": "1", "169": "1", "583": "1", "171": "1", "173": "1" } },
    { id: 2900, x: 300, y: 600, props: { "166": "2", "167": "4", "169": "1", "583": "0", "170": "1", "171": "1", "173": "0" } });
  const w = GD.makeWorld(objs, "kA4,0"), r4 = solveSeeded(w, [], {}), q = GD.run(w, r4.events || []);
  ok(r4.ok && q.done && r4.repairs >= 2 && r4.repairs <= 6, `turned gameplay: a spike before and one after the turns, ${r4.repairs} repair(s)`); }
process.exit(bad ? 1 : 0);
