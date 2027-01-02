// node tests/levelscheme.js -- the difficulty scheme of a cleared level (tools/levelscheme.js): sections in order, shares that make sense, never judged beside itself
"use strict";
const assert = require("assert"), T = require("../tools/levelscheme.js"), M = require("../knowledge/judge_ref.json"), L = T.load();
assert(L.length >= 60, "measured levels: " + L.length);
const dl = T.scheme(L.find(l => l.id === "main20"), M);
// what every player says of Deadlocked: its waves are the wall (14 s and 75 s)
assert(dl.places.slice(0, 2).every(p => p.mode === "wave"), JSON.stringify(dl.places));
for (const l of L.slice(0, 40)) { const s = T.scheme(l, M);
  for (let i = 1; i < s.sections.length; i++) assert(s.sections[i].from >= s.sections[i - 1].to - 0.01, s.name + ": sections overlap");
  assert(s.places.reduce((a, p) => a + p.share, 0) <= 102, s.name + ": over 100 % of deaths"); assert(s.hardest.step >= s.middle, s.name); }
// a section far over the rating is named as a detour, a level with no public rating never is
const fake = { ...L.find(l => l.id === "main20"), y: 1 }; assert(T.scheme(fake, M).detour.length > 3); assert(!T.scheme({ ...fake, y: null }, M).detour.length);
console.log("ok: level schemes");
