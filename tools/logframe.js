#!/usr/bin/env node
// node tools/logframe.js <level.gdlvl> <probe attempt .jsonl ...> [--edge 0.1]
//   Is the player ever near the top or bottom edge of the screen IN THE REAL GAME? Reads GD's own camera from a probe mod log
//   ("tick" lines: p = the player, cam = the view's bottom left) and the level's zoom triggers (1913), and lists every stretch
//   where he is within --edge (a tenth) of the view's top or bottom, with his highest / lowest row (0 = bottom, 1 = top).
//   Exit 1 when there is one. Built 2026-12-23: Canvas Run's first wave turned at row 0.97 for 0.08 s, which gdframe.js (the
//   sim's camera, no static camera chain) and camvs.js (camera triggers left out) both missed.
//   Limit: a zoom trigger counts as done the moment he passes it, so a stretch inside a slow zoom is a little off.
"use strict";
const fs = require("fs"), VIEW = 320;

function edges(level, ticks, edge = 0.1) {
  const zooms = level.objects.filter(o => o.id === 1913).map(o => ({ x: o.x, z: +o.props["371"] || 1 })).sort((a, b) => a.x - b.x), out = [];
  let run = null, zi = -1;
  for (const k of ticks) {
    const x = k.p[8], y = k.p[9]; while (zi + 1 < zooms.length && zooms[zi + 1].x <= x) zi++;
    const z = zi < 0 ? 1 : zooms[zi].z, row = (y - k.cam[1]) * z / VIEW;
    if (row > 1 - edge || row < edge) { if (!run) out.push(run = { mode: k.p[3], from: k.lt, to: k.lt, lo: row, hi: row, zoom: z }); run.to = k.lt; run.lo = Math.min(run.lo, row); run.hi = Math.max(run.hi, row); } else run = null;
  }
  return out;
}
const ticksOf = file => fs.readFileSync(file, "utf8").split("\n").filter(l => l.startsWith('{"t":"tick"')).map(l => JSON.parse(l)).filter(k => k.cam);
module.exports = { edges, ticksOf };

if (require.main === module) {
  const a = process.argv.slice(2), i = a.indexOf("--edge"), edge = i >= 0 ? +a.splice(i, 2)[1] : 0.1, [lvl, ...logs] = a;
  if (!lvl || !logs.length) { console.log("node tools/logframe.js <level.gdlvl> <probe attempt .jsonl ...> [--edge 0.1]"); process.exit(2); }
  const level = require("./io.js").readGdlvl(lvl).level; let bad = 0;
  for (const f of logs) { const t = ticksOf(f), e = edges(level, t, edge); bad += e.length;
    console.log(`${require("path").basename(f)}: ${t.length} ticks, ${e.length ? e.length + " stretch(es) at the screen's edge" : "he stays off the screen's edges"}`);
    for (const r of e) console.log(`  EDGE ${r.mode} ${r.from.toFixed(2)}-${r.to.toFixed(2)} s  row ${r.lo.toFixed(2)}..${r.hi.toFixed(2)}  zoom ${r.zoom}`); }
  process.exit(bad ? 1 : 0);
}
