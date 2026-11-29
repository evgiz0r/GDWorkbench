// Scene: 3D-style gameplay on a table (tools/depth3d.js, DEPTH3D.md). spec.depth = { stations: [{ t: [t0, t1], path: [[t, u, v],
// ...], table?: {Lu, Lv, x, y}, pan?: 0..0.3, cube?: {top, front, side, eye} }] }. Each station is checked by the recipe's rules
// first (a FAIL stops the build) and then drawn: a fixed iso view of a table, the marked path, the drawn cube, a stand-in for
// every real object. Camera / player triggers show only in GD; the viewer draws the locks and moves.
"use strict";
const FX = require("../effects.js"), D3 = require("../depth3d.js");
module.exports = function ({ spec, xOfT, header, objects }) {
  const TPS = 240, path = [];
  for (let i = 0; i <= 60 * TPS; i++) path.push({ x: xOfT(i / TPS), y: 15 });
  const ctx = FX.context({ path, group0: 4101, ch0: 600 }), out = [];
  const tOfX = x => { let lo = -1, hi = 120; for (let i = 0; i < 50; i++) { const m = (lo + hi) / 2; if (xOfT(m) < x) lo = m; else hi = m; } return (lo + hi) / 2; };
  for (const s of spec.depth.stations) {
    const st = D3.station(Object.assign({ xOfT, tOfX, objects }, s)), notes = D3.check(st);
    for (const n of notes) console.log(`   depth3d ${s.t.join("-")} s: ${n.level} ${n.what}`);
    if (notes.some(n => n.level === "FAIL") && !spec.depth.force) throw new Error(`depth3d: station ${s.t.join("-")} s breaks the recipe (DEPTH3D.md)`);
    for (const o of D3.build(st, ctx, s)) out.push(o);
  }
  for (const o of ctx.prelude()) out.push(o);
  return { objects: out, header: ctx.header(header) };
};
