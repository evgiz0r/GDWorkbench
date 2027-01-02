// require("./flyphrases.js") -- PHRASES AND STRUCTURES FOR THE FLYING GENERATORS (tools/smoothfly.js swing, tools/smoothship.js ship).
//
// Evgeni 2026-12-23 on the full Hellgate: "the ship looks a bit too open at many times. It's not bad, but it's lacking some variety
// or something", "the swing is not swingy enough yet", "more holds/releases in ship/wave", "these random saws in the ship also look
// meh". A corridor that does one thing for its whole length is a pipe, however smooth. So a flying piece is cut into PHRASES of
// 1-2 s, each with one idea (big sweeps, an open hall with things to fly round, a tight flutter), never the same idea twice running,
// and each phrase has ONE structure shape of its own that grows out of the wall at the turns of the flight.
//   cut(R, W, menu)        -> [{k, a, b, shape}] covering columns 0..W; menu = [{k, w: [min, max] columns, odds, first: false}]
//     cut(R, W, menu, {again: 0-1}): how often a phrase comes back after the one between them (A B A, A B A B), as wide as it was, .same = the
//     index of the first one: the generator flies it at the same heights with the same structures (Evgeni 2026-12-23: "small repetitions
//     ... similar gameplays reappears"). Never a third time.
//   turnsOf(path, dx)      -> [{c, up, y}] the tops (up: the player goes over something) and bottoms of a flight
//   echo(q)                -> the switches that fly a returning phrase along the first one's line
//   structures(q)          -> the structures drawn into q.G (rows of letters, top row first) at q.spots, clear of the flight by q.air
//   SHAPES                 the outlines: tower, steps, cap, diamond, peak, twins, post
// Test: node tests/flyphrases.js
"use strict";

function cut(R, W, menu, opt) { const out = []; let c = 0, last = null; const used = {}, again = opt && opt.again || 0, least = Math.min(...menu.map(q => q.w[0]));
  while (c < W) { const left = W - c, b2 = again && out[out.length - 2];
    if (b2 && b2.same == null && !out.some(p => p.same === out.length - 2)) { const n = b2.b - b2.a, over = left - n; if (over > -3 && R() < (out.length === 2 ? again : 0.75 * again)) { const m = over < least ? left : n; if (m <= n * 1.35) { out.push({ k: b2.k, a: c, b: c + m, same: out.length - 2 }); used[b2.k]++; last = b2.k; c += m; continue; } } }
    const list = menu.filter(m => m.k !== last && !(c === 0 && m.first === false) && (m.w[0] <= left || !out.length)); if (!list.length) { out[out.length - 1].b = W; break; }
    // the odds, less for an idea the piece already had
    const wt = list.map(m => (m.odds ?? 1) / (1 + 2 * (used[m.k] || 0))), sum = wt.reduce((x, y) => x + y, 0); let u = R() * sum, i = 0; while (i < list.length - 1 && (u -= wt[i]) > 0) i++;
    const m = list[i]; let n = Math.min(left, R.int(m.w[0], m.w[1])); if (left - n < Math.min(...menu.map(q => q.w[0]))) n = left > m.w[1] * 1.5 ? Math.round(left / 2) : left;
    out.push({ k: m.k, a: c, b: c + n }); used[m.k] = (used[m.k] || 0) + 1; last = m.k; c += n; }
  // (what was left over at the end went to the last phrase: never more than half as long again as its idea is; two of them otherwise)
  const z = out[out.length - 1], m = menu.find(q => q.k === z.k), n = z.b - z.a; if (again && n > m.w[1] * 1.5) { const o2 = menu.filter(q => q.k !== z.k && q.w[0] <= n - m.w[0]).sort((x, y) => (used[x.k] || 0) - (used[y.k] || 0))[0]; if (o2) { const w = Math.min(n - m.w[0], o2.w[1]); z.b = z.b - w; out.push({ k: o2.k, a: z.b, b: W }); } }
  // never a dash at the end: nothing to press for its whole length right before the join, so those seeds were thrown out as empty ends and every swing picked had none
  // (GDLM 141, 2027-01-02). It changes places with the phrase before it, or is flown as that one goes on
  { const i = out.length - 1, d = out[i], p = out[i - 1]; if (d && p && d.k === "dash") { const back = i - 2 >= 0 && out[i - 2].k !== "dash" ? out[i - 2] : null;
    if (back) { const n = d.b - d.a; out[i] = { k: p.k, a: p.a + n, b: d.b, ...(p.same != null ? { same: p.same } : {}) }; out[i - 1] = { k: "dash", a: p.a, b: p.a + n }; } else { p.b = d.b; out.pop(); } } }
  return out; }
const at = (ph, c) => ph.find(p => c < p.b) || ph[ph.length - 1];

function turnsOf(path, dx) { const out = [], st = Math.max(1, Math.round(0.2 * 30 / dx)), wn = Math.round(1.5 * 30 / dx);
  for (let i = wn; i < path.length - wn; i += st) { const y = path[i][1]; let top = true, bot = true; for (let k = i - wn; k <= i + wn; k += st) { if (path[k][1] > y + 0.01) top = false; if (path[k][1] < y - 0.01) bot = false; }
    if (top !== bot && (!out.length || path[i][0] - out[out.length - 1].c > 1)) out.push({ c: path[i][0], up: top, y }); }
  return out; }

// a structure standing on the floor, as rows from its tip down: row(t, n) -> its letters, n = how many rows it has. The same upside
// down for one that hangs. A space = nothing there.
const rep = (s, n) => s.repeat(Math.max(0, n));
const SHAPES = {
  tower: { w: [2, 4], row: (t, n, w) => t ? rep("#", w) : "/" + rep("#", w - 2) + "\\" },
  // a tower on shoulders: a step half way down on each side
  steps: { w: [4, 6], row: (t, n, w) => { const h = Math.max(1, Math.round(n * 0.45)); return t < h ? " " + (t ? rep("#", w - 2) : "/" + rep("#", w - 4) + "\\") + " " : t === h ? "/" + rep("#", w - 2) + "\\" : rep("#", w); } },
  // a cap on a stem, its foot flared
  cap: { w: [4, 5], min: 4, row: (t, n, w) => { const s = w - 4 || 2, l = (w - s) >> 1, r = w - s - l; if (t === 0) return "/" + rep("#", w - 2) + "\\"; if (t === 1) return "7" + rep("#", w - 2) + "r"; return t === n - 1 && l ? rep(" ", l - 1) + "/" + rep("#", s) + "\\" + rep(" ", r - 1) : rep(" ", l) + rep("#", s) + rep(" ", r); } },
  // a gem on a thick foot: a diamond four wide, as wide a neck under it, the foot as wide as the gem
  diamond: { w: [4, 4], min: 4.5, row: (t, n) => t === 0 ? "/##\\" : t === 1 ? "7##r" : t === n - 1 ? "####" : t === n - 2 && n > 4 ? "/##\\" : " ## " },
  // a mountain: every row a block wider on each side
  peak: { w: [4, 8], row: (t, n, w) => { const k = Math.min(t, w / 2 - 1), pad = rep(" ", w / 2 - 1 - k); return pad + (t < w / 2 ? "/" + rep("#", 2 * k) + "\\" : rep("#", w)) + pad; }, even: true },
  twins: { w: [6, 6], row: (t) => (t ? "##" : "/\\") + "  " + (t === 0 ? "  " : t === 1 ? "/\\" : "##") },
};
const UPDOWN = { "/": "7", "\\": "r", "7": "/", r: "\\" };

// q = {R, G: rows (arrays of letters, top first), W, H, floor(c), roof(c): the walls' heights in rows, env: [[col, y units]] every flight the
// structures stay clear of, air (rows), from / to (columns), spots: [{c, up, shape, both, w}], gapC: free columns between two, avoid: [cols]}
function structures(q) { const { R, G, W, H, env } = q, out = [], airAt = c => q.air + (q.fast ? 2 * (q.fast(c + 0.5) - 1) : 0); let lastB = -99;   // (q.fast: tools/smoothfly.js fastRoom, more air where it goes faster)
  const cell = (c, r) => r < 0 || r >= H || c < 0 || c >= W ? "#" : G[H - 1 - r][c], put = (c, r, t) => { if (r >= 0 && r < H && c >= 0 && c < W && cell(c, r) === ".") G[H - 1 - r][c] = t; };
  const lo = Array(W).fill(1e9), hi = Array(W).fill(-1e9); for (const [x, y] of env) for (let c = Math.floor(x - 0.6); c <= Math.floor(x + 0.6); c++) if (c >= 0 && c < W) { lo[c] = Math.min(lo[c], (y - 15) / 30); hi[c] = Math.max(hi[c], (y + 15) / 30); }
  const one = (spot, up, w, shape, extra) => { const S = SHAPES[shape], a = Math.round(spot.c - w / 2); let tip = 1e9, base = 1e9, top = -1e9;
    // the tip: as high as the flight leaves room for over every column of the outline (the outline's own steps counted)
    for (let k = 0; k < w; k++) { const c = a + k; if (c < 0 || c >= W) return null; let d = 0; while (d < 12 && S.row(d, 12, w)[k] === " ") d++; if (d >= 12) continue;
      tip = Math.min(tip, (up ? lo[c] - airAt(c) - extra : H - hi[c] - airAt(c) - extra) + d); const wall = up ? q.floor(c) : H - q.roof(c); base = Math.min(base, wall); top = Math.max(top, wall); }
    tip = Math.floor(tip + 1e-6); if (tip - top < (S.min || 1.4)) return null; const foot = Math.max(0, Math.floor(base) - 1), n = tip - Math.floor(top);
    for (let r = foot; r < tip; r++) { const t = tip - 1 - r, row = S.row(Math.min(t, n - 1), n, w); for (let k = 0; k < w; k++) { const ch = t >= n && row[k] !== " " ? "#" : row[k];   // (under its last row it goes straight down into the wall)
      if (ch !== " ") put(a + k, up ? r : H - 1 - r, up ? ch : UPDOWN[ch] || ch); } }
    return { a, b: a + w, n: +(tip - top).toFixed(1) }; };
  // what a spot can take: its shape at its width, then narrower, then a plain tower; each a column to the left or right if that is what fits
  const clear = (a, w) => a >= q.from && a + w <= q.to && a - lastB >= (q.gapC ?? 3) && !(q.avoid || []).some(c => c > a - 3 && c < a + w + 3);
  for (const s of q.spots) { const tries = []; for (const shape of [s.shape, "tower"]) { const S = SHAPES[shape]; let w = shape === s.shape && s.w || R.int(S.w[0], S.w[1]); for (; w >= S.w[0]; w--) if (!(S.even && w % 2)) for (const k of [0, 1, -1]) tries.push([shape, w, k]); if (s.shape === "tower") break; }
    for (const [shape, w, k] of tries) { const t = { ...s, c: s.c + k }; if (!clear(Math.round(t.c - w / 2), w)) continue;
      const m = one(t, s.up, w, shape, s.extra || 0), m2 = s.both && (m || !s.needOwn) ? one(t, !s.up, w, shape, s.extra || 0) : null; if (!m && !m2) continue; const a = Math.round(t.c - w / 2);
      lastB = a + w; out.push({ c: a, w, up: s.up, shape, rows: m ? m.n : 0, other: m2 ? m2.n : 0 }); break; } }
  // STILL OPEN (q.fill = columns; 2026-12-23, long ships: 0.65 of the time in 6.5+ free rows, stretches of 20-30 columns with nothing in them, where
  // Evgeni wants "less empty space"): a stretch longer than that with no structure gets one where the room is widest, from the floor or the
  // roof, whichever takes the taller one, and from both when both have room -- as many times as it takes
  if (q.fill) { const shut = c => (q.avoid || []).some(g => Math.abs(g - c) < 4), dead = new Set();
    for (let guard = 0; guard < 40; guard++) { const ends = [[q.from - 3, q.from - 3]].concat(out.map(o => [o.c, o.c + o.w]), [[q.to + 3, q.to + 3]]).sort((u, v) => u[0] - v[0]); let best = null;
      for (let i = 1; i < ends.length; i++) { const a = ends[i - 1][1], b = ends[i][0]; if (b - a <= q.fill) continue;
        for (let c = a + 5; c <= b - 5; c++) { if (shut(c) || dead.has(c) || c - 1 < 0 || c + 1 >= W) continue; const f = Math.min(lo[c - 1], lo[c], lo[c + 1]) - airAt(c) - Math.max(q.floor(c - 1), q.floor(c)), g = H - Math.max(hi[c - 1], hi[c], hi[c + 1]) - airAt(c) - (H - Math.min(q.roof(c - 1), q.roof(c)));
          const sc = Math.max(f, g) - 0.12 * Math.abs(c - (a + b) / 2); if (Math.max(f, g) >= 1.9 && (!best || sc > best.sc)) best = { sc, c, up: f >= g, both: Math.min(f, g) >= 1.9 }; } }
      if (!best) break; const w = best.sc > 3 ? 3 : 2, sh = "tower", m = one({ c: best.c }, best.up, w, sh, 0), m2 = best.both ? one({ c: best.c }, !best.up, w, sh, 0) : null;
      if (!m && !m2) { dead.add(best.c); continue; } out.push({ c: Math.round(best.c - w / 2), w, up: best.up, shape: sh, rows: m ? m.n : 0, other: m2 ? m2.n : 0, fill: 1 }); }
    out.sort((u, v) => u.c - v.c); }
  return out; }
// A PHRASE FLOWN AGAIN (2026-12-23): the switches, on the beats, that take the player from where it is now along the line the first one flew,
// tick for tick. Copying the turns' heights alone did not do it: measured, a phrase that came back was no more like its first one (1.1 rows
// apart) than any two phrases (1.0). So the flight is searched: at every beat the player switches or not, the closest lines so far go on.
// q = {st: {t, y, ...} now, copy(st), step(st, sw): one tick, false = dead or out, beats: ticks a switch may stand on, Y: the first flight's
// height at every tick, ta / tb: from / to there, over(st): the place is used up, last: the tick of the last switch, gap: ticks between two}
// -> {ticks: [..], end: the tick it is good till, off: rows it is away from the first one on average}, or null.
function echo(q) { const { st, copy, step, Y, ta, tb } = q, t0 = st.t, bs = q.beats.filter(b => b >= t0), d = bs.slice(1).map((b, i) => b - bs[i]).sort((x, y) => x - y), hb = d[d.length >> 1] || 24, len = tb - ta; let best = null;
  for (let sh = 0; sh <= 0.4 * len; sh += hb) { let beam = [{ s: copy(st), c: 0, n: 0, last: q.last ?? -99, tk: [] }], done = []; const stop = t0 + len - sh, join = t0 + 30;
    for (let i = -1; i < bs.length && beam.length; i++) { const from = i < 0 ? t0 : bs[i], to = Math.min(stop, bs[i + 1] ?? stop); const nxt = []; if (from >= stop) break;
      for (const b of beam) for (const sw of i < 0 ? [0] : [0, 1]) { if (sw && from - b.last < q.gap) continue; const e = { s: copy(b.s), c: b.c, n: b.n, last: sw ? from : b.last, tk: sw ? b.tk.concat(from) : b.tk }; let ok = true, end = false;
        for (let t = from; t < to && ok && !end; t++) { ok = step(e.s, sw && t === from); if (!ok) break; if (t >= join) { e.c += Math.min(4, Math.abs(e.s.y - (Y[ta + sh + t - t0] ?? e.s.y)) / 30); e.n++; } if (q.over(e.s)) { end = true; e.end = t + 1; } }
        if (!ok) continue; if (end || to >= stop) { e.end = e.end || to; done.push(e); } else nxt.push(e); }
      nxt.sort((x, y) => x.c - y.c); beam = []; const seen = new Set(); for (const e of nxt) { const k = Math.round(e.s.y / 5) + "," + Math.round((e.s.vy || 0) * 2) + "," + (e.s.on ? 1 : 0) + "," + e.s.grav; if (seen.has(k)) continue; seen.add(k); beam.push(e); if (beam.length >= (q.beam || 24)) break; } }
    for (const e of done) if (e.n > 60) { const off = e.c / e.n, sc = off + 0.6 * sh / len; if (!best || sc < best.sc) best = { sc, off, ticks: e.tk, end: e.end, shift: sh }; } }
  return best; }

// THE TURNS A PHRASE BUILDS ON: turns = turnsOf(path), pick(phrase, turn) -> {shape, both} or null (nothing there). A phrase that comes back
// (p.same) picks what the first one picked, turn for turn, as wide: the same place seen again
function spotsOf(R, PH, turns, pick) { const got = PH.map(() => []), out = [];
  for (const t of turns) { const i = PH.indexOf(at(PH, t.c)), p = PH[i], src = p.same != null && got[p.same], k = got[i].length, first = k ? got[i][0].up : t.up, q = src && src.length ? src[k + (src[0].up === first ? 0 : 1)] : null;
    let s; if (q && q.up === t.up) s = q; else { const m = pick(p, t); s = { up: t.up, on: !!m, ...(m || {}) }; if (m) { const w = SHAPES[m.shape].w; s.w = R.int(w[0], w[1]); } }
    got[i].push(s); if (s.on) out.push({ c: t.c, up: t.up, shape: s.shape, both: s.both, w: s.w }); }
  return out; }
// one shape a phrase, not the last one's
function shapeFor(R, last, only) { const L = (only || Object.keys(SHAPES)).filter(k => k !== last); return L[Math.floor(R() * L.length)]; }
// A FLYING PART AS HARD AS IT WAS ASKED (2026-12-24). The walls used to open step by step till the tier's hand could fly them, which was
// nearly always the first, tightest step, at every tier: a ship asked for Insane played like a Normal one, and a swing a tier above what was
// asked. Now every width is drawn and its flight priced as the difficulty score prices it (lib/difficulty.js: free room, a second), and
// the nearest to the tier's cost that the hand can fly wins.
// COST = the score in the middle of each tier (knowledge/tier_calib.json `target`, for an 85 s level), on a line between the tiers' numbers.
const COST = { easy: 0.35, normal: 0.78, hard: 1.12, harder: 2.52, insane: 5.47, extreme: 9.96 };
function targetCost(d) { const T = require("./sectiongen.js").TIERS, k = Object.keys(COST).sort((a, b) => T[a] - T[b]); let i = 1; while (i < k.length - 1 && d > T[k[i]]) i++;
  const a = k[i - 1], b = k[i], t = Math.max(-1, Math.min(1.2, (d - T[a]) / (T[b] - T[a]))); return COST[a] * Math.pow(COST[b] / COST[a], t) / 85; }
// q = {GD, d: the tier, opts: the widths to try, make(opt) -> {q: the walls, air, w: its world, r: the planned flight in it, pen: what else speaks against it} or null, rate(u) ->
// {mean, worst}: how often an imperfect hand dies (lib/flyhand.js), want: {mean, worst: what the tier allows, free: worst that costs nothing},
// secs, to: the tick the flight ends, taps: a swing's clicks (ticks), d0: one fixed width, byCost: false or a page without the score = the walk through `walk` as before}
// THE PATH SAYS WHEN TO CLICK (Evgeni 2027-01-02 on GDLM 141: "a lot of spam ... some forced way to make a path"; in Deadlocked and Theory of Everything
// "the path is much more defined"). An input that may move over about 60% of the time between its neighbours (lib/rating.js told < 0.55) is the player's
// own rhythm, tapped to stay in the air. ownShare(GD, D, w, run, ev, a, b, mode) -> {n, own, share}: how many of a flight's inputs are; `priced` counts
// it against a width or a try (q.own = its weight, 0 = off), tools/typebuild.js against a seed, tools/flybench.js shows it.
const OWN_W = +(typeof process !== "undefined" && process.env && process.env.GDLM_OWNW || 3);
function ownShare(GD, D, w, run, ev, a, b, mode) { const R = typeof require !== "undefined" ? require("../lib/rating.js") : GD.rating; if (!R || !D || !D.measureWindows) return null;
  const A = D.measureWindows(w, ev, { range: [a, b] }).filter(x => !x.routeBug || x.routeBug !== "double").map(x => [x.tick, x.type[0], x.ms, (run.path[Math.min(x.tick, run.path.length - 1)] || {}).mode]);
  // (a press on a dash orb is told by the orb, however long it may be taken; so is the release right before it, which the orb's press needs)
  const dashAt = t => { const p = run.path; for (let k = 0; k < 3; k++) if (p[t + k] && p[t + k].dashing) return true; return false; };
  const q = A.map((x, i) => [x[3], x[1] === "p" && dashAt(x[0]) || x[1] === "r" && A[i + 1] && A[i + 1][1] === "p" && A[i + 1][0] - x[0] < 40 && dashAt(A[i + 1][0]) ? 1 : R.told(A, i)]).filter(x => x[0] === mode), own = q.filter(x => x[1] < 0.55).length; return { n: q.length, own, share: q.length ? own / q.length : 0 }; }
function priced(q) { let D = q.GD.scoreV2 ? q.GD : null; if (!D) try { D = require("../lib/difficulty.js"); } catch (e) { D = null; }
  const pr = D && q.byCost !== false && !q.d0, goal = targetCost(q.d), made = pr ? [] : (q.d0 ? [[0, 0]] : q.walk).map(o => ({ o })); let best = null;
  const acts = P => (q.taps || []).map(t => ({ tick: t, x: (P[t] || {}).x || 0, ms: 999, mode: "swing", type: "press", afterSwitchMs: null }));   // (each click of a swing costs its slip)
  if (pr) for (const o of q.opts) { const u = q.make(o); if (!u) continue; const P = u.r.path.slice(0, q.to); u.off = Math.abs(Math.log((D.scoreV2(u.w, P, acts(P), D.flyRoom(u.w, P)).score / q.secs + 1e-4) / goal)) + (u.pen || 0); made.push(u); }
  if (pr) made.sort((a, b) => a.off - b.off);
  // (measured only when its turn comes: the next one in line is the cheapest, and its share can only add; the same order as measuring all of them first, in about half the time)
  const ownW = q.own ?? OWN_W, top = q.ownTop || 4, lazy = pr && ownW; if (lazy) made.length = Math.min(made.length, top);
  const next = function* () { if (!lazy) { yield* made; return; } const L = made.slice();
    while (L.length) { let u; for (;;) { u = L.reduce((a, b) => b.off < a.off ? b : a); if (u.seen) break; u.seen = true; const e = ownShare(q.GD, D, u.w, u.run || u.r, u.ev || q.ev, u.a ?? q.from ?? 0, Math.min(u.b ?? q.to, q.to), q.mode); if (e) { u.q.own = +e.share.toFixed(2); u.off += ownW * e.share; } } L.splice(L.indexOf(u), 1); yield u; } };
  for (const k of next()) { const u = "o" in k ? q.make(k.o) : k; if (!u) { if (best) break; continue; } const h = q.rate(u); u.q.hand = { mean: +h.mean.toFixed(3), worst: +h.worst.toFixed(2), air: u.air };
    if (h.mean <= q.want.mean && h.worst <= q.want.worst) return u.q; const sc = h.mean + 0.25 * Math.max(0, h.worst - q.want.free); if (!best || sc < best.sc - 0.004) best = { sc, q: u.q }; }
  return best && best.q; }
module.exports = { cut, at, turnsOf, echo, spotsOf, structures, shapeFor, SHAPES, targetCost, priced, ownShare };
