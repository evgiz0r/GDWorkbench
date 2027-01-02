// node tests/gatecatch.js -- portals inside flying parts that a badly timed press can't miss (tools/gatecatch.js), on a small ship corridor
"use strict";
const assert = require("assert"), { GD } = require("../tools/io.js"), GC = require("../tools/gatecatch.js"), PP = require("../tools/portalpass.js"), M = require("../tools/make.js");
// a ship in a corridor 10 rows high with a 2x portal on its way
const objects = [["ship portal", 6, 1, {}], [200, 24, 5, {}]]; for (let c = 14; c < 70; c++) objects.push(["block", c, 0], ["block", c, 10]);
const objs = objects.flatMap(e => [].concat(M.toObj(e))), header = { kA2: "1", kA4: "0" };
const w = GD.makeWorld(objs, header), speed = objs.find(o => o.id === 200), ev = []; 
// hold / let go round the portal's height all the way
{ let down = false, evs = []; for (let t = 0; t < 1400; t += 12) { const p = GD.run(w, evs).path, q = p[Math.min(t, p.length - 1)]; if (!q || p.length <= t) break; const want = q.y + q.vy * 6 < speed.y; if (want !== down) { evs.push({ type: want ? "press" : "release", tick: t }); down = want; } if (q.x > 34 * 30) break; } ev.push(...evs); }
const run = GD.run(w, ev); assert(run.path.some(p => p.x > speed.x + 60 && p.sp === run.path[run.path.length - 1].sp), "the test flight passes the portal");
const before = PP.passOf(objs, header, ev).filter(r => r.id === 200); assert(before.length === 1, "the lone portal can be flown past");
const spec = { objects: JSON.parse(JSON.stringify(objects)) }, L = { objs, header, w, ev, run }, r = GC.fix(spec, L);
if (!run.done) console.log("(the flight ends early)");
assert(r.done === 1, "closed: " + r.lines.join("; ")); const add = spec.objects.slice(objects.length).filter(Array.isArray);
assert(add.length && add.every(e => e[0] === 200 && e[1] === 24 && e[3].props[135] === "1"), "hidden copies in its own column"); assert(JSON.stringify(spec.objects[1]) === JSON.stringify(objects[1]), "the drawn portal stays as it is");
assert(!PP.passOf(L.objs, header, ev).some(q => q.id === 200), "no way past is left"); const after = GD.run(L.w, ev); assert(after.path.length === run.path.length && Math.abs(after.path[after.path.length - 1].y - run.path[run.path.length - 1].y) < 1e-6, "the route plays on the same");
// a ball portal low in a ship corridor of ten rows: no size closes it, so it is set in a wall up to the roof, and nobody who flies the part anew gets past
{ const rows = [["ship portal", 6, 1, {}], [47, 30, 3, {}]]; for (let c = 14; c < 60; c++) rows.push(["block", c, 0], ["block", c, 10]); const O = rows.flatMap(e => [].concat(M.toObj(e))), gate = O.find(o => o.id === 47), w2 = GD.makeWorld(O, header), evs = []; let down = false;
  for (let t = 0; t < 900; t += 12) { const p = GD.run(w2, evs).path, q = p[Math.min(t, p.length - 1)]; if (!q || p.length <= t || q.x > gate.x - 20) break; const want = q.y + q.vy * 6 < gate.y; if (want !== down) { evs.push({ type: want ? "press" : "release", tick: t }); down = want; } } if (down) evs.push({ type: "release", tick: evs[evs.length - 1].tick + 12 });
  const LC = require("../tools/leastclicks.js"), past = w => LC.least(w, evs, null, { cap: 450 }).some(q => q.mode === "ship" && q.past); assert(past(w2), "the ball portal can be flown past");
  const s2 = { objects: JSON.parse(JSON.stringify(rows)) }, L2 = { objs: O, header, w: w2, ev: evs }, r2 = GC.fix(s2, L2); assert(r2.done >= 1, "closed: " + r2.lines.join("; ")); assert(!past(L2.w), "no way past: " + r2.lines.join("; ")); }
console.log("gatecatch ok");
