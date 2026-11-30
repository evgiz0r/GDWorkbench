// node tools/coincount.js [level.gdlvl ...] [--fix]   -- does GD know a level's user coins?
//
// Evgeni 2026-11-30 on HouseAdventure in GD: "i dont get the coin thingies, like they dont exist" -- the level complete
// screen showed no coins. Our 3 coins were real user coins (1329), but the record had no k64 (the coin count GD writes
// when its editor saves). tools/io.js writeGdlvl sets it on every write since, and install.js on every install.
//   COUNT  user coins in the level but the record's k64 is missing or says another number
// --fix rewrites the file with the count. check(file) -> {name, issues}; in tools/rules.js ("coin count").
// Not checked yet: that GD then counts them (needs a GD run: the complete screen, or the save's k61-k63 after a catch).
"use strict";
const fs = require("fs"), path = require("path"), io = require("./io.js");
function check(file) {
  const r = io.readGdlvl(file), n = io.coinCount(r.level), k = io.GD.getField(r.rec, "k64"), have = k == null ? 0 : +k;
  const issues = n !== have ? [`COUNT: ${n} user coin(s) in the level, the record says ${k == null ? "nothing (no k64)" : have}: GD shows ${have} on the complete screen`] : [];
  return { name: r.name, issues, n, have, r };
}
module.exports = { check };
if (require.main === module) {
  const fix = process.argv.includes("--fix");
  let files = process.argv.slice(2).filter(a => a.endsWith(".gdlvl"));
  if (!files.length) files = fs.readdirSync(path.join(__dirname, "..", "levels")).filter(f => f.endsWith(".gdlvl")).map(f => path.join(__dirname, "..", "levels", f));
  let bad = 0;
  for (const f of files) { const c = check(f); if (!c.issues.length) { if (c.n) console.log(`${c.name}: ${c.n} coin(s), k64 ok`); continue; }
    bad++; console.log(`${c.name}: ${c.issues[0]}`);
    if (fix) { io.writeGdlvl(f, c.r.rec, c.r.level); console.log(`   fixed: k64 = ${c.n}`); } }
  process.exit(bad && !fix ? 2 : 0);
}
