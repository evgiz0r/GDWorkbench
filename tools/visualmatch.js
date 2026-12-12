// node tools/visualmatch.js <official:N | level.gdlvl | c<community id>> [--ticks auto | 600,2400,...] [--n 8] [--play] [--sheet-only]
//   Does the sim look like the game, frame by frame? (Evgeni 2026-12-12: "play some sample on the pc to see if our sim matches
//   visually perfectly".) The level's saved route is played in GD by the probe mod (mod v0.8.0+ "watch": screenshots at chosen
//   ticks), the sim renders the same ticks with GD's art (tools/shoot.js), and each pair goes side by side, game left, sim right:
//     local/shots/visualmatch/<key>/sheet.png    all pairs, one row per tick (local only: RobTop's art)
//     local/shots/visualmatch/<key>/report.json  per tick: the player's position in the game and the sim, the gap in units and in
//                                                 px at 1080p (3.375 px a unit), the game's camera; the path gap over the whole run
//   --ticks auto (default): up to --n ticks (8), first at each mode change of the route, the rest spread over it.
//   --play: write play.json and start GD from its exe (GD must be closed; the Steam link did nothing on 2026-12-12), wait for the
//           run, then build the sheet. Without --play: only the plan (ticks, events file). --sheet-only: the newest run's sheet.
//   PLAYS GD: only with Evgeni's go (CLAUDE.md, memory "ask before every GD play").
// no heavy slot of its own: the renders (tools/shoot.js) claim theirs; the GD run is the game, not our job
const fs = require("fs"), path = require("path"), cp = require("child_process");
const ROOT = path.join(__dirname, "..");
const { GD } = require("./io.js");
const args = process.argv.slice(2), has = k => args.includes(k), opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const TPS = 240, PX = 3.375;
const GDDIR = "C:\\Program Files (x86)\\Steam\\steamapps\\common\\Geometry Dash";
const MODDIR = path.join(process.env.LOCALAPPDATA || "", "GeometryDash", "geode", "mods", "gdlm.probe");

function levelAndRoute(what) {
  const shoot = require("./shoot.js");
  let file = what, events = null;
  const c = /^c(\d+)$/.exec(what);
  if (c) { file = path.join(ROOT, "local", "community", c[1] + ".gdlvl");
    const raw = JSON.parse(fs.readFileSync(path.join(ROOT, "local", "difficulty", what + ".json"), "utf8"));
    events = (raw.solution || raw).events || raw.events; }
  const L = shoot.levelOf(file);
  if (!events) { const sol = L.solution || require("./solutions.js").get(L.levelStr, true); events = sol && sol.events; }
  // our own levels: the build planned route beside the level (<level>.planned.json) when no solve is saved
  if (!events && /\.gdlvl$/.test(file)) { try { events = require("./planned.js").plannedEvents(L.name, file); } catch (e) {} }
  if (!events) throw new Error("no saved route for " + what);
  const lv = GD.parseLevel(L.levelStr), w = GD.makeWorld(lv.objects, lv.header), run = GD.run(w, events);
  return { file, L, events, run, probeWhat: /^official:/.test(what) ? what : "file:" + file };
}

function pickTicks(run, n) {
  const P = run.path, changes = [];
  for (let k = 1; k < P.length; k++) if (P[k].mode !== P[k - 1].mode || !!P[k].mini !== !!P[k - 1].mini) changes.push(k + 60);   // a quarter second after the change
  const pick = new Set(changes.slice(0, Math.ceil(n / 2)).filter(k => k < P.length - 10));
  for (let i = 1; pick.size < n && i <= n * 2; i++) pick.add(Math.round((P.length - 20) * i / (n + 1)));
  return [...pick].sort((a, b) => a - b).slice(0, n).map(k => k + 1);   // the game's log tick n = our step n - 1
}

const sleep = ms => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
const gdRunning = () => /GeometryDash\.exe/i.test(cp.spawnSync("tasklist", ["/FI", "IMAGENAME eq GeometryDash.exe", "/NH"], { encoding: "utf8", windowsHide: true }).stdout || "");

function newestLog(name, since) {
  const dir = path.join(MODDIR, "attempts"), key = name.replace(/[^A-Za-z0-9]+/g, "_");
  const fs_ = fs.readdirSync(dir).filter(f => f.endsWith(".jsonl") && f.includes(key)).map(f => ({ f, t: fs.statSync(path.join(dir, f)).mtimeMs })).filter(x => !since || x.t >= since).sort((a, b) => b.t - a.t);
  return fs_.length ? path.join(dir, fs_[0].f) : null;
}

function sheet(R, logFile, outDir, ticks) {
  const lines = fs.readFileSync(logFile, "utf8").split(/\r?\n/).filter(Boolean).map(l => { try { return JSON.parse(l); } catch (e) { return null; } }).filter(Boolean);
  const tick = new Map(); for (const l of lines) if (l.t === "tick") tick.set(l.n, l);
  const shots = lines.filter(l => l.t === "shot"), end = lines.find(l => l.t === "end");
  const P = R.run.path, at = n => P[Math.min(Math.max(n - 1, 0), P.length - 1)];
  // the probe log's y is 90 above ours (GD's ground line; seen 2026-12-12, constant on Stereo Madness to 0.01): taken as
  // the median offset so a level with another origin still lines up; ticks past the sim's own end (the end screen) are left out
  const offs = []; for (const [n, l] of tick) { if (n - 1 >= P.length || !l.p) continue; const s = P[n - 1]; offs.push(l.p[9] - GD.worldXY(s)[1]); }
  offs.sort((a, b) => a - b); const DY = offs.length ? +offs[offs.length >> 1].toFixed(2) : 0;
  // the path gap over the whole run
  let maxGap = 0, maxAt = null, sum = 0, cnt = 0;
  for (const [n, l] of tick) { if (n - 1 >= P.length - 2 || (R.run.done && P[n - 1].x > R.run.end.x - 60)) continue; const s = at(n); if (!s || !l.p) continue;   // skipped: the last 2 blocks (GD's end walk-in, not play)
    const g = Math.hypot(l.p[8] - GD.worldXY(s)[0], l.p[9] - DY - GD.worldXY(s)[1]);
    sum += g; cnt++; if (g > maxGap) { maxGap = g; maxAt = n; } }
  const pairs = [], shotDir = path.join(path.dirname(logFile), "shots");
  for (const s of shots) {
    const raw = path.join(shotDir, s.file), png = path.join(outDir, `game_${s.n}.png`);
    if (fs.existsSync(raw)) cp.spawnSync("ffmpeg", ["-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgba", "-s", `${s.w}x${s.h}`, "-i", raw, png], { windowsHide: true });
    const l = tick.get(s.n), sm = at(s.n), [sx, sy] = GD.worldXY(sm);
    pairs.push({ n: s.n, t: (s.n - 1) / TPS, game: fs.existsSync(png) ? png : null, gameXY: l && l.p ? [l.p[8], l.p[9]] : null, simXY: [sx, sy], mode: sm.mode,
      gapUnits: l && l.p ? +Math.hypot(l.p[8] - sx, l.p[9] - DY - sy).toFixed(2) : null, cam: l && l.cam || null });
  }
  const simDir = path.join(outDir, "sim");
  if (pairs.length) cp.spawnSync(process.execPath, [path.join(__dirname, "shoot.js"), R.file, "--at", pairs.map(p => p.t.toFixed(4)).join(","), "--out", simDir], { stdio: "inherit", windowsHide: true });
  const rows = [];
  for (const p of pairs) {
    const f = path.join(simDir, `t${p.t.toFixed(2).padStart(6, "0")}.png`); p.sim = fs.existsSync(f) ? f : null;
    if (!p.game || !p.sim) continue;
    const row = path.join(outDir, `pair_${p.n}.png`);
    cp.spawnSync("ffmpeg", ["-y", "-loglevel", "error", "-i", p.game, "-i", p.sim, "-filter_complex",
      `[0]scale=960:540[a];[1]scale=960:540[b];[a][b]hstack,drawtext=text='tick ${p.n}  ${p.t.toFixed(2)} s  ${p.mode}  gap ${p.gapUnits} u':x=10:y=10:fontsize=22:fontcolor=white:box=1:boxcolor=black@0.6`, row], { windowsHide: true });
    if (fs.existsSync(row)) rows.push(row);
  }
  if (rows.length) cp.spawnSync("ffmpeg", ["-y", "-loglevel", "error", ...rows.flatMap(r => ["-i", r]), "-filter_complex", rows.length > 1 ? rows.map((_, i) => `[${i}]`).join("") + `vstack=inputs=${rows.length}` : "null", path.join(outDir, "sheet.png")], { windowsHide: true });
  const rep = { level: R.L.name, log: path.basename(logFile), result: end && end.result, ticks, yOffset: DY, pathGap: { maxUnits: +maxGap.toFixed(2), maxPx: +(maxGap * PX).toFixed(1), atTick: maxAt, meanUnits: cnt ? +(sum / cnt).toFixed(3) : null, ticksCompared: cnt },
    pairs: pairs.map(p => ({ n: p.n, t: +p.t.toFixed(3), mode: p.mode, gameXY: p.gameXY, simXY: p.simXY.map(v => +v.toFixed(2)), gapUnits: p.gapUnits, gapPx: p.gapUnits != null ? +(p.gapUnits * PX).toFixed(1) : null, cam: p.cam })) };
  fs.writeFileSync(path.join(outDir, "report.json"), JSON.stringify(rep, null, 1));
  return rep;
}

if (require.main === module) {
  const what = args.find(a => !a.startsWith("--") && args[args.indexOf(a) - 1] !== "--ticks" && args[args.indexOf(a) - 1] !== "--n");
  if (!what) { console.log(fs.readFileSync(__filename, "utf8").split("\n").filter(l => l.startsWith("//")).join("\n")); process.exit(1); }
  const R = levelAndRoute(what), key = String(what).replace(/^official:/, "official_").replace(/.*[\\/]/, "").replace(/\.gdlvl$/, "").replace(/[^A-Za-z0-9_]+/g, "_");
  const outDir = path.join(ROOT, "local", "shots", "visualmatch", key); fs.mkdirSync(outDir, { recursive: true });
  const tk = opt("--ticks", "auto"), ticks = tk === "auto" ? pickTicks(R.run, +opt("--n", 8)) : tk.split(",").map(Number);
  const evFile = path.join(outDir, "events.json");
  fs.writeFileSync(evFile, JSON.stringify({ events: R.events, watch: { groups: [], every: 100000, shots: ticks, half: false } }));
  console.log(`${R.L.name}: route ${R.run.done ? "clears" : "dies"} in the sim, ${(R.run.path.length / TPS).toFixed(1)} s; shots at ticks ${ticks.join(", ")}`);
  let log = null;
  if (has("--play")) {
    if (gdRunning()) { console.error("GD is running: close it first"); process.exit(1); }
    const pr = cp.spawnSync(process.execPath, [path.join(__dirname, "probe.js"), "play", R.probeWhat, "--events", evFile], { encoding: "utf8", windowsHide: true });
    console.log((pr.stdout || "").trim().split("\n").slice(-2).join("\n"));
    const since = Date.now();
    cp.spawn(path.join(GDDIR, "GeometryDash.exe"), [], { cwd: GDDIR, detached: true, stdio: "ignore", windowsHide: false }).unref();
    const limit = Date.now() + (R.run.path.length / TPS + 120) * 1000;
    let started = false;
    while (Date.now() < limit) { sleep(3000); const r = gdRunning(); if (r) started = true; if (started && !r) break; }
    log = newestLog(/^official:/.test(what) ? "" : R.L.name, since - 1000);
    if (!log) { console.error("no new probe log: did GD start and the mod load? (GD's geode/logs)"); process.exit(1); }
  } else if (has("--sheet-only")) log = newestLog(/^official:/.test(what) ? "" : R.L.name);
  if (!log) { console.log(`plan written: ${evFile} (--play to run it in GD)`); process.exit(0); }
  const rep = sheet(R, log, outDir, ticks);
  console.log(`${rep.level}: GD ${rep.result}; path gap max ${rep.pathGap.maxUnits} u (${rep.pathGap.maxPx} px) at tick ${rep.pathGap.atTick}, mean ${rep.pathGap.meanUnits} u over ${rep.pathGap.ticksCompared} ticks`);
  for (const p of rep.pairs) console.log(`  tick ${p.n} (${p.t} s, ${p.mode}): gap ${p.gapUnits} u = ${p.gapPx} px`);
  console.log(`sheet: ${path.join(outDir, "sheet.png")}`);
}
module.exports = { pickTicks, sheet, levelAndRoute };
