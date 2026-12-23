#!/usr/bin/env node
// node tools/calmroute.js <spec.json> --route r.json --at 58.88,93.69 [--write]      the planned route flown where a hand has room
//
// Evgeni 2026-12-23: "without any really annoying spikes of difficulty". tools/awkward.js spike names the seconds where a player who is a
// little late and a little off dies far more often than round them; often the walls are fine and only the PLANNED flight hugs one. Here the
// two clicks before such a spot (and the one after) are moved and held a little longer or shorter, in the real physics, and the version the
// imperfect hand (lib/flyhand.js) survives most often wins -- if the whole level still clears. Nothing in the level changes. A spot that
// stays bad needs its walls opened by hand. Test: node tests/calmroute.js.
"use strict";
const fs = require("fs");
const { GD } = require("./io.js"), SW = require("./swapsection.js"), A = require("./awkward.js"), FH = require("../lib/flyhand.js");
const TPS = 240, TRIALS = 14, FROM_S = 0.7, FLY_S = 0.85;

// share of imperfect hands that die when they take over round t
function deadly(L, t, trials = TRIALS) { let n = 0, dead = 0, seed = 11; const R = () => { seed = seed * 16807 % 2147483647; return seed / 2147483647; };
  for (const d of [-FROM_S, -0.45, -0.2, 0]) { const k = Math.round((t + d) * TPS); if (k < 2 || k >= L.end - 10) continue; const mode = L.path[k].mode;
    for (let j = 0; j < trials; j++) { const s = L.at(k); FH.fly(GD, L.w, L.path, mode, s, k + Math.round(FLY_S * TPS), R); n++; if (s.dead) dead++; } }
  return n ? dead / n : 0; }
const evOf = P => P.flatMap(p => [{ tick: p.a, type: "press" }, { tick: p.b, type: "release" }]);
const ok = P => P.every((p, i) => p.a > 0 && p.b > p.a + 1 && (!P[i + 1] || P[i + 1].a > p.b + 2));

function calm(S, L, t, o = {}) {
  const k = Math.round(t * TPS), i = L.P.reduce((b, p, j) => p.a <= k ? j : b, 0), idx = [i - 1, i, i + 1].filter(j => L.P[j] && Math.abs(L.P[j].a - k) < 1.5 * TPS);
  let best = { v: deadly(L, t), L }, was = best.v; const t0 = Date.now(), steps = [-14, -8, -4, 4, 8, 14];
  for (let round = 0; round < 3 && best.v > 0.08 && Date.now() - t0 < (o.ms || 25000); round++) { let moved = false;
    for (const j of idx) for (const [da, db] of steps.flatMap(d => [[d, d], [0, d], [d, 0]])) { if (Date.now() - t0 > (o.ms || 25000)) break;
      const P = best.L.P.map(p => ({ a: p.a, b: p.b })); if (!P[j]) continue; P[j].a += da; P[j].b += db; if (!ok(P)) continue;
      const L2 = A.fromLevel(GD, L.level, evOf(P), { name: L.name }); if (!L2.clears) continue; const v = deadly(L2, t); if (v < best.v - 0.02) { best = { v, L: L2 }; moved = true; } }
    if (!moved) break; }
  return { was, now: best.v, L: best.L }; }
module.exports = { calm, deadly };

if (require.main === module) {
  const a = process.argv.slice(2), arg = k => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : null; }, rt = arg("--route"), at = (arg("--at") || "").split(",").filter(Boolean).map(Number);
  if (!a[0] || !rt || !at.length) { console.log("usage: node tools/calmroute.js <spec.json> --route r.json --at t,t [--write]"); process.exit(1); }
  const S = SW.load(a[0], rt); let L = A.fromLevel(GD, { objects: S.objs, header: S.header }, S.ev, { name: a[0] }), n = 0;
  for (const t of at) { const r = calm(S, L, t); console.log(`${t} s ${L.path[Math.round(t * TPS)].mode}: ${Math.round(r.was * 100)}% -> ${Math.round(r.now * 100)}% of imperfect hands die`); if (r.L !== L) { L = r.L; n++; } }
  if (a.includes("--write") && n) { const spec = JSON.parse(fs.readFileSync(a[0], "utf8")); spec.seedPresses = L.P.map(p => ({ t: +(p.a / TPS).toFixed(6), hold: +((p.b - p.a) / TPS).toFixed(6) })); fs.writeFileSync(a[0], JSON.stringify(spec)); fs.writeFileSync(rt, JSON.stringify({ events: evOf(L.P) })); console.log("written"); }
}
