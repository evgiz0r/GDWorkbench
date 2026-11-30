// node tools/toolcheck.js [--json]
//   Which outside programs this computer has, each marked required or optional with what it unlocks and how to get it
//   (SETUP.md "What to install"). tools/setup.js prints the same as its "tool:" lines. Read-only: it only runs
//   "<program> --version"-style probes, never installs anything.
//   The list is TOOLS below; a new tool that needs an outside program adds a row here AND in SETUP.md's table
//   (tests/toolcheck.js checks every id is in SETUP.md).
const fs = require("fs"), path = require("path"), cp = require("child_process");
const ROOT = path.join(__dirname, "..");
const run = (cmd, a) => { try { return cp.spawnSync(cmd, a, { encoding: "utf8", windowsHide: true, timeout: 20000 }); } catch (e) { return { status: -1 }; } };
const okRun = (cmd, a) => run(cmd, a).status === 0;
const firstLine = r => ((r.stdout || "") + (r.stderr || "")).trim().split("\n")[0].slice(0, 80);

// the Python the tools call: they spawn "python" (Windows); on Linux / macOS often only "python3" exists
let PY;
function python() {
  if (PY !== undefined) return PY;
  PY = null;
  for (const c of [process.env.PYTHON, "python", "python3"].filter(Boolean)) {
    const r = run(c, ["--version"]); if (r.status === 0 && /Python 3/.test(firstLine(r))) { PY = { cmd: c, ver: firstLine(r) }; break; }
  }
  return PY;
}
const pyHas = mod => { const p = python(); return !!p && okRun(p.cmd, ["-c", "import " + mod]); };

function browser() {   // the browsers tools/headless.js looks for (same list, read from its source)
  const src = fs.readFileSync(path.join(__dirname, "headless.js"), "utf8");
  const list = (src.match(/"(?:[A-Z]:)?\/[^"]+(?:msedge|chrome|chromium)(?:\.exe)?"/g) || []).map(x => x.slice(1, -1));
  try { for (const d of fs.readdirSync("/opt/pw-browsers")) if (/^chromium-\d+$/.test(d)) list.push(`/opt/pw-browsers/${d}/chrome-linux64/chrome`); } catch (e) {}
  return list.find(f => fs.existsSync(f)) || null;
}

function gdGame() { try { const g = require("./gdpaths.js"); return g.found && g.found.game ? g.GAME : null; } catch (e) { return null; } }

const TOOLS = [
  { id: "node", need: "required", what: "everything: every tool, the solver, the viewer's server",
    get: "Node.js 18+ (LTS) from nodejs.org; no npm install needed",
    check: () => { const m = +process.versions.node.split(".")[0]; return { ok: m >= 18, detail: "v" + process.versions.node }; } },
  { id: "git", need: "required", what: "the caches are keyed by the commit that last touched the physics; pull / push",
    get: "git-scm.com; clone with git, not a zip",
    check: () => { const r = run("git", ["--version"]); return { ok: r.status === 0, detail: r.status === 0 ? firstLine(r) : "" }; } },
  { id: "gd", need: "required", what: "the main levels, GD's art and songs in the viewer (read from your game, never copied)",
    get: "Geometry Dash 2.2 on Steam; node tools/setup.js finds it",
    check: () => { const g = gdGame(); return { ok: !!g, detail: g || "not found (node tools/setup.js --game <folder>)" }; } },
  { id: "ffmpeg", need: "optional", what: "beat grids of new songs (beats.js), videos (video.js), screen recordings and their analysis (record.sh, track.py, whiteframes.py)",
    get: "ffmpeg.org, or winget install Gyan.FFmpeg (Windows), brew install ffmpeg, apt install ffmpeg; env FFMPEG / FFPROBE if not on PATH",
    check: () => { const c = process.env.FFMPEG || "ffmpeg", r = run(c, ["-version"]), p = run(process.env.FFPROBE || "ffprobe", ["-version"]);
      return { ok: r.status === 0 && p.status === 0, detail: r.status === 0 ? firstLine(r) + (p.status === 0 ? "" : " (ffprobe missing)") : "" }; } },
  { id: "browser", need: "optional", what: "pictures and videos of levels (shoot.js, levelmap.js, thumb.js, video.js, compare_frames.js): headless Edge / Chrome / Chromium",
    get: "Edge (built into Windows) or Chrome; in a Linux container Playwright's Chromium under /opt/pw-browsers",
    check: () => { const b = browser(); return { ok: !!b, detail: b || "" }; } },
  { id: "python", need: "optional", what: "the .py helpers: contact sheets for the visual judge and compare pages, recording analysis",
    get: "Python 3.10+ from python.org (Windows: tick \"Add to PATH\" so `python` works); env PYTHON to pick one",
    check: () => { const p = python(); return { ok: !!p, detail: p ? p.ver + " (" + p.cmd + ")" : "" }; } },
  { id: "numpy", need: "optional", what: "recording analysis (track.py, whiteframes.py, rot_video.py), songpos.py / songsteps.py, the deco taste features",
    get: "pip install numpy", check: () => ({ ok: pyHas("numpy") }) },
  { id: "pillow", need: "optional", what: "every picture sheet the .py helpers draw (contactsheet.py, compare_sheets.py, design cards)",
    get: "pip install pillow", check: () => ({ ok: pyHas("PIL") }) },
  { id: "demucs", need: "optional", what: "song stems for a NEW song (stems.js: where drums / vocals come in); the stems of the songs we use are already in git",
    get: "pip install torch --index-url https://download.pytorch.org/whl/cpu, then pip install demucs soundfile (~1 GB)",
    check: () => ({ ok: pyHas("demucs") && pyHas("torch") }) },
  { id: "playwright", need: "optional", what: "a few art labs (svg2gd.js, artlab.js, bgconcepts.js, sketchshot.js) and the browser tests (tests/draw_page.js, viewer_draw.js, ...)",
    get: "npm install playwright (in the repo folder or globally), then npx playwright install chromium",
    check: () => { try { require.resolve("playwright", { paths: [ROOT, process.cwd()] }); return { ok: true }; } catch (e) { return { ok: false }; } } },
  { id: "geode", need: "optional", what: "the GDLM Probe mod: Claude plays a level in the real game and logs every tick (probe.js play), labs from file, install while GD runs (Windows)",
    get: "Geode loader from geode-sdk.org (6.0+), then our mod: tools\\geode_build.cmd --install (GEODE.md), or a .geode the owner gives you, in <GD>/geode/mods/",
    check: () => { const g = gdGame(); if (!g) return { ok: false, detail: "no GD" };
      const loader = fs.existsSync(path.join(g, "Geode.dll")) || fs.existsSync(path.join(g, "geode")), mod = fs.existsSync(path.join(g, "geode", "mods", "gdlm.probe.geode"));
      return { ok: loader && mod, detail: !loader ? "Geode not installed" : mod ? "Geode + gdlm.probe" : "Geode, but no gdlm.probe mod" }; } },
  { id: "powershell", need: "optional", what: "Windows only: the input and sound loggers of record.sh (inputlog.ps1, audiolog.ps1) and the keyboard bot (bot.js)",
    get: "built into Windows", check: () => ({ ok: process.platform === "win32" && okRun("powershell", ["-NoProfile", "-Command", "exit 0"]), detail: process.platform === "win32" ? "" : "not Windows" }) },
  { id: "apikey", need: "optional", what: "visualjudge.js review on its own (a Haiku look at a level's frames, ~$0.001); without it a Claude session does the review",
    get: "env ANTHROPIC_API_KEY", check: () => ({ ok: !!process.env.ANTHROPIC_API_KEY }) },
];

function checkAll() { return TOOLS.map(t => { let r; try { r = t.check(); } catch (e) { r = { ok: false, detail: String(e.message || e) }; }
  return { id: t.id, need: t.need, ok: !!r.ok, detail: r.detail || "", what: t.what, get: t.get }; }); }

module.exports = { TOOLS, checkAll };

if (require.main === module) {
  const rows = checkAll();
  if (process.argv.includes("--json")) { console.log(JSON.stringify(rows, null, 1)); process.exit(0); }
  for (const r of rows) console.log(`${r.ok ? "ok  " : r.need === "required" ? "MISS" : "--  "} ${r.id.padEnd(10)} ${r.need.padEnd(8)} ${r.ok ? r.detail : "-> " + r.get}\n${" ".repeat(25)}${r.what}`);
  const miss = rows.filter(r => !r.ok && r.need === "required");
  console.log(miss.length ? `\n${miss.length} required missing: ${miss.map(r => r.id).join(", ")}` : "\nall required tools found; '--' rows are optional (SETUP.md \"What to install\")");
}
