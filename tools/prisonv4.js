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
//   4. his exit corridor and his ship portal; a short ship stretch to the end (the next round: his ship corridor).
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
  room: 2100, pick: 2130, link: 2160, door: 2200, ovl: 2300, inmate: 2400, lane: 2500, lovl: 2510, lroom: 2520, lpick: 2530, llink: 2540, saw: 2550 };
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
const END = SH.c1 * B + 20 * B;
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
function solids(seq, lane) {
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
  for (let x = (SH.c1 + 1) * B + 15; x <= END + 630; x += 30) out.push(blk(x, SH.endFloor - 15), blk(x, SH.endRoof + 15));   // on past the end: GD ends the level at its last object
  out.push(o(1, END + 600, SH.endRoof + 600, { 21: CH.hid }));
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
    const ship = flyPlan(W, sS, laneAim(lane), END, "ship");
    if (!ship) { if (process.env.PRISON_DBG) console.log("  no ship plan for", seq.join(""), "lane", lane); continue; }
    vs.push({ seq, lane, ev: OP.ev.concat(ufo, ship) });
  }
  if (!vs.length || vs[0].seq.join("") !== V.list[0].join("")) throw new Error("his own drawn path has no plan");
  return { V, OP, vs };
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
  vs.forEach(v => { v.path = GD.run(GD.makeWorld(solids(v.seq, v.lane), HDR), v.ev).path; v.rt = G.route(v.path); });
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
    objs.push(...PK.doorSlab(SH.gateC * B + 15, a * B, (b + 1) * B, GR.lovl + l, { w: 24 }));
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
  deco.push(...PK.prisonWall(-300, EXIT.x0 + 300, MZ.roof + 120), ...PK.prisonWall(EXIT.x0 + 300, END + 600, SH.reg.r1 * B + 120));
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
  { const sx = END - 150, sy = SH.endRoof - 50;                         // a plate hung from the roof on two chains, the words on it
    deco.push(o(211, sx + 4, sy - 4, { 21: PK.CH.side, 24: 7, 25: 1, 128: 7.4, 129: 1.3 }), o(211, sx, sy, { 21: PK.CH.iron, 24: 7, 25: 2, 128: 7.4, 129: 1.3 }),
      o(211, sx, sy + 18, { 21: PK.CH.top, 24: 7, 25: 3, 128: 7.4, 129: 0.08 }));
    for (const dx of [-90, 90]) deco.push(o(211, sx + dx, (sy + SH.endRoof) / 2 + 10, { 21: PK.CH.iron, 24: 7, 25: 1, 128: 0.08, 129: (SH.endRoof - sy - 20) / 30 }));
    deco.push(o(914, sx, sy, { 31: txt("TO BE CONTINUED"), 32: 0.45, 21: PK.CH.lamp, 24: 7, 25: 6 })); }
  // ---- the prisoner (his roommate), a real cube / UFO / ship on the route LEAD s ahead; between the rolled parts the base
  // route's moves, in the maze each variant's own in its room
  const t1 = tOfX(base.path, UFO_X - 60) - LEAD, t2 = tOfX(base.path, END) - LEAD - 0.05;
  const mv = (roomG) => ({ move: (x, g, dx, dy, s, e) => { const q = move(x, g, dx, dy, s, e); return roomG != null ? inG(q, roomG) : q; } });
  const y0 = base.rt.at(0.3 + LEAD).y, yA = rt => t => rt.at(t + LEAD).y - y0;
  objs.push(...G.moves(mv(null), base.rt.xAt, GR.guide, 0.3, t1, yA(base.rt), { tol: 1.5, dt: 1 / 60 }));
  vs.forEach((v, vi) => objs.push(...G.moves(mv(fixed == null || fixed === vi ? room(vi) : null), v.rt.xAt, GR.guide, t1, t2, yA(v.rt), { tol: 1.5, dt: 1 / 60 }).map(q => fixed == null ? q : inG(q, room(vi)))));
  objs.push(...PK.poseMoves(base.rt, base.path, 0.3, t1, q => q, GR, LEAD));
  vs.forEach((v, vi) => objs.push(...PK.poseMoves(v.rt, v.path, t1, t2, q => inG(q, room(vi)), GR, LEAD)));
  const xin = UFO_X - LEAD * U, xship = EXIT.ship - LEAD * U;
  objs.push(alpha(xin, GR.cube, 0, 0), alpha(xin, GR.ufo, 1, 0), alpha(xship, GR.ufo, 0, 0), alpha(xship, GR.ship, 1, 0));
  const gx = base.rt.at(0.3 + LEAD).x, fig = PK.prisonerFig(gx, y0, GR);
  objs.push(...fig.objs, ...fig.hide, lockX(0.3 * U + 20, GR.guide, (END - 0.3 * U) / U));
  objs.push(inG(o(914, gx, y0 + 30, { 31: txt("FOLLOW ME!"), 32: 0.35, 24: 9, 25: 30 }), GR.sign), lockX(0.3 * U + 20, GR.sign, 1.2), alpha(0.3 * U + 20 + 1.2 * U, GR.sign, 0, 0.4));
  objs.push(alpha(END - LEAD * U - 30, GR.guide, 0, 0.5));
  // ---- the guards, more each part (his: "growing in numbers as we go ... somewhat 2d realistic"): one drops through our cell's
  // gate after us and runs the corridor, two come out of the maze after us, three drop into the exit corridor;
  // each stops with a STOP! sign where his part ends
  objs.push(...PK.chase([
    { n: 1, P: GATE[1] + 40, gx: () => (GATE[0] + GATE[1]) / 2, dropFrom: CE + 45, ground: [[GATE[0] - 60, CORR_END - 30, FL, FL]], bars: [FLOOR_BARS], layer: 9, xStop: CORR_END - 80, stopSign: true },
    { n: 2, P: EXIT.x0 + 60, gx: i => EXIT.x0 - 40 - 60 * i, ground: [[MZ.x1 - 200, SH.c0 * B, EXIT.floor, EXIT.floor]], layer: 9, delay: 0.3, xStop: i => SH.c0 * B - 50 - 40 * i, stopSign: true },
    { n: 3, P: EXIT.ship + 20, gx: i => EXIT.ship - 30 - 45 * i, dropFrom: EXIT.roof - 45, ground: [[EXIT.x0 - 200, SH.c0 * B, EXIT.floor, EXIT.floor]], layer: 9, delay: 0.15, xStop: i => SH.c0 * B - 150 - 40 * i, stopSign: false, shout: false },
  ], { U, view: 330 }));
  // the dressing: concrete for every plain block (3D side, lit top), the start's black cover
  const all = objs.concat(deco);
  all.push(...PK.faceDetail(all), ...PK.stoneDress(all));
  all.push(...SF.cover(all, base.path, { group: GR.cover, until: 0.9, fade: 0.5 }));
  // a fixed copy keeps only its variant's room
  const drop = new Set(); if (fixed != null) vs.forEach((_, v) => { if (v !== fixed) drop.add(String(room(v))); });
  L.objects = fixed == null ? all : all.filter(q => !(q.props[57] || "").split(".").some(g => drop.has(g)));
  return { Bd, L, P, vs, ALL: all };
}
// the random level with roll v forced
function worldFor(M, v) { const objs = M.ALL.filter(q => q.id !== 1912 && !(q.id === 1049 && q.props[62] === "1")); objs.push(toggle(ROLL_X, GR.room + v, true)); return GD.makeWorld(objs, M.L.header); }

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
console.log(`${M.L.objects.length} objects; end x ${END}`);
console.log(ok ? "prison v4 as planned" : "!! prison v4 NOT as planned");
if (process.argv.includes("--check")) process.exit(ok ? 0 : 1);
fs.mkdirSync(path.dirname(OUT), { recursive: true });
const out = FIXED != null ? OUT.replace(/\.gdlvl$/, `_f${FIXED}.gdlvl`) : OUT;
writeGdlvl(out, M.Bd.rec, M.L);
fs.writeFileSync(out.replace(/\.gdlvl$/, ".planned.json"), JSON.stringify({ events: M.vs[FIXED || 0].ev }));
console.log("wrote", path.relative(process.cwd(), out), "+ .planned.json");
