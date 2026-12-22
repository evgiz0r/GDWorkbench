# GD 2.2 shader triggers

Evgeni 2026-12-15 (RGB dream): "something more warping ... still playable ... still geometry dash in that feel".
Shaders are full-screen post effects round a point / the player, not clipped to a window. Our viewer and renders do NOT
draw them: judge them only in GD (probe screenshots). Lab: `tools/warplab.js` -> GDLM warp lab (LABS.md).

## Sources (read, never guessed)
- Ids: lib/objects_frames.js button frames. 2904 setup, 2905 shock wave, 2907 shock line, 2909 glitch, 2910 chromatic,
  2911 chromatic glitch, 2912 pixelate, 2913 lens circle, 2914 radial blur, 2915 motion blur, 2916 bulge, 2917 pinch,
  2919 grayscale, 2920 sepia, 2921 invert, 2922 hue, 2923 edit colour, 2924 split screen.
- Keys: iArtie/GD-2.2081-Decompiled `src/Objects/ShaderGameObject.cpp` getSaveString; which key goes to which argument:
  `GJBaseGameLayer::triggerShaderCommand` there, argument names from geode-sdk/bindings 2.2081 GeometryDash.bro.

## Keys
| key | field | key | field |
|---|---|---|---|
| 175 | speed | 176 | strength |
| 177 | time offset | 179 | wave width / size / modifier |
| 180 | targetX / thickness / radius | 189 | targetY |
| 181 | fade in / fade | 182 | fade out |
| 183 | inner | 184 | invert |
| 185 | flip | 186 | rotate |
| 187 | dual | 188 | useX (target bool) |
| 190 | useY / follow | 191 | outer |
| 192 | disable all | 194 | snap grid / pinch Y |
| 196 / 197 | z layer min / max (2904; 0 = 1..15) | 290 / 291 | screen offset X / Y |
| 512 | max size / pinch radius | 513 | animate |
| 514 | relative | 515 | hard edges / empty only |
| 10 | duration (fade time) | 30 / 85 | easing / rate |
| 51 | target group | 71 | centre group / tint / ref channel |
| 138 | target player 1 (-> target -1) | 200 | target player 2 |
| 201 | follow cam / player | | |

## Per trigger (argument order of the call)
- Bulge 2916: fade 10, bulge 176 (about 0..1; tan blows up near 1.11), offsets 290/291, radius 180, target only if 188.
- Pinch 2917: X if 190 (target 180, offset 290, radius 512, modifier 179, target bool 188); Y if 194 (target 189, offset 291).
- Lens circle 2913: fade 10, size 179, fade 181, strength 176, target, tint channel 71, offsets.
- Radial blur 2914: fade 10, size 179, intensity 176, fade 181, ref channel 71, offsets, target 188, empty only 515.
- Shock wave 2905: speed 175, thickness 180, strength 176, width 179, fade in / out 181 / 182, time offset 177, invert 184,
  inner 183, offsets, target, follow 190, relative 514, outer 191, max size 512, animate 513, fade 10, easing.
- Chromatic 2910: X if 188 (180), Y if 190 (189).

## Unknown (the lab answers)
Value sizes that read as "warped but playable"; whether 2904's z layers keep the player unwarped. GD run: not yet.

## GD run (warp lab, laptop, 2026-12-15, two runs, both cleared, game = sim)

His verdict: "they were all pretty decent ... the pinch really wrapped because things were appearing in the middle it was
weierd. some effects obviously were way too wrappy and gameplay was completely distorted. but a tiny bit of those here there
should add some more fluid effects, especially in dreamy and planety and colorful stuff." From the 66 edge shots:
- bulge (2916): 0.3-0.6 easy to read (0.3 at radius 0 barely shows); 0.9 / radius 250 a strong fisheye, still playable.
- chromatic (2910): playable at every step; offset 1 a nice subtle fringe. Safe.
- deep mix (bulge + chromatic + wave): playable at every step, step 3 a heavy RGB split.
- shock wave (2905): a strong burst at each step's start, gone by mid-step. Do not use in play (2026-12-21, RGB dream in GD): the
  picture is torn along its front for ~0.8 s, platforms step apart and bend, at strength 0.3 and still at 0.1; rules.js "shock wave".
- pinch (2917): steps 2-3 shrink the level into a thin strip mid-screen. Do not use.
- radial blur (2914): step 1 already smears the floor, 2-3 lose the spikes. Do not use in play.
- lens circle (2913): nothing visible in any shot: the keys as written do not work (open).
Caps for gameplay: bulge <= 0.5 (radius ~400), chromatic <= 1.5, no shock wave / pinch / radial / lens.
First use: RGB dream v39 (tools/rgbdream.js `--warp`, RECURSION.md "v39").
