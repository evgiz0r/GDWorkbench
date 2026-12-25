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

{ // a speed portal far away over the level is a picture, no skip
  const near = world([o(202, 400, 15), o(1, 900, 615)]), ev = [{ tick: 255, type: "press" }, { tick: 260, type: "release" }], far = world([o(202, 400, 1500), o(1, 900, 1615)]);
  const p = GD.run(far, ev).path; assert.equal(skips(far, p, ev, new Set()), null, "far over it: no skip");
  const q = GD.run(near, []); assert.equal(skips(near, q.path, [], new Set()), null, "taken: no skip"); }
console.log("beamroute: ok");
