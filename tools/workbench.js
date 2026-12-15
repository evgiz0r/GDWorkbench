// node tools/workbench.js build [--out <dir>] | put <level.gdlvl> --session <s> [--note ..] [--route r.json] | migrate | song <id> <file.mp3> | songs | ls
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
// songs    -> every level's song: here or MISSING (and workbench/songs/wanted.json, what a put asked for)
// ls       -> what the page will list
// Every put carries its song (Evgeni 2026-12-15: "I need the songs of the levels we are creating in the viewer"): putRow copies
// the song in from local/songs or GD's own folder when this machine has it, else lists it in songs/wanted.json and says how
// to get it (WORKBENCH.md "Songs": the cloud can't reach Newgrounds; a thread linked to his PC / laptop stages it).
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
  try { const id = row && row.song && row.song.id; if (id) { const r = ensureSong(id, clean(base)); if (r.missing) console.log(r.missing); } } catch (e) {}
  return f;
}
// the song file in the workbench, or where it can come from on this machine
const songIn = (d, id) => ["mp3", "ogg"].map(x => path.join(d, `${id}.${x}`)).find(f => fs.existsSync(f)) || null;
function songSources() { const out = [path.join(ROOT, "local", "songs")]; try { out.push(require("./gdpaths.js").SAVE); } catch (e) {} return out.filter(Boolean); }
function ensureSong(id, base) {
  const dir = DIR(); if (!dir || !id) return {}; const sd = path.join(dir, "songs");
  if (songIn(sd, id)) return { have: true };
  for (const src of songSources()) { const f = songIn(src, id); if (f) { fs.mkdirSync(sd, { recursive: true }); fs.copyFileSync(f, path.join(sd, path.basename(f))); return { copied: f }; } }
  const wf = path.join(sd, "wanted.json"); let w = {}; try { w = JSON.parse(fs.readFileSync(wf, "utf8")); } catch (e) {}
  const e = w[id] || (w[id] = { levels: [], asked: new Date().toISOString() }); if (base && !e.levels.includes(base)) e.levels.push(base);
  fs.mkdirSync(sd, { recursive: true }); fs.writeFileSync(wf, JSON.stringify(w, null, 1));
  return { missing: `workbench: song ${id} is not in the viewer yet (listed in songs/wanted.json): get it on the PC / laptop (WORKBENCH.md "Songs")` };
}
// every level's newest version and its song
function songTable() {
  const dir = DIR(), out = []; if (!dir) return out; const sd = path.join(dir, "songs");
  for (const b of fs.readdirSync(path.join(dir, "levels"))) {
    const vs = fs.readdirSync(path.join(dir, "levels", b)).filter(f => f.endsWith(".json.gz")).sort(); if (!vs.length) continue;
    let s = {}; try { s = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(dir, "levels", b, vs[vs.length - 1])))).song || {}; } catch (e) {}
    out.push({ level: b, id: s.id || null, offset: s.offset || 0, have: s.id ? !!songIn(sd, s.id) : null }); }
  return out;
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
  } else if (a[0] === "songs") {
    for (const r of songTable()) console.log(r.level.padEnd(34), r.id ? `${r.id}`.padEnd(9) + (r.have ? "here" : "MISSING") : "no song set");
    const wf = path.join(DIR(), "songs", "wanted.json"); if (fs.existsSync(wf)) console.log("wanted.json:", fs.readFileSync(wf, "utf8"));
  } else if (a[0] === "ls") {
    const dir = DIR(); for (const b of fs.readdirSync(path.join(dir, "levels"))) console.log(b, fs.readdirSync(path.join(dir, "levels", b)).join("  "));
  } else console.log(fs.readFileSync(__filename, "utf8").split("\n").slice(0, 16).join("\n"));
}
module.exports = { putRow, build, stampOf, DIR, ensureSong, songTable };
