// node tools/editorclips.js [--out showcase/img] [--port 8901]
//   -- THE WELCOME PAGE'S "HOW A LEVEL IS ACTUALLY MADE" CLIPS (Evgeni 2026-12-04: the layout pages "say a lot about how these
//   things are actually made not just prompts"): the HouseAdventure layout page (tools/videolayout.js) and the Snow Games editor
//   (tools/snoweditor.js) built locally, played 5 s headless (Playwright) and saved as looping webp. Public-safe: the house's
//   video on top is our own shapes render (tools/shoot.js --shapes), never the PC's GD-art video.
// Needs: ffmpeg, python3 + Pillow, Playwright. Snow layout: --snow <lpwork json> (an ArtifactData get of the Snow Games editor's
// db lpwork doc), default the bundled kept edit. showcase/README.md "Editor clips".
"use strict";
const fs = require("fs"), path = require("path"), cp = require("child_process"), http = require("http");
const ROOT = path.join(__dirname, ".."), a = process.argv.slice(2);
const opt = (k, d) => { const i = a.indexOf(k); return i < 0 ? d : a[i + 1]; };
const OUT = path.resolve(opt("--out", path.join(ROOT, "showcase", "img"))), PORT = +opt("--port", 8901);
fs.mkdirSync(OUT, { recursive: true });
const TMP = fs.mkdtempSync(path.join(require("os").tmpdir(), "edclips-"));
const run = (c, args) => cp.execFileSync(c, args, { stdio: "inherit", windowsHide: true });
const HOUSE = { t0: 22, n: 50 }, SNOW = { t0: 3, n: 50 };

// 1. the house scene, our renderer, 0.1 s a frame; a video whose time = level time (padded before and after)
const at = Array.from({ length: HOUSE.n + 1 }, (_, i) => (HOUSE.t0 + i * 0.1).toFixed(2)).join(",");
run("node", [path.join(__dirname, "shoot.js"), path.join(ROOT, "levels", "gdlm_90_cat_and_tv.gdlvl"), "--shapes", "--at", at, "--out", path.join(TMP, "hseq")]);
fs.mkdirSync(path.join(TMP, "vl"), { recursive: true });
run("ffmpeg", ["-v", "error", "-y", "-framerate", "10", "-pattern_type", "glob", "-i", path.join(TMP, "hseq", "t*.png"),
  "-vf", `scale=1280:720,tpad=start_mode=clone:start_duration=${HOUSE.t0},tpad=stop_mode=clone:stop_duration=2,fps=10`, "-pix_fmt", "yuv420p", path.join(TMP, "house.mp4")]);
require("./videolayout.js").build({ video: path.join(TMP, "house.mp4"), title: "HouseAdventure", out: path.join(TMP, "vl") });
// headless Chromium plays no H.264 (Playwright's build has no proprietary codecs), so the page's video stayed on its first
// frame in the clip (Evgeni 2026-12-04: "the wave on the top still doesnt move"): the capture page gets the same video as VP9
run("ffmpeg", ["-v", "error", "-y", "-i", path.join(TMP, "house.mp4"), "-c:v", "libvpx-vp9", "-b:v", "2M", "-g", "1", path.join(TMP, "vl", "video.webm")]);
{ const e = path.join(TMP, "vl", "entry.js"); fs.writeFileSync(e, fs.readFileSync(e, "utf8").split("HouseAdventure GDWB").join("HouseAdventure")); }  // upload tag off (no GDWB in names)
{ const f = path.join(TMP, "vl", "index.html"); fs.writeFileSync(f, fs.readFileSync(f, "utf8").replace('src="video.mp4"', 'src="video.webm"')); }
// 2. the snow editor
const snow = opt("--snow", null); let lv = undefined;
if (snow) { const d = JSON.parse(fs.readFileSync(snow, "utf8")); delete d.view; d.at = SNOW.t0; lv = path.join(TMP, "snow.json"); fs.writeFileSync(lv, JSON.stringify(d)); }
run("node", [path.join(__dirname, "snoweditor.js"), ...(lv ? ["--level", lv] : []), "--out", path.join(TMP, "snow")]);
for (const d of ["vl", "snow"]) { const f = path.join(TMP, d, "index.html"); fs.writeFileSync(f, '<meta charset="utf-8">' + fs.readFileSync(f, "utf8")); }
// 3. serve, scrub the slider 0.1 s a frame, screenshot the left column, webp
const srv = http.createServer((q, r) => { const f = path.join(TMP, decodeURIComponent(q.url.split("?")[0])); if (!f.startsWith(TMP) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  const type = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".mp4": "video/mp4", ".webm": "video/webm" }[path.extname(f)] || "application/octet-stream";
  // byte ranges: without them Chromium cannot seek the video, and it stays on its first frame
  const size = fs.statSync(f).size, m = /bytes=(\d*)-(\d*)/.exec(q.headers.range || "");
  if (m) { const a0 = m[1] ? +m[1] : 0, a1 = m[2] ? +m[2] : size - 1; r.writeHead(206, { "Content-Type": type, "Accept-Ranges": "bytes", "Content-Range": `bytes ${a0}-${a1}/${size}`, "Content-Length": a1 - a0 + 1 }); return fs.createReadStream(f, { start: a0, end: a1 }).pipe(r); }
  r.writeHead(200, { "Content-Type": type, "Accept-Ranges": "bytes", "Content-Length": size }); fs.createReadStream(f).pipe(r); });
srv.listen(PORT, async () => {
  const { chromium } = require("playwright"), b = await chromium.launch({ args: ["--no-sandbox"] });
  for (const [dir, s, name] of [["vl", HOUSE, "editor_house"], ["snow", SNOW, "editor_snow"]]) {
    const p = await b.newPage({ viewport: { width: 1140, height: 900 } }), fr = path.join(TMP, name); fs.mkdirSync(fr);
    await p.goto(`http://localhost:${PORT}/${dir}/index.html`); await p.waitForTimeout(4000);
    for (let i = 0; i < s.n; i++) {
      await p.evaluate(t => { const r = document.querySelector("input[type=range]"); r.value = String(Math.round(t * 240)); r.dispatchEvent(new Event("input")); }, s.t0 + i * 0.1);
      await p.waitForTimeout(350);
      await p.screenshot({ path: path.join(fr, `f${String(i).padStart(3, "0")}.png`), clip: { x: 0, y: 48, width: 828, height: 790 } });
    }
    run("python3", ["-c", `import glob\nfrom PIL import Image\nfs=sorted(glob.glob(${JSON.stringify(fr)}+'/f*.png'))\nims=[Image.open(f).convert('RGB') for f in fs]\nims=[i.resize((i.width*3//4,i.height*3//4),Image.LANCZOS) for i in ims]\nims[0].save(${JSON.stringify(path.join(OUT, name + ".webp"))},save_all=True,append_images=ims[1:],duration=100,loop=0,quality=72)`]);
    console.log(path.join(OUT, name + ".webp"));
  }
  await b.close(); srv.close();
});
