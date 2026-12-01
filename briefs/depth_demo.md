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

How, the Rage Quit way, but bigger and more 3D (Evgeni: "like a tv in a room, and i play in it, like rage quit, but more 3d
bigger"): Rage Quit put its level inside a tablet with the CAMERA, not by redrawing the level -- zoom 0.4-0.5, camera rotate
-15, offset y 60, a static camera on the device art (recipes in local/artlab/played/recipes.md, numbers in EFFECTS.md "Camera
and player triggers"). Here: the TV is big (its screen ~70% of the view, zoom ~0.7, not 0.4), set in a room drawn in
perspective with things in front of it (a sofa back, a lamp, a plant at the edge) so the room has depth; the play inside the
screen is the real level dressed in the 2.5D style above (its blocks drawn as boxes with volume, the 3D ship model over the
hidden icon, parallax clouds), the glare on the front layer. The TV and room ride with the camera (locked from >= 0.8 s, a
world cover before that).

## Scenes (first cut: 4 modes, ~15 s each, ~60-70 s with transitions)

1. **Cube -- the kitchen table.** The depth lab's table, dressed as a kitchen: a mug, a plate, a cutting board with a
   knife, a salt shaker, a fruit bowl, crumbs. Pyramids, boxes, pads, orbs on the dashed path between the props.
   **His scene notes (2026-11-29, "ill add slowly"):**
   - a closed closet just behind the table (the room gets depth: furniture behind the play);
   - a cat on the table that, while we play, slowly pushes a cup toward the edge (paw taps), until it falls off and breaks
     (a fall with a spin, shards and a splash on the floor);
   - then the cat notices us (turns its head, ears up), starts chasing a bit along the table behind the cube;
   - near the end of the table it leaps at us -- and that leap IS the transition: we escape (the scene change happens as it
     lands where we were).
   The cat walks on the table top in the same iso projection as the cube (tools/grounded.js: creatures move by the level's
   objects, never tied to the player's height); it stays off the path's danger zones and never covers a pyramid or the
   cube's landing spot; its chase is timed to the route, never touching the real gameplay.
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

## His notes after playing the scenes (2026-11-30 01:12, "its cool. i like the scenes")

Sketches in briefs/depth_demo_sketches/ (his own drawings): 01 the table path, 02 the ball rolling into the depth past a 3D
crate with jump arrows, 03 the ball's path past a 3D computer, then "jump on something", 04 the cube jumping off the table
INTO the TV from the side.
- **More 3D in some of the parts.**
- **The flying (ship in the TV) is tilted**, with a TV effect; **the TV is 3D and its screen smaller** -- the TV a real box in
  the room at an angle, the play inside a smaller screen, not a near-fullscreen picture.
- **The last part (ball) gets a 3D view too** (sketches 02 / 03): the path runs into the depth past 3D props (a crate, a
  computer), the ball jumps onto something, arrows mark the jumps.
- **The TV hand-over (sketch 04): the cube jumps into the TV from the side**, so the TV scene continues from the side. Best:
  the same TV turns to face us. If that is too hard: cut to the next scene with the proper 3D TV (smaller screen) and visuals
  that say "TV" -- a glitch / scanlines / a short static burst.

More (2026-11-30 01:15):
- **TV -> ball hand-over:** the ship flies OUT of the TV and becomes the ball -- not instant: 0.5-1 s where the next section's
  pieces move into place around the player (the player keeps going; the room re-arranges), then the ball part starts.
- **A busier table:** many glasses, spoons, forks, plates all over the table, not only on the path, so it looks natural --
  clutter off the path (never on the danger strips or landing spots).
- **The orb on the path must be needed:** the route takes it (a jump that only an orb press clears), not a free pass-by
  (the skippress / gencheck rule: an orb you can skip is a skip).
- **Sync to the song** eventually: the jumps, the cat's moves, the hand-overs on the song's beats (SYNC.md, loosely).

- **Props never hide the path** (01:22): "notice that we dont hide the gameplay. i drew specifically like the sofa, so we
  play in front of it and not behind". The path runs IN FRONT of big furniture (sofa, closet, computer, TV); anything nearer
  the camera than the path stays out of the path's screen corridor (the strip the cube, its jump arc and the next ~2 s of
  path cover), or is low / see-through. A little overlap at an edge is fine, never on the next jump.

- **Food on the table and things under it** (01:25): food (bread, fruit, a cake slice, a pizza box ...) on the table; under
  the table, items that foreshadow the next parts (a football, a toy plane, a game controller / small TV) -- the later scenes
  are hinted before they arrive.
- **No big empty areas: soft deco there** (01:25): wherever the view has too much empty space, small soft 3D / 2D deco -- a rug,
  a wall picture, a plant, a lamp glow, dust motes, a window with light -- low contrast, off the path (the rule above), so
  the room feels lived in. A check: the share of the view that is empty for 2+ s in a scene (not caught by a tool yet).

## His notes after GDLM 90 a27e27f9 (2026-11-30 02:51, "i like it")

- **The TV doesn't show all of the ship part**: "the ship is still on the bottom somewhere". Measured on his clear: the hole
  shows level y ~17-332 at the ship's column, so a ship on the floor (y 15, at 20.9-21.5 s and 32.9-34.5 s) shows 3 px and
  the floor cloud columns' bases are under the bezel. Raise the play (or the hole) by ~20-30 units, so the floor and the roof
  are inside with a margin (checklist "Gameplay inside a drawn screen").
- **More varied ship gameplay**: corridors at different heights, not one band height all through.
- **Soft animations on the clouds** (a slow drift / bob), and **the cat trying to hit us from outside the screen** for a few
  seconds (its paw swiping into the TV from the room side).
- **The same cat in the last part** ("he is cute"): one cat character through the level -- the kitchen, swiping at the TV,
  then in the room / ball part.
- **The transition to the last part (TV -> ball) is too quick**: give it more time (the 0.5-1 s re-arrange asked before is
  too short as built; aim ~1-1.5 s, on a beat).
- **The last part is not 3D yet**: the ball room still needs its 3D view (sketches 02 / 03).
- **A hand presses the remote when the TV switches channel** (02:52): at the channel switch (clouds -> desert), a 3D hand in
  the room clicks a remote's button (or the TV's own button), timed so the click lands on the switch; in the room, outside the
  screen, never over the play.

## The ending: GD inside the computer inside GD (2026-11-30 02:57)

His words: "here if we can just start playing something inside the screen as the last part, of a small gd level. will be cool
meta inside meta, we play gd level inside computer inside gd. making the screen slightly bigger for us to play ( like in the
tv, but still 3d ) and a level complete inside the computer".
- No black screen at the end: the room scene goes on to the end (BUILDING.md section 5 rule).
- The last part: the ball reaches the computer; the camera moves in so the monitor is a bit bigger (like the TV, still a 3D
  monitor at an angle in the room, not full screen), and inside its screen we play a short, simple GD-style level (cube, a few
  jumps) -- the real gameplay seen through the monitor, as the ship was through the TV, with all of it inside the screen
  (checklist "Gameplay inside a drawn screen").
- It ends with a "LEVEL COMPLETE" inside the monitor (our own drawn text and burst on the monitor's screen, not GD's), the room
  still lit around it (the cat can react), then the signature.

## His notes after round 4 (a86132cd, 2026-11-30 03:32, "ok a lot improved")

- **The cat at the TV is hard to see.** He wants the cat's paw to come into the TV and cover part of the gameplay for a
  while -- a slow reach in, a hold, a slow pull back (never a jump in one frame) -- while the route under it stays readable
  (it hides deco and the far part of the screen, never the ship or the next obstacle: checklist "big things stand behind the
  path").
- **The last 3D part (the ball room) looks a bit janky again.**
- **The play sits too low on the left** of the view there (the diagonal floor puts the ball near the bottom-left).
- **A click doesn't move us forward enough, so it feels almost like a spider from that view**: in the 3D floor plan a gravity
  flip rolls the ball across the room (wall to wall) and the view shows it as a sideways hop, with little forward travel.
  Each flip should read as going forward: lay the floor plan so the run's direction is the screen's main axis and a flip is
  a short crossing of a narrower floor, or stretch x / squeeze the cross-room distance in the view.
- **The ending stays in the same scene, no cut to a new computer** (03:32): "i dont want it flashing back a new computer. i want
  to play in that computer we jumped in. in that scene. and it goes sllooooooooooowly bigger until its full screen". The
  monitor the ball jumps into is the one on the desk in the room; the small GD level starts on THAT screen, in the room as it
  is (no flash, no swap to a separate big monitor), and the camera slowly zooms in on it over the whole ending until the
  screen fills the view -- "with the whole scene around" (03:33): the desk, the room and the cat stay drawn and zoom with it
  (they slide out of the frame as it grows; nothing is hidden or cut away). The play inside stays inside the hole all the way (checklist "Gameplay inside a drawn screen").

## His notes on round 5 (2026-11-30 04:26)

- **One cat, the same drawing everywhere**: "the cat is ugly in the second, can we reuse the exact same one as in the first
  table?" -- the kitchen table's cat (tools/depthprops.js) is THE cat; the TV-paw cat and the room cat use the same model
  (same shapes, colours, proportions), only posed / scaled.
- **Slower motions around the play**: "the switching is fine, but the motions around have to be slower. the hand the cat,
  slower movements" -- the remote hand and the cat move at least ~2x slower (each move 0.6-1 s+, eased), the channel switch
  itself stays as it is.
- **The last part (the room) looks skewed / warped and janky**: "the last part is scewed with no gameplay. it looks bit
  wrapped". He wants the SAME view as the kitchen table -- the table's iso projection, extended down to the floor -- so the
  room part is drawn in the one projection the level already uses (no new skew), with the gameplay visible in it.
- **More behind the TV** (04:28): a picture on the wall behind the TV -- a framed picture of the cat holding a cup (the same
  cat, a wink at the cup it pushed off the kitchen table). "its all the same cat."
- **Transitions are too instant**: "we should slowdown a bit and show the effect, otherwise its instant" -- every hand-over
  (table -> TV, TV -> room, room -> computer) takes its time: ~1-1.5 s where the effect is seen happening (the zoom, the
  static, the pieces moving into place), eased, not a cut. Slow motion on the player during it is fine (checklist "a
  no-gameplay story moment is slowed down so it reads").
- **The jumps into the next scene are the biggest problem** (04:32): "maybe the most is the insta jumps into the next scenes
  ... it would be nice if the next section is not just jumpy". His suggested recipe when the rest of the scene is hard to
  carry along: at the last jump into the TV, slow down; everything but the TV fades away; the camera zooms slowly into the
  view the next part wants; then the next part's objects fade / move in around it. Use that (or any smoother way) at every
  hand-over: one object carries the eye across (the TV, the monitor), the rest clears and re-forms, nothing pops.

- **The cat at the TV, redone** (05:17): "the cat looks bad, his arm extends too bad without his body moving". The cat (the
  same model as the kitchen table's) jumps up onto the TOP of the TV (like the kitchen cat's jumps), sits there, then reaches
  down over the screen: when its arm goes down, its body leans / shifts down with it (shoulders follow the paw, the tail
  balances) -- never a paw stretching on its own from a still body. After a while it jumps off again. All moves eased and
  slow (the round 5 note).

## His notes on the next round (2026-11-30 05:20)

- **The room looks much crisper** (good).
- **The ball still doesn't work: he can't see it** in the room part -- the player (or its drawn ball) is not visible there.
  Check every frame of the room part for the drawn ball on screen (tools/deathvis.js / actorview.js style check).
- **The cat jumping after us is out of the frame** -- its chase must happen inside the view (actorview.js "hidden creature").
- **There is still a "jump" when the computer screen transitions after the zoom**: the cut from the zoomed monitor to what
  follows is visible.
- **Remove the GD level inside the computer** (this replaces the 02:57 "GD inside the computer" ending): no small level in
  the monitor; the level ends with GD's own regular level-complete effect, the room still lit around it.

## Defaults until he says otherwise

- Song: one with clear sections for 4 scenes (pick from knowledge/free_songs.md if it may go public; else an official one).
- Difficulty: Easy-Normal (it is a demo of the look).
- Every scene is its own lab first (playable alone in GD, probe-checked), then joined.
