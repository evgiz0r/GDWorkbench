// node tools/tophug.js <level.gdlvl> [...] [--route <solution.json>] [--json]  -- flying stretches stuck at the top of their band
//
// Evgeni 2026-11-30 on Hellgate: "there is a lot of flying on the top, i dont want them to get stuck in some bad generation".
// For each flying stretch (ship, ufo, wave, swing, ... : the sim's band floorY..ceilY is set) of the level's route (saved
// solution, else the build's planned presses), the player's centre every 4 ticks as a height inside its band (0 = floor,
// 1 = ceiling): top = the share of the stretch in the band's top quarter, low = in its bottom quarter, used = the share of
// the band's 8 slices it visits. HUG when a stretch of 2 s+ spends more than half its time in the top quarter (or the bottom
// quarter: "floor hug"), FLAT when it visits under 3 of 8 slices; and the level's whole flying time in the top quarter over
// 40% is noted too. -> {stretches: [{mode, t0, t1, top, low, used, why}], flyTop, flySecs}
// With the world (rules.js, the CLI) the floor hug and the heights used are measured in the room under the structure over the
// player, not the whole band (an auto UFO bouncing under a hanging spike row was "66% on the band's floor").
// The same measure on a generated section map: hugOfMap(map, route, mode) -> {top, low, used, penalty} (typebuild scores
// every seed with it, so a section that flies along its roof loses to one that uses its height; knowledge/checklist.md).
"use strict";
if (require.main === module) require("./heavy.js").claim();
const fs = require("fs");
const { readGdlvl, GD } = require("./io.js");
const SLICES = 8, MIN_S = 2, TOP_MAX = 0.5, FLY_TOP_MAX = 0.4, MIN_USED = 3 / 8;
const FLY = new Set(["ship", "ufo", "wave", "swing", "bird"]);

function shareStats(hs) {
  const n = hs.length || 1, sl = new Set(hs.map(h => Math.max(0, Math.min(SLICES - 1, Math.floor(h * SLICES)))));
  return { top: +(hs.filter(h => h > 0.75).length / n).toFixed(2), low: +(hs.filter(h => h < 0.25).length / n).toFixed(2), used: +(sl.size / SLICES).toFixed(2) };
}
function why(st, secs) {
  const w = [];
  if (secs >= MIN_S && st.top > TOP_MAX) w.push(`${Math.round(st.top * 100)}% of it in the top quarter of its band`);
  if (secs >= MIN_S && st.low > 0.6) w.push(`${Math.round(st.low * 100)}% of it on the band's floor`);
  if (secs >= MIN_S && st.used < MIN_USED) w.push(`only ${Math.round(st.used * SLICES)} of ${SLICES} heights used`);
  return w.join(", ");
}
// w (optional, the sim's world): the band's top is lowered to the structure over the player (the lowest solid / hazard
// underside above it within a block): a UFO bouncing between the floor and a hanging ceiling of spikes uses its room, though
// that room is the band's lower half (GDLM 93's auto UFO read as "66% on the band's floor")
function hugOfPath(path, w) {
  const out = [], all = []; let cur = null;
  const cols = new Map(); if (w && w.items) for (const b of w.items) { if (b.kind !== "solid" && b.kind !== "hazard" && b.kind !== "slope") continue;
    for (let c = Math.floor(b.x0 / 60); c <= Math.floor(b.x1 / 60); c++) { if (!cols.has(c)) cols.set(c, []); cols.get(c).push(b); } }
  const roofOver = s => { let r = s.ceilY; for (const b of cols.get(Math.floor(s.x / 60)) || []) if (b.x0 <= s.x + 30 && b.x1 >= s.x - 30 && b.y0 > s.y + 10 && b.y0 < r) r = b.y0; return r; };
  const close = () => { if (!cur) return; const secs = (cur.k1 - cur.k0) / 240;
    if (secs >= 0.5) { const sb = shareStats(cur.hs), sr = shareStats(cur.hr), st = { top: sb.top, low: sr.low, used: Math.max(sb.used, sr.used) }; out.push(Object.assign({ mode: cur.mode, t0: +(cur.k0 / 240).toFixed(2), t1: +(cur.k1 / 240).toFixed(2) }, st, { why: why(st, secs) })); }
    cur = null; };
  for (let k = 0; k < path.length; k += 4) {
    const s = path[k]; if (!s || s.dead) break;
    const band = isFinite(s.ceilY) && isFinite(s.floorY) && s.ceilY - s.floorY > 30 && FLY.has(s.mode);
    if (!band) { close(); continue; }
    const h = (s.y - s.floorY) / (s.ceilY - s.floorY);
    // under a structure the room ends at its underside: the floor hug and the heights used are measured in that room (the top
    // hug stays against the band: riding a low roof's underside is not "stuck at the top of the screen")
    const roof = cols.size ? Math.max(s.floorY + 60, roofOver(s)) : s.ceilY, hr = Math.max(0, Math.min(1, (s.y - s.floorY) / (roof - s.floorY)));
    if (cur && (cur.mode !== s.mode || cur.lo !== s.floorY || cur.hi !== s.ceilY)) close();
    if (!cur) cur = { mode: s.mode, lo: s.floorY, hi: s.ceilY, k0: k, k1: k, hs: [], hr: [] };
    cur.k1 = k; cur.hs.push(h); cur.hr.push(hr); all.push(h);
  }
  close();
  const flyTop = all.length ? +(all.filter(h => h > 0.75).length / all.length).toFixed(2) : 0;
  return { stretches: out, flyTop, flySecs: +(all.length * 4 / 240).toFixed(1) };
}
// a section map's route ([col, row] pairs, rows from the map's bottom): heights against the map's own rows 0..H-1
function hugOfMap(map, route, mode) {
  if (!FLY.has(mode) || !route || !route.length) return { top: 0, low: 0, used: 1, penalty: 0 };
  const H = map.length, hs = route.map(([, r]) => Math.max(0, Math.min(1, r / Math.max(1, H - 1))));
  const st = shareStats(hs);
  // soft: 0 inside the targets, ~15 points at 45% of the way in the top quarter, ~100 riding it the whole way (fly seeds 3 / 4 of 6, flappy 5 of 6 in a sweep of hard 60-col pieces)
  const penalty = Math.round(150 * Math.max(0, st.top - 0.35) + 60 * Math.max(0, MIN_USED + 0.125 - st.used) + 40 * Math.max(0, st.low - 0.6));
  return Object.assign(st, { penalty });
}
module.exports = { hugOfPath, hugOfMap, TOP_MAX, FLY_TOP_MAX };

if (require.main === module) {
  const a = process.argv.slice(2), opt = n => { const i = a.indexOf(n); return i >= 0 ? a[i + 1] : null; };
  const files = a.filter((x, i) => !x.startsWith("--") && a[i - 1] !== "--route");
  if (!files.length) { console.log(fs.readFileSync(__filename, "utf8").split("\n").filter(l => l.startsWith("//")).join("\n")); process.exit(1); }
  for (const f of files) {
    const R = readGdlvl(f), world = GD.makeWorld(R.level.objects, R.level.header);
    let events = null, src = "saved route";
    if (opt("--route")) { const j = JSON.parse(fs.readFileSync(opt("--route"), "utf8")); events = (j.solution || j).events; src = "route file"; }
    else { const S = require("./solutions.js").get(R.levelStr, true); if (S && S.events) events = S.events;
      else { try { events = require("./planned.js").plannedEvents(R.name, f); src = "planned presses"; } catch (e) {} } }
    if (!events) { console.log(`${R.name}: no route (solve it or build it with its planned presses)`); continue; }
    const run = GD.run(world, events), r = hugOfPath(run.path || run, world);
    if (a.includes("--json")) { console.log(JSON.stringify(Object.assign({ name: R.name }, r))); continue; }
    const bad = r.stretches.filter(q => q.why);
    console.log(`${R.name} (${src}${run.dead ? ", DIES at " + (run.path.length / 240).toFixed(1) + " s" : ""}): ${r.flySecs} s flying, ${Math.round(r.flyTop * 100)}% of it in the top quarter${r.flyTop > FLY_TOP_MAX ? "  !! TOP HEAVY" : ""}; ${bad.length} stretch(es) flagged`);
    for (const q of r.stretches) console.log(`  ${q.why ? "HUG " : "ok  "} ${q.mode.padEnd(5)} ${q.t0}-${q.t1} s: top ${q.top}, floor ${q.low}, heights ${Math.round(q.used * SLICES)}/${SLICES}${q.why ? " -- " + q.why : ""}`);
  }
}
