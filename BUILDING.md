# Building a level: the one process every build follows

The user (2026-11-24): "its a repeatable process, we need to make whatever needed to iterate better next time".
Every level build, whoever builds it (compose, make.js, a sync level, a themed level, an edit), follows these
steps. Nothing here is for one level or one session. When a build teaches something, change this page.

Owner of the tooling: gd-style (compose, tools/gated.js). Viewer side: gd-visuals (VIEWER.md). Measured step
times and the retro log: BUILDS.md.

## 0. The pipeline Evgeni set (2026-11-25)

**No fixing after the build (2026-12-01).** typebuild --run bolts nothing onto a built level and re-makes nothing for a fix: the
fixers' finders (`tools/needs.js`) score every seed (a seed that would need a patch loses), gate seals and cliff spikes are
built into the joins before make, and what is left is reported per section ("would-be patches"). `--patch` = the old fixers,
`--rerolls N` = reroll sections that still have findings (off by default: each is a layout pass + a make, and on short
Hellgate it traded 12 findings for 12, then 12 for 9).

**A section swap is ready after its make (2026-12-01).** `--section` checks the would-be patches only in the swapped
sections and their joins (`tools/needs.js --sections`), and starts the judge, secret-way, view and sheet checks in the
background (`typebuild <brief> --checks-only`, log local/logs/typebuild_checks/<level>.log, report ~20-60 s later); `--checks`
waits for them. Short Hellgate, s3 swapped: 2.3 min -> 42 s (layout 4 s, make 34 s, finders 3 s).

**A built level: `tools/swapsection.js` (2026-12-23).** `node tools/swapsection.js specs/X.json --sec 8 --type stepcube --seeds 1-8
--write`, then `node tools/make.js specs/X.json`: the section is made again at the same columns and everything else stays as it is, hand edits
and music timing too (Hellgate 1:34: 1 min for both; then `handround.js` closes what the new piece left open, ~40 s). `typebuild
--section` below is for a level just built by today's generators: its pins are seeds, so on an older or hand-edited level all the
other sections come out new too (it prints `!!` then).

**One section at a time (2026-12-01).** A built level changes one section at a time: `typebuild <brief> --run --section 3[,5]
[--seed N | --seed 3:10435,12:10527]` (one seed, or a seed per section) pins every other section to the seed, seed slot and tier its spec's `sectionsInfo` recorded (`seed`, `kk`, `tier`),
so they come out the same and their checks are cache hits; the named sections leave their old seed out (or take `--seed N`)
and search as usual. The section after a changed one is made from its same seed with its new way in. Fix-pass rerolls
only take the named sections. Short Hellgate, s3 (wave): 3.8 min, every column outside s3 identical (whole build 16.7 min).
A spec from before 2026-12-01 has no `kk`: build once whole first. Since the same day each pick also records the width,
entry and seed slot its piece was generated at (`gen` in `sectionsInfo`): a pin is generated from exactly those, so it comes
out bit-for-bit (before, a pinned piece could come out a column wider, or another piece, when the join guess or the learned
entry offset differed from the build that picked it).
**The tower, floor by floor** (towerlab, the same day): every kept floor is saved as it lands in `<level>.floors.json`
(its brief and its typebuild result, ~25 KB a floor; commit it with the level). `towerlab ... --keep 1,3` takes those floors
from the record as they are (no generation); `--section 2:wave` (a section number or a mode) builds floor 2 ONCE from its
saved brief with every other section pinned and the wave on new seeds, and keeps every other floor from the record. Check with
`node tools/floordiff.js <old.gdlvl> <new.gdlvl> --floors <old>.floors.json` (kept floors SAME). A floor whose plan changed
since (its sig: plan, room, song part) is built fresh and says so. Measured (cloud, 2026-12-01): the v23 3-floor layout built fresh 24.9 min
(cold caches); floor 2's wave redone, floors 1 and 3 kept: 2.8 min, all three kept: 2.3 min (that 2.3 min is the tower's own
steps after the floors: route, lives, sealing, deco); floordiff: floors 1 and 3 SAME. One-floor tower: wave redone 23 s, kept 11 s.

**The join check (2026-11-29).** Right after the portal-on-the-beat passes, `typebuild` builds the joined layout (make.js
`build`, no solve) and runs the seeded solve on it (tools/seedsolve.js, the same one make.js runs). A dead join (seen first at
Hellgate's 159 s, found by make 1.5 h into a build) makes that section take another seed; the layout is rebuilt from the check
cache in seconds and the solve goes on from the route it had before the section ahead of it. The clearing route goes into the
spec's `seedPresses` with exact times, so make.js replays it instead of solving again. Up to 4 rounds; `--no-joincheck` or
brief `"joinCheck": false` turns it off.
**A repair has a time limit** (Evgeni 2026-11-29, after the easy layout's solve sat 40 min on one UFO spot: "want to avoid
these, if a section is stuck too long ... we can redo or something else. and report an issue"): each spot gets 180 s in all -- every
search window and every repeated death within 2 blocks share it, so many short repairs grinding at one place stop too
(measured repairs: 0.8-65 s; `GDLM_REPAIR_MS` / opts.repairMs), solveSweep stops at `opts.deadline`; a repair past it ends the
solve with `stuck`, the join check redoes that section like a dead join, make / check.js never fall back to a whole-level
solve after it, and each one is a line in `local/issues.jsonl` (`tail local/issues.jsonl`).

**2026-11-29: the lego is archived** (BRICKGEN.md "Archived"): sections are generated (typebuild), never filled from
library pieces; the text below about the lego is history.

Theme -> sections (soft differences, cut at strong beats or small breaks in the song) -> fill each section from the big lego
(verified pieces whose clicks match the section's beats) -> fill leftover gaps with hazards (no secret ways) = the layout and
its path -> deco, the structural objects themed per section first. What exists per step and what is missing: LEGO.md
"The build pipeline Evgeni set".

**Each section gets a feel before its gameplay** (Evgeni, 2026-11-27: "if there is a drop, it might be a bit faster ...
or more beatful. not to have fully symmetrical visuals/gameplay ... (but not too far from the desired difficulty)"):
tools/feel.js decides per section its speed portal, clicks a second, how hard its presses chase the hits, its shape and its
look, from the song's sections and heaviness, inside a difficulty budget (0.75-1.2 of the target, the tier's windows never
tightened), with no two neighbours alike. planbuild reads it (`section.feel`); any other builder calls `feel()` and uses
the same fields. FEEL.md.

**The deco stage uses everything the deco work learned** (Evgeni, 2026-11-26: "i want to use the deco knowledge we now
gaining later during the deco stage"): make.js runs the structure deco pass after the solve (spec `"structures"`,
tools/structdeco.js; on by default in compose and planbuild): a design per whole structure (slopes too), one look per
section and 2-3 a level, 3D, the inside of big structures (panels, a layer line, a top-lit gradient), holders for islands
off the route; the jump indicators in one style and a colour away from the hazards (`"indicators": {"style", "colour":
"auto"}`). **Colour is the orchestrator's** (Evgeni 2026-11-29): typebuild picks one level palette (a base hue, one accent)
and hands each section its subset; sections recolour their look into it and never pick their own sky (brief `"palette"`,
tools/palettecheck.js, DECOART.md "Colour combinations"); the judge's "Colour" line reads it back. A new deco finding goes into that pass (or the tool it calls), not into one level's copy. DECOART.md "The
structure deco pass".

**The second source: section types, one command end to end** (Evgeni, 2026-11-27: "lets use the generation of sections
for now, not the lego"; "when i mean to generate i mean the whole process, orchistator -> sections -> layout -> deco ->
judge"): `node tools/typebuild.js briefs/NN_x.types.json --run`. songplan + feel cut and type the song's sections, each
section is generated fresh from a section type (tools/sectiongen.js, knowledge/section_types.md) at its length, speed and a
tier by its kind, checked alone (tools/layoutcheck.js; the brief pins the seeds once picked), joined with room around each
portal (0.2 s before, 0.4 s after) and a portal wall across the run the player is in, then make.js (solve, structure deco
pass, indicators, outro, signature) and the judge report (`<level>.report.txt`). GDLM 76 was the first.
**Variety between sections, the vibe kept** (Evgeni, 2026-11-27: "i want veriaty between sections, in colors/pacing/effects.
keeping the same vibe as the orchestrator asked"): a section's look (design theme) follows its kind, 2-3 looks a level;
inside one look every section gets its own sky and backdrop option; pace follows feel; one calm effect per section (clouds,
a light chase, a screen frame: tools/scenes/typefx.js over tools/effects.js), never the one before, never pulses or flashes.
**Height spread**: judged by report.js `height` (tools/heightspread.js).
**Joins and secret ways** (GDLM 76 v3, 2026-11-28): a section is checked alone entering at its own start, but the portal wall
lets the player out at the previous section's exit height, so the first 5 columns after a mode portal carry no hazard (APRON;
v3's first rebuild died on a swing saw right at the portal's mouth). A seed whose own solve flies over or under its corridor
is scored down (`outside.outsideMap`), and the finished level runs tools/skips.js (every portal taken) and tools/outside.js
(no stretch flown around a structure) into its report. A cube-ud section needs a flipping type: when its type has no G at
that length, typebuild tries the stair path, the staircase, the closer cube, then plays it upright. Since GDLM 78 (2026-11-28): the portal wall sits 2 columns into the join's flat (a floor stepping down right before it forced an early jump); two flying sections of one mode in a row get a portal of that mode between them, which sets the band again (the second swing had kept the first one's band and flown over its saws); arriving in a flying mode, the wall opens only onto the next section's way in; and each section is checked at its own speed. After Evgeni's GDLM 78 play (2026-11-28): no portal where the mode stays (the band reset portal between two swings is gone: one swing section keeps its band; he: "many portals where we dont really need to change the view"); after a ball, spider, wave or cube-ud section, the next section's portal wall carries a normal-gravity portal (a mode that can flip leaves you in either gravity); in ship / wave columns whose lowest cell is a corridor floor, the floor is filled down to the ground (`closeBelow`: the ship rode the ground under "flying on the grounds" at 6.5 s); a song section is split in two only past 9 s (halves of 3 s had 0-3 presses); a seed under the tier's presses a second (`CPS_FLOOR`: normal 1.2, hard 1.5, harder 1.8) is scored down, and after 3 such seeds the section tries a tier harder.

What the lego taught so far, for any builder filling a section from it (LEGO.md has the numbers):
- **Join only bricks whose seams agree** (mode, speed, gravity, y, vy, ground): with that contract 35% of joins are clean,
  without it 15%. A third of joins still leave a secret way or an open seam: every join gets the hazard filler and is
  re-checked by the solver (secret way = route more than 2.5 blocks off the bricks' own routes).
- **At a mode change, a connector, not a bare portal**: the next brick starts in the mode the last ends in, or a short
  corridor carries the proper portal (Evgeni). **Dash orbs** near a seam: hold them to the longest in the join check; a
  dash that flies over the next brick's presses is a secret way (LEGO.md "Joining and connecting").
- **Cut bricks at their ✂ cut points** (`P.cuts`: button up, 0.2 s to the next press, on the ground) to fit a section's
  beats with fewer presses; a slice keeps its route but its join is checked again.
- **Combine like the main levels**: next brick a different signature (official 16% repeat vs ours 37%), portals entered in
  the air, a speed change at a portal, 0.4-0.5 s quiet around it, and use the height (official up to 13 blocks, ours 7).
- **Don't copy a brick's flying taps blindly**: some main-level wave routes tap in corridors (18 of 60 wave bricks have
  presses under 0.1 s apart, mostly Deadlocked). Take the layout and re-plan the presses for easy timings: an extra press
  or two is fine, a run of tiny taps or a tight window is not (Evgeni; knowledge/checklist.md).

**Who does what, and the knobs** (Evgeni, 2026-11-28: "as much as we have control over the generators/merges/game creation, the
orchistator would be able to have more control"; on the roles: "maybe its the job of the guy working on the section, so it can redo
locally"). The **orchestrator** (typebuild's plan: songplan + feel + moments) sets the INTENT per section and per beat: type, tier,
speed, start / end height and gravity, density (presses a second), and the moments ("big moment at 52.3 s"). The **section
builder** (sectiongen + its seed loop) realises one section and may redo its own part (other seeds, a tier step) until it meets
the intent. The **joins builder** (joinPad, portal walls, lib/scenejoin.js) owns the seams. The **judge** (report.js, outside.js,
skips.js, moments.js check) checks the intent was met and sends a failing part back to its own builder only, never a whole
rebuild. So every generator and join takes its choices as parameters the orchestrator can set, not hard-coded numbers; a new
hard-coded choice is a knob not yet exposed.

**A new place is shown before the player gets there** (Evgeni, 2026-11-29: "when there is a new place where we come out and its
not clear, we should give some indication. usually its moving the camera early to that location, and marking where the gameplay
will begin"; "that small delay gives the adjusting for the new gameplay"; "not only for towers"). The joins builder does it at
every NEW arrival (mode, speed or gravity change, or a way in 3+ rows from the last exit): a settle tail of 0.25 s with nothing
to press after the portal (joinPad's `settle`), a camera offset trigger (1916) about 1 s before the portal toward the new
height, eased back once the player is in, and a small start mark at the way in (group 7590). Brief `"settle": false` turns it
off, a number sets the seconds. The judge's `tools/joinarrival.js` flags "rushed arrival" and "unseen arrival" (report.js). Same rule
on the depth table (DEPTH3D.md rule 9) and, still open, the tower climb. **No empty section ends either** (Evgeni: the pause between sections "a bit too long"): typebuild scores a seed down 30 a
second for no-input time past 0.5 s at its end (and at its start, after a join), so the no-click gap across a join stays near
the judge's 1.6 s ("dead transition"); the entrance and the dual cubes tap to 4 columns from their end (was 9 / 8).

**A level asked for by its rating** (2027-01-01): brief `"rating": "4 stars" | "8 stars" | "medium demon"` and no tiers: each section gets its own share of it (a drop
over it, a break under it) and the tier, pace and speed measured to play like that; a section's own `tier` / `speed` / `type` wins. Build it with
`node tools/ratebuild.js <brief>` (measures, corrects, builds again), the verdict is the neutral judge's, `node tools/ratejudge.js <level>`, which never sees the rating wanted; where it kills and why: `node tools/ratelevel.js`. DIFFICULTY.md "Ratings".

**Transitions on the beat, short, no lazy slide** (Evgeni on GDLM 78 v9, 2026-11-28: "the transitions are still bit too long without
clicks"; "on 40.49 there is a big beat, but we still didnt enter the portal ... entering the speed very slightly before the song";
"the ship has a lot of places it could slide"): the portal wall lands on the song's section change (each section ends its lead
before it; `typebuild --run` makes a second pass with each lead set from the first pass's join lengths, half a column early); the
speed portal stands 2 columns before the mode portal, the gravity reset 1 before (the next mode is never entered reversed); joins
are LEAD 3 + ramp + TAIL 3 with a 3-column hazard-free apron. Seeds whose route can be held or let go through 3+ presses are
scored down 8 a press (layoutcheck `slides`, tools/slides.js). A seed that slides gets spikes on the slide's off-route path (typebuild `blockSlide`, up to 4 rounds, kept only while it still solves with fewer skips and stays inside its structure); `tools/slideblock.js` for one section. The judge notes "dead transition" (over 1.6 s with no press around
a change), "late portal" (more than 0.15 s after its strong beat) and "lazy slide".

**Transition moments** (Evgeni, 2026-11-28: "we have many moments in the game with really strong beat. if its in a transition,
something should happen"; today's transitions "feel too simple or not special at all"): tools/moments.js `plan` takes the strongest
song impact or drop within 0.6 s of each section change (strength 0.6+) and gives it an event from tools/effects.js -- a gate
slamming shut behind the player, the next skyline rising out of the ground, slabs falling to land on the beat, the camera
pulling back and lifting -- two a moment, rotating, and the level's strongest change gets three. Deco only (moves, alpha, zoom,
camera offset; no pulse, no flash). Knobs: brief `"moments": false | {min, big, near, kinds, peak, size}`, per section
`"moment": "none" | [effects]`. The judge (report.js) notes each strong transition beat with nothing on it ("flat transition",
-1.5 on the transitions sub-score). Test: `node tests/moments.js`. A big moment at a MODE change gets a story hand-off instead (the new mode's world meets the player at the portal: STORY.md, tools/storyfx.js); `"moments": {"story": false}` = off.

**Every transition is safe, in every builder** (Evgeni, 2026-11-30, after dying 0.2 s into GDLM 90's ship: "in transitions where
no gameplay is done i shouldnt be able to die or skip anything. people put corridors or some other effects"; "not just you, in
any transition that should be an idea"): a scene change, a mode hand-over, a teleport, a respawn, a section join -- wherever the
player is not meant to play -- runs in a closed corridor (floor and roof the player cannot leave, no hazards, nothing a press or
hold skips), or with the controls off for that moment; and after it at least 0.5 s with nothing to hit, the player entering in
the air (a jump in). Builders: typebuild joins, storyfx hand-offs, story3d / depth scenes, towergen (the tower rooms' sealed
rooms + 3-2-1 pause already do it), lib/lives.js respawns, splice seams. The check to build: press / hold / release variations
through each transition window must neither kill nor change the route (like tools/skippress.js / slides.js).

## 1. Sections first, like a collab

The user: "usually it is easy to make a level in sections, where those section stops are defined... thats how
collabs are made. usually its one player doing layout, other deco and playtest. and it could be separate for
each section."

- The song plan sets the sections and their boundaries before any gameplay.
- Each boundary is a **seam contract**: mode, speed, gravity, mini/dual, the player's y and velocity, the scene
  and colours at that point. Inside a section anything may change while its seams hold.
- Each section has its own stages and status (layout -> deco -> playtest) and can be built, redone, varied or
  approved on its own, by any builder, in parallel. Joining sections only checks the seams (and the sync at the
  seam). This is also use case 8 (combine / cut).
- Seams are the incremental solver's checkpoints (lib/incsolve.js), so a changed section re-solves alone.
- Stored in briefs/<NN_name>.seams.json (committed next to the brief): `node tools/seams.js write <brief>` makes
  it, `seams.js check <brief> [level]` is the join check (y within 8 units, vy within 0.5, mode/speed/gravity/mini
  exact), `seams.js status <brief> <section> <role> <state> --by <builder>` records who builds what.

### Building in parts, one builder each: tools/collab.js (2026-11-24)

The user: "Each section like 10 20 seconds. Done by a different agent just connected together. Need to align the
song (speed portals may ruin if we add), location of the switch. Other than that those can be completely isolated."

- **Split** (`node tools/collab.js split <brief>`): compose's sections (in beats) are grouped into **parts of 10-20 s**
  on section boundaries (or the brief's `"parts": [[0,1],[2],...]`). Each part boundary is a seam pinned to a
  **song time** (its beat), never an x. The contract at a seam: the cube, grounded on the floor (y 15), normal
  gravity and size, at the speed the player **arrives** with (the part before ends at it). A part that runs at another
  speed switches with its own speed portal; mode portals live inside a part too (a ship section enters and leaves the
  ship itself). -> local/collab/<base>/plan.json; the viewer card shows one section per part
  with its builder and state.
- **Build** (`node tools/collab.js build <brief> <part> --by <builder>`): the part is its own small level whose time 0
  is its seam's song time (the brief's offset moved to the part's first beat, unrounded), so its beats, sync and
  speed portals are its own business and its length in blocks follows from its speeds. Composed, built, routed and
  checked alone (a few seconds of solving), -> p<i>.gdlvl + p<i>.json (its route, its exit state, its time).
  A part after the first starts with a short lead-in (`partLeadIn`, 4 blocks), not the level's 10-block calm start.
- **Join** (`node tools/collab.js join <brief>`): part i's objects move by the x the player has covered when part i
  starts (the sum of the parts before, each measured on its own speed timeline), so every seam lands on its song
  time whatever speeds a part used inside. The parts' routes join by time (tick offset = seam time x 240) and replay
  on the joined level: no solve. Checked: the state at every seam against the contract (mode, speed, gravity exact;
  y within 8; vy ~0) and the sync (the joined level's x at the seam time = the next part's start, within 6 units),
  then the joined route is saved and score.js runs once on the whole level. A failed seam or a death sends back only that part.
- **Builders**: one agent per part, given only its part (the brief's sections for it) and its two seams; it runs
  `build`, reads its checks (its own seam too: `seam` FAIL = the state it hands over at the seam time is not the
  contract), and may retry with `--seed n` (every section of the part from another plan; a ship / wave section has
  no chunks to vary). Builds take the heavy lock (2 slots now), so 4 parts build two at a time.

**The coordinator (tools/coordinator.js), before any part** -- the user (2026-11-24): "first a coordinator of the collab,
so they don't just combine ... he gives them roles, and whether he makes the picture or them is a choice". `node
tools/coordinator.js plan <brief> [--look shared|per-part]` writes briefs/<NN>.coord.json (committed): the journey, the
mood / energy curve and the difficulty curve over the parts, and per part its ROLE (intro, build, drop, calm, finale --
from the song plan: the first part is the intro, the last the finale, a part with a drop or a flight after cube is a
drop, the one before a drop builds), its density (gaps by role), its difficulty, its transitions, what it MUST do (the
title: intro only; the ending: finale only; its seams) and MUST NOT (another part's set pieces: each library structure
belongs to one part). Look ownership per level: "shared" (the coordinator's palettes, the brief's sections) or
"per-part" (each part its own style from a pool, under the coordinator's rules: path vs sky >= 3, colours blending over
1.7 s at each seam). Every `collab.js build` / `deco` applies its part's entry. `coordinator.js review <brief>` checks
each built part against its role before the join (title / ending in the wrong part, another part's set piece, a drop
thinner or an intro / calm denser than the level's middle) and names the parts to send back with the reason. The
viewer's sections bar shows each part's role. The brief's shape is meant to become gd-showcase's storyboard / vibe
sheet (tools/storyboard.js) once that exists.

**Watching a collab build: the combined track** (the user picked option A of local/collab/mockup.svg). While parts
build, the level's card in the viewer shows ONE track of the whole song: every built part at its song time (placed as
the join places it, with its route), a placeholder for each part not built yet (a flat floor for its song time at its
seam speed, with its role and contract written on it; the camera runs through). `collab.js preview <brief>` makes it,
and every part build refreshes it (light: no solve, no lock). The parts strip under the stage bar is the sections bar:
role, name, L / D / P / J pills (builder and state on hover); a click jumps to the part, a DOUBLE-click opens the part
alone (its own card, <level>_p<k>, with its builder's stages), and "◀ <level>" goes back. After the join the same card
is the joined level. Energy: score.js "energy curve" compares the level's real energy (gd-taste's storyboard measure)
with the coordinator's intended curve.

**Fixes through the model** -- the user (2026-11-24): "when we fix/reshape a level ... call such person, depending on the
size of the fix, so that the fix matches the level anyway." Every level has a MODEL next to it (tools/model.js): its
sections with role, energy (hazards per 100 blocks), look and vehicle -- the coordinator's brief when it has one, else
derived from the level (bg colour changes cut the sections, energy by rank gives the roles); `node tools/model.js
<level>` saves it as levels/<slug>.model.json. A fix is sized and checked against it (`model.js check <before> <after>`):
- **small** (a few objects at one spot): automatic -- the touched section keeps its role (a calm / intro part not much
  denser, a drop not thinner: 35%), its energy (within 60%), its look (the same colour triggers) and its vehicle;
- **medium** (a section reworked, 8+ objects or 6+ blocks, a recolour): the coordinator reviews the new section against
  its role before it lands (`coordinator.js review` for collab levels; else a session reads the model check);
- **large** (several sections, a mode / speed change, a restyle, a retarget): re-plan the model first, then build.
tools/edit.js prints it after every edit ("model: a small fix -- keeps the level's model"), so fix.js, markedit.js,
retarget.js and review.js get it too; tools/polish.js prints it for its output. Open: a level with no brief gets its
model from gd-showcase's tools/storyboard.js once it lands (richer: moments, places), not only the derived one.

**Rules the first joins taught (GDLM 65, 2026-11-24)** -- each was a failed join, each is now in the code:
- **A part's level header is dropped at the join**: a part never relies on it. The seam speed is the arrival speed and
  a faster part places its own speed portal (the first contract said "the next part's speed"; part 2 ran 2x off its
  header and the joined level never had it).
- **No portal on a part's first columns** (`portalRoom` 3): joined, the player reaches a portal's hitbox ~30 units
  before the seam; alone it starts inside it at time 0. 13 ticks of extra ship physics killed the joined route.
- **A part that ends in flight exits 4 blocks before its seam** (`exitRoom`): exiting at the section's very end left
  the cube on the portal's frame block (y 45) at the seam.
- **Every seam starts with the button up**: the join cuts each part's run-out (and a release in it), so it adds a
  release at the seam; a hold carried into the next part's ship.
- **The seam state is read 30 ticks before the seam**, before the next part's first portal can touch the player.
- **Nothing from before a part's start** joins (parts carry deco to x -300).
- **A part fails only on part gates** (beatable, prejumps, timing, recovery, skips, reactive, fairness, seam); the
  level-wide ones (difficulty, length, pacing, sync) are judged at the join.
- **Parts are placed on the joined timeline** (each part where the joined level, earlier parts' portals in, has the player
  at its song time): drift cannot add up; the gap left per seam is reported against a 6-unit budget.
- **The join re-routes a part from the state it is handed** when its own route does not carry over (solveSweep from
  30 ticks before the seam to the part's end): flight seams and small landing differences need no rebuild.
- **Seams inside a flight**: the next part's first section has `"continue": true` (same mode): no exit portal before
  the seam (the part brief carries `_continueAfter`), a mode-only contract, the next part re-routed from the real state.
- **Decoration**: `collab.js deco` per part (kit scene in each section's colours) or `collab.js scene` once over the
  joined level (a level-wide scene). Build parts with the modern block dressing on, or blocks show their raw grid skin.
- **Upside-down and flying parts exit 6 blocks before their seam**; the exit is read 30 ticks before the seam, as the join reads it.
- **Builders write only their own entry of plan.json** (re-read, change, write): two builds finish at once now. An old
  builder process still running old code rewrote the whole plan once and put the old seams back -- stop old builders
  before changing the contract.

## 2. Design first: the presses come before the blocks

- **The level opens up on blocks, not on the default ground** (Evgeni, 2026-11-26, the default from now on): a ramp
  from column 1 to the first section's floor, 3 rows up (`tools/startramp.js`: `ramp(rows)`, `floorFrom(rows)`), and the
  first structure starts from there. hellgate_build.js and planbuild.js do it; a new builder calls the same helper.
  judge.js notes a "ground start".
- A section's gameplay is built from its **planned presses** (the intended route), with each pattern's input
  timing from the intent cache (local/intent/). The timing plan (difficulty curve -> a target window per press)
  is set here; later fixes are small knob turns (spacing, gap, orb position), never a search.
- **Synced levels are beat-first**: the song's hits (kick / snare / accent) choose the presses, and the gap
  between two presses chooses a pattern whose timing fits it, placed so its press falls on its hit. If no pattern
  fits, tune the pattern's spacing, never move the press. Never slide presses with repeated whole-level solves.
  Sync is judged on the route's real presses: every press within +-1 frame of its hit, no extra presses.
- The shown and played route presses on the planned time when that clears (not at the window's end). Human route
  rules hold: short ~60 ms taps, buffered orbs, no jumps over nothing, ship in the middle.
  MEASURED (tools/habits.js, 2026-11-24, 3,094 presses of the user's real GD runs on the fixed logger): the user's
  taps are 120 ms at the median (p10 88, p90 161 ms), twice the ~60 ms above; presses ~0.5 s apart at the median.
  Not changed yet (the 60 ms came from the user): asked. And the user's own clears that the sim replays are saved as
  "player" routes beside the solver's (tools/replay_run.js; PHYSICS.md "Fidelity").
  Built (2026-11-24): the planned presses are read from ONE place, the level's stages index
  (local/wip/<session>/<slug>.stages/index.json, stage "layout", else "path": data.planned [{t seconds, what}],
  releases left out) or a <slug>.planned.json beside the level; `node tools/planned.js "<level name>"` lists them.
  tools/solutions.js passes them to lib/natural.js (opts.planned) from make.js, wip.js and tests/saved_routes.js:
  each press goes to the nearest planned tick inside its window, else ~40% in. GDLM 62: 1 -> 33 of 62 presses
  on a planned time.

- **Pieces (LEGO.md "How the building process uses the pieces")**: a section's layout is a row of 1-3 s pieces, each
  a kind (family / wrapper / mechanics) picked by the section's role, the official mix and the variety rule (no kind
  from the 4 before), then sized by the tier; fly sections are built path-first and wrapped. Picker not built yet.

## 3. A layout is playable the moment it exists

- The layout stage carries its full planned presses (data.planned). The viewer replays them at once (no solve),
  and the user can play it themselves. If the plan dies, that is a bug in the plan, shown at the death spot.
- The check solve comes after, only to catch secret ways (a skipped portal is wrong) and judge fairness. It
  never gates seeing or playing a level.
- **Parts are playable as they land, in GD too** (PARTS.md, Evgeni 2026-12-01): a builder calls `parts.js` `begin` with
  its planned parts and `put` the moment each is checked; the parts join into one preview per level under one fixed GD name
  ("GDLM P <level>"), so "install preview <level>" in the PC thread replaces that one entry instead of adding levels.

## 4. Stages are shown as they happen

- **The build's progress**: typebuild writes its plan, every section the moment it's checked (with that section's own level
  and route), the layout, the solve and the judge to `tools/progress.js`. Tell Evgeni when a part is ready to look at, not only
  the end result: `tools/wip.js put` it and link the viewer at that second (WORKBENCH.md).
- **Every stage carries its own working route** (data.events) once one exists: the viewer replays a stage's own route.
  compose attaches the final level's saved route to path / deco / final after replaying it on each stage's level
  (data.planned = its presses; the patterns' intents only as data.intended). GDLM 72's path stage had only the intents
  (dead at x 478) and deco / final none. Old builds: `node tools/restage.js <level> --session <name>`.
- Every build puts its stages with tools/stages.js: song, layout (with planned presses), path, deco, final.
  Each records its seconds, shown next to its target. Targets: song in seconds, playable layout in about a
  minute.
- Alternatives being weighed (patterns, variants, song picks) go into the stage as alternatives (layout.alt[]:
  section, score, why, planned presses), so the viewer shows "considering A / B / C" and the user can pick.
- Gates: a build can wait for the user's ok after layout without holding the heavy lock (tools/gated.js: the
  layout job ends, the wait is outside the lock, then the rest queues as a new job). Redo rebuilds only the
  named section.
- Questions for the user go to the viewer as decision cards (tools/ask.js), not only to chat. Viewer actions
  reach the owning session through local/viewer_actions.jsonl.

## 5. Reuse, measure, retro

- Reuse before solving: intent cache, section score cache, solutions and incsolve, song analysis caches, the
  structure library.
- Times are measured (local/timings.jsonl by tool, level and flags); estimates quote their basis or say
  "not measured" (CLAUDE.md).
- After each build, BUILDS.md gets a retro: stage times against targets, rounds, what failed, the slowest step,
  and the change made, so the next build is faster.
- Every level has a song, test labs included: recordings line the user's inputs up with the song's audio
  (tools/audiolog.ps1, replay_run.js); a level with no song falls back to the progress bar.
- Viewer first: nothing is installed or uploaded until the user has seen it there and says so.
- **Every level ends with the signature, quiet** (Evgeni, 2026-11-26: "from now-on everywhere, we add the latest end screen
  claude sign on every level we make"; 2026-11-27: "cut our signature for now from actual gameplay and make it appear in like the last 5 seconds of the level not bothering the game play with whatever effects"): tools/signature.js `overlay({endX, xOfT, tOfX, secs: 5, cam})`
  + `header()` + `describe()`. The sign (one human holding a wand tipped with the Claude spark, "MADE BY EVGIZ0R" / "with Claude", 0.7 size, layer B1; Evgeni (2026-11-28): "tune down the joke of the signature. so its made by humans, but with claude, and somehow a wand a human holds" -- "its like its empowering the human, not replacing") is hidden, fades in once at T - 5 s
  in the view's top right and is locked to the camera (move 901, keys 141/142) to the end; no stage, no ending gameplay, no
  bobs / pulses / flashes, and nothing runs past the level's last gameplay object. make.js adds it to every "GDLM" name
  (`"signature": {"style": "stage"}` = the old stage sign, `"secs"` = another length); autobeat does it itself (`--ending
  beat | outro | none` = the older endings). The auto outro (`"outro": <seed>`) is optional, no longer part of every level.
  A builder that writes levels without make.js calls `overlay` itself. When the sign changes, it changes in signature.js.
- **A level never ends on a black screen: the last scene goes on** (Evgeni, 2026-11-30: "i want in the end of levels, not to
  blackscreen completely. it would be cool if the last scene would conitnue ( pretty much always )"): the last place stays lit and
  alive to the level's end -- the player keeps moving through it (an auto run, a calm stretch, the camera easing) while the
  signature fades in over it; no fade to black, no blackout cover, no empty void after the last gameplay. A dim or a vignette is
  fine; the scene must still read. Story levels end inside their last scene (GDLM 90: a small GD level played inside the
  computer's screen, with its own "level complete"). Not caught by a tool yet: the view's mean brightness in the last 5 s
  against the level's (a frame check in storyloop / visualjudge would).
  Since 2026-12-04 (Evgeni: "remove Claude and AI from descriptions and sign, just keep the GDWorkbench"): no "with Claude" line, no Claude spark; the sign reads "MADE BY EVGIZ0R" / "GDWorkbench" (wand with a plain star), the description "Made by evgiz0r. Site: evgiz0r github io GDWorkbench Dont forget to credit :)"; tests/release_desc.js fails on Claude / AI in either.

## 6. Reverse: decompile a real level, rebuild it from its spec, diff (tools/recompile.js)

The benchmark for this whole way of building (the user, 2026-11-24: "level -> sections -> spec -> sections -> level ->
compare to original"; VIBES.md, USE_CASES 31). One command, one artifact per step, each a stage of the rebuild in the
viewer (stage bar: original > spec > plan > layout ... final > compare), so the user can stop at any step, edit, and
go on:

    node tools/recompile.js <official:N | c<id> | level.gdlvl> --name "GDLM NN name" [--spec sheet.vibe.json]
                            [--from decompile|abstract|plan|build|compare] [--to ...] [--pictures]

1. **Decompile** (level -> sections): cut at the song's sections (taste's cut, tools/compare_sections.js), each with
   its type, modes, speeds, energy (tools/energy.js), density, colours, moments (tools/storyboard.js).
   `local/recompile/<slug>/sections.json`; stage **original** (the real level with its sections on the track).
2. **Abstract** (sections -> spec): the vibe sheet in the user's layers (intent, experience curve, scenes and roles,
   motifs, rhythm; VIBES.md). The lossy step: no blocks, no positions. The machine writes one; a person's sheet
   (`--spec`) replaces it. `spec.json`, `spec.md`, `briefs/<NN>_<name>.vibe.json`; stage **spec**.
3. **Plan** (spec -> sections): tools/vibe.js makes the compose brief, tools/collab.js split pins the parts' seams to
   song time, tools/coordinator.js plan gives each part its role -- from the spec ALONE. `briefs/<NN>_<name>.json`,
   `plan.json`; stage **plan**.
4. **Build** (sections -> level): each part built alone, then joined (section 1). The level; stages layout ... final.
5. **Compare**: the original vs the spec used (what the spec dropped), the spec vs the rebuild decompiled by steps 1-2
   (what the build could not deliver), tools/vibediff.js beat by beat and taste's section comparison
   (`--pictures`: the side-by-side sheets). `compare.md`; stage **compare**.

A gap found in the spec is a missing layer or field (VIBES.md "The vibe sheet"); a gap found in the build is something
the pipeline cannot make yet (a mode compose has no section for, mirror portals, per-beat effects): both go into
VIBES.md "Results" with the level they came from.

### Every transition gives 0.5 s of grace (2026-11-30)

Evgeni: "doesnt die instantly after some portal if on the ground normally". After a mode / size / dual change a player who lets go and one who holds both live 0.5 s; after a gravity or speed portal on the ground, one who lets go lives 0.3 s. `tools/transitions.js` checks it (score.js gate "transitions", FAIL). typebuild's joins do it by construction: no roof, solid or hazard lower than a full jump over the floor (cube 4 rows, robot 6) from 3 columns before the wall to the next section's apron when a cube / robot arrives or leaves, the ground gate as tall as that jump, a slope up onto the gate's one-block step (a cube that does not press walks up into the portal), and a "back to normal" gravity portal only where the player can come out upside down (tools/gravrepeat.js). Checked on every types brief's layout (no-solve build): 0 fails of 150 transitions.
