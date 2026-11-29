// node tests/decoanim.js -- the animated-deco motion score keeps Evgeni's round-1 order (knowledge/deco_taste/anim_ratings.json):
// breathe strong (4/10) > sweep (4/10) > breathe soft ("a bit too soft") > runner + breathe (2/10), on the clips' measured motion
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
// the guide (tools/decoguide.js) tells a creator what to fix from his notes: popping, empty, too soft, two lead motions
const G = require("../tools/decoguide.js");
const say = (c, k) => G.advise(c)[k].map(l => l.principle);
assert(say({ fx: ["runner", "breathe"], m: M.runnerBreathe }, "fix").includes("nopop") || say({ fx: ["runner"], m: { ...M.runnerBreathe, pop: 0.9 } }, "fix").includes("nopop"));
assert(say({ fx: ["sweep"], m: M.sweep }, "fix").includes("full"));
assert(say({ fx: ["breathe"], m: M.soft }, "fix").includes("visible"));
assert(say({ fx: ["breathe2", "flow", "wave"], m: { change: 1.1, jerk: 0.7, empty: 0, pop: 0.2 } }, "fix").includes("lead"));
assert(say({ fx: ["breathe2"], m: M.strong }, "next").includes("match"));
// profiles: a person with no verdicts gets the rules-only judge
process.env.GDLM_DECO_PROFILE = "default";
assert(/rules only/.test(require("../tools/decotaste.js").load().note));
console.log("ok decoguide + profile");
// colour combinations (tools/palettecheck.js): the harmonised theme skies pass, a discordant pair is caught
const PC = require("../tools/palettecheck.js");
assert(PC.check([{ role: "bg", rgb: [40, 60, 120], w: 0.5 }, { role: "block", rgb: [120, 40, 110], w: 0.5 }]).issues.some(i => i.rule === "discord" || i.rule === "dominant"));
{ const T = require("../tools/designthemes.js"); for (const k of Object.keys(T.THEMES)) for (let i = 0; i < 3; i++) assert.deepStrictEqual(PC.check(PC.harmonSection(T.resolve(k), i)).issues, [], k + " " + i); }
console.log("ok palettecheck");
