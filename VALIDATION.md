# VALIDATION.md -- close the loop against the real game

Evgeni (2026-12-18): "Sometimes there is nothing real to validate against besides just looking or the expectations ... or just
taste. But in many cases, you have the real GD to validate. On some assumptions that you are making. So this looping could close
much smoother."

Every level we build rests on things we take as true about GD: how the physics goes, when a trigger fires, where the camera
sits, how a spike or a glow is drawn, what lags. Most of them were never checked in the game. A note from him ("the camera is
wrong here", "this jump is not what the viewer showed") is usually one of those assumptions breaking. This doc is the flow that
finds them before he does, and it fixes the MODEL (the sim, the viewer, the generator), never just the level.

## The flow

1. **Name the assumption.** One line: what we take as true, which code holds it (lib/physics.js, lib/camera.js, lib/look.js,
   a generator...). It goes in the ledger, `knowledge/assumptions.json` (`node tools/assume.js list`).
2. **Can GD settle it?** Physics, triggers, camera, render order, lag: yes. Looks, balance, fun: no, that is taste (below).
3. **Look for evidence we already have, before asking for a run.** The PC keeps every probe-mod attempt (2000+ logs in
   `<GD>/geode/mods/gdlm.probe/attempts/`, each tick with player x / y / mode / gravity and GD's camera), the lab summaries in
   `knowledge/labs/`, visualmatch folders (`local/shots/visualmatch/`), recordings. A cloud thread stages them read-only
   (`device_stage_files`). Most first checks need no new GD play at all: the camera dead zone below came from logs that were
   already there.
4. **Compare with a tool, as numbers.** Never by eye alone.
   - `tools/probeagree.js` -- every attempt's death / clear step, game vs sim (physics, the broad net).
   - `tools/camvs.js <logs> [--level L | --log-only]` -- the viewer's camera (lib/camera.js track) against GD's per tick, `--view` with the level's zooms and offsets in;
     RULE (fed GD's own player) names a camera-rule miss, SIM adds the path; `--log-only` needs no level file.
   - `tools/visualmatch.js` + `tools/framediff.py <dir>` -- GD's own frames next to the viewer's at the same ticks, then
     camera shift, edge / contrast / bright ratios, colour and shape agreement per pair (CAMERA / EDGES / ... flags).
   - The lab vs tools (labvs, fxvs, towervs, turnvs, drawervs, optlab2 --vs ...) for one lab's stations.
5. **No evidence yet: batch it into the next lab.** One lab level, many stations, each a row of the ledger (LABS.md). **Ask
   Evgeni before each GD play on the PC** (GEODE.md "Playback"; and never while another thread's probe runs).
6. **Record the result in the ledger** (status + evidence), then **fix the model**: the sim rule, the camera, the look, the
   generator constant. Re-run the compare tool for the before / after number, and `tools/probeagree.js` / `tools/routecheck.js`
   when the physics moved. A difference we accept stays as `known-gap` with its work-around named.
7. **Every note from him asks: which assumption broke?** Add or update its row in the same change (CLAUDE.md "Every note he
   gives also asks: why didn't the AI catch it?").

## The ledger

`knowledge/assumptions.json`, one row per claim: `id, area (physics | trigger | camera | render | deco | perf | taste), claim,
model, status, src, ids, evidence, test {kind, cmd}, note, priority`. Statuses: **differs** (GD disagrees, fix open), **open**
(never checked), **partial**, **known-gap**, **confirmed** (with evidence), **taste**.

- `node tools/assume.js next` -- what to check next: differs > open > partial, weighted by priority and by how many objects of
  the release levels the claim is about. Take the top rows into the next lab.
- `node tools/assume.js check` / `node tests/assume.js` -- the ledger is sound (fields, statuses, evidence files, tools exist).

## No GD to check against: taste, made structured

Where only taste can judge (balance, fairness feel, endings, deco), the check is still a tool and a number, not a glance:
`tools/intentcheck.js` (a scene's intent list on the sim and its frames), `tools/judge.js` / `report.js`, gencheck and the
rules.js family, the visual judge's frame sheets, and his past verdicts (knowledge/critiques.md, design votes, deco taste). Each
such row in the ledger is `taste` with the check that stands in for GD.

## First catch: the cube camera (2026-12-18)

The viewer (and every tool that frames through lib/camera.js) kept the cube at a fixed 205 units above the view's bottom. GD's
camera is a dead zone: it holds while the player's centre stays 120-230 units above the bottom (mirrored upside down), then
eases to the zone's edge at 0.02 a tick. Fitted on GD's own per-tick camera in 5 probe logs (no new GD play):

| log | cube / robot error, old | with the dead zone |
|---|---|---|
| Stereo Madness (full run) | 0.78 block | 0.14 |
| Clutterfunk (practice) | 1.61 | 0.44 |
| Deadlocked (practice) | 2.06 | 0.56 |
| ThroughHell (ours) | 1.11 | 0.35 |
| FamilyGuard (ours) | 0.14 | 0.12 |

Open: Deadlocked's cube 30-37 s still ~0.6 block low; the upside-down mirror is loose; tools/doorcam.js keeps its own copy of
the old follow (knowledge/camera_gd.md). `GDLM_CAMDZ=0` = the old follow.

Also seen on the way (framediff on Stereo Madness and The Journey visualmatch pairs): the sim's view is ~3.6 units behind GD's
in x (under a frame); visualmatch's player-gap fit fails on Stereo Madness (90 units everywhere: its y offset); practice-mode
game frames carry the hitbox trail and buttons, so their edge ratios read low -- take visualmatch frames in normal mode.
