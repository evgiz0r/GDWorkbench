// node bench.js <command> [--data <folder>]      the plugin's one helper: where the workbench is on this computer, and getting it
//   where                      prints {"folder", "commit", "branch", "changed", "creator"}; exit 1 when it is not on this computer yet
//   get [--dir <folder>]       clones GDWorkbench at the pinned version (default: GDWorkbench in the home folder); an existing clone is used as it is
//   update [--yes]             says what the version pinned in this plugin (pin.json) would change; --yes brings the clone to it,
//                              keeping the person's own levels and changes. Only when the person asks for it
//   creator <name>             the name that signs this person's levels (local/creator.json in the clone)
//   songs [words]              songs the workbench has already measured, so a level on them needs no audio analysis
// --data = the plugin's data folder (${CLAUDE_PLUGIN_DATA}), where the clone's place is remembered. The clone itself never goes
// in there: Claude Code deletes that folder when the plugin is uninstalled, and the clone holds the person's levels.
"use strict";
const fs = require("fs"), os = require("os"), path = require("path"), cp = require("child_process");
const REPO = process.env.GDWB_REPO || "https://github.com/evgiz0r/GDWorkbench.git";
const SHELF = ["levels/gdlm_123_turning_tower.gdlvl", "levels/gdlm_rainbow_road.gdlvl", "levels/gdlm_90_cat_and_tv.gdlvl"];
const args = process.argv.slice(2), opt = k => { const i = args.indexOf(k); return i >= 0 ? args.splice(i, 2)[1] : null; };
// the one version of the tools this plugin runs, reviewed and tested with it (PLUGIN.md "The pin"): never "whatever main is today"
const PIN = JSON.parse(fs.readFileSync(path.join(__dirname, "pin.json"), "utf8")).commit, BRANCH = "plugin";
if (!/^[0-9a-f]{40}$/.test(PIN)) { console.error("pin.json holds no full commit"); process.exit(1); }
const yes = args.includes("--yes") && !!args.splice(args.indexOf("--yes"), 1);
const data = opt("--data"), dir = opt("--dir"), cmd = args.shift();
const memo = data && !data.includes("${") ? path.join(data, "bench.json") : null;
const HOME_DIR = path.join(os.homedir(), "GDWorkbench");
const isBench = d => !!d && ["tools/typebuild.js", "lib/physics.js", ".git"].every(f => fs.existsSync(path.join(d, f)));
const fail = m => { console.error(m); process.exit(1); };
const git = (a, cwd, show) => cp.spawnSync("git", a, { cwd, encoding: "utf8", windowsHide: true, stdio: show ? "inherit" : "pipe", maxBuffer: 1 << 28 });
const line = (a, cwd) => { const r = git(a, cwd); return r.status === 0 ? r.stdout.trim() : null; };
const readJson = f => { try { return JSON.parse(fs.readFileSync(f, "utf8")); } catch (e) { return null; } };

// The skills run code from this folder, so it must be a clone of our repo, and it is only looked for where `get` puts it or was
// told to put it (never in the folders above the current one: a download could hold a look-alike). The remote is read from the
// config file as text, before git runs in the folder.
const NAMES = /^(?:https:\/\/(?:[^@/]+@)?github\.com\/|git@github\.com:|ssh:\/\/git@github\.com\/)evgiz0r\/(?:gdworkbench|gdlevelmaker)(?:\.git)?\/?$/i;
function isOurs(d) {
  if (!isBench(d)) return false;
  let c; try { c = fs.readFileSync(path.join(d, ".git", "config"), "utf8"); } catch (e) { return false; }   // a git worktree has no config of its own: not used
  const sec = /\[remote "origin"\]([^[]*)/.exec(c), url = sec && (/^\s*url\s*=\s*(.+?)\s*$/m.exec(sec[1]) || [])[1];
  return !!url && (NAMES.test(url) || (!!process.env.GDWB_REPO && url === process.env.GDWB_REPO));
}
function checkout(d) { return git(["checkout", "-q", "--no-track", "-B", BRANCH, PIN], d, true).status === 0 || (git(["fetch", "-q", "origin", PIN], d, true).status === 0 && git(["checkout", "-q", "--no-track", "-B", BRANCH, PIN], d, true).status === 0); }
function find() { return [memo && (readJson(memo) || {}).folder, HOME_DIR].find(isOurs) || null; }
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
  if (isBench(f) && !isOurs(f)) fail(`${f} is not a clone of ${REPO}: not used; pick another place with --dir <folder>`);
  const had = isOurs(f);
  if (!had) {
    if (fs.existsSync(f) && fs.readdirSync(f).length) fail(`${f} exists and is not a GDWorkbench clone; pick another place with --dir <folder>`);
    // blob:none = the whole history (caches are keyed by commit) without the old versions of every file
    // cut off half way (the network), git leaves a folder behind that the next try would refuse: it was empty or new, so it goes
    if (git(["clone", "--filter=blob:none", "--no-checkout", REPO, f], undefined, true).status !== 0 || !checkout(f) || !isOurs(f)) { fs.rmSync(f, { recursive: true, force: true }); fail("the clone did not finish; try again"); }
  }
  // the tools' own "fast-forward to the newest main" is off in this clone (tools/heavy.js, tools/serve.js): it stays on the pin
  if (!had) { fs.mkdirSync(path.join(f, "local"), { recursive: true }); fs.writeFileSync(path.join(f, "local", "no_self_update"), "This clone belongs to the GDWorkbench plugin: only its update command changes the code here.\n"); }
  // a short list in the viewer: three published levels and the person's own (tools/index_levels.js onShelf); all of ours are 170 MB of page
  const shelf = path.join(f, "local", "viewer_shelf.json");
  if (!had && !fs.existsSync(shelf)) { fs.mkdirSync(path.dirname(shelf), { recursive: true }); fs.writeFileSync(shelf, JSON.stringify({ levels: SHELF }, null, 1) + "\n"); }
  remember(f); console.log(JSON.stringify(info(f), null, 1));
} else if (cmd === "update") {
  const f = need(), b = line(["branch", "--show-current"], f), has = c => git(["merge-base", "--is-ancestor", c, "HEAD"], f).status === 0;
  if (b !== BRANCH) fail(`the clone in ${f} is on branch "${b}", not "${BRANCH}": somebody works in it, left as it is`);
  if (git(["cat-file", "-e", PIN + "^{commit}"], f).status !== 0 && git(["fetch", "-q", "origin", PIN], f, true).status !== 0) fail("could not get the new version from GitHub");
  if (has(PIN)) { console.log("already on the version this plugin was tested with (" + PIN.slice(0, 7) + "). A newer one comes with a newer plugin: claude plugin update gdworkbench@gdworkbench"); process.exit(0); }
  if (!yes) {
    console.log(`Version ${PIN.slice(0, 7)} of ${line(["log", "-1", "--format=%cs", PIN], f)} is ready. What it changes:`);
    console.log(line(["log", "--first-parent", "--format=- %s", "-n", "15", "HEAD.." + PIN], f)); console.log(line(["diff", "--shortstat", "HEAD", PIN], f));
    console.log("Nothing is changed yet. When the person agrees: update --yes"); process.exit(0);
  }
  const was = line(["rev-parse", "--short", "HEAD"], f), r = git(["merge", "--ff-only", "--autostash", PIN], f);
  if (r.status !== 0) fail("not updated, nothing lost: " + (r.stderr || r.stdout).trim());
  if (line(["diff", "--name-only", "--diff-filter=U"], f)) fail("updated, but some of your own changes clash with the new version; they are safe in `git stash list`");
  console.log(`updated ${was} -> ${PIN.slice(0, 7)}`);
} else if (cmd === "creator") {
  const name = args.join(" ").trim(); if (!/^[A-Za-z0-9 ]{1,20}$/.test(name)) fail("a creator name is 1-20 letters, digits or spaces");
  const f = path.join(need(), "local", "creator.json"); fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, JSON.stringify({ name }) + "\n"); console.log("levels are now signed: Made by " + name);
} else if (cmd === "songs") {
  const f = need(), q = args.join(" ").toLowerCase(), all = (readJson(path.join(f, "knowledge", "free_songs.json")) || { songs: [] }).songs;
  const rows = all.map(s => ({ s, n: readJson(path.join(f, "knowledge", "song_notes", `custom_${s.id}.json`)) })).filter(r => r.n && r.n.bpm);
  for (const { s, n } of rows) { const t = `${s.title} by ${s.artist}`;
    if (!q || t.toLowerCase().includes(q) || s.id === q) console.log([s.id, t, n.bpm && Math.round(n.bpm) + " BPM", n.beats && n.period && Math.round(n.beats * n.period) + " s", s.license.toUpperCase()].filter(Boolean).join(" | ")); }
} else fail("usage: bench.js where | get [--dir <folder>] | update [--yes] | creator <name> | songs [words]   [--data <folder>]");
