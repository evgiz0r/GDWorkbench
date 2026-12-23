// A finished level in real GD: pictures and frame rate, stretch by stretch (the probe mod plays the route; GD must be closed first).
//   node tools/gdshots.js prep <level.gdlvl> [--every 2.5 | --at t1,t2,...]    -> <level>.shots.json, the events file with the shots
//   node tools/probe.js play file:<level> --launch                              the frame-rate run (no shots: a shot costs a frame)
//   node tools/probe.js play file:<level> --events <level>.shots.json --launch  the picture run
//   node tools/gdshots.js fps <attempt.jsonl> [--cuts 0:clockwork,6.37:papercut,...]   fps per stretch (needs mod v0.12.0 frame lines)
//   node tools/gdshots.js pics <attempt.jsonl> --out <dir>                      the shots as JPEGs named by their second (ffmpeg)
// Compare the JPEGs with `node tools/wbshots.js <level> --route <level>.planned.json --at <the same seconds> --out sheet.png`.
// PLAYS GD: only with Evgeni's go. The pictures hold RobTop's art: local/ or the project files, never git.
"use strict";
const fs = require("fs"), path = require("path"), cp = require("child_process");
const [cmd, file, ...rest] = process.argv.slice(2), opt = (k, d) => { const i = rest.indexOf(k); return i >= 0 ? rest[i + 1] : d; };
const lines = f => fs.readFileSync(f, "utf8").split("\n").filter(Boolean).map(s => { try { return JSON.parse(s); } catch (e) { return null; } }).filter(Boolean);

// the frames of an attempt cut at the given seconds -> [{ from, to, name, fps, low, over20, over33 }]
function fps(L, cuts) {
  const fr = L.filter(q => q.t === "frame").slice(5), end = fr.length ? fr[fr.length - 1].n / 240 : 0;
  return cuts.map((c, i) => { const to = i + 1 < cuts.length ? cuts[i + 1].t : Infinity, us = fr.filter(q => q.n / 240 >= c.t && q.n / 240 < to).map(q => q.us).sort((a, b) => a - b);
    if (!us.length) return null; const at = p => us[Math.min(us.length - 1, Math.floor(p * us.length))];
    return { from: c.t, to: Math.min(to, end), name: c.name, frames: us.length, fps: Math.round(1e6 / at(0.5)), low: Math.round(1e6 / at(0.99)), over20: us.filter(v => v > 20000).length, over33: us.filter(v => v > 33000).length }; }).filter(Boolean);
}

if (require.main === module) {
  if (cmd === "prep") {
    const { GD, readGdlvl } = require("./io.js"), level = readGdlvl(file).level, events = JSON.parse(fs.readFileSync(file.replace(/\.gdlvl$/, ".planned.json"), "utf8")).events;
    const run = GD.run(GD.makeWorld(level.objects, level.header), events), len = run.path.length / 240, every = +opt("--every", 2.5);
    const at = opt("--at") ? opt("--at").split(",").map(Number) : Array.from({ length: Math.floor((len - 0.3) / every) }, (_, i) => +(1 + i * every).toFixed(2)).filter(t => t < len - 0.3);
    const shots = at.map(t => Math.round(t * 60) * 4), out = file.replace(/\.gdlvl$/, ".shots.json");
    fs.writeFileSync(out, JSON.stringify({ events, watch: { groups: [], every: 24, shots, half: true } }));
    console.log(`${out}: ${shots.length} shots over ${len.toFixed(1)} s; the sim ${run.done ? "clears" : "DIES at " + len.toFixed(2) + " s"}`);
  } else if (cmd === "fps") {
    const L = lines(file), cuts = (opt("--cuts") || "0:all").split(",").map(s => { const [t, name] = s.split(":"); return { t: +t, name }; }), ld = L.find(q => q.t === "load") || L.find(q => q.t === "start") || {};
    console.log(`load ${ld.ms ?? ld.load_ms ?? "?"} ms, ${ld.objects ?? "?"} objects`);
    const rows = fps(L, cuts); if (!rows.length) console.log("no frame lines (probe mod before v0.12.0?)");
    for (const r of rows) console.log(`${r.from.toFixed(1).padStart(6)}-${r.to.toFixed(1).padEnd(6)} ${String(r.name).padEnd(11)} fps ${String(r.fps).padStart(4)}, 1% low ${String(r.low).padStart(4)}, frames over 20 ms ${r.over20} / 33 ms ${r.over33} of ${r.frames}`);
  } else if (cmd === "pics") {
    const out = opt("--out", path.join("local", "shots", "gd")), shots = lines(file).filter(q => q.t === "shot"); fs.mkdirSync(out, { recursive: true });
    for (const s of shots) { const src = path.isAbsolute(s.file) ? s.file : path.join(path.dirname(file), "..", s.file), raw = fs.existsSync(src) ? src : path.join(path.dirname(file), "shots", path.basename(s.file));
      const to = path.join(out, `gd_${(s.n / 240).toFixed(2).padStart(6, "0")}.jpg`), p = cp.spawnSync("ffmpeg", ["-y", "-v", "error", "-f", "rawvideo", "-pix_fmt", "rgba", "-s", `${s.w}x${s.h}`, "-i", raw, "-q:v", "3", to], { windowsHide: true, encoding: "utf8" });
      if (p.status) console.log(`${raw}: ${(p.stderr || p.error || "").toString().slice(0, 200)}`); }
    console.log(`${shots.length} shots -> ${out}`);
  } else { console.log("node tools/gdshots.js prep <level> | fps <attempt.jsonl> [--cuts ...] | pics <attempt.jsonl> --out <dir>"); process.exit(1); }
}
module.exports = { fps };
