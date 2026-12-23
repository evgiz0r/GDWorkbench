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
const SCENES = [["hall", 0, 16], ["blocks", 16, 24], ["boogie", 24, 32], ["wave", 32, 40], ["boat", 40, 48], ["wedge", 48, 56], ["black", 56, 64], ["night", 64, 72], ["sunrise", 72, 80],
  ["blocks2", 80, 84], ["black2", 84, 88], ["wave2", 88, 92], ["last", 92, 96]].map(([name, b0, b1]) => ({ name, b0, b1 }));

function layout() {
  const P = BP.plan({ GD, period: PERIOD, t0: T0, y: Y0 + 15, speed: "1x", mode: "cube", name: "gallery" }), at = r => Y0 + r * B;

  const G = (script, end, q = {}) => P.ground(script, end, Object.assign({ base: Y0 }, q));
  // a held button at the gate of a mode that leaves the floor: a ceiling to come to rest on, half a second long
  const roof = rows => { const on = P.on(), x = P.state().x; P.pad(x - 40, x + 0.62 * P.speedNow, on.y + rows * B, -1, { b: P.beatNow(), roof: true }); };
  // the hall: benches, plinths and crates
  G([[1, "jump", { y: 1 }], [2, "jump", { y: 2 }], [3, "jump", { y: 3 }], [4, "fall", { y: 1 }], [5, "jump", { y: 1, spikes: 1 }], [6, "jump", { y: 2 }], [7, "jump", { y: 2 }], [8, "jump"], [8.5, "yellow", { y: 4 }], [10, "jump", { y: 4, spikes: 1 }],
    [11, "fall", { y: 2 }], [12, "jump", { y: 3 }], [12.8, "up", { y: 7 }], [13.55, "fall", { y: 8 }], [14, "jump", { y: 8, spikes: 1 }], [14.8, "down", { y: 4 }], [15.45, "fall", { y: 3 }]], 16);
  // colour blocks: columns and hanging bars of a grid painting
  P.speed("2x", 16, { y: P.state().y });
  G([[16.1, "fall", { y: 2 }], [17, "jump", { y: 3 }], [18, "jump"], [18.5, "yellow", { y: 5 }], [19.5, "jump", { y: 5, spikes: 1 }], [20.5, "jump"], [21, "blue", { y: 9 }], [22, "jump"], [22.5, "blue", { y: 3 }]], 24);
  // the same grid at night: a ball between its lines, short hops in the middle of the screen
  P.gate("ball", 24); roof(4);
  G([[24.4, "fall", { y: 2 }], [25, "jump", { y: 7 }], [26, "jump", { y: 4 }], [26.5, "jump", { y: 7 }], [27, "jump", { y: 3 }], [27.5, "fall", { y: 2 }], [28, "jump"], [28.5, "yellow", { y: 7 }], [29.25, "mini"], [29.5, "jump", { y: 4 }], [30, "jump", { y: 8 }], [30.5, "fall", { y: 9 }], [31, "jump", { y: 6 }], [31.5, "fall", { y: 4 }]], 32);
  // the great wave
  P.gate("big", 32); P.gate("wave", 32, { slide: 32.5 });
  P.wave([[32.5, "s"], [33.5, "u"], [34, "d"], [34.5, "u"], [35.5, "d"], [36, "s"]], { release: false }); P.gate("mini", 36);
  P.wave([[36.5, "u"], [37, "d"], [37.5, "u"], [38, "d"], [38.4, "s"], [39, "u"], [39.5, "d"], [40, "u"]]);
  // a boat on it
  P.gate("big", 40); P.gate("ship", 40); const y1 = P.state().y;
  P.fly("ship", 44, { way: [[40, y1], [41, y1 + 20], [42, at(10)], [44, at(4)]], tol: 40, amp: 200, gap: 1, endV: 1, release: false }); P.speed("3x", 44); const y4 = P.state().y;
  P.fly("ship", 48, { way: [[44, y4], [45.5, at(9)], [46.6, at(4)], [48, at(11)]], tol: 34, amp: 150, gap: 1, since: 1 }); P.speed("2x", 48);
  // red wedge: a robot over the bars of a poster, then a spider on the black one
  P.gate("robot", 48);
  G([[48.2, "fall", { y: 5 }], [49, "jump", { y: 6, hold: 0.3 }], [50, "jump", { y: 8, hold: 0.45 }], [51, "fall", { y: 5 }], [52, "jump", { hold: 0.3 }], [52.6, "up", { y: 10 }], [53.5, "jump", { y: 9, hold: 0.15 }], [54.3, "down", { y: 6 }], [55, "jump", { y: 8, hold: 0.35 }]], 56);
  P.gate("spider", 56); roof(5);
  G([[56.4, "fall", { y: 5 }], [57, "jump", { y: 10 }], [57.4, "fall", { y: 11 }], [58, "jump", { y: 7 }], [58.5, "jump", { y: 10 }], [59, "jump", { y: 6 }], [59.8, "3x"], [60, "jump", { y: 9 }], [60.4, "fall", { y: 10 }], [61, "jump", { y: 6 }], [61.5, "jump", { y: 9 }], [62, "jump", { y: 5 }], [62.4, "fall", { y: 3 }], [63, "jump", { y: 7 }], [63.4, "fall", { y: 8 }]], 64);
  // starry night
  P.gate("swing", 64); P.speed("2x", 64); const y2 = P.state().y;
  P.fly("swing", 68, { way: [[64, y2], [65.5, at(10)], [68, at(3)]], tol: 60, amp: 220, gap: 1 }); P.speed("1x", 68); const y5 = P.state().y;
  P.fly("swing", 72, { way: [[68, y5], [69.5, at(10)], [71, at(5)], [72, at(6)]], tol: 60, amp: 220, gap: 1, endV: 3, quiet: 0 }); P.speed("2x", 72);
  P.gate("ship", 72); const y3 = P.state().y;
  P.fly("ship", 76, { way: [[72, y3], [73.5, at(11)], [76, at(4)]], tol: 40, amp: 230, gap: 1, release: false }); P.gate("mini", 76); const y6 = P.state().y;
  P.fly("ship", 80, { way: [[76, y6], [77.5, at(10)], [80, at(6)]], tol: 40, amp: 230, gap: 1 }); P.gate("big", 80);
  // a bar of each again
  P.gate("cube", 80);
  G([[80.1, "fall", { y: 2 }], [81, "jump", { y: 3 }], [82, "jump"], [82.5, "yellow", { y: 6 }], [83.45, "fall", { y: 5 }]], 84);
  P.gate("ball", 84); roof(4);
  G([[84.4, "fall", { y: 4 }], [85, "jump", { y: 9 }], [86, "jump", { y: 6 }], [86.5, "jump", { y: 9 }], [87, "jump", { y: 5 }], [87.5, "fall", { y: 4 }]], 88);
  P.gate("wave", 88, { slide: 88.5 });
  P.wave([[88.5, "s"], [89.5, "u"], [90, "d"], [90.5, "u"], [91, "d"], [91.5, "u"], [92, "d"]]);
  P.gate("cube", 92);
  G([[92.1, "fall", { y: 7 }], [93, "jump", { y: 8 }], [94, "jump", { y: 8, spikes: 1 }], [95, "jump"], [95.5, "dash", { hold: 0.6, y: 7 }]], 98.4, { tail: 400 });
  P.upTo(P.tickOf(98.4));
  return P;
}

// the edges of the way. Flying: a smooth line outside the room a player needs; on foot: the lower / upper rail of the picture, near
// enough that a missed jump ends there. Drawn by tools/gallerylook.js, hidden saws along them here.
const FLY = new Set(["wave", "ship", "swing", "ufo"]);
const EDGE = { wave: { reach: 70, slack: 22 }, ship: { reach: 70, slack: 20 }, swing: { reach: 80, slack: 26 }, foot: { reach: 150, lo: 75, hi: 125 } };
function edges(P) {
  const R = P.room(84), { STEP, n } = R, lo = new Float64Array(n), hi = new Float64Array(n), segs = []; let a = 0;
  for (let k = 1; k <= P.path.length; k++) if (k === P.path.length || P.path[k].mode !== P.path[a].mode) { segs.push({ mode: P.path[a].mode, x0: P.path[a].x, x1: P.path[k - 1].x }); a = k; }
  const modeAt = x => (segs.find(q => x < q.x1) || segs[segs.length - 1]).mode;
  const half = x => modeAt(x) === "wave" ? 5 : 15, L = Float64Array.from(R.lo, (v, i) => v - half(i * STEP)), H = Float64Array.from(R.hi, (v, i) => v + half(i * STEP));
  const cache = {}, hull = (dir, reach) => cache[dir + "," + reach] = cache[dir + "," + reach] || BP.hull(dir < 0 ? L : H, STEP, dir, reach);
  const slack = (x, dir) => { const m = modeAt(x); return FLY.has(m) ? [EDGE[m].reach, EDGE[m].slack] : [EDGE.foot.reach, dir < 0 ? EDGE.foot.lo : EDGE.foot.hi]; };
  for (let i = 0; i < n; i++) { const x = i * STEP; let l = 0, h = 0, c = 0; for (let d = -8; d <= 8; d++) { const q = slack(x + d * 12, -1), p = slack(x + d * 12, 1); l += hull(-1, q[0])[i] - q[1]; h += hull(1, p[0])[i] + p[1]; c++; } lo[i] = l / c; hi[i] = h / c; }
  const at = arr => x => { const u = Math.max(0, Math.min(n - 1.001, x / STEP)), i = Math.floor(u); return arr[i] + (arr[i + 1] - arr[i]) * (u - i); };
  // the hall he comes out into is high: nothing is left to do there
  const out = P.path[P.tickOf(96)].x, H0 = at(hi);
  return { lo: at(lo), hi: x => H0(x) + 190 * Math.max(0, Math.min(1, (x - out + 40) / 60)), segs, modeAt };
}
function build(o = {}) {
  const P = layout(), end = P.path[P.path.length - 1], E = edges(P), clear = saws => saws.filter(q => !P.pads.some(p => q.x > p.x0 - 30 && q.x < p.x1 + 30 && (p.dir > 0 ? q.y < p.y + 5 : q.y > p.y - 5) && Math.abs(q.y - p.y) < 34 ));
  const seal = clear([...BP.edge(E.lo, 200, end.x - 60, -1), ...BP.edge(E.hi, 200, end.x - 60, 1)]);
  let objects = P.objs.concat(P.bodies(3), seal, O(1, end.x, 100, HIDE)); const guards = BP.guards(GD, P, objects, P.header); objects = objects.concat(guards.map(g => BP.saw(g.x, g.y, g.r)));
  return { P, end, E, guards, objects, header: P.header, events: P.events };
}
module.exports = { build, layout, SCENES, SONG, BASE, NAME, PERIOD, T0, Y0 };
if (require.main === module) {
  const L = build(), { P, end } = L; console.log("ends at beat", P.beatNow().toFixed(2), "x", Math.round(end.x), "presses", P.events.filter(e => e.type === "press").length, "tight", JSON.stringify(P.tight || []));
  const i = process.argv.indexOf("--dump"); if (i > 0) fs.writeFileSync(process.argv[i + 1], JSON.stringify({ end: end.x, guards: L.guards, lo: Array.from({ length: Math.ceil(end.x / 20) }, (_, i) => L.E.lo(i * 20)), hi: Array.from({ length: Math.ceil(end.x / 20) }, (_, i) => L.E.hi(i * 20)), pads: P.pads, spikes: P.spikes, orbs: P.orbs, gates: P.gates, path: P.path.filter((p, k) => k % 6 === 0).map(p => [p.x, p.y]), ev: P.events.map(e => [P.path[e.tick].x, P.path[e.tick].y, e.type === "press"]), b: [] }));
  const D = process.argv.includes("--bare") ? L : require("./gallerylook.js").dress(L);
  const oi = process.argv.indexOf("--out"), out = path.resolve(ROOT, oi > 0 ? process.argv[oi + 1] : "levels/" + BASE + ".gdlvl");
  { const rec = GD.newRecord(NAME, "Made by evgiz0r. GitHub: evgiz0r GDWorkbench"); GD.setField(rec, "k45", "i", SONG); writeGdlvl(out, rec, { header: D.header, objects: D.objects }); fs.writeFileSync(out.replace(/\.gdlvl$/, ".planned.json"), JSON.stringify({ events: L.events })); console.log("wrote", path.relative(ROOT, out), L.objects.length, "objects"); }
  if (process.argv.includes("--vet")) { const v = BP.vet(GD, L.objects, L.header, L.events, { t0: T0, period: PERIOD }); console.log("clears", v.clears, v.why || "", "skips", v.skips.join(" "), "\nunder 150 ms:", v.wins.filter(q => q.ms < 150).map(q => `${q.b}${q.up ? "^" : ""} ${q.mode} ${q.ms} (-${q.early}/+${q.late})`).join(", ")); }
}
