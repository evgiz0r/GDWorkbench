// node tests/assume.js -- the assumption ledger (knowledge/assumptions.json, VALIDATION.md) is sound: fields, statuses, evidence
// files and the tools its tests name exist; `next` ranks something.
"use strict";
const assert = require("assert"), A = require("../tools/assume.js");
const e = A.check(); assert.deepStrictEqual(e, [], "ledger problems:\n" + e.join("\n"));
assert.ok(A.next(A.load(), 5).length > 0, "next ranks the open rows");
console.log("ok assume: ledger sound, next ranks " + A.next(A.load(), 50).length + " rows");
