// node tools/record.js auto | auto off | start [--name X] | stop | status
// Records Evgeni's own GD plays with game sound, no Game Bar (2026-12-04: "i cant do this manually"):
//   auto      a hidden watcher: records whenever GeometryDash.exe runs, stops when GD closes, then makes the
//             clean-run video by itself (tools/playcut.js --auto). Stays on until `auto off`.
//   start     record now (until `stop`); stop = finish, mux, print the file. The clean cut runs once GD is closed.
//   status    is a recording running, since when, which file.
// While recording a red dot sits in the tray (tools/rectray.ps1) with a balloon on start / stop.
// Video: Desktop Duplication (ddagrab) straight into the GPU's H.264 encoder (the first that really encodes: h264_nvenc on the RTX 3060,
// h264_amf on the laptop's AMD chip, else libx264), 60 fps, whole screen -- no CPU encode, nothing on GD's input path. Windows drops the duplication
// when GD switches fullscreen, so each drop starts a new segment; on stop they are joined. Sound: the PC's own output by
// WASAPI loopback (tools/audiolog.ps1, the same logger record.sh used), lined up with each segment by wall clock.
// Files: ~/Videos/Captures/GD play <name> <time>.mp4 (+ "... clean.mp4" from the cut); raw parts in a "parts" folder
// beside it are kept until the mp4 is checked, never deleted on a guess.
const fs = require("fs"), os = require("os"), path = require("path"), { spawn, spawnSync } = require("child_process");
// ffmpeg: $FFMPEG, else the one on PATH, else winget's Gyan build (a PATH set by winget is stale in a shell started before it);
// set back into process.env.FFMPEG so the children (playcut.js, runs.js) use the same one
const FF = process.env.FFMPEG = (() => {
  if (process.env.FFMPEG) return process.env.FFMPEG;
  if (!spawnSync("ffmpeg", ["-version"], { windowsHide: true }).error) return "ffmpeg";
  const root = path.join(process.env.LOCALAPPDATA || "", "Microsoft", "WinGet", "Packages");
  try { for (const d of fs.readdirSync(root).filter(d => /^Gyan\.FFmpeg/i.test(d))) for (const sub of fs.readdirSync(path.join(root, d))) {
    const f = path.join(root, d, sub, "bin", "ffmpeg.exe"); if (fs.existsSync(f)) return f; } } catch (e) {}
  return "ffmpeg";
})();
const OUT = process.env.CAPTURES || path.join(os.homedir(), "Videos", "Captures");
const STATE = path.join(OUT, ".gd-play.json"), STOP = path.join(OUT, ".gd-play-stop"), AUTO = path.join(OUT, ".gd-play-auto.json"), AUTOSTOP = path.join(OUT, ".gd-play-auto-stop");
const sleep = ms => new Promise(r => setTimeout(r, ms));
const stamp = () => new Date().toISOString().slice(0, 19).replace("T", "_").replace(/:/g, "-");
const alive = pid => { try { process.kill(pid, 0); return true; } catch (e) { return e.code === "EPERM"; } };
const readJ = f => { try { return JSON.parse(fs.readFileSync(f, "utf8")); } catch (e) { return null; } };
const gdRunning = () => /GeometryDash\.exe/i.test(spawnSync("tasklist", ["/FI", "IMAGENAME eq GeometryDash.exe", "/NH"], { windowsHide: true, encoding: "utf8" }).stdout || "");
// The encoder: the first candidate that really encodes 5 captured frames (Evgeni's laptop 2026-12-12: h264_nvenc is LISTED by
// Gyan ffmpeg 8.1+ but needs NVIDIA driver 610+; the laptop has 573, so every recording failed. There it is h264_amf on the
// AMD integrated chip). Returns the full output args (filters included); ENC_NAME says which one won.
let ENC = null, ENC_NAME = null;
const ENCODERS = [
  ["h264_nvenc", ["-c:v", "h264_nvenc", "-preset", "p4", "-rc", "vbr", "-cq", "21", "-b:v", "0"]],
  ["h264_amf", ["-vf", "hwdownload,format=bgra", "-c:v", "h264_amf", "-quality", "speed", "-rc", "cqp", "-qp_i", "21", "-qp_p", "23", "-pix_fmt", "yuv420p"]],
  ["libx264", ["-vf", "hwdownload,format=bgra", "-c:v", "libx264", "-preset", "ultrafast", "-crf", "20", "-pix_fmt", "yuv420p"]],
];
function encoder() {
  if (ENC) return ENC;
  const listed = spawnSync(FF, ["-hide_banner", "-encoders"], { windowsHide: true, encoding: "utf8" }).stdout || "";
  for (const [name, args] of ENCODERS) {
    if (!new RegExp(name).test(listed)) continue;
    const t = spawnSync(FF, ["-hide_banner", "-loglevel", "error", "-f", "lavfi", "-i", "ddagrab=output_idx=0:framerate=30", "-frames:v", "5", ...args, "-f", "null", "-"],
      { windowsHide: true, encoding: "utf8", timeout: 20000 });
    if (t.status === 0) { ENC = args; ENC_NAME = name; return ENC; }
  }
  ENC = ENCODERS[ENCODERS.length - 1][1]; ENC_NAME = "libx264 (untested)"; return ENC;
}
// GD's play area on screen (x, y, width) while windowed; null when fullscreen or closed
function gdWindow() {
  const r = spawnSync("powershell", ["-NoProfile", "-Command", `Add-Type @"
using System;using System.Runtime.InteropServices;
public class GW{[DllImport("user32.dll")]public static extern bool SetProcessDPIAware();[DllImport("user32.dll")]public static extern bool GetClientRect(IntPtr h,out R r);[DllImport("user32.dll")]public static extern bool ClientToScreen(IntPtr h,ref P p);public struct R{public int l,t,r,b;}public struct P{public int x,y;}}
"@
[GW]::SetProcessDPIAware()|Out-Null; $p=Get-Process GeometryDash -ErrorAction SilentlyContinue|select -First 1; if($p){$r=New-Object GW+R;[GW]::GetClientRect($p.MainWindowHandle,[ref]$r)|Out-Null;$q=New-Object GW+P;[GW]::ClientToScreen($p.MainWindowHandle,[ref]$q)|Out-Null;"$($q.x),$($q.y),$($r.r),$($r.b)"}`], { windowsHide: true, encoding: "utf8" });
  const v = (r.stdout || "").trim().split(",").map(Number);
  return v.length === 4 && v[2] > 0 && !(v[0] === 0 && v[1] === 0 && v[2] >= 1900) ? v.slice(0, 3) : null;
}
function ps(script, args) {
  return spawn("powershell", ["-NoProfile", "-ExecutionPolicy", "Bypass", "-WindowStyle", "Hidden", "-File", path.join(__dirname, script), ...args],
    { windowsHide: true, stdio: "ignore", detached: false });
}
function bg(args) { // a detached node of this file, so the recording outlives the shell that started it
  const c = spawn(process.execPath, [__filename, ...args], { windowsHide: true, stdio: "ignore", detached: true });
  c.unref(); return c.pid;
}

// one recording, run in its own hidden process until the stop flag
async function run(name) {
  const base = `GD play ${name ? name + " " : ""}${stamp()}`, parts = path.join(OUT, "parts", base);
  fs.mkdirSync(parts, { recursive: true });
  try { fs.unlinkSync(STOP); } catch (e) {}
  const st = { pid: process.pid, name, base, parts, mp4: path.join(OUT, base + ".mp4"), started: new Date().toISOString(), segs: [], state: "recording" };
  const save = () => fs.writeFileSync(STATE, JSON.stringify(st, null, 1));
  save();
  const audio = path.join(parts, "audio.wav"), aflag = path.join(parts, ".audio-stop");
  const ap = ps("audiolog.ps1", ["-Out", audio, "-Stop", aflag]);
  const tray = path.join(parts, ".tray"); fs.writeFileSync(tray, "");
  ps("rectray.ps1", ["-Flag", tray, "-Text", "GD recording" + (name ? ": " + name : "")]);
  let n = 0;
  let lastWin = 0;
  while (!fs.existsSync(STOP)) {
    const file = path.join(parts, `seg${String(++n).padStart(2, "0")}.mkv`), seg = { file, start_ms: null };
    const ff = spawn(FF, ["-y", "-hide_banner", "-loglevel", "error", "-progress", "pipe:1", "-f", "lavfi", "-i", "ddagrab=output_idx=0:framerate=60",
      ...encoder(), file], { windowsHide: true, stdio: ["pipe", "pipe", "ignore"] });
    try { os.setPriority(ff.pid, os.constants.priority.PRIORITY_BELOW_NORMAL); } catch (e) {}
    let buf = "";
    ff.stdout.on("data", d => { // the first progress block pins the segment's start on the wall clock
      if (seg.start_ms !== null) return;
      buf += d; const m = buf.match(/out_time_us=(\d+)/);
      if (m && +m[1] > 0) { seg.start_ms = Date.now() - +m[1] / 1000; st.segs.push(seg); save(); }
    });
    const done = new Promise(r => ff.on("exit", r));
    while (ff.exitCode === null && !fs.existsSync(STOP)) {
      await Promise.race([done, sleep(250)]);
      if (Date.now() - lastWin > 20000) { lastWin = Date.now(); const gw = gdWindow(); if (gw) { st.window = gw; save(); } }
    }
    if (ff.exitCode === null) { ff.stdin.write("q"); await Promise.race([done, sleep(8000)]); if (ff.exitCode === null) ff.kill(); }
    if (!fs.existsSync(STOP)) await sleep(1000); // duplication lost (fullscreen switch): next segment
  }
  st.state = "saving"; st.stopped = new Date().toISOString(); save();
  fs.writeFileSync(aflag, ""); await new Promise(r => { if (ap.exitCode !== null) r(); ap.on("exit", r); setTimeout(r, 15000); });
  try { fs.unlinkSync(tray); } catch (e) {}
  const meta = readJ(audio + ".json"), a0 = meta ? Date.parse(meta.start_utc) : null;
  // each segment with its slice of the sound, then joined
  const muxed = [];
  for (const s of st.segs) {
    if (!fs.existsSync(s.file) || fs.statSync(s.file).size < 50000) continue;
    const out = s.file.replace(/\.mkv$/, ".mp4"), off = a0 !== null && s.start_ms !== null ? (s.start_ms - a0) / 1000 : null;
    const aIn = off === null || !fs.existsSync(audio) ? [] : off >= 0 ? ["-ss", off.toFixed(3), "-i", audio] : ["-itsoffset", (-off).toFixed(3), "-i", audio];
    const r = spawnSync(FF, ["-y", "-hide_banner", "-loglevel", "error", "-i", s.file, ...aIn, "-map", "0:v", ...(aIn.length ? ["-map", "1:a", "-c:a", "aac", "-b:a", "192k", "-shortest"] : []),
      "-c:v", "copy", "-movflags", "+faststart", out], { windowsHide: true, encoding: "utf8" });
    if (r.status === 0) muxed.push(out); else st.error = (st.error || "") + r.stderr;
  }
  if (muxed.length === 1) fs.copyFileSync(muxed[0], st.mp4);
  else if (muxed.length > 1) {
    const list = path.join(parts, "list.txt"); fs.writeFileSync(list, muxed.map(f => `file '${f.replace(/\\/g, "/")}'`).join("\n"));
    spawnSync(FF, ["-y", "-hide_banner", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", list, "-c", "copy", "-movflags", "+faststart", st.mp4], { windowsHide: true });
  }
  st.state = fs.existsSync(st.mp4) ? "saved" : "failed"; save();
  if (st.state === "saved") {
    // the clean run: only with GD closed (no heavy work while he plays)
    st.state = "saved, cut waits for GD to close"; save();
    while (gdRunning()) await sleep(5000);
    st.state = "cutting"; save();
    const r = spawnSync(process.execPath, [path.join(__dirname, "playcut.js"), st.mp4, "--auto", ...(name ? ["--title", name] : []), ...(st.window ? ["--window", st.window.join(",")] : [])], { windowsHide: true, encoding: "utf8" });
    st.cut = (r.stdout || "").trim().split("\n").pop(); st.state = "done"; save();
  }
}

async function auto() {
  try { fs.unlinkSync(AUTOSTOP); } catch (e) {}
  fs.writeFileSync(AUTO, JSON.stringify({ pid: process.pid, since: new Date().toISOString() }));
  let rec = false;
  while (!fs.existsSync(AUTOSTOP)) {
    const gd = gdRunning(), cur = readJ(STATE), busy = cur && cur.state === "recording" && alive(cur.pid);
    if (gd && !busy && !rec) { try { fs.unlinkSync(STOP); } catch (e) {} bg(["_run", ""]); rec = true; }
    if (!gd && rec) { fs.writeFileSync(STOP, ""); rec = false; }
    await sleep(2000);
  }
  if (rec) fs.writeFileSync(STOP, "");
  try { fs.unlinkSync(AUTO); fs.unlinkSync(AUTOSTOP); } catch (e) {}
}

async function main() {
  const [cmd, ...rest] = process.argv.slice(2), ni = rest.indexOf("--name"), name = ni >= 0 ? rest[ni + 1] : "";
  fs.mkdirSync(OUT, { recursive: true });
  const cur = readJ(STATE), on = cur && cur.state === "recording" && alive(cur.pid), au = readJ(AUTO), autoOn = au && alive(au.pid);
  if (cmd === "_run") return run(rest[0] || "");
  if (cmd === "_auto") return auto();
  if (cmd === "auto" && rest[0] === "off") {
    if (!autoOn) return console.log("auto recording is off");
    fs.writeFileSync(AUTOSTOP, ""); return console.log("auto recording: off" + (on ? " (the running recording stops and saves)" : ""));
  }
  if (cmd === "auto") {
    if (autoOn) return console.log("auto recording is already on (since " + au.since + ")");
    bg(["_auto"]);
    return console.log(`auto recording: ON. Every time Geometry Dash runs it records (red dot in the tray), stops when GD closes,\nsaves to ${OUT}\\GD play <time>.mp4 and then cuts the clean run to "... clean.mp4". Off: node tools/record.js auto off`);
  }
  if (cmd === "start") {
    if (on) return console.log("already recording: " + cur.mp4);
    encoder(); console.log("encoder: " + ENC_NAME + (ENC_NAME.startsWith("libx264") ? " (CPU: no GPU encoder works here)" : ""));
    try { fs.unlinkSync(STOP); } catch (e) {}
    bg(["_run", name]);
    for (let i = 0; i < 40; i++) { await sleep(250); const s = readJ(STATE); if (s && s.segs && s.segs.length && s.state === "recording") return console.log("recording: " + s.mp4 + "\nstop: node tools/record.js stop"); }
    return console.log("started, but no frame yet: node tools/record.js status");
  }
  if (cmd === "stop") {
    if (!on) return console.log("no recording running" + (cur ? ` (last: ${cur.mp4}, ${cur.state})` : ""));
    fs.writeFileSync(STOP, "");
    for (let i = 0; i < 240; i++) { await sleep(500); const s = readJ(STATE); if (s && s.state !== "recording" && s.state !== "saving") {
      return console.log(`saved: ${s.mp4}\n${/wait/.test(s.state) ? "the clean cut runs when GD closes" : s.state}`); } }
    return console.log("still saving: node tools/record.js status");
  }
  // status
  console.log(on ? `RECORDING since ${cur.started}: ${cur.mp4} (${cur.segs.length} segment(s))` : cur ? `not recording. last: ${cur.mp4} -- ${cur.state}${cur.cut ? "\n" + cur.cut : ""}` : "not recording");
  console.log("auto recording: " + (autoOn ? "ON since " + au.since : "off"));
}
if (require.main === module) main();
module.exports = { gdRunning };
