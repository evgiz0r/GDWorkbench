# The release levels page

Evgeni (2026-11-29): "lets have a page about progress of these 5 levels", "with place to comment and link or something".
The 5 levels of the first release (project memory "Release catalogue"): short Hellgate, cat and TV (GDLM 90), tower of
faces (GDLM 89), Highscore auto (GDLM 93), sword and laser. Upload names (Evgeni 2026-11-29): ThroughHell GDWB, HouseAdventure GDWB, TowerOfSkill GDWB, BoringAuto GDWB,
FamilyGuard GDWB (field `upload` in the json; the end sign carries a small "GDWorkbench" line to match).

**Page:** `link:release` (private). Per level: the goal in one line, the song, the
version, a 5-step track (plan, building, in the viewer, in GD, checked in GD), pictures, done / open, links (▶ the phone
viewer at that level, the level's thread), and a note box for him.

## Release builds

- **All five are on the server (2026-12-02, shared by Evgeni from GD):**

  | level | online ID |
  |---|---|
  | ThroughHell GDWB | 153375120 |
  | HouseAdventure GDWB | 153374442 |
  | TowerOfSkill GDWB | 153375338 |
  | FamilyGuard GDWB | 153374554 |
  | BoringAuto GDWB | 153319802 |

  **The GD list** "GDWB evgiz0r" holds all five: list ID **2794901** (Evgeni made it in GD, 2026-12-02; `gd_list` in the
  json, shown in the release page's header and on the welcome page's "Just go play" band with a copy button).

  Field `online_id` in the json (the page shows it on each tile and card; the welcome page's cards in showcase/index.html
  carry the same IDs). **Open, his to fix in GD:** HouseAdventure GDWB went up with an empty description; TowerOfSkill GDWB
  and FamilyGuard GDWB still carry the old github.com link text, which GD shows as *** (knowledge/descriptions.json has the
  fixed text, PR 407).

- **ThroughHell GDWB: v5.19 is the current candidate** (PR 390, file `levels/gdlm_44_hellgate_short_s_a_new_world_every_2_bars.gdlvl`),
  not signed off yet. Six sections, one mode each (cube upside down, ship, ball, wave, robot 2x, spider 2x), 2% ending, no jump
  indicators; landskip / cliffspikes / gateseal / spiketop all 0. It becomes the release build when Evgeni says so.

## Published after the first five

`later` in the json (the page and `examples/release/` show only the first five):

| level | online ID | shared | file, doc |
|---|---|---|---|
| Snow Games | 153471009 | 2026-12-04 | DEPTH3D.md |
| Rainbow Road | 154040748 | 2026-12-16 | LOOP.md |
| Singularity Race | 154695147 | 2026-12-27 | `levels/gdlm_123_turning_tower.gdlvl` at commit d7218a29 (updated 2026-12-27 evening; first share f26f6e94), TOWERS.md |
| Claude Slop | 155018239 | 2027-01-02 | `levels/gdlm_140_claude_slop.gdlvl` at commit 277f4112 (PR 1154), SLOP.md. Not on the public site until he says so |

A new version goes in with `tools/install.js` (GD closed), which keeps the online ID, so his Share updates the same level.

## Files

- `knowledge/release_levels.json` -- the data, by hand. **Each level's thread updates its own entry** when its state moves
  (stage, version, done / open, shots), commits, and refreshes the page (below).
- `tools/release_data.js [--shots]` -- -> `release/data.json` (+ each level file's last commit); `--shots` renders the
  pictures into `release/shots/` (`{file, t}` via `tools/thumb.js --at`, all times of one file in one render; or
  `{img, crop}` = a crop of a picture the thread already made, e.g. in /mnt/project-files/). ~30 s for all.
- `examples/release/` -- the release levels themselves as `<UploadName>.gdlvl` + README, copied from each entry's `level` by
  `node tools/examples_sync.js` (release_data.js runs it). **When a release file moves, point `level` at it and run the sync
  in the same commit**; `node tests/examples_release.js` fails while the copies are stale.
- `release/page.html` -- the page (db `notes`, `send`; comments for 📨). Test: `node tests/release_page.js`.

## The main levels' solver data

A folded "Main levels: our solver" card under the five levels (Evgeni 2026-11-29): per main its v2 score, the newest solve
time (CPU, mode, date, "older code" when physics / route changed since) and its two hardest 5 s sections. `release_data.js`
reads them from showcase/mains.js (numbers only, tools/showcase_mains.js), so rebuild that first.

## Refresh

```
node tools/release_data.js --shots
```
then publish `release/page.html` with `files` = `data.json` + every `shots/*.jpg` (paths relative to release/) to the same
URL (Artifact `url` from another session: read it first). Republish in batches, not after every small change.

## His notes

Each note is a doc in db collection `notes`: `{level, label, note, at, seen, reply}` (level = the id in the json:
hellgate, cat_tv, tower, highscore, sword). A level's thread reads them with ArtifactData `list` collection `notes` on the
page URL, and marks the one it handled with `update` `{seen: true, reply: "<one line>"}` (the page folds it to "seen by
Claude" and shows the reply). 📨 also sends new notes to Claude as a comment.

## Known

- `thumb.js --at t` alone sometimes rendered the wrong moment in the cloud (a static camera / teleport level drew a
  later frame); several times in one call (`--at a,b,c`) is right for most levels. GDLM 89 and 90 use their threads'
  own sheets as crops for now.
