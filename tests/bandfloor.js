// node tests/bandfloor.js -- a ball / spider band's floor is the level's floor (Evgeni 2026-12-02 on GDLM 103: "bugs will ball
// and ground, it hits the spike"): tools/bandfloor.js flags a band over ground spikes, typebuild's bandPortalY moves the portal
"use strict";
const assert = require("assert");
const T = require("../tools/typebuild.js"), BF = require("../tools/bandfloor.js");
// a ball room on the ground (rows 0-7 open, a roof at row 8, ground spikes at row 0); the cube came in on a step at row 3, so
// the anchored portal stood at y 178.5 (row 4, x1.3): GD's band 30-270, a block over the spikes (GDLM 103 at 9.5 s)
const W = 12, H = 10, g = [];
for (let r = H - 1; r >= 0; r--) { let l = ""; for (let c = 0; c < W; c++) l += r >= 8 ? "#" : r === 0 && c > 8 ? "^" : "."; g.push(l); }
const fix = T.bandPortalY(g, { mode: "ball", c: 6, next: 8 }, { a: 4, b: 7 }, 4, 43.5, 1.3);
assert(fix, "the portal moves");
const y = 30 * 4 + 15 + fix.dy; assert.strictEqual(Math.max(0, Math.floor((y - 120) / 30) * 30), 0, "band floor on the ground");
assert(Math.abs(y - (30 * 5.5 + 15)) <= 45 * fix.scale - 12, "the portal still covers the gate");
// already right (band 0-240): left alone; a band floor hidden under real blocks: left alone
assert.strictEqual(T.bandPortalY(g, { mode: "ball", c: 6, next: 8 }, { a: 3, b: 5 }, 4, 0, 1), null);
const g2 = g.map((l, i) => i >= H - 3 ? "#".repeat(W) : l);   // rows 0-2 solid: the run is 3-7
assert.strictEqual(T.bandPortalY(g2, { mode: "ball", c: 6, next: 8 }, { a: 4, b: 7 }, 4, 43.5, 1.3), null, "band floor under blocks: harmless");
// the ball room comes in on a step (rows 0-2 solid to column 9) and then runs on the ground (GDLM T4 / 110 v4, 2026-12-06):
// the band's floor goes down to the ground the room comes down to, not the step's floor at the next column
const W3 = 30, g3 = []; for (let r = H - 1; r >= 0; r--) { let l = ""; for (let c = 0; c < W3; c++) l += r >= 8 ? "#" : r <= 2 && c <= 9 ? "#" : r === 0 && c > 12 ? "^" : "."; g3.push(l); }
const f3 = T.bandPortalY(g3, { mode: "ball", c: 6, next: 8 }, { a: 4, b: 6 }, 5, 0, 1);
assert(f3 && f3.floor === 0, "band floor down to the ground past the step: " + JSON.stringify(f3));
// the check: a ball rolling on the band floor 30 over a ground spike
const w = { items: [{ kind: "hazard", x0: 597, x1: 603, y0: 9, y1: 21 }, { kind: "solid", x0: 0, x1: 2000, y0: 240, y1: 270 }] };
const path = []; for (let k = 0; k < 200; k++) path.push({ x: 500 + k, y: 45, mode: "ball", floorY: 30, ceilY: 270 });
const r = BF.ofPath(path, w);
assert(r.spots.some(q => q.kind === "HAZ"), "hazard under the band floor"); assert(r.spots.some(q => q.kind === "AIR"), "rolling on air");
const ok = BF.ofPath(path.map(s => Object.assign({}, s, { floorY: 0, y: 15 })), { items: [{ kind: "hazard", x0: 597, x1: 603, y0: 9, y1: 21 }] });
assert.strictEqual(ok.spots.length, 0, "a band on the ground: nothing");
console.log("bandfloor ok");
