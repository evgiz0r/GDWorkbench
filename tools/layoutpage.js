// node tools/layoutpage.js <level.gdlvl | level.json | -> ... [--out dir] [--key name] [--title T] [--url <artifact url>]
//   -- a page of layouts in THE shared layout player (lib/layoutplayer.js, LAYOUTPLAYER.md). Use it instead of making a new
//   layout UI (Evgeni 2026-12-03: "we have layouts everywhere and we invent some new ui all the time").
// Each input is a .gdlvl (its presses: <level>.planned.json beside it / levels/<slug>.planned.json, else the saved route in
// the solutions cache, else none: the page plays it as a ghost through every unsolved spot), a JSON {name, level, events}
// or a list of them, or {name, ask: "..."} for a layout not built yet (the page shows 🔨 ask Claude to build it).
// Out: <dir>/index.html + lib/*.js + layouts.js + publish.json (the Artifact call: file_path, root, files, capabilities).
// Marks go to db collection "marks" (the viewer's fields, view: "layout"), notes to "layoutnotes", kept edits to "layouts", edits in progress to "lpwork" (restored on every load).
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..");
// the page's library, in load order: the physics and the player, nothing else (the viewer is ~40 files; this is 7)
const LIBS = ["gd.js", "objects_extra.js", "objects_gd22.js", "objects.js", "dual.js", "physics.js", "look.js", "layoutplayer.js"];

function eventsFor(name, file, levelStr) {
  try { const pe = require("./planned.js").plannedEvents(name, file); if (pe) return pe; } catch (e) {}
  try { const S = require("./solutions.js"), c = S.get(levelStr, true); if (c && c.events) return c.events; } catch (e) {}
  return [];
}
// one input -> page entries
function entriesOf(arg) {
  const f = path.resolve(arg);
  if (/\.gdlvl$/i.test(f)) { const { readGdlvl } = require("./io.js"), r = readGdlvl(f), L = r.level !== undefined ? r : null;
    const name = (L && L.name) || r.name || path.basename(f, ".gdlvl"), levelStr = (L && L.levelStr) || r.levelStr;
    return [{ name, file: path.relative(ROOT, f).replace(/\\/g, "/"), level: levelStr, events: eventsFor(name, f, levelStr) }]; }
  const j = JSON.parse(fs.readFileSync(f, "utf8"));
  return [].concat(j).map(e => ({ name: e.name || path.basename(f, ".json"), file: e.file || "", level: e.level || undefined, events: e.events || [], ask: e.ask || undefined, note: e.note || undefined }));
}
function build(entries, o = {}) {
  const out = o.out || path.join(ROOT, "local", "layoutpage", o.key || "page"); fs.mkdirSync(path.join(out, "lib"), { recursive: true });
  const files = {};
  for (const f of LIBS) { fs.copyFileSync(path.join(ROOT, "lib", f), path.join(out, "lib", f)); files["lib/" + f] = "lib/" + f; }
  fs.writeFileSync(path.join(out, "layouts.js"), "// built by tools/layoutpage.js -- do not edit\nwindow.LP_KEY = " + JSON.stringify(o.key || "layouts") + ";\nwindow.LP_LAYOUTS = " + JSON.stringify(entries).replace(/</g, "\\u003c") + ";\n");
  files["layouts.js"] = "layouts.js";
  let page = fs.readFileSync(path.join(__dirname, "layoutpage_page.html"), "utf8");
  const libs = LIBS.map(f => `<script src="lib/${f}"></script>`).join("\n") + `\n<script src="layouts.js"></script>`;
  page = page.replace("<!--LP-LIBS-->", libs).replace(/<title>[^<]*<\/title>/, `<title>${(o.title || "Layouts").replace(/[<&]/g, "")}</title>`)
    .replace(/(<title>[^<]*<\/title>)/, (m) => m + `\n<meta name="viewport" content="width=device-width, initial-scale=1">\n<meta name="claude:search" content="${String(o.search || "A layout player for Geometry Dash style level layouts: pick a layout, play it with its planned presses, see its path, pin marks and edit it on a grid.").replace(/[<&"]/g, "")}">`)
    .replace('<h1 class="title">Layouts</h1>', `<h1 class="title">${(o.title || "Layouts").replace(/[<&]/g, "")}</h1>`);
  if (o.extra) page += "\n" + o.extra;   // a page's own band (tools/layoutvideo.js: 🎬 game-look video), after the player is up
  page += "\n" + fs.readFileSync(path.join(__dirname, "snippets", "refresh.html"), "utf8");
  fs.writeFileSync(path.join(out, "index.html"), page);
  const pub = { file_path: path.join(out, "index.html"), root: out, files, capabilities: o.capabilities || { db: {}, comments: {} },
    description: o.description || `Layouts in the shared layout player: ${entries.map(e => e.name).slice(0, 4).join(", ")}${entries.length > 4 ? " ..." : ""}` };
  if (o.url) pub.url = o.url;
  fs.writeFileSync(path.join(out, "publish.json"), JSON.stringify(pub, null, 1));
  return { out, pub, entries };
}
module.exports = { build, entriesOf, eventsFor, LIBS };

if (require.main === module) {
  const a = process.argv.slice(2), opt = k => { const i = a.indexOf(k); if (i < 0) return null; const v = a[i + 1]; a.splice(i, 2); return v; };
  const out = opt("--out"), key = opt("--key"), title = opt("--title"), url = opt("--url");
  if (!a.length) { console.log("usage: node tools/layoutpage.js <level.gdlvl | layouts.json> ... [--out dir] [--key name] [--title T] [--url U]"); process.exit(1); }
  const entries = [].concat(...a.map(entriesOf)), r = build(entries, { out: out && path.resolve(out), key: key || undefined, title, url });
  for (const e of entries) console.log(`  ${e.name}: ${e.level ? (e.events.filter(q => q.type === "press" || typeof q === "number").length + " presses") : "not built (ask)"}`);
  console.log(`${r.out}: ${entries.length} layout(s)\npublish: ${path.join(r.out, "publish.json")} (Artifact publish with its file_path, root, files, capabilities${url ? ", url" : ""})`);
}
