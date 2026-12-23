// node tests/lock_offset.js -- (1) tools/planned.js reads a build's exact {events} route (towerlab's .planned.json), so the
// scene checks replay it, not a ghost; (2) lib/vfx.js: a group locked to the camera's y (901 142) follows a camera offset (1916)
// (GDLM 89 v5.1: the lives HUD read as off screen while floor 3's offset moved the view). Assumed in GD: LABS.md GDLM 89 v5.
"use strict";
const fs = require("fs"), os = require("os"), path = require("path"), assert = require("assert");
const { GD } = require("../tools/io.js"), VFX = require("../lib/vfx.js").VFX, PL = require("../tools/planned.js");
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "lockoff-")), lv = path.join(dir, "x.gdlvl");
fs.writeFileSync(lv.replace(/\.gdlvl$/, ".planned.json"), JSON.stringify({ events: [{ tick: 100, type: "press" }, { tick: 130, type: "release" }] }));
const ev = PL.plannedEvents("x", lv);
assert.deepStrictEqual(ev, [{ tick: 100, type: "press" }, { tick: 130, type: "release" }], "plannedEvents reads {events}");
const o = (id, x, y, p) => ({ id, x, y, rot: 0, flipX: false, flipY: false, props: Object.assign({ "36": "1" }, p || {}) });
const objs = [o(211, 15, 300, { "36": undefined }), o(211, 3000, 300, { "36": undefined }), o(211, 100, 200, { "57": "7", "36": undefined }),
  o(901, 60, 300, { "51": "7", "10": "9999", "141": "1", "142": "1", "143": "1", "144": "1" }), o(1916, 300, 330, { "28": "0", "29": "-100", "10": "0" })];
for (const q of objs) for (const k in q.props) if (q.props[k] === undefined) delete q.props[k];
const level = { header: {}, objects: objs }, w = GD.makeWorld(objs, level.header), run = GD.run(w, []), path_ = run.path;
const V = VFX.build(level, path_, null), at = t => VFX.pose(V, VFX.stateAt(V, t, { col: {}, alpha: {}, zoom: 1 }), objs[2], 2).y;
const k = Math.round(2 * 240), y0 = at(0.5), y1 = at(2);
assert.ok(V.camYLock, "camYLock built when a 1916 exists");
assert.ok(Math.abs((y1 - y0) - (V.camYLock[k] - V.camYLock[120])) < 1e-6, "the HUD follows the lock camera");
assert.ok(Math.abs(V.camYLock[k] - Math.max(0, V.camY[k] - 100)) < 1e-6, "offset -100 in the lock camera (GD's view stops at the ground)");
console.log("ok lock_offset");
