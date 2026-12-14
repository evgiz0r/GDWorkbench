// node tools/prisonlab.js [--check] [--fixed a,b,c,d] [--out levels/lab/gdlm_119_prison_lab.gdlvl]
//   -> GDLM 119 prison escape lab (PRISON.md). Evgeni 2026-12-13 (voice + 3 sketches): a fellow prisoner runs ahead ("follow
//   me, we will escape prison"); the path through EVERY section is random; everything looks deadly until he goes through it.
//   v1 (one flat floor of spikes sinking under him) was rejected: "I dont like these jumps into mass spikes ... a bit more
//   zoomed back so we have time to see ... the spikes dont dissapear the effect is too sudden, their color fades, or it
//   flashes". v2, his sketches, four small sections, the camera zoomed back (ZOOM), the prisoner LEAD s ahead:
//
//   1 THE MAZE (cube): platforms in 3 lanes, every one spiked on top, over a floor of spikes. At each platform's end he jumps
//     (same lane) or walks off (one lane down). Where he lands, the rim flashes and stays lit, the spikes fade, then lose
//     their hitbox.
//   2 THE WINDOWS (UFO, flappy): 5 walls of 3 barred windows; the one he flies through flashes green, fades and opens.
//   3 THE CLOUDS (ship): 5 banks of 3 clouds; the cloud he flies into lights green, fades and lets you through.
//   4 THE LAST MAZE (cube): the maze again, its safe platforms already marked; he is gone, you read it yourself.
//
//   Random: each section's triggers sit in its variants' room groups (off at x 1); a 1912 chain per section turns ONE on, every
//   attempt (GDLM 104: spawn-only links, a roll past the first ~1 s). Each section is planned presses first in the sim: the
//   mazes from the lattice (a press per jump), the flying ones by a beam search through that variant's open cells.
//   Checks (sim, per section and variant): clears with its inputs; every other variant's inputs die; no press, holding and
//   random input die (a few lucky random runs allowed); presses may move a little; the light comes >= MIN_LEAD s ahead; the
//   rolls pick every variant; every variant leaves the section in the same state (so the sections chain).
//   GD run (his go first): node tools/probe.js play file:levels/lab/gdlm_119_prison_lab_f0-0-0-0.gdlvl --launch (fixed picks).
"use strict";
const fs = require("fs"), path = require("path");
const { GD, writeGdlvl } = require("./io.js"), { build } = require("./make.js");
const G = require("./grounded.js"), ZC = require("./zoomcentre.js");
const arg = (k, d) => { const i = process.argv.indexOf("--" + k); return i >= 0 ? process.argv[i + 1] : d; };
const OUT = path.join(__dirname, "..", arg("out", "levels/lab/gdlm_119_prison_lab.gdlvl"));
const NAME = "GDLM 119 prison lab", SEED = +arg("seed", 3), HOPS = 5, NFLY = +arg("nfly", 12);
const FIXED = arg("fixed", null) ? arg("fixed").split(",").map(Number) : null;   // a copy with fixed picks (GD rolls its own)
const quiet = f => { const l = console.log, w = console.warn; console.log = () => {}; console.warn = () => {}; try { return f(); } finally { console.log = l; console.warn = w; } };
const o = (id, x, y, p, e) => Object.assign({ id, x: +x.toFixed(2), y: +y.toFixed(2), rot: 0, flipX: false, flipY: false, props: Object.fromEntries(Object.entries(p || {}).map(([k, v]) => [k, String(v)])) }, e || {});
const txt = t => Buffer.from(t).toString("base64").replace(/\+/g, "-").replace(/\//g, "_");
const r3 = v => String(Math.round(v * 1000) / 1000);
const trig = (id, x, p, y) => o(id, x, y == null ? 900 : y, Object.assign({ 36: 1 }, p));
const toggle = (x, g, on, extra) => trig(1049, x, Object.assign({ 51: g, 56: on ? 1 : 0 }, extra || {}));
const alpha = (x, g, to, s) => trig(1007, x, { 51: g, 35: r3(to), 10: r3(s) });
const move = (x, g, dx, dy, s, ease = 0) => trig(901, x, { 51: g, 28: r3(dx), 29: r3(dy), 10: r3(s), 30: ease, 85: 2 });
const lockX = (x, g, s) => trig(901, x, { 51: g, 28: 0, 29: 0, 10: r3(s), 58: 1, 143: 1, 85: 2 });
const colour = (x, ch, rgb) => trig(899, x, { 23: ch, 7: rgb[0], 8: rgb[1], 9: rgb[2], 10: 0, 35: 1 });
const rotate = (x, g, deg, secs, centre) => trig(1346, x, { 51: g, 68: r3(deg), 71: centre, 10: r3(secs), 30: 0 });
const zoom = (x, z) => trig(1913, x, { 371: r3(z), 10: 0, 30: 0, 85: 2 });
const camOff = (x, dy) => trig(1916, x, { 28: 0, 29: r3(dy), 10: 0, 30: 0 });
const inG = (ob, g) => { const k = ob.props[57]; ob.props[57] = k ? k + "." + g : String(g); return ob; };
const chan = (ob, ch) => { ob.props[21] = String(ch); return ob; };
const TPS = 240, U = 311.58;            // 1x: units a second
const ZOOM = 0.75;                      // "a bit more zoomed back so we have time to see"
const LEAD = 1.0, MIN_LEAD = 0.6;       // s the prisoner is ahead; zoomed back, 1 s ahead is ~0.55 of the view right of the player
const SLACK = 10;                       // ticks a maze press may move either way and still land (checked)
const FADE = 0.45, FLASH = 0.08;        // s: the danger fades, the mark flashes, then the danger loses its hitbox
const ROLL_X = 300;                     // GDLM 104 v1: a roll at x 21 did nothing on attempt 1
const START = 13;                       // the ramp up to a maze's start ledge (top at row START)
const CH = { guide: 60, stripe: 61, bar: 62, wall: 63, skin: 64, rim: 65, plat: 66, cloud: 67, glass: 69, inmate: 68, guard: 70, badge: 71, live: 72 };
// group ids (all < 10000): per section room (one per variant), pick (chain targets), link (chain links), and its pieces
const GR = { guide: 2090, sign: 2091, cube: 2080, cubeC: 2081, ufo: 2082, ship: 2083, shipC: 2084, s: [
  { room: 2100, pick: 2140, link: 2170, spk: 2200, rim: 2300 },
  { room: 2400, pick: 2440, link: 2470, cell: 2500, ovl: 2550 },
  { room: 2600, pick: 2640, link: 2670, cell: 2700, ovl: 2750 },
  { room: 2800, pick: 2840, link: 2870, spk: 2900, rim: 3000 } ] };

function rng(seed) { let s = seed >>> 0 || 1; return () => (s = Math.imul(s ^ (s >>> 15), 0x2C1B3C6D) + 0x9E3779B9 >>> 0, (s >>> 8) / 16777216); }
const cl = s => { const c = { ...s }; for (const k in c) if (c[k] && typeof c[k] === "object") c[k] = Array.isArray(c[k]) ? c[k].slice() : { ...c[k] }; return c; };
const tickOfX = (p, x) => { const i = p.findIndex(s => s.x >= x); if (i >= 0) return i; const e = p.length - 1; return Math.round(e + (x - p[e].x) / U * TPS); };
const tapsAt = ticks => ticks.flatMap(t => [{ tick: t, type: "press" }, { tick: t + 3, type: "release" }]);

// ---- a maze (sections 1 and 4): a ramp to a ledge at row START, then the lattice (his sketch 1)
// LANES rows, a platform per lane every STEP columns. At a platform's end the path JUMPS (a press 24 units before the edge:
// the next platform of the same lane) or FALLS (no press: it walks off onto the next platform one lane down). The fall and
// the jump come down on the same columns, so the choice is made at the same spot, by what lights up ahead.
const LANES = [13, 8, 3], W = 3, GAP = 3, STEP = W + GAP, LEDGE_W = 7;
function maze(c0, flat = 0) {           // c0 = the ramp's first column; flat = the floor it starts on (rows), 0 = the ground
  const x0c = c0 + START + LEDGE_W, ramp = [];
  for (let k = 0; k < START; k++) { if (k < flat) { ramp.push(o(1, 30 * (c0 + k) + 15, 30 * (flat - 1) + 15)); continue; }
    for (let r = 0; r < k; r++) ramp.push(o(1, 30 * (c0 + k) + 15, 30 * r + 15)); ramp.push(o(1338, 30 * (c0 + k) + 15, 30 * k + 15)); }
  for (let c = c0 + START; c < x0c; c++) for (let r = 0; r < START; r++) ramp.push(o(1, 30 * c + 15, 30 * r + 15));
  const P = []; for (let i = 0; i < HOPS; i++) for (let l = 0; l < LANES.length; l++) P.push({ c0: x0c + GAP + i * STEP, w: W, row: LANES[l], lane: l, i });
  const V = [];
  const rec = acts => { if (acts.length === HOPS) { V.push(acts); return; } const d = acts.filter(a => a).length;
    rec(acts.concat(false)); if (d < LANES.length - 1) rec(acts.concat(true)); };
  rec([]);
  const vs = V.map(acts => { let lane = 0; const ps = [], xs = [];
    for (let h = 0; h < HOPS; h++) { const edge = h === 0 ? 30 * x0c : 30 * (ps[h - 1].c0 + W);
      if (!acts[h]) xs.push(edge - 24); else lane++;
      ps.push(P.find(q => q.lane === lane && q.i === h)); }
    return { acts, xs, ps, ev: tapsAt(xs.map(x => Math.round(x / U * TPS))) }; });   // x -> tick is fixed at 1x, on every route
  return { kind: "maze", c0, x0c, ramp, P, vs, x1: 30 * (x0c + GAP + HOPS * STEP) };
}
const platBlocks = p => Array.from({ length: p.w }, (_, i) => o(1, 30 * (p.c0 + i) + 15, 30 * p.row - 15));
const platSpikes = p => Array.from({ length: p.w }, (_, i) => o(8, 30 * (p.c0 + i) + 15, 30 * p.row + 15));

// ---- a flying section (2 windows / 3 clouds, his sketches 2 and 3): a portal, NCOL walls of 3 cells (rows 1-3, 4-6, 7-9) over
// a solid row 0 and solid rows 10-14 above the band (GD's band may be taller zoomed back: unmeasured), one cell open per wall
const NCOL = 5, CW = 2, CELLS = 3, CELL_H = 3;
function flight(kind, c0, sp, nv, seed) {
  const cols = Array.from({ length: NCOL }, (_, j) => c0 + 10 + j * sp), cEnd = cols[NCOL - 1] + CW + 6;
  const R = rng(seed), seen = new Set(), vs = [];
  for (let n = 0; vs.length < nv && n < 5000; n++) {
    const seq = [Math.floor(R() * CELLS)];
    while (seq.length < NCOL) seq.push(Math.max(0, Math.min(CELLS - 1, seq[seq.length - 1] + Math.floor(R() * 3) - 1)));
    const key = seq.join("");
    if (seen.has(key) || seq.every(k => k === seq[0])) continue;   // one height all through = holding / no press could clear it
    seen.add(key); vs.push({ seq });
  }
  return { kind, c0, cols, cEnd, sp, vs, mode: kind === "windows" ? "ufo" : "ship", x1: 30 * (cEnd + 8) };
}
const cellMid = k => 30 * (1 + CELL_H * k) + 15 * CELL_H;
function flightSolids(F, open) {        // every block of the walls; open[j] = the open cell of wall j (or -1)
  const out = [];
  F.cols.forEach((c, j) => { for (let r = 0; r <= 14; r++) { const k = r >= 1 && r <= CELLS * CELL_H ? Math.floor((r - 1) / CELL_H) : -1;
    if (k >= 0 && k === open[j]) continue; for (let i = 0; i < CW; i++) out.push(Object.assign(o(1, 30 * (c + i) + 15, 30 * r + 15), { cell: k, wall: j })); } });
  return out;
}

// the flying plan: a beam search from the section's way in, 4-tick chunks held or not, aimed at the next open cell's middle
function flyPlan(Wd, s0, F, seq) {
  const CH4 = 4, B = 100, xEnd = 30 * (F.cEnd + 7);   // down from the cube portal and grounded
  // the aim: each open cell's middle through its wall, a straight line between two walls (from the way in: the first cell)
  const aim = x => { for (let j = 0; j < NCOL; j++) { const a = 30 * F.cols[j], b = a + 30 * CW;
      if (x < a) { if (!j) return cellMid(seq[0]); const pb = 30 * (F.cols[j - 1] + CW), f = Math.max(0, (x - pb) / (a - pb - 30));
        return cellMid(seq[j - 1]) + Math.min(1, f) * (cellMid(seq[j]) - cellMid(seq[j - 1])); }
      if (x < b) return cellMid(seq[j]); }
    return 15; };
  // a human pace: presses at least GAPT ticks apart (UFO 0.12 s, ship 0.1 s); through a wall, stay off its cell's edges
  const GAPT = F.mode === "ufo" ? 28 : 24;
  const edge = (x, y) => { for (let j = 0; j < NCOL; j++) if (x > 30 * F.cols[j] - 35 && x < 30 * (F.cols[j] + CW) + 25) { const d = Math.abs(y - cellMid(seq[j])) - 4; return d > 0 ? d * d / 4 : 0; } return 0; };
  let beam = [{ s: cl(s0), held: false, cost: 0, hs: [], last: -999 }];
  for (let n = 0; n < 4000 && beam.length; n++) {
    if (beam.some(b => b.s.x >= xEnd && b.s.mode === "cube" && b.s.grounded)) break;
    const next = new Map();
    for (const b of beam) for (const h of (b.s.mode === "cube" ? [false] : [false, true])) {   // as a cube (before the portal, after the exit): no press
      const press = h && !b.held;
      if (press && n * CH4 - b.last < GAPT) continue;
      if (h && b.held && F.mode === "ufo") continue;      // a UFO press is a tap: holding does nothing
      const s = cl(b.s);
      for (let k = 0; k < CH4 && !s.dead; k++) GD.step(Wd, s, { press: h && !b.held && k === 0, held: h });
      if (s.dead) continue;
      const ofs = s.mode === "cube" ? 0 : s.y - aim(s.x + 20);
      const c = b.cost + ofs * ofs / 900 + edge(s.x, s.y) + (h !== b.held ? 0.6 : 0);
      const key = Math.round(s.y / 3) + ":" + Math.round(s.vy * 2) + ":" + (h ? 1 : 0) + ":" + s.mode + ":" + (n * CH4 - b.last < GAPT ? 1 : 0);
      const old = next.get(key); if (!old || old.cost > c) next.set(key, { s, held: h, cost: c, hs: b.hs.concat(h), last: press ? n * CH4 : b.last });
    }
    if (!next.size && process.env.PRISON_DBG) console.log("  beam died at x", Math.round(Math.max(...beam.map(b => b.s.x))), "band", beam[0].s.floorY, beam[0].s.ceilY, "y", beam.slice(0, 8).map(b => Math.round(b.s.y) + "," + b.s.vy.toFixed(1)).join(" "));
    beam = [...next.values()].sort((a, b) => a.cost - b.cost).slice(0, B);
  }
  if (process.env.PRISON_DBG) console.log("  plan", F.kind, seq.join(""), "beam", beam.length, "x", beam.length ? Math.round(Math.max(...beam.map(b => b.s.x))) : "-", "cols", F.cols.map(c => 30 * c).join(","), "y", beam.slice(0, 3).map(b => Math.round(b.s.y) + "/" + b.s.mode).join(" "));
  const best = beam.filter(b => b.s.x >= xEnd && b.s.mode === "cube" && b.s.grounded).sort((a, b) => a.cost - b.cost)[0];
  if (!best) return null;
  const ev = []; let held = false;
  best.hs.forEach((h, i) => { if (h !== held) ev.push({ tick: s0.tick + i * CH4, type: h ? "press" : "release" }); held = h; });
  if (held) ev.push({ tick: s0.tick + best.hs.length * CH4, type: "release" });
  return ev;
}

// ---- the prisoner as a real player (Evgeni 2026-12-13: "I want the other character to also be a cube or whatever mode, and
// feel as if its a real gamemode as much as possible that we are following"): a 30-unit cube (his orange jumpsuit icon:
// black stripes, eyes, a grin) that spins in the air like the player's, a UFO (a saucer with his cube in a dome) and a ship
// (his cube riding a hull that tilts with the climb); he swaps at the same portals as the player.
function prisoner(x, y) {
  const p = (gs, id, dx, dy, sc, ch, z, extra, rot) => { const q = o(id, x + dx, y + dy, Object.assign({ 21: ch, 24: 9, 25: z || 20, 32: sc }, extra || {}), { rot: rot || 0 }); gs.forEach(g => inG(q, g)); return q; };
  const C = [GR.guide, GR.cube], cube = [
    p([...C, GR.cubeC], 211, 0, 0, 1, CH.guide, 20), p(C, 211, 0, 0, 1, CH.stripe, 19, { 128: 1.08, 129: 1.08 }),   // body, a dark rim
    p(C, 211, 0, 7, 1, CH.stripe, 21, { 128: 1, 129: 0.1 }), p(C, 211, 0, -7, 1, CH.stripe, 21, { 128: 1, 129: 0.1 }),
    p(C, 211, -6, 3, 0.16, 1010, 22), p(C, 211, 6, 3, 0.16, 1010, 22), p(C, 211, 0, -2, 1, 1010, 22, { 128: 0.4, 129: 0.08 }) ];
  const mini = gs => [p(gs, 211, 0, 6, 0.5, CH.guide, 22), p(gs, 211, -3, 8, 0.08, 1010, 23), p(gs, 211, 3, 8, 0.08, 1010, 23), p(gs, 211, 0, 6, 0.5, CH.stripe, 23, { 128: 1, 129: 0.08 })];
  const U2 = [GR.guide, GR.ufo], ufo = [
    p(U2, 1764, 0, 6, 2.4, CH.glass, 18, { }), ...mini(U2),                                 // the dome with him in it
    p(U2, 211, 0, -5, 1, CH.bar, 21, { 128: 1.5, 129: 0.35 }), p(U2, 211, 0, -9, 1, CH.rim, 22, { 128: 1.2, 129: 0.08 }) ];
  const S2 = [GR.guide, GR.ship], ship = [
    ...mini(S2), p([...S2, GR.shipC], 211, -2, -5, 1, CH.guide, 21, { 128: 1.3, 129: 0.35 }),   // the hull
    p(S2, 693, 21, -5, 0.35, CH.guide, 21), p(S2, 211, -2, -9, 1, CH.stripe, 22, { 128: 1.3, 129: 0.08 }), p(S2, 211, -20, -4, 0.3, CH.rim, 20) ];
  return { objs: cube.concat(ufo, ship), hide: [alpha(2, GR.ufo, 0, 0), alpha(2, GR.ship, 0, 0)] };
}
// his moves on a route (a stretch of player time t0..t1; the figure shows the route LEAD s ahead): the cube spins through
// each air time (to the next quarter turn, ~420 deg a second as GD's), the ship's hull tilts with the climb
function poseMoves(rt, path, t0, t1, wrap) {
  const out = [], i0 = Math.max(0, Math.round((t0 + LEAD) * TPS)), i1 = Math.min(path.length - 1, Math.round((t1 + LEAD) * TPS));
  for (let i = i0; i < i1; i++) {
    if (path[i].mode !== "cube" || path[i].grounded || (i > 0 && !path[i - 1].grounded && path[i - 1].mode === "cube")) continue;
    let e = i; while (e < i1 && !path[e].grounded && path[e].mode === "cube") e++;
    const air = (e - i) / TPS; if (air < 0.05) continue;
    const deg = 90 * Math.max(1, Math.round(air * 420 / 90));
    out.push(wrap(rotate(rt.xAt(i / TPS - LEAD), GR.cube, deg, air, GR.cubeC)));
  }
  let ang = 0;
  for (let i = i0; i < i1; i += 12) {
    const a = path[i], b = path[Math.min(path.length - 1, i + 12)];
    let want = a.mode === "ship" ? -Math.max(-40, Math.min(40, Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI)) : 0;
    want = Math.round(want / 3) * 3;
    if (want !== ang) { out.push(wrap(rotate(rt.xAt(i / TPS - LEAD), GR.ship, want - ang, 0.05, GR.shipC))); ang = want; }
  }
  if (ang) out.push(wrap(rotate(rt.xAt(i1 / TPS - LEAD), GR.ship, -ang, 0.05, GR.shipC)));
  return out;
}
function portals(S) {
  const out = [];
  for (const s of S) if (s.kind !== "maze") {
    out.push(o(s.mode === "ufo" ? 111 : 13, 30 * s.c0 + 15, 45));
    for (let y = 45; y <= 315; y += 90) out.push(o(12, 30 * s.cEnd + 15, y));   // the way out: cube, at any height in the band
  }
  return out;
}

// ---- the opening (Evgeni 2026-12-14, his whiteboard sketch): "we are in a long cell, and our roommate calls us to escape. our
// gate opens and he uses the red pad to escape. no random in this first few jumps. we jump over other cells, where prisoners
// are there ... a guard starts chasing us slowly showing stop. all the characters in the level are also gamemodes like us
// (cubes in the cells and guards). the cell which is ours could be a bit longer". Our cell runs along the ground under the
// cell block's floor (row FLOOR); a gate in its roof slides open as he gets to the red pad; past its wall the floor holds the
// barred roofs of the cells below (live bars: a jump over each), cells hang from the roof above; the guard stands on our
// cell's roof and runs after us a little slower than we go. Fixed: one route, no roll.
const FLOOR = 5, OWN = 34, ROOFS = 3, ROOF_W = 3, ROOF_GAP = 5;
const GO = { gate: 3200, guard: 3201, gsign: 3202, inmate: 3210 };
function inmate(x, y, g, gaze) {       // a prisoner cube in his cell: grey-purple jumpsuit, stripes, eyes looking at us
  const p = (id, dx, dy, sc, ch, z, extra) => inG(o(id, x + dx, y + dy, Object.assign({ 21: ch, 24: -1, 25: z, 32: sc }, extra || {})), g);
  return [p(211, 0, 0, 1, CH.inmate, 4), p(211, 0, 0, 1, CH.stripe, 3, { 128: 1.08, 129: 1.08 }), p(211, 0, 7, 1, CH.stripe, 5, { 128: 1, 129: 0.1 }),
    p(211, 0, -7, 1, CH.stripe, 5, { 128: 1, 129: 0.1 }), p(211, -6 + gaze, 3, 0.16, 1010, 6), p(211, 6 + gaze, 3, 0.16, 1010, 6)];
}
function guardFig(x, y) {              // the guard: a cube in a navy uniform with a cap and a badge, "STOP!" over him
  const p = (id, dx, dy, sc, ch, z, extra, g) => inG(o(id, x + dx, y + dy, Object.assign({ 21: ch, 24: 9, 25: z, 32: sc }, extra || {})), g || GO.guard);
  return [p(211, 0, 0, 1, CH.guard, 20), p(211, 0, 0, 1, CH.stripe, 19, { 128: 1.08, 129: 1.08 }),
    p(211, 0, 17, 1, CH.stripe, 21, { 128: 1.15, 129: 0.25 }), p(211, -4, 13, 1, CH.stripe, 21, { 128: 1.4, 129: 0.1 }),   // the cap and its peak
    p(211, -6, 4, 0.16, 1010, 22), p(211, 4, 4, 0.16, 1010, 22), p(211, -1, -3, 1, 1010, 22, { 128: 0.35, 129: 0.06 }), p(211, 7, -6, 0.16, CH.badge, 22),
    p(914, 0, 52, 0.5, CH.badge, 30, { 31: txt("STOP!") }, GO.gsign)];
}
function opening() {
  const P = OWN - 4, padX = 30 * P + 15, wallC = P + 3, solids = [], deco = [], trig = [];
  const blk = (c, r) => solids.push(chan(o(1, 30 * c + 15, 30 * r + 15), CH.plat));
  for (let c = -2; c <= wallC; c++) if (c < P - 1 || c > P + 2) blk(c, FLOOR - 1);   // our cell's roof, the gate's hole over the pad
  for (let r = 0; r < FLOOR - 1; r++) blk(wallC, r);                                  // its far wall
  solids.push(o(1332, padX, 2));
  const roofs = []; let c = wallC + 1 + ROOF_GAP + 1;
  for (let i = 0; i < ROOFS; i++) { roofs.push(c); c += ROOF_W + ROOF_GAP; }
  const cEnd = c + 2;
  for (let cc = wallC + 1; cc <= cEnd; cc++) {
    const isRoof = roofs.some(r => cc >= r && cc < r + ROOF_W);
    if (!isRoof) { blk(cc, FLOOR - 1); continue; }
    solids.push(chan(o(1, 30 * cc + 15, 30 * (FLOOR - 1) + 15, { 24: 9, 25: 1 }), CH.bar));
    solids.push(chan(o(39, 30 * cc + 15, 30 * FLOOR + 4), CH.live));                     // the live bars on top
  }
  // the presses: one jump over each roof, from 24 units before it (as the mazes)
  const xs = roofs.map(r => 30 * r - 24), ev = tapsAt(xs.map(x => Math.round(x / U * TPS)));
  // looks: our cell (a dark inside, bars on the wall behind, a bunk), the gate, the cells below and above with their prisoners
  deco.push(o(211, 15 * (wallC - 2) , 60, { 21: CH.glass, 24: -3, 25: -8, 128: wallC + 2, 129: 4 }));
  for (let cc = 1; cc < wallC; cc += 3) deco.push(o(211, 30 * cc + 15, 60, { 21: CH.bar, 24: -3, 25: -7, 128: 0.12, 129: 4 }));
  deco.push(o(211, 30 * 6, 22, { 21: CH.wall, 24: -1, 25: 2, 128: 3, 129: 0.5 }), o(211, 30 * 12, 22, { 21: CH.wall, 24: -1, 25: 2, 128: 3, 129: 0.5 }));   // bunks
  for (let k = 0; k < 4; k++) deco.push(inG(o(211, 30 * (P - 1) + 15 + 30 * k, 30 * (FLOOR - 1) + 15, { 21: CH.bar, 24: 9, 25: 3, 128: 0.15, 129: 1 }), GO.gate),
    inG(o(211, 30 * (P - 1) + 30 * k, 30 * (FLOOR - 1) + 15, { 21: CH.bar, 24: 9, 25: 3, 128: 0.15, 129: 1, 6: 90 }), GO.gate));
  const gateX = padX - LEAD * U - 2.4 * U;   // the gate slides open as he walks to the pad ("our gate opens")
  trig.push(move(gateX, GO.gate, -4 * 30, 0, 0.8, 2));
  // the cells below: walls down to the ground under each roof, a prisoner inside; the cells hanging above, between the roofs
  let n = 0; const hop = [];
  roofs.forEach((r, i) => {
    const x0 = 30 * r - 15, x1 = 30 * (r + ROOF_W + (i === ROOFS - 1 ? 3 : 1)) + 15;
    deco.push(o(211, (x0 + x1) / 2, 60, { 21: CH.glass, 24: -3, 25: -8, 128: (x1 - x0) / 30, 129: 4 }));
    for (const xw of [x0, x1]) deco.push(o(211, xw, 60, { 21: CH.wall, 24: -1, 25: 1, 128: 0.4, 129: 4 }));
    for (let k = 0; k < (i === ROOFS - 1 ? 2 : 1); k++) { const g = GO.inmate + n++; deco.push(...inmate(x0 + 45 + 75 * k, 15, g, -3)); hop.push([30 * r - 60 + 75 * k, g]); }
  });
  const ups = [P + 2, roofs[0] + 5, roofs[1] + 5, roofs[2] + 6];
  ups.forEach((uc, i) => {
    const x0 = 30 * uc, x1 = x0 + 30 * (i ? 4 : 5), yb = 30 * 9, yt = 30 * 13;
    deco.push(o(211, (x0 + x1) / 2, (yb + yt) / 2, { 21: CH.glass, 24: -3, 25: -8, 128: (x1 - x0) / 30, 129: (yt - yb) / 30 }));
    for (const xw of [x0, x1]) deco.push(o(211, xw, (yb + yt) / 2, { 21: CH.wall, 24: -1, 25: 1, 128: 0.4, 129: (yt - yb) / 30 }));
    deco.push(o(211, (x0 + x1) / 2, yt, { 21: CH.wall, 24: -1, 25: 1, 128: (x1 - x0) / 30 + 0.4, 129: 0.4 }));
    deco.push(o(211, (x0 + x1) / 2, yb, { 21: CH.live, 24: -1, 25: 2, 128: (x1 - x0) / 30, 129: 0.15 }));     // the barred floor
    for (let xb = x0 + 15; xb < x1; xb += 15) deco.push(o(211, xb, yb - 15 + 30, { 21: CH.bar, 24: -1, 25: 2, 128: 0.1, 129: 2 }));
    const g = GO.inmate + n++; deco.push(...inmate((x0 + x1) / 2, yb + 15, g, -3)); hop.push([x0 - 60, g]);
  });
  // they cheer as we go by: each hops once, staggered (small figures only: no level-wide pulsing)
  for (const [x, g] of hop) trig.push(move(x, g, 0, 24, 0.18, 2), move(x + 0.18 * U, g, 0, -24, 0.18, 1));
  // the guard: on our cell's roof, he shouts as the gate opens and runs after us once we are out, a little slower (3%)
  const landX = padX + 153, gx0 = landX - 210, gy = 30 * FLOOR + 15, endX = 30 * (cEnd + 14), runS = (endX - gx0) / (0.97 * U);
  deco.push(...guardFig(gx0, gy));
  trig.push(alpha(1, GO.gsign, 0, 0), alpha(gateX, GO.gsign, 1, 0.2));
  trig.push(move(landX, GO.guard, 0.97 * U * runS, 0, runS, 0), move(landX, GO.gsign, 0.97 * U * runS, 0, runS, 0));
  for (const r of roofs) {   // he hops the live bars too (deco: his own small arc)
    const dt = (30 * r - 40 - gx0) / (0.97 * U), x = landX + U * dt;
    trig.push(move(x, GO.guard, 0, 50, 0.2, 2), move(x + 0.2 * U, GO.guard, 0, -50, 0.2, 1));
  }
  trig.push(alpha(landX + U * runS - 60, GO.guard, 0, 0.6), alpha(landX + U * runS - 60, GO.gsign, 0, 0.6));
  return { solids, deco, trig, ev, padX, landX, roofs, cEnd, cMaze: cEnd + 1, endX: 30 * (cEnd + 1) };
}

// ---- the plan: the four sections laid out, each flying one's variants planned on the base route (variant 0 elsewhere)
function plan() {
  const S = [], OP = opening(); let c = OP.cMaze;
  const s1 = maze(c, FLOOR); S.push(s1); c = Math.ceil(s1.x1 / 30) + 12;   // a fall from the top lane lands ~6 columns on
  const s2 = flight("windows", c, 10, NFLY, SEED * 31 + 1); S.push(s2); c = s2.cEnd + 10;
  const s3 = flight("clouds", c, 9, NFLY, SEED * 31 + 2); S.push(s3); c = s3.cEnd + 10;
  const s4 = maze(c); S.push(s4);
  const END = Math.ceil(s4.x1 / 30) + 26, FAR = o(1, 30 * (END + 20), 1500);
  const solidsOf = picks => [FAR].concat(OP.solids, ...S.map((s, k) => s.kind === "maze" ? s.ramp.concat(...s.P.map(platBlocks))
    : flightSolids(s, s.cols.map((_, j) => s.vs[picks[k]].seq[j])))).concat(portals(S), [zoom(1, ZOOM), camOff(1, ZC.comp(ZOOM))]);   // the zoom sets the band (H / zoom)
  for (const [k, s] of S.entries()) if (s.kind !== "maze") {
    const picks = S.map(() => 0), before = OP.ev.concat(...S.slice(0, k).map(q => q.vs[0].ev));
    const p0 = GD.run(GD.makeWorld(solidsOf(picks), {}), before).path, t0 = tickOfX(p0, 30 * s.c0 - 20);
    s.vs.forEach((v, j) => { picks[k] = j;
      v.ev = flyPlan(GD.makeWorld(solidsOf(picks), {}), p0[t0], s, v.seq);
      if (!v.ev) throw new Error(`no plan for ${s.kind} variant ${j + 1} (${v.seq.join("")})`); });
  }
  return { S, END, solidsOf, OP };
}

function make(fixed) {
  const B = quiet(() => build({ name: NAME, desc: "Follow him. Only where he goes is safe.", objects: [["block", 600, 20]] }, "prisonlab", {}));
  const L = B.level; L.objects = [];
  const PL = plan(), { S, END, OP } = PL, objs = [];
  objs.push(colour(3, CH.guide, [255, 130, 30]), colour(3, CH.stripe, [30, 20, 15]), colour(3, CH.bar, [80, 85, 98]), colour(3, CH.wall, [36, 38, 48]),
    colour(3, CH.skin, [235, 185, 145]), colour(3, CH.rim, [170, 255, 190]), colour(3, CH.plat, [70, 74, 88]), colour(3, CH.cloud, [205, 212, 230]),
    colour(3, CH.glass, [20, 24, 34]), colour(3, CH.inmate, [150, 120, 185]), colour(3, CH.guard, [40, 70, 150]), colour(3, CH.badge, [255, 210, 60]), colour(3, CH.live, [255, 70, 60]), colour(3, 1000, [22, 24, 32]), colour(3, 1001, [48, 50, 60]), zoom(1, ZOOM), camOff(1, ZC.comp(ZOOM)));
  objs.push(...portals(S), ...OP.solids, ...OP.deco, ...OP.trig);
  // the full route of each section's variants (variant 0 elsewhere) on the bare solids: the landings and his height
  const runOf = (k, j) => { const picks = S.map((_, q) => q === k ? j : 0), ev = OP.ev.concat(...S.map((s, q) => s.vs[picks[q]].ev));
    return GD.run(GD.makeWorld(PL.solidsOf(picks), {}), ev).path; };
  S.forEach((s, k) => { s.runs = s.vs.map((_, j) => runOf(k, j)); });
  S.forEach((s, k) => {
    const g = GR.s[k], NV = s.vs.length, room = (q, v) => inG(q, g.room + v);
    const x0 = 30 * (s.kind === "maze" ? s.x0c : s.c0);
    s.secStart = x0 - 30;
    // the roll: all variants off at x 1, a 1912 chain turns ONE on (every attempt), before his first light of the section
    // (the last maze: before the marks come into view)
    s.rollX = Math.max(ROLL_X + 40 * k, x0 - (k === 3 ? 2.2 : LEAD + 0.5) * U - 40);
    for (let v = 0; v < NV; v++) objs.push(toggle(1, g.room + v, false));
    if (fixed) objs.push(toggle(s.rollX, g.room + fixed[k], true));
    else {
      for (let j = 0; j < NV - 1; j++) { const q = trig(1912, s.rollX + j, { 51: g.pick + j, 71: j + 1 < NV - 1 ? g.link + j + 1 : g.pick + NV - 1, 10: +(100 / (NV - j)).toFixed(3) }, 940 + 20 * k);
        if (j > 0) { q.props["62"] = "1"; inG(q, g.link + j); } objs.push(q); }
      for (let v = 0; v < NV; v++) objs.push(inG(toggle(s.rollX + 6, g.room + v, true, { 62: 1 }), g.pick + v));
    }
    if (s.kind === "maze") {
      objs.push(...s.ramp.map(q => chan(q, CH.plat)));
      const exits = s.runs.map(p => { const e = p.find(q => q.grounded && q.y < 16 && q.x > x0 + 30); return e ? e.x : Infinity; });
      s.F1 = Math.floor((Math.min(...exits) - 45) / 30); s.secEnd = Math.max(...exits) + 60;
      for (let cc = s.x0c; cc <= s.F1; cc++) objs.push(o(8, 30 * cc + 15, 15));
      s.P.forEach((p, i) => {
        for (const b of platBlocks(p)) objs.push(chan(b, CH.plat));
        for (const q of platSpikes(p)) objs.push(inG(q, g.spk + i));
        objs.push(inG(o(211, 30 * p.c0 + 15 * p.w, 30 * p.row - 2, { 21: CH.rim, 24: 9, 25: 5, 128: p.w, 129: 0.14 }), g.rim + i), alpha(2, g.rim + i, 0, 0));
      });
      s.vs.forEach((v, j) => {
        const p = s.runs[j];
        v.land = v.ps.map(q => { const st = p.find(t => t.grounded && Math.abs(t.y - (30 * q.row + 15)) < 1 && t.x >= 30 * q.c0 - 15 && t.x < 30 * (q.c0 + W)); return st ? st.x : NaN; });
        v.ps.forEach((q, h) => { const i = s.P.indexOf(q);
          // section 1: as he lands; the last maze (he is gone): marked from the roll on
          const xs = k === 0 ? v.land[h] - LEAD * U : s.rollX + 12 + h;
          objs.push(room(alpha(xs, g.rim + i, 1, FLASH), j), room(alpha(xs + (FLASH + 0.12) * U, g.rim + i, k === 0 ? 0.55 : 0.8, 0.5), j),
            room(alpha(xs, g.spk + i, 0.08, FADE), j), room(toggle(xs + (FADE + 0.05) * U, g.spk + i, false), j)); });
      });
    } else {
      s.secEnd = 30 * (s.cEnd + 8);
      for (const b of flightSolids(s, s.cols.map(() => -1))) {
        const q = chan(o(1, b.x, b.y), s.kind === "windows" ? CH.plat : CH.cloud);
        if (b.cell >= 0) inG(q, g.cell + b.wall * CELLS + b.cell);
        objs.push(q);
      }
      s.cols.forEach((c, j) => { for (let kk = 0; kk < CELLS; kk++) {
        const cx = 30 * c + 15 * CW, cy = cellMid(kk), gc = g.cell + j * CELLS + kk, gov = g.ovl + j * CELLS + kk;
        if (s.kind === "windows") {   // a barred cell window: dark glass and 3 bars in the wall
          objs.push(inG(o(211, cx, cy, { 21: CH.glass, 24: 9, 25: 2, 128: CW * 0.8, 129: CELL_H * 0.8 }), gc));
          for (const dx of [-15, 0, 15]) objs.push(inG(o(211, cx + dx, cy, { 21: CH.bar, 24: 9, 25: 3, 128: 0.12, 129: CELL_H * 0.8 }), gc));
        } else {                      // a cloud: round puffs over the cell
          for (const [dx, dy, sc] of [[-26, 30, 5], [0, 40, 6], [26, 30, 5], [-34, 0, 5.5], [34, 0, 5.5], [-26, -32, 5], [0, -40, 6], [26, -32, 5], [0, 0, 8]])
            objs.push(inG(o(1764, cx + dx, cy + dy, { 21: CH.cloud, 24: 9, 25: 2, 32: sc }), gc));
        }
        objs.push(inG(o(211, cx, cy, { 21: CH.rim, 24: 9, 25: 6, 128: CW * 1.05, 129: CELL_H * 1.05 }), gov), alpha(2, gov, 0, 0));
      } });
      s.vs.forEach((v, j) => s.cols.forEach((c, jj) => { const kk = v.seq[jj], xs = 30 * c - LEAD * U - 20;
        const gc = g.cell + jj * CELLS + kk, gov = g.ovl + jj * CELLS + kk;
        objs.push(room(alpha(xs, gov, 0.9, FLASH), j), room(alpha(xs + (FLASH + 0.12) * U, gov, 0.45, 0.5), j),
          room(alpha(xs, gc, 0.12, FADE), j), room(toggle(xs + (FADE + 0.05) * U, gc, false), j)); }));
    }
  });
  // the cell block behind: bars and a beam all along
  for (let c = 0; c <= END; c += 2) objs.push(o(211, 30 * c + 15, 180, { 21: CH.bar, 24: -3, 25: -10, 128: 0.12, 129: 12 }));
  for (let c = 0; c <= END; c += 6) objs.push(o(211, 30 * c + 15, 345, { 21: CH.wall, 24: -3, 25: -9, 128: 6, 129: 0.6 }));
  // his height = the route's height LEAD s ahead. Between the sections every route is the same: the base route's moves, in no
  // room; inside sections 1-3 each variant's own moves, in its room. The last maze: he is gone.
  const baseRun = S[0].runs[0], bRt = G.route(baseRun), tOfX = x => tickOfX(baseRun, x) / TPS;
  const mv = (filter, roomG) => ({ move: (x, g2, dx, dy, s2, e) => { if (!filter(x)) return null; const q = move(x, g2, dx, dy, s2, e); return roomG != null ? inG(q, roomG) : q; } });
  const yA = rt => t => rt.at(t + LEAD).y - bRt.at(0.05 + LEAD).y;
  const tGone = tOfX(S[3].secStart) - LEAD, cuts = [0.05];
  S.slice(0, 3).forEach(s => cuts.push(tOfX(s.secStart) - LEAD, tOfX(s.secEnd) - LEAD));
  cuts.push(tGone);
  for (let i = 0; i + 1 < cuts.length; i += 2)
    objs.push(...G.moves(mv(() => true, null), bRt.xAt, GR.guide, cuts[i], cuts[i + 1], yA(bRt), { tol: 1.5, dt: 1 / 60 }).filter(q => q));
  S.slice(0, 3).forEach((s, k) => s.vs.forEach((v, j) => { const rt = G.route(s.runs[j]);
    objs.push(...G.moves(mv(x => x > s.rollX + 8, GR.s[k].room + j), rt.xAt, GR.guide, cuts[1 + 2 * k], cuts[2 + 2 * k], yA(rt), { tol: 1.5, dt: 1 / 60 }).filter(q => q)); }));
  // his spins and tilts, the same split: base stretches in no room, sections 1-3 per variant in its room
  for (let i = 0; i + 1 < cuts.length; i += 2) objs.push(...poseMoves(bRt, baseRun, cuts[i], cuts[i + 1], q => q));
  S.slice(0, 3).forEach((s, k) => s.vs.forEach((v, j) => objs.push(...poseMoves(G.route(s.runs[j]), s.runs[j], cuts[1 + 2 * k], cuts[2 + 2 * k],
    q => q.x > s.rollX + 8 ? inG(q, GR.s[k].room + j) : null).filter(q => q))));
  // he swaps mode at the portals, as the player will LEAD s later
  for (const s of S) if (s.kind !== "maze") {
    const xin = 30 * s.c0 + 15 - LEAD * U, xout = 30 * s.cEnd + 15 - LEAD * U, fly = s.mode === "ufo" ? GR.ufo : GR.ship;
    objs.push(alpha(xin, GR.cube, 0, 0), alpha(xin, fly, 1, 0), alpha(xout, fly, 0, 0), alpha(xout, GR.cube, 1, 0));
  }
  const gx = 15 + LEAD * U, gy = bRt.at(0.05 + LEAD).y, fig = prisoner(gx, gy);
  objs.push(...fig.objs, ...fig.hide, lockX(6, GR.guide, (30 * END) / U));
  objs.push(inG(o(914, gx, gy + 60, { 31: txt("FOLLOW ME!"), 32: 0.55, 24: 9, 25: 30 }), GR.sign), lockX(6, GR.sign, (OP.padX - LEAD * U - 30) / U), alpha(OP.padX - LEAD * U, GR.sign, 0, 0.4));
  objs.push(alpha(bRt.xAt(tGone) - 20, GR.guide, 0, 0.6));
  objs.push(o(914, 30 * (END - 12), 120, { 31: txt("OUT OF THE CELL BLOCK"), 32: 0.6, 24: 9 }), o(1, 30 * END + 15, 900, { 24: -3 }));
  L.objects = objs;
  return { B, L, S, END, OP };
}

// a world whose rolls are fixed to picks (the chains replaced by their toggles)
function worldFor(M, picks) { const objs = M.L.objects.filter(q => q.id !== 1912 && !(q.id === 1049 && q.props[62] === "1"));
  M.S.forEach((s, k) => objs.push(toggle(s.rollX, GR.s[k].room + picks[k], true))); return GD.makeWorld(objs, M.L.header); }

const M = make(FIXED);
let ok = true; const say = (good, line) => { console.log((good ? "  ok  " : "  !!  ") + line); if (!good) ok = false; };
const NAMES = ["maze", "windows", "clouds", "last maze"];
M.S.forEach((s, k) => {
  const evOf = sec => M.OP.ev.concat(...M.S.map((q, kk) => kk === k ? sec : q.vs[0].ev));
  const lo = tickOfX(M.S[0].runs[0], s.secStart), hi = tickOfX(M.S[0].runs[0], s.secEnd);
  const passes = (Wv, ev) => { const p = GD.run(Wv, ev).path, e = p[p.length - 1]; return !e.dead || e.x > s.secEnd; };
  const outs = new Set(); let lucky = 0, worst = Infinity, tightest = Infinity; const bad = [];
  s.vs.forEach((v, j) => {
    const Wv = worldFor(M, M.S.map((_, kk) => kk === k ? j : 0)), r = GD.run(Wv, evOf(v.ev)), e = r.path[r.path.length - 1];
    if (!r.done) bad.push(`${j + 1} dies at x ${Math.round(e.x)} y ${Math.round(e.y)} (${e.why})`);
    const st = r.path[tickOfX(r.path, s.secEnd)] || e; outs.add([Math.round(st.y), st.mode, st.grounded, Math.round(st.vy * 10)].join(":"));
    const others = s.vs.map((q, jj) => jj !== j && passes(Wv, evOf(q.ev)) ? jj + 1 : null).filter(x => x);
    if (others.length) bad.push(`${j + 1}: other paths' inputs clear it (${others.join(",")})`);
    if (passes(Wv, evOf([])) || passes(Wv, evOf([{ tick: lo, type: "press" }, { tick: hi, type: "release" }]))) bad.push(`${j + 1}: no press or holding clears`);
    const R = rng(1000 * k + j);
    for (let n = 0; n < 40; n++) { const ev = []; let t = lo + Math.floor(R() * 40);
      while (t < hi) { const d = s.kind === "maze" ? 3 : 4 + Math.floor(R() * 50); ev.push({ tick: t, type: "press" }, { tick: t + d, type: "release" }); t += d + 20 + Math.floor(R() * (s.kind === "maze" ? 400 : 120)); }
      if (passes(Wv, evOf(ev))) lucky++; }
    // how far presses may move and still clear (maze: SLACK each way, checked; flying: the smallest, reported)
    const sv = v.ev; let tight = 0;
    for (let i = 0; i < sv.length; i++) if (sv[i].type === "press") {
      if (s.kind === "maze") { for (const d of [-SLACK, SLACK]) { const ev = sv.map((q, m) => m === i || m === i + 1 ? { tick: q.tick + d, type: q.type } : q); if (!GD.run(Wv, evOf(ev)).done) tight++; } }
      else { let d; for (d = 1; d <= 8; d++) { const a = sv.map((q, m) => m === i || m === i + 1 ? { tick: q.tick + d, type: q.type } : q), b = sv.map((q, m) => m === i || m === i + 1 ? { tick: q.tick - d, type: q.type } : q);   // the press and its release, moved together
        if (!GD.run(Wv, evOf(a)).done || !GD.run(Wv, evOf(b)).done) break; } tightest = Math.min(tightest, d - 1); if (process.env.PRISON_DBG && d - 1 < 3) console.log("  slack", NAMES[k], j + 1, "press", i, "tick", sv[i].tick, d - 1); }
    }
    if (tight) bad.push(`${j + 1}: ${tight} press moves of ${SLACK} ticks die`);
    if (k === 0) { const tAt = x => tickOfX(r.path, x) / TPS; worst = Math.min(worst, ...v.land.map(x => tAt(x) - tAt(x - LEAD * U))); }
  });
  const nv = s.vs.length, nPress = s.vs.map(v => v.ev.filter(q => q.type === "press").length);
  say(!bad.length, `${NAMES[k]}: ${nv} paths, ${Math.min(...nPress)}-${Math.max(...nPress)} presses; each clears with its own inputs and dies with the others'` + (bad.length ? "\n        " + bad.slice(0, 8).join("\n        ") : ""));
  say(lucky <= Math.ceil(nv * 40 * 0.04), `${NAMES[k]}: random input clears ${lucky} of ${nv * 40}`);
  say(outs.size === 1, `${NAMES[k]}: every path leaves the section the same way (${[...outs].join(" | ")})`);
  if (s.kind !== "maze") say(tightest >= 2, `${NAMES[k]}: every press may move ${Math.round(tightest / TPS * 1000)} ms either way (the tightest)`);
  if (k === 0) say(worst >= MIN_LEAD, `${NAMES[k]}: each platform lights ${worst.toFixed(2)} s or more before you land on it`);
});
{ // the opening: fixed, one route; no press dies on the first live bars, each jump may move SLACK ticks
  const W0 = worldFor(M, M.S.map(() => 0)), rest = [].concat(...M.S.map(q => q.vs[0].ev)), end = M.OP.endX;
  const reach = ev => { const p = GD.run(W0, ev.concat(rest)).path, e = p[p.length - 1]; return !e.dead || e.x > end; };
  let tight = 0; const ev = M.OP.ev;
  for (let i = 0; i < ev.length; i += 2) for (const d of [-SLACK, SLACK]) if (!reach(ev.map((q, m) => m === i || m === i + 1 ? { tick: q.tick + d, type: q.type } : q))) tight++;
  const r0 = GD.run(W0, ev.concat(rest)).path, out = r0.find(q => q.x > M.OP.padX + 20 && q.y > 30 * FLOOR);
  say(reach(ev) && !reach([]) && !tight, `opening: our cell, the red pad, ${M.OP.roofs.length} live roofs: clears, no press dies, ${tight} of ${ev.length} press moves of ${SLACK} ticks die`);
  say(!!out, `opening: the red pad takes us up through the gate (peak ${Math.round(Math.max(...r0.slice(0, tickOfX(r0, M.OP.landX)).map(q => q.y)))})`);
}
if (!FIXED) { const seen = M.S.map(() => new Set()), trigs = M.L.objects.filter(q => q.props[36] === "1");   // the triggers alone: a run to the end with no press
  for (let sd = 0; sd < 200; sd++) { const w = GD.makeWorld(trigs, M.L.header); w.rseed = sd;
  const p = GD.run(w, []).path;
  M.S.forEach((s, k) => { const st = p.find(q => q.x > s.rollX + 60) || p[p.length - 1];
    for (let v = 0; v < s.vs.length; v++) if (st.off && st.off[GR.s[k].room + v] === false) seen[k].add(v); }); }
  M.S.forEach((s, k) => say(seen[k].size === s.vs.length, `${NAMES[k]}: the roll picks ${seen[k].size} of ${s.vs.length} paths over 200 seeds`)); }
console.log(`sections at columns ${M.S.map(s => Math.round(s.secStart / 30) + "-" + Math.round(s.secEnd / 30)).join(", ")}; end ${M.END}; ${M.L.objects.length} objects`);
console.log(ok ? "prison lab as planned" : "!! prison lab NOT as planned");
if (process.argv.includes("--check")) process.exit(ok ? 0 : 1);
fs.mkdirSync(path.dirname(OUT), { recursive: true });
const out = FIXED ? OUT.replace(/\.gdlvl$/, `_f${FIXED.join("-")}.gdlvl`) : OUT;
writeGdlvl(out, M.B.rec, M.L);
const picks = FIXED || M.S.map(() => 0);
fs.writeFileSync(out.replace(/\.gdlvl$/, ".planned.json"), JSON.stringify({ events: M.OP.ev.concat(...M.S.map((s, k) => s.vs[picks[k]].ev)) }));
console.log("wrote", path.relative(process.cwd(), out), "+ .planned.json");
