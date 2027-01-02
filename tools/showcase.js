// node tools/showcase.js <video url | id | file> [--id <level id: refused when the video names another>] --at <s> [--for 2] [--fps 20] [--cols 5] [--crop w:h:x:y] [--wide 480] [--out dir]
// node tools/showcase.js <video> --over [--fps 0.5]          -- the whole video as one sheet, the time on every picture
// node tools/showcase.js --route <id> <route.json> [--from t]  -- our route's mode, size, speed and two-player changes with their times, to line the two up
//   Look before you search longer (DIFFICULTY.md): a level that stops twice at one place is looked at in a showcase of it first. Downloads with yt-dlp (720p or better, 60 fps when there is one)
//   into local/video/community/ (never committed), then writes a contact sheet to local/showcase/. Picks: a video "with clicks", of this very level and creator.
const fs = require("fs"), path = require("path"), cp = require("child_process"), ROOT = path.join(__dirname, ".."), V = path.join(ROOT, "local", "video", "community");
const A = process.argv.slice(2), val = (k, d) => { const i = A.indexOf("--" + k); return i < 0 ? d : A[i + 1]; }, run = (c, a, o) => cp.spawnSync(c, a, { windowsHide: true, encoding: "utf8", ...o });
if (!A.length) { console.log(fs.readFileSync(__filename, "utf8").split("\n").slice(0, 6).join("\n")); process.exit(1); }
if (A[0] === "--route") {
  const { GD, readGdlvl } = require("./io.js"), L = readGdlvl(path.join(ROOT, "local", "community", A[1] + ".gdlvl")).level, w = GD.playWorld(GD.makeWorld(L.objects, L.header)), j = JSON.parse(fs.readFileSync(A[2], "utf8"));
  const p = GD.run(w, j.events || j, { asGame: true }).path, k = s => [s.mode, "speed " + s.sp, s.mini ? "mini" : "", s.p2 ? "with " + s.p2.mode : ""].filter(Boolean).join(", "); let q = "";
  for (let t = +val("from", 0); t < p.length; t++) { if (k(p[t]) !== q) console.log(`${(t / 240).toFixed(2)} s  tick ${t}  x ${p[t].x.toFixed(0)}  y ${p[t].y.toFixed(0)}  ${k(p[t])}`); q = k(p[t]); }
  console.log(`ends ${((p.length - 1) / 240).toFixed(2)} s  tick ${p.length - 1}  x ${p[p.length - 1].x.toFixed(0)}`); process.exit(0);
}
let file = A[0]; if (!fs.existsSync(file)) {
  const id = (/(?:v=|youtu\.be\/|^)([\w-]{11})(?:$|[&?])/.exec(file) || [])[1]; if (!id) { console.log("no such file, and no video id in: " + file); process.exit(1); }
  // the same name is no proof (Imagine a place 143563955 and 86417522, 2027-01-02): what the video says of itself, and a level ID in it that is not --id
  const inf = run("python", ["-m", "yt_dlp", "--no-warnings", "--skip-download", "--print", "%(title)s | %(channel)s | %(upload_date)s | %(duration)s s", "--print", "%(description)s", "https://www.youtube.com/watch?v=" + id]).stdout || "", ids = [...inf.matchAll(/\bID\b\D{0,6}(\d{5,9})/gi)].map(m => m[1]), want = /^\d+$/.test(val("id", "")) ? val("id") : null;
  console.log(inf.split("\n")[0] + (ids.length ? "; level ID " + ids.join(", ") : "; names no level ID")); if (want && ids.length && !ids.includes(want)) { console.log(`!! ANOTHER LEVEL: the video is of ${ids.join(", ")}, not ${want} (--anyway to take it)`); if (!A.includes("--anyway")) process.exit(1); }
  fs.mkdirSync(V, { recursive: true }); file = path.join(V, `${val("id", "show")}_${id}.mp4`);
  // the site refuses a format now and then (403): the next one, from nothing (a half file of one format went on with another is broken)
  for (const f of ["bv*[height<=1080][fps>=50][ext=mp4]", "bv*[height<=720][ext=mp4]", "bv*[height<=1080]", "b"]) { if (fs.existsSync(file)) break; for (const q of fs.readdirSync(V)) if (q.startsWith(path.basename(file) + ".")) fs.unlinkSync(path.join(V, q));
    const r = run("python", ["-m", "yt_dlp", "--no-warnings", "-q", "--no-continue", "-f", f, "-o", file, "https://www.youtube.com/watch?v=" + id]); if (!fs.existsSync(file)) console.log("no luck with " + f + ": " + String(r.stderr).trim().slice(0, 120)); }
  if (!fs.existsSync(file)) process.exit(1);
}
const over = A.includes("--over"), at = over ? 0 : +val("at", 0), secs = +run("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", file]).stdout, len = over ? secs : +val("for", 2), fps = +val("fps", over ? 0.5 : 20);
const n = Math.ceil(len * fps), cols = +val("cols", over ? 10 : 5), rows = Math.ceil(n / cols), wide = +val("wide", over ? 240 : 480), D = val("out", path.join(ROOT, "local", "showcase")); fs.mkdirSync(D, { recursive: true });
const out = path.join(D, `${path.basename(file).replace(/\.[^.]+$/, "")}_${over ? "over" : at}.jpg`), vf = [`fps=${fps}`, val("crop") ? "crop=" + val("crop") : "", `scale=${wide}:-1`, `drawtext=text='%{eif\\:1000*(t+${at})\\:d}':x=5:y=5:fontsize=${Math.round(wide / 18)}:fontcolor=yellow:box=1:boxcolor=black`, `tile=${cols}x${rows}`].filter(Boolean).join(",");
const r = run("ffmpeg", ["-v", "error", "-y", "-ss", String(at), "-t", String(len), "-i", file, "-vf", vf, "-frames:v", "1", out]);
console.log(fs.existsSync(out) ? `${out}  (${n} pictures, the time in ms of the video on each)` : "no sheet: " + r.stderr.slice(0, 300));
