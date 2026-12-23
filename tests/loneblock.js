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
// a wall whose inside was hollowed (tools/thin.js) still reads as a wall: its outline cells touch only at corners once the inside is gone
{ const { enclosed } = require("../tools/holes.js"), ring = ["5,6", "6,6", "7,6", "4,5", "4,4", "8,5", "8,4", "5,3", "6,3", "7,3"];
  ok(lone(S(...ring), S()).length === 2, "a hollowed wall alone looks like loose pieces"); ok(!lone(S(...ring), new Set(enclosed(S(...ring)))).length, "with its inside filled in it is one wall");
  ok(!enclosed(S(...ring), S("6,4")).length, "a closed space with an orb in it is a room, not a wall"); ok(enclosed(S("4,1", "5,1", "6,1", "4,0", "6,0")).join() === "5,0", "the ground closes a hollow from below"); }
process.exit(bad ? 1 : 0);
