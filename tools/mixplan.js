// tools/mixplan.js -- A SECTION THAT CHANGES INSIDE: a home mode, visits to other modes and one special moment, planned click by click on the song.
//   const MIX = require("./mixplan.js"); MIX.plan({ PERIOD, T0, Y0, sections, seed }) -> { P, parts }       (tools/mixlab.js is a whole level made with it)
//
// Evgeni 2027-01-01: "the sections, even though we have orbs and dashes and stuff, they are still pretty flat ... more variety changes in the gameplay and
// structures, within the sections themselves. Some really special moments, and also ... changing actual game modes more often, inside sections
// themselves, maybe for small times and maybe for bigger ones, as part of the fluid gameplay". Measured the same day (tools/guestmodes.js): 80 of 89
// newer popular levels leave a mode for a median 2 s and come back, 2.4 times a minute; of ours only Breakout did.
// His older verdict holds too (2026-12-23): no stretch of one or two clicks, a join must not eat clicks. So a visit here
//   - is PLAYED: at least VISIT beats and 3+ inputs, the first one within about a second of the gate;
//   - is entered and left IN MOTION: thrown up by a pad, off the end of a ledge, out of a jump; the way out drops him onto a ledge he can see;
//   - goes BACK to the home mode, and the section keeps its colours and its kind of structure, so it still reads as one place.
// A section = { name, home, from, parts: [[what, beats, {row, h, d, in, ...}], ...] }, what = a mode, or a moment (MOMENTS below). `recipe` writes the
// parts for a section that only says its home and its length. Every part starts standing on a ledge and ends standing on one, at a beat and a row
// that are fixed beforehand: so any part can be made again alone, with another seed, and the rest of the level stays as it is.
"use strict";
const { GD } = require("./io.js"), BP = require("../lib/beatplan.js"), DOLL = require("./doll/plan.js");
const B = 30, TPS = 240, AIR = ["ship", "wave", "swing", "ufo"], VISIT = 8;
const rng = DOLL.rng;

// ---- the moments: things that happen once in a section. go(P, b, e, r, x): from the ledge he stands on (row r) at beat b to a ledge at row x before beat e
// (rows from Y0). beats = how long each takes; mode = what he is in it
const MOMENTS = {
  // over, under, over: three slabs hang in one line, he runs along the top of one, the belly of the next, the top of the third
  weave: { beats: 12, mode: "cube", top: 7, go: (b, r, x) => [[b + 0.5, "jump"], [b + 1.25, "blue", { y: r + 5 }], [b + 3, "jump", { y: r + 5, spikes: 1 }], [b + 5, "jump"], [b + 5.75, "blue", { y: r }], [b + 7.5, "jump", { y: r, spikes: 1 }], [b + 9.5, "jump", { y: x }]] },
  // the floor is gone: orb to orb across a hole with nothing under him (which orbs and when is drawn: what carries him over is kept)
  abyss: { beats: 10, mode: "cube", top: 6, tries: 300, go: (b, r, x, R) => { const s = [[b + 0.5, "jump"]], K = ["yellow", "pink", "yellow", "red"]; let t = b + 0.5, last = ""; for (let i = 0; i < 5; i++) { t += [1, 1.5, 1.5, 2][Math.floor(R() * 4)] + (last === "red" ? 0.5 : 0); last = K[Math.floor(R() * 4)]; s.push([t, last, { dx: 10 }]); if (t > b + 7) break; } Object.assign(s[s.length - 1][2], { y: x }); return s; } },
  // time slows down for the widest hole of all: a dash, a hop on an orb, one more dash; back to full speed as he stands again
  glide: { beats: 12, mode: "cube", top: 6, tries: 300, go: (b, r, x, R) => { const q = (...a) => a[Math.floor(R() * a.length)], h1 = q(1.5, 2), t1 = b + q(2, 2.25), t2 = t1 + h1 + q(0.5, 1, 1.5), t3 = t2 + q(0.75, 1, 1.25), h2 = q(1, 1.5, 2); return [[b + 0.3, "0.5x"], [b + 1.25, "jump"], [t1, "dash", { hold: h1, dx: 8 }], [t2, "yellow", { dx: 8 }], [t3, "dash", { hold: h2, y: x, dx: 8 }], [b + 10.25, "1x"]]; } },
  // up a tower in one go: pad, orb, orb, and the top is there
  rocket: { beats: 12, mode: "cube", top: 15, rise: 9, go: (b, r, x) => [[b + 0.5, "jump", { y: r + 1 }], [b + 2, "bigpad"], [b + 3.25, "yellow"], [b + 4.25, "yellow"], [b + 5.25, "pink", { y: x }], [b + 7, "jump", { y: x, spikes: 1 }], [b + 9, "jump", { y: x, spikes: 1 }]] },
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
const standing = (P, r, Y0) => { const s = P.state(); return s.grounded && s.grav > 0 && P.on() && Math.abs(P.on().y - (Y0 + r * B)) < 1; };
// a roof over the first second of a ball or a spider: whoever still holds the button as he changes flips up onto it and stays alive
// (asked for as he changes, built when the whole part is planned: at the height of the first ceiling of the plan if there is one near, never in the plan's way)
const roof = (P, D, mode, y) => { if (mode === "ball" || mode === "spider") P.roofs.push({ x: P.state().x, y, v: P.speedNow }); };
function roofs(P, D, n0) {
  for (const q of P.roofs.splice(0)) { const x0 = q.x - 40, near = P.pads.slice(n0).filter(p => p.dir < 0 && p.x1 > q.x && p.x0 < q.x + q.v * 1.2).sort((u, v) => u.x0 - v.x0)[0], x1 = near ? Math.max(q.x + q.v * 0.3, Math.min(near.x0 + 30, q.x + q.v * 1.2)) : q.x + q.v * 0.9;
    let top = -1e9; for (const p of P.path) if (p.x > x0 - 20 && p.x < x1 + 20 && p.grav > 0) top = Math.max(top, p.y + 15); const y = near && near.y > top - 1 ? near.y : D.Y0 + Math.ceil((Math.max(q.y, top + 20) - D.Y0) / B) * B; P.pad(x0, x1, y, -1, { roof: true }); }
}
// on foot into another mode on foot, or back: on the run, or (in: "jump") out of a jump
function change(P, D, mode, b, F, how) {
  const s = P.state(); if (s.mode === mode) return b; const y = D.row(F.r) + 75, tall = 3;
  if (how === "jump") { const x = P.xAt(b + 0.1) + 60, on = P.on(); P.grow(on, x + 26); P.spikes.push({ x, y: on.y, dir: 1, b }); P.put(BP.O(8, x, on.y + 15, BP.HIDE)); // (the spike: without it he could just run in)
    P.ground([[b + 0.1, "jump", s.mode === "robot" ? { hold: 0.3 } : {}]], b + 0.6, { base: D.Y0 }); P.gate(mode, b + 0.65, { tall }); roof(P, D, mode, P.state().y + 75); P.ground([[P.beatNow() + 0.02, "fall", { y: F.r, x0: 60 }]], b + 2, { base: D.Y0, tail: 0 }); return b + 1.75; }
  P.gate(mode, b + 0.1, { y, tall, floor: P.speedNow * (mode === "spider" ? 0.75 : 0.5) }); roof(P, D, mode, D.row(F.r) + 120); return b + (mode === "spider" ? 1.25 : 1);
}
function into(P, D, mode, b, F, how) { // into the air
  if (how === "spring") { P.ground([[b + 0.5, "pad"]], b + 1, { base: D.Y0 }); P.gate(mode, b + 1.1, { tall: 7 }); return; }
  if (how === "off") { P.ground([["ball", "spider"].includes(P.state().mode) ? [b + 0.5, "fall"] : [b + 0.4, "jump", P.state().mode === "robot" ? { hold: 0.3 } : {}]], b + 0.9, { base: D.Y0 }); P.gate(mode, b + 1.1, { tall: 7 }); return; }
  P.gate(mode, b + 0.3, { y: D.row(F.r + 2.5), tall: 7, slide: mode === "wave" ? b + 1.5 : undefined, floor: 90 });
}
function part(P, D, q, seed) {
  const { what, b, e, r, x, home } = q, M = MOMENTS[what], mode = M ? M.mode : what, air = AIR.includes(mode), F = { k: 0, f: q.f, h: q.h, ex: x, d: q.d, speed: q.speed || "1x", r, upright: mode === "swing", amp: mode === "swing" ? 170 : 0, tame: mode === "ufo" ? 0.6 : 1 }, m0 = P.mark(), R = rng(seed * 7919 + 13); let moves = null; P.why = null; P.roofs = [];
  try {
    let a = b; if (!air) { a = change(P, D, mode, b, F, q.in); if (M) { P.ground(M.go(Math.ceil(a * 2 - 0.05) / 2 === b ? b : Math.ceil(a), r, x, R), e - (home === mode ? 0 : 0.5), { base: D.Y0, tail: 0, win: 0.9 }); moves = [what]; } else { P.upTo(Math.max(P.state().tick, P.tickOf(a) - 2)); moves = D.foot(P, F, mode, seed * 7919 + 13, e - 0.35); } if (!moves) throw 0; }
    else { into(P, D, mode, b, F, q.in); if (mode === "wave") P.upTo(Math.max(P.state().tick, P.tickOf(b + 1.25))); moves = D.fly(P, F, mode, R, e); if (!moves) throw Object.assign(new Error("flight: " + P.why), { plan: true }); if (P.state().grav < 0) throw Object.assign(new Error("ends upside down"), { plan: true });
      const back = q.next || (AIR.includes(home) ? "cube" : home); P.gate(back, P.beatNow() + 0.1, { tall: 7 }); roof(P, D, back, Math.max(P.state().y + 50, D.row(x) + 120)); P.ground([[P.beatNow() + 0.02, "fall", { y: x, x0: 80 }]], e, { base: D.Y0, tail: 0 }); }
    P.ground([], e, { base: D.Y0, tail: 40 }); if (P.state().tick > P.tickOf(e)) throw 0; P.upTo(P.tickOf(e)); if (!standing(P, x, D.Y0)) throw 0; roofs(P, D, m0.len.pads);
  } catch (err) { if (err && !err.plan && !(err instanceof TypeError)) throw err; P.why = err && err.message || "no way"; moves = null; }
  const way = P.back(m0); if (!moves) return null; if (!M && !D.inside(F, { path: way.path.filter(p => p.mode === mode) })) { P.why = "leaves its band"; return null; }
  return Object.assign(way, { moves, seed, mode });
}
// what the part after this one is played as, when that is on foot: a flight ends straight in it (a mode for a single click is what he does not want)
function nextMode(sections, i, j) { const S = sections[i], n = S.parts && (S.parts[j + 1] || (sections[i + 1] && sections[i + 1].parts && sections[i + 1].parts[0])), m = n && (MOMENTS[n[0]] ? MOMENTS[n[0]].mode : n[0]); return m && !AIR.includes(m) ? m : null; }
// how good: enough to press, spread over the time, the whole height, different kinds of click
function worth(P, q, way) {
  const M = MOMENTS[q.what], pr = way.events.filter(e => e.type === "press").map(e => e.tick), secs = (q.e - q.b) * P.period, ts = [P.tickOf(q.b), ...pr, P.tickOf(q.e)]; let gap = 0; for (let i = 1; i < ts.length; i++) gap = Math.max(gap, (ts[i] - ts[i - 1]) / TPS);
  const inputs = pr.length + (q.what === "ship" || q.what === "wave" ? way.events.length - pr.length : 0); if (M) return M.tries ? way.events.length / 2 + (Math.max(...way.path.map(p => p.y)) - Math.min(...way.path.map(p => p.y))) / 150 - gap : 1; if (inputs < 3 || gap > 1.45 || q.what === "ship" && pr.length < 4) return null;
  const late = Math.max(0, (pr[0] - P.tickOf(q.b)) / TPS - 0.75) + Math.max(0, (P.tickOf(q.e) - pr[pr.length - 1]) / TPS - (AIR.includes(q.what) ? 1.3 : 0.65));   // (the wait across a join is this part's end and the next one's start)
  const ys = way.path.map(p => p.y), sp = (Math.max(...ys) - Math.min(...ys)) / 30 / q.h, kinds = {}; for (const k of way.moves) kinds[k] = (kinds[k] || 0) + 1; const want = { cube: 0.62, robot: 0.7, ball: 0.55, spider: 0.52, ship: 0.6, swing: 0.6, ufo: 0.5, wave: 0.5 }[q.what] * (1.15 - 0.3 * q.d);
  if (q.id === "0.0" && (way.moves[0] === "pad" || pr[0] < P.tickOf(q.b + 1.8))) return null; return -late * 2.5 - Math.abs(secs / inputs - want) * 3 + sp * 1.5 - Math.max(0, gap - 1) * 2 + Math.min(5, Object.keys(kinds).length) * 0.35 - Math.max(0, Math.max(...Object.values(kinds)) / way.moves.length - 0.5) * (AIR.includes(q.what) ? 0 : 2);
}
// o: { PERIOD, T0, Y0, sections, seed, pins: {"section.part": nth best}, seeds: {"section.part": seed} = parts already chosen (made in a moment) } -> the whole run
function plan(o) {
  o = { ...o, sections: o.sections.map((S, i) => S.parts ? S : { ...S, parts: recipe(S.home, S.beats, (o.seed || 1) * 31 + i, o.used || (o.used = new Set())) }) }; const Y0 = o.Y0 ?? 600, D = Object.assign(DOLL.planner({ PERIOD: o.PERIOD, T0: o.T0, FLOORS: [], Y0 }), {}), dy = Y0 - D.Y0; if (dy) throw new Error("mixplan: Y0 is " + D.Y0);
  const first = o.sections[0], P = BP.plan({ GD, period: o.PERIOD, t0: o.T0, y: D.row(o.row ?? 8) + 15, speed: o.speed || "1x", mode: "cube", name: "mix" }), parts = []; let b = first.from, r = o.row ?? 8; P.upTo(Math.max(3, P.tickOf(b)));
  o.sections.forEach((S, i) => { const list = S.parts, R = rng((o.seed || 1) * 977 + i);
    list.forEach(([what, n, a = {}], j) => {
      const M = MOMENTS[what], id = i + "." + j, h = a.h || (M ? M.top + 6 : AIR.includes(what) ? 12 : 10), rise = a.to != null ? a.to - r : a.rise ?? (M ? M.rise || 0 : Math.round((R() - 0.5) * 6)), x = r + rise, low = M ? Math.min(r, x) - 3 : Math.min(r, x) - 1 - Math.round((h - 7 - Math.abs(rise)) * R() * 0.6) - (AIR.includes(what) ? 2 : 0);
      const q = { id, section: i, name: S.name, home: S.home, what, b, e: b + n, r, x, f: a.f ?? Math.min(low, r - 1, x - 1), h: Math.max(h, Math.max(r, x) + 5 - low), d: a.d ?? S.d ?? 0.3, in: a.in || (AIR.includes(what) ? (what === "wave" ? "gate" : ["spring", "off"][j % 2]) : a.in), visit: what !== S.home, next: nextMode(o.sections, i, j), moment: !!M }, all = [];
      const air = AIR.includes(what), tries = M ? M.tries || 1 : o.tries || (what === "wave" ? 500 : air ? 24 : 160), keep = o.keep || 10, t0 = Date.now(), why = {};
      const known = (o.seeds || {})[id]; for (const k of [].concat(known ?? [], Array.from({ length: tries }, (_, i) => i + 1 + 1000 * (a.seed || 0)))) { if (all.length >= keep || known != null && k !== known && all.some(q => q.way.seed === known)) break;   // (a seed kept from before; if it no longer fits, a new search)
        const way = part(P, D, q, k); if (!way) { const w = (P.why || "?").replace(/[\d.-]+/g, "#").slice(0, 60); why[w] = (why[w] || 0) + 1; continue; } const v = worth(P, q, way); if (v != null) all.push({ way, v }); else why.dull = (why.dull || 0) + 1; }
      all.sort((u, v) => v.v - u.v); const best = all[Math.min(all.length - 1, (o.pins || {})[id] || 0)];
      if (o.log) o.log(`${id} ${what.padEnd(7)} ${b}-${b + n} row ${r} -> ${x}  ${best ? best.way.moves.join(" ") + "  presses " + best.way.events.filter(z => z.type === "press").length : "NONE " + JSON.stringify(why)}  (${all.length} kept, ${Date.now() - t0} ms)`);
      if (!best) { const err = new Error("mixplan: no way for part " + id + " (" + what + "): " + JSON.stringify(why)); throw err; }
      P.take(best.way); parts.push(Object.assign(q, { moves: best.way.moves, seed: best.way.seed, x0: best.way.path[0].x, x1: P.state().x, n: all.length })); b += n; r = x;
    }); });
  return { P, parts, D };
}
module.exports = { plan, recipe, MOMENTS, GUESTS, AIR, VISIT, B };
