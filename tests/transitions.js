// node tests/transitions.js -- every transition gives 0.5 s of grace (tools/transitions.js; Evgeni 2026-11-30: "doesnt die
// instantly after some portal if on the ground normally")
const assert = require("assert");
const T = require("../tools/transitions.js"), { GD } = require("../tools/io.js");
const O = (id, c, r, props) => ({ id, x: c * 30 + 15, y: r * 30 + 15, props });
const floor = n => Array.from({ length: n }, (_, c) => O(1, c, -1)).filter(o => o.y >= 0);
// a ship portal on the ground with open room after it: safe
let objs = [O(13, 20, 1)], w = GD.makeWorld(objs, {});
let r = T.staticChecks(GD, w, objs, {}, {});
assert.strictEqual(r.length, 1); assert(!r[0].fail, "open room after a ship portal: " + JSON.stringify(r[0]));
// a ship portal with a spike 2 blocks past it at the ground: a player who lets go dies
objs = [O(13, 20, 1), O(8, 22, 0), O(8, 23, 0), O(8, 24, 0)]; w = GD.makeWorld(objs, {});
r = T.staticChecks(GD, w, objs, {}, {});
assert(r[0].fail && r[0].noinput.dies, "a spike right after the portal kills: " + JSON.stringify(r[0]));
// a gravity portal inside a ship stretch is the section's gameplay, not checked
objs = [O(13, 10, 1), O(11, 30, 4)]; w = GD.makeWorld(objs, {});
r = T.staticChecks(GD, w, objs, {}, {});
assert.strictEqual(r.length, 1, "only the ship portal counts");
console.log("transitions: ok");
