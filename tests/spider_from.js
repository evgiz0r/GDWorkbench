// node tests/spider_from.js -- a spider's teleport is judged from where it put the player, not from the floor it left: a column of
// blocks beside the way up, which the player's box still overlaps but the teleport's strip (centre to 14.5 ahead) has passed, does
// not catch the spider (GDLM 120 picks 2-2-2-2-2 in GD, 2026-12-21, tick 33369; PHYSICS.md "A spider teleport past a column").
"use strict";
const assert = require("assert"), { GD } = require("../tools/io.js");
const o = (id, x, y) => ({ id, x, y, rot: 0, flipX: false, flipY: false, props: {} });
const X = 1815, objs = [o(1331, 300, 15)];                       // the spider portal
for (let x = 1005; x < 2400; x += 30) objs.push(o(1, x, 225));   // the roof, bottom 210
for (let y = 75; y < 210; y += 30) objs.push(o(1, X, y));        // a column under it, bottom 60, right edge X + 15
objs.push(o(1, 3300, 15));
const w = GD.makeWorld(objs, {}), flat = GD.run(w, []).path, h = 13.5, edge = X + 15;
// the press with the centre `d` past the column's right edge: the height one tick after the teleport
const at = d => { const t = flat.findIndex(s => s.x >= edge + d); const p = GD.run(w, [{ tick: t - 1, type: "press" }, { tick: t + 30, type: "release" }]).path; return p.slice(t - 1).find(s => s.grav === -1).y; };
assert(Math.abs(at(6) - (210 - h)) < 1.1, "6 past the column: up to the roof, got " + at(6));
assert(Math.abs(at(-6) - (60 - h)) < 1.1, "centre still under the column: its underside, got " + at(-6));
console.log("ok: a spider teleport goes past a column its centre has left");
