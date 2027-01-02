// node tools/levelscheme.js <id | name> ...          -- the difficulty scheme of a level we cleared: every section, its hardest clicks and why, against its public rating
// node tools/levelscheme.js all [--write]            -- all of them: one line each, then what they teach together; --write -> knowledge/ladder/schemes.json and schemes.md
//   Evgeni 2027-01-02: "not just solving, but the point is to understand ... extract some kind of a difficulty scheme of a level, section, and whatever jumps".
//   Reads the measured plays (tools/ratedscore.js: local/rated/scored/*, knowledge/levels/rated_cleared.json.gz, rated_mains.json.gz); judges with lib/judge.js and lib/rating.js.
//   A level is never judged beside itself. DETOUR = a section that plays over DETOUR steps harder than the public rating: players do not meet that, so our route likely
//   goes another way there than the one meant (or the simulation is wrong): look at a showcase before believing it. Test: node tests/levelscheme.js
"use strict";
const fs = require("fs"), path = require("path"), zlib = require("zlib"), ROOT = path.join(__dirname, ".."), R = require("../lib/rating.js"), J = require("../lib/judge.js");
const K = path.join(ROOT, "knowledge"), DETOUR = 4, r1 = x => Math.round(x * 10) / 10, gz = f => fs.existsSync(f) ? JSON.parse(zlib.gunzipSync(fs.readFileSync(f)).toString("utf8")) : [];
// every measured level with its public rating as a step (null = not known)
function load() {
  const S = new Map(JSON.parse(fs.readFileSync(path.join(K, "levels", "rated_set.json"), "utf8")).levels.map(l => [+l.id, l])), M = new Map(), D = path.join(ROOT, "local", "rated", "scored"), STEP = require("./ratejudge.js").MAIN_STEP;
  for (const d of gz(path.join(K, "levels", "rated_cleared.json.gz"))) if (d.ok) M.set(+d.id, d);
  if (fs.existsSync(D)) for (const f of fs.readdirSync(D)) try { const d = JSON.parse(fs.readFileSync(path.join(D, f), "utf8")), was = M.get(+d.id); if (d.ok) M.set(+d.id, { gd: was && was.gd, ...d }); } catch (e) { /* being written */ }
  const out = [...M.values()].map(d => { const s = S.get(+d.id); return { id: +d.id, name: (s && s.name) || d.name || String(d.id), y: s ? R.STEPS.indexOf(String(s.step)) : null, set: s ? s.set : "ladder", d }; });
  for (const d of gz(path.join(K, "levels", "rated_mains.json.gz"))) if (d.ok) out.push({ id: "main" + d.n, name: d.name, y: STEP[d.n], set: "main", d });
  return out;
}
// neighbours in time of one mode make a section; its hardness is that of its hardest 6 s
function sections(P) { const out = []; for (const p of P) { if (p.empty) continue; const l = out[out.length - 1]; if (l && l.mode === p.mode && p.a - l.to < 0.1) { l.to = p.b; l.n.push(p.step); } else out.push({ from: p.a, to: p.b, mode: p.mode, n: [p.step] }); } return out.map(s => ({ from: r1(s.from), to: r1(s.to), mode: s.mode, step: r1(Math.max(...s.n)) })); }
function scheme(l, M) {
  const j = J.judge(l.d, M, l.id), C = R.chokes(l.d, 3), I = R.items(l.d), W = I.map(i => R.priced(i, C.steadyMs)), tot = W.reduce((a, b) => a + b, 0) || 1;
  const clicks = I.map((i, n) => ({ i, c: W[n] / tot })).filter(q => !q.i.fly).sort((a, b) => b.c - a.c).slice(0, 5).map(({ i, c }) => ({ t: r1(i.t), mode: i.mode, ms: Math.round(i.ms), share: Math.round(c * 1000) / 10 }));
  const P = j.parts.filter(p => !p.empty), hard = P.reduce((a, p) => p.step > a.step ? p : a, P[0]), mid = P.map(p => p.step).sort((a, b) => a - b)[P.length >> 1];
  return { id: l.id, name: l.name, rated: l.y, judged: r1(j.step), secs: Math.round(l.d.secs), hand: r1(C.steadyMs), plays: l.d.gd ? l.d.gd.plays : undefined, searchMin: l.d.gd ? l.d.gd.searchMin : undefined, middle: r1(mid), hardest: { from: r1(hard.a), to: r1(hard.b), mode: hard.mode, step: r1(hard.step) },
    parts: j.parts.map(p => p.empty ? null : [r1(p.step), p.mode]), sections: sections(j.parts), places: C.places.map(p => ({ from: p.from, to: p.to, mode: p.mode, share: Math.round(p.share * 100), why: p.why.map(w => w[0]), say: p.why.map(w => w[1]).join("; ") })), clicks,
    detour: l.y == null ? [] : P.filter(p => p.step > l.y + DETOUR && p.step >= 8).map(p => ({ from: r1(p.a), mode: p.mode, step: r1(p.step) })) };
}
const say = s => s == null ? "not rated" : R.stepName(s);
function show(s) {
  console.log(`\n${s.name} (${s.id}): players say ${say(s.rated)}, we read ${say(s.judged)} (${s.judged}); ${s.secs} s, ${s.hand} ms of hand spread allowed${s.plays ? `; ${s.plays} plays in GD, ${s.searchMin} min of search` : ""}`);
  console.log("  sections: " + s.sections.map(q => `${q.from}-${q.to} ${q.mode} ${q.step}`).join(" | "));
  for (const p of s.places) console.log(`  ${p.from}-${p.to} s, ${p.mode}: ${p.share} % of deaths: ${p.say}`);
  console.log("  hardest clicks: " + s.clicks.map(c => `${c.t} s ${c.mode} ${c.ms} ms (${c.share} %)`).join(", "));
  if (s.detour.length) console.log("  DETOUR? far harder than its rating: " + s.detour.map(d => `${d.from} s ${d.mode} ${d.step}`).join(", ") + " -- likely not the way meant: look at a showcase");
}
module.exports = { load, scheme, sections, DETOUR };
if (require.main === module) {
  const A = process.argv.slice(2), M = JSON.parse(fs.readFileSync(path.join(K, "judge_ref.json"), "utf8")), L = load();
  if (A[0] !== "all") { for (const a of A) { const l = L.find(q => String(q.id) === a) || L.find(q => q.name.toLowerCase().includes(a.toLowerCase())); if (l) show(scheme(l, M)); else console.log(a + ": not measured"); } }
  else {
    const S = L.filter(l => l.set === "ladder" || l.set === "main").map(l => scheme(l, M)).sort((a, b) => (b.judged - a.judged));
    for (const s of S) console.log(`${s.judged.toFixed(1).padStart(5)} ${say(s.rated).padEnd(14)} ${s.name.slice(0, 26).padEnd(27)} hardest ${s.hardest.step} ${s.hardest.mode} at ${s.hardest.from} s; worst place ${s.places[0] ? s.places[0].share + " % " + s.places[0].why.join("+") : "-"}${s.detour.length ? "  DETOUR? " + s.detour.map(d => d.from).join(",") : ""}`);
    if (A.includes("--write")) fs.writeFileSync(path.join(K, "ladder", "schemes.json"), "{\"about\":\"tools/levelscheme.js all --write: how hard each section of every level we cleared is, and its hardest clicks (steps: 0 = 2 stars .. 7 = 9 stars, 8 easy .. 12 extreme demon)\",\"levels\":[\n" + S.map(s => JSON.stringify(s)).join(",\n") + "\n]}\n");
  }
}
