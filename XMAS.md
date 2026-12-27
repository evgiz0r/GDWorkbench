# XMAS.md -- Stereo Madness for Christmas

Evgeni 2026-12-27 (voice): "make Stereo Madness. In a new Christmas ... deco, something more snowy ... with transitions, everything, but
completely new, both the structures and the deco and the background. Move it from the floor, put it somewhere ... wherever you want on
the level, so you can control everything you want."

**RobTop's level is private.** The builder reads it from this computer (`local/levels/1.txt` or the installed game); the built level and the
song stay in `local/` and in the private viewer. Never in git, never uploaded.

    node tools/xmasmadness.js                      # ~4.5 s -> local/xmas/gdlm_xmas.gdlvl + .route.json
    node tools/xmasmadness.js --coins              # + a run that takes all three coins (~20 s) -> .coins.json; --gd = without the viewer's song id
    node tools/wip.js put local/xmas/gdlm_xmas.gdlvl --session xmas-sm --plan local/xmas/gdlm_xmas.gdlvl.route.json --note "..."
    node tests/xmas.js                             # ~12 s; the whole remake is checked only where the level's file is

## How it is made
- `tools/xmasmadness.js` keeps only what plays (blocks, spikes, portals, coins), lays a floor of our own under the run and ceilings over the
  ship parts, dresses it, then moves everything 1200 units (40 blocks) up and spawns the player there. The route is its own,
  `tools/xmas/route.json` (the main levels' routes keep changing, and the end sign and every event are timed by it); a route that dies stops
  the build, nothing is written. View zoom 0.85.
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

## Deer that run (`gallop` in tools/xmas/kit.js, for any level)
Each deer is drawn in eight moments of its stride and one is shown at a time (0.06 s each, alpha triggers on eight groups shared by all the deer
of a place, each a few moments behind the next). A foot goes down and back on the ground, up and forward in the air, and the leg bends to reach it.
The deer moves forward about as fast as its feet push the ground back (172 units a second at size 1.15), and up and down with the hill.

## Lessons for any main level lifted off the ground
- **A ship's band sits on the 30-unit grid round its portal, but never under the ground.** Down there a portal 1 unit too low does no harm; lifted, the
  second ship's band stood a whole block lower and its invisible roof shut the way to the third coin. Portals lower than y 150 are set to 150.
- **A look draws a block in its grid square.** Ten old blocks stand off the grid (up to half a block), so their spikes hung beside the drawing: `snap`
  moves such a block into its square with the spikes on it. The route is checked after.
- **Pictures of blocks may carry a coin's way.** The original's fake blocks go with the deco; where our spikes hang from one, a real floor stands (`DECKS`).
- Coins: object 142 is the main levels' own; made levels count 1329, so they are swapped.

## Where it stands (2026-12-27)
- Version 1 was installed on his PC and played by him in real GD the same day. HIS VERDICT: "pretty cool", the toy house and the lamps "cool", "overall
  it's interesting"; wrong: the running deer ("it had a brain stroke"), the sleigh's deer not moving, spikes coming off, the third coin's way shut.
- Version 2 has all four fixed: in the viewer, session `xmas-sm`; clears in the sim, all three coins in one run (`--coins`, in tests/xmas.js). Played by the
  probe mod in real GD the same day: cleared 2 of 2, steady 60 fps; deer, spikes and coins fine. A rebuild after the main routes had changed
  put the end sign up 16 s early (the viewer's copy never had it), and the aurora showed as squares.
- Version 3: its own route, a dying route refused, the aurora drawn in narrow strips on one smooth line. Played by the probe mod in real GD:
  cleared first try, aurora smooth; the end sign was whole for only ~1 s, and a dark strip showed at the left edge at 86.5 s.
- Version 4: the sign comes in at 84.45 s (just past the last coin) in 0.35 s, so it is whole for 2 s; the last place's sky reaches 400 units
  further back (GD's camera stops at the end, what is locked to the player goes on; `tail` in tools/looks/kit.js). Same play. Clean on 16:10
  (hudcheck NARROW). Played by the probe mod in real GD: cleared first try, median 60 fps, the sign whole from 85.0 s to the end, no dark strip.
  One flaw: the tree's star came up, sank behind the hills and came up again (83.8-84.5 s).
- Version 5: that was GD's bounce easing (key 30 = 9); the star, the ice towers and the balloon now rise in one smooth move, the fireworks open without a wobble, and tests/xmas.js fails
  on a bounce. Same play. Not yet seen in real GD, not installed.
- To look at in GD: big faint halos (moon, sun, star) may have soft edges (gdedge BLOCKY); how GD draws and counts the coins.
- The structures stand still (rules.js "structure motion"); movement is in the background and in the events.
