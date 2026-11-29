# Brief: the 3D demo level -- every game mode in a 3D-ish scene (Evgeni 2026-11-29)

His words: "i want to make a demo level for all game modes in 3d, with cool transitions between the modes that change
a lot of height, better to have less 3d effect. they could be in a screen. or game play of the table itself (not on it,
as if its the screen). that way the effect of the 3d is reduced where you cant tell exact height."
Scenes he named: "cube is the first on a table with some kitchen artifacts / ship inside a tv, flying between clouds /
ball, on a football field, maybe something like the table but bigger / robot, a robot jumping in obstacle race (like the
one for dogs)".

Builds on the depth lab (DEPTH3D.md, tools/depth3d.js) and its rules in knowledge/checklist.md: nothing of the real
gameplay ever shows (cover from the first frame, GD's ground hidden), the scene starts after GD's first-attempt camera
(>= 0.8 s), the avatar turns with its path, the view keeps the avatar at one screen spot (no drift).

## The idea that makes it readable: less 3D where height matters

A drawn 3D view makes heights hard to read (the depth lab: jumps were hard to time, the scene drifted). So:
- **Ground modes with little height (cube, robot)**: on a surface seen at a mild angle, iso, like the depth lab.
- **Height modes (ship, ball, later wave / ufo / swing)**: the gameplay is FLAT, drawn on a screen inside the scene -- a
  TV, a monitor, the tabletop itself as a screen. The screen faces the camera almost head-on, so heights inside it are
  exact; the room around it is 3D, and the picture inside is 2.5D (see the next section).
- **Transitions are where the 3D shows off**: big camera moves between scenes (push into a screen, pull out, drop from
  the sky to a field), covered so the real level never shows.

## Inside a screen is still 3D -- 2.5D, not the 2D game in a frame

Evgeni (2026-11-29): "the tv should somewhat 3d as well, it shouldnt be just the original game with a surrounding".
So a screen scene keeps the gameplay on one flat plane (heights exact, the reason for the screen) but draws everything
with volume, like a side-scroller made of 3D models:
- the player is a drawn 3D model (the ship with pitch views by its climb / fall, the real icon hidden), never GD's sprite;
- walls / corridors are solid things with depth: cloud banks with a lit top and a shaded front, blocks as boxes seen a little
  from above, hazards as 3D shapes (pyramids, spiked balls) -- their hit edge stays on the plane;
- depth layers: near clouds big and fast, far clouds small and slow (parallax), light and haze by distance;
- the screen itself sits in the room at a slight angle with glass glare and the bezel, so the 3D of the room and the 2.5D of
  the picture read as one image.

## Scenes (first cut: 4 modes, ~15 s each, ~60-70 s with transitions)

1. **Cube -- the kitchen table.** The depth lab's table, dressed as a kitchen: a mug, a plate, a cutting board with a
   knife, a salt shaker, a fruit bowl, crumbs. Pyramids, boxes, pads, orbs on the dashed path between the props.
2. **Ship -- inside a TV, flying between clouds.** A TV on the kitchen counter / wall. The camera pushes into it
   (transition 1); inside, the ship plays on one flat plane but drawn in 2.5D: a 3D ship model between cloud banks with
   depth, parallax sky, the TV bezel and glass glare around it.
3. **Ball -- a football field.** Like the table but bigger, seen from a broadcast angle. The ball's gravity flips are the
   two touchlines: it rolls along the near sideline and flips to the far one. Goals, corner flags, the centre circle as
   landmarks; defenders / cones as hazards.
4. **Robot -- a dog agility course.** Hurdles, a tyre jump, weave poles, a seesaw, a tunnel; the robot's long held jumps
   over the hurdles, the tunnel as a low ceiling.

Later: wave (a ribbon in a monitor's oscilloscope?), ufo, spider, swing.

## Transitions (the big height changes)

- Cube -> ship: the cube drives to the end of the table; the camera rises and turns to the TV and pushes INTO its
  screen (zoom), and the screen's sky becomes the ship's world.
- Ship -> ball: the ship dives through the clouds; below, a stadium seen from high above; the camera drops to the field.
- Ball -> robot: the ball is kicked over the stand's fence into the park next door where the agility course is.
- Each one: the next scene is in place before the old one fades (no frame with neither), on a strong beat.

## Defaults until he says otherwise

- Song: one with clear sections for 4 scenes (pick from knowledge/free_songs.md if it may go public; else an official one).
- Difficulty: Easy-Normal (it is a demo of the look).
- Every scene is its own lab first (playable alone in GD, probe-checked), then joined.
