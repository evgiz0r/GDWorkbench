// tools/camprobe.js -- GD's real camera over a stretch of a level, measured by the probe mod, against our sim's view.
// (Evgeni 2026-12-04 on HouseAdventure's ball room: "the ball gameplay is now too down", "the pc also moves off screen when
// zooming": our viewer framed both right, GD did not; knowledge/camera_gd.md.)
//
// usage: node tools/camprobe.js make <level.gdlvl> --from <s> --to <s> [--every 0.25] [--shots 2] [--route r.json]
//            (route: the saved solution, else --route, else the build's planned presses beside the level)
//            -> <level>.camprobe.json beside the level: its saved route + a probe "watch" block (camera every --every s of
//               route ticks, a screenshot every --shots s). Then, with GD CLOSED, on the PC:
//               node tools/probe.js play file:<level.gdlvl> --events <level>.camprobe.json --launch
//        node tools/camprobe.js read <level.gdlvl> [attempt.jsonl] [--png]
//            -> the last probe attempt's camera rows (lt, player x / y, cam x / y, zoom, offsets) beside the sim's view at the
//               same tick (tools/sceneview.js), into knowledge/labs/<base>_cam.jsonl (numbers only, committed);
//               --png: the screenshots as PNGs in local/camprobe/<base>/ (GD's art: never committed).
const fs = require("fs"), path = require("path"), cp = require("child_process");

const arg = (k, d) => { const i = process.argv.indexOf(k); return i < 0 ? d : process.argv[i + 1]; };
const base = (lvl) => path.basename(lvl).replace(/\.gdlvl$/, "");
const probeFile = (lvl) => lvl.replace(/\.gdlvl$/, ".camprobe.json");

function route(lvl) {
  const { levelOf } = require("./shoot.js");
  const L = levelOf(lvl);
  const rf = arg("--route", null);
  let sol = rf ? JSON.parse(fs.readFileSync(rf, "utf8")) : L.solution || require("./solutions.js").get(L.levelStr, true);
  if (Array.isArray(sol)) sol = { events: sol };
  // a level the deco passes changed after its solve (objopt, resign) keeps its build's planned presses beside it
  const pl = lvl.replace(/\.gdlvl$/, ".planned.json");
  if ((!sol || !sol.events) && fs.existsSync(pl)) { const ev = require("./planned.js").plannedEvents(L.name || "", lvl); if (ev) sol = { events: ev }; }
  if (!sol || !sol.events) throw new Error("no saved route: node tools/solutions.js " + lvl);
  const { GD } = require("./io.js");
  const lv = GD.parseLevel(L.levelStr), w = GD.makeWorld(lv.objects, lv.header);
  return { L, GD, lv, sol, run: GD.run(w, sol.events) };
}

// a route tick for each level time: the run's own clock (time warp included) where it has one, else tick / 240
function tickAt(run, t) {
  const p = run.path;
  for (let i = 0; i < p.length; i++) { const lt = p[i].lt != null ? p[i].lt : p[i].t != null ? p[i].t : i / 240; if (lt >= t) return i; }
  return p.length - 1;
}

function make(lvl) {
  const from = +arg("--from", 0), to = +arg("--to", 1e9), every = +arg("--every", 0.25), shotEvery = +arg("--shots", 2);
  const { sol, run } = route(lvl);
  const t0 = tickAt(run, from), t1 = tickAt(run, to);
  const ticks = [], shots = [];
  for (let t = from; t <= to + 1e-9 && tickAt(run, t) <= t1; t += every) ticks.push(tickAt(run, t));
  for (let t = from; t <= to + 1e-9; t += shotEvery) shots.push(tickAt(run, t));
  const out = { level: base(lvl), from, to, events: sol.events, watch: { groups: [], ticks: [...new Set(ticks)], shots: [...new Set(shots)], half: true } };
  fs.writeFileSync(probeFile(lvl), JSON.stringify(out));
  console.log(`${probeFile(lvl)}: ticks ${t0}-${t1}, ${out.watch.ticks.length} camera rows, ${out.watch.shots.length} shots`);
  console.log(`next (PC, GD closed): node tools/probe.js play file:${lvl} --events ${probeFile(lvl)} --launch`);
}

function read(lvl) {
  const dir = (() => { const b = process.env.LOCALAPPDATA || path.join(require("os").homedir(), "AppData", "Local");
    return path.join(b, "GeometryDash", "geode", "mods", "gdlm.probe", "attempts"); })();
  const pos = process.argv.slice(4).filter((a) => !a.startsWith("--"));
  const file = pos[0] || fs.readdirSync(dir).filter((f) => f.endsWith(".jsonl")).sort().map((f) => path.join(dir, f)).pop();
  const lines = fs.readFileSync(file, "utf8").split("\n").filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean);
  const tick = new Map(lines.filter((o) => o.t === "tick").map((o) => [o.n, o]));
  let view = null;
  try { const SV = require("./sceneview.js"), R = route(lvl); view = (n) => { try { return SV.viewAt ? SV.viewAt(R, n) : null; } catch { return null; } }; } catch {}
  // the mod writes "objs" rows (camera with zoom and offsets) only when the watch block names groups; with none
  // (2026-12-04, HouseAdventure run 2: 0 rows) fall back to the tick rows at the probe file's watch ticks: their "cam" is
  // the camera's x, y only, so zoom and offsets are null there
  let src = lines.filter((o) => o.t === "objs");
  if (!src.length) {
    let want = null; try { want = new Set(JSON.parse(fs.readFileSync(probeFile(lvl), "utf8")).watch.ticks); } catch {}
    src = lines.filter((o) => o.t === "tick" && o.cam && (want ? want.has(o.n) : o.n % 60 === 0));
  }
  const rows = src.map((o) => {
    const k = tick.get(o.n) || {}, p = k.p || [];
    const r = { n: o.n, lt: +o.lt.toFixed(3), px: p[0], py: p[1], mode: p[3], cam: o.cam.slice(0, 2), zoom: o.cam.length > 2 ? o.cam[2] : null, off: o.cam.length > 5 ? o.cam.slice(4, 6) : null };
    const v = view && view(o.n); if (v) r.sim = v;
    return r; });
  const out = path.join("knowledge", "labs", base(lvl) + "_cam.jsonl");
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, rows.map((r) => JSON.stringify(r)).join("\n") + "\n");
  for (const r of rows) console.log(`${r.lt.toFixed(2).padStart(7)} s  player ${(r.px ?? NaN).toFixed(0)},${(r.py ?? NaN).toFixed(0)}  cam ${r.cam.map((v) => v.toFixed(0)).join(",")}  zoom ${r.zoom == null ? "-" : r.zoom.toFixed(3)}  off ${r.off ? r.off.map((v) => v.toFixed(0)).join(",") : "-"}  ${r.mode || ""}`);
  console.log(`${rows.length} rows -> ${out} (from ${path.basename(file)})`);
  if (process.argv.includes("--png")) {
    const od = path.join("local", "camprobe", base(lvl)); fs.mkdirSync(od, { recursive: true });
    for (const s of lines.filter((o) => o.t === "shot")) {
      // the mod writes the raw frames to attempts/shots/ (older builds: attempts/)
      let raw = path.isAbsolute(s.file) ? s.file : path.join(dir, "shots", s.file);
      if (!fs.existsSync(raw)) raw = path.join(dir, s.file);
      const png = path.join(od, `${s.n}_${s.lt.toFixed(2)}.png`);
      cp.spawnSync("ffmpeg", ["-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgba", "-s", `${s.w}x${s.h}`, "-i", raw, png], { windowsHide: true });
    }
    console.log("shots ->", od);
  }
}

const [cmd, lvl] = process.argv.slice(2);
if (cmd === "make" && lvl) make(lvl);
else if (cmd === "read" && lvl) read(lvl);
else { console.error(fs.readFileSync(__filename, "utf8").split("\n").filter((l) => l.startsWith("//")).join("\n")); process.exit(2); }
