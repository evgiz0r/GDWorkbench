// tools/mixplan.js -- A SECTION THAT CHANGES INSIDE: a home mode, visits to other modes and one special moment, planned click by click on the song.
//   const MIX = require("./mixplan.js"); MIX.plan({ PERIOD, T0, Y0, sections, seed }) -> { P, parts }       (tools/mixlab.js is a whole level made with it)
//
// Evgeni 2027-01-01: "the sections, even though we have orbs and dashes and stuff, they are still pretty flat ... more variety changes in the gameplay and
// structures, within the sections themselves. Some really special moments, and also ... changing actual game modes more often, inside sections
// themselves, maybe for small times and maybe for bigger ones, as part of the fluid gameplay". Measured the same day (tools/guestmodes.js): 80 of 89
// newer popular levels leave a mode for a median 2 s and come back, 2.4 times a minute; of ours only Breakout did.
// His older verdict holds too (2026-12-23): no stretch of one or two clicks, a join must not eat clicks. So a visit here
//   - is PLAYED: at least VISIT beats and 3+ inputs, the first one within about a second of the gate;
//   - is entered and left IN MID-AIR (the same day, on the first version: "we could literally transition into ships or whatever, mid-air and continue the
//     gameplay. As if as without those joins"): the gate hangs in a jump, a fall or a flight, with no ledge to stand on before or after it;
//   - keeps the section's colours and kind of structure, so it still reads as one place.
// A section = { name, home, from, parts: [[what, beats, {h, d, hops, sway, ...}], ...] }, what = a mode, or a moment (MOMENTS below); sections may be short
// without a change or long with many. `recipe` writes the parts for a section that only says its home and its length. Parts are picked left to right,
// each from the height and speed the one before left him with; `seeds` (and the same `seed`) give the same level again in seconds.
"use strict";
const { GD } = require("./io.js"), BP = require("../lib/beatplan.js"), DOLL = require("./doll/plan.js");
const B = 30, TPS = 240, AIR = ["ship", "wave", "swing", "ufo"], VISIT = 8;
const rng = DOLL.rng;

// ---- the moments: things that happen once in a section. go(P, b, e, r, x): from the ledge he stands on (row r) at beat b to a ledge at row x before beat e
// (rows from Y0). beats = how long each takes; mode = what he is in it
// (the same tower on any tempo: how the orbs follow each other is drawn, what brings him up is kept)
const tower = (b, r, x, R, e, p) => { const g = z => Math.round(z / p * 4) / 4, s = [[b + 0.5, "jump", { y: r + any(R, 0, 1) }], [b + 2, "bigpad"]]; let t = b + 2; for (let i = any(R, 2, 3); i >= 0; i--) { t += g(any(R, 0.3, 0.4, 0.5)); s.push([t, i ? any(R, "yellow", "red") : any(R, "yellow", "pink")]); } s[s.length - 1][2] = { y: x }; for (t = Math.ceil((t + g(0.6)) * 2) / 2; t < e - 1; t += any(R, 1.5, 2)) s.push([t, "jump", { y: x, spikes: 1 }]); return s; };
const MOMENTS = {
  // over, under, over: three slabs hang in one line, he runs along the top of one, the belly of the next, the top of the third
  weave: { beats: 12, mode: "cube", top: 7, go: (b, r, x) => [[b + 0.5, "jump"], [b + 1.25, "blue", { y: r + 5 }], [b + 3, "jump", { y: r + 5, spikes: 1 }], [b + 5, "jump"], [b + 5.75, "blue", { y: r }], [b + 7.5, "jump", { y: r, spikes: 1 }], [b + 9.5, "jump", { y: x }]] },
  // the floor is gone: orb to orb across a hole with nothing under him (which orbs and when is drawn: what carries him over is kept)
  abyss: { beats: 10, mode: "cube", top: 6, tries: 300, go: (b, r, x, R, e, p) => { const g = z => Math.round(z / (p || 1 / 3) * 4) / 4, s = [[b + 0.5, "jump"]], K = ["yellow", "pink", "yellow", "red"]; let t = b + 0.5, last = ""; for (let i = 0; i < (p ? 9 : 5); i++) { t += g([1 / 3, 0.5, 0.5, 2 / 3][Math.floor(R() * 4)]) + (last === "red" ? 0.5 : 0); last = K[Math.floor(R() * 4)]; s.push([t, last, { dx: 10 }]); if (t > (p ? e - 3 : b + 7)) break; } Object.assign(s[s.length - 1][2], { y: x }); return s; } },
  // out of one flight and into the next without ever touching the ground, and time slows down for it: a dash, a hop on an orb, one more dash, an orb out
  glide: { beats: 9, mode: "cube", top: 8, tries: 2000, most: 30, live: true, go: (b, r, x, R, e, p) => { const t1 = b + any(R, ...p ? [0.75] : [], 1, 1.25, 1.5), h1 = any(R, 1.5, 2), t2 = t1 + h1 + any(R, 0.5, 0.75), t3 = t2 + any(R, ...p ? [0.5] : [], 0.75, 1, 1.25, 1.5), h2 = any(R, 1, 1.5, 2, ...p ? [2.5] : []), t4 = t3 + h2 + any(R, 0.5, 0.75); if (t4 > e - 0.75 || t4 < e - 1.75) no("time"); return [[b + 0.5, "0.5x"], [t1, "dash", { hold: h1, dx: 8 }], [t2, any(R, "yellow", "red"), { dx: 8 }], [t3, "dash", { hold: h2, dx: 8 }], [t4, "yellow", { dx: 8 }], [t4 + 0.25, "1x"]]; } },
  // up a tower in one go: pad, orb, orb, and the top is there
  rocket: { beats: 12, mode: "cube", top: 15, rise: 9, go: (b, r, x, R, e, p) => p ? tower(b, r, x, R, e, p) : [[b + 0.5, "jump", { y: r + 1 }], [b + 2, "bigpad"], [b + 3.25, "yellow"], [b + 4.25, "yellow"], [b + 5.25, "pink", { y: x }], [b + 7, "jump", { y: x, spikes: 1 }], [b + 9, "jump", { y: x, spikes: 1 }]] },
};

// ---- a section from its home and length alone: home, a short visit, home, the moment, home, a long visit, home. used: what the level had already
const GUESTS = { cube: ["ship", "ball", "ufo", "wave", "spider", "robot", "swing"], robot: ["ufo", "ball", "ship", "spider", "wave"], ball: ["wave", "cube", "ship", "spider"], spider: ["wave", "cube", "ufo", "ball"], ship: ["cube", "wave", "ball", "robot"], ufo: ["cube", "ball", "wave"], wave: ["cube", "ball", "ship"], swing: ["cube", "ball", "robot"] };
function recipe(home, beats, seed, used = new Set()) {
  const R = rng(seed), fresh = list => { const a = list.filter(q => !used.has(q)), l = a.length ? a : list, q = l[Math.floor(R() * l.length)]; used.add(q); return q; }, out = [[home, 12]]; let left = beats - 12;
  const g = () => fresh(GUESTS[home]), body = n => out.push([home, n]), last = () => out[out.length - 1];
  if (left >= 16) { out.push([g(), VISIT + 2 * Math.floor(R() * 2)]); left -= last()[1]; body(8); left -= 8; }
  if (left >= 20) { const m = fresh(Object.keys(MOMENTS)); out.push([m, MOMENTS[m].beats]); left -= last()[1]; body(8); left -= 8; }
  if (left >= 20) { out.push([g(), 12]); left -= 12; body(8); left -= 8; }
  last()[1] += left; return out;
}

// ---- the parts
// a roof over the landing of a ball or a spider: whoever still holds the button as he comes down flips up onto it and stays alive
// (asked for as he lands, built when the whole part is planned: at the height of the first ceiling of the plan if there is one near, never in the plan's way)
const roof = (P, D, mode, y) => { if (mode === "ball" || mode === "spider") P.roofs.push({ x: P.state().x, y, v: P.speedNow }); };
function roofs(P, D, n0) {
  for (const q of P.roofs.splice(0)) { const x0 = q.x - 40, near = P.pads.slice(n0).filter(p => p.dir < 0 && p.x1 > q.x && p.x0 < q.x + q.v * 1.2).sort((u, v) => u.x0 - v.x0)[0], x1 = near ? Math.max(q.x + q.v * 0.3, Math.min(near.x0 + 30, q.x + q.v * 1.2)) : q.x + q.v * 0.9;
    let top = -1e9; for (const p of P.path) if (p.x > x0 - 20 && p.x < x1 + 20 && p.grav > 0) top = Math.max(top, p.y + 15); const y = near && near.y > top - 1 ? near.y : D.Y0 + Math.ceil((Math.max(q.y, top + 20) - D.Y0) / B) * B; P.pad(x0, x1, y, -1, { roof: true }); }
}
const any = (R, ...a) => a[Math.floor(R() * a.length)], no = m => { throw Object.assign(new Error(m), { plan: true }); };
// HE COMES IN THROUGH THE AIR: the gate hung in the middle of a throw, a fall or a flight, and there is no ledge waiting behind it. On foot something
// has to catch him: an orb, a dash, a pad he falls into, or the next piece of ground, and he goes on from there. -> the beat the rest starts at
function caught(P, D, mode, b, q, R) {
  const foot = mode === "cube" || mode === "robot", how = q.in || (foot ? any(R, "orb", "orb", "dash", "land") : mode === "ball" ? any(R, "land", "land", "orb") : "land"), low = [q.f + 2, q.r - 1], y = Math.max(low[0], q.r - 1 - Math.floor(R() * 5)), t = b + any(R, 1, 1.25, 1.5), kind = mode === "ball" ? "yellow" : any(R, "yellow", "yellow", "pink", "red");
  if (how === "orb") P.ground([[t, kind, { y, dx: 6 }]], t + 3.5, { base: D.Y0, tail: 0 }); else if (how === "dash") { const l = any(R, 1, 1.5, 2); P.ground([[t, "dash", { hold: l, y, dx: 6 }]], t + l + 3, { base: D.Y0, tail: 0 }); } else P.ground([[P.beatNow() + 0.02, "fall", { y, x0: 75 }]], b + 3, { base: D.Y0, tail: 0 });
  roof(P, D, mode, P.on().y + 105); return [how === "orb" ? kind : how];
}
// AND HE LEAVES THROUGH THE AIR: off a jump, a pad or an orb, and the next gate hangs at any point of that throw. u = when it begins
function leaves(mode, e, R) {
  const J = mode === "robot" ? { hold: any(R, 0.3, 0.6) } : {}, g = any(R, 0.5, 0.75, 1, 1.5);
  if (mode === "ball") return any(R, { u: e - g - 0.25, k: "pad", s: u => [[u, "pad"]] }, { u: e - 1 - g, k: "yellow", s: u => [[u, "fall"], [u + 1, "yellow"]] }, { u: e - 0.75 - g, k: "blue", s: u => [[u, "jump"], [u + 0.75, "blue"]] });
  if (mode === "spider") return any(R, { u: e - g - 0.25, k: "pad", s: u => [[u, "pad"]] }, { u: e - 1 - g, k: "yellow", s: u => [[u, "fall"], [u + 1, "yellow"]] });
  return any(R, { u: e - g, k: "jump", s: u => [[u, "jump", J]] }, { u: e - 1 - g, k: "yellow", s: u => [[u, "jump", J], [u + 1, any(R, "yellow", "pink", "red")]] }, { u: e - g - 0.25, k: "pad", s: u => [[u, "pad"]] });
}
// a stretch on foot that never touches the ground: orb to orb, a dash between them, and out through the next gate
function hops(P, D, mode, b, e, R) { const s = []; let t = b + any(R, 1, 1.25, 1.5), last = ""; while (t < e - 0.4) { const k = any(R, ...["yellow", "yellow", "pink", "red", "dash"].filter(q => q !== last || q === "yellow")), h = k === "dash" ? any(R, 1, 1.5) : 0; if (t + h > e - 0.25) break; s.push([t, k, h ? { hold: h, dx: 6 } : { dx: 6 }]); last = k; t += h + any(R, 1, 1, 1.5, 1.5, 2); } if (s.length < 3) no("too few"); P.ground(s, e, { base: D.Y0, tail: 0 }); return s.map(q => q[1]); }
// a flight from wherever he is to wherever the next gate finds him (wave: straight legs of half beats; the rest: turn to turn, high and low by turns)
// F.told (o.deep): the path says when to click (Evgeni 2027-01-02 on GDLM 141: "a lot of spam there, which is fake CPS ... just some forced way to make a path"): never two half-beat legs of a wave in a row, a
// ship lets a beat go by between two changes. GDLM 143 went from 29% of its flying inputs his own rhythm to under 10% (lib/rating.js told).
function flight(P, D, F, mode, R, e) {
  const b0 = P.beatNow(), lo = F.f + (mode === "wave" ? 2.2 : 2.9), hi = F.f + F.h - (mode === "wave" ? 2.6 : 3.4);
  if (mode === "wave") { const step = P.speedNow * P.period * 0.5, legs = []; let t = Math.ceil(b0 * 2 + (P.speedNow > 380 ? 0.5 : 1.2)) / 2, y = P.state().y - (t - b0) * 2 * step, dir = 1, g = 0, short = false; legs.push([t, "d"]); if (y < D.row(lo - 0.6)) no("wave starts too low");
    while (t < e - 1e-6 && g++ < 60) { const room = dir > 0 ? D.row(hi + 0.8) - y : y - D.row(lo - 0.6), most = Math.min(Math.floor(room / step + 0.15), Math.round((e - t) * 2)); if (most < 1) no("wave has no room"); const least = F.told && short && !(F.figs && F.figs[0] === "tunnel" && P.speedNow <= 380) ? 2 : 1, n = Math.min(most, Math.max(least, (F.told ? 1.35 : 1) + Math.floor(R() * R() * 4 * (1.25 - F.d * 0.5)) | 0)); if (n < least) no("two short legs"); short = n < 2; t += n / 2; y += dir * n * step; legs.push([t, dir > 0 ? "u" : "d"]); dir = -dir; } if (F.figs && F.figs[0] === "tunnel" && legs.filter((l, i) => i && l[0] - legs[i - 1][0] < 0.6).length > 5) no("all short legs"); if (legs.length < (F.told ? 4 : 5)) no("few legs"); if (dir < 0) no("lets go in the gate"); const x0 = P.state().x, g0 = P.path.length; P.wave(legs); if (F.figs) { const z = { x0: x0 + 0.5 * P.speedNow, mouth: true, x1: P.state().x, ms: F.figs[0] === "tunnel" ? 58 : 75, ...NEAR.wave, fig: F.figs[0] }; if (F.figs[0] === "cave") { z.far = CAVE; z.bumps = []; const q = P.path.slice(g0); for (let k = 8; k + 8 < q.length; k++) { const u = q[k].y - q[k - 8].y, v = q[k + 8].y - q[k].y; if (u * v < 0 && !z.bumps.some(c => Math.abs(c.x - q[k].x) < 60)) z.bumps.push({ x: q[k].x, w: any(R, 20, 60, 100), side: u > 0 ? -1 : 1 }); } } P.zones.push(z); } return legs.map(l => l[1]); }
  if (F.figs) return figures(P, D, F, mode, R, e);
  const y1 = P.state().y + 54 * (P.state().vy || 0) * 0.3, way = [[b0, P.state().y], [b0 + 1, y1]], mid = (lo + hi) / 2, amp = (0.6 + 0.35 * F.d) * F.tame; let b = b0 + 1, up = y1 < D.row(mid);
  while (b < e - 1.2) { b += pickOne(R, mode === "ufo" ? [[1.5, 2], [2, 2]] : [[1, F.d], [1.5, 2 + F.d], [2, 2 - F.d]]); if (b > e - 0.4) break; const half = (hi - lo) / 2 * Math.min(1, amp * (mode === "ufo" ? 0.35 + 1.1 * R() : 0.6 + 0.7 * R())); way.push([b, D.row(mid + (up ? half : -half))]); up = !up; }
  way.push([e, F.high > 1 ? D.row(hi - R()) : D.row(mid + (up ? 0.3 : -0.3) * (hi - lo) * R())]); P.fly(mode, e, { way, tol: 16, amp: F.amp || 130, gap: F.told && mode === "ship" ? 1 : 0.5, endV: 0.6, quiet: 1, beam: 260, ...(F.upright ? { endGrav: 1 } : {}) }); return way.slice(1).map(() => "turn");
}
// FIGURES: a flight as a row of different things to fly, each with walls of its own (q.figs, e.g. ["tunnel", "cave"]; Evgeni 2027-01-02 on GDLM 143: "the swing and the ship
// sections are probably the most repetitive and boring. You basically just fly in the middle and click a bit", "way too open ... sometimes claustrophobic", "no bigger structures",
// "variants in patterns, in smaller sections"). tools/leastclicks.js measured it: 2-3 clicks were enough for a ship part of 5, in a room 10 rows high. What each is:
//   tunnel  a low, bent pipe: small steps, the walls right at him        slalom  high and low by turns, as far as the time allows, the walls follow close: teeth as big as houses
//   shaft   one long way up or down in steps                              cave    a wide open place with great pillars in it, standing and hanging, each to be flown round
//   deck    down onto a ledge under a lid, along it, and off again        ladder  (ufo) up a stair, tap by tap, and a drop
const NEAR = { ship: { reach: 30, lo: 5, hi: 5 }, swing: { reach: 44, lo: 20, hi: 20 }, ufo: { reach: 34, lo: 11, hi: 11 }, wave: { reach: 18, lo: 3, hi: 3 } }, CAVE = { reach: 170, lo: 120, hi: 120 };
function figures(P, D, F, mode, R, e) {
  const b0 = P.beatNow(), figs = F.figs, y0 = P.state().y, vy = P.state().vy || 0, fast = mode === "ship" && vy < -1 || mode === "swing", deep = mode !== "swing" || y0 > D.row(7), t0 = mode === "swing" ? (deep ? 1.75 : 1) : fast ? Math.max(0.75, -vy / 24 / P.period) : 0.75, dip = mode === "swing" ? (deep ? 22 * vy - 100 : 12 * vy - 30) : fast ? -1.2 * vy * vy : 54 * vy * 0.25, way = [[b0, y0], [b0 + t0, y0 + dip]], cuts = [b0], lands = [], n = figs.length, top = D.row(22), low = Math.min(D.row(3), y0 + dip - 20), quick = P.speedNow > 380 ? 1 : 0;
  let b = b0 + t0, y = way[1][1]; if (fast && mode !== "swing") { b += 0.75; way.push([b, y]); } let up = y < D.row(12); const to = (db, dy, flat) => { b += db; y = Math.max(low, Math.min(top, y + dy)); way.push([b, y]); if (flat) { b += flat; way.push([b, y]); } };
  figs.forEach((f, i) => { const end = b0 + (e - b0) * (i + 1) / n, t1 = i === n - 1 ? e - 1 : end - 0.25, room = () => t1 - b; if (i) cuts.push(b);
    if (f === "deck") { const gy = Math.max(low, y - B * any(R, 2, 3, 4)), a = b + any(R, 1.5, 2, 2.5), l = Math.min(any(R, 1.5, 2, 2.5), t1 - a - 1); if (l < 1) no("no time for a deck"); way.push([a, gy + 15], [a + l, gy + 15]); lands.push([a, a + l, gy, 84, 0.16]); b = a + l; y = gy + 15; up = true; to(1.5, B * any(R, 3, 4)); up = false; }
    if (f === "shaft") { const dir = y > D.row(13) ? -1 : 1, goal = y + dir * B * any(R, 5, 7, 9, 11, 13), m = Math.max(2, Math.floor(room() / 2)), dy = (goal - y) / m; for (let k = 0; k < m && room() > 1.2; k++) to(1.25, k ? dy : dy * 0.6, 0.5); up = dir < 0; }
    while (room() > 0.9) { const s = up ? 1 : -1; up = !up;
      if (f === "tunnel") to(any(R, 1, 1, 1.5), s * B * any(R, 1.5, 2, 2.5), R() < 0.3 && room() > 2.4 ? 0.5 : 0);
      else if (f === "ladder") { if (s > 0) to(any(R, 1.5, 2, 2.5), B * any(R, 3, 4, 5)); else to(1.5, -B * any(R, 2, 3)); }
      else if (f === "cave") to(any(R, 1.5, 2, 2), s * B * (mode === "ufo" ? any(R, 2, 3) : any(R, 3.5, 4.5, 5.5)));
      else if (f === "shaft") to(any(R, 1.5, 2), s * B * any(R, 1, 1.5, 2, 2.5));
      else to(any(R, ...mode === "swing" ? [1, 1.5, 1.5, 2] : [1, 1.5, 1.5, 2]), s * B * (mode === "ufo" ? any(R, 2, 3) : any(R, 2.5, 3.5, 4.5))); } });
  if (F.lift && y < D.row(10)) { const up1 = Math.min(210, D.row(10) - y), m0 = way[2] ? way[2][0] : b0; for (const q of way.slice(2)) q[1] += up1 * (q[0] - m0) / (e - m0); y += up1 * (b - m0) / (e - m0); }
  cuts.push(e); const gE = F.high > 1 ? D.row(17) : F.lift ? Math.max(y, Math.min(D.row(13), y + 130)) : y + (up ? 1 : -1) * 20;   /* lift: out higher up, before hops from orb to orb or near the bottom of the world */ way.push([e, gE]); const xs = cuts.map(t => P.xAt(t)), g0 = P.path.length, N = NEAR[mode], pipe = figs.includes("tunnel");
  P.fly(mode, e, { way, tol: mode === "ship" ? (pipe ? 10 : 12) : mode === "swing" ? 22 : 14, amp: F.amp || 95, gap: mode === "ship" && !pipe || mode === "swing" && figs.includes("cave") ? 1 : 0.5, cost: pipe && mode === "ship" ? 0.3 : mode === "swing" ? 1.6 : 0.3, off: 0.05, endV: 0.6, quiet: 1, beam: 260, since: mode === "ship" ? (vy < -1 ? 0.5 : 0) : mode === "ufo" && vy < -1 ? 0.5 : deep ? -0.5 : 0.1, ...(lands.length ? { lands } : {}), ...(F.upright ? { endGrav: 1 } : {}) });
  // the walls: near him in all of them but a cave; there a pillar stands under every height of his way and hangs over every low
  figs.forEach((f, i) => { const z = { x0: xs[i] + (i ? 0 : 0.4 * P.speedNow), x1: xs[i + 1], mouth: !i, ms: f === "tunnel" ? 58 : 75, ...N, fig: f }; if (f === "tunnel") { z.lo = z.hi = N.lo + 4; }
    if (f === "cave") { z.far = CAVE; z.bumps = []; const q = P.path.slice(g0), W = 34; for (let k = W; k + W < q.length; k++) { const u = q[k].y - q[k - W].y, v = q[k + W].y - q[k].y, side = u > 4 && v <= 0 || u >= 0 && v < -4 ? -1 : u < -4 && v >= 0 || u <= 0 && v > 4 ? 1 : 0; if (side && q[k].x > z.x0 && q[k].x < z.x1 && !z.bumps.some(c => Math.abs(c.x - q[k].x) < 120)) z.bumps.push({ x: q[k].x + 8, w: any(R, 20, 50, 90, 120), side }); } }
    P.zones.push(z); });
  return way.slice(1).map((q, i) => figs[Math.min(n - 1, Math.floor(i / way.length * n))]);
}
// on foot the same: how near the walls come. vast = they are out of sight, he goes over nothing; tight = a passage just high enough for what he does in it
const SPACE = { tight: { reach: 60, lo: 24, hi: 36 }, low: { reach: 80, lo: 40, hi: 50 }, vast: { reach: 50, lo: 24, hi: 40, far: { reach: 170, lo: 230, hi: 250 }, bumps: [] } };
const pickOne = (R, menu) => { let t = 0; for (const [, w] of menu) t += w; let u = R() * t; for (const [q, w] of menu) if ((u -= w) <= 0) return q; return menu[0][0]; };
// one part: from where the last one left him (in the air, just through the gate; or standing, when he stays what he is) to the next gate, or to a ledge
function part(P, D, q, seed) {
  const { what, b, e, r, x } = q, M = MOMENTS[what], mode = M ? M.mode : what, air = AIR.includes(mode), R = rng(seed * 7919 + 13), m0 = P.mark(), live = !P.state().grounded; let moves = [], X0 = 0; P.why = null; P.roofs = [];
  const F = { k: 0, f: q.f, h: q.h, ex: x, d: q.d, speed: (q.speed ? BP.V[q.speed] : P.speedNow) > 380 ? "2x" : "1x", r, upright: mode === "swing", amp: mode === "swing" ? 170 : 0, tame: mode === "ufo" ? 0.6 : 1, sway: q.sway, high: q.high, told: q.told, figs: q.figs, like: q.like, fast: q.fast, lift: q.lift };
  try {
    if (P.state().mode !== mode) no("is no " + mode + " yet"); X0 = P.state().x; if (q.speed && Math.abs(P.speedNow - BP.V[q.speed]) > 1) P.speed(q.speed, P.beatNow() + 0.04);   // (a part may bring its own speed: the gate hangs right behind his)
    if (air) moves = flight(P, D, F, mode, R, e);
    else if (M) { let a = b; if (live && !M.live) { moves = caught(P, D, mode, b, { ...q, in: "land" }, R); a = Math.ceil(P.beatNow() * 2 + 0.3) / 2 - 0.5; } const r1 = live && !M.live ? Math.round((P.on().y - D.Y0) / B) : r, L = q.out && !M.live ? leaves(mode, e, R) : null; if (M.live && !live) no("has to come through the air"); P.ground(M.go(a, r1, r1 + (M.rise || q.rise || 0), R, e, P.deep && P.period), L ? L.u : M.live ? e : e - 0.5, { base: D.Y0, tail: 0, win: 0.9 }); moves = moves.concat(what); if (L) { P.ground(L.s(L.u), e, { base: D.Y0, tail: 0 }); moves.push(L.k); } }
    else if (q.hops) moves = hops(P, D, mode, b, e, R);
    else { if (q.wait) { P.ground([], b + q.wait, { base: D.Y0, tail: 0 }); P.upTo(P.tickOf(b + q.wait)); } if (live) moves = caught(P, D, mode, b, q, R); const L = q.out ? leaves(mode, e, R) : null, to = (L ? L.u : e - 0.35) - (q.mini ? 0.9 : 0); if (q.mini) { P.ground([[P.beatNow() + 0.3, "mini"]], P.beatNow() + 0.9, { base: D.Y0, tail: 0 }); moves = moves.concat("mini"); } if (to < P.beatNow() + 1) no("no time left"); const m = D.foot(P, F, mode, seed * 7919 + 13, to); if (!m) no(P.why || "on foot"); moves = moves.concat(m); if (q.mini) P.ground([[P.beatNow() + 0.15, "big"]], L ? L.u : e - 0.2, { base: D.Y0, tail: 0 });
      if (L) { P.ground(L.s(L.u), e, { base: D.Y0, tail: 0 }); moves.push(L.k); } }
    if (P.state().tick > P.tickOf(e) + 30) no("too late");
    if (q.out) { if (P.state().grounded && !air) no("back on the ground"); P.upTo(P.tickOf(e) - 2); if (P.state().grav < 0) no("upside down"); P.gate(q.out, e, { tall: 9 }); P.gates[P.gates.length - 1].mid = true; if (P.state().grounded) no("gate on the ground"); if (P.deep && M && M.live && P.state().y < D.row(2)) no("comes out too low"); }
    else { P.ground([], e, { base: D.Y0, tail: 40 }); P.upTo(P.tickOf(e)); if (!P.state().grounded || P.state().grav < 0) no("does not stand"); }
    roofs(P, D, m0.len.pads); if (!air && q.space) P.zones.push({ x0: X0, x1: P.state().x, ...SPACE[q.space] });
  } catch (err) { if (!(err && err.plan) && !(err instanceof TypeError)) throw err; P.why = err.message; moves = null; }
  const way = P.back(m0); if (!moves) return null; if (way.path.some(p => p.y < D.row(-5) || p.y > D.row(30))) { P.why = "too low or too high"; return null; } if (air && !F.figs && !D.inside(F, { path: way.path.filter(p => p.mode === mode) })) { P.why = "leaves its band"; return null; }
  return Object.assign(way, { moves, seed, mode });
}
// how good: enough to press, spread over the time, the whole height, different kinds of click
function worth(P, q, way) {
  const v = value(P, q, way); return v == null ? v : v - Math.max(0, Math.abs((way.end.s.y - 300) / 30 - (q.high > 1 ? 17 : q.high ? 14 : 12)) - 2) * (q.high || (MOMENTS[q.what] || {}).live ? 1.5 : 0.35); }   // (and where it leaves him: not at the bottom of the world)
function value(P, q, way) {
  const M = MOMENTS[q.what], pr = way.events.filter(e => e.type === "press").map(e => e.tick), secs = (q.e - q.b) * P.period, ts = [P.tickOf(q.b), ...pr, P.tickOf(q.e)]; let gap = 0; for (let i = 1; i < ts.length; i++) gap = Math.max(gap, (ts[i] - ts[i - 1]) / TPS);
  const inputs = pr.length + (q.what === "ship" || q.what === "wave" ? way.events.length - pr.length : 0); if (M) return M.tries ? way.events.length / 2 + (Math.max(...way.path.map(p => p.y)) - Math.min(...way.path.map(p => p.y))) / 150 - gap : 1; if (inputs < 3 || gap > 1.45 || q.what === "ship" && pr.length < (q.told ? 3 : 4)) return null;
  const late = Math.max(0, (pr[0] - P.tickOf(q.b)) / TPS - 0.75) + Math.max(0, (P.tickOf(q.e) - pr[pr.length - 1]) / TPS - (AIR.includes(q.what) ? 1.3 : 0.65));   // (the wait across a join is this part's end and the next one's start)
  const ys = way.path.map(p => p.y), sp = (Math.max(...ys) - Math.min(...ys)) / 30 / q.h, kinds = {}; for (const k of way.moves) kinds[k] = (kinds[k] || 0) + 1; const want = { cube: 0.62, robot: 0.7, ball: 0.55, spider: 0.52, ship: 0.6, swing: 0.6, ufo: 0.5, wave: 0.5 }[q.what] * (1.15 - 0.3 * q.d);
  if (q.id === "0.0" && (way.moves[0] === "pad" || pr[0] < Math.min(P.tickOf(2.2), 1.4 * TPS))) return null; return -late * 2.5 - Math.abs(secs / inputs - want) * 3 + sp * 1.5 - Math.max(0, gap - 1) * 2 + Math.min(5, Object.keys(kinds).length) * 0.35 - Math.max(0, Math.max(...Object.values(kinds)) / way.moves.length - 0.5) * (AIR.includes(q.what) ? 0 : 2);
}
// o: { PERIOD, T0, Y0, sections, seed, seeds: {"section.part": seed} = parts chosen before (made in a moment), vet(P, parts) -> [] or what is wrong so far }
// Nothing stands still between two parts, so each starts from wherever the one before it ended: they are chosen from left to right, the best first,
// and `vet` may send one back (a click that can be left out, a tight one, an unfair gate) before the next is planned on top of it.
function plan(o) {
  const Y0 = 300, D = DOLL.planner({ PERIOD: o.PERIOD, T0: o.T0, FLOORS: [] }), list = [], used = new Set(); o.sections.forEach((S, i) => { let b = S.from; (S.parts || recipe(S.home, S.beats, (o.seed || 1) * 31 + i, used)).forEach(([what, n, a = {}], j) => { list.push({ id: i + "." + j, section: i, name: S.name, home: S.home, what, b, e: b + n, a, d: a.d ?? S.d ?? 0.3, moment: !!MOMENTS[what], visit: what !== S.home }); b += n; }); });
  const modeOf = q => MOMENTS[q.what] ? MOMENTS[q.what].mode : q.what, P = BP.plan({ GD, period: o.PERIOD, t0: o.T0, y: D.row(o.row ?? 8) + 15, speed: "1x", mode: "cube", name: "mix" }), parts = []; P.airy = true; P.deep = o.deep; P.upTo(3); P.ground([], list[0].b, { base: D.Y0 }); P.upTo(Math.max(3, P.tickOf(list[0].b)));
  const marks = []; let back = 0; const tried = {}, stuck = {};
  for (let k = 0; k < list.length; k++) { const q = list[k], M = MOMENTS[q.what], R = rng((o.seed || 1) * 977 + k * 31), nx = list[k + 1], r = Math.round((P.state().y - 15 - D.Y0) / B), air = AIR.includes(q.what), mid = o.mid ?? 12, h = q.a.h || (M ? M.top + 6 : air ? 12 : 11);
    const rise = q.a.rise ?? Math.round((mid - r) * 0.5 + (R() - 0.5) * 5), x = Math.max(6, r + rise), f = q.a.f ?? (air ? Math.round((r + Math.max(8, Math.min(18, r + rise))) / 2 - h / 2) : Math.min(r, x) - (P.state().grounded ? 3 : 7));
    Object.assign(q, { r, x, told: o.deep, rise: q.a.rise, f: air ? Math.min(f, r - (q.what === "wave" ? (q.a.speed ? BP.V[q.a.speed] : P.speedNow) > 380 ? 7 : 6 : !o.deep ? 2 : q.what === "swing" ? 4 : k && list[k - 1].moment ? 5 : 2)) : f, h: air ? h : Math.max(h, Math.max(r, x) + 5 - f), in: q.a.in, hops: q.a.hops, sway: q.a.sway, speed: q.a.speed, figs: q.a.figs, space: q.a.space, like: q.a.like, fast: q.a.fast, mini: q.a.mini, mass: q.a.mass, zoom: q.a.zoom, wait: q.a.wait, lift: q.a.lift, high: nx && ((MOMENTS[nx.what] || {}).live ? 2 : nx.a.hops ? 1 : 0), out: nx && modeOf(nx) !== modeOf(q) ? modeOf(nx) : null });
    const known = (o.seeds || {})[q.id], tries = M ? M.tries || (o.deep ? 400 : 60) : o.tries || (q.what === "wave" ? 300 : air ? (q.figs ? 160 : 16) : q.hops || !k ? 900 : o.deep ? 800 : 260), all = [], why = {}, t0 = Date.now();
    const go = s => { const way = part(P, D, q, s); if (!way) { if (process.env.WHY === q.id) console.log("   ", s, P.why); const w = (P.why || "?").replace(/[\d.-]+/g, "#").slice(0, 60); why[w] = (why[w] || 0) + 1; return; } let v = worth(P, q, way); if (v != null && o.novel && !air && !M) for (const z of parts) if (z.what === q.what) v -= o.novel * [0, 1, 2, 3].filter(i => way.moves[i] && way.moves[i] !== "land" && way.moves[i] === z.moves[i]).length; if (v != null) all.push({ way, v }); else why.dull = (why.dull || 0) + 1; };
    if (known != null) go(known); const kept = all.length > 0; if (!kept) for (let s = 1 + 1000 * (tried[k] || 0); s <= tries + 1000 * (tried[k] || 0) && all.length < (o.keep || 30); s++) go(s);
    all.sort((u, v) => v.v - u.v); let best = null, n = 0; marks[k] = P.mark();
    for (const c of all) { P.take(c.way); parts.push(Object.assign(q, { moves: c.way.moves, seed: c.way.seed, x0: c.way.path[0].x, x1: P.state().x })); const bad = o.vet && !kept ? o.vet(P, parts) : []; if (!bad.length) { best = c; break; } n++; if (o.log === 2 || o.debug) console.log("   ", q.id, c.way.seed, bad.join(" "), process.env.WHY ? c.way.moves.join(" ") : ""); for (const w of bad) { const z = w.replace(/[\d.-]+/g, "#"); why[z] = (why[z] || 0) + 1; } parts.pop(); P.back(marks[k]); if (n >= (M && M.most || o.most || 14)) break; }
    if (o.log) console.log(`${q.id} ${q.what.padEnd(7)} ${q.b}-${q.e} row ${r} -> ${best ? Math.round((P.state().y - 15 - D.Y0) / B) : "?"}  ${best ? best.way.moves.join(" ") + "  presses " + best.way.events.filter(z => z.type === "press").length + " seed " + best.way.seed : "NONE"} ${JSON.stringify(why)}  (${all.length} kept, ${n} sent back, ${Date.now() - t0} ms)`);
    if (!best) { back = stuck[k] = (stuck[k] || 0) + 1; if (back > (o.backs || 12) || !k) no(`mixplan: no way for part ${q.id} (${q.what}): ${JSON.stringify(why)}`); // the part before it takes another way, and this one starts from there
      const n1 = back % 4 === 0 && k > 1 ? 2 : 1; for (let i = 0; i < n1; i++) { parts.pop(); tried[k - 1 - i] = (tried[k - 1 - i] || 0) + 1; if (o.seeds) delete o.seeds[list[k - 1 - i].id]; } P.back(marks[k - n1]); k -= n1 + 1; } }   // (every fourth time the one before that too)
  return { P, parts, D };
}
module.exports = { plan, recipe, MOMENTS, GUESTS, AIR, VISIT, B };
