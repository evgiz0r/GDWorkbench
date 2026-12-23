#!/usr/bin/env node
// node tests/readplay.js -- tools/readplay.js: a background in the blocks' colour, a background made of shapes and a round thing of an orb's size
// behind the play are caught (Evgeni 2026-12-23 on Canvas Run); a quiet background in another colour is not, nor a real orb.
"use strict";
const fs = require("fs"), os = require("os"), path = require("path"), { GD, writeGdlvl } = require("../tools/io.js"), K = require("../tools/scenekit.js"), RP = require("../tools/readplay.js");
let bad = 0; const ok = (n, c, x) => { console.log((c ? "ok   " : "FAIL ") + n + (c ? "" : "  " + JSON.stringify(x))); if (!c) bad++; };
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "readplay-")), rect = (x, y, w, h, ch, z) => K.obj(211, x, y, { ch, z, zo: 5, sx: w / 30, sy: h / 30 });
// he runs along the ground; blocks of colour 21 (blue) hang over him, the background is of colour 22 (`back`)
let n = 0; const make = (back, extra) => { const o = []; for (let x = 0; x < 2400; x += 120) { o.push(rect(x, 60, 120, 480, 22, "B5")); if (x % 240 === 0) o.push(rect(x, 150, 120, 120, 21, "T1")); } o.push(...(extra || []), Object.assign(K.obj(1, 2500, 15, {}), { props: { 135: "1" } }));
  const header = K.channels(GD.DEFAULT_HEADER, { 21: { rgb: [40, 80, 200] }, 22: { rgb: back }, 23: { rgb: [250, 250, 250] } }), f = path.join(dir, "l" + n++ + ".gdlvl"), rec = GD.newRecord("GDLM test", ""); writeGdlvl(f, rec, { header, objects: o }); return RP.check(f); };
const quiet = make([240, 225, 190]), same = make([50, 95, 215]);
ok("a quiet background in another colour is fine", !quiet.spots.length, quiet.spots); ok("a background in the blocks' colour is caught", same.spots.some(q => q.kind === "LOOKALIKE"), same);
const shapes = []; for (let x = 300; x < 2000; x += 60) for (let y = 15; y < 200; y += 60) shapes.push(rect(x, y, 30, 30, 23, "B4")); const busy = make([90, 40, 40], shapes); ok("a background made of small shapes is caught", busy.spots.some(q => q.kind === "BUSY"), busy);
const disc = make([90, 40, 40], [K.obj(1764, 900, 60, { ch: 23, z: "B4", zo: 6, s: 40 / 8 })]), sun = make([90, 40, 40], [K.obj(1764, 900, 60, { ch: 23, z: "B4", zo: 6, s: 260 / 8 })]);
ok("a disc of an orb's size behind the play is caught", disc.orbs === 1, disc); ok("a sun of 260 units is not", sun.orbs === 0, sun);
fs.rmSync(dir, { recursive: true, force: true }); process.exit(bad ? 1 : 0);
