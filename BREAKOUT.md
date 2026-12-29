# Breakout: GDLM 137, the prison level built new (2026-12-29)

Evgeni, 2026-12-29: "I want to redo the whole prison thing, just keeping the idea ... we start in some cell area, then we follow the other roommate, then we have
some paths where we need to follow him as it's somewhat randomized, but it still makes sense. In the end the roles are reversed, where my roommate starts getting
behind me and he shouts me the code and I need to lead him. I don't want to reuse the current stuff". So nothing of GDLM 119 (PRISON.md) is in it.

Song Chaoz Impact (NG 152047, his pick for the old one): period 0.342855 s, beat 0 at 0.3424 s. 112 s, cube / ball / robot / UFO / ship / spider / swing.

## The idea in one picture

The building is **cut open**. Everything he cannot be in is one dark mass of concrete; rooms and ways are cut out of it with a lit edge. At a split both ways are in
view, one over the other. Steel bars stand in each. A press takes him up, no press lets him drop, and only one of the two opens.

| beats | what | place |
|---|---|---|
| 0-16 | out of the cell, the friend runs ahead ("LET'S ESCAPE!", "FOLLOW ME") | cell block |
| J1 16-35 | cube, two ways | cell block |
| J2 45-68 | the alarm goes with the drop, guards come: ball | laundry |
| J3 73-92 | robot over, UFO under | kitchen |
| V 93-146 | ship: six bulkheads with three windows, one of four whole flights is open | air ducts |
| J4 147-168 | spider over, ball under | boiler room |
| J5 174-193 | 2x: cube over, robot under | hall over the yard, night |
| 193-223 | the song's calm: he trips, the player passes him, he shouts the code | old tunnel |
| D1-D4 224-290 | four doors with numbers, 3/8 1/7 4/6 2/9: the player leads | screens, sick bay, store, garage |
| 290-326 | through the wall into the dawn, down on a goods train | the city |

## How it is made

`node tools/breakout.js` (3 s) writes `levels/gdlm_137_breakout.gdlvl`; `--fixed 0000000000` (J1 J2 J3 V J4 J5 D1-D4) a copy with no roll in `local/breakout/`.

- **`tools/breakout/plan.js`**: the play. Each way of a junction is planned alone, from a flat run at the split's beat (x depends on nothing but the speeds, so a way
  fits wherever the line really comes from), with the doll house's `explore` as its room: every press needed, windows 117-200 ms, half a second of grace at each gate.
  All ways of a junction end on the same ledge at the same tick. `--fresh [--only J1.0,V.2]` flies them side by side (all 32 in ~100 s), `--join` puts them into
  `specs/137_breakout_plan.json.gz`.
- **`tools/breakout/level.js`**: one level with every way in it, the doors, the roll (one random trigger a junction at the start switches on that way's group; every trigger
  that belongs to a way is in it) and the lining: blocks along every cut, so the drawn concrete is concrete. Run by itself it plays four hands that show every way and
  every wrong door: each way clears, each wrong one kills (3 s).
- **`tools/breakout/places.js`**: twelve places as data (colours, back wall). **`art.js`**: mass, edges, platforms, red wire, doors, gates, train, camera, alarm.
- **`tools/breakout/cast.js`**: the friend and the guards run on the player's own planned path, a moment earlier or later: x locked to him, y as pieces of parabola (an even
  move and one with ease-in, rate 2). `breakout.js` checks after every build that everybody stays within 9 units of the path, whatever was rolled.

## What it taught

- **Both ways at once beats a teleport to a room.** A way is a "floor" of the doll house planner with rows of its own; two of them fit over each other.
- **A runner on the path must start where every roll is the same.** The first guards started inside a split, at the height of the other way, and flew over the roof.
  `cast.js` now refuses that, and the check above finds any other cause.
- **Structures in the room's own hue cannot be told from it** (readplay.js: 29 stretches): pale bodies with a white top and the place's own pattern, 3 left.
- **A killing strip is drawn as high as it kills**: the wire has a dark red bed (airhaz.js found saws between its zigzags).
- **Lines that end a lane need a reason to press**: the lower way ends one row under the meeting ledge, so its last jump is needed.
- **Flights are searched with feelers**: saws nearer than the built walls, only while searching, so no flight leans on a window's edge.

- **Red light over a room = the wall's own colour channel, not a see-through sheet.** In GD the sheet showed its joints as thin lines and stopped in mid room.

## State

2026-12-29: the first version (31f89de8) was played twice in real GD on the home PC, ways 0000000000 and 1112111111: both cleared at the first try, 60 fps median,
the sim's path all the way. What the pictures showed (alarm sheet, blocks through the red strips, cut gates, the numbered doors opening late) is fixed after it.
In the viewer: session `breakout`. Not installed, not uploaded. His verdict is open.
