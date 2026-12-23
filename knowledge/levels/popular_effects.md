# How popular levels look and move: effects, structures, player, camera

Made 2026-12-23. Evgeni on the full Hellgate: structures "almost empty of deco, nothing moves", spikes and saws should be prettier,
the light trail behind the player "too crude", too zoomed in; "go over levels again to see what other people are doing with ...
move triggers, pulses, whatever ... mainly even new ones with more features. And there you would see some features or concepts that
you can generalize". His limit: he is after the deco and the speed of changes, not the difficulty. **A guide to general feel:
never copy a level's piece, build our own with the same idea.** How such levels *play*: play_flow.md.

- Sample: 105 levels, mostly 2.2: Mythic / Legendary / Epic by likes, plus the levels behind 15 recent showcase videos
  (`tools/newlevels.js` picks and fetches them on a PC; the files stay in local/, only numbers are here).
- Measure: `node tools/fxstudy.js <levels or folder>` -> `fxstudy.json` (quartiles). Take an effect apart: `node tools/fxdissect.js
  events | riders | area <level>`. Check a level of ours: `node tools/alive.js <level>` (rules.js "alive", a warning).
- Build it: **`tools/fxkit.js`**, 14 effects as functions; seen together in `levels/lab/gdlm_fxkit_lab.gdlvl` (`tools/fxkitlab.js`).

## The numbers (25% / median / 75% of the levels)

| what | popular levels | our full Hellgate (3:51, 2026-12-23) |
|---|---|---|
| deco on structures that ever moves, fades, turns or recolours | 78 / 89 / 95% | 22% |
| solid blocks that do | 44 / 68 / 84% | |
| spikes and saws that do (or the deco on them) | 65 / 84 / 93% | 69% |
| seconds with no structure in view doing anything | 0 / 9 / 24% | 3% |
| structure moves a minute | 119 / 282 / 551 | 597 |
| zoom changes a minute | 10 / 27 / 53 | 2 |
| objects a second | 434 / 576 / 920 | 568 |

So Hellgate moves often enough, but always the same fifth of its deco; the rest stands still. Night Slalom is under the line on
skin, hazards, still, moves and zoom.

- **Structure moves**: 0.5 / 1 / 1.6 blocks, 0.35 / 0.5 / 1 s, mostly up / down, over half land before the player is there (median
  0.4 s ahead). Easing: none 31%, in-out 21%, sine in-out 15%, expo out 9%, bounce 7%. Hazards: 1 block, 0.5 s, 0.74 s ahead.
- **Pulses** in 97% of levels, 340 / 760 / 1440 a minute: on at once, no hold, out in 0.1 / 0.2 / 0.4 s; half on small groups, 44% a
  hue / brightness shift instead of a colour. Local, never the whole level (his rule: no group pulsing).
- **Look changes** (sky colour, camera cut, mode) every 1.9 / 3 / 5.6 s; about 50 triggers (27-84) round one mode change.
- **Camera**: zoom 0.75 at the wide end, 0.95 median; under 1 for half the time. Offsets 12, turns 7, small shakes 25 a minute.
- **Player**: something rides it in 80% (2 / 6 / 12 small things, mostly one object each), particles in 84%; GD's own trail is
  switched off in 36% and on in 40%; 37% use event triggers (jump, landing, orb).
- **Kinds used** (share of levels): alpha 100%, rotate 94, scale 90, gradient 85, area fade 78, area move 77, area tint 73, follow 50,
  keyframes 47, area scale 45, area turn 33. Shaders: lens circle 77, radial blur 69, bulge 58, chromatic glitch 53, shock wave 39.

## What the good ones share (from the videos)

1. **Dark body, 1-2 px bright rim, one small repeated motif inside** (carved spirals, gears, facets, brick with a lit top edge). No
   structure is a flat square, and none is noisy: one hue plus one accent.
2. **Orbs, pads and portals are the only saturated bright things.** Light is strongest round the player, the corridor or one lamp
   or window, and falls off from there. Everything else can be nearly black.
3. **The level answers.** An orb hit throws a flare or a thin disc; a landing dips the platform; a hold leans the background; a
   gravity turn swings something big. Small, short, local.
4. **A thin, short, soft streak behind the player**, never a box of light. In the ship: a longer thin line.
5. **Spikes and saws are drawn things**: a lit facet or inner triangle, a gradient to dark at the base, saws as gears, flowers or
   starbursts. They light up as the player comes.
6. **The next target is shown**: thin strokes on the coming arc, small triangles over a landing, a lit edge on the next platform.
7. **Whole looks change, not tints**: another block style, another place, another hue every few seconds, cut by one near-black (or
   black-and-white, or red) moment on the beat. Before a drop, a breath with only the player lit.
8. **Depth**: blurred near-black shapes in front at the bottom edge, haze layers behind, one large set piece per place (a skull, a
   clock, an eclipse, a temple). A place has a subject.
9. **Structures come together ahead of the player and fall apart behind**: pieces sliding home, stones dropping from what was left.
10. **Lightning is hair-thin and white**, drawn in 2-3 flickers, with a faint wide line round it.
11. **The end is a drawn card with the title, reached while still playing**: the last orb or portal throws the player into it.

## Recipes (how long, how far)

- **Landing**: platform's drawn part down 0.3-0.5 block in 0.1 s (ease out), back in 0.1-0.5 s (ease in). Jump: up 0.5.
- **Hard hit (orb, pad, dash)**: halves part 9 units in 0.05 s, close in 0.8 s; light group on in 0.05-0.1 s, held 0.1, out 0.3-1 s; a
  ring grows 6x in 0.42 s (expo out).
- **Crumble behind**: 4-5 pieces drift down 9-39 units, up to 15 sideways, turning 5-15 degrees, 2 s expo out, with dust.
- **Portal doors**: 4 blocks apart in 0.53 s, back-out. **Hold**: lean 15-30 degrees or 1 block over 1.5 s, back on release.
- **Gravity turn**: rings turn 90 degrees in 0.6 s expo out. **Press knock**: zoom 0.796 -> 0.827 and back in 0.3 s.
- **Flash on a hit**: a brightness shift out in 0.5 s, a second hue 0.19 s later. Never often.
- **Trail emitter**: 30-400 particles, life 0.3-1 s, start size 1-45 to 0, riding by advanced follow (3016, key 138 = 1).
  Lagging followers: keys 361 / 298 / 300 at 0.1-0.6.

## Area effects (what the trigger reaches as the player passes)

| trigger | objects each | reach (key 222), units | how much |
|---|---|---|---|
| move 3006 | 27 / 95 / 266 | 300 / 600 / 900 | y (220) -480 / -75 / 75, x (218) -75 / 15 / 120; inbound (276) 60% |
| turn 3007 | 37 / 97 / 334 | 210 / 300 / 750 | -5 / 30 / 75 degrees (270) |
| scale 3008 | 27 / 78 / 305 | 84 / 225 / 330 | to 0.01-0.2 or 1-2 (233 / 235) |
| fade 3009 | 32 / 124 / 329 | 90 / 183 / 300 | to 1 (275), x only (262 = 1) 81%, dead zone (282) 0.3-0.7 |
| tint 3010 | 48 / 166 / 525 | 96 / 180 / 300 | channel 260 at 0.7-1 (265); a hue shift (49) in 46% |

Centre: the player in 44% (538 = -1), the camera area in about 27% (-3). Easing (242): none, 12-14. Ours: tools/areafx.js.

## Event triggers (3604: key 430 = the event, 51 = the group it spawns)

1-5 landings (feather to hard), 7 / 8 orb touched / used, 9 pad, 10 / 11 gravity turned / back, 12 jump, 13 / 14 robot jump / let go, 15 UFO
jump, 16 / 17 ship boost, 18 spider, 19 ball, 20 swing, 21 / 22 wave push / release, 69 / 70 press / release. Checked in GD per mode (tools/fxmodeslab.js).
- One listener per event for the level; each reaction has a small "window" group, off at the start and on only while the player is at
  that structure, or every platform would answer every jump (fxkit `listener`, `windowOf`).
- The way back is never gated, so nothing stays displaced. Only deco moves: a solid that moves changes the play.
- The checker fires 69 / 70 only (they can drive gameplay). The viewer draws the rest by reading the route (lib/vfx.js `playEvents`).
- **Checked in GD 2026-12-23** (LABS.md "fxkit lab and fxmodes lab"): listeners fire on every landing and jump in every mode, and the 3016
  streak stays on the player in every mode, size, speed and gravity.

## Open

- alive.js counts motion set off by the player for the shares, not for the seconds. It does not judge whether motion looks good.
- Level creators' foreground blur and gradients (2903) are not in our kit yet; neither is a drawn end card.
- An effect whose key we do not model (item, timer, keyframe scale) is counted in the share of levels only.
