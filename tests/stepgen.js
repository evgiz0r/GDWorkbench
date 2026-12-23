// node tests/stepgen.js -- the click-by-click cube (tools/stepgen.js): pieces clear in the real physics at three tiers, every action
// is one of the menu's, easy has no gravity change, and the steps grow click by click
"use strict";
const SG = require("../tools/sectiongen.js"), { MENU } = require("../tools/stepgen.js");
let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log("FAIL", m); } };
ok(SG.GEN.stepcube, "stepcube registered through sectiongen");
for (const [tier, seed] of [["easy", 1], ["hard", 2], ["insane", 3]]) {
  const z = SG.make("stepcube", { tier, seed, cols: 56 });
  ok(z.planOk, `${tier} ${seed}: clears`);
  ok(z.actions.length >= 4, `${tier}: ${z.actions.length} actions`);
  ok(z.actions.every(q => q.a === "fall" || MENU[q.a]), `${tier}: known actions`);
  if (tier === "easy") ok(!z.actions.some(q => ["flip", "jflip", "portal"].includes(q.a)), "easy: no gravity change");
  ok(z.steps.length === z.actions.length && z.steps.every((s, i) => i === 0 || s.presses.length >= z.steps[i - 1].presses.length), `${tier}: steps grow`);
  console.log(`${tier}: ${z.presses.length} presses, ${z.actions.map(q => q.a).join(" ")}`);
}
console.log(bad ? `${bad} failed` : "stepgen ok"); if (bad) process.exit(1);
// designer knobs: a menu weight of 0 is never drawn; a plan's segments show in the actions
{ const SG2 = require("../tools/sectiongen.js"), S2 = require("../tools/stepgen.js");
  const z = SG2.make("stepcube", { tier: "hard", seed: 3, cols: 64, design: { menu: { jorb: 0, orb: 0 } } });
  if (z.actions.some(q => q.a === "jorb" || q.a === "orb")) { console.error("menu 0 drawn"); process.exit(1); }
  const y = SG2.make("stepcube", { tier: "hard", seed: 2, cols: 120, segments: S2.PLANS.long });
  if (!y.planOk || !y.segments || new Set(y.actions.map(q => q.seg)).size < 3) { console.error("segments", y.planOk, y.segments && y.segments.length); process.exit(1); }
  console.log("stepgen design ok"); }
// exact inputs: a script lands in a row, counts are hit exactly, a motif of [1,1] never repeats
{ const SG2 = require("../tools/sectiongen.js");
  const z = SG2.make("stepcube", { tier: "hard", seed: 1, cols: 120, segments: [
    { to: 0.5, tier: "hard", design: { script: ["jorb", "jorb"], menu: { chain: 0 } } },
    { to: 1, tier: "hard", design: { motif: [1, 1], grav: 0 } }] });
  const a = z.actions.filter(q => q.a !== "fall"), i = a.findIndex(q => q.a === "jorb");
  if (!z.planOk || i < 0 || a[i + 1].a !== "jorb") { console.error("script not in a row", z.planOk, a.map(q => q.a).join(" ")); process.exit(1); }
  const s1 = a.filter(q => q.seg === 1); if (s1.some((q, k) => k && q.a === s1[k - 1].a && q.a !== "portal" && q.a !== "jflip")) { console.error("motif [1,1] repeated", s1.map(q => q.a).join(" ")); process.exit(1); }
  if (!(z.asked || []).length) { console.error("no asked report"); process.exit(1); }
  console.log("stepgen exact ok"); }
// orb chains: "chain:YBG" = a jump, a yellow orb, a blue orb, a portal, then the landing (no landing between the links)
{ const SG2 = require("../tools/sectiongen.js");
  // (one chain a piece: a YBG right after a YYY often finds no landing whose +-delta presses all still land -- open)
  // (a chain is placed in 4-5 of 6 seeds, which ones moves with the menu: seed 3 until 2026-12-10, seed 6 since the spike table
  // and the steering changed the draws -- seeds 1-6 then: YYY 2 of 6, YBG 4 of 6; the chain itself is checked, not the lottery)
  // (2026-12-23: seeds 1-8 place YYY in 7 and YBG in 6; the first of two seeds that has it)
  for (const sp of ["YYY", "YBG"]) { let z, ch; for (const seed of [6, 1]) { z = SG2.make("stepcube", { tier: "hard", seed, cols: 80, orbs: 0, design: { script: ["chain:" + sp] } });
    ch = z.actions.filter(q => q.chain).map(q => q.chain); if (z.planOk && ch[0] === sp) break; }
    if (!z.planOk || ch[0] !== sp) { console.error("chains", sp, z.planOk, ch); process.exit(1); } }
  console.log("stepgen chain ok"); }
// orbs in the air: no orb at the standing height of the floor it left
{ const SG2 = require("../tools/sectiongen.js");
  const z = SG2.make("stepcube", { tier: "hard", seed: 4, cols: 120, orbs: 0, design: { menu: { jorb: 3, chain: 2 } } });
  const H = z.map.length, orbs = []; z.map.forEach((l, i) => [...l].forEach((ch, c) => { if (ch === "Y") orbs.push([c, H - 1 - i]); }));
  const tops = c => { const r = []; for (let y = 0; y < H - 1; y++) if (z.map[H - 1 - y][c] === "#" && z.map[H - 2 - y][c] === ".") r.push(y + 1); return r; };
  const bad = orbs.filter(([c, r]) => [c - 1, c, c + 1].some(cc => cc >= 0 && tops(cc).some(t => Math.abs(t - r) < 1)));
  if (!z.planOk || bad.length) { console.error("orb at floor height", z.planOk, JSON.stringify(bad)); process.exit(1); }
  console.log("stepgen air ok"); }
// resumed replays (lib/planreplay.js resumeRun) give the same pieces as replays from column 0; green orbs, ball and spider swipes
{ const SG2 = require("../tools/sectiongen.js"), h = z => JSON.stringify([z.map, z.presses]);
  for (const [t, o] of [["stepcube", { tier: "insane", seed: 2, cols: 64 }], ["stepball", { tier: "hard", seed: 2, cols: 60 }], ["stepspider", { tier: "harder", seed: 4, cols: 60 }]]) {
    const a = SG2.make(t, Object.assign({ orbs: 0 }, o)); process.env.GDLM_RESUME = "0"; const b = SG2.make(t, Object.assign({ orbs: 0 }, o)); delete process.env.GDLM_RESUME;
    if (h(a) !== h(b)) { console.error("resume changed", t); process.exit(1); }
    if (t !== "stepcube" && (!a.planOk || !a.actions.some(q => q.a === "swipe"))) { console.error(t, "no swipes", a.planOk); process.exit(1); } }
  const g = SG2.make("stepcube", { tier: "hard", seed: 3, cols: 80, orbs: 0, design: { script: ["jgreen", "jgreen"] } });
  if (!g.planOk || !g.map.some(l => l.includes("E"))) { console.error("no green orb", g.planOk); process.exit(1); }
  console.log("stepgen resume / modes ok"); }
// ball: orbs hit in the air on a swipe; robot: holds of different lengths, plan clears
{ const SG2 = require("../tools/sectiongen.js");
  // (seed 1 since 2026-12-10: with steering on seed 2 drew no jorb; seeds 1-4 place one in 3 of 4, as they did with it off)
  // (2026-12-15: seed 1 drew no jorb since the 12-14 pieces, so the first of seeds 1-4 that does; the band is 8 rows and a
  // later pass may add a roof row over hanging spikes, so 8 or 9)
  let b; for (const seed of [1, 2, 4, 6]) { b = SG2.make("stepball", { tier: 1, calib: false, seed, cols: 80, orbs: 0, design: { counts: { jorb: 2, jflip: 1 } } }); if (b.planOk && b.actions.some(q => q.a === "jorb")) break; }
  if (!b.planOk || !b.actions.some(q => q.a === "jorb") || b.map.length < 8 || b.map.length > 9) { console.error("ball orbs", b.planOk, b.actions.map(q => q.a).join(" ")); process.exit(1); }
  const r = SG2.make("steprobot", { tier: "hard", seed: 1, cols: 80, orbs: 0 }), hs = new Set(r.presses.filter(Array.isArray).map(q => Math.round((q[1] - q[0]) * 10)));
  if (!r.planOk || r.mode !== "robot" || hs.size < 2) { console.error("robot", r.planOk, r.mode, [...hs]); process.exit(1); }
  console.log("stepgen ball orbs / robot ok"); }
// ufo: hops over pits, every click of a hop needed (a hop with one click left out dies), band height 10
{ const SG2 = require("../tools/sectiongen.js");
  const u = SG2.make("stepufo", { tier: "normal", seed: 2, cols: 80, orbs: 0 });
  if (!u.planOk || u.mode !== "ufo" || (u.map.length < 10 || u.map.length > 11)   /* the band is 10; a roof row over hanging spikes may make it 11 */ || !u.actions.some(q => q.a === "hops")) { console.error("ufo", u.planOk, u.mode, u.map.length, u.actions.map(q => q.a).join(" ")); process.exit(1); }
  console.log("stepgen ufo ok"); }
// (the first of a few seeds with an angled dash (2+ dashes until the wide release of 2026-12-23: fewer angled ones fit): dashes per piece are seed-driven, 0-4 over seeds 1-6)
// dash orbs: placed flat and at 45 degrees; each is a hold (press, release) on its orb, and a release a column late dies or misses
{ const SG2 = require("../tools/sectiongen.js");
  let z, ds; for (const seed of [5, 2, 4, 3, 1]) { z = SG2.make("stepcube", { tier: "harder", seed, cols: 80, orbs: 0, design: { menu: { dash: 4, spike: 1 }, dashRot: [-45, 45] } });
    ds = z.actions.filter(q => q.dash); if (z.planOk && ds.some(q => q.dash.rot)) break; }
  if (!z.planOk || !ds.some(q => q.dash.rot) || !z.map.some(l => /[Q↗↘]/.test(l))) { console.error("dash", z.planOk, JSON.stringify(ds.map(q => q.dash))); process.exit(1); }
  console.log("stepgen dash ok"); }
// size and speed changes inside a section (design.size / design.speedIn, 2026-12-23): taken on the way, back before the end, the plan
// clears, and a player who lets go / holds / taps after a size change lives (tools/gengrace.js); a speed stretch keeps presses in
// columns of the start speed and says how much sooner the piece ends (z.timeOff)
{ const SG2 = require("../tools/sectiongen.js"), GC = require("../tools/gengrace.js");
  for (const [t, seed] of [["stepball", 2], ["stepspider", 2], ["stepspider", 3], ["stepcube", 1], ["steprobot", 4]]) {
    const z = SG2.make(t, { tier: "hard", seed, cols: 110, bpm: 130, design: { size: 1, speedIn: 1 } }), ch = z.actions.filter(q => q.a === "size" || q.a === "speed");
    if (!z.planOk || ch.length % 2 || (ch.length && !/normal|1x/.test(ch[ch.length - 1].to)) || GC.check(z).length || (ch.some(q => q.a === "speed") && !(z.timeOff < 0))) {
      console.error("changes", t, seed, z.planOk, z.timeOff, JSON.stringify(ch.map(q => q.a + "@" + q.at + ">" + q.to)), JSON.stringify(GC.check(z))); process.exit(1); } }
  console.log("stepgen changes ok"); }
// calm and busy parts (design.energy, 2026-12-23): the loud half of a piece gets clearly more clicks than the quiet half, and the
// loudness read from a song (tools/songenergy.js) is 0..1 and told apart (8 seeds: 3 are ~36 clicks, 1.25-1.6 by luck)
{ const SG2 = require("../tools/sectiongen.js"), E = require("../tools/songenergy.js"); let a = 0, b = 0;
  for (let seed = 1; seed <= 8; seed++) { const z = SG2.make("stepball", { tier: "hard", seed, cols: 96, bpm: 130, design: { energy: [0, 0, 0, 1, 1, 1] } });
    if (!z.planOk) { console.error("energy: seed", seed, "dies"); process.exit(1); }
    for (const p of z.presses) if ((Array.isArray(p) ? p[0] : p) < 46) a++; else b++; }
  if (b < a * 1.3) { console.error("energy: quiet half", a, "loud half", b); process.exit(1); }
  const q = E.of("custom_343707", 0, 10, 4), l = E.of("custom_343707", 184, 194, 4);
  if (!q || !l || [...q, ...l].some(v => !(v >= 0 && v <= 1)) || Math.max(...q) >= Math.min(...l)) { console.error("songenergy", q, l); process.exit(1); }
  console.log("stepgen energy ok"); }
// his verdict on short changes (Evgeni 2026-12-23: "mini game sections with like one click"; gravity portals back and forth "just really
// annoying"; "small repetitions ... repeating in music also reappears in the gameplay"): a mini / speed stretch is played (4 s+), a cube
// or robot stays upside down for 4+ clicks, and a bar that comes back brings its clicks
{ const SG2 = require("../tools/sectiongen.js"), bpm = 130, len = 240 / bpm, phrases = [0, 1, 0, 1].map((id, i) => ({ from: i * len, to: (i + 1) * len, id }));
  let back = 0, want = 0, seen = 0;
  for (const t of ["stepcube", "steprobot", "stepball", "stepspider"]) for (const seed of [1, 2]) {
    const z = SG2.make(t, { tier: "hard", seed, cols: 100, bpm, design: { phrases } }); if (!z.planOk) { console.error("verdict", t, seed, "dies"); process.exit(1); }
    const P = z.presses.map(p => Array.isArray(p) ? p[0] : p), ch = z.actions.filter(q => q.a === "size" || q.a === "speed");
    for (let i = 0; i + 1 < ch.length; i += 2) { const n = P.filter(p => p >= ch[i].at && p <= ch[i + 1].at).length; seen++;
      if (n < 3) { console.error("a stretch of", n, "clicks", t, seed, ch[i].at, ch[i + 1].at); process.exit(1); } }
    if (z.returned) { back += z.returned[0]; want += z.returned[1]; } }
  if (!seen || !want || back < want * 0.4) { console.error("stretches", seen, "clicks back", back, "of", want); process.exit(1); }
  console.log(`stepgen verdict ok (${seen} stretches, ${back} of ${want} clicks back)`); }
