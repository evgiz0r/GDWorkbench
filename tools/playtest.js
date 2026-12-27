// node tools/playtest.js <level.gdlvl> [--events f.json] [--shots 2 | "from:to:step,..."] [--out dir] [--width 640]   (PC only)
//   One play of a level FILE in the real game with no install (GEODE.md "Test plays on the home PC"): replays the presses in the sim, starts
//   GD through tools/probe.js, stops the moment somebody uses the PC, then prints the result, the frame times and picture sheets.
//   --events: default <level>.planned.json. --shots: seconds of level time, one step for the whole level or ranges (at most ~140 a run).
//   Pictures go to local/playtests/<level>_<time>/ (sheetNN.jpg, 12 a sheet, and fNNN.png). A picture costs GD 2-3 frames: read the frame
//   times with that in mind. Exit: 0 played, 3 GD was already open (not ours: never touched), 4 somebody came to the PC, 1 no result.
//   Test: node tests/playtest.js
"use strict";
const fs = require("fs"), path = require("path"), cp = require("child_process"), ROOT = path.join(__dirname, ".."), HZ = 240;

// "2" or "11:13:0.4,60:66:0.2" -> ticks inside a run of n ticks
function shotTicks(spec, n) {
  const out = new Set(); if (!spec) return [];
  const ranges = /:/.test(spec) ? spec.split(",").map(r => r.split(":").map(Number)) : [[0.25, n / HZ, +spec]];
  for (const [a, b, s] of ranges) { if (!(s > 0) || !(b >= a)) throw new Error("bad --shots: " + spec); for (let i = 0; a + i * s <= b + 1e-9; i++) { const t = Math.round((a + i * s) * HZ); if (t < n) out.add(t); } }
  return [...out].sort((a, b) => a - b);
}
// Is a person at the PC? Fed one guard line a second. GD's own start makes one or two input blips with the cursor unmoved, so the first
// 30 s only set the cursor's place; after that a moved cursor, or input in 4 of the last 10 seconds, is a person.
function watcher() {
  let base = null; const last = [];
  return (sec, ms, x, y) => { if (sec < 30 || !base) { base = [x, y]; return false; }
    last.push(ms < 1500 ? 1 : 0); if (last.length > 10) last.shift();
    return Math.abs(x - base[0]) + Math.abs(y - base[1]) > 3 || last.reduce((a, b) => a + b, 0) >= 4; };
}
module.exports = { shotTicks, watcher };

function sheets(log, out, width) {
  const D = path.join(path.dirname(log), "shots"), shots = fs.readFileSync(log, "utf8").split("\n").filter(l => l.startsWith('{"t":"shot"')).map(l => JSON.parse(l));
  if (!shots.length) return console.log("no pictures");
  shots.forEach((s, i) => { const r = cp.spawnSync("ffmpeg", ["-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgba", "-s", s.w + "x" + s.h, "-i", path.join(D, s.file), "-vf",
    `format=rgb24,scale=${width}:-1,drawtext=text='${(s.n / HZ).toFixed(1)}s':x=8:y=8:fontsize=26:fontcolor=white:box=1:boxcolor=black@0.7:fontfile='C\\:/Windows/Fonts/arial.ttf'`, path.join(out, "f" + String(i).padStart(3, "0") + ".png")], { encoding: "utf8", windowsHide: true });
    if (r.status) throw new Error("ffmpeg: " + String(r.stderr || r.error).slice(0, 300)); });
  cp.spawnSync("ffmpeg", ["-v", "error", "-y", "-i", path.join(out, "f%03d.png"), "-vf", "tile=3x4:padding=4", "-q:v", "3", path.join(out, "sheet%02d.jpg")], { windowsHide: true });
  console.log(shots.length, "pictures", shots[0].w + "x" + shots[0].h, "->", out);
}

function main() {
  const A = process.argv.slice(2), opt = (k, d) => { const i = A.indexOf(k); return i < 0 ? d : A.splice(i, 2)[1]; };
  const shots = opt("--shots"), evArg = opt("--events"), outArg = opt("--out"), width = +opt("--width", 640), file = A[0] && path.resolve(A[0]);
  if (!file) { console.log(fs.readFileSync(__filename, "utf8").split("\n")[0].slice(3)); process.exit(1); }
  const gd = () => { const m = /"GeometryDash\.exe","(\d+)"/.exec(cp.spawnSync("tasklist", ["/FI", "IMAGENAME eq GeometryDash.exe", "/NH", "/FO", "CSV"], { encoding: "utf8", windowsHide: true }).stdout); return m && +m[1]; };
  if (gd()) { console.log("GD is already open and not ours: not starting"); process.exit(3); }
  const { GD, readGdlvl } = require("./io.js"), R = readGdlvl(file), J = JSON.parse(fs.readFileSync(evArg || file.replace(/\.gdlvl$/, ".planned.json"), "utf8"));
  const run = GD.run(GD.makeWorld(R.level.objects, R.level.header), J.events), n = run.path.length;
  console.log("sim:", run.done ? "clears" : "DIES", (n / HZ).toFixed(1) + " s");
  const stamp = new Date().toISOString().slice(0, 19).replace(/[-:]/g, "").replace("T", "-"), out = outArg || path.join(ROOT, "local", "playtests", path.basename(file, ".gdlvl") + "_" + stamp);
  fs.mkdirSync(out, { recursive: true });
  const ev = { events: J.events }, ticks = shotTicks(shots, n); if (ticks.length) ev.watch = { groups: [], every: 100000, ticks: [], shots: ticks, half: false };
  const ef = path.join(out, "events.json"); fs.writeFileSync(ef, JSON.stringify(ev));
  const t0 = Date.now(), MOD = path.join(process.env.LOCALAPPDATA, "GeometryDash", "geode", "mods", "gdlm.probe"), txt = path.join(out, "probe.txt"), fd = fs.openSync(txt, "w");
  const p = cp.spawn("node", ["tools/probe.js", "play", "file:" + file, "--events", ef, "--launch"], { cwd: ROOT, windowsHide: true, stdio: ["ignore", fd, fd] });
  const g = cp.spawn("powershell", ["-NoProfile", "-File", path.join(__dirname, "pcguard.ps1")], { windowsHide: true, stdio: ["ignore", "pipe", "ignore"] }), person = watcher(); let mine = null, back = false;
  g.stdout.on("data", d => { for (const l of String(d).trim().split(/\s+/)) { mine = mine || gd(); const [ms, x, y] = l.split(",").map(Number), sec = (Date.now() - t0) / 1000;
    if (back || !person(sec, ms, x, y)) continue;
    back = true; console.log("somebody is at the PC: stopping at", sec | 0, "s"); p.kill();
    if (mine && gd() === mine) cp.spawnSync("taskkill", ["/PID", String(mine), "/F"], { windowsHide: true });   // only the GD this run started
    try { fs.unlinkSync(path.join(MOD, "play.json")); } catch { } } });
  p.on("exit", c => { g.kill(); console.log("probe exit", c, "after", ((Date.now() - t0) / 1000 | 0) + " s\n" + fs.readFileSync(txt, "utf8").slice(-1500));
    if (back) process.exit(4);
    const D = path.join(MOD, "attempts"), logs = fs.readdirSync(D).filter(f => f.endsWith(".jsonl") && fs.statSync(path.join(D, f)).mtimeMs > t0).sort(), log = logs.length && path.join(D, logs[logs.length - 1]);
    if (!log) { console.log("no attempt log: GD never played it (a Steam dialog? GEODE.md \"Test plays on the home PC\")"); process.exit(1); }
    console.log("log", log); cp.spawnSync("node", ["tools/lagstress.js", "gd", log], { cwd: ROOT, windowsHide: true, stdio: "inherit" }); sheets(log, out, width); process.exit(c ? 1 : 0); });
}
if (require.main === module) main();
