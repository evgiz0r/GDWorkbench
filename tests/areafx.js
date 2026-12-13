// node tests/areafx.js -- tools/areafx.js: background deco picked away from the play, one group + area trigger per section,
// and the sim (lib/physics.js areaOff, what the viewer draws) moves / scales it by the player's distance.
"use strict";
const assert = require("assert");
const { GD } = require("../tools/io.js");
const A = require("../tools/areafx.js");
const o = (id, x, y, props = {}) => ({ id, x, y, rot: 0, flipX: false, flipY: false, props });
// a flat run: ground blocks, a spike far ahead (so the play spans the level), background deco high above the play
const objs = [];
for (let x = 15; x < 9000; x += 30) objs.push(o(1, x, -15));
objs.push(o(8, 8985, 15));
for (let x = 1200; x < 8000; x += 150) objs.push(o(211, x, 300));
const level = { header: GD.parseLevel(GD.DEFAULT_HEADER + ";").header, objects: objs };
const spec = { structures: { sections: [{ from: 0 }, { from: 140 }] } };
const r = A.plan(GD, level, spec, { styles: ["rise", "swell"] });
assert.strictEqual(r.groups.length, 2, "two sections, two groups");
assert.deepStrictEqual(r.groups.map(g => g.style), ["rise", "swell"]);
assert(r.objs.some(t => t.id === 3006 && t.props["538"] === "-1" && t.props["276"] === "1"), "rise = inbound area move on P1");
assert(r.objs.some(t => t.id === 3008 && t.props["233"] === "1.3"), "swell = area scale");
assert(!objs.filter(q => q.id === 1 || q.id === 8).some(q => q.props["57"]), "play objects never grouped");
assert.deepStrictEqual(A.apply({ objects: [], header: level.header }, [], { structures: spec.structures }), [], "off unless the level opts in");
assert(!A.STYLES.includes("swell"), "no scaling by default");
level.objects.push(...r.objs);
const w = GD.makeWorld(level.objects, level.header), run = GD.run(w, []);
const s = run.path.find(p => p.x > 2000);
assert(s, "the run reaches x 2000");
const pose = GD.posedObjects(w, s), g0 = String(r.groups[0].group);
let ahead = 0, low = 0, behind = 0;
for (const p of pose) { const q = level.objects[p.i]; if ((q.props || {})["57"] !== g0) continue;
  const dy = p.o.y - q.y, dx = q.x - s.x;
  if (dx > 500) { ahead++; if (dy < -40) low++; }
  if (dx < -10) assert(Math.abs(dy) < 0.5, "behind the player: in place"); }
assert(ahead > 0 && low === ahead, `far ahead sits low (${low}/${ahead})`);
console.log("areafx ok:", r.notes.join("; "));
