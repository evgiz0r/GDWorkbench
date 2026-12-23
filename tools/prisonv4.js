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
//   4. his exit corridor, his ship portal and his re-sketched ship cave (2026-12-15: islands, live gates, sleeping guards who
//      wake and join the chase; then gravity and saws on a rail), guards. Sleepers also at every maze door and in cube parts.
//   5. his cube room and code gates (CODE below): the roommate falls into a cell and shouts a code; a 4-floor tower (round 15): each floor splits forward / down to a door with a digit, rolled per attempt, a door up each floor.
// --fixed N = the copy for the viewer with variant N only (0 = his own drawn path); without it the random level.
// --check = the sim checks only (exit 1 if one fails).
"use strict";
const fs = require("fs"), path = require("path");
const { GD, writeGdlvl } = require("./io.js"), { build } = require("./make.js");
const G = require("./grounded.js"), SF = require("./startfade.js");
const PK = require("./prisonkit.js"), { CH, T } = PK, { o, inG, chan, trig, toggle, alpha, move, lockX, zoom, txt } = T;
const INK = require("../lib/sketchink.js");
const BA = require("./bgart.js");
const arg = (k, d) => { const i = process.argv.indexOf("--" + k); return i >= 0 ? process.argv[i + 1] : d; };
const OUT = path.join(__dirname, "..", arg("out", "levels/lab/gdlm_119_prison_v4.gdlvl"));
const FIXED = arg("fixed", null) != null ? +arg("fixed") : null, CAVE = process.argv.includes("--cave");
const SK = require("../knowledge/sketches/prison_escape_v190_opening.json");
const quiet = f => { const l = console.log, w = console.warn; console.log = () => {}; console.warn = () => {}; try { return f(); } finally { console.log = l; console.warn = w; } };
const SHUT = 0.1, TPS = 240, U = 311.58, LEAD = 1.0, ZOOM = 0.7, ZOOM0 = 0.6, TZOOM = 0.5, B = 30;
let HDR = {};
const DX = 1440, GAP = 8, NV = +arg("nv", 10), ROLL_X = 300;
const GR = { guide: 2090, sign: 2091, sign2: 2087, cube: 2080, cubeC: 2081, ufo: 2082, ship: 2083, shipC: 2084, cover: 2095, gate: 2096, up: 2097, down: 2098, spawn: 2099, spawnG: 2089,
  room: 2100, pick: 2130, link: 2160, door: 2200, ovl: 2300, inmate: 2400, lane: 2500, lovl: 2510, lroom: 2520, lpick: 2530, llink: 2540, saw: 2550, sdoor: 4400,
  cdoor: 2600, cslab: 2650, cch: 2700, cpick: 2750, trap: 2790, trapHit: 2791, shout: 2792, hud: 2793, talk: 2794,
  escDoor: 3200, cellDoor: 3201, sirR: 3202, sirB: 3203, alarm: 3204, crDoor: 3205, car: 3206, camAim: 3207, pol: 3208, polW: 3212, carW: 3218,
  smoke: 3220, cam: 3250, follow: 3300, sleep: 3800, tube: 4100, ovlC: 4200, cslabC: 4300, shutC: 4600, trail: 4700 };      // follow: 10 groups per follower (guide, cube, cubeC, ufo, ship, shipC)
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
const UFO_X = CORR_END - 45, GATE_X = GATE[0] - 330;             // the gate slides when the roommate, 1 s ahead, is at it

// ---- the maze: his columns at his widths and door heights, the gaps between them GAP blocks
const MZ = { x0: CORR_END + 60 };
{ let x = MZ.x0 + 210;                  // 7 blocks from the UFO portal to his first column (a UFO needs them to reach its top door)
  MZ.cols = COLS.map((c, j) => {
    const w = snap(c.x1 - c.x0) || B, x0 = x; x += w + GAP * B;
    const boxes = c.boxes.map(b => ({ r0: Math.round(b.y0 / B), r1: Math.round(b.y1 / B) - 1 }));
    const doors = c.doors.map(d => ({ r0: Math.round(d.y0 / B), r1: Math.round(d.y1 / B) - 1, x: x0 + snap(d.x - c.x0) }))
      .map(d => Object.assign(d, { x: Math.max(x0 + 15, Math.min(x0 + w - 15, d.x - (d.x % 30) + 15)), mid: 15 * (d.r0 + d.r1 + 1) }));
    // round 5 (Evgeni 2026-12-15: "in the ufo section, add some guards in some places in the way, in all the possible gates"):
    // a sleeping guard on the sill of every door, on its exit side; the UFO's aim keeps a row over him
    // round 11 (Evgeni 2026-12-17: "in the UFO, when it goes one level down, sometimes I just cannot drop too soon and I'm just
    // dead ... I need a bit more clearance when it drops down"): the guard lies on the ENTRY side of the sill, so the way out of
    // a door is clear to drop from as soon as the UFO is past the column
    doors.forEach(d => { d.sleep = { x: Math.max(x0 + 24, d.x - 40), y: 30 * d.r0 + 12 }; d.mid += 15; });
    return { x0, x1: x0 + w, boxes, doors };
  });
  MZ.x1 = x - GAP * B + 90;
  MZ.floor = 30 * Math.min(...MZ.cols.map(c => c.boxes[c.boxes.length - 1].r0)) - 30; MZ.roof = 30 * (Math.max(...MZ.cols.map(c => c.boxes[0].r1)) + 3);
}
const MSLEEP = [].concat(...MZ.cols.map(c => c.doors.map(d => d.sleep)));
// cube parts' sleeping guards (his "even on cube"): put where every planned way jumps over the floor (or roof) there, found in
// plan() from the first variant's runs (cubeSleepers), so the presses stay as planned
let CSLEEP = [], SHOUT_AT = [0, 0];
// round 8 (Evgeni 2026-12-15, his viewer mark at x 2143 on the corridor floor: "i wanted a guard here to jump over"; he asked the
// same at 18:11): a sleeping guard on the floor after the flip back down, jumped over on a planned tap (planOpening stage 3)
const JUMPG = { x: 2145, ny: 1 };
// his exit corridor (sketch x 1003-1118: roof y 675, floor y 439) and his ship portal, moved with the maze's right end
const EXIT = { x0: MZ.x1 + 60, floor: snap(F.gy(75)), roof: snap(F.gy(150)) - 15 };
EXIT.ship = EXIT.x0 + 150; EXIT.shipY = (EXIT.floor + EXIT.roof) / 2;
// round 7 (Evgeni 2026-12-15: "make sure also when we transition from UFO to the ship that we can't skip the portal ... we cannot
// skip just by going on the bottom or somewhere"): ONE portal (a stack sets the band by whichever portal is hit, so the ship
// band went wrong), and the corridor narrows to it: a block wall from the floor and from the roof leaves only the portal's
// mouth open, so every way through takes it (checked in --check: "UFO -> ship")
EXIT.portalYs = [EXIT.shipY];
{ const bx = Math.round((EXIT.ship - 15) / 30) * 30 + 15; EXIT.plug = [];
  for (let y = EXIT.floor + 15; y + 15 <= EXIT.shipY - 42; y += 30) EXIT.plug.push([bx, y]);
  for (let y = EXIT.roof - 15; y - 15 >= EXIT.shipY + 42; y -= 30) EXIT.plug.push([bx, y]); }

// ---- his ship part: his RE-SKETCH (2026-12-15, sketch board doc "prison ship section resketch", knowledge/sketches/
// prison_ship_resketch.json) from his ship portal to his gravity portal, then the v190 part after it (sketch x 2207-2945,
// knowledge/sketches/prison_escape_v190_rest.json: the saw rail, gravity down). His words: "i reskerkcetd the ship section ...
// until the gravity portal. all the blue stuff are sleeping guards that join the gang and i need to avoid. trying to make sure
// they influence every path and its not too easy or hard". Read at his scale (k 3) in the re-sketch's coordinates:
//   white strokes = the cave's walls and its islands (lib/sketchink.js regions(): the air is what the seeds reach, 2 blocks of
//   concrete round it); his small white loops = workshop saws; his red uprights = live gate columns (trimGates: each end pulled
//   back until a ship has ~4 blocks past it), every gap between them, the islands and the cave walls is a way; his blue circles
//   = sleeping guards (kit sleeper: they kill, and wake and join the chase as we pass). The ways through (sketchink ways(): up
//   to 4 different ones past the three gate columns) are the prisoner's routes, one per variant; all of them stay open.
const SK2 = require("../knowledge/sketches/prison_escape_v190_rest.json"), SK3 = require("../knowledge/sketches/prison_ship_resketch.json");
const SH = { X: sx => EXIT.ship + (sx - 165) * 3, Y: sy => F.gy(sy - 39) };     // re-sketch coords; his entry (sketch x 193) 84 units after the portal
if (CAVE) { const CUT = 2063, T0 = 2207, TX = sx => sx - T0 + 2093, TY = sy => sy + 39;  // the v190 tail moved onto the re-sketch's end, its heights as in GD before
  const xs = i => i.pts.map(p => p[0]), ys = i => i.pts.map(p => p[1]), w = i => Math.max(...xs(i)) - Math.min(...xs(i)), h = i => Math.max(...ys(i)) - Math.min(...ys(i));
  const ctr = i => [(Math.min(...xs(i)) + Math.max(...xs(i))) / 2, (Math.min(...ys(i)) + Math.max(...ys(i))) / 2];
  const G2 = pts => pts.map(([a, b]) => [SH.X(a), SH.Y(b)]);
  const nw = SK3.items.filter(i => i.k === "stroke"), tail = SK2.items.filter(i => i.k === "stroke" && i.pts.some(p => p[0] >= T0) && i.pts[0][0] < 2945);
  const tinyNew = i => i.col === "#ffffff" && INK.isLoop(i.pts) && w(i) < 50 && h(i) < 50, tinyOld = i => INK.isLoop(i.pts) && w(i) < 30 && h(i) < 30;
  // the re-sketch's walls (cut at his gravity portal) + the tail's walls, and a joint stroke where each pair of ends meets
  const wNew = nw.filter(i => i.col === "#ffffff" && !tinyNew(i)).map(i => INK.clipX(i.pts, -1e9, CUT)).filter(Boolean);
  const wOld = tail.filter(i => i.col === "#ffffff" && !tinyOld(i)).map(i => INK.clipX(i.pts, T0, 1e9)).filter(Boolean).map(p => p.map(([a, b]) => [TX(a), TY(b)]));
  const ends = wNew.filter(p => Math.abs(p[p.length - 1][0] - CUT) < 1).map(p => p[p.length - 1]), starts = wOld.filter(p => Math.abs(p[0][0] - TX(T0)) < 1).map(p => p[0]);
  const joints = ends.map(e => [e, starts.slice().sort((a, b) => Math.abs(a[1] - e[1]) - Math.abs(b[1] - e[1]))[0]]).filter(j => j[1]);
  SH.walls = wNew.concat(wOld, joints).map(G2);
  // his saws: the re-sketch's (still, spinning) and the tail's two on the rail
  SH.saws = nw.filter(tinyNew).map(i => { const [cx, cy] = ctr(i); return { x: SH.X(cx), y: SH.Y(cy), r: Math.min(36, 1.2 * Math.min(w(i), h(i))) }; });
  SH.circles = tail.filter(i => i.col === "#ffffff" && tinyOld(i)).map(i => { const [cx, cy] = ctr(i); return { x: SH.X(TX(cx)), y: SH.Y(TY(cy)), r: 1.5 * w(i) }; });
  SH.reds = tail.filter(i => i.col === "#ff6b6b").map(i => G2(i.pts.map(([a, b]) => [TX(a), TY(b)])));
  // his sleeping guards: each blue circle's middle, moved onto the nearest wall within 3 blocks (they lie on the floor or
  // against a wall; one drawn in the open gets a short ledge to lie on)
  const wallPts = []; SH.walls.forEach(p => { for (let i = 1; i < p.length; i++) { const [ax, ay] = p[i - 1], [bx, by] = p[i], n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / 10)); for (let k = 0; k <= n; k++) wallPts.push([ax + (bx - ax) * k / n, ay + (by - ay) * k / n]); } });
  SH.guards = nw.filter(i => i.col === "#2f6fff").map(i => { const [cx, cy] = ctr(i), x = SH.X(cx), y = SH.Y(cy);
    let best = null, bd = 90; for (const [px, py] of wallPts) { const d = Math.hypot(px - x, py - y); if (d < bd) { bd = d; best = [px, py]; } }
    if (!best) { const xc = Math.round(x / B) * B, yb = Math.round((y - 42) / B) * B + 15; return { x: xc, y: yb + 27, nx: 0, ny: 1, ledge: [xc - 15, xc + 15].map(xb => [xb, yb]) }; }   // one in the open: a short ledge under him
    const nx = (x - best[0]) / (bd || 1), ny = (y - best[1]) / (bd || 1); return { x: best[0] + nx * 24, y: best[1] + ny * 24, nx, ny }; }).sort((a, b) => a.x - b.x);
  // his red gate columns, trimmed so every gap is a way a ship can take
  const blockers = wallPts.map(([x, y]) => ({ x, y, r: 0 })).concat(SH.saws.map(s => ({ x: s.x, y: s.y, r: s.r })), SH.guards.map(g => ({ x: g.x, y: g.y, r: 22 })));
  SH.gates = INK.trimGates(nw.filter(i => i.col === "#c0302f").map(i => G2(i.pts)), blockers, 120);
  { const xs2 = SH.gates.map(g => [Math.min(...g.map(p => p[0])), Math.max(...g.map(p => p[0]))]).sort((a, b) => a[0] - b[0]), cl = [];
    for (const [a, b] of xs2) { const c = cl[cl.length - 1]; if (c && a < c[1] + 120) c[1] = Math.max(c[1], b); else cl.push([a, b]); }
    SH.cuts = cl; }
  SH.c0 = Math.floor(SH.X(193) / B); SH.c1 = Math.floor(SH.X(TX(2945)) / B);
  const eF = Math.round(EXIT.floor / B), eR = Math.round((EXIT.roof - 15) / B) - 1, oF = Math.ceil(SH.Y(TY(296)) / B) + 1, oR = Math.floor(SH.Y(TY(388)) / B) - 1;
  SH.endRows = [oF, oR];
  const trail = SK2.items.find(i => i.k === "trail").pts.filter(p => p[0] >= T0 && p[0] < 2935).map(([a, b]) => [SH.X(TX(a)), SH.Y(TY(b))]);
  SH.trail = trail;
  const seeds = [[SH.X(232), SH.Y(168)]].concat(trail);
  SH.reg = INK.regions(SH.walls, seeds, { box: { x0: SH.c0 * B, x1: SH.c1 * B + 1, y0: 60, y1: 2400 }, thick: 2, open: [[SH.c0, eF, eR], [SH.c1, oF, oR]] });
  const col = sx => Math.floor(SH.X(sx) / B);
  const run = (c, y) => SH.reg.runs(c).find(([a, b]) => y >= a * B - 15 && y <= (b + 1) * B + 15) || SH.reg.runs(c)[0];
  SH.gravUp = { c: col(CUT), run: run(col(CUT), SH.Y(256)) };
  SH.gravDown = { c: col(TX(2907)), run: run(col(TX(2907)), INK.pathY(trail, SH.X(TX(2907)))) };
  SH.endFloor = oF * B; SH.endRoof = (oR + 1) * B;
  // his saw rail (the tail's red line with its two saws), each saw at its drawn spot along it
  SH.rail = [].concat(...SH.reds.slice().sort((a, b) => a[0][0] - b[0][0]));
  { let acc = 0; const d = [0]; for (let i = 1; i < SH.rail.length; i++) d.push(acc += Math.hypot(SH.rail[i][0] - SH.rail[i - 1][0], SH.rail[i][1] - SH.rail[i - 1][1]));
    for (const c of SH.circles) { let bi = 0, bd = 1e9; SH.rail.forEach((p, i) => { const e = Math.hypot(p[0] - c.x, p[1] - c.y); if (e < bd) { bd = e; bi = i; } }); c.at = d[bi]; } }
  // cells no way may use: round his saws, the gate wires, the sleeping guards
  const block = new Set(), mark = (x, y, m) => { for (let dc = -m; dc <= m; dc++) for (let dr = -m; dr <= m; dr++) block.add((Math.floor(x / B) + dc) + "," + (Math.floor(y / B) + dr)); };
  for (const c of SH.circles) mark(c.x, c.y, 2 + Math.ceil((c.r + 50) / B));
  for (const s of SH.saws) mark(s.x, s.y, 1 + Math.ceil(s.r / B));
  for (const g of SH.guards) mark(g.x, g.y, 2);
  for (const g of SH.gates) for (let i = 1; i < g.length; i++) { const [ax, ay] = g[i - 1], [bx, by] = g[i], n = Math.ceil(Math.hypot(bx - ax, by - ay) / 15); for (let k = 0; k <= n; k++) mark(ax + (bx - ax) * k / n, ay + (by - ay) * k / n, 2); }
  SH.block = block;
  const inC = [SH.c0, Math.round((eF + eR) / 2)], outC = [SH.c1, Math.round((oF + oR) / 2)];
  // the tail's way: his drawn trail; the cave's ways: up to 4, each past the gate columns somewhere else
  const gU = [SH.gravUp.c - 3, Math.round((SH.gravUp.run[0] + SH.gravUp.run[1]) / 2)];
  const tailWay = INK.trailPath(SH.reg, trail, { block, from: gU, to: outC });
  SH.own = INK.ways(SH.reg, inC, gU, { block, cuts: SH.cuts, k: 4, apart: 2 }).filter(() => tailWay);   // each way up to his gravity portal
  SH.aims = SH.own.map(p => p.concat(tailWay.slice(1)));
  SH.his = 0;
  // round 6 (Evgeni 2026-12-15: "there are gates in the flying? what happens if we dont follow it? we should die if we fly anything
  // other path than his"): every gap his gate columns leave (between a gate's end and the cave wall, or two gates) is closed by a
  // live door; the roommate's way opens, sliding into its gate as he gets there (like the maze doors), every other stays shut
  SH.doors = []; SH.laneDoors = {};
  const air = (x, y) => SH.reg.air.has(Math.floor(x / B) + "," + Math.floor(y / B));
  const xing = (P, a, b) => { for (let i = 1; i < P.length; i++) { const [p, q] = [P[i - 1], P[i]], d1 = [q[0] - p[0], q[1] - p[1]], d2 = [b[0] - a[0], b[1] - a[1]], den = d1[0] * d2[1] - d1[1] * d2[0];
    if (Math.abs(den) < 1e-9) continue; const t = ((a[0] - p[0]) * d2[1] - (a[1] - p[1]) * d2[0]) / den, u = ((a[0] - p[0]) * d1[1] - (a[1] - p[1]) * d1[0]) / den; if (t >= 0 && t <= 1 && u >= 0 && u <= 1) return true; } return false; };
  SH.doorMiss = [];
  for (const [ca, cb] of SH.cuts) {
    const gs = SH.gates.filter(g => g.every(p => p[0] >= ca - 1 && p[0] <= cb + 1)).map(g => { const s2 = g.slice().sort((p, q) => p[1] - q[1]); return { lo: s2[0], hi: s2[s2.length - 1] }; }).sort((p, q) => p.lo[1] - q.lo[1]);
    if (!gs.length) continue;
    const down = ([x, y]) => { let yy = y; while (yy > 0 && air(x, yy - 10)) yy -= 10; return [x, yy - 10]; }, up = ([x, y]) => { let yy = y; while (yy < 3000 && air(x, yy + 10)) yy += 10; return [x, yy + 10]; };
    const spans = [{ a: gs[0].lo, b: down(gs[0].lo) }];                                   // under the lowest gate: down to the cave's floor
    for (let i = 1; i < gs.length; i++) spans.push({ a: gs[i - 1].hi, b: gs[i].lo });     // between two gates
    spans.push({ a: gs[gs.length - 1].hi, b: up(gs[gs.length - 1].hi) });               // over the highest: up to its roof
    for (const sp of spans) {                                                             // each span cut where it runs through rock
      const L = Math.hypot(sp.b[0] - sp.a[0], sp.b[1] - sp.a[1]), n = Math.max(1, Math.ceil(L / 5)), P = k => [sp.a[0] + (sp.b[0] - sp.a[0]) * k / n, sp.a[1] + (sp.b[1] - sp.a[1]) * k / n];
      let k0 = null;
      for (let k = 0; k <= n + 1; k++) { const inAir = k <= n && (air(...P(k)) || k === 0 || k === n);
        if (inAir && k0 == null) k0 = k; else if (!inAir && k0 != null) { const a = P(k0), b = P(k - 1); if (Math.hypot(b[0] - a[0], b[1] - a[1]) > 20) {
          const len = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / len, uy = (b[1] - a[1]) / len, toA = k0 === 0;   // it slides back into the gate it hangs from
          SH.doors.push({ a, b, cut: ca, ways: SH.aims.map((_, l) => l).filter(l => xing(SH.own[l], a, b)), dx: (toA ? -ux : ux) * (len + 24), dy: (toA ? -uy : uy) * (len + 24) }); }
          k0 = null; } }
    }
    SH.aims.forEach((A, l) => { if (!SH.doors.some(d => d.cut === ca && d.ways.includes(l))) SH.doorMiss.push(`way ${l} at x ${Math.round(ca)}`); });
  }
  // round 6 (Evgeni 2026-12-15: "more sleepng guards in the empty flying spaces", "no all on the ground"): sleepers on small
  // floating ledges where the cave is open, 5+ blocks from every way and 3+ from rock, gates, saws and the other sleepers
  { const solidNear = (c, r, m) => { for (let dc = -m; dc <= m; dc++) for (let dr = -m; dr <= m; dr++) if (!SH.reg.air.has((c + dc) + "," + (r + dr)) || block.has((c + dc) + "," + (r + dr))) return true; return false; };
    const cand = [];
    for (const k of SH.reg.air) { const [c, r] = k.split(",").map(Number); if (c < SH.c0 + 4 || c > SH.gravUp.c - 2 || solidNear(c, r, 3)) continue;
      const x = c * B + 15, y = r * B + 15; let dw = 1e9;
      for (const A of SH.aims) for (let i = 1; i < A.length; i++) { const [ax, ay] = A[i - 1], [bx, by] = A[i], L2 = (bx - ax) ** 2 + (by - ay) ** 2 || 1, t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / L2));
        dw = Math.min(dw, Math.hypot(ax + t * (bx - ax) - x, ay + t * (by - ay) - y)); }
      if (dw < 150) continue; cand.push({ x, y, dw }); }
    cand.sort((a, b) => b.dw - a.dw);
    const taken = SH.guards.map(g => [g.x, g.y]);
    for (const q of cand) { if (SH.guards.length >= 20) break; if (taken.some(([x, y]) => Math.hypot(x - q.x, y - q.y) < 420)) continue;
      const yb = q.y - 30; taken.push([q.x, q.y]); SH.guards.push({ x: q.x, y: yb + 27, nx: 0, ny: 1, air: true, ledge: [q.x - 15, q.x + 15].map(xb => [xb, yb]) }); }
    SH.guards.sort((a, b) => a.x - b.x); }
}
else {
  // round 10 (Evgeni 2026-12-16, his GD play of round 9: "I don't like the flying section. We need to fly way too much up, and I
  // can't see anything. ... go back to some other tunnels that you don't need to fly that much higher. And let's not block exactly
  // the path ... block something more soft, like some gates that we pass during the flights as well. Those just blocking the
  // entire path looks really ugly. But we need to follow the other roommate"): his cave (60 rows tall, ways climbing 30+ rows)
  // and the round 9 live-wire tubes along each way are gone. A low tunnel (lib/sketchink.js gateTunnel: 11 rows of air, the floor
  // steps a row at most, never more than 3 from the entry) with a GATE every 16 columns: 3 windows each, one per way, the lanes
  // swapping windows gate by gate; the rolled way's window slides open as the roommate gets there, the others stay live. His
  // gravity portals stay where he drew them (up, then down near the end); sleeping guards lie on the tunnel's floor and roof
  // where no way flies near; still saws sit in the floor / roof the same way. --cave = his old cave (round 9).
  const TX = sx => sx - 2207 + 2093, col = sx => Math.floor(SH.X(sx) / B);
  SH.c0 = Math.floor(SH.X(193) / B); SH.c1 = Math.floor(SH.X(TX(2945)) / B);
  const eF = Math.round(EXIT.floor / B), eR = Math.round((EXIT.roof - 15) / B) - 1, oF = eF, oR = eF + 6;
  // round 11 (Evgeni 2026-12-17: "the ship corridors are a bit too tight ... way too much repetitive. I don't want to have nine
  // of these in a row. Max three of the same concept. In a section ... two sections that do something different one can be these
  // kinds of a ship, just a bit less tight, and the other can be something else that also includes randomization"): the ship is
  // 150 columns (was 264), the band 13 rows (was 11); section A (normal gravity) = 3 sliding-door gates as before; after his
  // gravity portal section B (upside down) = 3 SHUTTER stations: every window open as you come, then as the roommate passes the
  // two windows that are not his roll their live shutters down (a scale about the bar above), so the open one is his
  SH.c1 = SH.c0 + 150;
  const cUp = SH.c0 + 72, cDown = SH.c1 - 4;
  const TN = INK.gateTunnel({ c0: SH.c0, c1: SH.c1, cell: B, entry: [eF, eR], exit: [oF, oR], band: 13, lanes: 3, wander: 2, keep: [cUp, cDown], seed: 119,
    at: [16, 34, 52].map(d => SH.c0 + d).concat([14, 32, 52].map(d => cUp + d)) });
  SH.reg = TN; SH.tunnel = TN; SH.endRows = [oF, oR]; SH.endFloor = oF * B; SH.endRoof = (oR + 1) * B;
  const run = c => TN.runs(c)[0];
  SH.gravUp = { c: cUp, run: run(cUp) }; SH.gravDown = { c: cDown, run: run(cDown) };
  SH.aims = TN.ways; SH.own = TN.ways; SH.his = 0; SH.walls = []; SH.trail = []; SH.reds = []; SH.rail = []; SH.circles = []; SH.block = new Set();
  // the gates: the fixed parts (posts, bars between the windows) live; every window a door, the way through it its lane
  SH.gates = []; SH.doors = []; SH.laneDoors = {}; SH.doorMiss = []; SH.cuts = TN.gates.map(g => [g.x - 15, g.x + 15]);
  for (const g of TN.gates) {
    const edges = [g.y0 - 15].concat(...g.win.map(w => w), [g.y1 + 15]);
    for (let i = 0; i < edges.length; i += 2) if (edges[i + 1] - edges[i] > 4) SH.gates.push([[g.x, edges[i]], [g.x, edges[i + 1]]]);
    g.win.forEach(([a, b], k) => { const toward = k === 0 ? -1 : 1, h = b - a;            // the lowest slides down into the floor, the others up
      SH.doors.push({ a: [g.x, a], b: [g.x, b], cut: g.x - 15, ways: g.slot.map((s, l) => s === k ? l : -1).filter(l => l >= 0), dx: 0, dy: toward * (h + 24),
        shutter: g.c > cUp }); });
  }
  // how near any way flies to the floor (roof) at x
  const wayYs = x => SH.aims.map(A => INK.pathY(A, x));
  const clear = (x, wall, sgn, need) => { for (let dx = -60; dx <= 60; dx += 15) if (wayYs(x + dx).some(y => sgn * (y - wall) < need)) return false; return true; };
  const nearGate = x => TN.gates.some(g => Math.abs(g.x - x) < 110) || [cUp, cDown].some(c => Math.abs(c * B + 15 - x) < 150);
  SH.guards = []; SH.saws = [];
  let lastG = -1e9, lastS = -1e9;
  for (let x = (SH.c0 + 8) * B + 15; x < (SH.c1 - 6) * B; x += 30) { if (nearGate(x)) continue;
    const c = Math.floor(x / B), f = TN.floorOf(c) * B, r = f + TN.band * B;
    if (TN.floorOf(c - 2) !== TN.floorOf(c + 2)) continue;
    if (x - lastG > 420) for (const [wall, sgn] of [[f, 1], [r, -1]]) if (clear(x, wall, sgn, 105)) { SH.guards.push({ x, y: wall + sgn * 12, nx: 0, ny: sgn }); lastG = x; break; }
    if (x - lastS > 600 && x - lastG > 120) for (const [wall, sgn] of [[f, 1], [r, -1]]) if (clear(x, wall, sgn, 110)) { SH.saws.push({ x, y: wall, r: 33 }); lastS = x; break; }
  }
}
// ---- his cube room and the code gates (sketch x 2900-5160, read y-up): the ship comes out of his corridor through a cube portal
// onto the roof of a cell; the roommate (still 1 s ahead) drops through its trapdoor, lands inside and shouts a 4-digit code;
// we run on over its roof (one gap over the cell's live floor), drop to the hall floor and meet his 4 gates, each a column with
// a LOW and an UPPER cell door. Each attempt rolls each gate's open door (4 rolls of 50%); the open one slides away only when we
// are ~0.45 s from it, too late to guess, so the code (low / upper door digits per gate) is what tells the way. His mechanics:
// gate 1 a blue orb (up = flip and run the ceiling), gate 2 a yellow orb (up = jump + orb), gate 3 a yellow pad (up = ride it,
// low = jump over it), gate 4 a raised platform with a gap and a shelf (up = jump the gap, low = fall into it). Then out.
// round 10: the ship's gate doors once ran past 30 and into the code doors' groups (2600+), so a code door slid away with a ship
// door; every door now has its own 100-group block
if (SH.doors.length > 100) throw new Error(`prison v4: ${SH.doors.length} ship gate doors, more than the 100 groups of GR.sdoor`);
const CODE = (() => {
  const CP = (SH.c1 + 9) * B, Y0 = SH.endFloor, YL = Y0 - 180, TOP = SH.endRoof;
  const CX = sx => CP + 150 + (sx - 2969) * 2.4;
  const C = { CP, Y0, YL, TOP, RX0: snap(CX(2969)), RX1: snap(CX(3350)) };
  C.trap = [snap(CX(2995)), snap(CX(3070))]; C.TX = (C.trap[0] + C.trap[1]) / 2;
  C.gap2 = [C.RX1 - 150, C.RX1 - 30]; C.DROP = snap(CX(3465));
  // round 15 (Evgeni 2026-12-19, voice: "for the last stretch ... we'll have a tower, of 4 levels, that each of them goes up ...
  // some gameplay that splits ... cube, robot ... a bit zoomed out, we can see from afar where the number is and what path we
  // need to go ... make the decision early. Whether to jump forward or jump downward ... every time we teleport to the next tower,
  // the guards run after us ... through the door. And go up"): the 4 code gates are now a TOWER of 4 floors. Floor g: an upper
  // floor U[g] (run on it), a split hole H_W wide at hole[g] (jump it = the upper lane, k 1; fall in = the lower lane, k 0, 150
  // under), a door column at gx[g] with a door in each lane (the digit on it), a teleport behind each door up to the next
  // floor's arrival (both lanes to the same spot, so every code meets there in one state); the last floor's doors lead out to
  // the street. Floor 0 is the hall we drop into; floors 1-3 each FH higher, the next one starting just past the last door.
  C.FH = 300; C.H_W = 120; C.MODE = ["cube", "robot", "cube", "robot"];
  // round 16 (Evgeni 2026-12-20: "some gameplay in the last sections ... not only just choosing a path, but also some kind of
  // obstacles and make it longer. Maybe some orbs, maybe you need to use some orbs, some reverse, the paths not symmetrical, and
  // the numbers not exactly visible immediately"): each lane is ~2x longer (LANE_L) and 6 rows tall (the lower lane was 4), and
  // carries its OWN obstacles (C.LN), never the other lane's mirror: live fences, a raised platform to jump onto, a pillar you
  // only get over with its yellow orb, and a reverse stretch (a blue orb flips you onto the roof over a live floor, a gravity
  // portal brings you back down). Both lanes still end at one door column, so every code meets the next floor in one state.
  C.LH = 210;                                                   // a lane's floor to its roof (6 rows clear + the divider row)
  C.U = [0, 1, 2, 3].map(g => YL + C.FH * g); C.F = C.U.map(u => u - C.LH);
  C.LANE_L = [960, 990, 1050, 1020];
  // the lanes, x from the lane's start (just past the hole): f fence, p platform (w wide, h rows), o pillar h rows behind its
  // yellow orb, r reverse (blue orb at x, a live floor under the roof run, a roof fence at its middle, gravity back at x + len)
  C.LN = [
    [[["f", 150], ["p", 330, 180, 1], ["o", 690, 3]], [["r", 150, 450], ["f", 790]]],
    [[["p", 150, 150, 2], ["o", 500, 3], ["f", 800]], [["f", 150], ["r", 470, 420]]],
    [[["f", 150], ["r", 330, 420], ["f", 920]], [["o", 200, 3], ["p", 380, 180, 2], ["f", 820]]],
    [[["r", 150, 450], ["o", 860, 3]], [["f", 150], ["p", 400, 180, 2], ["f", 660], ["f", 860]]]];
  C.hole = []; C.gx = []; C.fx0 = []; C.ax = []; C.lane0 = [];
  for (let g = 0; g < 4; g++) {
    C.fx0[g] = g ? C.gx[g - 1] + 150 : C.DROP; C.ax[g] = C.fx0[g] + 45;
    C.hole[g] = g ? C.fx0[g] + 540 : snap(C.DROP + 750);      // round 16: a longer run-in, so the digits can light up late
    C.lane0[g] = C.hole[g] + C.H_W;
    C.gx[g] = C.lane0[g] + C.LANE_L[g] + 15;
  }
  C.roofY = g => g ? C.U[g] + C.LH : TOP;                      // the ceiling's underside (floor 0: the hall's roof)
  C.laneRoof = (g, k) => k ? C.U[g] + C.LH : C.U[g] - 30;      // a lane's roof underside (floor 0's upper lane has its own roof)
  C.laneFloor = (g, k) => k ? C.U[g] : C.F[g];
  C.TOP2 = C.U[3] + C.LH + 30;
  C.DIG = [[3, 8], [1, 7], [4, 6], [2, 9]];                    // [low door, upper door] digit per floor
  C.HIS = [0, 1, 1, 0];                                        // his drawn trail: low, up, up, low -> "3 7 6 2"
  C.ESC = snap(C.gx[3] + 240);
  C.street0 = C.ESC + 60;                                      // the last doors' teleport lands out in the street here
  // the ending (his: "me and him enter a car and drive away, while all the cops run out of the building"; "dont end the
  // structure"): our car waits in the street ESC + 450; at it we are gone (hidden), the view holds still (a static camera) while
  // the car drives off and the guards burst out of the door; the level's end trigger 3.6 s after; the street runs on far past it
  C.xCar = snap(C.ESC + 600) + 15; C.END = snap(C.xCar - 30 + 3.6 * U); C.street = C.END + 1800;
  C.door = (g, k) => k ? [C.U[g], C.U[g] + 90] : [C.F[g], C.F[g] + 90];   // every door the same size (3 rows)
  C.TP = g => 4900 + g;                                        // the arrival spot's group (one object: tools/tpcheck.js)
  return C;
})();
const END = CODE.END;
// ---- the flying parts' walls kill (his: "walls in the flying to be able kill the player"): every face of the ship corridor's
// concrete next to its air, the exit corridor from the ship portal on and the end corridor up to the cube portal get a live
// lining (kit liveFaces: hidden small saws + a red live strip with sparks). And the pockets between those walls are filled with
// concrete (his "holes up and bottom": thin walls with empty brick behind them read as holes)
const LINE = (() => {
  const air = SH.reg.air, cells = [...SH.reg.solid.keys()].map(k => k.split(",").map(Number));
  const lane = new Set();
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
  const C = CODE;
  rect((SH.c1 + 1) * B, C.RX0 - 30, C.Y0 - 420, C.Y0 - 30); rect((SH.c1 + 1) * B, C.gx[0] + 120, C.TOP + 30, C.TOP + 450);
  rect(C.RX0 - 30, C.hole[0] - 30, C.YL - 600, C.YL - 30);
  // round 15: the tower: under each floor's lower lane, the run-in's body down to the lower lane's floor, over each roof, and the
  // gaps between the floors' rooms (behind the arrival walls)
  for (let g = 0; g < 4; g++) { const x0 = g ? C.fx0[g] - 30 : C.hole[0] - 30, x1 = C.gx[g] + 120, R = C.roofY(g);
    rect(x0, x1, C.F[g] - 600, C.F[g] - 30); if (g) rect(x0, C.hole[g] - 30, C.F[g] - 30, C.U[g] - 30);
    rect(C.gx[g] + 15, x1, C.F[g] - 30, R + 30);
    if (g) rect(x0, x1, R + 30, R + 480);
    const xn = g < 3 ? C.fx0[g + 1] - 30 : C.ESC + 30; rect(x1, xn, g < 3 ? C.F[g] - 600 : C.YL + 120, g < 3 ? C.roofY(g + 1) + 480 : C.TOP2 + 480); }
  return out;
}
if (process.argv.includes("--maze")) { console.log(JSON.stringify(MZ.cols.map(c => ({ x0: c.x0, x1: c.x1, doors: c.doors })))); process.exit(0); }
if (process.argv.includes("--dims")) { console.log(JSON.stringify({ CODE, c0: SH.c0 * B, c1: SH.c1 * B, EXIT, MZ: [MZ.x0, MZ.x1, MZ.floor, MZ.roof], CORR_END, FL, CE, CELL, lanes: SH.lanes, reg: [SH.reg.r0, SH.reg.r1], endRows: SH.endRows })); process.exit(0); }
if (process.argv.includes("--near")) { const [x, y, l] = process.argv[process.argv.indexOf("--near") + 1].split(",").map(Number);
  for (const q of solids(MZ.cols.map(() => 1), l)) if (Math.hypot(q.x - x, q.y - y) < 110 && (q.id === 1705 || q.id === 1 || q.id === 1764 && q.props[21] == CH.hid)) console.log(q.id, Math.round(q.x), Math.round(q.y), q.props[57] || "");
  SH.aims.forEach((A, k) => console.log("way", k, A.filter(p => Math.abs(p[0] - x) < 400).map(p => p.map(Math.round).join(",")).join(" "))); process.exit(0); }
if (process.argv.includes("--shipmap")) {   // debug: his ship part as read (# solid, . air, x blocked air: gates / saws / guards, 0-3 the ways)
  const g = SH.reg, way = new Map(); SH.aims.forEach((p, k) => p.forEach(([x, y]) => way.set(Math.floor(x / B) + "," + Math.floor(y / B), k)));
  let rows = [];
  for (let r = g.r1; r >= g.r0; r--) { let l = String(r).padStart(4) + " "; for (let c = g.c0; c <= g.c1; c++) { const k = c + "," + r;
    l += way.has(k) ? String(way.get(k)) : SH.block.has(k) && g.air.has(k) ? "x" : g.air.has(k) ? "." : g.solid.has(k) ? "#" : " "; } rows.push(l); }
  fs.writeFileSync("/tmp/shipmap.txt", rows.join("\n"));
  console.log({ c0: SH.c0, c1: SH.c1, cuts: SH.cuts.map(c => c.map(Math.round)), ways: SH.aims.length, guards: SH.guards.length, saws: SH.saws, up: SH.gravUp, down: SH.gravDown, end: SH.endRows, gates: SH.gates.map(g => g.map(p => p.map(Math.round).join(",")).join(" ")), doors: SH.doors.map(d => `${d.a.map(Math.round)}->${d.b.map(Math.round)} w${d.ways.join("")}`), miss: SH.doorMiss });
  process.exit(0);
}

// ---- variants: one door per column; neighbours at most MAXDY apart (a UFO changes height between two columns)
// round 11: at most 255 (was 330): a way drops (or climbs) one door level between two columns, never two
const MAXDY = 255;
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
  // the start teleport's target has a group of its own (round 6 in GD: it shared 2096 with the cell gate and GD sent him into
  // the gate at ~6%: "starts at 6% and dies"; tools/tpcheck.js)
  // round 12 (Evgeni 2026-12-18 in GD: "in the beginning, we are way too much up on the screen ... I can't find myself in the
  // first second"): the start teleport went from GD's ground up 7 rows into the cell, and GD's camera (parked on a first attempt,
  // CLAUDE.md "Calibration") climbed after him. Now he is BORN at the cell's height (spawn group kA36 + a 3801 marker, as
  // make.js spec.spawn) left of the cell, and the same teleport at that height only moves him forward (x 20 -> the cell): the
  // x timeline of every later plan is unchanged, the camera never climbs
  const sp = o(3801, 15, CELL.y0 + 15, { 135: 1 }); sp.props[57] = String(GR.spawnG); out.push(sp);
  out.push(o(2902, 20, CELL.y0 + 15, { 51: GR.spawn, 11: 1, 36: 1, 350: 1, 135: 1 }), inG(o(2064, CELL.x0 + 45, CELL.y0 + 15, { 135: 1 }), GR.spawn));
  out.push(blk(-45, CE + 15), blk(15, CE + 15));                                                       // his floor there
  // our cell on the corridor's roof: its barred floor (his red line; no live wire on our side), walls, roof; the last 4 bars
  // are the gate (group gate, solid): they slide away before we get there and we drop into the corridor
  for (const q of PK.barsRow(CELL.x0 - 30, GATE[0], CE + 30, 1, {})) if (q.id === 1) out.push(q);
  for (const q of PK.barsRow(GATE[0], GATE[1], CE + 30, 1, { group: GR.gate })) if (q.id === 1) out.push(q);
  for (let x = GATE[1] + 15; x <= CELL.x1 + 15; x += 30) out.push(blk(x, CE + 15));
  for (let y = CELL.y0 + 15; y < CELL.y1 + 30; y += 30) out.push(blk(CELL.x0 - 135, y), blk(CELL.x1 + 15, y));   // the left wall behind the spawn
  for (let x = CELL.x0 - 135; x <= CELL.x1 + 15; x += 30) out.push(blk(x, CELL.y1 + 15));
  out.push(move(GATE_X, GR.gate, -(GATE[1] - GATE[0]) - 30, 0, 0.35, 2));
  out.push(o(84, ORB[0].x, ORB[0].y), o(84, ORB[1].x, ORB[1].y));
  for (const b of ORB) out.push(...PK.playMark(b.x, b.y, "blue"));   // round 13: a glow so they read
  // the corridor: floor (plain, the lower cell's barred roof, plain) and roof (plain, the upper cell's barred floor, plain)
  // round 11 (Evgeni 2026-12-17: "show also the full corridor and maybe some other rooms with prisoners below us, so the scene
  // already starts with some corridor and things around us"): the corridor runs on under our whole cell (from x 0)
  for (let x = CELL.x0 - 60; x < CORR_END; x += 30) {
    const xc = x + 15;
    if (!(xc > FLOOR_BARS[0] && xc < FLOOR_BARS[1])) out.push(blk(xc, FL - 15));
    if (xc > CELL.x1 + 30 && !(xc > ROOF_BARS[0] && xc < ROOF_BARS[1])) out.push(blk(xc, CE + 15));
  }
  for (let y = FL + 15; y < CE + 30; y += 30) out.push(blk(CELL.x0 - 75, y));                 // the corridor's left end
  for (const q of PK.barsRow(FLOOR_BARS[0], FLOOR_BARS[1], FL, 1, {})) if (q.id === 1 || q.id === 39) out.push(q);
  for (const q of PK.barsRow(ROOF_BARS[0], ROOF_BARS[1], CE, -1, {})) if (q.id === 1 || q.id === 39) out.push(q);
  out.push(o(10, UFO_X, (FL + CE) / 2), inG(o(111, UFO_X, (FL + CE) / 2, { 111: 1 }), 0));              // gravity normal + UFO (free mode)
  // the maze hall: closed left (under the corridor floor, over its roof), roof and a live floor
  for (let y = MZ.floor + 15; y < FL - 30; y += 30) out.push(blk(CORR_END + 15, y));
  for (let y = CE + 45; y < MZ.roof; y += 30) out.push(blk(CORR_END + 15, y));
  for (let x = CORR_END + 15; x <= EXIT.x0 + 15; x += 30) out.push(blk(x, MZ.roof + 15));
  // round 11 (his "not completely die when you fall into the floor"): the maze's floor is bars with no live wire, safe to touch
  // (the columns reach down to it, so nothing can be flown round under them)
  for (const q of PK.barsRow(CORR_END + 30, EXIT.x0, MZ.floor, 1, {})) if (q.id === 1) out.push(q);
  MZ.cols.forEach((c, j) => {
    const top = MZ.roof / 30, rows = new Set();
    c.boxes.forEach((b, i) => { const r0 = i === c.boxes.length - 1 ? MZ.floor / 30 : b.r0, r1 = i === 0 ? top - 1 : b.r1; for (let r = r0; r <= r1; r++) rows.add(r); });
    for (const r of rows) for (let x = c.x0 + 15; x < c.x1; x += 30) out.push(blk(x, 30 * r + 15));
    c.doors.forEach((d, k) => { if (seq && seq[j] === k) return;
      for (let r = d.r0; r <= d.r1; r++) out.push(Object.assign(inG(o(1, d.x, 30 * r + 15, { 21: CH.hid }), GR.door + 10 * j + k), { door: [j, k] })); });
  });
  MSLEEP.forEach((m, n) => out.push(...PK.sleeper(m.x, m.y, GR.sleep + 60 + 3 * n, {})));
  CSLEEP.forEach((m, n) => out.push(...PK.sleeper(m.x, m.y, GR.sleep + 150 + 3 * n, { ny: m.ny })));
  out.push(...PK.sleeper(JUMPG.x, FL + 12, GR.sleep + 200, {}));
  // the exit: the hall's right wall round his corridor, the corridor, his ship portal (free: his corridor is 2000 units tall)
  for (let y = MZ.floor + 15; y < MZ.roof; y += 30) if (y < EXIT.floor || y > EXIT.roof) out.push(blk(EXIT.x0 + 15, y));
  for (let x = EXIT.x0 + 15; x < SH.c0 * B; x += 30) out.push(blk(x, EXIT.floor - 15), blk(x, EXIT.roof + 15));
  // round 7 (Evgeni 2026-12-15: "when we transition from UFO to the ship that we can't skip the portal ... we cannot skip just by
  // going on the bottom or somewhere"): the corridor (195 tall) is filled floor to roof by ship portals (86 tall each), checked
  for (const y of EXIT.portalYs) out.push(o(13, EXIT.ship, y, { 111: 1 }));
  for (const [x, y] of EXIT.plug) out.push(blk(x, y));
  out.push(...shipSolids(lane));
  out.push(...codeSolids(combo));
  out.push(...LINE.hit);
  return out;
}

// round 16: a tower lane's obstacles (CODE.LN), x from the lane's start -> absolute, with the lane's floor / roof
function laneItems(g, k) {
  const C = CODE, x0 = C.lane0[g], fy = C.laneFloor(g, k), ry = C.laneRoof(g, k);
  return C.LN[g][k].map(([t, x, a, b]) => ({ t, x: x0 + x, xc: x0 + x + 15, fy, ry, w: t === "p" ? a : t === "o" ? 90 : 60, h: t === "p" ? b : t === "o" ? a : 0, len: t === "r" ? a : 0,
    xf: t === "r" ? x0 + x + Math.round(a / 60) * 30 + 15 : 0, oy: fy + (C.MODE[g] === "robot" ? 40 : 60) }));
}
// the live floor spans (under a reverse stretch's roof run): bars replace the lane's floor there
const laneBeds = (g, k) => laneItems(g, k).filter(i => i.t === "r").map(i => [i.x + 60, i.x + i.len]);
const roofFence = (x, ry) => PK.liveFence(x, 0, null, 1).map(q => { q.y = ry - q.y; if (q.id === 8) q.flipY = true; return q; });
const GRAV_YS = fy => [fy + 40, fy + 110, fy + 170];
let NO_ORB = false;                                             // the orb-need check plans the lanes again without their orbs
function laneSolids(g, k) {
  const out = [];
  for (const i of laneItems(g, k)) {
    if (i.t === "f") out.push(...PK.liveFence(i.xc, i.fy, null, 1).filter(q => q.id === 8));
    if (i.t === "p") for (let c = 0; c < i.w / 30; c++) for (let r = 0; r < i.h; r++) out.push(blk(i.x + 15 + 30 * c, i.fy + 15 + 30 * r));
    if (i.t === "o") { for (let c = 0; c < 3; c++) for (let r = 0; r < i.h; r++) out.push(blk(i.x + 15 + 30 * c, i.fy + 15 + 30 * r));
      if (!NO_ORB) out.push(o(36, i.x - 45, i.fy + 30 * i.h - 15)); }
    if (i.t === "r") {
      if (!NO_ORB) out.push(o(84, i.xc, i.oy));
      for (const q of PK.barsRow(i.x + 60, i.x + i.len, i.fy, 1, {})) if (q.id === 1 || q.id === 39) out.push(q);
      out.push(...roofFence(i.xf, i.ry).filter(q => q.id === 8));
      for (const y of GRAV_YS(i.fy)) out.push(o(10, i.x + i.len + 15, y));
    }
  }
  return out;
}

// round 16: what the lane's hazards and orbs look like (laneSolids keeps the hitboxes): fences as live bars, the reverse's live
// floor as cell bars, its roof fence hanging, the orbs with their glow, a soft light on the gravity portals
function laneDeco(g, k) {
  const out = [];
  for (const i of laneItems(g, k)) {
    if (i.t === "f") out.push(...PK.liveFence(i.xc, i.fy, null, 1).filter(q => q.id !== 8));
    if (i.t === "o") out.push(...PK.playMark(i.x - 45, i.fy + 30 * i.h - 15, "yellow"));
    if (i.t === "r") { out.push(...PK.playMark(i.xc, i.oy, "blue"));
      out.push(...PK.barsRow(i.x + 60, i.x + i.len, i.fy, 1, { solid: false }).filter(q => q.id !== 39));
      out.push(...roofFence(i.xf, i.ry).filter(q => q.id !== 8));
      out.push(o(1764, i.x + i.len + 15, i.fy + 105, { 21: CH.markB, 24: -1, 25: 40, 32: 3 })); }
  }
  return out;
}

// his cube room and code gates (CODE above); combo = the open door per gate (0 low, 1 upper), null = every door closed
function codeSolids(combo) {
  const out = [], C = CODE, { Y0, YL, TOP } = C, row = (x0, x1, y) => { for (let x = x0 + 15; x < x1; x += 30) out.push(blk(x, y)); };
  const col = (x, y0, y1) => { for (let y = y0 + 15; y < y1; y += 30) out.push(blk(x, y)); };
  // the end corridor on to the room: floor Y0, roof TOP (the hall's roof, over floor 0 of the tower); the cube portal stack
  row((SH.c1 + 1) * B, C.RX0, Y0 - 15); row((SH.c1 + 1) * B, C.gx[0] + 120, TOP + 15);
  for (const y of [Y0 + 35, Y0 + 105, Y0 + 175]) out.push(o(12, C.CP, y));
  // the cell: its roof (we run on it; the trapdoor is solid for us, drawn as a hatch that opens only for him), walls, floor
  for (let x = C.RX0 + 15; x < C.DROP; x += 30) { if (x > C.gap2[0] && x < C.gap2[1]) continue;
    out.push(x > C.trap[0] && x < C.trap[1] ? inG(o(1, x, Y0 - 15, { 21: CH.hid }), GR.trapHit) : blk(x, Y0 - 15)); }
  for (let y = YL + 15; y < Y0 - 30; y += 30) { out.push(blk(C.RX0 + 15, y)); if (y > YL + 90) out.push(blk(C.RX1 - 15, y)); }   // the right wall's foot: his door out (deco)
  for (let y = YL - 15; y < Y0 - 30; y += 30) out.push(blk(C.RX0 - 15, y));
  row(C.RX0, C.gap2[0] - 30, YL - 15);
  for (const q of PK.barsRow(C.gap2[0] - 30, C.gap2[1] + 30, YL, 1, {})) if (q.id === 1 || q.id === 39) out.push(q);
  // the tower: per floor its upper floor up to the split hole, the lower lane's floor, the divider (the upper lane's floor), the
  // roof, the door column with a door per lane (hidden hitboxes, one group each: the open one goes) and a teleport behind each
  for (let g = 0; g < 4; g++) {
    const U0 = C.U[g], F0 = C.F[g], h = C.hole[g], gx = C.gx[g], R = C.roofY(g), x0 = g ? C.fx0[g] : C.gap2[1] + 30;
    row(x0, h, U0 - 15);                                       // the run-in (floor 0: the hall's floor after the live bars)
    // round 16: the lanes' floors (the divider is the upper lane's floor and the lower lane's roof) with their obstacles (laneSolids)
    const bedL = laneBeds(g, 0), bedU = laneBeds(g, 1), inBed = (bs, x) => bs.some(([a, b]) => x > a && x < b);
    for (let x = h + C.H_W + 15; x < gx - 15; x += 30) if (!inBed(bedU, x)) out.push(blk(x, U0 - 15));
    for (let x = h - 15; x < gx + 120; x += 30) if (!inBed(bedL, x)) out.push(blk(x, F0 - 15));
    col(h - 15, F0, U0 - 30);                                  // the hole's back wall (falls straight down into the lane)
    if (g) { row(C.fx0[g] - 30, gx + 120, R + 15); col(C.fx0[g] - 15, U0 - 30, R); }   // its own roof and back wall
    else row(h + C.H_W, gx + 120, C.laneRoof(0, 1) + 15);      // floor 0: the upper lane's own roof under the hall's
    out.push(...laneSolids(g, 0), ...laneSolids(g, 1));
    // the door column: wall from the lower lane's floor to the roof, a door per lane
    for (let y = F0 + 90 + 15; y < U0; y += 30) out.push(blk(gx, y));
    col(gx, U0 + 90, R);
    [0, 1].forEach(k => { if (combo && combo[g] === k) return; const [a, b] = C.door(g, k);
      for (let y = a + 15; y < b; y += 30) out.push(inG(o(1, gx, y, { 21: CH.hid }), GR.cdoor + 10 * g + k)); });
    // behind each door its teleport, and the room's end wall behind it; the next floor's arrival spot (the street after floor 4)
    for (const k of [0, 1]) { const y = (k ? U0 : F0) + 45; out.push(o(2902, gx + 45, y, { 51: C.TP(g), 11: 1, 36: 1, 350: 1, 135: 1, 128: 1, 129: 1 })); }
    col(gx + 105, F0 - 30, R);
    out.push(g < 3 ? inG(o(2064, C.ax[g + 1], C.U[g + 1] + 15, { 135: 1 }), C.TP(g)) : inG(o(2064, C.street0, YL + 15, { 135: 1 }), C.TP(g)));
    // the next floor's mode portal 0.5 s after its arrival (the street: back to a cube)
    const m = g < 3 ? C.MODE[g + 1] : "cube", xp = g < 3 ? C.fx0[g + 1] + 200 : C.street0 + 150, yb = g < 3 ? C.U[g + 1] : YL;
    if (m !== C.MODE[g]) for (const y of [yb + 35, yb + 105, yb + 175]) out.push(o(m === "robot" ? 745 : 12, xp, y));
  }
  // the way out: the building's front wall above the street door; outside, the street to the end
  for (let y = YL + 135; y < TOP; y += 30) out.push(blk(C.ESC + 15, y));
  row(C.ESC + 30, C.street, YL - 15);
  return out;
}

// his ship corridor's solids: the concrete round the air, the lane gates (every lane's hitbox but the open one's), the gravity
// stacks across the corridor, his live wire with its two saws
// round 6: the gate doors a flight goes through (its path crossing a door's segment)
function doorsOf(path) {
  const got = new Set();
  SH.doors.forEach((d, n) => { const xd = (d.a[0] + d.b[0]) / 2, lo = Math.min(d.a[1], d.b[1]), hi = Math.max(d.a[1], d.b[1]);
    for (let i = 1; i < path.length; i++) { const p = path[i - 1], q = path[i]; if ((p.x - xd) * (q.x - xd) > 0 || p.x === q.x && p.x !== xd) continue;
      const y = p.y + (q.y - p.y) * (xd - p.x) / ((q.x - p.x) || 1); if (y > lo - 5 && y < hi + 5) { got.add(n); break; } } });
  return [...got];
}
function shipSolids(lane) {
  const out = [];
  for (const k of SH.reg.solid.keys()) { const [c, r] = k.split(",").map(Number); out.push(blk(c * B + 15, r * B + 15)); }
  for (const g of SH.gates) out.push(...PK.liveGate(g, {}));          // his red gate columns: live, they kill
  SH.doors.forEach((d, n) => { if (lane >= 0 && (!SH.laneDoors[lane] || SH.laneDoors[lane].includes(n))) return;      // the gaps: shut but the way's own (lane -1 = all, each in its group; a way not planned yet: all open)
    const L = Math.hypot(d.b[0] - d.a[0], d.b[1] - d.a[1]), ux = (d.b[0] - d.a[0]) / L, uy = (d.b[1] - d.a[1]) / L;
    if (d.shutter) { const lo = Math.min(d.a[1], d.b[1]), hi = Math.max(d.a[1], d.b[1]);
      out.push(...PK.shutter(d.a[0], lo - 10, hi + 12, lane >= 0 ? null : GR.sdoor + n, lane >= 0 ? null : GR.shutC + n)); return; }
    out.push(...PK.liveGate([[d.a[0] - ux * 12, d.a[1] - uy * 12], [d.b[0] + ux * 12, d.b[1] + uy * 12]], { group: lane >= 0 ? null : GR.sdoor + n })); });
  SH.saws.forEach((c, i) => out.push(...PK.shopSaw(c.x, c.y, c.r, GR.saw + 5 + i, {})));
  SH.guards.forEach((g, i) => { out.push(...PK.sleeper(g.x, g.y, GR.sleep + 3 * i, { nx: g.nx, ny: g.ny })); for (const [xb, yb] of g.ledge || []) out.push(blk(xb, yb)); });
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
  const w2 = stage(Math.min(ROOF_BARS[1] + 60, JUMPG.x - 40), tRoof + 1, tickOfX(p1, ROOF_BARS[0]));   // round 8: up to his guard
  // stage 3: back on the floor, one jump over the guard he marked (JUMPG), in the middle of the taps that clear him
  const p2 = GD.run(W, ev).path, tFl = p2.findIndex((s, i) => i > tRoof && s.grounded && s.y < FL + 30), tG = tickOfX(p2, JUMPG.x);
  if (tFl < 0) throw new Error("no landing back on the corridor floor before the guard");
  const ok3 = []; for (let a = tFl + 1; a < tG; a++) { const p = GD.run(W, ev.concat(tap(a))).path; if (p.some(s => s.x > JUMPG.x + 90 && !s.dead)) ok3.push(a); }
  if (!ok3.length) throw new Error("no jump clears the guard at x " + JUMPG.x);
  ev.push(...tap(ok3[Math.floor(ok3.length / 2)]));
  return { ev, wins: [w1, w2, { win: [ok3[0], ok3[ok3.length - 1]] }] };
}
// the UFO through the doors: a beam over 4-tick chunks, tapped (a UFO press is a tap), aimed at each open door's middle
// the maze's aim (each open door's middle) and its door penalty
function mazeAim(s0, seq, aimEnd) {
  const pts = [[s0.x, s0.y]];
  MZ.cols.forEach((c, j) => { const d = c.doors[seq[j]]; pts.push([c.x0 - 20, d.mid], [c.x1 + 10, d.mid]); });
  pts.push([EXIT.x0 - 10, aimEnd], [EXIT.x0 + 400, aimEnd]);
  const near = (x, y) => { for (const c of MZ.cols) if (x > c.x0 - 30 && x < c.x1 + 20) { const d = c.doors[seq[MZ.cols.indexOf(c)]]; const m = Math.abs(y - d.mid) - (15 * (d.r1 - d.r0 + 1) - 37); return m > 0 ? m * m : 0; } return 0; };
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
// where a sleeper can lie in the cube parts: a floor (or the corridor's roof, upside down) that every way flies over with the
// cube's feet 4+ units over his hitbox (his top 26 over the floor) for his whole width; spread out, a few per part
function cubeSleepers(seq, lane, v) {
  const C = CODE, paths = [[0, 0, 0, 0], [1, 1, 1, 1]].map(k => GD.run(GD.makeWorld(solids(seq, lane, k), HDR), evFor(v, k)).path);
  const at = (p, x) => p[Math.min(p.length - 1, tickOfX(p, x))];
  const clear = (x, surf, sgn) => paths.every(p => { for (let dx = -36; dx <= 36; dx += 6) { const s = at(p, x + dx); if (!s || s.dead || sgn * (s.y - surf) < 47) return false; } return true; });
  const zones = [
    { a: GATE[1] + 150, b: CORR_END - 120, surf: FL, ny: 1, n: 2, skip: [FLOOR_BARS] },
    { a: GATE[1] + 150, b: CORR_END - 120, surf: CE, ny: -1, n: 1, skip: [ROOF_BARS] },
    { a: C.DROP + 200, b: C.hole[0] - 200, surf: C.YL, ny: 1, n: 1, skip: [] },     // round 15: the tower's floor 0 run-in only
  ];
  const got = [{ x: JUMPG.x, y: FL + 12, ny: 1, mine: true }];
  for (const z of zones) { let last = -1e9, n = 0;
    for (let x = z.a; x < z.b && n < z.n; x += 15) {
      if (z.skip.some(([a, b]) => x > a - 60 && x < b + 60) || x - last < 420 || got.some(g => Math.abs(g.x - x) < 300)) continue;
      if (!clear(x, z.surf, z.ny)) continue;
      got.push({ x, y: z.surf + 12 * z.ny, ny: z.ny }); last = x; n++; } }
  return got.filter(g => !g.mine);
}
function plan() {
  const V = variants(), W0 = GD.makeWorld(solids(V.list[0], SH.his), HDR);
  const OP = planOpening(W0);
  const p0 = GD.run(W0, OP.ev).path, t0 = tickOfX(p0, UFO_X + 40), s0 = p0[t0];
  if (!s0 || s0.mode !== "ufo") throw new Error("the opening does not reach the UFO (" + (p0[p0.length - 1].why || "?") + " at x " + Math.round(p0[p0.length - 1].x) + ")");
  const vs = [];
  const lanes = SH.aims.map((_, l) => l);
  for (const seq of V.list) {
    if (vs.length >= NV) break;
    let lane = lanes[vs.length % lanes.length];
    const W = GD.makeWorld(solids(seq, lane), HDR), W2 = l => l === lane ? W : GD.makeWorld(solids(seq, l), HDR);
    const ufo = flyPlan(W, s0, mazeAim(s0, seq, EXIT.shipY), EXIT.ship - 30);
    if (!ufo) { if (process.env.PRISON_DBG) console.log("  no UFO plan for", seq.join("")); continue; }
    if (process.env.PRISON_DBG) { const pU = GD.run(W, OP.ev.concat(ufo)).path, sS = pU[tickOfX(pU, EXIT.ship + 20)]; console.log("  ufo ok", seq.join(""), "ship state", sS && sS.mode, sS && Math.round(sS.y)); }
    const pU = GD.run(W, OP.ev.concat(ufo)).path, sS = pU[tickOfX(pU, EXIT.ship + 20)];
    if (!sS || sS.mode !== "ship") continue;
    let ship = null; for (let k = 0; k < lanes.length && !ship; k++) { lane = lanes[(vs.length + k) % lanes.length]; ship = flyPlan(W2(lane), sS, laneAim(lane), CODE.CP - 30, "ship");
      if (!ship && process.env.PRISON_DBG) console.log("  no ship plan for", seq.join(""), "way", lane); }   // his ways in turn; a way the ship can't fly is skipped
    if (!ship) continue;
    // round 6: the gate doors this way's flight goes through stay open for it (the first plan of a way picks them, in a world
    // with every door open); every other door of every gate is shut, so another way dies at a gate
    { const pf = GD.run(W2(lane), OP.ev.concat(ufo, ship)).path, used = doorsOf(pf);
      if (!SH.laneDoors[lane]) SH.laneDoors[lane] = used;
      else if (used.some(n => !SH.laneDoors[lane].includes(n))) { if (process.env.PRISON_DBG) console.log("  way", lane, "flown through other doors", used, SH.laneDoors[lane]); continue; } }
    const v = { seq, lane, fly: OP.ev.concat(ufo, ship) };
    if (!CP_) CP_ = planCode(seq, lane, v.fly);
    v.ev = evFor(v, CODE.HIS);
    if (!vs.length && !CSLEEP.length) CSLEEP = cubeSleepers(seq, lane, v);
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
  const ref = (s, y, m = "cube", gs = 1) => !s.dead && s.grounded && Math.abs(s.y - y) < 1 && Math.abs(s.vy) < 0.01 && s.grav * gs > 0 && s.mode === m;
  const tickAt = (W, s, x) => s.tick + Math.round((x - s.x) / U * TPS);
  // the middle of the longest run of good ticks
  const mid = a => { let best = [], cur = []; a.forEach((t, i) => { if (i && t !== a[i - 1] + 1) cur = []; cur.push(t); if (cur.length > best.length) best = cur.slice(); }); return best.length ? { t: best[Math.floor(best.length / 2)], w: [best[0], best[best.length - 1]] } : null; };
  // beats one after another: each a tap (or a hold, for the robot) somewhere in its x window, judged at its check x (alive, on
  // the floor at y, in mode m, gravity gs); the tap in the middle of the longest good run, the hold that gives the longest run.
  // round 16: a pair beat is a jump and then an orb press in the air (the orb's own press: the pillar's yellow orb, the reverse's
  // blue orb), the jump in the middle of the jumps that have an orb press that works, the orb press in the middle of those
  const beats = (W, s, list, m) => {
    let ev = []; const wins = [];
    for (const bt of list) { let best = null; const gs = bt.gs || 1;
      for (const d of m === "robot" ? (bt.pair ? [3, 10, 18] : [3, 10, 18, 28, 40]) : [3]) {
        if (!bt.pair) { const good = []; for (let a = tickAt(W, s, bt.x[0]); a <= tickAt(W, s, bt.x[1]); a++) if (ref(simTo(W, s, ev.concat(tap(a, d)), bt.chk), bt.y, m, gs)) good.push(a);
          const r = mid(good); if (r && (!best || r.w[1] - r.w[0] > best.r.w[1] - best.r.w[0])) best = { r, d, ev: tap(r.t, d) }; continue; }
        const byA = new Map();
        for (let a = tickAt(W, s, bt.x[0]); a <= tickAt(W, s, bt.x[1]); a++) for (let b2 = a + d + 4; b2 < a + d + 64; b2++)
          if (ref(simTo(W, s, ev.concat(tap(a, d), tap(b2)), bt.chk), bt.y, m, gs)) { if (!byA.has(a)) byA.set(a, []); byA.get(a).push(b2); }
        const r = mid([...byA.keys()]); if (!r) continue;
        const rb = mid(byA.get(r.t));
        if (!best || r.w[1] - r.w[0] > best.r.w[1] - best.r.w[0]) best = { r, d, ev: tap(r.t, d).concat(tap(rb.t)), w2: rb.w };
      }
      if (!best) { beats.fail = { bt, n: wins.length };
        if (process.env.PV4_DBG && !NO_ORB) { console.log("dbg ev", JSON.stringify(ev)); for (let x = bt.x[0] - 600; x < bt.chk; x += 30) { const q = simTo(W, s, ev, x); console.log("dbg path", Math.round(q.x), Math.round(q.y), q.dead ? "dead" : "", q.grounded); } }
        if (process.env.PV4_DBG && !NO_ORB) for (let a = tickAt(W, s, bt.x[0]); a <= tickAt(W, s, bt.x[1]); a += 6) { const q = simTo(W, s, ev.concat(tap(a, 3)), bt.chk);
          console.log("dbg", a, q.dead ? "dead " + (q.why || "") : "", Math.round(q.x), Math.round(q.y), q.grounded, q.mode, q.grav); }
        return null; }
      ev = ev.concat(best.ev); wins.push(best.w2 ? [best.r.w, best.w2] : best.r.w); }
    return { ev, win: wins };
  };
  // round 16: a lane's beats from its obstacles (laneItems): each window starts no earlier than the last beat's check
  const laneBeats = (g, k) => {
    const out = []; let prev = C.lane0[g] + (k ? 60 : 30);
    if (k) out.push({ x: [C.hole[g] - 160, C.hole[g] + 10], chk: prev, y: C.U[g] + 15 });
    const add = (b) => { b.x[0] = Math.max(b.x[0], prev); out.push(b); prev = b.chk; };
    for (const i of laneItems(g, k)) {
      if (i.t === "f") add({ x: [i.xc - 170, i.xc - 20], chk: i.xc + 110, y: i.fy + 15 });
      if (i.t === "p") add({ x: [i.x - 170, i.x - 20], chk: i.x + i.w - 20, y: i.fy + 30 * i.h + 15 });
      if (i.t === "o") add({ pair: true, x: [i.x - 240, i.x - 30], chk: i.x + 45, y: i.fy + 30 * i.h + 15 });
      if (i.t === "r") { add({ pair: true, x: [i.x - 200, i.x - 20], chk: i.x + 150, y: i.ry - 15, gs: -1 });
        add({ x: [i.xf - 170, i.xf - 20], chk: i.xf + 110, y: i.ry - 15, gs: -1 }); prev = Math.max(prev, i.x + i.len + 120); }
    }
    return out;
  };
  // the roof gap over the cell's live floor
  const sA = simTo(Ws[0], s0, [], C.gap2[0] - 210);
  const gp = beats(Ws[0], sA, [{ x: [C.gap2[0] - 150, C.gap2[1]], chk: C.DROP - 30, y: C.Y0 + 15 }], "cube");
  if (!gp) throw new Error("no jump over the cell roof's gap");
  // the tower floors: per floor and lane its presses (upper: jump the hole, then the fence; low: fall in, jump its fence), both
  // lanes ending through their doors on the next floor in one state
  const st = [C.hole[0] - 300, C.hole[1] - 150, C.hole[2] - 150, C.hole[3] - 150, C.street0 + 260];
  const gate = [], wins = [];
  let s = simTo(Ws[0], sA, gp.ev, st[0]);
  if (!ref(s, C.YL + 15)) throw new Error("not on the hall floor before the tower (" + (s.why || "") + " x " + Math.round(s.x) + " y " + Math.round(s.y) + ")");
  for (let g = 0; g < 4; g++) {
    gate[g] = []; wins[g] = [];
    const m = C.MODE[g], mN = g < 3 ? C.MODE[g + 1] : "cube", yN = g < 3 ? C.U[g + 1] + 15 : C.YL + 15;
    const list = [laneBeats(g, 0), laneBeats(g, 1)];
    for (const k of [0, 1]) {
      const r = beats(Ws[k], s, list[k], m);
      if (!r) throw new Error(`floor ${g + 1}: no ${k ? "upper" : "low"} lane presses (beat ${beats.fail.n + 1}: ${JSON.stringify(beats.fail.bt)})`);
      const e = simTo(Ws[k], s, r.ev, st[g + 1]);
      if (!ref(e, yN, mN)) throw new Error(`floor ${g + 1} ${k ? "upper" : "low"}: not on the next floor (${e.dead ? "dies " + (e.why || "") : "x " + Math.round(e.x)} y ${Math.round(e.y)} ${e.mode})`);
      gate[g][k] = r.ev; wins[g][k] = r.win;
    }
    // round 16: every lane with an orb must need it (Evgeni: "maybe you need to use some orbs"): planned again with the orbs
    // gone, no presses get through
    NO_ORB = true; const Wn = [0, 1].map(k => GD.makeWorld(solids(seq, lane, [k, k, k, k]), HDR)); NO_ORB = false;
    for (const k of [0, 1]) if (laneItems(g, k).some(i => i.t === "o" || i.t === "r")) {
      const r = beats(Wn[k], s, list[k], m), e = r && simTo(Wn[k], s, r.ev, st[g + 1]);
      if (e && ref(e, yN, mN)) throw new Error(`floor ${g + 1} ${k ? "upper" : "low"}: clears with its orbs taken out`);
    }
    const e0 = simTo(Ws[0], s, gate[g][0], st[g + 1]), e1 = simTo(Ws[1], s, gate[g][1], st[g + 1]);
    if (e0.tick !== e1.tick || Math.abs(e0.y - e1.y) > 0.01) throw new Error(`floor ${g + 1}: the two lanes do not end the same`);
    s = e0;
  }
  return { gap: gp.ev, gapWin: gp.win, gate, wins, st };
}

// ---- round 4 ending (Evgeni 2026-12-14: "in the end me and him enter a car and drive away, while all the cops run out of the
// building", "in the end there is a door in the deco", "dont end the structure"): the hall's end is the building's front with a
// double door that opens before we come; the street runs on (floor, lamps, a skyline) well past the end; at our car we are gone
// (hidden), the view holds (static camera) on the car driving off, the guards burst out of the door, police cars come in.
function endScene(objs, deco, w) {
  const C = CODE, YL = C.YL, F = YL, x0 = C.ESC + 30, xs = C.street, xAt = w.xAt, n0 = deco.length;
  // the building's front: the wall face, the door frame + a sign, beacons; the door (2 leaves) slides open as we come
  deco.push(o(211, C.ESC + 6, (YL + C.TOP) / 2 + 60, { 21: CH.wall, 24: 5, 25: -2, 128: 1.4, 129: (C.TOP - YL + 120) / 30 }));
  deco.push(o(211, C.ESC + 24, YL + 140, { 21: CH.iron, 24: 5, 25: 2, 128: 0.4, 129: 0.3 }), ...PK.GL.text(C.ESC + 24, YL + 170, "EXIT", { h: 18, style: "stencil", ch: CH.live, layer: 5, z: 4 }));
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
  // round 7 (Evgeni 2026-12-15 on the ending: "this black blob in the right is really annoying. And I want the building a bit
  // prettier ... more city-like. We have some deco options"): the night city of the background art kit (tools/bgart.js "city":
  // moon, three skyline depths with lit windows, a spire, lamps, haze) behind the street, unlocked (the view is held still here),
  // fading in behind the hall's end; the ground under the street runs down past the view's bottom
  const cityObjs = new Set();
  { const sc = BA.scene("city", C.ESC - 300, C.ESC + 1300, { ch0: 520, g0: 6100, seed: 5, mods: false, y: F, skip: ["under"], fade: [C.ESC - 200, xs + 9000] });
    // only right of the building's front: the hall inside never shows the city through its back
    for (const q of sc.objects) if ([901, 1007, 899, 1006].includes(q.id) || q.x >= C.ESC + 30) { deco.push(q); cityObjs.add(q); }
    for (const [ch, d] of Object.entries(sc.channels)) objs.push(PK.ctrig(3, +ch, d.rgb, d.opacity ?? 1, d.blend));
    objs.push(PK.ctrig(C.ESC - 200, 1000, sc.sky, 1)); }
  for (let x = x0 - 60; x < C.ESC + 2200; x += 150) deco.push(o(211, x + 75, F - 270, { 21: CH.iron, 24: -1, 25: -3, 128: 5, 129: 13 }),
    o(211, x + 75, F - 79, { 21: CH.stone, 24: -1, 25: -1, 128: 5, 129: 0.25 }));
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
  // the street, its lamps, fence and ground in front of the city (B1; the city's nearest rows are on B2)
  for (let i = n0; i < deco.length; i++) { const q = deco[i]; if (!cityObjs.has(q) && String(q.props[24]) === "-1") q.props[24] = 3; }
}
// props along our route (his: "much more items in the paths", "patterns / writings / graffiti on the walls"): every ~260 units a
// wall item in the free air round us (no solid within 2 blocks of it), cycling through windows, switch boxes, panning cameras,
// smoke vents on the floor and graffiti; all on the back layers, never touching the play
function pathProps(path, sol, objs, deco, skip = []) {
  const occ = new Set(); for (const q of sol) occ.add(Math.round(q.x / 30) + "," + Math.round(q.y / 30));
  const free = (x, y, r) => { for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) if (occ.has((Math.round(x / 30) + i) + "," + (Math.round(y / 30) + j))) return false; return true; };
  // round 6 (Evgeni 2026-12-15: "a bit less \"free me\", maybe just once"; "a long \"prson sentences\", and put others"): FREE ME once,
  // long sentences and other scratched lines
  const WORDS = ["LIFE + 99 YEARS", "NO WAY OUT", "SENTENCE 847 YEARS", "DAY 412", "3 LIFE TERMS", "PAROLE NEVER", "FREE ME", "I WAS HERE",
    "200 YEARS FOR A SANDWICH", "BLOCK C", "INNOCENT", "THEY WATCH", "DAY 9001", "TIME SERVED 0", "RUN", "LIFE NO PAROLE"];
  const W2 = WORDS.filter(w => w !== "FREE ME"), word = n => n < WORDS.length ? WORDS[n] : W2[n % W2.length];
  const PAINT = [CH.paintR, CH.paintW, CH.paintY, CH.paintB];
  let k = 0, cams = 0, smokes = 0, last = 150, wd = 0;
  for (let i = 0; i < path.length; i += 6) {
    const s = path[i]; if (s.x < last + 260 || s.x > CODE.ESC - 60 || skip.some(([a, b]) => s.x > a - 60 && s.x < b + 60)) continue;
    // round 7 (Evgeni 2026-12-15: "some spots where the markers on the wall go through a block ... it's too big, and this font is
    // also really meh"): a word is checked free of blocks over its WHOLE size (+ a cell round it), smaller, scratched by hand
    const kind0 = k % 6, wsz = kind0 === 3 ? PK.GL.size(word(wd), { h: 14, wrap: 12, style: "stencil" }) : null;
    const clear = (x, y) => { if (!wsz) return free(x, y, 1); for (let xx = x - wsz.w / 2 - 30; xx <= x + wsz.w / 2 + 30; xx += 15) for (let yy = y - wsz.h / 2 - 30; yy <= y + wsz.h / 2 + 30; yy += 15)
      if (occ.has(Math.round(xx / 30) + "," + Math.round(yy / 30))) return false; return true; };
    const tries = [[0, 60], [0, -60], [0, 90], [0, -90], [0, 120], [0, -120]];
    let spot = null; for (const [dx, dy] of tries) if (clear(s.x + dx, s.y + dy)) { spot = [s.x + dx, s.y + dy]; break; }
    if (!spot) continue; last = s.x;
    const [x, y] = spot, kind = k++ % 6, paint = PAINT[k % 4];
    if (kind === 0) deco.push(...PK.window(x, y, 54, 54));
    else if (kind === 1) deco.push(...PK.switchBox(x, y));
    else if (kind === 2 && cams < 12) { const g = GR.cam + 2 * cams++; deco.push(...PK.panCam(x, y + 10, -1, g, x - 0.8 * U)); }
    else if (kind === 3) deco.push(...PK.graffiti(x, y, "word", { t: word(wd++), ch: paint, h: 14, wrap: 12 }));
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
      deco.push(...PK.gateSlab(gx, a, b, gs, { w: 26, style: "vault", digit: C.DIG[g][k], ds: 0.85, pivot: { g: GR.cslabC + 10 * g + k, end: "top" } }));      // a vault door with its digit big
      deco.push(...PK.codeSign(gx - 58, (a + b) / 2, C.DIG[g][k], { s: 1.25, layer: -1 }));                // and a big lit number sign beside it
      objs.push(alpha(2, GR.cdoor + 10 * g + k, 0, 0));
      const R = q => inG(q, ch(g, k)), xs = gx - 150;                       // the open one goes when we are ~0.45 s from it
      objs.push(R(PK.T.scale(xs, gs, 1, 0.14, 0.28, GR.cslabC + 10 * g + k)), R(toggle(gx - 70, GR.cdoor + 10 * g + k, false)));   // round 7: squeezes, no fade
      // round 15: the open doorway lights up as it opens (a warm glow behind it), so the way through reads as a door
      const gl = 4910 + 2 * g + k; objs.push(alpha(2, gl, 0, 0), R(alpha(xs, gl, 0.9, 0.3)));
      deco.push(inG(o(1764, gx + 30, (a + b) / 2, { 21: CH.glow, 24: -1, 25: 3, 32: 2.6 }), gl));   // (a lamp square here read as a pink box in the shaft: the soft glow alone)
      // round 15: the digit seen from afar: a big lit sign in each lane just past the split (his "we can see from afar where the
      // number is and what path we need to go")
      // round 16 (Evgeni 2026-12-20: "the numbers not exactly visible immediately"): the sign hangs dark as we come out of the
      // door, flickers, and lights up ~1.2 s before the split, so the choice is still read in time but not handed over at once
      const hy = k ? C.U[g] + 120 : C.F[g] + 90, gS = 4940 + 2 * g + k, xL = C.hole[g] - 1.2 * U;
      deco.push(...PK.codeSign(C.hole[g] + C.H_W + 75, hy, C.DIG[g][k], { s: 1.5, layer: -1 }).map(q => inG(q, gS)));
      objs.push(alpha(2, gS, 0.07, 0), alpha(xL - 0.3 * U, gS, 0.45, 0.05), alpha(xL - 0.22 * U, gS, 0.1, 0.05), alpha(xL, gS, 1, 0.35));
      deco.push(...laneDeco(g, k));
    }
    const R0 = C.roofY(g);
    deco.push(o(1764, gx, R0 - 25, { 21: CH.lamp, 24: 5, 25: 4, 32: 0.35 }), o(1764, gx, R0 - 35, { 21: CH.glow, 24: 5, 25: 0, 32: 4 }));   // a lamp over each door column
    const fxT = g ? C.fx0[g] + 110 : C.hole[g] - 160, fyT = g ? C.U[g] + 150 : C.YL + 300;
    deco.push(...PK.GL.text(fxT, fyT, "FLOOR " + (g + 1), { h: 16, style: "stencil", ch: CH.top, layer: 5, z: 6 }));
    // the arrival: a flash of the door we come out of on the next floor (the street door after floor 4)
    const ax = g < 3 ? C.ax[g + 1] : C.street0, ay = g < 3 ? C.U[g + 1] : C.YL, ag = 4920 + g;
    deco.push(inG(o(1764, ax - 25, ay + 45, { 21: CH.glow, 24: -1, 25: 3, 32: 2.4 }), ag), inG(o(211, ax - 30, ay + 45, { 21: CH.lamp, 24: -1, 25: 2, 128: 1.4, 129: 3 }), ag));
    if (g < 3) deco.push(...PK.gateSlab(ax - 45, ay, ay + 90, 4930 + g, { w: 22, style: "vault" }));
    objs.push(alpha(2, ag, 0, 0), alpha(ax + 8, ag, 1, 0), alpha(ax + 12, ag, 0, 0.7));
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
  // round 5 (Evgeni 2026-12-15: "i dont like that the code is kept written its too easy / Make the font much bigger when he tells
  // you, and keep it on for few seconds near the roomate . but then close it"): no code plate; his shout bubble, big, rides with
  // him (group guide, placed where he stands at the start: SHOUT_AT) for 3 s, then closes
  // round 12 (Evgeni 2026-12-18 in GD: "The chat with the code is blocking too much. The jump there ... I need to jump"): the
  // bubble is 0.7 its size and sits DOWN in the hall he fell into (its top under our floor), never over our corridor
  const [gx0, gy0] = SHOUT_AT, sx = gx0 + 125, sy = gy0 + 50, KB = 0.7;
  const S2 = q => { q.x = sx + (q.x - sx) * KB; q.y = sy + (q.y - sy) * KB;
    if (q.props["128"] != null || q.props["129"] != null) { for (const k of ["128", "129"]) q.props[k] = String((q.props[k] != null ? +q.props[k] : 1) * KB); if (q.props["32"] != null) q.props["32"] = String(+q.props["32"]); }
    else q.props["32"] = String((q.props["32"] != null ? +q.props["32"] : 1) * KB); deco.push(inG(inG(q, GR.shout), GR.guide)); };
  // round 7 (Evgeni 2026-12-15: "When he falls, I want a text near the numbers that say run forward, I'm coming, the code is, and
  // then the code"): two lines over the digits in a taller bubble
  S2(o(211, sx + 5, sy + 9, { 21: CH.side, 24: 9, 25: 27, 128: 9.6, 129: 5.2 })); S2(o(211, sx, sy + 14, { 21: CH.cloud, 24: 9, 25: 28, 128: 9.4, 129: 5.0 }));
  S2(o(693, sx - 95, sy - 68, { 21: CH.cloud, 24: 9, 25: 28, 32: 0.8 }, { rot: 180 }));
  // round 8 (Evgeni 2026-12-15: "the worst font ever ... letters are cluttered ... according to the theme"): the words in the
  // theme's speech lettering (tools/glyphs.js), two short lines, the digits stay GD's text (his: "the numbers are okay")
  const SP = { style: PK.GL.styleFor("prison", "speech"), ch: CH.stripe, layer: 9, z: 29 };
  for (const [t, dy, h] of [["RUN FORWARD,", 70, 18], ["I'M COMING!", 44, 18], ["THE CODE IS:", 18, 13]]) PK.GL.text(sx, sy + dy, t, Object.assign({ h }, SP)).forEach(S2);
  // round 15 (Evgeni 2026-12-19: "improve the font and the resolution ... pretty rough to read ... not theme like"): the digits are
  // themed glyphs now too (bold, round joints, a dark outline), one roll group per digit, not GD's small 914 text
  C.gx.forEach((_, g) => [0, 1].forEach(k => PK.GL.text(sx - 72 + 48 * g, sy - 26, String(C.DIG[g][k]),
    { h: 34, style: "block", ch: CH.live, outline: CH.stripe, ow: 0.5, layer: 9, z: 29 }).forEach(q => S2(inG(q, ch(g, k))))));
  objs.push(alpha(2, GR.shout, 0, 0), alpha(xShout, GR.shout, 1, 0.2), alpha(xShout + 3 * U, GR.shout, 0, 0.4), toggle(xShout + 3.5 * U, GR.shout, false));
  // out: the ending is built in make() (endScene), with the paths

}

// ---- the level
function make(fixed) {
  const Bd = quiet(() => build({ name: "GDLM 119 prison escape", desc: "Follow him. Only where he goes is safe.", song: { custom: 152047 }, objects: [["block", 600, 20]] }, "prisonv4", {}));
  const L = Bd.level; L.objects = []; L.header = L.header.replace(/(^|,)kA36,[^,]*/, "") + ",kA36," + GR.spawnG; HDR = L.header;   // plan in the level's own header (its 2.2 physics settings)
  const P = plan(), { vs } = P, objs = [];
  // round 13 (his: "the camera zoom is a bit too high ... make the rooms slightly more visible"): the cell block starts zoomed out
  // further (ZOOM0) and eases in to ZOOM as we drop out of the cell
  objs.push(...PK.palette(3), zoom(1, ZOOM0), zoom(GATE[0] - 60, ZOOM, 1.2));
  // round 15: the tower is seen zoomed out (his: "a bit zoomed out, we can see from afar where the number is"); the street back in
  objs.push(zoom(CODE.DROP + 60, TZOOM, 1.2), zoom(CODE.street0 + 30, ZOOM, 1.2));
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
    objs.push(...PK.doorSlab(d.x, 30 * d.r0, 30 * (d.r1 + 1), GR.ovl + 10 * j + k, { w: 22, pivot: { g: GR.ovlC + 10 * j + k, end: "top" } }));
    objs.push(alpha(2, GR.door + 10 * j + k, 0, 0));
  }));
  vs.forEach((v, vi) => MZ.cols.forEach((c, j) => { const k = v.seq[j], d = c.doors[k], h = 30 * (d.r1 - d.r0 + 1);
    const xs = v.rt.xAt(Math.max(0.1, tOfX(v.path, c.x0 - 60) - LEAD));   // the player's x when he is 60 units before the column
    const R2 = q => inG(q, room(vi));
    // round 7 (Evgeni 2026-12-15: "some of the closing gates not to vanish, but maybe just scale into something smaller that I could
    // pass"): his door squeezes up into a short bundle under the lintel (a scale about its top), nothing fades
    objs.push(R2(PK.T.scale(xs, GR.ovl + 10 * j + k, 1, 0.12, 0.5, GR.ovlC + 10 * j + k)),
      R2(toggle(xs + 0.55 * U, GR.door + 10 * j + k, false)));
  }));
  // the ship's gate doors: the variant's way slides open into its gate as he comes (LEAD s ahead)
  // round 11: section B's shutters start rolled up under the bar above (x 1, at once); the two that are not his roll down as he comes
  SH.doors.forEach((d, n) => { if (d.shutter) objs.push(PK.T.scale(1, GR.sdoor + n, 1, SHUT, 0.02, GR.shutC + n)); });
  vs.forEach((v, vi) => SH.doors.forEach((d, n) => { if (!d.shutter || SH.laneDoors[v.lane].includes(n)) return;
    const q = PK.T.scale(v.rt.xAt(Math.max(0.1, tOfX(v.path, d.a[0] - 60) - LEAD)), GR.sdoor + n, 1, SHUT, 0.3, GR.shutC + n); q.props["153"] = "1"; q.props["154"] = "1";
    objs.push(inG(q, room(vi))); }));
  vs.forEach((v, vi) => SH.doors.forEach((d, n) => { if (d.shutter || !SH.laneDoors[v.lane].includes(n)) return;
    objs.push(inG(move(v.rt.xAt(Math.max(0.1, tOfX(v.path, Math.min(d.a[0], d.b[0]) - 60) - LEAD)), GR.sdoor + n, d.dx, d.dy, 0.5, 2), room(vi))); }));
  // round 9 (Evgeni 2026-12-15, his first GD play: "i can just fly anywhere i dont follow at all. ALL paths need to be blocked,
  // besides the randomzied one"): the cave round his ways is open air, so a ship could roam off them (tools/escape.js: 18 escapes,
  // all in the ship). Each lane gets a TUBE of live wire along its flight (the union of every variant's flight on that lane, +-R),
  // drawn only in open air; group tube + lane, off at x 1, on by each room that flies that lane (the same toggles as his doors)
  if (CAVE) { const R = 78, x0 = SH.c0 * B + 90, x1 = SH.c1 * B - 30, lanes = [...new Set(vs.map(v => v.lane))];
    lanes.forEach(l => objs.push(toggle(1, GR.tube + l, false)));
    lanes.forEach(l => { const ys = new Map();
      vs.filter(v => v.lane === l).forEach(v => v.path.forEach(q => { if (q.dead || q.mode !== "ship" || q.x < x0 - 120 || q.x > x1 + 120) return;
        const c = Math.round(q.x / 30), e = ys.get(c) || [1e9, -1e9]; e[0] = Math.min(e[0], q.y); e[1] = Math.max(e[1], q.y); ys.set(c, e); }));
      const lo = [], hi = [];
      for (let x = x0; x <= x1; x += 28) { let a = 1e9, b = -1e9; const c = Math.round(x / 30);
        for (let d = -4; d <= 4; d++) { const e = ys.get(c + d); if (e) { a = Math.min(a, e[0]); b = Math.max(b, e[1]); } }
        if (a > b) continue; lo.push([x, a - R]); hi.push([x, b + R]); }
      const air = (x, y) => SH.reg.air.has(Math.floor(x / 30) + "," + Math.floor(y / 30));   // gates and saws too: the wire runs on over them
      for (const line of [lo, hi]) for (let i = 0; i < line.length; i++) { const [x, y] = line[i]; if (!air(x, y)) continue;
        const g = GR.tube + l, nx = line[i + 1];
        objs.push(inG(o(1705, x, y, { 21: CH.hid, 24: 3, 25: 0, 32: 0.56 }), g));
        objs.push(inG(o(211, x, y, { 21: CH.live, 24: 3, 25: 4, 128: 0.5, 129: 0.1 }, { rot: 60 }), g), inG(o(211, x, y, { 21: CH.live, 24: 3, 25: 4, 128: 0.5, 129: 0.1 }, { rot: -60 }), g));
        if (nx && air(nx[0], nx[1])) { const len = Math.hypot(nx[0] - x, nx[1] - y), deg = -Math.atan2(nx[1] - y, nx[0] - x) * 180 / Math.PI;
          objs.push(inG(o(211, (x + nx[0]) / 2, (y + nx[1]) / 2, { 21: CH.iron, 24: 3, 25: 2, 128: (len + 2) / 30, 129: 0.16 }, { rot: deg }), g)); } }
      vs.forEach((v, vi) => { if (v.lane === l) objs.push(inG(toggle(ROLL_X + 40, GR.tube + l, true), room(vi))); });
    });
  }
  // the saws spin
  SH.circles.forEach((c, i) => objs.push(T.rotate(EXIT.x0, GR.saw + i, 360 * 40, 40, GR.saw + i)));
  SH.saws.forEach((c, i) => objs.push(T.rotate(EXIT.x0, GR.saw + 5 + i, -360 * 40, 40, GR.saw + 5 + i)));
  // ---- the look: his cells, bars, the cell block behind, the maze dressed as concrete with 3D doors
  const deco = [];
  deco.push(...PK.prisonWall(-300, EXIT.x0 + 300, MZ.roof + 120), ...PK.prisonWall(EXIT.x0 + 300, CODE.gx[0] + 120, SH.reg.r1 * B + 120));
  for (let g = 1; g < 4; g++) deco.push(...PK.prisonWall(CODE.fx0[g] - 30, CODE.gx[g] + 120, CODE.roofY(g) + 60));   // round 15: the tower's floors
  deco.push(...PK.cellRoom(CELL.x0 - 120, CELL.x1, CELL.y0, CELL.y1 + 30, { layer: -3 }));
  const noWire = q => q.id !== 39 && +q.props[21] !== CH.live && +q.props[21] !== CH.spark;         // our own cell's floor: bars, no live wire
  deco.push(...PK.barsRow(CELL.x0 - 120, GATE[0], CE + 30, 1, { solid: false }).filter(noWire));
  for (const q of PK.barsRow(GATE[0], GATE[1], CE + 30, 1, { solid: false, group: GR.gate })) if (noWire(q)) deco.push(q);   // the gate: slides away as the roommate gets to it
  deco.push(...PK.barsRow(FLOOR_BARS[0], FLOOR_BARS[1], FL, 1, { solid: false }).filter(q => q.id !== 39));
  deco.push(...PK.barsRow(ROOF_BARS[0], ROOF_BARS[1], CE, -1, { solid: false }).filter(q => q.id !== 39));
  const mid = (ROOF_BARS[0] + ROOF_BARS[1]) / 2;   // his upper cells (box over the roof): two cells side by side
  deco.push(...PK.cellRoom(ROOF_BARS[0], mid - 6, CE + 30, CE + 120, { v: 3 }), ...PK.cellRoom(mid + 6, ROOF_BARS[1], CE + 30, CE + 120, { v: 5 }));
  deco.push(o(211, mid, CE + 75, { 21: CH.stone, 24: -1, 25: 1, 128: 0.4, 129: 3 }), o(211, (ROOF_BARS[0] + ROOF_BARS[1]) / 2, CE + 135, { 21: CH.stone, 24: -1, 25: 1, 128: (ROOF_BARS[1] - ROOF_BARS[0]) / 30 + 0.4, 129: 1 }));
  deco.push(...PK.cellRoom(FLOOR_BARS[0], FLOOR_BARS[1], FL - 120, FL - 30, { v: 4 }));
  deco.push(o(211, (FLOOR_BARS[0] + FLOOR_BARS[1]) / 2, FL - 135, { 21: CH.stone, 24: -1, 25: 1, 128: (FLOOR_BARS[1] - FLOOR_BARS[0]) / 30 + 0.4, 129: 1 }));
  for (const xw of [FLOOR_BARS[0] - 6, FLOOR_BARS[1] + 6]) deco.push(o(211, xw, FL - 75, { 21: CH.stone, 24: -1, 25: 1, 128: 0.4, 129: 4 }));
  // round 6 (Evgeni 2026-12-15: "i want the corridor in the middle in the cells to have different colors"): the corridor between
  // the cells is painted like an institution hall over the bricks: a dark green dado, a pale green wall, a yellow guide line,
  // a dark skirting and panel joints, all on the back wall (deco only)
  for (let x = CELL.x0 - 60; x < CORR_END; x += 300) { const w = Math.min(300, CORR_END - x), cx = x + w / 2, P = (y, h, ch, z) => deco.push(o(211, cx, y, { 21: ch, 24: -5, 25: z, 128: w / 30, 129: h / 30 }));
    P(FL + 22, 44, CH.corrB, -14); P(FL + 83, 78, CH.corrA, -14); P(FL + 45, 4, CH.corrLine, -13); P(FL + 3, 6, CH.line, -13); P(CE - 2, 4, CH.shadeDk, -13);
    for (let xj = x + 75; xj < x + w; xj += 150) deco.push(o(211, xj, FL + 83, { 21: CH.shadeDk, 24: -5, 25: -13, 128: 0.08, 129: 78 / 30 })); }
  // round 11: a row of cells under the corridor floor along our cell, each with a prisoner (they hop as we pass over), so the
  // first view is a cell block (our cell, the corridor, the cells below); the view starts 150 lower and eases back as we drop
  { const L0 = CELL.x0 - 30, L1 = FLOOR_BARS[0] - 120, n = Math.max(1, Math.round((L1 - L0) / 210)), w = (L1 - L0) / n;
    for (let i = 0; i < n; i++) { const a = L0 + i * w + 6, b = L0 + (i + 1) * w - 6;
      deco.push(...PK.cellRoom(a, b, FL - 120, FL - 30, { v: i }), o(211, b + 6, FL - 75, { 21: CH.stone, 24: -1, 25: 1, 128: 0.4, 129: 4 }));
      deco.push(...PK.barsRow(a, b, FL - 30, -1, { solid: false, layer: -1 }).filter(noWire));
      const g = GR.inmate + 20 + i, x = a + (b - a) * (0.35 + 0.3 * (i % 2)); deco.push(...PK.inmate(x, FL - 105, g, 2));
      objs.push(move(x - 160, g, 0, 18, 0.16, 2), move(x - 160 + 0.16 * U, g, 0, -18, 0.16, 1)); }
    deco.push(o(211, (L0 + L1) / 2, FL - 135, { 21: CH.stone, 24: -1, 25: 1, 128: (L1 - L0) / 30 + 0.4, 129: 1 }));
    /* round 12: no start offset (GD skips it on a first attempt, and he wants to find himself at once) */ }
  // the inmates: two above, two below, one more in our cell's neighbour; they look at us and hop as we pass
  const inm = [[ROOF_BARS[0] + 50, CE + 45], [mid + 60, CE + 45], [FLOOR_BARS[0] + 70, FL - 105], [FLOOR_BARS[1] - 70, FL - 105]];
  // round 8 (Evgeni 2026-12-15: "in my initial cell another like 2 people, just where we go. They don't come with us"): two
  // cellmates stand in our cell on our way to the gate (behind the play), look at us and hop as we pass, and stay behind
  const cw = GATE[0] - CELL.x0;
  [[CELL.x0 + 0.38 * cw, CELL.y0 + 15], [CELL.x0 + 0.7 * cw, CELL.y0 + 15]].forEach(([x, y], i) => { const g = GR.inmate + 8 + i; deco.push(...PK.inmate(x, y, g, 2));
    objs.push(move(x - 120, g, 0, 18, 0.16, 2), move(x - 120 + 0.16 * U, g, 0, -18, 0.16, 1)); });
  inm.forEach(([x, y], i) => { const g = GR.inmate + i; deco.push(...PK.inmate(x, y, g, 2));
    objs.push(move(x - 180, g, 0, 22, 0.18, 2), move(x - 180 + 0.18 * U, g, 0, -22, 0.18, 1)); });
  // round 7 (Evgeni 2026-12-15: "Let's add some other roommates in the prison that stay there. Maybe ... one of them says, "Don't
  // go," and the other one says, "Be careful of the guards.""): two of them speak as we pass (bubbles ease in and out)
  // round 10 (Evgeni 2026-12-16: "let's remove the text of the roommate. It just doesn't work. Just keep the last text of the code
  // and the first one"): no inmate lines either, the only words spoken are the first shout and the code
  [].forEach(([i, lines], k) => { const [x, y] = inm[i], g = GR.talk + k;
    deco.push(...PK.speech(x + 120, y + 40, lines, g, { sc: 0.42 })); objs.push(...PK.speechShow(g, x - 520, x + 160)); });
  deco.push(...PK.pipes(MZ.x0, EXIT.x0 - 30, MZ.roof - 22), ...PK.camera(FLOOR_BARS[0] - 40, CE - 30, 1), ...PK.camera(CORR_END - 60, CE - 30, -1));
  // the maze: lamps between the columns, warning stripes at the doors' sills, a camera on each column
  MZ.cols.forEach((c, j) => { deco.push(...PK.camera(c.x1 + 20, MZ.roof - 40, 1));
    if (j) { const x = c.x0 - GAP * 15; deco.push(o(211, x, MZ.roof - 40, { 21: CH.iron, 24: -1, 25: 1, 128: 0.06, 129: 2.6 }), o(1764, x, MZ.roof - 80, { 21: CH.lamp, 24: -1, 25: 2, 32: 0.6 }), o(1764, x, MZ.roof - 90, { 21: CH.glow, 24: -1, 25: 0, 32: 6 })); } });
  deco.push(...PK.barsRow(CORR_END + 30, EXIT.x0, MZ.floor, 1, { solid: false }).filter(noWire));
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
  // round 5 (Evgeni 2026-12-15: "lets make the start a bit longer. so we have time to understand we are in a cell and have to follow
  // him"): a longer cell (DX); he starts right beside us, says FOLLOW ME and runs out to his 1 s lead
  // his x lock starts as we cross x 0.3 U + 20 (after the spawn teleport): from then he is exactly LEAD s ahead (the old
  // placement added the teleport's jump: 84 units too far ahead all the way, so at the end he ran almost on us)
  const RUN = LEAD * U - 45, gx = 0.3 * U + 20 + LEAD * U - RUN; SHOUT_AT = [gx, y0]; const fig = PK.prisonerFig(gx, y0, GR), xGo = 0.3 * U + 20 + 0.5 * U;
  // round 6 (Evgeni 2026-12-15: "can we make some kind of trail for the roomate as well?"): a soft orange trail he leaves where he
  // goes (a GD particle emitter riding in his group, particles left in the world: skitrail's "pos 1"), and a faint glow round him
  { const em = o(2065, gx - 12, y0, { 24: 7, 25: 1, 21: CH.trail }); inG(em, GR.guide);
    em.props["145"] = require("./skitrail.js").settings({ max: 300, life: 0.5, lifeV: 0.1, rate: 240, angle: 180, angleV: 0, speed: 0, speedV: 0, spreadX: 5, spreadY: 5,
      size: 9, sizeV: 2, endSize: 2, rgb: [1, 0.62, 0.25], endRgb: [1, 0.85, 0.5], a: 0.55, endA: 0, pos: 1, tex: 25 });
    objs.push(em, inG(o(1764, gx, y0, { 21: CH.trail, 24: 7, 25: 0, 32: 1.3 }), GR.guide), inG(o(1764, gx - 16, y0, { 21: CH.trail, 24: 7, 25: 0, 32: 0.8 }), GR.guide)); }
  // round 13 (his: "let's also add a trail to the roommate ... we will see at some level where it also goes"; the particles
  // above did not read in GD): a dotted orange line drawn where he has been, each dot fading in as he passes and out
  // 0.35-0.85 s later (Evgeni 12-19: "a bit too much ... just few dots behind him. More like our own trail"); a ring of 40 groups (GR.trail..+39), one per dot carries the fades (a group is reused once its last dots are long gone)
  { const DT = 0.1, CK = 0.1, NR = 40, LIFE = 0.35, tS = tOfX(base.path, xGo) + 1.3, seen = new Set();
    // round 15: no dots across a door (the tower's teleports): a jump of the path between two dots is a door, not a trail
    const dots = (rt, ta, tb, grp) => { let pv = null; for (let t = Math.ceil(ta / DT) * DT; t < tb; t += DT) { const k = Math.floor(t / CK + 1e-6), g = GR.trail + k % NR, x = rt.xAt(t) + LEAD * U, y = rt.at(t + LEAD).y;
        const jump = pv && (Math.abs(x - pv[0]) > 80 || Math.abs(y - pv[1]) > 120); pv = [x, y]; if (jump) continue;
        { const a = rt.at(t + LEAD - DT), b = rt.at(t + LEAD); if (a && b && (Math.abs(b.x - a.x) > 80 || Math.abs(b.y - a.y) > 120)) continue; }
        const d = inG(o(1764, x, y, { 21: CH.trailDot, 24: 4, 25: -5, 32: Math.round(t / DT) % 2 ? 0.6 : 0.75 }), g); objs.push(grp != null ? inG(d, grp) : d);
        const key = `${grp}:${k}`; if (seen.has(key)) continue; seen.add(key);
        const tr = [alpha(rt.xAt(k * CK), g, 0.8, 0.12), alpha(rt.xAt(k * CK + LIFE), g, 0, 0.5)]; objs.push(...(grp != null ? tr.map(q => inG(q, grp)) : tr)); } };
    for (let k = 0; k < NR; k++) objs.push(alpha(2, GR.trail + k, 0, 0));
    dots(base.rt, tS, t1, null);
    vs.forEach((v, vi) => { if (fixed == null || fixed === vi) dots(v.rt, t1, t2, room(vi)); }); }
  objs.push(...fig.objs, ...fig.hide, lockX(0.3 * U + 20, GR.guide, (xFall - 0.3 * U - 20) / U), move(xGo, GR.guide, RUN, 0, 1.2, 2));
  // round 10 (Evgeni 2026-12-16: "let's replace follow me with let's escape prison"): two lines, so it stays inside the view
  objs.push(...PK.GL.text(gx + 10, y0 + 66, "LET'S ESCAPE", { h: 18, style: "clean", layer: 9, z: 30, shadow: CH.stripe, g: [GR.sign, GR.guide] }), ...PK.GL.text(gx + 10, y0 + 40, "PRISON!", { h: 18, style: "clean", layer: 9, z: 30, shadow: CH.stripe, g: [GR.sign, GR.guide] }), alpha(2, GR.sign, 0, 0), alpha(0.3 * U + 30, GR.sign, 1, 0.3), alpha(xGo + 0.35 * U, GR.sign, 0, 0.25));
  // round 13 (his: "besides let's escape prison, let's also add in the text there, follow me"): as he starts to run it turns
  // into FOLLOW ME!, riding with him
  objs.push(...PK.GL.text(gx + 10, y0 + 54, "FOLLOW ME!", { h: 20, style: "clean", layer: 9, z: 30, shadow: CH.stripe, g: [GR.sign2, GR.guide] }), alpha(2, GR.sign2, 0, 0), alpha(xGo + 0.62 * U, GR.sign2, 1, 0.25), alpha(xGo + 2.4 * U, GR.sign2, 0, 0.5));
  // round 7 (Evgeni 2026-12-15: "When my roommate enters the flying section, he says, "I know these tunnels like the back of my
  // hand." When we enter the UFO, the roommate says, "I know what gates are open. Come quickly.""): bubbles riding with him
  // round 10: these two went (his "remove the text of the roommate ... keep the last text of the code and the first one")
  [].forEach(([xm, lines], k) => {
    const g = GR.talk + 2 + k; objs.push(...PK.speech(gx - 120, y0 + 85, lines, g, { sc: 0.42, ride: GR.guide, tail: [110, -40] })   /* left of him, so it never runs off the view's right edge */, ...PK.speechShow(g, xm - LEAD * U + 15, xm - LEAD * U + 2.6 * U)); });
  codeLook(objs, deco, fixed);
  // at the trapdoor he drops into the cell (his green line), lands, shouts the code
  objs.push(move(xFall, GR.guide, 0, -(CODE.Y0 - CODE.YL), 0.42, 1));
  // ---- round 4 (Evgeni 2026-12-14 on v4). Every figure that chases rides OUR route (kit follow), a set gap behind:
  // the routes by part: the rolled maze + ship one per variant (in its room), each code gate's low / upper way (in its roll's group)
  const C = CODE, ch = (g, k) => GR.cch + 10 * g + k, tX = x => tOfX(base.path, x), xAt = base.rt.xAt;
  const pk = [0, 1].map(k => GD.run(GD.makeWorld(solids(base.seq, base.lane, [k, k, k, k]), HDR), evFor(base, [k, k, k, k])).path);
  const st = M_st().map(tX);
  const tA = tX(UFO_X - 60), tB = tX(C.RX0), id = q => q;
  const SEGS = [{ a: -1e9, b: tA, path: base.path, wrap: id }, ...vs.map((v, vi) => ({ a: tA, b: tB, path: v.path, wrap: q => inG(q, room(vi)) })),
    { a: tB, b: st[0], path: base.path, wrap: id }];
  for (let g = 0; g < 4; g++) for (const k of [0, 1]) SEGS.push({ a: st[g], b: st[g + 1], path: pk[k], wrap: q => inG(q, ch(g, k)) });
  SEGS.push({ a: st[4], b: 1e9, path: base.path, wrap: id });
  const Dk = knots => t => { if (t <= knots[0][0]) return knots[0][1]; for (let i = 1; i < knots.length; i++) if (t <= knots[i][0]) { const [a, da] = knots[i - 1], [b, db] = knots[i]; return da + (db - da) * (t - a) / (b - a); } return knots[knots.length - 1][1]; };
  const tH = tX(C.xCar - 30), tEnd = tX(END), tD = tX(C.DROP + 90), tLeave = tH + 0.45;
  let fi = 0;
  const chaser = (knots, t0, o2 = {}) => {
    const b0 = GR.follow + 10 * fi++, GG = { guide: b0, cube: b0 + 1, cubeC: b0 + 2, ufo: b0 + 3, ship: b0 + 4, shipC: b0 + 5, up: b0 + 6, down: b0 + 7 };
    const f = PK.follow(GG, Dk(knots), t0, o2.t1 || tEnd, Object.assign({ segs: SEGS, xAt, G, tol: 2.5 }, o2));
    const fig = PK.prisonerFig(f.pos.x, f.pos.y, GG, { guard: true });
    objs.push(...f.objs, ...fig.objs, ...fig.hide);
    return GG;
  };
  // the guards: more each part, each coming in from off the screen behind and closing in slowly; near the way out they fall
  // back (we outrun them), then burst out of the door after the car has gone and run on after it, slower and slower
  const out = i => [[tH - 2.4, null], [tH + 0.35 + 0.25 * i, 1.65 + 0.25 * i], [tEnd, 1.65 + 0.25 * i + (tEnd - tH - 0.35 - 0.25 * i) * 0.45]];
  const guard = (t0, dNear, dHall, i, dy) => { const o = out(i); o[0][1] = dHall; chaser([[t0, 1.3], [t0 + 5, dNear], [tD, dNear], [tD + 3, dHall], ...o], t0, { dy, dyEnd: tB }); };   // spread only in the flying parts (the car ride at the end flies)
  const tO = tX(GATE[1] + 150), tM = tX(UFO_X + 150), tS = tX(EXIT.ship + 150), tS2 = tX(EXIT.ship + 150 + 0.45 * (SH.c1 * B - EXIT.ship));
  // round 11 (self-review of the viewer frames): every figure of the gang keeps its own slot, 0.16 s (~1.7 blocks) apart, so
  // they never pile into one tilted blob (they were 0.03-0.1 s apart: the roommate 0.5, the room guards 0.62 / 0.72 / 0.82,
  // the hall guards 0.85 / 0.92 / 1.0); near = the slot in the ship / maze, hall = the slot from the cell drop on
  // round 11 (Evgeni 2026-12-17: "let them not be very tight into the same spot ... a bit spread so it looks like a pack ... that
  // pack grows a bit more and more as we go"): wider slots (0.2-0.25 s), one more member each part (2 from the cells, 2 in the
  // maze, 3 in the ship), and in flight each flies its own height (kit follow dy), so the pack is spread up and down too
  // (the view shows ~0.9 s behind us, so the near slots stay under that: the spread is the height and 0.1-0.2 s apart)
  guard(tO, 0.5, 1.16, 3, 0); guard(tO + 0.6, 0.7, 1.3, 4, 0);
  guard(tM, 0.6, 1.44, 5, 50); guard(tM + 0.8, 0.8, 1.58, 6, -50);
  guard(tS, 0.45, 1.72, 7, 35); guard(tS + 0.7, 0.66, 1.86, 8, -60); guard(tS2, 0.86, 2.0, 9, 65);
  // the control room between gate 1 and gate 2: its door where every way is back on the floor; 3 more guards come out of it
  let doorX = null;
  for (let x = C.DROP + 150; x < C.hole[0] - 420; x += 30) { const a = pk[0][tickOfX(pk[0], x)], b = pk[1][tickOfX(pk[1], x)];
    if (a && b && a.grounded && b.grounded && Math.abs(a.y - b.y) < 1 && Math.abs(a.y - (C.YL + 15)) < 1) { doorX = x; break; } }
  if (doorX == null) throw new Error("no spot for the control room's door");
  const CR = { x0: doorX - 18, x1: Math.min(doorX - 18 + 420, C.hole[0] - 60), y0: C.YL, y1: C.YL + 190 };
  deco.push(...PK.controlRoom(CR.x0, CR.x1, CR.y0, CR.y1, { gAlarm: GR.alarm, gDoor: GR.crDoor }));
  const xAlarm = doorX + 0.15 * U;
  objs.push(move(xAlarm, GR.crDoor, 0, 84, 0.3, 2));
  for (let i = 0; i < 3; i++) { const De = 0.7 + 0.16 * i, t0 = tX(doorX + De * U) + 0.15; const o = out(i); o[0][1] = De; chaser([[t0, De + 0.15], [t0 + 0.6, De], ...o], t0, { fade: 0.6 }); }
  // ---- round 5 (Evgeni 2026-12-15: "all the blue stuff are sleeping guards that join the gang and i need to avoid"; "in general a
  // bit more guards here and there as we pass, if we hit them we die"): every sleeper wakes as we pass him (the z's go, a "!"),
  // gets up on our route right behind us and falls back off the screen with the gang (a chaser for 1.6 s, then gone)
  const sleepers = [...SH.guards.map((m, i) => ({ x: m.x, y: m.y, g: GR.sleep + 3 * i })), ...MSLEEP.map((m, n) => ({ x: m.x, y: m.y, g: GR.sleep + 60 + 3 * n })),
    ...CSLEEP.map((m, n) => ({ x: m.x, y: m.y, g: GR.sleep + 150 + 3 * n })), { x: JUMPG.x, y: FL + 12, g: GR.sleep + 200 }];
  for (const sl of sleepers) {      // round 6: he gets up where he lay (rise), never fades; off the screen behind us he drops out
    const xw = sl.x + 40, t0 = tX(xw), D0 = Math.max(0.08, (xAt(t0) - sl.x) / U);
    objs.push(...PK.wake(xw, sl.g, { U }));
    // round 14 (Evgeni 2026-12-19: "the guards on the edges of the screen ... just transfer magically into the pack, they don't
    // move slowly"; tools/chaseview.js): they fell back at up to 0.5 s a second and stopped ON the view's left edge (1.05 s =
    // ~295 units, the edge at zoom 0.7 is 293), half shown, then went; now they drop back at the hall guards' pace (0.25 s a
    // second) to 1.5 s (~470 units, well past the edge) and only there switch off
    const DF = 1.5, tF = t0 + 0.35 + (DF - D0 - 0.1) / 0.25;
    const GG = chaser([[t0, D0], [t0 + 0.35, D0 + 0.1], [tF, DF]], t0, { rise: { x: sl.x, y: sl.y, secs: 0.35 }, t1: tF + 0.1 });
    objs.push(toggle(xAt(tF + 0.1), GG.guide, false));
  }
  // ---- the roommate: he lands in the cell, shouts, gets up and runs after us through his own door (the cell's right wall),
  // under the roof we run on, hops the live bars, then rides our route a bit behind us through the code gates and into the car
  const DR = 0.5, tR = tX(C.TX + DR * U), xFloor = (base.path.find(s2 => s2.x > C.DROP && s2.grounded && Math.abs(s2.y - (C.YL + 15)) < 1) || {}).x || C.DROP + 120;
  const hopA = C.gap2[0] - 60, hopB = C.gap2[1] + 60, xr = t => xAt(t - DR);
  const ownY = t => { const x = xr(t); if (x >= xFloor) return null; if (x > hopA && x < hopB) { const u = (x - (hopA + hopB) / 2) / ((hopB - hopA) / 2); return C.YL + 15 + 55 * (1 - u * u); } return C.YL + 15; };
  const tIn = tX(C.xCar - 60 + DR * U);
  const rm = PK.follow({ guide: GR.guide, cube: GR.cube, cubeC: GR.cubeC, ufo: GR.ufo, ship: GR.ship, shipC: GR.shipC, up: GR.up, down: GR.down }, DR, tR, tIn, { segs: SEGS, xAt, G, tol: 1.5, y: ownY, show: false });
  objs.push(...rm.objs, toggle(xAt(tIn), GR.guide, false));
  deco.push(...PK.gateSlab(C.RX1 - 15, C.YL, C.YL + 90, GR.cellDoor, { style: "cell", w: 26 }));
  objs.push(move(xAt(tX(C.RX1 - 75 + DR * U)), GR.cellDoor, 0, 84, 0.25, 2));
  // ---- the ending: the hall's outer wall is the building's front with its door; the street at night; our car; the police
  endScene(objs, deco, { tH, tLeave, tEnd, xAt });
  // ---- sirens from the alarm on (red / blue beacons along the hall and outside, blinking in turn), the control room's lamp
  for (let x = doorX + 300; x < C.hole[0] - 60; x += 520) deco.push(...PK.beacon(x, C.YL + 198, GR.sirR, GR.sirB, { layer: 5 }));
  for (let g = 1; g < 4; g++) deco.push(...PK.beacon(C.hole[g] + C.H_W + 120, C.roofY(g) - 22, GR.sirR, GR.sirB, { layer: 5 }));
  objs.push(...PK.flash(GR.sirR, GR.sirB, xAlarm, C.street, { U }));
  for (let x = xAlarm, k = 0; x < C.ESC + 2000; x += 0.5 * U, k++) objs.push(alpha(x, GR.alarm, k % 2 ? 0.2 : 1, 0.1));
  // ---- colours by part (his: "colors of deco changing across sections"): cold blue in the maze, green in the ship corridor,
  // warm in the code hall, red when the alarm goes, night outside
  objs.push(...PK.sectionColours([
    { x: CORR_END - 60, brick: [48, 48, 64], mortar: [22, 22, 32], pil: [70, 72, 94], pilLit: [100, 104, 130], lamp: [200, 226, 255], bg: [10, 12, 22], glow: [170, 200, 255] },
    { x: EXIT.ship, brick: [42, 56, 50], mortar: [18, 28, 24], pil: [62, 84, 72], pilLit: [90, 120, 102], lamp: [190, 255, 205], bg: [10, 18, 14], glow: [150, 255, 180] },
    { x: C.CP, brick: [70, 50, 36], mortar: [32, 22, 16], pil: [98, 72, 52], pilLit: [134, 100, 72], lamp: [255, 204, 128], bg: [20, 14, 10], glow: [255, 196, 120] },
    { x: xAlarm, brick: [82, 34, 34], mortar: [32, 12, 12], pil: [112, 50, 46], pilLit: [150, 72, 64], lamp: [255, 110, 90], bg: [26, 8, 8], glow: [255, 90, 80] },
    { x: C.ESC - 60, brick: [40, 40, 58], mortar: [18, 18, 28], pil: [60, 60, 84], pilLit: [90, 90, 120], lamp: [255, 232, 170], bg: [16, 22, 58], glow: [255, 220, 150] },
  ], { fade: 0.8 }));
  // ---- the flying parts: killing walls, concrete in the pockets; the ship lanes' gates are blast doors
  deco.push(...LINE.look, ...massFill());
  // ---- things along the path (his: "much more items in the paths (cameras, windows, switches, some smoke)", "patterns /
  // writings / graffiti on the walls"): every ~260 units of our route a prop on the back wall where there is room round us
  pathProps(base.path, solids(base.seq, base.lane, CODE.HIS), objs, deco, [[CR.x0, CR.x1], ...MZ.cols.map(c => [c.x0, c.x1]), ...CODE.gx.map((gx, g) => [CODE.hole[g] - 60, gx + 120])]);   // round 11: no props in the maze's door columns (a word half behind a door rail)
  // the dressing: concrete for every plain block (3D side, lit top), the start's black cover
  const all = objs.concat(deco);
  all.push(...PK.faceDetail(all), ...PK.stoneDress(all));
  // round 12: no black start cover any more (he is born at the cell's height; the teleport only moves him 85 units forward, under
  // startfade's 200-unit jump), so the first second shows him in his cell at once
  void SF;
  // a fixed copy keeps only its variant's room
  const drop = new Set(); if (fixed != null) { vs.forEach((_, v) => { if (v !== fixed) drop.add(String(room(v))); });
    CODE.HIS.forEach((k, g) => drop.add(String(GR.cch + 10 * g + 1 - k))); }
  L.objects = fixed == null ? all : all.filter(q => !(q.props[57] || "").split(".").some(g => drop.has(g)));
  return { Bd, L, P, vs, ALL: all };
}
// the random level with roll v forced
function worldFor(M, v, combo = CODE.HIS) { const objs = M.ALL.filter(q => q.id !== 1912 && !(q.id === 1049 && (q.props[62] === "1" || (q.x === ROLL_X + 1 && +q.props[51] >= GR.cch && +q.props[51] < GR.cch + 40) ||
    (q.x === ROLL_X && +q.props[51] >= GR.room && +q.props[51] < GR.pick))));   // (a fixed build turns its own room on at ROLL_X: drop it, only room v is on)
  objs.push(toggle(ROLL_X, GR.room + v, true));
  combo.forEach((k, g) => objs.push(toggle(ROLL_X + 1, GR.cch + 10 * g + k, true)));
  // every teleport here goes forward (maze doors, the tower's doors): GD.run's cap of one more level length per 2902 made a run that
  // lives on (stuck against a closed door) take minutes; one extra length is plenty
  const W = GD.makeWorld(objs, M.L.header); (W.base || W).nTp2 = 1; return W; }

// ---- checks
function M_st() { return CODE.st || (CODE.st = [CODE.hole[0] - 300, CODE.hole[1] - 150, CODE.hole[2] - 150, CODE.hole[3] - 150, CODE.street0 + 260]); }
const M = make(FIXED);
const ONLY = process.env.PV4_ONLY || "";   // debug: PV4_ONLY=code / ship runs only the code room's / the ship gates' checks
let ok = true; const say = (good, line) => { console.log((good ? "  ok  " : "  !!  ") + line); if (!good) ok = false; };
console.log(`his maze: ${MZ.cols.map(c => c.doors.length).join("/")} doors, ${M.P.V.all} door paths a UFO can fly, ${M.vs.length} planned (his own first: ${M.vs[0].seq.join("-")})`);
console.log(`sleeping guards: ship ${SH.guards.length} (${SH.guards.filter(g => g.ledge).length} on a ledge), maze ${MSLEEP.length}, cube parts ${CSLEEP.length}${CSLEEP.length ? " at x " + CSLEEP.map(c => c.x).join(", ") : ""}`);
console.log(`opening presses: jump ${M.P.OP.wins.map(w => `${w.win[0]}-${w.win[1]}${w.b ? ` (orb ${w.b[0]}-${w.b[1]})` : " (guard)"}`).join(", ")} ticks`);
{ const ms = w => Math.round((w[1] - w[0] + 1) * 1000 / TPS), cw = CP_;
  if (cw && cw.wins) cw.wins.forEach((f, g) => console.log(`tower floor ${g + 1} (${CODE.MODE[g]}): ` + [0, 1].map(k => `${k ? "upper" : "low"} ${f[k].map(w => Array.isArray(w[0]) ? `jump ${ms(w[0])} + orb ${ms(w[1])} ms` : ms(w) + " ms").join(", ")}`).join(" | "))); }
if (!ONLY) {
  const W0 = worldFor(M, 0), xMaze = MZ.x0;
  const reach = ev => { const p = GD.run(W0, ev).path; return p[p.length - 1].x; };
  say(reach([]) < xMaze && reach([{ tick: 50, type: "press" }, { tick: 4000, type: "release" }]) < xMaze, "opening: no press and holding both die before the maze");
  const op = M.P.OP.ev; let bad = 0;
  for (let i = 0; i < op.length; i += 2) for (const d of [-8, 8]) { const e2 = op.map((q, m) => m === i || m === i + 1 ? { tick: q.tick + d, type: q.type } : q); if (reach(e2.concat(M.vs[0].ev.slice(op.length))) < END - 100) bad++; }
  say(bad === 0, `opening: each of its 4 presses may move 33 ms either way (${bad} moves die)`);
}
if (!ONLY) M.vs.forEach((v, j) => {
  const W = worldFor(M, j), r = GD.run(W, v.ev), e = r.path[r.path.length - 1];
  const others = M.vs.map((q, k) => { if (k === j) return null; const p = GD.run(W, q.ev).path, ee = p[p.length - 1]; return (!ee.dead || ee.x > END - 30) ? k : null; }).filter(k => k != null);
  say(r.done || (!e.dead && e.x >= END - 60), `door path ${j} (${v.seq.join("-")}): clears with its own presses` + (r.done || (!e.dead && e.x >= END - 60) ? "" : !e.dead ? ` -- stops at x ${Math.round(e.x)} of ${END}` : ` -- dies at x ${Math.round(e.x)} y ${Math.round(e.y)} (${e.why})`));
  if (FIXED == null) say(!others.length, `door path ${j}: the other paths' presses die here` + (others.length ? ` (${others.join(",")} clear)` : ""));
});
// round 6 (Evgeni 2026-12-15: "there are gates in the flying? ... we should die if we fly anything other path than his"): in each
// planned variant's built world, a ship flown along every OTHER way (planned where that way is open) dies at a closed gate door
// (a fixed copy: its own variant only; its room is always on there, so another variant's world would open two ways' doors)
(ONLY && ONLY !== "ship" ? [] : FIXED == null ? M.vs.slice(0, 3).map((v, j) => [v, j]) : [[M.vs[FIXED], FIXED]]).forEach(([v, j]) => {
  const W = worldFor(M, j), pS = GD.run(W, v.ev).path, sS = pS[tickOfX(pS, EXIT.ship + 20)], pre = v.ev.filter(q => q.tick < sS.tick);
  if (pre.length && pre[pre.length - 1].type === "press") pre.push({ tick: sS.tick, type: "release" });
  const own = SH.laneDoors[v.lane], keep = SH.laneDoors; SH.laneDoors = {};      // plan the other ways with every door open
  const Wopen = GD.makeWorld(solids(v.seq, v.lane, CODE.HIS), HDR); SH.laneDoors = keep;
  // a ship aimed through each OTHER door of each gate (in a world where it is open) dies in his world
  const live = [], tried = [], base = laneAim(v.lane);
  SH.doors.forEach((d, n) => { if (own.includes(n)) return; const xm = (d.a[0] + d.b[0]) / 2, ym = (d.a[1] + d.b[1]) / 2;
    const aim = { aim: x => Math.abs(x - xm) < 150 ? ym : Math.abs(x - xm) < 400 ? ym + (base.aim(x) - ym) * (Math.abs(x - xm) - 150) / 250 : base.aim(x), near: () => 0 };
    // from his own flight 1.5 s before the gate (a short plan), the ship steered off to that door
    const iA = tickOfX(pS, xm - 1.5 * U), sA = pS[iA], preA = v.ev.filter(q => q.tick < sA.tick); if (!sA || sA.mode !== "ship") return;
    if (preA.length && preA[preA.length - 1].type === "press") preA.push({ tick: sA.tick, type: "release" });
    const f = flyPlan(Wopen, sA, aim, Math.min(CODE.CP - 30, xm + 200), "ship"); if (!f) return;
    tried.push(n); const e = GD.run(W, preA.concat(f)).path.pop(); if (!e.dead || e.x > xm + 60) live.push(`door ${n} lives to x ${Math.round(e.x)}`); });
  say(!live.length && tried.length > 0, `ship ${j} (his doors ${own.join(",")}): a ship flown through each of ${tried.length} other gate doors dies` + (live.length ? ` (${live.join("; ")})` : ""));
});
// round 7 (Evgeni 2026-12-15: "we need to see that we cannot skip just by going on the bottom or somewhere"): from his way into
// the exit corridor, a UFO that does nothing, holds, taps at many rates or hugs the floor / roof never gets past the ship portals
// still a UFO
if (!ONLY) { const v = M.vs[0], W = worldFor(M, 0), p0 = GD.run(W, v.ev).path, s0 = p0[tickOfX(p0, EXIT.x0 - 30)], pre = v.ev.filter(q => q.tick < s0.tick);
  if (pre.length && pre[pre.length - 1].type === "press") pre.push({ tick: s0.tick, type: "release" });
  const tries = [["nothing", []], ["hold", [{ tick: s0.tick + 1, type: "press" }, { tick: s0.tick + 2400, type: "release" }]]];
  for (const every of [10, 16, 24, 36, 60]) { const ev = []; for (let t = s0.tick + 1; t < s0.tick + 900; t += every) ev.push({ tick: t, type: "press" }, { tick: t + 3, type: "release" }); tries.push([`tap every ${every} ticks`, ev]); }
  for (const [nm, yy] of [["hug the floor", EXIT.floor + 14], ["hug the roof", EXIT.roof - 14]]) { const f = flyPlan(W, s0, { aim: () => yy, near: () => 0 }, EXIT.ship + 120, "ufo"); if (f) tries.push([nm, f]); }
  const skip = []; for (const [nm, ev] of tries) { const p = GD.run(W, pre.concat(ev)).path, past = p.find(q => q.x > EXIT.ship + 30); if (past && !past.dead && past.mode !== "ship") skip.push(nm); }
  say(!skip.length, `UFO -> ship: none of ${tries.length} ways into the exit corridor gets past the portals as a UFO` + (skip.length ? ` (${skip.join(", ")})` : ""));
}
// the code: every code clears with its presses (his maze path); at each gate the other door's presses die there
if (!ONLY || ONLY === "code") { const C = CODE, ms = t => Math.round(t / TPS * 1000), cw = M.P.CODEP;
  console.log(`code presses: roof gap ${cw.gapWin.map(w => ms(w[1] - w[0]) + " ms").join()} (the tower's: the "tower floor" lines above)`);
  let bad = [], wrong = [];
  for (let n = 0; n < 16; n++) {
    const combo = [0, 1, 2, 3].map(g => (n >> g) & 1), W = worldFor(M, 0, combo), r = GD.run(W, evFor(M.vs[0], combo)), e = r.path[r.path.length - 1];
    if (!(r.done || (!e.dead && e.x >= END - 60))) bad.push(combo.join("") + "@" + Math.round(e.x));
    if (process.env.PV4_LOG) console.log("  code", combo.join(""), r.done ? "done" : e.dead ? "dead" : "alive", Math.round(e.x), Math.round(e.y));
    for (let g = 0; g < 4; g++) { const c2 = combo.slice(); c2[g] = 1 - c2[g]; const p = GD.run(W, evFor(M.vs[0], c2)).path, ee = p[p.length - 1];
      if (!ee.dead || ee.x > C.gx[g] + 30 || ee.x < C.gx[g] - 200) wrong.push(`${combo.join("")} g${g + 1} ${ee.dead ? "dies at x " + Math.round(ee.x) : "lives"} (x ${Math.round(ee.x)} y ${Math.round(ee.y)})`); }
  }
  say(!bad.length, `code: all 16 codes clear with their presses` + (bad.length ? ` (fail: ${bad.join(", ")})` : ""));
  say(!wrong.length, `code: the other door's presses die at that gate (64 tries)` + (wrong.length ? ` (${wrong.slice(0, 6).join("; ")})` : ""));
}
{ const tp = require("./tpcheck.js").issues(M.L.objects); say(!tp.length, "every teleport aims at a group of one object" + (tp.length ? " (" + tp.join("; ") + ")" : "")); }
console.log(`${M.L.objects.length} objects; end x ${END}`);
console.log(ok ? "prison v4 as planned" : "!! prison v4 NOT as planned");
if (process.argv.includes("--check")) process.exit(ok ? 0 : 1);
fs.mkdirSync(path.dirname(OUT), { recursive: true });
const out = FIXED != null ? OUT.replace(/\.gdlvl$/, `_f${FIXED}.gdlvl`) : OUT;
{ const pt = require("./playtop.js").fix(M.L); if (pt) console.log(`${pt} orb / pad / portal lift(s) above the blocks over them (tools/playtop.js)`); }   // round 13: the 6-gate pad sat under the floor block
writeGdlvl(out, M.Bd.rec, M.L);
fs.writeFileSync(out.replace(/\.gdlvl$/, ".planned.json"), JSON.stringify({ events: M.vs[FIXED || 0].ev }));
console.log("wrote", path.relative(process.cwd(), out), "+ .planned.json");
