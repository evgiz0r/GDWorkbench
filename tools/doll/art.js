// tools/doll/art.js -- GDLM 125 dollhouse tower, dressed: the rooms (tools/doll/rooms.js), the house round them, the lights, the front that swings
// open as he comes, the camera and the end. Used by tools/dolltower.js.
//   dress(plan, T, L) -> { objects, header, stats }      L = fold.js level(plan, T, ...)
// Everything is drawn where it stands in the tower; a trigger is given by TIME (on(t, x => ...)) and folded with the floor he is on then.
// Layers: B5 / B4 the back of a room, B3 the dark between the lamps, B2 / B1 what he touches, T the closed front and what goes over him.
"use strict";
const FX = require("../effects.js"), K = require("../scenekit.js"), EDGE = require("../gdedge.js"), GLY = require("../glyphs.js"), { brush, hex, mix, rng } = require("../brush.js"), { flatGate } = require("../flatgate.js");
const PL = require("./plan.js"), FO = require("./fold.js"), RM = require("./rooms.js"), { G, HOME, CH } = FO, { PERIOD, T0, TPS, FLYING } = PL;
const INK = RM.INK, LAVA = ["#a31526", "#e8371c", "#ff7a22", "#ffd36b"], RED = "#e8232f", RIM = "#fff1dc", WALL = ["#5a4d86", "#463b6c", "#8d7fc0"], MACH = 6000;
const GROUND = ["kitchen", "workshop", "bath", "library", "toys", "bedroom", "music", "attic"], FLIGHT = ["boiler", "laundry", "tank", "greenhouse", "theatre", "nursery", "clockwork"];
const themeOf = (k, v) => k % 2 ? FLIGHT[((k - 1) / 2 + [0, 2, 4][v]) % 7] : GROUND[(k / 2 + [0, 3, 5][v]) % 8];
const KICK = { lowpad: "#ff8ad0", pad: "#ffd21f", bigpad: "#ff9a3c" }, ORBC = { blue: "#4fc3ff", yellow: "#ffe14a", dash: "#5fe36a", pink: "#ff8ad0", red: "#ff9a3c" };
const SKY = [[200, "#9a5a80"], [620, "#5a3f7c"], [1300, "#262a60"], [3300, "#151b48"], [4300, "#352f6e"], [4760, "#8a4f80"], [5100, "#e58a72"], [5500, "#ffc98a"], [5900, "#ffe0a8"]];
const sky = y => { let i = 0; while (i < SKY.length - 2 && y > SKY[i + 1][0]) i++; const [a, p] = SKY[i], [b, q] = SKY[i + 1]; return RM.quant(mix(p, q, Math.max(0, Math.min(1, (y - a) / (b - a))))); };

function dress(plan, T, L) {
  const out = [], trg = [], n = T.n, c = FX.context({ path: T.path, grid: { t0: T0, period: PERIOD }, ch0: 60, group0: 6001, share: true }), Q = brush({ c, out }), { rect, disk, bar, poly, tri, grad } = Q, rnd = rng(77);
  const tB = b => T0 + b * PERIOD, N = T.path.length - 1, tHome = tB(HOME.b + HOME.dt), V = 311.58, tEnd = tHome + (HOME.run - 20) / V, floors = T.floors, bOf = t => (t - T0) / PERIOD;
  // a trigger at a time: the floor he is on then; on a fold a little after it; at the end in the hidden lane
  const on = (t, fn) => { let x, k, q; if (t >= tHome + 0.03) { q = fn(HOME.x + V * (t - tHome)); q.props["170"] = String(CH + n); trg.push(q); return; }
    x = T.path[Math.max(0, Math.min(N, Math.round(t * TPS)))].x; if (x < 22) x = 22; k = T.at(x); if (x < T.S[k] + 8 && k) x = T.S[k] + 8; if (k + 1 < n && x > T.S[k + 1] - 4) { x = T.S[k + 1] + 8; k++; } trg.push(T.trig(fn(x), k)); };
  const tAt = x => { let a = 0, b = N; while (a < b) { const m = (a + b) >> 1; if (T.path[m].x < x) a = m + 1; else b = m; } return a / TPS; };
  const strip = (x, k) => T.S[k] < -1e8 ? x - FO.SHIFT : T.S[k] + floors[k].dir * (x - floors[k].from), from = k => k ? tB(plan.floors[k].F.b0) : tB(4), to = k => tB(plan.floors[k].F.b1);
  const alpha = (t, g, v, d) => on(t, x => K.alpha(x, g, v, d)), move = (t, g, dx, dy, d, e = 0) => on(t, x => K.move(x, g, dx, dy, d, e)), rot = (t, g, a, d, o) => on(t, x => K.rotate(x, g, a, d, o)), hid = () => c.hideAtStart(c.group());
  const scaleTo = (t, g, sx, sy, d, hub, e = 2) => on(t, x => K.trig(2067, x, { 51: String(g), 71: String(hub), 150: String(sx), 151: String(sy), 10: String(d), 30: String(e), 85: "2" }));
  const hub = (x, y) => { const g = c.group(); out.push(K.obj(211, x, y, { groups: [MACH, g], props: { 135: "1" } })); return g; };

  // ---- what moves in the rooms of a floor (one set of groups for its three rooms: only one of them is there)
  const lives = floors.map((f, k) => { const pair = () => [c.group(), c.group()], used = new Set(), W = { sway: pair(), bob: pair(), blink: pair(), spin: pair(), slide: pair() }, L = {};
    for (const q in W) L[q] = new Proxy(W[q], { get: (a, i) => { if (i === "0" || i === "1") used.add(q + i); return a[i]; } });
    const near = (x, d0 = 1.35, d1 = 1.1) => { const t = tAt(strip(x, k)); return [Math.max(from(k) - 0.5, t - d0), Math.min(to(k) + 0.6, t + d1)]; };
    L.swing = (x, y, i) => { const g = c.group(), h = hub(x, y), [a, b] = near(x), per = 2 * PERIOD, A = 7 + (i % 3) * 2, t0 = tB(Math.ceil(bOf(a))); let s = i % 2 ? 1 : -1, first = true; for (let t = t0; t < b; t += per) { rot(t, g, s * (first ? A : 2 * A), per, { centre: h, ease: 1 }); s = -s; first = false; } return g; };
    const tick = (g, h, x, a, every) => { const [p, q] = near(x); for (let t = tB(Math.ceil(bOf(p))); t < q; t += every * PERIOD) rot(t, g, a, 0.09, { centre: h, ease: 2 }); };
    L.hand = (P, x, y, i) => { const h = hub(x, y), a = c.group(), b = c.group(); P.bar(x, y, x + 2, y + 30, 5, INK, 6, a); P.bar(x, y, x + 15, y + 12, 6, INK, 6, b); P.disk(x, y, 9, 9, INK, 7); tick(a, h, x, 30, 1); tick(b, h, x, 30, 4); };
    L.needle = (P, x, y, i, z = 6) => { const h = hub(x, y), g = c.group(); P.bar(x, y, x + (i % 2 ? 6 : -6), y + 9, 2.4, RED, z, g); P.disk(x, y, 4.5, 4.5, INK, z + 1); const [p, q] = near(x); let s = i % 2 ? -1 : 1; for (let t = tB(Math.ceil(bOf(p))); t < q; t += PERIOD) { rot(t, g, s * 62, 0.2, { centre: h, ease: 2 }); s = -s; } };
    L.run = () => { const a = from(k) - (k ? 0.8 : 0), b = to(k) + 0.6, has = q => used.has(q); let s = 1;
      for (const i of [0, 1]) { if (has("spin" + i)) rot(a, W.spin[i], (i ? -80 : 64) * (b - a), b - a, {}); if (has("slide" + i)) move(a, W.slide[i], (i ? -26 : 30) * (b - a) * floors[k].dir, 0, b - a); }
      for (let t = tB(Math.ceil(bOf(a) / 2) * 2), j = 0; t < b; t += 2 * PERIOD, j++, s = -s) for (const i of [0, 1]) { const e = (i ? -1 : 1) * s, u = j ? 1 : 0.5; if (has("sway" + i)) move(t, W.sway[i], 7 * e * u, 0, 2 * PERIOD, 1); if (has("bob" + i)) move(t, W.bob[i], 0, 5 * e * u, 2 * PERIOD, 1); }
      for (let b1 = Math.ceil(bOf(a)); tB(b1) < b; b1++) for (const i of [0, 1]) if (has("blink" + i) && (b1 + i) % 2 === 0) { alpha(tB(b1), W.blink[i], 1, 0.05); alpha(tB(b1) + 0.16, W.blink[i], 0.35, 0.45); } };
    return L; });

  // ---- the things of the play, wherever they stand (o: the groups, the floor, the kit)
  const spikeAt = (x, y, d, g) => { tri(x - 19, x + 19, y - d, d * 37, INK, "B1", 700, g); tri(x - 16, x + 16, y, d * 32, RIM, "B1", 701, g); tri(x - 11.5, x + 11.5, y + d * 1.5, d * 23, RED, "B1", 702, g); };
  const starAt = (x, y, r, g, i) => { const s = (r + 6) * 1.45; for (const [w, h, z] of [[s + 5, INK, 690], [s, RIM, 691], [s - 7, RED, 692]]) for (let a = 0; a < 4; a++) Q.put(211, x, y, { ch: Q.C(h), z: "B1", zo: z, sx: w / 30, sy: w / 30, rot: a * 22.5, groups: g }); disk(x, y, r * 0.9, r * 0.9, "#8d1020", "B1", 693, g); };
  const kickAt = (q, x, g) => { const y = q.y, d = q.dir, col = KICK[q.kind] || KICK.pad, u = c.group(), Y = (a, b) => [Math.min(y + d * a, y + d * b), Math.max(y + d * a, y + d * b)], R = (a, b, e, f, h, z, gg = g) => { const p = Y(e, f); rect(x + a, p[0], x + b, p[1], h, "B1", z, gg); };
    R(-20, 20, -7, 4, INK, 705); R(-17, 17, -5, 1, "#5c4a86", 706); const gg = g.concat(u); R(-18, 18, 1, 9, INK, 707, gg); R(-15.5, 15.5, 2.5, 7.5, col, 708, gg); R(-15.5, 15.5, 5.5, 7.5, mix(col, "#ffffff", 0.6), 709, gg); const t = tB(q.b); move(t, u, 0, 13 * d, 0.06, 2); move(t + 0.12, u, 0, -13 * d, 0.3, 1); };
  const orbAt = (q, x, g) => { const col = ORBC[q.kind] || "#ffffff", y = q.y; disk(x, y, 46, 46, INK, "B1", 715, g); disk(x, y, 41, 41, mix(col, INK, 0.62), "B1", 716, g); const r = hid(), h = hub(x, y), gg = g.concat(r); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; bar(x + 27 * Math.cos(a), y + 27 * Math.sin(a), x + 38 * Math.cos(a), y + 38 * Math.sin(a), 4, col, "B1", 717, gg); }
    const t = tB(q.b); alpha(t, r, 1, 0); scaleTo(t, r, 1.7, 1.7, 0.34, h); alpha(t + 0.1, r, 0, 0.26); };
  const gateAt = (q, k, g) => { const f = floors[k], x = T.x(q.x, k), half = q.tall === 4 ? 150 : q.tall === 3 ? 113 : 45, m = u => 2 * x - u, M = f.dir > 0 ? Q : Object.assign({}, Q, { rect: (a, b, e, d, ...r) => rect(m(e), b, m(a), d, ...r), disk: (a, ...r) => disk(m(a), ...r), bar: (a, b, e, d, ...r) => bar(m(a), b, m(e), d, ...r), poly: (p, ...r) => poly(p.map(([a, b]) => [m(a), b]), ...r) });
    const y0 = Math.max(f.y0 + 26, q.y - half), y1 = Math.min(f.y1 - 26, q.y + half), F = flatGate(M, { c, x, y0, y1, kind: q.kind, g, w: 24, sign: Math.max(y0 + 40, Math.min(y1 - 40, q.y)) }), t = tAt(q.x); for (const z of F.pass(0)) on(t + z.x / V, x => { const w = Object.assign({}, z, { props: Object.assign({}, z.props) }); w.x = x; return w; }); };
  // how far he jumps is written where he takes off: one small arrow, more of them for a longer hold
  const base = way => Math.round(tAt(way.path[0].x - 0.01) * TPS);
  const hints = (way, k, g) => { const b0 = base(way); for (let i = 0; i < way.events.length; i++) { const e = way.events[i]; if (e.type !== "press") continue; const p = way.path[e.tick - b0]; if (!p || !p.grounded || FLYING.includes(p.mode)) continue; const rel = way.events[i + 1], hold = rel ? (rel.tick - e.tick) / TPS : 0, m = p.mode === "robot" ? Math.min(3, 1 + Math.round(hold / 0.11)) : 1, u = p.grav < 0 ? -1 : 1, x = T.x(p.x, k);
    if (p.mode === "ball" || p.mode === "spider") { for (const s of [-1, 1]) bar(x + s * 8, p.y + u * 26, x, p.y + u * 34, 3.6, "#ffe14a", "B1", 640, g); continue; }
    for (let j = 0; j < m; j++) for (const s of [-1, 1]) bar(x + s * 8, p.y + u * (26 + j * 9), x, p.y + u * (34 + j * 9), 3.6, "#ffe14a", "B1", 640, g); } };
  const dips = (pads, path, k, tag) => { for (let i = 0; i < pads.length; i++) { const p = pads[i], a = path.findIndex(q => q.x > p.x0 - 14 && q.x < p.x1 + 14 && Math.abs(q.y - p.y - p.dir * 15) < 0.8); if (a < 0) continue; const t = tAt(path[a].x - 0.01); move(t, tag[i], 0, -4 * p.dir, 0.06, 3); move(t + 0.07, tag[i], 0, 4 * p.dir, 0.28, 1); } };
  const X2 = (a, b, k) => { a = T.x(a, k); b = T.x(b, k); return [Math.min(a, b), Math.max(a, b)]; };

  // ---- the rooms
  const holeOf = k => floors[k] && floors[k].lid ? X2(T.S[k] - 24, T.S[k] + floors[k].lid, k) : null, holes = { gone: 0, kept: 0 };
  const seen = {}, WASH = [null, ["#ff8a3c", 0.1], ["#3a5cff", 0.13]], stats = [];
  const spinG = c.group(); // every star turns
  plan.floors.forEach((f, k) => f.rooms.forEach((r, v) => { const t = floors[k], name = themeOf(k, v), g = [G.room(k, v)], was = out.length, look = seen[name] = (seen[name] ?? -1) + 1, live = lives[k];
    const kit = RM.kit({ Q, c, x0: t.x0 - 26, x1: t.x1 + 26, y0: t.y0, y1: t.y1, groups: g, live, seed: 100 + k * 7 + v, sky, zo: 0 }); RM.THEMES[name](kit); const h = RM.clearHole(out, was, { y0: t.y0, y1: t.y1, lo: holeOf(k), hi: holeOf(k + 1) }); holes.gone += h.gone; holes.kept += h.kept;
    if (WASH[look]) rect(t.x0 - 26, t.y0, t.x1 + 26, t.y1, WASH[look][0], "B4", 420, g, { opacity: WASH[look][1] });
    const tags = r.way.pads.map(p => { const tag = c.group(), [a, b] = X2(p.x0, p.x1, k); RM.pad(kit, a, b, p.y, p.dir, tag, name); return tag; }); dips(r.way.pads, r.way.path, k, tags);
    // the ledge he turned on goes on into this room as far as this room needs it
    const led = r.way.on1, own = led && (k ? plan.floors[k - 1].up : plan.pre).pads.filter(p => p.y === led.y && p.dir === led.dir).reduce((m, p) => Math.max(m, p.x1), -1e9); if (led && led.x1 > own + 2) { const [a, b] = X2(Math.max(own, led.x0), led.x1, k); RM.pad(kit, a, b, led.y, led.dir, null, name); }
    r.cols.forEach((q, i) => { const [a, b] = X2(q.x0, q.x1, k); RM.column(kit, a, b, q.y, q.dir > 0 ? t.y0 : t.y1, q.dir, name, i); });
    r.guards.forEach((q, i) => { const x = T.x(q.x, k), up = i % 2 || q.y > (t.y0 + t.y1) / 2; bar(x, q.y, x, up ? t.y1 : t.y0, 5, INK, "B2", 280, g); bar(x, q.y, x, up ? t.y1 : t.y0, 2.2, "#8d83b4", "B2", 281, g); starAt(x, q.y, q.r, g.concat(spinG), i); });
    for (const q of r.way.spikes) spikeAt(T.x(q.x, k), q.y, q.dir, g); for (const q of r.way.kicks) kickAt(q, T.x(q.x, k), g); for (const q of r.way.orbs) orbAt(q, T.x(q.x, k), g); for (const q of r.way.gates) gateAt(q, k, g); hints(r.way, k, g);
    stats.push([k, v, name, r.mode, out.length - was]); }));
  lives.forEach(q => q.run()); on(0.1, x => K.rotate(x, spinG, 150 * 170, 170, {}));

  // ---- the ways up, the ledges, the garden's stones and the roof: always there
  const HOUSE = { kit: null }, neutral = (k, extra) => RM.kit({ Q, c, x0: floors[k].x0 - 26, x1: floors[k].x1 + 26, y0: floors[k].y0, y1: floors[k].y1, groups: extra || [], live: lives[k], seed: 9 + k, sky });
  plan.floors.forEach((f, k) => { const w = f.up; if (!w) return; const led = w.on1; if (led && f.rooms.length && led.x1 > w.path[0].x + 2) { const [a, b] = X2(w.path[0].x - 4, led.x1, k); RM.pad(neutral(k), a, b, led.y, led.dir, null, 'roof'); }
    for (const p of w.pads) { const j = k === n - 1 ? k : T.at((p.x0 + p.x1) / 2), lid = j > k ? floors[j].lid || 0 : 0, S = T.S[j];
      if (lid && p.x0 < S + lid) { // the trapdoor: planks that come in one after another once he has turned
        const m = Math.max(2, Math.round(lid / 48)), a0 = Math.max(p.x0, S - 24), w1 = (S + lid - a0) / m; for (let i = 0; i < m; i++) { const u = hid(), [a, b] = X2(a0 + i * w1, a0 + (i + 1) * w1, j), t = tB(f.F.b1) + 0.04 + (m - 1 - i) * 0.02; rect(a - 1, p.y - 33, b + 1, p.y + 3, INK, "B2", 300, u); rect(a + 1, p.y - 30, b - 1, p.y, "#7d6fb0", "B2", 301, u); rect(a + 1, p.y - 30, b - 1, p.y - 20, "#5f5290", "B2", 302, u); rect(a + 1, p.y - 6.5, b - 1, p.y, RM.CREAM, "B2", 306, u); alpha(t, u, 1, 0.09); }
        if (p.x1 > S + lid + 2) { const [a, b] = X2(S + lid, p.x1, j); RM.pad(neutral(j), a, b, p.y, p.dir, null, "roof"); } }
      else { const [a, b] = X2(p.x0, p.x1, j), tag = c.group(); RM.pad(neutral(j), a, b, p.y, p.dir, tag, "roof"); dips([p], k === n - 1 ? T.path.slice(T.tickOf(f.F.b0)) : w.path, j, [tag]); } }
    for (const q of w.spikes) spikeAt(T.x(q.x), q.y, q.dir, []); for (const q of w.kicks) kickAt(q, T.x(q.x), []); for (const q of w.orbs) orbAt(q, T.x(q.x), []); for (const q of w.gates) gateAt(q, T.at(q.x), []); hints(w, k, []); });
  const pre = plan.pre; for (const p of pre.pads) { const [a, b] = X2(p.x0, p.x1, 0), tag = c.group(); RM.pad(neutral(0), a, Math.min(b, 1e9), p.y, p.dir, tag, "greenhouse"); dips([p], pre.path, 0, [tag]); } for (const q of pre.spikes) spikeAt(T.x(q.x), q.y, q.dir, []); hints(pre, 0, []);

  // ---- the lava: exactly where the hazards are (rows of hidden saws along every floor and ceiling, and up the wall behind a turn)
  const waves = [c.group(), c.group()]; { let s = 1; for (let b = 0; b < HOME.b; b += 2, s = -s) for (const i of [0, 1]) move(tB(b), waves[i], (i ? -1 : 1) * s * (b ? 9 : 4.5), 0, 2 * PERIOD, 1); }
  const saws = L.objects.filter(q => q.id === 1705 && !(q.props && q.props["57"])), runs = y => { const xs = saws.filter(q => Math.abs(q.y - y) < 0.1).map(q => q.x).sort((a, b) => a - b), r = []; for (const x of xs) { const e = r[r.length - 1]; if (e && x - e[1] < 31) e[1] = x; else r.push([x, x]); } return r.map(([a, b]) => [a - 13, b + 13]); };
  const lava = (a, b, y, d) => { const p = (u, v) => [Math.min(y + d * u, y + d * v), Math.max(y + d * u, y + d * v)], R = (u, v, h, z) => { const q = p(u, v); rect(a, q[0], b, q[1], h, "B1", z); }; R(4, 24.5, INK, 598); R(4, 21, LAVA[1], 600); R(4, 9, LAVA[0], 601); R(17, 21, LAVA[2], 602);
    for (let x = a + 18, i = 0; x < b - 14; x += 46, i++) { const g = waves[i % 2]; tri(x - 17, x + 17, y + d * 20.5, d * 7, LAVA[2], "B1", 599, g, i % 2 ? 0.35 : 0.65); bar(x - 8, y + d * 20, x + 7, y + d * 20, 2.4, LAVA[3], "B1", 603, g); } grad(a, b, y + d * 22, d * 40, "#ff5a1f", "B3", 520, null, 0.42); };
  floors.forEach((f, k) => { if (k === n - 1) return; for (const [a, b] of runs(f.y0 + 4)) lava(a, b, f.y0, 1); for (const [a, b] of runs(f.y1 - 4)) lava(a, b, f.y1, -1);
    const w = saws.filter(q => Math.abs(q.x - (f.to + f.dir * 13)) < 0.1 && q.y > f.y0 && q.y < f.y1).map(q => q.y); if (w.length) { const y0 = f.y0 + 18, y1 = Math.max(...w) + 13, x = f.to + f.dir * 13; rect(x - 14, y0, x + 14, y1, INK, "B1", 604); rect(x - 11, y0, x + 11, y1 - 2.5, RED, "B1", 605); rect(x - 8, y0, x - 4, y1 - 4, "#ff9a7a", "B1", 606); for (let y = y0 + 16; y < y1 - 6; y += 34) rect(x - 12.5, y, x + 12.5, y + 5, "#ffc9a8", "B1", 607); } });

  // ---- the house: beams between the floors, walls that step in and out, the sky and its things beside them
  const minX = Math.min(...floors.map(f => f.x0)), maxX = Math.max(...floors.map(f => f.x1));
  floors.forEach((f, k) => { const u = floors[k - 1], a = Math.min(f.x0, u ? u.x0 : f.x0) - 66, b = Math.max(f.x1, u ? u.x1 : f.x1) + 66, y = f.y0, H = k < n - 1 ? f.y1 : f.y0;
    // the beam: under the lava of the floor over it, broken where the way comes up
    const gaps = u ? (() => { const r = runs(y - 4), g = []; for (let i = 0; i + 1 < r.length; i++) if (r[i + 1][0] - r[i][1] > 20) g.push([r[i][1], r[i + 1][0]]); const end = u.dir > 0 ? [r[r.length - 1][1], u.x1 + 26] : [u.x0 - 26, r[0][0]]; if (end[1] - end[0] > 50) g.push(end); return g; })() : [], spans = []; let x = a; for (const [p, q] of gaps.sort((p, q) => p[0] - q[0])) { if (p > x) spans.push([x, p]); x = Math.max(x, q); } spans.push([x, b]);
    for (const [p, q] of spans) if (q - p > 4) { rect(p, y - 7, q, y + 7, INK, "B1", 610); rect(p, y - 4.5, q, y + 4.5, WALL[0], "B1", 611); rect(p, y + 1.5, q, y + 4.5, WALL[2], "B1", 612); }
    if (H > f.y0) for (const s of [-1, 1]) { const w0 = s < 0 ? f.x0 - 66 : f.x1 + 26; rect(w0 - 3, f.y0, w0 + 43, f.y1, INK, "B2", 200); rect(w0, f.y0, w0 + 40, f.y1, WALL[0], "B2", 201); rect(s < 0 ? w0 : w0 + 34, f.y0, s < 0 ? w0 + 6 : w0 + 40, f.y1, WALL[2], "B2", 202); for (let q = f.y0 + 14, i = 0; q < f.y1 - 12; q += 32, i++) rect(w0 + (i % 2 ? 9 : 17), q, w0 + (i % 2 ? 23 : 32), q + 10, WALL[1], "B2", 203); }
    // eaves, where the floor under this one is wider
    if (u) for (const s of [-1, 1]) { const o = s < 0 ? f.x0 - 66 : f.x1 + 66, e = s < 0 ? u.x0 - 66 : u.x1 + 66; if ((e - o) * s < 30) continue; const L0 = Math.min(o, e) - (s < 0 ? 16 : 0), L1 = Math.max(o, e) + (s > 0 ? 16 : 0); for (let q = 0; q < 3; q++) { const i = q * 16 * s, p0 = s < 0 ? L0 - i : L0, p1 = s < 0 ? L1 : L1 - i; if (p1 - p0 > 8) { rect(p0 - 2, y + 6 + q * 13, p1 + 2, y + 20 + q * 13, INK, "B3", 660 + q * 2); rect(p0, y + 8 + q * 13, p1, y + 18 + q * 13, q % 2 ? "#8a3f5e" : "#a34c66", "B3", 661 + q * 2); } } }
    // the sky beside it
    const m = Math.max(1, Math.round((H - f.y0 || 1) / 82)); if (H > f.y0) for (let i = 0; i < m; i++) { const y0 = f.y0 + (f.y1 - f.y0) * i / m, y1 = f.y0 + (f.y1 - f.y0) * (i + 1) / m + 0.6, h = sky((y0 + y1) / 2); if (k < 2) rect(-260, y0, f.x0 - 60, y1, h, "B5", 2); else rect(f.x0 - 620, y0, f.x0 - 60, y1, h, "B3", 550); rect(f.x1 + 60, y0, f.x1 + 620, y1, h, "B3", 550); } // over the back of the rooms: what drifts out of a room is gone behind it
    for (const s of [-1, 1]) for (let i = 0; i < 7; i++) { const q = s < 0 ? f.x0 - 90 - rnd() * 330 : f.x1 + 90 + rnd() * 330, y = f.y0 + rnd() * (f.y1 - f.y0); if (k > 2 && k < n - 1) { const z = 3 + rnd() * 3; rect(q - z / 2, y - z / 2, q + z / 2, y + z / 2, "#c9cff2", "B3", 552); } } });
  const cloud = (x, y, s, h, z = "B3", zo = 555, g) => { for (const [a, b, q] of [[-60, 60, 18], [-40, 44, 34], [-20, 18, 48]]) { rect(x + a * s, y, x + b * s, y + q * s, h, z, zo, g); for (const e of [a, b]) disk(x + e * s, y + q * s / 2, q * s, q * s, h, z, zo, g); } };
  // beside each turn something of the garden and the night; three times the child whose house this is looks in
  const eye = (x, y, s) => { const g = hid(), look = c.group(), lid = c.group(), gg = [g], t = tB(plan.floors.find(f => f.F.b1 > 0 && floors[f.F.k].y0 <= y && floors[f.F.k].y1 > y).F.b1); disk(x, y, 250, 270, "#d99a86", "B3", 580, gg); disk(x, y - 6, 128, 112, INK, "B3", 581, gg); disk(x, y - 6, 118, 102, "#f4efe6", "B3", 582, gg); disk(x - s * 14, y - 6, 62, 62, "#3f8f9a", "B3", 583, [g, look]); disk(x - s * 14, y - 6, 34, 34, INK, "B3", 584, [g, look]); disk(x - s * 22, y + 6, 15, 15, "#ffffff", "B3", 585, [g, look]); for (const e of [-1, 0, 1]) bar(x + e * 34, y + 46 - Math.abs(e) * 8, x + e * 46, y + 66 - Math.abs(e) * 8, 6, INK, "B3", 585, gg); bar(x - 58, y + 88, x + 50, y + 98, 12, "#6b3f3a", "B3", 585, gg);
    alpha(t - 2.3, g, 1, 0.4); move(t - 0.9, look, 0, 26, 0.7, 1); alpha(t + 1.4, g, 0, 0.3); };
  floors.forEach((f, k) => { if (k < 1 || k > n - 2) return; const s = f.dir, x = s > 0 ? f.x1 + 230 : f.x0 - 230, y = (f.y0 + f.y1) / 2; if (k === 4 || k === 9 || k === 13) eye(x, y + 10, s); else { cloud(x + 30 * s, y - 60 + (k % 3) * 40, 1.1, RM.quant(mix(sky(y), "#ffffff", 0.16))); if (k === 7) { disk(x, y + 70, 92, 92, "#f2ead0", "B3", 555); disk(x + 26, y + 84, 78, 78, sky(y + 80), "B3", 556); } } });

  // the garden at dusk
  { const x0 = -260, x1 = floors[0].x0 - 60, y = 300; rect(x0, 60, x1 + 60, y, "#2b2250", "B5", 3); const hill = (cx, w, h, col, z) => { disk(cx, y - 10, w, h * 2, col, "B5", z); }; hill(300, 900, 130, "#4a3570", 5); hill(960, 760, 170, "#3f2f66", 6); disk(620, 520, 120, 120, "#ffb98a", "B5", 4);
    for (let x = 20, i = 0; x < x1; x += 150 + (i * 47) % 60, i++) { const h = 66 + (i * 31) % 50; rect(x - 6, y - 30, x + 6, y + h * 0.6, "#241c44", "B4", 20); for (const [a, b, d] of [[0, h, 82], [-28, h * 0.74, 58], [28, h * 0.78, 60]]) disk(x + a, y + b, d, d, i % 2 ? "#33305e" : "#2c3560", "B4", 21); }
    for (let x = x0; x < x1; x += 34) { rect(x, y - 34, x + 9, y + 34, "#5c4a86", "B4", 30); tri(x - 1, x + 10, y + 34, 9, "#5c4a86", "B4", 30); } rect(x0, y + 6, x1, y + 12, "#5c4a86", "B4", 29); rect(x0, 40, x1 + 60, y - 28, "#231b42", "B3", 30); rect(x0, y - 34, x1 + 60, y - 26, "#4f7a5e", "B3", 31);
    for (let i = 0; i + 1 < pre.pads.length; i++) { const a = T.x(pre.pads[i].x1, 0), b = T.x(pre.pads[i + 1].x0, 0); rect(a, 180, b, 286, INK, "B1", 598); rect(a, 214, b, 283, LAVA[1], "B1", 600); rect(a, 190, b, 214, LAVA[0], "B1", 600); rect(a, 279, b, 283, LAVA[2], "B1", 602); for (let x = a + 16, j = 0; x < b - 10; x += 30, j++) tri(x - 13, x + 13, 282.5, 7, LAVA[2], "B1", 599, waves[j % 2]); grad(a, b, 284, 50, "#ff5a1f", "B3", 520, null, 0.42); }
    rect(x1 + 40, 40, floors[0].x1 + 760, y - 6, "#231b42", "B3", 30); rect(x1 + 40, y - 12, floors[0].x1 + 760, y - 6, "#4f7a5e", "B3", 31); }

  // ---- the lamps: the room lies dark, and on the beat a bay lights up just before he runs into it. Some floors go dark in the middle instead
  const DARK = { opacity: 0.56 };
  floors.forEach((f, k) => { if (k === n - 1) return; const F = plan.floors[k].F, sp = f.F.speed === "2x" ? 387.42 : V, w = 2 * PERIOD * sp, m = Math.ceil((f.x1 - f.x0 + 52) / w), kind = k % 3, lead = 2, mid = tB(F.b0 + Math.round((F.b1 - F.b0) / 8) * 4);
    for (let i = 0; i < m; i++) { const a = f.dir > 0 ? f.x0 - 26 + i * w : f.x1 + 26 - (i + 1) * w, A = Math.max(f.x0 - 26, a), B = Math.min(f.x1 + 26, a + w), g = kind === 1 ? hid() : c.group(), near = f.dir > 0 ? A : B, t = tAt(strip(Math.max(f.x0, Math.min(f.x1, near)), k)); rect(A, f.y0, B, f.y1, "#0d0a24", "B3", 500, g, DARK);
      if (kind === 1) alpha(mid + Math.max(0, (i - m / 2) * 0.03), g, 1, 0.3); else { const t1 = Math.max(from(k) + (k ? 0.02 : 0) + i * 0.09, tB(Math.floor(bOf(t)) - lead)); alpha(t1, g, 0.18, 0.05); alpha(t1 + 0.08, g, 0.6, 0.04); alpha(t1 + 0.15, g, 0, 0.12); } }
    if (kind === 2) { const g = hid(); rect(f.x0 - 26, f.y0, f.x1 + 26, f.y1, ["#7a2cff", "#ff5a2c", "#00b8a8"][(k / 3 | 0) % 3], "B4", 421, g, { opacity: 0.2 }); alpha(mid, g, 1, 0.35); }
    // when he has gone up, the lights go out under him
    const off = hid(); if (k < n - 2) { rect(f.x0 - 26, f.y0 + 4, f.x1 + 26, f.y1 - 4, "#0b0820", "T1", 50, off, { opacity: 0.62 }); alpha(to(k) + 0.55, off, 1, 0.5); } });

  // ---- the front of the house: shut until he comes; the bays swing open one after another
  floors.forEach((f, k) => { if (k === n - 1) return; const m = Math.max(4, Math.round((f.x1 - f.x0 + 52) / 330)), w = (f.x1 - f.x0 + 52) / m, H = f.y1 - f.y0, y0 = f.y0 + 5, y1 = f.y1 - 5, body = ["#4b3f78", "#3f4a7c", "#5a3f6e"][k % 3], t0 = k ? tB(plan.floors[k - 1].F.b1 - 4.5) : tB(5);
    for (let i = 0; i < m; i++) { const j = f.dir > 0 ? i : m - 1 - i, a = f.x0 - 26 + j * w, b = a + w, x = (a + b) / 2, g = c.group(), h = hub(f.dir > 0 ? b : a, (y0 + y1) / 2), R = (p, q, r, s, col, z) => rect(p, q, r, s, col, "T3", z, g);
      R(a, y0, b, y1, body, 10); for (let y = y0 + 34; y < y1 - 10; y += 34) R(a, y, b, y + 2, mix(body, INK, 0.35), 11); for (const p of [a, b - 7]) R(p, y0, p + 7, y1, mix(body, "#ffffff", 0.2), 13);
      const wy = f.y0 + H * 0.3, wh = H * 0.44, on = (i * 7 + k * 5) % 4; R(x - 44, wy - 7, x + 44, wy + wh + 7, mix(body, "#ffffff", 0.32), 14); R(x - 38, wy, x + 38, wy + wh, on === 1 ? "#1c1840" : "#e8b070", 15); R(x - 2, wy, x + 2, wy + wh, mix(body, "#ffffff", 0.32), 16); R(x - 38, wy + wh / 2 - 2, x + 38, wy + wh / 2 + 2, mix(body, "#ffffff", 0.32), 16);
      for (const s of [-1, 1]) R(s < 0 ? x - 78 : x + 47, wy - 4, s < 0 ? x - 47 : x + 78, wy + wh + 4, "#6a3a5c", 14); R(x - 56, wy - 17, x + 56, wy - 7, "#8a4a62", 15);
      const t = t0 + (i < 2 ? i * 0.12 : 0.3 + Math.min(i, 5) * 0.08); scaleTo(t, g, 0.03, 1, 0.34, h, 2); alpha(t + 0.3, g, 0, 0.08); } });

  // ---- the roof, the chimney, the child, the sign
  const R = floors[n - 1], end = FO.home(T), cx = end.x, ry = R.y0; { const a = R.x0 - 420, b = R.x1 + 66, u = floors[n - 2], A = u.x0 - 90, B2 = u.x1 + 90;
    for (let q = 0; q < 14; q++) { const y0 = ry + q * 62, h = sky(y0 + 30); rect(cx - 900, y0, u.x1 + 640, y0 + 62.6, h, "B5", 2); } for (const [x, y, s] of [[cx - 520, ry + 380, 1.3], [cx + 420, ry + 250, 1.1], [cx + 900, ry + 160, 1.3], [u.x1 + 120, ry + 60, 1.2], [cx - 160, ry + 470, 0.9]]) cloud(x, y, s, RM.quant(mix(sky(y), "#fff3e0", 0.4)));
    rect(A, ry - 2, B2, ry + 30, INK, "B3", 300); for (let i = 0, x = A; x < B2; x += 34, i++) { rect(x + 1.5, ry + 16, x + 32.5, ry + 28, i % 2 ? "#a34c66" : "#b9586f", "B3", 302); rect(x - 15.5, ry + 2, x + 15.5, ry + 14, i % 2 ? "#8a3f5e" : "#97465f", "B3", 301); }
    // the chimney he jumps into, in front of him
    const ty = Math.round(end.y - 6), c0 = cx - 44, c1 = cx + 30; rect(c0 - 3, ry + 26, c1 + 3, ty, INK, "T1", 20); rect(c0, ry + 26, c1, ty, "#b0607a", "T1", 21); for (let y = ry + 34, i = 0; y < ty - 12; y += 14, i++) for (let x = c0 + (i % 2 ? 4 : 14); x < c1 - 14; x += 24) rect(x, y, x + 17, y + 8, "#93506c", "T1", 22); rect(c0 - 11, ty - 3, c1 + 11, ty + 13, INK, "T1", 23); rect(c0 - 8, ty, c1 + 8, ty + 10, RM.CREAM, "T1", 24);
    for (let i = 0; i < 6; i++) { const g = hid(), s = 26 + (i % 3) * 14, x = cx - 6 + (i % 2 ? 9 : -9); disk(x, ty + 12, s, s, i % 2 ? "#ffe9d2" : "#ffd3b0", "T1", 30, g); const t = tHome - 0.02 + i * 0.09 + (i > 3 ? 0.8 : 0); alpha(t, g, 0.95, 0.03); move(t, g, (i % 2 ? 1 : -1) * (14 + i * 7) - 20, 90 + i * 26, 1.7, 2); alpha(t + 0.7, g, 0, 0.9); }
    // the child comes up behind the roof and looks where he went
    const kid = hid(), hands = hid(), look = c.group(), lid = hid(), kx = cx - 250, ky = ry - 60, D = (x, y, w, h, col, z, g = [kid]) => disk(kx + x, ky + y, w, h, col, "B5", z + 4, g); D(0, 26, 330, 320, "#5a2f3a", 1); D(-150, -20, 90, 130, "#5a2f3a", 1); D(150, -20, 90, 130, "#5a2f3a", 1); D(0, 0, 280, 270, "#f0b49a", 2); D(-92, -40, 62, 40, "#f59a8a", 3); D(92, -40, 62, 40, "#f59a8a", 3); poly([[kx - 138, ky + 40], [kx + 138, ky + 40], [kx + 96, ky + 128], [kx, ky + 150], [kx - 96, ky + 128]], "#5a2f3a", "B5", 8, kid); for (const s of [-1, 0, 1]) D(s * 82, 52, 96, 46, "#5a2f3a", 4);
    for (const s of [-1, 1]) { D(s * 58, -4, 66, 74, INK, 5); D(s * 58, -4, 59, 67, "#fdf8ee", 6); D(s * 58, -6, 38, 42, "#3f8f9a", 7, [kid, look]); D(s * 58, -6, 22, 25, INK, 8, [kid, look]); D(s * 58 + 7, 6, 10, 10, "#ffffff", 9, [kid, look]); D(s * 58, -4, 72, 80, "#f0b49a", 10, [kid, lid]); bar(kx + s * 58 - 30, ky - 8, kx + s * 58 + 30, ky - 8, 5, INK, "B5", 15, [kid, lid]); }
    for (let i = 0; i < 6; i++) { const f = u => -72 - 14 * (1 - Math.pow(u / 34, 2)); const a0 = -34 + i * 11.3; bar(kx + a0, ky + f(a0), kx + a0 + 11.8, ky + f(a0 + 11.3), 6, "#8f3f4a", "B5", 9, kid); } D(0, -36, 20, 14, "#e59a80", 5);
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const x = kx + s * 210 + (i - 1.5) * 21; rect(x - 9, ry - 20, x + 9, ry + 34 + (i % 3 ? 6 : 0), "#f0b49a", "B2", 400 + i, hands); disk(x, ry + 34 + (i % 3 ? 6 : 0), 18, 18, "#f0b49a", "B2", 400 + i, hands); rect(x - 5, ry + 30 + (i % 3 ? 6 : 0), x + 5, ry + 39 + (i % 3 ? 6 : 0), "#ffd9c8", "B2", 410, hands); }
    const tk = tHome + 0.55; alpha(tk - 0.1, kid, 1, 0.02); move(tk, kid, 0, 172, 1.0, 5); alpha(tk - 0.18, hands, 1, 0.05); move(tk - 0.18, hands, 0, 5, 0.1, 2); move(tk + 1.3, look, 10, -9, 0.3, 2); alpha(tk + 2.1, lid, 1, 0.01); alpha(tk + 2.24, lid, 0, 0.01); alpha(tk + 2.42, lid, 1, 0.01); alpha(tk + 2.56, lid, 0, 0.01); move(tk + 3, look, 14, 14, 0.4, 2);
    // the sign: who made it, and the house of this run in small, its rooms lit where he was
    const sx = cx + 300, sy = ry + 236, sg = hid(); const box = (a, b, d, e) => { rect(a - 6, b - 6, d + 6, e + 6, INK, "B3", 640, sg); rect(a - 3, b - 3, d + 3, e + 3, "#ffd9a0", "B3", 641, sg); rect(a, b, d, e, "#3a3068", "B3", 642, sg); }; for (const s of [-1, 1]) rect(sx + s * 130 - 6, ry + 20, sx + s * 130 + 6, sy, "#6a4a5c", "B3", 630, sg); box(sx - 190, sy - 70, sx + 190, sy + 66);
    for (const [s, h, y, col] of [["MADE BY EVGIZ0R", 26, sy + 20, "#ffe2a8"], ["GDWORKBENCH", 17, sy - 26, "#a5d8ff"]]) { const t = GLY.text(sx, y, s, { h, ch: Q.C(col), layer: 2, z: 65, g: sg, wrap: 60 }); out.push(...(t.objects || t)); }
    alpha(tHome + 1.5, sg, 1, 0.5);
    const mx = cx + 62, my = ry + 16, mg = hid(), cw = 15, ch = 15; rect(mx - 34, my - 12, mx + 34, my + 15 * ch + 12, INK, "B3", 640, mg); rect(mx - 31, my - 9, mx + 31, my + 15 * ch + 9, "#6d5f96", "B3", 641, mg); poly([[mx - 44, my + 15 * ch + 9], [mx + 44, my + 15 * ch + 9], [mx, my + 15 * ch + 44]], "#a34c66", "B3", 642, mg);
    for (let k = 0; k < n - 1; k++) for (let v = 0; v < 3; v++) { const x = mx + (v - 1) * 19, y = my + k * ch + ch / 2; rect(x - 7.5, y - 5.5, x + 7.5, y + 5.5, "#2a2148", "B3", 643, mg); const g = hid(); rect(x - 7.5, y - 5.5, x + 7.5, y + 5.5, RM.STYLE[themeOf(k, v)][0], "B3", 645, [g, G.room(k, v)]); rect(x - 3, y - 2.5, x + 3, y + 2.5, "#ffe9b0", "B3", 646, [g, G.room(k, v)]); alpha(tHome + 1.9 + k * 0.075, g, 1, 0.08); }
    alpha(tHome + 1.4, mg, 1, 0.4); }

  // ---- the camera: a floor at a time, looking a little ahead of him; at the end back as far as GD lets it
  const cut = floors.map((f, k) => k ? (() => { const y = f.y0, t1 = T.tickOf(plan.floors[k].F.b0); let i = t1; while (i > 0 && T.path[i].y > y) i--; return i / TPS; })() : -9), kAt = t => { let k = 0; while (k + 1 < n && t >= cut[k + 1]) k++; return k; };
  // the camera leaves for the next floor LEAD s before he is through the hole, so where he lands is in the picture before the last click;
  // it never leaves him behind: he stays FOOT over the picture's bottom edge
  const LEAD = 0.52, FOOT = 52, py = t => T.path[Math.max(0, Math.min(N, Math.round(Math.min(t, tHome) * TPS)))].y, low = t => { let y = 1e9; for (let u = -0.3; u <= 0.3; u += 0.05) y = Math.min(y, py(t + u)); return y; }; for (let k = 1; k < n; k++) cut[k] -= LEAD;
  const ZOOM = k => { const F = plan.floors[k].F, fly = k % 2; return k === n - 1 ? 0.92 : fly ? (F.speed === "2x" ? 0.82 : 0.86) : F.speed === "2x" ? 0.9 : 0.95; };
  const at = t => { const p = T.path[Math.max(0, Math.min(N, Math.round(Math.min(t, tHome) * TPS)))], k = T.at(p.x), f = floors[k]; return T.x(p.x, k) + f.dir * 72; }, cy = t => { const k = kAt(Math.min(t, tHome)), f = floors[k]; return k === n - 1 ? f.y0 + 118 : (f.y0 + f.y1) / 2; };
  const soft = (fn, t, w) => { let s = 0, q = 0; for (let i = -8; i <= 8; i++) { const u = i / 8.5, k = 1 + Math.cos(Math.PI * u); s += k * fn(t + u * w); q += k; } return s / q; }, END = [cx + 20, ry + 200], ease = u => u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u);
  const cam = t => { const x = soft(at, t, 0.5), y = Math.min(soft(cy, t, 0.8), soft(low, t, 0.1) + 160 / ZOOM(kAt(t)) - FOOT), e = ease((t - tHome - 0.35) / 2.4); return [x + (END[0] - x) * e, y + (END[1] - y) * e]; };
  const STEP = 0.25, CAM0 = 0.75; for (let t = CAM0; t < tEnd - 0.1; t += STEP) { const a = c.group(), [X, Y] = cam(t + STEP); out.push(K.obj(211, X, Y, { groups: [MACH, G.unseen, a], props: { 135: "1" } })); on(t, x => K.trig(1914, x, { 71: String(a), 10: String(STEP), 30: "0", 85: "2" })); }
  trg.push(FX.T.zoom(-12, ZOOM(0), 0), FX.T.hideGameUI(-2), K.trig(1819, -11, {})); on(CAM0, x => FX.T.zoom(x, ZOOM(0), 0)); for (let k = 1; k < n; k++) if (Math.abs(ZOOM(k) - ZOOM(k - 1)) > 0.001) on(cut[k] - 0.45, x => FX.T.zoomE(x, ZOOM(k), 0.9, 1)); on(tHome + 0.35, x => FX.T.zoomE(x, 0.4, 2.4, 1));

  // ---- put together
  const cov = require("../startfade.js").cover(out, T.path.map((p, i) => ({ ...p, x: p.x < 20 && i < 20 ? p.x : p.x + FO.SHIFT })).slice(0, 400), { group: c.group(), until: 0.9, fade: 0.25 });
  const ORB = new Set([36, 84, 141, 1022, 1330, 1333, 1704, 1751]); for (const q of L.objects) if (!ORB.has(q.id) && q.id !== 3801) q.props = Object.assign({}, q.props, { 135: "1" }); else if (ORB.has(q.id)) q.props = Object.assign({}, q.props, { 24: "3", 25: "60" });
  const ink = { rgb: hex("#161c48") }, header = c.header(K.channels(L.header, { 1000: ink, 1001: ink, 1009: ink, 1002: ink })), pr = c.prelude();
  return { objects: EDGE.still(L.objects.concat(out, trg, pr, cov && cov.triggers || [])), header, stats, counts: { holeProps: `${holes.gone} out, ${holes.kept} kept`, art: out.length, triggers: trg.length, prelude: pr.length } };
}
module.exports = { dress, themeOf, sky };
