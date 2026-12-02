// node tests/genfirst.js -- tools/genfirst.js scores pieces on typebuild's throw terms; the first-try fixes in sectiongen hold:
// a swing piece plans to its exit (no empty end), a robot comes in where it is asked (matched seam), the summary counts terms.
const GF = require("../tools/genfirst.js"), SG = require("../tools/sectiongen.js"), LC = require("../tools/layoutcheck.js"), assert = require("assert");
const quiet = f => { const l = console.log; console.log = () => {}; try { return f(); } finally { console.log = l; } };
const S = GF.summary([{ key: "a", mode: "cube", first: true, terms: {}, cps: 2 }, { key: "a", mode: "cube", first: false, terms: { "empty end": 0.3 }, cps: 1 }]);
assert.strictEqual(S[0].first, 0.5); assert.strictEqual(S[0].terms["empty end"], 0.5);
const r = GF.measure("my-mwz1890c", { tier: "hard", seed: 101, cols: 48, unforced: false });
assert.ok(r.ok, "swing piece clears its plan"); assert.ok(!r.terms["empty end"], "swing piece has an input in its last 0.5 s, tail " + r.tail);
for (const e of [4, 9]) { const z = quiet(() => SG.make("my-mwzejbmf", { cols: 40, seed: 101, tier: "hard", entry: e }));
  const c = quiet(() => LC.check(Object.assign({ key: "my-mwzejbmf", noNatural: true }, z))), q = c.route.find(p => p[0] >= 1);
  assert.ok(c.ok && Math.abs(Math.round(q[1]) - e) <= 1, `robot asked to come in at row ${e} comes in at ${q && Math.round(q[1])}`); }
console.log("ok: genfirst summary, swing plans to its exit, robot seam in");
