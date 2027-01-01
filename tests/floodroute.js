// node tests/floodroute.js : tools/floodroute.js carries a dead route on to the end of a small level, passes a trap where the high way dies later, and says why where nothing passes
"use strict";
const assert = require("assert"), { GD } = require("../tools/io.js"), { flood, floodOn } = require("../tools/floodroute.js");
const o = (id, x, y, props) => ({ id, x, y, rot: 0, flipX: false, flipY: false, props: props || {} }), world = l => GD.playWorld(GD.makeWorld(l, {}));
const spikes = xs => xs.map(x => o(8, x, 15)), end = o(1, 1800, 15 - 300);
{ const w = world([...spikes([400, 640, 670, 900, 1130, 1160, 1400]), end]), z = flood(GD, w, [], { from: 5, states: 200, grain: 4, secs: 20 });
  assert(z.done, "through seven spikes: " + z.why); assert(GD.run(w, z.events).done, "and the route it gives clears"); }
{ // a row of blocks up over the first spike ends in a wall of spikes: the way is along the floor
  const wall = []; for (let y = 105; y < 400; y += 30) wall.push(o(8, 1000, y)); const shelf = []; for (let x = 460; x < 990; x += 30) shelf.push(o(1, x, 75));
  const w = world([o(8, 400, 15), ...shelf, ...wall, end]), z = flood(GD, w, [], { from: 5, states: 200, grain: 4, secs: 20 }); assert(z.done, "the low way: " + z.why); }
{ const wall = []; for (let y = 15; y < 900; y += 30) wall.push(o(1, 700, y)); const said = [], w = world([...wall, end]), z = flood(GD, w, [], { from: 5, states: 60, grain: 4, secs: 20, onLine: s => said.push(s) });
  assert(!z.done && /@700/.test(z.why), "a wall stops it, named: " + z.why); assert(said.some(s => /again from/.test(s)), "it went back and tried finer"); }
{ // a roof over the way leads by a teleport down below and ends at a wall: the search goes back and takes the teleport
  const L = [o(8, 400, 15)]; for (let x = 460; x < 1500; x += 30) L.push(o(1, x, 75)); for (let y = 15; y < 900; y += 30) L.push(o(1, 1500, y));   // the wall over the whole height
  const w = world([...L, o(747, 700, 45, { 54: "1200" }), o(13, 760, 1245), end]), said = [], z = floodOn(GD, w, [], { from: 5, states: 200, grain: 4, secs: 20, onLine: s => said.push(s) });
  assert(said.some(s => /out of the level/.test(s)) || z.done, "it notices: " + said.slice(-2)); assert(z.path.some(s => s.y > 1100), "it takes the teleport"); }
{ // a must portal stays taken once it is far behind, where the sim has dropped it from its own list (it keeps the near ones past 8)
  const L = [o(12, 300, 15)]; for (let x = 420; x < 1500; x += 40) L.push(o(10, x, 15)); const w = world([...L, o(8, 1600, 15), end]), z = flood(GD, w, [], { from: 5, states: 100, grain: 4, secs: 20, must: [300] });
  assert(!GD.run(w, z.events).path.pop().used.some(i => w.items.find(b => b.i === i).o.x === 300), "the sim has dropped it"); assert(z.done, "a must taken long ago: " + z.why); }
{ // a search cut off by its time says so, with the ways it still had: no wall
  const w = world([o(8, 400, 15), ...Array.from({ length: 200 }, (_, i) => o(8, 1000 + 300 * i, 15)), end]), z = flood(GD, w, [], { from: 5, states: 400, grain: 1, secs: 0.05 }); assert(!z.done && z.late > 0 && /^OUT OF TIME/.test(z.why), "out of time: " + z.why); }
{ // tick by tick, a robot's long hold over a wide bed is not lost among the ways that tap (FLOOD_CALM=0: it is, from 60 to 120 states)
  const bed = n => Array.from({ length: n }, (_, i) => o(8, 500 + 30 * i, 15)), w = world([o(745, 200, 45), ...bed(4), end]), z = flood(GD, w, [], { from: 60, states: 90, grain: 1, secs: 25 }); assert(z.done, "a long hold: " + z.why); }
{ // a door that opens at a pickup up on a shelf: ways without it are dropped where it lies
  const L = [o(1, 520, 45), o(1, 550, 45), o(1, 580, 45), o(1614, 550, 75, { 79: "1", 80: "2" }), end], w = world(L), z = flood(GD, w, [], { from: 5, states: 200, grain: 4, secs: 20, itemMin: [{ item: 2, n: 1, x: 620 }] });
  assert(z.done && z.path.some(s => (s.it || {})[2] === 1), "takes the pickup: " + z.why); }
{ // --avoid: no way through the box, though nothing stands there for the simulation
  const box = [580, 620, 0, 40], w = world([end]), z = flood(GD, w, [], { from: 5, states: 200, grain: 4, secs: 20, avoid: [box] }), inBox = r => r.path.some(s => s.x > box[0] && s.x < box[1] && s.y < box[3]);
  assert(inBox(GD.run(w, [])), "idle, he runs through it"); assert(z.done && !inBox(GD.run(w, z.events)), "round the box: " + z.why); }
{ // tick by tick, ways that differ only in player 2's height or speed are different ways (Abyss of Darkness 49896559, 15725-15737; FLOOD_P2FINE=0: one way)
  const { wayKey } = require("../tools/floodroute.js"), s = GD.startState(world([end])), q = (y, vy) => ({ s: { ...s, used: [], p2: { y, vy, grav: 1, mode: "spider", used: [] } }, h: false });
  const same = (a, b, g) => wayKey(a, { g }) === wayKey(b, { g });
  assert(!same(q(270.0, 5), q(270.8, 5), 1), "his height"); assert(!same(q(270, 4.915), q(270, 5.173), 1), "his speed"); assert(same(q(270.0, 5), q(270.8, 5), 4), "coarse steps: still one"); }
{ // --grav: a way that leaves the blue orb out is dropped, though it lives on
  const w = world([o(84, 500, 45), ...Array.from({ length: 60 }, (_, i) => o(1, 300 + 30 * i, 255)), end]), at = r => r.path.find(s => s.x > 700).grav, z = flood(GD, w, [], { from: 5, states: 200, grain: 4, secs: 20, grav: [[700, -1]] });
  assert(at(GD.run(w, [])) === 1, "idle, he stays upright"); assert(z.done && at(GD.run(w, z.events)) === -1, "turned at 700: " + z.why); }
console.log("floodroute: ok");
