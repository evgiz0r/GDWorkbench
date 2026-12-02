// node tests/orbskip.js -- every orb a generator PLANS is needed (Evgeni 2026-12-02: "need to always check you cant skip the
// intended orbs"): each orb taken out of the map, the free solver (no planned presses) must fail. Ball blue-orb hops, spider
// yellow (jump over a pit) and blue (flip in a fall) orb taps.
"use strict";
const assert = require("assert"), SG = require("../tools/sectiongen.js"), LC = require("../tools/layoutcheck.js");
const quiet = f => { const log = console.log; console.log = () => {}; try { return f(); } finally { console.log = log; } };
let orbs = 0, needed = 0;
for (const [key, extra] of [["ball", { orbHops: 0.6 }], ["my-mwz7nxue", { orbTaps: 0.35 }]]) for (const tier of ["hard", "insane"]) for (let seed = 1; seed <= 6; seed++) {
  const q = SG.make(key, Object.assign({ cols: 96, seed, tier }, extra));
  assert.ok(quiet(() => LC.planCheck(Object.assign({ key }, q))).ok, `${key} ${tier} ${seed}: plan dies`);
  q.map.forEach((l, i) => [...l].forEach((ch, j) => { if (ch !== "B" && ch !== "Y") return; orbs++;
    const m = q.map.slice(); m[i] = l.slice(0, j) + "." + l.slice(j + 1);
    const s = quiet(() => LC.check(Object.assign({ key }, q, { map: m, presses: null, ticks: null, planRoute: false, noNatural: true, baseEvents: null })));
    if (!s.ok) needed++; else console.log(`skippable: ${key} ${tier} seed ${seed} ${ch} col ${j}`); })); }
assert.ok(orbs > 0, "no orb hops made"); assert.strictEqual(needed, orbs, `${orbs - needed} of ${orbs} orbs can be skipped`);
console.log("orbskip ok", { orbs, needed });
