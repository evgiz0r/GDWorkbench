// node tools/shoot.js <level> [--at 2,5.5,10 | --every 2] [--rec <video> --t0 <s>] [--out <dir>] [--shapes] [--hitboxes] [--input] [--port 8767]
//
// Pictures of a level as GD draws it (the viewer's "GD art", lib/art.js), with no browser to drive:
// headless Edge renders 1920x1080 frames at the given level times (seconds) into local/shots/<level>/
// (never committed: RobTop's art). For sessions that decorate: look at your level, then Read the PNGs.
//   <level>     a .gdlvl (levels/, local/wip/<session>/, examples/), local/official_NN.json, "official:9",
//               or "save:<name>" -- a level from the user's own save (CCLocalLevels.dat, read only),
//               e.g. "save:GDLM 41 classic": what is really installed, not the repo's copy
//   --at        level times in seconds (default: every 2 s through the level, at most 30 frames)
//   --x 495,512 blocks along the level (or --pct 47.8 percent): the frames where the route is at that spot (its replay
//               finds the time; past where the route ends, the camera's speed). --death: the spot where the saved route dies.
//   --rec, --t0 a recording in ~/Videos/Captures and the video second where this attempt starts:
//               each frame becomes render | game side by side (VISUALS.md "Facts" for how to find t0)
//   --shapes    the shape drawing instead of GD art; --hitboxes overlays hitboxes
//   --trail     the route on each frame (2 s behind solid, 2 s ahead dashed, a dot per press); --label time / block / %
//   --frames f  a json {frames: [{x0, y0, x1, y1} | null per --at time], trails: [{from, to} ticks | null]}: each frame
//               framed on that world box (the level's own zoom / rotate / static cameras ignored), the trail over that stretch
//               with every press numbered; the page's facts per frame (player px, trail share in view) land beside it as tNNN.json
//   --input     the viewer's button strip under the ground: presses, holds, each input's timing window
//   --solve     solve in the page when there is no saved route (default for big levels: a ghost camera at the level's speed)
// Uses a saved solution when there is one (tools/solutions.js); otherwise the page solves the level.
// One heavy job at a time (a headless browser with the sheets is ~1 GB).
if (require.main === module) require("./heavy.js").claim();   // one heavy job at a time (tools/heavy.js)
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, ".."), { headless } = require("./headless.js"), { readGdlvl } = require("./io.js");
const args = process.argv.slice(2), opt = n => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : null; };
const what = args[0];
if (require.main === module && (!what || what.startsWith("--"))) { console.log(fs.readFileSync(__filename, "utf8").split("\n").filter(l => l.startsWith("//")).join("\n")); process.exit(1); }

function levelOf(w) {
  let m;
  if ((m = /^official:(\d+)$/.exec(w))) w = path.join(ROOT, "local", `official_${String(+m[1]).padStart(2, "0")}.json`);
  // c<id>: a downloaded community level (local/community/<id>.gdlvl) with its raw solve (local/difficulty/c<id>.json,
  // or the checkpoint .part.json of a capped run) -- stop.js on the demon ladder's results
  if ((m = /^c(\d+)$/.exec(w))) {
    const L = readGdlvl(path.join(ROOT, "local", "community", m[1] + ".gdlvl")), d = path.join(ROOT, "local", "difficulty", "c" + m[1]);
    let sol = null; for (const f of [d + ".json", d + ".part.json"]) { try { const j = JSON.parse(fs.readFileSync(f, "utf8")); if (j.events) { sol = { events: j.events }; break; } } catch (e) { } }
    return { name: L.name || w, levelStr: L.levelStr, solution: sol };
  }
  if ((m = /^save:(.+)$/.exec(w))) {
    const all = require("./corpus.js").mine(), want = m[1].toLowerCase();
    const hit = all.find(l => l.short.toLowerCase() === want) || all.find(l => l.short.toLowerCase().includes(want));
    if (!hit) throw new Error("no level like '" + m[1] + "' in the save; there are: " + all.map(l => l.short).slice(0, 20).join(", "));
    return { name: hit.short, levelStr: hit.levelStr };
  }
  if (/\.json$/.test(w)) { const j = JSON.parse(fs.readFileSync(w, "utf8")); return { name: j.name, levelStr: j.level, solution: j.solution && j.solution.events ? j.solution : null }; }
  const L = readGdlvl(w);
  return { name: L.name, levelStr: L.levelStr };
}
module.exports = { levelOf };
if (require.main === module) (async () => {
  const lv = levelOf(what);
  if (!lv.solution) {
    try { const s = require("./solutions.js").get(lv.levelStr, true); if (s && s.events) lv.solution = s; } catch (e) {}
  }
  // the build's planned presses when they clear (as the viewer does, tools/planned.js plannedRoute): without them a big level
  // ran as a ghost, with its dashed camera line drawn on every frame (Evgeni 2026-12-04 on the welcome page's house clip)
  if (!lv.solution && /\.gdlvl$/.test(what)) {
    try { const r = require("./planned.js").plannedRoute(lv.name, what, require("../lib/gd.js").parseLevel(lv.levelStr)); if (r) lv.solution = r; } catch (e) {}
  }
  // then the viewer's own entry for the same level string (its route clears; a stale plan may not: GDLM 90's dies at 47 s)
  if (!lv.solution) try { const w = {}; new Function("window", require("fs").readFileSync(require("path").join(__dirname, "..", "viewer", "levels.js"), "utf8"))(w);
    const v = (w.GD_LEVELS || []).find(x => x.level === lv.levelStr && x.solution && x.solution.ok && x.solution.events); if (v) lv.solution = v.solution; } catch (e) {}
  // no saved route on a big level (a demon, a community level): never solve in the page (it hung renders for their whole
  // 10 min: Spooky Dash, Brave Blue) -- the camera runs at the level's speed as a ghost, as compare_frames.js does.
  // --solve forces the page's solve.
  if (!lv.solution && !args.includes("--solve") && (lv.levelStr.match(/;/g) || []).length > 3000) { lv.solution = { ok: false, events: [], why: "not solved: the camera runs at the level's speed", pending: true }; lv.ghostFollow = true; }
  // the level's length in seconds, roughly, for the default times (the page clamps to the real end)
  const lenS = (() => { const P = require("../lib/physics.js"); const xs = require("../lib/gd.js").parseLevel(lv.levelStr).objects.map(o => o.x); return Math.max(2, xs.reduce((m, v) => v > m ? v : m, 0) / ((P.PHYS || P).SPEED || 311.58)); })();
  let times;
  if (opt("--at")) times = opt("--at").split(",").map(Number).filter(isFinite);
  else if (opt("--x") || opt("--pct") || args.includes("--death")) times = timesAtSpots(lv, opt("--x"), opt("--pct"), args.includes("--death"));
  else { const step = +(opt("--every") || 2); times = []; for (let s = 0; s <= lenS && times.length < 30; s += step) times.push(+s.toFixed(2)); }
  const id = "j" + Date.now().toString(36);
  const dir = path.join(ROOT, "local", "shoot"); fs.mkdirSync(dir, { recursive: true });
  const job = { level: lv, times, art: !args.includes("--shapes"), hitboxes: args.includes("--hitboxes"), input: args.includes("--input"), trail: args.includes("--trail"), label: args.includes("--label") ? lv.name : undefined, followObjects: !!lv.ghostFollow, rec: opt("--rec"), t0: +(opt("--t0") || 0) };
  if (opt("--frames")) { const F = JSON.parse(fs.readFileSync(opt("--frames"), "utf8")); job.frames = F.frames || null; job.trails = F.trails || null; }
  fs.writeFileSync(path.join(dir, id + ".json"), JSON.stringify(job));
  if (!lv.solution) console.log("(no saved solution: the page solves it, which can take a while for long levels)");
  const r = await headless(`viewer/?shoot=${id}`, path.join(dir, id, ".done"), { port: +(opt("--port") || 8767) });
  const safe = lv.name.replace(/[^\w\- ]+/g, "").trim().replace(/\s+/g, "_") || "level";
  const out = opt("--out") || path.join(ROOT, "local", "shots", safe);
  fs.mkdirSync(out, { recursive: true });
  const files = [];
  for (let i = 0; i < times.length; i++) {
    const src = path.join(dir, id, String(i).padStart(3, "0") + ".png");
    if (!fs.existsSync(src)) continue;
    const dst = path.join(out, `${job.rec ? "cmp_" : ""}t${times[i].toFixed(2).padStart(6, "0")}.png`);
    fs.copyFileSync(src, dst); files.push(path.relative(ROOT, dst));
    const fj = src.replace(/\.png$/, ".json"); if (fs.existsSync(fj)) fs.copyFileSync(fj, dst.replace(/\.png$/, ".json"));
  }
  try { fs.rmSync(path.join(dir, id), { recursive: true, force: true }); fs.unlinkSync(path.join(dir, id + ".json")); } catch (e) {}
  console.log(r.ok ? `${files.length} frames in ${r.seconds.toFixed(0)} s:` : `timed out after ${r.seconds.toFixed(0)} s; got ${files.length} frames:`);
  for (const f of files) console.log("  " + f);
  process.exit(r.ok ? 0 : 1);
})().catch(e => { console.error(e.message); process.exit(1); });

// level times for spots in blocks / percent (and the sim's death spot), from a replay of the saved route
function timesAtSpots(lv, xs, pcts, death) {
  const GD = require("../lib/gd.js"), G = require("../lib/physics.js");
  const L = GD.parseLevel(lv.levelStr), W = G.makeWorld(L.objects, L.header);
  const r = G.run(W, (lv.solution && lv.solution.events) || []), p = r.path || [];
  const prog = s => (G.progressX ? G.progressX(s) : s.x);
  const spd = ((G.PHYS || G).SPEED || 311.58);
  const want = [];
  if (xs) for (const v of xs.split(",").map(Number).filter(isFinite)) want.push(v * 30);
  if (pcts) for (const v of pcts.split(",").map(Number).filter(isFinite)) want.push(W.endX * v / 100);
  const out = [];
  for (const X of want) {
    let i = p.findIndex(s => prog(s) >= X);
    if (i < 0) { const endX = p.length ? prog(p[p.length - 1]) : 0; out.push(+((p.length + (X - endX) / spd * 240) / 240).toFixed(2)); console.log(`  x ${(X / 30).toFixed(1)}: past where the route ends (${r.dead ? "dies" : "stops"} at block ${(endX / 30).toFixed(1)}): a ghost camera there`); }
    else out.push(+(i / 240).toFixed(2));
  }
  if (death) { if (r.dead) { const t = p.length / 240; out.push(+Math.max(0, t - 0.6).toFixed(2), +Math.max(0, t - 0.1).toFixed(2)); console.log(`  dies at block ${(r.end.x / 30).toFixed(1)} (${r.why}), ${t.toFixed(2)} s`); } else console.log("  the saved route does not die"); }
  return out;
}
