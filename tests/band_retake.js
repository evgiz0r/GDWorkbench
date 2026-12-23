// node tests/band_retake.js  -- a camera offset trigger met inside a flying band takes the band again at the zoom of that moment (the full
// Hellgate in real GD, probe 2026-12-23, tick 13359: a ship climbed past the roof it had at zoom 1; Hellgate 1:34 v18's wave,
// 2026-12-20). A zoom alone, long after the portal, leaves the roof where it was (RainbowRoad v10). lib/physics.js offsetBand.
"use strict";
const { GD } = require("../tools/io.js"); let bad = 0; const ok = (c, m) => { console.log((c ? "ok   " : "FAIL ") + m); if (!c) bad++; };
const top = extra => { const L = GD.parseLevel(GD.DEFAULT_HEADER + ";1,13,2,150,3,75;" + extra + "1,1,2,2400,3,15;"), r = GD.run(GD.makeWorld(L.objects, L.header), [{ type: "press", tick: 20 }]);
  return Math.max(...r.path.filter(s => s.mode === "ship" && s.x > 1200 && s.x < 2200).map(s => s.y)); };
const zoom = (x, z) => `1,1913,2,${x},3,400,10,0.1,371,${z};`, off = x => `1,1916,2,${x},3,430,10,0,28,0,29,0;`;
const base = top(""), z = top(zoom(1000, 0.8)), both = top(zoom(1000, 0.8) + off(1000)), back = top(zoom(1000, 0.8) + off(1000) + zoom(1100, 1) + off(1100));
ok(Math.abs(base - 285) < 1, `a ship held up rides the roof at 285 (${base.toFixed(1)})`);
ok(Math.abs(z - base) < 0.01, `a zoom alone after the portal leaves it (${z.toFixed(1)})`);
ok(both > base + 30, `a zoom with an offset raises it (${both.toFixed(1)})`);
ok(Math.abs(back - base) < 1, `zoomed back with an offset it is where it was (${back.toFixed(1)})`);
process.exit(bad ? 1 : 0);
