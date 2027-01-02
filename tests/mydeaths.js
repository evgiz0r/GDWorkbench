// node tests/mydeaths.js : tools/mydeaths.js on made-up tries
const assert = require("assert"), { readLog, presses, secondAt, compare, ceiling } = require("../tools/mydeaths.js");
const L = o => o.map(q => JSON.stringify(q)).join("\n"), tick = (n, x) => ({ t: "tick", n, p: [x, 105, 0, "ship", 0, 0, 1, 0.9, x, 105] });
const log = [{ t: "start", level: "A", id: 7, practice: 0, playback: 0, x: 0 }, { t: "btn", n: 0, down: 0, p1: 1 }, tick(1, 1), { t: "btn", n: 5, down: 1, p1: 1 }, { t: "btn", n: 9, down: 0, p1: 0 }, tick(12, 15.5), { t: "death", n: 12, obj: 8, x: 15, y: 105 }];
const a = readLog(L(log) + '\n{"t":"tick","n":13,"p":[1', "f"); assert.deepStrictEqual(a.death, [12, 8, 15, 105]);
assert.deepStrictEqual(presses(a), [{ tick: 4, type: "press" }, { tick: 8, type: "release", p2: true }], "GD's tick n is the simulation's n - 1; the button's state at the start is no input");
assert.strictEqual(readLog(L([{ ...log[0], playback: 1 }]), "f"), null, "a bot's play is not his");
const d = { endX: 1000, prog: [0, 0.1, 0.3, 0.6, 1] }; assert(Math.abs(secondAt(d, 200) - 1.5) < 1e-9 && secondAt(d, 1200) === 4);
const I = []; for (let t = 1; t < 30; t++) I.push({ t, w: t === 20 ? 1 : t > 22 ? 0.001 : 0.01, c: 1 });
assert(compare(I, 20.3, 0).w.beat > 0.9, "he died where the judge sees it (the seconds just before share part of its window)"); assert(compare(I, 27, 0).w.beat < 0.2, "an easy place after the hard one"); assert.strictEqual(compare(I, 2, 0), null, "too little to compare");
const E = Array.from({ length: 300 }, (_, k) => ({ t: 0.05 + k / 10, w: 1, c: 1 })); assert(Math.abs(compare(E, 15, 0).c.beat - 0.5) < 0.1, "even clicks: chance"); const c = ceiling(I, 300); assert(c > 0.7 && c < 0.95, "exactly right, less what luck takes: " + c); 
const way = f => Array.from({ length: 1000 }, (_, i) => ({ x: i, y: f(i), mode: "cube" })); assert(require("../tools/mydeaths.js").sameWay(way(i => i > 900 ? 300 : 0), way(() => 20)), "off only in the last second: still that way"); assert(!require("../tools/mydeaths.js").sameWay(way(() => 0), way(i => i > 250 ? 200 : 0)), "another way");
console.log("ok");
