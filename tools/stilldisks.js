#!/usr/bin/env node
// tools/stilldisks.js -- disks GD pulses with the music in a built level, and the swap that stills them (coordinator 2026-12-13,
// from the pulse lab: GD scales 497 / 236 / 50 / 148 / 405 with the music by itself; Evgeni dislikes level-wide scale pulsing).
//
//   node tools/stilldisks.js <level.gdlvl> ... [--fix]
//
// Prints per level how many of each pulsing id it has. --fix rewrites the level through tools/io.js writeGdlvl, which swaps
// every 497 for the still disk 1764 at 6.25x (io.js stillDisks); 236 / 50 / 148 / 405 have no still twin yet and are only
// counted. Check after with tools/playsame.js (no gameplay object changes) and tools/lookdiff.js (the same picture).
"use strict";
const IO = require("./io.js");
const PULSING = [497, 236, 50, 148, 405];

function count(level) { const c = {}; for (const o of level.objects) if (PULSING.includes(o.id)) c[o.id] = (c[o.id] || 0) + 1; return c; }

if (require.main === module) {
  const a = process.argv.slice(2), fix = a.includes("--fix"), files = a.filter(s => !s.startsWith("--"));
  if (!files.length) { console.log("usage: node tools/stilldisks.js <level.gdlvl> ... [--fix]"); process.exit(2); }
  for (const f of files) {
    const R = IO.readGdlvl(f), before = count(R.level);
    if (fix && before[497]) { IO.writeGdlvl(f, R.rec, R.level); }
    const after = fix ? count(IO.readGdlvl(f).level) : before;
    console.log(`${f}: ${JSON.stringify(before)}${fix ? " -> " + JSON.stringify(after) : ""}`);
  }
}
module.exports = { count, PULSING };
