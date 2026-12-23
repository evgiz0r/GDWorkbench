// node tests/zorder.js -- the order inside a z layer as GD reads it (tools/zorder.js, lib/look.js zOrder): whole numbers, 0 = the
// object's own default; what the writer hands GD is drawn in the order the builder asked for
"use strict";
const fs = require("fs"), os = require("os"), path = require("path"), io = require("../tools/io.js"), Z = require("../tools/zorder.js"), { LOOK } = require("../lib/look.js"), { ART } = require("../lib/objects_art.js");
let fail = 0; const ok = (c, m) => { if (!c) { fail++; console.log("FAIL " + m); } };
// the viewer's short table is the art table's column
let off = 0; for (const [id, a] of Object.entries(ART)) if ((a[1] || 0) !== (LOOK.zDef.get(+id) || 0)) off++;
ok(!off, `${off} default order(s) in lib/look.js differ from lib/objects_art.js`);
const o = (id, zo, c, layer = 5) => ({ id, x: 100, y: 100, rot: 0, props: Object.assign({ 24: String(layer), 21: String(c), 128: "3", 129: "3" }, zo == null ? {} : { 25: String(zo) }) });
ok(LOOK.zOrder(o(211, 0.6)) === -7 && LOOK.zOrder(o(85, 0)) === 9 && LOOK.zOrder(o(211, 3.9)) === 3 && LOOK.zOrder(o(1764, -2)) === -2, "GD's reading: 0.6 on a square = -7, 0 on a gear = 9, 3.9 = 3");
// a wall: fill at -1, bricks at 0, shine at 0.2, 0.6, a gear at 0 under a disc at 1, one piece with no order (-7)
const mk = () => ({ objects: [o(211, -1, 1), o(211, 0, 2), o(693, 0.2, 3), o(211, 0.6, 4), o(85, 0, 5), o(1764, 1, 6), o(211, null, 7), o(211, 4, 8, 7)] });
const L = mk(), asked = [6, 0, 1, 4, 2, 3, 5]; ok(Z.check(L).length > 0, "the mixed wall is not flagged");
Z.whole(L); ok(Z.check(L).length === 0, "still flipped after whole()");
const v = L.objects.map(q => q.props[25]); ok(v.slice(0, 6).every(q => Number.isInteger(+q) && +q !== 0), "a fraction or a 0 is left: " + v.join(" "));
const got = L.objects.slice(0, 7).map((q, i) => [LOOK.zOrder(q), i]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(q => q[1]); ok(got.join() === asked.join(), `drawn as ${got}, asked ${asked}`);
ok(v[7] === "4", "a layer with whole orders was touched"); ok(Z.whole(L) === 0, "a second pass still changes something");
// an orb lifted over the deco (1.3 over a disc at 1.2) stays over it
const M = { objects: [o(1764, 1.2, 1), o(1764, 0.4, 2), o(1022, 1.3, 3)] }; Z.whole(M); ok(+M.objects[2].props[25] > +M.objects[0].props[25], "an orb sank under the deco");
// the writer does it
const f = path.join(os.tmpdir(), `zorder_${process.pid}.gdlvl`), R = io.readGdlvl(path.join(__dirname, "../levels/lab/gdlm_looks_demo.gdlvl"));
R.level.objects.push(...mk().objects); io.writeGdlvl(f, R.rec, R.level); ok(!Z.check(io.readGdlvl(f).level).length, "writeGdlvl left pieces GD draws the other way round"); fs.unlinkSync(f);
console.log(fail ? `${fail} failed` : "ok: z order"); process.exit(fail ? 1 : 0);
