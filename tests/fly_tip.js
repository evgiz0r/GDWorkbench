// node tests/fly_tip.js  -- a slope's tip and a ceiling slope as the third GD play of the full Hellgate showed them (2026-12-23, PHYSICS.md
// "A slope's tip"): a ship let go comes down on a floor peak and is thrown off it at +2.222; with the button up it follows a falling
// ceiling slope down at vy -2; a full-size ball's head stops 15 under a block.
"use strict";
const { GD } = require("../tools/io.js"); let bad = 0; const ok = (c, m) => { console.log((c ? "ok   " : "FAIL ") + m); if (!c) bad++; };
const run = (body, ev) => { const L = GD.parseLevel(GD.DEFAULT_HEADER + ";" + body + "1,1,2,2400,3,15;"); return GD.run(GD.makeWorld(L.objects, L.header), ev); };
// a ball thrown up by a pad under a low roof
const roof = Array.from({ length: 30 }, (_, i) => `1,1,2,${315 + i * 30},3,135;`).join("");
const top = Math.max(...run("1,47,2,150,3,45;" + roof.replace(/3,135/g, "3,90") + "1,35,2,600,3,2;", []).path.filter(s => s.mode === "ball").map(s => s.y));
ok(Math.abs(top - 60) < 0.01, `a ball's head stops 15 under a block (${top.toFixed(2)})`);
// a ship let go that comes down just past the end of a rising slope (its end is a point: nothing carries on behind it)
let hit = null; for (let t = 440; t < 660 && !hit; t++) { const p = run("1,13,2,150,3,75;1,1338,2,915,3,15;", [{ type: "press", tick: 60 }, { type: "release", tick: t }]).path;
  const i = p.findIndex((s, i) => i > 60 && s.mode === "ship" && s.x > 915 && s.x < 960 && p[i - 1].vy === 0 && Math.abs(s.vy - 2.222) < 0.1); if (i > 0) hit = { t, x: p[i].x, y: p[i - 1].y, vy: p[i].vy }; }
ok(hit && Math.abs(hit.y - 45) < 0.01, `a ship coming down on a slope's tip is held a tick level with it, then thrown at 2.222 (${JSON.stringify(hit)})`);
// under a ceiling that falls: 45 degrees down from a block's edge, the button up: vy -2 at most while it is on the line
const c = run("1,13,2,150,3,45;" + roof + "1,1338,2,1215,3,105,5,1;1,1338,2,1245,3,75,5,1;1,1,2,1245,3,105;1,1,2,1215,3,135;", [{ type: "press", tick: 260 }, { type: "release", tick: 930 }]).path.filter(s => s.mode === "ship" && s.x > 1210 && s.x < 1240);
ok(c.length > 20 && Math.abs(c[0].vy + 2.069) < 0.08 && c.every(s => Math.abs(s.x + s.y - c[0].x - c[0].y) < 0.6), `let go under a falling ceiling slope it stays on the line and starts at vy -2 (${c.length ? c[0].vy : "none"})`);
// let go over a rising floor slope: it lands 15 / cos 45 = 21.21 over the line (not 30), rides it, holds a tick at the top, then the launch by its ticks
const f = run("1,13,2,150,3,75;1,1338,2,915,3,15;1,1338,2,945,3,45;1,1,2,945,3,15;" + Array.from({ length: 6 }, (_, i) => `1,1,2,${975 + i * 30},3,15;1,1,2,${975 + i * 30},3,45;`).join(""), [{ type: "press", tick: 60 }, { type: "release", tick: 330 }]).path;
const on = f.filter(s => s.onSlope && s.mode === "ship" && s.x > 900 && s.x < 950);
ok(on.length > 3 && on.every(s => Math.abs(s.y - (s.x - 900) - 21.213) < 0.05), `a ship rides a 45-degree floor 21.21 over its line (${on.length} ticks, ${on[0] && (on[0].y - on[0].x + 900).toFixed(2)})`);
// a D-tiled wave that meets a block's front 6 under its top dies there; one that crosses the top in a tick is set on it
const wall = "1,660,2,105,3,45;" + Array.from({ length: 12 }, (_, i) => `1,1755,2,${375 + i * 30},3,75,128,1,129,4;` + [15, 45, 75].map(y => `1,1,2,${435 + i * 30},3,${y};`).join("")).join("");
let side = null, topOk = false; for (let t = 160; t < 330; t += 2) { const p = run(wall, [{ type: "press", tick: 100 }, { type: "release", tick: t }]).path, e = p[p.length - 1];
  if (e.dead && e.why === "block side" && e.y > 78) side = { t, x: e.x, y: e.y }; if (p.some(s => s.mode === "wave" && s.x > 440 && s.x < 600 && s.grounded && Math.abs(s.y - 95) < 0.01)) topOk = true; }
ok(side && side.x > 417 && side.x < 419.5, `a D tile does not save a wave from a block's front (${JSON.stringify(side)})`); ok(topOk, "and it still slides on the block's top");
process.exit(bad ? 1 : 0);
