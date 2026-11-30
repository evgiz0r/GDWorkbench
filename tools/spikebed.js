#!/usr/bin/env node
// Usage: node tools/spikebed.js <level.gdlvl ...> [--min 4] [--json]
// Holes in a spike bed: a floor (or ceiling) lined with hazards where cells between them are left bare, so the player can
// land between the spikes and hop along the floor under the gameplay (Evgeni 2026-11-30, TowerOfSkill v10 at ~43%: "i
// believe in some section not the whole floor/roof is covered in hazard and i could skip through the floor" -- floor 2's
// bed had a spike on every other column, 54 units of bare floor between each, wide enough for a cube to land on).
// A bed = 4+ hazard cells in one row on top of a solid row (or hanging under one), each within 3 cells of the next;
// a HOLE = a bed 6+ cells long with 30%+ of its cells empty and the solid behind them (landing spots along it: a gap here and
// there between spikes is ordinary design, a bed that is half bare is a floor to hop along). check(level) -> {beds, holes:[{block,
// row, side, run}]}; rules.js "spike bed". The fix in the generators: fill every cell of a bed (sectiongen hazard floors).
const OBJ = require("../lib/objects.js");

function check(level, o = {}) {
  const min = o.min || 4; o = Object.assign({ span: 6, share: 0.3 }, o); const solid = new Set(), haz = new Map(), any = new Set();
  for (const q of level.objects) {
    const k = (OBJ.objInfo(q.id) || {}).kind; if (k !== "solid" && k !== "slope" && k !== "hazard") continue;
    const p = q.props || {}, s = +(p[32] || 1); if (s < 0.6) continue;
    const key = Math.floor(q.x / 30) + "," + Math.floor(q.y / 30); any.add(key);
    if (k === "hazard") { const flip = +(p[5] || 0) === 1 || Math.abs(((+(p[6] || 0)) % 360 + 360) % 360 - 180) < 1; haz.set(key, flip ? "down" : "up"); }
    else if (k === "solid") solid.add(key);
  }
  const holes = [], beds = [];
  for (const side of ["floor", "ceiling"]) {
    const dr = side === "floor" ? -1 : 1, want = side === "floor" ? "up" : "down", rows = new Map();
    for (const [key, dir] of haz) { if (dir !== want) continue; const [c, r] = key.split(",").map(Number);
      if (!solid.has(c + "," + (r + dr))) continue; if (!rows.has(r)) rows.set(r, []); rows.get(r).push(c); }
    for (const [r, cs] of rows) { cs.sort((a, b) => a - b);
      let run = [cs[0]];
      const flush = () => { if (run.length >= min) { const gaps = [];
          for (let c = run[0]; c <= run[run.length - 1]; c++) { const key = c + "," + r;
            if (!any.has(key) && solid.has(c + "," + (r + dr))) gaps.push(c); }
          beds.push({ row: r, side, from: run[0], to: run[run.length - 1], holes: gaps.length });
          const span = run[run.length - 1] - run[0] + 1;
          if (gaps.length && span >= o.span && gaps.length >= o.share * span) holes.push({ block: gaps[0], row: r, side, run: `${run[0]}-${run[run.length - 1]}`, cells: gaps.length, at: gaps }); }
        };
      for (let i = 1; i < cs.length; i++) { if (cs[i] - cs[i - 1] <= 3) run.push(cs[i]); else { flush(); run = [cs[i]]; } }
      flush(); }
  }
  holes.sort((a, b) => a.block - b.block);
  // with a route: only beds the player can land on -- the route passes within 5 rows of a hole in a mode that stands on that
  // side (cube, robot, ball, spider, ufo; a floor in normal gravity, a ceiling upside down). A ship corridor's sparse roof is
  // not a floor to hop along.
  if (o.path) { const { GD } = require("./io.js"), near = new Set();
    for (const s of o.path) { if (!/^(cube|robot|ball|spider|ufo)$/.test(s.mode)) continue; const [x, y] = GD.worldXY(s), c = Math.floor(x / 30), r = Math.floor(y / 30);
      const ud = s.grav < 0; for (let d = 0; d <= 5; d++) near.add(c + "," + (ud ? r + d : r - d) + "," + (ud ? "ceiling" : "floor")); }
    return { beds, holes: holes.filter(h => h.at.some(c => near.has(c + "," + h.row + "," + h.side))), routed: true }; }
  return { beds, holes };
}
module.exports = { check };

if (require.main === module) {
  const { readGdlvl } = require("./io.js"), a = process.argv.slice(2), mi = a.indexOf("--min"), min = mi >= 0 ? +a[mi + 1] : 4;
  const files = a.filter(f => f.endsWith(".gdlvl")); let bad = 0;
  for (const f of files) { const L = readGdlvl(f); let path = null;
    try { const ev = require("./sceneview.js").routeOf(f, L).events; if (ev && ev.length) { const { GD } = require("./io.js"); path = GD.run(GD.makeWorld(L.level.objects, L.level.header), ev).path; } } catch (e) {}
    const r = check(L.level, { min, path }); if (r.holes.length) bad++;
    if (a.includes("--json")) { console.log(JSON.stringify({ file: f, ...r })); continue; }
    console.log(`${r.holes.length ? "!!" : "ok"} ${L.name}: ${r.beds.length} spike bed(s), ${r.holes.length} with holes${r.routed ? " the route can land on" : " (no route: every bed)"}`);
    for (const h of r.holes) console.log(`   HOLE: ${h.side} bed row ${h.row}, blocks ${h.run}: ${h.cells} bare cell(s) to land on (first at block ${h.block})`); }
  process.exit(bad ? 1 : 0);
}
