# The deco toolbox: what each builder can choose from

Evgeni (2026-11-30): "what deco variations do we know to do, for example in the hellish theme. what the
orchestrator / section designers / deco have to work with". One page per layer of the build, with the hellish
choices as the worked example. Option names are read from the code (`node -e` on each module's exports), so
update this page when a list grows. "Wired" = a normal typebuild / make.js build uses it without extra work.

## 1. The orchestrator (tools/typebuild.js, one plan for the whole level)

| choice | options | wired |
|---|---|---|
| design theme (tools/designthemes.js) | **hellgate** (molten rock, hot rims, lava sky), frost, toxic, void, temple | yes, brief `theme` |
| level palette + each section's subset (tools/palettecheck.js) | one dominant hue family + one accent; hellgate = `charred` | yes |
| background ladder per section (tools/hellsky.js) | 5 rungs, calm smoulder (0) -> inferno (4); the rung follows the section kind / energy, colours fade over a bar | yes for hellgate (`ladder: "hell"`) |
| sky colours per section | hellgate has 3 skies (violet-red, deep violet, wine) | yes |
| block light per section kind (tools/blocklights.js) | still, breathe, bar, drift, rise; break/calm = breathe/drift, drop = bar/rise, build = rise/bar | yes |
| transition moments on strong beats (tools/moments.js) | gateShut, riseReveal, slabsFall, cameraBreath, in 6 pairs | yes |
| story hand-off at a big mode change (tools/storyfx.js) | blackout, curtain, sceneCut; plane -> ship, dart -> wave, saucer -> ufo, crate -> cube, kicked ball -> ball | yes, via moments |
| one calm effect per section (tools/effects.js via tools/scenes/typefx.js) | clouds, ring, pathGlow, chase, dancers, screenFrame, hitLines, fall, beatFlash, skyTurn, zoomPunch, pump, fadeBlocks, ants, inBlocks, ... | yes |

## 2. The section designer (tools/structdeco.js, per section)

| choice | options | hellgate default |
|---|---|---|
| structure design (tools/structdesign.js) | outline, layered, inner base, nested frames, corner brackets, inner diamond, drawn | layered |
| 3D effect | depth, bevel, long depth, depth + bevel | depth |
| single-block designs (tools/blockdesigns.js, for small pieces) | 22: outline, layered, inner base, inner diamond, nested frames, corner brackets, bevel, glow core, facets, vein, dots, split, 3D, double glow, window, cross; drawn snowflake / moon / flame / eye / skull / key | flame, skull fit |
| big-structure insides | interior pattern, top-lit gradient, layer line, bars, pillars, erode | on |
| spike / saw design (tools/spikedesign.js) | spikes: glow, halo, inner, nested, core, ring, layers, ember, fire, crown, double, crystals; saws: cog, sawcore, sawnest, sawforge, sawglow | ember, sawforge |
| holders for floating structures (tools/connect.js) | rope, chain, rod, gdchain, brick | brick |
| theme props on structures (tools/themeprops.js) | skull, fire, flame, smoke, lava, chain, thorns | fire, skull, smoke, lava, chain, flame |
| backdrop pieces (tools/backdrops.js) | stars, clouds, skyline, mountains, geometry, rings, rays, motes, horizon, rocks | a: mountains+horizon+motes, b: geometry+rays, c: rocks+motes |
| jump indicator (tools/indstyles.js, one per level) | chevron, double chevron, caret, drop, halo, spark, pointer, bracket | caret |
| block glow (tools/glowlab.js, lab only) | halo, inner rim, top light, neon, lamps, backlight | not wired |
| hazard look (tools/glowlab.js, lab only) | own hue, blazing, white-hot, lights up | not wired |

Rules that bind this layer: one block + one spike design per section, change only with a new vibe, 2-3 looks a level;
background in another hue than the blocks; indicators never in block / spike colours.

## 3. The deco pass extras (tools/scenes/decochunk.js, tried on the 30 s Hellgate chunk)

These exist and are judged on https://claude.ai/artifact/PzzjrT3TpJY62wM9DWzqTG, but a normal typebuild does NOT
use them yet:

| extra | what it is | tool |
|---|---|---|
| fill | background towers wherever a view would show a 5x5 block hole of bare sky | tools/bgfill.js |
| cracks | glowing veins through the rock | tools/lavafall.js `cracks` |
| lava | lava streams and falls flowing down behind play | tools/lavafall.js `falls` |
| fountains | soft lava fountains with drop curtains behind the gameplay | tools/lavafall.js `fountains` |
| spike glow / halos | a glow ring behind every spike | decochunk `spikeGlow` |
| breathe / light / capsule | the structure light breathing with the beat | decochunk `breathe`, `light` |
| sky pulse | the sky lifting on strong hits | decochunk `skyPulse` |
| wave / route glow | a glow line along the player's route | decochunk `wave`, `route` |
| living scenery | zombie hordes, dragon fly-bys and strafes in open space | tools/livescene.js, `live` |

## 4. Set pieces and special scenes (per level, by hand in the brief)

- chase kit (tools/hellgate_chase.js, tools/chaseover.js): running demons on block tops, dragons, fireballs landing behind the player.
- creatures (tools/artlab.js, tools/grounded.js): demon (66 objects), dragon with flapping wings; walkers and gliders tied to the level's objects.
- the gate ending (tools/hellgate_ending.js); signs (tools/levelsigns.js); computed panels (tools/gridfx.js: life, snake, equalizer, waveform).
- cinema (tools/scenes/cinema.js): zoom, rotate, shake, fake death, ghost trail.

## Gaps (what the hellish theme still lacks)

- The decochunk extras (fill, cracks, lava, fountains, spike glow) are not in typebuild's deco pass: Hellgate built
  fresh gets none of them. Next step: a theme key `extras: [...]` that structdeco runs per section kind.
- Glow-lab block lights and hazard looks are lab-only.
- No front layer (T-layer silhouettes passing over the play) in the theme.
- No ground / floor dressing of its own (lava floor, embers on the ground) beyond GD's ground colour.
- The other four themes have no ladder like hell's, and no extras like lava.
