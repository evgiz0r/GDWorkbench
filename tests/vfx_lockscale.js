// node tests/vfx_lockscale.js -- a group locked to the camera / player AND scaled (2067) is posed by lib/vfx.js (with its
// locks), not by the physics (no locks): GDLM 90's room ball was drawn far behind the view (2026-11-30)
const { GD } = require("../tools/io.js"); const V = require("../lib/vfx.js").VFX;
const T = require("../tools/effects.js").T, K = require("../tools/scenekit.js");
const objs = [K.obj(497, 300, 30, { groups: [5] }), T.lockCamera(300, 5, 3, { y: false }), T.lockPlayer(300, 5, 3, { x: false, y: true, modY: 0.4 }), T.scale ? T.scale(600, 5, 0.5, 0.3) : K.trig(2067, 600, { 51: "5", 150: "0.5", 151: "0.5", 10: "0.3" })];
const level = GD.parseLevel("kA4,0;" + objs.map(o => GD.objToString ? GD.objToString(o) : Object.entries(o.props || o).map(([k, v]) => k + "," + v).join(",")).join(";") + ";");
const world = GD.makeWorld(level.objects, level.header), path = GD.run(world, []).path;
const B = V.build(level, path, null);
if (B.physIdx.length) { console.log("FAIL: a locked + scaled group went to the physics' pose", B.physIdx); process.exit(1); }
console.log("ok: a locked + scaled group stays with lib/vfx.js");
