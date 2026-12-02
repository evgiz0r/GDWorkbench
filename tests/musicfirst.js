// node tests/musicfirst.js -- "music first" (tools/musicfirst.js) and the mark snap (tools/songplan.js MARK_SNAP), Evgeni 2026-12-02
"use strict";
const assert = require("assert"), path = require("path");
const MF = require("../tools/musicfirst.js"), SP = require("../tools/songplan.js");
// ThroughHell v5.19: the ball portal 1.17 s after the song's entry at 14.76 s
const r = MF.check(path.join(__dirname, "..", "levels", "gdlm_44_hellgate_short_s_a_new_world_every_2_bars.gdlvl"));
assert(r.late.some(q => Math.abs(q.hit + 1.101 - 14.76) < 0.05 && q.by > 1000), "v5.19's late ball portal: " + JSON.stringify(r.late));
// the hand mark 16 s moves onto the measured entry 14.76 s; off with markSnap 0
const cutsOf = o => (SP.plan("343707", Object.assign({ to: 46, marks: [16, 28, 41], marksOnly: true, exactEnd: true }, o)).sections).map(s => +s.t0.toFixed(2));
assert(cutsOf({}).some(t => Math.abs(t - 14.76) < 0.1), "snapped: " + cutsOf({}));
assert(cutsOf({ markSnap: 0 }).some(t => Math.abs(t - 16) < 0.1), "unsnapped: " + cutsOf({ markSnap: 0 }));
console.log("musicfirst: ok");
