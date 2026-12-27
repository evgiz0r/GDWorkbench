// node tests/santa.js -- GDLM 135 Santa's sleigh (tools/santa.js, tools/shipposes.js): the dressed level flies as the bare one and nothing stands
// past its end; whatever is pressed, exactly one sleigh is on and it stands at the angle GD's own ship icon has there; the deer are on his path;
// he is the size of the Snow Games skier
"use strict";
const assert = require("assert"), S = require("../tools/santa.js"), SP = require("../tools/shipposes.js"), { GD } = require("../tools/io.js"), { VFX } = require("../lib/vfx.js"), { LOOK } = require("../lib/look.js"), S3 = require("../lib/snow3d.js");
const L = S.fly(8), w0 = GD.makeWorld(L.objects, L.header), bare = GD.run(w0, L.events), lv = S.dress(L), w = GD.makeWorld(lv.objects, lv.header), run = GD.run(w, L.events);
assert(bare.done && run.done, "clears"); for (let i = 0; i < bare.path.length - 1; i += 12) assert(Math.abs(bare.path[i].y - run.path[i].y) < 1e-6, "same flight at tick " + i);
assert(Math.max(...lv.objects.map(o => o.x)) <= L.xEnd - 14, "nothing past the end");
const count = new Map(); for (const o of lv.objects) for (const g of String(o.props[57] || "").split(".")) if (g) count.set(g, (count.get(g) || 0) + 1);
for (const o of lv.objects) if (o.id === 1814) assert.strictEqual(count.get(o.props[51]), 1, "GD moves each object of a 1814 group to one height: one object a group");
// the poses: group of each angle = the toggles spawned by the collision triggers, in the order of angles()
const A = SP.angles({}), on = lv.objects.filter(o => o.id === 1049 && o.props[62] === "1" && o.props[56] === "1").map(o => +o.props[51]); assert.strictEqual(on.length, A.length);
const check = (name, r) => { const V = VFX.build(lv, r.path, null), rot = LOOK.visualRot(r.path), err = []; for (let k = 96; k < r.path.length - 30; k += 6) { const st = VFX.stateAt(V, k / 240, { col: {}, alpha: {} }), lit = on.map((g, i) => st.off[g] ? null : A[i]).filter(a => a !== null);
    assert(lit.length === 1 || lit.length === 2 && Math.abs(lit[0] - lit[1]) <= SP.STEP, name + ": poses on at " + (k / 240).toFixed(2) + " s: " + lit); err.push(Math.abs(lit[0] - Math.max(-SP.MAX, Math.min(SP.MAX, -rot[k])))); }
  err.sort((a, b) => a - b); const med = err[err.length >> 1], p90 = err[Math.floor(err.length * 0.9)]; console.log(name + ": off GD's own ship angle by " + med.toFixed(1) + " degrees (median), " + p90.toFixed(1) + " (9 of 10)"); assert(med < 5 && p90 < 13, name + " turns like the ship"); };
check("planned", run); for (let s = 1; s <= 4; s++) { let t = 60, h = false, a = s * 7919; const ev = []; while (t < 1800) { a = a * 16807 % 2147483647; ev.push({ tick: t, type: h ? "release" : "press" }); h = !h; t += 30 + a % 110; } check("another player " + s, GD.run(w, ev)); }
// the deer on his path a moment ago
{ const V = VFX.build(lv, run.path, null), fol = lv.objects.filter(o => o.id === 1347); assert.strictEqual(fol.length, 3);
  for (const f of fol) { const d = +lv.objects.find(o => o.id === 1814 && o.props[51] === f.props[71]).props[91], at = t => VFX.groupOffset(V, +f.props[51], t)[1], y = t => run.path[Math.round(t * 240)].y; for (const [a, b] of [[3, 3.6], [4.1, 5], [5.5, 6.2]]) assert(Math.abs(at(b) - at(a) - (y(b - d) - y(a - d))) < 1.5, "a deer off his path at " + b + " s"); } }
// his size against the skier's (lib/snow3d.js), both in units on a screen of their own zoom
{ const box = q => { let a = 1e9, b = -1e9; for (const [v, h] of q) { a = Math.min(a, v - h / 2); b = Math.max(b, v + h / 2); } return b - a; }, me = [], put = { put: (id, x, y, o) => me.push([y, o.sy * (id === 1764 ? 8 : 30)]), C: () => 1, bar: () => {}, poly: P => P.forEach(q => me.push([q[1], 0])) }; S.sleigh(S.pen(put, 0, 0, 0, S.SIZE, "T1", 1));
  const mine = box(me) * S.ZOOM, ski = box(S3.skierParts(0).map(q => [q.y, q.h])) * S3.SKIER * S3.ZOOM_GD; console.log("tall on screen: Santa " + mine.toFixed(0) + ", the skier " + ski.toFixed(0)); assert(mine / ski > 0.8 && mine / ski < 1.35, "the skier's size"); }
console.log("santa ok");
