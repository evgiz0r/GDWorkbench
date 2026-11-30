// node tests/faircache.js -- tools/fairness.js's switch cache gives the same measures as measuring them (SWITCH_CACHE):
// a generated section played as a small level (tools/layoutcheck.js specOf), analysed with the cache off, then on twice
// (the second all hits); the switches must be the same numbers every time. ~30 s.
require("../tools/heavy.js").claim();
const SG = require("../tools/sectiongen.js"), LC = require("../tools/layoutcheck.js"), { build } = require("../tools/make.js"), { GD } = require("../tools/io.js");
const FA = require("../tools/fairness.js");
let bad = 0;
for (const [t, tier, cols] of [["ball", "normal", 40], ["wave", "normal", 30]]) {
  const z = SG.make(t, { cols, seed: 4242, tier, beatCols: 10, speed: 1, window: false }); z.speedName = "1x";
  const log = console.log; console.log = () => {}; let level; try { level = build(LC.specOf(z).spec, "faircache", {}).level; } finally { console.log = log; }
  const w = () => GD.makeWorld(level.objects, level.header), r = GD.solveAny(w(), {});
  if (!r.ok) { console.log(`skip ${t}: no solve`); continue; }
  const run = () => JSON.stringify(FA.analyse(w(), r).switches);
  process.env.GDLM_FAIRCACHE = "off"; const plain = run(); delete process.env.GDLM_FAIRCACHE;
  const h0 = FA.SWITCH_CACHE.stats().hits, cold = run(), h1 = FA.SWITCH_CACHE.stats().hits, warm = run(), h2 = FA.SWITCH_CACHE.stats().hits;
  const n = JSON.parse(plain).length, ok = plain === cold && plain === warm && h2 - h1 === n && n > 0;
  if (!ok) { bad++; console.log(plain + "\n" + warm); }
  console.log(`${ok ? "ok  " : "BAD "} ${t}: ${n} switch(es), off = cold = warm, ${h2 - h1} from the cache on the second run (${h1 - h0} on the first)`);
}
process.exit(bad ? 1 : 0);
