// The sketch board's theme hook (lib/sketchfit.js THEMES): a sketch named / noted "prison" is dressed by tools/prisonkit.js
// dress() after the fit, the gameplay untouched (the same route clears on the dressed level); theme:false keeps it plain.
// usage: node tests/sketchtheme.js
"use strict";
const assert = require("assert");
const F = require("../lib/sketchfit.js"), G = Object.assign({}, require("../lib/gd.js"), require("../lib/objects.js"), require("../lib/physics.js"));
const sk = { name: "prison escape", speed: 1, items: [{ k: "stroke", pen: "ground", pts: [[0, 0], [1500, 0]] }, { k: "stroke", pen: "platform", pts: [[300, 60], [600, 60]] },
  { k: "stamp", what: "spike", x: 735, y: 15 }, { k: "stamp", what: "spike", x: 1035, y: 15 }] };
const plain = F.fit(sk, { theme: false }), r = F.fit(sk);
assert.strictEqual(plain.theme, null); assert.strictEqual(r.theme, "prison", "the name says prison");
assert(r.clear && plain.clear);
assert(r.level.objects.length > plain.level.objects.length * 3, "the kit adds walls, concrete and fences");
const touch = objs => objs.filter(o => { const k = G.objInfo(o.id).kind; return k === "solid" || k === "hazard" || k === "slope"; }).map(o => [o.id, o.x, o.y].join()).sort();
assert.deepStrictEqual(touch(r.level.objects), touch(plain.level.objects), "same solids and hazards");
const lv = G.parseLevel(r.level.levelStr), res = G.run(G.makeWorld(lv.objects, lv.header), r.events);
assert(res.done && !res.dead, "the fit's route clears the dressed level");
assert.strictEqual(F.fit(Object.assign({}, sk, { name: "x", items: sk.items.concat([{ k: "text", x: 0, y: 200, text: "jail break" }]) })).theme, "prison", "a written note says it too");
assert.strictEqual(F.fit(Object.assign({}, sk, { name: "meadow" })).theme, null);
console.log("all ok");
