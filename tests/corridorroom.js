// node tests/corridorroom.js -- ship / wave corridors by tier (tools/corridorroom.js; Evgeni 2026-12-01: "the ship wave corridors
// still too hard ... 2 gaps wider, then somewhere 1 gap wider. and the current is like extreme"): harder pieces are 2+ rows
// roomier than extreme ones, and their wall hazards keep off the flight; the check flags a tight / brushing map
"use strict";
const SG = require("../tools/sectiongen.js"), CR = require("../tools/corridorroom.js"), PR = require("../lib/planreplay.js"), { GD } = require("../tools/io.js"), SJ = require("../lib/scenejoin.js");
let bad = 0; const ok = (c, m) => { console.log((c ? "ok   " : "FAIL ") + m); if (!c) bad++; };
const med = a => a.slice().sort((x, y) => x - y)[Math.floor(a.length / 2)];
for (const ty of ["fly", "wave"]) { const at = {};
  for (const t of ["harder", "extreme"]) { at[t] = [];
    for (let s = 1; s <= 4; s++) { const z = SG.make(ty, { seed: s, tier: t, cols: 40 }); let p = z.path; try { p = PR.replay(z, { GD, SJ }).path; } catch (e) {}
      at[t].push(Object.assign(CR.ofMap(z.map, p, z.mode, t), { threat: CR.threatOfMap(z.map, p, z.mode) })); } }
  const rh = med(at.harder.map(r => r.room)), rx = med(at.extreme.map(r => r.room)), bh = med(at.harder.map(r => r.brush));
  ok(rh >= rx + (ty === "wave" ? 0 : 1), `${ty}: harder ${rh} rows open vs extreme ${rx}`);   // ship +1 row (2026-12-01: +2 was too easy); the wave as narrow from hard up ("too easy" on tower v23)
  if (ty !== "wave") { const tm = med(at.harder.map(r => r.threat)); ok(tm >= CR.THREAT_MIN.ship.harder, `${ty}: harder hazards near the flight ${tm.toFixed(2)} per 10 columns (>= ${CR.THREAT_MIN.ship.harder}; "too empty" tower v23)`); }
  ok(bh <= 0.2, `${ty}: harder wall hazards near the flight ${Math.round(bh * 100)}% (<= 20%)`); }
const tight = ["##########", "#^^^^^^^^#", "..........", "..........", "vvvvvvvvvv", "##########"];
const r = CR.ofMap(tight, [[1, 2], [3, 2.2], [5, 2], [7, 2.1]], "ship", "harder");
ok(/TIGHT/.test(r.why) && /BRUSH/.test(r.why), "a 2-row spiked tunnel at harder: " + r.why);
console.log(bad ? bad + " FAILED" : "all ok"); process.exit(bad ? 1 : 0);
