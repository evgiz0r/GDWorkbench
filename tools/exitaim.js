// node tools/exitaim.js [type ...] [--seeds N] [--exit R] [--cols C]
// Where generated pieces leave (their planned presses replayed, lib/planreplay.js), with and without sectiongen's o.exit aim:
// the out row per seed, how often it lands within a row of the aim. typebuild's MATCHED SEAMS aim the ship's way out at the
// next section's way in (EXIT_AIM); this checks that the aim moves it (PERF.md "One-section changes and matched seams").
if (require.main === module) require("./heavy.js").claim();
const SG = require("./sectiongen.js"), PR = require("../lib/planreplay.js"), { GD } = require("./io.js"), SJ = require("../lib/scenejoin.js");
const a = process.argv.slice(2), opt = k => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : null; };
const types = a.filter((x, i) => !x.startsWith("--") && !(a[i - 1] || "").startsWith("--")); if (!types.length) types.push("fly");
const N = +(opt("--seeds") || 12), cols = +(opt("--cols") || 60), aims = opt("--exit") ? [+opt("--exit")] : [2, 5, 7];
const outOf = z => { const r = PR.replay(Object.assign({}, z, { speedName: "1x" }), { GD, SJ }); const p = (r && r.ok && r.path && r.path.length ? r.path : z.path) || [];
  return { out: p.length ? Math.round(p[p.length - 1][1]) : null, dies: !!(r && r.ok === false) }; };
for (const t of types) for (const ex of [null, ...aims]) { const outs = [], died = [];
  for (let s = 1; s <= N; s++) { let z = null; try { z = SG.make(t, Object.assign({ cols, seed: s, tier: "normal", window: false }, ex != null ? { exit: ex } : {})); } catch (e) {}
    if (!z) { outs.push("x"); continue; } const o = outOf(z); outs.push(o.out); if (o.dies) died.push(s); }
  const hit = ex == null ? "" : `, within a row of ${ex}: ${outs.filter(o => typeof o === "number" && Math.abs(o - ex) <= 1).length}/${N}`;
  console.log(`${t} ${ex == null ? "no aim " : "exit " + ex}: out rows ${outs.join(" ")}${hit}${died.length ? `, plan dies on ${died.length}` : ""}`); }
