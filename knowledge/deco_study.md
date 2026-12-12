---
name: Deco video study
description: Rules from 9 GD deco tutorial videos Evgeni sent (2026-12-12), by area, with the gaps in our deco
---
# Deco video study (2026-12-12)

Evgeni sent 9 YouTube deco tutorials (r3cmHg1Ha08, rybaIaJcxwM, uaF6B9ZqLuQ, Cn0QhEfLSIg, Nyb1_1Vm1us, s_5nSFTWOYA,
hOmCuGMXN1c, 2PQoOo9lNC4, oSzBIFV4tuc). Read on his laptop from captions (6 of 9; 3 rate-limited) and frame sheets
(yt-dlp, local/decostudy, never in git). Only the rules are kept here. Companion: knowledge/deco_guides.md (the text guides).

## Colour
- One dominant hue per structure / section; depth from VALUE, not hue. One accent.
- Bodies near black; the light lives in the edges.
- Value ladder ~+0.1 a layer: fill ~0.2, texture 0.22-0.56, outline / detail 0.60, accent 0.70, a white-hot core. Rings
  inward go bright -> dark -> darker (hOm, r3c).
- One channel per role (outline / glow / fill / detail), so one trigger retunes it; copy-colour from the BG so deco follows it (Cn0).
- Gameplay is the highest-contrast thing; deco never uses the player's colour; interiors pulse to black on a BG flash (2PQ).

## Structures
- Shape first, then the fewest scaled / rotated objects (Nyb).
- Stepped overlapping rectangles, each with a full outline.
- Outline = a lit tube (a thin line with a thicker trace either side), then 2-4 nested inlines, darker inward (Cn0, r3c).
- Top edge: a full-bright line a layer above, two stacked blending gradients under it at half value. No glow on bottom
  edges; a black gradient at the base (r3c, Cn0).
- Dark low-opacity interior texture (crosses, grid, lightened bricks); low-opacity streaks read as motion (hOm, 2PQ).
- Corner accents on every 90 deg corner (~0.59 scale), a few 4-point sparkles (Cn0); edge tabs / notches, one motif a structure (oSz).
- Fake 3D: one light direction for the whole level, side strips darker (hOm).
- See-through blocks get a black backing (2PQ, uaF).
- GD's ground hidden; own ground tiles with the strongest neon line of the scene on the floor's top edge (2PQ).

## Glow
- Priority: colour > block design > glow (ryb).
- Glow only part of the edges and the nodes; every edge glowing looks worse (ryb). Glow sits in inner corners (hOm).
- Glow darker than its object, else fog (uaF); washing out detail -> lower its value, not saturation (ryb).
- One focal point per design: bigger, dimmer copies outward, the rest darker (r3c).
- Recipes (uaF): bloom at 2-3 sizes, laser (two facing glow lines), lens flare, ambient big dark bloom, vignette, fog between depth layers.
- Polish (uaF): glow spaced evenly (no bright seams); ON SLOPES circle glow or masked pieces, never square glow pieces (their
  corners pile up into bright spots); a flat non-blending fill under the glow; glow CLIPPED at the outline.
- Messy glow = low contrast, everything blending, or too much glow.

## Layers
- On one z layer a non-blending object draws over a blending one whatever the order (ryb; knowledge/layers.md agrees).
- Background B1-B5: one depth role each, one hue family (s_5).

## Spikes / saws
- Same recipe as blocks: outline, glow INSIDE, a smaller inner copy (~0.53) in the second colour, one highlight, corner glow
  on T2, a soft halo behind (hOm, Cn0, r3c). Black spike + coloured inner glow works too (2PQ).
- Saws: not covered; carry the ladder over (ring outline, nested rings, dark body, glowing hub).

## Background
- Offset copies of one blending gradient on one channel; overlaps make light bands; grouped, lower alpha (ryb).
- Depth by value: 3 particle layers following the camera, each dimmer (12 blocks tall, size ~50); rock mountains; foreground
  chains at 1.5x moving -0.5x the camera (2PQ).
- Sun = 3-4 stacked glows (value 0.5 / 0.6 / 0.75 / 2.0 core) + glare lines; clouds of 4-6 puffs; wide flat haze wisps (s_5).
- Strong silhouettes with one big focal object (Nyb).

## Motion
- Light-up blocks: area triggers HSV value ~70 -> 20 as the player passes, plus move in / out (2PQ) -- Evgeni's "the level moves".
- Landing platforms sink 2 blocks, exponential out, ~3 s (2PQ). Bob: move y 10, 0.3-0.5 s, ease in-out 2; BG pulses on beats (oSz).

## Method
- Every detail is functional, aesthetic or narrative: three budget buckets (Nyb). One scaled object instead of three (lag).

## Gaps in our deco (next work, by gain)
1. Slope glow with circle / masked pieces, clipped at the outline (his 08:14 / 08:45 / 10:33 slope marks).
2. Glow clipped to the outline (08:14 "too much outside").
3. Glow on part of the edges only, darker than its object, one focal point a structure.
4. A value ladder per role on its own channels.
5. Own ground: keep it.
6. Light-up / sink motion near the player.
7. Saws on the same ladder as spikes.
8. Checks, none yet: glow past the outline, glow brighter than its object, share of edges glowed, blending glow on the block's own layer.
