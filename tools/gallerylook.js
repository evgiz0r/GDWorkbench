// The look of "Canvas Run" (tools/gallery.js): require("./gallerylook.js").dress(L) -> { objects, header }: the hidden play of the level with
// every painting drawn round it. The rules it is built on:
//   - a painting is a place: its sky, its structures, its edges and what moves in it are all in one painter's hand (S.<scene>). The next one
//     brushes itself over the last (no frame, no portal picture: Evgeni 2026-12-23, "those 3D portals, they are bad ... I prefer a bit more
//     natural transitions"), and every gate is one line of light from floor to roof, so where it is and that it cannot be missed is plain.
//   - THREE SIGNS, the same in every painting: a YELLOW cap = stand here; RED teeth, claws or stars = kills; everything behind them is hushed
//     towards the colour of its ground (Z.hush), never red, never a round thing that could be an orb.
//   - a flown part has both walls in one colour, far from the colour between them.
//   - a chevron in the face of a structure = jump here; small pale arrows = the way through a flown part.
//   - what he stands on comes into place before he needs it (never under him), answers when he lands, and some of it leaves behind him.
//   - no growth pulses, no screen frame, no scattered dots: what moves goes along the lines of the picture.
// Shapes: 211 square, 693 right triangle, 1764 still disc, 1293 gradient; none wider than 150 (GD hides a piece by its centre). Big discs are
// built from squares and nothing fades at the screen's sides (gdedge.js).
"use strict";
const FX = require("./effects.js"), K = require("./scenekit.js"), SG = require("./signature.js"), T2 = require("./svg2gd.js"), EDGE = require("./gdedge.js"), { GD } = require("./io.js");
const TPS = 240, MAXW = 140, B = 30;
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const rng = s => { let a = s >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const mix = (a, b, k) => { a = hex(a); b = hex(b); return "#" + a.map((v, i) => Math.round(v + (b[i] - v) * k).toString(16).padStart(2, "0")).join(""); };
const RED = "#e8232f", REDDK = "#8d1020", RIM = "#ffb3a6", INK = "#14121a", SAFE = "#ffd21f", SAFEHI = "#fff0a0", GOLD = "#c9973a", GOLDHI = "#ffe09a", GOLDDK = "#6d4517";
// the camera: zoom of each painting, and how far in front of him it looks
const ZOOM = { hall: 0.95, blocks: 0.86, boogie: 0.88, sunrise: 0.84, wave: 0.8, night: 0.82, wedge: 0.88, black: 0.86, boat: 0.82, last: 0.9, out: 0.92 }, AHEAD = 84, CAM0 = 0.85, STEP = 0.5;

function dress(L) {
  const { P, E, end } = L, G = require("./gallery.js"), c = FX.context({ path: P.path, grid: { t0: G.T0, period: G.PERIOD }, ch0: 60, group0: 7001, share: true });
  const out = [], xB = b => c.xAt(P.beatT(b)), tB = b => P.beatT(b), X0 = -420, XE = end.x + 460;
  // ---- shapes
  const C = (h, o) => c.channel(hex(h).map(v => Math.min(255, Math.round(v / 5) * 5)), o), gl = g => g == null ? undefined : [].concat(g);
  // what lies behind the play is hushed: its colours pulled towards the picture's ground, so nothing there can be taken for a structure
  const Z = { sheer: false };   // sheer: what is drawn now fades in and out, so its tiles may only touch
  let hush = null; const BACK = new Set(["B5", "B4", "B3"]), tone = (col, z) => hush && BACK.has(z) ? mix(col, hush.to, hush.k) : col;
  const add = (...q) => { for (const a of q) Array.isArray(a) ? out.push(...a) : out.push(a); };
  const rect = (x0, y0, x1, y1, col, z, zo, g, o) => { if (x1 - x0 < 0.2 || y1 - y0 < 0.2) return; const nx = Math.ceil((x1 - x0) / MAXW), ny = Math.ceil((y1 - y0) / MAXW), w = (x1 - x0) / nx, h = (y1 - y0) / ny, ch = C(tone(col, z), o), lap = Z.sheer || o && (o.opacity < 1 || o.flat) ? 0 : 0.8;   // a see-through sheet: its tiles only touch, an overlap shows as a grid (GD, 2026-12-23)
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) out.push(K.obj(211, x0 + (i + 0.5) * w, y0 + (j + 0.5) * h, { ch, z, zo, sx: (w + (nx > 1 ? lap : 0)) / 30, sy: (h + (ny > 1 ? lap : 0)) / 30, groups: gl(g) })); };
  const disk = (x, y, w, h, col, z, zo, g, rot, o) => { if (!rot && !o && EDGE.blocky(w, h)) { const r = EDGE.round(w, h); for (const q of r.fill) rect(x + q[0], y + q[1], x + q[2], y + q[3], col, z, zo, g); for (const q of r.bars) bar(x + q[0], y + q[1], x + q[2], y + q[3], q[4], col, z, zo, g); return; } out.push(K.obj(1764, x, y, { ch: C(tone(col, z), o), z, zo, sx: w / 8, sy: h / 8, rot, groups: gl(g) })); };
  const bar = (xa, ya, xb, yb, w, col, z, zo, g, o) => { const l = Math.hypot(xb - xa, yb - ya), n = Math.ceil(l / MAXW), a = -Math.atan2(yb - ya, xb - xa) * 57.2958; for (let i = 0; i < n; i++) { const k = (i + 0.5) / n; out.push(K.obj(211, xa + (xb - xa) * k, ya + (yb - ya) * k, { ch: C(tone(col, z), o), z, zo, sx: (l / n + (n > 1 ? 0.8 : 0)) / 30, sy: w / 30, rot: a, groups: gl(g) })); } };
  const grad = (x0, x1, y, h, col, z, zo, g, op = 1) => { const n = Math.ceil((x1 - x0) / MAXW), w = (x1 - x0) / n; for (let i = 0; i < n; i++) out.push(K.obj(1293, x0 + (i + 0.5) * w, y + h / 2, { ch: C(tone(col, z), { opacity: op }), z, zo, sx: (w + 0.4) / 15, sy: Math.abs(h) / 30, flipY: h < 0, groups: gl(g) })); };
  const tri = (xa, xb, y, h, col, z, zo, g, lean = 0.5) => { const m = xa + (xb - xa) * lean, H = Math.abs(h); if (m - xa > 0.5) out.push(K.obj(693, (xa + m) / 2 + 0.15, y + h / 2, { ch: C(tone(col, z)), z, zo, sx: (m - xa + 0.3) / 30, sy: H / 30, flipY: h < 0, groups: gl(g) })); if (xb - m > 0.5) out.push(K.obj(693, (m + xb) / 2 - 0.15, y + h / 2, { ch: C(tone(col, z)), z, zo, sx: (xb - m + 0.3) / 30, sy: H / 30, flipX: true, flipY: h < 0, groups: gl(g) })); };
  // a lamp's cone of light: a shaft and its two sides, no diagonal seams across it
  const cone = (x, yT, wT, yB, wB, z, zo, g) => { const ch = C("#fff0c4", { opacity: 0.16 }), h = yT - yB, y = (yT + yB) / 2; out.push(K.obj(211, x, y, { ch, z, zo, sx: wT * 2 / 30, sy: h / 30, groups: gl(g) })); for (const d of [-1, 1]) out.push(K.obj(693, x + d * (wT + wB) / 2, y, { ch, z, zo, sx: (wB - wT) / 30, sy: h / 30, flipX: d > 0, groups: gl(g) })); };
  const poly = (pts, col, z, zo, g) => { for (const t of T2.triangulate(pts)) for (const r of rights(t)) out.push(K.obj(693, r.x, r.y, { ch: C(tone(col, z)), z, zo, sx: r.w / 30, sy: r.h / 30, rot: r.rot, flipX: r.fx, groups: gl(g) })); };
  // any triangle -> two right triangles standing on its longest side
  const rights = ([A, Bp, D]) => { const L2 = (p, q) => Math.hypot(q[0] - p[0], q[1] - p[1]); let a = A, b = Bp, d = D; const ab = L2(a, b), bd = L2(b, d), da = L2(d, a); if (bd >= ab && bd >= da) [a, b, d] = [b, d, a]; else if (da >= ab && da >= bd) [a, b, d] = [d, a, b];
    if ((b[0] - a[0]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[0] - a[0]) < 0) [a, b] = [b, a]; const l = L2(a, b); if (l < 0.5) return []; const ux = (b[0] - a[0]) / l, uy = (b[1] - a[1]) / l, s = (d[0] - a[0]) * ux + (d[1] - a[1]) * uy, h = -(d[0] - a[0]) * uy + (d[1] - a[1]) * ux; if (h < 0.3) return [];
    const rot = -Math.atan2(uy, ux) * 57.2958, at = (u, v) => [a[0] + ux * u - uy * v, a[1] + uy * u + ux * v], r = []; if (s > 0.4) { const [x, y] = at(s / 2, h / 2); r.push({ x, y, w: s + 0.4, h: h + 0.4, rot, fx: false }); } if (l - s > 0.4) { const [x, y] = at((s + l) / 2, h / 2); r.push({ x, y, w: l - s + 0.4, h: h + 0.4, rot, fx: true }); } return r; };
  // between two lines f (lower) and g (upper) over x0..x1
  const band = (f, h, x0, x1, step, col, z, zo, g) => { const n = Math.max(1, Math.ceil((x1 - x0) / step)), w = (x1 - x0) / n, ch = C(tone(col, z)), t = (x, y0, y1, fx, fy) => { if (y1 - y0 > 0.4) out.push(K.obj(693, x, (y0 + y1) / 2, { ch, z, zo, sx: (w + 0.5) / 30, sy: (y1 - y0 + 0.5) / 30, flipX: fx, flipY: fy, groups: gl(g) })); };
    for (let i = 0; i < n; i++) { const a = x0 + i * w, b = a + w, fa = f(a), fb = f(b), ha = h(a), hb = h(b), lo = Math.max(fa, fb), hi = Math.min(ha, hb), x = a + w / 2; if (hi <= lo) { continue; } for (let y = lo; y < hi - 0.01; y += MAXW) { const y1 = Math.min(hi, y + MAXW); out.push(K.obj(211, x, (y + y1) / 2, { ch, z, zo, sx: (w + 0.6) / 30, sy: (y1 - y + 0.6) / 30, groups: gl(g) })); }
      t(x, Math.min(fa, fb), lo, fa < fb, true); t(x, hi, Math.max(ha, hb), ha > hb, false); } };
  // a line of even width along f, in pieces
  const ribbon = (f, x0, x1, step, w, col, z, zo, g, o) => { const n = Math.max(1, Math.ceil((x1 - x0) / step)), d = (x1 - x0) / n; for (let i = 0; i < n; i++) { const a = x0 + i * d, b = a + d, ya = f(a), yb = f(b), l = Math.hypot(d, yb - ya); out.push(K.obj(211, (a + b) / 2, (ya + yb) / 2, { ch: C(tone(col, z), o), z, zo, sx: (l + w * 0.35) / 30, sy: w / 30, rot: -Math.atan2(yb - ya, d) * 57.2958, groups: gl(g) })); } };
  // one brush stroke: a long ellipse (a) or a bar with round ends
  const dab = (x, y, len, w, ang, col, z, zo, g) => disk(x, y, len, w, col, z, zo, g, -ang);

  // ---- triggers
  const trg = [], mv = (x, g, dx, dy, d, e) => trg.push(K.move(x, g, dx, dy, d, e)), al = (x, g, v, d) => trg.push(K.alpha(x, g, v, d)), sec = (x, s) => c.xAt(c.tAt(x) + s);
  // a group stored (dx, dy) away from its place, that comes home by `lead` seconds before x
  const comes = (x, dx, dy, o = {}) => { const g = c.group(); mv(-14, g, dx, dy, 0, 0); mv(Math.max(-8, sec(x, -(o.lead ?? 1.2))), g, -dx, -dy, o.dur ?? 0.45, o.ease ?? 12); return g; };

  const tickAt = b => P.tickOf(b);
  // ---- the camera line (also what each painter needs to know: how high the view is at x)
  const midAt = x => { const l = E.lo(x), h = E.hi(x), p = P.path[Math.min(P.path.length - 1, Math.round(c.tAt(x) * TPS))].y; return (l + h) / 2 * 0.62 + p * 0.38; };
  const smooth = (x, r) => { let s = 0, w = 0; for (let k = -6; k <= 6; k++) { const u = 0.5 + 0.5 * Math.cos(Math.PI * k / 7), q = Math.max(0, Math.min(end.x, x + k * r / 6)); s += u * midAt(q); w += u; } return s / w; };
  const camY = x => smooth(x + 40, 230), scenes = [...G.SCENES.map(q => ({ ...q })), { name: "out", b0: 112, b1: 115 }], gates = P.gates.filter(q => !/^(up|down)$/.test(q.kind));
  scenes.forEach((q, i) => { const g = q.name === "out" ? { x: xB(112) - 30, y: P.path[Math.round(tB(112) * TPS)].y + 26, open: 1 } : gates.find(a => a.b === q.b0); q.gate = g; q.x0 = i ? g.x : X0; q.i = i; }); scenes.forEach((q, i) => { q.x1 = i + 1 < scenes.length ? scenes[i + 1].x0 : XE; let a = 1e9, b = -1e9; for (let x = Math.max(0, q.x0 - 200); x < Math.min(end.x, q.x1 + 200); x += 40) { const y = camY(x); a = Math.min(a, y); b = Math.max(b, y); } q.lo = a - 250; q.hi = b + 250; q.R = rng(100 + i * 7); });
  // the solids of a painting: each cut at the frames
  const padsOf = q => P.pads.map((p, i) => ({ ...p, i, a: Math.max(p.x0, q.x0), b: Math.min(p.x1, q.x1), cut: p.x0 < q.x0 || p.x1 > q.x1 })).filter(p => p.b - p.a > 4 && p.b > q.x0 && p.a < q.x1);
  // the edge as steps `w` wide (hard-edged painters): never nearer to him than `slack` units past the hidden line
  const steps = (q, dir, w, off = 0) => { const n = Math.max(1, Math.round((q.x1 - q.x0) / w)), d = (q.x1 - q.x0) / n, f = dir < 0 ? E.lo : E.hi, pick = dir < 0 ? Math.max : Math.min, a = []; for (let i = 0; i < n; i++) { const x = q.x0 + i * d; let v = f(x); for (let k = 0; k <= 6; k++) v = pick(v, f(Math.max(0, Math.min(end.x, x + k * d / 6)))); v = Math.round(v / 15) * 15 - dir * -off; const p = a[a.length - 1]; if (p && Math.abs(p.y - v) < 1) p.b = x + d; else a.push({ a: x, b: x + d, y: v }); } return a; };
  // a landing: what the painter shows on the pad when he comes down on it
  const landT = p => { if (p.b == null || p.i === 0) return null; for (let k = Math.round(c.tAt(p.x0 - 5) * TPS); k < P.path.length && P.path[k].x < p.x1; k++) { const s = P.path[k]; if (s.grounded && Math.abs(s.y - p.dir * (s.mode === "spider" ? 13.5 : s.mode === "wave" ? 5 : 15) - p.y) < 3) return k / TPS; } return null; };
  const spikesIn = q => P.spikes.filter(s => s.x > q.x0 && s.x < q.x1), padOf = s => P.pads.findIndex(p => p.dir === s.dir && Math.abs(p.y - s.y) < 1 && s.x > p.x0 - 1 && s.x < p.x1 + 1);
  const groupOf = {};   // pad index -> the group its drawing rides on
  Object.assign(Z, { P, E, c, out, C, add, cone, rect, disk, bar, grad, tri, poly, band, ribbon, dab, mv, al, sec, comes, camY, scenes, padsOf, steps, SAFE, SAFEHI, landT, spikesIn, padOf, groupOf, xB, tB, end, trg, mix, rng });

  // ---- hazards, one drawing for all paintings: ink outline, red body, a lighter heart
  const spike = q => { const g = groupOf[padOf(q)], d = q.dir, h = q.small ? 15 : 31, w = 32; tri(q.x - w / 2 - 3, q.x + w / 2 + 3, q.y - d * 1, d * (h + 6), INK, "B1", 700, g); tri(q.x - w / 2, q.x + w / 2, q.y, d * (h + 1), RED, "B1", 701, g); tri(q.x - w / 2 + 9, q.x + w / 2 - 9, q.y, d * (h - 13), RIM, "B1", 702, g); };
  const star = (x, y, R, col, zo, g) => { for (let k = 0; k < 3; k++) out.push(K.obj(211, x, y, { ch: C(col), z: "B1", zo, s: R * 1.44 / 30, rot: k * 30, groups: g })); };
  // a star that turns; on a stalk where it stands off a wall (BP.thorns), and then it grows out of the wall as he comes
  const mine = (x, y, r, th) => { const spin = c.group(), g = [spin], R = r + 6; if (th) { const far = th.wall + th.dir * 26, slide = comes(x, 0, th.dir * (Math.abs(th.wall - y) + 30), { lead: 1.05, dur: 0.5, ease: 13 }); g.push(slide); bar(x, y, x, far, 13, INK, "B1", 96, slide); bar(x, y, x, far, 7, REDDK, "B1", 97, slide); }
    star(x, y, R + 4, INK, 690, g); star(x, y, R, RED, 692, g); disk(x, y, r * 0.8, r * 0.8, REDDK, "B1", 693, g); trg.push(K.rotate(sec(x, -1.6), spin, 540, 3.2)); };
  Z.mine = mine;

  // ---- a gate: one line of light from the floor to the roof, with its sign on it all the way up. Whoever plays goes through it.
  const PAINT = require("./gallerypaint.js"), pal = PAINT.PAL;
  const HUE = { up: ["#ffd21f", "u"], down: ["#35b6ff", "d"], mini: ["#ff5fd2", "in"], big: ["#58e05a", "out"], "1x": ["#35b6ff", ">"], "2x": ["#58e05a", ">>"], "3x": ["#ff5fd2", ">>>"] };
  const chev = (cx, cy, a, dir, col, zo, g, k = 1) => { for (const [ww, cc, dz] of [[11, INK, 0], [5.5, col, 1]]) { const e = ww > 8 ? 2.2 : 0; for (const u of [-1, 1]) dir === "r" ? bar(cx - a * 0.5 - e, cy + u * (a + e), cx + a * 0.4, cy - u, ww * k, cc, "B1", zo + dz, g) : bar(cx + u * (a + e), cy - dir * (a * 0.5 + e), cx - u, cy + dir * a * 0.4, ww * k, cc, "B1", zo + dz, g); } };
  const gateLine = (x, col, sign, yHim, skip) => { const xs = Math.max(0, Math.min(end.x, x)), lo = E.lo(xs) - 40, hi = E.hi(xs) + 40, hiC = mix(col, "#ffffff", 0.5), z = "B1", band = c.group(), fly = c.group();
    rect(x - 19, lo, x + 19, hi, col, "B2", 40, band, { opacity: 0.26, flat: true }); rect(x - 4.5, lo, x + 4.5, hi, INK, z, 60, band); rect(x - 2.8, lo, x + 2.8, hi, hiC, z, 61, band);
    if (sign) { const n0 = Math.ceil((lo + 76 - yHim) / 58), n1 = Math.floor((hi - 76 - yHim) / 58); for (let n = n0; n <= n1; n++) { const y = yHim + n * 58; if (skip != null && Math.abs(y - skip) < 42) continue; if (sign === "in" || sign === "out") { const e = (n & 1 ? sign === "in" ? 6 : 13 : sign === "in" ? 11 : 7); rect(x - e - 3.5, y - e - 3.5, x + e + 3.5, y + e + 3.5, INK, z, 62, fly); rect(x - e, y - e, x + e, y + e, col, z, 63, fly); } else if (typeof sign === "number" || sign === "u" || sign === "d") chev(x, y, 13, sign === "u" ? 1 : -1, col, 62, fly); else for (let i = 0; i < sign.length; i++) chev(x + (i - (sign.length - 1) / 2) * 19, y, 13, "r", col, 62, fly); }
      const go = sign === "u" ? [0, 90] : sign === "d" ? [0, -90] : sign === "in" || sign === "out" ? [60, 0] : [130, 0]; mv(sec(x, 0), fly, go[0], go[1], 0.45, 2); al(sec(x, 0.1), fly, 0, 0.35); }
    al(sec(x, 0.02), band, 0, 0.35); };
  Z.gateLine = gateLine;
  // ---- the next picture brushes itself over the last one: ragged strokes of its ground, row by row, pushed in ahead of him
  scenes.forEach((q, i) => { if (!i) return; const x = q.x0, p = pal[q.name], cy = camY(x), Rn = rng(900 + i), rows = 18, h = 720 / rows, L = 210, gs = [0, 1, 2, 3].map(k => { const g = c.hideAtStart(c.group()), x0 = Math.max(-6, sec(x, -0.95 + k * 0.1)); mv(-14, g, 80, 0, 0, 0); mv(x0, g, -80, 0, 0.55, 13); al(x0, g, 1, 0.3); return g; }), shades = [p.hole, p.hole, mix(p.hole, p.key, 0.08), p.hole, mix(p.hole, "#ffffff", 0.12)];
    for (let r = 0; r < rows; r++) { const y = cy - 360 + (r + 0.5) * h, l = 40 + Rn() * (L - 40), col = shades[Math.floor(Rn() * shades.length)], g = gs[Math.floor(Rn() * 4)]; rect(x - l, y - h / 2 - 1, x + 2, y + h / 2 + 1, col, "B3", 90, g); for (let k = 0; k < 3; k++) { const u = l + 6 + Rn() * 46; rect(x - u, y - h / 2 + k * h / 3 + 2, x - l + 2, y - h / 2 + (k + 1) * h / 3 - 3, col, "B3", 90, g); } }
    if (q.name !== "out") { const at = P.path[P.tickOf(q.b0)], before = P.path[P.tickOf(q.b0) - 6]; if (at) { const sp = P.gates.find(a => a.speed && a.b === q.b0), tag = modeTag(x, before.y, P.gates.find(a => a.b === q.b0 && ["cube", "ship", "ball", "wave", "robot", "spider", "swing"].includes(a.kind)), p); if (sp) gateLine(x, HUE[sp.kind][0], HUE[sp.kind][1], at.y, tag); else gateLine(x, p.gate || p.key, null, at.y); } } });
  // where the walls of two flown parts meet: strokes of the next wall run into the last one, inside the wall only
  scenes.forEach((q, i) => { const a = i && pal[scenes[i - 1].name].wall, b = pal[q.name].wall; if (!a || !b) return; const Rn = rng(700 + i), x = q.x0, h = 22; for (const dir of [-1, 1]) for (let k = 0; k < 24; k++) { const f = dir < 0 ? E.lo : E.hi, l = 20 + Rn() * 90; let e = f(x); for (let d = 0; d <= l; d += 10) e = dir < 0 ? Math.min(e, f(x - d)) : Math.max(e, f(x - d)); const y = e + dir * (24 + k * h); rect(x - l, y - h / 2, x + 1, y + h / 2 - (k % 3 ? 0 : 5), b, "B1", 117); } });
  // which mode comes: its sign on a square tag that rides on the line, over his head
  function modeTag(x, y, gate, p) { if (!gate) return; const way = P.path.filter(q => Math.abs(q.x - x) < 75).map(q => q.y), lo = E.lo(Math.min(end.x, x)), hi = E.hi(Math.min(end.x, x)), clear = v => Math.min(...way.map(w => Math.abs(w - v))) - 40 * Math.max(0, (v + 20 - hi) / 20, (lo + 20 - v) / 20) * (P.pads.some(p => x > p.x0 && x < p.x1 && Math.abs(p.y - v) < 200) ? 0 : 1);
    let Y = y + 74; for (const v of [78, -78, 96, -96, 116, -116]) if (clear(y + v) > clear(Y) + 6 && clear(Y) < 62) Y = y + v; const solid = P.pads.some(p => x > p.x0 - 24 && x < p.x1 + 24 && (p.dir > 0 ? Y - 24 < p.y : Y + 24 > p.y)), g = c.group(), s = 21, col = "#ffffff", z = solid ? "T1" : "B1", b = (x0, y0, x1, y1, w) => bar(x + x0, Y + y0, x + x1, Y + y1, w, col, z, 3087, g); rect(x - s - 3, Y - s - 3, x + s + 3, Y + s + 3, "#ffffff", z, 3085, g); rect(x - s, Y - s, x + s, Y + s, INK, z, 3086, g);
    ({ cube: () => { b(-9, 9, 9, 9, 4); b(-9, -9, 9, -9, 4); b(-9, -11, -9, 11, 4); b(9, -11, 9, 11, 4); }, ship: () => { b(-13, -4, 9, -4, 8); b(8, -4, 15, -4, 4); b(-12, -4, -12, 7, 4); b(-4, 4, 4, 4, 8); }, wave: () => { b(-9, 9, 11, 0, 5); b(-9, -9, 11, 0, 5); b(-9, 9, -3, 0, 4); b(-9, -9, -3, 0, 4); }, ball: () => { for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4, e = a + Math.PI / 4; b(11 * Math.cos(a), 11 * Math.sin(a), 11 * Math.cos(e), 11 * Math.sin(e), 4.5); } b(-11, 0, 11, 0, 3.5); },
      robot: () => { b(-8, 6, 8, 6, 9); b(-6, 1, -9, -6, 4); b(-9, -6, -4, -11, 4); b(6, 1, 9, -6, 4); b(9, -6, 4, -11, 4); }, spider: () => { b(-6, 4, 6, 4, 9); for (const k of [-1, 1]) { b(k * 5, 3, k * 13, 7, 3); b(k * 13, 7, k * 13, -10, 3); b(k * 4, 1, k * 7, -10, 3); } }, swing: () => { b(-12, 0, 12, 0, 5); b(0, 12, -7, 5, 4); b(0, 12, 7, 5, 4); b(0, -12, -7, -5, 4); b(0, -12, 7, -5, 4); } })[gate.kind](); mv(sec(x, 0), g, 20, Math.sign(Y - y) * 70, 0.45, 2); al(sec(x, 0.08), g, 0, 0.3); return Y; }

  // ---- the paintings
  for (const q of scenes) { hush = pal[q.name].hush ? { to: pal[q.name].hole, k: pal[q.name].hush } : null; PAINT.S[q.name](q, Z); } hush = null;
  // jump here: two chevrons in the face of the structure, under the spot, that light up half a second before the press
  for (const e of P.events) { const s = P.path[e.tick]; if (e.type !== "press" || !s.grounded || !["cube", "robot", "ball", "spider"].includes(s.mode)) continue; const d = s.grav < 0 ? -1 : 1, y0 = s.y - d * (s.mode === "spider" ? 13.5 : s.mini ? 9 : 15), k = P.pads.findIndex(p => p.dir === d && Math.abs(p.y - y0) < 4 && s.x > p.x0 - 20 && s.x < p.x1 + 20); if (k < 0) continue; const p = P.pads[k], g = groupOf[k], x = Math.max(Math.min(p.x0 + 26, (p.x0 + p.x1) / 2), Math.min(p.x1 - 26, s.x)), on = c.hideAtStart(c.group()); al(sec(s.x, -0.55), on, 1, 0.12); al(sec(s.x, 0.12), on, 0, 0.3);
    const zo = 40 * k + 36, up = P.events.find(q => q.tick > e.tick && q.type === "release"), n = s.mode === "robot" && up && up.tick - e.tick > 60 ? 3 : 2; for (let i = 0; i < n; i++) for (const [w, col, dz, G2] of [[10, INK, 0, g], [5.5, "#a9b0c6", 1, g], [5.5, "#ffffff", 2, g == null ? [on] : [g, on]]]) for (const u of [-1, 1]) { const Y = y0 - d * (30 + i * 14); bar(x + u * 13, Y - d * 5, x - u, Y + d * 5, w, col, "T1", zo + dz, G2); } }
  // the way through a flown part: small pale arrows on it
  for (const q of scenes) { let last = -1e9; for (let t = tickAt(q.b0) + 40; t < tickAt(q.b1) - 40; t++) { const s = P.path[t]; if (!s || !["ship", "swing"].includes(s.mode)) { last = s ? s.x : last; continue; } if (s.x - last < 118) continue; last = s.x; const a = Math.atan2(P.path[t + 8].y - P.path[t - 8].y, P.path[t + 8].x - P.path[t - 8].x), g = c.hideAtStart(c.group()), v = pal[q.name].way || "#ffffff"; al(sec(s.x, -1.1), g, 0.62, 0.3); al(sec(s.x, -0.04), g, 0, 0.12); for (const u of [-1, 1]) bar(s.x - 7 * Math.cos(a) - u * 8 * Math.sin(a), s.y - 7 * Math.sin(a) + u * 8 * Math.cos(a), s.x + 5 * Math.cos(a), s.y + 5 * Math.sin(a), 4.4, v, "B2", 30, g); } }
  for (const s of P.spikes) spike(s);
  for (const g of L.guards) mine(g.x, g.y, g.r); for (const g of L.thorns) mine(g.x, g.y, g.r, g);
  // jump pads (GD's own is hidden): a yellow cushion on the plinth, and a ring that flies up as it throws him
  for (const k of P.kicks) { const g = groupOf[padOf(k)], d = k.dir, up = (y0, y1) => [Math.min(k.y + d * y0, k.y + d * y1), Math.max(k.y + d * y0, k.y + d * y1)], slab = (w, y0, y1, col, zo) => { const [a, b] = up(y0, y1); rect(k.x - w / 2, a, k.x + w / 2, b, col, "B1", zo, g); };
    slab(48, 0, 9, INK, 710); slab(38, 0, 13, INK, 710); slab(24, 0, 16, INK, 710); slab(42, 1, 6, "#c98a12", 711); slab(32, 1, 10, "#ffd21f", 712); slab(18, 1, 13, "#fff0a0", 713);
    const h = c.group(), t = P.beatT(k.b), y = k.y + d * 18, N = 14; for (let i = 0; i < N; i++) { const p = j => { const u = j / N * 2 * Math.PI; return [k.x + 27 * Math.cos(u), y + 7 * Math.sin(u)]; }, [xa, ya] = p(i - 0.15), [xb, yb] = p(i + 1.15); bar(xa, ya, xb, yb, 5, "#ffd21f", "B1", 714, h); }
    trg.push(K.alpha(-16, h, 0, 0)); al(c.xAt(t), h, 1, 0.02); mv(c.xAt(t), h, 0, d * 95, 0.4, 2); al(c.xAt(t) + 40, h, 0, 0.3); }
  const OR = new Set(P.orbs.map(o => o.x + ":" + o.y)), hid = new Set(Object.values(require("../lib/beatplan.js").ID).filter(v => typeof v === "number")); for (const o of L.objects) { if (P.orbs.some(a => Math.abs(a.x - o.x) < 1 && Math.abs(a.y - o.y) < 1)) { o.props["24"] = "7"; o.props["25"] = "5"; } else if (o.id !== 211) o.props["135"] = "1"; }
  // the gates inside a picture (gravity, size, speed) and the speed gates between two, in GD's own colours
  for (const a of P.gates) { if (!HUE[a.kind] || scenes.some(v => Math.abs(v.b0 - a.b) < 0.01)) continue; const [col, sign] = HUE[a.kind], at = P.path[P.tickOf(a.b)]; gateLine(at.x + 14, col, sign, at.y); }
  // orbs: a dark ring under each, so its colour reads on any ground
  for (const o of P.orbs) { disk(o.x, o.y, 54, 54, INK, "B1", 950); disk(o.x, o.y, 47, 47, "#ffffff", "B1", 951); disk(o.x, o.y, 41, 41, "#2a2140", "B1", 952); }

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
module.exports = { dress, SAFE, SAFEHI, RED, REDDK, RIM, INK, GOLD, GOLDHI, GOLDDK, mix, rng, hex };
