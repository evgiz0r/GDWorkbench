// node tools/clickdensity.js <level.gdlvl ...> [--min 0.75] [--join 1.6] [--doors]   -- sections with almost no clicks, and long no-click joins
//
// Evgeni 2026-12-01 on TowerOfSkill v19: "some sections have almost no clicks", "too much dead space", "connectors still bit too
// big. maybe we finish the layout way after the last jump lands" (2 presses in 2.8-3.6 s stretches, 1.5-2.2 s with no click
// across each join). Along the saved route, per mode stretch (2 s+; a run-in after a teleport or the level start counts from the
// first press):
//   SPARSE   presses a second under --min (0.75; generators hold each tier to typebuild.js MIN_PPS, 0.9 hard .. 1.4 extreme)
//   JOIN     the no-click stretch across a mode change (the last press before it to the first after) over --join s (1.6)
// Auto levels (no presses) are skipped. check(file, o) -> {stretches, issues}; rules.js "click density".
"use strict";
const path = require("path");
const MIN = 0.75, JOIN = 1.6;
function check(file, o = {}) {
  const { GD, readGdlvl } = require("./io.js"), L = readGdlvl(file), R = require("./shiproom.js").routeOf(L, file);
  const out = { stretches: [], issues: [] }; if (!R) return out;
  const ev = R.events.filter(e => typeof e === "object"), pr = ev.filter(e => e.type === "press").map(e => e.tick);
  if (pr.length < 3) return out;
  const r = GD.run(GD.makeWorld(L.level.objects, L.level.header), ev), P = r.path, st = [];
  let cur = null, last = null;
  P.forEach((s, i) => { const w = GD.worldXY(s), jump = last != null && Math.hypot(w[0] - last[0], w[1] - last[1]) > 120; last = w;   // a teleport starts a new stretch
    if (!cur || cur.mode !== s.mode || jump) { cur = { mode: s.mode, a: i, b: i, tp: jump || i === 0 }; st.push(cur); } cur.b = i; });
  const min = o.min ?? MIN, join = o.join ?? JOIN;
  st.forEach((s, k) => { const p = pr.filter(t => t >= s.a && t <= s.b); const a = s.tp && p.length ? p[0] : s.a, d = (s.b - a) / 240;
    if (!p.length && s === st[st.length - 1]) return;   // the run-out after the last press
    const pps = d > 0 ? p.length / d : 0, x = Math.round(GD.worldXY(P[s.a])[0] / 30);
    out.stretches.push({ mode: s.mode, t: +(s.a / 240).toFixed(2), secs: +d.toFixed(2), presses: p.length, pps: +pps.toFixed(2), block: x });
    if (d >= 2 && pps < min) out.issues.push(`SPARSE: ${s.mode} at ${(s.a / 240).toFixed(1)} s (block ${x}): ${p.length} presses in ${d.toFixed(1)} s (${pps.toFixed(2)}/s, want ${min}+)`);
    if (k > 0 && (!s.tp || o.doors)) { const before = pr.filter(t => t < s.a).pop(), after = pr.find(t => t >= s.a);
      if (before != null && after != null && (after - before) / 240 > join) out.issues.push(`JOIN: into ${s.mode}${s.tp ? " (door)" : ""} at ${(s.a / 240).toFixed(1)} s (block ${x}): ${((after - before) / 240).toFixed(2)} s with no click across it (want ${join} or less)`); } });
  return out;
}
module.exports = { check, MIN, JOIN };
if (require.main === module) {
  const a = process.argv.slice(2), files = a.filter(f => f.endsWith(".gdlvl")), opt = k => { const i = a.indexOf(k); return i >= 0 ? +a[i + 1] : undefined; };
  let bad = 0;
  for (const f of files) { const r = check(f, { min: opt("--min"), join: opt("--join"), doors: a.includes("--doors") });
    console.log(`${r.issues.length ? "!!" : "ok"} ${path.basename(f)}: ${r.stretches.length} stretch(es)`);
    for (const s of r.stretches) console.log(`   ${s.mode.padEnd(7)} ${String(s.t).padStart(6)} s  ${String(s.presses).padStart(2)} presses in ${s.secs} s = ${s.pps}/s`);
    for (const i of r.issues) console.log("   " + i); bad += r.issues.length; }
  process.exitCode = bad ? 1 : 0;
}
