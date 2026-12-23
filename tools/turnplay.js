// tools/turnplay.js -- the PLAY of GDLM 123, the full turning tower (tools/turntower.js draws it): 160 s of Time Shaper, an ordinary run to
// the right, flown first in the real physics (lib/beatplan.js). Every change of mode stands on a change of the song.
//   node tools/turnplay.js [--parts [3,4]] [--vet]      plays it (or each section alone) and says where the plan breaks; --vet = skips and timing windows
// Rows are counted from the floor a section starts on, so a section can be changed without moving the ones after it by hand.
"use strict";
const { GD } = require("./io.js"), BP = require("../lib/beatplan.js");
const SONG = 743197, PERIOD = 0.400007, T0 = 0.0416, Y0 = 300, B = 30;
// the parts of the tower and of the song, in beats: [name, from, to]
const PARTS = [["light", 0, 128], ["tree", 128, 200], ["clock", 200, 272], ["rocket", 272, 336], ["station", 336, 400]];
const ENDB = 400;

// how early / late a press may come in the flown parts before a wall is there (lib/beatplan.js edges). The ufo has the ship's room, 9 rows and
// more: at 5.5 it was "a bit too tight" (Evgeni 2026-12-23); its falls are as steep as they come, so it needs height, not only time
const ROOM = { ms: { wave: 80, ship: 104, ufo: 190 }, slack: { ufo: { reach: 45, slack: 55 } } };

function layout(o = {}) {
  // one section alone (o.only) starts four beats before its gate, so it can be changed in a second
  const from = o.only ? layout({ list: true })[o.only] : 0, P = BP.plan({ GD, period: PERIOD, t0: T0 - Math.max(0, from - 4) * PERIOD, y: Y0 + 15, speed: from > 272 ? "2x" : "1x", mode: "cube", name: "turning tower" }), S = () => P.state();
  const floor = () => { const s = S(), on = P.on(); return on && s.grounded ? on.y : Math.round((s.y - s.grav * 15 - Y0) / B) * B + Y0; };
  const G = (script, end, q = {}) => { P.ground(script, end, Object.assign({ base: floor() }, q)); };
  // a ceiling to come to rest on for a button still held at the gate
  const roof = (rows, secs = 0.5) => { const x = S().x; P.pad(x - 40, x + secs * P.speedNow, floor() + S().grav * rows * B, -S().grav, { b: P.beatNow(), roof: true }); };
  const fly = (kind, b1, way, q = {}) => { const y = S().y; P.fly(kind, b1, Object.assign({ way: way.map(([b, r]) => [b, y + r * B]), tol: 24, amp: 210, gap: 0.5 }, q)); };
  const SECTIONS = [
    [0, () => {
    // ---- THE LIGHTHOUSE, morning. A quiet start, up the first steps
    G([[4, "jump", { y: 1 }], [6, "jump", { y: 1, spikes: 1 }], [8, "jump", { y: 3 }], [9.5, "jump", { y: 4 }], [11, "jump"], [11.75, "yellow", { y: 6 }], [13.5, "jump", { y: 6, spikes: 1 }], [15, "fall", { y: 4 }], [16, "jump", { y: 5 }],
      [17.5, "pad", { y: 9 }], [19.5, "jump", { y: 9, spikes: 2 }], [21, "jump", { y: 10 }], [22.5, "fall", { y: 8 }], [23.5, "jump"], [24.25, "pink", { y: 9 }], [25.75, "jump", { y: 10 }], [27, "jump", { y: 10, spikes: 1 }], [28.5, "jump", { y: 11 }], [30, "jump", { y: 12 }]], 32);
    // the beat comes in: a ball between two rails
    P.gate("ball", 32); roof(4);
    G([[33, "jump", { y: 4 }], [34, "jump", { y: 1 }], [35.5, "fall", { y: 0 }], [36.5, "jump", { y: 4 }], [37.5, "jump", { y: 1 }], [38.5, "jump", { y: 5 }], [39.5, "fall", { y: 6 }], [40.5, "jump", { y: 2 }], [41.5, "jump"], [42, "blue", { y: 2 }], [43.5, "jump", { y: 6 }], [44.5, "jump", { y: 3 }],
      [45.5, "jump", { y: 7 }], [46.5, "fall", { y: 8 }], [48, "jump", { y: 4 }], [49, "jump", { y: 8 }], [50, "jump", { y: 5 }], [51, "jump"], [51.5, "yellow", { y: 9 }], [53, "jump", { y: 5 }], [54, "jump", { y: 9 }], [55, "fall", { y: 10 }], [56, "jump", { y: 6 }], [57, "fall", { y: 5 }], [58, "jump", { y: 9 }], [59, "jump", { y: 6 }], [60, "jump", { y: 10 }], [61.5, "jump", { y: 6 }]], 64);
    // out on the wing of a gull
    }],
    [64, () => { P.gate("ship", 64);
    fly("ship", 96, [[64, 0], [65.5, 2.5], [67, 0], [69, 4.5], [70.5, 2.5], [72, 5], [74, 0.5], [76, 4], [77.5, 2], [80, 6.5], [81.5, 4.5], [83, 7], [85, 3], [87, 7], [88.5, 5], [90, 8], [92, 4.5], [94, 7], [96, 6.5]], { endV: 2, quiet: 1.25 });
    // robot: short hops and long ones, up to the lamp
    }],
    [96, () => { P.gate("robot", 96);
    G([[96.3, "fall", { y: -2 }], [97.5, "jump", { y: -1, hold: 0.25 }], [99.5, "jump", { y: 1, hold: 0.5 }], [101.5, "jump", { y: 1, hold: 0.25, spikes: 1 }], [103, "fall", { y: -1 }], [104, "jump", { y: 1, hold: 0.55 }], [106, "jump", { y: 1, hold: 0.25, spikes: 1 }], [107.5, "jump", { hold: 0.2 }], [108.25, "yellow", { y: 3 }],
      [110, "jump", { y: 5, hold: 0.55 }], [111.5, "fall", { y: 3 }], [112.5, "jump", { y: 5, hold: 0.55 }], [114.5, "jump", { y: 5, hold: 0.25, spikes: 1 }], [116, "jump", { y: 7, hold: 0.55 }], [118, "fall", { y: 5 }], [119, "jump", { y: 6, hold: 0.3 }], [120.5, "jump", { hold: 0.2 }], [121.25, "pink", { y: 7 }],
      [122.5, "jump", { y: 9, hold: 0.55 }], [124.5, "jump", { y: 9, hold: 0.25, spikes: 1 }], [126.25, "jump", { y: 11, hold: 0.55 }]], 128);
    // ---- THE TREE, golden evening. The song goes quiet: up the great tree on foot, from bough to bough. The same three steps come back higher each
    // time (hop, hop, a mushroom throws him up), once he hangs under a bough and runs on its under side
    }],
    [128, () => { P.gate("cube", 128);
    G([[128.3, "fall", { y: -2 }], [130, "jump", { y: -1 }], [132, "jump", { y: 1 }], [133.5, "pad", { y: 5 }], [135.5, "jump", { y: 5, spikes: 1 }], [137, "jump", { y: 6 }], [138.5, "jump", { y: 8 }], [140, "pad", { y: 12 }], [142, "jump", { y: 12, spikes: 1 }],
      [143.5, "jump"], [144, "blue", { y: 16 }], [145.5, "jump", { y: 15 }], [147, "jump", { y: 15, spikes: 1 }], [148.5, "jump"], [149, "blue", { y: 11 }], [151, "jump", { y: 12 }], [152.5, "pad", { y: 16 }], [154.5, "jump", { y: 16, spikes: 1 }], [156, "jump"], [156.75, "yellow", { y: 18 }], [158.5, "jump", { y: 19 }]], 160);
    // ufo: from lantern to lantern, wide open
    }],
    [160, () => { P.gate("ufo", 160);
    fly("ufo", 184, [[160, 0], [162, 2], [164.5, -1], [167, 3], [169.5, 0], [172, 4], [174.5, 1], [177, 5], [179.5, 2], [182, 5], [184, 4]], { tol: 30, gap: 1, endV: 1, quiet: 1 });
    // mushrooms throw him up to the bells
    }],
    [184, () => { P.gate("cube", 184);
    // the picture turns round here: he lands on a long flat step and nothing is asked for three beats
    G([[184.3, "fall", { y: -2 }], [187, "jump", { y: -1 }], [188.5, "pad", { y: 3 }], [189.75, "jump", { y: 3, spikes: 1 }], [191, "pad", { y: 7 }], [193, "jump", { y: 8 }], [194.5, "jump"], [195.25, "yellow", { y: 10 }], [197, "jump", { y: 11 }], [198.5, "jump", { y: 12 }]], 200);
    // ---- THE CLOCK, dusk. Tick, tock: a spider between two rails
    }],
    [200, () => { P.gate("spider", 200); roof(5, 0.85);
    G([[201, "jump", { y: 5 }], [202, "jump", { y: 1 }], [203, "fall", { y: 0 }], [204, "jump", { y: 5 }], [205, "jump", { y: 2 }], [206, "jump", { y: 6 }], [207, "fall", { y: 7 }], [208, "jump", { y: 3 }], [209, "jump", { y: 7 }], [210, "jump", { y: 4 }], [211, "jump", { y: 8 }], [212, "fall", { y: 9 }], [213, "jump", { y: 5 }], [214, "jump", { y: 9 }], [215, "jump", { y: 5 }],
      [216, "fall", { y: 4 }], [217, "jump", { y: 9 }], [218, "jump", { y: 6 }], [219, "jump", { y: 10 }], [220, "fall", { y: 11 }], [221, "jump", { y: 7 }], [222, "jump", { y: 11 }], [223, "jump", { y: 8 }], [224, "jump", { y: 12 }], [225, "fall", { y: 13 }], [226, "jump", { y: 9 }], [227, "jump", { y: 13 }], [228, "jump", { y: 10 }], [229, "jump", { y: 14 }], [230, "jump", { y: 10 }]], 232);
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
    G([[305, "jump", { y: 4 }], [306, "jump", { y: 0 }], [307, "jump", { y: 4 }], [308, "fall", { y: 5 }], [309, "jump", { y: 1 }], [310, "jump"], [310.5, "yellow", { y: 5 }], [312.5, "jump", { y: 1 }], [313.5, "jump", { y: 5 }], [314.5, "jump", { y: 2 }], [315.25, "fall", { y: 1 }], [316, "jump", { y: 5 }], [317, "jump", { y: 2 }], [318, "jump", { y: 6 }], [319, "fall", { y: 7 }],
      [320, "jump", { y: 3 }], [321, "jump"], [321.5, "blue", { y: 3 }], [323, "jump", { y: 7 }], [324, "jump", { y: 4 }], [325, "jump", { y: 8 }], [326, "jump", { y: 4 }], [327, "fall", { y: 3 }], [328, "jump", { y: 7 }], [329, "jump", { y: 4 }], [330, "jump", { y: 8 }], [331, "fall", { y: 9 }], [332, "jump", { y: 5 }], [333, "jump", { y: 9 }], [334, "jump", { y: 5 }]], 336);
    // ---- THE STATION, among the stars
    }],
    [336, () => { P.gate("ship", 336);
    fly("ship", 352, [[336, 0], [337.5, 3], [339, 0], [341, 4], [342.5, 1.5], [344, 5], [346, 1], [348, 5], [350, 2.5], [352, 4]], { release: false }); P.gate("mini", 352);
    fly("ship", 368, [[352, 0], [353.5, -2.5], [355, 1.5], [356.5, -1], [358, 3], [359.5, 0], [361, 3.5], [362.5, 1], [364, 4], [366, 1], [368, 2]], { endV: 2, quiet: 1.25 }); P.gate("big", 368);
    }],
    [368, () => { P.gate("spider", 368.6); roof(5, 0.85);
    G([[369, "fall", { y: -4 }], [370, "jump", { y: 5 }], [371.5, "jump", { y: -1 }], [372.5, "jump", { y: 4 }], [373.5, "fall", { y: 5 }], [374.5, "jump", { y: 1 }], [375.5, "jump", { y: 5 }], [376.5, "jump", { y: 2 }], [377.5, "jump", { y: 6 }], [378.5, "fall", { y: 7 }], [379.5, "jump", { y: 3 }], [380.5, "jump", { y: 7 }], [381.5, "jump", { y: 3 }]], 384);
    }],
    [384, () => { P.gate("cube", 384);
    G([[385, "jump", { y: 1 }], [386.5, "jump", { y: 1, spikes: 1 }], [388, "jump"], [388.75, "yellow", { y: 3 }], [390.5, "jump", { y: 4 }], [392, "jump"], [392.5, "dash", { hold: 1.5, y: 4 }], [395, "jump", { y: 5 }], [396.5, "pad", { y: 9 }]], ENDB, { tail: 420 });
    P.upTo(P.tickOf(ENDB + 0.6));
    }],
  ];
  if (o.list) return SECTIONS.map(q => q[0]);
  try { SECTIONS.forEach(([b0, play], i) => { if (o.only != null && i !== o.only) return; if (o.only != null && i) { P.upTo(12); P.ground([], b0); P.upTo(P.tickOf(b0) - 6); } play(); }); } catch (e) { Object.defineProperty(e, "P", { value: P }); throw e; }
  return P;
}
module.exports = { layout, ROOM, SONG, PERIOD, T0, Y0, B, PARTS, ENDB };
if (require.main === module) {
  const a = process.argv, vet = P => { const E = BP.edges(P, ROOM), v = BP.vet(GD, BP.solids(GD, P, E).objects.concat(P.FAR), P.header, P.events, { t0: P.t0, period: PERIOD }); return `clears ${v.clears} ${v.why || ""} skips ${v.skips.join(" ")} | under 130 ms: ${v.wins.filter(q => q.ms < 130).map(q => `${q.b}${q.up ? "^" : ""} ${q.mode} ${q.ms} (-${q.early}/+${q.late})`).join(", ")}`; };
  const one = i => { try { const P = layout(i == null ? {} : { only: i }); console.log(i ?? "whole", "holds, rows", ((P.state().y - Y0) / B).toFixed(1), "x", Math.round(P.state().x), "presses", P.events.filter(e => e.type === "press").length, P.tight ? "tight " + JSON.stringify(P.tight) : "", a.includes("--vet") ? vet(P) : ""); } catch (e) { console.log(i ?? "whole", "from", i == null ? 0 : layout({ list: true })[i], e.plan ? e.message : e.stack); process.exitCode = 1; } };
  if (a.includes("--parts")) { const k = a[a.indexOf("--parts") + 1]; (k && /^\d/.test(k) ? k.split(",").map(Number) : layout({ list: true }).map((q, i) => i)).forEach(one); } else one();
}
