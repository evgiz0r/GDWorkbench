// node tests/brickjoin.js -- tools/brickjoin.js connectors: shapes only, no solve. A mode-change gate has ONE portal of the
// next mode with blocks over the rest of its column up past the band (so nothing flies over it); a flying ramp moves from the
// exit row to the entry row; a ground drop needs nothing. Also: every ~ud structure stacks its gravity portal over the whole
// height under its ceiling (a single row-1 portal was skipped by a cube arriving high: LEGO.md "Connectors between our bricks").
"use strict";
const assert = require("assert"), J = require("../tools/brickjoin.js"), ST = require("../tools/structures.js");
const br = (mode, out, entryRow, exitRow) => ({ mode, out, entryRow, exitRow });

const g = J.connector(br("ship", "ship", 4, 8), br("wave", "wave", 3, 3));
assert.strictEqual(g.kind, "gate");
const portals = g.objects.filter(o => /portal/.test(o[0]));
assert.strictEqual(portals.length, 1, "one portal"); assert.strictEqual(portals[0][0], "wave portal"); assert.strictEqual(portals[0][2], 8);
const col = g.objects.filter(o => o[0] === "block" && o[1] === g.portalCol).map(o => o[2]);
for (let y = 0; y < 16; y++) assert.strictEqual(col.includes(y), y < 7 || y > 9, "gate row " + y);

const cubeGate = J.connector(br("cube", "cube", 0, 3), br("ship", "ship", 4, 4));
assert.strictEqual(cubeGate.portalRow, 4, "a cube on a row-3 floor runs into a portal covering rows 3-5");
assert(cubeGate.objects.some(o => o[0] === "block" && o[1] === 0 && o[2] === 2), "the floor goes on at the exit height");

const ramp = J.connector(br("ship", "ship", 2, 2), br("ship", "ship", 6, 6));
assert.strictEqual(ramp.kind, "ramp");
const floorTop = c => ramp.objects.filter(o => o[1] === c && o[2] < 4).length;
assert(floorTop(0) < floorTop(ramp.width - 1), "the corridor's floor rises from A's exit row to B's entry row");

assert.strictEqual(J.connector(br("cube", "cube", 0, 5), br("cube", "cube", 0, 0)).kind, "run", "a drop is free");

for (const st of ST.LIB.filter(s => s.id.endsWith("~ud"))) {
  const r = st.build(Object.assign({}, st.args)), grav = r.objects.filter(o => o[0] === "gravity down"), roof = Math.max(...r.objects.filter(o => o[0] === "block").map(o => o[2]));
    assert(Math.max(...grav.map(o => o[2])) + 1 >= roof - 1, st.id + ": the top portal reaches the ceiling");
}
console.log("brickjoin ok");
