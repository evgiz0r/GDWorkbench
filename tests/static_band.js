// node tests/static_band.js -- a Static Camera (1914) on the Y axis moves the flying band with the camera (lib/physics.js
// staticBand; PHYSICS.md "Dash's 3x ship at block 780"): a ship portal at y 45 (band 0-300), a 1914 at x 600 moving the
// camera to a guide (2016, group 5) at y 600 over 0.5 s. Before the trigger the band is the portal's; 0.5 s past it the band
// is centred on 600; with GDLM_STATICCAM=off it stays the portal's.
const assert = require("assert");
const { GD } = require("../tools/io.js");
const objs = "1,13,2,300,3,45;1,1914,2,600,3,900,10,0.5,30,1,71,5,101,2;1,2016,2,2000,3,600,57,5;1,1,2,4000,3,15;";
const band = env => {
  const prev = process.env.GDLM_STATICCAM; if (env) process.env.GDLM_STATICCAM = env; else delete process.env.GDLM_STATICCAM;
  try { const lv = GD.parseLevel("kA4,0;" + objs), w = GD.makeWorld(lv.objects, lv.header); const r = GD.run(w, [{ tick: 1, type: "press" }]);
    const at = x => { const s = r.path.find(q => q.x >= x); return s && [Math.round(s.floorY), Math.round(s.ceilY)]; };
    return { before: at(550), after: at(1000) };
  } finally { if (prev === undefined) delete process.env.GDLM_STATICCAM; else process.env.GDLM_STATICCAM = prev; }
};
const on = band(), off = band("off");
assert.deepStrictEqual(on.before, [0, 300], "before the trigger: the portal's band, got " + on.before);
assert.deepStrictEqual(on.after, [450, 750], "past it: centred on the camera's 600, got " + on.after);
assert.deepStrictEqual(off.after, [0, 300], "GDLM_STATICCAM=off: the portal's band, got " + off.after);
console.log("static band ok: " + JSON.stringify(on));
