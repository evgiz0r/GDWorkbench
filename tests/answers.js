// node tests/answers.js -- tools/answers.js: every orb, pad and mode portal the route takes is answered, nothing touches the play,
// everything starts hidden, no group or channel of the level is used again.
"use strict";
const assert = require("assert"), { GD } = require("../tools/io.js"), A = require("../tools/answers.js"), K = require("../tools/scenekit.js");
const objs = []; for (let c = -2; c < 60; c++) objs.push(K.obj(1, c * 30 + 15, -15, {}));
objs.push(K.obj(36, 14 * 30 + 15, 75, { groups: [7] }), K.obj(35, 26 * 30 + 15, 3, {}), K.obj(47, 38 * 30, 45, {}), K.obj(211, 99, 200, { ch: 612, groups: [3000, 3002] }));
const mk = () => ({ header: "kS38,1_40_2_125_3_255_11_255_12_255_13_255_4_-1_6_1000_7_1_15_1_18_0_8_1|,kA2,0,kA4,0,kA32,1", objects: objs.map(q => ({ ...q, props: { ...q.props } })) });
const run = (lv, ev) => GD.run(GD.makeWorld(lv.objects, lv.header), ev).path;
let ev = null; for (let a = 200; a < 420 && !ev; a += 4) for (let b = a + 30; b < a + 110; b += 6) { const e = [{ tick: a, type: "press" }, { tick: a + 8, type: "release" }, { tick: b, type: "press" }, { tick: b + 8, type: "release" }], p = run(mk(), e); if (!p[p.length - 1].dead && p.some(s => s.used && s.used.length >= 3)) { ev = e; break; } }
assert(ev, "a run that takes the orb and the pad");
const before = mk(), level = mk(), r = A.dress(level, ev, {}), n = r.notes[0]; console.log("  " + n);
assert(/ 1 orbs, 1 pads, 1 mode portals/.test(n), "one orb, one pad, one mode portal"); assert(+/(\d+) landings/.exec(n)[1] >= 1, "landings");
for (const q of r.objects) assert(!/^(solid|hazard|orb|pad|portal|mode|slope)$/.test(GD.objInfo(q.id).kind), "deco and triggers only: " + q.id);
const used = new Set(["7", "3000", "3002"]), chs = new Set(["612"]);
for (const q of r.objects) { for (const g of String(q.props[57] || "").split(".")) assert(!used.has(g), "group " + g); assert(!chs.has(String(q.props[21])), "channel"); }
// a drawn piece is off until its moment: the first trigger of its fade group turns it off at the start
const first = new Map(); for (const q of r.objects.filter(q => q.id === 1007).sort((a, b) => a.x - b.x)) if (!first.has(q.props[51])) first.set(q.props[51], +q.props[35] || 0);
for (const q of r.objects.filter(q => q.id === 211)) assert(String(q.props[57]).split(".").some(g => first.get(g) === 0), "hidden at the start");
const lv2 = mk(); lv2.objects.push(...r.objects); lv2.header = r.header; const p1 = run(before, ev), p2 = run(lv2, ev);
for (let i = 0; i < Math.min(p1.length, p2.length); i += 5) assert(p1[i].x === p2[i].x && p1[i].y === p2[i].y, "same play at tick " + i);
assert.deepStrictEqual(A.apply(mk(), ev, { answers: false }), []); assert.deepStrictEqual(A.apply(mk(), ev, {}), []);
console.log("answers ok");
