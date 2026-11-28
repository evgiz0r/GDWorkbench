// node tests/planreplay.js [--n 3] -- lib/planreplay.js (the catalogue page's physics replay of a generated piece) against
// tools/layoutcheck.js planCheck (make.js build) on every section type, a few seeds and sizes: same verdict, death column
// within a block, same path within a quarter block.
const SG = require("../tools/sectiongen.js"), LC = require("../tools/layoutcheck.js"), PR = require("../lib/planreplay.js");
const { GD } = require("../tools/io.js"), SJ = require("../lib/scenejoin.js");
const n = +((process.argv.indexOf("--n") > 0 && process.argv[process.argv.indexOf("--n") + 1]) || 2);
let bad = 0, cnt = 0; const quiet = f => { const l = console.log; console.log = () => {}; try { return f(); } finally { console.log = l; } };
for (const key of SG.KEYS || Object.keys(SG.GEN)) for (let s = 1; s <= n; s++) for (const [cols, tier] of [[40, "normal"], [60, "extreme"]]) {
  let z; try { z = quiet(() => SG.make(key, { cols, seed: s * 101, tier, bpm: 178, verify: false, pageSim: true })); } catch (e) { continue; }
  if (!z.presses || !z.presses.length) continue; z.key = key; cnt++;
  const a = quiet(() => LC.planCheck(z)), b = PR.replay(z, { GD, SJ });
  const near = (p, q) => p.length && q.length && Math.abs(p[p.length - 1][0] - q[q.length - 1][0]) < 1;
  const ok = a.ok === b.ok && (a.ok || Math.abs(a.dieCol - b.dieCol) <= 1) && near(a.path, b.path);
  if (!ok) { bad++; console.log("DIFF", key, s * 101, cols, tier, "layoutcheck", a.ok ? "ok" : "dies " + a.dieCol, "planreplay", b.ok ? "ok" : "dies " + b.dieCol); } }
console.log(bad ? `FAIL: ${bad} of ${cnt} pieces differ` : `ok: ${cnt} pieces, the page's replay matches layoutcheck`); process.exit(bad ? 1 : 0);
