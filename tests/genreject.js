// node tests/genreject.js -- tools/genreject.js reads typebuild's seed lines and its jsonl the same way
const G = require("../tools/genreject.js"), assert = require("assert");
const log = ["   s3 seed 301: empty 0.10 s at its start, 0.90 s at its end", "   s3 seed 301: 2 spike(s) pointing into a platform -> taken out",
  "   s3 closecube seed 301: solves, 9 presses, Normal, tightest 120 ms", "   s4 fly seed 402: spike on the hold slide -> skips 0",
  "   s4 fly seed 402: no (spike at col 12)"].join("\n");
const rows = G.fromLog(log), T = G.tally(rows);
assert.deepStrictEqual(T.closecube.terms, { "empty ends": 1, "facing spikes": 1 });
assert.deepStrictEqual(T.fly.terms, { "slide blocked": 1, fail: 1 });
const J = G.tally([{ type: "wave", terms: [{ name: "lazy slide", v: 2 }] }, { type: "wave", terms: [] }]);
assert.strictEqual(J.wave.clean, 1); assert.strictEqual(J.wave.terms["lazy slide"], 1);
console.log("ok: log and jsonl tallies");
