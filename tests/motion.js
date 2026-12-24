// Motion made visible (VIEWER.md "Motion: what the triggers move"): lib/vfx.js's flat event list, groupOffset, motionAt and
// describe, which the viewer's 🎬 motion overlay and trigger lane draw from. A small level built here, no files.
// Usage: node tests/motion.js
const assert = require("assert");
const LOOK = require("../lib/look.js").LOOK, VFX = require("../lib/vfx.js").VFX;
const o = (id, x, y, props) => ({ id, x, y, props: props || {} });
const level = { header: "", objects: [
  o(1, 600, 15, { 57: "5" }), o(1, 630, 15, { 57: "5" }),                // group 5: two blocks
  o(1, 900, 45, { 57: "6" }),                                            // group 6: one block, turned around group 7
  o(1, 960, 45, { 57: "7" }),
  o(211, 1200, 90, { 57: "8" }),                                         // group 8: faded, then switched off
  o(901, 300, 0, { 51: "5", 28: "90", 29: "-30", 10: "1", 30: "2", 85: "2" }),   // move 3 right, 1 down in 1 s, ease in
  o(1346, 450, 0, { 51: "6", 68: "90", 71: "7", 10: "0.5" }),
  o(1007, 450, 0, { 51: "8", 35: "0.3", 10: "0.5" }),
  o(1049, 900, 0, { 51: "8", 56: "0" }),
  o(901, 300, 0, { 51: "9", 58: "1", 10: "-1" }),                           // a parallax layer: rides with the player
]};
const path = []; for (let k = 0; k < 240 * 8; k++) path.push({ x: k * 2.6, y: 15 });
const fireAt = x => x / 2.6 / 240, tl = LOOK.timeline(level, fireAt), V = VFX.build(level, path, tl);
// one event per fire, sorted, each pointing at its trigger
assert.strictEqual(V.events.length, 5);
assert.deepStrictEqual(V.events.map(v => v.kind), ["move", "move", "rotate", "alpha", "toggle"]);
for (let i = 1; i < V.events.length; i++) assert(V.events[i].t >= V.events[i - 1].t);
for (const v of V.events) assert.strictEqual(level.objects[v.src].props[51], String(v.g));
// members: the objects of a group, never its triggers
assert.deepStrictEqual(VFX.members(V, 5), [0, 1]);
assert.deepStrictEqual(VFX.members(V, 8), [4]);
// groupOffset is what stateAt poses with, at every moment
const mv = V.events.find(v => v.g === 5);
for (const tt of [0, mv.t + 0.3, mv.t + 0.7, mv.t + 2]) {
  const st = VFX.stateAt(V, tt, LOOK.stateAt(tl, tt));
  assert.deepStrictEqual(VFX.groupOffset(V, 5, tt), st.offsets[5] || [0, 0]);
}
assert.deepStrictEqual(VFX.groupOffset(V, 5, mv.t + 5), [90, -30]);
// a ride is left out with noLock (it travels with the view, not through the level)
const ride = V.events.find(v => v.g === 9); assert(ride.e.lockX);
assert.deepStrictEqual(VFX.groupOffset(V, 9, ride.t + 2, true), [0, 0]);
assert(VFX.groupOffset(V, 9, ride.t + 2)[0] > 0);
// motionAt: running now, starting soon, ended a moment ago
const at = VFX.motionAt(V, mv.t + 0.85, 0, 0).map(v => v.g);
assert(at.includes(5) && !at.includes(8));
assert(VFX.motionAt(V, mv.t - 0.2, 0.25, 0).some(v => v.g === 5));
assert(!VFX.motionAt(V, mv.t + 1.6, 0, 0.5).some(v => v.g === 5));
assert(VFX.motionAt(V, mv.t + 1.4, 0, 0.5).some(v => v.g === 5));
// one line per event, in words
const say = g => VFX.describe(V.events.find(v => v.g === g && v.kind !== "toggle"));
assert.strictEqual(say(5), "move group 5 by 3 right and 1 down blocks in 1 s, ease in");
assert.strictEqual(say(6), "turn group 6 90° clockwise around group 7 in 0.5 s");
assert.strictEqual(say(8), "fade group 8 to 30% in 0.5 s");
assert.strictEqual(VFX.describe(V.events.find(v => v.kind === "toggle")), "switch group 8 off");
assert(/rides with the player/.test(say(9)));
// a run that goes back over the same x: a touch trigger fires when the player's box comes onto it, at each visit's own height
{ const P = []; for (let k = 0; k < 480; k++) P.push({ x: (k % 240) * 2, y: k < 240 ? 15 : 315, mode: "cube", grav: 1 });
  const obj = (id, x, y, props) => ({ id, x, y, props: { 11: "1", ...props } });
  const W = VFX.build({ objects: [obj(1049, 200, 300, { 51: "3", 56: "0" }), obj(1049, 200, 0, { 51: "4", 56: "0" })] }, P, null);
  assert(W.toggle[4][0].t < 1, "the low one on the first visit"); assert(W.toggle[3][0].t > 1, "the high one only on the second"); }
console.log("motion: ok (" + V.events.length + " events)");
