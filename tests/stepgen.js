// node tests/stepgen.js -- the click-by-click cube (tools/stepgen.js): pieces clear in the real physics at three tiers, every action
// is one of the menu's, easy has no gravity change, and the steps grow click by click
"use strict";
const SG = require("../tools/sectiongen.js"), { MENU } = require("../tools/stepgen.js");
let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log("FAIL", m); } };
ok(SG.GEN.stepcube, "stepcube registered through sectiongen");
for (const [tier, seed] of [["easy", 1], ["hard", 2], ["insane", 3]]) {
  const z = SG.make("stepcube", { tier, seed, cols: 56 });
  ok(z.planOk, `${tier} ${seed}: clears`);
  ok(z.actions.length >= 4, `${tier}: ${z.actions.length} actions`);
  ok(z.actions.every(q => q.a === "fall" || MENU[q.a]), `${tier}: known actions`);
  if (tier === "easy") ok(!z.actions.some(q => ["flip", "jflip", "portal"].includes(q.a)), "easy: no gravity change");
  ok(z.steps.length === z.actions.length && z.steps.every((s, i) => i === 0 || s.presses.length >= z.steps[i - 1].presses.length), `${tier}: steps grow`);
  console.log(`${tier}: ${z.presses.length} presses, ${z.actions.map(q => q.a).join(" ")}`);
}
console.log(bad ? `${bad} failed` : "stepgen ok"); if (bad) process.exit(1);
// designer knobs: a menu weight of 0 is never drawn; a plan's segments show in the actions
{ const SG2 = require("../tools/sectiongen.js"), S2 = require("../tools/stepgen.js");
  const z = SG2.make("stepcube", { tier: "hard", seed: 3, cols: 64, design: { menu: { jorb: 0, orb: 0 } } });
  if (z.actions.some(q => q.a === "jorb" || q.a === "orb")) { console.error("menu 0 drawn"); process.exit(1); }
  const y = SG2.make("stepcube", { tier: "hard", seed: 2, cols: 120, segments: S2.PLANS.long });
  if (!y.planOk || !y.segments || new Set(y.actions.map(q => q.seg)).size < 3) { console.error("segments", y.planOk, y.segments && y.segments.length); process.exit(1); }
  console.log("stepgen design ok"); }
