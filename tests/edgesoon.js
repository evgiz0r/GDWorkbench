// node tests/edgesoon.js -- tools/edgecentre.js --soon: a click with one tick of room is named, an easy one is not, a tap moves as one
"use strict";
const { GD } = require("../tools/io.js"), EC = require("../tools/edgecentre.js"), assert = require("assert");
const O = (id, c, r, p = {}) => ({ id, x: c * 30 + 15, y: r * 30 + 15, rot: 0, flipX: false, flipY: false, props: p });
// (GD's own ground is the floor)
const lvl = n => { const o = []; for (let k = 0; k < n; k++) o.push(O(8, 20 + k, 0)); o.push(O(1, 59, 0)); return GD.makeWorld(o, {}); };
// a tap that jumps the spikes, pressed in the 90 ticks before a run with no press dies
const mid = w => { const ok = [], D = GD.run(w, [], { until: 900 }).path.length; for (let t = D - 90; t < D; t++) { const p = GD.run(w, [{ type: "press", tick: t }, { type: "release", tick: t + 2 }], { until: t + 260 }).path; if (p.length >= t + 259) ok.push(t); } return ok; };
const [easy, hard] = [lvl(1), lvl(3)], a = mid(easy), b = mid(hard); assert(a.length > b.length && b.length > 0, `windows ${a.length} / ${b.length}`);
const at = (w, t) => EC.soonWindows(GD, w, [{ type: "press", tick: t }, { type: "release", tick: t + 2 }])[0];
const e = at(easy, a[a.length >> 1]); assert(e.type === "tap" && Math.min(-e.lo, e.hi) >= 2, "one spike, middle: " + JSON.stringify(e));
const h = at(hard, b[0]); assert.strictEqual(-h.lo, 0, "three spikes, first tick: " + JSON.stringify(h));
console.log(`edgesoon: ok (one spike ${a.length} ticks, three ${b.length})`);
