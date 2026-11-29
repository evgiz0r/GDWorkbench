# LABS.md -- the lab queue: what we test in the real game next

Evgeni (2026-11-29): "lets also have some pending labs in the pipeline always to test something that we dont know or not
sure yet". A lab is a short GDLM level built for the probe mod to play hands-off: stations, one open question each, with
the sim's prediction per station in its `.probe.json`. Since probe mod v0.7.0 a lab plays **from its file, never installed**
(GEODE.md "Playback"): nothing is left in My Levels or the save.

**Rules**
- Keep **at least 2 labs `ready`** in this queue at all times. When one runs, build the next.
- A lab is `ready` when its `.probe.json` events clear (or end where planned) in the sim on current main. Re-check after a
  physics change (the tool's `--check`).
- **Ask Evgeni before each real-game play** unless he said "you can run for a bit" or gave a time window (GEODE.md
  "When a lab run may start"); the go must be his own typed message. Announce each run: level, ~how long (40-75 s measured).
- After a run: `node tools/labvs.js <probe.json>`, write the result here (date, agree / differ) and every DIFF row in
  PHYSICS.md (the mode's section or "Orbs and pads per mode"), then queue the re-run for after the physics fix.

**Run one**
```
node tools/probe.js play file:<lab.gdlvl> --launch --events <lab.probe.json>
node tools/labvs.js <lab.probe.json>
```
(labvs.js reads stations with `{n, label, from, at, sim: {maxY, minY, grav}}`; a lab whose stations have another shape:
`node tools/probe.js result` / `tools/probe_frames.js` until labvs.js reads it.)

## The queue

| lab | files | what it tests (open question) | status | last result |
|---|---|---|---|---|
| GDLM 79 dual lab | `tools/duallab.js` -> `levels/gdlm_79_dual_lab.gdlvl` + `.probe.json` | our dual physics (lib/dual.js, from the decompile) in every dual style and mode pair: band, mirroring, player 2's deaths | ran 2026-11-29 10:58 (from its record, Evgeni's go) | complete in the game and the sim; `labvs.js`: 0 of 13 stations differ (both players within 5 units; x identical to the step). Re-run after the next dual change |
| GDLM 77 missing physics lab | `tools/lab77.js` -> `specs/77_missing_physics_lab.json`, `levels/gdlm_77_missing_physics_lab.probe.json` | PHYSICS.md mismatch queue: mirror portal, pink pad in cube / ball / ship (6), pink orb (5), ship entry (7), UFO / robot / spider / swing (14), ball and ship on a 45-degree slope (4c), teleport at 0 / 45 / 90 (10), a block that lifts the cube, the green orb throw into the ground upside down (11) | ran 2026-11-29 11:44 (from its record, Evgeni's go) | death at station 19 as feared (flipped cube into the ground at vy -1.68; the sim lives); 17 of 19 agree, 12 swing differs by 5 (PHYSICS.md mismatch queue). Re-run after the fixes |
| GDLM 80 orb lab (re-run) | `tools/orblab.js` -> `levels/lab/gdlm_80_orb_lab.gdlvl` + `.probe.json` | the 8 DIFF rows after the physics fix: swing yellow / pink / red orb, swing red pad, black orb in cube and ship, wave blue pad, swing green orb | waiting for the fix | ran 2026-11-29: complete, 9 of 17 agree, 8 differ (PHYSICS.md "Orbs and pads per mode") |
| orb rows not in GDLM 80 | to build (`tools/orblab.js` + `knowledge/orb_modes.json`) | the rest of the unconfirmed rows: orbs and pads in ball, UFO, robot, spider; dash orbs in wave and swing; spider orb / pad in cube | to build | - |
| turned slopes | to build | mismatch 4c: a mini ship against a 22-degree slope turned 90 degrees (Bloodbath), an upside-down dual wave sliding into a floor slope | to build | - |
| teleport variants | to build after the ids are known | 2902 / 2064 and the teleport trigger 3022 (never guess an id: ask Evgeni what they are in the editor first) | to build | - |
| rotated gameplay tap timing | to build | mismatch 8: spider taps 2-3 ticks early after Dash's turn (tools/tas_trace.js) | to build | - |
