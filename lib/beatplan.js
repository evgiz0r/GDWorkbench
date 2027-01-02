// lib/beatplan.js -- a level PLAYED FIRST: the run is flown in the real physics with every press on the beat asked, and the solids are
// put where that run needs them, so the plan, the timing windows and the structures can never disagree. Used by tools/gallery.js;
// general (any song grid, any modes). Usage:
//   const P = plan({ GD, period, t0, y, speed: "1x", mode: "cube" });
//   P.ground([[2, "jump", { y: 1 }], [3, "fall", { y: 0 }], [4, "jump", { y: 0, spikes: 2 }], [5, "jump"], [5.5, "yellow", { y: 2 }]], 8, { base })
//       b = beat; y = the height of the surface he lands on next, in rows of 30 from `base` (none = he is still in the air at the next entry)
//       jump (cube, robot: hold = beats held; ball: a flip; spider: a teleport), fall (the floor ends), yellow / pink / red / blue / green /
//       black (an orb, pressed), dash (an orb, held: hold = beats), pad / bigpad / lowpad (no press; in the air: one he flies into), up / down (a gravity gate, no press),
//       mini / big (a size gate, no press), 1x / 2x / 3x (a speed gate, no press)
//   P.gate("wave" | "up" | "mini", b, {y}), P.speed("2x", b), P.wave([[34, "u"], [35, "d"], [36, "s"]]), P.fly("ship", b1, { way: [[b, y], ...] })
// Every surface reaches WIN seconds past the planned press on both sides, a landing starts WIN before the planned touch: that is the room
// a player has to be early or late. What a surface looks like is the caller's: P.pads, P.spikes, P.orbs, P.gates, P.path.
"use strict";
const TPS = 240, B = 30;
const V = { "0.5x": 251.16, "1x": 311.58, "2x": 387.42, "3x": 468, "4x": 576 };
const ID = { cube: 12, ship: 13, ball: 47, ufo: 111, wave: 660, robot: 745, spider: 1331, swing: 1933, up: 11, down: 10, mini: 101, big: 99, "0.5x": 200, "1x": 201, "2x": 202, "3x": 203, "4x": 1334,
  yellow: 36, pink: 141, red: 1333, blue: 84, green: 1022, black: 1330, dash: 1704, pad: 35, lowpad: 140, bigpad: 1332, bluepad: 67 };
const HALF = { cube: 15, ship: 15, ball: 15, ufo: 15, wave: 5, robot: 15, spider: 13.5, swing: 15 };
const FLYING = ["wave", "ship", "swing", "ufo"], HIDE = { 135: "1" }, FREE = { 111: "1" }, QUIET = { 116: "1", 507: "1" };
const SAW = 1705, SAW_R = 32.3;
const O = (id, x, y, props = {}, o = {}) => Object.assign({ id, x: +x.toFixed(2), y: +y.toFixed(2), rot: 0, flipX: false, flipY: false, props: Object.assign({}, props) }, o);
const saw = (x, y, r) => O(SAW, x, y, Object.assign({ 32: (r / SAW_R).toFixed(3) }, HIDE));
// hidden blocks whose top (dir 1) / underside (dir -1) lies at y, from x0 to x1; D blocks too where a wave slides on it
function strip(x0, x1, y, dir, slide) {
  const out = [], n = Math.max(1, Math.ceil((x1 - x0) / B - 1e-6)), cy = y - dir * 15;
  for (let i = 0; i < n; i++) { const x = n === 1 ? (x0 + x1) / 2 : x0 + 15 + i * (x1 - x0 - B) / (n - 1); out.push(O(1, x, cy, HIDE)); if (slide) out.push(O(1755, x, cy + dir * 8, HIDE)); }
  if (slide) out.push(O(1755, x1 + 12, cy + dir * 8, HIDE));
  return out;
}

function plan(o) {
  const { GD, period, t0 } = o, WIN = o.win ?? 0.115, DECK = o.deck ?? 0.42, SPAWN = 9990, name = o.name || "beatplan";
  const beatT = b => t0 + b * period, tickOf = b => Math.round(beatT(b) * TPS);
  const HEAD = GD.DEFAULT_HEADER.replace(/(^|,)kA4,\d+/, "$1kA4," + { "1x": 0, "0.5x": 1, "2x": 2, "3x": 3, "4x": 4 }[o.speed || "1x"]);
  const header = /(^|,)kA36,/.test(HEAD) ? HEAD.replace(/(^|,)kA36,\d+/, "$1kA36," + SPAWN) : HEAD + ",kA36," + SPAWN;
  const FAR = O(1, 400000, 4000, HIDE);
  const P = { TPS, objs: [], events: [], pads: [], spikes: [], orbs: [], gates: [], kicks: [], path: [], legs: [], header, FAR, beatT, tickOf, period, t0, WIN, speedNow: V[o.speed || "1x"], secs: [], halls: [], forks: [], zones: [] };
  P.objs.push(O(3801, 15, o.y, { 57: String(SPAWN), 135: "1", 155: "1" }));
  let w, s, held = false, on = null, prevTick = -99;
  const remake = () => { w = (GD.pieceWorld || GD.makeWorld)(P.objs.concat(FAR), header); };
  const put = (...q) => { P.objs.push(...q); remake(); };
  const copy = q => GD.cloneState(q);
  const beatNow = () => (s.tick / TPS - t0) / period;
  const die = m => { const e = new Error(`${name}: ${m} at beat ${beatNow().toFixed(2)} (x ${Math.round(s.x)}, y ${Math.round(s.y)}, ${s.mode})`); e.plan = true; throw e; };
  const go = h => { const press = h && !held; if (press) P.events.push({ tick: s.tick, type: "press" }); if (!h && held) P.events.push({ tick: s.tick, type: "release" }); held = h; GD.step(w, s, { press, held: h });
    P.path.push({ x: s.x, y: s.y, mode: s.mode, grav: s.grav, grounded: s.grounded, vy: s.vy, mini: !!s.mini }); };
  const upTo = (T, h = false) => { while (s.tick < T && !s.dead) go(h); if (s.dead) die("dies (" + s.why + ")"); };
  const xAt = b => s.x + (beatT(b) - s.tick / TPS) * P.speedNow;
  const half = () => s.mini ? (s.mode === "wave" ? 3 : s.mode === "spider" ? 8.1 : 9) : HALF[s.mode] || 15;
  // the body of a structure under its surface: a player who misses it runs into its side
  P.bodies = (rows = 3) => { const out = []; for (const p of P.pads) if (!p.slide) for (let r = 1; r < (p.tall || rows); r++) out.push(...strip(p.x0, p.x1, p.y - p.dir * r * B, p.dir)); return out; };
  const pad = (x0, x1, y, dir, q = {}) => { const p = Object.assign({ x0, x1, y, dir }, q); P.pads.push(p); put(...strip(x0, x1, y, dir, q.slide)); return p; };
  const grow = (p, x1) => { if (x1 <= p.x1 + 0.5) return; put(...strip(Math.max(p.x0, p.x1 - 30), x1, p.y, p.dir, p.slide)); p.x1 = x1; };
  Object.assign(P, { state: () => s, copy: () => copy(s), world: () => w, put, pad, grow, upTo, go, xAt, die, on: () => on, setOn: p => { on = p; }, beatNow });

  remake(); s = GD.startState(w); s.used = []; P.path.push({ x: s.x, y: s.y, mode: s.mode, grav: s.grav, grounded: s.grounded, vy: 0, mini: false });
  on = pad(-90, 120, o.y - 15, 1);

  // a gate he passes at beat b: it fills the whole passage (five portals high on foot, nine in the air), so it cannot be flown or jumped past (Evgeni
  // 2026-12-23 on Canvas Run: "it looks like I can fly not through the portals"); a mode gate is without a band (FREE)
  P.gate = (kind, b, q = {}) => {
    const mode = HALF[kind] != null, size = kind === "mini" || kind === "big", x = q.x ?? Math.max(xAt(b) + 18, s.x + 19.5) + half(), y = q.y ?? s.y, tall = q.tall ?? (FLYING.includes(s.mode) || mode && FLYING.includes(kind) ? 9 : 5), gap = 75, props = Object.assign({}, mode ? FREE : {}, QUIET);
    const ob = []; for (let i = 0; i < tall; i++) ob.push(O(ID[kind], x, y + (i - (tall - 1) / 2) * gap, props)); if (q.upright) for (const v of ob.slice()) ob.push(O(ID.down, v.x + 2, v.y, { ...QUIET })); put(...ob);   // upright: out of a swing he may come either way up (judge.js "no gravity reset")

    P.gates.push({ kind, b, x, y, tall, mode: s.mode, look: q.look }); if (q.wait === false) return; if (mode && s.grounded && on) { if (q.slide) { grow(on, x - 40); on = pad(Math.min(on.x1, x - 70), xAt(q.slide) + DECK * P.speedNow, on.y, on.dir, { slide: true, b, look: on.look }); } else grow(on, xAt(b) + (q.floor ?? 70)); }
    const kE = tickOf(b) + 60; if (mode) { while (s.mode !== kind && s.tick < kE) { go(held); if (s.dead) die("dies at the " + kind + " gate (" + s.why + ")"); } if (s.mode !== kind) die("no " + kind); }
    else if (kind === "up" || kind === "down") { const g = kind === "up" ? -1 : 1; while (s.grav !== g && s.tick < kE) go(held); if (s.grav !== g) die("no gravity flip"); }
    else if (size) { while (!!s.mini !== (kind === "mini") && s.tick < kE) go(held); if (!!s.mini !== (kind === "mini")) die("no " + kind + " size"); }
  };
  P.speed = (kind, b, q = {}) => { const x = xAt(b) + { "0.5x": 18, "1x": 18, "2x": 27, "3x": 34, "4x": 34 }[kind] + half() + (q.dx || 0); put(...(q.rows || (FLYING.includes(s.mode) ? [-4, -3, -2, -1, 0, 1, 2, 3, 4] : [-2, -1, 0, 1, 2]).map(k => k * 75)).map(d => O(ID[kind], x, (q.y ?? s.y) + d, QUIET))); P.gates.push({ kind, b, x, y: q.y ?? s.y, speed: true });
    const kE = tickOf(b) + 60, v = V[kind]; if (q.wait === false) { P.speedNow = v; return; } while (s.tick < kE) { const x0 = s.x; go(held); if (Math.abs((s.x - x0) * TPS - v) < 3) break; } if (s.tick >= kE) die("no speed " + kind); P.speedNow = v; };

  // ---- cube, robot, ball, spider
  P.ground = (script, bEnd, q = {}) => {
    const base = q.base ?? on.y, L = WIN * (q.win ?? 1);
    const surf = r => base + r * B;
    script.forEach(([b, what, a = {}], i) => {
      const T = tickOf(b), nx = script[i + 1], tNext = beatT(nx ? nx[0] : bEnd), v = P.speedNow, m = s.mode, h = half();
      const inAir = !s.grounded && !(on && s.grav === on.dir && Math.abs(s.y - on.dir * h - on.y) < 2 && s.x < on.x1 + h), orb = ["yellow", "pink", "red", "blue", "green", "black", "dash"].includes(what), kick = /pad$/.test(what), late = L * v;
      if (!inAir && on) { // the floor he stands on reaches as far as this entry needs it
        const x = xAt(b), to = what === "jump" ? x + (a.spikes ? 0 : late - h + (m === "ball" || m === "spider" ? 0 : 0)) : what === "fall" ? x - h : kick ? x + 22 : V[what] || what === "mini" || what === "big" ? x + 80 : x + 20;
        if (!a.spikes) grow(on, Math.max(to, on.x0 + 30)); else grow(on, x + 60);
      }
      const g0 = s.grav, xT = xAt(b), y0 = s.y;
      if (what === "jump") {
        upTo(T); if (!s.grounded) die("not on the ground for the press");
        if (m === "spider") { // the surface he goes to is there before he presses
          if (a.y == null) die("a spider needs y"); const y = surf(a.y), dir = -s.grav; on = pad(s.x - late - h, s.x + late + 60, y, dir, { b, look: a.look });
          for (let k = 0; k < 10; k++) go(true); go(false); if (s.grav === g0) die("no teleport"); if (Math.abs(s.y - dir * h - y) > 4) die("the spider lands elsewhere (" + Math.round(s.y) + " for " + y + ")"); return; }
        const n = a.hold ? Math.round(a.hold * period * TPS) : 12; for (let k = 0; k < n; k++) go(true); go(false);
        if (s.grounded && m !== "ball") die("no jump");
      } else if (what === "fall") { upTo(T); let k = 0; while (s.grounded && k++ < 60) go(false); if (s.grounded) die("no fall"); }
      else if (kick && inAir) { // a pad he flies into: no press, touched at b (at a turn that throws him on: nobody has to read a click there)
        const f = copy(s); while (f.tick < T && !f.dead) GD.step(w, f, { press: false, held: false }); if (f.dead || f.grounded) die("no air at the pad");
        const hit = GD.objInfo(ID[what], { props: {} }).hit, x = f.x + h + hit.w / 2 - 1, y = f.y; put(O(ID[what], x, y, QUIET)); P.kicks.push({ kind: what, x, y, dir: 1, b, air: true }); upTo(T - 8);
        let k = 0, v0 = s.vy; while (!(s.vy > v0 + 2) && k++ < 40 && !s.dead) { v0 = s.vy; go(false); } if (s.dead || k >= 40) die("the pad in the air does not throw him"); }
      else if (kick) { const kind = what; const x = xT; put(O(ID[kind], x, on.y + on.dir * 2, QUIET, on.dir < 0 ? { flipY: true } : {})); P.kicks.push({ kind, x, y: on.y, dir: on.dir, b }); upTo(T - 10); let k = 0; while (s.grounded && k++ < 60) go(false); if (s.grounded) die("no kick"); }
      else if (orb) {
        const f = copy(s); while (f.tick < T && !f.dead) GD.step(w, f, { press: false, held: false }); if (f.dead) die("dead before the orb"); if (f.grounded) die("no air at the orb");
        const x = f.x + (a.dx || 0), y = f.y + (a.dy || 0); put(O(ID[what], x, y, QUIET, a.rot ? { rot: a.rot } : {})); P.orbs.push({ kind: what, x, y, b, hold: a.hold }); upTo(T); const n = a.hold ? Math.round(a.hold * period * TPS) : 12; for (let k = 0; k < n; k++) go(true);
        if (what === "dash" && !s.dashing) die("no dash"); go(false); if (s.dead) die("dies at the orb"); }
      else if (what === "up" || what === "down") { P.gate(what, b, { y: s.y + (inAir ? (s.vy || 0) * 6 : s.grav * 14), wait: false }); const k1 = tickOf(b) + 70; while (s.grav === g0 && s.tick < k1) go(false); if (s.grav === g0) die("no gravity flip"); }
      else if (what === "mini" || what === "big") { P.gate(what, b, { y: inAir ? s.y + (s.vy || 0) * 6 : s.y }); for (let k = 0; k < 6 && !inAir; k++) go(false); for (let k = 0; k < 40 && !inAir && !s.grounded; k++) go(false); }   // (a small cube drops the last bit to his floor)
      else if (V[what]) P.speed(what, b);
      else die("what is " + what);
      if (a.y == null) return;
      // where he comes down on the height asked
      const dir = s.grav, y = surf(a.y), f = copy(s), fly = []; let land = null, air = 0;
      while (f.tick < tickOf(bEnd) + 240 && !f.dead && air++ < 700) { const yb = f.y; GD.step(w, f, { press: false, held: false }); fly.push([f.x, f.y]); if ((f.y - yb) * dir < 0 && (f.y - dir * h - y) * dir <= 0) { land = { x: f.x, t: f.tick / TPS, tick: f.tick }; break; } }
      if (!land) die("never comes down to row " + a.y + (f.dead ? " (" + f.why + ")" : ""));
      if (land.t > tNext - 0.05) die(`lands ${((land.t - tNext) * 1000).toFixed(0)} ms after the next entry (row ${a.y})`);
      // the near edge: early enough for an early press, late enough that a late one still clears its corner
      let xr = xT; if ((y - (y0 - g0 * h)) * dir > 2 && dir === g0) for (const [fx, fy] of fly) if ((fy - dir * h - y) * dir >= 0) { xr = fx; break; }
      const lo = xr + h + late * 0.9, hi = land.x + h - late; let x0 = a.x0 != null ? land.x - a.x0 : a.spikes ? on.x1 - 30 : what === "fall" ? (dir === g0 ? xT + 8 : hi - 20) : lo > hi ? (lo + hi) / 2 : hi; if (lo > hi && !a.spikes && what !== "fall") P.tight = (P.tight || []).concat([[b, Math.round(lo - hi)]]);
      if (a.spikes) { grow(on, land.x + 40); const c = (xT + land.x) / 2 + (a.at || 0); for (let k = 0; k < a.spikes; k++) { const sx = c + (k - (a.spikes - 1) / 2) * B, small = (a.small || [])[k]; P.spikes.push({ x: sx, y: on.y, dir: on.dir, small, b }); put(O(small ? 39 : 8, sx, on.y + on.dir * (small ? 7 : 15), HIDE, on.dir < 0 ? { flipY: true } : {})); } }
      else on = pad(x0, land.x + 40, y, dir, { b, look: a.look });
      while (s.tick < land.tick + 3 && !s.dead) go(false); if (s.dead) die("dies on the way down (" + s.why + ")"); if (!s.grounded) die("missed the landing");
    });
    if (s.grounded) grow(on, xAt(bEnd) + (q.tail ?? 30));
  };

  // ---- the wave: [until beat, "u" up | "d" down | "s" slide on ice, {gate: "mini"}: a size gate he slides through, so letting go there is safe
  // without a pit half a second deep under it]
  P.wave = (script, q = {}) => {
    let from = beatNow(), up = false;
    script.forEach(([b, what, a0 = {}], i) => { const T = tickOf(b), nx = script[i + 1]; if (a0.gate) P.gate(a0.gate, from, { wait: false, tall: a0.tall }); if (what !== "s") up = what === "u"; const a = { x: s.x, y: s.y };
      if (nx && nx[1] === "s" && what !== "s") { const f = copy(s); let h = held; while (f.tick < T && !f.dead) { GD.step(w, f, { press: up && !h, held: up }); h = up; } const dir = up ? -1 : 1, y = Math.round(f.y - dir * 3); pad(f.x - WIN * P.speedNow - 12, xAt(nx[0]) + DECK * P.speedNow, y, dir, { slide: true, b }); }
      while (s.tick < T && !s.dead) go(up); if (s.dead) die("the wave dies (" + s.why + ")"); P.legs.push({ mode: "wave", what, x0: a.x, y0: a.y, x1: s.x, y1: s.y, b0: from, b1: b }); from = b; });
    if (q.release !== false && held) go(false);
  };

  // ---- ship, swing, ufo: few inputs, on the grid, that follow a line of points [[beat, y], ...] eased between them
  // q.hall: true = the walls keep off him and stand flat, `solids({thorns})` hangs posts into the pockets he flies round (a corridor that only
  // copies his line has nothing to do in it: Evgeni 2026-12-24, "a bit boring"). q.lands: [[from beat, to beat, y], ...] = a deck he has to come
  // down on, under a lid too low to fly through any other way ("landing somewhere at times where you must land, similar to the wave").
  P.fly = (kind, b1, q) => {
    if (q.hall) P.halls.push({ x0: xAt(beatNow()) + 60, x1: xAt(b1) - 60, reach: q.hall === true ? 190 : q.hall });
    for (const [a, c, y, gap = 64, late = 0] of q.lands || []) { // the side he comes down on begins early and ends late, the lid over it is shorter; upside down (behind an "up" gate) he comes to rest under the upper one
      const long = [xAt(a) - 0.3 * P.speedNow, xAt(c) + 16], short = [xAt(a) + 4 + late * P.speedNow, xAt(c) - 0.12 * P.speedNow], up = s.grav < 0; pad(...(up ? short : long), y, 1, { land: true, lid: up, b: a }); pad(...(up ? long : short), y + gap, -1, { land: true, lid: !up, b: a }); }
    const HB = q.grid || 0.5, way = q.way, ease = u => u * u * (3 - 2 * u), at = b => { if (b <= way[0][0]) return way[0][1]; for (let i = 1; i < way.length; i++) if (b <= way[i][0]) { const [a, y0] = way[i - 1], [c, y1] = way[i]; return y0 + (y1 - y0) * ease((b - a) / (c - a)); } return way[way.length - 1][1]; };
    const b0 = Math.ceil(beatNow() / HB + 0.1) * HB; let beam = [{ s: copy(s), h: held, sc: 0, ev: [], since: q.since ?? 9, tap: 0, runs: [] }];
    const decks = (q.lands || []).map(([c, d]) => [tickOf(c), tickOf(d)]);
    const sim = (n, Tt) => { while (n.s.tick < Tt) { GD.step(w, n.s, { press: n.pr, held: n.h || n.tap > 0 }); n.pr = false; if (n.tap > 0) n.tap--; if (n.s.dead) { P.lost = [n.s.y, n.s.why, 'dead']; return false; } const e = n.s.y - at((n.s.tick / TPS - t0) / period); n.sc -= (e / (q.tol || 30)) ** 2 / TPS; if (!n.s.grounded && decks.some(([c, d]) => n.s.tick > c && n.s.tick < d)) n.sc -= 8 / TPS; if (Math.abs(e) > (q.amp || 140)) { P.lost = [n.s.y, e, 'amp']; return false; } } return true; };
    for (let b = b0; b <= b1 + 1e-6; b += HB) { const last = b >= b1 - 1e-6, Tt = tickOf(b), nx = [];
      for (const n0 of beam) { const n = { ...n0, s: copy(n0.s) }; if (!sim(n, Tt)) continue; if (last) { n.sc -= Math.abs(n.s.vy || 0) * (q.endV ?? 0.3) + (q.endGrav && n.s.grav !== q.endGrav ? 1e3 : 0) + (q.endY ? Math.abs(n.s.y - at(b)) / q.endY : 0); nx.push(n); continue; }
        n.since += HB; nx.push(n); if (n.since < (q.gap || 0.5) - 1e-6 || b > b1 - (q.quiet ?? 0.5) + 1e-6) continue; const beatly = Math.abs(b - Math.round(b)) < 1e-6;
        const m = { ...n, s: copy(n.s), ev: n.ev.concat(n.s.tick), since: 0, sc: n.sc - (q.cost ?? 0.25) - (beatly ? 0 : q.off ?? 0.1) }; if (kind === "swing" || kind === "ufo") { m.pr = true; m.tap = 12; } else { m.h = !n.h; m.pr = m.h; } nx.push(m); }
      nx.sort((x, y) => y.sc - x.sc); const seen = new Set(); beam = []; for (const n of nx) { const k = [Math.round(n.s.y / 4), Math.round((n.s.vy || 0) * 3), n.h, n.s.grav, n.since > 2 ? 9 : n.since].join(); if (seen.has(k)) continue; seen.add(k); beam.push(n); if (beam.length >= (q.beam || 500)) break; }
      if (!beam.length) die(kind + " search ran dry at beat " + b + " (" + P.lost + ")"); }
    const set = new Set(beam[0].ev), Te = tickOf(b1); let h = held, k = 0, from = beatNow(), a = { x: s.x, y: s.y };
    while (s.tick < Te) { if (set.has(s.tick)) { if (kind === "ship") h = !h; else k = 13; P.legs.push({ mode: kind, x0: a.x, y0: a.y, x1: s.x, y1: s.y, b0: from, b1: beatNow(), held }); from = beatNow(); a = { x: s.x, y: s.y }; } if (kind !== "ship") { h = k > 0; k--; } go(h); if (s.dead) die(kind + " dies"); }
    if (held && q.release !== false) go(false);
    for (const [c, d] of q.lands || []) { let k = 0; for (let t = tickOf(c); t < tickOf(d); t++) if (P.path[t] && P.path[t].grounded) k++; if (k < 0.45 * (tickOf(d) - tickOf(c))) die(`flies over the deck at beat ${c} (down for ${k} ticks)`); }
    return beam[0].sc;
  };
  // the way splits in two and comes together again: `main` is flown on, `other` is only checked to be a way. `edges` cuts the island between them.
  P.fork = (kind, b1, main, other) => {
    const m = P.mark(), x0 = s.x; P.fly(kind, b1, other); const y1 = s.y, alt = P.back(m); P.fly(kind, b1, main); if (Math.abs(s.y - y1) > 34) die(`the two ways end ${Math.round(Math.abs(s.y - y1))} units apart`);
    P.forks.push({ x0, x1: s.x, b1, tick: tickOf(b1), path: alt.path, events: alt.events, from: m.len.events, start: m.len.path });
  };
  // the room a player needs round the way: the lowest / highest he gets when one press or release comes up to `ms` early or late
  // (followed until two entries on), per STEP units of x. Flying modes: the walls go outside it.
  // ms: one number, or one per mode {wave, ship, ...}
  P.room = (ms = 90) => {
    const STEP = 10, n = Math.ceil(P.path[P.path.length - 1].x / STEP) + 2, lo = new Float64Array(n).fill(1e9), hi = new Float64Array(n).fill(-1e9), E = P.events;
    const add = p => { const i = Math.max(0, Math.round(p.x / STEP)); if (i < n) { lo[i] = Math.min(lo[i], p.y); hi[i] = Math.max(hi[i], p.y); } }; P.path.forEach(add);
    const snaps = []; { let q = GD.startState(w), j = 0, h = false; q.used = []; const T = P.path.length; while (q.tick < T && !q.dead) { if (q.tick % 240 === 0) snaps[q.tick / 240] = { s: copy(q), h, j }; let pr = false; while (j < E.length && E[j].tick === q.tick) { h = E[j].type === "press"; pr = h; j++; } GD.step(w, q, { press: pr, held: h }); } }
    E.forEach((e, i) => { const md = P.path[Math.min(e.tick, P.path.length - 1)].mode; if (!FLYING.includes(md)) return; const zn = P.zones.find(z => z.ms && P.path[e.tick] && P.path[e.tick].x >= z.x0 && P.path[e.tick].x < z.x1), k0 = Math.round((zn ? zn.ms : typeof ms === "object" ? ms[md] || 84 : ms) * 0.24), on1 = zn ? 1 : 2;   // (a zone with its own ms: the room of a hand that puts it right at the very next input; without that a "pipe" came out 300 units high)
      for (const d of [-k0, -k0 >> 1, k0 >> 1, k0]) { const t = e.tick + d, tap = E[i + 1] && e.type === "press" && E[i + 1].tick - e.tick <= 14; if (t < 1 || i && t <= E[i - 1].tick + 2 || !tap && E[i + 1] && t >= E[i + 1].tick - 2) continue;
        const ev = E.map((a, k) => k === i || tap && k === i + 1 ? { ...a, tick: a.tick + d } : a), till = Math.min(E[i + (tap ? 1 : 0) + on1] ? E[i + (tap ? 1 : 0) + on1].tick : 1e9, e.tick + 300), S = snaps[Math.max(0, Math.floor(Math.min(t, e.tick) / 240))]; if (!S) continue;
        const q = copy(S.s); let j = S.j, h = S.h; while (q.tick < till && !q.dead) { let pr = false; while (j < ev.length && ev[j].tick === q.tick) { h = ev[j].type === "press"; pr = h; j++; } GD.step(w, q, { press: pr, held: h }); if (q.tick <= Math.min(t, e.tick)) continue; if (q.mode !== md && !FLYING.includes(q.mode)) break; add(q); } } });   // (the snapshot can lie before the gate, still on foot)
    // (P.airy: and into a mode on foot whose gate hangs in the air: the fall behind it has to be open, tools/mixplan.js)
    // half a second of grace past every gate into a flying mode, another size or the other gravity there: button up, held, or one stray tap in the first 0.3 s, he hits nothing
    // (tools/transitions.js: a tap must live 0.35 s)
    for (let t = 1; t < P.path.length; t++) { const p = P.path[t], o0 = P.path[t - 1]; if (!FLYING.includes(p.mode) && !(P.airy && !p.grounded && p.mode !== o0.mode) || p.mode === o0.mode && p.mini === o0.mini && (p.grav === o0.grav || p.mode === "swing")) continue;   // (a gravity gate a ship or a ufo flies through counts too)
      // off the end of a slide the way down is no room of his: counting it opened a hole under the wave
      const deck = P.pads.find(d => d.slide && d.dir > 0 && p.x > d.x0 && p.x < d.x1);
      for (const way of ["up", "held", 1, 18, 36, 54, 72]) { const tap = typeof way === "number", till = t + (tap ? Math.max(o.grace ?? 122, way + 88) : way === "held" && ["robot", "ball", "spider"].includes(p.mode) ? 182 : o.grace ?? 122); const S = snaps[Math.max(0, Math.floor((t - 2) / 240))], q = copy(S.s); let j = S.j, h = S.h;
        while (q.tick < till && !q.dead) { let pr = false; if (q.tick < t) while (j < E.length && E[j].tick === q.tick) { h = E[j].type === "press"; pr = h; j++; } else { const g = way === "held" || tap && q.tick >= t + way && q.tick < t + way + 12; pr = g && !h; h = g; }
          GD.step(w, q, { press: pr, held: h }); if (deck && q.x > deck.x1 && q.y < deck.y + 12) break; if (q.tick > t && !q.dead) add(q); } } }
    for (let i = 1; i < n; i++) if (lo[i] > 1e8) { lo[i] = lo[i - 1]; hi[i] = hi[i - 1]; } return { STEP, n, lo, hi, at: (a, x) => a[Math.max(0, Math.min(n - 1, Math.round(x / STEP)))] };
  };
  // several ways through the same stretch (random rooms): `const m = P.mark(); ... plan one ...; const way = P.back(m)` puts the run back
  // where it stood at the mark and hands over what was planned since (objs, events, path, pads ...); P.take(way) lays one in for good.
  // Whatever the way changes of the surface he stood on at the mark comes with it (`way.objs`), so ways share only what stood before.
  const LISTS = ["objs", "events", "path", "pads", "spikes", "orbs", "gates", "kicks", "legs", "halls", "zones"];
  P.mark = () => ({ len: Object.fromEntries(LISTS.map(k => [k, P[k].length])), s: copy(s), held, on, on0: on && { ...on }, speed: P.speedNow });
  P.back = m => { const way = { end: { s: copy(s), held, on, speed: P.speedNow } }; for (const k of LISTS) way[k] = P[k].splice(m.len[k]); way.on1 = m.on && { ...m.on };
    s = copy(m.s); held = m.held; on = m.on; if (on) Object.assign(on, m.on0); P.speedNow = m.speed; remake(); return way; };
  P.take = way => { for (const k of LISTS) P[k].push(...way[k]); if (on && way.on1) Object.assign(on, way.on1); ({ held, on } = way.end); s = copy(way.end.s); P.speedNow = way.end.speed; remake(); };
  P.check = (extra = []) => { const r = GD.run(GD.makeWorld(P.objs.concat(extra, FAR), header), P.events), q = r.path[r.path.length - 1]; return { ok: r.done || r.path.length >= P.path.length - 2, x: q.x, y: q.y, why: r.why, n: r.path.length }; };
  return P;
}

// each press on its own: can it be left out, and how early / late may it come (ms) with the rest as planned
function vet(GD, objects, header, events, o = {}) {
  const w0 = GD.makeWorld(objects, header), w = GD.playWorld ? GD.playWorld(w0) : w0, run = (ev, until) => GD.run(w, ev, until ? { until } : undefined), r = run(events), out = { clears: !!r.done, skips: [], wins: [] }; if (!r.done) { out.died = r.path[r.path.length - 1]; out.why = r.why; return out; }
  const E = events, pairs = [], cap = o.cap || 60, beat = t => +((t / TPS - o.t0) / o.period).toFixed(2); E.forEach((e, i) => { if (e.type === "press") pairs.push([i, E[i + 1] && E[i + 1].type === "release" ? i + 1 : -1]); });
  // (each try is played only as far as it can still tell something: 4 s past a press left out, `after` past a press moved. o.part = [i, n] takes every n-th press, so n runs share the work)
  if (o.from) pairs.splice(0, pairs.length, ...pairs.filter(([a]) => E[a].tick >= o.from));   // (only the presses from that tick on)
  if (o.part) pairs.splice(0, pairs.length, ...pairs.filter((q, i) => i % o.part[1] === o.part[0]));
  // (the plan is remembered every half second, and a try starts at the last spot before the press it changes: a level of four minutes is vetted as fast as one of one)
  const snaps = []; { const q = GD.startState(w); let j = 0, h = false; for (;;) { if (q.tick % 120 === 0) snaps[q.tick / 120] = { s: GD.cloneState(q), h, j }; if (q.dead || q.done || q.tick > r.path.length) break; let pr = false; while (j < E.length && E[j].tick <= q.tick) { h = E[j].type === "press"; if (h) pr = true; j++; } GD.step(w, q, { press: pr, held: h }); } }
  const tries = (ev, T0, until) => { const S = snaps[Math.max(0, Math.floor((T0 - 1) / 120))], q = GD.cloneState(S.s); let j = S.j, h = S.h; const stop = until || r.path.length + 2400; while (!q.dead && !q.done && q.tick < stop) { let pr = false; while (j < ev.length && ev[j].tick <= q.tick) { h = ev[j].type === "press"; if (h) pr = true; j++; } GD.step(w, q, { press: pr, held: h }); } return { done: q.done, n: q.tick }; };
  const without = (a, b) => { const ev = E.filter((e, i) => i !== a && i !== b), T = E[a].tick + 4 * TPS, q = tries(ev, E[a].tick, T + 2); return q.done || q.n >= T && tries(ev, E[a].tick).done; };
  for (const [a, b] of pairs) if (without(a, b)) out.skips.push(beat(E[a].tick));
  const lives = (ids, d) => { const ev = E.map((e, i) => ids.includes(i) ? { ...e, tick: e.tick + d } : e), T = E[ids[0]].tick; for (let i = 1; i < ev.length; i++) if (ev[i].tick <= ev[i - 1].tick) return false;
    // (o.near(x): a narrow flown part: there a hand puts an early or late press right with the next one, so the rest of the plan is played only up to that)
    const nx = E[ids[ids.length - 1] + 1], stop = o.near && nx && r.path[T] && o.near(r.path[T].x) ? Math.min(nx.tick + 6, T + (o.after || 1.2) * TPS) : T + (o.after || 1.2) * TPS, q = tries(ev, Math.min(T, T + d), Math.round(stop) + 2); return q.done || q.n >= stop; };
  for (const [a, b] of pairs) { const tap = b > 0 && E[b].tick - E[a].tick <= 14; for (const ids of tap ? [[a, b]] : b > 0 ? [[a], [b]] : [[a]]) { let x = 0, y = 0; while (x < cap && lives(ids, -(x + 4))) x += 4; while (y < cap && lives(ids, y + 4)) y += 4; const t = E[ids[0]].tick; out.wins.push({ b: beat(t), up: ids[0] === b, mode: r.path[t] && r.path[t].mode, ms: Math.round((x + y) / TPS * 1000), early: Math.round(x / 0.24), late: Math.round(y / 0.24) }); } }
  return out;
}
// can a hand still save it: every press and release of a flight `off` ms early and late, and then how wide the next one may be (ms) so that with the two after it, each put where
// it helps, he flies on to the end of those three. vet plays the rest of the plan as it stands, which in a narrow pipe no hand does. -> [{ b, mode, early, late }] (ms of the next input; 0 = lost)
function saves(GD, objects, header, events, o = {}) {
  const w0 = GD.makeWorld(objects, header), w = GD.playWorld ? GD.playWorld(w0) : w0, E = events, off = Math.round((o.off || 45) * 0.24), MO = o.modes || ["ship", "ufo", "swing", "wave"], ST = 4, W = 40, out = [], snap = [], q0 = GD.startState(w);
  { let j = 0, h = false; while (!q0.dead && !q0.done && j < E.length + 1) { if (E[j] === undefined) break; if (q0.tick % 60 === 0) snap[q0.tick / 60] = { s: GD.cloneState(q0), h, mode: q0.mode }; let pr = false; while (j < E.length && E[j].tick <= q0.tick) { h = E[j].type === "press"; if (h) pr = true; j++; } GD.step(w, q0, { press: pr, held: h }); } }
  const go = (q, h, to, flip) => { q = GD.cloneState(q); while (!q.dead && !q.done && q.tick < to) GD.step(w, q, { press: false, held: h }); if (!q.dead && flip != null) GD.step(w, q, { press: flip, held: flip }); return q.dead ? null : q; };
  const deep = (q, h, k, n) => { const next = E[k + 1] ? E[k + 1].tick : E[k] ? E[k].tick + 60 : q.tick; if (!E[k] || n > 2 || !MO.includes(q.mode)) return 99; let run = 0, best = 0, s = GD.cloneState(q); const on = E[k].type === "press";
    for (let d = -W; d <= W; d += ST) { const t = E[k].tick + d; if (t <= q.tick) continue; if (t > next + W) break; s = go(s, h, t); if (!s) break; const a = go(s, h, t, on); const ok = a && (n < 2 ? deep(a, on, k + 1, n + 1) > 0 : !!go(a, on, next)); run = ok ? run + ST : 0; best = Math.max(best, run); if (n && best) return best; } return best; };
  E.forEach((e, i) => { const S = snap[Math.floor(Math.max(0, e.tick - off - 1) / 60)]; if (!S || o.from && e.tick < o.from) return; let q = GD.cloneState(S.s), j = E.findIndex(z => z.tick >= q.tick), h = S.h; while (q.tick < e.tick - off - 1 && !q.dead) { let pr = false; while (j < i && E[j].tick <= q.tick) { h = E[j].type === "press"; if (h) pr = true; j++; } GD.step(w, q, { press: pr, held: h }); }
    if (!MO.includes(q.mode) || i && E[i - 1].tick >= e.tick - off - 1) return; const on = e.type === "press", r = { b: +((e.tick / TPS - (o.t0 || 0)) / (o.period || 1)).toFixed(2), tick: e.tick, mode: q.mode };
    for (const [k, d] of [["early", -off], ["late", off]]) { const a = go(q, h, e.tick + d, on); r[k] = a ? Math.round(deep(a, on, i + 1, 0) / 0.24) : 0; } out.push(r); });
  return out;
}
// a split way: with everything built, does the way that is not flown really lead through to where the two meet again? -> [{ b1, x, why }] of those that do not
function ways(GD, objects, header, P) {
  const w = GD.playWorld(GD.makeWorld(objects, header)), out = [];
  for (const f of P.forks) { const r = GD.run(w, P.events.slice(0, f.from).concat(f.events), { until: f.tick }), q = r.path[Math.min(f.tick, r.path.length - 1)]; if (r.path.length < f.tick - 1) out.push({ b1: f.b1, x: Math.round(q.x), y: Math.round(q.y), why: r.why }); }
  return out;
}
// presses held down for good must not play the level for him: where a hold on foot lives past `past` presses, a saw goes on the way it
// takes, `clear` units or more off every place the route's player can be. objs: the whole level so far. -> [{x, y, r, b}]
function guards(GD, P, objs, header, o = {}) {
  const past0 = o.past ?? 2, pastAt = t => typeof past0 === "function" ? past0((t / TPS - P.t0) / P.period) : past0,   // (o.past may be a function of the beat: gentler in an easy part)
     clear = o.clear ?? 46, r = o.r ?? 15, out = [], foot = new Set(["cube", "robot", "ball", "spider"]), presses = P.events.filter(e => e.type === "press").map(e => e.tick);
  // (`early`: ticks before each press from which a hold is tried too, e.g. [24]: the button already down as the click comes)
  // (a dash orb: taken early or late it flies on a line of its own, over or under the saw that waits for the one pressed in time)
  const dashes = objs.filter(q => q.id === 1704), dashAt = t => { const u = P.path[t]; return u && dashes.some(q => Math.abs(q.x - u.x) < 34 && Math.abs(q.y - u.y) < 34); };
  const starts = presses.flatMap(t => [0, ...(o.early || []), ...(o.dashes && dashAt(t) ? [-14, 14] : [])].map(d => t - d)).filter(t => t > (o.from || 0)).sort((a, b) => a - b);   // (o.from: only from that tick on, while a level is still being planned)
  // the plan is played once and remembered at each press: a guard stands `clear` off his way, so it never changes what came before it
  let w = GD.makeWorld(objs, header); const at = new Map(), copy = q => ({ ...q, used: q.used.slice() }); { const q = GD.startState(w), T = new Set(starts); q.used = []; let j = 0, h = false; const last = presses[presses.length - 1] || 0;
    for (;;) { if (T.has(q.tick)) at.set(q.tick, copy(q)); if (q.tick >= last || q.dead) break; let pr = false; while (j < P.events.length && P.events[j].tick === q.tick) { h = P.events[j].type === "press"; pr = h; j++; } GD.step(w, q, { press: pr, held: h }); }
    // (a plan that dies on its own edges would leave every later press without a guard, silently: a mistake in the edges, so say it)
    if (q.dead) throw new Error(`guards: the plan dies on its own edges at beat ${((q.tick / TPS - P.t0) / P.period).toFixed(2)} (x ${Math.round(q.x)}, y ${Math.round(q.y)}, ${q.why})`); }
  const cells = new Map(); for (const p of o.reach || P.path) { const c = Math.floor(p.x / 90); if (!cells.has(c)) cells.set(c, []); cells.get(c).push(p); }
  const near = (x, y) => { let m = 1e9; const c = Math.floor(x / 90); for (let d = -1; d <= 1; d++) for (const p of cells.get(c + d) || []) if (Math.abs(p.x - x) < 90) m = Math.min(m, Math.hypot(p.x - x, p.y - y)); return m; };
  for (const from of starts) { if (!foot.has(P.path[from].mode)) continue; const i = o.dashes && presses.some(t => Math.abs(t - from) <= 14 && dashAt(t)) ? presses.reduce((b, t, k) => Math.abs(t - from) < Math.abs(presses[b] - from) ? k : b, 0) : presses.findIndex(t => t >= from), past = pastAt(from), dash = o.dashes && dashAt(presses[i]);
    for (let round = 0; round < 3; round++) { if (!at.has(from)) break; const q = copy(at.get(from)), way = [], end = presses[Math.min(presses.length - 1, i + past + 1)]; let first = true; while (!q.dead && !q.done && q.tick < end + 5) { GD.step(w, q, { press: first, held: true }); first = false; way.push([q.x, q.y, q.mode]); }
      if (q.dead || q.tick < end) break; let best = null; for (const [x, y, m] of way) { if (!foot.has(m)) break; if (out.some(g => Math.hypot(g.x - x, g.y - y) < (dash ? 28 : 60)) || P.gates.some(g => !g.speed && x > g.x - 95 && x < g.x + 0.52 * P.speedNow) || P.pads.some(p => p.roof && x > p.x0 - 30 && x < p.x1 + 20)) continue;   // (never in the half second of grace past a gate, nor drawn over the gate itself)
        const d = near(x, y); if (d >= clear - (dash ? 2 : 0) && (!best || d > best.d + 14)) best = { x, y, d }; if (best && x > best.x + 200) break; }
      if (!best) break; const g = { x: Math.round(best.x), y: Math.round(best.y), r: dash ? 8 : r, b: (from / TPS - P.t0) / P.period }; out.push(g); objs = objs.concat(saw(g.x, g.y, g.r));
      // (beside a dash's line a short row of them, away from his way: he can take the orb a little higher or lower)
      if (dash) { const u = P.path.reduce((b, p) => Math.abs(p.x - g.x) < Math.abs(b.x - g.x) ? p : b, P.path[0]), d = g.y > u.y ? 1 : -1; for (const k of [-3, -2, -1, 1, 2, 3, 4, 5]) { const y = g.y + d * k * 17; if (near(g.x, y) < clear - 2 || out.some(q => q !== g && Math.hypot(q.x - g.x, q.y - y) < 14)) continue; out.push({ ...g, y, row: true }); objs = objs.concat(saw(g.x, y, g.r)); } }
      w = GD.makeWorld(objs, header); } }
  return out;
}
// a smooth line that stays outside a jagged one: the lowest (dir -1) / highest (dir 1) within `reach` units, then averaged over it
function hull(a, STEP, dir, reach) {
  const n = a.length, k = Math.round(reach / STEP), pick = dir < 0 ? Math.min : Math.max, m = new Float64Array(n), out = new Float64Array(n);
  for (let i = 0; i < n; i++) { let v = a[i]; for (let j = Math.max(0, i - k); j <= Math.min(n - 1, i + k); j++) v = pick(v, a[j]); m[i] = v; }
  for (let i = 0; i < n; i++) { let t = 0, c = 0; for (let j = Math.max(0, i - k); j <= Math.min(n - 1, i + k); j++) { const u = 0.5 + 0.5 * Math.cos(Math.PI * (j - i) / (k + 1)); t += m[j] * u; c += u; } out[i] = t / c; }
  return out;
}
// hidden saws under (dir -1) / over (dir 1) the line f(x): what the drawn edge there stands for; closer together where it is steep, or he
// slips through between two. (At a jump in the line a saw could come to stand out in the open, before the wall: none there)
// the edges as straight pieces W units wide, just as a caller draws them: what kills is then the line one sees (the sharpest tips were cut off in the drawing, not in the hitbox)
function straight(E, W = 20) { for (const [k, d] of [["lo", 1], ["hi", -1]]) { const f = E[k], m = new Map(), n = i => f(i * W);
  // (never more rock than planned: in a hollow the two ends of a piece go back by what it would fill)
  const fill = i => { const a = n(i), b = n(i + 1); let q = 0; for (let u = 0.125; u < 1; u += 0.125) q = Math.max(q, (a * (1 - u) + b * u - f((i + u) * W)) * d); return q; }, at = i => { if (!m.has(i)) m.set(i, n(i) - d * Math.max(fill(i - 1), fill(i))); return m.get(i); };
  E[k] = x => { const i = Math.floor(x / W), u = x / W - i; return at(i) * (1 - u) + at(i + 1) * u; }; } return E; }
function edge(f, x0, x1, dir, r = 22) { const out = []; for (let x = x0, L = 1; x <= x1; x += Math.max(4, r * 0.8 / Math.max(1, L * 0.6))) { const m = (f(x + 6) - f(x - 6)) / 12; L = Math.hypot(1, m); const sx = x - dir * r * m / L, sy = f(x) + dir * r / L; if ((sy - f(sx)) * dir <= -2) continue;
    // (a thin tip: a saw wider than the rock there killed 17 units beside the drawn point, GDLM 143 at 59 s; there a smaller one, still touching the edge)
    let q = r, cx = sx, cy = sy; const out4 = () => { for (let a = 0; a < 12; a++) { const u = cx + q * Math.cos(a * Math.PI / 6), v = cy + q * Math.sin(a * Math.PI / 6); if ((f(u) - v) * dir > 7) return true; } return false; };
    while (q > 7 && out4()) { q *= 0.75; cx = x - dir * q * m / L; cy = f(x) + dir * q / L; } out.push(saw(cx, cy, q)); } return out; }
// the edges of the way: two smooth lines {lo(x), hi(x)}. Flying: outside the room a player needs (P.room); on foot: a lower / upper rail near
// enough that a missed jump ends there. What they look like is the caller's; `solids` puts hidden saws along them.
// Corridors 10 rows high with ~200 ms a press (reach 70, slack 20, 84 ms everywhere: Canvas Run's third version) left whole flown parts with
// nothing that could be hit; these give 7-8 rows and ~150 ms, the swing a little more.
const ROOM_MS = { wave: 62, ship: 84, ufo: 84, swing: 116 };
const EDGE = { wave: { reach: 34, slack: 7 }, ship: { reach: 45, slack: 14 }, ufo: { reach: 45, slack: 14 }, swing: { reach: 55, slack: 18 }, foot: { reach: 150, lo: 75, hi: 125 } };
const FORK = 20;
function edges(P, o = {}) {
  const S = Object.assign({}, EDGE, o.slack), R = P.room(o.ms || ROOM_MS), { STEP, n } = R, lo = new Float64Array(n), hi = new Float64Array(n), segs = []; let a = 0;
  for (let k = 1; k <= P.path.length; k++) if (k === P.path.length || P.path[k].mode !== P.path[a].mode) { segs.push({ mode: P.path[a].mode, x0: P.path[a].x, x1: P.path[k - 1].x }); a = k; }
  const modeAt = x => (segs.find(q => x < q.x1) || segs[segs.length - 1]).mode;
  const half = x => modeAt(x) === "wave" ? 5 : 15, L = Float64Array.from(R.lo, (v, i) => v - half(i * STEP)), H = Float64Array.from(R.hi, (v, i) => v + half(i * STEP));
  // a split way: both ways are inside the walls; how early and late the other one is flown is taken from the main one
  for (const f of P.forks) for (const p of f.path) { const i = Math.round(p.x / STEP); if (i > 0 && i < n) { L[i] = Math.min(L[i], p.y - 15 - FORK); H[i] = Math.max(H[i], p.y + 15 + FORK); } }
  const cache = {}, line = (dir, reach) => cache[dir + "," + reach] = cache[dir + "," + reach] || hull(dir < 0 ? L : H, STEP, dir, reach);
  // P.zones: [{x0, x1, reach, lo, hi, bumps}] = a stretch with a feel of its own: how near the walls come (lo / hi: units outside what he needs), and for how long they keep their
  // distance (reach). `far`: {reach, lo, hi} = an open cave instead, where the walls stay away but at its `bumps` [{x, w, side}]: there a piece of wall as wide as w comes in
  // to where the near line is, from below (side -1) or above, and he has to go round it (Evgeni 2027-01-02: "way too open in most times. It should feel also
  // sometimes claustrophobic", "no bigger structures").
  const zoneAt = x => P.zones.find(z => x >= z.x0 && x < z.x1), jut = (z, x, dir) => { let u = 0; for (const b of z.bumps || []) if (b.side === dir) u = Math.max(u, Math.min(1, (b.w / 2 + 46 - Math.abs(x - b.x)) / 46)); const e = Math.min(1, Math.max(0, 1 - Math.min(z.mouth ? 1e9 : x - z.x0, z.x1 - x) / 130)); return Math.max(0, u, e); };
  const slack = (x, dir) => { const z = zoneAt(x); if (z) { if (z.far) { const u = jut(z, x, dir), k = dir < 0 ? "lo" : "hi"; return u > 0.98 ? [z.reach, z[k]] : [z.far.reach, z.far[k], z.reach, z[k], u]; } return [z.reach, dir < 0 ? z.lo : z.hi]; } const m = modeAt(x); return FLYING.includes(m) ? [S[m].reach, S[m].slack] : [S.foot.reach, dir < 0 ? S.foot.lo : S.foot.hi]; };
  const two = (dir, q, i) => { const a = line(dir, q[0])[i] + dir * q[1]; return q.length < 3 ? a : a + (line(dir, q[2])[i] + dir * q[3] - a) * q[4]; };
  for (let i = 0; i < n; i++) { const x = i * STEP; let l = 0, h = 0, c = 0; const zn = zoneAt(x), D = zn && zn.far ? 2 : 8; for (let d = -D; d <= D; d++) { const q = slack(x + d * 12, -1), p = slack(x + d * 12, 1); l += two(-1, q, i); h += two(1, p, i); c++; } lo[i] = l / c; hi[i] = h / c; }
  // a hall: its walls lie flat, as far out as he gets within `reach`
  for (const q of P.halls) for (let i = Math.max(0, Math.ceil(q.x0 / STEP)); i < n && i * STEP < q.x1; i++) { const x = i * STEP, u = Math.min(1, (x - q.x0) / 160, (q.x1 - x) / 160), k = u * u * (3 - 2 * u), sl = slack(x, 1)[1]; lo[i] += (Math.min(lo[i], line(-1, q.reach)[i] - sl) - lo[i]) * k; hi[i] += (Math.max(hi[i], line(1, q.reach)[i] + sl) - hi[i]) * k; }
  // a deck he slides or lands on, and the lid over one, IS the wall there, not a plate laid over it (Evgeni 2026-12-24: "it looks like somebody
  // patched just the slider over it"): the wall runs into its surface and out of it, never through the room he needs
  // (`decks: "flown"`: only where he flies; on foot the ramp up to a deck stood under the end of the floor before it)
  if (o.decks) for (const p of P.pads) { if (!p.slide && !p.land) continue; const arr = p.dir > 0 ? lo : hi, room = p.dir > 0 ? L : H, far = p.lid ? 130 : 90, x0 = p.x0, x1 = p.x1;
    for (let i = Math.max(1, Math.floor((x0 - far) / STEP)); i < n && i * STEP < x1 + far; i++) { const x = i * STEP; if (x >= x0 && x <= x1) { arr[i] = p.y; continue; } if (o.decks === "flown" && !FLYING.includes(modeAt(x))) continue; const u = (x < x0 ? x0 - x : x - x1) / far, k = u * u * (3 - 2 * u), v = p.y + (arr[i] - p.y) * k; const near = x < x0 && x0 - x < 60 || x > x1 && x - x1 < 25; arr[i] = near ? v : p.dir > 0 ? Math.min(v, room[i] - 4) : Math.max(v, room[i] + 4); } }
  // a split way: the two ways are ONE shape and its mirror image about the line half way between them, so neither is the big one (Evgeni
  // 2026-12-27: "the paths are not symmetrical still. One side is like mega big and the other is not"; the flown way used to get the room of a
  // press early or late, the other one only a rim: 386 units against 138). Both get what the needier of the two needs, o.forkMs early or late.
  const FR = P.forks.length ? P.room(o.forkMs || o.ms || ROOM_MS) : R;
  const isles = P.forks.map(f => { const i0 = Math.round(f.x0 / STEP), m = Math.round(f.x1 / STEP) - i0 + 1, main = new Float64Array(m).fill(NaN), alt = main.slice(), put = (a, p) => { const k = Math.round(p.x / STEP) - i0; if (k >= 0 && k < m) a[k] = p.y; };
    for (const p of f.path) put(alt, p); for (const p of P.path) put(main, p); for (const a of [main, alt]) for (let k = 0; k < m; k++) if (isNaN(a[k])) a[k] = k ? a[k - 1] : a.find(v => !isNaN(v));
    let up = 0; for (let k = 0; k < m; k++) up += alt[k] - main[k]; const over = up > 0, hiY = over ? alt : main, loY = over ? main : alt, pad = (o.forkPad || {})[P.path[f.tick - 5].mode] || 14;   // the other way is the upper one
    const raw = main.map((y, k) => (y + alt[k]) / 2), mid = raw.map((v, k) => { let t = 0, c = 0; for (let d = -20; d <= 20; d++) { const q = Math.max(0, Math.min(m - 1, k + d)), u = 21 - Math.abs(d); t += raw[q] * u; c += u; } return t / c; });
    const out = new Float64Array(m), inn = new Float64Array(m); for (let k = 0; k < m; k++) { const i = Math.min(n - 1, i0 + k), e = Math.max(FORK, FR.hi[i] - main[k], 0), l = Math.max(FORK, main[k] - FR.lo[i], 0), far = over ? l : e, near = over ? e : l; out[k] = Math.max(hiY[k] - mid[k], mid[k] - loY[k]) + far + 15; { const g = Math.min(hiY[k] - mid[k], mid[k] - loY[k]) - 15; inn[k] = Math.max(g - near, Math.min(g - FORK, 22)); } }
    const O = hull(out, STEP, 1, 60).map(v => v + pad), I = hull(inn, STEP, -1, 45).map(v => v - 10), get = a => x => a[Math.max(0, Math.min(m - 1, Math.round(x / STEP) - i0))];
    for (let k = 0; k < m; k++) { const i = i0 + k, u = Math.min(1, k * STEP / 150, (m - 1 - k) * STEP / 150), w = u * u * (3 - 2 * u); if (i < n) { lo[i] += (mid[k] - O[k] - lo[i]) * w; hi[i] += (mid[k] + O[k] - hi[i]) * w; } }
    let a = 0, b = m - 1; while (a < m && I[a] < 7) a++; while (b > a && I[b] < 7) b--;
    return { x0: (i0 + a) * STEP, x1: (i0 + b) * STEP, top: x => get(mid)(x) + get(I)(x), bot: x => get(mid)(x) - get(I)(x), over }; }).filter(q => q.x1 - q.x0 > 90);
  const at = arr => x => { const u = Math.max(0, Math.min(n - 1.001, x / STEP)), i = Math.floor(u); return arr[i] + (arr[i + 1] - arr[i]) * (u - i); };
  return { lo: at(lo), hi: at(hi), room: { lo: at(R.lo), hi: at(R.hi) }, segs, modeAt, isles };   // room: how low / high a player a little early or late really gets
}
// hazards standing off the walls of a flown part, where the way leaves a pocket nobody needs: a corridor whose walls only follow him at a
// distance reads as open and empty (Evgeni 2026-12-23: "the path at some places is a bit too open without any hazards"). Each hangs `out` units or
// more off its wall and stays `clear` units outside what an early or late player can reach. -> [{x, y, r, dir, wall}] (dir 1 = from the roof)
// `deck`: none on a deck's own side for so far behind it: it stood in the picture of the deck like a mistake (Evgeni 2026-12-27)
function thorns(P, E, o = {}) {
  const r = o.r ?? 13, clear = o.clear ?? 11, least = o.out ?? 16, gapOf = x => o.gap ?? (E.modeAt(x) === "wave" ? 150 : 210), all = [], out = [], half = x => E.modeAt(x) === "wave" ? 5 : 15, flown = x => FLYING.includes(E.modeAt(x));
  for (const q of E.segs) { if (!FLYING.includes(q.mode)) continue;
    for (let x = q.x0 + 120; x < q.x1 - 90; x += 10) for (const dir of [-1, 1]) { const reach = r + half(x) + 6, room = dir > 0 ? E.room.hi : E.room.lo, wall = dir > 0 ? E.hi : E.lo; let y = -dir * 1e9, w = -dir * 1e9;
      for (let d = -reach; d <= reach; d += 6) if (flown(x + d)) y = dir > 0 ? Math.max(y, room(x + d)) : Math.min(y, room(x + d)); w = wall(x); y += dir * (half(x) + clear + r); const len = (w - y) * dir;
      if (len < least || P.pads.some(p => x > p.x0 - 60 && x < p.x1 + 60 && Math.abs(p.y - y) < 60) || P.pads.some(p => o.deck && p.land && p.dir === -dir && x > p.x1 && x < p.x1 + o.deck) || P.gates.some(g => Math.abs(g.x - x) < (o.gate ?? 70)) || P.forks.some(f => x > f.x0 && x < f.x1) || o.halls && !P.halls.some(q => x > q.x0 && x < q.x1)) continue; all.push({ x, y, r, dir, wall: w, len: Math.min(len, 90) }); } }
  all.sort((a, b) => b.len - a.len); for (const t of all) if (!out.some(u => Math.abs(u.x - t.x) < gapOf(t.x) * (u.dir === t.dir ? 1 : 0.5))) out.push(t); return out.sort((a, b) => a.x - b.x);
}
// everything he can touch: the plan's own objects, the bodies under its surfaces, hidden saws along both edges, saws against held presses
function solids(GD, P, E, o = {}) {
  const end = P.path[P.path.length - 1], clear = saws => saws.filter(q => !P.pads.some(p => q.x > p.x0 - 30 && q.x < p.x1 + (p.slide ? 0 : 30) && (p.dir > 0 ? q.y < p.y + 5 : q.y > p.y - 5) && Math.abs(q.y - p.y) < 34));
  // (o.free(x, y, r): false = no saw here; for a run that is folded afterwards and passes its own edges)
  const free = o.free || (() => true), seal = clear([...edge(E.lo, 200, end.x - 60, -1), ...edge(E.hi, 200, end.x - 60, 1)]).filter(q => free(q.x, q.y, SAW_R * (+q.props["32"] || 1)));
  // where the edge stands up over a deck he slides along, a saw at its foot: whoever stays on the deck too long runs into it, not through under it
  for (const p of P.pads) if (p.slide) for (let x = p.x0 + 40; x < p.x1; x += 4) { const over = p.dir > 0 ? E.lo(x) - p.y : p.y - E.hi(x); if (over > 34 && x > p.x0 + 80) { seal.push(saw(x + 14, p.y + p.dir * 14, 14)); break; } }
  const isle = (E.isles || []).flatMap(q => { const l = []; for (let x = q.x0; x <= q.x1; x += 13) { const a = q.top(x), b = q.bot(x), r = Math.min(20, (a - b) / 2 - 1); l.push(saw(x, a - r, r)); if (a - b > 2 * r + 4) l.push(saw(x, b + r, r)); } return l; }), stalk = q => { const l = []; if (o.thorns.stalk) for (let y = q.y + q.dir * (q.r + 8); (q.wall - y) * q.dir > 0; y += q.dir * 14) l.push(saw(q.x, y, o.thorns.stalk)); return l; };
  const th = o.thorns ? thorns(P, E, o.thorns === true ? {} : o.thorns) : [];   // only for a caller that asks, and draws them: undrawn they killed him in the open (Evgeni 2026-12-24)
  // a pier under the platform a flight ends on (P.piers, asked for by the plan and drawn by the caller): nobody flies on below it
  const pier = (P.piers || []).flatMap(q => { const l = []; for (let y = q.y; y > E.lo(q.x) - 20; y -= 22) l.push(saw(q.x + 12, y, 14)); return l; });
  let objects = P.objs.concat(P.bodies(3), seal, isle, pier, th.flatMap(q => [saw(q.x, q.y, q.r), ...stalk(q)]), O(1, end.x, 100, HIDE)); const g = guards(GD, P, objects, P.header, o.guards || {}); objects = objects.concat(g.map(q => saw(q.x, q.y, q.r)));
  return { objects, guards: g, thorns: th };
}
module.exports = { edges, solids, thorns, guards, hull, edge, straight, plan, vet, saves, ways, strip, saw, O, V, ID, HALF, HIDE, FREE, QUIET, SAW, SAW_R, TPS, B };
