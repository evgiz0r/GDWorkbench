#!/usr/bin/env node
// node tools/worldgen.js [list N seed | request '{"energy":0.8,"glow":0.6,"pace":0.7}']
//   -> whole deco "worlds" inside one theme (hellgate), generated from a section's REQUEST instead of picked by hand.
//   Evgeni 2026-11-30: "create like 20 variations now all around the same hellish theme ... there is some relations after
//   the pace of patterns, how glowy, compared to the vibe of the song. some things the section might need to 'request'".
//   A request (every field 0..1, all optional):
//     energy  the section's vibe: calm 0 .. inferno 1 -- sets the hell-ladder rung, the sky's value, how many effects and
//             which (calm: cracks, spike glow, breathe; hot: fountains, lava falls, sky pulse, the heat wave)
//     glow    how much light the structures give off (the light layer's opacity and the spike glow)
//     pace    how fast the pattern of light on the blocks moves: slow = one step per 2 beats, a new pattern every 4 bars,
//             calm patterns (breathe, big chess, rows swapping, rise); fast = a step per beat, a new pattern every bar,
//             sharp ones (chess, diagonals, up-down; straight stripes left out: "a bit weak")
//     dark    a darker world (obsidian / ash first, a dim sky)
//   It returns a bundle for tools/decochunk.js (world = background scene, material, spikes, saws, holders, props, extras,
//   sky turn / value, rung, motion = the texfx request). The rest -- world, material, hazards, holders, props -- is drawn
//   at random from what fits, seeded, so N requests give N different worlds. variants(n, seed) spreads n requests over the
//   whole energy / glow / pace space (a stratified walk, never two neighbours alike).
"use strict";
const WORLDS = ["lavasea", "rift", "ruins", "cave", "city"];
const MATERIALS = { forge: { dark: 0 }, obsidian: { dark: 1 }, ash: { dark: 1 }, bone: { dark: 0 }, magma: { dark: 0, hot: 1 } };
const SPIKES = ["fire", "crown", "double", "layers", "halo", "ember", "glow", "inner", "core"];
const SAWS = ["sawforge", "cog", "sawnest", "sawcore", "sawglow"];
const HOLDERS = ["brick", "gdchain", "rod", "chain", "rope"];
const PROPS = ["fire", "flame", "skull", "chain", "smoke", "thorns", "lava"];
const CALM_FX = ["cracks", "spikeGlow", "breathe"], HOT_FX = ["fountains", "lava", "skyPulse", "wave"];
const SLOW_PAT = ["breathe", "bigchess", "rowswap", "colswap", "rise", "fall"], FAST_PAT = ["chess", "diagonal", "antidiag", "updown", "colswap"];
function rng(seed) { let s = (seed >>> 0) || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
const pick = (R, a) => a[Math.floor(R() * a.length)];
const picks = (R, a, n) => { const b = a.slice(), o = []; while (o.length < n && b.length) o.push(b.splice(Math.floor(R() * b.length), 1)[0]); return o; };
const clamp = v => Math.max(0, Math.min(1, v));
function request(q = {}, seed = 1) {
  const R = rng(seed * 7919 + 13), e = clamp(q.energy ?? 0.5), glow = clamp(q.glow ?? e), pace = clamp(q.pace ?? e), dark = q.dark ?? (e < 0.3 && R() < 0.6);
  const mats = Object.keys(MATERIALS).filter(m => dark ? MATERIALS[m].dark : !MATERIALS[m].dark || e < 0.5);
  const material = e > 0.8 && !dark && R() < 0.6 ? "magma" : pick(R, mats.length ? mats : Object.keys(MATERIALS));
  const nfx = 1 + Math.round(e * 2.5), hot = Math.round(nfx * e), extras = [...picks(R, HOT_FX, hot), ...picks(R, CALM_FX, nfx - hot)];
  if (glow > 0.6 && !extras.includes("spikeGlow")) extras.push("spikeGlow");
  const pool = pace > 0.5 ? FAST_PAT : SLOW_PAT, styles = picks(R, pool, 3).concat(pace > 0.35 && pace < 0.65 ? picks(R, pace > 0.5 ? SLOW_PAT : FAST_PAT, 1) : []);
  const motion = { style: styles, every: pace > 0.7 ? 1 : pace > 0.35 ? 2 : 4, step: pace > 0.45 ? 1 : 2, opacity: +(0.1 + 0.22 * glow).toFixed(2) };
  return { world: pick(R, WORLDS), material, spikes: pick(R, SPIKES), saws: pick(R, SAWS), holders: pick(R, HOLDERS), backdrop: pick(R, ["a", "b", "c"]),
    props: picks(R, PROPS, 1 + Math.round(R() + e)), extras, sky: { hue: Math.round((R() * 2 - 1) * 25), value: +(-0.35 + 0.47 * e - (dark ? 0.1 : 0)).toFixed(2) },
    rung: Math.max(0, Math.min(4, Math.round(e * 4))), motion, request: { energy: +e.toFixed(2), glow: +glow.toFixed(2), pace: +pace.toFixed(2), dark: !!dark } };
}
// n requests spread over energy x glow x pace: energy walks the ladder in order, glow and pace from a shuffled stratified grid
function variants(n = 20, seed = 1) {
  const R = rng(seed), lv = k => (k + 0.5) / n, gs = picks(R, [...Array(n).keys()], n), ps = picks(R, [...Array(n).keys()], n);
  return [...Array(n).keys()].map(i => { const q = { energy: lv(i), glow: lv(gs[i]), pace: lv(ps[i]) }, b = request(q, seed * 100 + i);
    const vibe = q.energy < 0.25 ? "calm" : q.energy < 0.5 ? "smoulder" : q.energy < 0.75 ? "burning" : "inferno";
    return { id: "w" + (i + 1), name: `${vibe} ${b.material} ${b.world}`, bundle: b,
      idea: `request energy ${b.request.energy}, glow ${b.request.glow}, pace ${b.request.pace}${b.request.dark ? ", dark" : ""}: ${b.material} blocks, ${b.spikes} spikes, ${b.saws} saws on ${b.holders}, ${b.props.join(" + ")}, ${b.extras.join(" + ")}; the light plays ${b.motion.style.join(" / ")} (a step every ${b.motion.step} beat${b.motion.step > 1 ? "s" : ""}, a new one every ${b.motion.every} bar${b.motion.every > 1 ? "s" : ""}); background ${b.world}, hell rung ${b.rung}` }; });
}
module.exports = { request, variants, WORLDS, MATERIALS, SPIKES, SAWS, HOLDERS, PROPS };
if (require.main === module) {
  const [cmd, a, b] = process.argv.slice(2);
  if (cmd === "request") console.log(JSON.stringify(request(JSON.parse(a || "{}"), +b || 1), null, 1));
  else for (const v of variants(+a || 20, +b || 1)) console.log(v.id.padEnd(4), v.name.padEnd(28), v.idea);
}
