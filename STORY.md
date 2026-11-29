# Story transitions: a moment that hands off into the next part

Evgeni (2026-11-29): "we need to think about transitions in deco, sometimes a big effect happens, like a complete blackdown,
some animation thats transitions into the next section. you can imagine for example a screen going black, an airplane flying
and it "connects" with our ship gameplay. or somebody kicks a ball, and it connects to our ball. as part of the story
depending on the level. its pretty common story telling or "hype" moment".

## What exists (round 1, 2026-11-29)

- **`tools/storyfx.js`** -- the templates, each `(ctx, {t, ...}) -> GD objects` on a tools/effects.js context:
  - `blackout` -- dark over `lead` s up to the beat, hold, a fast lift (the reveal). B1, z order 40: sky, backdrop and B deco
    go black; blocks, hazards, portals and the player stay drawn, so the player is always clear.
  - `curtain` -- two dark panels close from the top and bottom (a gap around the player), part on the beat.
  - `handoff` -- the new mode's world MEETS THE PLAYER at the portal on the beat, then is gone. Drawings: ship = airplane
    from behind and above, ball = a figure ahead kicks a ball that arcs back onto the player (with a slight zoom out so the
    kick is on screen), ufo = a saucer comes down with a beam, wave = a paper dart zig-zags in, cube = a crate drops.
    Not drawn yet: robot, spider, swing (handoff returns []).
  - `darkHandoff` -- blackout + the drawing lit (his airplane example).
- **The orchestrator** (`tools/moments.js` plan): a big moment (size >= 1.15, or the level's peak) at a MODE change gets
  `handoff` (+ one other event) with `to` = the new mode; the peak gets `darkHandoff` + cameraBreath. Off: brief
  `"moments": {"story": false}`. tools/scenes/typefx.js draws them (FX + storyfx) and tags their triggers group 991, so the
  judge's flat-transition check sees them.
- **The lab**: `node tools/storylab.js --make [--check]` -> levels/lab/gdlm_story_lab.gdlvl (33 s, Polargeist; 4 stations
  on bar starts: 5.4 ship dark plane, 12.1 ball kick, 18.9 ufo curtain + saucer, 25.6 wave dart + camera breath). `--make`
  builds twice: once to get the route, then the drawings are aimed at the tick and height where the ROUTE takes each portal
  (the route may jump into a portal; y is read, not assumed) and `make --look` adds the deco (gameplay kept).
- **Clips page**: https://claude.ai/artifact/D3XAqcWjcaqg8av8Y9ZjsL (`tools/storyfx_page.html`; clips by
  `node tools/video.js levels/lab/gdlm_story_lab.gdlvl --from a --to b` -> local/storyfx/clips/, published beside the page;
  his 👍/👎 + notes in db `storyfx`).

## Rules the templates keep

- Deco + trusted triggers only (move, alpha, rotate, zoom); a run with them is the run without them (tests/storyfx.js).
- Fixed lines in the level: a drawing flies to a WORLD point (the portal on the beat), never a lock to the player's y.
  x moves are linear in world units, so a drawing keeping its screen place moves exactly with the player.
- Side view; nothing loops or flashes; dark silhouettes get a light rim (`sprite({rim})`) so they read on a dark sky; lit
  drawings inside a blackout.
- Z order on B1: kicker 56-57, beam 58, rims ~61, the drawing that becomes the player 65-68 (the check finds it there),
  dark 40-42.

## How it is checked

- `node tools/storylab.js --check`: lib/vfx.js poses the drawing as the viewer draws it at the portal tick: nearest piece
  within 25 units of the player = MEETS (round 1: 1-4 units on all four), and gone 0.3 s later.
- `node tests/storyfx.js`: every hand-off (lit and silhouette) meets a straight-line player and is gone after; deco only;
  the orchestrator picks hand-offs at big mode changes.

## Open

- Not seen in GD yet: a file lab run (`probe.js play file:levels/lab/gdlm_story_lab.gdlvl`, his go) would confirm the dark
  layer order (does B1 zo 40 cover the background art but not the blocks?) and the multi-group moves. LABS.md row.
- typebuild aims at `(floor + 1.5) * 30`, the section's floor, not the route's height at the portal: add the lab's second
  pass (read the route after the solve, re-aim, `--look`) to typebuild.
- Drawings for robot, spider, swing; a story per level theme (hell: a demon throws the ball; space: a rocket for the ship).
- Story moments that are not mode changes: a reveal of a new place, a camera turn.
