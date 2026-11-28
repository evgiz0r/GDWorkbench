// node tools/genslides.js [type,type] [noforce] [--tier T] [--cols N] [--seeds K] [--solve] -- ship / wave pieces: from every
// 6th column, the plan then the button held (or let go) to the end; counts the runs that get more than 8 columns on (a slide
// skipping gameplay; Evgeni 2026-11-28). --solve also solves each piece (layoutcheck) and sums the lazy slides tools/slides.js
// finds on that route (what typebuild scores seeds by and the level's judge reports). One line per piece as it finishes.
const R = require("path").join(__dirname, "..") + "/";
const SG = require(R + "tools/sectiongen.js"), LC = require(R + "tools/layoutcheck.js"), log = console.log;
if (require.main === module) require("./heavy.js").claim();
const A = process.argv.slice(2), opt = (k, d) => A.includes(k) ? A[A.indexOf(k) + 1] : d, pos = A.filter((x, i) => !x.startsWith("--") && !(i && A[i - 1].startsWith("--") && A[i - 1] !== "--solve"));
const keys = (pos[0] || "fly,my-mwz1s7po").split(","), V = pos[1] !== "noforce", tier = opt("--tier", "normal"), cols = +opt("--cols", 40), seeds = +opt("--seeds", 6), solve = A.includes("--solve");
const quiet = f => { console.log = () => {}; try { return f(); } finally { console.log = log; } };
for (const key of keys) { let n = 0, bad = 0, worst = 0, lazy = 0, solved = 0;
  for (let seed = 1; seed <= seeds; seed++) { const z = quiet(() => SG.make(key, { cols, seed, tier, force: V ? undefined : false })); if (!z.presses) continue; const W = z.map[0].length; let pb = 0, pw = 0;
    for (let a = 2; a < W - 10; a += 6) for (const hold of [true, false]) { const ps = []; for (const p of z.presses) { const [p0, p1] = [].concat(p); if (p0 >= a) continue; ps.push(Array.isArray(p) ? [p0, hold ? (p1 >= a ? W + 2 : p1) : Math.min(p1, a)] : p); } if (hold && !(ps.length && Array.isArray(ps.at(-1)) && ps.at(-1)[1] > a)) ps.push([a, W + 2]);
      const c = quiet(() => LC.planCheck(Object.assign({ key }, z, { presses: ps }))); const got = c.ok ? W - a : c.dieCol - a; n++; if (got > 8) { bad++; pb++; worst = Math.max(worst, got); pw = Math.max(pw, got); } }
    let sl = ""; if (solve) { z.speedName = "1x"; const c = quiet(() => LC.check(z)); if (c.ok) { solved++; const k = (c.slides || []).reduce((s, q) => s + q.skipped, 0); lazy += k; sl = ` solve ${c.presses} presses, lazy slides skip ${k}`; } else sl = " no solve"; }
    log(`  ${key} seed ${seed}: ${z.presses.length} planned, ${pb} long slides, longest ${pw.toFixed(1)}${sl}`); }
  log(key, tier, cols + " cols", V ? "forced" : "plain", "slides over 8 cols:", bad, "/", n, "longest", worst.toFixed(1), solve ? `| solved ${solved}/${seeds}, lazy skipped presses ${lazy}` : ""); }
