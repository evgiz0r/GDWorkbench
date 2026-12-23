#!/usr/bin/env node
// node tools/concepts/desktop.js [--vet] [--out levels/lab/x.gdlvl]    -> levels/lab/gdlm_desktop_lab.gdlvl + .planned.json
//
// Concept "Desktop chaos" (CONCEPTS.md): he is a file that got loose on somebody's computer, and the mouse pointer is after him. He runs over
// the windows; the pointer closes each one behind him. Every program turns him into what it handles: a line in the drawing program (wave), a
// bug in the scanner (spider), a paper plane in the mail (ship), a crumpled sheet on the way to the bin (ball). Dead pixels kill, nothing else.
"use strict";
if (require.main === module) require("../heavy.js").claim();
const { GD } = require("../io.js"), BP = require("../../lib/beatplan.js"), CK = require("../conceptkit.js"), GL = require("../glyphs.js"), { O, HIDE, saw } = BP;
const DROP = 24, SONG = CK.songAt("575768", 64 - DROP), BASE = "levels/lab/gdlm_desktop_lab.gdlvl", per = SONG.period, Y0 = 330, B = 30, row = r => Y0 + r * B;
const PAINT = 15.4, COPY = 24, BUG = 31, MAIL = 40, TRASH = 50, OFF = 59, END = 69;

function play() {
  const P = BP.plan({ GD, period: per, t0: SONG.t0, y: Y0 + 15, speed: "1x", mode: "cube", name: "desktop" }), G = (s, e, q = {}) => P.ground(s, e, { base: Y0, ...q });
  G([[4, "jump", { y: 1 }], [5.5, "jump", { y: 0 }], [7, "jump", { y: 1.5 }], [8.5, "jump", { y: 1.5, spikes: 1 }], [10, "jump", { y: 2.5 }], [11.25, "jump", { y: 3.5 }], [12.5, "jump", { y: 4.5 }], [13.75, "jump", { y: 5.5 }]], PAINT);
  P.gate("wave", PAINT, { slide: 16.5, tall: 5 }); P.wave([[16.5, "s"], [17.5, "u"], [18.25, "d"], [19, "u"], [20, "d"], [20.5, "u"], [21, "d"], [22, "u"], [23, "d"], [23.9, "s"]]); P.setOn(P.pads[P.pads.length - 1]);
  P.gate("cube", COPY, { tall: 5 }); P.upTo(P.tickOf(COPY) + 25); const y1 = Math.round((P.on().y - Y0) / B * 2) / 2;
  G([[25.5, "jump"], [26.2, "dash", { hold: 3, y: y1 }]], BUG); P.gate("spider", BUG);
  G([[32, "jump", { y: y1 + 5 }], [33, "jump", { y: y1 + 1 }], [34.5, "jump", { y: y1 + 5.5 }], [35.5, "jump", { y: y1 + 2 }], [36.5, "jump", { y: y1 + 6 }], [38, "jump", { y: y1 + 1 }]], MAIL);
  const m = row(y1 + 1); P.gate("ship", MAIL, { floor: 90, tall: 5 }); P.fly("ship", TRASH, { way: [[MAIL, m + 20], [41.5, m + 120], [43, m + 40], [45, m + 190], [46.6, m + 60], [47.5, m + 80], [TRASH - 0.4, m + 150]], tol: 34, amp: 170, gap: 0.5 });
  const y2 = Math.round((P.state().y - 40 - Y0) / B * 2) / 2; P.setOn(P.pad(P.state().x - 20, P.state().x + 330, row(y2), 1, { b: TRASH, look: "trash" })); P.gate("ball", TRASH, { tall: 5 });
  G([[51.5, "jump", { y: y2 + 4 }], [52.5, "jump", { y: y2 }], [54, "jump", { y: y2 + 5 }], [55.5, "jump", { y: y2 + 1 }], [56.5, "jump", { y: y2 + 5 }], [57.5, "jump", { y: y2 + 0.5 }]], OFF);
  P.gate("cube", OFF); G([[60.5, "jump", { y: y2 + 1.5 }], [62, "jump", { y: y2 + 2.5 }], [63.5, "jump", { y: y2 + 2.5 }]], END, { tail: 700 });
  P.upTo(P.tickOf(END)); return P;
}

// the way through: dead pixels under him everywhere and round the flown parts, the room of a fall outside what the run needs
function layout() {
  const P = play(), E = BP.edges(P, { slack: { foot: { reach: 150, lo: 150, hi: 215 } } }), last = P.path[P.path.length - 1], q = BP.solids(GD, P, E, { thorns: { r: 14 }, guards: { past: 1, r: 17 } });
  return { P, E, last, objects: q.objects, guards: q.guards, thorns: q.thorns, header: P.header, events: P.events, path: P.path };
}

// ---- the drawing: a computer's desktop seen up close. One colour says "kills": the hot edge of the dead pixels
const HOT = "#ff2e63", DEAD = "#1a0b22", FRAME = "#10131f", FACE = "#e8ecf4", SOFT = "#c3ccdd", GREY = "#8894ad", AMBER = "#ffb52e", GREEN = "#43e08a", BLUE = "#3d7bff";
function draw(L) {
  const { P, E } = L, k = CK.kit({ name: "GDLM Desktop lab", ...SONG, path: P.path, header: P.header, bg: "#141c36" }), { rect, bar, disk, poly, al, mv } = k, R = CK.rng(5), sec = b => SONG.t0 + b * per, xb = b => k.xAt(sec(b)), N = P.path.length;
  const tx = x => { let a = 0, b = N - 1; while (a < b) { const m = (a + b) >> 1; if (P.path[m].x < x) a = m + 1; else b = m; } return a / 240; }, word = (x, y, str, h, col, z, zo, g, style = "clean") => { for (const o of GL.text(x, y, str, { h, style, ch: k.C(col), layer: z, z: zo, g, wrap: 60 })) k.put(o); };
  const Z = { B5: -5, B4: -3, B3: -1, B2: 1, B1: 3, T1: 5, T2: 7, T3: 9 }, say = (x, y, str, h, col, z, zo, g, st) => word(x, y, str, h, col, Z[z], zo, g, st), x1 = L.last.x, FAR0 = -500, FAR1 = x1 + 600;
  const wide = (tab => x => { let v = 0; for (let n = -8; n <= 8; n++) v += tab(x + n * 60); return v / 17; })(x => k.posAt(tx(x)).y);   // the height of the run, smoothed

  // the wallpaper: courses of sky and three soft hills, another time of day for each program
  const SKY = ["#1d3f7a", "#2a5391", "#3a69a8", "#4f82bd", "#6b9dce"], YB = Y0 - 420; SKY.forEach((c, i) => { for (let y = YB + (4 - i) * 260, n = 0; n < 2; n++) rect(FAR0, y + n * 130, FAR1, y + n * 130 + 131, n ? CK.mix(c, SKY[Math.max(0, i - 1)], 0.5) : c, "B5", -20, null, { own: "s" + i + n }); });
  const hill = (base, amp, w, col, zo, s, own) => k.band(() => YB, x => Y0 + base + amp * (Math.sin(x / w + s) * 0.6 + Math.sin(x / w * 2.3 + s * 2) * 0.4), FAR0, FAR1, 70, col, "B5", zo, null, { own }); hill(190, 70, 420, "#2c5f93", -14, 1, "h1"); hill(80, 60, 330, "#275584", -13, 3, "h2"); hill(-30, 50, 260, "#214a74", -12, 5, "h3");
  const TONES = [[COPY, ["#35204f", "#45295f", "#5a3470", "#743f7f", "#92508b"], ["#4a2b68", "#40255c", "#362050"]], [BUG, ["#07201f", "#0a2a28", "#0d3431", "#113f3a", "#164c45"], ["#0e3532", "#0c2d2b", "#0a2625"]], [MAIL, ["#1f4a86", "#2c5f9d", "#3e78b4", "#5792c8", "#79aeda"], ["#3a72a8", "#336698", "#2c5a88"]], [TRASH, ["#4a2c4c", "#6b3a55", "#8f4c5a", "#b3645c", "#d0825f"], ["#6d3d56", "#5d3450", "#4d2b48"]]];
  for (const [b, sky, hills] of TONES) { sky.forEach((c, i) => { k.tint(sec(b) - 0.1, SKY[i], "s" + i + "0", c, 0.5); k.tint(sec(b) - 0.1, CK.mix(SKY[i], SKY[Math.max(0, i - 1)], 0.5), "s" + i + "1", CK.mix(c, sky[Math.max(0, i - 1)], 0.5), 0.5); }); ["#2c5f93", "#275584", "#214a74"].forEach((c, i) => k.tint(sec(b) - 0.1, c, "h" + (i + 1), hills[i], 0.5)); }
  // files on the wallpaper: small, pale, in columns
  for (let x = -60, n = 0; x < x1 + 300; x += 150, n++) for (const dy of [-60, 130]) { const y = wide(x) + dy + 40; if (x > xb(PAINT) - 60 && x < xb(COPY) + 40 || x > xb(MAIL) - 60 && x < xb(TRASH) + 40) continue; const c = "#ffffff", o = { opacity: 0.16 };
    if ((n + (dy > 0)) % 3) { rect(x - 20, y - 16, x + 20, y + 11, c, "B5", 0, null, o); rect(x - 20, y + 11, x - 2, y + 17, c, "B5", 0, null, o); } else rect(x - 15, y - 18, x + 15, y + 18, c, "B5", 0, null, o); rect(x - 24, y - 31, x + 24, y - 26, c, "B5", 0, null, o); }

  // ---- dead pixels: a ragged edge of hot squares over black, a few still flickering
  const PX = 14, SPOT = ["#ff2e63", "#7a1d4d", "#3b1240", "#31e0ff", "#5b2a86"], flick = [0, 1, 2].map(i => { const g = k.group(); for (let t = 0.4 + i * 0.17; t < N / 240; t += 0.53) { al(t, g, 0.25, 0.04); al(t + 0.2, g, 1, 0.04); } return g; });
  const inApp = x => x > xb(PAINT) + 60 && x < xb(COPY) - 30 ? "paint" : x > xb(MAIL) + 40 && x < xb(TRASH) - 40 ? "mail" : null;
  for (const dir of [-1, 1]) for (let x = Math.floor(-300 / PX) * PX; x < x1 + 500; x += PX) { const X = Math.max(210, Math.min(L.last.x - 70, x + PX / 2)), f = dir < 0 ? Math.min(E.lo(X), E.lo(X + 6), E.lo(X - 6)) : Math.max(E.hi(X), E.hi(X + 6), E.hi(X - 6)), y = (dir < 0 ? Math.floor(f / PX + 0.4) : Math.ceil(f / PX - 0.4)) * PX, app = inApp(x);
    if (app) continue; const box = (a, b, col, z, g) => rect(x, Math.min(y + dir * a, y + dir * b), x + PX, Math.max(y + dir * a, y + dir * b), col, "B1", z, g); const r = R() < 0.3 ? PX : 0; box(-r * 0, 330, DEAD, 0); box(0, PX * (R() < 0.35 ? 2 : 1), HOT, 2);
    if (R() < 0.6) { const d = 2 + Math.floor(R() * R() * 9); box(d * PX, (d + 1) * PX, SPOT[Math.floor(R() * SPOT.length)], 1, R() < 0.35 ? flick[Math.floor(R() * 3)] : null); } }
  const lump = (x, y, r) => { for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) if (i && j ? R() < 0.45 : true) rect(x + (i - 0.5) * r * 0.72, y + (j - 0.5) * r * 0.72, x + (i + 0.5) * r * 0.72 + 0.4, y + (j + 0.5) * r * 0.72 + 0.4, i || j ? HOT : DEAD, "B1", 6); };
  for (const q of L.guards) lump(q.x, q.y, 17);

  // ---- windows
  const closes = [], leave = p => { let t = tx(p.x1 + 6); for (let i = Math.round(tx(p.x0) * 240); i < N && P.path[i].x < p.x1 + 6; i++) if (Math.abs(P.path[i].y - p.y - p.dir * 15) < 8) t = i / 240; return t; };   // the last moment he stands on it
  const win = (x0, xe, y0, y1, o = {}) => { const g = o.g, z = o.z || "B2", d = o.zo || 0, bodyc = o.face || FACE, t = o.bar || BLUE; rect(x0 - 3, y0 - 3, xe + 3, y1, FRAME, z, d, g); rect(x0, y0, xe, y1 - 3, bodyc, z, d + 1, g); rect(x0, y1 - 24, xe, y1 - 3, t, z, d + 2, g); rect(x0, y1 - 6.5, xe, y1 - 3, CK.mix(t, "#ffffff", 0.45), z, d + 3, g);
    if (xe - x0 > 70) { rect(xe - 21, y1 - 21, xe - 7, y1 - 8.5, "#ffffff", z, d + 3, g); for (const s of [-1, 1]) bar(xe - 18, y1 - 14.75 - s * 4, xe - 10, y1 - 14.75 + s * 4, 2.2, FRAME, z, d + 4, g); if (o.title && xe - x0 > o.title.length * 13 + 40) say(x0 + 10 + o.title.length * 5.6, y1 - 15.4, o.title, 11, "#ffffff", z, d + 4, g); } };
  const lines = (x0, xe, y, n, col, z, d, g) => { for (let i = 0; i < n; i++) rect(x0, y - i * 13 - 5, x0 + (xe - x0) * (0.55 + 0.45 * R()), y - i * 13, col, z, d, g); };
  const open = (t, y = -34) => { const g = k.group(); if (t > 0.35) { al(0, g, 0, 0); mv(0, g, 0, y, 0); al(t, g, 1, 0.07); mv(t, g, 0, -y, 0.16, 6); } return g; };
  const kinds = { photo(x0, xe, y, g, d) { const w = xe - x0; rect(x0 + 9, y - 96, xe - 9, y - 32, "#9fd4ff", "B2", d, g); disk(xe - 9 - w * 0.2, y - 48, 15, 15, "#ffe27a", "B2", d + 1, g); k.tri(x0 + 9, x0 + 9 + (w - 18) * 0.62, y - 96, 36, "#3f8f79", "B2", d + 1, g); k.tri(x0 + 9 + (w - 18) * 0.35, xe - 9, y - 96, 25, "#5fb394", "B2", d + 2, g); },
    chat(x0, xe, y, g, d) { const w = xe - x0; rect(x0 + 9, y - 52, x0 + w * 0.62, y - 33, SOFT, "B2", d, g); rect(x0 + w * 0.38, y - 78, xe - 9, y - 58, BLUE, "B2", d, g); rect(x0 + 9, y - 103, x0 + w * 0.52, y - 84, SOFT, "B2", d, g); },
    music(x0, xe, y, g, d) { const n = Math.floor((xe - x0 - 18) / 14); for (let i = 0; i < n; i++) { const h = 14 + 44 * Math.abs(Math.sin(i * 1.3) * Math.cos(i * 0.6)), u = k.group(); rect(x0 + 10 + i * 14, y - 104, x0 + 20 + i * 14, y - 104 + h, i % 3 ? "#8f6bff" : "#ff7ac6", "B2", d, [g, u]); } },
    text(x0, xe, y, g, d) { lines(x0 + 10, xe - 10, y - 34, 6, SOFT, "B2", d, g); } };
  const A = ["text", "photo", "chat", "music", "text"], T = ["NOTES", "PHOTOS", "CHAT", "MUSIC", "LIST"], BAR = [BLUE, "#0fa3a3", "#7b5cff", "#e0559b", "#2f8f5b"];
  P.pads.forEach((q, n) => { const cut = q.slide && q.b > PAINT + 1; if (q.slide && !cut) return; const p = cut ? { ...q, x0: xb(COPY) + 12 } : q, b = p.b ?? 0, t = tx(p.x0) - 1.25, x0 = p.x0 - 2, xe = Math.min(p.x1 + 2, x1 + 500), y = p.y, last = n === P.pads.length - 1, g = open(b < 0.1 ? 0 : t, p.dir > 0 ? -34 : 34), H = 260;
    if (b >= BUG && b < MAIL) { // the scanner: black panes with green print, over and under him
      const lo = p.dir > 0 ? y - H : y, hi = p.dir > 0 ? y : y + H; rect(x0 - 3, lo - (p.dir < 0 ? 0 : 3), xe + 3, hi + (p.dir < 0 ? 3 : 0), "#d6ffe8", "B2", 0, g); rect(x0, lo + 3, xe, hi - 3, "#0b1a17", "B2", 1, g); for (let i = 0; i < 9; i++) { const yy = p.dir > 0 ? y - 20 - i * 14 : y + 14 + i * 14; for (let x = x0 + 10; x < xe - 20;) { const w = 8 + R() * 30, e = Math.min(xe - 10, x + w); if (R() < 0.75) rect(x, yy, e, yy + 5, i % 4 === 1 ? "#2f8f66" : "#1d5a45", "B2", 2, g); x = e + 7; } }
    } else if (b >= 10 && b < PAINT) { for (let i = 4; i > 0; i--) win(x0 - i * 9, xe - i * 9, y - H - i * 9, y - i * 9 + 0, { g, zo: (4 - i) * 6 - 40, bar: "#b9791b", face: "#cfc9ba" });
      win(x0, xe, y - H, y, { g, bar: AMBER, title: "ERROR" }); const c = (x0 + xe) / 2, w = Math.min(46, (xe - x0) * 0.5); k.tri(c - w / 2, c + w / 2, y - 78, w * 0.9, AMBER, "B2", 6, g); rect(c - 2.6, y - 66, c + 2.6, y - 50, FRAME, "B2", 8, g); rect(c - 2.6, y - 74, c + 2.6, y - 69, FRAME, "B2", 8, g); rect(c - 25, y - 108, c + 25, y - 88, GREY, "B2", 6, g); say(c, y - 98, "OK", 11, "#ffffff", "B2", 8, g);
    } else if (last) { win(x0, xe, y - H, y, { g, bar: "#33405f", title: "POWER" }); }
    else { const i = b >= TRASH ? 4 : n % 4, tr = b >= TRASH; win(x0, xe, p.dir > 0 ? y - H : y, p.dir > 0 ? y : y + H, { g, bar: tr ? "#b5573f" : BAR[i], title: tr ? "TRASH" : T[i], face: tr ? "#f3e7da" : FACE }); if (tr) { for (let m = 0; m < 5; m++) { const px = x0 + 22 + (xe - x0 - 44) * ((m * 0.37) % 1), py = p.dir > 0 ? y - 46 - (m * 23) % 60 : y + 20 + ((m * 0.37) % 1) * 12 + (m % 2) * 9; paper(px, py, 20 + (m % 3) * 5, "B2", 6 + m * 3, g); } } else kinds[A[i]](x0, xe, y, g, 6); }
    if (!last && p.dir > 0 && !(b >= BUG && b < MAIL)) { const u = leave(p); closes.push([u + 0.22, xe - 14, y - 14, g]); } });
  function paper(x, y, s, z, d, g) { const pts = [[-0.5, -0.1], [-0.3, 0.42], [0.08, 0.5], [0.45, 0.3], [0.5, -0.15], [0.22, -0.48], [-0.25, -0.45]].map(q => [x + q[0] * s, y + q[1] * s]); poly(pts, "#ffffff", z, d, g); poly([pts[0], pts[1], [x, y]], "#d9d2c8", z, d + 1, g); poly([pts[4], pts[5], [x, y]], "#c9c0b4", z, d + 1, g); poly([pts[2], pts[3], [x, y]], "#e6dfd5", z, d + 1, g); }
  // spikes: the same dead pixels, standing on a window
  for (const p of P.spikes) { const s = p.small ? 0.55 : 1; for (let i = 0; i < 4; i++) { const w = (26 - i * 7) * s, h = 7 * s; rect(p.x - w / 2, p.y + i * h, p.x + w / 2, p.y + (i + 1) * h + 0.4, i === 1 ? "#ff7a9a" : HOT, "B1", 8); } }

  // ---- the drawing program: the walls are drawn just ahead of him by two pens
  const px0 = xb(PAINT) + 8, px1 = xb(COPY) + 10, ym = wide((px0 + px1) / 2), PAPER = "#ece8dc", pw = open(sec(PAINT) - 2.2); rect(px0 - 4, ym - 520, px1 + 4, ym + 520, FRAME, "B3", -4, pw); rect(px0, ym - 516, px1, ym + 516, PAPER, "B3", -3, pw);
  for (let x = px0 + 40; x < px1; x += 40) rect(x, ym - 516, x + 1.4, ym + 516, "#d8d2c1", "B3", -2, pw); for (let y = ym - 500; y < ym + 516; y += 40) rect(px0, y, px1, y + 1.4, "#d8d2c1", "B3", -2, pw);
  const PENS = {}; for (const dir of [-1, 1]) { const f = dir < 0 ? E.lo : E.hi, W = 34, g0 = k.group(); PENS[dir] = g0;
    for (let x = px0 + 6; x < px1 - 6; x += W) { const xe = Math.min(px1, x + W), a = f(x) + dir * 7, b = f(xe) + dir * 7, u = Math.max(0.4, tx((x + xe) / 2) - 0.95), g = k.hidden(); al(u, g, 1, 0.03); poly([[x, a], [xe, b], [xe, b + dir * 330], [x, a + dir * 330]], "#f7a9b8", "B1", -4, g); bar(x - 2, a, xe + 2, b, 14, HOT, "B1", 2, g); disk(xe, b, 14, 14, HOT, "B1", 2, g); for (let i = 1; i < 6; i++) bar(x, a + dir * (i * 34 - 6), xe, b + dir * (i * 34 + 12), 4, "#ee6f8b", "B1", -2, g); } }
  const pen = (g, dir) => { const L0 = [[0, 0], [10, 20], [20, 10]], q = v => [v[0], v[1] * -dir]; void L0; const s = -dir, P2 = (u, v) => [u * 0.72 - v * 0.72, s * -(u * 0.72 + v * 0.72) * -1]; const sh = (u0, u1, w, c, d) => poly([P2(u0, -w), P2(u1, -w), P2(u1, w), P2(u0, w)], c, "B1", d, g); poly([P2(0, 0), P2(17, -8), P2(17, 8)], "#f2d3a2", "B1", 21, g); poly([P2(0, 0), P2(7, -3.3), P2(7, 3.3)], FRAME, "B1", 22, g); sh(-0.01 + 17, 74, 10, FRAME, 20); sh(17, 72, 8, AMBER, 21); sh(17, 72, 2.6, "#ffd98a", 22); sh(72, 84, 8, "#ff8fa3", 21); void q; };
  for (const dir of [-1, 1]) { const g = PENS[dir], f = dir < 0 ? E.lo : E.hi; pen(g, dir); al(0, g, 0, 0); const t0 = Math.max(0.4, tx(px0 + 20) - 0.9), t1 = tx(px1 - 10) - 0.9; let c = [px0, f(px0) + dir * 7]; mv(0, g, c[0], c[1], 0); al(t0 - 0.1, g, 1, 0.1); for (let t = t0; t < t1; t += 0.12) { const x = Math.min(px1 - 8, k.xAt(t + 0.12 + 0.9)), n = [x, f(x) + dir * 7]; mv(t, g, n[0] - c[0], n[1] - c[1], 0.12, 0); c = n; } al(t1, g, 0, 0.15); }

  // ---- copying: he is the file, and the bar fills behind him
  const D0 = tx(k.xAt(sec(26.2))), D1 = sec(29.2), dy = k.posAt(sec(27.5)).y, bx0 = xb(26.2) - 20, bx1 = xb(29.2) + 30, cg = open(sec(25) - 1.1); rect(bx0 - 44, dy - 83, bx1 + 34, dy + 90, FRAME, "B3", 0, cg); rect(bx0 - 41, dy - 80, bx1 + 31, dy + 87, FACE, "B3", 1, cg); rect(bx0 - 41, dy + 63, bx1 + 31, dy + 87, BLUE, "B3", 2, cg); say(bx0 + 16, dy + 74.5, "COPYING", 12, "#ffffff", "B3", 4, cg);
  rect(bx0 - 3, dy - 25, bx1 + 3, dy + 25, FRAME, "B3", 3, cg); rect(bx0, dy - 22, bx1, dy + 22, "#aab4c8", "B3", 4, cg); for (let x = bx0 + 4; x < bx1 - 12; x += 17) { const g = k.hidden(); rect(x, dy - 18, x + 13, dy + 18, GREEN, "B3", 5, g); rect(x, dy + 8, x + 13, dy + 18, "#9bf5c2", "B3", 6, g); al(tx(x + 14), g, 1, 0.03); }
  [["20", 0.2], ["50", 0.48], ["80", 0.72], ["99", 0.93]].forEach(([w, u], i, a) => { const g = k.hidden(), x = bx0 + (bx1 - bx0) * u - 10; say(x, dy - 52, w, 22, "#33405f", "B3", 5, g); al(D0 + (D1 - D0) * (u - 0.1), g, 1, 0.05); if (i < a.length - 1) al(D0 + (D1 - D0) * (a[i + 1][1] - 0.1), g, 0, 0.08); });

  // ---- the mail: a bright pane, walls of unread letters
  const mx0 = xb(MAIL) + 6, mx1 = xb(TRASH) - 4, mm = wide((mx0 + mx1) / 2), mg = open(sec(MAIL) - 1.5); rect(mx0 - 4, mm - 520, mx1 + 4, mm + 520, FRAME, "B3", -4, mg); rect(mx0, mm - 516, mx1, mm + 516, "#cfe0f2", "B3", -3, mg); for (let y = mm - 500, i = 0; y < mm + 510; y += 46, i++) { rect(mx0, y, mx1, y + 1.6, "#b7cce3", "B3", -2, mg); }
  const letter = (x, y, w, h, c, d, g) => { rect(x - w / 2 - 2, y - h / 2 - 2, x + w / 2 + 2, y + h / 2 + 2, FRAME, "B1", d, g); rect(x - w / 2, y - h / 2, x + w / 2, y + h / 2, c, "B1", d + 1, g); bar(x - w / 2 + 2, y + h / 2 - 2, x, y - 2, 2.4, "#8b7f92", "B1", d + 2, g); bar(x + w / 2 - 2, y + h / 2 - 2, x, y - 2, 2.4, "#8b7f92", "B1", d + 2, g); };
  for (const dir of [-1, 1]) { const f = dir < 0 ? E.lo : E.hi; for (let x = mx0 + 4; x < mx1 - 4; x += 30) { const xe = Math.min(mx1, x + 30); poly([[x, f(x) + dir * 6], [xe, f(xe) + dir * 6], [xe, f(xe) + dir * 330], [x, f(x) + dir * 330]], "#5a2540", "B1", -4); bar(x - 1, f(x) + dir * 4, xe + 1, f(xe) + dir * 4, 8, HOT, "B1", 12); } for (let r = 3; r >= 0; r--) for (let x = mx0 + 34 + (r % 2) * 30, i = 0; x < mx1 - 30; x += 60, i++) letter(x, f(x) + dir * (30 + r * 40), 56, 37, ["#f2c7cf", "#e9b4c0", "#f7dbd9"][(i + r) % 3], (3 - r) * 3 - 3); }
  // hazards that stand off the walls: dead pixels on a stalk
  for (const q of L.thorns) { const y0 = q.wall, y1 = q.y; rect(q.x - 5, Math.min(y0, y1), q.x + 5, Math.max(y0, y1), HOT, "B1", 5); lump(q.x, q.y, q.r + 1); }

  // ---- each gate: a pane of light with what he turns into on it
  const ICON = { wave(x, y, g) { bar(x - 16, y - 14, x, y + 12, 5, FRAME, "B2", 24, g); bar(x, y + 12, x + 16, y - 14, 5, FRAME, "B2", 24, g); }, spider(x, y, g) { disk(x, y, 20, 17, FRAME, "B2", 24, g); for (const s of [-1, 1]) for (const d of [-9, 0, 9]) bar(x, y + d * 0.3, x + s * 19, y + d * 1.5, 3, FRAME, "B2", 24, g); }, ship(x, y, g) { poly([[x - 19, y - 6], [x + 20, y + 13], [x - 5, y - 15]], FRAME, "B2", 24, g); poly([[x - 19, y - 2], [x + 20, y + 13], [x - 22, y + 11]], GREY, "B2", 25, g); }, ball(x, y, g) { paper(x, y, 34, "B2", 24, g); }, cube(x, y, g) { rect(x - 13, y - 13, x + 13, y + 13, FRAME, "B2", 24, g); rect(x - 8, y - 8, x + 8, y + 8, AMBER, "B2", 25, g); } };
  for (const q of P.gates) { if (!ICON[q.kind]) continue; const y = q.y, t = tx(q.x), g = k.group(), f = k.hidden(); rect(q.x - 10, y - 185, q.x + 10, y + 185, "#ffffff", "B2", 20, g, { opacity: 0.8 }); rect(q.x - 16, y - 185, q.x - 11, y + 185, AMBER, "B2", 21, g); rect(q.x + 11, y - 185, q.x + 16, y + 185, AMBER, "B2", 21, g); const iy = y + 78; rect(q.x - 31, iy - 29, q.x + 31, iy + 29, FRAME, "B2", 22, g); rect(q.x - 27, iy - 25, q.x + 27, iy + 25, "#ffffff", "B2", 23, g); ICON[q.kind](q.x, iy, g); al(t + 0.12, g, 0.25, 0.4); rect(q.x - 16, y - 185, q.x + 90, y + 185, "#ffffff", "B2", 26, f); al(t, f, 0.45, 0.03); al(t + 0.05, f, 0, 0.35); }

  // ---- the pointer: always a moment behind, closing what he has just left
  const PT = k.group(), arrow = [[0, 0], [0, -46], [11, -36], [18.5, -53], [26, -49.5], [18.5, -33], [33, -32]]; poly(arrow.map(([x, y]) => [x * 1.12 - 2, y * 1.1 + 3.5]), FRAME, "T1", 30, PT); poly(arrow, "#ffffff", "T1", 31, PT);
  const keys = [], ring = (t, x, y) => { const g = k.hidden(); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283 + 0.3; bar(x + 13 * Math.cos(a), y + 13 * Math.sin(a), x + 23 * Math.cos(a), y + 23 * Math.sin(a), 3.4, "#ffffff", "T1", 20, g); } al(t, g, 1, 0.02); al(t + 0.09, g, 0, 0.16); };
  const stop = sec(64.9), sx = xb(64.4) - 60, sy = L.last.y - 95; closes.sort((a, b) => a[0] - b[0]); const cl = closes.filter(c => c[0] < stop - 0.4 && c[0] > 1); for (const [t, x, y, g] of cl) { keys.push([t, x, y, 1]); ring(t, x, y); al(t + 0.03, g, 0, 0.16); mv(t + 0.03, g, 0, -46, 0.2, 2); } keys.push([stop, sx, sy, 1]); ring(stop, sx, sy);
  const all = [...keys]; for (let t = 0.9; t < stop - 0.3; t += 0.24) if (!keys.some(q => Math.abs(q[0] - t) < 0.24)) { const p = k.posAt(t); all.push([t, p.x - 150, p.y + 118 + 14 * Math.sin(t * 5)]); } all.sort((a, b) => a[0] - b[0]);
  let c = [xb(0) - 40, Y0 + 190, 0]; mv(0, PT, c[0], c[1], 0); for (const [t, x, y] of all) { const d = Math.min(0.3, t - c[2]); mv(t - d, PT, x - c[0], y - c[1], d, 0); c = [x, y, t]; }

  // ---- the end: it lunges, misses him, and hits the wrong button
  const bg = (() => { const g = k.group(); rect(sx - 78, sy - 27, sx + 78, sy + 27, FRAME, "B2", 12, g); rect(sx - 74, sy - 23, sx + 74, sy + 23, "#e2574c", "B2", 13, g); rect(sx - 74, sy + 12, sx + 74, sy + 23, "#f08a7f", "B2", 14, g); say(sx, sy - 3, "SHUT DOWN", 17, "#ffffff", "B2", 16, g); return g; })(); mv(stop, bg, 0, -4, 0.05); mv(stop + 0.08, bg, 0, 4, 0.08);
  const cx = xb(64.9) + 100, cy = L.last.y + 10, off = stop + 0.42; for (const s of [-1, 1]) { const g = k.home(off + 0.16, 0, s * 330, { dur: 0.16, ease: 2 }); rect(cx - 480, s > 0 ? cy + 1.5 : cy - 320, cx + 480, s > 0 ? cy + 320 : cy - 1.5, "#1b49b0", "T3", 10, g); }
  const LN = k.hidden(); rect(cx - 480, cy - 2, cx + 480, cy + 2, "#ffffff", "T3", 12, LN); al(off + 0.13, LN, 1, 0.02); al(off + 0.3, LN, 0, 0.18); const SH = k.hidden(); rect(cx - 480, cy - 4, cx + 480, cy + 4, "#1b49b0", "T3", 11, SH); al(off + 0.28, SH, 1, 0.02);
  const TX = k.hidden(); say(cx, cy + 18, "IT IS NOW SAFE", 21, "#ffffff", "T3", 20, TX); say(cx, cy - 18, "TO STOP RUNNING", 21, "#ffffff", "T3", 20, TX); al(off + 0.5, TX, 1, 0.08);
  const y = t => k.posAt(t).y, soft = t => { let v = 0; for (let n = -10; n <= 10; n++) v += y(t + n * 0.09); return v / 21; }, S = CK.smooth, w = t => S((t - sec(63.6)) / 0.8);
  k.camera(t => { const a = w(t); return { x: (k.xAt(t) + 115) * (1 - a) + cx * a, y: (soft(t) + 4) * (1 - a) + cy * a }; }, [[0, 0.86], [sec(PAINT) - 0.4, 0.8, 0.8, 1], [sec(COPY) - 0.2, 0.88, 0.7, 1], [sec(BUG) - 0.4, 0.8, 0.7, 1], [sec(MAIL) - 0.2, 0.78, 0.7, 1], [sec(TRASH), 0.82, 0.7, 1], [sec(63.6), 0.88, 0.8, 1]]);
  return k;
}

module.exports = { play, layout, draw, SONG };
if (require.main === module) {
  const L = layout(), r = GD.run(GD.makeWorld(L.objects, L.header), L.events), e = r.path[r.path.length - 1], b = t => (t / 240 - L.P.t0) / per; console.log(r.done ? "clears" : `DIES at beat ${b(r.path.length).toFixed(2)} x ${Math.round(e.x)} y ${Math.round(e.y)} ${r.why}`, L.objects.length, "objects", L.guards.length, "guards", L.thorns.length, "thorns");
  if (process.argv.includes("--vet")) { const v = BP.vet(GD, L.objects, L.header, L.events, { t0: L.P.t0, period: per }); console.log("skips", v.skips.join(" ") || "none", "| windows", v.wins.map(w => w.b + (w.up ? "u" : "") + ":" + w.ms).join(" "));
    const w = GD.playWorld(GD.makeWorld(L.objects, L.header)), taps = L.events.filter(q => q.type === "press"), far = []; for (const t of taps) { const n = GD.run(w, L.events.filter(q => q.tick < t.tick).concat({ tick: t.tick, type: "press" })).path.length, m = taps.filter(q => q.tick > t.tick && q.tick < n - 20).length; if (m > 1) far.push(b(t.tick).toFixed(1) + ":" + m); } console.log("held from press: gets past", far.join(" ")); }
  if (r.done) { const k = draw(L), i = process.argv.indexOf("--out"); for (const o of L.objects) if (String(o.id) === "1704") o.show = true; k.save(L.objects.filter(o => o.x <= L.last.x), L.events, i > 0 ? process.argv[i + 1] : BASE, { cover: true, tuck: true }); }
}
