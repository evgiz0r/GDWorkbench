// node tools/loosejoin.js [type ...] [--seeds 4] [--below 100]   -- does the loose ("same corridor") rejoin in
// lib/difficulty.js easierRoute open up tight presses the exact rejoin cannot? Generated sections (tools/sectiongen.js,
// default flappy + ball: the UFO / ball cases of the main levels -- Electrodynamix's 83 ms UFO click) are solved, then
// easierRoute runs twice on the same route (opts.loose off / on, lenient as tools/tight.js). One line per section as it
// finishes, then a summary. No RobTop data: the mains themselves run through tools/tight.js --fix on the PC.
if (require.main === module) require("./heavy.js").claim();
const { GD } = require("./io.js");
const DF = require("../lib/difficulty.js"), PR = require("../lib/planreplay.js"), SJ = require("../lib/scenejoin.js");
const S = require("./sectiongen.js");
const args = process.argv.slice(2), opt = k => { const i = args.indexOf(k); return i >= 0 ? +args[i + 1] : null; };
const types = args.filter((a, i) => !a.startsWith("--") && !(i > 0 && args[i - 1].startsWith("--")));
const TYPES = types.length ? types : ["flappy", "ball"], SEEDS = opt("--seeds") || 4, BELOW = opt("--below") || 100;
const minMs = acts => acts.filter(a => a.type !== "release").reduce((m, a) => Math.min(m, a.ms), Infinity);
let n = 0, helped = 0, exactOnly = 0;
for (const type of TYPES) for (let seed = 1; seed <= SEEDS; seed++) {
  let z; try { z = S.GEN[type]({ cols: 60, seed, tier: "Normal" }); } catch (e) { console.log(`${type} ${seed}: gen failed ${e.message}`); continue; }
  const L = PR.level(z, SJ), w = GD.makeWorld(L.objects, GD.DEFAULT_HEADER), sol = GD.solveAny(w);
  if (!sol || !sol.ok) { console.log(`${type} ${seed}: no solve`); continue; }
  const acts = DF.measureWindows(w, sol.events), t0 = Date.now();
  const off = DF.easierRoute(w, sol.events, acts, { below: BELOW, lenient: true, loose: false });
  const t1 = Date.now(), on = DF.easierRoute(w, sol.events, acts, { below: BELOW, lenient: true, loose: true }), t2 = Date.now();
  n++; if (on.changed > off.changed) helped++; if (off.changed > on.changed) exactOnly++;
  console.log(`${type} ${seed}: tightest ${Math.round(minMs(acts))} ms | exact ${off.changed} fixes -> ${Math.round(minMs(off.acts))} ms (${t1 - t0} ms) | loose ${on.changed} -> ${Math.round(minMs(on.acts))} ms (${t2 - t1} ms)${(on.log || []).filter(l => /corridor/.test(l.why)).map(l => " | " + l.why).join("")}`);
  console.log(`   so far: ${n} sections, loose helped ${helped}, worse ${exactOnly}`);
}
