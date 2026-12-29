// node tests/touch_move.js -- GDLM_TOUCHMOVE: a touch trigger rides on the group it is in (Forest #2 86517581 in GD, 3280). A platform is lifted 90 with a
//   move trigger inside it that has "touch" on; the cube standing on the platform fires it and the platform sinks
"use strict";
const cp = require("child_process");
if (process.argv[2] !== "run") {
  const go = env => JSON.parse(cp.execFileSync(process.execPath, [__filename, "run"], { env: { ...process.env, ...env }, windowsHide: true, encoding: "utf8" }));
  const now = go({}), old = go({ GDLM_TOUCHMOVE: "0" }), ok = now.fired && !old.fired;
  console.log(ok ? "touch_move: ok" : "touch_move: FAIL " + JSON.stringify({ now, old })); process.exit(ok ? 0 : 1);
}
const { GD } = require("../tools/io.js");
const obj = (id, x, y, more = {}) => ({ id, x, y, rot: 0, flipX: false, flipY: false, props: Object.assign({ 1: String(id), 2: String(x), 3: String(y) }, more) });
const o = [obj(901, 30, 300, { 51: "5", 10: "0", 28: "0", 29: "90" }), obj(901, 600, 15, { 51: "6", 10: "0.2", 11: "1", 28: "0", 29: "-9", 57: "5" }), obj(1, 3000, 15)];
for (let x = 200; x <= 1100; x += 30) o.push(obj(1, x, 15, { 57: "5.6" }));
const w = GD.playWorld(GD.makeWorld(o, {})), s = GD.startState(w), t = w.trig.touch[0];
s.y = 135; let fired = false;
while (!s.dead && s.x < 900) { if (s.x < 260) { s.y = 135; s.vy = 0; } GD.step(w, s, { press: false, held: false }); if (s.fired && s.fired[t.k] !== undefined) fired = true; }
console.log(JSON.stringify({ fired, x: Math.round(s.x), y: Math.round(s.y) }));
