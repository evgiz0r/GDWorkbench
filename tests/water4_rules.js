// node tests/water4_rules.js -- the three rules Water #4's start taught (2026-12-13, ladder starts lab probe log; PHYSICS.md
//   "Water #4's start"): a blue pad on its side faces by its rotation's half (GDLM_PADSIDE), a pad at a 747's exit is met on
//   the teleport tick when GD's collision walk reaches it after the portal (GDLM_TPORDER), and a follow trigger carries its
//   followers along a leader turned by a rotate trigger (GDLM_FOLROT).
"use strict";
const assert = require("assert");
const { GD } = require("../tools/io.js");
const runOf = str => { const lv = GD.parseLevel(str), w = GD.makeWorld(lv.objects, lv.header); return { w, r: GD.run(w, []) }; };
// an upside-down cube (kA11 = 1) meets a blue pad turned 266 degrees: it flips back to normal gravity
{ const { r } = runOf("kA4,0,kA11,1;1,67,2,30,3,22,6,266;1,1,2,3000,3,-15;");
  const i = r.path.findIndex(s => s.grav === 1 && s.tick > 0);
  assert(i > 0 && r.path[i].vy < 0, "the sideways (266) blue pad flips the upside-down cube down"); }
// the same pad turned 86: its upright half, so an upside-down cube passes it unchanged
{ const { r } = runOf("kA4,0,kA11,1;1,67,2,30,3,22,6,86;1,1,2,3000,3,-15;");
  assert(!r.path.slice(0, 120).some(s => s.grav === 1 && s.tick > 0), "a pad turned 86 faces up: no flip for an upside-down cube"); }
// a 747 at x 31 sends the upside-down cube up 490; a blue pad turned 266 at its exit
const tpTick = r => r.path.findIndex((s, i) => i > 0 && s.y - r.path[i - 1].y > 300);
const flipTick = r => r.path.findIndex(s => s.grav === 1 && s.tick > 0);
{ // the pad after the portal in the level string: flipped on the teleport tick
  const { r } = runOf("kA4,0,kA11,1;1,747,2,31,3,45,54,490;1,67,2,23,3,535,6,266;1,1,2,3000,3,-15;");
  const t = tpTick(r); assert(t > 0, "teleported"); assert.strictEqual(flipTick(r), t, "a pad met after the portal flips on the teleport tick"); }
{ // the pad before the portal: a tick later (Deadlocked's case, 2026-12-12)
  const { r } = runOf("kA4,0,kA11,1;1,67,2,23,3,535,6,266;1,747,2,31,3,45,54,490;1,1,2,3000,3,-15;");
  const t = tpTick(r); assert.strictEqual(flipTick(r), t + 1, "a pad met before the portal waits a tick"); }
// follow 1347 of a leader turned 173 degrees about a centre: the follower moves with the leader
{ const str = "kA4,0;1,1764,2,420,3,240,57,10;1,1764,2,495,3,300,57,11;1,1764,2,420,3,261,57,12;" +
    "1,1346,2,15,3,300,51,10,71,11,10,5,68,173;1,1347,2,15,3,330,51,12,71,10,10,5;1,1,2,3000,3,-15;";
  const { w, r } = runOf(str), s = r.path[240], P = GD.posedObjects(w, s);
  const L = P.find(q => q.o.y !== undefined && Math.abs(q.o.x - 420) > 1 && (q.o.y - 240) < 25 && (q.o.y - 240) > -100 && q.i === 0) || P.find(q => q.i === 0);
  const F = P.find(q => q.i === 2);
  assert(L && F, "both posed");
  assert(Math.abs((F.o.x - 420) - (L.o.x - 420)) < 0.01 && Math.abs((F.o.y - 261) - (L.o.y - 240)) < 0.01, "the follower moved as the turned leader");
  assert(Math.hypot(L.o.x - 420, L.o.y - 240) > 5, "the leader did turn"); }
console.log("water4_rules: ok");
