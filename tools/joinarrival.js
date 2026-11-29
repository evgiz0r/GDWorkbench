// node tools/joinarrival.js <level.gdlvl> [--json]  -- section changes (portals): is every new place shown before the player gets there?
// (tools/arrival.js does the same for teleports: the player coming out somewhere else.)
//
// Evgeni (2026-11-29): "when there is a new place where we come out and its not clear, we should give some indication.
// usually its moving the camera early to that location, and marking where the gameplay will begin"; "that small delay
// gives the adjusting for the new gameplay"; "not only for towers". Per arrival (a mode / speed / gravity portal the saved
// route takes, a cluster of them within 1 s counted once, from its first one), from the route:
//   RUSHED  a press, or a hazard within 1.5 blocks of the player, in the first SETTLE s after it (nothing to press, no
//           hazard while the player adjusts; want SETTLE = 0.2 s, a hair under typebuild's 0.25 s tail; Evgeni 2026-11-29: 0.5 s was "a bit too long")
//   UNSEEN  GD's camera (lib/camera.js) ends up 3+ rows away from where it was within 1.5 s after it, and no camera
//           offset trigger (1916) fires in the 1.5 s before it, so the new place comes into view only on arrival
// A start mark (typebuild's group 7590, or any object of that group near the way in) is listed but not required yet.
// -> [{t, x, kind: "rushed" | "unseen", what}]; tools/report.js notes each ("rushed arrival" / "unseen arrival").
// Built by: tools/typebuild.js joinPad / settleOf (the settle tail, camera ahead, start mark). Test: node tests/joinarrival.js
"use strict";
if (require.main === module) require("./heavy.js").claim();
const CAM = require("../lib/camera.js");
const PORTAL = new Set([12, 13, 47, 111, 660, 745, 1331, 1933, 200, 201, 202, 203, 1334, 10, 11]);
const SETTLE = 0.2, LOOK = 1.5, ROWS = 3, NEAR = 45, TPS = 240, MARK_G = "7590";

function arrivals({ w, objects, path, events }) {
  const tOfX = x => { let lo = 0, hi = path.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (path[m].x >= x) hi = m; else lo = m + 1; } return lo; };
  const last = path.length - 1, end = path[last] && path[last].x;
  // the portals the route reaches (a portal past where it ends, or one it flies over, still counts by its x)
  const ticks = objects.filter(o => PORTAL.has(o.id) && o.x < end).map(o => tOfX(o.x)).sort((a, b) => a - b), arr = [];
  // a cluster of portals within 1 s is one arrival, timed from its FIRST portal (the wall the player comes through)
  let lastT = -1e9; for (const t of ticks) { if (t - lastT > TPS) arr.push(t); lastT = t; }
  const presses = events.filter(e => typeof e === "number" || e.type === "press").map(e => typeof e === "number" ? e : e.tick), cams = objects.filter(o => o.id === 1916).map(o => tOfX(o.x));
  const marks = objects.filter(o => String((o.props || {})[57] || "").split(".").includes(MARK_G)).map(o => o.x);
  const haz = (w.items || []).filter(b => b.kind === "hazard");
  // the camera's centre along the route
  const camAt = []; let cam = null;
  for (let t = 0; t <= last; t++) { const s = path[t]; const want = CAM.want(s); cam = cam == null ? want : CAM.ease(cam, want, 1 / TPS, s); camAt.push(cam); }
  const out = [];
  for (const ta of arr) {
    const s0 = path[ta], t = +(ta / TPS).toFixed(2), x = +(s0.x / 30).toFixed(1), t1 = Math.min(last, ta + Math.round(SETTLE * TPS));
    const pr = presses.find(p => p > ta && p <= t1);
    if (pr != null) out.push({ t, x, kind: "rushed", what: `a press ${((pr - ta) / TPS).toFixed(2)} s after the change (want none in the first ${SETTLE} s)` });
    else { let hit = null;
      for (let k = ta; k <= t1 && !hit; k += 4) { const s = path[k]; if (!s || s.dead) break;
        hit = haz.find(b => b.x0 - NEAR <= s.x && s.x <= b.x1 + NEAR && b.y0 - NEAR <= s.y && s.y <= b.y1 + NEAR) ? k : null; }
      if (hit != null) out.push({ t, x, kind: "rushed", what: `a hazard by the player ${((hit - ta) / TPS).toFixed(2)} s after the change (want none in the first ${SETTLE} s)` }); }
    const ka = Math.min(last, ta + Math.round(LOOK * TPS)); let far = 0;
    for (let k = ta; k <= ka; k++) far = Math.max(far, Math.abs(camAt[k] - camAt[ta]));
    const shown = cams.some(c => c >= ta - Math.round(LOOK * TPS) && c <= ta + 12);
    if (far >= ROWS * 30 && !shown) out.push({ t, x, kind: "unseen", what: `the view moves ${(far / 30).toFixed(1)} rows after the change and nothing showed it before (camera offset ahead)`, mark: marks.some(m => Math.abs(m - s0.x) < 600) });
  }
  return out;
}

if (require.main === module) {
  const { readGdlvl, GD } = require("./io.js"), S = require("./solutions.js"), f = process.argv[2];
  if (!f) { console.log(require("fs").readFileSync(__filename, "utf8").split("\n").filter(l => l.startsWith("//")).join("\n")); process.exit(1); }
  const L = readGdlvl(f); let sol = S.get(L.levelStr, true), src = "saved route";
  if (!sol || !sol.events) { const ev = require("./planned.js").plannedEvents(L.name, f); if (ev && ev.length) { sol = { events: ev }; src = "planned presses"; } }
  if (!sol || !sol.events) { console.log("no saved route: node tools/solutions.js " + f); process.exit(1); }
  const w = GD.makeWorld(L.level.objects, L.level.header), run = GD.run(w, sol.events);
  const r = arrivals({ w, objects: L.level.objects, path: run.path, events: sol.events });
  if (process.argv.includes("--json")) console.log(JSON.stringify(r));
  else { console.log(`${L.name} (${src}): ${r.filter(q => q.kind === "rushed").length} rushed, ${r.filter(q => q.kind === "unseen").length} unseen arrival(s)`);
    for (const q of r) console.log(`  ${q.kind.toUpperCase().padEnd(6)} ${q.t} s, block ${q.x}: ${q.what}`); }
}
module.exports = { arrivals, SETTLE };
