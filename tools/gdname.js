// node tools/gdname.js [level.gdlvl ...] [--fix]
//   A level's name in GD (record key k2) may hold only letters, digits and spaces: GD's own name box lets nothing else be
//   typed, and the server refuses an upload whose name has anything else ("Upload Failed. Please try again later.").
//   Found 2026-12-01: all five "-GDWB" release levels failed to upload; "BoringAuto GDWB" (a space for the dash) uploaded at
//   once (ID 153319802). Every test that had uploaded was named "GDLM ..." with no dash. PUBLISH.md "Names".
//   clean(name): every other character becomes a space, runs of spaces one, trimmed.
//   tools/io.js writeGdlvl and tools/install.js apply it, so no level is written or installed with a bad name.
//   CLI: lists each file's name and the clean one; --fix rewrites k2 in place. Test: node tests/gdname.js.
"use strict";
function clean(name) {
  return String(name == null ? "" : name).replace(/[^A-Za-z0-9 ]+/g, " ").replace(/ {2,}/g, " ").trim();
}
const ok = name => clean(name) === String(name);
module.exports = { clean, ok };

if (require.main === module) {
  const fs = require("fs"), { unpack, pack, GD } = require("./io.js");
  const args = process.argv.slice(2), fix = args.includes("--fix");
  let bad = 0;
  for (const f of args.filter(a => !a.startsWith("--"))) {
    const rec = GD.parseRecord(unpack(fs.readFileSync(f, "utf8"))), name = GD.getField(rec, "k2");
    if (ok(name)) { console.log(`ok   ${f}: "${name}"`); continue; }
    bad++; console.log(`BAD  ${f}: "${name}" -> "${clean(name)}"`);
    if (fix) { GD.setField(rec, "k2", "s", clean(name)); fs.writeFileSync(f, pack(GD.serializeRecord(rec))); console.log("     fixed"); }
  }
  if (bad && !fix) process.exit(1);
}
