// node tests/camview.js -- lib/camera.js view(): GD's view over a zoomed flying band (Hellgate 1:34 v23 probe run, 2026-12-21:
// band 52.1-367.9 at zoom 0.95 -> GD's view 41.6-378.4 in sim units); an unzoomed band and the cube keep the plain window
"use strict";
const assert = require("assert"), CAM = require("../lib/camera.js");
const s = { mode: "ship", floorY: 52.1, ceilY: 367.9, obZ: 0.95, y: 200 }, cam = CAM.want(s), [b, t] = CAM.view(s, cam);
assert.ok(Math.abs(b - 41.6) < 1 && Math.abs(t - 378.4) < 1, `zoomed ship view ${b.toFixed(1)}-${t.toFixed(1)}, GD 41.6-378.4`);
const u = { mode: "ship", floorY: 60, ceilY: 360, y: 200 }, [ub, ut] = CAM.view(u, CAM.want(u));
assert.ok(Math.abs(ub - 50) < 1 && Math.abs(ut - 370) < 1, `unzoomed ship view ${ub}-${ut}`);
const c = { mode: "cube", y: 200, floorY: 0, ceilY: Infinity, obZ: 0.8 }, [cb, ct] = CAM.view(c, 100);
assert.strictEqual(ct - cb, CAM.VIEW_H);
// zoomed bands as GD's own camera showed them (band lab 2026-12-04, camera lab 2026-11-30; knowledge/camera_gd.md "Zoomed bands"): a
// band 0-300 grown to 300 / z over the ground, the view's centre in the sim's units, the camera offset (off) added after
const centre = (z, off, k = z) => { const H = 300 / k, f = Math.max(0, -(H - 300) / 2 + Math.max(0, off));
  const q = { mode: "ship", y: 100, floorY: f, ceilY: f + H, obA: f, obB: 0, obZ: k };
  return CAM.want(q, { zoom: z }) - CAM.BELOW + CAM.VIEW_H / z / 2 + off; };
for (const [z, off, gd, k] of [[0.55, 0, 272.9], [0.7, 0, 214.4], [0.5, 0, 300.2], [1.4, 0, 150.1, 1], [0.7, -68.6, 145.8], [1, 200, 350]])
  assert.ok(Math.abs(centre(z, off, k) - gd) < 5, `zoom ${z}, offset ${off}: view centre ${centre(z, off, k).toFixed(1)}, GD ${gd}`);
const hi = { mode: "wave", y: 700, floorY: 600 - 64.3, ceilY: 600 - 64.3 + 300 / 0.7, obB: 600, obZ: 0.7 }; hi.obA = hi.floorY;
assert.deepStrictEqual(CAM.bandPlain(hi).map(Math.round), [600, 900]);
assert.ok(Math.abs(CAM.bandMid(hi) - 750) < 0.1, "a band above the ground keeps its middle under a zoom: no centring offset wanted there");
console.log(`ok camview: zoomed ship view ${b.toFixed(1)}-${t.toFixed(1)} (GD 41.6-378.4), unzoomed ${ub.toFixed(1)}-${ut.toFixed(1)}`);
