// node tests/turned_orb.js -- an orb turned off the grid is touched by two turned boxes, the orb's and the player's, both ways
// (lib/physics.js ORB_OBB). Points: the player's place, relative to a -45 degree dash orb, on the ticks round its touch in the
// full Hellgate's first GD run (2026-12-23, knowledge/labs/gdlm121_full_run1.txt); the rotation is the sim's.
const GD = require("../lib/physics.js");
let fails = 0;
const ok = (c, m) => { console.log((c ? "ok   " : "FAIL ") + m); if (!c) fails++; };
const world = rot => GD.makeWorld([{ id: 1704, x: 600, y: 300, rot, props: { "6": String(rot) } }, { id: 1, x: 1500, y: 600, props: {} }], "kA4,2");
const orbOf = w => w.items.find(b => b.kind === "orb");
const touch = (w, dx, dy, rot) => { const s = GD.startState(w); s.mode = "cube"; return GD.orbTouch(600 + dx, 300 + dy, rot, s, orbOf(w)); };
const turned = world(-45), flat = world(0);
ok(!touch(turned, -43.51, -4.34, 52.62), "two ticks before GD's touch: outside (the box around the orb had it inside)");
ok(!touch(turned, -41.89, -3.32, 54.31), "one tick before GD's touch: outside");
ok(touch(turned, -40.27, -2.34, 56.01), "on GD's tick: inside");
ok(touch(turned, 0, 0, 20), "on its centre: inside");
ok(touch(flat, -30, -30, 45) && !touch(flat, -34, 0, 45), "an upright orb keeps the plain box test, whatever the player's spin");
if (fails) { console.log(fails + " failed"); process.exit(1); }
