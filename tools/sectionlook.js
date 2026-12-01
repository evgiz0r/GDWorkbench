// node tools/sectionlook.js <theme> <kind,kind,...> [--seed N] [--change subtle|medium|bold] [--json]
//   -> each section's look, chosen by the section designer inside the level's theme
//
// THE SECTION LOOK PLAN (Evgeni 2026-11-30: "i want background deco color changes, and general deco changes between the
// sections. all in the theme of the song, keeping proper contrasts"; "i want the designers to have a lot of controls to do
// different patterns/designs/items/colors still fitting the theme"; "if you have many items, instead of splitting all items
// evenly in all sections. each section might have its unique items or deco"; "we will steer how much more to change or to
// add"). knowledge/deco_toolbox.md lists every option; this picks them per section.
//
//   KNOBS (each a list of choices that fit the theme: VARY[theme], overridable per brief)
//     design, effects        the block look (one per energy band, at most 3 a level: structdeco's palette slots)
//     spikes, saws, fire     the hazard dressing (per energy band too)
//     holders                rope / chain / rod / gdchain / brick
//     backdrop               the theme's backdrop option a / b / c (themes without the hell ladder)
//     sky                    a hue shift and a value step on the section's sky, inside the theme's hue family
//     items                  the theme's props AND the deco extras (cracks, lava falls, fountains, spike glow, the heat wave,
//                            the breathing light, the sky pulse): each section gets ITS OWN signature items, the rest of the
//                            level does not use them; only `shared` (default: fill, the empty-view towers) runs everywhere
//   CONTROLS (brief.sectionLook, or the opts here)
//     seed                   another roll of the same rules
//     change                 subtle | medium | bold: how far sections move apart (hue shift, how many knobs change between
//                            neighbours, how many signature items a section takes) -- his steering knob
//     vary: {knob: [...]}    the choices a knob may take (narrow it to keep it, widen it for more)
//     lock: ["design", ...]  knobs that stay the same all level
//     shared: [...]          items every section has
//     sections: {i: {...}}   any knob fixed for one section (the designer's hand)
//   Energy: by section kind (drop 1 ... break 0.2) or opts.energy[i]; a high-energy section gets the hotter look, more items
//   and a brighter sky step. Contrast: the sky stays darker than the blocks' rims and glow by a margin (checked here; a sky
//   too close is stepped down, never the gameplay colours).
// As a module: plan({theme, kinds, energy?, seed?, change?, vary?, lock?, shared?, sections?}) -> {sections: [...], notes}
//   apply(spec, plan, {cols}) -> the spec's structures.sections and decochunk.sections filled in (tools/decochunk.js, typebuild).
"use strict";

const ENERGY = { drop: 1, build: 0.75, ride: 0.65, groove: 0.55, entry: 0.4, calm: 0.3, outro: 0.3, break: 0.2 };
// what fits each theme (names from tools/structdesign.js, spikedesign.js, connect.js, themeprops.js, lavafall / decochunk)
const BASE_VARY = {
  design: ["layered", "inner base", "nested frames", "corner brackets", "inner diamond", "outline"],
  effects: [["depth"], ["depth", "bevel"], ["long depth"], ["bevel"]],
  spikes: ["glow", "halo", "inner", "layers", "double", "core"],
  saws: ["sawcore", "sawglow", "sawnest", "cog"],
  holders: ["chain", "rope", "rod", "gdchain"],
  backdrop: ["a", "b", "c"],
  fire: [0],
  props: [],
  extras: ["spikeGlow", "breathe", "wave", "skyPulse", "cracks"],
};
const VARY = {
  hellgate: { design: ["layered", "inner base", "nested frames", "corner brackets"], effects: [["depth"], ["depth", "bevel"], ["long depth"]], pal: [null, "charred"],
    spikes: ["ember", "fire", "layers", "crown", "glow"], saws: ["sawforge", "sawcore", "sawglow"], holders: ["brick", "chain", "gdchain"],
    fire: [0, 3, 2], props: ["fire", "skull", "smoke", "lava", "chain", "flame", "thorns"],
    extras: ["cracks", "lava", "fountains", "spikeGlow", "wave", "breathe", "skyPulse"] },
  frost: { design: ["inner base", "layered", "inner diamond", "outline"], effects: [["bevel"], ["depth"], ["depth", "bevel"]],
    spikes: ["inner", "crystals", "glow", "halo"], saws: ["sawglow", "sawcore"], holders: ["rope", "chain"],
    extras: ["cracks", "spikeGlow", "breathe", "skyPulse", "wave"] },
  toxic: { design: ["nested frames", "inner base", "corner brackets"], effects: [["depth"], ["long depth"]],
    spikes: ["core", "glow", "double", "layers"], saws: ["sawnest", "sawcore"], holders: ["rod", "chain"],
    extras: ["cracks", "lava", "spikeGlow", "wave", "breathe", "skyPulse"] },
  void: { design: ["corner brackets", "outline", "nested frames"], effects: [["long depth"], ["depth"]],
    spikes: ["halo", "ring", "glow"], saws: ["sawcore", "sawglow"], holders: ["gdchain", "rod"],
    extras: ["spikeGlow", "breathe", "skyPulse", "wave"] },
  temple: { design: ["inner diamond", "nested frames", "layered"], effects: [["depth", "bevel"], ["bevel"]],
    spikes: ["crown", "nested", "glow"], saws: ["cog", "sawforge"], holders: ["chain", "brick"],
    extras: ["spikeGlow", "breathe", "wave", "skyPulse", "cracks"] },
};
// A material's texture colour (pal.inline) stands 20+ L* off its body (pal.base): obsidian's veins were [72,22,16] on [42,14,12]
// and ash's cracks [90,50,40] on [112,100,98] -- both read as plain blocks (Evgeni 2026-12-01, ThumperJumper v3: "many blocks
// with no deco"; tools/blockpattern.js; tests/sectionlook.js checks every material).
// MATERIALS (Evgeni 2026-11-30 on the first "new world": "what is different? a bit different pulses but thats nothing. i want
// complete different texture on the blocks, slightly different spike design, slightly different glow/block design, different
// deco ... different effects on the blocks"): a material is the whole surface of a section's blocks -- palette, design, 3D,
// a light style on the blocks, a block effect -- so two sections read as two places, not one brick in two shades. Each
// stays in its theme's family (hot accents for hell). Used by change "new" (one per section, in turn) and by name in
// `sections[i].material`.
// motion: the patterns the light on the material plays, in turn every 2 bars (scenes/decochunk.js `texfx` PATTERNS; Evgeni: "can do many variances of those and probably all ok"; Evgeni 2026-11-30: "only ash wastes has patterns
// moving on the blocks" -- the heat wave adds orange light, which shows only on a grey material)
const MATERIALS = {
  hellgate: {
    forge:    { motion: ["updown", "bigchess", "diagonal", "rise"], texture: "tiles", note: "fire brick: warm red-orange body, hot rim, layered", pal: null, design: "layered", effects: ["depth"], glow: null, fx: ["light"] },
    // DARK materials (dark: true) go to the calm sections first (Evgeni 2026-11-30: "dark at times ... if the song is calmer we
    // can dim the mood for a bit"); the level stays "mostly orange/red/yellow", so no material leaves the warm family but `away`.
    obsidian: { motion: ["chess", "antidiag", "rowswap", "fall"], dark: true, warm: true, texture: "diagonal", note: "black-red glass with magma veins, thin hot outline, deep 3D", design: "outline", effects: ["long depth"], glow: "inner rim", fx: ["cracks"],
      pal: { base: [42, 14, 12], deep: [24, 8, 6], inner: [255, 96, 40], line: [255, 84, 60], inline: [168, 46, 18], glow: [255, 90, 40], hi: [255, 170, 130], shadow: [30, 8, 6], detail: [255, 200, 170], core: [255, 120, 60] } },
    ash:      { motion: ["breathe", "bigchess", "rise", "colswap"], dark: true, grey: true, texture: "hatch", note: "charcoal ash stone, grey edges, bevelled frames, embers on top", design: "nested frames", effects: ["bevel"], glow: "top light", fx: [],
      pal: { base: [112, 100, 98], deep: [74, 66, 66], inner: [255, 140, 60], line: [176, 170, 172], inline: [44, 34, 32], glow: [255, 150, 80], hi: [255, 220, 190], shadow: [40, 30, 28], detail: [255, 230, 210], core: [255, 160, 90] } },
    bone:     { motion: ["breathe", "colswap", "updown", "chess"], dark: true, grey: true, texture: "inlay", note: "pale bone with little skulls and flames drawn in, lamps inside", design: "drawn", effects: ["depth", "bevel"], glow: "lamps", fx: [],
      pal: { base: [176, 150, 118], deep: [122, 98, 72], inner: [255, 120, 40], line: [250, 236, 204], inline: [100, 62, 42], glow: [255, 140, 60], hi: [255, 240, 200], shadow: [70, 50, 36], detail: [255, 245, 220], core: [255, 150, 70] } },
    magma:    { motion: ["rise", "diagonal", "bigchess", "antidiag"], texture: "inlay", note: "molten gold-orange, glowing diamonds, a breathing light", design: "inner diamond", effects: ["depth"], glow: "neon", fx: ["breathe"],
      pal: { base: [196, 86, 22], deep: [136, 48, 12], inner: [255, 232, 130], line: [255, 242, 184], inline: [112, 32, 12], glow: [255, 210, 90], hi: [255, 250, 210], shadow: [80, 20, 8], detail: [255, 250, 220], core: [255, 225, 120] } },
    // AWAY materials leave the theme for one playful section (Evgeni 2026-11-30: "maybe on someplayful section you can put non
    // hellish theme like the teal or green", keeping the shades of red elsewhere): never in the normal turn; plan() gives one to
    // the most playful section (groove > ride > entry > any calmer one, energy nearest 0.55; never a drop or the opening) and turns that section's sky to `skyHue`.
    jade:     { motion: ["updown", "chess", "bigchess", "rowswap"], away: true, skyHue: 165, texture: "tiles", note: "teal-green jade with mint light: the level's one breath outside hell", design: "inner base", effects: ["depth", "bevel"], glow: "top light", fx: ["breathe"],
      spikes: "crystals", saws: "sawglow", holders: "rope",
      pal: { base: [18, 92, 86], deep: [8, 52, 50], inner: [120, 255, 200], line: [150, 255, 215], inline: [6, 36, 34], glow: [90, 255, 190], hi: [200, 255, 235], shadow: [6, 30, 30], detail: [225, 255, 240], core: [140, 255, 210] } },
  },
};
const MAT_AWAY = (theme, name) => { const M = materialsOf(theme); return !!(M && M[name] && M[name].away); };
function materialsOf(theme) { return MATERIALS[typeof theme === "string" ? theme : (theme && theme.name) || "hellgate"] || null; }
// how far sections move apart (his steering knob)
const CHANGE = {
  subtle: { hue: 6, value: 0.06, flip: 1, sig: 1, looks: 2 },
  medium: { hue: 14, value: 0.12, flip: 2, sig: 2, looks: 3 },
  bold:   { hue: 24, value: 0.2, flip: 4, sig: 3, looks: 4, perSection: true },
  // NEW WORLD (Evgeni 2026-11-30: "completely changing the textures on the structures, different spike designs, different
  // things in the background ... between the sections, its from the same controls but new feels"): every section a look of
  // its own from the WHOLE catalogue (the theme's list and the general one), a block palette of the theme's family per
  // section, never a design / spike / saw / backdrop used before while unused ones remain, the hell ladder's whole range
  new:    { hue: 20, value: 0.28, flip: 5, sig: 3, looks: 8, perSection: true, wide: true },
};
const DIM = 0.35;   // how far a calm section's sky value drops
const LOOK_KNOBS = ["design", "effects", "spikes", "saws", "fire"];       // per energy band
const WIDE = ["design", "effects", "spikes", "saws", "holders", "backdrop"];   // the knobs "new" draws from the whole catalogue
const SECTION_KNOBS = ["holders", "backdrop"];                             // per section

function rng(seed) { let s = (seed >>> 0) || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
const pick = (R, a) => a[Math.floor(R() * a.length)];
const shuffle = (R, a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

function varyOf(theme, over = {}) {
  const T = typeof theme === "string" ? theme : (theme && theme.name) || "hellgate", base = Object.assign({}, BASE_VARY, VARY[T] || {});
  if (!VARY[T] || !VARY[T].props) { try { base.props = require("./designthemes.js").THEMES[T].props || base.props; } catch (e) {} }
  return Object.assign(base, over);
}

function plan(o = {}) {
  const kinds = o.kinds || [], n = kinds.length, R = rng(o.seed || 1), C0 = CHANGE[o.change || "medium"] || CHANGE.medium;
  const C = C0.wide ? Object.assign({}, C0, { looks: Math.max(1, n) }) : C0;   // new: exactly one look per section, none wasted
  const V = varyOf(o.theme, o.vary);
  if (C.wide) for (const k of WIDE) { const all = [...(V[k] || []), ...(BASE_VARY[k] || [])]; V[k] = all.filter((v, i) => all.findIndex(w => same(w, v)) === i); }
  const ST = {}, lock = new Set(o.lock || []), shared = o.shared || ["fill"], notes = [];
  const energy = kinds.map((k, i) => o.energy && o.energy[i] != null ? o.energy[i] : ENERGY[k] ?? 0.5);
  // DIM: a calm stretch of the song (a break / calm section, or the quietest ones by measured energy) gets a darker sky and,
  // with materials, a dark material; never the opening, and at most a third of the level (o.dim === false = off)
  const dimSet = new Set(o.dim === false ? [] : energy.map((e, i) => [e, i]).filter(([e, i]) => i > 0 && (e <= 0.3 || /^(break|calm)$/.test(kinds[i]))).sort((a, b) => a[0] - b[0]).slice(0, Math.max(1, Math.floor(n / 3))).map(x => x[1]));
  const dimAt = i => dimSet.has(i);
  // energy bands -> block looks: at most C.looks, hottest band = the drop look
  const band = e => C.looks <= 1 ? 0 : C.looks === 2 ? (e >= 0.6 ? 1 : 0) : (e >= 0.75 ? 2 : e >= 0.45 ? 1 : 0);
  // bold: every section its own look (the hottest section the hottest one), up to C.looks, then they repeat in turn
  const rank = energy.map((e, i) => i).sort((a, b) => energy[a] - energy[b] || a - b), slotOf = i => C.perSection ? Math.min(C.looks - 1, Math.floor(rank.indexOf(i) * C.looks / Math.max(1, n))) : band(energy[i]);
  const looks = [];
  for (let b = 0; b < C.looks; b++) { const L = {};
    for (const k of LOOK_KNOBS) { const opts = V[k] || []; if (!opts.length) continue;
      if (lock.has(k) || (b === 0 && !C.wide)) { L[k] = opts[0]; continue; }
      const prev = looks.map(x => x[k]), fresh = opts.filter(v => !prev.some(p => same(p, v)));
      L[k] = fresh.length ? pick(R, fresh) : pick(R, opts); }
    if (b === C.looks - 1 && V.fire && V.fire.length > 1 && !lock.has("fire")) L.fire = V.fire[V.fire.length - 1];   // the hottest band burns spikes
    looks.push(L); }
  // signature items: each section its own, from the theme's props + extras; none shared but `shared`
  const pool = shuffle(R, [...(V.props || []).map(p => "prop:" + p), ...(V.extras || []).filter(x => !shared.includes(x)).map(x => "fx:" + x)]);
  const order = energy.map((e, i) => i).sort((a, b) => energy[b] - energy[a]);   // the hottest section picks first
  const sig = Array.from({ length: n }, () => []), owner = {};
  for (const i of order) { const want = Math.max(1, Math.round(C.sig * (0.6 + energy[i] * 0.6)));
    for (const it of pool) { if (sig[i].length >= want) break; if (owner[it] != null) continue;
      // a breathing light / sky pulse is calm-ish: keep the loud items (lava, fountains, wave, fire props) for hot sections
      const loud = /fountains|lava|wave|prop:fire|prop:flame/.test(it); if (loud && energy[i] < 0.45 && pool.some(x => owner[x] == null && !/fountains|lava|wave|prop:fire|prop:flame/.test(x))) continue;
      sig[i].push(it); owner[it] = i; } }
  // more sections than items: reuse the item whose owner is farthest away
  for (let i = 0; i < n; i++) if (!sig[i].length) { const it = pool.slice().sort((a, b) => Math.abs((owner[b] ?? -99) - i) - Math.abs((owner[a] ?? -99) - i))[0]; if (it) sig[i].push(it); }
  const sections = [];
  for (let i = 0; i < n; i++) {
    const e = energy[i], slot = slotOf(i), L = looks[Math.min(slot, looks.length - 1)], s = Object.assign({ i, kind: kinds[i], energy: +e.toFixed(2), look: slot }, L);
    // the same look as the section before (one energy band): from medium up its hazards still change
    const MAT = C.wide && !lock.has("material") ? materialsOf(o.theme) : null;
    if (MAT) {   // a whole material per section, in a shuffled order that starts from the theme's own (forge) and never repeats until all are used
      ST.matOrder = ST.matOrder || ([Object.keys(MAT)[0], ...shuffle(R, Object.keys(MAT).slice(1).filter(k => !MAT[k].away))]);
      if (ST.awayAt == null) { const away = Object.keys(MAT).filter(k => MAT[k].away);
        // only a SMALL PLAYFUL section goes away (Evgeni 2026-11-30: "in the small playful sections, we can do some nonhellish
        // colors. but all the level is mostly orange/red/yellow"): groove / ride / entry, not the opening, not the hottest, and
        // (with o.lens) no longer than the median section and under a fifth of the level
        const L = o.lens, tot = L ? L.reduce((a, b) => a + b, 0) : 0, med = L ? L.slice().sort((a, b) => a - b)[Math.floor((L.length - 1) / 2)] : 0;
        const rank = { groove: 3, ride: 2, entry: 1 }, cand = kinds.map((k, j) => [rank[k] || 0, -Math.abs(energy[j] - 0.55), j]).filter(c => c[0] > 0 && c[2] > 0 && energy[c[2]] < 0.9 && !dimAt(c[2]) && (!L || (L[c[2]] <= med && L[c[2]] <= tot / 5))).sort((a, b) => b[0] - a[0] || b[1] - a[1]);
        ST.awayAt = o.away !== false && away.length && cand.length && n >= 3 ? cand[0][2] : -1; ST.awayMat = away[0]; }
      // dim sections take the dark materials first, the rest the warm ones, each list in its own turn
      // PALETTE (Evgeni 2026-11-30: "mostly orange/red/yellow, darker in calm parts"; the ThroughHell thread 2026-12-01: grey ash
      // and pale bone only in calm sub-sections): grey materials only where the plan dims, warm ones (obsidian too) elsewhere
      const dark = ST.matOrder.filter(k => MAT[k].dark), warm = ST.matOrder.filter(k => !MAT[k].dark || (MAT[k].warm && !MAT[k].grey));
      const dimN = kinds.slice(0, i).filter((k, j) => dimAt(j)).length, warmN = i - dimN - (ST.awayAt >= 0 && i > ST.awayAt ? 1 : 0);
      const turn = dimAt(i) && dark.length ? dark[dimN % dark.length] : warm.length ? warm[warmN % warm.length] : ST.matOrder[i % ST.matOrder.length];
      const name = (o.sections && o.sections[i] && o.sections[i].material) || (i === ST.awayAt ? ST.awayMat : turn), M = MAT[name];
      Object.assign(s, { material: name, texture: M.texture, design: M.design, effects: M.effects, pal: M.pal || null, glowStyle: M.glow, matFx: M.fx });
    } else if (C.wide && V.pal && V.pal.length > 1 && !lock.has("pal")) s.pal = V.pal[i % V.pal.length];   // the theme's block palettes in turn
    if (C.wide && i && !lock.has("spikes")) { const fresh = (V.spikes || []).filter(v => !sections.some(q => q.spikes === v)); if (fresh.length && sections.some(q => q.spikes === s.spikes)) s.spikes = pick(R, fresh); }
    if (i && sections[i - 1].look === slot && C.flip >= 2 && !lock.has("spikes")) { const alt = (V.spikes || []).filter(v => v !== sections[i - 1].spikes); if (alt.length) s.spikes = pick(R, alt); }
    for (const k of SECTION_KNOBS) { const opts = V[k] || []; if (!opts.length) continue;
      const used = C.wide ? sections.map(q => q[k]) : sections.length ? [sections[i - 1][k]] : [], fresh = opts.filter(v => !used.some(u => same(u, v)));
      s[k] = lock.has(k) ? opts[0] : pick(R, fresh.length ? fresh : opts.filter(v => !sections.length || !same(v, sections[i - 1][k])).concat(opts.length === 1 ? opts : [])); }
    // the sky: a hue shift and a value step inside the theme's family, alternating so neighbours differ, hotter = brighter
    const dir = i % 2 ? -1 : 1;
    s.sky = { hue: lock.has("sky") ? 0 : Math.round(dir * C.hue * (0.5 + R() * 0.5)), value: lock.has("sky") ? 0 : +((e - 0.5) * 2 * C.value).toFixed(3) };
    if (dimAt(i) && !lock.has("sky")) { s.dim = true; s.sky.value = Math.min(s.sky.value, -DIM); }   // a calmer stretch: the mood dims
    if (s.material && MAT_AWAY(o.theme, s.material)) { const M = materialsOf(o.theme)[s.material]; s.sky.hue = M.skyHue || s.sky.hue;
      for (const k of ["spikes", "saws", "holders"]) if (M[k] && !lock.has(k) && !sections.some(q => q[k] === M[k])) s[k] = M[k];
      s.away = true; }
    s.props = sig[i].filter(x => x.startsWith("prop:")).map(x => x.slice(5));
    if (s.away) s.props = s.props.filter(p => !["fire", "lava", "skull", "smoke", "flame"].includes(p));   // no hell props in the one section outside hell
    s.extras = [...new Set([...shared, ...sig[i].filter(x => x.startsWith("fx:")).map(x => x.slice(3))])];
    if (s.away) s.extras = s.extras.filter(x => !["cracks", "lava", "fountains"].includes(x));   // hell's lava extras stay in hell
    if (s.matFx) for (const x of s.matFx) if (!s.extras.includes(x)) s.extras.push(x);   // the material's own block effect
    if (s.glowStyle) s.extras.push("glow:" + s.glowStyle);
    if (s.extras.includes("breathe") && !s.extras.includes("light")) s.extras.push("light");
    // WORLDS (Evgeni 2026-12-01, ThumperJumper v3 and ThroughHell v5.12: "why the deco is so dim, no effects like i saw in the
    // deco"; "why jumper also in video [no] deco on the ground like in the styles we saw"): the showcase worlds (decochunk K-O,
    // W1-W20) give EVERY section a whole bundle -- the light on the blocks, its moving pattern, two to four effects (lava,
    // fountains, breathe, cracks, spike glow, sky pulse, heat wave), props -- while a "new" plan gave a section one item and a
    // glow. Now a new plan asks tools/worldgen.js for the section's world from its request (energy = the song's loudness there,
    // glow and pace follow it, dark = dimmed) and keeps the material picked above: the same richness as the worlds he saw.
    if (C.wide && MAT && o.worlds !== false) { const W = require("./worldgen.js").request({ energy: e, glow: Math.max(0.45, e), pace: e, dark: !!s.dim }, (o.seed || 1) * 31 + i);
      let ex = W.extras; if (s.away) ex = ex.filter(x => !["cracks", "lava", "fountains"].includes(x));
      s.extras = [...new Set(["light", ...s.extras, ...ex])];
      const Mm = materialsOf(o.theme)[s.material] || {};
      s.motion = Object.assign({}, W.motion, Mm.motion ? { style: Mm.motion } : {});
      if (!s.props.length && !s.away) s.props = W.props; s.world = W.world; }
    Object.assign(s, (o.sections || {})[i] || {});
    sections.push(s); }
  // wide: the away section's own hazards may have been taken by a later look; give the later one an unused option
  if (C.wide) for (const k of ["spikes", "saws", "holders"]) { if (lock.has(k)) continue; const opts = [...new Set([...(V[k] || []), ...(BASE_VARY[k] || [])])];
    sections.forEach((s, i) => { if (s.away || (o.sections && o.sections[i] && o.sections[i][k] !== undefined) || !sections.some((q, j) => j !== i && q[k] === s[k] && (q.away || j < i))) return;
      const free = opts.filter(v => !sections.some(q => q[k] === v)); if (free.length) s[k] = pick(R, free); }); }
  // neighbours must differ in at least C.flip knobs (sky and items always differ; count the rest)
  for (let i = 1; i < n; i++) { const a = sections[i - 1], b = sections[i];
    const diff = [...LOOK_KNOBS, ...SECTION_KNOBS].filter(k => !same(a[k], b[k])).length;
    if (diff < C.flip) notes.push(`s${i}: only ${diff} knob(s) differ from s${i - 1} (wanted ${C.flip}): items and sky carry the change`); }
  return { theme: typeof o.theme === "string" ? o.theme : (o.theme && o.theme.name), change: o.change || "medium", seed: o.seed || 1, sections, notes };
}

// OFF PALETTE: a grey or pale material (ash, bone) in a section the plan did not dim (a loud one), or any material that
// leaves the theme outside the one away section -> issues (rules.js "off palette" reads a level's spec.sectionLook)
function offPalette(sections, theme = "hellgate") {
  const M = materialsOf(theme) || {}, out = [];
  (sections || []).forEach((s, i) => { const m = M[s.material]; if (!m) return;
    if (m.grey && !s.dim) out.push(`s${i} (${s.kind || "?"}, energy ${s.energy}): ${s.material} is grey / pale in a loud part: warm materials there (forge, magma, obsidian)`);
    if (m.away && !s.away) out.push(`s${i}: ${s.material} leaves the theme outside a playful section`); });
  return out;
}
// contrast: the sky must sit below the blocks' rims and glow by a margin (luma 0-255); returns the sky stepped down if not
const luma = c => 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2];
function contrast(sky, pal, margin = 70) {
  const top = Math.min(...["line", "glow", "core"].map(k => pal[k]).filter(Boolean).map(luma)), out = { bg: sky.bg.slice(), ground: sky.ground.slice() };
  let steps = 0; while (luma(out.bg) > top - margin && steps < 20) { out.bg = out.bg.map(v => Math.round(v * 0.9)); out.ground = out.ground.map(v => Math.round(v * 0.9)); steps++; }
  return { sky: out, steps, ok: luma(out.bg) <= top - margin, gap: Math.round(top - luma(out.bg)) };
}
const PC = () => require("./palettecheck.js");
function shiftSky(sky, dh, dv) {
  const P = PC(), f = c => { const [h, s, v] = P.hsv(c); return P.rgbOf((h + dh + 360) % 360, s, Math.max(0.04, Math.min(1, v * (1 + dv)))); };
  return { bg: f(sky.bg), ground: f(sky.ground) };
}

// put a plan on a spec: spec.structures.sections[i] (from = block column) get the section knobs, their sky shifted and
// contrast-checked; spec.decochunk.sections get [x0, x1] in units with each section's extras (tools/scenes/decochunk.js)
function apply(spec, P, opts = {}) {
  const S = spec.structures && spec.structures.sections; if (!S || !S.length) throw new Error("sectionlook.apply: the spec has no structures.sections");
  const B = require("./blockdesigns.js"), notes = [], dc = [];
  const end = opts.endCol || Math.max(...(spec.sectionsInfo || []).map(s => s.to || 0), S[S.length - 1].from + 60);
  S.forEach((sec, i) => { const p = P.sections[Math.min(i, P.sections.length - 1)];
    for (const k of ["design", "texture", "effects", "spikes", "saws", "holders", "backdrop", "fire"]) if (p[k] !== undefined) sec[k] = p[k];
    if (p.props) sec.props = p.props;
    if (p.pal) { const P2 = typeof p.pal === "object" ? p.pal : B.PAL[p.pal]; if (P2) sec.pal = P2; }
    if (sec.rung != null && p.energy != null) sec.rung = Math.max(0, Math.min(4, Math.round(p.energy * 4)));
    const pal = typeof sec.pal === "object" ? sec.pal : B.PAL[sec.pal] || B.PAL.fire;   // (a "new" plan's own palette is set above)
    if (sec.skies && sec.skies[sec.sky || 0]) { const sk = shiftSky(sec.skies[sec.sky || 0], p.sky.hue, p.sky.value), c = contrast(sk, pal);
      sec.skies = [c.sky]; sec.sky = 0; if (sec.hue != null) sec.hue = (sec.hue + p.sky.hue + 360) % 360;
      notes.push(`s${i}: sky ${p.sky.hue >= 0 ? "+" : ""}${p.sky.hue} deg, value ${p.sky.value >= 0 ? "+" : ""}${p.sky.value}; contrast gap ${c.gap}${c.steps ? ` (sky stepped down ${c.steps}x)` : ""}`); }
    const x0 = sec.from * 30, x1 = (i + 1 < S.length ? S[i + 1].from : end) * 30;
    dc.push(Object.assign({ x0, x1, extras: p.extras }, p.motion ? { motion: p.motion } : {})); });
  spec.decochunk = Object.assign({}, spec.decochunk || {}, { sections: dc });
  // a world plan: one continuous background, the hottest section's world (one world from top to bottom, tools/bgseam.js); it
  // replaces the filler towers, as the showcase worlds do
  const hot = P.sections.filter(p => p.world).sort((a, b) => b.energy - a.energy)[0];
  if (hot && spec.structures.sky && spec.structures.sky.continuous && !spec.structures.sky.scene && opts.world !== false) {
    spec.structures.sky = Object.assign({}, spec.structures.sky, { scene: hot.world }); spec.decochunk.fill = false;
    dc.forEach(q => { q.extras = q.extras.filter(x => x !== "fill"); }); notes.push(`background: the ${hot.world} world all through (the loudest section's)`); }
  spec.sectionLook = { theme: P.theme, change: P.change, seed: P.seed, sections: P.sections.map(p => ({ kind: p.kind, energy: p.energy, design: p.design, effects: p.effects, spikes: p.spikes, saws: p.saws, holders: p.holders, props: p.props, extras: p.extras, sky: p.sky, material: p.material || null, dim: !!p.dim, away: !!p.away, world: p.world || null, motion: p.motion || null })) };
  return { spec, notes };
}

// energy per section from the song: the mean bar loudness over each [t0, t1] (song seconds), as a rank in the level (0.15 ..
// 1), so the loudest section is the hottest whatever the song's level; null without measured notes (knowledge/song_notes)
function energyOf(song, ranges) {
  let bars; try { bars = require("./sections.js").load(song).music.bars; } catch (e) { return null; }
  const m = ranges.map(([a, b]) => { const in_ = bars.filter(x => x.t >= a && x.t < b); return in_.length ? in_.reduce((s, x) => s + x.intensity, 0) / in_.length : 0; });
  const lo = Math.min(...m), hi = Math.max(...m);
  return m.map(v => +(hi > lo ? 0.15 + 0.85 * (v - lo) / (hi - lo) : 0.5).toFixed(2));
}
// a typebuild spec's sections as song ranges (spec.sectionsInfo beats, spec.grid, spec.offset)
function rangesOf(spec) {
  const I = spec.sectionsInfo || [], P = 60 / ((spec.grid || {}).bpm || 120), off = spec.offset || 0;
  return I.map((s, i) => [off + (s.beat - 1) * P, off + ((I[i + 1] ? I[i + 1].beat : s.beat + 64) - 1) * P]);
}

// one line per section, for reports and the showcase page
function describe(P) {
  return P.sections.map(s => `s${s.i} ${s.kind} (energy ${s.energy}): ${s.material ? s.material + " blocks (" + s.design + (s.glowStyle ? ", " + s.glowStyle : "") + ")" : (s.pal ? s.pal + " blocks, " : "") + s.design}, ${[].concat(s.effects).join(" + ")}; spikes ${s.spikes}, saws ${s.saws}, holders ${s.holders}` +
    `${s.dim ? "; DIM" : ""}${s.away ? "; AWAY" : ""}; items ${[...s.props.map(p => p), ...s.extras.filter(x => x !== "fill" && x !== "light")].join(", ") || "none"}; sky ${s.sky.hue >= 0 ? "+" : ""}${s.sky.hue} deg`);
}


// SUB-SECTIONS (Evgeni 2026-12-01 on ThroughHell v5.11: "even more changes every smaller section, and with the full new deco
// options"): each structure section cut every `bars` bars (4 = a phrase, where RobTop changes colour; 2 works too), each cut
// snapped within `snap` columns to where the fewest structures cross it, so the plan sees one
// look per sub-section. Only the deco plan changes: spec.structures.sections gets the extra entries (copies of the section
// they cut, with their own from), the gameplay and spec.sectionsInfo stay as they are. Returns {kinds, ranges, lens} for
// plan() / energyOf(): kinds from the gameplay section each piece sits in, ranges in song seconds. Pieces under `min`
// columns are merged into the one before.
function subsections(spec, bars = 4, min = 12, snap = 12) {
  const S = spec.structures && spec.structures.sections, I = spec.sectionsInfo || []; if (!S || !S.length || !I.length) return null;
  const P = 60 / ((spec.grid || {}).bpm || 120), off = spec.offset || 0, last = I[I.length - 1];
  // col <-> beat, piecewise linear through every gameplay section's start (speed portals change the columns per beat)
  const pts = I.map(q => [q.from, q.beat]); const cpb = (last.to - last.from) / Math.max(1, (I.length > 1 ? (last.beat - I[I.length - 2].beat) * (last.to - last.from) / Math.max(1, I[I.length - 1].from - I[I.length - 2].from) : 64));
  pts.push([last.to, last.beat + (last.to - last.from) / Math.max(0.01, cpb)]);
  const colOf = b => { for (let k = 0; k + 1 < pts.length; k++) { const [c0, b0] = pts[k], [c1, b1] = pts[k + 1]; if (b <= b1 || k + 2 === pts.length) return c0 + (c1 - c0) * (b - b0) / Math.max(0.01, b1 - b0); } return pts[0][0]; };
  const beatOf = c => { for (let k = 0; k + 1 < pts.length; k++) { const [c0, b0] = pts[k], [c1, b1] = pts[k + 1]; if (c <= c1 || k + 2 === pts.length) return b0 + (b1 - b0) * (c - c0) / Math.max(0.01, c1 - c0); } return pts[0][1]; };
  // snap (the ThroughHell thread, from Evgeni's "merging of sections in color of the structures"): each cut moves within
  // +-snap columns to where the fewest structures cross it (rows with a block on both sides of the cut), nearest first
  const cells = new Set(); for (const o of spec.objects || []) if (Array.isArray(o) && o[0] === "block") { const w = (o[3] && o[3].w) || 1, h = (o[3] && o[3].h) || 1; for (let a = 0; a < w; a++) for (let b = 0; b < h; b++) cells.add((o[1] + a) + "," + (o[2] + b)); }
  const rows = [...new Set([...cells].map(k => +k.split(",")[1]))], cross = c => rows.reduce((n, r) => n + (cells.has((c - 1) + "," + r) && cells.has(c + "," + r) ? 1 : 0), 0);
  const snapTo = (c, lo, hi) => { let best = c, bc = Infinity; for (let d = 0; d <= snap; d++) for (const x of d ? [c - d, c + d] : [c]) { if (x <= lo || x >= hi) continue; const k = cross(x); if (k < bc) { bc = k; best = x; } } return best; };
  const end = last.to, out = [], step = 4 * bars;
  S.forEach((sec, i) => { const a = sec.from, b = i + 1 < S.length ? S[i + 1].from : end; out.push(sec);
    for (let beat = Math.ceil((beatOf(a) - 1) / step) * step + 1; ; beat += step) { const c0 = Math.round(colOf(beat)); if (c0 >= b - min) break; const c = snapTo(c0, out[out.length - 1].from + min, b - min); if (c <= out[out.length - 1].from + min) continue;
      out.push(Object.assign(JSON.parse(JSON.stringify(sec)), { from: c, sub: true })); } });
  S.splice(0, S.length, ...out);   // in place: callers hold the array
  const kindAt = c => { let q = I[0]; for (const x of I) if (x.from <= c + 4) q = x; return q.kind || "groove"; };   // (structure cuts sit a column or two before the gameplay cut)
  const ranges = out.map((q, i) => [off + (beatOf(q.from) - 1) * P, off + (beatOf(i + 1 < out.length ? out[i + 1].from : end) - 1) * P]);
  return { kinds: out.map(q => kindAt(q.from)), ranges, lens: out.map((q, i) => (i + 1 < out.length ? out[i + 1].from : end) - q.from), sections: out.length };
}
module.exports = { offPalette, subsections, MATERIALS, materialsOf, plan, apply, describe, energyOf, rangesOf, contrast, shiftSky, varyOf, VARY, BASE_VARY, CHANGE, ENERGY };
if (require.main === module) {
  const a = process.argv.slice(2), arg = k => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : null; };
  const P = plan({ theme: a[0] || "hellgate", kinds: (a[1] || "break,groove,build,drop").split(","), seed: +(arg("--seed") || 1), change: arg("--change") || "medium" });
  if (a.includes("--json")) console.log(JSON.stringify(P, null, 1)); else { for (const l of describe(P)) console.log(l); for (const n of P.notes) console.log("   note: " + n); }
}
