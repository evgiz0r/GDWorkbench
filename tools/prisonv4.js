// node tools/prisonv4.js [--check] [--fixed N] [--out levels/lab/gdlm_119_prison_v4.gdlvl]
//
// GDLM 119 prison escape v4: built STRAIGHT from Evgeni's sketch (sketch board, doc "prison escape" v190; a copy of the part
// built so far in knowledge/sketches/prison_escape_v190_opening.json). His words 2026-12-14 21:07: "you are doing the things
// according to my sketch? the thing in the current viewer is not my scenario or layout"; "i also want the prison/details to be
// more detailed . more 3d ( structures/hazards ) more details". PRISON.md "v4".
//
// The sketch read in GD units (lib/sketchink.js shapes(), frame x0 135, y0 297, k 3: 1 sketch unit = 3 GD units), then moved
// right by DX so the start can teleport forward into our cell (the player spawns on GD's ground; no ground play):
//   1. our cell (his long cell, sketch x 132-178): a red pad... his path starts on the ROOF, so a BLUE pad under the gate in
//      its barred roof takes us up to the corridor's roof upside down. The roommate (the prisoner, 1 s ahead) goes first.
//   2. the corridor between the cells: roof 720, floor 600 (his lines). His red marks: the upper cells' barred floors on the
//      roof (x 210-450), the lower cell's barred roof on the floor (x 540-840). His two blue orbs (x 208 / 496, mid height):
//      jump + orb flips us down under the upper bars, then up over the lower ones. Fixed, his path.
//   3. a UFO portal (free mode: his maze is 1000 units tall, no band) into the door maze: his 5 columns of stacked boxes,
//      a red line between two boxes = a locked cell door (2 / 3 / 4 / 3 / 2 doors as drawn). Each attempt rolls which door
//      of each column opens (a 1912 chain); the prisoner flies ahead and his doors slide up as he comes (no pops). Columns
//      are his, the gaps between them widened to GAP blocks so a UFO can change doors (his are 2-4 blocks).
//   4. his exit corridor, his ship portal and ship corridor (3 lanes behind a random gate, gravity, saws on a rail), guards.
//   5. his cube room and code gates (CODE below): the roommate falls into a cell and shouts a code; 4 gates, each door random.
// --fixed N = the copy for the viewer with variant N only (0 = his own drawn path); without it the random level.
// --check = the sim checks only (exit 1 if one fails).
"use strict";
const fs = require("fs"), path = require("path");
const { GD, writeGdlvl } = require("./io.js"), { build } = require("./make.js");
const G = require("./grounded.js"), SF = require("./startfade.js");
const PK = require("./prisonkit.js"), { CH, T } = PK, { o, inG, chan, trig, toggle, alpha, move, lockX, zoom, txt } = T;
const INK = require("../lib/sketchink.js");
const arg = (k, d) => { const i = process.argv.indexOf("--" + k); return i >= 0 ? process.argv[i + 1] : d; };
const OUT = path.join(__dirname, "..", arg("out", "levels/lab/gdlm_119_prison_v4.gdlvl"));
const FIXED = arg("fixed", null) != null ? +arg("fixed") : null;
const SK = require("../knowledge/sketches/prison_escape_v190_opening.json");
const quiet = f => { const l = console.log, w = console.warn; console.log = () => {}; console.warn = () => {}; try { return f(); } finally { console.log = l; console.warn = w; } };
const TPS = 240, U = 311.58, LEAD = 1.0, ZOOM = 0.7, B = 30;
let HDR = {};
const DX = 660, GAP = 8, NV = +arg("nv", 10), ROLL_X = 300;
const GR = { guide: 2090, sign: 2091, cube: 2080, cubeC: 2081, ufo: 2082, ship: 2083, shipC: 2084, cover: 2095, gate: 2096,
  room: 2100, pick: 2130, link: 2160, door: 2200, ovl: 2300, inmate: 2400, lane: 2500, lovl: 2510, lroom: 2520, lpick: 2530, llink: 2540, saw: 2550,
  cdoor: 2600, cslab: 2650, cch: 2700, cpick: 2750, trap: 2790, trapHit: 2791, shout: 2792, hud: 2793,
  escDoor: 3200, cellDoor: 3201, sirR: 3202, sirB: 3203, alarm: 3204, crDoor: 3205, car: 3206, camAim: 3207, pol: 3208, polW: 3212, carW: 3218,
  smoke: 3220, cam: 3250, follow: 3300 };      // follow: 10 groups per follower (guide, cube, cubeC, ufo, ship, shipC)
const cl = s => { const c = { ...s }; for (const k in c) if (c[k] && typeof c[k] === "object") c[k] = Array.isArray(c[k]) ? c[k].slice() : { ...c[k] }; return c; };
const tickOfX = (p, x) => { const i = p.findIndex(s => s.x >= x); if (i >= 0) return i; const e = p.length - 1; return Math.round(e + (x - p[e].x) / U * TPS); };
const tap = (t, d = 3) => [{ tick: t, type: "press" }, { tick: t + d, type: "release" }];
function rng(seed) { let s = seed >>> 0 || 1; return () => (s = Math.imul(s ^ (s >>> 15), 0x2C1B3C6D) + 0x9E3779B9 >>> 0, (s >>> 8) / 16777216); }
const snap = v => Math.round(v / B) * B;
const blk = (x, y, ch = CH.plat) => chan(o(1, x, y), ch);

// ---- his sketch, read
// the board's y points up (lib/sketchink.js frame); y0 -150: his lowest stroke (the ship corridor's dip, sketch y -116) 3 rows up
const F = INK.frame({ x0: 135, y0: -150, k: 3 }), R = INK.shapes(SK, F, {});
const COLS = INK.columns(R.boxes.filter(b => b.x0 > 1000), R.reds).filter(c => c.doors.length);
const orbs = R.stamps.filter(s => s.what === "orb:blue").sort((a, b) => a.x - b.x), shipSt = R.stamps.find(s => s.what === "portal:ship");
const FL = snap(F.gy(54)), CE = FL + 120;                               // his corridor: floor line sketch y 52-60, roof 91-99 (4 blocks)
const CELL = { x0: 60, x1: snap(F.gx(178)) + DX, y0: CE + 30, y1: CE + 120 };   // our cell ON the corridor's roof (his box x 131-179 over it), long (his "a bit longer")
const GATE = [CELL.x1 - 150, CELL.x1 - 30];                       // his red line under our cell: its barred floor; the last 4 blocks slide away
const FLOOR_BARS = [snap(F.gx(205)) + DX, snap(F.gx(284)) + DX];   // the lower cell's barred roof (his red line on the floor)
const ROOF_BARS = [snap(F.gx(318)) + DX, snap(F.gx(414)) + DX];    // the upper cell's barred floor (his red line on the roof)
const ORB = orbs.map(s => ({ x: Math.round(s.x / 15) * 15 + DX, y: FL + 60 }));
const CORR_END = snap(F.gx(470)) + DX;                           // his corridor's end (roof to sketch x ~470)
const UFO_X = CORR_END - 45, GATE_X = 300;                       // the gate slides at x 300 (the roommate, 1 s ahead, is at it)

// ---- the maze: his columns at his widths and door heights, the gaps between them GAP blocks
const MZ = { x0: CORR_END + 60 };
{ let x = MZ.x0 + 210;                  // 7 blocks from the UFO portal to his first column (a UFO needs them to reach its top door)
  MZ.cols = COLS.map((c, j) => {
    const w = snap(c.x1 - c.x0) || B, x0 = x; x += w + GAP * B;
    const boxes = c.boxes.map(b => ({ r0: Math.round(b.y0 / B), r1: Math.round(b.y1 / B) - 1 }));
    const doors = c.doors.map(d => ({ r0: Math.round(d.y0 / B), r1: Math.round(d.y1 / B) - 1, x: x0 + snap(d.x - c.x0) }))
      .map(d => Object.assign(d, { x: Math.max(x0 + 15, Math.min(x0 + w - 15, d.x - (d.x % 30) + 15)), mid: 15 * (d.r0 + d.r1 + 1) }));
    return { x0, x1: x0 + w, boxes, doors };
  });
  MZ.x1 = x - GAP * B + 90;
  MZ.floor = 30 * Math.min(...MZ.cols.map(c => c.boxes[c.boxes.length - 1].r0)) - 30; MZ.roof = 30 * (Math.max(...MZ.cols.map(c => c.boxes[0].r1)) + 3);
}
// his exit corridor (sketch x 1003-1118: roof y 675, floor y 439) and his ship portal, moved with the maze's right end
const EXIT = { x0: MZ.x1 + 60, floor: snap(F.gy(75)), roof: snap(F.gy(150)) - 15 };
EXIT.ship = EXIT.x0 + 150; EXIT.shipY = (EXIT.floor + EXIT.roof) / 2;

// ---- his ship corridor (sketch x 1114-2935, knowledge/sketches/prison_escape_v190_rest.json), at his scale from his ship portal:
// his white strokes are the walls (lib/sketchink.js regions(): the air is what his blue path reaches, 2 blocks of concrete
// round it), the islands split it into three lanes and his red column across them (x 1822) is a gate: each attempt one lane's
// gate opens (a second roll), the prisoner flies that lane. Gravity up (x 2207) and down (2907) as stacks across the corridor;
// his red line with two circles (2440-2747) = a barbed live wire with two workshop saws on it. The cube room comes next round.
const SK2 = require("../knowledge/sketches/prison_escape_v190_rest.json");
const SH = { X: sx => EXIT.ship + (sx - 1085.9) * 3, Y: sy => F.gy(sy) };
{ const its = SK2.items.filter(i => i.pts && i.pts[0][0] > 1100 && i.pts[0][0] < 2945);
  const tiny = i => { const xs = i.pts.map(p => p[0]), ys = i.pts.map(p => p[1]); return INK.isLoop(i.pts) && Math.max(...xs) - Math.min(...xs) < 30 && Math.max(...ys) - Math.min(...ys) < 30; };
  const G2 = pts => pts.map(([a, b]) => [SH.X(a), SH.Y(b)]);
  SH.circles = its.filter(i => i.col === "#ffffff" && tiny(i)).map(i => { const xs = i.pts.map(p => p[0]), ys = i.pts.map(p => p[1]);
    return { x: SH.X((Math.min(...xs) + Math.max(...xs)) / 2), y: SH.Y((Math.min(...ys) + Math.max(...ys)) / 2), r: 1.5 * (Math.max(...xs) - Math.min(...xs)) }; });
  SH.walls = its.filter(i => i.k === "stroke" && i.col === "#ffffff" && !tiny(i)).map(i => G2(i.pts));
  SH.reds = its.filter(i => i.k === "stroke" && i.col === "#ff6b6b").map(i => G2(i.pts));
  SH.trail = G2(SK2.items.find(i => i.k === "trail").pts.filter(p => p[0] < 2935));
  SH.c0 = Math.floor(SH.X(1114) / B); SH.c1 = Math.floor(SH.X(2945) / B);
  const eF = Math.round(EXIT.floor / B), eR = Math.round((EXIT.roof - 15) / B) - 1, oF = Math.ceil(SH.Y(296) / B) + 1, oR = Math.floor(SH.Y(388) / B) - 1;
  SH.endRows = [oF, oR];
  SH.reg = INK.regions(SH.walls, SH.trail, { box: { x0: SH.c0 * B, x1: SH.c1 * B + 1, y0: 60, y1: 2400 }, thick: 2, open: [[SH.c0, eF, eR], [SH.c1, oF, oR]] });
  const col = sx => Math.floor(SH.X(sx) / B);
  SH.gateC = col(1822); SH.lanes = SH.reg.runs(SH.gateC);                     // bottom lane first
  const ty = INK.pathY(SH.trail, SH.gateC * B + 15); SH.his = SH.lanes.findIndex(([a, b]) => ty >= a * B && ty <= (b + 1) * B);
  const run = (c, y) => SH.reg.runs(c).find(([a, b]) => y >= a * B - 15 && y <= (b + 1) * B + 15);
  SH.gravUp = { c: col(2207), run: run(col(2207), INK.pathY(SH.trail, SH.X(2207))) };
  SH.gravDown = { c: col(2907), run: run(col(2907), INK.pathY(SH.trail, SH.X(2907))) };
  SH.endFloor = oF * B; SH.endRoof = (oR + 1) * B;
  // each lane's aim line: his drawn trail for his lane, the middle way through the air (sketchink airPath) for the others
  const inC = [SH.c0, Math.round((eF + eR) / 2)], outC = [SH.c1, Math.round((oF + oR) / 2)];
  // his live wire and saws (2 cells of margin) are no way through: his trail is drawn across the wire's first stretch
  // his red line with two circles on it (sketch x 2440-2747): a saw TRACK, the saws running on it (his trail crosses the line
  // between them); the three strokes joined into one rail, each saw at its drawn spot along it
  SH.rail = [].concat(...SH.reds.filter(p => p[0][0] > SH.X(1900)).sort((a, b) => a[0][0] - b[0][0]));
  { let acc = 0; const d = [0]; for (let i = 1; i < SH.rail.length; i++) d.push(acc += Math.hypot(SH.rail[i][0] - SH.rail[i - 1][0], SH.rail[i][1] - SH.rail[i - 1][1]));
    for (const c of SH.circles) { let bi = 0, bd = 1e9; SH.rail.forEach((p, i) => { const e = Math.hypot(p[0] - c.x, p[1] - c.y); if (e < bd) { bd = e; bi = i; } }); c.at = d[bi]; } }
  const block = new Set(), mark = (x, y, m) => { for (let dc = -m; dc <= m; dc++) for (let dr = -m; dr <= m; dr++) block.add((Math.floor(x / B) + dc) + "," + (Math.floor(y / B) + dr)); };
  for (const c of SH.circles) mark(c.x, c.y, 2 + Math.ceil((c.r + 50) / B));
  SH.block = block;
  SH.aims = SH.lanes.map(([a, b], l) => { if (l === SH.his) return INK.trailPath(SH.reg, SH.trail, { block, from: inC, to: outC });
    const g = [SH.gateC, Math.round((a + b) / 2)], p1 = INK.airPath(SH.reg, inC, g, { block }), p2 = INK.airPath(SH.reg, g, outC, { block });
    return p1 && p2 ? p1.concat(p2.slice(1)) : null; });
}
// ---- his cube room and the code gates (sketch x 2900-5160, read y-up): the ship comes out of his corridor through a cube portal
// onto the roof of a cell; the roommate (still 1 s ahead) drops through its trapdoor, lands inside and shouts a 4-digit code;
// we run on over its roof (one gap over the cell's live floor), drop to the hall floor and meet his 4 gates, each a column with
// a LOW and an UPPER cell door. Each attempt rolls each gate's open door (4 rolls of 50%); the open one slides away only when we
// are ~0.45 s from it, too late to guess, so the code (low / upper door digits per gate) is what tells the way. His mechanics:
// gate 1 a blue orb (up = flip and run the ceiling), gate 2 a yellow orb (up = jump + orb), gate 3 a yellow pad (up = ride it,
// low = jump over it), gate 4 a raised platform with a gap and a shelf (up = jump the gap, low = fall into it). Then out.
const CODE = (() => {
  const CP = (SH.c1 + 9) * B, Y0 = SH.endFloor, YL = Y0 - 180, TOP = SH.endRoof;
  const CX = sx => CP + 150 + (sx - 2969) * 2.4;
  const C = { CP, Y0, YL, TOP, RX0: snap(CX(2969)), RX1: snap(CX(3350)) };
  C.trap = [snap(CX(2995)), snap(CX(3070))]; C.TX = (C.trap[0] + C.trap[1]) / 2;
  C.gap2 = [C.RX1 - 150, C.RX1 - 30]; C.DROP = snap(CX(3465));
  C.gx = [3710, 4075, 4444, 4807].map(s => snap(CX(s)) + 15);
  C.DIG = [[3, 8], [1, 7], [4, 6], [2, 9]];                    // [low door, upper door] digit per gate
  C.HIS = [0, 1, 1, 0];                                        // his drawn trail: low, up, up, low -> "3 7 6 2"
  C.orb1 = snap(C.gx[0] - 270) + 15; C.ceil1 = [C.orb1 - 75, C.gx[0] + 195]; C.grav1 = C.gx[0] + 150;
  C.orb2 = C.gx[1] - 70; C.pad3 = C.gx[2] - 68;
  C.shelf = [C.gx[3] - 135, C.gx[3] + 75]; C.gap4 = [C.shelf[0] - 120, C.shelf[0]]; C.plat = [C.gap4[0] - 240, C.gap4[0]];
  C.ESC = snap(CX(5110));
  // the ending (his: "me and him enter a car and drive away, while all the cops run out of the building"; "dont end the
  // structure"): our car waits in the street ESC + 450; at it we are gone (hidden), the view holds still (a static camera) while
  // the car drives off and the guards burst out of the door; the level's end trigger 3.6 s after; the street runs on far past it
  C.xCar = snap(C.ESC + 450) + 15; C.END = snap(C.xCar - 30 + 3.6 * U); C.street = C.END + 1800;
  C.door = (g, k) => k ? [YL + 120, YL + 210] : [YL, YL + 90];  // every door the same: low 3 rows, a row of wall, upper 3 rows (his: "all the gates in the end to be same size")
  return C;
})();
const END = CODE.END;
// ---- the flying parts' walls kill (his: "walls in the flying to be able kill the player"): every face of the ship corridor's
// concrete next to its air, the exit corridor from the ship portal on and the end corridor up to the cube portal get a live
// lining (kit liveFaces: hidden small saws + a red live strip with sparks). And the pockets between those walls are filled with
// concrete (his "holes up and bottom": thin walls with empty brick behind them read as holes)
const LINE = (() => {
  const air = SH.reg.air, cells = [...SH.reg.solid.keys()].map(k => k.split(",").map(Number));
  const lane = new Set(); SH.lanes.forEach(([a, b]) => { for (let r = a; r <= b; r++) lane.add(SH.gateC + "," + r); });
  const isAir = (c, r) => air.has(c + "," + r) && !(SH.block && SH.block.has(c + "," + r) && false);
  const faces = [];
  for (const [c, r] of cells) for (const [dc, dr] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) if (isAir(c + dc, r + dr) && !lane.has((c + dc) + "," + (r + dr)))
    faces.push({ x: c * B + 15 + dc * 15, y: r * B + 15 + dr * 15, nx: dc, ny: dr });
  for (let x = Math.ceil((EXIT.ship + 75) / B) * B + 15; x < SH.c0 * B; x += 30) faces.push({ x, y: EXIT.floor, nx: 0, ny: 1 }, { x, y: EXIT.roof, nx: 0, ny: -1 });
  for (let x = (SH.c1 + 1) * B + 15; x < CODE.CP - 90; x += 30) faces.push({ x, y: CODE.Y0, nx: 0, ny: 1 }, { x, y: CODE.TOP, nx: 0, ny: -1 });
  const all = PK.liveFaces(faces, {});
  return { hit: all.filter(q => q.id === 1705), look: all.filter(q => q.id !== 1705), n: faces.length };
})();
function massFill() {
  const out = [], rect = (x0, x1, y0, y1) => { if (x1 - x0 < 1 || y1 - y0 < 1) return;
    for (let x = x0; x < x1; x += 600) { const w = Math.min(600, x1 - x); out.push(o(211, x + w / 2, (y0 + y1) / 2, { 21: CH.plat, 24: -1, 25: -30, 128: w / 30, 129: (y1 - y0) / 30 })); } };
  const g = SH.reg, R0 = g.r0 != null ? g.r0 : 2, R1 = g.r1 != null ? g.r1 : 80;
  for (let c = SH.c0; c <= SH.c1; c++) { let r = R0;
    while (r <= R1) { if (g.air.has(c + "," + r) || g.solid.has(c + "," + r)) { r++; continue; } let e = r; while (e + 1 <= R1 && !g.air.has(c + "," + (e + 1)) && !g.solid.has(c + "," + (e + 1))) e++;
      rect(c * B, c * B + B, r * B, (e + 1) * B); r = e + 1; } }
  rect(EXIT.x0 + 30, SH.c0 * B, MZ.floor, EXIT.floor - 30); rect(EXIT.x0 + 30, SH.c0 * B, EXIT.roof + 30, (R1 + 1) * B);
  rect((SH.c1 + 1) * B, CODE.RX0 - 30, CODE.Y0 - 420, CODE.Y0 - 30); rect((SH.c1 + 1) * B, CODE.ESC + 30, CODE.TOP + 30, CODE.TOP + 450);
  rect(CODE.RX0 - 30, CODE.ESC + 30, CODE.YL - 420, CODE.YL - 30);
  return out;
}
if (process.argv.includes("--dims")) { console.log(JSON.stringify({ CODE, c0: SH.c0 * B, c1: SH.c1 * B, EXIT, MZ: [MZ.x0, MZ.x1, MZ.floor, MZ.roof], CORR_END, FL, CE, CELL, lanes: SH.lanes, reg: [SH.reg.r0, SH.reg.r1], endRows: SH.endRows })); process.exit(0); }
if (process.argv.includes("--shipmap")) {   // debug: his ship corridor as read (# solid, . air, L lane gate column)
  const g = SH.reg; let rows = [];
  for (let r = g.r1; r >= g.r0; r--) { let l = String(r).padStart(4) + " "; for (let c = g.c0; c <= g.c1; c++) l += c === SH.gateC ? (g.air.has(c + "," + r) ? "L" : "|") : SH.block && SH.block.has(c + "," + r) && g.air.has(c + "," + r) ? "x" : g.air.has(c + "," + r) ? "." : g.solid.has(c + "," + r) ? "#" : " "; rows.push(l); }
  fs.writeFileSync("/tmp/shipmap.txt", rows.join("\n"));
  console.log(SH.reds.map(r => r.map(p => p.map(Math.round)).filter((_, i, a) => i % Math.ceil(a.length / 6) === 0 || i === a.length - 1))); console.log("trail", [6000,6348,7000,7500,7800,8200,8485,8700,8828,9000,9200,9400].map(x => [x, Math.round(INK.pathY(SH.trail, x))])); console.log({ X1822: SH.X(1822), c0: SH.c0, c1: SH.c1, lanes: SH.lanes, his: SH.his, up: SH.gravUp, down: SH.gravDown, end: SH.endRows, exit: [EXIT.floor, EXIT.roof], circles: SH.circles, nred: SH.reds.length, air: g.air.size });
  process.exit(0);
}

// ---- variants: one door per column; neighbours at most MAXDY apart (a UFO changes height between two columns)
const MAXDY = 330;
function variants() {
  const all = [];
  const rec = (j, seq) => { if (j === MZ.cols.length) { all.push(seq.slice()); return; }
    MZ.cols[j].doors.forEach((d, k) => { if (j && Math.abs(d.mid - MZ.cols[j - 1].doors[seq[j - 1]].mid) > MAXDY) return; seq.push(k); rec(j + 1, seq); seq.pop(); }); };
  rec(0, []);
  // his own drawn path first (the yellow trail through each column)
  const trail = Object.values(R.paths).find(p => p[0][0] > 900) || [];
  const his = COLS.map((c, j) => { const y = INK.pathY(trail, (c.x0 + c.x1) / 2), ds = MZ.cols[j].doors;
    let best = 0; ds.forEach((d, k) => { if (Math.abs(d.mid - y) < Math.abs(ds[best].mid - y)) best = k; }); return best; });
  const key = s => s.join(""), out = [his], seen = new Set([key(his)]), Rn = rng(119);
  const pool = all.filter(s => !seen.has(key(s)));
  while (out.length < NV + 6 && pool.length) { const s = pool.splice(Math.floor(Rn() * pool.length), 1)[0]; out.push(s); }
  return { all: all.length, list: out };
}

// ---- solids of the world (picks: the open door of each column; null = every door closed)
function solids(seq, lane, combo) {
  const out = [];
  // the start: a forward teleport into our cell
  out.push(o(2902, 20, 45, { 51: GR.cover + 1, 11: 1, 36: 1, 350: 1, 135: 1 }), inG(o(2064, CELL.x0 + 45, CELL.y0 + 15, { 135: 1 }), GR.cover + 1));
  // our cell on the corridor's roof: its barred floor (his red line; no live wire on our side), walls, roof; the last 4 bars
  // are the gate (group gate, solid): they slide away before we get there and we drop into the corridor
  for (const q of PK.barsRow(CELL.x0 - 30, GATE[0], CE + 30, 1, {})) if (q.id === 1) out.push(q);
  for (const q of PK.barsRow(GATE[0], GATE[1], CE + 30, 1, { group: GR.gate })) if (q.id === 1) out.push(q);
  for (let x = GATE[1] + 15; x <= CELL.x1 + 15; x += 30) out.push(blk(x, CE + 15));
  for (let y = CELL.y0 + 15; y < CELL.y1 + 30; y += 30) out.push(blk(CELL.x0 - 45, y), blk(CELL.x1 + 15, y));
  for (let x = CELL.x0 - 45; x <= CELL.x1 + 15; x += 30) out.push(blk(x, CELL.y1 + 15));
  out.push(move(GATE_X, GR.gate, -(GATE[1] - GATE[0]) - 30, 0, 0.35, 2));
  out.push(o(84, ORB[0].x, ORB[0].y), o(84, ORB[1].x, ORB[1].y));
  // the corridor: floor (plain, the lower cell's barred roof, plain) and roof (plain, the upper cell's barred floor, plain)
  for (let x = GATE[0] - 60; x < CORR_END; x += 30) {
    const xc = x + 15;
    if (!(xc > FLOOR_BARS[0] && xc < FLOOR_BARS[1])) out.push(blk(xc, FL - 15));
    if (xc > CELL.x1 + 30 && !(xc > ROOF_BARS[0] && xc < ROOF_BARS[1])) out.push(blk(xc, CE + 15));
  }
  for (let y = FL + 15; y < CE + 30; y += 30) out.push(blk(GATE[0] - 75, y));                 // the corridor's left end
  for (const q of PK.barsRow(FLOOR_BARS[0], FLOOR_BARS[1], FL, 1, {})) if (q.id === 1 || q.id === 39) out.push(q);
  for (const q of PK.barsRow(ROOF_BARS[0], ROOF_BARS[1], CE, -1, {})) if (q.id === 1 || q.id === 39) out.push(q);
  out.push(o(10, UFO_X, (FL + CE) / 2), inG(o(111, UFO_X, (FL + CE) / 2, { 111: 1 }), 0));              // gravity normal + UFO (free mode)
  // the maze hall: closed left (under the corridor floor, over its roof), roof and a live floor
  for (let y = MZ.floor + 15; y < FL - 30; y += 30) out.push(blk(CORR_END + 15, y));
  for (let y = CE + 45; y < MZ.roof; y += 30) out.push(blk(CORR_END + 15, y));
  for (let x = CORR_END + 15; x <= EXIT.x0 + 15; x += 30) out.push(blk(x, MZ.roof + 15));
  for (const q of PK.barsRow(CORR_END + 30, EXIT.x0, MZ.floor, 1, {})) if (q.id === 1 || q.id === 39) out.push(q);
  MZ.cols.forEach((c, j) => {
    const top = MZ.roof / 30, rows = new Set();
    c.boxes.forEach((b, i) => { const r0 = i === c.boxes.length - 1 ? MZ.floor / 30 : b.r0, r1 = i === 0 ? top - 1 : b.r1; for (let r = r0; r <= r1; r++) rows.add(r); });
    for (const r of rows) for (let x = c.x0 + 15; x < c.x1; x += 30) out.push(blk(x, 30 * r + 15));
    c.doors.forEach((d, k) => { if (seq && seq[j] === k) return;
      for (let r = d.r0; r <= d.r1; r++) out.push(Object.assign(inG(o(1, d.x, 30 * r + 15, { 21: CH.hid }), GR.door + 10 * j + k), { door: [j, k] })); });
  });
  // the exit: the hall's right wall round his corridor, the corridor, his ship portal (free: his corridor is 2000 units tall)
  for (let y = MZ.floor + 15; y < MZ.roof; y += 30) if (y < EXIT.floor || y > EXIT.roof) out.push(blk(EXIT.x0 + 15, y));
  for (let x = EXIT.x0 + 15; x < SH.c0 * B; x += 30) out.push(blk(x, EXIT.floor - 15), blk(x, EXIT.roof + 15));
  out.push(o(13, EXIT.ship, EXIT.shipY, { 111: 1 }));
  out.push(...shipSolids(lane));
  out.push(...codeSolids(combo));
  out.push(...LINE.hit);
  return out;
}

// his cube room and code gates (CODE above); combo = the open door per gate (0 low, 1 upper), null = every door closed
function codeSolids(combo) {
  const out = [], C = CODE, { Y0, YL, TOP } = C, row = (x0, x1, y) => { for (let x = x0 + 15; x < x1; x += 30) out.push(blk(x, y)); };
  // the end corridor on to the room: floor Y0, roof TOP; the cube portal stack
  row((SH.c1 + 1) * B, C.RX0, Y0 - 15); row((SH.c1 + 1) * B, C.ESC, TOP + 15);
  for (const y of [Y0 + 35, Y0 + 105, Y0 + 175]) out.push(o(12, C.CP, y));
  // the cell: its roof (we run on it; the trapdoor is solid for us, drawn as a hatch that opens only for him), walls, floor
  for (let x = C.RX0 + 15; x < C.DROP; x += 30) { if (x > C.gap2[0] && x < C.gap2[1]) continue;
    out.push(x > C.trap[0] && x < C.trap[1] ? inG(o(1, x, Y0 - 15, { 21: CH.hid }), GR.trapHit) : blk(x, Y0 - 15)); }
  for (let y = YL + 15; y < Y0 - 30; y += 30) { out.push(blk(C.RX0 + 15, y)); if (y > YL + 90) out.push(blk(C.RX1 - 15, y)); }   // the right wall's foot: his door out (deco)
  for (let y = YL - 15; y < Y0 - 30; y += 30) out.push(blk(C.RX0 - 15, y));
  row(C.RX0, C.gap2[0] - 30, YL - 15); row(C.gap2[1] + 30, C.ESC + 30, YL - 15);
  for (const q of PK.barsRow(C.gap2[0] - 30, C.gap2[1] + 30, YL, 1, {})) if (q.id === 1 || q.id === 39) out.push(q);
  // gate 1: his blue orb, a low ceiling over it to the gate (up = flip, run it upside down), gravity back down after the gate
  out.push(o(84, C.orb1, YL + 15));
  for (let x = C.ceil1[0] + 15; x < C.ceil1[1]; x += 30) for (let y = YL + 225; y < TOP; y += 30) out.push(blk(x, y));
  for (const y of [YL + 35, YL + 105, YL + 175]) out.push(o(10, C.grav1, y));
  // gate 2: his yellow orb; gate 3: his yellow pad
  out.push(o(36, C.orb2, YL + 75), o(35, C.pad3, YL + 2));
  // gate 4: a ramp up 3 rows to a platform, a gap, a one-row shelf through the gate's middle
  for (let i = 0; i < 3; i++) { const x = C.plat[0] - 75 + 30 * i; out.push(o(1338, x, YL + 15 + 30 * i, { 21: CH.plat })); for (let r = 0; r < i; r++) out.push(blk(x, YL + 15 + 30 * r)); }
  for (let x = C.plat[0] + 15; x < C.plat[1]; x += 30) for (let r = 0; r < 3; r++) out.push(blk(x, YL + 15 + 30 * r));
  row(C.shelf[0], C.shelf[1], YL + 105);
  // the gates: each a column of wall with a low and an upper door (hidden hitboxes, one group each: the open one goes)
  C.gx.forEach((x, g) => {
    if (g !== 3) out.push(blk(x, YL + 105));
    for (let y = YL + 225; y < TOP; y += 30) if (!(g === 0 && x > C.ceil1[0] && x < C.ceil1[1])) out.push(blk(x, y));
    [0, 1].forEach(k => { if (combo && combo[g] === k) return; const [a, b] = C.door(g, k);
      for (let y = a + 15; y < b; y += 30) out.push(inG(o(1, x, y, { 21: CH.hid }), GR.cdoor + 10 * g + k)); });
  });
  // the way out: the hall's outer wall with a hole at the floor; outside, the yard to the end
  for (let y = YL + 135; y < TOP; y += 30) out.push(blk(C.ESC + 15, y));
  row(C.ESC + 30, C.street, YL - 15);
  return out;
}

// his ship corridor's solids: the concrete round the air, the lane gates (every lane's hitbox but the open one's), the gravity
// stacks across the corridor, his live wire with its two saws
function shipSolids(lane) {
  const out = [];
  for (const k of SH.reg.solid.keys()) { const [c, r] = k.split(",").map(Number); out.push(blk(c * B + 15, r * B + 15)); }
  SH.lanes.forEach(([a, b], l) => { if (l === lane) return; for (let r = a; r <= b; r++) out.push(inG(o(1, SH.gateC * B + 15, r * B + 15, { 21: CH.hid }), GR.lane + l)); });
  const stack = (g, id) => { const y0 = g.run[0] * B, y1 = (g.run[1] + 1) * B, n = Math.max(1, Math.min(4, Math.ceil((y1 - y0) / 90)));
    for (let i = 0; i < n; i++) out.push(o(id, g.c * B + 15, y0 + (y1 - y0) * (i + 0.5) / n)); };
  stack(SH.gravUp, 11); stack(SH.gravDown, 10);
  out.push(...PK.sawRail(SH.rail, {}));
  SH.circles.forEach((c, i) => out.push(...PK.shopSaw(c.x, c.y, c.r, GR.saw + i, {}), ...PK.railRide(GR.saw + i, SH.rail, c.at, EXIT.x0, END, { amp: 70, secs: 1.6 })));
  return out;
}

// ---- planning: the opening's presses (a jump + its orb press, twice), found in the sim, each in the middle of its window
function planOpening(W) {
  const ev = [];
  const stage = (xDone, t0, t1) => {     // a jump at t1 and an orb press at t2: the pair in the middle of the window that gets past xDone alive
    const good = [];
    for (let a = t0; a < t1; a++) for (let b = a + 6; b < a + 60; b++) {
      const p = GD.run(W, ev.concat(tap(a), tap(b))).path;
      if (p.some(s => s.x > xDone && !s.dead)) good.push([a, b]);
    }
    if (!good.length) throw new Error("no presses past x " + xDone);
    const as = [...new Set(good.map(g => g[0]))], a = as[Math.floor(as.length / 2)], bs = good.filter(g => g[0] === a).map(g => g[1]);
    const pick = [a, bs[Math.floor(bs.length / 2)]];
    ev.push(...tap(pick[0]), ...tap(pick[1]));
    return { win: [as[0], as[as.length - 1]], b: [bs[0], bs[bs.length - 1]] };
  };
  const p0 = GD.run(W, []).path;
  const tLand = p0.findIndex(s => s.grounded && s.y < FL + 30);          // dropped through the gate onto the corridor's floor
  if (tLand < 0) throw new Error("no drop into the corridor (" + (p0[p0.length - 1].why || "?") + " at x " + Math.round(p0[p0.length - 1].x) + ")");
  const w1 = stage(FLOOR_BARS[1] + 30, tLand + 1, tickOfX(p0, FLOOR_BARS[0]));
  const p1 = GD.run(W, ev).path, tRoof = p1.findIndex((s, i) => i > tLand && s.grounded && s.y > CE - 30);   // flipped onto the roof
  const w2 = stage(ROOF_BARS[1] + 60, tRoof + 1, tickOfX(p1, ROOF_BARS[0]));
  return { ev, wins: [w1, w2] };
}
// the UFO through the doors: a beam over 4-tick chunks, tapped (a UFO press is a tap), aimed at each open door's middle
// the maze's aim (each open door's middle) and its door penalty
function mazeAim(s0, seq, aimEnd) {
  const pts = [[s0.x, s0.y]];
  MZ.cols.forEach((c, j) => { const d = c.doors[seq[j]]; pts.push([c.x0 - 20, d.mid], [c.x1 + 10, d.mid]); });
  pts.push([EXIT.x0 - 10, aimEnd], [EXIT.x0 + 400, aimEnd]);
  const near = (x, y) => { for (const c of MZ.cols) if (x > c.x0 - 30 && x < c.x1 + 20) { const d = c.doors[seq[MZ.cols.indexOf(c)]]; const m = Math.abs(y - d.mid) - (15 * (d.r1 - d.r0 + 1) - 22); return m > 0 ? m * m : 0; } return 0; };
  return { aim: x => INK.pathY(pts, x), near };
}
// a ship lane's aim: the lane's line through his corridor, his ship portal's height before it, the end corridor's middle after
function laneAim(l) {
  const L = SH.aims[l]; if (!L) return null;
  const pts = [[EXIT.ship - 30, EXIT.shipY], [SH.c0 * B - 30, EXIT.shipY]].concat(L.filter(p => p[0] > SH.c0 * B && p[0] < SH.c1 * B),
    [[SH.c1 * B + 60, (SH.endFloor + SH.endRoof) / 2], [END + 600, (SH.endFloor + SH.endRoof) / 2]]);
  return { aim: x => INK.pathY(pts, x), near: () => 0 };
}
// a flight along an aim line: a beam over 4-tick chunks (a UFO press is a tap, a ship holds), cost = distance off the aim
function flyPlan(W, s0, A, xEnd, mode = "ufo") {
  const CH4 = 4, BEAM = 120, GAPT = mode === "ufo" ? 26 : 0, aim = A.aim, near = A.near;
  let beam = [{ s: cl(s0), held: false, cost: 0, hs: [], last: -999 }], far = null;
  for (let n = 0; n < 6000 && beam.length; n++) {
    if (beam.some(b => b.s.x >= xEnd)) break;
    const next = new Map();
    for (const b of beam) for (const h of [false, true]) {
      const press = h && !b.held;
      if (press && n * CH4 - b.last < GAPT) continue;
      if (mode === "ufo" && h && b.held) continue;
      const s = cl(b.s);
      for (let k = 0; k < CH4 && !s.dead; k++) GD.step(W, s, { press: press && k === 0, held: h });
      if (s.dead) { if (!far || s.x > far.x) far = s; continue; }
      const ofs = s.y - aim(s.x + 25), c = b.cost + ofs * ofs / 900 + near(s.x, s.y) + (h !== b.held ? 0.5 : 0);
      const key = Math.round(s.y / 3) + ":" + Math.round(s.vy * 2) + ":" + (h ? 1 : 0) + ":" + s.mode + ":" + (n * CH4 - b.last < GAPT ? 1 : 0);
      const old = next.get(key); if (!old || old.cost > c) next.set(key, { s, held: h, cost: c, hs: b.hs.concat(h), last: press ? n * CH4 : b.last });
    }
    beam = [...next.values()].sort((a, b) => a.cost - b.cost).slice(0, BEAM);
    if (process.env.PRISON_DBG && mode === "ship" && n % 40 === 0 && beam.length) { const b0 = beam[0].s; console.log(`    n${n} x ${Math.round(b0.x)} y ${Math.round(b0.y)} vy ${b0.vy.toFixed(1)} g ${b0.grav} aim ${Math.round(aim(b0.x))} beams ${beam.length} ys ${Math.round(Math.min(...beam.map(b => b.s.y)))}-${Math.round(Math.max(...beam.map(b => b.s.y)))}`); }
  }
  const best = beam.filter(b => b.s.x >= xEnd).sort((a, b) => a.cost - b.cost)[0];
  if (!best) { if (process.env.PRISON_DBG) console.log(`  ${mode} beam died at x ${Math.round(far.x)} y ${Math.round(far.y)} (aim ${Math.round(aim(far.x))}, ${far.why || "?"})`); return null; }
  const ev = []; let held = false;
  best.hs.forEach((h, i) => { if (h !== held) ev.push({ tick: s0.tick + i * CH4, type: h ? "press" : "release" }); held = h; });
  if (held) ev.push({ tick: s0.tick + best.hs.length * CH4, type: "release" });
  return ev;
}
function plan() {
  const V = variants(), W0 = GD.makeWorld(solids(V.list[0], SH.his), HDR);
  const OP = planOpening(W0);
  const p0 = GD.run(W0, OP.ev).path, t0 = tickOfX(p0, UFO_X + 40), s0 = p0[t0];
  if (!s0 || s0.mode !== "ufo") throw new Error("the opening does not reach the UFO (" + (p0[p0.length - 1].why || "?") + " at x " + Math.round(p0[p0.length - 1].x) + ")");
  const vs = [];
  const lanes = [SH.his, (SH.his + 1) % 3, (SH.his + 2) % 3].filter(l => SH.aims[l]);
  for (const seq of V.list) {
    if (vs.length >= NV) break;
    const lane = lanes[vs.length % lanes.length];
    const W = GD.makeWorld(solids(seq, lane), HDR);
    const ufo = flyPlan(W, s0, mazeAim(s0, seq, EXIT.shipY), EXIT.ship - 30);
    if (!ufo) { if (process.env.PRISON_DBG) console.log("  no UFO plan for", seq.join("")); continue; }
    if (process.env.PRISON_DBG) { const pU = GD.run(W, OP.ev.concat(ufo)).path, sS = pU[tickOfX(pU, EXIT.ship + 20)]; console.log("  ufo ok", seq.join(""), "ship state", sS && sS.mode, sS && Math.round(sS.y)); }
    const pU = GD.run(W, OP.ev.concat(ufo)).path, sS = pU[tickOfX(pU, EXIT.ship + 20)];
    if (!sS || sS.mode !== "ship") continue;
    const ship = flyPlan(W, sS, laneAim(lane), CODE.CP - 30, "ship");
    if (!ship) { if (process.env.PRISON_DBG) console.log("  no ship plan for", seq.join(""), "lane", lane); continue; }
    const v = { seq, lane, fly: OP.ev.concat(ufo, ship) };
    if (!CP_) CP_ = planCode(seq, lane, v.fly);
    v.ev = evFor(v, CODE.HIS);
    const e = GD.run(GD.makeWorld(solids(seq, lane, CODE.HIS), HDR), v.ev).path.pop();
    if (e.dead || e.x < END - 60) { if (process.env.PRISON_DBG) console.log("  code presses fail for", seq.join(""), lane, Math.round(e.x), e.why); continue; }
    vs.push(v);
  }
  if (!vs.length || vs[0].seq.join("") !== V.list[0].join("")) throw new Error("his own drawn path has no plan");
  return { V, OP, vs, CODEP: CP_ };
}
// ---- the code part's presses: one plan (a ship lands on the cell roof the same way whatever its lane: the cube's state there is
// the same, so the presses are shared): the jump over the roof gap, then per gate and door the presses (none, a tap, or a jump +
// an orb tap), each in the middle of its window, every way ending on the hall floor in the same state
let CP_ = null;
const evFor = (v, combo) => v.fly.concat(CP_.gap, ...combo.map((k, g) => CP_.gate[g][k]));
function simTo(W, s0, ev, xEnd) {
  const s = cl(s0), m = new Map(ev.map(e => [e.tick, e.type])); let held = false;
  for (let n = 0; n < 20000 && !s.dead && !s.done && s.x < xEnd; n++) { const e = m.get(s.tick); let press = false;
    if (e === "press") { press = true; held = true; } if (e === "release") held = false; GD.step(W, s, { press, held }); }
  return s;
}
function planCode(seq, lane, fly) {
  const C = CODE, Ws = [0, 1].map(k => GD.makeWorld(solids(seq, lane, [k, k, k, k]), HDR));
  const p = GD.run(Ws[0], fly).path, s0 = p[tickOfX(p, C.CP + 60)];
  if (!s0 || s0.mode !== "cube") throw new Error("the ship does not come out as a cube (" + (p[p.length - 1].why || "?") + " at x " + Math.round(p[p.length - 1].x) + ")");
  const ref = (s, y) => !s.dead && s.grounded && Math.abs(s.y - y) < 1 && Math.abs(s.vy) < 0.01 && s.grav > 0 && s.mode === "cube";
  const tickAt = (W, s, x) => s.tick + Math.round((x - s.x) / U * TPS);
  // the middle of the longest run of good taps (and for two taps: its first tap's middle, then the second's)
  const mid = a => { let best = [], cur = []; a.forEach((t, i) => { if (i && t !== a[i - 1] + 1) cur = []; cur.push(t); if (cur.length > best.length) best = cur.slice(); }); return best.length ? { t: best[Math.floor(best.length / 2)], w: [best[0], best[best.length - 1]] } : null; };
  const stage = (W, s, xEnd, yEnd, n, t0, t1) => {
    if (n === 0) return ref(simTo(W, s, [], xEnd), yEnd) ? { ev: [], win: [] } : null;
    const good = [];
    for (let a = t0; a <= t1; a++) {
      if (n === 1) { if (ref(simTo(W, s, tap(a), xEnd), yEnd)) good.push([a]); continue; }
      for (let b = a + 6; b < a + 80; b++) if (ref(simTo(W, s, tap(a).concat(tap(b)), xEnd), yEnd)) good.push([a, b]);
    }
    const A = mid([...new Set(good.map(g => g[0]))]); if (!A) return null;
    if (n === 1) return { ev: tap(A.t), win: [A.w] };
    const Bm = mid(good.filter(g => g[0] === A.t).map(g => g[1]));
    return { ev: tap(A.t).concat(tap(Bm.t)), win: [A.w, Bm.w] };
  };
  // the roof gap over the cell's live floor
  const sA = simTo(Ws[0], s0, [], C.gap2[0] - 210);
  const gp = stage(Ws[0], sA, C.DROP - 30, C.Y0 + 15, 1, tickAt(Ws[0], sA, C.gap2[0] - 150), tickAt(Ws[0], sA, C.gap2[1]));
  if (!gp) throw new Error("no jump over the cell roof's gap");
  // the gates: presses per door (low: none / jump over the pad; up: blue orb / jump + orb / the pad / jump the gap)
  const NP = [[0, 1], [0, 2], [1, 0], [0, 1]];
  const st = [C.gx[0] - 400, C.gx[1] - 400, C.gx[2] - 400, C.plat[0] - 150, C.ESC + 120];
  const gate = [], wins = [];
  let s = simTo(Ws[0], sA, gp.ev, st[0]);
  if (!ref(s, C.YL + 15)) throw new Error("not on the hall floor before gate 1 (" + (s.why || "") + " x " + Math.round(s.x) + " y " + Math.round(s.y) + ")");
  for (let g = 0; g < 4; g++) {
    gate[g] = []; wins[g] = [];
    for (const k of [0, 1]) {
      const r = stage(Ws[k], s, st[g + 1], C.YL + 15, NP[g][k], s.tick + 1, tickAt(Ws[k], s, C.gx[g]));
      if (!r) throw new Error(`gate ${g + 1}: no ${k ? "upper" : "low"} door presses`);
      gate[g][k] = r.ev; wins[g][k] = r.win;
    }
    const e0 = simTo(Ws[0], s, gate[g][0], st[g + 1]), e1 = simTo(Ws[1], s, gate[g][1], st[g + 1]);
    if (e0.tick !== e1.tick || Math.abs(e0.y - e1.y) > 0.01) throw new Error(`gate ${g + 1}: the two doors do not end the same`);
    s = e0;
  }
  return { gap: gp.ev, gapWin: gp.win, gate, wins };
}

// ---- round 4 ending (Evgeni 2026-12-14: "in the end me and him enter a car and drive away, while all the cops run out of the
// building", "in the end there is a door in the deco", "dont end the structure"): the hall's end is the building's front with a
// double door that opens before we come; the street runs on (floor, lamps, a skyline) well past the end; at our car we are gone
// (hidden), the view holds (static camera) on the car driving off, the guards burst out of the door, police cars come in.
function endScene(objs, deco, w) {
  const C = CODE, YL = C.YL, F = YL, x0 = C.ESC + 30, xs = C.street, xAt = w.xAt;
  // the building's front: the wall face, the door frame + a sign, beacons; the door (2 leaves) slides open as we come
  deco.push(o(211, C.ESC + 6, (YL + C.TOP) / 2 + 60, { 21: CH.wall, 24: 5, 25: -2, 128: 1.4, 129: (C.TOP - YL + 120) / 30 }));
  deco.push(o(211, C.ESC + 24, YL + 140, { 21: CH.iron, 24: 5, 25: 2, 128: 0.4, 129: 0.3 }), o(914, C.ESC + 24, YL + 170, { 31: txt("EXIT"), 32: 0.4, 21: CH.live, 24: 5, 25: 4 }));
  deco.push(o(1764, C.ESC + 24, YL + 170, { 21: CH.sirRs, 24: 5, 25: 0, 32: 2.5 }));
  for (const [dy, s] of [[0, 1], [1, -1]]) {
    const g = GR.escDoor + 0, y0 = YL + dy * 60, y1 = y0 + 60;
    deco.push(...PK.gateSlab(C.ESC + 15, y0, y1, g + dy * 0, { style: "blast", w: 26 }).map(q => (q.props[57] = String(GR.escDoor + 10 + dy), q)));
    objs.push(move(C.ESC - 0.6 * U, GR.escDoor + 10 + dy, 0, s * -55, 0.35, 2));
  }
  deco.push(...PK.beacon(C.ESC - 40, YL + 160, GR.sirR, GR.sirB, { layer: 5, s: 1.3 }), ...PK.beacon(C.ESC + 90, YL + 160, GR.sirR, GR.sirB, { layer: 5, s: 1.3 }));
  // the street at night: asphalt with lines, a curb, lamps, a far skyline with lit windows, a fence
  deco.push(o(211, (x0 + xs) / 2, F - 45, { 21: CH.asph, 24: -1, 25: -2, 128: (xs - x0) / 30, 129: 2 }));
  for (let x = x0 + 60; x < xs; x += 120) deco.push(o(211, x, F - 4, { 21: CH.hazY, 24: -1, 25: 4, 128: 1.6, 129: 0.08 }));
  for (let x = x0 + 260; x < xs; x += 420) deco.push(o(211, x, F + 75, { 21: CH.iron, 24: -1, 25: 1, 128: 0.12, 129: 5 }), o(211, x + 18, F + 150, { 21: CH.iron, 24: -1, 25: 1, 128: 1.2, 129: 0.12 }),
    o(1764, x + 34, F + 144, { 21: CH.lamp, 24: -1, 25: 2, 32: 0.35 }), o(1764, x + 34, F + 120, { 21: CH.glow, 24: -1, 25: 0, 32: 5 }));
  for (let x = x0 + 100, i = 0; x < xs + 600; x += 70 + (i * 37) % 60, i++) {
    const h = 140 + (i * 53) % 160, bw = 60 + (i * 29) % 40;
    deco.push(o(211, x, F + 40 + h / 2, { 21: CH.bg2 || CH.side, 24: -3, 25: -9, 128: bw / 30, 129: h / 30 }));
    for (let yy = F + 60; yy < F + 30 + h; yy += 24) for (let xx = x - bw / 2 + 10; xx < x + bw / 2 - 6; xx += 16) if ((xx * 7 + yy * 3 + i) % 5 < 2) deco.push(o(211, xx, yy, { 21: CH.lamp, 24: -3, 25: -8, 128: 0.18, 129: 0.22 }));
  }
  for (let x = x0 + 30; x < xs; x += 30) deco.push(o(211, x, F + 25, { 21: CH.iron, 24: -1, 25: 0, 128: 0.06, 129: 1.7 }));
  deco.push(o(211, (x0 + xs) / 2, F + 50, { 21: CH.iron, 24: -1, 25: 0, 128: (xs - x0) / 30, 129: 0.08 }));
  // our car (the roommate is in it): it waits, then drives off with its wheels turning
  deco.push(...PK.car(C.xCar + 40, F, GR.car, { wheels: [GR.carW, GR.carW + 1] }));
  const xh = xAt(w.tH), xl = xAt(w.tLeave), tl = w.tEnd - w.tLeave + 1.5;
  objs.push(trig(1612, xh, {}), move(xl, GR.car, 2200, 0, tl, 3));
  for (const g of [GR.carW, GR.carW + 1]) objs.push(T.rotate(xl, g, 360 * 6, tl, g));
  // the view holds on the door and the car
  const aim = inG(o(211, C.ESC + 380, YL + 140, { 135: 1 }), GR.camAim); aim.props[57] = String(GR.camAim); objs.push(aim);
  objs.push(trig(1914, xh, { 71: GR.camAim, 10: 0.8, 30: 2, 85: 2 }));
  // police: two cars come in from the right, sirens on
  for (let i = 0; i < 2; i++) { const gx = C.ESC + 1500 + 300 * i;      // they come in from the right (out of the held view), facing left
    deco.push(...PK.car(gx, F, GR.pol + i, { police: true, dir: -1, gR: GR.sirR, gB: GR.sirB, wheels: [GR.polW + 2 * i, GR.polW + 2 * i + 1] }));
    const xp = xAt(w.tH + 1.0 + 0.4 * i); objs.push(move(xp, GR.pol + i, -(760 + 160 * i), 0, 1.6, 2));
    for (const g of [GR.polW + 2 * i, GR.polW + 2 * i + 1]) objs.push(T.rotate(xp, g, 360 * 3, 1.6, g)); }
  objs.push(trig(3600, w.xEnd || xAt(w.tEnd), {}));
}
// props along our route (his: "much more items in the paths", "patterns / writings / graffiti on the walls"): every ~260 units a
// wall item in the free air round us (no solid within 2 blocks of it), cycling through windows, switch boxes, panning cameras,
// smoke vents on the floor and graffiti; all on the back layers, never touching the play
function pathProps(path, sol, objs, deco, skip = []) {
  const occ = new Set(); for (const q of sol) occ.add(Math.round(q.x / 30) + "," + Math.round(q.y / 30));
  const free = (x, y, r) => { for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) if (occ.has((Math.round(x / 30) + i) + "," + (Math.round(y / 30) + j))) return false; return true; };
  const WORDS = ["NO WAY OUT", "RUN", "DAY 412", "BLOCK C", "FREE ME", "I WAS HERE", "ESCAPE", "THEY WATCH"];
  const PAINT = [CH.paintR, CH.paintW, CH.paintY, CH.paintB];
  let k = 0, cams = 0, smokes = 0, last = 150;
  for (let i = 0; i < path.length; i += 6) {
    const s = path[i]; if (s.x < last + 260 || s.x > CODE.ESC - 60 || skip.some(([a, b]) => s.x > a - 60 && s.x < b + 60)) continue;
    const tries = [[0, 60], [0, -60], [0, 90], [0, -90]];
    let spot = null; for (const [dx, dy] of tries) if (free(s.x + dx, s.y + dy, 1)) { spot = [s.x + dx, s.y + dy]; break; }
    if (!spot) continue; last = s.x;
    const [x, y] = spot, kind = k++ % 6, paint = PAINT[k % 4];
    if (kind === 0) deco.push(...PK.window(x, y, 54, 54));
    else if (kind === 1) deco.push(...PK.switchBox(x, y));
    else if (kind === 2 && cams < 12) { const g = GR.cam + 2 * cams++; deco.push(...PK.panCam(x, y + 10, -1, g, x - 0.8 * U)); }
    else if (kind === 3) deco.push(...PK.graffiti(x, y, "word", { t: WORDS[k % WORDS.length], ch: paint, rot: (k * 7) % 11 - 5, s: 0.45 }));
    else if (kind === 4) { let fy = null; for (let yy = s.y - 15; yy > s.y - 200; yy -= 30) if (occ.has(Math.round(x / 30) + "," + Math.round(yy / 30))) { fy = Math.round(yy / 30) * 30 + 15; break; }
      if (fy != null && smokes < 10 && free(x, fy + 45, 0)) { deco.push(...PK.smoke(x, fy + 4, GR.smoke + 3 * smokes++, Math.max(5, x - 2.5 * U), x + 1.5 * U, { U })); }
      else deco.push(...PK.graffiti(x, y, "tally", { n: 5 + k % 9, ch: paint })); }
    else deco.push(...PK.graffiti(x, y, ["smiley", "arrow", "x"][k % 3], { ch: paint }));
  }
}

// ---- the code part's look and machinery: the 4 gate rolls (or his choice in the fixed copy), the doors with their digits, the
// late slide of the open one, the trapdoor that opens under him, his shout, the code plate that rides with us, the way out
function codeLook(objs, deco, fixed) {
  const C = CODE, ch = (g, k) => GR.cch + 10 * g + k, xFall = C.TX - LEAD * U, xShout = xFall + 0.45 * U;
  C.gx.forEach((gx, g) => {
    objs.push(toggle(1, ch(g, 0), false), toggle(1, ch(g, 1), false));
    if (fixed != null) objs.push(toggle(ROLL_X + 1, ch(g, C.HIS[g]), true));
    else { objs.push(trig(1912, ROLL_X + 20 + g, { 51: GR.cpick + 10 * g + 1, 71: GR.cpick + 10 * g, 10: 50 }, 940));
      for (const k of [0, 1]) objs.push(inG(toggle(ROLL_X + 26 + g, ch(g, k), true, { 62: 1 }), GR.cpick + 10 * g + k)); }
    for (const k of [0, 1]) {
      const [a, b] = C.door(g, k), gs = GR.cslab + 10 * g + k, h = b - a;
      deco.push(...PK.gateSlab(gx, a, b, gs, { w: 26, style: "vault", digit: C.DIG[g][k], ds: 0.85 }));      // a vault door with its digit big
      deco.push(...PK.codeSign(gx - 58, (a + b) / 2, C.DIG[g][k], { s: 1.25, layer: -1 }));                // and a big lit number sign beside it
      objs.push(alpha(2, GR.cdoor + 10 * g + k, 0, 0));
      const R = q => inG(q, ch(g, k)), xs = gx - 150;                       // the open one goes when we are ~0.45 s from it
      objs.push(R(move(xs, gs, 0, k ? h - 6 : -(h - 6), 0.28, 2)), R(alpha(xs + 0.12 * U, gs, 0.2, 0.25)), R(toggle(gx - 70, GR.cdoor + 10 * g + k, false)));
    }
    deco.push(o(1764, gx, C.YL + 265, { 21: CH.lamp, 24: 5, 25: 4, 32: 0.35 }), o(1764, gx, C.YL + 255, { 21: CH.glow, 24: 5, 25: 0, 32: 4 }));   // a lamp over each gate
    deco.push(o(914, gx, C.YL + 300, { 31: txt("GATE " + (g + 1)), 32: 0.32, 21: CH.top, 24: 5, 25: 6 }));
  });
  // the trapdoor in the cell's roof: a hatch that drops open as he comes and shuts behind him
  deco.push(o(211, C.TX, C.Y0 - 15, { 21: CH.wall, 24: -1, 25: 0, 128: (C.trap[1] - C.trap[0]) / 30, 129: 1 }));
  { const w = (C.trap[1] - C.trap[0]) / 30, T2 = q => deco.push(inG(q, GR.trap));          // a steel hatch: plate, frame, lit edge, rivets, a yellow-black rim
    T2(o(211, C.TX, C.Y0 - 15, { 21: CH.door, 24: 5, 25: 1, 128: w, 129: 1 })); T2(o(211, C.TX, C.Y0 - 3, { 21: CH.top, 24: 5, 25: 2, 128: w, 129: 0.1 }));
    T2(o(211, C.TX, C.Y0 - 28, { 21: CH.side, 24: 5, 25: 2, 128: w, 129: 0.12 }));
    for (let x = C.trap[0] + 15; x < C.trap[1]; x += 30) { T2(o(211, x, C.Y0 - 15, { 21: CH.iron, 24: 5, 25: 3, 128: 0.08, 129: 0.8 })); T2(o(211, x - 8, C.Y0 - 9, { 21: CH.bar, 24: 5, 25: 4, 128: 0.12, 129: 0.12 })); }
    for (const x of [C.trap[0] + 3, C.trap[1] - 3]) T2(o(211, x, C.Y0 - 15, { 21: CH.badge, 24: 5, 25: 4, 128: 0.12, 129: 1 })); }
  objs.push(move(xFall - 60, GR.trap, 0, -26, 0.12, 2), alpha(xFall - 60, GR.trap, 0.25, 0.12), move(xFall + 0.7 * U, GR.trap, 0, 26, 0.15, 1), alpha(xFall + 0.7 * U, GR.trap, 1, 0.15));
  deco.push(...PK.cellRoom(C.RX0 + 30, C.RX1 - 30, C.YL, C.Y0 - 30, { layer: -3 }));
  // his shout in the cell and the code plate that rides with us from then to the last gate
  const sx = C.TX + 95, sy = C.YL + 100;                    // his shout, big
  deco.push(inG(o(211, sx, sy, { 21: CH.cloud, 24: 9, 25: 28, 128: 4.2, 129: 1.5 }), GR.shout), inG(o(693, sx - 45, sy - 30, { 21: CH.cloud, 24: 9, 25: 28, 32: 0.55 }, { rot: 180 }), GR.shout));
  const hx = xShout + 250, hy = C.YL + 330;                 // the code plate that rides with us, big
  deco.push(inG(o(211, hx + 4, hy - 4, { 21: CH.side, 24: 9, 25: 26, 128: 6.6, 129: 1.9 }), GR.hud), inG(o(211, hx, hy, { 21: CH.iron, 24: 9, 25: 27, 128: 6.6, 129: 1.9 }), GR.hud),
    inG(o(211, hx, hy + 25, { 21: CH.badge, 24: 9, 25: 28, 128: 6.6, 129: 0.08 }), GR.hud), inG(o(914, hx - 70, hy, { 31: txt("CODE"), 32: 0.42, 21: CH.top, 24: 9, 25: 29 }), GR.hud));
  C.gx.forEach((_, g) => [0, 1].forEach(k => {
    deco.push(inG(inG(o(914, sx - 42 + 28 * g, sy, { 31: txt(String(C.DIG[g][k])), 32: 0.7, 21: CH.stripe, 24: 9, 25: 29 }), GR.shout), ch(g, k)));
    deco.push(inG(inG(o(914, hx - 12 + 30 * g, hy, { 31: txt(String(C.DIG[g][k])), 32: 0.8, 21: CH.badge, 24: 9, 25: 29 }), GR.hud), ch(g, k)));
  }));
  objs.push(alpha(2, GR.shout, 0, 0), alpha(2, GR.hud, 0, 0), alpha(xShout, GR.shout, 1, 0.2), alpha(xShout + 0.3 * U, GR.hud, 1, 0.3),
    lockX(xShout + 0.3 * U, GR.hud, (C.gx[3] + 60 - xShout - 0.3 * U) / U), alpha(C.gx[3] + 60, GR.hud, 0, 0.4), move(C.DROP - 30, GR.hud, 0, -75, 0.4, 2));
  // out: the ending is built in make() (endScene), with the paths

}

// ---- the level
function make(fixed) {
  const Bd = quiet(() => build({ name: "GDLM 119 prison escape", desc: "Follow him. Only where he goes is safe.", objects: [["block", 600, 20]] }, "prisonv4", {}));
  const L = Bd.level; L.objects = []; HDR = L.header;   // plan in the level's own header (its 2.2 physics settings)
  const P = plan(), { vs } = P, objs = [];
  objs.push(...PK.palette(3), zoom(1, ZOOM));
  // the solids with every door closed (the doors are toggled per roll), each door's hitbox in its own group
  objs.push(...solids(null, -1).map(q => { delete q.door; return q; }));
  // ---- the roll: each attempt opens one variant's doors (a room group per variant; the fixed copy: one, the others dropped)
  const room = v => GR.room + v, rollX = ROLL_X;
  for (let v = 0; v < vs.length; v++) objs.push(toggle(1, room(v), false));
  if (fixed != null) objs.push(toggle(rollX, room(fixed), true));
  else {
    for (let j = 0; j < vs.length - 1; j++) { const q = trig(1912, rollX + j, { 51: GR.pick + j, 71: j + 1 < vs.length - 1 ? GR.link + j + 1 : GR.pick + vs.length - 1, 10: +(100 / (vs.length - j)).toFixed(3) }, 940);
      if (j > 0) { q.props["62"] = "1"; inG(q, GR.link + j); } objs.push(q); }
    for (let v = 0; v < vs.length; v++) objs.push(inG(toggle(rollX + 6, room(v), true, { 62: 1 }), GR.pick + v));
  }
  // ---- runs per variant (the prisoner's route, where his doors open)
  vs.forEach(v => { v.path = GD.run(GD.makeWorld(solids(v.seq, v.lane, CODE.HIS), HDR), v.ev).path; v.rt = G.route(v.path); });
  const base = vs[0], tOfX = (p, x) => tickOfX(p, x) / TPS;
  // his doors: each slides up into the box above as he comes (LEAD s ahead), fades, then its hitbox goes; the drawn door is
  // group ovl, the hitbox group door
  MZ.cols.forEach((c, j) => c.doors.forEach((d, k) => {
    objs.push(...PK.doorSlab(d.x, 30 * d.r0, 30 * (d.r1 + 1), GR.ovl + 10 * j + k, { w: 22 }));
    objs.push(alpha(2, GR.door + 10 * j + k, 0, 0));
  }));
  vs.forEach((v, vi) => MZ.cols.forEach((c, j) => { const k = v.seq[j], d = c.doors[k], h = 30 * (d.r1 - d.r0 + 1);
    const xs = v.rt.xAt(Math.max(0.1, tOfX(v.path, c.x0 - 60) - LEAD));   // the player's x when he is 60 units before the column
    const R2 = q => inG(q, room(vi));
    objs.push(R2(move(xs, GR.ovl + 10 * j + k, 0, h - 6, 0.5, 2)), R2(alpha(xs + 0.15 * U, GR.ovl + 10 * j + k, 0.15, 0.45)),
      R2(toggle(xs + 0.55 * U, GR.door + 10 * j + k, false)));
  }));
  // his lane gate (the red column across the three lanes): a barred slab per lane; the rolled lane's slides up as he comes
  SH.lanes.forEach(([a, b], l) => {
    objs.push(...PK.gateSlab(SH.gateC * B + 15, a * B, (b + 1) * B, GR.lovl + l, { w: 26, style: "blast" }));
    objs.push(alpha(2, GR.lane + l, 0, 0));
  });
  vs.forEach((v, vi) => { const [a, b] = SH.lanes[v.lane], h = (b - a + 1) * B, gx = SH.gateC * B;
    const xs = v.rt.xAt(Math.max(0.1, tOfX(v.path, gx - 90) - LEAD)), R2 = q => inG(q, room(vi));
    objs.push(R2(move(xs, GR.lovl + v.lane, 0, h - 6, 0.6, 2)), R2(alpha(xs + 0.2 * U, GR.lovl + v.lane, 0.15, 0.5)), R2(toggle(xs + 0.6 * U, GR.lane + v.lane, false)));
  });
  // the saws spin
  SH.circles.forEach((c, i) => objs.push(T.rotate(EXIT.x0, GR.saw + i, 360 * 40, 40, GR.saw + i)));
  // ---- the look: his cells, bars, the cell block behind, the maze dressed as concrete with 3D doors
  const deco = [];
  deco.push(...PK.prisonWall(-300, EXIT.x0 + 300, MZ.roof + 120), ...PK.prisonWall(EXIT.x0 + 300, CODE.ESC, SH.reg.r1 * B + 120));
  deco.push(...PK.cellRoom(CELL.x0, CELL.x1, CELL.y0, CELL.y1 + 30, { layer: -3 }));
  const noWire = q => q.id !== 39 && q.props[21] !== CH.live && q.props[21] !== CH.spark;         // our own cell's floor: bars, no live wire
  deco.push(...PK.barsRow(CELL.x0 - 30, GATE[0], CE + 30, 1, { solid: false }).filter(noWire));
  for (const q of PK.barsRow(GATE[0], GATE[1], CE + 30, 1, { solid: false, group: GR.gate })) if (noWire(q)) deco.push(q);   // the gate: slides away as the roommate gets to it
  deco.push(...PK.barsRow(FLOOR_BARS[0], FLOOR_BARS[1], FL, 1, { solid: false }).filter(q => q.id !== 39));
  deco.push(...PK.barsRow(ROOF_BARS[0], ROOF_BARS[1], CE, -1, { solid: false }).filter(q => q.id !== 39));
  const mid = (ROOF_BARS[0] + ROOF_BARS[1]) / 2;   // his upper cells (box over the roof): two cells side by side
  deco.push(...PK.cellRoom(ROOF_BARS[0], mid - 6, CE + 30, CE + 120, {}), ...PK.cellRoom(mid + 6, ROOF_BARS[1], CE + 30, CE + 120, {}));
  deco.push(o(211, mid, CE + 75, { 21: CH.stone, 24: -1, 25: 1, 128: 0.4, 129: 3 }), o(211, (ROOF_BARS[0] + ROOF_BARS[1]) / 2, CE + 135, { 21: CH.stone, 24: -1, 25: 1, 128: (ROOF_BARS[1] - ROOF_BARS[0]) / 30 + 0.4, 129: 1 }));
  deco.push(...PK.cellRoom(FLOOR_BARS[0], FLOOR_BARS[1], FL - 120, FL - 30, {}));
  deco.push(o(211, (FLOOR_BARS[0] + FLOOR_BARS[1]) / 2, FL - 135, { 21: CH.stone, 24: -1, 25: 1, 128: (FLOOR_BARS[1] - FLOOR_BARS[0]) / 30 + 0.4, 129: 1 }));
  for (const xw of [FLOOR_BARS[0] - 6, FLOOR_BARS[1] + 6]) deco.push(o(211, xw, FL - 75, { 21: CH.stone, 24: -1, 25: 1, 128: 0.4, 129: 4 }));
  // the inmates: two above, two below, one more in our cell's neighbour; they look at us and hop as we pass
  const inm = [[ROOF_BARS[0] + 50, CE + 45], [mid + 60, CE + 45], [FLOOR_BARS[0] + 70, FL - 105], [FLOOR_BARS[1] - 70, FL - 105]];
  inm.forEach(([x, y], i) => { const g = GR.inmate + i; deco.push(...PK.inmate(x, y, g, 2));
    objs.push(move(x - 180, g, 0, 22, 0.18, 2), move(x - 180 + 0.18 * U, g, 0, -22, 0.18, 1)); });
  deco.push(...PK.pipes(MZ.x0, EXIT.x0 - 30, MZ.roof - 22), ...PK.camera(FLOOR_BARS[0] - 40, CE - 30, 1), ...PK.camera(CORR_END - 60, CE - 30, -1));
  // the maze: lamps between the columns, warning stripes at the doors' sills, a camera on each column
  MZ.cols.forEach((c, j) => { deco.push(...PK.camera(c.x1 + 20, MZ.roof - 40, 1));
    if (j) { const x = c.x0 - GAP * 15; deco.push(o(211, x, MZ.roof - 40, { 21: CH.iron, 24: -1, 25: 1, 128: 0.06, 129: 2.6 }), o(1764, x, MZ.roof - 80, { 21: CH.lamp, 24: -1, 25: 2, 32: 0.6 }), o(1764, x, MZ.roof - 90, { 21: CH.glow, 24: -1, 25: 0, 32: 6 })); } });
  deco.push(...PK.barsRow(CORR_END + 30, EXIT.x0, MZ.floor, 1, { solid: false }).filter(q => q.id !== 39));
  codeLook(objs, deco, fixed);
  // ---- the prisoner (his roommate), a real cube / UFO / ship on the route LEAD s ahead; between the rolled parts the base
  // route's moves, in the maze each variant's own in its room
  const t1 = tOfX(base.path, UFO_X - 60) - LEAD, t2 = tOfX(base.path, CODE.TX) - LEAD, xFall = CODE.TX - LEAD * U;
  const mv = (roomG) => ({ move: (x, g, dx, dy, s, e) => { const q = move(x, g, dx, dy, s, e); return roomG != null ? inG(q, roomG) : q; } });
  const y0 = base.rt.at(0.3 + LEAD).y, yA = rt => t => rt.at(t + LEAD).y - y0;
  objs.push(...G.moves(mv(null), base.rt.xAt, GR.guide, 0.3, t1, yA(base.rt), { tol: 1.5, dt: 1 / 60 }));
  vs.forEach((v, vi) => objs.push(...G.moves(mv(fixed == null || fixed === vi ? room(vi) : null), v.rt.xAt, GR.guide, t1, t2, yA(v.rt), { tol: 1.5, dt: 1 / 60 }).map(q => fixed == null ? q : inG(q, room(vi)))));
  objs.push(...PK.poseMoves(base.rt, base.path, 0.3, t1, q => q, GR, LEAD));
  vs.forEach((v, vi) => objs.push(...PK.poseMoves(v.rt, v.path, t1, t2, q => inG(q, room(vi)), GR, LEAD)));
  const xin = UFO_X - LEAD * U, xship = EXIT.ship - LEAD * U, xcube = CODE.CP - LEAD * U;
  objs.push(alpha(xin, GR.cube, 0, 0), alpha(xin, GR.ufo, 1, 0), alpha(xship, GR.ufo, 0, 0), alpha(xship, GR.ship, 1, 0), alpha(xcube, GR.ship, 0, 0), alpha(xcube, GR.cube, 1, 0));
  const gx = base.rt.at(0.3 + LEAD).x, fig = PK.prisonerFig(gx, y0, GR);
  objs.push(...fig.objs, ...fig.hide, lockX(0.3 * U + 20, GR.guide, (xFall - 0.3 * U - 20) / U));
  objs.push(inG(o(914, gx, y0 + 30, { 31: txt("FOLLOW ME!"), 32: 0.35, 24: 9, 25: 30 }), GR.sign), lockX(0.3 * U + 20, GR.sign, 1.2), alpha(0.3 * U + 20 + 1.2 * U, GR.sign, 0, 0.4));
  // at the trapdoor he drops into the cell (his green line), lands, shouts the code
  objs.push(move(xFall, GR.guide, 0, -(CODE.Y0 - CODE.YL), 0.42, 1));
  // ---- round 4 (Evgeni 2026-12-14 on v4). Every figure that chases rides OUR route (kit follow), a set gap behind:
  // the routes by part: the rolled maze + ship one per variant (in its room), each code gate's low / upper way (in its roll's group)
  const C = CODE, ch = (g, k) => GR.cch + 10 * g + k, tX = x => tOfX(base.path, x), xAt = base.rt.xAt;
  const pk = [0, 1].map(k => GD.run(GD.makeWorld(solids(base.seq, base.lane, [k, k, k, k]), HDR), evFor(base, [k, k, k, k])).path);
  const st = [C.gx[0] - 400, C.gx[1] - 400, C.gx[2] - 400, C.plat[0] - 150, C.ESC + 120].map(tX);
  const tA = tX(UFO_X - 60), tB = tX(C.RX0), id = q => q;
  const SEGS = [{ a: -1e9, b: tA, path: base.path, wrap: id }, ...vs.map((v, vi) => ({ a: tA, b: tB, path: v.path, wrap: q => inG(q, room(vi)) })),
    { a: tB, b: st[0], path: base.path, wrap: id }];
  for (let g = 0; g < 4; g++) for (const k of [0, 1]) SEGS.push({ a: st[g], b: st[g + 1], path: pk[k], wrap: q => inG(q, ch(g, k)) });
  SEGS.push({ a: st[4], b: 1e9, path: base.path, wrap: id });
  const Dk = knots => t => { if (t <= knots[0][0]) return knots[0][1]; for (let i = 1; i < knots.length; i++) if (t <= knots[i][0]) { const [a, da] = knots[i - 1], [b, db] = knots[i]; return da + (db - da) * (t - a) / (b - a); } return knots[knots.length - 1][1]; };
  const tH = tX(C.xCar - 30), tEnd = tX(END), tD = tX(C.DROP + 90), tLeave = tH + 0.45;
  let fi = 0;
  const chaser = (knots, t0, o2 = {}) => {
    const b0 = GR.follow + 10 * fi++, GG = { guide: b0, cube: b0 + 1, cubeC: b0 + 2, ufo: b0 + 3, ship: b0 + 4, shipC: b0 + 5 };
    const f = PK.follow(GG, Dk(knots), t0, o2.t1 || tEnd, Object.assign({ segs: SEGS, xAt, G, tol: 2.5 }, o2));
    const fig = PK.prisonerFig(f.pos.x, f.pos.y, GG, { guard: true });
    objs.push(...f.objs, ...fig.objs, ...fig.hide);
    return GG;
  };
  // the guards: more each part, each coming in from off the screen behind and closing in slowly; near the way out they fall
  // back (we outrun them), then burst out of the door after the car has gone and run on after it, slower and slower
  const out = i => [[tH - 2.4, null], [tH + 0.35 + 0.25 * i, 1.65 + 0.25 * i], [tEnd, 1.65 + 0.25 * i + (tEnd - tH - 0.35 - 0.25 * i) * 0.45]];
  const guard = (t0, dNear, dHall, i) => { const o = out(i); o[0][1] = dHall; chaser([[t0, 1.3], [t0 + 5, dNear], [tD, dNear], [tD + 3, dHall], ...o], t0); };
  const tO = tX(GATE[1] + 150), tM = tX(UFO_X + 150), tS = tX(EXIT.ship + 150);
  guard(tO, 0.5, 0.78, 3); guard(tM, 0.62, 0.89, 4); guard(tS, 0.74, 1.0, 5);
  // the control room between gate 1 and gate 2: its door where every way is back on the floor; 3 more guards come out of it
  let doorX = null;
  for (let x = C.gx[0] + 240; x < C.gx[1] - 330; x += 30) { const a = pk[0][tickOfX(pk[0], x)], b = pk[1][tickOfX(pk[1], x)];
    if (a && b && a.grounded && b.grounded && Math.abs(a.y - b.y) < 1 && Math.abs(a.y - (C.YL + 15)) < 1) { doorX = x; break; } }
  if (doorX == null) throw new Error("no spot for the control room's door");
  const CR = { x0: doorX - 18, x1: Math.min(doorX - 18 + 420, C.gx[1] - 130), y0: C.YL, y1: C.YL + 190 };
  deco.push(...PK.controlRoom(CR.x0, CR.x1, CR.y0, CR.y1, { gAlarm: GR.alarm, gDoor: GR.crDoor }));
  const xAlarm = doorX + 0.15 * U;
  objs.push(move(xAlarm, GR.crDoor, 0, 84, 0.3, 2));
  for (let i = 0; i < 3; i++) { const De = 0.45 + 0.11 * i, t0 = tX(doorX + De * U) + 0.15; const o = out(i); o[0][1] = De; chaser([[t0, De + 0.15], [t0 + 0.6, De], ...o], t0, { fade: 0.25 }); }
  // ---- the roommate: he lands in the cell, shouts, gets up and runs after us through his own door (the cell's right wall),
  // under the roof we run on, hops the live bars, then rides our route a bit behind us through the code gates and into the car
  const DR = 0.32, tR = tX(C.TX + DR * U), xFloor = (base.path.find(s2 => s2.x > C.DROP && s2.grounded && Math.abs(s2.y - (C.YL + 15)) < 1) || {}).x || C.DROP + 120;
  const hopA = C.gap2[0] - 60, hopB = C.gap2[1] + 60, xr = t => xAt(t - DR);
  const ownY = t => { const x = xr(t); if (x >= xFloor) return null; if (x > hopA && x < hopB) { const u = (x - (hopA + hopB) / 2) / ((hopB - hopA) / 2); return C.YL + 15 + 55 * (1 - u * u); } return C.YL + 15; };
  const tIn = tX(C.xCar - 60 + DR * U);
  const rm = PK.follow({ guide: GR.guide, cube: GR.cube, cubeC: GR.cubeC, ufo: GR.ufo, ship: GR.ship, shipC: GR.shipC }, DR, tR, tIn, { segs: SEGS, xAt, G, tol: 1.5, y: ownY, show: false });
  objs.push(...rm.objs, toggle(xAt(tIn), GR.guide, false));
  deco.push(...PK.gateSlab(C.RX1 - 15, C.YL, C.YL + 90, GR.cellDoor, { style: "cell", w: 26 }));
  objs.push(move(xAt(tX(C.RX1 - 75 + DR * U)), GR.cellDoor, 0, 84, 0.25, 2));
  // ---- the ending: the hall's outer wall is the building's front with its door; the street at night; our car; the police
  endScene(objs, deco, { tH, tLeave, tEnd, xAt });
  // ---- sirens from the alarm on (red / blue beacons along the hall and outside, blinking in turn), the control room's lamp
  for (let x = doorX + 300; x < C.ESC - 100; x += 520) deco.push(...PK.beacon(x, C.YL + 198, GR.sirR, GR.sirB, { layer: 5 }));
  objs.push(...PK.flash(GR.sirR, GR.sirB, xAlarm, C.street, { U }));
  for (let x = xAlarm, k = 0; x < C.ESC + 2000; x += 0.5 * U, k++) objs.push(alpha(x, GR.alarm, k % 2 ? 0.2 : 1, 0.1));
  // ---- colours by part (his: "colors of deco changing across sections"): cold blue in the maze, green in the ship corridor,
  // warm in the code hall, red when the alarm goes, night outside
  objs.push(...PK.sectionColours([
    { x: CORR_END - 60, brick: [48, 48, 64], mortar: [22, 22, 32], pil: [70, 72, 94], pilLit: [100, 104, 130], lamp: [200, 226, 255], bg: [10, 12, 22], glow: [170, 200, 255] },
    { x: EXIT.ship, brick: [42, 56, 50], mortar: [18, 28, 24], pil: [62, 84, 72], pilLit: [90, 120, 102], lamp: [190, 255, 205], bg: [10, 18, 14], glow: [150, 255, 180] },
    { x: C.CP, brick: [70, 50, 36], mortar: [32, 22, 16], pil: [98, 72, 52], pilLit: [134, 100, 72], lamp: [255, 204, 128], bg: [20, 14, 10], glow: [255, 196, 120] },
    { x: xAlarm, brick: [82, 34, 34], mortar: [32, 12, 12], pil: [112, 50, 46], pilLit: [150, 72, 64], lamp: [255, 110, 90], bg: [26, 8, 8], glow: [255, 90, 80] },
    { x: C.ESC - 60, brick: [40, 40, 58], mortar: [18, 18, 28], pil: [60, 60, 84], pilLit: [90, 90, 120], lamp: [255, 232, 170], bg: [8, 10, 26], glow: [255, 220, 150] },
  ], { fade: 0.8 }));
  // ---- the flying parts: killing walls, concrete in the pockets; the ship lanes' gates are blast doors
  deco.push(...LINE.look, ...massFill());
  // ---- things along the path (his: "much more items in the paths (cameras, windows, switches, some smoke)", "patterns /
  // writings / graffiti on the walls"): every ~260 units of our route a prop on the back wall where there is room round us
  pathProps(base.path, solids(base.seq, base.lane, CODE.HIS), objs, deco, [[CR.x0, CR.x1]]);
  // the dressing: concrete for every plain block (3D side, lit top), the start's black cover
  const all = objs.concat(deco);
  all.push(...PK.faceDetail(all), ...PK.stoneDress(all));
  all.push(...SF.cover(all, base.path, { group: GR.cover, until: 0.9, fade: 0.5 }));
  // a fixed copy keeps only its variant's room
  const drop = new Set(); if (fixed != null) { vs.forEach((_, v) => { if (v !== fixed) drop.add(String(room(v))); });
    CODE.HIS.forEach((k, g) => drop.add(String(GR.cch + 10 * g + 1 - k))); }
  L.objects = fixed == null ? all : all.filter(q => !(q.props[57] || "").split(".").some(g => drop.has(g)));
  return { Bd, L, P, vs, ALL: all };
}
// the random level with roll v forced
function worldFor(M, v, combo = CODE.HIS) { const objs = M.ALL.filter(q => q.id !== 1912 && !(q.id === 1049 && (q.props[62] === "1" || (q.x === ROLL_X + 1 && +q.props[51] >= GR.cch && +q.props[51] < GR.cch + 40)))); objs.push(toggle(ROLL_X, GR.room + v, true));
  combo.forEach((k, g) => objs.push(toggle(ROLL_X + 1, GR.cch + 10 * g + k, true))); return GD.makeWorld(objs, M.L.header); }

// ---- checks
const M = make(FIXED);
let ok = true; const say = (good, line) => { console.log((good ? "  ok  " : "  !!  ") + line); if (!good) ok = false; };
console.log(`his maze: ${MZ.cols.map(c => c.doors.length).join("/")} doors, ${M.P.V.all} door paths a UFO can fly, ${M.vs.length} planned (his own first: ${M.vs[0].seq.join("-")})`);
console.log(`opening presses: jump ${M.P.OP.wins.map(w => `${w.win[0]}-${w.win[1]} (orb ${w.b[0]}-${w.b[1]})`).join(", ")} ticks`);
{
  const W0 = worldFor(M, 0), xMaze = MZ.x0;
  const reach = ev => { const p = GD.run(W0, ev).path; return p[p.length - 1].x; };
  say(reach([]) < xMaze && reach([{ tick: 50, type: "press" }, { tick: 4000, type: "release" }]) < xMaze, "opening: no press and holding both die before the maze");
  const op = M.P.OP.ev; let bad = 0;
  for (let i = 0; i < op.length; i += 2) for (const d of [-8, 8]) { const e2 = op.map((q, m) => m === i || m === i + 1 ? { tick: q.tick + d, type: q.type } : q); if (reach(e2.concat(M.vs[0].ev.slice(op.length))) < END - 100) bad++; }
  say(bad === 0, `opening: each of its 4 presses may move 33 ms either way (${bad} moves die)`);
}
M.vs.forEach((v, j) => {
  const W = worldFor(M, j), r = GD.run(W, v.ev), e = r.path[r.path.length - 1];
  const others = M.vs.map((q, k) => { if (k === j) return null; const p = GD.run(W, q.ev).path, ee = p[p.length - 1]; return (!ee.dead || ee.x > END - 30) ? k : null; }).filter(k => k != null);
  say(r.done || (!e.dead && e.x >= END - 60), `door path ${j} (${v.seq.join("-")}): clears with its own presses` + (r.done || (!e.dead && e.x >= END - 60) ? "" : !e.dead ? ` -- stops at x ${Math.round(e.x)} of ${END}` : ` -- dies at x ${Math.round(e.x)} y ${Math.round(e.y)} (${e.why})`));
  if (FIXED == null) say(!others.length, `door path ${j}: the other paths' presses die here` + (others.length ? ` (${others.join(",")} clear)` : ""));
});
// the code: every code clears with its presses (his maze path); at each gate the other door's presses die there
{ const C = CODE, ms = t => Math.round(t / TPS * 1000), cw = M.P.CODEP;
  console.log(`code presses: roof gap ${cw.gapWin.map(w => ms(w[1] - w[0]) + " ms").join()}; gates ` + cw.wins.map((w, g) => `${g + 1}: ` + w.map((x, k) => (k ? "up " : "low ") + (x.length ? x.map(y => ms(y[1] - y[0]) + "ms").join("+") : "no press")).join(" / ")).join(", "));
  let bad = [], wrong = [];
  for (let n = 0; n < 16; n++) {
    const combo = [0, 1, 2, 3].map(g => (n >> g) & 1), W = worldFor(M, 0, combo), r = GD.run(W, evFor(M.vs[0], combo)), e = r.path[r.path.length - 1];
    if (!(r.done || (!e.dead && e.x >= END - 60))) bad.push(combo.join("") + "@" + Math.round(e.x));
    for (let g = 0; g < 4; g++) { const c2 = combo.slice(); c2[g] = 1 - c2[g]; const p = GD.run(W, evFor(M.vs[0], c2)).path, ee = p[p.length - 1];
      if (!ee.dead || ee.x > C.gx[g] + 30 || ee.x < C.gx[g] - 200) wrong.push(`${combo.join("")} g${g + 1} ${ee.dead ? "dies at x " + Math.round(ee.x) : "lives"}`); }
  }
  say(!bad.length, `code: all 16 codes clear with their presses` + (bad.length ? ` (fail: ${bad.join(", ")})` : ""));
  say(!wrong.length, `code: the other door's presses die at that gate (64 tries)` + (wrong.length ? ` (${wrong.slice(0, 6).join("; ")})` : ""));
}
console.log(`${M.L.objects.length} objects; end x ${END}`);
console.log(ok ? "prison v4 as planned" : "!! prison v4 NOT as planned");
if (process.argv.includes("--check")) process.exit(ok ? 0 : 1);
fs.mkdirSync(path.dirname(OUT), { recursive: true });
const out = FIXED != null ? OUT.replace(/\.gdlvl$/, `_f${FIXED}.gdlvl`) : OUT;
writeGdlvl(out, M.Bd.rec, M.L);
fs.writeFileSync(out.replace(/\.gdlvl$/, ".planned.json"), JSON.stringify({ events: M.vs[FIXED || 0].ev }));
console.log("wrote", path.relative(process.cwd(), out), "+ .planned.json");
