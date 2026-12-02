// node tools/tight.js [n ...] [--fix] [--coins]   -- main levels' timings too hard for the level (the user, 2026-11-25:
//   "in the main levels, wherever a timing is too hard for the level, its probably not the path").
// Per level: every input of the viewer's human route (local/official_NN.json; --coins: official_NN_coins.json) and its
// player window (lib/windows.js), against the level's tier floor -- FLOOR below: 100 ms Easy / Normal, 90 Hard, 80 Harder, 60 Insane,
// 30 Demon (raised 2026-11-28 from the board's first cut 40/30/20). Each press under the floor is a spot where the route is probably not the
// intended one. --fix re-searches those spots (lib/difficulty.js easierRoute, only for inputs under the floor: drop /
// move / add taps around it that rejoin the route, judged by the windows and the joint chance) and saves the route when
// it got easier and still clears every portal. What stays under the floor is listed: a physics lead or a path the local
// search cannot reach (a different branch further back). Steering inputs (ship / wave / swing) are not re-searched.
// Every level: the WIDEN (8) tightest jumps are re-searched too, whatever the floor (2026-12-02, ToE 0:55); ship legs under 100 ms are merged like the wave's.
// Also holdable staircases (--fix folds each run of cube taps a hold takes into one hold: lib/difficulty.js holdRoute,
// Evgeni 2026-11-29 "fake" busiest cards; --fix keeps it when the route still clears every portal). And wave jitter (legs under 100 ms; --fix merges them, lib/natural.js mergeLegs). Windows are cached in local/mains/windows/ keyed by route + physics + windows commits. DIFFICULTY.md "Too tight for
// the level". tools/mains.js runs --fix after every job it does.
if (require.main === module) require("./heavy.js").claim();
const fs = require("fs"), path = require("path"), crypto = require("crypto");
const { GD } = require("./io.js");
require("../lib/difficulty.js"); const WIN = require("../lib/windows.js");
const ROOT = path.join(__dirname, ".."), TPS = GD.PHYS.TPS;
// raised 2026-11-28 after Evgeni's notes on the showcase pictures: Jumper's (Harder) 71 ms hardest jump "is clearly wrong, the
// path should have been falling down creating a much easier timing"; Electroman's 83 ms "cant be". The first cut was 40/30/20.
// time limits (Evgeni 2026-11-30: "7+ hours???" -- a --fix on Fingerdash held a heavy slot 7 h): 3 min a spot (the stuck-spot
// rule), 20 min for a level's whole re-search; a spot past it is listed as stuck, the route kept as it was there
const SPOT_MS = 180000, TOTAL_MS = 20 * 60000;
// the tightest WIDEN jump presses are re-searched on every level, up to WIDEN_MS (2026-12-02)
const WIDEN = 8, WIDEN_MS = 250;
const FLOOR = { Easy: 100, Normal: 100, Hard: 90, Harder: 80, Insane: 60, Demon: 30 };
const tag = n => String(n).padStart(2, "0");
const msOf = ticks => ticks * 1000 / TPS;

function windowsOf(n, w, events, runPath, kind) {
  const S = require("./solutions.js");
  const key = crypto.createHash("sha1").update(JSON.stringify(events) + S.physicsCommit() + (S.windowsCommit ? S.windowsCommit() : "")).digest("hex").slice(0, 16);
  const f = path.join(ROOT, "local", "mains", "windows", `official_${tag(n)}${kind}.json`);
  try { const c = JSON.parse(fs.readFileSync(f, "utf8")); if (c.key === key) return c.windows; } catch (e) {}
  const ws = WIN.inputWindows(w, events, runPath, {}).map(x => ({ type: x.type, tick: x.tick, lo: x.lo, hi: x.hi }));
  fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, JSON.stringify({ key, windows: ws }));
  return ws;
}

function check(n, opts) {
  const ds = require("./difficulty_solve.js"), RATED = require("./difficulty.js").RATED;
  const kind = opts.coins ? "_coins" : "", file = path.join(ROOT, "local", `official_${tag(n)}${kind}.json`);
  if (!fs.existsSync(file)) return { n, none: true };
  const doc = JSON.parse(fs.readFileSync(file, "utf8")), face = RATED[n][1], floor = FLOOR[face];
  const L = GD.parseLevel(ds.levelText(n)), w = GD.makeWorld(L.objects, L.header);
  if (opts.coins) w.needCoins = true;
  let events = doc.solution.events, r = GD.run(w, events);
  if (!r.done) return { n, name: RATED[n][0], floor, notClear: true };
  const actsOf = (evs, rr) => {
    const ws = windowsOf(n, w, evs, rr.path, kind);
    const rel = new Map(); { let down = null; for (const e of evs) { if (e.type === "press") down = e.tick; else if (down !== null) { rel.set(down, e.tick - down); down = null; } } }
    return ws.map(x => { const s = rr.path[Math.min(x.tick, rr.path.length - 1)];
      return { tick: x.tick, lo: x.lo, hi: x.hi, ms: msOf(x.hi - x.lo + 1), type: x.type, mode: s.mode, x: s.x, dur: rel.get(x.tick) }; });
  };
  let acts = actsOf(events, r);
  const under = a => a.filter(x => x.type !== "release" && x.ms < floor);
  const before = under(acts);
  let log = [], stuck = [];
  const T = {}, t0 = Date.now(), lap = k => { T[k] = +((Date.now() - (T._at || t0)) / 1000).toFixed(1); T._at = Date.now(); };
  lap("windows");
  // the search reaches past the floor: every press under SEARCH ms (100, Demon 60) gets its local re-search, and a change is kept
  // only when it is easier -- Evgeni 2026-11-28 on Electrodynamix's UFO (83 ms, over the Insane floor): "not clicking and clicking
  // later is a bit easier, merging into the same path"
  // ... and the WIDEN tightest jump presses of every level are always re-searched, whatever the floor (Evgeni 2026-12-02 on
  // Theory of Everything's 67 ms UFO click at 0:55: "there are better timings there to do") -- the card's "tightest jump" and
  // the score are only true on the most forgiving route; a change is kept only where the tightest press there opens up
  const jumpMs = acts.filter(x => x.type !== "release" && !/ship|wave|swing/.test(x.mode)).map(x => x.ms).sort((p, q) => p - q);
  const search = Math.min(WIDEN_MS, Math.max(floor, face === "Demon" ? 60 : 100, jumpMs.length ? jumpMs[Math.min(WIDEN, jumpMs.length) - 1] + 0.5 : 0));
  if (opts.fix && acts.some(a => a.type !== "release" && a.ms < search)) {
    const res = GD.easierRoute(w, events, acts, { below: search, lenient: true, spotMs: SPOT_MS, totalMs: TOTAL_MS, debug: opts.debug ? m => console.log("   " + m) : null });
    stuck = (res.log || []).filter(x => x.stuck);
    if (res.changed) {
      const r2 = GD.run(w, res.events), sk = r2.done ? GD.skipCheck(w, r2.path, res.events) : true;
      if (r2.done && !sk) {
        events = res.events; r = r2; log = res.log.filter(x => !x.stuck); acts = actsOf(events, r);
        doc.solution.events = events; doc.solution.tight = { at: new Date().toISOString(), floor, fixed: log };
        fs.writeFileSync(file, JSON.stringify(doc));
        require("./index_levels.js").buildIndex();
      }
    }
  }
  lap("re-route");
  // wave jitter: wave legs under 100 ms (Evgeni 2026-11-28 on Blast Processing's wave over the diamond: "is this how we solve
  // blast processing now?" -- 8 inputs 17-33 ms apart where one hold slides along the roof). --fix merges them (lib/natural.js
  // mergeLegs: a whole run of short legs, then pairs) and keeps the route when it still clears every portal with fewer
  const N = require("../lib/natural.js");
  // ship too (2026-12-02, Hexagon Force's ship: 67 presses in 5 s): its sub-100 ms legs are merged the same way
  const jitter = evs => N.routeCheck(w, evs, L.objects).filter(x => (x.mode === "wave" && x.shortLegs) || (x.mode === "ship" && x.shipShort))
    .map(x => ({ mode: x.mode, legs: x.shortLegs || x.shipShort, from: +(x.from / 30).toFixed(1), to: +(x.to / 30).toFixed(1) }));
  const legs = j => j.reduce((m, x) => m + x.legs, 0);
  const jBefore = jitter(events);
  let jAfter = jBefore;
  if (opts.fix && jBefore.length) {
    const ev2 = N.mergeLegs(w, events, L.objects), r2 = GD.run(w, ev2), sk = r2.done ? GD.skipCheck(w, r2.path, ev2) : true;
    const j2 = r2.done && !sk ? jitter(ev2) : jBefore;
    if (r2.done && !sk && legs(j2) < legs(jBefore)) {
      events = ev2; r = r2; jAfter = j2; acts = actsOf(events, r);
      doc.solution.events = events; doc.solution.waveMerged = { at: new Date().toISOString(), before: legs(jBefore), after: legs(j2) };
      fs.writeFileSync(file, JSON.stringify(doc));
      require("./index_levels.js").buildIndex();
    }
  }
  lap("wave jitter");
  // holdable staircases: a run of cube taps a hold takes becomes one hold, as a person plays it (Evgeni 2026-11-29: the
  // showcase's "busiest stretch" of tapped slabs is "fake"; lib/difficulty.js holdRoute). --fix keeps it when it still clears
  // every portal.
  let held = 0;
  if (opts.fix && (opts.holds !== false)) {
    const hr = require("../lib/difficulty.js").holdRoute(w, events);
    if (hr.merged) {
      const r2 = GD.run(w, hr.events), sk = r2.done ? GD.skipCheck(w, r2.path, hr.events) : true;
      if (r2.done && !sk) {
        events = hr.events; r = r2; held = hr.merged; acts = actsOf(events, r);
        doc.solution.events = events; doc.solution.holds = { at: new Date().toISOString(), merged: hr.merged };
        fs.writeFileSync(file, JSON.stringify(doc));
        require("./index_levels.js").buildIndex();
      }
    }
  }
  lap("holds"); delete T._at;
  const after = under(acts);
  return { n, name: RATED[n][0], face, floor, before: before.length, after: after.map(a => ({ ms: Math.round(a.ms), block: +(a.x / 30).toFixed(1), mode: a.mode })), fixed: log,
    waveJitter: { before: legs(jBefore), after: legs(jAfter), where: jAfter }, held,
    stuck: stuck.map(x => ({ ms: Math.round(x.was), block: +(x.x / 30).toFixed(1), why: x.why })), secs: T };
}

module.exports = { check, FLOOR, WIDEN, WIDEN_MS };
if (require.main === module) {
  const a = process.argv.slice(2), ns = a.filter(x => /^\d+$/.test(x)).map(Number), list = ns.length ? ns : Array.from({ length: 22 }, (_, i) => i + 1);
  const opts = { fix: a.includes("--fix"), coins: a.includes("--coins"), debug: a.includes("--debug") };
  const out = [];
  for (const n of list) {
    let r; try { r = check(n, opts); } catch (e) { console.log(`${n}: ${e.message.split("\n")[0]}`); continue; }
    out.push(r);
    if (r.none) { console.log(`${n}: no ${opts.coins ? "coin " : ""}route`); continue; }
    if (r.notClear) { console.log(`${n} ${r.name}: route does not clear on today's sim (tools/mains.js first)`); continue; }
    console.log(`${String(n).padStart(2)} ${r.name.padEnd(23)} ${r.face.padEnd(6)} floor ${r.floor} ms: ${r.before} under` +
      (opts.fix ? `, ${r.fixed.length} re-routed, ${r.after.length} left` : "") +
      (r.after.length ? "  -- " + r.after.map(x => `${x.ms} ms @ block ${x.block} (${x.mode})`).join("; ") : ""));
    for (const f of r.stuck || []) console.log(`     STUCK block ${f.block} (${f.ms} ms): ${f.why}`);
    if (r.secs) console.log("     time: " + Object.entries(r.secs).map(([k, v]) => `${k} ${v} s`).join(", "));
    for (const f of r.fixed || []) console.log(`     re-routed block ${(f.x / 30).toFixed(1)} (${Math.round(f.was)} ms): ${f.why}`);
    if (r.held) console.log(`     holds: ${r.held} cube taps folded into holds (staircases a person holds)`);
    const wj = r.waveJitter;
    if (wj && wj.before) console.log(`     fly jitter (wave / ship): ${wj.before} legs under 100 ms` + (opts.fix ? `, ${wj.after} left` : "") +
      (wj.where.length ? " -- " + wj.where.map(x => `${x.legs} ${x.mode} in blocks ${x.from}-${x.to}`).join("; ") : ""));
  }
  fs.mkdirSync(path.join(ROOT, "local", "mains"), { recursive: true });
  // one row per level, kept across runs (a run on one level used to wipe the others')
  const tf = path.join(ROOT, "local", "mains", `tight${opts.coins ? "_coins" : ""}.json`);
  let prev = []; try { prev = JSON.parse(fs.readFileSync(tf, "utf8")).levels || []; } catch (e) {}
  const merged = prev.filter(p => !out.some(o => o.n === p.n)).concat(out.map(o => Object.assign({ at: new Date().toISOString() }, o))).sort((a, b) => a.n - b.n);
  fs.writeFileSync(tf, JSON.stringify({ at: new Date().toISOString(), levels: merged }, null, 1));
}
