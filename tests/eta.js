// tools/eta.js: estimates only from measured rows, scaled by length, "not measured" otherwise. node tests/eta.js
const assert = require("assert"), E = require("../tools/eta.js");
const rows = [
  { label: "a", levelSecs: 50, cold: true, stages: { layout: 300, make: 120, fixes: 60, checks: 30 } },
  { label: "b", levelSecs: 200, cold: true, stages: { layout: 2000, make: 480 } },
  { label: "w", levelSecs: 50, cold: false, stages: { layout: 6, make: 17, fixes: 17, checks: 37 } },
  { label: "p", stages: { preview: 30 } }];
let r = E.estimate({ secs: 50 }, rows), st = id => r.stages.find(s => s.id === id);
assert.strictEqual(st("layout").secs, 300, "same length: the measured value");
assert.strictEqual(st("preview").secs, 30, "preview is fixed");
assert(!r.stages.some(s => s.id === "chunkdeco"), "no chunk look, no dressing step");
r = E.estimate({ secs: 100 }, rows);
assert(st("layout").secs > 600 && st("layout").secs < 1000, "between: both scaled " + st("layout").secs);
r = E.estimate({ secs: 200, look: "chunk" }, rows);
assert.strictEqual(st("layout").secs, 2000); assert.strictEqual(st("chunkdeco").secs, null); assert(r.missing.includes("chunkdeco"));
assert(/not measured/.test(st("chunkdeco").basis));
r = E.estimate({ secs: 50, cold: false, preview: false }, rows);
assert.strictEqual(r.secs, 77, "warm rebuild sums its stages");
// modes count once two sections of each are measured
const mrows = rows.concat([{ label: "m", levelSecs: 50, cold: true, stages: {}, secTimes: [{ mode: "ship", ms: 4000 }, { mode: "ship", ms: 4000 }, { mode: "cube", ms: 1000 }, { mode: "cube", ms: 1000 }] }]);
r = E.estimate({ secs: 50, modes: ["ship"] }, mrows); assert(st("layout").secs > 300 && /x\d/.test(st("layout").basis));
r = E.estimate({ secs: 50, modes: ["swing"] }, mrows); assert.strictEqual(st("layout").secs, 300); assert(/not measured apart/.test(st("layout").basis));
// the committed rows: an intake record gives a number for every stage of a cold build
const I = require("../tools/intake.js"), fs = require("fs"), path = require("path");
if (fs.existsSync(path.join(__dirname, "..", "knowledge", "intake", "hellgate.json"))) {
  const e = I.eta(I.load("hellgate"), { secs: 46 }); assert(e.secs > 60, "hellgate intake estimate " + e.secs);
  assert(e.stages.filter(s => ["layout", "make", "fixes", "checks"].includes(s.id)).every(s => s.secs != null)); }
console.log("eta: ok");
