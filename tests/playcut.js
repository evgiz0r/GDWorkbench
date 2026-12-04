// node tests/playcut.js -- tools/playcut.js cuts a range with a title and a 5 s credits card (synthetic clip, ffmpeg only)
const fs = require("fs"), os = require("os"), path = require("path"), assert = require("assert"), { spawnSync } = require("child_process");
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "playcut-")), src = path.join(dir, "src.mp4"), out = path.join(dir, "out.mp4");
const ff = (a) => spawnSync(process.env.FFMPEG || "ffmpeg", a, { windowsHide: true, encoding: "utf8" });
if (ff(["-version"]).status !== 0) { console.log("SKIP: no ffmpeg"); process.exit(0); }
ff(["-y", "-v", "error", "-f", "lavfi", "-i", "testsrc2=s=640x360:r=60:d=6", "-f", "lavfi", "-i", "sine=d=6", "-c:v", "libx264", "-c:a", "aac", "-shortest", src]);
const { cut } = require("../tools/playcut.js");
cut(src, 1, 4, out, { title: "Test Level", cards: true });
const plain = path.join(dir, "plain.mp4"); cut(src, 1, 4, plain, {});
const pd = +JSON.parse(spawnSync((process.env.FFMPEG || "ffmpeg").replace(/ffmpeg(?=(\.exe)?$)/, "ffprobe"), ["-v", "error", "-show_entries", "format=duration", "-of", "json", plain], { windowsHide: true, encoding: "utf8" }).stdout).format.duration;
assert(Math.abs(pd - 3) < 0.3, "plain = the 3 s cut only, got " + pd);
const p = JSON.parse(spawnSync((process.env.FFMPEG || "ffmpeg").replace(/ffmpeg(?=(\.exe)?$)/, "ffprobe"), ["-v", "error", "-show_entries", "format=duration:stream=codec_type", "-of", "json", out], { windowsHide: true, encoding: "utf8" }).stdout);
assert(Math.abs(+p.format.duration - 8) < 0.3, "3 s cut + 5 s credits, got " + p.format.duration);
assert(p.streams.some(s => s.codec_type === "audio"), "keeps the sound");
fs.rmSync(dir, { recursive: true, force: true });
console.log("ok playcut: 3 s cut + 5 s credits, with sound");
