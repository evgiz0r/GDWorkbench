// node tools/flatflight.js <level.gdlvl> [...]  -- flying stretches where the player just flies level: nothing to do
//
// Evgeni 2026-11-30 on ThroughHell v5.3 in GD: "there is a big dropdown in hellgate around 90% where we do nothing (in the
// middle of the section)". The 2x ship drop flew ~1.2 s level under a row of ceiling spikes with the floor far below. It
// still had taps, so the dead-time checks (tools/deadair.js, judge gaps) saw presses and said nothing. A flat route is the
// tell: over FLAT_S (1.2 s) the player's height stays within FLAT_ROWS (1.5 rows) in a flying mode.
//   flatOfRoute(route, colsPerSec, o) -> {windows, flat, share, spots: [col]}  route = [[col, row], ...] (a generated
//       section: typebuild scores seeds down by it)
//   flatOfLevel(level, events) -> {spots: [{t, block, rows}]}  the saved route in the sim (rules.js "flat flight")
"use strict";
const FLY = new Set(["ship", "ufo", "wave", "swing"]);
const FLAT_S = 1.2, FLAT_ROWS = 1.5, STEP_S = 0.25;

function flatOfRoute(route, colsPerSec, o = {}) {
  const win = (o.secs || FLAT_S) * colsPerSec, step = STEP_S * colsPerSec, rows = o.rows || FLAT_ROWS;
  if (!route || route.length < 2) return { windows: 0, flat: 0, share: 0, spots: [] };
  const c0 = route[0][0], c1 = route[route.length - 1][0]; let windows = 0, flat = 0; const spots = [];
  for (let c = c0; c + win <= c1 + 1e-9; c += step) {
    const ys = route.filter(p => p[0] >= c && p[0] <= c + win).map(p => p[1]); if (ys.length < 3) continue;
    windows++; if (Math.max(...ys) - Math.min(...ys) < rows) { flat++; if (!spots.length || c - spots[spots.length - 1] > win) spots.push(+c.toFixed(1)); } }
  return { windows, flat, share: windows ? flat / windows : 0, spots };
}

function flatOfLevel(GD, level, events, o = {}) {
  const r = GD.run(GD.makeWorld(level.objects, level.header), events), P = r.path, TPS = GD.PHYS.TPS, W = Math.round((o.secs || FLAT_S) * TPS), S = Math.round(STEP_S * TPS);
  const spots = [];
  for (let k = 0; k + W < P.length; k += S) {
    const seg = P.slice(k, k + W); if (!seg.every(s => FLY.has(s.mode))) continue;
    const ys = seg.map(s => s.y), rg = (Math.max(...ys) - Math.min(...ys)) / 30;
    if (rg < (o.rows || FLAT_ROWS) && (!spots.length || k / TPS - spots[spots.length - 1].t > (o.secs || FLAT_S)))
      spots.push({ t: +(k / TPS).toFixed(2), block: +(GD.progressX(seg[0]) / 30).toFixed(1), rows: +rg.toFixed(2), mode: seg[0].mode });
  }
  return { spots };
}
module.exports = { flatOfRoute, flatOfLevel, FLAT_S, FLAT_ROWS };

if (require.main === module) {
  const files = process.argv.slice(2).filter(x => !x.startsWith("--"));
  if (!files.length) { console.log(require("fs").readFileSync(__filename, "utf8").split("\n").filter(l => l.startsWith("//")).join("\n")); process.exit(1); }
  const { GD, readGdlvl } = require("./io.js"), SOL = require("./solutions.js"); let bad = 0;
  for (const f of files) { const L = readGdlvl(f), S = SOL.get(L.levelStr, true);
    if (!S || !S.events) { console.log(`?     ${L.name}: no saved route`); continue; }
    const r = flatOfLevel(GD, L.level, S.events); if (r.spots.length) bad++;
    console.log(`${r.spots.length ? "FLAT " : "ok   "} ${L.name}: ${r.spots.length} flat flight(s) (${FLAT_S} s within ${FLAT_ROWS} rows)${r.spots.length ? ": " + r.spots.map(s => `${s.t} s block ${s.block} (${s.mode}, ${s.rows} rows)`).join("; ") : ""}`); }
  process.exit(bad ? 1 : 0);
}
