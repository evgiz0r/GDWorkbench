// tools/looks/kit.js -- what every look in tools/looks/ draws with: the level read as shapes (structures, spikes, saws, smooth
// walls, landings), and pieces that stay inside those shapes. A look (tools/looks/<name>.js) only says how things are drawn.
//   require("./kit.js").dress(level, { GD, events, sections: [{x0, x1, look, seed}], beats, period }) -> { objects, header, notes }
// The command, the list of looks and the options: tools/lookdress.js. How to write a look: LOOKS.md.
//
// The section context `S` a look gets:
//   S.x0 S.x1 S.t0 S.t1 S.mode S.R (seeded random)  S.period  S.beats (level seconds)  S.xOfT(t) S.tOfX(x)
//   S.comps    structures of the section: { rects [x0,y0,x1,y1], tris [3 points], cells, x0 y0 x1 y1, floating, has(c,r), depth(c,r) }
//   S.edges    straight boundary runs: { a, b, n (out of the structure), len, side: "top" | "bottom" | "left" | "right" | "slope", comp }
//   S.spikes   { x, y, s, rot, base [x,y], u [along the base], v [to the tip] }   S.spikeRuns  the same in rows that touch
//   S.saws     { x, y, r }      S.curves  smooth walls: { pts, n (out), side }      S.lands / S.jumps  { t, x, y, side, a, b }
//   drawing (all in level units, colours by name from the look's palette):
//   S.box(x0,y0,x1,y1,ch,z,zo,o)  S.poly(points,ch,z,zo,o)  S.bar(x0,y0,x1,y1,thick,ch,z,zo,o)  S.grad(x0,y0,x1,y1,solidSide,ch,z,zo,o)
//   S.disk(x,y,r,ch,z,zo,o)  S.cog(x,y,r,teeth,ch,z,zo,o)
//   S.clip(comp, points, ch, z, zo, o)    a polygon cut to the structure, so a pattern fills it and never pokes out
//   S.lines([[depth, thickness, ch, z, zo]])   unbroken lines round every structure, `depth` units in from its edge
//   curve.fits(i, d)  is there room d units behind point i of a smooth wall (inside a sharp bend there is not)
//   S.strip(curve, d0, d1, ch, z, zo, o)  a band along a smooth wall, d0..d1 units in from its surface
//   S.layer(par, z, fn)   far scenery that keeps `par` of the player's speed (1 = stands still on screen); fn(a, b, put) draws
//                         from x = a to b, which is exactly as much as the section will show
//   movement: S.chase({n, w, secs, dir}) -> run(x), the group that lights the stripe at x  S.rock(group, deg, secs)  S.group()  S.t(trigger)  S.T (tools/effects.js T)  S.spin(group, degPerSecond)  S.near(group, {len, dx, dy | push})
"use strict";
const K = require("../scenekit.js"), OL = require("../outline.js"), SV = require("../svg2gd.js"), { T } = require("../effects.js"), { tuckEnd } = require("../islandkit.js");
const TPS = 240, U = 30, DOWN = 9, r3 = v => +(+v).toFixed(3);
const Z = { B5: -5, B4: -3, B3: -1, B2: 1, B1: 3, T1: 5, T2: 7, T3: 9, T4: 11 };
const FLAT = new Set([211, 693, 1764, 1293, 85, 86, 87]);
const mix = (a, b, k) => a.map((v, i) => Math.round(v + (b[i] - v) * k));

// Sutherland-Hodgman: a convex polygon cut by a convex counter-clockwise one
function clipPoly(P, Q) {
  let out = P;
  for (let i = 0; i < Q.length && out.length; i++) {
    const a = Q[i], b = Q[(i + 1) % Q.length], ex = b[0] - a[0], ey = b[1] - a[1], side = p => ex * (p[1] - a[1]) - ey * (p[0] - a[0]), inp = out; out = [];
    for (let j = 0; j < inp.length; j++) { const p = inp[j], q = inp[(j + 1) % inp.length], sp = side(p), sq = side(q);
      if (sp >= -1e-6) out.push(p);
      if ((sp > 1e-6 && sq < -1e-6) || (sp < -1e-6 && sq > 1e-6)) { const k = sp / (sp - sq); out.push([p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k]); } }
  }
  return out;
}
const area = P => P.reduce((s, p, i) => { const q = P[(i + 1) % P.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) / 2;
const SEAM_AREA = 260, BIG = 30, CUT = [170, 340];
// the seams inside a polygon cut into pieces: edges of the pieces that are not its own outline, and the height each triangle is halved along
function seams(P, ps) {
  const on = (p, a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); return Math.abs((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])) < 0.05 * l; }, out = [], seen = new Set(), id = p => p.map(v => v.toFixed(1)).join();
  for (const q of ps) { if (!q.tri) continue; const t = q.tri;
    for (let i = 0; i < 3; i++) { const a = t[i], b = t[(i + 1) % 3], k = [id(a), id(b)].sort().join("|"); if (seen.has(k)) continue; seen.add(k);
      if (!P.some((p, j) => { const n = P[(j + 1) % P.length]; return on(a, p, n) && on(b, p, n); })) out.push([a, b]); }
    const l = [0, 1, 2].map(i => Math.hypot(t[i][0] - t[(i + 1) % 3][0], t[i][1] - t[(i + 1) % 3][1])), i = l.indexOf(Math.max(...l)), a = t[i], b = t[(i + 1) % 3], c = t[(i + 2) % 3];
    const k = ((c[0] - a[0]) * (b[0] - a[0]) + (c[1] - a[1]) * (b[1] - a[1])) / (l[i] * l[i]), f = [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
    if (Math.min(Math.hypot(f[0] - a[0], f[1] - a[1]), Math.hypot(f[0] - b[0], f[1] - b[1])) > 0.5 && l[(i + 1) % 3] ** 2 + l[(i + 2) % 3] ** 2 - l[i] ** 2 < -1) out.push([c, f]); }
  return out;
}
// an outline with a dent (a harpoon's barbs) as triangles; a convex one as it is. `pieces` only cuts convex outlines right
function convex(P) {
  const n = P.length, cr = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  if (n < 4 || P.every((p, i) => cr(p, P[(i + 1) % n], P[(i + 2) % n]) >= -0.02 * Math.hypot(P[(i + 1) % n][0] - p[0], P[(i + 1) % n][1] - p[1]))) return [P];
  const Q = P.slice(), out = [];
  while (Q.length > 3) { let k = Q.findIndex((b, i) => { const a = Q[(i + Q.length - 1) % Q.length], c = Q[(i + 1) % Q.length]; return cr(a, b, c) > 1e-6 && !Q.some(p => p !== a && p !== b && p !== c && cr(a, b, p) >= 0 && cr(b, c, p) >= 0 && cr(c, a, p) >= 0); });
    if (k < 0) break; out.push([Q[(k + Q.length - 1) % Q.length], Q[k], Q[(k + 1) % Q.length]]); Q.splice(k, 1); }
  out.push(Q); return out;
}
const ccw = P => area(P) < 0 ? P.slice().reverse() : P;

// ---------------------------------------------------------------- the level as shapes
// hazards that are lower than a whole block: height, and how far the centre stands over the foot (GD's pit spikes, the medium spike)
const LOW = { 9: [14, 2], 103: [20, 9] };
function read(level, o) {
  const GD = o.GD, objs = level.objects, info = q => GD.objInfo(q.id) || {};
  const run = GD.run(GD.makeWorld(objs, level.header), o.events || []), path = run.path || run, X = path.map(s => s.x);
  const tOfX = x => { let lo = 0, hi = X.length - 1; if (X[hi] < x) return hi / TPS + (x - X[hi]) / 311.58; while (lo < hi) { const m = (lo + hi) >> 1; if (X[m] >= x) hi = m; else lo = m + 1; } return lo / TPS; };
  const yOfX = x => (path[Math.min(path.length - 1, Math.round(tOfX(x) * TPS))] || {}).y || 0;
  const xOfT = t => { const k = Math.round(t * TPS); return k < X.length ? X[Math.max(0, k)] : X[X.length - 1] + (k - X.length) / TPS * 311.58; };
  const off = q => q.props && (q.props[121] === "1" || q.props[134] === "1"), key = (c, r) => c + "," + r, cell = q => [Math.floor(q.x / U), Math.floor(q.y / U)];
  const blocks = objs.filter(q => info(q).kind === "solid" && q.id !== 1755 && !off(q)), slopes = objs.filter(q => info(q).kind === "slope" && !off(q));
  // blocks a look draws at their own size (o.thin: half slabs) or not at all as a structure (o.bed: a hidden floor under a pit)
  const thin = o.thin ? blocks.filter(o.thin) : [], notCell = new Set([...thin, ...(o.bed ? blocks.filter(o.bed) : [])]), thins = [];
  for (const q of thin.slice().sort((a, b) => a.y - b.y || a.x - b.x)) { const h = (info(q).hit || info(q)).h || 14, l = thins[thins.length - 1], b = { x0: q.x - 15, x1: q.x + 15, y0: q.y - h / 2, y1: q.y + h / 2 };
    if (l && Math.abs(l.y0 - b.y0) < 1 && Math.abs(l.x1 - b.x0) < 2) l.x1 = b.x1; else thins.push(b); }
  const cells = new Set(blocks.filter(b => !notCell.has(b)).map(b => key(...cell(b)))), sl = [];
  for (const b of slopes) { const [c, r] = cell(b); if (!cells.has(key(c, r))) sl.push({ c, r, flipX: !!b.flipX, flipY: !!b.flipY }); }
  const boxed = OL.boxedSlopes(sl, (c, r) => cells.has(key(c, r))); for (const s of boxed) cells.add(key(s.c, s.r));
  const slo = sl.filter(s => !boxed.includes(s));
  // what stands on the ground runs on down out of the view (no level is played on GD's own ground)
  for (const k of [...cells]) { const [c, r] = k.split(",").map(Number); if (r === 0 || (o.floor && r === -1)) for (let q = 1; q <= DOWN; q++) cells.add(key(c, -q)); }
  // a ceiling laid as one row of blocks (o.roof) goes on up out of the view
  if (o.roof) for (const b of blocks.filter(o.roof)) { const [c, r] = cell(b); for (let q = 1; q <= 5; q++) cells.add(key(c, r + q)); }
  for (const s of slo) if (s.r === 0 && !s.flipY) for (let q = 1; q <= DOWN; q++) cells.add(key(s.c, -q));
  const spikes = [], saws = [], hazards = [];
  for (const q of objs) { const d = info(q); if (d.kind !== "hazard" || off(q) || (q.props && q.props[135] === "1")) continue; const s = +((q.props && (q.props[128] || q.props[32])) || 1);
    hazards.push(q);
    if (d.shape === "saw") saws.push({ x: q.x, y: q.y, r: d.r * s, o: q });
    else { const a = (q.rot || 0) * Math.PI / 180, f = q.flipY ? -1 : 1, v = [Math.sin(a) * f, Math.cos(a) * f], u = [v[1], -v[0]]; const sz = LOW[q.id], h = sz ? sz[0] : d.hit && d.hit.h <= 7 ? 15 : 30, to = sz ? sz[1] : h / 2;
      spikes.push({ x: q.x, y: q.y, s, rot: q.rot || 0, u, v, w: U * s, h: h * s, base: [q.x - v[0] * to * s, q.y - v[1] * to * s], o: q }); } }
  // smooth walls (tools/smoothfly.js): the chain of edge pieces (channel 891), the solid on the side its fill (890) lies
  const by = ch => objs.filter(q => q.id === 211 && q.props && +q.props[21] === ch), fill = by(890), curves = [];
  for (const q of by(891).sort((a, b) => a.x - b.x)) { const L = +(q.props[128] || 1) * U / 2, a = -(q.rot || 0) * Math.PI / 180, p0 = [q.x - Math.cos(a) * L, q.y - Math.sin(a) * L], p1 = [q.x + Math.cos(a) * L, q.y + Math.sin(a) * L];
    const c = curves.find(c => { const e = c.pts[c.pts.length - 1]; return Math.hypot(e[0] - p0[0], e[1] - p0[1]) < 13; });
    if (c) { const e = c.pts[c.pts.length - 1]; c.pts[c.pts.length - 1] = [(e[0] + p0[0]) / 2, (e[1] + p0[1]) / 2]; c.pts.push(p1); } else curves.push({ pts: [p0, p1] }); }
  for (const c of curves) { let up = 0; for (const [x, y] of c.pts) for (const f of fill) if (Math.abs(f.x - x) < 14 && Math.abs(f.y - y) < 80) up += f.y > y ? 1 : -1; c.roof = up > 0; }
  // even points along every wall (12 units), so that what a look draws point by point leaves no gap on a long straight piece
  for (const c of curves) { const P = c.pts, D = [0]; for (let i = 1; i < P.length; i++) D.push(D[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); const L = D[D.length - 1], n = Math.max(2, Math.round(L / 12)), out = []; for (let k = 0, i = 0; k <= n; k++) { const d = L * k / n; while (i < P.length - 2 && D[i + 1] < d) i++; const q = (d - D[i]) / (D[i + 1] - D[i] || 1); out.push([P[i][0] + (P[i + 1][0] - P[i][0]) * q, P[i][1] + (P[i + 1][1] - P[i][1]) * q]); } c.pts = out; }
  // a wall that begins or ends inside a block shows its edge over the block's drawing: cut those points off (one stays, just inside)
  const inBlock = ([x, y]) => cells.has(key(Math.floor(x / U), Math.floor(y / U)));
  for (const c of curves) { while (c.pts.length > 3 && inBlock(c.pts[0]) && inBlock(c.pts[1])) c.pts.shift(); while (c.pts.length > 3 && inBlock(c.pts[c.pts.length - 1]) && inBlock(c.pts[c.pts.length - 2])) c.pts.pop(); }
  const smooth = objs.filter(q => q.props && [890, 891, 892].includes(+q.props[21]));
  // where the player lands and takes off
  const lands = [], jumps = [];
  for (let i = 1; i < path.length; i++) { const a = path[i - 1], b = path[i]; if (/ship|wave|swing|ufo/.test(b.mode)) continue;
    if (!a.grounded && b.grounded) lands.push({ t: i / TPS, x: b.x, y: b.y - 15 * b.grav, side: b.grav > 0 ? 1 : -1, air: lands.length || jumps.length ? i / TPS - (jumps.length ? jumps[jumps.length - 1].t : 0) : 0 });
    if (a.grounded && !b.grounded) jumps.push({ t: i / TPS, x: a.x, y: a.y - 15 * a.grav, side: a.grav > 0 ? 1 : -1, press: Math.abs(b.vy) > 3 }); }
  return { GD, objs, path, tOfX, xOfT, yOfX, cells, slopes: slo, sloAt: new Map(slo.map(s => [key(s.c, s.r), s])), blocks, thins, slopeObjs: slopes, spikes, saws, hazards, curves, smooth, lands, jumps, key, endX: X[X.length - 1], info };
}

// a convex polygon (counter-clockwise) as the fewest GD shapes: a fan of triangles from its best corner (a triangle = one right triangle,
// or two), or slabs across one of its edges' directions (a rectangle + a right triangle on each slanted end). -> [{sq} | {tri}]
const rights = t => { const d = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2, l = [d(t[1], t[2]), d(t[2], t[0]), d(t[0], t[1])].sort((a, b) => a - b); return Math.abs(l[0] + l[1] - l[2]) < 2e-3 * l[2] ? 1 : 2; };
function pieces(P) {
  let best = null, n = P.length; const offer = (cost, list) => { if (!best || cost < best.cost) best = { cost, list }; };
  for (let k = 0; k < (n > 3 ? n : 1); k++) { const l = []; let cost = 0; for (let i = 1; i + 1 < n; i++) { const t = [P[k], P[(k + i) % n], P[(k + i + 1) % n]]; if (area(t) < 0.05) continue; cost += rights(t); l.push({ tri: t }); } offer(cost, l); }
  if (n > 3) for (let k = 0; k < n; k++) { const a = P[k], b = P[(k + 1) % n], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 0.5) continue;
    for (const d of [[(b[0] - a[0]) / L, (b[1] - a[1]) / L], [-(b[1] - a[1]) / L, (b[0] - a[0]) / L]]) { const e = [-d[1], d[0]], Q = P.map(p => [p[0] * d[0] + p[1] * d[1], p[0] * e[0] + p[1] * e[1]]), ss = Q.map(q => q[0]).sort((x, y) => x - y).filter((v, i, z) => !i || v - z[i - 1] > 0.05), back = (u, v) => [d[0] * u + e[0] * v, d[1] * u + e[1] * v];
      const cut = s => { let lo = Infinity, hi = -Infinity; for (let i = 0; i < n; i++) { const p = Q[i], q = Q[(i + 1) % n]; if ((p[0] - s) * (q[0] - s) > 0 || p[0] === q[0]) continue; const v = p[1] + (q[1] - p[1]) * (s - p[0]) / (q[0] - p[0]); lo = Math.min(lo, v); hi = Math.max(hi, v); } return [lo, hi]; };
      let cost = 0, ok = true; const l = []; for (let i = 0; ok && i + 1 < ss.length; i++) { const s0 = ss[i], s1 = ss[i + 1], w = s1 - s0, m0 = cut(s0 + w * 0.25), m1 = cut(s0 + w * 0.75), ex = j => [m0[j] - (m1[j] - m0[j]) / 2, m1[j] + (m1[j] - m0[j]) / 2], [l0, l1] = ex(0), [u0, u1] = ex(1), lo = Math.max(l0, l1), hi = Math.min(u0, u1);
        if (hi - lo < -0.05) { ok = false; break; } if (hi - lo > 0.05) { cost += Math.ceil(w / 150) * Math.ceil((hi - lo) / 150); l.push({ sq: [back(s0, (lo + hi) / 2), back(s1, (lo + hi) / 2), hi - lo] }); if (hi - lo > 150) ok = false; }
        if (Math.abs(l0 - l1) > 0.08) { cost++; l.push({ tri: [back(s0, l0), back(s1, l1), l0 < l1 ? back(s0, l1) : back(s1, l0)] }); }
        if (Math.abs(u0 - u1) > 0.08) { cost++; l.push({ tri: [back(s0, u0), back(s1, u1), u0 > u1 ? back(s0, u1) : back(s1, u0)] }); } }
      if (ok) offer(cost, l); } }
  return best.list;
}

// ---------------------------------------------------------------- one section
function dress(level, o) {
  const W = read(level, o), GD = W.GD, out = [], notes = [], { key, tOfX, xOfT, yOfX } = W, used = new Set(), usedCh = new Set();
  for (const q of W.objs) { const p = q.props || {}; for (const k of ["57"]) for (const g of String(p[k] || "").split(".")) if (g) used.add(+g); for (const k of ["51", "71"]) if (p[k]) used.add(+p[k]); for (const k of ["21", "22", "23"]) if (p[k]) usedCh.add(+p[k]); }
  let g0 = o.group0 || 4001, c0 = o.ch0 || 300; const group = () => { while (used.has(g0)) g0++; if (g0 > 8899) throw new Error("looks: groups past 8899"); return g0++; }, channel = () => { while (usedCh.has(c0)) c0++; if (c0 > 699) throw new Error("looks: colour channels past 699"); return c0++; };
  const secs = o.sections.map((s, i, a) => Object.assign({}, s, { x0: i ? s.x0 : -900, x1: i === a.length - 1 ? W.endX + 1500 : a[i + 1].x0 }));
  // the heights the camera shows at each column (the player within ~2/3 of a screen of it), by the level's zooms
  const zooms = W.objs.filter(q => q.id === 1913).map(q => ({ x: q.x, z: +(q.props[371] || 1) })).sort((a, b) => a.x - b.x), CW = 60, lo = new Map(), hi = new Map();
  for (let i = 0; i < W.path.length; i += 6) { const s = W.path[i]; let zm = 1; for (const q of zooms) if (q.x <= s.x) zm = Math.min(1, q.z); const half = 330 / zm, up = 235 / zm; for (let c = Math.floor((s.x - half) / CW); c <= (s.x + half * 1.35) / CW; c++) { if (!(lo.get(c) <= s.y - up)) lo.set(c, s.y - up); if (!(hi.get(c) >= s.y + up)) hi.set(c, s.y + up); } }
  const seen2 = (x, y, half) => { for (let c = Math.floor((x - half) / CW); c <= Math.floor((x + half) / CW); c++) if (lo.has(c) && y + half > lo.get(c) && y - half < hi.get(c)) return true; return false; };
  const isSolid = OL.solidAt(W.cells, W.sloAt), loops = OL.loops(W.cells, W.slopes);
  // the drawn originals: hidden by one group (their hitboxes stay), and every look draws them again
  const hide = group(), addG = (q, g) => { q.props = q.props || {}; q.props[57] = q.props[57] ? q.props[57] + "." + g : "" + g; };
  for (const q of [...W.blocks, ...W.slopeObjs, ...W.hazards, ...W.smooth]) addG(q, hide);
  out.push(T.alpha(-2, hide, 0, 0), T.hideGameUI(-2));
  const chans = {}, colourTrigs = [];
  secs.forEach((sec, si) => {
    const look = typeof sec.look === "string" ? require("./" + sec.look + ".js") : sec.look; if (!look) return;
    const inX = x => x >= sec.x0 && x < sec.x1, R = K.rng(sec.seed || 7 + si * 31), names = {}, n0 = out.length;
    const pals = look.palettes.map(p => typeof p === "function" ? p(mix) : p), pal = pals[(sec.palette || 0) % pals.length];
    const ch = n => { if (typeof n === "number") return n; if (!pal[n]) throw new Error(`look ${look.name}: no colour "${n}"`); if (!names[n]) { names[n] = channel(); const d = Array.isArray(pal[n]) ? { rgb: pal[n] } : pal[n]; chans[names[n]] = Object.assign({}, d, { rgb: d.rgb.map(v => Math.max(0, Math.min(255, Math.round(v)))) }); } return names[n]; };
    let sink = out; const put = (id, x, y, a) => { const q = K.obj(id, x, y, a); sink.push(q); return q; };
    const A = (c, z, zo, a = {}) => Object.assign({ ch: ch(c), z: Z[z] != null ? Z[z] : z, zo: zo || 0 }, a.g ? { groups: [].concat(a.g) } : {}, a.hsv ? { hsv: a.hsv } : {}, a.props ? { props: a.props } : {});
    const S = { W, GD, K, T, R, mix, sec, look, x0: sec.x0, x1: sec.x1, period: o.period, path: W.path, tOfX, xOfT, group, ch, isSolid,
      mode: (W.path[Math.round(Math.min(W.path.length - 1, (tOfX(Math.max(0, sec.x0)) + tOfX(sec.x1)) / 2 * TPS))] || {}).mode };
    S.t0 = Math.max(0, tOfX(Math.max(0, sec.x0))); S.t1 = tOfX(sec.x1); S.beats = (o.beats || []).filter(t => t >= S.t0 - 0.01 && t < S.t1);
    const solidCol = c => { const d = chans[ch(c)]; return !d || (!d.blend && (d.opacity == null || d.opacity >= 1)); };
    S.t = q => { for (const e of [].concat(q)) sink.push(e); };
    S.box = (x0, y0, x1, y1, c, z, zo, a) => { if (x1 < x0) [x0, x1] = [x1, x0]; if (y1 < y0) [y0, y1] = [y1, y0]; const nx = Math.max(1, Math.ceil((x1 - x0) / 150)), ny = Math.max(1, Math.ceil((y1 - y0) / 150)), w = (x1 - x0) / nx, h = (y1 - y0) / ny;
      if (w < 0.05 || h < 0.05) return; const lap = solidCol(c) ? 1 : 0;
      for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) put(211, x0 + (i + 0.5) * w, y0 + (j + 0.5) * h, Object.assign(A(c, z, zo, a), { sx: r3((w + (nx > 1 ? lap : 0)) / U), sy: r3((h + (ny > 1 ? lap : 0)) / U) })); };
    S.bar = (x0, y0, x1, y1, th, c, z, zo, a) => { const L = Math.hypot(x1 - x0, y1 - y0); if (L < 0.2) return; const n = Math.ceil(L / 150), rot = -Math.atan2(y1 - y0, x1 - x0) * 180 / Math.PI;
      for (let i = 0; i < n; i++) put(211, x0 + (x1 - x0) * (i + 0.5) / n, y0 + (y1 - y0) * (i + 0.5) / n, Object.assign(A(c, z, zo, a), { sx: r3(L / n / U), sy: r3(th / U), rot })); };
    S.poly = (P, c, z, zo, a = {}) => { P = ccw(P.filter((p, i) => { const q = P[(i + 1) % P.length]; return Math.hypot(p[0] - q[0], p[1] - q[1]) > 0.05; })); if (P.length < 3 || area(P) < (a.min || 0.6)) return;
      if (P.length === 4) { const e = P.map((p, i) => { const q = P[(i + 1) % 4]; return [q[0] - p[0], q[1] - p[1]]; }), dot = (p, q) => p[0] * q[0] + p[1] * q[1], l = e.map(v => Math.hypot(...v));
        if (Math.abs(dot(e[0], e[1])) < 1e-3 * l[0] * l[1] + 1e-6 && Math.abs(dot(e[1], e[2])) < 1e-3 * l[1] * l[2] + 1e-6 && Math.abs(l[0] - l[2]) < 1e-2) { const m = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], s = m(P[0], P[3]), f = m(P[1], P[2]);
          if (Math.abs(e[0][1]) < 1e-3 || Math.abs(e[0][0]) < 1e-3) { const xs = P.map(p => p[0]), ys = P.map(p => p[1]); return S.box(Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys), c, z, zo, a); }
          if (l[1] > l[0]) { const p = m(P[0], P[1]), q = m(P[3], P[2]); return S.bar(p[0], p[1], q[0], q[1], l[0], c, z, zo, a); }
          return S.bar(s[0], s[1], f[0], f[1], l[1], c, z, zo, a); } }
      const cv = convex(P); if (cv.length > 1) { for (const q of cv) S.poly(q, c, z, zo, a); if (process.env.LOOKS_DENTS) console.log("dent", look.name, c, P.length); return; }
      // GD stops drawing an object once its centre leaves the view, so a wide face would pop at the screen's edge: cut it into narrower ones
      // that overlap by a unit (a see-through face stays whole: an overlap would show as a line)
      if (solidCol(c) && !a.whole) for (const [i, max] of [[0, CUT[0]], [1, CUT[1]]]) { const v = P.map(p => p[i]), lo = Math.min(...v), hi = Math.max(...v), n = Math.ceil((hi - lo - 2.5) / max); if (n < 2) continue;
        const o = [Math.min(...P.map(p => p[1 - i])) - 1, Math.max(...P.map(p => p[1 - i])) + 1], w = (hi - lo) / n; for (let k = 0; k < n; k++) { const s = lo + k * w - (k ? 0.5 : 1), f = lo + (k + 1) * w + (k < n - 1 ? 0.5 : 1); S.poly(clipPoly(P, i ? [[o[0], s], [o[1], s], [o[1], f], [o[0], f]] : [[s, o[0]], [f, o[0]], [f, o[1]], [s, o[1]]]), c, z, zo, a); } return; }
      const at = A(c, z, zo, a), gr = a.grow == null ? 0.4 : a.grow, ps = pieces(P);
      // GD draws the edges of a triangle soft, so what is behind shows through every inner seam of a big face: a thin bar of its own colour under each
      if (a.seams !== false && area(P) >= SEAM_AREA && solidCol(c)) for (const [p, q] of seams(P, ps)) { const L = Math.hypot(q[0] - p[0], q[1] - p[1]); if (L < 12) continue;
        const u = [(q[0] - p[0]) / L * 2.5, (q[1] - p[1]) / L * 2.5]; S.bar(p[0] + u[0], p[1] + u[1], q[0] - u[0], q[1] - u[1], 1.6, c, z, zo - 0.003, a); }
      for (const q of ps) if (q.sq) { const [p0, p1, th] = q.sq, L = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]), e = gr / 2 / L; S.bar(p0[0] - (p1[0] - p0[0]) * e, p0[1] - (p1[1] - p0[1]) * e, p1[0] + (p1[0] - p0[0]) * e, p1[1] + (p1[1] - p0[1]) * e, th + gr, c, z, zo, a); } else for (const r of SV.triToRight(q.tri.map(p => [p[0], -p[1]]), null, 1, gr))
        put(693, r.x, -r.y, Object.assign({}, at, { sx: r3(r.w / U), sy: r3(r.h / U), rot: ((r.rot % 360) + 360) % 360, flipX: !!r.fx })); };
    // a soft strip (GD's 1293): full colour at `side`, gone at the other end
    S.grad = (x0, y0, x1, y1, side, c, z, zo, a) => { if (x1 < x0) [x0, x1] = [x1, x0]; if (y1 < y0) [y0, y1] = [y1, y0]; const hz = side === "left" || side === "right", w = hz ? y1 - y0 : x1 - x0, h = hz ? x1 - x0 : y1 - y0, n = Math.max(1, Math.ceil(w / 150));
      if (w < 0.3 || h < 0.3) return; for (let i = 0; i < n; i++) { const m = (i + 0.5) / n; put(1293, hz ? (x0 + x1) / 2 : x0 + (x1 - x0) * m, hz ? y0 + (y1 - y0) * m : (y0 + y1) / 2, Object.assign(A(c, z, zo, a), { sx: r3(w / n / 15), sy: r3(h / 30), rot: { bottom: 0, left: 90, top: 180, right: 270 }[side] })); } };
    // a frame round a panel: `o` units outside it, `w` inside
    S.frame = (p, o, w, c, z, zo, a) => { S.box(p.x0 - o, p.y0 - o, p.x1 + o, p.y0 + w, c, z, zo, a); S.box(p.x0 - o, p.y1 - w, p.x1 + o, p.y1 + o, c, z, zo, a); S.box(p.x0 - o, p.y0 + w, p.x0 + w, p.y1 - w, c, z, zo, a); S.box(p.x1 - w, p.y0 + w, p.x1 + o, p.y1 - w, c, z, zo, a); };
    // GD's round piece (1764) and its gears (85-87) are small pictures: past BIG units of radius they come out blurred and stepped (GD run
    // 2026-12-23), so a big solid circle is a polygon (under 0.9 units off the circle, or `off`) and a big gear a polygon with teeth.
    S.disk = (x, y, r, c, z, zo, a) => { const ry = a && a.ry || r, big = Math.max(r, ry); if (big < BIG || !solidCol(c)) return put(1764, x, y, Object.assign(A(c, z, zo, a), { sx: r3(r / 4), sy: r3(ry / 4) }));
      const n = 4 * Math.ceil(Math.PI / Math.acos(1 - (a && a.off || 0.9) / big) / 4), P = []; for (let k = 0; k < n; k++) { const q = (k + 0.5) / n * 2 * Math.PI; P.push([x + Math.cos(q) * r, y + Math.sin(q) * ry]); } S.poly(P, c, z, zo, a); };
    S.cog = (x, y, r, teeth, c, z, zo, a) => { const [id, d] = teeth >= 12 ? [85, 70] : teeth >= 10 ? [86, 53] : [87, 37]; return put(id, x, y, Object.assign(A(c, z, zo, a), { sx: r3(r * 2 / d), sy: r3(r * 2 / d) })); };
    // a big gear turning on its own hub: rings = [{ c, r, zo }] (an outlined gear = two rings), teeth of the same count on each
    S.gear = (x, y, teeth, rings, z, dps, R = rings[0].r) => { const g = group(), hub = group();
      for (const q of rings) { const w = Math.PI * R / teeth * 1.05 - 2 * (R - q.r), r0 = R * 0.72, body = R * 0.84 - (R - q.r); S.disk(x, y, body, q.c, z, q.zo);
        S.in(() => { for (let k = 0; k < teeth; k++) { const e = k / teeth * 2 * Math.PI, u = [Math.cos(e), Math.sin(e)], v = [-u[1], u[0]], at = (l, h) => [x + u[0] * l + v[0] * h, y + u[1] * l + v[1] * h]; S.poly([at(r0, -w / 2), at(q.r, -w * 0.32), at(q.r, w * 0.32), at(r0, w / 2)], q.c, z, q.zo, { seams: false }); } }, g); }
      S.in(() => S.disk(x, y, 1, rings[0].c, z, rings[0].zo), hub); const a = Math.max(0, S.t0 - 1.5), d = S.t1 + 1 - a, X = Math.max(-2, xOfT(a)); out.push(T.rotate(X < 1 ? -2 : X, g, dps * d, d, { centre: hub })); return g; };
    S.at = (p, u, v) => (a, b) => [p[0] + u[0] * a + v[0] * b, p[1] + u[1] * a + v[1] * b];   // local coordinates: a along u, b along v
    S.in = (fn, a) => { const s = sink, l = []; sink = l; fn(); sink = s; if (a) for (const q of l) for (const g of [].concat(a)) addG(q, g); for (const q of l) s.push(q); return l; };

    // ---- the structures of this section
    const mine = new Set([...W.cells].filter(k => inX((+k.split(",")[0] + 0.5) * U))), sl = W.slopes.filter(s => inX((s.c + 0.5) * U)), slK = new Map(sl.map(s => [key(s.c, s.r), s])), all = new Set([...mine, ...slK.keys()]);
    const dep = new Map(), solidC = (c, r) => W.cells.has(key(c, r)), depth = (c, r) => { const k = key(c, r); if (dep.has(k)) return dep.get(k); let d = 0; while (d < 8) { let ok = true; for (let i = -d - 1; ok && i <= d + 1; i++) for (const [a, b] of [[c + i, r + d + 1], [c + i, r - d - 1], [c + d + 1, r + i], [c - d - 1, r + i]]) if (!solidC(a, b) && b > -DOWN) { ok = false; break; } if (!ok) break; d++; } dep.set(k, d); return d; };
    const seen = new Set(); S.comps = [];
    for (const k0 of all) { if (seen.has(k0)) continue; const st = [k0], list = []; seen.add(k0);
      while (st.length) { const k = st.pop(), [c, r] = k.split(",").map(Number); list.push([c, r]); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const q = key(c + a, r + b); if (all.has(q) && !seen.has(q)) { seen.add(q); st.push(q); } } }
      const C = { cells: list.filter(([c, r]) => !slK.has(key(c, r))), tris: [], rects: [], depth }; const cs = new Set(list.map(q => key(...q)));
      C.has = (c, r) => cs.has(key(c, r)); C.full = (c, r) => cs.has(key(c, r)) && !slK.has(key(c, r));
      for (const [c, r] of list) if (slK.has(key(c, r))) C.tris.push(OL.cellPoly(c, r, slK.get(key(c, r))).map(p => [p[0] * U, p[1] * U]));
      // rectangles: the runs of each row, joined with the same run in the next one
      const rows = new Map(); for (const [c, r] of C.cells) { if (!rows.has(r)) rows.set(r, []); rows.get(r).push(c); }
      let open = []; for (const r of [...rows.keys()].sort((a, b) => a - b)) { const cc = rows.get(r).sort((a, b) => a - b), runs = []; for (const c of cc) { const l = runs[runs.length - 1]; if (l && l[1] === c) l[1] = c + 1; else runs.push([c, c + 1]); }
        const nx = []; for (const [a, b] of runs) { const p = open.find(q => q[0] === a && q[2] === b && q[3] === r); if (p) { p[3] = r + 1; nx.push(p); } else { const q = [a, r, b, r + 1]; C.rects.push(q); nx.push(q); } } open = nx; }
      C.rects = C.rects.map(q => q.map(v => v * U));
      C.x0 = Math.min(...list.map(q => q[0])) * U; C.x1 = (Math.max(...list.map(q => q[0])) + 1) * U; C.y0 = Math.min(...list.map(q => q[1])) * U; C.y1 = (Math.max(...list.map(q => q[1])) + 1) * U;
      C.floating = C.y0 > 0; C.pieces = C.rects.map(q => ({ P: [[q[0], q[1]], [q[2], q[1]], [q[2], q[3]], [q[0], q[3]]], b: q })).concat(C.tris.map(P => ({ P, b: [Math.min(...P.map(p => p[0])), Math.min(...P.map(p => p[1])), Math.max(...P.map(p => p[0])), Math.max(...P.map(p => p[1]))] })));
      S.comps.push(C); }
    S.comps.sort((a, b) => a.x0 - b.x0);
    S.clip = (C, P, c, z, zo, a) => { P = ccw(P); const x0 = Math.min(...P.map(p => p[0])), x1 = Math.max(...P.map(p => p[0])), y0 = Math.min(...P.map(p => p[1])), y1 = Math.max(...P.map(p => p[1]));
      for (const q of C.pieces) if (q.b[0] < x1 && q.b[2] > x0 && q.b[1] < y1 && q.b[3] > y0) S.poly(clipPoly(P, q.P), c, z, zo, a); };
    S.inside = (C, x, y) => { const c = Math.floor(x / U), r = Math.floor(y / U); return C.has(c, r) && isSolid(x / U, y / U); };
    S.fill = (C, c, z, zo, a) => { for (const q of C.rects) S.box(...q, c, z, zo, a); for (const t of C.tris) S.poly(t, c, z, zo, a); };
    // the biggest rectangles that fit in a structure, largest first (whole blocks), cut to at most maxW wide and set in by
    // `inset`: where a look puts a window, a machine, a pane. Rows deeper than the view shows are left out.
    S.panels = (C, a = {}) => { const left = new Set(C.cells.filter(([, r]) => r >= -4).map(q => key(...q))), res = [], minW = a.minW || 2, minH = a.minH || 2, ins = a.inset == null ? 6 : a.inset, c0 = Math.round(C.x0 / U), c1 = Math.round(C.x1 / U), r0 = Math.max(-4, Math.round(C.y0 / U)), r1 = Math.round(C.y1 / U);
      for (const p of a.not || []) for (let c = 0; c < p.w; c++) for (let r = 0; r < p.h; r++) left.delete(key(p.c + c, p.r + r)); // cells other panels took
      for (let guard = 0; guard < 200; guard++) { let best = null; const h = new Array(c1 - c0).fill(0);
        for (let r = r0; r < r1; r++) { for (let c = c0; c < c1; c++) h[c - c0] = left.has(key(c, r)) ? h[c - c0] + 1 : 0;
          for (let i = 0; i < h.length; i++) { let m = h[i]; for (let j = i; j < h.length && h[j] >= minH; j++) { m = Math.min(m, h[j]); const w = j - i + 1; if (w >= minW) { const sc = Math.min(w, a.maxW || 12) * m * (w >= 3 && m >= 3 ? 1.3 : 1); if (!best || sc > best.sc) best = { sc, c: c0 + i, r: r - m + 1, w, h: m }; } } } }
        if (!best) break; const n = Math.max(1, Math.round(best.w / (a.maxW || 12)));
        for (let k = 0; k < n; k++) { const a0 = best.c + Math.round(best.w * k / n), a1 = best.c + Math.round(best.w * (k + 1) / n); const nv = Math.max(1, Math.round(best.h / (a.maxH || 99))); for (let v = 0; v < nv; v++) { const b0 = best.r + Math.round(best.h * v / nv), b1 = best.r + Math.round(best.h * (v + 1) / nv); res.push({ x0: a0 * U + ins, y0: b0 * U + ins, x1: a1 * U - ins, y1: b1 * U - ins, w: a1 - a0, h: b1 - b0, c: a0, r: b0 }); } }
        for (let c = best.c; c < best.c + best.w; c++) for (let r = best.r; r < best.r + best.h; r++) left.delete(key(c, r)); }
      return res; };
    S.edges = []; for (const lp of loops) for (const e of lp) { let [a, b] = [e.a.map(v => v * U), e.b.map(v => v * U)]; const L = Math.hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], n = [u[1], -u[0]];
      // the part of the edge that lies in this section
      let k0 = 0, k1 = L; if (Math.abs(u[0]) > 1e-6) { const p = (sec.x0 - a[0]) / u[0], q = (sec.x1 - a[0]) / u[0]; k0 = Math.max(0, Math.min(p, q)); k1 = Math.min(L, Math.max(p, q)); } else if (!inX(a[0] - n[0] * 5)) continue;
      if (k1 - k0 < 1 || a[1] < -200 && b[1] < -200) continue; const A0 = [a[0] + u[0] * k0, a[1] + u[1] * k0], B0 = [a[0] + u[0] * k1, a[1] + u[1] * k1], m = [(A0[0] + B0[0]) / 2 - n[0] * 4, (A0[1] + B0[1]) / 2 - n[1] * 4];
      S.edges.push({ a: A0, b: B0, u, n, len: k1 - k0, cut0: k0 > 0, cut1: k1 < L, side: Math.abs(u[1]) < 1e-6 ? (n[1] > 0 ? "top" : "bottom") : Math.abs(u[0]) < 1e-6 ? (n[0] > 0 ? "right" : "left") : "slope", up: n[1] > 0, comp: S.comps.find(C => m[0] >= C.x0 && m[0] <= C.x1 && C.has(Math.floor(m[0] / U), Math.floor(m[1] / U))) }); }
    S.lines = (list, a = {}) => { for (const q of OL.inlines(loops, list.map(([d, th, ...r]) => [d, th, r]), { solid: isSolid })) { if (a.keep && !a.keep(q)) continue; const [c, z, zo] = q.tag, r = -q.rot * Math.PI / 180, dx = Math.cos(r) * q.len / 2, dy = Math.sin(r) * q.len / 2; let p0 = [q.x - dx, q.y - dy], p1 = [q.x + dx, q.y + dy];
      if (Math.abs(dx) < 1e-3) { if (!inX(q.x)) continue; } else { const cut = p => { const x = Math.max(sec.x0, Math.min(sec.x1, p[0])), k = (x - p0[0]) / (p1[0] - p0[0]); return [x, p0[1] + (p1[1] - p0[1]) * k]; }; if (Math.max(p0[0], p1[0]) <= sec.x0 || Math.min(p0[0], p1[0]) >= sec.x1) continue; [p0, p1] = [cut(p0), cut(p1)]; }
      if (p0[1] < -240 && p1[1] < -240) continue; S.bar(p0[0], p0[1], p1[0], p1[1], q.th, c, z, zo, a); } };
    // the pits between structures that stand on the ground: [x0, x1]
    S.pits = []; for (let c = Math.floor(Math.max(sec.x0, -900) / U); c * U < sec.x1; c++) if (!W.cells.has(key(c, -1)) && inX((c + 0.5) * U)) { const l = S.pits[S.pits.length - 1]; if (l && l[1] === c * U) l[1] += U; else S.pits.push([c * U, c * U + U]); }

    // ---- hazards, smooth walls, landings
    S.thins = W.thins.filter(q => inX(q.x0 + 1)); S.spikes = W.spikes.filter(s => inX(s.x)); S.saws = W.saws.filter(s => inX(s.x)); S.spikeRuns = [];
    for (const s of S.spikes.slice().sort((a, b) => a.rot - b.rot || a.base[1] * Math.abs(a.v[1]) - b.base[1] * Math.abs(b.v[1]) || a.x - b.x || a.y - b.y)) { const r = S.spikeRuns[S.spikeRuns.length - 1], l = r && r[r.length - 1];
      if (l && l.rot === s.rot && l.s === s.s && Math.abs(Math.hypot(l.x - s.x, l.y - s.y) - s.w) < 3 && Math.abs((s.x - l.x) * s.v[0] + (s.y - l.y) * s.v[1]) < 1) r.push(s); else S.spikeRuns.push([s]); }
    S.curves = []; for (const c of W.curves) { const pts = c.pts.filter(p => p[0] >= sec.x0 - 6 && p[0] <= sec.x1 + 6); if (pts.length > 2) { const n = pts.map((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, m = [-(b[1] - a[1]) / L, (b[0] - a[0]) / L]; return c.roof ? [-m[0], -m[1]] : m; }); S.curves.push({ pts, n, roof: c.roof, side: c.roof ? -1 : 1 }); } }
    // how deep behind a wall there is still room at a point: past that, what is drawn from here runs into what is drawn from the next bend
    for (const c of S.curves) { const D = [20, 30, 40, 50, 60, 70, 80, 90, 100, 110, 120]; c.room = c.pts.map((p, i) => { for (const d of D) { const x = p[0] - c.n[i][0] * d, y = p[1] - c.n[i][1] * d; for (let j = 0; j < c.pts.length; j += 1) if (Math.hypot(c.pts[j][0] - x, c.pts[j][1] - y) < d * 0.93 - 1) return d - 8; } return 999; }); c.fits = (i, d) => c.room[Math.max(0, Math.min(c.pts.length - 1, i))] >= d; }
    // the end of the straight run that starts at point i of a wall (at least `st` points on, at most 12: 145 units)
    const straight = (c, i, st) => { const P = c.pts, a = (p, q) => Math.atan2(q[1] - p[1], q[0] - p[0]), a0 = a(P[i], P[Math.min(P.length - 1, i + 1)]); let j = Math.min(P.length - 1, i + st); while (j + 1 < P.length && j - i < 12 && Math.abs(a(P[j], P[j + 1]) - a0) < 0.02 && Math.abs(a(P[j - 1], P[j]) - a0) < 0.02) j++; return j; };
    S.strip = (c, d0, d1, col, z, zo, a = {}) => { const st = a.step || 2, end = Math.min(c.pts.length - 1, a.to || 1e9), P = (i, d) => [c.pts[i][0] - c.n[i][0] * d, c.pts[i][1] - c.n[i][1] * d];
      for (let i = a.from || 0; i < end;) { const j = Math.min(end, straight(c, i, st)), th = d1 - d0; if (d0 > 12 && (!c.fits(i, (d0 + d1) / 2) || !c.fits(j, (d0 + d1) / 2))) { i = j; continue; } const p = P(i, (d0 + d1) / 2), q = P(j, (d0 + d1) / 2), L = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, e = Math.min(6, th * 0.25 + 1); S.bar(p[0] - (q[0] - p[0]) / L * e, p[1] - (q[1] - p[1]) / L * e, q[0] + (q[0] - p[0]) / L * e, q[1] + (q[1] - p[1]) / L * e, th, col, z, zo, a); i = j; } };
    // everything behind a smooth wall, out of the view
    S.wallFill = (c, col, z, zo, d = 0, a) => { const s = c.roof ? d : -d; for (let i = 0; i + 1 < c.pts.length;) { const j = straight(c, i, 2), p = c.pts[i], q = c.pts[j]; i = j; if (q[0] - p[0] < 1) continue;
      const lo = (c.roof ? Math.max(p[1], q[1]) : Math.min(p[1], q[1])) + s, y1 = lo - s + (c.roof ? 330 : -330); S.box(p[0] - 0.3, lo, q[0] + 0.3, y1, col, z, zo, a); S.poly(c.roof ? [[p[0], p[1] + s], [q[0], q[1] + s], [p[1] < q[1] ? p[0] : q[0], lo + 0.4]] : [[p[0], p[1] + s], [q[0], q[1] + s], [p[1] > q[1] ? p[0] : q[0], lo - 0.4]], col, z, zo, Object.assign({ min: 0.2 }, a)); } };
    const flat = (e, side) => side > 0 ? e.side === "top" : e.side === "bottom";
    const onThin = l => { const q = W.thins.find(q => Math.abs((l.side > 0 ? q.y1 : q.y0) - l.y) < 3 && q.x0 <= l.x + 16 && q.x1 >= l.x - 16); return q ? Object.assign({}, l, { a: q.x0, b: q.x1, y: l.side > 0 ? q.y1 : q.y0, edge: { side: l.side > 0 ? "top" : "bottom" }, thin: q }) : null; };
    const surf = l => { const e = S.edges.find(e => flat(e, l.side) && Math.abs(e.a[1] - l.y) < 9 && Math.min(e.a[0], e.b[0]) <= l.x + 12 && Math.max(e.a[0], e.b[0]) >= l.x - 12); return e ? Object.assign({}, l, { a: Math.min(e.a[0], e.b[0]), b: Math.max(e.a[0], e.b[0]), y: e.a[1], edge: e }) : onThin(l); };
    S.lands = W.lands.filter(l => inX(l.x)).map(surf).filter(Boolean); S.jumps = W.jumps.filter(l => l.press && inX(l.x)).map(surf).filter(Boolean);

    // ---- far scenery, movement
    const view = 640 / (sec.zoom || 1), enter = si ? Math.max(-2, sec.x0 - 40) : -2, leave = sec.x1 - 40, LEN = leave - enter, dur = tOfX(leave) - (si ? tOfX(enter) : 0) + 0.8;
    // GD stops its camera at the level's end while the player, and what is locked to him, goes on: the last place reaches further back, or its left edge comes into view
    const tail = si === secs.length - 1 ? 400 : 0;
    S.layer = (par, z, fn, a = {}) => { const g = group(), l = S.in(() => fn(enter - (260 + tail) / (sec.zoom || 1), enter + view + LEN * (1 - par)), g); if (!l.length) return g;
      if (si) out.push(T.alpha(-2, g, 0, 0), T.alpha(enter, g, a.alpha == null ? 1 : a.alpha, 0.3)); else if (a.alpha != null) out.push(T.alpha(-2, g, a.alpha, 0));
      if (si < secs.length - 1) out.push(T.alpha(leave, g, 0, 0.35)); if (par) out.push(T.lockPlayer(enter, g, dur + (si === secs.length - 1 ? 25 : 0.4), { x: true, y: false, modX: par })); return g; };
    S.spin = (g, dps, t0, t1) => { const a = Math.max(-2, xOfT(Math.max(0, (t0 == null ? S.t0 - 1.5 : t0)))), d = (t1 == null ? S.t1 + 1 : t1) - Math.max(0, t0 == null ? S.t0 - 1.5 : t0); out.push(T.rotate(a < 1 ? -2 : a, g, dps * d, d)); };
    // a wheel of any drawing turning about (x, y): fn draws it; it turns only while it can be in view
    S.wheel = (x, y, dps, fn, a = {}) => { const g = group(), c = group(); S.in(fn, g); S.in(() => S.disk(x, y, 1, a.hub || "hz", a.z || "T2", a.zo == null ? 0.99 : a.zo), c); const x0 = Math.max(-2, x - 640 / (sec.zoom || 1)), d = tOfX(x + 420 / (sec.zoom || 1)) - tOfX(Math.max(0, x0)); out.push(T.rotate(x0, g, dps * d, d, { centre: c })); return g; };
    // parts that answer to the player being near (GD 2.2's area move): push = away from the player, dx / dy = that way
    S.near = (g, a) => out.push(K.trig(3006, Math.max(-2, sec.x0 - 500), Object.assign({ 51: String(g), 538: "-1", 10: "0", 222: String(a.len || 90), 248: "2", 249: "2", 242: "2", 243: "2" }, a.x ? { 262: "1", 283: "1" } : {}, a.push ? { 287: "1", 218: String(a.push) } : { 241: "1", 237: String(a.dx || 0), 239: String(a.dy || 0) })));
    // the same answer for things drawn from more than one piece: S.near moves every object by its own distance, so GD tears a crystal into
    // slices (seen in GD 2026-12-23). passing(x, y, dx, dy) -> a group that moves as one, there as the player comes level and back after;
    // dy "away" = away from the player's height. Things in the same 40-unit column share a group; null where the player is far
    const cols = new Map();
    S.passing = (x, y, dx, dy, a = {}) => { const w = a.w || 40, c = Math.floor(x / w), xm = (c + 0.5) * w, py = yOfX(xm); if (Math.abs(y - py) > (a.reach || 340)) return null;
      if (dy === "away") dy = (y < py ? -1 : 1) * a.push; const k = [c, dx, dy].join(); if (cols.has(k)) return cols.get(k); const g = group(), t = tOfX(xm), up = a.rise || 0.22; cols.set(k, g);
      const x0 = Math.max(-2, xOfT(Math.max(0, t - up - (a.lead || 0.06)))), x1 = xOfT(t + (a.stay || 0.16)); out.push(T.move(x0, g, dx, dy, up, 3), T.move(Math.max(x0 + 1, x1), g, -dx, -dy, a.fall || 0.5, 1)); return g; };
    // back and forth for the whole section: dx, dy from rest and back again, one way in `half` seconds
    S.osc = (g, dx, dy, half, phase = 0) => { const t0 = Math.max(0, S.t0 - 1.2); let k = 0; for (let t = t0 + phase * half; t < S.t1 + 0.5; t += half, k++) out.push(T.move(Math.max(-2, xOfT(t)), g, k % 2 ? -dx : dx, k % 2 ? -dy : dy, half, 13)); };
    // lights up as the player comes by: `g` goes to `on` when the player is `lead` units before x0, back to `off` after x1
    S.wake = (g, x0, x1, a = {}) => { const on = a.on == null ? 1 : a.on, off = a.off || 0; out.push(T.alpha(-2, g, off, 0), T.alpha(Math.max(0, x0 - (a.lead == null ? 60 : a.lead)), g, on, a.rise || 0.18), T.alpha(x1 + (a.tail == null ? 90 : a.tail), g, off, a.fall || 0.7)); };
    // what a landing (or take-off) throws: fn draws the pieces for one side (dir -1 / 1); they fly dx, dy and fade
    S.throw = (l, fn, a = {}) => { for (const dir of a.dirs || [-1, 1]) { const g = group(), x = xOfT(l.t), l0 = S.in(() => fn(dir, l), g); if (!l0.length) continue; out.push(T.alpha(-2, g, 0, 0), T.alpha(x, g, a.alpha == null ? 1 : a.alpha, 0), T.move(x, g, dir * (a.dx == null ? 26 : a.dx), l.side * (a.dy == null ? 12 : a.dy), a.secs || 0.4, 15), T.alpha(x + 14, g, 0, a.secs || 0.4)); } };
    // a light that runs out along the edge the player lands on, both ways, never past its ends
    // everything in the group leans over and back about its own middle, for as long as the section lasts
    S.rock = (g, deg, half, phase = 0) => { let k = 0; for (let t = Math.max(0, S.t0 - 1.2) + phase * half; t < S.t1 + 0.5; t += half, k++) out.push(T.rotate(Math.max(-2, xOfT(t)), g, (k ? 2 : 1) * (k % 2 ? -deg : deg), half, { ease: 13 })); };
    // a wave of light that runs through everything: put what glows in run(x), and it is lit in turn, stripe after stripe. n stripes of
    // width w; one stripe of light every `secs`; dir -1 = it comes toward the player, 1 = it runs ahead
    S.chase = (a = {}) => { const n = a.n || 6, w = a.w || 40, P = a.secs || S.period * 3, dir = a.dir || -1, on = a.on == null ? 1 : a.on, off = a.off || 0, gs = Array.from({ length: n }, () => group()), wide = a.wide || 1.6, rise = P / n * wide, t0 = Math.max(0, S.t0 - 1);
      gs.forEach((g, i) => { out.push(T.alpha(-2, g, off, 0)); for (let t = t0 + (dir > 0 ? i : n - i) / n * P - P; t < S.t1 + 0.6; t += P) if (t > 0) out.push(T.alpha(Math.max(-2, xOfT(t)), g, on, rise), T.alpha(xOfT(t + rise + 0.01), g, off, rise * 1.3)); });
      return x => gs[((Math.floor(x / w) % n) + n) % n]; };
    S.edgeRun = (l, c, a = {}) => { const th = a.th || 4.4, len = a.len || 34, x = xOfT(l.t); for (const dir of [-1, 1]) { const end = dir < 0 ? l.a : l.b, room = Math.abs(end - l.x) - len; if (room < 14) continue; const go = Math.min(room, a.go || 190), g = group(), secs = go / (a.speed || 620), y = l.y - l.side * th / 2;
        S.in(() => S.box(l.x, y - th / 2, l.x + dir * len, y + th / 2, c, a.z || "T1", a.zo == null ? 3.2 : a.zo), g); out.push(T.alpha(-2, g, 0, 0), T.alpha(x, g, 1, 0), T.move(x, g, dir * go, 0, secs, 15), T.alpha(xOfT(l.t + secs * 0.45), g, 0, secs * 0.55)); } };
    // the colours change to the look's next palette in the middle of the section
    S.turn = (t, secsLong = 2, k = 1) => { const p = pals[((sec.palette || 0) + k) % pals.length]; S.turns = (S.turns || []); S.turns.push([t, secsLong, p]); };

    if (look.begin) look.begin(S);
    if (look.sky) look.sky(S); if (look.structures) look.structures(S); if (look.walls && S.curves.length) look.walls(S);
    if (look.spikes) look.spikes(S); if (look.saws) look.saws(S);
    if (look.react) look.react(S);
    // a bed of spikes over a pit stands on a floor of its own: dark, warm at the top, going on down out of the view
    if (look.pit !== false) { if (!pal.pitGlow) { const rgb = c => Array.isArray(c) ? c : c.rgb; pal.pitGlow = mix(rgb(pal.hz), rgb(pal.hzCore), 0.42); }
      for (const row of S.spikeRuns) { if (row[0].v[1] < 0.9 || Math.abs(row[0].base[1]) > 8) continue; const xs = row.map(s => s.base[0]), w = row[0].w / 2;
        for (const [p0, p1] of S.pits) { const a = Math.max(p0, Math.min(...xs) - w), b = Math.min(p1, Math.max(...xs) + w); if (b - a < 20) continue;
          S.box(a, -330, b, 0.5, "hz", "B2", 1); S.grad(a, -34, b, 0, "top", "pitGlow", "B2", 1.1); } } }
    // where a structure runs on into this look from the last one, both end on an upright edge: two buildings side by side, not one torn
    if (si) { const c = Math.floor(sec.x0 / U), rows = [...W.cells].filter(k => +k.split(",")[0] === c && W.cells.has(key(c - 1, +k.split(",")[1]))).map(k => +k.split(",")[1]).sort((a, b) => a - b);
      for (let i = 0; i < rows.length; i++) { let j = i; while (rows[j + 1] === rows[j] + 1) j++; S.box(sec.x0 - 6, rows[i] * U, sec.x0 + 6, (rows[j] + 1) * U, look.edge || "rim", "T1", 3.1); S.box(sec.x0 - 1.4, rows[i] * U + 1.4, sec.x0 + 1.4, (rows[j] + 1) * U - 1.4, "hz", "T1", 3.12); i = j; } }
    // arriving in a new look: the moment the player crosses into it a light runs along the edges of its structures, away from the gate
    if (si && look.arrive) { const N = 16, W0 = 48, gs = Array.from({ length: N }, () => group()), half = 2.6;
      for (const e of S.edges) { const n = Math.max(1, Math.round(e.len / 40)); for (let i = 0; i < n; i++) { const d0 = e.len * i / n, d1 = e.len * (i + 1) / n, P = d => [e.a[0] + e.u[0] * d - e.n[0] * half, e.a[1] + e.u[1] * d - e.n[1] * half], a = P(d0), b = P(d1), k = Math.floor(((a[0] + b[0]) / 2 - sec.x0) / W0);
        if (k >= 0 && k < N && Math.max(a[1], b[1]) > -150) S.bar(...a, ...b, half * 2, look.arrive, "T1", 3.3, { g: gs[k] }); } }
      gs.forEach((g, k) => { const t = S.t0 + k * 0.035; out.push(T.alpha(-2, g, 0, 0), T.alpha(xOfT(t), g, 1, 0.05), T.alpha(xOfT(t + 0.12), g, 0, 0.45)); }); }
    // a small floating structure gives under a landing and comes back (its hitbox stays); not one with spikes on it, whose drawing must stay on their hitboxes
    if (look.dip !== 0) { const by = new Map(); for (const l of S.lands) { const C = l.edge.comp; if (!C || !C.floating || C.x1 - C.x0 > 420 || C.y1 - C.y0 > 160 || S.spikes.some(q => q.x > C.x0 - 6 && q.x < C.x1 + 6 && q.y > C.y0 - 34 && q.y < C.y1 + 34)) continue; if (!by.has(C)) by.set(C, []); by.get(C).push(l); }
      for (const [C, ls] of by) { const g = group(); let n = 0; for (let i = n0; i < out.length; i++) { const q = out[i], z = +q.props[24]; if (FLAT.has(q.id) && (z === Z.T1 || z === Z.T2) && q.x > C.x0 - 6 && q.x < C.x1 + 6 && q.y > C.y0 - 34 && q.y < C.y1 + 34 && (z === Z.T2 || (q.y > C.y0 - 1 && q.y < C.y1 + 1))) { addG(q, g); n++; } }
        ls.forEach((l, i) => { const d = (look.dip || 4) * -l.side, x = xOfT(l.t), next = ls[i + 1]; if (next && next.t - l.t < 0.5) return; out.push(T.move(x, g, 0, d, 0.07, 15), T.move(xOfT(l.t + 0.08), g, 0, -d, 0.36, 18)); }); } }
    // what the camera never shows is not kept
    for (let i = out.length - 1; i >= n0; i--) { const q = out[i]; if (!FLAT.has(q.id) || +q.props[24] < Z.B2) continue; const half = Math.hypot(+(q.props[128] || 1), +(q.props[129] || 1)) * (q.id === 1764 ? 4 : q.id > 84 && q.id < 88 ? 35 : 15); if (!seen2(q.x, q.y, half)) out.splice(i, 1); }
    for (const [t, d, p] of S.turns || []) for (const n in names) { const c = p[n]; if (c) colourTrigs.push(T.colour(xOfT(t), names[n], (Array.isArray(c) ? c : c.rgb).map(v => Math.max(0, Math.min(255, Math.round(v)))), d, Array.isArray(c) ? 1 : c.opacity == null ? 1 : c.opacity)); }
    if (pal.bg) colourTrigs.push(T.colour(si ? sec.x0 - 40 : -2, 1000, (Array.isArray(pal.bg) ? pal.bg : pal.bg.rgb).map(Math.round), si ? 0.3 : 0));
    notes.push(`${look.name} ${Math.max(0, sec.x0) / U | 0}-${sec.x1 / U | 0} (${S.mode}): ${out.length - n0} objects, ${S.comps.length} structures, ${S.spikes.length} spikes, ${S.saws.length} saws, ${S.lands.length} landings`);
  });
  out.push(...colourTrigs);
  // a trigger on the start line may not fire when GD loads the level: those go a tenth of a second in (load triggers sit at x -2)
  for (const q of out) if (q.x >= 0 && q.x < 30 && !FLAT.has(q.id) && ![503, 504, 1011, 1012].includes(q.id)) q.x = 31 + q.x / 30;
  // without these two (no entry effect, no fade) GD fades and slides every piece in and out at the view's sides
  for (const q of out) if ((GD.objInfo(q.id) || {}).kind !== "trigger") { q.props[64] = "1"; q.props[67] = "1"; }
  // GD ends a level just past its last object: what the last view shows past the play is stored back and moved into place at load
  const lastX = Math.max(...W.objs.filter(q => !/^(decoration|trigger)$/.test(W.info(q).kind || "decoration")).map(q => q.x)), over = out.reduce((m, q) => Math.max(m, q.x - lastX), 0), objects = over > 1 ? tuckEnd(out, lastX, over + 200, group()) : out;
  return { objects, header: K.channels(K.art(level.header, { bg: o.bg || 1 }), chans), notes, groups: g0, channels: c0 };
}
module.exports = { dress, read, mix, clipPoly, Z };
