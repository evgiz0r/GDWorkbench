// node tools/drawervs.js <levels/lab/gdlm_112_drawer_lab.probe.json> <probe attempt log .jsonl> [--run i]
//   GDLM 112 drawer lab (DRAWER.md): the real game's probe run against the sim, and is the drawing SEEN.
//   - the path: game vs sim per tick (sim step n - lag, y + 90: the log counts the ground's 90), teleports (which door), modes
//   - the helper (group 1990 Pip / 2990 Scrawl, needs the watch's "every" > 0): its lead over the player in s and its x on
//     screen (GD's view is ~569 units wide at 16:9, zoom 1): over ~560 = off the right edge, the player never sees it
//   - each watched chunk: when GD first draws it (opacity > 0 and in view: its screen x) and how long before the player gets there
//   The run is picked by the teleport out of the fork (Pip lands at path A, Scrawl at path B) unless --run is given.
//   First run 2026-12-09: both clear, the path agrees (mean 1.8 / 2.9 units), but the helper rides at screen x ~616-648 and
//   every chunk is first seen at the right edge (x ~560): the drawing happens off screen (DRAWER.md "GD run 1").
const fs = require("fs"), path = require("path");
const io = require("./io.js"), GD = io.GD;
const a = process.argv.slice(2), opt = k => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : null; };
const [PF, LOG] = a.filter((x, i) => !x.startsWith("--") && !(a[i - 1] || "").startsWith("--"));
if (!PF || !LOG) { console.log("usage: node tools/drawervs.js <probe.json> <attempt log>"); process.exit(1); }
const probe = JSON.parse(fs.readFileSync(PF, "utf8"));
const lvFile = PF.replace(/\.probe\.json$/, ".gdlvl");
const L = require("./shoot.js").levelOf(lvFile);
const lv = GD.parseLevel(L.levelStr), w = () => GD.makeWorld(lv.objects, lv.header);
const lines = fs.readFileSync(LOG, "utf8").trim().split(/\r?\n/).map(l => JSON.parse(l));
const ticks = lines.filter(l => l.t === "tick"), pl = new Map(ticks.map(t => [t.n, t.p]));
const end = lines.find(l => l.t === "end");
const jumps = (arr, X, Y) => { const o = []; for (let i = 1; i < arr.length; i++) if (Math.abs(X(arr[i]) - X(arr[i - 1])) > 60) o.push(i); return o; };
const gJ = jumps(ticks, t => t.p[0]).map(i => ({ n: ticks[i].n, x: ticks[i].p[0] }));
// which run: the sim run whose first teleport lands nearest the game's
const sims = probe.runs.map(r => GD.run(w(), r.events || r));
let ri = opt("--run") != null ? +opt("--run") : 0;
if (opt("--run") == null && gJ.length) { let best = 1e9; sims.forEach((s, i) => { const j = jumps(s.path, p => p.x)[0]; if (j != null) { const d = Math.abs(s.path[j].x - gJ[0].x); if (d < best) { best = d; ri = i; } } }); }
const sim = sims[ri], label = probe.runs[ri].label || "run " + ri;
console.log(`${label}: game ${end ? end.result : "cut"} at tick ${ticks.at(-1).n} x ${ticks.at(-1).p[0].toFixed(0)}; sim ${sim.done ? "clears" : "dies"} x ${sim.end.x.toFixed(0)}`);
console.log(`  teleports game: ${gJ.map(j => `n ${j.n} -> x ${j.x.toFixed(0)}`).join(", ")}; sim: ${jumps(sim.path, p => p.x).map(i => `t ${i} -> x ${sim.path[i].x.toFixed(0)}`).join(", ")}`);
let best = null;
for (const lag of [1, 2, 3, 4]) { let s = 0, k = 0, mx = 0, at = 0; for (const t of ticks) { const q = sim.path[t.n - lag]; if (!q) continue; const d = Math.hypot(q.x - t.p[0], q.y + 90 - t.p[1]); if (d > 120) continue; s += d; k++; if (d > mx) { mx = d; at = t.n; } }
  if (!best || s / k < best.mean) best = { lag, mean: s / k, mx, at }; }
console.log(`  path game vs sim (lag ${best.lag}, teleport ticks left out): mean ${best.mean.toFixed(2)} units, max ${best.mx.toFixed(1)} at n ${best.at} (x ${(pl.get(best.at) || [0])[0].toFixed(0)})`);
const objs = lines.filter(l => l.t === "objs");
if (!objs.length) { console.log("  no object lines (watch.every = 0): no helper / chunk timing"); process.exit(0); }
const VIEW = 569, groups = (probe.watch && probe.watch.groups) || [];
for (const hg of groups.filter(g => g % 1000 === 990)) {
  const rows = []; for (const l of objs) { const h = l.o.filter(o => o[0] === hg), p = pl.get(l.n); if (!h.length || !p) continue;
    const hx = h.reduce((s, o) => s + o[5], 0) / h.length; rows.push({ n: l.n, lead: (hx - p[0]) / 311.6, sx: hx - l.cam[0], moved: Math.abs(hx - h[0][3]) > 1 }); }
  const riding = rows.filter(r => r.moved && r.lead > 0.2 && r.lead < 3);
  const ld = riding.map(r => r.lead).sort((a, b) => a - b), spread = ld.length ? ld[Math.floor(ld.length * 0.9)] - ld[Math.floor(ld.length * 0.1)] : 9;
  if (!riding.length || spread > 0.3) { console.log(`  helper ${hg}: not riding with this player (the other path's helper)`); continue; }
  const sx = riding.map(r => r.sx).sort((a, b) => a - b), med = sx[sx.length >> 1];
  console.log(`  helper ${hg}: rides ${(riding.length * 6 / 240).toFixed(1)} s, lead ${riding[riding.length >> 1].lead.toFixed(2)} s, screen x median ${med.toFixed(0)} (min ${sx[0].toFixed(0)}) of ~${VIEW}: ${med > VIEW - 10 ? "OFF SCREEN" : "on screen"}`);
}
for (const g of groups.filter(g => g % 1000 !== 990)) {
  let first = null, minx = 1e9; for (const l of objs) for (const o of l.o) if (o[0] === g) { minx = Math.min(minx, o[5]); if (first == null && o[12] > 0 && o[13] === 1 && l.n > 600) first = { n: l.n, sx: o[5] - l.cam[0] }; }
  if (!first || first.sx > VIEW + 100) continue;   // the other path's chunk, drawn far off
  let reach = null; for (const t of ticks) if (t.n > first.n && t.p[0] >= minx - 15) { reach = t.n; break; }
  console.log(`  chunk ${g}: first drawn at n ${first.n}, screen x ${first.sx.toFixed(0)}${first.sx > VIEW - 30 ? " (the right edge)" : ""}, player there ${reach ? ((reach - first.n) / 240).toFixed(2) + " s later" : "never"}`);
}
