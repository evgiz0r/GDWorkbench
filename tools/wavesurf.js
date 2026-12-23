// tools/wavesurf.js -- WHERE THE WAVE MAY SLIDE AND WHERE IT DIES, drawn so it reads at a glance (used by tools/forgedeco.js).
// usage: node tools/wavesurf.js <level.gdlvl> [--route r.json]      (which surfaces of its wave parts are slides, in level seconds)
//        brief / spec "dress": { "style": "forge", "waveSurfaces": false } = off
//
// Evgeni 2026-12-23 on the full Hellgate's wave: "It's not really clear where you can slide or not on the structure". Two looks only:
//   slide   a thick smooth bright lip, unbroken along the face: the wave rests on it (a D tile, 1755, covers the air in front of it)
//   kill    a black edge with a row of small teeth in the hazards' colour, pointing out. The teeth stand INSIDE the block, their tips on
//           its real edge: the picture never promises more or less than the hitbox, and nothing is added to touch
// A face turned away from the wave (it can never be hit) is a plain dark edge, so the only bright line in a wave part is a slide.
"use strict";
const LIP = 6.5, BAND = 10, TOOTH = 8.4, STEP = 15, OFF = 5;   // OFF: half the wave's box, the air it needs in front of a face

// where the route is a wave: [{ a, b }] in x
function stretches(path) { const out = []; let w = null; for (const s of path) { if (s.mode === "wave" && !(s.ch > 0)) { if (!w) out.push(w = { a: s.x, b: s.x }); w.b = Math.max(w.b, s.x); } else w = null; } return out.filter(w => w.b - w.a > 60); }
const tiles = objs => objs.filter(q => q.id === 1755).map(q => { const p = q.props || {}, s = +p[32] || 1; return { x: q.x, y: q.y, w: 15 * (+p[128] || s) + OFF, h: 15 * (+p[129] || s) + OFF }; });

// the faces of the structures along the wave's flight -> pieces [{ a, b, n (inwards), L, cls: "slide" | "kill" | "back" | null, prev, next, src }], one per straight stretch of one class
function faces({ path, objs, lps, solidAt }) {
  const W = stretches(path), D = tiles(objs), res = []; if (!W.length) return res;
  const at = x => { let lo = 0, hi = path.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (path[m].x >= x) hi = m; else lo = m + 1; } return path[lo]; };
  const free = (x0, y0, x1, y1) => { const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 8); for (let i = 0; i <= n; i++) if (solidAt((x0 + (x1 - x0) * i / n) / 30, (y0 + (y1 - y0) * i / n) / 30)) return false; return true; };
  const classOf = (x, y, n) => { const ax = x - n[0] * OFF, ay = y - n[1] * OFF; if (!W.some(w => ax > w.a - 6 && ax < w.b + 6) || solidAt(ax / 30, ay / 30)) return null; 
    let seen = false; for (const d of [0, -30, 30, -60, 60, -90]) { const s = at(ax + d); if (Math.abs(s.y - ay) < 330 && free(ax - n[0] * 3, ay - n[1] * 3, s.x, s.y)) { seen = true; break; } } if (!seen) return null; if (n[0] > 0.9) return "back";   // (faces right: the wave has gone past it)
    return n[0] > -0.9 && D.some(t => Math.abs(ax - t.x) <= t.w && Math.abs(ay - t.y) <= t.h) ? "slide" : "kill"; };
  for (const lp of lps) { const P = []; for (const e of lp) { const A = [e.a[0] * 30, e.a[1] * 30], B = [e.b[0] * 30, e.b[1] * 30], L = Math.hypot(B[0] - A[0], B[1] - A[1]), u = [(B[0] - A[0]) / L, (B[1] - A[1]) / L], n = [-u[1], u[0]], m = Math.max(1, Math.round(Math.max(Math.abs(B[0] - A[0]), Math.abs(B[1] - A[1])) / 30)); let last = null;
      if (!W.some(w => Math.max(A[0], B[0]) > w.a - 40 && Math.min(A[0], B[0]) < w.b + 40)) { P.push({ a: A, b: B, u, n, L, cls: null, src: e }); continue; }
      for (let i = 0; i < m; i++) { const a = [A[0] + (B[0] - A[0]) * i / m, A[1] + (B[1] - A[1]) * i / m], b = [A[0] + (B[0] - A[0]) * (i + 1) / m, A[1] + (B[1] - A[1]) * (i + 1) / m], cls = classOf((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, n);
        if (last && last.cls === cls) { last.b = b; last.L += L / m; } else P.push(last = { a, b, u, n, L: L / m, cls, src: e }); } }
    P.forEach((p, i) => { p.prev = P[(i + P.length - 1) % P.length]; p.next = P[(i + 1) % P.length]; }); res.push(...P); }
  return res;
}
// how far along face p its own line at depth d starts (end 0) or stops (end 1), mitred with its neighbour; round an inner corner no farther than d
function mitre(p, d, end) { const q = end ? p.next : p.prev, c = p.u[0] * q.u[0] + p.u[1] * q.u[1], x = end ? p.u[0] * q.u[1] - p.u[1] * q.u[0] : q.u[0] * p.u[1] - q.u[1] * p.u[0]; if (Math.abs(x) < 1e-6) return end ? p.L : 0; const t = Math.max(-d, d * (1 - c) / x); return end ? p.L - t : t; }   // tan of half the turn
// the band from the edge to depth d, corners mitred: a bar and its two slanted ends; where the two mitres cross, a triangle
function band(p, d) { const s0 = mitre(p, d, 0), s1 = mitre(p, d, 1), W = (s, v) => [p.a[0] + p.u[0] * s + p.n[0] * v, p.a[1] + p.u[1] * s + p.n[1] * v]; if (s1 - s0 < 0.5) { const k = p.L / (p.L - (s1 - s0)); return { W, tri3: [W(0, 0), W(p.L, 0), W(s0 * k, d * k)] }; } return { W, s0, s1 }; }

// ctx: { path, objs, lps, solidAt, tri(t, ch, zo, src), bar([x, y], length, height, u, ch, zo, src), CH } -> { slide, kill (lengths), teeth }
function draw(ctx) {
  const { tri, CH } = ctx, F = faces(ctx), n = { slide: 0, kill: 0, back: 0, teeth: 0 }, poly = (p, d, ch, zo) => { const { W, s0, s1, tri3 } = band(p, d), t = (...q) => tri(q, ch, zo, p.src); if (tri3) return t(...tri3);
    const a = Math.max(0, s0), b = Math.min(p.L, s1); ctx.bar(W((a + b) / 2, d / 2), b - a, d, p.u, ch, zo, p.src); if (Math.abs(s0) > 0.3) t(W(0, 0), W(s0 > 0 ? s0 : 0, d), W(s0, s0 > 0 ? 0 : d)); if (Math.abs(p.L - s1) > 0.3) t(W(p.L, 0), W(s1 < p.L ? s1 : p.L, d), W(s1, s1 < p.L ? 0 : d)); };
  for (const p of F) { if (!p.cls) continue; n[p.cls] += p.L; const W = (s, v) => [p.a[0] + p.u[0] * s + p.n[0] * v, p.a[1] + p.u[1] * s + p.n[1] * v];
    if (p.cls === "slide") { poly(p, LIP + 2.6, CH.KILL, 13); poly(p, LIP, CH.LIP, 15); continue; }
    poly(p, p.cls === "back" ? BAND / 2 : BAND, CH.KILL, 13); if (p.cls === "back") continue;
    const a = Math.max(0, mitre(p, TOOTH, 0)), b = Math.min(p.L, mitre(p, TOOTH, 1)), m = Math.floor((b - a) / STEP + 0.35); if (m < 1) continue; const w = (b - a) / m, fw = p.u[0] < -0.1 || (Math.abs(p.u[0]) <= 0.1 && p.u[1] > 0);   // they lean against the flight
    for (let i = 0; i < m; i++) { const s = a + i * w; tri([W(s + 0.8, TOOTH), W(s + w - 0.8, TOOTH), W(fw ? s + w - 0.8 : s + 0.8, 0.4)], CH.TEETH, 14, p.src); n.teeth++; } }
  n.slide = Math.round(n.slide / 30); n.kill = Math.round(n.kill / 30); return n;
}
module.exports = { faces, draw, stretches, tiles };

if (require.main === module) { const io = require("./io.js"), OL = require("./outline.js"), a = process.argv.slice(2), i = a.indexOf("--route"), GD = io.GD, level = io.readGdlvl(a[0]).level, info = q => GD.objInfo(q.id) || {};
  const r = i >= 0 ? a[i + 1] : a[0].replace(/\.gdlvl$/, ".planned.json"), run = GD.run(GD.makeWorld(level.objects, level.header), JSON.parse(require("fs").readFileSync(r, "utf8")).events), path = run.path || run, cells = new Set(), slopes = [];
  for (const q of level.objects) { const k = info(q).kind, c = Math.floor(q.x / 30), y = Math.floor(q.y / 30); if (q.props && (q.props[121] === "1" || q.props[134] === "1")) continue; if (k === "solid" && q.id !== 1755) cells.add(c + "," + y); else if (k === "slope") slopes.push({ c, r: y, flipX: q.flipX, flipY: q.flipY }); }
  const F = faces({ path, objs: level.objects, lps: OL.loops(cells, slopes), solidAt: OL.solidAt(cells, new Map(slopes.map(s => [s.c + "," + s.r, s]))) }), T = x => { let k = path.findIndex(s => s.x >= x); return ((k < 0 ? path.length : k) / 240).toFixed(1); };
  for (const w of stretches(path)) { const f = F.filter(p => p.cls && p.a[0] > w.a - 60 && p.a[0] < w.b + 60), L = c => Math.round(f.filter(p => p.cls === c).reduce((s, p) => s + p.L, 0) / 30); console.log(`wave ${T(w.a)}-${T(w.b)} s: ${L("slide")} blocks of slide, ${L("kill")} of kill`); for (const p of f) if (p.cls === "slide" && p.L > 45) console.log(`   slide at ${T(Math.min(p.a[0], p.b[0]))}-${T(Math.max(p.a[0], p.b[0]))} s, height ${Math.round(Math.min(p.a[1], p.b[1]))}${p.a[1] !== p.b[1] ? " (slope)" : p.u[0] > 0 ? " (under a block)" : " (floor)"}`); } }
