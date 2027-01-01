// node tests/flip_head.js  -- two things real GD plays of the main levels showed on 2026-12-24 (PHYSICS.md "What the main levels
// played in GD showed"): an upside-down ship flown head first down into a floor slope made of THORNS (366) dies on the first tick its centre is within
// 15 / cos(angle) of the slope's line (Theory of Everything 2, attempt 1798148304617, tick 9353), and an upside-down ball sliding down
// ceiling slopes is not caught by a plank hidden behind the slope's own face (Blast Processing, attempt 1798148175345, tick 18565).
// lib/physics.js SPIKYSLOPE (FLIPHEAD), BEHINDSLOPE. Until 2026-12-29 this scene had plain slopes (1338) and failed: on those a small upside-down ship is caught and carried up,
// alive (Sonic Wave 26681070 in GD, 4692-4700: button held, sinking at -2.16, caught 12.73 over the line); the whole ToE2 attempt goes in the sim as in GD.
"use strict";
const { GD } = require("../tools/io.js"); let bad = 0; const ok = (c, m) => { console.log((c ? "ok   " : "FAIL ") + m); if (!c) bad++; };
const world = objs => { const L = GD.parseLevel(GD.DEFAULT_HEADER + ";" + objs); return GD.makeWorld(L.objects, L.header); };
const row = (id, y, from, to, more = "") => { let s = ""; for (let x = from; x <= to; x += 30) s += `1,${id},2,${x},3,${y}${more};`; return s; };

// a flipped mini ship: a floor slope rising from y 0 at x 600 to y 90 at x 690, the button held (upside down that steers down)
{ const scene = id => world("1,11,2,75,3,15;1,13,2,105,3,45;1,101,2,105,3,45;" + [15, 45, 75].map(y => `1,${id},2,${600 + y},3,${y};`).join("") + "1,1,2,1500,3,15;"), w = scene(366);
  const over = s => s.y - (s.x - 600); let hit = null;
  for (let t = 200; t < 460 && !hit; t += 4) { const r = GD.run(w, [{ type: "press", tick: t }, { type: "release", tick: 700 }]), n = r.path.length, e = r.path[n - 1], p = r.path[n - 2];
    if (r.dead && e.why === "slope" && e.x > 615 && e.x < 675) hit = { p, e }; }
  ok(!!hit, "an upside-down ship steered down into a slope of thorns dies");
  if (hit) ok(over(hit.p) > 21.2 && over(hit.e) < 21.22, `on the first tick within 21.2 of the line (${over(hit.p).toFixed(1)} -> ${over(hit.e).toFixed(1)})`);
  const r = GD.run(scene(1338), [{ type: "press", tick: 260 }, { type: "release", tick: 700 }]), on = r.path.filter(s => s.x > 630 && s.x < 680 && Math.abs(over(s) - 12.73) < 0.05);
  ok(on.length > 8, `on a plain slope it is carried up, 12.73 over the line (${on.length} ticks)`); }

// a flipped ball on a roof (underside y 240) that goes down four 45-degree slopes to y 120; a 1.5 wide plank set in the third one's end
{ const slopes = [0, 1, 2, 3].map(i => `1,1338,2,${615 + 30 * i},3,${225 - 30 * i},5,1;`).join("");
  const base = "1,11,2,75,3,15;1,47,2,105,3,45;" + row(1, 255, 15, 585) + slopes + row(1, 135, 735, 1500);
  const plank = "1,1,2,689.25,3,165,128,0.05,129,1;";   // x 688.5-690, y 150-180: behind the face, its foot at the slope's end
  const a = GD.run(world(base), []), b = GD.run(world(base + plank), []);
  const at = (r, x) => r.path.find(s => s.x >= x);
  ok(!!at(a, 660) && Math.abs(at(a, 660).vy) < 0.01 && at(a, 680) && at(a, 660).y - at(a, 680).y > 15, "an upside-down ball slides down the ceiling slopes");
  let d = 0; for (const s of b.path) if (s.x > 600 && s.x < 720) { const q = at(a, s.x); if (q) d = Math.max(d, Math.abs(q.y - s.y)); }
  ok(!b.dead || b.path[b.path.length - 1].x > 720, "the plank does not kill it"); ok(d < 0.5, `and does not move it (${d.toFixed(2)} units at most)`); }
process.exit(bad ? 1 : 0);
