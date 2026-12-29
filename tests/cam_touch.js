// node tests/cam_touch.js -- GDLM_CAMTOUCH: a static camera (1914) with "touch" on moves the flying band when it is touched, not when its x is passed (GRIEF 149992717, x 49425)
"use strict";
const cp = require("child_process");
if (process.argv[2] !== "run") {
  const go = env => JSON.parse(cp.execFileSync(process.execPath, [__filename, "run"], { env: { ...process.env, ...env }, windowsHide: true, encoding: "utf8" }));
  const now = go({}), old = go({ GDLM_CAMTOUCH: "0" }), ok = !now.far && now.near && old.far;
  console.log(ok ? "cam_touch: ok" : "cam_touch: FAIL " + JSON.stringify({ now, old })); process.exit(ok ? 0 : 1);
}
const { GD } = require("../tools/io.js");
const obj = (id, x, y, more = {}) => ({ id, x, y, rot: 0, flipX: false, flipY: false, props: Object.assign({ 1: String(id), 2: String(x), 3: String(y) }, more) });
// the target stands at y 900; the camera lies in the ship's way (near) or 600 over it (far): does the band leave the ground?
const moved = camY => { const w = GD.playWorld(GD.makeWorld([obj(13, 100, 45), obj(1914, 400, camY, { 11: "1", 71: "7", 101: "2" }), obj(914, 0, 900, { 57: "7" }), obj(1, 2000, 15)], {})), s = GD.startState(w);
  let hi = 0; while (!s.dead && s.x < 600) { GD.step(w, s, { press: false, held: false }); if (s.floorY > hi && s.floorY < 1e6) hi = s.floorY; } return hi > 300; };
console.log(JSON.stringify({ near: moved(15), far: moved(615) }));
