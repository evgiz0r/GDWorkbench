// node tools/ratejudge.js <level.gdlvl> [...]   -- THE NEUTRAL JUDGE (lib/judge.js): each part put beside the parts of real rated levels, the whole beside
//   the rated levels of the same shape. It reads the level file and its planned route only; a brief, a spec or a wanted rating it never opens.
// node tools/ratejudge.js tightest              -- how tight the tightest part of a rated level is, by rating -> knowledge/levels/rated_tightest.json
// node tools/ratejudge.js fit [--write]         -- learn it from local/rated/scored/* and the main levels (knowledge/levels/rated_mains.json.gz), test it
//   on levels left out, -> knowledge/judge_ref.json (numbers, ids and names only). Test: node tests/ratejudge.js
"use strict";
const fs = require("fs"), path = require("path"), zlib = require("zlib"), ROOT = path.join(__dirname, ".."), R = require("../lib/rating.js"), J = require("../lib/judge.js"), FILE = path.join(ROOT, "knowledge", "judge_ref.json");
const MAINS = path.join(ROOT, "knowledge", "levels", "rated_mains.json.gz"), r3 = x => Math.round(x * 1000) / 1000;
// the faces the game gives its own levels (Easy .. Insane, Demon), as the steps community levels are rated in; their 10 to 15 stars are not that scale
const MAIN_STEP = { 1: 0, 2: 0, 3: 1, 4: 1, 5: 2, 6: 2.5, 7: 4, 8: 4.5, 9: 5, 10: 6, 11: 6.5, 12: 7, 13: 6, 14: 8, 15: 7, 16: 7, 17: 5.5, 18: 9, 19: 5.5, 20: 9, 21: 7, 22: 6 };
function levels() {
  const D = path.join(ROOT, "local", "rated", "scored"), set = new Map(require("./ratedlevels.js").list().map(r => [r.id, r])), out = [];
  for (const f of fs.readdirSync(D)) { const d = JSON.parse(fs.readFileSync(path.join(D, f), "utf8")), r = set.get(d.id); if (d.ok && d.acts && d.acts.length > 5 && r) out.push({ id: d.id, name: r.name, y: R.STEPS.indexOf(String(r.step)), set: r.set, d }); }
  if (fs.existsSync(MAINS)) for (const d of JSON.parse(zlib.gunzipSync(fs.readFileSync(MAINS)).toString("utf8"))) if (d.ok) out.push({ id: "main" + d.n, name: d.name, y: MAIN_STEP[d.n], set: "main", d });
  return out.map(l => ({ ...l, W: J.parts(l.d) }));
}
function ridge(X, y, l) {
  const n = X.length, p = X[0].length, mu = [], sd = []; for (let j = 0; j < p; j++) { mu[j] = X.reduce((a, r) => a + r[j], 0) / n; sd[j] = Math.sqrt(X.reduce((a, r) => a + (r[j] - mu[j]) ** 2, 0) / n) || 1; }
  const my = y.reduce((a, b) => a + b, 0) / n, Z = X.map(r => r.map((v, j) => (v - mu[j]) / sd[j])), A = Array.from({ length: p }, (_, i) => { const r = Array(p + 1).fill(0); for (let k = 0; k < n; k++) { for (let j = 0; j < p; j++) r[j] += Z[k][i] * Z[k][j]; r[p] += Z[k][i] * (y[k] - my); } r[i] += l; return r; });
  for (let i = 0; i < p; i++) { let b = i; for (let k = i + 1; k < p; k++) if (Math.abs(A[k][i]) > Math.abs(A[b][i])) b = k; [A[i], A[b]] = [A[b], A[i]]; for (let k = 0; k < p; k++) if (k !== i) { const g = A[k][i] / A[i][i]; for (let j = i; j <= p; j++) A[k][j] -= g * A[i][j]; } }
  return { mu: mu.map(r3), sd: sd.map(r3), my: r3(my), w: A.map((r, i) => r3(r[p] / r[i])) };
}
function learn(T) {
  const X = [], y = []; for (const l of T) for (const w of l.W) if (!w.empty) { X.push(J.vec(w)); y.push(l.y); }
  const part = ridge(X, y, 30), V = T.map(l => J.shape(l.d, part, l.W)), sd = V[0].map((_, j) => { const u = V.reduce((a, v) => a + v[j], 0) / V.length; return r3(Math.sqrt(V.reduce((a, v) => a + (v[j] - u) ** 2, 0) / V.length)); });
  // the scale of a part: every rating and every part counted once a level, lined up from the easiest to the hardest
  const H = T.flatMap(l => { const q = l.W.filter(w => !w.empty); return q.map(w => [J.lin(part, J.vec(w)), 1 / q.length]); }).sort((a, b) => a[0] - b[0]), all = H.reduce((a, q) => a + q[1], 0), Y = T.map(l => l.y).sort((a, b) => a - b), at = [];
  const smooth = p => { const k = Math.min(Y.length - 1, Math.floor(p * Y.length)), y = Y[k], i = Y.indexOf(y), n = Y.lastIndexOf(y) - i + 1; return y - 0.5 + (p * Y.length - i) / n; };   // a rating holds many levels: spread over its step
  for (let c = 0, i = 0, k = 1; k < 40; k++) { while (i < H.length - 1 && c + H[i][1] < k / 40 * all) c += H[i++][1]; at.push([r3(H[i][0]), r3(Math.max(0, smooth(k / 40)))]); }
  // clicks a second of each mode at each rating: the middle one of the parts of levels up to two steps away, never falling as the rating rises
  const usual = {}; for (const m of J.MODES) { const q = T.flatMap(l => l.W.filter(w => w.mode === m).map(w => [l.y, w.x.cps])); let last = 0; usual[m] = R.STEPS.map((_, s) => { const c = q.filter(x => Math.abs(x[0] - s) <= 2).map(x => x[1]).sort((a, b) => a - b); if (c.length >= 8) last = Math.max(last, J.qn(c, 0.5)); return r3(last); }); }
  for (let i = 1; i < at.length; i++) at[i][1] = Math.max(at[i][1], at[i - 1][1]);   // (a few hundred levels leave a dip of a hundredth of a step: a harder part never reads lower)
  return { part, sd, usual, scale: at, whole: ridge(V, T.map(l => l.y), 10), levels: T.map((l, i) => ({ id: l.id, name: l.name, y: l.y, v: V[i].map(r3) })) };
}
const mean = a => a.reduce((s, x) => s + x, 0) / Math.max(1, a.length);
function fit() {
  const L = levels(), G = 10, off = [], by = {}; 
  for (let g = 0; g < G; g++) { const M = learn(L.filter((_, i) => i % G !== g)); L.forEach((l, i) => { if (i % G !== g) return; const s = J.judge(l.d, M).step; off.push([s, l.y, l]); (by[Math.round(l.y)] = by[Math.round(l.y)] || []).push(s); }); }
  const rk = a => { const q = []; a.map((v, i) => [v, i]).sort((x, y) => x[0] - y[0]).forEach(([, i], k) => q[i] = k); return q; }, a = rk(off.map(x => x[0])), b = rk(off.map(x => x[1])), n = a.length, mae = mean(off.map(([p, y]) => Math.abs(p - y)));
  const M = learn(L), test = { levels: n, parts: L.reduce((s, l) => s + l.W.length, 0), off: r3(mae), within1: r3(mean(off.map(([p, y]) => Math.abs(p - y) <= 1.5 ? 1 : 0))), rank: r3(1 - 6 * a.reduce((s, x, i) => s + (x - b[i]) ** 2, 0) / (n * (n * n - 1))), at: Object.fromEntries(Object.keys(by).map(k => [R.STEPS[k], [by[k].length, r3(mean(by[k]))]])) };
  console.log(`${n} rated levels, ${test.parts} parts. Judged without having seen it, a level comes out ${mae.toFixed(2)} steps off; ${(100 * test.within1).toFixed(0)}% within a step and a half; rank ${test.rank}`);
  for (const k in test.at) console.log(`  ${k.padEnd(8)} ${String(test.at[k][0]).padStart(3)} levels, judged ${R.stepName(test.at[k][1])} (${test.at[k][1].toFixed(1)}) on average`);
  const mains = off.filter(q => q[2].set === "main"); if (mains.length) console.log("main levels: " + mains.map(q => `${q[2].name} ${R.stepName(q[0])}`).join(", "));
  if (process.argv.includes("--write")) fs.writeFileSync(FILE, JSON.stringify({ reads: off.map(([p, y]) => [y, Math.round(p * 10) / 10]), about: "tools/ratejudge.js fit --write: what the neutral judge compares with (lib/judge.js)", at: new Date().toISOString().slice(0, 10), test, ...M, levels: undefined }).replace(/}$/, "") + ",\"levels\":[\n" + M.levels.map(l => JSON.stringify(l)).join(",\n") + "\n]}\n");
  return { M, off };
}
// how tight the tightest 6 s part of a level is (the spread of clicks, ms, one try in a hundred through it allows), by rating: a line for what we build. The blind set counts here: nothing is learned
function tightest() {
  const B = path.join(ROOT, "knowledge", "ladder", "blind_b1.json"), L = levels(), seen = new Set(L.map(l => l.id)), by = {}, add = (k, W) => { const v = W.filter(w => !w.empty).map(w => 10 ** -w.x.steady); if (v.length) (by[k] = by[k] || []).push(Math.min(...v)); };
  for (const l of L) if (l.set !== "main") add(R.STEPS[l.y], l.W); else add("main levels", l.W);
  for (const l of JSON.parse(fs.readFileSync(B, "utf8")).levels) { const f = path.join(ROOT, "local", "rated", "scored", l.id + ".json"); if (l.guess != null && !seen.has(l.id) && fs.existsSync(f)) add(R.STEPS[l.step], J.parts(JSON.parse(fs.readFileSync(f, "utf8")))); }
  const out = {}; for (const k of [...R.STEPS, "main levels"]) if (by[k]) { const v = by[k].sort((a, b) => a - b), q = p => Math.round(J.qn(v, p) * 10) / 10; out[k] = { levels: v.length, p5: q(0.05), p10: q(0.1), p25: q(0.25), p50: q(0.5) }; console.log(`${k.padEnd(12)} ${String(v.length).padStart(3)} levels   5% ${q(0.05)}   10% ${q(0.1)}   25% ${q(0.25)}   middle ${q(0.5)} ms`); }
  fs.writeFileSync(path.join(ROOT, "knowledge", "levels", "rated_tightest.json"), JSON.stringify({ about: "tools/ratejudge.js tightest: the smallest ms of each rated level's 6 s parts (as ratejudge prints 'hand steady to N ms'), by rating; percentiles over levels", by: out }, null, 1) + "\n");
}
let REF = null; const ref = () => REF = REF || JSON.parse(fs.readFileSync(FILE, "utf8"));
// parts that follow each other in one mode and play alike, as one
function runs(P) { const o = []; for (const p of P) { const q = o[o.length - 1]; if (q && q.mode === p.mode && !p.empty && !q.empty && Math.abs(q.step - p.step) < 1.5) { const n = q.n; q.step = (q.step * n + p.step) / (n + 1); q.cps = (q.cps * n + p.cps) / (n + 1); q.ms = Math.min(q.ms, p.ms); q.lone = Math.max(q.lone, p.lone); q.b = p.b; q.n++; } else o.push({ ...p, n: 1 }); } return o; }
function say(name, d, full) {
  const M = ref(), j = J.judge(d, M), s = j.parts.map(p => p.step).sort((a, b) => a - b), lo = J.qn(s, 0.1), hi = J.qn(s, 0.9), same = M.levels.filter(l => Math.abs(l.y - j.step) <= 1), gap = mean(same.map(l => J.asStep(l.v[4], M.scale) - J.asStep(l.v[0], M.scale)));
  console.log(`${name}: ${j.name} (${j.step.toFixed(1)}), middle part ${R.stepName(J.qn(s, 0.5))}`); if (!full) return j;
  console.log(`  most like: ${j.like.slice(0, 5).map(l => `${l.name} (${R.stepName(l.step)})`).join(", ")}`);
  // what the reading is worth: what the real levels that read the same, unseen, are
  const same2 = (M.reads || []).filter(r => Math.abs(r[1] - j.step) <= 0.5), cnt = {}; for (const [y] of same2) { const k = R.stepName(y); cnt[k] = (cnt[k] || 0) + 1; }
  console.log(`  real levels that read so: ${Object.entries(cnt).sort((a, b) => R.stepOf(a[0]) - R.stepOf(b[0])).map(([k, n]) => `${n} ${k}`).join(", ") || "none"}`);
  for (const p of runs(j.parts)) console.log(`  ${p.a.toFixed(0).padStart(4)}-${p.b.toFixed(0).padEnd(4)} s ${p.empty ? "nothing to do" : `${p.mode.padEnd(7)} plays like a part of ${R.stepName(p.step).padEnd(13)} ${p.cps.toFixed(1)} clicks/s (usual ${(p.usual || 0).toFixed(1)}), hand steady to ${p.ms.toFixed(0)} ms${p.lone > 0.5 ? ", ONE tight click decides it" : ""}`}`);
  console.log(`  balance: its easy parts to its hard parts span ${(hi - lo).toFixed(1)} steps; rated levels near it ${gap.toFixed(1)}${hi - lo > gap * 1.4 ? "  <- UNEVEN" : ""}`);
  const air = j.parts.reduce((n, p) => n + (p.air || 0), 0), own = j.parts.reduce((n, p) => n + (p.own || 0), 0); j.own = air ? own / air : 0;
  if (air) console.log(`  path: ${Math.round(100 * j.own)}% of the ship / wave / swing inputs are the player's own rhythm, not told by the path (Clubstep 5, Theory of Everything 2 10, Deadlocked 11)${j.own > 0.18 ? "  <- SPAM: the path is not defined" : ""}`);
  const B = j.parts.filter(p => !p.empty), slow = B.filter(p => p.cps < 0.85 * p.usual), one = B.filter(p => p.lone > 0.5); console.log(`  clicking: ${slow.length} of ${B.length} parts click slower than such levels do; ${one.length} hang on one tight click (in real demons about half do, below them four in ten)`); return j;
}
module.exports = { ridge, say, ref, learn, levels, FILE, MAIN_STEP };
if (require.main === module) { const a = process.argv.slice(2).filter(x => !x.startsWith("--")); if (a[0] === "tightest") tightest(); else if (a[0] === "fit") fit(); else for (const f of a) { const { d } = require("./ratelevel.js").data(path.resolve(f), process.argv.includes("--again")); if (!d.ok) console.log(f + ": not measured, " + (d.stop && d.stop.why)); else say(path.basename(f, ".gdlvl"), d, a.length < 4); } }
