// The levels the viewer lists and the route each one replays, without viewer/levels.js.
//   node tools/viewer_routes.js [name]   -- what the routes file holds (presses, physics, whether the level changed since)
//
// viewer/routes.jsonl (in git) has one line per level of levels/ and examples/: name, file, key (tools/solutions.js keyOf
// of its level string), when it was made, its song and its solution (events, windows; no level data, no checkpoints).
// viewer/levels.js (NOT in git since 2026-12-23: it repeated every level's data and had reached GitHub's 100 MB file
// limit) is built from it and the level files by tools/index_levels.js; tools/serve.js builds it when the page asks.
// A tool that wants a level's route asks tools/solutions.js get(levelStr, true): it falls back to this file. A tool that
// wants the list calls levels(). merge=union in .gitattributes: two branches' lines for one level are both kept, and the
// one whose key is the level's own wins, so a merge never conflicts here.
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, ".."), FILE = path.join(ROOT, "viewer", "routes.jsonl"), LIST = path.join(ROOT, "viewer", "levels.js");

let CACHE = null;
function lines() {
  let at = 0; try { at = fs.statSync(FILE).mtimeMs; } catch (e) { return []; }
  if (CACHE && CACHE.at === at) return CACHE.rows;
  const rows = [];
  for (const l of fs.readFileSync(FILE, "utf8").split("\n")) if (l.trim()) try { rows.push(JSON.parse(l)); } catch (e) { /* a broken merge line */ }
  CACHE = { at, rows };
  return rows;
}
// the solution saved for a level string's key, or null
function byKey(key) { const r = lines().filter(r => r.key === key && r.solution); return r.length ? r[r.length - 1].solution : null; }
// a file's line: the one of the given key when the level is known, else the last. A merge can leave two lines of one key,
// one of them without a route (RainbowRoad, 2026-12-23: the viewer had it as a ghost): the one with the route counts
function lineOf(file, key) { const r = lines().filter(r => r.file === file), k = r.filter(x => x.key === key); return k.filter(x => x.solution).pop() || k[0] || r[r.length - 1] || null; }

// one line per level, sorted, as buildIndex makes them; written only when something changed
const slim = s => { if (!s) return undefined; const { checkpoints, ...rest } = s; return rest; };
const text = r => JSON.stringify({ file: r.file, key: r.key, name: r.name, made: r.made, song: r.song, solution: slim(r.solution) });
function save(rows) {
  const out = rows.slice().sort((a, b) => a.file < b.file ? -1 : a.file > b.file ? 1 : 0).map(text).join("\n") + "\n";
  let old = ""; try { old = fs.readFileSync(FILE, "utf8"); } catch (e) {}
  if (out !== old) { fs.writeFileSync(FILE, out); CACHE = null; }
}

// every level as window.GD_LEVELS lists it: {name, file, made, song, solution, level}; the level string is read from the
// file when asked for, and a line whose level changed since gives no solution (it is another level's route)
function levels() {
  const { readGdlvl } = require("./io.js"), { keyOf } = require("./solutions.js"), seen = new Map();
  for (const r of lines()) seen.set(r.file, r);
  return [...seen.keys()].filter(f => fs.existsSync(path.join(ROOT, f))).map(file => {
    let L = null, row = null;
    const read = () => { if (!L) { L = readGdlvl(path.join(ROOT, file)); row = lineOf(file, keyOf(L.levelStr)); if (row.key !== keyOf(L.levelStr)) row = Object.assign({}, row, { solution: undefined }); } return row; };
    const r = seen.get(file);
    return { name: r.name, file, made: r.made, song: r.song, get level() { read(); return L.levelStr; }, get solution() { return read().solution; } };
  });
}

// viewer/levels.js is there and newer than the routes, every level file and the main levels' solves
function listFresh() {
  let at; try { at = fs.statSync(LIST).mtimeMs; } catch (e) { return false; }
  const newer = f => { try { return fs.statSync(f).mtimeMs > at; } catch (e) { return false; } };
  const local = path.join(ROOT, "local");
  if (newer(FILE) || newer(path.join(local, "runs")) || !fs.existsSync(path.join(ROOT, "viewer", "levels.local.js"))) return false;
  try { for (const f of fs.readdirSync(local)) if (f.endsWith(".json") && newer(path.join(local, f))) return false; } catch (e) {}   // the main levels' solves
  for (const d of ["levels", "examples"]) { const dir = path.join(ROOT, d); if (newer(dir)) return false;
    for (const f of fs.readdirSync(dir)) if (f.endsWith(".gdlvl") && newer(path.join(dir, f))) return false; }
  return true;
}
function ensureList() { if (!listFresh()) require("./index_levels.js").buildIndex(); return LIST; }

module.exports = { FILE, LIST, lines, byKey, lineOf, save, levels, listFresh, ensureList };
if (require.main === module) {
  const want = (process.argv[2] || "").toLowerCase(), { readGdlvl } = require("./io.js"), { keyOf } = require("./solutions.js");
  for (const r of lines()) { if (want && !(r.name + " " + r.file).toLowerCase().includes(want)) continue;
    let now = "file gone"; try { now = keyOf(readGdlvl(path.join(ROOT, r.file)).levelStr) === r.key ? "current" : "the level changed since"; } catch (e) {}
    const s = r.solution; console.log(`${r.file}  ${s && s.events ? s.events.filter(e => e.type === "press").length + " presses, " + (s.ok ? "clears" : "does not clear") + ", physics " + (s.physics || "?") : "no route"}  (${now})`); }
}
