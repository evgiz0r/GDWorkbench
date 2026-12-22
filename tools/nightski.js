// node tools/nightski.js [--seed N] [--plain] [--out levels/gdlm_121_night_slalom.gdlvl]
// GDLM 121, the night ski course (NIGHTSKI in DEPTH3D.md): Snow Games' idea -- a skier seen from above, skis turning the way he
// really moves -- on a floodlit piste at night. Evgeni 2026-12-22: "a ball, wave, ship, and the swing ... skis are really pointing to
// the direction of the gameplay ... our shirt yellow or blue ... i don't want the pulses ... the vibes of a night ski course".
//
// THE RUN IS SKIED FIRST, in the real physics, on the song's beats (Glorious Morning 2, 150 bpm); the piste is then cut round the
// tracks: two smooth snow banks, lower and upper, as curves of x.
//   ball   crosses from bank to bank; each landing is a groomed ICE STRIP (hidden blocks) exactly where the plan lands, the bank between
//          strips kills (hidden saws on the drawn curve), so every crossing is needed
//   wave   a giant slalom: 45-degree legs, a pole inside every bend
//   ship   long holds and long glides; swing: a turn on the beat. Both found by a beam search over on-beat inputs
// Red edge = kills, blue edge = ice you may slide on (the first 0.6 s after each gate, both sides: letting go or holding is safe).
// tools/nightlook.js draws all of it. --plain = the layout alone.
"use strict";
if (require.main === module) require("./heavy.js").claim();
const fs = require("fs"), path = require("path");
const { writeGdlvl, GD } = require("./io.js"), K = require("./scenekit.js");
const TPS = 240, B = 30, V = 251.16;
const SONG = { id: 554504, period: 0.39997, at: 129.13 };   // the level's zero in the song; bars of 4 beats
const COAST = 2.8;   // seconds from the finish line to the end of the level: the sign and the fireworks, no longer (the tail rule)
const BAR0 = 132.32 - SONG.at;                              // the ball gate, on a bar line
const beatT = b => BAR0 + b * SONG.period;                  // level time of beat b (0 = the ball gate)
const SEC = { ball: 0, wave: 32, ship: 60, swing: 84, end: 108 };   // in beats: 8, 7, 6 and 6 bars
const YC = 450, ID = { ball: 47, wave: 660, ship: 13, swing: 1933, cube: 12, up: 11, down: 10 };
const tick = t => Math.round(t * TPS);
const O = (id, x, y, props = {}, o = {}) => Object.assign({ id, x: +x.toFixed(2), y: +y.toFixed(2), rot: 0, flipX: false, flipY: false, props: Object.assign({}, props) }, o);
const HIDE = { 135: "1" };
// every ball / flying gate is FREE MODE (GD 2.2 portal option 111): no floor / roof band. Under a static camera (1914, ours pan the
// whole run) GD reads the band off its ground sprites while they slide in, and at ball -> wave they started crossed in the middle of
// the view: GD run 1 (2026-12-22) threw the wave up 77 units at the gate, the skier's body lost the skis for the rest of the run
const FREE = { 111: "1" }, BANDED = { ball: 1, wave: 1, ship: 1, swing: 1 };
const QUIET = { 116: "1", 507: "1" };   // no effects, no particles: GD drew a ring and a yellow disc at every hidden gate he took (second GD run, 2026-12-22)
const rng = s => () => (s = (s * 16807) % 2147483647) / 2147483647;

// a strip of hidden blocks whose top (dir 1) / underside (dir -1) lies at y, from x0 to x1; D blocks too where a wave may slide on it
function strip(x0, x1, y, dir, slide) { const out = [], n = Math.max(1, Math.ceil((x1 - x0) / B - 1e-6)), cy = y - dir * 15;
  for (let i = 0; i < n; i++) { const x = n === 1 ? (x0 + x1) / 2 : x0 + 15 + i * (x1 - x0 - B) / (n - 1); out.push(O(1, x, cy, HIDE)); if (slide) out.push(O(1755, x, cy, HIDE)); }
  if (slide) out.push(O(1755, x1 + 12, cy + dir * 8, HIDE));   // one past the end: a wave sliding off a bare block edge dies (lib/physics.js "block edge")
  return out; }

function plan(seed = 1) {
  const R = rng(seed * 7919 + 17), objs = [], events = [], pads = [], poles = [], gates = [], marks = [];
  const HEAD = GD.DEFAULT_HEADER.replace(/(^|,)kA4,\d+/, "$1kA4,1"), SPAWN = 9990;
  const header = /(^|,)kA36,/.test(HEAD) ? HEAD.replace(/(^|,)kA36,\d+/, "$1kA36," + SPAWN) : HEAD + ",kA36," + SPAWN;
  const xOf = t => t * V;
  const Y0 = YC - 45;                                       // the height the skier runs in at
  objs.push(O(3801, 15, Y0, { 57: String(SPAWN), 135: "1", 155: "1" }), ...strip(-60, xOf(beatT(0)) + 10, Y0 - 15, 1));
  const far = O(1, xOf(beatT(SEC.end) + 6.2), 3000, HIDE);   // the world's end while planning (never kept)
  const world = () => GD.makeWorld(objs.concat(far), header);
  let w = world(), s = GD.startState(w); s.used = [];
  const copy = q => ({ ...q, used: (q.used || []).slice() });
  let held = false; const P = [{ x: s.x, y: s.y, mode: s.mode, grav: s.grav }];
  // one tick of the real physics with the button as asked, logged
  const go = (h) => { const press = h && !held; if (press) events.push({ tick: s.tick, type: "press" }); if (!h && held) events.push({ tick: s.tick, type: "release" });
    held = h; GD.step(w, s, { press, held: h }); P.push({ x: s.x, y: s.y, mode: s.mode, grav: s.grav }); };
  const upTo = (T, h = false) => { while (s.tick < T && !s.dead) go(h); };
  const gate = (kind, x, y, o) => { const n0 = objs.length; objs.push(O(ID[kind], x, y, BANDED[kind] ? FREE : {}));
    if (kind === "wave" || kind === "ship" || kind === "swing") for (const d of [-90, 90]) objs.push(O(ID[kind], x, y + d, FREE));   // the whole lane, so no early or late press slips past it
    if ((kind === "up" || kind === "down") && (s.mode === "ship" || s.mode === "swing") && !(o && o.finish)) for (const d of [-75, 75]) objs.push(O(ID[kind], x, y + d));
    for (const q of objs.slice(n0)) Object.assign(q.props, QUIET);
    gates.push(Object.assign({ kind, x, y }, o)); w = world(); };
  const die = m => { const e = new Error("nightski: " + m + " at " + (s.tick / TPS).toFixed(2) + " s"); e.plan = true; throw e; };

  // ---- ball: 8 bars. Each entry: a beat (from the gate) and what happens there: c = a click, g = a gravity gate on the strip (no click)
  // the first click waits 3 beats: a button held into the gate flips the ball as it lands (GD), and he needs the time to roll off the
  // upper ice and come back down (banks())
  const BALL = [[3, "c"], [5, "c"], [6, "c"], [8, "c"], [9, "c"], [10, "c"], [12, "c"], [14, "c"], [15, "c"], [16, "g"], [18, "c"], [19, "c"], [20, "c"], [21, "c"], [24, "g"], [26, "c"], [27, "c"], [28, "c"], [29, "c"], [30, "c"]];
  gate("ball", xOf(beatT(0)), YC);
  upTo(tick(beatT(0)) + 12);
  if (s.mode !== "ball") die("no ball");
  const bLo = YC - 120, bHi = YC + 120, W2 = 0.1 * V;        // half a click's window, as the strips' ends give it
  { // the run-in strip carries on under the gate to just past the first click
    let py = Y0 - 15; const x1 = xOf(beatT(BALL[0][0])) + W2; objs.push(...strip(xOf(beatT(0)) - 20, x1, py, 1)); pads.push({ x0: -60, x1, y: py, dir: 1 }); w = world();
    BALL.forEach(([b, what], i) => { const T = tick(beatT(b)), next = i + 1 < BALL.length ? beatT(BALL[i + 1][0]) : beatT(SEC.wave), room = next - beatT(b);
      if (what === "g") { const px = xOf(beatT(b)) + 32, up = s.grav === 1; gate(up ? "up" : "down", px, s.y + (up ? 14 : -14)); }
      upTo(T); if (s.dead) die("ball dies before beat " + b);
      const g0 = s.grav, from = s.y; if (what === "c") { go(true); for (let k = 0; k < 11; k++) go(true); go(false); } else { let k = 0; while (s.grav === g0 && k++ < 60) go(false); }
      if (s.grav === g0) die("no flip at beat " + b);
      // how long this crossing lasts: near half to most of the time to the next click, aimed so the strips wander over the band
      const dir = s.grav === 1 ? 1 : -1, near = dir === 1 ? bLo : bHi;   // dir 1 = he now falls to the lower bank
      const lo = near + dir * 22, hi = near + dir * (room > 0.6 ? 74 : 92), want = i === BALL.length - 1 ? YC - 95 : lo + (hi - lo) * R();   // where that bank's strip should be
      const tMin = Math.min(0.24, room * 0.45), tMax = Math.min(0.37, room - 0.15), t0 = s.tick, trial = copy(s); let best = null;
      while (trial.tick - T < tMax * TPS && !trial.dead) { GD.step(w, trial, { press: false, held: false }); const y = trial.y - dir * 15, t = (trial.tick - T) / TPS;
        if (t >= tMin && dir * (y - near) > 14) { const c = Math.abs(y - want); if (!best || c < best.c) best = { c, y, x: trial.x, tick: trial.tick }; } }
      if (!best) die("no landing after beat " + b);
      py = Math.round(best.y); const x0 = best.x - W2 - 4, x1b = (next - 0) * V + (i + 1 < BALL.length ? W2 : 40);
      objs.push(...strip(x0, x1b, py, dir)); pads.push({ x0, x1: x1b, y: py, dir, t: best.tick / TPS }); w = world();
      while (s.tick < best.tick + 6) go(false); if (s.dead || !s.grounded) die("missed strip after beat " + b);
      marks.push({ t: T / TPS, what }); }); }
  // ---- wave: legs in beats, + up, - down; it starts and ends sliding on an ice strip (letting go is safe there)
  { const T = tick(beatT(SEC.wave)); if (s.grav !== 1) die("the ball must leave on the lower bank"); const y0 = s.y - 15; upTo(T - 40); gate("wave", xOf(beatT(SEC.wave)), YC - 30);
    objs.push(...strip(xOf(beatT(SEC.wave)) - 20, xOf(beatT(SEC.wave + 1.5)), y0, 1, true)); pads[pads.length - 1].x1 = xOf(beatT(SEC.wave + 1.5)); w = world();
    let k = 0; while (s.mode !== "wave" && k++ < 60) go(false); if (s.mode !== "wave") die("no wave (ball at y " + Math.round(s.y) + ")");
    upTo(tick(beatT(SEC.wave + 1)));
    const LEGS = [1, -1, 1, -1, 1.5, -1.5, 1, -1, 0.5, -0.5, 1, -0.5, 1, -1.5, 1, -1, 1, -0.5, 0.5, -1, 1.5, -0.5, 0.5, -1.5, 1, -1, 1, -1];
    let b = SEC.wave + 1; LEGS.forEach((L, i) => { b += Math.abs(L); const last = i === LEGS.length - 1;
      // the wave is 4 units tall, the ship 15: its ice lies a step lower, past the wave's own, or he would be born inside it
      if (last) { const y = Math.round(s.y - 52), xg = xOf(beatT(SEC.ship)), y2 = y - 32; objs.push(...strip(s.x + 14, xg - 38, y, 1, true), ...strip(xg - 38, xOf(beatT(SEC.ship + 1.5)), y2, 1));
        for (const d of [44, 72]) objs.push(O(1705, s.x + 24, y - d, Object.assign({ 32: "0.5" }, HIDE)));   // under the ice's lip: diving there went through below the whole piste
        pads.push({ x0: s.x + 14, x1: xg - 38, y, dir: 1 }, { x0: xg - 38, x1: xOf(beatT(SEC.ship + 1.5)), y: y2, dir: 1 }); w = world(); }
      const Te = tick(beatT(b)) - (last ? 36 : 0); while (s.tick < Te && !s.dead) go(L > 0); marks.push({ t: s.tick / TPS, what: "turn" }); });
    if (process.env.NDBG) console.log("wave", Math.round(y0), "->", Math.round(s.y), "vy", s.vy, "grounded", s.grounded, s.dead);
    if (Math.abs(b - SEC.ship) > 1e-6) die("wave legs sum to " + (b - SEC.wave)); if (s.dead) die("wave dies, " + s.why + " " + JSON.stringify(s.killer) + " at x " + s.x + " y " + s.y); }
  // beam search: from the state now to beat b1, inputs only on the grid; free(y) band; score = lively, never flat, few taps
  const search = (kind, b1, o) => { const HB = 0.5, beam0 = [{ s: copy(s), h: held, sc: 0, ev: [], since: 0, lastDir: 0, ext: s.y, runs: [] }]; let beam = beam0; const b0 = Math.ceil(((s.tick / TPS - BAR0) / SONG.period) / HB + 0.15) * HB;
    const simTo = (n, Tt) => { while (n.s.tick < Tt) { GD.step(w, n.s, { press: n.pr, held: n.h || n.tap > 0 }); n.pr = false; if (n.tap > 0) n.tap--; if (n.s.dead) { if (process.env.NDBG) console.log("dead", n.s.x, n.s.y, n.s.why, n.s.killer); return false; }
      const dy = n.s.y - o.mid; if (Math.abs(dy) > o.amp) return false; const v = n.s.y - n.py; n.py = n.s.y; const d = Math.abs(v) < 0.25 ? 0 : Math.sign(v);
      if (d && d !== n.lastDir) { if (n.lastDir) { const rise = Math.abs(n.s.y - n.ext); n.sc += Math.min(rise, o.leg) / o.leg - (rise < o.leg * 0.4 ? 1.1 : 0); } n.ext = n.s.y; n.lastDir = d; }
      if (Math.abs(v) < 0.3) n.sc -= 0.008; if (Math.abs(v) > o.vmax) n.sc -= 0.02; } return true; };
    for (let b = b0; b <= b1 + 1e-6; b += HB) { const Tt = tick(beatT(b)) - (b >= b1 - 1e-6 ? o.early || 0 : 0), nx = [];
      for (const n0 of beam) { const n = { ...n0, s: copy(n0.s), py: n0.py ?? n0.s.y, ev: n0.ev, runs: n0.runs }; if (!simTo(n, Tt)) continue;
        if (b >= b1 - 1e-6) { n.sc -= Math.abs(n.s.y - (o.endY ?? o.mid)) / 60 * 4 + Math.max(0, Math.abs(n.s.vy || 0) - 1) * 0.5; nx.push(n); continue; }
        n.since += HB; nx.push(n);
        const onBeat = Math.abs(b - Math.round(b)) < 1e-6, can = n.since >= 0.5 - 1e-6;
        if (can) { const m = { ...n, s: copy(n.s), ev: n.ev.concat(n.s.tick), since: 0 };
          const rep = n.runs.length && n.runs[n.runs.length - 1] === n.since ? 0.12 : 0; m.runs = n.runs.concat(n.since); m.sc += (onBeat ? 0.12 : -0.12) - (n.since < 1 ? 1.3 : 0) - rep + R() * 0.7 - (n.since > 3 ? 0.4 : 0);
          if (kind === "swing") { m.pr = true; m.tap = 12; } else { m.h = !n.h; m.pr = m.h; } nx.push(m); } }
      nx.sort((a, c) => c.sc - a.sc); const seen = new Set(); beam = []; for (const n of nx) { const key = Math.round(n.s.y / 6) + "," + Math.round((n.s.vy || 0) * 2) + "," + n.h + "," + n.s.grav + "," + n.since; if (seen.has(key)) continue; seen.add(key); beam.push(n); if (beam.length >= 260) break; }
      if (!beam.length) die(kind + " search ran dry at beat " + b + " from y " + Math.round(s.y) + " vy " + s.vy + " band " + s.floorY + ".." + s.ceilY); }
    const top = beam[0], Te = tick(beatT(b1)) - (o.early || 0), set = new Set(top.ev); let h = held, tap = 0; if (process.env.NDBG) console.log(kind, b1, 'sc', top.sc.toFixed(2), 'runs', top.runs.join(' '), 'y', top.s.y.toFixed(0), 'vy', top.s.vy.toFixed(2));
    while (s.tick < Te) { if (set.has(s.tick)) { marks.push({ t: s.tick / TPS, what: kind }); if (kind === "swing") tap = 13; else h = !h; } if (kind === "swing") { h = tap > 0; tap--; } go(h); if (s.dead) die(kind + " dies"); }
    return top.sc; };
  // ---- ship: 6 bars; two gravity gates turn him over (yellow) and back, taken in the glide
  const fly = (kind, b0, cuts, bEnd, o) => { gate(kind, xOf(beatT(b0)), YC - 30); let k = 0; while (s.mode !== kind && k++ < 60) go(held); if (s.mode !== kind) die("no " + kind); let sc = 0;
    cuts.forEach(([b, g]) => { sc += search(kind, b, Object.assign({ early: 36 }, o)); gate(g, xOf(beatT(b)), s.y + (s.vy || 0) * 8, {}); let q = 0; const g0 = s.grav; while (s.grav === g0 && q++ < 50) go(held); if (s.grav === g0) die("no gravity flip in the " + kind); });
    sc += search(kind, bEnd, Object.assign({ early: 36 }, o)); return sc; };
  const s1 = fly("ship", SEC.ship, [[SEC.ship + 8, "up"], [SEC.ship + 16, "down"]], SEC.swing, { mid: YC - 30, amp: 100, leg: 105, vmax: 3.2 });
  // ---- swing: 6 bars; gates replace a turn
  let s2 = 0; { gate("swing", xOf(beatT(SEC.swing)), YC - 30); let k = 0; while (s.mode !== "swing" && k++ < 60) go(false); if (s.mode !== "swing") die("no swing");
    for (const b of [SEC.swing + 6, SEC.swing + 12, SEC.swing + 18]) { s2 += search("swing", b, { mid: YC - 30, amp: 100, leg: 95, vmax: 3.2, early: 36 }); const g0 = s.grav; gate(g0 === 1 ? "up" : "down", xOf(beatT(b)), s.y + (s.vy || 0) * 8); let q = 0; while (s.grav === g0 && q++ < 50) go(false); if (s.grav === g0) die("no gravity flip in the swing"); }
    s2 += search("swing", SEC.end, { mid: YC - 30, amp: 100, leg: 95, vmax: 3.2, early: 36 }); }
  // ---- the finish: a cube again (nothing left to press) on a hidden floor, gliding out under the lights
  { const xe = xOf(beatT(SEC.end)), y = s.y; gate("cube", xe, y, { finish: true }); gate("down", xe, y, { with: true, finish: true });   // always: a late press sends the swing in upside down
    const fy = Math.round(y - FY); objs.push(...strip(xe - 40, xe + (COAST + 0.1) * V, fy, 1)); pads.push({ x0: xe - 40, x1: xe + (COAST + 0.1) * V, y: fy, dir: 1, hidden: true }); w = world(); const kF = s.tick; upTo(tick(beatT(SEC.end) + COAST)); if (s.dead) die("finish"); void kF; }
  // the gravity portal at the line does the last turn's job: a press right before it that nothing needs is taken out
  { const k = events.map(e => e.type).lastIndexOf("press"), cut = events.slice(0, k), wl = GD.makeWorld(objs.concat(O(1, far.x, 3000, HIDE)), header), r = events[k].tick > tick(beatT(SEC.end)) - 60 && GD.run(wl, cut);
    if (r && r.path.length > P.length && r.path[P.length - 1].mode === "cube") { events.length = k; const n0 = P.length; P.length = 0; for (const q of r.path.slice(0, n0)) P.push({ x: q.x, y: q.y, mode: q.mode, grav: q.grav }); } }
  return { objs, header, events, path: P, pads, poles, gates, marks, band: [bLo, bHi], score: s1 + s2, seed };
}

// ---- the piste round the tracks: the lower and upper bank as curves, sampled every STEP units; kill = the bank kills there (red), else
// it is ice or the open run-in / run-out
const HOLD_ICE = 2.75;   // beats of upper ice after the ball gate, for a player who held the button into it
const STEP = 12, SAW_R = 32.3, SAW_K = 0.5, LIP = 3;
const FY = 60;
const RG = 76;
const ROOM = { wave: { r: 24, g: 46, pole: 60 }, ship: { r: 18, g: RG, pole: RG + 8 }, swing: { r: 18, g: RG, pole: RG + 8 } };   // g: from his centre to the bank
const SLACK = 12, SLACK_R = 32;   // ticks (50 ms) each way; his box, the saws' rim and a little air
function slackPaths(P) {
  const w = GD.makeWorld(P.objs.concat(O(1, xAtBeat(SEC.end) + 6 * V, 3000, HIDE)), P.header), E = P.events, a = xAtBeat(SEC.ship) / V, b = xAtBeat(SEC.end) / V, out = [];
  E.forEach((e, i) => { const t = e.tick / TPS; if (t < a || t > b) return; const tap = E[i + 1] && e.type === "press" && E[i + 1].tick - e.tick <= 14; if (e.type === "release" && E[i - 1] && e.tick - E[i - 1].tick <= 14) return;
    for (const d of [-SLACK, SLACK]) { if (!d) continue; const ev = E.map((q, j) => j === i || (tap && j === i + 1) ? { ...q, tick: q.tick + d } : q); if (ev.some((q, j) => j && q.tick <= ev[j - 1].tick)) continue;
      GD.run(w, ev).path.slice(e.tick - SLACK, e.tick + TPS * 1.2).forEach((q, k) => { if (k % 4 === 0 && q.x < xAtBeat(SEC.end) && Math.abs(q.y - YC + 30) < 210) out.push({ x: q.x, y: q.y }); }); } });
  return out; }
function banks(P) {
  const xEnd = xAtBeat(SEC.end) + COAST * V, x0 = -420, n = Math.ceil((xEnd - x0) / STEP) + 1, X = i => x0 + i * STEP, xs = P.path.map(q => q.x);
  const at = x => { let a = 0, b = xs.length - 1; while (a < b) { const m = (a + b) >> 1; if (xs[m] >= x) b = m; else a = m + 1; } return P.path[a]; };
  const G = { ball: xAtBeat(SEC.ball), wave: xAtBeat(SEC.wave), ship: xAtBeat(SEC.ship), swing: xAtBeat(SEC.swing), end: xAtBeat(SEC.end) };
  const secOf = x => x < G.ball ? "start" : x < G.wave ? "ball" : x < G.ship ? "wave" : x < G.swing ? "ship" : x < G.end ? "swing" : "end";
  const lo = new Float64Array(n), hi = new Float64Array(n), kLo = new Uint8Array(n), kHi = new Uint8Array(n), iLo = new Uint8Array(n), iHi = new Uint8Array(n);
  // the ice above each flying gate: held from the gate on he slides under it (the strip below is part of the plan)
  const near = slackPaths(P), pads = P.pads.filter(p => !p.hidden).slice(), extra = [];
  for (const k of ["wave", "ship", "swing"]) { const a = G[k] - (k === "swing" ? 120 : 34), b = xAtBeat(SEC[k] + (k === "swing" ? 1 : 1.5)); let mx = -1e9, mn = 1e9; for (let x = a - 20; x < b + 36; x += 4) { const y = at(x).y; mx = Math.max(mx, y); mn = Math.min(mn, y); }
    for (const q of near) if (q.x > a - 20 && q.x < b + 36) { mx = Math.max(mx, q.y - 8); mn = Math.min(mn, q.y + 8); }
    const y = Math.round(mx + 34); extra.push(...strip(a, b, y, -1, k === "wave")); pads.push({ x0: a, x1: b, y, dir: -1 });
    if (k === "swing") { const y2 = Math.round(mn - 34); extra.push(...strip(a, b, y2, 1)); pads.push({ x0: a, x1: b, y: y2, dir: 1 }); } }
  { const a = G.ball - 40, b = xAtBeat(HOLD_ICE), y = YC + 92; extra.push(...strip(a, b, y, -1)); pads.push({ x0: a, x1: b, y, dir: -1 }); }   // held into the ball gate he rolls up: ice there too
  const side = dir => pads.filter(p => p.dir === dir).sort((a, b) => a.x0 - b.x0);
  const L = side(1), U = side(-1), smooth = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
  const between = (A, x, d0) => { let a = null, b = null; for (const p of A) { if (p.x0 <= x) a = p; if (p.x0 > x && !b) b = p; } if (a && x <= a.x1) return a.y; if (!a) return b ? b.y : d0; if (!b) return a.y; return a.y + (b.y - a.y) * smooth((x - a.x1) / (b.x0 - a.x1)); };
  for (let i = 0; i < n; i++) { const x = X(i), k = secOf(x);
    if (k === "start") { lo[i] = YC - 60; hi[i] = YC + 110; } else if (k === "end") { lo[i] = YC - 140; hi[i] = YC + 80; }
    else if (k === "ball") { lo[i] = between(L, x, YC - 60); hi[i] = between(U.filter(p => p.x0 < G.wave - 60), x, YC + 95); }
    else { const q = ROOM[k]; let mn = 1e9, mx = -1e9; for (let u = -q.r; u <= q.r; u += 4) { const y = at(x + u).y; mn = Math.min(mn, y); mx = Math.max(mx, y); } lo[i] = mn - q.g; hi[i] = mx + q.g; }
    kLo[i] = kHi[i] = k === "start" || k === "end" || (k === "ball" && x < G.ball + 40) ? 0 : 1; }
  // one flowing line: a soft blur, then never closer to the tracks than the room asks
  const W = [1, 4, 6, 4, 1], blur = A => { for (let pass = 0; pass < 3; pass++) { const c = A.slice(); for (let i = 0; i < n; i++) { let v = 0, w = 0; for (let j = -2; j <= 2; j++) { const q = i + j; if (q < 0 || q >= n) continue; v += c[q] * W[j + 2]; w += W[j + 2]; } A[i] = v / w; } } };
  blur(lo); blur(hi);
  for (let i = 0; i < n; i++) { const k = secOf(X(i)), q = ROOM[k]; if (!q) continue; const need = q.g - 4;
    for (const [A, d] of [[lo, 1], [hi, -1]]) for (let guard = 0; guard < 40; guard++) { let m = 1e9; for (let u = -need; u <= need; u += 6) m = Math.min(m, Math.hypot(u, at(X(i) + u).y - A[i])); if (m >= need) break; A[i] -= d * 2; } }
  blur(lo); blur(hi);
  // room to be late or early: every ship / swing input alone, SLACK ticks either way with the rest as planned, still fits for the next second
  // (a disc round each spot; what is missing is widened and blurred before it is taken off the bank, a few times over, so the edge stays
  // one soft curve and still leaves the full room)
  { const R = SLACK_R, tL = lo.slice(), tH = hi.slice();
    for (const q of near) for (let i = Math.max(0, Math.ceil((q.x - R - x0) / STEP)); i <= Math.min(n - 1, Math.floor((q.x + R - x0) / STEP)); i++) { const h = Math.sqrt(R * R - (X(i) - q.x) ** 2); tL[i] = Math.min(tL[i], q.y - h); tH[i] = Math.max(tH[i], q.y + h); }
    for (const [A, T, d] of [[lo, tL, 1], [hi, tH, -1]]) for (let pass = 0; pass < 12; pass++) { const miss = A.map((y, i) => Math.max(0, d * (y - T[i]))); if (Math.max(...miss) < 1) break;
      const wide = miss.map((_, i) => Math.max(...miss.subarray(Math.max(0, i - 3), i + 4))); blur(wide); for (let i = 0; i < n; i++) A[i] -= d * wide[i]; } }
  // the ice strips exactly, the bank easing into them over 48 units
  const ice = (A, K, I, S, d) => { const base = A.slice(); for (const p of S) for (let i = 0; i < n; i++) { const x = X(i); if (x >= p.x0 - 1 && x <= p.x1 + 1) { A[i] = p.y; K[i] = 0; I[i] = 1; } }
    for (const p of S) for (let i = 0; i < n; i++) { if (I[i]) continue; const x = X(i), e = x < p.x0 ? p.x0 - x : x - p.x1; if (e > 0 && e < 48) { const f = 1 - smooth(e / 48), y = base[i] + (p.y - base[i]) * f; A[i] = f > 0.5 || d * (y - A[i]) < 0 ? y : A[i]; } } };
  ice(lo, kLo, iLo, L, 1); ice(hi, kHi, iHi, U, -1);
  // the hidden saws on every killing stretch, their rims LIP units proud of the drawn edge
  const r = SAW_R * SAW_K, saws = [], norm = (A, i) => { const a = Math.atan2(A[Math.min(n - 1, i + 1)] - A[Math.max(0, i - 1)], 2 * STEP); return [-Math.sin(a), Math.cos(a)]; };
  for (const [A, K2, d] of [[lo, kLo, 1], [hi, kHi, -1]]) for (let i = 0; i < n; i++) if (K2[i]) { const [nx, ny] = norm(A, i), x = X(i) - d * nx * (r - LIP), y = A[i] - d * ny * (r - LIP);
    if (pads.some(p => p.dir === d && x + r > p.x0 && x - r < p.x1 && Math.abs(p.y - A[i]) < 40 && (x + r > p.x0 + 2 && x - r < p.x1 - 2))) continue; saws.push(O(1705, x, y, Object.assign({ 32: String(SAW_K) }, HIDE))); }
  // slalom poles: inside each bend of the wave, ship and swing, where the bank leaves room
  const poles = []; { let last = 0; const p = P.path; for (let i = 8; i < p.length - 8; i++) { const k = secOf(p[i].x), q = ROOM[k]; if (!q) continue; const a = p[i].y - p[i - 8].y, b = p[i + 8].y - p[i].y; if (!(a * b < 0) || Math.abs(a) < 0.15 || Math.abs(b) < 0.02) continue; if (i - last < 40) continue;
      let j = i; const s2 = a > 0 ? 1 : -1; for (let u = -8; u <= 8; u++) if (s2 * (p[i + u].y - p[j].y) > 0) j = i + u; last = i;
      const f = Math.round(0.17 * TPS), dA = Math.abs(p[j].y - p[Math.max(0, j - f)].y), dB = Math.abs(p[Math.min(p.length - 1, j + f)].y - p[j].y);
      poles.push({ x: p[j].x, y: p[j].y - s2 * q.pole, s: s2, sec: k, t: j / TPS, apex: p[j].y, big: Math.min(dA, dB) }); } }
  const okP = poles.filter(q => { if (P.gates.some(g => !g.with && Math.abs(g.x - q.x) < 48)) return false; const i = Math.round((q.x - x0) / STEP), ed = q.s > 0 ? lo[i] : hi[i]; let m = 1e9; for (const z of P.path) if (Math.abs(z.x - q.x) < 90) m = Math.min(m, Math.hypot(z.x - q.x, z.y - q.y)); q.clear = m; return q.s * (q.y - ed) > -14 && m > ROOM[q.sec].g * 0.82 && !pads.some(z => z.dir === q.s && q.x > z.x0 - 30 && q.x < z.x1 + 30); });
  // a pole stands clear of every such path too: further into its bend, or not at all
  for (let j = okP.length - 1; j >= 0; j--) { const q = okP[j], ed = i => q.s > 0 ? lo[i] : hi[i], i = Math.round((q.x - x0) / STEP), hit = () => near.some(z => Math.abs(z.x - q.x) < 24 && Math.abs(z.y - q.y) < 25); while (hit() && q.s * (q.y - ed(i)) > -14) q.y -= q.s * 3; if (hit()) okP.splice(j, 1); }
  const poleHaz = okP.map(q => O(1705, q.x, q.y, Object.assign({ 32: "0.2" }, HIDE)));
  return { x0, n, step: STEP, X, lo, hi, kLo, kHi, iLo, iHi, saws, extra, pads, poles: okP, poleHaz, G, secOf, at, xEnd };
}
const xAtBeat = b => beatT(b) * V;
function layout(seed) { const P = plan(seed), K1 = banks(P), objects = [...P.objs, ...K1.extra, ...K1.saws, ...K1.poleHaz]; return { P, K: K1, objects, header: P.header, events: P.events }; }
// quick checks of one layout, in process: does it clear, which presses can be left out, each press's window with the rest fixed (ms), and
// where an early / late release or press near a gate slips past it
function vet(L) { const w = GD.makeWorld(L.objects.concat(O(1, L.K.xEnd, 3000, HIDE)), L.header), run = ev => GD.run(w, ev), r = run(L.events), out = { clears: !!r.done, skips: [], wins: [], pass: [] }; if (!r.done) { out.died = r.path[r.path.length - 1]; return out; }
  const E = L.events, pairs = []; E.forEach((e, i) => { if (e.type === "press") pairs.push([i, E[i + 1] && E[i + 1].type === "release" ? i + 1 : -1]); });
  for (const [a, b] of pairs) { const q = run(E.filter((e, i) => i !== a && i !== b)); if (q.done) out.skips.push({ t: E[a].tick / TPS, sec: L.K.secOf(E[a].tick / TPS * V) }); }
  // the window: this press (a tap with its release; a hold's press and release each alone) moved until he dies within 1.2 s
  const lives = (ids, d) => { const ev = E.map((e, i) => ids.includes(i) ? { ...e, tick: e.tick + d } : e), T = E[ids[0]].tick; for (let i = 1; i < ev.length; i++) if (ev[i].tick <= ev[i - 1].tick) return false; const q = run(ev); return q.done || q.path.length > T + 1.2 * TPS; };
  const win = ids => { let a = 0, b = 0; while (a < 60 && lives(ids, -(a + 4))) a += 4; while (b < 60 && lives(ids, b + 4)) b += 4; return [a, b]; };
  for (const [a, b] of pairs) { const tap = b > 0 && E[b].tick - E[a].tick <= 14, list = tap ? [[a, b]] : b > 0 ? [[a], [b]] : [[a]]; for (const ids of list) { const [x, y] = win(ids); out.wins.push({ t: +(E[ids[0]].tick / TPS).toFixed(2), sec: L.K.secOf(E[ids[0]].tick / TPS * V), ms: Math.round((x + y) / TPS * 1000), early: x, late: y }); } }
  for (const g of L.P.gates) { const gt = g.x / V * TPS; E.forEach((e, i) => { if (e.tick > gt + 10 || e.tick < gt - 200) return; for (let d = -48; d <= 48; d += 8) { if (!d) continue; const ev = E.map((q, j) => j === i ? { ...q, tick: q.tick + d } : q); if (ev.some((q, j) => j && q.tick <= ev[j - 1].tick)) continue; const p = run(ev).path, k = Math.round(gt + 45); if (!p[k + 20] || p[k + 20].dead) continue; const q0 = r.path[k]; if (p[k].mode !== q0.mode || (p[k].grav !== q0.grav && q0.mode !== "ball" && q0.mode !== "swing")) { out.pass.push({ gate: g.kind, x: Math.round(g.x), d, y: Math.round(p[k - 45].y) }); } } }); }
  return out; }
module.exports = { vet, layout, banks, xAtBeat, STEP, plan, beatT, SEC, SONG, YC, V, TPS, ID, O, strip, HIDE };
if (require.main === module) {
  const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; }, path = require("path"), fs = require("fs");
  const { writeGdlvl } = require("./io.js"), out = arg("--out", path.join(__dirname, "..", "levels", "gdlm_121_night_slalom.gdlvl")), seed = +arg("--seed", 205), bare = process.argv.includes("--bare");
  const L = layout(seed); let lv = { header: L.header, objects: L.objects.concat(O(1, L.K.xEnd, 3000, HIDE)) };
  if (!bare) lv = require("./nightlook.js").dress(L, lv);
  const rec = GD.newRecord("GDLM 121 Night Slalom", "Made by evgiz0r. GitHub: evgiz0r GDWorkbench"); GD.setField(rec, "k45", "i", String(SONG.id));
  lv.header = /(^|,)kA13,/.test(lv.header) ? lv.header.replace(/(^|,)kA13,[-0-9.]+/, "$1kA13," + SONG.at) : lv.header + ",kA13," + SONG.at;
  writeGdlvl(out, rec, lv); fs.writeFileSync(out.replace(/\.gdlvl$/, ".planned.json"), JSON.stringify({ events: L.events }));
  const r = GD.run(GD.makeWorld(lv.objects, lv.header), L.events); console.log(path.basename(out) + ": seed " + seed + ", " + lv.objects.length + " objects, " + L.events.filter(e => e.type === "press").length + " presses, " + (r.done ? "clears" : "DIES at x " + Math.round(r.path[r.path.length - 1].x)));
}
