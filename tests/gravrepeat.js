// node tests/gravrepeat.js -- gravity portals that repeat the gravity the player already has (tools/gravrepeat.js; Evgeni
// 2026-11-30: "sometimes i have 2 portals of the same gravity in a row"), and the joins that made them (typebuild, scenejoin)
const assert = require("assert");
const G = require("../tools/gravrepeat.js"), { GD } = require("../tools/io.js"), SJ = require("../lib/scenejoin.js");
const P = (id, x) => ({ id, x, y: 45 });
const rep = objs => G.staticRepeats(GD, objs, {}).filter(q => q.kind === "REPEAT").map(q => q.x);
// two normal portals in a row: the second repeats; a normal one from the start repeats the start
assert.deepStrictEqual(rep([P(11, 300), P(10, 600), P(10, 900)]), [900]);
assert.deepStrictEqual(rep([P(10, 300)]), [300]);
// a copy stacked in the same column is one portal
assert.deepStrictEqual(rep([P(11, 300), P(10, 600), P(10, 605)]), []);
// after a ball portal the "back to normal" one is a safety, not a repeat
assert.deepStrictEqual(rep([P(47, 300), P(12, 600), P(10, 630)]), []);
// a blue orb in between could flip: no repeat
assert.deepStrictEqual(rep([P(11, 300), P(10, 600), P(84, 700), P(10, 900)]), []);
// scenejoin: the N at a mode change only after a mode that can come out upside down
const sec = (mode, T) => ({ T, w: 10, h: 8, mode });
const floor = Array.from({ length: 10 }, (_, c) => ({ t: "#", c, r: 0 }));
const hasN = j => j.tiles.some(q => q.t === "N");
assert(!hasN(SJ.join(sec("ship", floor), sec("cube", floor))), "ship -> cube: no gravity portal");
assert(hasN(SJ.join(sec("ball", floor), sec("cube", floor))), "ball -> cube: back to normal");
assert(!hasN(SJ.join(sec("wave", floor.concat([{ t: "G", c: 3, r: 4 }, { t: "N", c: 6, r: 4 }])), sec("cube", floor))), "a wave that ended on its own N: none");
assert(hasN(SJ.join(sec("wave", floor.concat([{ t: "N", c: 3, r: 4 }, { t: "G", c: 6, r: 4 }])), sec("cube", floor))), "a wave that ended upside down: N");
console.log("gravrepeat: ok");
