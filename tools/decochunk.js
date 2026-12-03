#!/usr/bin/env node
// node tools/decochunk.js build [--only a,b] [--spec specs/X.json] | route | render | page | list
//   --spec: the base level (default specs/44_deco_chunk.json); any built level works, e.g. --spec specs/44_hellgate_short.json --only b
//   -> DECO CHUNK VARIANTS: one 30 s gameplay chunk (GDLM 44 deco chunk, briefs/44_deco_chunk.types.json -> typebuild), the
//      SAME gameplay dressed several ways, so the looks can be compared side by side (Evgeni 2026-11-29: "lets even start on
//      30 second chunk based on all our latest deco ideas, we could have several tries for different patterns/deco/effects and
//      compare"; and "i never saw our latest glow/structure effects/deco on blocks ( skeletons / birds / dunno ) being actually
//      used effectively").
//   route  -> local/decochunk/route.json: the base level's saved route as a run path (livescene places its creatures on it)
//   build  -> per variant: specs/44_deco_chunk_<id>.json (the base spec, its structures / scene changed) and
//             levels/gdlm_44_deco_chunk_<id>.gdlvl through make.js --look (the base build copied first, so the saved route is
//             reused: the gameplay is identical by construction, make.js checks it replays to the end)
//   render [--only a,b] [--fps 30] [--to s: only the first s seconds] -> local/decochunk/videos/<id>.mp4 (tools/video.js: the viewer's game look, its saved route;
//             on a computer with GD the art and the song are in it, in the cloud neither)
//   page   -> local/decochunk/page/index.html + v/<id>.mp4: the clips side by side, played in lockstep, a rating and notes per
//             look (db chunknotes, 📨 send). Publish it as the private artifact (link in local/decochunk/url.txt)
//   list   -> the variants and what each changes
// The extras live in tools/scenes/decochunk.js (spec.decochunk). Everything else is the normal structure deco pass
// (tools/structdeco.js) with its knobs moved. Each variant is one idea; the page puts them side by side (DECOART.md "Deco
// chunk variants").
"use strict";
const fs = require("fs"), path = require("path"), cp = require("child_process");
const ROOT = path.join(__dirname, "..");
// any built level works as the base: --spec specs/X.json (its level is levels/<slug of its name>.gdlvl; --level to name another)
const argv = process.argv.slice(2), argOf = k => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : null; };
const BASE_SPEC = path.resolve(ROOT, argOf("--spec") || "specs/44_deco_chunk.json");
const slugOf = n => n.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");
const BASE_NAME = fs.existsSync(BASE_SPEC) ? JSON.parse(fs.readFileSync(BASE_SPEC, "utf8")).name : "GDLM 44 deco chunk", BASE_SLUG = slugOf(BASE_NAME);
const BASE_LVL = path.resolve(ROOT, argOf("--level") || path.join("levels", BASE_SLUG + ".gdlvl"));
const ROUTE = `local/decochunk/${BASE_SLUG}.route.json`;
const BEST_LIGHT_UNUSED = { where: "outside", width: 6, shape: "round", opacity: 0.5, pattern: "all" };   // his best-rated light (anim lab BASE)

// THE COHERENT BASE (Evgeni 2026-11-30 on round 1: "all bad. the colors are too similar to the ground. the contrasts are too
// strong between some structures. in the middle there is a black bulb. if its mountains it has to be coherent"). Every
// variant but "a" is built on it:
//   - one background for the whole chunk: one horizon and one mountain range running through, no moon (hellsky continuous);
//     the sections only shift its colours, one hue and neighbouring rungs (1-2), never calm smoulder next to inferno
//   - the blocks lifted off the ground: warm mid-dark rock (base / deep) over the near-black ground and near range
//   - no per-section effects (clouds, screen frames: the "city" bars) and no blackout hand-off in the middle (darkHandoff:
//     the black ball); the moments keep only the camera breath
// and, for Hellgate (Evgeni 2026-11-30: "i want hellgate to be energetic a bit more than we do usually. the previous
// iterations with the glow and pulses was a good step in feel. need to make a little less spaces around the map without
// anything"): the hotter rungs (2-3: lava glow on the ground, flame tongues behind the far range, more embers), his best
// light breathing on every 2 beats and the spikes glowing in phase, on every variant (a variant's own decochunk overrides)
// Round 10 (Evgeni 2026-11-30 on the five worlds: "this radiating effect is a bit too much, and it looks messy"): the light
// round the blocks half as wide (6 -> 3) and fainter (0.5 -> 0.3), the breathe peak 0.6 -> 0.35
const BEST_LIGHT0 = { where: "outside", width: 3, shape: "round", opacity: 0.3, pattern: "all" };
// Round 4 (Evgeni 2026-11-30 on round 3: "there are sometimes orthogonal cuts on the background ... if it was smooth it
// would be nice ... maybe can try some small pulses on those mountains" and "some effects in the structure (we have many,
// can do some soft) / we need the structures more vibrant in general"): smooth peaks (hellsky continuous: no flat tops, no
// flame-tongue rectangles, one lava glow), the mountains glowing on every beat (sky.pulse + skyPulse), the rock a step
// brighter and redder, and the glow lab's "inner rim" (light inside every edge) in the structures
const COHERENT = { rungs: [3], hue: 8, sky: { continuous: true, moon: false, pulse: { rgb: [255, 120, 50] } },
  pal: { base: [186, 64, 30], deep: [134, 46, 22], inline: [24, 5, 4] }, fx: [], moments: ["cameraBreath"],
  floor: 4, energy: { light: BEST_LIGHT0, breathe: { per: 4, lo: 0.1, hi: 0.35 }, spikeGlow: true, skyPulse: { per: 4, lo: 0.08, hi: 0.5 },
    wave: { per: 4, rise: 0.12, fall: 0.35, opacity: 0.6 }, fill: true, cracks: true, lava: true, fountains: true }, lights: false };
// Round 5 (Evgeni on round 4: "its a bit too flashy, maybe every strong beat or just somehow slower / the structure is not
// consistent in colour / there is still no movement in the structure (no moving wave, beats, something fiery)"): the sky
// pulse and the breathe only on each bar's first beat, slower; "inner rim" out (it lit small blocks through and left big
// walls dark); a fiery wave rolling through every structure once a bar over one even glow (scene `wave`)
// Round 6 (Evgeni on round 5: "the patterns on the structures are too soft, i dont see them at all, more visible / and still
// there are different colors on the sections / also in some places the background is just squares idk what happens in the
// end / some very empty sections"): one rung for the whole chunk (the sky's shade changed per section); the wave a narrow
// heat streak (its long 1.4 s trail tinted half the screen, so one part of a structure read brighter than the next), under
// the panel seams and resting at 0, the even glow baked into the rock's colour; wider, darker seams (structdesign SW);
// hellsky and the floor run on past the level's end in wide pieces; background towers in every empty view (tools/bgfill.js,
// checked by tools/emptyview.js)
// Round 9 (Evgeni 2026-11-30 on ThroughHell v5.3 in GD: "i still barely see any morement or flashes or pattern doing anything
// on the structures", "our fountian is pretty dim", the background does not pulse as in the showcase): the heat streak and the
// sky pulse twice as strong (0.3 -> 0.6, 0.05-0.2 -> 0.08-0.5), the breathe up to 0.6, the cracks flowing (a hot band down
// every crack every 2 beats) with round joints, the fountains brighter (a white-hot thread, full glow, their glows 3x the size)

// level seconds = song seconds - 27 (the chunk starts at song 27 s; the drop at 40.5 s is level 13.5 s)
const VARIANTS = [
  { id: "a", name: "today", raw: true, idea: "what the pipeline makes now: the hellgate design theme, hell ladder sky, block lights by section, ember spikes, props, brick holders" },
  { id: "f", name: "coherent, energetic", idea: "the base under b-e: one smooth mountain range that glows once a bar, one sky colour all through, bright red rock with clear dark panel seams, a narrow heat streak running through it once a bar, dark towers with glowing windows filling the empty views, his best light breathing slowly with the spikes glowing in phase" },
  { id: "b", name: "pulse every 2 beats", idea: "f with the light, spike glow, mountains and the wave twice as often (every 2 beats) and a bit harder: the most energetic",
    decochunk: { breathe: { per: 2, lo: 0.1, hi: 0.55 }, skyPulse: { per: 2, lo: 0.05, hi: 0.25 }, wave: { per: 2, rise: 0.12, fall: 0.35, opacity: 0.3 } } },
  { id: "c", name: "living hell", idea: "f + creatures: a zombie horde marching on the ledges in the calm part, a dragon strafing the background on the drop, one more fly-by at the end",
    decochunk: { live: { horde: [{ t0: 2, t1: 11, n: 6 }], strafe: [{ t0: 13.5, t1: 17.5 }], flyby: [{ t0: 24, t1: 28 }] } } },
  { id: "d", name: "lit from above", idea: "f with the blocks also lit from above (glow lab 'top light': hot top edge, soft wash, shadow below), the hotter rung all through",
    rung: 3, decochunk: { glow: "top light" } },
  { id: "e", name: "everything", idea: "b's 2-beat pulse + c's creatures",
    decochunk: { breathe: { per: 2, lo: 0.1, hi: 0.55 }, skyPulse: { per: 2, lo: 0.05, hi: 0.25 }, wave: { per: 2, rise: 0.12, fall: 0.35, opacity: 0.3 },
      live: { horde: [{ t0: 2, t1: 11, n: 6 }], strafe: [{ t0: 13.5, t1: 17.5 }], flyby: [{ t0: 24, t1: 28 }] } } },
  // SECTION LOOKS (tools/sectionlook.js; Evgeni 2026-11-30: "background deco color changes, and general deco changes between the
  // sections ... each section might have its unique items or deco ... we will steer how much more to change or to add"): the
  // coherent base, then each section its own block look, hazards, holders, sky shift and signature items, at three amounts
  { id: "g", name: "sections, subtle", look: { change: "subtle", seed: 3 }, idea: "each section a little different: the drop gets its own block look, the other sections share one; one signature item each; the sky shifts a few degrees" },
  { id: "h", name: "sections, medium", look: { change: "medium", seed: 3 }, idea: "three block looks by the song's energy, new spikes where a look repeats, two signature items in the loud sections, a clearer sky shift" },
  { id: "i", name: "sections, bold", look: { change: "bold", seed: 3 }, idea: "every section its own block design, 3D, spikes, saws and holders, up to three signature items each (only the empty-view towers shared), a big sky shift" },
  { id: "j", name: "sections, new world", look: { change: "new", seed: 3 }, idea: "every section a new place: its own block MATERIAL (forge brick, bone with drawings, obsidian with magma veins, charcoal ash, molten magma -- palette, texture, 3D, its own light on the blocks and block effect), the floor changing with it, its own spike and saw design, holders, items and a big sky turn; one playful section leaves hell for teal jade (teal sky, mint hazards)" },
  // FIVE WORLDS (Evgeni 2026-11-30: "i want to see side by side. 5 DIFFERENT ... completely different ... not just color, not
  // just texture, not just different deco, not just different effects ... all together, in a bunch, chosen in some new
  // combination ... i prefer just to see different possible results"): the same stretch five times, each one whole bundle --
  // block material, spikes, saws, holders, props, extras (effects), sky turn / value, backdrop and hell-ladder rung -- all at once
  { id: "k", name: "furnace", bundle: { world: "lavasea", material: "forge", spikes: "fire", saws: "sawforge", holders: "brick", backdrop: "a", props: ["fire", "flame"], extras: ["fountains", "lava", "breathe"], sky: { hue: 0, value: 0.05 }, rung: 3 },
    idea: "fire-brick blocks, burning spikes, forge saws, brick holders, flames on the ledges, lava fountains and a breathing light, the hot red sky; background: a lava sea to the horizon with rock spires" },
  { id: "l", name: "obsidian night", bundle: { world: "rift", material: "obsidian", spikes: "crown", saws: "cog", holders: "gdchain", backdrop: "b", props: ["skull", "chain"], extras: ["cracks", "spikeGlow"], sky: { hue: -12, value: -0.35 }, rung: 1 },
    idea: "black-red glass blocks with magma veins, crowned spikes, cog saws on chains, skulls, glowing cracks, a dim crimson night; background: a starry rift torn by glowing cracks, floating rocks" },
  { id: "m", name: "ash wastes", bundle: { world: "ruins", material: "ash", spikes: "double", saws: "sawnest", holders: "rod", backdrop: "c", props: ["smoke", "thorns"], extras: ["skyPulse", "wave"], sky: { hue: 10, value: -0.15 }, rung: 2 },
    idea: "charcoal ash blocks with bevelled frames, double spikes, nested saws on rods, smoke and thorns, a heat wave through the rock, the sky pulsing; background: broken pillars and arches" },
  { id: "n", name: "bone crypt", bundle: { world: "cave", material: "bone", spikes: "layers", saws: "sawcore", holders: "chain", backdrop: "a", props: ["skull"], extras: ["spikeGlow", "breathe"], sky: { hue: -20, value: -0.05 }, rung: 2 },
    idea: "pale bone blocks with drawings and lamps inside, layered spikes, core saws on chains, skulls, glowing spikes, a deep red sky; background: a cave, stalactites overhead and stalagmites below" },
  { id: "o", name: "molten core", bundle: { world: "city", material: "magma", spikes: "halo", saws: "sawglow", holders: "rope", backdrop: "b", props: ["lava", "flame"], extras: ["lava", "fountains", "wave", "skyPulse"], sky: { hue: 25, value: 0.12 }, rung: 4 },
    idea: "molten gold-orange blocks with neon diamonds, haloed spikes, glowing saws on ropes, lava falls and fountains, an amber sky at the top of the ladder; background: a city of towers with lit windows" },
  // THE SEAM (Evgeni 2026-11-30: "the connecting points need to make not too wierd"): two section looks meeting on the same
  // structures, the 5 s around the first section change, with structdeco's forged joint over the cut
  // SUB-SECTIONS (Evgeni 2026-12-01 on ThroughHell v5.11: "even more changes every smaller section, and with the full new deco
  // options"): a new world every 4 bars (a phrase), not only at the song's cuts
  { id: "q", name: "a new world every 4 bars", look: { change: "new", seed: 3, every: 4 }, idea: "the new-world plan cut every 4 bars inside each section: each phrase its own block material, palette, spikes, saws, holders, items, light motion and sky, by the song's loudness there" },
  { id: "s", name: "a new world every 2 bars", look: { change: "new", seed: 3, every: 2 }, idea: "the new-world plan every 2 bars: about twice as many changes as Q" },
  { id: "r", name: "medium, every 4 bars", look: { change: "medium", seed: 3, every: 4 }, idea: "H (medium) cut every 4 bars: the looks change each phrase but stay in three energy bands" },
  { id: "p", name: "seam: two looks meet", look: { change: "new", seed: 3 }, clip: [5, 10],
    idea: "where the first section hands over to the second: each block dressed in its own section's look, a forged joint (dark band, hot line, rivets) over the cut" },
  // TWENTY WORLDS FROM REQUESTS (Evgeni 2026-11-30: "like 20 variations now all around the same hellish theme ... the pace of
  // patterns, how glowy, compared to the vibe of the song"): tools/worldgen.js turns a section's request (energy, glow, pace)
  // into a whole bundle
  ...require("./worldgen.js").variants(20, 1)
];

function route() {
  const io = require("./io.js"), GD = io.GD, L = io.readGdlvl(BASE_LVL), sol = require("./solutions.js").get(L.levelStr, true);
  if (!sol || !sol.ok) throw new Error("no saved route for the base level: build it first (typebuild --run)");
  const run = GD.run(GD.makeWorld(L.level.objects, L.level.header), sol.events);
  const p = run.path.map(s => ({ x: +s.x.toFixed(1), y: +s.y.toFixed(1), grounded: !!s.grounded }));
  fs.mkdirSync(path.join(ROOT, "local", "decochunk"), { recursive: true });
  fs.writeFileSync(path.join(ROOT, ROUTE), JSON.stringify(p));
  console.log(`route: ${p.length} ticks (${(p.length / 240).toFixed(1)} s), ${run.done ? "clears" : "DOES NOT CLEAR"} -> ${ROUTE}`);
}

const outOf = v => path.join(ROOT, "levels", slugOf(`${BASE_NAME} ${v.id} ${v.name}`) + ".gdlvl");
const VID = path.join(ROOT, "local", "decochunk", "videos");

function render(only, fps, to) {
  fs.mkdirSync(VID, { recursive: true });
  for (const v of VARIANTS) { if (only && !only.includes(v.id)) continue;
    const out = path.join(VID, v.id + ".mp4"), t0 = Date.now();
    cp.execFileSync(process.execPath, [path.join(__dirname, "video.js"), outOf(v), "--fps", String(fps || 30), ...(v.clip ? ["--from", String(v.clip[0]), "--to", String(v.clip[1])] : to ? ["--from", "0", "--to", String(to)] : []), "--out", out], { stdio: "inherit", windowsHide: true });
    console.log(`   ${v.id}: video ${((Date.now() - t0) / 1000).toFixed(0)} s -> ${path.relative(ROOT, out)}`);
  }
}

// a whole world's deco, one part per line (the page folds each on its own: Evgeni 2026-11-30, "let me collapse each deco
// seperatly inside the looks")
const WORLD_NOTE = { lavasea: "a molten sea to the horizon, ripples of light, black rock islands", rift: "a starry sky torn by glowing cracks, rocks floating in front",
  ruins: "broken pillars and arches in front of low hills, rubble below", cave: "a ceiling of stalactites over the play, low stalagmites below", city: "dark towers far back, lower ones in front with lit windows",
  sanctum: "a framed glowing centrepiece every screen, mirrored pillars with crystal caps", storm: "a bank of demonic clouds with lit rims, lightning hanging down",
  crystals: "fans of tall crystals with lit cores, mirrored round the tallest", slices: "the sky in tall lit and dark slices, a chevron row" };
function partsOf(v) {
  const b = v.bundle; if (!b) return null; const M = (require("./sectionlook.js").materialsOf("hellgate") || {})[b.material] || {};
  return [["Blocks", `${b.material}: ${M.note || ""}`], ["Spikes", b.spikes], ["Saws", b.saws], ["Holders", b.holders],
    ["Props", (b.props || []).join(", ") || "none"], ["Effects", [...b.extras, ...(M.fx || []), ...(M.glow ? [M.glow + " light"] : [])].join(", ")],
    ["Sky", `turned ${b.sky.hue >= 0 ? "+" : ""}${b.sky.hue} deg, value ${b.sky.value >= 0 ? "+" : ""}${b.sky.value}, hell rung ${b.rung}`],
    ["Background", b.world ? `${b.world}: ${WORLD_NOTE[b.world] || ""}` : "mountains"],
    ...(b.motion ? [["Light", `${b.motion.style.join(" / ")}, a step every ${b.motion.step} beat(s), a new pattern every ${b.motion.every} bar(s), glow ${b.motion.opacity}`]] : []),
    ...(b.request ? [["Request", `energy ${b.request.energy}, glow ${b.request.glow}, pace ${b.request.pace}${b.request.dark ? ", dark" : ""}`]] : [])].map(([k, t]) => ({ k, t }));
}
function page(only) {
  const io = require("./io.js"), dir = path.resolve(ROOT, argOf("--page") || path.join("local", "decochunk", "page"));
  fs.mkdirSync(path.join(dir, "v"), { recursive: true });
  const sectionsOf = v => { try { const L = JSON.parse(fs.readFileSync(BASE_SPEC.replace(/\.json$/, `_${v.id}.json`), "utf8")).sectionLook; if (!L) return "";
      return " SECTIONS: " + L.sections.map((q, i) => `s${i + 1} ${q.kind} (energy ${q.energy}): ${q.design}, ${[].concat(q.effects).join(" + ")}, spikes ${q.spikes}, holders ${q.holders}, items ${[...q.props, ...q.extras.filter(x => x !== "fill" && x !== "light")].join(" + ") || "the towers only"}, sky ${q.sky.hue >= 0 ? "+" : ""}${q.sky.hue} deg`).join("; ") + "."; } catch (e) { return ""; } };
  const variants = VARIANTS.filter(v => !only || only.includes(v.id)).map(v => { const f = outOf(v); let stats = "";
    try { const L = io.readGdlvl(f); stats = `${L.level.objects.length} objects`; } catch (e) { stats = "not built"; }
    if (fs.existsSync(path.join(VID, v.id + ".mp4"))) fs.copyFileSync(path.join(VID, v.id + ".mp4"), path.join(dir, "v", v.id + ".mp4"));
    return { id: v.id, name: v.name, idea: v.idea + (v.bundle ? "" : sectionsOf(v)), video: `v/${v.id}.mp4`, stats, parts: partsOf(v) }; });
  const looks = variants.length && variants.some(v => VARIANTS.find(x => x.id === v.id).look);
  const data = { at: new Date().toISOString(), variants,
    lead: variants.length && variants.filter(v => VARIANTS.find(x => x.id === v.id).bundle).length >= 5 ? `Five whole worlds on the same opening 5 s of the short Hellgate (${BASE_NAME}): each one a different block material, spikes, saws, holders, props, effects, sky colour and hell-ladder rung, all changed at once. Built only from the options we already have each with its own background: lava sea, starry rift, ruins, cave, city of towers. P: the seam where two section looks meet on the same blocks.${variants.some(v => /^w\d/.test(v.id)) ? " W1-W20: twenty more worlds the generator made from a section's REQUEST (tools/worldgen.js): energy (the vibe: calm to inferno, the hell rung, sky value, which effects), glow (how much light the blocks give) and pace (how fast the light pattern on the blocks steps and changes). Each card shows its request; tell me which requests fit which songs." : ""}` : looks ? `Section looks. The short Hellgate (${BASE_NAME}, 47 s, 4 sections: cube intro, ball, ufo, the 2x ship drop) on the coherent base, then each section dressed by the section designer inside the hellgate theme: its own block design and 3D, spikes, saws, holders, a sky shift and its OWN signature items (props, cracks, lava, fountains, spike glow, the heat wave, the breathing light, the sky pulse), shared only by the empty-view towers. The song's loudness sets each section's energy: the louder, the hotter the look and the more items. F is the base with no section changes (now with the 3D lit, no pure black, whole lava columns). G, H, I are the same rules at three amounts of change; J is a new world per section: a new block texture and palette, spike and saw design, holders, background and items each time. Tell me which amount, and what to add or take away.` : "Round 8. The same 30 s of Hellgate gameplay (song 27-57 s, the drop at 13.5 s here). A is round 1 as it was; F is the base: one designed floor, one smooth sky in one colour all through, glowing cracks through the rock and the floor, lava streams flowing down the rock and lava falls in empty sky behind the gameplay (a bright band runs down every 2 beats), soft lava fountains rising behind the gameplay in the open middle, dark towers with glowing windows fill the empty views and a skyline drifts by to the very end; B-E are F with one thing pushed. Rate each look, note what works, pin notes to a moment, then send them.",
    how: ["Gameplay: briefs/44_deco_chunk.types.json -> tools/typebuild.js (section generators, slide blocking, timing knob), one solve; every variant reuses that route (make.js --look), so only the deco differs.",
      "Variants: tools/decochunk.js (VARIANTS), extras in tools/scenes/decochunk.js; the rest is the structure deco pass (tools/structdeco.js) with its knobs moved.",
      "Videos: tools/video.js, the viewer's game look. Rendered in the cloud: no GD art and no song (both stay on the PC); colours, lights, triggers and creatures are as built.",
      "His past verdicts used: crisp over radiating (halo out), breathe strong 4/10 'quiet solid vibes', spikes glow from their own outline, depth backdrop, hell ladder by vibe, creatures stand on blocks and fly fixed lines."] };
  let html = fs.readFileSync(path.join(__dirname, "decochunk_page.html"), "utf8");
  html = html.replace("/*HOVER*/", fs.readFileSync(path.join(__dirname, "snippets", "hover.css"), "utf8"))
    .replace("<!--REFRESH-->", fs.readFileSync(path.join(__dirname, "snippets", "refresh.html"), "utf8"))
    .replace("/*DATA*/", JSON.stringify(data).replace(/</g, "\\u003c"));
  fs.writeFileSync(path.join(dir, "index.html"), html);
  console.log("page -> " + path.relative(ROOT, dir) + "/index.html (" + variants.filter(v => fs.existsSync(path.join(dir, v.video))).length + " videos)");
}

function specOf(v) {
  const s = JSON.parse(fs.readFileSync(BASE_SPEC, "utf8"));
  s.name = `${BASE_NAME} ${v.id} ${v.name}`;
  s.desc = `Deco variant ${v.id.toUpperCase()} (${v.name}) of a 30 s Hellgate stretch.`;
  s.notes = `${v.idea}. Gameplay identical to ${BASE_NAME} (tools/decochunk.js). ` + (s.notes || "");
  s.structures = Object.assign({}, s.structures, v.structures || {});
  if (!v.raw) { const C = COHERENT;   // the coherent base (above)
    s.structures.sky = Object.assign({}, C.sky, s.structures.sky);
    s.structures.sections = s.structures.sections.map((q, i) => Object.assign({}, q, { rung: C.rungs[Math.min(i, C.rungs.length - 1)], hue: C.hue,
      pal: Object.assign({}, typeof q.pal === "object" ? q.pal : {}, C.pal) }));
    s.structures.lights = C.lights; s.structures.floor = C.floor;   // one floor: GD's ground hidden, our blocks under y 0 (round 3)   // the per-section block lights off: the breathing light is the one moving light
    s.fx = C.fx; s.moments = (s.moments || []).map(m => Object.assign({}, m, { effects: m.effects.filter(e => C.moments.includes(e)) })).filter(m => m.effects.length); }
  if (v.rung != null || v.rungs) s.structures.sections = s.structures.sections.map((q, i) => Object.assign({}, q, { rung: v.rungs ? v.rungs[Math.min(i, v.rungs.length - 1)] : v.rung }));
  if (v.bundle && !v.look) {   // one whole world on every section (the five worlds above)
    const M = require("./sectionlook.js").materialsOf("hellgate")[v.bundle.material] || {}, n = (s.sectionsInfo || []).length || 1;
    const ex = [...(v.bundle.world ? [] : ["fill"]), "light", ...v.bundle.extras, ...(M.fx || []), ...(M.glow ? ["glow:" + M.glow] : [])];
    const { rung, world, motion, request, ...b } = v.bundle; if (world) { s.structures.sky = Object.assign({}, s.structures.sky, { scene: world }); v.decochunk = Object.assign({}, v.decochunk, { fill: false }); }
    if (motion || M.motion) v.decochunk = Object.assign({}, v.decochunk, { texfx: motion || { style: M.motion, every: 2 } });   // a world brings its own background: no filler towers on top of it (Evgeni: "that square appearing doesnt really fit", "poles ... connect to the air")
    v.look = { change: "new", seed: 7, away: false, dim: false, sections: Array.from({ length: n }, () => Object.assign({}, b, { extras: [...new Set(ex)] })) }; v.rung = rung; }
  if (v.look) {   // the section look plan on top of the coherent base (tools/sectionlook.js)
    const SL = require("./sectionlook.js"), theme = (s.structures.sections[0] || {}).theme || "hellgate", sub = v.look.every ? SL.subsections(s, +v.look.every) : null;   // every: a look per N-bar sub-section
    const kinds = sub ? sub.kinds : (s.sectionsInfo || []).map(q => q.kind);
    const P = SL.plan(Object.assign({ theme, kinds, lens: sub ? sub.lens : (s.sectionsInfo || []).map(q => (q.to || 0) - (q.from || 0)), energy: SL.energyOf(s.song && s.song.custom, sub ? sub.ranges : SL.rangesOf(s)) }, v.look));
    s.structures.sections.forEach(q => { q.rung = null; });   // the plan sets each section's rung by its energy
    const r = SL.apply(s, P); for (const n of [...SL.describe(P), ...r.notes, ...P.notes]) console.log("   look: " + n);
    if (v.bundle) s.structures.sections.forEach(q => { q.rung = v.rung; });
    else if (v.look.change === "new") s.structures.sections.forEach((q, i) => { q.rung = Math.max(0, Math.min(4, Math.round(P.sections[i].energy * 4))); });   // new world: the whole ladder
    else s.structures.sections.forEach((q, i) => { q.rung = Math.max(1, Math.min(3, 1 + Math.round(P.sections[i].energy * 2))); });   // neighbouring rungs only (round 3: never smoulder beside inferno)
    v.plan = SL.describe(P); }
  s.scene = "tools/scenes/decochunk.js";
  s.objColour = s.objColour || "auto";   // no white rims of plain blocks / spikes in GD (tools/basecolour.js, Evgeni 2026-11-30)
  s.decochunk = Object.assign({ route: ROUTE }, v.raw ? {} : COHERENT.energy, v.decochunk || {}, v.look ? { sections: s.decochunk.sections } : {});
  s.session = "deco-chunk";
  return s;
}

function build(only) {
  if (!fs.existsSync(path.join(ROOT, ROUTE))) route();
  for (const v of VARIANTS) { if (only && !only.includes(v.id)) continue;
    const s = specOf(v), sp = BASE_SPEC.replace(/\.json$/, `_${v.id}.json`);
    fs.writeFileSync(sp, JSON.stringify(s, null, 1));
    const out = outOf(v);
    fs.copyFileSync(BASE_LVL, out);   // make.js --look reuses this file's saved route when the gameplay matches
    const t0 = Date.now();
    console.log(`== ${v.id} ${v.name}`);
    cp.execFileSync(process.execPath, [path.join(__dirname, "make.js"), sp, "--look"], { stdio: "inherit", windowsHide: true });
    console.log(`   ${v.id}: ${((Date.now() - t0) / 1000).toFixed(0)} s -> ${path.relative(ROOT, out)}`);
  }
}

module.exports = { VARIANTS, specOf };
if (require.main === module) {
  const a = process.argv.slice(2), oi = a.indexOf("--only"), only = oi >= 0 ? a[oi + 1].split(",") : null;
  if (a[0] === "route") route();
  else if (a[0] === "build") build(only);
  else if (a[0] === "render") { const fi = a.indexOf("--fps"); const ti = a.indexOf("--to"); render(only, fi >= 0 ? +a[fi + 1] : 30, ti >= 0 ? +a[ti + 1] : 0); }
  else if (a[0] === "page") page(argOf("--only") ? argOf("--only").split(",") : null);
  else if (a[0] === "list") for (const v of VARIANTS) console.log(`${v.id} ${v.name.padEnd(22)} ${v.idea}`);
  else { console.log(fs.readFileSync(__filename, "utf8").split("\n").filter(l => l.startsWith("//")).join("\n")); process.exit(1); }
}
