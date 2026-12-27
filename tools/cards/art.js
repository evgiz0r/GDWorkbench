// tools/cards/art.js -- the House of Cards drawn (GDLM 136): every floor is a row of upright playing cards, the way he runs is made of decks lying flat,
// the house stands on cards leaning on each other, and it burns: fire along every floor and ceiling is what kills. Used by tools/cardtower.js.
//   dress(plan, L, D)   L = tools/cards/level.js level(), D = tools/cards/deal.js deals()  ->  {objects, header, stats, counts}
// Each suit has its paper, its decks and its spikes: hearts cream and wine red with thorns, clubs green felt with brambles, diamonds gold with crystal
// shards, spades night blue with sword points. What kills has the same white rim and red heart in all four.
// GROUPS a card's drawing rides in the group of its solids (level.js G.card), so only the dealt five are there. SPAN(k) = every trigger that belongs to
// the time of floor k: who comes back on a later floor jumps over their places, which would fire them all at once, so the way back switches them off first.
"use strict";
const FX = require("../effects.js"), K = require("../scenekit.js"), EDGE = require("../gdedge.js"), GLY = require("../glyphs.js"), { brush, hex, mix, rng } = require("../brush.js"), { flatGate } = require("../flatgate.js");
const PL = require("./plan.js"), LEV = require("./level.js"), { rankName } = require("./deal.js"), { G, FLOORS, inG } = LEV, { PERIOD, T0, TPS } = PL;
const INK = "#170f26", ROOM = "#241a3a", FAR = "#30244c", CREAM = "#fff3df", RED = "#e5233f", FIRE = ["#a31526", "#e8371c", "#ff7a22", "#ffd36b"], MACH = 6000, SPAN = k => 1120 + k;
// paper and its pale pips (behind), deck: body, dark side; the colour of the suit's own mark on a white card
const SUIT = [
  { paper: "#f3dcd6", pip: "#e9c5bf", edge: "#cf9f9c", body: "#8c1f3f", low: "#5a1230", mark: "#d81f43" },
  { paper: "#2f6d53", pip: "#397d60", edge: "#1f4f3c", body: "#123c2f", low: "#0b2820", mark: "#1c1530" },
  { paper: "#f7dfae", pip: "#efcd8c", edge: "#cfa55e", body: "#a84d1b", low: "#6f2f10", mark: "#d81f43" },
  { paper: "#262d63", pip: "#30397a", edge: "#171c45", body: "#7e90dc", low: "#4c5bab", mark: "#1c1530" }];
const BACK = { paper: "#4a3f78", pip: "#554a88", edge: "#33295a", body: "#d9c49a", low: "#a58c60" };
const KICK = { lowpad: "#ff8ad0", pad: "#ffd21f", bigpad: "#ff9a3c" }, ORBC = { blue: "#4fc3ff", yellow: "#ffe14a", dash: "#5fe36a", pink: "#ff8ad0", red: "#ff9a3c" };
// where the marks stand on a card of 2 to 10, as parts of its width and height from the middle
const PIPS = { 4: [[-1, 1], [1, 1], [-1, -1], [1, -1]], 5: [[-1, 1], [1, 1], [0, 0], [-1, -1], [1, -1]], 6: [[-1, 1], [1, 1], [-1, 0], [1, 0], [-1, -1], [1, -1]], 3: [[0, 1], [0, 0], [0, -1]], 7: [[-1, 1], [1, 1], [0, 0.5], [-1, 0], [1, 0], [-1, -1], [1, -1]], 2: [[0, 1], [0, -1]] };

function dress(plan, L, D) {
  const out = [], trg = [], path = LEV.pathOf(plan, [0, 0, 0, 0, 0]), N = path.length - 1, all = plan.floors, c = FX.context({ path, grid: { t0: T0, period: PERIOD }, ch0: 60, group0: 6001, share: true }), Q = brush({ c, out }), { rect, disk, bar, poly, tri, grad } = Q, rnd = rng(136);
  const tB = b => T0 + b * PERIOD, P = t => path[Math.max(0, Math.min(N, Math.round(t * TPS)))], xAt = b => P(tB(b)).x, V = 311.58, endX = path[N].x, tEnd = N / TPS, tAt = x => { let a = 0, b = N; while (a < b) { const m = (a + b) >> 1; if (path[m].x < x) a = m + 1; else b = m; } return a / TPS; };
  const spanOf = t => { let k = 0; while (k + 1 < all.length && t >= tB(all[k + 1].F.bS) - 0.2) k++; return Math.min(k, FLOORS - 1); };
  // a trigger at a time, in the span of its floor (g = in this group instead: the balconies')
  const on = (t, fn, g) => { const x = Math.max(22, t * TPS > N ? endX + V * (t - tEnd) : P(t).x), q = fn(x); if (g != null) inG(q, g); else if (x > 100) inG(q, SPAN(spanOf(t))); trg.push(q); return q; };
  const alpha = (t, g, v, d) => on(t, x => K.alpha(x, g, v, d)), move = (t, g, dx, dy, d, e = 0) => on(t, x => K.move(x, g, dx, dy, d, e)), hid = () => c.hideAtStart(c.group());
  const hub = (x, y, gs = []) => { const g = c.group(); out.push(K.obj(211, x, y, { groups: [MACH, g].concat(gs), props: { 135: "1" } })); return g; };
  const scaleTo = (t, g, sx, sy, d, h, e = 2) => on(t, x => K.trig(2067, x, { 51: String(g), 71: String(h), 150: String(sx), 151: String(sy), 10: String(d), 30: String(e), 85: "2" }));
  const text = (x, y, s, h, col, z, zo, g, style) => { const r = GLY.text(x, y, s, { h, ch: Q.C(col), layer: { B4: -3, B3: -1, B2: 1, B1: 3, T1: 5 }[z], z: zo, g, wrap: 60, style }); out.push(...(r.objects || r)); };

  // ---- the four marks, about s wide and high; u = -1 upside down
  const mark = (v, x, y, s, col, z, zo, g, u = 1) => {
    if (v === 2) return poly([[x, y + 0.56 * s], [x + 0.41 * s, y], [x, y - 0.56 * s], [x - 0.41 * s, y]], col, z, zo, g);
    const stem = () => tri(x - 0.2 * s, x + 0.2 * s, y - u * 0.52 * s, u * 0.45 * s, col, z, zo, g);
    if (v === 1) { for (const [a, b] of [[0, 0.24], [-0.25, -0.1], [0.25, -0.1]]) disk(x + a * s, y + u * b * s, 0.47 * s, 0.47 * s, col, z, zo, g); rect(x - 0.1 * s, y - 0.12 * s, x + 0.1 * s, y + 0.12 * s, col, z, zo, g); return stem(); }
    const w = v === 3 ? -u : u, o = v === 3 ? u * 0.06 * s : 0; for (const e of [-1, 1]) disk(x + e * 0.235 * s, y + o + w * 0.17 * s, 0.53 * s, 0.53 * s, col, z, zo, g);
    poly([[x - 0.46 * s, y + o + w * 0.03 * s], [x - 0.2 * s, y + o + w * 0.24 * s], [x + 0.2 * s, y + o + w * 0.24 * s], [x + 0.46 * s, y + o + w * 0.03 * s], [x, y + o - w * 0.52 * s]], col, z, zo, g); if (v === 3) stem(); };
  // a card with round corners
  const sheet = (x0, y0, x1, y1, r, col, z, zo, g) => { rect(x0 + r, y0, x1 - r, y1, col, z, zo, g); rect(x0, y0 + r, x0 + r + 0.6, y1 - r, col, z, zo, g); rect(x1 - r - 0.6, y0 + r, x1, y1 - r, col, z, zo, g); for (const x of [x0 + r, x1 - r]) for (const y of [y0 + r, y1 - r]) disk(x, y, 2 * r, 2 * r, col, z, zo, g); };
  // a dealt card, as in a hand: white, its number and suit in two corners and big in the middle
  const dealt = (v, rank, x, y, w, z, zo, g) => { const h = w * 1.4, S = SUIT[v], s = rankName(rank), f = w / 100; sheet(x - w / 2 - 3.5 * f - 1, y - h / 2 - 3.5 * f - 1, x + w / 2 + 3.5 * f + 1, y + h / 2 + 3.5 * f + 1, 11 * f, INK, z, zo, g); sheet(x - w / 2, y - h / 2, x + w / 2, y + h / 2, 9 * f, "#fffaf0", z, zo + 1, g);
    text(x, y + h * 0.2, s, w * 0.4, S.mark, z, zo + 3, g); mark(v, x, y - h * 0.2, w * 0.5, S.mark, z, zo + 2, g); if (w > 90) for (const e of [-1, 1]) mark(v, x + e * w * 0.37, y + e * h * 0.39, w * 0.13, S.mark, z, zo + 2, g, e); };
  const back = (x, y, w, z, zo, g) => { const h = w * 1.4, f = w / 100; sheet(x - w / 2 - 3.5 * f - 1, y - h / 2 - 3.5 * f - 1, x + w / 2 + 3.5 * f + 1, y + h / 2 + 3.5 * f + 1, 11 * f, INK, z, zo, g); sheet(x - w / 2, y - h / 2, x + w / 2, y + h / 2, 9 * f, "#fffaf0", z, zo + 1, g); rect(x - w * 0.42, y - h * 0.44, x + w * 0.42, y + h * 0.44, "#9c2948", z, zo + 2, g); for (const [q, col] of [[0.34, "#c8506a"], [0.27, "#9c2948"], [0.18, "#c8506a"], [0.1, "#9c2948"]]) rect(x - w * q, y - h * (q + 0.03), x + w * q, y + h * (q + 0.03), col, z, zo + 3 + Math.round((0.34 - q) * 20), g); };   // upright pieces only: turned ones tear when the card turns over

  // ---- the wall of a floor: upright cards side by side, their marks pale. Every fourth is a court card: a figure that looks out both ways, upright and
  // on its head, no two alike (hat, hair, what is held); the rest carry two to seven marks, never the same as the card before
  const court = (v, x, y0, y1, i, g) => { const S = SUIT[v], y = (y0 + y1) / 2, a = mix(S.paper, S.pip, 1), b = mix(S.pip, S.edge, 0.32), Z = "B4"; for (const u of [1, -1]) { const R = (p, q, r, s, col, z) => rect(x + Math.min(p * u, r * u), y + Math.min(q * u, s * u), x + Math.max(p * u, r * u), y + Math.max(q * u, s * u), col, Z, z, g), O = (pts, col, z) => poly(pts.map(([p, q]) => [x + p * u, y + q * u]), col, Z, z, g), C = (p, q, w, h, col, z) => disk(x + p * u, y + q * u, w, h, col, Z, z, g);
      O([[-62, 2], [62, 2], [40, 48], [-40, 48]], b, 430); O([[-24, 2], [24, 2], [0, 44]], a, 431); C(0, 72, 46, 54, a, 433); const k = i % 4;
      if (k === 0) { O([[-30, 88], [30, 88], [36, 118], [16, 102], [0, 122], [-16, 102], [-36, 118]].slice(0, 2).concat([[36, 118], [-36, 118]]), b, 434); for (const e of [-1, 0, 1]) O([[e * 24 - 9, 116], [e * 24 + 9, 116], [e * 24, 130]], b, 434); }        // a king: crown and beard
      else if (k === 1) { C(-24, 66, 22, 50, b, 432); C(24, 66, 22, 50, b, 432); O([[-22, 94], [22, 94], [0, 116]], b, 434); }                                                                                                                                     // a queen: long hair and a small crown
      else if (k === 2) { O([[-34, 90], [34, 90], [26, 106], [-26, 106]], b, 434); O([[20, 100], [27, 100], [44, 128], [36, 130]], b, 434); C(-20, 62, 16, 34, b, 432); C(20, 62, 16, 34, b, 432); }                                                       // a jack: cap and feather
      else { C(0, 92, 62, 26, b, 434); O([[-30, 92], [-8, 98], [-44, 124]], b, 434); O([[30, 92], [8, 98], [44, 124]], b, 434); }                                                                                                                             // the joker: two horns
      if (k === 0) O([[-34, 60], [34, 60], [0, 34]].map(([p, q]) => [p * 0.62, q]), b, 434);
      const h = (i * 5 + v) % 3, X = 50; if (h === 0) { R(X - 3, 14, X + 3, 104, b, 435); R(X - 13, 34, X + 13, 39, b, 435); } else if (h === 1) { R(X - 2, 20, X + 2, 74, b, 435); mark(v, x + X * u, y + 84 * u, 26, b, Z, 435, g, u); } else { R(X - 2.5, 10, X + 2.5, 96, b, 435); C(X, 98, 14, 14, b, 435); } } };
  const card = (v, x0, y0, x1, y1, i, g) => { const S = v == null ? BACK : SUIT[v], w = x1 - x0, m = (x0 + x1) / 2, y = (y0 + y1) / 2, H = y1 - y0; rect(x0 - 5, y0 - 8, x1 + 5, y1 + 8, S.edge, "B4", 400, g); sheet(x0, y0, x1, y1, 16, S.paper, "B4", 410, g);
    if (v == null) { rect(x0 + 16, y0 + 18, x1 - 16, y1 - 18, S.pip, "B4", 420, g); for (let a = 0; a < 4; a++) for (let b = 0; b < 3; b++) { const p = x0 + 16 + (b + 0.5) * (w - 32) / 3, q = y0 + 18 + (a + 0.5) * (H - 36) / 4; poly([[p, q + 26], [p + 24, q], [p, q - 26], [p - 24, q]], S.paper, "B4", 421, g); } return; }
    if (i % 4 === 2) return court(v, m, y0, y1, (i >> 2) + v * 2, g);
    const n = [5, 3, 0, 6, 4, 7, 0, 2, 6, 5, 0, 4, 7, 3, 0, 6][(i + v * 3) % 16] || 5; for (const [p, q] of PIPS[n]) mark(v, m + p * w * 0.24, y + q * H * 0.31, n < 4 ? 62 : 46, S.pip, "B4", 420, g, q < 0 ? -1 : 1); };

  // ---- what he stands on and what is in the way
  const deck = (a, b, y, d, S, z, g, tag, hold) => { const t = [].concat(g || [], tag == null ? [] : tag), R = (x0, x1, u, v, h, n) => rect(x0, Math.min(y - d * u, y - d * v), x1, Math.max(y - d * u, y - d * v), h, "B2", n, t), base = hold ? hold[d > 0 ? 0 : 1] : null;
    // two cards that lean on each other hold it up (or it hangs between two)
    if (base != null && Math.abs(y - base) > 50) { const col = mix(S.paper, S.edge, 0.7), n = Math.max(1, Math.round((b - a) / 190)); for (let i = 0; i < n; i++) { const m = a + (b - a) * (i + 0.5) / n, w = Math.min(44, (b - a) / n / 2 - 6); for (const e of [-1, 1]) bar(m + e * 5, y - d * 30, m + e * w, base, 7, col, "B4", 450 + (e > 0), g); } }
    R(a - 3, b + 3, -3, 33, INK, 300); R(a, b, 0, 30, S.body, 301); for (const u of [9, 15, 21]) R(a, b, u, u + 2.2, mix(S.body, S.low, 0.75), 302); R(a, b, 26, 30, S.low, 303); R(a, b, 0, 5, CREAM, 306); };
  const column = (a, b, tip, base, d, v, g) => { const S = SUIT[v], y0 = Math.min(tip, base), y1 = Math.max(tip, base), m = (a + b) / 2, w = b - a; rect(a - 3, y0 - (d < 0 ? 3 : 0), b + 3, y1 + (d > 0 ? 3 : 0), INK, "B2", 310, g); rect(a, y0, b, y1, CREAM, "B2", 311, g); const e = 4.5, u0 = d > 0 ? y0 : y0 + e, u1 = d > 0 ? y1 - e : y1; rect(a + e, u0, b - e, u1, S.body, "B2", 312, g); rect(a + e, u0, a + e + 4, u1, mix(S.body, "#ffffff", 0.22), "B2", 313, g);
    const n = Math.floor((u1 - u0 - 8) / 52), s = Math.min(26, w - 16); for (let j = 0; j < n; j++) { const y = d > 0 ? u1 - 30 - j * 52 : u0 + 30 + j * 52; mark(v, m, y, s, mix(S.body, v === 3 ? S.low : "#ffffff", v === 3 ? 0.8 : 0.3), "B2", 314, g, d); } };
  // a spike in the way of its suit; the hitbox is the middle of it in all of them
  const spikeAt = (x, y, d, v, g) => { tri(x - 19, x + 19, y - d, d * 38, INK, "B1", 700, g); tri(x - 16, x + 16, y, d * 33, "#fff6ea", "B1", 701, g); tri(x - 11.5, x + 11.5, y + d * 1.5, d * 24, RED, "B1", 702, g);
    if (v === 2) tri(x - 11.5, x, y + d * 1.5, d * 24, "#ff8a7a", "B1", 703, g, 1); else if (v === 3) rect(x - 1.4, Math.min(y + d * 3, y + d * 20), x + 1.4, Math.max(y + d * 3, y + d * 20), "#ffc4bd", "B1", 703, g); else if (v === 0 || v === 1) for (const e of [-1, 1]) { const q = v ? 17 : 14; poly([[x + e * q, y], [x + e * (q + 9), y + d * 13], [x + e * (q - 7), y + d * 6]], v ? "#8fd18a" : "#ff9db0", "B1", 699, g); } };
  const starAt = (x, y, r, v, g) => { const s = (r + 6) * 1.45; for (const [w, h, z] of [[s + 5, INK, 690], [s, "#fff6ea", 691], [s - 7, RED, 692]]) for (let a = 0; a < 4; a++) Q.put(211, x, y, { ch: Q.C(h), z: "B1", zo: z, sx: w / 30, sy: w / 30, rot: a * 22.5, groups: g }); mark(v, x, y, r * 0.95, "#fff6ea", "B1", 694, g); };
  const kickAt = (q, g) => { const x = q.x, y = q.y, d = q.dir, col = KICK[q.kind] || KICK.pad, u = c.group(), R = (a, b, e, f, h, z, gg = g) => rect(x + a, Math.min(y + d * e, y + d * f), x + b, Math.max(y + d * e, y + d * f), h, "B1", z, gg); R(-20, 20, -7, 4, INK, 705); R(-17, 17, -5, 1, "#6a5590", 706); const gg = g.concat(u); R(-18, 18, 1, 9, INK, 707, gg); R(-15.5, 15.5, 2.5, 7.5, col, 708, gg); R(-15.5, 15.5, 5.5, 7.5, mix(col, "#ffffff", 0.6), 709, gg); const t = tB(q.b); move(t, u, 0, 13 * d, 0.06, 2); move(t + 0.12, u, 0, -13 * d, 0.3, 1); };
  const orbAt = (q, g) => { const col = ORBC[q.kind] || "#ffffff", x = q.x, y = q.y; for (const [d, h, z] of [[46, INK, 710], [41, mix(col, INK, 0.72), 711], [35, col, 712], [27, INK, 713], [19, col, 714], [9, mix(col, "#ffffff", 0.75), 715]]) disk(x, y, d, d, h, "B2", z, g); const r = hid(), h = hub(x, y), gg = g.concat(r); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; bar(x + 27 * Math.cos(a), y + 27 * Math.sin(a), x + 38 * Math.cos(a), y + 38 * Math.sin(a), 4, col, "B2", 717, gg); } const t = tB(q.b); alpha(t, r, 1, 0); scaleTo(t, r, 1.7, 1.7, 0.34, h); alpha(t + 0.1, r, 0, 0.26); };
  const gateAt = (q, k, g, early = 0) => { const [a, b] = LEV.rowsOf(all[k]), half = q.tall === 4 ? 150 : q.tall === 3 ? 113 : 45, y0 = Math.max(a + 26, q.y - half), y1 = Math.min(b - 26, q.y + half), F = flatGate(Q, { c, x: q.x - early, y0, y1, kind: q.kind, g, w: 24, z: "B2", zo: 340, sign: Math.max(y0 + 40, Math.min(y1 - 40, q.y)) }), t = tAt(q.x); for (const z of F.pass(0)) on(t + z.x / V, x => Object.assign({}, z, { x, props: Object.assign({}, z.props) })); };
  // a deck gives a little when he lands on it
  const dips = (pads, way, tags) => pads.forEach((p, i) => { const a = way.findIndex(q => q.x > p.x0 - 14 && q.x < p.x1 + 14 && Math.abs(q.y - p.y - p.dir * 15) < 0.8); if (a < 0 || pads.some((q, j) => j !== i && q.y === p.y && q.dir === p.dir && q.x0 < p.x1 + 6 && q.x1 > p.x0 - 6)) return; const t = tAt(way[a].x - 0.01); move(t, tags[i], 0, -4 * p.dir, 0.06, 3); move(t + 0.07, tags[i], 0, 4 * p.dir, 0.28, 1); });

  // ---- the twenty cards
  const W = 214, stats = [], S0 = k => xAt(all[k].F.bS) - 40, E0 = k => xAt(all[k].F.bX) + 30, left = k => k ? E0(k - 1) - 120 : -420, right = k => k + 1 < FLOORS ? S0(k + 1) + 10 : xAt(all[k + 1].F.bS) + 20;
  const wall = (v, a, b, y0, y1, g, i0 = 0) => { const n = Math.max(1, Math.round((b - a) / W)), w = (b - a) / n; for (let i = 0; i < n; i++) card(v, a + i * w + 4, y0 + 5, a + (i + 1) * w - 4, y1 - 5, i + i0, g); };
  const play = (way, k, v, g, S, hold) => { const [a, b] = LEV.rowsOf(all[k]), tags = way.pads.map(p => { const t = c.group(); deck(p.x0, p.x1, p.y, p.dir, S, null, g, t, hold && [a, b]); return t; }); dips(way.pads, way.path, tags); for (const q of way.spikes) spikeAt(q.x, q.y, q.dir, v, g); for (const q of way.kicks) kickAt(q, g); for (const q of way.orbs) orbAt(q, g); for (const q of way.gates) gateAt(q, k, g); };
  all.forEach((f, k) => { const [y0, y1] = LEV.rowsOf(f); f.rooms.forEach((r, i) => { const v = r.v, g = [G.card(k, v)], n0 = out.length; wall(v, S0(k), E0(k), y0, y1, g, k * 5 + v); play(r.way, k, v, g, SUIT[v], true);
      // the ledge he came in on goes on as far as this card needs it
      const led = r.way.on1, own = led ? (k ? all[k - 1].up : plan.pre).pads.filter(p => p.y === led.y && p.dir === led.dir).reduce((m, p) => Math.max(m, p.x1), -1e9) : 0; if (led && led.x1 > own + 2) deck(Math.max(own, led.x0), led.x1, led.y, led.dir, SUIT[v], null, g, null, [y0, y1]);
      for (const q of r.cols) column(q.x0, q.x1, q.y, q.dir > 0 ? y0 : y1, q.dir, v, g);
      r.guards.forEach((q, j) => { const up = j % 2 || q.y > (y0 + y1) / 2, e = up ? y1 : y0; bar(q.x, q.y, q.x, e, 6, INK, "B2", 280, g); bar(q.x, q.y, q.x, e, 2.6, SUIT[v].body, "B2", 281, g); starAt(q.x, q.y, q.r, v, g); });
      stats.push([k, PL.SUITS[v], r.mode, out.length - n0]); });
    if (f.rooms.length) { wall(null, left(k), S0(k), y0, y1, null); wall(null, E0(k), right(k), y0, y1, null); } });

  // ---- between them: the start, the ways up, the roof. What of a way up stands over the balcony of the next floor goes with it for who comes back
  { const p = plan.pre, tags = p.pads.map(q => { const t = c.group(); deck(q.x0, q.x1, q.y, q.dir, BACK, null, [], t); return t; }); if (!p.pads.some(q => q.x0 < 0)) deck(-240, Math.min(...p.pads.map(q => q.x0), 1e9) - 6, path[0].y - 15, 1, BACK, null, []); dips(p.pads, p.path, tags); for (const q of p.spikes) spikeAt(q.x, q.y, q.dir, -1, []); }
  all.forEach((f, k) => { const w = f.up; if (!w) return; const at = L.spots.balcony.find(q => q.k === k + 1), g = q => at && q.x1 > at.x - 45 && q.x0 < at.x1 - 8 && q.y > at.y - 62 ? [G.climb(k + 1)] : [], as = q => ({ x0: q.x - 16, x1: q.x + 16, y: q.y }), roof = k === FLOORS, tags = [];
    if (w.on1 && f.rooms.length && w.on1.x1 > w.path[0].x + 2) deck(w.path[0].x - 4, w.on1.x1, w.on1.y, w.on1.dir, BACK, null, []);
    for (const p of w.pads) { const t = c.group(); tags.push(t); if (roof && p.x1 > endX + 60) p.x1 = endX + 295; if (w.objs.some(q => q.id === 40 && q.x > p.x0 && q.x < p.x1 && Math.abs(q.y - p.y + 7) < 2)) { const u = g(p).concat(t); rect(p.x0 - 3, p.y - 17, p.x1 + 3, p.y + 3, INK, "B2", 300, u); rect(p.x0, p.y - 14, p.x1, p.y, BACK.body, "B2", 301, u); rect(p.x0, p.y - 14, p.x1, p.y - 9, BACK.low, "B2", 302, u); rect(p.x0, p.y - 5, p.x1, p.y, CREAM, "B2", 306, u); } else deck(p.x0, p.x1, p.y, p.dir, BACK, null, g(p), t); }
    dips(w.pads, w.path, tags); for (const q of w.spikes) spikeAt(q.x, q.y, q.dir, -1, g(as(q))); for (const q of w.kicks) kickAt(q, g(as(q))); for (const q of w.orbs) orbAt(q, g(as(q))); for (const q of w.gates) gateAt(q, q.y > LEV.rowsOf(f)[1] ? k + 1 : k, g(as(q)), 24); });
  for (const b of L.spots.balcony) deck(b.x - 45, b.x1 - 12, b.y - 15, 1, BACK, null, [G.balcony(b.k)]);

  // ---- the fire: exactly where the hidden saws stand, behind the decks that stand in it; the beam of the house runs behind it
  const waves = [c.group(), c.group()]; for (let b = 0, s = 1; b < PL.END - 4; b += 2, s = -s) for (const i of [0, 1]) move(tB(b), waves[i], (i ? -1 : 1) * s * (b ? 9 : 4.5), 0, 2 * PERIOD, 1);
  const rows = {}; for (const q of L.spots.lava) (rows[q.side + ":" + q.y] = rows[q.side + ":" + q.y] || []).push(q.x);
  for (const key in rows) { const [d, ys] = key.split(":").map(Number), y = ys - 4 * d, xs = rows[key].sort((a, b) => a - b), runs = []; for (const x of xs) { const e = runs[runs.length - 1]; if (e && x - e[1] < 31) e[1] = x; else runs.push([x, x]); }
    for (const [p, q] of runs) { const a = p - 13, b = q + 13, R = (u, v, h, z) => rect(a, Math.min(y + d * u, y + d * v), b, Math.max(y + d * u, y + d * v), h, "B2", z); R(4, 24.5, INK, 240); R(4, 21, FIRE[1], 242); R(4, 9, FIRE[0], 243); R(17, 21, FIRE[2], 244);
      for (let x = a + 18, i = 0; x < b - 14; x += 38, i++) { const g = waves[i % 2], h = 9 + (i * 7 % 3) * 3; tri(x - 14, x + 14, y + d * 20.5, d * h, FIRE[2], "B2", 241, g, i % 2 ? 0.3 : 0.7); tri(x - 7, x + 7, y + d * 20.5, d * h * 0.55, FIRE[3], "B2", 245, g, i % 2 ? 0.3 : 0.7); }
      grad(a, b, y + d * 22, d * 36, "#ff5a1f", "B3", 520, null, 0.4); rect(a, y - 6, b, y + 6, INK, "B2", 250); rect(a, y - 3.5, b, y + 3.5, "#6b5a94", "B2", 251); } }

  // ---- the house around the floors: cards that lean on each other, two storeys under every floor and one over it; other houses far off
  const lean = (x, y, w, h, col, z, zo, t, g) => { bar(x, y, x + w / 2, y + h, t, col, z, zo, g); bar(x + w, y, x + w / 2, y + h, t, mix(col, INK, 0.22), z, zo, g); }, storey = (a, b, y, h, col, z, zo, t) => { const n = Math.max(1, Math.round((b - a) / 120)), w = (b - a) / n; for (let i = 0; i < n; i++) lean(a + i * w, y, w, h, col, z, zo, t); bar(a, y + h, b, y + h, t, mix(col, "#ffffff", 0.12), z, zo + 1); };
  for (let k = 0; k < FLOORS; k++) { const [y0, y1] = LEV.rowsOf(all[k]), a = k ? right(k - 1) + 14 : left(0), b = right(k); for (const j of [1, 2]) storey(a + (j - 1) * 60, b, y0 - 8 - j * 148, 142, "#5f5286", "B4", 380, 6); storey(left(k), k + 1 < FLOORS ? left(k + 1) - 16 : right(k), y1 + 10, 142, "#5f5286", "B4", 380, 6); }
  { const y = path[N].y - 15; for (const j of [0, 1]) storey(right(FLOORS - 1) + 24, endX + 290, y - 64 - (j + 1) * 128, 122, "#5f5286", "B4", 380, 6); }   // and under the roof
  const far = (x, y, n, s) => { for (let r = 0; r < n; r++) for (let i = 0; i < n - r; i++) lean(x + (i + r / 2) * s, y + r * s * 1.2, s, s * 1.2, FAR, "B5", 20, 5); };
  for (let k = 0; k <= FLOORS; k++) { const x = k ? E0(k - 1) : 0, y = LEV.rowsOf(all[k])[0]; far(x - 700, y + 60, 4, 80); far(x + 330, y - 230 + 20 * k, 5, 74); far(x + 900, y - 90, 3, 96); }

  // ---- the deal: five cards laid out over the start, each floor's card turned over at its door, the hand once more on the roof
  const y5 = path[0].y + 118; for (let k = 0; k < FLOORS; k++) { const g = hid(), x = 236 + k * 62; for (let v = 0; v < 4; v++) dealt(v, D.ranks[k][v], x, y5, 54, "B3", 500, [G.card(k, v), g]); const t = 0.62 + k * 0.05; move(0.5, g, 90, 130, 0); alpha(t, g, 1, 0.03); move(t, g, -90, -130, 0.2, 2); }
  for (let k = 0; k < FLOORS; k++) { const [y0, y1] = LEV.rowsOf(all[k]), x = S0(k) - 112, y = (y0 + y1) / 2 + 22, h = hub(x, y), a = c.group(), b = hid(), t = tAt(x - (k ? 105 : 190)); back(x, y, 118, "B3", 500, a); for (let v = 0; v < 4; v++) dealt(v, D.ranks[k][v], x, y, 118, "B3", 510, [G.card(k, v), b]);
    scaleTo(0, b, 0.05, 1, 0, h); scaleTo(t, a, 0.05, 1, 0.13, h, 1); alpha(t + 0.12, a, 0, 0); alpha(t + 0.12, b, 1, 0); scaleTo(t + 0.13, b, 20, 1, 0.16, h, 2);
    // the heart he gets for a new floor: it comes off the card and flies up to the others, over before the room begins
    if (k) { const hg = hid(), X = x - 96, Y = y - 6; mark(0, X, Y, 44, INK, "T1", 40, hg); mark(0, X, Y, 37, "#fffaf0", "T1", 41, hg); mark(0, X, Y, 30, "#ff2f55", "T1", 42, hg); const u = tAt(X - 20); alpha(u, hg, 1, 0.05); move(u, hg, 0, 26, 0.22, 3); move(u + 0.28, hg, 40, 120, 0.42, 2); alpha(u + 0.5, hg, 0, 0.18); }
    // who comes back finds it lying open
    if (k) { const bg = G.balcony(k); const u = q => { q.x = 78; inG(q, L.sys.groups.tp(k)); trg.push(q); }; u(K.alpha(78, a, 0, 0)); u(K.alpha(78, b, 1, 0)); u(K.trig(2067, 78, { 51: String(b), 71: String(h), 150: "20", 151: "1", 10: "0", 85: "2" })); void bg; } }
  const top = path[N].y - 15, hx = endX - 270, hy = top + 262, tH = tB(PL.END - 7.5), board = hid(); { rect(hx - 236, hy - 118, hx + 236, hy + 78, INK, "B3", 480, board); rect(hx - 231, hy - 113, hx + 231, hy + 73, "#ffd9a0", "B3", 481, board); rect(hx - 227, hy - 109, hx + 227, hy + 69, "#3a2a58", "B3", 482, board); for (const e of [-1, 1]) bar(hx + e * 150, hy - 118, hx + e * 110, top, 7, "#8d7fb4", "B3", 470, board);
    text(hx - 40, hy - 88, "YOUR HAND", 20, "#ffe2a8", "B3", 490, [board]); L.hands.forEach((h, i) => text(hx + 132, hy - 88, String(D.points[i]), 24, "#ffffff", "B3", 490, [board, G.points(i + 1)])); alpha(tH - 0.5, board, 1, 0.35);
    for (let k = 0; k < FLOORS; k++) { const g = hid(), x = hx + (k - 2) * 86; for (let v = 0; v < 4; v++) dealt(v, D.ranks[k][v], x, hy + 2, 74, "B3", 500, [G.card(k, v), g]); alpha(tH + k * PERIOD / 2, g, 1, 0.04); move(tH - 0.6, g, 0, 60, 0); move(tH + k * PERIOD / 2, g, 0, -60, 0.18, 2); }
    const sg = hid(), sx = hx, sy = hy + 126; rect(sx - 172, sy - 44, sx + 172, sy + 44, INK, "B3", 480, sg); rect(sx - 167, sy - 39, sx + 167, sy + 39, "#ffd9a0", "B3", 481, sg); rect(sx - 163, sy - 35, sx + 163, sy + 35, "#3a2a58", "B3", 482, sg); text(sx, sy + 13, "MADE BY EVGIZ0R", 23, "#ffe2a8", "B3", 490, [sg]); text(sx, sy - 20, "GDWORKBENCH", 15, "#a5d8ff", "B3", 490, [sg]); alpha(tEnd - 2.6, sg, 1, 0.5); }

  // the game is won: cards spring off the table and hop away over the roof, as they do when a game of patience comes out
  for (let i = 0; i < 14; i++) { const g = hid(), s = i % 2 ? 1 : -1, v = (i * 3 + (i >> 2)) % 4, x = hx + s * (190 + (i % 3) * 16), y = hy + 20, t = tH + 1.0 + i * 0.13, step = s * (58 + (i * 37 % 5) * 13), low = top + 26 - y; dealt(v, 2 + (i * 5 + 3) % 13, x, y, 38, "B3", 460 - i * 6, g); alpha(t, g, 1, 0.02);
    move(t, g, 5 * step, 0, 2.6); move(t, g, 0, 30 + i % 3 * 12, 0.2, 3); move(t + 0.2, g, 0, low - 30 - i % 3 * 12, 0.5, 2); for (let j = 0, h = 110, u = t + 0.7; j < 3; j++, h *= 0.6) { const d = 0.34 * Math.sqrt(h / 110); move(u, g, 0, h, d, 3); move(u + d, g, 0, -h, d, 2); u += 2 * d; } }

  // ---- the camera: a floor at a time, all of it in view, a little ahead of him; up the steps with him
  const ease = u => u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u), mid = k => k < FLOORS ? (LEV.rowsOf(all[k])[0] + LEV.rowsOf(all[k])[1]) / 2 : top + 128, soft = (fn, t, w) => { let s = 0, q = 0; for (let i = -6; i <= 6; i++) { const k = 1 + Math.cos(Math.PI * i / 6.5); s += k * fn(t + i / 6.5 * w); q += k; } return s / q; };
  const cy = t => { let y = mid(0); for (let k = 0; k < FLOORS; k++) y += (mid(k + 1) - mid(k)) * ease((t - tB(all[k].F.bX) + 0.4) / (tB(all[k + 1].F.bS) - tB(all[k].F.bX) - 0.4)); const p = soft(u => P(u).y, t, 0.12); return Math.max(p - 70, Math.min(p + 105, y)); };
  const cam = t => { const e = ease((t - tB(PL.END - 8)) / 2.6), x = soft(u => u < 0 ? path[0].x + 88 + V * u : P(u).x + 88, t, 0.35); return [x + (hx + 110 - x) * e, soft(cy, t, 0.2) + (top + 196 - soft(cy, t, 0.2)) * e]; }, STEP = 0.25, still = (t, d, xy, g) => { const a = c.group(); out.push(K.obj(211, xy[0], xy[1], { groups: [MACH, a], props: { 135: "1" } })); return on(t, x => K.trig(1914, x, { 71: String(a), 10: String(d), 30: "0", 85: "2" }), g); };
  for (let t = 0.75; t < tEnd - 0.05; t += STEP) still(t, STEP, cam(t + STEP));
  const Z = k => all[k].F.speed === "2x" ? 0.84 : 0.9, UP = 0.78, zoom = (t, z, d) => on(t, x => FX.T.zoomE(x, z, d, 1)); trg.push(FX.T.zoom(-12, Z(0), 0), FX.T.hideGameUI(-2), K.trig(1819, -11, {})); on(0.75, x => FX.T.zoom(x, Z(0), 0)); for (let k = 0; k < FLOORS; k++) { zoom(tB(all[k].F.bX) - 0.9, UP, 0.8); if (k + 1 < FLOORS) zoom(tB(all[k + 1].F.bS) - 0.3, Z(k + 1), 0.9); } zoom(tB(PL.END - 8), 0.6, 2.4);
  // coming back: what belongs to the floors before is switched off before he is carried over it, and the balcony has a camera of its own
  for (const b of L.spots.balcony) { const tp = L.sys.groups.tp(b.k); for (let j = 0; j < b.k; j++) trg.push(inG(LEV.toggle(76, 1700 + 30 * (b.k * 6 + j), SPAN(j), 0), tp)); const g = G.balcony(b.k), n = Math.round(LEV.BACK_S / STEP), at = i => { const t = b.t / TPS + i * STEP; return [b.x + b.dx * TPS * i * STEP + 88, i >= n ? cam(t)[1] : b.y + (cam(b.t / TPS + n * STEP)[1] - b.y)]; };
    for (let i = 0; i <= n; i++) { const q = still(1, i ? STEP : 0, at(i + (i ? 1 : 0)), g); q.x = +(b.x + 2 + b.dx * TPS * i * STEP).toFixed(1); } const z = K.trig(1913, b.x + 2, { 371: String(Z(b.k)), 10: "0", 85: "2" }); trg.push(inG(z, g)); }

  // ---- put together
  c.hideAtStart(MACH);
  // GD ends a level a little after its last thing, whatever that is: nothing stands past the end of the roof, or he would run off it first
  for (const list of [out, trg]) { const q = list.filter(o => o.x <= endX + 290); list.length = 0; for (const o of q) list.push(o); }
  const cov = require("../startfade.js").cover(out, path.slice(0, 400), { group: c.group(), until: 0.62, fade: 0.22 }), ORB = new Set([36, 84, 141, 1022, 1330, 1333, 1704, 1751]);
  for (const q of L.objects) if (ORB.has(q.id)) q.props = Object.assign({}, q.props, { 24: "3", 25: "720" }); else if (q.id !== 3801 && !(L.sys && L.sys.objects.includes(q))) q.props = Object.assign({}, q.props, { 135: "1" });
  const ink = { rgb: hex(ROOM) }, header = c.header(K.channels(L.header, { 1000: ink, 1001: ink, 1009: ink, 1002: ink })), pr = c.prelude();
  return { objects: EDGE.still(L.objects.concat(out, trg, pr, cov)), header, stats, counts: { play: L.objects.length, art: out.length, triggers: trg.length } };
}
module.exports = { dress, SUIT, SPAN };
