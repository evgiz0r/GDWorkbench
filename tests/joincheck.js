// node tests/joincheck.js -- mode changes out of a flying exit happen at the next section's way in, not on the ground
// (Evgeni 2026-11-28, the hellgate card's swing -> ship: "we should transition more around the middle if possible").
"use strict";
const assert = require("assert"), SJ = require("../lib/scenejoin.js"), JC = require("../tools/joincheck.js");
// a flying exit: a saw corridor 12-16 rows up at the end of a tall swing section, no floor, no ceiling
const sw = { mode: "swing", w: 10, h: 30, T: [] }; for (let c = 0; c < 10; c++) sw.T.push({ t: "o", c, r: 12 }, { t: "o", c, r: 17 });
// a ship tunnel whose mouth is rows 5-6 (floor 0-4, roof 7-13), from column 2
const sh = { mode: "ship", w: 12, h: 14, T: [] }; for (let c = 2; c < 12; c++) { for (let r = 0; r <= 4; r++) sh.T.push({ t: "#", c, r }); for (let r = 7; r <= 13; r++) sh.T.push({ t: "#", c, r }); }
const j = SJ.join(sw, sh);
assert(j.portal, "a mode portal");
assert(Math.abs(j.portal.r + 1 - 5.5) <= 1, "portal at the tunnel's mouth, got its middle at row " + (j.portal.r + 1));
const m = JC.measure(sw, sh); assert(!m.flags.length, "no DIP / BAND: " + m.flags);
// the portal column is walled under and over the portal: no way past it
const col = j.tiles.filter(q => q.c === j.portal.c).map(q => q.r);
for (let r = 0; r < j.portal.r; r++) assert(col.includes(r), "walled under the portal at row " + r);
for (let r = j.portal.r + 2; r < 30; r++) assert(col.includes(r), "walled over the portal at row " + r);
// a ground exit (cube) keeps its portal on the floor
const cu = { mode: "cube", w: 4, h: 14, T: [0, 1, 2, 3].map(c => ({ t: "#", c, r: 0 })) };
assert.strictEqual(SJ.join(cu, sh).portal.r, SJ.join(cu, sh).floor + 1, "ground exits unchanged");
// every join of the theme layout
const bad = JC.all().filter(x => x.flags.length); assert(!bad.length, "theme layout joins: " + bad.map(x => x.from + " -> " + x.to + " " + x.flags).join("; "));
// out of a ship the roof comes down to the portal's mouth as a funnel, one row a column, never a lone 1-wide tooth right before
// the portal (Hellgate 1:34 v25 at 75.3 s, 2026-12-22: the ship flew into its face)
const lane = (mode, w, f, roof, h) => { const T = []; for (let c = 0; c < w; c++) { for (let r = 0; r < f; r++) T.push({ t: "#", c, r }); for (let r = roof; r < h; r++) T.push({ t: "#", c, r }); } return { mode, w, h, T }; };
{ const f = SJ.join(lane("ship", 10, 3, 10, 14), lane("robot", 10, 3, 12, 14)), low = c => Math.min(...f.tiles.filter(q => q.c === c && q.r > f.portal.r).map(q => q.r)), pc = f.portal.c;
  const steps = []; for (let c = pc - 1; c > 0; c--) { const d = low(c - 1) - low(c); steps.push(d); if (low(c) >= 9) break; }
  assert(steps.length > 1 && steps.every(d => Math.abs(d) <= 1), "the roof steps down to the mouth: " + steps); }
console.log("joincheck ok");
