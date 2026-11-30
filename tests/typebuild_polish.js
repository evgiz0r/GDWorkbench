// node tests/typebuild_polish.js -- typebuild's seed polish (lazy-slide blockers + facing spikes) gives the same seeds and
// the same log whether run one check at a time (polishSeed) or as a batch in lockstep (polishMany, the --jobs path).
// A fake check stands in for tools/layoutcheck.js: slides shrink with each spike added, one seed stops solving.
"use strict";
process.env.GDLM_TYPEBUILD_CACHE = "off";   // fake checks must never reach the real check cache on disk
const assert = require("assert");
const TB = require("../tools/typebuild.js");
const spikes = map => map.join("").split("").filter(ch => ch === "v" || ch === "^").length;
const fake = z => { const n = spikes(z.map), bad = z.map.join("").includes("X") && n >= 2;
  if (bad) return { ok: false, why: "dies", dieCol: 3 };
  const left = Math.max(0, 6 - 3 * n);
  return { ok: true, presses: 5 + n, route: [], inputs: [[1, 2]], slides: left ? [{ input: "hold", skipped: left, cells: [[4 + n, 3], [5 + n, 3], [6 + n, 3]] }] : [] }; };
const map = (extra = "") => ["..........", "..........", "..........", ".........." + extra, "##########"].map(l => l.slice(0, 10));
const mk = (i, m) => ({ key: "fly", speedName: "1x", map: m, mode: "ship" });
const items = [mk(0, map()), mk(1, ["..........", "....X.....", "..........", "..........", "##########"]), mk(2, ["..........", "..........", "..........", "..........", "##.^##.###"])]
  .map((z, i) => ({ kk: i, z, seed: 100 + i }));
const log = console.log; let lines = [];
console.log = (...x) => lines.push(x.join(" "));
const one = items.map(it => { lines = []; const r = TB.polishSeed(it.z, fake, 7, it.seed); return { r, lines }; });
console.log = log;
let calls = 0;
const many = TB.polishMany(items, 7, 3, zs => { calls++; return zs.map(fake); });
for (let i = 0; i < items.length; i++) {
  const a = one[i], b = many[i].out;
  assert.deepStrictEqual(b.z.map, a.r.z.map, "seed " + i + " map");
  assert.strictEqual(b.lazy, a.r.lazy, "seed " + i + " lazy");
  assert.strictEqual(b.c.ok, a.r.c.ok, "seed " + i + " ok");
  assert.deepStrictEqual(b.lines, a.lines, "seed " + i + " log");
}
assert(calls <= 4, "rounds in lockstep: " + calls);
console.log("ok: polishMany = polishSeed on " + items.length + " seeds, " + calls + " check rounds; logs " + one.map(x => x.lines.length).join("/"));
