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
process.exit(bad ? 1 : 0);
