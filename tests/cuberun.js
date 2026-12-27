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
const killers = L.objects.filter(o => [1, 8, 39].includes(+o.id)); assert(killers.length > 500 && killers.every(o => (o.props || {})[135] !== "1"), "a hidden block or spike");
console.log(`ok: ${secs.toFixed(1)} s, ${v.wins.length} inputs, tightest ${Math.round(Math.min(...v.wins.map(q => q.ms)))} ms`);
