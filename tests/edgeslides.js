// node tests/edgeslides.js -- a ball / spider piece has no edge ride past its own flips (GDLM 110 v25's spider, 47.5 s): the
// finished piece keeps its presses, still clears, and staying on the floor / roof skips fewer than 2 of them. ~25 s
"use strict";
const SG = require("../tools/sectiongen.js"), ok = (c, m) => { if (!c) { console.error("FAIL " + m); process.exitCode = 1; } else console.log("ok   " + m); };
const quiet = f => { const l = console.log; console.log = () => {}; try { return f(); } finally { console.log = l; } };
const lazy = r => (SG.slidesOfPlan(r) || []).reduce((a, q) => a + q.skipped, 0);
for (const [key, seed] of [["stepspider", 2], ["stepspider", 5]]) {
  const open = quiet(() => SG.make(key, { cols: 70, seed, tier: "harder", closeSlides: false })), r = quiet(() => SG.make(key, { cols: 70, seed, tier: "harder" }));
  ok(lazy(open) >= 2, `${key} ${seed}: without the pass ${lazy(open)} presses can be ridden past (the case is still a case)`);
  ok(lazy(r) === 0, `${key} ${seed}: with it ${lazy(r)}`);
  ok(r.planOk && r.presses.length === open.presses.length, `${key} ${seed}: still clears, ${r.presses.length} presses as before`);
}
