// node tests/afollow_full.js -- advanced follow 3016 in its stepped forms (lib/physics.js stepAfollow; PHYSICS.md "Triggers
//   modelled from the 2.2081 decompile", run 11): easing > 1, delay, max speed, max range, mode 1, and GDLM_AFFULL=0 = left out.
"use strict";
const assert = require("assert");
const { GD } = require("../tools/io.js");
function level(props) {   // a deco circle (group 5) at (600, 450), a 3016 at x 30 that makes it follow player 1
  const p = Object.entries(Object.assign({ 51: 5, 138: 1 }, props)).map(([k, v]) => k + "," + v).join(",");
  return "kA4,0;1,1764,2,600,3,450,57,5;1,3016,2,30,3,300," + p + ";1,1,2,3000,3,-15;";
}
function track(props) {
  const lv = GD.parseLevel(level(props)), w = GD.makeWorld(lv.objects, lv.header), r = GD.run(w, []);
  return r.path.slice(0, 400).map(s => { const q = GD.posedObjects(w, s).find(q => q.o.id === 1764), o = q ? q.o : { x: 600, y: 450 }; return { t: s.tick, x: o.x, y: o.y, px: s.x, py: s.y }; });
}
const fireAt = P => P.findIndex((q, i) => i > 0 && (q.x !== P[i - 1].x || q.y !== P[i - 1].y));
// easing 4: each tick a quarter of the way to the player
{ const P = track({ 361: 4 }), i = fireAt(P), a = P[i - 1], b = P[i];
  const gx = b.px - a.x, gy = b.py - a.y;   // the target the step aimed at is close to this tick's player
  assert(Math.abs((b.x - a.x) / gx - 0.25) < 0.02 && Math.abs((b.y - a.y) / gy - 0.25) < 0.02, "easing 4 moves a quarter of the gap a tick");
  const end = P[i + 120]; assert(Math.abs(end.y - end.py) < 2, "easing 4 has caught the player's y in 0.5 s"); }
// max speed 2: no step longer than 2
{ const P = track({ 298: 2 }), i = fireAt(P);
  for (let j = i; j < i + 50; j++) assert(Math.hypot(P[j].x - P[j - 1].x, P[j].y - P[j - 1].y) <= 2.0001, "max speed 2 caps each step"); }
// max range 50: the player is ~600 away, so it never moves
{ const P = track({ 308: 50 }); assert(fireAt(P) < 0, "out of range: no move"); }
// delay 0.5 s with no easing: on the player's position 120 ticks ago
{ const P = track({ 292: 0.5 }), i = fireAt(P); assert(i > 0, "delay: it moves");
  const j = i + 30, src = P.find(q => q.t === P[j].t - 120 - 1) || P.find(q => q.t === P[j].t - 120);
  assert(Math.abs(P[j].x - src.px) < 3 && Math.abs(P[j].y - src.py) < 3, "delay 0.5: on the player 120 ticks back"); }
// mode 1 (accelerate, no friction): speed grows tick by tick
{ const P = track({ 367: 1, 334: 100 }), i = fireAt(P), d = j => Math.hypot(P[j].x - P[j - 1].x, P[j].y - P[j - 1].y);
  assert(i > 0 && d(i + 20) > d(i + 2), "mode 1 accelerates"); }
// GDLM_AFFULL=0: the stepped forms are left out (the trigger does nothing)
process.env.GDLM_AFFULL = "0";
{ const P = track({ 361: 4 }); assert(fireAt(P) < 0, "GDLM_AFFULL=0 leaves it out"); }
delete process.env.GDLM_AFFULL;
console.log("afollow_full: ok");
