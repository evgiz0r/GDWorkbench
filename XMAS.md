# XMAS.md -- Stereo Madness for Christmas

Evgeni 2026-12-27 (voice): "make Stereo Madness. In a new Christmas ... deco, something more snowy ... with transitions, everything, but
completely new, both the structures and the deco and the background. Move it from the floor, put it somewhere ... wherever you want on
the level, so you can control everything you want."

**RobTop's level is private.** The builder reads it from this computer (`local/levels/1.txt` or the installed game); the built level and the
song stay in `local/` and in the private viewer. Never in git, never uploaded.

    node tools/xmasmadness.js                      # ~3.5 s -> local/xmas/gdlm_xmas.gdlvl + .route.json
    node tools/wip.js put local/xmas/gdlm_xmas.gdlvl --session xmas-sm --plan local/xmas/gdlm_xmas.gdlvl.route.json --note "..."
    node tests/xmas.js                             # ~12 s; the whole remake is checked only where the level's file is

## How it is made
- `tools/xmasmadness.js` keeps only what plays (blocks, spikes, portals, coins), lays a floor of our own under the run and ceilings over the
  ship parts, dresses it, then moves everything 1200 units (40 blocks) up and spawns the player there. The route is the one in
  `knowledge/mains/routes.json`; presses after tick 12702 are one tick earlier (the lift changes 32-bit rounding there). View zoom 0.85.
- `tools/xmas/places.js`: seven places, each with its own structures, background, event and way into the next one.

| from | place | structures | what happens |
|---|---|---|---|
| 0 s | night forest | snowy earth, fox and hare burrows | a deer runs along |
| 10.5 | village roofs | brick, chimneys, house fronts | bells, smoke |
| 22.4 | glacier (ship) | ice walls | northern lights, the sleigh crosses the moon, a mammoth in the ice |
| 40.2 | Santa's workshop | stacked presents, workbenches | a toy train |
| 50.1 | Christmas market | stalls, posts | a big wheel, a balloon |
| 62.1 | ice palace | ice pillars | the sun comes up |
| 73.4 | inside the big tree (ship) | branches with lights | the star rises, fireworks after the last hazard |

- `tools/xmas/kit.js`: the Christmas pieces, for any level drawn on `tools/looks/kit.js`: `gust` (a cloud of snow that hides the change of
  place), `blanket` (snow on a surface), `spikes`, `pits`, `snowfall`, `lights`, `pine`, `ridge`, `hills`, `house`, `deer`, `sleigh`.
- New in `tools/looks/kit.js` for this: `thin` (half slabs keep their own height), `bed` (a hidden floor under a pit), `floor`, `roof`.
- Red always kills, white snow is always what you stand on.

## Where it stands (2026-12-27)
- In the viewer, session `xmas-sm`. Clears in the sim, 86.8 s, 69,749 objects. **Not played in real GD yet** (the PC was in use).
- Clean: airhaz, zorder, areatear, startcheck, seeplay (hazard contrast 73).
- To look at in GD first: ten big faint halos (moon, sun, star) are the 8-unit disc scaled up and may have soft edges (gdedge BLOCKY; a
  see-through polygon would show its seams, so they were left); frame rate at 69,749 objects; the coins (they moved with the play, no coin
  route was solved).
- The structures stand still (rules.js "structure motion"); movement is in the background and in the events.
