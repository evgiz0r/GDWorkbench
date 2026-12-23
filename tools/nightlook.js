// The night look of the ski level (tools/nightski.js): require("./nightlook.js").dress(L, lv) -> lv with the course drawn round its hidden
// hazards. Seen from above like Snow Games (camera tilted S3.TILT_GD, heights straight up the screen). Rebuilt 2026-12-23 after Evgeni on v3
// ("the lights are way too strong", "I can't see the red pillars properly", "the gameplay is way too small on the screen", "the deco is just
// the same across everything", "zero anything interesting actually happening"). The rules it is built on:
//   - three things only read as gameplay, the same everywhere: RED = kills (a thick net along the course, a red ring round every island),
//     CYAN = ice that holds him, WHITE chevrons = a click. The piste is always lighter than the hill, the edges brighter than any deco.
//   - no pools of light, no beams, no lamp discs: a lit thing is a flat bright colour; the light of a place is its palette (PLACES), and
//     every place change is a colour trigger on the same channels.
//   - close: ZOOM per place (0.85 to 1, v3 had 0.75); it opens out once, for the jump over the gorge.
//   - seven places, each with its own props and one thing that happens: the lodge and the falling snow; the jump over a gorge; the moonlit
//     forest; a ravine with an avalanche at his back; the ice cave it slams shut; the floodlit park with its crowd; the village; the finish.
// Nothing pulses (his "I don't want the pulses"): what moves goes one way at one speed. DEPTH3D.md "Night ski".
"use strict";
const FX = require("./effects.js"), K = require("./scenekit.js"), S3 = require("../lib/snow3d.js"), SG = require("./signature.js"), GL = require("./glyphs.js"), { GD } = require("./io.js");
const TPS = 240, B = 30;
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), rng = seed => { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
// the same everywhere
const COL = { red: [255, 58, 74], redDk: [128, 16, 38], post: [255, 226, 226], ice: [96, 232, 255], iceHi: [240, 254, 255], iceDk: [20, 92, 168], iceMd: [44, 142, 214], white: [255, 255, 255], black: [18, 22, 38], ink: [24, 32, 62], mast: [58, 70, 98], wood: [122, 74, 50], woodDk: [66, 38, 32], win: [255, 212, 120],
  rock: [92, 98, 124], rockHi: [142, 150, 178], rockDk: [54, 58, 82], crys: [86, 190, 236], crysHi: [190, 240, 255], crysDk: [36, 96, 160], orange: [255, 138, 48], pink: [255, 84, 160], yellow: [255, 204, 31], blue2: [70, 130, 255], green: [92, 220, 130], chasm: [8, 10, 26], chasmB: [16, 22, 48], river: [44, 92, 150], coat: [200, 62, 70], skin: [240, 200, 170], fur: [120, 84, 60], bulbs: [255, 236, 190] };
// what a place is made of: pA / pB the piste and its shaded side, cord its grooming, hill / mound / dip the snow outside, lip / face the bank, fir / firHi / firS (snow) the trees, roof
const PLACES = {
  summit: { pA: [104, 138, 204], pB: [92, 124, 190], cord: [122, 156, 218], hill: [32, 50, 100], mound: [44, 66, 122], dip: [24, 38, 80], lip: [186, 210, 248], face: [58, 82, 144], fir: [16, 50, 62], firHi: [28, 76, 82], firS: [168, 194, 238], roof: [186, 206, 242] },
  air: { pA: [86, 116, 186], pB: [74, 102, 170], cord: [104, 134, 200], hill: [22, 34, 78], mound: [32, 48, 98], dip: [16, 24, 58], lip: [168, 196, 244], face: [44, 62, 118], fir: [14, 40, 56], firHi: [24, 62, 74], firS: [150, 178, 226], roof: [170, 192, 232] },
  open: { pA: [84, 142, 158], pB: [70, 124, 142], cord: [106, 164, 176], hill: [12, 42, 54], mound: [20, 60, 70], dip: [8, 30, 42], lip: [176, 226, 226], face: [38, 88, 100], fir: [8, 48, 46], firHi: [20, 82, 70], firS: [150, 206, 204], roof: [170, 210, 214] },
  ravine: { pA: [138, 140, 178], pB: [120, 122, 160], cord: [158, 160, 196], hill: [40, 38, 66], mound: [58, 56, 90], dip: [28, 26, 50], lip: [214, 214, 240], face: [82, 80, 120], fir: [36, 48, 62], firHi: [54, 70, 84], firS: [190, 194, 222], roof: [190, 192, 220] },
  cave: { pA: [48, 88, 146], pB: [38, 72, 126], cord: [64, 108, 168], hill: [10, 14, 40], mound: [16, 24, 60], dip: [6, 8, 26], lip: [92, 150, 214], face: [22, 40, 86], fir: [20, 60, 110], firHi: [40, 100, 160], firS: [120, 190, 240], roof: [120, 170, 220] },
  park: { pA: [186, 200, 236], pB: [168, 184, 224], cord: [204, 216, 246], hill: [54, 54, 112], mound: [72, 72, 138], dip: [42, 42, 92], lip: [240, 244, 255], face: [110, 116, 178], fir: [30, 70, 84], firHi: [44, 100, 104], firS: [210, 220, 248], roof: [220, 226, 250] },
  village: { pA: [150, 142, 186], pB: [134, 126, 170], cord: [170, 162, 202], hill: [44, 34, 78], mound: [62, 48, 100], dip: [32, 24, 60], lip: [232, 222, 246], face: [88, 74, 128], fir: [20, 56, 60], firHi: [36, 86, 80], firS: [206, 204, 236], roof: [214, 210, 240] } };
const PLACE_OF = [["summit", 0], ["air", 24], ["open", 33.4], ["ravine", 62], ["cave", 77], ["park", 92], ["village", 124]];
// the camera's zoom, from a beat on, over so many beats
const ZOOM = [[24.5, 0.72, 3], [31.5, 0.84, 3], [77, 0.88, 2], [92, 0.96, 2], [124, 0.84, 3], [153, 0.78, 5]], ZOOM0 = 1;
const YELLOW = [255, 204, 31], BLUE = [47, 123, 255];
const GATE = { ball: [255, 140, 60], wave: [60, 224, 255], ship: [255, 96, 196], swing: [150, 255, 110], up: YELLOW, down: [64, 132, 255], cube: [255, 255, 255] }, MODE = { ball: "BALL", wave: "WAVE", ship: "SHIP", swing: "SWING" };

function dress(L, lv0) {
  const { P, events } = L, NS = require("./nightski.js"), C = Object.assign({}, L.K), PAD = 60, lv = { header: lv0.header, objects: lv0.objects.slice() }, R = rng(4711), out = [];
  // the course runs on past the level's end, so the last view is full; what stands past it is built inside and moved out at the start
  for (const k of ["lo", "hi", "kLo", "kHi", "iLo", "iHi"]) { const a = Array.from(C[k]).slice(0, C.n), z = k === "lo" || k === "hi" ? a[C.n - 1] : 0; for (let i = 0; i < PAD; i++) a.push(z); C[k] = a; } C.n += PAD;
  const run = GD.run(GD.makeWorld(lv.objects, lv.header), events); if (!run.done) throw new Error("nightlook: the route dies at x " + Math.round(run.path[run.path.length - 1].x));
  const p = run.path, x0 = p[0].x, y0 = p[0].y, t1 = (p.length - 1) / TPS, xStop = C.xEnd, xEnd = C.xEnd + 640, G = C.G, SP = NS.SONG.period, beatT = NS.beatT, xB = b => c.xAt(beatT(b));
  const c = FX.context({ path: p, grid: { t0: beatT(0), period: SP }, ch0: 500, group0: 7001, share: true });
  const ch = { blue: c.channel(BLUE, { own: true }) }; for (const k in COL) ch[k] = c.channel(COL[k]);
  for (const k in PLACES.summit) ch[k] = c.channel(PLACES.summit[k], { own: true });
  PLACE_OF.forEach(([n, b], i) => { if (i) for (const k in PLACES[n]) out.push(K.colour(xB(b) - 24, ch[k], PLACES[n][k], n === "cave" || n === "park" ? 0.35 : 0.9)); });
  const placeX = x => { let r = "summit"; for (const [n, b] of PLACE_OF) if (x >= xB(b)) r = n; return r; };
  const soft = (rgb, op) => c.channel(rgb, { opacity: op }), shade = soft([6, 10, 28], 0.32);
  const tilt = S3.TILT_GD, TT = tilt * Math.PI / 180, ZS = Math.sin(TT), ZC = Math.cos(TT), ROT = -tilt;
  const XS = i => C.X(i), idx = x => Math.max(0, Math.min(C.n - 1, Math.round((x - C.x0) / C.step))), lo = x => C.lo[idx(x)], hi = x => C.hi[idx(x)];
  const DZ = y => 60 - Math.round((y - 300) / 14);                      // far first: nearer things cover what is behind them
  // ---- pieces: flat on the snow (the field's axes), or standing (straight up the screen from a foot at bx, by)
  const rect = (x, y, w, h, o) => out.push(K.obj(211, x, y, Object.assign({ sx: w / B, sy: h / B }, o)));
  const disk = (x, y, w, h, o) => out.push(K.obj(1764, x, y, Object.assign({ sx: w / 8, sy: h / 8 }, o)));
  const at = (bx, by, lx, ly) => [bx + lx * ZC - ly * ZS, by + lx * ZS + ly * ZC];
  const U = (bx, by, lx, ly, w, h, o, r = 0) => { const [x, y] = at(bx, by, lx, ly); rect(x, y, w, h, Object.assign({ rot: ROT + r }, o)); };
  const UD = (bx, by, lx, ly, w, h, o) => { const [x, y] = at(bx, by, lx, ly); disk(x, y, w, h, Object.assign({ rot: ROT }, o)); };
  // an isosceles triangle of two right ones: base centre at x, y, w wide, h tall, turned by rot (GD's clockwise degrees)
  const tri = (x, y, w, h, o, rot = 0) => { const a = -rot * Math.PI / 180, cs = Math.cos(a), sn = Math.sin(a); for (const d of [-1, 1]) { const ox = d * w / 4, oy = h / 2; out.push(K.obj(693, x + ox * cs - oy * sn, y + ox * sn + oy * cs, Object.assign({ sx: w / 2 / B, sy: h / B, rot }, o, { flipX: d > 0 }))); if (d > 0) out[out.length - 1].flipX = true; } };
  const UT = (bx, by, lx, ly, w, h, o) => { const [x, y] = at(bx, by, lx, ly); tri(x, y, w, h, o, ROT); };
  // ---- lines along the course: simplified, then one turned bar per piece, the ends overlapping
  const simp = (pts, tol) => { const keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1; const st = [[0, pts.length - 1]];
    while (st.length) { const [a, b] = st.pop(); let m = -1, md = tol; const [ax, ay] = pts[a], [bx, by] = pts[b], len = Math.hypot(bx - ax, by - ay) || 1; for (let i = a + 1; i < b; i++) { const d = Math.abs((bx - ax) * (pts[i][1] - ay) - (by - ay) * (pts[i][0] - ax)) / len; if (d > md) { md = d; m = i; } } if (m < 0 && bx - ax > 132 && b - a > 1) m = (a + b) >> 1; if (m > 0) { keep[m] = 1; st.push([a, m], [m, b]); } }
    return pts.filter((q, i) => keep[i]); };
  const line = (pts, th, o, tol = 0.8, over) => { const q = simp(pts, tol); for (let i = 0; i + 1 < q.length; i++) { const dx = q[i + 1][0] - q[i][0], dy = q[i + 1][1] - q[i][1], len = Math.hypot(dx, dy); rect((q[i][0] + q[i + 1][0]) / 2, (q[i][1] + q[i + 1][1]) / 2, len + (over ?? Math.min(th * 0.5, 6)), th, Object.assign({ rot: -Math.atan2(dy, dx) * 180 / Math.PI }, o)); } };
  const edge = (A, off, a = 0, b = C.n - 1) => { const pts = []; for (let i = a; i <= b; i++) pts.push([XS(i), A[i] + off]); return pts; };
  const at0 = (bx, by, lx, ly) => at(bx, by, lx, ly);
  // a triangle through any base: UT turned by r about its base centre, in upright axes
  const UTr = (bx, by, lx, ly, w, h, o, r) => { const [x, y] = at0(bx, by, lx, ly); tri(x, y, w, h, o, ROT + r); };
  // ---- the camera: a static camera eased along his way, held toward the middle of the course; AHEAD units in front of him
  const AHEAD = 84, midRaw = x => (lo(x) + hi(x)) / 2, mid = x => { let v = 0, n = 0; for (let u = -400; u <= 400; u += 40) { v += midRaw(Math.max(-300, Math.min(xStop, x + u))); n++; } return v / n; };
  const pyS = t => { let v = 0, n = 0; for (let u = -0.7; u <= 0.7; u += 0.1) { v += p[Math.max(0, Math.min(p.length - 1, Math.round((t + u) * TPS)))].y; n++; } return v / n; };
  const zoomAt = t => { let z = ZOOM0; for (const [b, v, d] of ZOOM) { const a = beatT(b), e = d * SP; if (t >= a) z = z + (v - z) * Math.min(1, (t - a) / e); } return z; };
  const aims = []; for (let t = S3.CAM_T0; t < t1 + 1; t += S3.CAM_STEP) { const u = t + S3.CAM_STEP, q = p[Math.min(p.length - 1, Math.round(u * TPS))], x = q.x + Math.max(0, u - t1) * NS.V1, room = 160 / zoomAt(u) - 78; const m = mid(x + AHEAD) * 0.55 + pyS(u) * 0.45; aims.push({ t, x, y: Math.max(q.y - room, Math.min(q.y + room, m)) }); }
  const camY = x => S3.camAt(aims, c.tAt(Math.max(x0, Math.min(p[p.length - 1].x, x))));
  const gor = P.gorge, inG = (x, m = 0) => x > gor[0] - m && x < gor[1] + m;

  // ---- the hill, one flat colour with long soft mounds, and the piste cut into it, always lighter: columns between the banks
  for (const [xa, xb] of [[-450, gor[0]], [gor[1], xEnd + 225]]) for (let k = 0, n = Math.ceil((xb - xa) / 150), w = (xb - xa) / n; k < n; k++) { const x = xa + (k + 0.5) * w, m = midRaw(x); for (let r = -4; r <= 4; r++) rect(x, Math.round(m / 150) * 150 + r * 150, w + 1, 151, { ch: ch.hill, z: "B5", zo: 0 }); }
  for (let x = -300; x < xEnd; x += 130) for (const up of [0, 1]) { if (inG(x, 260)) continue; const y = up ? hi(x) + 70 + R() * 150 : lo(x) - 70 - R() * 130; disk(x + R() * 90, y, 200 + R() * 170, 30 + R() * 30, { ch: R() < 0.6 ? ch.mound : ch.dip, z: "B5", zo: 1 }); }
  const COLW = 24; for (let x = -372; x < xEnd; x += COLW) { if (inG(x, 6)) continue; const l = lo(x) - 6, h = hi(x) + 6, n = Math.ceil((h - l) / 146), k = (h - l) / n; for (let j = 0; j < n; j++) rect(x, l + (j + 0.5) * k, COLW + 0.6, k + 0.6, { ch: ch.pA, z: "B5", zo: 3 }); }
  // the piste's shaded side along the lower bank, and the groomer's cords, level lines that slide by
  // a level line or band as far as the bank covers its ends
  const near2 = (A, x, f) => f(A[idx(x - 12)], A[idx(x)], A[idx(x + 12)]), inside = (y, h) => x => y - h / 2 > near2(C.lo, x, Math.max) - 30 && y + h / 2 < near2(C.hi, x, Math.min) + 30;
  const runs = (f, o) => { let a = null; for (let x = -372; x <= xEnd; x += COLW) { const ok = f(x) && !inG(x, 66) && x < xEnd - 20; if (ok && a == null) a = x; if (a != null && (!ok || x - a >= 144)) { if (x - a > 20) o(a, x); a = ok ? x : null; } } };
  for (let y = 300; y < 1000; y += 27) runs(inside(y, 2), (a, b) => rect((a + b) / 2, y, b - a + 0.5, 1.5, { ch: ch.cord, z: "B5", zo: 5 }));
  for (let y = 313.5; y < 1000; y += 54) runs(inside(y, 26), (a, b) => rect((a + b) / 2, y, b - a + 0.5, 25.6, { ch: ch.pB, z: "B5", zo: 4 }));
  // where the grooming stops before the gorge and starts after it: one straight line of piled snow
  for (const x of [Math.floor((gor[0] - 66 + 372) / COLW) * COLW - 372, Math.ceil((gor[1] + 66 + 372) / COLW) * COLW - 372]) { const l = lo(x), h = hi(x), n = Math.ceil((h - l) / 140); for (let j = 0; j < n; j++) rect(x, l + (j + 0.5) * (h - l) / n, 9, (h - l) / n + 0.3, { ch: ch.cord, z: "B5", zo: 6 }); }
  // old ski tracks: pairs of soft curves down the piste
  { const sm = (A, x) => { let v = 0; for (let u = -120; u <= 120; u += 24) v += A[idx(x + u)]; return v / 11; }, tk = soft([255, 255, 255], 0.16); for (const [f, k] of [[0.3, 0.004], [0.66, 0.0031]]) for (const d of [-3, 3]) { let pts = []; const cut = () => { if (pts.length > 3) line(pts, 1.6, { ch: tk, z: "B5", zo: 6 }, 0.8, 0.4); pts = []; }; for (let x = -300; x < xEnd - 30; x += 24) { if (inG(x, 30)) { cut(); continue; } const w = sm(C.hi, x) - sm(C.lo, x); pts.push([x, sm(C.lo, x) + w * (f + 0.16 * Math.sin(x * k + f * 9)) + d]); } cut(); } }

  // ---- the gorge: he leaves the ground over it. Its floor lies far below, so it slides by slower than the snow (0.45 of his speed)
  { const [a, b] = gor, W = b - a, m = midRaw((a + b) / 2), far = c.group(), zf = z => ({ z: "B5", zo: -20 + z }); for (let x = a - 40; x < b + 100; x += 140) for (let r = -3; r <= 3; r++) rect(x, m + r * 145, 141, 146, { ch: ch.chasm, ...zf(-3) });
    const F = (o, q) => Object.assign({}, zf(o), { groups: [far] }, q);
    for (let i = 0; i < 26; i++) { const x = a - 330 + R() * (W + 420), y = m - 380 + R() * 760; disk(x, y, 90 + R() * 130, 26 + R() * 40, F(0, { ch: ch.chasmB })); }
    const rv = []; for (let y = m - 400; y <= m + 400; y += 26) rv.push([(a + b) / 2 - 150 + 34 * Math.sin(y * 0.013) + 12 * Math.sin(y * 0.041), y]); line(rv, 22, F(1, { ch: ch.river }), 1, 4); line(rv.map(q => [q[0] - 4, q[1]]), 5, F(2, { ch: ch.iceMd }), 1, 4);
    for (let i = 0; i < 46; i++) { const u = R(), y = m - 90 + (R() - 0.5) * 190, x = (a + b) / 2 - 90 + u * 120; rect(x, y, 5, 4, F(3, { ch: ch.win, rot: ROT })); if (i % 3 === 0) rect(x, y + 4.5, 8, 4, F(3, { ch: ch.mast, rot: ROT })); }
    for (let i = 0; i < 40; i++) { const x = a - 300 + R() * (W + 380), y = m - 330 + R() * 660; tri(x, y, 9, 15, F(2, { ch: ch.fir }), ROT); }
    out.push(FX.T.lockPlayer(a - 300, far, c.tAt(b + 330) - c.tAt(a - 300), { modX: 0.45 }));
    // the two cliffs: broken edges, a snow lip, rock under it
    for (const [ex, d] of [[a, 1], [b, -1]]) for (let y = m - 420, i = 0; y < m + 420; y += 22, i++) { const j = (R() - 0.5) * 20, ln = 26 + R() * 34; if (d > 0) rect(ex + j / 2 + ln / 2 - 10, y, ln, 22.6, { ch: i % 2 ? ch.rock : ch.rockDk, z: "B5", zo: 8 }); else rect(ex + j / 2 - ln / 2 + 10, y, ln, 22.6, { ch: i % 2 ? ch.rockDk : ch.rock, z: "B5", zo: 8 });
      rect(ex - d * 22 + j / 2, y, 46, 22.8, { ch: y > lo(ex - d * 30) - 6 && y < hi(ex - d * 30) + 6 ? ch.pA : ch.hill, z: "B5", zo: 9 }); rect(ex + j / 2, y, 6, 22.8, { ch: ch.lip, z: "B5", zo: 10 }); }
    const st = soft([220, 236, 255], 0.4); for (let i = 0; i < 26; i++) rect(a - 60 + R() * (W + 120), m - 190 + R() * 380, 60 + R() * 80, 1.6, { ch: st, z: "T3", zo: 2 }); }

  // ---- the banks: the piste ends in a crisp snow lip, its dark side outside. Then what the edge does: red net or ice
  const pieces = (A, off, th, o, tol) => { let a = 0; for (let i = 1; i <= C.n; i++) { const g = i === C.n || inG(XS(i), 22) !== inG(XS(a), 22); if (g) { if (!inG(XS(a), 22) && i - a > 2) line(edge(A, off, a, i - 1), th, o, tol); a = i; } } };
  for (const [A, d] of [[C.hi, 1], [C.lo, -1]]) { pieces(A, d * 26, 16, { ch: ch.face, z: "B4", zo: 1 }); pieces(A, d * 14, 13, { ch: ch.lip, z: "B4", zo: 2 }); }
  for (const [A, KK, I, d] of [[C.lo, C.kLo, C.iLo, 1], [C.hi, C.kHi, C.iHi, -1]]) { let a = 0; const kind = i => I[i] ? "ice" : KK[i] ? "red" : "";
    for (let i = 1; i <= C.n; i++) if (i === C.n || kind(i) !== kind(a)) { const k = kind(a), b = Math.min(i, C.n - 1); // a scrap of net between two slabs reads as a torn picture: the slabs are joined instead
        if (k === "red" && XS(b) - XS(a) <= 24) { const e = Math.min(d * A[a], d * A[b]) * d; rect((XS(a) + XS(b)) / 2, e - d * 13, XS(b) - XS(a) + 14, 25, { ch: ch.iceDk, z: "B3", zo: 4 }); rect((XS(a) + XS(b)) / 2, e - d * 3, XS(b) - XS(a) + 24, 6.5, { ch: ch.ice, z: "B3", zo: 5 }); a = i; continue; } if (k === "red" && b > a) { line(edge(A, -d * 10, a, b), 13, { ch: ch.redDk, z: "B3", zo: 1 }, 0.7, 4); line(edge(A, -d * 2.5, a, b), 7, { ch: ch.red, z: "B3", zo: 3 }, 0.6, 3);
          line(edge(A, -d * 14.5, a, b), 2.6, { ch: ch.red, z: "B3", zo: 3 }, 0.7, 2); for (let j = a + 2; j < b - 1; j += 4) U(XS(j), A[j] - d * 9, 0, 0, 3, 19, { ch: ch.post, z: "B3", zo: 4 }); }
      a = i; } }
  // ice: every pad he can ride, a slab of blue ice with a bright cyan top where he slides; in the park the slabs are painted boxes
  const slabs = C.pads.filter(q => !q.hidden), PRESS = events.filter(e => e.type === "press").map(e => p[e.tick]);
  const slabOf = (x, y, dir) => slabs.find(e => e.dir === dir && x > e.x0 - 4 && x < e.x1 + 4 && Math.abs(e.y - y) < 4), kickAt = q => { const h = q.big ? 34 : 27, s = slabOf(q.x, q.y, q.dir) || { x0: q.x - h, x1: q.x + h }; return { a: Math.max(s.x0, q.x - h), b: Math.min(s.x1, q.x + h) }; }, KICK = P.kicks.map(q => Object.assign({ y: q.y }, kickAt(q)));
  slabs.forEach((q, i) => { const w = q.x1 - q.x0, xm = (q.x0 + q.x1) / 2, d = q.dir, park = q.x0 > G.park + 250 && q.x1 < G.village - 60 && !q.landing, y = q.y, T = 26, n = Math.ceil(w / 140);
    const bar = (off, th, cc, zo, m = 0) => { for (let j = 0; j < n; j++) rect(q.x0 + m + (j + 0.5) * (w - 2 * m) / n, y - d * off, (w - 2 * m) / n + 0.4, th, { ch: cc, z: "B3", zo }); };
    rect(xm, y - d * (T + 5), Math.min(w, 149), 8, { ch: shade, z: "B4", zo: 6 }); bar(T / 2, T, ch.iceDk, 5); bar(T / 2 + 1, T - 9, park ? (i % 2 ? ch.pink : ch.orange) : ch.iceMd, 6, 3);
    for (let x = q.x0 + 16; x < q.x1 - 14; x += 34) if (!KICK.some(k => Math.abs(k.y - y) < 4 && x > k.a - 7 && x < k.b + 7) && !(park && PRESS.some(e => e.grounded && Math.abs(e.y - d * 15 - y) < 9 && x > e.x - 21 && x < e.x + 14))) rect(x, y - d * (T / 2 + 1), 5, T - 9.5, { ch: park ? ch.white : ch.crys, z: "B3", zo: 7, rot: park ? 0 : 28 });
    bar(3, 6.5, ch.ice, 10); bar(1.2, 1.8, ch.iceHi, 11); });
  // a click: white chevrons on the slab he leaves, pointing across
  for (const q of PRESS) { const s = slabs.find(e => q.x > e.x0 - 4 && q.x < e.x1 + 30 && Math.abs(q.y - e.dir * 15 - e.y) < 9); if (!s || !q.grounded) continue; for (const k of [0, 1]) tri(q.x - 4 + k * 13 - 6, s.y - s.dir * 22, 13, 13, { ch: ch.white, z: "B3", zo: 11 }, s.dir > 0 ? 0 : 180); }

  // ---- standing things. Everything grows up the screen from its foot
  const fir = (x, y, s, o = {}) => { const z = (o.z || 0) + DZ(y), W = o.layer || "B1"; if (!o.noShade) disk(x + 9 * s, y, 40 * s, 9 * s, { ch: shade, z: "B4", zo: 7 }); U(x, y, 0, 4 * s, 5 * s, 9 * s, { ch: ch.woodDk, z: W, zo: z });
    [[36, 25, 7], [28, 22, 20], [19, 20, 32]].forEach(([w, h, ly], i) => { UT(x, y, 0, ly * s, w * s, h * s, { ch: i === 1 ? ch.firHi : ch.fir, z: W, zo: z + i }); UT(x, y, 0, (ly + h * 0.52) * s, w * s * 0.48, h * s * 0.48, { ch: ch.firS, z: W, zo: z + i }); });
    if (o.lit) for (const [lx, ly, k] of [[-9, 12, "yellow"], [4, 10, "pink"], [11, 14, "crys"], [-4, 25, "crys"], [6, 27, "yellow"], [0, 38, "pink"]]) U(x, y, lx * s, ly * s, 3.6 * s, 3.6 * s, { ch: ch[k], z: W, zo: z + 4 }, 45); if (o.lit) U(x, y, 0, 53 * s, 7 * s, 7 * s, { ch: ch.yellow, z: W, zo: z + 4 }, 45); };
  const chalet = (x, y, s, v = 0, o = {}) => { const W = o.layer || "B1", z = (o.z || 0) + DZ(y), q = zz => ({ z: W, zo: z + zz }), body = [ch.wood, ch.coat, ch.wood, ch.blue2][v % 4]; if (!o.noShade) disk(x + 10 * s, y - 1, 94 * s, 16 * s, { ch: shade, z: "B4", zo: 7 });
    U(x, y, 0, 15 * s, 62 * s, 30 * s, { ch: body, ...q(0) }); U(x, y, 0, 3 * s, 62 * s, 5 * s, { ch: ch.woodDk, ...q(1) }); U(x, y, 19 * s, 48 * s, 9 * s, 18 * s, { ch: ch.woodDk, ...q(0) }); U(x, y, 19 * s, 58 * s, 12 * s, 4 * s, { ch: ch.roof, ...q(1) });
    UT(x, y, 0, 27 * s, 84 * s, 33 * s, { ch: ch.roof, ...q(2) }); UT(x, y, 0, 27 * s, 58 * s, 21 * s, { ch: ch.woodDk, ...q(3) });
    for (const [lx, ly, w, h] of [[-19, 16, 14, 12], [19, 16, 14, 12], [0, 35, 9, 8]]) { U(x, y, lx * s, ly * s, (w + 3) * s, (h + 3) * s, { ch: ch.woodDk, ...q(4) }); U(x, y, lx * s, ly * s, w * s, h * s, { ch: ch.win, ...q(5) }); U(x, y, lx * s, ly * s, 1.4 * s, h * s, { ch: ch.woodDk, ...q(6) }); }
    U(x, y, 0, 9 * s, 11 * s, 18 * s, { ch: ch.woodDk, ...q(4) }); };
  const rock = (x, y, s, o = {}) => { const W = o.layer || "B1", z = (o.z || 0) + DZ(y), q = zz => ({ z: W, zo: z + zz }); if (!o.noShade) disk(x + 6 * s, y, 58 * s, 12 * s, { ch: shade, z: "B4", zo: 7 }); UTr(x, y, 6 * s, -2 * s, 46 * s, 34 * s, { ch: ch.rockDk, ...q(0) }, 6); UTr(x, y, -9 * s, -2 * s, 40 * s, 40 * s, { ch: ch.rock, ...q(1) }, -5); UTr(x, y, -17 * s, -2 * s, 19 * s, 30 * s, { ch: ch.rockHi, ...q(2) }, 4); UTr(x, y, -10.5 * s, 22 * s, 17 * s, 17 * s, { ch: ch.lip, ...q(3) }, -5); };
  const crystal = (x, y, s, dn = 1, o = {}) => { const W = o.layer || "B1", z = (o.z || 0) + DZ(y); [[-10, -16, 13, 34, "crysDk"], [11, 15, 14, 38, "crysDk"], [0, 0, 18, 54, "crys"], [-3.4, 0, 6, 47, "crysHi"], [8, 28, 9, 22, "crys"]].forEach(([lx, r, w, h, k], i) => { const [bx, by] = at(x, y, lx * s, 0); tri(bx, by, w * s, h * s, { ch: ch[k], z: W, zo: z + i }, (dn > 0 ? ROT : ROT + 180) + r * dn); }); };
  const snowman = (x, y, s, o = {}) => { const W = o.layer || "B1", z = (o.z || 0) + DZ(y), q = zz => ({ z: W, zo: z + zz }); UD(x, y, 0, 10 * s, 26 * s, 22 * s, { ch: ch.white, ...q(0) }); UD(x, y, 0, 27 * s, 18 * s, 17 * s, { ch: ch.white, ...q(1) }); U(x, y, 0, 20 * s, 17 * s, 4 * s, { ch: ch.coat, ...q(2) }); U(x, y, 0, 35 * s, 17 * s, 2.6 * s, { ch: ch.black, ...q(3) }); U(x, y, 0, 41 * s, 11 * s, 11 * s, { ch: ch.black, ...q(3) }); for (const lx of [-3.4, 3.4]) UD(x, y, lx * s, 29 * s, 2.4 * s, 2.4 * s, { ch: ch.black, ...q(3) }); U(x, y, 3 * s, 25.5 * s, 8 * s, 2.4 * s, { ch: ch.orange, ...q(4) }); };
  // Snow Games' own crowd (lib/snow3d.js), a little darker for the night
  const crowdC = {}, person = (x, y, kind, v, back) => { const z = DZ(y); S3.crowdParts(kind, v, back).forEach(q => { const cc = crowdC[q.c] || (crowdC[q.c] = c.channel(hex(S3.CROWD_COL[q.c]).map(u => Math.round(u * 0.86)))), a = { ch: cc, z: "B1", zo: z + (q.top ? 2 : q.g ? 1 : 0) }; if (q.t === "r") U(x, y, q.x, q.y, q.w, q.h, a); else UD(x, y, q.x, q.y, q.w, q.h, a); }); };

  // ---- islands in the course: the red ring is exactly what kills, what stands on it stays inside
  // a big disc (1764 is 8 units wide) has a soft, stepped rim in GD: the ring is turned bars, sharp at any size, the disc's rim under it
  const ring = (x, y, r, solid) => { if (solid) return disk(x, y, r * 2, r * 2, { ch: ch.red, z: "B3", zo: 12 }); const n = Math.round(14 + r * 0.22), th = 7, rm = r - th / 2, w = 2 * r * Math.tan(Math.PI / n) + 0.6; for (let i = 0; i < n; i++) { const a = i / n * 2 * Math.PI; rect(x + Math.cos(a) * rm, y + Math.sin(a) * rm, w, th, { ch: ch.red, z: "B3", zo: 14, rot: 90 - a * 180 / Math.PI }); } };
  let yardK = 0; for (const q of C.things) { const { x, y, r } = q, o = { layer: "B2", noShade: true, z: 0 }; const pole = q.kind === "pole";
    disk(x + 3, y - 5, r * 2 + 12, r * 2 + 10, { ch: shade, z: "B4", zo: 8 }); ring(x, y, r, pole); disk(x, y, r * 2 - (pole ? 11 : 6), r * 2 - (pole ? 11 : 6), { ch: pole ? ch.redDk : q.kind === "pillar" ? ch.crysDk : ch.mound, z: "B3", zo: 13 });
    if (pole) { const k = q.s > 0 ? "red" : "blue2"; U(x, y, 0, 21, 4.4, 42, { ch: ch.white, z: "T1", zo: DZ(y) }); U(x, y, 9.5, 34, 17, 14, { ch: ch[k], z: "T1", zo: DZ(y) + 1 }); U(x, y, 9.5, 34, 17, 3, { ch: ch.white, z: "T1", zo: DZ(y) + 2 }); }
    else if (q.kind === "grove") for (const [lx, ly, s] of [[4, 12, 0.95], [-36, -14, 1.15], [38, -18, 1.2], [0, -48, 1.5]]) fir(x + lx * r / 80, y + ly * r / 80, s * r / 80, o);
    else if (q.kind === "boulder") rock(x + r * 0.08, y - r * 0.5, r / 31, o);
    else if (q.kind === "pillar") crystal(x, y - r * 0.55, r / 30, 1, o);
    else { const v = r < 24 ? 1 : yardK++ % 4; if (v === 0) chalet(x, y - r * 0.62, r / 56, yardK >> 2, o); else if (v === 1) fir(x, y - r * 0.6, r / 34, { ...o, lit: true }); else if (v === 2) snowman(x, y - r * 0.62, r / 31, o); else chalet(x, y - r * 0.62, r / 56, (yardK >> 2) + 1, o); } }

  // ---- gates: a painted band across the snow and a banner post on each bank; a gravity gate has big arrows the way he will fall
  const topOf = (x, by, ly) => { const [bx, y] = at(x, by, 0, ly + 17), t = c.tAt(x), cy = S3.camAt(aims, t); return (y - cy) * ZC - (bx - x - AHEAD) * ZS; }, viewTop = x => 160 / zoomAt(c.tAt(x)) - 20;
  const lowSigns = [], board = (x, by, ly, by2, ly2) => { const low = topOf(x, by, ly) > viewTop(x); if (low) lowSigns.push([x, by2 + ly2 / 2]); return low ? [by2, ly2] : [by, ly]; };
  const gatesG = c.group(); for (const ob of lv.objects) if (/^(10|11|12|13|47|660|1933|200|201|202|203)$/.test(String(ob.id))) ob.props = Object.assign({}, ob.props, { 57: (ob.props[57] ? ob.props[57] + "." : "") + gatesG });
  out.push(K.alpha(-190, gatesG, 0, 0));
  for (const g of P.gates) { if (g.with || g.finish || g.quiet) continue; const rgb = GATE[g.kind], cc = c.channel(rgb), l = lo(g.x), h = hi(g.x), m = (l + h) / 2, w = MODE[g.kind], grav = g.kind === "up" || g.kind === "down", W = grav ? 40 : 22;
    const n = Math.ceil((h - l) / 140); for (let j = 0; j < n; j++) { rect(g.x, l + (j + 0.5) * (h - l) / n, W, (h - l) / n + 0.3, { ch: c.channel(rgb, { opacity: 0.55 }), z: "B4", zo: 3 }); for (const s of [-1, 1]) rect(g.x + s * W / 2, l + (j + 0.5) * (h - l) / n, 3, (h - l) / n + 0.3, { ch: cc, z: "B4", zo: 4 }); }
    if (grav) for (let y = l + 34; y < h - 16; y += 52) { tri(g.x, y - 10, 30, 20, { ch: ch.white, z: "B4", zo: 5 }, g.kind === "up" ? 0 : 180); }
    for (const y of [l - 14, h + 16]) { const z = DZ(y); U(g.x, y, 0, 20, 7, 40, { ch: ch.ink, z: "B1", zo: z }); U(g.x, y, 0, 20, 3.6, 38, { ch: cc, z: "B1", zo: z + 1 }); U(g.x, y, 12, 33, 20, 14, { ch: cc, z: "B1", zo: z + 1 }); U(g.x, y, 12, 33, 20, 3, { ch: ch.white, z: "B1", zo: z + 2 }); }
    if (w) { const [by, ly] = board(g.x + 54, hi(g.x + 54) + 22, 56, lo(g.x + 54) - 84, 26), X = g.x + 54, WW = 30 + w.length * 16; for (const lx of [-WW / 2 + 8, WW / 2 - 8]) U(X, by, lx, (ly - 8) / 2, 4, ly - 8, { ch: ch.mast, z: "B1", zo: DZ(by) }); U(X, by, 0, ly, WW, 30, { ch: cc, z: "B1", zo: DZ(by) + 1 }); U(X, by, 0, ly, WW - 4, 26, { ch: ch.ink, z: "B1", zo: DZ(by) + 2 });
      const [tx, ty] = at(X, by, 0, ly); out.push(...GL.text(tx, ty, w, { h: 15, style: "block", ch: ch.white, layer: 3, z: DZ(by) + 3, rot: tilt })); } }
  // the kickers: a dark plate set into the slab under the real pad, a yellow bar at each end
  for (const q of P.kicks) { const k = kickAt(q), d = q.dir, w = k.b - k.a, m = (k.a + k.b) / 2; rect(m, q.y - d * 13, w, 26, { ch: ch.ink, z: "B3", zo: 8 }); for (const u of [-1, 1]) for (const [o, t] of [[2.5, 5], [10, 3]]) rect(m + u * (w / 2 - o), q.y - d * 13, t, 26, { ch: ch.yellow, z: "B3", zo: 9 }); }

  // ---- outside the course. free(x, y, r): off the course, the gates and each other; each place has its own stock
  const FIN = board(G.finish + 6, hi(G.finish + 6) + 16, 60, lo(G.finish + 6) - 92, 28);   // the finish board, placed before the hill fills
  const taken = C.things.map(q => [q.x, q.y, q.r + 4]); for (const g of P.gates) if (!g.with) taken.push([g.x, hi(g.x) + 40, 34], [g.x + 54, hi(g.x) + 60, g.finish ? 90 : 60], [g.x, lo(g.x) - 20, 34]); for (const [x, y] of lowSigns) taken.push([x - 45, y, 50], [x, y, 55], [x + 45, y, 50]);
  const free = (x, y, r) => !inG(x, 70) && taken.every(q => Math.hypot(q[0] - x, (q[1] - y) * 1.3) > q[2] + r), take = (x, y, r) => taken.push([x, y, r]);
  const oHi = Float64Array.from(C.hi), oLo = Float64Array.from(C.lo); for (const q of slabs) for (let i = idx(q.x0); i <= idx(q.x1); i++) { if (q.dir < 0 && q.y > (lo(XS(i)) + hi(XS(i))) / 2 + 40 && hi(XS(i)) - q.y < 60) oHi[i] = Math.max(oHi[i], q.y + 26); if (q.dir > 0 && q.y - lo(XS(i)) < 60) oLo[i] = Math.min(oLo[i], q.y - 26); }
  const hiMax = (x, r) => { let m = -1e9; for (let u = -r; u <= r; u += 12) m = Math.max(m, oHi[idx(x + u)]); return m; }, loMin = (x, r) => { let m = 1e9; for (let u = -r; u <= r; u += 12) m = Math.min(m, oLo[idx(x + u)]); return m; };
  // up: the foot stands d over the bank; down: a thing H tall stands whole under the lower bank, d clear of it
  const upY = (x, r, d) => hiMax(x, r) + 34 + d, dnY = (x, r, H, d) => loMin(x, r) - 34 - H - d, seen = (x, y, m = 40) => Math.abs(y - camY(x)) < 160 / zoomAt(c.tAt(x)) + m + 40;
  const put = (x, up, r, H, d, f, force) => { const y = up ? upY(x, r, d) : dnY(x, r, H, d); if (!seen(x, y) || (!force && !free(x, y + H / 2, r))) return false; f(x, y); take(x, y + H / 2, Math.max(r, H / 2)); return true; };
  const each = (a, b, step, f) => { for (let x = a; x < b; x += step * (0.7 + 0.6 * R())) f(x, R() < 0.5); };
  let nProps = 0; const place = (...a) => { if (put(...a)) nProps++; };
  // the summit: the lodge, its lanterns, a lift, skis stuck in the snow, falling snow
  { place(70, 1, 74, 90, 6, (x, y) => chalet(x, y, 1.5, 0)); place(330, 1, 40, 60, 10, (x, y) => chalet(x, y, 0.9, 1)); place(470, 1, 14, 50, 6, (x, y) => snowman(x, y, 1)); place(610, 0, 40, 60, 6, (x, y) => chalet(x, y, 0.85, 3));
    for (let x = -80; x < G.air - 60; x += 118) { const y = upY(x, 6, -18); if (!free(x, y + 20, 8)) continue; U(x, y, 0, 14, 3, 28, { ch: ch.woodDk, z: "B1", zo: DZ(y) }); U(x, y, 0, 31, 10, 12, { ch: ch.woodDk, z: "B1", zo: DZ(y) + 1 }); U(x, y, 0, 31, 6.4, 8.4, { ch: ch.win, z: "B1", zo: DZ(y) + 2 }); take(x, y + 20, 10); }
    for (const X of [200, 560, 1250, 1900]) for (let i = 0; i < 4; i++) { const x = X + i * 13, y = upY(x, 4, 0); if (free(x, y + 14, 6)) U(x, y, 0, 15, 3.6, 32, { ch: [ch.coat, ch.blue2, ch.yellow, ch.green][i], z: "B1", zo: DZ(y) }, i % 2 ? 8 : -8); if (i === 3) take(X + 20, y + 14, 26); }
    // the chairlift behind the upper bank, its chairs riding slowly up the hill
    { const a = 960, b = G.air - 120, by = Math.max(...[0, 1, 2, 3, 4, 5, 6].map(i => hi(a + i * (b - a) / 6))) + 44, H = 62, cg = c.group(); for (let x = a; x <= b + 1; x += (b - a) / 5) { U(x, by, 0, H / 2, 6, H, { ch: ch.mast, z: "B1", zo: 2 }); U(x, by, 0, H, 34, 5, { ch: ch.mast, z: "B1", zo: 2 }); take(x, by + 20, 22); }
      const cy = by + H * ZC, xx = -ZS * H; for (let x = a - 200; x < b + 200; x += 140) for (const d of [-3, 3]) rect(x + 70 + xx, cy + d, 141, 1.6, { ch: ch.mast, z: "B1", zo: 1 });
      for (let x = a - 200, i = 0; x < b + 500; x += 104, i++) { const q = (lx, ly, w, h, k, zz) => U(x, cy - 3, lx, ly, w, h, { ch: ch[k], z: "B1", zo: 3 + zz, groups: [cg] }); q(0, -9, 2, 18, "mast", 0); q(0, -23, 26, 3.4, "ink", 1); q(0, -17, 26, 10, "ink", 0); if (i % 3) { q(-6, -15, 9, 12, ["coat", "blue2", "yellow"][i % 3], 2); UD(x, cy - 3, -6, -6, 8, 8, { ch: ch.skin, z: "B1", zo: 5, groups: [cg] }); if (i % 2) { q(6, -15, 9, 12, ["green", "coat", "pink"][i % 3], 2); UD(x, cy - 3, 6, -6, 8, 8, { ch: ch.skin, z: "B1", zo: 5, groups: [cg] }); } } }
      out.push(K.move(x0 - 8, cg, -30 * c.tAt(G.air), 0, c.tAt(G.air), 0)); for (let x = a - 150; x < b + 150; x += 60) take(x, by + 34, 20); }
    each(-330, G.air + 300, 24, (x, up) => { const s = 0.9 + R() * 0.75; place(x, up, 15 * s, 54 * s, R() * (up ? 90 : 70), (x, y) => fir(x, y, s)); }); }
  // the gorge's banks: rocks, a few firs
  each(G.air + 330, G.forest - 60, 50, (x, up) => { const s = 0.8 + R() * 0.7; if (R() < 0.6) place(x, up, 26 * s, 40 * s, R() * 40, (x, y) => rock(x, y, s)); else place(x, up, 18 * s, 54 * s, R() * 60, (x, y) => fir(x, y, s)); });
  // the forest: tall and thick, moon shadows across the snow, a cabin, two deer
  { const deer = (x, y, s) => { const z = DZ(y), q = (lx, ly, w, h, r = 0, k = "fur") => U(x, y, lx * s, ly * s, w * s, h * s, { ch: ch[k], z: "B1", zo: z }, r); for (const lx of [-9, -5, 6, 10]) q(lx, 7, 2.2, 14); q(0, 18, 24, 11); q(12, 27, 5, 15, 20); q(16, 34, 10, 6); for (const [lx, ly, r] of [[12, 42, -12], [17, 42, 14], [9, 45, -50], [20, 45, 50]]) q(lx, ly, 1.8, 11, r); q(-13, 21, 4, 5, 0, "lip"); };
    place(5000, 1, 40, 60, 0, (x, y) => chalet(x, y, 0.95, 0)); place(5560, 0, 22, 48, 0, (x, y) => deer(x, y, 1)); place(6480, 1, 22, 48, 0, (x, y) => deer(x, y, 1.05)); place(6540, 1, 20, 40, 14, (x, y) => deer(x, y, 0.8)); place(7000, 0, 40, 60, 0, (x, y) => chalet(x, y, 0.9, 2));
    each(G.forest + 60, G.ravine - 40, 19, (x, up) => { const s = 1 + R() * 0.75; place(x, up, 13 * s, 54 * s, R() * R() * 120, (x, y) => fir(x, y, s)); });
    const sh = soft([4, 24, 36], 0.26); for (let x = G.forest + 180; x < G.ravine - 200; x += 74 + R() * 60) { const h = hi(x), l = 60 + R() * 70; tri(x, h - 4, 22 + R() * 16, l, { ch: sh, z: "B5", zo: 7 }, 180 + 24); } }
  // the ravine: rock walls, dead trees, warning boards
  { each(G.ravine + 40, G.cave - 120, 34, (x, up) => { const s = 0.9 + R() * 1.1; if (R() < 0.75) place(x, up, 24 * s, 40 * s, R() * 50, (x, y) => rock(x, y, s)); else place(x, up, 10, 56, R() * 50, (x, y) => { const z = DZ(y); U(x, y, 0, 26, 5, 54, { ch: ch.woodDk, z: "B1", zo: z }, 7); for (const [lx, ly, r, h] of [[8, 30, 52, 20], [-4, 38, -48, 18], [9, 46, 40, 13]]) U(x, y, lx, ly, 3, h, { ch: ch.woodDk, z: "B1", zo: z }, r); }); });
    // the walls: cracks in the rock over and under the course
    for (let x = G.ravine + 30; x < G.cave; x += 60) for (const up of [0, 1]) { const y = up ? hi(x) + 36 + R() * 90 : lo(x) - 36 - R() * 90; U(x, y, 0, 0, 3 + R() * 2, 30 + R() * 40, { ch: ch.dip, z: "B4", zo: 0 }, -30 + R() * 60); } }
  // the cave: crystals growing in from both walls
  { const CV = [G.cave - 60, G.park - 40]; each(CV[0], CV[1], 30, (x, up) => { const s = 0.8 + R() * 1.1, y = up ? hiMax(x, 14) + 52 * s + 26 : loMin(x, 14) - 52 * s - 26; if (!free(x, y, 15 * s)) return; crystal(x, y + (up ? 6 : 0), s, up ? -1 : 1); take(x, y, 15 * s); });
    for (let x = CV[0]; x < CV[1]; x += 46) for (const up of [0, 1]) { const y = up ? hi(x) + 90 + R() * 120 : lo(x) - 90 - R() * 120; disk(x, y, 90 + R() * 90, 50 + R() * 50, { ch: R() < 0.5 ? ch.dip : ch.mound, z: "B5", zo: 2 }); }
    const gl = soft([190, 240, 255], 0.1); for (let x = G.cave + 60; x < G.park - 60; x += 90 + R() * 70) { const l = lo(x), h = hi(x), y = l + (h - l) * (0.25 + 0.5 * R()), H = Math.min(h - y, y - l) * 1.1; for (const [d, w] of [[0, 16], [15, 5]]) rect(x + d, y, w, H, { ch: gl, z: "B5", zo: 7, rot: 32 }); }
    // its mouth: two great shoulders of rock (a jagged roof shadow across the snow read as a torn picture in GD, 2026-12-23)
    { const x = G.cave - 10;
      for (const [dx, up, s] of [[-52, 1, 1.9], [26, 1, 2.3], [-30, 0, 1.7], [44, 0, 2]]) { const y = up ? upY(x + dx, 20, 0) : dnY(x + dx, 20, 66, 0); rock(x + dx, y, s, { layer: "B4" }); } } }
  // the park: masts with bright heads (no beams), banners, flags, and the crowd
  { for (let x = G.park + 120; x < G.village - 80; x += 340) { const y = upY(x, 20, 18); if (!free(x, y + 40, 14)) continue; const z = DZ(y); U(x, y, 0, 46, 6, 92, { ch: ch.mast, z: "B1", zo: z }); U(x, y, 0, 94, 50, 20, { ch: ch.ink, z: "B1", zo: z + 1 }); for (const lx of [-15, 0, 15]) U(x, y, lx, 94, 11, 13, { ch: ch.bulbs, z: "B1", zo: z + 2 }); take(x, y + 60, 34); }
    const FL = ["pink", "orange", "blue2", "yellow"]; for (let x = G.park + 40, i = 0; x < G.village - 40; x += 46, i++) { const y = lo(x) - 78; if (free(x, y + 18, 10)) { U(x, y, 0, 18, 3, 38, { ch: ch.mast, z: "B1", zo: DZ(y) }); U(x, y, 8, 29, 14, 20, { ch: ch[FL[i % 4]], z: "B1", zo: DZ(y) + 1 }); } }
    for (let x = G.park + 60, i = 0; x < G.village - 60; x += 34, i++) { const y = upY(x, 14, -26 + (i % 2) * 15); if (free(x, y + 20, 10)) person(x, y, ["stand", "stand", "sign", "stand", "dog"][Math.floor(R() * 5)], Math.floor(R() * 1e6)); }
    each(G.park + 40, G.village - 60, 60, (x, up) => { const s = 0.8 + R() * 0.4; if (up) place(x, 1, 18 * s, 54 * s, 60 + R() * 50, (x, y) => fir(x, y, s)); }); }
  // the village: a street of houses on both sides, lit firs, a church, bulbs strung along the upper bank
  { let v = 0; place(17000, 1, 54, 130, 0, (x, y) => { const z = DZ(y); U(x, y, 26, 50, 30, 100, { ch: ch.wood, z: "B1", zo: z }); UT(x, y, 26, 98, 42, 50, { ch: ch.roof, z: "B1", zo: z + 1 }); U(x, y, 26, 76, 12, 18, { ch: ch.win, z: "B1", zo: z + 2 }); U(x, y, 26, 152, 2.4, 14, { ch: ch.yellow, z: "B1", zo: z + 2 }); U(x, y, 26, 153, 9, 2.4, { ch: ch.yellow, z: "B1", zo: z + 2 }); chalet(x - 22, y, 1.05, 0); });
    for (let x = G.village + 110; x < G.finish - 60; x += 78 + R() * 34) for (const up of [1, 0]) { const s = 0.85 + R() * 0.35; place(x + (up ? 0 : 40), up, 40 * s, 62 * s, R() * 26, (x, y) => chalet(x, y, s, v++)); }
    each(G.village + 40, G.finish + 40, 24, (x, up) => { const s = 0.6 + R() * 0.4; place(x, up, 15 * s, 54 * s, R() * 70, (x, y) => fir(x, y, s, { lit: R() < 0.4 })); });
    for (let x = G.village + 60, i = 0; x < G.finish - 30; x += 19, i++) { const y = hi(x) + 27 + 4 * Math.cos(i * Math.PI / 3); disk(x, y, 6, 6, { ch: [ch.win, ch.pink, ch.crys, ch.green][i % 4], z: "B4", zo: 9 }); } }

  // ---- falling snow at the summit and in the village: flakes drifting one way, slowly
  const flakes = (a, b, dx, dy, op, sz) => { const T = c.tAt(b) - c.tAt(a), g = c.group(), cc = soft([255, 255, 255], op); for (let x = a - 260; x < b + 420 - dx * T; x += 74) for (let k = 0; k < 5; k++) { const X = x + R() * 74; disk(X, midRaw(X) - 260 + k * 110 + R() * 110 - dy * T / 2, sz + R() * 1.6, sz + R() * 1.6, { ch: cc, z: "T3", zo: 1, groups: [g] }); } out.push(K.move(a - 8, g, dx * T, dy * T, T, 0)); };
  flakes(x0 + 4, G.air, -14, -16, 0.7, 2.6); flakes(G.village, p[p.length - 1].x - 20, -12, -14, 0.6, 2.6);

  // ---- the avalanche: from the drop into the ravine it rolls at the screen's left edge; the cave's mouth stops it and he is out of its reach
  { const all = c.hideAtStart(c.group()), xa = xB(62), secs = c.tAt(G.cave - 30) - c.tAt(xa), H = 640, yM = midRaw((G.ravine + G.cave) / 2), puffC = [[120, 122, 160], [168, 170, 204], [214, 216, 238], [236, 238, 250]].map(q => c.channel(q)); const far = -470;
    for (let k = 0; k < 9; k++) { const g = c.group(), hub = c.group(), hy = yM - H / 2 + (k + 0.5) * H / 9, hx = xa + far - 40 + (k % 2) * 18; out.push(K.obj(1764, hx, hy, { z: "T3", zo: 20, ch: puffC[0], sx: 0.1, sy: 0.1, groups: [all, g, hub] }));
      for (let i = 0; i < 15; i++) { const a = i / 15 * 2 * Math.PI + R(), r = 18 + R() * 36, s = i % 4, sz = 74 - s * 13 + R() * 16; disk(hx + Math.cos(a) * r, hy + Math.sin(a) * r, sz, sz, { ch: puffC[s], z: "T3", zo: 21 + s, groups: [all, g] }); }
      out.push(K.rotate(xa, g, (k % 2 ? -1 : 1) * 0 - 58 * secs, secs + 1, { centre: hub })); }
    for (let k = 0; k < 8; k++) for (const u of [-90, -170]) rect(xa + far + u, yM - H / 2 + (k + 0.5) * H / 8, 100, H / 8 + 1, { ch: puffC[1], z: "T3", zo: 20, groups: [all] });
    out.push(K.alpha(xa, all, 1, 0), K.alpha(xB(79), all, 0, 0.3), FX.T.lockPlayer(xa, all, secs, {}), K.move(xa + 6, all, 262, 0, 2.2, 3), FX.T.shake(xa, 1.4, 1.2), FX.T.shake(xB(77), 2.2, 0.45));
    // chips thrown ahead of it
    const chips = c.group(); for (let i = 0; i < 26; i++) rect(xa + far + 40 + R() * 46, yM - H / 2 + R() * H, 5 + R() * 5, 5 + R() * 5, { ch: puffC[2 + i % 2], z: "T3", zo: 26, rot: R() * 90, groups: [all, chips] }); }

  // ---- the start: a board counting him in on the beat
  { const x = 520, by = hi(x) + 20, W = 78; for (const lx of [-26, 26]) U(x, by, lx, 12, 5, 24, { ch: ch.mast, z: "B1", zo: DZ(by) + 5 }); U(x, by, 0, 45, W, 46, { ch: ch.lip, z: "B1", zo: DZ(by) + 6 }); U(x, by, 0, 45, W - 5, 41, { ch: ch.ink, z: "B1", zo: DZ(by) + 7 });
    const [tx, ty] = at(x, by, 0, 45), steps = [["3", -6], ["2", -4], ["1", -2], ["GO", 0]]; steps.forEach(([s, b], i) => { const g = c.hideAtStart(c.group()), cc = c.channel(s === "GO" ? COL.green : COL.win); for (const q of GL.text(tx, ty, s, { h: 26, style: "block", ch: cc, layer: 3, z: DZ(by) + 8, rot: tilt, g })) out.push(q);
      out.push(K.alpha(xB(b), g, 1, 0), K.alpha(xB(b + 2), g, 0, i < 3 ? 0 : 0.4)); }); }
  // ---- the finish: a chequered line, the arch, the crowd, fireworks over the roofs
  { const x = G.finish + 6, l = lo(x), h = hi(x), n = Math.round((h - l) / 11); for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) rect(x + (j - 1) * 11, l + (i + 0.5) * (h - l) / n, 11.2, (h - l) / n + 0.2, { ch: (i + j) % 2 ? ch.white : ch.black, z: "B4", zo: 8 });
    const [by, ly] = FIN, W = 150, or = c.channel(GATE.ball); for (const lx of [-W / 2, W / 2]) U(x, by, lx, (ly - 10) / 2, 7, ly - 10, { ch: ch.mast, z: "B1", zo: DZ(by) }); U(x, by, 0, ly, W + 16, 34, { ch: or, z: "B1", zo: DZ(by) + 1 }); U(x, by, 0, ly, W + 11, 29, { ch: ch.ink, z: "B1", zo: DZ(by) + 2 }); const [tx, ty] = at(x, by, 0, ly); out.push(...GL.text(tx, ty, "FINISH", { h: 17, style: "block", ch: ch.white, layer: 3, z: DZ(by) + 3, rot: tilt }));
    for (let i = 0; i < 30; i++) { const x = G.finish + 110 + i * 34 + R() * 8, y = upY(x, 14, -26 + (i % 2) * 15); person(x, y, i % 5 === 2 ? "sign" : i % 9 === 4 ? "dog" : "stand", Math.floor(R() * 1e6)); take(x, y + 20, 12); }
    for (let i = 0; i < 5; i++) { const x = G.finish + 260 + i * 190; place(x, 1, 34, 62, 46, (x, y) => chalet(x, y, 1, i)); } each(G.finish + 60, xEnd - 60, 40, (x, up) => { const s = 0.8 + R() * 0.4; place(x, up, 16 * s, 54 * s, up ? 50 + R() * 40 : R() * 60, (x, y) => fir(x, y, s, { lit: R() < 0.5 })); });
    const FW = [[157, 215, 66, COL.orange], [158.5, 420, 84, COL.crys], [160, 560, 58, COL.pink], [161.5, 730, 80, COL.yellow], [163, 640, 74, COL.green]];
    for (const [b, dx, dy, rgb] of FW) { const xb = G.finish + dx, yb = hi(xb) + dy, tb = xB(b), cc = c.channel(rgb), g0 = c.hideAtStart(c.group()); out.push(K.alpha(tb, g0, 1, 0.08), K.alpha(xB(b + 1.2), g0, 0, 0.9));
      for (let i = 0; i < 18; i++) { const a = i / 18 * 2 * Math.PI, r = i % 2 ? 62 : 40, g = c.group(); rect(xb + Math.cos(a) * 5, yb + Math.sin(a) * 5, 13, 3, { rot: -a * 180 / Math.PI, ch: i % 2 ? cc : ch.iceHi, z: "T1", zo: 33, groups: [g, g0] }); out.push(K.move(tb, g, Math.cos(a) * r, Math.sin(a) * r - 8, 1.1, 3)); } } }

  // ---- the skier (Snow Games' own: lib/snow3d.js)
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
    // his shadow on the snow; over the gorge there is no snow to carry it
    const shd = c.group(); disk(x0 + 5, y0 - 9, 36, 10, { ch: shade, z: "B4", zo: 9, groups: [body, shd] }); out.push(K.alpha(gor[0] - 10, shd, 0, 0.1), K.alpha(gor[1] + 14, shd, 1, 0.15));
    out.push(FX.T.hidePlayer(x0 - 12)); const TR = require("./skitrail.js"); out.push(...TR.trail({ K, FX, c, x0, y0, secs: t1 + 25, spans: [{ name: "tracks", from: x0, to: xB(28), speed: Math.round(NS.V05) }, { name: "tracks", from: xB(28), to: null, speed: Math.round(NS.V1) }], S }));
    // the jacket: yellow upside down, blue the right way up. It turns at portals only; a mode gate sets it to the gravity he leaves the
    // gate with (the ball's own clicks flip him too: Night Slalom v1 skied the whole wave the right way up in yellow)
    for (const g2 of P.gates) { if (g2.with && !g2.finish) continue; const q = p.find(s => s.x >= g2.x - 60 && s.mode === g2.kind) || p[p.length - 1], up = g2.kind === "up" || (g2.kind !== "down" && q.grav < 0);
      if (!g2.finish || g2.kind === "down") out.push(K.colour(g2.x - 16, ch.blue, up ? YELLOW : BLUE, 0.2)); } }

  // ---- camera, cover, sign
  out.push(FX.T.camRotate(x0 - 30, tilt, 0), FX.T.camRotate(c.xAt(0.85), tilt, 0), FX.T.zoom(x0 - 30, ZOOM0, 0), FX.T.zoom(c.xAt(0.85), ZOOM0, 0)); for (const [b, z, d] of ZOOM) out.push(FX.T.zoomE(xB(b), z, d * SP, 0));
  // (the last camera points stop at the level's end: the camera comes to rest and he skis on; past it they would join the `late` deco)
  const MACH = c.group(); out.push(K.alpha(-200, MACH, 0, 0)); for (const a of aims) { const ag = c.group(); out.push(K.obj(211, Math.min(a.x + AHEAD, xStop + 25), a.y, { groups: [MACH, ag], props: { 135: "1" } }), K.trig(1914, c.xAt(a.t), { 71: String(ag), 10: String(S3.CAM_STEP), 30: "0", 85: "2" })); }
  const cov = require("./startfade.js").cover(out, p, { group: c.group(), until: 1.0, fade: 0.4 }); out.push(...cov, FX.T.hideGameUI(-2), K.trig(1819, x0 - 11, {}));   // 1819: GD's own glitter in the flying modes off (green squares over the snow in the 2026-12-23 shots)
  const endX = p[p.length - 1].x, secs = Math.min(5, c.tAt(endX) - c.tAt(G.finish + 40)), tS = c.tAt(endX) - secs, vx = c.xAt(tS) + AHEAD, vy = S3.camAt(aims, tS), sig = SG.overlay({ endX, xOfT: c.xAt, tOfX: c.tAt, secs, cam: vy, dx: AHEAD + 215, top: -34 });
  for (const q of sig) { if (q.id === 1007 || q.id === 901) continue; const dx = q.x - vx, dy = q.y - vy; q.x = +(vx + dx * ZC - dy * ZS).toFixed(2); q.y = +(vy + dx * ZS + dy * ZC).toFixed(2); q.rot = +((q.rot || 0) + ROT).toFixed(2); }
  out.push(K.colour(-45, 1000, PLACES.summit.hill, 0), K.colour(-45, 1001, PLACES.summit.dip, 0), K.colour(-45, 1002, PLACES.summit.dip, 0));
  const DECO = new Set([211, 693, 1764, 1293]), late = c.group(), D = 900; let nLate = 0;
  const all = [...out, ...sig, ...c.prelude()].filter(q => { if (q.x <= xStop + 30) return true; if (!DECO.has(q.id)) return false; q.x = +(q.x - D).toFixed(2); q.props["57"] = (q.props["57"] ? q.props["57"] + "." : "") + late; nLate++; return true; }); all.push(K.move(x0 - 6, late, D, 0, 0, 0));
  // the run-out's hidden floor goes on past the level's end (GD plays ~1.4 s past the last object: he fell off its edge): blocks built 900 back too
  { const f = P.pads.filter(q => q.hidden).pop(); if (f) for (const q of require("./nightski.js").strip(f.x1, f.x1 + 420, f.y, 1)) { q.x = +(q.x - D).toFixed(2); q.props["57"] = String(late); all.push(q); } }
  lv.objects.push(...all); lv.header = SG.header(c.header(K.channels(lv.header, { 1000: { rgb: PLACES.summit.hill }, 1001: { rgb: PLACES.summit.dip } })), {});
  console.log("night look: " + all.length + " objects, " + nProps + " props, " + C.things.length + " islands, sign from " + tS.toFixed(1) + " s");
  return lv;
}
module.exports = { dress };
