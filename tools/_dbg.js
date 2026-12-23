// node tools/nightski.js [--seed N] [--bare] [--out levels/gdlm_121_night_slalom.gdlvl]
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
const ID = { ball: 47, wave: 660, ship: 13, swing: 1933, cube: 12, up: 11, down: 10, slow: 200, fast: 201, yellow: 36, blue: 84, dash: 1704, pad: 35 };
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
  const remake = () => { if(objs.length>6000)throw new Error('many objs '+JSON.stringify(objs.slice(-3))+new Error().stack); w = GD.makeWorld(objs.concat(FAR), header); };
  const put = (...o) => { objs.push(...o); remake(); };
  const copy = q => ({ ...q, used: (q.used || []).slice() });
  const die = m => { const e = new Error("nightski: " + m + " at beat " + ((s.tick / TPS - BAR0) / SONG.period).toFixed(2)); e.plan = true; throw e; };
  const go = h => { const press = h && !held; if (press) events.push({ tick: s.tick, type: "press" }); if (!h && held) events.push({ tick: s.tick, type: "release" }); held = h; GD.step(w, s, { press, held: h }); P.push({ x: s.x, y: s.y, mode: s.mode, grav: s.grav }); };
  const upTo = (T, h = false) => { while (s.tick < T && !s.dead) go(h); if (s.dead) die("dies (" + s.why + ")"); };
  let _n=0;const xAt = b => s.x + (beatT(b) - s.tick / TPS) * speed;             // where he will be at beat b, at today's speed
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
  const ball=(script,bEnd,mid0)=>{console.log("ball",s.x,s.y);
    const grow = x1 => { put(...strip(on.x1 - 30, x1, on.y, on.dir)); on.x1 = x1; };
    script.forEach(([b, what, where], i) => {console.log(b,what,where,s.y,s.grav,s.tick);
      const T = tickOf(b), nx = script[i + 1], tNext = nx ? beatT(nx[0]) : beatT(bEnd), reach = what === "c" ? xAt(b) + WIN * speed : what === "d" ? xAt(b) - 10 : what === "g" ? xAt(b) + 40 : what === "k" ? xAt(b) + 34 : 0;
      if (reach && reach > on.x1) grow(reach);
      const g0 = s.grav;
      if (what === "g") { gate(g0 === 1 ? "up" : "down", xAt(b) + 30, s.y + g0 * 14); upTo(T); let k = 0; while (s.grav === g0 && k++ < 60) go(false); if (s.grav === g0) die("no flip"); }
      else if (what === "k") { const x = xAt(b); put(O(ID.pad, x, on.y + on.dir * 2, QUIET, on.dir < 0 ? { flipY: true } : {})); kicks.push({ x, y: on.y, dir: on.dir }); upTo(T - 8); let k = 0; while (s.grounded && k++ < 60) go(false); if (s.grounded) die("no kick"); }
      else if (what === "y" || what === "b") { const q = copy(s); let n = 0; while (q.tick < T && !q.dead && n++ < 400) GD.step(w, q, { press: false, held: false }); if (q.dead || q.grounded) die("no air at the orb"); put(O(what === "y" ? ID.yellow : ID.blue, q.x + 6, q.y, QUIET)); orbs.push({ x: q.x + 6, y: q.y, kind: what }); upTo(T); const v = s.vy; tap(); if (what === "b" ? s.grav === g0 : s.vy * g0 <= v * g0) die("the orb does nothing"); }
      else { upTo(T); if (what === "c") { tap(); if (s.grav === g0) die("no flip"); } else { let k = 0; while (s.grounded && k++ < 60) go(false); if (s.grounded) die("no drop"); } }
      if (!where) return;
      // where he comes down: the spot on this flight nearest the height asked, in time for the next thing
      const dir = s.grav, half = 15, want = where === "lo" ? BAND.lo : where === "hi" ? BAND.hi : where === "mid" ? YC + mid0 - dir * -15 : YC + where;
      const t0 = beatT(b), room = tNext - t0, q = copy(s); let best = null, air = 0;
      while (q.tick / TPS < tNext - Math.min(0.2, room * 0.3) && !q.dead && air++ < 400) { const y0 = q.y; GD.step(w, q, { press: false, held: false }); if ((q.y - y0) * dir > -0.2) continue; const y = q.y - dir * half, c = Math.abs(y - want); if (q.tick / TPS > t0 + 0.12 && (!best || c < best.c)) best = { c, y, x: q.x, tick: q.tick, dir }; }
      if (!best) die("nowhere to land after beat " + b);
      const y = Math.round(best.y), rail = where !== "lo" && where !== "hi";
      on = ice(best.x - WIN * speed - 6, Math.max(best.x + 40, best.x + 0.1 * speed), y, dir, { rail, t: best.tick / TPS });
      while (s.tick < best.tick + 6) go(false); if (s.dead || !s.grounded) die("missed the ice after beat " + b + " " + (s.why || ""));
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
  const search = (kind, b1, o) => { console.log('search',kind,b1,s.y,s.tick,JSON.stringify(o)); const HB = 0.5, b0 = Math.ceil(((s.tick / TPS - BAR0) / SONG.period) / HB + 0.15) * HB; let beam = [{ s: copy(s), h: held, sc: 0, ev: [], since: o.since || 0, dir: 0, ext: s.y, runs: [], tap: 0 }];
    const sim = (n, Tt) => { while (n.s.tick < Tt) { const y0 = n.s.y; GD.step(w, n.s, { press: n.pr, held: n.h || n.tap > 0 }); n.pr = false; if (n.tap > 0) n.tap--; if (n.s.dead || Math.abs(n.s.y - o.mid) > o.amp) return false;
        const v = n.s.y - y0, d = Math.abs(v) < 0.2 ? 0 : Math.sign(v); if (d && d !== n.dir) { if (n.dir) { const rise = Math.abs(n.s.y - n.ext); n.sc += Math.min(rise, o.leg) / o.leg * 1.4 - (rise < o.leg * 0.45 ? 1.2 : 0); } n.ext = n.s.y; n.dir = d; }
        if (Math.abs(v) < 0.25) n.sc -= 0.006; if (Math.abs(v) > o.vmax) n.sc -= 0.03; } return true; };
    for (let b = b0; b <= b1 + 1e-6; b += HB) { const last = b >= b1 - 1e-6, Tt = tickOf(b) - (last ? o.early || 0 : 0), nx = [];
      for (const n0 of beam) { const n = { ...n0, s: copy(n0.s) }; if (!sim(n, Tt)) continue;
        if (last) { n.sc -= Math.abs(n.s.y - (o.endY ?? o.mid)) / 60 * 3 + Math.max(0, Math.abs(n.s.vy || 0) - 1.5) * (o.endV ?? 0.5); nx.push(n); continue; }
        n.since += HB; nx.push(n); const onBeat = Math.abs(b - Math.round(b)) < 1e-6; if (n.since < o.gap - 1e-6 || (!onBeat && o.onBeat)) continue;
        const m = { ...n, s: copy(n.s), ev: n.ev.concat(n.s.tick), since: 0, runs: n.runs.concat(n.since) }; m.sc += (onBeat ? 0.12 : -0.12) - (n.runs.length && n.runs[n.runs.length - 1] === n.since ? 0.3 : 0) + R() * 0.7 - (n.since > 4 ? 0.4 : 0) - (o.tapCost || 0);
        if (kind === "swing") { m.pr = true; m.tap = 12; } else { m.h = !n.h; m.pr = m.h; } nx.push(m); }
      nx.sort((a, c) => c.sc - a.sc); const seen = new Set(); beam = []; for (const n of nx) { const key = [Math.round(n.s.y / 6), Math.round((n.s.vy || 0) * 2), n.h, n.s.grav, n.since].join(); if (seen.has(key)) continue; seen.add(key); beam.push(n); if (beam.length >= 300) break; }
      if (!beam.length) die(kind + " search ran dry"); }
    const top = beam[0], Te = tickOf(b1) - (o.early || 0), set = new Set(top.ev); let h = held, k = 0; while (s.tick < Te) { if (set.has(s.tick)) { if (kind === "swing") k = 13; else h = !h; } if (kind === "swing") { h = k > 0; k--; } go(h); if (s.dead) die(kind + " dies"); }
    return top.sc; };
  // ---- the ship: the ravine, then the cave (a gate over, a gate back)
  let score = 0; const flipAt = b => { const g0 = s.grav; gate(g0 === 1 ? "up" : "down", xAt(b), s.y + (s.vy || 0) * 7, { tall: true }); let q = 0; while (s.grav === g0 && q++ < 60) go(held); if (s.grav === g0) die("no gravity flip"); };
  { const last = pads[pads.length - 1], xg = xAt(SEC.ravine), y2 = last.y - 11; upTo(tickOf(SEC.ravine) - 40); void xg; ice(xg - 30, xAt(SEC.ravine + 1.6), y2, 1); last.x1 = xg - 30; for (let i = objs.length - 1; i >= 0; i--) { const o = objs[i]; if ((o.id === 1 || o.id === 1755) && o.x > xg - 40 && Math.abs(o.y - (last.y - 15)) < 9 && Math.abs(o.y - (y2 - 15)) > 0.5) objs.splice(i, 1); } remake();
    gate("ship", xg, last.y + 60); enter("ship"); const mid = s.y + 95, F = { mid, amp: 125, leg: 130, vmax: 4, gap: 1, early: 30 };
    score += search("ship", SEC.cave + 2, F); flipAt(SEC.cave + 2); score += search("ship", SEC.cave + 9, F); flipAt(SEC.cave + 9); score += search("ship", SEC.park, Object.assign({}, F, { early: 30, endY: mid - 40, endV: 1 })); }
  // ---- the park
  { gate("ball", xAt(SEC.park), s.y); enter("ball"); const q = copy(s); if (s.grav !== 1) die("park upside down"); BAND.lo = Math.round(s.y - 95); BAND.hi = BAND.lo + 220; let n = 0; while (q.y - 15 > BAND.lo && n++ < 300 && !q.dead) GD.step(w, q, { press: false, held: false });
    on = ice(Math.min(q.x - WIN * speed, s.x + 30), q.x + 60, BAND.lo, 1); held && go(false); upTo(q.tick + 6); if (!s.grounded) die("no ice in the park"); ball(PARK.map(e => e), SEC.village, BAND.lo + 110 - YC); }
  // ---- the swing
  { upTo(tickOf(SEC.village) - 40); put(...strip(on.x1 - 30, xAt(SEC.village + 1), on.y, on.dir)); on.x1 = xAt(SEC.village + 1); if (s.grav !== 1) die("the ball must leave on the lower ice"); gate("swing", xAt(SEC.village), s.y + 70); enter("swing"); const mid = s.y + 105;
    score += search("swing", SEC.finish, { mid, amp: 135, leg: 150, vmax: 4.5, gap: 1.5, early: 30, onBeat: true, since: 0.5, endV: 0.3 }); }
  // ---- the finish: a cube again, nothing left to press, gliding out
  { const xe = xAt(SEC.finish), y = s.y; gate("cube", xe, y, { finish: true }); gate("down", xe, y, { with: true, tall: true, finish: true }); const fy = Math.round(y - 60); ice(xe - 40, xe + (COAST + 0.1) * speed, fy, 1, { hidden: true }); upTo(tickOf(SEC.finish) + Math.round(COAST * TPS)); }
  return { objs, header, events, path: P, pads, gates, orbs, kicks, pockets, gorge: XJ, seed, score, FAR };
}
module.exports = { plan, strip, beatT, tickOf, SEC, SONG, YC, TPS, ID, O, saw, SAW, SAW_R, HIDE, COAST, FAST, V1, V05, HALF, WIN };
