// node tests/grounded.js -- creatures move by the level's objects (tools/grounded.js)
"use strict";
const G = require("../tools/grounded.js"), { readGdlvl } = require("../tools/io.js"), path = require("path");
let fail = 0; const ok = (c, m) => { console.log((c ? "ok: " : "FAIL: ") + m); if (!c) fail++; };
// a run: cube on the ground 0-1 s, a ship at y 200 1-3 s over a block whose top is 90 (x 400-700), cube again after
const p = [];
for (let k = 0; k <= 4 * 240; k++) { const t = k / 240, x = 300 * t; p.push(t < 1 || t > 3 ? { x, y: 15, mode: "cube", grav: 1 } : { x, y: 200, mode: "ship", grav: 1 }); }
const R = G.route(p), S = [{ x0: 400, x1: 700, top: 90 }];
const f = G.runner({ route: R, solids: S, dx: 0, t0: 0, t1: 4 });
ok(f(0.5) === 0, "a walker stands on the ground while the player runs there (" + f(0.5) + ")");
ok(Math.abs(f(2) - 90) < 0.5, "while the player flies at 200, it stands on the block under it at 90, not in the air (" + f(2).toFixed(1) + ")");
let peak = 0; for (let t = 1.2; t < 1.6; t += 0.01) peak = Math.max(peak, f(t));
ok(peak > 90 && peak < 110, "it jumps up onto the block like a cube, a little over its top (peak " + peak.toFixed(1) + ")");
ok(f(3.6) === 0, "and is back on the ground after it (" + f(3.6) + ")");
const gl = G.glide({ route: R, t0: 0, t1: 4, smooth: 1.6 });
ok(Math.abs(gl(1.05) - gl(0.95)) < 15, "a flyer's line does not jump with one mode change (" + (gl(1.05) - gl(0.95)).toFixed(1) + " in 0.1 s)");
// the moves rebuild the curve
const T = { move: (x, g, dx, dy, secs) => ({ x, dy, secs }) }, mv = G.moves(T, R.xAt, 1, 0, 4, f, { tol: 2 });
ok(mv.length > 3 && mv.length < 200 && Math.abs(mv.reduce((a, m) => a + m.dy, 0) - (f(4) - f(0))) < 0.5, mv.length + " move triggers, summing to the curve's change");
// the hellgate auto part has no creature tied to the player's height
const lv = path.join(__dirname, "..", "levels", "gdlm_44_hellgate_auto.gdlvl");
ok(G.check(readGdlvl(lv).level).length === 0, "GDLM 44 hellgate auto: no creature locked to the player's y");
// and the check sees one
const fake = { objects: [{ id: 901, x: 0, y: 0, props: { 51: "7", 59: "1", 144: "0.85", 10: "20" } }].concat([...Array(40)].map(() => ({ id: 211, x: 0, y: 0, props: { 57: "7" } }))) };
ok(G.check(fake).length === 1, "check flags a 40-object group locked to the player's y for 20 s");
process.exit(fail ? 1 : 0);
