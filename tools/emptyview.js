// node tools/emptyview.js <level.gdlvl ...> | all [--series] [--json]   -- empty views: stretches where the screen is mostly sky
//
// Evgeni 2026-11-30 on the Hellgate deco chunk: "some very empty sections - as a rule we need to check for such, and think how
// to add more deco or structures". Walks the run as the viewer draws it (tools/sceneview.js: the route, lib/vfx.js alphas and
// moves, GD's camera) every 0.25 s and rasters the view in 30-unit cells. A cell is FILLED when an object on the play layers
// (z B2 and up: blocks, hazards, structure deco, props) covers it; the far background (B3-B5: sky, mountains, fog), soft glows
// and anything under 30% opacity do not count.
//   fill   share of the view's cells filled
//   hole   the biggest empty square in the view, in blocks (a 6x6 hole is a big patch of bare sky)
// EMPTY = 1 s+ where fill < FILL (0.65) and the biggest hole is HOLE (5) blocks or more (0.6 / 6 on round 5, tightened on round 8: "some places still bit empty"; set on round 5 of the chunk: his
// screenshot of a bare stretch reads hole 6-7, fill 43-51%; the filled stretches read hole 2-4; the view is ~18 x 11 blocks). The signature overlay is left out.
// check(file) -> {name, median, runs: [{t0, t1, fill, hole}], issues}; rules.js "empty views".
"use strict";
if (require.main === module) require("./heavy.js").claim();
const fs = require("fs"), path = require("path");
const SV = require("./sceneview.js"), { ONE } = require("./io.js");
const STEP = 0.25, CELL = 30, FILL = 0.65, HOLE = 5, MIN_S = 1;
// soft glows and light disks (1764 / 1765, 1886-1890 glows, 1293 gradient shading) light the scene but are not things in it
const GLOW = new Set([1764, 1765, 1886, 1887, 1888, 1889, 1890, 1293]);
const isSig = q => { const p = q.props || {}, ch = +(p[21] || 0), gs = String(p[57] || "").split(".").map(Number); return (ch >= 976 && ch <= 989) || gs.some(g => g >= 960 && g <= 969); };

function sampleAt(P, t) {
  const st = P.state(t), v = P.view(t, st), list = P.inView(t, st, v).filter(e => e.z >= 1 && e.a >= 0.3 && !GLOW.has(e.q.id) && !isSig(P.objs[e.i]));
  const nx = Math.max(1, Math.round((v.x1 - v.x0) / CELL)), ny = Math.max(1, Math.round((v.y1 - v.y0) / CELL)), f = new Uint8Array(nx * ny);
  for (const e of list) { const i0 = Math.max(0, Math.floor((e.q.x - e.w - v.x0) / CELL)), i1 = Math.min(nx - 1, Math.floor((e.q.x + e.w - v.x0) / CELL));
    const j0 = Math.max(0, Math.floor((e.q.y - e.h - v.y0) / CELL)), j1 = Math.min(ny - 1, Math.floor((e.q.y + e.h - v.y0) / CELL));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) f[j * nx + i] = 1; }
  let n = 0; for (const c of f) n += c;
  // biggest empty square (dynamic programming over the grid)
  const dp = new Uint16Array(nx * ny); let hole = 0;
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const c = j * nx + i; if (f[c]) continue;
    dp[c] = (i && j) ? 1 + Math.min(dp[c - 1], dp[c - nx], dp[c - nx - 1]) : 1; if (dp[c] > hole) hole = dp[c]; }
  return { t, fill: n / f.length, hole };
}

function check(file, o = {}) {
  const P = SV.prepare(file, o), T = P.endT, out = { name: P.R.name, file, endT: +T.toFixed(2), runs: [], issues: [], series: [] };
  for (let t = 0.5; t <= T - 0.25; t += STEP) if (ONE.inSec(t)) out.series.push(sampleAt(P, t));
  if (!out.series.length) return out;
  const fs_ = out.series.map(s => s.fill).sort((a, b) => a - b); out.median = +fs_[Math.floor(fs_.length / 2)].toFixed(3);
  const bad = s => s.fill < FILL && s.hole >= HOLE;
  let run = null;
  for (const s of out.series.concat([{ t: T + 1, fill: 1, hole: 0 }])) {
    if (bad(s)) { if (!run) run = { t0: s.t, t1: s.t, fill: s.fill, hole: s.hole }; run.t1 = s.t; run.fill = Math.min(run.fill, s.fill); run.hole = Math.max(run.hole, s.hole); }
    else if (run) { if (run.t1 - run.t0 + STEP >= MIN_S) out.runs.push(run); run = null; } }
  for (const r of out.runs) out.issues.push(`EMPTY ${r.t0.toFixed(1)}-${(r.t1 + STEP).toFixed(1)} s: ${Math.round(r.fill * 100)}% of the view filled, a ${r.hole}x${r.hole} block hole of bare sky (level median ${Math.round(out.median * 100)}%): add structures, hanging deco or set pieces there`);
  return out;
}
module.exports = { check, FILL, HOLE };

if (require.main === module) {
  const a = process.argv.slice(2), json = a.includes("--json"), series = a.includes("--series");
  let files = a.filter(x => !x.startsWith("--"));
  if (!files.length) { console.log(fs.readFileSync(__filename, "utf8").split("\n").filter(l => l.startsWith("//")).join("\n")); process.exit(1); }
  if (files[0] === "all") files = fs.readdirSync(path.join(__dirname, "..", "levels")).filter(f => /^gdlm_.*\.gdlvl$/.test(f)).map(f => "levels/" + f);
  let bad = 0;
  for (const f of files) { let r; try { r = check(f); } catch (e) { console.log(`${f}: error ${e.message}`); continue; }
    if (json) { const { series: s, ...rest } = r; console.log(JSON.stringify(rest)); continue; }
    if (r.issues.length) bad++;
    console.log(`${r.issues.length ? "!!" : "ok"} ${r.name} (${r.endT} s, median fill ${Math.round((r.median || 0) * 100)}%)`);
    for (const s of r.issues) console.log("   " + s);
    if (series) console.log("   " + r.series.filter((s, i) => i % 2 === 0).map(s => `${s.t.toFixed(1)}:${Math.round(s.fill * 100)}/${s.hole}`).join(" ")); }
  if (!json) console.log(`${bad} of ${files.length} with an empty view`);
}
