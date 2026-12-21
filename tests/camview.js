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
console.log(`ok camview: zoomed ship view ${b.toFixed(1)}-${t.toFixed(1)} (GD 41.6-378.4), unzoomed ${ub.toFixed(1)}-${ut.toFixed(1)}`);
