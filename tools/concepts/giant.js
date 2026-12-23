#!/usr/bin/env node
// node tools/concepts/giant.js [--vet] [--out levels/lab/x.gdlvl]    -> levels/lab/gdlm_giant_lab.gdlvl + .planned.json
//
// Concept "The waking giant" (CONCEPTS.md): the hill he climbs is somebody. Up the knee and the folded arm of a stone giant who sleeps in a
// valley of embers; then the music comes in, the eyes open, and the rest of the climb is on a giant who is awake and looking for him: past
// the hand that grabs, over the shoulder, in at one ear, through the head, out at the other, and up into the crown until he nods off again.
// Every change of direction is a mirror turn on a new path one storey higher (lib/foldplan.js). Molten rock kills, and nothing else does.
"use strict";
if (require.main === module) require("../heavy.js").claim();
const { GD } = require("../io.js"), BP = require("../../lib/beatplan.js"), CK = require("../conceptkit.js"), { Fold } = require("../../lib/foldplan.js"), { O, HIDE, saw } = BP;
const WAKE = 32, SONG = CK.songAt("743197", 209 - WAKE), BASE = "levels/lab/gdlm_giant_lab.gdlvl", per = SONG.period, Y0 = 300, row = r => Y0 + r * 30;
const TURNS = [20.35, 29.85, 40.85, 50.3, 61.7, 71.85], END = 87.3;

function play() {
  const P = BP.plan({ GD, period: per, t0: SONG.t0, y: Y0 + 15, speed: "1x", mode: "cube", name: "giant" }), G = (s, e, q = {}) => P.ground(s, e, { base: Y0, ...q });
  // foot, shin, knee, lap; the elbow throws him up onto the folded arm; the belly breathes him up to the chest
  G([[4, "jump", { y: 1 }], [6, "jump", { y: 2 }], [7.5, "jump", { y: 1 }], [9, "jump", { y: 2 }], [10.5, "pad", { y: 5 }], [13, "jump", { y: 6 }], [14.5, "jump", { y: 7 }], [16, "jump", { y: 7, spikes: 1 }], [18, "jump", { y: 7 }], [20, "bigpad", { y: 12 }],
    [23, "jump", { y: 12 }], [24.5, "jump", { y: 12 }], [26, "jump", { y: 12, spikes: 1 }], [27.5, "jump", { y: 12 }], [29.5, "bigpad", { y: 17 }]], 32.6);
  P.gate("ball", 32.6);
  G([[33.5, "jump", { y: 21 }], [35, "jump", { y: 18 }], [36, "jump", { y: 21 }], [37.5, "jump", { y: 18 }]], 39); P.gate("cube", 39);
  G([[40.5, "bigpad", { y: 23 }], [43.5, "jump", { y: 23 }], [45, "jump", { y: 23, spikes: 1 }], [46.5, "jump", { y: 23 }], [48, "jump", { y: 23 }], [50, "bigpad", { y: 29 }]], 53);
  P.gate("wave", 53.2, { slide: 54.2, tall: 5 }); P.wave([[54.2, "s"], [55.2, "u"], [56, "d"], [56.6, "u"], [57.4, "d"], [58.4, "u"], [59.2, "d"], [59.8, "s"]]); P.setOn(P.pads[P.pads.length - 1]);
  P.gate("cube", 60, { tall: 5 });
  G([[61.3, "bigpad", { y: 36 }]], 63.6); P.gate("spider", 63.7);
  G([[64.6, "jump", { y: 40 }], [65.6, "jump", { y: 36.5 }], [67, "jump", { y: 40 }], [68, "jump", { y: 36 }], [69, "jump", { y: 40 }], [69.8, "jump", { y: 36.5 }]], 70.6); P.gate("cube", 70.6);
  G([[71.5, "bigpad", { y: 42 }], [74.2, "jump", { y: 43 }], [76, "jump"], [76.6, "dash", { hold: 1.6, y: 43 }], [79.4, "jump", { y: 44 }], [81, "jump", { y: 44, spikes: 1 }], [82.6, "jump", { y: 45 }]], END, { tail: 500 });
  P.upTo(P.tickOf(END)); return P;
}

// every place the player can be: the plan, and each press or release up to 80 ms early or late, followed until two entries on
function reach(P) {
  const w = P.world(), E = P.events, out = P.path.map(p => [p.x, p.y, p.mode === "wave" ? 5 : 15]);
  E.forEach((e, i) => { const tap = e.type === "press" && E[i + 1] && E[i + 1].tick - e.tick <= 14; if (e.type === "release" && i && e.tick - E[i - 1].tick <= 14) return;
    for (const d of [-20, -10, 10, 20]) { const ev = E.map((a, k) => k === i || tap && k === i + 1 ? { ...a, tick: a.tick + d } : a); if (ev.some((a, k) => k && a.tick <= ev[k - 1].tick)) continue; const n = E[i + (tap ? 2 : 1)], till = Math.min(P.path.length, n ? n.tick + 24 : 1e9), q = GD.startState(w); let j = 0, h = false, py = 0; q.used = [];
      while (q.tick < till && !q.dead) { let pr = false; while (j < ev.length && ev[j].tick === q.tick) { h = ev[j].type === "press"; pr = h; j++; } py = q.y; GD.step(w, q, { press: pr, held: h }); if (q.tick < e.tick - 21 || q.dead) continue; const r = q.mode === "wave" ? 5 : 15; out.push([q.x, q.y, r]); if (Math.abs(q.y - py) > 40) for (let y = Math.min(q.y, py); y < Math.max(q.y, py); y += 24) out.push([q.x, y, r]); } } });
  return out;
}

const SEAM = 34, R = 13;   // the molten seam lies this far under a surface (over it where he runs upside down)
function layout() {
  const P = play(), F = new Fold(P, TURNS), way = reach(P).map(([x, y, r]) => [F.x(x), y, r]), cell = new Map(); for (const p of way) { const k = Math.floor(p[0] / 60) + "," + Math.floor(p[1] / 60); (cell.get(k) || cell.set(k, []).get(k)).push(p); }
  const free = (x, y, r) => { const a = Math.floor(x / 60), b = Math.floor(y / 60); for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (const p of cell.get((a + i) + "," + (b + j)) || []) if (Math.hypot(p[0] - x, p[1] - y) < r + p[2] + 9) return false; return true; };
  // the seams: along each part of the run, one under the floors, one over the ceilings; in the head the walls of the way through
  const seams = [], put = (k, dir, pts) => { let run = []; const flush = () => { if (run.length > 2) seams.push({ k, dir, pts: run }); run = []; }; for (const [x, y] of pts) { const X = F.x(x, k); if (free(X, y, R)) run.push([X, y]); else flush(); } flush(); };
  const ends = [P.path[0].x - 60, ...F.at, P.path[P.path.length - 1].x + 40], wave = P.gates.filter(g => g.kind === "wave" || g.kind === "cube" && g.b === 60).map(g => g.x);
  for (let k = 0; k < ends.length - 1; k++) for (const dir of [1, -1]) { const pads = P.pads.filter(p => p.dir === dir && p.x1 > ends[k] && p.x0 < ends[k + 1]).sort((a, b) => a.x0 - b.x0); if (!pads.length) continue; const pts = [], a = Math.max(ends[k], dir < 0 ? pads[0].x0 - 40 : -1e9), b = Math.min(ends[k + 1], dir < 0 ? pads[pads.length - 1].x1 + 60 : 1e9);
    const at = x => { let best = null, d = 1e9; for (const p of pads) { const q = x < p.x0 ? p.x0 - x : x > p.x1 ? x - p.x1 : 0; if (q < d) { d = q; best = p; } } return best.y - dir * SEAM; };
    for (let x = a; x <= b; x += 12) { if (k === 4 && x > wave[0] + 20 && x < wave[1] - 40) { put(k, dir, pts.splice(0)); continue; } let y = 0; for (let i = -3; i <= 3; i++) y += at(x + i * 9) / 7; pts.push([x, y]); } put(k, dir, pts); }
  const E = BP.edges(P); for (const dir of [1, -1]) { const pts = []; for (let x = wave[0] - (dir < 0 ? 40 : -30); x < wave[1] - (dir > 0 ? 110 : -20); x += 12) pts.push([x, (dir > 0 ? E.lo(x) : E.hi(x)) - dir * R]); put(4, dir, pts); }
  const saws = seams.flatMap(s => { const out = []; let px = -1e9, py = 0; for (const [x, y] of s.pts) if (Math.hypot(x - px, y - py) > 15) { out.push(saw(x, y, R)); px = x; py = y; } return out; });
  let flat = P.objs.slice(); const last = P.path[P.path.length - 1], objects = F.objects(flat).concat(saws, O(1, F.x(last.x), 100, HIDE));
  return { P, F, E, seams, objects, path: F.path(), header: P.header, events: P.events, way };
}

// ---- the drawing (blocks x, rows y; one unit B = 30)
const ST = "#6d6a97", LT = "#8b88b6", DK = "#514e78", LINE = "#2b2848", MOSS = "#46c79c", MOSSL = "#b4ffd9", LAVA = "#ff5f2e", CORE = "#ffd976", CRUST = "#2f2b4d", ROCK = "#39345c", ROCKL = "#5b5588", MID = 81.5;
const lerp = tab => v => { if (v <= tab[0][0]) return tab[0][1]; for (let i = 1; i < tab.length; i++) if (v <= tab[i][0]) { const [a, b] = [tab[i - 1], tab[i]]; return a[1] + (b[1] - a[1]) * (v - a[0]) / (b[0] - a[0]); } return tab[tab.length - 1][1]; };
function draw(L) {
  const { P, F } = L, k = CK.kit({ name: "GDLM Giant lab", ...SONG, path: L.path, header: L.header, bg: "#1b1836", clock: true }), sec = b => SONG.t0 + b * per, B = 30, X = x => x * B, Y = y => Y0 + y * B, R = CK.rng(11);
  const rect = (x0, y0, x1, y1, ...a) => k.rect(X(x0), Y(y0), X(x1), Y(y1), ...a), bar = (x0, y0, x1, y1, w, ...a) => k.bar(X(x0), Y(y0), X(x1), Y(y1), w * B, ...a), poly = (p, ...a) => k.poly(p.map(q => [X(q[0]), Y(q[1])]), ...a), disk = (x, y, w, h, ...a) => k.disk(X(x), Y(y), w * B, h * B, ...a);
  // a mass between a left and a right edge, both given by height, in courses of stone
  const mass = (l, r, y0, y1, col, z, zo, g, q, dy = 1.3) => { const n = Math.ceil((y1 - y0) / dy), h = (y1 - y0) / n; for (let i = 0; i < n; i++) { const a = y0 + i * h, b = a + h, la = l(a), lb = l(b), ra = r(a), rb = r(b), lm = Math.max(la, lb), rm = Math.min(ra, rb); if (rm <= lm) continue; rect(lm - 0.02, a - 0.01, rm + 0.02, b + 0.01, col, z, zo, g, q);
    if (Math.abs(la - lb) > 0.03) poly(la > lb ? [[lb, b], [lm, b], [lm, a]] : [[la, a], [lm, a], [lm, b]], col, z, zo, g, q); if (Math.abs(ra - rb) > 0.03) poly(ra < rb ? [[rm, a], [rm, b], [rb, b]] : [[rm, a], [ra, a], [rm, b]], col, z, zo, g, q); } };
  const oval = (cx, cy, w, h, p = 2) => { const f = y => w / 2 * Math.pow(Math.max(0, 1 - Math.pow(Math.abs((y - cy) / (h / 2)), p)), 1 / p); return [y => cx - f(y), y => cx + f(y), cy - h / 2, cy + h / 2]; };
  const blob = (cx, cy, w, h, col, z, zo, g, q, p, dy) => { const [l, r, a, b] = oval(cx, cy, w, h, p); mass(l, r, a, b, col, z, zo, g, q, dy || h / 17); };
  const limb = (x0, y0, x1, y1, w, zo, g, z = "B4") => { for (const [d, c, o] of [[0.7, LINE, 0], [0, ST, 1]]) { bar(x0, y0, x1, y1, w + d, c, z, zo + o, g); disk(x0, y0, w + d, w + d, c, z, zo + o, g); disk(x1, y1, w + d, w + d, c, z, zo + o, g); } };

  // ---- the evening behind him: courses of sky, far ranges, thin clouds
  const sky = lerp([[-14, 0], [6, 0.35], [30, 0.75], [64, 1]]), hue = v => v < 0.35 ? CK.mix("#5a3a72", "#6d4a86", v / 0.35) : CK.mix("#6d4a86", "#1b1836", (v - 0.35) / 0.65); const day = v => v < 0.5 ? CK.mix("#ffb48f", "#f29bb0", v / 0.5) : CK.mix("#f29bb0", "#7fa6d8", (v - 0.5) / 0.5), eve = v => CK.mix(hue(v), "#b0567f", 0.35 * (1 - v));
  const turn = (t, col, own, to, d) => k.tint(t, col, own, to, d), DAWN = sec(30.6), DUSK = sec(83.4); for (let y = -14, i = 0; y < 64; y += 3, i++) { const v = sky(y + 1.5), own = "sky" + i; rect(-24, y, 160, y + 3.05, hue(v), "B5", -20, null, { own }); turn(DAWN, hue(v), own, day(v), 2.4); turn(DUSK, hue(v), own, eve(v), 1.4); }
  for (const [c, a, b] of [[ST, "#9187ad", "#776c9c"], [LT, "#c0b0c9", "#a08fbd"], [DK, "#6f638f", "#57497a"], ["#7c79a8", "#a595b8", "#8b7cab"]]) { turn(DAWN, c, undefined, a, 1.6); turn(DUSK, c, undefined, b, 1.4); }
  for (const [c, own, a, b] of [["#4b3468", "f1", "#d98aa3", "#63406f"], ["#3a2a58", "f2", "#b06c94", "#472e5e"], ["#6a4b85", "cl", "#ffe3d2", "#a06a94"], ["#cbb8e8", "st", "#cfc6e6", "#e8d9f5"]]) { turn(DAWN, c, own, a, 2.4); turn(DUSK, c, own, b, 1.4); }
  const far = (base, amp, col, zo, s, own) => { const h = x => Y(base + amp * (Math.sin(x / 210 + s) * 0.5 + Math.sin(x / 95 + s * 3) * 0.3 + Math.sin(x / 41 + s * 7) * 0.12)); k.band(() => Y(-14), h, X(-24), X(160), 75, col, "B5", zo, null, { own }); }; far(7, 5, "#4b3468", -15, 1, "f1"); far(1, 4, "#3a2a58", -14, 4, "f2");
  for (let n = 0; n < 26; n++) { const x = -20 + R() * 176, y = 20 + R() * 40, w = 9 + R() * 14; if (x > 46 && x < 112 && y < 44) continue; rect(x, y, x + w, y + 0.5, "#6a4b85", "B5", -10, null, { own: "cl" }); rect(x + w * 0.2, y + 0.5, x + w * 0.75, y + 0.95, "#6a4b85", "B5", -10, null, { own: "cl" }); }
  for (let n = 0; n < 70; n++) { const x = -22 + R() * 180, y = 30 + R() * 33, s = 0.1 + R() * 0.12; k.bar(X(x) - s * 15, Y(y), X(x) + s * 15, Y(y), s * 30, "#cbb8e8", "B5", -12, null, { own: "st" }); }

  // ---- the giant: torso, leg, arms, head
  const tl = lerp([[-9, 44], [6, 46.5], [14, 48], [18.5, 50.5], [21.5, 56], [24.5, 67]]), tr = y => 2 * MID - tl(y);
  mass(y => tl(y) - 0.45, y => tr(y) + 0.45, -9, 24.9, LINE, "B5", 0); mass(tl, tr, -9, 24.5, DK, "B5", 1); mass(y => tl(y) + 3, y => tr(y) - 12, -9, 23, ST, "B5", 2);
  const cracks = (list, col, z, zo, g, w = 0.22) => { for (const c of list) for (let i = 1; i < c.length; i++) bar(...c[i - 1], ...c[i], w, col, z, zo, g); };
  cracks([[[56, 15], [59, 13.6], [60, 11]], [[70, 15.6], [74, 14.6], [76, 15.5], [79, 13]], [[92, 14], [95, 16.5], [99, 16]], [[88, 4], [92, 2], [93, -2]], [[101, 8], [104, 5], [103, 1]]], DK, "B5", 4);
  const tuft = (x, y, w, col, z, zo, g) => { const n = Math.max(2, Math.round(w / 0.55)); rect(x - w / 2, y, x + w / 2, y + 0.3, col, z, zo, g); for (let i = 0; i < n; i++) { const c = x - w / 2 + (i + 0.5) * w / n, h = 0.45 + R() * 0.55; k.tri(X(c - 0.26), X(c + 0.26), Y(y), -h * B, col, z, zo, g); } };
  for (const [x, y, w] of [[60, 9.4, 6], [96, 12, 5], [66, 15.6, 3], [103, 18, 7], [54, 5, 4]]) tuft(x, y, w, "#3b7f78", "B5", 5);
  // the leg he comes up: foot, shin, knee, lap; its top runs along the molten seam
  const seam0 = L.seams.filter(s => s.k === 0).flatMap(s => s.pts), top0 = x => { let b = seam0[0]; for (const p of seam0) if (Math.abs(p[0] - x) < Math.abs(b[0] - x)) b = p; return b[1]; };
  k.band(() => Y(-10), x => top0(x) + 4, X(-4), X(88), 40, ST, "B4", 0); k.band(() => Y(-10), x => top0(x) - 130, X(-4), X(88), 40, DK, "B4", 1);
  for (const [x, w, h] of [[-3.5, 4.4, 5], [0.4, 3.6, 4], [3.6, 3.2, 3.4]]) { blob(x, -2.2, w + 0.6, h + 2.6, LINE, "B4", 2); blob(x, -2.2, w, h + 2, LT, "B4", 3); blob(x - 0.2, -0.9, w * 0.6, 1.5, "#c9c5e6", "B4", 4); }
  cracks([[[14, -2.5], [17, -4], [18, -7]], [[30, -1.5], [33, -3], [36, -2.6]], [[46, -1], [48, -3.5], [47, -6]], [[62, 2.5], [66, 1], [68, 2]], [[76, 3.5], [79, 1.5], [78, -1]]], LINE, "B4", 5);
  for (const [x, w] of [[10, 4], [25, 5], [41, 4], [55, 5], [72, 6], [84, 3]]) tuft(x, (top0(X(x)) - Y0) / B - 4.6, w, "#3b7f78", "B4", 6);
  // the arm that rests on the lap, and the one that wakes with him
  limb(104, 18, 92, 9.6, 5.6, 2); limb(91, 9.4, 50, 9.4, 3.4, 4); for (const [x, y] of [[47.6, 10.6], [46.8, 9.2], [47.4, 7.8]]) { blob(x, y, 3.6, 1.7, LINE, "B4", 6, null, null, 3); blob(x, y, 3.1, 1.25, LT, "B4", 7, null, null, 3); }
  const ARM = k.home(sec(32), 0, 9 * B, { dur: 0.22, ease: 3 }); al0(ARM); function al0(g) { k.al(0, g, 0, 0); k.al(sec(31), g, 1, 0.1); }
  limb(56.5, 22, 84, 22, 2.1, 1, ARM, "B2"); for (const [x, w] of [[86.5, 6], [90.4, 4.4]]) { blob(x, 22, w + 0.5, 2.7, LINE, "B2", 3, ARM, null, 3); blob(x, 22, w, 2.2, LT, "B2", 4, ARM, null, 3); }
  // the head
  const hl = lerp([[21.5, 75], [22.5, 71.5], [24.5, 68], [28, 65.6], [32, 64.8], [36, 65.2], [39.8, 66.6], [42.5, 69.5]]), hr = y => 2 * MID - hl(y);
  for (const s of [-1, 1]) { const m = x => MID + s * (x - MID); blob(m(101.6), 30.6, 10.6, 8.6, LINE, "B4", 8, null, null, 2.4); blob(m(101.6), 30.6, 9.8, 7.8, s < 0 ? LT : ST, "B4", 9, null, null, 2.4); blob(m(100.4), 30.7, 6.6, 5, DK, "B4", 10, null, null, 2.2); blob(m(98.6), 30.8, 4.6, 3.6, "#1a1732", "B4", 11, null, null, 2.2);
    // horns, worn smooth, with a little moss where they grow out
    const hx = u => m(92 + 11 * Math.sin(u * 1.9) - 3 * u * u), hy = u => 40.5 + 13.5 * u, hw = u => 2.5 * (1 - u) + 0.35; for (const [d, c, o] of [[0.4, LINE, 0], [0, "#a9a3c8", 1]]) mass(y => hx((y - 40.5) / 13.5) - hw((y - 40.5) / 13.5) - d, y => hx((y - 40.5) / 13.5) + hw((y - 40.5) / 13.5) + d, 38, 54 + d, c, "B5", 6 + o, null, null, 0.7); mass(y => hx((y - 40.5) / 13.5) + hw((y - 40.5) / 13.5) * 0.2, y => hx((y - 40.5) / 13.5) + hw((y - 40.5) / 13.5), 38, 54, "#7d779f", "B5", 8, null, null, 0.7);
    for (let i = 1; i < 7; i++) { const u = i / 8, w = hw(u); bar(hx(u) - w, hy(u) - 0.3, hx(u) + w, hy(u) + 0.3, 0.2, "#5f5a86", "B5", 9); } }
  mass(y => hl(y) - 0.45, y => hr(y) + 0.45, 21.2, 42.8, LINE, "B4", 12); mass(hl, hr, 21.5, 42.5, DK, "B4", 13); mass(y => hl(y) + 0.8, y => hr(y) - 4.5, 22.2, 42, ST, "B4", 14);
  const FACE = k.group(), FZ = "B4", eyes = [73.4, 89.6], EY = 30.4;
  blob(70.6, 26.4, 5, 2.4, LT, FZ, 16, FACE); blob(91.6, 26.4, 5, 2.4, "#7c79a8", FZ, 16, FACE); poly([[79.8, 32.6], [83, 32.6], [85.2, 27.4], [83.6, 26.4], [79, 26.4], [77.6, 27.4]], LT, FZ, 17, FACE); poly([[83, 32.6], [85.2, 27.4], [83.6, 26.4], [82.4, 27.2]], DK, FZ, 18, FACE); blob(79.6, 27, 1.2, 0.8, LINE, FZ, 19, FACE); blob(83, 27, 1.2, 0.8, LINE, FZ, 19, FACE);
  cracks([[[67.2, 35], [68.6, 33.6], [68, 31.4]], [[94.4, 28.6], [95.6, 27], [94.8, 25]], [[70, 24.8], [72, 24.2], [72.6, 23]]], DK, FZ, 18, FACE);
  // eyes: shut as two lines, then open, the irises on him wherever he runs
  const SHUT = k.group(), OPEN = k.hidden(), IRIS = eyes.map(() => k.group()), T1 = sec(31), T2 = sec(84.6);
  eyes.forEach((x, i) => { blob(x, EY, 8.2, 5.6, DK, FZ, 20, FACE, null, 2.3); for (let j = -3; j < 3; j++) { const q = v => EY - 1.1 + 0.11 * v * v; bar(x + j * 1.15, q(j), x + (j + 1) * 1.15, q(j + 1), 0.42, LINE, FZ, 22, [FACE, SHUT]); }
    blob(x, EY, 7, 4.5, LINE, FZ, 21, [FACE, OPEN], null, 2.3); blob(x, EY, 6.4, 3.9, "#f2f0dc", FZ, 22, [FACE, OPEN], null, 2.3); const g = [FACE, OPEN, IRIS[i]]; disk(x, EY, 3.5, 3.5, "#1b7fa8", FZ, 23, g); disk(x, EY, 2.9, 2.9, "#3fd0f5", FZ, 24, g); disk(x, EY, 1.4, 1.4, "#0d1020", FZ, 25, g); disk(x - 0.6, EY + 0.7, 0.6, 0.6, "#ffffff", FZ, 26, g); });
  const wide = t => { k.al(t, OPEN, 1, 0.03); k.al(t, SHUT, 0, 0.03); }, shut = t => { k.al(t, OPEN, 0, 0.03); k.al(t, SHUT, 1, 0.03); }; wide(T1); for (const b of [38.5, 43, 64, 71, 79]) { shut(sec(b)); wide(sec(b) + 0.16); } shut(sec(85.6)); wide(sec(85.6) + 0.35); const LID = k.hidden(); for (const x of eyes) { const [l, q] = oval(x, EY, 7, 4.5, 2.3); mass(l, q, EY + 0.35, EY + 2.25, ST, FZ, 28, [FACE, LID], null, 0.3); bar(x - 3.45, EY + 0.35, x + 3.45, EY + 0.35, 0.3, LINE, FZ, 29, [FACE, LID]); } k.al(sec(85.6) + 0.35, LID, 1, 0.03);
  eyes.forEach((x, i) => { let c = [0, 0]; for (let t = T1 + 0.02; t < T2 + 0.8; t += per * 1.5) { const p = k.posAt(t + 0.25), dx = p.x / B - x, dy = (p.y - Y0) / B - EY, l = Math.hypot(dx, dy) || 1, w = Math.min(1, l / 9), n = [dx / l * 1.35 * w * B, dy / l * 0.55 * w * B]; if (Math.hypot(n[0] - c[0], n[1] - c[1]) > 2) { k.mv(t, IRIS[i], n[0] - c[0], n[1] - c[1], 0.25, 2); c = n; } } });
  for (const x of eyes) { blob(x, 33.9, 8.6, 1.5, "#3b7f78", FZ, 30, FACE, null, 2.6); for (let j = -3; j <= 3; j++) disk(x + j * 1.2, 33.3 - (3 - Math.abs(j)) * 0.03, 1.5, 0.9 + (j & 1) * 0.35, "#3b7f78", FZ, 30, FACE); }
  // the mouth: a line asleep, a roar awake
  const QUIET = k.group(), ROAR = k.hidden(); for (let j = -5; j < 5; j++) { const q = v => 24.6 + 0.02 * v * v; bar(MID + j * 0.95, q(j), MID + (j + 1) * 0.95, q(j + 1), 0.4, LINE, FZ, 22, [FACE, QUIET]); }
  blob(MID, 24.2, 11.6, 3.7, LINE, FZ, 22, [FACE, ROAR], null, 2.6); blob(MID, 24, 9.8, 2.6, "#4a2347", FZ, 23, [FACE, ROAR], null, 2.4); for (let j = -3; j <= 3; j++) rect(MID + j * 1.3 - 0.5, 25.1 - Math.abs(j) * 0.14, MID + j * 1.3 + 0.5, 25.8 - Math.abs(j) * 0.1, "#e9e4d2", FZ, 24, [FACE, ROAR]);
  for (const [a, b] of [[31.6, 34], [44, 46.6], [72.5, 74]]) { k.al(sec(a), ROAR, 1, 0.05); k.al(sec(a), QUIET, 0, 0.05); k.al(sec(b), ROAR, 0, 0.15); k.al(sec(b), QUIET, 1, 0.15); k.at(sec(a), k.FX.T.shake(0, 2.2, 0.5)); }
  // inside the head: his thoughts are a cave with two round windows
  const IN = k.hidden(), i0 = sec(53), i1 = sec(60.6), cl = y => hl(y) + 1.3, cr = y => hr(y) - 1.3; mass(cl, cr, 24.6, 36, "#1d1938", "B3", 0, IN); k.al(i0, IN, 1, 0.1); k.al(i1, IN, 0, 0.1); k.al(i0, FACE, 0, 0.1); k.al(i1, FACE, 1, 0.1);
  for (const x of eyes) { blob(x, EY + 0.4, 7.4, 5, "#2a2550", "B3", 1, IN); blob(x, EY + 0.4, 6, 3.7, "#3a3a70", "B3", 2, IN); }
  mass(cl, cr, 24.7, 27.4, "#57508c", "B2", 0, IN);
  const E = L.E, wx = [L.P.gates.find(g => g.kind === "wave").x + 40, L.P.gates.find(g => g.b === 60).x - 20]; for (const d of [1, -1]) { const n = Math.ceil((wx[1] - wx[0]) / 15), w = (wx[1] - wx[0]) / n, e = i => d > 0 ? E.lo(wx[0] + i * w) : E.hi(wx[0] + i * w), x = i => F.x(wx[0] + i * w, 4);
    k.band(v => d > 0 ? Y(24.7) : at(v), v => d > 0 ? at(v) : Y(35.9), x(0), x(n), 15, "#57508c", "B2", 1, IN); function at(v) { const p = (v - x(0)) / (x(n) - x(0)) * n, i = Math.max(0, Math.min(n - 1, Math.floor(p))); return e(i) + (e(i + 1) - e(i)) * (p - i) - d * 9; }
    let i = 0; while (i < n) { let j = i + 1; while (j < n) { let bad = 0; for (let m = i + 1; m <= j; m++) bad = Math.max(bad, Math.abs(e(m) - e(i) - (e(j + 1) - e(i)) * (m - i) / (j + 1 - i))); if (bad > 1.2) break; j++; } for (const [wd, c, zo, off] of [[24, CRUST, 0, 12], [15, LAVA, 2, 7.5], [5, CORE, 3, 7.5]]) { k.bar(x(i), e(i) - d * off, x(j), e(j) - d * off, wd, c, "B2", 4 + zo, IN); k.disk(x(j), e(j) - d * off, wd, wd, c, "B2", 4 + zo, IN); } i = j; } }
  // thoughts: small warm lights going across the dark
  for (let n = 0; n < 7; n++) { const g = [IN, k.group()], x = 71 + n * 3.4, y = 31.4 + (n % 3) * 0.6; for (const [dx, dy, s] of [[0, 0, 1.3], [0.9, 0.25, 1], [-0.85, 0.2, 0.9]]) disk(x + dx, y + dy, s, s * 0.8, "#38336a", "B3", 3, g); k.mv(i0, g[1], 90, 20, i1 - i0, 0); }

  // ---- the palm that comes up for him at the end
  const PALM = k.home(sec(80), 0, -34 * B, { dur: 1.5, ease: 2 }), pz = "B2"; const al = lerp([[4, 121], [30, 116.4], [38, 114.6], [42, 111]]), ar = lerp([[4, 133], [30, 125.4], [38, 123.4], [42, 127]]); mass(y => al(y) - 0.4, y => ar(y) + 0.4, 4, 42, LINE, pz, 0, PALM); mass(al, ar, 4, 42, ST, pz, 1, PALM); mass(y => ar(y) - 3.6, ar, 4, 42, DK, pz, 2, PALM);
  blob(118.4, 42.4, 25.4, 5, LINE, pz, 3, PALM, null, 3); blob(118.4, 42.4, 24.6, 4.3, ST, pz, 4, PALM, null, 3); blob(118.4, 41.6, 22, 2.4, DK, pz, 5, PALM, null, 3);
  [[112.6, 47.6, 9], [116.3, 48.6, 11], [120, 48.4, 10.6], [123.6, 47.4, 9]].forEach(([x, y, h], i) => { blob(x, y, 3.5, h, LINE, "B3", 10 + i * 4, PALM, null, 3); blob(x, y, 2.9, h - 0.6, i % 2 ? ST : LT, "B3", 11 + i * 4, PALM, null, 3); for (const v of [0.14, -0.12]) bar(x - 1.1, y + h * v, x + 1.1, y + h * v, 0.2, DK, "B3", 12 + i * 4, PALM); blob(x, y + h / 2 - 1.5, 1.7, 1.6, "#c9c5e6", "B3", 13 + i * 4, PALM, null, 2.6); });
  bar(107.4, 43, 105.6, 47, 3.2, LINE, "B3", 30, PALM); disk(105.6, 47, 3.2, 3.2, LINE, "B3", 30, PALM); bar(107.4, 43, 105.6, 47, 2.6, LT, "B3", 31, PALM); disk(105.6, 47, 2.6, 2.6, LT, "B3", 31, PALM);

  // ---- what he stands on (moss) and what kills (molten rock)
  const own = q => q.k === 3 || q.k === 2 && q.dir < 0 ? ARM : q.k === 4 && !(q.x1 < X(66) || q.x0 > X(97)) ? IN : q.k === 6 && q.x0 > X(106) ? PALM : null;
  for (const s of L.seams) { const cut = s.k === 6 ? [s.pts.filter(p => p[0] < X(106)), s.pts.filter(p => p[0] >= X(106) && p[0] < X(131))] : [s.pts]; for (const pts of cut) { if (pts.length < 3 || s.k === 4 && pts.every(p => p[0] > X(69) && p[0] < X(94.5))) continue; const xs = pts.map(p => p[0]), g = own({ k: s.k, dir: s.dir, x0: Math.min(...xs), x1: Math.max(...xs) }), top = s.k === 2 && s.dir < 0;
    for (const [w, c, zo] of [[46, CRUST, 0], [26, LAVA, 2], [10, CORE, 3]]) { let i = 0; while (i < pts.length - 1) { let j = Math.min(pts.length - 1, i + 1); const [xa, ya] = pts[i]; while (j < pts.length - 1 && j - i < 10) { const [xb, yb] = pts[j + 1]; let bad = 0; for (let m = i + 1; m <= j; m++) bad = Math.max(bad, Math.abs(pts[m][1] - ya - (yb - ya) * (pts[m][0] - xa) / (xb - xa || 1))); if (bad > 1.6) break; j++; } const [xb, yb] = pts[j]; k.bar(xa, ya, xb, yb, w, c, "B1", zo, g); if (i && Math.abs(yb - ya) > 2) k.disk(xa, ya, w, w, c, "B1", zo, g); i = j; } for (const q of [pts[0], pts[pts.length - 1]]) k.disk(q[0], q[1], w, w, c, "B1", zo, g); } } }
  const bloom = ["#ffe08a", "#ffd0ec", "#ffffff"];
  for (const p of P.pads) { const kk = F.part((p.x0 + p.x1) / 2), a = F.x(p.x0, kk), b = F.x(p.x1, kk), x0 = Math.min(a, b), x1 = Math.min(Math.max(a, b), X(131)), d = p.dir === -1 ? -1 : 1, g = own({ k: kk, dir: d, x0, x1 }), y = p.y, box = (u0, v0, u1, v1, c, zo) => k.rect(u0, Math.min(v0, v1), u1, Math.max(v0, v1), c, "B1", zo, g);
    const E = p.slide ? 0 : 1; const deep = d < 0 || kk === 3 || kk === 5 ? 25 : kk === 6 && x0 < X(100) ? 27 : 56, x0i = x0 + 6, x1i = x1 - 6; box(x0 - 3, y + d, x1 + 3, y - d * 19, LINE, 10); if (!p.slide) { box(x0i - 3, y - d * 10, x1i + 3, y - d * (deep + 3), LINE, 9); box(x0i, y - d * 16, x1i, y - d * deep, ROCK, 11); if (deep > 50) for (let x = x0i + 14 + R() * 20; x < x1i - 26; x += 44 + R() * 50) { const v = 24 + R() * 14; box(x, y - d * v, x + 12 + R() * 14, y - d * (v + 3), ROCKL, 12); } } box(x0, y, x1, y - d * 16, ROCKL, 11); box(x0, y, x1, y - d * 7, MOSS, 12); box(x0, y, x1, y - d * 2.6, MOSSL, 13); if (!E) continue;
    for (let x = x0 + 8; x < x1 - 6; x += 12 + R() * 6) { const w = 13 + R() * 6; k.disk(x, y - d * 7, w, 10 + R() * 16, MOSS, "B1", 13, g); } if (d > 0) for (let x = x0 + 16 + R() * 30; x < x1 - 14; x += 50 + R() * 70) { const h = 5 + R() * 5; k.rect(x - 0.8, y, x + 0.8, y + h, MOSS, "B2", 20, g); k.disk(x, y + h, 5.4, 5.4, bloom[Math.floor(R() * 3)], "B2", 21, g); } }
  // spikes: hot splinters of the same rock
  for (const o of P.objs) if (["8", "39"].includes(String(o.id))) { const kk = F.part(o.x), x = F.x(o.x, kk), h = String(o.id) === "39" ? 15 : 30, b = o.y - 15, g = own({ k: kk, dir: 1, x0: x, x1: x }); k.tri(x - 16, x + 16, b, h + 1, LINE, "B1", 14, g); k.tri(x - 12.5, x + 12.5, b, h - 4, LAVA, "B1", 15, g); k.tri(x - 6, x + 6, b, (h - 4) * 0.55, CORE, "B1", 16, g); }

  // small things that live on him: round trees, a hut on his knee, birds that leave when he wakes
  const tree = (x, y, s, z, zo, g) => { rect(x - 0.14 * s, y, x + 0.14 * s, y + 1.5 * s, "#2b2848", z, zo, g); for (const [dx, dy, w, c, o] of [[0, 2, 2.2, "#2f6a6c", 1], [-0.6, 1.6, 1.5, "#2f6a6c", 1], [0.65, 1.7, 1.4, "#2f6a6c", 1], [-0.25, 2.25, 1.2, "#3f8880", 2]]) disk(x + dx * s, y + dy * s, w * s, w * 0.86 * s, c, z, zo + o, g); };
  for (const p of P.pads) { const kk = F.part((p.x0 + p.x1) / 2); if (![0, 1, 6].includes(kk) || p.dir < 0) continue; const a = F.x(p.x0, kk), b = F.x(p.x1, kk), x0 = Math.min(a, b) / B, x1 = Math.max(a, b) / B; if (x0 > 106 || x1 - x0 < 3.5) continue; for (let x = x0 + 1 + R(); x < x1 - 1; x += 2.5 + R() * 4) tree(x, (p.y - Y0) / B - 0.2, 0.8 + R() * 0.7, "B3", 5); }
  for (let n = 0; n < 9; n++) { const g = k.group(), x = 66 + n * 3.6 + R() * 2, y = 42.8 + R() * 0.5, u = sec(30.9) + R() * 0.3; for (const s of [-1, 1]) bar(x, y, x + s * 0.55, y + 0.35, 0.16, "#e6dcff", "B3", 28, g); k.mv(u, g, (R() - 0.3) * 700, 420 + R() * 260, 2.4, 2); k.al(u + 1.9, g, 0, 0.5); }

  // ---- alive: breath and snoring before, stones off him when he moves, and sleep again at the end
  const Zs = (t, x, y, n) => { for (let i = 0; i < n; i++) { const g = k.hidden(), s = 0.9 + i * 0.35, X0 = x + i * 1.7, Y1 = y + i * 1.5; bar(X0, Y1 + s, X0 + s, Y1 + s, 0.24, "#d9d3ff", "B3", 30, g); bar(X0 + s, Y1 + s, X0, Y1, 0.24, "#d9d3ff", "B3", 30, g); bar(X0, Y1, X0 + s, Y1, 0.24, "#d9d3ff", "B3", 30, g); const u = t + i * 0.35; k.al(u, g, 0.9, 0.25); k.mv(u, g, 24, 30, 1.8, 2); k.al(u + 1.2, g, 0, 0.6); } };
  for (const [b, x, y] of [[6, 47, 7], [11, 63, 11], [15.6, 80, 12.4], [24, 62, 15.6], [27.4, 53, 17]]) Zs(sec(b), x, y, 3); Zs(T2 + 1, 95, 41, 3);
  const rocks = (t, x, y, w, n) => { for (let i = 0; i < n; i++) { const g = k.hidden(), s = 0.35 + R() * 0.6, x0 = x + (R() - 0.5) * w, y0 = y + R() * 1.5; poly([[x0 - s, y0 - s * 0.5], [x0 - s * 0.3, y0 + s * 0.8], [x0 + s * 0.8, y0 + s * 0.5], [x0 + s, y0 - s * 0.6]], i % 2 ? DK : "#7d79a6", "B3", 25, g); const u = t + R() * 0.35; k.al(u, g, 1, 0.03); k.mv(u, g, (R() - 0.5) * 80, -360 - R() * 160, 1.1, 2); k.al(u + 0.75, g, 0, 0.3); } };
  rocks(sec(29.5), 66, 26, 12, 6); rocks(sec(31), 80, 24, 26, 10); rocks(sec(32), 72, 20.6, 28, 12); rocks(sec(44), 74, 28, 14, 6); rocks(sec(62), 98, 34, 8, 5); rocks(sec(72.5), 70, 40, 12, 6);
  k.at(sec(29.5), k.FX.T.shake(0, 1.2, 0.4)); k.at(sec(32), k.FX.T.shake(0, 3.5, 0.35));

  // ---- camera: ahead of him in the way he runs, back to see the face when he wakes, and again from the palm
  const N = L.path.length, y = t => k.posAt(t).y, soft = t => { let v = 0; for (let n = -10; n <= 10; n++) v += y(Math.max(0, Math.min((N - 1) / 240, t + n * 0.09))); return v / 21; }, lead = t => { let v = 0; for (let n = -6; n <= 6; n++) v += L.path[Math.max(0, Math.min(N - 1, Math.round((t + 0.35 + n * 0.1) * 240)))].dir; return v / 13 * 105; }, S = CK.smooth;
  const w1 = t => S((t - sec(28.4)) / 1.1) * (1 - S((t - sec(33)) / 1.1)), w2 = t => S((t - sec(83)) / 1.4), mx = (a, b, w) => a + (b - a) * w;
  k.at((N - 6) / 240, k.K.trig(3600, 0, {}));
  k.camera(t => { const a = w1(t), b = w2(t); return { x: mx(mx(k.xAt(t) + lead(t), X(71), a), X(105), b), y: mx(mx(soft(t) + 20, Y(23.2), a), Y(37), b) }; }, [[0, 0.8], [sec(28.4), 0.44, 1.1, 1], [sec(33), 0.8, 1.1, 1], [sec(51), 0.84, 1, 1], [sec(61), 0.8, 1, 1], [sec(83), 0.4, 1.4, 1]]);
  return k;
}

if (require.main === module) {
  const L = layout(), b = t => (t / 240 - L.P.t0) / per, r = GD.run(GD.makeWorld(L.objects, L.header), L.events), e = r.path[r.path.length - 1]; console.log(r.done ? "clears" : `DIES at beat ${b(r.path.length).toFixed(2)} x ${Math.round(e.x)} row ${((e.y - Y0) / 30).toFixed(1)} ${r.why}`, L.objects.length, "objects");
  if (process.argv.includes("--vet")) { const v = BP.vet(GD, L.objects, L.header, L.events, { t0: L.P.t0, period: per }); console.log("skips", v.skips.join(" "), "| windows", v.wins.map(w => w.b + (w.up ? "u" : "") + ":" + w.ms).join(" "));
    const w = GD.playWorld(GD.makeWorld(L.objects, L.header)), taps = L.events.filter(q => q.type === "press"), far = []; for (const t of taps) { const n = GD.run(w, L.events.filter(q => q.tick < t.tick).concat({ tick: t.tick, type: "press" })).path.length, k = taps.filter(q => q.tick > t.tick && q.tick < n - 20).length; if (k > 1) far.push(b(t.tick).toFixed(1) + ":" + k); } console.log("held from press: gets past", far.join(" ")); }
  if (r.done) { const k = draw(L), i = process.argv.indexOf("--out"); for (const o of L.objects) if (String(o.id) === "1704") o.show = true; k.save(L.objects, L.events, i > 0 ? process.argv[i + 1] : BASE, { cover: true }); }
}
module.exports = { play, layout, draw, NAME: "GDLM Giant lab" };
