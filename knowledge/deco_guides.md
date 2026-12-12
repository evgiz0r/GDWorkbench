---
name: Deco guides study
description: What GD deco guides advise (colour, structure, layers, glow, background), against what our deco does, and the gaps
---
# Deco guides: their advice against our deco (Evgeni 2026-12-12)

Evgeni sent 11 sources on 2026-12-12 ("a lot of techniques or ideas or guidance about colors, structure, layers and so on
that might help us"). Read so far: GD Creator School's deco guides (How to Decorate, Elements of Decoration, Evenness,
Color 2, Light 3 (Value), Making Blocks, Making Backgrounds) and the Steam guide "How to build glow design blocks".
**Not read yet:** the 8 YouTube videos (r3cmHg1Ha08, rybaIaJcxwM, uaF6B9ZqLuQ, Cn0QhEfLSIg, Nyb1_1Vm1us, s_5nSFTWOYA,
hOmCuGMXN1c, 2PQoOo9lNC4, oSzBIFV4tuc): YouTube is blocked from the cloud container. Their transcripts can be pulled on
the PC (yt-dlp --write-auto-subs --skip-download). Two stills from them: a cyan neon structure (white-hot outer line, strong
bloom at the corners, a dimmer inline, dark inside with faint bricks, a nested arch with its own outline), and a sunset
backdrop (glow sun behind layered dark cloud silhouettes, light bleeding round their edges).

Sources: gdcreatorschool.com/docs/guides/deco-1/how-to-decorate, deco-3/elements-of-decoration, deco-3/evenness,
deco-2/color-2-using-colors, deco-2/light-3-value, deco-1/making-blocks, deco-1/making-backgrounds;
steamcommunity.com/sharedfiles/filedetails/?id=2326905245. The deco-2 / deco-3 series has more pages (colour schemes,
grading, shadows, reflections, texture, animation timing, perspective) still to read.

Status: **have** = our deco does it (with the tool); **gap** = missing; **partly**.

## Readability and value (the strongest rules)
| advice | us |
|---|---|
| Gameplay objects carry more contrast and detail than the background; background lower contrast, smaller value range (atmospheric perspective) | partly: roles.js / hazcontrast.js check hazards and blocks vs sky; no check of the background's value RANGE vs the play's |
| Test it in grayscale: desaturate a frame, everything must still read | gap: a grayscale pass over the deco sheet frames (play vs background separation by luma alone) |
| Plan values first in 3 tones (white / grey / black), colour after | gap: palettes are picked by hue, value comes per channel |
| Value is the heaviest visual weight, then proximity, colour, shape, direction, edges, proportion, texture; red heaviest, yellow lightest; diagonals heavier than verticals heavier than horizontals | gap: nothing weighs these (could feed the visual judge) |
| A clear platform the player knows to land on | have: lit outlines on every open side (minimal.js crystal) |
| An orb / pad the background's colour gets a contrasting shape behind it | gap: hazcontrast covers hazards only |

## Structures
| advice | us |
|---|---|
| Base first: simplest shapes, few colours; details after | have: fill -> outline -> inlines -> patterns order |
| Details at edges and corners ("sandwiching"), few inside and simpler | partly: nested inlines sit at the edges; but the world patterns (embers, honeycomb, circuit ...) and jewels are spread evenly through the inside |
| Avoid evenness: no 50:50 splits; split ~70:30, three parts ~62:27:11 | gap: our inlines are evenly spaced (1.4 / 6.2 / 10.6 / 14.8) and the patterns are even grids |
| Repetition is fine in small numbers: 2-3 spike designs per part | have: one spike design per section (minimal.js SPIKE_DESIGNS) |
| Echoing (the same idea at several sizes) and rhythm lead the eye; rest areas where nothing pulls it | partly: nested frames echo; no planned rest areas in the deco |
| Glow block recipe: blending colour, base at brightness 0.20, glow along the outline, light pieces S 0.25 / B 1.75, dark pieces S 1.00 / B 0.50 | have, near enough: dark bodies, white-hot edge, hue inlines, bloom (crystal palette) |
| A high-contrast outline round structures, "but don't overuse it" | have; unbroken since 2026-12-12 (tools/outline.js) |

## Colour
| advice | us |
|---|---|
| Hue shifting: shadows bluer / cooler, lights warmer, not one hue at different values | gap: a section is one hue with values |
| Greys beside vivid colours make them stand out; value + saturation contrast together = strongest focus | gap: no desaturated tones on purpose |
| Accents: a small burst of a contrasting hue for emphasis, sparingly | partly: palettecheck.js knows accents; minimal.js uses none |
| Gradients in hue, saturation and value together give depth | partly: 1293 glows fade value only |
| Background as a lighter tint keeps the focus on darker blocks (or the reverse) | have: dark bodies on a dim sky with a bright outline |

## Layers and background
| advice | us |
|---|---|
| Background: a different take on the level's idea, related to the blocks but not copying them | have: the rainbow arch |
| Parallax: further back moves slower; several layers, each further back | partly: minimal.js has lock-to-player layers; the crystal look relies on the arch |
| Vary scale between layers: small blocks in front, large shapes behind; overlap for depth | gap: no rule ties background shape size to the play's |
| One z layer per deco element, gaps in z order, background never above blocks | have: knowledge/layers.md, blendlayer.js, sheetorder.js |
| A focal light in the background (the sunset still: a glow sun behind cloud silhouettes) | partly: DECOART.md paints focal lights; not in the minimal looks |

## Next, by size of gain
1. Grayscale readability check on the deco sheet (play vs background by luma) -- catches the "background reads as a hazard" notes.
2. Uneven inline spacing (70:30) and patterns pulled to edges and corners instead of even grids.
3. Hue-shifted palettes: cooler shadows, warmer highlights, one accent hue per level.
4. Background scale and value range rules (bigger, lower contrast, slower).
5. Orb / pad backing shape when it matches the background.
6. Read the 8 videos' transcripts (on the PC) and add their rules here.
