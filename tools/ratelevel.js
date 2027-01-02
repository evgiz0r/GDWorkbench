// node tools/ratelevel.js <level.gdlvl | name of one in local/rated/ours> ... [--want "4 stars" | "medium demon"] [--chokes 3] [--again] [--json] [--keep]
//   -- what a player would rate a level of ours, where it kills and why, and with --want what is too much or too little for that rating.
//   The level is played on its planned route (tools/ratedscore.js `ours`), priced by the model fitted on rated levels (knowledge/rating_model.json,
//   tools/ratedfit.js; how far off it is on levels it did not see stands there as cvOff). Evgeni 2027-01-01: "if I say 4 star or 8 star or a medium demon".
//   Several levels at once: one table, easiest to hardest. Each is set beside our levels so far (knowledge/our_ratings.json): the one it plays most
//   like, and a warning when it is nearer to it than two rated levels of one rating are to each other (Evgeni the same day: "a bit reusing both in the
//   difficulty and the styling"). --keep = put it on that list, when a level is done. Exit 1 when --want is missed by more than a step.
const fs = require("fs"), path = require("path"), ROOT = path.join(__dirname, ".."), R = require("../lib/rating.js"), DIR = path.join(ROOT, "local", "rated", "ours");
const MODEL = () => JSON.parse(fs.readFileSync(path.join(ROOT, "knowledge", "rating_model.json"), "utf8"));
// a feature in words a player uses
const SAY = { steady: v => `${(10 ** -v).toFixed(0)} ms of hand spread allowed`, tight: v => `${(10 ** -v).toFixed(0)} ms for its tightest clicks`, cps: v => `${v.toFixed(1)} clicks a second`, cpsPeak: v => `${v.toFixed(1)} clicks a second at its busiest`,
  secs: v => `${(10 ** v).toFixed(0)} s long`, speed: v => `runs at ${v.toFixed(2)} of 1x`, room: v => `${(10 ** -v / 30).toFixed(1)} blocks of room in the air`, turns: v => `${(10 ** v - 1).toFixed(0)} changes of mode, speed or gravity a minute`, rests: v => `${v.toFixed(0)} pauses a minute`,
  choke: v => `${Math.round(v * 100)} % of its difficulty in one 5 s place` };
const pc = n => v => `${Math.round(v * 100)} % ${n}`; Object.assign(SAY, { flown: pc("flown"), wave: pc("wave clicks"), upside: pc("upside down"), dual: pc("two players"), mini: pc("mini"), stray: pc("of stray clicks kill"), fastAfter: pc("of clicks right after a change") });
function data(f, again) { const n = path.basename(f).replace(/\.(gdlvl|json)$/, ""), out = path.join(DIR, n + ".json"), src = /\.gdlvl$/.test(f) && fs.existsSync(f) ? f : null;
  // (measured before clicks that can be buffered, or moving pieces in the air, were: measure again)
  const old = () => { const d = JSON.parse(fs.readFileSync(out, "utf8")); return d.ok && (!d.buf || d.room !== 2); };
  if (!fs.existsSync(out) || again || src && old() || src && fs.statSync(src).mtimeMs > fs.statSync(out).mtimeMs) { if (!src) throw new Error("no such level: " + f); const { one } = require("./ratedscore.js"), ev = require("./planned.js").builtRoute(f); fs.mkdirSync(DIR, { recursive: true }); fs.writeFileSync(out, JSON.stringify(one(n, 60, f, ev))); }
  return { name: n, d: JSON.parse(fs.readFileSync(out, "utf8")) }; }
// what is outside the middle 60 % of levels of a rating, most telling first (by the model's weight and how far out)
function gaps(f, step, M) { const T = M.typical[R.STEPS[Math.round(step)]], o = []; M.keys.forEach((k, j) => { if (!SAY[k] || !T) return; const [lo, mid, hi] = T[k], v = f[k], out = v > hi ? v - hi : v < lo ? v - lo : 0; if (!out) return; o.push({ k, more: out > 0, far: Math.abs(out) / (M.sd[j] || 1), steps: M.w[j] * (v - mid) / M.sd[j], say: `${SAY[k](v)}, levels of this rating: ${SAY[k](mid)}` }); }); return o.sort((a, b) => b.far - a.far); }
// how alike two levels play: the mean distance of what a player feels in the hands, in spreads of the rated levels (M.sd)
const FEEL = ["steady", "cps", "cpsPeak", "speed", "turns", "rests", "flown", "wave", "upside", "mini"], OURS = path.join(ROOT, "knowledge", "our_ratings.json");
const ours = () => fs.existsSync(OURS) ? JSON.parse(fs.readFileSync(OURS, "utf8")).levels : {};
const apart = (a, b, M) => FEEL.reduce((t, k) => t + Math.min(2, Math.abs((a[k] || 0) - (b[k] || 0)) / (M.sd[M.keys.indexOf(k)] || 1)), 0) / FEEL.length;
const nearest = (q, M) => Object.entries(ours()).filter(([n]) => n !== q.name).map(([n, o]) => ({ n, d: apart(q.r.features, o.features, M), step: o.step })).sort((a, b) => a.d - b.d)[0];
function main() {
  const arg = (k, d) => { const i = process.argv.indexOf("--" + k); return i < 0 ? d : process.argv[i + 1]; }, want = arg("want"), nk = +arg("chokes", 3), A = process.argv.slice(2), fs_ = A.filter((a, i) => !a.startsWith("--") && !["--want", "--chokes"].includes(A[i - 1])), M = MODEL();
  const all = fs_.map(f => { const q = data(f, A.includes("--again")); return q.d.ok ? { ...q, r: R.rate(q.d, M) } : q; });
  for (const q of all) if (!q.r) console.log(`${q.name}: not measured (${q.d.stop && q.d.stop.why})`);
  const ok = all.filter(q => q.r).sort((a, b) => a.r.step - b.r.step), y = want ? R.stepOf(want) : -1; if (want && y < 0) throw new Error("--want: 2 to 9 stars, or easy / medium / hard / insane / extreme demon");
  if (A.includes("--json")) { console.log(JSON.stringify(ok.map(q => ({ name: q.name, step: +q.r.step.toFixed(2), rating: q.r.name, features: q.r.features, chokes: R.chokes(q.d, nk).places })))); return; }
  let miss = false;
  for (const q of ok) { const C = R.chokes(q.d, nk); console.log(`${q.name}: about ${q.r.name} (${q.r.step.toFixed(1)}, give or take ${M.cvOff})   ${q.d.secs.toFixed(0)} s, ${q.r.features.cps.toFixed(1)} clicks a second, ${C.steadyMs.toFixed(0)} ms of hand spread allowed`);
    const near = nearest(q, M); if (near) console.log(`   plays most like ${near.n} (${near.d.toFixed(2)} apart)${near.d < M.apart ? `  !! more alike than rated levels of one rating are (${M.apart}): change the pace, the speed or the modes` : ""}`);
    if (ok.length > 4) continue;
    for (const p of C.places) console.log(`   ${p.from.toFixed(1)}-${p.to.toFixed(1)} s, ${p.mode}: ${Math.round(p.share * 100)} % of deaths: ${p.why.map(w => w[1]).join("; ")}`);
    if (y >= 0) { const off = q.r.step - y; if (Math.abs(off) > 1) miss = true; console.log(`   asked: ${R.stepName(y)} -> ${Math.abs(off) <= 1 ? "on it" : off > 0 ? `${off.toFixed(1)} steps too hard` : `${(-off).toFixed(1)} steps too easy`}`); for (const g of gaps(q.r.features, y, M).slice(0, 6)) console.log(`     ${g.more ? "more" : "less"}: ${g.say}`); } }
  if (A.includes("--keep")) { const L = ours(); for (const q of ok) L[q.name] = { step: +q.r.step.toFixed(2), rating: q.r.name, features: Object.fromEntries(Object.entries(q.r.features).map(([k, v]) => [k, v == null ? null : +v.toFixed(3)])) };
    fs.writeFileSync(OURS, JSON.stringify({ about: "tools/ratelevel.js --keep: our levels, what players would rate them and how they feel in the hands", levels: L }, null, 1) + "\n"); }
  process.exitCode = miss ? 1 : 0;
}
module.exports = { apart, FEEL, data, gaps, MODEL, SAY };
if (require.main === module) main();
