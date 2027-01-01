// tools/spectrum/play.js -- the PLAY of GDLM 138, the new Rainbow Road (tools/spectrum/build.js draws it): 130 s of Wishful from its 36th beat, flown first in
// the real physics (lib/beatplan.js). The song has exactly seven parts of 32 beats between its break and its outro: one colour each.
//   node tools/spectrum/play.js [--parts [3,4]] [--vet]      plays it (or each section alone) and says where the plan breaks; --vet = skips and timing windows
"use strict";
const { GD } = require("../io.js"), BP = require("../../lib/beatplan.js");
const SONG = 664389, PERIOD = 0.50704, T0 = 0.252, SONG_FROM = 0.329 + 36 * PERIOD - T0, Y0 = 300, B = 30;
// [name, from, to] in beats of the level (0 = beat 36 of the song)
const PARTS = [["grey", 0, 20], ["red", 20, 52], ["orange", 52, 84], ["yellow", 84, 116], ["green", 116, 148], ["blue", 148, 180], ["indigo", 180, 212], ["violet", 212, 244], ["road", 244, 260]], ENDB = 258.6;
const ROOM = { forkMs: { ship: 70 }, ms: { wave: 84, ship: 108, swing: 116 }, slack: { swing: { reach: 55, slack: 18 }, wave: { reach: 34, slack: 10 } }, decks: true };
const SOLID = { thorns: { halls: true, stalk: 7, gap: 116, out: 24, deck: 300 }, guards: { past: 1 } };

function layout(o = {}) {
  const from = o.only ? PARTS[o.only][1] : 0, P = BP.plan({ GD, period: PERIOD, t0: T0 - Math.max(0, from - 4) * PERIOD, y: Y0 + 15, speed: "1x", mode: "cube", name: "spectrum" }), S = () => P.state();
  const floor = () => { const s = S(), on = P.on(); return on && s.grounded ? on.y : Math.round((s.y - s.grav * 15 - Y0) / B) * B + Y0; };
  const G = (script, end, q = {}) => { P.ground(script, end, Object.assign({ base: floor() }, q)); };
  const roof = (rows, secs = 0.5, after = -40) => { const x = S().x; P.pad(x + after, x + secs * P.speedNow, floor() + S().grav * rows * B, -S().grav, { b: P.beatNow(), roof: true }); };
  const across = (b, rows, secs = 0.55) => { const p = P.path[P.tickOf(b)], y = p.y - p.grav * (p.mini ? 9 : 15); P.pad(p.x - 50, p.x + secs * P.speedNow, y + p.grav * rows * B, -p.grav, { b, roof: true }); };
  const line = (way, q = {}, y = S().y) => Object.assign({ way: way.map(([b, r]) => [b, y + r * B]), tol: 26, amp: 210, gap: 0.5, cost: 0.6 }, q, q.lands ? { lands: q.lands.map(([a, c, r, gap = 64]) => [a, c, y + r * B + (S().grav < 0 ? 15 - gap : -15), gap]) } : {});
  const fly = (kind, b1, way, q) => P.fly(kind, b1, line(way, q)), fork = (kind, b1, main, other, q) => P.fork(kind, b1, line(main, Object.assign({ endY: 3, endV: 1 }, q)), line(other, Object.assign({ endY: 3, endV: 1 }, q)));
  const SECTIONS = [() => {
    // ---- GREY. A world without colour and a beam of white light. Slow steps, then a dash through the glass, let go on the drop
    G([[4, "jump", { y: 1 }], [6, "jump", { y: 1, spikes: 1 }], [8, "jump", { y: 3 }], [10, "jump", { y: 4 }], [11.5, "jump"], [12.25, "yellow", { y: 6 }], [14, "jump", { y: 6, spikes: 1 }], [15.5, "jump", { y: 7 }], [17.5, "jump"], [18, "dash", { hold: 2, y: 7 }]], 21.2);
  }, () => {
    // ---- RED: paper that folds. Cube; the same figure comes back higher, then twice as fast
    G([[22, "jump", { y: 1 }], [23, "jump", { y: 3 }], [24, "jump", { y: 3, spikes: 1 }], [25.5, "jump"], [26, "yellow", { y: 5 }], [27.25, "fall", { y: 3 }],
      [28, "jump", { y: 4 }], [29, "jump", { y: 6 }], [30, "jump", { y: 6, spikes: 2 }], [31.5, "jump"], [32, "blue", { y: 10 }], [33, "jump", { y: 9 }], [34, "jump", { y: 9, spikes: 1 }], [35, "jump"], [35.5, "blue", { y: 5 }]], 36.6);
    P.speed("2x", 36.7);
    G([[38, "jump", { y: 1 }], [39, "jump", { y: 3 }], [40, "jump", { y: 3, spikes: 1 }], [41.5, "jump"], [42, "dash", { hold: 1, y: 3 }], [44, "jump", { y: 4 }], [45, "jump", { y: 6 }], [46, "jump", { y: 6, spikes: 2 }], [47, "pad", { y: 10 }], [48.5, "jump", { y: 10, spikes: 1 }], [49.5, "fall", { y: 8 }], [50.25, "jump", { y: 8 }]], 51.5);
  }, () => {
    // ---- ORANGE: wheels. A robot on top of a sun that rolls under him, then inside a wheel that turns round him
    P.speed("1x", 51.5); P.gate("robot", 52);
    G([[53.25, "jump", { y: 0, hold: 0.2, spikes: 1 }], [55, "jump", { y: 2, hold: 0.45 }], [56.25, "fall", { y: 0 }], [57.5, "jump", { y: 1, hold: 0.25 }], [58.5, "jump", { y: 3, hold: 0.45 }], [59.75, "fall", { y: 0 }], [61, "jump", { y: 0, hold: 0.5, spikes: 3 }],
      [62.5, "jump", { hold: 0.2 }], [63.1, "yellow", { y: 3 }], [64.75, "fall", { y: 1 }], [66, "jump", { y: 0, hold: 0.25 }]], 68, { win: 1.15 });
    G([[69.5, "jump", { y: 0, hold: 0.2, spikes: 1 }], [71, "jump", { y: 2, hold: 0.45 }], [72.5, "jump", { y: 3, hold: 0.25 }], [73.75, "fall", { y: 0 }], [75, "jump", { hold: 0.35 }], [75.7, "blue", { y: 7 }], [77, "jump", { y: 7, hold: 0.2, spikes: 1 }], [78.25, "jump", { hold: 0.3 }], [78.9, "blue", { y: 0 }],
      [80.25, "jump", { y: 2, hold: 0.45 }], [81.5, "jump", { y: 2, hold: 0.2, spikes: 1 }], [82.75, "fall", { y: 0 }]], 84, { win: 1.15 });
  }, () => {
    // ---- YELLOW: honeycomb. A ball from cell to cell, then small
    P.gate("ball", 84); roof(4);
    G([[85, "jump", { y: 4 }], [86, "jump", { y: 1 }], [87, "jump", { y: 4 }], [88, "fall", { y: 6 }], [89, "jump", { y: 2 }], [90, "jump", { y: 5 }], [91, "jump"], [91.5, "yellow", { y: 2 }], [93, "jump", { y: 6 }], [94, "jump", { y: 3 }], [95, "jump", { y: 7 }], [96, "fall", { y: 8 }], [97, "jump", { y: 4 }], [98, "jump", { y: 7 }], [99, "jump", { y: 4 }],
      [100, "mini"], [101, "jump", { y: 7 }], [102, "jump", { y: 4 }], [102.75, "jump", { y: 7 }], [103.5, "jump", { y: 4 }], [104.5, "fall", { y: 3 }], [105.25, "jump", { y: 6 }], [106, "jump", { y: 3 }], [107, "jump", { y: 6 }], [108, "fall", { y: 7 }], [109, "jump", { y: 4 }], [110, "jump", { y: 7 }], [110.75, "jump", { y: 4 }], [111.5, "jump", { y: 7 }], [112.5, "jump", { y: 4 }],
      [113.5, "big"], [114.75, "jump", { y: 8 }]], 116); across(100, 3); across(113.5, 4);
  }, () => {
    // ---- GREEN: a great snake. Through its loops, over or under it, down on its back
    P.gate("ship", 116);
    fly("ship", 125, [[116, 0], [118, 2.6], [120, -0.5], [121.5, 1.5], [122.8, 0], [124.2, 0], [125, 0.5]], { hall: true, lands: [[122.75, 124, 0, 74]] });
    fork("ship", 133, [[125, 0], [126.5, 3], [128, 4.2], [129.5, 4], [131, 2], [132.2, 0], [133, 0]], [[125, 0], [126.5, -3], [128, -4.2], [129.5, -4], [131, -2], [132.2, 0], [133, 0]], { endY: 1 });
    fly("ship", 135, [[133, 0], [134, 0], [135, 0]], { endV: 1, quiet: 1 }); P.gate("up", 135);
    fly("ship", 142, [[135, 0], [136.75, 1.5], [138.4, 0.5], [140, 0.5], [142, 0]], { hall: true, lands: [[138.25, 139.6, 0.5, 78]], endV: 1, quiet: 1 }); P.gate("down", 142);
    fly("ship", 148, [[142, 0], [143.5, 2.5], [145, 0], [146.5, 2], [148, 1]], { hall: true, endV: 2, quiet: 1 });
  }, () => {
    // ---- BLUE: the sea, the song's long breath. He is the wave: wide swells, a glide on the crests
    P.gate("wave", 148, { slide: 149 });
    P.wave([[149, "s"], [151, "u"], [152, "d"], [153, "u"], [154, "d"], [155, "u"], [157, "d"], [158, "s"], [160, "u"], [161, "d"], [162, "u"], [163, "d"], [164, "u"], [166, "d"], [167, "u"], [168, "d"], [169, "u"], [170, "s"], [172, "d"], [173, "u"], [174, "d"], [175, "u"], [176, "d"], [177, "u"], [178.25, "d"], [180, "s"]], { release: true });
    // room over what he slides on: a button pressed there a moment too long must not be the end of him
    for (const p of P.pads) if (p.slide) P.halls.push({ x0: p.x0 - 90, x1: p.x1 + 50, reach: 95 });
  }, () => {
    // ---- INDIGO: the night. A spider draws the lines from star to star
    if (!o.only) P.setOn(P.pads[P.pads.length - 1]);   // (the slide he comes in on)
    P.gate("spider", 180); roof(4.8, 0.85); P.upTo(P.tickOf(180.25));
    G([[180.6, "jump", { y: 4 }], [181.75, "jump", { y: 0 }], [183, "fall", { y: -2 }], [184, "jump", { y: 3 }], [185, "jump", { y: -1 }], [186, "jump", { y: 4 }], [187, "jump", { y: 1 }], [188, "fall"], [188.5, "yellow", { y: 0, dx: 9 }], [190, "jump", { y: 5 }], [191, "jump", { y: 1 }], [192, "fall"], [192.5, "blue", { y: 5 }], [194, "jump", { y: 2 }], [195, "jump", { y: 6 }]], 196);
    P.speed("2x", 196);
    G([[197, "jump", { y: -4 }], [198, "jump", { y: 0 }], [199, "jump", { y: -4 }], [200, "fall", { y: -5 }], [201, "jump", { y: -1 }], [202, "jump", { y: -5 }], [203, "fall"], [203.4, "yellow", { y: -5 }], [205, "jump", { y: -1 }], [206, "jump", { y: -5 }], [207, "jump", { y: -2 }], [208, "fall", { y: -1 }], [209, "jump", { y: -5 }], [210, "jump", { y: -1 }], [211, "jump", { y: -5 }]], 211.6);
  }, () => {
    // ---- VIOLET: a cave of crystals. A swing between them, then on foot under the roof
    P.speed("1x", 211.6); P.gate("swing", 212);
    fly("swing", 228, [[212, 0], [213.5, 3], [215.5, 6], [218, -1], [220, 4], [222, 0], [224, 4], [226, 1], [228, 1]], { tol: 60, amp: 300, gap: 1, cost: 1.2, endV: 1, endY: 12, endGrav: 1, quiet: 0.75, hall: 150 });
    P.gate("cube", 228);
    G([[228.4, "fall", { y: -3 }], [230, "jump"], [230.5, "blue", { y: 4 }], [231.75, "jump", { y: 3 }], [233, "jump", { y: 3, spikes: 1 }], [234, "jump", { y: 1 }], [235, "jump"], [235.75, "yellow", { y: 0 }], [237.25, "jump", { y: -1 }], [238.25, "jump", { y: -1, spikes: 1 }], [239.5, "jump"], [240, "blue", { y: -5 }], [241.5, "jump", { y: -4 }], [242.5, "jump", { y: -4, spikes: 1 }]], 244);
  }, () => {
    // ---- THE ROAD: seven steps, one of each colour, and the ride down the whole of it
    P.speed("2x", 244);
    G([[245, "jump", { y: 1 }], [246, "jump", { y: 2 }], [247, "jump", { y: 3 }], [248, "jump", { y: 4 }], [249, "jump", { y: 5 }], [250, "jump", { y: 6 }], [251, "jump", { y: 7 }], [252, "jump"], [252.5, "dash", { hold: 3.5, y: 7 }]], ENDB, { tail: 420 });
    P.upTo(P.tickOf(ENDB + 0.4));
  }];
  try { SECTIONS.forEach((play, i) => { if (o.only != null && i !== o.only) return; if (o.only) { P.upTo(12); P.ground([], PARTS[i][1]); P.upTo(P.tickOf(PARTS[i][1]) - 6); } play(); }); } catch (e) { Object.defineProperty(e, "P", { value: P }); throw e; }
  return tidy(P);
}
// two surfaces of one height with a small hole between them become one; where a flight ends on a platform, that platform begins under the gate, with a pier
// below it down to the wall, so the only way on is over it (both from tools/turnplay.js)
function tidy(P) {
  const flies = m => ["ship", "ufo", "wave", "swing"].includes(m), put = (p, x0, x1) => P.objs.push(...BP.strip(x0, x1, p.y, p.dir, p.slide)); P.piers = [];
  for (const a of P.pads) if (!a.slide && !a.land) { const n = P.pads.filter(q => q !== a && !q.slide && !q.land && q.dir === a.dir && Math.abs(q.y - a.y) < 1 && q.x0 > a.x1 + 0.5 && q.x0 - a.x1 < 75).sort((u, v) => u.x0 - v.x0)[0]; if (!n) continue; if (P.path.some(q => q.x > a.x1 - 15 && q.x < n.x0 + 15 && (q.y - a.y) * a.dir < 5)) continue; put(a, a.x1 - 30, n.x0 + 30); a.x1 = n.x0; }
  for (const g of P.gates) if (flies(g.mode) && !flies(g.kind) && !["big", "mini", "up", "down"].includes(g.kind) && !g.speed) {
    const p = P.pads.filter(q => q.dir > 0 && !q.slide && q.x0 > g.x - 60 && q.x0 < g.x + 160 && q.y < g.y).sort((u, v) => u.x0 - v.x0)[0]; if (!p) continue;
    const x0 = g.x - 46; if (x0 < p.x0) { put(p, x0, p.x0 + 30); p.x0 = x0; } P.piers.push({ x: p.x0, y: p.y - 90, pad: p, gate: g }); }
  return P;
}
module.exports = { layout, ROOM, SOLID, SONG, SONG_FROM, PERIOD, T0, Y0, B, PARTS, ENDB };
if (require.main === module) {
  const a = process.argv, vet = P => { const E = BP.edges(P, ROOM), R = BP.solids(GD, P, E, SOLID), v = BP.vet(GD, R.objects.concat(P.FAR), P.header, P.events, { t0: P.t0, period: PERIOD }); return `clears ${v.clears} ${v.why || ""} skips ${v.skips.join(" ")} | ways ${JSON.stringify(BP.ways(GD, R.objects.concat(P.FAR), P.header, P))} | under 130 ms: ${v.wins.filter(q => q.ms < 130).map(q => `${q.b}${q.up ? "^" : ""} ${q.mode} ${q.ms} (-${q.early}/+${q.late})`).join(", ")}`; };
  const one = i => { try { const P = layout(i == null ? {} : { only: i }), off = i ? Math.max(0, PARTS[i][1] - 4) : 0; void off; console.log(i ?? "whole", "holds, rows", ((P.state().y - Y0) / B).toFixed(1), "x", Math.round(P.state().x), "presses", P.events.filter(e => e.type === "press").length, P.tight ? "tight " + JSON.stringify(P.tight) : "", a.includes("--vet") ? vet(P) : ""); } catch (e) { console.log(i ?? "whole", "from", i == null ? 0 : PARTS[i][1], e.plan ? e.message : e.stack); process.exitCode = 1; } };
  if (a.includes("--parts")) { const k = a[a.indexOf("--parts") + 1]; (k && /^\d/.test(k) ? k.split(",").map(Number) : PARTS.map((q, i) => i)).forEach(one); } else one();
}
