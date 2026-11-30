// node tools/brightness.js <level.gdlvl> [--at 2,10,30 | --n 8] [--json]  -- is a level too dark to see its deco?
//   Evgeni, GDLM 95 v1 in GD (2026-11-30): "everything is too dark, the deco is hard to see with this". No colour check had
//   caught it (tools/roles.js checks contrast between roles, not how dark the whole picture is), so this one looks at the
//   picture: frames as the viewer draws them (tools/shoot.js, game look), at n moments through the level (or --at), and per
//   frame the mean luma (0-255), the spread (p90 - p10) and the share of near-black pixels (luma < 35).
//   DARK  = mean under 55, or over 60% near-black: the scene reads as a black screen
//   FLAT  = spread under 25: everything is one value, so deco does not stand out from the sky (v1: 0-17; v2's ship part in
//           open sky with clouds: 29-35, readable)
//   Thresholds set on GDLM 95 v1 (DARK on every frame, the note) against v2 (brightened, no flag); a soft check: report.js /
//   score.js may show it as a warning, never a gate.
"use strict";
if (require.main === module) require("./heavy.js").claim();
const fs = require("fs"), path = require("path"), cp = require("child_process"), os = require("os");
const ROOT = path.join(__dirname, "..");
const LIMIT = { mean: 55, black: 0.6, spread: 25 };
function measure(level, o = {}) {
  const { readGdlvl } = require("./io.js");
  let times = o.at;
  if (!times) { const lv = readGdlvl(level), xs = [...lv.levelStr.matchAll(/;1,\d+,2,(-?[\d.]+)/g)].map(m => +m[1]);
    const T = Math.max(...xs) / 311.58, n = o.n || 8; times = Array.from({ length: n }, (_, i) => +((i + 0.5) * T / n).toFixed(2)); }
  const out = fs.mkdtempSync(path.join(os.tmpdir(), "bright-"));
  const r = cp.spawnSync(process.execPath, [path.join(__dirname, "shoot.js"), level, "--at", times.join(","), "--out", out],
    { encoding: "utf8", windowsHide: true, timeout: 20 * 60 * 1000 });
  if (r.status !== 0) throw new Error("shoot.js failed: " + (r.stderr || r.stdout).slice(-400));
  const py = `import sys,json\nfrom PIL import Image\nres=[]\nfor f in sys.argv[1:]:\n  im=Image.open(f).convert('L').resize((480,270))\n  px=sorted(im.getdata());n=len(px)\n  res.append([f,sum(px)/n,px[int(n*.9)]-px[int(n*.1)],sum(1 for v in px if v<35)/n])\nprint(json.dumps(res))`;
  const files = fs.readdirSync(out).filter(f => f.endsWith(".png")).sort().map(f => path.join(out, f));
  const q = cp.spawnSync(process.platform === "win32" ? "python" : "python3", ["-c", py, ...files], { encoding: "utf8", windowsHide: true });
  if (q.status !== 0) throw new Error("python failed: " + q.stderr.slice(-300));
  const rows = JSON.parse(q.stdout).map(([f, mean, spread, black], i) => {
    const flags = []; if (mean < LIMIT.mean || black > LIMIT.black) flags.push("DARK"); if (spread < LIMIT.spread) flags.push("FLAT");
    return { t: times[i], mean: Math.round(mean), spread: Math.round(spread), black: +black.toFixed(2), flags, file: f }; });
  return { rows, dark: rows.filter(r => r.flags.length).length, n: rows.length, dir: out };
}
module.exports = { measure, LIMIT };
if (require.main === module) {
  const a = process.argv.slice(2), opt = k => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : null; };
  if (!a[0] || a[0].startsWith("--")) { console.log(fs.readFileSync(__filename, "utf8").split("\n").filter(l => l.startsWith("//")).join("\n")); process.exit(1); }
  const r = measure(a[0], { at: opt("--at") ? opt("--at").split(",").map(Number) : null, n: +(opt("--n") || 8) });
  if (a.includes("--json")) console.log(JSON.stringify(r, null, 1));
  else { for (const q of r.rows) console.log(`${(q.flags.join(" ") || "ok").padEnd(9)} t ${String(q.t).padStart(6)} s  mean ${q.mean}  spread ${q.spread}  near-black ${Math.round(q.black * 100)}%`);
    console.log(`${r.dark} of ${r.n} frames too dark or flat; frames in ${r.dir}`); }
}
