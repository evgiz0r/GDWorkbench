// node tests/gdname.js -- level names GD's server accepts (tools/gdname.js): letters, digits, spaces only, and every level
// file in levels/ already has one (io.js writeGdlvl and install.js clean names; PUBLISH.md "Names")
"use strict";
const assert = require("assert"), fs = require("fs"), path = require("path");
const N = require("../tools/gdname.js"), { unpack, GD } = require("../tools/io.js");
assert.strictEqual(N.clean("BoringAuto-GDWB"), "BoringAuto GDWB");
assert.strictEqual(N.clean("GDLM 44 deco chunk f coherent, energetic"), "GDLM 44 deco chunk f coherent energetic");
assert.strictEqual(N.clean("GDLM 90 cat and tv"), "GDLM 90 cat and tv");
assert.ok(N.ok("ThroughHell GDWB") && !N.ok("ThroughHell-GDWB"));
const dir = path.join(__dirname, "..", "levels"), bad = [];
for (const f of fs.readdirSync(dir).filter(f => f.endsWith(".gdlvl"))) {
  const name = GD.getField(GD.parseRecord(unpack(fs.readFileSync(path.join(dir, f), "utf8"))), "k2");
  if (!N.ok(name)) bad.push(`${f}: "${name}"`);
}
if (bad.length) { console.log("FAIL gdname: names GD will not upload (node tools/gdname.js <file> --fix):\n  " + bad.join("\n  ")); process.exit(1); }
console.log("ok gdname");
