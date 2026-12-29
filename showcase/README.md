# The first-contact showcase page (public: the site's front page)

Evgeni, 2026-11-28: a page he can point anyone to (players, creators with an audience) next to Hellgate in the game:
what the project can do -- layouts, section generators, solver paths, videos, themes, animations, use cases, the main
levels' difficulty, a review of Hellgate. Plus a short first message (`intro.md`).

**The page is about the workbench itself, not about a level** (Evgeni 2026-12-27, on the version built round the turning tower: "No, I
don't want it. I wanted to be still about the workbench itself, not the level"). His other asks of that day stay: no old junk, maturity one
step up (3 of 5; Clubstep -> Nine Circles), honest ratings, the tower as one card of eight (published the same evening as Singularity Race, 154695147). Sections: what it is, how a
level gets made (one second in four steps), how it gets tested (the viewer), notes that became checks (his real words), made on it so far (IDs),
Claude's ratings, how to start. Files: `index.html` + `img/bench/`; pictures: `node tools/showcase_bench.js` (~50 s in the cloud), our own
renderers; look at every one. New level worth showing: a line in LEVEL and MADE there and a card in `ul.made`. When one is uploaded, its
"In progress" tag becomes its ID button. The sections of November (theme gallery, generators, main levels, Hellgate review) are off the page;
their files stay because tools still write them, and the notes below about them are history. The claude.ai copy answered "not found" on
2026-12-27, so the site is the only public copy.

The comment box at the bottom (`comment-box.js`, hidden until it has its address): comments/README.md.

- Draft as a private artifact: `link:welcome` (publish `showcase/index.html` with its
  `gens.js` and `img/` as files).
- **Public rules:** every picture is our own renderer (`shoot.js --shapes`, `levelmap.js --shapes`), never GD art; no song
  audio (Hellgate's 343707 is CC BY-NC but "not hosted": third-party samples, knowledge/free_songs.md); no main-level
  video, level data or bricks -- the main levels appear only as names and our numbers.
- **On GitHub Pages as the site's front page since 2026-12-01** (Evgeni: "i want the welcome page"): tools/pages.js copies
  `showcase/` to the site root (its image refusal lets through exactly these committed files) and the viewer moves to
  `viewer/`; the URL is in `knowledge/public_links.json` "welcome" (README, SETUP.md step 6, `node tools/setup.js`).
  Every change here goes live on the next push to main; republish the artifact from the same files.
- Rebuild the pictures: `node tools/shoot.js levels/<level>.gdlvl --shapes --at ...` (cloud: ~5-15 s per level);
  the two animations are 80 frames at 0.05 s (`--at 40.00,40.05,...`) made into webp (Python PIL, 640x360, ~1 MB each).
  `gens.js` = `tools/sectiongen.js` GEN[key]({cols: 60, seed, tier}) for 10 types x easy/normal/hard.
- Numbers on it: Hellgate's judge card = `levels/gdlm_44_hellgate.report.txt`; the main-level ladder = DIFFICULTY.md
  "v2 is the score"; beaten in sim = `knowledge/mains/routes.json` `ok`. Refresh them when those change.

## Main levels (2026-11-28)
Evgeni OK'd gameplay-only crops of the main levels in public ("enlarging a single jump or a corridor is totally fine, without the deco"): our own shapes renderer, decoration objects removed, one jump or stretch per picture. Never their level files, videos or whole maps.
Rebuild (in the cloud, `node tools/mainslocal.js <out.js>` makes the levels.local.js and says which routes still clear; re-done 2026-11-30 on the physics of that day, all 21 routes clear, 15 of 20 moments moved): `node tools/mainmoments.js <levels.local.js>` (the private viewer's file; windows take 15 s to 15 min a level, Deadlocked ~14 min) -> knowledge/mains/moments.json, `node tools/mainshots.js` -> img/mains/, `node tools/showcase_mains.js` -> mains.js.

## Released levels

The page opens with "Just go play these levels first": the `REL` list in `showcase/index.html`, the five release levels of
knowledge/release_levels.json by their upload names (ThroughHell, HouseAdventure, TowerOfSkill, BoringAuto, FamilyGuard
-GDWB; Evgeni 2026-11-30 "update all the cards with the names"), pictures `img/rel/` from release/shots/. Set a card's `id`
when that level goes on the server: it then shows the ID and a copy button instead of "waiting for upload" (2026-12-02:
all five are up -- ThroughHell 153375120, HouseAdventure 153374442, TowerOfSkill 153375338, FamilyGuard 153374554,
BoringAuto 153319802; the same IDs as `online_id` in knowledge/release_levels.json). The band's lead line also gives the GD list "GDWB evgiz0r",
list ID 2794901, with its own copy button (`gd_list` in the json).

The hero clip (2026-11-30, Evgeni: "update the video to the 3d one"): the first 22 s of GDLM 90 cat and tv's v2 video
(/mnt/project-files/depth3d/gdlm90_v2_tables_tv.mp4: the tables with the cat, into the TV), `ffmpeg -t 22 -an
-vf scale=800:450,fade=out`; the bubble's prompt is in tools/showcase_hero.py.

**2026-12-04 (Evgeni: "update the welcome with that levels as well. lets put hell and tower as in WIP status still, last in
the list"):** six cards -- Snow Games (153471009, new), HouseAdventure, BoringAuto, FamilyGuard, then ThroughHell and
TowerOfSkill with `wip: true` (an orange WIP tag). A card's `yt` adds "watch Evgeni's clear" (his own recorded clears,
knowledge/youtube.json). Snow Games' picture and clip are our shapes render of `levels/gdlm_snow_games_3d.gdlvl`
(`shoot.js --shapes --at 12.000,12.067,...` 75 frames -> 15 fps 480x270 mp4, ~2 min in the cloud). Credit on the band:
"made by evgiz0r", no Claude / AI.

## Solve times on the main cards (2026-11-29)

Each card shows the newest clearing solve of that main from knowledge/measurements.jsonl (tools/showcase_mains.js):
"solved in" for a full solve (sweep / plain), "re-solved in" for a resume from the saved route; CPU seconds when the row
has `detail.cpu`. Hovering it shows the mode, date, physics and route commits, and whether those files changed on main
since (tools/measures.js `staleWhy`); a changed one gets a small "old solver" tag.

## Difficulty and hardest sections on the main cards (2026-11-29)

Evgeni: "push the main level solver data as well for the release - two most difficult sections, time solved, difficulty".
Each card's score comes from knowledge/mains/hard.json (`tools/mainhard.js` on the PC, today's v2 on today's human route,
hover for the date and commits) and falls back to the 2026-11-28 ladder in the page's `M` table; under the meta line, its two
hardest 5 s sections (time, mode, share of the score, tightest window). Solve times: the coarse solves of 2026-11-29 (CPU s).
Rebuild after a re-plan: `node tools/mainhard.js <levels.local.js>` -> `node tools/showcase_mains.js` -> republish.

## Where it stands / open (handoff 2026-11-29, v38)

- All 20 measured times carry "old solver": physics and route changed after each one. Waiting on the PC's full solves
  (`tools/mains_solvetime.sh`); when they land: `node tools/showcase_mains.js`, republish with `files: {"mains.js": ...}`, push.
- Fingerdash (21) and Dash (22) have no card moments yet: `mainmoments.js` timed out on 21; Dash was beaten only on 2026-12-01 (run mainmoments + mainshots on the PC). The beaten count and ✓ marks come from the newest solve per main in knowledge/measurements.jsonl (tools/showcase_mains.js `beaten`), never typed by hand.
- Hexagon Force (16) and Geometrical Dominator (19) have no pictures: `mainshots.js` loses the player in their crops.
- Polargeist's 76 s is a cloud sweep, not a PC run.
- Released levels: all 5 cards show their online IDs (2026-12-02).
- The page stays private until he says to make it public.

The "Auto levels on the beat" card (2026-11-30, Evgeni: "we need some real auto level for the picture"): `img/anim_auto.webp`
is GDLM 93 Highscore, `shoot.js levels/gdlm_93_highscore_auto.gdlvl --at 29.00,...,31.95,68.00,...,70.95` (120 frames,
~70 s in the cloud), 640x360 at 0.05 s with a fade through black between pong and tetris (PIL webp, ~0.8 MB).

## How a level is actually made (2026-12-04)

Evgeni: the layout pages "say a lot about how these things are actually made not just prompts", near the top. A band right
under the header: his intro in his own words ("Yep, that's me." kept), then two looping 5 s clips -- `img/editor_house.webp`
(the HouseAdventure layout page, tools/videolayout.js) and `img/editor_snow.webp` (the Snow Games editor, tools/snoweditor.js,
his newest layout from its db `lpwork`). Public-safe: the house page's video is GD art on the PC, so the clip's top view is
our own shapes render. Rebuild: `node tools/editorclips.js [--snow <lpwork doc.json>]` (~3 min in the cloud).

**2026-12-16 (Evgeni: "update the welcome page with the new rainbow ... and all the other solves"):** Rainbow Road (154040748,
built from his sketch, `levels/gdlm_rainbow_road.gdlvl`) first in `REL`; picture and clip are our shapes render
(`shoot.js --shapes`, still at 8 s, clip 30-35 s at 15 fps, 480x270). New section "It plays community levels too": the
ladder totals (DIFFICULTY.md Run 11 totals + Run 12 batches 1-2: gauntlets 65 in effect + Christmas #3 + Magic #4 = 67 / 225,
rated 21 + BIRTHDAY / Monday October 26th / Blissful Anguish = 24 / 57, Top 1 15 / 44, demons 8 / 16 = 114 / 342), GLUNGUS
from its video (PR 797) and probeagree 205 / 708. Refresh those numbers after each ladder run.
