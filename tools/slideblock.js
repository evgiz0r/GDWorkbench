// node tools/slideblock.js <section type> <seed> [--cols 70] [--tier hard] [--speed 1x] [--gap 7] [--nograv]  -- one generated section: its lazy slides
//   (tools/slides.js, from the section's solve) and the spikes tools/typebuild.js blockSlide puts on them, round by round, until
//   none is left or the section no longer solves; prints the map at the end. typebuild does the same per seed in a build.
"use strict";
if (require.main === module) require("./heavy.js").claim();
const TB = require("./typebuild.js"), SG = require("./sectiongen.js"), LC = require("./layoutcheck.js");
const a = process.argv.slice(2), oi = (k, d) => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : d; }, [type, seed] = a.filter((x, i) => !x.startsWith("--") && !(["--cols", "--tier", "--speed", "--gap"].includes(a[i - 1])));
if (!type) { console.log(require("fs").readFileSync(__filename, "utf8").split("\n").filter(l => l.startsWith("//")).join("\n")); process.exit(1); }
let z = SG.make(type, Object.assign({ cols: +oi("--cols", 70), seed: +seed || 1, tier: oi("--tier", "hard"), beatCols: 4, speed: 1 }, a.includes("--gap") ? { gap: +oi("--gap") } : {}, a.includes("--nograv") ? { grav: false } : {}));
if (["ship", "wave"].includes(z.mode)) z.map = TB.closeBelow(z.map);
z.speedName = oi("--speed", "1x");
let c = LC.check(z);
const sk = c => (c.slides || []).map(q => `${q.input} skips ${q.skipped} (${(q.cells || []).length} off-route cells)`).join(", ") || "no slide";
console.log(`${type} seed ${seed}: ${c.ok ? c.presses + " presses, " + sk(c) : "does not solve: " + c.why}`);
for (let i = 0; i < 4 && c.ok && c.slides.length; i++) {
  const q = c.slides.slice().sort((x, y) => y.skipped - x.skipped)[0], m = TB.blockSlide(z.map, q);
  if (!m) { console.log("   no empty off-route cell to block"); break; }
  const z2 = Object.assign({}, z, { map: m }), c2 = LC.check(z2);
  console.log(`   round ${i + 1}: spike on the ${q.input} slide -> ${c2.ok ? c2.presses + " presses, " + sk(c2) : "no longer solves (" + c2.why + ")"}`);
  if (!c2.ok) break; z = z2; c = c2;
}
console.log(z.map.join("\n"));
