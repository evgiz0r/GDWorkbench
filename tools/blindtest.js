// node tools/blindtest.js draw --name b1 [--per 60] [--seed 7] [--steps 2,3,..9]   -- fresh rated levels the judge never learned from (not in rated_set.json, not ours, no main levels), shuffled, WITHOUT their ratings -> local/rated/blind/b1.json
// GDLM_RATEDSET=local/rated/blind/b1.json node tools/ratedlevels.js fetch ; the same with tools/ratedscore.js --jobs 4 --cap 20   -- their files, then our solver's play of each
// node tools/blindtest.js guess --name b1      -- the judge's word on each one that was played -> knowledge/ladder/blind_b1.json (commit it BEFORE the next step: that is the proof)
// node tools/blindtest.js compare --name b1    -- only now the public ratings are looked up: how far off, by rating, the biggest misses, how many never got a play
//   Evgeni 2027-01-02: "if we take a lot of rated levels ... not the main levels, maybe just a bunch of starred levels, and see how we judge them without knowing their difficulty beforehand".
//   The levels are drawn evenly over the ratings by a script, so nobody reads which is which. Any rated level of any popularity may be drawn. Test: node tests/blindtest.js
"use strict";
const fs = require("fs"), path = require("path"), ROOT = path.join(__dirname, ".."), RL = require("./ratedlevels.js"), R = require("../lib/rating.js"), J = require("../lib/judge.js");
const arg = (k, d) => { const i = process.argv.indexOf("--" + k); return i < 0 ? d : process.argv[i + 1]; };
const mean = a => a.reduce((s, x) => s + x, 0) / Math.max(1, a.length), r2 = x => Math.round(x * 100) / 100, pct = (a, f) => Math.round(100 * a.filter(f).length / Math.max(1, a.length));
function ranks(v) { const o = v.map((x, i) => [x, i]).sort((a, b) => a[0] - b[0]), r = []; for (let i = 0; i < o.length;) { let j = i; while (j + 1 < o.length && o[j + 1][0] === o[i][0]) j++; for (let k = i; k <= j; k++) r[o[k][1]] = (i + j) / 2; i = j + 1; } return r; }
function spearman(a, b) { const x = ranks(a), y = ranks(b), mx = mean(x), my = mean(y); let n = 0, p = 0, q = 0; x.forEach((v, i) => { n += (v - mx) * (y[i] - my); p += (v - mx) ** 2; q += (y[i] - my) ** 2; }); return n / Math.sqrt(p * q || 1); }
async function table() { const M = new Map(); for await (const l of RL.lines(path.join(RL.DIR, "meta2026.jsonl"))) { const r = RL.rating(JSON.parse(l)); r.src = "2026"; if (RL.STEPS.includes(r.step) && r.len < 5) M.set(r.id, r); } return M; }
// the numbers of a finished test: rows = [{ step: the public rating 0..12, guess }]
function score(rows, flat) {
  const off = rows.map(q => Math.abs(q.guess - q.step)), by = {}; for (const q of rows) (by[q.step] = by[q.step] || []).push(q);
  return { levels: rows.length, off: r2(mean(off)), within1: pct(off, x => x <= 1), within2: pct(off, x => x <= 2), rank: r2(spearman(rows.map(q => q.guess), rows.map(q => q.step))), flat: r2(mean(rows.map(q => Math.abs(q.step - flat)))),
    by: Object.fromEntries(Object.entries(by).map(([s, q]) => [R.STEPS[s], { levels: q.length, guessed: r2(mean(q.map(x => x.guess))), lean: r2(mean(q.map(x => x.guess - x.step))), off: r2(mean(q.map(x => Math.abs(x.guess - x.step)))), within1: pct(q, x => Math.abs(x.guess - x.step) <= 1), within2: pct(q, x => Math.abs(x.guess - x.step) <= 2) }])) };
}
async function main() {
  const cmd = process.argv[2], name = arg("name", "b1"), D = path.join(ROOT, "local", "rated", "blind"), F = path.join(D, name + ".json"), G = path.join(ROOT, "knowledge", "ladder", `blind_${name}.json`), SC = path.join(ROOT, "local", "rated", "scored");
  if (cmd === "draw") {
    const M = await table(), K = path.join(ROOT, "knowledge", "ladder"), no = new Set(JSON.parse(fs.readFileSync(path.join(ROOT, "knowledge", "levels", "rated_set.json"), "utf8")).levels.map(r => r.id));
    for (const f of fs.readdirSync(path.join(K, "routes")).concat(fs.readdirSync(path.join(K, "gdruns")))) { const m = /(\d{3,})/.exec(f); if (m) no.add(+m[1]); }
    let seed = +arg("seed", 7); const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }, out = [], per = +arg("per", 60);
    for (const st of arg("steps", "2,3,4,5,6,7,8,9").split(",")) { const c = [...M.values()].filter(r => r.step === st && !r.two && !no.has(r.id) && r.len >= 1 && r.objects < 60000).sort((a, b) => a.id - b.id); for (let i = 0; i < per && c.length; i++) out.push(c.splice(Math.floor(rnd() * c.length), 1)[0]); }
    for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
    fs.mkdirSync(D, { recursive: true }); fs.writeFileSync(F, JSON.stringify({ about: "drawn for a blind test; no ratings here", levels: out.map(r => ({ id: r.id, name: r.name, src: r.src, set: "blind" })) }, null, 1)); console.log(out.length, "levels drawn ->", path.relative(ROOT, F));
  } else if (cmd === "guess") {
    const M = JSON.parse(fs.readFileSync(path.join(ROOT, "knowledge", "judge_ref.json"), "utf8")), L = JSON.parse(fs.readFileSync(F, "utf8")).levels, known = new Set(M.levels.map(l => String(l.id))), out = [];
    for (const l of L) { if (known.has(String(l.id))) throw new Error("the judge learned from " + l.id); let d = null; try { d = JSON.parse(fs.readFileSync(path.join(SC, l.id + ".json"), "utf8")); } catch (e) { /* not played */ }
      if (!d) { out.push({ id: l.id, name: l.name, guess: null, why: "not tried" }); continue; } if (!d.ok || !d.acts || d.acts.length < 6) { out.push({ id: l.id, name: l.name, guess: null, why: d.ok ? "hardly any clicks" : "no play", at: d.stop && d.stop.at }); continue; }
      const j = J.judge(d, M), w = j.parts.filter(p => !p.empty).sort((a, b) => b.step - a.step)[0], f = R.features(d); out.push({ id: l.id, name: l.name, guess: r2(j.step), secs: Math.round(d.secs), cps: r2(f.cps), ms: Math.round(10 ** -f.tight), hard: w && `${w.mode} ${w.a} s`, hidden: d.hidden || 0 }); }
    fs.writeFileSync(G, JSON.stringify({ about: "blind test (tools/blindtest.js): the judge's guesses, written before any public rating was looked up; a step: 0 = 2 stars .. 7 = 9 stars, 8 = easy demon ..", at: new Date().toISOString(), learned: M.levels.length, levels: out }).replace(/\{"id"/g, "\n{\"id\"") + "\n");
    console.log(out.filter(q => q.guess != null).length, "guesses of", out.length, "->", path.relative(ROOT, G));
  } else if (cmd === "compare") {
    const g = JSON.parse(fs.readFileSync(G, "utf8")), T = await table(); for (const q of g.levels) q.step = R.STEPS.indexOf(T.get(q.id).step);
    const rows = g.levels.filter(q => q.guess != null), all = g.levels.filter(q => q.why !== "not tried"), S = score(rows, mean(rows.map(q => q.step))); S.tried = all.length; S.noPlay = all.length - rows.length;
    for (const k in S.by) { const a = all.filter(q => R.STEPS[q.step] === k); S.by[k].tried = a.length; }
    console.log(`${S.levels} levels guessed blind (${S.noPlay} of ${S.tried} dropped out: our solver has no play of them)\n${S.off} steps off on average; within one ${S.within1}%, within two ${S.within2}%; rank ${S.rank}; always saying the middle would be ${S.flat} off`);
    for (const k of R.STEPS) if (S.by[k]) { const b = S.by[k]; console.log(`  ${k.padEnd(7)} ${String(b.levels).padStart(3)} of ${b.tried} played   guessed ${R.stepName(b.guessed)} (${b.guessed}, real ${R.STEPS.indexOf(k)})   off ${b.off}   within one ${b.within1}%  two ${b.within2}%`); }
    console.log("biggest misses:"); for (const q of rows.slice().sort((a, b) => Math.abs(b.guess - b.step) - Math.abs(a.guess - a.step)).slice(0, +arg("misses", 14))) console.log(`  ${q.name} (${q.id}): real ${R.STEPS[q.step]}, guessed ${R.stepName(q.guess)} (${q.guess})   ${q.secs} s, ${q.cps} clicks/s, tightest ${q.ms} ms, hardest ${q.hard}, hidden ${q.hidden}`);
    g.result = S; fs.writeFileSync(G, JSON.stringify(g).replace(/\{"id"/g, "\n{\"id\"") + "\n");
  } else console.log(fs.readFileSync(__filename, "utf8").split("\n").filter(l => l.startsWith("//")).join("\n"));
}
module.exports = { score, spearman };
if (require.main === module) main();
