// node tests/santa.js -- GDLM 135 Santa's sleigh (tools/santa.js): the dressed level clears with the planned flight and plays the same as
// the bare one, nothing stands past its end, every deer follows his height a moment later through a one-object helper, in the viewer's pose
"use strict";
const assert = require("assert"), S = require("../tools/santa.js"), { GD } = require("../tools/io.js"); const { VFX } = require("../lib/vfx.js");
const L = S.fly(8), bare = GD.run(GD.makeWorld(L.objects, L.header), L.events), lv = S.dress(L), run = GD.run(GD.makeWorld(lv.objects, lv.header), L.events);
assert(bare.done && run.done, "clears"); for (let i = 0; i < bare.path.length - 1; i += 12) assert(Math.abs(bare.path[i].y - run.path[i].y) < 1e-6, "same flight at tick " + i);
assert(Math.max(...lv.objects.map(o => o.x)) <= L.xEnd - 14, "nothing past the end");
const count = new Map(); for (const o of lv.objects) for (const g of String(o.props[57] || "").split(".")) if (g) count.set(g, (count.get(g) || 0) + 1);
for (const o of lv.objects) if (o.id === 1814) assert.strictEqual(count.get(o.props[51]), 1, "GD moves each object of a 1814 group to one height: one object a group");
assert(Math.max(...[...count.keys()].map(Number)) <= 9999, "group ids");
// the drawn deer, as the viewer poses it, against his path a moment ago
const LK = (GD.LOOK || require("../lib/look.js").LOOK), look = LK.build ? LK.build(lv, run.path) : null, V = VFX.build(lv, run.path, look), fol = lv.objects.filter(o => o.id === 1347); assert.strictEqual(fol.length, 3);
for (const f of fol) { const w = +lv.objects.find(o => o.id === 1814 && o.props[51] === f.props[71]).props[91], at = t => VFX.groupOffset(V, +f.props[51], t)[1], y = t => run.path[Math.round(t * 240)].y; assert(w > 0.2);
  for (const [a, b] of [[3, 3.6], [4.1, 5], [5.5, 6.2]]) assert(Math.abs(at(b) - at(a) - (y(b - w) - y(a - w))) < 1.5, "a deer off his path at " + b + " s"); }
console.log("santa ok");
// the whole flight, town and chimney: clears, and an unsteady hand that takes over anywhere seldom dies
{ const T = require("../tools/santatown.js"), F = S.fly(T.END / S.V), w = GD.makeWorld(F.objects, F.header), r = GD.run(w, F.events); assert(r.done, "the town clears");
  const q = require("../lib/flyhand.js").rate(GD, w, r, { mode: "ship", events: F.events, a: 60, b: r.path.length - 240, trials: 6, every: 60, seed: 3 }); console.log("unsteady hand: " + (q.mean * 100).toFixed(1) + "% die, worst spot " + Math.round(q.worst * 100) + "% " + q.at.filter(e => e.v > 0).map(e => (e.t / 240).toFixed(1) + " s").join(" ")); assert(q.mean < 0.02 && q.worst < 0.4, "easy to fly"); }
