// node tests/graceroom.js   -- tools/graceroom.js: a ball held on into its mode rolls into the side of the first roof piece until the
// roof is carried back to the portal; a wave tapped onto a roof cell with no D tile gets one; a level with its grace is left alone
const assert = require("assert"), G = require("../tools/graceroom.js");
// cure(): the two shapes, on bare cells
const roof = { objects: [["block", 20, 7], ["block", 21, 7]] };
const a = G.cure(roof, { mode: "ball", x: 19.6 * 30, y: 7.5 * 30, vy: 0 }, { x: 14.2 * 30 });
assert.strictEqual(a.how, "level roof"); assert.deepStrictEqual(a.add.map(o => o[1]), [19, 18, 17, 16]); assert(a.add.every(o => o[2] === 7));
const armed = { objects: [["block", 9, 9], ["block", 10, 9], ["block", 11, 9], [1755, 9, 8], [1755, 11, 8]] };
const b = G.cure(armed, { mode: "wave", x: 10.4 * 30, y: 8.95 * 30, vy: 5 }, { x: 200 });
assert.strictEqual(b.how, "D tile"); assert.deepStrictEqual(b.add.map(o => o.slice(0, 3)), [[1755, 10, 8]]);
assert.strictEqual(G.cure({ objects: [] }, { mode: "ball", x: 300, y: 100, vy: 0 }, { x: 0 }), null);
assert.strictEqual(G.cure(roof, { mode: "cube", x: 19.6 * 30, y: 7.5 * 30, vy: 0 }, { x: 0 }), null);
// caseOf(): held on, let go + a tap
const ev = [{ tick: 10, type: "press" }, { tick: 14, type: "release" }, { tick: 90, type: "press" }];
assert.deepStrictEqual(G.caseOf({ t: 60 / 240, noinput: {}, held: { dies: true }, tap: {} }, ev).ev.at(-1), { tick: 60, type: "press" });
assert.deepStrictEqual(G.caseOf({ t: 60 / 240, noinput: {}, held: {}, tap: { dies: true, tick: 70 } }, ev).ev.slice(-2).map(e => e.tick), [70, 82]);
console.log("graceroom: ok");
