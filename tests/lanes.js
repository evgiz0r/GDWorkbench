// node tests/lanes.js -- tools/lanes.js: lanes at the same time, commands of a lane in order, every exit code and output kept
"use strict";
const assert = require("assert"), { lanes } = require("../tools/lanes.js");
const cmd = (label, ms, code) => ({ label, args: ["-e", `setTimeout(() => { console.log("${label} é", process.env.LANE_TEST || ""); console.error("e-${label}"); process.exit(${code}); }, ${ms})`] });
const t = Date.now(), r = lanes([[cmd("a", 900, 0)], [cmd("b", 400, 3), cmd("c", 400, 0)]], { env: { LANE_TEST: "x" } }), secs = (Date.now() - t) / 1000;
assert.deepStrictEqual(["a", "b", "c"].map(k => r[k].status), [0, 3, 0], "exit codes");
assert.ok(["a", "b", "c"].every(k => r[k].stdout.trim() === k + " é x" && r[k].stderr.trim() === "e-" + k), "outputs");
assert.ok(r.b.ms >= 380 && r.c.ms >= 380 && r.a.ms >= 880, "times");
assert.ok(secs * 1000 < r.a.ms + r.b.ms + r.c.ms, "side by side, not one after another");
console.log("lanes ok (" + secs.toFixed(1) + " s)");
