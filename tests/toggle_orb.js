// node tests/toggle_orb.js -- GD's toggle orb (1594) in lib/physics.js: taken like an orb (a press while touching it), it
// moves nothing; it toggles group 51 off (56 = 0) or on, and switching on also SPAWNS the group's spawn-triggered triggers
// (GD 2.2081 decompile, GJBaseGameLayer::activateCustomRing / toggleGroupTriggered; found on Firework, the 2021 Top 1).
const GD = require("../lib/physics.js");
let fails = 0;
const ok = (c, m) => { console.log((c ? "ok   " : "FAIL ") + m); if (!c) fails++; };
const NONE = { press: false, held: false }, PRESS = { press: true, held: true };
// a wall of blocks (group 5) at x 600; a toggle orb at x 300 on the floor, aimed at a group
function run(orbProps, extra, pressAt) {
  const objs = [];
  for (let y = 15; y < 400; y += 30) objs.push({ id: 1, x: 600, y, props: { "57": "5" } });
  objs.push({ id: 1594, x: 300, y: 15, props: orbProps });
  objs.push({ id: 1, x: 1500, y: 600, props: {} });   // the level's end
  for (const o of extra || []) objs.push(o);
  const w = GD.makeWorld(objs, "kA4,0"), s = GD.startState(w);
  let vyAtOrb = null;
  for (let t = 0; t < 900 && !s.dead && !s.done; t++) {
    GD.step(w, s, t === pressAt ? PRESS : NONE);
    if (t === pressAt + 1) vyAtOrb = s.vy;
  }
  return { s, vyAtOrb };
}
// the tick the cube's box is on the orb (x 300): from 1x speed ~ 5.77 units a tick (2 steps per tick)... find it by stepping
function tickAt(x) { const w = GD.makeWorld([{ id: 1, x: 1500, y: 600, props: {} }], "kA4,0"), s = GD.startState(w);
  for (let t = 0; t < 900; t++) { GD.step(w, s, NONE); if (s.x >= x) return t; } return -1; }
const at = tickAt(300);
const off = { "51": "5", "56": "0" };
ok(run(off, [], -1).s.dead, "no press: the wall kills the cube");
const r1 = run(off, [], at);
ok(!r1.s.dead, `a press on the orb (tick ${at}) toggles the wall off and the cube gets through (${r1.s.dead ? "dies: " + r1.s.why : "lives"})`);
// the orb itself moves nothing; the press still makes the cube's ground jump (GD 2.2 clears m_stateRingJump after it)
ok(Math.abs(r1.vyAtOrb - run({}, [], at).vyAtOrb) < 1e-9, `the orb adds nothing to the press's own jump (vy ${r1.vyAtOrb})`);
ok(run(off, [], at - 60).s.dead, "a press far before the orb does nothing");
// activate (56 = 1) spawns: group 7 holds a spawn-triggered move that lifts the wall 20 blocks
const lift = { id: 901, x: 0, y: 900, props: { "51": "5", "29": "20", "10": "0", "57": "7", "62": "1" } };
ok(run({ "51": "7", "56": "1" }, [lift], -1).s.dead, "activate orb, no press: the wall stays");
const r2 = run({ "51": "7", "56": "1" }, [lift], at);
ok(!r2.s.dead, `activate orb, pressed: its group's spawn-triggered move lifts the wall (${r2.s.dead ? "dies: " + r2.s.why : "lives"})`);
// 504 = spawn only: spawns, no toggle
const r3 = run({ "51": "7", "504": "1" }, [lift], at);
ok(!r3.s.dead, `spawn-only orb, pressed: spawns the lift too (${r3.s.dead ? "dies: " + r3.s.why : "lives"})`);
console.log(fails ? fails + " FAILED" : "all ok");
process.exit(fails ? 1 : 0);
