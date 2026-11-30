// node tests/modevariety.js -- typebuild's mode variety rule (Evgeni 2026-11-30: "cant have all cube need different modes
// between sections"): neighbours never share a mode family, cube at most half the sections, the opening stays cube.
const assert = require("assert"), { varietyFix } = require("../tools/typebuild.js");
const S = ms => ms.map((mode, i) => ({ i, mode, type: "x" }));
let a = S(["cube", "cube-ud", "robot", "cube"]); varietyFix(a);
assert.strictEqual(a[0].mode, "cube");
for (let i = 1; i < a.length; i++) assert.notStrictEqual(a[i].mode.replace("-ud", ""), a[i - 1].mode.replace("-ud", ""), JSON.stringify(a));
assert(a.filter(s => /^cube/.test(s.mode)).length <= 2, JSON.stringify(a));
let b = S(["cube", "ship", "ball", "wave"]); assert.deepStrictEqual(varietyFix(b), []);
let c = S(["cube", "cube", "cube", "cube", "cube", "cube"]); varietyFix(c, ["wave"]);
assert(c.every((s, i) => !i || s.mode !== c[i - 1].mode) && !c.some(s => s.mode === "wave") && c.filter(s => s.mode === "cube").length <= 3, JSON.stringify(c));
console.log("ok mode variety:", a.map(s => s.mode).join(" "), "|", c.map(s => s.mode).join(" "));
// the start ramp climbs to the floor the route enters on, not over the first tower (GDLM 99 v2)
{ const { rampRows } = require("../tools/typebuild.js"), assert = require("assert");
  const T = []; for (let r = 0; r < 9; r++) T.push({ t: "#", c: 0, r }); for (let r = 0; r < 3; r++) T.push({ t: "#", c: 1, r });
  assert.strictEqual(rampRows(T, [[-0.2, 2.8], [0.1, 2.9]]), 3); assert.strictEqual(rampRows(T, null), 9); console.log("ok start ramp to the route's floor"); }
