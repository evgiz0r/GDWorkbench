// tools/desktoplook.js -- how GDLM 126 Desktop chaos looks (DESKTOP.md): draw(L) takes tools/desktopchaos.js's layout and returns the kit with
// everything drawn. One colour kills: the hot edge of the dead pixels. What he stands on is pale (windows, bubbles, segments), what lies behind is
// the program's own backdrop, one tone for each. Every program is drawn by its own function and answers him in its own way.
// Everything is written along the flat strip (x of the plan); the wrappers in brush() put it on the storey of the folded level it belongs to.
"use strict";
const CK = require("./conceptkit.js"), GL = require("./glyphs.js"), SG = require("./signature.js"), K = require("./scenekit.js");
const HOT = "#ff2e63", DEAD = "#1a0b22", FRAME = "#10131f", FACE = "#e8ecf4", SOFT = "#c3ccdd", GREY = "#8894ad", AMBER = "#ffb52e", GREEN = "#43e08a", BLUE = "#3d7bff", WHITE = "#ffffff";
const Z = { B5: -5, B4: -3, B3: -1, B2: 1, B1: 3, T1: 5, T2: 7, T3: 9, T4: 11 }, PX = 15, AHEAD = 115, SAW = 32.3;

// ---- the shared tools of every program: shapes by flat x, times, the true walls, words
function brush(L) {
  const { P, F, E, S, song } = L, k = CK.kit({ name: "GDLM 126 desktop chaos", ...song, path: L.path, fold: F, header: L.header, bg: "#141c36", ch0: 60, group0: 6000 }), N = P.path.length, R = CK.rng(5);
  const sec = b => song.t0 + b * song.period, tx = x => { let a = 0, b = N - 1; while (a < b) { const m = (a + b) >> 1; if (P.path[m].x < x) a = m + 1; else b = m; } return a / 240; }, xt = t => P.path[Math.max(0, Math.min(N - 1, Math.round(t * 240)))].x, xb = b => xt(sec(b)), yt = t => P.path[Math.max(0, Math.min(N - 1, Math.round(t * 240)))].y;
  const X = (x, m = x) => F.x(x, F.part(m)), sgn = x => F.part(x) % 2 ? -1 : 1, ord = (a, b) => a < b ? [a, b] : [b, a];
  const rect = (x0, y0, x1, y1, ...q) => { const m = (x0 + x1) / 2, [a, b] = ord(X(x0, m), X(x1, m)); k.rect(a, y0, b, y1, ...q); };
  const bar = (xa, ya, xe, ye, ...q) => { const m = (xa + xe) / 2; k.bar(X(xa, m), ya, X(xe, m), ye, ...q); };
  const disk = (x, y, ...q) => k.disk(X(x), y, ...q), poly = (pts, ...q) => { const m = pts.reduce((v, p) => v + p[0], 0) / pts.length; k.poly(pts.map(p => [X(p[0], m), p[1]]), ...q); };
  const tri = (xa, xe, y, h, col, z, zo, g, lean = 0.5, q) => { const m = (xa + xe) / 2, [a, b] = ord(X(xa, m), X(xe, m)); k.tri(a, b, y, h, col, z, zo, g, sgn(m) < 0 ? 1 - lean : lean, q); };
  // words stay readable on the way back: only their place is turned
  const sayAt = (x, y, str, h, col, z, zo, g, o = {}) => { for (const q of GL.text(x, y, str, { h, style: o.style || "clean", ch: k.C(col, o.q), layer: Z[z], z: zo, g, wrap: o.wrap || 60 })) k.put(q); }, say = (x, y, ...q) => sayAt(X(x), y, ...q);
  // a word in the middle of the corridor, set back or forward to where it fits between the floor and the roof, smaller if it must
  const sayFit = (x, str, h, col, z, zo, g, o = {}) => {
    const at = (cx, size) => { const w = GL.size(str, { h: size, style: o.style || "clean" }).w / 2 + 10; let a = -1e9, b = 1e9; for (let u = cx - w; u <= cx + w; u += 15) { a = Math.max(a, lo(u)); b = Math.min(b, hi(u)); } return [b - a, (a + b) / 2]; };
    let best = null; for (let size = h; size >= h * 0.6 && (!best || best[0] < 0); size -= 4) for (let d = -120; d <= 120; d += 15) { const [room, y] = at(x + d, size), spare = Math.min(room - size - 40, 60) - Math.abs(d) / 10; if (!best || spare > best[0]) best = [spare, x + d, y, size]; }
    say(best[1], best[2], str, best[3], col, z, zo, g, o); if (process.env.FIT) console.log("fit", str, Math.round(best[1] - x), best[3], Math.round(best[0])); };
  const wide = (tab => x => { let v = 0; for (let n = -8; n <= 8; n++) v += tab(x + n * 60); return v / 17; })(x => yt(tx(x)));   // the height of the run, smoothed
  // the true walls: where two storeys share a shelf, the shelf is as thick as the hidden saws on both of its sides
  const saws = L.objects.filter(o => String(o.id) === "1705").map(o => [o.x, o.y, SAW * (+o.props["32"] || 1)]), memo = new Map();
  const shelf = (n, W) => { const c = n * 1e6 + Math.round(W / 5); if (!memo.has(c)) { const w = Math.round(W / 5) * 5, h = w < L.X0 - 40 || w > L.X1 + 30 ? null : L.shelf[n](w); let v = null; if (h != null) { v = [h - 8, h + 8]; for (const q of saws) if (Math.abs(q[0] - w) < q[2] && Math.abs(q[1] - h) < 100) { const d = Math.sqrt(q[2] ** 2 - (q[0] - w) ** 2); v = [Math.min(v[0], q[1] - d), Math.max(v[1], q[1] + d)]; } } memo.set(c, v); } return memo.get(c); };
  // wall(dir, x) -> [the edge he sees, how far back it is solid, and on a shared shelf how far its black goes: nearly to the other storey's edge]
  // at a turn he leaves through a hole in the shelf: from the fold inwards a short closed end (`cap`), then the hole up to `far`, then the shelf's own end up to `end`
  const holes = [0, 1].map(i => { const at = u => (i ? L.X0 + u : L.X1 - u), near = saws.filter(q => Math.abs(q[1] - L.shelf[i](at(0))) < 100), on = u => near.some(q => Math.abs(q[0] - at(u)) < q[2] - 2); let a = 0; while (a < 120 && !on(a)) a += 3; while (a < 200 && on(a)) a += 3; let b = a; while (b < 260 && !on(b)) b += 3;
    const end = b + 84, ext = (u0, u1) => { const m = near.filter(q => { const u = Math.abs(q[0] - at(0)); return u > u0 && u < u1; }); return [Math.min(...m.map(q => q[1] - q[2])), Math.max(...m.map(q => q[1] + q[2]))]; }; return { cap: a, far: b, end, blocks: [[at(-62), at(a), ...ext(-1, a)], [at(b), at(end), ...ext(b, end)]] }; });
  // the middle of a shelf, where one storey's backdrop ends and the next begins
  const mid = (n, W) => { const w = Math.max(L.X0 - 30, Math.min(L.X1, W)), u = n ? w - L.X0 : L.X1 - w, h = holes[n]; if (u < h.far + 30) return (h.blocks[0][2] + h.blocks[0][3]) / 2; const s = shelf(n, w); return (s[0] + s[1]) / 2; };
  const inHole = (n, W) => (n ? W - L.X0 : L.X1 - W) < holes[n].end;
  const wall = (dir, x) => { const n = F.part(x), m = dir > 0 ? n : n - 1, s = m >= 0 && m < 2 && shelf(m, F.x(x)); if (s && inHole(m, F.x(x))) return dir > 0 ? [s[0], s[0]] : [s[1], s[1]]; const c = s && (s[0] + s[1]) / 2; return s ? dir > 0 ? [s[0], c + 1, Math.max(c + 1, s[1] - 10)] : [s[1], c - 1, Math.min(c - 1, s[0] + 10)] : dir > 0 ? [E.hi(x), E.hi(x) + 330] : [E.lo(x), E.lo(x) - 330]; };
  const lo = x => wall(-1, x)[0], hi = x => wall(1, x)[0], alpha = k.al, mv = k.mv;
  const open = (t, y = -34) => { const g = k.group(); if (t > 0.35) { alpha(0, g, 0, 0); mv(0, g, 0, y, 0); alpha(t, g, 1, 0.07); mv(t, g, 0, -y, 0.16, 6); } return g; }, pop = (t, o = 1, d = 0.05, g = k.group()) => { alpha(0, g, 0, 0); alpha(t, g, o, d); return g; };
  const nudge = (t, g, dx, dy, d = 0.05, back = 0.16) => { mv(t, g, dx, dy, d); mv(t + d, g, -dx, -dy, back, 6); };
  return { L, P, F, E, S, k, N, R, sec, tx, xt, xb, yt, X, sgn, rect, bar, disk, poly, tri, say, sayAt, sayFit, wide, shelf, holes, mid, wall, lo, hi, al: alpha, mv, tog: k.tog, open, pop, nudge, tint: k.tint };
}

// ---- pieces more than one program uses
function pieces(D) {
  const { P, k, R, rect, bar, disk, poly, tri, say, al, tx, wall, N } = D, T = {};
  T.flick = [0, 1, 2].map(i => { const g = k.group(); for (let t = 0.4 + i * 0.17; t < D.sec(D.S.STOP) - 0.6; t += 0.53) { al(t, g, 0.25, 0.04); al(t + 0.2, g, 1, 0.04); } return g; });
  T.lump = (x, y, r, z = 6) => { rect(x - r * 0.36, y - r * 0.36, x + r * 0.36, y + r * 0.36, DEAD, "B1", z + 1); for (const [i, j] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, 1], [1, 1], [1, -1], [-1, -1]]) if (!(i && j) || R() < 0.45) rect(x + (i - 0.5) * r * 0.72, y + (j - 0.5) * r * 0.72, x + (i + 0.5) * r * 0.72 + 0.4, y + (j + 0.5) * r * 0.72 + 0.4, HOT, "B1", z); };
  // dead pixels: a ragged edge of hot squares over black, a few still flickering
  const SPOT = [HOT, "#7a1d4d", "#3b1240", "#31e0ff", "#5b2a86"];
  T.pixels = (xa, xe, dirs = [-1, 1]) => { for (const dir of dirs) { let run = null; const put = (a, b, y, far) => { const box = (x0, x1, u, v, col, z, g) => rect(x0, Math.min(u, v), x1, Math.max(u, v), col, "B1", z, g); if (dir * (far - y) < 4) return; box(a, b, y, far, DEAD, 0); box(a, b, y, y + dir * Math.min(PX * 0.9, Math.abs(far - y)), HOT, 2);
        for (let x = a; x < b - 1; x += PX) { if (R() < 0.3) box(x, x + PX, y, y + dir * PX * 1.9, HOT, 2); if (R() < 0.4) { const d = 2 + Math.floor(R() * R() * 9), v = y + dir * (d + 1) * PX; if (dir * (far - v) > 0) box(x, x + PX, v - dir * PX, v, SPOT[Math.floor(R() * SPOT.length)], 1, R() < 0.35 ? T.flick[Math.floor(R() * 3)] : null); } } };
      for (let x = xa; x < xe; x += PX) { const [f0, half, full] = wall(dir, x + PX / 2), far0 = full ?? half, a = wall(dir, x + 1)[0], b = wall(dir, x + PX - 1)[0], f = dir < 0 ? Math.min(f0, a, b) : Math.max(f0, a, b), open = far0 === f0, y = (dir < 0 ? Math.floor(f / PX + 0.4) : Math.ceil(f / PX - 0.4)) * PX, far = Math.round(far0 / 10) * 10, x1 = Math.min(xe, x + PX);
        if (open) { if (run) put(run.a, run.b, run.y, run.far); run = null; continue; } if (run && run.y === y && run.far === far && x1 - run.a <= 135) run.b = x1; else { if (run) put(run.a, run.b, run.y, run.far); run = { a: x, b: x1, y, far }; } } if (run) put(run.a, run.b, run.y, run.far); } };
  // a storey that is not shown leaves nothing behind the shelf: black over whatever reaches past it, until `off` or from `on`
  T.lid = (xa, xe, dir, on, off) => { const g = k.group(); if (on != null) { al(0, g, 0, 0); al(on, g, 1, 0.35); } if (off != null) al(off, g, 0, 0.35); let run = null; const put = () => { if (run) rect(run.a, Math.min(run.far, run.far + dir * 270), run.b, Math.max(run.far, run.far + dir * 270), DEAD, "B2", 60, g); };
    for (let x = xa; x < xe; x += PX) { const [f, half, full] = wall(dir, x + PX / 2), x1 = Math.min(xe, x + PX), far = Math.round(half / 5) * 5; if (full == null || half === f) { put(); run = null; } else if (run && run.far === far && x1 - run.a <= 135) run.b = x1; else { put(); run = { a: x, b: x1, far }; } } put(); };
  T.spike = p => { const s = p.small ? 0.55 : 1, d = p.dir || 1; for (let i = 0; i < 4; i++) { const w = (26 - i * 7) * s, h = 7 * s, a = p.y + d * i * h, b = a + d * (h + 0.4); rect(p.x - w / 2, Math.min(a, b), p.x + w / 2, Math.max(a, b), i === 1 ? "#ff7a9a" : HOT, "B1", 8); } };
  T.lines = (x0, xe, y, n, col, z, d, g) => { for (let i = 0; i < n; i++) rect(x0, y - i * 13 - 5, x0 + (xe - x0) * (0.55 + 0.45 * R()), y - i * 13, col, z, d, g); };
  T.paper = (x, y, s, z, d, g) => { const pts = [[-0.5, -0.1], [-0.3, 0.42], [0.08, 0.5], [0.45, 0.3], [0.5, -0.15], [0.22, -0.48], [-0.25, -0.45]].map(q => [x + q[0] * s, y + q[1] * s]); poly(pts, WHITE, z, d, g); poly([pts[0], pts[1], [x, y]], "#d9d2c8", z, d + 1, g); poly([pts[4], pts[5], [x, y]], "#c9c0b4", z, d + 1, g); poly([pts[2], pts[3], [x, y]], "#e6dfd5", z, d + 1, g); };
  // a window: rim, face, title bar with its light line, the closing cross
  T.win = (x0, xe, y0, y1, o = {}) => { const g = o.g, z = o.z || "B2", d = o.zo || 0, t = o.bar || BLUE; if (o.shade !== false) rect(x0 + 9, y0 - 10, xe + 9, y1 - 9, "#000000", z, d - 1, g, { opacity: 0.28 }); rect(x0 - 3, y0 - 3, xe + 3, y1, FRAME, z, d, g); rect(x0, y0, xe, y1 - 3, o.face || FACE, z, d + 1, g); rect(x0, y1 - 24, xe, y1 - 3, t, z, d + 2, g); rect(x0, y1 - 6.5, xe, y1 - 3, CK.mix(t, WHITE, 0.45), z, d + 3, g);
    if (xe - x0 > 70 && !o.plain) { rect(xe - 21, y1 - 21, xe - 7, y1 - 8.5, WHITE, z, d + 3, g); for (const s of [-1, 1]) bar(xe - 18, y1 - 14.75 - s * 4, xe - 10, y1 - 14.75 + s * 4, 2.2, FRAME, z, d + 4, g); if (o.title && xe - x0 > o.title.length * 11 + 40) say(x0 + 10 + o.title.length * 5.1, y1 - 14.6, o.title, 11, WHITE, z, d + 4, g); } };
  // when he lands on a surface and when he leaves it for good
  T.stands = p => { const on = i => Math.abs(P.path[i].y - p.y - p.dir * 15) < 8 && P.path[i].grounded; let a = null, b = null; for (let i = Math.max(1, Math.round(tx(p.x0 - 16) * 240)); i < N && P.path[i].x < p.x1 + 16; i++) if (on(i)) { if (a == null) a = i / 240; b = i / 240; } return a == null ? null : [a, b]; };
  // a surface answers: it gives way a little under him and its edge lights up
  T.answer = (p, g, col = WHITE, x0 = p.x0, xe = p.x1) => { const s = T.stands(p); if (!s || s[0] < 0.5) return s; if (g != null) D.nudge(s[0], g, 0, -4 * p.dir); const f = k.hidden(); rect(x0, Math.min(p.y, p.y - p.dir * 4), xe, Math.max(p.y, p.y - p.dir * 4), col, "B1", 9, f); al(s[0], f, 1, 0.03); al(s[0] + 0.06, f, 0, 0.28); return s; };
  T.ledge = (p, col = FACE) => { rect(p.x0, p.y - 22, p.x1, p.y, FRAME, "B1", 36); rect(p.x0 + 2, p.y - 19, p.x1 - 2, p.y - 3, col, "B1", 37); rect(p.x0 + 2, p.y - 6, p.x1 - 2, p.y - 1, WHITE, "B1", 38); };
  T.stalk = q => { const a = Math.min(q.wall, q.y), b = Math.max(q.wall, q.y); rect(q.x - 5, a, q.x + 5, b, HOT, "B1", 5); T.lump(q.x, q.y, q.r + 1); };
  T.box = (a, b) => D.P.pads.filter(p => (p.b ?? 0) >= a && (p.b ?? 0) < b && !p.slide);
  T.depth = p => { let v = 1e9; for (let i = 0; i <= 8; i++) { const w = wall(-p.dir, p.x0 + (p.x1 - p.x0) * i / 8)[0]; v = Math.min(v, p.dir * (p.y - w)); } return Math.min(260, Math.max(30, v + 40)); };   // how far a window reaches back into the dead pixels
  T.closes = []; T.close = (p, s, g) => { if (s) T.closes.push([s[1] + 0.24, p.x1 - 14, p.y - p.dir * 14, g]); };
  return T;
}

// ---- backdrops
const sky = (D, xa, xe, yb, tones, own, z = "B5") => { const n = tones.length, M = 4, h = 260 / M; tones.forEach((c, i) => { for (let m = 0; m < M; m++) { const y = yb + (n - 1 - i) * 260 + m * h; D.rect(xa, y, xe, y + h + 1, CK.mix(c, tones[Math.max(0, i - 1)], m / M), z, -20, null, { own: own + i + "_" + m }); } }); };
const reSky = (D, t, from, to, own, d = 0.6) => from.forEach((c, i) => { for (let m = 0; m < 4; m++) D.tint(t, CK.mix(c, from[Math.max(0, i - 1)], m / 4), own + i + "_" + m, CK.mix(to[i], to[Math.max(0, i - 1)], m / 4), d); });
const pane = (D, xa, xe, ya, yb, col, z, zo, q) => { D.rect(xa, ya, xe, yb, col, z, zo, null, q); };
function icon(D, x, y, kind, op = 0.16, z = "B5", g) { const c = WHITE, o = { opacity: op }, { rect } = D; if (kind) { rect(x - 20, y - 16, x + 20, y + 11, c, z, 0, g, o); rect(x - 20, y + 11, x - 2, y + 17, c, z, 0, g, o); } else rect(x - 15, y - 18, x + 15, y + 18, c, z, 0, g, o); rect(x - 24, y - 31, x + 24, y - 26, c, z, 0, g, o); }

// ---- 0-32: the desktop, then the pop-ups
const DAY = ["#1d3f7a", "#2a5391", "#3a69a8", "#4f82bd", "#6b9dce"], HILLS = ["#2c5f93", "#275584", "#214a74"], DUSK = ["#2b1b52", "#3b2566", "#4d2f78", "#643d8b", "#7d4d9c"], DUSKH = ["#4a2e74", "#402767", "#35205a"];
function desktop(D, T) {
  const { k, S, P, rect, bar, say, tri, disk, xb, sec, wide, al, mv, R, open } = D, xe = xb(S.PAINT) + 20, Y0 = D.L.Y0, YB = Y0 - 420;
  sky(D, -500, xe, YB, DAY, "day"); HILLS.forEach((c, i) => k.band(() => YB, x => Y0 + 190 - i * 110 + (70 - i * 10) * (Math.sin(x / (420 - i * 80) + i * 2 + 1) * 0.6 + Math.sin(x / (420 - i * 80) * 2.3 + i * 4) * 0.4), -500, xe, 70, c, "B5", -14 + i, null, { own: "hill" + i }));
  reSky(D, sec(S.POP) - 0.1, DAY, DUSK, "day"); HILLS.forEach((c, i) => D.tint(sec(S.POP) - 0.1, c, "hill" + i, DUSKH[i], 0.6));
  // files on the wallpaper, and clouds of whole pixels that drift past
  for (let x = -60, n = 0; x < xb(S.POP) + 200; x += 150, n++) for (const dy of [-20, 170]) icon(D, x, wide(x) + dy, (n + (dy > 0)) % 3);
  for (let i = 0; i < 6; i++) { const x = 150 + i * 330, y = Y0 + 250 + (i * 97) % 120, g = k.group(), o = { opacity: 0.2 }; for (const [u, v, w, h] of [[-70, 0, 140, 24], [-42, 24, 84, 24], [-14, 48, 42, 20]]) rect(x + u, y + v, x + u + w, y + v + h, WHITE, "B4", 0, g, o); mv(0.02, g, 150 + 40 * (i % 3), 0, 9, 0); }
  // the errors come faster than he can count: outlines behind him, one with every half beat
  for (let b = S.POP - 1, n = 0; b < S.PAINT - 1.5; b += 0.5, n++) { const t = sec(b), x = xb(b) + 80 + ((n * 0.618) % 1) * 380, y = wide(x) - 150 + ((n * 0.383 + 0.1) % 1) * 330, w = 120 + (n % 3) * 26; if (x + w > xe - 20) continue; const g = D.pop(t, 1, 0.03), o = { opacity: 0.34 }, c = "#c9a4e8"; rect(x, y, x + w, y + 3, c, "B4", 2, g, o); rect(x, y + 70, x + w, y + 86, c, "B4", 2, g, o); rect(x, y + 3, x + 3, y + 70, c, "B4", 2, g, o); rect(x + w - 3, y + 3, x + w, y + 70, c, "B4", 2, g, o); tri(x + w / 2 - 17, x + w / 2 + 17, y + 20, 32, c, "B4", 2, g, 0.5, o); }
  T.pixels(-300, xe - 14);
  const NAMES = ["NOTES", "PHOTOS", "CHAT", "MUSIC", "LIST"], BARS = [BLUE, "#0f9d9d", "#7b5cff", "#d94f92", "#2f8f5b"];
  const inside = [(x0, x1, y, g, H) => T.lines(x0 + 10, x1 - 10, y - 34, Math.min(6, Math.floor((H - 38) / 13)), SOFT, "B2", 6, g),
    (x0, x1, y, g) => { const w = x1 - x0; rect(x0 + 9, y - 96, x1 - 9, y - 32, "#9fd4ff", "B2", 6, g); disk(x1 - 9 - w * 0.2, y - 48, 15, 15, "#ffe27a", "B2", 7, g); tri(x0 + 9, x0 + 9 + (w - 18) * 0.62, y - 96, 36, "#3f8f79", "B2", 7, g); tri(x0 + 9 + (w - 18) * 0.35, x1 - 9, y - 96, 25, "#5fb394", "B2", 8, g); },
    (x0, x1, y, g) => { const w = x1 - x0; rect(x0 + 9, y - 52, x0 + w * 0.62, y - 33, SOFT, "B2", 6, g); rect(x0 + w * 0.38, y - 78, x1 - 9, y - 58, BLUE, "B2", 6, g); rect(x0 + 9, y - 103, x0 + w * 0.52, y - 84, SOFT, "B2", 6, g); },
    (x0, x1, y, g) => { const n = Math.floor((x1 - x0 - 18) / 14); for (let i = 0; i < n; i++) rect(x0 + 10 + i * 14, y - 104, x0 + 20 + i * 14, y - 104 + 14 + 44 * Math.abs(Math.sin(i * 1.3) * Math.cos(i * 0.6)), i % 3 ? "#8f6bff" : "#ff7ac6", "B2", 6, g); }];
  T.box(0, S.PAINT).forEach((p, n) => { const err = p.b >= S.POP - 0.5, g = open(p.b < 0.1 ? 0 : D.tx(p.x0) - 1.3), H = T.depth(p), x0 = Math.max(p.x0, -300), x1 = p.x1, y = p.y;
    if (err) { for (let i = 3; i > 0; i--) T.win(x0 - i * 9, x1 - i * 9, y - H - i * 9, y - i * 9, { g, zo: (3 - i) * 6 - 30, bar: "#b9791b", face: "#cfc9ba", plain: true, shade: false }); T.win(x0, x1, y - H, y, { g, bar: "#e08a12", title: "ERROR" });
      const c = (x0 + x1) / 2, w = Math.min(46, (x1 - x0) * 0.5); tri(c - w / 2, c + w / 2, y - 78, w * 0.9, AMBER, "B2", 6, g); rect(c - 2.6, y - 66, c + 2.6, y - 50, FRAME, "B2", 8, g); rect(c - 2.6, y - 74, c + 2.6, y - 69, FRAME, "B2", 8, g); if (H > 114) { rect(c - 25, y - 108, c + 25, y - 88, GREY, "B2", 6, g); say(c, y - 98, "OK", 11, WHITE, "B2", 8, g); }
    } else { T.win(x0, x1, y - H, y, { g, bar: BARS[n % 5], title: NAMES[n % 5] }); if (H > 60) inside[H > 112 ? n % 4 : 0](x0, x1, y, g, H); }
    T.close(p, T.answer(p, g), g); });
}

// ---- 32-54: the drawing program. Two pens draw the walls just ahead of him; half way the paper turns into a blackboard
function paint(D, T) {
  const { k, S, E, rect, bar, disk, poly, xb, xt, tx, sec, wide, al, mv, tint, sayAt, X, yt } = D, x0 = xb(S.PAINT) + 8, x1 = xb(S.COPY) + 6, ym = wide((x0 + x1) / 2), SH = "#ece8dc", GR = "#d8d2c1", INK = "#c3b9a2", BODY = "#f7a9b8", HATCH = "#ee6f8b";
  D.pop(sec(S.PAINT) - 1.9); rect(x0 - 5, ym - 560, x0, ym + 560, FRAME, "B3", -4); pane(D, x0, x1, ym - 560, ym + 560, SH, "B4", -9, { own: "sheet" });
  for (let x = x0 + 40; x < x1; x += 40) rect(x, ym - 560, x + 1.4, ym + 560, GR, "B4", -8, null, { own: "grid" }); for (let y = ym - 560; y < ym + 560; y += 40) rect(x0, y, x1, y + 1.4, GR, "B4", -8, null, { own: "grid" });
  const night = sec(44) - 0.15; tint(night, SH, "sheet", "#1f2a35", 0.35); tint(night, GR, "grid", "#2b3946", 0.35); tint(night, INK, "ink", "#4a5d70", 0.35); tint(night, BODY, "body", "#8c2350", 0.35); tint(night, HATCH, "hatch", "#c43f72", 0.35);
  // the walls, stroke by stroke
  const pens = {}; for (const dir of [-1, 1]) { const f = dir < 0 ? E.lo : E.hi, W = 34; pens[dir] = k.group();
    for (let x = x0 + 4; x < x1 - 4; x += W) { const xe = Math.min(x1, x + W), a = f(x) + dir * 7, b = f(xe) + dir * 7, g = D.pop(Math.max(0.4, tx((x + xe) / 2) - 1.05), 1, 0.03); poly([[x, a], [xe, b], [xe, b + dir * 330], [x, a + dir * 330]], BODY, "B1", -4, g, { own: "body" }); bar(x - 2, a, xe + 2, b, 14, HOT, "B1", 2, g); disk(xe, b, 14, 14, HOT, "B1", 2, g); for (let i = 1; i < 6; i++) bar(x, a + dir * (i * 34 - 6), xe, b + dir * (i * 34 + 12), 4, HATCH, "B1", -2, g, { own: "hatch" }); } }
  const draw1 = (g, dir) => { const at = (u, v) => [(u - v) * 0.72, dir * (u + v) * 0.72], sh = (u0, u1, w, c, d) => poly([at(u0, -w), at(u1, -w), at(u1, w), at(u0, w)], c, "B1", d, g); poly([at(0, 0), at(17, -8), at(17, 8)], "#f2d3a2", "B1", 21, g); poly([at(0, 0), at(7, -3.3), at(7, 3.3)], FRAME, "B1", 22, g); sh(17, 74, 10, FRAME, 20); sh(17, 72, 8, AMBER, 21); sh(17, 72, 2.6, "#ffd98a", 22); sh(72, 84, 8, "#ff8fa3", 21); };
  for (const dir of [-1, 1]) { const g = pens[dir], f = dir < 0 ? E.lo : E.hi; draw1(g, dir); al(0, g, 0, 0); const t0 = Math.max(0.4, tx(x0 + 20) - 1), t1 = tx(x1 - 10) - 1; let c = [x0, f(x0) + dir * 7]; mv(0, g, c[0], c[1], 0); al(t0 - 0.1, g, 1, 0.1); for (let t = t0; t < t1; t += 0.12) { const x = Math.min(x1 - 8, xt(t + 1.12)), n = [x, f(x) + dir * 7]; mv(t, g, n[0] - c[0], n[1] - c[1], 0.12, 0); c = n; } al(t1, g, 0, 0.15); }
  // doodles in the margin of the way, drawn while he passes: pale, thin, nothing round and closed like an orb
  const DOODLE = { house: [[-40, -36, -40, 16], [-40, 16, 0, 50], [0, 50, 40, 16], [40, 16, 40, -36], [-40, -36, 40, -36], [-10, -36, -10, -6], [-10, -6, 12, -6], [12, -6, 12, -36]], cat: [[-36, -30, -36, 40], [-36, 40, -18, 22], [-18, 22, 18, 22], [18, 22, 36, 40], [36, 40, 36, -30], [-36, -30, 36, -30], [-16, 4, -16, -4], [16, 4, 16, -4], [-8, -16, 8, -16]], boat: [[-46, -14, 46, -14], [-46, -14, -30, -36], [-30, -36, 30, -36], [30, -36, 46, -14], [0, -14, 0, 48], [0, 48, 34, 0], [34, 0, 0, 0]], bolt: [[8, 50, -22, 4], [-22, 4, 4, 4], [4, 4, -10, -44], [-10, -44, 26, 14], [26, 14, 2, 14], [2, 14, 8, 50]], stairs: [[-48, -36, -48, -14], [-48, -14, -20, -14], [-20, -14, -20, 8], [-20, 8, 8, 8], [8, 8, 8, 30], [8, 30, 40, 30]], crown: [[-40, -28, -40, 28], [-40, 28, -18, 2], [-18, 2, 0, 38], [0, 38, 18, 2], [18, 2, 40, 28], [40, 28, 40, -28], [-40, -28, 40, -28]] };
  ["house", "stairs", "cat", "bolt", "boat", "crown", "house", "cat", "stairs", "bolt", "crown"].forEach((n, i) => { const b = 34.4 + i * 1.85, x = xb(b), y = (E.lo(x) + E.hi(x)) / 2, t = sec(b) - 1.05; DOODLE[n].forEach(([a, c, d, e], j) => bar(x + a, y + c, x + d, y + e, 5, INK, "B4", -3, D.pop(t + j * 0.09, 1, 0.04), { own: "ink" })); });
  for (const p of D.P.pads.filter(p => p.slide && p.b >= S.PAINT - 0.5 && p.b < S.COPY)) T.ledge(p); void sayAt; void X; void yt;
}

// ---- 54-72: copying. He is the file, and the bar fills behind him
const TEAL = ["#0d2b3d", "#12384c", "#19485d", "#235b70", "#2f7084"];
function copy(D, T) {
  const { k, S, P, rect, bar, disk, say, xb, tx, sec, wide, al, mv, pop, yt } = D, x0 = xb(S.COPY) + 6, x1 = xb(S.MAIL) + 6, YB = wide((x0 + x1) / 2) - 700; sky(D, x0, x1, YB, TEAL, "teal"); T.pixels(x0, x1);
  for (let x = x0 + 60, n = 0; x < x1; x += 130, n++) for (const dy of [-110, 140]) icon(D, x + (dy > 0 ? 60 : 0), wide(x) + dy, (n + (dy > 0)) % 2, 0.1);
  for (const o of P.orbs.filter(o => o.kind === "dash")) { const u0 = o.x - 20, u1 = xb(o.b + o.hold) + 30, y = o.y, w0 = u0 - 60, w1 = u1 + 44, g = D.open(tx(w0) - 1.35), FA = "#24304d", IN = "#151c31", t0 = sec(o.b), t1 = sec(o.b + o.hold);
    T.win(w0, w1, y - 112, y + 168, { g, z: "B3", bar: "#3a5fb8", face: FA, title: "COPYING" }); rect(u0 - 3, y - 27, u1 + 3, y + 27, "#0c1020", "B3", 6, g); rect(u0, y - 24, u1, y + 24, IN, "B3", 7, g);
    const n = Math.floor((u1 - u0 - 6) / 17); for (let i = 0; i < n; i++) { const x = u0 + 5 + i * 17, q = pop(tx(x + 14), 1, 0.03); rect(x, y - 20, x + 13, y + 20, "#1f9d68", "B3", 8, q); rect(x, y + 9, x + 13, y + 20, "#55d79c", "B3", 9, q); }
    // two folders, and the sheets that fly from one to the other over his head
    const folder = (x, c) => { rect(x - 34, y + 48, x + 34, y + 96, CK.mix(c, FRAME, 0.35), "B3", 8, g); rect(x - 34, y + 96, x - 4, y + 106, CK.mix(c, FRAME, 0.35), "B3", 8, g); rect(x - 38, y + 44, x + 38, y + 84, c, "B3", 20, g); rect(x - 38, y + 80, x + 38, y + 84, CK.mix(c, WHITE, 0.35), "B3", 21, g); }; folder(u0 + 40, "#c8953b"); folder(u1 - 40, "#c8953b");
    for (let i = 0, m = 5; i < m; i++) { const t = t0 - 0.35 + i * (t1 - t0) / m, q = pop(t, 1, 0.05), xa = u0 + 40, dx = (u1 - u0 - 80) * D.sgn(xa), T2 = 0.7; rect(xa - 15, y + 58, xa + 15, y + 96, "#a9b7d6", "B3", 14, q); T.lines(xa - 10, xa + 12, y + 90, 2, "#7383a8", "B3", 15, q); mv(t, q, dx, 0, T2, 0); mv(t, q, 0, 46, T2 / 2, 3); mv(t + T2 / 2, q, 0, -46, T2 / 2, 2); al(t + T2, q, 0, 0.05); }
    ["20", "50", "80", "99"].forEach((w, i) => { const v = [0.2, 0.48, 0.72, 0.93], q = pop(t0 + (t1 - t0) * (v[i] - 0.1), 1, 0.05); say(u0 + (u1 - u0) * 0.5, y - 66, w, 30, "#8ea3d6", "B3", 8, q); if (i < 3) al(t0 + (t1 - t0) * (v[i + 1] - 0.1), q, 0, 0.05); }); }
  T.box(S.COPY, S.MAIL).forEach((p, n) => { const g = D.open(tx(p.x0) - 1.3), H = T.depth(p); T.win(p.x0, p.x1, p.y - H, p.y, { g, bar: ["#0f9d9d", "#3a5fb8", "#2f8f5b"][n % 3], title: ["FILES", "COPY", "MORE"][n % 3] }); const c = Math.max(1, Math.floor((p.x1 - p.x0 - 20) / 46)); for (let i = 0; i < c; i++) { const x = p.x0 + (p.x1 - p.x0) * (i + 0.5) / c; rect(x - 13, p.y - 74, x + 13, p.y - 40, i % 2 ? "#ffcf6b" : "#9fb4dd", "B2", 6, g); rect(x - 13, p.y - 40, x - 2, p.y - 36, i % 2 ? "#ffcf6b" : "#9fb4dd", "B2", 6, g); if (H > 94) rect(x - 16, p.y - 88, x + 16, p.y - 83, SOFT, "B2", 6, g); } T.close(p, T.answer(p, g), g); });
  for (const p of P.pads.filter(p => p.slide && p.b > 53 && p.b < 54)) { T.ledge(p); void 0; } void bar; void disk; void yt;
}

// ---- 72-96: the mail. Walls of unread letters; half way it turns into junk
function mail(D, T) {
  const { k, S, E, rect, bar, poly, sayFit, xb, sec, wide, tint, pop, al, mv, tx } = D, x0 = xb(S.MAIL) + 6, x1 = xb(S.SCAN), ym = wide((x0 + x1) / 2), BG = "#bcd3ea", LN = "#a5c0db", WORDC = "#93b1d0"; pane(D, x0, x1, ym - 560, ym + 560, BG, "B4", -9, { own: "mail" }); for (let y = ym - 550; y < ym + 550; y += 46) rect(x0, y, x1, y + 1.8, LN, "B4", -8, null, { own: "mline" });
  const L3 = ["#f2c7cf", "#e9b4c0", "#f7dbd9"], J3 = ["#d8a24a", "#b97a3a", "#e6bd6a"], t = sec(84) - 0.15; tint(t, BG, "mail", "#2c2340", 0.35); tint(t, LN, "mline", "#3a2f52", 0.35); tint(t, WORDC, "mword", "#5a4a7c", 0.35); L3.forEach((c, i) => tint(t, c, "let" + i, J3[i], 0.35));
  const letter = (x, y, w, h, i, d) => { rect(x - w / 2 - 2, y - h / 2 - 2, x + w / 2 + 2, y + h / 2 + 2, FRAME, "B1", d); rect(x - w / 2, y - h / 2, x + w / 2, y + h / 2, L3[i], "B1", d + 1, null, { own: "let" + i }); bar(x - w / 2 + 2, y + h / 2 - 2, x, y - 2, 2.4, "#8b7f92", "B1", d + 2); bar(x + w / 2 - 2, y + h / 2 - 2, x, y - 2, 2.4, "#8b7f92", "B1", d + 2); };
  for (const dir of [-1, 1]) { const f = dir < 0 ? E.lo : E.hi; for (let x = x0 + 2; x < x1 - 2; x += 30) { const xe = Math.min(x1, x + 30); poly([[x, f(x) + dir * 6], [xe, f(xe) + dir * 6], [xe, f(xe) + dir * 330], [x, f(x) + dir * 330]], "#5a2540", "B1", -4); bar(x - 1, f(x) + dir * 4, xe + 1, f(xe) + dir * 4, 8, HOT, "B1", 12); } for (let r = 3; r >= 0; r--) for (let x = x0 + 34 + (r % 2) * 30, i = 0; x < x1 - 30; x += 60, i++) letter(x, f(x) + dir * (30 + r * 40), 56, 37, (i + r) % 3, (3 - r) * 3 - 3); }
  // the counter climbs behind him, and small letters keep falling in
  [["1 NEW", 73.6], ["12 NEW", 77.2], ["99 NEW", 80.8], ["WIN!", 85.2], ["FREE!", 88.6], ["999 NEW", 92]].forEach(([w, b]) => { const x = xb(b) + 170, g = pop(sec(b) - 0.6, 1, 0.08); sayFit(x, w, 44, WORDC, "B4", -4, g, { q: { own: "mword" }, style: "block" }); });
  void al; void mv; void tx;
}

// ---- 96-111: the scanner. He is the bug
function scan(D, T) {
  const { k, S, R, rect, xb, xt, tx, sec, wide, al, mv, pop, X, yt } = D, x0 = xb(S.SCAN), x1 = D.L.F.at[0] + 60, G1 = "#2a7565", y0 = wide((x0 + x1) / 2) - 460; const top = x => x > D.L.X1 + 30 ? 1000 : D.mid(0, x);
  k.band(() => y0, top, x0, D.L.X1 + 520, 60, "#1f6153", "B4", -9); for (let x = x0 + 20; x < x1 + 300; x += 46) rect(x, y0, x + 1.6, Math.min(900, top(x)), G1, "B4", -8);
  for (let y = y0 + 10; y < 900; y += 46) for (let x = x0, a = null; x <= x1 + 300; x += 15) { const on = x < x1 + 285 && top(x) > y + 2 && top(x + 15) > y + 2; if (on && a == null) a = x; if (!on && a != null) { k.rect(a, y, x, y + 1.6, G1, "B4", -8); a = null; } }
  T.pixels(x0, x1 + 20); T.lid(x0, x1, 1, null, sec(S.UNDO - 3.5));
  T.box(S.SCAN - 0.01, S.TRASH + 0.5).forEach(p => { const g = D.open(tx(p.x0) - 1.3, p.dir > 0 ? -34 : 34), H = T.depth(p), a = Math.min(p.y, p.y - p.dir * H), b = Math.max(p.y, p.y - p.dir * H), x0 = p.x0, xe = Math.min(p.x1, D.L.F.at[0] + 40); rect(x0 - 3, a - 3, xe + 3, b + 3, "#d6ffe8", "B2", 0, g); rect(x0, a, xe, b, "#0b1a17", "B2", 1, g); rect(x0 - 3, p.dir > 0 ? p.y - 6 : p.y, xe + 3, p.dir > 0 ? p.y : p.y + 6, "#d6ffe8", "B2", 3, g);
    for (let i = 0; i * 14 < H - 24 && i < 9; i++) { const y = p.dir > 0 ? p.y - 22 - i * 14 : p.y + 16 + i * 14; for (let x = x0 + 10; x < xe - 20;) { const w = 8 + R() * 30, e = Math.min(xe - 10, x + w); if (R() < 0.75) rect(x, y, e, y + 5, i % 4 === 1 ? "#3fb282" : "#246e55", "B2", 2, g); x = e + 7; } } T.answer(p, g, GREEN); });
  // the light of the scanner sweeps by, and four corners try to keep up with him
  for (let b = S.SCAN + 1; b < S.TRASH; b += 4) { const g = pop(sec(b), 0.5, 0.1), x = xb(b) - 180; rect(x - 3, y0 + 100, x + 3, 900, GREEN, "B3", 0, g); mv(sec(b), g, 820, 0, 1.5, 0); al(sec(b) + 1.35, g, 0, 0.15); }
  const C = k.hidden(), r = 34; for (const s of [-1, 1]) for (const v of [-1, 1]) { k.rect(Math.min(s * r, s * (r - 16)), v * r - 2, Math.max(s * r, s * (r - 16)), v * r + 2, GREEN, "T1", 5, C); k.rect(s * r - 2, Math.min(v * r, v * (r - 16)), s * r + 2, Math.max(v * r, v * (r - 16)), GREEN, "T1", 5, C); }
  let c = [0, 0]; const from = sec(S.SCAN) + 0.35, to = sec(S.TRASH) - 0.1; for (let t = from; t < to; t += 0.1) { const n = [X(xt(t + 0.06)), yt(t - 0.03)]; mv(t === from ? 0 : t, C, n[0] - c[0], n[1] - c[1], t === from ? 0 : 0.1, 0); c = n; } al(from + 0.1, C, 0.9, 0.1); al(to, C, 0, 0.15);
}

// ---- the two turns: a key as big as a house under him, and an arrow that points the other way
function turn(D, T, beat, words, col, tag) {
  const { k, P, F, sec, rect, say, sayAt, X, al, sgn, nudge } = D, i = D.L.F.turns.indexOf(beat), x = F.at[i], W = F.x(x, i), s = i % 2 ? -1 : 1, kick = P.kicks.filter(q => !q.air)[i], y = kick.y, g = D.open(sec(beat) - 2.2), C2 = CK.mix(col, WHITE, 0.4);
  // the wall he bounces off: the panel of the command
  const a = W + s * 62, b = W + s * 560, xa = Math.min(a, b), xz = Math.max(a, b), ya = y - 170, yb = y + 560, cy = y + 210, cx = W + s * 175, PG = k.hidden(); al(sec(beat - 4.2), PG, 1, 0.15); al(sec(beat + 7.5), PG, 0, 0.15); k.rect(xa, ya, xz, yb, FRAME, "B1", 40, PG); k.rect(xa + 4, ya, xz - 4, yb, CK.mix(col, FRAME, 0.55), "B1", 41, PG); k.rect(Math.min(a, a + s * 10), ya, Math.max(a, a + s * 10), yb, C2, "B1", 42, PG);
  const A = k.group(), r = 52, ax = cx, w = 17; for (let n = 0; n < 9; n++) { const u = -1.25 + n * 2.5 / 9, v = u + 2.5 / 9 + 0.03; k.bar(ax + s * r * Math.cos(u), cy + r * Math.sin(u), ax + s * r * Math.cos(v), cy + r * Math.sin(v), w, WHITE, "B1", 45, [PG, A]); } { const ex = ax + s * r * Math.cos(1.25) - s * 8, ey = cy + r * Math.sin(1.25) + 3; k.poly([[ex - s * 40, ey], [ex, ey + 28], [ex, ey - 28]], WHITE, "B1", 46, [PG, A]); }
  k.bar(ax - s * 40, cy - r + 2, ax + s * 18, cy - r + 2, w, WHITE, "B1", 45, [PG, A]); sayAt(ax, cy - 100, words, 32, WHITE, "B1", 45, PG, { style: "block" }); nudge(sec(beat) - 0.05, A, -s * 14, 0, 0.08, 0.3);
  // what throws him on: a big button in the panel's edge that shoots out as he reaches it (the pad he flies into stays hidden)
  const PL = k.group(), py = P.path[P.tickOf(beat)].y; for (const [m, col, z] of [[0, FRAME, 37], [4, WHITE, 38]]) k.rect(Math.min(a + s * (2 + m), a + s * 62), py - 34 + m, Math.max(a + s * (2 + m), a + s * 62), py + 34 - m, col, "B1", z, [PG, PL]); nudge(sec(beat) - 0.05, PL, -s * 42, 0, 0.05, 0.35);
  // the two closed ends of the shelf he has just come through, and the shelf on its other side run on to the panel
  tag(() => { for (const [u, v, y0, y1] of D.holes[i].blocks) for (const [m, col, z] of [[0, HOT, 3], [13, DEAD, 4]]) { const x0 = Math.min(u, v) + m, x1 = Math.max(u, v) - m, a = y0 + m, b = y1 - m; k.rect(x0 + PX, a, x1 - PX, b, col, "B1", z); k.rect(x0, a + PX, x1, b - PX, col, "B1", z); }
  const f = D.shelf(1 - i, W - s * 15), fx = [W - s * 25, W + s * 62]; k.rect(Math.min(...fx), f[0], Math.max(...fx), f[1], HOT, "B1", 3); k.rect(Math.min(...fx), f[0] + 13, Math.max(...fx), f[1] - 13, DEAD, "B1", 4); });
  // the key he jumps from
  const x0 = kick.x - 74, x1 = kick.x + 74, K1 = k.group(); rect(x0 - 4, y - 74, x1 + 4, y, FRAME, "B2", 30, K1); rect(x0, y - 70, x1, y - 4, SOFT, "B2", 31, K1); const free = Math.min(60, ...[x0, kick.x, x1].map(v => y - D.lo(v))); rect(x0 + 9, y - 58, x1 - 9, y - 8, WHITE, "B2", 32, K1); say(kick.x, y - 6 - free / 2, "CTRL " + (i ? "Y" : "Z"), Math.max(9, Math.min(14, free - 18)), FRAME, "B2", 33, K1); nudge(sec(kick.b), K1, 0, -12, 0.04, 0.2); void g; void X; void al; void sgn; void T;
}

// ---- 113-129: the bin, from the inside
function trash(D, T) {
  const { k, P, S, L, R, rect, xb, tx, sec, al, mv, pop } = D, xa = L.X0 - 62, xe = L.X1 + 60, lo = W => D.mid(0, W), hi = W => D.mid(1, W);
  k.band(lo, hi, xa, xe, 60, "#4a3136", "B4", -9); for (let x = L.X0 - 40; x < L.X1; x += 64) for (const d of [-1, 1]) if (x + d * 260 > xa && x + d * 260 < xe) { const y0 = lo(x) + 12, at = u => [x + d * u, y0 + u], ok = u => at(u)[1] > lo(at(u)[0]) + 4 && at(u)[1] < hi(at(u)[0]) - 4; let a = 0; while (a < 260 && !ok(a)) a += 5; let b = a; while (b < 260 && ok(b + 5)) b += 5; if (b - a > 15) k.bar(...at(a), ...at(b), 3.4, "#5c4044", "B4", -8); }
  T.pixels(L.F.at[0] + 20, L.F.at[1] + 20); T.lid(L.F.at[0] + 20, L.F.at[1] + 20, -1, sec(S.UNDO + 4), null); T.lid(L.F.at[0] + 20, L.F.at[1] + 20, 1, null, sec(S.REDO - 3.5));
  for (let i = 0; i < 16; i++) { const b = S.UNDO + 1 + i * 0.95, x = xb(b) + 60 + ((i * 0.37) % 1) * 200, g = pop(sec(b) - 0.3, 0.45, 0.15), W = D.X(x), y = hi(W) + 10; k.poly([[W - 13, y - 4], [W - 4, y + 13], [W + 12, y + 7], [W + 8, y - 12]], "#b58f86", "B4", 2, g); mv(sec(b) - 0.3, g, D.sgn(x) * 30, -260, 1.7, 2); }
  const onKey = p => P.kicks.some(q => !q.air && p.x0 > q.x - 84 && p.x1 < q.x + 84);   // (the key is the whole of what he stands on there)
  T.box(S.UNDO, S.REDO - 0.2).filter(p => !onKey(p)).forEach(p => { const g = D.open(tx(p.x0) - 1.2, p.dir > 0 ? -30 : 30), H = p.dir > 0 ? T.depth(p) : Math.min(120, T.depth(p)), a = Math.max(p.x0, L.F.at[0] - 40), z = Math.min(p.x1, L.F.at[1] + 40), y = p.y; if (p.dir > 0) T.win(a, z, y - H, y, { g, bar: "#b5573f", face: "#f3e7da", title: "TRASH" }); else { rect(a - 3, y, z + 3, y + H, FRAME, "B2", 0, g); rect(a, y + 3, z, y + H, "#f3e7da", "B2", 1, g); rect(a, y + 3, z, y + 13, "#b5573f", "B2", 2, g); }
    for (let m = 0; m < 5; m++) if (p.dir < 0 || H > 75) T.paper(a + 22 + (z - a - 44) * ((m * 0.37) % 1), p.dir > 0 ? y - 42 - (m * 23) % (H - 70) : y + 30 + ((m * 23) % 40), 20 + (m % 3) * 5, "B2", 6 + m * 3, g); T.close(p, T.answer(p, g), g); });
  void R; void al;
}

// ---- 129-144: the music player. The walls are the bars of the song
function music(D, T) {
  const { k, S, L, E, rect, xb, sec, mv, al, wall, wide } = D, x0 = L.F.at[1], x1 = xb(S.WAIT) + 6, C1 = "#2a1c52", C2 = "#3a2870", BODY = "#170d2e", w1 = L.F.x(x1), base = W => D.mid(1, W);
  k.band(base, () => 1960, L.X0 - 62, w1, 60, C1, "B4", -7);
  k.rect(w1 - 335, 500, w1, 1175, DEAD, "B4", -3);   // the wheel comes up here
  // far bars, soft and wide, dancing in turns
  const FAR = Array.from({ length: 6 }, () => k.group()); for (let W = L.X0 - 56, i = 0; W < w1 - 30; W += 62, i++) { const y = Math.max(base(W), 1180) + 20, h = 190 + 130 * Math.abs(Math.sin(i * 1.9) * Math.cos(i * 0.7)); k.rect(W, y, W + 44, y + h, C2, "B4", -6, FAR[i % 6]); k.rect(W, y + h - 10, W + 44, y + h, "#6a4bb8", "B4", -5, FAR[i % 6]); }
  FAR.forEach((g, i) => { for (let b = 129 + (i % 3) * 0.5; b < S.WAIT + 1; b += 1.5) { const h = 34 + ((i * 7 + b * 3) % 4) * 12; mv(sec(b), g, 0, h, 0.1, 2); mv(sec(b) + 0.1, g, 0, -h, 0.5, 2); } });
  T.pixels(L.F.at[1] + 20, xb(S.MUSIC) - 6); T.lid(L.F.at[1] + 20, x1, -1, sec(S.REDO + 3.5), null);
  // the last bars of the floor stand where the wheel turns next: they are there as long as they can kill him, and go as he lands on the wheel
  const GONE = k.group(); al(sec(S.WAIT) + 0.2, GONE, 0, 0.2);
  const NEAR = Array.from({ length: 8 }, () => k.group()), W = 30, xs = xb(S.MUSIC) - 6; for (const dir of [-1, 1]) for (let x = xs, i = 0; x < x1; x += W, i++) { const xe = Math.min(x1, x + W), q = [0.02, 0.5, 0.98].map(u => wall(dir, x + (xe - x) * u)), f = dir < 0 ? Math.max(...q.map(v => v[0])) - 3 : Math.min(...q.map(v => v[0])) + 3, far = q[1][1], wheel = 965 + Math.sqrt(Math.max(0, 400 ** 2 - (L.F.x(x + W) - w1) ** 2)), near = dir < 0 && Math.abs(L.F.x(x) - w1) < 330 && wheel > f - 6, g = NEAR[(i * 3 + (dir > 0 ? 4 : 0)) % 8], b = (u, v, c, z, gg, m = 2) => rect(x + m, Math.min(u, v), xe - m, Math.max(u, v), c, "B1", z, near ? [GONE, gg].filter(Boolean) : gg);
    b(f + dir * 9, far, BODY, 0, null, 0); b(f + dir * 2, far, "#4b2f86", 1); if (dir * (far - f) > 24) b(f + dir * 14, f + dir * Math.min(Math.abs(far - f), 14 + 22 * (2 + i % 3)), "#8f6bff", 2, g); b(f, f + dir * Math.min(14, Math.abs(far - f)), HOT, 4); for (let n = 1; n < 6; n++) { const y = f + dir * (14 + n * 22); if (dir * (far - y) > 6) b(y, y + dir * 4, BODY, 3); } }
  NEAR.forEach((g, i) => { al(0, g, 0, 0); for (let b = S.MUSIC + (i % 4) * 0.5; b < S.WAIT; b += 2) { al(sec(b), g, 1, 0.05); al(sec(b) + 0.07, g, 0, 0.4); } });
  T.box(S.REDO - 0.2, S.UFO + 0.4).forEach(p => { const g = D.open(D.tx(p.x0) - 1.2), H = Math.min(110, T.depth(p)); T.win(p.x0, p.x1, p.y - H, p.y, { g, bar: "#d94f92", title: "MUSIC" }); T.answer(p, g); }); void E;
}

// ---- 144-160: PLEASE WAIT. A loading wheel turns under him: its segments are the ground (the ground itself stays straight; the wheel turns past)
function wait(D, T) {
  const { k, S, L, P, xb, sec, al, sayAt, wide } = D, x0 = xb(S.WAIT) + 6, x1 = xb(S.CRASH) + 4, ym = wide((x0 + x1) / 2), BG = "#33415e", RAD = 400, tL = sec(S.WAIT) + 0.25, tE = sec(S.CRASH) - 0.1, xL = xb((tL - L.song.t0) / L.song.period), xE = D.xt(tE), cx = L.F.x(xL), cy = P.wheel - RAD;
  const RM = k.hidden(), on = sec(S.WAIT - 4.2); al(on, RM, 1, 0.15); D.rect(x0, ym - 620, x1, ym + 620, BG, "B4", 1, RM); for (let i = 0; i < 40; i++) { const x = x0 + (x1 - x0) * ((i * 0.618) % 1), y = ym - 60 + ((i * 0.383) % 1) * 380; D.rect(x - 3, y - 3, x + 3, y + 3, "#4a5a7c", "B4", 2, [RM, T.flick[i % 3]]); }
  const H = k.hidden(), hub = k.group(), at = (r, u) => [cx + r * Math.sin(u), cy + r * Math.cos(u)], arc = (a, b, r0, r1, col, z, zo, step = 0.09) => { const n = Math.max(1, Math.ceil((b - a) / step)); for (let i = 0; i < n; i++) { const u = a + (b - a) * i / n, v = a + (b - a) * (i + 1) / n + 0.002; k.poly([at(r0, u), at(r1, u), at(r1, v), at(r0, v)], col, z, zo, H); } };
  k.disk(cx, cy, 5, 5, BG, "B4", -7, [H, hub]);
  al(on, H, 1, 0.15); al(sec(S.CRASH) + 0.9, H, 0, 0.1);
  // the hub: dead pixels all round, with a hot rim
  const rim = RAD - 150; arc(0, 6.2832, rim - 120, rim - 8, DEAD, "B2", -10, 0.17); arc(0, 6.2832, rim - 10, rim, HOT, "B2", -9, 0.12); for (let i = 0; i < 40; i++) { const u = i * 6.2832 / 40; if (i % 2) k.bar(...at(rim - 2, u), ...at(rim + 9, u), 15, HOT, "B2", -9, H); if (i % 3 === 0) k.bar(...at(rim - 70 + (i % 5) * 10, u), ...at(rim - 54 + (i % 5) * 10, u), 15, "#7a1d4d", "B2", -8, H); }
  // the wheel is one turn long: a far segment, and what stands on it, show only once it comes round to him
  const late = x => D.pop(Math.max(on, D.tx(x) - 2.6), 1, 0.2);
  const tone = i => CK.mix("#f4f7ff", "#9fb0d6", (i % 6) / 6); T.box(S.WAIT - 0.3, S.CRASH - 0.1).forEach((p, i) => { const g2 = (p.x0 - xL) / RAD > 2.2 ? late(p.x0) : null, arc = (a, b, r0, r1, col, z, zo) => { const n = Math.max(1, Math.ceil((b - a) / 0.09)); for (let i = 0; i < n; i++) { const u = a + (b - a) * i / n, v = a + (b - a) * (i + 1) / n + 0.002; k.poly([at(r0, u), at(r1, u), at(r1, v), at(r0, v)], col, z, zo, g2 ? [H, g2] : H); } }; const a = (Math.max(p.x0, xL - 330) - xL) / RAD, b = (p.x1 - xL) / RAD, r = p.y - cy; arc(a - 0.008, b + 0.008, r - 46, r - 1, FRAME, "B2", 0); arc(a, b, r - 42, r - 4, tone(i), "B2", 1); arc(a, b, r - 9, r, WHITE, "B2", 2); arc(a, b, r - 42, r - 36, BLUE, "B2", 2);
    const s = T.stands(p); if (s && s[0] > 0.5) { const f = k.hidden(); for (let v = a; v < b - 0.02; v += 0.09) { const e = Math.min(b, v + 0.09); k.poly([at(r - 36, v), at(r - 9, v), at(r - 9, e), at(r - 36, e)], "#7ea6ff", "B2", 3, [H, f]); } al(s[0], f, 1, 0.03); al(s[0] + 0.08, f, 0, 0.35); } });
  for (const p of P.spikes.filter(p => p.b >= S.WAIT && p.b < S.CRASH)) { const u = (p.x - xL) / RAD, r = p.y - cy, g = late(p.x); for (let i = 0; i < 4; i++) k.bar(...at(r + i * 7, u), ...at(r + (i + 1) * 7 + 0.4, u), 26 - i * 7, i === 1 ? "#ff7a9a" : HOT, "B1", 8, [H, g]); }
  for (const q of L.guards.filter(q => q.x > x0 && q.x < x1)) { const u = (q.x - xL) / RAD, r = q.y - cy, w = q.r * 1.5, g = late(q.x); k.bar(...at(r - w / 2, u), ...at(r + w / 2, u), w, HOT, "B1", 6, [H, g]); k.bar(...at(r - w / 4, u), ...at(r + w / 4, u), w / 2, DEAD, "B1", 7, [H, g]); }
  k.at(tL, K.lockX(0, H, tE - tL, 1)); k.at(tL, K.rotate(0, H, -(xE - xL) / RAD * 57.2958, tE - tL, { centre: hub }));
  // the words, riding along behind him, and the dots that count
  const W = k.hidden(), wx = cx + AHEAD, wy = P.wheel + 205; sayAt(wx, wy, "PLEASE WAIT", 34, "#7086b4", "B4", 4, W, { style: "block" }); for (let i = 0; i < 9; i++) { const g = k.group(); k.rect(wx - 128 + i * 30, wy - 48, wx - 108 + i * 30, wy - 36, "#7086b4", "B4", 4, [W, g]); al(0, g, 0.25, 0); al(sec(S.WAIT + 1 + i * 1.6), g, 1, 0.1); } al(sec(S.WAIT + 0.7), W, 1, 0.2); al(sec(S.CRASH - 3.6), W, 0, 0.2); k.at(tL, K.lockX(0, W, tE - tL, 1));
}

// ---- 160-176: the crash, at double speed, between windows that leave their trails
function crash(D, T) {
  const { k, S, P, E, rect, bar, sayFit, xb, sec, wide, al, pop, tx, R } = D, x0 = xb(S.CRASH) + 4, x1 = xb(S.CHAT) + 6, BG = "#1c3fae"; for (let x = x0; x < x1; x += 600) { const xe = Math.min(x1, x + 600), y = wide((x + xe) / 2); pane(D, x, xe, y - 700, y + 700, BG, "B2", 14); }
  for (let i = 0; i < 60; i++) { const x = x0 + (x1 - x0) * i / 60, y = wide(x) - 170 + ((i * 0.618) % 1) * 340, w = 60 + (i * 37) % 120; rect(x, y, x + w, y + 7, "#2b51c4", "B2", 15, i % 3 ? null : T.flick[(i / 3 | 0) % 3]); }
  const BARS = [BLUE, "#e08a12", "#0f9d9d", "#d94f92"]; for (const dir of [-1, 1]) { const f = dir < 0 ? E.lo : E.hi, W = 44; let n = 0; for (let x = x0 + 2; x < x1 - 2; x += W, n++) { const xe = Math.min(x1, x + W), y = dir < 0 ? Math.min(f(x), f(xe), f((x + xe) / 2)) : Math.max(f(x), f(xe), f((x + xe) / 2)), z = (n % 14) * 3 - 24, c = BARS[Math.floor(n / 14) % 4], a = y + dir * 6, b = y + dir * 330, box = (u0, u1, v0, v1, col, d) => rect(u0, Math.min(v0, v1), u1, Math.max(v0, v1), col, "B1", d); box(x - 3, xe + 3, a, b, FRAME, z); box(x, xe + 3, a + dir * 3, b, "#8f9bb8", z + 1); box(x, xe + 3, a + dir * 3, a + dir * 23, CK.mix(c, FRAME, 0.35), z + 2); }
    for (let x = x0 + 60 + (dir > 0 ? 130 : 0), i = 0; x < x1 - 190; x += 300, i++) { const w = 168, q = Array.from({ length: 9 }, (_, j) => f(x + w * j / 8)), e = (dir < 0 ? Math.min(...q) : Math.max(...q)) + dir * 16, [u, v] = dir < 0 ? [e - 118, e] : [e, e + 118], c = BARS[(i + (dir > 0 ? 2 : 0)) % 4]; T.win(x, x + w, u, v, { z: "B1", zo: 21, bar: c, title: ["ERROR", "OOPS", "HELP"][i % 3], shade: false });
      const m = x + 34, y = (u + v) / 2 - 10; rect(m - 15, y - 15, m + 15, y + 15, "#e2574c", "B1", 26); for (const d of [-1, 1]) bar(m - 8, y - 8 * d, m + 8, y + 8 * d, 5, WHITE, "B1", 27); T.lines(x + 60, x + w - 12, y + 16, 3, GREY, "B1", 26); }
    for (let x = x0 + 2; x < x1 - 2; x += 40) { const xe = Math.min(x1, x + 40); bar(x - 1, f(x) + dir * 5, xe + 1, f(xe) + dir * 5, 10, HOT, "B1", 32); } }
  for (const p of P.pads.filter(p => p.slide && p.b >= S.CRASH - 0.5)) T.ledge(p);
  // the machine's last words, and pointers it forgot to take away
  [[163.6, "OH NO"], [167.6, "0 X C 4 5 H"], [171.6, "AGAIN"]].forEach(([b, w]) => { const x = xb(b) + 150; sayFit(x, w, 46, "#4a70e0", "B2", 16, pop(sec(b) - 0.7, 1, 0.06), { style: "block" }); }); void R; void al;
}

// ---- 176-192: the chat. Everybody writes to him at once
function chat(D, T) {
  const { k, S, P, rect, say, xb, sec, wide, al, mv, pop, tx, xt, yt } = D, HOME = P.pads[P.pads.length - 1], x0 = xb(S.CHAT) + 6, x1 = HOME.x0 - 3, ym = wide((x0 + x1) / 2), BG = "#4b4a86", B2 = "#5a5999"; pane(D, x0, xb(S.STOP) + 6, ym - 640, ym + 640, BG, "B4", -9);
  for (let i = 0; i < 34; i++) { const x = x0 + 40 + i * (x1 - x0 - 80) / 34, y = wide(x) - 190 + ((i * 0.618) % 1) * 400, w = 70 + (i * 29) % 70, r = i % 2; rect(x, y, x + w, y + 30, B2, "B4", -7, pop(sec(S.CHAT) - 1 + i * 0.22, 1, 0.05)); void r; }
  T.pixels(x0, x1); T.pixels(x1, xb(S.STOP) + 6, [1]);
  const WORDS = ["HEY", "STOP", "COME BACK", "NOW", "HELLO", "PLEASE", "LAST WARNING", "HELP", "OK BYE"]; T.box(S.CHAT + 0.2, S.STOP - 0.5).filter(p => p !== HOME).forEach((p, n) => { const mine = n % 2, c = mine ? "#8fd0ff" : FACE, g = D.open(tx(p.x0) - 1.3), H = 58, x0 = p.x0, xe = p.x1, y = p.y, w = WORDS[n % WORDS.length], len = w.length * 15.5; rect(x0 + 8, y - H - 10, xe + 8, y - 10, "#000000", "B2", -1, g, { opacity: 0.28 }); rect(x0 - 3, y - H, xe + 3, y, FRAME, "B2", 0, g); rect(x0, y - H + 3, xe, y - 3, c, "B2", 1, g); rect(x0, y - 7, xe, y - 3, WHITE, "B2", 2, g); const u = mine ? xe - 46 : x0 + 16; k.poly([[D.X(u - 2), y - H + 2], [D.X(u + 32), y - H + 2], [D.X(mine ? u + 32 : u - 2), y - H - 26]], FRAME, "B2", 0, g); k.poly([[D.X(u + 2), y - H + 4], [D.X(u + 28), y - H + 4], [D.X(mine ? u + 28 : u + 2), y - H - 20]], c, "B2", 1, g);
    say((x0 + xe) / 2, y - H / 2 - 2, w, Math.min(17, (xe - x0 - 24) / len * 16.5), "#2b3350", "B2", 4, g, { style: "clean" }); T.close({ ...p }, T.answer(p, g), g); });
  for (const p of P.pads.filter(p => p.slide && p.b > S.CHAT - 0.5)) T.ledge(p);
  // somebody is typing
  for (let b = S.CHAT + 1; b < S.STOP - 1; b += 4) { const x = xb(b) + 230, y = wide(x) + 170, g = pop(sec(b) - 0.5, 1, 0.08); rect(x - 48, y - 17, x + 48, y + 17, "#6f6eb0", "B4", 0, g); for (let i = 0; i < 3; i++) { const q = k.group(); rect(x - 28 + i * 24, y - 5, x - 18 + i * 24, y + 5, "#a9a8dc", "B4", 1, [g, q]); for (let n = 0; n < 6; n++) { D.mv(sec(b) - 0.4 + n * 0.45 + i * 0.12, q, 0, 6, 0.12, 0); D.mv(sec(b) - 0.28 + n * 0.45 + i * 0.12, q, 0, -6, 0.12, 0); } } }
  // everybody has a pointer here: three more, with their names, wander along behind him
  [["ANN", "#ff9f5a", -265, 175, 1.1], ["BOB", "#5ad1c8", 250, 185, 0.8], ["KIM", "#e58bd8", 60, 235, 1.4]].forEach(([w, c, dx, dy, f], i) => { const g = k.hidden(), a = sec(S.CHAT) + 0.5 + i * 0.9, b = sec(S.STOP) - 1.3, at = t => { const x = xt(t); return [D.X(x) + dx + 60 * Math.sin(t * f + i * 2), wide(x) + dy + 26 * Math.sin(t * f * 1.7 + i)]; }; k.poly([[0, 0], [0, -38], [27, -26]], c, "B4", 6, g); k.rect(14, -58, 22 + w.length * 13, -38, c, "B4", 6, g); D.sayAt(18 + w.length * 6.5, -48, w, 11, FRAME, "B4", 7, g);
    let q = at(a); mv(0, g, q[0], q[1], 0); al(a, g, 0.75, 0.2); for (let t = a; t < b; t += 0.3) { const n = at(t + 0.3); mv(t, g, n[0] - q[0], n[1] - q[1], 0.3, 0); q = n; } al(b, g, 0, 0.2); }); void yt;
}

// ---- 192-204: it wants to stop him, hits RESTART, and the morning after is quiet
const DAWN = ["#24406f", "#4b5f94", "#8b7ba6", "#d59a97", "#f4c79a"];
function home(D, T) {
  const { k, S, P, L, rect, bar, disk, say, tri, xb, sec, wide, al, mv, pop, tx } = D, x0 = xb(S.STOP) + 6, xe = L.last.x + 700, pad = P.pads[P.pads.length - 1], y = pad.y, t0 = sec(195), tO = sec(196.6), YB = y - 700; sky(D, x0, xe, YB, DAWN.slice().reverse(), "dawn");
  const HL = ["#7d6b93", "#5f5a86", "#454b77"]; HL.forEach((c, i) => k.band(() => D.L.F.x(0) * 0 + YB, W => y - 20 - i * 70 + (64 - i * 8) * Math.sin(W / (420 - i * 90) + i * 2), L.F.x(x0), L.F.x(xe), 70, c, "B5", -14 + i)); const cE = xb(200.4) + 185 + AHEAD, sx = cE - 60, SUN = k.group(); disk(sx, y + 78, 130, 130, "#ffe3b8", "B5", -17, SUN); mv(0, SUN, 0, -150, 0); mv(sec(197.2), SUN, 0, 150, 2.6, 3);
  T.win(pad.x0, xe, y - 240, y, { bar: "#3d7bff", title: "HOME", plain: true }); say(pad.x0 + 60, y - 14.6, "HOME", 11, WHITE, "B2", 6); for (let x = pad.x0 + 60, i = 0; x < xe; x += 92, i++) { const c = ["#ffcf6b", "#9fb4dd", "#8fd6b4"][i % 3]; rect(x - 18, y - 84, x + 18, y - 46, c, "B2", 6); rect(x - 18, y - 46, x - 3, y - 41, c, "B2", 6); rect(x - 22, y - 100, x + 22, y - 94, SOFT, "B2", 6); }
  // the wrong button
  const bx = xb(194.8) + 40, by = y + 118, g = D.open(sec(192.6)), press = sec(194.7); T.win(bx - 92, bx + 92, by - 42, by + 52, { g, bar: "#33405f", title: "POWER" }); rect(bx - 72, by - 28, bx + 72, by + 14, "#b5352b", "B2", 10, g); rect(bx - 70, by - 26, bx + 70, by + 12, "#e2574c", "B2", 11, g); say(bx, by - 7, "RESTART", 16, WHITE, "B2", 14, g); mv(press, g, 0, -4, 0.05); mv(press + 0.08, g, 0, 4, 0.08); al(tO - 0.3, g, 0, 0.1);
  // the screen folds up into one bright line, right where he runs; a breath later it opens on a new morning
  const c0 = xb(193) - 300, c1 = xb(199) + 420, NIGHT = "#0d1a3f"; for (const s of [-1, 1]) { const q = k.group(), h = 420; rect(c0, s > 0 ? y : y - h, c1, s > 0 ? y + h : y, NIGHT, s > 0 ? "B2" : "B1", 60, q); mv(0, q, 0, s * h, 0); al(0, q, 0, 0); al(t0 - 0.02, q, 1, 0); mv(t0, q, 0, -s * h, 0.2, 2); mv(tO, q, 0, s * h, 0.45, 1); al(tO + 0.5, q, 0, 0); }
  const LN = k.hidden(); rect(c0, y - 3, c1, y + 0.5, WHITE, "B1", 62, LN); al(t0 + 0.14, LN, 1, 0.05); al(tO + 0.35, LN, 0, 0.2);
  const cx = xb(195.8) + 60; for (let i = 0; i < 5; i++) { const q = pop(t0 + 0.25 + i * 0.09, 1, 0.05); rect(cx - 74 + i * 32, y + 66, cx - 54 + i * 32, y + 78, "#6d8fe8", "B2", 64, q); al(tO, q, 0, 0.1); }
  // his files are back, one by one as he passes, round the rising sun; the sign rides in the corner
  for (let x = xb(197.2), i = 0; x < cE + 60; x += 104, i++) { if (Math.abs(x - sx) < 95) continue; icon(D, x, y + 88 + 12 * Math.sin(x / 90), i % 3, 0.75, "B4", pop(Math.min(tx(x - 40), sec(200.6)), 0.8, 0.2)); }
  say(cE - 170, y + 176, "WELCOME BACK", 22, "#5a4a78", "B4", 5, pop(sec(200.7), 1, 0.3), { style: "block" });
  void bar; void tri; void wide; void tx;
}

// ---- each gate: a pane of light across the way, with what he turns into on it
function gates(D, inStorey) {
  const { P, k, rect, bar, disk, poly, al, tx, lo, hi } = D, ICON = { wave(x, y, g) { bar(x - 16, y - 12, x, y + 12, 5, FRAME, "B2", 54, g); bar(x, y + 12, x + 16, y - 12, 5, FRAME, "B2", 54, g); }, spider(x, y, g) { disk(x, y, 20, 17, FRAME, "B2", 54, g); for (const s of [-1, 1]) for (const d of [-9, 0, 9]) bar(x, y + d * 0.3, x + s * 19, y + d * 1.5, 3, FRAME, "B2", 54, g); }, ship(x, y, g) { poly([[x - 19, y - 6], [x + 20, y + 13], [x - 5, y - 15]], FRAME, "B2", 54, g); poly([[x - 19, y - 2], [x + 20, y + 13], [x - 22, y + 11]], GREY, "B2", 55, g); }, ball(x, y, g) { rect(x - 9, y - 14, x + 9, y + 14, FRAME, "B2", 54, g); rect(x - 14, y - 9, x + 14, y + 9, FRAME, "B2", 54, g); rect(x - 5, y - 5, x + 5, y + 5, AMBER, "B2", 55, g); },
    cube(x, y, g) { rect(x - 13, y - 13, x + 13, y + 13, FRAME, "B2", 54, g); rect(x - 8, y - 8, x + 8, y + 8, AMBER, "B2", 55, g); }, ufo(x, y, g) { rect(x - 18, y - 7, x + 18, y + 1, FRAME, "B2", 54, g); rect(x - 9, y + 1, x + 9, y + 11, AMBER, "B2", 54, g); bar(x - 9, y - 7, x - 13, y - 14, 3, FRAME, "B2", 54, g); bar(x + 9, y - 7, x + 13, y - 14, 3, FRAME, "B2", 54, g); }, robot(x, y, g) { rect(x - 10, y - 2, x + 10, y + 14, FRAME, "B2", 54, g); rect(x - 5, y + 4, x + 5, y + 9, AMBER, "B2", 55, g); for (const s of [-1, 1]) { bar(x + s * 6, y - 2, x + s * 12, y - 8, 4, FRAME, "B2", 54, g); bar(x + s * 12, y - 8, x + s * 9, y - 15, 4, FRAME, "B2", 54, g); } } };
  // zipped small, and unzipped again: a file with a zip down its middle
  const zip = (h, c) => (x, y, g) => { rect(x - h * 0.8, y - h, x + h * 0.8, y + h, FRAME, "B2", 54, g); rect(x - h * 0.8 + 3, y - h + 3, x + h * 0.8 - 3, y + h - 3, c, "B2", 55, g); for (let i = 0; i < 4; i++) rect(x + (i % 2 ? 0 : -4), y - h + 4 + i * (h - 4) / 2, x + (i % 2 ? 4 : 0), y - h + 4 + (i + 1) * (h - 4) / 2, FRAME, "B2", 56, g); }; ICON.mini = zip(13, AMBER); ICON.big = zip(22, AMBER);
  for (const sp of P.gates.filter(g => g.speed)) { const sg = k.group(), fast = sp.kind === "2x"; for (const d of fast ? [0, 26] : [13]) for (const s of [-1, 1]) bar(sp.x - 26 + d, sp.y + s * 24, sp.x + d, sp.y, 9, fast ? AMBER : WHITE, "B2", 30, sg); D.nudge(tx(sp.x), sg, 40, 0, 0.1, 0.3); }
  for (const q of P.gates) if (ICON[q.kind]) inStorey(q.x, () => { const st = P.path[Math.round(tx(q.x) * 240)], a = Math.max(lo(q.x), st.grounded && st.grav > 0 ? st.y - 15 : q.y - 200), b = Math.min(hi(q.x), q.y + 235), t = tx(q.x), g = k.group(), f = k.hidden(); rect(q.x - 10, a, q.x + 10, b, WHITE, "B2", 50, g, { opacity: 0.75 }); for (const s of [-1, 1]) rect(q.x + s * 13 - 3, a, q.x + s * 13 + 3, b, AMBER, "B2", 51, g); const y = Math.min(q.y + 92, b - 40); rect(q.x - 31, y - 29, q.x + 31, y + 29, FRAME, "B2", 52, g); rect(q.x - 27, y - 25, q.x + 27, y + 25, WHITE, "B2", 53, g); ICON[q.kind](q.x, y, g); al(t + 0.12, g, 0.25, 0.4); rect(q.x - 16, a, q.x + 80, b, WHITE, "B2", 56, f, { opacity: 0.5 }); al(t, f, 0.8, 0.03); al(t + 0.05, f, 0, 0.35); });
}

// ---- the pointer: always a moment behind, closing what he has just left. It lets go of him inside the programs that have their own hunters
function pointer(D, T) {
  const { k, S, P, L, sec, xt, yt, xb, X, sgn, al, mv } = D, PT = k.group(), arrow = [[0, 0], [0, -46], [11, -36], [18.5, -53], [26, -49.5], [18.5, -33], [33, -32]]; k.poly(arrow.map(([x, y]) => [x * 1.12 - 2, y * 1.1 + 3.5]), FRAME, "T1", 30, PT); k.poly(arrow, WHITE, "T1", 31, PT);
  const ring = (t, x, y) => { const g = k.hidden(); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283 + 0.3; k.bar(x + 13 * Math.cos(a), y + 13 * Math.sin(a), x + 23 * Math.cos(a), y + 23 * Math.sin(a), 3.4, WHITE, "T1", 20, g); } al(t, g, 1, 0.02); al(t + 0.09, g, 0, 0.16); };
  const press = sec(194.7), pad = P.pads[P.pads.length - 1], bx = X(xb(194.8) + 40), by = pad.y + 114, SHOW = [[0, S.PAINT - 0.6], [S.COPY + 0.6, S.MAIL - 0.6], [S.UNDO + 1.4, S.REDO - 1], [S.CHAT + 0.6, 195.2]].map(q => q.map(sec)), shown = t => SHOW.some(([a, b]) => t >= a && t <= b), keys = [];
  T.closes.sort((a, b) => a[0] - b[0]); for (const [t, x, y, g] of T.closes) { if (t < 1 || t > press - 0.5) continue; al(t + 0.03, g, 0, 0.16); mv(t + 0.03, g, 0, -46, 0.2, 2); if (shown(t) && !(keys.length && t - keys[keys.length - 1][0] < 0.2)) { keys.push([t, X(x), y]); ring(t, X(x), y); } } keys.push([press, bx, by]); ring(press, bx, by);
  const all = [...keys]; for (let t = 0.9; t < press - 0.3; t += 0.24) if (shown(t) && !keys.some(q => Math.abs(q[0] - t) < 0.24)) { const x = xt(t); all.push([t, X(x) - 150 * sgn(x), yt(t) + (L.F.part(x) === 1 ? 40 : 100) + 14 * Math.sin(t * 5)]); } all.sort((a, b) => a[0] - b[0]);
  let c = [X(xb(0)) - 40, L.Y0 + 190, 0]; mv(0, PT, c[0], c[1], 0); for (const [t, x, y] of all) { const d = Math.min(0.3, t - c[2]); mv(t - d, PT, x - c[0], y - c[1], d, 0); c = [x, y, t]; } SHOW.forEach(([a, b], i) => { if (i) al(a, PT, 1, 0.15); al(b, PT, 0, 0.15); });
}

function draw(L) {
  const D = brush(L), T = pieces(D), { k, S, P, sec, xb, xt, yt, X, sgn } = D; desktop(D, T); paint(D, T); copy(D, T); mail(D, T); 
  // the three storeys lie on top of each other: only the one he is in, and the one he is about to reach, are there
  const x3 = xb(S.SCAN) + 6, STOREY = [[0, S.UNDO + 4], [S.UNDO - 3.5, S.REDO + 3.5], [S.REDO - 3.5, null]].map(([a, b]) => { const g = k.group(); if (a) { k.al(0, g, 0, 0); k.al(sec(a), g, 1, 0.35); } if (b) k.al(sec(b), g, 0, 0.35); return g; });
  const tag = (g, f) => { const n = k.out.length; f(); for (const o of k.out.slice(n)) o.props["57"] = (o.props["57"] ? o.props["57"] + "." : "") + g; }, inStorey = (x, f) => { const n = x < x3 || x > xb(S.WAIT) + 6 ? -1 : L.F.part(x); if (n < 0) f(); else tag(STOREY[n], f); };
  k.band(W => D.shelf(0, Math.max(L.X0 - 30, Math.min(L.X1, W)))[0] - 200, () => 2100, X(x3), L.X1 + 62, 120, DEAD, "B4", -12);
  tag(STOREY[0], () => scan(D, T)); tag(STOREY[1], () => trash(D, T)); tag(STOREY[2], () => music(D, T)); wait(D, T); crash(D, T); chat(D, T); home(D, T); turn(D, T, S.UNDO, "UNDO", "#1e8f6a", f => tag(STOREY[1], f)); turn(D, T, S.REDO, "REDO", "#7a4bd0", f => tag(STOREY[2], f)); gates(D, inStorey);
  const inWait = x => x > D.xb(S.WAIT) + 6 && x < D.xb(S.CRASH) + 4; for (const p of P.spikes) if (!inWait(p.x)) inStorey(p.x, () => T.spike(p)); for (const q of L.guards) if (!inWait(q.x)) inStorey(q.x, () => T.lump(q.x, q.y, 17)); for (const q of L.thorns) inStorey(q.x, () => T.stalk(q)); pointer(D, T);
  // the camera: a little ahead of him, swinging over softly at the two turns
  const T1 = (P.path.length - 1) / 240, soft = (f, t, w, n = 10) => { let v = 0; for (let i = -n; i <= n; i++) v += f(Math.max(0, Math.min(T1, t + i * w / n))); return v / (2 * n + 1); }, stop = sec(200.4), px = t => { const x = xt(t); return X(x) + (t > T1 ? 0 : 0); };
  // before a turn the view climbs ahead of him, so the floor he is thrown to is in the picture before he steps on the key
  const ease = v => { v = Math.max(0, Math.min(1, v)); return v * v * (3 - 2 * v); }, rise = (t, b) => 46 * ease((t - sec(b - 3.7)) / 0.6) * (1 - ease((t - sec(b - 0.5)) / 0.7));
  k.camera(t => { const u = Math.min(t, stop + 0.6 * (1 - Math.exp(-(Math.max(0, t - stop)) / 0.6))); return { x: px(u) + AHEAD * soft(v => sgn(xt(v)), u, 0.55), y: soft(yt, u, 0.9) + 6 + rise(u, S.UNDO) + rise(u, S.REDO) }; }, [[0, 0.86], [sec(S.POP) - 0.4, 0.78, 0.9], [sec(S.PAINT) - 0.4, 0.74, 0.8], [sec(43.6), 0.68, 0.7], [sec(S.COPY) - 0.2, 0.84, 0.7], [sec(S.MAIL) - 0.3, 0.72, 0.8], [sec(83.6), 0.78, 0.7], [sec(S.SCAN) - 0.3, 0.84, 0.7], [sec(109.9), 0.7, 0.7], [sec(115), 0.82, 0.8], [sec(126.1), 0.68, 0.7], [sec(131), 0.76, 0.8], [sec(143.6), 0.68, 0.8], [sec(159.8), 0.72, 0.5], [sec(176), 0.8, 0.8], [sec(191.6), 0.84, 0.8]]);
  // the quiet sign, once the new morning is there
  const f0 = sec(199.6), end = L.last.x, sig = SG.overlay({ endX: D.X(end), xOfT: t => X(xt(t)), tOfX: () => T1, secs: T1 - f0, cam: P.pads[P.pads.length - 1].y + 21, dx: AHEAD + 205, top: 178, scale: 0.62 });
  for (const q of sig) if (q.id === 1007 || q.id === 901) q.props["170"] = String(L.F.ch(2)); k.out.push(...sig);
  return k;
}
module.exports = { draw };
