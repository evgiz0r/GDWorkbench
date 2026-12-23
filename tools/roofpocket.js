// Notches a join leaves in a roof or floor. Usage: node tools/roofpocket.js <level.gdlvl> [--route r.json]
//        node tools/roofpocket.js <spec.json> --route r.json --write   (a built level: fill them while the route clears)
//
// A flying section's wall often ends on its way up (or down) and the join's roof starts a few rows lower: between them stays a
// narrow notch, a lone tooth and a strip one column wide, which reads as a broken structure (Evgeni 2026-12-21, Hellgate 1:34:
// "fixing the bad structures all over the place"; found by eye at 39.8 s, the wave's way out). A notch = a run of 1-5 cells
// with no block between two blocks of one row, closed by blocks behind within 6 rows, the route no more than 12 units in it (a wave on a D tile slides under), within NEAR
// columns of a mode change out of or into a flying mode; a slot 1-2 wide and 4+ deep counts with nothing behind it (GDLM 130, 31 s: just past
// the wave gate, 2026-12-23). notches(solid, slope, low, high, c) -> [{side, r, cells, tooth}].
// tools/typebuild.js fills them on the joined layout, each kept only while the route still clears; the filled face gets D
// tiles, so a held wave slides on (tools/wavearm.js).
// A POINT = roof hanging 3+ rows under the roof right after it and the roof a few columns before it, just before the portal: a
// rock spike in the ship's way with open air behind (Hellgate 1:34 v25 at 75.3 s, ship -> robot; found by eye). points() below;
// only reported (rules.js "notches"): the cause was typebuild's room to jump cut, which now takes the whole join (j0).
"use strict";
const NEAR = 10, FLY = new Set(["ship", "wave", "ufo", "swing"]);

// solid / slope: Sets of "c,r"; at(c) = [lowest y, highest y] of the route over column c (units), null = not there
function notches(solid, slope, at, cp) {
  const out = [], has = (c, r) => solid.has(c + "," + r);
  for (const up of [1, -1]) { const seen = new Set();
    const clear = (c, r) => [c - 1, c, c + 1].every(q => { const y = at(q); return !y || (up > 0 ? y[1] <= r * 30 + 12 : y[0] >= (r + 1) * 30 - 12); });
    for (let k = 0; k < 45; k++) { const r = up > 0 ? k : 44 - k;
      for (let c = cp - NEAR; c <= cp + NEAR; c++) { if (has(c, r) || !has(c - 1, r) || seen.has(c)) continue;
        let e = c; while (!has(e + 1, r) && e - c < 5) e++; if (!has(e + 1, r) || e - c >= 5) continue;
        const cells = []; let ok = true;
        for (let q = c; q <= e && ok; q++) { let d = 0; while (d <= 6 && !has(q, r + d * up)) cells.push([q, r + up * d++]); if (d > 6 || !clear(q, r)) ok = false; }
        // a SLOT 1-2 columns wide between two walls 4+ rows deep reads as a crack even when nothing closes it behind: up to the shorter wall
        if (!ok && e - c < 2) { let d = 0; while (d < 40 && has(c - 1, r + d * up) && has(e + 1, r + d * up)) d++;
          cells.length = 0; for (let q = c; q <= e; q++) for (let k = 0; k < d && !has(q, r + k * up); k++) cells.push([q, r + k * up]); ok = d >= 4 && [...Array(e - c + 1).keys()].every(i => clear(c + i, r)); }
        // past the change only upright ones: a valley between two slopes there is the next part's own play
        if (ok && c > cp && (e - c > 2 || cells.some(q => slope.has(q.join())))) ok = false;
        if (!ok) continue; for (let q = c; q <= e; q++) seen.add(q);
        // a slope tooth left hanging alone beside the filled face, one row toward the play, goes with it
        const tooth = [c - 1, c, e, e + 1].map(q => [q, r - up]).filter(([q, s]) => slope.has(q + "," + s) && !has(q - 1, s) && !has(q + 1, s) && !slope.has((q - 1) + "," + s) && !slope.has((q + 1) + "," + s));
        out.push({ side: up > 0 ? "roof" : "floor", r, c, e, cells, tooth, deep: cells.length / (e - c + 1) }); c = e; } } }
  return out;
}
// under(c): the lowest roof row over the route in column c (null: open to the sky)
function points(solid, slope, at, cp) {
  const out = [], under = c => { const y = at(c); if (!y) return null; for (let r = Math.floor(y[1] / 30); r < y[1] / 30 + 16; r++) if (solid.has(c + "," + r) || slope.has(c + "," + r)) return r; return Infinity; };
  for (let c = cp - 8; c < cp; c++) { const b = under(c); if (b == null || b === Infinity) continue;
    const up = (from, to) => { let m = -1; for (let q = from; q <= to; q++) { const u = under(q); if (u != null) m = Math.max(m, u); } return m; };
    if (up(c + 1, c + 2) >= b + 3 && up(c - 6, c - 1) >= b + 3) { out.push({ c, r: b }); c += 2; } }
  return out;
}
const span = (GD, path) => { const m = new Map(); for (const s of path) { const c = Math.floor(GD.progressX(s) / 30), y = GD.worldXY(s)[1], q = m.get(c); if (q) { q[0] = Math.min(q[0], y); q[1] = Math.max(q[1], y); } else m.set(c, [y, y]); } return c => m.get(c) || null; };
const exits = (GD, path) => { const out = []; for (let i = 1; i < path.length; i++) if (path[i].mode !== path[i - 1].mode && (FLY.has(path[i - 1].mode) || FLY.has(path[i].mode))) out.push(Math.floor(GD.progressX(path[i]) / 30)); return out; };

// the notches left on a finished level (objects + route path), pits with a hazard in them left out
function ofLevel(GD, w, path) {
  const solid = new Set(), slope = new Set(), haz = new Set();
  for (const o of w.objects) { const d = GD.objInfo(o.id, o); if (!d) continue; const k = Math.floor(o.x / 30) + "," + Math.floor(o.y / 30); if (d.kind === "solid") solid.add(k); else if (d.kind === "slope") slope.add(k); else if (d.kind === "hazard") haz.add(k); }
  for (const k of require("./holes.js").insides(GD.objInfo, w.objects)) solid.add(k);   // a hollowed wall is a wall
  const at = span(GD, path), out = []; for (const c of exits(GD, path)) for (const q of notches(solid, slope, at, c)) if (!q.cells.some(k => haz.has(k.join()))) out.push({ ...q, exit: c });
  for (const c of exits(GD, path)) for (const q of points(solid, slope, at, c)) out.push({ side: "point", c: q.c, e: q.c, r: q.r, cells: [], tooth: [], exit: c });
  return out;
}
module.exports = { notches, points, span, exits, ofLevel, NEAR };

if (require.main === module) {
  const io = require("./io.js"), GD = io.GD, fs = require("fs"), f = process.argv[2], ri = process.argv.indexOf("--route");
  if (!f) { console.log("node tools/roofpocket.js <level.gdlvl> [--route r.json]"); process.exit(1); }
  // a built spec: each notch filled flush with blocks (D tiles on the new face, so a held wave slides on), only while the route clears
  if (/\.json$/.test(f)) {
    const SW = require("./swapsection.js"), r0 = process.argv[ri + 1], write = process.argv.includes("--write"), old = fs.readFileSync(f), left = new Set(); let n = 0;
    for (let k = 0; k < 24; k++) { const L = SW.load(f, r0), q = ofLevel(GD, L.w, L.run.path).find(o => o.side !== "point" && !left.has(o.side + o.c + "," + o.r)); if (!q) break;
      console.log(`NOTCH ${q.side} columns ${q.c}-${q.e} row ${q.r}, ${q.cells.length} cell(s)`); left.add(q.side + q.c + "," + q.r); if (!write) { n++; continue; }
      const was = fs.readFileSync(f), spec = JSON.parse(was), fill = new Set(q.cells.map(c => c.join())), tooth = new Set(q.tooth.map(c => c.join())), key = o => o[1] + "," + o[2], dn = q.side === "roof" ? -1 : 1;
      if (spec.objects.some(o => Array.isArray(o) && fill.has(key(o)) && !["block", "slope", 1755].includes(o[0]))) { console.log("  something stands in it: left"); continue; }
      const face = []; for (let c = q.c; c <= q.e; c++) if (tooth.has(c + "," + (q.r + dn)) || !spec.objects.some(o => Array.isArray(o) && key(o) === c + "," + (q.r + dn))) face.push([1755, c, q.r + dn, { props: { 129: "3" } }]);
      spec.objects = spec.objects.filter(o => !(Array.isArray(o) && (fill.has(key(o)) || o[0] === "slope" && tooth.has(key(o))))).concat(q.cells.map(c => ["block", c[0], c[1]]), face);
      fs.writeFileSync(f, JSON.stringify(spec)); if (SW.load(f, r0).run.done) n++; else { fs.writeFileSync(f, was); console.log("  the route needs it: left"); } }
    if (!write) fs.writeFileSync(f, old); console.log(write ? `${n} notch(es) filled` : `${n} notch(es)`); process.exit(0);
  }
  const L = io.readGdlvl(f), w = GD.makeWorld(L.level.objects, L.level.header), rf = ri > 0 ? process.argv[ri + 1] : f.replace(/\.gdlvl$/, ".route.json");
  const R = fs.existsSync(rf) ? JSON.parse(fs.readFileSync(rf, "utf8")) : require("./solutions.js").get(L.levelStr, true); if (!R) { console.log("no route"); process.exit(1); }
  const q = ofLevel(GD, w, GD.run(w, R.events || R).path);
  for (const n of q) console.log(n.side === "point" ? `POINT column ${n.c}, down to row ${n.r}, before the way out at column ${n.exit}` : `NOTCH ${n.side} columns ${n.c}-${n.e} row ${n.r}, ${n.cells.length} cell(s), at the way out at column ${n.exit}`);
  console.log(q.length ? `${q.length} notch(es) / point(s)` : "no notches"); process.exit(q.length ? 1 : 0);
}
