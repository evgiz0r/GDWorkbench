// node tools/labvs.js <lab.probe.json> [attempt log .jsonl]   -- a lab level's stations, the real game against the sim's prediction
//   The lab's .probe.json (tools/orblab.js and the other labs: stations with {n, label, from, at, sim: {maxY, minY, grav}})
//   beside the probe mod's log of its run (default: the newest attempt of that level in the mod's attempts folder). Per
//   station, from half a block before its object to the next station's start: the game's highest / lowest y (the node
//   position, per step, minus 90 = our sim's y) and gravity at the end, next to the sim's numbers; DIFF where the highest
//   point is off by more than 5 units or the gravity differs. Read-only. First used on GDLM 80 orb lab (2026-11-29, mod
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
