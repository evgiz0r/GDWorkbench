// node tools/laddermend.js [--from local/ladder/replay.jsonl] [--ids 1,2] [--jobs 2] [--cap 15] [--run local/ladder/run14]
//   Community levels whose saved clear dies on today's physics (state "dies" in tools/ladderreplay.js's file), repaired: first from
//   the route's own presses, searching only where it dies (tools/seedsolve.js, half the cap), then a sweep on from the furthest spot
//   (tools/difficulty_solve.js --resume, the rest of the cap). A repaired route counts only when it clears AND takes every portal;
//   it goes to <run>/routes/c<id>.clear.json, which ladderreplay.js reads. What local/difficulty/ held before is kept in <run>/before/.
//   One line per level in <run>/mend.jsonl the moment it ends (a run carries on where it stopped); each solve takes its own heavy slot.
// Other people's levels: everything stays in local/.
process.env.GDLM_ENDGD = process.env.GDLM_ENDGD || "1";   // a level ends where GD ends it: 40 past its last object (lib/physics.js ENDCUT)
const fs = require("fs"), path = require("path"), cp = require("child_process");
const ROOT = path.join(__dirname, ".."), LOCAL = path.join(ROOT, "local"), arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const RUN = path.resolve(arg("--run", path.join(LOCAL, "ladder", "run14"))), FROM = path.resolve(arg("--from", path.join(LOCAL, "ladder", "replay.jsonl"))), CAP = +arg("--cap", 15) * 60e3;
const read = f => fs.existsSync(f) ? fs.readFileSync(f, "utf8").split("\n").filter(Boolean).map(l => JSON.parse(l)) : [];
const DIFF = path.join(LOCAL, "difficulty"), OUTF = path.join(RUN, "mend.jsonl");

if (process.argv.includes("--one")) {
  const id = +arg("--one"); require("./heavy.js").claim("ladder mend c" + id);
  const { GD, readGdlvl } = require("./io.js"), SS = require("./seedsolve.js"), RF = require("./routefix.js"), t0 = Date.now(), run = GD.run;
  const row = read(FROM).find(r => r.id === id), src = JSON.parse(fs.readFileSync(path.join(LOCAL, row.file), "utf8")), ev = [];
  for (const e of src.events) if (typeof e === "number") ev.push({ type: "press", tick: e }, { type: "release", tick: e + 1 }); else ev.push(e);
  const L = readGdlvl(path.join(LOCAL, "community", id + ".gdlvl")).level, w = GD.playWorld(GD.makeWorld(L.objects, L.header));
  const clean = q => { const r = run.call(GD, w, q); return r.done && !r.dead && !GD.skipCheck(w, r.path, q); }, pct = x => +(100 * x / w.endX).toFixed(1);
  const b = run.call(GD, w, ev), o = { id, before: { pct: pct(GD.progressX(b.end)), tick: b.path.length - 1, why: b.why } };
  let far = GD.progressX(b.end), farEv = ev, evs = null, s = null, on = true;
  GD.run = function (ww, e, op) { if (on && Date.now() - t0 > CAP / 2) throw new Error("CAP"); const r = run.call(GD, ww, e, op), x = r.end ? GD.progressX(r.end) : 0; if (on && ww === w && x > far) { far = x; farEv = e.slice(); } return r; };
  try { s = SS.solveSeeded(w, RF.seedsOf(ev), { maxRepairs: 400, repairMs: 120000 }); } catch (e) { o.stop = e.message === "CAP" ? "seed cap" : String(e.message).slice(0, 160); }
  on = false; GD.run = run;
  if (s && s.ok) { let q = s.events; try { q = SS.comeBack(w, q, ev).events; } catch (e) { } evs = clean(q) ? q : clean(s.events) ? s.events : null; if (!evs) o.stop = "mend passes a portal by"; o.repairs = s.repairs; }
  else if (s) o.stop = s.stuck ? "stuck at one spot" : "no way past the spot";
  o.how = evs ? "mend" : null; o.mendPct = evs ? 100 : pct(far); o.mendSecs = Math.round((Date.now() - t0) / 1000);
  if (!evs) {   // the sweep, on from the furthest the repairs got (kept in <run>/far/ first: the sweep overwrites local/difficulty/, also when it gets less far -- Firework, 2026-12-28)
    fs.mkdirSync(path.join(RUN, "far"), { recursive: true }); fs.writeFileSync(path.join(RUN, "far", `c${id}.json`), JSON.stringify({ n: "c" + id, ok: false, dieX: far, events: farEv }));
    const f = path.join(DIFF, `c${id}.json`), bk = path.join(RUN, "before"); fs.mkdirSync(bk, { recursive: true });
    for (const n of [`c${id}.json`, `c${id}.clear.json`, `c${id}.part.json`]) if (fs.existsSync(path.join(DIFF, n)) && !fs.existsSync(path.join(bk, n))) fs.copyFileSync(path.join(DIFF, n), path.join(bk, n));
    fs.writeFileSync(f, JSON.stringify({ n: "c" + id, ok: false, events: farEv, clicks: [], dieX: far, physics: src.physics, endX: w.endX, solvedAt: new Date().toISOString() }));
    const p = cp.spawnSync(process.execPath, ["--max-old-space-size=4000", path.join(__dirname, "difficulty_solve.js"), "c" + id, "--resume"], { cwd: ROOT, windowsHide: true, encoding: "utf8", timeout: Math.max(60e3, CAP - (Date.now() - t0)), maxBuffer: 1e8 });
    fs.appendFileSync(path.join(RUN, "logs", `c${id}.log`), `${p.stdout || ""}\n${p.stderr || ""}\n`);
    let j = {}; try { j = JSON.parse(fs.readFileSync(f, "utf8")); } catch (e) { }
    let x = j.dieX || 0; try { x = Math.max(x, JSON.parse(fs.readFileSync(path.join(DIFF, `c${id}.part.json`), "utf8")).x || 0); } catch (e) { }
    if (j.ok && clean(j.events)) { evs = j.events; o.how = "resume"; } else { o.stop2 = p.error ? "time cap" : j.ok ? "passes a portal by" : `${j.why || "?"} at block ${(x / 30).toFixed(1)}`; far = Math.max(far, x); }
  }
  if (evs) { fs.mkdirSync(path.join(RUN, "routes"), { recursive: true });
    fs.writeFileSync(path.join(RUN, "routes", `c${id}.clear.json`), JSON.stringify({ n: "c" + id, ok: true, events: evs, clicks: evs.filter(e => e.type === "press").map(e => e.tick), physics: require("./difficulty_solve.js").physicsCommit(), mended: { from: row.file, how: o.how }, solvedAt: new Date().toISOString() })); }
  o.ok = !!evs; o.pct = evs ? 100 : pct(far); o.secs = Math.round((Date.now() - t0) / 1000);
  console.log("ROW " + JSON.stringify(o)); process.exit(0);
}

if (require.main === module) (async () => {
  fs.mkdirSync(path.join(RUN, "logs"), { recursive: true });
  const only = arg("--ids", null), have = new Set(read(OUTF).map(r => r.id)), nm = new Map(Object.values(require("./ladderreplay.js").lists()).flat().map(l => [l.id, l.name]));
  const ids = (only ? only.split(",").map(Number) : read(FROM).filter(r => r.state === "dies").sort((a, b) => b.pct - a.pct).map(r => r.id)).filter(i => !have.has(i)); let i = 0, n = 0;
  await Promise.all(Array.from({ length: +arg("--jobs", 2) }, async () => { while (i < ids.length) { const id = ids[i++];
    await new Promise(res => { let so = "", se = ""; const p = cp.spawn(process.execPath, ["--max-old-space-size=3000", __filename, "--one", String(id), "--from", FROM, "--run", RUN, "--cap", String(CAP / 60e3)], { windowsHide: true, env: { ...process.env, GDLM_HEAVY_NOSYNC: "1" } });
      p.stdout.on("data", d => so += d); p.stderr.on("data", d => se += d);
      p.on("exit", c => { const m = /^ROW (.*)$/m.exec(so), r = m ? JSON.parse(m[1]) : { id, ok: false, stop: `crashed ${c} ${se.slice(-200)}` }; r.name = nm.get(id) || null; r.at = new Date().toISOString();
        fs.appendFileSync(OUTF, JSON.stringify(r) + "\n"); console.log(`${++n}/${ids.length} ${id} ${r.name || ""} ${r.ok ? "MENDED (" + r.how + ")" : "no"} ${r.before ? r.before.pct + " ->" : ""} ${r.pct || ""}% ${r.secs} s ${r.stop || ""} ${r.stop2 || ""}`); res(); }); }); } }));
  console.log("MEND DONE", read(OUTF).filter(r => r.ok).length, "of", read(OUTF).length);
})();
