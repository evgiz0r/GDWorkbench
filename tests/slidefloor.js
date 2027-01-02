// node tests/slidefloor.js -- tools/slidefloor.js: an upside-down wave sliding on GD's bare ground gets a real floor and a low roof, the route still clears; a flight that
// touches nothing is left alone. And tools/bandride.js sees a wave on the ground at all (10 units off it, not its box's 5: none was seen before 2027-01-02)
"use strict";
const assert = require("assert"), { GD } = require("../tools/io.js"), M = require("../tools/make.js"), SF = require("../tools/slidefloor.js"), BR = require("../tools/bandride.js"), RS = require("../tools/ratesections.js");
const header = { kA2: "1", kA4: "0" }, rows = [["wave portal", 6, 1, {}]]; for (let c = 60; c < 70; c++) rows.push(["block", c, 0], ["block", c, 12]);
const T = c => Math.round(c * 30 / (311.58 / 240)), up = [[9, "press"], [14, "release"], [36, "press"], [42, "release"], [46, "press"], [49, "release"], [51, "press"], [54, "release"], [57, "press"]].map(([c, type]) => ({ tick: T(c), type }));
const L0 = () => { const o = rows.flatMap(e => [].concat(M.toObj(e))), w = GD.makeWorld(o, header); return { objs: o, header, w, ev: up, run: GD.run(w, up) }; };
const L = L0(), R = BR.rides(L.w, L.run.path); assert(R.some(r => r.e === "ground" && r.mode === "wave" && r.i1 - r.i0 > 100), "a wave on the bare ground is seen");
if (L.run.done) { const spec = { objects: JSON.parse(JSON.stringify(rows)) }, r = SF.fix(spec, L); assert(r.done >= 1 && r.clears, r.lines.join("; ")); assert(spec.objects.some(e => e[0] === "block" && e[2] === 0 && e[1] < 36), "a floor is there"); assert(!SF.stretches(L.w, GD.run(L.w, r.events).path, 24).some(q => q.x0 > 450 && q.x0 < 1080), "the slide has its floor: " + r.lines.join("; ")); } else throw new Error("the test flight dies: " + L.run.why);
// how tight a part may be: Deadlocked's 20 ms passes at its step, a 5 ms wave in a medium demon does not, a tighter one costs more, and the line never rises with the rating
assert(RS.tightPen(20, 9) === 0 && RS.tightPen(5, 9) > RS.tightPen(6, 9) && RS.tightPen(6, 9) > 0); for (let s = 0.5; s < 12; s += 0.5) assert(RS.tightest(s) <= RS.tightest(s - 0.5) + 1e-9);
console.log("slidefloor ok");
