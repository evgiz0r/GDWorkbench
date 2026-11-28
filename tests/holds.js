// node tests/holds.js -- tools/holds.js / lib/difficulty.js holdableOf: a hold through a staircase is found, quickly
"use strict";
const assert = require("assert"), fs = require("fs"), path = require("path"), vm = require("vm");
const R = path.join(__dirname, ".."), { readGdlvl } = require("../tools/io.js"), { holds } = require("../tools/holds.js");
const ctx = { window: {} }; vm.runInNewContext(fs.readFileSync(path.join(R, "viewer", "levels.js"), "utf8"), ctx);
const e = ctx.window.GD_LEVELS.find(e => /gdlm_44_hellgate\.gdlvl$/.test(e.file));
if (!e || !e.solution || !e.solution.events) { console.log("skip: no saved GDLM 44 route"); process.exit(0); }
const t0 = Date.now(), q = holds(readGdlvl(path.join(R, e.file)).level, e.solution.events);
assert(q.cube > 0 && q.held > 0 && q.held < q.cube, `holds: ${q.held} of ${q.cube}`);
assert(q.runs.every(([a, b, n]) => b > a && n >= 1));
assert(Date.now() - t0 < 30000, "holds took " + (Date.now() - t0) + " ms");
console.log(`ok (${q.held} of ${q.cube} cube taps held through, ${Date.now() - t0} ms)`);
