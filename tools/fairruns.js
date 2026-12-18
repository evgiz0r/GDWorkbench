// usage: node tools/fairruns.js <level.gdlvl> [--at 18.45,45.03] [--ms 40] [--hold 47.9-48.6] [--watch lab.probe.json] [--shots 20,40.6]
//        [--out runs.json]
// The fairness runs for a GD probe play (probe.js play file:<level> --events <out>, mod v0.9.0 "runs": attempt i plays run i):
// run 0 = the planned route (<level>.planned.json); then for each --at time the press nearest it moved --ms earlier and later
// (the rest of the route as planned); then each --hold a-b: the button held from a to b (s), the route's own presses there
// dropped -- what a player who holds through a portal meets. Each run says what it is in "name". In the sim each run is
// replayed too (clears / dies at s), so the GD result can be read against it. The RGB dream's runs since v44 (RECURSION.md).
"use strict";
const fs = require("fs"), path = require("path"), R = path.join(__dirname, "..");
const a = process.argv.slice(2), arg = (n, d) => { const i = a.indexOf("--" + n); return i >= 0 ? a[i + 1] : d; };
const f = a[0]; if (!f) { console.error("usage: node tools/fairruns.js <level.gdlvl> [--at t,...] [--ms 40] [--hold a-b] [--out f]"); process.exit(1); }
const TPS = 240, MS = +arg("ms", 40), D = Math.round(MS / 1000 * TPS);
const ev = JSON.parse(fs.readFileSync(f.replace(/\.gdlvl$/, ".planned.json"), "utf8")).events.filter(e => e.type === "press" || e.type === "release");
const runs = [{ name: "route", events: ev }];
const pairs = []; for (let i = 0; i < ev.length; i++) if (ev[i].type === "press") pairs.push([i, ev.findIndex((e, j) => j > i && e.type === "release")]);
for (const t of String(arg("at", "")).split(",").filter(Boolean).map(Number)) {
  const [pi, ri] = pairs.reduce((b, p) => Math.abs(ev[p[0]].tick / TPS - t) < Math.abs(ev[b[0]].tick / TPS - t) ? p : b);
  for (const d of [-D, D]) { const e2 = ev.map(e => Object.assign({}, e)); e2[pi].tick += d; if (ri >= 0) e2[ri].tick += d;
    const prev = e2[pi - 1], next = e2[(ri >= 0 ? ri : pi) + 1];
    if ((prev && prev.tick >= e2[pi].tick) || (next && next.tick <= e2[ri >= 0 ? ri : pi].tick)) { console.log(`skip ${t} ${d > 0 ? "+" : "-"}${MS} ms: runs into a neighbour`); continue; }
    runs.push({ name: `${(ev[pi].tick / TPS).toFixed(2)} s ${d > 0 ? "+" : "-"}${MS} ms`, events: e2 }); } }
for (const h of String(arg("hold", "")).split(",").filter(Boolean)) { const [h0, h1] = h.split("-").map(Number), t0 = Math.round(h0 * TPS), t1 = Math.round(h1 * TPS);
  // the button is down from t0 to t1 whatever the route did there: the route's presses inside dropped, a press left open
  // before t0 kept down, a release opened after t1 only if the route's next event is not one
  const before = ev.filter(e => e.tick < t0), after = ev.filter(e => e.tick > t1), ev2 = before.slice();
  if (!(before.length && before[before.length - 1].type === "press")) ev2.push({ type: "press", tick: t0 });
  if (!(after.length && after[0].type === "release")) ev2.push({ type: "release", tick: t1 });
  ev2.push(...after);
  runs.push({ name: `hold ${h0}-${h1} s`, events: ev2 }); }
// the sim's word on each run
try { const { GD, readGdlvl } = require(R + "/tools/io.js"), lv = GD.parseLevel(readGdlvl(f).levelStr), w = GD.makeWorld(lv.objects, lv.header);
  for (const r of runs) { const res = GD.run(w, r.events), end = res.path.length - 1; r.sim = !res.dead && res.path[end].done ? "clears" : `dies at ${(end / TPS).toFixed(2)} s`; } } catch (e) { console.log("(no sim replay: " + e.message + ")"); }
const out = arg("out", f.replace(/\.gdlvl$/, ".runs.json"));
// --watch: the lab's watch block (groups + screenshot ticks, mod v0.8.0) rides along, --shots adds screenshot moments (s)
const doc = { runs: runs.map(r => ({ name: r.name, sim: r.sim, events: r.events })) };
if (arg("watch")) { const W = JSON.parse(fs.readFileSync(arg("watch"), "utf8")).watch; if (W) doc.watch = W; }
if (arg("shots")) { doc.watch = doc.watch || { groups: [], every: 24 }; doc.watch.shots = [...new Set([...(doc.watch.shots || []), ...arg("shots").split(",").map(t => Math.round(+t * TPS))])].sort((x, y) => x - y); }
fs.writeFileSync(out, JSON.stringify(doc));
for (const [i, r] of runs.entries()) console.log(`run ${i}: ${r.name}${r.sim ? " -- sim " + r.sim : ""}`);
console.log(`-> ${out}`);
