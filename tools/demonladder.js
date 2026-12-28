// node tools/demonladder.js [--tier medium|hard|all] [--only <id,id>] [--cap <min>] [--max-states N (300000)] [--priority low|normal|high] [--out <dir>]
// node tools/demonladder.js --list ids --only <id,id>  -- any downloaded level by id
// (any list) --since <ISO>: carry on a stopped run, skipping what it already did
// node tools/demonladder.js --list own  -- Evgeni's own pre-GDWorkbench uploads (examples/own/)
// node tools/demonladder.js --list top1 [--from <id>] [--wall 3]  -- the historical Top 1 demons, oldest first (demon park
//   2013 -> today; knowledge/levels/demonlist_top1.json's main table reversed, levels off the servers left out), streamed to
//   local/demons/top1.jsonl + local/demons/top1_summary.md; stops after --wall levels in a row that do not clear (default 3,
//   0 = never). Coordinator 2026-12-01: "stress-test the solver on real hard levels in rising difficulty".
//   Waits while GeometryDash.exe runs (no heavy jobs while he plays). Each result also goes to knowledge/measurements.jsonl
//   (difficulty_solve records its own end; a capped run is recorded here as "solved" false with how far it got).
// node tools/demonladder.js --windows   -- cleared rungs' tightest window; under 17 ms on a medium / hard demon = physics?
//   The demon ladder (Evgeni 2026-11-29: "medium and hard demon tries across many levels"): solves each rung with
//   tools/difficulty_solve.js c<id> (one at a time, each takes the heavy slot itself), then writes ONE line per level the
//   moment it ends to local/demons/ladder.jsonl and rewrites local/demons/summary.md (done / total, cleared, how far,
//   what killed it, and the failure class). Peek at any time. Levels must be fetched first (tools/fetch_level.js <id>).
//   Other people's levels: everything stays in local/.
//
// Failure class (Evgeni: "weird physics that we don't support or we don't understand, or some quirky gameplay that we
// just cannot yet somehow solve in the solver"):
//   physics?  -- the search ended on its own, early (every state died at one spot): suspect the sim. Next: tools/stop.js
//                on the spot, then a lab (LABS.md) if the object / trigger there is unchecked.
//   search?   -- the solve ran into the time cap still pushing, or ended late after a long sweep: suspect the search.
//                Next: --resume with --fine, tools/greedyroute.js / the stuck helper.
//   The class is a first guess from the run's shape; each rung's real verdict goes in DIFFICULTY.md "Demon ladder".
// A capped run keeps its checkpoint (local/difficulty/c<id>.part.json): the next run carries on from it.
process.env.GDLM_ENDGD = process.env.GDLM_ENDGD || "1";   // a level ends where GD ends it: 40 past its last object (lib/physics.js ENDCUT)
const fs = require("fs"), path = require("path"), { spawn } = require("child_process");
// --out <dir>: results, logs and summary there instead of local/demons (a re-solve of a few levels beside a running full
// ladder must not rewrite its summary / jsonl; Run 11, 2026-12-13)
if (require.main === module && process.argv.includes("--help")) { console.log(require("fs").readFileSync(__filename, "utf8").split("\n").filter(l => l.startsWith("//")).slice(0, 26).join("\n")); process.exit(0); }
const _oi = process.argv.indexOf("--out");
const ROOT = path.join(__dirname, ".."), OUT = _oi > 0 ? path.resolve(process.argv[_oi + 1]) : path.join(ROOT, "local", "demons");
const LADDER = [
  // medium demons from Evgeni's save (B and CastleMania, Still Life beaten by him), then hard ones
  { id: 34085027, name: "B", tier: "medium" }, { id: 25706351, name: "HeLL", tier: "medium" },
  { id: 65044525, name: "CastleMania", tier: "medium" }, { id: 66960655, name: "Still Life", tier: "medium" },
  { id: 839175, name: "Electrodynamix v2", tier: "medium" }, { id: 13703326, name: "Nine Circles XII", tier: "medium" },
  { id: 98150072, name: "Toomas", tier: "medium" }, { id: 25603065, name: "ShatteR", tier: "medium" },
  { id: 58002670, name: "Sakupen Egg", tier: "extreme" },
  { id: 726062, name: "Clubstep EX", tier: "hard" }, { id: 1299298, name: "Deadly ClubStep", tier: "hard" },
  { id: 3013070, name: "ToE II v2", tier: "hard" }, { id: 6939821, name: "Jawbreaker", tier: "hard" },
  { id: 4284013, name: "Nine Circles", tier: "hard" }, { id: 13081515, name: "DeCodeX", tier: "hard" },
  { id: 44062068, name: "Future Funk", tier: "hard" },
];
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const tier = arg("--tier", "all"), capMin = +arg("--cap", 30), prio = arg("--priority", "low"), MAXST = +arg("--max-states", 300000);
const only = arg("--only", null), LIST = arg("--list", "ladder"), WALL = +arg("--wall", LIST === "top1" ? 3 : 0), FROM = arg("--from", null);
if (process.argv.includes("--only") && !/\d/.test(only || "")) { console.error("demonladder: --only with no level id"); process.exit(2); }   // else it solved the whole list
function waitsForSlot(txt) { return !txt || txt.lastIndexOf("heavy: waiting") > Math.max(txt.lastIndexOf("heavy: got the slot"), txt.lastIndexOf("heavy: running")); }   // a solve's log: still in the queue
function top1List() {
  const all = require("../knowledge/levels/demonlist_top1.json").levels.filter(l => l.kind === "top1").reverse();
  return all.filter(l => l.onServer !== false).map((l, i) => ({ id: l.id, name: l.name, tier: "top1 " + (l.uploaded || "").replace(/^.* (\d{4})$/, "$1") }));
}
// --list rated: the rated non-demon levels of the GD Awarded list, easiest first (knowledge/levels/rated_ladder.json; Evgeni
// 2026-12-08: "solve some more levels on the cloud, slowly increasing the difficulty or covering more stuff")
function ratedList() { return require("../knowledge/levels/rated_ladder.json").levels.map(l => ({ id: l.id, name: l.name, tier: l.tier })); }
// --list own: Evgeni's own uploads (examples/own/, fetched from the servers 2026-12-09; his, so in git), the ones made before
// GDWorkbench; each copied to local/community/<id>.gdlvl where difficulty_solve reads community levels
function ownList() {
  const dir = path.join(ROOT, "examples", "own"), out = [];
  for (const f of fs.readdirSync(dir).filter(f => /^\d+_.*\.gdlvl$/.test(f) && !/GDWB|Snow_Games/.test(f))) {
    const id = +f.split("_")[0], dst = path.join(ROOT, "local", "community", `${id}.gdlvl`);
    fs.mkdirSync(path.dirname(dst), { recursive: true }); if (!fs.existsSync(dst)) fs.copyFileSync(path.join(dir, f), dst);
    out.push({ id, name: f.replace(/^\d+_|\.gdlvl$/g, "").replace(/_/g, " "), tier: "own" });
  }
  return out.sort((a, b) => a.id - b.id);
}
// --list gauntlets: every Gauntlet, oldest first (gauntlet id), its 5 levels in the game's order (knowledge/levels/gauntlets.json
// from tools/gauntlets.js; Evgeni 2026-12-12: "lets try to solve all guantlets from the oldest to newest"); a level in two
// gauntlets is solved once. The summary gets a per-gauntlet table (cleared x / 5).
function gauntletList() {
  const seen = new Set(), out = [];
  for (const g of require("../knowledge/levels/gauntlets.json").gauntlets) for (const id of g.levels) {
    if (seen.has(id)) continue; seen.add(id); out.push({ id, name: `${g.name} #${g.levels.indexOf(id) + 1}`, tier: `G${g.id} ${g.name}`, gauntlet: g.id }); }
  return out;
}
// --list ids --only <id,...>: any downloaded level (local/community/<id>.gdlvl) by id, named from its record (GLUNGUS ADVENTURES, 2026-12-14)
const idsList = () => (only || "").split(",").filter(Boolean).map(Number).map(id => { let name = String(id);
  try { name = require("./io.js").readGdlvl(path.join(__dirname, "..", "local", "community", id + ".gdlvl")).name || name; } catch (e) {}
  return { id, name, tier: "-" }; });
let list = LIST === "ids" ? idsList() : LIST === "top1" ? top1List() : LIST === "rated" ? ratedList() : LIST === "gauntlets" ? gauntletList() : LIST === "own" ? ownList() : LADDER.filter(l => tier === "all" || l.tier === tier);
if (only) { const s = new Set(only.split(",").map(Number)); list = list.filter(l => s.has(l.id)); }
if (FROM) { const i = list.findIndex(l => String(l.id) === FROM); if (i > 0) list = list.slice(i); }
fs.mkdirSync(OUT, { recursive: true });
const JL = path.join(OUT, LIST === "ladder" ? "ladder.jsonl" : LIST + ".jsonl");
const SUMMARY = path.join(OUT, LIST === "ladder" ? "summary.md" : LIST + "_summary.md");
// the level's end x (for a % when a capped run left only a checkpoint): an earlier result's, else the rightmost object
function endXOf(id) {
  try { const j = JSON.parse(fs.readFileSync(path.join(ROOT, "local", "difficulty", `c${id}.json`), "utf8")); if (j.endX) return j.endX; } catch (e) { }
  try { const { readGdlvl } = require("./io.js"); const s = readGdlvl(path.join(ROOT, "local", "community", `${id}.gdlvl`)).levelStr;
    let mx = 0; for (const m of s.matchAll(/(?:^|;)1,\d+,2,(-?[\d.]+)/g)) mx = Math.max(mx, +m[1]); return mx || null; } catch (e) { return null; }
}
function gameRunning() {
  try { return /GeometryDash\.exe/i.test(require("child_process").execFileSync("tasklist", ["/FI", "IMAGENAME eq GeometryDash.exe"], { windowsHide: true, encoding: "utf8" })); } catch (e) { return false; }
}
async function waitGame() {
  if (!gameRunning()) return;
  console.log(`waiting: Geometry Dash is open (no heavy jobs while he plays) -- ${new Date().toISOString()}`);
  WAITING = ` -- waiting for GD to close since ${new Date().toISOString().slice(0, 16)}Z`; summary();
  while (gameRunning()) await new Promise(r => setTimeout(r, 60e3));
  WAITING = ""; summary();
}
let WAITING = "";
const RUNNING = new Map();   // one line per running rung (--jobs)
// --since <ISO time>: carry on a run that was stopped (the cloud box restarts): results from then on count as this run's,
// and their levels are not solved again
const RUN_T0 = arg("--since", null) || new Date().toISOString();

function classify(r) {
  if (r.ok) return "cleared";
  if (r.capped) return "search?";
  return r.secs != null && r.secs < 120 ? "physics?" : "search?";
}
function summary() {
  const rows = fs.existsSync(JL) ? fs.readFileSync(JL, "utf8").trim().split(/\r?\n/).filter(Boolean).map(l => JSON.parse(l)) : [];
  const last = new Map(); rows.forEach(r => last.set(r.id, r));
  // this run's results count as done; an older result shows greyed as "(old <date>)" until the level is run again
  const cur = l => { const r = last.get(l.id); return r && r.at >= RUN_T0 ? r : null; };
  const done = list.filter(cur), cnt = {};
  done.forEach(l => { const c = cur(l).cls; cnt[c] = (cnt[c] || 0) + 1; });
  let md = `# Demon ladder (${LIST}) -- ${done.length} / ${list.length} done this run (started ${RUN_T0.slice(0, 16)}Z); ` + Object.entries(cnt).map(([k, v]) => `${k} ${v}`).join(", ") + WAITING + `

` + (RUNNING.size ? `now: ${[...RUNNING.values()].join("; ")}

` : "");
  if (LIST === "gauntlets") {   // one row per gauntlet: cleared x / 5 this run (a level shared with an earlier gauntlet counts in both)
    md += `| gauntlet | cleared | done | levels (% reached) |\n|---|---|---|---|\n`;
    for (const g of require("../knowledge/levels/gauntlets.json").gauntlets) {
      const rs = g.levels.map(id => { const r = last.get(id); return r && r.at >= RUN_T0 ? r : null; });
      md += `| G${g.id} ${g.name} | ${rs.filter(r => r && r.ok).length} / ${g.levels.length} | ${rs.filter(Boolean).length} | ${rs.map((r, i) => r ? (r.ok ? "CLEAR" : (r.pct ?? "?") + "%") : "-").join(", ")} |\n`;
    }
    md += `\n`;
  }
  md += `| level | tier | result | reached | block | killed by | tightest | class | time |
|---|---|---|---|---|---|---|---|---|
`;
  for (const l of (LIST === "ladder" ? LADDER : list)) {   // the ladder page always lists every rung; earlier runs show their date
    const r = last.get(l.id), old = r && !cur(l) ? ` (old ${r.at.slice(0, 10)})` : "";
    md += r ? `| ${l.name} (${l.id}) | ${l.tier} | ${r.ok ? "CLEAR" : r.capped ? "capped" : "dies"}${old} | ${r.pct != null ? r.pct + "%" : "-"} | ${r.block != null ? r.block : "-"} | ${r.why || "-"} | ${r.minMs != null ? r.minMs + " ms" : "-"} | ${r.cls} | ${r.secs != null ? Math.round(r.secs) + " s" : "-"} |
`
            : `| ${l.name} (${l.id}) | ${l.tier} | pending | | | | | | |
`;
  }
  fs.writeFileSync(SUMMARY, md);
  return md.split("\n")[0];
}

function runOne(l) {
  RUNNING.set(l.id, `${l.name} (${l.id}) since ${new Date().toISOString().slice(11, 16)}Z, cap ${capMin} min`); summary();
  return new Promise(res => {
    const t0 = Date.now();
    const p = spawn(process.execPath, [path.join(__dirname, "difficulty_solve.js"), "c" + l.id, "--max-states", String(MAXST)],
      { cwd: ROOT, windowsHide: true, detached: process.platform !== "win32", env: { ...process.env, GDLM_HEAVY_PRIORITY: prio } });
    // the solve re-runs itself from a pinned copy (tools/heavy.js), so a plain kill stops only the parent and the real
    // job ran on to the 30 min watchdog (2026-12-08: every "cap 15" run took 30 min): kill the whole tree
    const killTree = () => { try { if (process.platform === "win32") require("child_process").execFileSync("taskkill", ["/PID", String(p.pid), "/T", "/F"], { windowsHide: true }); else process.kill(-p.pid, "SIGTERM"); } catch (e) { try { p.kill(); } catch (e2) { } } };
    const log = fs.createWriteStream(path.join(OUT, `c${l.id}.log`));
    p.stdout.pipe(log); p.stderr.pipe(log);
    let capped = false, started = null;
    // the cap counts from when the solve holds its slot (the log stops saying "waiting")
    const tick = setInterval(() => {
      // ...asked again on every tick: the first "waiting" line comes late, and an empty log once started the clock (75603568, 2026-12-26: 912 s of
      // waiting for two other solves, "capped" without having run)
      const txt = fs.existsSync(log.path) ? fs.readFileSync(log.path, "utf8") : "";
      if (waitsForSlot(txt)) started = null; else if (!started) started = Date.now();
      if (started && Date.now() - started > capMin * 60e3) { capped = true; killTree(); }
    }, 15e3);
    p.on("exit", () => {
      clearInterval(tick);
      const f = path.join(ROOT, "local", "difficulty", `c${l.id}.json`);
      let j = {}; try { const s = fs.statSync(f); if (s.mtimeMs >= t0) j = JSON.parse(fs.readFileSync(f, "utf8")); } catch (e) {}
      const r = { id: l.id, name: l.name, tier: l.tier, at: new Date().toISOString(), ok: !!j.ok, capped: capped && !j.ok,
        secs: j.secs != null ? j.secs : (Date.now() - (started || t0)) / 1000, dieX: j.dieX, endX: j.endX, why: j.why,
        pct: j.ok ? 100 : (j.dieX && j.endX ? Math.round(1000 * j.dieX / j.endX) / 10 : null), physics: j.physics };
      if (!j.ok && !j.events) { r.capped = true;   // killed: by our cap or by the heavy watchdog (30 min) -- the checkpoint says how far
        try { const pj = JSON.parse(fs.readFileSync(f.replace(".json", ".part.json"), "utf8")); const x = pj.x, ex = endXOf(l.id);
          if (x) { r.dieX = x; r.block = Math.round(x / 3) / 10; if (ex) { r.endX = ex; r.pct = Math.round(1000 * x / ex) / 10; } } } catch (e) {}
        try { const { readGdlvl } = require("./io.js"); require("./measures.js").record({ level: "community:" + l.id, name: l.name,
          levelStr: readGdlvl(path.join(ROOT, "local", "community", `${l.id}.gdlvl`)).levelStr, measure: "solved", value: false,
          detail: { pct: r.pct, dieBlock: r.block || null, why: "capped (search still going)", how: "ladder cap", secs: Math.round(r.secs) } }); } catch (e) { }
      } else if (!j.ok && r.dieX != null) r.block = Math.round(r.dieX / 3) / 10;
      r.cls = classify(r); RUNNING.delete(l.id);
      fs.appendFileSync(JL, JSON.stringify(r) + "\n");
      console.log(`${l.name}: ${r.ok ? "CLEAR" : r.capped ? "capped" : "dies"} ${r.pct != null ? r.pct + "%" : ""} ${r.why || ""} ${r.cls} (${Math.round(r.secs)} s)  -- ${summary()}`);
      res(r);
    });
  });
}

// --windows: the cleared rungs' tightest windows (tools/difficulty.js c<id>). Evgeni 2026-11-29: frame-perfect clicks
// (~4 ticks at 240 fps, ~17 ms) belong to extreme demons only; medium / hard demons "usually don't have really bad
// clicks". So a medium / hard clear that needs a window under FRAME_MS is tagged "physics? (too tight)": likely a sim
// or route bug, not real difficulty.
const FRAME_MS = 17;
async function windows() {
  const { execFileSync } = require("child_process");
  const rows = fs.readFileSync(JL, "utf8").trim().split("\n").map(l => JSON.parse(l));
  const last = new Map(); rows.forEach(r => last.set(r.id, r));
  for (const r of last.values()) {
    if (!r.ok || r.minMs != null) continue;
    let out = ""; try { out = execFileSync(process.execPath, [path.join(__dirname, "difficulty.js"), "c" + r.id], { cwd: ROOT, windowsHide: true, encoding: "utf8", env: { ...process.env, GDLM_HEAVY_PRIORITY: prio } }); } catch (e) { out = String(e.stdout || ""); }
    const m = out.match(/tightest (\d+) ms/); if (!m) { console.log(`${r.name}: no window line`); continue; }
    const n = { ...r, at: new Date().toISOString(), minMs: +m[1] };
    if (n.tier !== "extreme" && n.minMs < FRAME_MS) n.cls = "physics? (too tight)";
    fs.appendFileSync(JL, JSON.stringify(n) + "\n");
    console.log(`${r.name}: tightest ${n.minMs} ms -> ${n.cls}  -- ${summary()}`);
  }
}

(async () => {
  if (process.argv.includes("--windows")) return windows();
  console.log(`demon ladder: ${list.length} levels, cap ${capMin} min each, priority ${prio}; peek: ${path.relative(ROOT, SUMMARY)}`);
  summary();
  // --jobs N: N rungs at once (each solve still takes its heavy slot, so the lock decides how many really run;
  // the cloud has 2 slots free). The wall counts results in the order they finish.
  let miss = 0, next = 0, stop = false;
  const worker = async () => {
    while (!stop && next < list.length) {
      const l = list[next++];
      if (arg("--since", null) && fs.existsSync(JL) && fs.readFileSync(JL, "utf8").split(/\r?\n/).some(t => { try { const r = JSON.parse(t); return r.id === l.id && r.at >= RUN_T0; } catch (e) { return false; } })) continue;
      if (!fs.existsSync(path.join(ROOT, "local", "community", `${l.id}.gdlvl`))) { console.log(`${l.name}: not fetched (node tools/fetch_level.js ${l.id})`); continue; }
      await waitGame();
      const r = await runOne(l);
      miss = r.ok ? 0 : miss + 1;
      if (WALL && miss >= WALL) { console.log(`wall: ${miss} levels in a row did not clear -- stopping (--wall 0 = go on)`); stop = true; }
    }
  };
  await Promise.all(Array.from({ length: Math.max(1, +arg("--jobs", 1)) }, worker));
})();
