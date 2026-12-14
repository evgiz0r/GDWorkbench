// node tests/sketchlevel.js -- a whole level drawn 1:1 (lib/sketchink.js readLayout, lib/pathroute.js follow,
// tools/sketchlevel.js build): his RGB dream sketch read into blocks / spikes / path, and a small drawn level fitted along its path.
const assert = require("assert");
const I = require("../lib/sketchink.js"), PR = require("../lib/pathroute.js"), { GD } = require("../tools/io.js");
const sk = require("../specs/rgbdream_v29.sketch.json");
// 1. reading his whole sketch (white boxes, V / Λ spikes, the cyan path)
const t0 = Date.now(), L = I.readLayout(JSON.parse(JSON.stringify(sk)));
assert.ok(L.cells.length > 650 && L.cells.length < 800, "his boxes read as ~727 blocks: " + L.cells.length);
assert.ok(L.spikes.length >= 45 && L.spikes.length <= 55, "his spikes read: " + L.spikes.length);
assert.ok(L.spikes.some(s => s.rot === 180) && L.spikes.some(s => !s.rot), "spikes up and down");
assert.ok(L.path.length > 1000, "his path is read");
assert.ok(Date.now() - t0 < 3000, "reading is quick");
// 2. lineOf: the median of his back-and-forth strokes
const y = PR.lineOf([[0, 0], [10, 10], [5, 100], [20, 20], [100, 100]]);
assert.ok(Math.abs(y(60) - 60) < 1e-6, "straight between points");
// 3. a small drawn level: two floating boxes with a 3-block gap, a path that jumps it; fitted, it clears, spawned at height
const box = (x0, x1, y0, y1) => ({ k: "stroke", pen: "note", col: "#ffffff", w: 3, pts: [[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]] });
const small = { v: 1, name: "test", speed: 1, items: [box(0, 300, 30, 90), box(390, 900, 30, 90),
  { k: "stroke", col: "#6ad1ff", path: true, w: 3, pts: [[0, 105], [300, 105], [345, 160], [390, 105], [900, 105]] }] };
const r = require("../tools/sketchlevel.js").build(small, { GD, beam: 60, log: () => {} });
assert.ok(r.route.ok, "the small level clears along its path");
assert.ok(/kA36,60/.test(r.header), "spawn group in the header");
const run = GD.run(GD.makeWorld(r.objects, r.header), r.route.events);
assert.ok(run.path[0].y > 60, "starts on the first box, not on GD's ground: y " + run.path[0].y);
assert.ok(!run.path.some(s => s.y < 45), "never down on GD's ground");
assert.ok(r.objects.some(q => q.runway), "a runway after his last box");
console.log("sketchlevel ok");
