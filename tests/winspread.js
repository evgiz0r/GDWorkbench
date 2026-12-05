// node tests/winspread.js -- the outlier rule of tools/winspread.js (a press far under its piece AND under the tier's target)
// and the timing knob on one piece that had a 75 ms jump into a tight spot (my-mwz1637w hard seed 1, GENERATOR_ISSUES g112).
"use strict";
const assert = require("assert"), WS = require("../tools/winspread.js");
assert.deepStrictEqual(WS.outliers([200, 210, 190, 80], "hard").map(x => x.i), [3], "80 ms in a 200 ms piece is an outlier");
assert.deepStrictEqual(WS.outliers([100, 110, 95, 90], "insane"), [], "a tight piece all over is the tier's business");
assert.deepStrictEqual(WS.outliers([400, 400, 380, 190], "hard"), [], "a press at the tier's target in a loose piece is not an outlier");
const r = WS.spread("my-mwz1637w", { tier: "hard", seeds: 1 });
assert.ok(r.rows.length === 1, "one piece");
assert.ok(r.rows[0].min >= 100, `the knob widens the jump into the tight spot: tightest ${r.rows[0].min} ms (was 75)`);
console.log("winspread ok: tightest press", r.rows[0].min, "ms, piece median", r.rows[0].med);
