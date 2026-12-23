// node tests/loneblock.js -- tools/loneblock.js: a block hanging alone in the air is found and becomes a saw; walls, floors, slopes and a pad's holder are left
const { lone, toSaws } = require("../tools/loneblock.js"); let bad = 0; const ok = (c, m) => { console.log((c ? "ok   " : "FAIL ") + m); if (!c) bad++; };
const S = (...a) => new Set(a);
ok(JSON.stringify(lone(S("5,9"), S())) === "[[[5,9]]]", "one block in the sky is found");
ok(lone(S("5,9", "6,9"), S()).length === 1 && lone(S("5,9", "6,9"), S())[0].length === 2, "a pair is one piece");
ok(!lone(S("5,9", "6,9", "7,9"), S()).length, "three in a row are a platform");
ok(!lone(S("5,9"), S("5,10")).length, "a block under a slope belongs to it");
ok(!lone(S("5,0"), S()).length, "a block on the ground stays");
const obs = [["block", 5, 9], ["block", 20, 1], "// note"], r = toSaws(obs, [[5, 9]]);
ok(r && r.length === 3 && r.some(o => o[0] === 1707 && o[1] === 5 && o[2] === 9) && !r.some(o => o[0] === "block" && o[1] === 5), "swapped for a saw in the same cell");
ok(toSaws(obs.concat([["spike", 5, 10, {}]]), [[5, 9]]) === null, "a block holding a spike stays");
process.exit(bad ? 1 : 0);
