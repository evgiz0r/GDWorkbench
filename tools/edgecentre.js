#!/usr/bin/env node
// node tools/edgecentre.js <level.gdlvl> [--route r.json] [--write out.json] [--range 16] [--margin 3]
//   -> every input of a route (press AND release) with its STRICT window: the ticks it may move to with every other input
//      held where it is and the whole level still clearing. Inputs within --margin ticks of a strict edge are moved to the
//      middle of their window, one at a time, in order, each kept only if the level still clears. --write saves the
//      centred route ({ok, events}); without it, the report only.
//
// Why (Hellgate 1:34 v14, GD probe run on the PC 2026-12-20): the saved route died in GD at 32.5 s in the upside-down
// wave -- the fatal press sat 2 ticks from the late edge of its window and GD's wave ran ~1 step higher than the sim
// there. 188 of the route's 292 inputs were within 3 ticks of a strict edge. With 161 of them re-centred the level
// cleared in GD on the first attempt. Inside the sim's windows the game is often a tick off, so a route that ships (to
// the probe, to the viewer, to a lab) keeps every input >= 3 ticks off both strict edges where its window allows it.
// tools/latepress.js reads the same strict windows (rules.js "late press").
//   Exported: strictWindows(GD, w, events, o) -> [{i, tick, type, lo, hi}] (lo / hi = how far it may move, ticks, <= 0 / >= 0)
//             centre(GD, w, events, o) -> {events, moved, before, after}
"use strict";
if (require.main === module) require("./heavy.js").claim();

const sortEv = ev => ev.map(e => ({ type: e.type, tick: e.tick })).sort((a, b) => a.tick - b.tick);
function clears(GD, w, ev) { const r = GD.run(w, ev); return !!r.done && !r.dead; }
// one input moved: played from the route's own state just before it until the player is back on the route exactly (every field but
// PAST: where already passed follow-portals and locks stand, the last hover), dead, or at the end. A run that comes back clears as
// the route does. lib/runcache.js cannot join there (PAST differs for good), so every try in the full Hellgate's waves replayed
// three minutes of level (0.45 s each, 2026-12-23). The CLI replays the centred route on the whole level at the end.
const PAST = new Set(["tgt", "lockAt", "hover"]);
function sameNow(a, b) { for (const k in a) { if (PAST.has(k)) continue; const x = a[k], y = b[k]; if (x === y) continue; if (x && y && typeof x === "object" && typeof y === "object" && JSON.stringify(x) === JSON.stringify(y)) continue; return false; } return true; }
function movedClears(GD, w, ev, base, i, tick) {
  const from = Math.max(0, Math.min(ev[i].tick, tick) - 1), last = Math.max(ev[i].tick, tick), e2 = ev.slice(); e2[i] = { type: ev[i].type, tick };
  if (!base[from]) return clears(GD, w, e2);
  const s = require("./winrun.js").resume(GD, w, { run: { path: base } }, e2, from, q => q.tick > last && (q.tick & 7) === 0 && base[q.tick] && !q.dead && sameNow(q, base[q.tick]));
  return !s.dead;
}

// how far input i may move each way (every other input fixed), within its neighbours and R ticks
function windowOf(GD, w, ev, i, R, base) {
  const t = ev[i].tick, prev = i > 0 ? ev[i - 1].tick : -1, next = i < ev.length - 1 ? ev[i + 1].tick : Infinity;
  const at = d => { if (base) return movedClears(GD, w, ev, base, i, t + d); const e2 = ev.slice(); e2[i] = { type: ev[i].type, tick: t + d }; return clears(GD, w, e2); };
  let lo = 0, hi = 0;
  for (let d = -1; d >= -R && t + d > prev && t + d >= 0; d--) { if (!at(d)) break; lo = d; }
  for (let d = 1; d <= R && t + d < next; d++) { if (!at(d)) break; hi = d; }
  return { lo, hi, capLo: lo === -R || t + lo - 1 <= prev, capHi: hi === R || t + hi + 1 >= next };
}

function strictWindows(GD, w, events, o = {}) {
  const ev = sortEv(events), R = o.range || 16, base = GD.run(w, ev).path;
  return ev.map((e, i) => Object.assign({ i, tick: e.tick, type: e.type }, windowOf(GD, w, ev, i, R, base)));
}

// margin of a window: ticks to the nearer real edge (a side capped by a neighbour or the range is not an edge we know)
const marginOf = q => Math.min(q.capLo ? Infinity : -q.lo, q.capHi ? Infinity : q.hi);

function centre(GD, w, events, o = {}) {
  const R = o.range || 16, M = o.margin ?? 3, ev = sortEv(events), before = [], after = [];
  let moved = 0;
  if (!clears(GD, w, ev)) return { events: ev, moved: 0, before, after, why: "the route does not clear" };
  let base = GD.run(w, ev).path;
  for (let i = 0; i < ev.length; i++) {
    const q = windowOf(GD, w, ev, i, R, base), m = marginOf(q); before.push(Object.assign({ i, tick: ev[i].tick, type: ev[i].type }, q));
    let cur = q;
    if (m < M && q.hi - q.lo >= 2) {
      const d = Math.round((q.lo + q.hi) / 2);
      if (d) { const e2 = ev.slice(); e2[i] = { type: ev[i].type, tick: ev[i].tick + d };
        if (clears(GD, w, e2)) { ev[i] = e2[i]; moved++; base = GD.run(w, ev).path; cur = { lo: q.lo - d, hi: q.hi - d, capLo: q.capLo, capHi: q.capHi }; } }
    }
    after.push(Object.assign({ i, tick: ev[i].tick, type: ev[i].type }, cur));
    if (o.progress && i % 20 === 0) o.progress(i, ev.length, moved);
  }
  return { events: ev, moved, before, after };
}

module.exports = { strictWindows, windowOf, centre, marginOf };

if (require.main === module) {
  const a = process.argv.slice(2), arg = (k, d) => { const i = a.indexOf("--" + k); return i >= 0 ? a[i + 1] : d; };
  const file = a.find(x => x.endsWith(".gdlvl")); if (!file) { console.log("usage: node tools/edgecentre.js <level.gdlvl> [--route r.json] [--write out.json] [--spec specs/x.json]"); process.exit(1); }
  const fs = require("fs"), io = require("./io.js"), GD = require("../lib/physics.js"), L = io.readGdlvl(file);
  const rf = arg("route", null), sol = rf ? JSON.parse(fs.readFileSync(rf, "utf8")) : require("./solutions.js").get(L.levelStr, true);
  if (!sol || !sol.events) { console.log("no route: pass --route or solve it first"); process.exit(1); }
  const full = GD.makeWorld(L.level.objects, L.level.header), M = +arg("margin", 3), t0 = Date.now(); let w = full;
  // --spec: search on the spec's bare play (no deco triggers to step: 20 min -> 95 s on Hellgate 1:34) when it plays the route the same
  if (arg("spec", null)) { const S = require("./handpolish.js").load(arg("spec")), b = GD.makeWorld(S.objs, S.header), x = GD.run(b, sol.events).path, y = GD.run(full, sol.events).path;
    // (the dressed level may end a few ticks later: its end sign is its last object)
    if (Math.abs(x.length - y.length) < 240 && x.slice(0, y.length).every((p, i) => Math.abs(p.y - y[i].y) < 1e-6 && Math.abs(p.x - y[i].x) < 1e-6)) w = b; else console.log("edgecentre: the spec does not play as the level does, searching on the level"); }
  const r = centre(GD, w, sol.events, { range: +arg("range", 16), margin: M, progress: (i, n, m) => process.stderr.write(`\r  ${i}/${n} inputs, ${m} moved`) });
  process.stderr.write("\n");
  if (!r.why && w !== full && !clears(GD, full, r.events)) r.why = "the centred route dies on the finished level";
  if (r.why) { console.log("edgecentre: " + r.why); process.exit(1); }
  const near = L2 => L2.filter(q => marginOf(q) < M).length, minM = L2 => Math.min(...L2.map(marginOf));
  console.log(`edgecentre: ${r.events.length} inputs; within ${M} ticks of a strict edge: ${near(r.before)} -> ${near(r.after)} (${r.moved} moved); tightest margin ${minM(r.before)} -> ${minM(r.after)} ticks; ${((Date.now() - t0) / 1000).toFixed(0)} s`);
  const tight = r.after.filter(q => q.hi - q.lo < 2 * M).sort((x, y) => (x.hi - x.lo) - (y.hi - y.lo)).slice(0, 12);
  for (const q of tight) console.log(`   ${(q.tick / 240).toFixed(2)} s ${q.type.padEnd(7)} window ${q.lo}..+${q.hi} ticks (${Math.round((q.hi - q.lo + 1) * 1000 / 240)} ms)`);
  const out = arg("write", null);
  if (out) { fs.writeFileSync(out, JSON.stringify({ ok: true, events: r.events })); console.log("-> " + out); }
}
