// node tests/closeways.js -- ways round the play are closed where the piece is made (tools/closeways.js): pieces that had one
// (seen 2026-12-24 with closeWays off) come out with none, their plan clearing, their presses untouched. ~25 s
"use strict";
const assert = require("assert"), SG = require("../tools/sectiongen.js"), CW = require("../tools/closeways.js"), LS = require("../tools/layoutstats.js");
const make0 = SG.make, quiet = f => { const l = console.log; console.log = () => {}; try { return f(); } finally { console.log = l; } };
const CASES = [["stepball", "hard", 2, "orb"], ["stepcube", "insane", 2, "orb"], ["stepspider", "insane", 2, "deadend"], ["steprobot", "insane", 1, "deadend"]];
let had = 0;
for (const [key, tier, seed, kind] of CASES) { const at = `${key} ${tier} ${seed}`, real = CW.closeWays; let raw = null;
  CW.closeWays = (k, z) => { if (z && z.planOk) raw = { k, map: z.map.slice(), presses: JSON.stringify(z.presses), before: CW.look(k, z, z.map) }; return real(k, z); };
  let z; try { z = quiet(() => LS.section(key, key.slice(4), tier, seed, { cols: 72 }).z); } finally { CW.closeWays = real; }
  assert(z && z.planOk && raw, at + ": no piece");
  const after = CW.look(key, z, z.map); assert(after, at + ": the plan does not clear");
  assert.strictEqual(after.list.length, 0, `${at}: still open: ${after.list.map(q => q.kind + " x " + q.x).join(", ")}`);
  assert.strictEqual(JSON.stringify(z.presses), raw.presses, at + ": the presses moved");
  // only hazards were added, on empty cells
  z.map.forEach((l, i) => [...l].forEach((c, j) => { const b = raw.map[i][j]; if (c !== b) assert(b === "." && /[\^vs]/.test(c) || /[\^vijmnoqs]/.test(c), `${at}: cell ${j},${i} ${b} -> ${c}`); }));
  if (raw.before && raw.before.list.some(q => q.kind === kind)) had++; }
// (a generator change may close one of the four by itself; when none has anything to close, the cases say nothing: pick new ones)
assert(had >= 1, "none of the cases had a way to close any more: choose others with node tools/closeways.js");
// off by option, and a piece of a flying mode is left alone
assert.strictEqual(make0, SG.make);
{ const z = quiet(() => SG.make("stepball", { cols: 60, seed: 1, tier: "hard", closeWays: false })); assert(!z.waysClosed && !z.waysLeft, "closeWays: false still ran"); }
{ const z = { mode: "ship", map: ["..."], presses: [1], planOk: true }; assert.strictEqual(CW.closeWays("smoothship", z), z); }
console.log("closeways ok:", CASES.length, "pieces,", had, "had a way round, 0 left");
