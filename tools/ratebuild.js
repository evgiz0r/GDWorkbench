// node tools/ratebuild.js <brief.types.json with "rating"> [--jobs 4] [--tries 3] [--section 1,4] [--align-passes 1] [--no-build]   -- a level built to its rating, measured, and corrected until it is there
//   typebuild --run -> the neutral judge (tools/ratejudge.js: it sees only the play, never the rating wanted) on what came out -> when the level is more than half a step off, or a part is over two steps from
//   what it was asked, those parts are asked for more or less (sections[i].ratingShift, kept in the brief) and built again, the rest left alone.
//   "judgeAim": a step (9 = medium demon) to land on instead of the rating's own: Evgeni feels a level about a step under the judge
//   (GDLM 141 v1: judged easy demon, "even like insane"), so a level asked as a medium demon is built to 9.8.
//   Each round's line goes to local/rated/builds.jsonl. The level does NOT go to the viewer by itself: look at it first (CLAUDE.md "Look before you put").
"use strict";
const fs = require("fs"), path = require("path"), cp = require("child_process"), ROOT = path.join(__dirname, ".."), R = require("../lib/rating.js");
const arg = (k, d) => { const i = process.argv.indexOf("--" + k); return i < 0 ? d : process.argv[i + 1]; };
// one part of the level as the judge sees it, slow clicking and a lone tight click taken off (tools/ratesections.js `felt`)
function part(d, a, b) { const q = { ...d, secs: b - a, acts: d.acts.filter(x => x[0] / 240 >= a && x[0] / 240 < b), fly: (d.fly || []).filter(f => f[0] + 0.5 >= a && f[0] + 0.5 < b) }; if (!q.acts.length) return null; const t0 = q.acts[0][0] / 240 - 0.5; q.secs = b - t0; const r = require("./ratesections.js").judged(q); return r && r.felt; }
function main() {
  const f = path.resolve(process.argv[2]), brief = () => JSON.parse(fs.readFileSync(f, "utf8")), tries = +arg("tries", 3), want = brief().judgeAim ?? R.stepOf(brief().rating), RL = require("./ratelevel.js"), JU = require("./ratejudge.js"), level = path.join(ROOT, "levels", require("./make.js").slug(brief().name) + ".gdlvl"); let redo = arg("section") ? arg("section").split(",") : null;   // --section 1,4 (from 1, as this prints them; typebuild counts from 0): the first round makes only those parts again
  for (let t = 1; t <= tries; t++) {
    if (!process.argv.includes("--no-build") || t > 1) { const a = ["tools/typebuild.js", path.relative(ROOT, f), "--run", "--jobs", arg("jobs", "4"), ...(arg("align-passes") ? ["--align-passes", arg("align-passes")] : []), ...(redo ? ["--section", redo.map(x => x - 1).join(",")] : [])]; console.log("== round", t, a.join(" ")); const t0 = Date.now(), r = cp.spawnSync(process.execPath, a, { cwd: ROOT, stdio: ["ignore", "inherit", "inherit"], windowsHide: true, maxBuffer: 1e9 }); console.log(`== built in ${((Date.now() - t0) / 60000).toFixed(1)} min`); if (r.status) { process.exitCode = r.status; console.log("== the build failed"); return; } }
    if (!process.argv.includes("--no-build") || t > 1) cp.spawnSync(process.execPath, ["tools/flycalm.js", path.relative(ROOT, level), "--saved", "--write"], { cwd: ROOT, stdio: ["ignore", "inherit", "inherit"], windowsHide: true });   // (the route as a person flies it, not as the joins were mended)
    const { d } = RL.data(level, true); if (!d.ok) { console.log("== not measured:", d.stop && d.stop.why); process.exitCode = 2; return; }
    const r = JU.say(path.basename(level, ".gdlvl"), d, true), b = brief(), P = require("./typebuild.js").plan(b), off = r.step - want, parts = P.secs.map(s => ({ i: s.i, mode: s.mode, a: s.t0, b: s.t1, ask: s.ratingAsk, got: part(d, s.t0, s.t1) }));
    console.log(`== ${b.name}: asked ${R.stepName(want)}, came out ${r.name} (${r.step.toFixed(1)}, ${off >= 0 ? "+" : ""}${off.toFixed(1)} steps)`); for (const p of parts) console.log(`   s${p.i + 1} ${p.mode} ${p.a.toFixed(1)}-${p.b.toFixed(1)} s: asked ${p.ask}, plays ${p.got == null ? "nothing" : p.got.toFixed(1)}`);
    // a part tighter than any of a real level of this rating is built again whatever the whole came out as (tools/ratesections.js tightest)
    const tight = require("./ratesections.js").tightParts(d, R.stepOf(brief().rating)), tooTight = p => tight.some(q => Math.min(q.b, p.b) - Math.max(q.a, p.a) > 2); for (const q of tight) console.log(`!! tighter than real levels of this rating: ${q.mode} ${q.a.toFixed(0)}-${q.b.toFixed(0)} s, a hand of ${q.ms} ms (their tightest are ${q.floor} and up)`);
    fs.appendFileSync(path.join(ROOT, "local", "rated", "builds.jsonl"), JSON.stringify({ at: new Date().toISOString(), name: b.name, want, step: +r.step.toFixed(2), parts }) + "\n");
    if (t === tries) break;
    // what the parts do not explain (`rest`: the whole came out easier or harder than its parts) is shared by all of them, then each part's own miss
    const own = parts.filter(p => p.got != null), rest = off - own.reduce((a, p) => a + p.got - p.ask, 0) / Math.max(1, own.length), miss = p => p.got - p.ask + rest;
    const wrong = Math.abs(off) <= 0.7 ? own.filter(p => Math.abs(p.got - p.ask) > 2) : own.filter(p => Math.sign(miss(p)) === Math.sign(off) && Math.abs(miss(p)) > 0.7); for (const p of own) if (tooTight(p) && !wrong.includes(p)) wrong.push(p); if (!wrong.length) break;
    b.sections = b.sections || []; P.secs.forEach(q => { if (q.way) (b.sections[q.i] = b.sections[q.i] || {}).way = q.way; }); for (const p of wrong) { const s = b.sections[p.i] = b.sections[p.i] || {}; s.ratingShift = +Math.max(-5, Math.min(5, (s.ratingShift || 0) - 0.8 * (tooTight(p) ? Math.max(1, miss(p)) : miss(p)))).toFixed(2); delete s.way; } fs.writeFileSync(f, JSON.stringify(b, null, 1) + "\n"); redo = wrong.map(p => p.i + 1);
  }
}
module.exports = { part };
if (require.main === module) main();
