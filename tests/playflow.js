// node tests/playflow.js -- tools/playflow.js and tools/flowcheck.js (Evgeni 2026-12-23, the full Hellgate's notes): a small level
// built here is measured (its portals land in the right place), and each flowcheck note fires on a row that breaks it and stays
// quiet on one that plays like the real levels.
"use strict";
const assert = require("assert"), fs = require("fs"), os = require("os"), path = require("path");
const P = require("../tools/playflow.js"), F = require("../tools/flowcheck.js"), IO = require("../tools/io.js");
const REF = JSON.parse(fs.readFileSync(path.join(__dirname, "../knowledge/levels/play_flow.json"), "utf8"));
for (const k of ["new", "main", "showcase"]) assert.ok(REF.groups[k] && REF.groups[k].levels > 0, `play_flow.json has the ${k} levels`);
assert.ok(REF.real.inside.all > 1 && REF.real.byMode.ball.spread.sweep.length === 5, "the reference holds the inside changes and the spreads");

// layout: a ship portal at 30 blocks, a gravity portal 10 blocks into it, a cube portal at 60
const objs = [[1, 5], [13, 30], [11, 40], [12, 60], [1, 90]].map(([id, b]) => ({ id, x: b * 30, y: 75, 1: String(id), 2: String(b * 30), 3: "75" }));
const L = { header: { kA4: "0" }, objects: objs }, w = IO.GD.makeWorld(L.objects, L.header), lay = P.layout(IO.GD, L, w);
assert.ok(lay.inside.gravity > 0, "a gravity portal 10 blocks into the ship counts as inside the section");
assert.strictEqual(lay.inside.speed, 0); assert.strictEqual(lay.with.alone, 2, "both mode changes come alone");

const row = () => ({ layout: { secs: 90, inside: { gravity: 1.5, speed: 0.4, size: 0.2 }, section: { n: 12 }, zoom: { wide: 0.5 }, camera: { static: 0 } },
  route: { inputs: 100, secs: 90, done: true, same: { med: 1.2, max: 5, long: [] }, energy: [1, 1, 2, 1, 1, 0.5, 1, 1, 1, 1.5], ends: { first: 1, tail: 2 },
    stretches: [{ mode: "ball", t: 10, secs: 5, flat: 0.2, sweep: 2.2, sweeps: 2.6 }], dashes: [{ t: 3, relLate: 400 }] } });
assert.deepStrictEqual(F.issuesOf(row()), [], "a row that plays like the real levels gets no note");
const breaks = { JOINS: r => { r.layout.inside = { gravity: 0.04, speed: 0, size: 0 }; }, SAME: r => { r.route.same.long = [{ t: 20, secs: 14 }]; },
  FLAT: r => { r.route.stretches[0].flat = 0.8; }, SWEEPS: r => { r.route.stretches[0].sweep = 6; }, RELEASE: r => { r.route.dashes[0].relLate = 50; },
  SHORT: r => { r.route.runs = [{ kind: "size", is: "mini", t: 5, secs: 1.4, clicks: 1 }, { kind: "mode", is: "cube", t: 9, secs: 5, clicks: 2 }, { kind: "mode", is: "ship", t: 0, secs: 1, clicks: 0, edge: true }]; },
  BACK: r => { r.route.turns = [{ t: 10, clicks: 20 }, { t: 11.2, clicks: 19 }, { t: 30, clicks: 9 }]; },
  EVEN: r => { r.route.energy = Array(10).fill(1); }, TAIL: r => { r.route.ends.tail = 5.2; }, ZOOM: r => { r.layout.zoom.wide = 0; } };
for (const [k, f] of Object.entries(breaks)) { const r = row(); f(r); const q = F.issuesOf(r); assert.ok(q.length === 1 && q[0].startsWith(k + ":"), `${k}: got ${JSON.stringify(q)}`); }
{ const r = row(); r.route.inputs = 0; r.layout.inside = { gravity: 0, speed: 0, size: 0 }; assert.deepStrictEqual(F.issuesOf(r), [], "an auto level is left alone"); }
console.log("playflow: layout, reference and the 10 flowcheck notes ok");
