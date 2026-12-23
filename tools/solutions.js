// node tools/solutions.js [--all | <level.gdlvl> ...] [--fresh | --windows]  -- solve levels ONCE, on the PC, and keep the answer
//   --fresh: solve again from scratch (the sweep's current route ranking: off the walls, then fewest presses)
//   instead of re-planning the saved inputs
//
// The viewer and the phone page replay a saved solution instead of solving in the browser (a 60 s
// level with modes takes minutes to solve; on the phone the page looked hung). A solution is
// {ok, events} -- lib/natural.js's natural replay when it works -- cached by the level's content in
// local/solutions/<hash>.json (shared folder). tools/index_levels.js puts the cached solution of
// each repo level into viewer/routes.jsonl (in git) and viewer/levels.js (generated); tools/make.js and tools/wip.js save one whenever they solve.
// Each carries `physics` (the commit of lib/physics.js / lib/objects*.js it was solved on): after a
// physics change, get() treats older ones as stale and they are solved again.
// --all: solve every repo level that has none yet (one at a time; heavy levels take minutes).
// Each also carries `plan` (the last commit of lib/natural.js or lib/difficulty.js: the route planner and its humanCost judge). When only the plan is older, or the physics
// is older but the saved inputs still finish the level, solve() re-plans from them (a few seconds)
// instead of solving again; --all does that for every repo level.
// Each beaten one also carries `windows` -- every input's timing window (lib/windows.js, a player's window):
// [[0 press / 1 release, tick, lo, hi, tap's release index or -1], ...], stamped `win` with the commit of
// lib/windows.js + lib/difficulty.js. The viewer and the phone show them at once instead of measuring them
// on every open (seconds on the PC, longer on the phone: "it resolves every time I select a level?", the
// user, 2026-11-23). --windows: add or refresh only the windows of saved solutions (no re-solving).
if (require.main === module) require("./heavy.js").claim();   // one heavy job at a time (tools/heavy.js)
const fs = require("fs"), path = require("path"), crypto = require("crypto");
const { GD, readGdlvl } = require("./io.js");
Object.assign(GD, require("../lib/natural.js"), require("../lib/difficulty.js"));
const WIN = require("../lib/windows.js");
const DIR = process.env.GDLM_SOLUTIONS_DIR || path.join(__dirname, "..", "local", "solutions");   // GDLM_SOLUTIONS_DIR: tests

// key 155 (GD's colour-batch index) is left out of the hash: levels stopped carrying it on 2026-11-24 (tools/io.js
// strip155) and a level with and without it is the same level (tools/strip155.js moved the saved routes over)
const keyOf = levelStr => crypto.createHash("sha1").update(String(levelStr).replace(/,155,[^,;]*/g, "")).digest("hex").slice(0, 16);
// a window cache kept for later runs (humanPlan, warmWindows): the level's key and what the code it was measured with says
// (physics, objects, the natural plan, difficulty, the window code), committed or not, so a cache from other code is never read
let CODE = null;
const codeKey = () => CODE = CODE || (() => { const h = crypto.createHash("sha1"), lib = path.join(__dirname, "..", "lib");
  for (const f of fs.readdirSync(lib).filter(f => /^(physics|objects.*|dual|natural|difficulty|windows)\.js$/.test(f)).sort()) h.update(f).update(fs.readFileSync(path.join(lib, f)));
  return h.digest("hex").slice(0, 8); })();
const wcKey = levelStr => keyOf(levelStr) + "-" + codeKey();
// the physics a solution was solved on: the last commit that changed lib/physics.js or lib/objects*.js
// (as tools/difficulty_solve.js stamps the official answers). A cached solution from other physics is
// stale: get() returns null for it, so it is solved again.
let PHYS = null;
function physicsCommit() {
  if (PHYS === null) {
    try { PHYS = require("child_process").execSync("git log -1 --format=%h -- lib/physics.js lib/dual.js lib/objects.js lib/objects_extra.js lib/objects_gd22.js", { windowsHide: true, cwd: path.join(__dirname, ".."), encoding: "utf8" }).trim(); } catch (e) { PHYS = ""; }
  }
  return PHYS;
}
let PLAN = null;
function planCommit() {
  if (PLAN === null) {
    try { PLAN = require("child_process").execSync("git log -1 --format=%h -- lib/natural.js lib/difficulty.js", { windowsHide: true, cwd: path.join(__dirname, ".."), encoding: "utf8" }).trim(); } catch (e) { PLAN = ""; }
  }
  return PLAN;
}
let WINC = null;
function windowsCommit() {
  if (WINC === null) {
    try { WINC = require("child_process").execSync("git log -1 --format=%h -- lib/windows.js lib/difficulty.js", { windowsHide: true, cwd: path.join(__dirname, ".."), encoding: "utf8" }).trim(); } catch (e) { WINC = ""; }
  }
  return WINC;
}
// every input's window of a beaten solution, measured now (seconds to a minute: a heavy job's work)
function measureWindows(level, sol, wIn) {
  if (!sol || !sol.ok || !sol.events || !sol.events.length) return sol;
  // wIn: the world the natural plan costed its routes on (its window cache is warm: the windows are already there)
  const w = wIn || GD.makeWorld(level.objects, level.header), ev = sol.events.slice().sort((a, b) => a.tick - b.tick);
  const path0 = GD.run(GD.playWorld(w), ev).path;
  sol.windows = WIN.inputWindows(w, ev, path0, {}).map(x => [x.type === "release" ? 1 : 0, x.tick, x.lo, x.hi, x.j]);
  sol.win = windowsCommit();
  return sol;
}
const windowsFresh = s => !!s && (!s.ok || (Array.isArray(s.windows) && (!windowsCommit() || s.win === windowsCommit())));
const fresh = s => !!s && (!s.physics || !physicsCommit() || s.physics === physicsCommit()) && (!planCommit() || s.plan === planCommit());
// this computer's solution, else the one in git (viewer/routes.jsonl): a fresh clone replays what everyone else solved
function get(levelStr, any) {
  let s;
  try { s = JSON.parse(fs.readFileSync(path.join(DIR, keyOf(levelStr) + ".json"), "utf8")); }
  catch (e) { s = process.env.GDLM_SOLUTIONS_DIR ? null : require("./viewer_routes.js").byKey(keyOf(levelStr));
    if (!s || (!any && !s.physics)) return null; s = { ...s }; }
  if (!any && s.physics && physicsCommit() && s.physics !== physicsCommit()) return null; // stale
  return s;
}
// what differs between two levels as far as play goes: a block with blocks on all four sides counts as nothing, there or not.
// The last pass of a dressed level takes those out (tools/thin.js hollow), so every build had 2,800 blocks "more" than the
// file of the build before it, all along the level, and no window could be carried
function playDiff(a, b) {
  const d = require("../lib/incsolve.js").incsolve.diffObjects(a, b), T = require("./thin.js"), drop = (l, objects) => { if (!l.length) return l;
    const h = T.hollow({ objects }); return h.size ? l.filter(i => !h.has(i)) : l; };
  return { ...d, removed: drop(d.removed, a), added: drop(d.added, b) };
}
// the world of the level as it is written, with the windows measured on the world its route was planned on (w: before the jump
// marks went in and tools/thin.js / objopt.js took objects out). A window's key names objects and triggers by their place in the
// list, so windows saved under the written level with the numbers of the unfinished one could never be used again (2026-12-23:
// "0 carried" on every make), and the last inputs' windows were those of a level with another end.
function writtenWorld(level, w) {
  const lw = GD.makeWorld(level.objects, level.header);
  if (!w.objects) return lw;
  try { const INC = require("../lib/incsolve.js").incsolve, d = playDiff(w.objects, level.objects), h = level.header;
    INC.carryWindows(w, lw, INC.influence(w, lw, d, h, h), d); } catch (e) { /* cold */ }
  return lw;
}
function put(levelStr, sol, level, w) {
  // the plan stamp says which lib/natural.js made this route: only fromRun (which runs the natural plan) sets
  // it; a copied route keeps its own, so it shows up stale and is re-planned (make.js --look once copied an
  // old one-long-hold route and stamped it current: GDLM 45 wip v8, 2026-11-23)
  sol.physics = physicsCommit(); if (sol.plan === undefined) sol.plan = null; sol.solvedAt = new Date().toISOString();
  if (level && w && w.objects !== level.objects) w = writtenWorld(level, w);
  if (level) { try { measureWindows(level, sol, w); } catch (e) { delete sol.windows; } }
  // the window cache of that world goes along (local/solutions/wc/), so a later edit of this level starts warm
  if (w && GD.exportWindowCache) try { const ex = GD.exportWindowCache(w), IS = require("./inc_store.js"); IS.saveWindowCache(keyOf(levelStr), ex); IS.saveWindowCache(wcKey(levelStr), ex); } catch (e) { /* a cache */ }
  if (level) incSave(levelStr, sol, level, w);
  fs.mkdirSync(DIR, { recursive: true });
  fs.writeFileSync(path.join(DIR, keyOf(levelStr) + ".json"), JSON.stringify(sol));
  return sol;
}
// incremental solving (PHYSICS.md "Incremental solving"): a beaten route keeps checkpoints (its exact state about
// every second, ~10-30 KB), its level is kept by hash (local/solutions/lv/) and its sections go into the section
// cache, so an edit, a cut or a join of this level later re-solves only what changed (tools/incsolve.js)
function incSave(levelStr, sol, level, wIn) {
  try {
    const INC = require("../lib/incsolve.js").incsolve, ST = require("./inc_store.js");
    ST.saveLevel(keyOf(levelStr), levelStr, sol.name);
    if (!sol.ok || !sol.events || !sol.events.length) return;
    // (run without the triggers that only move deco: canon() leaves those out of a state anyway, tests/written_windows.js)
    const w = GD.playWorld(wIn && wIn.objects === level.objects ? wIn : GD.makeWorld(level.objects, level.header)), p = GD.run(w, sol.events).path;
    sol.checkpoints = INC.checkpoints(w, sol.events, p);
    if (INC.finishes(w, { done: p[p.length - 1].done, end: p[p.length - 1] })) INC.cacheRoute(w, sol.events, p, ST.sections(), { stamp: physicsCommit() + "/" + planCommit() });
  } catch (e) { delete sol.checkpoints; }
}
// from a solver result already in hand (make.js has one): natural plan, saved
// opts.name (the level's name) or opts.planned: the build's planned presses (tools/planned.js), which the
// human route presses on where they clear
function fromRun(level, levelStr, r, opts) {
  opts = opts || {};
  // opts.human: humanPlan()'s result, made once by the caller (make.js plans it before the jump indicators and uses the
  // same route for them, the prejump check and this save: PERF.md, the natural plan ran twice per make)
  const h = opts.human || humanPlan(level, r, opts);
  const sol = r && r.ok ? { ok: true, events: h.events, kind: h.kind, why: h.why, plan: planCommit() }
    : { ok: false, kind: "unbeaten", events: (r && r.trail) || [], dieX: r && r.dieAt && r.dieAt.x, why: r && r.why, skipped: r && r.skipped, plan: planCommit() };
  return put(levelStr, sol, level, h.w);
}
// the human route of a solver result: { events, kind: "human" | "limit", why, w } (w: the world it was costed on, its
// window cache warm for put's windows). Decoration with no hitbox added after it (indicators, lane) changes nothing.
function humanPlan(level, r, opts) {
  opts = opts || {};
  const planned = opts.planned || (opts.name ? require("./planned.js").plannedFor(opts.name, opts.file) : []);
  const w = GD.makeWorld(level.objects, level.header);
  // an incremental re-solve hands its world (r.world): its timing windows carry over to this one (make.js adds
  // jump indicators after the check, decoration that changes no window)
  if (r && r.world) try { const INC = require("../lib/incsolve.js").incsolve, d = INC.diffObjects(r.world.objects, level.objects);
    INC.carryWindows(r.world, w, INC.influence(r.world, w, d, level.header, level.header), d); } catch (e) { /* cold */ }
  // no world handed over (a seeded solve, or a fresh solve): windows measured by an earlier build (PERF.md "Rebuilds": a
  // rebuild with nothing changed measured every window again, ~95 s of the short Hellgate's ~115 s make). This exact level
  // seen before (its humanPlan-stage world, same code): its whole cache. Else the previous build's (opts.base: its final level,
  // the cache put() saved with it), carried wherever this level's gameplay is the same -- the same exact carry as above.
  // Both exact: a window depends only on what its key holds, so the route and every window come out the same as cold.
  let hpKey = null;
  if (!(r && r.world)) try {
    const IS = require("./inc_store.js"), ls = GD.serializeLevel({ header: level.header, objects: level.objects }); hpKey = "hp-" + wcKey(ls);
    const own = IS.loadWindowCache(hpKey);
    // (a route taken as the pieces' own presses costs no window here, so its cache is empty: that is no earlier build to start
    // from, and until 2026-12-23 it kept the previous build's windows out, every one measured again on every make)
    if (own && own.entries && own.entries.length) { const n = GD.importWindowCache(w, own); if (opts.log !== false) console.log(`   windows: ${n} from an earlier build of this same level`); }
    else if (opts.base && opts.base.level && opts.base.levelStr) {
      const INC = require("../lib/incsolve.js").incsolve, wc = IS.loadWindowCache(wcKey(opts.base.levelStr));
      // the old level was read back from its file (objects with their props), this one is in memory: compared as written
      const cur = GD.parseLevel(ls).objects;
      if (wc && cur.length === level.objects.length) { const wOld = GD.makeWorld(opts.base.level.objects, opts.base.level.header), d = playDiff(opts.base.level.objects, cur);
        const n = INC.carryWindows(wOld, w, INC.influence(wOld, w, d, opts.base.level.header, level.header), d, wc);
        if (opts.log !== false) console.log(`   windows: ${n} carried from the previous build`); } } } catch (e) { /* cold */ }
  // THE DEFAULT (the user, 2026-11-23: "let's by default solve with the human route, then in the limits we
  // will see"): every saved route is the human route -- lib/natural.js with humanCost (no skips, no unneeded
  // presses, short taps, holds only where the mode needs them, early in each window, flying the safe line).
  // kind "human"; "limit" when no human route finishes (the raw solver route is kept, with why);
  // "unbeaten" when the solver itself is stuck.
  if (!(r && r.ok)) return { events: [], kind: "unbeaten", w };
  let events = r.events, kind = "limit", why = "the natural plan could not finish the level: the solver's raw route";
  // an incremental re-solve (r.inc, lib/incsolve.js): the route outside [from, to] is already the old natural
  // route, so only that window is planned again
  const win = r.inc && !r.inc.reused && r.inc.from != null ? [r.inc.from, r.inc.to] : null;
  // every candidate is checked before it is saved (polish, GDLM 44 hellgate, 2026-11-24): the plan, not only the solver's
  // route, must skip no portal or orb (a fresh solve's plan walked under a wave portal the raw route took), and a
  // windowed re-plan must add no jump over nothing (an incremental re-solve kept 13 old presses that no longer fit):
  // a windowed or reused plan that fails either is replaced by a whole-level plan
  const N = GD.pointlessJumps || (() => []), wP = GD.playWorld(w);   // questions about play only: no deco triggers fire
  const clean = n => n && n.path[n.path.length - 1].done && !GD.skipCheck(wP, n.path, n.events);
  // a seeded route with at most 3 small repairs at joins (tools/check.js r.seeded): its presses are the generated pieces' own plans, the human
  // route ("the plan is the route", PERF.md) -- taken as it is when it clears, skips nothing and has no jump over nothing.
  // The full Hellgate's whole-level natural plan took ~45 min of a 50 min make (Evgeni 2026-11-30: "50 minutes? we aimed for 5").
  // The cap grows with the level (Evgeni 2026-12-02, "what takes so long": GDLM 103's 33 sections needed ~40 join repairs, so its make
  // fell back to the whole-level natural plan, ~35 of its 40 min): a fifth of the pieces' presses, the route still checked below
  if (r.seeded && r.seeded.repairs <= Math.max(3, Math.round(0.2 * (r.seeded.seeds || 0))) && !r.inc && process.env.GDLM_SEEDED_HUMAN !== "0") try {
    let q = { events: r.events, path: GD.run(wP, r.events).path };
    // a jump over nothing in the pieces' presses (GDLM 103: 1 of 257) is dropped and the next presses re-timed, as the natural
    // plan's last step does -- not a 16 min whole-level plan for one press (tools/seedwhy.js says why a route is refused)
    if (clean(q) && N(wP, q.events).length && GD.dropPointless) { const ev = GD.dropPointless(wP, q.events, q.path), q2 = { events: ev, path: GD.run(wP, ev).path };
      if (clean(q2) && N(wP, ev).length < N(wP, q.events).length) q = q2; }
    if (clean(q) && !N(wP, q.events).length) {
      if (hpKey && GD.exportWindowCache) try { require("./inc_store.js").saveWindowCache(hpKey, GD.exportWindowCache(w)); } catch (e) {}
      if (opts.log !== false) console.log(`   human route: the pieces' own presses (seeded, ${r.seeded.repairs} repair(s))`);
      return { events: q.events, kind: "human", w, seeded: true }; }
    // say why it was refused: the whole-level natural plan after this is most of a long level's make (GDLM 103: 16 of 27 min)
    if (opts.log !== false) { const end = q.path[q.path.length - 1], sk = end.done ? GD.skipCheck(wP, q.path, q.events) : null, pj = N(wP, q.events);
      console.log(`   human route: the pieces' presses refused (${!end.done ? "does not clear, dies at block " + (end.x / 30).toFixed(1) : sk ? "skips: " + JSON.stringify(sk).slice(0, 160) : ""}${pj.length ? pj.length + " jump(s) over nothing, first at tick " + JSON.stringify(pj[0]).slice(0, 80) : ""}): the whole-level natural plan`); }
  } catch (e) { if (opts.log !== false) console.log("   human route: seeded check failed (" + e.message + ")"); }
  try { let n = r.inc && r.inc.reused ? { events: r.events, path: GD.run(w, r.events).path } : GD.naturalPlan(w, r, level.objects, win ? { cost: true, window: win, planned } : { cost: true, planned });
    if ((r.inc || win) && (!clean(n) || N(w, n.events).length)) { const f = GD.naturalPlan(w, r, level.objects, { cost: true, planned });
      if (clean(f) && (!clean(n) || N(w, f.events).length < N(w, n.events).length)) n = f; }
    if (clean(n)) { events = n.events; kind = "human"; why = undefined; }
    else if (n && n.path[n.path.length - 1].done) why = "the natural plan skips a portal or orb the solver's route takes: the solver's raw route"; } catch (e) { why = "natural plan failed: " + e.message; }
  if (hpKey && GD.exportWindowCache) try { require("./inc_store.js").saveWindowCache(hpKey, GD.exportWindowCache(w)); } catch (e) { /* a cache */ }
  return { events, kind, why, w };
}
// a saved solution as a solver result with its timing windows: clicks carry lo / hi (tools/sightread.js opts.route);
// with a world w also actions with lo / hi / ms (lib/difficulty.js opts.actions, as tools/score.js judges a saved route).
// null when its windows are missing or from another route.
function routeOf(sol, w) {
  if (!sol || !sol.ok || !sol.events || !Array.isArray(sol.windows)) return null;
  const win = new Map(sol.windows.map(([k, tick, lo, hi]) => [(k ? "r" : "p") + tick, { lo, hi }]));
  const path = w ? GD.run(w, sol.events).path : null;
  // inputs after the run is done (a story level's ending taps) have no window (lib/difficulty.js measureWindows skips
  // them): they are not part of the route to judge (GDLM 95: one of them made the prejump check solve the whole level)
  const lastWin = sol.windows.reduce((m, x) => Math.max(m, x[1]), -1);
  const clicks = sol.events.filter(e => e.tick <= lastWin || win.has((e.type === "release" ? "r" : "p") + e.tick))
    .map(e => Object.assign({ type: e.type, tick: e.tick, x: path ? (path[e.tick] || {}).x : undefined }, win.get((e.type === "release" ? "r" : "p") + e.tick) || {}));
  if (clicks.some(c => c.type === "press" && c.lo == null)) return null;
  const out = { ok: true, events: sol.events, clicks, saved: true };
  if (w) {
    const ms = (lo, hi) => (hi - lo + 1) / GD.PHYS.TPS * 1000;
    out.actions = GD.actionsOf(sol.events).filter(a => a.tick <= lastWin).map(a => { const v = win.get((a.type === "release" ? "r" : "p") + a.tick);
      const s0 = path[Math.min(a.tick, path.length - 1)] || {};
      return v ? Object.assign(a, { lo: v.lo, hi: v.hi, ms: ms(v.lo, v.hi), x: s0.x, mode: s0.mode, sp: s0.sp }) : null; });
    if (out.actions.some(a => !a)) return null;
    out.path = path;
  }
  return out;
}
// a saved solution's windows, measured and saved when missing or from older window code (no re-solving)
function withWindows(level, levelStr, sol) {
  if (!sol || windowsFresh(sol)) return sol;
  measureWindows(level, sol);
  fs.mkdirSync(DIR, { recursive: true });
  fs.writeFileSync(path.join(DIR, keyOf(levelStr) + ".json"), JSON.stringify(sol));
  return sol;
}
// cached, or solve now
function solve(level, levelStr, opts) {
  opts = opts || {};
  const c = opts.fresh ? null : get(levelStr, true);
  // a fresh cached route stands -- unless the level has a plan and the cached route is not it (a solver route saved
  // before the plan landed: GDLM 62 was scored on a 25-press solver route instead of its 50-input plan)
  const hasPlan = (opts.name || opts.file) && (() => { try { const pe = require("./planned.js").plannedEvents(opts.name, opts.file); return Array.isArray(pe); } catch (e) { return false; } })();
  if (fresh(c) && (!hasPlan || c.source === "planned")) return withWindows(level, levelStr, c);
  const w = GD.makeWorld(level.objects, level.header);
  // the level's own planned inputs (a beat-first build's taps and ship schedule, tools/planned.js plannedEvents), when
  // they clear it as-is and skip nothing: that IS the route -- the designer's presses, no solving (GDLM 62, 2026-11-24)
  if (opts.name || opts.file) try {
    const pe = require("./planned.js").plannedEvents(opts.name, opts.file);
    if (Array.isArray(pe)) { const q = GD.run(w, pe);   // [] = an auto level (no press)
      if (!q.dead && (q.done || q.end.x >= w.endX) && !GD.skipCheck(w, q.path, pe)) {
        const sol = { ok: true, events: pe, kind: "human", source: "planned", plan: planCommit() };
        return withWindows(level, levelStr, put(levelStr, sol, level, w)); } }
  } catch (e) { /* no plan: as below */ }
  // the saved inputs still finish it: only the replay plan needs redoing
  // (and skip nothing: the no-skip rule; a route that now skips is solved again)
  if (c && c.ok && c.events && c.events.length) {
    const q = GD.run(w, c.events);
    if (!q.dead && (q.done || q.end.x >= w.endX) && !GD.skipCheck(w, q.path, c.events)) {
      // same replay plan code: only the physics stamp was old -- restamp, no work (a physics change no longer
      // makes every viewer page solve its levels again)
      if (c.plan === planCommit()) { const keep = Object.assign({}, c); delete keep.physics; delete keep.solvedAt; return put(levelStr, keep); }
      return fromRun(level, levelStr, { ok: true, events: c.events }, opts);
    }
  }
  // the saved route breaks under the new physics: re-solve only from its first changed stretch, back onto
  // its saved checkpoints (lib/incsolve.js refresh), before solving the whole level
  if (c && c.ok && c.checkpoints) try {
    const r = require("../lib/incsolve.js").incsolve.refresh(w, c.events, c.checkpoints);
    if (r.ok && !r.kept) return fromRun(level, levelStr, { ok: true, events: r.events, inc: { from: r.from, to: r.to, rejoined: r.rejoined } }, opts);
  } catch (e) { /* solve it whole */ }
  // no press at all clears it (an auto level from a builder that left no plan): that is the route, no search
  // (2026-11-26: wip put solved an autobeat level for 26 min)
  try { const q = GD.run(w, []);
    if (!q.dead && (q.done || q.end.x >= w.endX) && !GD.skipCheck(w, q.path, [])) return withWindows(level, levelStr, put(levelStr, { ok: true, events: [], kind: "human", source: "auto", plan: planCommit() }, level, w));
  } catch (e) { /* solve it */ }
  return fromRun(level, levelStr, GD.solveAny(w), opts);
}

// a world of a SAVED level, warmed with the timing windows its last put() measured (local/solutions/wc/): checks that price
// every press again (secbalance, robotfree) start from them instead of measuring all again (2026-12-14: rules.js on RainbowRoad
// v20 took 8-15 min, section balance alone 223 s, against ~30 s on other levels). Exact: a window depends only on its key.
// Within one process every world of the level shares one set of windows (SHARE), so the rules measure each window once.
const SHARE = new Map();
function warmWindows(w, levelStr) {
  const k = wcKey(levelStr);
  if (!SHARE.has(k)) { const wc = require("./inc_store.js").loadWindowCache(k); if (SHARE.size > 3) SHARE.clear(); SHARE.set(k, new Map(wc && wc.v === 1 ? wc.entries : [])); }
  GD.shareWindowCache(w, SHARE.get(k)); return SHARE.get(k).size;
}
// windows of the last measured version of a level (same name, same code), carried onto w wherever the change cannot reach them:
// an edit measures again only the clicks near it, a deco round none (lib/incsolve.js influence + carryWindows; exact:
// tests/carry_windows.js). How many came over; 0 when no earlier version was measured.
function carryFromLast(L, w) {
  const IS = require("./inc_store.js"), INC = require("../lib/incsolve.js").incsolve, own = keyOf(L.levelStr);
  for (const h of IS.byName(L.name || "").reverse()) {
    if (h === own) continue;
    const wc = IS.loadWindowCache(h + "-" + codeKey()), old = wc && IS.loadLevel(h); if (!old) continue;
    const A = GD.parseLevel(old), wOld = GD.makeWorld(A.objects, A.header), d = INC.diffObjects(A.objects, L.level.objects);
    return INC.carryWindows(wOld, w, INC.influence(wOld, w, d, A.header, L.level.header), d, wc);
  }
  return 0;
}
// measure a route's windows and its difficulty once, on all cores, and keep them on disk for the processes and worker threads
// that judge the level next (tools/rules.js: seven rules price every press). Nothing to do when they are there already.
function warmRoute(L, events) {
  const IS = require("./inc_store.js"), k = wcKey(L.levelStr), w = GD.makeWorld(L.level.objects, L.level.header), n = warmWindows(w, L.levelStr);
  if (!n) try { carryFromLast(L, w); } catch (e) { /* measured from scratch */ }
  GD.measureWindows(w, events, {}); GD.difficulty(w, { events }, {});
  const ex = GD.exportWindowCache(w); if (ex.entries.length > n) IS.saveWindowCache(k, ex);
  if (L.name) IS.saveLevel(keyOf(L.levelStr), L.levelStr, L.name);
  return ex.entries.length;
}
// the route to judge a level by, whatever physics it was solved on: the first of the saved one, the one in git and the build's
// planned presses that still clears today: {ok: true, events, from}; when every one dies, the one that gets furthest:
// {ok: false, events, from, pct, x, why}; null with none. (get() alone answers null for a route saved on older physics, so a
// fresh clone judged most levels with no route at all.)
const CLEARING = new Map();
function clearing(L, file) {
  const key = keyOf(L.levelStr) + "|" + (file || "");
  if (!CLEARING.has(key)) { if (CLEARING.size > 50) CLEARING.clear(); CLEARING.set(key, findClearing(L, file)); }
  return CLEARING.get(key);
}
function findClearing(L, file) {
  const cands = [], side = file && file.replace(/\.gdlvl$/, ".planned.json");
  for (const any of [false, true]) { const s = get(L.levelStr, any); if (s && s.ok !== false && s.events) cands.push({ events: s.events, from: "saved route" }); }
  // (<level>.route.json: a level put out of a cloud build has only that)
  for (const f of side ? [side, file.replace(/\.gdlvl$/, ".route.json")] : []) if (fs.existsSync(f)) try { const j = JSON.parse(fs.readFileSync(f, "utf8")); if (j && Array.isArray(j.events)) cands.push({ events: j.events, from: "route beside the level" }); } catch (e) { /* not a route file */ }
  const ev = require("./planned.js").plannedEvents(L.name || "", file); if (ev) cands.push({ events: ev, from: "planned presses" });
  if (!cands.length) return null;
  const w = GD.playWorld(GD.makeWorld(L.level.objects, L.level.header)); let best = null;
  for (const c of cands) {
    const r = GD.run(w, c.events), e = r.path[r.path.length - 1], x = GD.progressX(e);
    if (r.done || (!e.dead && e.x >= w.endX)) return { ok: true, events: c.events, from: c.from };
    if (!best || x > best.x) best = { ok: false, events: c.events, from: c.from, pct: +Math.min(100, 100 * x / w.endX).toFixed(1), x, why: e.why || "" };
  }
  return best;
}
// where this computer keeps a level's solution
const fileOf = levelStr => path.join(DIR, keyOf(levelStr) + ".json");
module.exports = { get, fileOf, clearing, put, fromRun, humanPlan, routeOf, solve, keyOf, physicsCommit, planCommit, fresh, withWindows, windowsFresh, measureWindows, warmWindows, warmRoute, playDiff, writtenWorld };

if (require.main === module) {
  const args = process.argv.slice(2);
  let files = args.filter(a => a.endsWith(".gdlvl"));
  if (args.includes("--all")) for (const d of ["levels", "examples"]) {
    const dir = path.join(__dirname, "..", d);
    if (fs.existsSync(dir)) files = files.concat(fs.readdirSync(dir).filter(f => f.endsWith(".gdlvl")).map(f => path.join(d, f)));
  }
  if (!files.length) { console.log("usage: node tools/solutions.js [--all | <level.gdlvl> ...]"); process.exit(1); }
  for (const f of files) {
    const L = readGdlvl(f);
    const again = args.includes("--fresh");
    if (args.includes("--windows")) {                 // only the windows of what is saved
      const c = get(L.levelStr, true);
      if (!c || !fresh(c)) { console.log(`${f}: no fresh saved solution (solve it first)`); continue; }
      if (windowsFresh(c)) { console.log(`${f}: windows saved already`); continue; }
      const t0 = Date.now(); withWindows(L.level, L.levelStr, c);
      console.log(`${f}: ${(c.windows || []).length} windows measured in ${((Date.now() - t0) / 1000).toFixed(0)} s`); continue;
    }
    if (!again && fresh(get(L.levelStr, true)) && windowsFresh(get(L.levelStr, true)) && (get(L.levelStr, true).source === "planned" || !Array.isArray(require("./planned.js").plannedEvents(L.name, f)))) { console.log(`${f}: saved already`); continue; }
    const t0 = Date.now();
    const s = solve(L.level, L.levelStr, { fresh: again, name: L.name, file: f });
    console.log(`${f}: ${s.ok ? "beaten" : "not beaten"}, ${s.events.length} inputs, solved in ${((Date.now() - t0) / 1000).toFixed(0)} s`);
  }
  require("./index_levels.js").buildIndex();
}
