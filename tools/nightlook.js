// The night look of the ski level (tools/nightski.js): require("./nightlook.js").dress(L, lv) -> lv with the course drawn round its hidden
// hazards. Seen from above like Snow Games (camera tilted S3.TILT_GD, zoom S3.ZOOM_GD, heights straight up the screen), but at night:
// groomed lanes that follow the banks, rope lights along the edges that kill (red) and the ice ledges that do not (blue), floodlight masts
// that switch on ahead of the skier and wash each section in its own light, a headlamp, slalom poles, lit gates, firs, chalets, a chairlift,
// a groomer, a torchlight run, and the village at the finish. Nothing pulses or bobs (Evgeni 2026-12-22: "I don't want the pulses"): what
// moves goes one way at one speed. DEPTH3D.md "Night ski".
"use strict";
const FX = require("./effects.js"), K = require("./scenekit.js"), S3 = require("../lib/snow3d.js"), LOOK = require("../lib/look.js").LOOK, SG = require("./signature.js"), GL = require("./glyphs.js"), { GD } = require("./io.js");
const TPS = 240, B = 30, V = 251.16;
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), rng = seed => { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
const COL = { row0: [30, 46, 88], row1: [26, 41, 80], row2: [22, 35, 70], row3: [18, 29, 60], row4: [15, 24, 51], mound: [40, 60, 108], dip: [12, 19, 44],
  laneA: [70, 98, 156], laneB: [79, 109, 169], cord: [94, 126, 188], lip: [168, 196, 238], face: [44, 64, 112], under: [12, 18, 40],
  red: [255, 72, 84], redDk: [150, 24, 44], ice: [128, 222, 255], iceDk: [44, 128, 190], bulb: [255, 196, 196], bulbI: [226, 248, 255],
  fir: [16, 46, 52], firB: [22, 60, 64], firS: [150, 178, 222], trunk: [38, 28, 30], mast: [58, 70, 98], lamp: [255, 246, 222],
  wood: [92, 56, 40], woodDk: [58, 34, 28], roof: [176, 200, 238], roofDk: [116, 140, 188], win: [255, 208, 112], plate: [18, 26, 52], rim: [120, 146, 196], white: [255, 255, 255],
  poleR: [255, 66, 84], poleB: [70, 150, 255], cat: [214, 60, 52], catDk: [120, 28, 32], track: [20, 24, 36], glass: [120, 190, 230], cable: [90, 106, 142], chair: [40, 50, 76],
  torch: [255, 170, 70], coatA: [196, 62, 70], coatB: [62, 118, 206], coatC: [230, 170, 60], coatD: [84, 160, 120], skin: [240, 200, 170], black: [22, 26, 40], blue: S3.SKIER_COL.blue ? hex(S3.SKIER_COL.blue) : [47, 123, 255] };
const YELLOW = [255, 204, 31], BLUE = [47, 123, 255];
const GATE = { ball: [255, 140, 70], wave: [70, 220, 255], ship: [255, 110, 206], swing: [160, 255, 120], up: [255, 208, 50], down: [70, 140, 255], cube: [255, 255, 255] };
const FLOOD = { start: [255, 206, 140], ball: [255, 206, 140], wave: [120, 214, 255], ship: [208, 140, 255], swing: [255, 190, 96], end: [255, 206, 140] };
const MODE = { ball: "BALL", wave: "WAVE", ship: "SHIP", swing: "SWING" };

function dress(L, lv0) {
  const { P, events } = L, C = Object.assign({}, L.K), PAD = 60, lv = { header: lv0.header, objects: lv0.objects.slice() }, R = rng(4711), out = [];
  // the course runs on past the level's end, so the last view is full; what stands past it is built inside and moved out at the start
  for (const k of ["lo", "hi", "kLo", "kHi", "iLo", "iHi"]) { const a = Array.from(C[k]).slice(0, C.n), z = k === "lo" || k === "hi" ? a[C.n - 1] : 0; for (let i = 0; i < PAD; i++) a.push(z); C[k] = a; } C.n += PAD;
  const run = GD.run(GD.makeWorld(lv.objects, lv.header), events); if (!run.done) throw new Error("nightlook: the route dies at x " + Math.round(run.path[run.path.length - 1].x));
  const p = run.path, x0 = p[0].x, y0 = p[0].y, t1 = (p.length - 1) / TPS, xStop = C.xEnd, xEnd = C.xEnd + 640, G = C.G, SP = require("./nightski.js").SONG.period, beatT = require("./nightski.js").beatT;
  const c = FX.context({ path: p, grid: { t0: beatT(0), period: SP }, ch0: 500, group0: 7001, share: true });
  const ch = {}; for (const k in COL) ch[k] = c.channel(COL[k], k === "blue" ? { own: true } : k === "mound" || k === "dip" ? { opacity: 0.35 } : {});
  const glow = (rgb, op) => c.channel(rgb, { blend: true, opacity: LOOK.glowOpacity(op) }),   // op = how much light it adds; GD squares the opacity
     shade = c.channel([4, 8, 22], { opacity: 0.45 });
  const tilt = S3.TILT_GD, TT = tilt * Math.PI / 180, ZS = Math.sin(TT), ZC = Math.cos(TT), ROT = -tilt;
  const XS = i => C.X(i), idx = x => Math.max(0, Math.min(C.n - 1, Math.round((x - C.x0) / C.step))), lo = x => C.lo[idx(x)], hi = x => C.hi[idx(x)];
  const DZ = y => 60 - Math.round((y - 100) / 14);                      // far first: nearer things cover what is behind them
  // ---- pieces: flat on the snow (the field's axes), or standing (straight up the screen from a foot at bx, by)
  const rect = (x, y, w, h, o) => out.push(K.obj(211, x, y, Object.assign({ sx: w / B, sy: h / B }, o)));
  const disk = (x, y, w, h, o) => out.push(K.obj(1764, x, y, Object.assign({ sx: w / 8, sy: h / 8 }, o)));
  const at = (bx, by, lx, ly) => [bx + lx * ZC - ly * ZS, by + lx * ZS + ly * ZC];
  const U = (bx, by, lx, ly, w, h, o, r = 0) => { const [x, y] = at(bx, by, lx, ly); rect(x, y, w, h, Object.assign({ rot: ROT + r }, o)); };
  const UD = (bx, by, lx, ly, w, h, o) => { const [x, y] = at(bx, by, lx, ly); disk(x, y, w, h, Object.assign({ rot: ROT }, o)); };
  // an isosceles triangle of two right ones: base centre at x, y, w wide, h tall, turned by rot (GD's clockwise degrees)
  const tri = (x, y, w, h, o, rot = 0) => { const a = -rot * Math.PI / 180, cs = Math.cos(a), sn = Math.sin(a); for (const d of [-1, 1]) { const ox = d * w / 4, oy = h / 2; out.push(K.obj(693, x + ox * cs - oy * sn, y + ox * sn + oy * cs, Object.assign({ sx: w / 2 / B, sy: h / B, rot }, o, { flipX: d > 0 }))); if (d > 0) out[out.length - 1].flipX = true; } };
  const UT = (bx, by, lx, ly, w, h, o) => { const [x, y] = at(bx, by, lx, ly); tri(x, y, w, h, o, ROT); };
  // a soft pool of light: many thin still disks, so no ring shows
  const pool = (x, y, w, h, rgb, op, o, n = 12) => { const cc = glow(rgb, op / n); for (let i = 0; i < n; i++) { const k = 1 - i / n * 0.9; disk(x, y, w * k, h * k, Object.assign({ ch: cc }, o)); } };
  const halo = (bx, by, lx, ly, w, h, rgb, op, o) => { const cc = glow(rgb, op / 4), [x, y] = at(bx, by, lx, ly); for (const k of [1, 0.78, 0.56, 0.36]) disk(x, y, w * k, h * k, Object.assign({ ch: cc, rot: ROT }, o)); };
  // ---- lines along the course: simplified, then one turned bar per piece, the ends overlapping
  const simp = (pts, tol) => { const keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1; const st = [[0, pts.length - 1]];
    while (st.length) { const [a, b] = st.pop(); let m = -1, md = tol; const [ax, ay] = pts[a], [bx, by] = pts[b], len = Math.hypot(bx - ax, by - ay) || 1; for (let i = a + 1; i < b; i++) { const d = Math.abs((bx - ax) * (pts[i][1] - ay) - (by - ay) * (pts[i][0] - ax)) / len; if (d > md) { md = d; m = i; } } if (m < 0 && bx - ax > 132 && b - a > 1) m = (a + b) >> 1; if (m > 0) { keep[m] = 1; st.push([a, m], [m, b]); } }
    return pts.filter((q, i) => keep[i]); };
  const line = (pts, th, o, tol = 0.8, over) => { const q = simp(pts, tol); for (let i = 0; i + 1 < q.length; i++) { const dx = q[i + 1][0] - q[i][0], dy = q[i + 1][1] - q[i][1], len = Math.hypot(dx, dy); rect((q[i][0] + q[i + 1][0]) / 2, (q[i][1] + q[i + 1][1]) / 2, len + (over ?? Math.min(th * 0.5, 6)), th, Object.assign({ rot: -Math.atan2(dy, dx) * 180 / Math.PI }, o)); } };
  const edge = (A, off, a = 0, b = C.n - 1) => { const pts = []; for (let i = a; i <= b; i++) pts.push([XS(i), A[i] + off]); return pts; };
  // ---- the camera: one static camera eased along the middle of the course, always the same zoom
  const midRaw = x => (lo(x) + hi(x)) / 2, mid = x => { let v = 0, n = 0; for (let u = -520; u <= 520; u += 40) { v += midRaw(Math.max(-300, Math.min(xStop, x + u))); n++; } return v / n; };
  const aims = []; for (let t = S3.CAM_T0; t < t1 + 1; t += S3.CAM_STEP) { const q = p[Math.min(p.length - 1, Math.round((t + S3.CAM_STEP) * TPS))], x = q.x + Math.max(0, t + S3.CAM_STEP - t1) * V; aims.push({ t, x, y: Math.max(q.y - 105, Math.min(q.y + 105, mid(x + S3.AHEAD_GD))) }); }
  const camY = x => S3.camAt(aims, Math.max(0, (x - x0) / V));

  // ---- the hillside: rows of blue snow, darker up the hill, with long soft mounds
  for (let x = -375; x < xEnd + 150; x += 150) for (let r = 0; r < 5; r++) rect(x, 135 + r * 150, 151, 151, { ch: ch["row" + r], z: "B5", zo: 0 });
  for (let x = -300; x < xEnd; x += 170) for (const up of [0, 1]) { const y = up ? hi(x) + 60 + R() * 110 : lo(x) - 60 - R() * 110; disk(x + R() * 90, y, 240 + R() * 160, 34 + R() * 26, { ch: R() < 0.6 ? ch.mound : ch.dip, z: "B5", zo: 1 }); }
  // ---- the piste: groomed lanes between the banks, two shades, a bright cord between some of them
  const LANES = 7; { const lane = u => { const pts = []; for (let i = 0; i < C.n; i++) pts.push([XS(i), C.lo[i] + (C.hi[i] - C.lo[i]) * u]); return pts; };
    const wid = Math.max(...Array.from({ length: C.n }, (_, i) => C.hi[i] - C.lo[i])); void wid;
    // the lanes' thickness follows the course's width stretch by stretch
    for (let k = 0; k < LANES; k++) { const pts = simp(lane((k + 0.5) / LANES), 0.9); for (let i = 0; i + 1 < pts.length; i++) { const dx = pts[i + 1][0] - pts[i][0], dy = pts[i + 1][1] - pts[i][1], len = Math.hypot(dx, dy), xm = (pts[i][0] + pts[i + 1][0]) / 2, th = Math.max(hi(pts[i][0]) - lo(pts[i][0]), hi(pts[i + 1][0]) - lo(pts[i + 1][0]), hi(xm) - lo(xm)) / LANES * Math.max(0.75, Math.cos(Math.atan2(dy, dx))) + 2.5;
      // long enough to close the wedge a bend opens between two pieces (dark specks on the wide swing lanes, in GD too)
      const an = j => j < 0 || j + 1 >= pts.length ? Math.atan2(dy, dx) : Math.atan2(pts[j + 1][1] - pts[j][1], pts[j + 1][0] - pts[j][0]), bend = Math.max(Math.abs(an(i - 1) - an(i)), Math.abs(an(i + 1) - an(i)));
      rect(xm, (pts[i][1] + pts[i + 1][1]) / 2, len + 5 + th * Math.tan(Math.min(1, bend) / 2) * 2, th, { rot: -Math.atan2(dy, dx) * 180 / Math.PI, ch: k % 2 ? ch.laneB : ch.laneA, z: "B5", zo: 3 + (k % 2) }); } }
    for (const k of [1, 3, 4, 6]) line(lane(k / LANES), 1.3, { ch: ch.cord, z: "B5", zo: 6 }, 0.9, 1); }
  // ---- the banks. Upper: its snow face stands behind the edge; lower: the edge's lip, its shadow falling away
  line(edge(C.hi, 9), 20, { ch: ch.face, z: "B5", zo: 8 }); line(edge(C.hi, 20), 5, { ch: ch.lip, z: "B5", zo: 10 }); line(edge(C.hi, 27), 9, { ch: ch.mound, z: "B5", zo: 9 });
  line(edge(C.lo, -5), 12, { ch: ch.lip, z: "B5", zo: 10 }); line(edge(C.lo, -12), 8, { ch: ch.face, z: "B5", zo: 11 }); line(edge(C.lo, -20), 12, { ch: ch.under, z: "B5", zo: 8 });
  // the rope lights: red where the bank kills, ice blue where it holds him; a soft spill of the same light on the snow inside
  const spill = (k, m) => c.channel(COL[k].map((v, i) => Math.round(v * m + (COL.laneA[i] + COL.laneB[i]) / 2 * (1 - m))));
  for (const [A, KK, d] of [[C.lo, C.kLo, 1], [C.hi, C.kHi, -1]]) { let a = 0; const I = d > 0 ? C.iLo : C.iHi, kind = i => KK[i] ? "red" : I[i] ? "ice" : "";
    for (let i = 1; i <= C.n; i++) if (i === C.n || kind(i) !== kind(a)) { const k = kind(a), b = Math.min(i, C.n - 1); if (k && b > a) { const pts = edge(A, 0, a, b);
        if (k === "ice") line(edge(A, -d * 5, a, b), 10, { ch: ch.iceDk, z: "B3", zo: 1 });
        line(pts, k === "ice" ? 4.5 : 4, { ch: ch[k], z: "B3", zo: 3 }, 0.6, 2); line(edge(A, 0, a, b), 1.4, { ch: k === "ice" ? ch.bulbI : ch.bulb, z: "B3", zo: 4 }, 0.6, 1);
        for (const [o, m] of [[17, 0.09], [12.5, 0.18], [8, 0.32], [4, 0.5]]) line(edge(A, d * o, a, b), 6, { ch: spill(k, m), z: "B5", zo: 12 }, 0.7, 3); }
      a = i; } }

  // ---- floodlight masts behind the upper bank: a head, a beam and a pool on the snow, switched on as he comes (no flash: half a second)
  const lampX = []; for (let x = -120, k = 0; x < xEnd - 40; x += 292 + (k % 3) * 22, k++) { if (Object.values(G).some(g => Math.abs(g - x) < 70) || P.gates.some(g => Math.abs(g.x - x) < 46)) x += 80; lampX.push(x); }
  for (const x of lampX) { const sec = C.secOf(x), rgb = FLOOD[sec], by = hi(x) + 26, H = 62, px = x - 6, py = (lo(x) + hi(x)) / 2, g = c.group(), on = x > 420;
    U(x, by, 0, H / 2, 4, H, { ch: ch.mast, z: "B1", zo: DZ(by) }); U(x, by, 0, H, 26, 5, { ch: ch.mast, z: "B1", zo: DZ(by) }); disk(x + 16, by - 2, 40, 9, { ch: shade, z: "B3", zo: 0 });
    for (const lx of [-9, 0, 9]) { U(x, by, lx, H - 5, 7, 6, { ch: ch.mast, z: "B1", zo: DZ(by) + 1 }); U(x, by, lx, H - 6, 5.4, 4, { ch: ch.lamp, z: "B1", zo: DZ(by) + 2, groups: [g] }); }
    const [hx, hy] = at(x, by, 0, H - 6), ga = glow(rgb, 0.035);
    pool(px, py, 350, 190, rgb, 0.36, { z: "B4", zo: 6, groups: [g] });
    { const dx = hx - px, dy = hy - py, len = Math.hypot(dx, dy); for (const w of [176, 140, 104, 68]) tri(px, py, w, len, { ch: ga, z: "B2", zo: 3, groups: [g] }, Math.atan2(dx, dy) * 180 / Math.PI); }
    halo(x, by, 0, H - 6, 62, 44, rgb, 0.7, { z: "T1", zo: 40, groups: [g] });
    if (on) { c.hideAtStart(g); out.push(K.alpha(x - 330, g, 1, 0.5)); } }

  // ---- slalom poles: red and blue in turn, a flag on each; the hidden hazard is its foot, ringed in light
  C.poles.forEach((q, i) => { const k = i % 2 ? "poleB" : "poleR", z = DZ(q.y); halo(q.x, q.y, 0, 0, 44, 32, COL[k], 0.6, { z: "B2", zo: 5 }); disk(q.x, q.y, 14, 12, { ch: ch.redDk, z: "B3", zo: 6 }); disk(q.x, q.y, 9.5, 8, { ch: ch.red, z: "B3", zo: 7 });
    U(q.x, q.y, 0, 14, 3.4, 28, { ch: ch[k], z: "T1", zo: z }); U(q.x, q.y, -0.8, 14, 1, 28, { ch: ch.white, z: "T1", zo: z + 1 }); U(q.x, q.y, 7, 23, 12, 9, { ch: ch[k], z: "T1", zo: z }); U(q.x, q.y, 7, 23, 12, 1.6, { ch: ch.white, z: "T1", zo: z + 1 }); });

  // ---- gates: a line of light across the snow, a post on each bank, the mode's name on a board behind the upper bank
  // a name board stands above the course, or below it where the view has no room above: GD's progress bar covers the view's top ~18 units
  // (Night Slalom in GD, 2026-12-22: SWING and FINISH sat under it). -> [foot y, board height over the foot]
  const topOf = (x, by, ly) => { const [bx, y] = at(x, by, 0, ly + 17), t = c.tAt(x), cy = S3.camAt(aims, t); return (y - cy) * ZC - (bx - x - S3.AHEAD_GD) * ZS; }, VIEW_TOP = 160 / S3.ZOOM_GD - 22;
  const lowSigns = [], board = (x, by, ly, by2, ly2) => { const low = topOf(x, by, ly) > VIEW_TOP; if (process.env.NDBG) console.log("board x " + Math.round(x) + " top " + topOf(x, by, ly).toFixed(0) + " of " + VIEW_TOP.toFixed(0) + (low ? " -> below" : "")); if (low) lowSigns.push([x, by2 + ly2 / 2]); return low ? [by2, ly2] : [by, ly]; };
  const gatesG = c.group(); for (const ob of lv.objects) if (/^(10|11|12|13|47|660|1933)$/.test(String(ob.id))) ob.props = Object.assign({}, ob.props, { 57: (ob.props[57] ? ob.props[57] + "." : "") + gatesG });
  out.push(K.alpha(-190, gatesG, 0, 0));
  for (const g of P.gates) { if (g.with || g.finish) continue; const rgb = GATE[g.kind], cc = c.channel(rgb), l = lo(g.x), h = hi(g.x), m = (l + h) / 2, w = MODE[g.kind];
    rect(g.x, m, 7, h - l, { ch: glow(rgb, 0.75), z: "B2", zo: 6 }); rect(g.x, m, 22, h - l, { ch: glow(rgb, 0.2), z: "B2", zo: 6 }); rect(g.x, m, 44, h - l, { ch: glow(rgb, 0.1), z: "B2", zo: 6 });
    for (const y of [l - 3, h + 4]) { const z = DZ(y); U(g.x, y, 0, 17, 7, 34, { ch: ch.plate, z: "T1", zo: z }); U(g.x, y, 0, 17, 3, 32, { ch: cc, z: "T1", zo: z + 1 }); UD(g.x, y, 0, 36, 11, 11, { ch: cc, z: "T1", zo: z + 1 }); UD(g.x, y, 0, 36, 5, 5, { ch: ch.white, z: "T1", zo: z + 2 }); halo(g.x, y, 0, 36, 44, 44, rgb, 0.6, { z: "T3", zo: 1 }); }
    if (w) { const [by, ly] = board(g.x, h + 12, 60, l - 72, 26), W = 30 + w.length * 16; for (const lx of [-W / 2 + 8, W / 2 - 8]) U(g.x, by, lx, (ly - 8) / 2, 4, ly - 8, { ch: ch.mast, z: "B1", zo: DZ(by) }); U(g.x, by, 0, ly, W, 30, { ch: cc, z: "B1", zo: DZ(by) + 1 }); U(g.x, by, 0, ly, W - 4, 26, { ch: ch.plate, z: "B1", zo: DZ(by) + 2 });
      const [tx, ty] = at(g.x, by, 0, ly); out.push(...GL.text(tx, ty, w, { h: 15, style: "block", ch: ch.white, layer: 3, z: DZ(by) + 3, rot: tilt })); } }

  // ---- what stands on the hill. free(x, y, r): off the course, the masts, the gates and each other
  const FIN = board(G.end + 6, hi(G.end + 6) + 6, 54, lo(G.end + 6) - 78, 28);   // the finish board, placed before the hill fills
  const taken = []; for (const g of P.gates) taken.push([g.x, hi(g.x) + 40, g.finish ? 90 : 70], [g.x, lo(g.x) - 10, 40]); for (const x of lampX) taken.push([x, hi(x) + 45, 34]); for (const [x, y] of lowSigns) taken.push([x - 45, y, 50], [x, y, 55], [x + 45, y, 50]);
  const free = (x, y, r) => taken.every(q => Math.hypot(q[0] - x, (q[1] - y) * 1.3) > q[2] + r), take = (x, y, r) => taken.push([x, y, r]);
  const hiMax = (x, r) => { let m = -1e9; for (let u = -r; u <= r; u += 12) m = Math.max(m, hi(x + u)); return m; }, loMin = (x, r) => { let m = 1e9; for (let u = -r; u <= r; u += 12) m = Math.min(m, lo(x + u)); return m; };
  const fir = (x, y, s, lit) => { const z = DZ(y); disk(x + 12 * s, y - 1, 46 * s, 12 * s, { ch: shade, z: "B3", zo: 0 }); U(x, y, 0, 4 * s, 5 * s, 9 * s, { ch: ch.trunk, z: "B1", zo: z });
    [[36, 26, 7], [29, 23, 21], [20, 21, 34]].forEach(([w, h, ly], i) => { UT(x, y, 0, ly * s, w * s, h * s, { ch: i % 2 ? ch.firB : ch.fir, z: "B1", zo: z + i * 2 }); const [ax, ay] = at(x, y, -w * s * 0.1, (ly + h * 0.42) * s); tri(ax, ay, w * s * 0.42, h * s * 0.55, { ch: ch.firS, z: "B1", zo: z + i * 2 + 1 }, ROT); });
    if (lit) for (const [lx, ly] of [[-9, 13], [2, 11], [10, 15], [-6, 27], [6, 29], [0, 41]]) UD(x, y, lx * s, ly * s, 3.4, 3.4, { ch: ch.win, z: "B1", zo: z + 7 }); };
  const chalet = (x, y, s) => { const z = DZ(y); disk(x + 10, y - 2, 104 * s, 20 * s, { ch: shade, z: "B3", zo: 0 }); halo(x, y - 8 * s, 0, 0, 120 * s, 36 * s, COL.win, 0.4, { z: "B4", zo: 7 });
    U(x, y, 0, 15 * s, 66 * s, 30 * s, { ch: ch.wood, z: "B1", zo: z }); for (const ly of [6, 14, 22]) U(x, y, 0, ly * s, 66 * s, 1.4, { ch: ch.woodDk, z: "B1", zo: z + 1 });
    U(x, y, 20 * s, 48 * s, 8 * s, 16 * s, { ch: ch.woodDk, z: "B1", zo: z }); U(x, y, 20 * s, 57 * s, 10 * s, 4 * s, { ch: ch.roof, z: "B1", zo: z + 1 });
    UT(x, y, 0, 28 * s, 88 * s, 34 * s, { ch: ch.roof, z: "B1", zo: z + 2 }); UT(x, y, 0, 28 * s, 62 * s, 22 * s, { ch: ch.woodDk, z: "B1", zo: z + 3 }); U(x, y, 0, 28 * s, 88 * s, 3.4 * s, { ch: ch.roofDk, z: "B1", zo: z + 4 });
    for (const [lx, ly, w, h] of [[-20, 15, 14, 12], [20, 15, 14, 12], [0, 37, 10, 9]]) { U(x, y, lx * s, ly * s, (w + 3) * s, (h + 3) * s, { ch: ch.woodDk, z: "B1", zo: z + 5 }); U(x, y, lx * s, ly * s, w * s, h * s, { ch: ch.win, z: "B1", zo: z + 6 }); U(x, y, lx * s, ly * s, 1.4, h * s, { ch: ch.woodDk, z: "B1", zo: z + 7 }); halo(x, y, lx * s, ly * s, 46 * s, 38 * s, COL.win, 0.4, { z: "T1", zo: 30 }); }
    U(x, y, 0, 9 * s, 10 * s, 18 * s, { ch: ch.woodDk, z: "B1", zo: z + 5 }); };
  const COATS = ["coatA", "coatB", "coatC", "coatD"], person = (x, y, k, o = {}) => { const z = DZ(y), g = o.g ? [o.g] : null, W = o.z || "B1"; const q = zz => Object.assign({ z: W, zo: z + zz }, g ? { groups: g } : {}); disk(x + 4, y, 16, 5, { ch: shade, z: "B3", zo: 1, groups: g || undefined });
    U(x, y, 0, 5, 7, 10, Object.assign({ ch: ch.black }, q(0))); UD(x, y, 0, 14, 11, 15, Object.assign({ ch: ch[COATS[k % 4]] }, q(1))); UD(x, y, 0, 24, 9, 9, Object.assign({ ch: ch.skin }, q(2))); UD(x, y, 0, 27, 10, 6, Object.assign({ ch: ch[COATS[(k + 2) % 4]] }, q(3))); };
  // the chairlift over the ball's hillside: the cable on pylons, the chairs riding it slowly down to the start
  { const a = 1050, b = G.wave - 330, by = 596, H = 52, cg = c.group(); for (let x = a; x <= b + 1; x += (b - a) / 6) { U(x, by, 0, H / 2, 6, H, { ch: ch.mast, z: "B1", zo: 2 }); U(x, by, 0, H, 34, 4, { ch: ch.mast, z: "B1", zo: 2 }); disk(x + 14, by, 40, 10, { ch: shade, z: "B3", zo: 0 }); take(x, by + 20, 26); }
    const cy = by + H * ZC, x1 = -ZS * H; for (const d of [-3, 3]) line([[a - 200 + x1, cy + d], [(a + b) / 2 + x1, cy + d], [b + 200 + x1, cy + d]], 1.4, { ch: ch.cable, z: "B1", zo: 1 });
    for (let x = a - 120, i = 0; x < b + 620; x += 118, i++) { const gx = x, gy = cy - 3, q = (lx, ly, w, h, k, zz) => U(gx, gy, lx, ly, w, h, { ch: ch[k], z: "B1", zo: 3 + zz, groups: [cg] }); q(0, -8, 1.8, 16, "cable", 0); q(0, -21, 22, 3, "chair", 1); q(0, -16, 22, 9, "chair", 0); if (i % 3) { q(-5, -14, 7, 10, COATS[i % 4], 2); UD(gx, gy, -5, -7, 6.5, 6.5, { ch: ch.skin, z: "B1", zo: 5, groups: [cg] }); if (i % 2) { q(5, -14, 7, 10, COATS[(i + 1) % 4], 2); UD(gx, gy, 5, -7, 6.5, 6.5, { ch: ch.skin, z: "B1", zo: 5, groups: [cg] }); } } }
    out.push(K.move(x0 - 8, cg, -34 * (G.wave / V), 0, G.wave / V, 0)); for (let x = a - 150; x < b + 200; x += 60) take(x, by + 30, 16); }
  // the service roads the groomer and the torchlight run use: packed snow, kept clear of firs
  const ROADS = [[1300, G.wave - 120, 318, 34], [G.wave - 60, G.ship + 120, 266, 30]]; for (const [a, b, y, w] of ROADS) { rect((a + b) / 2, y + 2, b - a, w, { ch: ch.row0, z: "B5", zo: 2 }); for (const e of [a, b]) disk(e, y + 2, w * 1.6, w, { ch: ch.row0, z: "B5", zo: 2 }); for (const d of [-0.3, 0, 0.3]) rect((a + b) / 2, y + 2 + d * w, b - a, 1.4, { ch: ch.mound, z: "B5", zo: 3 }); }
  // the groomer working below the ball, its lamps on the snow ahead
  { const g = c.group(), x = 1500, y = 318, q = (lx, ly, w, h, k, zz, r) => U(x, y, lx, ly, w, h, { ch: ch[k], z: "B1", zo: DZ(y) + zz, groups: [g] }, r);
    disk(x + 6, y - 3, 92, 16, { ch: shade, z: "B3", zo: 0, groups: [g] }); q(0, 6, 62, 13, "track", 1); for (const lx of [-22, -8, 8, 22]) UD(x, y, lx, 6, 9, 9, { ch: ch.mast, z: "B1", zo: DZ(y) + 2, groups: [g] }); q(-4, 18, 56, 13, "cat", 2); q(-4, 13, 56, 2.4, "catDk", 3); q(8, 31, 26, 15, "cat", 2); q(12, 31, 17, 10, "glass", 3); q(40, 9, 5, 18, "mast", 3); q(-38, 9, 12, 6, "mast", 3); q(2, 41, 7, 5, "torch", 4);
    pool(x + 88, y + 2, 140, 52, COL.lamp, 0.34, { z: "B4", zo: 7, groups: [g] }, 7); halo(x, y, 25, 22, 24, 24, COL.lamp, 0.8, { z: "T1", zo: 30, groups: [g] }); halo(x, y, 2, 41, 34, 34, COL.torch, 0.7, { z: "T1", zo: 30, groups: [g] });
    out.push(K.move(700, g, 1500, 0, 1500 / (V * 0.62), 0)); }
  // the torchlight run: a line of skiers coming down beside the wave
  { const g = c.group(), n = 9, X = G.wave + 180, T = (G.ship - G.wave) / V; for (let i = 0; i < n; i++) { const x = X + i * 46, y = 262 + (i % 3) * 4; person(x, y, i, { g }); U(x, y, 8, 20, 2, 14, { ch: ch.trunk, z: "B1", zo: DZ(y) + 4, groups: [g] }); UD(x, y, 8, 29, 7, 9, { ch: ch.torch, z: "B1", zo: DZ(y) + 5, groups: [g] }); UD(x, y, 8, 30, 3, 4, { ch: ch.lamp, z: "B1", zo: DZ(y) + 6, groups: [g] }); halo(x, y, 8, 29, 44, 44, COL.torch, 0.75, { z: "T1", zo: 30, groups: [g] }); halo(x + 4, y, 0, 0, 84, 34, COL.torch, 0.34, { z: "B4", zo: 7, groups: [g] }); }
    out.push(K.move(G.wave - 250, g, V * 0.55 * T, 0, T, 0)); }
  // chalets where the hill is open, then the village at the finish
  const CH = [[160, 1], [G.wave + 700, -1], [G.ship + 240, 1], [G.swing + 330, 1]]; for (const [x] of CH) for (let u = 0; u < 400; u += 20) { const y = hiMax(x + u, 60) + 44; if (y < camY(x + u) + 175 && free(x + u, y + 20, 46)) { chalet(x + u, y, 0.8); take(x + u, y + 20, 50); break; } }
  for (const [dx, dy, s] of [[330, 60, 1], [560, 92, 0.85], [790, 58, 1.05], [1060, 86, 0.9], [1300, 60, 1]]) { const x = G.end + dx, y = hi(x) + dy; chalet(x, y, s); take(x, y + 20, 56 * s); }
  // the crowd along the finish
  for (let i = 0; i < 46; i++) { const x = G.end + 70 + i * 21 + R() * 8, y = hi(x) + 32 + (i % 2) * 11; if (free(x, y - 14, 6)) person(x, y, Math.floor(R() * 8)); }
  for (let i = 0; i < 26; i++) { const x = G.end + 112 + i * 33 + R() * 10, y = lo(x) - 44 - (i % 2) * 9; person(x, y, Math.floor(R() * 8)); }
  // firs last, wherever there is room on the hill
  let firs = 0; for (let x = -330; x < xEnd - 20; x += 15) for (const up of [1, 0]) { if (R() < 0.42) continue; const s = 0.75 + R() * 0.55; let y = up ? hiMax(x, 24) + 40 + R() * 150 : loMin(x, 26 * s) - 66 * s - R() * 70; const cy = camY(x); if (up ? y > cy + 270 : y < cy - 300) continue; if (!up && ROADS.some(r => x > r[0] - 30 && x < r[1] + 30 && y + 66 * s > r[2] - 14)) { y = Math.min(...ROADS.filter(r => x > r[0] - 30 && x < r[1] + 30).map(r => r[2])) - 16 - 66 * s - R() * 30; } if (!free(x, y + 14 * s, 17 * s)) continue; fir(x, y, s, x > G.end && R() < 0.45); take(x, y + 14 * s, 17 * s); firs++; }

  // ---- the start: a board counting him in on the beat
  { const x = 560, by = hi(x) + 14, W = 74; for (const lx of [-26, 26]) U(x, by, lx, 12, 5, 24, { ch: ch.mast, z: "B1", zo: DZ(by) }); U(x, by, 0, 45, W, 46, { ch: ch.rim, z: "B1", zo: DZ(by) + 1 }); U(x, by, 0, 45, W - 4, 42, { ch: ch.plate, z: "B1", zo: DZ(by) + 2 }); take(x, by + 30, 60);
    const [tx, ty] = at(x, by, 0, 45), steps = [["3", -6], ["2", -4], ["1", -2], ["GO", 0]]; steps.forEach(([s, b], i) => { const g = c.hideAtStart(c.group()), cc = c.channel(s === "GO" ? [120, 255, 150] : [255, 214, 120]); for (const q of GL.text(tx, ty, s, { h: 26, style: "block", ch: cc, layer: 3, z: DZ(by) + 3, rot: tilt, g })) out.push(q);
      out.push(K.alpha(c.xAt(beatT(b)), g, 1, 0), K.alpha(c.xAt(beatT(b + 2)), g, 0, i < 3 ? 0 : 0.4)); }); }
  // ---- the finish: a chequered line, an arch of light, a calm firework or two over the village
  { const x = G.end + 6, l = lo(x), h = hi(x), n = Math.round((h - l) / 11); for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) rect(x + (j - 1) * 11, l + (i + 0.5) * (h - l) / n, 11.2, (h - l) / n + 0.2, { ch: (i + j) % 2 ? ch.white : ch.black, z: "B3", zo: 8 });
    const [by, ly] = FIN, W = 150; for (const lx of [-W / 2, W / 2]) U(x, by, lx, (ly - 10) / 2, 7, ly - 10, { ch: ch.mast, z: "B1", zo: DZ(by) }); U(x, by, 0, ly, W + 16, 34, { ch: c.channel(GATE.ball), z: "B1", zo: DZ(by) + 1 }); U(x, by, 0, ly, W + 11, 29, { ch: ch.plate, z: "B1", zo: DZ(by) + 2 }); const [tx, ty] = at(x, by, 0, ly); out.push(...GL.text(tx, ty, "FINISH", { h: 17, style: "block", ch: ch.white, layer: 3, z: DZ(by) + 3, rot: tilt })); halo(x, by, 0, ly, 230, 90, GATE.ball, 0.3, { z: "T1", zo: 30 });
    const FW = [[108.6, 230, 104, [255, 190, 90]], [109.8, 430, 118, [120, 220, 255]], [111, 600, 100, [255, 120, 200]], [112.2, 760, 118, [255, 220, 130]], [113.4, 880, 100, [140, 255, 170]]];
    for (const [b, dx, dy, rgb] of FW) { const xb = G.end + dx, yb = hi(xb) + dy, tb = c.xAt(beatT(b)), cc = glow(rgb, 0.9), g0 = c.hideAtStart(c.group()); disk(xb, yb, 90, 90, { ch: glow(rgb, 0.16), z: "T1", zo: 32, groups: [g0] }); out.push(K.alpha(tb, g0, 1, 0.12), K.alpha(c.xAt(beatT(b) + 0.5), g0, 0, 0.9));
      for (let i = 0; i < 14; i++) { const a = i / 14 * 2 * Math.PI + 0.2, r = 34 + (i % 2) * 14, g = c.group(); disk(xb + Math.cos(a) * 4, yb + Math.sin(a) * 4, 14, 2.6, { rot: -a * 180 / Math.PI, ch: cc, z: "T1", zo: 33, groups: [g, g0] }); out.push(K.move(tb, g, Math.cos(a) * r, Math.sin(a) * r - 6, 1.1, 3)); } } }

  // ---- the skier (Snow Games' own: lib/snow3d.js), a headlamp's light on the snow ahead of him
  { const body = c.group(), S = S3.SKIER, skc = {}, sk = k => k === "jacket" ? ch.blue : skc[k] || (skc[k] = c.channel(hex(S3.SKIER_COL[k] || S3.SC[k]), {}));
    const g = c.group(); S3.skiCentred().forEach((q, i) => out.push(K.obj(211, x0, y0, { z: "T2", groups: [g], ch: sk(q.c), zo: 2 + i, sx: q.w / B * S, sy: q.h / B * S })));
    const kGo = p.findIndex(q => q.mode !== p[0].mode); out.push(FX.T.lockPlayer(x0 - 10, g, kGo / TPS + 0.05, { y: true }), K.trig(3016, p[kGo].x - 2, { 51: String(g), 138: "1", 339: "1", 340: "-90", 298: "50000", 316: "1000", 64: "1", 67: "1", 96: "1", 116: "1", 507: "1" }));
    const PART = (q, zo, gs) => { const lx = q.x * S, ly = q.y * S, w = q.t === "r" ? B : 8; out.push(K.obj(q.t === "r" ? 211 : 1764, x0 + lx * ZC - ly * ZS, y0 - 3 * S + lx * ZS + ly * ZC, { z: "T2", groups: gs, rot: ROT + (q.rot || 0), ch: sk(q.c), zo, sx: q.w / w * S, sy: q.h / w * S })); };
    const xs = p.map(q => q.x), ys = p.map(q => q.y), ms = p.map(q => q.mode), yawG = {}; for (const yw of S3.YAWS) { const gg = yawG[yw] = c.group(); S3.skierParts(yw).forEach((q, i) => PART(q, 10 + i, [gg, body])); if (yw) out.push(K.alpha(x0 - 14, gg, 0, 0)); }
    { const pa = S3.bodyYaws(xs, ys, ms); let cur = 0; for (let i = 0; i < pa.length; i++) if (pa[i] !== cur) { out.push(K.alpha(p[i].x, yawG[cur], 0, S3.YAW_FADE), K.alpha(p[i].x, yawG[pa[i]], 1, S3.YAW_FADE)); cur = pa[i]; } }
    const segs = []; for (const q of p) if (!segs.length || segs[segs.length - 1].mode !== q.mode) segs.push({ x: q.x, mode: q.mode }); const icG = {};
    for (const m of new Set(segs.map(q => q.mode))) { const gg = icG[m] = c.group(); S3.iconParts(m).forEach((q, i) => PART(q, 70 + i, [gg, body])); if (m !== segs[0].mode) out.push(K.alpha(x0 - 14, gg, 0, 0)); } segs.forEach((s, k) => { if (k) for (const m in icG) out.push(K.alpha(s.x, icG[m], m === s.mode ? 1 : 0, 0.1)); });
    out.push(FX.T.lockPlayer(x0 - 10, body, t1 + 25, { y: true }));
    // a fall he can see (the real player is hidden): snow thrown up round him and a red ring, by GD's on-death trigger (1812)
    { const gDie = c.group(), ring = c.channel([255, 70, 80], { opacity: 0.55 }); disk(x0, y0, 62, 48, { ch: ring, z: "T2", zo: 90, groups: [body, gDie] });
      for (let k = 0; k < 14; k++) { const a = k * Math.PI / 7 + 0.2, r = 15 + (k % 3) * 9; disk(x0 + Math.cos(a) * r, y0 + Math.sin(a) * r * 0.8 + 5, 12 - (k % 3) * 2.6, 10 - (k % 3) * 2.2, { ch: k % 2 ? ch.white : ch.lip, z: "T2", zo: 91, groups: [body, gDie] }); }
      out.push(FX.T.toggle(x0 - 9, gDie, false), FX.T.onDeath(x0 + 60, gDie)); }
    // the headlamp: pools of light ahead of him, turned gently to where the run goes (the pattern, not each click)
    const beam = c.group(), hub = c.group(); out.push(K.obj(1764, x0, y0, { z: "B4", groups: [beam, hub], ch: ch.dip, sx: 0.05, sy: 0.05 }));
    pool(x0 + 84, y0, 170, 64, [255, 236, 196], 0.3, { z: "B4", zo: 8, groups: [beam] }); pool(x0 + 56, y0, 96, 34, [255, 236, 196], 0.16, { z: "B4", zo: 8, groups: [beam] }, 5);
    disk(x0 + 5, y0 - 8, 34, 9, { ch: shade, z: "B3", zo: 9, groups: [body] }); out.push(FX.T.lockPlayer(x0 - 10, beam, t1 + 25, { y: true }));
    { const pa = S3.patternAngles ? S3.patternAngles(xs, ys) : S3.bodyAngles(xs, ys, ms).map(a => a * S3.BODY_K); let cur = 0; for (let i = 0; i < pa.length; i++) { const a = ms[i] === "cube" ? 0 : Math.max(-20, Math.min(20, pa[i])) * 0.7; if (a !== cur) { out.push(K.rotate(p[i].x, beam, -(a - cur), 0.45, { centre: hub, ease: 1 })); cur = a; } } }
    out.push(FX.T.hidePlayer(x0 - 12)); const TR = require("./skitrail.js"); out.push(...TR.trail({ K, FX, c, x0, y0, secs: t1 + 25, spans: [{ name: "tracks", from: x0, to: null, speed: Math.round(V) }], S }));
    // the jacket: yellow upside down, blue the right way up. It turns at portals only; a mode gate sets it to the gravity he leaves the
    // gate with (the ball's own clicks flip him too: Night Slalom v1 skied the whole wave the right way up in yellow)
    for (const g2 of P.gates) { if (g2.with && !g2.finish) continue; const q = p.find(s => s.x >= g2.x - 60 && s.mode === g2.kind) || p[p.length - 1], up = g2.kind === "up" || (g2.kind !== "down" && q.grav < 0);
      if (!g2.finish || g2.kind === "down") out.push(K.colour(g2.x - 16, ch.blue, up ? YELLOW : BLUE, 0.2)); } }

  // ---- camera, cover, sign
  out.push(FX.T.camRotate(x0 - 30, tilt, 0), FX.T.camRotate(c.xAt(0.85), tilt, 0), FX.T.zoom(x0 - 30, S3.ZOOM_GD, 0), FX.T.zoom(c.xAt(0.85), S3.ZOOM_GD, 0));
  // (the last camera points stop at the level's end: the camera comes to rest and he skis on; past it they would join the `late` deco)
  const MACH = c.group(); out.push(K.alpha(-200, MACH, 0, 0)); for (const a of aims) { const ag = c.group(); out.push(K.obj(211, Math.min(a.x + S3.AHEAD_GD, xStop + 25), a.y, { groups: [MACH, ag], props: { 135: "1" } }), K.trig(1914, c.xAt(a.t), { 71: String(ag), 10: String(S3.CAM_STEP), 30: "0", 85: "2" })); }
  const cov = require("./startfade.js").cover(out, p, { group: c.group(), until: 1.0, fade: 0.4 }); out.push(...cov, FX.T.hideGameUI(-2));
  const endX = p[p.length - 1].x, secs = Math.min(5, c.tAt(endX) - c.tAt(G.end + 40)), tS = c.tAt(endX) - secs, vx = c.xAt(tS) + S3.AHEAD_GD, vy = S3.camAt(aims, tS), sig = SG.overlay({ endX, xOfT: c.xAt, tOfX: c.tAt, secs, cam: vy, dx: S3.AHEAD_GD + 215, top: -34 });
  for (const q of sig) { if (q.id === 1007 || q.id === 901) continue; const dx = q.x - vx, dy = q.y - vy; q.x = +(vx + dx * ZC - dy * ZS).toFixed(2); q.y = +(vy + dx * ZS + dy * ZC).toFixed(2); q.rot = +((q.rot || 0) + ROT).toFixed(2); }
  out.push(K.colour(-45, 1000, COL.row2, 0), K.colour(-45, 1001, COL.row0, 0), K.colour(-45, 1002, COL.row1, 0));
  const DECO = new Set([211, 693, 1764, 1293]), late = c.group(), D = 900; let nLate = 0;
  const all = [...out, ...sig, ...c.prelude()].filter(q => { if (q.x <= xStop + 30) return true; if (!DECO.has(q.id)) return false; q.x = +(q.x - D).toFixed(2); q.props["57"] = (q.props["57"] ? q.props["57"] + "." : "") + late; nLate++; return true; }); all.push(K.move(x0 - 6, late, D, 0, 0, 0));
  // the run-out's hidden floor goes on past the level's end (GD plays ~1.4 s past the last object: he fell off its edge): blocks built 900 back too
  { const f = P.pads.filter(q => q.hidden).pop(); if (f) for (const q of require("./nightski.js").strip(f.x1, f.x1 + 420, f.y, 1)) { q.x = +(q.x - D).toFixed(2); q.props["57"] = String(late); all.push(q); } }
  lv.objects.push(...all); lv.header = SG.header(c.header(K.channels(lv.header, { 1000: { rgb: COL.row2 }, 1001: { rgb: COL.row0 } })), {});
  console.log("night look: " + all.length + " objects, " + lampX.length + " floodlights, " + firs + " firs, " + C.poles.length + " poles, sign from " + tS.toFixed(1) + " s");
  return lv;
}
module.exports = { dress };
