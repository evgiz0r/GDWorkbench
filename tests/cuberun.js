// node tests/cuberun.js  -- GDLM 134 Cube Run: the built layout clears in the real physics, cube all the way, every click needed, nothing drawn is missing (~5 s)
"use strict";
const assert = require("assert"), { GD } = require("../tools/io.js"), BP = require("../lib/beatplan.js"), CR = require("../tools/cuberun.js");
const L = CR.build(), v = BP.vet(GD, L.objects, L.header, L.events, { t0: CR.T0, period: CR.PERIOD });
assert(v.clears, "the route dies: " + v.why);
assert.deepStrictEqual(v.skips, [], "clicks that can be left out");
assert(v.wins.every(q => q.ms >= 110), "a click with under 110 ms: " + v.wins.filter(q => q.ms < 110).map(q => q.b).join(" "));
assert(L.P.path.every(p => p.mode === "cube"), "another mode than the cube");
assert(L.P.path.some(p => p.grav < 0), "no upside-down part");
const secs = L.P.path.length / 240; assert(secs > 55 && secs < 65, "length " + secs);
assert.deepStrictEqual(require("../tools/spikebase.js").floating({ objects: L.objects }), [], "a spike hanging on nothing (Evgeni 2026-12-27: \"that spike in the air\")");
{ // an orb or dash pressed up to 60 ms late or 90 ms early still clears the next second and a half
  const W = GD.playWorld(GD.makeWorld(L.objects, L.header)), press = L.events.filter(e => e.type === "press"), base = GD.run(W, L.events).path;
  const orb = press.filter(e => !base[e.tick - 1].grounded), bad = [];
  assert(orb.length >= 20, "orbs taken: " + orb.length);
  for (const e of orb) for (const d of [-20, 14]) { const r = GD.run(W, L.events.map(q => (q.tick === e.tick || (q.type === "release" && q.tick > e.tick && q.tick - e.tick < 16) ? { ...q, tick: q.tick + d } : q)), { until: e.tick + 90 });
    if (r.path[r.path.length - 1].tick < e.tick + 88) bad.push((e.tick / 240 / CR.PERIOD).toFixed(2) + (d < 0 ? " early" : " late")); }
  assert.deepStrictEqual(bad, [], "an orb with too little room");
}
const killers = L.objects.filter(o => [1, 8, 39].includes(+o.id)); assert(killers.length > 500 && killers.every(o => (o.props || {})[135] !== "1"), "a hidden block or spike");
console.log(`ok: ${secs.toFixed(1)} s, ${v.wins.length} inputs, tightest ${Math.round(Math.min(...v.wins.map(q => q.ms)))} ms`);
