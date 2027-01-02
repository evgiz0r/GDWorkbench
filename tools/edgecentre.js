#!/usr/bin/env node
// node tools/edgecentre.js <level.gdlvl> [--route r.json] [--write out.json] [--range 16] [--margin 3] | --soon [2] [--write out.json]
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
//             soonWindows(GD, w, events, o) -> the inputs with no room for a hand: see --soon
// --soon [2]: the other reading, for a FAIR level instead of a safe route: a long ship has 0-tick strict windows by nature (every later
//   input stays fixed), which hides the spots that really are one tick wide. Here each input (a tap = its press and release together)
//   is moved and only the next SOON seconds must be lived through; under 2 ticks (8 ms) either way = NO ROOM, exit 1. The full Hellgate,
//   2026-12-23: 115 inputs near a strict edge, but 3 with no room: the way out of a wave (a 1-tick press, a step behind the gate) and
//   of a ship (a ledge one row over its door). The fix is the place: a level floor behind the gate, a small
//   ramp. --write re-times the clicks round a spot first (ease), which is enough for a flight in an open corridor.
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

// room for a hand at each input: how far it may move with the next `soon` seconds lived through (a tap moves as one)
const SOON = 0.8, TAP = 4;
function soonWindows(GD, w, events, o = {}) {
  const ev = sortEv(events), R = o.range || 6, S = Math.round((o.soon || SOON) * 240), base = o.path || GD.run(w, ev).path, W = require("./winrun.js"), out = [];
  for (let i = 0; i < ev.length; i++) {
    if (!base[ev[i].tick]) continue;
    const tap = ev[i].type === "press" && ev[i + 1] && ev[i + 1].tick - ev[i].tick <= TAP; if (o.only && !o.only({ x: base[ev[i].tick].x, t: ev[i].tick })) { if (tap) i++; continue; }
    const j = tap ? i + 1 : i, prev = i ? ev[i - 1].tick : -1, next = ev[j + 1] ? ev[j + 1].tick : Infinity;
    const at = d => { if (ev[i].tick + d <= prev || ev[j].tick + d >= next) return null;
      const e2 = ev.map((e, k) => k === i || k === j ? { type: e.type, tick: e.tick + d } : e), last = ev[j].tick + Math.max(0, d), from = Math.max(0, ev[i].tick + Math.min(0, d) - 1);
      return !W.resume(GD, w, { run: { path: base } }, e2, from, q => q.tick > last + S || (q.tick > last && (q.tick & 7) === 0 && base[q.tick] && !q.dead && sameNow(q, base[q.tick]))).dead; };
    const side = g => { for (let d = 1; d <= R; d++) { const x = at(g * d); if (x === null) return R; if (!x) return d - 1; } return R; };
    out.push({ i, tick: ev[i].tick, type: tap ? "tap" : ev[i].type, mode: base[ev[i].tick].mode, x: base[ev[i].tick].x, lo: -side(-1), hi: side(1) }); i = j;
  }
  return out;
}

// a stretch of a flight with no room re-timed: the inputs round it moved a few ticks at random (seeded), kept while the tightest one gets
// more room and the whole level still clears (the ship at 131-136 s of the full Hellgate: 1 tick -> 5 on every input, ~250 tries)
function ease(GD, w, events, t, o = {}) {
  const ev = sortEv(events), a = Math.max(1, ev.findIndex(e => e.tick >= (t - (o.before || 2)) * 240)); let b = ev.findIndex(e => e.tick > (t + (o.after || 2.5)) * 240); if (b < 0) b = ev.length - 1;
  const until = ev[b].tick + 240, near = e => e.filter(x => x.tick < until);
  let path = GD.run(w, ev).path; const xs = path.slice(ev[a].tick, ev[b].tick + 1).map(p => p.x), x0 = Math.min(...xs) - 60, x1 = Math.max(...xs) + 60;   // (he may turn round or be teleported back in between)
  // a try is played from the kept route's own state just before its first moved input, never from the start (1.2 s a try at the end of a 78 s level)
  const played = e => { const i = e.findIndex((x, k) => x.tick !== best[k].tick); if (i < 0) return path; const T = Math.max(0, Math.min(e[i].tick, best[i].tick) - 1), out = path.slice(0, T + 1);
    require("./winrun.js").resume(GD, w, { run: { path } }, e, T, s => { out.push(GD.cloneState(s)); return s.tick >= until; }); return out; };
  const score = e => { const h = near(e), p = played(e); if (p.length < until - 1 || p[p.length - 1].dead) return -1;
    const q = soonWindows(GD, w, h, { path: p, range: o.range || 5, only: (p => p.x >= x0 && p.x <= x1) }).filter(x => x.i >= a && x.i <= b).map(x => Math.min(-x.lo, x.hi)); return q.length ? Math.min(...q) * 10 + q.reduce((s, v) => s + v, 0) / q.length : -1; };
  let best = ev; let bs = score(ev), seed = 7; const first = bs, rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, t0 = Date.now();
  while (Date.now() - t0 < (o.ms || 15000) && bs < 10 * (o.range || 5)) { const e = best.map(x => ({ ...x }));
    for (let k = 1 + Math.floor(rnd() * 3); k > 0; k--) { const i = a + Math.floor(rnd() * (b - a + 1)), d = Math.round((rnd() - 0.5) * 16), tap = e[i].type === "press" && e[i + 1] && e[i + 1].tick - e[i].tick <= TAP; e[i].tick += d; if (tap) e[i + 1].tick += d; }
    if (e.some((x, i) => i && x.tick <= e[i - 1].tick)) continue;
    const s = score(e); if (s > bs) { const r = GD.run(w, e); if (r.done && !r.dead) { bs = s; best = e; path = r.path; } } }
  return { events: best, from: Math.floor(first / 10), to: Math.floor(bs / 10) };
}

// every spot under `room` ticks eased, one after the other, for a builder that wants a fair route before it draws (tools/concepts/wrap.js, keep.js)
function easeAll(GD, w, events, o = {}) {
  // (the windows are looked at as far as `room` goes, and after a spot only the clicks near it are measured again: with a room over the usual
  // 6 ticks every click counted as tight, and the field of GDLM 133 took over 12 minutes)
  const room = o.room || 3, range = Math.max(6, room), done = []; let ev = sortEv(events), all = soonWindows(GD, w, ev, { range });
  const tight = q => q.filter(x => Math.min(-x.lo, x.hi) < room);
  for (let bad; (bad = tight(all).filter(x => !done.some(d => Math.abs(d - x.tick / 240) < 1))).length;) { const t = bad[0].tick / 240; done.push(t);
    const e = ease(GD, w, ev, t, { before: 1, after: 1.2, ms: 6000, range: Math.max(5, room), ...o }).events; if (o.progress) o.progress(t, bad.length); if (e === ev) continue;
    const a = (t - 3) * 240, b = (t + 3) * 240; ev = e; all = all.filter(x => x.tick < a || x.tick > b).concat(soonWindows(GD, w, ev, { range, only: q => q.t >= a && q.t <= b })).sort((x, y) => x.tick - y.tick); }
  return { events: ev, left: tight(all).map(x => +(x.tick / 240).toFixed(2)) };
}

// rules.js "no room": the saved route's clicks a hand cannot make
function checkNoRoom(file, room = 2) {
  const io = require("./io.js"), GD = io.GD, L = io.readGdlvl(file), sol = require("./solutions.js").get(L.levelStr, true); if (!sol || !sol.events) return [];
  const w = GD.playWorld(GD.makeWorld(L.level.objects, L.level.header)); if (!clears(GD, w, sortEv(sol.events))) return [];
  return soonWindows(GD, w, sol.events).filter(x => Math.min(-x.lo, x.hi) < room);
}

module.exports = { checkNoRoom, ease, easeAll, soonWindows, strictWindows, windowOf, centre, marginOf };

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
  // (without the triggers that only move deco: 170,000 objects of GDLM 143 took over 15 minutes with them; the centred route is replayed on the whole level below)
  if (w === full) w = GD.playWorld(full);
  if (a.includes("--soon")) { w = GD.playWorld(w); const room = +(arg("soon", 2)) || 2, noRoom = q => q.filter(x => Math.min(-x.lo, x.hi) < room); let q = soonWindows(GD, w, sol.events), bad = noRoom(q);
    if (arg("write", null) && bad.length) { let ev = sol.events; const done = []; for (const x of bad) { const t = x.tick / 240; if (done.some(d => Math.abs(d - t) < 2)) continue; done.push(t); const r = ease(GD, w, ev, t); ev = r.events; console.log(`   eased round ${t.toFixed(2)} s: room ${r.from} -> ${r.to} ticks`); }
      if (!clears(GD, full, ev)) { console.log("edgecentre: the eased route dies on the finished level, not written"); process.exit(1); }
      fs.writeFileSync(arg("write"), JSON.stringify({ ok: true, events: ev })); q = soonWindows(GD, w, ev); bad = noRoom(q); }
    console.log(`edgecentre --soon: ${q.length} clicks, ${bad.length} with no room (under ${room} ticks either way for the next ${SOON} s); ${((Date.now() - t0) / 1000).toFixed(0)} s`);
    for (const x of bad) console.log(`   NO ROOM ${(x.tick / 240).toFixed(2)} s ${x.mode} ${x.type.padEnd(7)} ${x.lo}..+${x.hi} ticks, block ${(x.x / 30).toFixed(0)}`);
    process.exit(bad.length ? 1 : 0); }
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
