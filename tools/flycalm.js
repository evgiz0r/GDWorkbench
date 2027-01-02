// node tools/flycalm.js <level.gdlvl> [--write] [--saved]  -- a built level's route with its flights flown calmly (lib/calmfly.js), written to <level>.planned.json with --write
// Why (2027-01-02, GDLM 141): where two parts are joined the solver mends the plan with a switch every 40 ticks, free taps in open air. The corridor says something else, so the
// judge called 27% of the flying inputs the player's own rhythm. Nothing in the level changes, only the presses that show how it is meant to be flown.
"use strict";
if (require.main === module) require("./heavy.js").claim();
const fs = require("fs"), path = require("path"), { GD, readGdlvl } = require("./io.js"), CF = (Object.assign(GD, require("../lib/natural.js")), require("../lib/calmfly.js")), FH = require("../lib/flyhand.js");
const calm = (file, events) => { const L = readGdlvl(file); return calmIn(GD.playWorld(GD.makeWorld(L.level.objects, L.level.header)), events); };
// (o.keep: [ticks]: the flights with one of these in them, or within a second of it, stay as they are)
function calmIn(w, events, o) { const keep = (o && o.keep) || [], off = (a, b) => keep.some(t => t > a - 240 && t < b + 240); const r = GD.run(w, events); if (!r.done || r.dead) return { ok: false, why: "its route dies" };
  // first the taps in flight that change nothing (a slide to the end, a flutter at a gate): out from the end, as long as an imperfect hand still gets through no worse
  const lives = e => { const q = GD.run(w, e); return q.done && !q.dead ? q : null; }, FLY = /^(ship|wave|swing|ufo)$/, N = r.path.length - 1, hand = (run, e, a, b) => FH.rate(GD, w, run, { mode: r.path[a].mode, events: e, a, b, trials: 20 }).mean;
  let ev = events.slice().sort((a, b) => a.tick - b.tick), gone = 0;
  for (let i = ev.length - 2; i >= 0; i--) { const p = ev[i], q = ev[i + 1]; if (p.type !== "press" || !q || q.type !== "release" || !FLY.test((r.path[p.tick] || {}).mode) || q.tick - p.tick > 60) continue; if (off(p.tick, q.tick)) continue;
    const e = ev.filter((_, k) => k !== i && k !== i + 1), run = lives(e); if (!run) continue; const a = Math.max(0, p.tick - 120), b = Math.min(N, run.path.length - 1, p.tick + 360); if (run.path[a].mode !== run.path[p.tick].mode) { ev = e; gone++; continue; }
    if (hand(run, e, a, b) <= hand(lives(ev), ev, a, b) + 0.02) { ev = e; gone++; } }
  if (gone) events = ev;
  const c = CF.calmAll(GD, w, events, { hand: FH, only: keep.length ? s => !off(s.from, s.to) : null }), q = GD.run(w, c.events); return q.done && !q.dead ? { ok: true, events: c.events, gone, done: c.done, left: c.left } : { ok: false, why: "the calm route dies" }; }
module.exports = { calm, calmIn };
if (require.main === module) { const f = path.resolve(process.argv[2]), P = f.replace(/\.gdlvl$/, ".planned.json"), R = path.join(__dirname, ".."), rel = "levels/" + path.basename(f),
    // --saved: from the route the build saved (viewer/routes.jsonl), not from <level>.planned.json, which a rebuild leaves as it was for the version before (GDLM 141, 2027-01-02: "its planned route dies")
    saved = process.argv.includes("--saved") ? fs.readFileSync(path.join(R, "viewer", "routes.jsonl"), "utf8").split("\n").filter(l => l.startsWith('{"file":"' + rel + '"')).map(l => JSON.parse(l)).pop() : null,
    old = saved && saved.solution && saved.solution.events ? { events: saved.solution.events } : JSON.parse(fs.readFileSync(P, "utf8")), r = calm(f, old.events);
  if (!r.ok) { console.log(r.why); process.exit(1); }
  if (r.gone) console.log(`  ${r.gone} taps that changed nothing left out`); for (const d of r.done || []) console.log("  " + JSON.stringify(d).slice(0, 220)); console.log(`${old.events.length} -> ${r.events.length} inputs`);
  // flown calmly, a flight may rest on what the build's own fluttering route never touched: a floor on row 0 that is only GD's ground (GDLM 141, 47-49 s, 2027-01-02)
  const L = readGdlvl(f), w = GD.playWorld(GD.makeWorld(L.level.objects, L.level.header)), q = GD.run(w, r.events);
  for (const s of require("./bandride.js").rides(w, q.path)) console.log(`!! rides the ${s.e}, nothing drawn there: ${s.mode} ${(s.i0 / 240).toFixed(2)}-${(s.i1 / 240).toFixed(2)} s, blocks ${(s.x0 / 30).toFixed(0)}-${(s.x1 / 30).toFixed(0)}: give it a floor (tools/handpolish.js)`);
  if (process.argv.includes("--write")) fs.writeFileSync(P, JSON.stringify(Object.assign(old, { events: r.events }))); }
