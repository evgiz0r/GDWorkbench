// node tools/nakedsurf.js <level.gdlvl ...> [--min 0.25] [--ride 1.2]
//   -> NO NAKED FLOOR OR ROOF PLAY (Evgeni 2026-12-02 on GDLM 103 82.55 s: "way too much room on the ground for a ship, it
//      could just slide all the way. i think for now lets block all floors with structures, we are not good with floors and
//      roof play. just always structure, make higher if needed"; 103.32 s: "roof play looks bad again. no roofs, just
//      structures, and more zoomed out on screen if needed"; GDLM 102 31.9 s: "lets block all naked roof/floors in the level";
//      GENERATOR_ISSUES g061). Along the saved route, tick by tick:
//      NAKED  the player rests on the band's own edge (GD's ground, or the flying band's floor / roof line) instead of a
//             block, for --min s (default 0.25) or more in one go -- in every mode;
//      RIDE   a flying player (ship, ufo, wave, swing) pinned to one surface, block or not, for --ride s (default 1.2) or more:
//             a slide along a floor or roof the route lives on.
//   One line per stretch with its time, block and mode; a summary per mode. The fix lives in the generators (structures
//   under and over the play, the band edge never a surface); rules.js "naked floor".
//   Exported: check(file, opts) -> {from, items[], issues[], secs: {naked, ride}}.
"use strict";
const FLY = new Set(["ship", "ufo", "wave", "swing"]);
function check(file, opts = {}) {
  const { GD, readGdlvl } = require("./io.js"), L = readGdlvl(file), R = require("./shiproom.js").routeOf(L, file);
  if (!R) return { from: null, items: [], issues: [], secs: { naked: 0, ride: 0 } };
  const MIN = (opts.min ?? 0.25) * 240, RIDE = (opts.ride ?? 1.2) * 240;
  const w = GD.makeWorld(L.level.objects, L.level.header), p = GD.run(w, R.events.filter(e => typeof e === "object")).path;
  // a block right under (floor) / over (roof) the player's box holds it: then the edge is a structure, not naked
  const idx = new Map(); for (const o of w.solids || []) for (let k = Math.floor(o.x0 / 30); k <= Math.floor(o.x1 / 30); k++) { if (!idx.has(k)) idx.set(k, []); idx.get(k).push(o); }
  const held = (x, y, h, edge) => (idx.get(Math.floor(x / 30)) || []).concat(idx.get(Math.floor(x / 30) - 1) || [], idx.get(Math.floor(x / 30) + 1) || [])
    .some(o => o.x1 > x - h && o.x0 < x + h && (edge === "floor" ? Math.abs(o.y1 - (y - h)) < 3 : Math.abs(o.y0 - (y + h)) < 3));
  const items = []; let cur = null;
  const flush = () => { if (!cur) return; const n = cur.t1 - cur.t0 + 1;
    if ((cur.kind === "NAKED" && n >= MIN) || (cur.kind === "RIDE" && n >= RIDE))
      items.push({ kind: cur.kind, mode: cur.mode, edge: cur.edge, t: +(cur.t0 / 240).toFixed(2), secs: +(n / 240).toFixed(2), block: +(cur.x / 30).toFixed(1) });
    cur = null; };
  const ride = [null];
  for (let i = 0; i < p.length; i++) { const s = p[i]; if (!s || s.dead) break;
    const h = s.mode === "wave" ? 5 : 15, onF = Math.abs(s.y - h - (s.floorY ?? 0)) < 1.5, onC = s.ceilY != null && Math.abs(s.y + h - s.ceilY) < 1.5;
    const edge = onF ? "floor" : onC ? "roof" : null;
    // naked: on the band's own edge (no block is what holds it there: the band line is GD's ground or the flying band)
    const k = edge && !held(s.x, s.y, h, edge) ? "NAKED" : null;
    if (k && cur && cur.kind === k && cur.edge === edge && cur.t1 === i - 1) cur.t1 = i;
    else { if (cur && cur.kind === "NAKED") flush(); if (k) cur = { kind: k, mode: s.mode, edge, t0: i, t1: i, x: s.x }; }
    // ride: a flying player on any surface (grounded on a block, or the band edge), unbroken
    const on = FLY.has(s.mode) && (s.grounded || edge), r = ride[0];
    if (on && r && r.t1 === i - 1) r.t1 = i;
    else { if (r && r.t1 - r.t0 + 1 >= RIDE) items.push({ kind: "RIDE", mode: r.mode, t: +(r.t0 / 240).toFixed(2), secs: +((r.t1 - r.t0 + 1) / 240).toFixed(2), block: +(r.x / 30).toFixed(1) });
      ride[0] = on ? { t0: i, t1: i, mode: s.mode, x: s.x } : null; } }
  flush(); if (ride[0] && ride[0].t1 - ride[0].t0 + 1 >= RIDE) { const r = ride[0]; items.push({ kind: "RIDE", mode: r.mode, t: +(r.t0 / 240).toFixed(2), secs: +((r.t1 - r.t0 + 1) / 240).toFixed(2), block: +(r.x / 30).toFixed(1) }); }
  items.sort((a, b) => a.t - b.t);
  const secs = { naked: +items.filter(q => q.kind === "NAKED").reduce((a, q) => a + q.secs, 0).toFixed(2), ride: +items.filter(q => q.kind === "RIDE").reduce((a, q) => a + q.secs, 0).toFixed(2) };
  return { from: R.from, items, secs, issues: items.map(q => `${q.kind}: ${q.mode}${q.edge ? " on the " + (q.edge === "floor" ? "band floor / ground" : "band roof") : " pinned to a surface"} for ${q.secs} s from ${q.t} s (block ${q.block}) (Evgeni 2026-12-02: "just always structure")`) };
}
module.exports = { check };
if (require.main === module) {
  require("./heavy.js").claim();
  const a = process.argv.slice(2), op = k => { const i = a.indexOf(k); return i >= 0 ? +a[i + 1] : undefined; };
  for (const f of a.filter(x => x.endsWith(".gdlvl"))) { const r = check(f, { min: op("--min"), ride: op("--ride") });
    console.log(`${f}: ${r.from ? "" : "no route; "}${r.items.length} stretches (naked ${r.secs.naked} s, riding ${r.secs.ride} s)`);
    for (const s of r.issues) console.log("  " + s); }
}
