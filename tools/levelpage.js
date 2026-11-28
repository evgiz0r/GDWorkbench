// node tools/levelpage.js <base> [--out dir] [--url <artifact url>]   -- the LEVEL-IN-PROGRESS page of one level (LEVELPAGE.md)
// Evgeni (2026-11-28): "in the process i dont play enough. or view. thats an issue as things are building in the background
// that i could theoryically view but they are not embedded enough in the process ... I think would be cool to have a 'level
// in progress' page. where its dedicated to that level" -- "would let me give more attention".
//
// The phone viewer (tools/web.js) built for this one level, with a panel on top (tools/levelpage_page.html): the build's stages
// with their state, every section with ▶ alone (its own level as generated and checked) / ▶ in level / 🎮 you play / a note,
// the judge with its notes as ⏱ jumps, this page's work (done / in progress / to do), 📨 send notes to Claude. Its levels:
//   - the whole level (progress.level, with its saved route from viewer/levels.js when pushed),
//   - the build's stage levels (layout / deco / final, tools/stages.js files make.js writes before it solves),
//   - each section's own level (typebuild writes them into the progress file as each one is checked),
//   - a section with a "file" (another level: Hellgate's gameplay / auto / ending parts) opens that level.
// Data: local/levelpage/<base>/progress.json (tools/progress.js). Out: local/levelpage/<base>/page/ (index.html, levels.js,
// data.json, the viewer's files) and publish.json with the Artifact call (db, comments, downloads). Republish = a reload of
// open views (the page keeps its place); between republishes push live rows: node tools/progress.js rows <base>.
// Links: <page url>#s3 opens section 3; #<level base>--t20 the whole level at 20 s (the viewer's short link form).
"use strict";
const fs = require("fs"), path = require("path"), { spawnSync } = require("child_process");
const ROOT = path.join(__dirname, ".."), PG = require("./progress.js");

function viewerEntries() { try { global.window = global.window || {}; delete require.cache[require.resolve("../viewer/levels.js")]; require("../viewer/levels.js"); return window.GD_LEVELS || []; } catch (e) { return []; } }
function gdlvlEntry(file, name, extra) {
  const { readGdlvl } = require("./io.js"), abs = path.isAbsolute(file) ? file : path.join(ROOT, file);
  if (!fs.existsSync(abs)) return null;
  const L = readGdlvl(abs), e = Object.assign({ name: name || L.name, file, level: L.levelStr }, extra || {});
  // not pushed yet (a stitched level, a part): its saved route and its song from the level itself, so it plays at once
  // (Hellgate's full level showed up with no route and no song, 2026-11-28)
  if (!e.solution) { const sol = require("./solutions.js").get(L.levelStr, true); if (sol && sol.ok) e.solution = { ok: true, kind: sol.kind, events: sol.events }; }
  if (!e.song) { const id = +(((L.rec.fields || []).find(f => f.key === "k45") || {}).value || 0);
    const off = +((String(L.level.header).match(/(?:^|,)kA13,([-0-9.]+)/) || [])[1] || 0);
    if (id) e.song = { url: "/song/custom/" + id + ".mp3", id, offset: off }; }
  return e;
}
// the song as the viewer wants it: from the pushed level's entry, else from the spec / progress
function songInfo(p, pushed) { if (pushed && pushed.song) return pushed.song; const s = p.song; if (!s || !s.id) return null;
  return { url: "/song/custom/" + s.id + ".mp3", id: s.id, offset: s.from || 0 }; }

function build(base, o = {}) {
  const p = PG.read(base); if (!p) throw new Error("no progress for " + base + " (node tools/progress.js from-level <level> --spec <spec>, or a typebuild run)");
  const out = o.out || path.join(path.dirname(PG.fileOf(base)), "page");
  const w = spawnSync(process.execPath, [path.join(__dirname, "web.js"), "--out", out], { cwd: ROOT, encoding: "utf8", windowsHide: true });
  if (w.status !== 0) throw new Error("web.js failed: " + (w.stderr || w.stdout));
  const all = viewerEntries(), byFile = f => all.find(l => l.file === f);
  const pushed = p.level ? byFile(p.level) : null, entries = [];
  const song = songInfo(p, pushed);
  if (p.level) { const e = pushed ? Object.assign({}, pushed) : gdlvlEntry(p.level, null, song ? { song } : {}); if (e) entries.push(e); }
  // stage levels (make.js writes layout + deco before it solves: viewable for the whole solve)
  for (const [name, st] of Object.entries(p.stages || {})) {
    if (!st.file || name === "final" && pushed) continue;
    let sol = null; try { const idx = JSON.parse(fs.readFileSync(path.join(ROOT, path.dirname(st.file), "index.json"), "utf8")); const s2 = (idx.stages || []).find(x => x.stage === name); if (s2 && s2.data && s2.data.events) sol = { ok: true, events: s2.data.events }; } catch (e) {}
    // the level's human route where it clears this stage too (deco / path stages share the final gameplay): the builder's
    // raw plan can hold taps no person presses (Evgeni 2026-11-28 on the deco stage's UFO: 3 taps 33 ms apart)
    if (pushed && pushed.solution && pushed.solution.ok && pushed.solution.events) try {
      const { GD, readGdlvl } = require("./io.js"), L = readGdlvl(path.join(ROOT, st.file)), w = GD.makeWorld(L.level.objects, L.level.header), r = GD.run(w, pushed.solution.events);
      if (!r.dead && r.path[r.path.length - 1].done) sol = pushed.solution; } catch (e) {}
    const e = gdlvlEntry(st.file, `${p.name} (${name} stage)`, { song, solution: sol || { ok: false, events: [], why: "the " + name + " stage: no route yet (the solve runs after it)", pending: true } });
    if (e) { e.file = "lp/stage_" + name + ".gdlvl"; entries.push(e); }
  }
  // each section: its own level as checked, else a level file of its own (parts), else only its spot in the whole level
  const short = String(p.name).replace(/^GDLM\s*/, "");
  for (const s of p.sections || []) {
    if (s.level) { const so = song && s.t0 != null ? Object.assign({}, song, { offset: +((song.offset || 0) + s.t0 - (s.lead || 0)).toFixed(3) }) : song;
      if (so && so.grid) so.grid = Object.assign({}, so.grid, { t0: (so.grid.t0 || 0) - (s.t0 || 0) + (s.lead || 0) });
      entries.push({ name: `${short} · s${s.i} ${s.mode || ""}${s.type ? " (" + s.type + ")" : ""}`, file: "lp/s" + s.i + ".gdlvl", level: s.level, song: so, made: s.at,
        solution: s.solution && s.solution.events ? s.solution : { ok: false, events: [], why: "no route saved", pending: true } }); }
    else if (s.file && !entries.some(e => e.file === s.file)) { const pe = byFile(s.file), e = pe ? Object.assign({}, pe) : gdlvlEntry(s.file, null);   // its own GDLM name: the picker groups it with the level
      // an auto part with no saved route plays its no-press route (else the viewer showed only a ghost camera)
      if (e && !(e.solution && e.solution.events)) try { const ev = require("./planned.js").plannedEvents(e.name, path.join(ROOT, s.file)); if (ev && !ev.length) e.solution = { ok: true, events: [], kind: "auto", fromPlan: true }; } catch (err) {}
      if (e) entries.push(e); }
  }
  fs.writeFileSync(path.join(out, "levels.js"), "// built by tools/levelpage.js for " + base + " -- do not edit\nwindow.GD_LEVELS = " + JSON.stringify(entries) + ";\n");
  const data = JSON.parse(JSON.stringify(p)); data.songInfo = song;
  for (const s of data.sections || []) { s.hasLevel = !!s.level; delete s.level; delete s.solution; }
  fs.writeFileSync(path.join(out, "data.json"), JSON.stringify(data));
  // the panel on top of the viewer, and the page's own title (2-4 words: the level's name)
  let html = fs.readFileSync(path.join(out, "index.html"), "utf8");
  const panel = fs.readFileSync(path.join(__dirname, "levelpage_page.html"), "utf8");
  if (!html.includes("<header>")) throw new Error("viewer changed: no <header> to put the panel before");
  const [top, rest] = panel.split(/<!--LP-SPLIT[^>]*-->/);
  if (!rest || !html.includes("\n<main>")) throw new Error("levelpage_page.html or the viewer changed: no split / <main>");
  html = html.replace("<header>", () => top + "\n<header>").replace("\n<main>", () => "\n" + rest + "\n<main>");
  const title = (short.replace(/^\d+\s+/, "").split(/\s+/).slice(0, 3).join(" ") + " in progress").replace(/^./, c => c.toUpperCase());
  html = html.replace(/<title>[^<]*<\/title>/, () => "<title>" + title.replace(/[<&]/g, "") + "</title>");
  fs.writeFileSync(path.join(out, "index.html"), html);
  const pub = JSON.parse(fs.readFileSync(path.join(out, "publish.json"), "utf8"));
  pub.files["data.json"] = "data.json";
  for (const f of Object.keys(pub.files)) if (/^maps\//.test(f) && !f.includes(base)) delete pub.files[f];   // only this level's map
  pub.description = `${p.name}: the level being built, stage by stage, every section playable as it lands.`;
  if (o.url) pub.url = o.url;
  fs.writeFileSync(path.join(out, "publish.json"), JSON.stringify(pub, null, 1));
  const kb = Math.round(fs.statSync(path.join(out, "levels.js")).size / 1024);
  return { out, entries: entries.length, kb, title, pub };
}
module.exports = { build };

if (require.main === module) {
  const a = process.argv.slice(2), opt = k => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : null; };
  if (!a[0] || a[0].startsWith("--")) { console.log(fs.readFileSync(__filename, "utf8").split("\n").filter(l => l.startsWith("//")).join("\n")); process.exit(1); }
  const base = path.basename(a[0]).replace(/\.gdlvl$/, "");
  let url = opt("--url"); const uf = path.join(path.dirname(PG.fileOf(base)), "url.txt");
  if (!url && fs.existsSync(uf)) url = fs.readFileSync(uf, "utf8").trim();
  if (opt("--url")) { fs.mkdirSync(path.dirname(uf), { recursive: true }); fs.writeFileSync(uf, url + "\n"); }
  const r = build(base, { out: opt("--out") ? path.resolve(opt("--out")) : null, url });
  console.log(`${r.out}: "${r.title}", ${r.entries} level(s) on the page, levels.js ${r.kb} KB\npublish: ${path.join(r.out, "publish.json")}${url ? "\npage: " + url : "  (first publish: then node tools/levelpage.js " + base + " --url <its url>)"}`);
}
