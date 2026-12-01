# Parts: play a level piece by piece while it builds

Evgeni (2026-12-01): "while we build we can already play sections/parts of the level. i would do a library of such and
update when needed, but ... its a hassle and spams the gd. but thats what i would want in the process that takes time".

## What it does

- **Every builder hands each part over the moment it is checked**: `tools/typebuild.js` each section (`s1`, `s2`, ...),
  `tools/towergen.js` each floor it keeps (`floor1`, ...; towerlab passes the tower's name). Nothing waits for the whole
  level.
- **The library** (`tools/parts.js`, `local/parts/<level>/`): the newest version of each part, with its own route. A part
  gets a new version only when it really changed (hash of its level), so a rebuild that leaves a section alone keeps it.
  A new build marks the old parts "old"; they stay playable until their new version lands.
- **One preview per level, one GD slot**: after every change the ready parts are joined end to end into
  `local/parts/<level>/preview.gdlvl`, named `GDLM P <level>` (GD's 20 characters). Each part sits behind a reset gate
  (stacked cube, gravity-down, normal-size, dual-off and its own speed portals), so it starts the way it was built whatever
  the part before ended in, and the song seeks to that part's own place (Song trigger 1934 on the main song). Installing
  it again REPLACES that one entry in My Levels, so GD holds one preview per level, never a pile; `GDLM` names hot-install
  with GD open (probe mod inbox).
- **The viewer**: the preview is also a build stage (session `parts`, `<level>_preview`) in the in-progress list, with the
  parts' own routes joined, so it replays at once; the level's own page (LEVELPAGE.md) already plays each section alone.
- **The shared folder**: a build in the cloud also copies the preview to `/mnt/project-files/previews/<level>.gdlvl`
  (+ a `.json` saying which parts and versions), where the PC thread picks it up.

## How Evgeni uses it

1. While a level builds, say **"install preview <level>"** in the PC thread ("Build the 3D story level").
2. The PC thread copies `/mnt/project-files/previews/<level>.gdlvl` to the PC's `local/previews/` (device_commit_files)
   when the build ran in the cloud, then runs `node tools/parts.js install <level>` (the newest of local/parts and
   local/previews; `--only s3` / `--from floor2` for some parts only). Same name each time: one entry in My Levels.
3. Play it; practice mode checkpoints work as in any level. When the full level is done, install the real one and
   `node tools/uninstall.js --only "GDLM P <level>"` (or keep the slot for the next build).

Installs still follow the install rule: only on his typed "install ..." in the PC thread. Auto-refresh on every part is
possible (the PC thread re-installs when the shared `.json` changes) but only if he grants it.

## Commands

```
node tools/parts.js list                       levels with parts: GD name, parts new / expected, newest change
node tools/parts.js show <level>               parts, versions, which are old, not built yet, does the joined route clear
node tools/parts.js preview <level> [--only s2,s3 | --from s3] [--out f.gdlvl]
node tools/parts.js install <level | file.gdlvl> [--only ... | --from ...]   (PC; tools/install.js --local)
node tools/parts.js remove <level>
```
Library: `PT.begin(level, {name, ids, song})`, `PT.put(level, id, {levelStr | spec, events | presses, label, songFrom})`,
`PT.compose`, `PT.preview`. A new builder calls `begin` when it plans its parts and `put` as each is checked.
Env: `GDLM_PARTS=off` (builders hand nothing over), `GDLM_PARTS_DIR`, `GDLM_PARTS_SHARE` (`off` = no shared copy).
Test: `node tests/parts.js` (two generated sections -> one preview whose joined route clears; ~8 s).

## Measured

- Handing a part over and re-joining the preview: ~0.1 s for two parts (tower trial, 2026-12-01).
- A 13 s two-section typebuild trial (cloud, cold): 24 s, both parts in the preview as they landed, joined route clears.

## Open

- A tower floor's route comes from towergen's repaired presses turned back into places; the floor alone starts on its own
  ramp, not the tower's door, so its first presses may miss: then the preview has no route (the viewer plays it as a
  ghost; GD play is unaffected).
- Only typebuild and towergen hand parts over so far; autobeat, story builders and planbuild do not.
- Parts carry no deco while the deco pass runs at the end (a part is the checked layout); a deco-stage part would need the
  deco pass per section (DECOART "per-section deco cache", PERF.md).
