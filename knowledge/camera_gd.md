# GD's camera against the gameplay we build

Evgeni, 2026-11-30, playing the five release levels in GD: "that bad view during modes where sometimes ground or floor is
hidden, while we are supposed to see it is one of the bigger issues"; "not centered to the gameplay, if there are structures on
the bottom as part of the path we should see them"; "we have good control over knowing what we see so as a rule we need to see
the gameplay we generated top to bottom (or what's needed)".

## What his probe runs showed (13 runs, 2026-11-30, probe mod tick logs: player p[], camera cam[])

- **GD's own flying camera is fine.** In ship / ufo / wave / swing the camera glides to the portal's band (~0.45 s, ease in-out)
  and holds it: the band's floor and roof sit at the view's edges (view bottom = band floor - 10 for the 300-unit bands). Ball
  (240) and spider (270) bands are held the same. lib/camera.js models this (BAND_RATE 4).
- **The robot is a ground mode** for the camera: followed like the cube, never banded (lib/camera.js `flying()` treated it as
  banded once, so the sim's view stayed on the floor while the robot climbed TowerOfSkill's rooms).
- **A zoom (1913) keeps the view's BOTTOM where the camera puts it** (also measured in the GDLM 96 zoom lab, DEPTH3D.md "Round
  8.3"). A zoom-out shows more ABOVE: the play drops to the bottom of the screen with empty sky over it; a zoom-in cuts the top.
  TowerOfSkill's base zoom 0.7 put every band 2 blocks under the view's middle. **Cure: a camera offset (1916) of
  -160 (1/z - 1) with the zoom** (0.7 -> -68.6, 0.5 -> -160): `tools/zoomcentre.js`, which make.js applies on every write.
  HouseAdventure's TV did it by hand (zoom 0.5, offset -155).
- **Our offsets did the rest.** typebuild's arrival slide (+84 held into TowerOfSkill floor 1's ship: the band's floor under the
  view, his 3 deaths of 3 there) -- now skipped when the new mode is banded; effects.js cameraBreath lifted +45 on top of the
  zoom's own lift (ThroughHell's UFO at 32 s) -- now it centres the zoom.
- **The cube camera in GD is a dead zone**, not lib/camera.js's follow (205 above the view's bottom): it moves up when the
  player's screen y passes ~250, down under ~70, settles grounded players at 120, mirrored upside down. lib/camera.js is off by
  up to ~4 blocks in ThroughHell's upside-down cube; **open** (fit it on the logs before trusting cube framing numbers).

## The check

`node tools/gdframe.js [level ...]` (no args: the release levels; rules.js "framing"): along the route with the camera above, the
level's zooms (about the bottom) and offsets, HIDDEN = the band's floor / roof or a path block / hazard near the player out of the
view or at its edge for 0.25 s+, OFFCENTRE = a band 2+ blocks off the view's middle for 0.5 s+; static cameras (1914) skipped.
`--fix` sets the offsets over a flagged stretch to the zoom's centring value and carries the saved route over.

2026-11-30, after the fixes: all five release levels pass (were ThroughHell 4, HouseAdventure 2, TowerOfSkill 16).

## Open

- **GDLM 98 camera lab, run 1 (2026-11-30, LABS.md): GD's camera y never goes below 0.** A downward offset (1916) moves the camera only as far as its height above 0: at zoom 0.7 the -68.6 offset applied in full (band ~0.5 block above the middle), at zoom 0.5 the -160 offset stopped after 70 (camera y 0) and the band stayed ~2 blocks low; +45.7 at zoom 1.4 applied in full. So a big zoom-out near the ground cannot be centred by an offset; the sim camera (lib/camera.js / sceneview) and tools/zoomcentre.js need the floor at 0 (open: the camera thread). Raise the band instead (play higher), or zoom out less near the ground.
- The cube dead-zone camera in lib/camera.js (viewer and checks).
