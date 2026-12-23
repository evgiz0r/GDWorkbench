"use strict";
// node tests/gdedge.js -- big circles are built from squares with no hole and nothing past the curve; still() stops the side fades
const E = require("../tools/gdedge.js"); let bad = 0; const ok = (c, m) => { console.log((c ? "ok   " : "FAIL ") + m); if (!c) bad++; };
for (const [w, h] of [[82, 184], [60, 130], [330, 330], [62, 62], [190, 100]]) { const r = E.round(w, h); ok(E.holes(r, w, h) === 0, `${w} x ${h}: no hole (${r.bars.length} bars, ${r.fill.length} slabs)`);
  let out = 0; for (let t = 0; t < 6.283; t += 0.01) if (E.covers(r, Math.cos(t) * (w / 2 + 1), Math.sin(t) * (h / 2 + 1))) out++; ok(out === 0, `${w} x ${h}: nothing a unit past the curve`); }
const o = [{ id: 1764, x: 0, y: 0, props: { 128: "20", 129: "20" } }, { id: 1764, x: 0, y: 0, props: { 128: "12", 129: "1.5" } }, { id: 211, x: 0, y: 0, props: {} }];
let r = E.check(o); ok(r.big.length === 1 && r.fades.n === 3, "check finds the big disc, not the thin stroke, and 3 fading pieces"); E.still(o); r = E.check(o); ok(r.fades.n === 0, "still() stops the fades");
process.exit(bad ? 1 : 0);
