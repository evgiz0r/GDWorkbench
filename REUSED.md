# REUSED: two full levels that go through the same place again

Evgeni, 2026-12-24: "we can reuse our own paths, with different modes ... one time we can be a cube, and then from another place we might re-enter as a
ship"; "it could be a tower of some levels, or just a single big playing field"; on skips: "ideally we would not block everything, because that would be
against the point". After the two 21 s samples (CONCEPTS.md "Round 3"): "let's go with both of them". Both are full levels now, one thread, session `reuse`.

| | GDLM 132 Five Ways Up (the castle) | GDLM 133 Friends (the big field) |
|---|---|---|
| the place | four rooms above each other, one castle | three screens that never move, he leaves right and comes in left |
| ways through | five: cube up (sunset), ball down (night), mini up, ship down (fire), robot upside down up (dawn) | 33 crossings: cube, ship, ball, mini, wave, spider, UFO, robot, swing, 2x at the end |
| song | The World Before Us, JessieYun (NG 1007509, CC BY-NC-SA) | Friends, Wubbaduck & ColBreakz (NG 720737, CC BY-NC-SA), 110 bpm |
| length | ~85 s | ~85 s, 105 clicks |
| in real GD | cleared 2 of 2, 60 fps, 1% low 58 (2026-12-24; small drawing fixes since) | cleared 2 of 2 on the first attempt, 60 fps, 1% low 58 (2026-12-24, before the wave exits were rebuilt; see "State") |
| builder | `tools/castle/{rooms,play,build,look}.js`, `specs/castle/` | `tools/field/{maps,play,build,look}.js`, `specs/field/` |

Rebuild: `node tools/castle/look.js` / `node tools/field/look.js` draw the kept plan in seconds; `build.js` finds the plan again (minutes to an hour) and
`build.js --check` prints the skip report of the kept one. `node tools/field/calm.js <crossing>` makes one flown crossing calmer for an unsteady hand. `tools/field/build.js --found f.json` / `--sealed f.json` go on from a run already found.

## How a place is made that several modes can use
1. **The map first, as text** (`rooms.js` / `maps.js`): a random search over small maps, each tried in every mode that has to pass it; the ones all modes get through
   in different places are kept. Hand-drawn maps nearly always shut one mode out.
2. **The presses, on the beat** (`RU.search` in lib/reuse.js): one crossing after the other, a beam over press times on the song's grid. Every press must also live some ticks
   late and early (`D`), so no click is found that only works on one tick.
3. **Only then guards** (`RU.seal`): a spike or saw that exists for ONE way through (switched on with its own group) is put where a careless player got past clicks. Few on purpose:
   the castle's careless player still gets past in 2.4 % of tries.
4. **Clicks that do nothing go out** (`RU.prune`), clicks with little room are moved (`EC.easeAll`), and an unsteady hand is flown (`lib/flyhand.js`).
5. **The drawing** (`look.js`) comes from the map: the blocks stay the same in every pass, only the outline, the light and the signs say what is on now.

## What it taught (goes for any level that comes back to a place)
- A crossing that ends well for itself can end in a place the next one cannot live: the search looks ahead to the next crossing's first quiet beat, and past the last one too (`tail`).
- The way out must stay solid for the mode that leaves: a wave slides on a block only with a D block, so the floor that goes on behind the edge needs its own, for that crossing only.
- Hidden teeth on the edge need the exact place of the drawn ones, and none where the last crossing leaves.
- The beam needs places at every height (`keep / 5` a height row), else all tries end up in one corner and die together.
- Start level with the first door's floor: from a row up, a button held from the start flew into the wall over the door (tools/holdstart.js).
- A sign must not hang on a bright window, and a wide bright wipe swallows a red spike: seen only in GD's own pictures.
- GD lets the background through the seam between two big triangles: draw such a hill twice, the second a little smaller.
- `EC.easeAll` counted every click as tight when `room` was over 6 ticks and replayed the whole level per try; now tries start at the changed click.
- **An arrival on another screen needs a calm lead-in and a view of it before the first click**: at 2x the field runs him in through a short tube (`pre`, `ENTRY`), and the
  camera jumps there at the arrival (`CK` camera `cuts`) instead of sliding over the wrong screen.
- A wave's portal stands right at the door, so a player who does nothing still slides ~0.47 s before anything kills.
- After any move of a gate or a hold, look again for clicks that can be left out: three had become useless.

## State (2026-12-24)
Both in the viewer (session `reuse`), nothing installed or uploaded, his verdict open.
Field, the wave's four exits: GD draws the trail of a wave that is teleported as one bright line across the whole screen (`tools/wavetele.js` finds such spots). First cure, the next mode's
portal a tick before the door: DIED in GD at 20.69 s (tick 4965), a wave sliding on the exit ledge that met the ship portal there; the sim clears it, and other levels do the same and clear in
GD, so why is open. Second cure (2da5fc23): a short teleport lifts him into the open doorway, the portal stands there, the door comes 8 ticks later, the run back on its old path to the unit. CLEARED in GD on
its one run (86.7 s), no trail line at any of the four spots. These portals flashed a magenta circle for under 0.2 s there; they carry No Effects (116) since, not yet seen in GD.
Soft spots, field: seven door changes where a WRONG press dies within 0.5 s (5.5, 9.9, 14.3, 18.6, 35.8, 54.3 s; doing nothing is safe); zoom 0.76 by design, the whole screen is the
idea; an unsteady hand dies most in the third crossing (ship, 16%) and the first long UFO (16%). Castle: three such changes.
