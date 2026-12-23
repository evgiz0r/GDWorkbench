#!/usr/bin/env node
// node tests/overplayer.js -- tools/overplayer.js: a front-layer piece that a trigger shows over the player is caught (Canvas Run, 2026-12-23: a cap
// that lit up on landing hung over half the cube in GD), the same piece on a back layer, faded out, or past him is not.
"use strict";
const { GD } = require("../tools/io.js"), { check } = require("../tools/overplayer.js");
let bad = 0; const ok = (n, c, x) => { console.log((c ? "ok   " : "FAIL ") + n + (c ? "" : "  " + JSON.stringify(x))); if (!c) bad++; };
const floor = ["1,1,2,1500,3,255"];   // he runs on the ground, y 15
const level = (deco, alpha) => GD.parseLevel([ "kA2,0,kA4,0", ...floor, deco, ...(alpha == null ? [] : [`1,1007,2,60,3,300,51,7,35,${alpha},10,0`]) ].join(";") + ";");
const piece = (z, y, g) => `1,211,2,600,3,${y},32,1,128,4,21,9,24,${z}${g ? ",57,7" : ""}`;
const run = (d, a) => check(level(d, a), [{ tick: 1200, type: "press" }]);
ok("a front piece with a group over him is caught", run(piece(5, 18, 1), 1).length === 1, run(piece(5, 18, 1), 1));
ok("the same piece on a back layer is not", !run(piece(4, 18, 1), 1).length);
ok("nor when it is faded out", !run(piece(5, 18, 1), 0).length, run(piece(5, 18, 1), 0));
ok("nor when it is above him", !run(piece(5, 65, 1), 1).length);
ok("a front piece with no group is caught as before", run(piece(5, 18, 0)).length === 1);
process.exit(bad ? 1 : 0);
