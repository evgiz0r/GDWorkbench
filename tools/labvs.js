// node tools/labvs.js <lab.probe.json> [attempt log .jsonl]   -- a lab level's stations, the real game against the sim's prediction
//   The lab's .probe.json (tools/orblab.js and the other labs: stations with {n, label, from, at, sim: {maxY, minY, grav}})
//   beside the probe mod's log of its run (default: the newest attempt of that level in the mod's attempts folder). Per
//   station, from half a block before its object to the next station's start: the game's highest / lowest y (the node
//   position, per step, minus 90 = our sim's y) and gravity at the end, next to the sim's numbers; DIFF where the highest
//   point is off by more than 5 units or the gravity differs. Stations with a span {x0, w} and no sim block (GDLM 79 dual
//   lab): the lab's events replayed in today's sim, both players' y ranges over the span. Read-only. First used on GDLM 80 orb lab (2026-11-29, mod
//   v0.7.0's play from record): PHYSICS.md "Orbs and pads per mode".
const fs = require("fs"), path = require("path");
const P = require("./probe.js");
const [lab, logArg] = process.argv.slice(2);
if (!lab) { console.log("usage: node tools/labvs.js <lab.probe.json> [attempt.jsonl]"); process.exit(2); }
const J = JSON.parse(fs.readFileSync(lab, "utf8"));
const safe = s => String(s).replace(/[^A-Za-z0-9]/g, "_");
const log = logArg || P.files(P.defaultDir()).filter(f => path.basename(f).includes(safe(J.level))).pop();
if (!log) { console.log(`no attempt log of ${J.level} in ${P.defaultDir()}`); process.exit(1); }
const L = fs.readFileSync(log, "utf8").trim().split(/\r?\n/).map(l => JSON.parse(l));
const T = L.filter(l => l.t === "tick"), end = L.find(l => l.t === "end");
console.log(`${J.level}: ${path.basename(log)}, ${T.length} ticks, ${end ? end.result : "no end line"}`);
let diffs = 0;
// a probe file with no stations (GDLM 77): the spec's lab list ({n, name, from, to} in blocks, tools/lab77.js) as span stations
if (!J.stations) {
  const sd = path.join(__dirname, "..", "specs");
  for (const f of fs.readdirSync(sd).filter(f => f.endsWith(".json"))) {
    try { const sp = JSON.parse(fs.readFileSync(path.join(sd, f), "utf8")); if (sp.name === J.level && Array.isArray(sp.lab)) { J.stations = sp.lab.map(l => ({ label: `${l.n} ${l.name}`, x0: l.from, w: l.to - l.from })); break; } } catch (e) {}
  }
  if (!J.stations) { console.log("no stations in the probe file nor a spec with a lab list"); process.exit(1); }
}
// stations with a span and no sim block (GDLM 79 dual lab: {label, x0, w} in blocks): the lab's events replayed in the sim
// now, both players' y ranges over the span, game vs sim (DIFF over 5 units)
if (J.stations.length && !J.stations[0].sim && J.stations[0].x0 != null) {
  const { GD, readGdlvl } = require("./io.js");
  const lf = lab.replace(/\.probe\.json$/, ".gdlvl"), lv = readGdlvl(lf).level, w = GD.makeWorld(lv.objects, lv.header);
  const r = GD.run(w, J.events, { path: true });
  const rng = v => v.length ? [Math.min(...v), Math.max(...v)] : null, fmt = q => q ? q.map(Math.round).join("..") : "-";
  const off = (A, B) => (!A) !== (!B) || (A && (Math.abs(A[0] - B[0]) > 5 || Math.abs(A[1] - B[1]) > 5));
  for (const S of J.stations) {
    const a = S.x0 * 30, b = (S.x0 + S.w) * 30, g = T.filter(t => t.p[8] >= a && t.p[8] < b), s = r.path.filter(t => t.x >= a && t.x < b);
    const G1 = rng(g.map(t => t.p[9] - 90)), G2 = rng(g.filter(t => t.p2).map(t => t.p2[9] - 90));
    const S1 = rng(s.map(t => t.y)), S2 = rng(s.filter(t => t.p2).map(t => t.p2.y));
    const d = off(G1, S1) || off(G2, S2); if (d) diffs++;
    console.log(`${S.label.padEnd(24)} p1 game ${fmt(G1).padEnd(9)} sim ${fmt(S1).padEnd(9)} | p2 game ${fmt(G2).padEnd(9)} sim ${fmt(S2).padEnd(9)}${d ? " DIFF" : ""}`);
  }
  console.log(`${diffs} of ${J.stations.length} stations differ (sim: ${r.done ? "clears" : "dies at x " + r.end.x.toFixed(0)})`);
  process.exit(0);
}
J.stations.forEach((S, i) => {
  const a = S.at * 30 - 15, b = (i + 1 < J.stations.length ? J.stations[i + 1].from : S.at + 20) * 30;
  const seg = T.filter(t => t.p[8] >= a && t.p[8] < b);
  if (!seg.length) { console.log(`${String(S.n).padStart(2)} ${S.label}: no ticks (the run ended before it?)`); diffs++; return; }
  const ys = seg.map(t => t.p[9] - 90), hi = Math.max(...ys), lo = Math.min(...ys), up = seg[seg.length - 1].p[4];
  const sim = S.sim || {}, gUp = sim.grav === -1 ? 1 : 0;
  const off = Math.abs(hi - sim.maxY) > 5 || up !== gUp;
  if (off) diffs++;
  console.log(`${String(S.n).padStart(2)} ${S.label.padEnd(20)} game max ${hi.toFixed(0).padStart(4)} min ${lo.toFixed(0).padStart(4)} ${up ? "upside down" : "upright    "} | sim max ${String(sim.maxY).padStart(4)} min ${String(sim.minY).padStart(4)} ${gUp ? "upside down" : "upright"}${off ? "   DIFF" : ""}`);
});
console.log(`${diffs} of ${J.stations.length} stations differ`);
