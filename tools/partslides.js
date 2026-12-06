// node tools/partslides.js <level base | local/parts/<base>> [--every 24]  -- lazy slides of each checked section part
//   Every section typebuild checked is handed over as a part (tools/parts.js: local/parts/<base>/sN.gdlvl, a level string, with its route). This runs
//   tools/slides.js on each part with that route, so a slide in the finished level (report.js) can be told apart: open in the part
//   too = the generator's piece slides as checked; only in the level = the level's piece is not the piece the check saw (g122).
"use strict";
if (require.main === module) require("./heavy.js").claim();
const fs = require("fs"), path = require("path"), { GD } = require("./io.js"), SL = require("./slides.js");
const a = process.argv.slice(2), arg = a.find(x => !x.startsWith("--")), every = a.includes("--every") ? +a[a.indexOf("--every") + 1] : 0;
if (!arg) { console.log(fs.readFileSync(__filename, "utf8").split("\n").filter(l => l.startsWith("//")).join("\n")); process.exit(1); }
const dir = fs.existsSync(arg) ? arg : path.join(__dirname, "..", "local", "parts", arg), idx = JSON.parse(fs.readFileSync(path.join(dir, "index.json"), "utf8"));
for (const [id, p] of Object.entries(idx.parts)) {
  if (!p.events || !p.events.length) { console.log(`${id} ${p.label}: no route`); continue; }
  const L = GD.parseLevel(fs.readFileSync(path.join(dir, p.file || id + ".gdlvl"), "utf8")), w = GD.makeWorld(L.objects, L.header), run = GD.run(w, p.events);
  if (run.dead || !run.done) { const e = run.path[run.path.length - 1]; console.log(`${id} ${p.label}: its route ${run.dead ? "dies" : "stops"} at block ${(GD.worldXY(e)[0] / 30).toFixed(1)} (no slide check)`); continue; }
  const ev = p.events.filter(e => (e.tick ?? e) < run.path.length - 1), s = SL.slides(GD, w, ev, run.path, every ? { every } : {});   // presses past the part's end left out
  console.log(`${id} ${p.label}: ${s.length ? s.map(q => `${q.mode} ${q.input} ${q.t0}-${q.t1} s skips ${q.skipped}`).join("; ") : "no slide"}`); }
