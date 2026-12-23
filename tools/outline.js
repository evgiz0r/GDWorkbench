// tools/outline.js -- structure outlines as ONE unbroken line, and the check for broken ones.
// usage: node tools/outline.js <level.gdlvl ...>     (check: outline lines that stop with nothing joining them, per spot)
//        require("./outline.js").loops(cells, slopes) / .inlines(loops, depths) for builders (tools/minimal.js crystal)
//
// Evgeni 2026-12-12 on RainbowRoad v5: "The connections of the outsides are not smooth on the structures. Should be
// consistent solid uninterupted lines across any strcuture". The old outline drew each cell run's side on its own, so a
// slope next to a block left a cut, concave corners left a gap of the inline's depth, and slopes had their own short lines.
// Here a structure is the union of its block cells and its 45-degree slope triangles; its boundary is traced as closed
// loops; every outline / inline is that loop offset inward by d with mitred corners, drawn as one rectangle per straight
// edge, each end stretched so the corner closes. A line runs through flats, slopes, steps and corners without a break.
const fs = require("fs");

const key = (x, y) => x + "," + y;

// one cell's solid shape in cell units, counter-clockwise (interior on the left of each edge)
function cellPoly(c, r, slope) {
  if (!slope) return [[c, r], [c + 1, r], [c + 1, r + 1], [c, r + 1]];
  // GD's unflipped 45-degree slope (1338): rising left to right, solid under it at the right (legs bottom + right)
  let p = [[0, 0], [1, 0], [1, 1]];
  if (slope.flipX) p = p.map(([x, y]) => [1 - x, y]);
  if (slope.flipY) p = p.map(([x, y]) => [x, 1 - y]);
  const area = p.reduce((s, [x, y], i) => { const [x2, y2] = p[(i + 1) % p.length]; return s + x * y2 - x2 * y; }, 0);
  if (area < 0) p.reverse();
  return p.map(([x, y]) => [c + x, r + y]);
}

// boundary loops of the union of cells (Set "c,r") and slopes ([{c, r, flipX, flipY}]), in units of cells.
// Each loop: [{a:[x,y], b:[x,y]}] straight edges (collinear unit edges merged), interior on the left.
function loops(cells, slopes = []) {
  const edges = new Map();   // "ax,ay>bx,by" -> [a, b]
  const add = poly => poly.forEach((a, i) => { const b = poly[(i + 1) % poly.length], k = key(...a) + ">" + key(...b), rk = key(...b) + ">" + key(...a);
    if (edges.has(rk)) edges.delete(rk); else edges.set(k, [a, b]); });
  const taken = new Set();
  for (const s of slopes) { const k = key(s.c, s.r); if (taken.has(k)) continue; taken.add(k); add(cellPoly(s.c, s.r, s)); }
  for (const k of cells) { if (taken.has(k)) continue; taken.add(k); const [c, r] = k.split(",").map(Number); add(cellPoly(c, r)); }
  const out = new Map(); for (const [k, e] of edges) { const s = key(...e[0]); if (!out.has(s)) out.set(s, []); out.get(s).push(k); }
  const ang = (a, b) => Math.atan2(b[1] - a[1], b[0] - a[0]), used = new Set(), res = [];
  for (const k0 of edges.keys()) { if (used.has(k0)) continue;
    const lp = []; let k = k0;
    while (k && !used.has(k)) { used.add(k); const e = edges.get(k); lp.push(e);
      const nx = (out.get(key(...e[1])) || []).filter(k2 => !used.has(k2));
      if (nx.length <= 1) { k = nx[0]; continue; }
      // a pinch (two structures touching at a corner): turn the most to the left (the interior's side), so each keeps its own loop
      const a0 = ang(...e); let best = null, bt = -9;
      for (const k2 of nx) { let t = ang(...edges.get(k2)) - a0; while (t <= -Math.PI) t += 2 * Math.PI; while (t > Math.PI) t -= 2 * Math.PI; if (t > bt) { bt = t; best = k2; } }
      k = best; }
    // merge collinear neighbours
    const m = [];
    for (const [a, b] of lp) { const l = m[m.length - 1];
      if (l && Math.abs(ang(l.a, l.b) - ang(a, b)) < 1e-9 && l.b[0] === a[0] && l.b[1] === a[1]) l.b = b; else m.push({ a, b }); }
    if (m.length > 1) { const f = m[0], l = m[m.length - 1];
      if (Math.abs(ang(l.a, l.b) - ang(f.a, f.b)) < 1e-9 && l.b[0] === f.a[0] && l.b[1] === f.a[1]) { f.a = l.a; m.pop(); } }
    res.push(m); }
  return res;
}

// a point inside the union? (cells / slopes as given to loops, coordinates in cells)
function solidAt(cells, slopeMap) {
  return (x, y) => { const c = Math.floor(x), r = Math.floor(y), k = key(c, r), s = slopeMap.get(k);
    if (s) { let u = x - c, v = y - r; if (s.flipX) u = 1 - u; if (s.flipY) v = 1 - v; return v < u; }
    return cells.has(k); };
}

// the loops offset inward by d (units, 30 a cell) with mitred corners. depths: [[d, thickness, tag], ...].
// opts.skip(edge) -> true: the edge draws no line and its neighbours meet the edge itself (a bottom on GD's ground), or
// the line opts.skipOff(d) inward of it (minimal.js: -d, so a side runs on down into the floor's own line at that depth).
// opts.solid(x, y) (cells): a depth is drawn round a loop only where every edge has 2d + 2 units of structure behind it.
// Returns [{x, y, len, th, rot, tag, edge}] rectangles (GD units; rot = GD's clockwise degrees).
function inlines(lps, depths0, opts = {}) {
  const S = 30, res = [], skip = opts.skip || (() => false);
  for (const lp of lps) { let depths = depths0;
    const E = lp.map(e => { const dx = e.b[0] - e.a[0], dy = e.b[1] - e.a[1], L = Math.hypot(dx, dy), u = [dx / L, dy / L];
      return { a: [e.a[0] * S, e.a[1] * S], b: [e.b[0] * S, e.b[1] * S], u, n: [-u[1], u[0]], L: L * S, skip: skip(e), src: e }; });
    for (const e of E) {   // how thick the structure is behind this edge (thinnest of 3 probes)
      e.thick = 999; if (!opts.solid) continue;
      for (const f of [0.5]) { const px = e.a[0] + (e.b[0] - e.a[0]) * f, py = e.a[1] + (e.b[1] - e.a[1]) * f; let t = 0.5;
        while (t < 120 && opts.solid((px + e.n[0] * t) / S, (py + e.n[1] * t) / S)) t += 1; e.thick = Math.min(e.thick, t); } }
    const N = E.length, mod = i => ((i % N) + N) % N;
    const off = (e, d) => e.skip ? (opts.skipOff ? opts.skipOff(d) : 0) : d;
    // where edge p's line at depth dp meets edge q's line at depth dq, and the turn between them
    const meet = (p, dp, q, dq) => { const P = [p.a[0] + p.n[0] * dp, p.a[1] + p.n[1] * dp], Q = [q.a[0] + q.n[0] * dq, q.a[1] + q.n[1] * dq];
      const den = p.u[0] * q.u[1] - p.u[1] * q.u[0]; if (Math.abs(den) < 1e-9) return [Q, 0, 0];
      const t = ((Q[0] - P[0]) * q.u[1] - (Q[1] - P[1]) * q.u[0]) / den;
      const turn = Math.acos(Math.max(-1, Math.min(1, p.u[0] * q.u[0] + p.u[1] * q.u[1])));
      // opts.blunt: at a tip sharper than a right angle the square ends stop where the two lines meet; stretched to the mitre their
      // inner corners stuck out through the other side as little spurs (the full Hellgate's wave teeth, 2026-12-23)
      return [[P[0] + p.u[0] * t, P[1] + p.u[1] * t], opts.blunt && den > 0 && turn > 1.8 ? 0 : turn, den]; };
    const seg = (A, B, e, ea, eb, th, tag) => { const len = (B[0] - A[0]) * e.u[0] + (B[1] - A[1]) * e.u[1];
      const L2 = len + ea + eb, sh = (eb - ea) / 2;
      return { x: (A[0] + B[0]) / 2 + e.u[0] * sh, y: (A[1] + B[1]) / 2 + e.u[1] * sh, len: L2, th, rot: +(-Math.atan2(e.u[1], e.u[0]) * 180 / Math.PI).toFixed(3), tag, edge: e, raw: len }; };
    const bar = (A, B, th, tag) => { const dx = B[0] - A[0], dy = B[1] - A[1], L = Math.hypot(dx, dy);   // a short connector, ends padded
      return { x: (A[0] + B[0]) / 2, y: (A[1] + B[1]) / 2, len: L + th, th, rot: +(-Math.atan2(dy, dx) * 180 / Math.PI).toFixed(3), tag, raw: L }; };
    // A THIN STRUCTURE KEEPS EVERY LINE (Evgeni 2026-12-12 on v7's roof bar: "the top structure, feels wierd, not consistent
    // with the bottom design"): a 1-row bar dropped its deepest line, so the lines left sat far apart round a small inner
    // frame while the floor showed its full tight stack. When the loop's thinnest part holds the whole stack at 60%+ of its
    // depths, the stack is pressed to fit (same count, same order, a little closer); only thinner necks drop lines.
    const dMax = Math.max(...depths.map(q => q[0])), mThick = Math.min(...E.filter(e => !e.skip).map(e => e.thick));
    const sq = mThick < 2 * dMax + 2 ? (mThick - 2) / (2 * dMax) : 1;
    if (sq < 1 && sq >= (opts.minSqueeze ?? 0.6)) depths = depths.map(([d, th, tag]) => [d * sq, th * Math.max(0.8, sq), tag]);
    const fits = depths.map(([d]) => E.map(e => e.skip || e.thick >= 2 * d + 2));
    depths.forEach(([d, th, tag], k) => {
      const ok = fits[k];
      // a depth runs round the whole loop when it fits everywhere. Where the structure is too thin for it (a 1-cell lip),
      // it stops -- but never as a loose end: it turns into the next shallower line there (the nested frames merge, as
      // a frame inside a frame does at a narrow neck). So the top of a structure keeps its inlines even when some far part
      // of it is thin (Evgeni 2026-12-12 on v7: "The top lines ... miss some of the lines the bottom has").
      const outer = i => { for (let j = k - 1; j >= 0; j--) if (fits[j][i]) return depths[j][0]; return 0; };   // the next shallower depth drawn on edge i
      if (ok.every(Boolean)) {
        const C = E.map((_, i) => meet(E[mod(i - 1)], off(E[mod(i - 1)], d), E[i], off(E[i], d)));
        const segs = []; let folded = false;
        E.forEach((e, i) => { if (e.skip) return; const [A, ta] = C[i], [B, tb] = C[mod(i + 1)];
          const g = seg(A, B, e, th / 2 * Math.tan(ta / 2), th / 2 * Math.tan(tb / 2), th, tag); if (g.raw < 2) folded = true; segs.push(g); });
        if (!folded) res.push(...segs);
        return; }
      if (!ok.some(Boolean)) return;
      // runs of edges the depth fits, each closed onto the shallower line at both ends
      const s0 = ok.findIndex(v => !v);
      for (let i = 1; i <= N; i++) { const a = mod(s0 + i); if (!ok[a] || ok[mod(a - 1)]) continue;
        let b = a; while (ok[mod(b + 1)] && mod(b + 1) !== a) b = mod(b + 1);
        const run = []; for (let j = a; ; j = mod(j + 1)) { run.push(j); if (j === b) break; }
        if (run.every(j => E[j].skip)) continue;
        const segs = [], extra = []; let folded = false;
        const endAt = (j, side) => {   // side -1: the run's start (edge j-1 outside), +1: its end (edge j+1 outside)
          const p = side < 0 ? E[mod(j - 1)] : E[mod(j + 1)], q = E[j], dp = outer(side < 0 ? mod(j - 1) : mod(j + 1));
          const [X, t, den] = side < 0 ? meet(p, off(p, dp), q, off(q, d)) : meet(q, off(q, d), p, off(p, dp));
          const convex = side < 0 ? den > 1e-9 : den > 1e-9;
          if (convex) return [X, th / 2 * Math.tan(t / 2) + th / 2];
          // a concave turn (or straight on): the deep line stops where the shallower corner is, and a short bar joins them
          const [Y] = side < 0 ? meet(p, off(p, dp), q, off(q, dp)) : meet(q, off(q, dp), p, off(p, dp));
          const Z = [Y[0] + q.n[0] * (off(q, d) - off(q, dp)), Y[1] + q.n[1] * (off(q, d) - off(q, dp))];
          if (dp < d - 0.5) extra.push(bar(Y, Z, th, tag));
          return [Z, th / 2]; };
        run.forEach((j, n) => { const e = E[j]; if (e.skip) return;
          const [A, ea] = n === 0 ? endAt(j, -1) : (r => [r[0], th / 2 * Math.tan(r[1] / 2)])(meet(E[mod(j - 1)], off(E[mod(j - 1)], d), e, off(e, d)));
          const [B, eb] = n === run.length - 1 ? endAt(j, 1) : (r => [r[0], th / 2 * Math.tan(r[1] / 2)])(meet(e, off(e, d), E[mod(j + 1)], off(E[mod(j + 1)], d)));
          const g = seg(A, B, e, ea, eb, th, tag); if (g.raw < 2) folded = true; segs.push(g); });
        const total = segs.reduce((t, g) => t + g.raw, 0);
        if (!folded && total >= 45) res.push(...segs, ...extra);
      }
    });
  }
  return res;
}

// ---- the check: is every outline line joined at both ends?
// The outline channels (default: minimal.js crystal's EDGE 856, LINE 860, IN2 879, IN3 880; opts.channels for others): each
// thin 211 line on them must meet another line of its channel at both ends (its end point inside one, or one within 1.5
// units past it). An end that meets nothing is a cut: BROKEN, with where it is. Lines are an outline only near a structure
// (within 20 units of a block or slope cell), so patterns on those channels further in are not counted.
function check(level, GD, opts = {}) {
  const CHS = new Set(opts.channels || [856, 860, 879, 880]);
  const info = q => GD.objInfo(q.id) || {}, cellOf = q => [Math.round(q.x / 30 - 0.5), Math.round(q.y / 30 - 0.5)];
  const hid = q => q.props && (q.props[121] === "1" || q.props[134] === "1");
  const cells = new Set(), slopes = new Map();
  for (const q of level.objects) { const k = info(q).kind;
    if (k === "solid" && q.id !== 1755 && !hid(q)) cells.add(cellOf(q).join(","));
    else if (k === "slope") { const [c, r] = cellOf(q); slopes.set(c + "," + r, { flipX: !!q.flipX, flipY: !!q.flipY }); } }
  const solid = solidAt(cells, slopes);
  const nearEdge = (x, y) => { let inS = false, outS = false;
    for (const [dx, dy] of [[0, 0], [20, 0], [-20, 0], [0, 20], [0, -20], [14, 14], [-14, 14], [14, -14], [-14, -14]]) { if (solid((x + dx) / 30, (y + dy) / 30)) inS = true; else outS = true; }
    return inS && outS; };
  const lines = level.objects.filter(q => q.id === 211 && CHS.has(+((q.props || {})[21]))).map(q => { const p = q.props || {}, sc = +p[32] || 1;
    const w = (+p[128] || 1) * sc * 30, h = (+p[129] || 1) * sc * 30, a = -(q.rot || 0) * Math.PI / 180, long = w >= h;
    const u = long ? [Math.cos(a), Math.sin(a)] : [-Math.sin(a), Math.cos(a)], L = Math.max(w, h), T = Math.min(w, h);
    return { x: q.x, y: q.y, ch: +p[21], u, L, T, c: Math.cos(a), s: Math.sin(a), hx: w / 2, hy: h / 2 }; }).filter(l => l.T <= 4 && l.L >= 3);
  const grid = new Map(), G = 60;
  for (const l of lines) { const span = Math.ceil(l.L / 2 / G) + 1, gx = Math.floor(l.x / G), gy = Math.floor(l.y / G);
    for (let i = -span; i <= span; i++) for (let j = -span; j <= span; j++) { const k = (gx + i) + "," + (gy + j); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(l); } }
  const inside = (l, x, y, pad) => { const dx = x - l.x, dy = y - l.y, uu = dx * l.c + dy * l.s, vv = -dx * l.s + dy * l.c; return Math.abs(uu) <= l.hx + pad && Math.abs(vv) <= l.hy + pad; };
  const gaps = [];
  const tested = lines.filter(l => nearEdge(l.x, l.y));   // every line can join; only lines along a structure are tested
  for (const l of tested) for (const sg of [-1, 1]) {
    const ex = l.x + sg * l.u[0] * l.L / 2, ey = l.y + sg * l.u[1] * l.L / 2;
    const near = grid.get(Math.floor(ex / G) + "," + Math.floor(ey / G)) || [];
    const ok = near.some(m => m !== l && [0, 0.75, 1.5].some(t => inside(m, ex + sg * l.u[0] * t, ey + sg * l.u[1] * t, Math.max(0.4, l.T * 0.6))));
    if (!ok) gaps.push({ x: +ex.toFixed(0), y: +ey.toFixed(0), ch: l.ch }); }
  return { lines: tested.length, outlined: tested.length > 20, gaps };
}

// slopes boxed in on both open sides (Evgeni 2026-12-12, RainbowRoad v12: "a wierd artifact on the structure" -- a slope set in a
// floor with blocks over and beside it left a triangle HOLE inside the structure, which the outline traced as its own loop of
// nested triangles). Such a slope is drawn as a full block: the pocket can't be reached, so nothing about play changes.
// slopes [{c, r, flipX, flipY}], isSolid(c, r) -> true where a block is. Returns the boxed-in ones.
function boxedSlopes(slopes, isSolid) {
  return slopes.filter(sl => { const dx = sl.flipX ? 1 : -1, dy = sl.flipY ? -1 : 1;   // the open legs: above (below if flipY), left (right if flipX)
    return isSolid(sl.c, sl.r + dy) && isSolid(sl.c + dx, sl.r); });
}
module.exports = { loops, inlines, solidAt, check, cellPoly, boxedSlopes };

if (require.main === module) {
  const files = process.argv.slice(2); if (!files.length) { console.log(fs.readFileSync(__filename, "utf8").split("\n").slice(1, 3).join("\n")); process.exit(1); }
  const io = require("./io.js");
  for (const f of files) { const L = io.readGdlvl(f).level, r = check(L, io.GD);
    if (!r.outlined) { console.log(`${f}: no outline lines on the outline channels -- skipped`); continue; }
    console.log(`${f}: ${r.lines} outline lines, ${r.gaps.length} BROKEN ends`);
    for (const g of r.gaps.slice(0, 12)) console.log(`   BROKEN block ${(g.x / 30).toFixed(1)}, row ${(g.y / 30).toFixed(1)} (channel ${g.ch}): the line stops, nothing joins it`); }
}
