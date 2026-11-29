// Scene: 3D-style gameplay on a table (tools/depth3d.js, DEPTH3D.md). spec.depth = { stations: [{ t: [t0, t1], path: [[t, u, v],
// ...], table?: {Lu, Lv, x, y}, pan?: 0..0.3, cube?: {top, front, side, eye} }] }. Each station is checked by the recipe's rules
// first (a FAIL stops the build) and then drawn: a fixed iso view of a table, the marked path, the drawn cube, a stand-in for
// every real object. Camera / player triggers show only in GD; the viewer draws the locks and moves.
"use strict";
const FX = require("../effects.js"), D3 = require("../depth3d.js");
module.exports = function ({ spec, xOfT, header, objects, GD }) {
  const TPS = 240, path = [];
  for (let i = 0; i <= 60 * TPS; i++) path.push({ x: xOfT(i / TPS), y: 15 });
  const ctx = FX.context({ path, group0: 4101, ch0: 600 }), out = [];
  const tOfX = x => { let lo = -1, hi = 120; for (let i = 0; i < 50; i++) { const m = (lo + hi) / 2; if (xOfT(m) < x) lo = m; else hi = m; } return (lo + hi) / 2; };
  // when the cube is in the air (for its roll): the saved route of the last build, replayed on this level; else a guess
  // around each spike and pad (a rebuild with --look after the first make uses the real route)
  let air = null;
  try {
    const fs = require("fs"), path2 = require("path"), out2 = path2.join(__dirname, "..", "..", "levels", spec.name.toLowerCase().replace(/[^a-z0-9]+/g, "_") + ".gdlvl");
    if (fs.existsSync(out2)) { const sol = require("../solutions.js").get(require("../io.js").readGdlvl(out2).levelStr, true);
      if (sol && sol.ok && sol.events) { const r = GD.run(GD.makeWorld(objects, header), sol.events); air = D3.airOf(r.path); } }
  } catch (e) { console.log("   depth3d: no saved route for the roll (" + e.message + ")"); }
  if (!air) { air = [];
    for (const o of objects) { const k = o.id === 8 ? "spike" : o.id === 35 ? "pad" : null; if (!k) continue; const t = tOfX(o.x); air.push(k === "pad" ? [t, t + 0.6] : [t - 0.21, t + 0.21]); } }
  console.log(`   depth3d: ${air.length} air spans for the roll`);
  for (const s of spec.depth.stations) {
    const st = D3.station(Object.assign({ xOfT, tOfX, objects, air }, s)), notes = D3.check(st);
    for (const n of notes) console.log(`   depth3d ${s.t.join("-")} s: ${n.level} ${n.what}`);
    if (notes.some(n => n.level === "FAIL") && !spec.depth.force) throw new Error(`depth3d: station ${s.t.join("-")} s breaks the recipe (DEPTH3D.md)`);
    for (const o of D3.build(st, ctx, s)) out.push(o);
  }
  for (const o of ctx.prelude()) out.push(o);
  return { objects: out, header: ctx.header(header) };
};
