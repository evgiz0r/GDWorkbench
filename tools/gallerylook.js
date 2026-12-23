// The look of "Canvas Run" (tools/gallery.js): require("./gallerylook.js").dress(L) -> { objects, header }: the hidden play of the level with
// every painting drawn round it. The rules it is built on:
//   - a painting is a place: its sky, its structures, its edges and what moves in it are all in one painter's hand (S.<scene>), and the
//     frame between two paintings hides the gate. The next painting is seen, as it is, before he jumps into it.
//   - RED with a pale rim = kills, in every painting; no painter uses a bright red for anything else.
//   - what he stands on is the brightest or darkest solid thing in the picture, with an outline and a cap; it comes into place before he
//     needs it (never under him) and answers when he lands.
//   - no growth pulses, no screen frame, no scattered dots: what moves goes along the lines of the picture.
// Shapes: 211 square, 693 right triangle, 1764 still disc, 1293 gradient; none wider than 150 (GD hides a piece by its centre). Big discs are
// built from squares and nothing fades at the screen's sides (gdedge.js).
"use strict";
const FX = require("./effects.js"), K = require("./scenekit.js"), SG = require("./signature.js"), T2 = require("./svg2gd.js"), EDGE = require("./gdedge.js"), { GD } = require("./io.js");
const TPS = 240, MAXW = 140, B = 30;
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const rng = s => { let a = s >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const mix = (a, b, k) => { a = hex(a); b = hex(b); return "#" + a.map((v, i) => Math.round(v + (b[i] - v) * k).toString(16).padStart(2, "0")).join(""); };
const RED = "#e8232f", REDDK = "#8d1020", RIM = "#fff1dc", INK = "#14121a", GOLD = "#c9973a", GOLDHI = "#ffe09a", GOLDDK = "#6d4517";
// the camera: zoom of each painting, and how far in front of him it looks
const ZOOM = { hall: 0.95, blocks: 0.86, boogie: 0.88, wave: 0.8, boat: 0.82, wedge: 0.88, black: 0.86, night: 0.82, sunrise: 0.84, blocks2: 0.88, black2: 0.88, wave2: 0.86, last: 0.9, out: 0.92 }, AHEAD = 84, CAM0 = 0.85, STEP = 0.5;

function dress(L) {
  const { P, E, end } = L, G = require("./gallery.js"), c = FX.context({ path: P.path, grid: { t0: G.T0, period: G.PERIOD }, ch0: 60, group0: 7001, share: true });
  const out = [], xB = b => c.xAt(P.beatT(b)), tB = b => P.beatT(b), X0 = -420, XE = end.x + 460;
  // ---- shapes
  const C = (h, o) => c.channel(hex(h).map(v => Math.min(255, Math.round(v / 5) * 5)), o), gl = g => g == null ? undefined : [].concat(g);
  const add = (...q) => { for (const a of q) Array.isArray(a) ? out.push(...a) : out.push(a); };
  const rect = (x0, y0, x1, y1, col, z, zo, g, o) => { if (x1 - x0 < 0.2 || y1 - y0 < 0.2) return; const nx = Math.ceil((x1 - x0) / MAXW), ny = Math.ceil((y1 - y0) / MAXW), w = (x1 - x0) / nx, h = (y1 - y0) / ny, ch = C(col, o), lap = o && (o.opacity < 1 || o.flat) ? 0 : 0.8;   // a see-through sheet: its tiles only touch, an overlap shows as a grid (GD, 2026-12-23)
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) out.push(K.obj(211, x0 + (i + 0.5) * w, y0 + (j + 0.5) * h, { ch, z, zo, sx: (w + (nx > 1 ? lap : 0)) / 30, sy: (h + (ny > 1 ? lap : 0)) / 30, groups: gl(g) })); };
  const disk = (x, y, w, h, col, z, zo, g, rot, o) => { if (!rot && !o && EDGE.blocky(w, h)) { const r = EDGE.round(w, h); for (const q of r.fill) rect(x + q[0], y + q[1], x + q[2], y + q[3], col, z, zo, g); for (const q of r.bars) bar(x + q[0], y + q[1], x + q[2], y + q[3], q[4], col, z, zo, g); return; } out.push(K.obj(1764, x, y, { ch: C(col, o), z, zo, sx: w / 8, sy: h / 8, rot, groups: gl(g) })); };
  const bar = (xa, ya, xb, yb, w, col, z, zo, g, o) => { const l = Math.hypot(xb - xa, yb - ya), n = Math.ceil(l / MAXW), a = -Math.atan2(yb - ya, xb - xa) * 57.2958; for (let i = 0; i < n; i++) { const k = (i + 0.5) / n; out.push(K.obj(211, xa + (xb - xa) * k, ya + (yb - ya) * k, { ch: C(col, o), z, zo, sx: (l / n + (n > 1 ? 0.8 : 0)) / 30, sy: w / 30, rot: a, groups: gl(g) })); } };
  const grad = (x0, x1, y, h, col, z, zo, g, op = 1) => { const n = Math.ceil((x1 - x0) / MAXW), w = (x1 - x0) / n; for (let i = 0; i < n; i++) out.push(K.obj(1293, x0 + (i + 0.5) * w, y + h / 2, { ch: C(col, { opacity: op }), z, zo, sx: (w + 0.4) / 15, sy: Math.abs(h) / 30, flipY: h < 0, groups: gl(g) })); };
  const tri = (xa, xb, y, h, col, z, zo, g, lean = 0.5) => { const m = xa + (xb - xa) * lean, H = Math.abs(h); if (m - xa > 0.5) out.push(K.obj(693, (xa + m) / 2 + 0.15, y + h / 2, { ch: C(col), z, zo, sx: (m - xa + 0.3) / 30, sy: H / 30, flipY: h < 0, groups: gl(g) })); if (xb - m > 0.5) out.push(K.obj(693, (m + xb) / 2 - 0.15, y + h / 2, { ch: C(col), z, zo, sx: (xb - m + 0.3) / 30, sy: H / 30, flipX: true, flipY: h < 0, groups: gl(g) })); };
  // a lamp's cone of light: a shaft and its two sides, no diagonal seams across it
  const cone = (x, yT, wT, yB, wB, z, zo, g) => { const m = out.length; rect(x - wT, yB, x + wT, yT, "#ffe9b0", z, zo, g, { opacity: 0.16 }); tri(x - wB, x - wT, yB, yT - yB, "#ffe9b0", z, zo, g, 1); tri(x + wT, x + wB, yB, yT - yB, "#ffe9b0", z, zo, g, 0); for (const o of out.slice(m)) o.props[21] = String(C("#fff0c4", { opacity: 0.16 })); };
  const poly = (pts, col, z, zo, g) => { for (const t of T2.triangulate(pts)) for (const r of rights(t)) out.push(K.obj(693, r.x, r.y, { ch: C(col), z, zo, sx: r.w / 30, sy: r.h / 30, rot: r.rot, flipX: r.fx, groups: gl(g) })); };
  // any triangle -> two right triangles standing on its longest side
  const rights = ([A, Bp, D]) => { const L2 = (p, q) => Math.hypot(q[0] - p[0], q[1] - p[1]); let a = A, b = Bp, d = D; const ab = L2(a, b), bd = L2(b, d), da = L2(d, a); if (bd >= ab && bd >= da) [a, b, d] = [b, d, a]; else if (da >= ab && da >= bd) [a, b, d] = [d, a, b];
    if ((b[0] - a[0]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[0] - a[0]) < 0) [a, b] = [b, a]; const l = L2(a, b); if (l < 0.5) return []; const ux = (b[0] - a[0]) / l, uy = (b[1] - a[1]) / l, s = (d[0] - a[0]) * ux + (d[1] - a[1]) * uy, h = -(d[0] - a[0]) * uy + (d[1] - a[1]) * ux; if (h < 0.3) return [];
    const rot = -Math.atan2(uy, ux) * 57.2958, at = (u, v) => [a[0] + ux * u - uy * v, a[1] + uy * u + ux * v], r = []; if (s > 0.4) { const [x, y] = at(s / 2, h / 2); r.push({ x, y, w: s + 0.4, h: h + 0.4, rot, fx: false }); } if (l - s > 0.4) { const [x, y] = at((s + l) / 2, h / 2); r.push({ x, y, w: l - s + 0.4, h: h + 0.4, rot, fx: true }); } return r; };
  // between two lines f (lower) and g (upper) over x0..x1
  const band = (f, h, x0, x1, step, col, z, zo, g) => { const n = Math.max(1, Math.ceil((x1 - x0) / step)), w = (x1 - x0) / n, ch = C(col), t = (x, y0, y1, fx, fy) => { if (y1 - y0 > 0.4) out.push(K.obj(693, x, (y0 + y1) / 2, { ch, z, zo, sx: (w + 0.5) / 30, sy: (y1 - y0 + 0.5) / 30, flipX: fx, flipY: fy, groups: gl(g) })); };
    for (let i = 0; i < n; i++) { const a = x0 + i * w, b = a + w, fa = f(a), fb = f(b), ha = h(a), hb = h(b), lo = Math.max(fa, fb), hi = Math.min(ha, hb), x = a + w / 2; if (hi <= lo) { continue; } for (let y = lo; y < hi - 0.01; y += MAXW) { const y1 = Math.min(hi, y + MAXW); out.push(K.obj(211, x, (y + y1) / 2, { ch, z, zo, sx: (w + 0.6) / 30, sy: (y1 - y + 0.6) / 30, groups: gl(g) })); }
      t(x, Math.min(fa, fb), lo, fa < fb, true); t(x, hi, Math.max(ha, hb), ha > hb, false); } };
  // a line of even width along f, in pieces
  const ribbon = (f, x0, x1, step, w, col, z, zo, g, o) => { const n = Math.max(1, Math.ceil((x1 - x0) / step)), d = (x1 - x0) / n; for (let i = 0; i < n; i++) { const a = x0 + i * d, b = a + d, ya = f(a), yb = f(b), l = Math.hypot(d, yb - ya); out.push(K.obj(211, (a + b) / 2, (ya + yb) / 2, { ch: C(col, o), z, zo, sx: (l + w * 0.35) / 30, sy: w / 30, rot: -Math.atan2(yb - ya, d) * 57.2958, groups: gl(g) })); } };
  // one brush stroke: a long ellipse (a) or a bar with round ends
  const dab = (x, y, len, w, ang, col, z, zo, g) => disk(x, y, len, w, col, z, zo, g, -ang);

  // ---- triggers
  const trg = [], mv = (x, g, dx, dy, d, e) => trg.push(K.move(x, g, dx, dy, d, e)), al = (x, g, v, d) => trg.push(K.alpha(x, g, v, d)), sec = (x, s) => c.xAt(c.tAt(x) + s);
  // a group stored (dx, dy) away from its place, that comes home by `lead` seconds before x
  const comes = (x, dx, dy, o = {}) => { const g = c.group(); mv(-14, g, dx, dy, 0, 0); mv(Math.max(-8, sec(x, -(o.lead ?? 1.2))), g, -dx, -dy, o.dur ?? 0.45, o.ease ?? 12); return g; };

  // ---- the camera line (also what each painter needs to know: how high the view is at x)
  const midAt = x => { const l = E.lo(x), h = E.hi(x), p = P.path[Math.min(P.path.length - 1, Math.round(c.tAt(x) * TPS))].y; return (l + h) / 2 * 0.62 + p * 0.38; };
  const smooth = (x, r) => { let s = 0, w = 0; for (let k = -6; k <= 6; k++) { const u = 0.5 + 0.5 * Math.cos(Math.PI * k / 7), q = Math.max(0, Math.min(end.x, x + k * r / 6)); s += u * midAt(q); w += u; } return s / w; };
  const camY = x => smooth(x + 40, 230), scenes = [...G.SCENES.map(q => ({ ...q })), { name: "out", b0: 96, b1: 99 }], gates = P.gates.filter(q => !/^(up|down)$/.test(q.kind));
  scenes.forEach((q, i) => { const g = q.name === "out" ? { x: xB(96) - 30, y: P.path[Math.round(tB(96) * TPS)].y + 26, open: 1 } : gates.find(a => a.b === q.b0); q.gate = g; q.x0 = i ? g.x : X0; q.i = i; }); scenes.forEach((q, i) => { q.x1 = i + 1 < scenes.length ? scenes[i + 1].x0 : XE; let a = 1e9, b = -1e9; for (let x = Math.max(0, q.x0 - 200); x < Math.min(end.x, q.x1 + 200); x += 40) { const y = camY(x); a = Math.min(a, y); b = Math.max(b, y); } q.lo = a - 250; q.hi = b + 250; q.R = rng(100 + i * 7); });
  // the solids of a painting: each cut at the frames
  const padsOf = q => P.pads.map((p, i) => ({ ...p, i, a: Math.max(p.x0, q.x0), b: Math.min(p.x1, q.x1), cut: p.x0 < q.x0 || p.x1 > q.x1 })).filter(p => p.b - p.a > 4 && p.b > q.x0 && p.a < q.x1);
  // the edge as steps `w` wide (hard-edged painters): never nearer to him than `slack` units past the hidden line
  const steps = (q, dir, w, off = 0) => { const n = Math.max(1, Math.round((q.x1 - q.x0) / w)), d = (q.x1 - q.x0) / n, f = dir < 0 ? E.lo : E.hi, pick = dir < 0 ? Math.max : Math.min, a = []; for (let i = 0; i < n; i++) { const x = q.x0 + i * d; let v = f(x); for (let k = 0; k <= 6; k++) v = pick(v, f(Math.max(0, Math.min(end.x, x + k * d / 6)))); v = Math.round(v / 15) * 15 - dir * -off; const p = a[a.length - 1]; if (p && Math.abs(p.y - v) < 1) p.b = x + d; else a.push({ a: x, b: x + d, y: v }); } return a; };
  // a landing: what the painter shows on the pad when he comes down on it
  const landT = p => { if (p.b == null || p.i === 0) return null; for (let k = Math.round(c.tAt(p.x0 - 5) * TPS); k < P.path.length && P.path[k].x < p.x1; k++) { const s = P.path[k]; if (s.grounded && Math.abs(s.y - p.dir * (s.mode === "spider" ? 13.5 : s.mode === "wave" ? 5 : 15) - p.y) < 3) return k / TPS; } return null; };
  const spikesIn = q => P.spikes.filter(s => s.x > q.x0 && s.x < q.x1), padOf = s => P.pads.findIndex(p => p.dir === s.dir && Math.abs(p.y - s.y) < 1 && s.x > p.x0 - 1 && s.x < p.x1 + 1);
  const groupOf = {};   // pad index -> the group its drawing rides on
  const Z = { env: null };
  Object.assign(Z, { P, E, c, out, C, add, cone, rect, disk, bar, grad, tri, poly, band, ribbon, dab, mv, al, sec, comes, camY, scenes, padsOf, steps, landT, spikesIn, padOf, groupOf, xB, tB, end, trg, mix, rng });

  // ---- hazards, one drawing for all paintings: ink outline, pale rim, red body
  const spike = s => { const g = groupOf[padOf(s)], d = s.dir, h = s.small ? 15 : 31, w = 32; tri(s.x - w / 2 - 3, s.x + w / 2 + 3, s.y - d * 1, d * (h + 6), INK, "B1", 700, g); tri(s.x - w / 2, s.x + w / 2, s.y, d * (h + 1), RIM, "B1", 701, g); tri(s.x - w / 2 + 4.5, s.x + w / 2 - 4.5, s.y, d * (h - 7), RED, "B1", 702, g); };
  const mine = (x, y, r) => { const g = c.group(), R = r + 7; for (let k = 0; k < 4; k++) out.push(K.obj(211, x, y, { ch: C(INK), z: "B1", zo: 690, s: (R * 1.5 + 5) / 30, rot: k * 22.5, groups: [g] })); for (let k = 0; k < 4; k++) out.push(K.obj(211, x, y, { ch: C(k === 3 ? RIM : RIM), z: "B1", zo: 691, s: R * 1.5 / 30, rot: k * 22.5, groups: [g] })); for (let k = 0; k < 4; k++) out.push(K.obj(211, x, y, { ch: C(RED), z: "B1", zo: 692, s: (R * 1.5 - 7) / 30, rot: k * 22.5, groups: [g] }));
    disk(x, y, r * 1.0, r * 1.0, REDDK, "B1", 693, g); disk(x, y, r * 0.5, r * 0.5, RIM, "B1", 694, g); trg.push(K.rotate(sec(x, -1.6), g, 540, 3.2)); return g; };
  Z.mine = mine;

  // ---- the frame between two paintings, and the hole in it he goes through
  const PAINT = require("./gallerypaint.js"), pal = PAINT.PAL;
  const frame = (x, y0, y1) => { const z = "B1"; rect(x - 27, y0, x + 27, y1, "#120f1a", z, 800); for (const s of [-1, 1]) { const a = x + s * 27, w = [[0, 22, GOLDDK], [2, 18, GOLD], [5, 5, GOLDHI], [14, 4, "#9a6c24"]]; for (const [d, t, col] of w) { const u = a + s * d, v = a + s * (d + t); rect(Math.min(u, v), y0, Math.max(u, v), y1, col, z, 801 + d); } } };
  scenes.forEach((q, i) => { if (!i) return; const x = q.x0, g = q.gate, y = Math.max(E.lo(x) + 20, Math.min(E.hi(x) - 20, g.y)), p = pal[q.name], cy = camY(x); frame(x, cy - 345, cy + 345);
    // paint of the next picture running over the frame round the hole
    const z = "B1", Rn = rng(900 + i), W = 62, H = 150; for (const [k, col] of [[1.16, INK], [1.08, p.hi], [0.94, p.key], [0.8, p.hole]]) disk(x, y, W * k + 10, H * k + 10, col, z, 840 + Math.round(20 * (1.2 - k)));
    for (let n = 0; n < 5; n++) { const dx = -30 + n * 15 + Rn() * 6, l = 26 + Rn() * 42; bar(x + dx, y - H / 2 + 12, x + dx, y - H / 2 - l, 8, p.key, z, 838); disk(x + dx, y - H / 2 - l, 11, 13, p.key, z, 838); }
    // he goes through: the rim flies open, a sheet of its colour washes over the screen
    const fl = c.hideAtStart(c.group()); for (const s of [-1, 1]) for (const v of [-1, 0, 1]) { const g2 = c.hideAtStart(c.group()); const dx = s * (90 + Rn() * 60) + 60, dy = v * 95 + (Rn() - 0.5) * 60; dab(x + s * 22, y + v * 44, 54, 11 - 3 * Math.abs(v), Math.atan2(dy, dx) * 57.3, v ? p.key : p.hi, "B1", 870, g2); al(sec(x, 0), g2, 1, 0); mv(sec(x, 0.01), g2, dx, dy, 0.4, 13); al(sec(x, 0.12), g2, 0, 0.25); }
    const cx = x + AHEAD; rect(cx - 460, cy - 345, cx + 460, cy + 345, p.hi, "T3", 5, fl, { flat: true }); al(sec(x, -0.02), fl, 0.38, 0.02); al(sec(x, 0.03), fl, 0, 0.18); });

  // ---- the paintings
  for (const q of scenes) PAINT.S[q.name](q, Z);
  // each jump leaves paint: four short strokes fly off the ground behind his feet and are gone in half a second
  for (const e of P.events) { const s = P.path[e.tick]; if (e.type !== "press" || !s.grounded || !["cube", "robot", "ball"].includes(s.mode)) continue;
    const q = scenes.find(v => s.x >= v.x0 && s.x < v.x1), p = pal[q && q.name] || pal.hall, d = s.grav < 0 ? -1 : 1, y = s.y - d * 13, Rn = rng(e.tick), x = s.x;
    [[-34, 10, 24, p.key], [-24, 27, 20, p.hi], [22, 22, 17, p.key], [30, 8, 20, p.hi]].forEach(([dx, dy, l, col], i) => { const g = c.hideAtStart(c.group()), ux = dx * (1 + Rn() * 0.5), uy = d * dy * (0.9 + Rn() * 0.6), a = Math.atan2(uy, ux) * 57.3; dab(x + dx * 0.3, y + d * 3, l + 4, 9.5, a, INK, "B1", 716, g); dab(x + dx * 0.3, y + d * 3, l, 6, a, col, "B1", 717, g); al(sec(x, 0.004), g, 1, 0); mv(sec(x, 0.008), g, ux, uy, 0.3, 13); al(sec(x, 0.16), g, 0, 0.3); }); }
  for (const s of P.spikes) spike(s);
  for (const g of L.guards) mine(g.x, g.y, g.r);
  // jump pads (GD's own is hidden): a yellow cushion on the plinth, and a ring that flies up as it throws him
  for (const k of P.kicks) { const g = groupOf[padOf(k)], d = k.dir, up = (y0, y1) => [Math.min(k.y + d * y0, k.y + d * y1), Math.max(k.y + d * y0, k.y + d * y1)], slab = (w, y0, y1, col, zo) => { const [a, b] = up(y0, y1); rect(k.x - w / 2, a, k.x + w / 2, b, col, "B1", zo, g); };
    slab(48, 0, 9, INK, 710); slab(38, 0, 13, INK, 710); slab(24, 0, 16, INK, 710); slab(42, 1, 6, "#c98a12", 711); slab(32, 1, 10, "#ffd21f", 712); slab(18, 1, 13, "#fff0a0", 713);
    const h = c.group(), t = P.beatT(k.b), y = k.y + d * 18, N = 14; for (let i = 0; i < N; i++) { const p = j => { const u = j / N * 2 * Math.PI; return [k.x + 27 * Math.cos(u), y + 7 * Math.sin(u)]; }, [xa, ya] = p(i - 0.15), [xb, yb] = p(i + 1.15); bar(xa, ya, xb, yb, 5, "#ffd21f", "B1", 714, h); }
    trg.push(K.alpha(-16, h, 0, 0)); al(c.xAt(t), h, 1, 0.02); mv(c.xAt(t), h, 0, d * 95, 0.4, 2); al(c.xAt(t) + 40, h, 0, 0.3); }
  const OR = new Set(P.orbs.map(o => o.x + ":" + o.y)), hid = new Set(Object.values(require("../lib/beatplan.js").ID).filter(v => typeof v === "number")); for (const o of L.objects) { if (P.orbs.some(a => Math.abs(a.x - o.x) < 1 && Math.abs(a.y - o.y) < 1)) { o.props["24"] = "7"; o.props["25"] = "5"; } else if (o.id !== 211) o.props["135"] = "1"; }
  // the gates inside a picture (gravity, size, speed), in GD's own colours so they read at once: a painted ring he goes through, half of
  // it behind him and half in front, with its sign inside; the sign flies on as he passes. Gates on a picture's frame need no drawing.
  const HUE = { up: "#ffd21f", down: "#35b6ff", mini: "#ff5fd2", big: "#58e05a", "1x": "#35b6ff", "2x": "#58e05a", "3x": "#ff5fd2" };
  for (const a of P.gates.filter(q => HUE[q.kind] && !scenes.some(v => Math.abs(v.b0 - q.b) < 0.01))) {
    const col = HUE[a.kind], hi = mix(col, "#ffffff", 0.45), fly = a.tall > 1, h = fly ? 92 : 58, w = 19, x = a.x, at = P.path[P.tickOf(a.b)], y = a.y + (at.grounded && !a.speed ? at.grav * 30 : 0), sign = c.group(), chev = (cx, cy, s, dir, g) => { for (const [ww, cc, zo] of [[13, INK, 960], [7, col, 961]]) { const e = ww > 10 ? 2.5 : 0;
      for (const k of [-1, 1]) dir === "r" ? bar(cx - s * 0.5 - e, cy + k * (s + e), cx + s * 0.35, cy - k * 1, ww, cc, "B1", zo, g) : bar(cx + k * (s + e), cy - dir * (s * 0.5 + e), cx - k * 1, cy + dir * s * 0.35, ww, cc, "B1", zo, g); } };
    if (a.speed) { const n = +a.kind[0], s = fly || a.kind ? 30 : 24; for (let i = 0; i < n; i++) chev(x - 14 + i * 27, y, s, "r", sign); const xs = P.path[P.tickOf(a.b)].x; mv(xs, sign, 150, 0, 0.45, 2); al(xs + 14, sign, 0, 0.4); continue; }
    const N = 24, el = (t, W, H) => [x + W * Math.cos(t), y + H * Math.sin(t)], shape = a.kind === "mini" ? t => 1 - 0.42 * Math.max(0, Math.cos(t)) : a.kind === "big" ? t => 1 - 0.42 * Math.max(0, -Math.cos(t)) : () => 1;
    for (let i = 0; i < N; i++) { const t0 = (i / N) * 2 * Math.PI - Math.PI / 2, t1 = ((i + 1) / N) * 2 * Math.PI - Math.PI / 2, front = i < N / 2, z = front ? "T1" : "B1", p = el(t0 - 0.05, w, h * shape(t0)), q = el(t1 + 0.05, w, h * shape(t1)); bar(p[0], p[1], q[0], q[1], 14, INK, z, 2990); bar(p[0], p[1], q[0], q[1], 8.5, col, z, 2991); bar(p[0] - 1, p[1] + 1, q[0] - 1, q[1] + 1, 2.6, hi, z, 2992); }
    for (const k of [-1, 1]) { disk(x, y + k * h, 15, 15, INK, "T1", 2990); disk(x, y + k * h, 9.5, 9.5, col, "T1", 2991); }
    const xs = P.path[P.tickOf(a.b)].x;
    if (a.kind === "up" || a.kind === "down") { const d = a.kind === "up" ? 1 : -1; for (const k of [-1, 0, 1]) chev(x, y + k * 24, 12, d, sign); mv(xs, sign, 40, d * 130, 0.5, 2); }
    else { const small = a.kind === "mini"; for (const [cx, s] of [[x - 48, small ? 30 : 15], [x + 46, small ? 15 : 30]]) { rect(cx - s / 2 - 3, y - s / 2 - 3, cx + s / 2 + 3, y + s / 2 + 3, INK, "B1", 960, sign); rect(cx - s / 2, y - s / 2, cx + s / 2, y + s / 2, col, "B1", 961, sign); } mv(xs, sign, 90, 0, 0.4, 2); }
    al(xs + 10, sign, 0, 0.35);
  }
  // orbs: a dark ring under each, so its colour reads on any ground
  for (const o of P.orbs) { disk(o.x, o.y, 50, 50, INK, "B1", 950); disk(o.x, o.y, 44, 44, RIM, "B1", 951); disk(o.x, o.y, 39, 39, "#2a2140", "B1", 952); }

  // ---- camera, cover, sign
  const zb = scenes.map((q, i) => [i ? tB(q.b0) : 0, ZOOM[q.name]]), Z0 = ZOOM.hall; trg.push(FX.T.zoom(-12, Z0, 0), FX.T.zoom(c.xAt(CAM0), Z0, 0));
  zb.forEach(([t, z], i) => { if (!i) return; const p = zb[i - 1][1]; trg.push(FX.T.zoomE(c.xAt(t - 0.5), Math.min(1.02, p + (p < 0.9 ? 0.05 : 0.1)), 0.5, 2), FX.T.zoomE(c.xAt(t + 0.02), z, 0.7, 13)); });
  const xStop = end.x - 6, aims = []; for (let t = CAM0; t < end.x && c.xAt(t) < end.x - 20; t += STEP) { const x = Math.min(end.x - 150, c.xAt(t + STEP)); aims.push({ t, x: x + AHEAD, y: camY(x + 30) }); }
  const MACH = c.group(); trg.push(K.alpha(-16, MACH, 0, 0)); for (const a of aims) { const ag = c.group(); out.push(K.obj(211, a.x, a.y, { groups: [MACH, ag], props: { 135: "1" } })); trg.push(K.trig(1914, c.xAt(a.t), { 71: String(ag), 10: String(STEP), 30: "0", 85: "2" })); }
  const camAt = t => { let y = aims[0].y, x = aims[0].x; for (let i = 0; i < aims.length; i++) if (t >= aims[i].t) { const k = Math.min(1, (t - aims[i].t) / STEP), p = aims[Math.max(0, i - 1)]; y = p.y + (aims[i].y - p.y) * k; x = p.x + (aims[i].x - p.x) * k; } return { x, y }; };
  const cov = require("./startfade.js").cover(out, P.path, { group: c.group(), until: 1.0, fade: 0.5 });
  trg.push(FX.T.hideGameUI(-2), K.trig(1819, -11, {}));
  const all = [...out, ...cov, ...trg, ...c.prelude()], late = c.group(), D = 1200; let n = 0;
  const DECO = new Set([211, 693, 1764, 1293, 914]), kept = all.filter(q => { if (q.x <= xStop) return true; if (!DECO.has(q.id)) return false; q.x = +(q.x - D).toFixed(2); q.props["57"] = (q.props["57"] ? q.props["57"] + "." : "") + late; n++; return true; }); kept.push(K.move(-13, late, D, 0, 0, 0));
  const header = SG.header(c.header(K.channels(L.header, { 1000: { rgb: hex("#120f1a") }, 1001: { rgb: hex("#120f1a") }, 1009: { rgb: hex("#120f1a") }, 1002: { rgb: hex("#120f1a") } })), {});
  console.log(`gallery look: ${kept.length} objects (${n} past the end), ${Object.keys(groupOf).length} pads ride`); return { objects: EDGE.still(L.objects.concat(kept)), header, scenes, camAt };
}
module.exports = { dress, RED, REDDK, RIM, INK, GOLD, GOLDHI, GOLDDK, mix, rng, hex };
