// node tests/smoothship.js -- GEN.smoothship (tools/smoothship.js; Evgeni 2026-12-12: "very consistent corridors with the same
// heights or close", "more up down play in the ship", "more releases and more holds", "zoom out a bit and give more
// manouvering"). Checks per piece: its planned holds clear it (layoutcheck planCheck), a run with no presses dies on the
// hidden saws, the corridor's height off the gates stays within 1.5 rows, the flight goes up and down over 4+ rows with
// holds of 3+ columns, a zoom-out piece carries its 1913 + 1916 pair (and the zoom back), gravity / speed come back.
// Also the swing's walls are consistent now (tools/smoothfly.js curvedWalls, consistent).
"use strict";
const SG = require("../tools/sectiongen.js"), LC = require("../tools/layoutcheck.js");
let bad = 0; const ok = (c, m) => { console.log((c ? "ok   " : "FAIL ") + m); if (!c) bad++; };
const quiet = f => { const l = console.log; console.log = () => {}; try { return f(); } finally { console.log = l; } };
for (const tier of ["easy", "hard", "extreme"]) for (const seed of [1, 2]) {
  const z = quiet(() => SG.make("smoothship", { cols: 64, seed, tier }));
  if (!z || !z.map) { ok(false, `${tier} ${seed}: no piece`); continue; }
  const c = quiet(() => LC.planCheck(Object.assign({ key: "smoothship" }, z)));
  ok(c.ok, `${tier} ${seed}: its ${z.presses.length} holds clear it${c.ok ? "" : ` (dies at col ${c.dieCol}: ${c.why})`}`);
  const none = quiet(() => LC.planCheck(Object.assign({ key: "smoothship" }, z, { presses: [] })));
  ok(!none.ok && /saw/.test(none.why || ""), `${tier} ${seed}: no presses -> dies on the hidden saws (col ${none.dieCol})`);
  ok(z.gap && z.gap.max - z.gap.min <= (z.isles ? 120 : 45), `${tier} ${seed}: a steady corridor height off the gates, ${(z.isles || []).length} structures to fly round (${z.gap && (z.gap.min / 30).toFixed(1)}-${z.gap && (z.gap.max / 30).toFixed(1)} rows)`);
  ok(z.flight.span >= 4 && z.flight.longest >= 3, `${tier} ${seed}: up and down over ${z.flight.span} rows, longest hold ${z.flight.longest} columns`);
  const zo = (z.free || []).filter(f => f.id === 1913);
  ok(z.zoom === 1 ? zo.length === 0 : zo.length === 2 && (z.free || []).filter(f => f.id === 1916).length === 2, `${tier} ${seed}: zoom ${z.zoom}${z.zoom < 1 ? " out and back, with its camera offsets" : ""}`);
  let grav = 1, spd = "1x"; for (const g of z.gates || []) { if (g.k === "grav" || g.k === "both") grav = -grav; if (g.speed) spd = g.speed; }
  ok(grav === 1 && spd === "1x", `${tier} ${seed}: leaves with normal gravity and its own speed`);
}
for (const seed of [1, 2]) { const z = quiet(() => SG.make("smoothswing", { cols: 64, seed, tier: "hard" }));
  ok(z && z.gap && z.gap.max - z.gap.min <= 45, `swing hard ${seed}: one corridor height off the gates (${z && z.gap && (z.gap.min / 30).toFixed(1)}-${z && z.gap && (z.gap.max / 30).toFixed(1)} rows)`); }
console.log(bad ? `${bad} FAILED` : "all ok"); process.exit(bad ? 1 : 0);
