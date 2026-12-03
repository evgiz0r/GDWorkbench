// node tools/snoweditor.js [--level <file.gdlvl | edit.json>] [--out dir] [--url <artifact url>]
//   -- THE SNOW GAMES EDITOR: one page, one level. The 3D view of the Snow Games sketch on top (lib/snow3d.js), the shared
//   layout player under it (lib/layoutplayer.js, LAYOUTPLAYER.md) as the editor; every edit, play or scroll redraws the 3D view.
//   Evgeni 2026-12-03: "we open a new view for the 3d sketch, with a proper layout editor together with the 3d view on top of it"
//   (after "the viewer sux always switches levels and if i click on edit by mistake its just a mess and jumps").
// No level picker, no level switching. On load the page opens the NEWEST doc of db collection "layouts" (his 💾 kept edits),
// else the level bundled here (default: his kept edit from 2026-12-03, else levels/snow_games_sketch.gdlvl). 💾 keep always
// writes a NEW doc (never overwrites one); an edit not kept yet comes back by itself (the player's work in progress, db lpwork).
// Out: <dir>/index.html + lib/*.js + snow.js + publish.json (the Artifact call). DEPTH3D.md "The Snow Games editor".
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, ".."), LP = require("./layoutpage.js");
const LIBS = LP.LIBS.concat(["snow3d.js"]);
const NAME = "GDLM Snow Games sketch", BASE = path.join(ROOT, "levels", "snow_games_sketch.gdlvl");
// his newest kept edit (db "layouts" doc GDLM_Snow_Games_sketch-edit-mx83kwcl, 2026-12-03): the ball hike he drew
const KEPT = path.join(ROOT, "levels", "snow_games_sketch.kept.json");

function entry(arg) {
  if (!arg && fs.existsSync(KEPT)) arg = KEPT;
  if (arg && /\.json$/i.test(arg)) { const j = JSON.parse(fs.readFileSync(arg, "utf8"));
    return { name: j.name || NAME, file: j.file || "levels/snow_games_sketch.gdlvl", level: j.level, events: j.events || LP.eventsFor(NAME, BASE, j.level), at: j.at || null }; }
  const e = LP.entriesOf(arg || BASE)[0]; return Object.assign(e, { name: NAME });
}
function build(e, o = {}) {
  const out = o.out || path.join(ROOT, "local", "snoweditor"); fs.mkdirSync(path.join(out, "lib"), { recursive: true });
  const files = {};
  for (const f of LIBS) { fs.copyFileSync(path.join(ROOT, "lib", f), path.join(out, "lib", f)); files["lib/" + f] = "lib/" + f; }
  fs.writeFileSync(path.join(out, "snow.js"), "// built by tools/snoweditor.js -- do not edit\nwindow.SNOW_ENTRY = " + JSON.stringify(e).replace(/</g, "\\u003c") + ";\n");
  files["snow.js"] = "snow.js";
  let page = fs.readFileSync(path.join(__dirname, "snoweditor_page.html"), "utf8");
  page = page.replace("<!--LP-LIBS-->", LIBS.map(f => `<script src="lib/${f}"></script>`).join("\n") + `\n<script src="snow.js"></script>`);
  page += "\n" + fs.readFileSync(path.join(__dirname, "snippets", "refresh.html"), "utf8");
  fs.writeFileSync(path.join(out, "index.html"), page);
  const pub = { file_path: path.join(out, "index.html"), root: out, files, capabilities: { db: {}, comments: {} },
    description: "The Snow Games sketch: the layout editor with its 3D view on top, one level, every edit shown in 3D at once." };
  if (o.url) pub.url = o.url;
  fs.writeFileSync(path.join(out, "publish.json"), JSON.stringify(pub, null, 1));
  return { out, pub };
}
module.exports = { build, entry, LIBS };

if (require.main === module) {
  const a = process.argv.slice(2), opt = k => { const i = a.indexOf(k); if (i < 0) return null; const v = a[i + 1]; a.splice(i, 2); return v; };
  const lv = opt("--level"), out = opt("--out"), url = opt("--url");
  const e = entry(lv && path.resolve(lv)), r = build(e, { out: out && path.resolve(out), url });
  console.log(`${e.name}: ${e.events.filter(q => q.type === "press" || typeof q === "number").length} presses bundled\n${r.out}\npublish: ${path.join(r.out, "publish.json")}`);
}
