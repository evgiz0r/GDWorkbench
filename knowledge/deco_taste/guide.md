# Deco guide: principles the assistant uses to steer a creator

Evgeni (2026-11-29): the deco tools should "coherently help the user, even if he's maybe not the best, like me, and have some
tools to assist with him and give the ideas to guide him" -- not open-ended, and not an end state. `tools/decoguide.js` reads a
look (a still or an animated clip, its judge scores and motion features) and says, in plain words, what works, what to fix and
what to try next, each with the principle below and why. Every principle comes from a note of his or a basic art rule; a new
note becomes a new principle here AND a rule in decoguide.js in the same change.

| id | principle | why | from |
|---|---|---|---|
| lead | One moving thing leads; the rest breathes calmly. | The eye follows one motion; several at once read as busy. | art hierarchy; his "quiet solid vibes"; the busy "all" clip |
| match | Hazards echo the blocks' effect (same rhythm, same family, not a copy). | A level reads as one style; a spike glowing to its own beat looks pasted on. | his note on "breathe strong" |
| shape | Light comes off an object's own outline (a spike glows as a spike, a block along its edges). | A round blob at a spike's root reads as a separate thing. | his note on "all" |
| full | The motion never goes all dark; keep a rest level or repeat sooner. | An empty gap reads as "the effect stopped". | his note on "sweep" |
| nopop | Lights don't disappear and reappear; fade them, or keep them running. | Popping draws the eye away from the play. | his note on "runner + breathe" |
| visible | Enough change to notice (breathe ~0.02 to 0.4 over 2 s on this palette). | Too soft looks like nothing happens. | his note on "breathe soft" |
| family | Moving lights use the palette's own colours, not white. | White dots look foreign to the palette. | his note on "runner + breathe" |
| outline | Cover the whole outline, slopes included. | An unlit slant breaks the shape's flow. | his marks on every round-1 light |
| smooth | Light falls off smoothly (no rings, no steps). | Visible steps look cheap. | the still judge's banding feature |
| beat | Motion follows the song: breathe on bars, accents on strong beats. | Deco that moves with the music feels designed. | project rule: sync loosely (SYNC.md) |

### Colour combinations (2026-11-29; `tools/palettecheck.js`, `decoguide.adviseColours`)

Evgeni: "our coloring choices ... it's like PowerPoint. GD also in a way has some ideology or methods of how and what colors
somewhat can be together or not".

| id | principle | why | from |
|---|---|---|---|
| dominant | ~70%+ of a section's colour in ONE hue family (within ~30-40 deg). | One family reads as one place. | GD Creator School C4 ("dominant colours for most of the space, accents sparingly"); RobTop: one hue per section for bg + ground (CRAFT.md) |
| accent | At most one more family, in a scheme with the base (complement 180, split complement 150 / 210, triadic 120), small in area. | One accent reads as designed; more reads as random. | C3 ("polychromatic ... easily becomes messy"; accents "sparingly ... high contrast") |
| discord | No two strong families 40-80 deg apart. | Neither a family nor a scheme: the "random / PowerPoint" look. | colour-scheme theory (C1, C3), our measured themes |
| ground | Ground in the sky's hue, darker. | The ground belongs to the sky. | RobTop (CRAFT.md), GJ guide ("darker colours for the bottom ground") |
| sections | Few base families per level (<= 3); neighbours move by a small hue walk or a deliberate jump at a drop. | A new unrelated hue each section feels like slides. | RobTop: one hue per section, switched at portals / phrases (CRAFT.md) |
| glow | Blending glow not near white. | "Hard to look at". | GJ guide |
