// tools/turnplay.js -- the PLAY of GDLM 123, the full turning tower (tools/turntower.js draws it): 160 s of Time Shaper, an ordinary run to
// the right, flown first in the real physics (lib/beatplan.js). Every change of mode stands on a change of the song.
//   node tools/turnplay.js [--parts [3,4]] [--vet]      plays it (or each section alone) and says where the plan breaks; --vet = skips and timing windows
// Rows are counted from the floor a section starts on, so a section can be changed without moving the ones after it by hand.
"use strict";
const { GD } = require("./io.js"), BP = require("../lib/beatplan.js");
const SONG = 743197, PERIOD = 0.400007, T0 = 0.0416, Y0 = 300, B = 30;
// the parts of the tower and of the song, in beats: [name, from, to]
const PARTS = [["light", 0, 128], ["tree", 128, 200], ["clock", 200, 272], ["rocket", 272, 336], ["station", 336, 400]];
const ENDB = 416;

// how early / late a press may come in the flown parts before a wall is there (lib/beatplan.js edges). The ufo has the ship's room, 9 rows and
// more: at 5.5 it was "a bit too tight" (Evgeni 2026-12-23); its falls are as steep as they come, so it needs height, not only time
const ROOM = { forkMs: { ship: 70, ufo: 130 }, forkPad: { ufo: 34 }, ms: { wave: 80, ship: 130, ufo: 190 }, slack: { ufo: { reach: 45, slack: 55 } }, decks: true };

// posts into the pockets of the halls (drawn by tools/turntower.js: nothing in his way may be invisible)
const SOLID = { thorns: { halls: true, stalk: 7, gap: 118, out: 28, deck: 340 } };

// an open room from beat b0 to b1, its walls as far out as `reach` lets them stand
const HALL = (P, b0, b1, reach) => P.halls.push({ x0: P.xAt(b0), x1: P.xAt(b1), reach });
function layout(o = {}) {
  // one section alone (o.only) starts four beats before its gate, so it can be changed in a second
  const from = o.only ? layout({ list: true })[o.only] : 0, P = BP.plan({ GD, period: PERIOD, t0: T0 - Math.max(0, from - 4) * PERIOD, y: Y0 + 15, speed: from > 272 ? "2x" : "1x", mode: "cube", name: "turning tower" }), S = () => P.state();
  const floor = () => { const s = S(), on = P.on(); return on && s.grounded ? on.y : Math.round((s.y - s.grav * 15 - Y0) / B) * B + Y0; };
  const G = (script, end, q = {}) => { P.ground(script, end, Object.assign({ base: floor() }, q)); };
  // a ceiling to come to rest on for a button still held at the gate
  const roof = (rows, secs = 0.5, after = -40) => { const x = S().x; P.pad(x + after, x + secs * P.speedNow, floor() + S().grav * rows * B, -S().grav, { b: P.beatNow(), roof: true }); };
  // the same for a change of size in the middle of a script: whoever holds or taps there comes to rest on the other side
  const across = (b, rows, secs = 0.55) => { const p = P.path[P.tickOf(b)], y = p.y - p.grav * (p.mini ? 9 : 15); P.pad(p.x - 50, p.x + secs * P.speedNow, y + p.grav * rows * B, -p.grav, { b, roof: true }); };
  // (rows of the way, and of the decks in `lands`, are counted from where he is when it starts)
  const line = (way, q = {}, y = S().y) => Object.assign({ way: way.map(([b, r]) => [b, y + r * B]), tol: 24, amp: 210, gap: 0.5 }, q, q.lands ? { lands: q.lands.map(([a, c, r, gap = 64]) => [a, c, y + r * B + (S().grav < 0 ? 15 - gap : -15), gap]) } : {});
  const fly = (kind, b1, way, q) => P.fly(kind, b1, line(way, q)), fork = (kind, b1, main, other, q) => P.fork(kind, b1, line(main, Object.assign({ endY: 3, endV: 1 }, q)), line(other, Object.assign({ endY: 3, endV: 1 }, q)));
  const SECTIONS = [
    [0, () => {
    // ---- THE LIGHTHOUSE, morning. A quiet start, up the first steps
    G([[4, "jump", { y: 1 }], [6, "jump", { y: 1, spikes: 1 }], [8, "jump", { y: 3 }], [9.5, "jump", { y: 4 }], [11, "jump"], [11.75, "yellow", { y: 6 }], [13.5, "jump", { y: 6, spikes: 1 }], [15, "fall", { y: 4 }], [16, "jump", { y: 5 }],
      [17.5, "pad", { y: 9 }], [19.5, "jump", { y: 9, spikes: 2 }], [21, "jump", { y: 10 }], [22.5, "fall", { y: 8 }], [23.5, "jump"], [24, "dash", { hold: 1.25, y: 9 }], [26.5, "jump", { y: 10 }], [28, "jump", { y: 10, spikes: 1 }], [29.5, "jump", { y: 12 }]], 32);
    // the beat comes in: a ball between two rails
    P.gate("ball", 32); roof(4);
    G([[33, "jump", { y: 4 }], [34, "jump", { y: 2 }], [35.5, "fall", { y: 0 }], [36.5, "jump", { y: 4 }], [37.5, "jump", { y: 1 }], [38.5, "jump", { y: 4 }], [39.5, "fall", { y: 6 }], [40.5, "jump", { y: 2 }], [41.5, "jump"], [42, "blue", { y: 2 }], [43.5, "jump", { y: 6 }], [44.5, "jump", { y: 3 }],
      [45.5, "jump", { y: 6 }], [46.5, "fall", { y: 8 }], [48, "jump", { y: 4 }], [49, "jump", { y: 8 }], [50, "jump", { y: 5 }], [51, "jump"], [51.5, "yellow", { y: 9 }], [53, "jump", { y: 5 }], [54, "jump", { y: 8 }], [55, "fall", { y: 10 }], [56, "jump", { y: 7 }], [57, "fall", { y: 5 }], [58, "jump", { y: 9 }], [59, "jump", { y: 6 }], [60, "jump", { y: 10 }], [61.5, "jump", { y: 6 }]], 64);
    // out on the wing of a gull
    }],
    [64, () => { P.gate("ship", 64);
    // round the masts of the mills, down onto a loft he has to land on, then over or under the big mill, and one more loft
    fly("ship", 75.5, [[64, 0], [65.5, 2.5], [67, 0], [69, 4.5], [70.5, 1], [72, 4], [73.4, 1], [75.5, 1]], { hall: true, lands: [[73.75, 75, 1]] });
    fork("ship", 84, [[75.5, 0], [77.2, 2.8], [78.7, 4], [81, 4], [82.5, 2.4], [84, 0]], [[75.5, 0], [77.2, -2.8], [78.7, -4], [81, -4], [82.5, -2.4], [84, 0]]);
    // the middle of a long flight hangs upside down for a phrase (Evgeni 2026-12-27: "we could have a reverse in the middle there" in the
    // ships and the ufo; "no reverse in the wave ... a bit too hard")
    fly("ship", 85.5, [[84, 0], [85.5, 0]], { endV: 1, quiet: 1 }); P.gate("up", 85.5);
    fly("ship", 93.5, [[85.5, 0], [87.3, 3], [89, 0], [90.7, 3.5], [92.3, 0], [93.5, 0]], { hall: true, endV: 1, quiet: 1 }); P.gate("down", 93.5);
    fly("ship", 96, [[93.5, 0], [94.7, 1], [96, 1]], { endV: 2, quiet: 1 });
    // robot: short hops and long ones, up to the lamp
    }],
    [96, () => { P.gate("robot", 96);
    G([[96.3, "fall", { y: -2 }], [97.5, "jump", { y: -1, hold: 0.25 }], [99.5, "jump", { y: 1, hold: 0.5 }], [101.5, "jump", { y: 2, hold: 0.25 }], [103, "fall", { y: 0 }], [104, "jump", { y: 1, hold: 0.55 }], [106, "jump", { y: 1, hold: 0.25, spikes: 1 }], [107.5, "jump", { hold: 0.2 }], [108.25, "yellow", { y: 3 }],
      [110, "jump", { y: 5, hold: 0.55 }],
      // under the bridge: the same hops upside down, for a whole phrase of the song
      [111.75, "up", { y: 10 }], [114, "jump", { y: 10, hold: 0.25, spikes: 1 }], [115.5, "jump", { y: 8, hold: 0.55 }], [117.25, "fall", { y: 10 }], [118.5, "jump", { y: 9, hold: 0.3 }], [120, "jump", { y: 9, hold: 0.25, spikes: 1 }], [121.5, "jump", { hold: 0.2 }], [122.25, "yellow", { y: 7 }], [124, "jump", { y: 7, hold: 0.25, spikes: 1 }],
      [125.75, "down", { y: 3 }]], 128);
    // ---- THE TREE, golden evening. The song goes quiet: up the great tree on foot, from bough to bough. The same three steps come back higher each
    // time (hop, hop, a mushroom throws him up), once he hangs under a bough and runs on its under side
    }],
    [128, () => { P.gate("cube", 128);
    G([[128.3, "fall", { y: -2 }], [130, "jump", { y: -1 }], [132, "jump", { y: 1 }], [133.5, "pad", { y: 5 }], [135.5, "jump", { y: 5, spikes: 1 }], [137, "jump", { y: 6 }], [138.5, "jump", { y: 8 }], [140, "pad", { y: 12 }], [142, "jump", { y: 12, spikes: 1 }],
      [143.5, "jump"], [144, "blue", { y: 16 }], [145.5, "jump", { y: 15 }], [147, "jump", { y: 15, spikes: 1 }], [148.5, "jump"], [149, "blue", { y: 11 }], [151, "jump", { y: 12 }], [152.5, "pad", { y: 16 }], [154.5, "jump", { y: 16, spikes: 1 }], [156, "jump"], [156.75, "yellow", { y: 18 }], [158.5, "jump", { y: 19 }]], 160);
    // ufo: from lantern to lantern, wide open
    }],
    [160, () => { P.gate("ufo", 160, { floor: 290 }); HALL(P, 159, 166.4, 260);
    // his deck runs on under the gate and the walls stand far off: a late or clumsy way in comes down on wood and hops on (Evgeni 2026-12-27: "even if you
    // jump there a bit awkwardly, you still can save yourself"). The gravity turns only once he has flown two bars
    fly("ufo", 165.5, [[160, 0], [161.5, 1.5], [163.5, 1], [165.5, 0]], { tol: 30, gap: 1, endV: 1, quiet: 1 }); P.gate("up", 165.5);
    fly("ufo", 173, [[165.5, 0], [167, 1], [169, 1], [171, 1], [173, 1]], { tol: 30, gap: 1, hall: true, lands: [[171.25, 172.5, 1, 76]] }); P.gate("down", 173);
    fork("ufo", 180, [[173, 0], [174.5, 2.7], [176, 5], [177.5, 5], [178.6, 2.7], [180, 0]], [[173, 0], [174.5, -2.7], [176, -5], [177.5, -5], [178.6, -2.7], [180, 0]], { tol: 26, gap: 1, amp: 260, endV: 0.3, endY: 2 });
    fly("ufo", 184, [[180, 0], [182, 1.5], [184, 0]], { tol: 40, gap: 1, endV: 1, quiet: 1.75 });
    // mushrooms throw him up to the bells
    }],
    [184, () => { P.gate("cube", 184);
    // the picture turns round here: he lands on a long flat step and nothing is asked for three beats
    G([[184.3, "fall", { y: -2 }], [187, "jump", { y: -1 }]], 188.6); P.speed("2x", 188.6);
    G([[189.5, "pad", { y: 4 }], [191.25, "jump", { y: 4, spikes: 2 }], [192.5, "jump"], [193, "dash", { hold: 1.25, y: 4 }], [195.5, "jump", { y: 5 }], [197, "jump", { y: 5, spikes: 1 }], [198.5, "jump", { y: 6 }]], 200, { tail: 60 });
    // ---- THE CLOCK, dusk. Tick, tock: a spider between two rails
    }],
    [200, () => { P.speed("1x", 199.5); P.gate("spider", 200); roof(5, 0.85);
    // (off a ledge and into an orb: one hops him on, the blue one sends him to the other rail)
    G([[201, "jump", { y: 5 }], [202, "jump", { y: 1 }], [203, "fall", { y: 0 }], [204, "jump", { y: 5 }], [205, "jump", { y: 2 }], [206, "fall"], [206.5, "yellow", { y: 2 }], [208, "jump", { y: 7 }], [209, "jump", { y: 3 }], [210, "fall"], [210.5, "blue", { y: 7 }], [212, "jump", { y: 4 }], [213, "jump", { y: 8 }], [214, "fall", { y: 9 }], [215, "jump", { y: 5 }],
      [216, "jump", { y: 9 }], [217, "jump", { y: 6 }], [218, "fall"], [218.5, "yellow", { y: 6 }], [220, "jump", { y: 11 }], [221, "jump", { y: 7 }], [222, "fall"], [222.5, "yellow", { y: 7 }], [224, "jump", { y: 11 }], [225, "jump", { y: 8 }], [226, "jump", { y: 12 }], [227, "fall", { y: 13 }], [228, "jump", { y: 9 }], [229, "jump", { y: 12 }], [230, "jump", { y: 8 }]], 232);
    // between the teeth of the wheels
    }],
    [232, () => { P.gate("wave", 232, { slide: 232.75 });
    P.wave([[232.75, "s"], [234, "u"], [235, "d"], [236, "u"], [236.75, "d"], [237.5, "u"], [238.5, "d"], [239.5, "s"], [241, "u"], [241.75, "d"], [242.5, "u"], [243.25, "d"], [244.5, "u"], [245.5, "d"], [246.5, "u"], [247.25, "s"],
      [248.5, "d"], [249.25, "u"], [250, "d"], [250.75, "u"], [252, "d"], [253.25, "u"], [254, "d"], [254.75, "u"], [256, "d"], [257, "u"], [258, "d"], [258.75, "u"], [259.5, "d"], [260.5, "u"], [261.25, "d"], [262, "u"], [262.75, "d"], [264, "u"]], { release: false });
    // the song holds its breath: three, two, one
    }],
    [264, () => { P.gate("cube", 264);
    // and turns back: the same long step
    G([[264.3, "fall", { y: -2 }], [267, "jump", { y: -1 }], [268.5, "jump", { y: 0 }], [270, "jump", { y: 1 }]], 272);
    // ---- THE ROCKET, night. The drop, twice as fast
    }],
    [272, () => { P.speed("2x", 272);
    // (the ceiling after the first blue orb is far off: near it a normal tap is still down when he lands there, and he jumps again)
    G([[273, "jump", { y: 1 }], [274.5, "jump", { y: 1, spikes: 1 }], [276, "jump"], [276.75, "yellow", { y: 3 }], [278.5, "jump", { y: 4 }], [280, "jump"], [280.5, "blue", { y: 11 }], [282, "jump", { y: 10 }], [283.5, "jump"], [284, "blue", { y: 6 }], [285.5, "jump", { y: 6, spikes: 1 }], [287, "pad", { y: 10 }],
      [289, "jump", { y: 10, spikes: 2 }], [290.5, "jump"], [291, "dash", { hold: 1.5, y: 10 }], [294, "jump", { y: 11 }], [295.5, "jump"], [296.25, "yellow", { y: 13 }], [298, "jump", { y: 13, spikes: 1 }], [299.5, "jump"], [300, "dash", { hold: 1.5, y: 13 }], [302.75, "jump", { y: 14 }]], 304);
    }],
    [304, () => { P.gate("ball", 304); roof(4);
    G([[305, "jump", { y: 4 }], [306, "jump", { y: 0 }], [307, "jump", { y: 4 }], [308, "fall", { y: 5 }], [309, "jump", { y: 1 }], [310, "jump"], [310.5, "yellow", { y: 5 }], [312.5, "jump", { y: 1 }], [313.5, "jump", { y: 5 }], [314.5, "jump", { y: 2 }], [315.25, "fall", { y: 1 }], [316, "jump", { y: 5 }], [317.25, "fall", { y: 6 }], [318.5, "jump", { y: 2 }],
      [320, "mini"], [321, "jump", { y: 5 }], [322, "jump", { y: 2 }], [323, "jump", { y: 5 }], [323.75, "fall", { y: 6 }], [324.5, "jump", { y: 3 }], [325.5, "jump", { y: 6 }], [326.5, "jump", { y: 3 }], [327.5, "jump", { y: 6 }], [328.5, "jump", { y: 3 }], [329.25, "fall", { y: 2 }], [330, "jump", { y: 5 }], [331, "jump", { y: 2 }], [332, "jump", { y: 5 }], [333.25, "big"], [334.5, "jump", { y: 1 }]], 336); across(320, 3); across(333.25, 4);
    // ---- THE STATION, among the stars
    }],
    [336, () => { P.gate("ship", 336);
    // down onto a dock, out again, small through the pipes; under or over the wheel
    fly("ship", 340, [[336, 0], [337.5, 3], [339, 1], [340, 1]], { hall: true, endV: 1, quiet: 1 }); P.gate("up", 340);
    fly("ship", 348, [[340, 0], [341.3, 2], [342.6, 1], [344.2, 1], [346, -2], [348, 0]], { hall: true, lands: [[342.75, 344.25, 1]], endV: 1, quiet: 1 }); P.gate("down", 348);
    fly("ship", 352, [[348, 0], [349.7, 2.5], [352, 1]], { release: false }); P.gate("mini", 352);
    fly("ship", 356, [[352, 0], [353.5, -2], [355, 1], [356, 0]], {}); fork("ship", 364, [[356, 0], [357.5, 3], [359, 5], [361.4, 5], [362.8, 1.5], [364, 0]], [[356, 0], [357.5, -3], [359, -5], [361.4, -5], [362.8, -1.5], [364, 0]]);
    fly("ship", 368, [[364, 0], [366, 4], [368, 1]], { endV: 2, quiet: 1.25 }); P.gate("big", 368);
    }],
    [368, () => { P.gate("spider", 368.6);
    // the roof over this gate begins only where he is a spider: over the gate its front stood in the way of the ship that comes down there (Evgeni 2026-12-27: "that block in the transition ... on the top. I hit it like 4 times")
    roof(5, 0.85, 97);
    G([[369, "fall", { y: -4 }], [370, "jump", { y: 5 }], [371.5, "jump", { y: -1 }], [372.5, "jump", { y: 4 }], [373.5, "fall", { y: 5 }], [374.5, "jump", { y: 1 }], [375.5, "jump", { y: 5 }], [376.5, "jump", { y: 2 }], [377.5, "jump", { y: 6 }], [378.5, "fall", { y: 7 }], [379.5, "jump", { y: 3 }], [380.5, "jump", { y: 7 }], [381.5, "jump", { y: 3 }]], 384);
    }],
    [384, () => { P.gate("cube", 384);
    G([[385, "jump", { y: 1 }], [386.5, "jump", { y: 1, spikes: 1 }], [388, "jump"], [388.75, "yellow", { y: 3 }], [390.5, "jump", { y: 4 }], [392, "jump"], [392.5, "dash", { hold: 1.5, y: 4 }], [395, "jump", { y: 5 }], [396.5, "pad", { y: 9 }],
      // the clicks are over but for three slow steps up, while time runs back past him (Evgeni 2026-12-27: "the whole reverse to be a bit slower ... we have space there")
      [400, "jump", { y: 10 }], [403, "jump", { y: 11 }], [406, "jump", { y: 12 }]], ENDB, { tail: 420 });
    P.upTo(P.tickOf(ENDB + 0.6));
    }],
  ];
  if (o.list) return SECTIONS.map(q => q[0]);
  try { SECTIONS.forEach(([b0, play], i) => { if (o.only != null && i !== o.only) return; if (o.only != null && i) { P.upTo(12); P.ground([], b0); P.upTo(P.tickOf(b0) - 6); } play(); }); } catch (e) { Object.defineProperty(e, "P", { value: P }); throw e; }
  return tidy(P);
}

// after the run is flown: two surfaces of one height with a small hole between them become one (Evgeni 2026-12-27: "there's like a gap on the
// upper structure"), and where a flight ends the platform he comes down on begins under the gate, with a pier below it down to the wall, so
// the only way through is over the platform ("I want to avoid the ship trying to somehow fly from below")
function tidy(P) {
  const flies = m => ["ship", "ufo", "wave", "swing"].includes(m), put = (p, x0, x1) => P.objs.push(...BP.strip(x0, x1, p.y, p.dir, p.slide)); P.piers = [];
  for (const a of P.pads) if (!a.slide && !a.land) { const n = P.pads.filter(q => q !== a && !q.slide && !q.land && q.dir === a.dir && Math.abs(q.y - a.y) < 1 && q.x0 > a.x1 + 0.5 && q.x0 - a.x1 < 75).sort((u, v) => u.x0 - v.x0)[0]; if (!n) continue; if (P.path.some(q => q.x > a.x1 - 15 && q.x < n.x0 + 15 && (q.y - a.y) * a.dir < 5)) continue; put(a, a.x1 - 30, n.x0 + 30); a.x1 = n.x0; }
  for (const g of P.gates) if (flies(g.mode) && !flies(g.kind) && g.kind !== "big" && g.kind !== "mini") {
    const p = P.pads.filter(q => q.dir > 0 && !q.slide && q.x0 > g.x - 60 && q.x0 < g.x + 160 && q.y < g.y).sort((u, v) => u.x0 - v.x0)[0]; if (!p) continue;
    const x0 = Math.min(g.x, ...P.gates.filter(q => Math.abs(q.x - g.x) < 130 && q.kind === "big").map(q => q.x)) - 46; if (x0 < p.x0) { put(p, x0, p.x0 + 30); p.x0 = x0; } P.piers.push({ x: p.x0, y: p.y - 90, pad: p, gate: g }); }
  return P;
}
module.exports = { layout, ROOM, SOLID, SONG, PERIOD, T0, Y0, B, PARTS, ENDB };
if (require.main === module) {
  const a = process.argv, vet = P => { const E = BP.edges(P, ROOM), v = BP.vet(GD, BP.solids(GD, P, E, SOLID).objects.concat(P.FAR), P.header, P.events, { t0: P.t0, period: PERIOD }); return `clears ${v.clears} ${v.why || ""} skips ${v.skips.join(" ")} | under 130 ms: ${v.wins.filter(q => q.ms < 130).map(q => `${q.b}${q.up ? "^" : ""} ${q.mode} ${q.ms} (-${q.early}/+${q.late})`).join(", ")}`; };
  const one = i => { try { const P = layout(i == null ? {} : { only: i }); console.log(i ?? "whole", "holds, rows", ((P.state().y - Y0) / B).toFixed(1), "x", Math.round(P.state().x), "presses", P.events.filter(e => e.type === "press").length, P.tight ? "tight " + JSON.stringify(P.tight) : "", a.includes("--vet") ? vet(P) : ""); } catch (e) { console.log(i ?? "whole", "from", i == null ? 0 : layout({ list: true })[i], e.plan ? e.message : e.stack); process.exitCode = 1; } };
  if (a.includes("--parts")) { const k = a[a.indexOf("--parts") + 1]; (k && /^\d/.test(k) ? k.split(",").map(Number) : layout({ list: true }).map((q, i) => i)).forEach(one); } else one();
}
