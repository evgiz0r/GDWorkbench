// node tests/tierfit.js -- a part is as hard as it is asked to be (2026-12-24): the score a second (tools/layoutstats.js tierOff), the flying
// parts priced against it (tools/flyphrases.js targetCost), blocks only over what really rides an edge (sectiongen ridesOf), and a calm
// ball / spider that is played to its end (tools/stepgen.js). ~60 s.
const SG = require("../tools/sectiongen.js"), LC = require("../tools/layoutcheck.js"), LS = require("../tools/layoutstats.js"), FP = require("../tools/flyphrases.js"), SP = require("../tools/stepgen.js");
const quiet = f => { const l = console.log; console.log = () => {}; try { return f(); } finally { console.log = l; } };
let bad = 0; const ok = (c, m) => { console.log((c ? "ok   " : "FAIL ") + m); if (!c) bad++; }, BPS = { "1x": 10.386, "2x": 12.914, "3x": 15.6 }, TIERS = ["easy", "normal", "hard", "harder", "insane", "extreme"];
// the scale: each tier dearer than the one before, a second; a piece right on its tier's price reads as that tier whatever its length
{ const T = TIERS.map(t => FP.targetCost(SG.TIERS[t])); ok(T.every((v, i) => !i || v > T[i - 1]), "targetCost rises over the tiers: " + T.map(v => v.toFixed(3)).join(" "));
  ok(LS.blendTargets().every(([v], i) => Math.abs(T[i] * 85 / v - 1) < 0.02), "the flying walls are priced on the same targets as everything else (tools/flyphrases.js COST = knowledge/tier_calib.json target)");
  for (const secs of [5, 20]) { const o = LS.tierOff({ cost: T[2] * secs }, "hard", secs); ok(o.label === "Hard" && o.x > 0.8 && o.x < 1.25, `a hard piece of ${secs} s reads as ${o.label}, ${o.x.toFixed(2)}x`); }
  ok(LS.tierOff({ cost: null }, "hard", 5) === null, "no cost, no verdict"); }
// a ball at the top of a throw in the open is no ride; one that rolls along the roof is
{ const W = 30, H = 9, map = Array.from({ length: H }, (_, r) => r === H - 1 ? "#".repeat(W) : ".".repeat(W)), top = H - 0.5;
  const arc = [], flat = []; for (let i = 0; i <= 300; i++) { const c = 5 + i / 15, y = top - Math.pow((c - 15) / 4, 2) * 1; arc.push([c, Math.max(1.5, y)]); flat.push([c, top]); }
  const n = p => (SG.ridesOf(map, p, { mode: "ball" }) || {}).bare || 0; ok(!n(arc), "the top of a slow throw is no ride along the roof"); ok(n(flat) > 0, "a roll along a bare roof is one"); }
// asked harder, plays harder: three pieces a tier, their middle one
const x = (type, tier) => { const v = [1, 2, 3].map(seed => { const z = quiet(() => SG.make(type, Object.assign({ cols: 64, seed, tier }, /^step/.test(type) ? { speedName: SP.tierSpeed(type.slice(4), tier) } : {}))), c = quiet(() => LC.check(Object.assign({ key: type, noNatural: true }, z)));
  if (!c.ok) { ok(false, `${type} ${tier} seed ${seed} dies`); return 0; } return c.cost / (z.map[0].length / BPS[z.speedName || "1x"]); }).sort((a, b) => a - b); return v[1]; };
for (const type of ["smoothswing", "smoothship", "stepball", "steprobot"]) { const e = x(type, "easy"), h = x(type, "hard"), i = x(type, "insane"), r = k => (k / FP.targetCost(SG.TIERS.insane)).toFixed(2);
  ok(e < h && h < i, `${type}: easy ${r(e)}, hard ${r(h)}, insane ${r(i)} of what insane asks`); }
// a ball as a build asks for it (2026-12-24, g277): busy to its end, and no one orb in the middle of a sweep that makes it 5-11x too hard
for (const tier of ["easy", "normal"]) { const r = [202, 404, 606].map(seed => quiet(() => require("../tools/genfirst.js").measure("stepball", { tier, seed, cols: 64 })));
  ok(r.every(q => q.ok && q.x < 4.5), `stepball ${tier}: ${r.map(q => q.x).join(", ")} x as hard as asked`); const t = r.map(q => q.tail).sort((a, b) => a - b); ok(t[1] <= 1.1, `stepball ${tier}: ${t.join(", ")} s after the last click`); }
// a cube / robot at Easy and Normal (2026-12-24, g277: .3-.4 as hard as asked, or one 60 ms click that was the whole piece): the average piece
// near its tier, and no click tighter than a calm level may ask
for (const [type, tier, lo, least] of [["cube", "easy", 0.42, 125], ["cube", "normal", 0.75, 88], ["robot", "easy", 0.6, 125], ["robot", "normal", 0.45, 88]]) {
  const r = [1, 2, 3, 4, 5].map(s => { const g = LS.genOpts("step" + type, type, tier, s * 7 + 1, { cols: 72 }), z = quiet(() => SG.make("step" + type, g.gopts)), v = quiet(() => require("../tools/stepsteer.js").v2Of(z, type));
    return { x: v.rate / z.strain.target, ms: Math.min(...v.acts.map(a => a.ms)) }; }), m = Math.exp(r.reduce((a, q) => a + Math.log(q.x), 0) / r.length), t = Math.min(...r.map(q => q.ms));
  ok(m >= lo && m < 1.7 && t >= least, `step${type} ${tier}: on average ${m.toFixed(2)} x as hard as asked, tightest click ${t} ms`); }
// played to its end: no more than ~1.6 s with nothing to do
for (const type of ["stepball", "stepspider"]) { const t = [101, 202, 303].map(seed => { const z = quiet(() => SG.make(type, { cols: 64, seed, tier: "easy" })); return (64 - Math.max(...z.presses.flat())) / BPS["1x"]; }); ok(Math.max(...t) <= 1.65, `${type} easy: last click ${t.map(q => q.toFixed(1)).join(", ")} s before the end`); }
console.log(bad ? `${bad} FAILED` : "all ok"); process.exit(bad ? 1 : 0);
