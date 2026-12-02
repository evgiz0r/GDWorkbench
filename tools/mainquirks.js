// node tools/mainquirks.js [n ...] [--out local/mains/quirks.jsonl]  -- every main level's human route checked for what a
//   person would not do (Evgeni 2026-11-29: "the solver working properly in the human way for the main levels, fixing all or
//   most of the difficulty querks will give strong confidence" -- "clears" is not enough). Per level, on the viewer's human
//   route (local/official_NN.json):
//     hold   cube taps a hold from the first press to the last release takes (tools/holds.js, lib/difficulty.js holdableOf):
//            fake cps, a person holds there
//     tight  presses whose player window is under the level's tier floor (tools/tight.js FLOOR: Easy / Normal 100 ms, Hard 90,
//            Harder 80, Insane 60, Demon 30) -- tight.js --fix found no easier way there; usually a route quirk (another branch)
//     tiny   presses under 17 ms, double taps under 80 ms (lib/difficulty.js routeBugsOf rules)
//     jitter wave legs under 100 ms (tight.js wave jitter) and wave inputs beyond its corridor's turns (lib/natural.js
//            routeCheck offPattern, flystyle.js OFF PATTERN)
//     orbs   orbs passed TOUCHED or NEAR (tools/orbskip.js)
//     empty  pointless cube jumps (lib/natural.js pointlessJumps)
//     longhold a long hold (>= 300 ms) on the ground modes (cube, ball, robot, spider) whose RELEASE has a tight window
//            (< 60 ms): a person does not hold that long and let go on an exact tick (Evgeni 2026-11-29, Stereo Madness: "it used
//            to hold a lot wierdly. like a precise timing which is not natural to hold for so long") -- usually the solver
//            riding a held jump through landings where taps or a looser hold would do
//     ride   a ship / UFO stretch in a narrow corridor (<= 150 units) with a safe floor or roof, flown mid-air (3+ presses, under
//            20% of it riding) AND busy (over 1.5 presses a second): Evgeni 2026-11-29, a person rides the floor / roof there
//            (lib/natural.js riding) -- or flies it with few clicks, which is just as human, so a calm mid-air line is no quirk
//     busyship a ship stretch of 1 s+ flown at over 2 presses a second: the "pro" style. Evgeni 2026-11-29 on Stereo Madness's
//            ships: noob = sit on the floor and hold to the roof; him = "straight fly with not too many clicks somewhere in the
//            vague middle"; pro = "straight fly with a lot of CPS". The human route is the middle one (DIFFICULTY.md)
//     late   presses on their last safe tick with 100 ms+ free before them (lib/natural.js latePresses; 2026-12-03, 461 over the mains)
//     raw    share of the human route's presses on the raw solve's ticks; >= RAW_SHARE % = UNPLANNED (the natural plan did not run:
//            Deadlocked, Hexagon Force, Fingerdash 2026-12-03), and budgetHit when the saved route says its plan ran out of time
//   Each level's row goes to the --out file the moment it is done (peekable), with its total; the summary line is
//   "levels with 0 quirks / 22". Read-only (tight.js without --fix). The definition of done for the mains:
//   DIFFICULTY.md "Main levels kept current". Measured: ~1-10 min a level the first time (windows), seconds once cached.
if (require.main === module) require("./heavy.js").claim();
const fs = require("fs"), path = require("path");
const { GD } = require("./io.js");
Object.assign(GD, require("../lib/natural.js"));
const ROOT = path.join(__dirname, "..");
const tag = n => String(n).padStart(2, "0");
const RAW_SHARE = 60;   // % of human presses on the raw solve's ticks that means "the natural plan did not run" (planned routes: 7-47%)

function quirks(n) {
  const ds = require("./difficulty_solve.js"), RATED = require("./difficulty.js").RATED;
  const file = path.join(ROOT, "local", `official_${tag(n)}.json`);
  if (!fs.existsSync(file)) return { n, name: RATED[n][0], none: "no human route (local/official_NN.json)" };
  const doc = JSON.parse(fs.readFileSync(file, "utf8")), ev = (doc.solution && doc.solution.events) || [];
  const level = ds.levelText(n), L = GD.parseLevel(level), w = GD.makeWorld(L.objects, L.header), face = RATED[n][1];
  const r = GD.run(w, ev);
  if (!r.done) return { n, name: RATED[n][0], face, notClear: `the human route dies at block ${(GD.progressX(r.end) / 30).toFixed(1)}`, total: 1 };
  const T = require("./tight.js").check(n, {});
  // windows (cached by tight.js in local/mains/windows/)
  let wins = [];
  try { wins = JSON.parse(fs.readFileSync(path.join(ROOT, "local", "mains", "windows", `official_${tag(n)}.json`), "utf8")).windows; } catch (e) {}
  const FLY = /ship|ufo|wave|swing/, P = r.path, modeAt = t => (P[Math.min(t, P.length - 1)] || {}).mode;
  const presses = ev.filter(e => e.type === "press");
  const tiny = [];
  for (const x of wins) { if (x.type === "release") continue; const ms = (x.hi - x.lo + 1) * 1000 / 240; if (!FLY.test(modeAt(x.tick)) && ms < 17) tiny.push({ kind: "tiny", ms: Math.round(ms), block: +(P[Math.min(x.tick, P.length - 1)].x / 30).toFixed(1) }); }
  for (let i = 1; i < presses.length; i++) { const a = presses[i - 1].tick, b = presses[i].tick;
    if (!FLY.test(modeAt(a)) && !FLY.test(modeAt(b)) && (b - a) * 1000 / 240 < 80) tiny.push({ kind: "double", ms: Math.round((b - a) * 1000 / 240), block: +(P[Math.min(b, P.length - 1)].x / 30).toFixed(1) }); }
  // LONGHOLD: a long ground-mode hold with a precise release (the release's player window from tight.js's cache)
  const longhold = [];
  for (const x of wins) { if (x.type !== "release") continue;
    const pr = [...ev].reverse().find(e => e.type === "press" && e.tick < x.tick); if (!pr) continue;
    const holdMs = (x.tick - pr.tick) * 1000 / 240, ms = (x.hi - x.lo + 1) * 1000 / 240;
    if (!FLY.test(modeAt(pr.tick)) && !FLY.test(modeAt(x.tick)) && holdMs >= 300 && ms < 60)
      longhold.push({ holdMs: Math.round(holdMs), releaseMs: Math.round(ms), block: +(P[Math.min(x.tick, P.length - 1)].x / 30).toFixed(1) }); }
  const H = require("./holds.js").holds(level, ev);
  const O = require("./orbskip.js").check(w, ev, face);
  const RC = GD.routeCheck(w, ev, L.objects);
  const rc = RC.filter(x => x.mode === "wave" && x.offPattern > 0).map(x => ({ off: x.offPattern, from: +(x.from / 30).toFixed(1), to: +(x.to / 30).toFixed(1) }));
  // RIDE: a ship / UFO stretch mostly in a narrow corridor with a safe floor or roof, flown mid-air with 3+ presses
  const pps = x => x.ticks ? x.presses / (x.ticks / 240) : 0;
  const ride = RC.filter(x => (x.mode === "ship" || x.mode === "ufo") && x.narrow >= 120 && x.rode < 0.2 * x.narrow && x.presses >= 3 && pps(x) > 1.5)
    .map(x => ({ mode: x.mode, from: +(x.from / 30).toFixed(1), to: +(x.to / 30).toFixed(1), presses: x.presses, narrowS: +(x.narrow / 240).toFixed(1), rodeS: +(x.rode / 240).toFixed(1) }));
  const busyship = RC.filter(x => x.mode === "ship" && x.ticks >= 240 && pps(x) > 2)
    .map(x => ({ from: +(x.from / 30).toFixed(1), to: +(x.to / 30).toFixed(1), presses: x.presses, pps: +pps(x).toFixed(2) }));
  const empty = (GD.pointlessJumps(w, ev) || []).map(e => ({ block: e.x != null ? +(e.x / 30).toFixed(1) : e.block, tick: e.tick }));
  // LATE: presses on their last safe tick (a frame or less) with 100 ms+ free before them (lib/natural.js latePresses)
  const late = GD.latePresses(w, ev, P).map(x => ({ mode: x.mode, block: +(x.x / 30).toFixed(1), lateTicks: x.lateTicks }));
  // RAW: the human route is mostly the solver's own (the natural plan never ran or its budget ran out: 2026-12-03, Deadlocked
  // 100%, Hexagon Force 95%, Fingerdash 93% of their presses on the raw route's ticks; the planned ones share 7-47%)
  let raw = null;
  try { const rw = JSON.parse(fs.readFileSync(path.join(ROOT, "local", "difficulty", `${tag(n)}.json`), "utf8")).events || [];
    const rs = new Set(rw.filter(e => e.type === "press").map(e => e.tick)); raw = presses.length ? Math.round(100 * presses.filter(e => rs.has(e.tick)).length / presses.length) : 0; } catch (e) {}
  const natural = doc.solution.natural || null;
  const row = { n, name: RATED[n][0], face, floor: T.floor,
    hold: H.held, holdRuns: H.runs, tight: T.after || [], tiny, jitter: (T.waveJitter && T.waveJitter.after) || 0, offPattern: rc,
    orbs: O.orbs, empty, ride, longhold, busyship, late, rawShare: raw, unplanned: raw != null && raw >= RAW_SHARE ? 1 : 0,
    budgetHit: natural && natural.budgetHit || null };
  row.total = row.hold + row.tight.length + row.tiny.length + row.jitter + rc.reduce((m, x) => m + x.off, 0) + row.orbs.length + row.empty.length + ride.length + longhold.length + busyship.length +
    late.length + row.unplanned + (row.budgetHit ? 1 : 0);
  return row;
}

if (require.main === module) {
  const a = process.argv.slice(2), oi = a.indexOf("--out");
  const out = oi >= 0 ? a.splice(oi, 2)[1] : path.join(ROOT, "local", "mains", "quirks.jsonl");
  const ns = a.length ? a.map(Number) : Array.from({ length: 22 }, (_, i) => i + 1);
  fs.mkdirSync(path.dirname(out), { recursive: true }); fs.writeFileSync(out, "");
  let zero = 0, done = 0;
  for (const n of ns) {
    const t0 = Date.now(); let row;
    try { row = quirks(n); } catch (e) { row = { n, error: String(e.message).split("\n")[0], total: 1 }; }
    row.secs = Math.round((Date.now() - t0) / 1000); done++;
    if (row.total === 0) zero++;
    fs.appendFileSync(out, JSON.stringify(row) + "\n");
    const parts = row.none || row.notClear || row.error || [`hold ${row.hold}`, `tight ${row.tight.length}${row.tight.length ? " (" + row.tight.map(x => x.ms + " ms @" + x.block).join(", ") + ")" : ""}`,
      `tiny ${row.tiny.length}`, `jitter ${row.jitter}`, `offpattern ${row.offPattern.reduce((m, x) => m + x.off, 0)}`, `orbs ${row.orbs.length}`, `empty ${row.empty.length}`, `ride ${row.ride.length}`, `busyship ${(row.busyship || []).length}`, `late ${(row.late || []).length}`, `raw ${row.rawShare}%${row.unplanned ? " UNPLANNED" : ""}${row.budgetHit ? " budget ran out in " + row.budgetHit : ""}`, `longhold ${(row.longhold || []).length}${(row.longhold || []).length ? " (" + row.longhold.map(x => x.holdMs + "/" + x.releaseMs + " ms @" + x.block).join(", ") + ")" : ""}`].join(", ");
    console.log(`${String(n).padStart(2)} ${String(row.name || "").padEnd(24)} total ${String(row.total ?? "-").padStart(3)}  ${parts}  (${row.secs} s)`);
    fs.writeFileSync(out.replace(/\.jsonl$/, ".summary.txt"), `levels with 0 quirks: ${zero} / ${done} done of ${ns.length}\n`);
  }
  console.log(`levels with 0 quirks: ${zero} / ${ns.length}`);
}
module.exports = { quirks };
