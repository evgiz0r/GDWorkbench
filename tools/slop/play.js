// tools/slop/play.js -- the PLAY of GDLM 140 "Claude Slop" (tools/slop/build.js draws it): Claude builds the level while he plays it and explains each step
// (Evgeni 2027-01-01). 146 s of Promises (KabukiTunes, NG 678497, 128 BPM) from its bar 24: 15 s quiet, 30 s build, six parts of 15 s, quiet again.
//   node tools/slop/play.js [--parts [3,4]] [--vet]      plays it (or each chapter alone) and says where the plan breaks; --vet = skips and timing windows
"use strict";
const { GD } = require("../io.js"), BP = require("../../lib/beatplan.js");
const SONG = 678497, PERIOD = 0.46875, T0 = 0.25, SONG_FROM = 0.05 + 96 * PERIOD - T0, Y0 = 300, B = 30;
const PARTS = [["prompt", 0, 32], ["timing", 32, 64], ["diff", 64, 96], ["art", 96, 128], ["beat", 128, 160], ["solver", 160, 192], ["notes", 192, 224], ["show", 224, 256], ["all", 256, 288], ["yours", 288, 313]], ENDB = 311.5;
const ROOM = { ms: { wave: 84, ship: 108, swing: 116, ufo: 96 }, slack: { swing: { reach: 55, slack: 18 }, wave: { reach: 34, slack: 10 } }, decks: true };
const SOLID = { thorns: { halls: true, stalk: 7, gap: 116, out: 24, deck: 300 }, guards: { past: 3 } };

function layout(o = {}) {
  const from = o.only ? PARTS[o.only][1] : 0, P = BP.plan({ GD, period: PERIOD, t0: T0 - Math.max(0, from - 4) * PERIOD, y: Y0 + 15, speed: "1x", mode: "cube", name: "slop" }), S = () => P.state();
  const floor = () => { const s = S(), on = P.on(); return on && s.grounded ? on.y : Math.round((s.y - s.grav * 15 - Y0) / B) * B + Y0; };
  const G = (script, end, q = {}) => { P.ground(script, end, Object.assign({ base: floor() }, q)); };
  const roof = (rows, secs = 0.5, after = -40) => { const x = S().x; P.pad(x + after, x + secs * P.speedNow, floor() + S().grav * rows * B, -S().grav, { b: P.beatNow(), roof: true }); };
  const line = (way, q = {}, y = S().y) => Object.assign({ way: way.map(([b, r]) => [b, y + r * B]), tol: 26, amp: 210, gap: 0.5, cost: 0.6 }, q, q.lands ? { lands: q.lands.map(([a, c, r, gap = 64]) => [a, c, y + r * B + (S().grav < 0 ? 15 - gap : -15), gap]) } : {});
  const fly = (kind, b1, way, q) => P.fly(kind, b1, line(way, q));
  const SECTIONS = [() => {
    // ---- 1 THE PROMPT. The bubbles of the chat are what he runs on; then the first block and the first spike
    G([[4, "jump", { y: 1 }], [8, "jump", { y: 2 }], [12, "jump", { y: 1 }], [15, "jump", { y: 2 }], [18, "jump", { y: 3 }], [20.5, "jump", { y: 3, spikes: 1 }], [23, "jump", { y: 4 }], [24.5, "jump", { y: 4, spikes: 1 }], [26, "jump", { y: 5 }], [28, "fall", { y: 3 }], [30, "jump", { y: 3, spikes: 1 }]], 32);
  }, () => {
    // ---- 2 TIMING. Every press on a beat, every window drawn
    G([[33, "jump", { y: 1 }], [34, "jump", { y: 2 }], [36, "jump", { y: 2, spikes: 1 }], [38, "jump", { y: 3 }], [39, "fall", { y: 1 }], [40, "jump", { y: 2 }], [41, "jump", { y: 3 }], [42, "jump", { y: 3, spikes: 1 }], [44, "jump", { y: 3, spikes: 2 }], [46, "jump", { y: 4 }], [47, "fall", { y: 2 }],
      [48, "jump", { y: 3 }], [49, "jump", { y: 4 }], [50, "jump", { y: 4, spikes: 1 }], [52, "jump", { y: 4, spikes: 2 }], [53.5, "jump"], [54, "yellow", { y: 6 }], [55.25, "fall", { y: 4 }], [56, "jump", { y: 4, spikes: 1 }], [57.5, "jump", { y: 5 }], [58.5, "jump", { y: 6 }], [60, "pad", { y: 9 }], [61.5, "fall", { y: 7 }], [62.5, "jump", { y: 7, spikes: 1 }]], 64);
  }, () => {
    // ---- 3 DIFFICULTY. One figure three times: easy, normal, hard. Then nothing at all happens, very loudly
    G([[65, "jump", { y: 1 }], [67, "jump", { y: 2 }], [69, "jump", { y: 2, spikes: 1 }], [71, "fall", { y: 0 }],
      [73, "jump", { y: 1 }], [74, "jump", { y: 2 }], [75, "jump", { y: 2, spikes: 1 }], [76.5, "jump", { y: 3 }], [77.5, "jump", { y: 3, spikes: 2 }], [79, "fall", { y: 1 }],
      [80, "jump", { y: 1, spikes: 2 }], [81.5, "jump"], [82, "yellow", { y: 3 }], [83.5, "jump", { y: 3, spikes: 2 }], [85, "jump"], [85.5, "blue", { y: 7 }], [87, "jump", { y: 7, spikes: 2 }], [88.5, "jump"], [89, "blue", { y: 3 }]], 96);
  }, () => {
    // ---- 4 ART. The drop: the same hands, in a picture that paints itself
    G([[96, "bigpad", { y: 4 }], [98, "jump", { y: 5 }], [99, "jump", { y: 6 }], [100, "jump", { y: 6, spikes: 1 }], [101.5, "jump"], [102, "yellow", { y: 8 }], [103.25, "fall", { y: 6 }], [104, "jump", { y: 6, spikes: 2 }], [105.5, "jump"], [106, "pink", { y: 7 }], [108, "jump", { y: 8 }], [109, "fall", { y: 6 }],
      [110, "jump"], [110.5, "blue", { y: 10 }], [112, "jump", { y: 10, spikes: 1 }], [113.5, "jump"], [114, "blue", { y: 5 }], [115.25, "jump", { y: 6 }], [116.25, "pad", { y: 9 }], [118, "jump", { y: 9, spikes: 1 }], [119.5, "fall", { y: 7 }], [120.5, "jump"], [121, "dash", { hold: 1.5, y: 7 }], [123.5, "jump", { y: 8 }], [124.5, "jump", { y: 8, spikes: 1 }], [126, "jump", { y: 9 }]], 128);
  }, () => {
    // ---- 5 THE BEAT, DRAWN. A ship between towers that are the song, then the wave
    P.gate("ship", 128);
    fly("ship", 145, [[128, 0], [130, 2.5], [132.2, 0], [134.2, 2.6], [136, 0], [137.2, 0], [138.5, 0.5], [140, 3], [142, 0], [143.5, 2], [145, 1]], { hall: true, lands: [[136, 137.2, 0, 76]], endV: 1, quiet: 0.5 });
    P.gate("wave", 145);
    P.wave([[145.5, "d"], [146.5, "u"], [147.5, "d"], [148.5, "u"], [149, "d"], [150, "u"], [151, "d"], [152, "s"], [153, "u"], [154, "d"], [155, "u"], [156, "d"], [157, "u"], [158, "d"], [160, "s"]], { release: true });
    for (const p of P.pads) if (p.slide) P.halls.push({ x0: p.x0 - 90, x1: p.x1 + 50, reach: 95 });
  }, () => {
    // ---- 6 CLAUDE PLAYS IT FIRST. A ball among its own dead runs, then a robot between honest spikes
    if (!o.only) P.setOn(P.pads[P.pads.length - 1]);
    P.gate("ball", 160); roof(4); P.upTo(P.tickOf(160.25));
    G([[161.5, "jump", { y: 4 }], [162.5, "jump", { y: 1 }], [163.5, "jump", { y: 4 }], [164.5, "fall", { y: 6 }], [165.5, "jump", { y: 2 }], [166.5, "jump", { y: 5 }], [167.5, "jump"], [168, "yellow", { y: 2 }], [169.5, "jump", { y: 6 }], [170.5, "jump", { y: 3 }], [171.5, "jump", { y: 7 }], [172.5, "fall", { y: 8 }], [173.5, "jump", { y: 4 }]], 175.5);
    P.gate("robot", 175.5);
    G([[177, "jump", { y: 0, hold: 0.25, spikes: 1 }], [178.5, "jump", { y: 2, hold: 0.5 }], [180, "jump", { y: 2, hold: 0.55, spikes: 3 }], [181.75, "fall", { y: 0 }], [183, "jump", { y: 1, hold: 0.25 }], [184, "jump", { y: 3, hold: 0.5 }], [185.5, "jump", { hold: 0.25 }], [186.1, "yellow", { y: 5 }], [187.75, "fall", { y: 3 }], [189, "jump", { y: 3, hold: 0.55, spikes: 3 }], [190.75, "jump", { y: 4, hold: 0.25 }]], 192, { win: 1.1 });
  }, () => {
    // ---- 7 THE HUMAN HAS NOTES. A spider from line to line of the page, then a ufo between the corrections
    P.gate("spider", 192); roof(5, 0.9); P.upTo(P.tickOf(192.25));
    G([[193.5, "jump", { y: 5 }], [194.5, "jump", { y: 1 }], [196, "jump", { y: 4 }], [197, "jump", { y: 0 }], [198, "fall", { y: -1 }], [199, "jump", { y: 4 }], [200, "jump", { y: 1 }], [201, "jump", { y: 6 }], [202, "jump", { y: 2 }], [203, "fall"], [203.5, "yellow", { y: 2, dx: 9 }], [205, "jump", { y: 6 }], [206, "jump", { y: 2 }]], 207.5);
    P.gate("ufo", 207.5);
    fly("ufo", 223, [[207.5, 1], [209, 3], [211, 1], [213, 4], [215, 1.5], [217, 4.5], [219, 2], [221, 3.5], [223, 2]], { tol: 34, amp: 240, gap: 1, cost: 0.5, endV: 1, quiet: 0.75, hall: 150 });
  }, () => {
    // ---- 8 SHOWING OFF. Every few beats another trick is done to him
    P.gate("swing", 223);
    fly("swing", 234, [[223, 0], [225, 3], [227, 0], [229, 3.5], [231, -0.5], [234, 1]], { tol: 60, amp: 280, gap: 1, cost: 1.1, endV: 1, endY: 12, endGrav: 1, quiet: 0.75, hall: 150 });
    P.gate("cube", 234, { upright: true });
    G([[234.4, "fall", { y: -3 }], [236, "jump"], [236.5, "blue", { y: 1 }], [237.5, "jump", { y: 0 }], [238.5, "jump"], [239, "blue", { y: -4 }], [240.25, "jump", { y: -3 }], [241.25, "jump", { y: -3, spikes: 1 }]], 243);
    P.gate("mini", 242.5);
    G([[244, "jump", { y: 1 }], [244.75, "jump", { y: 1, spikes: 1 }], [245.75, "jump", { y: 2 }], [246.5, "jump", { y: 3 }], [247.25, "fall", { y: 2 }]], 248);
    G([[247.6, "big"], [249, "2x"], [249.5, "jump", { y: 1 }], [250.5, "jump"], [251, "dash", { hold: 1.5, y: 1 }], [253.25, "jump", { y: 2 }], [254.25, "jump", { y: 2, spikes: 2 }]], 256);
  }, () => {
    // ---- 9 ALL OF IT. The jumps of chapter 2 again, twice as fast, and a wave in the middle
    if (o.only) { P.speed("2x", 256); G([], 256.6); }
    G([[257, "jump", { y: 1 }], [258, "jump", { y: 2 }], [260, "jump", { y: 2, spikes: 1 }], [262, "jump", { y: 3 }], [263, "fall", { y: 1 }], [264, "jump", { y: 2 }], [265, "jump", { y: 3 }], [266, "jump", { y: 3, spikes: 1 }], [268, "jump", { y: 3, spikes: 2 }], [269.5, "jump"], [270, "yellow", { y: 5 }]], 272);
    P.gate("wave", 272, { slide: 273 });
    P.wave([[273, "s"], [274, "u"], [275, "d"], [276, "u"], [277, "d"], [278, "s"]], { release: true });
    for (const p of P.pads) if (p.slide && p.b > 270) P.halls.push({ x0: p.x0 - 90, x1: p.x1 + 50, reach: 95 });
    P.setOn(P.pads.filter(p => p.slide).slice(-1)[0]); P.gate("cube", 278); P.upTo(P.tickOf(278.25));
    G([[279, "jump", { y: 1 }], [280, "jump", { y: 2 }], [281, "jump", { y: 2, spikes: 2 }], [282.5, "pad", { y: 5 }], [284, "jump"], [284.5, "dash", { hold: 2.5, y: 5 }]], 288.25);
  }, () => {
    // ---- 10 YOUR TURN. Down the lines of a prompt, one by one
    P.speed("1x", 288.25);
    G([[291, "jump", { y: 0 }], [295, "jump", { y: -1 }], [299, "jump", { y: -2 }], [303, "jump", { y: -3 }]], ENDB, { tail: 420 });
    P.upTo(P.tickOf(ENDB + 0.4));
  }];
  try { SECTIONS.forEach((play, i) => { if (o.only != null && i !== o.only) return; if (o.only) { P.upTo(12); P.ground([], PARTS[i][1]); P.upTo(P.tickOf(PARTS[i][1] - (i === 7 ? 1 : 0)) - 6); } play(); }); } catch (e) { Object.defineProperty(e, "P", { value: P }); throw e; }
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
// everything he can touch. No lid where none is drawn: only where he flies or may fall upwards
function solid(P) {
  const E = BP.edges(P, ROOM), E0 = E.lo, xB = b => P.path[Math.min(P.path.length - 1, P.tickOf(b))].x, x17 = xB(17), FLY = ["ship", "ufo", "wave", "swing"], n = Math.ceil(P.path[P.path.length - 1].x / 20) + 2, need = new Uint8Array(n), mark = (a, b) => { for (let i = Math.max(0, Math.floor(a / 20)); i < n && i * 20 <= b; i++) need[i] = 1; };
  // nothing that kills is in the picture before he has said what a spike is: until then the floor lies under it
  E.lo = x => { const u = Math.max(0, Math.min(1, (x - x17 + 330) / 330)); return E0(x) - 84 * (1 - u * u * (3 - 2 * u)); };
  let was = -1e9; for (const q of P.path) if ((FLY.includes(q.mode) || q.grav < 0) && q.x > was + 15) { mark(q.x - 260, q.x + 330); was = q.x; } for (const p of P.pads) if (p.dir < 0) mark(p.x0 - 200, p.x1 + 200);
  const lid = x => !!need[Math.max(0, Math.min(n - 1, Math.round(x / 20)))], R = BP.solids(GD, P, E, { ...SOLID, free: (x, y) => !(y > E.hi(x) - 60 && y > E.lo(x) + 90 && !lid(x)) }); // (a held button may carry him through the two talking chapters: saws in the open there would only be in the way)
  const quiet = R.guards.filter(g => g.x < xB(64) || g.x > xB(286) || P.gates.some(q => q.kind === "big" && g.x > q.x && g.x < q.x + 240)), objects = R.objects.filter(q => !(q.id === BP.SAW && quiet.some(g => Math.abs(g.x - q.x) < 0.6 && Math.abs(g.y - q.y) < 0.6))); return { ...R, objects, guards: R.guards.filter(g => !quiet.includes(g)), E, lid };
}
module.exports = { solid, layout, ROOM, SOLID, SONG, SONG_FROM, PERIOD, T0, Y0, B, PARTS, ENDB };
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
