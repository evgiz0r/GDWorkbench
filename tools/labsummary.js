// node tools/labsummary.js [--since <ISO date>] [--dry]   -- one summary per probe-mod run of our own labs into knowledge/labs/
//   Evgeni 2026-11-29: keep what the labs taught in git ("the labs i guess"), numbers and findings only. Reads every attempt log
//   of a GDLM lab level (GDLM 77-89: name matches "lab" or a levels/**/*.probe.json of that name) from the probe mod's attempts
//   folder, local/labs/*/ and tower_lab_run*/ (duplicates by file name counted once), groups each level's attempts into runs
//   (attempts less than 10 min apart), and writes knowledge/labs/<lab key>_<YYYYMMDD-HHMM>.json:
//     {lab, level, run, attempts: [{file, wall, playback, practice, ticks, presses, result, death: {tick, x, y, obj}}],
//      compare: {tool, lines}}   -- compare = the right vs tool on the run's first playback attempt (labvs.js for station labs,
//      towervs.js for GDLM 84-86, fxvs.js for GDLM 82), its printed rows as text (numbers only: game vs sim per station).
//   No level text, no pictures, no raw ticks. An existing run file is left alone (re-run with --force to rewrite it).
//   LABS.md; later runs add to it: run this after each lab run.
const fs = require("fs"), path = require("path"), { spawnSync } = require("child_process");
const ROOT = path.join(__dirname, ".."), OUT = path.join(ROOT, "knowledge", "labs");
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf(k); return i < 0 ? d : a[i + 1]; };
const P = require("./probe.js");
const since = opt("--since") ? Date.parse(opt("--since")) : 0, force = a.includes("--force"), dry = a.includes("--dry");

// the lab levels and their probe files
const probes = [];
for (const d of ["levels", "levels/lab"]) { const dd = path.join(ROOT, d); if (!fs.existsSync(dd)) continue;
  for (const f of fs.readdirSync(dd).filter(f => f.endsWith(".probe.json"))) {
    try { const j = JSON.parse(fs.readFileSync(path.join(dd, f), "utf8")); if (j.level) probes.push({ level: j.level, file: path.join(d, f) }); } catch (e) {} } }
const probeOf = lv => probes.find(p => p.level === lv);
const isLab = lv => (/^GDLM (7[7-9]|8\d|1\d\d)\b/.test(lv) && (/lab|tower/i.test(lv) || probeOf(lv))) || (/^GDLM \D/.test(lv) && /\blab\b/i.test(lv) && !!probeOf(lv));   // + unnumbered labs (GDLM options lab, 2026-12-12)
// every log file once
const seen = new Map();
const addDir = d => { if (!fs.existsSync(d)) return; for (const f of fs.readdirSync(d)) {
  const p = path.join(d, f);
  if (fs.statSync(p).isDirectory()) { if (/^(lives|tower|lab)/i.test(f) || d === path.join(ROOT, "local", "labs")) addDir(p); continue; }
  if (/^\d+_GDLM_.*\.jsonl$/.test(f) && !seen.has(f)) seen.set(f, p); } };
addDir(P.defaultDir()); addDir(path.join(ROOT, "local", "labs"));
for (const f of fs.readdirSync(ROOT).filter(f => /^tower_lab_run/.test(f))) addDir(path.join(ROOT, f));
// read the start / end lines (cheap: no tick parsing beyond counting)
const atts = [];
for (const [f, p] of seen) {
  const txt = fs.readFileSync(p, "utf8"), lines = txt.split(/\r?\n/);
  let start = null, end = null, death = null, ticks = 0, presses = 0;
  for (const l of lines) { if (!l) continue; const c = l.charCodeAt(6);
    if (l.startsWith('{"t":"tick"')) { ticks++; continue; }
    try { const j = JSON.parse(l); if (j.t === "start") start = j; else if (j.t === "end") end = j; else if (j.t === "death") death = j; else if (j.t === "btn" && j.down) presses++; } catch (e) {} void c; }
  if (!start || !isLab(start.level) || start.wall_ms < since) continue;
  atts.push({ file: f, path: p, level: start.level, wall: new Date(start.wall_ms).toISOString(), wall_ms: start.wall_ms, playback: start.playback, practice: start.practice,
    ticks, presses, result: end ? end.result : "unknown", death: death ? { tick: death.n, x: +(+death.x).toFixed(1), y: +(+death.y - 90).toFixed(1), obj: death.obj } : null });
}
atts.sort((x, y) => x.wall_ms - y.wall_ms);
// runs: one level's attempts less than 10 min apart
const runs = [];
for (const t of atts) { const r = runs.find(r => r.level === t.level && t.wall_ms - r.last < 600e3); if (r) { r.atts.push(t); r.last = t.wall_ms; } else runs.push({ level: t.level, atts: [t], last: t.wall_ms }); }
fs.mkdirSync(OUT, { recursive: true });
let wrote = 0;
for (const r of runs) {
  const key = r.level.replace(/^GDLM /, "gdlm_").replace(/[^A-Za-z0-9]+/g, "_").toLowerCase(), d = new Date(r.atts[0].wall_ms);
  const stamp = d.toISOString().slice(0, 16).replace(/[-:]/g, "").replace("T", "-");
  const out = path.join(OUT, `${key}_${stamp}.json`);
  if (fs.existsSync(out) && !force) continue;
  const pr = probeOf(r.level), first = r.atts.find(t => t.playback) || r.atts[0], num = +((/^GDLM (\d+)/.exec(r.level) || [])[1] || 0);
  let compare = null;
  if (pr) { const tool = num === 82 ? "fxvs.js" : num === 112 ? "drawervs.js" : num >= 84 && num <= 86 ? "towervs.js" : "labvs.js";
    const q = spawnSync(process.execPath, [path.join(__dirname, tool), pr.file, first.path], { cwd: ROOT, encoding: "utf8", windowsHide: true, maxBuffer: 1 << 26, timeout: 300e3 });
    const lines = String(q.stdout || "").split(/\r?\n/).filter(l => l.trim() && !/^heavy|^!!!/.test(l)).map(l => l.replace(/[A-Z]:\\[^ ]*\\/g, "").slice(0, 300));
    compare = { tool, probe: pr.file, rc: q.status, lines: lines.slice(0, 120) }; }
  const doc = { lab: key, level: r.level, run: stamp, attempts: r.atts.map(({ path: _p, wall_ms: _w, ...t }) => t), compare };
  if (!dry) fs.writeFileSync(out, JSON.stringify(doc, null, 1));
  wrote++; console.log(`${path.relative(ROOT, out)}: ${r.atts.length} attempts, ${r.atts.filter(t => t.result === "complete").length} complete${compare ? `, ${compare.tool} ${compare.lines.length} rows` : ""}`);
}
console.log(`${wrote} run summaries written (${runs.length} runs, ${atts.length} lab attempts)`);
