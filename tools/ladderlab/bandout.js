// node tools/ladderlab/bandout.js [play ...] : recorded GD plays where a flying mode is over its band's roof or under its floor by more than 40 (after a teleport), and how long GD lets it live
const fs = require("fs"), G = require("../gdruns.js"); let L = process.argv.slice(2);
if (!L.length) L = fs.readFileSync("local/ladder/run16/ladder_ids.txt", "utf8").split(/\s+/).filter(Boolean);
let n = 0, bad = 0; for (const p of L) { let c; try { c = G.compare(p); } catch (e) { bad++; continue; } n++;
  const { sim, run } = c, N = Math.min(sim.path.length, run.rows.length); let from = -1;
  for (let t = 1; t < N; t++) { const s = sim.path[t], r = run.rows[t]; if (!r || Math.abs(r.y - s.y) > 1) { if (from >= 0) { console.log(p, "to", t, "sim leaves GD"); from = -1; } continue; }
    const f = /ship|ufo|wave|swing|ball|spider/.test(s.mode) && s.ceilY !== undefined && s.ceilY !== null, d = f ? Math.max(r.y - s.ceilY, s.floorY - r.y) : 0;
    if (d > 40 && from < 0) { from = t; console.log(p, "t", t, s.mode, s.mini ? "mini" : "", "g" + s.grav, "x", r.x.toFixed(0), "y", r.y.toFixed(0), "band", s.floorY, s.ceilY, "out by", d.toFixed(0), s.p2 ? "dual" : "", s.dualFree || s.free ? "free" : ""); }
    else if (d <= 40 && from >= 0) { console.log(p, "  back after", t - from, "ticks", s.mode, "band", s.floorY, s.ceilY); from = -1; } }
  if (from >= 0) console.log(p, "  END after", N - from, "ticks; GD", run.rows.length - 1); if (global.gc) global.gc(); }
console.log(n, "plays read,", bad, "not");
