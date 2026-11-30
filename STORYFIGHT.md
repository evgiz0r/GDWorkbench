# Fighting the deco (STORYFIGHT.md)

Evgeni (2026-11-29), the 5th catalogue level: "interaction with the deco". A family of cubes gives the player a sword.
Skeletons rise from the ground and run at them; a jump into one cuts it down. Then the family gives a ship with a laser,
and big wraiths drift in. A corridor turns the player back into a cube, the family says it is over, the city, the end.
Monsters never kill directly: a monster that gets past reaches the family, and THEN the player dies.
Follow-up: "need a good animation when we hit the monsters so its clear they are hit. maybe will balance later for them to
have more lives than getting one shot" -> every hit flashes, shakes, slashes and chips; hit points are a setting per monster.

- Level: `specs/95_the_family.json` (GDLM 95, song Sheol by Xtrullor, CC BY-SA), scene `tools/scenes/storyfight.js`.
- Kit: `tools/storyfight.js` (base, family, hops, say, sword, skeleton, laser, wraith).
- Safe transitions: `node tools/storysafe.js <spec>` (below).
- Test: `node tests/storyfight.js` (no press -> death through the family; a jump / a shot -> a clear; the solver finds them; hp 2).

## GD's interaction triggers (keys from 48 rated 2.2 levels on the PC)

Read with `node tools/itemkeys.js --ids 3604,1815,1816,1595,1616` over local/community; the event numbers from GD's
`GJGameEvent` enum in the Geode bindings (bindings/include/Geode/Enums.hpp).

| object | keys | what |
|---|---|---|
| event trigger 3604 | 430 events, dot-separated; 51 group | once fired (x, usually at x -15 = on load) it SPAWNS group 51 each time one of its events happens. 69 JumpPush (the button goes down, any mode), 70 JumpRelease, 12 NormalJump, 16 / 17 ship boost start / end, 71-74 left / right push / release, 64 checkpoint respawn |
| collision trigger 1815 | 80 block A id, 95 block B id, 51 group, 56 activate, 93 on exit, 138 = 1 player 1 is A (200 player 2?) | spawns group 51 (the group holds spawn-triggered triggers, 62) when A meets B (glungus group 168, level 148904112 group 959) |
| collision block 1816 | 80 block id, 94 dynamic, scale 128 / 129 | no hitbox of its own for the player |
| touch trigger 1595 | 51, 82 toggle mode, 81 hold mode, 198 P1/P2 | not used here |
| stop 1616 | 51 group of triggers, 580 mode | ends the skeleton's run on its last hit |

In the sim (lib/physics.js, "listeners"): a fired 3604 / 1815 goes into `s.lis`; each tick an event trigger spawns on a
press (69) or a release (70), a collision trigger when its overlap starts (or ends, 93). The spawns are logged in `s.slog`
and lib/vfx.js plays their visual triggers in the viewer from the route's end state. The solvers' memo keys carry the
switched-off groups and the queued spawns (LISKEY), so a missed monster's later death is not merged away.

## The design, as built

- **The player looks stopped** while GD runs on at 1x: everything in view is locked to the player x (the sky and our own
  ground are bands even in x, GD's own ground is hidden by options 2899 key 161), and no world prop is in view: the scene
  keeps props out of [stop start - 280, stop end + 400].
- **The family**: three cubes with eyes behind the player (x -55, -95, -135), locked to the player x; hops are move loops;
  a tall collision block (id `family`) behind the player.
- **The kill**: a hidden spike (channel opacity 0) locked to the player x and y, off at the start. A monster's body block
  (id `body`) meeting the family block spawns: the family blinks, the screen shakes, 0.3 s later the spike is on.
- **Skeleton**: buried upright (only the skull out), a mound of dirt; wakes `dWake` ahead (skull shakes), rises in `rise` s,
  runs at `speed` with its legs swinging; placed so it meets the player at `tHit`. Its hit box is the upper body (y 48-112
  for the 110-tall one), so only a jumping player reaches it. Measured on the test: a 0.45 s press window.
- **Hit stages (hp)**: block j on; hit j switches it off, flashes the monster white (colour to white, 0.07 s later back over
  0.25 s), shakes (1.5, the last 2.5), draws a slash over it, throws a chip; not the last: knocked back 260 ahead (it comes
  again), block j+1 on 0.35 s later; the last: the run is stopped, skull / torso / legs fly and turn, it fades, its body
  block is switched off.
- **Sword**: drawn at the first family cube, moved into the hand; a press (event 69) swings it 100 degrees about the hand
  and back. The hit is the player's own jump, the swing only shows it.
- **Laser**: a press spawns the beam on (330 long, a collision block id `laser` in it) and 0.12 s later off. A beam meeting
  a wraith's stage block hits it. After the ship part the beam is drawn at opacity 0.
- **Wraith**: a hooded soft shape (additive colour, 0.75 opacity) at height `y`, bobbing, drifting at `speed`; 180 ahead
  at `tMid`. The last hit: it swells (scale 1.35) and fades.

## Open (unchecked in GD: a lab before the release, LABS.md)

- Does a collision trigger fire when a block is TOGGLED ON already overlapping (the hp stages rely on the player having
  left by then; the beam is toggled on onto a wraith)?
- Does a toggled-on hazard locked on the player kill at once?
- Is GD's background texture covered by our sky bands everywhere, and does the ground strip hide the buried skeletons?
- Lock to the player with a move on top (the family walking in) adds in GD as in the sim?
- Options 2899 key 165 (disable player 1 controls, glungus uses it 20 times) is not used: a press in a stop only jumps.

## Safe transitions (Evgeni 2026-11-30, for every level)

"in transitions where no gameplay is done i shouldnt be able to die or skip anything." The stops (the family talking, the
ship hand-over) and the corridor back to the cube are played held all the way and tapped every 0.3 s by
`node tools/storysafe.js <spec>`; all 8 cases clear on GDLM 95. What made them safe: the ship portal stands two high (a jump
in the stop cannot pass over it), the ship part's roof is solid only flat at row 10 (the walls closing in are background, so
a held ship slides the roof), and the cube portal covers the corridor's whole height. Play resumes at least 0.5 s after a
stop (first skeleton 11 s after, first wraith 6.8 s after the ship portal).
