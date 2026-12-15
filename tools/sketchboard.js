// node tools/sketchboard.js build [--out <dir>]
// The sketch board (SKETCHBOARD.md; Evgeni 2026-12-14: "some kind of whiteboard where i can sketch a level again. drawing
// wise, no grid ... basic placement, some kind of way for me to mark the path, some kind of drawing/text ... turn it into a
// layout, below the whiteboard - on demand. everything collapsible"). ONE private page, a sibling of the workbench viewer:
//   tools/sketchboard_page.html with lib/ inlined -> <out>/index.html, published to `link:sketchboard` (only when its code
//   changes: sketches live in the page's db collection "sketches", one doc per sketch, so a republish never touches them).
// Sketches are lib/sketch.js sketches (+ the 〰 path pen, which lib/sketchfit.js pathPresses reads as jumps).
// A sketch into the workbench viewer: db_get the doc, save it as JSON, `node tools/sketch.js <file> --fit --wip <session>`.
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..");
const LIBS = ["gd.js", "objects_extra.js", "objects_gd22.js", "objects.js", "dual.js", "physics.js", "look.js", "camera.js", "vfx.js", "scene.js",
  "pixelart.js", "props.js", "sketch.js", "sketchink.js", "sketchread.js", "../tools/glyphs.js", "../tools/prisonkit.js", "sketchfit.js"];
function build(out) {
  let html = fs.readFileSync(path.join(ROOT, "tools", "sketchboard_page.html"), "utf8");
  const esc = s => s.replace(/<\/script/gi, "<\\/script");
  html = html.replace("<!--LIBS-->", () => LIBS.map(f => `<script>/* lib/${f} */\n${esc(fs.readFileSync(path.join(ROOT, "lib", f), "utf8"))}\n</script>`).join("\n"));
  fs.mkdirSync(out, { recursive: true }); fs.writeFileSync(path.join(out, "index.html"), html);
  return path.join(out, "index.html");
}
if (require.main === module) {
  const a = process.argv.slice(2), opt = k => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : null; };
  if (a[0] === "build") { const f = build(path.resolve(opt("--out") || path.join(ROOT, "local", "sketchboard"))); console.log(`${f} (${(fs.statSync(f).size / 1e6).toFixed(2)} MB): publish it to link:sketchboard (SKETCHBOARD.md)`); }
  else console.log(fs.readFileSync(__filename, "utf8").split("\n").slice(0, 10).join("\n"));
}
module.exports = { build, LIBS };
