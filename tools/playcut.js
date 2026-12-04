// node tools/playcut.js <video.mp4> --auto [--cards --title "Snow Games" --by evgiz0r --credits "line|line"]
// Default: the pure recording (no text; Evgeni puts the details in the description). --cards adds the title + credits card.
// node tools/playcut.js <video.mp4> --from 812.4 --to 905 [--title ...]          (a range by hand)
// node tools/playcut.js <video.mp4> --scan                                          (attempts only, no cut)
// A showcase video from a recording of Evgeni's own play (tools/record.js): the clean run only -- deaths and menu
// time cut away -- with a title over the first seconds and a credits card at the end. --auto finds the clears from
// GD's progress bar (tools/runs.js: lime bar = normal mode, BEATEN = reached 100%) and cuts every one to
// "<video> clean[ N].mp4"; nothing beaten -> nothing cut, it says so. Needs the progress bar on in GD's settings
// and GD fullscreen at 1920x1080, or --window X,Y,W = GD's play area on screen (record.js passes it: then the video is
// cropped to that area and scaled to 1080p). GPU encode (h264_nvenc) when there is one.
// Heavy-ish (decodes the whole recording once): record.js runs it only after GD has closed.
const fs = require("fs"), path = require("path"), { spawnSync } = require("child_process");
const FF = process.env.FFMPEG || "ffmpeg";
const arg = (k, d) => { const i = process.argv.indexOf(k); return i >= 0 ? process.argv[i + 1] : d; };
const has = k => process.argv.includes(k);
const FONT = "C\\:/Windows/Fonts/arialbd.ttf", FONT2 = "C\\:/Windows/Fonts/arial.ttf";

function probe(video) {
  const r = spawnSync(FF.replace(/ffmpeg(?=(\.exe)?$)/, "ffprobe"), ["-v", "error", "-show_entries", "stream=codec_type,width,height", "-of", "json", video], { windowsHide: true, encoding: "utf8" });
  const s = JSON.parse(r.stdout || "{}").streams || [], v = s.find(x => x.codec_type === "video") || {};
  return { w: v.width || 1920, h: v.height || 1080, audio: s.some(x => x.codec_type === "audio") };
}
const esc = t => t.replace(/\\/g, "\\\\").replace(/'/g, "\u2019").replace(/:/g, "\\:").replace(/%/g, "\\%").replace(/,/g, "\\,");
const nvenc = () => /h264_nvenc/.test(spawnSync(FF, ["-hide_banner", "-encoders"], { windowsHide: true, encoding: "utf8" }).stdout || "");

function cut(video, from, to, out, o) {
  let { w, h, audio } = probe(video); const dur = to - from, CRED = 5, title = o.title || "", by = o.by || "evgiz0r";
  const credits = (o.credits || `Played by ${by}|Level made by ${by}, with Claude|GDWorkbench`).split("|");
  const fade = (a, b, c, d) => `if(lt(t,${a}),0,if(lt(t,${b}),(t-${a})/${b - a},if(lt(t,${c}),1,if(lt(t,${d}),(${d}-t)/${d - c},0))))`;
  const big = Math.round(h / 12), small = Math.round(h / 28);
  // GD in a window: keep only its play area (x, y, width; 16:9), scaled to 1080p
  const crop = o.window ? `crop=${o.window[2]}:${Math.round(o.window[2] * 9 / 16 / 2) * 2}:${o.window[0]}:${o.window[1]},scale=1920:1080,` : "";
  if (o.window) { w = 1920; h = 1080; }
  let v = `[0:v]trim=${from}:${to},setpts=PTS-STARTPTS,${crop}fps=60,format=yuv420p,fade=in:st=0:d=0.4,fade=out:st=${(dur - 0.6).toFixed(2)}:d=0.6`;
  if (title) v += `,drawtext=fontfile='${FONT}':text='${esc(title)}':fontsize=${big}:fontcolor=white:borderw=4:bordercolor=black@0.7:x=(w-tw)/2:y=h*0.36:alpha='${fade(0.3, 0.9, 3.2, 3.9)}'`
    + `,drawtext=fontfile='${FONT2}':text='by ${esc(by)}':fontsize=${small}:fontcolor=white:borderw=3:bordercolor=black@0.7:x=(w-tw)/2:y=h*0.36+${big * 1.25 | 0}:alpha='${fade(0.6, 1.2, 3.2, 3.9)}'`;
  v += "[g];";
  let c = `color=c=0x0c0c14:s=${w}x${h}:r=60:d=${CRED},format=yuv420p`;
  credits.forEach((line, i) => { const fs_ = i === 0 && title ? small * 1.4 : small;
    c += `,drawtext=fontfile='${i === 0 ? FONT : FONT2}':text='${esc(line)}':fontsize=${fs_ | 0}:fontcolor=white:x=(w-tw)/2:y=h*0.40+${i * small * 1.8 | 0}:alpha='${fade(0.3 + i * 0.35, 0.9 + i * 0.35, CRED - 0.8, CRED)}'`; });
  if (title) c += `,drawtext=fontfile='${FONT}':text='${esc(title)}':fontsize=${big}:fontcolor=white:x=(w-tw)/2:y=h*0.40-${big * 1.6 | 0}:alpha='${fade(0.1, 0.7, CRED - 0.8, CRED)}'`;
  c += "[c];";
  const a = audio ? `[0:a]atrim=${from}:${to},asetpts=PTS-STARTPTS,afade=in:st=0:d=0.3,afade=out:st=${(dur - 1.5).toFixed(2)}:d=1.5[ga];` + (o.cards ? `anullsrc=r=48000:cl=stereo,atrim=0:${CRED}[ca];` : "") : "";
  let cat = audio ? "[g][ga][c][ca]concat=n=2:v=1:a=1[v][a]" : "[g][c]concat=n=2:v=1:a=0[v]";
  if (!o.cards) { // pure recording (Evgeni 2026-12-04: "just pure recording. ill put details in the description")
    v = v.replace(/,drawtext=[^\[]*(?=\[g\];)/, ""); c = ""; cat = audio ? "[g]null[v];[ga]anull[a]" : "[g]null[v]";
  }
  const enc = nvenc() ? ["-c:v", "h264_nvenc", "-preset", "p5", "-rc", "vbr", "-cq", "20", "-b:v", "0"] : ["-c:v", "libx264", "-preset", "medium", "-crf", "19"];
  const r = spawnSync(FF, ["-y", "-hide_banner", "-loglevel", "error", "-i", video, "-filter_complex", v + c + a + cat, "-map", "[v]", ...(audio ? ["-map", "[a]", "-c:a", "aac", "-b:a", "192k"] : []),
    ...enc, "-movflags", "+faststart", out], { windowsHide: true, encoding: "utf8" });
  if (r.status !== 0) throw new Error("ffmpeg: " + r.stderr);
  return out;
}

function scan(video) {
  const runs = require("./runs.js");
  return runs.attempts(runs.barSeries(video, arg("--window") ? arg("--window").split(",").map(Number) : null));
}

if (require.main === module) {
  const video = process.argv[2];
  if (!video || !fs.existsSync(video)) { console.log(fs.readFileSync(__filename, "utf8").split("\n").slice(0, 3).join("\n")); process.exit(1); }
  const o = { title: arg("--title"), by: arg("--by"), credits: arg("--credits"), cards: has("--cards"), window: arg("--window") ? arg("--window").split(",").map(Number) : null }, base = video.replace(/\.[^.]+$/, "");
  if (has("--scan") || has("--auto")) {
    const at = scan(video), clears = at.filter(r => r.beaten && r.mode === "normal");
    for (const r of at) console.log(`  at ${r.start.toFixed(1)} s: ${r.beaten ? "BEATEN" : "died at " + r.pct.toFixed(1) + "%"} after ${r.secs.toFixed(1)} s (${r.mode})`);
    if (has("--scan")) process.exit(0);
    if (!clears.length) { console.log(`no clear in ${path.basename(video)} (${at.length} attempts): nothing cut`); process.exit(0); }
    const outs = clears.map((r, i) => cut(video, Math.max(0, r.start - 0.5), r.start + r.secs + 3, `${base} clean${clears.length > 1 ? " " + (i + 1) : ""}.mp4`, o));
    console.log("cut: " + outs.join(" | "));
  } else {
    const from = +arg("--from"), to = +arg("--to");
    if (!(to > from)) { console.log("need --auto, --scan, or --from S --to S"); process.exit(1); }
    console.log("cut: " + cut(video, from, to, arg("--out", base + " cut.mp4"), o));
  }
}
module.exports = { cut, scan };
