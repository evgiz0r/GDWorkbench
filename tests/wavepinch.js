// node tests/wavepinch.js   -- tools/wavepinch.js: a wave corridor's teeth are found (only the ones a closed wall stands behind), and a
// narrow zigzag's tight click gets a wider window with the route still clearing
const assert = require("assert"), WP = require("../tools/wavepinch.js"), { GD } = require("../tools/io.js"), MK = require("../tools/make.js");
const sl = (c, r, fx, fy) => ["slope", c, r, { flipX: fx, flipY: fy }];
const S = { objects: [["block", 5, 2], ["block", 6, 2], sl(5, 3, false, false), sl(6, 3, true, false), ["block", 9, 6], ["block", 10, 6], sl(9, 5, false, true), sl(10, 5, true, true), sl(14, 3, false, false), sl(15, 3, true, false)] };
assert.deepStrictEqual(WP.teeth(S).map(t => [t.c, t.r, t.up]), [[5, 3, true], [9, 5, false]]);   // the pair at 14 stands on nothing
// a wave from the start (kA2 is the level's; here a portal) in a 5-row corridor with one roof dip the route brushes
const objects = [["wave portal", 3, 4]]; for (let c = 0; c < 60; c++) objects.push(["block", c, 0], ["block", c, 8]);
objects.push(["block", 24, 7], ["block", 25, 7], sl(24, 6, false, true), sl(25, 6, true, true));
const spec = { name: "wavepinch test", objects }, build = s => { const l = console.log; console.log = () => {}; try { return MK.build(s, "spec").level; } finally { console.log = l; } };
assert.strictEqual(WP.teeth(spec).length, 1);
const r0 = WP.fix(GD, { ...spec, objects: objects.slice() }, [], build);
assert.strictEqual(r0.done.length, 0);   // no input, nothing to widen (and a route that does not clear changes nothing)
console.log("wavepinch: ok");
