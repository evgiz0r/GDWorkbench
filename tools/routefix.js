// node tools/routefix.js <level.gdlvl> [...] | --all [--dry] [--ms 60000] [--repairs 30]   -- saved routes that die, repaired where they die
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
function keep(file, L, full, events, why) {
  const S = require("./solutions.js"), V = require("./viewer_routes.js"), pf = file.replace(/\.gdlvl$/, ".planned.json");
  if (fs.existsSync(pf)) { const pj = JSON.parse(fs.readFileSync(pf, "utf8")); pj.events = events; fs.writeFileSync(pf, JSON.stringify(pj)); }
  S.put(L.levelStr, { ok: true, events, kind: "planned", why, plan: S.planCommit() }, L.level, full);
  const rel = path.relative(ROOT, path.resolve(file)).replace(/\\/g, "/"), key = S.keyOf(L.levelStr), rows = V.lines();
  const row = rows.find(r => r.file === rel && r.key === key) || rows.find(r => r.file === rel) || (/^(levels|examples)\//.test(rel) ? { file: rel, name: L.name, made: new Date().toISOString() } : null);
  if (row) V.save(rows.filter(r => r.file !== rel).concat([{ ...row, key, solution: S.get(L.levelStr, true) }]));
}
function mend(file, o = {}) {
  const S = require("./solutions.js"), t0 = Date.now(), L = readGdlvl(file), was = S.clearing(L, file), secs = () => +((Date.now() - t0) / 1000).toFixed(1);
  if (was && was.ok) return { state: "clears", s: secs() };
  const full = GD.makeWorld(L.level.objects, L.level.header), q = L.level.objects.length ? borrowed(full) : null;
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
module.exports = { fix, mend };

if (require.main === module) {
  const args = process.argv.slice(2), i = args.indexOf("--ms"), j = args.indexOf("--repairs"), OUT = path.join(ROOT, "local", "routefix"), count = {};
  const files = args.includes("--all") ? fs.readdirSync(path.join(ROOT, "levels")).filter(f => f.endsWith(".gdlvl")).map(f => path.join(ROOT, "levels", f)) : args.filter(a => a.endsWith(".gdlvl")).map(f => path.resolve(f));
  if (!files.length) { console.log(fs.readFileSync(__filename, "utf8").split("\n").filter(l => l.startsWith("//")).join("\n")); process.exit(1); }
  fs.mkdirSync(OUT, { recursive: true }); fs.writeFileSync(path.join(OUT, "last.jsonl"), "");
  for (const f of files) {
    const name = path.basename(f, ".gdlvl"); let r; try { r = mend(f, { dry: args.includes("--dry"), repairMs: i >= 0 ? +args[i + 1] : undefined, maxRepairs: j >= 0 ? +args[j + 1] : undefined }); } catch (e) { r = { state: "error", note: e.message }; }
    count[r.state] = (count[r.state] || 0) + 1; fs.appendFileSync(path.join(OUT, "last.jsonl"), JSON.stringify({ name, ...r }) + "\n");
    if (r.state !== "clears" || files.length === 1) console.log(`${r.state.padEnd(12)} ${name}${r.block != null ? `: died at ${r.pct}%, block ${r.block} (${r.why})` : ""}${r.repairs ? `, ${r.repairs} repair(s)` : ""}${r.note ? `; ${r.note}` : ""}, ${r.s} s`);
  }
  if (files.length > 1) console.log(Object.entries(count).map(([k, v]) => `${v} ${k}`).join(", "));
  process.exit(count["not repaired"] || count.dies || count.error ? 1 : 0);
}
