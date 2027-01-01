#!/usr/bin/env node
// Reads the GDLM Probe mod's attempt logs (mods/gdlm-probe, GEODE.md): the real game's player state every tick.
// usage: node tools/probe.js [list] [--dir <folder>]          every attempt: level, ticks, presses, result
//        node tools/probe.js show <file|index> [--every N]     the ticks (every Nth) and the presses
//        node tools/probe.js presses <file|index>              press / release ticks, for the sim's replay
//        node tools/probe.js play <level.gdlvl | save:<name> | official:N> ... | --all-gdlm | --mains [--attempts N] [--offset k] [--max-seconds s] [--stay] [--launch] [--events <file>]
//            --events: play these inputs instead of the saved route (a stitched practice run: tools/stitch.js)
//            several levels = one batch in one GD launch (--all-gdlm: every GDLM level in the save with a saved route);
//            writes the mod's play.json from the level's saved route (local/solutions): GD opens the level from the
//            menu, the mod presses on the route's ticks, then GD quits without saving (--stay: no quit).
//            --launch starts GD through Steam (refused while it runs) and waits for the result.
//            a --events file with "runs": [{events}, ...] (mod v0.9.0+): attempt i plays run i (tools/deathroute.js: a death per floor)
//            a --events file with a "watch" block (mod v0.8.0+): object states + screenshots at chosen ticks (tools/fxvs.js)
//            file:<lvl.gdlvl> (mod v0.7.0+): played from the file's record, never added to My Levels (no install, nothing left).
//            The level must be in the user's save (Create) under the same name and start with "GDLM", or be a main
//            level (official:N, --mains = every main level with a saved route): mod v0.5.0+ opens it by id and plays it
//            in PRACTICE MODE only (no progress). Playback is muted (mod v0.5.0+); --sound keeps the music on.
//        node tools/probe.js result [file|index] | --last-batch the last playback attempt (or the one given, or the whole batch):
//            cleared or where it died, and the first ticks where the game and our sim differ
//        node tools/probe.js table [--since <ms>] [--stats]   (--stats: also into local/real_stats.jsonl, source "probe") one markdown row per playback attempt (default: since the last batch
//            began): real result, our sim, the first x / y parting on per-step positions (mod v0.5.0+)
//        node tools/probe.js diff <file|index> [--level <level | official:N>]  replay THIS attempt's own presses in our
//            sim (attempts from the level start only) and show where game and sim part: x first, then y / vy, and every
//            jump start game-minus-sim split by held (button down before it) vs fresh press
//        node tools/probe.js clean [--days 2]   -> deletes the mod's raw screenshots (shots/*.rgba) older than that; every play does it by itself
// Default folder: %LOCALAPPDATA%/GeometryDash/geode/mods/gdlm.probe/attempts (GD's save folder on Windows).
"use strict";
const fs = require("fs");
const path = require("path");

const OFF = ["Stereo Madness","Back On Track","Polargeist","Dry Out","Base After Base","Cant Let Go","Jumper","Time Machine","Cycles","xStep","Clutterfunk","Theory of Everything","Electroman Adventures","Clubstep","Electrodynamix","Hexagon Force","Blast Processing","Theory of Everything 2","Geometrical Dominator","Deadlocked","Fingerdash","Dash"];
// a logged level name -> what levelOf() takes: official:N for a main level, else the save's level
function whatOf(name) {
  const i = OFF.findIndex((n) => n.toLowerCase() === String(name).replace(/'/g, "").toLowerCase());
  return i >= 0 ? "official:" + (i + 1) : "save:" + name;
}

const LIST_MAX = 4e8;   // `list` reads every log whole: one over 400 MB is listed by its name and size only
function defaultDir() {
  const base = process.env.LOCALAPPDATA || path.join(require("os").homedir(), "AppData", "Local");
  return path.join(base, "GeometryDash", "geode", "mods", "gdlm.probe", "attempts");
}

// a file's lines, 16 MB at a time: one old attempt log on the PC is 2.2 GB, and a string that long is an error in node
// (ERR_STRING_TOO_LONG after every play, 2026-12-24)
function* linesOf(file) {
  const fd = fs.openSync(file, "r"), buf = Buffer.alloc(1 << 24), dec = new (require("string_decoder").StringDecoder)("utf8");
  try {
    let rest = "";
    for (let n; (n = fs.readSync(fd, buf, 0, buf.length, null)) > 0;) { const part = (rest + dec.write(buf.subarray(0, n))).split("\n"); rest = part.pop(); yield* part; }
    if (rest) yield rest;
  } finally { fs.closeSync(fd); }
}

function read(file) {
  const out = { file, start: null, ticks: [], btn: [], death: null, end: null, cps: [], cpdel: [] };
  for (const line of linesOf(file)) {
    if (!line.trim()) continue;
    if (line.startsWith('{"t":"objs"')) continue;                 // watch blocks (v0.8.0+): read by fxvs.js, not here
    let o;
    try { o = JSON.parse(line); } catch { continue; } // a file cut short by a crash keeps its good lines
    if (o.t === "start") out.start = o;
    else if (o.t === "tick") out.ticks.push(o);
    else if (o.t === "btn") out.btn.push(o);
    else if (o.t === "death") out.death = o;
    else if (o.t === "end") out.end = o;
    else if (o.t === "cp") out.cps.push(o);                       // v0.4.0+: practice checkpoints (tools/stitch.js)
    else if (o.t === "cpdel" || o.t === "cpclear") out.cpdel.push(o);
  }
  return out;
}

// only an attempt's start line (its first): batch scans read just that, since one old attempt file can pass node's
// 512 MB string limit (ERR_STRING_TOO_LONG on the PC, 2026-12-20)
function startOf(file) {
  let fd; try {
    fd = fs.openSync(file, "r"); const buf = Buffer.alloc(65536), n = fs.readSync(fd, buf, 0, buf.length, 0);
    const line = buf.toString("utf8", 0, n).split("\n")[0]; const o = JSON.parse(line); return o.t === "start" ? o : null;
  } catch { return null; } finally { if (fd !== undefined) fs.closeSync(fd); }
}

function files(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter((f) => f.endsWith(".jsonl")).sort().map((f) => path.join(dir, f));
}

// file:<lvl.gdlvl> (mod v0.7.0): the level goes in play.json as its plist record and the mod plays it from that record
// without adding it to My Levels (nothing is installed, nothing is left after the run). The record is install.js's
// (spec description, length label), and the song's mp3 is copied into GD's folder from local/songs (a plain file).
function recordEntry(file, { songs = true } = {}) {
  const { prepare, addSongs } = require("./install.js"), { recordOf } = require("./hotinstall.js");
  let { name, inner } = prepare(file);
  // a release level keeps its upload name (TowerOfSkill GDWB); the mod plays only "GDLM..." names, so the record it gets is
  // renamed for the run (nothing is saved: the file and My Levels keep the real name)
  if (!/^GDLM/.test(name)) { const nn = "GDLM " + name; inner = inner.replace(`<k>k2</k><s>${name}</s>`, `<k>k2</k><s>${nn}</s>`); if (!inner.includes(nn)) throw new Error(`${name}: could not rename the record for playback`); name = nn; }
  const song = (inner.match(/<k>k45<\/k><i>(\d+)<\/i>/) || [])[1];
  if (songs && song) {
    const save = path.join(require("./gdpaths.js").SAVE, "CCLocalLevels.dat");
    try { for (const l of addSongs([song], save, false, { mp3Only: true })) console.log("  " + l); } catch (e) { console.log("  songs: " + e.message); }
  }
  return { name, record: recordOf(inner) };
}

// the level, its route (saved solution) and our sim's run of it
function routeOf(what, eventsFile) {
  if (/^file:/.test(what)) what = what.slice(5);
  const { levelOf } = require("./shoot.js");
  const L = levelOf(what);
  // --events <file>: a stitched run (tools/stitch.js, local/stitched/*.json) or any {events: [{tick, type}]} instead of the saved route
  let sol = eventsFile ? Object.assign({ ok: true }, JSON.parse(fs.readFileSync(eventsFile, "utf8"))) : L.solution || require("./solutions.js").get(L.levelStr, true);
  // a lab file with only "runs" (tools/drawerlab.js): run 0 stands for the route; each attempt plays its own run below
  if (sol && !sol.events && Array.isArray(sol.runs) && sol.runs.length) sol.events = sol.runs[0].events || sol.runs[0];
  // no saved route: a builder's planned presses beside the file (<level>.planned.json), as wip.js put uses them
  if ((!sol || !sol.events) && !eventsFile && /\.gdlvl$/.test(what)) {
    const pf = what.replace(/\.gdlvl$/, ".planned.json");
    if (fs.existsSync(pf)) { const P = JSON.parse(fs.readFileSync(pf, "utf8")); if (P.events) sol = Object.assign({ ok: true }, P); }
  }
  if (!sol || !sol.ok || !sol.events) throw new Error(`no saved route for ${L.name}: node tools/solutions.js <level> first`);
  const { GD } = require("./io.js");
  const lv = GD.parseLevel(L.levelStr);
  const w = GD.makeWorld(lv.objects, lv.header);
  const run = GD.run(w, sol.events);
  return { name: L.name, events: sol.events, run };
}

function gdRunning() {
  const r = require("child_process").spawnSync("tasklist", ["/FI", "IMAGENAME eq GeometryDash.exe", "/NH"], { encoding: "utf8", windowsHide: true });
  return /GeometryDash\.exe/i.test(r.stdout || "");
}

// THE GAME PICTURES CLEAN THEMSELVES UP: the probe mod writes each shot raw (attempts/shots/*.rgba, 3-12 MB); the tools that
// asked for it turn it into a PNG right after the play, and nothing deleted the raw ones: 27.6 GB on 2026-12-29. Every play now
// drops the raw shots older than SHOT_DAYS. Only *.rgba in that folder: the attempt logs (*.jsonl) are kept. -> {n, bytes}
const SHOT_DAYS = 2;
function cleanShots(dir, days = SHOT_DAYS) {
  const at = path.join(dir || defaultDir(), "shots"), old = Date.now() - days * 864e5, out = { n: 0, bytes: 0 };
  let names = []; try { names = fs.readdirSync(at); } catch { return out; }
  for (const f of names) {
    if (!f.endsWith(".rgba")) continue;
    try { const st = fs.statSync(path.join(at, f)); if (!st.isFile() || st.mtimeMs >= old) continue; fs.unlinkSync(path.join(at, f)); out.n++; out.bytes += st.size; } catch {}
  }
  if (out.n) console.log(`${out.n} raw shots older than ${days} days deleted (${(out.bytes / 1e9).toFixed(1)} GB)`);
  return out;
}

function play(args, dir) {
  const opt = (k, d) => { const i = args.indexOf(k); if (i < 0) return d; const v = args[i + 1]; args.splice(i, 2); return v; };
  const attempts = Number(opt("--attempts", 1)), offset = Number(opt("--offset", 0));
  const maxSec = Number(opt("--max-seconds", 0)), eventsFile = opt("--events", null);
  const stay = args.includes("--stay"), launch = args.includes("--launch"), allGdlm = args.includes("--all-gdlm");
  // --sound: the playback keeps GD's music on (mod key "mute": false; default muted, CLAUDE.md "Experiments are silent").
  // For music questions only (GDLM 89's Song triggers, 2026-11-30): run tools/audiolog.ps1 beside it, read it with tools/songpos.py.
  const sound = args.includes("--sound"); if (sound) args.splice(args.indexOf("--sound"), 1);
  let whats = args.filter((x) => !x.startsWith("--"));
  if (args.includes("--mains")) whats = whats.concat(OFF.map((_, i) => "official:" + (i + 1)));
  if (allGdlm) whats = require("./corpus.js").mine().map((l) => l.short).filter((n) => /^GDLM/.test(n)).map((n) => "save:" + n);
  if (!whats.length) { console.error("usage: node tools/probe.js play <level | save:<name>> ... | --all-gdlm [--attempts N] [--offset k] [--max-seconds s] [--stay] [--launch]"); process.exit(2); }
  const entries = [];
  let ticks = 0;
  for (const what of whats) {
    let R;
    try { R = routeOf(what, eventsFile); } catch (e) { console.log(`skip ${what}: ${e.message}`); continue; }
    const off = /^official:(\d+)$/.exec(what);
    if (/^file:/.test(what) && !/^GDLM/.test(R.name)) R.name = "GDLM " + R.name;   // recordEntry renames the record the same way
    if (!off && !/^GDLM/.test(R.name)) { console.log(`skip ${R.name}: playback is for GDLM levels and main levels (official:N) only`); continue; }
    const len = (R.run.path.length - 1) / 240;
    if (maxSec && len > maxSec) { console.log(`skip ${R.name}: ${len.toFixed(0)} s > --max-seconds`); continue; }
    // GD teleports a spider the moment the button goes down (pushButton), a tick before the sim does on the same press tick
    // (Fingerdash probe logs, 2026-12-12: 18 teleports, each a tick early; at 16620 the sim's later teleport hits a wall). So
    // a press that teleports a grounded spider in the route COULD be sent a tick later (GDLM_SPIDERPLAY=1), but replay 7
    // (Fingerdash 17253) died on it: a route that teleports on the last tick before a wall needs GD's early teleport, so by
    // default the presses go as planned (GD teleports a tick early, which spares that wall)
    const spiderLate = (ev, path) => {
      if (process.env.GDLM_SPIDERPLAY !== "1") return ev;
      const out = ev.map((e) => Object.assign({}, e)), n = { moved: 0 };
      for (let i = 0; i < out.length; i++) {
        const e = out[i], st = path[e.tick];
        if (e.type !== "press" || !st || st.mode !== "spider" || !st.grounded) continue;
        const next = out[i + 1];
        if (next && next.tick <= e.tick + 1) { if (next.type !== "release" || (out[i + 2] && out[i + 2].tick <= e.tick + 2)) continue; next.tick = e.tick + 2; }
        e.tick += 1; n.moved++;
      }
      if (n.moved) console.log(`  ${n.moved} spider teleport presses sent a tick later (GD teleports at once)`);
      return out;
    };
    // presses of player 2's own (p2: true, a two-player level) go beside player 1's
    const btn = R.events.filter((e) => e.type === "press" || e.type === "release");
    const presses = spiderLate(btn.filter((e) => !e.p2), R.run.path).map((e) => [e.tick, e.type === "press" ? 1 : 0, 0]).concat(btn.filter((e) => e.p2).map((e) => [e.tick, e.type === "press" ? 1 : 0, 1])).sort((x, y) => x[0] - y[0]);
    const e = off ? { level: OFF[off[1] - 1], official: Number(off[1]), attempts, offset, presses, ticks: R.run.path.length } : { level: R.name, attempts, offset, presses, ticks: R.run.path.length };
    if (/^file:/.test(what)) {
      try { const r = recordEntry(what.slice(5)); if (r.name !== R.name) throw new Error(`the record's name '${r.name}' is not '${R.name}'`); e.record = r.record; }
      catch (err) { console.log(`skip ${what}: ${err.message}`); continue; }
    }
    // --events <file> with "runs": [{events}, ...] (mod v0.9.0, tools/deathroute.js): attempt i plays run i's own presses;
    // an event with "p2": true is a player-2 press (in a 1-player level GD sends it to the touch triggers set to P2: GLUNGUS)
    if (eventsFile) { try { const RU = JSON.parse(fs.readFileSync(eventsFile, "utf8")).runs; if (Array.isArray(RU) && RU.length) {
      e.runs = RU.map((r) => (r.events || r).filter((x) => x.type === "press" || x.type === "release").map((x) => [x.tick, x.type === "press" ? 1 : 0, x.p2 ? 1 : 0]));
      e.attempts = Math.max(e.attempts, e.runs.length); e.ticks = RU.reduce((a, r) => a + (r.ticks || 14400), 0) / e.attempts;
      console.log(`  ${e.runs.length} runs, one per attempt`); } } catch {} }
    // --events <lab.probe.json> with a "watch" block (mod v0.8.0, tools/fxvs.js): object states / screenshots at chosen ticks
    if (eventsFile) { try { const W = JSON.parse(fs.readFileSync(eventsFile, "utf8")).watch; if (W) e.watch = W; } catch {} }
    // "both": true, a two-player level (header kA10): player 2's button goes down with player 1's (lib/dual.js TWOPLAYER)
    if (eventsFile) { try { if (JSON.parse(fs.readFileSync(eventsFile, "utf8")).both) { const two = l => l.flatMap(x => x[2] ? [x] : [x, [x[0], x[1], 1]]); e.presses = two(e.presses); if (e.runs) e.runs = e.runs.map(two); } } catch {} }
    entries.push(e);
    ticks += R.run.path.length;
    console.log(`  ${R.name}: ${presses.length / 2 | 0} presses, ${len.toFixed(0)} s, our sim ${R.run.done ? "clears" : "dies at x " + R.run.end.x.toFixed(1)}`);
  }
  if (!entries.length) { console.error("nothing to play"); process.exit(1); }
  if (entries.some((e) => e.record)) {
    // an older mod ignores "record" and looks the name up in My Levels ("missing" when it is not there)
    let v = null; try { v = JSON.parse(fs.readFileSync(path.join(path.dirname(dir), "probe.status.json"), "utf8")).version; } catch {}
    if (entries.some((e) => e.watch) && (!v || !require("./hotinstall.js").atLeast(v, [0, 8, 0]))) console.log(`!! "watch" needs the probe mod v0.8.0+ (seen in GD: ${v || "none"}): node tools/geode_pack.js --install after tools\\geode_build.cmd, GD closed`);
    if (entries.some((e) => e.runs) && (!v || !require("./hotinstall.js").atLeast(v, [0, 9, 0]))) console.log(`!! "runs" needs the probe mod v0.9.0+ (seen in GD: ${v || "none"}): tools\\geode_build.cmd, then node tools/geode_pack.js --install, GD closed`);
    if (!v || !require("./hotinstall.js").atLeast(v, [0, 7, 0])) console.log(`!! play from record needs the probe mod v0.7.0+ (the last one seen in GD: ${v || "none"}): build it with tools\\geode_build.cmd`);
  }
  // one GD launch per level: the in-game switch to the next entry (onQuit -> edit page -> open) stalled twice on
  // 2026-11-25 after a death, so --launch plays the batch as a chain of single-entry launches
  const modDir = path.dirname(dir);
  fs.mkdirSync(modDir, { recursive: true });
  cleanShots(dir);
  const made = new Date().toISOString();
  const resFile = path.join(modDir, "play.results.jsonl");
  try { fs.unlinkSync(resFile); } catch {}
  fs.writeFileSync(path.join(modDir, "play.batch.json"), JSON.stringify({ made, since: Date.now(), levels: entries.map((e) => e.level) }));
  const writeCmd = (list) => {
    try { fs.unlinkSync(path.join(modDir, "play.finished.json")); } catch {}
    fs.writeFileSync(path.join(modDir, "play.json"), JSON.stringify(Object.assign({ autostart: true, quit: !stay, entries: list, made }, sound ? { mute: false } : {})));
  };
  if (!launch) { writeCmd(entries); console.log(`play.json: ${entries.length} level(s); start GD: it opens the first level from the main menu`); return; }
  const all = [];
  let i = 0;
  const next = () => {
    if (i >= entries.length) {
      fs.writeFileSync(resFile, all.join(""));
      setTimeout(() => batch(dir), 300);
      return;
    }
    if (gdRunning()) { console.error("GeometryDash.exe is running: stopping the batch here (play.json not written)"); fs.writeFileSync(resFile, all.join("")); process.exit(1); }
    const e = entries[i];
    writeCmd([e]);
    require("child_process").spawn("cmd", ["/c", "start", "", "steam://rungameid/322170"], { windowsHide: true, detached: true, stdio: "ignore" }).unref();
    const t0 = Date.now(), limit = (Math.max(e.ticks || 0, e.presses.length ? e.presses[e.presses.length - 1][0] : 0) || 14400) / 240 * e.attempts * 1000 + 90000;   // the last press too: our sim may die long before the game does (Digital Descent, 2027-01-02: cut off at 115 s alive)
    const fin = path.join(modDir, "play.finished.json");
    const wait = () => {
      if (fs.existsSync(fin)) {
        let line = ""; try { line = fs.readFileSync(resFile, "utf8"); } catch {}
        all.push(line.replace(/"entry":0/, `"entry":${i}`));
        console.log(`  ${e.level}: done in ${Math.round((Date.now() - t0) / 1000)} s`);
        i++;
        // GD needs a moment to exit before the next launch
        const gone = () => (gdRunning() ? setTimeout(gone, 1000) : setTimeout(next, 2000));
        return gone();
      }
      if (Date.now() - t0 > limit) { console.error(`${e.level}: no result after ${Math.round(limit / 1000)} s (did the mod load? see GD's geode/logs)`); fs.writeFileSync(resFile, all.join("")); process.exit(1); }
      setTimeout(wait, 1000);
    };
    wait();
  };
  next();
}

// the last batch: one line per level, then each playback attempt's comparison
function batch(dir) {
  const modDir = path.dirname(dir);
  let meta = {};
  try { meta = JSON.parse(fs.readFileSync(path.join(modDir, "play.batch.json"), "utf8")); } catch {}
  let res = [];
  try { res = fs.readFileSync(path.join(modDir, "play.results.jsonl"), "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l)); } catch {}
  console.log(`batch of ${(meta.levels || []).length} (${meta.made || "?"}): ${res.length} result(s)`);
  for (const r of res) console.log(`  ${r.level}: ${r.last} after ${r.attempts} attempt(s)`);
  const since = meta.since || 0;
  for (const f of files(dir)) {
    const st = startOf(f) || {};
    if (st.playback && st.wall_ms >= since) { console.log(""); result(f); }
  }
}

function result(f) {
  const r = read(f);
  const s = r.start || {};
  const last = r.ticks[r.ticks.length - 1];
  console.log(`${s.level}${s.playback ? " (playback)" : ""}: ${r.end ? r.end.result : "cut"} after ${r.ticks.length} ticks` +
    (r.death ? `, died at x ${r.death.x.toFixed(1)} y ${r.death.y.toFixed(1)} by object ${r.death.obj} at (${r.death.ox}, ${r.death.oy})` : last ? `, x ${last.p[0].toFixed(1)}` : ""));
  let R;
  try { R = routeOf(whatOf(s.level)); } catch (e) { console.log("no sim comparison: " + e.message); return; }
  const P = R.run.path;
  console.log(`our sim: ${R.run.done ? "clears" : "dies at x " + R.run.end.x.toFixed(1)} after ${P.length - 1} ticks`);
  // GD's y has its ground elsewhere: compare heights from the first tick's offset
  const t1 = r.ticks[0];
  if (!t1 || !P[t1.n]) return;
  const st = stepCompare(r, R);
  if (st) { printSteps(st); return; }
  if (t1.p.length >= 10 || r.ticks.some((t) => t.n > 1 && t.p[2] !== 0 && t.p[0] === r.ticks[t.n - 2]?.p[0])) return perTick(r, R);
  // GD 2.2091 updates m_position once per frame (every 4th processCommands at 60 fps), a tick or two behind
  // the step it ran: compare heights at the same x (the sim's state where it reaches the game's x)
  const dy0 = t1.p[1] - P[0].y;
  console.log(`y offset: ${dy0.toFixed(2)} (GD's ground is that much higher)`);
  let shown = 0, prevX = null, cmp = 0, maxDy = 0, maxAt = 0, j = 0;
  for (const t of r.ticks) {
    const gx = t.p[0];
    const fresh = prevX === null || gx !== prevX;
    prevX = gx;
    if (!fresh) continue;
    while (j + 1 < P.length && P[j + 1].x <= gx + 1e-6) j++;
    if (j + 1 >= P.length) break;
    const q = P[j];
    cmp++;
    const dy = t.p[1] - q.y - dy0, lag = t.n - j;
    if (Math.abs(dy) > maxDy) { maxDy = Math.abs(dy); maxAt = t.n; }
    if (Math.abs(dy) > 0.5 || t.p[3] !== q.mode) {
      console.log(`tick ${t.n} (sim tick ${j}, lag ${lag}): game x ${gx.toFixed(2)} y ${t.p[1].toFixed(2)} vy ${t.p[2].toFixed(3)} ${t.p[3]} | sim y ${(q.y + dy0).toFixed(2)} vy ${q.vy.toFixed(3)} ${q.mode} | dy ${dy.toFixed(2)}`);
      if (++shown >= 10) break;
    }
  }
  console.log(`${cmp} fresh ticks compared; largest height gap ${maxDy.toFixed(2)} at tick ${maxAt}`);
  if (!shown) console.log("game and sim agree to 0.5 unit on every compared tick");
}

// True per-step comparison (probe v0.5.0+ logs): p[8], p[9] are the player NODE's position (CCNode getPosition), which
// GD 2.2091 moves on every physics step, unlike m_position (once per 60 fps frame). Measured 2026-11-26 (Stereo Madness):
// the node at log step n is exactly our sim's state after step n-1 (x to 0.001), and its y is ours + 90. The logged vy
// at step n is the step's vy before gravity (a jump shows 11.18 one step before y moves): compare positions, not vy.
// Returns null for older logs (node x not changing step by step).
function stepCompare(r, R) {
  const T = r.ticks, P = R.run.path;
  if (T.length < 20 || T[0].p.length < 10) return null;
  let moves = 0;
  for (let i = 1; i < Math.min(T.length, 400); i++) if (T[i].p[8] !== T[i - 1].p[8]) moves++;
  if (moves < Math.min(T.length, 400) * 0.7) return null;
  const cnt = {};
  for (const t of T.slice(0, 600)) for (const k of [-2, -1, 0, 1]) { const q = P[t.n + k]; if (q && Math.abs(q.x - t.p[8]) < 0.001) cnt[k] = (cnt[k] || 0) + 1; }
  const k = Number((Object.entries(cnt).sort((a, b) => b[1] - a[1])[0] || ["-1"])[0]);
  const dy0 = T[0].p[9] - P[0].y;
  let px = null, py = null, pv = null, maxDy = 0, maxDx = 0;
  for (const t of T) {
    const q = P[t.n + k];
    if (!q) break;
    const dx = t.p[8] - q.x, dy = t.p[9] - dy0 - q.y;
    if (Math.abs(dx) > Math.abs(maxDx)) maxDx = dx;
    if (Math.abs(dy) > Math.abs(maxDy)) maxDy = dy;
    if (!px && Math.abs(dx) > 0.5) px = { t, q, dx, dy };
    if (!py && Math.abs(dy) > 0.5) py = { t, q, dx, dy };
    if (!pv && t.p[3] !== q.mode) pv = { t, q, dx, dy };
  }
  const last = T[T.length - 1], qe = P[last.n + k] || P[P.length - 1];
  const gend = { n: last.n, x: last.p[8], y: last.p[9] - dy0, mode: last.p[3] };
  return { k, dy0, px, py, pv, maxDx, maxDy, gend, send: qe, result: r.end ? r.end.result : "cut", death: r.death,
    simDone: R.run.done, simEnd: R.run.end, simSteps: P.length - 1, level: (r.start || {}).level };
}

function printSteps(c) {
  const f = (o) => o ? `step ${o.t.n} (${(o.t.n / 240).toFixed(2)} s): game x ${o.t.p[8].toFixed(2)} y ${(o.t.p[9] - c.dy0).toFixed(2)} vy ${o.t.p[2].toFixed(3)} ${o.t.p[3]} | sim x ${o.q.x.toFixed(2)} y ${o.q.y.toFixed(2)} vy ${o.q.vy.toFixed(3)} ${o.q.mode}` : "none";
  console.log(`per-step positions (node): game step n = sim step n${c.k >= 0 ? "+" : ""}${c.k}; game y = sim y + ${c.dy0.toFixed(2)}`);
  console.log(`first x parting (> 0.5 unit): ${f(c.px)}`);
  console.log(`first y parting (> 0.5 unit): ${f(c.py)}`);
  console.log(`first mode parting:           ${f(c.pv)}`);
  console.log(`largest gaps: x ${c.maxDx.toFixed(2)}, y ${c.maxDy.toFixed(2)}`);
  console.log(`game ends (${c.result}) at step ${c.gend.n}: x ${c.gend.x.toFixed(2)} y ${c.gend.y.toFixed(2)} ${c.gend.mode}; the sim at that step: x ${c.send.x.toFixed(2)} y ${c.send.y.toFixed(2)} ${c.send.mode}`);
}

// one markdown row per playback attempt since a time (default: the last batch): for GEODE.md's table
function table(dir, since, stats) {
  const rows = [], add = [];
  for (const f of files(dir)) {
    const st0 = startOf(f) || {};
    if (!st0.playback || st0.wall_ms < since) continue;
    const r = read(f), st = r.start || {};
    let R; try { R = routeOf(whatOf(st.level)); } catch (e) { rows.push(`| ${st.level} | ${r.end ? r.end.result : "cut"} | | no sim: ${e.message} |`); continue; }
    const c = stepCompare(r, R);
    const res = r.end && r.end.result === "complete" ? "cleared" : r.death ? `died x ${r.death.x.toFixed(0)} (${(r.ticks.length / 240).toFixed(1)} s)` : (r.end ? r.end.result : "cut");
    const sim = R.run.done ? "clears" : `dies x ${R.run.end.x.toFixed(0)}`;
    const part = (o, key) => o ? `${key} at x ${o.q.x.toFixed(0)} (${(o.t.n / 240).toFixed(1)} s, d${key} ${(key === "x" ? o.dx : o.dy).toFixed(1)})` : `no ${key} gap > 0.5`;
    rows.push(`| ${st.level}${st.practice ? " (practice)" : ""} | ${res} | ${sim} | ${c ? part(c.px, "x") + "; " + part(c.py, "y") : "older log: no per-step position"} |`);
    // real_stats line (CLAUDE.md "Real-game stats go to every owner"): source "probe" = our route played by the mod
    const P = R.run.path, endX = P[P.length - 1].x, done = !!(r.end && r.end.result === "complete");
    const gx = r.death ? r.death.x : c ? c.gend.x : null;
    const agree = done === !!R.run.done && (!c || (!c.px && !c.py));
    add.push({ level: st.level, version: null, video: "probe:" + path.basename(f), t: +(r.ticks.length / 240).toFixed(2), attempt: st.attempt,
      result: done ? "beaten" : "death", pct: gx != null && endX ? +(100 * gx / endX).toFixed(1) : null, x: gx != null ? Math.round(gx) : null,
      mode: c ? c.gend.mode : null, cause: r.death ? `probe playback of our saved route; killer ${r.death.obj}` : "probe playback of our saved route",
      sim: agree ? "agrees" : `mismatch: sim ${R.run.done ? "clears" : "dies x " + Math.round(R.run.end.x)}` + (c && c.px ? `; x parts at ${Math.round(c.px.q.x)} (${c.px.dx.toFixed(1)})` : "") +
        (c && c.py ? `; y parts at ${Math.round(c.py.q.x)} (${c.py.dy.toFixed(1)})` : "") + (c ? `; at the game's end the sim is at x ${c.send.x.toFixed(0)} y ${c.send.y.toFixed(0)}` : ""),
      source: "probe", practice: !!st.practice });
  }
  console.log(["| level | real game | our sim | first parting (game - sim, per step) |", "|---|---|---|---|"].concat(rows).join("\n"));
  if (stats && add.length) {
    const file = path.join(__dirname, "..", "local", "real_stats.jsonl");
    const have = fs.existsSync(file) ? fs.readFileSync(file, "utf8") : "";
    const fresh = add.filter((o) => !have.includes(`"${o.video}"`));
    for (const o of fresh) { o.added = new Date().toISOString(); fs.appendFileSync(file, JSON.stringify(o) + "\n"); }
    console.log(`real_stats: added ${fresh.length} (${add.length - fresh.length} already there) to ${file}`);
  }
}

// per-step comparison (probe v0.3+ logs). Measured on GD 2.2091 (2026-11-25): the player's vy (m_yVelocity) changes every
// step, but its position (m_position, and GameObject's m_positionX/Y, which stay 0) only once per 60 fps frame: at the
// first step of a frame it shows where the sim is one step earlier. So vy is compared step by step (game n vs sim n),
// and x / y on those frame steps against the sim's step n-1.
function perTick(r, R) {
  const P = R.run.path, T = r.ticks;
  const fresh = T.filter((t, i) => i > 0 && t.p[0] !== T[i - 1].p[0]);
  const dy0 = T[0].p[1] - P[0].y;
  let xlag = {};
  for (const t of fresh.slice(0, 400)) for (const k of [-2, -1, 0]) { const q = P[t.n + k]; if (q && Math.abs(q.x - t.p[0]) < 0.01) xlag[k] = (xlag[k] || 0) + 1; }
  const k = Number(Object.entries(xlag).sort((a, b) => b[1] - a[1])[0]?.[0] ?? -1);
  console.log(`frame steps: ${fresh.length}; drawn x = sim step n${k} on ${xlag[k] || 0} of the first ${Math.min(400, fresh.length)}; y offset ${dy0.toFixed(2)}`);
  // vy step by step
  let vpart = null, ypart = null, maxDy = 0;
  for (const t of T) {
    const q = P[t.n];
    if (!q) break;
    if (!vpart && (Math.abs(t.p[2] - q.vy) > 0.01 || t.p[3] !== q.mode)) vpart = { t, q };
  }
  for (const t of fresh) {
    const q = P[t.n + k];
    if (!q) break;
    const dy = t.p[1] - q.y - dy0;
    if (Math.abs(dy) > maxDy) maxDy = Math.abs(dy);
    if (!ypart && (Math.abs(dy) > 0.5 || Math.abs(t.p[0] - q.x) > 0.5)) ypart = { t, q, dy };
  }
  if (vpart) console.log(`first vy parting: step ${vpart.t.n} (x ${vpart.t.p[0].toFixed(1)}): game vy ${vpart.t.p[2].toFixed(3)} ${vpart.t.p[3]} | sim vy ${vpart.q.vy.toFixed(3)} ${vpart.q.mode}`);
  else console.log("vy agrees on every step (0.01)");
  if (ypart) console.log(`first position parting: step ${ypart.t.n}: game x ${ypart.t.p[0].toFixed(2)} y ${ypart.t.p[1].toFixed(2)} | sim x ${ypart.q.x.toFixed(2)} y ${(ypart.q.y + dy0).toFixed(2)} | dy ${ypart.dy.toFixed(2)}`);
  else console.log("position agrees to 0.5 unit on every frame step");
  console.log(`largest height gap ${maxDy.toFixed(2)}`);
  // jump starts by vy: a rise of more than 2 in one step
  const gj = [], sj = [];
  for (let i = 1; i < T.length; i++) if (T[i].p[2] - T[i - 1].p[2] > 2) gj.push(T[i].n);
  for (let i = 1; i < P.length; i++) if (P[i].vy - P[i - 1].vy > 2) sj.push(i);
  const frameStart = new Set(fresh.map((t) => t.n));
  const phaseOf = (n) => { for (let d = 0; d < 8; d++) if (frameStart.has(n - d)) return d; return -1; };
  const tab = {};
  let paired = 0;
  for (const s0 of sj) {
    const g = gj.reduce((best, x) => (Math.abs(x - s0) < Math.abs(best - s0) ? x : best), -1e9);
    const d = g - s0;
    if (Math.abs(d) > 6) continue;
    paired++;
    const key = `step ${phaseOf(s0)} of its frame`;
    tab[key] = tab[key] || {};
    tab[key][d] = (tab[key][d] || 0) + 1;
  }
  console.log(`jump starts (vy), game minus sim in steps: ${sj.length} in the sim, ${gj.length} in the game, ${paired} paired`);
  for (const [ph, m] of Object.entries(tab).sort()) console.log(`  sim jump on ${ph}: ${Object.entries(m).sort((a, b) => a[0] - b[0]).map(([d, c]) => (d > 0 ? "+" : "") + d + " x" + c).join(", ")}`);
}

function diff(f, levelArg) {
  const r = read(f), st = r.start || {};
  if (st.practice && st.lt > 0) { console.log("practice attempt: starts at a checkpoint, the sim can't start there yet -- use a from-start one"); return; }
  const what = levelArg || whatOf(st.level);
  const { levelOf } = require("./shoot.js"), { GD } = require("./io.js");
  const L = levelOf(what), lv = GD.parseLevel(L.levelStr), w = GD.makeWorld(lv.objects, lv.header);
  const ev = r.btn.filter((b) => b.button === 1 && b.p1).map((b) => ({ tick: b.n, type: b.down ? "press" : "release" }));
  // world places, so a turned or reversed stretch (2900) is compared as the game logs it
  const run = GD.run(w, ev), P = run.path.map((q) => { const [x, y] = GD.worldXY(q); return x === q.x && y === q.y ? q : { ...q, x, y }; }), T = r.ticks;
  console.log(`${st.level} attempt ${st.attempt}: game ${r.end ? r.end.result : "cut"} after ${T.length} steps${r.death ? " at x " + r.death.x.toFixed(1) : ""}; sim of the same ${ev.length} inputs: ${run.done ? "clears" : "dies at x " + run.end.x.toFixed(1) + " step " + (P.length - 1) + " (" + run.why + ")"}`);
  const dy0 = T[0].p[1] - P[0].y;
  const fresh = T.filter((t, i) => i > 0 && t.p[0] !== T[i - 1].p[0]);
  let px = null, py = null, pv = null;
  for (const t of fresh) { const q = P[t.n - 1]; if (!q) break; if (!px && Math.abs(t.p[0] - q.x) > 0.05) px = { t, q }; if (!py && Math.abs(t.p[1] - q.y - dy0) > 0.5) py = { t, q }; }
  for (const t of T) { const q = P[t.n]; if (!q) break; if (Math.abs(t.p[2] - q.vy) > 0.01 || t.p[3] !== q.mode) { pv = { t, q }; break; } }
  const fmt = (o, k) => o ? `step ${o.t.n} (t ${(o.t.n / 240).toFixed(2)} s): game x ${o.t.p[0].toFixed(2)} y ${o.t.p[1].toFixed(2)} vy ${o.t.p[2].toFixed(3)} ${o.t.p[3]} | sim x ${o.q.x.toFixed(2)} y ${(o.q.y + dy0).toFixed(2)} vy ${o.q.vy.toFixed(3)} ${o.q.mode}` : "none";
  console.log("first x parting (> 0.05): " + fmt(px));
  console.log("first y parting (> 0.5):  " + fmt(py));
  console.log("first vy / mode parting:  " + fmt(pv));
  // x drift over time: game minus sim at each second
  const drift = [];
  for (const t of fresh) { const q = P[t.n - 1]; if (!q) break; if (t.n % 240 < 4) drift.push(`${(t.n / 240).toFixed(0)}s ${(t.p[0] - q.x).toFixed(2)}`); }
  console.log("x game-sim per second: " + drift.join(", "));
  // jump starts: held vs fresh
  const down = new Set(), held = (n) => { let d = false; for (const e of ev) { if (e.tick >= n) break; d = e.type === "press"; } return d; };
  const gj = [], sj = [];
  for (let i = 1; i < T.length; i++) if (T[i].p[2] - T[i - 1].p[2] > 2) gj.push(T[i].n);
  for (let i = 1; i < P.length; i++) if (P[i].vy - P[i - 1].vy > 2) sj.push(i);
  const tab = { fresh: {}, held: {} };
  for (const s0 of sj) {
    const g = gj.reduce((b, x) => (Math.abs(x - s0) < Math.abs(b - s0) ? x : b), -1e9), d = g - s0;
    if (Math.abs(d) > 6) continue;
    const kind = ev.some((e) => e.type === "press" && e.tick === s0 - 1) ? "fresh" : held(s0 - 1) ? "held" : "fresh";
    tab[kind][d] = (tab[kind][d] || 0) + 1;
  }
  for (const k of ["fresh", "held"]) console.log(`jumps ${k}: ${Object.entries(tab[k]).sort((a, b) => a[0] - b[0]).map(([d, c]) => (d > 0 ? "+" : "") + d + " x" + c).join(", ") || "-"}  (game minus sim, steps)`);
}

function main() {
  const a = process.argv.slice(2);
  const opt = (k, d) => { const i = a.indexOf(k); if (i < 0) return d; const v = a[i + 1]; a.splice(i, 2); return v; };
  const dir = opt("--dir", defaultDir());
  const every = Number(opt("--every", 24));
  const cmd = a[0] || "list";
  const all = files(dir);
  const pick = (x) => (/^\d+$/.test(x || "") ? all[Number(x)] : x);
  if (cmd === "list") {
    if (!all.length) { console.log(`no attempts in ${dir}`); return; }
    all.forEach((f, i) => {
      const size = fs.statSync(f).size;
      if (size > LIST_MAX) { const s = startOf(f) || {}; console.log(`${i}\t${s.level} #${s.attempt}\t${Math.round(size / 1e6)} MB, not read\t${path.basename(f)}`); return; }
      const r = read(f);
      const s = r.start || {};
      const last = r.ticks[r.ticks.length - 1];
      const res = r.end ? r.end.result : "cut";
      const where = r.death ? ` at x ${r.death.x.toFixed(1)} (obj ${r.death.obj})` : last ? ` x ${last.p[0].toFixed(1)}` : "";
      console.log(`${i}\t${s.level} #${s.attempt}${s.practice ? ` practice${s.lt ? ` from ${s.lt.toFixed(2)} s` : ""}${r.cps.length ? `, ${r.cps.length} checkpoint(s)` : ""}` : ""}\t${r.ticks.length} ticks\t` +
        `${r.btn.filter((b) => b.down).length} presses\t${res}${where}\t${path.basename(f)}`);
    });
  } else if (cmd === "show" || cmd === "presses") {
    const f = pick(a[1]);
    if (!f || !fs.existsSync(f)) { console.error("no such attempt: " + a[1]); process.exit(1); }
    const r = read(f);
    console.log(JSON.stringify(r.start));
    if (cmd === "presses") { for (const b of r.btn) console.log(`${b.n}\t${b.down ? "down" : "up"}\tbutton ${b.button}${b.p1 ? "" : " p2"}`); return; }
    const btnAt = new Map(r.btn.map((b) => [b.n, b]));
    for (const t of r.ticks) {
      const b = btnAt.get(t.n);
      if (t.n % every && !b) continue;
      const [x, y, vy, mode, up, g, size, sp] = t.p;
      console.log(`${t.n}\tx ${x.toFixed(2)}\ty ${y.toFixed(2)}\tvy ${vy.toFixed(3)}\t${mode}${up ? " up" : ""}${g ? " ground" : ""}` +
        `${size !== 1 ? " size " + size : ""}\tspeed ${sp}\tcam ${t.cam.map((c) => c.toFixed(1)).join(",")}${b ? `\t<- ${b.down ? "DOWN" : "UP"}` : ""}`);
    }
    if (r.death) console.log(JSON.stringify(r.death));
    if (r.end) console.log(JSON.stringify(r.end));
  } else if (cmd === "play") {
    play(a.slice(1), dir);
  } else if (cmd === "clean") {
    if (!cleanShots(dir, Number(opt("--days", SHOT_DAYS))).n) console.log("no old raw shots");
  } else if (cmd === "diff") {
    const lv = opt("--level", null);
    const f = pick(a[1]);
    if (!f || !fs.existsSync(f)) { console.error("no such attempt: " + a[1]); process.exit(1); }
    diff(f, lv);
  } else if (cmd === "table") {
    let since = Number(opt("--since", 0));
    if (!since) { try { since = JSON.parse(fs.readFileSync(path.join(path.dirname(dir), "play.batch.json"), "utf8")).since; } catch {} }
    table(dir, since || 0, a.includes("--stats"));
  } else if (cmd === "result" && a.includes("--last-batch")) {
    batch(dir);
  } else if (cmd === "result") {
    const f = a[1] ? pick(a[1]) : all.slice().reverse().find((x) => (startOf(x) || {}).playback);
    if (!f || !fs.existsSync(f)) { console.error("no playback attempt in " + dir); process.exit(1); }
    result(f);
  } else {
    console.error("usage: node tools/probe.js [list | show <file|index> | presses <file|index> | play <level> | result] [--dir <folder>]");
    process.exit(1);
  }
}

if (require.main === module) main();
module.exports = { read, files, defaultDir, recordEntry, whatOf, cleanShots };
