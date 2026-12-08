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
console.log(bad ? `${bad} failed` : "stepgen ok"); process.exit(bad ? 1 : 0);
