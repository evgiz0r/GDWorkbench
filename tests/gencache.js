// node tests/gencache.js -- the generator cache gives back exactly what the generator makes (tools/gencache.js)
// a cold call (generates and keeps), a warm call (from disk) and a plain SG.make must be the same value for every type tried
process.env.GDLM_HEAVY = "off";
const fs = require("fs"), path = require("path"), os = require("os");
const GC = require("../tools/gencache.js"), SG = require("../tools/sectiongen.js");
let bad = 0;
const cases = [["my-mwz1637w", "normal", 60, 1], ["ball", "normal", 60, 1], ["flappy", "hard", 60, 1], ["fly", "harder", 50, 1.24], ["wave", "normal", 50, 1]];
for (const [t, tier, cols, speed] of cases) {
  const o = () => ({ cols, seed: 9100 + cols, tier, beatCols: 10, speed, window: false });
  const plain = SG.make(t, o()), cold = GC.make(SG, t, o()), warm = GC.make(SG, t, o());
  const ok = GC.same(plain, cold) && GC.same(plain, warm) && JSON.stringify(plain) === JSON.stringify(warm) && JSON.stringify(cold) === JSON.stringify(warm);
  if (!ok) bad++;
  console.log(`${ok ? "ok  " : "BAD "} ${t}: plain = cold = warm`);
}
// a hit is a fresh copy: editing what one call returned does not change the next
{ const o = { cols: 40, seed: 77, tier: "normal", beatCols: 10, speed: 1, window: false };
  GC.make(SG, "ball", { ...o }); const a = GC.make(SG, "ball", { ...o }); a.map[0] = "edited"; const b = GC.make(SG, "ball", { ...o });
  const ok = b.map[0] !== "edited"; if (!ok) bad++; console.log(`${ok ? "ok  " : "BAD "} a hit is a copy`); }
if (!GC.stats.hit) { bad++; console.log("BAD  nothing was kept"); }
console.log(`gencache: ${GC.stats.hit} hits, ${GC.stats.miss} generated, code ${GC.codeKey()}`);
process.exit(bad ? 1 : 0);
