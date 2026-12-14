// node tests/sketchink.js -- reading his freehand pen (lib/sketchink.js) and flying a weaving trail (lib/sketchfit.js
// followFly) on the opening of his "prison escape" board sketch (tests/fixtures/sketch_ink_prison_open.json).
const assert = require("assert");
const I = require("../lib/sketchink.js"), F = require("../lib/sketchfit.js"), SK = require("../lib/sketch.js");
const fx = require("./fixtures/sketch_ink_prison_open.json"), sk0 = fx.sketch || fx;
const r = I.read(JSON.parse(JSON.stringify(sk0)));
const it = r.sketch.items;
assert.ok(it.filter(i => i.pen === "platform").length >= 30, "boxes and lines read as blocks");
assert.ok(it.filter(i => i.pen === "spikes").length >= 15, "red marks read as hazards");
assert.strictEqual(it.filter(i => i.pen === "path" && i.ink === true).length, 2, "two dashed trails");
assert.ok(it.some(i => i.ink === "ramp"), "a ramp up to his first floor");
assert.ok(it.some(i => i.k === "stamp" && i.what === "portal:ufo"), "the weaving trail becomes a UFO stretch");
assert.ok(it.filter(i => i.door).length >= 3, "red lines the trail runs through are doors");
const lv = SK.convert(r.sketch);
assert.ok(lv.play.some(o => o.id === 901 && +o.props[51] >= 950), "doors slide by a move trigger");
assert.ok(!lv.play.some(o => o.id === 1 && o.y < 0), "no blocks under GD's ground");
// a 45-degree ramp: slopes, not a staircase
assert.ok(lv.play.filter(o => o.id === 1338).length >= 5, "the ramp is drawn as slopes");
const f = F.fit(JSON.parse(JSON.stringify(sk0)), {});
assert.ok(f.clear, "the fitted level clears");
assert.ok(f.changes.some(c => /UFO taps flown/.test(c.text)), "the UFO flies his trail");
// the plan takes the ship portal at his trail's end (it follows the trail, not the floor under it)
const w = require("../lib/physics.js").makeWorld(f.level.play, f.level.header), path = require("../lib/physics.js").run(w, f.events).path;
assert.ok(path.some(s => s.mode === "ship"), "the route reaches his ship portal");
// a sketch drawn with real pens is left alone
const plain = { items: [{ k: "stroke", pen: "ground", pts: [[0, 0], [300, 0]] }, { k: "stroke", pen: "note", col: "#ffffff", pts: [[10, 10], [40, 10], [40, 40], [10, 40], [10, 10]] }] };
assert.strictEqual(I.read(plain).found.length, 0, "pens in use: the notes stay notes");
console.log("all ok");
