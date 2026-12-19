// node tests/joinfloat.js -- a cube / robot leaving on a FLOATING floor over a spike pit: the join builds from that floor,
// not from the pit's ground (Hellgate 1:34 v14: a 2x cube on a row-8 platform got a "low exit" from row 0 into the smooth
// ship and fell into its wall; tools/typebuild.js joinPrev).
const assert = require("assert");
const TB = require("../tools/typebuild.js");
const W = 12, T = [];
for (let c = 0; c < W; c++) { T.push({ t: "^", c, r: 0 }); for (let r = 5; r < 8; r++) T.push({ t: "#", c, r }); T.push({ t: "#", c, r: 12 }); }
const p = TB.joinPrev({ T, w: W, h: 22, mode: "cube" }, 8);
assert.strictEqual(p.exit && p.exit.floor, 8, "the exit floor is the platform's top");
assert(!TB.joinPrev({ T, w: W, h: 22, mode: "cube" }, null).exit, "no route row: as before");
const G = []; for (let c = 0; c < W; c++) for (let r = 0; r < 4; r++) G.push({ t: "#", c, r });
assert(!TB.joinPrev({ T: G, w: W, h: 22, mode: "cube" }, 4).exit, "a floor from the ground: scenejoin reads it itself");
const N = []; for (let c = 0; c < 20; c++) { N.push({ t: "#", c, r: 9 }); N.push({ t: "#", c, r: 17 }); }
const j = TB.joinPad({ T, w: W, h: 22, mode: "cube" }, { T: N, w: 20, h: 22, mode: "ship" }, 0, null, 0, 8, "normal");
const fl = j.tiles.filter(q => q.c === 0 && "#/\\".includes(q.t)).map(q => q.r);
assert(!/low exit \(rows 0/.test(j.why || ""), "no low exit from the pit's ground: " + j.why);
assert(fl.length && Math.max(...fl) >= 7, "the join's first column carries the platform on: rows " + fl.join(","));
console.log("joinfloat ok:", j.n, "columns,", j.why || "");
