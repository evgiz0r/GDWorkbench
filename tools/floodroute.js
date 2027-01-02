// node tools/floodroute.js <c<id> | n> --route f.json [--from-tick T | --from-x X | --back 60] [--states 3000] [--grain 4] [--secs 240] [--seed 1] [--out f.json]
//   Carries a route on by a flood: from the route's state at tick T EVERY way on is stepped, a button change at most each --grain ticks,
//   near twins merged and --states of them kept (a random pick, so no idea of "best" can lose the way). A dead end: back 150, 300, 600,
//   1200 ticks with a finer grain and more states. A portal passed by is no reason to stop (the pushed route is played in GD, which
//   decides); they are named at the end (GD.skipCheck). Steps as a recorded play does (asGame), and replays its result before writing it.
//   Where the solver says "no way past the spot" and this goes on, the search was at fault, not the physics (Sonic Wave 26681070, block
//   282, 2026-12-29: the solver threw the route away for a portal it passes by, GD had taken it). Weak where every tick counts (a tight
//   ship or wave tunnel): --grain 2 or 1. One line each 400 ticks; the best so far is in --out at any time.
//   Runs with other pickups (item counts) are never merged: a wall can wait for a count (Crimson Planet 45866767: 42 of 44). Only items a trigger reads (1611, 1811, 3619, 3620):
//   one that merely counts every tap for a label would keep all ways apart (GRIEF 149992717, item 10).
//   --item-max 2:5@49420: ways whose item 2 goes over 5 before x 49420 (none = anywhere) are dropped (GRIEF, x 49095-49432: a touch trigger counts taps, the sixth closes the way out).
//   --gate 12075:12465:226:256[,...] (x0:x1:y0:y1, his middle): ways that never were in that box are dropped past it. For rows of touch triggers that take a trap away (Shadow #1 26949498:
//      every way died at one spike 1077 units from its place, x2482; tools/traprow.js names the rows).
//   --must 36090,36767 (ONE flag, commas between; portals and pads): ways that go by the portals at those x without touching one of each kind there are dropped. For a route that slips out of the level and
//   ends at a dead end thousands of units on (GRIEF 149992717: under the dual portal at 36090, a wall at 39915).
//   --item-min 2:1@21390,2:8@22990: ways with fewer than that many of the item at that x are dropped (a door that opens at 8 pickups, Force #3: ask for each one where it lies).
//   --item-best 1: item 1 is a life bar (points for each hit, a loss for each miss, death at nothing): of two ways alike the one with more of it stays, and half of those kept are the ones with the
//      most. For a rhythm game: every way came to a miss with too few points left (Project Muse 31912642, 2026-12-30, 10338).
//      It measures from where things were BUILT: a stretch a trigger moves (Haunted #2 110398067, x 31690: 540 up) looks outside, every way is dropped; "out of the level" among the last ones says so (Yatagarasu 28220417, x 3840: 750 down, 7 floods at one wall). The guard goes to 1200 by itself then.
//   --avoid 11129:11169:529:569[,...]: ways that bring a player's middle (either one's) into the box x0:x1:y0:y1 are dropped. For a spot where GD kills and the simulation does not know why
//   (Monday October 26th 151297066, tick 8325: the second player beside a small spike).
//   --grav 48400:1[,...]: ways not turned that way (1 = upright, -1 = upside down) at that x are dropped. For a turning orb a route can leave out and live on, upside down, till it drifts out
//      (Water #3 81764520: the blue orb at x 48000 undoes the green one at 47625; without it the cube part is flown upside down, off the top). tools/gravturns.js lists a route's turns.
//   --inside 500 (0 = off): ways over that far above or below everything the level has there (blocks, spikes, orbs, portals within 300 ahead and behind) are dropped. For a route that slips out and goes
//   on where nothing kills: CHAOTIC 151677971 rolled along the bare ground 2000 under the level from 73 % on, Force #3 110772842 fell through the sky from 54 % on (2026-12-30). The end says so by itself.
//   By itself: a route that stops and went by all the last portals before its end is searched again from the first of them, with that one a must (up to --secs more).
//   --trace 21480:21495: a line each tick there: how many ways, the first three, what died so far.
//   --join old.json: hook back onto an older route: a way that comes near the old one's place at the same tick (half a unit, same mode, size, gravity, button) tries the old presses from there, and is
//   taken when they carry it 300 ticks or more past every way so far. For a route whose middle alone went wrong (GRIEF 149992717, 2026-12-30: a slab at 34661, a good ending from 34760 to
//   39740). The file is a route, or {events, path: {tick: [x, y, vy, mode, grav, mini, sp]}} when the old route no longer runs in today's simulation (--join-path f.json writes that and stops:
//   run it with the new rule's switch at 0).
//   A level that is slow to step (thousands of moving objects) or takes over 1.3 GB gets fewer states by itself.
//   module: flood(GD, w, events, {from, states, grain, secs, seed, onLine}) -> {events, tick, x, done, why}
"use strict";
process.env.GDLM_ENDGD = process.env.GDLM_ENDGD || "1";
if (require.main === module) require("./heavy.js").claim();
const fs = require("fs"), path = require("path");
require("v8").setFlagsFromString("--expose-gc"); const gc = require("vm").runInNewContext("gc");

// Which states are kept when there are too many: half at random, half in even shares per kind (mode, size, gravity, dash, ground, 15 units of height), so that a few ways through an orb are not lost
// among thousands that fall past it (Treasure #3 116662608, 2026-12-29: a dash orb no kept state had taken). FLOOD_SHARE=0 = all at random. The front comes shuffled.
// The kinds also tell how long the button has been left alone (under 8 ticks, 16, 32, 64, more), and of two merged ways the one with fewer changes stays: tick by tick nearly every
// way taps all the time, and the long hold that gets over a gap was lost among them (Treasure #3, 2026-12-29: "all dead" at 15408, a robot's 16-tick jump goes on). FLOOD_CALM=0 = as before
// In a dual, player 2's gravity, ground and height count as well: where player 1 rolls along a floor and only player 2 has something to pass, all ways were one kind (Astro 139882519, 2026-12-30:
// "all dead" at 11441, two taps go on). FLOOD_P2KIND=0 = his mode alone
const P2KIND = process.env.FLOOD_P2KIND !== "0";
// ... and tick by tick his height and speed are told apart as finely as player 1's: rounded to 2 units, his orb taken 1 to 36 ticks earlier was one and the same way, 12 ways were left of all, and "all dead"
// at 15867 whatever the states (Abyss of Darkness 49896559, 2026-12-30: orb early, a ledge, a teleport to the ceiling's pad go on). FLOOD_P2FINE=0 = as before
const P2FINE = process.env.FLOOD_P2FINE !== "0";
const SHARE = process.env.FLOOD_SHARE !== "0", CALM = process.env.FLOOD_CALM !== "0";
const calm = q => !CALM ? 0 : q.ev ? Math.min(4, Math.floor(Math.log2(Math.max(1, (q.s.tick - q.ev.t) / 4)))) : 4;
function evenShare(front, K) {
  const by = new Map(); front.forEach((q, i) => { const s = q.s, k = [s.mode, !!s.mini, s.grav, !!s.dashing, !!s.grounded, Math.floor(s.y / 15), s.p2 ? (P2KIND ? [s.p2.mode, s.p2.grav, !!s.p2.grounded, Math.floor(s.p2.y / 15)].join() : s.p2.mode) : "", calm(q)].join(); const l = by.get(k); if (l) l.push(i); else by.set(k, [i]); });
  const keep = new Set(), G = [...by.values()].sort((a, b) => a.length - b.length); let left = K >> 1, n = G.length;
  for (const l of G) { const m = Math.min(l.length, Math.floor(left / n)); for (let i = 0; i < m; i++) keep.add(l[i]); left -= m; n--; }
  for (let i = 0; i < front.length && keep.size < K; i++) keep.add(i);
  return [...keep].map(i => front[i]);
}
// how far a player is above or below all the level has around his x (0 = inside; a stretch with nothing at all counts as inside, and so do the 1500 before a teleport trigger (3022) met by its x:
// keep it moving 152388952 flies 800 through nothing, 1500 under the room that trigger puts him in, and the guard ended the search there, 2027-01-02)
const spans = new WeakMap(), teles = new WeakMap();
function outBy(w, s) {
  const worldXY = require("./io.js").GD.worldXY;
  let S = spans.get(w); const C = 120;
  if (!S) { S = new Map(); spans.set(w, S); for (const q of w.items) if (q.x0 !== undefined && q.x1 - q.x0 < 3000 && ["solid", "slope", "hazard", "orb", "pad", "mode", "gravity", "size", "teleport", "speed", "dual", "solo"].includes(q.kind))
    for (let c = Math.floor((q.x0 - 300) / C); c <= Math.floor((q.x1 + 300) / C); c++) { const a = S.get(c); if (!a) S.set(c, [q.y0, q.y1]); else { if (q.y0 < a[0]) a[0] = q.y0; if (q.y1 > a[1]) a[1] = q.y1; } } }
  let Q = teles.get(w); if (!Q) { Q = (w.trig && w.trig.list || []).filter(q => q.kind === "tp" && !q.spawned && !q.touch && q.x > 0).map(q => q.x); teles.set(w, Q); }
  const z = worldXY ? worldXY(s) : s, X = z.x === undefined ? z[0] : z.x; if (Q.some(x => x >= X - 30 && x < X + 1500)) return 0; const Y = z.y === undefined ? z[1] : z.y, a = S.get(Math.floor(X / C)); return a ? Math.max(0, a[0] - Y, Y - a[1]) : 0;   // (turned gameplay: the world's place)
}
// two ways with the same key are one way to the search: only one goes on
function wayKey(q, { read = new Map(), hi = null, g = 1, fine = true, two = false } = {}) { const s = q.s, u = s.used || []; return [s.it ? Object.keys(s.it).filter(k => read.has(k) && k !== hi).map(k => Math.min(s.it[k], read.get(k) + 1)).join() : 0, Math.round(s.x / 2), Math.round(s.y / (g === 1 && fine ? 0.25 : 1.5)), Math.round(s.vy * (g === 1 && fine ? 8 : 1.5)), s.grav, s.sp, s.mode, s.mini ? 1 : 0, q.h ? 1 : 0, q.c ? 1 : 0, two ? (q.h2 ? 2 : 0) + (q.c2 ? 1 : 0) : 0, s.grounded ? 1 : 0, u.length, u[u.length - 1], u[u.length - 2], s.p2 ? [Math.round(s.p2.y / (g === 1 && fine && P2FINE ? 0.25 : 2)), s.p2.grav, s.p2.mode, Math.round(s.p2.vy * (g === 1 && fine && P2FINE ? 8 : 1.5)), s.p2.mini ? 1 : 0, s.p2.grounded ? 1 : 0, (s.p2.used || []).length].join() : ""].join(); };
function flood(GD, w, events, o = {}) {
  const from = o.from, N0 = o.states || 3000, G0 = o.grain || 4, t0 = Date.now(), secs = o.secs || 240, say = o.onLine || (() => {});
  let seed = (o.seed || 1) * 2654435761 >>> 0; const rnd = () => { seed ^= seed << 13; seed >>>= 0; seed ^= seed >>> 17; seed ^= seed << 5; seed >>>= 0; return seed / 4294967296; };
  // a two-player level (header kA10): each player's button is searched on its own, player 2's changes are events with p2: true. FLOOD_TWO=0 = one button on both
  const two = !!w.twoPlayer && !w.alone2 && process.env.FLOOD_TWO !== "0";
  const on = new Map(events.filter(e => !e.p2).map(e => [e.tick, e.type])), on2 = new Map(events.filter(e => e.p2).map(e => [e.tick, e.type]));
  if (two && !on2.size) for (const [t, k] of on) { on2.set(t, k); }   // a route of one button was on both
  if (two && !events.some(e => e.p2)) events = events.flatMap(e => [e, { ...e, p2: true }]);
  const press2 = (h2, p, sp) => two ? { own2: true, p2press: p, p2held: h2, p2spNow: sp } : null, PICKS = two ? [[false, false], [true, false], [false, true], [true, true]] : [[false, false], [true, false]];
  const start = T => { const s = GD.startState(w); let h = false, h2 = false; while (!s.dead && !s.done && s.tick < T) { const e = on.get(s.tick), e2 = two ? on2.get(s.tick) : undefined; if (e) h = e === "press"; if (e2) h2 = e2 === "press"; GD.step(w, s, { press: e === "press", held: h, spNow: !e && T > s.tick + 1 && on.get(s.tick + 1) === "press", ...press2(h2, e2 === "press", !e2 && T > s.tick + 1 && on2.get(s.tick + 1) === "press") }); }
    return { s, h, h2, evs: events.filter(e => e.tick < T) }; };
  const a0 = start(from), ev0 = a0.evs, s0 = a0.s, h0 = a0.h, h20 = a0.h2; if (s0.dead) return { events: ev0, tick: s0.tick, x: s0.x, done: false, why: "the route is dead before tick " + from };
  const read = new Map(); for (const b of (w.base || w).objects) if ([1611, 1811, 3619, 3620].includes(b.id)) for (const k of ["80", "95"]) if (b.props && b.props[k] !== undefined) { const i = String(b.props[k]), top = b.id === 1611 || b.id === 1811 ? +b.props["77"] || 0 : Infinity; read.set(i, Math.max(read.get(i) || 0, top)); }   // up to the highest count asked for
  // tick by tick (grain 1) ways a quarter unit apart are kept apart: a press that only works on one tick was merged with the ones beside it and lost (GRIEF 149992717,
  // 2026-12-29: a ball's flip on 34354 alone passes the spike at x 49883; the search called it a dead end). GDLM_FLOODFINE=0 = as before
  const FINE = process.env.GDLM_FLOODFINE !== "0"; let g = o.grain || 4;
  const itMax = Object.entries(o.itemMax || {}), itMin = o.itemMin || [], avoid = o.avoid || []; let inside = o.inside || 0;
  const hi = o.itemBest === undefined ? null : String(o.itemBest), hiOf = q => hi === null ? 0 : (q.s.it || {})[hi] || 0;
  const key = q => wayKey(q, { read, hi, g, fine: FINE, two });
  // a node: the state, the button, does the button change on the next tick (c), the changes so far (a chain)
  let front = PICKS.map(([c, c2]) => ({ s: GD.cloneState(s0), h: h0, c, h2: h20, c2, ev: null, e0: ev0 })), snaps = [], t = from, best = front[0], lvl = 0, dead = 0, done = null, why = new Map(), told = t;
  const HARD = [[150, 1, 1], ...(FINE ? [[110, 99, 2.5]] : []), [300, 2, 1.5], [600, 2, 2], [1200, 2, 2.5], [300, 4, 2.5]];
  const must = (o.must || []).flatMap(x => { const m = new Map(); for (const q of w.items) if (["mode", "gravity", "speed", "size", "teleport", "dual", "solo", "mirror", "pad"].includes(q.kind) && Math.abs(q.o.x - x) < 2) { const k = q.o.id; if (!m.has(k)) m.set(k, { x, id: k, ids: new Set() }); m.get(k).ids.add(q.i); } return [...m.values()]; }).filter(m => s0.x < m.x + 40);
  // rows of touch triggers a way has to fly through (--gate), kept as the musts are
  must.push(...(o.gates || []).filter(g => s0.x < g.x1).map(g => ({ g, x: g.x1 - 40, id: "", ids: new Set() })));
  // which must portals a way has taken, kept beside it: the sim drops portals far behind the player from s.used (GRIEF 149992717, 2026-12-29: every way died ~560 units past a must)
  const taken = (z, was) => must.length ? was.map((v, i) => v || (must[i].g && z.x >= must[i].g.x0 && z.x <= must[i].g.x1 && z.y >= must[i].g.y0 && z.y <= must[i].g.y1) || (z.used || []).some(j => must[i].ids.has(j)) || (z.p2 && z.p2.used || []).some(j => must[i].ids.has(j)) ? 1 : 0) : was;
  const got0 = taken(s0, must.map(m => s0.x > m.x + 40 ? 1 : 0));   // a must already behind the start is not asked for
  let why0 = new Map();   // the deaths up to the tick before: what is new names the last ways' end
  const span = L => { const Y = L.filter(q => q.s.p2).map(q => [q.s.y, q.s.p2.y].sort((a, b) => a - b)); return Y.length ? "; lower player " + [Math.min(...Y.map(y => y[0])), Math.max(...Y.map(y => y[0]))].map(v => v.toFixed(1)).join("..") + ", upper " + [Math.min(...Y.map(y => y[1])), Math.max(...Y.map(y => y[1]))].map(v => v.toFixed(1)).join("..") : ""; };   // (--trace in a dual: how high each of the two can be)
  const lastDied = () => [...why].filter(([k, v]) => v > (why0.get(k) || 0)).map(q => q[0]).slice(0, 3).join(", ") || "nothing";
  let N = N0, cap = Infinity, slow = false, late = 0; g = G0;
  // one row per second of the level: ways stepped, ways that died, the fewest alive on a tick, and how far apart in height the living are (player 2's too in a dual). Few live = a hard spot. Gone over again = counted anew
  const ways = new Map(), sumOf = m => { let n = 0; for (const v of m.values()) n += v; return n; }, count = (t, died, L) => { if (!L.length) return; const k = Math.floor(t / 240), o = ways.get(k) || { s: k, n: 0, died: 0, min: 1e9, spread: 0, ticks: 0 }; let a = 1e9, b = -1e9, c = 1e9, d = -1e9;
    for (const q of L) { const y = q.s.y; if (y < a) a = y; if (y > b) b = y; if (q.s.p2) { const z = q.s.p2.y; if (z < c) c = z; if (z > d) d = z; } } o.n += L.length + died; o.died += died; o.min = Math.min(o.min, L.length); o.ticks++; o.spread += b - a; if (d >= c) o.spread2 = (o.spread2 || 0) + d - c; ways.set(k, o); };
  while (front.length || lvl <= HARD.length) {
    if (Date.now() - t0 > secs * 1000) { late = front.length; break; }
    if (!front.length) {   // a dead end
      if (t > dead + 100) lvl = 0; if (lvl >= HARD.length) break; dead = Math.max(dead, t);
      const [back, fine, more] = HARD[lvl++], early = snaps[0].t === from && dead - back < from && dead - back > 0 ? start(dead - back) : null;   // before the first tick: from the route again
      if (early && !early.s.dead) snaps.unshift({ t: dead - back, front: PICKS.map(([c, c2]) => ({ s: GD.cloneState(early.s), h: early.h, c, h2: early.h2, c2, ev: null, e0: early.evs, got: taken(early.s, must.map(m => early.s.x > m.x + 40 ? 1 : 0)) })) });
      const snap = snaps.filter(q => q.t <= dead - back).pop() || snaps[0]; g = Math.max(1, Math.round(G0 / fine)); N = Math.round(N0 * more);
      say(`${dead}: all dead (${[...why].sort((a, b) => b[1] - a[1]).slice(0, 3).map(q => q.join(" x")).join(", ")}; the last ones: ${lastDied()}${inside && inside < 1200 && lastDied().includes("out of the level") ? ", so the guard is at " + (inside = 1200) : ""}); again from ${snap.t}, grain ${g}, ${N} states`);
      snaps = snaps.filter(q => q.t <= snap.t); front = snap.front.map(q => ({ ...q, s: GD.cloneState(q.s) })); t = snap.t; why = new Map(); for (const k of ways.keys()) if (k >= Math.floor(t / 240)) ways.delete(k); continue; }
    if (lvl && t > dead + 200) { lvl = 0; g = G0; N = N0; }
    if (!snaps.length || t - snaps[snaps.length - 1].t >= 100) { snaps.push({ t, front: front.slice(0, 1200).map(q => ({ ...q, s: GD.cloneState(q.s) })) }); if (snaps.length > 13) snaps.shift();
      const mb = () => Math.round(process.memoryUsage().heapUsed / 1e6); let m = mb(); if (m > 1300) { gc(); m = mb(); }   // what is not collected yet does not count
      if (m > 1300) { cap = Math.max(300, Math.round(Math.min(cap, front.length) / 2)); snaps = snaps.slice(-6); say(t + ": " + m + " MB, " + cap + " states from here"); } else if (m < 800 && !slow) cap = Infinity; }
    const nx = new Map(), t1 = Date.now(); why0 = new Map(why); let last = front[0], cut = false;
    for (const q of front) { if (Date.now() - t1 > 3000 && nx.size > 20 || Date.now() - t1 > 20000 && nx.size) { cut = true; break; } const s = q.s, h = q.c ? !q.h : q.h, h2 = q.c2 ? !q.h2 : q.h2, e0 = q.e0; let ev = q.c ? { t: s.tick, h, p: q.ev, n: q.ev ? q.ev.n + 1 : 1 } : q.ev; if (q.c2) ev = { t: s.tick, h: h2, p2: true, p: ev, n: ev ? ev.n + 1 : 1 };
      for (let k = 0; k < g - 1 && !s.dead && !s.done; k++) GD.step(w, s, { press: k === 0 && q.c && h, held: h, spNow: false, ...press2(h2, k === 0 && q.c2 && h2, false) });
      for (const [c, c2] of PICKS) { const z = c && (c2 || !two) ? s : GD.cloneState(s); if (!z.dead && !z.done) GD.step(w, z, { press: g === 1 && q.c && h, held: h, spNow: c && !h && !(g === 1 && q.c), ...press2(h2, g === 1 && q.c2 && h2, c2 && !h2 && !(g === 1 && q.c2)) });
        if (z.done && !z.dead) { done = done || { s: z, ev, e0 }; break; }
        if (z.dead) { const k = z.why + (z.killer ? "@" + Math.round(z.killer.x) + "," + Math.round(z.killer.y) : ""); why.set(k, (why.get(k) || 0) + 1); continue; }
        if (z.it) { const m = itMax.find(([k, v]) => z.it[k] > v[0] && !(z.x > v[1])); if (m) { const k = "item " + m[0] + " over " + m[1]; why.set(k, (why.get(k) || 0) + 1); continue; } }
        if (inside && outBy(w, z) > inside) { why.set("out of the level", (why.get("out of the level") || 0) + 1); continue; }
        if (avoid.length && avoid.some(q => [z, z.p2].some(p => p && p.x > q[0] && p.x < q[1] && p.y > q[2] && p.y < q[3]))) { why.set("in an --avoid box", (why.get("in an --avoid box") || 0) + 1); continue; }
        if (o.grav && o.grav.some(q => z.x > q[0] && z.x < q[0] + 40 && z.grav !== q[1])) { why.set("turned the wrong way", (why.get("turned the wrong way") || 0) + 1); continue; }
        if (itMin.length) { const f = itMin.find(m => z.x > m.x && ((z.it || {})[m.item] || 0) < m.n); if (f) { const k = "only " + ((z.it || {})[f.item] || 0) + " of item " + f.item + " by " + f.x; why.set(k, (why.get(k) || 0) + 1); continue; } }
        const got = taken(z, q.got || got0), m = must.find((m, i) => z.x > m.x + 40 && !got[i]); if (m) { const k = m.g ? "goes by the gate at " + m.g.x0 : "goes by the portal " + m.id + " at " + m.x; why.set(k, (why.get(k) || 0) + 1); continue; }
        const n = { s: z, h, c, h2, c2, ev, e0, got }, k = key(n) + (must.length ? "/" + got : "") + (itMin.length ? "/" + JSON.stringify(z.it || 0) : ""); const o1 = nx.get(k); if (!o1 || hiOf(n) > hiOf(o1) || hiOf(n) === hiOf(o1) && CALM && o1.ev && (ev ? ev.n : 0) < o1.ev.n) nx.set(k, n); } }
    if (done) break; if (cut) { if (process.memoryUsage().heapUsed > 1.2e9) { snaps = snaps.slice(-3); gc(); } slow = true; cap = Math.max(40, Math.min(cap, nx.size) >> 1); say(t + ": a slow level, " + cap + " states from here"); }
    else if (slow && cap < N && Date.now() - t1 < 800) { cap = Math.ceil(cap * 1.05); if (cap >= N) { slow = false; cap = Infinity; } }   // quick again: more states again, else one slow spot starves the rest (Force #3, 2026-12-29: 47 left)
    t += g; front = [...nx.values()]; count(t - 1, sumOf(why) - sumOf(why0), front);
    if (o.trace && t >= o.trace[0] && t <= o.trace[1]) say(`trace ${t}: ${front.length} ways; ${front.slice(0, 3).map(q => [q.s.x.toFixed(2), q.s.y.toFixed(2), "vy", q.s.vy, "g" + q.s.grav, q.h ? "held" : "", q.c ? "changes" : "", q.s.act || "", q.s.p2 ? "& " + q.s.p2.y.toFixed(1) + " vy " + q.s.p2.vy.toFixed(1) + " g" + q.s.p2.grav : ""].filter(Boolean).join(" ")).join(" | ")}${span(front)}; died ${JSON.stringify([...why])}`);
    const K = Math.min(N, cap); if (front.length > K) { for (let i = 0; i < front.length - 1; i++) { const j = i + Math.floor(rnd() * (front.length - i)), z = front[i]; front[i] = front[j]; front[j] = z; } if (hi !== null) { front.sort((a, b) => hiOf(b) - hiOf(a)); const top = front.slice(0, K >> 1), rest = front.slice(K >> 1); front = top.concat(SHARE ? evenShare(rest, K - top.length) : rest.slice(0, K - top.length)); }
      else front = SHARE ? evenShare(front, K) : front.slice(0, K); }
    if (o.join && t % 5 === 0 && front.length) { const j = tryJoin(front, t); if (j && j.done) { done = j; break; } if (j) { best = j; t = j.back.t; front = [j.back.q, { ...j.back.q, s: GD.cloneState(j.back.q.s), c: true }]; snaps.push({ t, front: front.map(q => ({ ...q, s: GD.cloneState(q.s) })) }); lvl = 0; continue; } }
    if (front.length && t > best.s.tick) best = { s: GD.cloneState(front[0].s), ev: front[0].ev, e0: front[0].e0 };
    if (t - told >= 400 || t < told - 2000) { told = t; say(`${t}: ${nx.size} ways, x ${last.s.x.toFixed(0)}, ${last.s.mode}, ${((Date.now() - t0) / 1000).toFixed(0)} s`); if (o.onBest) o.onBest(evs(best)); }
  }
  // the nearest ways to the old route at tick t, each with the old presses from here on (see --join at the top)
  function tryJoin(front, t) {
    const J = o.join, R = J.path[t]; if (!R) return null;
    if (!J.on) { J.on = new Map(J.events.filter(e => !e.p2).map(e => [e.tick, e.type])); J.on2 = new Map(J.events.filter(e => e.p2).map(e => [e.tick, e.type])); if (!J.on2.size) J.on2 = J.on; }
    const held = m => { let k = false; for (const [u, v] of m) if (u < t) k = v === "press"; return k; }, H = held(J.on), H2 = held(J.on2), near = [];
    for (const q of front) { const s = q.s; if (q.c || q.c2 || q.h !== H || two && q.h2 !== H2 || s.mode !== R[3] || s.grav !== R[4] || !!s.mini !== !!R[5] || s.sp !== R[6] || Math.abs(s.x - R[0]) > 1.5) continue;
      const d = Math.abs(s.y - R[1]) + Math.abs(s.vy - R[2]); if (d < 0.5) near.push([d, q]); }
    near.sort((a, b) => a[0] - b[0]); let top = null;
    for (const [d, q] of near.slice(0, 3)) { const s = GD.cloneState(q.s), keep = []; let ev = q.ev, h = q.h, h2 = q.h2;
      while (!s.dead && !s.done && s.tick < w.endX) { if (s.tick % 50 === 0) { keep.push({ t: s.tick, q: { s: GD.cloneState(s), h, c: false, h2, c2: false, ev, e0: q.e0, got: q.got } }); if (keep.length > 6) keep.shift(); }
        const u = s.tick, e = J.on.get(u), e2 = two ? J.on2.get(u) : undefined; if (e && (e === "press") !== h) { h = e === "press"; ev = { t: u, h, p: ev, n: ev ? ev.n + 1 : 1 }; } if (e2 && (e2 === "press") !== h2) { h2 = e2 === "press"; ev = { t: u, h: h2, p2: true, p: ev, n: ev ? ev.n + 1 : 1 }; }
        GD.step(w, s, { press: e === "press", held: h, spNow: !e && J.on.get(u + 1) === "press", ...press2(h2, e2 === "press", !e2 && J.on2.get(u + 1) === "press") }); }
      if (!top || s.tick > top.s.tick) top = { s, ev, e0: q.e0, done: s.done && !s.dead, back: keep[Math.max(0, keep.length - 4)], d }; }
    if (!top || !top.done && top.s.tick < Math.max(t, best.s.tick) + 300) return null;
    say(`${t}: back on the old route (${top.d.toFixed(2)} off), it goes on to ${top.s.tick}${top.done ? ", the end" : ", from " + top.back.t + " again"}`); return top;
  }
  function evs(q) { const L = []; for (let c = q.ev; c; c = c.p) L.push(c.p2 ? { tick: c.t, type: c.h ? "press" : "release", p2: true } : { tick: c.t, type: c.h ? "press" : "release" }); return q.e0.concat(L.reverse()); }
  const out = evs(done || best), r = GD.run(w, out, { asGame: true }), e = r.path[r.path.length - 1];
  const rows = [...ways.values()].map(o => ({ s: o.s, n: o.n, died: o.died, min: o.min, spread: +(o.spread / o.ticks).toFixed(1), ...(o.spread2 != null ? { spread2: +(o.spread2 / o.ticks).toFixed(1) } : {}), ...(o.ticks < 200 ? { ticks: o.ticks } : {}) })).sort((a, b) => a.s - b.s);
  return { ways: rows, grain: G0, states: N0, events: out, tick: (done || best).s.tick, ends: r.path.length - 1, x: (done || best).s.x, done: !!done && !!r.done && !r.dead, late, why: done ? "" : (late ? `OUT OF TIME, ${late} ways still going, no wall; died so far: ` : "") + [...why].sort((a, b) => b[1] - a[1]).slice(0, 5).map(q => q.join(" x")).join(", "), path: r.path, end: e };
}
// the search's own measure of how hard each second is, beside the routes: knowledge/ladder/ways/<id>.json, a later search's seconds over an earlier one's (numbers only); the last second before a stop is not counted
function saveWays(name, z) {
  const id = (/(\d{3,})/.exec(String(name)) || [])[1]; if (!id || !z.ways.length) return; const D = path.join(__dirname, "..", "knowledge", "ladder", "ways"), f = path.join(D, id + ".json"); fs.mkdirSync(D, { recursive: true });
  let had = []; try { had = JSON.parse(fs.readFileSync(f, "utf8")).rows; } catch (e) { /* the first */ } const M = new Map(had.map(r => [r.s, r])); for (const r of z.ways) if (z.done || r.s < Math.floor(z.tick / 240) - 1) M.set(r.s, { ...r, g: z.grain, N: z.states });
  if (M.size) fs.writeFileSync(f, `{"id":${id},"clears":${!!z.done},"rows":[\n` + [...M.values()].sort((a, b) => a.s - b.s).map(r => JSON.stringify(r)).join(",\n") + "\n]}\n");
}
// the last portals before a route's end when none of them was touched (two places or more): the x of the first, else null. A route that is out of the level
function slipped(w, path) {
  const end = path[path.length - 1], used = new Set(); for (const s of path) for (const z of s.p2 ? [s, s.p2] : [s]) for (const i of z.used || []) used.add(i);   // (player 2's count: Thinking Space II 119544028, only he meets the portals at 17806)
  const at = new Map(); for (const q of w.items) if (["mode", "size", "teleport", "dual", "solo"].includes(q.kind) && q.o.x < end.x - 60) { const x = Math.round(q.o.x), g = at.get(x) || { x, hit: false }; g.hit = g.hit || used.has(q.i); at.set(x, g); }
  const L = [...at.values()].sort((a, b) => b.x - a.x), n = L.findIndex(g => g.hit), run = n < 0 ? L : L.slice(0, n); return run.length > 1 ? run[run.length - 1].x : null;
}
// flood; where the route it ends with has slipped out of the level, again from before the first portal missed, which every way must take then
function floodOn(GD, w, events, o = {}) {
  const t0 = Date.now(), secs = o.secs || 240, say = o.onLine || (() => {}); let z = flood(GD, w, events, o), must = [...(o.must || [])], q = z;
  for (let n = 0; n < 4 && !q.done; n++) { const x = slipped(w, q.path), left = secs * 2 - (Date.now() - t0) / 1000; if (x === null || must.includes(x) || left < 20) break; must.push(x);
    // it may have left the level long before the portal it misses (Forest #2 86517581: fell off its last platform 1500 units before): where that start gets nowhere, again from
    // before the last inputs that came before it
    const f0 = Math.max(1, q.path.findIndex(s => s.x >= x - 300)), last = q.events.filter(e => e.tick < f0), back = k => Math.max(1, (last.length > k ? last[last.length - 1 - k].tick : 1) - 40);
    let q2 = null; for (const from of [...new Set([f0, back(1), back(7), back(15)])]) { const left2 = secs * 2 - (Date.now() - t0) / 1000; if (left2 < 20) break;
      say(`the route goes by every portal from x ${x} on: out of the level; again from tick ${from}, through that one`);
      q2 = flood(GD, w, q.events.filter(e => e.tick < from), { ...o, from, must, secs: Math.min(secs, left2), onBest: null }); if (q2.done || q2.x > x + 60) break; }
    if (!q2) break;
    if (q2.done || q2.x > x + 60 && slipped(w, q2.path) === null) z = q2; if (!(q2.x > x + 60)) break; q = q2; }
  return z;
}
module.exports = { outBy, evenShare, flood, floodOn, slipped, wayKey };

if (require.main === module) {
  const a = process.argv.slice(2), val = (k, d) => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : d; }, { GD, readGdlvl } = require("./io.js"), ROOT = path.join(__dirname, "..");
  if (!/^c?\d+$/.test(a[0] || "") || !val("--route")) { console.error("usage: node tools/floodroute.js <c<id> | n> --route f.json [...] (see the top of the file)"); process.exit(2); }
  const L = a[0][0] === "c" ? readGdlvl(path.join(ROOT, "local", "community", a[0].slice(1) + ".gdlvl")).level : require("./difficulty_solve.js").level(+a[0]);
  const w = GD.playWorld(GD.makeWorld(L.objects, L.header)), ev = JSON.parse(fs.readFileSync(val("--route"), "utf8")).events, r0 = GD.run(w, ev, { asGame: true }), end0 = r0.path.length - 1;
  if (val("--join-path")) { const P = {}; r0.path.forEach((s, t) => { P[t] = [s.x, s.y, s.vy, s.mode, s.grav, !!s.mini, s.sp]; }); fs.writeFileSync(val("--join-path"), JSON.stringify({ events: ev, path: P })); console.log("path of " + end0 + " ticks -> " + val("--join-path")); process.exit(0); }
  let join = val("--join") ? JSON.parse(fs.readFileSync(val("--join"), "utf8")) : null; if (join && !join.path) join.path = GD.run(w, join.events, { asGame: true }).path.map(s => [s.x, s.y, s.vy, s.mode, s.grav, !!s.mini, s.sp]);
  const from = val("--from-tick") !== undefined ? +val("--from-tick") : val("--from-x") !== undefined ? Math.max(1, r0.path.findIndex(s => s.x >= +val("--from-x"))) : Math.max(1, end0 - +val("--back", 60)), out = val("--out", path.join(ROOT, "local", "tmp", "flood_" + a[0] + ".json"));
  if (from >= end0) { console.log(`${a[0]}: the route already ends at tick ${end0} on today's rules, before the start ${from}: start sooner (--back 250)`); process.exit(1); }
  const pct = x => (100 * x / w.endX).toFixed(1) + " %", save = events => fs.writeFileSync(out, JSON.stringify({ n: a[0], events }));
  console.log(`${a[0]}: the route ends at tick ${end0}, ${pct(r0.path[end0].x)} (${r0.done && !r0.dead ? "clears" : r0.why}); on from ${from}`);
  const z = floodOn(GD, w, ev, { from, join, states: +val("--states", 3000), grain: +val("--grain", 4), secs: +val("--secs", 240), seed: +val("--seed", 1), inside: +val("--inside", 0), trace: val("--trace") ? String(val("--trace")).split(":").map(Number) : null, itemBest: val("--item-best"), gates: String(val("--gate", "")).split(",").filter(Boolean).map(q => { const [x0, x1, y0, y1] = q.split(":").map(Number); return { x0, x1, y0, y1 }; }), must: String(val("--must", "")).split(",").filter(Boolean).map(Number), grav: String(val("--grav", "")).split(",").filter(Boolean).map(q => q.split(":").map(Number)), avoid: String(val("--avoid", "")).split(",").filter(Boolean).map(q => q.split(":").map(Number)), itemMin: String(val("--item-min", "")).split(",").filter(Boolean).map(q => { const m = /^(\d+):(\d+)@(\d+)$/.exec(q); return { item: +m[1], n: +m[2], x: +m[3] }; }), itemMax: Object.fromEntries(String(val("--item-max", "")).split(",").filter(Boolean).map(q => { const m = /^(\d+):(\d+)(?:@(\d+))?$/.exec(q); return [m[1], [+m[2], m[3] ? +m[3] : Infinity]]; })), onLine: s => console.log(s), onBest: save });
  const out1 = z.path.findIndex((s, i) => outBy(w, s) > 500 && outBy(w, z.path[Math.min(i + 100, z.path.length - 1)]) > 500); if (out1 > 0) console.log(`!! OUT OF THE LEVEL at tick ${out1}, x ${z.path[out1].x.toFixed(0)}, ${pct(z.path[out1].x)}: what comes after is worth little (--inside 500)`);
  save(z.events); saveWays(a[0], z); const sk = GD.skipCheck(w, z.path, z.events);
  console.log(`${z.done ? "CLEARS" : "stops"} at tick ${z.tick} (replayed: ${z.ends}), ${pct(z.x)}${z.done ? "" : ": " + z.why}${sk && !sk.ok ? "; passes by: " + (sk.skipped || sk.why) : ""} -> ${path.relative(ROOT, out)}`);
}
