// tools/slop/play.js -- the PLAY of GDLM 140 "Claude Slop" (tools/slop/build.js draws it): Claude builds the level while he plays it and explains each step
// (Evgeni 2027-01-01). 176 s of Promises (KabukiTunes, NG 678497, 128 BPM) from its bar 8: 15 s beat, 30 s quiet, 30 s build, 90 s loud, quiet again.
//   node tools/slop/play.js [--parts [3,4]] [--vet]      plays it (or each chapter alone) and says where the plan breaks; --vet = skips and timing windows
"use strict";
const { GD } = require("../io.js"), BP = require("../../lib/beatplan.js");
const SONG = 678497, PERIOD = 0.46875, T0 = 0.25, SONG_FROM = 0.05 + 32 * PERIOD - T0, Y0 = 300, B = 30;
const PARTS = [["prompt", 0, 32], ["trig", 32, 80], ["timing", 80, 112], ["diff", 112, 160], ["art", 160, 192], ["beat", 192, 224], ["solver", 224, 256], ["notes", 256, 288], ["show", 288, 336], ["all", 336, 360], ["yours", 360, 377]], ENDB = 375.5;
// a chapter that was written for another place in the song keeps its own count of beats: SHIFT = how much later it stands now (places.js draws with the same)
const SHIFT = { prompt: 0, trig: 0, timing: 48, diff: 0, art: 64, beat: 64, solver: 64, notes: 64, show: 64, all: 80, yours: 72 };
const ROOM = { ms: { wave: 84, ship: 90, swing: 116, ufo: 96 }, slack: { swing: { reach: 55, slack: 18 }, wave: { reach: 34, slack: 10 } }, decks: true };
const SOLID = { thorns: { halls: true, stalk: 7, gap: 116, out: 24, deck: 300 }, guards: { past: b => b < 138 ? 3 : 2, early: [30, 60, 90] } };

function layout(o = {}) {
  const from = o.only ? PARTS[o.only][1] : 0, P = BP.plan({ GD, period: PERIOD, t0: T0 - Math.max(0, from - 4) * PERIOD, y: Y0 + 15, speed: "1x", mode: "cube", name: "slop" }), S = () => P.state();
  const floor = () => { const s = S(), on = P.on(); return on && s.grounded ? on.y : Math.round((s.y - s.grav * 15 - Y0) / B) * B + Y0; };
  let D = 0;                                                                     // the shift of the chapter being played
  const G = (script, end, q = {}) => { P.ground(script.map(([b, ...k]) => [b + D, ...k]), end + D, Object.assign({ base: floor() }, q)); };
  const gate = (kind, b, q = {}) => P.gate(kind, b + D, q.slide ? { ...q, slide: q.slide + D } : q), upTo = b => P.upTo(P.tickOf(b + D)), zig = (script, q) => P.wave(script.map(([b, ...k]) => [b + D, ...k]), q);
  const roof = (rows, secs = 0.5, after = -40) => { const x = S().x; P.pad(x + after, x + secs * P.speedNow, floor() + S().grav * rows * B, -S().grav, { b: P.beatNow(), roof: true }); };
  const line = (way, q = {}, y = S().y) => Object.assign({ way: way.map(([b, r]) => [b + D, y + r * B]), tol: 26, amp: 210, gap: 0.5, cost: 0.6 }, q, q.lands ? { lands: q.lands.map(([a, c, r, gap = 64]) => [a + D, c + D, y + r * B + (S().grav < 0 ? 15 - gap : -15), gap]) } : {});
  const fly = (kind, b1, way, q) => P.fly(kind, b1 + D, line(way, q));
  const SECTIONS = [() => {
    // ---- 1 THE PROMPT. The bubbles of the chat are what he runs on; then the first block and the first spike
    G([[5, "jump", { y: 1 }], [8.5, "jump", { y: 2 }], [11.25, "jump", { y: 2 }], [14, "jump", { y: 1 }], [17, "jump", { y: 2 }], [18.5, "jump", { y: 3 }], [22, "jump", { y: 3, spikes: 1 }], [24, "jump", { y: 4 }], [25.5, "jump", { y: 4, spikes: 1 }], [27, "jump", { y: 5 }], [28.5, "fall", { y: 3 }], [30, "jump", { y: 3, spikes: 1 }]], 32);
  }, () => {
    // ---- 2 TRIGGERS (Evgeni 2027-01-02: "a chapter about you moving stuff ... literally drawing the triggers"). Easy jumps, so there is time to look
    G([[33.5, "jump", { y: 1 }], [35, "jump", { y: 2 }], [36.5, "jump", { y: 2, spikes: 1 }], [38, "jump", { y: 3 }], [39.5, "fall", { y: 1 }], [41, "jump", { y: 1, spikes: 1 }], [42.5, "jump", { y: 2 }], [44, "jump", { y: 3 }], [45.5, "pad", { y: 6 }], [47.5, "fall", { y: 4 }], [49, "jump", { y: 4, spikes: 1 }],
      [50.5, "jump"], [51, "yellow", { y: 6 }], [52.5, "fall", { y: 4 }], [54, "jump", { y: 5 }], [55.5, "jump", { y: 5, spikes: 1 }], [57, "jump", { y: 6 }], [58.5, "fall", { y: 4 }], [60, "jump", { y: 4, spikes: 1 }], [61.5, "jump", { y: 5 }], [63, "jump", { y: 6 }], [64.5, "jump", { y: 6, spikes: 1 }],
      [66, "jump"], [66.5, "pink", { y: 7 }], [68, "fall", { y: 5 }], [69.5, "jump", { y: 5, spikes: 1 }], [71, "pad", { y: 8 }], [73, "fall", { y: 6 }], [74.5, "jump", { y: 6, spikes: 1 }], [76, "jump", { y: 7 }], [77, "jump"], [77.5, "yellow", { y: 8 }], [79, "fall", { y: 6 }]], 80);
  }, () => {
    // ---- 2 TIMING. Every press on a beat, every window drawn
    G([[33, "jump", { y: 1 }], [34, "jump", { y: 2 }], [36, "jump", { y: 2, spikes: 1 }], [38, "jump", { y: 3 }], [39, "fall", { y: 1 }], [40, "jump", { y: 2 }], [41, "jump", { y: 3 }], [42, "jump", { y: 3, spikes: 1 }], [44, "jump", { y: 3, spikes: 2 }], [46, "jump", { y: 4 }], [47, "fall", { y: 2 }],
      [48, "jump", { y: 3 }], [49, "jump", { y: 4 }], [50, "jump", { y: 4, spikes: 1 }], [52, "jump", { y: 4, spikes: 2 }], [53.5, "jump"], [54, "yellow", { y: 6 }], [55.25, "fall", { y: 4 }], [56, "jump", { y: 4, spikes: 1 }], [57.5, "jump", { y: 5 }], [58.5, "jump", { y: 6 }], [60, "pad", { y: 9 }], [61.5, "fall", { y: 7 }], [62.5, "jump", { y: 7, spikes: 1 }]], 64);
  }, () => {
    // ---- 4 DIFFICULTY. One figure three times: easy, normal, hard, and more of hard. Then insane, which means it (Evgeni 2027-01-01: "the insane is not really insane"; 01-02: longer):
    // a flat run with the gate on it first, then twice as fast, triple spikes, orbs in a row. When the song goes silent at 157 it was all a joke
    G([[113, "jump", { y: 1 }], [115, "jump", { y: 2 }], [117, "jump", { y: 2, spikes: 1 }], [119, "fall", { y: 0 }],
      [121, "jump", { y: 1 }], [122, "jump", { y: 2 }], [123, "jump", { y: 2, spikes: 1 }], [124.5, "jump", { y: 3 }], [125.5, "jump", { y: 3, spikes: 2 }], [127, "fall", { y: 1 }],
      [128, "jump", { y: 1, spikes: 2 }], [129.5, "jump"], [130, "yellow", { y: 3 }], [131.5, "jump", { y: 3, spikes: 2 }], [133, "jump", { y: 4 }], [134, "jump"], [134.5, "pink", { y: 5 }], [136, "jump", { y: 5, spikes: 2 }],
      [138.4, "2x"], [139.75, "jump", { y: 5, spikes: 3 }], [141, "jump"], [141.5, "yellow"], [142, "blue", { y: 11 }], [143.25, "jump", { y: 11, spikes: 3 }], [144.5, "jump"], [145, "blue", { y: 7 }], [146.25, "jump", { y: 7, spikes: 2 }], [147.5, "jump"], [148, "dash", { hold: 0.75, y: 6 }],
      [150.25, "jump", { y: 6, spikes: 3 }], [151.5, "jump"], [152, "yellow"], [152.5, "blue", { y: 12 }], [153.75, "jump", { y: 12, spikes: 3 }], [155, "jump"], [155.5, "blue", { y: 8 }], [156.75, "1x"], [158.25, "jump", { y: 8, spikes: 1 }]], 160);
  }, () => {
    // ---- 4 ART. The drop: the same hands, in a picture that paints itself
    G([[96, "bigpad", { y: 4 }], [98, "jump", { y: 5 }], [99, "jump", { y: 6 }], [100, "jump", { y: 6, spikes: 1 }], [101.5, "jump"], [102, "yellow", { y: 8 }], [103.25, "fall", { y: 6 }], [104, "jump", { y: 6, spikes: 2 }], [105.5, "jump"], [106, "pink", { y: 7 }], [108, "jump", { y: 8 }], [109, "fall", { y: 6 }],
      [110, "jump"], [110.5, "blue", { y: 10 }], [112, "jump", { y: 10, spikes: 1 }], [113.5, "jump"], [114, "blue", { y: 5 }], [115.25, "jump", { y: 6 }], [116.25, "pad", { y: 9 }], [118, "jump", { y: 9, spikes: 1 }], [119.5, "fall", { y: 7 }], [120.5, "jump"], [121, "dash", { hold: 1.5, y: 7 }], [123.5, "jump", { y: 8 }], [124.5, "jump", { y: 8, spikes: 1 }], [126, "jump", { y: 9 }]], 128);
  }, () => {
    // ---- 5 THE BEAT, DRAWN. A ship between towers that are the song, then the wave
    gate("ship", 128);
    fly("ship", 145, [[128, 0], [130, 2.5], [132, 1], [134.5, 1.8], [136, 0], [137.2, 0], [138.5, 0.5], [140.5, 2.6], [143, 0.4], [145, 1.4]], { lands: [[136, 137.2, 0, 100]], endV: 1, quiet: 0.5 });
    gate("wave", 145);
    zig([[145.5, "d"], [146.5, "u"], [147.5, "d"], [148.5, "u"], [149, "d"], [150, "u"], [151, "d"], [152, "s"], [153, "u"], [154, "d"], [154.5, "u"], [155, "d"], [156, "u"], [157, "d"], [157.5, "u"], [158, "d"], [160, "s"]], { release: true });
    for (const p of P.pads) if (p.slide) P.halls.push({ x0: p.x0 - 90, x1: p.x1 + 50, reach: 95 });
  }, () => {
    // ---- 6 CLAUDE PLAYS IT FIRST. A ball among its own dead runs, then a robot between honest spikes
    if (!o.only) P.setOn(P.pads[P.pads.length - 1]);
    gate("ball", 160); roof(4); upTo(160.25);
    G([[161.5, "jump", { y: 4 }], [162.5, "jump", { y: 1 }], [163.5, "jump", { y: 4 }], [164.5, "fall", { y: 6 }], [165.5, "jump", { y: 2 }], [166.5, "jump", { y: 5 }], [167.5, "jump"], [168, "yellow", { y: 2 }], [169.5, "jump", { y: 6 }], [170.5, "jump", { y: 3 }], [171.5, "jump", { y: 7 }], [172.5, "fall", { y: 8 }], [173.5, "jump", { y: 4 }]], 175.5);
    gate("robot", 175.5);
    G([[177, "jump", { y: 0, hold: 0.25, spikes: 1 }], [178.5, "jump", { y: 2, hold: 0.5 }], [180, "jump", { y: 2, hold: 0.55, spikes: 3 }], [181.75, "fall", { y: 0 }], [183, "jump", { y: 1, hold: 0.25 }], [184, "jump", { y: 3, hold: 0.5 }], [185.5, "jump", { hold: 0.25 }], [186.1, "yellow", { y: 5 }], [187.75, "fall", { y: 3 }], [189, "jump", { y: 3, hold: 0.55, spikes: 3 }], [190.75, "jump", { y: 4, hold: 0.25 }]], 192, { win: 1.1 });
  }, () => {
    // ---- 7 THE HUMAN HAS NOTES. A spider from line to line of the page, then a ufo between the corrections
    gate("spider", 192); roof(5, 0.9); upTo(192.25);
    G([[193.5, "jump", { y: 5 }], [194.5, "jump", { y: 1 }], [196, "jump", { y: 4 }], [197, "jump", { y: 0 }], [198, "fall", { y: -1 }], [199, "jump", { y: 4 }], [200, "jump", { y: 1 }], [201, "jump", { y: 6 }], [202, "jump", { y: 2 }], [203, "fall"], [203.5, "yellow", { y: 2, dx: 9 }], [205, "jump", { y: 6 }], [206, "jump", { y: 2 }]], 207.5);
    gate("ufo", 207.5);
    fly("ufo", 216, [[207.5, 1], [209.5, 2.5], [212, 1], [214.5, 2.5], [216, 1]], { tol: 60, amp: 260, gap: 1, cost: 1, endV: 1, endY: 12, quiet: 0.75, hall: 150 });
    gate("ball", 216);
    G([[216.4, "fall", { y: -3 }], [218, "jump", { y: 1 }], [219, "jump", { y: -2 }], [220, "jump", { y: 2 }], [221, "jump", { y: -2 }]], 223);
  }, () => {
    // ---- 8 SHOWING OFF. Every few beats another trick is done to him
    gate("swing", 223);
    fly("swing", 234, [[223, 0], [225, 3], [227, 0], [229, 3.5], [231, -0.5], [234, 1]], { tol: 60, amp: 280, gap: 1, cost: 1.1, endV: 1, endY: 12, endGrav: 1, quiet: 0.75, hall: 150 });
    gate("cube", 234, { upright: true });
    G([[234.4, "fall", { y: -3 }], [236, "jump"], [236.5, "blue", { y: 1 }], [237.5, "jump", { y: 0 }], [238.5, "jump"], [239, "blue", { y: -4 }], [240.25, "jump", { y: -3 }], [241.25, "jump", { y: -3, spikes: 1 }]], 243);
    gate("mini", 242.5);
    G([[244, "jump", { y: 1 }], [244.75, "jump", { y: 1, spikes: 1 }], [245.75, "jump", { y: 2 }], [246.5, "jump", { y: 3 }], [247.25, "fall", { y: 2 }]], 248);
    G([[247.6, "big"], [249, "2x"], [249.5, "jump", { y: 1 }], [250.5, "jump"], [251, "dash", { hold: 1.5, y: 1 }], [253.25, "jump", { y: 2 }], [254.25, "jump", { y: 2, spikes: 1 }]], 256);
    // and on (Evgeni 2027-01-02: "when you show off, you can go a little bit crazier for longer"): a wave with ten of him, a ball while the picture breaks, then everything explodes
    gate("wave", 256, { slide: 257 }); zig([[257, "s"], [258, "u"], [258.5, "d"], [259, "u"], [260, "d"], [260.5, "u"], [261, "d"], [262, "s"]], { release: true }); for (const p of P.pads) if (p.slide && p.b > 255 + D) P.halls.push({ x0: p.x0 - 90, x1: p.x1 + 50, reach: 95 });
    P.setOn(P.pads.filter(p => p.slide).slice(-1)[0]); gate("ball", 262); roof(4); upTo(262.25); G([[263, "jump", { y: 4 }], [264, "jump", { y: 1 }], [265, "jump", { y: 5 }], [266, "jump", { y: 2 }]], 267);
    gate("cube", 267); G([[268, "jump", { y: 1 }], [269, "jump"], [269.5, "pink", { y: 2 }], [270.5, "jump", { y: 2, spikes: 1 }]], 272);
  }, () => {
    // ---- 9 ALL OF IT. The jumps of chapter 2 again, twice as fast, and a wave in the middle
    if (o.only) { P.speed("2x", 256 + D); G([], 256.6); }
    G([[257, "jump", { y: 1 }], [258, "jump", { y: 2 }], [260, "jump", { y: 2, spikes: 1 }], [262, "jump", { y: 3 }], [263, "fall", { y: 1 }], [264, "jump", { y: 2 }], [265, "jump", { y: 3 }], [266, "jump", { y: 3, spikes: 1 }], [268, "jump", { y: 3, spikes: 2 }], [269.5, "jump"], [270, "yellow", { y: 5 }],
      [271.5, "1x"], [273, "jump", { y: 5, spikes: 1 }], [275, "jump", { y: 6 }], [276.5, "jump", { y: 7 }], [278, "fall", { y: 5 }]], 280.25);
  }, () => {
    // ---- 10 YOUR VERDICT. Three easy jumps, the question, the sign
    G([[291, "jump", { y: 0 }], [294, "jump", { y: -1 }], [297, "jump", { y: -1 }]], ENDB - D, { tail: 420 });
    upTo(ENDB - D + 0.4);
  }];
  try { SECTIONS.forEach((play, i) => { if (o.only != null && i !== o.only) return; if (o.only) { P.upTo(12); P.ground([], PARTS[i][1]); P.upTo(P.tickOf(PARTS[i][1] - (PARTS[i][0] === "show" ? 1 : 0)) - 6); } D = SHIFT[PARTS[i][0]]; play(); }); } catch (e) { Object.defineProperty(e, "P", { value: P }); throw e; }
  return tidy(P);
}
// two surfaces of one height with a small hole between them become one; where a flight ends on a platform, that platform begins under the gate, with a pier
// below it down to the wall, so the only way on is over it (both from tools/spectrum/play.js)
function tidy(P) {
  const flies = m => ["ship", "ufo", "wave", "swing"].includes(m), put = (p, x0, x1) => P.objs.push(...BP.strip(x0, x1, p.y, p.dir, p.slide)); P.piers = [];
  for (const a of P.pads) if (!a.slide && !a.land) { const n = P.pads.filter(q => q !== a && !q.slide && !q.land && q.dir === a.dir && Math.abs(q.y - a.y) < 1 && q.x0 > a.x1 + 0.5 && q.x0 - a.x1 < 75).sort((u, v) => u.x0 - v.x0)[0]; if (!n) continue; if (P.path.some(q => q.x > a.x1 - 15 && q.x < n.x0 + 15 && (q.y - a.y) * a.dir < 5)) continue; put(a, a.x1 - 30, n.x0 + 30); a.x1 = n.x0; }
  for (const g of P.gates) if (flies(g.mode) && !flies(g.kind) && !["big", "mini", "up", "down"].includes(g.kind) && !g.speed) {
    const p = P.pads.filter(q => q.dir > 0 && !q.slide && q.x0 > g.x - 60 && q.x0 < g.x + 160 && q.y < g.y).sort((u, v) => u.x0 - v.x0)[0]; if (!p) continue;
    const x0 = g.x - 46; if (x0 < p.x0) { put(p, x0, p.x0 + 30); p.x0 = x0; } P.piers.push({ x: p.x0, y: p.y - 90, pad: p, gate: g }); }
  return P;
}
// EVERY FLOWN PART ITS OWN WAY (Evgeni 2027-01-01: "a bit more variety in the gameplay of the flying ... less like the singularity race in everywhere"): only the wave keeps
// posts on its walls. The ship flies over and under blocks (its walls go in steps, cells of 60), the ufo through gaps between two strips, the swing round things that float.
const CELL = 60;
function obstacles(P, E) {
  const saws = [], mines = [], gaps = [], seg = m => { const a = P.path.findIndex(q => q.mode === m); let b = a; while (b < P.path.length && P.path[b].mode === m) b++; return [P.path[a].x, P.path[b - 1].x]; };
  { const [a, b] = seg("ship"), x0 = Math.ceil((a + 130) / CELL) * CELL, x1 = Math.floor((b - 120) / CELL) * CELL, decks = P.pads.filter(p => p.land && p.x0 > a && p.x1 < b); E.steps = [x0, x1];
    for (const [key, d] of [["lo", -1], ["hi", 1]]) { const f = E[key], v = new Map(), cell = k => { if (v.has(k)) return v.get(k); let y = d < 0 ? 1e9 : -1e9; for (let u = 0; u <= CELL; u += 5) y = d < 0 ? Math.min(y, f(k * CELL + u)) : Math.max(y, f(k * CELL + u)); const p = decks.find(q => q.dir === -d && q.x1 > k * CELL && q.x0 < (k + 1) * CELL); if (p) y = Math.min(p.x1, (k + 1) * CELL) - Math.max(p.x0, k * CELL) > CELL / 2 ? p.y : d < 0 ? Math.min(y, p.y - 26) : Math.max(y, p.y + 26); v.set(k, y); return y; };
      E[key] = x => x < x0 || x >= x1 ? f(x) : cell(Math.floor(x / CELL));
      for (let k = x0 / CELL; k <= x1 / CELL; k++) { const u = E[key](k * CELL - 1), w = E[key](k * CELL + 1), h = Math.abs(u - w); if (h < 16) continue; const s = (w - u) * -d > 0 ? 1 : -1, tip = d < 0 ? Math.max(u, w) : Math.min(u, w); for (let y = 12; y < h; y += 14) saws.push(BP.saw(k * CELL + s * 9, tip + d * y, 8)); } } }
  const span = (x, d, w) => { let y = -d * 1e9; for (let u = -w; u <= w; u += 6) y = d > 0 ? Math.max(y, E.room.hi(x + u)) : Math.min(y, E.room.lo(x + u)); return y + d * 15; };
  { const [a, b] = seg("ufo"), far = (x, more = 0) => { const u = Math.max(0, Math.min(1, (x - a - 20) / 170, (b - 60 + more - x) / 170)); return 78 * u * u * (3 - 2 * u); }, lo = E.lo, hi = E.hi; E.lo = x => lo(x) - far(x); E.hi = x => hi(x) + 1.5 * far(x, 450); for (let i = 0, x = a + 250; x < b - 150; x += 2 * PERIOD * P.speedNow * (311.58 / P.speedNow), i++) { const top = span(x, 1, 40) + 30, bot = span(x, -1, 40) - 30, hw = 17; gaps.push({ x, top, bot, hw, i }); for (const [y, d, w] of [[top, 1, E.hi(x)], [bot, -1, E.lo(x)]]) for (let v = 9; v < (w - y) * d + 10; v += 15) for (const s of [-1, 1]) saws.push(BP.saw(x + s * 8, y + d * v, 9)); } }
  { const [a, b] = seg("swing"), all = []; for (let x = a + 190; x < b - 130; x += 12) for (let y = E.lo(x) - 10; y < E.hi(x) + 10; y += 12) { let room = 1e9; for (let u = -84; u <= 84; u += 7) { const lo = E.room.lo(x + u) - 15, hi = E.room.hi(x + u) + 15, dy = y > hi ? y - hi : y < lo ? lo - y : 0; room = Math.min(room, Math.hypot(u, dy)); if (!dy) room = Math.min(room, Math.abs(u) > 0 ? room : 0); } const r = Math.min(38, room - 16); if (r >= 15 && Math.min(y - E.lo(x), E.hi(x) - y) > r + 4) all.push({ x, y, r }); }
    all.sort((p, q) => q.r - p.r || p.x - q.x); for (const m of all) if (!mines.some(q => Math.hypot(q.x - m.x, q.y - m.y) < q.r + m.r + 84)) mines.push(m); for (const m of mines) saws.push(BP.saw(m.x, m.y, m.r)); }
  return { saws, mines, gaps };
}
// everything he can touch. No lid where none is drawn: only where he flies or may fall upwards
function solid(P) {
  const E = BP.edges(P, ROOM), E0 = E.lo, xB = b => P.path[Math.min(P.path.length - 1, P.tickOf(b))].x, x17 = xB(17), FLY = ["ship", "ufo", "wave", "swing"], n = Math.ceil(P.path[P.path.length - 1].x / 20) + 2, need = new Uint8Array(n), mark = (a, b) => { for (let i = Math.max(0, Math.floor(a / 20)); i < n && i * 20 <= b; i++) need[i] = 1; };
  // nothing that kills is in the picture before he has said what a spike is: until then the floor lies under it
  E.lo = x => { const u = Math.max(0, Math.min(1, (x - x17 + 330) / 330)); return E0(x) - 84 * (1 - u * u * (3 - 2 * u)); };
  let was = -1e9; for (const q of P.path) if ((FLY.includes(q.mode) || q.grav < 0) && q.x > was + 15) { mark(q.x - 260, q.x + 330); was = q.x; } for (const p of P.pads) if (p.dir < 0) mark(p.x0 - 200, p.x1 + 200);
  mark(xB(286), xB(338)); // while he shows off there is no frame: the roof goes all the way
  const lid = x => !!need[Math.max(0, Math.min(n - 1, Math.round(x / 20)))], X = obstacles(P, E), P2 = Object.assign(Object.create(P), { objs: P.objs.concat(X.saws), halls: P.halls.filter(q => P.path.some(u => u.x > q.x0 && u.x < q.x1 && u.mode === "wave")) }), R = BP.solids(GD, P2, E, { ...SOLID, free: (x, y) => !(y > E.hi(x) - 60 && y > E.lo(x) + 90 && !lid(x)) }); // (a held button may carry him through the two talking chapters: saws in the open there would only be in the way)
  const quiet = R.guards.filter(g => g.x < xB(34) || g.x > xB(351) || P.gates.some(q => q.kind === "big" && g.x > q.x && g.x < q.x + 240)), objects = R.objects.filter(q => !(q.id === BP.SAW && quiet.some(g => Math.abs(g.x - q.x) < 0.6 && Math.abs(g.y - q.y) < 0.6))); return { ...R, mines: X.mines, gaps: X.gaps, objects, guards: R.guards.filter(g => !quiet.includes(g)), E, lid };
}
module.exports = { solid, layout, ROOM, SOLID, SONG, SONG_FROM, PERIOD, T0, Y0, B, PARTS, ENDB, SHIFT };
if (require.main === module) {
  const a = process.argv, vetPart = (P, part) => { const R = solid(P); return BP.vet(GD, R.objects.concat(P.FAR), P.header, P.events, { t0: P.t0, period: PERIOD, part }); };
  // the whole level's timing windows, four processes side by side -> tools/slop/windows.json (chapter 2 draws them)
  if (a.includes("--part")) { const k = +a[a.indexOf("--part") + 1]; process.stdout.write(JSON.stringify(vetPart(layout(), [k, 4]))); return; }
  if (a.includes("--windows")) { const cp = require("child_process"), done = []; for (let k = 0; k < 4; k++) cp.execFile(process.execPath, [__filename, "--part", String(k)], { windowsHide: true, maxBuffer: 1e8 }, (e, so, se) => { if (e) { console.log(se || e); process.exit(1); } done.push(JSON.parse(so)); if (done.length < 4) return;
      const bad = done.find(q => !q.clears); if (bad) { console.log("DIES", bad.why, JSON.stringify(bad.died)); process.exit(1); } const wins = done.flatMap(q => q.wins).sort((u, v) => u.b - v.b); require("fs").writeFileSync(require("path").join(__dirname, "windows.json"), JSON.stringify(wins)); console.log("clears, skips", done.flatMap(q => q.skips).join(" ") || "none", "| under 130 ms:", wins.filter(q => q.ms < 130).map(q => `${q.b}${q.up ? "^" : ""} ${q.mode} ${q.ms} (-${q.early}/+${q.late})`).join(", ")); }); return; }
  const vet = P => { const v = vetPart(P); return `clears ${v.clears} ${v.why || ""} skips ${v.skips.join(" ")} | under 130 ms: ${v.wins.filter(q => q.ms < 130).map(q => `${q.b}${q.up ? "^" : ""} ${q.mode} ${q.ms} (-${q.early}/+${q.late})`).join(", ")}`; };
  const one = i => { try { const P = layout(i == null ? {} : { only: i }), b0 = i ? Math.max(0, PARTS[i][1] - 4) : 0; console.log(i ?? "whole", "holds, rows", ((P.state().y - Y0) / B).toFixed(1), "x", Math.round(P.state().x), "presses", P.events.filter(e => e.type === "press").length, P.tight ? "tight " + JSON.stringify(P.tight) : "", a.includes("--vet") ? vet(P) : ""); void b0; } catch (e) { console.log(i ?? "whole", "from", i == null ? 0 : PARTS[i][1], e.plan ? e.message : e.stack); process.exitCode = 1; } };
  if (a.includes("--parts")) { const k = a[a.indexOf("--parts") + 1]; (k && /^\d/.test(k) ? k.split(",").map(Number) : PARTS.map((q, i) => i)).forEach(one); } else one();
}
