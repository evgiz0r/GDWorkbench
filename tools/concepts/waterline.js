#!/usr/bin/env node
// node tools/concepts/waterline.js [--vet] [--out levels/lab/x.gdlvl]    -> levels/lab/gdlm_waterline_lab.gdlvl + .planned.json
//
// Concept "Waterline" (CONCEPTS.md): the ship is a dolphin. Gravity always pulls to the surface of the sea, from both sides: hold = away
// from the water on the side he is on (higher over it, deeper under it), let go = back to it. Sea stacks are leapt, tall ships are dived under.
// How: the surface is a sheet of hidden gravity gates lying flat (normal gravity just over the line, flipped just under it), GD's own ship.
"use strict";
if (require.main === module) require("../heavy.js").claim();
const { GD } = require("../io.js"), BP = require("../../lib/beatplan.js"), CK = require("../conceptkit.js"), { O, QUIET, saw } = BP, { mix, rng } = CK;
const W = 600, SONG = CK.songAt("720737", 32), BASE = "levels/lab/gdlm_waterline_lab.gdlvl", FAST = 18;
const copy = s => ({ ...s, used: (s.used || []).slice() }); // (P.copy takes no state: it copies the plan's own)
const END = 33, D = 18, D2 = 9, NEED = 30;   // D: ticks a press or release may come early / late (75 ms each way) in every hazard's room

// one leap or dive after another, found by trying: each candidate is a hold (press on a half beat) flown five to nine ways -- as planned, its
// own press / release D ticks off, and the last one's -- and what they ALL clear is the size of the rock (or hull) that may stand there
function flight(P, b1, speed, start, keep = 20) {
  const w = P.world(), per = P.period, tk = P.tickOf, fly = (s, E, till, held = false) => { s = copy(s); const ys = []; let j = 0, h = held; while (s.tick < till && !s.dead) { while (j < E.length && E[j] <= s.tick) { if (E[j] === s.tick) h = !h; j++; } GD.step(w, s, { press: h && !held, held: h }); held = h; ys.push(s.y - W); } return { s, ys }; };
  const dbg = { side: 0, dead: 0, low: 0, end: 0, H: [] }; let beam = [start || { sc: 0, vs: [P.copy(P.state())], free: P.beatNow() + 0.4, list: [], kinds: "" }], best = null;
  for (let step = 0; step < 40 && beam.length; step++) { const nx = [];
    for (const n of beam) for (let p = Math.ceil(n.free * 2) / 2; p <= n.free + 2.5; p += 0.5) { const T0 = n.vs[0].tick, pt = tk(p); if (pt - D <= T0) continue;
      // the side he is on when he presses must be the same however early or late the finger is
      const pre = n.vs.map(s => fly(s, [], pt + D + 1)), sg = Math.sign(pre[0].ys[pt - T0]); if (pre.some(q => q.s.dead || [-D, 0, D].some(d => Math.sign(q.ys[pt - T0 + d]) !== sg || Math.abs(q.ys[pt - T0 + d]) < 3))) { dbg.side++; continue; }
      for (const len of [0.5, 0.75, 1]) { const rt = tk(p + len), till = rt + Math.round(2.6 * per * 240), all = [];
        n.vs.forEach((s, i) => { all.push(fly(s, [pt, rt], till)); if (!i) for (const [a, c] of [[-D, 0], [D, 0], [0, -D], [0, D]]) all.push(fly(s, [pt + a, rt + c], till)); }); if (all.some(q => q.s.dead)) { dbg.dead++; continue; }
        const N = till - T0, env = new Float64Array(N).fill(1e9), far = new Float64Array(N).fill(-1e9); for (const q of all) for (let i = 0; i < N; i++) { const v = sg * q.ys[i]; env[i] = Math.min(env[i], v); far[i] = Math.max(far[i], v); }
        let c = pt - T0, z = c; while (z < N && sg * all[0].ys[z] > 0) z++; for (let i = pt - T0; i < z; i++) if (env[i] > env[c]) c = i; let H = 0, w = 0; const v = speed > 1 ? 387.42 : 311.58; for (const ww of [108, 86, 66, 50]) { const hw = Math.round(ww / v * 240); if (c - hw < 0 || c + hw >= N) continue; let g = 1e9; for (let d = -hw; d <= hw; d += 3) { const u = shape(d / hw); if (u > 0.05) g = Math.min(g, (env[c + d] - 15 + FOOT) / u - FOOT); } if (g + ww / 6 > H + w / 6) { H = g; w = ww; } }
        if (H < NEED || Math.max(...all[0].ys.map(v => sg * v)) > 215 || Math.max(...far) > 285) { dbg.low++; dbg.H.push(Math.round(H)); continue; }
        // his way back through the line, where the next hold may start
        let k = c; while (k < N && sg * all[0].ys[k] > 0) k++; const T1 = rt + D + 2, vs = [[0, 0], [-D2, 0], [D2, 0], [0, -D2], [0, D2]].map(([a, c]) => fly(n.vs[0], [pt + a, rt + c], T1).s);
        const kind = sg > 0 ? "o" : "u", ks = n.kinds + kind, run = /(.)\1\1$/.test(ks) ? 60 : /(ouou|uouo)uo?$/.test(ks) ? 14 : 0, gap = p - (n.list.length ? n.list[n.list.length - 1].r : p - 1), at = (T0 + c) / 240;
        nx.push({ sc: n.sc + Math.min(H, 105) + (len === 0.75 ? 0 : 6) + (p % 1 ? 0 : 8) - run - 26 * Math.max(0, gap - 0.5) - 24, vs, free: Math.max(p + len + 0.25, (T1 / 240 - P.t0) / per), list: n.list.concat({ p, r: p + len, k: kind, t: at, H, w }), kinds: ks }); } }
    for (const n of nx) if (n.list[n.list.length - 1].r > b1 - 2.2 && (!best || n.sc / (n.list[n.list.length - 1].r) > best.sc / best.list[best.list.length - 1].r)) best = n;
    nx.sort((a, b) => b.sc / b.free - a.sc / a.free); const seen = new Set(); beam = []; for (const n of nx) { const q = n.list[n.list.length - 1]; if (q.r > b1 - 1.2) continue; const key = [q.p, q.r, n.kinds.slice(-3), Math.round(n.vs[0].y / 12)].join(); if (seen.has(key)) continue; seen.add(key); beam.push(n); if (beam.length >= keep) break; } }
  if (!best) console.log(JSON.stringify(dbg).slice(0, 600)); if (!best) P.die("no line of leaps"); return best;
}
const FOOT = 46, shape = u => Math.pow(Math.max(0, 1 - Math.abs(u) ** 1.7), 0.8); // a hazard's outline: H past the line at its middle, FOOT under it at its rim

function play() {
  const P = BP.plan({ GD, period: SONG.period, t0: SONG.t0, y: W + 100, speed: "1x", mode: "cube", name: "waterline" }), sheet = []; P.haz = [];
  for (let x = 330; x < 9500; x += 70) sheet.push(O(10, x, W + 48, QUIET, { rot: 90 }), O(11, x, W - 48, QUIET, { rot: 90 }));
  P.put(...sheet); P.upTo(20); P.gate("ship", 2, {}); P.pierEnd = P.on().x1;
  const go = (b1, speed) => { const f = flight(P, b1, speed); const E = f.list.flatMap(q => [P.tickOf(q.p), P.tickOf(q.r)]); let h = false; while (P.state().tick < P.tickOf(b1)) { const t = P.state().tick; if (E.includes(t)) h = !h; P.go(h); if (P.state().dead) P.die("ship dies"); } P.haz.push(...f.list.map(q => ({ ...q, fast: speed > 1 }))); };
  P.upTo(P.tickOf(3.1)); go(FAST, 1); P.speed("2x", FAST + 0.05, { y: W }); go(END, 2); while (P.beatNow() < END + 1.6) P.go(false); return P;
}
function hazards(P) {
  const one = P.haz.map(h => ({ b: h.p, s: h.k === "o" ? 1 : -1, x: P.path[Math.round(h.t * 240)].x, w: h.w, H: Math.min(h.H, 112) })), list = [], play = [], r = 11;
  // neighbours on the same side that touch are ONE rock (or one long ship) with a saddle between its tops
  for (const h of one) { const l = list[list.length - 1]; if (l && l.s === h.s && h.x - h.w < l.x1 + 24) { l.in.push(h); l.x1 = h.x + h.w; } else list.push({ s: h.s, b: h.b, k: h.s > 0 ? "over" : "under", x0: h.x - h.w, x1: h.x + h.w, in: [h] }); }
  for (const l of list) { l.x = (l.x0 + l.x1) / 2; l.w = (l.x1 - l.x0) / 2;
    l.top = d => { const q = l.x + d; let v = -FOOT; for (const h of l.in) v = Math.max(v, (h.H + FOOT) * shape((q - h.x) / h.w) - FOOT); for (let i = 1; i < l.in.length; i++) { const [m, n] = [l.in[i - 1], l.in[i]]; if (q > m.x && q < n.x) { const u = (q - m.x) / (n.x - m.x); v = Math.max(v, m.H + (n.H - m.H) * u - 0.5 * Math.min(m.H, n.H) * Math.sin(Math.PI * u)); } } return v; };
    for (let d = -l.w + 4; d <= l.w - 4 + 0.1; d += 13) play.push(saw(l.x + d, W + l.s * (l.top(d) - r), r)); for (let y = 0; y < 330; y += 24) for (const e of [-1, 1]) play.push(saw(l.x + e * (l.w - 16 + 0.05 * y), W - l.s * (60 + y), 14)); }
  for (let x = 420; x < P.path[P.path.length - 1].x; x += 40) play.push(saw(x, W + (x < 700 ? 300 : 372), 16), saw(x, W - 372, 16)); // nobody flies over or under the picture
  return { list, play };
}

function draw(P, H) {
  const T = CK.TPS, end = P.path[P.path.length - 1], k = CK.kit({ name: "GDLM Waterline lab", ...SONG, path: P.path, header: P.header, bg: "#20143a" }), { rect, disk, tri, band, ribbon, poly, bar, grad, mv, al } = k, X0 = -500, X1 = end.x + 520, R = rng(7);
  const SKY = [["#2a1c52", 420], ["#4a2566", 330], ["#7b2f70", 250], ["#b8426c", 180], ["#e5675a", 118], ["#f79a56", 66], ["#ffc870", 26]], SEA = [["#1f8a9a", 0], ["#176f88", 46], ["#125876", 104], ["#0e4260", 172], ["#0b2f4b", 250], ["#081f36", 340]];
  // sky and sea ride with him: they never end and cost a handful of pieces
  const far = k.group(), half = 700; for (const g of [far]) k.at(0.02, k.K.lockX(0, g, 999, 1));
  const cx = P.path[4].x; SKY.forEach(([c, y], i) => rect(cx - half, W + (i + 1 < SKY.length ? SKY[i + 1][1] : 0), cx + half, W + (i ? y : 700), c, "B5", 1 + i, far)); SEA.forEach(([c, y], i) => rect(cx - half, W - (i + 1 < SEA.length ? SEA[i + 1][1] : 700), cx + half, W - y, c, "B5", 20 + i, far));
  // the sun, half in the sea, and its path on the water; it hardly moves
  const sun = k.group(); k.at(0.02, k.K.lockX(0, sun, 999, 0.94)); { const x = cx + 210; disk(x, W + 34, 210, 210, "#ffb45e", "B5", 12, sun); disk(x, W + 34, 172, 172, "#ffe2a0", "B5", 13, sun); for (let i = 0; i < 7; i++) { const w = 200 - i * 22; rect(x - w / 2 + (i % 2) * 14, W - 8 - i * 11, x + w / 2 - (i % 3) * 9, W - 4 - i * 11, mix("#ffc070", "#1f8a9a", i / 8), "B5", 40, sun); }
    rect(cx - half, W - 3, cx + half + 200, W + 0.5, "#2aa0aa", "B5", 30, far); }
  // low clouds and islands at the horizon, slower than him
  const isl = k.group(); k.at(0.02, k.K.lockX(0, isl, 999, 0.8)); const reach = 700 + end.x * 0.2;
  for (let x = cx - 600; x < cx + reach; x += 260 + R() * 200) { const w = 120 + R() * 150, h = 24 + R() * 46; band(() => W, q => W + h * Math.max(0, Math.sin(Math.PI * (q - x) / w)) * (0.8 + 0.2 * Math.sin(q * 0.07)), x, x + w, 18, "#93406a", "B4", 1, isl); }
  for (let x = cx - 600; x < cx + reach; x += 170 + R() * 190) { const y = W + 120 + R() * 190, w = 90 + R() * 130, c = mix("#ffb27a", "#6a2f72", (y - W) / 330); disk(x, y, w, 10, c, "B4", 2, isl); disk(x + w * 0.2, y + 5, w * 0.6, 11, c, "B4", 2, isl); }
  // the sea bed: kelp and reef, darker the farther
  const bed = x => W - 262 + 26 * Math.sin(x / 170) + 14 * Math.sin(x / 61), bed0 = x => W - 214 + 30 * Math.sin(x / 230 + 2);
  const deep = k.group(); k.at(0.02, k.K.lockX(0, deep, 999, 0.45)); band(() => W - 420, bed0, cx - 700, cx + 700 + end.x * 0.55, 46, "#0d3a56", "B4", 5, deep);
  band(() => W - 420, bed, X0, X1, 34, "#07202f", "B3", 5); for (let x = X0 + 20; x < X1; x += 60 + R() * 90) { const h = 50 + R() * 80, y = bed(x) - 6, n = 4, c = R() < 0.5 ? "#0f5b57" : "#12486a"; for (let i = 0; i < n; i++) { const y0 = y + (h * i) / n, s = i % 2 ? 1 : -1; bar(x + s * 4, y0, x - s * 4, y0 + h / n + 2, 7 - i, c, "B3", 6); } }
  // light falling into the water
  for (let x = X0; x < X1; x += 210 + R() * 120) poly([[x, W - 6], [x + 46, W - 6], [x - 40, W - 230], [x - 110, W - 230]], "#7fe0d8", "B3", 3, null, { opacity: 0.07 });
  // the surface: two lines of swell, a bright one that is THE line, foam where rocks and hulls cut it
  const swell = x => W + 3.2 * Math.sin(x / 34) + 2 * Math.sin(x / 13 + 1); band(() => W - 26, x => swell(x) - 1, X0, X1, 17, "#2bb0b4", "B2", 1, null, { opacity: 0.4 }); ribbon(swell, X0, X1, 17, 4.6, "#eafff6", "B2", 8);
  // ---- rocks to leap
  const RED = "#ff4a4f", PALE = "#ffe9d2";
  for (const h of H.list) { const { x, w, s, top } = h, yT = d => W + s * top(d), foot = d => (Math.abs(d) < w ? yT(d) : W - s * 60);
    if (h.k === "over") { const f = q => W - 400, g = q => yT(q - x), c0 = "#241a35", c1 = "#3d2a4d"; const side = q => { const d = q - x; return Math.abs(d) >= w - 2 ? W - 60 - (Math.abs(d) - w) * 9 : yT(d); };
      band(f, side, x - w - 34, x + w + 34, 9, c0, "B1", 10); band(q => side(q) - 10 - 26 * Math.abs(Math.sin(q * 0.11 + h.b)), q => side(q) - 4, x - w + 8, x + w * 0.4, 11, c1, "B1", 11);
      for (const [d0, l] of [[-0.6, 50], [-0.35, 60], [0.15, 90], [0.45, 50], [0.68, 44]]) bar(x + d0 * w, yT(d0 * w) - 16, x + d0 * (w + 26), yT(d0 * w) - 16 - l, 4, "#170f26", "B1", 12);
      ribbon(side, x - w + 1, x + w - 1, 9, 9, "#120b1c", "B1", 13); ribbon(q => side(q) - 1, x - w + 1, x + w - 1, 9, 5, RED, "B1", 14); ribbon(q => side(q) + 1, x - w + 1, x + w - 1, 9, 1.8, PALE, "B1", 15); }
    else { // a tall ship: red bottom, dark hull, deck, masts and sails up out of the picture
      const dk = W + 62, keel = q => yT(q - x), L = x - w - 20, Rr = x + w + 26; band(q => { const d = q - x; return Math.abs(d) >= w - 2 ? W + 44 - 60 * 0 : keel(q); }, () => dk - 18, x - w, x + w, 9, "#8d1f2d", "B1", 10); band(q => W + 6 + 10 * Math.pow((q - x) / w, 2) * 0, () => dk, L, Rr, 40, "#2c1c2e", "B1", 11);
      poly([[Rr, dk], [Rr + 44, dk + 22], [Rr, dk - 34]], "#2c1c2e", "B1", 11); rect(L - 4, dk - 2, Rr + 10, dk + 7, "#c98a4b", "B1", 13); rect(L, dk - 26, Rr, dk - 22, "#e8b56b", "B1", 12); for (let q = L + 16; q < Rr - 10; q += 28) rect(q, dk - 18, q + 10, dk - 8, "#ffd98a", "B1", 13);
      const nm = Math.max(2, Math.round(w / 62)); for (let j = 0; j < nm; j++) { const mx = L + (Rr - L) * (j + 0.55) / nm; rect(mx - 4, dk, mx + 4, W + 420, "#4a2c33", "B1", 5); for (let i = 0; i < 3; i++) { const y0 = dk + 16 + i * 112, hw = (Rr - L) / nm * (0.45 - i * 0.035); band(q => y0 + 9 * Math.cos((q - mx) / hw * 1.4), q => y0 + 98 - 6 * Math.cos((q - mx) / hw * 1.4), mx - hw, mx + hw, 14, i % 2 ? "#e9d3bb" : "#f6e7cf", "B1", 7); band(q => y0 + 9 * Math.cos((q - mx) / hw * 1.4), q => y0 + 30, mx - hw, mx + hw, 14, "#c99a92", "B1", 8); rect(mx - hw - 5, y0 + 95, mx + hw + 5, y0 + 101, "#4a2c33", "B1", 9); } }
      ribbon(keel, x - w + 1, x + w - 1, 9, 9, "#120b1c", "B1", 13); ribbon(q => keel(q) + 1, x - w + 1, x + w - 1, 9, 5, RED, "B1", 14); ribbon(q => keel(q) - 1, x - w + 1, x + w - 1, 9, 1.8, PALE, "B1", 15); }
    for (const e of [-1, 1]) for (let i = 0; i < 4; i++) disk(x + e * (w - 6 + i * 11), W + 2 + (i % 2) * 3, 17 - i * 2, 8 - i, "#f4fffb", "B1", 16); }
  // ---- the pier he starts from
  rect(X0, W + 74, P.pierEnd, W + 85, "#5a3340", "B1", 3); rect(X0, W + 80, P.pierEnd, W + 85, "#d79a62", "B1", 4); for (let x = -470; x < P.pierEnd; x += 74) { rect(x, W - 300, x + 11, W + 76, "#3a2130", "B1", 2); rect(x, W - 300, x + 3, W + 76, "#6b3d45", "B1", 3); }
  { const g = P.gates.find(q => q.kind === "ship"); for (const [r, c] of [[52, "#120b1c"], [47, "#ff5fd2"], [40, "#ffd0f2"]]) { const n = 20; for (let i = 0; i < n; i++) { const a = i / n * 6.2832, b = (i + 1.15) / n * 6.2832; bar(g.x + r * 0.42 * Math.cos(a), g.y + r * Math.sin(a), g.x + r * 0.42 * Math.cos(b), g.y + r * Math.sin(b), c === "#ff5fd2" ? 7 : c === "#120b1c" ? 6 : 2.4, c, Math.cos((a + b) / 2) > 0 ? "T1" : "B1", 40); } } }
  { const g = P.gates.find(q => q.kind === "2x"); for (let j = 0; j < 3; j++) for (const [ww, c] of [[15, "#120b1c"], [8, "#7dff6b"]]) for (const e of [-1, 1]) for (const yy of [-120, 0, 120]) bar(g.x - 40 + j * 28, W + yy + e * 24, g.x - 18 + j * 28, W + yy, ww, c, "B1", ww > 9 ? 20 : 21); }
  // the water in front of everything under the line: rocks, hulls and he himself go blue there
  { const w2 = k.group(); k.at(0.02, k.K.lockX(0, w2, 999, 1)); rect(cx - half, W - 420, cx + half, W - 5, "#1d86a8", "T1", 50, w2, { opacity: 0.2 }); }
  // ---- splashes: a crown of drops and two rings of foam where he goes through the line
  for (let i = 1; i < P.path.length; i++) { const a = P.path[i - 1], b = P.path[i]; if (b.mode !== "ship" || (a.y - W) * (b.y - W) > 0 || a.y === W) continue; const v = Math.abs(b.vy || 0); if (v < 1.2) continue; const t = i / T, up = b.y > a.y, n = 7, S = Math.min(1.5, 0.6 + v / 6);
    for (let j = 0; j < n; j++) { const g = k.hidden(), u = (j - (n - 1) / 2) / ((n - 1) / 2), dx = u * 62 * S + 26, dy = (74 - 46 * Math.abs(u)) * S; disk(b.x + u * 14, W + 2, 9 - 4 * Math.abs(u), 13 - 6 * Math.abs(u), j % 2 ? "#ffffff" : "#bff5f0", "T1", 60, g); al(t, g, 1, 0); mv(t, g, dx, dy, 0.24, 15); mv(t + 0.24, g, dx * 0.6, -dy - 6, 0.3, 14); al(t + 0.42, g, 0, 0.12); }
    const f = k.hidden(); disk(b.x + 6, W + 1, 74 * S, 9, "#eafff6", "T1", 59, f); disk(b.x - 22, W + 3, 34 * S, 7, "#eafff6", "T1", 59, f); al(t, f, 0.95, 0.03); al(t + 0.12, f, 0, 0.5); }
  // ---- camera: the line stays in the middle, the view leans a little to where he is; wider once the current takes him
  const y = t => k.posAt(t).y, lean = t => { let s = 0; for (let i = -6; i <= 6; i++) s += y(t + i * 0.07); return W + (s / 13 - W) * 0.3; };
  k.camera(t => ({ x: k.xAt(t) + (t > P.beatT(FAST) ? 130 : 95), y: lean(t) }), [[0, 0.92], [P.beatT(FAST) - 0.2, 0.8, 0.8, 1]]);
  return k;
}
module.exports = { play, hazards, draw, SONG, W };
if (require.main === module) {
  const P = play(), H = hazards(P), ps = P.events.filter(e => e.type === "press").length; console.log("presses", ps, "seconds", (P.path.length / 240).toFixed(1), "rocks / hulls", H.list.map(h => h.k[0] + h.in.map(q => Math.round(q.H)).join("+")).join(" "));
  const last = P.path[P.path.length - 1].x, objs = P.objs.filter(o => o.x < last).concat(H.play.filter(o => o.x < last)), chk = P.check(H.play); console.log("plan", JSON.stringify(chk));
  if (process.argv.includes("--vet")) { const v = BP.vet(GD, objs, P.header, P.events, { t0: SONG.t0, period: SONG.period }); console.log("clears", v.clears, "skips", v.skips.join(" "), "\nunder 150 ms:", v.wins.filter(q => q.ms < 150).map(q => `${q.b}${q.up ? "^" : ""} ${q.ms} (-${q.early}/+${q.late})`).join(", ")); }
  const i = process.argv.indexOf("--out"), k = draw(P, H); k.save(objs, P.events, i > 0 ? process.argv[i + 1] : BASE);
}
