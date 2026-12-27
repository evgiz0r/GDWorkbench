// node tests/xmas.js -- the Christmas places (tools/xmas/, XMAS.md) on the bare stage of the looks: the play stays exactly as it was,
// nothing the player can touch is added, every piece is one GD can hold. With the main level's file on this computer: the whole
// remake too -- lifted off the ground, its route clears, another run takes all three coins, blocks on the grid. ~25 s
"use strict";
const fs = require("fs"), io = require("../tools/io.js"), LD = require("../tools/lookdress.js"), { STAGE } = require("../tools/lookdemo.js"), { PLACES } = require("../tools/xmas/places.js");
const GD = io.GD, kind = q => (GD.objInfo(q.id) || {}).kind || "decoration", isPlay = q => !/^(decoration|trigger)$/.test(kind(q));
let fail = 0; const bad = m => { fail++; console.log("FAIL " + m); };
const events = JSON.parse(fs.readFileSync(STAGE.replace(".gdlvl", ".route.json"), "utf8")).events, load = () => io.readGdlvl(STAGE).level;
const playKey = q => [q.id, q.x, q.y, q.rot || 0, (q.props || {})[128] || 1].join(), plays = l => l.filter(isPlay).map(playKey).sort().join(";");
const before = plays(load().objects), beats = LD.beatsOf({ grid: { t0: 1.101, bpm: 145.0119514 }, offset: 1.101 }, 100);
// what GD can hold: groups to 9999, channels to 1014, a square no wider than 150 units
function holds(n, objects, wide = true) { const nums = q => [...String((q.props || {})[57] || "").split("."), (q.props || {})[51], (q.props || {})[71]].filter(Boolean).map(Number);
  if (objects.some(q => nums(q).some(v => v > 9999))) bad(n + ": a group past 9999");
  if (objects.some(q => +((q.props || {})[21] || 0) > 1014)) bad(n + ": a colour channel GD does not have");
  if (wide && objects.some(q => q.id === 211 && (+(q.props[128] || 1) > 5.2 || +(q.props[129] || 1) > 5.2))) bad(n + ": a square past 150 units");
  if (objects.some(q => !Number.isFinite(q.x) || !Number.isFinite(q.y))) bad(n + ": a piece with no place"); }
for (const id of Object.keys(PLACES)) { const L = load(), f0 = fail; let r;
  try { r = LD.dress(L, Object.assign({ GD, events, sections: LD.sectionsOf(GD, L, events).slice(0, 3).map(s => Object.assign(s, { look: PLACES[id], palette: 0 })) }, beats)); } catch (e) { bad(`${id}: ${e.message}`); continue; }
  if (plays(L.objects) !== before) bad(id + ": a play object moved or went missing");
  if (r.objects.some(isPlay)) bad(id + ": adds something the player can touch");
  // eases 4-9 are GD's elastic and bounce: a thing that comes up drops back half way (the end star, seen in real GD 2026-12-27)
  const hops = r.objects.filter(q => q.id === 901 && +(q.props[30] || 0) >= 4 && +q.props[30] <= 9).length; if (hops) bad(`${id}: ${hops} move(s) that bounce`);
  holds(id, r.objects); if (fail === f0) console.log(`ok   place ${id}: ${r.objects.length} objects`); }
let has = true; try { require("../tools/corpus.js").official(1); } catch (e) { has = false; }
if (!has) console.log("skip the whole remake: the main level's file is not on this computer");
else { const X = require("../tools/xmasmadness.js"), b = X.build(), low = b.level.objects.filter(isPlay).reduce((m, q) => Math.min(m, q.y), 1e9);
  if (!b.done) bad("the remake's route dies: " + JSON.stringify(b.why)); if (low < X.LIFT - 60) bad("a play object left near GD's ground: y " + low); holds("the remake", b.level.objects, false); // io.js cuts wide squares as it writes
  // the end sign and the events are timed by the route: a route that dies must stop the build (2026-12-27: the main levels' routes changed, the sign came up 16 s early)
  if (Math.abs(b.secs - 86.8) > 0.5) bad("the run ends at " + b.secs.toFixed(2) + " s, not 86.8"); let threw = false; try { X.build({ events: b.events.slice(0, 40) }); } catch (e) { threw = /route dies/.test(e.message); } if (!threw) bad("a route that dies still gives a level");
  const c = X.coinRoute(b); if (!c || !c.done || c.of !== 3 || c.coins !== 3) bad("no run takes all three coins: " + JSON.stringify(c && [c.done, c.coins, c.of]));
  // a block is drawn in its grid square, so no block with a spike on it may stand off the grid
  const off = b.level.objects.filter(q => kind(q) === "solid" && !X.isSlab(q) && (Math.abs(((q.x % 30) + 30) % 30 - 15) > 0.5 || Math.abs(((q.y % 30) + 30) % 30 - 15) > 0.5)); if (off.length) bad(off.length + " blocks off the grid, drawn beside their spikes: x " + off.slice(0, 4).map(q => q.x));
  if (!fail) console.log(`ok   the whole remake clears, ${b.level.objects.length} objects, lowest play object ${low} units up`); }
console.log(fail ? fail + " problem(s)" : "all ok"); process.exitCode = fail ? 1 : 0;
