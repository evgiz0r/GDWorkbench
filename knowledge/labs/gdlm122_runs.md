# GDLM 122 Canvas Run in real GD (probe mod, played from file, nothing installed)

## Runs of 2026-12-23, first version (commit 2e696f20): 13 attempts, 13 as the sim said

| run | GD | the sim |
|---|---|---|
| the route, 50 screenshots | cleared | clears |
| every press 42 ms early | cleared | clears |
| every press 21 ms late | cleared | clears |
| held 15.8-16.6 s | died 17.28 s, ball | 17.28 |
| held 21.1-21.9 s | died 21.47 s, ball | 21.48 |
| held 26.4-27.2 s | died 27.11 s, ship | 27.11 |
| held 31.7-32.5 s | died 32.07 s, ship | 32.08 |
| held 37.0-37.8 s | cleared | clears |
| held 42.2-43.0 s | died 42.23 s, spider | 42.23 |
| held 47.5-48.3 s | died 49.25 s, ship | 49.25 |
| held 52.8-53.6 s | cleared | clears |
| held 55.4-56.2 s | died 56.84 s, ball | 56.84 |
| held 58.0-58.9 s | died 58.39 s, ball | 58.39 |

- Paths apart only for moments: 6 units for one tick at 21.53 s (ball), 1.2 at 36.33-36.46 s (robot), one tick per spider teleport,
  1.5 at 42.63 s (swing).
- 60 fps with 32,263 objects; 52 slow frames (worst 55 ms), only in the run that took the screenshots.
- The probe quits at the first clear, so a runs file must put the runs the sim clears LAST (tools/nightruns.js does since this run).

## What the 50 shots of the first version showed (GD beside the viewer at the same ticks)

- Position, colours, layers, moved groups, painted gates, wash at each gate, ending: the same as the viewer. No depth flip in
  any of the ~20 moved groups.
- BLOCKY: every circle or oval over ~60 units (gate rims, the sun, the big disc of the wedge painting) had a staircase edge:
  the still disc 1764 is an 8-unit sprite. Now built from squares (`tools/gdedge.js round`). Discs up to 50 units look round.
- FADES: small pieces (foam, windows, an orb) went grey and half clear within ~2 blocks of the screen's left and right side:
  GD's default enter fade, per object. Now off on every object of the level (keys 64 and 67, `gdedge.js still`).
- The viewer's player glow and its line trail are the viewer's own; GD shows the player's icon and trail.

## Third version in real GD (2026-12-23, commit 6354f5bf, 36,344 objects)

13 of 13 attempts ended as the sim said, death times within 0.02 s (outcomes and times compared, not the path tick by tick).

| run | GD | the sim |
|---|---|---|
| the route, 50 screenshots | cleared | clears |
| every press 42 ms early | cleared | clears |
| every press 42 ms late | cleared | clears |
| held 15.8-16.6 s | died 17.05 s | 17.06 |
| held 21.1-21.9 s | died 21.47 s | 21.48 |
| held 26.4-27.2 s | died 27.43 s | 27.44 |
| held 31.7-32.5 s | cleared | clears |
| held 37.0-37.8 s | cleared | clears |
| held 42.2-43.0 s | died 42.23 s | 42.23 |
| held 47.5-48.3 s | died 48.55 s | 48.56 |
| held 52.8-53.6 s | cleared | clears |
| held 55.4-56.2 s | died 56.61 s | 56.63 |
| held 58.0-58.9 s | died 58.38 s | 58.39 |

- 60 fps; no frame over 25 ms but one of ~34 ms at the start of some attempts (the screenshot run: 58.5 fps, a ~50 ms frame per shot).
- The build after it (fuller posters and brush strokes) changes drawing only: tools/playsame.js says the same play tick for tick.
- The 24 screenshots compared match the viewer's frames: position, colours, moved groups, gates, ending. What they did show: in the
  first wave he turned at row 0.97 (24.5 s) and 0.01 (26.5 s) of the screen, 0.08 s each (`tools/logframe.js`, GD's own camera).
  The wave now has zoom 0.80 (was 0.86), and a painting zoomed out under 0.9 leans in 0.05 before its gate, not 0.1; the frames
  reach further up and down so their ends stay out of the wider view. Same play tick for tick.

## Runs of 2026-12-23, fourth version (commit 7e3f1590): 13 attempts, 13 as the sim said

Nearer walls in the flown parts, a boat through the mini gate, shorter waits. The route, every press 42 ms early and 42 ms late, and the button
held at 15.8, 31.7 and 37.0 s cleared; held 0.8 s at 21.1, 26.4, 42.2, 47.5, 52.8, 55.4 and 58.0 s died at the sim's tick or one before it.

- 27 screenshots. One flaw no check had named: at 9.2 s the hanging column's lit cap covered the top half of the cube. GD draws T layers over
  the player, our viewer drew the player over everything. Fixed in the painter (a hanging column is now the standing one upside down), in the
  viewer (lib/scene.js) and in tools/overplayer.js, which then also named the boats: they hid half the sliding wave. Boats are on B1 now.

## Run of 2026-12-23, fifth version (commit 9d2c85a0): the route, 41 screenshots, cleared on the first attempt

The columns' caps and the boats no longer cover him. What the shots still showed, fixed in the build after it (drawing only, `tools/playsame.js`: SAME):
paint flying off a gate and the spider's leap lines lay over him (now B1, behind him); the see-through wash at a gate showed a grid where its tiles
overlapped (see-through tiles now only touch); diagonal seams in the lamp cones (a cone is a shaft and two sides); the end sign touched the cube
(higher) and its 0 read as an O (tools/glyphs.js: the zero has a stroke). That last build was looked at in the viewer, not played in GD.

## The sixth version (round two on his notes, commit d073850c), 2026-12-23
GD and the sim agree on all 10 attempts (the five deaths within 2 ticks); 60 fps.

| run | GD | sim |
|---|---|---|
| route, 49 screenshots | cleared, tick 18696 | clears |
| every press 42 ms early | cleared, tick 18696 | clears |
| every press 29 ms late | cleared, tick 18696 | clears |
| held 18.5-19.3 / 26.4-27.2 / 31.7-32.5 / 39.6-40.4 / 60.7-61.5 s | died, ticks 4506 / 6407 / 7680 / 9563 / 14566 | the same: pressed 0.4 s before the gate, dead before reaching it |
| held 47.5-48.3 s, 52.8-53.6 s | cleared | clears |

What only the screenshots showed, all drawing, fixed after it (same play for 15 input sets, not shot again in GD): the wave's sign lay on his way
(a sign now stands on the side he does not go); sheets that light up showed their tile seams (`Z.sheer`: tiles that fade may only touch); a lit
crayon block covered its yellow cap; half-faded arrows showed a bright diamond where two bars cross (a dull opaque pair with a white pair fading in
on top); two flown walls met in a straight cut (strokes of the next wall run into the last); gate arrows stood in the red teeth.
