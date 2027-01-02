// node tools/ratesections.js sweep [--jobs 4] [--types stepcube:cube,...] [--tiers easy,...] [--paces 1,1.6] [--seeds 1] [--speed 2x] [--gen '{"gapRows":1.1}': generator options on top, {"design": {"menu": {"chain": 4}}} = a click-by-click piece's own mix] [--cols 84]
//   -- every section generator at every tier and pace, rated as players would rate a level made of it (lib/rating.js, a minute and a quarter of
//   such play). One line a piece to local/rated/sections.jsonl as it lands; a second run adds what is missing.
// node tools/ratesections.js table [--write]   -- per mode: what each rating wants (tier, pace), -> knowledge/rating_recipes.json, which
//   tools/typebuild.js reads for a brief with "rating": "4 stars" | "8 stars" | "medium demon"
if (require.main === module && process.argv[2] === "sweep" && !process.argv.includes("--shard")) require("./heavy.js").claim();
"use strict";
const fs = require("fs"), path = require("path"), cp = require("child_process"), ROOT = path.join(__dirname, ".."), OUT = path.join(ROOT, "local", "rated", "sections.jsonl"), FILE = path.join(ROOT, "knowledge", "rating_recipes.json");
const arg = (k, d) => { const i = process.argv.indexOf("--" + k); return i < 0 ? d : process.argv[i + 1]; }, R = require("../lib/rating.js"), AS = 75;
const TYPES = "stepcube:cube,stepball:ball,stepspider:spider,steprobot:robot,smoothship:ship,smoothswing:swing,motifwave:wave", TIERS = "easy,normal,hard,harder,insane,extreme";
const key = r => [r.type, r.tier, r.pace, r.seed, r.sp || '', r.gen ? JSON.stringify(r.gen) : ''].join("|"), lines = () => fs.existsSync(OUT) ? fs.readFileSync(OUT, "utf8").split("\n").filter(Boolean).map(l => { const r = JSON.parse(l); if (r.d) { r.f = R.features(r.d, { as: AS }); r.j = judged(r.d); } return r; }) : [];
// a generated piece played on its planned presses and measured, the way in and out cut off
function measured(z, type) { const p = require("./layoutstats.js").playOf(z, type), d = require("./ratedscore.js").one("piece", 20, { objects: p.lv.objects, header: p.lv.header }, p.ev); if (!d.ok) return d;
  const A = d.acts, a = A[0][0] / 240 - 0.5, b = A[A.length - 1][0] / 240 + 0.5; d.fly = d.fly.filter(f => f[0] > a - 1 && f[0] < b); d.secs = +(b - a).toFixed(1); return d; }
// what the neutral judge (lib/judge.js) says a level made of it plays like; `felt` = for choosing: a piece that clicks slower than such levels do, or
// hangs on one tight click, feels easier to a person than it measures (Evgeni 2027-01-01 on the first medium demon: "the CPS is pretty low ... it's
// not interesting if it's only timings"); in the air it is not the clicks a second but a path that does not say when to click (2027-01-02). The judge itself never does that: it only compares.
let JR = null; function judged(d) { const J = require("../lib/judge.js"), M = JR = JR || JSON.parse(fs.readFileSync(path.join(ROOT, "knowledge", "judge_ref.json"), "utf8")), t0 = d.acts.length ? Math.max(0, d.acts[0][0] / 240 - 0.5) : 0;
  const q = { ...d, acts: d.acts.map(a => [a[0] - t0 * 240, ...a.slice(1)]), fly: (d.fly || []).map(f => [f[0] - t0, ...f.slice(1)]), turns: [], stray: [] }, P = J.judge(q, M).parts.filter(p => !p.empty); if (!P.length) return null;
  const mean = f => P.reduce((a, p) => a + f(p), 0) / P.length, step = mean(p => p.step); return { step, ms: Math.min(...P.map(p => p.ms)), cps: mean(p => p.cps), lone: mean(p => p.lone), own: P.reduce((a, p) => a + (p.own || 0), 0) / Math.max(1, P.reduce((a, p) => a + (p.air || 0), 0)),
    felt: step - mean(p => (/^(ship|wave|swing)$/.test(p.mode) ? 4 * Math.max(0, (p.own || 0) / Math.max(1, p.air) - 0.15) : 4 * Math.max(0, 1 - p.cps / Math.max(0.1, p.usual || 0.1))) + (p.lone > 0.5 && step > 5 ? 0.7 : 0)) }; }
// TIGHTER THAN REAL LEVELS: the hand spread (ms) under which no part of a level of this step should go: the 25% column of the tightest six seconds of 508 rated community
// levels (knowledge/levels/rated_tightest.json, tools/ratejudge.js tightest: 30 ms at 4 stars, 13 at 8, 7 at medium demon), never rising with the rating. (The 5 and 10% columns
// are 3-4 ms from 6 stars on, more likely a tight way the solver took than what the level asks.) GDLM 141's last wave was 5 in a medium demon (2027-01-02). DIFFICULTY.md "Tighter than real levels"
let TIGHT = null; const tightest = step => { if (!TIGHT) { const by = JSON.parse(fs.readFileSync(path.join(ROOT, "knowledge", "levels", "rated_tightest.json"), "utf8")).by; let low = Infinity; TIGHT = R.STEPS.map(k => low = Math.min(low, by[k] ? by[k].p25 : low)); }
  const s = Math.max(0, Math.min(TIGHT.length - 1, step)), i = Math.floor(s), a = TIGHT[i], b = TIGHT[Math.min(TIGHT.length - 1, i + 1)]; return a + (b - a) * (s - i); };
const tightPen = (ms, ask) => { const f = tightest(ask); return ms >= f ? 0 : Math.round(60 + 150 * Math.log2(f / Math.max(1, ms))); };
// the parts of a whole level under its line: [{a, b, mode, ms, floor}]
function tightParts(d, step) { const J = require("../lib/judge.js"), M = JR = JR || JSON.parse(fs.readFileSync(path.join(ROOT, "knowledge", "judge_ref.json"), "utf8")), f = tightest(step); return J.judge(d, M).parts.filter(p => !p.empty && p.ms < f).map(p => ({ a: p.a, b: p.b, mode: p.mode, ms: +p.ms.toFixed(1), floor: +f.toFixed(1) })); }
function readOf(z, type) { const d = measured(z, type), q = d.ok ? judged(d) : null; return q && { felt: q.felt, ms: q.ms }; }
function rateOf(z, type) { const d = measured(z, type), q = d.ok ? judged(d) : null; return q && q.felt; }
function piece(type, mode, tier, pace, seed, cols, sp, gen) {
  const LS = require("./layoutstats.js"), t0 = Date.now(), row = { type, mode, tier, pace, seed, ...(sp ? { sp } : {}), ...(gen ? { gen: JSON.parse(gen) } : {}) }, log = console.log; console.log = () => {};
  try { const q = LS.section(type, mode, tier, seed, { cols, paceMul: pace, design: { pace, ...((gen && JSON.parse(gen).design) || {}) }, ...(sp ? { speedName: sp } : {}), ...(gen ? { gen: (g => (delete g.design, g))(JSON.parse(gen)) } : {}) }); row.speed = q.z && q.z.speedName; row.flags = q.row.flags;
    if (!q.z || q.row.dies || q.row.err) row.bad = q.row.err || (q.row.dies ? "dies" : "no plan");
    else { const d = measured(q.z, type); if (!d.ok) row.bad = d.stop.why; else { row.secs = d.secs; row.d = { secs: row.secs, acts: d.acts, fly: d.fly, turns: d.turns, stray: d.stray, hidden: d.hidden }; } }
  } catch (e) { row.bad = String(e.message).slice(0, 120); } console.log = log;
  row.ms = Date.now() - t0; return row;
}
async function sweep() {
  const have = new Set(lines().map(key)), todo = []; fs.mkdirSync(path.dirname(OUT), { recursive: true });
  for (let s = 1; s <= +arg("seeds", 1); s++) for (const pace of arg("paces", "1,1.6").split(",").map(Number)) for (const tier of arg("tiers", TIERS).split(",")) for (const t of arg("types", TYPES).split(",")) { const [type, mode] = t.split(":"), r = { type, mode, tier, pace, seed: 300 + s, ...(arg("speed") ? { sp: arg("speed") } : {}), ...(arg("gen") ? { gen: JSON.parse(arg("gen")) } : {}) }; if (!have.has(key(r))) todo.push(r); }
  console.log(`${todo.length} pieces`); let n = 0; const N = todo.length;
  await Promise.all(Array.from({ length: +arg("jobs", 4) }, async () => { while (todo.length) { const r = todo.shift(); await new Promise(done => { const c = cp.spawn(process.execPath, [__filename, "piece", r.type, r.mode, r.tier, r.pace, r.seed, arg("cols", 84), r.sp || "", r.gen ? JSON.stringify(r.gen) : ""].map(String), { windowsHide: true, stdio: ["ignore", "pipe", "pipe"] }); let o = ""; c.stdout.on("data", d => o += d); c.stderr.on("data", d => o += d); const k = setTimeout(() => c.kill("SIGKILL"), 180000);
    c.on("close", () => { clearTimeout(k); let j; try { j = JSON.parse(o.trim().split("\n").pop()); if (j.d) j.f = R.features(j.d, { as: AS }); } catch (e) { j = { ...r, bad: "crash: " + o.slice(-150) }; } fs.appendFileSync(OUT, JSON.stringify({ ...j, f: undefined }) + "\n"); console.log(`${++n}/${N} ${key(j)} ${j.bad || rated(j)} ${j.ms} ms`); done(); }); }); } }));
}
let M = null; const model = () => M = M || JSON.parse(fs.readFileSync(path.join(ROOT, "knowledge", "rating_model.json"), "utf8")).piece;
const stepF = f => { const m = model(); return m.my + m.keys.reduce((s, k, j) => s + (f[k] == null ? 0 : m.w[j] * (f[k] - m.mu[j]) / m.sd[j]), 0); };
const rated = j => `${R.stepName(stepF(j.f))} (${stepF(j.f).toFixed(1)}), ${j.f.cps.toFixed(1)} clicks/s, ${(10 ** -j.f.steady).toFixed(0)} ms, ${j.speed || ""}`;
function table() {
  const L = lines().filter(r => r.f), med = a => { const b = a.slice().sort((x, y) => x - y); return b[b.length >> 1]; }, out = {};
  for (const type of [...new Set(L.map(r => r.type))]) { const G = {}; for (const r of L.filter(q => q.type === type)) { const k = [r.tier, r.pace, r.sp || r.speed || "1x", r.gen ? JSON.stringify(r.gen) : ""].join("|"); (G[k] = G[k] || []).push(r); };
    const C = Object.entries(G).map(([k, v]) => { const [tier, pace, speed, gen] = k.split("|"); return { tier, pace: +pace, speed, ...(gen ? { gen: JSON.parse(gen) } : {}), step: +med(v.map(r => r.j.felt)).toFixed(2), cps: +med(v.map(r => r.f.cps)).toFixed(2), ms: Math.round(med(v.map(r => 10 ** -r.f.steady))), own: +(v.reduce((a, r) => a + (r.j.own || 0), 0) / v.length).toFixed(2), n: v.length }; }).sort((a, b) => a.step - b.step);
    console.log(type); for (const c of C) console.log(`   ${c.step.toFixed(1).padStart(5)}  ${R.stepName(c.step).padEnd(13)} ${c.tier} x${c.pace} at ${c.speed}${c.gen ? " " + JSON.stringify(c.gen) : ""}   ${c.cps} clicks/s, ${c.ms} ms, ${Math.round(100 * c.own)}% own rhythm`);
    out[type] = C; }
  if (process.argv.includes("--write")) fs.writeFileSync(FILE, JSON.stringify({ about: "tools/ratesections.js table --write: each section generator at each tier and pace -> the rating step a level made of it would get (0 = 2 stars .. 7 = 9 stars, 8 = easy demon .. 12 = extreme demon)", at: new Date().toISOString().slice(0, 10), types: { ...(JSON.parse(fs.readFileSync(FILE, "utf8")).types), ...out } }   /* a type not swept here keeps its numbers */, null, 1) + "\n");
}
module.exports = { rateOf, readOf, tightest, tightPen, tightParts, measured, stepF, judged };
if (require.main === module) { const c = process.argv[2]; if (c === "sweep") sweep(); else if (c === "table") table(); else if (c === "piece") { const a = process.argv.slice(3); console.log(JSON.stringify(piece(a[0], a[1], a[2], +a[3], +a[4], +a[5], a[6], a[7]))); } }
