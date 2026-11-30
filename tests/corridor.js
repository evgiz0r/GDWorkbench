// node tests/corridor.js -- every section type made with opts.corridor starts and ends in a small lane (tools/sectiongen.js
// corridorStart / corridorEnd / corridorAppend; Evgeni 2026-11-30) and its plan still clears
"use strict";
const assert = require("assert"), SG = require("../tools/sectiongen.js");
const types = ["opencube", "closecube", "staircase", "hanging", "fly", "wave", "flappy", "ball", "my-mwz1637w", "my-mwz7nxue", "my-mwz2haf0", "my-mwzejbmf", "my-mwz1s7po", "my-mwz8kaem", "my-mwz1890c"];
let bad = 0;
for (const t of types) for (const seed of [1, 2]) { const z = SG.make(t, { seed, tier: "normal", cols: 40, corridor: true }), c = z.corridors || {};
  const ok = z.planOk !== false && c.start && c.end; if (!ok) bad++;
  console.log(`${ok ? "ok  " : "FAIL"} ${t} seed ${seed}: start ${JSON.stringify(c.start)} end ${JSON.stringify(c.end)} plan ${z.planOk}`); }
// the start lane: the first `len` columns, floor under it, roof over it, clear inside
const z = SG.make("opencube", { seed: 3, tier: "normal", cols: 40, corridor: true }), H = z.map.length, s = z.corridors.start, at = (c, r) => z.map[H - 1 - r][c];
for (let c = 0; c < s.len; c++) { assert.strictEqual(at(c, s.row + s.gap), "#", "roof"); if (s.row > 0) assert.strictEqual(at(c, s.row - 1), "#", "floor"); for (let r = s.row; r < s.row + s.gap; r++) assert.strictEqual(at(c, r), ".", "clear lane"); }
assert.strictEqual(bad, 0, bad + " pieces without both corridors");
console.log("corridor ok");
