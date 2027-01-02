// tools/doll/plan.js -- the full doll house (GDLM 125, TOWERS.md section B): the PLAY of every floor and of every room a floor can have.
//   node tools/doll/plan.js [--floors 0-5] [--log]     plans, checks and prints one line a room (kept in local/dollhouse/, so a second run is fast)
//
// One strip to the right (lib/beatplan.js), floor after floor. Between two floors stands a WAY UP that all rooms share; on each floor several
// ROOMS are planned from the very same moment, and every one ends on the same ledge at the same moment: so any room goes with any other, and
// each has to be planned and checked once (floors x rooms), not once per house (rooms to the power of floors).
// A room is found, not written: `explore` draws entries (jumps, orbs, pads, flips, gates) from the mode's menu on the song's half beats, the
// physics says whether each can be done, whole rooms are scored for variety and the ones a player could skip or barely hit are thrown out.
"use strict";
if (require.main === module) require("../heavy.js").claim();
const fs = require("fs"), path = require("path"), crypto = require("crypto");
const { GD } = require("../io.js"), BP = require("../../lib/beatplan.js"), FH = require("../../lib/flyhand.js");
const ROOT = path.resolve(__dirname, "..", ".."), Y0 = 300, B = 30, TPS = 240;
const FLYING = ["ship", "wave", "swing", "ufo"];

// the floors: [first beat (a bar of the song), rows high, way up at its end, speed, tier 0..1, the mode of each of its rooms]
// A floor on foot and a floor in the air take turns, so the mode always changes whatever rooms a run gets, and a floor lasts about nine
// seconds: long enough to get into it (Evgeni 2026-12-23: "sections a bit too short", no stretches of one or two clicks)
const DOLL = { SONG: 763723, PERIOD: 0.379704, T0: 0.0794, FILE: path.join(ROOT, "specs/125_dollhouse_plan.json.gz"), END: 397, FLOORS: [
  [8, 8, "stairs", "1x", 0.0, ["cube", "robot", "cube"]],
  [32, 11, "door", "1x", 0.08, ["ship", "ufo", "swing"]],
  [56, 9, "spring", "1x", 0.16, ["ball", "cube", "robot"]],
  [80, 11, "orbs", "2x", 0.24, ["ufo", "ship", "swing"]],
  [104, 9, "stairs", "1x", 0.32, ["spider", "ball", "cube"]],
  [128, 11, "door", "1x", 0.38, ["swing", "ufo", "wave"]],
  [152, 9, "orbs", "2x", 0.44, ["cube", "ball", "robot"]],
  [176, 11, "spring", "2x", 0.5, ["ship", "wave", "swing"]],
  [200, 9, "stairs", "1x", 0.55, ["robot", "spider", "ball"]],
  [228, 11, "door", "1x", 0.45, ["ufo", "ship", "swing"]],
  [260, 9, "spring", "1x", 0.62, ["cube", "spider", "robot"]],
  [292, 11, "door", "1x", 0.66, ["wave", "swing", "ship"]],
  [316, 9, "stairs", "1x", 0.74, ["robot", "cube", "spider"]],
  [340, 11, "orbs", "2x", 0.85, ["ship", "wave", "swing"]],
  [364, 9, "door", "2x", 1.0, ["spider", "cube", "robot"]],
  [384, 9, "roof", "1x", 0.1, ["cube"]],
] };

// the same planner for another tower: planner({SONG, PERIOD, T0, FILE, END, FLOORS}) (tools/cards/plan.js: a house of cards). A room is a mode, or
// {mode, d, ...} = a mode with a tier of its own, so that one floor can hold easy and hard rooms. Left unindented: it is this whole file
function planner(C) {
const { SONG, PERIOD, T0, FILE, END, FLOORS } = C;
const BASES = []; { let r = 0; for (const f of FLOORS) { BASES.push(r); r += f[1]; } }
const row = r => Y0 + r * B;

const rng = seed => { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
const pick = (R, menu) => { let t = 0; for (const [, w] of menu) t += w; let u = R() * t; for (const [q, w] of menu) if ((u -= w) <= 0) return q; return menu[menu.length - 1][0]; };

// ---- the ways up (round 2, Evgeni 2026-12-23: "it's not clear if the icon jumps or not ... some kind of teleportation. I cannot sight read it").
// He runs along the exit ledge to the wall, TURNS THERE WITH HIS FEET ON THE GROUND, and only then goes up, over steps that have stood in plain sight
// since before he came: nothing appears, nothing opens, no press lies on the turn. Four kinds, so none is met more than twice in a row of floors:
//   stairs  he runs in under two hanging steps and the ledge, turns, and climbs back over them          spring  a pad throws him, an orb in the air carries him on
//   orbs    he jumps off, two orbs lead up                                                  door    a door at the wall, the same door on the ledge above
// All start from a run on the exit ledge (row `from` over the floor) and end as a cube on the next floor's entry ledge, six rows higher.
// lead = beats before the fold of its first press; the ledge itself is reached LAND beats before that at the latest; out = beats after the fold to
// the first of the next room. An orb stands a little past the beat (dx), so that he may come early and late alike
const lift = q => ({ y: Math.round((q.y - Y0) / B) }), DOOR = 1520, thin = (P, from, y) => { let n = 0; for (let i = from; i < P.objs.length; i++) { const q = P.objs[i]; if (q.id === 1 && Math.abs(q.y - y + 15) < 1) { P.objs[i] = BP.O(40, q.x, y - 7, q.props); n++; } } if (!n) P.die("no step to make thin"); P.put(); };
const WAYS = {
  stairs: { lead: 2, out: 5, from: h => h - 5, go(P, b, n) { const r = lift(P.on()).y, i = P.objs.length; P.ground([[b - 2, "jump", { y: r, spikes: 1 }], [b + 2, "jump", { y: r + 2 }], [b + 3, "jump", { y: r + 4 }], [b + 4, "jump", { y: n + 1 }]], b + 5, { base: Y0 }); thin(P, i, row(r + 2)); thin(P, i, row(r + 4)); } },
  spring: { lead: 2, out: 5, from: h => h - 5, go(P, b, n) { const r = lift(P.on()).y, i = P.objs.length; P.ground([[b - 2, "jump", { y: r, spikes: 1 }], [b + 2, "jump", { y: r + 2 }], [b + 3, "pad"], [b + 4, "pink", { y: n + 1, dx: 16 }]], b + 5, { base: Y0 }); thin(P, i, row(r + 2)); } },
  orbs: { lead: 2, out: 5, from: h => h - 5, go(P, b, n) { const r = lift(P.on()).y; P.ground([[b - 2, "jump", { y: r, spikes: 1 }], [b + 2, "jump"], [b + 2.75, "yellow"], [b + 3.5, "yellow", { y: n + 1, dx: 12 }]], b + 5, { base: Y0 }); } },
  door: { lead: 2.5, out: 2, from: h => h - 5, go(P, b, n) { const r = lift(P.on()).y, k = FLOORS.findIndex(f => f[0] === b), x = P.xAt(b), y = row(n + 1); P.ground([[b - 2.5, "jump", { y: r, spikes: 1 }]], b, { base: Y0 }); P.upTo(P.tickOf(b) - 6);
    P.put(BP.O(2902, x + 19.5, P.state().y, { 11: "1", 36: "1", 350: "1", 135: "1", 51: String(DOOR + k) }), BP.O(2064, x + 5.3, y + 15, { 57: String(DOOR + k), 135: "1" })); P.setOn(P.pad(x - 20, P.xAt(b + 1), y, 1)); for (let i = 0; P.state().y < y; i++) { if (i > 40) P.die("the door does not take him"); P.go(false); } P.grow(P.on(), P.xAt(b + 2.7)); P.upTo(P.tickOf(b + 0.6)); } },
};

// ---- one floor: what every room of it has in common
// k: floor; f, h: its lowest row and height; b0, b1: the fold into it and the fold out of it; bS: a room starts (he stands on the entry
// ledge), bX: a room is over (he stands on the exit ledge, a cube again); ex: the row of the exit ledge
function floorOf(k) {
  const [b0, h, way, speed, d, modes] = FLOORS[k], b1 = k + 1 < FLOORS.length ? FLOORS[k + 1][0] : END, W = WAYS[way], In = k ? WAYS[FLOORS[k - 1][2]] : null;
  return { k, b0, b1, h, way, speed, d, modes, f: BASES[k], bS: b0 + (In ? In.out : 0.4), bX: b1 - (W ? W.lead : 0) - 0.55, ex: W ? BASES[k] + W.from(h) : BASES[k] + 1 };
}

// ---- drawing a room. Every move is tried in the physics: what cannot be done, touches the lava or the ceiling is taken back
const inside = (F, way) => way.path.every(p => { const air = FLYING.includes(p.mode); return p.y > row(F.f) + (p.mode === "wave" ? 28 : 30) && p.y < row(F.f + F.h) - (p.mode === "wave" ? 48 : air ? 64 : 34); });
const attempt = (P, F, go) => { const m = P.mark(); try { go(); const len = m.len; if (inside(F, { path: P.path.slice(len.path) }) && !P.state().dead) return m; } catch (e) { if (!e.plan) throw e; P.why = e.message; } P.back(m); return null; };

// on foot. u = the way up is up for him: 1 upright, -1 upside down
// F.like: {pad: 4, ...} makes a move so many times likelier (a place's own way of playing); F.fast: a ball and a spider flip on the half beat where the lane is low
function foot(P, F, mode, seed, to) {
  let R = rng(seed), part = 0; const bA = Math.ceil(P.beatNow());
  const win = 1 - 0.42 * F.d, q = { base: Y0, win, tail: 0 }, half = () => R() < 0.5, moves = []; let b = P.beatNow(), guard = 0, cur = Math.round((P.on().y - Y0) / B), motif = null;
  const quick = F.speed === "2x" ? 0.92 : 1, grid = x => Math.ceil(x * 2 - 0.05) / 2; b = grid(b + (mode === "robot" ? 1.1 : 0.35)); // a robot's first hazard comes after the half second of grace
  const surf = () => Math.round((P.on().y - Y0) / B), lim = u => u > 0 ? [F.f + 1, F.f + F.h - 4] : [F.f + 4, F.f + F.h - 1];
  while (b < to - 0.6 && guard++ < 90) {
    { const i = Math.floor((b - bA) / 8 + 1e-6); if (i !== part) { part = i; R = rng(seed + 977 * [0, 0, 1, 0][i % 4]); } }
    const like = m => F.like ? m.map(([k, w]) => [k, w * (F.like[k] ?? 1)]) : m, u = P.state().grav, [lo, hi] = lim(u), left = to - b, last = left < 2.6, r0 = surf(); let kind, script, e;
    const y = (a, z) => { let v = r0 + u * Math.round(a + R() * (z - a)); if (last && u > 0 && mode !== "ball" && mode !== "spider") v = F.ex; return Math.max(lo, Math.min(hi, v)); };
    if (mode === "cube" || mode === "robot") {
      const D = F.d, cube = mode === "cube";
      kind = u < 0 ? pick(R, like([["jump", 5], ["back", 4]])) : pick(R, like([["jump", 6], ["fall", 0.8], ["spikes", 2.4], ["yellow", 2.4 + D], ["pink", 0.8], ["red", D * 1.2], ["pad", 1.6], ["over", last || left < 5 ? 0 : 1 + 1.6 * D], ["dash", left < 3 ? 0 : 0.7 + D]]));
      if (motif && R() < 0.3) kind = motif;
      const hold = cube ? {} : { hold: [0.3, 0.45, 0.6, 0.8][Math.floor(R() * 4)] }, dy = cube ? y(-2.4, 1.4) : y(-2.4, hold.hold > 0.5 ? 2.6 : 1.2);
      const gap = pick(R, F.fast ? [[1, 6], [1.5, 1]] : [[1, 0.6 + D * 2], [1.5, 4], [2, 1.6 - D]]);
      if (kind === "jump") { script = [[b, "jump", { y: dy, ...hold }]]; e = b + (hold.hold > 0.5 ? Math.max(1.5, gap) : gap); }
      else if (kind === "fall") { script = [[b, "fall", { y: Math.max(lo, r0 - 1 - Math.round(R() * 2)) }]]; e = b + 1; }
      else if (kind === "spikes") { const n = D > 0.35 && half() ? 2 : 1; script = [[b, "jump", { y: r0, spikes: n, ...(cube ? {} : { hold: 0.35 }) }]]; e = b + Math.max(1.5, gap); }
      else if (kind === "yellow" || kind === "pink" || kind === "red") { const c = pick(R, [[0.75, 1], [1, 2]]), more = kind === "yellow" && R() < D * 0.5; script = [[b, "jump", cube ? {} : { hold: 0.3 }], ...(more ? [[b + c, "yellow"], [b + c + 1, pick(R, [["pink", 1], ["yellow", 1]]), { y: y(-1, 3) }]] : [[b + c, kind, { y: y(kind === "pink" ? -2 : -1, kind === "red" ? 4 : 2.4) }]])]; e = b + c + (more ? 1 : 0) + pick(R, [[1, 1], [1.5, 2]]); if (kind === "red") e += 0.5; }
      else if (kind === "pad") { script = [[b, half() ? "pad" : "lowpad", { y: y(-1, 3) }]]; e = b + pick(R, [[1.5, 1], [2, 1]]); }
      else if (kind === "over") { script = [[b, "jump", cube ? {} : { hold: 0.3 }], [b + 0.75, "blue", { y: Math.min(F.f + F.h - 1, r0 + 3 + Math.round(R() * 3)) }]]; e = b + 0.75 + pick(R, [[1, 1], [1.5, 1]]); }
      else if (kind === "back") { script = [[b, "jump", cube ? {} : { hold: 0.3 }], [b + 0.75, "blue", { y: last ? F.ex : Math.max(F.f + 1, r0 - 3 - Math.round(R() * 3)) }]]; e = b + 0.75 + pick(R, [[1, 1], [1.5, 1]]); }
      else { const c = 0.75, l = pick(R, [[1, 2], [1.5, 1]]); script = [[b, "jump", cube ? {} : { hold: 0.3 }], [b + c, "dash", { hold: l, y: y(-2, 1) }]]; e = b + c + l + 1; }
    } else { // ball and spider: from floor to ceiling and back, over one, two or three beats' worth of furniture
      // (F.sway: the lane itself climbs and sinks by so many rows, a wave every 10 beats, so a long run never goes level)
      const far = F.fast && !last ? (u > 0 ? Math.min(F.f + F.h - 1, r0 + 3 + (R() < 0.35 ? 1 : 0) + (R() < 0.2 ? 2 : 0)) : Math.max(F.f + 1, r0 - 3 - (R() < 0.35 ? 1 : 0) - (R() < 0.2 ? 2 : 0))) : F.sway && !last ? Math.round(F.f + F.h / 2 + F.sway * Math.sin((b - bA) / 10 * 2 * Math.PI) + u * (1.6 + 1.6 * R())) : u > 0 ? Math.min(F.f + F.h - 1, r0 + 3 + Math.round(R() * R() * (F.h - 4))) : last ? F.ex : Math.max(F.f + 1, r0 - 3 - Math.round(R() * R() * (F.h - 4)));
      kind = mode === "ball" && !last && R() < 0.22 + 0.2 * F.d ? "blue" : "jump"; const len = Math.abs(far - r0);
      if (Math.abs(far - r0) < 3) continue;
      if (kind === "blue") { const c = R() < 0.5 ? 0.5 : 0.75, dy = Math.round(R() * 2.4 - 1.2); script = [[b, "jump"], [b + c, "blue", { y: Math.max(lo, Math.min(hi, r0 + dy)) }]]; e = b + c + pick(R, [[0.75, 1], [1.25, 1.4]]); e = Math.ceil(e * 2 - 0.05) / 2; } else { script = [[b, "jump", { y: far }]];
      e = b + (F.fast && len < 5 && R() < 0.65 ? 0.5 : mode === "ball" ? (len > 5 ? 1.5 : pick(R, [[1, 2 + F.d * 2], [1.5, 2]])) : pick(R, [[0.5, F.d * 2.4], [1, 4], [1.5, 1.4]])); }
    }
    if (e > to + 0.05) { e = to; }
    const m = attempt(P, F, () => P.ground(script, e, q)); if (!m) continue;
    moves.push(kind); if (R() < 0.4) motif = kind; b = e; cur = surf();
  }
  return b >= to - 0.65 && P.state().grav > 0 && P.state().grounded && Math.abs(P.on().y - row(F.ex)) < 1 ? moves : null;
}

// through the air: from turn to turn, high and low by turns, then in over the exit ledge
function fly(P, F, mode, R, to) {
  const b0 = P.beatNow(), end = to - 1.35, way = [[b0, P.state().y]], lo = F.f + (mode === "wave" ? 2.2 : 2.9), hi = F.f + F.h - (mode === "wave" ? 2.6 : 3.4), last = Math.min(hi, F.ex + 2.1); let b = b0, up = P.state().y < row((lo + hi) / 2);
  if (mode === "wave") { // legs of half beats; 45 degrees, so a beat is what the speed gives
    const step = P.speedNow * PERIOD * 0.5, legs = []; let t = Math.ceil(b0 * 2 + 0.2) / 2, y = P.state().y + (t - b0) * 2 * step, dir = 1, guard = 0; const T1 = Math.floor(end * 2) / 2, goal = row(F.ex) + 62;
    while (t < T1 - 1e-6 && guard++ < 60) { const room = dir > 0 ? row(hi + 0.8) - y : y - row(lo - 0.6), most = Math.floor(room / step + 0.15); if (most < 1) { dir = -dir; continue; } const n = Math.min(most, Math.round((T1 - t) * 2), 1 + Math.floor(R() * R() * 4 * (1.25 - F.d * 0.5))); t += n / 2; y += dir * n * step; legs.push([t, dir > 0 ? "u" : "d"]); dir = -dir; }
    const off = goal - y, L = legs.length; if (Math.abs(off) > step * 1.45 || L < 2) return null;
    legs[L - 2][0] += (legs[L - 1][1] === "u" ? -1 : 1) * off / (4 * step); if (legs[L - 1][0] - legs[L - 2][0] < 0.45 || legs[L - 2][0] - (L > 2 ? legs[L - 3][0] : b0) < 0.45) return null; // the last turn but one moves a little, so he comes in over the ledge
    const m = attempt(P, F, () => P.wave(legs)); return m ? legs.map(l => l[1]) : null;
  }
  const amp = (0.6 + 0.35 * F.d) * (F.tame || 1); while (b < end - 1.2) { const g = pick(R, mode === "ufo" ? [[1.5, 2], [2, 2]] : [[1, F.d], [1.5, 2 + F.d], [2, 2 - F.d]]) * (F.speed === "2x" ? 0.95 : 1); b += g; if (b > end - 1.1) break; const mid = (lo + hi) / 2, half = (hi - lo) / 2 * Math.min(1, amp * (mode === "ufo" ? 0.35 + 1.1 * R() : 0.6 + 0.7 * R())); way.push([b, row(mid + (up ? half : -half))]); up = !up; }
  way.push([end, row(last)]); const m = attempt(P, F, () => P.fly(mode, end, { way, tol: 16, amp: F.amp || 110, gap: 0.5, endV: 5, quiet: 0, beam: 260, ...(F.upright ? { endGrav: 1 } : {}) })); return m ? way.slice(1).map(() => "turn") : null;
}

// a room: gate in, the play, gate out, down on the exit ledge
function room(P, F, mode, seed) {
  const R = rng(seed * 7919 + F.k * 101 + 13), m0 = P.mark(), mid = row(F.f + F.h / 2), tall = Math.floor((F.h * 30 - 10) / 75), air = FLYING.includes(mode);
  let moves = null; try {
    if (mode !== "cube") { const q = { y: mid, tall }; if (mode === "wave") q.slide = F.bS + 1.4; else q.floor = air ? 60 : Math.max(150, P.speedNow * 0.56); P.gate(mode, F.bS, q); if (mode === "wave") P.upTo(P.tickOf(F.bS + 0.75)); }
    if (air) { if (mode !== "wave") P.grow(P.on(), P.xAt(F.bS + 2.1)); moves = fly(P, F, mode, R, F.bX); if (moves) { if (P.state().grav < 0) { P.back(m0); return null; } P.gate("cube", P.beatNow() + 0.1, { y: mid, tall }); P.ground([[P.beatNow() + 0.02, "fall", { y: F.ex, x0: 80 }]], F.bX, { base: Y0, tail: 0 }); } }
    else { moves = foot(P, F, mode, seed * 7919 + F.k * 101 + 13, mode === "cube" ? F.bX - 0.5 : F.bX - 0.9); if (moves && mode !== "cube") { P.gate("cube", F.bX - 0.5, { y: mid, tall, floor: 60 }); } }
    if (moves) { const t = P.tickOf(F.bX); if (P.state().tick > t) { P.back(m0); return null; } P.ground([], F.bX, { base: Y0, tail: 40 }); P.upTo(t); if (!P.state().grounded || P.state().mode !== "cube") moves = null; }
  } catch (e) { if (!e.plan && !(e instanceof TypeError)) throw e; P.why = e.message; moves = null; }
  const way = P.back(m0); if (!moves || !inside(F, way)) return null; return Object.assign(way, { moves, mode, seed });
}

// ---- what stands in a room besides what he lands on
// the lava under and over a floor's rooms: hidden saws (the drawn lava is art.js's); every room of a floor shares them
const LAVA = 24, OPEN = 0.66; // OPEN: seconds behind a gate with nothing standing in the way
function lava(F, x0, x1) { const out = []; for (let x = x0 + 10; x < x1; x += 18) out.push(BP.saw(x, row(F.f) + LAVA - 20, 20), BP.saw(x, row(F.f + F.h) - LAVA + 20, 20)); return out; }
// the furniture he flies between: over and under every turn of the way, two columns wide, so high that the way through is `g` over and under
// him; where the way is long, one more in between. -> [{x0, x1, y, dir}] (dir 1 stands on the floor, -1 hangs), y on whole rows
// The room it leaves him is measured, not guessed: every place he gets to when one press or let-go comes `ms` early or late (followed until the
// next input, where his hand puts it right), and `slack` more.
function columns(P, F, way, mode, ms, slack, dense, seam, lx) {
  const p = way.path, out = [], turns = [], ok = q => q.mode === mode, h = mode === "wave" ? 5 : 15, STEP = 6, lo = new Map(), hi = new Map(), E = way.events, d0 = Math.round(ms / 1000 * TPS); let last = -1;
  const mark = (x, y) => { const k = Math.floor(x / STEP); if (!(lo.get(k) <= y)) lo.set(k, y); if (!(hi.get(k) >= y)) hi.set(k, y); }; for (const q of p) mark(q.x, q.y);
  const w = GD.playWorld(GD.makeWorld(P.objs.filter(q => q.x > seam.x - 400).concat(way.objs, lx, P.FAR), P.header));
  E.forEach((e, i) => { if (e.type !== "press" && mode !== "ship" && mode !== "wave") return; for (const d of [-d0, d0]) { const j2 = i + (mode === "ship" || mode === "wave" ? 1 : 2), upto = E[j2] ? E[j2].tick : P.tickOf(F.bX) - 60, ev = E.map((q, j) => j === i || (e.type === "press" && mode !== "ship" && mode !== "wave" && j === i + 1) ? { ...q, tick: q.tick + d } : q).sort((u, v) => u.tick - v.tick); const q = { ...seam, used: [] }; let j = 0, held = false; while (q.tick < upto && !q.dead) { let pr = false; while (j < ev.length && ev[j].tick <= q.tick) { held = ev[j].type === "press"; if (held) pr = true; j++; } GD.step(w, q, { press: pr, held }); if (q.mode === mode) mark(q.x, q.y); } } });
  for (let i = 6; i < p.length - 6; i++) if (ok(p[i]) && ok(p[i - 6]) && ok(p[i + 6])) { const a = p[i].y - p[i - 6].y, c = p[i + 6].y - p[i].y; if (a * c < 0 || (Math.abs(a) > 1 && Math.abs(c) < 0.6)) { if (last < 0 || p[i].x - p[last].x > 62) { turns.push(i); last = i; } } }
  const a = p.findIndex(ok), z = p.length - 1 - [...p].reverse().findIndex(ok), all = [[p[a].x + 40, 1], ...turns.map(i => [p[i].x, 0]), [p[z].x - 20, 1]];
  const step = dense ? 75 : 150; for (let i = all.length - 1; i > 0; i--) { const d = all[i][0] - all[i - 1][0], n = Math.floor(d / step); for (let k = 1; k < n; k++) all.splice(i, 0, [all[i][0] - d * k / n, 2]); }
  let far = -1e9;
  for (const [x, kind] of all.sort((u, v) => u[0] - v[0])) { if (kind === 1) continue; const x0 = Math.round((x - 30) / 30) * 30, x1 = x0 + 60; if (x0 < far || x0 < p[a].x + P.speedNow * OPEN + 24 || x1 > p[z].x - 30) continue; let l = 1e9, u = -1e9;
    for (let k = Math.floor((x0 - h - 4) / STEP); k <= Math.floor((x1 + h + 4) / STEP); k++) { if (lo.has(k)) l = Math.min(l, lo.get(k)); if (hi.has(k)) u = Math.max(u, hi.get(k)); } if (l > u) continue; far = x1;
    const G = h + slack + (kind === 2 && !dense ? 10 : 0), yl = row(0) + Math.floor((l - G - row(0)) / 15) * 15, yh = row(0) + Math.ceil((u + G - row(0)) / 15) * 15; if (yl > row(F.f) + 40) out.push({ x0, x1, y: yl, dir: 1 }); if (yh < row(F.f + F.h) - 40) out.push({ x0, x1, y: yh, dir: -1 }); }
  return out;
}
// a column as blocks: its top row, and both sides down to the lava
function column(F, c) { const out = [], end = c.dir > 0 ? row(F.f) : row(F.f + F.h); for (let y = c.y; c.dir > 0 ? y > end - 1 : y < end + 1; y -= c.dir * 30) out.push(...BP.strip(c.x0, c.x1, y, c.dir, c.slide && y === c.y)); return out; }

// ---- is the room fair and does it need him? Played from the state it starts in, on a small world of its own
// Where he could leave a press out, hold on or let go and live through what is his to do, a guard goes on the way that takes: a hazard at
// least `clear` units off every spot the planned run passes. -> {ok, skips, lazy, tight, wins, guards: [{x, y, r}]}
function judge(P, F, way, objs, seam, held, o = {}) {
  const gx = (way.path.find(q => q.mode === o.mode) || way.path[0]).x + (o.mode === "cube" ? 0 : P.speedNow * 0.55);
  const near = P.objs.filter(q => q.x > seam.x - 400), T = P.tickOf(F.bX), E = way.events, end = way.end.s, air = FLYING.includes(o.mode), clear = o.clear || F.clear || (air ? 40 : 47), gr = air ? 13 : 15, guards = []; let w;
  const make = () => { w = GD.playWorld(GD.makeWorld(near.concat(way.objs, objs, guards.map(g => BP.saw(g.x, g.y, g.r)), P.FAR), P.header)); }; make();
  const cp = q => ({ ...q, used: [] });
  const run = (ev, upto, tr, dx = 0) => { const q = cp(seam); q.x += dx; let j = 0, h = held; while (q.tick < upto && !q.dead) { let pr = false; while (j < ev.length && ev[j].tick <= q.tick) { h = ev[j].type === "press"; if (h) pr = true; j++; } GD.step(w, q, { press: pr, held: h }); if (tr) tr.push([q.x, q.y]); } return q; };
  const off = (x, y) => { let m = 1e9; for (const p of way.path) if (Math.abs(p.x - x) < 80) m = Math.min(m, Math.hypot(p.x - x, p.y - y)); return m; };
  const guard = (ev, upto, dx = 0) => { if (guards.length >= (o.guards ?? F.guards ?? 7)) return false; const tr = []; run(ev, upto, tr, dx); let best = null; for (let i = 0; i < tr.length; i += 3) { const [x, y] = tr[i]; if (y < row(F.f) + 30 || y > row(F.f + F.h) - 30 || x > P.xAt(F.bX) - 90 || x < gx || guards.some(g => Math.hypot(g.x - x, g.y - y) < 50)) continue; const d = off(x, y); if (d >= clear && (!best || d > best.d + 6)) best = { x: Math.round(x), y: Math.round(y), r: gr, d }; if (best && x > best.x + 160) break; } if (!best) return false; guards.push(best); make(); return true; };
  const good = q => !q.dead && q.grounded && q.mode === "cube" && q.grav > 0 && Math.abs(q.y - end.y) < 2, r = run(E, T), out = { ok: good(r), why: r.why, x: r.x, y: r.y, skips: [], lazy: 0, tight: 999, wins: [], guards }; if (!out.ok) return out;
  const beat = t => +((t / TPS - T0) / PERIOD).toFixed(2), pr = []; E.forEach((e, i) => { if (e.type === "press") pr.push([i, E[i + 1] ? i + 1 : -1]); });
  // (a little to either side too: in the folded tower a block's edge he only just misses here can carry him)
  for (const [a, b] of pr) { const ev = E.filter((e, i) => i !== a && i !== b); for (const dx of [0, 1.6, -1.6]) while (!run(ev, T, null, dx).dead) if (!guard(ev, T, dx)) { out.skips.push(beat(E[a].tick)); return out; } }
  for (let i = 0; i + 3 < pr.length; i++) { const a = pr[i][0], t3 = E[pr[i + 3][0]].tick + 40; for (const ev of [E.slice(0, a + 1), E.slice(0, a)]) while (!run(ev, t3).dead) if (!guard(ev, t3)) { out.lazy++; return out; } }
  if (guards.length && !good(run(E, T))) { out.ok = false; out.why = "guard"; return out; }
  const lives = (ids, d) => { const ev = E.map((e, i) => ids.includes(i) ? { ...e, tick: e.tick + d } : e), t = E[ids[0]].tick; for (let i = 1; i < ev.length; i++) if (ev[i].tick <= ev[i - 1].tick) return false; const j = ids[ids.length - 1] + (air ? 1 : 99); const q = run(ev, Math.min(T, t + 260, E[j] ? E[j].tick : 1e9)); if (q.dead) (out.last = out.last || []).push(d) && out.last.push(q.why, Math.round(q.x - way.path[0].x), Math.round(q.y - row(F.f)), Math.round(off(q.x, q.y))); return !q.dead; };
  for (const [a, b] of pr) { const tap = b > 0 && E[b].tick - E[a].tick <= 14; for (const ids of tap ? [[a, b]] : b > 0 ? [[a], [b]] : [[a]]) { let u = 0, v = 0; while (u < 48 && lives(ids, -(u + 4))) u += 4; while (v < 48 && lives(ids, v + 4)) v += 4; const ms = Math.round((u + v) / TPS * 1000), side = Math.round(Math.min(u, v) / TPS * 1000); out.wins.push([beat(E[ids[0]].tick), ms, side]); out.tight = Math.min(out.tight, ms); } if (out.tight < (o.need || 0)) return out; }
  if (o.mode !== "cube") out.grace = grace(w, way, seam, held, o.mode);
  if (air && !out.grace) out.hand = hand(w, way, seam, held, o.mode, T);
  return out;
}
// the half second after the gate (tools/transitions.js, the same rules): letting go, holding on and one stray tap must all live. -> "" or what kills
function grace(w, way, seam, held, mode) {
  const E = way.events, q = { ...seam, used: [] }; let j = 0, h = held; while (q.mode !== mode && !q.dead) { let pr = false; while (j < E.length && E[j].tick <= q.tick) { h = E[j].type === "press"; if (h) pr = true; j++; } GD.step(w, q, { press: pr, held: h }); }
  const go = (n, down) => { const s = { ...q, used: [...q.used] }; let was = h; for (let k = 0; k < n && !s.dead && s.mode === mode; k++) { const d = down(k); GD.step(w, s, { press: d && !was, held: d }); was = d; } return s.dead; };
  if (go(122, () => false)) return "let go"; if (go(mode === "ball" || mode === "spider" || mode === "robot" ? 182 : 122, () => true)) return "held";
  for (let a = 0; a <= 72; a += 2) if (go(a + 86, k => k >= a && k < a + 12)) return "tap"; return "";
}
// a shelf under the ceiling behind the gate, so that a ball or spider turned over too early lands on something
function shelf(P, F, way, mode) { const x = way.path.find(q => q.mode === mode).x, out = []; for (let a = Math.floor((x - 45) / 30) * 30; a < x + P.speedNow * 0.95; a += 60) out.push({ x0: a, x1: a + 60, y: row(F.f + F.h) - 30, dir: -1 }); return out; }
// how often a hand that sees late and aims a little off dies, at the worst spot of a flown room (lib/flyhand.js), 0..1
function hand(w, way, seam, held, mode, T) {
  const E = way.events, path = [], starts = [], q = { ...seam, used: [] }, R = rng(7); let j = 0, h = held, worst = 0;
  while (q.tick < T && !q.dead) { path[q.tick] = { y: q.y, vy: q.vy }; if (q.mode === mode && q.tick % 60 === 0) starts.push({ ...q, used: [...q.used] }); let pr = false; while (j < E.length && E[j].tick <= q.tick) { h = E[j].type === "press"; if (h) pr = true; j++; } GD.step(w, q, { press: pr, held: h }); if (q.mode === mode) path.last = q.tick; }
  for (const s of starts) { const end = Math.min(path.last - 4, s.tick + 180); if (end - s.tick < 40) continue; let dead = 0; for (let i = 0; i < 16; i++) if (FH.fly(GD, w, path, mode, { ...s, used: [...s.used] }, end, R).dead) dead++; worst = Math.max(worst, dead / 16); }
  return worst;
}
const HAND = { ufo: 0.3, ship: 0.6, swing: 0.6, wave: 0.7 };
const need = (F, mode) => mode === "wave" ? 130 - 45 * F.d : FLYING.includes(mode) ? 160 - 60 * F.d : 165 - 70 * F.d;

// the longest run of turns (tops and bottoms of the way) that keep coming back to the same two heights: a room that stays there is dull
function same(path, mode) {
  const T = []; let dir = 0, hi = 0; const p = path.filter(q => q.mode === mode);
  for (let k = 1; k < p.length; k++) { const d = Math.sign(+(p[k].y - p[hi].y).toFixed(1)); if (!dir || d === dir) { if (d) { dir = d; hi = k; } } else if (d && Math.abs(p[k].y - p[hi].y) > 12) { T.push([p[hi].y, dir]); dir = -dir; hi = k; } }
  let most = 0, a = 0; const even = (i, j) => [1, -1].every(u => { const Y = T.slice(i, j + 1).filter(z => z[1] === u).map(z => z[0]); return Y.length < 2 || Math.max(...Y) - Math.min(...Y) <= 18; });
  for (let j = 0; j < T.length; j++) { while (!even(a, j)) a++; most = Math.max(most, j - a + 1); } return most;
}
// ---- the best of many rooms of one mode for a floor. avoid: the kinds of move the floor's other rooms already lean on
function explore(P, F, mode, o = {}) {
  const seam = P.copy(), all = [], why = {}, no = k => { why[k] = (why[k] || 0) + 1; }, air = FLYING.includes(mode), beats = F.bX - F.bS, lx = lava(F, P.xAt(F.bS) - 60, P.xAt(F.bX) - 40), want = { cube: [1.9, 1.35], robot: [2.1, 1.5], ball: [1.7, 1.2], spider: [1.7, 1.05], ship: [2, 1.3], swing: [1.7, 1.2], ufo: [1.5, 1.05], wave: [1.5, 1] }[mode], per = want[0] + (want[1] - want[0]) * F.d;
  for (let seed = 1 + (o.seed || 0) * 1000, n = 0; n < (o.tries || (air ? (mode === "wave" ? 400 : 40) : 260)) && all.length < (o.keep || 24); seed++, n++) {
    const way = room(P, F, mode, seed); if (!way) { no("plan"); continue; } const pr = way.events.filter(e => e.type === "press").map(e => e.tick); if (pr.length < 4) { no("few"); continue; }
    let gap = 0; const ts = [P.tickOf(F.bS), ...pr, P.tickOf(F.bX)]; for (let i = 1; i < ts.length; i++) gap = Math.max(gap, (ts[i] - ts[i - 1]) / TPS); if (gap > (air ? 1.5 : 1.35)) { no("gap"); continue; }
    const ys = way.path.map(p => p.y), sp = (Math.max(...ys) - Math.min(...ys)) / 30 / F.h, kinds = {}; for (const k of way.moves) kinds[k] = (kinds[k] || 0) + 1;
    const levels = new Set(way.pads.map(p => Math.round(p.y))).size, most = Math.max(...Object.values(kinds)) / way.moves.length, nk = Object.keys(kinds).length;
    let v = -Math.abs(beats / pr.length - per) * 2 + sp * 1.5; if (!air) v += Math.min(5, nk) * 0.35 - Math.max(0, most - 0.5) * 2 + Math.min(6, levels) * 0.15; v -= Math.max(0, same(way.path, mode) - 5) * 0.35; for (const k of o.avoid || []) v -= (kinds[k] || 0) * 0.12; all.push({ way, v, kinds }); }
  all.sort((a, b) => b.v - a.v); const tier = need(F, mode) * (o.ease || 1); let best = null;
  for (const c of all) {
    const tries = air ? [2, 10, 20].map(g => columns(P, F, c.way, mode, tier / 2 + 8, g, mode === "wave", seam, lx)) : mode === "ball" || mode === "spider" ? [[], shelf(P, F, c.way, mode)] : [null];
    for (const cols of tries) { const objs = lx.concat(...(cols || []).map(q => column(F, q)), air ? [] : c.way.pads.flatMap(p => p.dir ? BP.strip(p.x0, p.x1, p.y - p.dir * 30, p.dir) : [])), r = judge(P, F, c.way, objs, seam, false, { mode, need: tier });
      if (!r.ok) { no("walls:" + (r.why || "").slice(0, 12)); continue; } if (r.skips.length) { no("skip"); break; } if (r.lazy) { no("lazy"); break; } if (r.tight < tier) { no("tight"); if (process.env.WHY) console.log("     tight", JSON.stringify(r.wins[r.wins.length - 1]), JSON.stringify(r.last.slice(-10)), c.way.moves.join(" ").slice(0, 60)); continue; }
      if (r.grace) { no("grace: " + r.grace); continue; }
      if (process.env.HAND) console.log("     hand", mode, r.hand); if (r.hand > HAND[mode]) { no("hand"); continue; }
      best = Object.assign(c, { cols, objs, r }); break; }
    if (best) break; }
  return { best, why, n: all.length };
}

// ---- the whole house: floor after floor, three rooms each, and the way up. -> {F, seam, rooms, up} a floor
// `only`: one room of every floor (its index); the rooms of a floor end alike, so runs with different ones can be made side by side and put together (tools/cards/plan.js)
function house(o = {}) {
  const P = BP.plan({ GD, period: PERIOD, t0: T0, y: row(1) + 15, speed: FLOORS[0][3], mode: "cube" }), out = [], log = o.log || (() => {}); P.upTo(3); P.old = [];
  const n = Math.min(FLOORS.length, o.floors || 99);
  for (let k = 0; k < n; k++) {
    const F = floorOf(k), t = Date.now(); if (k === 0) { P.ground([[3.8, "jump", { y: 1 }], [5.3, "jump", { y: 1, spikes: 1 }], [6.8, "jump", { y: 1 }]], F.bS, { base: Y0 }); }
    if (P.speedNow !== BP.V[F.speed]) P.die("speed");
    P.upTo(P.tickOf(F.bS)); if (k === 0) P.pre = JSON.parse(JSON.stringify(P.mark().len && Object.fromEntries(Object.keys(P.mark().len).map(q => [q, P[q]])))); const rooms = []; const seam = P.copy(); log(`floor ${k}  beats ${F.b0}-${F.b1}  ${F.speed}  ${F.way}  rows ${F.f}-${F.f + F.h}  at ${Math.round(seam.x)},${Math.round(seam.y)} ${seam.grounded ? "" : "IN THE AIR"}`);
    if (F.way === "roof") { const m = P.mark(), b = Math.ceil(F.bS); P.ground(C.ROOF ? C.ROOF(b, F.f) : [[b, "jump", { y: F.f + 1, spikes: 1 }], [b + 2, "jump", { y: F.f + 2 }], [b + 4, "jump", { y: F.f + 1 }]], END, { base: Y0, tail: 400 }); P.upTo(P.tickOf(END)); const up = P.back(m); P.take(up); out.push({ F, seam, rooms, up }); break; }
    const avoid = []; F.modes.forEach((room, v) => { if (F.modes.length > 1 && o.only !== undefined && v !== o.only) return; const { mode, d = F.d, clear, guards } = typeof room === "string" ? { mode: room } : room, G = { ...F, d, clear, guards }; let e; for (let r = 0; r < 4; r++) { e = explore(P, G, mode, { seed: v + (o.seed || 0) * 7 + r * 3, avoid, ease: 1 - r * 0.05, ...(r ? { tries: 700, keep: 60 } : {}) }); if (e.best) break; log(`   ${mode} not yet  [${e.n} planned; ${Object.entries(e.why).map(q => q.join(" ")).join(", ")}]`); } if (e.best) { rooms.push({ mode, v, ...e.best }); avoid.push(...Object.keys(e.best.kinds).filter(q => q !== "jump")); }
      log(`   ${mode.padEnd(6)} ${e.best ? `seed ${e.best.way.seed}  presses ${e.best.way.events.filter(q => q.type === "press").length}  tightest ${e.best.r.tight} ms, ${e.best.r.guards.length} guards (needs ${Math.round(need(G, mode))})  ${e.best.way.moves.join(" ").slice(0, 110)}` : "NONE"}  [${e.n} planned; ${Object.entries(e.why).map(q => q.join(" ")).join(", ")}]`); });
    log(`   ${Math.round((Date.now() - t) / 100) / 10} s`); if (!rooms.length) throw new Error("floor " + k + " has no room"); const ends = new Set(rooms.map(r => [r.way.end.s.x, r.way.end.s.y, r.way.end.s.vy, r.way.end.s.grounded, r.way.end.s.mode].join())); if (ends.size > 1) log("   !! rooms end differently: " + [...ends].join(" | "));
    P.take(rooms[0].way); const m = P.mark(), nx = FLOORS[k + 1]; WAYS[F.way].go(P, F.b1, BASES[k + 1]); if (nx[3] !== F.speed) { const x = P.state().x; P.put(BP.O(BP.ID[nx[3]], x + 45, row(BASES[k + 1] + 2.5))); P.gates.push({ kind: nx[3], x: x + 45, y: row(BASES[k + 1] + 2.5) }); const v = BP.V[nx[3]]; let i = 0; for (;;) { const a = P.state().x; P.go(false); if (Math.abs((P.state().x - a) * TPS - v) < 1) break; if (++i > 90) P.die("speed gate missed"); } P.speedNow = v; }
    P.upTo(P.tickOf(floorOf(k + 1).bS)); const up = P.back(m); P.take(up); out.push({ F, seam, rooms, up }); P.objs = P.objs.filter(q => q.x > P.state().x - 700 || q.id === 3801); P.state().used = []; P.put(); }
  return { P, floors: out };
}

// the finished plan kept on disk (local/dollhouse/), by what made it: this file, beatplan and the physics
// The plan the tower is built from is kept in git (planning takes ~6 min): cached() reads it, `node tools/doll/plan.js --fresh` flies the house again
// and writes it (after a change to FLOORS, lib/beatplan.js or the physics that breaks a room: tools/dolltower.js --check says so).
function cached(o = {}) {
  const fs = require("fs"), zlib = require("zlib"); if (!o.fresh && o.only === undefined && !o.seed && !o.floors && fs.existsSync(FILE)) return JSON.parse(zlib.gunzipSync(fs.readFileSync(FILE)));
  return finish(house(o), o);
}
function finish({ P, floors }, o = {}) {
  const fs = require("fs"), zlib = require("zlib"), out = { header: P.header, pre: P.pre, floors: floors.map(q => ({ F: q.F, seam: q.seam, up: q.up, rooms: q.rooms.map(r => ({ mode: r.mode, v: r.v, way: r.way, cols: r.cols || [], guards: r.r.guards, tight: r.r.tight })) })), end: P.copy() };
  const text = JSON.stringify(out, (k, v) => typeof v === "number" ? +v.toFixed(3) : v); if (!o.floors && !o.seed && o.only === undefined) fs.writeFileSync(FILE, zlib.gzipSync(text, { level: 9 })); return JSON.parse(text);
}

return { foot, fly, inside, attempt, grace, hand, HAND, cached, finish, FILE, floorOf, room, explore, house, columns, column, lava, judge, need, FLOORS, BASES, END, WAYS, SONG, PERIOD, T0, Y0, B, TPS, FLYING, ROOT, row, rng, pick, DOOR, planner };
}
module.exports = planner(DOLL);

if (require.main === module) { const a = process.argv, g = k => { const i = a.indexOf("--" + k); return i > 0 ? +a[i + 1] : undefined; }; (a.includes('--floors') ? module.exports.house : module.exports.cached)({ fresh: a.includes('--fresh'), log: m => console.log(m), floors: g("floors"), seed: g("seed") }); }
