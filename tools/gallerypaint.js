// The painters of "Canvas Run": S.<scene>(q, Z) draws one painting. q: {name, x0, x1, b0, b1, lo, hi (what the camera can see), R}; Z: the
// brushes of tools/gallerylook.js. Each painter draws its ground, what lives in it, its solids (q's pads) and its deadly edges.
"use strict";
const RED = "#e8232f", REDDK = "#7d0f1f", RIM = "#fff1dc", INK = "#14121a", GOLD = "#c9973a", GOLDHI = "#ffe09a", GOLDDK = "#6d4517", B = 30;
// a painting as the hole in its frame shows it: hole its ground, key its loudest colour, hi its light
const PAL = { hall: { hole: "#1c3336", key: GOLD, hi: GOLDHI }, blocks: { hole: "#f3eee2", key: "#1f4fb8", hi: "#ffd21f" }, boogie: { hole: "#10163a", key: "#ffcb1c", hi: "#fff3b8" }, wave: { hole: "#ead9b4", key: "#1d4a86", hi: "#f7f2e4" }, boat: { hole: "#c9c1ad", key: "#12305e", hi: "#eef4f2" },
  wedge: { hole: "#ecdfc6", key: "#17141a", hi: "#fff6e4" }, black: { hole: "#141318", key: "#f1e6cf", hi: "#ffffff" }, night: { hole: "#152a66", key: "#3f78c8", hi: "#ffdf6a" }, sunrise: { hole: "#8fa9b4", key: "#ff8a3c", hi: "#ffd9a8" }, blocks2: { hole: "#ffd21f", key: "#1f4fb8", hi: "#ffffff" }, black2: { hole: "#141318", key: "#38c6c0", hi: "#e8fffb" }, wave2: { hole: "#f0a36a", key: "#5a1f3c", hi: "#ffe9cf" }, last: { hole: "#f7f3ea", key: "#ff5fa2", hi: "#ffffff" }, out: { hole: "#1c3336", key: GOLD, hi: GOLDHI } };
const S = {}, clamp = (a, b, v) => Math.max(a, Math.min(b, v));

// ---- what the painters share
// the solids: st.draw(p, y0, y1, zo, g) with y0..y1 the whole body, from the surface out of the picture; st.lit(p, zo, g) shows when he lands
function solids(q, Z, st) {
  for (const p of Z.padsOf(q)) { const d = p.dir, zo = 40 * p.i; let g = null;
    if (!p.cut && !p.slide && p.x0 > 470 && st.rise !== 0) { g = Z.groupOf[p.i] = Z.comes(p.x0, 0, -d * (st.rise || 80), { lead: st.lead ?? 1.12, dur: 0.46, ease: st.ease ?? 13 }); }
    st.draw(p, d > 0 ? q.lo - 90 : p.y, d > 0 ? p.y : q.hi + 90, zo, g);
    const t = st.lit && Z.landT(p); if (t != null && t !== false) { const l = Z.c.hideAtStart(Z.c.group()), x = Z.c.xAt(t); st.lit(p, zo + 30, g == null ? [l] : [g, l], x); Z.al(Z.c.xAt(t - 0.01), l, 1, 0.02); Z.al(Z.c.xAt(t + 0.12), l, st.keep ?? 0, 0.55); } }
}
// the deadly edge of a hard-edged painting: a red mass in steps, with a pale rim and an ink line; st.over draws the painter's hand on it
function redEdge(q, Z, w = 120, over, body = [RED, REDDK]) {
  for (const dir of [-1, 1]) for (const s of Z.steps(q, dir, w)) { const far = dir < 0 ? q.lo - 60 : q.hi + 60, r = (e, col, zo) => Z.rect(s.a - (s.a > q.x0 + 1 ? e : 0), dir < 0 ? far : s.y - e, s.b + (s.b < q.x1 - 1 ? e : 0), dir < 0 ? s.y + e : far, col, "B1", zo);
    r(7, INK, 100); r(4, RIM, 101); r(0, body[0], 102); r(-14, body[1], 103); if (over) over(s, dir, far); }
}
// a group that goes along one way from the moment the painting comes into view to its end
const drift = (q, Z, dx, dy = 0) => { const g = Z.c.group(), a = Z.sec(q.x0, -1.2), t = Z.c.tAt(q.x1) - Z.c.tAt(q.x0) + 1.4; Z.mv(Math.max(-9, a), g, dx, dy, t, 0); return g; };
// a group that swings between two places, half a bar each way
const sway = (q, Z, dx, dy, beats = 2, phase = 0, ease = 1) => { const g = Z.c.group(), P = Z.P; let k = 0; for (let b = q.b0 - 2 + phase; b < q.b1; b += beats) { const x = Z.xB(b); if (x < -5) continue; const s = k++ % 2 ? -1 : 1; Z.mv(x, g, dx * s, dy * s, beats * P.period, ease); } return g; };
// a group that hops there and back on the beat, quick and then at rest
const hop = (q, Z, dx, dy, beats = 1, phase = 0, dur = 0.24) => { const g = Z.c.group(); let k = 0; for (let b = q.b0 - 2 + phase; b < q.b1; b += beats) { const x = Z.xB(b); if (x < -5) continue; const s = k++ % 2 ? -1 : 1; Z.mv(x, g, dx * s, dy * s, dur, 13); } return g; };
const ground = (q, Z, col) => Z.rect(q.x0, q.lo - 40, q.x1, q.hi + 40, col, "B5", 0);
const far = (q, f, t, r = 1) => x => f(x);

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
    const sh = c.group(); rect(x - 80, y - 62, x + 80, y + 62, "#0b1517", z, 200, sh, { opacity: 0.72 }); const on = c.hideAtStart(c.group()); poly([[x - 12, y + 128], [x + 12, y + 128], [x + 104, y - 84], [x - 104, y - 84]].map(a => a), "#ffe9b0", "B4", 95, on); for (const o of Z.out.slice(-8)) if (o.props[57] === String(on)) o.props[21] = String(Z.C("#fff0c4", { opacity: 0.16 }));
    rect(x - 2, y + 128, x + 2, y + 210, "#0c191b", z, 210); rect(x - 15, y + 122, x + 15, y + 134, GOLDDK, z, 211); rect(x - 11, y + 118, x + 11, y + 123, "#fff3cf", z, 212, on);
    const t = Math.max(0.42, c.tAt(x - 250)), b = Math.round((t - 0.4225) / 0.659362 * 2) / 2, xt = c.xAt(0.4225 + b * 0.659362); Z.al(xt, sh, 0, 0.12); Z.al(xt, on, 1, 0.08); });
  // marble plinths and display cases
  const cases = [["#d9d6e2", "#b9b4c9", "#8f89a6"], ["#7b4a2c", "#5f3720", "#44260f"]];
  // a hanging one is the same thing upside down: marble cap and light on the side he rides (it was drawn standing, its light over him: GD, 2026-12-23)
  const side = (p, y0, y1) => { if (p.dir > 0) return Z; const f = v => y0 + y1 - v; return { rect: (a, u, b, v, ...o) => Z.rect(a, Math.min(f(u), f(v)), b, Math.max(f(u), f(v)), ...o), bar: (a, u, b, v, ...o) => Z.bar(a, f(u), b, f(v), ...o) }; };
  solids(q, Z, { rise: 90, draw: (p, y0, y1, zo, g) => { const { rect, bar } = side(p, y0, y1); const w = p.b - p.a, wood = w > 250, [a, b, d] = cases[wood ? 1 : 0], z = "T1"; rect(p.a - 3, y0, p.b + 3, y1 - 6, INK, z, zo, g); rect(p.a, y0, p.b, y1, a, z, zo + 1, g); rect(p.b - 13, y0, p.b, y1, d, z, zo + 2, g); rect(p.a + 1.5, y1 - 26, p.b - 1.5, y1 - 21, d, z, zo + 6, g);
      const n = Math.max(1, Math.round((w - 20) / (wood ? 92 : 64))), s = (w - 14) / n; for (let k = 0; k < n; k++) { const x = p.a + 7 + k * s; rect(x + 5, y0, x + s - 5, y1 - 36, b, z, zo + 3, g); rect(x + 9, y0, x + s - 9, y1 - 40, wood ? "#6b4026" : "#cbc7d8", z, zo + 4, g); if (!wood) for (let u = x + 15; u < x + s - 13; u += 11) rect(u, y0, u + 4, y1 - 46, b, z, zo + 5, g); }
      rect(p.a - 3, y1 - 21, p.b + 3, y1, INK, z, zo + 7, g); rect(p.a, y1 - 18, p.b, y1, wood ? "#a56a3c" : "#f3f1f8", z, zo + 8, g); rect(p.a, y1 - 4, p.b, y1, wood ? "#e0a463" : "#ffffff", z, zo + 9, g);
      const m = (p.a + p.b) / 2; if (!wood && w > 60) { bar(p.a + 8, y1 - 9, p.a + 8 + w * 0.3, y1 - 14, 1.4, "#b9b4c9", z, zo + 10, g); bar(p.b - 10 - w * 0.34, y1 - 7, p.b - 10, y1 - 12, 1.4, "#c9c5d6", z, zo + 10, g); rect(m - 20, y1 - 61, m + 20, y1 - 43, INK, z, zo + 7, g); rect(m - 18, y1 - 59, m + 18, y1 - 45, GOLD, z, zo + 8, g); rect(m - 12, y1 - 54, m + 12, y1 - 52, GOLDDK, z, zo + 9, g); rect(m - 8, y1 - 50, m + 6, y1 - 48.4, GOLDDK, z, zo + 9, g); } },
    lit: (p, zo, g) => { const { rect } = side(p, 2 * p.y, 0); rect(p.a, p.y - 18, p.b, p.y, GOLDHI, "T1", zo, g); if (p.b - p.a <= 250) rect((p.a + p.b) / 2 - 17, p.y - 58, (p.a + p.b) / 2 + 17, p.y - 46, "#fff3cf", "T1", zo + 8, g); grad(p.a, p.b, p.y, p.dir * 26, "#ffe09a", "B1", 300, g, 0.5); } });
  // the alarm: beams of red light over the floor and under the lamps
  for (const dir of [-1, 1]) { const st = Z.steps(q, dir, 150); st.forEach((s, i) => { const far = dir < 0 ? q.lo - 60 : q.hi + 60, y = s.y; rect(s.a, Math.min(y, far), s.b, Math.max(y, far), "#240a14", "B1", 100, null, { opacity: 0.86 });
      for (const [k, w, o] of [[0, 9, 0.45], [18, 6, 0.35], [36, 5, 0.25], [58, 4, 0.18]]) { rect(s.a, y + dir * (k) - w / 2, s.b, y + dir * k + w / 2, RED, "B1", 110, null, { opacity: Math.min(1, o + 0.25) }); rect(s.a, y + dir * k - 1.4, s.b, y + dir * k + 1.4, k ? "#ff7a80" : RIM, "B1", 111, null, { opacity: k ? 0.5 : 1 }); }
      if (s.b - s.a > 90) { const L = s.b - s.a - 52, n = Math.max(2, Math.round(L / 110)), g = c.group(), k = i % 3; rect(s.a + 14, y - 2.2, s.a + 40, y + 2.2, "#ffffff", "B1", 119, g); rect(s.a + 24, y + dir * 36 - 1.6, s.a + 46, y + dir * 36 + 1.6, "#ffb0b4", "B1", 119, g); const b0 = Math.ceil((c.tAt(Math.max(0, s.a)) - 1.5 - Z.P.t0) / Z.P.period); for (let u = 0; u < 5; u++) { const x = Z.xB(b0 + u + k / 3); if (x > -5) Z.mv(x, g, (u % 2 ? -1 : 1) * L * 0.92, 0, 0.55, 1); } }
      for (const x of i ? [s.a] : []) { const o = st[i - 1].y, l = Math.min(o, y), h = Math.max(o, y); rect(x - 9, l - 14, x + 9, h + 14, INK, "B1", 120); rect(x - 6, l - 11, x + 6, h + 11, "#5b6472", "B1", 121); rect(x - 6, l - 11, x - 3, h + 11, "#9aa6b8", "B1", 122); for (const u of [o, y]) disk(x, u, 9, 9, RIM, "B1", 123); } }); }
};

// ---------------------------------------------------------------- colour blocks (after the grids of De Stijl)
function blocksPainter(q, Z, k) {
  const { rect, c } = Z, R = q.R, z = "B5"; ground(q, Z, k.paper);
  // a loose grid of planes; some slide open on the beat
  const xs = [q.x0]; while (xs[xs.length - 1] < q.x1 - 60) xs.push(Math.min(q.x1, xs[xs.length - 1] + 70 + Math.round(R() * 5) * 30)); const beat = [];
  for (let i = 0; i + 1 < xs.length; i++) { const a = xs[i], b = xs[i + 1]; let y = q.lo - 40; const ys = [y]; while (y < q.hi) { y += 80 + Math.round(R() * 5) * 34; ys.push(Math.min(y, q.hi + 40)); }
    for (let j = 0; j + 1 < ys.length; j++) { const u = R(), col = u < 0.14 ? k.tint[0] : u < 0.28 ? k.tint[1] : u < 0.42 ? k.tint[2] : null; if (col) beat.push([a, b, ys[j], ys[j + 1], col]); rect(a, ys[j] - 3, b, ys[j] + 3, k.line, z, 20); } rect(a - 3, q.lo - 40, a + 3, q.hi + 40, k.line, z, 21); }
  for (const [a, b, y0, y1, col] of beat) { const t0 = c.tAt(a) - 0.62, bt = Math.round((t0 - Z.P.t0) / Z.P.period * 2) / 2, up = R() < 0.5, g = c.group(), l = up ? 0 : -(b - a), h = up ? -(y1 - y0) : 0; if (a < q.x0 + 150 || b - a > 260) { rect(a, y0, b, y1, col, z, 5); continue; }
    const go = c.hideAtStart(c.group()); rect(a, y0, b, y1, col, z, 5, [g, go]); Z.al(c.xAt(Z.P.beatT(bt) - 0.0), go, 1, 0.16); }
  // in the bigger planes a shutter of another colour slides over on the beat, each on its own
  let n = 0; const S1 = 36, slides = [hop(q, Z, S1, 0, 1, 0), hop(q, Z, 0, S1, 1, 0.5), hop(q, Z, S1, 0, 2, 1)];
  solids(q, Z, { rise: 110, lead: 1.15, draw: (p, y0, y1, zo, g) => { const d = p.dir, z = "T1", w = p.b - p.a, cols = k.cols, i = n++, y = p.y, L = 6, col = cols[i % cols.length]; rect(p.a - 1, d > 0 ? y0 : y, p.b + 1, d > 0 ? y : y1, INK, z, zo, g); const inside = (a, b, u, v, cc) => rect(a, Math.min(y - d * u, y - d * v), b, Math.max(y - d * u, y - d * v), cc, z, zo + 2, g), far = Math.min(420, Math.abs(d > 0 ? y - y0 : y1 - y));
      let sl = i; const shut = (a, b, u, v, cc) => { inside(a, b, u, v, cc); const lo = Math.min(y - d * u, y - d * v), hi = Math.max(y - d * u, y - d * v), up = sl % 3 === 1; if ((up ? hi - lo : b - a) < S1 + 24 || (up ? b - a : hi - lo) < 24) return; const c2 = cols[(cols.indexOf(cc) + 1 + cols.length) % cols.length], G = [g, slides[sl++ % 3]].filter(v => v != null);
        if (up) { rect(a, lo, b, hi - S1, c2, z, zo + 3, G); rect(a, hi - S1 - 6, b, hi - S1, INK, z, zo + 4, G); } else { rect(a, lo, b - S1, hi, c2, z, zo + 3, G); rect(b - S1 - 6, lo, b - S1, hi, INK, z, zo + 4, G); } };
      // the plane under his feet in one colour, the rest of the column divided
      inside(p.a + L, p.b - L, L, 44, col); let u = 44 + L, m = i; const cut = w > 130 ? p.a + L + Math.round((w * (0.34 + 0.3 * R())) / 10) * 10 : null;
      while (u < far) { const v = Math.min(far, u + 56 + Math.round(R() * 3) * 26); if (cut) { shut(p.a + L, cut - L / 2, u, v, cols[(m + 1) % cols.length]); const mid = u + (v - u) * 0.45; if (v - u > 90) { inside(cut + L / 2, p.b - L, u, mid - L / 2, k.white); inside(cut + L / 2, p.b - L, mid + L / 2, v, cols[(m + 2) % cols.length]); } else shut(cut + L / 2, p.b - L, u, v, m % 2 ? k.white : cols[(m + 2) % cols.length]); } else shut(p.a + L, p.b - L, u, v, m % 2 ? k.white : cols[(m + 1) % cols.length]); u = v + L; m++; } },
    lit: (p, zo, g) => rect(p.a + 6, p.dir > 0 ? p.y - 44 : p.y + 6, p.b - 6, p.dir > 0 ? p.y - 6 : p.y + 44, "#ffffff", "T1", zo + 5, g) });
  redEdge(q, Z, 150, (s, dir, far) => { for (let x = s.a + 50; x < s.b - 20; x += 100) rect(x - 3, Math.min(s.y, far), x + 3, Math.max(s.y, far), INK, "B1", 104); });
}
S.blocks = (q, Z) => blocksPainter(q, Z, { paper: "#f3eee2", line: "#c9c2b2", white: "#fbf8f0", cols: ["#1f4fb8", "#ffd21f", "#fbf8f0", "#1f4fb8", "#ffd21f"], tint: ["#f4e6a4", "#c3d0ec", "#dfd9ca"] });
S.blocks2 = (q, Z) => blocksPainter(q, Z, { paper: "#ffd21f", line: "#d9a90c", white: "#fffdf4", cols: ["#1f4fb8", "#fffdf4", "#17141a", "#1f4fb8"], tint: ["#ffe27a", "#f5bd12", "#ffe99c"] });

// ---------------------------------------------------------------- the grid at night: streets of light, blocks with lit windows
S.boogie = (q, Z) => {
  const { rect, c, P } = Z, R = q.R; ground(q, Z, "#10163a");
  for (let x = q.x0 + 20; x < q.x1; x += 150 + Math.round(R() * 3) * 30) rect(x, q.lo - 40, Math.min(q.x1, x + 60 + R() * 60), q.hi + 40, "#141c4a", "B5", 1);
  // the streets, and what runs along them: a step every half beat, each street its own way
  const lamp = ["#f4f0ff", "#4f92ff", "#38c6c0", "#ffe88a"]; let k = 0;
  for (let y = Math.ceil(q.lo / 90) * 90 + 15; y < q.hi; y += 90, k++) { rect(q.x0, y - 7, q.x1, y + 7, "#8a6a14", "B4", 10); rect(q.x0, y - 4.5, q.x1, y + 4.5, "#c4971c", "B4", 11); const g = c.group(), s = k % 2 ? 1 : -1; for (let x = q.x0 + 95 + (k * 37) % 60; x < q.x1 - 95; x += 90) rect(x - 7, y - 7, x + 7, y + 7, lamp[(k + Math.round(x / 90)) % 4], "B4", 20, g);
    let n = 0; for (let b = q.b0 - 2 + (k % 2) * 0.5; b < q.b1; b += 1) { const x = Z.xB(b); if (n >= 0) Z.mv(x, g, s * 30, 0, 0.16, 13); n++; if (n % 3 === 0) Z.mv(Z.xB(b + 0.5), g, -s * 90, 0, 0.3, 1); } }
  for (let x = q.x0 + 75; x < q.x1 - 40; x += 180) { rect(x - 7, q.lo - 40, x + 7, q.hi + 40, "#8a6a14", "B4", 12); rect(x - 4.5, q.lo - 40, x + 4.5, q.hi + 40, "#c4971c", "B4", 13); const g = c.group(), s = R() < 0.5 ? 1 : -1; for (let y = q.lo; y < q.hi; y += 90) rect(x - 7, y - 7, x + 7, y + 7, lamp[Math.floor(R() * 4)], "B4", 21, g); let n = 0; for (let b = Math.max(q.b0 - 2, Math.floor((c.tAt(x) - 1.3 - P.t0) / P.period)); b < q.b1 && n < 7; b += 0.5, n++) Z.mv(Z.xB(b), g, 0, s * 30, 0.16, 13); }
  city(q, Z, { wall: "#26328c", dark: "#18206a", trim: "#ffcb1c", trimHi: "#fff3b8", win: lamp, off: "#36449e" });
  redEdge(q, Z, 120, (s, dir, far) => { for (const o of [42, 84, 126]) { rect(s.a, s.y + dir * o - 3.5, s.b, s.y + dir * o + 3.5, "#a3142a", "B1", 104); for (let x = Math.ceil(s.a / 60) * 60 + o % 60; x < s.b - 6; x += 60) rect(x - 5, s.y + dir * o - 5, x + 5, s.y + dir * o + 5, "#ff5a5f", "B1", 105); } }, [RED, "#2b0a22"]);
};
// houses, the hanging ones the other way up: a lit edge, a cornice, windows that go on when he touches down
function city(q, Z, k) {
  const { rect, grad } = Z, R = q.R, wins = {}, W3 = [0, 1, 2].map(i => { const g = Z.c.group(); let v = 0; for (let b = q.b0 - 1 + i / 2; b < q.b1; b += 1.5) { Z.al(Z.xB(b), g, v, 0.05); v = 1 - v; } return g; });
  solids(q, Z, { rise: 100, lead: 1.15, draw: (p, y0, y1, zo, g) => { const d = p.dir, z = "T1", y = p.y, r = (a, b, u, v, col, n, gg = g) => rect(a, Math.min(y - d * u, y - d * v), b, Math.max(y - d * u, y - d * v), col, z, zo + n, gg), far = d > 0 ? y - y0 : y1 - y; r(p.a - 3, p.b + 3, -1 + 1, far, INK, 0); r(p.a, p.b, 0, far, k.dark, 1); r(p.a + 4, p.b - 4, 12, far, k.wall, 2); r(p.a, p.b, 0, 14, INK, 3); r(p.a, p.b, 0, 11, k.trim, 4); r(p.a, p.b, 0, 4, k.trimHi, 5);
      const w = p.b - p.a - 20, n = Math.max(1, Math.floor(w / 26)), s = w / n, L = wins[p.i] = []; for (let i = 0; i < n; i++) for (let u = 26, j = 0; u < Math.min(far, 330) - 14; u += 30, j++) { const on = R() < 0.42, x = p.a + 10 + i * s + s / 2; r(x - 6, x + 6, u, u + 16, on ? k.win[Math.floor(R() * k.win.length)] : k.off, 6); if (!on && j < 6 && R() < 0.45) r(x - 6, x + 6, u, u + 16, k.win[(i + j) % k.win.length], 7, [g, W3[(i + j * 2) % 3]].filter(v => v != null)); if (!on && j < 4) L.push([x - 6, x + 6, y - d * u, y - d * (u + 16)]); } },
    lit: (p, zo, g) => { for (const [a, b, u, v] of wins[p.i] || []) rect(a, Math.min(u, v), b, Math.max(u, v), k.trimHi, "T1", zo, g); grad(p.a, p.b, p.y, p.dir * 30, k.trim, "B1", 300, g, 0.55); }, keep: 0.35 });
}

// ---------------------------------------------------------------- the great wave
function seaPainter(q, Z, k) {
  const { band, ribbon, disk, tri, rect, dab, poly, E, c, end } = Z, R = q.R, W = q.x1 - q.x0, floats = Z.padsOf(q), rip = (p, x) => p.y - 26 + 4 * Math.sin(x / 17), lo = x => { let y = E.lo(clamp(0, end.x, x)); for (const p of floats) { const d = Math.max(p.a - 20 - x, x - p.b - 20, 0); if (d < 50) { const k = 1 - d / 50; y += (rip(p, x) - y) * k; } } return y; }, hi = x => E.hi(clamp(0, end.x, x)); ground(q, Z, k.sky[0]);
  // sky in flat bands, as a woodblock prints them
  const cy = (q.lo + q.hi) / 2; k.sky.slice(1).forEach((col, i, a) => rect(q.x0, q.lo - 40, q.x1, cy + 170 - i * 95, col, "B5", 1 + i));
  if (k.sun) { const x = q.x0 + W * 0.56, y = Z.camY(x) + 30; disk(x, y, 190, 190, k.sun, "B5", 20); }
  const mx = q.x0 + W * k.mount, my = Z.camY(mx) - 60; tri(mx - 210, mx + 210, my - 60, 170, k.mt, "B5", 22); poly([[mx - 62, my + 60], [mx, my + 110], [mx + 62, my + 60], [mx + 34, my + 72], [mx + 14, my + 56], [mx - 10, my + 74], [mx - 34, my + 58]], k.foam, "B5", 23);
  // two far swells that go by at their own speed
  k.far.forEach((col, i) => { const s = i ? -1 : 1, g = [drift(q, Z, s * 40, 0), sway(q, Z, 0, 13, 2, i)], f = x => cy - 70 - i * 60 + (Z.camY(clamp(0, end.x, x)) - cy) * 0.7 + (34 - i * 4) * Math.sin(x / (92 - i * 17) + i * 2) + 12 * Math.sin(x / 41 + i), a = q.x0 - s * 20, b = q.x1 - s * 20; band(() => q.lo - 40, f, a, b, 34, col, "B4", 10 + i * 6, g); ribbon(x => f(x) - 4, a, b, 34, 7, k.foam, "B4", 11 + i * 6, g); ribbon(x => f(x) - 26, a, b, 40, 5, k.farHi[i], "B4", 12 + i * 6, g); });
  // the sea and the breaker over him: the edges of his way
  const swell = [0, 1, 2].map(i => sway(q, Z, i === 1 ? -5 : 6, i ? 3 : -4, 1, i / 3)), flow = [0, 1].map(i => sway(q, Z, i ? -22 : 22, 0, 2, i));
  for (const dir of [-1, 1]) { const f = dir < 0 ? lo : hi, F = o => x => f(x) + dir * o, farY = dir < 0 ? q.lo - 60 : q.hi + 60; if (dir < 0) band(() => farY, f, q.x0, q.x1, 26, k.sea, "B1", 100); else band(f, () => farY, q.x0, q.x1, 26, k.sea, "B1", 100);
    k.lines.forEach(([o, w, col], i) => ribbon(x => f(x) + dir * (o + 7 * Math.sin(x / 58 + i * 1.3 + dir)), q.x0 + 24, q.x1 - 24, 34, w, col, "B1", 104 + i, flow[i % 2]));
    // the foam: a white lip with an ink line, and claws that all lean the way the wave breaks
    ribbon(F(1), q.x0, q.x1, 20, 15, k.ink, "B1", 120); ribbon(F(3), q.x0, q.x1, 20, 13, k.foam, "B1", 122); ribbon(F(12), q.x0, q.x1, 26, 5, k.foamDk, "B1", 123);
    let nf = 0; for (let x = q.x0 + 34; x < q.x1 - 34; x += 27 + R() * 15) { const gs = swell[nf++ % 3], y = f(x), s = 0.75 + R() * 0.55, m = (f(x + 8) - f(x - 8)) / 16, a = Math.atan(m) * 57.3, lean = dir < 0 ? 28 : -28; for (const [dx, dy, l, w] of [[0, 3, 25, 12], [11, 7, 15, 8], [-9, 1, 16, 9]]) { dab(x + dx * s, y - dir * dy * s, l * s + 5, w * s + 5, a + lean, k.ink, "B1", 119, gs); dab(x + dx * s, y - dir * dy * s, l * s, w * s, a + lean, k.foam, "B1", 124, gs); } dab(x + 2, y + dir * 6, 15 * s, 5 * s, a + lean, k.foamDk, "B1", 125, gs); } }
  boats(q, Z, k);
}
// the long boats a wave slides on; behind him (B1, over the sea): his arrow sinks half into the deck he slides along, GD would hide it on a T layer
function boats(q, Z, k) {
  const { rect, tri, disk, bar } = Z; solids(q, Z, { rise: 0, draw: (p, y0, y1, zo0, g) => { const zo = zo0 + 400; const y = p.y, z = "B1", a = p.a, b = p.b, H = 20, L = p.cut ? 0 : 34;
      rect(a, y - H - 3, b, y, INK, z, zo, g); rect(a, y - H, b, y - 3, k.boat, z, zo + 1, g); rect(a, y - 7, b, y, k.boatHi, z, zo + 2, g); rect(a, y - 9, b, y - 7, INK, z, zo + 3, g); rect(a, y - H, b, y - H + 5, k.boatDk, z, zo + 2, g);
      for (let x = a + 26; x < b - 20; x += 34) { rect(x - 1.5, y - H, x + 1.5, y - 9, k.boatDk, z, zo + 3, g); }
      for (const [on, x, s] of [[p.a > q.x0 + 1, a, -1], [p.b < q.x1 - 1, b, 1]]) if (on) { const u = x + s * 40; tri(Math.min(x, u), Math.max(x, u), y, -H - 3, INK, z, zo, g, s < 0 ? 1 : 0); tri(Math.min(x, u) + (s < 0 ? 7 : 0), Math.max(x, u) - (s > 0 ? 7 : 0), y - 2, -H + 2, k.boat, z, zo + 1, g, s < 0 ? 1 : 0); }
    },
    lit: (p, zo0, g, x) => { for (let i = 0; i < 5; i++) disk(x - 26 + i * 13, p.y + 3 + 5 * Math.sin(i * 0.8), 16, 9, k.foam, "B1", zo0 + 440, g); } });
}
const PRINT = { sky: ["#dcc99f", "#e3d3ac", "#ead9b4", "#efe3c6"], mount: 0.62, mt: "#5f7fa3", far: ["#7fa3bf", "#4d7ba8"], farHi: ["#a9c4d2", "#7fa3bf"], sea: "#1a417a", lines: [[24, 8, "#3f74ad"], [44, 6, "#8fb6cc"], [66, 9, "#2c5c98"], [92, 6, "#5f93bd"], [118, 8, "#234f8a"]], foam: "#f8f4e8", foamDk: "#a8c3d0", ink: "#0f2344", boat: "#c98d4a", boatHi: "#f3cf8f", boatDk: "#8c5828" };
S.wave = (q, Z) => seaPainter(q, Z, PRINT);
S.wave2 = (q, Z) => seaPainter(q, Z, { sky: ["#d9583a", "#ea7f4c", "#f0a36a", "#f7c78c"], sun: "#fff0cf", mount: 0.24, mt: "#a63d3a", far: ["#a8474f", "#7a2d4a"], farHi: ["#e08a6a", "#b0525a"], sea: "#451a3a", lines: [[24, 8, "#8a3355"], [44, 6, "#d9796a"], [66, 9, "#64254a"], [92, 6, "#a8475f"], [118, 8, "#571f42"]], foam: "#fff0dc", foamDk: "#f0b69a", ink: "#260d24", boat: "#c98d4a", boatHi: "#ffdf9f", boatDk: "#8c5828" });
S.boat = (q, Z) => {
  const { band, ribbon, bar, dab, c } = Z, R = q.R; seaPainter(q, Z, Object.assign({}, PRINT, { sky: ["#8d94a0", "#a5a8a8", "#bdb9ab", "#d3cbb4"], mount: 0.3, mt: "#56708c", far: ["#6f8ba0", "#3b6189"], farHi: ["#9fb4bd", "#6f8ba0"], sea: "#122f5c", lines: [[24, 8, "#2f5f97"], [44, 6, "#7fa6c0"], [66, 9, "#1f4a80"], [92, 6, "#4d80ad"], [118, 8, "#183c6c"]] }));
  // rain, in long ink lines that all fall one way
  const g = drift(q, Z, -150, -210); for (let x = q.x0 + 190; x < q.x1 - 30; x += 58 + R() * 40) for (let k = 0; k < 3; k++) { const y = q.lo + (k + R()) * (q.hi - q.lo) / 3 + 100, l = 40 + R() * 40; bar(x, y, x - l * 0.55, y - l, 1.6, "#5c6675", "B4", 60, g); }
  // the big one: it stands up behind the last two bars and breaks on the hit into the next picture
  const x1 = q.x1 - 20, H = c.group(), f = x => { const u = Math.max(0, (x - (x1 - 560)) / 560); return Z.camY(x1 - 200) - 250 + 420 * (u * u * (1.35 - 0.35 * u)); }; band(() => q.lo - 60, f, x1 - 560, x1, 20, "#1f4a80", "B3", 10, H); [[34, 8, "#7fa6c0"], [58, 9, "#4d80ad"], [88, 7, "#7fa6c0"], [122, 9, "#2f5f97"], [160, 7, "#4d80ad"], [205, 9, "#2f5f97"]].forEach(([o, w, col]) => ribbon(x => f(x) - o * (0.5 + (x - x1 + 560) / 700), x1 - 520, x1, 24, w, col, "B3", 12, H));
  ribbon(x => f(x) + 1, x1 - 540, x1, 20, 22, "#0f2344", "B3", 13, H); ribbon(x => f(x) - 2, x1 - 540, x1, 20, 20, PRINT.foam, "B3", 15, H);
  for (let x = x1 - 470; x < x1; x += 19) { const y = f(x), m = Math.atan((f(x + 6) - f(x - 6)) / 12), nx = -Math.sin(m), ny = Math.cos(m), s = 0.6 + 0.75 * (x - x1 + 520) / 520; for (const [t, n, l, w, a] of [[0, 7, 34, 15, 52], [-9, 15, 26, 11, 68], [8, 3, 22, 12, 34]]) { const X = x + (t * Math.cos(m) + n * nx) * s, Y = y + (t * Math.sin(m) + n * ny) * s, A = m * 57.3 + 180 - a; dab(X, Y, l * s + 5, w * s + 5, A, "#0f2344", "B3", 14, H); dab(X, Y, l * s, w * s, A, PRINT.foam, "B3", 16, H); } }
  Z.mv(-12, H, 0, -330, 0, 0); Z.mv(Z.xB(45), H, 0, 330, 2.75 * Z.P.period, 2);
};

// ---------------------------------------------------------------- the red wedge: a poster in black, cream and rust
S.wedge = (q, Z) => {
  const { rect, bar, disk, poly, c } = Z, R = q.R, W = q.x1 - q.x0; ground(q, Z, "#ecdfc6");
  poly([[q.x0, q.lo - 40], [q.x0, q.lo + 210], [q.x0 + W * 0.45, q.hi + 40], [q.x1, q.hi + 40], [q.x1, q.hi - 260], [q.x0 + W * 0.5, q.lo - 40]], "#e2d1b1", "B5", 2);
  // the disc, and the wedge that drives into it on the hit at the start of this picture
  const cx = q.x0 + 520, cy = Z.camY(cx) + 10; disk(cx, cy, 330, 330, "#2a262c", "B4", 10); disk(cx, cy, 306, 306, "#ecdfc6", "B4", 11); disk(cx, cy, 286, 286, "#2a262c", "B4", 12);
  const w = c.hideAtStart(c.group()); Z.al(Z.xB(q.b0) - 3, w, 1, 0); poly([[cx - 420, cy + 120], [cx - 380, cy - 120], [cx + 70, cy - 14]], "#b4472f", "B4", 20, w); poly([[cx - 330, cy + 66], [cx - 312, cy - 60], [cx - 90, cy - 12]], "#c9674a", "B4", 21, w); Z.mv(-12, w, -300, 60, 0, 0); Z.mv(Z.xB(q.b0) - 2, w, 300, -60, 0.24, 12);
  const sh = c.hideAtStart(c.group()); Z.al(Z.xB(q.b0) - 3, sh, 1, 0); for (const [a, r0, r1] of [[20, 180, 250], [48, 176, 290], [-14, 182, 236], [-40, 178, 262], [78, 180, 240]]) { const t = a / 57.3; bar(cx + r0 * Math.cos(t), cy + r0 * Math.sin(t), cx + r1 * Math.cos(t), cy + r1 * Math.sin(t), 13, a % 4 ? "#2a262c" : "#b4472f", "B4", 9, sh); } Z.mv(-12, sh, -110, -20, 0, 0); Z.mv(Z.xB(q.b0) + 26, sh, 110, 20, 0.4, 12);
  // beams that cross the sheet, sliding along their own line on the bars
  for (let k = 0; k < 7; k++) { const x = q.x0 + 900 + k * 160, y = Z.camY(Math.min(x, q.x1)) + (R() - 0.5) * 220, a = (k % 2 ? 27 : -58) / 57.3, l = 110 + R() * 60; if (x > q.x1 - 170) break; const g = c.group(), ux = Math.cos(a), uy = Math.sin(a); bar(x - ux * l, y - uy * l, x + ux * l, y + uy * l, 10 + (k % 3) * 9, ["#b9a98a", "#2a262c", "#c98a3c", "#8d8272"][k % 4], "B4", 30 + k, g); let s = 1; for (let b = q.b0 + 1; b < q.b1; b += 1) { Z.mv(Z.xB(b), g, ux * 34 * s, uy * 34 * s, 0.3, 13); s = -s; } }
  const d1 = c.group(), dx = q.x1 - 330, dy = Z.camY(dx) + 60; for (const [r, col] of [[150, "#2a262c"], [118, "#ecdfc6"], [96, "#c98a3c"]]) disk(dx, dy, r, r, col, "B4", 40 + 150 - r, d1);
  poster(q, Z, { ink: "#17141a", pale: "#fff6e4", mid: "#8d8272", hot: "#c98a3c", cap: "#fff6e4" });
  redEdge(q, Z, 120, (s, dir, far) => { for (let x = s.a + 20; x < s.b - 30; x += 40) bar(x, s.y + dir * 20, x + 26, s.y + dir * 60, 11, RED, "B1", 104); });
};
// tall blocks of a poster: ink, a pale cap, stripes on the slant
function poster(q, Z, k) {
  const { rect, bar } = Z; let n = 0; const SM = [hop(q, Z, 14, 0, 1, 0), hop(q, Z, 14, 0, 1, 0.5)], M = [hop(q, Z, 26, 0, 1, 0), hop(q, Z, 26, 0, 1, 0.5), hop(q, Z, 0, 24, 2, 0), hop(q, Z, 9, 0, 1, 0)], and = (g, m) => [g, m].filter(v => v != null);
  solids(q, Z, { rise: 100, draw: (p, y0, y1, zo, g) => { const d = p.dir, y = p.y, z = "T1", far = d > 0 ? y - y0 : y1 - y, r = (a, b, u, v, col, m, gg = g) => rect(a, Math.min(y - d * u, y - d * v), b, Math.max(y - d * u, y - d * v), col, z, zo + m, gg), i = n++, w = p.b - p.a;
      r(p.a - 3, p.b + 3, 0, far, k.pale, 0); r(p.a, p.b, 0, far, k.ink, 1); r(p.a, p.b, 0, 15, k.ink, 2); r(p.a, p.b, 0, 11, k.cap, 3); r(p.a, p.b, 15, 19, k.hot, 3);
      if (w > 70) { const a = p.a + 14, b = p.b - 14; if (i % 3 === 0) for (let u = 40; u < Math.min(far, 340); u += 34) r(a, a + (b - 26 - a) * (1 - ((u - 40) / 340) * 0.8), u, u + 14, i % 2 ? k.mid : k.hot, 4, and(g, M[((u - 40) / 34) % 2])); else if (i % 3 === 1) { r(a, b, 36, Math.min(far, 330), k.mid, 4); for (let x = a + 10; x < b - 34; x += 30) bar(x, y - d * 44, x + 30, y - d * 150, 9, k.ink, z, zo + 5, and(g, M[3])); r(a, b, 160, 196, k.pale, 5); for (let x = a + 8; x < b - 34; x += 52) r(x, x + 18, 170, 186, k.hot, 6, and(g, M[0])); } else { r(a, a + 14, 34, Math.min(far, 330), k.pale, 4); r(a + 24, b, 34, 64, k.hot, 4); r(a + 24, b, 78, Math.min(far, 330), k.mid, 4); r(a + 36, b - 12, 90, Math.min(far, 330), k.ink, 5); r(a + 30, Math.min(b - 34, a + 58), 41, 57, k.ink, 5, and(g, M[1])); if (b - a > 90) for (let u = 104; u < Math.min(far, 330) - 30; u += 34) r(a + 46, b - 48, u, u + 8, k.mid, 6, and(g, M[(u / 34 | 0) % 2])); } }
      else if (w > 36) for (let u = 34, m = 0; u < Math.min(far, 330) - 24; u += 34, m++) { r(p.a + 10, p.b - 10, u, u + 24, k.mid, 4); r(p.a + 13, p.a + 13 + (w - 26) * 0.4, u + 4, u + 20, k.hot, 5, and(g, SM[m % 2])); } },
    lit: (p, zo, g) => rect(p.a, p.dir > 0 ? p.y - 19 : p.y, p.b, p.dir > 0 ? p.y : p.y + 19, k.hot, "T1", zo, g) });
}
// ---------------------------------------------------------------- planes on black
function blackPainter(q, Z, k) {
  const { rect, bar, disk, c } = Z, R = q.R; ground(q, Z, "#141318");
  // big planes hang in the dark and turn, each round its own middle, slowly and all the way through
  for (let x = q.x0 + 150, i = 0; x < q.x1 - 130; x += 165 + R() * 50, i++) { const y = Z.camY(x) + (i % 2 ? 70 : -60) + (R() - 0.5) * 60, g = c.group(), a = R() * 180, l = 74 + R() * 50, w = 26 + R() * 44, col = k.planes[i % k.planes.length], ux = Math.cos(a / 57.3), uy = Math.sin(a / 57.3); bar(x - ux * l, y - uy * l, x + ux * l, y + uy * l, w, col, "B4", 10, g); bar(x - ux * l * 0.7 - uy * w, y - uy * l * 0.7 + ux * w, x + ux * l * 0.5 - uy * w, y + uy * l * 0.5 + ux * w, 7, k.planes[(i + 1) % k.planes.length], "B4", 11, g);
    if (i % 2) disk(x + ux * l * 0.2 + uy * (w + 20), y + uy * l * 0.2 - ux * (w + 20), 34, 34, k.planes[(i + 2) % k.planes.length], "B4", 12, g); const t = c.tAt(x); Z.trg.push(require("./scenekit.js").rotate(Z.sec(x, -1.3), g, i % 2 ? 80 : -80, 2.6)); }
  poster(q, Z, k);
  // every leap leaves its line behind
  const E = Z.P.events; for (const e of E) { const s = Z.P.path[e.tick]; if (e.type !== "press" || s.x < q.x0 || s.x > q.x1 || s.mode !== "spider") continue; const s2 = Z.P.path[Math.min(Z.P.path.length - 1, e.tick + 6)], l = c.hideAtStart(c.group()), a = Math.min(s.y, s2.y) - 10, b = Math.max(s.y, s2.y) + 10; rect(s.x - 5, a, s.x + 9, b, k.flash, "T2", 40, l); rect(s.x - 34, a, s.x - 30, b, k.flash, "T2", 40, l); rect(s.x - 56, a + 12, s.x - 54, b - 12, k.flash, "T2", 40, l); Z.al(Z.sec(s.x, 0.012), l, 0.9, 0); Z.al(Z.sec(s.x, 0.05), l, 0, 0.35); }
  redEdge(q, Z, 120, (s, dir, far) => { for (let x = s.a + 24; x < s.b - 30; x += 38) bar(x, s.y + dir * 24, x + 34, s.y + dir * 150, 3, "#b0182b", "B1", 104); }, [RED, "#1b0a12"]);
}
S.black = (q, Z) => blackPainter(q, Z, { ink: "#2b2934", pale: "#0b0a0f", mid: "#625e76", hot: "#d9a441", cap: "#fff6e4", planes: ["#5d576c", "#a5823f", "#3f3c50", "#837d92"], flash: "#fff6e4" });
S.black2 = (q, Z) => blackPainter(q, Z, { ink: "#20343c", pale: "#081014", mid: "#35707a", hot: "#ff9f43", cap: "#7ff0e6", planes: ["#24505a", "#6b3f6e", "#2f3f66", "#3c7a80"], flash: "#7ff0e6" });

// ---------------------------------------------------------------- the starry night: everything in strokes
S.night = (q, Z) => {
  const { dab, disk, band, ribbon, rect, tri, E, c, end } = Z, R = q.R; ground(q, Z, "#152a66"); const blue = ["#1d3f8c", "#2a56a8", "#3f78c8", "#5f9ad8", "#24489a", "#8fc0e0"], pick = a => a[Math.floor(R() * a.length)], f1 = x => clamp(0, end.x, x);
  // the wheels of the sky: x, height over the camera, size
  const W = [[330, 60, 120, 1], [760, -60, 74, -1], [1080, 80, 132, 1], [1490, -40, 90, -1], [1800, 90, 82, 1]].map(([x, y, r, s]) => ({ x: q.x0 + x, y: Z.camY(q.x0 + x) + y, r, s }));
  // the wind between them, in rows of long strokes
  for (let row = 0; row < 15; row++) for (let x = q.x0 + 30 + (row % 2) * 34; x < q.x1 - 30; x += 66) { const y = q.lo + (row + 0.5) * (q.hi - q.lo) / 15 + 20 * Math.sin(x / 120 + row * 0.5); if (W.some(w => Math.hypot(w.x - x, w.y - y) < w.r + 14)) continue; const a = Math.atan(20 / 120 * Math.cos(x / 120 + row * 0.5)) * 57.3; dab(x + R() * 12, y + R() * 8, 62 + R() * 22, 11 + R() * 6, a, pick(blue.slice(0, 5)), "B5", 5 + (row % 3)); }
  W.forEach((w, i) => { const g = c.group(), core = i % 2 ? "#fff3b0" : "#ffdf6a"; disk(w.x, w.y, w.r * 2.05, w.r * 2.05, "#1a3478", "B4", 5); for (let r = w.r; r > 16; r -= 13) { const n = Math.max(6, Math.round(6.28 * r / 31)), o = R() * 6; for (let k = 0; k < n; k++) { const t = o + k * 6.283 / n, near = r < w.r * 0.42; dab(w.x + r * Math.cos(t), w.y + r * Math.sin(t), 33, 9.5, t * 57.3 + 90 + w.s * 9, near ? pick(["#ffdf6a", "#f2b63c", "#fff3b0"]) : pick(blue), "B4", 10 + (k % 2), g); } } disk(w.x, w.y, 38, 38, "#f2b63c", "B4", 14, g); disk(w.x, w.y, 27, 27, core, "B4", 15, g);
    Z.trg.push(require("./scenekit.js").rotate(Z.sec(w.x, -1.5), g, w.s * 150, 3.4)); });
  const roll = [0, 1, 2].map(i => sway(q, Z, i === 1 ? -30 : 30, i ? 6 : -6, 1, i / 3));
  // hills with a village below, clouds that roll above: the edges of his way
  for (const dir of [-1, 1]) { const f = x => (dir < 0 ? E.lo : E.hi)(f1(x)), farY = dir < 0 ? q.lo - 60 : q.hi + 60, cols = dir < 0 ? ["#1b4a4a", "#2f6b52", "#123338", "#4d8a5a"] : ["#c5d8e8", "#7ea8d6", "#4a78bc", "#9fc3e2"], body = dir < 0 ? "#0e2230" : "#31589f"; if (dir < 0) band(() => farY, f, q.x0, q.x1, 26, body, "B1", 100); else band(f, () => farY, q.x0, q.x1, 26, body, "B1", 100);
    for (let k = 0; k < 10; k++) for (let x = q.x0 + 42 + (k % 2) * 21; x < q.x1 - 46; x += 43) { const y = f(x) + dir * (20 + k * 21 + 5 * Math.sin(x / 40 + k)); if (y < q.lo - 10 || y > q.hi + 10) continue; const m = Math.atan((f(x + 10) - f(x - 10)) / 20) * 57.3; dab(x, y, 47, 12, m, k > 3 ? cols[k % 3 ? 2 : 1] : pick(cols), "B1", 104 + (k % 2), roll[k % 3]); }
    ribbon(x => f(x) + dir * 2, q.x0, q.x1, 20, 12, "#0a1626", "B1", 119); ribbon(x => f(x) + dir * 3.5, q.x0, q.x1, 20, 8, dir < 0 ? "#d9e07a" : "#f3f7ff", "B1", 120); }
  for (let x = q.x0 + 130, i = 0; x < q.x1 - 120; x += 96 + R() * 80, i++) { const y = E.lo(f1(x)) - 74 - R() * 14, w = 30 + R() * 12, h = 26 + R() * 10; rect(x - w / 2, y - 20, x + w / 2, y + h * 0.4, "#24506a", "B1", 130); tri(x - w / 2 - 5, x + w / 2 + 5, y + h * 0.4, h * 0.6, "#163246", "B1", 131); if (i % 4 === 1) tri(x - 6, x + 6, y + h * 0.4, h * 1.5, "#163246", "B1", 131); const g = c.hideAtStart(c.group()); rect(x - 8, y - 6, x - 1, y + 4, "#ffdf6a", "B1", 132, g); rect(x + 3, y - 6, x + 10, y + 4, "#ffdf6a", "B1", 132, g); Z.al(Z.sec(x, -0.75), g, 1, 0.1); }
};

// ---------------------------------------------------------------- sunrise over a harbour
S.sunrise = (q, Z) => {
  const { dab, disk, band, ribbon, rect, bar, E, c, end } = Z, R = q.R, W = q.x1 - q.x0, f1 = x => clamp(0, end.x, x), cy = (q.lo + q.hi) / 2; ground(q, Z, "#8fa9b4");
  const rows = 17, tone = i => { const u = i / (rows - 1); return u < 0.42 ? Z.mix("#4c7686", "#7f9da6", u / 0.42) : u < 0.62 ? Z.mix("#8fa9b4", "#e8a878", (u - 0.42) / 0.2) : Z.mix("#e8a878", "#7d93b0", (u - 0.62) / 0.38); };
  for (let i = 0; i < rows; i++) { const y = q.lo + (i + 0.5) * (q.hi - q.lo) / rows, col = tone(i); rect(q.x0, y - (q.hi - q.lo) / rows / 2 - 1, q.x1, y + (q.hi - q.lo) / rows / 2 + 1, col, "B5", 1); for (let x = q.x0 + 45 + R() * 40; x < q.x1 - 45; x += 80 + R() * 50) dab(x, y + (R() - 0.5) * 22, 74 + R() * 30, 9 + R() * 7, (R() - 0.5) * 8, Z.mix(col, R() < 0.5 ? "#ffffff" : "#34505f", 0.13 + R() * 0.1), "B5", 3); }
  // ships at rest in the haze, and two rowing boats close by
  const hz = q.lo + 0.42 * (q.hi - q.lo), h1 = drift(q, Z, 60, 0); for (let x = q.x0 + 130, i = 0; x < q.x1 - 200; x += 170 + R() * 110, i++) { const s = 0.8 + R() * 0.5, col = Z.mix("#6d8f9b", "#527380", R()), n = 2 + i % 2; dab(x, hz, 150 * s, 20 * s, 0, col, "B4", 10, h1); rect(x - 50 * s, hz, x + 56 * s, hz + 12 * s, col, "B4", 10, h1); for (let m = 0; m < n; m++) { const mx = x + (m - (n - 1) / 2) * 38 * s, mh = (105 + R() * 45 - Math.abs(m - (n - 1) / 2) * 24) * s; bar(mx, hz, mx + 2, hz + mh, 4 * s, col, "B4", 10, h1); for (const [u, l] of [[0.45, 17], [0.66, 13], [0.84, 8]]) bar(mx - l * s, hz + mh * u - 1.5, mx + l * s, hz + mh * u + 1.5, 2.6 * s, col, "B4", 10, h1); bar(mx, hz + mh * 0.95, mx + 30 * s, hz + 8, 1.4, col, "B4", 10, h1); } for (let k = 0; k < 3; k++) dab(x + (k % 2 ? 8 : -6), hz - 13 - k * 11, (110 - k * 28) * s, 5, 0, col, "B4", 11, h1); }
  for (const u of [0.3, 0.72]) { const x = q.x0 + W * u, y = hz - 74, g = sway(q, Z, 26, 0, 4), g2 = sway(q, Z, 0, 5, 1), G2 = [g, g2]; dab(x, y, 92, 15, 0, "#1c3640", "B4", 40, G2); rect(x - 34, y, x + 34, y + 7, "#1c3640", "B4", 40, G2); bar(x + 8, y + 4, x + 5, y + 34, 8, "#1c3640", "B4", 40, G2); disk(x + 5, y + 38, 10, 11, "#1c3640", "B4", 40, G2); bar(x + 12, y + 26, x + 46, y - 12, 2.6, "#1c3640", "B4", 40, G2); dab(x - 2, y - 13, 76, 5, 0, "#2b4d58", "B4", 39, g); dab(x + 5, y - 23, 48, 4, 0, "#2b4d58", "B4", 39, g); }
  const roll = [0, 1, 2].map(i => sway(q, Z, i === 1 ? -22 : 22, 0, 1.5, i / 2));
  // the sun: it rises through the whole picture, and its light lies on the water in strokes
  const sx = q.x0 + W * 0.5, sg = drift(q, Z, W * 0.34, 74), sy = hz + 58; for (let k = -5; k <= 5; k++) for (const [r, col, o] of [[80, "#ffb27a", 0.4], [55, "#ff9f5c", 0.55]]) { const l = 2 * Math.sqrt(Math.max(0, r * r - (k * 14) ** 2)); if (l > 30) disk(sx - W * 0.17 + (k % 2 ? 7 : -7), sy + k * 14, l, 11, col, "B4", 20, sg, 0, { opacity: o }); } disk(sx - W * 0.17, sy, 68, 68, "#ff7a2c", "B4", 21, sg); disk(sx - W * 0.17 - 5, sy + 6, 50, 50, "#ff9a4c", "B4", 22, sg);
  const rg = drift(q, Z, W * 0.34, 0); for (let k = 0; k < 9; k++) { const g = sway(q, Z, k % 2 ? 16 : -16, 0, 1, k * 0.11); dab(sx - W * 0.17 + (k % 2 ? 6 : -6), hz - 22 - k * 17, 74 - k * 4 + R() * 14, 9, 0, k % 3 ? "#ff9a4c" : "#ffcf9a", "B4", 25, [rg, g]); }
  for (const dir of [-1, 1]) { const f = x => (dir < 0 ? E.lo : E.hi)(f1(x)), farY = dir < 0 ? q.lo - 60 : q.hi + 60, body = dir < 0 ? "#1e4450" : "#4c5f86", cols = dir < 0 ? ["#2f6470", "#3f7c86", "#16353f", "#ff9a4c"] : ["#6f82a8", "#e3a68c", "#5a6d96", "#8b96b8"]; if (dir < 0) band(() => farY, f, q.x0, q.x1, 26, body, "B1", 100); else band(f, () => farY, q.x0, q.x1, 26, body, "B1", 100);
    for (let k = 0; k < 10; k++) for (let x = q.x0 + 50 + (k % 2) * 27; x < q.x1 - 52; x += 54) { const y = f(x) + dir * (21 + k * 22 + 4 * Math.sin(x / 33 + k)); if (y < q.lo - 10 || y > q.hi + 10) continue; const m = Math.atan((f(x + 10) - f(x - 10)) / 20) * 57.3; dab(x, y, 58, 11, m, cols[R() < 0.1 ? 3 : Math.floor(R() * 3)], "B1", 104 + (k % 2), roll[k % 3]); }
    ribbon(x => f(x) + dir * 2, q.x0, q.x1, 20, 12, "#142c36", "B1", 119); ribbon(x => f(x) + dir * 3.5, q.x0, q.x1, 20, 8, dir < 0 ? "#ffd9a8" : "#fff1e2", "B1", 120); }
};

// ---------------------------------------------------------------- the last picture: blank, until he runs through it
// the last thing on the wall: his own run, framed; its lamp goes on with the last hit
function portrait(q, Z) {
  const { rect, dab, bar, disk, poly, c, end } = Z, x = end.x - 58, y = Z.camY(end.x - 150) + 66, z = "B4", w = 158, h = 92, g = c.group(), hues = ["#ff5fa2", "#ff9f43", "#ffd21f", "#38c6c0", "#3f86ff", "#8d5bff"];
  rect(x - w - 6, y - h - 12, x + w + 14, y + h - 4, "#0d1a1c", z, 90); rect(x - w, y - h, x + w, y + h, GOLDDK, z, 100); rect(x - w + 4, y - h + 4, x + w - 4, y + h - 4, GOLD, z, 101); rect(x - w + 14, y - h + 14, x + w - 14, y + h - 14, GOLDHI, z, 102); rect(x - w + 18, y - h + 18, x + w - 18, y + h - 18, "#f7f3ea", z, 103);
  // six bands of paint in one leap, and the cube on top of them
  const f = u => y - 52 + 96 * (1 - ((u - 46) / 185) ** 2), wd = 8, inside = v => Math.max(y - h + 19, v);
  hues.forEach((col, i) => Z.band(X => inside(f(X - x) - (i + 1) * wd), X => inside(f(X - x) - i * wd), x - 139, x + 46, 7, col, z, 110 + i));
  const cx = x + 56, cy = f(46) - 24; for (const [s, col, o] of [[62, "#14121a", 0], [52, "#7dff00", 1], [30, "#14121a", 2], [19, "#00ffff", 3]]) out4(Z, cx, cy, s, col, z, 120 + o);
  rect(x - 86, y - h - 46, x + 86, y - h - 14, "#0d1a1c", z, 90); rect(x - 88, y - h - 42, x + 88, y - h - 10, GOLDDK, z, 100); rect(x - 85, y - h - 39, x + 85, y - h - 13, GOLD, z, 101); rect(x - 82, y - h - 36, x + 82, y - h - 16, "#2a1c10", z, 102);
  Z.out.push(...require("./glyphs.js").text(x, y - h - 26, "MADE BY EVGIZ0R", { h: 11, style: "clean", ch: Z.C(GOLDHI), layer: z, z: 104 }));
  const sh = c.group(); rect(x - w, y - h - 48, x + w, y + h + 2, "#0b1517", z, 200, sh, { opacity: 0.72 }); const on = c.hideAtStart(c.group()), m = Z.out.length; poly([[x - 16, y + 150], [x + 16, y + 150], [x + 196, y - 150], [x - 196, y - 150]], "#ffe9b0", z, 95, on); for (const o of Z.out.slice(m)) o.props[21] = String(Z.C("#fff0c4", { opacity: 0.16 }));
  rect(x - 2, y + 150, x + 2, y + 260, "#0c191b", z, 210); rect(x - 20, y + 142, x + 20, y + 156, GOLDDK, z, 211); rect(x - 15, y + 137, x + 15, y + 143, "#fff3cf", z, 212, on); const xt = Z.xB(96.5); Z.al(xt, sh, 0, 0.12); Z.al(xt, on, 1, 0.08);
}
const out4 = (Z, x, y, s, col, z, zo) => Z.bar(x - s / 2 * 0.94, y - s / 2 * 0.34, x + s / 2 * 0.94, y + s / 2 * 0.34, s, col, z, zo);
S.last = (q, Z) => {
  const { rect, dab, bar, disk, c, end } = Z, R = q.R; ground(q, Z, "#f7f3ea"); for (let x = q.x0 + 20; x < q.x1; x += 38) rect(x, q.lo - 40, x + 1.6, q.hi + 40, "#eae4d6", "B5", 1); for (let y = q.lo; y < q.hi; y += 38) rect(q.x0, y, q.x1, y + 1.6, "#eae4d6", "B5", 1);
  const hues = ["#ff5fa2", "#ff9f43", "#ffd21f", "#38c6c0", "#3f86ff", "#8d5bff"];
  // broad strokes of a flat brush, one a half beat, pulled out from where he is
  let k = 0; for (let b = q.b0; b < q.b1; b += 0.5, k++) { const x = c.xAt(Z.tB(b)), y = Z.camY(clamp(0, end.x, x + 120)) + [70, -40, 110, 10, -90, 50][k % 6], x0 = Math.max(q.x0 + 60, x + 70 + (k % 3) * 40), col = hues[k % 6], a = (k % 2 ? 9 : -13) / 57.3, L = 210, n = 7, ux = Math.cos(a), uy = Math.sin(a), at = (u, v) => [x0 + u * ux - v * uy, y + u * uy + v * ux]; if (x0 + L * ux > q.x1 - 20) break;
    for (let j = 0; j < n; j++) { const g = c.hideAtStart(c.group()), u0 = j * L / n - 1, u1 = (j + 1) * L / n + 1; for (let m = 0; m < 6; m++) { const v = -25 + m * 10, ragA = j ? 0 : 10 * R(), ragB = j < n - 1 ? 0 : -26 * R(), p0 = at(u0 + ragA, v), p1 = at(u1 + ragB, v); bar(p0[0], p0[1], p1[0], p1[1], 10.6, [col, Z.mix(col, "#ffffff", 0.16), col, Z.mix(col, "#000000", 0.1), Z.mix(col, "#ffffff", 0.28), col][m], "B4", 10 + k, g); } Z.al(c.xAt(Z.tB(b) + j * 0.03), g, 1, 0.03); } }
  // the ground is a pencil drawing; where he comes down it is painted
  let n = 0; solids(q, Z, { rise: 90, keep: 1, draw: (p, y0, y1, zo, g) => { const z = "T1", y = p.y; rect(p.a - 1, y0, p.b + 1, y, "#2b2833", z, zo, g); rect(p.a + 3, y0, p.b - 3, y - 4, "#fffdf6", z, zo + 1, g); for (let x = p.a + 16; x < p.b - 8; x += 19) bar(x, y - 22, x - 9, Math.max(y0, y - 62 - 20 * ((x / 19 | 0) % 3)), 1.8, "#8a8595", z, zo + 2, g); rect(p.a + 3, y - 15, p.b - 3, y - 13, "#2b2833", z, zo + 2, g); },
    lit: (p, zo, g) => { const col = hues[(n++ * 2 + 3) % 6]; for (let u = 0, j = 0; u < 200; u += 34, j++) rect(p.a + 3, p.y - 15 - u - 30, p.b - 3, p.y - 15 - u + 5, Z.mix(col, j % 2 ? "#ffffff" : "#000000", 0.05 + 0.05 * j), "T1", zo + 1, g); rect(p.a + 3, p.y - 13, p.b - 3, p.y - 4, Z.mix(col, "#ffffff", 0.45), "T1", zo + 2, g); } });
  redEdge(q, Z, 120, (s, dir, far) => { for (let x = s.a + 14; x < s.b - 24; x += 21) bar(x, s.y + dir * (12 + (x % 9)), x + 22, s.y + dir * (118 + 30 * ((x / 21 | 0) % 3)), 6, RED, "B1", 104); }, [RED, "#f7d9d2"]);
};
module.exports = { S, PAL };
