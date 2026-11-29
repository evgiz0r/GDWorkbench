// node tests/joinarrival.js -- tools/joinarrival.js on made-up routes: a press right after a portal (rushed), a band far up with no
// camera trigger before it (unseen), the same with a 1916 ahead and the press moved out of the settle (clean).
"use strict";
const { arrivals } = require("../tools/joinarrival.js");
let bad = 0; const ok = (c, m) => { console.log((c ? "ok   " : "FAIL ") + m); if (!c) bad++; };
const V = 10.386 * 30 / 240;   // 1x, units a tick
function path(n, band) { const p = []; for (let t = 0; t < n; t++) { const x = t * V, fly = x >= 600;
  p.push(fly ? { x, y: band + 60, mode: "ship", floorY: band, ceilY: band + 300 } : { x, y: 0, mode: "cube", floorY: 0, ceilY: Infinity }); } return p; }
const w = { items: [] }, portal = { id: 13, x: 600, y: 300 }, n = 240 * 4, tp = Math.ceil(600 / V);
let r = arrivals({ w, objects: [portal], path: path(n, 0), events: [{ tick: tp + 30, type: "press" }] });
ok(r.some(q => q.kind === "rushed"), "a press 0.12 s after the portal is a rushed arrival");
ok(!r.some(q => q.kind === "unseen"), "a band at the same height is not unseen");
r = arrivals({ w, objects: [portal], path: path(n, 450), events: [{ tick: tp + 240, type: "press" }] });
ok(!r.some(q => q.kind === "rushed"), "a press 1 s after is not rushed");
ok(r.some(q => q.kind === "unseen"), "a band 15 rows up with nothing ahead is unseen");
r = arrivals({ w, objects: [portal, { id: 1916, x: 600 - 300, y: 0 }], path: path(n, 450), events: [tp + 240] });
ok(r.length === 0, "a camera offset 1 s ahead shows it: clean");
r = arrivals({ w: { items: [{ kind: "hazard", x0: 640, x1: 660, y0: 0, y1: 30 }] }, objects: [portal], path: path(n, 0), events: [] });
ok(r.some(q => q.kind === "rushed" && /hazard/.test(q.what)), "a hazard by the player in the settle is rushed");
process.exit(bad ? 1 : 0);
