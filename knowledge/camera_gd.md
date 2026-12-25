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
- **A zoom (1913) keeps the view's BOTTOM where the camera puts it** (only for ground modes and bands on the ground: "Zoomed bands"
  below; also measured in the GDLM 96 zoom lab, DEPTH3D.md "Round
  8.3"). A zoom-out shows more ABOVE: the play drops to the bottom of the screen with empty sky over it; a zoom-in cuts the top.
  TowerOfSkill's base zoom 0.7 put every band 2 blocks under the view's middle. **Cure: a camera offset (1916) of
  -160 (1/z - 1) with the zoom** (0.7 -> -68.6, 0.5 -> -160): `tools/zoomcentre.js`, which make.js applies on every write.
  HouseAdventure's TV did it by hand (zoom 0.5, offset -155).
- **Our offsets did the rest.** typebuild's arrival slide (+84 held into TowerOfSkill floor 1's ship: the band's floor under the
  view, his 3 deaths of 3 there) -- now skipped when the new mode is banded; effects.js cameraBreath lifted +45 on top of the
  zoom's own lift (ThroughHell's UFO at 32 s) -- now it centres the zoom.
- **The cube camera in GD is a dead zone**, not lib/camera.js's follow (205 above the view's bottom): it moves up when the
  player's screen y passes ~250, down under ~70, settles grounded players at 120, mirrored upside down. lib/camera.js is off by
  up to ~4 blocks in ThroughHell's upside-down cube. **Fitted 2026-12-18** (VALIDATION.md "First catch", `tools/camvs.js
  --log-only` on 5 probe logs): the player's centre is held 120-230 units above the view's bottom (game units; mirrored in a
  320-unit view upside down), the target moves only when the player leaves that zone and the camera eases to it at 0.02 a tick;
  lib/camera.js track does it (DZ_*). Cube error vs GD: Stereo Madness 0.78 -> 0.14 block, Clutterfunk 1.61 -> 0.44,
  Deadlocked 2.06 -> 0.56, ThroughHell 1.11 -> 0.35. Open: Deadlocked's cube at 30-37 s still ~0.6 block low; the upside-down
  mirror is loose (~0.5 block).

## Ground modes keep GD's own framing (TowerOfSkill v13, 2026-12-01)

Evgeni on v12: "the player is too high after the first level". His v11 probe log on floor 2: the climbing cube at 82% of the
view's height right after the door, then 66-73% for good. That is the dead zone above plus the centring: a cube that keeps
climbing rides the dead zone's top edge (~250 of the camera's 320), at zoom 0.7 with the bottom fixed that is 55% of the view,
and the -68.6 centring offset lifted it to 70%. **Rule: the zoom's centring is for banded modes only; cube / robot stretches
get it taken off again** (`tools/zoomcentre.js` `groundModes(level, events, GD)`, a 0.4 s eased offset at each mode change on
the route; towerlab runs it after `fix`). Since 2026-12-18 lib/camera.js track has the dead zone, so tools/gdframe.js
(sceneview) and the workbench see a climbing cube ride the top edge as GD shows it. Open: tools/doorcam.js still eases its own
copy of the old follow (want / ease), and its towerlab offsets are tuned on it; move it onto track with a tower rerun.

## GDLM 98 camera lab (2026-11-30, played in GD from file, cleared, 5032 ticks)

- A zoom keeps the view's bottom fixed: confirmed (zoom 0.7 / 0.5 with no offset sit low, 1.4 high, as the sim said).
- The centring offset moves the camera by exactly its value going up (1.4 + 45.7) and a little down (0.7 - 68.6: centred to
  ~0.5 block).
- **GD never takes the camera under its ground floor (cam y 0).** At zoom 0.5 the -160 offset moved it down only ~70, then it
  stopped: a band that sits on the ground stays ~2 blocks low at zoom 0.5, and no offset can fix that. The sim (tools/sceneview.js
  `view`) now clamps the view's bottom at -CAM.BELOW the same way, so gdframe flags it. A big zoom-out of a ground-level band
  needs the band raised (or a smaller zoom-out), not an offset. The viewer (and so video.js) clamps the same way since
  2026-12-04 (`camFloor`): it had dropped HouseAdventure's TV view under the floor and cut the TV's top.

## Zoomed bands: GD's rule, measured (2026-12-23)

GD's own camera in the band lab's and the camera lab's probe logs (`node tools/camvs.js <log> --view --level <level>`, rows in
knowledge/labs/gdlm_band_lab_view.json and gdlm_98_camera_lab_view.json):

| band (sim y) | zoom | offset | GD: view bottom / middle | ours now |
|---|---|---|---|---|
| 0-300 | 1 | 0 | -10 / 150 | 0 |
| 0-300 | 0.7 | 0 | -14 / 214 | +1 |
| 0-300 | 0.55 | 0 | -18 / 273 | 0 |
| 0-300 | 0.5 | 0 | -20 / 300 | +2 |
| 0-300 | 1.4 | 0 | 36 / 150 | -1 |
| 0-300 | 0.7 | -68.6 | -83 / 146 | 0 |
| 0-300 | 0.5 | -160 | -80 / 240 | -13 |
| 0-300 | 1 | +200 | 190 / 350 | 0 |

**The rule: in a flying / ball / spider band the view is centred on the band as it is taken at its zoom (height H / zoom, grown about
its middle, the floor never under the ground), then the camera offset (1916) is added, then the bottom stops at -90.** So "a zoom
keeps the view's bottom" was true only for a band standing on the ground, because such a band grows upwards; a band above the
ground keeps its middle, and so does its view (TowerOfSkill v15's floor 2, "High bands" below, is this rule, not a riddle). Ground modes (cube,
robot) keep the bottom. lib/camera.js `want` (`bandMid`, given the zoom by `track`) and lib/vfx.js do it, so the workbench viewer
and every check see it; before, a zoomed band sat 46 to 162 units wrong and a band with an offset counted the offset twice (200
units in the band lab).

What it means for a level:
- **The centring offset -160 (1/z - 1) (tools/zoomcentre.js) is right for a band on the ground and wrong for one above it**: there it
  pushes the play down by its whole value (0.7: 2.3 blocks, 0.82: 1.2). Exactly, the offset a band wants is
  max(0, f - g) - (f - g) taken off, with f = the portal's floor and g = H (1/z - 1) / 2: the part of the growth the ground stops.
  tools/zoomcentre.js still adds the full value on every write, since it does not know the band (open; give the zoom its own offset,
  0 above the ground, and it leaves it alone). tools/gdframe.js says OFFCENTRE where it is 2+ blocks.
- tools/gdframe.js judges the band its portal sets at zoom 1 (`bandPlain`), where the play is built, and stops where a route dies (it
  went on over a ghost with a stale band). Over the 106 levels: 109 stretches flagged before, 47 now.

## The check

`node tools/gdframe.js [level ...]` (no args: the release levels; rules.js "framing"): along the route with the camera above, the
level's zooms (about the bottom) and offsets, HIDDEN = the band's floor / roof or a path block / hazard near the player out of the
view or at its edge for 0.25 s+, OFFCENTRE = a band 2+ blocks off the view's middle for 0.5 s+; static cameras (1914) skipped.
`--fix` sets the offsets over a flagged stretch to the zoom's centring value and carries the saved route over.

2026-11-30, after the fixes: all five release levels pass (were ThroughHell 4, HouseAdventure 2, TowerOfSkill 16).

## Open

- tools/zoomcentre.js and bands above the ground ("Zoomed bands"); a zoom's glide in GD is slower than ours for a few tenths of a second
  (worst 80 units off while 0.5 goes to 1.4).

## High bands (TowerOfSkill v15, 2026-11-30)

Evgeni's v15 run, floor 2's wave (portal at y 719, the room's floor at 615, zoom 0.7 with the -68.6 centring offset): in GD the
play sat in the view's top quarter and the room's floor mid-screen -- the view's centre ~637, about 80 under what the sim's
bottom-pivot model gives (719). It fits a zoom about the band's centre plus the offset. Floor 1's ship (a band on the ground,
clamped) looked right with the offset. Rule for now: the centring offset only for bands GD clamps at the ground; towerlab passes
zoomcentre.groundModes `highBand: 450`, so floors 2+ fly uncentred. **Settled 2026-12-23: "Zoomed bands" above**, the sim does it now.

## The band and the camera offset (HouseAdventure probe, 2026-12-04)

The probe played HouseAdventure's saved route in GD (knowledge/labs/house_tvship_probe_20261204.jsonl, attempt 1, muted) and
died at 23 s (tick 5543, x 7192.6) where the sim clears. x never parted. y parted at the TV's ship portal (x 6375, step
4887): from there GD's y rose ~1.7 a tick for ~70 ticks while vy stayed negative and the ground flag stayed on -- **GD's ship
floor slid up under the ship**, ~200 units, then stayed up after the camera snapped back down (tick 4960); the ship flew
~45-60 high and hit the block column at x 7215. At that portal a camera offset of +200 (1916 at x 6138, 0.92 s ease, the
TV-jump lift in tools/tvscene.js) was still easing in, with a zoom to 1.5. Reading (not measured yet): GD sets a flying band
from the camera, offset included, while the portal's band glide runs; the sim's band ignores the camera. The ball room
(ball portal x 14205, a -53 offset + zoom 0.75 easing in from x 14170) is the same case, and sits low in GD.
**Lab: `tools/bandlab.js`** (GDLM band lab, 8 stations: offsets set before / easing across / set after the portal, a zoom,
ball; hands-off = the floor, held = the roof).

**Run 1 (2026-12-04, from file, cleared, 8640 ticks; log knowledge/labs/band_lab_20261204.jsonl):** floor / roof (sim y):
control 0 / 300; +200 set before 200 / 500; +200 easing across the portal: the floor carried the falling ship up at the
offset's pace, ending 200 / 500 as the camera settled; -130 before: 0 / 300 (the floor stops at the ground); +200 set 0.8 s
AFTER the portal: 0 then 200 / 500 (the band follows a later offset); zoom 0.55 before: floor 0, roof over 489 (the held ship
still climbing: not measured how far); ball with -53 easing: 0 / 240; ball control 0 / 240.
**Rule (lib/physics.js offsetBand, `GDLM_OFFSETBAND=off` = old):** a flying / ball band = the portal's band moved by the
camera offset's y as it is at each moment (eased as the trigger eases), its floor never under the ground; its height
H / zoom (the zoom part a GUESS from station 6: 300 / 0.55 = 545 > 489). With it the sim replays the whole lab run within 6
units (was off by 270). Open: a negative offset on a band above the ground; the zoom's height measured; the portal's own band
glide (HouseAdventure's TV floor rose slower than the offset). **Check: `tools/bandcam.js`** (rules.js "band camera": LIFT =
the floor carried up, TALL = a zoom opening the roof over a route with no block over it). Design: a flying section keeps its
camera offset at 0 or under, and a zoomed-out one puts real (hidden) blocks on its roof.
**A zoom AFTER the portal (2026-12-12, RainbowRoad v10, Evgeni died at 18% in GD):** a camera-breath zoom (0.82) eased in
~9 s after the orange ship's portal; the sim grew the roof with it and the route flew 30 over GD's roof into a cube portal
at the band's top. GD killed him there; since then the sim takes the zoom's height only as it is when the band is set
(`s.obZ`; `GDLM_ZOOMBAND=live` = the old rule), and v10's route dies at 18.6% in the sim too. routecheck over 178 levels:
nothing else changed. typebuild also places no camera slide out of a banded mode (it fired before the portal, in the band).

## Static camera (1914), measured (GDLM static camera lab run 1, 2026-12-13, knowledge/labs/gdlm_statcam_lab_cam.jsonl)

camprobe's `cam` is the view's left / bottom corner: centre = (cam x + 284.5 / z, cam y - 90 + 160 / z); y reads 0 when the
bottom is at -90 (GD's clamp).
- A 1914 centres the view exactly on its target object as built and eases there over key 10.
- 110 = 1 exits back to the follow camera, easing over key 10; 465 = 1 did NOT make it instant (use key 10 = 0).
- 101 = 1 holds x only; y keeps following as usual.
- A zoom keeps the held centre (zoom 0.5: corner 5162 -> 4878 = 5447 - 569).
- A camera offset (1916) adds to a held view (+100: cam y 80 -> 180); the bottom stays clamped at -90.
- The follow camera keeps the player ~205 units from the view's left edge at zoom 1.
In the sim: lib/vfx.js (statics with exit / x only, centresOf for camera locks under a held view), viewer/index.html,
tools/sceneview.js; lib/physics.js staticBand ends a static band at an exit / x-only 1914 (the band after an exit is ASSUMED).
- A target moved by a trigger BEFORE the camera is met: the view (and the flying band) goes to where it is by then; moved later, the view stays (GDLM 84), unless key 212 = 1
  (a guess). In the sim since 2026-12-25 (`staticAim`, `GDLM_STATICTGT=0` = as built); the band is unmeasured in GD: Spectral Mansion is queued for it.

## A zoom + offset AFTER a wave portal moved GD's roof (Hellgate 1:34 v18 probe run, 2026-12-20)

The hard wave (portal x 8925, band 0-300 in the sim) rode the band roof at x 9820 (31.2 s) in GD exactly as the sim did. Then
a cameraBreath moment fired at x 11031.7: zoom 0.816 over 0.35 s with a camera offset -24.6 (1916, eased), both back over
1.8 s from x 11187. At x 11166 (34.0 s) the sim rides the roof at y 290 again; GD flew straight past y 300 into the blocks over
it and died at x 11187 (sim y 310.8). So in GD the roof was above 310 there (300 / 0.816 = 368 would fit a band re-taken with
the zoom). RainbowRoad v10 saw a zoom easing in long after a SHIP portal leave GD's roof alone (lib/physics.js offsetBand), so
the rule is not known: maybe GD re-takes the band when a 1916 offset fires, maybe wave differs from ship. **Checked the same night:** the area move was ruled out (v20 without it died on v19's exact tick, a separate wave rule), and the
flipped wave held under this same band roof at x 9820 in GD before the zoom, so the zoom + offset stays the likely cause. Not modelled; the
generator avoids it (tools/moments.js: no cameraBreath over a band part, g188). Settle with a band lab station: wave, zoom 0.8
+ offset fired 3 s after the portal, then hold up into a block row at y 300-330.


**Settled 2026-12-23 (full Hellgate, second GD play of the day, tick 13359; knowledge/labs/gdlm121_full_run7.txt): a camera offset
trigger (1916) met inside a band takes the band again, at the zoom target of that moment**, height H / z grown about its centre, even
when the offset itself is 0. The level's ship portal was taken at zoom 1 (roof 300, a ship tops out at 285); 40 and 300 units on, a
zoom of 0.82 / 0.88 came with an offset of 0, and GD's ship climbed to 299.3 where the sim held it at 285, then met a gravity portal from
above. With the rule the sim dies one tick after GD, same spot. The v18 wave above fits (roof 368), and so does RainbowRoad v10: its
last offsets came with the zoom back at 1, so its roof was the plain one where he died. lib/physics.js offsetBand, `GDLM_BANDRETAKE=0`
= old; `node tests/band_retake.js`; routecheck over the 68 levels with both triggers: only the sim-made speedrun copy of Snow Games
newly breaks. **For builders:** never plan a flight that leans on the band's invisible roof or floor; put blocks or D tiles there. And zoom back
at the end of a flying piece with the 1913 alone: a 1916 of 0 beside it re-takes the band at 10 rows while he is still flying (1 smooth
ship in 12 was thrown 60-100 units in one tick, 2026-12-24; `node tests/smoothship.js`).

## A zoom before a ship portal grows the band about its centre (Hellgate 1:34 v22 probe run, 2026-12-21)

The smooth ship (tools/smoothship.js) zooms to 0.9 over 0.4 s at x 22409 with a camera offset of 0, and its ship portal sits at
x 22485 (y 268.5): the sim's band 90-390, the zoom 0.975 of the way in at the portal. At x 23040 the route glides down with no
press; the sim's floor caught the ship at y 90, GD's ship fell on through it and died on the hidden saws under the corridor
(tick 16244, x 23046.7). Floors tried in the sim: 86 (the eased zoom about the centre) dies 15 ticks late; anything at 82 or
under matches GD tick for tick, death included. **Rule (lib/physics.js offsetBand, `GDLM_ZOOMBAND=bottom` = old):** the band is
taken at the zoom trigger's target, height H / z, grown about its centre (floor 90 - (333 - 300) / 2 = 73), never under the
ground. Fits TowerOfSkill v15's view (a zoom about the band's centre). routecheck over 208 levels: only Hellgate 1:34 changes
(and the hellgate lives planned route now clears). Open: the exact floor (one run puts it under 82), and whether the roof
grows up by the same amount (no route has touched it yet).
### The zoom grows the band about its middle (2026-12-21)
GDLM 120 v6 / v7 probe runs (knowledge/labs/gdlm120_v6v7_split.txt): a spider band set at 630 / 900 under zoom 0.7 had GD's roof
at 957.9 (the spider teleported to 944.4 = roof - 13.5). That is the band's height H / z grown about its middle:
floor = f - (H / z - H) / 2, roof = floor + H / z, the floor never under 0 (band lab station 6: zoom 0.55 on the ground,
floor 0, roof over 489 = 300 / 0.55 from 0). lib/physics.js offsetBand; `GDLM_ZOOMBAND=top` = the old guess (all growth on the roof).

## GD never zooms out past 0.4 (2026-12-23)

The dollhouse tower's end asked for zoom 0.185 (key 371); GD's own camera log stopped shrinking at 0.40 (GDLM 124 run 2,
`knowledge/labs/gdlm124_runs.txt`; one level, one run). So the widest view is about 1420 x 800 units (47 x 27 blocks): a
taller thing can never be shown whole, pan over it or build a small copy. The viewer clamps the same way (lib/vfx.js,
lib/look.js). Not checked: whether a flying band set under such a zoom uses the asked or the clamped value.
