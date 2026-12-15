# Ring labs in GD, probe runs 2026-12-15 (00:00 UTC+?): planet, wave ring, ship ring, hop loop

Each played from file with its .probe.json (`node tools/probe.js play file:levels/lab/<lab>.gdlvl --events <lab>.probe.json --launch`),
compared with `node tools/turnvs.js` (world coordinates). Shots every 1-2 s stay local (GD's art): local/shots/looplab/<lab>_t*.png,
sheets planet_sheet.png, rings_sheet.png.

| lab | result | game vs sim |
|---|---|---|
| GDLM planet lab | CLEARED, 5873 ticks (end freeze at x 7312.8, 23.48 s) | gap 0-1.3 units all run (the player runs flat at y 675, the world turns) |
| GDLM wavering lab | CLEARED, 5191 ticks, 166 presses | gap 0-1.8 units all run |
| GDLM shipring lab | CLEARED, 5260 ticks, 202 presses | gap 0-1.2 units all run |
| GDLM hoploop lab | DIED tick 677 (2.82 s) on the top-right corner saw (1707 at 872, 752 world), before the first press (1855) | game y 5.5 lower than the sim from 2.55 s (819.5 vs 825.0), then the saw |

## Planet lab: does the planet stand still (rotate 1346 CCW + camera rotate 2015 to cancel)

Measured from the 24 probe shots (1 a second), planet centre = centroid of its blue rim pixels, cube = the lime pixels:

- **Yes, from 3 s to 23 s the planet stands still and centred**: centre (510-511, 320-322) px in 1024 x 640 in 18 of 21 frames, 519-520
  / 316-317 at 4 s and 8 s (a ~9 px shift, likely the 1914 static-camera chain's 0.5 s step), the crater texture identical frame to
  frame (PSNR 43-55 dB on the centre crop against the 3 s frame). GD's 2015 sign cancels the 1346 turn: no double spin.
- **The first ~2.5 s are a lead-in**: at 1 s the planet is top left (centre 325, 187), at 2 s the camera is turning (the "ATTEMPT 1"
  text drawn rotated ~90 degrees) and the planet off centre (540, 277).
- **The cube goes round clockwise at a steady ~75 degrees a second** (screen angle from the planet centre: -36, -112, 174, 97, 24,
  -51, ... at 2, 3, 4, 5, 6, 7 s -> ~4.8 s a lap), at 200-205 px from the centre on the rim, up to 260-293 px in jumps
  (straight out from the planet). At 24 s the end (level complete particles) shifts the view.

## Planet lab v2 (#750: the last lap fades out, short tail), run 2026-12-15 00:03

CLEARED, 5393 ticks (end freeze at x 6688.3, 21.48 s); game vs sim 0-1.3 units all run. Shots 17-22 s: the hazards and blocks fade
out through the last lap, the planet stays still and centred, the cube clears to the end; at 22 s the level-complete effects shift the
view as before. Sheet local/shots/looplab/planet2_end.png.

## Planet lab v4 (#751 covered start + smoother camera chain, #752 empty background, start on the planet), run 2026-12-15 00:06

CLEARED, 5333 ticks (end freeze x 6610.4, 21.23 s); game vs sim 0-1.3 units. Background empty (no stars). Planet centred and still
from 3 s to 21 s at (510-511, 320-322) px; the ~9 px "jerks" at 4 s and 8 s are a measuring artefact (more blue blocks on the rim in
those frames pull the centroid: 29957 / 30076 rim pixels against ~28460), not the camera. **The start is unchanged in GD**: at 1 s the
planet is top left (325, 187) and fully visible, at 2 s (532, 290) with the camera still turning ("ATTEMPT 1" drawn rotated) -- no
cover seen in either shot. Likely the known first-attempt rule (EFFECTS.md: a camera lock fired before ~0.8 s never engages on the
first attempt), so a camera-locked cover stays parked; a cover pinned to the world at the start, or a later start, would show.
Frames local/shots/looplab/planet4_t*.png, sheet planet4_sheet.png.
