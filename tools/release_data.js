// node tools/release_data.js [--shots] [--out <dir>]   -- the release progress page's data (RELEASE.md)
// knowledge/release_levels.json (the 5 release levels: goal, song, stage, done / open, shots, links) + each level file's
// last commit -> <out>/data.json (default release/). --shots renders each shot with tools/thumb.js --at (the viewer's game
// look, our levels only: no GD art in the cloud), or crops a picture a level's thread made ({img, crop}) -> <out>/shots/<id>_<i>.jpg (480 wide). Then republish release/page.html
// with files {"data.json": ..., "shots/<id>_<i>.jpg": ...} (RELEASE.md "Refresh"). Test: node tests/release_page.js.
"use strict";
const fs = require("fs"), path = require("path"), cp = require("child_process"), ROOT = path.join(__dirname, "..");
const git = a => { try { return cp.execFileSync("git", a, { cwd: ROOT, encoding: "utf8", windowsHide: true }).trim(); } catch (e) { return ""; } };

function build(outDir, shots) {
  try { cp.spawnSync(process.execPath, [path.join(__dirname, "examples_sync.js")], { stdio: "inherit", windowsHide: true }); } catch (e) {}   // examples/release/ follows the release files
  const R = require("./privlinks.js").resolve(JSON.parse(fs.readFileSync(path.join(ROOT, "knowledge", "release_levels.json"), "utf8")));   // "link:<key>" -> the private URLs (local/private_links.json, never in git)
  for (const L of R.levels) {
    const f = L.level && /\.(gdlvl|json)$/.test(L.level.split(" ")[0]) ? L.level.split(" ")[0] : null;
    if (f && fs.existsSync(path.join(ROOT, f))) {
      const c = git(["log", "-1", "--format=%h|%aI|%s", "--", f]).split("|");
      L.commit = { hash: c[0], at: c[1], msg: (c[2] || "").slice(0, 90) };
    }
    L.pics = [];
    const S = L.shots || [], byFile = {};
    S.forEach((s, i) => { if (s.file) (byFile[s.file] = byFile[s.file] || []).push(i); });
    if (shots) S.forEach((s, i) => {   // a picture a thread already made: crop + scale (skipped where the file is missing)
      if (!s.img || !fs.existsSync(s.img)) return; const dst = path.join(outDir, `shots/${L.id}_${i}.jpg`), c = s.crop;
      fs.mkdirSync(path.dirname(dst), { recursive: true });
      cp.spawnSync("ffmpeg", ["-y", "-loglevel", "error", "-i", s.img, "-vf", (c ? `crop=${c[2]}:${c[3]}:${c[0]}:${c[1]},` : "") + "scale=480:-2", "-q:v", "4", dst], { windowsHide: true });
    });
    if (shots) for (const [file, idx] of Object.entries(byFile)) {
      // one page render per file, every time at once (single-time renders came out on the wrong frame)
      const tmp = fs.mkdtempSync(path.join(require("os").tmpdir(), "rel-"));
      const r = cp.spawnSync(process.execPath, [path.join(ROOT, "tools", "thumb.js"), path.join(ROOT, file), "--at", idx.map(i => S[i].t).join(","), "--size", "960x540", "--out", tmp], { encoding: "utf8", windowsHide: true });
      for (const i of idx) {
        const png = path.join(tmp, "cands", `t${(+S[i].t).toFixed(2).padStart(6, "0")}.png`), dst = path.join(outDir, `shots/${L.id}_${i}.jpg`);
        if (!fs.existsSync(png)) { console.error("shot failed: " + L.id + " " + S[i].t + " s " + (r.stderr || "").slice(-300)); continue; }
        fs.mkdirSync(path.dirname(dst), { recursive: true });
        cp.spawnSync("ffmpeg", ["-y", "-loglevel", "error", "-i", png, "-vf", "scale=480:-2", "-q:v", "4", dst], { windowsHide: true });
      }
    }
    S.forEach((s, i) => { const name = `shots/${L.id}_${i}.jpg`; if (fs.existsSync(path.join(outDir, name))) L.pics.push({ src: name, cap: s.cap, t: s.t }); });
  }
  return Object.assign(R, { at: new Date().toISOString(), commit: git(["log", "-1", "--format=%h"]), mains: mainsOf() });
}
// the main levels' solver data for the release (Evgeni 2026-11-29: "push the main level solver data as well for the release -
// two most difficult sections, time solved, difficulty"): numbers only, from showcase/mains.js (tools/showcase_mains.js)
function mainsOf() {
  const f = path.join(ROOT, "showcase", "mains.js"); if (!fs.existsSync(f)) return null;
  const ctx = { window: {} }; require("vm").runInNewContext(fs.readFileSync(f, "utf8"), ctx);
  const NAMES = require("./mains.js").NAMES || {};
  return Object.entries(ctx.window.MAINS || {}).map(([n, m]) => ({ n: +n, name: NAMES[n] || "official " + n, seconds: m.seconds, presses: m.presses,
    diff: m.diff, cpu: m.solveCpu, secs: m.solve, mode: m.solveMode, solvedAt: m.solveAt, current: m.solveVer ? m.solveVer.current : null, why: m.solveVer ? m.solveVer.why : null,
    sections: m.hardSecs })).sort((a, b) => a.n - b.n);
}
module.exports = { build };
if (require.main === module) {
  const a = process.argv.slice(2), i = a.indexOf("--out"), out = i >= 0 ? a[i + 1] : path.join(ROOT, "release");   // release/data.json carries the private links: gitignored
  fs.mkdirSync(out, { recursive: true });
  const D = build(out, a.includes("--shots"));
  fs.writeFileSync(path.join(out, "data.json"), JSON.stringify(D, null, 1));
  console.log(`wrote ${path.join(out, "data.json")}: ${D.levels.length} levels, ${D.levels.reduce((n, l) => n + l.pics.length, 0)} pictures`);
}
