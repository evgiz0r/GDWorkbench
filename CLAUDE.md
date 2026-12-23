# GDWorkbench (was GDLevelMaker) -- instructions for the AI

**New computer, or not the owner's PC? Read SETUP.md first** (`node tools/setup.js`: finds GD, loads the main
levels with their routes, checks the viewer). Most of this file describes the owner's own setup and workflow.

Claude writes Geometry Dash levels from a description, checks they can be beaten, shows them
replaying with their clicks, and hands back a file the user imports into their real game.
The user plays it and tells us what was off. Read this fully first.

**What the project is for:** USE_CASES.md lists every use case the user wants (prompt -> level, fix a
level, issue report, difficulty, design in chat, combine/cut, track + level...) with its status and
what is missing. Update its row when your work moves one.

## Every session builds the project, not just its own task

The user's standing rule: **no work is done only for its local goal.** Each session's job is its
task AND leaving the project's knowledge, tools and structure better for every later session --
which starts knowing nothing but what is written in this repo. Concretely, as part of the task,
not after it:

- **Findings go where the next session looks.** A measured number, a game rule, a gotcha, a
  method that worked: into the right doc (`CLAUDE.md` for how to work here; `DIFFICULTY.md`,
  `SYNC.md`, `STYLE.md` for those areas; `knowledge/` for GD knowledge and the user's critiques;
  Calibration below for physics facts). Not only in a chat reply or a commit message.
- **Scripts become tools.** Anything you ran twice, or that found a bug, goes into `tools/` (or
  `tests/` if it checks something) with a usage line at the top -- never left in a scratchpad.
- **Docs stay true.** When you find a note wrong or stale, fix it in the same change. A stale
  note is worse than none.
- **Structure is part of the work.** If something has no obvious home, make one and link it from
  here (the "Files" list) so it can be found. Keep this file the map of the project.
- **A new topic gets set up by the AI, unasked.** When work opens a topic that is more than a
  small local fix (a new game mode, a new kind of measurement, a new data source, a new workflow
  with the user), setting up its knowledge is the AI's job, not the user's: its own doc (or
  section) with what is known, the sources, how to test it and what is open; a line here pointing
  to it; and, if a session owns it, who that is. Don't wait to be asked.
- **Use what others learned, every round.** (The user, 2026-11-23: "if we gain knowledge on the fly,
  I do want sessions to use it.") A long session reads the docs once and then misses what the
  others learn. So before each new level or round: `git pull`, then re-read
  `knowledge/checklist.md`, `TASTE.md`, `STRUCTURES.md` and your own area's doc (what changed since
  your last round). A new lesson goes in as one line of the checklist in the same commit, and as a
  `make.js`/`score.js` check where possible -- code beats docs. `tools/wip.js` stamps each note
  with the checklist commit it was built against.
- **Every note he gives also asks: why didn't the AI catch it?** (Evgeni, 2026-11-28: "anything i mention needs to also be
  thought in whether the judge/solver/whoever could have caught the same (bad view, wrong gameplay, skipped stuff, skipped
  gameplay ...)"; and "i want to be able and catch those stuff somehow by the AI, not just by me".) For each note, name
  the check that should have flagged it (judge.js, score.js gates, the solver's secret-way hunt, `tools/gencheck.js` for the
  section generators, outside.js, the picture checks) and add it or fix its threshold in the same change, then run it on
  what exists. Reply with which check now catches it and what else it found. A note no tool can catch yet goes in
  `knowledge/checklist.md` as "not caught by a tool yet: <what>", so the gap is visible.
- **Every note from the user is a soft rule, not a spot fix.** (The user, 2026-11-23: "i obviously
  want each fix to be somewhat a soft rule. and reapplied across the level and anything in the
  future.") When the user marks one jump, orb or patch, name the family it belongs to (e.g. "a
  spike with a step right after it", "an orb off its structure's centre"), write it as one line in
  `knowledge/checklist.md`, turn it into a scored check (a warning with a threshold, or a ranking
  penalty -- soft: a level may break it with a stated reason, not silently), sweep every existing
  level and the structure library for other instances, and make `compose`/`make.js` avoid it in new
  levels. Reply with the rule and how many other spots it found, not only "fixed".
- **When stuck, study bigger, and own the level.** (The user, 2026-11-23: "if we are stuck we
  need to make bigger studies and experiments. and own our level.") When the same kind of note keeps
  coming back, or our levels stay below the official ones on a measured axis (QUALITY.md), stop
  patching: run a study (take real levels apart, measure, write the rules down -- CRAFT.md is one) or
  an experiment (several variants, measured and shown side by side), then change the generator.
  Owning a level means caring for all of it -- play, look, sync, fairness -- not only your one area.
- **Git is the source of truth: everything goes in the repo, and it gets pushed.** (The user,
  2026-11-23.) Commit and push to `main` as each piece of work lands (merge `origin/main`, run the
  quick checks, push) -- never sit on local-only commits or uncommitted work between turns. Tools,
  docs, specs, our levels, tests, measured numbers: in git. The only things that stay out are what
  must not be published: other people's levels and RobTop's data/art, songs, the user's recordings
  and save, and private details (`local/`). If something can't be pushed (a blocked permission, a
  failing check), say so in your report instead of leaving it local.
- **Every level you name comes with its link.** The user (2026-11-24): "Can you just paste link and it will open on the
  level we are talking about." A report, message or note that names a level gives `node tools/link.js <level> [--t <s>] --md`:
  the workbench viewer (WORKBENCH.md) opened on that level at that second, where he can zoom, move and mark. A picture only
  beside it. When he is already working in the viewer, do not send links (2026-11-25: "stop giving me the link im working
  here"): name the level in its list.
- **Look before you put** (Evgeni 2026-12-14: "take like 1-2 screenshots before posting a level in the viewer especially in more complex parts"): render the level as the workbench viewer draws it at its hardest moments (`node tools/wbshot.js <level> <planned.json> <out> t1,t2`) and fix what is wrong before `wip.js put` (WORKBENCH.md "Look before you put").
- **Viewer first, always.** The user (2026-11-24): "i want to see in the viewer first always". Every new
  level or version goes to the workbench viewer first (`wip.js put`, WORKBENCH.md). Never install into GD,
  queue an install or upload until the user has seen it there and says "install" (or "upload") for it. When
  you report a build, name what to look at in the viewer. **Look before you post** (Evgeni 2026-12-14: "take like 1-2
  screenshots before posting a level in the viewer especially in more complex parts its all bugged and could be found by
  you"): every `wip.js put` draws a frame sheet with the viewer's own code (`tools/wbshots.js`: start, mode changes, zooms /
  static cameras, the death spot, the end) beside the version as `<stamp>__<session>.png`; Read it, fix what looks broken,
  and only then tell him the level is up.
- **A version that dies never reaches the viewer** (Evgeni 2026-12-23: "if you see it dies, just don't show me"): `wip.js put` replays it
  to the end in the viewer's own code and refuses it otherwise (exit 2); each version carries the engine it was checked on, so put
  from the checkout that built it. WORKBENCH.md "Nothing that dies gets in"; test `node tests/workbench_page.js`.
- **Every build shows its steps.** The user (2026-11-24): "i want even partial steps like song/layout/path/deco
  to be available in the process, not just the end result". Every build puts its stages (song, layout, path,
  deco, final) to local/wip/<session>/<base>.stages/ via tools/stages.js; compose and make.js do it themselves.
  A new builder calls stages.put too. The viewer's in-progress list shows each build at its latest stage.
- **Estimates come from measurements, not guesses.** The user (2026-11-24): estimates have been wrong for a long time,
  mostly far too long ("ready in 45 minutes" -> ready after 5; "10 minutes" -> it was copying 2 files). Say a time only when
  it comes from a measurement: local/timings.jsonl (the heavy lock records every run by tool, level and flags), or a
  similar run you timed. Give the basis in a few words ("last 3 runs: 4-6 min"). With no measurement, say "not measured",
  or "seconds" for edits and file work. Never pad. When a job finishes, compare it with what you said, and fix the
  table or the estimate code when it was off by 2x or more.
- **A layout is playable the moment it exists.** The user (2026-11-24): "i would assume i could start playing [...]
  from the layout [...] thats the point". A layout is built from its planned presses, so it ships with them: the
  viewer replays the plan at once (no solve) and the user can play it themselves. Solving comes after, as a check
  for secret ways and fairness; it never gates seeing or playing a level. A layout whose plan dies is a bug in the
  plan, shown at the death spot.
- **One way to build a level: BUILDING.md.** Sections with seam contracts (like a collab), presses before
  blocks (beat-first for synced levels), a playable layout at once, stages shown as they happen, alternatives
  shown, reuse, measured times, and a retro in BUILDS.md. Read it before any build; change it when a build
  teaches something.
- **Every level ends with the signature, quiet: the last 5 s, out of the gameplay.** Evgeni (2026-11-26): "from now-on
  everywhere, we add the latest end screen claude sign on every level we make"; (2026-11-27): "cut our signature for now from actual gameplay and make it appear in like the last 5 seconds of the level not bothering the game play with whatever effects". Default in make.js
  and autobeat: `signature.js overlay` -- no stage, no run-on, no beat effects; it fades in at T - 5 s in the view's top right,
  behind the player, and rides with the camera to the end. What it shows (2026-11-28): "tune down the joke of the signature. so its made by humans, but with claude, and somehow a wand a human holds" -- "its like its empowering the human, not replacing": one human holding a wand tipped with the Claude spark, "MADE BY EVGIZ0R" / "with Claude" / a small "GDWorkbench" (Evgeni 2026-11-29, to match the -GDWB upload names; the description line: "Made by evgiz0r, with Claude"; Evgeni 2026-11-28: "made by evgiz0r ... instead of humans"). The auto outro (`"outro": <seed>`) and the stage sign
  (`"signature": {"style": "stage"}`, autobeat `--ending beat|outro`) are options now (BUILDING.md section 5). Since 2026-12-04 (Evgeni: "remove Claude and AI from descriptions and sign, just keep the GDWorkbench"): no "with Claude" line, no Claude spark; the sign reads "MADE BY EVGIZ0R" / "GDWorkbench" (wand with a plain star), the description "Made by evgiz0r. Site: evgiz0r github io GDWorkbench Dont forget to credit :)"; tests/release_desc.js fails on Claude / AI in either.
- **Process rules go in the repo, never only in a message.** The user (2026-11-24): "never just for one session
  if its a big repeatable process". A rule, a process step or a lesson that one session was told applies to
  every session and every future build: write it in CLAUDE.md, BUILDING.md or the topic's doc in the same round.
- **Experiments are silent.** The user (2026-11-24): "when some claude is experimenting, can it mute?" A session
  that opens the viewer or plays anything to test it (browser pane, headless, shots, play mode) runs it muted:
  the viewer's `mute=1` URL flag (music, click sound, every sound), and tests use it by default. Test actions are
  marked test (id "test-..." or test: true) so they stay out of the user's feed. Only the user's own viewer
  plays sound.
- **Never slow the user's game.** 2026-11-24: the first input logger did work inside its keyboard/mouse hook,
  delayed and dropped the user's clicks, and likely cost them a death in Clutterfunk at 92.6%. Anything that runs
  while the user plays (loggers, recorders, jobs) stays off the input path: a hook callback only queues (no I/O,
  no lookups), recorders only read, heavy jobs run at idle priority with GD open. A new tool of this kind is
  checked for added input delay before it runs during play.
- **Anything we keep local-only has an easy local rebuild.** (Evgeni, 2026-11-28: "keep making sure getting those stuff
  locally for people who clone the repo is not hard".) RobTop's levels, art and songs, other people's levels and anything
  made from them stay out of git -- so the change that makes something local-only also gives it a row in
  `tools/rebuild_local.js` (what, from where, one command, measured time) and SETUP.md's table. A cloner runs
  `node tools/setup.js` then `node tools/rebuild_local.js --quick`; `node tests/rebuild_local.js` checks the rows.
  Personal data (his recordings, save, marks) is listed as personal: it cannot be rebuilt.
- **Experiments are peekable at any moment.** (Evgeni, 2026-11-28: "when we do an experiment, lets run it in some broad way,
  so we can peek at results at any moment ( for anything in general )" -- easier than making every run resumable.) A study,
  sweep or batch writes each result the moment it finishes (one line per item to a `.jsonl` or a text file, plus a running
  summary line: done / total and the counts so far), never only at the end; run broad first (every type / level a little)
  then deeper, so a peek at any time already shows the whole picture roughly. Say where the partial results are when you
  start it, and give him the numbers so far when he asks.
- **Hand off.** Before a long pause or when your area changes hands, write where you stopped,
  what is open and the good numbers into your area's doc.
- **Share, don't duplicate.** Results go into the shared `local/` (see below) so no session redoes
  another's work; tell the session that owns an area when you learn something about it.

## Working with other projects and machines: one main, always in sync

Evgeni (2026-12-12): "i want things not to get out of sync ... i work on the laptop too sometimes now". More than one
claude.ai project works on this repo (the PC project, the laptop project "Set up latop", any later one), on more than one
machine (the PC `GDLevelMaker` clone, the laptop `Documents\GDWorkbench` clone, cloud containers). They cannot see each
other's chats, so **the repo is the only shared state**:
- **Pull before every round.** `git fetch origin && git merge origin/main` before each build, fix or edit round, and again
  before you push. Work from what main says now, not what your session read hours ago.
- **Merge, never rewrite.** Bring main in with a merge (`git merge origin/main`), never rebase a pushed branch or
  force-push main. Push small commits often (direct to main or a PR; a PR merges `origin/main` first and passes the quick
  tests).
- **One owner per shared area.** The section generators (sectiongen / typebuild / stepgen / shipmoves / scenejoin) and the
  deco pipeline (structdeco / minimal / outline / the deco checks) each have ONE owner thread at a time, named in
  GENERATOR_ISSUES.md and DECOART.md. A thread in another project that needs a general change there logs it (a g-issue via
  `tools/genissues.js add`, or a line in DECOART.md "Open") and makes only the smallest change its own level needs, said
  in its commit message, so the owner picks it up. Level-specific work (its own spec, brief, scene) is free.
- **State lives in docs, not chats.** Where a level, tool or area stands goes in its doc (HELLGATE.md, MINIMAL.md,
  GENERATOR_ISSUES.md, RELEASE.md ...) in the same commit, so a thread in any project, on any machine, starts from it.
- **Click by click is the default for the ground modes** (Evgeni 2026-12-12: "yes lets try the new generators, they were
  better a bit"): typebuild builds a cube / ball / robot / spider section the brief gives no type with stepcube / stepball /
  steprobot / stepspider (tools/stepgen.js: every orb, gravity flip and portal placed on the route as it goes); flying modes
  keep their corridors and gravity gates; a type named in the brief wins (RainbowRoad's brief names its types, so it builds
  as before); `brief.clickByClick: false` = the old plan-then-fit types everywhere. A thread on any machine builds the same.
- **Before building on a tool, check it isn't there already** (`git log origin/main --since=2.days --stat`, grep the
  Files list here): on 12-12 the deco thread planned an outline pass the laptop project had pushed as tools/outline.js
  that morning.

**The lego / structure library is ARCHIVED (Evgeni 2026-11-29): generate, never build from library pieces** -- even small
patches are generated; the library code stays, opt-in only; the lego cut stays as a measure (BRICKGEN.md "Archived").

**Section types: `knowledge/section_types.md`** (the theme board's layouts as types: motif, what to vary, any length by the beats, gravity portals; Evgeni 2026-11-27), built from their concept at any length and tier by **`tools/sectiongen.js`** (`GEN[key]({cols, seed, tier, bpm | beats})` -> a board map with its planned presses; `check` solves them; **`tools/secretways.js [key ...] [--rows R]`**: the solver let loose on each generated section against its plan -- SKIP where its route leaves the planned path or the map, LOOSE where far fewer presses fly it; test `node tests/sectiongen.js`; a song's real hits as `beats`: **`tools/sectionbeats.js <song key> --from <s>`** from knowledge/song_notes). **Structures in one page: `knowledge/structures_guide.md`** (Evgeni, 2026-11-27: "all of our knowledge of structures and how
to combine [...] known externally, not just for this session"): what a structure is, how they combine, how they connect
(holders, fillets, ledges), how one looks, and how a drawing becomes one. Read it before building or dressing structures;
add a line there whenever a note teaches something about structures.

## Before making or judging a level: read knowledge/

**DESIGN_RULES.md first** (Evgeni 2026-11-30: "the whole point for the next process to be repeatable easier"): every design rule
(transitions, slow-downs, endings, text, HUD, machinery, layout, deco, 3D) in one line each with the check that enforces it or
"no check yet", and the release-level playbook (brief -> song cuts -> layout -> checks -> deco -> viewer -> GD -> feedback -> check).
A new rule goes in there and in `knowledge/checklist.md` in the same commit.

`knowledge/` is a general GD knowledge base (not the user's personal taste): `design.md` (what
makes a level good or unfair) and `critiques.md` (playtest feedback on GDLM levels) are required
reading before writing a spec; `levels/`, `glossary.md`, `demonlist.md` for the rest.
**Before a level goes to the user, go through `knowledge/checklist.md`**: every target in one page
(fairness, orbs, arrows, structure, variety, the 2.2 look, length), each with the tool that checks it.

## The loop

**One command for steps 2-3 and the wip:** `node tools/loop.js <spec | brief | level.gdlvl> [--look]
[--render] [--map] [--session <name> --note "..."]` -- stops if another session is changing that level,
prints an ETA, waits for the heavy-job slot (tools/heavy.js), runs make (or compose) -> score (every gate) -> pictures -> `wip.js put`, stops at the first
failure with the reason, and ends with READY / NOT READY, presses, tightest window, picture paths and the
wip version. It never installs or uploads. Each step's time goes to `local/timings.jsonl` (see "How long
things take" below). The tools below still work one by one.

1. Write a spec in `specs/NN_name.json` (grid squares, see the top of `tools/make.js`).
2. `node tools/make.js specs/NN_name.json` -> `levels/<name>.gdlvl`, solved, added to the viewer.
3. Look at it: `node tools/serve.js` (on the main checkout it fast-forwards itself to origin/main every minute when clean -- push, and the user's reload shows it; the page footer names the commit) and open http://localhost:8765/viewer/ (or open
   `viewer/index.html` straight from disk in a normal browser). It replays the solver's clicks
   with a click sound, the timing window of each click, and hitboxes on request.
   For Evgeni (phone or PC, anywhere): the workbench viewer, ONE private page that reads every level any thread put from
   the project files, live (WORKBENCH.md, `link:workbench`). The old phone viewer and per-level pages are retired (2026-12-14).
4. `node tools/install.js levels/<name>.gdlvl` puts it at the top of My Levels (backs the save up first). **It installs the latest copy on origin/main, not the file on disk** (the coordinator, 2026-11-29: "install X" from Evgeni always means the latest X; his PC checkout had been behind), and prints which commit went in -- say that version in the reply; `--local` = the file as it is on disk. With the game
   closed it writes the save; **with GD running it goes through the probe mod's install inbox** (mod v0.6.1+, on a menu
   only, keeps the online ID, GD saves it; GEODE.md "Install into a running GD", `node tools/hotinstall.js status|results`);
   mod not loaded -> it queues it (`tools/install_queue.js`, installed when GD closes). **Clearing them out again:**
   `node tools/uninstall.js --keep "<name>" ... [--dry] [--wait-close]` removes our GDLM levels from My Levels (never a
   shared one with an online ID, never the user's own; GD closed; save backed up). Evgeni (2026-11-28): keep My Levels
   clean, "we will install when we need". The user plays it
   and reports. The user's game is GD **2.2091** on Steam (Windows; Steam updated it 2026-10-21 -- older notes say 2.2081) with Geode 6.0.0 (2026-11-25); our probe mod `mods/gdlm-probe` is built with `tools\geode_build.cmd` and installed, and runs (GEODE.md "Building on this PC": Smart App Control blocks the Geode CLI, so `tools/geode_pack.js` packs).
   **Or Claude plays it in the real game (2026-11-25):** `node tools/probe.js play save:<GDLM name> --launch` (GD closed; the
   level must be in the save): the probe mod (GEODE.md "Playback") opens it, presses the saved route on exact ticks, logs every
   tick and quits without saving; `node tools/probe.js result` says cleared / died where, and game vs sim. GDLM 62 cleared first try. Main levels: `play official:N` / `--mains` (practice mode only, mod v0.5.1); any .gdlvl with no install: `play file:<lvl.gdlvl>` (mod v0.7.0: played from its record, never in My Levels; GEODE.md "Playback"; fallback `uninstall.js --only <name>`); `probe.js table` = one row per run (GEODE.md "Overnight batch 2026-11-26": all 21 die in the game, mostly from GD 2.2's jump snap the sim lacks).
   Smart App Control is OFF on the PC since 2026-11-25 16:08 UTC (the user turned it off: it had blocked unsigned mod builds by reputation), so every build loads.
   The old keyboard bot: `node tools/bot.js levels/<name>.gdlvl` presses Space at the solver's
   click times in the real game (no mod; it syncs to each attempt's start on screen and measures
   its own lag from ground jumps). A clear confirms the sim; a death is where they disagree --
   unless the window there is under ~30 ms (the bot is good to about a frame). Ask the user
   before running it: it takes over their keyboard while GD is in front.
   STATUS (2026-11-22): NOT TRUSTED YET. First real run (GDLM 42) printed CLEARED, but the user
   saw it jump off the beat and die -- its death detection missed it and its jumps came ~36 ms
   early (default offset since moved +20 ms). Next try: run tools/record.sh during it, compare
   the video's jump times with the plan, then fix detection before believing a "CLEARED".
5. What they report that the sim got wrong is a calibration fact: write it below.

Every level the tool makes is named `GDLM NN ...` so it is easy to find (and delete) in the
user's created-levels list.
**The name in GD (spec / brief `"title"`) has no GDWB in it** (Evgeni 2026-12-04 on HouseAdventure, again 2026-12-11 on
RainbowRoad: "i want no GDWB anymore"): a plain name like `RainbowRoad`; only letters, digits and spaces (tools/gdname.js).
The probe mod's hot-install inbox only takes `GDLM ...` / `... GDWB` names, so install such a level with GD closed (or queued).

## Heavy jobs: two at most, in code (tools/heavy.js)

The PC has 16 GB; a solve takes ~0.8-1.5 GB. On 2026-11-23 five heavy jobs from different sessions ran
at once and the PC hung (0.2 GB free), so the rule is now a lock every heavy tool takes ITSELF on start
(`make`, `compose`, `score`, `solutions`, `wip put`, `shoot`, `levelmap`, the `difficulty*` / `fairness*` /
`tas*` solvers, `windows`, `press_window`, `stop`, `polish`, `structures`, `check`, `sightread`, ...):
- **"Go more in parallel"** (the user, 2026-11-24): two slots while the game is closed and a second job would still leave
  1.5 GB free (free >= 1.5 GB + one job's peak memory: ~3 GB; each finished job's peak memory is logged as `mb` in
  local/timings.jsonl and the threshold follows their 90th percentile), else one; none starts under 1.5 GB free;
- **fast lane**: a waiter whose measured runs take under 2 min may take a free slot ahead of the long ones -- one lane job
  at a time, and never ahead of a long job that has waited 10 min (no starving); `node tools/heavy.js` and
  `/heavy/status` show the slots, the lane job and the fast waiters;
- **light lane** (the user, 2026-11-24, on the section lab: "Iterating on them like this feels too slow"): a job whose
  measured runs take under 2 min AND peak under 500 MB (lab builds: 0.2-0.3 GB, 4-77 s) runs as a third slot beside two
  held ones, one light job at a time, when 2 GB are free (2.5 GB while the game runs);
- while the user plays (GeometryDash.exe runs): one job whatever is free, and none starts under 2 GB free;
- every heavy job lowers itself to idle CPU priority at start, so the game and the desktop always win;
- the others wait and say so: `heavy: waiting for tools/make.js ... (<session>, pid, N min in, ~M min left)`;
- **priority**: `GDLM_HEAVY_PRIORITY=high|normal|low` (or `--priority high`); the next free slot goes to the highest
  priority waiting, first come within one. Running jobs are never stopped, so a long low job delays a high one by
  itself at most. High = what the user asked for now; low = batch re-solves and measuring runs (put them at low);
  `node tools/heavy.js` lists the waiters in order;
- **freshness**: with its slot, a job checks its worktree against origin/main (fetch at most once a minute): clean
  and behind -> fast-forward and run again on the new code; dirty or diverged -> a loud `!!! heavy: ... behind main`
  warning listing the tools/lib commits it lacks. `GDLM_HEAVY_NOSYNC=1` skips it;
- **a worktree without `local/` takes a lock of its own** (2026-11-29: a scratch `git worktree add` has no local/ link, so its
  heavy.js used <worktree>/local/locks/heavy and would have run beside the shared slots): run `node tools/link_local.js` in
  it first, or pass `GDLM_LOCKDIR=<main checkout>/local/locks/heavy` (a Windows path, not an MSYS one) to its jobs;
- **pinned code** (the coordinator, 2026-11-29, after a build died when main was merged under it): with its slot, a job started
  from tools/ re-runs itself from `~/.gdlm/pins/<key>/` (outside every work tree, so its git pathspecs see the live tree; `GDLM_PIN_DIR` overrides) -- tools/ and lib/ copied as they are (key: their sizes and mtimes, reused
  while unchanged, dropped after 2 days unused), every other entry linked to the live worktree so outputs land there, git
  pointed at the live tree (GIT_DIR / GIT_WORK_TREE). `GDLM_HEAVY_PIN=0` runs live; test `node tests/heavy_pin.js`;
- the slot is a file in the shared `local/locks/heavy/` (real path, all worktrees); a dead pid's slot is
  cleared, a child of a holder runs in its parent's slot. `node tools/heavy.js` shows who holds it.
- **Overdue holders get reported** (the user, 2026-11-25, after a presslib rollout held a slot 17 h: "lets check whats
  happening in my pc once in awhile if such thing occurs its really a bottleneck"): a holder over 3x its measured estimate,
  or over 3 h with none, shows `!! overdue` in `node tools/heavy.js` and the waiting lines. A session that sees one checks
  whether it still makes progress (its output file, CPU time) and tells the user (pid, command, how long, stuck or just
  big); it stops another session's job only on the user's own yes. A long batch job writes each result as it finishes.
- **Runaways: over 10x the estimate** (2026-11-26: a `wip put` estimated "a few s" took 26 min and nobody saw it): a running
  job shows `!!! runaway (Nx its estimate)` in `node tools/heavy.js`, `/heavy/status` and the viewer's Work panel; a finished
  one gets `runaway: true` in local/timings.jsonl and a loud line as it ends; `node tools/jobtime.js runaways [hours]` lists
  them. A session that sees one tells the user the same day and fixes the tool or its estimate's key (the first sweep found
  22 in 24 h, most of them `difficulty_solve` runs whose key has no level, so one level's time is used for another's).
- **Every job has a timeout, by its own watchdog** (Evgeni 2026-11-30: "7+ hours???" -- a `tight.js 21 --fix` held a slot 7 h
  unseen; "every job gets a timeout for the expected of that task"): claim() starts `tools/heavywatch.js` beside each job (a
  separate process: the solver's loops block timers). At 3x its measured estimate one "overdue" alert; **every job has a 30 min timeout**
  (Evgeni: "there is no cost in a lower timeout, lets set 30 minutes and then you decide if to continue"): a resumable one
  (heavywatch.js `RESUMABLE`: checkpoints or results kept as it goes -- difficulty_solve, mains, tight ...) is stopped, any other
  (a cold full build) gets a check-in alert every 30 min instead. The session that started it then decides: resume
  (difficulty_solve `--resume` carries on from its checkpoint) or let it go on, or
  `GDLM_HEAVY_CAP=<min>` for a run that must go longer (say why to Evgeni), or change the approach. Alerts go to
  `local/heavy_alerts.jsonl` and the slot file; `node tools/heavy.js` and `/heavy/status` (`alerts`) show them. A tool that searches spot by spot also stops itself: 3 min a spot (tight.js / easierRoute `spotMs`). Test
  `node tests/heavywatch.js`.
- **A new heavy tool adds the line** `if (require.main === module) require("./heavy.js").claim();` after
  its header (tests/heavy.js checks the main ones). Never run heavy work outside a tool that claims it
  (`node -e` solves, scratch scripts); `GDLM_HEAVY=off` only when the user says so.
- Measuring or testing runs work on copies (`local/tmp/`), never on a level another session is changing:
  `tools/loop.js` stops when another worktree has uncommitted changes to the spec or level, or another
  session put it in work in progress in the last 3 hours.

## How long things take (this PC: 16 GB, other sessions' jobs running)

The user wants to know how long a wait will be. **Before a job over ~30 s, tell the user roughly how long
it takes** (from this table, or the ETA `tools/loop.js` prints). When a run is far off (over 2x, or under
half), correct the row here in the same change. Real numbers pile up in `local/timings.jsonl` (every
`loop.js` step; **every heavy job, by itself**: tools/heavy.js logs each finished one keyed by tool + level + flags, with the
estimate it had); `node tools/loop.js --times` prints them by level length. **Estimates in code:** `tools/jobtime.js`
(`est <command>` -> "~28 min (last run make jN, this level: 28 min)" or "not measured"; `recent` -> estimate vs actual,
"!! off 3x" where it drifted); the heavy lock's waiting lines, `/heavy/status` and the viewer's Work panel / task chip use it,
always with that basis. Runs of another level size or other flags never count (score: 11 s on a short cube level, minutes
on a long one with modes). Wait for the heavy-job slot comes on top of all of these.

| job | how long | source |
|---|---|---|
| make, short cube level (15-20 s) | 15-30 s (the solve itself ~2 s since the state-copy fix) | loop.js, GDLM 02 / 41, 2026-11-23 |
| make `--look` (decoration only, gameplay unchanged) | ~1 s on a short level; 7-8 min on GDLM 44 (43 s, 11.7k objects: it replays the saved plan to the end); if the gameplay DID change it solves again: design themes gallery 7 min (105 s level, 5 modes, 2026-11-27) | showcase notes, GDLM 50; cloud, GDLM 44, 2026-11-25 |
| make, an existing level after a one-spot edit (incremental) | 1-5 s in cube or ball; an edit inside or just before a ship stretch 25-65 s (the stretch is re-planned) | PHYSICS.md "Incremental solving", cloud 2026-11-23 |
| cut or join of solved levels (section cache) | 0.5-10 s (full: 1-70 s) | PHYSICS.md "Incremental solving" |
| make, GDLM 78 (60 s, many modes), no saved route, after the 2026-11-29 human-plan-once fix | 19 min (was 42) | cloud, PERF.md |
| make (= the solve), 40-100 s level with ship / wave / ball | ~2 min since the state-copy fix (was 5-7 min); 13 min for GDLM 44 v2 with no saved route (cloud, 2026-11-25) | GDLM 45 106 s, GDLM 61 124 s (cloud, 2026-11-23); before: PHONE.md, SHOWCASE.md |
| make, a level built from verified bricks with `seedPresses` (tools/seedsolve.js) | the solve ~6 min (GDLM 44 v6, 58 s, 5 modes: 28 local searches); the whole make 55 min -- the rest after the solve (natural plan for indicators, sightread, saving the route); Hellgate's 180 s gameplay (typebuild seedPresses): solve 3.4 min (42 local searches), whole make 50 min, typebuild before it 2.6 h with --jobs 4 (before the 2026-11-29 perf fix: ~70% of that was the end sign drawn into every section check; the same command re-timed 48.6 -> 9.7 min, PERF.md) | cloud, 2026-11-26; 2026-11-29 |
| typebuild `--run --jobs 4`, short Hellgate (46 s, 4 sections, 4 beat passes) | cold 8.4 min since PERF.md "Under 10 min cold" (its TIME TABLE at the end of the run); cold 89 min before the 2026-11-30 fix, ~36 min after, 30 min with matched seams (PERF.md "One-section changes and matched seams"); one section with a new seed 31 -> 20 min; a rebuild with nothing changed 1 min 17 s (was 8.2: generation and make's windows now cached; sections 4 x 0.1 s, make 17 s x 2, judge 26 s, joints 11 s); one section with a new seed ~31 min (its seeds and the next section re-checked in all 3 align passes) | cloud, PERF.md "Rebuilds in about a minute", 2026-11-30 |
| typebuild `--run --jobs 4` in a fresh CLOUD container, 90 s, 7 sections split to 10, 7 modes (GDLM 113 rainbow) | ~4 h over 3 runs; the finished run 98 min with `--align-passes 0` (knob build 54 min, join-check rebuilds 35 min); eta.js said 1.6 h | cloud, BUILDS.md, 2026-12-11 |
| typebuild `--run --jobs 4`, a new 90 s level, 13 song sections (GDLM 100 Clubstep, 7 modes) | cold 27 min (4 modes) and 54 min (7 modes: the fix passes each re-make the whole level, ~3.5 min a make); `--section` of 5 sections 51 min (the reroll and fix makes, not the sections: 129 s); since PERF.md "Section rebuilds keep the fixers' work": cold 8 modes 43 min, `--section` of 2 sections 19 min, a make ~95 s (was ~220) | cloud, 2026-12-01 |
| typebuild `--run --jobs 4`, a new 40 s cube jumper (GDLM 99, 4 sections incl. robot + 2x drop) | cold 5.3-6.0 min incl. the judge (~30 s); the "new world" deco variant on top (`decochunk.js build --only j`) 17-24 s | cloud, 2026-11-30 |
| towerlab 5-floor tower, cold (GDLM 111, 5 x 24 bars, --floors5 --lives 1) | 38 min (floors 31, finishing 6.5); was 94 before PERF.md "The 5-floor tower, cold, in 38 min" | cloud, 2026-12-13 |
| score.js, every gate, short cube level | 10-20 s | loop.js, GDLM 02 / 41 |
| score.js, level with modes, saved route current (checks the route, no solve) | ~1.5 min (GDLM 45, 40 s level: 89 s) | difficulty session, 2026-11-24 |
| score.js, level with modes, no saved route (`opts.saved:false` or nothing to build on) | ~2 solves + ~1 min fairness: 10-15 min | score.js header |
| compose.js (brief, repair rounds) | one make + score per round | not timed yet |
| solve an official level (`difficulty_solve.js`) | minutes to an hour+ (checkpoints every 30 s) | not timed yet: use `--time solve-official` |
| thumbnail (`thumb.js`, 8 candidates, + gif) | ~6-10 s in the cloud (game look); PC with GD art not measured | THUMBS.md, 2026-11-25 |
| compare two levels (`compare.js`) | ~10 s for two short cube levels; 149 s for GDLM 70 vs 72 (70-86 s, many modes) | COMPARE.md, 2026-11-25 |
| render frames (`shoot.js`, 8 frames) | ~10 s; ~1 min with before/after | SHOWCASE.md, POLISH.md |
| level map (`levelmap.js`), with a saved solution | ~5 s (without one the page solves: minutes) | loop.js, GDLM 41 |
| polish report (`polish.js --dry`) | 1-3 min | POLISH.md |
| readability check | ~8 min for a 12 s level | POLISH.md |
| wip put (never solves: writes at once) | 0.2-1 s | tests/wip.js, 2026-11-27 |
| wip solve (put's background solve, only when no saved route is current) | as "make" for that level (an auto level: one zero-press run, seconds); key `wip :solve` | not measured on a real level yet |
| install into the game (`install.js`, game closed) | not timed yet (publisher: `--time install`) | |
| a server upload | not timed yet (publisher: `--time upload`) | |
| video of a whole official level (`video.js official:N --route`, 1280x720 60 fps) | ~2.2-4.7x the level's length, the more other jobs run (Jumper 90 s with its 4.5 s end screen: 202 s and 346 s, ~27 MB; first run 408 s); our own story level 6.3x: HouseAdventure 78 s, 60 fps = 8.2 min on the PC (2026-12-01), 15 min for round 14 (2026-12-02, right after GD closed), 9 min for round 20 (73.6 s, 2026-12-03, two solver jobs beside it); in the cloud it hung 25 min with no frame (GDLM 90, 60 MB viewer/levels.js), so render videos on the PC | timings.jsonl, 2026-11-25 |
| build a Geode mod (`tools/geode_build.cmd`, cold) | ~60-95 s | GDLM Probe, 2026-11-25 |
| git pull + push | ~10 s | 2026-11-23 |
| edit.js, one edit, the old route still clears (re-plan + checks) | see EDITING.md "Results" | 2026-11-23 |
| edit.js, an edit that needs a full solve | as "make" above for that level | |
| edit.js before/after picture (two shoot.js frames) | ~20-40 s | shoot.js row |
| markedit.js: edit + the family's sweep over every GDLM level | edit + see EDITING.md "Results" | |
| review.js, a level with a saved route (no --gates / --render) | see EDITING.md "Results" | |
| make, GDLM 95 the family (113 s story level, seedPresses, listeners) | 31 min (the seeded replay itself ~1 s; the rest after the solve) | cloud, 2026-11-30 |
| fix.js (review, fixes, review again) | see EDITING.md "Results" | |
| retarget.js, one tier | see EDITING.md "Results" | |

## Shared folder, work in progress, the user's marks

Every session works in its own git worktree, but `local/` (never committed) is ONE shared folder:
- **Once per worktree, between jobs: `node tools/link_local.js`.** It merges your `local/` into the
  main checkout's (newest file wins), keeps yours as `local.before-share/`, and links `local/` to
  the shared one. From then on solved levels, beat grids, recordings notes and marks are shared --
  don't re-solve what another session already solved (check the file; one heavy job at a time).
  Stopping a long official solve to free the PC costs nothing: `tools/difficulty_solve.js` checkpoints
  every 30 s to `local/difficulty/NN.part.json` and the next run on the same physics carries on from it.
  **Gotcha:** a script kept under `local/` that does `require("../../tools/x.js")` loads the MAIN
  checkout's code, not your worktree's (node follows the link). Debug scripts go in your scratchpad
  and require the worktree by absolute path (the difficulty session lost four debug runs to this).
  **Gotcha 2:** never merge or pull into a worktree while a long node job runs from it: node loads modules lazily, so the
  job mixes old and new files and can die hours in (2026-11-29: a Hellgate typebuild died at 24 min, a new moments.js
  calling a sections.js export the already-loaded old copy lacked). Since then heavy.js runs every heavy job from a pinned copy
  of tools/ + lib/ (`~/.gdlm/pins/<key>/`, the rest linked back to the live worktree; `GDLM_HEAVY_PIN=0` = live; `node tests/heavy_pin.js`),
  so a merge can no longer reach a heavy job; a non-heavy long script still can.
- **The level you are working on: `node tools/wip.js put <level.gdlvl> --session <your name>
  --note "what changed"` after every change.** It goes to `local/wip/<session>/`, and the viewer
  (`node tools/serve.js`, http://localhost:8765/viewer/) lists it under "in progress" with its
  version; the user presses âŸ³ refresh to see the newest, before anything is pushed. **In a cloud thread `put` also writes a
  version into `/mnt/project-files/workbench/levels/<base>/`, which the workbench viewer lists within a minute (WORKBENCH.md):
  no republish, nothing else to run. A PC session has no project files: hand the level to a cloud thread (or the
  coordinator) to put.** **`put` never waits on a solve** (2026-11-26:
  a put solved an autobeat level inline for 26 min): it writes at once with the route at hand -- `--plan`, the saved route,
  the build's planned presses (`<level>.planned.json`, `{auto: true}` for an auto level: tools/planned.js `writeAuto`), or
  none (a ghost) -- and runs the solve after as its own background heavy job (`wip.js solve`, log in
  local/logs/wip_solve/), which fills the entry in; `--wait` solves first, `--no-solve` never. A builder that knows its
  presses writes them beside the level (hitbuild, autobeat, autobricks, autoclose do). Test: `node tests/wip.js`. Once a copy is overtaken (pushed, or
  a newer copy elsewhere), take it out of the list: `node tools/wip.js archive <session>/<base>` (or `--superseded [--dry]`
  for all) MOVES its files to `local/wip_archive/<session>/`, never deletes; the viewer's "in progress" tab already hides
  wip copies older than the pushed level of the same name. An open viewer tab reloads itself when the PC's checkout moves
  on (it polls /version), and warns when serve.js can't self-update (dirty checkout, not on main).
- **Real-game stats go to every owner, at once** (the user: "anytime we have stats about a new level
  from real game, lets send it to physics/difficulty/style and so on for analyzing"). After analysing a
  recording (the physics session owns recordings), add each attempt to `local/real_stats.jsonl` with
  `node tools/real_stats.js add '<json>'` (level, version, video, attempt, death %/x, mode, cause, whether
  the sim agrees, inputs forced right after a mode change, the window there; `node tools/real_stats.js
  [level]` lists them). Then send each level's stats straight to every session it concerns, not through
  the main one: difficulty (predicted vs real deaths), style (GDLM layout), polish (the user's own
  levels), knowledge (critiques, community levels) and the main session. x from GD's % (x = level end x
  * % / 100) is approximate; a frame-measured x says so in its cause or sim note.
- **The user's marks** (âœŽ in the viewer, pinned to a moment and a spot) go to `local/marks.jsonl`
  with the level's file and `session`. `node tools/marks.js` lists open ones: handle the ones with
  your session, then `node tools/marks.js done <id> "what changed"`. Marks from the phone: fetch
  them first with one ArtifactData `list` (PHONE.md); marks.js then shows them with the rest.
- **Links:** the viewer's address keeps `#lv=<file>&t=<seconds>` (ðŸ”— copies it), so a link the
  user sends opens that level at that moment.

## Files

- **WORKBENCH.md -- THE viewer, one private page for every level** (Evgeni 2026-12-14: the old drawn / layout viewers were
  "unworkable"; "should be easy to zoom move see mark. should be easily updated from anywhere i look and any thread working"):
  `tools/workbench_page.html` + `lib/scene.js` (prepare / draw / follow / overview, node and browser), built and published by
  `tools/workbench.js`; levels and songs live in `/mnt/project-files/workbench/`, `wip.js put` adds versions, his marks in db
  `marks`; `node tools/link.js <level> --t <s> --md` = the link. Old pages it replaces (phone viewer, Snow Games editor,
  layout lab, layout -> video, per-level layout pages) were deleted 2026-12-14; their docs below are history.
  **`tools/wbshots.js <row.json.gz | level.gdlvl> [--at t1,t2] [--n 6] [--out sheet.png]`** -- the self-check frames: the
  version drawn as the page draws it (lib/scene.js, game zoom x GD's zoom) at its complex spots, a labelled sheet, and
  `!! DEATH` / `!! OFFVIEW` lines; `wip.js put` runs it on every version (`--no-shots` / `GDLM_WBSHOTS=0` = off).

- **VALIDATION.md -- close the loop against the real game** (Evgeni 2026-12-18: "in many cases, you have the real GD to validate ... on some assumptions that you are making"): the assumption ledger `knowledge/assumptions.json` (`node tools/assume.js list | next | check`, test `node tests/assume.js`), evidence from the probe logs we already have before any new GD play, compare tools as numbers (**`tools/camvs.js <logs> [--level L | --log-only]`** the viewer's camera vs GD's per tick; **`tools/framediff.py <visualmatch dir>`** GD's frames vs the viewer's: camera shift, edges, contrast, colour, shapes; probeagree, the lab vs tools), fix the model not the level, taste rows checked by intentcheck / judge. First catch: GD's cube camera dead zone, now in lib/camera.js track (cube error 0.78 -> 0.14 block on Stereo Madness).

- **SKETCHBOARD.md -- the sketch board: draw a level freehand, turn it into a layout on demand** (Evgeni 2026-12-14: "some kind of
  whiteboard where i can sketch a level again ... no grid ... mark the path ... drawing/text ... everything collapsible"): one
  private page `link:sketchboard`, `tools/sketchboard.js build` + `tools/sketchboard_page.html`; sketches in its db `sketches`
  (lib/sketch.js format, 〰 path read as jumps by lib/sketchfit.js `pathPresses`); `node tools/sketch.js <doc.json> --fit --wip <s>`. **Rule (Evgeni 2026-12-14): what a sketch -> level build teaches (reading, sections, joins, deco) goes into shared pieces, never only that level's script** (SKETCHBOARD.md "Every lesson goes into the tools"). **`lib/sketchread.js`** reads a sketch's design before the fit (grid, level lines, repeated motifs made exact and evenly spaced, mirrors; his 2026-12-14 rule "reasoning in a way of generation ... not mega slopy"; SKETCHBOARD.md "Reading the design"); **`lib/sketchink.js`** reads his freehand note pen first (boxes = blocks, red = hazards or sliding doors, dashed trails = the path, a weaving trail flown as UFO; SKETCHBOARD.md "Reading the freehand pen", test `node tests/sketchink.js`); themes in 🧩: lib/sketchfit.js THEMES (prison = tools/prisonkit.js `dress()`, test `node tests/sketchtheme.js`). **A whole level drawn 1:1** (his RGB dream sketch, 2026-12-14): `lib/sketchink.js` `readLayout` (white boxes -> blocks, V / Λ -> spikes), `lib/pathroute.js` (a route that follows his drawn path in any mode), **`tools/sketchlevel.js <sketch.json>`** (spawned at height over a hidden spike pit, unreachable boxes / orbs moved a row and reported), `tools/sketchlayout.js` (the reading drawn over his ink); SKETCHBOARD.md "A whole level drawn 1:1", test `node tests/sketchlevel.js`.

- **LAYOUTPLAYER.md -- THE layout player, the one UI for showing / playing / marking / editing a layout** (Evgeni 2026-12-03):
  `lib/layoutplayer.js` (`mount(el, {hooks})`, node `core`: runThrough plays past unsolved spots, grid edits),
  `tools/layoutpage.js` (a page of layouts from .gdlvl / JSON, publish.json with db + comments), `tools/layoutpage_page.html`;
  test `node tests/layoutplayer.js`. The layout lab runs on it.
- **RECURSION.md -- a level where you see yourself recursively** (Evgeni 2026-12-12: nested screens, each a smaller copy of the play; dives into the next screen): `tools/recurselab.js` -> GDLM recursion lab (v7 `tools/dreamlab.js`: real ledge jumps in / out, his own icon outside, every dream pans so you stay low-left, load triggers at x -2; v6 GDLM dream lab: dreams open one by one round a frozen original, a frozen dream rides the camera (lock + linear move) and goes on where it froze, a gem climax, the windows slide left and you run off each dream's edge back out; copies by one similarity map, player-x locks with mod 1 - s^k, per-column alpha clipping, zoom + offset dives with a palette step; v4: the dream you left freezes round you as a ring, the monster follows you in, cloud screens; v3: a dream within a dream -- chased from a happy day, a jump into each next screen, darker dreams, break free back to day).
- **`tools/warplab.js [--check]`** -> GDLM warp lab: GD 2.2 shader triggers (bulge, pinch, lens, radial blur, shock wave, chromatic) at 3 strengths each on a playable cube run, for the RGB dream's warp (Evgeni 2026-12-15); keys and sources in **knowledge/shaders.md**; LABS.md.
- **`tools/warpvariants.js [level] [--at s]`** -- the same level with its shaders on / no shock wave / softer / none, each with a probe.json shooting every 1/12 s round a moment: which GD shader causes what is seen (the viewer draws none; RGB dream's torn picture, 2026-12-21).
- **`tools/realdream.js [--check]` -- the RGB dream with real play, lab of one dive** (Evgeni 2026-12-13: real icon in each dream, teleport + zoom S, frozen copies round the window; RECURSION.md "Real play").
- **`tools/rgbsketch.js [--beats-only]`** -- the RGB dream's bars, sections and dives as a sketch-board doc (RECURSION.md "Sketch board copy").
- **`tools/rgbreal.js [--play]` -- the RGB dream with the REAL player** (Evgeni 2026-12-22 on v52: "what I'm seeing is a lie on the screen"; the way on from rgbdream.js): GD's own icon through volcano, forest and deep sea, a gate into each next world, moves only added to his sketch; RECURSION.md "The RGB dream with the real player". **`tools/islandkit.js`** -- its world kit: islands, hazards, sea / roof, dream gates, plants from flat shapes; `tuckEnd` = scenery past the end that does not push GD's end away. **`tools/endfall.js <level ...>`** -- does the player fall between the last press and GD's end (last object + 35); rules.js "end fall"; test `node tests/endfall.js`.
- **`tools/rgbdream.js [--fresh]` -- the RGB dream** (Evgeni 2026-12-13): red cube -> green ball -> blue spider dreams from the click-by-click generators, camera-y locked windows, the dream slides left before each jump out; RECURSION.md "RGB dream v15". **`tools/avatarsync.js <level>`** -- its check after every build (avatar on its floor, spider legs on the gravity side, cube flat, no double taps; RECURSION.md v33).
- **`tools/stepwin.js`** -- every click of a click-by-click piece: window, skip, spam, and per orb bufferable + the aim of the jump into it (Evgeni 2026-12-08).
- **`tools/stepgen.js` -- click-by-click sections, `GEN.stepcube`** (Evgeni 2026-12-08: build a section one click at a time on its base play; at each click a jump / yellow orb / blue orb (upside down from there) / gravity portal on the way / fall, drawn from a menu by tier, the rest continuing shifted or reversed; non-flying modes first): each action placed by the real physics (lib/planreplay.js) and kept only if its press clears, keeps the tier's window and is needed; `MENU` odds = the balance knob, repeats as motifs, gravity by tier; `show | sweep`; genstages shows it click by click (`--pieces stepcube:hard`); test `node tests/stepgen.js`; knowledge/section_types.md "Click by click".
- **`tools/stepasked.js [--types stepcube:cube,...] [--around 0.3] [--sum f.jsonl]`** -- click-by-click pieces asked by tier NAME on the build path (layoutstats section: the tier's speed, knobs, steering) against tier_calib's v2 target, x = got / target, streamed; `--around` sweeps d round the row (how the step rows of knowledge/tier_calib.json are set since 2026-12-10; tiercalib's sweep gates the step speed on d, so don't `fit --write` over them blind).
- **`tools/stepsteer.js [--types ...] [--d ...] [--steer] [--perpress]`** -- the click-by-click generator's own v2 price (stepgen `measure`, `design.strain: "measure" | true`) against v2 on the finished piece, steering on / off, asked vs got; streams local/stepsteer/<label>.jsonl; knowledge/section_types.md "Difficulty steered on v2's own price".
- **`tools/genstages.js [--pieces type:tier[:cols],...]` -- how a generated layout gets built, stage by stage** (Evgeni 2026-12-08: "show on a generated layout, on small parts the steps that got them"): per piece the seeds with their throw terms (one THROWN, the kept one), then the plan on an empty band with beat lines, built around the path, checked + forced, blockers + orb clicks, the timing knob -- each stage real sectiongen.make output with its later passes off; a layout page (`link:genstages`); ~5 min for 5 pieces.
- **`tools/layoutvideo.js` -- layout -> video** (Evgeni 2026-12-04: "a thread with similar layout -> video", "what i see in the game thats the video"): THE layout player (tools/layoutpage.js) with a 🎬 band (`tools/layoutvideo_band.html`): his ask goes to db `videoasks` + a comment; `pull` -> `render <id>` ON THE PC (tools/video.js, GD art, `--max-mb 19`) -> the mp4 uploaded to the page's assets -> db `videos` (`row`); page `link:layoutvideo`; LAYOUTPLAYER.md "Layout -> video".
- **`tools/prisonkit.js` -- the prison theme as reusable pieces** (concrete, brick wall, live fences, cell hatches, inmates, guards; SKETCHBOARD.md "Pieces from built sketches").
- **`tools/prisonv4.js [--check] [--fixed N]` -- prison escape v4 built straight from his sketch v190** (opening cell, blue-orb corridor, his door maze random per attempt, his ship corridor with lanes and saws, guards, the cell where the roommate shouts a 4-digit code and 4 code gates random per attempt, out; round 4: guards and the roommate chase on our own route (kit `follow`), a control room, vault / blast gates, props and graffiti, the car ending; round 5: his ship re-sketch with sleeping guards (kit `sleeper` / `wake` / `liveGate`) that join the chase; round 6: gate doors so only his way is open, sleepers get up where they lie (`follow` rise), the roommate's trail, painted corridor, brick variety; PRISON.md "STATE 2026-12-15"; test `node tests/prisonv4.js`).
- **`tools/chaseview.js <level> [--groups 3300-3799/10] [--v 260]`** -- chasers (follow() figures) as GD's view at the level's zoom shows them: POP / GONE (switched on / off inside the view), JUMP (sliding across the screen too fast); prison round 14, Evgeni 2026-12-19: guards "transfer magically into the pack" at the screen's edge.
- **`tools/followdrift.js <level> [--rolls a-b/n]`** -- chasers moved by relative move triggers (prisonkit `follow`): where each one ends once all its y moves ran; DRIFT = off the pack's end height (prison round 12's floating cops, 2026-12-18).
- **PRISON.md -- the prison escape level: follow the other prisoner** (Evgeni 2026-12-13, his sketches: he runs ahead as a real cube / UFO / ship, only where he goes is safe): `tools/prisonlab.js [--check] [--fixed a,b,c,d]` -> GDLM 119 prison lab (a spiked platform maze, flappy windows, clouds, a pre-marked last maze; each random per attempt by its own 1912 roll; the danger fades and opens 1 s ahead of you); test `node tests/prisonlab.js`.
- **DRAWER.md -- a helper runs ahead and draws the level** (Evgeni 2026-12-08/09, concept A "pick one of two helpers"): `tools/drawerlab.js [--check]` -> GDLM 112 drawer lab (a fork: no press = Pip, neat fade-in; jump + red orb = Scrawl, messy snap-in; chunks toggled on + drawn LEAD s ahead, the helper locked ahead at the route's height); test `node tests/drawerlab.js`.
- **MINIMAL.md -- minimal one-colour deco** (Evgeni 2026-12-08: soft layers of one hue moving in parallax, solid same-hue blocks, symmetric patterns): `tools/minimal.js <level> --route r.json --spec s.json --hue H --shapes orbs|tiles|shards|mix` dresses any layout in ~0.5 s (4 lock-to-player parallax layers, flat bevelled blocks with an outline, flat minimal hazards redrawn in the hue (GD body faded out), a turning ring pattern per section, drop bands); channels 850-880, groups 4001-4999; test `node tests/minimal.js`.
- **`tools/playfulbuild.js <spec> [--looks red=0,...]`** -- a typebuild level re-dressed in the playful minimal look (bare make -> minimal.js --playful, a hue per section look -> its route saved; ~3 min for 90 s); MINIMAL.md "Playful" (Evgeni 2026-12-11, GDLM 113 v2).
- **`tools/patharrows.js <level>` -- ship / UFO path arrows** (Evgeni 2026-12-12: "ship/ufo can show a general 'path' ... the wave is usually obvious"): faint chevrons along the route's ship / UFO stretches, make.js runs it after the structure pass; the check = rules.js "path arrows". With it the structure pass's dark rim + drop shadow (structdeco `separation`) and sectiongen `wallFill` (platforms grown into walls): DECOART.md "Walls, rims and flight arrows".
- **`tools/rainbowfx.js` -- the rainbow made clear** (Evgeni 2026-12-12): a camera-locked 7-arc rainbow top right lit by the colour section, a flash + burst at each change, a big arch behind the play at each change; minimal.js --playful uses it when sections are named by colour; MINIMAL.md "v4".
- **`tools/areafx.js <level> [--spec s]` -- area effects: background deco that rises / drops / leans as the player comes, small pieces one after another** (GD 2.2 area move 3006 / scale 3008 on player 1; Evgeni 2026-12-13: "those are pretty common to make things more lively"): opt-in per level (spec / brief `"areafx": true`; never scales unless asked: his "no pulsing"), make.js runs it in the deco stage, capped at 300 objects for lag (levelbudget.js `area`); `census` = key use in real levels; DECOART.md "Area effects"; test `node tests/areafx.js`.
- **`tools/overplayer.js <level>` -- deco drawn over the player** (front-layer deco the player's box runs through outside the structures; Evgeni 2026-12-12: "it hides the player"); rules.js "deco over player".
- **`tools/bgpatterns.js` -- background patterns, the "background story"** (Evgeni 2026-12-11: "i cover the whole screen with my deco and its like a background story happening"; "i want us to be able and invent such stuff later too"): a registry of whole-screen patterns moving with the song -- `eq` (beatbox bars on the song's loudness), `field` (a grid with a wave / shimmer / ripple), `orbit` (satellites round a centre) --; minimal.js --playful puts one or two per section; a new pattern = one function + a DOC line; MINIMAL.md "v3".
- **`tools/skiersheet.js <out.png> [--angles ...]`** -- the Snow Games skier at several ski angles, blue and yellow, as GD builds him.
- **`tools/snoweditor.js` -- the Snow Games editor** (Evgeni 2026-12-03: "a proper layout editor together with the 3d view on top of it"): one level, THE layout player under a 3D view of the same layout (`lib/snow3d.js`: ball / wave from above with a hiker that turns with the route), page `link:snoweditor`; DEPTH3D.md "The Snow Games editor"; test `node tests/snoweditor.js`.
- **LAYOUTLAB.md -- the layout lab** (Evgeni 2026-12-01: "a workbook specific about the layout generation ... select two sides and generate a 2 section"; v2: "the layout just static with the path ... more sections ... performance per section, joining ... feedback"): page `link:genlab` (`node tools/genlab.js`, panel `tools/genlab_page.html`): 1-8 sectiongen pieces made in the page, joined by `lib/combo.js` `buildN`, shown in THE layout player (LAYOUTPLAYER.md: the real path, ▶ playback, 📍 marks, ✏ edits; since 2026-12-03 no viewer build), a performance card per section and per join, feedback per generation (db `genfb`) and per generator (`gennotes`, `genrating`), with generation time (all / kept seeds), skips, blockers asked vs placed, balance (⚖), and which generators misbehave (logs + a live check); `tools/pagebundle.js` = sectiongen as page code (also the catalogue's 🎲); test `node tests/combo.js`.
- **RANDOM_LAYOUTS.md -- a different tower every run, the same one inside a run** (Evgeni 2026-12-04): K rooms a floor, one picked at the run's start by random 1912 into a persistent item per floor (the layout code, e.g. 2-1-3), kept through respawns and lives, reset at the end; routes per room composed by the code; sizes and solver limits. `lib/layoutpick.js`, test `node tests/layoutpick.js`; GD lab `tools/layoutlab.js` -> GDLM 104. **`tools/towervariants.js --rooms a,b,c`** joins K towers (towerlab `--no-lives`, one song) into one random tower: GDLM 105 (9 towers, all checked in the sim).
- **`tools/layoutroutes.js <random tower.gdlvl> [--shard i/n]`** -- every saved layout route of a random tower on today's physics, no rebuild (GDLM 120: 243 in 2 min 40, 3 shards); run it after a physics change.
- **`tools/lagstress.js build | measure | shift | gd`** -- the many-seeds tower under load (Evgeni 2026-12-13): random towers at K rooms a floor (towervariants), what one run meets (objects in view, collision sections), a room shifted along x (32-bit x: rooms past 2^18 = 262k units no longer clear), and GD's frame / load times from probe mod v0.12.0 logs; RANDOM_LAYOUTS.md "Lag stress".
- **`tools/respawnlook.js <level>` -- does a respawn look like a normal run** (Evgeni 2026-12-05 on GDLM 105: the raw layout first, floor 2's deco gone after a respawn): LANE RACE (lane triggers past where the respawn teleport is touched; lib/lives.js LANE_SAFE 80, teleports at TP_X 100), RAW RESPAWN (each drawn object's colour / opacity after a respawn vs a normal run at the same x), START FADE; rules.js "respawn look"; test `node tests/respawnlook.js`; LIVES.md "The respawn teleport left the lane too early".
- **PARTS.md -- play a level part by part while it builds** (Evgeni 2026-12-01: "while we build we can already play sections/parts of the level ... spams the gd"): `tools/parts.js` -- typebuild hands each checked section over, towergen each kept floor; one preview per level joined end to end behind reset gates, ONE fixed GD slot "GDLM P <level>" (re-install replaces it), the viewer's in-progress list (session `parts`), /mnt/project-files/previews/ for the PC thread; `parts.js install <level>` on the PC; test `node tests/parts.js`.
- **`tools/eta.js` -- how long a new level takes, per stage, from measured builds** (Evgeni 2026-12-01: say it with every proposal; `intake <key>` or `--secs --sections --modes [--warm] [--look]`; data `knowledge/timings/builds.jsonl`, a row per `typebuild --run`; DESIGN_RULES.md playbook 2b; test `node tests/eta.js`).
- **INTAKE.md -- the user steers a new level before it is built** (Evgeni 2026-11-30: our music cutting is weak, so ask him): where the song changes (his marks by ear win over our cuts), the palette, the look (looks on a reference stretch, every palette recoloured onto it); page `link:intake`, `tools/intake.js new | preview | page | pull | brief` (-> a typebuild brief: marks + marksOnly, moments.events, palette, look); test `node tests/intake.js`. Playbook step 2 in DESIGN_RULES.md.
- **RELEASE.md -- the release levels page** (Evgeni 2026-11-29: the 5 release levels' progress, a note box and links per level): `link:release`, data `knowledge/release_levels.json` (each level's thread keeps its entry current), `tools/release_data.js --shots`, page `release/page.html`, his notes in db `notes`; test `node tests/release_page.js`.
- **FEATURES.md -- the feature loop and the feature board** (Evgeni 2026-11-28: study -> sim -> understand (rules, cost, the vibe) -> GD lab (his run) -> generator -> viewer, one thread per feature): cards in `knowledge/features.json`, the board `link:features` (`features/page.html`, `tools/features_data.js`), live card moves in its db `features`. **`tools/intentcheck.js`** -- the intent loop: a scene / effect's intent list (`visible`, `clear`, `moves`, `hidden` on the sim, `vision` + the vibe on frames) checked before he sees it; test `node tests/intentcheck.js`.
- **`tools/buildstatus.js <base> ... [--into <page base>]`** -- where each running build is (sections done of total, minutes in, time left at the pace so far, a running make.js); `--into` puts it on a level page as "now" (then `progress.js rows` + ArtifactData).
- **LEVELPAGE.md -- one page per level being built** (Evgeni 2026-11-28: "a 'level in progress' page. where its dedicated to that level"): the stages as they land, every section playable alone or in the level the moment it is checked, the judge, now / next, notes to Claude. `tools/progress.js` (the store typebuild and make.js write as they go; `from-level`, `rows` for live db rows), `tools/levelpage.js <base>` (the page: the phone viewer for that level + `tools/levelpage_page.html`). Tell him "s3 is ready: <url>#s3". Test `node tests/levelpage.js`.
- **Matched seams in typebuild** (Evgeni 2026-11-30: "aim for them to match", "spam until we hit a proper generation"): each section's entry aimed at the previous exit, a 16-seed pool ranked on planned way in / out before any solve, taller cube / ball / spider candidates; ship / wave seeds checked raw (layoutcheck `z.noNatural`), the winner in full; the timing knob once after alignment; align leads in `specs/<name>.leads.json`; `brief.match: false` = off (PERF.md).
- **`tools/gen_batch.js` -- many generations at once into the gencache** (child processes; gencache `record()` / `prefetch()`; typebuild `--jobs` generates each seed pool with it, `GDLM_GENPAR=0` = off; PERF.md).
- **`tools/gencache.js` -- the section generators' output kept on disk** (local/gencache/<code key>/; a hit = what SG.make returns; typebuild uses it, `GDLM_GENCACHE=off` = off; test `node tests/gencache.js`; PERF.md "Rebuilds in about a minute").
- **PERF.md -- where the solver's and the generator's time goes** (Evgeni 2026-11-28: "show me the performance breakdown on the solver and the generator"): the profiled runs per stage, what was fixed, the next wins; `tools/profsum.js <dir | .cpuprofile>` reads V8 profiles (`NODE_OPTIONS="--cpu-prof --cpu-prof-dir=<dir>"`, children too) by function, file, inclusive or under one function.
- **PERSONAL.md** -- proposal (not done): what is fitted to Evgeni (difficulty, fairness, judge, votes, soft rules) vs general, and a profile layer so a cloner can use their own.
- **`showcase/` -- the first-contact page** (Evgeni 2026-11-28: a public page to point people to with Hellgate, and an intro message): draft only, not on Pages until he says so; public rules and how to rebuild in showcase/README.md. Its main-level cards: `tools/mainmoments.js` (hardest jump and most intense stretch per main, numbers -> knowledge/mains/moments.json), `tools/mainshots.js` (gameplay-only crops, no deco), `tools/showcase_mains.js`.
- **logo/README.md -- the GDWorkbench logo** (Evgeni 2026-11-30: "lets think of a logo"): concepts in `logo/marks.js`, the rating page `link:logo` (db `logo`), `node tools/logo_page.js`.
- **DESIGN_RULES.md** -- every design rule with its check (or "no check yet"), and the playbook for a release level; read it before any build.
- **PREFERENCES.md** -- Evgeni's interaction preferences in one short list (pages, messages, effects, experiments). Read it
  before building or changing a page or writing to him; add each new preference there in the same commit; `node tests/page_prefs.js` checks the mechanical ones (folds, dialogs) with a ratchet for older pages.
- **WORKBOOKS.md** -- the claude.ai workbook pages: every bug found in the app, the limits, how to test.
- **Setup on any computer** (SETUP.md: the steps an AI agent follows): `tools/setup.js` (find GD, load the main levels
  with routes, raw solves and coin routes, unshallow a shallow clone, check), **`tools/rebuild_local.js`** (every local-only
  item, whether this computer has it, one command each, `--quick`; test `node tests/rebuild_local.js`), **`tools/toolcheck.js`** (every outside program -- git, ffmpeg, Python + numpy / Pillow / Demucs, a browser, Playwright, Geode + the probe mod, PowerShell, an API key -- required or optional, what it unlocks, how to get it; setup.js prints it as `tool:` lines; SETUP.md "What to install"; test `node tests/toolcheck.js`; a tool needing a new program adds a row), `tools/gdpaths.js` (where GD's game, levels and save are; every tool reads GD's files through it -- never hardcode
  the Steam path), `tools/mains_routes.js` (the main levels' routes in git, `knowledge/mains/routes.json`, written by
  `mains.js export`: `import` replays them on a new computer's own game). Test: `node tests/setup.js`.
- `lib/gd.js` -- the format: base64url + gzip layers, the record (plist) and the level string.
- `lib/objects.js` -- object ids: name, kind, hitbox. `sure:false` = from memory, unconfirmed.
- `lib/physics.js` -- physics of every mode, triggers + solver (fewest clicks, each in the middle of its window;
  every window is replay-checked tick by tick: `solve` merges near-twin states, which once claimed ticks that die).
  PHYSICS.md: per mode and trigger, its constants, sources, checks and what is open.
- **Rotated gameplay (2900) and GD's trigger channels** are in lib/physics.js (2026-11-25): a state steps in its frame's coordinates against the level turned into that frame (`frameWorld`); `GD.worldXY(s)` gives the world position and `GD.progressX(s)` how far a run has come (use it, not s.x, for progress in tools); trap portals (`TRAPS`). PHYSICS.md "Rotated gameplay"; `node tests/rotated.js`; `tools/tas_trace.js` (a real-game plan tick by tick, with timing nudges). The level header's start mode / mini / dual / gravity (kA2, kA3, kA8, kA11): PHYSICS.md "Start settings", `node tests/start_settings.js`. Gameplay modifiers (2866 flip on head hit, 1813 no auto jump, the D 1755 / H 1859 letter blocks: wave and head-hit safe, unchecked; S 1829 stops a dash and spends the hold, checked on Fingerdash in GD) and the time warp (1935): PHYSICS.md "Gameplay modifiers", `node tests/modifiers.js`; `tools/dyn_near.js` (moving objects and their triggers near an x).
- `lib/dual.js` -- dual mode (two players, one button; GD 2.2's rules read from the 2.2081 decompile), stepped from
  physics.js's step() only in levels with dual portals. Moving objects (move, move to target, follow, rotate, toggle,
  spawn, multi-trigger, stop/pause/resume) live in physics.js's trigger code. `tools/movers.js`: which levels' triggers
  move hitboxes. Lab: GDLM 63 (`tools/lab63.js`). PHYSICS.md "Dual" and "Moving objects".
- `lib/runcache.js` -- GD.run without replaying what an earlier run on the same world already played (exact: starts at the
  first differing input, joins the cached run once the state is identical); tools/io.js installs it, so every tool that
  loads GD through io.js gets it (the planner's thousands of runs: 17x faster in `tests/runcache.js`). `GDLM_RUNCACHE=0` = off.
- `lib/difficulty.js` -- difficulty score from a solution: the human route (one tap per jump), per-input
  timing windows; the score is v2 since 2026-11-28 (`scoreV2`, `DIFF_V2`: jump timing + slips, flight room per second, wave
  windows, gravity / duals, fitted on the 21 mains vs his ranking and stars; `logAttemptsV1` the old timing + lapse model fitted on the user's real runs; DIFFICULTY.md "v2 is the score", with his reasons per main level); see DIFFICULTY.md
  (also the tier ladder for making levels, and what is open). Its tools: `difficulty` (score a level,
  or all official levels vs ratings and the user's attempts), `difficulty_solve` (cache an official
  solution, one at a time; `--resume` after a physics change solves only from a bit before where it matters), `difficulty_fit` (refit on the user's runs), `difficulty_community`
  (score downloaded community levels), `runs` (the user's deaths from a recording, via the progress
  bar), `save_stats` (the user's lifetime attempts per official level, read-only from the save; also the catalogue of every level in his save -- main + every online level played, tier, done, attempts, best % -- with demon count, local/difficulty/user_stats_online.json, `--demons` / `--done` / `--diff Insane`; `node tests/save_stats.js`),
  `difficulty_parts` (how much windows and CPS alone explain the stars), `skips` (does a saved route skip a portal: then no number from it), `quality` (the scorecard: official 1-10 vs every GDLM level, QUALITY.md), `stop` (where a level's saved solution dies in the sim and what killed it), `difficulty_route` (a level with and without route choice: a player avoids a hard timing when the
  level has an easier way), **`fairness`** (deaths that are not the player's fault: forced input after
  a portal, misleading marks, sloped portal exits, orb chains with nothing to correct; fitted on the
  user's labelled deaths, `fairness fit`; tools/score.js gates on it; DIFFICULTY.md "Fairness").
- **Music control** (MUSIC.md: the song's start point `kA13` and GD 2.2 Song / Edit Song triggers -- switch, seek, fade, stop
  mid-level; their keys read from rated levels): `lib/music.js` (the spans over time), spec / brief key `"music"` in make.js,
  beats through a switch (`GD.SYNC.beatToTimeSegs`), heard in the viewer / phone (`lib/song.js` musicPlayer) and video.js.
  Test: `node tests/music.js`.
- `viewer/song_grids.js` -- every measured song's beat grid as committed numbers (no audio), so beats show on the phone and public site without the mp3 or local/; `node tools/song_grids.js` (tools/beats.js runs it).
- `lib/sync.js` -- music sync: level time <-> x through speed portals, beat grid <-> level beats,
  press timing windows from a solution, sync scores. See SYNC.md (also where songs come from).
- **`tools/channels.js` -- deco the GAME draws white**: a colour channel (key 21/22 or the object's default, 1 for 211/693) that neither the header nor an earlier colour trigger defines. score.js gate "channels" (FAIL); ART.md "Colour".
- **`tools/chanfix.js <level> [--fix]` -- colour channels GD does not have**: only 1-999 and the named 1000-1014 exist; anything past is drawn WHITE in the game (ThroughHell v5, 2026-11-30: the 1150-1199 deco). make.js moves them under 1000 on every write; channels.js fails on them.
- **`tools/roles.js` -- colour by role** (the user: "clear contrasts between the different things (ground, spikes, deco)"): block bodies vs the sky, deco in the path's or a hazard's value and hue family, hazards vs sky and path, every 10 blocks; `--shots N` pictures the worst spots. score.js gate "roles" (FAIL); palettes from `tools/decokit.js` rolePalette(hue); ART.md "Colour by role".
- **Theme kits** (ART.md "Theme kits": icy, hellish, forest, space, ... as more than colours -- spikes, ground, deco, set pieces, palettes per variant, a song brief, the mode mix): `tools/themes/<name>.js` (space, ice, fire, sunny), `node tools/theme.js list | check <name> | song <name> | demo <name> <level> [--shots]`; applied by the scene `tools/scenes/theme.js` (spec "theme": "space" or {name, variant(s) | sections}).
- **Free songs** (`knowledge/free_songs.md` + `.json`: the Newgrounds songs with a Creative Commons license, 36 of the 86 we use, credit lines; the only songs that may go in git and on the public site, `songs/free/`). Pick a public level's song from it.
- **The public site** (https://evgiz0r.github.io/GDWorkbench/: the welcome page `showcase/` at the front, the viewer at `viewer/`; PAGES.md: GitHub Pages, rebuilt on every push; a level goes on it ONLY when the user says so for that level: `knowledge/public_levels.json`, empty for now, our levels only, songs / GD art / official levels only from the user's own serve.js): `tools/pages.js`, `tests/pages_build.js`, `.github/workflows/pages.yml`. Candidates ranked (free song, score.js, what is missing): `knowledge/public_shortlist.md`.
- **The viewer is where the user steers the work** (VIEWER.md): the Work panel, âœ“ ok / redo on build stages with gates (`tools/stages.js waitApproval`), decision cards (`tools/ask.js put/wait`), and the actions feed every user action goes to (`tools/actions.js tail --since <id>`). Ask the user there, not only in chat. **ðŸŽ® you play** (key P): the user plays any level or build stage in the viewer, the same sim live (`lib/liveplay.js`), practice checkpoints per section; each attempt is a `play` line in the feed (where they die). A stage with a plan but no route replays the plan at once and shows where it breaks.
- **Build stages in the viewer** (`tools/stages.js`: a builder puts song / layout / path / deco / final as each is done -> `local/wip/<session>/<base>.stages/`; the viewer shows a stage bar on the level and the stage on the picker's in-progress cards, even before the first wip put). `require("./stages.js").put({session, base, name, stage, levelStr?, data?, note?})`; test: `node tests/stages.js`.
- **Click sounds** (`lib/clicks.js`: self-made mouse / keyboard press and release samples; the viewer's click sound choice, `video.js --clicks`; VIEWER.md "Click sound").
- **Level compare** (COMPARE.md): `tools/compare.js <A> <B> [--thumbs] [--html out.html]` -- two or more levels side by side: size,
  modes, difficulty with its parts, curve and costliest presses, taste with repetition, brick mix and verified-brick cover, the
  one ahead per row; page `viewer/compare.html` -> local/compare/. Test: `node tests/compare.js`.
- **Thumbnails** (THUMBS.md): `tools/thumb.js <level> [--gif]` -- the level's best-looking moment (level data every 0.5 s ->
  8 candidates rendered headless -> picture score) -> local/thumbs/<level>/ (local only with GD's art). Test: `node tests/thumb.js`.
  `tools/headless.js` also runs in a Linux cloud container (Playwright's Chromium, --no-sandbox as root).
- **Videos and links**: `tools/video.js <level> [--run <id> | --route] [--from s --to s] [--vs-rec] [--clicks mouse|keyboard]` -- an mp4 of the level
  playing in the game look with its song (local only: GD's art and the song are in it; VISUALS.md "Video"); `tools/link.js`
  -- links that open a level at a version / moment / run on the PC, the phone page and the home wifi (LINKS.md).
- **Offline snapshot** (PHONE.md "Offline snapshot"): `node tools/snapshot.js [--no-songs]` -> one HTML file with the PC
  viewer, every level, the user's runs, GD's art and the songs, which opens from disk with no network (local only, sent to
  the user by file card); `node tests/snapshot_offline.js` checks it from disk with no network at phone size.
- **The phone page -- RETIRED 2026-12-14, replaced by WORKBENCH.md** (PHONE.md is history): `tools/web.js` built it from the viewer. Its "deco" page: `tools/deco_page.js` (the deco options' frames, GD art: this private page only).
- **The missing-physics lab** (PHYSICS.md "The mismatch queue"): `tools/lab77.js` -> GDLM 77, 19 stations, one open physics question each, built for the probe mod (`--route` = its probe route with no presses in the hands-off stations, `levels/gdlm_77_missing_physics_lab.probe.json`; `--check` = the sim's numbers per station). Play it when we get to those rows.
- `tools/probe_frames.js` -- a probe log frame by frame against the sim (`steps`), and every cube jump fresh / held vs the game (`jumps`); PHYSICS.md "Landing jump and slopes from the probe logs".
- `tools/` -- node CLIs: `make`, `check`, `roundtrip`, `index_levels`, `serve`, `beats` (beat grid
  of every song on this PC, ffmpeg + JS), `sync` (how well levels follow their song's beat), `frames` (timing windows with 60 fps presses, as the user's game has them), `press_window` (which press ticks get the player through one spot, from a given position: the human window there), `windows` (every input's timing window in any mode, by moving it and replaying; the work is `lib/windows.js`, a player's window with later inputs re-planned and, for a tight one, the input before it free to move (DIFFICULTY.md "The earlier press is free to move too"), the one definition the viewer's button strip, score.js and difficulty share; `--strict` the old fixed-inputs rule), `real_stats` (the user's real-game attempts on our levels, local/real_stats.jsonl), `web` (the viewer as a phone page, PHONE.md), `songs` (custom songs by id into local/songs/, as GD gets them; SYNC.md section 6), `songmap` (songs' beat clarity, sections, drops, and how levels follow them; SYNC.md section 7), `hits` (a song's real hits per half-beat -- kick, snare, accent -- and `--level`: the share of a level's presses on one; SYNC.md section 8), `impacts` (a song's impact points -- drum entries, loudness jumps, big accents, section changes, breaks -- with a strength, heaviness per bar, section / speed-up suggestions in level beats; `--level`: what the level does at each impact and its dead stretches; every note onset, small ones too, the music's speed per bar and speed portals that follow it; `--commit` -> `knowledge/song_notes/<key>.json`, numbers only, for cloud sessions; SYNC.md section 9), `hitlevel` + `hitbuild` (an ultra-synced level built beat-first: the taps fixed on the song's hits, obstacles placed around them by sim replays, the ship's corridor around a hit-timed path; done when the planned inputs alone clear it -- GDLM 62, SYNC.md section 8), `hitroute` (replay a hit plan's taps, windows per tap), `fetch_level` (online levels by ID into local/community/, for measuring only, never committed), `demonlist` (Bloodbath, Pointercrate's top 150 and every former Top 1 -- `knowledge/levels/demonlist_top1.json` -- into local/community/, manifest `local/community/demonlist.json`; look only, no solve), `community` (study rated community levels: list, fetch, measure, modes, comments; see knowledge/README.md), `save_icons` (the user's icons and colours from their GD save, read-only, for the viewer), `community_index` (the community levels on this PC for the viewer's community and demon-list tabs, GET /community/list), `tiercheck` (does each section look like rated Easy/Normal or Hard/Harder sections of its mode; `--tier Easy`), `variety` (kinds of thing, portals, modes, speeds, repeated chunks vs rated levels; knowledge/levels/variety.md), `obstacles` (block structure per mode, obstacle shapes, when new kinds come in; knowledge/levels/obstacles.md), `modern_look` (how 2.2 rated levels are decorated: objects per block, layers, colour, triggers per section; knowledge/levels/modern_look.md), `difficulty` (score vs the official ratings), `rot_video.py` (the player's drawn rotation per frame in a recording, VISUALS.md "Render vs game"), `compare_frames` (our level and a reference side by side at matching spots, 1600x450, labelled with objects per block; `--layers`, `--deco-only`; for judging deco by picture, local/compare/), `portals` (every portal kind with its count and the modes in order, no solve), `tempo` (presses against the song's beat: inputs per beat of the human route, per phrase and in the busy parts, vs the official levels, and clicks per second vs the median Easy brick; score.js gate "tempo"; POLISH.md "Soft rules"), `brickstats` (every lego brick's clicks per second and tightest window by its level's tier; `--write` -> knowledge/brick_tiers.json), `perf` (the viewer's playback speed with real frames, headless: fps, frame and draw times per setup; VISUALS.md "Viewer speed"), `framecheck` (one recorded attempt frame by frame against the sim: the clock K from take-offs, the level start from white ruler bars, path and end gaps; PHYSICS.md "Frames"), `landbuf` (every landing in a recording with the press before it and whether the game jumped, no sim).
- **Structures: a ranked library of 1-3 s layouts -- ARCHIVED 2026-11-29** (STRUCTURES.md: format, how each is checked, the
  ranking rules, results, what is open; owner: the style session): `tools/structures.js` (`list`,
  `check`, `build <id>`, `rank`, `page`), results in `knowledge/structures.json`, a picture page for the
  phone (link in local/phone/structures_url.txt). Every cube-in/cube-out one is the pattern `"s:<id>"`,
  and compose.js puts one in every plain cube section by default (`"structures": false` = off).
- **`tools/fxtab.js` -- the catalogue's Effects tab**: every effect on one small structure to play, rate 0-10 and note (db `fxrating` / `fxnotes`, answers in claudestatus `fx:<name>`); page code `tools/fxtab_page.js`; also the theme cards' block light styles (`tools/blockfx.js`, shared with the Themes tab); EFFECTS.md "The Effects tab"; test `node tests/fxtab.js`.
- **`tools/hellscenes.js list` -- the places behind the play in the living forge, another one in each part** (Evgeni 2026-12-22: "need more background deco variation", "even with more variety and prettier"): 25 scenes (forge, burnt city, castle, cages, cave, serpent, skulls, lava falls, oil field, viaduct with trains, cathedral, gate, dead forest, islands, wrecks, colossus, dragon, crystals, stairs, volcano, graves, arena, ropeway, storm, hands), each with its own moving thing and one of 6 skies that turns mid-part; at a section's portal the old place sinks and the new one rises; brief `"dress": {"style": "forge", "scenes": [...]}` picks them; DECOART.md "A place for each part"; test `node tests/forgedeco.js`.
- **`tools/actdeco.js list` -- acts for the living forge: a look, a structure skin and sky effects per phase of the song, and the bang** (Evgeni 2026-12-23: "a lot of different phases and vibes. And these are not felt at all"): `"dress": {"style": "forge", "acts": [...], "bang": {"t"}}`; DECOART.md "Acts"; test `node tests/actdeco.js`.
- **`tools/beatshift.js <spec> --brief <brief> [--dry]`** -- a built typebuild spec put exactly on the music: a flat column more or less at each join so the part's clicks sit on the half beats, then the mode and speed portals moved until both take the player on the mark; every move checked in the real physics (full Hellgate 2026-12-23: 25 of 27 changes within 45 ms, was up to 395; ~80 s; test `node tests/beatshift.js`).
- **`tools/layoutonly.js <spec.json>`** -- a built spec's play with its route and no drawing, in seconds to minutes (3:51 Hellgate: 4 s when its plan holds), so checks and handpolish run before the ~50 min make.
- **`tools/beatmarks.js <level> [--spec s] [--route r] [--all]`** -- mode / speed changes off the song's beats, big hits with nothing on them (Evgeni 2026-12-23; the full Hellgate had 42 of 48 off); rules.js "on the music"; typebuild brief `"exactMarks": true` puts the portals on the marks.
- **`tools/wavemotif.js show`** -- `GEN.motifwave`: a wave made of phrases on the half beats (open rooms, tubes, peaks, teeth, slides); `GEN.smoothswing` options `zoom`, `swingAmp`, `drift`, `airAdd`, no gravity gates = a wide, easier swing (Evgeni 2026-12-23).
- **`tools/forgedeco.js` -- the living forge, `"dress": "forge"` in a brief or spec** (Evgeni 2026-12-21: "i want solid movements on strcutures ... invent new deco , and more moving structures"): every structure drawn from scratch as a machine working to the song (belts, hammers, doors, engines, pillars, lava waves), a look per section, make.js's deco stage; `dress.finale` = a row of torches lighting on the last beats after the last hazard (on by default); DECOART.md "The living forge"; test `node tests/forgedeco.js`. `FX.surge` (tools/effects.js) = the lava wave on section changes, instead of the banned plain slabs (moments.js `PLAIN`).
- **Visual effects synced to the music** (EFFECTS.md: Evgeni "i want to gain the controls"; alpha / toggle / move / lock to
  player or camera / rotate / scale / colour, pulse labelled untested; trigger keys checked on rated 2.2 levels): `tools/effects.js`
  (each effect a function `(ctx, {t0, t1, ...})`; `node tools/effects.js` lists them), the fx level `tools/fxlevel.js` (an auto level with its gameplay invisible and one effect theme per song section, AUTO.md), the labelled gallery `tools/fxgallery.js`
  -> `levels/lab/fx_gallery.gdlvl` (auto, Electrodynamix; most of it shows only in GD). Test: `node tests/effects.js`.
- **Our own bricks, generated presses-first** (BRICKGEN.md; Evgeni 2026-11-26: RobTop's structures are decent, our hand-made library pieces are not, so the official bricks are the JUDGE): `tools/brickgen.js gen | list | show | build | lab` -- a rhythm of 2-6 presses -> the sim's path in the open band -> walls / platforms / ledges built around it, spikes kept only while the plan clears -> verified (plan clears, no press dies, player windows, no secret way: skip / stray tap / the solver's fewest presses) -> judged by tools/lego.js measure() against the official family numbers (knowledge/lego.json) and the tier stats -> knowledge/brickgen.json, registered as structures `g-<mode>-<tier>-<n>` (brickpick / compose / `structures.js check` see them). First batch RETIRED (Evgeni: "all to the garbage": one idea per mode, flat, no mechanics). **`tools/movestudy.js`**: patterns of movement per brick path (11 axes: legs per second, leg sizes and irregularity, dwell, rests, flips, mechanics ...) and a set's variety vs the official set (knowledge/move_study.json); the next generator must reach the official variety. **Round 2: `tools/brickgen2.js gen | list | show | nearest | lab`** -- a brick is a chain of moves placed by the sim (flip, drop, pad, blue pad, orb, blue orb; ball first), verified as above, gated on movement (inside the official p10-p90 on all but 2 axes) and picked as a set for distance -> knowledge/brickgen2.json, lab levels/gdlm_lab_brickgen2_<mode>.gdlvl; test `node tests/brickgen2.js`. **Round 3: `tools/clickfirst.js gen | pattern | lab`** -- clicks first (Evgeni 2026-11-27): a plan of clicks with kind + wanted window -> the sim's patch -> spikes where missed / early / late / stray presses land -> the section's gameplay extracted as a recipe (F flip, O / B orb, d drop, p pad, a / g auto flips) with a variance score inside and between sections, also on official sections; knowledge/clickfirst.json, lab levels/gdlm_lab_clickfirst_ball.gdlvl; test `node tests/clickfirst.js`.
- **Auto bricks: stretches with no click** (AUTO.md: the main levels' auto parts measured -- ~10% of a level, pad launches,
  blue-pad ping-pong, portal rides --, 50 own bricks built by sim placement with an entry / exit contract, the lab level):
  `tools/autostudy.js` (-> knowledge/auto_study.json, numbers only), `tools/autobricks.js list | build | show` (->
  knowledge/autobricks.json, local/structures/lego-auto-*.gdlvl for `lego.js mine library`, levels/lab/auto_lab.gdlvl).
  Test: `node tests/autobricks.js`. **Beat-first auto levels** (AUTO.md "Beat-first", round 8: rapid runs, own speed bursts, no secret way via stray presses + saws, outro + signature; best of N seeds by `playScore` unless `--seed`): `tools/autobeat.js --song <Official> [--seed N | --best N]`
  (a trigger on each chosen beat where the player is, gaps filled, motifs AAAA / BBBB / a mix; `--rate R` = R triggers a second, more in loud bars; lab levels/lab/auto_beat*.gdlvl); **`tools/autodeco.js`** (a short autobeat level with its structures dressed by section and held by chains / ropes, AUTO.md "GDLM 75 held together"); **`tools/autocheck.js <level>`** (a finished auto level re-checked on today's physics: clears with no press, stray-press leaks; AUTO.md); **`tools/autoclose.js <level> [--viewer] [--route r.json]`** (an auto clone of a solved level: every press of its saved route -> a hidden pad / gravity portal; `--viewer` -> levels/gdlm_auto_*.gdlvl, the lab levels that press for him; AUTO.md "Auto clone"; `node tests/autoclose.js`);
  test `node tests/autobeat.js`. **Sections by character** (`tools/sections.js <song>`: drop / break / build / entry / groove from the measured song; autobeat's batches follow it) and **the short beat ending** (`tools/beatend.js`: pad bounces hit and landed on the beats, then the sign; AUTO.md).
- **Lego: structure research -- ARCHIVED 2026-11-29, reference and measures only** (LEGO.md: every level cut into 1-3 s pieces -- official, ours, the user's sketches --,
  classified by family (fly: ship/wave/swing paths and corridors; jump; flip) with parameters, the official mix vs ours,
  the variety rule; one path built as ship / wave / swing with wrappers and click- or portal-turns): `tools/lego.js`
  (`mine`, `families`, `variety <level>`, `page [--public]`, `votes`: Evgeni's ðŸ‘/ðŸ‘Ž/comments from the PC /lego/ page and the phone page, a weight not a ban), `tools/lego_match.js` (the reverse lego: which bricks a level is built from, their clicks as press hints; `hintsFor` -> presslib `solveWithLib({hints})`), `tools/lego_solve.js` (does it speed the solver: plain vs hints vs full, LEGO.md "Lego hints in the solver"), `tools/lego_join.js` (joins checked in physics), every route `difficulty_solve.js` saves is cut into bricks by itself (`lego.mineLevel`, ~0.4 s a level; community levels too, local only), `tools/lego_pick.js` (a section list + song -> bricks on the beats, joins checked, whole chain solved; Evgeni's noted bricks left out; LEGO.md "The picker"), `tools/brickpick.js` (our own verified structures on the song's hits; `pickSection` = a beam search over the whole section -- presses on hits, pieces close in CPS, 2-4 block joins, no brick twice, filled to its end; GDLM 44 v6's picker), **`tools/seedsolve.js`** (solve a level from its pieces' known presses, searching only where they die; spec key `seedPresses`, make.js/check.js use it before a full solve), `tools/onbeat.js` (which presses' windows hold a hit; `--write` = the level's planned.json, so the human route presses on the hits), `tools/lego_seams.js` (how levels combine pieces: portals, rhythm, breathers, variety, height; official vs ours, LEGO.md "Combining"), the `fly-path` pattern, `lego-*` structures.
- **How a difficulty score is built** (DIFFICULTY.md "Balance"): `tools/balance.js <level | official:N> ... --html out.html` -- every press's cost (slips + timing + after-portal), the costliest presses, cost per mode stretch, the main levels' ladder; page template `viewer/balance.html`. `tools/difficulty_fit_v2.js`: fits the v2 weights (timing spread, flight room, gravity, duals) on the mains vs the user's ranking, stars and attempts (`knowledge/balance_mains_v2.json`, `knowledge/difficulty_rank_user.json`).
- **Quality vs the official levels** (QUALITY.md: one scorecard, official 1-10 next to every GDLM level --
  gameplay, flow, look, fairness, soft rules -- with a verdict per metric and the biggest gaps; owner: the
  difficulty session): `node tools/quality.js` (a new level gets a row by itself; `--cached` prints only).
- **Level style and the idea -> level loop** (STYLE.md: findings, style vocabulary, the loop, every
  playtest lesson, what is open): `tools/style.js` (measure style: deco share, triggers, sections,
  rests, motifs, recurring chunks) + `tools/corpus.js` (official levels and the user's save, in
  memory), `tools/patterns.js` (named gameplay chunks incl. ship tunnel / wave zigzag with their
  portals), `tools/decorate.js` (block skins, ground deco, colour / alpha / zoom triggers, jump
  indicators), `tools/compose.js` (brief with sections -> spec -> build -> score -> repair rounds; sections in beats that follow the song, each with its mode -- cube, ship, wave, ball, upside-down -- and its look, STYLE.md 2b; `--dry`, `--section n`;
  briefs in `briefs/`, a log per level), `tools/score.js` (every gate a level must pass before the
  user sees it), `tools/sightread.js` (prejumps), `tools/inputs.js` (a solution's inputs with
  modes), `lib/natural.js` (a natural replay plan: taps, no empty jumps). Test:
  `node tests/style_gates.js`.
- **Craft: how RobTop builds and dresses a level** (CRAFT.md: Jumper and xStep studied object by object;
  many small pieces over a hazard floor, deco attached to structures, black-and-white playfield on one
  hue; the numbers vs ours; owners since 2026-11-24: the gd-art and gd-style sessions, handoff in CRAFT.md): `tools/craft.js` (`roles`, `map` -- a text picture
  with the deco --, `check` -- the craft targets).
- **Scene levels, decorated by hand** (SHOWCASE.md: GDLM 50 eclipse, what made it look good, numbers,
  what is unchecked in the game): `tools/scenekit.js` (recipes: own colour channels, palettes per section,
  skylines, the eclipse set piece, stars, designed blocks, motes, light rays, a top frame, lock-to-player
  parallax, beat pulses, text), a level's scene script `tools/scenes/<name>.js` (spec key `"scene"`).
  `node tools/make.js <spec> --look` rebuilds a decoration-only change in a second (keeps the solve when
  the gameplay is the same; the jump arrows are placed again from the saved route). Owner: the showcase session.
- **Taste, learned one level at a time** (TASTE.md: the taste loop's rounds -- one new approach per level,
  compared with rated levels in GD art -- and every rule of taste with the note it came from; read it
  before making or judging a level). Round 1: GDLM 51 adrift (`tools/scenes/adrift.js`: depth as the
  story, looping motion -- scenekit `bob`, `sway`, jellyfish, fish, kelp, water surface, rocks).
  **The user's notes as soft rules, swept over every level**: `node tools/softrules.js [level ...]`
  (jump arrows a block in front of hazards, corridor mouths flush, flash rate; score.js gate `arrows`).
  Owner: the showcase session.
- **The section planner: a song -> a journey of little places** (SCENES.md: the rules, theme packs,
  what a rated illustrated level does): `node tools/scenes.js <song> [--theme ...] [--brief ...]` -- per
  section its role (intro/groove/build/drop/ride/breather/outro), place, palette, mode, transition,
  camera, props; `--brief` writes a compose brief. Owner: the showcase session; props from the gd-art
  session's `tools/props.js`.
- **Editing, reviewing and fixing levels -- the everyday loop as tools** (EDITING.md: words and ops, spots, what
  each prints, the families, auto fixes, what is open): `tools/edit.js <level> --at <b45 | t=12.3 | x= | #lv= link>
  "<change>"` (one change on a COPY, re-solved, checks before/after, before/after picture), `tools/markedit.js`
  (a viewer mark or a screenshot note -> its soft-rule family -> the edit -> the family swept over every level),
  `tools/review.js <level>` (every check -> one ranked issue list + a phone page), `tools/fix.js <level>` (review ->
  the safe fixes on a copy -> review again), `tools/retarget.js <level> --to easier|harder|<tier>|<stars>` (the
  hardest spots first, small edits scored by the difficulty model), `tools/families.js` (every soft-rule family: note words, effect,
  effort, fix, auto-fix). Test: `node tests/editing.js`.
- **The measurements store: every number we measure about a level, with the version it was measured on**
  (the user, 2026-11-24: "for every level we go through, save some data somewhere about measurements. With the
  version as it may change"): `knowledge/measurements.jsonl` (committed, merge=union; numbers only, never level
  data), `tools/measures.js` (`node tools/measures.js [level]`: newest value per measure with STALE marks;
  `stale`: why and the command to redo it; `history <level>`). Each line has the level's version (hash of its
  level string) and a commit per code group it depends on (physics, route, difficulty, taste); STALE = a file of
  that group changed since, or the level did. `difficulty_solve.js`, `difficulty.js` and `taste.js score` record
  by themselves; a new measuring tool calls `require("./measures.js").record({...})`. Test: `node tests/measures.js`.
- **`tools/heavy.js` -- the one-heavy-job lock** every heavy tool takes on start (see "One heavy job at
  a time"); it logs every finished job's real time to local/timings.jsonl (`tools/jobtime.js`: measured estimates with
  their basis, estimate vs actual). Tests: `node tests/heavy.js`, `node tests/jobtime.js`.
- **`tools/loop.js` -- the whole make/iterate loop in one command** (owner check, ETA, make/compose, score,
  shoot, levelmap, wip; logs under `local/loop/`), `--times` prints the measured time table, `--time <step>
  <cmd>` times any other job into it. Test: `node tests/loop.js`.
- **The GD Work Board** (board/README.md: Evgeni's control page, local only -- http://localhost:8765/board/, data in local/board/, never an artifact again -- workstreams, main levels, physics vs the game, the task queue he picks; data schema): `tools/board_mains.js` (the main-levels table for it); `tools/board_local.js` (the same board as a local page, http://localhost:8770/ or serve.js /board/, data in local/board/).
- **The new work board** (board2/README.md, 2026-11-28: private artifact `link:board2` -- main-level routes, section types and their generation stats, joins, our levels with judge parts, work in progress in db `work`, his ðŸ“ marks in db `marks`): `board2/page.html`, `tools/board2_data.js`. Sessions write what they start / finish to `work`.
- **The Claude workboard** (workboard/README.md: a private claude.ai artifact, link in local/workboard/url.txt -- features, structure stats, the GD video catalog, collapsed topics, a saved comment on every row; separate from the local GD Work Board): `workboard/board.html`, `tools/workboard_data.js` (-> local/workboard/data.json, then republish). Read the user's comments with ArtifactData `list` on collection `comments`.
- **`tools/maincards.js` -- the main-level cards rebuilt in one go on the PC** (tight --fix with the 8 tightest jumps re-searched and ship / wave jitter merged, routes export, mainmoments, mainhard, mainshots framed on the sim's path with a framing check, showcase_mains), before / after per level -> knowledge/mains/cards_history.jsonl; **`tools/cardcheck.js`** checks the committed cards (WIDE, BUSYFLY, NOPIC, FRAME; test `node tests/cardcheck.js`); DIFFICULTY.md "The cards' numbers" (Evgeni 2026-12-02).
- **`tools/mainhard.js <levels.local.js>`** -- each main's v2 difficulty and its two hardest 5 s sections on today's human route -> knowledge/mains/hard.json (showcase cards, release page); **`tools/solvestruggle.js`** -- the solver's CPU per level second vs his ranking, stars and v2 (0.67 vs v2's 0.94: shown, not scored; DIFFICULTY.md "Solver struggle vs difficulty"); **`tools/restamp.js [--write]`** -- measurement rows stamped with an empty commit (pinned jobs before 2026-11-29) get the commit of that time as a new row.
- **`tools/ladderstarts.js [check | commands | run --go]`** -- the ladder starts lab (LABS.md): stations (Gem #4's spawn on a deco first) played hands-off 4 s in GD by the probe mod; `check` = the sim's prediction with the deciding switch on and off; `run --go` only on Evgeni's go.
- **`tools/dropswitch.js <community id> [...]`** -- why a ladder level got worse: its newest saved route with each physics switch added since 12-12 turned off, one at a time (a switch off that goes further = that rule blocks it; Gem #4: `GDLM_SPAWNANY`); difficulty_solve keeps every clear as `local/difficulty/c<id>.clear.json` and replays it before searching (DIFFICULTY.md "Run 11").
- **`tools/greedyroute.js <n> --from-tick T [--seed tick:hold]`** -- push a main level's saved route on one best press at a time from tick T (a seeded press takes a branch the sweep lost, e.g. Dominator's blue orb); `--write` then `difficulty_solve --resume --from X` (DIFFICULTY.md "Main levels kept current").
- **`tools/mains_solvetime.sh [max_secs]`** -- a full solve (`--sweep`) of every main in two lanes, each recorded in knowledge/measurements.jsonl; the showcase cards show the newest as "solved in" (Evgeni 2026-11-29: "we will update it as it improves"). Progress in local/solvetime.log. `difficulty_solve.js` reads the level from local/official_NN.json when GD is not installed (cloud).
- **`tools/mains.js` -- RobTop's 22 main levels kept solved** (`status`: which route fails and the cheapest fix; `run`: replans then resumes at heavy priority `urgent`; serve.js starts it after a pull that changes physics or route code; DIFFICULTY.md "Main levels kept current").
- **`tools/flystyle.js` -- how a route flies its ship / wave stretches** (presses a second, legs, near-wall ticks, wave inputs vs the corridor's turns: OFF PATTERN; `--replan` = today's plan beside the saved one). The wave planner in lib/natural.js flies one input per corridor leg (the user: "few holds and releases"); PHYSICS.md "The wave like a person".
- **`tools/presslib.js` -- the press library: where good players press, learned from clears** (gdsolver's real-game plans,
  our routes, the user's attempts): a picture of what is ahead -> the share who pressed there; the solver plays a level by it
  and searches only where that dies; `test` = learn from every other level, predict this one; `hints` = the creator's start
  positions and jump marks against a route. PHYSICS.md "The press library". Test: `node tests/presslib.js`.
- `tools/solutions.js` -- solve each level ONCE on the PC (`--all` for every repo level missing one);
  the viewer and the phone replay the saved solution (natural replay, stamped with the physics
  commit; stale ones are re-solved). make.js and wip.js save one whenever they solve.
- **Incremental solving** (PHYSICS.md "Incremental solving"; owner: the incremental-solving session):
  `lib/incsolve.js` -- an edit re-solves only from a calm point before it until the run is back in the old
  route's exact state (`fromBase`), a physics change re-solves only from the first broken stretch (`refresh`),
  a section cache makes cut and joined levels solve only their seams (`solveWithCache`), old timing windows are
  kept where nothing changed. Saved routes carry `checkpoints`; `tools/inc_store.js` keeps the old levels and
  sections in `local/`. make.js uses it on an existing level (`--full`: the old way). Study:
  `node tools/incsolve.js study|cutjoin|profile <level>`; test: `node tests/incsolve.js [--quick]`.
  **Copy a sim state with `{ ...s }`, never `Object.assign({}, s)`** (V8 makes the latter a slow dictionary object:
  every solver ran 2-5x slower); `node tests/fast_states.js` checks.
- `viewer/index.html` -- the replay viewer; `viewer/levels.js` is generated, do not edit.
  **ðŸŽ¬ motion** (key T): what the triggers move, outlined on the level with start / end ghosts, paths and turn arcs, plus a trigger lane under
  the timeline; hover a bar or an object for its group (VIEWER.md "Motion: what the triggers move"; lib/vfx.js `motionAt`, `describe`; `node tests/motion.js`).
- `lib/camera.js` -- the viewer's vertical camera (cube follow, flying bands), measured on the user's recordings;
  `tools/camfit.js <attempt> <track.csv> --fit-shift` checks it against a recording frame by frame (VISUALS.md "Camera").
- `lib/look.js` -- how a level LOOKS (viewer's "game look", on by default): header colours, colour
  899 / alpha 1007 / zoom 1913 triggers over time, block skins 1-7 outlined by their own edges,
  spikes, ground, bg, hills; the player per mode with glow, trail and particles (smoothed between
  steps, PHONE.md). Drawn to match frames of the user's play, no game art. Toggle off for
  the schematic view; "hitboxes" still overlays.
- **GD's own art in the viewer** (VISUALS.md: what is known, how it was checked against recordings,
  what is open, the rule that RobTop's art never leaves the PC): `lib/art.js` draws objects, background,
  ground and icons with the sprite sheets of the user's install, served by `tools/serve.js` at `/gdres/`
  ("GD art" button). Tables: `lib/objects_art.js` (`tools/import_art.js`, OpenGD) and
  `lib/objects_frames.js` (`tools/import_frames.js`, GD 2.2's own id -> frame table from the exe).
  Test: `node tests/art_tables.js`. **See your level as the game draws it:** `node tools/shoot.js
  <level.gdlvl | save:<name> | official:N> [--at 2,5 | --x <block> | --pct <%> | --death] [--rec <video> --t0 <s>]` -> PNGs in `local/shots/`.
  **The whole level as one picture with its path:** `node tools/levelmap.js <level> [--brief briefs/NN.json]`
  -> `local/maps/<name>.jpg` (viewer: "level map").
  **Every level ends with the signature** (a human with a wand, "MADE BY EVGIZ0R" / "GDWorkbench", description "Made by evgiz0r"; no Claude / AI since 2026-12-04; quiet, the last 5 s):
  `tools/signature.js` (signature() objects, describe() for the description).
- **Deco catalogue** (knowledge/objects/README.md): `tools/catalogue.js index | sheets | usage` --
  every id with its picture on contact sheets (`local/catalogue/`, or browse `viewer/catalogue.html`),
  the searchable `knowledge/objects/catalogue.tsv`, and which deco families rated levels use together.
- Iterating on a level's look or play: the viewer's **âœŽ mark** (key M) saves the user's notes at a
  spot to `marks/marks.jsonl` (via `tools/serve.js`); read them with `node tools/marks.js`, close
  them with `node tools/marks.js done <id> "what changed"`. **compare** puts a frame of one of the
  user's recordings (Videos/Captures, read by ffmpeg, never copied) beside the replay;
  "save comparison" writes both as one PNG to `local/shots/`.
- **Polishing existing levels** (POLISH.md: what polish means to the user -- prettier, more synced,
  visual fixes, more gameplay, extended, fair as the floor -- the passes, results, tests, what is open;
  owner: the polish session, wip `local/wip/polish/`): `tools/polish.js <level.gdlvl>` (fair windows and
  no input forced after a mode change, loose sync, chevrons on needed jumps, the modern look with
  parallax and beat pulses); output in `local/polish/` only. Before/after in GD art: `viewer/polish.html`
  (via tools/serve.js) and shoot.js renders. Helpers: `tools/textmap.js` (a level as text with the
  path), `tools/orbchain_try.js` (forgiving orb chains). Test: `node tests/polish.js`.
- **Our levels against real ones, section by section** (TASTE_DATA.md "Sections vs real levels"): `tools/compare_sections.js`
  (cuts each level at its song's section changes, types them intro / build / drop / calm / groove / flight / ending,
  measures sync, density, variety, look, feel per section, pairs ours with a real section of the same type -- same song
  first -- renders each pair with compare_frames, ranks "where we're off"; sheets via `tools/compare_sheets.py`; output
  local/compare_sections/). **The energy curve, one definition**: `tools/energy.js` (obstacle starts per bar, as a
  percentile in the level; `vsSong` against the song's loudness, `vsSheet` against a vibe sheet's beat energies; test
  `node tests/energy.js`).
- **Deco as a picture** (DECOART.md: paint a section's backdrop as one picture first -- focal light, values, layers -- then build it from GD's flat shapes; A fit the painting with shapes, B the same scene as clean vector, C fit any picture): `lib/paintfit.js` (the fitter, toGD with base channels + HSV), `tools/paintscene.js` (the painter, scenes), `tools/decoart.js <level> --from --to` (one stretch three ways, for the viewer), `tools/blockart.js` (play blocks as a painted material: lit tops, depth, facets, glowing veins), `tools/blockdesigns.js` (22 single-block designs incl. small drawings, gallery level: DECOART.md "Block designs"), **`tools/layoutsections.js` -- the theme layout's sections** (entrance, staircase, cube corridors, hanging, fly, wave, flappy, ball; edited on the Themes tab board, DECOART.md "The theme layout board"), **`tools/designthemes.js` -- design themes** (**`tools/themeprops.js`**: GD's own deco -- fire, skulls, smoke, lava, chains -- tinted, lit and grouped per theme, DECOART.md "Theme props"; **`tools/themedemo.js <theme>`**: one theme with each of its backgrounds, a short lab level) (palette + structure design + 3D + spike / saw designs + holders + indicator + skies + backdrop options, `tools/backdrops.js`; presets changed or extended on the fly per section; gallery `node tools/designthemes.js spec`; DECOART.md "Design themes"), **`tools/structdeco.js` -- the structure deco pass make.js runs in the deco stage** (spec `"structures"`, on by default in compose / planbuild: structure designs per section, 3D, the inside of big structures, holders; DECOART.md "The structure deco pass"; test `node tests/structdeco.js`), `tools/connect.js` (island structures held by ropes / chains / rods, rope bridges, kept off the route; `tools/islands.js` measures islands; DECOART.md "Connected structures"; test `node tests/connect.js`), `tools/indstyles.js` (jump indicator styles apart from block designs: caret, drop, spark, ... spec `"indicators": {"style"}`; DECOART.md "Indicator styles"; test `node tests/indstyles.js`), `tools/structdesign.js` (a design on a whole structure (slopes too): layers follow the shape, notch at inner corners, 3D effects, `extend()` a structure to any size, the connector sheet; DECOART.md "Structure designs"; test `node tests/structdesign.js`), `tools/designs.js` (the block / spike / saw designs as cards in the lego catalogue's Designs tab with Evgeni's votes, `votes` -> knowledge/design_votes.json, `weight()` for generators), `tools/icypart.js` (a short icy part from one repeated structure, little gameplay: DECOART.md round 6), `tools/decofx.js` (what is not a flat shape: 1293 glow, a front layer, set pieces, motes, fades, zoom, a palette turn; DECOART.md round 5). Tests: `node tests/paintfit.js`, `node tests/decofx.js`.
- **`tools/bgconcepts.js`** -- concept pictures of fiery backgrounds behind the fire blocks, to pick before building (DECOART.md "Fire backgrounds, concepts first").
- **Deco options and composition** (ART.md "Deco options and composition"): `tools/decogallery.js` (one element at a time -- blocks, spikes, backgrounds -- in ice and fire, `--shots` gallery page), `tools/decodemo.js` (one stretch dressed rung by rung, ice / fire, `--shots` sheet), `tools/decocomp.js` (how deco is arranged vs the officials), `tools/lane.js` (the play lane, clutter, edge art, framing; spec `"lane": true`).
- **knowledge/levels/play_flow.md -- how newer levels play against ours** (Evgeni 2026-12-23: "features or concepts that you can generalize from levels"; variety and speed of changes, not their difficulty): **`tools/playflow.js [level | c<id> | --new | --mains | --dir D --src NAME] [--write]`** measures changes inside sections and at joins, moves per mode, dashes, pacing, zoom (-> play_flow.json, numbers only); **`tools/flowcheck.js <level>`** = our level against them (SAME, JOINS, FLAT, SWEEPS, RELEASE, EVEN, TAIL, ZOOM), rules.js "play flow"; test `node tests/playflow.js`.
- **`tools/modeshare.js` -- share of play time per game mode, upside down and mirrored** (route ticks, layout portals past a stale route; main means in knowledge/levels/variety.md "Mode share").
- **`tools/repeat.js` -- gameplay repetition** (repeated play windows, the most used mini-structure, back-to-back loops, same-height corridors -> R 0..1; `--top N` pictures; `--ref` the officials' reference -> knowledge/repeat_ref.json); taste.js applies it as the user's rule on top of the model (TASTE_DATA.md "Repetition").
- **Taste learned from real levels** (TASTE_DATA.md: the corpus of ~330 rated / unrated / official levels with
  likes and downloads, the static measures, which ones separate featured levels from the rest within a tier
  band, the verdict on each of the user's soft rules, what is open; owner: the taste session):
  `tools/taste.js` (`corpus`, `fetch`, `measure`, `learn`, `score <level>`), aggregates in
  `knowledge/taste_model.json`, score.js gate "taste". Test: `node tests/taste.js`.
- **Art: pictures and props as GD objects** (ART.md: how a picture becomes merged deco squares, the prop
  library with counts and sizes, the colour question still open in the game, what is open; owner: the art
  session): `lib/pixelart.js` (canvas + converter), `tools/pixelart.js <image.png>` (picture -> objects,
  `--max-objects`), `lib/props.js` (`put` / `place` / `list` by name: tree, pumpkin, house, robot, ...;
  spec key `"props"` in make.js), `tools/props.js sheet | level`. Test: `node tests/pixelart.js`.
- **Art -> GD objects, and moving it** (ART.md "Creatures and animation"): `tools/svg2gd.js` (any SVG -> exact GD shapes: triangles as pairs of right triangles 693, disks, gradient bands; `<g id>` parts for triggers; test `node tests/svg2gd.js`), `tools/artlab.js raster | convert | demon | level`; reusable creatures: `demonObjects(o)` (hand, 66 objects, parts head/horn/jaw/eyes/glow) and `await dragonObjects(o)` (SVG, 173 body + 31 wing, wing + hinge groups for a flap) (original art in `art/src/`, method comparison, hand-built demon, the animated lab `levels/lab/gdlm_art_lab.gdlvl`), `lib/paintfit.js` `target.mask` (a PNG sprite fitted with shapes kept inside it).
- **The user's drawings -> levels** (SKETCH.md: reading a drawing into a spec, then making it fair;
  the GDLM 46 lessons).
- **The whiteboard: draw a level freehand** (DRAW.md: no grid, pens for ground / blocks / hazards / deco / "I jump here" /
  notes, areas, stamps for orbs, pads, portals and props, deco shown or hidden, the song's beats and drop on the board, âœ“ check
  and play; the cell-builder design): `viewer/draw.html`, **inside the viewer as âœ draw** (key D: the board a see-through layer
  over the viewer's canvas, the viewer draws the level and replays / plays it; DRAW.md "In the viewer", `tests/viewer_draw.js`;
  on the phone in the phone viewer, built by tools/web.js; the standalone page `tools/draw_web.js` is local only since 2026-11-25, its Artifact retired), `lib/sketch.js`, `tools/sketch.js` (a saved sketch from local/sketches/ -> .gdlvl + report).
  **The layout fitter** (sketch -> a layout that plays with the user's own jump marks; the board's ðŸ§© layout, redone after each
  edit; DRAW.md "The layout fitter"): `lib/sketchfit.js`, `tools/sketch.js <id> --fit`, `tools/sketchshot.js <sketch> [--fit]`
  (a picture of a sketch / its fitted level). Tests: `node tests/sketch.js`, `node tests/sketchfit.js`, `node tests/draw_page.js`.
  **The âœ¨ one pen** (DRAW.md "One pen: path or shape"): `lib/intent.js` reads a stroke as a path (bricks + corridors with
  their presses) or a shape (nearest brick, else as drawn); `tools/brickset.js` builds `viewer/bricks.js` (our verified lego
  pieces with routes; rerun after `lego.js mine`); test `node tests/intent.js`.
- **Levels onto the phone** (PUBLISH.md: unlisted upload from the PC game with computer use, where
  the buttons are, GD must be windowed, the user's yes before each upload; ONE phone slot,
  ID 152848491, filled with `install.js <lvl> --slot phone`; and the test slot "Claude Lab", `--slot lab --desc "..."`, not uploaded yet; both in `local/phone_ids.json`). **Install queue** `tools/install_queue.js` (add / watch: installs the moment GD closes, reads the save back; PUBLISH.md). `tools/install.js` keeps a shared level's online ID on re-install, so
  Share again updates the same upload (`tests/install_keeps_id.js`).
- **`tools/share.js "<Name GDWB>"` -- Share a release level from the running game** (probe mod v0.11.0 share inbox; PUBLISH.md "Share from the command line").
- **`tools/uploadlog.js` -- what GD sent on Share and what the server said** (probe mod v0.10.0 upload logger; PUBLISH.md "Upload Failed on the release levels"; test `node tests/uploadlog.js`).
- **Geode mods** (GEODE.md: which index mods help -- GDShare import, Eclipse / GDH bots, Pathfinder -- which must NOT be installed because they change gameplay, and our own probe mod `mods/gdlm-probe/` that logs the player's state every tick, read by `tools/probe.js`, built by `tools/geode_build.cmd` + packed by `tools/geode_pack.js` (no Geode CLI: Smart App Control blocks it); playback of routes next; the install inbox, v0.6.0: `tools/hotinstall.js` + install.js with GD running, test `node tests/install_hot.js`, GEODE.md "Install into a running GD").
- **Practice -> full run** (GEODE.md "Practice -> full run"): `tools/stitch.js` joins the user's real-game practice attempts
  (probe mod v0.4.0 logs checkpoints) into one start-to-end input route, checks it in our sim, `--save` -> viewer ghost and
  `video.js --run`; `probe.js play ... --events <stitched>` plays it unbroken in the game. Test: `node tests/stitch.js`.
- `levels/archive/` -- every GDLM level but 44, archived 2026-11-25 (Evgeni: "start over, keep only 44"); out of the viewer's list, nothing deleted (its README).
- **`tools/judge.js` -- the judge: Evgeni-style notes pinned to spots** (few clicks in a section, gaps, a corridor too long or
  shaped like an earlier one, no variety, an orb with no reason, too easy), from a level's saved route; `--vs <marks.json>` compares
  them with his marks (tests/judge.js: 11 of his 13 v4 Hellgate marks, `knowledge/judge/`). Run it on every build before he sees it.
- **`tools/joints.js <level> [--3d]` -- the joint sheet**: zoomed 8 x 5 block crops of every holder, seam, inner corner and decogeom spot, for the visual judge (Evgeni 2026-11-28: "connection/holding points ... more zoomed detailed bugs"); `visualjudge.js put --focus joints`, report.js "Joints"; knowledge/visual_judge.md "The joint sheet"; test `node tests/joints.js`.
- **`tools/visualjudge.js shots | review | put | show <level>` -- the visual judge** (knowledge/visual_judge.md; Evgeni 2026-11-28): a frame at each portal / section change with the route drawn on (`shoot.js --trail`), 2x2 sheets (`tools/contactsheet.py`), a Haiku review stored per level version in knowledge/visual_judge/; report.js shows its notes as warnings, never a gate. `shots <level> --sections` = the deco sheet, 2 frames per song section after the deco pass (typebuild --run makes it; review shown as "Deco look"). Test `node tests/visualjudge.js`. Trial: ~$0.001 a review, finds odd portals, flat structures, clutter; misses path bugs and indicators.
- **`tools/report.js <level>` -- the judge report** (was slow on long levels -- 2.5 h on the 232 s full Hellgate, 2026-11-28 -- because fairness re-planned the human route; since 2026-11-29 a saved human route is judged as it is: GDLM 78 12.7 -> 1.7 min, PERF.md) (Evgeni, 2026-11-26: "not too big, with scores"): one short card --
  Layout 0-10 (balance of sections and pieces, modes -- cube share and upside down --, transitions, rests, flow, variety, pacing, clarity, ending; made stricter 2026-11-26 after Evgeni: "the judge seems to be too nice"), difficulty, unfair spots, taste, deco (later), the top 5
  notes; `--geo <map>.geo.json` (levelmap.js writes it beside each map) pins the notes on the level map. Run it on every build.
- **Hazards: spikes, saws and pits against the player's path** (HAZARDS.md: the study of 21 mains + 127 community levels -- roles threat / guard / fill, jumps over something, lane frames, dressing -- the rules, the generator, what is open): `lib/hazards.js` (`hazardStats`, `hazardsAlongPath(path, objects, opts)`: hazards that follow a planned path and block leaks), `tools/hazards.js level | study [--write]` (-> knowledge/hazards_ref.json; score.js gate "hazards", WARN), `tools/hazards_try.js <level> [--map a b]` (strip a level's hazards and place new ones). Test: `node tests/hazards.js`.
- **Spike and saw designs: one hazard dressed** (HAZARDS.md "Dressing one hazard"; Evgeni: "a spike inside a smaller spike ... glow, layers"): `tools/spikestudy.js` (what rated levels put inside one spike or saw -> knowledge/spike_designs.json), `tools/spikedesign.js list | gallery | check <level>` (34 designs as functions of the hazard -- since 2026-12-03 Evgeni's sketches too: thorns / flame / spires (inner lines + thin side spikes), saws donut / slash / swirl, static or spinning (`spin()`: a rotate trigger per saw about its hub), and new spike SHAPES snake / vase / totem (`hideBodies()`: the triangle faded out by an alpha trigger, its hitbox untouched, the silhouette drawn in its place) -- turning with it, hitbox untouched, readability rules; block-design palettes; prism = a 3D pyramid spike (base corners swept back by the block depth, faces lit from the top left, every edge a lit bar) and disc = a 3D saw, which structdeco.js puts on every depth section; flank = dim round pebbles beside each spike (never spike-shaped: Evgeni 2026-12-03 "fake spike lines which are confusing"), grain = banded lit body, both on every structdeco spike by default; parts with `dim: true` draw at half value, so non-hazards stay weaker than the hazard; structdeco mixes 3 designs per section (`mix()` / `pickFor()`, one per 3-block cell, `"mix": false` = off) and gives every hazard a glow (`hazardGlow: false` = off); gallery `levels/gdlm_spike_designs.gdlvl`). Test: `node tests/spikedesign.js`. **`tools/edgeglow.js <level>`** -- edge halos on bottom edges standing on the ground, a lit line cut across the structures (rules.js "edge glow"; Evgeni 2026-12-03). **`tools/hazard3d.js <level>`** -- flat hazards next to 3D structures (Evgeni 2026-12-03: "if 3d structures ... spike and hazards also bit of 3d"); rules.js "hazard 3d". **`tools/hazcontrast.js <level>`** -- hazards vs the background (Evgeni 2026-12-11: "hard to tell from background to the actual hazards"): BLEND a hazard in its block's colour, LOOKALIKE big background deco in the hazards' body colour, HOT white-hot glow away from hazards; rules.js "hazard contrast"; the default look that avoids them: structdeco.js `contrastOf` (spec.contrast: black hazards, a screen-wide board in sweeping bands, the light every half beat; `false` = off), DECOART.md "Hazards apart from the background". **`tools/hazdecoy.js <level>`** -- DECOY = bright pointed deco within 2 blocks of a hazard but outside it, WEAK = a dressed spike with no bright part (Evgeni 2026-12-03: non-hazards weaker than the hazards, spikes as strong as the structures); rules.js "hazard decoy"; test `node tests/hazdecoy.js`.
- **`tools/density.js <level>` -- is a level sparse inside** (Evgeni 2026-11-26: "i want levels not to be so sparse"): its route cut into bricks against the tier's rated bricks (knowledge/brick_tiers.json), the calmest 4 s windows, the longest stretch with no press; score.js gate "density" (WARN). Test: `node tests/density.js`.
- **`tools/genheight.js [key ...] [--cols 80] [--scale 2]`** -- every generated section type's height spread at its default rows vs rows x scale (rows visited, playable share, evenness, solves), ~24 min for all types at 2 seeds.
- **`tools/wavearm.js <level> [--out f]`** -- D tiles (1755) on the floors, roofs and slopes after every wave portal of a FINISHED level (typebuild's waveArm on its objects), for levels built before typebuild armed wave entries; check after with tools/transitions.js (full Hellgate: 6 wave FAILs -> 1, a saw in the fall).
- **`tools/genscore.js [calibrate | gen <type> | <level>]` -- what a good generation is, one score** (Evgeni 2026-11-30): balanced flip moves, heights, flat, ground, interest, low cps, dead time, calibrated on the mains (knowledge/genscore_ref.json); every best-of-N adds it (typebuild, towergen, autobeat); test `node tests/genscore.js`. **`tools/falltime.js <level>`** -- how long a missed cube / robot press takes to kill (falls into the sky upside down; sectiongen `udCeiling` blocks them); rules.js "fall time", "transition length". **`tools/blockers.js <level> | gen <type ...>`** -- blockers against spam and hold (Evgeni 2026-11-30): per press gap, does a spammed tap or a held press die there; sectiongen `opts.blockers` places them, typebuild by tier (`BLOCK_SHARE`), genscore and difficulty (`BLOCK_PEN`) count them; rules.js "blockers"; test `node tests/blockers.js`. **`tools/releasewin.js <level> | gen <type ...>`** -- release windows: how long each press may stay down before it jumps / flips again (Evgeni 2026-11-30: a blue orb near a surface "really really hard"); sectiongen `quickFlip` + `releaseWin`, typebuild QUICK_FLIP by tier, genscore and difficulty (`RELEASE`) count them; rules.js "release window"; test `node tests/releasewin.js`.
- **`tools/portalreact.js <level> | gen <type ...> | mains <levels.local.js>`** -- reaction after a portal (Evgeni 2026-11-30: the stair path "harder than other a lot because of quick reaction after portal swaps"): per press, the ms from the last portal switch to its window's end; difficulty v2's REACT term prices those under REACT_MS; `mains` (PC) fits it against his ranking -> knowledge/mains/react.json; test `node tests/portalreact.js`. **`tools/balltime.js [tiers] [--knob] [--tight t]`** -- how timed a generated ball is (Evgeni 2026-11-30: "the ball is too free"): its windows per tier against WINDOW_MS; sectiongen rollers `tight` (end spikes, spikes before landings, hard+); test `node tests/balltime.js`.
- **`tools/portalskip.js <level> | all | gen <type ...>` -- sections a player can enter without playing them** (Evgeni 2026-11-30 on HouseAdventure's ball: "if i reverse bit early maybe gameplay jumps out"): the inputs round each portal moved / dropped / an extra tap, then the route, nothing or a hold; OFFPATH = 0.75 s+ alive 2.5 blocks off the route, SKIP = the section's end with no input; **`tools/portalframe.js <level> | all`** -- each section's way in framed in the view ("the screen should center around the entrance portal"): EDGE / CUT / OFFCENTRE; both in rules.js; test `node tests/portalskip.js`.
- **`tools/sawblock.js <level>`** -- saws whose drawn disc reaches into a block (rules.js "saw in block"; designthemes.js `sawsClear` lifts / centres / scales them on every generated map; Evgeni 2026-11-30).
- **`tools/gravplay.js [type ...] [--tiers t]`** -- gravity changes per 10 s each generator gives, by tier, against the target (Evgeni 2026-12-03: gravity play scales with difficulty; DESIGN_RULES.md section 5; GENERATOR_ISSUES g075); streams local/gravplay/results.jsonl.
- **`tools/rides.js gen [type ...] | map <type> <seed>`** -- flying pieces riding a floor or roof (Evgeni 2026-12-03 on layout lab 1: "roof or floor riding ... Always a structure blocking"; g076): the planned presses replayed, RIDE = 4+ columns on a block / slope, BARE = 2+ columns on GD's ground or the band's invisible roof; streams local/rides/results.jsonl. First sweep: 6 of 7 flying types ride bare edges in 6-9 of 10 pieces. **The page's solver**: `lib/planreplay.js` `solve(z, deps)` (the coarse sweep in the browser), passed as make() `opts.solver` (genlab page, gencheck --page), so the orb skip test runs in the layout lab too (it had none: every page orb counted as needed, 13 of 13 robot orbs skippable).
- **`tools/hazoverlap.js <level>`** -- saws merged into a spike or another saw (rules.js "hazard overlap"; designthemes.js `hazardsClear` on every generated map; Evgeni 2026-12-02). **`tools/freeclicks.js [type ...] [--tiers t] [--knob]`** -- free / loose clicks and v2 cost a second per generator and tier, streamed to local/freeclicks/ (Evgeni 2026-12-02: "some clicks have timings some completely free").
- **`tools/secbalance.js <level> | --gen <tier>`** -- each mode stretch's difficulty (v2 cost a second) against the level's median: EASY / HARD past 2.5x (rules.js "section balance"; Evgeni 2026-11-30: no Stereo Madness section next to a Deadlocked one); `--gen` the generators side by side at one tier.
- **`tools/portalflat.js <level> | --all | --fix <spec>`** -- 2 blocks of flat ground before a portal entered on the ground (rules.js "portal flat"; Evgeni 2026-11-30); the fix fills holes / steps and takes spikes out, typebuild --run runs it.
- **`tools/dropread.js <level> | --all | --fix <spec>`** -- drops that read like jumps (Evgeni 2026-11-30: a short gap to a close lower structure, a jump there dies): CONFUSING DROP; the fix extends the landing back; rules.js "confusing drop", typebuild --run.
- **`tools/genreject.js [log | jsonl ...]`** -- why typebuild throws seeds away, per section type (Evgeni 2026-12-01: "if the generation is bad and we keep thowing it will not converge"): typebuild writes every seed's terms to local/genreject/results.jsonl, old logs parse too; the top terms move into sectiongen (`facing`, `edgeFill` so far); knowledge/checklist.md "Generators pass on the first try"; test `node tests/genreject.js`.
- **GENERATOR_ISSUES.md -- what the generator gets wrong, ranked** (Evgeni 2026-12-01: "we need to store all those issues and come back to the generator", "same for throwing things due to quality"): every play-test issue in `knowledge/genissues/issues.jsonl` (`tools/genissues.js add | fixed | write`; cause, rule, fixed at the source or only caught / patched) and every seed thrown, reroll and patch in `knowledge/genissues/rejects.jsonl` (`tools/genreject.js` `record()`; typebuild writes them); `node tools/genissues.js` = the ranked list, the top row is the next generator work; every level thread adds its notes; test `node tests/genissues.js`.
- **Orb clicks in every generator** (Evgeni 2026-12-02: "any click could be orb, or a click in the air for some kind of orb"): `tools/sectiongen.js` `orbClicks` (opts.orbs / orbKinds; typebuild `ORB_RATE` by tier), each orb needed by every way (the solver without it fails; `mustHit` blocks the way round, `ORB_MENU` per mode); lab **`tools/orbclicklab.js`** -> levels/lab/gdlm_orb_clicks_lab.gdlvl; knowledge/section_types.md "Orb clicks in every generator"; test `node tests/orbclicks.js`.
- **`tools/genedge.js [type ...] [--tiers normal,hard] [--seeds 4] [--opts '{...}']`** -- each generated piece's planned inputs with their STRICT windows (tools/edgecentre.js: one input moved, the rest fixed), under 2 / 4 / 6 ticks per type and tier, streamed to local/genedge/results.jsonl (g182, Hellgate v14's smooth ship died in GD on 0-1 tick edges; smoothship's walls now leave each input +-2 ticks).
- **`tools/gengrace.js [type ...] [--tiers normal,hard] [--seeds 6] [--speed 2x]`** -- does each generated piece give every transition its 0.5 s of grace (g177, 2026-12-15): the piece joined to a run-up as typebuild joins it (wave with waveArm), tools/transitions.js routeChecks on its plan at the way in and each size portal; streams local/gengrace/results.jsonl; test `node tests/gengrace.js`.
- **`tools/genfirst.js [type ...] [--tiers normal,hard,insane] [--seeds 6]`** -- does a generator get its section right the first time: each piece scored on typebuild's throw terms (sparse, low cps, empty end / start, too easy) + gencheck's unforced share, first-try share per type (Evgeni 2026-12-01: "without just generating tons and throwing"); GENERATOR_ISSUES.md "Right the first time"; test `node tests/genfirst.js`.
- **`tools/genstats.js [--write]`** -- each typebuild build in the reject log: seeds tried per section, thrown and failed shares, minutes per section, top reasons, with the generator commits between builds (Evgeni 2026-12-01: "did that bug elimination speed up or reduce the number we throw?"); `--write` -> GENERATOR_ISSUES.md "Each fix: seeds thrown and time". **`tools/edgetail.js [type ...]`** -- the empty start / end of each generated type in seconds (typebuild EDGE_S 0.5 s).
- **`tools/needs.js <level> [--spec s]` -- what the post-build fixers WOULD patch, found and never patched** (Evgeni 2026-12-01: "the fixing ... adds a lot of quirks and inconsistent"): slides, dead ends (grounded modes), unplanned landings, spikes on nothing, confusing drops, portal flats, last clicks, per section; `ofCheck` scores typebuild's seeds by it, `ofLevel` reports the built level (typebuild patches only with `--patch`; `--sections 3,5` = only those and their joins, what a `--section` rebuild checks, its judge then runs in the background); **`tools/needstudy.js [type ...]`** -- which generators make such pieces, per type and tier, streamed to local/needstudy/; test `node tests/needs.js`.
- **`tools/patches.js <after spec> <before spec>`** -- what the post-build fixers bolted onto a level, per section ("patched blocks", aim ~0; Evgeni 2026-12-01: "regenerate more instead of patching"); typebuild --run rerolls a section the fixers patched with blocks and keeps the build with fewer (`--no-reroll`, brief `rerolls`); test `node tests/patches.js`.
- **`tools/hazpattern.js <level>`** -- hazards strewn off the path with no pattern (Evgeni 2026-12-02: "we want some patterns instead of randomness ... 1-2-3-3-2-1"); sectiongen `hazPattern` draws them as patterns; rules.js "hazard pattern". **`tools/latepress.js <level>`** -- route presses on their window's late edge (Evgeni 2026-12-02: "solver clicking way too late"); lib/natural.js keeps planned beats out of a window's last 30%; rules.js "late press".
- **`tools/slopespike.js [level ...]`** -- spikes square to the grid standing on a slope (Evgeni 2026-12-01: "either rotated to the ground, or a flying hazard"); rules.js "spike on slope"; sectiongen `slopeSpike` makes them small saws; test `node tests/slopespike.js`.
- **`tools/deadend.js <level> | --fix <spec>`** -- side ways off the route that kill only later (rules.js "dead end"; Evgeni 2026-11-30: "block falls of the map completely"); the fix spikes them where they leave, typebuild --run runs it.
- **`tools/lastclick.js <level>` / `tools/lastfix.js <spec>`** -- the last click of each mode stretch against the stretch's median window (LOOSE: open, or 1.6x and +100 ms; rules.js "last click"), and the fix on a built level: a mounted spike where an earlier / later last press still lives (typebuild --run runs it). **`tools/robotfree.js <level> | --gen`** -- robot take-offs free on their early side / holds free on their late side (rules.js "robot free"; Evgeni 2026-11-30).
- **`tools/revfit.js [--k ...] [--stream f] [--from a,b] [--write]`** -- reverse play priced on the mains (Evgeni 2026-12-02: "every reverse gameplay is slightly harder"): v2's REV_K x GRAV_PEN grid per main, the hardest 5 s and its reverse share -> knowledge/mains/reverse.json; DIFFICULTY.md "Reverse play is harder"; test `node tests/revplay.js`.
- **`tools/reverseplay.js <level>`** -- share of the play upside down outside ball / spider / swing (Evgeni 2026-11-30: "im missing some more reverse play"); rules.js "reverse play"; built by sectiongen `make(type, {ud: true})` (a ship / wave piece mirrored behind a gravity gate) and songplan's `ud` on every 2nd flying section.
- **`tools/bandfloor.js <level>`** -- a ball / spider / flying band whose floor (roof) is not the level's (Evgeni 2026-12-02 on GDLM 103: "bugs will ball and ground, it hits the spike"): HAZ = a hazard under the invisible band floor, AIR = rolling on it; rules.js "band floor"; typebuild `bandPortalY` places the mode portal so GD's band lands on the next section's floor; test `node tests/bandfloor.js`.
- **`tools/tophug.js <level>`** -- flying stretches stuck at the top (or floor) of their band (Evgeni 2026-11-30); rules.js "top hug", typebuild's seed score (`hugOfMap`); test `node tests/tophug.js`.
- **`tools/corridorroom.js <level> | gen [fly wave]`** -- ship / wave corridors by tier (Evgeni 2026-12-01: "2 gaps wider, then somewhere 1 gap wider. and the current is like extreme", "if i just slide on the wall i die"): open rows over the player and wall hazards near the flight per stretch, TIGHT / BRUSH; rules.js "corridor room"; sectiongen `WIDEN` / `WALL_M` build to it; test `node tests/corridorroom.js`. **`tools/flyfit.js`** -- difficulty v2's FLY_SPREAD refit on the mains with the presses held (cloud; the full fit is difficulty_fit_v2.js on the PC).
- **`tools/heightspread.js <level>`** -- how gameplay spreads over the height, whole level and per mode, from the saved route (Evgeni: a good spread over y in all modes makes a better level); per section in layoutcheck.
- **`tools/gdmarks.js <save:<name> | level.gdlvl>`** -- Evgeni's marker blocks placed in the GD editor: a text object whose text starts with "@" ("@ too tight here"); lists each with column, row and %; `--strip out.gdlvl` removes them once fixed. Read his markers before fixing a level he played.
- **`tools/genroute.js <dir>`** -- the ã€° path of a ðŸŽ² generated piece: the catalogue queues each piece in db collection `genroute` (state asked); fetch, solve (layoutcheck), write the route back, the page draws it (WORKBOOKS.md "genroute").
- **Duals, a section type** (`GEN.dual` in tools/sectiongen.js; Evgeni 2026-11-28: "the whole point of duals is to reuse the other sections"): the dual of one of our types (`base`: entrance, opencube, staircase, fly (ship), wave, flappy; the catalogue's "bottom" choice; `top` another mode and `dualStyle` 1-5, knowledge/section_types.md "Dual styles") -- its piece on the floor half, the same piece upside down on the roof half, the same clicks, `dualThin` takes hazards off one side; X / Z = dual / solo portal on the board; the round-2 own-terrain dual cubes as `base: "cubes"`; knowledge/section_types.md "Duals from one click pattern"; test `node tests/dualgen.js`; as the page runs it (no node): `node tests/sectiongen_page.js`. **`tools/duallab.js`** -> GDLM 79 dual lab, every dual style as a station for the probe mod to play in GD (PHYSICS.md "Dual"). The catalogue's âš¡ quick = only the real replay of a piece's planned clicks (tools/genroute.js `quick`).
- **`tools/dualalign.js <level> [--from B --to B] [--svg f]`** -- how a route flies a dual stretch: both players' y and gravity, the mirror error, both-on-floor/roof visits, the stretch's symmetry (Evgeni 2026-12-13: flying duals start with an alignment landing; PHYSICS.md "Dual"; the solver experiment `GDLM_DUALMIRROR=N`).
- **`tools/teleportkeys.js` -- GD 2.2's teleport objects as levels use them** (3022 trigger, 2902 -> 2064 portal with a target, 747): every key with counts and values, where the target lies, how 3022 is fired; results and guesses in knowledge/teleport_keys.md (the sim models 747 and, as a guess checked by GDLM 85, 2902 -> its target).
- **`tools/songsteps.py`** -- songs whose stem layers build in 5 steps (a tower's floors), knowledge/section_types.md "Tower climb".
- **`tools/towergen.js show | check | svg | lab` -- the tower climb section** (Evgeni 2026-11-29: "like in the end of dash ... back and forth ... each time 1 level higher"): one screen-wide room, floors stacked, red-pad or pad + orb climbs, 2900 reverse turns in channels 40+ (the last back to 0), floors presses first with low ceilings; its own generator (presses in ticks, not in GEN yet); lab `tools/towerlab.js` -> GDLM 84, `--side same` (2902 teleport up a floor, always left to right) -> GDLM 85, `--side rooms` (sealed rooms, a teleport up, the camera a room at a time) -> GDLM 86; `--side faces` (5 floors normal -> demon, each in its difficulty face colours, `tiers` + `theme`; v2 `floorGen` = each floor a sectiongen cube piece, `song` = Sheol with a seek per floor) -> GDLM 89; knowledge/section_types.md "Tower climb"; test `node tests/towergen.js`.
- **Tower floors kept or redone one section at a time** (2026-12-01): every kept floor lands in `<level>.floors.json` (towergen `o.floorStore`); `towerlab ... --keep 1,3` (those floors from the record, no generation) and `--section 2:wave` (floor 2 built once from its saved brief, the wave new, every other section pinned and every other floor kept); **`tools/floordiff.js <old> <new> --floors <old>.floors.json`** -- gameplay objects per floor, SAME / DIFF; BUILDING.md "One section at a time"; test `node tests/floordiff.js`.
- **GDLM 89 v5** (Evgeni 2026-11-30: "the gameplay is very bland, all cube"): towergen `o.floorBuild` = each floor a small typebuild level of 3 mixed-mode sections (towerlab FACE_FLOORS), lives via `tools/lives.js --gain 1 --respawn off --groups 9000 --at doors`; knowledge/section_types.md "GDLM 89 v5".
- **`tools/towerseal.js <level> [--route r] [--dry]` -- close a tower's lazy slides** (Evgeni 2026-12-08: "fully block top bot with structures"): band edges solid one stretch at a time, blocker columns at each slide, spikes where the route hugs the edge; towerlab runs it in its seal step, `--slides-only` on a built level; knowledge/section_types.md "GDLM 111 skips". **`tools/winrun.js`** -- an edit's checks over its own window only (from the base run's state where the route first comes near it, joined back once the state is the base run's again; route clears, one slide replayed): towerseal and slidefix try each blocker with it; test `node tests/winrun.js`.
- **`tools/routefix.js <level>`** -- a planned route that dies on its finished level repaired where it dies (seedsolve from its own presses), written back to `<level>.planned.json` (the lives lane's shift once made the tower's ship clip a spike).
- **`tools/bandroof.js` `solidify(level, events)`** -- the band edges a route rides with no block on them get real blocks (towerlab runs it).
- **`tools/towercam.js <level>` -- is every tower floor framed the same** (Evgeni 2026-11-30: "we shouldnt be higher or lower per floor"): each teleport landing's height over its room floor and its screen row; rules.js "tower framing".
- **`tools/diffface.js [--sheet]` -- difficulty faces (normal .. demon) and a demon trophy drawn from GD's flat shapes** (TowerOfSkill v8: each floor sign's icon via levelsigns `p.icon`, the summit trophy; lab levels/lab/gdlm_faces_lab.gdlvl).
- **`tools/doorfx.js check | add <level>` -- every door the player goes into animates** (Evgeni 2026-11-30 on TowerOfSkill v7: "when we go inside a door ... getting shinier"): a door = a teleport (2902) the route takes; `check` wants a door-local group animated in the last 1.5 s (rules.js "door entry"), `add` puts a glow + light column that fade in and a burst of rays as the player goes through (towerlab does). The wave-exit slide check: tools/wavearm.js `slides` (rules.js "wave slide").
- **`tools/escape.js <level> [--unscaled]` -- can a player get out of the rooms** (Evgeni 2026-11-30, tower v5: "i just flew out with the ball"): hold / let go / tap fast / tap slow from every 0.5 s of the route; out = 6+ rows off the route's band and not boxed in; `--unscaled` also with portals at normal size (GD's scaled portal box is unchecked); test `node tests/escape.js`.
- **`tools/towerdeco.js` -- the tower's deco pass** (Evgeni 2026-11-30: "nice block and structures designs and effects ... decently big effects"): GDLM 89 v4 (TowerOfSkill GDWB, `towerlab.js --side faces`): a design theme per floor through structdeco, effects.js on the unbroken song, the signature; v4's long floors (`towergen o.long`: 8 bars a floor, a staircase of rooms so x only goes forward, the game camera) in knowledge/section_types.md "GDLM 89 v4".
- **`tools/solvebench.js run [--vs <label>]` -- the solver's cloud benchmark**: 24 hard cases (flying corridors, moving hazards, the generators at insane, our levels), each solve streamed to local/solvebench/<label>/; run it before and after a solver change; PERF.md "The cloud bench"; `rows <label>` -> the solving performance board's "Cloud bench layouts" section (db `bench`).
- **`tools/flylab.js [--check]` -- five test layouts of our own** (E: a spiked ship corridor -- swings, straight runs, open rooms with a set exit, gravity portals at joins; a 3x mini-ship corridor like Clutterfunk's, D: a normal ship in a 7-row corridor walled both sides that climbs and dives the band, a Clubstep-like aiming band, layout C: a cube under moving spike bars like Deadlocked's) for working on the flying solver in the cloud; PERF.md "Our own flying test layouts".
- **`tools/swingbuild.js [--seed N] [--bpm B] [--write]`** -- the board's swing section built presses first: a click style per generation (flip spacing, drift, quick doubles), the flips played in the sim over a 36-row swell with R band movers, saws drawn around the path, saws the plan touches taken out; `--bpm` puts the flips on half-beats.
- **`tools/orbfit.js <section> [--gap 3] [--write]`** -- re-places a board section's orbs (his kinds, in his order) on the sim's own path so the route takes every one, spaced from each other and the blocks (Evgeni 2026-11-27, "orb gameplay").
- **`tools/brickjoin.js` -- joins between OUR bricks** (library structures + variants): direct vs a connector from the seam contract (ramp corridor, steps, a portal gate), solved, secret ways by outside.js; LEGO.md "Connectors between our bricks"; test `node tests/brickjoin.js`.
- **`tools/startramp.js` -- the level's opening up on blocks** (Evgeni 2026-11-26: not on the default ground): a slope ramp to the first floor, 3 rows by default; every builder uses it, judge.js notes a "ground start".
- **`tools/pieces.js <spec>` -- the pieces a spec is built from**, with their spans and the gaps between them; `--out` +
  `levelmap.js <level> --pieces <out>` draws a bracket per piece on the level map (where pieces join).
- **Feel per section (FEEL.md): `tools/feel.js <song> [--tier T] [--plan out.plan.json --theme kit]`** -- speed portal, clicks a second, beat-matching (brickpick `hitWeight`), shape and look per section from the song (drops faster / denser / on the hits, breaks calmer, speed-ups of the music played faster), held in a difficulty budget, neighbours never twins; planbuild reads `section.feel`. The mains measured: `tools/feelstudy.js` -> knowledge/feel_ref.json. Test `node tests/feel.js`.
- **`tools/cutcompare.js [n ...] [--rows] [--page out.html]` -- the orchestrator's cuts against RobTop's mains** (Evgeni 2026-11-28: "how would the orchestrators split the levels to sections vibe and where exactly"): songplan on each main's song vs where the real level changes (mode / speed / size / gravity portals the route takes, background colour, and gameplay inside one mode: intensity steps and first appearances); cut F1, vibe agreement, mode, baselines; streams local/cutcompare/results.jsonl; page `tools/cutcompare_page.js`; FEEL.md "Where the cuts fall". Cuts now sit on the song's 4-bar phrases (sections.js `grid`).
- **`tools/songplan.js <song> [--to s]` -- a level's section plan from its song**: cut at the song's transitions (tools/sections.js), a mode per section by its type (break / drop / entry / groove), rests, one upside-down section, cube under ~50% (GDLM 44 v9).
- **`tools/loosejoin.js [type ...] [--seeds N] [--below ms]`** -- does easierRoute's loose ("same corridor") rejoin open tight presses the exact one cannot: generated UFO / ball pieces, loose off vs on (DIFFICULTY.md "Too tight for the level").
- **`tools/flipsizes.js gen [ball spider] | <level>`** -- how big each ball / spider move is (short / mid / long, median) vs the officials (Evgeni 2026-11-30: too few small moves); gencheck `flipmix`.
- **`tools/highsteps.js [type ...]`** -- step-ups too high for a cube jump (3+ rows) in each generated type's planned route, real replay (Evgeni 2026-11-28: "this jump seems bit too hard").
- **`tools/skippress.js <level> [...]` -- presses you can leave out** (Evgeni 2026-11-28: "if you can just not click and it passes you to the next clicks then thats a skip"): each press dropped (and a flip pair), SKIP when the level still clears; score.js gate "skippress" (WARN; "skips" is the older portal / orb skip gate).
- **`tools/holds.js <level> [...]` -- holdable staircases** (Evgeni 2026-11-28: "you can just hold ... its like fake cps"): cube taps a hold from the first press to the last release takes, the rest of the route still clearing (lib/difficulty.js holdableOf, also scored lower: DIFF_V2.HOLD); score.js gate "holds" (WARN; fine on Easy / Normal). Test `node tests/holds.js`.
- **`tools/portalwalls.js <level> [...]` -- stacked portal walls** (2026-11-28, Hellgate v13 ~55 s: columns of 12 portals, four side by side): TALL = more than 4 portals of one kind in a column, STACK = more than 2 portal columns within 3 blocks; score.js gate "portalwalls" (WARN). The auto outro's any-arrival reset walls (tools/autobricks.js outroScript) are the main source.
- **`tools/transitions.js <level> [...] | all` -- every transition gives 0.5 s of grace** (Evgeni 2026-11-30: "doesnt die instantly after some portal if on the ground normally"): after each mode / size / dual change a player who lets go and one who holds live 0.5 s; a gravity / speed portal on the ground, one who lets go; along the saved route, or each portal from its way in (ground under it, or its span for flying modes) with none; in tools/rules.js and score.js gate "transitions" (FAIL, WARN on auto levels; typebuild's joins pass it: jump room through the gate, a slope onto its step); covers waveentry's wave entries too; `grace(GD, level, events)` fixes a fixed-route level (an auto) by taking out the hazard the held / let-go player dies on when the route still clears (GDLM 93); test `node tests/transitions.js`.
- **`tools/holdstart.js <level> [...]` -- a button held from the first frame changes nothing** (Evgeni 2026-11-30 on HouseAdventure: "if i hold before the level starts im somewhere else"): held 0.2-1.5 s from tick 0 (FAIL) and a stray tap before each lock to player y (WARN): DIES, off the route, or a 901 key-59 lock fired mid-air leaving its group off its place; rules.js "hold start"; test `node tests/holdstart.js`.
- **`tools/gravrepeat.js <level> [...]` -- gravity portals that repeat the gravity the player has** (Evgeni 2026-11-30: "2 portals of the same gravity in a row"): along the saved route (or the layout, no route), REPEAT = nothing could flip the player since the last one, SAFETY = the "back to normal" after a ball / spider / swing (kept); score.js gate "gravrepeat" (WARN), gencheck flag, report.js note; test `node tests/gravrepeat.js`.
- **`tools/joincheck.js [--solve]` -- mode changes where the play is** (Evgeni 2026-11-28: "transition more around the middle"): every mode change of the theme layout's joins (lib/scenejoin.js, the same joins typebuild uses), DIP when a flying exit goes down to a ground portal and climbs back, BAND when the next way in lies outside the portal's band; `--solve` solves each flying-exit pair (~30-70 s each). Test `node tests/joincheck.js`.
- **`tools/outside.js <level.gdlvl>` -- a secret way around the structures** (Evgeni 2026-11-28: "be careful for secret ways and skipping the structures (in wave for example)"): the saved route above or below every corridor around it for 0.4 s+; `outsideMap(map, route)` the same on a section map, which typebuild scores seeds down by; test `node tests/outside.js`.
- **`tools/layoutstats.js [--runs 8] [--shard i/n] [--bpm B] [--mirror dir]` -- how good today's generated layouts are and whether they hit the tier asked** (Evgeni 2026-12-04: "whats the quality of the current layouts? and how much the difficulty matches per request? how many reverse/orbs"): short levels of 3 sections (~7 s each, entrance / hanging left out) made as typebuild makes them per tier, joined by lib/combo.js; per section gencheck flags, no-click gaps, orbs by colour, unforced orbs, pads, gravity, upside-down share, free clicks, difficulty v2 -> label (as a level, and against the mains' hardest 5 s); per run clears, skips, tools/needs.js findings; asked x got tables (level, mains peak, blend); generation time per piece and presses on the beat grid (`--bpm` = pieces made with a tempo; 2026-12-08). Streams local/layoutstats/results.jsonl + summary.md; page `node tools/layoutstats_page.js` (`link:layoutstats`); results in GENERATOR_ISSUES.md "Layout stats". **Lego doors** (Evgeni 2026-12-04, his sketch of two boxes with doorways at one height): `lib/combo.js` `chain` / `door` (each section made with `entry` at the previous exit's door, `aim` learns each type's entry offset, a box under the door is raised up to `MAX_RAISE` rows), `trim` (plain lead-in / tail columns off), `level` (earlier boxes raised to a higher next door), `doorOf`; layoutstats and the layout lab use them, `--doors off` = the old way; GENERATOR_ISSUES.md "Lego doors".
- **`tools/winspread.js [type ...] [--tiers t] [--no-knob]` -- presses far tighter (or freer) than the rest of their piece** (Evgeni 2026-12-05: cube / ball jumps aimed INTO tight spots "much harder than the other section gameplay"): each generated piece with the timing knob as typebuild runs it, every press's player window (lib/difficulty.js), outliers under 0.6 x the piece median and 0.75 x the tier's target, loose over 1.6 x; streams local/winspread/results.jsonl; judge.js `tight press` / `free press` do it on a built level; test `node tests/winspread.js`; GENERATOR_ISSUES.md "Jumps into tight spots".
- **`tools/genprejump.js [type ... (type:ud)] [--tiers t] [--seeds 6] [--no-close]` -- prejumps in each generated piece** (2026-12-07, Hellgate v7's two prejumps: sightread only ran on built levels): the planned presses replayed raw through tools/sightread.js, where the press-less run lands and what kills a late press; sectiongen `closePrejumps` closes them inside make() (blockers kept); streams local/genprejump/results.jsonl; test `node tests/genprejump.js`; GENERATOR_ISSUES.md "Hellgate v7 follow-ups".
- **`tools/hazgap.js [type ...] [--tiers t] [--seeds 6]` -- stretches with no hazard near the player** (Evgeni 2026-12-05, g118: "too long without hazards in the end of the section"): along each generated piece's planned path, HEAD / TAIL over 0.6 s and GAP over 1.2 s with no spike / saw within 2.5 blocks; sectiongen `hazGaps` fills them; streams local/hazgap/results.jsonl; test `node tests/hazgap.js`.
- **`tools/ramplaunch.js [--modes ball,spider,robot,cube] [--next ship,wave]`** -- how high each mode rises off a 45-degree ramp top and how a flying mode settles after its portal (g149 step 2, 2026-12-13: why a ball / spider needs no flat run-up into a higher ship / wave; lib/scenejoin.js `modeUp`). **`tools/flyslides.js [type ...] [--tiers hard,insane] [--seeds 4]`** -- lazy slides per flying generator and tier (slides that skip 3+ planned presses), streamed to local/flyslides/ (g135; GENERATOR_ISSUES.md "Round 2").
- **`tools/joinparts.js <level.gdlvl> [--spec s]` -- where the no-click time across each join goes** (Evgeni 2026-12-05, g110: "a simple corridor connecting two sections, like 4 blocks length"): per join of a typebuild level the section before's empty end, the join's own columns and the next piece's empty start along the saved route; LONG over 0.6 s, TAIL / HEAD over 0.4 s; typebuild's joinPad is core + 1 + 2 columns since then; test `node tests/joinparts.js`; GENERATOR_ISSUES.md "Short joins".
- **`tools/unforced.js <layoutstats results.jsonl> [type]` -- why planned presses stay skippable after sectiongen's forceAll** (2026-12-04): each section with unforced presses made again; per press the reason (nocand: leaving it out moves the run under 1 row, nofit: no blocker spot keeps the plan); forceAll now tries a 1-row blocker, then takes out a click that changes nothing (`r.unforcedDropped`); GENERATOR_ISSUES.md "Skippable presses".
- **`tools/tiercalib.js sweep [--seeds 2] [--shard i/n] | fit [--write]` -- the tier sets the difficulty in every mode** (Evgeni 2026-12-04, "for all modes", after layout stats found 23% of sections on the tier asked): every generator at numeric tiers -1 .. 1.6 (under 0 = the easy floor: more room, a calmer pace; GENERATOR_ISSUES "The easy end"), measured as layoutstats does (difficulty v2 on an 85 s level scale), streamed to local/tiercalib/sweep.jsonl; `fit --write` -> knowledge/tier_calib.json, the numeric tier per type and tier name that lands in the middle of the tier's v2 band (`--scale blend`, the one in use since 2026-12-04 by Evgeni's pick: the geometric middle of the band as a whole level and the mains' hardest 5 s, so a short hard stretch is not read as a long one; `level` / `peak` the two ends). sectiongen.make uses it for a tier given by name (`calibTier`, `nearestTier`; `calib: false` or `GDLM_CALIB=0` = the old TYPE_EASE); layoutstats / typebuild ask the calibrated tier and keep the knobs (orbs, blockers, gravity) of the tier asked.
- **`tools/flymoves.js [--mains] [--gen] [--write]` -- what moves a ship / ufo stretch is made of** (Evgeni 2026-12-05: "bland path finding corridors"): each stretch cut into moves (flip, mini, speed, kick, gate, saw, weave, tunnel / zigzag, climb / dive, ride, open, straight), shares of flown time and flown small vs the mains -> knowledge/fly_moves.json; streams local/flymoves/; GENERATOR_ISSUES.md "Ship and ufo moves".
- **`tools/smoothfly.js` -- GEN.smoothswing, swing corridors with smooth walls and gates** (Evgeni 2026-12-12: "flying smooth structures, both corridors and 'gates' (where you can place reverse / speeds)"): walls of 45-degree and 2:1 slopes (1339, map letters a-h; speed portals 0-4) fitted round a swing flown first in the real physics; gravity gates stand where a flip is due (no click), speed gates on a turn; `show | sweep | page`; test `node tests/smoothfly.js`; knowledge/section_types.md "Smooth swing".
- **`tools/smoothship.js` -- GEN.smoothship, a ship in a smooth corridor of one steady height** (Evgeni 2026-12-12: "very consistent corridors", "more up down play in the ship", "more releases and more holds", "zoom out a bit"): legs of long holds / releases flown in the real physics, smoothfly `curvedWalls` (consistent) round them, a zoom-out (1913 + offset 0 before the portal, band 10 / z) when the legs need room; `sweep`; test `node tests/smoothship.js`; knowledge/section_types.md "Smooth ship".
- **`tools/shipmoves.js` -- GEN.shipmoves, a ship section made of moves** (Evgeni 2026-12-05, after tools/flymoves.js): weave / window / room / tunnel / mini / flip, flown first, replayed in the real physics on a portals-only map, walls built round the true flight; map letters `I` mini portal, `S` normal-size portal; test `node tests/shipmoves.js`; GENERATOR_ISSUES.md "Ship and ufo moves".
- **`tools/flystudy.js [--types fly,my-mwz1s7po,flappy] [--seeds 6]` -- ship / ufo pieces against the mains** (2026-12-04, ship / ufo the weakest generators): each piece made as typebuild makes it, then v2 cost a second, the flight room (lib/difficulty.js flyRoom: min / median free height round the player) and inputs a second per tier, beside the mains' ship / ufo hardest 5 s (knowledge/mains/hard.json minRoom); streams local/flystudy/results.jsonl + summary.md; GENERATOR_ISSUES.md "Ship and ufo against the mains".
- **`tools/gencheck.js [type ...] [--seeds 8] [--write]`** -- the AI's own critic of the section generators (Evgeni 2026-11-28: "catch those stuff somehow by the AI, not just by me"): each type over many seeds, its planned presses replayed in real physics -> no plan at all, dies, lazy (clears with no press / held all the way), slideable (most of it slid), low (hugs the ground in a tall piece), unforced clicks or flip pairs, tight windows, sliding, route outside the structures, drawn path vs real, an ending by a hazard; -> knowledge/gencheck.json. Run after every generator change. It runs AS THE PAGE DOES by default (no replay-and-remake inside the generators; `--verified` = node's way): a sweep with node's remake once showed 0 deaths while the page showed several. **`lib/planreplay.js`** -- a generated piece's planned presses in the real physics, in node and in the catalogue page (the ðŸŽ² generator draws that path and says "dies at col N"); `node tests/planreplay.js` checks it against layoutcheck.
- **`tools/ladderstuck.js [--list rated|top1|gauntlets] [--watch] [--rank]`** -- a picture and a verdict (SEARCH: cap ran out / PHYSICS: search ended by itself) for each stuck ladder level (wallwhy + spotmap with moved objects posed at the stop) -> local/shots/stuck/ladder/ (local only: other people's levels); `--rank` = unmodelled triggers by how many stops they precede (2026-12-12). **`tools/levelcheck.js [--list rated|gauntlets]`** -- object counts (parsed vs k48) and unknown ids. **`tools/widesplit.js <level> [--fix]`** -- 211 squares wider / taller than 150 units cut into pieces (GD culls by the centre: prison v4's walls blinked out, 2026-12-15); io.js writeGdlvl runs it on every write (`GDLM_WIDESPLIT=0` = off), rules.js "wide pieces", test `node tests/widesplit.js`. **`tools/tpcheck.js [<level> ...]`** -- every 2902 / 3022 teleport target group holds exactly one object (sim and GD pick different ones otherwise; prison v4 2026-12-15). **`tools/gauntlets.js [--fetch-levels]`** -- GD's gauntlet list -> knowledge/levels/gauntlets.json (names UNVERIFIED), demonladder `--list gauntlets` solves them oldest first.
- **`tools/optlab.js` / `tools/advlab.js`** -- the options lab (2899 key 165, outline spikes 3034-3037) and the advanced follow / keyframe lab (3016, 3032 / 3033); both run 2026-12-12, results in LABS.md and PHYSICS.md "Options 165 (player controls) and the outline spikes".
- **`tools/coinseed.js <n | all> [--write]` -- where and how a coin is taken** (Evgeni 2026-12-12: hidden coins, "some coins are really cheeky"): states seeded AT each coin in every mode / band / gravity the level allows, run forward; the living ones name the coin's mode and its WAY IN (the portal that sets its band), plus cheeky hints (portals inside deco, fake walls, passable, alpha 0) -> knowledge/mains/coins.json; `difficulty_solve --coins` turns each way in into a gate (lib/physics.js "missed coin gate") and allows skips for coin routes only (DIFFICULTY.md "Coins: hidden ways in, and coin routes may skip"). Stereo Madness 3/3 with it.
- **`tools/visualmatch.js <official:N | level | c<id>> --play` -- the sim against GD, frame by frame** (Evgeni 2026-12-12: "see if our sim matches visually perfectly"): the saved route played by the probe mod with shots at 8 ticks, the sim rendered at the same ticks, side by side + the path gap per tick -> local/shots/visualmatch/<key>/ (local: GD's art); VISUALS.md "The sim against the game, frame by frame". **`tools/mainstats.js`** -- the 22 mains' stats and quirk counts per level -> knowledge/mains/quirks.jsonl.
- **`tools/ringlab.js [--check] [--side N] [--spikes]`** -> GDLM ring lab: the cube rides one full loop round a ring of blocks by four rotate-gameplay turns (RainbowRoad's ending; LABS.md). A switching 2900's rot / flipX sets the axis its new channel is walked along (rot 90 = y down, flipX = x left, rot -90 = y up).
- **LOOP.md -- gameplay round a loop, the whole loop on one screen** (Evgeni 2026-12-14, his sketch): `tools/looplab.js [--check] [--laps 3]` -> GDLM loop lab (v3: a round ring of hidden slopes, radius 10, ridden counterclockwise on its inside, the cube on the drawn line all round; every 2900 turn in the air over a one-cell gap at the 45 corners, since GD run 1 showed GD slope-launches a cube turned on a slope (LOOP.md "GD run 1", tools/turnvs.js compares GD and the sim at turns), 2900 channels per lap, static camera zoom 0.4, items on every face per lap; lib/vfx.js `chanTimes` times the viewer's triggers in turned gameplay); test `node tests/looplab.js`. **`tools/outlooplab.js [--check]`** -> GDLM outloop lab: the ring ridden on its OUTSIDE (an island, clockwise, gravity to the centre, turns in the air over cut-away 45 corners; test `node tests/outlooplab.js`; `--hop 2` = cube corner hops, the turn itself kicks the cube over each corner: GDLM hoploop lab); LOOP.md also has where play works off the 4 axes and "The lap gimmick, as a section type". **`tools/waveringlab.js [--check]`** -> GDLM wavering lab: a free-mode wave flying laps in a round corridor of spikes (LOOP.md "the wave lap"; test `node tests/waveringlab.js`). **`tools/planetlab.js [--check]`** -> GDLM planet lab: round play by turning the world, not the cube (straight invisible line; a drawn planet locked to the player turns under it, camera rotate 2015 keeps it still on screen, so every jump points straight out; LOOP.md "The planet lab"; test `node tests/planetlab.js`; `--layout <sketch>` builds Rainbow Road from his drawing: **`lib/planetsketch.js`** reads the sketch, **`lib/followplan.js`** plays his drawn path, no-skip + seal passes; **`tools/offroute.js <level>`** = can a player stay alive off the route (hold / let go / taps from every 0.5 s); spikes drawn touching = one hazard (`node tests/planetsketch.js`); LOOP.md "BUILT: Rainbow Road from his layout").
- **`tools/smoothlab.js [--check | --vs ship|swing <logs>]`** -> GDLM 117 smooth ship / 118 smooth swing labs: the hidden saws and 2:1 walls of the smooth corridors in GD, death tick and spot per run against the sim (LABS.md).
- **`tools/slopelab.js [--check | --vs log]`** -> GDLM 114 slope lab: a cube landing on / by a slope with the button held, and a release one tick before landing (PHYSICS.md "Two landing facts from the visual-match runs", LABS.md).
- **`tools/tickhash.js [--out f] [--vs f] [--times]`** -- every level's run hashed tick by tick (planned + seeded random taps): a physics SPEED change must print "all paths identical" against main (PERF.md "One state shape").
- **`tools/edgecentre.js <level> [--route r.json] [--write out.json] [--margin 3] [--spec specs/x.json]`** -- every route input's STRICT window (others fixed); inputs within 3 ticks of an edge moved to the middle, kept only if the level still clears (Hellgate 1:34 v14 died in GD on a 2-tick edge press and cleared once centred, 2026-12-20); run it before a probe run or a put.
- **`tools/routecheck.js [level ...]`** -- every committed level's saved and planned routes on today's physics, one line each to local/routecheck/<physics>.jsonl; run it twice (old env switches vs new) around a physics change and re-solve what newly breaks (`tools/routefix.js` for a planned route) before merging.
- **`tools/demonladder.js [--tier medium|hard] | --list top1 | --list rated [--jobs N]`** -- `rated` = 57 rated non-demons Normal 3 -> Insane 9 (knowledge/levels/rated_ladder.json; level files staged from the PC's local/community, boomlings is blocked in the cloud), `--jobs 2` two solves at once; medium / hard community demons, or the historical Top 1s oldest first (stops at a wall of 3 non-clears, waits while GD is open), solved one by one, streamed to local/demons/summary.md / top1_summary.md, each failure classed physics? or search? (DIFFICULTY.md "Demon ladder", "The Top 1 ladder").
- **`tools/mechanics.js [<id> ...] [--list rated|top1] [--json]`** -- which gameplay triggers the sim does not model, counted over a set of levels (the next physics work, by how many levels need it; light, no solve).
- **`tools/stagecomm.js pack | unpack`** -- community level files from the PC to a cloud container with no folder tools (boomlings is blocked there): base64 text parts under local/xfer/ on the PC, read in the cloud through the Microsoft 365 connector (OneDrive), sha-checked into local/community/ (DIFFICULTY.md "Run 8").
- **`tools/wallwhy.js <n | c<id>> ...`** -- what a failed solve's wall is, from its saved raw solve (light, no heavy slot): the death, the killer with its keys, whether a trigger moves it, and every gameplay trigger kind before it the sim does NOT model (a "model it first" wall vs a search / hitbox wall). Compare a probe run with the sim tick by tick: `node tools/probe.js diff <attempt> --level <lvl>` (DIFFICULTY.md "The Top 1 ladder").
- **The timing knob** (`sectiongen.tuneWindows`, `WINDOW_MS`; knowledge/section_types.md "The timing knob"): each click's window set to the tier's target in ms by nudging the edge that bounds it off the grid (`z.offsets`), never by restructuring; opt-in `make(type, {window: true | ms})` (slow: ~600-2000 replays a piece), typebuild on the chosen seed.
- **`tools/genstudy.js [--cycle N] [--extras pads=0.5]`** -- the generators' study in cycles (Evgeni 2026-11-29: long ball / spider moves, no empty spaces, CPS and windows gradual over the tiers): every type x tier x seed through gencheck, streamed to local/genstudy/c<N>/results.jsonl + summary.md (per tier medians, the gradual verdict, bad stats ranked); finished cycles in knowledge/genstudy/.
- **`tools/gencps.js [type ...] [--tier T]`** -- inputs a second, median / longest hold and (wave) flat share of every section generator side by side (Evgeni 2026-11-29: the wave "a big spike in needed cps"); gencheck `busy` uses it.
- **`tools/genrating.js` -- Evgeni's 0-10 rating of each section generator** (2026-11-28: "if something is very low it should be used very rarely"): sliders under the catalogue's ðŸŽ² generator (db `genrating`); before a build copy them in (ArtifactData `list` genrating -> a file -> `node tools/genrating.js set <file>` -> knowledge/gen_ratings.json); typebuild picks types by (score/10)^2, unrated = 5, never a hard ban.
- **`tools/slides.js <level>` -- lazy slides** (Evgeni 2026-11-28: the ship "could slide ... holding or releaseing completely skipping a lot of gameplay"): from each input of the saved route in a flying mode (or a press that starts a dash), hold (or let go) for good; living through 3+ of the route's presses is a secret way. In layoutcheck (`slides`), typebuild's seed score and the judge report. Blocked by construction: typebuild's `blockSlide` puts a spike where a seed's slide runs 1.3+ rows off its route and keeps it if the section still solves with fewer skips (GDLM 78 v10 still had 5 slides: every ship seed slid); `tools/slideblock.js <type> <seed>` shows it round by round on one section. A slide that hugs the route (no cell off it) is the generator's to fix.
- **`tools/waveentry.js <level> [...]` -- wave entries that kill a player who lets go** (Evgeni 2026-11-29): the route let go (and held) at each wave entry for 0.5 s, or with no route each wave portal from its whole height; report.js "unfair wave entry"; typebuild `waveArm` puts the D tiles; test `node tests/waveentry.js`. **`tools/wavestudy.js [--mains | --gen | level]`** -- what a wave section is made of along the route, column by column (corridor rows, open share, slope / spike-lined share, bends, inputs a second), streamed to local/wavestudy/, `--write` -> knowledge/wave_study.json.
- **`tools/shiproom.js <level> [--fix]` -- saws too tight for a flying player** (Evgeni 2026-11-29: "this hazard almost impossible for my ship"): the room past each saw on the route vs a rule per tier; judge note, typebuild join check fixes them; HAZARDS.md "Room past a saw".
- **`tools/slidefix.js <spec> [--dry] [--level bare.gdlvl] [--edge-min 2]`** (`--edge-min 2`: a ball / spider riding past 2 taps is closed too, no press loses its 25 ms either way) -- lazy slides left in a BUILT level blocked in its spec: a spike on each slide's own path 1-1.5 blocks off the route, kept when the saved route still clears and the slide dies; typebuild --run runs it after make and makes again.
- **`tools/envelope.js <n> --from <world x> --to <world x> [--lift X]`** -- a coarse search on a main level's stuck spot: does any input get through, and the lowest / highest y alive per column (a flat cap = a band, not a hazard; Dash 780 was the band, PHYSICS.md "Dash's 3x ship at block 780"); cheap where stuck.js runs out of memory.
- **`tools/spotmap.js <n | level> [--block B | --x0 --x1]`** -- a light SVG of one spot: blocks, hazards, labelled portals / orbs and the saved route in world coordinates (turned gameplay where it really is), presses, where it ends; no browser, no heavy slot. **Every stuck spot in one link** (Evgeni 2026-11-30): serve.js `GET /spot?level=22[&block=1249]` (no block = where the route ends), and `difficulty_solve.js` writes local/shots/stuck/<NN>_b<block>.svg at every stop.
- **`tools/outline.js <level ...>` -- structure outlines as ONE unbroken line** (Evgeni 2026-12-12: "consistent solid uninterupted lines across any strcuture"): `loops()` traces the union of block cells and 45-degree slope triangles, `inlines()` offsets each loop inward with mitred corners (one depth round a whole loop or none, sides on the ground run on into the floor's line); minimal.js crystal draws its outlines with it; the check = line ends nothing joins (rules.js "outline joins"); RainbowRoad v5 2123 -> 0.
- **`tools/slopetrap.js <level ...> | --maps`** -- hazards right where a slope ends (CREST) or a slope whose way past is a reflex (TRAP), from the saved route; `--maps` every built section map (Evgeni 2026-12-12: "if there is a slope and you instant die whatever you do, just dont"); sectiongen's slope-trap pass and typebuild's jump-in spike avoid them; rules.js "slope trap".
- **`tools/sealedhaz.js [map.txt ...]`** -- hazards sealed inside a structure (no way in); typebuild fills such pockets (Evgeni 2026-12-12: "weird spikes inside nowhere"). **`tools/splitmove.js <level>`** -- a structure's drawing that comes apart (part moved, part not); rules.js "split move".
- **`tools/opengate.js <level>`** -- flying exits that reach their portal in open air, not a corridor (typebuild JOIN_CORR builds it); rules.js "open gate". **`tools/patcheck.js <level>`** -- structure pattern motifs touching the outline or not centred in their structure (OFFCENTRE); rules.js "pattern edge". **`tools/structmotion.js <level>`** -- do the structures visibly change as often as the deco (DULL windows; minimal.js's colour wave is the fix); rules.js "structure motion". tools/popin.js also flags VANISH (deco switched off while in view).
- **`tools/slopeinline.js <level ...>`** -- slopes left bare in a dressed level whose flat edges have nested inlines (Evgeni 2026-12-12: "the line has no texture at all like the other pieces"); rules.js "slope inline"; minimal.js crystal draws the slope's inlines.
- **`tools/bandride.js <level> [--route r.json]`** -- route stretches on GD's ground, a band floor or a band roof (Evgeni 2026-12-18 on the RGB dream: ball / spider "should just die" there); exit 1 on any; typebuild puts blocks under such a stretch (`brief.edgeFill: false` = off), test `node tests/bandride.js`; tools/sketchlevel.js face seals keep sketch levels at 0.
- **`tools/decoair.js <level ...> [--fix [--narrow]]`** -- structure design pieces (T1 squares / triangles) over cells the player's space reaches (flooded from <level>.planned.json): a fixer block dressed with a whole strip of its neighbour hung a 4-row column over air (GDLM 120, 2026-12-20); dressblock.js clips its copies to the cell since; rules.js "deco over air"; test `node tests/decoair.js`. tools/wbshots.js `--pos` prints the player's world x, y per frame.
- **`tools/wavepinch.js <spec.json> --route r.json [--dry]`** -- a wave corridor's narrow spot (player windows under 150 ms) widened by
  taking floor peaks / roof dips off their walls while the route clears; typebuild's join check runs it (`brief.pinchFill: false` = off); test `node tests/wavepinch.js`.
- **`tools/graceroom.js <spec.json> --route r.json [--dry]`** -- a transition's grace given back by structure: a hold / tap / no press that dies on a block after a mode or size change gets a D tile (wave) or the first roof carried back to the portal (ball / spider), kept only while the route clears; typebuild's join check runs it (`brief.graceFill: false` = off); test `node tests/graceroom.js`.
- **`tools/earlyorb.js <level> [--route r.json]`** -- route presses that lean on a turned orb's edge (EARLY = pressed before the touch, EDGE = under 5 ticks inside); exit 1 on any (GDLM 121's first GD run died on one, 2026-12-23; `node tests/turned_orb.js`).
- **`tools/loneblock.js <level ...>`** -- one or two blocks hanging alone in the air (a skip blocker dressed as an empty box; Evgeni 2026-12-21: "fixing the bad structures all over the place"); typebuild turns them into saws while the route still clears (`brief.loneFill: false` = off); rules.js "lone blocks"; test `node tests/loneblock.js`.
- **`tools/handpolish.js <spec.json> [--joins [0.9]] [--empty [1.2]] [--floors] [--grace] [--dry]` -- the hand after the generators** (Evgeni 2026-12-22: "we can iterate by hand and fix stuff ... making some maybe gameplay there as well, just by hand"): edits in `specs/<name>.hand.json` ({why, add, del, press, unpress}) tried on the BUILT level in the real physics and refused when the route dies; `--joins` puts a click (a jump over a spike, two flips round one) into every stretch over 0.9 s with no input across a change, on a half-beat, window 150 ms+, needed, the rest of the level untouched; `--floors` fills floor / ceiling notches and joins or takes out lone blocks; `--autos [1.0]` puts a pad on a half-beat into a stretch with no input (the player thrown and back on the same path before the next click: small auto bits, 2026-12-23); `--grace` opens mode changes where a hold, a let-go or a stray tap dies within 0.5 s; writes spec + route, then `make.js <spec> --look`; test `node tests/handpolish.js`.
- **`tools/machinelab.js [--out dir]`** -- the machines and belts inside the living forge's structures, one kind per part, on one sheet (~10 s), before a level is built with a new one.
- **`tools/scenelab.js [scene,...] [--look x] [--out dir]`** -- every background place of the living forge (tools/hellscenes.js) for one part, rendered in ~5 s, to judge a new place before a level is built with it.
- **`tools/playnotes.js <level> [--route r.json]`** -- his notes on Hellgate 1:34 v25 read off the route (Evgeni 2026-12-22): FREE FLIP (gravity portals doing a click's job), STIFF WAVE (short even legs), DIP (a hole before a ground portal), SAME MODE (a mode portal that changes nothing), LONG JOIN (1.6 s+ with no input across a change), EMPTY (1.3 s+ with none inside one part; `handpolish.js --empty` fills them); rules.js "play notes"; test `node tests/playnotes.js`.
- **`tools/roofpocket.js <level> [--route r.json]`** -- narrow notches left in a roof / floor where a flying section's wall meets the join (Evgeni 2026-12-21: "fixing the bad structures all over the place"); typebuild fills them flush with D tiles while the route still clears (`brief.notchFill: false` = off); rules.js "notches"; test `node tests/roofpocket.js`.
- **`tools/spikeedge.js [level ...]`** -- spikes over their structure's edge (the timing knob's nudge past a ledge end; Evgeni 2026-12-12: "put a small spike instead that aligns to the border"); make.js shrinks them flush on every write; rules.js "spike edge".
- **`tools/spikebase.js [level ...]`** -- spikes standing on nothing (no block, slope or spike on the base side, not on the ground; Evgeni 2026-11-30: "a reversed spike"); rules.js "spike base"; `--fix <spec>` gives each a holder block (or takes it out) with the saved route still clearing, typebuild --run does it after make.
- **`tools/flatflight.js <level>`** -- flying stretches that fly level (nothing to do; rules.js "flat flight", typebuild's seed score). **`tools/glowjoints.js <level>`** -- drawn lines (cracks) with rough or folded joints (rules.js "glow joints"). **`tools/motionlab.js`** -> GDLM 97 motion lab: one stretch of a level with its deco triggers, shot every 1/8 s by the probe mod, to see if the pulses and flows move in GD as in the viewer (LABS.md). tools/portalroom.js CROWDED: blocks in the clear zone round a mode change (rules.js "portal room"); rules.js "stretched portal".
- **`tools/dimglow.js <level ...>`** -- lights too faint to see in GD: a blending channel at opacity 0.3 or less (GD adds opacity squared; VISUALS.md "Blending at part opacity"); write `LOOK.glowOpacity(g)`; rules.js "dim glows" (Hellgate 1:34 v26's light shafts, 2026-12-22).
- **`tools/blendlayer.js <level> [--fix]`** -- blending deco GD hides: GD draws a layer's blending objects under all its plain ones whatever their z order (GDLM 84 render lab, `tools/renderlab.js`); lib/art.js draws it that way, make.js lifts them a layer on every write, rules.js "blend layer".
- **`tools/dressblock.js <level> [--bare | --at x,y;...]`** -- plain blocks (bareblocks BARE, a new holder) dressed like their nearest dressed neighbour: its covering deco copied, wide structure strips cut to one block.
- **`tools/waveslidewho.js <level> <route.json>`** -- the block that kills a wave held / let go into each wave exit (wavearm.js `slides` says which exits fail): level the roof / floor step there; a D tile does not save a head-on hit.
- **`tools/gdframe.js [level ...]` -- the generated gameplay seen top to bottom in GD's view, centred, every mode** (Evgeni 2026-11-30: "as a rule we need to see the gameplay we generated top to bottom"): HIDDEN / OFFCENTRE along the route with GD's zoom (about the view's bottom) and our offsets; rules.js "framing"; `--fix`. **`tools/zoomcentre.js`** gives each zoom its centring camera offset -160 (1/z - 1) (make.js on every write, spec `"zoomCentre": false` = off). knowledge/camera_gd.md (his probe runs: GD's real camera, the robot is not banded, the cube dead zone open); test `node tests/gdframe.js`.
- **`tools/lockfall.js <level>`** -- deco locked to the player's height (901 key 59) still locked and shown through a mode change, so it falls with the player (HouseAdventure 2026-12-04: the drawn ball fell with the cube at the PC); lock durations run on the warped clock (GDLM 82); rules.js "lock fall".
- **`tools/bandcam.js <level>`** -- flying / ball bands the camera moves (LIFT: a positive offset carries the floor up; TALL: a zoom out opens the roof over a route with no block over it); rules.js "band camera"; lib/physics.js `offsetBand` models GD's rule (PHYSICS.md "Camera offset and zoom move the band").
- **`tools/bandlab.js [--check]`** -> GDLM band lab: does GD set a flying / ball band from the camera offset / zoom at the portal (HouseAdventure's TV ship, 2026-12-04; knowledge/camera_gd.md "The band and the camera offset", LABS.md). **`tools/camprobe.js make | read <level>`** -- GD's real camera over a stretch of a level by the probe mod, rows in knowledge/labs/<base>_cam.jsonl.
- **`tools/camlab.js [--check]`** -> GDLM 98 camera lab: zooms with and without the centring offset in a ship band, for the probe mod (knowledge/camera_gd.md, LABS.md).
- **`tools/inview.js <level>` -- gameplay out of GD's view** (Evgeni on GDLM 78 v10's wave: "i hit a structure off screen"): the saved route with GD's camera (lib/camera.js, flying bands eased at 4/s), flags the player or a solid / hazard it passes within 1.5 blocks of outside the window for 0.15 s+; judge note "off-screen gameplay", typebuild --run prints it. typebuild walls now carry ONE portal of each kind in a 3-row gate at the player's exit row (a stack set the band by whichever portal was hit).
- **STORY.md -- story transitions** (Evgeni 2026-11-29: "a screen going black, an airplane flying and it \"connects\" with our ship gameplay"): **`tools/storyfx.js`** (blackout, curtain, hand-offs: plane -> ship, kicked ball -> ball, saucer -> ufo, dart -> wave, crate -> cube, meeting the player at the portal on the beat), the orchestrator gives big mode changes one (tools/moments.js), lab **`tools/storylab.js --make --check`** -> levels/lab/gdlm_story_lab.gdlvl, clips page `link:storyclips`; test `node tests/storyfx.js`.
- **STORYFIGHT.md -- fighting the deco** (Evgeni 2026-11-29, the 5th catalogue level: a family of cubes, a sword, skeletons rising from the ground, a ship laser, wraiths): GD's event (3604, 69 = press) and collision (1815 / 1816) triggers in the sim (lib/physics.js "listeners") and the viewer; the kit **`tools/storyfight.js`** (family, skeleton, wraith, sword, laser, hp stages with flash / knockback / slash / chip; a missed monster reaches the family and a hidden spike locked on the player kills), scene `tools/scenes/storyfight.js`, **`tools/storyplan.js <spec> --write`** (the planned presses: a jump per skeleton, a hover that shoots each wraith -> spec `seedPresses`, so make.js only replays them); GDLM 95 `specs/95_the_family.json`; **`tools/storysafe.js <spec>`** (every stop and the corridor held / tapped: no death, no skip; and the waits: stops over 4.5 s, 3.5 s of play with no press); test `node tests/storyfight.js`. v3 (FamilyGuard GDWB, spec `"title"` = the GD name): the family walks the block tops (grounded.js runner), wraith entry marks, spooky world, a short ending with fireworks. **`tools/entrymark.js <level>`** -- a threat in the air coming in from off screen with no mark at the edge 0.8 s+ ahead (rules.js "entry marks").
- **`tools/doorjoin.js <level> [--spec s]` -- how the route meets each mode change** (the coordinator for Evgeni, 2026-12-13, RainbowRoad: "no join should climb several rows into a flying mode, and flying pieces should leave within ~1 row of their door"): CLIMB = 2+ rows up in the 12 columns before a flying portal, MISS = a flyer steering 1+ row in its last 6 columns; a join that keeps a low ground exit's floor to the portal and lets the flyer rise in the air is built (lib/scenejoin.js fromLow with `prev.lowRise`, only where the real section before is known; each flying piece checked from that floor: typebuild runOn -> z.runFloor / runMode / runRoof; GENERATOR_ISSUES g158). **`tools/ringend.js --check <level>`** -- RainbowRoad's ring ending clears and loops (right, down, left, up, right); **`tools/rainbowloop.js <level>`** -- the ring and background cycle the rainbow during the loop (a spawn-trigger chain fired before the turns).
- **`tools/joinarrival.js <level>` -- a new place shown before the player gets there at a section change (teleports: tools/arrival.js)** (Evgeni 2026-11-29: "moving the camera early to that location, and marking where the gameplay will begin"): RUSHED = a press or a hazard by the player in the first 0.2 s after a section change, UNSEEN = the view moves 3+ rows after it with no camera trigger ahead; report.js notes; typebuild's joins build the settle, camera and start mark (BUILDING.md "A new place is shown"); test `node tests/joinarrival.js`.
- **`tools/moments.js <level>` -- transition moments** (Evgeni 2026-11-28: a strong beat at a section change must make something happen): `plan` = the orchestrator's events on those beats (typebuild, effects gateShut / riseReveal / slabsFall / cameraBreath), `check` = the judge's "flat transition" (report.js); BUILDING.md "Transition moments", who does what and the knobs; test `node tests/moments.js`.
- **`tools/typebuild.js <briefs/NN.types.json> --run [--section 3,5]` -- a level from SECTION TYPES in one command** (no lego; `--section` rebuilds only those sections, the rest pinned: the default for changing a built level, BUILDING.md "One section at a time"): song sections + feel -> a type per section generated fresh (tools/sectiongen.js) and checked alone -> joined with portal walls -> make.js (deco pass with a look per section kind, own sky / backdrop per section, one calm effect each via tools/scenes/typefx.js) -> judge report; BUILDING.md section 0 (GDLM 76).
- **`tools/blocklights.js` -- a calm light on the blocks over the whole level, by section** (Evgeni 2026-11-28: "some kind of effect on the blocks on the whole level ... gradiant in change", "not too junky"): breathe / bar / drift / rise on the palette's light channels, chosen by section kind, a one-bar fade between sections; in the structure deco pass by default, `--apply` for a finished level; DECOART.md "Block lights"; test `node tests/blocklights.js`.
- **`tools/glowlab.js [--shots]` -- block lights and hazard looks** (Evgeni 2026-11-28: "glowy designs", "our saws are really dim hazards"): seven lights on one structure set (halo, inner rim, top light, neon, lamps, backlight) and five hazard looks (own hue, blazing, white-hot, lights up) -> levels/lab/gdlm_glow_lab.gdlvl; DECOART.md "Glow and light on blocks".
- **`tools/decotaste.js data | fit | score | labels` -- the deco taste judge** (Evgeni 2026-11-29: "close the cycle"): picture features from his words (`tools/decotaste_feat.py`), fit on his verdicts (knowledge/deco_taste/), 0-10 + reasons with the knob to move; `tools/decoround.js` = judge-driven rounds of block lights; page `tools/decotaste_pagebuild.js` (`link:decotaste`); knowledge/deco_taste/README.md. **`tools/decoanim.js build | render | judge`**: animated combos (breathe, runner round the edges, sweep inside, spike beat) as looping clips, made with `levelmap.js --at` (the map at fixed level times). **`tools/decoguide.js`**: plain advice per look (works / fix / try next, each with its principle and why, knowledge/deco_taste/guide.md: the tools guide a non-expert creator, DECOART.md "The goal"); `tools/decoprofile.js` (whose eye the judge uses), `tools/decopacks.js` (a deco style as data). **`tools/palettecheck.js themes | level`** -- colour combinations as GD creators make them (one dominant hue family, one accent in a scheme, no 40-80 deg discord, ground darker in the sky's hue, few families per level; `built <level>` = the judge's check on a finished level, report.js "Colour"; `levelPalette` / `sectionTheme` = typebuild's level palette and each section's subset, brief `"palette"`; DECOART.md "Colour combinations"; test `node tests/palettecheck.js`).
- **`tools/sectionlook.js <theme> <kinds> [--change subtle|medium|bold|new] [--seed N]` -- the section designer** (Evgeni 2026-11-30: "background deco color changes, and general deco changes between the sections. all in the theme of the song, keeping proper contrasts"; "each section might have its unique items"; "completely changing the textures ... new feels"): per section a block design + 3D, spikes, saws, holders, palette, sky turn (contrast-checked) and its OWN signature items (props + chunk extras), louder sections hotter; `apply(spec, plan)` writes structures.sections + decochunk.sections (scenes/decochunk.js switches each extra per section); showcase `tools/decochunk.js --spec specs/44_hellgate_short.json --only g,h,i,j` (page `link:looks`); test `node tests/sectionlook.js`. **knowledge/layers.md -- the layer plan** (what is in front of what; GD's blend-under-plain and one-sheet order rules) and **`tools/sheetorder.js <level>`** (deco of two sprite sheets overlapping on one layer: GD may flip which is in front; rules.js "sheet order").
- **knowledge/deco_guides.md -- what GD deco guides advise, against our deco** (Evgeni 2026-12-12: guides and videos on colour, structure, layers): rules by topic with have / gap, and the next gaps by gain. **knowledge/deco_study.md -- the 9 deco videos he sent, read on the laptop** (captions + frame sheets): rules by area with the creators' numbers, and the gaps in our deco ranked (slope glow with round pieces, glow clipped at the outline, less glow, a value ladder).
- **knowledge/deco_toolbox.md -- every deco option by who chooses it** (orchestrator / section designer / deco pass extras / set pieces), the hellish theme as the example, and what is not wired yet.
- **DECOBOOK.md -- the deco workbook** (Evgeni 2026-12-02: "see the different intended deco in each part, how they connect ... play a small snippet with the theme. and comment. all collapsible. efficient"): page `link:decobook`, `node tools/decobook.js build | page` (panel `tools/decobook_page.html`): every look on ONE short solved snippet (`specs/decobook/snippet.json`), ~1.3 s a look with make.js `--look`; ThroughHell's parts and joins, the design themes, new backgrounds, the deco chunk looks; notes in db `decobook`. **`tools/islandmotion.js`** -- floating blocks that show a slice of the light pattern instead of moving as one (rules.js "island motion").
- **`tools/decochunk.js build | render | page` -- deco chunk variants**: one 30 s gameplay chunk dressed several ways on the same route (make.js --look), viewer videos side by side on a page with ratings and notes (`link:decochunk`); extras in `tools/scenes/decochunk.js` (capsule light, breathe, spike halos, glow lab styles, livescene creatures); `--spec` takes any built level; DECOART.md "Deco chunk variants".
- **`tools/bgart.js list` -- the background art kit** (Evgeni 2026-12-13: "how do people do real art in the background, like good looking trees, clouds, cities, layers"): trees, clouds, buildings, hills, mountains, sun / moon as small GD mosaics, rows of them as depth layers (one channel each, shade / base / light as additive HSV, aerial perspective), parallax by player-x locks, scenes meadow / forest / city / hell / snow via `scene(name, x0, x1, o)`; lab **`tools/bgartlab.js [--shots]`** -> levels/lab/gdlm_bgart_lab.gdlvl; DECOART.md "Background art kit"; test `node tests/bgart.js`; 11 scenes since 2026-12-14 (+ beach, canyon, underwater, cave, skyislands, factory), one light side, shape variants, focal + frame rows. **`tools/bgjudge.js [--shots <dir>]`** -- the kit's quality bar (objects per block, HSV, layers, focal; value spread, play-band luma, empty view) -> knowledge/bgjudge.json; `--blobs` BLOB (a big plain piece), `--floats` FLOAT (a foot on air / water); test `node tests/bgjudge.js`.
- **`tools/backdroplab.js [--round 2] [--shots]` -- backgrounds that carry the vibe** (Evgeni 2026-11-28: "our backgrounds are pretty weak"): five backgrounds behind the same structures, round 2 the depth one in five colour schemes; DECOART.md "Backgrounds that carry the vibe".
- **`tools/hellsky.js` -- the hell ladder as a level's background** (Evgeni 2026-11-29: "darkish and lava-ish ... dark and fiery"): round 3's depth background per section, its rung from the section kind, colour fades between; the hellgate theme's `ladder: "hell"` + charred blocks; DECOART.md "The hell ladder in the level"; test `node tests/hellsky.js`.
- **`tools/asymlab.js [--shots]` -- asymmetric deco round obstacles** (Evgeni 2026-11-28): six stations (symmetric, heavy behind, narrows in, own crowns, leans up / down) side by side -> levels/lab/gdlm_asym_lab.gdlvl; DECOART.md "Asymmetry around obstacles".
- **`tools/followportal.js <level> [--x x1,x2 | --pass]`** -- portals that follow the player (a group + move-to-player-y + lock-to-player-Y triggers before them), so no route misses them; typebuild's joins do it by default (Evgeni 2026-11-29). The viewer's âš™ "portal names" puts a small name over each portal.
- **`tools/portalpass.js <level> [--fix]` -- portals a player can get past** (Evgeni 2026-11-28 on GDLM 78's wave: "wave portal skips"): the route's inputs near each portal moved, dropped or held -- PASS when one misses it and lives; `--fix` stacks copies over the corridor; the generators do it as they build (sectiongen `gateFill`); gencheck `pass`; test `node tests/portalpass.js`.
- **`tools/orbmatrix.js [--write]` -- which orbs and pads act in which mode** (Evgeni 2026-11-28: the wave ignores jump orbs and pads): the sim's matrix -> knowledge/orb_modes.json, `works(mode, thing)` for generators; PHYSICS.md "Orbs and pads per mode"; test `node tests/orbmatrix.js`.
- **LABS.md -- the lab queue** (Evgeni 2026-11-29: "pending labs in the pipeline always"): every lab level with its open question, status and last result; keep at least 2 ready; run with `probe.js play file:` (no install), read with labvs.js.
- **`tools/triglab.js` -> GDLM 82 trigger lab** (one station per trigger / effect, markers above a flat no-press run) and **`tools/fxvs.js <lab.probe.json> [log] [--shots] [--self]`** -- the game against the sim for triggers and effects (probe mod v0.8.0 "watch": every watched object each frame + screenshots), tick by tick vs physics and vfx, the game's frame under the sim's render; LABS.md "Trigger coverage"; test `node tests/fxvs.js`.
- **`tools/drawervs.js <probe.json> <log>`** -- GDLM 112 drawer lab's probe run vs the sim: which door, path gap, the helper's lead and screen x, when each chunk is first seen (DRAWER.md "GD run 1": the drawing happened off screen).
- **`tools/optlab2.js [--check | --vs [log]]`** -> GDLM options lab 2: the options trigger 2899 key 165 with / without 199 and 170 (Dash's shapes), game vs sim per station (LABS.md; PHYSICS.md "Dash and the options trigger").
- **`tools/labsummary.js`** -- one summary per probe run of our labs (attempts, deaths, the vs tool's game-vs-sim rows) -> knowledge/labs/; run it after each lab run. **`tools/localsync.js`** -- our own numbers from local/ into git (job timings knowledge/timings/pc.jsonl, solve perf knowledge/solveperf/, stems / stuck-helper / mains job results), paths stripped, merge=union.
- **`tools/labvs.js <lab.probe.json> [log]`** -- a lab level's stations, the real game's probe log against the sim's prediction per station (DIFF rows); first run: GDLM 80 orb lab, 8 of 17 differ (PHYSICS.md "Orbs and pads per mode").
- **`tools/arrival.js <level>` -- arrivals without a lead-in** (Evgeni 2026-11-29, for every level: the camera there early, the start marked, a small delay): every teleport's way in -- calm 0.35 s, a mark, a camera trigger met before leaving; towergen check gates on it, report.js notes it.
- **`tools/towervs.js <tower lab .probe.json> [log]`** -- a tower lab's run (GDLM 84 / 85) against the sim: landings per floor, teleports (from / to, speed), watched groups' moves, the zoom over time (LABS.md).
- **`tools/songpos.py <recording.wav> <song.mp3>`** -- where in the song a recording is, moment by moment (JUMP lines where it seeks); with `probe.js play ... --sound` (the playback keeps the music on) and tools/audiolog.ps1 beside it: did a level's Song triggers land (GDLM 89, LABS.md).
- **`tools/minigames.js <level | community id> [--text] [--all]`** -- how a level stops, holds and restarts its gameplay (teleports and their targets, hide / show player, options and player-control triggers, time warp, cameras, text prompts); first study: knowledge/levels/glungus_minigames.md.
- **`tools/orblab.js [--check]` -- GDLM 80 orb lab**: one station per orb / pad row of knowledge/orb_modes.json the game never confirmed (wave pads, swing orbs, black orb dives), for the probe mod hands-off; predictions in its `.probe.json`; PHYSICS.md "Orbs and pads per mode".
- **`tools/portalideas_page.html` -- the portal ideas page** (`link:portalideas`: twelve ways to play with portals, sketch + sim status, his ðŸ‘/ðŸ‘Ž and notes in db `portalideas`; knowledge/section_types.md "Portal play").
- **`tools/actorview.js <level>` -- creatures the player can't see** (Evgeni 2026-11-30 after beating Hellgate: "the demons ... hidden in the chase"): each moved group of 8+ deco objects, per moment as the viewer draws it -- in GD's window, covered by objects in front, contrast on the sky -- and `orphans()` (triggers moving a group that has no objects: the full stitch had cut the auto's demons away; tools/splice.js now keeps B's deco its triggers move). report.js "hidden creature" / "missing creature".
- **`tools/textcover.js [level ...]` -- words GD will not show**: a text object (914) over a block on the same z layer (GD sorts z only inside one sprite sheet, so the block covers it: GDLM 93 v1's "BORING"); plate on B2, words on B1; LETTERS = single letters closer than GD's font (25 units a capital), SMALL = text under 0.45 on screen at its zoom, COVERED = any object drawn over a text along the way it rides (signs: plate T3, words T4; knowledge/text_design.md). **`tools/endbright.py <level>`** -- is the end as lively as the level (frames every few s: light, bright share, colour; DIM END).
- **Coins: `tools/coinkit.js`** (a shiny drawn coin -- glow, sparkles, highlight, bob -- and the catch machinery: a collision block + trigger that fades it up and out), **`tools/coinshine.js`** (every coin a scene hides has a shiny drawn one; rules.js "coins"), **`tools/coinroute.js <level> [--spec s] [--save]`** (the main route takes no coin, a needCoins solve takes all, spec `coins.chutes` waypoints; HouseAdventure: 3/3 in 67 s). The user coin 1329 is a coin in the sim (40 x 40, unchecked in GD).
- **`tools/coincount.js [level ...] [--fix]` -- does GD know the coins**: the record's k64 = user coins (1329), else the complete screen shows none (HouseAdventure, 2026-11-30); io.js writeGdlvl and install.js set it; the format note below.
- **`tools/coinview.js <level>` -- a coin is a choice you can see** (Evgeni 2026-11-30 on HouseAdventure's sofa coin: "otherwise you have to predict that the coin is there"; "if you just go normal way you miss the coin"): UNSEEN = out of GD's view (sceneview's camera + zoom) where the saved coin route (coinroute.js --save) leaves the main route, FREE = the main route takes it; rules.js "coin view".
- **`tools/portalpress.js <level> [--events-out dir]`** -- what a tap, a hold or nothing at each mode change does (Evgeni 2026-11-30, HouseAdventure's ball: "depends what i clicked in the portal"): OFF (out of the play, one tap brings it back), MISSED, STUCK (no way back), DIES; rules.js "portal press"; `--events-out` writes each case's inputs for `probe.js play file:<lvl> --events <f>` (the same press in GD). Coin catches: `tools/coinkit.js` collect `fx` / `celebrate` (hop, flash, rays, sparks, spin, dissolve).
- **`tools/brightness.js <level>`** -- is a level too dark to read its deco (Evgeni 2026-11-30 on GDLM 95 v1): 8 rendered frames, DARK / FLAT per frame by mean luma, near-black share and spread; knowledge/checklist.md.
- **`tools/gatesigns.js <level> [--spec s] [--out f]` -- the mode's name at each section gate** (Evgeni 2026-12-05, for Snow Games: "Ball, Wave, Ship" at the gates): a levelsigns sign that comes in as the player takes the gate, behind the player in the view's top row, riding the camera while read; typebuild brief `"gateSigns": true` -> spec.gateSigns, make.js places them from the route after the deco pass; loosetext / textcover clean on GDLM 110 v2.
- **`tools/glyphs.js` -- themed lettering from GD shapes** (Evgeni 2026-12-15 on the prison code bubble: "the worst font ever ... according to the theme"): words as thick bars on a 4 x 6 stroke grid, styles clean / stencil / block / thin, `THEMES` per theme, drawn the same in GD and the viewer; prisonkit `speech` uses it; textcover.js WORDS warns on sentences left in GD's small font; test `node tests/glyphs.js`.
- **`tools/levelsigns.js` -- text in a level as a designed sign** (knowledge/text_design.md: mounted, plate + frame, one type scale, eases in, out of the play; `lab` -> levels/lab/gdlm_signs_lab.gdlvl). Every word a level shows goes through it.
- **`tools/emptyview.js <level>` -- empty views** (Evgeni 2026-11-30: "some very empty sections - as a rule we need to check for such"): 1 s+ with a 6x6 block hole of bare sky in view (play layers only); rules.js "empty views"; **`tools/bgfill.js`** fills them as a level is built (background towers on the route's camera; decochunk scene `fill`); DECOART.md "Round 6"; test `node tests/emptyview.js`. **`tools/lavafall.js`** -- glowing cracks through the rock and lava streams / falls that flow down, soft lava fountains behind the gameplay (scene `cracks`, `lava`, `fountains`; DECOART.md "Round 7").
- **`tools/bgseam.js <level>` -- one world from top to bottom** (Evgeni 2026-11-30: "a cut in the middle ... half old half new looks ugly"): along the route with GD's camera, GROUND = GD's own ground in view beside designed structures (fix: structdeco `structures.floor`), SEAM = a wide sky layer's hard edge mid-view, END = the sky stopping in view; rules.js "background"; test `node tests/bgseam.js`.
- **What the player sees (DESIGN_RULES.md, 2026-11-30), all in rules.js:** `tools/endscene.js` (BLACK / EMPTY / STILL endings), `tools/loosetext.js` (words with no plate, or too short to read), `tools/beatearly.js` (effects that land before their hit), `tools/hudcheck.js` (a camera-locked HUD off screen, drifting, out of its corner at its steady zoom, too wide, covered), `tools/camjank.js` (zoom punches under a HUD, busy camera), `tools/deathvis.js` (a hidden player's death with no burst); shared run + view + raster in `tools/sceneview.js` (route, else the viewer's, else planned, else a ghost); test `node tests/seechecks.js`.
- **`tools/depthflip.js [level ...]` -- background pieces whose depth order can flip** (Evgeni 2026-11-30 on GDLM 95's moon: "sometimes its hidden sometimes it hides"): a moved group (8+ objects) on B5-B2 passing over static deco of its own z layer -- GD keeps key 25 order only inside one sprite sheet / blend batch; give the mover a layer of its own; rules.js "depth flip".
- **`tools/playtop.js <level> [--fix]`** -- portals / orbs / pads with a block or deco piece drawn over them (make.js lifts them on every write; rules.js "play on top"). **`tools/floorpit.js <level>`** -- a near-black background ridge right over the floor's lit line, which reads as a hole in the ground (rules.js "floor pit"; hellsky lifts its near ridge). **`tools/hazlayer.js [level ...]`** -- spikes on a structure drawn over its body (structdeco puts them on B1, under it; rules.js "hazard layer"). **`tools/fxsnap.js [level ...]`** -- animated light that snaps (0.5+ in under 0.15 s) instead of gliding.
- **`tools/idleprop.js [level ...]` -- props that sit idle after they come in** (Evgeni 2026-11-30 on GDLM 93: "the tetris pops up too early and pieces fall only after a while"): a group of 20+ objects slid into view, then nothing inside it moves for 2.5 s+ (IDLE); scenery that stays is a place, not flagged; rules.js "idle prop".
- **`tools/clickdensity.js <level>` -- sections with almost no clicks, long no-click joins** (Evgeni 2026-12-01 on TowerOfSkill v19): per mode stretch of the saved route, SPARSE under 0.75 presses a second, JOIN over 1.6 s with no click across a mode change; rules.js "click density"; typebuild MIN_PPS by tier and brief maxEdge / maxAcross build against it.
- **`tools/signclear.js <level>` -- signs whole on screen and clear** (Evgeni 2026-11-30 on TowerOfSkill's ending): OFFVIEW (a fifth of a sign out of the view) / OVERLAP (other deco over 15%+ of it, the signature and the trophy); rules.js "sign clear". hudcheck UIBLOT: a dark ring swallowing a HUD icon. **`tools/markvis.js <level>`** -- each checkpoint marker as GD draws it when the player passes: OFFVIEW / COVERED (blocks or deco on a higher layer over it) / DIM / SMALL; rules.js "checkpoint visible" (Evgeni 2026-11-30: the tower's mid-floor banners hung into the roof, under the blocks).
- **`tools/orbneed.js <level> [--x0 --x1] [--block]`** -- is each cube orb on the route really needed: one to three tap lines with the orb taken out (Evgeni 2026-12-02, HouseAdventure: rules.js "orbs used" only drops the route's own press); `--block` searches the blockers that make every orb needed, and make.js runs it on every spec with `"orbsNeeded": true` (sidecar `specs/<name>.orbblock.json`, the level made again with them; knowledge/checklist.md).
  **`--all`**: every orb in every mode against lines of 0-2 taps, ~0.7 s an orb (g197, Evgeni 2026-12-21); needs.js `orbskip`.
- **`tools/triseams.js <level>`** -- big right-triangle faces (693) with nothing of their colour under their seams: GD draws each triangle with soft edges, so things behind show through as streaks (Evgeni 2026-12-02, HouseAdventure's sofa; the cure `depth3d.under()`; DEPTH3D.md Round 16).
- **`tools/offgrid.js <level ...>`** -- play blocks off the 30-unit grid (they lose their design; only spikes / saws may move for timing, sectiongen tuneWindows); rules.js "off grid".
- **`tools/barehaz.js <level> [--fix]`** -- spikes / saws with no design in a dressed level (Evgeni 2026-12-01, TowerOfSkill v13: "spike without deco"): the ones builders add after the deco pass (lastfix, deadend); `--fix` / `dress()` copies the nearest dressed same hazard's design; rules.js "bare hazards".
- **`tools/blockpattern.js <level> [--all] [--seams]`** -- block dressing too faint to read as dressed (lightness spread per block cell as drawn, WEAK windows; rules.js "block pattern"), and `--seams`: two looks meeting inside a structure with no pillar / trim (rules.js "raw seam"; structdeco's seam pillar is the fix).
- **`tools/bareblocks.js [level ...]` -- play blocks left with GD's plain grid look** (Evgeni 2026-11-30 on GDLM 93's cliff: "the blocks dont have texture"): a run of 3+ solids no deco piece covers, in a level where most are dressed; rules.js "bare blocks".
- **`tools/basecolour.js <level> [--fix]` -- GD's own white in a dressed level** (Evgeni 2026-11-30, ThroughHell: bare blocks, white spike rims, white fires): blocks / spikes on a white Obj (1004), two-part objects (fire, smoke, lava tops) with no key 22; make.js colours details on every write and sets Obj on every dressed level (`"objColour"` defaults to `"auto"`, per section look via structdeco; `[r,g,b]` or `"white"` to choose); the check reads each object's default channel where it stands, colour triggers included; rules.js "base colour".
- **`tools/decorepeat.js <level>` -- set pieces that look the same everywhere** (Evgeni 2026-11-30 on ThroughHell's lava fountains): touching deco of one layer as pieces, a loose shape (kinds of object, width, outline; a taller copy is the same), REPEAT when one shape is used more than 4 times; rules.js "deco repeat".
- **`tools/behindplay.js <level ...> [--area 4]` -- bright deco crowding the play** (Evgeni 2026-11-30 on ThroughHell v5.6: "not clear contrasts between objects. like a big mess in that area"): bright blending glow (fountains, crowns, pools) within 30 units of a block / hazard, the floor below and a block's own dressing left out; CLUTTER over 4 block^2 per 3 blocks; rules.js "deco behind play". Sweep 2026-11-30: 9 levels, mostly auto / lab levels; ThroughHell v5.7 0.
- **`tools/holes.js <level ...>` -- holes cut into a floor / ceiling, and CRACK = a block against a slope's low side (a black wedge)** (Evgeni 2026-11-30, ThroughHell v5.6 at 80%: "a hole after the tranistion ( like some merge bug ...) and i insta die there on the floor with the ship"): 1-2 empty cells between solids of one row with solid behind them; rules.js "holes" (WARN). The cause there: typebuild's grace pass took blocks out of the middle of a floor; it now takes only end pieces and hazards. Sweep 2026-11-30: 30 of 103 levels, many of them generator notches.
- **`tools/spikebed.js <level ...>` -- a hazard floor with landing spots** (Evgeni 2026-11-30, TowerOfSkill v10: "i could skip through the floor"): a bed of spikes / saws 6+ cells long with 30%+ bare cells to land on, only where the route can land (cube / robot / ball / spider / ufo on that side); rules.js "spike bed"; test `node tests/towerframe.js`. **`tools/doorcam.js check | add <level>`** -- the view in the first 2 s after a teleport up / down a floor (HIGH / LOW; rules.js "door camera"), `add` = a camera offset per landing that shrinks as GD's camera climbs (towerlab runs it).
- **`tools/popin.js <level>` -- deco that flashes or jumps on screen**: a moved / toggled group seen at its build spot, then moved at once (PORT) or hidden within 0.6 s (FLASH), as the viewer draws it (fireball bursts count as FLASH too: read the group).
- **`tools/decogeom.js <level>` -- the structure deco's geometry** (Evgeni 2026-11-28: "3d or merging issues", "blocks lose their texture"): MERGE3D / WEDGED / INTO / BARE / LONG with spots; report.js Deco line; DECOART.md "Geometry, checked"; test `node tests/decogeom.js`.
- **`tools/grounded.js` -- creatures move by the level's objects** (Evgeni 2026-11-28: "animations should somewhat be together with the gameplay objects"): walkers on real block tops jumping like a cube (`runner`), flyers on a smoothed terrain line (`glide`), as move triggers (`moves`), never a lock to the player's y; `check <level>` flags creatures tied to the player's height (report.js "floating creature"); DECOART.md "Creatures move by the level's objects"; test `node tests/grounded.js`.
- **`tools/splice.js <A> <B> --at <song s>` -- join two levels made apart on one song** (USE_CASES "combine"): B moved onto A's player at the seam, B's groups / channels renamed where A uses them, B's header colours as colour triggers, a portal wall into B's start state; **`tools/hellgate_full.js [--sketch]`** joins Hellgate's gameplay, auto chase and gate ending with it (HELLGATE.md "The full stitch"). **`tools/portalroom.js <level>`**: portal exits with no room (the player touches a block within 6 ticks of a mode change from the air) and portal stacks (3+ kinds within 90 units).
- **typebuild `--jobs N`** checks a batch of seeds in parallel (`tools/lc_batch.js`) and keeps every check on disk (local/typebuild_checks/<physics commit>/), so a rebuild only checks new maps; it writes `seedPresses` (each section's own checked route by place) so make.js solves only the joins (tools/seedsolve.js; Hellgate's 180 s gameplay: 16 min against 1 h 40 +). `brief.sections[i]` counts the song plan's sections BEFORE the long ones are split (the report's sN come after).
- **`tools/livescene.js` -- living scenery in the gameplay** (Evgeni 2026-11-28: "dragons flying shooting something behind us, war of zombies appearing here and there walking"): zombie hordes, dragon fly-bys and strafes as background events placed where open space is in view, dark silhouettes, with checks (fake hazard, in the way, budget, crowding, hidden); lab `node tools/livescene.js lab`; DECOART.md "Living scenery"; test `node tests/livescene.js`.
- **`tools/snowgd.js <level> --events <plan.json>`** -- the Snow Games editor's 3D look built in GD (snow lane + stripes, banks with fences, flag poles for spikes, crash boards, a skier locked to the player turning with the route, a 6 degree camera tilt); `tools/snowcut.js` cuts his editor work into a level (DEPTH3D.md "The Snow Games editor").
- **`tools/levelbudget.js <level.gdlvl> ...`** -- a level's lag budget: objects, triggers by kind, the busiest 20 blocks, objects per animated group (Evgeni 2026-12-04: "make sure level doesnt get laggy"; GD pays per object a move / rotate moves, so keep every animated group under ~1000: tools/snowgd.js chunks its wind / crowd / flora along x, animated only near the player). Report it with each build. Its "trigger work" line = objects x seconds per move / lock / alpha / rotate / scale and the heaviest groups (PERF.md "Objects and lag"). **`tools/objopt.js <level> [--fix]`** -- fewer objects, the same picture and play (duplicates, deco under opaque squares, squares merged within 150 units, twin groups joined); make.js runs it on every write (spec `"objopt": false` = off); test `node tests/objopt.js`.
- **`tools/stilldisks.js <level> ... [--fix]`** -- circles GD pulses with the music by itself (497 / 236 / 50 / 148 / 405; the 12-13 pulse lab) counted per level; `--fix` rewrites through io.js writeGdlvl, which swaps 497 for the still 1764 at 6.25x (the others have no still twin yet). Run on the 5 release levels, Hellgate 90 and Snow Games 2026-12-13 (PR 680).
- **`tools/playsame.js <before> <after>`** -- two versions of a level play the same: the route, no press, held, random taps tick for tick, and every touchable object unchanged; **`tools/lookdiff.js <before> <after> --route ...`** -- the same 16 fixed views rendered with the same presses, pixel share per frame; **`tools/resign.js <level> [--fix]`** -- an old "with Claude" end sign in a built level swapped for today's (PERF.md "The released levels optimized"; test `node tests/resign.js`).
- **`tools/chunkmove.js <level> --route r.json [--cam gd.jsonl]` -- move a huge scene only where it is seen** (Evgeni 2026-12-13 on HouseAdventure, "yes, rework House scenes"): groups of 3000+ objects moved / locked by triggers cut into 120-unit chunks, each jumped into place just before GD's view reaches it and moved only while seen (HouseAdventure 4.2M -> 1.75M object-seconds of trigger work); a static camera cannot do it (it cannot change where the player stands on a sliding table); check with `tools/playsame.js` and `tools/lookdiff.js --camera` (each frame through the level's own camera); PERF.md "HouseAdventure's scenes"; test `node tests/chunkmove.js`.
- **`tools/thin.js <level.gdlvl> [--route r] [--dry]`** -- a heavy level under GD's 40k object cap with its look kept (GDLM 111 at 87.9k, 2026-12-09): deco with no group never in GD's view along the route culled, plain blocks with a block on all 4 sides hollowed (route re-run); towerlab and every "dress" make run it last (spec `"thin"`: true / false). With it the structure deco pass's object budget (tools/structdeco.js `budget` / detail levels 0-8) and towerdeco's effects levels: DECOART.md "An object budget"; test `node tests/thin.js`.
- **`tools/nightski.js` + `tools/nightlook.js` -- GDLM 121 Night Slalom, the night ski course** (Evgeni 2026-12-22: ball, wave, ship, swing seen from above, skis along the real motion, no pulses; v4 2026-12-23: islands, orbs and gates in mid piste, seven places, no lights over the play): the run found on the beats first, the banks cut round it, then the look; DEPTH3D.md "Night ski"; test `node tests/nightski.js`.
- **`tools/seeplay.js <level | version.json.gz> [...]`** -- can the play be SEEN, frame by frame as the workbench viewer draws it (Evgeni 2026-12-23 on Night Slalom v3: "the lights are way too strong", "too little of the screen", "the deco is just the same across everything"): SMALL (GD zoom under 0.8), LIGHTS (added light over the play), WASHED (hazard edges that melt into the ground), GLARE, SAME (one look from start to end); `wip.js put` prints it for every version; test `node tests/seeplay.js`.
- **`tools/nightruns.js [level.gdlvl] [--out dir]`** -- the GD test of a planned level as probe mod run files: the route with shots at the gates, all presses early, all late, the button held through each mode gate, each with the sim's prediction; runs in knowledge/labs/gdlm121_runs.md.
- **`tools/skitrail.js` -- the Snow Games ski trail as GD particles** (2065 locked to the player, key 145 field map from 8 rated emitters; snowgd `--trail <variant | lab>`; LABS.md "Snow trail lab").
- **`tools/hikerfx.js <level> [--scale 1.5] [--rate 360]`** -- a hiker riding with the player, turning smoothly to face where the route goes (top-view levels: Snow Games' ball part, `specs/snow_ball.json`; Evgeni 2026-12-04); deco only, lock to player + rotate triggers about its centre.
- **`tools/heldlab.js [--make]` -- held items lab** (the cube holds a sword, then a flashlight in the dark; scene `tools/scenes/held.js`; EFFECTS.md "Held items"). **`tools/swordlab.js [--make]` -- sword fight lab** (deco goblins and bats come at the cube and are cut down with a death animation, timed on the route; scene `tools/scenes/swordfight.js`; EFFECTS.md "Sword fight").
- **`tools/editorclips.js` -- the welcome page's editor clips** (the house layout page and the Snow Games editor played 5 s headless -> showcase/img/editor_*.webp; showcase/README.md "How a level is actually made").
- **`tools/videolayout.js [<level>] [--video mp4] [--key k] [--url u]`** -- one level's layout page with its video on top (Evgeni 2026-12-04: "similar to the snow games artifact here just for the house ( layout + video on top )"): THE layout player on the gameplay alone (deco and look triggers stripped, checked to play the route the same), the video (tools/video.js) seeks / plays with it; same db as the Snow Games editor; page `link:houselayout`; test `node tests/videolayout.js`.
- **`tools/focuscentre.js <level> --group <g> [--at t1,t2]`** -- is a scene's focal thing in the middle of GD's view (OFFCENTRE past 8% of the half view; Evgeni 2026-12-04 on HouseAdventure's ending; DEPTH3D.md "Round 21").
- **`tools/camzoom.js <level>`** -- camera-locked deco a zoom pushes off screen (measured in GD, GDLM 96 lab: camera-locked deco keeps its world offset from the view's centre, so it zooms about the screen centre; `hold()` pins deco to the world instead; `node tests/zoomlock.js`; DEPTH3D.md "Round 8.3").
- **`tools/earlylock.js`** -- camera locks (901 141 / 142) before ~0.8 s, off screen on the first attempt (EFFECTS.md "parked").
- **`tools/machinery.js`** -- a feature's machinery left visible (unhidden 2902 / 2064, checkpoint flags in classic levels, reset portals stretched over a room or in the last 6%). **`tools/startfade.js`** -- a black cover over a first attempt's first 0.9 s when the camera changes or the player teleports then (GD parks the camera; rules.js "start fade"). **LIVES.md -- lives and checkpoints** (Evgeni 2026-11-29: "5 lives, where we have checkpoints in a level"): persistent items + a start lane that teleports to the last checkpoint, built by `lib/lives.js`; items (pickup 1817, instant count 1811) in the sim, a restart keeps persistent items in "you play"; `tools/lives.js add | check | spots <level>` puts N lives on any classic level, **`tools/deathroute.js <level>`** (a GD probe run that dies once after every checkpoint, one press list per attempt: mod v0.9.0 `runs`; LIVES.md "v16"), `tools/liveslab.js` -> GDLM 87 lives lab, `tools/itemkeys.js` the item keys census; test `node tests/lives.js`.
- **DEPTH3D.md -- 3D-style gameplay on a table** (Evgeni 2026-11-29, his sketch: a fixed iso view, the path marked, "like 3ddash ... on a table and more controls"): `tools/depth3d.js` (the model + 7 readability rules, `check <spec> [level]`), `tools/depthprops.js` (props on the table: the closet, the cat pushing a cup and chasing the cube; `node tests/depthprops.js`), scene `tools/scenes/depth.js` (spec `depth`), lab `tools/depthlab.js --make` -> GDLM depth lab; test `node tests/depth3d.js`.
- **GDLM 90 cat and tv -- the 3D story level** (DEPTH3D.md "The story level"; Evgeni 2026-11-29: two kitchen tables, into a TV as the ship, out into the room as the ball, into the computer): `tools/story3d.js --make` (the builder), `tools/depththeme.js` (themed stand-ins: the kitchen), `tools/tvscene.js` (the ship on a TV screen: bezel, clouds, channel switch, planes, the hit), `tools/roomscene.js` (the side-on room), `tools/scenes/story3d.js`; **`tools/storyloop.js <builder | spec>`** -- the self-iteration loop (build, gates, a frame per story beat -> a captioned sheet to judge); `tools/taproute.js` (save planned taps as the route when they clear); `tools/routesave.js <level>` (the same for a build's exact `{events}` route, e.g. towerlab's .planned.json); **`tools/songfit.js --at t1,t2,...`** (which song's instrument layer changes land on a level's part changes, with its start offset; works in the cloud from the committed stems).
- **GDLM 90's room and ending** (DEPTH3D.md "The ball room", "The ending: GD inside the computer"): `tools/ballroom.js` (the ball run as a 3D floor plan: a gravity flip rolls the ball wall to wall, roof blocks = furniture on the far side, the same cat), `tools/monitorscene.js` (a small GD level played inside a 3D monitor, LEVEL COMPLETE, the room stays lit).
- **`tools/cinemalab.js [--make]` -- the cinema lab** (Evgeni 2026-11-28, after a story level: onto a 3D table, a fake death at a wall, a spinning ship): camera zoom / rotate / offset, shake, hide / show player, ghost trail as `tools/effects.js` T helpers, scene `tools/scenes/cinema.js`; keys and recipes in EFFECTS.md "Camera and player triggers" (they show only in GD).
- **`tools/hellgate_auto.js` -- Hellgate's auto part, the chase** (180.7-215.4 s: autobeat `--offset` + hellgate deco + the chase kit's demons, dragons and fireballs aimed at each dodge's would-have-been spot; AUTO.md; `node tests/hellgate_auto.js`).
- **`tools/chaseover.js <level>` -- Hellgate's chasers over ANY played level** (Evgeni 2026-11-28, the showcase clip: "three demons chase me when I play"): demons on the level's own blocks (grounded.js walker), dragon fly-bys, fireballs landing behind the player; deco only, the saved route checked the same. GDLM 80 (`briefs/80_hellgate_chase.types.json`, typebuild, song 191.4-215.4 s) + `levels/gdlm_80_hellgate_chase_chase.gdlvl` is the clip's level; `tools/showcase_clip.py` / `tools/showcase_hero.py` make the hero.
- **`tools/arcade.js` -- GDLM 93 Highscore, the arcade auto** (Evgeni 2026-11-29: auto on top while pong plays below, then on the bottom while tetris plays above): three autobeat pieces spliced (a lane raised with splice `dy`), a static camera chain at zoom 0.5, games from **`tools/arcadefx.js`** (`pong`, `tetris`, `plan`); AUTO.md "GDLM 93"; test `node tests/arcade.js`. The viewer draws static cameras (1914) since then.
- **`tools/gridfx.js` -- computed panels for any level** (Evgeni 2026-11-30 on GDLM 93: Game of Life, a live equalizer from the stems, the song's waveform along the floor, a self-playing snake eating dots on the beat): grids as one object per cell + alpha triggers only where a cell changes, panels locked to the player; lab `tools/gridlab.js` -> levels/lab/gdlm_grid_lab.gdlvl; EFFECTS.md "Computed panels"; test `node tests/gridfx.js`.
- **`tools/autojank.js <level>`** -- how jumpy an auto level looks (hops, gravity flips, turns a second); autobeat `calm` lowers it (AUTO.md "Calm auto").
- **HELLGATE.md -- GDLM 44, the benchmark level** (our first uploaded one; Evgeni 2026-11-28): the target -- the whole song, gameplay to 176 s, ~40 s of auto (visible, then weird), ~16 s of animation to the ending -- the order of work and where it stands. Its ending animation: **`tools/hellgate_ending.js`** ("the gate closes": chased to the gate, it closes on them, 215.4-232 s, standalone from song 213.8 s; `parts()` for stitching; test `node tests/hellgate_ending.js`); the chase kit **`tools/hellgate_chase.js`** (running demons, dragons, fireballs, shared with the auto part; test `node tests/hellgate_chase.js`).
- `tools/mapbeats.py` (beat and bar lines over a levelmap.js picture). `tools/hellgate_build.js` -- GDLM 44 v3's builder: song part + local grid -> sections -> brickpick / fly-path -> specs/44_hellgate.json (+ .plan.json). **`tools/planbuild.js <briefs/NN.plan.json>`** -- the same builder with the section plan as data, for any level (GDLM 73 sunny streets; LEGO.md "The same builder for any level").
- **Outside sources** (knowledge/external_sources.md): level databases and dumps, creation tools, record and tier lists (Pointercrate, AREDL, GDDL), other AI level makers, with APIs, terms and how each helps.
- **`tools/record.js auto | auto off | start [--name X] | stop | status` -- record Evgeni's own GD plays with game sound, no Game Bar** (Evgeni 2026-12-04: "i cant do this manually", and he will not dig through folders or logs): `auto` records whenever GeometryDash.exe runs (red dot in the tray, `tools/rectray.ps1`), stops when GD closes, saves `~/Videos/Captures/GD play <time>.mp4` (ddagrab -> the first H.264 encoder that really encodes 5 test frames: h264_nvenc, h264_amf, libx264 -- Gyan ffmpeg 8.1+ lists nvenc but needs NVIDIA driver 610+, so the laptop (driver 573) records on its AMD chip, ~22% of one core at below-normal priority, 2026-12-12; ffmpeg found on PATH or winget's Gyan folder; sound by `audiolog.ps1`, segments joined after fullscreen drops) and then, GD closed, **`tools/playcut.js --auto`** cuts every clear (progress bar, tools/runs.js) to `... clean.mp4`, the pure recording (Evgeni 2026-12-04: no text, details go in the description; `--cards` adds a title + credits) (`--from/--to` by hand, `--scan`; test `node tests/playcut.js`). The session hands him the finished video in chat; he never looks for files. His uploads: `knowledge/youtube.json`.
- `examples/` -- levels the user made in the game, for reference and as format ground truth.
- **`examples/release/` -- the 5 release levels as ready-to-import `.gdlvl` files** (Evgeni 2026-12-01: "only the released"), named by their GD upload names, with a README (version, song, install, rebuild); copies written by **`tools/examples_sync.js`** from `knowledge/release_levels.json` `level` (release_data.js runs it); a level thread that moves its release file runs it in the same commit; test `node tests/examples_release.js`.

All the library code runs in both node and the browser (no build step, no dependencies).
Keep it that way: one copy of the physics, used by the checker and the viewer alike.

## The format (confirmed on a real GD 2.2 export)

- A `.gdlvl` is `base64url(gzip(record))`. The record is a plist `<dict>`: `k2` name, `k3`
  description (base64url), `k4` level string (base64url(gzip)), `k45` custom song id,
  `k48` object count, `k64` user coin count (GD shows coins on the complete screen only with it), `k134` the player's deaths as `%,count,%,count...` pairs (normal mode; read from his RainbowRoad v3 save, matched his recorded deaths 2026-12-12), `k21` 2 = local level, `kCEK` 4 = level.
- Level string: `header;obj;obj;...;`. Object = `key,value,...`: 1 id, 2 x, 3 y,
  4 flipX, 5 flipY, 6 rotation (deg), 21 colour channel. 155 = GD 2.2's colour-batch
  index: objects sharing a value get ONE colour in the game -- never write it (tools/io.js strips it; ART.md "Colour"). Header `kA4` = start speed (0 = 1x).
- One grid square = 30 units; x,y are object centres; ground top is y=0.
- `node tools/roundtrip.js examples/*.gdlvl` must print `ok` -- re-serialising a real level
  gives back the same record and the same objects.

## Physics sources

- camila314/gdp (branch 2.2): hand decompilations of GD 2.2 physics functions -- speeds, gravity,
  jump, landing snap (15), fall clamp (15), orbs, pads.
- iArtie/GD-2.2081-Decompiled: full 2.2081 decompile (some decompiler errors).
- Open-GD/OpenGD: a 2.1 reimplementation -- hitbox sizes, the 0.9 slow factor on vertical motion.
- gdsolver/gdsolver: an existing 2.2 "is it beatable" solver with measured constants; worth
  reading before reinventing anything.
Values live in `lib/physics.js` (SPEEDS) and `lib/objects.js`. Every other object's kind and hitbox
comes from OpenGD's object data via `tools/import_opengd.js` -> `lib/objects_extra.js` (facts only;
OpenGD is GPL, so its file is not copied in). Rule there: hitbox + not solid + not trigger = hazard,
so anything with a hitbox that is NOT a hazard (portals, coins, toggle orbs) must have its own entry
in `lib/objects.js`. Missing that once let the sim pass through Stereo Madness's pit spikes (id 9).
The rule also misfires the other way: OpenGD gives 37 block-outline / plank pieces type 0 (solid) but
leaves them out of its solids list, so the import called them hazards; `SOLID0` in lib/objects.js
fixes them (Deadlocked's 1202 ball lanes); the lettered helper blocks (type 40) were made killers the same way. Check OpenGD's type column (lib/objects_art.js) after an import.

## Calibration -- checked against the user's game

How: the user says "record", "reshoot" (close the current file, start a new one) or "stop".
**A recorded run counts as checked only when its agreement is computed** (the user, 2026-11-24: "how didnt we catch my
runs"): `tools/replay_run.js` writes each attempt with what really happened (top level) and the sim's replay of the same
presses (`sim`) apart, and `agree` from one rule (tools/attempts.js agreeOf); `node tests/attempts_consistency.js` fails
on a line whose fields contradict, lack the sim side, or no longer replay the same on today's physics. A user clear the
sim does not finish is a âš  mismatch with the sim's death point, never drawn as the user's death.
**After every user recording, look for colours the game drew differently** (the user, 2026-11-24: "why we never saw it",
after GDLM 67's deco came out pure white): `python tools/whiteframes.py <video>` flags frames with tall pure-white shapes
inside the game (contact sheet + seconds in local/whiteframes/), and `node tools/channels.js <level>` (score.js gate
"channels") finds deco on a colour channel nothing defines. Compare flagged seconds with the viewer at the same level time.
Run `tools/record.sh start` in the background (it also logs the user's GD inputs, only GD's jump keys/click while GD is in front, to local/inputs/, and the PC's own sound by WASAPI loopback, tools/audiolog.ps1, next to the video; both for tools/replay_run.js; PHYSICS.md "Fidelity"; GD's music must be ON in GD's settings for the sound to align attempts -- with it off, the replay falls back to the progress bar) (whole screen, 60 fps, Desktop Duplication, to
Videos/Captures/GD claude-rec <time>.mkv) and `tools/record.sh stop`. Whole screen rather than
the GD window by title: a window capture looked "frozen" once, but the user had only tabbed out
on a paused screen -- and the file was deleted on that wrong guess, losing their run. Never
delete a recording; to check one, look at frames all through it, not just the first and last.
Game Bar (Win+Alt+R) also works, at ~30 fps, but records whatever window is active -- the user
got clips of the Claude app. Best runs: practice mode with "Show Hitboxes" on. Track the lime cube by colour per frame with
real frame times (`python tools/track.py VIDEO --from S --to S`: pts from ffprobe, never an
assumed rate; `--rows` gives ground/ceiling lines, `--sheet` a contact sheet).
At 1080p one unit is exactly 3.375 px (a block is 101 px). GD's camera moves up and down, so
measure heights against something in the level (ground line, a ceiling), never the screen.

Confirmed:
- Cube jump: matches the recording to 1.8 px rms (0.5 unit) over a whole arc
  (`node tests/jump_video.js`). So 1x speed timing, yStart, gravity and the 240 Hz / 0.9
  stepping hold.
- Spike hitbox 6x12 centred, orb box 36x36: seen in a hitbox-on frame.
- Object 1338 is a 45-degree slope (its hitbox outline is the staircase in the recording).
- Red orb 1.38 x yStart: the user's upside-down dive in the recording bottoms out 122 units below
  the ceiling; the sim gives 124. Measured against the ceiling row's top edge per frame (the
  camera drops during the dive).
- The cube has no head bump: its outer box grazing a block's corner from the head side does
  nothing, only the 9x9 inner box kills (the same dive clips a ledge corner and carries on).
- The wave does NOT slide on a block face without a D block (1755): it flies into the face and dies with its centre
  ~2.5-3 from it (probe logs of the live scenery lab, 2026-11-28, 3 of 3; the sim now dies on the game's step). Only the
  band's floor and roof hold a wave flat. (The older note -- slides on a block top, dies at its end, GDLM 44 videos
  2026-11-23 -- is kept for D-armed slides.) PHYSICS.md "No slide on a block face".
- A wave is neither snapped onto nor held under a CEILING slope (no D tile), and its whole box kills it there (Hellgate 1:34
  v16 probe run, 2026-12-20: GD's wave stayed 7 units above the sim's from a release under a ceiling slope, then died on
  tick 7479; with both rules the sim matches GD's y to the unit and dies on the same tick). PHYSICS.md "Wave under a ceiling slope";
  `GDLM_WAVECEIL=1.5 GDLM_WAVECEILSNAP=1` = the old rules. routecheck: only Hellgate 1:34 changes.
  Upside down the same (v19 / v20 probe runs: an unarmed upside-down wave rising beside a 45-degree ceiling slope flew past it
  14.5 under its line where the sim slid it up the slope; with the rule the sim dies on GD's tick 7032); `GDLM_WAVECEILFLIP=1` = the old
  ride, routecheck: no saved route changes.
- The wave dies flying head-on into a slope (down into a rising 45-degree floor): GDLM 44's zigzag,
  2026-11-23_03-11-47.mkv ~25 s. The sim had let it ride up the slope.
- The teleport portal (747) fires on a 25 x 90 box centred 12 units right of the object: the user's hitbox-on Deadlocked
  practice run (2026-11-24_00-33-07.mkv, 196.33 s) shows the ship leave the exit ~10 units further right than a centred
  box gives; with it Deadlocked is beaten in the sim (2026-11-25).
- Saws by the level's "Fix Radius Collision" (header kA39, on in every level we write, off in the mains but Dash): on = centre
  distance < half the player + radius, off = the player's rect against the circle. Evgeni's room-mover lab clear
  (2026-11-27) passes a saw the rect test kills; with it all 3 attempts end on the game's step. The same runs confirm a
  portal of your own mode re-sets the flying band. PHYSICS.md "Fix Radius Collision"; `node tests/fix_radius.js`.
- GD 2.2's jump snap, a 10-unit foot margin on block tops (not 15), x as a 32-bit float, and turned hazards against the
  spinning player's turned box (2026-11-26, probe mod logs of 21 main levels, each attempt's own presses): with them the sim
  dies on the game's death step on 14 of the 21 mains and on GDLM 44 / 64; before, on none. The cube remembers the block
  GD's collision loop meets last (lowest 100-unit section, earliest object), breakable 143 never snaps. PHYSICS.md "Jump
  snap, foot margin, 32-bit x".
- On top of that (2026-11-26, PHYSICS.md "Landing jump and slopes from the probe logs"): a jump on a button held through a
  landing goes the next tick at full speed (no gravity on its first tick); the cube (and wave) sits on a slope at
  x + 15 tan(angle/2), is held at the top a tick, then launched (7.405 on 45 degrees). With them GDLM 62's 62 s run and
  Clubstep's first attempt match the game at every frame. Yellow pad: vy 16.000 in cube and ship ("auto play area" run).
- From the user's ToE / ToE2 / Hexagon Force / Deadlocked runs (2026-11-26, probe logs; the log's p[8], p[9] are the
  per-tick position, p[7] the speed factor): speed portals 2x / 3x are 51 / 65 wide (not 34), the orb flag outlives a
  release by a tick, turned portals touch by their turned box, a -53 degree teleport moves the full key 54, a ship slides a
  ceiling slope and is launched off its low end, ship -> UFO keeps a quarter of vy. PHYSICS.md "The user's ToE / ToE2 /
  Hexagon Force / Deadlocked runs".
- A cube's launch off a floor slope's top grows with the ticks it rode the slope: full (7.405 x the x-speed ratio) after 24
  ticks, a share ticks/24 before (2026-12-21, 390 probe logs swept with `probe_frames.js <log> <level> launches`: 2x rides of
  19 / 20 ticks launch 7.290 / 7.673 = 9.208 x 19/24, x 20/24; Hellgate 1:34 v21 died on it). The random tower's run found the same
  rule for every mode and for ceilings the same day (lib/physics.js launchOff; never under 0.4 of the full launch, ball / flying
  modes 0.75 of it); `GDLM_SLOPETIME=0` = the old fixed shares. PHYSICS.md "The launch off a slope".
- A zoom out set just before a flying portal grows GD's band about its centre (height H / z at the zoom's target), so the
  floor drops too: Hellgate 1:34 v22's smooth ship (zoom 0.9, band 90-390) glided through y 90 in GD and died on the saws under
  it; with the rule the sim falls with GD tick for tick (2026-12-21). `GDLM_ZOOMBAND=bottom` = the old floor-kept band;
  knowledge/camera_gd.md "A zoom before a ship portal".
- A cube falling past a rising slope's foot (feet more than 10 under the foot's level) is not caught by the slope: it hits
  the block under it (Evgeni's auto hellgate probe logs, 2026-11-28; PHYSICS.md "A cube falling past a slope's foot").
- A forward teleport (2902 -> 2064) FIRES the x-triggered triggers it jumps over (GDLM 87 run 2, 2026-11-29: a burst at
  c.x - 66 and a "show player" at x 75 fired on every respawn teleporting from x 63 to c.x). A backward one does not re-fire
  them (GDLM 85). The sim does not model it yet (open). LIVES.md "v7".
- A trigger SPAWNED into a group a toggle switched off does nothing (GDLM 104 v2, 2026-12-04: a 1912 random's spawn-only
  link in an off group never fired, so floor 2 never picked). lib/physics.js skips it since then. RANDOM_LAYOUTS.md.
- Random 1912 chains with spawn-only links and spawn-only pickups (62) work, and persistent items keep a rolled layout
  through respawns (GDLM 104 v3, 2026-12-05). Open: two fresh loads both rolled the same tower. RANDOM_LAYOUTS.md.
- A respawn teleport replays the shakes (1520) it jumps over (Evgeni, the tower: "the level shaking"): tools/lives.js add puts
  them in a group per checkpoint span that tp_k switches off first (`lives.js noshake <level>` for a finished one). LIVES.md.
- Lock to player Y (901 key 59) ignores spider teleports: a locked group stays put while the spider flips (RGB dream v15
  laptop run, 2026-12-13); ball and cube follow it. Move such deco with collision-spawned moves (RECURSION.md "v16").
- Group ids stop at 9999: a trigger aimed at a group past 9999 does nothing in GD (Hellgate lives v7, 2026-11-30: its HUD
  groups 10150+ never locked or hid). Allocate groups below 10000; `tools/machinery.js` flags any past 9999. LIVES.md "v8".
- A camera lock (move 141 / 142) fired before ~0.8 s never engages on the FIRST attempt after entering a level (the camera is
  parked; the object stays where it was: GDLM 87 run 2); fired later, or on any later attempt, it works and rides a teleport.
  EFFECTS.md "The camera on the FIRST attempt is parked".
- A zoom grows a flying / spider band about its MIDDLE, the floor kept over the ground: GDLM 120's spider band 630 / 900 at
  zoom 0.7 has GD's roof at 957.9 = 900 + (270 / 0.7 - 270) / 2 (v6 / v7 probe runs, 2026-12-21); the sim had put all the
  growth on the roof (1015.7). And a spider teleports on a landing only while the button is still down (v7: released a
  tick before landing, no teleport, died at 63.5 s; the sim had kept the orbs' one-tick grace). lib/physics.js offsetBand,
  `GDLM_ZOOMBAND=top` / `GDLM_SPIDERKEEP=1` = the old rules; knowledge/labs/gdlm120_v6v7_split.txt.
- An upside-down rider whose centre is past a ceiling slope's low end (only the slope's corner touching, a flat block carrying on)
  stays level, vy 0: GDLM 120 v8 probe run, a spider teleported onto that seam stayed on the ceiling; the sim had given it the
  slope's speed (-5.77) and dropped it. lib/physics.js `CEILSEAM`, `GDLM_CEILSEAM=0` = old; knowledge/labs/gdlm120_v8_death.txt.
- A spider teleported onto an upside-down 45-degree slope rides it on its foot point (centre + h tan(angle/2)), level, and leaves
  at vy -2.962 like the upside-down cube, not at the slope's full speed (GDLM 120 v9 probe run). lib/physics.js `SPSLOPE`,
  `GDLM_SPSLOPE=0` = old; `node tests/spider_slope.js`; knowledge/labs/gdlm120_v9_death.txt.
- A launch off a slope's top grows with the time ridden: full after 24 ticks, 0.4 at least; ship / UFO / ball 0.75 of it; spider
  and robot ride slopes on the cube's foot point (GDLM 120 v10 run, every logged frame now within 0.02 units). PHYSICS.md "The
  launch off a slope"; `node tests/slope_launch.js`.
- An upright cube RISING into a ceiling slope dies the tick its centre comes within 15 / cos(angle) of the slope's line (21.2 at 45
  degrees): the full Hellgate's GD run (2026-12-23, dead on tick 6413, a yellow pad under a sloped ceiling); the sim had pushed it down
  and gone on. lib/physics.js `CEILHEAD`, `GDLM_CEILHEAD=0` = old; the robot by the same rule is unmeasured, and so is an upside-down
  cube's head on a floor slope; `node tests/ceil_head.js`; routecheck: no saved route changes. knowledge/labs/gdlm121_full_run3.txt.
- A wave slides down a 45-degree slope only while its box touches a D block (1755), at 7.07 (5 / cos 45) over the slope's line, from the
  tick its middle is past the floor's edge; on the first tick clear of the last D block it dies (the full Hellgate's second GD play,
  2026-12-23, dead on tick 6627; the sim had 11.2 and let it ride). So an armed floor that goes on down a slope needs D blocks down the
  slope too. lib/physics.js `WAVERIDE`, `GDLM_WAVERIDE=0` = old; `node tests/wave_ride.js`; no saved route of the 63 other wave levels
  changes; upside down and slopes going up unmeasured. knowledge/labs/gdlm121_full_run4.txt.
- An orb turned off the grid is touched by its turned box and the player's turned box, both ways (the full Hellgate's GD run,
  2026-12-23: three -45 degree dash orbs taken 5-9 ticks later than the box around them gave; now 0-3). Press a turned orb well
  inside it. lib/physics.js `ORB_OBB`, `GDLM_ORB_OBB=0` = old; `node tests/turned_orb.js`; PHYSICS.md "Turned orbs".
- A swing flips on the press's own tick, and a button held through a ball gate flips the ball on its first landing (GDLM 121 runs, every logged
  tick within 0.13 units). Under a static camera a flying band closes in from GD's sliding ground: Free Mode (key 111) on those portals
  (a second free portal of the same mode leaves no band either, `GDLM_FREESAME`).
  GD adds blending objects at opacity SQUARED: `LOOK.glowOpacity`. PHYSICS.md "Night Slalom in GD", VISUALS.md "Blending at part opacity".
- A spider's teleport is judged from where it put the player, not from the floor it left: a column its box only brushes on the
  way does not catch it (GDLM 120 picks 2-2-2-2-2 run, tick 33369: up into a spike). lib/physics.js `SPIDERFROM`,
  `GDLM_SPIDERFROM=old`; `node tests/spider_from.js`; PHYSICS.md "A spider teleport past a column".
- Flipping gravity halves vertical speed (blue orb and ceiling blue pad in the recording move at
  half the decompile's velocity). The decompile's ringJump alone does not show this.

- Mode accelerations in the user's Clutterfunk recording (60 fps): cube +-0.78, ship hold +0.40 /
  release -0.25, ball +-0.47 units/frame^2 -- the sim gives 0.778 / 0.389 / -0.248 / 0.464
  (`node tests/modes_video.js`). So the ship's per-tick physics is right; the Stereo Madness
  ship-height mismatch lies elsewhere (a ship seated on a block keeping its fall speed would fix
  Back On Track's case, but gdsolver's model zeroes it, so that is not in). No clean UFO stretch yet.
- Vertical speed lives on a 0.001 grid (every velocity step is rounded). Took the jump-vs-video
  fit from 1.8 to 1.3 px rms.

Second ground truth: real-game input plans. gdsolver publishes, per official level, inputs that
clear it in GD 2.2 (240 Hz ticks). `node tools/tas.js [n]` plays them through our sim: where we
die and the game did not, we are wrong right there. Plans go in `local/gdsolver/` (copy from
gdsolver's `data/`, never committed). `node tests/tas_progress.js` is a ratchet of how far each
level gets -- raise its numbers when a fix gets further, never lower them. Facts found this way:
slab (40) hitbox is centred; ids 5/73/80 are scenery; every slope skin is a slope; GD 2.2's own
decoration list (`lib/objects_gd22.js`) beats OpenGD's 2.1 table; an upside-down cube that walks
off a ledge can still jump until it falls faster than 2g (GD bug; only with "Fix Gravity Bug" off -- in our levels, kA32,1, it
cannot: GDLM 120 GD run 2026-12-20, lib/physics.js COYOTE_FIX). Polargeist gets to 909/925.
More facts from the plans (2026-11-22): a plan's tick t is our step t-1 (orbs at the edge of their
reach decide it); an orb touched at the end of either of the last two ticks takes a press (GD's
touched-orb list carries over a tick); hitboxes and saw radii grow with the object's scale (keys
32, 128/129); id 143 is a one-way platform (land on it, never dies); 661-664 and 1903-1905 are
slabs, not hazards; a blue pad flipped with key 5 faces down; move triggers move by 30 units a
block. Plans now reach (blocks): 9: 343, 11: 288 (mini), 13: 116, 19: 100, 22: 81 (it jumps off
blocks a move trigger raises).

Open mismatches the plans show (not understood yet, do not paper over them):
- ~~Stereo Madness's ship hovers ~0.5 unit lower~~: its plan clears since 2026-11-26 (stair snap + float x + held
  landing jump, from the probe logs: PHYSICS.md "Landing jump and slopes from the probe logs"). Hexagon Force's ship (lv16, 141) still
  grazes a saw after riding a ceiling slope: likely the slope rule (PHYSICS.md queue 4b).
- Theory of Everything (lv12, 34) and its sequel (lv18, 106): after a pink orb the cube is ~30 units
  too low to land on a block with a blue pad; every orb and pad value matches gdsolver's.
- ~~Back On Track's ship ends ~1 block high after a slide (493)~~: its plan clears since 2026-11-26.
- The landing (2026-11-24, corrected the same evening): GD keeps NO released press for landing -- the cube jumps on
  landing only while the button is down (one tick of grace), the user's GDLM 67 frames and GD's disassembly (via
  gdsolver) agree; the morning's long buffer was built on a death-%-fitted clock 0.4 s off. gdsolver's plans that it
  "fixed" (Polargeist, Dry Out, Can't Let Go, Jumper, Time Machine, Clutterfunk) show our cube landing 4-21 ticks late
  there: open. And a cube that landed on the ground jumps no sooner than the tick after (a held bounce every 104
  ticks, as GD and the user's video). PHYSICS.md "Landing buffer", "Frames: the video as the reference".
- In the sim since 2026-11-26 (a cut at vy -4, a guess; the auto lab v11 log gave an exact -13.6 death): an upside-down cube hitting the ground hard dies in the game (GDLM 67's green orb, 3 of 4), a soft touch does
  not; the sim never kills it. Needs the green orb's throw calibrated first. PHYSICS.md "Upside-down cube and the ground".

Modes beyond cube/ship come from gdsolver's measured model and the gdp decompile, checked only
by the plans so far (xStep's ball, Blast Processing's wave): ball, UFO, wave, robot, spider,
swing. Each still wants a recording of the user's own play.

- No flying off into the sky (the user, 2026-11-23: "you cant just fly to the sky"). The sim
  counts 300 units above the highest object as a death; the exact height is not measured.

Assumed (not yet checked):
- Object keys 121 = No Touch and 134 = Passable (both make an object not collide).
- Dash orbs: horizontal at the orb's angle while held; the props 586/588 on them are unknown.
- "Click Between Steps" is OFF in the user's settings: presses land on a frame boundary, not any
  240 Hz step. The solver still allows any step.

## Status of the solver on "cube timings" (examples/)

Beaten: 11 presses plus a dash release, tightest window 17 ms (windows replay-checked since 2026-11-23). Every part of
the level is in the sim: triple spikes, blue orb + ceiling blue pad, slope, dash orb, red orb,
spider orb + pad, the upside-down red-orb dive under a hanging column.

## Not simulated yet

The toggle orb (1594) is simulated since 2026-12-03 (toggles / spawns group 51 on a press, from the decompile; unchecked in GD).
Items: pickup 1817 and instant count 1811 are simulated since 2026-11-29 (LIVES.md, unchecked in GD); item edit / compare (3619 / 3620), count 1611, on death 1812 are not.
The teleport trigger 3022 (to its target group's object, keys 354/345/346 as 2902) and the end trigger 3600 (fired = a clear) are simulated since 2026-12-08 (the rated ladder; unchecked in GD; `GDLM_TP3022=0` / `GDLM_END3600=0` = off).
The teleport orb 3027 (a press while touching it moves the player to its group-51 object, as 3022) is simulated since 2026-12-10 (oSiriS 5.5% -> 27.1%; unchecked in GD; `GDLM_TPORB=0` = off; DIFFICULTY.md "Run 9").
The area move trigger 3006 is simulated since 2026-12-09 (lib/physics.js `areaOff`, read from the 2.2081 decompile's processAreaMoveGroupAction: distance to P1 / camera / a centre group, length, deadzone, inbound, mod front / back, in / out easing, xy / angle / relative; unchecked in GD; `GDLM_AREA=0` = off; DIFFICULTY.md "The rated ladder"). Area tint / fade / scale / rotate and the edit-area triggers are not.
Mirror and dual portals (2902 -> 2064 is a guess until GDLM 85 runs); follow and "move to target" triggers, and a player carried sideways by a moving
block; speed-dependent ring scaling for ball/UFO; spike slopes (any slope skin that kills is
treated as a plain slope -- unchecked).
Simulated but checked only by the plans: mini size (gdsolver's measured values), move/toggle/spawn
triggers (x-crossing, touch and spawn firing, GD's easings), ceiling slopes, turned hazard boxes.
The viewer draws moving objects where they start.

## Rules

- **In the viewer, everything that exists can be seen at once; nothing waits on a solve to be visible.** A level or
  build stage with no route runs as a ghost (the camera at the level's speed, portals honoured), and its level map is
  drawn in the page from the layout; solving for the route is an option, never the price of seeing it.
- **Every top-level section of a page we make folds** (Evgeni, 2026-11-26: "need to UI of a top level section to be always
  collapsible, lets put that somewhere as a rule when we make those"; the catalogue was "heavy with stuff. long long info"):
  catalogues, the viewer's panels, boards, report pages. A header that folds its section, remembered per viewer, long
  explanations folded by default, short text on cards. The lego catalogue does it with `data-fold` (tools/lego_page.html).
- **More than ~4 buttons in a row fold too** (Evgeni, 2026-11-27: "any UI as well over some kind of view. everything under collapsible
  sections above like 4 buttons"): a control row longer than ~4 sits behind one â–¸ label (folded by default, remembered); the
  one or two main actions (play, build, save, send) stay outside. Cards in a long list (themes) start folded to one line.
  Example: tools/designs_tab.js `FR()`.
- **Notes and marks on our pages: autosave, send to Claude, fold what is seen** (Evgeni, 2026-11-27: "dont want \"save mark\",
  send to claude when we have list of comments/marks ... they should apply for future sessions, and other agents"). On every
  page we make (catalogues, viewer, boards, artifacts): a note or comment saves as it is typed (debounced, Enter too) with a
  small "saved" / "not saved: why" -- never a save button, and typed text is never lost to a re-render; a page with a list of
  marks or comments has one **ðŸ“¨ send to Claude** (artifact `comments` capability, `sendToClaude`) so he never has to come to
  the chat, and it sends only what was never sent (or changed since), so Claude never gets a mark twice; claude.ai refuses a send within ~6 s of a key typed in the page, so the button counts that down; each mark has states open -> seen (Claude read it: `seen` + `reply`, folded away) -> fixed (deleted from the page,
  kept in a log in git), so lists never just grow. Example: tools/designs_tab.js (the catalogue's theme ðŸ“ marks).
- **Never refresh a page he is working in; nothing he made is ever lost** (Evgeni 2026-12-03: "from now on and forever in all
  sessions we never refresh a working on layout ... avoid breaking the user working with the ui"): before a republish, look for his
  activity on the page (db writes, comments in the last 30 min) and hold it; every edit autosaves and comes back by itself after a
  reload. PREFERENCES.md has the line. For layouts this is built into THE layout player: every edit, the moment and the view
  are kept per page + layout (device at once, db `lpwork`) and put back on load; only his ↺ discard drops them; no page
  regenerates on load (LAYOUTPLAYER.md "Work in progress"; `node tests/layoutplayer.js`: edit, reload, the edit is back).
- **Pages keep the view across reloads** (Evgeni, 2026-11-27: "when u update my workbook ... my page resets sometimes and i
  lose what i look at (happens in all workbooks)"). Every republish reloads each open artifact view, so every page we make
  keeps, per viewer in localStorage (try/catch), the tab, the scroll spot and the folds, and puts them back on load (waiting
  until lazy content is tall enough). Republish in batches, not after every small change. Example: tools/lego_page.html
  ("KEEP THE VIEW").
- **The workbook is where he works, always** (Evgeni, 2026-11-27: "i want to work on the workbook not externally, always.
  external browsers are annoying"): every page for him is a claude.ai artifact (the workbook) and must work there -- never
  point him to localhost or another browser as the way to use something, and don't open the browser pane on his PC to
  test. A page that works in a plain browser but not in the app is a bug in our page.
- **Jobs he starts are buttons on the page** (Evgeni, 2026-11-27: "whenever is some operations i should do, like say build,
  lets move that as a button for example on the theme"): when a step waits on his go (build, rebuild, apply, install
  request), put a button on the thing it is about that sends Claude the request (`comments` capability `sendToClaude`,
  anchored on that card), with a small "asked Claude HH:MM" status. The page never runs the job itself. Example: ðŸ”¨ build on
  each theme card (tools/designs_tab.js `ask`).
- **The Themes tab shows what is being worked on** (Evgeni, 2026-11-27: "add here below themes, things that shows what being
  worked on, and some rough estimates in minutes. things relevant to the marks in this themes section"): every session working
  on a theme mark, a board section or a generator note writes it to the lego catalogue's db collection `themework` with
  ArtifactData (doc per item: {title, about, owner, state: working | queued | waiting | done, est_min, basis, started, done_at,
  at}) when it starts, and sets state done + done_at when it lands. est_min only from a measured run (basis names it); else
  leave it out ("not measured"). Rendered by tools/designs_tab.js `workSection`.
- **Controls never sit on the gameplay view** (Evgeni, 2026-11-27, of the theme card's buttons drawn over the scene: "UI should be
  outside the gameplay windows" -- "for all viewers sessions"): in every viewer, card and page we make, buttons, selects, chips
  and status text go in a row above or below the level / scene picture, never absolutely positioned over it. Only marks the
  user placed (pins, his drawing) and the player may draw on it. Example: tools/designs_tab.js `.zb`.
- **Every button has a hover effect** (Evgeni, 2026-11-27: "all UI buttons should have some hover effect, in all workbooks
  forever"): buttons, selects, chips, summaries brighten with a soft ring on hover and dip on press. Paste
  `tools/snippets/hover.css` once into every page we make; `node tests/hover_rule.js` fails on a page template without it.
- **Every workbook page has âŸ³ refresh + "last refreshed"** (Evgeni, 2026-11-27: "add refresh on every workbook have and last
  refreshed, and some effect when i click refresh"): catalogues, boards, the viewer pages, every artifact we make. Paste
  `tools/snippets/refresh.html` once (lego_page.js does it): a button top-right, "last refreshed HH:MM" beside it, a spin on
  click, then the page reloads with fresh data keeping its view and flashes "refreshed âœ“". Fetch data with `cache: "no-store"`.
- **Every note on a page is read, sent or not** (Evgeni, 2026-11-28: "its in the comments there, why didnt you get it"; his
  ball / spider notes sat unread 1.5 h, never ðŸ“¨ sent): on every wake the session that owns a workbook dumps its note
  collections and runs `node tools/notequeue.js <dump>` (WORKBOOKS.md "Reading the queue"), and answers each open note in
  claudestatus quoting his words.
- **WORKBOOKS.md: every bug and quirk of pages in the claude.ai app** (Evgeni, 2026-11-27: "whatever knowledge of bugs we
  gain working with workbooks we want to know always on all sessions everywhere"). Read it before building or changing any
  workbook page; a new bug goes in as a row there in the same commit as its fix (e.g. db data comes back frozen: copy it).
- **Every level or layout he looks at goes through THE workbench viewer** (WORKBENCH.md, 2026-12-14): never a new page per
  level, never a new canvas or marks UI; add what is missing to the workbench. (Before it, 2026-12-03, the rule was THE layout player: "we have layouts everywhere and we invent some
  new ui all the time ... each thread invents on its own"): `lib/layoutplayer.js` (`LayoutPlayer.mount` with hooks) or the
  ready page `node tools/layoutpage.js <level.gdlvl | layouts.json>`. It builds on request, never autoplays, plays through
  unsolved spots, and is a plain editor: the path, one tool row (move, 📍 mark, paint block / spike / orb / pad / 🧊 slide block (block + D block: the wave slides it) by dragging, 🧽 erase, right drag moves the view), ↶ undo, 🎮 try it. Never a new canvas,
  replay or marks UI: add what is missing to the player. LAYOUTPLAYER.md; `node tests/layoutplayer.js`.
- **No native dialogs in the viewer pages** (alert / confirm / prompt): the app's built-in browser and the phone page's
  frame suppress them, so the button just did nothing. Use the viewer's notice(), askNote(), showMap();
  `node tests/no_dialogs.js` checks.
- **No claude.ai links in the repo, only GitHub links** (Evgeni 2026-12-01: "no claude links in the repo, only github"): name a
  private page as `link:<key>` (`node tools/privlinks.js`, local/private_links.json; LINKS.md); `node tests/no_claude_links.js`.
- **Never pop a window on the user's screen.** Every child process (spawn, spawnSync, exec*, execFile*, fork) passes
  `windowsHide: true`: on Windows a console child without it flashes a console window (serve.js's self-update did,
  every minute, 2026-11-23). `node tests/no_console_windows.js` fails on any call without it (`--fix` adds it).

- Levels must be sight-readable unless the user asks otherwise: no "prejumps" (a jump you must
  start while what it is for is still far ahead). `make.js` prints it; `tools/sightread.js`.
  Invisible parts: ghost (faint) by default, fully hidden only for a chunk already seen; whole
  blind phrases are "unfair" in the user's words. See STYLE.md.

- Never commit songs (Newgrounds songs belong to their artists) -- except the Creative Commons ones in
  `knowledge/free_songs.md` (credited, `songs/free/`, only when a public level uses one) -- or other people's levels
  without their OK. The user's own levels in `examples/` are fine.
- Not affiliated with RobTop; do not use GD's art or name the repo/tool as if it were official.
- Unknown object ids: never guess silently. Mark `sure:false`, and ask the user what the object
  is in the editor.

## Later (said, not built)

- Music sync is a must (the user: levels "try to sync", some more, some less). Built: beat grids
  (`tools/beats.js`), sync scores (`tools/sync.js`), specs in beats (`"b12"`, `"j12"` in
  `tools/make.js`), beat lines in the viewer. Method, findings and limits: SYNC.md. In short:
  the official levels put portals (by their centre) on bar starts and phrases, orbs loosely on
  beats, spikes and clicks not on the beat. The user's rule: sync loosely, not forced -- sync
  portals, drops and some orbs, leave most clicks free; beatless parts (ship, wave) follow the
  song's loudness, not a grid (SYNC.md "How much to sync"; make.js notes over-sync). Not yet:
  songs with tempo changes, checking in the user's game that "on the beat" feels on the beat. Recordings have no sound: the PC has no
  loopback device (only the headset mic).
- Playing on the phone too: how to get an updated level onto the phone while away from the PC.
  Watching is built: the phone page (PHONE.md: live work in progress, marks, songs added from
  the phone). Playing it in the phone's game: unlisted uploads from the PC game, found
  on the phone by ID (PUBLISH.md; IDs in `local/phone_ids.json`); `tools/export_gmd.js` (.gmd for
  GDShare) where file import works.
- An in-game GD list of all the Claude levels (the user, 2026-11-23: "making a new gd list ingame,
  with all claude levels. Maybe later"). GD 2.2 lists hold online level IDs, so every level in it
  must be uploaded first -- which clashes with the user's rule of not putting many AI levels on the
  server yet (today only the phone slot, ID 152848491, is used). Names are final once uploaded
  (PUBLISH.md), so settle names first. Not started; no owner yet.
