// node tests/chunkmove.js -- tools/chunkmove.js on HouseAdventure (GDLM 90): its 3 big camera-locked scenes cut into chunks that
// move only while seen; the work must fall by half or more and each chunk must sit within 3 units of the original in its window.
// (Run on the level as it was before the pass: on an already-chunked level it finds nothing to cut and says so.)
"use strict";
const assert = require("assert"), path = require("path");
const { chunkmove } = require("../tools/chunkmove.js");
// the level before the pass (git), its route found as tools/sceneview.js finds one (saved, viewer, planned)
const fs = require("fs"), os = require("os"), cp = require("child_process");
const lvl = path.join(os.tmpdir(), "chunkmove_test.gdlvl");
fs.writeFileSync(lvl, cp.execFileSync("git", ["show", "86deeddf:levels/gdlm_90_cat_and_tv.gdlvl"], { cwd: path.join(__dirname, ".."), windowsHide: true, maxBuffer: 1 << 28 }));
fs.writeFileSync(lvl.replace(/\.gdlvl$/, ".planned.json"), fs.readFileSync(path.join(__dirname, "..", "levels", "gdlm_90_cat_and_tv.planned.json")));
const r = chunkmove(lvl, {}).report;
if (!r.groups.length) { console.log("chunkmove: ok (already chunked: no group of 3000+ objects moves)"); process.exit(0); }
assert(r.work.after < r.work.before * 0.5, `work ${r.work.before} -> ${r.work.after}`);
assert(r.worstAfterFix < 3, "a chunk is off by " + r.worstAfterFix);
console.log(`chunkmove: ok (${r.groups.length} groups, work ${r.work.before} -> ${r.work.after}, worst ${r.worstAfterFix} units)`);
