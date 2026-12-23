// Structures that touch only by a corner. Usage: node tools/cornerpinch.js <level.gdlvl> [--route r.json]
//                                                node tools/cornerpinch.js <spec.json> --route r.json --write
//
// A ceiling (or floor) that steps down exactly where the next block starts leaves the two joined by one corner: their outlines cross
// there and a scrap of trim lies over the first spike (full Hellgate at 19 s and 43 s, seen in GD's own screenshots on 2026-12-23 after
// Evgeni's "there are like weird holes when the join / restructuring happens and it looks bad"). pinches(solid, slope, haz, at) ->
// [{c, r, side, cells}]: the cells BEHIND the corner, on the side away from the player, that make the two one structure (the whole run
// over the lower block up to the next block, no notch left). Nothing in the play moves: a cell the route comes near, or one with a hazard or
// another object in it, is never filled. tools/typebuild.js runs it on the joined layout (brief.pinchCorners: false = off);
// --write does it on a built spec, kept only while the route clears. Test: node tests/handtools.js.
"use strict";
const RUN = 12;                          // the longest run of cells filled behind one corner
const key = (c, r) => c + "," + r;

// solid / slope / haz: Sets of "c,r"; at(c) = [lowest y, highest y] of the route over column c (units), null = not there
function pinches(solid, slope, haz, at) {
  const out = [], done = new Set(), has = (c, r) => solid.has(key(c, r)), any = (c, r) => has(c, r) || slope.has(key(c, r));
  const span = c => { let lo = Infinity, hi = -Infinity; for (let q = c - 2; q <= c + 2; q++) { const y = at(q); if (y) { lo = Math.min(lo, y[0]); hi = Math.max(hi, y[1]); } } return lo > hi ? null : [lo, hi]; };
  for (const k of solid) { const [c, r] = k.split(",").map(Number);
    for (const d of [1, -1]) for (const v of [1, -1]) {        // this block and the one a column over (d), a row nearer the play (-v)
      if (!has(c + d, r - v) || any(c + d, r) || any(c, r - v)) continue;
      const y = span(c); if (!y) continue; const side = v > 0 ? "roof" : "floor";
      if (side === "roof" ? y[1] > (r - 1) * 30 - 10 : y[0] < (r + 2) * 30 + 10) continue;   // the play is on the other side, or between
      const cells = []; let q = c + d;
      while (cells.length < RUN && has(q, r - v) && !any(q, r) && !haz.has(key(q, r))) { cells.push([q, r]); q += d; }
      if (!cells.length || (cells.length === RUN && !any(q, r))) cells.splice(1);
      const fresh = cells.filter(x => !done.has(x.join())); if (!fresh.length) continue;
      fresh.forEach(x => done.add(x.join())); out.push({ c, r, side, cells: fresh }); } }
  return out.sort((a, b) => a.c - b.c);
}
function ofLevel(GD, w, path) {
  const solid = new Set(), slope = new Set(), haz = new Set(), m = new Map();
  for (const o of w.objects) { const d = GD.objInfo(o.id, o); if (!d) continue; const k = key(Math.floor(o.x / 30), Math.floor(o.y / 30));
    if (d.kind === "solid") solid.add(k); else if (d.kind === "slope") slope.add(k); else if (d.kind && d.kind !== "deco" && d.kind !== "trigger") haz.add(k); }
  for (const s of path) { const c = Math.floor(GD.progressX(s) / 30), y = GD.worldXY(s)[1], q = m.get(c); if (q) { q[0] = Math.min(q[0], y); q[1] = Math.max(q[1], y); } else m.set(c, [y, y]); }
  return pinches(solid, slope, haz, c => m.get(c) || null);
}
module.exports = { pinches, ofLevel };

if (require.main === module) {
  const io = require("./io.js"), GD = io.GD, fs = require("fs"), a = process.argv.slice(2), f = a[0], ri = a.indexOf("--route");
  if (!f) { console.log("node tools/cornerpinch.js <level.gdlvl | spec.json --write> [--route r.json]"); process.exit(1); }
  const rf = ri >= 0 ? a[ri + 1] : f.replace(/\.gdlvl$/, ".route.json");
  if (/\.json$/.test(f)) {
    const SW = require("./swapsection.js"), L = SW.load(f, rf), P = ofLevel(GD, L.w, L.run.path), spec = JSON.parse(fs.readFileSync(f, "utf8"));
    for (const p of P) { console.log(`PINCH ${p.side} at column ${p.c} row ${p.r}: ${p.cells.length} cell(s) behind it`); p.cells.forEach(([c, r]) => spec.objects.push(["block", c, r])); }
    if (P.length && a.includes("--write")) { const old = fs.readFileSync(f); fs.writeFileSync(f, JSON.stringify(spec));
      const ok = SW.load(f, rf).run.done; if (!ok) fs.writeFileSync(f, old); console.log(ok ? `${P.length} corner(s) filled` : "the route no longer clears: nothing written"); }
    else console.log(`${P.length} corner(s)`);
  } else {
    const L = io.readGdlvl(f), w = GD.makeWorld(L.level.objects, L.level.header), R = JSON.parse(fs.readFileSync(rf, "utf8")), P = ofLevel(GD, w, GD.run(w, R.events || R).path);
    for (const p of P) console.log(`PINCH ${p.side} at column ${p.c} row ${p.r}`); console.log(P.length ? `${P.length} corner(s)` : "no corners"); process.exit(P.length ? 1 : 0);
  }
}
