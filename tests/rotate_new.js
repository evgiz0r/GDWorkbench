// node tests/rotate_new.js -- a newer rotation of the same group about the same centre stops the one still running (GDLM_ROTNEW; Forest #2 86517581 watched in GD, 2026-12-29)
const GD = require("../lib/physics.js");
let fails = 0; const ok = (c, m) => { console.log((c ? "ok   " : "FAIL ") + m); if (!c) fails++; };
const NONE = { press: false, held: false }, rot = (x, deg, dur, c, p) => ({ id: 1346, x, y: 900, props: { "51": "4", "71": String(c), "68": String(deg), "10": String(dur), "30": "0", ...p } });
function turn(trigs) {
  const o = [{ id: 1, x: 900, y: 300, props: { "57": "4" } }, { id: 1, x: 900, y: 500, props: { "57": "7" } }, { id: 1, x: 900, y: 600, props: { "57": "8" } }, { id: 1, x: 3000, y: 900, props: {} }, ...trigs];
  const w = GD.makeWorld(o, "kA4,0"), s = GD.startState(w); for (let t = 0; t < 1000; t++) GD.step(w, s, NONE);
  return GD.posedObjects(w, s).find(q => q.i === 0).o.rot; }
// 1x: 311.58 units a second. 90 degrees over 2 s, the next 1 s later: 45 done by then
const one = turn([rot(30, 90, 2, 7), rot(341.58, -30, 0.5, 7)]);
ok(Math.abs(one - 15) < 0.7, `90 over 2 s, -30 after 1 s: 45 - 30 = 15 (${one.toFixed(2)})`);
const both = turn([rot(30, 90, 2, 7), rot(341.58, -30, 0.5, 8)]);
ok(Math.abs(both - 60) < 0.7, `about another centre both run: 60 (${both.toFixed(2)})`);
const after = turn([rot(30, 90, 0.5, 7), rot(341.58, -30, 0.5, 7)]);
ok(Math.abs(after - 60) < 0.7, `one that is over stays: 60 (${after.toFixed(2)})`);
console.log(fails ? fails + " FAILED" : "all ok"); process.exit(fails ? 1 : 0);
