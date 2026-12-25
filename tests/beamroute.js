// node tests/beamroute.js -- tools/beamroute.js on a small made-up level: from a route that dies at the first spike it finds the rest, and a
// portal far away over the way is no skip.
"use strict";
const assert = require("assert"), { GD } = require("../tools/io.js"), { beam, skips } = require("../tools/beamroute.js");
const o = (id, x, y, p, f) => Object.assign({ id, x, y, rot: 0, flipX: false, flipY: false, props: p || {} }, f);
const world = objs => GD.makeWorld(objs, {});

{ // three spikes, no press at all to start from
  const w = world([o(8, 400, 15), o(8, 800, 15), o(8, 1200, 15), o(1, 1600, 615)]);
  assert(GD.run(w, []).dead, "it dies with no press"); const { best } = beam(w, [], { secs: 20 });
  assert(best.done, "it clears: " + best.why); assert(best.events.filter(e => e.type === "press").length <= 4, "with few presses"); }

{ // the press that counts comes long before the death: off a high ledge with no jump he falls for more than 260 ticks (Happy Land, sky highway)
  const objs = [o(1, 3000, 2100), o(747, 100, 15, { 54: "1500" })]; for (let x = 45; x < 600; x += 30) objs.push(o(1, x, 1485)); for (let x = 705; x < 3000; x += 30) objs.push(o(1, x, 1485));
  for (let x = 600; x < 2600; x += 30) objs.push(o(8, x, 15));
  const w = world(objs), dead = GD.run(w, []);
  assert(dead.dead && dead.path[dead.path.length - 1].tick - dead.path.find(s => s.x > 615).tick > 260, "a long fall");
  const { best } = beam(w, [], { secs: 20 }); assert(best.done, "it finds the jump: " + best.why); }

{ // a speed portal far away over the level is a picture, no skip
  const near = world([o(202, 400, 15), o(1, 900, 615)]), ev = [{ tick: 255, type: "press" }, { tick: 260, type: "release" }], far = world([o(202, 400, 1500), o(1, 900, 1615)]);
  const p = GD.run(far, ev).path; assert.equal(skips(far, p, ev, new Set()), null, "far over it: no skip");
  const q = GD.run(near, []); assert.equal(skips(near, q.path, [], new Set()), null, "taken: no skip"); }

{ // a jump that is right though the run then goes past a portal: kept up to there, the next press takes the portal (LiniX Land, all night)
  const w = world([o(8, 400, 15), o(202, 1000, 115), o(8, 1500, 15), o(1, 1900, 615)]), ev = [{ tick: 260, type: "press" }, { tick: 265, type: "release" }];
  assert(skips(w, GD.run(w, ev).path, ev, new Set()), "run on, it passes under the portal");
  const { best } = beam(w, [], { secs: 20 }); assert(best.done, "it goes on through the portal: " + best.why); }
console.log("beamroute: ok");
