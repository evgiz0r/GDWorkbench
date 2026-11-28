// node tests/portalpass.js -- portals a player can get past (tools/portalpass.js) and the generators' gates over the corridor
// (tools/sectiongen.js gateFill; Evgeni 2026-11-28 on GDLM 78's wave: "wave portal skips")
const assert = require("assert");
const SG = require("../tools/sectiongen.js"), PP = require("../tools/portalpass.js"), { readGdlvl } = require("../tools/io.js");
// a G in a 6-row open column between a floor and a roof -> G in every other row of the column, the walls untouched
const m = ["########", "...G....".replace("G", "."), "........", "...G....", "........", "........", "........", "########"];
const g = SG.gateFill(m), col = g.map(l => l[3]).join("");
assert.strictEqual(col[0], "#"); assert.strictEqual(col[7], "#");
assert(col.slice(1, 7).split("").filter(c => c === "G").length >= 3, "the gate spans the corridor: " + col);
for (let r = 1; r < 7; r++) assert(col[r] === "G" || col[r - 1] === "G" || col[r + 1] === "G", "no 2-row hole: " + col);
assert.deepStrictEqual(SG.gateFill(g), g, "a gate is left as it is");
// the shipped Two Moons: its route's portals can't be passed by
global.window = {}; require("../viewer/levels.js");
const f = "levels/gdlm_78_two_moons_rising.gdlvl", e = window.GD_LEVELS.find(l => l.file === f);
if (e && e.solution && e.solution.events) { const L = readGdlvl(f); assert.strictEqual(PP.passOf(L.level.objects, L.level.header, e.solution.events).length, 0, "GDLM 78 has a portal you can pass"); }
console.log("portalpass: ok");
