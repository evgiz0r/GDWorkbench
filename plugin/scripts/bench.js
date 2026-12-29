// node bench.js <command> [--data <folder>]      the plugin's one helper: where the workbench is on this computer, and getting it
//   where                      prints {"folder", "commit", "branch", "changed", "creator"}; exit 1 when it is not on this computer yet
//   get [--dir <folder>]       clones GDWorkbench (default: GDWorkbench in the home folder); an existing clone is used as it is
//   update                     brings the clone to the newest version, keeping the person's own levels and changes
//   creator <name>             the name that signs this person's levels (local/creator.json in the clone)
//   songs [words]              songs the workbench has already measured, so a level on them needs no audio analysis
// --data = the plugin's data folder (${CLAUDE_PLUGIN_DATA}), where the clone's place is remembered. The clone itself never goes
// in there: Claude Code deletes that folder when the plugin is uninstalled, and the clone holds the person's levels.
"use strict";
const fs = require("fs"), os = require("os"), path = require("path"), cp = require("child_process");
const REPO = process.env.GDWB_REPO || "https://github.com/evgiz0r/GDWorkbench.git";
const SHELF = ["levels/gdlm_123_turning_tower.gdlvl", "levels/gdlm_rainbow_road.gdlvl", "levels/gdlm_90_cat_and_tv.gdlvl"];
const args = process.argv.slice(2), opt = k => { const i = args.indexOf(k); return i >= 0 ? args.splice(i, 2)[1] : null; };
const data = opt("--data"), dir = opt("--dir"), cmd = args.shift();
const memo = data && !data.includes("${") ? path.join(data, "bench.json") : null;
const HOME_DIR = path.join(os.homedir(), "GDWorkbench");
const isBench = d => !!d && ["tools/typebuild.js", "lib/physics.js", ".git"].every(f => fs.existsSync(path.join(d, f)));
const fail = m => { console.error(m); process.exit(1); };
const git = (a, cwd, show) => cp.spawnSync("git", a, { cwd, encoding: "utf8", windowsHide: true, stdio: show ? "inherit" : "pipe", maxBuffer: 1 << 28 });
const line = (a, cwd) => { const r = git(a, cwd); return r.status === 0 ? r.stdout.trim() : null; };
const readJson = f => { try { return JSON.parse(fs.readFileSync(f, "utf8")); } catch (e) { return null; } };

function find() {
  const saved = memo && (readJson(memo) || {}).folder, seen = [saved];
  for (let d = process.cwd(); ; d = path.dirname(d)) { seen.push(d); if (path.dirname(d) === d) break; }   // a session opened inside the clone
  return [...seen, HOME_DIR].find(isBench) || null;
}
function remember(folder) { if (memo) { fs.mkdirSync(data, { recursive: true }); fs.writeFileSync(memo, JSON.stringify({ folder }) + "\n"); } }
function info(folder) {
  const changed = (line(["status", "--porcelain"], folder) || "").split("\n").filter(Boolean).length;
  return { folder, commit: line(["log", "-1", "--format=%h %cs"], folder), branch: line(["branch", "--show-current"], folder), changed,
    creator: (readJson(path.join(folder, "local", "creator.json")) || {}).name || null };
}
const need = () => find() || fail("GDWorkbench is not on this computer yet: run  bench.js get");
if (cp.spawnSync("git", ["--version"], { windowsHide: true }).status !== 0) fail("git is not installed");

if (cmd === "where") { const f = find(); if (!f) fail("not on this computer yet"); remember(f); console.log(JSON.stringify(info(f), null, 1)); }
else if (cmd === "get") {
  let f = dir ? path.resolve(dir.replace(/^~(?=$|[\\/])/, os.homedir())) : find() || HOME_DIR;
  const had = isBench(f);
  if (!had) {
    if (fs.existsSync(f) && fs.readdirSync(f).length) fail(`${f} exists and is not a GDWorkbench clone; pick another place with --dir <folder>`);
    // blob:none = the whole history (caches are keyed by commit) without the old versions of every file
    // cut off half way (the network), git leaves a folder behind that the next try would refuse: it was empty or new, so it goes
    if (git(["clone", "--filter=blob:none", REPO, f], undefined, true).status !== 0 || !isBench(f)) { fs.rmSync(f, { recursive: true, force: true }); fail("the clone did not finish; try again"); }
  }
  // a short list in the viewer: three published levels and the person's own (tools/index_levels.js onShelf); all of ours are 170 MB of page
  const shelf = path.join(f, "local", "viewer_shelf.json");
  if (!had && !fs.existsSync(shelf)) { fs.mkdirSync(path.dirname(shelf), { recursive: true }); fs.writeFileSync(shelf, JSON.stringify({ levels: SHELF }, null, 1) + "\n"); }
  remember(f); console.log(JSON.stringify(info(f), null, 1));
} else if (cmd === "update") {
  const f = need(), was = line(["rev-parse", "--short", "HEAD"], f), b = line(["branch", "--show-current"], f);
  if (b !== "main") fail(`the clone in ${f} is on branch "${b}", not main: left as it is`);
  if (git(["fetch", "-q", "origin", "main"], f, true).status !== 0) fail("could not reach GitHub");
  const r = git(["merge", "--ff-only", "--autostash", "origin/main"], f);
  if (r.status !== 0) fail("not updated, nothing lost: " + (r.stderr || r.stdout).trim());
  if (line(["diff", "--name-only", "--diff-filter=U"], f)) fail("updated, but some of your own changes clash with the new version; they are safe in `git stash list`");
  const now = line(["rev-parse", "--short", "HEAD"], f); console.log(was === now ? `already the newest (${now})` : `updated ${was} -> ${now}`);
} else if (cmd === "creator") {
  const name = args.join(" ").trim(); if (!/^[A-Za-z0-9 ]{1,20}$/.test(name)) fail("a creator name is 1-20 letters, digits or spaces");
  const f = path.join(need(), "local", "creator.json"); fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, JSON.stringify({ name }) + "\n"); console.log("levels are now signed: Made by " + name);
} else if (cmd === "songs") {
  const f = need(), q = args.join(" ").toLowerCase(), all = (readJson(path.join(f, "knowledge", "free_songs.json")) || { songs: [] }).songs;
  const rows = all.map(s => ({ s, n: readJson(path.join(f, "knowledge", "song_notes", `custom_${s.id}.json`)) })).filter(r => r.n && r.n.bpm);
  for (const { s, n } of rows) { const t = `${s.title} by ${s.artist}`;
    if (!q || t.toLowerCase().includes(q) || s.id === q) console.log([s.id, t, n.bpm && Math.round(n.bpm) + " BPM", n.beats && n.period && Math.round(n.beats * n.period) + " s", s.license.toUpperCase()].filter(Boolean).join(" | ")); }
} else fail("usage: bench.js where | get [--dir <folder>] | update | creator <name> | songs [words]   [--data <folder>]");
