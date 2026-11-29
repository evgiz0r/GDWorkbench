// node tests/decoanim.js -- the animated-deco motion score keeps Evgeni's round-1 order (knowledge/deco_taste/anim_ratings.json):
// breathe strong (4/5) > sweep (4/5) > breathe soft ("a bit too soft") > runner + breathe (2/5), on the clips' measured motion
"use strict";
const assert = require("assert"), { motionScore } = require("../tools/decoanim.js");
const M = {   // motion features measured on the round-1 clips (tools/decotaste_feat.py --motion, 2026-11-29)
  strong: { change: 0.312, jerk: 0.871, moving: 0.078, empty: 0.1, pop: 0.457 },
  sweep: { change: 0.554, jerk: 0.5, moving: 0.256, empty: 0.6, pop: 0 },
  soft: { change: 0.073, jerk: 0.49, moving: 0.074, empty: 0.15, pop: 0 },
  runnerBreathe: { change: 0.359, jerk: 1.584, moving: 0.197, empty: 0.175, pop: 0.771 },
};
const s = Object.fromEntries(Object.entries(M).map(([k, m]) => [k, motionScore(m)]));
assert(s.strong > s.sweep && s.sweep > s.soft && s.soft > s.runnerBreathe, "order: " + JSON.stringify(s));
assert.strictEqual(motionScore({ change: 0, jerk: 0, moving: 0 }), 0);
console.log("ok decoanim", JSON.stringify(s));
