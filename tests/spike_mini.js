// node tests/spike_mini.js -- GDLM_SPIKEMINI: a mini wave diving along a 2:1 spike slope dies 11.5 from its line once 1 of its box is past the peak (GRIEF 149992717, 9319);
//   0.72 past it lives (49896559, 4431), and so does 12.48 from the line (3979721, 2026). GDLM_FREEY: a portal of your own mode at the last one's height still turns Free Mode on
//   (GDLM_SPIKYMINI, a newer rule, kills the first one as well, so the "before" run turns both off)
"use strict";
const cp = require("child_process");
if (process.argv[2] !== "run") {
  const go = env => JSON.parse(cp.execFileSync(process.execPath, [__filename, "run"], { env: { ...process.env, ...env }, windowsHide: true, encoding: "utf8" }));
  const now = go({}), old = go({ GDLM_SPIKEMINI: "0", GDLM_SPIKYMINI: "0", GDLM_FREEY: "0" });
  const want = { near: true, corner: false, far: false, free: true }, was = { near: false, corner: false, far: false, free: false };
  const ok = JSON.stringify(now) === JSON.stringify(want) && JSON.stringify(old) === JSON.stringify(was);
  console.log(ok ? "spike_mini: ok" : "spike_mini: FAIL " + JSON.stringify({ now, old })); process.exit(ok ? 0 : 1);
}
const { GD } = require("../tools/io.js");
const obj = (id, x, y, rot = 0, more = {}) => ({ id, x, y, rot, flipX: false, flipY: false, props: Object.assign({ 1: String(id), 2: String(x), 3: String(y), 6: String(rot) }, more) });
const world = o => GD.playWorld(GD.makeWorld(o, {}));
// the slope's peak is its box's top left corner (300, 172.5), its line falls 2 a unit; the wave comes down to `y` with its middle d over the line
const dies = (d, y) => { const w = world([obj(1718, 315, 142.5, 90), obj(1, 2000, 15)]), s = GD.startState(w);
  s.mode = "wave"; s.mini = true; s.grav = 1; s.sp = 3; s.floorY = 0; s.ceilY = 300; s.grounded = false; s.vy = -7.8; s.x = 300 + (172.5 - y + d) / 2 - 1.95; s.y = y + 3.9;
  GD.step(w, s, { press: false, held: false }); return !!s.dead; };
const free = () => { const w = world([obj(47, 100, 45), obj(47, 300, 45, 0, { 111: "1" }), obj(1, 2000, 15)]), s = GD.startState(w); while (!s.dead && s.x < 400) GD.step(w, s, { press: false, held: false }); return s.mode === "ball" && !!s.freeMode; };
console.log(JSON.stringify({ near: dies(11.5, 174.47), corner: dies(11.3, 174.78), far: dies(12.48, 172), free: free() }));
