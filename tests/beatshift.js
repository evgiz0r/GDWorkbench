// node tests/beatshift.js   -- tools/beatshift.js: shifting columns moves everything after the cut and nothing before; clicks' phase
"use strict";
const assert = require("assert"), B = require("../tools/beatshift.js");
const mk = () => ({ objects: [["block", 3, 0], ["block", 5, 0, { dx: 2 }], ["block", 6, 0], ["ship portal", 9, 2]], sectionsInfo: [{ from: 0, to: 7 }, { from: 7, to: 20 }], structures: { sections: [{ from: 0 }, { from: 7 }] }, decochunk: { sections: [{ x0: 0, x1: 210 }] }, fx: [{ c0: 7, c1: 20 }] });
let s = mk(), seeds = [{ t: 0.2, hold: 0 }, { t: 1, hold: 0 }]; B.shiftFrom(s, seeds, 5, 2, 0.5, 0.19);
assert.deepStrictEqual(s.objects.map(o => o[1]).sort((a, b) => a - b), [3, 5, 6, 7, 8, 11]); assert.strictEqual(s.sectionsInfo[1].from, 9); assert.strictEqual(s.decochunk.sections[0].x1, 270); assert.strictEqual(s.fx[0].c1, 22);
assert.strictEqual(s.objects.filter(o => o[3] && o[3].dx === 2).length, 3, "the copied column keeps its nudges"); assert.strictEqual(seeds[0].t, 0.2); assert(Math.abs(seeds[1].t - 1.19) < 1e-9);
s = mk(); B.shiftFrom(s, [], 5, -1, 0.5, 0); assert.deepStrictEqual(s.objects.map(o => o[1]).sort((a, b) => a - b), [3, 5, 8]); assert.strictEqual(s.structures.sections[1].from, 6);
const P = 0.5, ev = [], path = []; for (let k = 0; k < 2400; k++) path.push({ x: k }); for (let k = 0; k < 8; k++) ev.push({ type: "press", tick: Math.round((k * 0.25 + 1 + 0.03) * 240) });
const ph = B.phase(ev, path, { from: 0, to: 99 }, P); assert(ph.r > 0.98 && Math.abs(ph.off - 0.03) < 0.004, JSON.stringify(ph));
console.log("beatshift: ok");
