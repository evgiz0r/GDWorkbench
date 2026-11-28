// node tests/joints.js -- tools/joints.js finds the joints of a level (no render): holders meeting blocks, corners,
// decogeom issues capped at a third, cut to --max, sorted by x
"use strict";
const assert = require("assert"), path = require("path"), io = require("../tools/io.js"), J = require("../tools/joints.js");
const L = io.readGdlvl(path.join(__dirname, "..", "levels", "gdlm_holders.gdlvl"));
const P = J.points(L.level, 18), by = {};
for (const p of P) by[p.kind] = (by[p.kind] || 0) + 1;
assert(P.length > 0 && P.length <= 18, "joints within max: " + P.length);
assert(by.attach > 0, "the holders level has holders meeting blocks");
assert((by.issue || 0) <= 6, "issues capped at a third: " + by.issue);
for (let i = 1; i < P.length; i++) assert(P[i].x >= P[i - 1].x, "sorted by x");
assert(/col/.test(J.PROMPT("x", 2)) && /OVERALL/.test(J.PROMPT("x", 2)), "prompt asks per column");
console.log("joints ok:", JSON.stringify(by));
