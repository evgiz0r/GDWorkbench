// node tests/orbskip.js -- every orb a generator PLANS is needed (Evgeni 2026-12-02: "need to always check you cant skip the
// intended orbs"): each orb taken out of the map, the free solver (no planned presses) must fail. Ball blue-orb hops so far.
"use strict";
const assert = require("assert"), SG = require("../tools/sectiongen.js"), LC = require("../tools/layoutcheck.js");
const quiet = f => { const log = console.log; console.log = () => {}; try { return f(); } finally { console.log = log; } };
let orbs = 0, needed = 0;
for (const tier of ["hard", "insane"]) for (let seed = 1; seed <= 8; seed++) {
  const q = SG.make("ball", { cols: 96, seed, tier, orbHops: 0.6 });
  assert.ok(quiet(() => LC.planCheck(Object.assign({ key: "ball" }, q))).ok, `ball ${tier} ${seed}: plan dies`);
  q.map.forEach((l, i) => [...l].forEach((ch, j) => { if (ch !== "B") return; orbs++;
    const m = q.map.slice(); m[i] = l.slice(0, j) + "." + l.slice(j + 1);
    const s = quiet(() => LC.check(Object.assign({ key: "ball" }, q, { map: m, presses: null, ticks: null, planRoute: false, noNatural: true, baseEvents: null })));
    if (!s.ok) needed++; else console.log(`skippable: ball ${tier} seed ${seed} col ${j}`); })); }
assert.ok(orbs > 0, "no orb hops made"); assert.strictEqual(needed, orbs, `${orbs - needed} of ${orbs} orbs can be skipped`);
console.log("orbskip ok", { orbs, needed });
