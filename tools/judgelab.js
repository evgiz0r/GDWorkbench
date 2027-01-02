// node tools/judgelab.js [--seed 1]   -- would this change make the neutral judge better? Variants of what it compares (VAR below: add one line), held out ten ways, in seconds
//   A gain counts only if it holds over seeds 1 to 4, on the starred levels and the demons. The blind set b1 is judged here too, never learned by lib/judge.js.
//   "id" is a control: a level's age says nothing about its play, so a feature that gains no more than "id" alone is only telling old from new.
"use strict";
const fs = require("fs"), path = require("path"), ROOT = path.join(__dirname, ".."), T = require("./ratejudge.js"), R = require("../lib/rating.js"), J = require("../lib/judge.js");
const i0 = process.argv.indexOf("--seed"), SEED = i0 < 0 ? 1 : +process.argv[i0 + 1], B = path.join(ROOT, "knowledge", "ladder", "blind_b1.json"), mean = a => a.reduce((s, x) => s + x, 0) / Math.max(1, a.length);
const old = T.levels(), seen = new Set(old.map(l => l.id)), blind = JSON.parse(fs.readFileSync(B, "utf8")).levels.filter(l => l.guess != null && !seen.has(l.id)).flatMap(l => { const f = path.join(ROOT, "local", "rated", "scored", l.id + ".json"); if (!fs.existsSync(f)) return []; const d = JSON.parse(fs.readFileSync(f, "utf8")); return [{ id: l.id, y: l.step, set: "blind", d, W: J.parts(d) }]; });
const L = old.concat(blind), F = new Map(L.map(l => [l, R.features(l.d)])), G = 10;
{ let q = SEED * 7919 + 1; const rnd = () => (q = q * 48271 % 2147483647) / 2147483647; for (let i = L.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [L[i], L[j]] = [L[j], L[i]]; } }
// v = the judge's own shape of a level (quantiles of its parts' hardness, hardest at [5], then length, mean, clicks after a change)
const VAR = { now: v => v, noHardest: v => v.filter((_, j) => j !== 5), hidden: (v, l) => v.concat(F.get(l).hidden || 0), steady: (v, l) => v.concat(F.get(l).steady), id: (v, l) => v.concat(typeof l.id === "number" ? Math.log10(l.id) : 6), hiddenId: (v, l) => v.concat(F.get(l).hidden || 0, typeof l.id === "number" ? Math.log10(l.id) : 6) };
const out = {}; for (const k in VAR) out[k] = [];
for (let g = 0; g < G; g++) { const tr = L.filter((_, i) => i % G !== g), te = L.filter((_, i) => i % G === g), P = T.learn(tr).part, S = new Map(L.map(l => [l, J.shape(l.d, P, l.W)]));
  for (const k in VAR) { const vs = tr.map(l => VAR[k](S.get(l), l)), sd = vs[0].map((_, j) => { const u = mean(vs.map(v => v[j])); return Math.sqrt(mean(vs.map(v => (v[j] - u) ** 2))) || 1; }), m = T.ridge(vs, tr.map(l => l.y), 10);
    for (const l of te) { const v = VAR[k](S.get(l), l), N = vs.map((q, t) => [Math.sqrt(q.reduce((s, x, j) => s + ((x - v[j]) / sd[j]) ** 2, 0)), tr[t].y]).sort((a, b) => a[0] - b[0]).slice(0, 12), w = N.map(q => 1 / (0.5 + q[0])); out[k].push([(N.reduce((s, q, i) => s + w[i] * q[1], 0) / w.reduce((a, b) => a + b, 0) + J.lin(m, v)) / 2 - l.y, l]); } } }
console.log(`${L.length} levels (${blind.length} of the blind set), seed ${SEED}: steps off`);
for (const k in out) { const s = f => mean(out[k].filter(x => f(x[1])).map(x => Math.abs(x[0]))).toFixed(3); console.log(`  ${k.padEnd(10)} all ${s(() => 1)}   2-9 stars ${s(l => l.y < 8)}   demons ${s(l => l.y >= 8)}   blind set ${s(l => l.set === "blind")}`); }
