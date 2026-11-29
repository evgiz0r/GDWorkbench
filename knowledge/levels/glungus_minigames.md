# "glungus" levels: how they pause the gameplay and run minigames (2026-11-29)

Evgeni played "glungus" (2026-11-29) and pointed at its "minigames" inside the level, after asking for a 3-2-1 countdown pause
on each tower floor (knowledge/section_types.md "Tower climb"). A search on GD's server for "glungus" returns two rated
ones; both were fetched to `local/community/` (measuring only, never committed) and read with
`node tools/minigames.js <id> [--text] [--all]`. Which one he played is not confirmed yet: his save on disk was written
before he played (GD was still open).

Key meanings for the options trigger 2899 and player control 1932 are **from memory of GD 2.2's trigger fields, unconfirmed**:
2899: 161 hide ground, 162 / 163 hide player 1 / 2, 165 / 199 disable player 1 / 2 controls, 532 hide attempts,
575 / 576 death audio / death sound (1 = on, -1 = off, 0 = untouched). 1932: 138 / 200 player 1 / 2, 540 stop jump,
543 stop slide (guess: stop move is 541).

## glungus (id 112482571, 10 stars, 10 003 likes, 57 430 objects) -- a PLATFORMER level

- Header `kA22=1`: **platformer mode**. The player stands still when not pressing, so a "pause" needs no trick: the
  minigames are places you walk into. 353 blocks, no mode portals, one 1x speed portal, start speed kA4=4.
- **Pauses (cutscenes, dialogue): input taken away, not time stopped.** 20 options triggers set 165=1 (disable P1
  controls) and 20 set it back (165=-1), all spawn-triggered, so each cutscene is a spawn chain that locks and unlocks the
  player. 3 player-control triggers (1932, 540 + 543) stop jump and slide at the start. Hide / show player 1612 / 1613: 2 / 2,
  spawned (plus one touch show); options 162 (hide P1) once on, twice off.
- **Prompts, not countdowns:** 821 text objects. The interaction words: "tap to talk to" (x14), "tap to enter", "tap to
  exit", "tap to read", "tap to skip cutscene", "start", "good luck!", "timebomb", "time to catch", "jump to the
  chicken". No "3 / 2 / 1" countdown (a single "1" only).
- **Minigame logic: items and spawns.** 1268 spawn 194 (126 touch, 65 spawned, 3 x), pickup 1817: 133, counters 1615: 19,
  instant count 1811: 6, item edit / compare 3619 / 3620: 2 / 4, stop 1616: 5, teleport trigger 3022: 4 (spawned).
- Time warp 1935: 2, both 1.56 (a speed-up at the start, not a pause).
- Camera: zoom 1913 81, static camera 1914 69, offset 1916 7.

## GLUNGUS ADVENTURES (id 138615726, 10 stars, 35 811 likes, 82 202 objects) -- a CLASSIC level with minigame rooms

- Header `kA22=0` (classic), start speed kA4=1. Modes by portal: cube 14, ship 9, ball 7, robot 6, ufo 6, wave 4; speed
  0.5x 14, 1x 5, 2x 3, 3x 4; gravity 21. No time warp at all.
- **Minigame rooms reached by teleport (3022: 41 -- 36 spawned, 4 x, 1 touch).** A hub at x 13 665..18 150: teleport
  triggers in spawn chains send the player to one of 4 rooms (target groups 163 / 185 / 205 / 280, rooms at y 6 400..10 350,
  far above the run). Each room has, on the arrival spot, a touch-triggered static camera 1914 + an options trigger + stop
  triggers (the room's own camera; the earlier room's loops stopped). Later single teleports: x 7 365 -> y 4 515; x 33 585 ->
  y 5 325 (a 747 portal there, key 54 = -12); x 39 915 -> y 11 085 and back x 40 583 -> y 6 165.
- **Pauses = cutscenes with the player hidden and controls off:** hide / show player 1612 / 1613: hidden at x 23 835 and
  shown at x 25 125 (1 290 units, x-fired), hidden x 39 285 -> shown x 40 605 (1 320 units, around the teleport up and
  back), hidden again x 50 805. Options 165 (disable P1 controls) on 14 / off 4, 199 (P2) on 11 / off 5, mostly x- and
  touch-fired; one 161 hide ground; 575 / 576 death audio toggled. 64 stop triggers (41 spawned) end each scene's loops.
- **Camera per scene:** static camera 1914: 31 (18 x, 13 touch), several with 10 = 1.5 s easing; zoom 1913: 6; offset 1916: 7;
  one rotate gameplay 2900 (touch, x 19 635, in a room).
- No countdown text either (40 text objects).

## What this means for us

- Neither uses a 3-2-1 countdown. Both "pause" by **taking input away** (options 165 / 199, player control 1932) and by
  **hiding the player** (1612 / 1613) while a scene plays, then give both back; in a classic level the player keeps moving,
  so the pause is spent in a **room reached by teleport with its own static camera** (the same trick as our tower rooms,
  GDLM 86, LABS.md).
- So for a countdown on our tower floors: teleport into the room, disable controls + hide (or not) on arrival, show 3 / 2 / 1
  as text on the beats, give controls back. In classic mode the cube still runs while controls are off, so the room needs a
  safe runway for the countdown's length -- or a time warp (1935) to slow it, which neither glungus level uses.
- Open: confirm which level he played (his save, once GD has written it); confirm the 2899 / 1932 key meanings in GD (a lab
  station: controls off for 1 s, then on).
