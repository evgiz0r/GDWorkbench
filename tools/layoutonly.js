#!/usr/bin/env node
// node tools/layoutonly.js <spec.json> [--out x.gdlvl]   -- a built spec's play with its route, without the drawing, in minutes
//
// typebuild without --run stops at the spec; make.js then solves AND dresses AND measures the windows (~50 min for the 3:51 Hellgate).
// To play, check and hand polish a layout only its blocks and a route are needed: this builds the play, replays the spec's seedPresses
// and searches only where they die (tools/seedsolve.js), and writes the level file + its .route.json where handpolish.js and the
// checks look for them. Then: beatmarks / playnotes / needs on it, handpolish.js, and `make.js <spec> --look` for the drawing.
// Default out: levels/gdlm_<spec's base>.gdlvl. Exit 1 when no route clears (the route so far is written to <out>.partial.json).
"use strict";
if (require.main === module) require("./heavy.js").claim();
const fs = require("fs"), path = require("path"), io = require("./io.js"), { GD } = io, M = require("./make.js"), HP = require("./handpolish.js");
function layoutOnly(specFile, out) {
  const spec = JSON.parse(fs.readFileSync(specFile, "utf8")), base = path.basename(specFile).replace(/\.json$/, "");
  out = out || path.join("levels", `gdlm_${base}.gdlvl`); const log = console.log; console.log = () => {};
  let b; try { b = M.build(spec, specFile); } finally { console.log = log; }
  const objs = HP.playOf(b.level), w = GD.makeWorld(objs, b.level.header), t = Date.now();
  const r = require("./seedsolve.js").solveSeeded(w, spec.seedPresses || [], { verbose: true }), rf = out.replace(/\.gdlvl$/, ".route.json");
  const rec = b.rec || (fs.existsSync(out) ? io.readGdlvl(out).rec : null); if (rec) io.writeGdlvl(out, rec, b.level);
  if (r.events) fs.writeFileSync(r.ok ? rf : out.replace(/\.gdlvl$/, ".partial.json"), JSON.stringify({ events: r.events }));
  console.log(`${base}: ${r.ok ? "clears" : "NO ROUTE (" + (r.why || "see above") + ")"}, ${HP.pressesOf(r.events || []).length} presses, ${r.repairs} repairs, ${objs.length} play objects, ${((Date.now() - t) / 1000).toFixed(0)} s -> ${out}${rec ? "" : " (no record: level not written)"}`);
  return r;
}
module.exports = { layoutOnly };
if (require.main === module) { const a = process.argv.slice(2), i = a.indexOf("--out"); if (!a[0]) { console.log("node tools/layoutonly.js <spec.json> [--out x.gdlvl]"); process.exit(1); } process.exit(layoutOnly(a[0], i >= 0 ? a[i + 1] : null).ok ? 0 : 1); }
