// node tests/wave_ride.js  -- a wave sliding from a floor onto a slope going down, as in real GD (full Hellgate, probe run
//   2026-12-23, knowledge/labs/gdlm121_full_run4.txt): on the slope from the tick its foot point is past the edge, centre 7.07
//   over a 45-degree line, dead on the first tick clear of the last D block; with D blocks down the slope it rides on.
"use strict";
const fs = require("fs"), path = require("path"), { GD } = require("../tools/io.js");
const at = (id, c, r, o) => Object.assign({ id, x: c * 30 + 15, y: r * 30 + 15, rot: 0, flipX: false, flipY: false, props: {} }, o);
const level = armed => { const o = [at(660, 3, 1)];   // a wave from the ground, held up onto a floor 150 high
  for (let c = 11; c < 20; c++) for (let r = 0; r < 5; r++) o.push(at(1, c, r));
  for (let c = 11; c < 20; c++) o.push(at(1755, c, 5));
  for (let k = 0; k < 3; k++) { o.push(at(1338, 20 + k, 4 - k, { flipX: true })); for (let r = 0; r < 4 - k; r++) o.push(at(1, 20 + k, r));
    if (armed) o.push(at(1755, 20 + k, 4 - k), at(1755, 20 + k, 5 - k)); }
  for (let c = 23; c < 40; c++) for (let r = 0; r < 2; r++) o.push(at(1, c, r));
  if (armed) for (let c = 23; c < 40; c++) o.push(at(1755, c, 2));
  return o; };
let bad = 0; const ok = (n, v, m) => { if (!v) bad++; console.log((v ? "ok   " : "FAIL ") + n + (m ? "  (" + m + ")" : "")); };
const run = armed => GD.run(GD.makeWorld(level(armed), {}), [{ type: "press", tick: 60 }, { type: "release", tick: 242 }]);
const line = x => 150 - (x - 600);
const a = run(false), e = a.path[a.path.length - 1], ride = a.path.filter(p => p.mode === "wave" && p.onSlope);
ok("no D block on the slope: it dies there", e.dead && e.why === "slope", e.why + " at x " + e.x.toFixed(1));
ok("on the first tick its box is clear of the last D block (x 605)", e.x >= 605 && e.x < 605 + 1.4);
ok("it rides 7.07 over the line meanwhile", ride.length > 0 && ride.every(p => Math.abs(p.y - line(p.x) - 7.07) < 0.03), ride.map(p => (p.y - line(p.x)).toFixed(2)).join(" "));
const b = run(true), on = b.path.filter(p => p.mode === "wave" && p.x > 610 && p.x < 680);
ok("with D blocks down the slope it slides on", on.length > 40 && on.every(p => !p.dead && Math.abs(p.y - line(p.x) - 7.07) < 0.03));
process.exit(bad ? 1 : 0);
