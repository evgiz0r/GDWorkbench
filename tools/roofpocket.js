// Notches a join leaves in a roof or floor. Usage: node tools/roofpocket.js <level.gdlvl> [--route r.json]
//
// A flying section's wall often ends on its way up (or down) and the join's roof starts a few rows lower: between them stays a
// narrow notch, a lone tooth and a strip one column wide, which reads as a broken structure (Evgeni 2026-12-21, Hellgate 1:34:
// "fixing the bad structures all over the place"; found by eye at 39.8 s, the wave's way out). A notch = a run of 1-5 cells
// with no block between two blocks of one row, closed by blocks behind within 6 rows, the route no more than 12 units in it (a wave on a D tile slides under), within NEAR
// columns of a mode change out of a flying mode. notches(solid, slope, low, high, c) -> [{side, r, cells, tooth}].
// tools/typebuild.js fills them on the joined layout, each kept only while the route still clears; the filled face gets D
// tiles, so a held wave slides on (tools/wavearm.js).
"use strict";
const NEAR = 10, FLY = new Set(["ship", "wave", "ufo", "swing"]);

// solid / slope: Sets of "c,r"; at(c) = [lowest y, highest y] of the route over column c (units), null = not there
function notches(solid, slope, at, cp) {
  const out = [], has = (c, r) => solid.has(c + "," + r);
  for (const up of [1, -1]) { const seen = new Set();
    const clear = (c, r) => [c - 1, c, c + 1].every(q => { const y = at(q); return !y || (up > 0 ? y[1] <= r * 30 + 12 : y[0] >= (r + 1) * 30 - 12); });
    for (let k = 0; k < 45; k++) { const r = up > 0 ? k : 44 - k;
      for (let c = cp - NEAR; c <= cp; c++) { if (has(c, r) || !has(c - 1, r) || seen.has(c)) continue;
        let e = c; while (!has(e + 1, r) && e - c < 5) e++; if (!has(e + 1, r) || e - c >= 5) continue;
        const cells = []; let ok = true;
        for (let q = c; q <= e && ok; q++) { let d = 0; while (d <= 6 && !has(q, r + d * up)) cells.push([q, r + up * d++]); if (d > 6 || !clear(q, r)) ok = false; }
        if (!ok) continue; for (let q = c; q <= e; q++) seen.add(q);
        // a slope tooth left hanging alone beside the filled face, one row toward the play, goes with it
        const tooth = [c - 1, c, e, e + 1].map(q => [q, r - up]).filter(([q, s]) => slope.has(q + "," + s) && !has(q - 1, s) && !has(q + 1, s) && !slope.has((q - 1) + "," + s) && !slope.has((q + 1) + "," + s));
        out.push({ side: up > 0 ? "roof" : "floor", r, c, e, cells, tooth, deep: cells.length / (e - c + 1) }); c = e; } } }
  return out;
}
const span = (GD, path) => { const m = new Map(); for (const s of path) { const c = Math.floor(GD.progressX(s) / 30), y = GD.worldXY(s)[1], q = m.get(c); if (q) { q[0] = Math.min(q[0], y); q[1] = Math.max(q[1], y); } else m.set(c, [y, y]); } return c => m.get(c) || null; };
const exits = (GD, path) => { const out = []; for (let i = 1; i < path.length; i++) if (path[i].mode !== path[i - 1].mode && FLY.has(path[i - 1].mode)) out.push(Math.floor(GD.progressX(path[i]) / 30)); return out; };

// the notches left on a finished level (objects + route path), pits with a hazard in them left out
function ofLevel(GD, w, path) {
  const solid = new Set(), slope = new Set(), haz = new Set();
  for (const o of w.objects) { const d = GD.objInfo(o.id, o); if (!d) continue; const k = Math.floor(o.x / 30) + "," + Math.floor(o.y / 30); if (d.kind === "solid") solid.add(k); else if (d.kind === "slope") slope.add(k); else if (d.kind === "hazard") haz.add(k); }
  const at = span(GD, path), out = []; for (const c of exits(GD, path)) for (const q of notches(solid, slope, at, c)) if (!q.cells.some(k => haz.has(k.join()))) out.push({ ...q, exit: c });
  return out;
}
module.exports = { notches, span, exits, ofLevel, NEAR };

if (require.main === module) {
  const io = require("./io.js"), GD = io.GD, fs = require("fs"), f = process.argv[2], ri = process.argv.indexOf("--route");
  if (!f) { console.log("node tools/roofpocket.js <level.gdlvl> [--route r.json]"); process.exit(1); }
  const L = io.readGdlvl(f), w = GD.makeWorld(L.level.objects, L.level.header), rf = ri > 0 ? process.argv[ri + 1] : f.replace(/\.gdlvl$/, ".route.json");
  const R = JSON.parse(fs.readFileSync(rf, "utf8")), q = ofLevel(GD, w, GD.run(w, R.events || R).path);
  for (const n of q) console.log(`NOTCH ${n.side} columns ${n.c}-${n.e} row ${n.r}, ${n.cells.length} cell(s), at the way out at column ${n.exit}`);
  console.log(q.length ? `${q.length} notch(es)` : "no notches"); process.exit(q.length ? 1 : 0);
}
