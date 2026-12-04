// node tools/layoutvideo.js page [<level.gdlvl | layouts.json> ...] [--out dir] [--url <artifact url>]
// node tools/layoutvideo.js pull <videoasks dump.json> [--id <doc id>]     -- asks -> local/layoutvideo/<id>.json (the level + presses)
// node tools/layoutvideo.js render <id | ask.json> [--to s] [--size 1280x720] -- the game-look mp4 (tools/video.js), local/layoutvideo/<id>.mp4
// node tools/layoutvideo.js row <id> <asset url> [secs]                    -- the db "videos" doc to write back (ArtifactData set)
//   -- LAYOUT -> VIDEO. Evgeni 2026-12-04: "a thread with similar layout -> video" ... "i want how it looks in the game basically",
//   "what i see in the game thats the video". The page is THE layout player (tools/layoutpage.js, LAYOUTPLAYER.md) with one band
//   of its own (tools/layoutvideo_band.html): 🎬 make the video sends the layout as it is now, with its presses, to db "videoasks"
//   and tells Claude. Claude pulls the ask, renders it ON THE PC (GD's own art lives there; cloud renders hang: CLAUDE.md table)
//   with tools/video.js, uploads the mp4 to the page's asset store (it has GD's art: this private page only, never git or public)
//   and writes a db "videos" doc {name, ask, url, secs, at}; the band shows it under the layout. Asks get state asked ->
//   rendering -> done | failed (ArtifactData update), so the band shows where each one is.
// Steps for a session on a 🎬 comment: ArtifactData list videoasks -> a file -> `pull` -> on the PC (Remote Control, or the PC
//   thread): `render <id>` -> stage the mp4 into the cloud -> Artifact publish {url, file_path: mp4, asset: true} -> `row` -> set.
"use strict";
const fs = require("fs"), path = require("path"), cp = require("child_process");
const ROOT = path.join(__dirname, ".."), DIR = path.join(ROOT, "local", "layoutvideo"), LP = require("./layoutpage.js");
const DEFAULT = [path.join(ROOT, "levels", "snow_games_sketch.kept.json")];
const a = process.argv.slice(2), opt = k => { const i = a.indexOf(k); if (i < 0) return null; const v = a[i + 1]; a.splice(i, 2); return v; };

function page(inputs, o = {}) {
  const entries = [].concat(...(inputs.length ? inputs : DEFAULT).map(LP.entriesOf));
  const extra = fs.readFileSync(path.join(__dirname, "layoutvideo_band.html"), "utf8");
  return LP.build(entries, { out: o.out || path.join(ROOT, "local", "layoutvideo", "page"), key: "layoutvideo", title: "Layout → video", url: o.url, extra,
    capabilities: { db: {}, comments: {}, assets: {} },
    description: "Edit a layout, press 🎬, get a video of it as Geometry Dash draws it (rendered on the PC)." });
}
// a videoasks doc -> the video.js input ({name, level, solution: {events}}: shoot.js levelOf reads it)
function pull(dump, want) {
  let rows = JSON.parse(fs.readFileSync(dump, "utf8")); rows = rows.documents || rows.docs || rows;
  rows = [].concat(rows).map(r => Object.assign({ id: r.id || r.doc_id }, r.data || r)).filter(r => r.level && (!want || r.id === want) && r.state !== "done");
  fs.mkdirSync(DIR, { recursive: true });
  return rows.map(r => { const f = path.join(DIR, r.id + ".json");
    fs.writeFileSync(f, JSON.stringify({ name: r.name, id: r.id, level: r.level, solution: { ok: !!r.ok, events: r.events || [] } }));
    return { id: r.id, file: f, name: r.name, presses: (r.events || []).filter(e => e.type === "press").length, ok: !!r.ok }; });
}
function render(idOrFile, o = {}) {
  const f = /\.json$/.test(idOrFile) ? path.resolve(idOrFile) : path.join(DIR, idOrFile + ".json"), id = path.basename(f, ".json");
  const out = path.join(DIR, id + ".mp4"), args = [path.join(__dirname, "video.js"), f, "--out", out, "--max-mb", "19", "--size", o.size || "1280x720"];
  if (o.to) args.push("--to", String(o.to));
  const r = cp.spawnSync(process.execPath, args, { stdio: "inherit", windowsHide: true });
  if (r.status !== 0) throw new Error("video.js failed (" + r.status + ")");
  return out;
}
function row(id, url, secs) {
  let name = id; try { name = JSON.parse(fs.readFileSync(path.join(DIR, id + ".json"), "utf8")).name || id; } catch (e) {}
  return { name, ask: id, url, secs: secs ? +secs : undefined, at: new Date().toISOString() };
}
module.exports = { page, pull, render, row };

if (require.main === module) {
  const cmd = a.shift();
  if (cmd === "page") { const out = opt("--out"), url = opt("--url"), r = page(a, { out: out && path.resolve(out), url });
    console.log(`${r.out}: ${r.entries.length} layout(s)\npublish: ${path.join(r.out, "publish.json")}`); }
  else if (cmd === "pull") { const id = opt("--id"), rs = pull(a[0], id);
    for (const r of rs) console.log(`${r.id}: ${r.name}, ${r.presses} presses${r.ok ? "" : " (path not solved to the end)"} -> ${path.relative(ROOT, r.file)}\n  render on the PC: node tools/layoutvideo.js render ${r.id}`);
    if (!rs.length) console.log("no open asks"); }
  else if (cmd === "render") { const to = opt("--to"), size = opt("--size"); console.log(render(a[0], { to, size })); }
  else if (cmd === "row") console.log(JSON.stringify(row(a[0], a[1], a[2])));
  else { console.log(fs.readFileSync(__filename, "utf8").split("\n").filter(l => l.startsWith("//")).join("\n")); process.exit(1); }
}
