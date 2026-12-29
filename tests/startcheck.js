// node tests/startcheck.js -- a level born on its floor by the spawn group passes; one that climbs a start ramp fails
"use strict";
const assert = require("assert"), { GD } = require("../tools/io.js"), SC = require("../tools/startcheck.js");
const floor = r => { const o = []; for (let c = 0; c < 30; c++) for (let k = 0; k < r; k++) o.push(`1,1,2,${c * 30 + 15},3,${k * 30 + 15}`); return o; };
const spawned = GD.parseLevel(GD.DEFAULT_HEADER.replace(/kA36,0/, "kA36,9990") + ";" + floor(3).concat("1,3801,2,15,3,105,57,9990,135,1").join(";") + ";");
let r = SC.check(spawned); assert.deepStrictEqual(r.issues, [], r.issues.join("; ")); assert.strictEqual(Math.round(r.y0), 105);
const ramp = []; for (let k = 0; k < 3; k++) { for (let j = 0; j < k; j++) ramp.push(`1,1,2,${(1 + k) * 30 + 15},3,${j * 30 + 15}`); ramp.push(`1,1338,2,${(1 + k) * 30 + 15},3,${k * 30 + 15}`); }
for (let c = 4; c < 30; c++) for (let k = 0; k < 3; k++) ramp.push(`1,1,2,${c * 30 + 15},3,${k * 30 + 15}`);
r = SC.check(GD.parseLevel(GD.DEFAULT_HEADER + ";" + ramp.join(";") + ";"));
assert.ok(r.issues.some(i => /^RAMP/.test(i)), "the ramp start is flagged: " + r.issues.join("; "));
// play blocks that only a trigger on the start line hides show in the first picture; hidden by key 135 they never do
const hid = q => GD.parseLevel(GD.DEFAULT_HEADER.replace(/kA36,0/, "kA36,9990") + ";" + floor(3).map(o => o + q).concat("1,3801,2,15,3,105,57,9990,135,1", "1,1007,2,3,3,600,51,10,10,0,35,0").join(";") + ";");
assert.ok(SC.check(hid(",57,10")).issues.some(i => /^PLAIN/.test(i))); assert.deepStrictEqual(SC.check(hid(",57,10,135,1")).issues, []);
console.log("startcheck ok");
