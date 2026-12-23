#!/usr/bin/env node
// node tests/rideover.js -- a careless player over the picture (~20 s): a ball corridor whose roof is open for six columns:
// a ball that flips up through the opening rolls on over the roof. close() fills it and the ride is gone.
"use strict";
const assert = require("assert"), { GD } = require("../tools/io.js"), M = require("../tools/make.js"), RO = require("../tools/rideover.js");
const spec = [["ball portal", 5, 1]]; for (let c = 0; c < 120; c++) { spec.push(["block", c, -1]); if (c > 6 && (c < 40 || c > 45)) spec.push(["block", c, 4]); }
const objs = spec.map(e => M.toObj(e)), w = GD.makeWorld(objs), ev = [{ tick: 1200, type: "press" }, { tick: 1202, type: "release" }, { tick: 1700, type: "press" }, { tick: 1702, type: "release" }], run = GD.run(w, ev);
const L = { objs, header: undefined, w, ev, run }; assert(run.done && !run.dead);
const f = RO.find(L); assert(f.length > 0, "the ride over the roof is not found");
const q = RO.close(L); assert(q.add.length >= 6, "the opening is not closed"); assert.strictEqual(q.left.length, 0); console.log("rideover ok");
