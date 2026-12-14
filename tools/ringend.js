#!/usr/bin/env node
// node tools/ringend.js <specs/NN_name.json> [--side 8] [--spikes 4] [--group 9701] [--dry]   |   node tools/ringend.js --check <level.gdlvl>
// RainbowRoad's ending (Evgeni 2026-12-13): "in the end after we finish all the colors, without much delay, i want the rainbow to
// move to the path, and we "jump" onto it, moving in a circle around it. we need to finish a full circle for the end. ...
// there are some spikes that appear along the rainbow". Writes the ring into a typebuild spec (run it after typebuild, before
// playfulbuild, so the dress and the signature see it):
//   - the last floor runs on flat, a yellow pad 3 columns short of the ring throws the cube onto its top (a forced jump, no press)
//   - the ring (tools/ringlab.js ring(): N x N blocks, four rotate-gameplay turns) comes down from RISE rows up into place before
//     the player gets there (one move trigger, ease out)
//   - one spike per face, hidden at the start, fading in ~0.6 s before the player meets it; each fade sits in its face's
//     trigger channel (the turned gameplay walks only that channel: lib/physics.js "GD 2.2's trigger queue")
//   - a run-out floor to the right, where the cube lands after the full loop
// Every earlier ring entry (extra.ringEnd) is replaced. The check (no --dry): the spec's objects alone in the sim, from a
// state on the last floor 3 s before the pad, the cube with no press must take the 4 turns in order (spikes left out), and
// with --spikes a solve finds the taps. LABS.md "GDLM ring lab" is the GD question.
"use strict";
const fs = require("fs"), path = require("path");
const { ring } = require("./ringlab.js");
const a = process.argv.slice(2), arg = (k, d) => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : d; };
// --check <level.gdlvl>: the BUILT level's saved route (tools/shiproom.js routeOf) replayed: does it clear, and after the last
// floor does the cube head right -> down -> left -> up -> right (the full loop) and land on the run-out
if (a[0] === "--check") { const { readGdlvl, GD } = require("./io.js"), { routeOf } = require("./shiproom.js");
  const L = readGdlvl(a[1]), R = routeOf(L, a[1]) || { events: [], from: "no presses" }, w = GD.makeWorld(L.level.objects, L.level.header);
  const r = GD.run(w, R.events), P = r.path, hds = [];
  for (const s of P) { const h = s.hd || 0; if (!hds.length || hds[hds.length - 1] !== h) hds.push(h); }
  const lap = ("," + hds.join(",") + ",").includes(",0,2,1,3,0,"), end = P[P.length - 1], xy = GD.worldXY ? GD.worldXY(end) : { x: end.x, y: end.y };
  console.log(`${a[1]} (${R.from}): ${r.dead ? "DIES" : r.done ? "clears" : "runs out"} at ${(P.length / 240).toFixed(2)} s, x ${(xy.x ?? xy[0]).toFixed(0)}, y ${(xy.y ?? xy[1]).toFixed(0)}`);
  console.log(`headings: ${hds.join(" -> ")} (0 right, 2 down, 1 left, 3 up): ${lap ? "FULL LOOP" : "no full loop"}`);
  process.exit(lap && !r.dead ? 0 : 1); }
const file = a[0]; if (!file) { console.log(fs.readFileSync(__filename, "utf8").split("\n").slice(1, 4).join("\n")); process.exit(1); }
const N = +arg("--side", 8), NSPK = +arg("--spikes", 4), G = +arg("--group", 9701), RISE = 12, DRY = a.includes("--dry");
const spec = JSON.parse(fs.readFileSync(file, "utf8"));
const isRing = e => Array.isArray(e) && e[e.length - 1] && typeof e[e.length - 1] === "object" && e[e.length - 1].ringEnd;
spec.objects = spec.objects.filter(e => !isRing(e) && e !== "// ring ending");
// the last floor: the last column with a block, the top block there
const blocks = spec.objects.filter(e => Array.isArray(e) && (e[0] === "block" || e[0] === 1));
const E = Math.max(...blocks.map(e => e[1])), f = Math.max(...blocks.filter(e => e[1] === E && e[2] <= 8).map(e => e[2]));
const R0 = Math.max(2, f - 1), X0 = E + 12;
const RG = ring({ X0, R0, N, spikes: false, chBase: 60 });
const add = [], tag = (x = {}) => Object.assign(x, { ringEnd: true });
const B = 30, toEntry = (o, extra = {}) => { const c = Math.floor(o.x / B), r = Math.floor(o.y / B);
  const dx = +(o.x - (c * B + 15)).toFixed(2), dy = +(o.y - (r * B + 15)).toFixed(2);
  return [o.id, c, r, tag(Object.assign({}, dx ? { dx } : {}, dy ? { dy } : {}, o.rot ? { rot: o.rot } : {}, o.flipX ? { flipX: true } : {}, o.flipY ? { flipY: true } : {}, Object.keys(o.props || {}).length ? { props: o.props } : {}, extra))]; };
// the floor on to the pad, and the pad (yellow, a forced jump)
for (let c = E + 1; c <= X0 - 3; c++) add.push(["block", c, f, tag()]);
add.push([35, X0 - 3, f + 1, tag({ dy: -13 })]);
// the player comes in as a CUBE of normal size and gravity, whatever the last section was (RainbowRoad v17's last section is a
// spider: the pad teleported it and it fell under the ring, 2026-12-14): a cube, a normal-gravity and a normal-size portal on
// the flat floor, 3 rows tall over it, well before the pad (a portal of the mode the player is in changes nothing)
[[12, E + 2], [10, E + 3], [99, E + 4]].forEach(([id, c]) => add.push([id, c, f + 2, tag()]));
// the ring's blocks: placed RISE rows up, in group G, brought down by a move trigger ~2.2 s (at 1x) before the pad
for (const o of RG.objs) if (o.id !== 2900) add.push(toEntry(o, { dy: (o.y - (Math.floor(o.y / B) * B + 15)) + RISE * B, props: Object.assign({}, o.props, { 57: String(G) }) }));
for (const t of RG.turns) add.push(toEntry(t));
const moveCol = X0 - 3 - 22;
add.push([901, moveCol, 12, tag({ props: { 51: String(G), 28: "0", 29: String(-RISE * B), 10: "1.2", 30: "3", 85: "2", 36: "1" } })]);
// the spikes: top, right face, bottom, left face (the order the player meets them), each in its own group (G + 1 + k, and G
// so it comes down with the ring), hidden at the start, faded in on its face's channel ~0.6 s (6 blocks at 1x) ahead
const top = RG.top, m = Math.floor(N / 2), SP = [
  { c: X0 + m, r: top + 1, ex: {}, fade: { x: (X0 + m - 6) * B + 15, y: (top + 3) * B, ch: 0 } },
  { c: X0 + N, r: R0 + m, ex: { rot: 90 }, fade: { x: (X0 + N + 2) * B, y: (R0 + m + 6) * B + 15, ch: 61 } },
  { c: X0 + m, r: R0 - 1, ex: { flipY: true }, fade: { x: (X0 + m + 6) * B + 15, y: (R0 - 3) * B, ch: 62 } },
  { c: X0 - 1, r: R0 + m, ex: { rot: -90 }, fade: { x: (X0 - 3) * B, y: (R0 + m - 6) * B + 15, ch: 63 } }].slice(0, NSPK);
SP.forEach((s, k) => { const g = G + 1 + k;
  add.push(["spike", s.c, s.r, tag(Object.assign({}, s.ex, { dy: RISE * B, props: { 57: G + "." + g } }))]);
  add.push([1007, 0, 14 + k, tag({ props: { 51: String(g), 35: "0", 10: "0", 36: "1" } })]);
  const fc = Math.floor(s.fade.x / B), fr = Math.floor(s.fade.y / B);
  add.push([1007, fc, fr, tag({ dx: +(s.fade.x - (fc * B + 15)).toFixed(2), dy: +(s.fade.y - (fr * B + 15)).toFixed(2), props: Object.assign({ 51: String(g), 35: "1", 10: "0.35", 36: "1" }, s.fade.ch ? { 170: String(s.fade.ch) } : {}) })]); });
// the run-out: a floor to the right of the ring, where the cube lands after the loop
for (let c = X0 + N + 2; c <= X0 + N + 24; c++) add.push(["block", c, f, tag()]);
spec.objects.push("// ring ending", ...add);
console.log(`ring ending: last floor col ${E} row ${f}; pad at col ${X0 - 3}; ring ${N} x ${N} at col ${X0}, rows ${R0}-${top}; ${SP.length} spikes; move-in at col ${moveCol}; run-out to col ${X0 + N + 24}`);
// the check: these objects in the sim from a state on the last floor (the turns, the move-in and the fades included)
if (!DRY) { fs.writeFileSync(file, JSON.stringify(spec, null, 1)); console.log("wrote " + file); }
module.exports = { E, f, X0, R0, N };
