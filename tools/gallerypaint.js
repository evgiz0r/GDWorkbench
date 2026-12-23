// The painters of "Canvas Run": S.<scene>(q, Z) draws one painting. q: {name, x0, x1, b0, b1, lo, hi (what the camera can see), R}; Z: the
// brushes of tools/gallerylook.js. Each painter draws its ground, what lives in it, its solids (q's pads) and its deadly edges.
"use strict";
const RED = "#e8232f", REDDK = "#8d1020", RIM = "#ffb3a6", SAFE = "#ffd21f", SAFEHI = "#fff0a0", INK = "#14121a", GOLD = "#c9973a", GOLDHI = "#ffe09a", GOLDDK = "#6d4517", B = 30;
// hole: the ground of a painting (it brushes itself in with it, and what lies behind the play is hushed towards it by `hush`), key / hi: its strokes,
// gate: the line he crosses into it, wall: both walls of a flown part, way: the arrows of a flown part
const PAL = { hall: { hole: "#1c3336", key: GOLD, hi: GOLDHI, hush: 0.22 }, blocks: { hole: "#f3eee2", key: "#1f4fb8", hi: "#ffd21f", hush: 0.4 }, boogie: { hole: "#120f33", key: "#8f7fe8", hi: "#d8d0ff", hush: 0.45 }, sunrise: { hole: "#cfe6dc", wall: "#113f4a", key: "#2a7f80", hi: "#fff0c8", hush: 0.3, way: "#1f6a70" }, wave: { hole: "#ead9b4", wall: "#15386e", key: "#15386e", hi: "#fbf6e8", hush: 0.3 },
  night: { hole: "#4f86d6", wall: "#0c2622", key: "#cfe3fb", hi: "#ffffff", hush: 0.52 }, wedge: { hole: "#ecdfc6", key: "#1d1a22", hi: "#fff6e4", hush: 0.35 }, black: { hole: "#0e1526", key: "#8477d6", hi: "#c9bfff", hush: 0.3 }, boat: { hole: "#f9c391", wall: "#3d1638", key: "#3d1638", hi: "#fff0cf", hush: 0.3, way: "#7a2f55" }, last: { hole: "#f7f3ea", key: "#ff5fa2", hi: "#ffffff", hush: 0.45 }, out: { hole: "#1c3336", key: GOLD, hi: GOLDHI, hush: 0.22 } };
const S = {}, clamp = (a, b, v) => Math.max(a, Math.min(b, v));

// ---- what the painters share
// the solids: st.draw(p, y0, y1, zo, g) with y0..y1 the whole body, from the surface out of the picture; st.lit(p, zo, g) shows when he lands
function solids(q, Z, st) {
  for (const p of Z.padsOf(q)) { const d = p.dir, zo = 40 * p.i; let g = null;
    if (!p.cut && !p.slide && p.x0 > 470 && st.rise !== 0) { const sd = st.side && p.i % 2 && p.b - p.a < 330; g = Z.groupOf[p.i] = Z.comes(p.x0, sd ? 260 : 0, sd ? 0 : -d * (st.rise || 80), { lead: st.lead ?? 1.12, dur: 0.46, ease: st.ease ?? 13 });
      // some of them leave once he is past: they drop out of the picture behind him
      if (st.leave && p.b < q.x1 - 260) Z.mv(Z.sec(p.b, 0.16), g, 0, -d * 330, 0.8, 2); }
    st.draw(p, d > 0 ? q.lo - 90 : p.y, d > 0 ? p.y : q.hi + 90, zo, g);
    const t = st.lit && Z.landT(p); if (t != null && t !== false) { const l = Z.c.hideAtStart(Z.c.group()), x = Z.c.xAt(t); Z.sheer = true; st.lit(p, zo + 30, g == null ? [l] : [g, l], x); Z.sheer = false; Z.al(Z.c.xAt(t - 0.01), l, 1, 0.02); Z.al(Z.c.xAt(t + 0.12), l, st.keep ?? 0, 0.55); } }
}
// a group that goes along one way from the moment the painting comes into view to its end
const drift = (q, Z, dx, dy = 0) => { const g = Z.c.group(), a = Z.sec(q.x0, -1.2), t = Z.c.tAt(q.x1) - Z.c.tAt(q.x0) + 1.4; Z.mv(Math.max(-9, a), g, dx, dy, t, 0); return g; };
// a group that swings between two places, half a bar each way
const sway = (q, Z, dx, dy, beats = 2, phase = 0, ease = 1) => { const g = Z.c.group(), P = Z.P; let k = 0; for (let b = q.b0 - 2 + phase; b < q.b1; b += beats) { const x = Z.xB(b); if (x < -5) continue; const s = k++ % 2 ? -1 : 1; Z.mv(x, g, dx * s, dy * s, beats * P.period, ease); } return g; };
// a group that hops there and back on the beat, quick and then at rest
const hop = (q, Z, dx, dy, beats = 1, phase = 0, dur = 0.24) => { const g = Z.c.group(); let k = 0; for (let b = q.b0 - 2 + phase; b < q.b1; b += beats) { const x = Z.xB(b); if (x < -5) continue; const s = k++ % 2 ? -1 : 1; Z.mv(x, g, dx * s, dy * s, dur, 13); } return g; };
const ground = (q, Z, col) => Z.rect(q.x0, q.lo - 40, q.x1, q.hi + 40, col, "B5", 0);
const far = (q, f, t, r = 1) => x => f(x);

// ---- the three signs, the same in every painting
// stand here: a yellow cap on the side he stands on
const cap = (p, Z, z, zo, g, a = p.a, b = p.b) => { const d = p.dir, r = (u, v, col, n) => Z.rect(a, Math.min(p.y - d * u, p.y - d * v), b, Math.max(p.y - d * u, p.y - d * v), col, z, zo + n, g); r(0, 14, INK, 0); r(0, 11, SAFE, 1); r(0, 4, SAFEHI, 2); };
// kills: the hard edge of a picture on foot, a dark mass with a row of red teeth
function redEdge(q, Z, w = 120, body = "#2c0b16", inner) {
  for (const dir of [-1, 1]) { const st = Z.steps(q, dir, w); for (const s of st) { const far = dir < 0 ? q.lo - 60 : q.hi + 60, y = s.y + dir * 15, r = (e, col, zo) => Z.rect(s.a - (s.a > q.x0 + 1 ? e : 0), dir < 0 ? far : y - e, s.b + (s.b < q.x1 - 1 ? e : 0), dir < 0 ? y + e : far, col, "B1", zo);
      r(4, INK, 100); r(0, RED, 101); r(-7, body, 102); if (inner) Z.rect(s.a, dir < 0 ? far : y + 26, s.b, dir < 0 ? y - 26 : far, inner, "B1", 103);
      const n = Math.max(1, Math.round((s.b - s.a) / 30)), t = (s.b - s.a) / n; for (let i = 0; i < n; i++) { const a = s.a + i * t; Z.tri(a - 1, a + t + 1, y + dir * 1, -dir * 19, INK, "B1", 98); Z.tri(a + 2.5, a + t - 2.5, y + dir * 1, -dir * 14.5, RED, "B1", 99); } } }
}
// kills: the edge of a flown part, a red line with claws that lean the way of the picture (both walls the same)
function clawEdge(q, Z, f, dir, o = {}) {
  const { ribbon, dab } = Z, R = q.R, gs = o.gs || [null]; ribbon(x => f(x) + dir * 2, q.x0, q.x1, 20, 14, INK, "B1", 119); ribbon(x => f(x) + dir * 3.5, q.x0, q.x1, 20, 8.5, RED, "B1", 121); ribbon(x => f(x) + dir * 1.2, q.x0, q.x1, 20, 2.2, RIM, "B1", 126);
  let k = 0; for (let x = q.x0 + 30; x < q.x1 - 24; x += (o.step || 34) + R() * 12) { const y = f(x), s = 0.8 + R() * 0.45, a = Math.atan((f(x + 8) - f(x - 8)) / 16) * 57.3 + (dir < 0 ? 34 : -34) * (o.lean ?? 1), g = gs[k++ % gs.length]; dab(x + 4, y - dir * 3 * s, 25 * s + 5, 9 * s + 5, a, INK, "B1", 118, g); dab(x + 4, y - dir * 3 * s, 25 * s, 9 * s, a, RED, "B1", 122, g); }
}
// how much further from a steep edge something must lie, so that it does not stick out of it (the steepest within a stroke's length)
const steep = (f, x) => { let m = 0; for (let d = -48; d <= 48; d += 12) m = Math.max(m, Math.abs(f(x + d + 6) - f(x + d - 6)) / 12); return Math.min(9, Math.hypot(1, m * 1.15)); };
// halfway through a painting its light turns: a thin sheet of another colour over the ground, slowly in
const mood = (q, Z, col, beat, k = 0.5) => { const g = Z.c.hideAtStart(Z.c.group()); Z.rect(q.x0, q.lo - 40, q.x1, q.hi + 40, col, "B3", 80, g, { flat: true }); Z.al(Z.xB(q.b0 + beat), g, k, 0.9); };
// shapes far behind that jump with the beat, each fourth of them in turn: the picture dances
const dancers = (q, Z, amp = 26) => [0, 1, 2, 3].map(i => { const g = Z.c.group(); for (let b = q.b0 - 2 + i / 2; b < q.b1; b += 2) { const x = Z.xB(b), x2 = Z.xB(b + 0.28); if (x < -5) continue; Z.mv(x, g, 0, amp, 0.14, 3); Z.mv(x2, g, 0, -amp, 0.42, 3 - 1); } return g; });

// ---------------------------------------------------------------- the hall
const MINI = {   // small pictures on the wall of the hall: (x, y) the middle, 128 x 92
  blocks: (r, Z) => { r(-64, -46, 64, 46, "#f3eee2", 0); r(-64, 6, -18, 46, "#ffd21f", 1); r(26, -46, 64, -8, "#1f4fb8", 1); r(-18, -46, 26, -28, "#d8d2c4", 1); for (const x of [-18, 26]) r(x - 2.5, -46, x + 2.5, 46, INK, 2); for (const y of [6, -8, -28]) r(y === 6 ? -64 : -18, y - 2.5, 64, y + 2.5, INK, 2); },
  boogie: (r, Z) => { r(-64, -46, 64, 46, "#10163a", 0); for (const x of [-40, -6, 34]) r(x - 3.5, -46, x + 3.5, 46, "#ffcb1c", 1); for (const y of [-26, 4, 28]) r(-64, y - 3.5, 64, y + 3.5, "#ffcb1c", 1); for (const x of [-40, -6, 34]) for (const y of [-26, 4, 28]) r(x - 3.5, y - 3.5, x + 3.5, y + 3.5, (x + y) % 3 ? "#f4f0ff" : "#3f86ff", 2); },
  wave: (r, Z, x, y, g) => { r(-64, -46, 64, 46, "#ead9b4", 0); Z.tri(x - 6, x + 38, y - 26, 24, "#5c7fa8", "B4", 111, g); const f = u => y - 30 + 34 * Math.exp(-(((u - x + 34) / 26) ** 2)) + 6 * Math.sin((u - x) / 11); Z.band(() => y - 46, f, x - 64, x + 64, 8, "#1d4a86", "B4", 112, g); Z.ribbon(f, x - 64, x + 64, 8, 4, "#f7f2e4", "B4", 113, g); },
  wedge: (r, Z, x, y, g) => { r(-64, -46, 64, 46, "#ecdfc6", 0); Z.disk(x + 22, y, 62, 62, "#17141a", "B4", 111, g); Z.poly([[x - 60, y + 34], [x - 48, y - 30], [x + 26, y + 2]], "#b5392e", "B4", 112, g); },
  night: (r, Z, x, y, g) => { r(-64, -46, 64, 46, "#152a66", 0); for (const [a, b, s] of [[-30, 14, 40], [26, 4, 52]]) for (const [k, col] of [[1, "#3f78c8"], [0.72, "#1d3f8c"], [0.46, "#ffdf6a"]]) Z.disk(x + a, y + b, s * k, s * k * 0.8, col, "B4", 111 + Math.round(9 - k * 8), g); Z.band(() => y - 46, u => y - 32 + 7 * Math.sin((u - x) / 20), x - 64, x + 64, 16, "#0f2440", "B4", 121, g); },
  sunrise: (r, Z, x, y, g) => { r(-64, -46, 64, 46, "#8fa9b4", 0); r(-64, -46, 64, -6, "#4f7483", 1); Z.disk(x + 16, y + 14, 20, 20, "#ff8a3c", "B4", 112, g); for (let k = 0; k < 4; k++) Z.disk(x + 16 + (k % 2 ? 3 : -3), y - 12 - k * 9, 20 - k * 3, 4, "#ff8a3c", "B4", 113, g); },
  black: (r, Z, x, y, g) => { r(-64, -46, 64, 46, "#141318", 0); Z.bar(x - 44, y - 18, x + 30, y + 22, 13, "#f1e6cf", "B4", 111, g); Z.bar(x - 10, y - 30, x + 48, y - 6, 6, "#c89b3c", "B4", 112, g); Z.disk(x + 34, y + 18, 20, 20, "#7a7888", "B4", 112, g); },
  last: r => { r(-64, -46, 64, 46, "#f7f3ea", 0); },
};
S.out = (q, Z) => S.hall(q, Z, true);
S.hall = (q, Z, out) => {
  const { rect, bar, disk, grad, poly, c } = Z, R = q.R; ground(q, Z, "#1c3336");
  for (let x = q.x0; x < q.x1 - 1; x += 96) rect(x, q.lo - 40, Math.min(q.x1, x + 44), q.hi + 40, "#203b3e", "B5", 1);
  // the dado and the picture rail follow the wall in long steps, as the hall climbs
  const lvl = out ? [[q.x0, q.x1, Z.camY(Z.end.x - 200) - 90]] : [[q.x0, 1500, 600], [1500, 2700, 660], [2700, q.x1, 690]];
  for (const [a, b, y] of lvl) { rect(a, q.lo - 40, b, y - 18, "#122427", "B5", 5); rect(a, y - 24, b, y - 16, "#2f5558", "B5", 6); rect(a, y - 16, b, y - 12, "#0c191b", "B5", 6); for (let x = a + 74; x < b - 90; x += 104) { rect(x, y - 118, x + 88, y - 38, "#17302f", "B5", 6); rect(x + 5, y - 113, x + 83, y - 43, "#14282a", "B5", 7); } rect(a, y + 316, b, y + 324, "#6d4517", "B5", 6); rect(a, y + 324, b, y + 327, GOLD, "B5", 7); }
  // the pictures, each dark until its lamp goes on (one a beat, a little ahead of him)
  const names = ["blocks", "wave", "night", "boogie", "wedge", "sunrise", "black", "last"];
  if (out) portrait(q, Z); else names.forEach((n, k) => { const x = 330 + k * 408, y = clamp(q.lo + 200, q.hi - 200, Z.camY(x) + (k % 2 ? 66 : 48)), z = "B4", g = c.group(), r = (a, b, d, e, col, zo) => rect(x + a, y + b, x + d, y + e, col, z, 110 + zo, g);
    rect(x - 80, y - 66, x + 86, y + 58, "#0d1a1c", z, 90); rect(x - 78, y - 60, x + 78, y + 60, GOLDDK, z, 100, g); rect(x - 75, y - 57, x + 75, y + 57, GOLD, z, 101, g); rect(x - 69, y - 51, x + 69, y + 51, GOLDHI, z, 102, g); rect(x - 66, y - 48, x + 66, y + 48, "#1a120c", z, 103, g); MINI[n](r, Z, x, y, g);
    const sh = c.group(); rect(x - 80, y - 62, x + 80, y + 62, "#0b1517", z, 200, sh, { opacity: 0.72 }); const on = c.hideAtStart(c.group()); Z.cone(x, y + 128, 12, y - 84, 104, "B4", 95, on);
    rect(x - 2, y + 128, x + 2, y + 210, "#0c191b", z, 210); rect(x - 15, y + 122, x + 15, y + 134, GOLDDK, z, 211); rect(x - 11, y + 118, x + 11, y + 123, "#fff3cf", z, 212, on);
    const t = Math.max(0.42, c.tAt(x - 250)), b = Math.round((t - 0.4225) / 0.659362 * 2) / 2, xt = c.xAt(0.4225 + b * 0.659362); Z.al(xt, sh, 0, 0.12); Z.al(xt, on, 1, 0.08); });
  // marble plinths and display cases
  const cases = [["#d9d6e2", "#b9b4c9", "#8f89a6"], ["#7b4a2c", "#5f3720", "#44260f"]];
  // a hanging one is the same thing upside down: marble cap and light on the side he rides (it was drawn standing, its light over him: GD, 2026-12-23)
  const side = (p, y0, y1) => { if (p.dir > 0) return Z; const f = v => y0 + y1 - v; return { rect: (a, u, b, v, ...o) => Z.rect(a, Math.min(f(u), f(v)), b, Math.max(f(u), f(v)), ...o), bar: (a, u, b, v, ...o) => Z.bar(a, f(u), b, f(v), ...o) }; };
  solids(q, Z, { rise: 90, draw: (p, y0, y1, zo, g) => { const { rect, bar } = side(p, y0, y1); const w = p.b - p.a, wood = w > 250, [a, b, d] = cases[wood ? 1 : 0], z = "T1"; rect(p.a - 3, y0, p.b + 3, y1 - 6, INK, z, zo, g); rect(p.a, y0, p.b, y1, a, z, zo + 1, g); rect(p.b - 13, y0, p.b, y1, d, z, zo + 2, g); rect(p.a + 1.5, y1 - 26, p.b - 1.5, y1 - 21, d, z, zo + 6, g);
      const n = Math.max(1, Math.round((w - 20) / (wood ? 92 : 64))), s = (w - 14) / n; for (let k = 0; k < n; k++) { const x = p.a + 7 + k * s; rect(x + 5, y0, x + s - 5, y1 - 36, b, z, zo + 3, g); rect(x + 9, y0, x + s - 9, y1 - 40, wood ? "#6b4026" : "#cbc7d8", z, zo + 4, g); if (!wood) for (let u = x + 15; u < x + s - 13; u += 11) rect(u, y0, u + 4, y1 - 46, b, z, zo + 5, g); }
      rect(p.a - 3, y1 - 21, p.b + 3, y1, INK, z, zo + 7, g); rect(p.a, y1 - 18, p.b, y1, wood ? "#a56a3c" : "#f3f1f8", z, zo + 8, g); rect(p.a, y1 - 11, p.b, y1, SAFE, z, zo + 9, g); rect(p.a, y1 - 4, p.b, y1, SAFEHI, z, zo + 10, g);
      const m = (p.a + p.b) / 2; if (!wood && w > 60) { bar(p.a + 8, y1 - 9, p.a + 8 + w * 0.3, y1 - 14, 1.4, "#b9b4c9", z, zo + 10, g); bar(p.b - 10 - w * 0.34, y1 - 7, p.b - 10, y1 - 12, 1.4, "#c9c5d6", z, zo + 10, g); rect(m - 20, y1 - 61, m + 20, y1 - 43, INK, z, zo + 7, g); rect(m - 18, y1 - 59, m + 18, y1 - 45, GOLD, z, zo + 8, g); rect(m - 12, y1 - 54, m + 12, y1 - 52, GOLDDK, z, zo + 9, g); rect(m - 8, y1 - 50, m + 6, y1 - 48.4, GOLDDK, z, zo + 9, g); } },
    lit: (p, zo, g) => { const { rect } = side(p, 2 * p.y, 0); rect(p.a, p.y - 18, p.b, p.y, "#fff7d0", "T1", zo, g); if (p.b - p.a <= 250) rect((p.a + p.b) / 2 - 17, p.y - 58, (p.a + p.b) / 2 + 17, p.y - 46, "#fff3cf", "T1", zo + 8, g); grad(p.a, p.b, p.y, p.dir * 26, "#ffe09a", "B1", 300, g, 0.5); } });
  // the alarm: beams of red light over the floor and under the lamps
  for (const dir of [-1, 1]) { const st = Z.steps(q, dir, 150); st.forEach((s, i) => { const far = dir < 0 ? q.lo - 60 : q.hi + 60, y = s.y; rect(s.a, Math.min(y, far), s.b, Math.max(y, far), "#4a0f20", "B1", 100, null, { opacity: 0.9 });
      for (const [k, w, o] of [[0, 9, 0.45], [18, 6, 0.35], [36, 5, 0.25], [58, 4, 0.18]]) { rect(s.a, y + dir * (k) - w / 2, s.b, y + dir * k + w / 2, RED, "B1", 110, null, { opacity: Math.min(1, o + 0.25) }); rect(s.a, y + dir * k - 1.4, s.b, y + dir * k + 1.4, k ? "#ff7a80" : RIM, "B1", 111, null, { opacity: k ? 0.5 : 1 }); }
      if (s.b - s.a > 90) { const L = s.b - s.a - 52, n = Math.max(2, Math.round(L / 110)), g = c.group(), k = i % 3; rect(s.a + 14, y - 2.2, s.a + 40, y + 2.2, "#ffffff", "B1", 119, g); rect(s.a + 24, y + dir * 36 - 1.6, s.a + 46, y + dir * 36 + 1.6, "#ffb0b4", "B1", 119, g); const b0 = Math.ceil((c.tAt(Math.max(0, s.a)) - 1.5 - Z.P.t0) / Z.P.period); for (let u = 0; u < 5; u++) { const x = Z.xB(b0 + u + k / 3); if (x > -5) Z.mv(x, g, (u % 2 ? -1 : 1) * L * 0.92, 0, 0.55, 1); } }
      for (const x of i ? [s.a] : []) { const o = st[i - 1].y, l = Math.min(o, y), h = Math.max(o, y); rect(x - 9, l - 14, x + 9, h + 14, INK, "B1", 120); rect(x - 6, l - 11, x + 6, h + 11, "#5b6472", "B1", 121); rect(x - 6, l - 11, x - 3, h + 11, "#9aa6b8", "B1", 122); for (const u of [o, y]) disk(x, u, 9, 9, RIM, "B1", 123); } }); }
};

// ---------------------------------------------------------------- colour blocks (after the grids of De Stijl)
S.blocks = (q, Z) => {
  const { rect, c } = Z, R = q.R, z = "B5"; ground(q, Z, "#f3eee2"); const tint = ["#f1dc8a", "#b9caee", "#dcd5c4", "#f0c9b8"], D = dancers(q, Z, 40);
  // a loose grid of pale planes behind; whole planes jump up a step on the beat, in turn
  const xs = [q.x0]; while (xs[xs.length - 1] < q.x1 - 60) xs.push(Math.min(q.x1, xs[xs.length - 1] + 100 + Math.round(R() * 4) * 30));
  for (let i = 0; i + 1 < xs.length; i++) { const a = xs[i], b = xs[i + 1]; for (let y = q.lo - 80, k = i; y < q.hi; k++) { const h = 110 + Math.round(R() * 4) * 30; if ((k + i) % 2) rect(a + 6, y + 6, b - 6, y + h - 6, tint[(k + i * 3) % 4], z, 5, D[(k + i) % 4]); y += h; } }
  mood(q, Z, "#ffd9c0", 6, 0.55);
  const cols = ["#1f4fb8", "#8fb4f2", "#1f4fb8", "#17357c"]; let n = 0;
  solids(q, Z, { rise: 130, side: 1, leave: 1, lead: 1.15, draw: (p, y0, y1, zo, g) => { const d = p.dir, z = "T1", w = p.b - p.a, i = n++, y = p.y, far = Math.min(420, Math.abs(d > 0 ? y - y0 : y1 - y)), r = (a, b, u, v, col, m) => rect(a, Math.min(y - d * u, y - d * v), b, Math.max(y - d * u, y - d * v), col, z, zo + m, g); r(p.a - 2, p.b + 2, 0, far, INK, 0);
      r(p.a + 5, p.b - 5, 14, 74, "#1f4fb8", 2); const cut = w > 130 ? p.a + Math.round(w * (0.36 + 0.28 * R())) : null; let u = 80, m = i; while (u < far) { const v = Math.min(far, u + 70 + Math.round(R() * 3) * 30); if (cut) { r(p.a + 5, cut - 3, u, v, cols[(m + 1) % 4], 2); r(cut + 3, p.b - 5, u, v, cols[(m + 2) % 4], 2); } else r(p.a + 5, p.b - 5, u, v, cols[(m + 1) % 4], 2); u = v + 6; m++; } cap(p, Z, z, zo + 5, g); },
    lit: (p, zo, g) => rect(p.a + 5, p.dir > 0 ? p.y - 74 : p.y + 14, p.b - 5, p.dir > 0 ? p.y - 14 : p.y + 74, "#6f9bf2", "T1", zo + 3, g) });
  redEdge(q, Z, 150, "#4a1020");
};

// ---------------------------------------------------------------- the grid at night: streets of light, blocks with lit windows
S.boogie = (q, Z) => {
  const { rect, grad, c, P } = Z, R = q.R; ground(q, Z, "#120f33"); const D = dancers(q, Z, 44);
  // far houses that bounce like the bars of an equaliser, and two streets of running light
  for (let x = q.x0 + 10, i = 0; x < q.x1 - 40; i++) { const w = 64 + Math.round(R() * 3) * 18, h = Z.camY(clamp(0, Z.end.x, x)) - 90 + R() * 200; rect(x, q.lo - 120, Math.min(q.x1, x + w - 8), h, i % 2 ? "#4a3fa0" : "#3a3488", "B4", 5, D[i % 4]); rect(x, h - 9, Math.min(q.x1, x + w - 8), h, "#8f7fe8", "B4", 6, D[i % 4]); x += w; }
  mood(q, Z, "#5a1f6e", 6, 0.5);
  let k = 0; for (let y = q.lo + 60; y < q.hi; y += 170, k++) { const g = c.group(), s = k % 2 ? 1 : -1; for (let x = q.x0 + 120 + (k * 67) % 100; x < q.x1 - 120; x += 190) { rect(x - 34, y - 2.5, x + 34, y + 2.5, "#8f7fe8", "B4", 20, g); } for (let b = q.b0 - 2; b < q.b1; b += 1) Z.mv(Z.xB(b), g, s * 45 * (Math.round(b) % 2 ? 1 : -1), 0, 0.3, 13); }
  const wins = {}, W3 = [0, 1, 2].map(i => { const g = c.group(); let v = 0; for (let b = q.b0 - 1 + i / 2; b < q.b1; b += 1.5) { Z.al(Z.xB(b), g, v, 0.05); v = 1 - v; } return g; }), wall = "#2f7fd6", dark = "#1c4f96", off = "#23609f", on = "#d8f1ff";
  solids(q, Z, { rise: 100, lead: 1.15, leave: 1, draw: (p, y0, y1, zo, g) => { const d = p.dir, z = "T1", y = p.y, r = (a, b, u, v, col, n, gg = g) => rect(a, Math.min(y - d * u, y - d * v), b, Math.max(y - d * u, y - d * v), col, z, zo + n, gg), far = d > 0 ? y - y0 : y1 - y; r(p.a - 3, p.b + 3, 0, far, INK, 0); r(p.a, p.b, 0, far, dark, 1); r(p.a + 5, p.b - 5, 14, far, wall, 2);
      const w = p.b - p.a - 24, n = Math.max(1, Math.floor(w / 36)), s = w / n, L = wins[p.i] = []; for (let i = 0; i < n; i++) for (let u = 58, j = 0; u < Math.min(far, 330) - 14; u += 38, j++) { const x = p.a + 12 + i * s + s / 2; r(x - 8, x + 8, u, u + 20, off, 6); if ((i * 5 + j * 3 + p.i) % 3 === 0) r(x - 8, x + 8, u, u + 20, on, 7, [g, W3[(i + j * 2) % 3]].filter(v => v != null)); if (j < 4) L.push([x - 8, x + 8, y - d * u, y - d * (u + 20)]); } cap(p, Z, z, zo + 8, g); },
    lit: (p, zo, g) => { for (const [a, b, u, v] of wins[p.i] || []) rect(a, Math.min(u, v), b, Math.max(u, v), "#ffffff", "T1", zo, g); }, keep: 0.3 });
  redEdge(q, Z, 120, "#5a1028");
};

// ---------------------------------------------------------------- the great wave, and the evening sea
function seaPainter(q, Z, k) {
  const { band, ribbon, disk, tri, rect, dab, poly, E, c, end } = Z, R = q.R, W = q.x1 - q.x0, floats = Z.padsOf(q), rip = (p, x) => p.y - 26 + 4 * Math.sin(x / 17), lo = x => { let y = E.lo(clamp(0, end.x, x)); for (const p of floats) { const d = Math.max(p.a - 20 - x, x - p.b - 20, 0); if (d < 50) { const u = (1 - d / 50) * clamp(0, 1, (p.y + 16 - y) / 20); y += (rip(p, x) - y) * u; }   // (where his way leaves the deck the sea stands up over it)
      } return y; }, hi = x => E.hi(clamp(0, end.x, x)); ground(q, Z, k.sky[0]);
  // sky in flat bands, as a woodblock prints them
  const cy = (q.lo + q.hi) / 2; k.sky.slice(1).forEach((col, i) => rect(q.x0, q.lo - 40, q.x1, cy + 170 - i * 95, col, "B5", 1 + i));
  if (k.sun) { const x = q.x0 + W * 0.5, y = Z.camY(x) + 60, g = drift(q, Z, W * 0.3, -90); disk(x - W * 0.15, y, 420, 420, k.sun, "B5", 20, g); disk(x - W * 0.15, y, 340, 340, k.sunHi, "B5", 21, g); }
  if (k.mt) { const mx = q.x0 + W * k.mount, my = Z.camY(mx) - 60; tri(mx - 260, mx + 260, my - 90, 230, k.mt, "B5", 22); poly([[mx - 62, my + 85], [mx, my + 140], [mx + 62, my + 85], [mx + 34, my + 97], [mx + 14, my + 81], [mx - 10, my + 99], [mx - 34, my + 83]], k.foam, "B5", 23); }
  // two far swells that heave with the music, one against the other
  k.far.forEach((col, i) => { const g = sway(q, Z, 0, 26, 1, i), f = x => cy - 80 - i * 60 + (Z.camY(clamp(0, end.x, x)) - cy) * 0.7 + (34 - i * 4) * Math.sin(x / (92 - i * 17) + i * 2) + 12 * Math.sin(x / 41 + i), a = q.x0, b = q.x1; band(() => q.lo - 60, f, a, b, 34, col, "B4", 10 + i * 6, g); });
  // fish leap out of them on the beat, in an arc, and are gone again
  for (let b = q.b0 + 1, i = 0; b < q.b1 - 1; b += 1.5, i++) { const x = Z.xB(b) + 150 + (i % 3) * 60, y = Z.camY(x) - 150, g = c.group(), x0 = Z.xB(b); if (x > q.x1 - 90) break; dab(x, y, 52, 19, 28, k.fish, "B4", 9, g); tri(x - 40, x - 18, y - 22, 24, k.fish, "B4", 9, g); tri(x - 6, x + 12, y + 4, 15, k.fish, "B4", 9, g); Z.mv(x0, g, 60, 170, 0.36, 3); Z.mv(Z.sec(x0, 0.37), g, 60, -190, 0.42, 2); Z.trg.push(require("./scenekit.js").rotate(x0, g, 75, 0.8)); }
  if (k.mood) mood(q, Z, k.mood, k.at || 6, 0.5);
  // the sea and the breaker over him, one colour: the edges of his way
  const swell = [0, 1, 2].map(i => sway(q, Z, i === 1 ? -5 : 6, i ? 3 : -4, 1, i / 3)), flow = [0, 1].map(i => sway(q, Z, i ? -26 : 26, 0, 1, i / 2));
  for (const dir of [-1, 1]) { const f = dir < 0 ? lo : hi, farY = dir < 0 ? q.lo - 60 : q.hi + 60; if (dir < 0) band(() => farY, f, q.x0, q.x1, 26, k.sea, "B1", 100); else band(f, () => farY, q.x0, q.x1, 26, k.sea, "B1", 100);
    k.lines.forEach(([o, w, col], i) => ribbon(x => f(x) + dir * (o + 7 * Math.sin(x / 58 + i * 1.3 + dir)) * steep(f, x), q.x0 + 6, q.x1 - 6, 34, w, col, "B1", 104 + i, flow[i % 2])); clawEdge(q, Z, f, dir, { gs: swell, step: 38 }); }
  boats(q, Z, k);
}
// the long boats a wave slides on; behind him (B1, over the sea): his arrow sinks half into the deck he slides along, GD would hide it on a T layer
function boats(q, Z, k) {
  const { rect, tri, disk } = Z; solids(q, Z, { rise: 0, draw: (p, y0, y1, zo0, g) => { const zo = zo0 + 400, y = p.y, z = "B1", a = p.a, b = p.b, H = 26;
      rect(a, y - H - 3, b, y, INK, z, zo, g); rect(a, y - H, b, y - 3, "#c98d4a", z, zo + 1, g); rect(a, y - H, b, y - H + 6, "#8c5828", z, zo + 2, g); for (let x = a + 26; x < b - 20; x += 34) rect(x - 1.5, y - H, x + 1.5, y - 9, "#8c5828", z, zo + 3, g);
      if (p.slide) for (const [on, x, s] of [[p.a > q.x0 + 1, a, -1], [p.b < q.x1 - 1, b, 1]]) if (on) { const u = x + s * 40; tri(Math.min(x, u), Math.max(x, u), y, -H - 3, INK, z, zo, g, s < 0 ? 1 : 0); tri(Math.min(x, u) + (s < 0 ? 7 : 0), Math.max(x, u) - (s > 0 ? 7 : 0), y - 2, -H + 2, "#c98d4a", z, zo + 1, g, s < 0 ? 1 : 0); } cap(p, Z, z, zo + 5, g); },
    lit: (p, zo0, g, x) => { for (let i = 0; i < 5; i++) disk(x - 26 + i * 13, p.y + 3 + 5 * Math.sin(i * 0.8), 16, 9, k.foam, "B1", zo0 + 440, g); } });
}
S.wave = (q, Z) => seaPainter(q, Z, { sky: ["#e3d3ac", "#ead9b4", "#f0e3c6", "#f5ecd6"], mount: 0.6, mt: "#8fa9bf", far: ["#a8c0cc", "#86a8be"], fish: "#3f6f94", foam: "#fbf6e8", mood: "#ffc9a0", at: 6, sea: "#15386e", lines: [[26, 9, "#2f63a0"], [48, 6, "#5f93bd"], [72, 10, "#234f8a"], [100, 7, "#3f74ad"], [128, 9, "#1c4478"]] });
S.boat = (q, Z) => seaPainter(q, Z, { sky: ["#f6b27c", "#f9c391", "#fcd6a6", "#ffe8c2"], sun: "#fff0cf", sunHi: "#fff8e6", far: ["#e59a7c", "#d0806e"], fish: "#8a3f5c", foam: "#fff0dc", mood: "#c58bd0", at: 8, sea: "#3d1638", lines: [[26, 9, "#7a2f55"], [48, 6, "#a8556a"], [72, 10, "#5b2247"], [100, 7, "#8a3a5a"], [128, 9, "#4e1d40"]] });

// ---------------------------------------------------------------- the poster: black blocks on cream, broad slanting bars behind
S.wedge = (q, Z) => {
  const { bar, c } = Z, W = q.x1 - q.x0; ground(q, Z, "#ecdfc6"); const m = (q.lo + q.hi) / 2, a = 62 / 57.3, ux = Math.cos(a), uy = Math.sin(a), gs = [0, 1].map(i => { const g = c.group(); let s = i ? 1 : -1; for (let b = q.b0 - 1 + i / 2; b < q.b1; b += 1) { Z.mv(Z.xB(b), g, ux * 70 * s, uy * 70 * s, 0.32, 13); s = -s; } return g; });
  for (let x = q.x0 + 120, i = 0; x < q.x1 - 100; x += 210, i++) { const l = Math.min(430, (Math.min(x - q.x0, q.x1 - x) - 40) / ux); if (l > 60) bar(x - ux * l, m - uy * l, x + ux * l, m + uy * l, 86, i % 2 ? "#d9b98a" : "#cbb793", "B4", 10, gs[i % 2]); }
  mood(q, Z, "#8fd0c0", 4, 0.5);
  poster(q, Z, { ink: "#1d1a22", mid: "#4a4552", hot: "#6b6474" }); redEdge(q, Z, 120, "#4a1020");
};
// tall dark blocks: slanting stripes that hop, or a ladder of bars; one drawing each
function poster(q, Z, k) {
  const { rect, bar } = Z; let n = 0; const M = [hop(q, Z, 16, 0, 1, 0), hop(q, Z, 16, 0, 1, 0.5)], and = (g, m) => [g, m].filter(v => v != null);
  solids(q, Z, { rise: 130, lead: 1.15, leave: 1, draw: (p, y0, y1, zo, g) => { const d = p.dir, y = p.y, z = "T1", far = d > 0 ? y - y0 : y1 - y, r = (a, b, u, v, col, m, gg = g) => rect(a, Math.min(y - d * u, y - d * v), b, Math.max(y - d * u, y - d * v), col, z, zo + m, gg), i = n++, w = p.b - p.a; r(p.a - 3, p.b + 3, 0, far, k.line || INK, 0); r(p.a, p.b, 0, far, k.ink, 1); r(p.a + 9, p.b - 9, 64, Math.min(far, 380), k.mid, 2);
      if (w > 60) for (let u = 80, j = 0; u < Math.min(far, 330); u += 44, j++) { const a = p.a + 20, b = p.b - 20, s = i % 2 ? 0.7 : 1; r(a + 8, a + 8 + (b - a - 32) * s, u, u + 20, k.hot, 3, and(g, M[j % 2])); } cap(p, Z, z, zo + 5, g); },
    lit: (p, zo, g) => rect(p.a, p.dir > 0 ? p.y - 60 : p.y + 14, p.b, p.dir > 0 ? p.y - 14 : p.y + 60, k.glow || "#8a8296", "T1", zo - 25, g) });
}
// ---------------------------------------------------------------- planes in the dark
S.black = (q, Z) => {
  const { rect, bar, c } = Z, R = q.R; ground(q, Z, "#0e1526"); const planes = ["#2b4a78", "#254066", "#356090"], D = dancers(q, Z, 34);
  // long planes standing in the dark that swing round their middle, and jump with the beat
  for (let x = q.x0 + 170, i = 0; x < q.x1 - 170; x += 250, i++) { const y = Z.camY(x) + (i % 2 ? 60 : -60), g = c.group(), a = (i * 47) % 180 / 57.3, l = 150, ux = Math.cos(a), uy = Math.sin(a); bar(x - ux * l, y - uy * l, x + ux * l, y + uy * l, 74, planes[i % 3], "B4", 10, [g, D[i % 4]]); Z.trg.push(require("./scenekit.js").rotate(Z.sec(x, -1.4), g, i % 2 ? 90 : -90, 2.8)); }
  mood(q, Z, "#0c4a48", 6, 0.55);
  poster(q, Z, { ink: "#4b3f8f", mid: "#5d50ab", hot: "#8477d6", line: "#0a0812", glow: "#a99cf5" });
  // every leap leaves its line behind
  for (const e of Z.P.events) { const s = Z.P.path[e.tick]; if (e.type !== "press" || s.x < q.x0 || s.x > q.x1 || s.mode !== "spider") continue; const s2 = Z.P.path[Math.min(Z.P.path.length - 1, e.tick + 6)], l = c.hideAtStart(c.group()), a = Math.min(s.y, s2.y) - 10, b = Math.max(s.y, s2.y) + 10; rect(s.x - 4, a, s.x + 6, b, "#c9bfff", "B1", 640, l); rect(s.x - 26, a + 14, s.x - 23, b - 14, "#8477d6", "B1", 640, l); Z.al(Z.sec(s.x, 0.012), l, 0.9, 0); Z.al(Z.sec(s.x, 0.05), l, 0, 0.35); }
  redEdge(q, Z, 120, "#5a1028");
};

// ---------------------------------------------------------------- the starry night: everything in strokes, both walls of dark cypress
S.night = (q, Z) => {
  const { dab, band, E, c, end } = Z, R = q.R; ground(q, Z, "#4f86d6"); const blue = ["#3f74c8", "#6a9ce2", "#5a90dc", "#8ab6ee", "#4a7ed0"], pick = a => a[Math.floor(R() * a.length)], f1 = x => clamp(0, end.x, x);
  // the wheels of the sky, soft swirls with no core, and the wind between them
  const W = []; for (let x = q.x0 + 330, i = 0; x < q.x1 - 200; x += 430, i++) W.push({ x, y: Z.camY(x) + (i % 2 ? -50 : 50), r: 120 + (i % 3) * 16, s: i % 2 ? -1 : 1 });
  for (let row = 0; row < 13; row++) for (let x = q.x0 + 40 + (row % 2) * 40; x < q.x1 - 40; x += 82) { const y = q.lo + (row + 0.5) * (q.hi - q.lo) / 13 + 20 * Math.sin(x / 120 + row * 0.5); if (W.some(w => Math.hypot(w.x - x, w.y - y) < w.r + 14)) continue; dab(x + R() * 12, y + R() * 8, 76 + R() * 22, 12 + R() * 6, Math.atan(20 / 120 * Math.cos(x / 120 + row * 0.5)) * 57.3, pick(blue), "B5", 5 + (row % 3)); }
  W.forEach(w => { const g = c.group(); for (let r = w.r; r > 14; r -= 19) { const n = Math.max(4, Math.round(6.28 * r / 44)), o = R() * 6; for (let k = 0; k < n; k++) { const t = o + k * 6.283 / n; dab(w.x + r * Math.cos(t), w.y + r * Math.sin(t), 46, 13, t * 57.3 + 90 + w.s * 11, pick(["#a8cbf4", "#cfe3fb", "#7fb0ec"]), "B4", 10 + (k % 2), g); } } Z.trg.push(require("./scenekit.js").rotate(Z.sec(w.x, -1.5), g, w.s * 200, 3.4)); });
  mood(q, Z, "#c07ad0", 6, 0.42);
  const roll = [0, 1, 2].map(i => sway(q, Z, i === 1 ? -30 : 30, i ? 6 : -6, 1, i / 3)), cols = ["#17493f", "#1f5a4a", "#123830"];
  for (const dir of [-1, 1]) { const f = x => (dir < 0 ? E.lo : E.hi)(f1(x)), farY = dir < 0 ? q.lo - 60 : q.hi + 60; if (dir < 0) band(() => farY, f, q.x0, q.x1, 26, "#0c2622", "B1", 100); else band(f, () => farY, q.x0, q.x1, 26, "#0c2622", "B1", 100);
    for (let k = 0; k < 9; k++) for (let x = q.x0 + 46 + (k % 2) * 25; x < q.x1 - 50; x += 52) { const y = f(x) + dir * (26 + k * 25 + 5 * Math.sin(x / 40 + k)) * steep(f, x); if (y < q.lo - 10 || y > q.hi + 10) continue; dab(x, y, 56, 13, Math.atan((f(x + 10) - f(x - 10)) / 20) * 57.3, pick(cols), "B1", 104 + (k % 2), roll[k % 3]); }
    clawEdge(q, Z, f, dir, { gs: roll.slice(0, 1).map(() => null), step: 36, lean: 1.4 }); }
};

// ---------------------------------------------------------------- sunrise over a harbour, in mist
S.sunrise = (q, Z) => {
  const { dab, disk, band, rect, bar, E, c, end } = Z, R = q.R, W = q.x1 - q.x0, f1 = x => clamp(0, end.x, x); ground(q, Z, "#cfe6dc");
  const rows = 12; for (let i = 0; i < rows; i++) { const h = (q.hi - q.lo) / rows, y = q.lo + (i + 0.5) * h, col = Z.mix("#b3d8d0", "#fff0c8", i / (rows - 1)); rect(q.x0, y - h / 2 - 1, q.x1, y + h / 2 + 1, col, "B5", 1); }
  const sg = drift(q, Z, W * 0.3, 150), sx = q.x0 + W * 0.36, sy = Z.camY(sx) - 40; disk(sx, sy, 400, 400, "#ffe6a0", "B5", 10, sg); disk(sx, sy, 310, 310, "#fff3c8", "B5", 11, sg);
  const hz = q.lo + 0.4 * (q.hi - q.lo), h1 = [drift(q, Z, 60, 0), sway(q, Z, 0, 12, 1)]; for (let x = q.x0 + 150, i = 0; x < q.x1 - 160; x += 260, i++) { const s = 1.15, col = "#8fbcb8", n = 2; dab(x, hz, 150 * s, 24 * s, 0, col, "B4", 10, h1); for (let m = 0; m < n; m++) { const mx = x + (m - 0.5) * 46 * s, mh = (120 - m * 26) * s; bar(mx, hz, mx, hz + mh, 5 * s, col, "B4", 10, h1); Z.tri(mx, mx + 40 * s, hz + 18, mh - 26, col, "B4", 10, h1, 0); } }
  // gulls, up and away in twos as he comes
  for (let b = q.b0 + 0.5, i = 0; b < q.b1 - 1; b += 1, i++) { const x = Z.xB(b) + 190, y = Z.camY(x) + (i % 2 ? 40 : -70), g = c.group(); if (x > q.x1 - 170) break; for (const [dx, dy, s] of [[0, 0, 1], [46, 26, 0.75]]) for (const u of [-1, 1]) dab(x + dx + u * 13 * s, y + dy + 4 * s, 32 * s, 8 * s, u * 24, "#7fb0ac", "B4", 14, g); Z.mv(Z.xB(b), g, 210, 150, 1.5, 3); }
  mood(q, Z, "#ffc4a8", 4, 0.42);
  const roll = [0, 1, 2].map(i => sway(q, Z, i === 1 ? -22 : 22, 0, 1.5, i / 2)), cols = ["#1f6a70", "#2a7f80", "#17525c"];
  for (const dir of [-1, 1]) { const f = x => (dir < 0 ? E.lo : E.hi)(f1(x)), farY = dir < 0 ? q.lo - 60 : q.hi + 60; if (dir < 0) band(() => farY, f, q.x0, q.x1, 26, "#113f4a", "B1", 100); else band(f, () => farY, q.x0, q.x1, 26, "#113f4a", "B1", 100);
    for (let k = 0; k < 9; k++) for (let x = q.x0 + 50 + (k % 2) * 27; x < q.x1 - 52; x += 58) { const y = f(x) + dir * (26 + k * 25 + 4 * Math.sin(x / 33 + k)) * steep(f, x); if (y < q.lo - 10 || y > q.hi + 10) continue; dab(x, y, 62, 13, Math.atan((f(x + 10) - f(x - 10)) / 20) * 57.3, cols[Math.floor(R() * 3)], "B1", 104 + (k % 2), roll[k % 3]); }
    clawEdge(q, Z, f, dir, { step: 40, lean: 0.8 }); }
};

// ---------------------------------------------------------------- the last picture: blank, until he runs through it
// the last thing on the wall: his own run, framed; its lamp goes on with the last hit
function portrait(q, Z) {
  const { rect, dab, bar, disk, poly, c, end } = Z, x = end.x - 58, y = Z.camY(end.x - 150) + 80, z = "B4", w = 158, h = 92, g = c.group(), hues = ["#ff5fa2", "#ff9f43", "#ffd21f", "#38c6c0", "#3f86ff", "#8d5bff"];
  rect(x - w - 6, y - h - 12, x + w + 14, y + h - 4, "#0d1a1c", z, 90); rect(x - w, y - h, x + w, y + h, GOLDDK, z, 100); rect(x - w + 4, y - h + 4, x + w - 4, y + h - 4, GOLD, z, 101); rect(x - w + 14, y - h + 14, x + w - 14, y + h - 14, GOLDHI, z, 102); rect(x - w + 18, y - h + 18, x + w - 18, y + h - 18, "#f7f3ea", z, 103);
  // six bands of paint in one leap, and the cube on top of them
  const f = u => y - 52 + 96 * (1 - ((u - 46) / 185) ** 2), wd = 8, inside = v => Math.max(y - h + 19, v);
  hues.forEach((col, i) => Z.band(X => inside(f(X - x) - (i + 1) * wd), X => inside(f(X - x) - i * wd), x - 139, x + 46, 7, col, z, 110 + i));
  const cx = x + 56, cy = f(46) - 24; for (const [s, col, o] of [[62, "#14121a", 0], [52, "#7dff00", 1], [30, "#14121a", 2], [19, "#00ffff", 3]]) out4(Z, cx, cy, s, col, z, 120 + o);
  rect(x - 86, y - h - 46, x + 86, y - h - 14, "#0d1a1c", z, 90); rect(x - 88, y - h - 42, x + 88, y - h - 10, GOLDDK, z, 100); rect(x - 85, y - h - 39, x + 85, y - h - 13, GOLD, z, 101); rect(x - 82, y - h - 36, x + 82, y - h - 16, "#2a1c10", z, 102);
  Z.out.push(...require("./glyphs.js").text(x, y - h - 26, "MADE BY EVGIZ0R", { h: 11, style: "clean", ch: Z.C(GOLDHI), layer: z, z: 104 }));
  const sh = c.group(); rect(x - w, y - h - 48, x + w, y + h + 2, "#0b1517", z, 200, sh, { opacity: 0.72 }); const on = c.hideAtStart(c.group()); Z.cone(x, y + 150, 16, y - 150, 196, z, 95, on);
  rect(x - 2, y + 150, x + 2, y + 260, "#0c191b", z, 210); rect(x - 20, y + 142, x + 20, y + 156, GOLDDK, z, 211); rect(x - 15, y + 137, x + 15, y + 143, "#fff3cf", z, 212, on); const xt = Z.xB(112.5); Z.al(xt, sh, 0, 0.12); Z.al(xt, on, 1, 0.08);
}
const out4 = (Z, x, y, s, col, z, zo) => Z.bar(x - s / 2 * 0.94, y - s / 2 * 0.34, x + s / 2 * 0.94, y + s / 2 * 0.34, s, col, z, zo);
S.last = (q, Z) => {
  const { rect, dab, bar, disk, c, end } = Z, R = q.R; ground(q, Z, "#f7f3ea"); for (let x = q.x0 + 20; x < q.x1; x += 38) rect(x, q.lo - 40, x + 1.6, q.hi + 40, "#eae4d6", "B5", 1); for (let y = q.lo; y < q.hi; y += 38) rect(q.x0, y, q.x1, y + 1.6, "#eae4d6", "B5", 1);
  const hues = ["#ff5fa2", "#ff9f43", "#ffd21f", "#38c6c0", "#3f86ff", "#8d5bff"];
  // broad strokes of a flat brush, one a half beat, pulled out from where he is
  let k = 0; for (let b = q.b0; b < q.b1; b += 0.5, k++) { const x = c.xAt(Z.tB(b)), y = Z.camY(clamp(0, end.x, x + 120)) + [70, -40, 110, 10, -90, 50][k % 6], x0 = Math.max(q.x0 + 60, x + 70 + (k % 3) * 40), col = hues[k % 6], a = (k % 2 ? 9 : -13) / 57.3, L = 210, n = 7, ux = Math.cos(a), uy = Math.sin(a), at = (u, v) => [x0 + u * ux - v * uy, y + u * uy + v * ux]; if (x0 + L * ux > q.x1 - 20) break;
    for (let j = 0; j < n; j++) { const g = c.hideAtStart(c.group()), u0 = j * L / n - 1, u1 = (j + 1) * L / n + 1; for (let m = 0; m < 6; m++) { const v = -25 + m * 10, ragA = j ? 0 : 10 * R(), ragB = j < n - 1 ? 0 : -26 * R(), p0 = at(u0 + ragA, v), p1 = at(u1 + ragB, v); bar(p0[0], p0[1], p1[0], p1[1], 10.6, [col, Z.mix(col, "#ffffff", 0.16), col, Z.mix(col, "#000000", 0.1), Z.mix(col, "#ffffff", 0.28), col][m], "B4", 10 + k, g); } Z.al(c.xAt(Z.tB(b) + j * 0.03), g, 1, 0.03); } }
  // the ground is a pencil drawing; where he comes down it is painted
  let n = 0; solids(q, Z, { rise: 90, keep: 1, draw: (p, y0, y1, zo, g) => { const z = "T1", y = p.y; rect(p.a - 1, y0, p.b + 1, y, "#2b2833", z, zo, g); rect(p.a + 3, y0, p.b - 3, y - 4, "#b9d2f3", z, zo + 1, g); for (let x = p.a + 16; x < p.b - 8; x += 19) bar(x, y - 22, x - 9, Math.max(y0, y - 62 - 20 * ((x / 19 | 0) % 3)), 1.8, "#5f7fae", z, zo + 2, g); cap(p, Z, z, zo + 3, g); },
    lit: (p, zo, g) => { const col = hues[(n++ * 2 + 3) % 6]; for (let u = 0, j = 0; u < 200; u += 34, j++) rect(p.a + 3, p.y - 14 - u - 34, p.b - 3, p.y - 14 - u, Z.mix(col, j % 2 ? "#ffffff" : "#000000", 0.05 + 0.05 * j), "T1", zo + 1, g); } });
  redEdge(q, Z, 120, "#4a1020");
};
module.exports = { S, PAL };
