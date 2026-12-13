// node tools/ringlab.js [--check] [--side 12] [--spikes]   -> levels/lab/gdlm_ring_lab.gdlvl (+ .probe.json)
// GDLM ring lab: can the cube ride ONE FULL LOOP round a structure (Evgeni 2026-12-13, RainbowRoad's ending: "the rainbow
// moves to the path, and we jump onto it, moving in a circle around it. we need to finish a full circle for the end").
// A square ring of blocks; the cube climbs onto its top and four rotate-gameplay triggers (2900, lib/physics.js "rotated
// gameplay", gdsolver's model, checked in GD on Dash's turns only) turn travel and gravity a quarter at each corner:
//   top: travel right, gravity down -> right face: travel down, gravity left -> bottom: travel left, gravity up
//   -> left face: travel up, gravity right -> top again: travel right, gravity down; then it runs off the ring to the right.
// Each turn after the first sits in its own channel (170), switched to by the one before (171 / 173), so GD's trigger queue
// fires it along the new axis (PHYSICS.md "Rotated gameplay": the per-channel buckets). --spikes: a spike on the middle of each
// face (one tap each). --check: the sim only (where it ends, whether it loops), no file.
// Questions for the game (LABS.md): does each corner turn put the cube on the next face where the sim does; does the loop close
// and the run leave the ring on the right; are the spikes jumped in the turned frames.
"use strict";
const fs = require("fs"), path = require("path");
const { GD, writeGdlvl } = require("./io.js");
const a = process.argv.slice(2), arg = (k, d) => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : d; };
const N = +arg("--side", 12), SPIKES = a.includes("--spikes"), CHECK = a.includes("--check");
const B = 30, R0 = 6;                     // the ring's bottom row (the cube rides under it upside down, well over the ground)
const X0 = 40;                            // the ring's left column
const top = R0 + N - 1;                   // the ring's top row of blocks
const o = (id, c, r, p = {}, ex = {}) => ({ id, x: c * B + 15 + (ex.dx || 0), y: r * B + 15 + (ex.dy || 0), rot: ex.rot || 0, flipX: !!ex.flipX, flipY: !!ex.flipY, props: p });
const objs = [];
// the ring: a square outline N x N blocks
for (let k = 0; k < N; k++) { objs.push(o(1, X0 + k, R0), o(1, X0 + k, top)); if (k > 0 && k < N - 1) objs.push(o(1, X0, R0 + k), o(1, X0 + N - 1, R0 + k)); }
// the way up: a 45-degree ramp from the ground to the ring's top, then flat onto it
// (one row over the ring's top and two columns short of it: the column beside the ring is where the player climbs the left
// face, so nothing of the way up may stand there; the cube drops one row onto the ring)
const hi = top + 1, rampEnd = X0 - 6, rampStart = rampEnd - hi;   // one row a column
for (let k = 0; k <= hi; k++) { const c = rampStart + k; objs.push(o(1338, c, k)); for (let r = 0; r < k; r++) objs.push(o(1, c, r)); }
for (let c = rampEnd + 1; c < X0 - 2; c++) objs.push(o(1, c, hi));
// the turns (key 166 gravity direction, 167 travel direction: 1 up, 2 down, 3 left, 4 right; 170 its channel, 171 = switch,
// 173 the channel switched to). Each sits just past its corner on the axis the player travels then.
const xr = (X0 + N) * B + 12, xl = X0 * B - 12, yb = R0 * B - 12, yt = (top + 1) * B + 12;
// rot / flipX of a switching 2900 sets the axis its NEW channel is walked along (GD's getObjectDirection, lib/physics.js
// rotQDir): rot 90 = y descending, flipX = x descending, rot -90 = y ascending, rot 0 = x ascending.
const turn = (x, y, travel, grav, ch, next, ex) => ({ id: 2900, x, y, rot: ex.rot || 0, flipX: !!ex.flipX, flipY: false, props: { "166": String(grav), "167": String(travel), "170": String(ch), "171": "1", "173": String(next) } });
objs.push(turn(xr, yt + 45, 2, 3, 0, 41, { rot: 90 }),        // top-right corner: down the right face, pulled left
  turn(xr + 45, yb, 3, 1, 41, 42, { flipX: true }),           // bottom-right: along under the bottom, pulled up
  turn(xl - 45, yb - 45, 1, 4, 42, 43, { rot: -90 }),         // bottom-left: up the left face, pulled right
  turn(xl, yt, 4, 2, 43, 0, {}));                             // top-left: along the top again, pulled down -- back on channel 0
if (SPIKES) { const m = Math.floor(N / 2);
  objs.push(o(8, X0 + m, top + 1),                                       // on the top
    o(8, X0 + N, R0 + m, {}, { rot: 90 }),                               // on the right face, pointing right
    o(8, X0 + m, R0 - 1, {}, { flipY: true }),                           // under the bottom
    o(8, X0 - 1, R0 + m, {}, { rot: -90 })); }                           // on the left face
// off the ring: the ground to the right, and an end wall far on
const L = { header: GD.DEFAULT_HEADER, objects: objs };
const w = GD.makeWorld(objs, L.header), r = GD.run(w, []);
const P = r.path, xy = s => GD.worldXY ? GD.worldXY(s) : [s.x, s.y];
// how far round: the headings it went through, in order
const hds = []; for (const s of P) { const h = s.hd || 0; if (!hds.length || hds[hds.length - 1] !== h) hds.push(h); }
const end = P[P.length - 1], [ex, ey] = xy(end);
console.log(`ring ${N} x ${N}: ${r.dead ? "DIES" : r.done ? "clears" : "runs"} after ${(P.length / 240).toFixed(2)} s at x ${ex.toFixed(0)}, y ${ey.toFixed(0)}${r.why ? " (" + r.why + ")" : ""}`);
console.log(`headings in order: ${hds.join(" -> ")}  (0 right, 2 down, 1 left, 3 up)`);
const lap = [0, 2, 1, 3, 0].every((h, i) => hds[i] === h);
console.log(lap ? "FULL LOOP: right -> down -> left -> up -> right" : "no full loop");
for (let t = 0; t < P.length; t += 120) { const [x, y] = xy(P[t]); console.log(`  ${(t / 240).toFixed(1)} s  x ${x.toFixed(0)}  y ${y.toFixed(0)}  hd ${P[t].hd}  grav ${P[t].grav}`); }
if (!CHECK) { const out = path.join(__dirname, "..", "levels", "lab", "gdlm_ring_lab.gdlvl"); fs.mkdirSync(path.dirname(out), { recursive: true });
  writeGdlvl(out, GD.newRecord("GDLM ring lab", "Ring lab: the cube rides one full loop round a ring (rotate-gameplay turns at each corner). Made by evgiz0r"), L); console.log("wrote " + path.relative(process.cwd(), out)); }
