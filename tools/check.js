// node tools/check.js <level.gdlvl> [...]   -- is it beatable, and where are the clicks?
if (require.main === module) require("./heavy.js").claim();   // one heavy job at a time (tools/heavy.js)
const { GD, readGdlvl } = require("./io.js");

// opts.base: { level, events } -- the level's previous version and its saved route: only the stretch the edit
// changed is solved again (lib/incsolve.js; PHYSICS.md "Incremental solving"), the whole level when it cannot
function report(file, opts) {
  const L = readGdlvl(file);
  const w = GD.makeWorld(L.level.objects, L.level.header);
  const counts = {};
  for (const o of L.level.objects) { const d = GD.objInfo(o.id); counts[d.name] = (counts[d.name] || 0) + 1; }
  console.log(`== ${L.name}  (${file})`);
  console.log(`   ${L.level.objects.length} objects, ${(w.endX / 30).toFixed(0)} blocks, ${(w.endX / GD.PHYS.SPEED).toFixed(1)} s at 1x`);
  console.log("   " + Object.entries(counts).map(([k, v]) => `${k} x${v}`).join(", "));
  const unsim = L.level.objects.filter(o => GD.objInfo(o.id).kind === "unknown");
  if (unsim.length) console.log(`   NOTE ${unsim.length} objects have unknown ids and are ignored: ${[...new Set(unsim.map(o => o.id))].join(", ")}`);
  let r = null;
  // a rebuilt level (new section seeds) changes gameplay all over: the incremental re-solve then runs a fine-grain search
  // from the first change to the end, up to 6 tries (2026-11-29: Hellgate's 180 s gameplay sat in it 70+ min with no
  // output, where its seedPresses solve in ~3.4 min). With seeds in hand and a change wider than BIG_CHANGE blocks, the
  // seeded solve goes first; a small edit or a deco-only change still takes the incremental path (seconds).
  const BIG_CHANGE = 60;
  let seedFirst = false;
  if (opts && opts.base && opts.base.events && opts.base.events.length && opts.seed && opts.seed.length) try {
    const IS = require("../lib/incsolve.js").incsolve, wOld = GD.makeWorld(opts.base.level.objects, opts.base.level.header);
    const inf = IS.influence(wOld, w, IS.diffObjects(opts.base.level.objects, L.level.objects), opts.base.level.header, L.level.header);
    if (inf.full || (!inf.none && (inf.xb - inf.xa) / 30 > BIG_CHANGE)) {
      seedFirst = true;
      console.log(`   gameplay changed ${inf.full ? "throughout (" + inf.why + ")" : "over blocks " + Math.round(inf.xa / 30) + "-" + Math.round(inf.xb / 30)}: the seeded solve first, not the incremental one`);
    }
  } catch (e) { /* unknown: keep the old order */ }
  if (!seedFirst && opts && opts.base && opts.base.events && opts.base.events.length) {
    console.log("   solving: incremental, from the saved route of the previous build");
    try {
      const wc = opts.base.levelStr ? require("./inc_store.js").loadWindowCache(require("./solutions.js").keyOf(opts.base.levelStr)) : null;
      const inc = require("../lib/incsolve.js").incsolve.fromBase(opts.base.level, opts.base.events, L.level, { windowCache: wc });
      if (inc.ok) {
        const p = GD.run(w, inc.events).path;
        r = { ok: true, events: inc.events, world: inc.w, inc: { from: inc.from, to: inc.to, rejoined: inc.rejoined, reused: inc.reused || null },
          clicks: inc.events.map(e => ({ type: e.type, tick: e.tick, x: p[Math.min(e.tick, p.length - 1)].x, ms: null })) };
        console.log(`   incremental: ${inc.reused ? "gameplay unchanged, route kept" : "re-solved ticks " + inc.from + "-" + inc.to + (inc.rejoined ? ", rejoined the old route" : " to the end")} in ${(inc.ms / 1000).toFixed(1)} s`);
      } else console.log("   incremental re-solve not possible (" + inc.fallback + "): solving it whole");
    } catch (e) { console.log("   incremental re-solve failed (" + e.message + "): solving it whole"); }
  }
  // opts.seed: the pieces' known presses ([{t, hold?}], level seconds; tools/seedsolve.js): replayed, searched only
  // where they die (a new level built from verified bricks: its joins), the whole level when that fails
  if (!r && opts && opts.seed && opts.seed.length) {
    console.log(`   solving: seeded, ${opts.seed.length} known presses`);
    try {
      const sd = require("./seedsolve.js").solveSeeded(w, opts.seed, { verbose: true });
      if (sd.ok) {
        const p = GD.run(w, sd.events).path;
        r = { ok: true, seeded: { repairs: sd.repairs, seeds: opts.seed.length }, events: sd.events, clicks: sd.events.map(e => ({ type: e.type, tick: e.tick, x: p[Math.min(e.tick, p.length - 1)].x, ms: null })) };
        console.log(`   seeded: the pieces' presses + ${sd.repairs} local searches in ${(sd.ms / 1000).toFixed(1)} s`);
      } else if (sd.stuck) { console.log(`   seeded solve STUCK at block ${(sd.dieX / 30).toFixed(1)} (a repair over its time limit; local/issues.jsonl): not solving the whole level -- rebuild that section (typebuild's join check does)`);
        return { ok: false, stuck: true, dieAt: { x: sd.dieX, tick: 0 }, why: "seeded repair over its time limit" }; }
      // FAIL FAST (2026-12-02, GDLM 101: a dead spider -> ufo join, then a 13 min whole-level sweep that died on the same block):
      // no 1-tick move gets past the wall, so no whole solve will -- rebuild that section; opts.wholeOnDeadJoin = the old way
      else if (sd.deadJoin && !opts.wholeOnDeadJoin) { console.log(`   seeded solve: DEAD JOIN at block ${(sd.dieX / 30).toFixed(1)} (nothing gets past it): not solving the whole level -- rebuild that section`);
        return { ok: false, stuck: true, deadJoin: true, dieAt: { x: sd.dieX, tick: 0 }, why: "dead join (seeded: nothing gets past it)" }; }
      else console.log(`   seeded solve stopped at block ${(sd.dieX / 30).toFixed(1)} after ${sd.repairs} searches (${(sd.ms / 1000).toFixed(0)} s): solving it whole`);
    } catch (e) { console.log("   seeded solve failed (" + e.message + "): solving it whole"); }
  }
  if (!r) { console.log("   solving: the whole level (coarse sweep first)"); r = GD.solveAny(w, { coarse: true }); }   // a 10-frame sweep first, then 2, then 1 frame if it fails (PERF.md "Sweep grain")
  if (!r.ok) {
    console.log(`   NOT BEATABLE with cube physics: the furthest run dies at x=${r.dieAt.x.toFixed(0)} (block ${(r.dieAt.x / 30).toFixed(1)}, ${(r.dieAt.tick / GD.PHYS.TPS).toFixed(2)} s), hit a ${r.why}${r.killer ? " at x=" + r.killer.x : ""}`);
    return r;
  }
  console.log(`   beatable: ${r.clicks.filter(c => c.type === "press").length} presses`);
  // Evgeni (2026-11-29): pros press frame-perfect at 60 fps, a 1-frame-only way is for hard levels. The coarse search found
  // no way at 10 or 2 frames: on an Easy / Normal level that is a too-tight spot (PERF.md "Sweep grain")
  if (r.every === 4) console.log("   ! only the 1-frame search found a way (none at 10 or 2 frames): too tight for Easy / Normal");
  else if (r.every) console.log(`   search grain: ${r.every / 4} frames${r.zones && r.zones.length ? ", 1 frame in " + r.zones.length + " spot(s): blocks " + r.zones.map(z => z.map(v => Math.round(v / 30)).join("-")).join(", ") : ""}`);
  // the coarse sweep finds presses that clear and measures no windows (lo = hi, 0 ms): "0 ms" read as an impossible timing
  const msOf = c => c.ms == null || (r.sweep && c.lo === c.hi) ? null : c.ms;
  for (const c of r.clicks) {
    console.log(`     t=${(c.tick / GD.PHYS.TPS).toFixed(3)} s  block ${(c.x / 30).toFixed(1)}  window ${msOf(c) == null ? "(not measured here: tools/difficulty.js)" : c.ms + " ms"}`);
  }
  const ms = r.clicks.map(msOf).filter(m => m != null);
  if (ms.length) console.log(`   tightest window: ${Math.min(...ms)} ms`);
  return r;
}

if (require.main === module) {
  const files = process.argv.slice(2);
  if (!files.length) { console.log("usage: node tools/check.js <level.gdlvl> [...]"); process.exit(1); }
  let bad = 0;
  for (const f of files) if (!report(f).ok) bad++;
  process.exit(bad ? 2 : 0);
}
module.exports = { report };
