// node tools/index_levels.js  -- packs every levels/*.gdlvl and examples/*.gdlvl into
// viewer/levels.js so viewer/index.html can show them straight from disk (file:// cannot fetch). levels.js is generated and
// not in git; the routes it replays are, in viewer/routes.jsonl (tools/viewer_routes.js), which this keeps current too.
const fs = require("fs");
const path = require("path");
const { readGdlvl, GD } = require("./io.js");
const VR = require("./viewer_routes.js");

const ROOT = path.join(__dirname, "..");
// official songs by level number (files in the game's Resources folder): one list, in lib/gd.js
const OFFICIAL_SONGS = GD.OFFICIAL_SONGS;
// kA13 in the level header = where in the song the level starts, in seconds
// The saved route for the viewer: today's (tools/solutions.js), else an older one (solved on earlier
// physics) that still replays to the end on today's physics -- one run, cheap. get() alone drops every
// route after any physics commit, and the page then solves the level itself; when that fails it replays
// "the run that got furthest", which dies (the user, 2026-11-23: "why when I play the cube timings it dies").
function specGrids() {   // every spec that pins a beat grid, by level name (read once per index, not once per level: 6 s of 24)
  const dir = path.join(__dirname, "..", "specs"), by = new Map();
  for (const f of fs.readdirSync(dir).filter(f => /\.json$/.test(f) && !/\.plan\.json$/.test(f))) {
    const text = fs.readFileSync(path.join(dir, f), "utf8"); if (!text.includes('"grid"')) continue;
    let sp; try { sp = JSON.parse(text); } catch (e) { continue; }
    if (!by.has(sp.name) && sp.grid && sp.grid.bpm && sp.grid.t0 != null)
      by.set(sp.name, { bpm: sp.grid.bpm, period: 60 / sp.grid.bpm, t0: sp.grid.t0, downbeat: sp.grid.downbeat || 0, conf: "spec", sections: [] });
  }
  return by;
}
// when each level file was last committed, and which differ from HEAD: two git calls for all of them, not two per level
function gitTimes(root, dirs) {
  const git = a => require("child_process").execFileSync("git", ["-c", "core.quotepath=off", ...a, "--", ...dirs], { windowsHide: true, cwd: root, encoding: "utf8", maxBuffer: 1 << 28 });
  const at = new Map(), dirty = new Set();
  try { for (const l of git(["status", "--porcelain", "-uall"]).split("\n")) if (l) dirty.add(l.slice(3).replace(/^.* -> /, "").replace(/^"|"$/g, "")); } catch (e) {}
  try { let t = 0; for (const l of git(["log", "--format=@%ct", "--name-only"]).split("\n")) if (l[0] === "@") t = +l.slice(1); else if (l && !at.has(l)) at.set(l, t); } catch (e) {}
  return { at, dirty };
}
function savedRoute(L) {
  const sols = require("./solutions.js"), now = sols.get(L.levelStr);
  if (now) return now;
  const old = sols.get(L.levelStr, true);
  if (!old || !old.ok || !old.events) return null;
  const { GD } = require("./io.js"), q = GD.run(GD.playWorld(GD.makeWorld(L.level.objects, L.level.header)), old.events);
  return (q.done || (q.end && !q.dead)) ? Object.assign({}, old, { stale: true, replayedOn: sols.physicsCommit() }) : null;
}

function offsetOf(header) { const m = /(?:^|,)kA13,([-0-9.]+)/.exec(header || ""); return m ? +m[1] : 0; }
function songOf(rec, header) {
  const custom = GD.getField(rec, "k45");
  if (custom && custom !== "0") return { url: "/song/custom/" + custom + ".mp3", id: +custom, offset: offsetOf(header) };
  const k8 = +(GD.getField(rec, "k8") || 0);
  return { url: "/song/official/" + OFFICIAL_SONGS[k8] + ".mp3", official: k8, offset: offsetOf(header) };
}

// one level's entry: its route and when it was made, from git's viewer/routes.jsonl unless something here is newer
// (was: its line there; git: gitTimes, asked for only when a level is new or changed)
function entryOf(rel, grids, git) {
  const file = path.join(ROOT, rel), L = readGdlvl(file), key = require("./solutions.js").keyOf(L.levelStr), line = VR.lineOf(rel, key), was = line && line.key === key ? line : null;
  // the saved solution (tools/solutions.js), so the viewer and the phone replay it instead of solving
  // A stale one (solved on older physics) is kept, marked `stale`, when it still replays to the end on
  // today's physics (savedRoute): without any, the page solved the level itself for minutes and looked
  // hung, and replayed a death when its solve failed (the user: "why when I play the cube timings it dies").
  let solution; try { solution = savedRoute(L) || undefined; } catch (e) {}
  // the routes in git: a fresh clone has no local/ solutions, and rebuilding the list (tools/setup.js, make.js) must not
  // drop the replays everyone else gets from git (SETUP.md); the same presses keep git's line as it is
  if (was && was.solution && (!solution || JSON.stringify(solution.events) === JSON.stringify(was.solution.events))) solution = was.solution;
  // an AUTO level (its .planned.json says {auto: true}: no press clears it) needs no solve: its route is no press
  // (Evgeni 2026-11-28, Hellgate's auto part on its level page: "we have path but it doesnt play in the viewer")
  // and any other level whose build planned its presses (towerlab, typebuild, hitbuild ...) gets them as its route when they
  // clear it, one run (planned.js plannedRoute): without one the viewer ran it as a ghost through the blocks (GDLM 102)
  if (!solution) try { solution = require("./planned.js").plannedRoute(L.name, file, L.level, GD) || undefined; } catch (e) {}
  // a level written again since (wide pieces cut, deco changed) whose git route still clears it keeps that route
  if (!solution && !was && line && line.solution && line.solution.ok && line.solution.events) try {
    const q = GD.run(GD.playWorld(GD.makeWorld(L.level.objects, L.level.header)), line.solution.events);
    if (q.done && !q.dead) solution = { ok: true, events: line.solution.events, kind: line.solution.kind, why: "the route of the version before (it clears this one too)" }; } catch (e) {}
  // when this level was made: the last commit that changed its file (not mtimes, index rebuilds or re-solves) -- unless
  // the file differs from HEAD (a level being committed: index_levels runs before the commit, so git log gave the PREVIOUS
  // version's time and GDLM 44 v4 showed "made" as v3's, 2026-11-26): then the file's own time
  let made = was && was.made;
  if (!made) { const g = git(); made = g.dirty.has(rel) || !g.at.has(rel) ? fs.statSync(file).mtime.toISOString() : new Date(g.at.get(rel) * 1000).toISOString(); }
  const song = songOf(L.rec, L.level.header), g = grids().get(L.name);
  // a spec that pins a local beat grid (its "grid": {bpm, t0} in song seconds) -- where the song's whole-song grid
  // drifts (Infertehno 2 for GDLM 44 v3: half a beat off) -- carries it, so the viewer's beat lines follow it
  if (song && g) song.grid = g;
  return { name: L.name, file: rel, level: L.levelStr, key, song, solution, made };
}
const lazy = f => { let v; return () => v || (v = f()); };
// levels/x.gdlvl and examples/x.gdlvl; gdlm_tmp_* are a test's scratch levels (.gitignore): never in the viewer
const listed = () => ["levels", "examples"].flatMap(d => fs.existsSync(path.join(ROOT, d)) ? fs.readdirSync(path.join(ROOT, d)).sort().filter(f => f.endsWith(".gdlvl") && !/^gdlm_tmp_/.test(f)).map(f => d + "/" + f) : []);

// A small shelf (local/viewer_shelf.json {"levels": ["levels/x.gdlvl", ...]}, written by the plugin's plugin/scripts/bench.js): the viewer's list
// holds only those and the levels git does not know, the person's own. All 100+ levels are 170 MB of page and over a minute to
// build, too much for somebody who came to make one of theirs. No file = every level, as always.
function onShelf(all) {
  let shelf; try { shelf = JSON.parse(fs.readFileSync(path.join(ROOT, "local", "viewer_shelf.json"), "utf8")).levels; } catch (e) { return all; }
  if (!Array.isArray(shelf)) return all;
  const ours = new Set(require("child_process").execFileSync("git", ["-c", "core.quotepath=off", "ls-files", "--", "levels", "examples"], { windowsHide: true, cwd: ROOT, encoding: "utf8", maxBuffer: 1 << 28 }).split("\n"));
  return all.filter(f => shelf.includes(f) || !ours.has(f));
}

// One level's line in viewer/routes.jsonl brought up to date (make.js, after each build): seconds less than the whole
// list, which tools/serve.js rebuilds when the page next asks for it.
function indexLevel(file) {
  const rel = path.relative(ROOT, path.resolve(file)).replace(/\\/g, "/"), all = listed();
  if (!all.includes(rel)) return null;
  const e = entryOf(rel, lazy(specGrids), lazy(() => gitTimes(ROOT, [rel])));
  VR.save(all.map(f => f === rel ? e : VR.lineOf(f)).filter(Boolean));
  return e;
}

// the whole list -> viewer/levels.js + viewer/levels.local.js, and viewer/routes.jsonl
function buildIndex() {
  const root = ROOT, grids = lazy(specGrids), git = lazy(() => gitTimes(root, ["levels", "examples"]));
  const all = listed(), list = onShelf(all).map(f => entryOf(f, grids, git)), by = new Map(list.map(l => [l.file, l]));
  VR.save(list.length === all.length ? list : all.map(f => by.get(f) || VR.lineOf(f)).filter(Boolean));   // off the shelf: its line in git stays
  const local = [];
  const ld = path.join(root, "local");
  // the player's real deaths (tools/runs.js --level N): % where each normal-mode attempt ended
  const deaths = {}, rd = path.join(ld, "runs");
  if (fs.existsSync(rd)) for (const f of fs.readdirSync(rd)) {
    if (!f.endsWith(".json")) continue;
    const r = JSON.parse(fs.readFileSync(path.join(rd, f), "utf8"));
    if (r.level) for (const a of r.runs) if (a.mode === "normal" && !a.beaten) (deaths[r.level] = deaths[r.level] || []).push(a.pct);
  }
  if (fs.existsSync(ld)) for (const f of fs.readdirSync(ld).sort()) {
    if (!f.endsWith(".json")) continue;
    const o = JSON.parse(fs.readFileSync(path.join(ld, f), "utf8"));
    if (!o || typeof o.level !== "string") continue;   // other sessions' json in the shared local/ (not a level)
    const header = o.level.split(";")[0];
    local.push({ name: "official " + o.n + ": " + o.name + (/_coins\.json$/.test(f) ? " (3 coins route)" : ""), file: "local/" + f, level: o.level, solution: o.solution, deaths: deaths[o.n] || [],
                 song: { url: "/song/official/" + OFFICIAL_SONGS[o.n - 1] + ".mp3", official: o.n - 1, offset: offsetOf(header) } });
  }
  fs.writeFileSync(path.join(root, "viewer", "levels.local.js"),
    "// generated by tools/index_levels.js from local/ -- not committed\nwindow.GD_LEVELS_LOCAL = " + JSON.stringify(local) + ";\n");
  fs.writeFileSync(path.join(root, "viewer", "levels.js"),
    "// generated by tools/index_levels.js -- do not edit\nwindow.GD_LEVELS = " + "[\n" + list.map(l => JSON.stringify(Object.assign({}, l, { key: undefined }))).join(",\n") + "\n];\n");
  return list;
}

if (require.main === module) console.log(buildIndex().map(l => l.file).join("\n"));
module.exports = { buildIndex, onShelf, indexLevel, entryOf, songOf };
