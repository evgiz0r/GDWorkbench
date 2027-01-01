// A LEVEL BUILT TO A RATING: brief "rating": "4 stars" | "8 stars" | "medium demon" (Evgeni 2027-01-01: "if I say 4 star or 8 star or a medium
// demon, then you would be able to create a gameplay that is somewhat like that").
//   node tools/ratingplan.js <brief.types.json>   -- what each section will be asked for
// tools/typebuild.js plan() calls apply(): each section gets a step of its own round the level's (a drop over it, a break well under it, as real
// levels breathe), and the way to make it -- tier, clicking pace, speed -- from knowledge/rating_recipes.json: what each generator at each tier,
// pace and speed was MEASURED to play like (tools/ratesections.js). Ways that reach the step about as well are drawn from in turn, a
// section's neighbours' speed and pace left out, so two parts of one rating are not one part twice. What the brief says about a section stays.
// The built level is measured by tools/ratelevel.js --want; tools/ratebuild.js builds, measures and corrects by sections[i].ratingShift.
"use strict";
const fs = require("fs"), path = require("path"), R = require("../lib/rating.js"), ROOT = path.join(__dirname, "..");
// a part's place in the level, steps round the level's rating; the last drop is the level's hard spot (real levels: the hardest 8 s play 2 to 4
// steps over the whole; ours 0.7 over the other drops, Evgeni wants no spikes). The parts' mean over time then sits MEAN over the level's rating:
// the first 8-star test was asked parts 0.6 under it on average (three breaks of six) and came out at 6 stars. Steps are the neutral judge's (lib/judge.js)
// since the first medium demon, its slow parts and those hanging on one click counted easier ("felt", tools/ratesections.js)
const OFF = { drop: 0.6, build: 0.2, groove: 0, entry: -0.3, break: -1.6, bridge: -1.2 }, PEAK = 0.7, MEAN = 0.4, TYPE = { cube: "stepcube", ball: "stepball", spider: "stepspider", robot: "steprobot", ship: "smoothship", swing: "smoothswing", wave: "motifwave", ufo: "stepufo" };
const NEAR = 0.7, TIERS = ["easy", "normal", "hard", "harder", "insane", "extreme"];
const recipes = () => JSON.parse(fs.readFileSync(path.join(ROOT, "knowledge", "rating_recipes.json"), "utf8")).types;
// the ways a mode can play at a step, nearest first
function ways(mode, step, T) { const l = (T || recipes())[TYPE[String(mode).replace(/-ud$/, "")]] || []; return l.map(c => ({ ...c, off: Math.abs(c.step - step) })).sort((a, b) => a.off - b.off); }
// (first: a level starts as a cube at 1x, typebuild sets no start speed: two first parts asked at 2x could not be played at all, 2027-01-01)
// (and no 3x in a level under 8 stars: the rated ones run at 1x, now and then 2x)
function choose(mode, step, prev, rnd, T, first, want) {
  const w = ways(mode, step, T).filter(c => (!first || c.speed === "1x") && !(want < 6 && c.speed === "3x")); if (!w.length) return null; const near = w.filter(c => c.off <= Math.max(NEAR, w[0].off + 0.25)), other = near.filter(c => !prev.some(p => p && p.speed === c.speed && p.pace === c.pace)), pool = other.length ? other : near;
  return pool[Math.floor(rnd() * pool.length)];
}
function apply(brief, secs) {
  const want = R.stepOf(brief.rating); if (want < 0) throw new Error(`brief.rating "${brief.rating}": 2 to 9 stars, or easy / medium / hard / insane / extreme demon`);
  let h = (brief.seed || 7) * 7919 + 13; const rnd = () => (h = (h * 1103515245 + 12345) % 2147483648) / 2147483648, T = recipes(), out = [], B = brief.sections || [];
  const peak = secs.map(s => s.kind).lastIndexOf("drop"), len = s => Math.max(0.1, s.t1 - s.t0 || 1), rel = secs.map((s, i) => (OFF[s.kind] ?? 0) + (i === peak ? PEAK : 0)), mid = secs.reduce((a, s, i) => a + rel[i] * len(s), 0) / secs.reduce((a, s) => a + len(s), 0);
  secs.forEach((s, i) => { const over = B[i] || {}, top = ((ways(s.mode, 99, T)[0] || {}).step ?? 12) + 0.7, step = Math.max(-0.5, Math.min(top, 12.4, want + rel[i] - mid + MEAN + (brief.ratingShift || 0) + (over.ratingShift || 0)));
    const c = over.way || choose(s.mode, step, out.slice(-2), rnd, T, i === 0, want);   // (over.way: kept from the last build, tools/ratebuild.js, so the parts that stay are the same)
    if (!c) { const q = ways("cube", step, T)[0]; out.push(null); if (q && !over.tier) s.tier = q.tier; s.ratingAsk = +step.toFixed(1); return; }
    out.push(c); s.ratingAsk = +step.toFixed(1); s.ratingGets = c.step; s.way = { tier: c.tier, pace: c.pace, speed: c.speed, step: c.step, ...(c.gen ? { gen: c.gen } : {}) }; if (c.gen) s.gen = Object.assign({}, c.gen, s.gen || {}); if (!over.type && s.type !== "entrance") s.type = TYPE[String(s.mode).replace(/-ud$/, "")]; if (!over.tier) s.tier = c.tier; if (!over.speed) s.speed = c.speed; if (!over.pace && c.pace !== 1) s.pace = c.pace;
    if (!over.design && c.pace !== 1 && /^step/.test(s.type)) s.design = Object.assign({}, s.design || {}, { pace: c.pace }); });
  return secs;
}
module.exports = { apply, ways, choose, TYPE, OFF, TIERS };
if (require.main === module) { const TB = require("./typebuild.js"), b = JSON.parse(fs.readFileSync(process.argv[2], "utf8")), P = TB.plan(b); for (const s of P.secs) console.log(`${s.t0.toFixed(1)}-${s.t1.toFixed(1)} s ${s.kind.padEnd(7)} ${s.mode.padEnd(7)} asked ${s.ratingAsk == null ? "-" : R.stepName(s.ratingAsk).padEnd(13)} -> ${s.type} ${s.tier} ${s.speed}${s.pace ? " pace x" + s.pace : ""}`); }
