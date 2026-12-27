# LOOKS.md -- whole new looks for any bare level

Evgeni, 2026-12-23 (on the full Hellgate and on what modern levels show): structures that are "almost empty from deco, and nothing moves on
them"; spikes, structures and saws "can be much prettier"; "we don't have to reuse whatever decor we have. We can do some other patterns. We
can change in the middle"; and on the light behind the player: "more detailed stuff, not such crude additions ... much more subtle".

A **look** draws everything new from the level's own shapes: structures, spikes, saws, smooth walls, sky, and the small answers to the
player. It uses none of the older deco (structdeco, forge, minimal), touches no play object and never changes the route. Every look has two
colour sets, and `S.turn(t)` can swap them in the middle of a section. A level can wear one look, or change at every section.

## Use one

    node tools/lookdress.js list
    node tools/lookdress.js <bare.gdlvl> --route <route.json> --look magma --out f.gdlvl          one look
    ... --look a,b:1,c                  one per section in turn (b in its second colours; sections need --spec)
    ... --plan 0:magma,6.4:geode:1      a look from each second on, also inside one mode
    node tools/lookdemo.js              all of them in one level: levels/lab/gdlm_looks_demo.gdlvl
    node tests/looks.js [look ...]      both colour sets of each look: play untouched, limits kept, every spike drawn, lane free

In code: `require("./lookdress.js").dress(level, { GD, events, sections, beats, period })`, sections `[{ x0, look, seed?, palette?, zoom? }]`,
then `finish(level)` (GD's draw order and the object pass of make.js). The level must be **bare** (no other deco pass) and its route must
clear: landings, section times and the far scenery are taken from the route. Dress last, after the play is final.

## The looks

"Dull" = share of views that `tools/dull.js` calls empty or still, on the same 95 s stage (Hellgate 1:34, bare).

| look | structures | what the player causes | dull |
|---|---|---|---|
| clockwork | steel cases with wheels meshing inside | the edge you land on lights brass, splinters fly | 2% |
| papercut | cut sheets set back behind each other, paper waves | light passes through the small cut-outs, paper scraps fly up | 13% |
| geode | rock with hollows full of crystal | crystals grow towards you, a glint runs over them | 2% |
| tiles | tiles cut on the diagonal in two colours | tiles turn a quarter, row after row | 2% |
| synth | keyboards, meters, faders, knobs | the key under you goes down and lights | 4% |
| glass | leaded windows | light walks through the panes and goes out behind you | 0% |
| tanks | water tanks with fish on steel frames, lamps lit in turn | the water jumps where you land, drops fly | 13% |
| mainboard | circuit boards | current runs along the traces with you, chips switch on | 0% |
| city | houses seen from the front | windows switch on floor by floor | 16% |
| domino | shelves of dominoes | they tip over one after another | 0% |
| magma | black glass plates on melt | plates part, the cracks open | 1% |
| canopy | thick leaves on dark wood | grass bends away, leaves fly up | 0% |
| shoji | lacquered houses with paper doors | doors slide open on an ink painting | 9% |
| blueprint | white drawings on blue paper | the parts are built in colour as you come | 9% |

Darkest and nearest to a fire level: magma, then geode and clockwork.

## What every look gets from the kit (tools/looks/kit.js)

- Landing: the structure you land on dips a little; one that carries spikes stays, so the spikes stay on their hitboxes.
- On a landing a few small pieces of the look's own stuff fly up at the feet (paper scraps, splinters, leaves, notes: `S.throw`) and are gone in half a
  second. Nothing is locked to the player: no trail, no square of light, so nothing can drift off in another mode.
- Arriving in a new look: a light runs once along the structure edges ahead; the skies cross-fade in 0.3 s; structures that run on across the
  change end on an upright edge on both sides, so it reads as two buildings side by side.
- Spikes over a pit stand on a floor of their own: the hazard colour down to the bottom of the view with a dim red light under the points
  (`pal.pitGlow`; `pit: false` on a look turns it off). Before, they stood on a bare line with sky under it.
- Big cut shapes get thin bars of their own colour under the inner seams, because GD draws triangle edges soft (`seams: false` to skip).
- What stands on the ground runs on down out of the view, so GD's own ground is never seen.
- Scenery past the last play object is moved in at load (islandkit `tuckEnd`), because GD ends a level just after its last object.

## Write a new one

One file, `tools/looks/<name>.js`: `{ name, about, arrive, edge?, palettes: [first, second], draw(S) }`. The top of kit.js lists all of `S`.
Copy tiles.js (shortest) and change it. Rules found on the way:

1. **Draw from `S.lines` first**: unbroken lines at fixed depths round every structure. The inside comes second and is cut with `S.clip` or
   `S.strip`, so nothing pokes out.
2. **Small structures need their own drawing.** A pattern made for a 6-block wall is empty in a 1-block ledge; ask `comp.depth` and draw a
   smaller motif there, never leave it out.
3. **Movement must cross the whole view.** One moving thing per structure still measured as still. `S.chase` (a light that travels through
   every structure all the time) plus one answer to the player (`S.wake` lights a group as you pass, `S.passing` moves
   a drawing as one piece; `S.near` only for things of one piece, like grass: point 8) took most looks from 10-28% dull to 0-4%.
4. **Alpha and rotate, few objects per group.** GD pays per object moved each frame; `S.spin` only turns wheels while in view.
5. **Hazards**: dark body, bright rim, one hot core colour that nothing else in the look uses. Their inside belongs to the look (a crystal, a
   folded sheet, a shard), the outline stays the same triangle.
6. **The sky is a place in the same world** (a hall of tanks, a play room), 3 or 4 layers at different speeds, each darker than the
   structures, no bright shapes at play height.
7. Triggers on the start line (0 to 30 units) may not fire at load in GD: load ones sit at x -2, the kit moves the rest past 30.
8. **An area move (`S.near`, GD's 3006) moves every object by its own distance**, so a crystal of five triangles comes apart into slices in
   GD (2026-12-23); the viewer draws no area triggers, so it never shows there. Check: `tools/areatear.js`.

## Check it

Test: `node tests/looks.js [look ...]` (run it as three groups at once). `tools/rules.js` needs over 5 minutes on a level this size; run the checks
that matter one by one, in parallel, after `node tools/routesave.js <level>`: playtop, channels, chanfix, popin, triseams, overplayer,
hazcontrast, hazdecoy, sheetorder, blendlayer, depthflip, widesplit, textcover, signclear, endscene, bgseam, levelbudget.
Known and accepted on the demo: hazlayer (hazards are drawn over the structures on purpose), basecolour (the play blocks are hidden), bgseam
(the sky is there on the frames), hazcontrast LOOKALIKE on dark skies (the bright rims carry the hazards), triseams ~70 spots of small pieces.

## Limits and open points

- The stage's smooth walls are read from its own squares on channels 890-892: that is shape data, never strip it.

- **In real GD (2026-12-23, PC, RTX 3060, 60 Hz):** the demo (101,650 objects, 95 s) cleared on the first attempt twice, 60 fps median in every
  one of the 14 looks, 1% lows 56-58, 3 single frames over 20 ms in the whole run (worst 34 ms at the start), load 0.5 s. The monitor caps at
  60, so the headroom is not known. Redo it: `tools/gdshots.js prep`, play it with the probe mod, `gdshots.js fps`.
- **Outlines with a dent** (harpoon rims, spike sprouts, lava faces): `S.poly` cuts them into triangles first (`convex`). Before that each one
  threw a thin bar 100+ units long across the spikes. tests/looks.js fails on such a bar.
- **GD against the viewer (42 pictures, 2026-12-23).** Three things GD drew differently, all fixed in the tools: the order inside a layer
  (knowledge/layers.md rule 3), GD's round piece and gears blurred when scaled up (`S.disk` past 30 units is a polygon now, `S.gear` =
  a big gear turning on its hub), pieces fading and popping at the view's sides (keys 64 / 67 on every piece, `S.poly` cuts wide solid
  faces to 170 units; a see-through ray stays whole and can still pop).
- **After those fixes (third GD run, 109,702 objects):** cleared twice first try, 60 fps in all 14 looks (1% lows 56-58), 42 of 42 pictures. Left over
  and fixed since: geode's crystals tore into slices near the player (`S.passing` now), the moon and the sun were cut by the view and trunks.
- **Fourth GD run, the redrawn spots (2026-12-23, main 795b4f20, 109,893 objects):** cleared first try, 60 fps (1% low 57), 31 pictures over geode,
  magma, canopy and shoji: crystals move in one piece, bricks follow the curves, the moon and the sun are whole behind trees and hills.
  Nothing had to be cut. All 14 looks are ready for a level.
- **The demo's .gdlvl in git is one build behind (2026-12-23):** GitHub's push protection reads four letters in the packed level as a VolcEngine
  key (it is packed level data; the same happened to the RGB dream). Not bypassed. Build the current one in 7 s: `node tools/lookdemo.js`.
- City (16%), tanks and papercut (13%) have the most quiet views: high open stretches with little structure in them.
- **Kit options for a level that is not on whole blocks (2026-12-27, XMAS.md):** `dress(level, {thin, bed, floor, roof})`, each a test on an object
  (`floor`: true): `thin` = half slabs drawn at their own height, `bed` = solids that are there but never drawn, `floor` = a row at y -15 goes on down, `roof` = a row that goes on up.
