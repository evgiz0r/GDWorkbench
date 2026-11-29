// node tests/waveentry.js -- a wave entry never kills a player who lets go (Evgeni 2026-11-29): tools/waveentry.js finds it,
// typebuild's waveArm (D tiles on floors and roofs around a wave portal, raised floors too) fixes it
"use strict";
const { GD } = require("../tools/io.js"), DT = require("../tools/designthemes.js"), TB = require("../tools/typebuild.js"), WE = require("../tools/waveentry.js");
let bad = 0; const ok = (c, m) => { console.log((c ? "ok   " : "FAIL ") + m); if (!c) bad++; };
// a cube run-up, a wave portal at column 12 in a 3-row gap over a RAISED floor (a bar with air under it), the corridor on
const W = 40, H = 9, g = Array.from({ length: H }, () => Array(W).fill("."));
const put = (c, r, ch) => { g[H - 1 - r][c] = ch; };
for (let c = 0; c < W; c++) { put(c, 0, "#"); if (c >= 10) { put(c, 3, "#"); for (let r = 7; r < H; r++) put(c, r, "#"); } }
const build = grid => { const log = console.log; console.log = () => {};
  try { const objs = DT.sampleOf(grid.map(l => l.join(""))); objs.push(["wave portal", 12, 5]);
    const b = require("../tools/make.js").build({ name: "t", objects: objs }, "test:waveentry"); return b.level; } finally { console.log = log; } };
let L = build(g), w = GD.makeWorld(L.objects, L.header), r = WE.staticEntries(GD, w, L.objects);
ok(r.length && r.some(q => q.dies), `no D tiles: ${r.filter(q => q.dies).length} of ${r.length} heights die when let go`);
const g2 = g.map(l => l.slice()), n = TB.waveArm(g2, H, W, [12]);
L = build(g2); w = GD.makeWorld(L.objects, L.header); r = WE.staticEntries(GD, w, L.objects);
ok(n > 0 && r.length && !r.some(q => q.dies), `waveArm put ${n} D tiles: ${r.filter(q => q.dies).length} of ${r.length} heights die`);
console.log(bad ? bad + " failed" : "all ok"); process.exit(bad ? 1 : 0);
