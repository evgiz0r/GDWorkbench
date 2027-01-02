// node tools/wallread.js <community id | level.gdlvl> <route.json> [--rating "easy demon"] [--win 12]   -- is the place where a route stops harder than players say the level is?
//   Cuts the level off just before the stop, measures the way there as tools/ratedscore.js measures a clear, and reads the last seconds with the neutral judge beside the level's public rating.
//   "the last part plays far harder than this level is": our way there is likely not the one meant -> watch a showcase (DIFFICULTY.md "Look before you search longer"), search again from before that part.
//   "no harder than the level is": the way is fine so far -> more search, or the physics at the stop. Evgeni 2027-01-02: "the judge ... guide the solver". Test: node tests/wallread.js
"use strict";
process.env.GDLM_ENDGD = process.env.GDLM_ENDGD || "1"; process.env.GDLM_WINPAR = process.env.GDLM_WINPAR || "0";
if (require.main === module) require("./heavy.js").claim();
const fs = require("fs"), path = require("path"), ROOT = path.join(__dirname, ".."), R = require("../lib/rating.js"), J = require("../lib/judge.js"), FAR = 3;
function read(id, route, o) {
  o = o || {}; const { GD, readGdlvl } = require("./io.js"), file = /\.gdlvl$/.test(id) ? id : path.join(ROOT, "local", "community", id + ".gdlvl"), ev = Array.isArray(route) ? route : route.events, L = readGdlvl(file);
  const w = GD.playWorld(GD.makeWorld(L.level.objects, L.level.header)), r = GD.run(w, ev), P = r.path, n = Math.max(1, P.length - 1 - (r.done && !r.dead ? 0 : 24)), x = GD.progressX(P[n]);   // (a tenth of a second before the death)
  const d = require("./ratedscore.js").one(id, 1, file, ev.filter(e => e.tick <= n), { endX: Math.min(w.endX, x) }); if (!d.ok) return { ok: false, why: d.stop && d.stop.why, x };
  const M = JSON.parse(fs.readFileSync(path.join(ROOT, "knowledge", "judge_ref.json"), "utf8")), set = JSON.parse(fs.readFileSync(path.join(ROOT, "knowledge", "levels", "rated_set.json"), "utf8")).levels.find(l => String(l.id) === String(id));
  const y = o.rating != null ? R.stepOf(o.rating) : set ? R.STEPS.indexOf(String(set.step)) : null, parts = J.judge(d, M, +id).parts.filter(p => !p.empty), last = parts.filter(p => p.b > d.secs - (o.win || 12)), worst = last.reduce((a, p) => p.step > a.step ? p : a, { step: -1 });
  return { ok: true, x, secs: d.secs, at: x / w.endX, rated: y, parts, worst, off: y == null ? null : worst.step - y, verdict: y == null ? "no public rating to hold it against" : worst.step - y > FAR ? "FAR HARDER than players say this level is: likely not the way meant -- watch a showcase, search again from before it" : "no harder than the level is: the way is fine so far -- more search, or the physics at the stop" };
}
module.exports = { read, FAR };
if (require.main === module) {
  const A = process.argv.slice(2), arg = (k, d) => { const i = A.indexOf("--" + k); return i < 0 ? d : A[i + 1]; }, q = read(A[0], JSON.parse(fs.readFileSync(A[1], "utf8")), { rating: arg("rating"), win: +arg("win", 12) });
  if (!q.ok) console.log("not measured: " + q.why); else { console.log(`stops at ${(100 * q.at).toFixed(1)} %, ${q.secs.toFixed(1)} s; players say ${q.rated == null ? "?" : R.stepName(q.rated)}`); for (const p of q.parts.slice(-5)) console.log(`  ${p.a.toFixed(0)}-${p.b.toFixed(0)} s ${p.mode}: plays like ${R.stepName(p.step)} (${p.step.toFixed(1)}), hand steady to ${p.ms.toFixed(0)} ms${p.lone > 0.5 ? ", one click decides it" : ""}`); console.log(q.verdict); }
}
