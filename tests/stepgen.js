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
// exact inputs: a script lands in a row, counts are hit exactly, a motif of [1,1] never repeats
{ const SG2 = require("../tools/sectiongen.js");
  const z = SG2.make("stepcube", { tier: "hard", seed: 2, cols: 120, segments: [
    { to: 0.5, tier: "hard", design: { script: ["jorb", "jorb"], menu: { chain: 0 } } },
    { to: 1, tier: "hard", design: { motif: [1, 1], grav: 0 } }] });
  const a = z.actions.filter(q => q.a !== "fall"), i = a.findIndex(q => q.a === "jorb");
  if (!z.planOk || i < 0 || a[i + 1].a !== "jorb") { console.error("script not in a row", z.planOk, a.map(q => q.a).join(" ")); process.exit(1); }
  const s1 = a.filter(q => q.seg === 1); if (s1.some((q, k) => k && q.a === s1[k - 1].a && q.a !== "portal" && q.a !== "jflip")) { console.error("motif [1,1] repeated", s1.map(q => q.a).join(" ")); process.exit(1); }
  if (!(z.asked || []).length) { console.error("no asked report"); process.exit(1); }
  console.log("stepgen exact ok"); }
// orb chains: "chain:YBG" = a jump, a yellow orb, a blue orb, a portal, then the landing (no landing between the links)
{ const SG2 = require("../tools/sectiongen.js");
  const z = SG2.make("stepcube", { tier: "hard", seed: 2, cols: 80, orbs: 0, design: { script: ["chain:YYY", "chain:YBG"] } });
  const ch = z.actions.filter(q => q.chain).map(q => q.chain);
  if (!z.planOk || ch.join() !== "YYY,YBG") { console.error("chains", z.planOk, ch); process.exit(1); }
  console.log("stepgen chain ok"); }
// orbs in the air: no orb at the standing height of the floor it left
{ const SG2 = require("../tools/sectiongen.js");
  const z = SG2.make("stepcube", { tier: "hard", seed: 4, cols: 120, orbs: 0, design: { menu: { jorb: 3, chain: 2 } } });
  const H = z.map.length, orbs = []; z.map.forEach((l, i) => [...l].forEach((ch, c) => { if (ch === "Y") orbs.push([c, H - 1 - i]); }));
  const tops = c => { const r = []; for (let y = 0; y < H - 1; y++) if (z.map[H - 1 - y][c] === "#" && z.map[H - 2 - y][c] === ".") r.push(y + 1); return r; };
  const bad = orbs.filter(([c, r]) => [c - 1, c, c + 1].some(cc => cc >= 0 && tops(cc).some(t => Math.abs(t - r) < 1)));
  if (!z.planOk || bad.length) { console.error("orb at floor height", z.planOk, JSON.stringify(bad)); process.exit(1); }
  console.log("stepgen air ok"); }
