// node tools/planroute.js [type ...] [--seeds N] [--tier T] [--cols C] [--solve]
// A generated piece checked as a typebuild candidate (plan as route, windows on the plan's own later inputs: z.noNatural),
// as the chosen seed (plan as route, full windows) and with --solve its planned presses as the route (layoutcheck "THE PLAN IS THE ROUTE") vs the solver +
// natural plan (GDLM_LC_PLAN=0's way): time, whether the plan cleared, presses, label, tightest window. PERF.md.
if (require.main === module) require("./heavy.js").claim();
const SG = require("./sectiongen.js"), LC = require("./layoutcheck.js");
const a = process.argv.slice(2), opt = k => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : null; };
const types = a.filter((x, i) => !x.startsWith("--") && !(a[i - 1] || "").startsWith("--")); if (!types.length) types.push("fly", "wave");
const N = +(opt("--seeds") || 3), tier = opt("--tier") || "normal", cols = +(opt("--cols") || 60);
const one = (z, plan, raw = false) => { const t = Date.now(), c = LC.check(Object.assign({}, z, { planRoute: plan, noNatural: raw })); return { c, s: (Date.now() - t) / 1000 }; };
const f = ({ c, s }) => `${s.toFixed(1)} s ${c.ok ? `${c.presses} presses, ${c.label}, tightest ${c.tight && c.tight[0] ? c.tight[0].ms + " ms" : "-"}` : "NO: " + c.why}${c.planned ? " (plan)" : ""}`;
for (const t of types) for (let s = 1; s <= N; s++) { const z = SG.make(t, { cols, seed: s, tier, window: false }); if (!z) { console.log(`${t} ${s}: no piece`); continue; }
  z.key = z.key || `${t}-${s}`; z.speedName = z.speedName || "1x";
  console.log(`${t} seed ${s}: candidate ${f(one(z, true, true))} | plan ${f(one(z, true))}${a.includes("--solve") ? " | solve " + f(one(z, false)) : ""}`); }
