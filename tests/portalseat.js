// node tests/portalseat.js -- tools/portalseat.js: a portal sunk into the floor keeps its place and gets its picture lifted clear
const { GD } = require("../tools/io.js"), { seats, fix } = require("../tools/portalseat.js"), assert = require("assert");
const B = (c, r) => ({ id: 1, x: c * 30 + 15, y: r * 30 + 15, props: {} }), port = (y, p = {}) => ({ id: 13, x: 165, y, props: p });
const floor = [3, 4, 5, 6, 7].map(c => B(c, 3)), roof = r => [3, 4, 5, 6, 7].map(c => B(c, r));
assert.strictEqual(seats(GD, [...floor, port(156)]).length, 0, "a portal that stands on the floor");
assert.strictEqual(seats(GD, [...floor, port(140)])[0].dy, 16, "one 16 units into it goes up 16");
assert.strictEqual(seats(GD, [...roof(8), port(215)])[0].dy, -11, "one in the roof goes down");
assert.strictEqual(seats(GD, [...floor, ...roof(5), port(140)]).length, 0, "no room either way: left alone");
assert.strictEqual(seats(GD, [...floor, port(140, { 135: "1" })]).length, 0, "a hidden portal is machinery");
assert.strictEqual(Math.round(seats(GD, [...floor, port(140, { 129: "1.3" })])[0].dy), 27, "a portal drawn 1.3 as tall goes up by its own height (GD run 13)");
{ const q = seats(GD, [...floor, ...roof(7), port(140, { 129: "1.3" })])[0]; assert(q && q.tall === 1 && q.dy === 16, "no room for the tall one: the picture at normal height"); }
const L = { objects: [...floor, port(140, { 57: "7" })], header: "kA4,0" }, real = L.objects[5];
assert.strictEqual(fix(GD, L), 1); const pic = L.objects[6];
assert(real.y === 140 && real.props[135] === "1" && !real.props[121], "the real one does not move");
assert(pic.y === 156 && pic.props[121] === "1" && !pic.props[135] && pic.props[57] === "7", "its picture does, in the same groups, and nothing touches it");
assert.strictEqual(fix(GD, L), 0, "a second run changes nothing");
// the play is the same: a ship from the same tick at the same height
const run = o => { const w = GD.makeWorld(o, "kA4,0"), r = GD.run(w, [{ t: 0.9, hold: true }, { t: 1.1, hold: false }]); return JSON.stringify([r.path.length, r.path.slice(0, 400).map(q => [q.x, q.y, q.mode])]); };
const G = Array.from({ length: 60 }, (_, c) => B(c, -1)); assert.strictEqual(run([...G, port(20)]), run((() => { const l = { objects: [...G, port(20)] }; assert.strictEqual(fix(GD, l), 1); return l.objects; })()), "the same flight");
console.log("portalseat: ok");
