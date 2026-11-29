// node tools/longhold.js official:N [--events <route.json>]  -- mainquirks.js's LONGHOLD (and RIDE / BUSYSHIP) rules on any route of a main level:
//   a hold of 300 ms or more in a ground mode (cube, ball, robot, spider) whose release has a player window under 60 ms
//   (Evgeni 2026-11-29: Stereo Madness routes "held weirdly long and released on a precise tick"). Default route: the saved
//   human route (local/official_NN.json); --events: any {events} file (e.g. tools/sweepgrain.js --keep). Read-only: the
//   windows are computed here (lib/windows.js), nothing is written.
if (require.main === module) require("./heavy.js").claim();
const fs = require("fs"), path = require("path");
const { GD } = require("./io.js"); require("../lib/difficulty.js"); const WIN = require("../lib/windows.js");
const DS = require("./difficulty_solve.js");
const a = process.argv.slice(2), n = +String(a[0] || "").replace(/^official:/, "");
const ei = a.indexOf("--events");
if (!n) { console.log("usage: node tools/longhold.js official:N [--events <route.json>]"); process.exit(1); }
const L = GD.parseLevel(DS.levelText(n)), w = GD.makeWorld(L.objects, L.header);
const ev = ei >= 0 ? JSON.parse(fs.readFileSync(a[ei + 1], "utf8")).events
  : JSON.parse(fs.readFileSync(path.join(__dirname, "..", "local", `official_${String(n).padStart(2, "0")}.json`), "utf8")).solution.events;
const r = GD.run(w, ev, { path: true }), P = r.path, FLY = /ship|ufo|wave|swing/, modeAt = t => (P[Math.min(t, P.length - 1)] || {}).mode;
const wins = WIN.inputWindows(w, ev, P, {});
const out = [];
for (const x of wins) { if (x.type !== "release") continue;
  const pr = [...ev].reverse().find(e => e.type === "press" && e.tick < x.tick); if (!pr) continue;
  const holdMs = (x.tick - pr.tick) * 1000 / 240, ms = (x.hi - x.lo + 1) * 1000 / 240;
  if (!FLY.test(modeAt(pr.tick)) && !FLY.test(modeAt(x.tick)) && holdMs >= 300 && ms < 60)
    out.push({ holdMs: Math.round(holdMs), releaseMs: Math.round(ms), block: +(P[Math.min(x.tick, P.length - 1)].x / 30).toFixed(1) }); }
Object.assign(GD, require("../lib/natural.js"));
const RC = GD.routeCheck(w, ev, L.objects), pps = x => x.ticks ? x.presses / (x.ticks / 240) : 0;
const ride = RC.filter(x => (x.mode === "ship" || x.mode === "ufo") && x.narrow >= 120 && x.rode < 0.2 * x.narrow && x.presses >= 3 && pps(x) > 1.5)
  .map(x => ({ mode: x.mode, from: +(x.from / 30).toFixed(1), to: +(x.to / 30).toFixed(1), presses: x.presses, narrowS: +(x.narrow / 240).toFixed(1), rodeS: +(x.rode / 240).toFixed(1) }));
const busyship = RC.filter(x => x.mode === "ship" && x.ticks >= 240 && pps(x) > 2).map(x => ({ from: +(x.from / 30).toFixed(1), to: +(x.to / 30).toFixed(1), presses: x.presses, pps: +pps(x).toFixed(2) }));
console.log(JSON.stringify({ level: n, route: ei >= 0 ? a[ei + 1] : "human", clears: !!r.done, presses: ev.filter(e => e.type === "press").length, longhold: out.length, spots: out, ride, busyship }));
