// node tools/flowcheck.js <level.gdlvl ...> [--json]   -- does a level's play change and move as real levels do
//
// Evgeni 2026-12-23 on the full Hellgate: the spider and ball "almost all the time" cross the whole screen, waves slide, the dash
// orbs are too hard, slow and dynamic sections are not balanced, the end has no play. Measured against 59 newer rated levels and
// the later main levels (tools/playflow.js -> knowledge/levels/play_flow.json, knowledge/levels/play_flow.md):
//   SAME     over 12 s with no change of mode, gravity, speed, size or dual; or a level whose changes come 7 s+ apart (median; 4 s
//            until his verdict of 2026-12-23: "some things are just way too short")
//   JOINS    every change sits at a mode change and nothing happens inside the sections (under INSIDE changes per 10 s there)
//   FLAT     a stretch that moves level more than 9 in 10 real stretches of its mode do (rolling / sliding with nothing to do)
//   SWEEPS   ball / spider: moves longer than in 9 of 10 real stretches: full-screen crossings, no short ones mid-screen
//   RELEASE  a dash that must be let go within 120 ms of the plan: real dashes are safe to hold on 300 ms+ too long
//   EVEN     the busiest tenth under 1.3 times the median tenth: no build, no rest
//   TAIL     over 4 s from the last press to the end
//   ZOOM     60 s+ and under 10% of it zoomed out: real 2.2 levels spend about half there
//   SHORT    a mode, a mini or a speed that lasts under 3.5 s AND under 4 clicks: "mini game sections with like one click ... we don't
//            have to make every gameplay like 2 clicks and then switch" (Evgeni 2026-12-23, on the full Hellgate). HIS WORD WINS over
//            the real levels' averages, which switch faster. The level's first and last run are left out
//   BACK     gravity flipped by a portal and back again within 3 clicks (cube, robot, ship, UFO, wave): "moving back and forth, gravity
//            portals are just really annoying"
// Warnings: a level may break one with a reason. Needs the level's route. check(file) -> {issues, row}; rules.js "play flow".
"use strict";
const path = require("path"), REF = path.join(__dirname, "../knowledge/levels/play_flow.json");
const SHORT_S = 3.5, SHORT_N = 4, BACK_N = 3, SAME = 12, SAME_MED = 7, LATE = 120, EVEN = 1.3, TAIL = 4, WIDE = 0.1, INSIDE = 0.5;
function issuesOf(row, ref = JSON.parse(require("fs").readFileSync(REF, "utf8")).real) {
  const R = row.route, out = []; if (!R || R.inputs < 3) return out;   // an auto level, or no route
  if (R.secs >= 30 && R.same.med > SAME_MED) out.push(`SAME: a change every ${R.same.med} s (median), real levels ${ref.sameMed} s`);
  const IN = row.layout.inside, ins = IN.gravity + IN.speed + IN.size;
  if (row.layout.section.n > 2 && ins < INSIDE) out.push(`JOINS: ${ins.toFixed(2)} gravity / speed / size changes per 10 s inside sections, real levels ${ref.inside.all}: everything changes only at the joins`);
  for (const g of R.same.long || []) out.push(`SAME: ${g.secs} s with no change of mode, gravity, speed or size from ${g.t} s`);
  for (const q of R.runs || []) if (!q.edge && q.secs < SHORT_S && q.clicks < SHORT_N) out.push(`SHORT: ${q.kind} ${q.is} at ${q.t} s lasts ${q.secs} s with ${q.clicks} click${q.clicks === 1 ? "" : "s"} (want ${SHORT_S} s or ${SHORT_N} clicks)`);
  { const G = R.turns || []; for (let i = 1; i < G.length; i++) { const k = G[i - 1].clicks - G[i].clicks; if (k < BACK_N && G[i].t - G[i - 1].t < SHORT_S) { out.push(`BACK: gravity turned at ${G[i - 1].t} s and back at ${G[i].t} s, ${k} click${k === 1 ? "" : "s"} between`); i++; } } }
  for (const s of R.stretches) { const m = (ref.byMode[s.mode] || {}).spread; if (!m || s.secs < 2) continue;
    const f = Math.max(0.08, m.flat[4]); if (s.flat > f) out.push(`FLAT: ${s.mode} at ${s.t} s: level ${Math.round(s.flat * 100)}% of ${s.secs} s, real ${Math.round(m.flat[2] * 100)}% (9 in 10 under ${Math.round(f * 100)}%)`);
    if (/ball|spider/.test(s.mode) && s.sweep > m.sweep[4]) out.push(`SWEEPS: ${s.mode} at ${s.t} s: moves of ${s.sweep} blocks (median), real ${m.sweep[2]} (9 in 10 under ${m.sweep[4]})`); }
  for (const d of R.dashes) if (d.relLate != null && d.relLate < LATE) out.push(`RELEASE: the dash at ${d.t} s must be let go within ${d.relLate} ms of the plan (want ${LATE}+)`);
  const e = R.energy.slice().sort((a, b) => a - b); if (R.done && R.secs >= 60 && e[9] < EVEN * e[5]) out.push(`EVEN: the busiest tenth is ${(e[9] / e[5]).toFixed(2)} times the median one, real ${ref.peak}`);
  if (R.ends && R.ends.tail > TAIL) out.push(`TAIL: ${R.ends.tail} s from the last press to the end, real ${ref.ends ? ref.ends.tail : 2.5} s`);
  if (row.layout.secs >= 60 && row.layout.zoom.wide < WIDE && !row.layout.camera.static) out.push(`ZOOM: zoomed out ${Math.round(row.layout.zoom.wide * 100)}% of the level, real 2.2 levels about half`);
  return out;
}
function check(file) { const row = require("./playflow.js").measure(file); return { issues: issuesOf(row), row }; }
module.exports = { check, issuesOf };
if (require.main === module) {
  const files = process.argv.slice(2).filter(x => !x.startsWith("--"));
  if (!files.length) { console.log(require("fs").readFileSync(__filename, "utf8").split("\n").filter(l => l.startsWith("//")).join("\n")); process.exit(1); }
  for (const f of files) { const r = check(f); if (process.argv.includes("--json")) { console.log(JSON.stringify({ file: f, issues: r.issues })); continue; }
    console.log(`${path.basename(f)}: ${r.row.route ? r.issues.length + " notes" : "no route"}`); for (const i of r.issues) console.log("  " + i); }
}
