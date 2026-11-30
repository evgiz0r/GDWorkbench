// node tests/release_desc.js -- the description a level goes out with (tools/signature.js release, used by install.js):
// player text + signature + the GDWorkbench line + the credit line, at most GD's ~180 characters, applied once.
"use strict";
const assert = require("assert");
const S = require("../tools/signature.js");
const cases = ["", "A fiery run through the gate.", "Old -- Made by Claude (and some humans)",
  "A fiery run. -- " + S.SIGN, "long " + "words ".repeat(60)];
for (const d of cases) {
  const r = S.release(d);
  assert(r.length <= S.DESC_MAX, `too long (${r.length}): ${r}`);
  assert(r.endsWith(S.SIGN + ". " + S.WORKBENCH + " " + S.CREDIT), `missing tail: ${r}`);
  assert.strictEqual(r.split(S.SIGN).length, 2, `signature twice: ${r}`);
  assert.strictEqual(r.split(S.CREDIT).length, 2, `credit missing or twice: ${r}`);
  assert.strictEqual(S.release(r), r, `not idempotent: ${r}`);
}
assert(S.release("A fiery run through the gate.").startsWith("A fiery run through the gate --"));
console.log("ok release_desc:", S.release("A fiery run through the gate."));
