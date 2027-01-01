// node tools/routefix.js <level.gdlvl> [...] | --all [--dry] [--solve] [--taps] [--jobs N] [--ms 60000] [--repairs 30]   -- saved routes that die, repaired where they die
//
// TowerOfSkill v8 (2026-11-30): the route cleared the built tower, then the lives step moved it by the start lane and the ship
// clipped a spike on the top floor (x is a 32-bit float: a shifted start lands sub-tick positions differently). seedsolve keeps
// every press and searches only where the run dies. The same after a physics change (2026-12-23: 28 of the 100 levels in levels/
// had a route that died on that day's physics, most of them in one spot).
//   a level: the route that gets furthest (saved solution, <level>.planned.json, planned presses) is repaired and saved back:
//   the planned.json when there is one, the saved solution, and its line in viewer/routes.jsonl (git).
//   --all: every level in levels/ whose route dies; --dry: say where each dies, repair nothing; --ms: the limit per spot (120 s); --repairs: spots
//   mended in one route (30; a long tower after a physics change needs more).
//   A level with no route (or a dead one) that plays like another level takes that one's route ("borrowed").
//   --solve: a level with no route to mend, or one that cannot be mended, is solved from nothing (GD.solveAny coarse on the play world,
//   then the human plan of that run: 1-100 s of search a level, 2026-12-23); --jobs N: N levels at once, each in its own process.
//   --taps: a route that clears with a button held through several jumps, or longer than needed, becomes the taps a person makes.
//   Each level is a line as it ends and a row in local/routefix/last.jsonl.
// fix(file, {maxRepairs, repairMs}) -> {ok, repairs} on the planned.json alone (towerlab.js runs it last); mend(file, o) = the whole.
"use strict";
if (require.main === module) require("./heavy.js").claim();
const fs = require("fs"), path = require("path"), { GD, readGdlvl } = require("./io.js"), SS = require("./seedsolve.js");
const ROOT = path.join(__dirname, "..");

const seedsOf = events => { const ev = events.filter(e => typeof e === "object").sort((a, b) => a.tick - b.tick), out = [];
  for (let i = 0; i < ev.length; i++) if (ev[i].type === "press") { const rl = ev.slice(i + 1).find(e => e.type === "release");
    out.push({ t: ev[i].tick / 240, hold: ((rl ? rl.tick : ev[i].tick + 2) - ev[i].tick) / 240 }); }
  return out; };
const solve = (w, events, o) => SS.solveSeeded(w, seedsOf(events), Object.assign({ maxRepairs: o.maxRepairs ?? 30, repairMs: o.repairMs ?? 120000 }, o.through ? { through: r => !!r.done && !r.dead } : {}));

function fix(file, o = {}) {
  const pf = file.replace(/\.gdlvl$/, ".planned.json"), R = readGdlvl(file), pj = JSON.parse(fs.readFileSync(pf, "utf8"));
  const w = GD.playWorld(GD.makeWorld(R.level.objects, R.level.header)), r0 = GD.run(w, pj.events.slice().sort((a, b) => a.tick - b.tick));
  if (r0.done && !r0.dead) return { ok: true, repairs: 0 };
  const sv = solve(w, pj.events, { ...o, through: true });
  if (sv.ok) { pj.events = sv.events; fs.writeFileSync(pf, JSON.stringify(pj)); }
  return { ok: sv.ok, repairs: sv.repairs, why: r0.why };
}

// a level with no route of its own, or one that dies, may play exactly like another one (a released copy, the same play dressed again):
// the routes in git tried one after another, the first that clears is taken
let POOL = null;
function pool() {
  if (POOL) return POOL; POOL = require("./viewer_routes.js").lines().filter(r => r.solution && r.solution.events).map(r => ({ from: path.basename(r.file, ".gdlvl"), events: r.solution.events }));
  for (const d of ["levels", "levels/lab"]) for (const f of fs.readdirSync(path.join(ROOT, d)).filter(f => f.endsWith(".planned.json"))) try {
    const j = JSON.parse(fs.readFileSync(path.join(ROOT, d, f), "utf8")); if (Array.isArray(j.events) && j.events.length) POOL.push({ from: f.replace(".planned.json", ""), events: j.events }); } catch (e) { /* not a route */ }
  return POOL;
}
function borrowed(full, w = GD.playWorld(full)) {
  for (const q of pool()) { const r = GD.run(w, q.events); if (r.done && !r.dead) { const e = GD.run(full, q.events); if (e.done && !e.dead) return q; } }
  return null;
}
// one writer at a time in viewer/routes.jsonl (read, changed, written whole): with --jobs several levels end together
function alone(f) {
  const lock = path.join(ROOT, "local", "routefix", "write.lock"), nap = new Int32Array(new SharedArrayBuffer(4)); fs.mkdirSync(path.dirname(lock), { recursive: true });
  for (const t0 = Date.now(); ;) { try { fs.mkdirSync(lock); break; } catch (e) { if (e.code !== "EEXIST") throw e;
    if (Date.now() - t0 > 60000) { try { fs.rmdirSync(lock); } catch (e2) { /* gone */ } } Atomics.wait(nap, 0, 0, 50); } }
  try { return f(); } finally { try { fs.rmdirSync(lock); } catch (e) { /* gone */ } }
}
function keep(file, L, full, events, why, kind = "planned") {
  const S = require("./solutions.js"), V = require("./viewer_routes.js"), pf = file.replace(/\.gdlvl$/, ".planned.json");
  if (fs.existsSync(pf)) { const pj = JSON.parse(fs.readFileSync(pf, "utf8")); if (JSON.stringify(pj.events) !== JSON.stringify(events)) { pj.events = events; fs.writeFileSync(pf, JSON.stringify(pj)); } }
  S.put(L.levelStr, { ok: true, events, kind, why, plan: S.planCommit() }, L.level, full);   // measures the timing windows too: outside the lock
  const real = f => { try { return fs.realpathSync(f); } catch (e) { return path.resolve(f); } }, rel = path.relative(real(process.env.GIT_WORK_TREE || ROOT), real(file)).replace(/\\/g, "/"), key = S.keyOf(L.levelStr);
  alone(() => { const rows = V.lines(), row = rows.find(r => r.file === rel && r.key === key) || rows.find(r => r.file === rel) || (/^(levels|examples)\//.test(rel) ? { file: rel, name: L.name, made: new Date().toISOString() } : null);
    if (row) V.save(rows.filter(r => r.file !== rel).concat([{ ...row, key, solution: S.get(L.levelStr, true) }])); });
}
// from nothing: the coarse sweep on the play world, then the human plan of its run; the raw run when the plan skips or dies
function fresh(file, L, full, o) {
  const S = require("./solutions.js"), t0 = Date.now(), pw = GD.playWorld(full), r = GD.solveAny(pw, { coarse: true, maxMs: o.solveMs ?? 300000 });
  if (!r.ok) return { state: "not solved", note: r.why + (r.skipped ? " (" + r.skipped + ")" : "") };
  const solved = +((Date.now() - t0) / 1000).toFixed(1), h = S.humanPlan(L.level, r, { log: false });
  const good = ev => { const q = GD.run(full, ev); return q.done && !q.dead; }, use = [h, { events: r.events, kind: "limit" }].find(q => q.events && good(q.events));
  if (!use) return { state: "not solved", note: "the solved run clears the play world but not the level" };
  if (!o.dry) keep(file, L, full, use.events.map(({ tick, type }) => ({ tick, type })), use.why || "solved from nothing (tools/routefix.js --solve)", use.kind);
  return { state: "solved", kind: use.kind, presses: use.events.filter(e => e.type === "press").length, solved };
}
// a route that clears with the button held through several jumps, or longer than it needs to be, played as a person would: a
// tap per jump, let go once the jump is made (tests/saved_routes.js HOLD). Null when there is nothing to change
const TAP = 42, LET_GO = 18, STEERS = { ship: 1, wave: 1 };
function tapped(w, events) {
  const run = ev => { const q = GD.run(w, ev); return q.done && !q.dead && !GD.skipCheck(w, q.path, ev) ? q.path : null; };
  let ev = events.map(({ tick, type }) => ({ tick, type })).sort((a, b) => a.tick - b.tick), path = run(ev); if (!path) return null;
  const s = require("../lib/natural.js").tapsEach(w, ev, path), p = s.length > ev.length ? run(s) : null; let n = p ? 1 : 0; if (p) { ev = s; path = p; }
  for (let i = 0; i < ev.length; i++) {
    const j = ev[i].type === "press" ? i + 1 : 0, at = path[ev[i].tick]; if (!j || !ev[j] || !at || STEERS[at.mode] || ev[j].tick - ev[i].tick <= TAP) continue;
    for (const d of [LET_GO, 8, 4, 2, 1]) { const e = ev.map((x, k) => k === j ? { tick: ev[i].tick + d, type: x.type } : x), q = run(e); if (q) { ev = e; path = q; n++; break; } }
  }
  return n ? ev : null;
}
function mend(file, o = {}) {
  const t0 = Date.now(), r = mendOnly(file, o), secs = () => +((Date.now() - t0) / 1000).toFixed(1);
  if (r.state === "clears" && o.taps) { const S = require("./solutions.js"), L = readGdlvl(file), sol = S.get(L.levelStr, true), full = GD.makeWorld(L.level.objects, L.level.header);
    const ev = sol && sol.ok && sol.events ? tapped(GD.playWorld(full), sol.events) : null, q = ev && GD.run(full, ev);
    if (!q || !q.done || q.dead) return r;
    if (!o.dry) keep(file, L, full, ev, "its holds played as taps (tools/routefix.js --taps)", "human");
    return { ...r, state: "tapped", presses: ev.filter(e => e.type === "press").length, s: secs() }; }
  if (!o.solve || !/^(no route|not repaired)$/.test(r.state)) return r;
  const L = readGdlvl(file), f = fresh(file, L, GD.makeWorld(L.level.objects, L.level.header), o);
  return { ...r, ...f, s: secs() };
}
function mendOnly(file, o = {}) {
  const S = require("./solutions.js"), t0 = Date.now(), L = readGdlvl(file), was = S.clearing(L, file), secs = () => +((Date.now() - t0) / 1000).toFixed(1);
  const full = GD.makeWorld(L.level.objects, L.level.header);
  if (was && was.ok && was.from === "saved route") return { state: "clears", s: secs() };
  if (was && was.ok) { const end = GD.run(full, was.events);   // the build's own plan clears but no route is saved: that plan is the route
    if (!end.done || end.dead) return { state: "clears", s: secs() };
    if (!o.dry) keep(file, L, full, was.events.map(({ tick, type }) => ({ tick, type })), `the build's own ${was.from} (tools/routefix.js)`);
    return { state: "saved", from: was.from, s: secs() }; }
  const q = L.level.objects.length ? borrowed(full) : null;
  if (q) { if (!o.dry) keep(file, L, full, q.events.map(({ tick, type }) => ({ tick, type })), `the route of ${q.from}, which plays the same (tools/routefix.js)`); return { state: "borrowed", from: q.from, s: secs() }; }
  if (!was) return { state: "no route", s: secs() };
  const at = { pct: was.pct, block: +(was.x / 30).toFixed(1), why: was.why };
  if (o.dry) return { state: "dies", ...at, s: secs() };
  // a level with lives has a start lane whose respawn portals no first attempt touches: the skip check stops every route there, the
  // old one too, so a repair may "skip" that same spot and no other (TowerOfSkill, Hellgate with lives: 2026-12-23)
  const skipAt = evs => { const w = GD.playWorld(full), k = GD.skipCheck(w, GD.run(w, evs).path, evs); return k ? k.dieAt.x : null; };
  const lane = skipAt(was.events), sv = solve(GD.playWorld(full), was.events, { ...o, through: lane != null });
  if (!sv.ok) return { state: "not repaired", ...at, repairs: sv.repairs, stops: sv.dieX != null ? +(sv.dieX / 30).toFixed(1) : null, note: sv.log[sv.log.length - 1], s: secs() };
  const events = sv.events.map(({ tick, type }) => ({ tick, type })), end = GD.run(full, events);   // saved only when the level itself, with every trigger, is cleared
  if (!end.done || end.dead) return { state: "not repaired", ...at, note: "the repair clears the play world but not the level", s: secs() };
  if (lane != null) { const k = skipAt(events); if (k != null && Math.abs(k - lane) > 1) return { state: "not repaired", ...at, note: `the repair skips a portal at block ${(k / 30).toFixed(1)}`, s: secs() }; }
  keep(file, L, full, events, "the level's own route, repaired where it died (tools/routefix.js)");
  return { state: "repaired", ...at, repairs: sv.repairs, s: secs() };
}
module.exports = { fix, mend, fresh, tapped, seedsOf };

if (require.main === module) {
  const args = process.argv.slice(2), num = n => { const i = args.indexOf(n); return i >= 0 ? +args[i + 1] : undefined; }, OUT = path.join(ROOT, "local", "routefix"), count = {};
  const files = args.includes("--all") ? fs.readdirSync(path.join(ROOT, "levels")).filter(f => f.endsWith(".gdlvl")).map(f => path.join(ROOT, "levels", f)) : args.filter(a => a.endsWith(".gdlvl")).map(f => path.resolve(f));
  if (!files.length) { console.log(fs.readFileSync(__filename, "utf8").split("\n").filter(l => l.startsWith("//")).join("\n")); process.exit(1); }
  const o = { dry: args.includes("--dry"), solve: args.includes("--solve"), taps: args.includes("--taps"), repairMs: num("--ms"), maxRepairs: num("--repairs") }, one = f => { try { return mend(f, o); } catch (e) { return { state: "error", note: e.message }; } };
  if (args.includes("--one")) { console.log("ROW " + JSON.stringify(one(files[0]))); process.exit(0); }   // a child of --jobs
  fs.mkdirSync(OUT, { recursive: true }); fs.writeFileSync(path.join(OUT, "last.jsonl"), "");
  const tell = (f, r) => {
    const name = path.basename(f, ".gdlvl"); count[r.state] = (count[r.state] || 0) + 1; fs.appendFileSync(path.join(OUT, "last.jsonl"), JSON.stringify({ name, ...r }) + "\n");
    if (r.state !== "clears" || files.length === 1) console.log(`${r.state.padEnd(12)} ${name}${r.block != null ? `: died at ${r.pct}%, block ${r.block} (${r.why})` : ""}${r.repairs ? `, ${r.repairs} repair(s)` : ""}${r.presses != null ? `, ${r.presses} presses${r.kind ? ` (${r.kind}, search ${r.solved} s)` : ""}` : ""}${r.note ? `; ${r.note}` : ""}, ${r.s} s`);
  };
  const finish = () => { if (files.length > 1) console.log(Object.entries(count).map(([k, v]) => `${v} ${k}`).join(", "));
    process.exit(count["not repaired"] || count["not solved"] || count.dies || count.error ? 1 : 0); };
  const jobs = Math.min(num("--jobs") || 1, files.length);
  if (jobs < 2) { for (const f of files) tell(f, one(f)); finish(); }
  const { spawn } = require("child_process"), queue = files.slice(), pass = args.filter((a, i) => !a.endsWith(".gdlvl") && a !== "--all" && a !== "--jobs" && args[i - 1] !== "--jobs"); let busy = 0;
  const next = () => { if (!queue.length && !busy) finish();
    while (busy < jobs && queue.length) { const f = queue.shift(); let out = ""; busy++;
      const p = spawn(process.execPath, [__filename, f, "--one", ...pass], { cwd: ROOT, stdio: ["ignore", "pipe", "inherit"], windowsHide: true }); p.stdout.on("data", d => out += d);
      p.on("close", code => { busy--; const m = /^ROW (.*)$/m.exec(out); tell(f, m ? JSON.parse(m[1]) : { state: "error", note: `its process ended with code ${code}` }); next(); }); } };
  next();
}
