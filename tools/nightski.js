// node tools/nightski.js [--seed N (9)] [--bare] [--out levels/gdlm_121_night_slalom.gdlvl]
// GDLM 121, the night ski run (DEPTH3D.md "Night ski"): a skier seen from above, skis along the way he really moves, down one mountain
// at night. Round 4, redone from Evgeni's notes of 2026-12-23 ("way too small on the screen", "just back and forth in the ball ... land
// on things in the middle ... some orbs ... gravity portals", "the wave needs more space and more sliding ... variety", "swing slightly
// easier", "the deco is just the same across everything, zero flow ... no breaks for something interesting").
//
// One run, seven places, on the song's quiet part and its drop (Glorious Morning 2, 150 bpm; beat 0 = 191.52 s, the drop = beat 28):
//   summit  ball, half speed   calm: rails in the middle of the piste to land on, both sides; gravity gates, drops off a rail's end
//   air     cube               a kicker, then press and HOLD on the drop: he flies the gorge (dash orb), lands at full speed
//   forest  wave               open snow round big fir groves, then long slides on ice shelves, then giant slalom gates
//   ravine  ship               an avalanche behind him; long swoops round boulders
//   cave    ship               he dives into an ice cave: a gravity gate over and one back
//   park    ball               kickers (pads), blue and yellow orbs, rails, drops
//   village swing              big slow arcs, no gravity gates; then the finish
// THE RUN IS SKIED FIRST in the real physics on the beats, then the mountain is cut round the tracks. What he may touch is ICE (hidden
// blocks, drawn blue and thick); what kills is NET (hidden saws under a thick red line) or a solid thing with a red foot.
// tools/nightlook.js draws all of it. --bare = the layout alone.
"use strict";
if (require.main === module) require("./heavy.js").claim();
const { writeGdlvl, GD } = require("./io.js");
const TPS = 240, B = 30, V05 = 251.16, V1 = 311.58;
const SONG = { id: 554504, period: 0.39997, at: 188.33 };
const BAR0 = 191.52 - SONG.at;
const beatT = b => BAR0 + b * SONG.period, tickOf = b => Math.round(beatT(b) * TPS);
const SEC = { summit: 0, air: 24, forest: 34, ravine: 62, cave: 77, park: 92, village: 124, finish: 156 };   // in beats
const COAST = 2.8, FAST = 28;                     // seconds after the line; the beat the speed goes to 1x
const YC = 600;
const ID = { ball: 47, wave: 660, ship: 13, swing: 1933, cube: 12, up: 11, down: 10, slow: 200, fast: 201, yellow: 36, blue: 84, dash: 1704, pad: 35, big: 1332 };
const HIDE = { 135: "1" }, FREE = { 111: "1" }, QUIET = { 116: "1", 507: "1" };   // FREE: no band (PHYSICS.md "Night Slalom in GD")
const SAW = 1705, SAW_R = 32.3;
const O = (id, x, y, props = {}, o = {}) => Object.assign({ id, x: +x.toFixed(2), y: +y.toFixed(2), rot: 0, flipX: false, flipY: false, props: Object.assign({}, props) }, o);
const saw = (x, y, r) => O(SAW, x, y, Object.assign({ 32: (r / SAW_R).toFixed(3) }, HIDE));
const rng = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
const HALF = { ball: 15, cube: 15, ship: 15, swing: 15, wave: 5 };
const WIN = 0.13;                                 // seconds a click on ice may be early or late, as the ice's ends give it

// hidden blocks whose top (dir 1) / underside (dir -1) lies at y, from x0 to x1; D blocks too where a wave slides on it
function strip(x0, x1, y, dir, slide) {
  const out = [], n = Math.max(1, Math.ceil((x1 - x0) / B - 1e-6)), cy = y - dir * 15;
  for (let i = 0; i < n; i++) { const x = n === 1 ? (x0 + x1) / 2 : x0 + 15 + i * (x1 - x0 - B) / (n - 1); out.push(O(1, x, cy, HIDE)); if (slide) out.push(O(1755, x, cy, HIDE)); }
  if (slide) out.push(O(1755, x1 + 12, cy + dir * 8, HIDE));   // a wave sliding off a bare block edge dies (lib/physics.js "block edge")
  return out;
}

// what happens on the ice, by beat: c a click, d the ice ends and he drops on, g a gravity gate, k a kicker (pad), y / b an orb in the
// air (a press); then where he comes down: lo / hi = ice in the bank, mid = a rail out on the piste (a number: that many units off the middle)
const SUMMIT = [[3, "c", "mid"], [5, "d", "hi"], [7, "c", "mid"], [9, "c", "hi"], [11, "g", "mid"], [13, "d", "lo"], [15, "c", "mid"], [17, "c", "lo"], [19, "c", "hi"], [21, "c", "lo"]];
const PARK = [[94, "c", "hi"], [96, "c", "mid"], [98, "k"], [99, "b", "hi"], [101, "g", "mid"], [103, "c", "hi"], [104, "c", "lo"], [106, "k"], [107, "y", "mid"], [109, "c", "hi"], [110, "c", "mid"], [111, "d", "lo"], [113, "c", "mid"],
  [115, "c", "lo"], [116, "k"], [117, "b", "hi"], [119, "c", "mid"], [121, "c", "hi"], [122, "c", "lo"]];
// the wave: [until beat, up / down / slide]
const FOREST = [[36, "s"], [37.5, "u"], [39, "d"], [40.5, "u"], [41.5, "d"], [42.5, "u"], [44, "d"], [46, "s"], [47, "u"], [49, "s"], [50, "d"], [52, "s"], [53, "u"], [54.5, "s"], [55.5, "d"], [56, "u"], [57, "d"], [58, "u"], [58.5, "d"], [59.5, "u"], [60.5, "d"], [62, "s"]];

function plan(seed = 1) {
  const R = rng(seed * 7919 + 17), objs = [], events = [], pads = [], gates = [], orbs = [], kicks = [], pockets = [], P = [];
  const HEAD = GD.DEFAULT_HEADER.replace(/(^|,)kA4,\d+/, "$1kA4,1"), SPAWN = 9990;
  const header = /(^|,)kA36,/.test(HEAD) ? HEAD.replace(/(^|,)kA36,\d+/, "$1kA36," + SPAWN) : HEAD + ",kA36," + SPAWN;
  const Y0 = YC - 95, FAR = O(1, 24000, 4000, HIDE);
  objs.push(O(3801, 15, Y0, { 57: String(SPAWN), 135: "1", 155: "1" }));
  let w, s, held = false, speed = V05;
  const remake = () => { w = GD.makeWorld(objs.concat(FAR), header); };
  const put = (...o) => { objs.push(...o); remake(); };
  const copy = q => ({ ...q, used: (q.used || []).slice() });
  const die = m => { const e = new Error("nightski: " + m + " at beat " + ((s.tick / TPS - BAR0) / SONG.period).toFixed(2)); e.plan = true; throw e; };
  const go = h => { const press = h && !held; if (press) events.push({ tick: s.tick, type: "press" }); if (!h && held) events.push({ tick: s.tick, type: "release" }); held = h; GD.step(w, s, { press, held: h }); P.push({ x: s.x, y: s.y, mode: s.mode, grav: s.grav }); };
  const upTo = (T, h = false) => { while (s.tick < T && !s.dead) go(h); if (s.dead) die("dies (" + s.why + ")"); };
  const xAt = b => s.x + (beatT(b) - s.tick / TPS) * speed;             // where he will be at beat b, at today's speed
  const ice = (x0, x1, y, dir, o = {}) => { const p = Object.assign({ x0, x1, y, dir }, o); pads.push(p); put(...strip(x0, x1, y, dir, o.slide)); return p; };
  const tap = () => { for (let k = 0; k < 12; k++) go(true); go(false); };
  // a mode gate: the whole lane, so no early or late press slips past it
  const gate = (kind, x, y, o = {}) => { const mode = HALF[kind] && kind !== "cube", tall = kind === "up" || kind === "down" ? (o.tall ? [-75, 0, 75] : [0]) : [-90, 0, 90]; put(...tall.map(d => O(ID[kind], x, y + d, Object.assign({}, mode ? FREE : {}, QUIET)))); gates.push(Object.assign({ kind, x, y }, o)); };
  const enter = kind => { let k = 0; while (s.mode !== kind && k++ < 90) go(held); if (s.mode !== kind) { if (process.env.NDBG) console.log("at", s.x, s.y, s.mode, "used", s.used, "gates", gates.slice(-2), "on", on); die("no " + kind); } };

  // the run-in, on ice at the height he spawns
  remake(); s = GD.startState(w); s.used = []; P.push({ x: s.x, y: s.y, mode: s.mode, grav: s.grav });
  let on = ice(-60, xAt(0) + 40, Y0 - 15, 1);

  // ---- the two ball parts
  const BAND = { lo: YC - 110, hi: YC + 110 };
  const ball = (script, bEnd, mid0) => {
    const grow = x1 => { put(...strip(on.x1 - 30, x1, on.y, on.dir)); on.x1 = x1; };
    script.forEach(([b, what, where], i) => {
      const T = tickOf(b), nx = script[i + 1], tNext = nx ? beatT(nx[0]) : beatT(bEnd), reach = what === "c" ? xAt(b) + WIN * speed : what === "d" ? xAt(b) - 10 : what === "g" ? xAt(b) + 40 : what === "k" ? xAt(b) + 34 : 0;
      if (reach && reach > on.x1) grow(reach);
      const g0 = s.grav;
      if (what === "g") { gate(g0 === 1 ? "up" : "down", xAt(b) + 30, s.y + g0 * 14); upTo(T); let k = 0; while (s.grav === g0 && k++ < 60) go(false); if (s.grav === g0) die("no flip"); }
      else if (what === "k") { const x = xAt(b); put(O(ID.big, x, on.y + on.dir * 2, QUIET, on.dir < 0 ? { flipY: true } : {})); kicks.push({ x, y: on.y, dir: on.dir }); upTo(T - 8); let k = 0; while (s.grounded && k++ < 60) go(false); if (s.grounded) die("no kick"); }
      else if (what === "y" || what === "b") { const q = copy(s); let n = 0; while (q.tick < T && !q.dead && n++ < 400) GD.step(w, q, { press: false, held: false }); if (q.dead || q.grounded) die("no air at the orb"); put(O(what === "y" ? ID.yellow : ID.blue, q.x + 6, q.y, QUIET)); orbs.push({ x: q.x + 6, y: q.y, kind: what }); upTo(T); const v = s.vy; tap(); if (what === "b" ? s.grav === g0 : s.vy * g0 <= v * g0) die("the orb does nothing"); }
      else { upTo(T); if (what === "c") { tap(); if (s.grav === g0) die("no flip"); } else { let k = 0; while (s.grounded && k++ < 60) go(false); if (s.grounded) die("no drop"); } }
      if (!where) return;
      // where he comes down: the spot on this flight nearest the height asked, in time for the next thing
      const dir = s.grav, half = 15, want = where === "lo" ? BAND.lo : where === "hi" ? BAND.hi : where === "mid" ? YC + mid0 - dir * -15 : YC + where;
      const t0 = beatT(b), room = tNext - t0, q = copy(s), fly = []; let best = null, air = 0;
      while (q.tick / TPS < tNext - Math.min(0.2, room * 0.3) && !q.dead && air++ < 400) { const y0 = q.y; GD.step(w, q, { press: false, held: false }); fly.push([q.x, q.y]); if ((q.y - y0) * dir > -0.2) continue; const y = q.y - dir * half, c = Math.abs(y - want); if (q.tick / TPS > t0 + 0.12 && (!best || c < best.c)) best = { c, y, x: q.x, tick: q.tick, dir }; }
      if (!best) die("nowhere to land after beat " + b);
      const y = Math.round(best.y), rail = where !== "lo" && where !== "hi";
      let x0 = best.x - WIN * speed - 6; for (const [x, y1] of fly) if (x < best.x - 30 && (y1 - dir * half - y) * dir < 4) x0 = Math.max(x0, x + 26);   // never in the way of his own rise
      on = ice(Math.min(x0, best.x - 24), Math.max(best.x + 40, best.x + 0.1 * speed), y, dir, { rail, t: best.tick / TPS });
      while (s.tick < best.tick + 6 && !s.dead) go(false); if (s.dead || !s.grounded) die("missed the ice after beat " + b + " " + (s.why || ""));
    });
    grow(xAt(bEnd) + 30);
  };
  upTo(tickOf(0) - 20); gate("ball", xAt(0), YC - 40); enter("ball"); ball(SUMMIT, SEC.air, 0);

  // ---- the gorge: a kicker, then press on the drop and hold
  { upTo(tickOf(SEC.air) - 60); if (s.grav !== 1) die("the ball leaves upside down"); const xg = xAt(SEC.air), xk = xAt(FAST) - 0.27 * speed; put(...strip(on.x1 - 30, xk + 20, on.y, 1)); on.x1 = xk + 20; gate("cube", xg, YC - 20); enter("cube");
    put(O(ID.pad, xk, on.y + 2, QUIET)); kicks.push({ x: xk, y: on.y, dir: 1, big: true });
    const T = tickOf(FAST), q = copy(s); while (q.tick < T && !q.dead) GD.step(w, q, { press: false, held: false }); if (q.grounded) die("the kicker does not throw him");
    put(O(ID.dash, q.x + 8, q.y, QUIET)); orbs.push({ x: q.x + 8, y: q.y, kind: "dash" }); put(...[-60, 0, 60].map(d => O(ID.fast, q.x + 78, q.y + d, QUIET))); gates.push({ kind: "fast", x: q.x + 78, y: q.y, quiet: true });
    upTo(T); while (s.tick < T + 60) go(true); if (!s.dashing) die("no dash"); speed = V1;
    const y = Math.round(s.y - 42), xl = xAt(FAST + 3.2); on = ice(xl, xAt(SEC.forest) + 30, y, 1, { landing: true }); upTo(tickOf(FAST + 4), true); go(false); }
  const XJ = [orbs[orbs.length - 1].x, on.x0];

  // ---- the wave
  { const xg = xAt(SEC.forest); upTo(tickOf(SEC.forest) - 30); if (!s.grounded) die("not down yet"); on.x1 = xg - 14; put(...strip(xg - 80, xAt(36) + 20, on.y, 1, true)); pads.push({ x0: xg - 14, x1: xAt(36) + WIN * speed, y: on.y, dir: 1, slide: true }); put(...strip(xAt(36), xAt(36) + WIN * speed, on.y, 1, true));
    gate("wave", xg, YC - 20); enter("wave"); let prev = null, from = SEC.forest, up = false;
    FOREST.forEach(([b, what], i) => { const T = tickOf(b), nx = FOREST[i + 1];
      if (what !== "s") up = what === "u"; const x0 = s.x, y0 = s.y;
      if (nx && nx[1] === "s" && what !== "s") { // the ice he comes to: it waits from a little before to a click's window past the end of the slide
        const q = copy(s); let h = held; while (q.tick < T && !q.dead) { GD.step(w, q, { press: up && !h, held: up }); h = up; } const dir = up ? -1 : 1, y = Math.round(q.y - dir * 3), late = i + 2 < FOREST.length ? WIN * speed : 40;
        ice(q.x - WIN * speed - 12, xAt(nx[0]) + late, y, dir, { slide: true, last: i + 2 >= FOREST.length }); }
      while (s.tick < T && !s.dead) go(up); if (s.dead) die("the wave dies (" + s.why + ")");
      if (what !== "s") pockets.push({ x0, y0, x1: s.x, y1: s.y, b0: from, b1: b }); prev = what; from = b; }); void prev; }

  // ---- ship and swing: a beam search over inputs on the half beats; score = big smooth sweeps, few inputs, no two the same in a row
  const search = (kind, b1, o) => { const HB = 0.5, b0 = Math.ceil(((s.tick / TPS - BAR0) / SONG.period) / HB + 0.15) * HB; let beam = [{ s: copy(s), h: held, sc: 0, ev: [], since: o.since || 0, dir: 0, ext: s.y, runs: [], tap: 0 }];
    const sim = (n, Tt) => { while (n.s.tick < Tt) { const y0 = n.s.y; GD.step(w, n.s, { press: n.pr, held: n.h || n.tap > 0 }); n.pr = false; if (n.tap > 0) n.tap--; if (n.s.dead || Math.abs(n.s.y - o.mid) > o.amp) return false;
        const v = n.s.y - y0, d = Math.abs(v) < 0.2 ? 0 : Math.sign(v); if (d && d !== n.dir) { if (n.dir) { const rise = Math.abs(n.s.y - n.ext); n.sc += Math.min(rise, o.leg) / o.leg * 1.4 - (rise < o.leg * 0.45 ? 1.2 : 0); } n.ext = n.s.y; n.dir = d; }
        if (Math.abs(v) < 0.25) n.sc -= 0.006; if (Math.abs(v) > o.vmax) n.sc -= 0.03; } return true; };
    for (let b = b0; b <= b1 + 1e-6; b += HB) { const last = b >= b1 - 1e-6, Tt = tickOf(b) - (last ? o.early || 0 : 0), nx = [];
      for (const n0 of beam) { const n = { ...n0, s: copy(n0.s) }; if (!sim(n, Tt)) continue;
        if (last) { n.sc -= Math.abs(n.s.y - (o.endY ?? o.mid)) / 60 * 3 + Math.max(0, Math.abs(n.s.vy || 0) - 1.5) * (o.endV ?? 0.5); nx.push(n); continue; }
        n.since += HB; nx.push(n); const onBeat = Math.abs(b - Math.round(b)) < 1e-6; if (n.since < o.gap - 1e-6 || b > b1 - (o.quietEnd || 0) + 1e-6 || (!onBeat && o.onBeat)) continue;
        const m = { ...n, s: copy(n.s), ev: n.ev.concat(n.s.tick), since: 0, runs: n.runs.concat(n.since) }; m.sc += (onBeat ? 0.12 : -0.12) - (n.runs[n.runs.length - 1] === n.since ? 0.3 : 0) - (n.runs.length > 2 && n.runs[n.runs.length - 2] === n.since && n.runs[n.runs.length - 3] === n.runs[n.runs.length - 1] ? 1.1 : 0) + R() * 0.7 - (n.since > 4 ? 0.4 : 0) - (o.tapCost || 0);
        if (kind === "swing") { m.pr = true; m.tap = 12; } else { m.h = !n.h; m.pr = m.h; } nx.push(m); }
      nx.sort((a, c) => c.sc - a.sc); const seen = new Set(); beam = []; for (const n of nx) { const key = [Math.round(n.s.y / 6), Math.round((n.s.vy || 0) * 2), n.h, n.s.grav, n.since, n.runs[n.runs.length - 1]].join(); if (seen.has(key)) continue; seen.add(key); beam.push(n); if (beam.length >= 1200) break; }
      if (!beam.length) die(kind + " search ran dry at " + b + " y " + Math.round(s.y - o.mid) + " vy " + (s.vy || 0).toFixed(1)); }
    const top = beam[0], Te = tickOf(b1) - (o.early || 0);
    const set = new Set(top.ev); let h = held, k = 0; while (s.tick < Te) { if (set.has(s.tick)) { if (kind === "swing") k = 13; else h = !h; } if (kind === "swing") { h = k > 0; k--; } go(h); if (s.dead) die(kind + " dies"); }
    return top.sc; };
  // ---- the ship: the ravine, then the cave (a gate over, a gate back)
  let score = 0; const flipAt = b => { const g0 = s.grav; gate(g0 === 1 ? "up" : "down", xAt(b), s.y + (s.vy || 0) * 7, { tall: true }); let q = 0; while (s.grav === g0 && q++ < 60) go(held); if (s.grav === g0) die("no gravity flip"); };
  { const last = pads[pads.length - 1], xg = xAt(SEC.ravine), xe = xg - 32; upTo(tickOf(SEC.ravine) - 60);
    // the slide's ice stops a ship's half width before the gate: he drops off its lip, turns into the ship, and glides on ice a little lower
    for (let i = objs.length - 1; i >= 0; i--) { const o = objs[i]; if ((o.id === 1 || o.id === 1755) && o.x > xe - 15 && Math.abs(o.y - (last.y - 15)) < 9) objs.splice(i, 1); } last.x1 = xe; put(...strip(xe - 60, xe, last.y, 1, true));
    { put(O(ID.ship, xg, last.y + 60, FREE), O(ID.ship, xg, last.y - 30, FREE)); const q = copy(s); let k = 0; while (q.mode !== "ship" && k++ < 200 && !q.dead) GD.step(w, q, { press: false, held: false }); objs.length -= 2; if (q.mode !== "ship") die("no ship at the ravine"); ice(q.x - 20, xAt(SEC.ravine + 1.6), Math.round(q.y - 17), 1); }
    gate("ship", xg, last.y + 60); enter("ship"); const mid = last.y + 97, F = { mid, amp: 125, leg: 130, vmax: 4, gap: 1, early: 30 };
    score += search("ship", SEC.cave + 2, { ...F, endV: 1.2, quietEnd: 1 }); flipAt(SEC.cave + 2); score += search("ship", SEC.cave + 9, { ...F, endV: 1.2, since: 0.5, quietEnd: 1 }); flipAt(SEC.cave + 9); score += search("ship", SEC.park - 2, { ...F, since: 0.5, early: 0, endY: mid + 20, endV: 0.6, quietEnd: 1 });
    // out of the cave on ice: he lets go, comes down on a long shelf and glides to the gate (three beats of coasting with no floor left 80 ms)
    { const q = copy(s), pts = []; while (q.tick < tickOf(SEC.park - 0.7) && !q.dead) { GD.step(w, q, { press: false, held: false }); pts.push([q.x, q.y]); } if (q.dead) die("no way out of the cave"); const y = Math.round(q.y - 15), from = pts.find(e => e[1] < y + 15 + 58) || pts[0]; if (pts[0][1] < y + 40) die("the ship leaves the cave too flat");
      ice(from[0], xAt(SEC.park) - 6, y, 1); go(false); upTo(tickOf(SEC.park) - 30); if (!s.grounded && Math.abs(s.y - y - 15) > 2) die("the ship misses the shelf"); } }
  // ---- the park
  { gate("ball", xAt(SEC.park), s.y + 50); enter("ball"); const q = copy(s); if (s.grav !== 1) die("park upside down"); BAND.lo = Math.round(s.y - 95); BAND.hi = BAND.lo + 220; let n = 0; while (q.y - 15 > BAND.lo && n++ < 300 && !q.dead) GD.step(w, q, { press: false, held: false });
    on = ice(Math.min(q.x - WIN * speed, s.x + 30), q.x + 60, BAND.lo, 1); held && go(false); upTo(q.tick + 6); if (!s.grounded) die("no ice in the park"); ball(PARK.map(e => e), SEC.village, BAND.lo + 110 - YC); }
  // ---- the swing
  { upTo(tickOf(SEC.village) - 40); put(...strip(on.x1 - 30, xAt(SEC.village + 1), on.y, on.dir)); on.x1 = xAt(SEC.village + 1); if (s.grav !== 1) die("the ball must leave on the lower ice"); gate("swing", xAt(SEC.village), s.y + 70); enter("swing"); const mid = s.y + 105;
    score += search("swing", SEC.finish, { mid, amp: 135, leg: 150, vmax: 4.5, gap: 1, early: 30, tapCost: 0.35, since: 0.5, endV: 0.1, quietEnd: 1, endY: mid }); }
  // ---- the finish: a cube again, nothing left to press, gliding out
  { const xe = xAt(SEC.finish), y = s.y; gate("cube", xe, y, { finish: true }); gate("down", xe, y, { with: true, tall: true, finish: true }); const fy = Math.round(y - 60); ice(xe - 40, xe + (COAST + 0.1) * speed, fy, 1, { hidden: true }); upTo(tickOf(SEC.finish) + Math.round(COAST * TPS)); }
  { const r = GD.run(GD.makeWorld(objs.concat(FAR), header), events), q = r.path[r.path.length - 1]; if (!r.done && r.path.length < P.length - 2) die("the finished run does not replay (x " + Math.round(q.x) + ", " + r.why + ")"); }
  return { objs, header, events, path: P, pads, gates, orbs, kicks, pockets, gorge: XJ, seed, score, FAR };
}

// ---- the mountain round the tracks: the lower and upper bank as curves over x (every STEP units), what each bit of them is (net = kills,
// ice = he may ride it), and the solid things out on the snow (groves, boulders, pillars, slalom poles ...) in the pockets of his turns.
// by place: r = how far each way the bank looks at the tracks (big = wide open and straight, small = it hugs every bend), g = room from
// the tracks to the net, obj = what stands in the pockets, og = room from the tracks to it, max / min = its radius
const STEP = 12, SAW_K = 16, LIP = 2;
const SLACK = 26, SLACK_R = 32;                   // every ship / swing input alone may be this many ticks early or late and still have room for a second
const PLACE = {
  open: { from: 34, to: 44, r: 330, g: 74, obj: "grove", og: 70, max: 80, min: 26 },
  shelf: { from: 44, to: 54.5, r: 70, g: 80, obj: "grove", og: 72, max: 56, min: 24 },
  slalom: { from: 54.5, to: 62, r: 40, g: 84, obj: "pole", og: 66, max: 11, min: 11 },
  ravine: { from: 62, to: 77, r: 120, g: 84, obj: "boulder", og: 86, max: 44, min: 14 },
  cave: { from: 77, to: 92, r: 30, g: 98, obj: "pillar", og: 98, max: 22, min: 10 },
  village: { from: 124, to: 156, r: 100, g: 84, obj: "yard", og: 90, max: 40, min: 14 },
};
const placeAt = b => { for (const k in PLACE) if (b >= PLACE[k].from && b < PLACE[k].to) return k; return b < SEC.air ? "summit" : b < SEC.forest ? "air" : b < SEC.village ? "park" : "finish"; };
function course(P) {
  const p = P.path, xs = p.map(q => q.x), xEnd = xs[xs.length - 1], x0 = -420, n = Math.ceil((xEnd - x0) / STEP) + 1, X = i => x0 + i * STEP;
  const at = x => { let a = 0, b = xs.length - 1; while (a < b) { const m = (a + b) >> 1; if (xs[m] >= x) b = m; else a = m + 1; } return p[a]; }, tickAt = x => { let a = 0, b = xs.length - 1; while (a < b) { const m = (a + b) >> 1; if (xs[m] >= x) b = m; else a = m + 1; } return a; };
  const beatOf = x => x <= 0 ? -8 : (tickAt(x) / TPS - BAR0) / SONG.period, xBeat = b => xs[Math.max(0, Math.min(xs.length - 1, tickOf(b)))], G = {}; for (const k in SEC) G[k] = xBeat(SEC[k]);
  const world = extra => GD.makeWorld(P.objs.concat(extra || [], P.FAR), P.header);
  // where he may be when one input is early or late
  const near = []; { const w = world(), E = P.events; E.forEach((e, i) => { const x = xs[Math.min(xs.length - 1, e.tick)]; if (x < G.ravine || (x > G.park && x < G.village) || x > G.finish) return; const tapOf = E[i + 1] && e.type === "press" && E[i + 1].tick - e.tick <= 14; if (e.type === "release" && E[i - 1] && e.tick - E[i - 1].tick <= 14) return;
      for (const d of [-SLACK, SLACK]) { const ev = E.map((q, j) => j === i || (tapOf && j === i + 1) ? { ...q, tick: q.tick + d } : q); if (ev.some((q, j) => j && q.tick <= ev[j - 1].tick)) continue; GD.run(w, ev).path.slice(e.tick - SLACK, e.tick + 300).forEach((q, k) => { if (k % 4 === 0 && Math.abs(q.y - at(q.x).y) < 150) near.push({ x: q.x, y: q.y }); }); } }); }
  const pads = P.pads.filter(q => !q.hidden).map(q => Object.assign({}, q)), extra = [];
  // ice over (and under) each mode gate: letting go or holding there is safe for more than half a second
  const guard = (b0, b1, dir, y, slide) => { const a = xBeat(b0), z = xBeat(b1); extra.push(...strip(a, z, y, dir, slide)); pads.push({ x0: a, x1: z, y, dir, slide }); };
  const span = (b0, b1) => { let lo = 1e9, hi = -1e9; for (let t = tickOf(b0); t <= tickOf(b1); t += 4) { lo = Math.min(lo, p[t].y); hi = Math.max(hi, p[t].y); } return [lo, hi]; };
  guard(-0.4, 2.6, -1, Math.round(span(0, 2)[1] + 150)); guard(34.1, 36.4, -1, Math.round(span(34, 36)[1] + 150), true); guard(61.9, 63.9, -1, Math.round(span(62, 64)[1] + 88)); guard(91.6, 94, -1, Math.round(span(92, 94)[1] + 100)); guard(123.6, 125.4, -1, Math.round(span(123.6, 125.6)[1] + 78));
  const lo = new Float64Array(n), hi = new Float64Array(n), kLo = new Uint8Array(n), kHi = new Uint8Array(n), iLo = new Uint8Array(n), iHi = new Uint8Array(n), plc = Array.from({ length: n }, (_, i) => placeAt(beatOf(X(i))));
  const bank = pads.filter(q => !q.rail), side = d => bank.filter(q => q.dir === d).sort((a, b) => a.x0 - b.x0), L = side(1), U = side(-1), sm = t => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
  const between = (A, x, d0) => { let a = null, b = null; for (const q of A) { if (q.x0 <= x) a = q; if (q.x0 > x && !b) b = q; } if (a && x <= a.x1) return a.y; if (!a) return b ? b.y : d0; if (!b) return a.y; return a.y + (b.y - a.y) * sm((x - a.x1) / (b.x0 - a.x1)); };
  const gx = P.gorge;
  for (let i = 0; i < n; i++) { const x = X(i), k = plc[i], q = PLACE[k];
    if (k === "summit" || k === "park" || k === "air") { const A = k === "park" ? [G.park - 60, G.village + 60] : [-1e9, G.forest + 60], W = (S) => S.filter(z => z.x0 < A[1] && z.x1 > A[0]); lo[i] = between(W(L), x, YC - 110); hi[i] = between(W(U), x, YC + 110); if (x > G.air - 60 && k === "air") hi[i] = at(x).y + 120; }
    else if (k === "finish") { lo[i] = p[p.length - 1].y - 95; hi[i] = p[p.length - 1].y + 120; }
    else { let mn = 1e9, mx = -1e9; for (let u = -q.r; u <= q.r; u += 6) { const b = beatOf(x + u); if (b < q.from - 0.3 || b > q.to + 0.3) continue; const y = at(x + u).y; mn = Math.min(mn, y); mx = Math.max(mx, y); } lo[i] = mn - q.g; hi[i] = mx + q.g; }
    kLo[i] = kHi[i] = beatOf(x) < 0.3 || x > G.finish - 20 || k === "air" ? 0 : 1; }
  const W = [1, 4, 6, 4, 1], blur = (A, k = 4) => { for (let pass = 0; pass < k; pass++) { const c = A.slice(); for (let i = 0; i < n; i++) { let v = 0, w = 0; for (let j = -2; j <= 2; j++) { const q = i + j; if (q < 0 || q >= n) continue; v += c[q] * W[j + 2]; w += W[j + 2]; } A[i] = v / w; } } };
  blur(lo, 14); blur(hi, 14);
  // never closer to the tracks, or to where an early or late input takes him, than the place asks
  const push = pass => { const tL = lo.slice(), tH = hi.slice(), take = (x, y, R) => { for (let i = Math.max(0, Math.ceil((x - R - x0) / STEP)); i <= Math.min(n - 1, Math.floor((x + R - x0) / STEP)); i++) { if (!PLACE[plc[i]]) continue; const h = Math.sqrt(R * R - (X(i) - x) ** 2); tL[i] = Math.min(tL[i], y - h); tH[i] = Math.max(tH[i], y + h); } };
    for (let t = 0; t < p.length; t += 6) { const q = PLACE[placeAt(beatOf(p[t].x))]; if (q) take(p[t].x, p[t].y, q.g - 6); } for (const q of near) take(q.x, q.y, SLACK_R);
    let worst = 0; for (const [A, T, d] of [[lo, tL, 1], [hi, tH, -1]]) { const miss = A.map((y, i) => Math.max(0, d * (y - T[i]))); worst = Math.max(worst, ...miss); const wide = miss.map((_, i) => Math.max(...miss.subarray(Math.max(0, i - 3), i + 4))); blur(wide, 3); for (let i = 0; i < n; i++) A[i] -= d * wide[i]; } void pass; return worst; };
  for (let k = 0; k < 14 && push(k) > 1; k++);
  // the ice exactly, the bank easing into it over 60 units
  const lay = (A, K, I, S, d) => { const base = A.slice(); for (const q of S) for (let i = 0; i < n; i++) { const x = X(i); if (x >= q.x0 - 1 && x <= q.x1 + 1) { A[i] = q.y; K[i] = 0; I[i] = 1; } }
    for (const q of S) for (let i = 0; i < n; i++) { if (I[i]) continue; const x = X(i), e = x < q.x0 ? q.x0 - x : x - q.x1; if (e > 0 && e < 60) { const y = base[i] + (q.y - base[i]) * (1 - sm(e / 60)); A[i] = d > 0 ? Math.min(y, Math.max(base[i], q.y)) : Math.max(y, Math.min(base[i], q.y)); } } };
  lay(lo, kLo, iLo, L, 1); lay(hi, kHi, iHi, U, -1);
  // the net's hidden saws, their rims a hair proud of the drawn line; none over the ice
  const saws = [], norm = (A, i) => { const a = Math.atan2(A[Math.min(n - 1, i + 1)] - A[Math.max(0, i - 1)], 2 * STEP); return [-Math.sin(a), Math.cos(a)]; };
  for (const [A, K2, d] of [[lo, kLo, 1], [hi, kHi, -1]]) for (let i = 0; i < n; i++) if (K2[i]) { const [nx, ny] = norm(A, i), x = X(i) - d * nx * (SAW_K - LIP), y = A[i] - d * ny * (SAW_K - LIP);
    if (bank.some(q => q.dir === d && x + SAW_K > q.x0 + 2 && x - SAW_K < q.x1 - 2 && Math.abs(q.y - A[i]) < 60)) continue; saws.push(saw(x, y, SAW_K)); }
  // under the gorge: a fall ends there
  for (let x = gx[0] - 40; x < gx[1] + 10; x += 40) saws.push(saw(x, at(gx[0]).y - 190, 24));
  // the pockets: the inside of every turn of the wave, ship and swing
  const things = [], taken = []; { const turns = []; for (let i = 8; i < p.length - 8; i++) { const a = p[i].y - p[i - 8].y, b = p[i + 8].y - p[i].y; if (a * b < 0 && Math.abs(a) > 0.1 && Math.abs(b) > 0.02 && (!turns.length || i - turns[turns.length - 1].i > 30)) { let j = i; const s2 = a > 0 ? 1 : -1; for (let u = -8; u <= 8; u++) if (s2 * (p[i + u].y - p[j].y) > 0) j = i + u; turns.push({ i: j, s: s2 }); } }
    const distTo = (x, y) => { let m = 1e9; for (let t = Math.max(0, tickAt(x - 260)); t < Math.min(p.length, tickAt(x + 260)); t += 3) m = Math.min(m, Math.hypot(p[t].x - x, p[t].y - y)); return m; }, nearTo = (x, y) => { let m = 1e9; for (const q of near) if (Math.abs(q.x - x) < 200) m = Math.min(m, Math.hypot(q.x - x, q.y - y)); return m; };
    for (const T of turns) { const x = p[T.i].x, k = plc[Math.max(0, Math.min(n - 1, Math.round((x - x0) / STEP)))], q = PLACE[k]; if (!q) continue; if (P.gates.some(g => !g.with && Math.abs(g.x - x) < 70)) continue;
      let best = null; for (let d = q.og + q.min; d < 230; d += 4) { const y = p[T.i].y - T.s * d, r = Math.min(q.max, distTo(x, y) - q.og, nearTo(x, y) - SLACK_R + 6, ...taken.map(z => Math.hypot(z.x - x, z.y - y) - z.r - 40)); const i = Math.round((x - x0) / STEP), inside = y > lo[i] - r * 0.4 && y < hi[i] + r * 0.4; if (inside && r >= q.min && (!best || r > best.r + 1.5)) best = { x, y, r }; if (k === "slalom" && best) break; }
      if (best) { const z = Object.assign(best, { kind: q.obj, s: T.s, place: k, b: beatOf(x) }); things.push(z); taken.push(z); } } }
  const islandHaz = things.map(q => saw(q.x, q.y, q.r));
  return { x0, n, step: STEP, X, lo, hi, kLo, kHi, iLo, iHi, saws, extra, pads, things, islandHaz, G, at, plc, placeAt, beatOf, xBeat, xEnd, near };
}
function layout(seed) { const P = plan(seed), K = course(P); return { P, K, objects: [...P.objs, ...K.extra, ...K.saws, ...K.islandHaz], header: P.header, events: P.events, FAR: O(1, K.xEnd, 4000, HIDE) }; }

// quick checks of one layout, in process: does it clear, which presses can be left out, and each press's window (ms) with the rest as planned
function vet(L) {
  const w = GD.makeWorld(L.objects.concat(L.FAR), L.header), run = ev => GD.run(w, ev), r = run(L.events), out = { clears: !!r.done, skips: [], wins: [], idle: null }; if (!r.done) { out.died = r.path[r.path.length - 1]; return out; }
  const E = L.events, beat = t => +((t / TPS - BAR0) / SONG.period).toFixed(1), pairs = []; E.forEach((e, i) => { if (e.type === "press") pairs.push([i, E[i + 1] && E[i + 1].type === "release" ? i + 1 : -1]); });
  for (const [a, b] of pairs) if (run(E.filter((e, i) => i !== a && i !== b)).done) out.skips.push(beat(E[a].tick));
  const lives = (ids, d) => { const ev = E.map((e, i) => ids.includes(i) ? { ...e, tick: e.tick + d } : e), T = E[ids[0]].tick; for (let i = 1; i < ev.length; i++) if (ev[i].tick <= ev[i - 1].tick) return false; const q = run(ev); return q.done || q.path.length > T + 1.2 * TPS; };
  for (const [a, b] of pairs) { const tap = b > 0 && E[b].tick - E[a].tick <= 14; for (const ids of tap ? [[a, b]] : b > 0 ? [[a], [b]] : [[a]]) { let x = 0, y = 0; while (x < 60 && lives(ids, -(x + 4))) x += 4; while (y < 60 && lives(ids, y + 4)) y += 4; const t = E[ids[0]].tick; out.wins.push({ b: beat(t), place: placeAt(beat(t)), ms: Math.round((x + y) / TPS * 1000), early: Math.round(x / 0.24), late: Math.round(y / 0.24) }); } }
  return out;
}
module.exports = { vet, layout, course, plan, strip, beatT, tickOf, placeAt, PLACE, STEP, SEC, SONG, BAR0, YC, TPS, ID, O, saw, SAW, SAW_R, HIDE, COAST, FAST, V1, V05, HALF, WIN };
if (require.main === module) {
  if (process.argv.includes("--search")) { const i = process.argv.indexOf("--search"), a = +process.argv[i + 1], z = +process.argv[i + 2]; for (let q = a; q <= z; q++) { try { const L = layout(q), v = vet(L); if (!v.clears) { console.log(q, "dies", Math.round(v.died.x)); continue; } const m = v.wins.map(e => e.ms).sort((x, y) => x - y); console.log(q, "min", m[0], m[1], m[2], "10%", m[Math.floor(m.length / 10)], "score", L.P.score.toFixed(1), "skips", v.skips.join(" "), "things", L.K.things.length, "presses", L.events.filter(e => e.type === "press").length, "tight", v.wins.filter(e => e.ms < 160).map(e => e.b + e.place[0]).join(" ")); } catch (e) { if (!e.plan) throw e; console.log(q, e.message); } } process.exit(0); }
  const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; }, path = require("path"), fs = require("fs");
  const out = arg("--out", path.join(__dirname, "..", "levels", "gdlm_121_night_slalom.gdlvl")), seed = +arg("--seed", 9), L = layout(seed);
  if (process.argv.includes("--vet")) { const v = vet(L); console.log(v.clears ? "clears" : "DIES at x " + Math.round(v.died.x) + " y " + Math.round(v.died.y), "skips at beats", v.skips.join(" ") || "none"); for (const q of v.wins) console.log("  beat " + q.b + " " + q.place + " " + q.ms + " ms (-" + q.early + " / +" + q.late + ")"); process.exit(v.clears ? 0 : 1); }
  let lv = { header: L.header, objects: L.objects.concat(L.FAR) }; if (!process.argv.includes("--bare")) lv = require("./nightlook.js").dress(L, lv);
  const rec = GD.newRecord("GDLM 121 Night Slalom", "Made by evgiz0r. GitHub: evgiz0r GDWorkbench"); GD.setField(rec, "k45", "i", String(SONG.id));
  lv.header = /(^|,)kA13,/.test(lv.header) ? lv.header.replace(/(^|,)kA13,[-0-9.]+/, "$1kA13," + SONG.at) : lv.header + ",kA13," + SONG.at;
  writeGdlvl(out, rec, lv); fs.writeFileSync(out.replace(/\.gdlvl$/, ".planned.json"), JSON.stringify({ events: L.events }));
  const r = GD.run(GD.makeWorld(lv.objects, lv.header), L.events); console.log(path.basename(out) + ": seed " + seed + ", " + lv.objects.length + " objects, " + L.events.filter(e => e.type === "press").length + " presses, " + (r.done ? "clears" : "DIES at x " + Math.round(r.path[r.path.length - 1].x)));
}
