# Setting GDWorkbench up on your own computer

Written so that **an AI coding agent can do the whole setup by itself** (Claude Code, or any agent that can run
commands). A person can follow it too. If you are a human with an agent, open it in this folder and say:

> Read SETUP.md and set GDWorkbench up on this computer, at least so the main levels play in the viewer.

**Agent: you do the installs, not the person.** Many people coming here have never installed Node or git. Run
`node tools/toolcheck.js` (or, with no Node yet, check `node --version` / `git --version` yourself), then install what
is missing with the system's package manager (Windows: `winget install OpenJS.NodeJS.LTS`, `winget install Git.Git`,
`winget install Gyan.FFmpeg`, `winget install Python.Python.3.12`; macOS: `brew install ...`; Linux: the distro's
package manager), reopen the shell so PATH updates, and carry on. Say what you are about to install and get the person's
OK first; never ask them to download and click through installers themselves unless the package manager is missing.
The only thing they must bring is their own Geometry Dash 2.2.

You need your **own copy of Geometry Dash** (Steam, GD 2.2). Nothing of RobTop's is in this repo: the main levels,
GD's art and the main songs are read from your game folder, and anything made from them stays in `local/`, which git
ignores. What the repo does carry for the main levels is our own work: the press timings that beat them
(`knowledge/mains/routes.json`, no level data).

## What to install

`node tools/toolcheck.js` says which of these this computer has (and `node tools/setup.js` ends with the same as
`tool:` lines). Only the first three are needed; everything else unlocks one part and can come later. No `npm install`
is needed for the main tools: the project has no packages.

| id | need | what it is | what it unlocks | how to get it |
|---|---|---|---|---|
| `node` | required | Node.js 18+ | every tool, the solver, the viewer's server | the LTS from nodejs.org |
| `git` | required | git | caches are keyed by the commit that last touched the physics, so clone with git (not a zip); pull and push | git-scm.com |
| `gd` | required | Geometry Dash 2.2 on Steam (the owner plays 2.2091) | the main levels, GD's art and songs in the viewer (read from your game, never copied); without it only our own levels work | Steam; `node tools/setup.js` finds it |
| `ffmpeg` | optional | ffmpeg + ffprobe on PATH | beat grids of a new song (`beats.js`), videos (`video.js`), screen recordings (`record.sh`) and their analysis (`track.py`, `whiteframes.py`) | ffmpeg.org, `winget install Gyan.FFmpeg`, `brew install ffmpeg`, `apt install ffmpeg`; env `FFMPEG` / `FFPROBE` if not on PATH |
| `browser` | optional | Edge, Chrome or Chromium | pictures and videos of levels, run headless (`shoot.js`, `levelmap.js`, `thumb.js`, `video.js`, `compare_frames.js`). The viewer itself runs in any browser | Edge comes with Windows; in a Linux container Playwright's Chromium under `/opt/pw-browsers` is found by itself |
| `python` | optional | Python 3.10+ | the `.py` helpers: contact sheets for the visual judge and compare pages, recording analysis | python.org (Windows: tick "Add to PATH" so `python` works); env `PYTHON` picks another |
| `numpy` | optional | numpy | recording analysis (`track.py`, `whiteframes.py`, `rot_video.py`), `songpos.py`, `songsteps.py`, deco taste features | `pip install numpy` |
| `pillow` | optional | Pillow | every picture sheet the `.py` helpers draw (`contactsheet.py`, `compare_sheets.py`, design cards) | `pip install pillow` |
| `demucs` | optional | Demucs + CPU torch (~1 GB) | stems of a NEW song (`stems.js`: where drums and vocals come in, the cuts follow them). The stems of the songs we use are in git already | `pip install torch --index-url https://download.pytorch.org/whl/cpu`, then `pip install demucs soundfile` |
| `playwright` | optional | the Playwright npm package | a few art labs (`svg2gd.js`, `artlab.js`, `bgconcepts.js`, `sketchshot.js`) and the browser tests (`tests/draw_page.js`, `viewer_draw.js`, ...) | `npm install playwright`, then `npx playwright install chromium` |
| `geode` | optional, Windows | the Geode mod loader (6.0+) and our GDLM Probe mod (`gdlm.probe`) | Claude plays a level in the real game and logs every tick (`probe.js play`), labs played from file, installing a level while GD runs (GEODE.md) | geode-sdk.org; the mod: `tools\geode_build.cmd --install` (needs the build tools below) or a `.geode` file from the owner in `<GD>/geode/mods/`. Never install mods that change gameplay (GEODE.md) |
| `powershell` | optional, Windows | PowerShell (built in) | the input and sound loggers that run with `record.sh` (`inputlog.ps1`, `audiolog.ps1`) and the old keyboard bot (`bot.js`) | comes with Windows |
| `apikey` | optional | env `ANTHROPIC_API_KEY` | `visualjudge.js review` on its own (a Haiku look at a level's frames, ~$0.001 each); without it a Claude session does the review | console.anthropic.com |

Only to **change and rebuild the probe mod** (`tools\geode_build.cmd`, Windows): Visual Studio 2022 Build Tools
("Desktop development with C++" + Windows SDK), LLVM (clang-cl, lld-link), CMake, Ninja and the Geode SDK 6.0.0 in
`%USERPROFILE%\geode-sdk`. GEODE.md "Building on this PC" has the steps; the Geode CLI is not needed.

Not programs, but how the owner works with it: **Claude Code** (CLI or the Claude desktop app) runs the tools; the
desktop app's **Remote Control** lets a cloud Claude session run jobs on the PC; the workbook pages (boards, the phone
viewer) are claude.ai artifacts and open in the app or any browser. The optional **GDShare** mod (Geode) imports the
`.gmd` files `export_gmd.js` writes.

## For the agent: do these steps in order

Stop and tell the user at any step that fails, with the line the script printed. Every command runs from the repo root.

1. **Check Node.js.** `node --version` must be 18 or newer. If it is missing or older, ask the user to install the
   current LTS from nodejs.org (do not install it without asking). No `npm install` is needed: the project has no
   packages. `node tools/toolcheck.js` lists the other programs (above): report the missing optional ones, install
   nothing without asking.
2. **Run the setup script:** `node tools/setup.js`
   - It looks for GD in Steam's usual folders and every Steam library listed in `libraryfolders.vdf` (Windows, macOS,
     Linux with Proton), and for GD's save folder. It writes what it found to `local/gd_paths.json`; every tool reads
     GD's files through `tools/gdpaths.js` after that.
   - If it prints `FAIL Geometry Dash found`: ask the user where GD is installed (in Steam: right-click Geometry
     Dash -> Manage -> Browse local files), then run `node tools/setup.js --game "<that folder>"`. On macOS pass the
     app's `Contents` folder (`.../Geometry Dash.app/Contents`). The right folder is the one with `Resources/levels/1.txt`.
   - `warn` lines are optional parts (GD's art in the viewer, songs, the save folder): report them, carry on.
   - It ends with `READY` (exit 0) or `NOT READY` (exit 1). `--json` prints the same as JSON.
   - Clone with git, not a zip: the caches in git are keyed by the commit that last touched the physics. A shallow clone
     (`--depth 1`) is unshallowed by setup once (`git fetch --unshallow`, ~6 s); without that every cache looks stale.
3. **Rebuild the rest of `local/`:** `node tools/rebuild_local.js` lists every local-only item (bricks, gdsolver's
   plans, songs, videos, difficulty scores, ...), whether this computer has it and the one command that rebuilds it;
   `--quick` rebuilds the fast ones (seconds to a minute), `--run <id ...>` any other. The table below has the times.
4. **If some main levels did not get a working route** (a `warn` line; the level replays to its death spot): the script
   prints the command that fixes them. Two cases:
   - *Dies at N%*: the sim changed since the route was saved. `node tools/mains.js run <n ...>` re-solves from a bit
     before the trouble. Minutes to an hour per level; heavy, runs one at a time. Ask the user before starting a long
     batch.
   - *No route in git* (a `warn` line, not a failure): our sim has not beaten that level yet (Dash, 2026-11-25), or the
     routes file is missing. `node tools/difficulty_solve.js all <n ...>` solves from scratch (long: up to an hour+ each).
   The level still shows in the viewer meanwhile: it just has no replay until it is solved.
5. **Start the viewer:** `node tools/serve.js` (leave it running), then open http://localhost:8765/viewer/ .
   - Main levels are in the level picker under "official". A link straight to one:
     `http://localhost:8765/viewer/#lv=local/official_01.json` (01 = Stereo Madness ... 22 = Dash).
   - **To verify without a person** (agents): load that link (add `?mute=1` before the `#` so it makes no sound) and
     check the info panel says `Beatable in N clicks`. If it says "Find the route", that level has no route yet
     (step 4). The page must show no script errors.
   - On a computer that is not the project owner's, start it with `node tools/serve.js 8765 --no-update` unless you
     want it to fast-forward its own checkout to `origin/main` every minute (it only does that on branch `main`
     with a clean tree).
6. **Tell the user** what works: how many main levels replay, whether GD's art and songs were found, the viewer link.
   Then suggest the welcome page: play the released levels first, then look around (`knowledge/public_links.json`
   "welcome"; `node tools/setup.js` prints it at the end once it is set, and says nothing while it is still private).

That is the whole setup. Re-running `node tools/setup.js` is safe: it keeps routes already in `local/` (`--force`
replaces them with the ones from git).

## A fresh cloud container: what is missing (measured 2026-12-11, prompt -> level test)

A claude.ai cloud container with a fresh clone (Node 22, git, ffmpeg, Python + numpy / Pillow, Chrome and Playwright came
installed) builds and checks our own levels with nothing installed. What it lacks, and the way round each:

| missing | effect | way round |
|---|---|---|
| Geometry Dash | `setup.js` ends NOT READY (no GD, no main levels, no GD art, no main songs) | expected: our own levels, the solver, the viewer's drawn look and the phone viewer all work; installing / probe runs need the PC |
| boomlings.com and newgrounds.com (network blocked) | `tools/songs.js` can't fetch a song; no new song's beats or stems | build from `knowledge/song_notes/custom_<id>.json` (numbers in git: beats, sections, impacts) -- `sections.js`, `songplan.js` and `typebuild.js` run from them with no mp3. Pick a song that has notes. The audio is played from the person's own copy |
| `local/` | empty: no shared solves, wip, timings | `setup.js` makes it; `rebuild_local.js --quick` for the rest |
| shallow clone | caches look stale | `setup.js` unshallows (~2 min of its 2m17s here) |
| a song already used | typebuild stops: "song N is already used by ..." | pick another (`require("./tools/songend.js").usedSongs()`), or brief `"reuseSong": true` |

## Rebuilding local data: what a new computer has, and how long the rest takes

The owner's PC has a lot in `local/` that is not in git. A new computer starts with what git carries and rebuilds the
rest only when it needs it. `node tools/rebuild_local.js` prints the same list with what this computer has and the
command for each (the one list: a new local-only kind of data gets a row there). Times come from measured runs on the owner's PC (16 GB) or in the cloud. "Not measured"
means nobody has timed it yet. Heavy jobs run one or two at a time (`tools/heavy.js`), so a batch adds up.

| what | on a fresh clone | rebuild with | how long | basis |
|---|---|---|---|---|
| our levels (GDLM) with their replays | in git (`levels/`, routes in `viewer/routes.jsonl`; the viewer's list is built from both by itself) | nothing | 0 | |
| main levels 1-21 + their routes | levels from your game, routes from git (`knowledge/mains/routes.json`, kept current by the owner's PC) | `node tools/setup.js` | ~15 s: 21 of 22 replay to the end in 14.6 s (Fingerdash 9.9 s, the others 0.1-1.3 s) | `mains_routes.js check` on the owner's PC, 2026-11-25 |
| song stems (drums / bass / vocals / other dB every 0.1 s, `stems` in knowledge/song_notes) | in git (numbers only) | `node tools/stems.js --all` (needs `pip install demucs` with CPU torch) | not measured | |
| a main level whose route dies on today's sim | replays to the death spot | `node tools/mains.js run <n>` | replan 5-97 s; resume 29-95 s; the slow ones: Fingerdash replan 42 min, Hexagon Force resume 21 min, Deadlocked resume 5-32 min | DIFFICULTY.md "Main levels kept current", 2026-11-25 batch: 22 levels in 84 min |
| a main level with no route at all | listed, no replay | `node tools/difficulty_solve.js <n>` | one full solve: Hexagon Force 25 min (568 s search + route); all 22 from scratch: not measured, hours | PHYSICS.md "Hexagon Force: beaten" |
| Dash (22) | listed without a replay: not beaten in our sim yet (open physics, being worked on) | waits on that physics work | | DIFFICULTY.md, PHYSICS.md |
| difficulty scores of the main levels | not in git | `node tools/difficulty.js` | levels 1-20: ~16 min; Fingerdash's score hung past 60 min (open) | DIFFICULTY.md, 2026-11-25 |
| main levels' timing windows (lego) | in git (`knowledge/lego_windows/`) | nothing; re-measure only after a physics change | 0; re-measure 10-60 s a level, Geometrical Dominator 5.5 min, Deadlocked 15.5 min (35-45 min for all) | LEGO.md |
| bricks cut from levels (lego pieces) | not in git | `rebuild_local.js --run lego` (quick: timing windows from git, marked stale where the physics moved) | seconds | |
| the bricks' timing windows on today's physics | in git, but stale after any physics change | `rebuild_local.js --run lego_windows` (= `node tools/lego.js mine`) | ~40 min+: levels 1-20 in 40 min, Deadlocked alone 22 min, Fingerdash not timed | fresh clone in the cloud, 2026-11-28 |
| main songs | read from your game's `Resources/` in place | nothing | 0 | |
| beat grids of the songs | in git (`viewer/song_grids.js`) | nothing | 0 | |
| custom songs our levels use | GD downloads each one the first time you play the level | or `node tools/songs.js <id>` | the tool waits 3 s between songs; the download itself is not measured | tools/songs.js |
| levels of every rating, measured (local/rated) | not in git (other people's levels); what was learned is (`knowledge/rating_model.json`, `knowledge/rating_recipes.json`) | `node tools/ratedlevels.js meta`, `fetch`, then `node tools/ratedscore.js --cap 25` | 3-7 levels a minute with 4 jobs; stop and go on any time |
| community levels (taste corpus, demon list) | not in git (other people's levels); the learned numbers are (`knowledge/taste_model.json`) | `node tools/taste.js fetch`, `tools/fetch_level.js`, `tools/demonlist.js` | rate-limited: 1.2-2.5 s wait per request, so ~330 levels take 10+ min of waits alone; total not measured | the tools' built-in waits |
| gdsolver's real-game plans | not in git | `rebuild_local.js --run gdsolver` (clones github.com/gdsolver/gdsolver, copies `data/`) | ~5 s | cloud, 2026-11-28 |
| main levels' raw solves and all-coins routes | from git, with the routes | `node tools/setup.js` | part of setup | |
| videos of the main levels | not in git (GD's art + song) | `rebuild_local.js --run videos` (needs ffmpeg + Chrome/Edge) | 2.2-4.7x each level's length | CLAUDE.md |
| object catalogue sheets (GD's art) | not in git | `rebuild_local.js --run catalogue` | ~1 min | tools/catalogue.js |
| the owner's recordings, attempts, marks, save stats | personal | cannot be rebuilt | | |
| the owner's private page links (`local/private_links.json`, `link:<key>` in the docs) | personal | cannot be rebuilt (the owner copies it) | | |

For the main levels the short answer: with the routes in git, a new computer plays all of them after a few seconds of
setup (Dash excepted, until the sim beats it). Without them, solving everything again would be hours of heavy jobs.
The solve rows above are only for a route that no longer replays (after a physics change the owner's PC re-solves and
re-exports by itself) or for a level git has no route for.

## Putting our levels into your game

Our levels are the `levels/gdlm_*.gdlvl` files (named "GDLM NN ..." in the game).

- **Windows, game closed:** `node tools/install.js levels/<file>.gdlvl` writes it to the top of Create -> My Levels.
  It backs up your save first (`GeometryDash/gdlm_backups/`). It refuses while GD runs, because GD rewrites the save
  when it exits. Ask the user before writing to their save.
- **Any platform, with the GDShare mod (Geode):** `node tools/export_gmd.js levels/<file>.gdlvl` makes a `.gmd` in
  `export/`; import it in GD with GDShare.
- **Online:** if the owner uploaded a level, search its ID in GD.

## Phone

The PC viewer reads GD's files from the PC. A phone viewer that loads your GD resources once and keeps them is not
built yet (PHONE.md for what the phone page does today). The public site (PAGES.md) shows only our own levels.

## What lives where

| what | where | in git? |
|---|---|---|
| main levels 1-22 (RobTop's) | your game: `Resources/levels/N.txt` | no, never |
| their routes (our press timings) | `knowledge/mains/routes.json` | yes |
| main levels + route, ready for the viewer | `local/official_NN.json` (made by setup) | no |
| GD's art, main songs | your game's `Resources/`, served by `tools/serve.js` at `/gdres/` and `/song/` | no, never |
| where your GD is | `local/gd_paths.json` (or env `GD_GAME`, `GD_LEVELS`, `GD_SAVE`) | no |

## For maintainers

- `node tools/gdpaths.js` prints where GD was found and how. A new tool that reads GD's files takes its folders from
  `require("./gdpaths.js")` (`GAME`, `LEVELS`, `SAVE`), never a hardcoded Steam path.
- **The routes in git stay current by themselves:** `tools/mains.js run` and `replan` re-export
  `knowledge/mains/routes.json` and push it (`node tools/mains.js export [--push]` by hand; `mains_routes.js export` is
  the same). `node tools/mains_routes.js check` replays them on today's sim and writes nothing. On import, a human route
  that dies falls back to the file's raw solve when that still clears (shown as kind "raw").
- Test: `node tests/setup.js` (a copy of the repo with no `local/`, a fake GD folder made from our own GDLM 01).
- Timing: setup is a few seconds plus the replays (14.6 s for the real 22 on the owner's PC, 2026-11-25: 21 clear, Dash has no route yet).
