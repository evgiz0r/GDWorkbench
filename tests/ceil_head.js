// node tests/ceil_head.js  -- an upright cube thrown head first into a ceiling slope dies where GD kills it: the first tick its
// centre is within 15 / cos(angle) of the slope's line (the full Hellgate in real GD, probe 2026-12-23, tick 6413). A cube
// that stays lower, and an upside-down cube riding the same slope, live. lib/physics.js CEILHEAD.
"use strict";
const { GD } = require("../tools/io.js"); let bad = 0; const ok = (c, m) => { console.log((c ? "ok   " : "FAIL ") + m); if (!c) bad++; };
const play = (pad, x) => { const L = GD.parseLevel(GD.DEFAULT_HEADER + ";" + `1,${pad},2,${x},3,3;` + "1,1338,2,435,3,135,5,1;1,1,2,435,3,165;1,1,2,1200,3,15;"); return GD.run(GD.makeWorld(L.objects, L.header), []); };
const under = s => 150 - (s.x - 420) - s.y;   // the slope falls from 150 at x 420 to 120 at x 450
let hit = null; for (let x = 330; x < 450 && !hit; x += 2) { const r = play(35, x), e = r.path[r.path.length - 1], p = r.path[r.path.length - 2]; if (r.dead && e.why === "slope" && p.x > 420) hit = { x, e, p }; }
ok(!!hit, "a yellow pad under a ceiling slope kills"); if (hit) ok(under(hit.p) > 21.21 && under(hit.e) < 21.22, `on the first tick within 21.2 of the line (${under(hit.p).toFixed(1)} -> ${under(hit.e).toFixed(1)})`);
if (hit) ok(!play(140, hit.x).path.some(s => s.why === "slope"), "a pink pad's lower hop passes under it");
// the spider by its own half (13.5, so 19.1 under the line): the full Hellgate in GD, attempt 1798033190590, tick 9672, thrown by a pink pad into a slope
{ const run = x => { const L = GD.parseLevel(GD.DEFAULT_HEADER + ";" + `1,1331,2,165,3,45;1,1332,2,${x},3,3;1,1338,2,435,3,135,5,1;1,1,2,435,3,165;1,1,2,1200,3,15;`); return GD.run(GD.makeWorld(L.objects, L.header), []); };
  let h = null; for (let x = 250; x < 450 && !h; x += 2) { const r = run(x), e = r.path[r.path.length - 1], p = r.path[r.path.length - 2]; if (r.dead && e.why === "slope" && p.x > 420 && p.mode === "spider") h = { e, p }; }
  ok(!!h, "a spider thrown by a pad into a ceiling slope dies"); if (h) ok(under(h.p) > 19.09 && under(h.e) < 19.1, `on the first tick within 19.1 of the line (${under(h.p).toFixed(1)} -> ${under(h.e).toFixed(1)})`); }
process.exit(bad ? 1 : 0);
