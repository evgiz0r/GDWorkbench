// node tests/smoothship.js -- GEN.smoothship (tools/smoothship.js; Evgeni 2026-12-12: "very consistent corridors with the same
// heights or close", "more up down play in the ship", "more releases and more holds", "zoom out a bit and give more
// manouvering"). Checks per piece: its planned holds clear it (layoutcheck planCheck), a run with no presses dies on the
// hidden saws, the corridor never pinches, phrases never repeat side by side (tools/flyphrases.js), the flight goes up and down over
// 3.5+ rows with holds of 3+ columns, a zoom-out piece carries its 1913 + 1916 pair on the way in and a zoom alone on the way out, gravity / speed come back.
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
  // (phrases, 2026-12-23: a roll, a row of spires, windows and a tunnel each have their own room; what stays fixed is that none pinches and none is a cave)
  const kinds = String(z.phrases || "").split(" ").map(p => p.split(":")[0]).filter(Boolean);
  ok(z.gap && z.gap.min >= (tier === "extreme" ? 2.4 : 3) * 30 && z.gap.max <= 12 * 30, `${tier} ${seed}: the corridor never pinches nor opens past the band, ${(z.isles || []).length} structures to fly round (${z.gap && (z.gap.min / 30).toFixed(1)}-${z.gap && (z.gap.max / 30).toFixed(1)} rows)`);
  ok(kinds.length >= 2 && kinds.every((k, i) => !i || k !== kinds[i - 1]), `${tier} ${seed}: more than one idea, never the same one twice running (${kinds.join(", ")})`);
  ok(z.flight.span >= 3.5 && z.flight.longest >= 3, `${tier} ${seed}: up and down over ${z.flight.span} rows, longest hold ${z.flight.longest} columns`);
  const zo = (z.free || []).filter(f => f.id === 1913);
  ok(z.zoom === 1 ? zo.length === 0 : zo.length === 2 && (z.free || []).filter(f => f.id === 1916).length === 1, `${tier} ${seed}: zoom ${z.zoom}${z.zoom < 1 ? " out with its camera offset, and back" : ""}`);
  let grav = 1, spd = "1x"; for (const g of z.gates || []) { if (g.k === "grav" || g.k === "both") grav = -grav; if (g.speed) spd = g.speed; }
  ok(grav === 1 && spd === "1x", `${tier} ${seed}: leaves with normal gravity and its own speed`);
}
// the zoom back must not take the band again (tools/smoothship.js ZOOM, 2026-12-24): a camera offset beside it threw a high-flying ship 1.5
// rows down in one tick at the piece's last column (seed 5 at Hard), a ship moves under 6 units a tick by itself
{ const FB = require("../tools/flybench.js"); let worst = 0, at = "";
  for (const type of ["smoothship", "smoothswing"]) for (const seed of [3, 5]) { const z = quiet(() => SG.make(type, { cols: 64, seed, tier: "hard", ...(type === "smoothship" ? { legs: 1.8 } : {}) })), P = z && z.map ? quiet(() => FB.level(z)).run.path : [];
    for (let i = 1; i < P.length; i++) { const d = Math.abs(P[i].y - P[i - 1].y) / Math.max(1, (P[i].t ?? i) - (P[i - 1].t ?? i - 1)); if (d > worst) { worst = d; at = `${type} ${seed}, block ${(P[i].x / 30).toFixed(0)}`; } } }
  ok(worst > 0 && worst < 15, `no jump of the player where the zoom goes back (most in one tick ${worst.toFixed(1)} units: ${at})`); }
// harder asks for more: holds and releases a second go up with the tier (2026-12-24; one density for every tier before)
// (four parts a tier: before, 1.14 at Easy and at Insane alike)
{ const pps = t => { let n = 0, w = 0; for (const seed of [1, 4, 5, 6]) { const z = quiet(() => SG.make("smoothship", { cols: 64, seed, tier: t })); n += z.presses.length; w += z.map[0].length / 10.386; } return n / w; }, e = pps("easy"), h = pps("insane");
  ok(h > e * 1.3 && h < 2.6, `more holds at Insane than at Easy (${h.toFixed(2)} / ${e.toFixed(2)} a second)`); }
// gravity and speed gates stay out when the level asks for none
{ const z = quiet(() => SG.make("smoothship", { cols: 80, seed: 3, tier: "hard", gravGates: 0, speedGates: 0 })); ok(z && !/[GN0-4]/.test(z.map.join("")) && !(z.gates || []).some(g => g.speed), "gravGates 0, speedGates 0: no gravity or speed portal inside"); }
// a long ship (GDLM 130, 13 s with no change, 65% of it in open air): changes more than once, and is as tight as a short one
{ const FB = require("../tools/flybench.js"), z = quiet(() => SG.make("smoothship", { cols: 135, seed: 2, tier: "normal" })), r = z && z.map && quiet(() => FB.judge(z));
  ok(r && r.ok, "135 columns: clears"); ok((z.gates || []).length >= 4, `135 columns: ${(z.gates || []).length} gates, two pairs or more`); ok(r && r.open <= 0.5, `135 columns: in 6.5+ free rows ${r && r.open} of the time`);
  const f = require("../tools/gengrace.js").check(z); ok(f && !f.length, `135 columns: a held, let-go or tapped ship lives after each size gate ${f && f.map(q => q.t + " " + q.change)}`); }
// made as a page makes them (no solver at hand), the planned presses still clear: a later pass had put a slope in place of the first floor
// block, and the start stood on a hidden saw (seed 101, both smooth pieces, 2026-12-23)
{ const PR = require("../lib/planreplay.js"), { GD: G2 } = require("../tools/io.js"), SJ = require("../lib/scenejoin.js"), SG2 = require("../tools/sectiongen.js"), die = [];
  for (const type of ["smoothship", "smoothswing"]) for (const [cols, tier] of [[40, "normal"], [60, "extreme"]]) {
    const z = SG2.make(type, { cols, seed: 101, tier, bpm: 178, verify: false, pageSim: true }), r = PR.replay(z, { GD: G2, SJ }); if (!r.ok) die.push(`${type} ${cols} at ${r.dieCol}`); }
  ok(!die.length, "made with no solver, the presses clear" + (die.length ? ": " + die.join(", ") : "")); }
console.log(bad ? `${bad} FAILED` : "all ok"); process.exit(bad ? 1 : 0);
