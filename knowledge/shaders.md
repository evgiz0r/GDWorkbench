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
