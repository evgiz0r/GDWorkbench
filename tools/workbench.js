// node tools/workbench.js build [--out <dir>] | put <level.gdlvl> --session <s> [--note ..] [--route r.json] | migrate | song <id> <file.mp3> | songs | ls
//      check <row.json.gz ...>   | engines [--dry] [--from <repo root> ...]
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
//             REFUSED (exit 2, nothing written) when its replay does not reach the level's end in the viewer's own code;
//             --ghost lets a level with no route in on purpose
// check    -> each row replayed as the page replays it: OK / DIES at t / NO ROUTE
// engines  -> rows with no engine (or that die under theirs) get the one they clear with: today's, a --from checkout's, or
//             the physics of the commits round the day they were made; a row that dies under all of them moves to workbench/held/
//             (--history <clone>: where the commits are, for a shallow checkout; --shard i/n; --level <base>; --dry: only say)
// migrate  -> the rows the retired phone viewer read (/mnt/project-files/viewer_live/*.json.gz) as workbench versions
// song     -> a song file into workbench/songs/<id>.<ext>
// songs    -> every level's song: here or MISSING (and workbench/songs/wanted.json, what a put asked for)
// ls       -> what the page will list
// Every put carries its song (Evgeni 2026-12-15: "I need the songs of the levels we are creating in the viewer"): putRow copies
// the song in from local/songs or GD's own folder when this machine has it, else lists it in songs/wanted.json and says how
// to get it (WORKBENCH.md "Songs": the cloud can't reach Newgrounds; a thread linked to his PC / laptop stages it).
// THE ENGINE (Evgeni 2026-12-23: "if you see it dies, just don't show me"): the page has lib/ inlined at its last publish, but
// levels are solved on the lib/ of the day (or of a branch), so a level that cleared here died there. So every row names the
// lib/ it was checked with: engines/<hash>.js.gz, the libs as one script. putRow replays the row with that very text, with no
// node in reach (as in a browser), and the page loads the same text for that row: what was checked is what he sees.
"use strict";
const fs = require("fs"), path = require("path"), zlib = require("zlib"), vm = require("vm"), crypto = require("crypto"), cp = require("child_process");
const ROOT = path.join(__dirname, "..");
const DIR = () => process.env.GDLM_WORKBENCH_DIR || (process.env.GDLM_WIP_DIR ? "" : fs.existsSync("/mnt/project-files") ? "/mnt/project-files/workbench" : "");
const LIBS = ["gd.js", "objects_extra.js", "objects_gd22.js", "objects.js", "dual.js", "physics.js", "look.js", "camera.js", "vfx.js", "scene.js"];

const stampOf = iso => new Date(iso || Date.now()).toISOString().replace(/[-:]/g, "").replace(/\.\d+Z$/, "");
const clean = s => String(s).replace(/\.gdlvl$/, "").replace(/[^A-Za-z0-9_\-.]/g, "_");
const libText = (f, root) => fs.readFileSync(path.join(root || ROOT, "lib", f), "utf8");
// the libs as one script that leaves its GD in globalThis.WB_ENGINE (its own window, so two engines never mix)
function engineText(read = libText) {
  return "(function () { var window = {}, GD;\n" + LIBS.map(f => `/* lib/${f} */\n${read(f)}\n;${f === "gd.js" ? "GD = window.GD;" : ""}`).join("\n") + "\nglobalThis.WB_ENGINE = window.GD; })();\n";
}
const hashOf = text => crypto.createHash("sha256").update(text).digest("hex").slice(0, 16);
const engineFile = hash => path.join(DIR(), "engines", hash + ".js.gz");
function saveEngine(text) {
  const hash = hashOf(text), f = engineFile(hash);
  if (!fs.existsSync(f)) { fs.mkdirSync(path.dirname(f), { recursive: true }); const tmp = f + "." + process.pid + ".tmp"; fs.writeFileSync(tmp, zlib.gzipSync(text)); fs.renameSync(tmp, f); }
  return hash;
}
const loadEngine = hash => zlib.gunzipSync(fs.readFileSync(engineFile(hash))).toString("utf8");
const running = new Map();
function runEngine(text) {
  const h = hashOf(text); if (running.has(h)) return running.get(h);
  const box = vm.createContext({ console }); vm.runInContext(text, box, { filename: "engine-" + h + ".js" });
  running.set(h, box.WB_ENGINE); return box.WB_ENGINE;
}
// a row replayed as the page replays it: { ok, dur, death: {t, x, y, noRoute} | null }
function check(row, text) {
  const L = runEngine(text || engineText()).SCENE.prepare(row.level, row.solution && row.solution.events);
  return { ok: !L.death, dur: L.dur, death: L.death };
}
const saysOf = r => r.ok ? `plays to the end (${r.dur.toFixed(1)} s)` : r.death.noRoute ? `has no route, and with no press it stops at ${r.death.t.toFixed(1)} s` : `DIES at ${r.death.t.toFixed(1)} s of ${r.dur.toFixed(1)} s (x ${Math.round(r.death.x)})`;
// the song's measured beats go with the row, so a new song's beat lines need no republish either
function gridOf(id) {
  if (!id) return null; const box = { window: {} }; vm.runInNewContext(fs.readFileSync(path.join(ROOT, "viewer", "song_grids.js"), "utf8"), box);
  const g = box.window.SONG_GRIDS || {}; return g[`/song/custom/${id}.ogg`] || g[`/song/custom/${id}.mp3`] || null;
}
function writeRow(f, row) { const tmp = f + "." + process.pid + ".tmp"; fs.writeFileSync(tmp, zlib.gzipSync(JSON.stringify(row))); fs.renameSync(tmp, f); }
const readRow = f => JSON.parse(zlib.gunzipSync(fs.readFileSync(f)));
// the name in GD of a level that has one of its own (not "GDLM ..."): the viewer's list shows it instead of the file name
function nameIt(base, name) {
  const dir = DIR(); if (!dir || !name || /^GDLM\b/i.test(name)) return; const f = path.join(dir, "names.json"); let n = {};
  try { n = JSON.parse(fs.readFileSync(f, "utf8")); } catch (e) { if (e.code !== "ENOENT") return; }   // never write over a file that cannot be read
  if (n[clean(base)] === name) return; n[clean(base)] = name; const tmp = f + "." + process.pid + ".tmp"; fs.writeFileSync(tmp, JSON.stringify(n, null, 1)); fs.renameSync(tmp, f);
}
// one version of a level into the folder, only if its replay reaches the end in the viewer's own code (throws code "DIES") (the same made time = the same file: the background solve fills in its route)
function putRow(row, base, session, { ghost = false } = {}) {
  // GDLM_WORKBENCH=0: a build made only to be timed or tested stays out of his viewer (2026-12-23: two timed section swaps had
  // put themselves there as the newest version of the 1:34 Hellgate)
  // (a folder of the caller's own, GDLM_WORKBENCH_DIR, is not his viewer)
  if (process.env.GDLM_WORKBENCH === "0" && !process.env.GDLM_WORKBENCH_DIR) { console.log("workbench: left out (GDLM_WORKBENCH=0)"); return null; }
  const dir = DIR(); if (!dir) return null;
  const text = engineText(), r = check(row, text);
  if (!r.ok && !(ghost && r.death.noRoute)) throw Object.assign(new Error(`REFUSED, not in the viewer: ${clean(base)} ${saysOf(r)}. `
    + (r.death.noRoute ? "Put it with its route (--ghost only for a layout he asked to see with no route)." : "Fix the route or the level and put it again: he is never shown a replay that dies.")), { code: "DIES", death: r.death });
  // nothing invisible in the way of a flown part (Evgeni 2026-12-24: "completely invisible. That's like a showstopper"): tools/airhaz.js
  if (r.ok && process.env.GDLM_AIR_OK !== "1") { const A = require("./airhaz.js"), bad = A.stops(require("../lib/scene.js").prepare(row.level, (row.solution || {}).events || []));
    if (bad.length) throw Object.assign(new Error(`REFUSED, not in the viewer: ${clean(base)} has ${bad.length} invisible hazard(s) in a flown part, the first: ${A.say(bad[0])}. Draw it or take it out (node tools/airhaz.js <level>; GDLM_AIR_OK=1 only when the finding is wrong, and say why).`), { code: "DIES", death: { t: bad[0].t, x: bad[0].x, air: true } }); }
  // spikes hanging in the air (Evgeni 2026-12-27 on Cube Run: "that spike in the air"): said loudly, not refused -- a drawn or moved holder is not seen here
  { const F = require("./spikebase.js").floating(require("./io.js").GD.parseLevel(row.level)); if (F.length) console.log(`!! ${F.length} spike(s) stand on no block or slope: node tools/spikebase.js <level> lists them; look at each before he does`); }
  row = Object.assign({}, row, { engine: saveEngine(text), checked: { dur: +r.dur.toFixed(2), at: new Date().toISOString() } });
  try { const g = gridOf(row.song && row.song.id); if (g) row.grid = g; } catch (e) {}
  const d = path.join(dir, "levels", clean(base)); fs.mkdirSync(d, { recursive: true });
  const f = path.join(d, `${stampOf(row.made || row.updated)}__${clean(session)}.json.gz`);
  writeRow(f, row); try { nameIt(base, row.name); } catch (e) {}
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
// every row's engine: see "engines" at the top. roots: other checkouts whose lib/ to try (an unmerged branch's physics)
const PHYS = ["gd.js", "objects_extra.js", "objects_gd22.js", "objects.js", "dual.js", "physics.js"];
function engines({ roots = [], history = ROOT, dry = false, only = null, log = console.log } = {}) {
  const git = a => cp.execFileSync("git", a, { cwd: history, encoding: "utf8", windowsHide: true, maxBuffer: 1 << 28 });
  const commits = git(["log", "--format=%H %ct", "HEAD", "--", ...PHYS.map(f => "lib/" + f)]).trim().split("\n").map(l => { const [h, t] = l.split(" "); return { h, t: +t * 1000 }; });
  const cache = new Map(), now = engineText(), old = h => { if (!cache.has(h)) cache.set(h, engineText(f => PHYS.includes(f) ? git(["show", `${h}:lib/${f}`]) : libText(f))); return cache.get(h); };
  const dir = DIR(), out = { kept: 0, today: 0, other: 0, held: 0 };
  for (const b of fs.readdirSync(path.join(dir, "levels")).sort()) for (const v of fs.readdirSync(path.join(dir, "levels", b)).filter(f => f.endsWith(".json.gz")).sort()) {
    if (only && !only(b, v)) continue;
    const f = path.join(dir, "levels", b, v), row = readRow(f);
    if (row.engine && fs.existsSync(engineFile(row.engine)) && check(row, loadEngine(row.engine)).ok) { out.kept++; continue; }
    const made = Date.parse(row.made || row.updated);
    const tries = [["today's", () => now], ...roots.map(r => [r, () => engineText(f => libText(f, r))])];
    // the commits nearest its day, either side: a level is often put before the physics it was solved on is pushed
    if (row.solution && row.solution.events && row.solution.events.length) for (const c of commits.map(c => ({ h: c.h, d: Math.abs(c.t - made) })).filter(c => c.d < 8 * 864e5).sort((x, y) => x.d - y.d).slice(0, 30)) tries.push([`physics ${c.h.slice(0, 8)}`, () => old(c.h)]);
    let hit = null, first = null;
    for (const [name, text] of tries) { let r; try { r = check(row, text()); } catch (e) { continue; } first = first || r; if (r.ok) { hit = { name, text: text(), r }; break; } }
    if (hit) { out[hit.name === "today's" ? "today" : "other"]++; if (hit.name !== "today's") log(`${b}/${v}: ${hit.name}`);
      if (!dry) { row.engine = saveEngine(hit.text); row.checked = { dur: +hit.r.dur.toFixed(2), at: new Date().toISOString() }; try { const g = gridOf(row.song && row.song.id); if (g) row.grid = g; } catch (e) {} writeRow(f, row); } }
    else { out.held++; log(`HELD ${b}/${v}: ${first ? saysOf(first) : "does not open"}`);
      if (!dry) for (const x of [v, v.replace(/\.json\.gz$/, ".png")]) { const src = path.join(dir, "levels", b, x); if (!fs.existsSync(src)) continue; const to = path.join(dir, "held", b); fs.mkdirSync(to, { recursive: true }); fs.renameSync(src, path.join(to, x)); } }
  }
  if (!dry) for (const b of fs.readdirSync(path.join(dir, "levels"))) { const d = path.join(dir, "levels", b); try { if (!fs.readdirSync(d).length) fs.rmdirSync(d); } catch (e) {} }   // another shard may have done it
  return out;
}
function build(out) {
  let html = fs.readFileSync(path.join(ROOT, "tools", "workbench_page.html"), "utf8");
  const esc = s => s.replace(/<\/script/gi, "<\\/script");
  const libs = LIBS.concat(["layoutlook.js"]).map(f => `<script>/* lib/${f} */\n${esc(fs.readFileSync(path.join(ROOT, "lib", f), "utf8"))}\n</script>`).join("\n")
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
    try { console.log(putRow(row, path.basename(a[1]), row.session, { ghost: a.includes("--ghost") }) || "no workbench folder here (cloud threads only, or GDLM_WORKBENCH_DIR)"); }
    catch (e) { if (e.code !== "DIES") throw e; console.log("workbench: " + e.message); process.exitCode = 2; }
  } else if (a[0] === "check") {
    for (const f of a.slice(1)) { const row = readRow(f), r = check(row, row.engine ? loadEngine(row.engine) : null); console.log(`${r.ok ? "OK  " : "BAD "} ${path.basename(path.dirname(f))}/${path.basename(f)} ${saysOf(r)}`); if (!r.ok) process.exitCode = 2; }
  } else if (a[0] === "engines") {
    const roots = a.map((x, i) => a[i - 1] === "--from" ? path.resolve(x) : null).filter(Boolean), [n, of] = (opt("--shard") || "0/1").split("/").map(Number), mine = (b, v) => parseInt(hashOf(b + "/" + v).slice(0, 6), 16) % of === n;   // by name, not by count: other shards move files meanwhile
    console.log(JSON.stringify(engines({ roots, history: opt("--history") || ROOT, dry: a.includes("--dry"), only: (b, v) => (!opt("--level") || b === opt("--level")) && mine(b, v) })));
  } else if (a[0] === "migrate") {
    const src = opt("--from") || "/mnt/project-files/viewer_live"; let n = 0;
    for (const f of fs.readdirSync(src).filter(f => f.endsWith(".json.gz"))) {
      const row = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(src, f)))), [session, base] = f.replace(/\.json\.gz$/, "").split("__");
      if (!row.level) continue; try { console.log(putRow(row, base || f, row.session || session)); n++; } catch (e) { console.log(e.message); } }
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
module.exports = { putRow, check, engineText, runEngine, loadEngine, saveEngine, engines, readRow, writeRow, build, stampOf, DIR, ensureSong, songTable, nameIt };
