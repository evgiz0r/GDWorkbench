// node tools/workbench.js build [--out <dir>] | put <level.gdlvl> --session <s> [--note ..] [--route r.json] | migrate | song <id> <file.mp3> | ls
// The workbench viewer (WORKBENCH.md; Evgeni 2026-12-14: "should be easy to zoom move see mark. should be easily updated from
// anywhere i look and any thread working"): ONE private page with no level baked in. It lists the project's files and opens a
// level only when he picks it, so a new build shows up with no republish:
//   /mnt/project-files/workbench/levels/<base>/<YYYYMMDDTHHMMSS>__<session>.json.gz  one version of a level (gzipped JSON row:
//       name, session, level (the level string), song {id, offset}, note, version, made, solution {events})
//   /mnt/project-files/workbench/songs/<id>.mp3   the song, staged from the PC (never in git)
//   the page's db collection "marks"               his marks: {level, ver, x, y, t, text, at, state}
// build    -> <out>/index.html (default local/workbench/): tools/workbench_page.html with the libs inlined (~0.8 MB); publish it
//             with publish_files to the page `link:workbench` (only when the page's code changed: levels never need it)
// put      -> a level straight into the folder (tools/wip.js put does this by itself; this is for a level outside wip)
// migrate  -> the rows the retired phone viewer read (/mnt/project-files/viewer_live/*.json.gz) as workbench versions
// song     -> a song file into workbench/songs/<id>.<ext>
// ls       -> what the page will list
"use strict";
const fs = require("fs"), path = require("path"), zlib = require("zlib");
const ROOT = path.join(__dirname, "..");
const DIR = () => process.env.GDLM_WORKBENCH_DIR || (process.env.GDLM_WIP_DIR ? "" : fs.existsSync("/mnt/project-files") ? "/mnt/project-files/workbench" : "");
const LIBS = ["gd.js", "objects_extra.js", "objects_gd22.js", "objects.js", "dual.js", "physics.js", "look.js", "camera.js", "vfx.js", "scene.js"];

const stampOf = iso => new Date(iso || Date.now()).toISOString().replace(/[-:]/g, "").replace(/\.\d+Z$/, "");
const clean = s => String(s).replace(/\.gdlvl$/, "").replace(/[^A-Za-z0-9_\-.]/g, "_");
// one version of a level into the folder (the same made time = the same file: the background solve fills in its route)
function putRow(row, base, session) {
  const dir = DIR(); if (!dir) return null;
  const d = path.join(dir, "levels", clean(base)); fs.mkdirSync(d, { recursive: true });
  const f = path.join(d, `${stampOf(row.made || row.updated)}__${clean(session)}.json.gz`);
  fs.writeFileSync(f + ".tmp", zlib.gzipSync(typeof row === "string" ? row : JSON.stringify(row))); fs.renameSync(f + ".tmp", f);
  return f;
}
function build(out) {
  let html = fs.readFileSync(path.join(ROOT, "tools", "workbench_page.html"), "utf8");
  const esc = s => s.replace(/<\/script/gi, "<\\/script");
  const libs = LIBS.map(f => `<script>/* lib/${f} */\n${esc(fs.readFileSync(path.join(ROOT, "lib", f), "utf8"))}\n</script>`).join("\n")
    + `\n<script>/* viewer/song_grids.js */\n${esc(fs.readFileSync(path.join(ROOT, "viewer", "song_grids.js"), "utf8"))}\n</script>`;
  html = html.replace("<!--LIBS-->", () => libs);
  fs.mkdirSync(out, { recursive: true }); fs.writeFileSync(path.join(out, "index.html"), html);
  return path.join(out, "index.html");
}
if (require.main === module) {
  const a = process.argv.slice(2), opt = k => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : null; };
  if (a[0] === "build") { const f = build(path.resolve(opt("--out") || path.join(ROOT, "local", "workbench"))); console.log(`${f} (${(fs.statSync(f).size / 1e6).toFixed(2)} MB): publish it to link:workbench (WORKBENCH.md)`); }
  else if (a[0] === "put") {
    const { readGdlvl } = require("./io.js"), { songOf } = require("./index_levels.js"), L = readGdlvl(a[1]);
    const route = opt("--route") ? JSON.parse(fs.readFileSync(opt("--route"), "utf8")) : null, now = new Date().toISOString();
    const row = { name: L.name, session: opt("--session") || "manual", level: L.levelStr, song: songOf(L.rec, L.level.header), note: opt("--note") || "", made: now, updated: now,
      solution: route ? { ok: true, events: route.events || route } : undefined };
    console.log(putRow(row, path.basename(a[1]), row.session) || "no workbench folder here (cloud threads only, or GDLM_WORKBENCH_DIR)");
  } else if (a[0] === "migrate") {
    const src = opt("--from") || "/mnt/project-files/viewer_live"; let n = 0;
    for (const f of fs.readdirSync(src).filter(f => f.endsWith(".json.gz"))) {
      const row = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(src, f)))), [session, base] = f.replace(/\.json\.gz$/, "").split("__");
      if (!row.level) continue; console.log(putRow(row, base || f, row.session || session)); n++; }
    console.log(n + " rows");
  } else if (a[0] === "song") {
    const dir = DIR(); if (!dir) throw new Error("no workbench folder");
    fs.mkdirSync(path.join(dir, "songs"), { recursive: true }); const to = path.join(dir, "songs", a[1] + path.extname(a[2]));
    fs.copyFileSync(a[2], to); console.log(to);
  } else if (a[0] === "ls") {
    const dir = DIR(); for (const b of fs.readdirSync(path.join(dir, "levels"))) console.log(b, fs.readdirSync(path.join(dir, "levels", b)).join("  "));
  } else console.log(fs.readFileSync(__filename, "utf8").split("\n").slice(0, 16).join("\n"));
}
module.exports = { putRow, build, stampOf, DIR };
