// Test: lib/sketchread.js reads a sketch's design (grid, level lines, repeats, rhythm, mirrors) and makes it exact.
// node tests/sketchread.js
const assert = require("assert");
const R = require("../lib/sketchread.js"), F = require("../lib/sketchfit.js");
const ok = m => console.log("ok: " + m);
// a motif drawn near cell centres (block + spike on it + orb above) drawn 3 times, wobbly, spaced 236 / 245 units
const motif = (x, y, w) => [
  { k: "stamp", what: "block", x: x + w, y: y + 2 },
  { k: "stamp", what: "spike", x: x - w / 2, y: y + 31 },
  { k: "stamp", what: "orb:yellow", x: x + 3, y: y + 92 - w },
];
const sk = { v: 1, name: "t", speed: 1, items: [
  { k: "stroke", pen: "ground", pts: [[0, 0], [1500, 0]] },
  ...motif(316, 14, 4), ...motif(552, 18, -5), ...motif(797, 11, 2),
  { k: "stroke", pen: "platform", pts: [[1000, 97], [1060, 104], [1120, 93]] },   // nearly flat -> level
  { k: "stroke", pen: "spikes", pts: [[1200, 150], [1260, 210]] },              // slanted -> kept
  { k: "stroke", pen: "spikes", pts: [[1340, 212], [1402, 148]] },              // its left-right mirror, wobbly
  { k: "stamp", what: "saw", x: 1250, y: 333, pin: true },
] };
const r = R.read(sk);
const st = r.sketch.items;
// grid
for (const s of st.filter(s => s.k === "stamp" && (s.what === "block" || s.what === "spike"))) assert.strictEqual((s.x - 15) % 30, 0, "x on grid " + s.x);
assert.deepStrictEqual([st[13].x, st[13].y], [1250, 333], "pinned saw stays"); ok("grid; pinned kept");
// level
assert.deepStrictEqual(st[10].pts.map(p => p[1]), [90, 90]); ok("flat line levelled");
// repeat: three exact copies, even spacing, one height
const rep = r.found.find(f => f.kind === "repeat"); assert(rep && rep.items === 3, JSON.stringify(r.found));
const blocks = st.filter(s => s.what === "block"), spikes = st.filter(s => s.what === "spike"), orbs = st.filter(s => s.what === "orb:yellow");
const d = blocks.map((b, i) => [spikes[i].x - b.x, spikes[i].y - b.y, orbs[i].x - b.x, orbs[i].y - b.y].join());
assert(d[0] === d[1] && d[1] === d[2], "copies exact " + d);
assert(blocks[1].x - blocks[0].x === blocks[2].x - blocks[1].x, "even " + blocks.map(b => b.x));
assert(blocks.every(b => b.y === blocks[0].y), "one height"); ok(rep.text);
// mirror
const mir = r.found.find(f => f.kind === "mirror"); assert(mir, "mirror found " + JSON.stringify(r.found));
const a = st[11].pts, b = st[12].pts;
const ax = (a[0][0] + b[0][0]) / 2;
assert(a.every((p, k) => Math.abs(p[1] - b[k][1]) < 0.2 && Math.abs((p[0] - ax) + (b[k][0] - ax)) < 0.2) && ax % 15 === 0, "exact mirror " + JSON.stringify([a, b])); ok(mir.text);
// the source sketch is untouched
assert.strictEqual(sk.items[1].x, 320); ok("input untouched");
// fit runs it and lists it
const f = F.fit(sk); assert(f.found.length >= 3 && f.changes.some(c => c.mark === "≡")); ok("fit lists " + f.found.length + " readings, clear " + f.clear);
// off switch
assert.strictEqual(F.fit(sk, { read: false }).found.length, 0); ok("read:false");
