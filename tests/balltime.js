// node tests/balltime.js -- a timed ball at harder: tools/balltime.js's median window is tighter than the old ball's
// (sectiongen rollers `tight` 0) and every piece's plan still clears.
process.env.GDLM_HEAVY = "off";
const assert = require("assert"), BT = require("../tools/balltime.js");
const med = r => r.ms[r.ms.length >> 1];
const now = BT.windowsOf("ball", { tier: "harder", seeds: 3 }), old = BT.windowsOf("ball", { tier: "harder", seeds: 3, tight: 0 });
assert(now.pieces === 3, "every timed piece clears its plan (" + now.pieces + "/3)");
assert(med(now) < med(old) - 30, `harder ball median window ${med(now)} ms, the old ${med(old)} ms`);
console.log(`ok: harder ball median window ${med(old)} -> ${med(now)} ms`);
