// node tests/force_range.js -- a force block's range (529 with 526 / 527) and the pushing-away one (528): lib/physics.js GDLM_FORCERANGE. Numbers read off Force #3 in GD
const GD = require("../lib/physics.js");
let fails = 0; const ok = (c, m) => { console.log((c ? "ok   " : "FAIL ") + m); if (!c) fails++; };
const world = p => GD.makeWorld([{ id: 2069, x: 300, y: 300, flipY: !!p.flip, props: Object.assign({ "128": "2", "129": "5.75", "149": "2" }, p) }, { id: 1, x: 3000, y: 15, props: {} }], "kA4,0");
// dv of the tick after a touch, gravity's 0.216 taken off
const push = (p, y, x = 300) => { const w = world(p), s = GD.startState(w); s.x = x; s.y = y; s.vy = 0; s.grounded = false; GD.step(w, s, { press: false, held: false }); const v = s.vy; const y1 = s.y; GD.step(w, s, { press: false, held: false }); return [s.vy - v + 0.216, y1]; };
const near = (a, b) => Math.abs(a - b) < 0.003;
const r = 172.5 / 2, at = y => 0.225 * 2 * (1 - (r + (300 - y)) / r / 2);
let f, y;
for (const Y of [250, 300, 330, 360]) { [f, y] = push({ "529": "1", "526": "2" }, Y); ok(near(f, at(y)), `at ${Y}: ${f.toFixed(3)} (${at(y).toFixed(3)})`); }
[f] = push({}, 330); ok(near(f, 0.45), "no range: key 149 everywhere, " + f.toFixed(3));
[f] = push({ "528": "1" }, 340); ok(f > 0.4, "528: above the middle it pushes up, " + f.toFixed(3));
[f] = push({ "528": "1" }, 260); ok(f < -0.4, "528: under the middle it pushes down, " + f.toFixed(3));
console.log(fails ? fails + " FAILED" : "all ok"); process.exit(fails ? 1 : 0);
