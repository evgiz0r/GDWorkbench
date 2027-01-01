// tools/slop/look.js -- the look of GDLM 140 "Claude Slop": require("./look.js").dress(L) -> { objects, header }. SLOP.md has the story.
// THE IDEA: a video about making a level, played from inside. Two black bars like a film: in the upper one Claude types (script.js), in the lower one runs the time line
// with its chapters. Between them the level is made while he plays it: an orange typing cursor runs ahead at the right edge and the ledges appear as it passes.
// The rules everything here keeps:
//   - DARK WITH A RED RIM KILLS, in every chapter. A ledge has a near-white top. Nothing behind him uses either.
//   - orange is Claude, blue is the human.
//   - every real object is hidden by key 135, never by a trigger.
"use strict";
const { GD } = require("../io.js"), K = require("../scenekit.js"), FX = require("../effects.js"), KIT = require("../fxkit.js"), EDGE = require("../gdedge.js"), GLYPH = require("../glyphs.js");
const { brush, mix, hex, rng, thorn } = require("../brush.js"), { WHOLE } = require("../widesplit.js"), { sign, COL } = require("../flatgate.js"), { LINES, LEDGES, TITLES } = require("./script.js");
const PLAY = require("./play.js"), { PERIOD, T0, ENDB, PARTS } = PLAY, TPS = 240, W = 30, OFF = 90, Z = 0.76, TOP = 145, BOT = -183;   // the view is centred OFF ahead of him; the picture is between BOT and TOP
const ORANGE = "#e8793f", BLUE = "#3f8cff", RED = "#ff3b57", BLACK = "#0b0a0c", CREAM = "#fff6e6";
// sky: five stops from the bottom up; ink = the body of what kills; top / body / line = a ledge; key = the colour that sweeps in with the chapter
const PAL = {
  prompt: { sky: ["#1b1a1d", "#1a191c", "#19181b", "#18171a", "#171619"], ink: "#2a1a20", top: CREAM, body: "#4b474d", line: "#8a848c", key: "#1b1a1d" },
  timing: { sky: ["#0f3240", "#0e2b3b", "#0d2535", "#0c1f2f", "#0b1a29"], ink: "#071019", top: "#f2fbff", body: "#2d6173", line: "#7cc0d0", key: "#1c6f83" },
  diff: { sky: ["#f4f7f4", "#f4f7f4", "#f4f7f4", "#f4f7f4", "#f4f7f4"], ink: "#2a1620", top: "#ffffff", body: "#2f8f5b", line: "#12452b", key: "#1f9d5c" },
  art: { sky: ["#ffd68a", "#ffb07a", "#f98a86", "#c86aa4", "#7a51a8"], ink: "#2b1030", top: "#f3ffd9", body: "#4d8f4a", line: "#234f3a", key: "#fff3df" },
  beat: { sky: ["#3a1258", "#2b0f4f", "#1f0c44", "#160a38", "#10082c"], ink: "#0a0618", top: "#f4e9ff", body: "#5a35a8", line: "#a77bff", key: "#7a2fd0" },
  solver: { sky: ["#1f57a8", "#1c4f9c", "#194790", "#163f84", "#133878"], ink: "#071a3c", top: "#ffffff", body: "#2b69bd", line: "#a9d0ff", key: "#2f74cf" },
  notes: { sky: ["#f2ead8", "#f4edde", "#f6f0e2", "#f7f2e6", "#f8f4ea"], ink: "#33202a", top: "#fffdf6", body: "#4a4656", line: "#1d1a26", key: "#fbf6ea" },
  show: { sky: ["#ff5a7a", "#d23d8c", "#932c96", "#561f86", "#2b1466"], ink: "#16082e", top: "#fff6e0", body: "#8a2fa8", line: "#ffc46b", key: "#ffb02e" },
  all: { sky: ["#ff9a5a", "#f0637c", "#a94399", "#56348f", "#1f1c5c"], ink: "#150a2c", top: "#fffbe0", body: "#3f7f78", line: "#ffe08a", key: "#ffffff" },
  yours: { sky: ["#232027", "#1f1c23", "#1b191f", "#18161b", "#151318"], ink: "#2a1a20", top: CREAM, body: BLUE, line: "#9cc4ff", key: "#232027" },
};
const ZOOMS = [[0, Z], [228, 0.56], [230.9, Z]];
const hash = (a, b = 0, c = 0) => { const v = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return v - Math.floor(v); };

function dress(L, opt = {}) {
  const { P, E, end } = L, c = FX.context({ path: P.path, grid: { t0: T0, period: PERIOD }, ch0: 30, group0: 20, share: true }), out = [], trg = [], Q = brush({ c, out, near: 4 }), { rect, bar, poly, disk } = Q;
  const xB = b => c.xAt(P.beatT(b)), bAt = x => (c.tAt(x) - T0) / PERIOD, xEnd = end.x - 50, [oa, ob] = opt.only || [-9, 999], xa = oa < 0 ? -1e9 : xB(oa) - 800, xb = ob > ENDB ? 1e9 : xB(ob) + 800, on = X => X > xa && X < xb, vis = (b0, b1) => !(b1 < oa || b0 > ob);
  const at = P.path, yAt = x => at[Math.max(0, Math.min(at.length - 1, Math.round(c.tAt(Math.max(0, Math.min(end.x, x))) * TPS)))].y;
  const al = (x, g, v, d) => trg.push(K.alpha(x, g, v, d)), mv = (x, g, dx, dy, d, e, r) => trg.push(K.move(x, g, +dx.toFixed(2), +dy.toFixed(2), d, e, r)), sec = (x, s) => c.xAt(Math.max(0.02, c.tAt(x) + s));
  const seams = PARTS.map(q => q[1] ? xB(q[1]) : -1e9), partAt = X => { let i = 0; while (i + 1 < PARTS.length && X >= seams[i + 1]) i++; return i; }, nameAt = X => PARTS[partAt(X)][0], palAt = X => PAL[nameAt(X)];
  const flying = m => ["ship", "wave", "ufo", "swing"].includes(m), smooth = u => { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u); };

  // ---- the camera: a smooth line, the play in the middle between the two bars
  const camF = x => { let s = 0, w = 0; for (let i = -9; i <= 9; i++) { const u = 0.5 + 0.5 * Math.cos(Math.PI * i / 10); s += u * yAt(x + 70 + i * 34); w += u; } return s / w + 22; };
  const camK = new Map(), camC = x => { const k = Math.round(Math.max(0, Math.min(xEnd, x)) / 20); let v = camK.get(k); if (v == null) camK.set(k, v = camF(k * 20)); return v; };

  // ---- what kills: dark, with a red rim
  const shape = (pts, name, o) => { const S = PAL[name], [l, r, t] = pts, M = [(l[0] + r[0]) / 2, (l[1] + r[1]) / 2], hw = Math.hypot(r[0] - l[0], r[1] - l[1]) / 2, h = Math.hypot(t[0] - M[0], t[1] - M[1]) || 1, k = o.rim ?? 2.4;
    const A = (u, v) => [M[0] + u * (r[0] - l[0]) / 2 + v * (t[0] - M[0]), M[1] + u * (r[1] - l[1]) / 2 + v * (t[1] - M[1])];
    if (k) poly([A(-1 - k / hw, 0), A(1 + k / hw, 0), A(0, 1 + 2 * k / h)], RED, "B2", o.zo, o.g); poly([A(-1, 0), A(1, 0), A(0, 1)], S.ink, "B2", o.zo + 1, o.g); if (o.face) poly([A(0.05, 0.1), A(0.55, 0.1), A(0.03, 0.72)], mix(S.ink, RED, 0.42), "B2", o.zo + 2, o.g); };

  // ---- THE EDGES. On foot a low wall under the way (and a lid where he may fall upwards), in the flown parts the whole ground
  const ramps = []; for (let x = 0, was = false; x <= end.x + 5; x += 5) { const f = flying(E.modeAt(x)); if (f && !was) ramps.push([x, end.x + 900]); if (!f && was) ramps[ramps.length - 1][1] = x; was = f; }
  const DECKS = P.pads.filter(p => p.slide || p.land), FREE = P.pads.filter(p => !p.slide && !p.land);
  for (let k = Math.floor(-450 / W); k <= Math.floor((end.x + 640) / W); k++) { const x0 = k * W, x1 = x0 + W, X = x0 + W / 2; if (!on(X)) continue; const name = nameAt(X), S = PAL[name], i0 = partAt(X), sm = seams.findIndex((q, i) => i && Math.abs(X - q) < 210), inkC = sm > 0 ? mix(PAL[PARTS[sm - 1][0]].ink, PAL[PARTS[sm][0]].ink, Math.round(8 * smooth((X - seams[sm] + 210) / 420)) / 8) : S.ink; void i0;
    for (const [f, d] of [[E.lo, -1], [E.hi, 1]]) { if (d > 0 && !L.lid(Math.max(0, Math.min(end.x, X)))) continue;
      const a = f(Math.max(0, Math.min(x0, end.x))), b = f(Math.max(0, Math.min(x1, end.x))), far = camC(Math.max(0, Math.min(xEnd, X - OFF))) + d * 300, fl = ramps.some(q => X > q[0] - 160 && X < q[1] + 160);
      // how far the dark goes: in the flown parts to the end of the view, on foot a strip that thins out
      const dep = Math.max(34, d * (far - (a + b) / 2)), h = fl ? dep : d < 0 ? Math.min(dep, 300) : 44; { const q = d > 0 ? Math.max(a, b) : Math.min(a, b), o = d > 0 ? Math.min(a, b) : Math.max(a, b), e = d > 0 ? Math.max(a, b) + h : Math.min(a, b) - h; rect(x0 - 0.8, Math.min(q, e), x1 + 0.8, Math.max(q, e), inkC, "B2", 20); if (Math.abs(q - o) > 0.6) Q.tri(x0 - 0.5, x1 + 0.5, q + d * 0.6, o - q - d * 0.6, inkC, "B2", 20, null, (b - a) * d > 0 ? 0 : 1); }
      PLACES.wall({ Q, name, S, k, d, x0, x1, X, a, b, h, fl, al, on, c, xB, bAt });
      const deck = DECKS.some(p => p.dir === -d && x1 > p.x0 - 2 && x0 < p.x1 + 2); if (deck) continue; if (FREE.some(p => p.dir === -d && X > p.x0 - 14 && X < p.x1 + 14 && d * (p.y - (a + b) / 2) > -44 && d * (p.y - (a + b) / 2) < 6)) continue;
      shape(thorn([x0, a], [x1, b], -d, { at: 0.5, half: 11.5, h: (fl ? 17 : 21) + 6 * hash(k, d, 7), lift: -2 }), name, { zo: 14 }); } }
  // where he slides or lands the wall itself is the floor: a pale lip along it
  for (const p of DECKS) { const f = p.dir > 0 ? E.lo : E.hi, S = palAt((p.x0 + p.x1) / 2), n = Math.ceil((p.x1 - p.x0 + 80) / 20), w = (p.x1 - p.x0 + 80) / n, line = x => x > p.x0 && x < p.x1 ? p.y : f(Math.min(x, end.x)), gr = x => smooth(Math.min(x - p.x0 + 40, p.x1 + 40 - x) / 55); if (!on(p.x0)) continue;
    for (let i = 0; i < n; i++) { const a = p.x0 - 40 + i * w, b = a + w, ga = gr(a), gb = gr(b); if (Math.max(ga, gb) < 0.05) continue; const lay = (m, col, zo) => poly(p.dir > 0 ? [[a - 0.3, line(a) - m * ga], [b + 0.3, line(b) - m * gb], [b + 0.3, line(b)], [a - 0.3, line(a)]] : [[a - 0.3, line(a)], [b + 0.3, line(b)], [b + 0.3, line(b) + m * gb], [a - 0.3, line(a) + m * ga]], col, "B2", zo); lay(13, S.line, 30); lay(5.5, S.top, 31); } }

  // ---- WHAT HE RUNS ON, typed by the cursor: the pieces come in from left to right as it passes, AHEAD units before him
  const AHEAD = 372, typed = [];
  const words = (str, x, y, h, col, z, zo, g, style, o = {}) => { const a = GLYPH.text(x, y, str, { h, style: style || "clean", ch: Q.C(col), layer: K.L[z], z: zo, g: [].concat(g || []).filter(v => v != null), ...o }); out.push(...a); return a; };
  // a roof over a gate and the ledge that goes on from it at the same height are one ledge
  const JOINS = FREE.map(p => ({ ...p })); for (const p of JOINS.filter(q => q.roof)) for (;;) { const i = JOINS.findIndex(q => q !== p && q.dir === p.dir && Math.abs(q.y - p.y) < 1 && q.x0 >= p.x0 && q.x0 < p.x1 + 2); if (i < 0) break; p.x1 = Math.max(p.x1, JOINS[i].x1); JOINS.splice(i, 1); }
  JOINS.forEach((p, i) => { if (!on((p.x0 + p.x1) / 2) && !on(p.x0) && !on(p.x1)) return; const d = p.dir, n = Math.max(1, Math.round((p.x1 - p.x0) / 60)), w = (p.x1 - p.x0) / n, dip = c.group(), lt = c.hideAtStart(c.group()), name = nameAt(p.x0 + 12), S = PAL[name], word = LEDGES[p.b ?? 0], chat = word != null, t = chat ? 46 : 17, y = v => p.y - d * v;
    const live = p.x0 > 560; let tailG = null;
    for (let j = 0; j < n; j++) { const a = p.x0 + j * w, b = a + w; if (!on((a + b) / 2)) continue; const g1 = live ? c.group() : null, g = [dip, g1]; if (!j) tailG = g1; const bx = (x0, v0, x2, v1, col, zo, q) => rect(x0, Math.min(y(v0), y(v1)), x2, Math.max(y(v0), y(v1)), col, "B2", zo, q || g);
      if (live) { const x = Math.max(4, a - AHEAD), v = c.tAt(x + 50) - c.tAt(x); al(-16, g1, 0, 0); mv(-14, g1, 0, -d * 16, 0, 0); al(x, g1, 1, 0.03); mv(x, g1, 0, d * 16, 0.16, 3); void v; }
      const e0 = j ? 0.3 : 2.6, e1 = j === n - 1 ? 2.6 : 0.3, body = chat ? BLUE : S.body, line = chat ? "#123a7a" : S.line;
      bx(a - e0, -2.6, b + e1, t + 2.6, BLACK, 60); bx(a - (j ? 0.8 : 0.3), 0, b + 0.3, t, body, 61); bx(a - (j ? 0.8 : 0.3), 0, b + 0.3, 5, S.top, 64); if (!chat) { bx(a - 0.3, 5, b + 0.3, 7.5, line, 63); PLACES.ledge({ Q, name, S, p, i, j, n, a, b, t, y, d, g, bx, words }); }
      bx(a - 0.3, -1.5, b + 0.3, 7, "#ffffff", 66, [...g, lt]); }
    if (chat && word) { const gw = live ? c.group() : null; if (live) { al(-16, gw, 0, 0); al(Math.max(4, p.x0 - AHEAD + 90), gw, 1, 0.12); } words(word, p.x0 < 0 ? 262 : Math.min((p.x0 + p.x1) / 2, p.x0 + 40 + word.length * 10), p.y - 26, 20, "#ffffff", "B2", 68, [dip, gw]); }
    if (chat && p.b === 303) { const q = c.group(); rect(p.x0 + 24, p.y - 38, p.x0 + 36, p.y - 13, ORANGE, "B2", 68, [dip, q]); for (let b = 296; b < 313; b++) al(xB(b), q, b % 2 ? 1 : 0.1, 0); }
    // the bubble's tail
    if (chat) poly([[p.x0 - 3, p.y - t - 2], [p.x0 + 26, p.y - t - 2], [p.x0 - 3, p.y - t - 20]].reverse(), BLUE, "B2", 61, [dip, tailG]);
    const land = at.findIndex((q, k) => k && q.grounded && !at[k - 1].grounded && q.x > p.x0 - 30 && q.x < p.x1 + 15 && Math.abs(q.y - d * 15 - p.y) < 6);
    if (land > 0) trg.push(...KIT.react(c, { on: "land", x0: Math.max(4, p.x0 - 60), x1: p.x1 + 6, group: dip, dy: -d * 3, out: 0.1, back: 0.32 }), ...KIT.react(c, { on: "land", x0: Math.max(4, p.x0 - 60), x1: p.x1 + 6, flash: { group: lt, from: 0, secs: 0.35 } }));
    if (live) typed.push([p.x0, p.y, d]); });
  // the cursor itself, at the height of what it types; in the flown parts on the way through
  const CUR = c.group(), CX = AHEAD + 8; { const y0 = P.pads[0].y; rect(CX - 7, y0 - 8, CX + 7, y0 + 24, ORANGE, "B1", 735, CUR); rect(CX - 4, y0 - 5, CX + 4, y0 + 21, mix(ORANGE, "#ffffff", 0.35), "B1", 736, CUR); let y = y0; const go = [...typed.map(q => [q[0] - AHEAD, q[2] > 0 ? q[1] : q[1] - 16])];
    for (const [a, b] of ramps) for (let x = a + 60; x < b - 40; x += 90) go.push([x - AHEAD, yAt(x) - 8]); go.sort((a, b) => a[0] - b[0]); for (const [x, yy] of go) { if (Math.abs(yy - y) < 1 || x < 4) continue; mv(x - 12, CUR, 0, yy - y, 0.1, 3); y = yy; } }

  // ---- spikes, saws, posts
  for (const s of P.spikes) { if (!on(s.x)) continue; const d = s.dir, h = s.small ? 15 : 31, g = c.group(), x = Math.max(6, s.x - AHEAD - 8); shape([[s.x - 14.5, s.y], [s.x + 14.5, s.y], [s.x, s.y + d * h]], nameAt(s.x), { zo: 50, g, rim: 3, face: true }); al(-16, g, 0, 0); mv(-14, g, 0, -d * 20, 0, 0); al(x, g, 1, 0.03); mv(x, g, 0, d * 20, 0.2, 3); }
  const star = (x, y, r, S, z, zo, g) => { for (let i = 0; i < 4; i++) Q.put(211, x, y, { ch: Q.C(S), z, zo, s: r * 1.42 / 30, rot: i * 22.5, groups: g }); };
  for (const q of L.guards) { if (!on(q.x)) continue; const S = palAt(q.x), up = q.y > yAt(q.x), far = up ? (L.lid(q.x) ? E.hi(q.x) + 8 : q.y) : E.lo(q.x) - 8, sp = c.group(), hub = c.group(), r = q.r + 4; if (Math.abs(far - q.y) > 4) { rect(q.x - 4, Math.min(q.y, far), q.x + 4, Math.max(q.y, far), RED, "B3", 59); rect(q.x - 2, Math.min(q.y, far), q.x + 2, Math.max(q.y, far), S.ink, "B3", 60); }
    Q.put(211, q.x, q.y, { groups: [hub], props: { 135: "1" } }); star(q.x, q.y, r + 2.8, RED, "B2", 70, [sp]); star(q.x, q.y, r, S.ink, "B2", 71, [sp]); poly([[q.x, q.y + 8], [q.x + 8, q.y], [q.x, q.y - 8], [q.x - 8, q.y]], RED, "B2", 72, [sp]);
    const x = Math.max(8, q.x - 560), e = Math.min(xEnd, q.x + 480); if (e > x) trg.push(K.rotate(x, sp, -540, +(c.tAt(e) - c.tAt(x)).toFixed(2), { centre: hub, ease: 0 })); }
  for (const q of L.thorns) { if (!on(q.x)) continue; const name = nameAt(q.x), S = PAL[name], d = q.dir, far = q.wall + d * 12, y0 = q.y; rect(q.x - 9.4, Math.min(y0, far), q.x + 9.4, Math.max(y0, far), RED, "B2", 33); rect(q.x - 7, Math.min(y0, far), q.x + 7, Math.max(y0, far), S.ink, "B2", 35);
    for (let v = 16, i = 0; v < Math.abs(q.wall - y0) - 4; v += 24, i++) for (const s of [-1, 1]) shape([[q.x + s * 7, y0 + d * v - 8], [q.x + s * 7, y0 + d * v + 8], [q.x + s * 21, y0 + d * (v - 4)]].slice(0, 3), name, { zo: 30 }); shape([[q.x - 11, y0 + d * 4], [q.x + 11, y0 + d * 4], [q.x, y0 - d * 20]], name, { zo: 35 }); }
  for (const q of P.piers || []) { if (!on(q.x)) continue; const name = nameAt(q.x + 60), S = PAL[name], lo = E.lo(q.x) - 4, y1 = Math.max(lo + 26, q.pad.y - 14), n = Math.max(1, Math.round((y1 - lo) / 26)); rect(q.x + 2, lo, q.x + 34, y1, S.ink, "B2", 40); for (let i = 0; i < n; i++) { const y = lo + (i + 0.5) * (y1 - lo) / n; shape([[q.x + 3, y - 10], [q.x + 3, y + 10], [q.x - 19, y]], name, { zo: 36 }); } }

  // ---- ORBS, PADS: the things to click are the brightest there is
  const OC = { yellow: "#ffd21f", blue: "#28b4ff", pink: "#ff6fd0", dash: "#35e060" };
  for (const o of P.orbs) { if (!on(o.x)) continue; const ink = BLACK, t = c.xAt(P.beatT(o.b));
    if (o.kind === "dash") { const G = "#2fe05a"; for (const [r, col, zo] of [[57, ink, 720], [50, G, 721], [40, ink, 722], [34, "#0f8a3c", 723]]) disk(o.x, o.y, r, r, col, "B1", zo); const ar = (k, col, zo) => poly([[-13, 5], [0, 5], [0, 12], [15, 0], [0, -12], [0, -5], [-13, -5]].map(p => [o.x + 1 + p[0] * k, o.y + p[1] * k]), col, "B1", zo); ar(1.28, ink, 726); ar(1, "#ffffff", 727); }
    else for (const [r, k, zo] of [[48, ink, 720], [42, "#ffffff", 721], [34, ink, 722], [28, OC[o.kind], 723]]) disk(o.x, o.y, r, r, k, "B1", zo);
    const r = c.hideAtStart(c.group()); for (let i = 0; i < 12; i++) { const a = i / 12 * 2 * Math.PI, b = (i + 1.1) / 12 * 2 * Math.PI, R = o.kind === "dash" ? 30 : 26; bar(o.x + R * Math.cos(a), o.y + R * Math.sin(a), o.x + R * Math.cos(b), o.y + R * Math.sin(b), 4, "#ffffff", "B1", 730, [r]); } al(t, r, 1, 0.02); trg.push(FX.T.scale(t, r, 2.1, 2.1, 0.3, { ease: 3 })); al(t + 25, r, 0, 0.2); }
  for (const k of P.kicks) { if (!on(k.x)) continue; const d = k.dir || 1, big = k.kind === "bigpad", col = big ? "#ff4a3d" : "#ffd21f", p = (pts, col, zo) => { const q = pts.map(v => [k.x + v[0], k.y + d * v[1]]); poly(d < 0 ? q.reverse() : q, col, "B1", zo); }; p([[-29, 0], [29, 0], [20, 17], [-20, 17]], BLACK, 710); p([[-24, 2.5], [24, 2.5], [17.5, 14], [-17.5, 14]], col, 711); p([[-11, 3.5], [0, 10.6], [11, 3.5], [5.4, 3.5], [0, 6.6], [-5.4, 3.5]], "#ffffff", 714);
    const l = c.hideAtStart(c.group()); for (const s of [-1, 0, 1]) bar(k.x + s * 11, k.y + d * 18, k.x + s * 16, k.y + d * (s ? 40 : 52), 4, "#fff3b0", "B1", 714, [l]); al(k.x - 14, l, 1, 0.03); al(k.x + 10, l, 0, 0.3); }

  // ---- THE GATES: a pane from floor to roof in the colour of what he becomes, with its sign, that lights up as he goes through
  for (const a of P.gates) { if (!on(a.x) || a.kind === "big" && P.gates.some(q => q !== a && Math.abs(q.b - a.b) < 1)) continue; const fl = !a.speed && (flying(a.kind) || flying(a.mode)), under = d => P.pads.filter(p => p.dir === d && a.x > p.x0 - 20 && a.x < p.x1 + 8 && d * (a.y - p.y) > 8 && d * (a.y - p.y) < (d > 0 ? 150 : 215)).sort((p, q) => d * (q.y - p.y))[0], f0 = under(1), c0 = under(-1), lo = E.lo(a.x), hi = E.hi(a.x);
    const y0 = f0 ? f0.y + 1 : fl ? lo : Math.max(lo + 6, c0 ? c0.y - 118 : a.y - 16), y1 = c0 ? c0.y - 1 : fl ? hi : Math.min(hi - 6, a.y + 100), kind = a.speed || a.kind, key = typeof kind === "number" ? kind + "x" : kind, col = COL[key] || COL[a.kind] || "#ffffff", tint = mix(col, "#ffffff", 0.45), lit = c.hideAtStart(c.group()), w = a.speed ? 17 : 23;
    rect(a.x - w - 2.5, y0, a.x + w + 2.5, y1, BLACK, "B1", 740); rect(a.x - w, y0, a.x + w, y1, mix(col, BLACK, 0.5), "B1", 741); for (const s of [-1, 1]) rect(a.x + s * w - (s > 0 ? 5 : 0), y0, a.x + s * w + (s > 0 ? 0 : 5), y1, tint, "B1", 742); const ym = Math.max(y0 + 22, Math.min(y1 - 22, a.y)); sign(Q, COL[key] ? key : a.kind, a.x, ym, "#ffffff", undefined, 746);
    for (let v = 42; v < 420; v += 30) for (const s of [-1, 1]) { const y = ym + s * v; if (y < y0 + 14 || y > y1 - 14) continue; bar(a.x - 6, y + 7, a.x + 5, y, 4, tint, "B1", 744); bar(a.x + 5, y, a.x - 6, y - 7, 4, tint, "B1", 744); }
    Q.put(211, a.x, (y0 + y1) / 2, { ch: Q.C("#ffffff"), z: "B1", zo: 750, sx: 2 * w / 30, sy: (y1 - y0) / 30, groups: [lit], props: { ...WHOLE } }); al(a.x - 20, lit, 0.85, 0); al(a.x - 6, lit, 0, 0.4); }

  // ---- THE SKY and the layers behind him
  const cam0 = camC(c.xAt(0.75)), HX = 640, HY = 285, ST = 18, sky = { g: c.group() }, own = [], LAY = [], skyAt = (S, v) => { const u = v * 4, i = Math.min(3, Math.floor(u)); return mix(S.sky[i], S.sky[i + 1], u - i); };
  for (let i = 0; i < ST; i++) { const ch = c.channel(hex(skyAt(PAL.prompt, (i + 0.5) / ST)), { own: true }), y = cam0 - HY + (i + 0.5) * 2 * HY / ST; own.push(ch); Q.put(211, OFF, y, { ch, z: "B5", zo: 1, sx: 1600, sy: (2 * HY / ST + 1) / 30, groups: [sky.g], props: { ...WHOLE } }); for (let j = 0; j < 9; j++) Q.put(211, OFF - HX + (j + 0.5) * 2 * HX / 9, y, { ch, z: "B5", zo: 1, sx: (2 * HX / 9 + 1) / 30, sy: (2 * HY / ST + 1) / 30, groups: [sky.g] }); }
  const tint = (b, pal, secs = 0) => own.forEach((ch, j) => trg.push(K.colour(xB(b) + 0.1 * j, ch, hex(skyAt(pal, (j + 0.5) / ST)), secs)));
  const HOLD = xB(ENDB - 4), ride = (a, e, g, m) => { if (e <= HOLD) return trg.push(K.lockX(a, g, +(c.tAt(e) - c.tAt(a)).toFixed(3), m)); if (a < HOLD - 4) trg.push(K.lockX(a, g, +(c.tAt(HOLD) - c.tAt(a)).toFixed(3), m)); const x = Math.max(a, HOLD); trg.push(FX.T.lockCamera(x, g, +(c.tAt(e) - c.tAt(x) + (e >= xEnd - 1 ? 25 : 0)).toFixed(3), { modX: m, y: false })); };
  // the camera aims anew at the times ts; a layer starts from where the camera was at the last aim, or it stands a little off
  const CAM0 = 0.75, tEnd = c.tAt(xEnd), tv = P.gates.filter(g => g.speed).map(g => { let t = P.beatT(g.b) - 0.2; const v = a => (c.xAt(a + 0.02) - c.xAt(a)) / 0.02, v0 = v(t); while (Math.abs(v(t) - v0) < 5 && t < P.beatT(g.b) + 0.6) t += 1 / TPS; return t + 0.018; }), ts = []; for (let t = CAM0; t < tEnd - 0.03;) { ts.push(t); const n = t + 0.4, s = tv.find(q => q > t + 0.02 && q < n + 0.1); t = s || n; } ts.push(tEnd); const base = x => { const t = c.tAt(x); let v = CAM0; for (const q of ts) if (q <= t + 1e-4) v = q; return camC(c.xAt(v)); };
  // a layer: goes with him at mx of his speed and my of the view's climb between two beats; L.at(b, sx, sy) = where to draw what shall stand at (sx, sy) of the view at beat b
  const layer = (mx, my, b0, b1, o = {}) => { const g = c.group(), xs = b0 <= 0 ? 0 : xB(b0 - 1), xe = b1 >= ENDB ? xEnd : xB(b1 + 1), Y0 = base(xs), sX = px => mx * (Math.max(xs, Math.min(xe, px)) - xs), L = { g, mx, my, xs, xe, b0, b1 }; L.at = (b, sx, sy) => { const px = Math.min(xEnd, xB(b)); return [px + OFF + sx - sX(px), camC(px) + sy - my * (camC(px) - Y0)]; };
    L.from = L.at(Math.max(0, b0), -HX, 0)[0]; L.to = L.at(b1, HX, 0)[0]; L.yOf = (u, sy) => { let a = xs, b = xe; for (let i = 0; i < 22; i++) { const m = (a + b) / 2; if (m + OFF - sX(m) < u) a = m; else b = m; } return camC(a) + sy - my * (camC(a) - Y0); };
    if (mx) ride(b0 <= 0 ? -6 : xs, xe, g, mx); if (b0 > 0 && !o.quiet) { al(-16, g, 0, 0); al(xB(b0), g, 1, o.secs || 0); } if (b1 < ENDB && !o.keep) al(xB(b1), g, 0, o.off || 0); LAY.push(L); return L; };
  const stage = (b0, b1, o) => { const L = layer(1, 1, b0, b1, o); L.origin = L.at(b0, 0, 0); return L; };
  ride(4, xEnd, CUR, 1);

  // ---- THE FILM BARS: Claude's line above, the time line below
  const F = layer(1, 1, 0, ENDB + 9), f0 = F.at(0, 0, 0), fx = v => f0[0] + v, fy = v => f0[1] + v, BX = 720; rect(fx(-BX), fy(TOP), fx(BX), fy(TOP + 300), BLACK, "T3", 1, F.g); rect(fx(-BX), fy(BOT - 300), fx(BX), fy(BOT), BLACK, "T3", 1, F.g);
  const shown = b => xB(Math.min(ENDB, b)), TY = TOP + 23.5, adv = 0.92;
  const say = ([b0, b1, who, str]) => { if (!vis(b0, b1)) return; const G = layer(1, 1, Math.max(0, b0), b1, { quiet: true, keep: true }), [X, Y] = G.at(Math.max(0, b0), 0, 0), fx = v => X + v, fy = v => Y + v, g = c.group(), T = [G.g, g], h = who === "human" ? 17 : 18.5, n = str.length, w = (n - 1) * adv * h + h * 4 / 6, xe = b1 > ENDB ? xEnd + 1 : shown(b1); if (b1 <= ENDB) al(xe, g, 0, 0.08);
    if (who === "human") { // a bubble from the right, blue
      const x1 = 352, x0 = x1 - w - 30, y = TY; al(-16, g, 0, 0); mv(-14, g, 60, 0, 0, 0); rect(fx(x0 + 6), fy(y - 17), fx(x1 - 6), fy(y + 17), BLUE, "T3", 20, T); rect(fx(x0), fy(y - 11), fx(x1), fy(y + 11), BLUE, "T3", 20, T); for (const [u, v] of [[x0 + 6, y - 11], [x0 + 6, y + 11], [x1 - 6, y - 11], [x1 - 6, y + 11]]) disk(fx(u), fy(v), 12, 12, BLUE, "T3", 20, T); poly([[fx(x1 - 24), fy(y - 16)], [fx(x1 - 6), fy(y - 26)], [fx(x1 - 7), fy(y - 12)]], BLUE, "T3", 20, T);
      words(str, fx((x0 + x1) / 2), fy(y), h, "#ffffff", "T3", 24, T); const x = shown(b0); al(x, g, 1, 0.05); mv(x, g, -60, 0, 0.16, 3); return; }
    const sx0 = -338, bad = who === "bad", cur = c.group(), BADC = ["#ff3bd0", "#39ff5a", "#ffe11f", "#37d7ff", "#ff5a2a"], step = 2, dt = Math.min(0.075, (P.beatT(Math.min(b1, ENDB)) - P.beatT(b0)) * 0.42 / (n / step)), t0 = P.beatT(b0), bx = sx0 + 14; al(-16, g, 0, 0); al(shown(b0), g, 1, 0);
    bar(fx(sx0 - 14), fy(TY + 8), fx(sx0 - 5), fy(TY), 4, ORANGE, "T3", 24, T); bar(fx(sx0 - 5), fy(TY), fx(sx0 - 14), fy(TY - 8), 4, ORANGE, "T3", 24, T);
    for (let i = 0, k = 0; i < n; i += step, k++) { const q = c.group(), s = str.slice(i, i + step), x = c.xAt(t0 + k * dt) + 1; if (s.trim()) { [...s].forEach((ch, j) => { if (ch !== " ") words(ch, fx(bx + (i + j) * adv * h + h / 3), fy(TY + (bad ? 5 * Math.sin((i + j) * 2.1) : 0)), bad ? h * (0.8 + 0.5 * hash(i + j)) : h, bad ? BADC[(i + j) % 5] : CREAM, "T3", 24, [...T, q], bad ? "stencil" : "clean", bad ? { rot: 24 * (hash(i + j, 3) - 0.5) } : {}); }); al(-16, q, 0, 0); al(x, q, 1, 0); } mv(x, cur, Math.min(step, n - i) * adv * h, 0, 0, 0); }
    rect(fx(bx - 1), fy(TY - 11), fx(bx + 8), fy(TY + 11), ORANGE, "T3", 25, [...T, cur]); for (let t = t0 + n / step * dt + 0.3, k = 0; t < P.beatT(Math.min(b1, ENDB)) - 0.1; t += 0.3, k++) al(c.xAt(t), cur, k % 2 ? 1 : 0, 0); };
  LINES.forEach(say);
  { // waiting for the human: only the cursor, blinking
    const g = c.group(); bar(fx(-352), fy(TY + 8), fx(-343), fy(TY), 4, ORANGE, "T3", 24, [F.g, g]); bar(fx(-343), fy(TY), fx(-352), fy(TY - 8), 4, ORANGE, "T3", 24, [F.g, g]); const q = c.group(); rect(fx(-325), fy(TY - 11), fx(-316), fy(TY + 11), ORANGE, "T3", 25, [F.g, g, q]); for (let b = 1; b < 10; b++) al(xB(b / 2), q, b % 2 ? 0 : 1, 0); al(xB(5.1), g, 0, 0); }
  // the time line: ten chapters, filling up
  const X0 = -190, X1 = 352, ly = BOT - 13, tx = b => X0 + (X1 - X0) * b / PARTS[PARTS.length - 1][2], N = 78; PARTS.forEach(([name, a, b], i) => { rect(fx(tx(a) + 1.5), fy(ly - 2.2), fx(tx(b) - 1.5), fy(ly + 2.2), "#4a464c", "T3", 10, F.g); const g = c.group(), T = `${i + 1} ${TITLES[i]}`, h = 10.5; words(T, fx(-352 + ((T.length - 1) * 0.92 * h + h * 0.67) / 2), fy(ly), h, "#c9c2c9", "T3", 12, [F.g, g]); if (i) { al(-16, g, 0, 0); al(xB(a), g, 1, 0.1); } if (b < 313) al(xB(b) - 2, g, 0, 0); void name;
    const m = Math.round((b - a) / 4); for (let k = 0; k < m; k++) { const u = a + k * (b - a) / m, v = a + (k + 1) * (b - a) / m, q = c.group(); rect(fx(tx(u) + (k ? 0 : 1.5)), fy(ly - 2.2), fx(tx(v) - (k === m - 1 ? 1.5 : 0)), fy(ly + 2.2), ORANGE, "T3", 11, [F.g, q]); al(-16, q, 0, 0); al(xB(Math.min(ENDB, v)), q, 1, 0); } }); void N;
  { const g = c.group(); disk(fx(X0), fy(ly), 11, 11, ORANGE, "T3", 13, [F.g, g]); let was = 0; for (let b = 0; b < 312; b += 8) { const e = Math.min(ENDB, b + 8), x = b ? xB(b) : 3; mv(x, g, tx(e) - tx(was), 0, +(P.beatT(e) - Math.max(0, P.beatT(b) * (b ? 1 : 0))).toFixed(3), 0); was = e; } }

  const A = { Q, c, trg, K, FX, out, P, E, L, xB, bAt, xEnd, camC, yAt, layer, stage, vis, on, al, mv, sec, tint, PAL, HX, HY, TOP, BOT, OFF, mix, hash, rng, words, shape, PERIOD, T0, ENDB, WHOLE, ORANGE, BLUE, RED, BLACK, CREAM };
  PLACES.paint(A);

  // ---- THE CHAPTER CHANGES: a sheet in the new colour sweeps through behind him, under it the picture changes
  PARTS.forEach(([name, b], i) => { if (!i || !vis(b - 2, b + 2)) return; const S = PAL[name], g = c.group(), x0 = xB(b), cy = camC(x0), LX = 660, HH = 330, pre = PAL[PARTS[i - 1][0]], cols = [mix(S.key, "#ffffff", 0.35), ORANGE, S.key], R = 10, edge = v => 70 * hash(Math.round((v + HH) / 66), i) * (name === "art" ? 2.2 : 1) + v * 0.22; void pre;
    const X = v => x0 + OFF + v; cols.forEach((col, k) => { const dx = k * 40, zz = 80 + k; for (let j = 0; j < R; j++) { const v0 = -HH + j * 2 * HH / R, v1 = v0 + 2 * HH / R; rect(X(-LX + edge(v0) + dx), cy + v0, X(-LX + dx + 240), cy + v1 + 0.5, col, "B4", zz, g); rect(X(LX + 190), cy + v0, X(LX + 250 + edge(v0) + (2 - k) * 40), cy + v1 + 0.5, col, "B4", zz, g); } }); rect(X(-LX + 290), cy - HH, X(LX + 200), cy + HH, cols[2], "B4", 82, g);
    const lead = 0.36, tail = 0.4, xs = sec(x0, -lead - 0.02), tr = 2 * LX + 300; al(-16, g, 0, 0); mv(-14, g, tr, 0, 0, 0); al(xs - 6, g, 1, 0); trg.push(K.lockX(xs, g, +(c.tAt(x0) - c.tAt(xs) + tail + 0.1).toFixed(3), 1)); mv(-13, g, -(x0 - xs), base(xs) - cy, 0, 0); mv(xs, g, -tr, 0, lead, 0); mv(x0 + 4, g, -(2 * LX + 560), 0, tail, 0); al(sec(x0, tail + 0.05), g, 0, 0); if (name !== "art") tint(b, S); trg.push(K.colour(x0, 1000, hex(skyAt(S, 0.5)), 0)); LAY.push({ g, my: 1, xs, xe: sec(x0, tail) }); });
  ride(-6, xEnd, sky.g, 1); LAY.push({ g: sky.g, my: 1, xs: -99, xe: 1e9 });

  // ---- the camera: a new aim every 0.4 s, one of them exactly where his speed changes

  const MACH = c.group(); al(-16, MACH, 0, 0); let py = cam0; for (let i = 0; i + 1 < ts.length; i++) { const t = ts[i], u = ts[i + 1], x = c.xAt(u), y = camC(x), ag = c.group(), d = +(u - t).toFixed(3); out.push(K.obj(211, Math.min(end.x - 7, x + OFF), y, { groups: [MACH, ag], props: { 135: "1" } })); trg.push(K.trig(1914, c.xAt(t), { 71: String(ag), 10: String(d), 30: "0", 85: "2" })); if (Math.abs(y - py) > 0.3) { for (const q of LAY) if (x > q.xs && c.xAt(t) < q.xe) mv(c.xAt(t), q.g, 0, (y - py) * q.my, d, 0); py = y; } }
  trg.push(FX.T.zoom(-12, Z, 0), FX.T.zoom(c.xAt(CAM0), Z, 0), FX.T.hideGameUI(-2), K.trig(1819, -11, {})); ZOOMS.slice(1).forEach(([b, z]) => trg.push(FX.T.zoomE(xB(b), z, 0.45, 2)));

  const cov = opt.only ? [] : require("../startfade.js").cover(out, P.path, { group: c.group(), until: 0.9, fade: 0.25, rgb: hex(PAL.prompt.sky[2]) });
  for (const o of L.objects) if (o.id !== 211) o.props["135"] = "1";
  // nothing may stand behind the end (GD ends a level at its furthest object): what has to be there is put back by a move at the start
  const all = [...out.filter(o => !o.dead), ...cov, ...trg, ...c.prelude()], late = c.group(), BACK = 1400, xStop = end.x - 6, DECO = new Set([211, 693, 1764, 1293]), kept = all.filter(q => { if (q.x <= xStop) return true; if (!DECO.has(q.id)) return false; q.x = +(q.x - BACK).toFixed(2); q.props["57"] = (q.props["57"] ? q.props["57"] + "." : "") + late; return true; }); kept.push(K.move(-13, late, BACK, 0, 0, 0));
  const ink = { rgb: hex("#17161b") }, header = c.header(K.channels(L.header, { 1000: { rgb: hex(PAL.prompt.sky[2]) }, 1001: ink, 1009: ink, 1002: ink }));
  console.log(`slop: ${kept.length} objects, ${trg.length} triggers, last group ${c.group()}`); return { objects: EDGE.still(L.objects.concat(kept)), header };
}
const PLACES = require("./places.js");
module.exports = { dress, PAL, ZOOMS, OFF };
