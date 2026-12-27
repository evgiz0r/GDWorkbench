// node tests/santa.js -- GDLM 135 Santa's sleigh (tools/santa.js, tools/flyturn.js): the dressed level flies as the bare one and nothing stands
// past its end; whatever is pressed, the sleigh turns with the flight, smoothly, and each deer turns the same way where it runs; the deer are on
// his path; he is the size of the Snow Games skier
"use strict";
const assert = require("assert"), S = require("../tools/santa.js"), FT = require("../tools/flyturn.js"), { GD } = require("../tools/io.js"), { VFX } = require("../lib/vfx.js"), S3 = require("../lib/snow3d.js");
const L = S.fly(8), w0 = GD.makeWorld(L.objects, L.header), bare = GD.run(w0, L.events), lv = S.dress(L), w = GD.makeWorld(lv.objects, lv.header), run = GD.run(w, L.events);
assert(bare.done && run.done, "clears"); for (let i = 0; i < bare.path.length - 1; i += 12) assert(Math.abs(bare.path[i].y - run.path[i].y) < 1e-6, "same flight at tick " + i);
assert(Math.max(...lv.objects.map(o => o.x)) <= L.xEnd - 14, "nothing past the end");
const count = new Map(); for (const o of lv.objects) for (const g of String(o.props[57] || "").split(".")) if (g) count.set(g, (count.get(g) || 0) + 1);
for (const o of lv.objects) if (o.id === 1814) assert.strictEqual(count.get(o.props[51]), 1, "GD moves each object of a 1814 group to one height: one object a group");
// the turning: his sleigh and the three deer, each its delay after him; each turn takes EASE seconds, so the angle wanted is the mean over that
const all = lv.objects.filter(o => o.id === 1347), fol = all.filter(o => o.props[73] === "1"), own = all.filter(o => o.props[73] !== "1"), waits = [0, ...fol.map(f => +lv.objects.find(o => o.id === 1814 && o.props[51] === f.props[71]).props[91])].sort((a, b) => a - b);
const turned = [...new Set(lv.objects.filter(o => o.id === 1346 && [1, 2].includes(Math.abs(+o.props[68]) / FT.STEP) && +o.props[10] === FT.EASE).map(o => +o.props[51]))]; assert.strictEqual(turned.length, 4, "sleigh and three deer turn");
const check = (name, r, plan) => { const V = VFX.build(lv, r.path, null), A = turned.map(() => []); for (let k = 240; k < r.path.length - 30; k += 4) { const st = VFX.stateAt(V, k / 240, { col: {}, alpha: {} }); turned.forEach((g, i) => A[i].push(-(st.rots[g] || []).reduce((a, q) => a + q[1], 0))); }
  A.forEach((a, i) => { const err = [], per = []; let back = 0, d0 = 0; a.forEach((v, j) => { let want = 0; for (let q = 0; q < 8; q++) want += FT.angleAt(r.path, 240 + j * 4 - Math.round((waits[i] + FT.EASE * (q + 0.5) / 8) * 240)) / 8; err.push(Math.abs(v - want)); if (j) { const d = v - a[j - 1]; per.push(Math.abs(d)); if (Math.abs(d) > 0.05) { if (d * d0 < 0) back++; d0 = d; } } });
    const tail = err.slice(-Math.floor(err.length / 4)).sort((x, y) => x - y); assert(tail[tail.length >> 1] < 2.5, name + ": rider " + i + " drifts"); err.sort((x, y) => x - y); const p95 = err[Math.floor(err.length * 0.95)], most = Math.max(...per), bs = back / (a.length / 60);
    if (!i || p95 > 5) console.log(`${name}, ${i ? "deer " + i : "sleigh"}: off the flight's angle ${p95.toFixed(1)} degrees (95 of 100), at most ${most.toFixed(2)} a frame, turns back ${bs.toFixed(1)} times a second`);
    assert(p95 < (plan ? 2.5 : 6.5), name + ": rider " + i + " off the flight's angle by " + p95.toFixed(1)); if (plan) assert(most < 1.2 && bs < 1.8, "the planned flight turns smoothly"); }); };
// his height: the mean of the last moments, so no tap shows, and still on the hitbox
{ assert.strictEqual(new Set(own.map(o => o.props[51])).size, 1); const g = +own[0].props[51], V = VFX.build(lv, run.path, null), y0 = run.path[0].y, d = []; let off = 0;
  const bend = f => { const v = []; for (let k = 400; k < run.path.length - 60; k += 4) v.push(Math.abs(f(k + 4) - 2 * f(k) + f(k - 4))); v.sort((a, b) => a - b); return v[Math.floor(v.length * 0.95)]; };
  for (let k = 400; k < run.path.length - 60; k += 7) { const y = VFX.groupOffset(V, g, k / 240)[1] + y0; assert(Math.abs(y - FT.heightAt(run.path, k)) < 0.6, "the sleigh's height at " + k); off = Math.max(off, Math.abs(y - run.path[k].y)); }
  // drawn between two ticks he glides against the ground (on whole ticks the picture shook by over a unit, lib/vfx.js `between`)
  const v = (run.path[1200].x - run.path[720].x) / 2, e = []; for (let i = 0; i < 100; i++) { const t = 3 + i / 59.7; e.push(VFX.groupOffset(V, g, t)[0] - (t - 3) * v); } assert(Math.max(...e) - Math.min(...e) < 0.1, "he glides along");
  const a = bend(k => run.path[k].y), b = bend(k => FT.heightAt(run.path, k)); console.log(`height: change of speed ${a.toFixed(2)} a frame -> ${b.toFixed(2)}, off the hitbox by ${off.toFixed(1)} at most`); assert(b < 0.2 && off < 12); }
check("planned", run, true); for (let s = 1; s <= 4; s++) { let t = 60, h = false, a = s * 7919; const ev = []; while (t < 1800) { a = a * 16807 % 2147483647; ev.push({ tick: t, type: h ? "release" : "press" }); h = !h; t += 30 + a % 110; } check("another player " + s, GD.run(w, ev)); }
// the deer on his path a moment ago
{ const V = VFX.build(lv, run.path, null); assert.strictEqual(fol.length, 3);
  for (const f of fol) { const d = +lv.objects.find(o => o.id === 1814 && o.props[51] === f.props[71]).props[91], at = t => VFX.groupOffset(V, +f.props[51], t)[1], y = t => run.path[Math.round(t * 240)].y; for (const [a, b] of [[3, 3.6], [4.1, 5], [5.5, 6.2]]) assert(Math.abs(at(b) - at(a) - (y(b - d) - y(a - d))) < 1.5, "a deer off his path at " + b + " s"); } }
// his size against the skier's (lib/snow3d.js), both in units on a screen of their own zoom
{ const box = q => { let a = 1e9, b = -1e9; for (const [v, h] of q) { a = Math.min(a, v - h / 2); b = Math.max(b, v + h / 2); } return b - a; }, me = [], put = { put: (id, x, y, o) => me.push([y, o.sy * (id === 1764 ? 8 : 30)]), C: () => 1, bar: () => {}, poly: P => P.forEach(q => me.push([q[1], 0])) }; S.sleigh(S.pen(put, 0, 0, 0, S.SIZE, "T1", 1));
  const mine = box(me) * S.ZOOM, ski = box(S3.skierParts(0).map(q => [q.y, q.h])) * S3.SKIER * S3.ZOOM_GD; console.log("tall on screen: Santa " + mine.toFixed(0) + ", the skier " + ski.toFixed(0)); assert(mine / ski > 0.8 && mine / ski < 1.35, "the skier's size"); }
console.log("santa ok");
