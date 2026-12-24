#!/usr/bin/env node
// node tools/gallery.js [--bare] [--vet] [--out levels/x.gdlvl]      -> levels/gdlm_122_canvas_run.gdlvl + .planned.json
//
// GDLM 122 "Canvas Run" (Evgeni 2026-12-23: levels "in the spirit of these modern levels, just with your visions"): a night in a
// picture gallery. The player runs along the wall and jumps INTO the paintings, each painted in another way and played in another mode:
//   hall (cube) | colour blocks (cube, orbs) | the same grid at night, all moving (ball) | the great wave (wave) | a boat on it (ship) |
//   red wedge posters (robot, spider) | starry night (swing) | sunrise at the harbour (ship) | a bar of each again | his own portrait.
// Song: Nirmiti by Xtrullor (Newgrounds 730246, CC BY), 0 - 66 s, 91 BPM; every change of painting is on a bar line of the song.
// The play is made first (lib/beatplan.js: flown in the real physics, every press on the beat, the solids put where the run needs
// them); tools/gallerylook.js paints it. GALLERY.md: the plan, what was learned, where it stands.
"use strict";
if (require.main === module) require("./heavy.js").claim();
const fs = require("fs"), path = require("path"), { writeGdlvl, GD } = require("./io.js"), BP = require("../lib/beatplan.js");
const { O, HIDE, B } = BP, ROOT = path.join(__dirname, "..");
const SONG = 730246, BASE = "gdlm_122_canvas_run", NAME = "GDLM 122 Canvas Run", PERIOD = 0.659362, T0 = 0.4225, Y0 = 600;
// the paintings: from / to in beats (4 = a bar)
const SCENES = [["hall", 0, 16], ["blocks", 16, 28], ["boogie", 28, 40], ["sunrise", 40, 48], ["wave", 48, 60], ["night", 60, 72], ["wedge", 72, 80], ["black", 80, 92], ["boat", 92, 104],
  ["last", 104, 112]].map(([name, b0, b1]) => ({ name, b0, b1 })), END = 114.4;

function layout() {
  const P = BP.plan({ GD, period: PERIOD, t0: T0, y: Y0 + 15, speed: "1x", mode: "cube", name: "gallery" }), at = r => Y0 + r * B;

  const G = (script, end, q = {}) => P.ground(script, end, Object.assign({ base: Y0 }, q));
  // a held button at the gate of a mode that leaves the floor: a ceiling to come to rest on, half a second long (a spider teleports off it, so 0.85)
  const roof = (rows, secs = 0.5) => { const on = P.on(), x = P.state().x; P.pad(x - 40, x + secs * P.speedNow, on.y + rows * B, -1, { b: P.beatNow(), roof: true }); };
  // the hall: benches, plinths and crates
  G([[2, "jump", { y: 1 }], [3, "jump", { y: 3 }], [4, "pad", { y: 6 }], [5, "jump", { y: 5 }], [6, "jump", { y: 4 }], [7, "jump", { y: 4, spikes: 1 }], [8, "jump"], [8.5, "yellow", { y: 5 }], [9.5, "fall", { y: 3 }], [10, "jump", { y: 4 }],
    [11, "pad", { y: 7 }], [12, "jump", { y: 6 }], [12.8, "up", { y: 10 }], [13.55, "fall", { y: 11 }], [14, "jump", { y: 11, spikes: 1 }], [14.8, "down", { y: 7 }], [15.45, "fall", { y: 5 }]], 16);
  // colour blocks: columns and hanging bars of a grid painting
  P.speed("2x", 16, { y: P.state().y });
  G([[16.1, "fall", { y: 2 }], [17, "jump", { y: 3 }], [18, "jump"], [18.5, "yellow", { y: 5 }], [19.5, "jump", { y: 5, spikes: 1 }], [20.5, "jump"], [21, "blue", { y: 9 }], [22, "jump"], [22.5, "blue", { y: 5 }],
    [23.5, "jump", { y: 6 }], [24.5, "pad", { y: 9 }], [25.5, "jump", { y: 8 }], [26.5, "jump", { y: 8, spikes: 1 }], [27.4, "fall", { y: 5 }]], 28);
  // the same grid at night: a ball between its lines, short hops in the middle of the screen
  P.gate("ball", 28); roof(3);
  G([[28.5, "jump", { y: 8 }], [29.5, "fall", { y: 9 }], [30, "jump", { y: 6 }], [30.5, "jump", { y: 9 }], [31, "jump", { y: 5 }], [31.5, "fall", { y: 4 }], [32, "jump"], [32.5, "yellow", { y: 9 }], [33.25, "mini"], [33.5, "jump", { y: 6, x0: 150 }], [34, "jump", { y: 9 }], [34.5, "fall", { y: 10 }], [35, "jump", { y: 7 }], [35.5, "fall", { y: 5 }]], 36.2);
  P.gate("big", 36.2); roof(4); G([[36.5, "jump", { y: 9 }], [37.5, "jump", { y: 6 }], [38, "jump", { y: 9 }], [38.5, "fall", { y: 10 }], [39, "jump", { y: 7 }], [39.5, "fall", { y: 6 }]], 40);
  // sunrise in the harbour
  P.gate("ship", 40); { const y = P.state().y;
    P.fly("ship", 44, { way: [[40, y], [41.5, at(11)], [42.25, at(8.5)], [43, at(10)], [44, at(6)]], tol: 24, amp: 230, gap: 0.5, release: false }); }
  P.gate("mini", 44); { const y = P.state().y;
    P.fly("ship", 48, { way: [[44, y], [44.75, at(4)], [45.5, at(8)], [46.25, at(6)], [47, at(9)], [48, at(6)]], tol: 24, amp: 230, gap: 0.5 }); }
  // the great wave: the drop of the song
  P.gate("big", 48); P.gate("wave", 48);
  P.wave([[48.5, "s"], [49.5, "u"], [50, "d"], [50.5, "u"], [51, "d"], [51.25, "u"], [51.5, "d"], [51.75, "u"], [52, "d"], [52.5, "u"], [53, "d"], [53.5, "s", { gate: "mini" }],
    [54, "u"], [54.5, "d"], [54.75, "u"], [55, "d"], [55.4, "s"], [56, "u"], [56.5, "d"], [57, "u"]], { release: false });
  P.gate("big", 57); P.wave([[57.5, "u"], [58, "d"], [58.5, "u"], [58.75, "d"], [59, "u"], [59.5, "d"], [59.75, "u"], [60, "d"]]);
  // starry night
  P.gate("swing", 60); { const y = P.state().y; P.fly("swing", 64, { way: [[60, y], [61.25, at(13)], [62.5, at(16)], [64, at(7)]], tol: 60, amp: 300, gap: 1, cost: 1 }); }
  P.speed("1x", 64); { const y = P.state().y; P.fly("swing", 72, { way: [[64, y], [65, at(1)], [67, at(11)], [69, at(5)], [70.5, at(9)], [72, at(6)]], tol: 60, amp: 300, gap: 1, cost: 1.2, endV: 1, endY: 12, quiet: 0.5, endGrav: 1 }); } P.speed("2x", 72);
  // red wedge: a robot over the bars of a poster
  P.gate("robot", 72);
  G([[72.2, "fall", { y: 2 }], [73, "jump", { y: 4, hold: 0.35 }], [74, "jump", { y: 7, hold: 0.45 }], [75, "fall", { y: 5 }], [76, "jump", { hold: 0.3 }], [76.6, "up", { y: 10 }], [77.5, "jump", { y: 9, hold: 0.15 }], [78.3, "down", { y: 6 }], [79, "jump", { y: 8, hold: 0.35 }]], 80);
  // black squares: the second drop, a spider
  P.gate("spider", 80); roof(5, 0.85);
  G([[80.4, "fall", { y: 5 }], [81, "jump", { y: 9 }], [81.4, "fall", { y: 11 }], [82, "jump", { y: 8 }], [82.5, "jump", { y: 11 }], [83, "jump", { y: 7 }], [83.8, "3x"], [84, "jump", { y: 10 }], [84.4, "fall", { y: 12 }], [85, "jump", { y: 9 }], [85.5, "jump", { y: 12 }], [86, "jump", { y: 8 }], [86.4, "fall", { y: 5 }], [87, "jump", { y: 9 }],
    [87.3, "2x"], [88, "jump", { y: 5 }], [88.5, "jump", { y: 9 }], [89, "jump", { y: 6 }], [89.4, "fall", { y: 4 }], [90, "jump", { y: 9 }], [90.4, "fall", { y: 11 }], [91, "jump", { y: 7 }]], 92);
  // a boat on the evening sea, faster and faster
  P.gate("ship", 92); { const y = P.state().y;
    P.fly("ship", 96, { way: [[92, y], [93, y + 30], [94, at(11)], [94.75, at(9)], [95.4, at(10.5)], [96, at(9)]], tol: 24, amp: 200, gap: 0.5, endV: 4, release: false }); }
  P.speed("3x", 96); { const y = P.state().y;
    P.fly("ship", 100, { way: [[96, y], [96.75, y - 70], [98, at(7)], [98.75, at(10)], [99.4, at(8.5)], [100, at(9)]], tol: 24, amp: 260, gap: 0.5, since: 1, release: false }); }
  P.speed("2x", 100); { const y = P.state().y;
    P.fly("ship", 104, { way: [[100, y], [100.75, y + 80], [101.75, at(6)], [102.5, at(9)], [103.25, at(6)], [104, at(7)]], tol: 24, amp: 260, gap: 0.5 }); }
  // a drawing on paper, and out through its last page
  P.gate("cube", 104);
  G([[104.1, "fall", { y: 5 }], [104.5, "jump", { y: 4 }], [105.5, "jump"], [106, "yellow", { y: 6 }], [107, "jump", { y: 5 }], [108, "jump", { y: 5, spikes: 1 }], [109, "jump", { y: 6 }], [110, "pad", { y: 9 }], [111, "jump"], [111.5, "dash", { hold: 0.6, y: 6 }]], END, { tail: 400 });
  P.upTo(P.tickOf(END));
  return P;
}

function build() {
  const P = layout(), end = P.path[P.path.length - 1], E = BP.edges(P), H0 = E.hi, out = P.path[P.tickOf(112)].x;
  E.hi = x => H0(x) + 190 * Math.max(0, Math.min(1, (x - out + 40) / 60)); // the hall he comes out into is high: nothing is left to do there
  const { objects, guards, thorns } = BP.solids(GD, P, E, { thorns: true, guards: { past: 1 } }); return { P, end, E, guards, thorns, objects, header: P.header, events: P.events };
}
module.exports = { build, layout, SCENES, END, SONG, BASE, NAME, PERIOD, T0, Y0 };
if (require.main === module) {
  const L = build(), { P, end } = L; console.log("ends at beat", P.beatNow().toFixed(2), "x", Math.round(end.x), "presses", P.events.filter(e => e.type === "press").length, "tight", JSON.stringify(P.tight || []));
  const i = process.argv.indexOf("--dump"); if (i > 0) fs.writeFileSync(process.argv[i + 1], JSON.stringify({ end: end.x, guards: L.guards, lo: Array.from({ length: Math.ceil(end.x / 20) }, (_, i) => L.E.lo(i * 20)), hi: Array.from({ length: Math.ceil(end.x / 20) }, (_, i) => L.E.hi(i * 20)), pads: P.pads, spikes: P.spikes, orbs: P.orbs, gates: P.gates, path: P.path.filter((p, k) => k % 6 === 0).map(p => [p.x, p.y]), ev: P.events.map(e => [P.path[e.tick].x, P.path[e.tick].y, e.type === "press"]), b: [] }));
  const D = process.argv.includes("--bare") ? L : require("./gallerylook.js").dress(L);
  const oi = process.argv.indexOf("--out"), out = path.resolve(ROOT, oi > 0 ? process.argv[oi + 1] : "levels/" + BASE + ".gdlvl");
  { const rec = GD.newRecord(NAME, "Made by evgiz0r. GitHub: evgiz0r GDWorkbench"); GD.setField(rec, "k45", "i", SONG); writeGdlvl(out, rec, { header: D.header, objects: D.objects }); fs.writeFileSync(out.replace(/\.gdlvl$/, ".planned.json"), JSON.stringify({ events: L.events })); console.log("wrote", path.relative(ROOT, out), L.objects.length, "objects"); }
  if (process.argv.includes("--vet")) { const v = BP.vet(GD, L.objects, L.header, L.events, { t0: T0, period: PERIOD }); console.log("clears", v.clears, v.why || "", "skips", v.skips.join(" "), "\nunder 150 ms:", v.wins.filter(q => q.ms < 150).map(q => `${q.b}${q.up ? "^" : ""} ${q.mode} ${q.ms} (-${q.early}/+${q.late})`).join(", ")); }
}
