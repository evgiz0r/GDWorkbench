#!/usr/bin/env node
// node tools/decoguide.js [anim.json ...]   (default: every knowledge/deco_taste/anim*.json)
//   -> advice for a creator on each look: what works, what to fix, what to try next -- each with its principle and why
//      (knowledge/deco_taste/guide.md; Evgeni 2026-11-29: "coherently help the user, even if he's maybe not the best,
//      like me ... give the ideas to guide him"). Used by the deco taste page (a "what to try" fold under each clip).
//   advise(look) -> { keep: [line], fix: [line], next: [line] }; line = { say, why, principle }
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, ".."), KD = path.join(ROOT, "knowledge", "deco_taste");
const WHY = {
  lead: "the eye follows one motion; several at once read as busy", match: "a level reads as one style; spikes on their own beat look pasted on",
  shape: "light should come off the object's own outline", full: "an empty gap reads as \"the effect stopped\"", nopop: "popping lights pull the eye off the play",
  visible: "too soft looks like nothing happens", family: "white dots look foreign to the palette", smooth: "visible steps look cheap",
  outline: "an unlit edge breaks the shape", beat: "deco moving with the music feels designed",
};
const L = (principle, say) => ({ say, why: WHY[principle], principle });
// the moving layers a clip has, by where they sit
const LAYERS = { breathe: "glow", breathe2: "glow", runner: "edges", flow: "edges", sweep: "inside", wave: "inside", spikes: "spikes", spikeglow: "spikes", spikeripple: "spikes" };
function advise(c) {
  const m = c.m || {}, fx = new Set(c.fx || []), keep = [], fix = [], next = [];
  const where = new Set([...fx].map(f => LAYERS[f]).filter(Boolean)), movers = ["edges", "inside"].filter(w => where.has(w));
  // what to fix: motion (his notes as rules), then the still judge's own reasons with their knob
  if (m.change > 0 && m.change < 0.15) fix.push(L("visible", "Make the breathe stronger (about 0.02 to 0.4 over 2 s)."));
  if (m.empty > 0.3) fix.push(L("full", `It is dark ${Math.round(m.empty * 100)}% of the loop: keep a rest level (~0.3) or repeat the wave sooner.`));
  if (m.pop > 0.7) fix.push(L("nopop", "Lights pop in and out: fade them at the ends, or keep a stream running."));
  if (m.jerk > 1.2) fix.push(L("smooth", "The motion steps: slow it down or lengthen its fades."));
  if (m.change > 2.5 || movers.length > 1) fix.push(L("lead", movers.length > 1 ? `Two things move at once (${movers.join(" and ")}): keep one, let the other only breathe.` : "Too much changes at once: calm all but one layer."));
  if (fx.has("spikes")) fix.push(L("shape", "Swap the round glow at the spike's root for a spike-shaped glow around it."));
  if (fx.has("runner")) fix.push(L("family", "White runner dots: use the palette's light colour and let them pulse."));
  for (const r of (c.reasons || []).filter(r => !["jerk", "change", "still", "soft", "empty", "pop"].includes(r.feature)).slice(0, 2))
    fix.push({ say: `${r.bad[0].toUpperCase() + r.bad.slice(1)} (knob: ${r.knob}).`, why: "the still judge marks it against your past picks", principle: r.feature === "banding" ? "smooth" : "judge" });
  // what works: the principles this look already keeps
  if (m.change >= 0.15 && m.change <= 2.5 && movers.length <= 1) keep.push(L("lead", movers.length ? `One lead motion (${movers[0]}), the rest calm.` : "Calm: one gentle breathe."));
  if (m.change > 0 && m.empty <= 0.3) keep.push(L("full", "Never goes dark."));
  if (where.has("spikes") && where.has("glow") && !fx.has("spikes")) keep.push(L("match", "Spikes glow with the blocks' rhythm."));
  // what to try next: one step at a time, the step that adds the most with the least noise
  if (!where.has("spikes")) next.push(L("match", "Give the spikes the blocks' effect: a spike-shaped glow breathing in phase."));
  if (!movers.length && m.change >= 0.15) next.push(L("lead", "Add ONE slow lead motion: dashes flowing round the edges, or a wave through the blocks every 2 s."));
  if (movers.length === 1 && !(m.empty > 0.3)) next.push(L("beat", "Time the lead motion to the song: one pass per bar, an accent on the drop."));
  if (where.has("spikes") && fx.has("spikeglow")) next.push(L("shape", "Try the ripple: spike outlines lighting outward on each peak."));
  if (!next.length) next.push(L("beat", "Put it in a real level section and check it with the song."));
  return { keep, fix, next };
}
module.exports = { advise, WHY, LAYERS };
if (require.main === module) {
  const files = process.argv.slice(2).length ? process.argv.slice(2) : fs.readdirSync(KD).filter(f => /^anim.*\.json$/.test(f) && f !== "anim_ratings.json").map(f => path.join(KD, f));
  for (const f of files) for (const c of JSON.parse(fs.readFileSync(f, "utf8")).clips) {
    const g = advise(c); console.log(`\n${c.id}  (judge ${c.total})`);
    for (const [k, ls] of Object.entries(g)) for (const l of ls) console.log(`  ${k.padEnd(4)} ${l.say}  -- ${l.why}`);
  }
}
