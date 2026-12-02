// node tools/bandfloor.js <level.gdlvl> [...] [--route <solution.json>] [--json]  -- a flying band's floor / roof off the level's own
//
// Evgeni 2026-12-02 on GDLM 103 (the full Hellgate, ball at 9.5 s): "bugs will ball and ground, it hits the spike". The ball's
// band (lib/physics.js BAND: 8 rows, set by its portal's height) had its floor one block above the real ground: the ground
// spikes stood under the invisible floor, their tips touching the ball, and the ball rolled on air. GD sets the band from the
// portal's y alone (floor = (y - band / 2) snapped down to the grid), so a portal placed for the gate -- not for the section
// after it -- moves the whole band.
// Along the saved route (else the build's planned presses), in every banded mode (ball, spider, ship, ufo, wave, swing):
//   HAZ  a hazard right under the band's floor (or right over its roof) by the player: the band hides it, the player touches it
//   AIR  the player on the band's floor (roof) with no block under it while the real ground is lower: it rolls on nothing
// -> {spots: [{kind, t, block, mode, floorY, ceilY, y}]}. rules.js "band floor"; the fix is in typebuild's portal walls
// (bandPortalY: the portal set where the next section's band wants it).
"use strict";
if (require.main === module) require("./heavy.js").claim();
const fs = require("fs");
const BANDED = new Set(["ball", "spider", "ship", "ufo", "wave", "swing"]);
function ofPath(path, w) {
  const cols = new Map();
  for (const b of (w && w.items) || []) { if (!["solid", "hazard", "slope"].includes(b.kind)) continue;
    for (let c = Math.floor(b.x0 / 60); c <= Math.floor(b.x1 / 60); c++) { if (!cols.has(c)) cols.set(c, []); cols.get(c).push(b); } }
  const near = (x, f) => { const out = []; for (let c = Math.floor((x - 45) / 60); c <= Math.floor((x + 45) / 60); c++) for (const b of cols.get(c) || []) if (b.x0 <= x + 15 && b.x1 >= x - 15 && f(b)) out.push(b); return out; };
  const spots = [], seen = new Set();
  const push = (kind, s, k) => { const block = Math.round(s.x / 30 - 0.5), key = kind + ":" + Math.round(block / 3); if (seen.has(key)) return; seen.add(key);
    spots.push({ kind, t: +(k / 240).toFixed(2), block, mode: s.mode, floorY: s.floorY, ceilY: s.ceilY, y: +s.y.toFixed(1) }); };
  for (let k = 0; k < path.length; k += 2) {
    const s = path[k]; if (!s || s.dead) break;
    if (!BANDED.has(s.mode) || s.freeMode || !isFinite(s.floorY) || !isFinite(s.ceilY)) continue;
    const half = s.mini ? 9 : 15, lo = s.floorY, hi = s.ceilY;
    // a hazard in the row under the floor (over the roof), level with the player: the band floor runs over it
    if (lo > 0 && s.y - half < lo + 20 && near(s.x, b => b.kind === "hazard" && b.y1 <= lo + 1 && b.y1 > lo - 30).length) push("HAZ", s, k);
    if (hi - s.y - half < 20 && near(s.x, b => b.kind === "hazard" && b.y0 >= hi - 1 && b.y0 < hi + 30).length) push("HAZ", s, k);
    // on the floor (roof) with nothing under it, the real ground lower: rolling on air (ball / spider: they sit on it)
    if (/^(ball|spider)$/.test(s.mode)) {
      if (lo > 0 && Math.abs(s.y - half - lo) < 1 && !near(s.x, b => b.kind !== "hazard" && Math.abs(b.y1 - lo) < 4).length) push("AIR", s, k);
      if (Math.abs(s.y + half - hi) < 1 && !near(s.x, b => b.kind !== "hazard" && Math.abs(b.y0 - hi) < 4).length && near(s.x, b => b.kind === "solid" && b.y0 > hi).length) push("AIR", s, k);
    }
  }
  return { spots };
}
module.exports = { ofPath };

if (require.main === module) {
  const { readGdlvl, GD } = require("./io.js");
  const a = process.argv.slice(2), opt = n => { const i = a.indexOf(n); return i >= 0 ? a[i + 1] : null; };
  const files = a.filter((x, i) => !x.startsWith("--") && a[i - 1] !== "--route");
  if (!files.length) { console.log(fs.readFileSync(__filename, "utf8").split("\n").filter(l => l.startsWith("//")).join("\n")); process.exit(1); }
  for (const f of files) {
    const R = readGdlvl(f), w = GD.makeWorld(R.level.objects, R.level.header);
    let events = null;
    if (opt("--route")) { const j = JSON.parse(fs.readFileSync(opt("--route"), "utf8")); events = (j.solution || j).events; }
    else { const S = require("./solutions.js").get(R.levelStr, true); if (S && S.events) events = S.events;
      else try { events = require("./planned.js").plannedEvents(R.name, f); } catch (e) {} }
    if (!events) { console.log(`${R.name}: no route`); continue; }
    const r = ofPath(GD.run(w, events).path, w);
    if (a.includes("--json")) { console.log(JSON.stringify(r)); continue; }
    console.log(`${R.name}: ${r.spots.length ? r.spots.length + " spot(s)" : "ok"}`);
    for (const q of r.spots) console.log(`  ${q.kind} ${q.mode} ${q.t} s block ${q.block}: band ${q.floorY}-${q.ceilY}, player y ${q.y}`);
  }
}
