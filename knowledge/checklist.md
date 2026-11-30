# Checklist: before a GDLM level goes to the user

One page for the style, polish and difficulty sessions. Every item is a target with its number, the
tool that checks it, and where it comes from. Targets are for an **Easy/Normal** level (the tiers
the user can playtest now) unless a line says otherwise. Each line points to its source: change a
number there, then here. Last updated 2026-11-23.

**Use what others learned** (the user, 2026-11-23: "if we gain knowledge on the fly, I do want sessions
to use it"). Before each new level or round: `git pull`, then re-read this page, TASTE.md,
STRUCTURES.md and your own area's doc (`git log` since your last round shows what changed). A new
lesson goes in here as one line **in the same commit as the fix**, and where it can, it also becomes a
check in make.js / score.js, so a level cannot miss it even when nobody reads this page: code beats
docs. `tools/wip.js put` adds `[checklist <commit>]` to every wip note, so each version says which
checklist it was built against.

**Every user note is also a missed check** (Evgeni 2026-11-28): name the tool that should have caught it, make it catch
it, run it everywhere. Section generators: `node tools/gencheck.js [type] --seeds 8 --write` (plan dies, unforced clicks
or flip pairs, tight windows, sliding along floor / ceiling, route outside the structures, drawn path vs real, an ending
near a hazard) -- run it after every generator change.

**Run the loop with one command:** `node tools/loop.js <spec | brief | level> [--look] [--render]
[--session <name> --note "..."]` (make -> every score.js gate -> pictures -> wip, stops at the first
failure, prints an ETA first and waits while the PC is busy). A level is ready for the user when it says
READY and the items below that no gate checks are gone through by eye.
**The heavy-job lock is enforced** (tools/heavy.js: two slots while the game is closed and ~3 GB are free, one while it
runs; a fast lane for jobs measured under 2 min): every solve / score / render tool waits for a
shared slot by itself and prints whom it waits for. Don't get around it with `node -e` solves or scratch
scripts, and build timing or test runs from copies in `local/tmp/`, never another session's level.

## Fair (the user's playtests: a death must be the player's fault)

- [ ] **Every jump off a platform's edge has a spike on the lip** (standing rule, 2026-11-29): gencheck `cliff`. The entrance's pits are a sunken spike row one row under the lip; the open cube puts a spike on the lip always, or a sunken one in the gap right past it when the jump leaves from the last column (2026-11-29 sweep: entrance 50% -> 0%, opencube 50% -> 0%; robot / stairpath are shape-first, not checked).
- [ ] **Spider teleports at most 3/4 of the band** (Evgeni 2026-11-29: "spider shouldnt go way too long as thats big difficulty spike"): gencheck `longflip` (over 80% of the height); sectiongen caps it. Ball long rolls stay.
- [ ] **Cube / robot falls are measured** (Evgeni 2026-11-29: "what about cubes/robots falling in their way or after a jump"): gencheck stats `falls` / `walkoffs` (rows), genstudy's "Falls" table per type and tier. No target yet.
- [ ] **A pad's launch stays on the map** (genstudy cycle 3: 35 of 72 cube pieces with pads flew over the top): sectiongen withPads keeps a pad only when the path stays under the top row; 8-row pieces then fit almost none, 12+ rows fit them.
- [ ] **An orb is needed, in the open and on the map** (Evgeni 2026-11-29: "more features or constraints"): sectiongen withOrbs (`extras.orbs`) puts a yellow orb on a planned jump's arc so it carries over the next ground jump (dropped, later presses unchanged), kept only if leaving its tap out dies, its row has no block beside it, no hazard touches it, and the run stays under the top row. Measured: 0.25-1.25 a 50-column cube piece at amount 1.
- [ ] **Every click's window comes from its tier's target, set by nudging the edge that bounds it, never by restructuring** (Evgeni 2026-11-29): sectiongen tuneWindows / WINDOW_MS (knowledge/section_types.md "The timing knob"); gencheck `loose` / `tight` and genstudy's window columns check it.
- [ ] **Generate, never build from the lego library** (archived 2026-11-29, BRICKGEN.md "Archived"): a new level or a patch comes from the section generators; library pieces only on request. Checked by default: compose adds none, feel.js ignores the brick count.
- [ ] **No lone hard press among easy ones** (the user, 2026-11-25: "like jogging for 2 miles, and then having to jump
  2 meters. yes its hard ... but it feels unfair"): no jumping press under 60 ms whose neighbours within 5 s have a
  median window of 150 ms or more. FROSTBITE's triple spike at 8.2 s (46 ms among ~296 ms) is one. Check:
  `node tools/balance.js <level>` prints `SPIKE` (DIFFICULTY.md "Balance"). A hard part is a stretch, not one press.
- [ ] **Fly corridors are smooth: no one-block stair steps in a ship or wave wall** (2026-11-25: GDLM 44's ship died in the real
  game at a stepped roof's corner where our sim passed, PHYSICS.md "probe mod"). Build them with `fly-path` (45-degree slopes
  on both walls), not `ship-tunnel`; the margin our sim gives at a block corner is not to be trusted.
- [ ] **No wave jitter: a wave leg under 100 ms where one hold or a slide flies it** (Evgeni 2026-11-28, Blast Processing's diamond). Caught by score.js route gate (our levels) and `tools/tight.js` (mains, --fix merges with lib/natural.js mergeLegs).
- [ ] **A wave section is a shaped corridor, not open space** (Evgeni 2026-11-29: "all very basic, no wave shapes almost just open space"): RobTop's mains (knowledge/wave_study.json, 12 stretches) fly a corridor of ~5 rows at 7-9 stars and ~3 at 10, open (7+ rows) on under a quarter of the columns, lined by slopes on ~0.8-0.9 and spikes on 0.3-0.65. GEN.wave hugs its own flight (sectiongen hugWave: 45-degree floor and roof, room by tier, full or small spikes on the flats). Caught by `tools/gencheck.js` `openwave` (open > 0.35, room over the tier's, lining < 0.4) and measured by `tools/wavestudy.js --gen`.
- [ ] **A wave never touches a block face (top or underside), slides off an end or into a slope without a D block** (2026-11-28 probe logs: GD kills a wave on ANY block face, live scenery 90% death) (Evgeni 2026-11-28: "the merges between sections
  still bit wierd, probably worst on the wave as it just crashes the grounds"): joins put D cells at every wave portal by
  themselves (lib/scenejoin.js); inside a wave section use a seam block or a D cell. The table of where each mode can
  slide: knowledge/section_types.md "Where each mode can slide". Checked by the solve (the sim kills those slides).
  In AUTO stretches too: a wave the auto run lets touch a block needs D blocks (Evgeni 2026-11-28, dying at 90% of an auto
  wave: "its a wave hitting a floor ... no d blocks so the auto dies"; our sim let it slide -- since 2026-11-28 the sim kills it
  too, PHYSICS.md "No slide on a block face"). `tools/autocheck.js` prints WAVE TOUCH.
- [ ] **Brick joins get 3+ flat blocks, and a brick whose own check found a prejump is not used** (2026-11-25, GDLM 44 v3: 1-2 block joins made 5 prejumps and a tap 183 ms after a gravity portal). `tools/brickpick.js` enforces it; score.js "prejumps" / "fairness" check it.
- [ ] **Height carries over between sections, never resets** (Evgeni 2026-11-26: "its not that each section just 5, its
  that between sections we always reset"; "we could make a level that just goes up in y by the sections"). Each section
  starts at the height the last one ended on; fly sections exit higher (or lower) than they came in; a level may climb far
  above the floor (the game, the sim and the camera handle it; the level map shows up to 150 blocks). Hellgate v4 set each
  section's floor on its own, so every portal dropped it back down. `tools/judge.js` "flat level" (to come).
- [ ] **No unseen roof** (Evgeni 2026-11-26 on Hellgate v4's ship entry: "we fall from the top, but there is no indication of
  top. some secret ways can be like that"): when the player comes into a corridor from above, or a stretch's ceiling is off
  screen, its roof must show (a visible top edge or deco line); an open sky above a corridor reads as a way over it. Checked: `tools/judge.js` "unseen roof" (the route at its band's roof or a raised band floor with no solid there).
- [ ] **The sign credits the humans, Claude as their tool** (Evgeni 2026-11-28: "its like its empowering the human, not
  replacing"): a human with a Claude wand, "Made by evgiz0r, with Claude" -- never a robot taking the credit. signature.js overlay.
- [ ] **The signature stays out of the gameplay** (Evgeni 2026-11-27: "cut our signature for now from actual gameplay and make it appear in like the last 5 seconds of the level not bothering the game play with whatever effects"): the sign is the quiet overlay
  (signature.js `overlay`, the default in make.js and autobeat): it shows over the last 5 s, behind the player, no effects, and
  the level ends at its last gameplay object. The two lines below (designed ending, no plain blocks) apply only to a level
  that asks for the old stage ending. Checked: tests/autobeat.js "quiet sign".
- [ ] **The last scene keeps going: no empty floor at the end** (Evgeni 2026-11-30 on GDLM 93: "i want some cooler ending,
  maybe just let auto continue. i dont like this empty 5 seconds on the floor endings"; a general rule): the gameplay (or the
  auto) runs to the level's last second, the quiet signature over it; never a black or empty ending. Checked: `tools/autocheck.js`
  STILL ENDING (auto levels, > 1.5 s), judge.js "flat ending" (levels with a route); autobeat's run-out is 2 blocks by default.
- [ ] **A sign stays long enough to read** (Evgeni 2026-11-30 on GDLM 93 v2: 'the note "this has to be good..." doesnt stay
  for enough time to read in vision'): readable for 1.5 s + 0.55 s a word, riding with the camera so it never scrolls away.
  Done by `tools/levelsigns.js` (readHold) for every sign; checked by `tools/loosetext.js` SHORT / LOOSE (rules.js "text").
- [ ] **An auto never sits flat for long** (GDLM 93 v3's last drop rode a ceiling 6 s): no stretch over 3 s with no height,
  mode or gravity change. Checked: `tools/autocheck.js` FLAT STRETCH.
- [ ] **No robot on a slope in an auto** (GDLM 93 v2 died at 97% in GD: the robot climbs a slope later than the sim): an auto
  leans on the sim being exact, so unchecked physics stays out of it. Checked: `tools/autocheck.js` ROBOT SLOPE; autobeat
  places no slope under a robot.
- [ ] **Effects build up through a level** (Evgeni 2026-11-30: "i want effects to go more and more extreme into the level"):
  one intensity per section, rising to the last drop (tools/arcade.js 3c is the example). Not caught by a tool yet.
- [ ] **Words in front of their plate** (GDLM 93 v1's pong "BORING" never showed in GD): a text object (914) on the same layer
  as a block under it is drawn below it in GD. Plate on B2, words on B1. Checked: `tools/textcover.js`.
- [ ] **Text reads in GD: big enough for the zoom, letters not overlapping** (GDLM 93 v3: "the fotnt bit too small / and the
  boring letters mangled up"): nothing under 0.45 on screen (scale x zoom), single letters spaced by GD's font (25 units a
  capital). Checked: `tools/textcover.js` SMALL / LETTERS.
- [ ] **Signs and words over the gameplay** (GDLM 93 v4: "the blocks sometimes hide them"): sign plates T3, words T4, nothing
  drawn over a text anywhere it rides -- including the panel it rides in (GDLM 93 v7: the pong net, a B1 dash in the word's
  own group, cut the R of BORING). Checked: `tools/textcover.js` COVERED (panel mates checked at the build spot).
- [ ] **A prop plays as it arrives** (GDLM 93 v6: "the tetris pops up too early and pieces fall only after a while"): a panel /
  game / set piece slides in when it is needed and something in it moves within 2.5 s. Checked: `tools/idleprop.js` (rules.js).
- Every play block of a designed level carries its design (Evgeni 2026-11-30, GDLM 93's cliff: "the blocks dont have texture"): no
  run of 3+ plain grid blocks where most are dressed; a deco clip must stop where the blocks start. Checked: `tools/bareblocks.js` (rules.js).
- [ ] **The end is as lively as the level** (GDLM 93 v3: "its still a bit dim in the end"): the last 15% not darker than the
  level's median light, nor fewer bright pixels. Checked: `python3 tools/endbright.py <level>` (DIM END).
- [ ] **A beat effect on the ground must be seen** (GDLM 93 v3: "the ground effects are also very minor, cant tell if its
  because color or actually nothing happens"): measure the floor strip's light across a beat (v4: 59 -> 120); a pulse
  between two dark shades does not read. Not caught by a tool yet: a per-effect "does it show" measure.
- [ ] **The ending is designed, not a flat walk to the signature** (same review: "design the last sign/gameplay a bit more.
  maybe some auto gameplay which is not just on the ground"): the last seconds get a set piece -- e.g. an auto (no-click)
  ride on pads / portals that climbs or flies -- leading into the signature. Checked: `tools/judge.js` "flat ending"; make.js `"outro": <seed>` builds one (AUTO.md).
- [ ] **No plain blocks in the ending, and it ends inside the song** (Evgeni 2026-11-26: "not to have the basic blocks on the
  bottom there (and not after the song ends)"): the ending's ledges float and are dressed (beatend.js `endDeco`), and the sign's
  screen comes before the music stops (autobeat `buildInSong`, `measures.songLeft` >= 0). AUTO.md "The beat ending: looks".
- [ ] **Raised sections fit the mode's play band** (found building Hellgate v5, 2026-11-26): ship, ufo, wave, swing (10 blocks),
  ball (8) and spider (9) play in a band centred on their portal (lib/physics.js portal(); floor = portal y - band/2, snapped,
  never under 0). At ground level the band starts at 0, so pieces fit; up high a portal at floor+1 puts the band's roof only
  ~5 blocks over the floor -- a piece taller than that dies on an unseen ceiling. Put the section's floor (or a corridor's
  base) on the band's floor; the climbing comes from ground sections (a cube steps up any height).
- [ ] **Pieces don't repeat back to back**: under 44% of the route's lego pieces share a signature with one of the 4
  before (official levels median 17%, p90 44%; our older levels 53%). `node tools/lego.js variety <level>`, score.js
  "brick variety".
- [ ] **Pieces of one section are close in clicks per second** (Evgeni 2026-11-26: "pick somewhat same balance, and probably
  close cps"): a picker scores a section's pieces against the section's CPS target, not each piece alone. `tools/pieces.js`
  shows every piece's span on the level map (`levelmap.js --pieces`).
- [ ] **Room at every portal, counted at 1x and stretched with the speed** (GDLM 73, 2026-11-26, nine rounds): the first
  input 7 blocks after a ground portal (13 after a flight's exit), the last 1.5 beats before the next portal (3 for ball /
  spider), no floor step right behind a portal (a forced jump on arrival), a flight's gate open 4 rows (a wave arriving held
  rose into a 3-row gate's top), no 1x -> 3x jump in one portal. `tools/planbuild.js` does all of it; score.js "fairness".
- [ ] **Single spikes at speed need air between them** (GDLM 73): at 2x+ at least 0.65 s from one jump to the next (0.5-0.62 s
  apart made the route take off 2-3 blocks early: prejumps), a double only with 0.6 s free on both sides (else a 25 ms tap).
  planbuild / brickpick `fillGap`; score.js "prejumps", "timing".
- [ ] **Balanced sections** (Evgeni 2026-11-25 on Hellgate v4: "this whole section has 2 clicks? we need balanced sections.
  with somewhat similar cps"): every section's clicks per second near the level's own (none under about half of it,
  breathers named as breathers). A 3 s ball part with 2 clicks next to 2-click-a-second cube parts reads as a hole.
- [ ] **No big gaps between pieces** (same review, 4 marks "too big gap"): inside a section the next thing to press comes
  within about a second; a long flat run-up or an empty landing between two pieces is a gap, not a breather.
- [ ] **No corridor twice, none too long** (same review: "way too long corridor", "again same corridor", "same corridor
  x3"): a fly part is a few short ideas (gates, open stretch, a narrowing, a wall to follow), each 2-4 s; never the same
  corridor recipe twice in a level, even in another mode.
- [ ] **A long stretch gets a new idea halfway** ("bit too long without variety"): nothing runs over ~4 s with one kind
  of obstacle; the official levels add a twist (a new hazard, a height change, an orb) every few seconds.
- [ ] **Every orb has an obvious reason** ("i dont get this orb"): an orb is there to clear something you can see
  from it; an orb on a ledge with nothing to clear is noise.
- [ ] **`node tools/fairness.js <level>` passes** (also `tools/score.js` gate "fairness"). It
  flags (FAIL): an input forced right after a portal (into a jumping mode: the first input's window
  closes < 250 ms after it; into the wave: the button must change within 300 ms); a jump mark where
  jumping kills and no jump is needed; a sawtooth floor at a portal into a ground mode; 3+ orb taps
  under 500 ms apart; a wave input with a window under 150 ms. WARN: a blind two-step opener, a stray
  mark. Fitted on the user's labelled deaths: 12/12 unfair caught, the fair one left alone.
  (DIFFICULTY.md "Fairness")
- [ ] **No prejumps.** Every jump is cued by what is in front. `node tools/sightread.js <level>`.
  (design.md "Fairness", GDLM 41)
- [ ] **No forced input right after a mode or speed portal.** Give an empty lead-in: cube ~6 blocks,
  ship ~8, others 2-3. A flat, readable floor before the portal; never a portal on a block's end or a
  corner. `node tools/tiercheck.js <level> --tier Easy` (lead-in per section). A mode portal reaches the
  walking line (a cube walking there touches it; else it can walk under it and skip the mode) and stands on
  flat ground: `node tools/portalground.js <level>` (GDLM 44 round 3). (levels/modes_low_tier.md;
  GDLM 44 entrance, GDLM 46 wall after the wave)
- [ ] **Recovery**: never land and have to jump again within ~100 ms, unless it is a steady rhythm.
  (design.md, score.js recovery gate; GDLM 42 v3)
- [ ] **Reactive cube parts**: every obstacle cleared by a natural jump on reaction, with a flat
  run-up between groups (4+ columns at Easy/Normal) and landing spots wider than 1 block. Never a
  landing on a lone block that forces the next jump within 250 ms, never 3+ hops in a row each forced
  right after landing. `node tools/reactive.js <level>` (score.js gate "reactive": FAIL at Easy/Normal).
  (critiques.md GDLM 45 v6, blocks 50-75: "very specific cube jumps ... instead of being able to react")
- [ ] **No dead air**: no input gap longer than the level's own rhythm (max 2 s, 2.5x its median gap between
  presses) and no empty screen -- no hazard, orb, pad or structure in view for 1+ s (official levels: 1 in ten).
  A calm is short and deliberate, with deco, and accepted in the brief. `tools/deadair.js`, score.js "dead air";
  craftlevel fills a short section with its own chunks. (the user on GDLM 61 v3, 38-46 s: "very big breaks with nothing")
- [ ] **The song offset sits on a beat** when the builder counts beat 1 from the level start: a hair past one makes every `"bN"` a beat late (GDLM 44 v5-v6). make.js prints `!! offset ... past a beat`; SYNC.md "bN".
- [ ] **Presses follow the song's beat**: the human route has about as many inputs per beat as the official levels
  (0.53-0.87 over the level, 0.50+ in its busy phrases; a calm phrase may be sparse). `tools/tempo.js`, score.js "tempo".
  (the user on GDLM 44 hellgate v6: "the cps is very small, compared to beat of the song")
  And at least the median Easy brick's clicks per second (1.82; rated levels' bricks 1.8-2.15 at every tier,
  knowledge/brick_tiers.json from `tools/brickstats.js --write`): score.js "tempo" warns below it. Evgeni 2026-11-26: "i want
  levels not to be so sparse, the beats are decently quick". Sweep: GDLM 70-73 pass (2.0-2.5), most of 41-69 are under.
- [ ] **No near-empty stretch inside the level**: the calmest 10% of 4 s windows keep 0.5+ clicks/s, no 2.5 s+ stretch without a
  press, under 20% of its bricks clickless, its bricks' median clicks/s within 85% of the target tier's. `tools/density.js`,
  score.js "density" (the whole-level number above can pass while one stretch is empty).
- [ ] **Density without timing**: arm the pieces the route never touches -- spike tips under hanging columns
  (3+ rows over the higher pillar beside them) and spike-tipped 1-wide pillars mid-pit, a row under the lower
  landing; never a spike on a top the route lands on. Checked: windows unchanged (CRAFT.md "Density").
- [ ] **Pillar hops are tapped, not held**: at Easy/Normal, pillar tops 3-4 wide; a rise is a plain
  step with no pit (any pit cuts its window with the next face: 208 ms over 1 column), a drop crosses a
  3-column pit, +1 per extra row (2-column ones were walked across); floating steps go down, not up. Jumper's 1-2-wide pillars are a Harder rhythm that only works as a held bounce. Generated
  by tools/structures.js pillarRun; checked by the reactive and hazards-matter gates. (the user on GDLM 61
  v1, blocks 15-60: "these clicks very unnatural ... the timings seem reallllly awkward"; CRAFT.md)
- [ ] **Windows on the player's route, not only the solver's**: every jump of the natural replay (what
  the viewer and the game show) timed on its own up to the next input; none under the tier's floor.
  score.js gate "player timing". (GDLM 47 v2: the timing gate said 113 ms on the solver's route, the
  player's route had a 4 ms jump at block 67: a spike, then a block 3 later, landing between them)
- [ ] **A jump over a spike needs no timing around a block**: no press whose window is cut short
  (< 250 ms) or split by a block, ceiling step or slope rather than by the hazard (a lip right after
  the spike, a step where the jump comes down). No step 2 to ~5 blocks after a spike (at 1x; where
  its jump comes down: GDLM 47 ~29.3 s): the step right after the spike (one jump lands on it) or
  farther. Same check and gate ("reactive"). Patterns: spike-block `at 1, w 3` and block-spike-block
  `w1 2, w2 2` at Easy/Normal. (critiques.md GDLM 45 v6 ~21.5 s)
- [ ] **Cue a jump onto planks over spikes**: a plank row straight over a spike row, reached by a jump
  from flat ground with no cue, killed the user 7 times (GDLM 60). Give it a cue (a mark, a step, a
  visible landing) or room. (PHYSICS.md "GDLM 60 physics lab")
- [ ] **A dash ends in open space**, or where it must end is telegraphed: a solid post right after a dash
  orb's run killed the user 5 times holding the dash into it (GDLM 60). (structures: dash-orb-pit)
- [ ] **Orbs can be buffered**: a press held a little before an orb fires it on first contact; an orb only a
  precise mid-orb click takes is a warning. **No jumps over nothing**: stairs and step-downs are walked off.
  score.js gates "orb buffer" / "pointless jumps" (lib/natural.js; the user via physics, 2026-11-24)
- [ ] **Every hazard matters**: none walked over without a jump (slabs at one height 2 apart over
  spikes are crossed on foot: the spikes are pointless and leave a "do I jump?" doubt). Make it a real
  jump (gap 3+, or rising slabs) or keep the spikes out of the way. score.js gate "hazards matter".
  (critiques.md GDLM 47 ~18.7 s)
- [ ] **Symmetry = good**: an orb sits over the centre of its spike row (within half a block), pairs
  mirror each other. If the timing wants it off-centre, change the structure (the row, the landing),
  not the look. make.js centres orb-pit orbs itself; score.js gate "symmetry". (GDLM 45 v6 ~28.4 s)
- [ ] **A flying mode's exit portal is framed on all sides**: a roof AND a wall up to the band's top,
  so no route flies over it. The skips gate also runs the player's route. (TASTE.md; GDLM 51)
- [ ] **Calm after a flying exit**: ~10 blocks with nothing to jump after the cube lands (compose does it
  since 79635eb). A pattern change that moves the exit later moves the next hazard into a prejump: GDLM 50 v3's
  spike 7 blocks after the wave landing (score.js "prejumps", block 283). (TASTE.md; GDLM 50 v3)
- [ ] **Open with a plain jump**: the first obstacle has no orb or pad in it; the first orb comes after a few plain jumps (official 1-21: first hazard at block 10-21, first orb at block 12-264). GDLM 52 v2, the user's first real play: 4 of 11 attempts died at 1.4 s on its opening pink-orb pit over four spikes. `node tools/softrules.js` "opener" (3 levels: 46, 52, 68); tools/planlevel.js opens orb-free.
- [ ] **Orbs**: mostly single (~3/4). A chain of at most 2-3, ~3 blocks apart, climbing ~1 block in
  all, one orb kind, and a hazard-free surface ~1 block after the last orb. Never a chain where a
  normal click falls to death or that carries the cube toward the screen's edge.
  `node tools/obstacles.js orbchains --file <level>`. (levels/obstacles.md section 5; GDLM 46 v2)
- [ ] **A landing you can stay on**: after an orb, pad or obstacle, the cube lands on one surface across
  every early/late press; never a gap in front of a wall that needs an instant jump (a dead end).
  `node tools/polish.js <level> --dry --passes none` (two 4 ms jumps there). (critiques.md GDLM 44 v12)
- [ ] **Orbs at the natural arc**: the first orb of a chain where a normal take-off jump tops out (at the
  apex or up to 1.5 blocks after), each next orb where the previous orb's arc tops out; the take-off has
  >= 100 ms with the orbs clicked when reached; orbs on the hazard row's halves or thirds.
  `node tools/orbarc.js <level>`. (critiques.md GDLM 44 v12/v13: "unnatural and small")
- [ ] **Clean spike groups**: no overlapping or doubled hazards, no 1-2 column gap inside a group, no
  hazard within 1.5 blocks before a pad. `node tools/clusters.js <level>`. (critiques.md GDLM 44 v13)
- [ ] **Orbs where the arc already goes**, not grazed at the arc's edge. (design.md; GDLM 44 orb ladder)
- [ ] **Jump arrows only on real inputs**, ~1 block above the surface, right at the press (the hazard
  ~0.5 block ahead). Used where a jump can't be read in time (after a drop, after a portal, the first of
  a pattern), consistently, small and softer than the level. `node tools/obstacles.js indicators --file <level>`.
  (levels/obstacles.md section 4, design.md "Telegraph"; GDLM 45 v4, GDLM 46 v2)
- [ ] **A difficulty number is the person's, not the route's** (Evgeni 2026-11-29 on the showcase's main-level cards: "we dont hold on staircases and it looks more difficult than it is", "this timing is fake as well"): taps a hold through a staircase takes are not inputs (tools/holds.js), and a jump's window counts with the press before it free to move too (our route landing late on a pillar made Jumper's next jump read 71 ms). tools/mainmoments.js does both; lib/windows.js still fixes earlier inputs, so not caught by a tool yet: tightest-window numbers elsewhere (score.js, difficulty) can still be a route artifact.
- [ ] **The shown route is the human route** (the default; route.kind "human", or "limit" with why): no skips, no unneeded press, taps not holds outside ship/wave (a tap ~60 ms, like a real one; family: "human taps"), orbs buffered, no jumps over nothing, flying the safe line. `node tests/saved_routes.js --all` (PHYSICS.md "How the route is chosen").
- [ ] **No timing harder than the level's tier** (the user, 2026-11-25, on the main levels: "wherever a timing is too hard for the level, its probably not the path"): every press of the shown route has a window of at least the tier floor -- 100 ms Easy / Normal, 90 Hard, 80 Harder, 60 Insane, 30 Demon (raised 2026-11-28); under it, the route is probably not the intended one, so re-search there. `node tools/tight.js [n] --fix` for the main levels (tools/mains.js runs it after each job); DIFFICULTY.md "Too tight for the level". A window counts the press before it as free to move too (2026-11-29, lib/difficulty.js prevFree: Can't Let Go 50 -> 88 ms), so a "tight" press that a better-timed earlier press opens up is not tight.
- [ ] **Orbs near their centre, flying not too busy** (Evgeni 2026-11-28 on the mains' showcase: an orb taken at the edge of its reach looks skipped; a ship with 8-11 inputs in 3 s is "too pro"): `node tools/orbskip.js` (off-centre orb presses, orbs passed, busy flying per tier); humanCost `orbOff`, ship dwells 96 / 64 first.
- [ ] **The shown route clicks where a human would**: early in a wide window (~40% in), never at its
  last safe frame -- the replay, the arrows and the level map all follow it. `node tools/windows.js <level>`
  ("pressed N% in"; lib/natural.js step 4). (the user on GDLM 45's ball: "i would prefer to click way earlier")
- [ ] **No dash-orb skips** (Evgeni 2026-11-25: "holding them can skip a lot of gameplay which is intended"): a dash orb held
  to its longest, or released at any later tick, must not fly over the intended presses that follow; a wall or ceiling ends
  the dash where it is meant to. Checked per join in the lego plan (LEGO.md); not a score.js gate yet.
- [ ] **The human route flies on easy timings, not on fewest presses** (Evgeni 2026-11-25: "its better to get an extra
  click or two than having a terrible timing ... mostly in the flying sections (wave ship ufo swing). we can have a tas doing
  little clicks but human route should avoid bad timings at the cost of an easy timing"; and on a jittery wave brick: "thats
  obviously not the human path"). So: an extra press or two is fine when it widens the windows; a run of tiny taps is not
  (3+ presses under 0.1 s apart in one brick, or close taps where a window is under 60 ms). By that rule 4 of the main levels' 218 flying bricks fail (18 of 60 wave
  bricks have some close taps, Deadlocked 13), from lib/natural.js's corridor steering; the solver thread re-plans them. A brick's
  layout may be reused, its flying taps are re-planned (LEGO.md "The replay"). **Slide where you can** (Evgeni: "many places
  wave avoids ground but probably in many of them we can slide on it avoiding the clicks in the middle"): a wave (or ship)
  riding a flat floor or ceiling instead of zigzagging over it saves presses; leave before the block's end (the wave dies
  sliding off a corner, CLAUDE.md calibration) and never into a rising slope. In the planner (lib/natural.js fly, EASY_MS 100):
  a flying line never wins on fewer presses when its tightest window is under 100 ms and tighter than the old one, and a line
  with up to 2 more presses wins when it widens a window under 100 ms by half. `node tools/flystyle.js <level>`: tightest
  window per stretch (PHYSICS.md "The wave like a person"). The wave slides on flat floors and roofs instead of hovering above
  them with corrections (Evgeni: "we can slide on it avoiding the clicks in the middle"); a slide is not a near-wall tick.
- [ ] **Wave**: zigzag turns wider than ~100 ms apart; no head-on slopes at a portal exit; the exit
  portal over a flat floor, level stretches at the turns (patterns.js wave-zigzag `flat`, `leadGap`).
  (design.md; GDLM 44/46 real-game deaths)
- [ ] **The wave route follows the corridor's pattern**: one input per leg of the corridor (hold up one slope, let go down
  the next), tight lines only where the gap asks for them; no small corrections (re-presses under 150 ms) beyond the
  corridor's turns + 2. score.js route gate WARNs "off the pattern"; `node tools/flystyle.js <level>` per stretch.
  (the user, 2026-11-25: "these corridors should be just few holds and releases"; PHYSICS.md "The wave like a person")
- [ ] **Jump off an edge before its last tick**: a cube / UFO / robot route does not press with its centre already past
  the block's end (reads as sliding off the cliff). lib/natural.js `edgeJumps` moves such presses earlier; `GD.edgePresses`
  lists them. (the user on ToE2 brick 237, 2026-11-25: "some wierd ufo jumps on the clif, he slides?! it shouldnt")
- [ ] **Jump marks clear of hazards**: a mark shows the take-off, its centre >= ~1 block in front of the
  hazard's hitbox, never on or touching one. Placed by decorate.js jumpIndicators (INDICATOR.clear);
  `node tools/indicators.js <level> [--fix]`. (the user, hellgate round 2: "indicator inside spike")
- [ ] **Jump arrows a block in front of the hazard, low, never over it**, and no two under 2 blocks
  apart: `node tools/softrules.js <level>`, score.js gates "arrows" and "jump marks". (GDLM 50 v2: "arrow
  into the spike", "too close to the spike, almost inside it")
- [ ] **Corridor mouths flush**: no notch or hanger where a roof or floor meets a slope or a portal
  (softrules "stubs"; GDLM 50 v2's wave entrance: "this entrance is wrong in its shape").
- [ ] **Jump marks sit low**: about 1 block over the surface (make.js lifts them 30 units), and none
  where no jump is needed (placed from the natural replay's real jumps only). (GDLM 45 v5, the user)
- [ ] **Invisible parts**: ghosted (faint), fully hidden only for a chunk already seen. No fakes at
  Easy/Normal. (design.md, STYLE.md; GDLM 42; official_01-08.md)
- [ ] **Even difficulty**: no late spike. Timing per tier: DIFFICULTY.md "Tier ladder" (Easy: no window
  under ~60 ms, almost none under 100 ms). (players_say.md: a late spike makes a rating feel wrong)
- [ ] **Generated sections clear on their own planned presses, with one click style each** (Evgeni 2026-11-27): a
  presses-first type's taps alone clear it (layoutcheck `planCheck`, tests/sectiongen.js); cps and holds differ between
  generations but drift only a little inside one (section_types.md "One click style per generation").

## Not bland (rated Easy/Normal 2.0-2.1 medians)

- [ ] **A single hazard can carry a design** (Evgeni 2026-11-26: "a spike inside a smaller spike ... glow, layers"): 81-87% of
  2.0-2.2 rated hazards carry deco, 59-70% two or more parts; dress them with tools/spikedesign.js (inside parts in front,
  at most 0.8x, on their own channel; glows behind at most 1.4x: `node tools/spikedesign.js check <level>`).
- [ ] **Hazards follow the path** (Evgeni 2026-11-26 on the auto levels' saws: "random, not following the path"): of the
  level's hazards 8-40% threats (within a block of the route), 25%+ guards (1-3 blocks: the lane's frame, shuts secret
  ways), at most 60% fill; half or more of the jumps over something; 2+ hazards near the path a second (official
  17 / 45 / 38%, 71-83% of jumps). Check: score.js gate "hazards" (`node tools/hazards.js level <lvl>`); place them with
  lib/hazards.js `hazardsAlongPath`. HAZARDS.md.

- [ ] **The background never reads as solid** (the user's Two Moons mark, 2026-11-25: "solid background is confusing"). Back
  shapes must not look like blocks you can land on: no block-like squares with lit rims behind the play, lower value and
  contrast than the path's bodies, softer or no outlines, a different hue or some transparency. `tools/roles.js` (pathDeco).
- [ ] **Play blocks are a material, not a flat fill** (the user, 2026-11-26: "The blocks are still very timid. No effects. No
- [ ] **Block design in layers** (Evgeni, 2026-11-26, with 8 tutorials): outline + inline, a 2-3 colour base with low-opacity texture, details small = high contrast, glow sparingly (top light, bottom dark, black lines in front of glow), 3D lines all one direction and darker. DECOART.md "Block design". Check: `tools/blockart.js` (by eye for now).
- [ ] **Not only flat shapes** (Evgeni, 2026-11-26: "bland compared to real levels"): rated 2.2 levels put ~22% of deco in front (T2+), ~11 big set pieces a screen, gradients / soft glow, particles, fades (alpha ~190/min), camera moves and shaders, and a new scene per section. Check: `node tools/modern_look.js <level>` + `node tools/decocomp.js <level>` vs DECOART.md "Why it still looks bland". Add them with `tools/decofx.js`.
- [ ] **One block design and one spike design at a time** (Evgeni, 2026-11-26: "we usually dont want to mix multiple spike or blocks near each other ( maybe one day ). but for different sections and different vibes we surely would want to change. but probably not too much according to the director of the level"): inside a section every block wears the same design (tools/structdesign.js) and every hazard the same spike design (tools/spikedesign.js); a change comes only at a section change with a new vibe, and the level's plan ("director") allows few changes (2-3 looks a level, a return to an earlier look counts as none). Jump indicators keep ONE style for the whole level, apart from the block and spike designs and in a colour away from the hazards' (`"indicators": {"colour": "auto"}`, tools/indstyles.js) (his note: "dont want to confuse blocks and indicators"). DECOART.md "One look per section".
- [ ] **Structures connect, unless the level says otherwise** (Evgeni, 2026-11-26: "structures should in general connect, unless something else happens on the level ( bigger space, transition )"; "making a level look like an extended one and not a set of island structures"): RobTop's gameplay is islands too (tools/islands.js: 5.3 a screen in cube pieces), so the joining is visual: something soft holds each island (two ropes / chains / rods near its ends, one in the middle of a narrow one, from above or below; Evgeni: "as if something is holding it"), rope bridges between close islands, thin and behind the play, never where the route passes; no join across a portal or a gap over 4 blocks. `node tools/connect.js <level> --route <route.json>`; DECOART.md "Connected structures".
- [ ] **Big structures are not empty inside** (Evgeni, 2026-11-26: "the big ones feel very empty inside"): a body 3+ blocks thick gets texture over its whole inside (panel seams, rivets, a few lamps, a layer line along the shape, a top-lit gradient), not only layers at its edge; structdesign.js `dress()` does it by default (`interior()`), and make.js's structure deco pass applies it (spec `"structures"`, tools/structdeco.js); DECOART.md "The inside of big structures".
- [ ] **No "depth" effect on plain blocks; islands held** (2026-11-27, GDLM 75): depth's dark extrusion merges with a block's black body (roles gate FAIL), use bevel; every floating island gets a holder clear of the path (connect.js slides inward from a blocked end). Autos are scored on their zero-press run (score.js gate "auto").
- [ ] **One design theme per look, changed on the fly** (Evgeni, 2026-11-26): blocks, spikes, saws, holders, indicators, sky and background deco come as one combination (tools/designthemes.js), a section may change any part of it; `"structures": {"theme": ...}` in make.js; DECOART.md "Design themes".
- [ ] **Background apart from blocks and hazards** (Evgeni, 2026-11-27: "the background and the blocks look too alike"): sky and backdrop in another hue than the blocks, block body vs sky luminance ratio >= 1.5; `backdrops.check` (the structure deco pass notes `!! contrast`), score.js gate "roles" on the whole level.
- [ ] **Play up on structures, connected, little open space** (Evgeni, 2026-11-27: "gameplay [...] mostly above ground [...] much more structures, and more connected ones. less open space"): the path runs on masses down to the ground, pits of spikes between, held islands, ceilings above; ground play only as a short change. DECOART.md "Design themes"; judge.js notes a "ground start".
- [ ] **Block dressing follows the real blocks** (Evgeni, 2026-11-26: "not exactly coherent in the corners"): beat-synced blocks sit off the 30 grid, so dressing is drawn from each block's x, y (never `c * 30`); inlines turn at inner corners, outlines meet, inline one z-order under the outline. DECOART.md round 5b; `node tests/decofx.js`.
  good texture. All single filled color"). Lit open tops, darker with depth, a surface texture (facets), a feature with light
  (glowing seams on the beat), an edge and a shadow. `tools/blockart.js` (decoart.js --blocks); DECOART.md "Blocks".
- [ ] **A section's backdrop is one composed picture** (focal light at a third, values light far -> dark near, nothing in
  it reads as gameplay): DECOART.md, `tools/decoart.js`.
- [ ] **The play stays visible: deco never hides the path or a hazard** (the user, 2026-11-25: RobTop's levels are amazing
  for "the visible play"; "if you dont see a spike the timing is obviously harder"). No deco in front of the lane the player
  can be in, none behind a hazard in its value or hue (it must stand out), the richest art at the lane's edges, quiet behind
  the hazards. `node tools/lane.js <level>` (clutter = 0), `tools/roles.js` (pathDeco, hazards), `tools/readability.js --gate`.
  Nothing hazard-shaped that is not a hazard near the lane (icicles or thorns under a ceiling over the lane read as spikes:
  the ice kit, 2026-11-26), and no big flat shape filling the screen behind the play (a lone peak or volcano reads as a wall).
- [ ] **Motion and colour on every screen, not only at the start** (Eclipse v2-v4, 2026-11-25): one calm pulse a beat, a drift and a
  spin per section, 10+ colour channels a screen; triggers placed along x, since the measures (decostudy, taste) count by x.
  `node tools/taste.js score <level>` (dsMotion, dsChannels). Warm light behind the path: cool rims (`tools/roles.js`).
- [ ] **Not repetitive** (the user, 2026-11-25: "way too repetitive, in the gameplay and structures"): no mini-structure
  over ~4 times, no zigzag / tunnel of identical legs, corridors change height. `node tools/repeat.js <level> --top 3`
  (R; taste.js "repetition (user rule)").
- [ ] **Orb spacing**: 6+ blocks between two orb structures (gd-polish, hellgate v7: s:red-orb-wall right after
  s:green-orb-flip prejumped; s:orb-ladder-2 there made a 3-orb chain under 500 ms). compose enforces it; the prejumps and
  chains gates catch the rest.
- [ ] **Few triple spikes** (the user, 2026-11-24: "lets do less triple spikes for now"): at most one per ~15 s, never two
  within 4 s; singles, doubles, pits, pillars and orbs carry the jumps. `tools/triples.js` (sweep: `--all`), score.js
  "triples" (WARN); compose turns a second triple in a section, or one within 4 chunks of the last, into a double
  (`"triples": "allow"` in a brief = off). A triple = exactly 3 full spikes in a row (4+ is a pit). Sweep 2026-11-24: 4 of 29 levels over it (GDLM 43: 11 triples in 31 s,
  47: 10, 64 v5 and 69: back to back), 39 triples in all; 6 of 81 library structures hold one (triple-spike, robot-triple,
  spider-zaps, spider-steps, pad-launch, red-orb-wall).
  A 1x triple's window is 45.8 ms in the sim (11 ticks): a brief with triples and minWindowMs 50 fails "timing" on
  every reseed (GDLM 72 round 1: 8 compose rounds, 21 min, all on it). Harder with triples: minWindowMs 45.

- [ ] **Long enough, with long sections**: 60 s or more (official 78-95 s) and at most ~6 mode changes a
  minute (official 1.3-5.2; ours were 7-17: short snippets). score.js gates "length" and "mode changes";
  compose notes it from the brief. (QUALITY.md, TASTE_DATA.md)
- [ ] **Height changes and no repeats** in the jumping modes: 10+ floor changes per 10 s, a 3+ block
  range in every 10 s, no flat 10 s, at most ~45% of standing on the bare floor, at most 5% of 4-move
  patterns repeated within 10 s (official medians: 13.6, 7 blocks, 0, 28%, 0%). `node tools/flow.js
  <level>`; score.js gates "height" / "repetition". (STRUCTURES.md; the user on GDLM 47's upside part)
- [ ] **No structure 3 times, corridors that move** (the user on GDLM 71, 2026-11-25, 12 marks: "x6 of the same mini
  structure", "should be 2 max", "with ball/spider/wave there should be different corridors (where top and bottom not
  same height)"): in every flying corridor the floor and roof change heights apart, obstacles vary, and no stretch
  repeats back to back more than twice. compose.js gives every ship / wave / ufo / ball / swing / spider corridor a
  `vary` seed (tools/patterns.js: segments with their own floor / roof and motif; `"vary": false` in a brief or section =
  the old periodic shapes). Measure: `node tools/repeat.js <level>` (loop, motif, corridor, R). Two flying modes back to
  back switch directly (no cube portal and run between them; `"directSwitch": false` = off), and a cube section whose
  next chunk does not fit ends with a single instead of an empty run.

- [ ] **Built on blocks**: a block, slab or slope in ~45-50% of the cube columns; most spikes on
  ledges, steps, pit edges and under overhangs, not lone on the floor. `node tools/obstacles.js structure --file <level>`.
  (levels/obstacles.md section 1; GDLM 41-45 had 13%)
- [ ] **Readable climbs**: every climb (3+ rising landings) has a press moment the player can find on each step: steady
  spacing between the jumps (within 1.5x), a landing of 0.3 s+ on the ground (4+ blocks at 1x), the next step on screen
  when the press comes (the camera lifts only 0.38 blocks per block above 2), no window under 120 ms. `node tools/climbs.js
  <level> | --all | --library`, score.js "climbs". The stairs pattern now makes 4-wide steps. (The user, 2026-11-24, on
  GDLM 68's ladder: "those cube ladders are way too bad to play. its almost luck based if i can find where to click".
  Flagged then: all 5 climbs of GDLM 68 (3-wide steps; station 1's top two steps off screen), 1-3 in each Golden Hour,
  41, 66.)
  Calibrated on the user's GDLM 68 run (recording 2026-11-24 19-47-52, gd-physics): climb 1 (9 steps, 6 short landings, the
  next landing hidden) took 5 of 6 deaths, nobody past step 3, the sim agreeing; its route was one HELD press bouncing up,
  the player taps. So score.js "climbs" FAILs a climb with 3+ short landings, or short landings and a hidden next one.
- [ ] **No stale stretch**: the longest time with no mode / speed / gravity / size change (a blue or green orb or pad
  counts) stays under 35 s at Easy / Normal, 25 Hard, 18 Harder, 15 Insane+ (official levels 1-6: 28-46 s; the later
  ones mostly 4-15 s). compose adds a cued gravity structure (blue pad, gravity portal pair, ceiling run) to cube sections
  of 10+ s at Normal and up. score.js "stale stretch". (The user, 2026-11-24: "a bit more upside down ... almost
  everything is very stale". Over it then: the Golden Hour versions, 34 s of sunrise at Hard.)
- [ ] **Modes for the tier**: a level's modes, speeds, sizes, orbs and pads fit its difficulty the way the official levels
  bring them in (DIFFICULTY.md "Mode order": Easy = cube, ship, yellow / blue pads; Normal adds gravity flips and yellow
  orbs; Hard pink pads; Harder ball, pink / blue orbs; Insane mini, UFO, wave, 2x...). score.js "mode tier" WARNs a
  feature more than a tier above. (The user, 2026-11-24: mode difficulty follows its appearance in the main levels.)
- [ ] **Structures from the library**: compose.js puts a ranked structure (STRUCTURES.md) in every
  plain 1x cube section by default; a hand-made spec names them as `"s:<id>"`. Mechanics our levels
  never had rank first. `node tools/structures.js rank`. **Only ready ones, and ready includes the check in
  context** (a spike before, an orb pit after, 2 columns each: `check --context`): a piece that passes alone
  can make orb chains or jumps timed around a block beside its neighbours (GDLM 64 v2/v3). compose leaves out
  a not-ready `s:` piece even when a brief names it by hand.
- [ ] **Structuring** (CRAFT.md "Structuring"): outlines varied (not plain rectangles), structures joined to each other, not only
  square shapes, the theme in the gameplay shapes, no long orb strings as the only mechanic. Not checked by a tool yet.
- [ ] **No piece kind on repeat**: at most ~25% of the level's 2 s pieces repeat a signature from the 4 before
  (official median 20%, ours 43%); few flat-cube pieces (official 2%, ours 33%). `node tools/lego.js variety <level>` (LEGO.md)
- **No layout twice** (Evgeni, 2026-11-25: "many duplications like this"): the same block-for-block chunk again is a repeat
  even at another phase; ours had 90 of 751 pieces (12%) vs official 1 of 838. `node tools/lego.js mine ours` flags `dupOf`
  (LEGO.md "The catalogue as Evgeni browses it"). Pieces he voted on: `node tools/lego.js votes` (a weight, not a ban).
- **Combining like the main levels** (LEGO.md "Combining", `node tools/lego_seams.js`): the next piece another kind but about
  as hard (official: same signature 16%, ours 37%); portals entered on the move, not walking in (official 93%, ours 54%),
  ~0.4 s quiet before and ~0.5 s after; some portals change speed too; use height (5 of 22 main levels climb past 20 blocks,
  ours never pass 8).
- [ ] **Variety**: ~15 kinds of gameplay thing; 4-5 modes and 2-3 speeds; a portal every ~2-3 s;
  ~25 orbs and pads per minute; at least ~90% of the chunks new. `node tools/variety.js <level>`.
  (levels/variety.md)
- [ ] **Pace of new things**: something new every 2-5 s in the first half; yellow pad and orb by ~10 s,
  a second mode by ~15-20 s. Show each new thing once or twice, calmly, then move on.
  `node tools/obstacles.js intro --file <level>`. (levels/obstacles.md section 3)
- [ ] **Sections read as Easy/Normal**, with no "off" or "sparse" ones. `node tools/tiercheck.js <level> --tier Easy`.
  (levels/modes_low_tier.md, tier_ref.json)
- [ ] **Ultra-synced levels sync the INPUTS, not the obstacles**: build them beat-first (`tools/hitbuild.js`):
  the planned taps alone, each on a real hit (tools/hits.js), must clear the level in the sim. Sliding
  obstacles until a window covers the beat left 11% of presses on a hit (GDLM 62 v2: "there is no sync").
- [ ] **Every ship press has something at the ship's height right in front of it** (a pillar it must rise over,
  or for a press that only stops a fall, a roof coming down past the dip), within 3 blocks of the latest
  moment it works. A tunnel floor far below or a step 5+ blocks on is a prejump. `score.js` gate `prejumps`;
  built in by `tools/hitbuild.js` (SYNC.md section 8).
- [ ] **The level answers the song's impacts, and has no dead stretch in a heavy part** (the user on GDLM 44, 2026-11-25:
  "in 53-54 there are big drums like we are entering new section, but in the level its nothing"; "2 seconds of nothing"):
  every impact of strength >= 0.5 gets a section start, portal or speed change within 1 beat, heavier parts may speed up,
  and 1.5 s with nothing to do sits only where the music is quiet. `node tools/impacts.js --level <level>` (SYNC.md 9).
- [ ] **Sync loosely**: portals, speed changes and the drop on the music's moments; most clicks free.
  `node tools/sync.js`. (SYNC.md "How much to sync")

- [ ] **Taste from data** (308 rated / unrated community levels, within tier and era, effort taken out):
  featured levels have **fewer hazards per block** (delta -0.25; epic+ vs featured -0.33) and **longer
  sections** (fewer mode / speed swaps per minute, -0.28), and a fuller look -- above all **motion on every
  screen** (move / rotate / pulse triggers on deco, +0.32 with effort out).
  Against real sections of the same type (`tools/compare_sections.js`): we over-sync -- deco pulses on the beat 57% vs
  31% (luck ~30%), portals on bar lines 100% vs 33% -- and under-animate (motion triggers per screen 10 vs 45). `node tools/taste.js score
  <level>`; score.js gate "taste". Most of the user's spot rules come out "unclear" in level-wide data
  (not weaker for it). (TASTE_DATA.md)
- [ ] **Crafted like RobTop's** (the user: "nothing at the level of ... Jumper or xStep"): many small
  pieces (>= 12 per 100 blocks) over a floor that is a hazard >= 35% of the columns, neighbouring pillars
  of different heights, rods and chains attached to pieces, <= 20% loose deco. `node tools/craft.js check
  <level>` (score.js gate "craft"); generate with `"craft": true` and the craft structures. (CRAFT.md)

- [ ] **Auto stretches** (AUTO.md; the main levels spend ~10% of their length with no press, 4-15 stretches of ~1-1.5 s,
  often ending in a mode portal): a level has some, each clears with NO press, and a stray tap there does not kill
  (clickSafe >= 0.8 in `knowledge/autobricks.json`). Pick them from `tools/autobricks.js`.
- [ ] **Auto parts are planned from the beat** (Evgeni 2026-11-26: "plan our change of movement ( pad/portal ) , according to
  the beat"): each change of movement fires on a beat, in motifs (AAAA, BBBB, a mix), and every trigger moves the player.
  `tools/autobeat.js` builds this way and measures `onBeat` (aim 0.9+). On the song's NOTES, not only beats (Evgeni: "we hit
  like 1/6 of the notes"): `notesHit` aim 0.5+, every note in loud parts; speed portals follow the music's `speedPlan`.
  The same music keeps the same auto vibe: each band of notes (low / mid / top) has its own kind for a batch, rerolled at
  the song's transitions; the song's hits are staircase steps; the ground under an auto stretch varies.

## Looks like 2.2, not 1.0 (levels/modern_look.md)

- [ ] **No white deco by accident** (the user, 2026-11-24, after GDLM 67 in the real game: "our deco being pure white within the game is still expected?"): every deco object's colour channel -- its key 21/22, or its default (channel 1 for 211 / 693) -- is defined in the header or by a colour trigger before it; otherwise GD draws it WHITE. `node tools/channels.js <level>`, score.js gate "channels" (FAIL).
- [ ] **Colour by role** (the user, 2026-11-24: "clear contrasts between the different things (ground, spikes, deco). Sometimes the path is very unclear with similar shades of black, grey, brown"): sky and deco may be busy and mid-tone, but the path reads as a mass (a block's dark body stands off the sky, or its rim does in an empty sky), hazards keep their own hue and value, and no deco touching the path or a hazard sits in its value and hue family. `node tools/roles.js <level> --shots 3` (score.js gate "roles", FAIL at 10% of sections; officials 0-5%); palettes from `decokit.rolePalette(hue)`. ART.md "Colour by role".
- [ ] **Readable colours, not mush** (the user, 2026-11-24: "sometimes its not clear and its all mooshy"): judge by
  BRIGHTNESS, not hue -- hazards and blocks stand out from the background at every moment (luminance ratio hazard/bg
  >= 1.6, block/bg >= 1.15 with an edge; aim for 3+ like most official sections) but not STARK (median block/bg
  over 6.5, black blocks on a bright sky everywhere: rated 2.2 levels sit at 1.35-6.2; `decokit.midTone(hue)` gives a
  mid-tone palette with clear hazards), the floor shows (ground/bg >= 1.1 or a bright
  ground line), a spike and its block are one colour or clearly different in brightness (never two hues at one value),
  no glow/deco in front of hazards. Colour triggers included. `node tools/contrast.js <level>` (score.js gate
  "contrast"); palette rule in ART.md "Colour readability".

- [ ] **Budget**: ~10-50 objects per block. Fall Out, the user's own example, has 13; the levels the
  user played have a median 46. GDLM was at 1. `node tools/modern_look.js <level>`.
- [ ] **Layers**: ~40-60% behind the play (B5-B1), ~15-40% in front (T2-T4: glow, dots, particles,
  see-through set pieces), never a solid fill over the play.
- [ ] **Colours that must show from the first frame live in the header**, not only in colour triggers:
  the editor runs no triggers (the signature looked pale in the phone editor). Channels 988-999 are the
  signature's. (VISUALS.md "Signature")
- [ ] **Colour**: every deco object on a colour channel, ~30-60 channels with a third blending, HSV on
  ~40-50% of objects.
- [ ] **A theme with one motif through the level, and a new scene per section**: palette, frame and
  background change with the mode. Mode changes and look changes go together.
- [ ] **Motion**: moves, fades and particles (~100-150 each per minute). The camera changes at
  sections. Shaders only at transitions and drops. Per screen by energy (gd-taste's section comparison, 2026-11-24:
  rated 2.2 median 48 a screen, ~1700 pulse/move/rotate a minute; ours 10 and 406): drops ~45, grooves ~25, calm ~12,
  pulses mostly off the beat. `decokit.motion(x0, x1, {beat, spb, energy, pulse, bob, sway})`; decostudy.js measures.
- [ ] **Shape of the level**: a dense opening, quiet 1-2 s transitions, the biggest effects at the
  drops. A title at the start and credits at the end. Don't copy any one level's art.
- [ ] **The title clears GD's "Attempt N" counter**: it shows ~5 rows up from the start to ~6 blocks
  ahead (more with 3 digits); the title starts after block 12. make.js warns on any text there.
  (GDLM 47, the user; measured on recording 2026-11-23_02-51-50.mkv)
- [ ] **No empty patches**: every screen-wide stretch has at least half the level's own deco per
  block (open cube stretches get a dim back row and dots from the modern pass). score.js gate
  "deco coverage". (GDLM 45 v6 ~24.7 s: "some places are very empty in deco")
- [ ] **Attached to the player: rare, x only, pure deco** (Evgeni 2026-11-28): a scene locked to the player / camera rides x only, never y; only pure deco, and rarely. Partly caught: tools/grounded.js `check` flags creatures tied to the player's height; not caught by a tool yet: how many deco groups are locked to the player in a level (a share limit).
- [ ] **Calm, not flashy**: pulses on bars or rarer, toward a tint of the deco's own colour, never
  white, never on gameplay edges; one dim sky flash at most. (TASTE.md; hellgate, eclipse v2)
  Effects and block lights swell over 2 beats or more, not a flash each beat (Evgeni 2026-11-28 on beatFlash, pulseFlash,
  pulse, "on the beat": "too flashy ... prolong the animation"); background things (clouds) stay in the background, locked to
  the camera with parallax, never to the player. Not caught by a tool yet for the Effects tab styles (softrules' flash rate
  only reads levels).
- [ ] **Deco never looks like gameplay**: no thick rings (236 at scale 0.5+) that read as orbs, no
  ball or square shapes (51, 148) next to the path. (TASTE.md; GDLM 51)
- [ ] **Deco above ~225 units (7.5 rows) is not seen in a cube part**: put what should be seen lower.
  (TASTE.md; GDLM 51's eyes at y 235)
- [ ] **Readable, measured**: hazard contrast against what is behind it >= 3 in every frame (median
  >= 4.5), at most 4% of a frame as bright as the hazards, no flashing (< 0.5 per second, no frame-to-
  frame brightness jump over 0.12). `node tools/readability.js <level> --gate` (renders, ~8 min).
  GDLM 44 v13: contrast 1.05-1.48 ("waaaay too flashy ... hard to tell what kills you"); round 2: 4.7-6.
- [ ] **Readable**: hazards stand out (white, grey or their own colour against the scene); no deco
  that looks like an orb, pad or hazard: fires only far back, small and dim. Hazards keep their contrast
  on the drop's brightest frame (one sky flash, not two). Behind a portal a dark disc, never a lit one.
  `node tools/shoot.js` the drop. (design.md; players_say.md: saws taken for orbs; POLISH.md hellgate)
- [ ] **Three values, never mooshy**: per section the sky, the path (ground + block fills) and the scenery behind
  it sit at clearly different brightness: sky vs path and sky vs blocks >= 3 (luminance contrast ratio), sky vs
  spikes >= 4. Far scenery sits BETWEEN sky and path, never as dark as the path (a silhouette as dark as the floor
  reads as floor). A dark night sky cannot separate from a dark floor: lift the sky to a mid blue (GDLM 64: night
  sky/floor 1.2 -> 3.2 with sky 82,86,184 over floor 8,8,24). (The user, 2026-11-24: "your color choices sometimes
  are bad according to background/path/spikes ... its all mooshy".) gd-art's contrast check codes it.

- [ ] **A generator change does not silently change other levels**: before pushing a change to
  patterns.js / structures.js / compose.js / decorate.js / make.js, `node tests/generator_impact.js` lists
  every level whose gameplay would change when rebuilt; tell each owner, or keep the old shape with a
  pattern option in that spec (e.g. orb-pit `"asym": true`). (GDLM 50 eclipse, changed by a wave fix
  made for hellgate)

- [ ] **Every build puts its stages** (song, layout, path, deco, final) for the viewer: compose and make.js do it by
  themselves (tools/stages.js, visuals); a hand-made build that skips them shows only its end. (the user, 2026-11-24)

## Name, description, signature (the user, 2026-11-23)

- [ ] **The name is final from the first upload**: the GD server refuses a renamed shared level, so the
  name is `GDLM NN <words that fit the level>` from the start, never a working label. (PUBLISH.md, STYLE.md 2b)
- [ ] **The description is for players**: one or two short sentences with some flavour, ending with
  " -- Made by Claude (and some humans)", ~150 characters at most. Notes (beats, dB, song ids,
  versions) go in the spec's `"notes"`. make.js stops over 180 and warns over 150 or on note-like text.
- [ ] **The level ends right after the last input**: the sign ~3 blocks after the last gameplay object, the
  level over ~5 blocks after the sign (make.js clips scenery and triggers past it: GD ends a level at its
  furthest object). ~1.5 s from the last input to the end; official median 0.8 s, rated community 0.9 s.
  score.js gate "ending" (WARN over 2.5 s). (the user on 45 v7: "ending still bit too long")
  A section (the lab's variants, unsigned): cut ~3 blocks after its last hazard / orb / pad / portal or input
  (tools/lab.js trimEnd), and its corridor fills the section it was given -- a wave corridor stopped at 2/3 of its
  section, ~5 s of empty run (the user, 2026-11-25: "leaves way too much space ... should end almost instantly")
- [ ] **The signature ends every GDLM level** (robot + human): make.js adds it by default; opt out
  only with `"signature": false`.
- [ ] **Every level ends with the latest end screen: the auto outro + the signature** (Evgeni, 2026-11-26: "from now-on
  everywhere, we add the latest end screen claude sign on every level we make"). make.js: `"outro": <seed>` (autobricks.js)
  then the signature; any other builder (autobeat.js, planbuild, hellgate_build, lab levels meant to be played) adds the same
  pair. BUILDING.md section 5.
- [ ] **Auto levels: no secret way** -- a press anywhere dies or is back on the auto path within 5 s (autobeat.js strays();
  saws where a press leaves it). Rapid runs (4+ notes <= 0.14 s apart) get triggers 0.07 s apart. AUTO.md round 8.
- [ ] **Before telling the user to install, check the copy on the PC is the new version** (size or hash of the file he installs from): a failed copy step left v11 there, and he died on the same tick three times on a level we had already fixed (auto beat, 2026-11-26). A real-game run byte-identical to an earlier one means the same level is still in GD.
- [ ] **After a physics change, republish the phone page before a level built on it goes there** (PHONE.md): the page replays with its own copy of lib/physics.js (auto beat v8 died on the phone at 11 s, 2026-11-26).
- [ ] **An auto level is built and checked on main's newest physics before it is installed**: GDLM auto beat v4 cleared on
  the morning's physics and fell in the game at 20 s; on the evening's physics it dies there too. `git pull`, rebuild, check.
- [ ] **Auto layouts read as designed** (Evgeni on v5: "jumpy across screens", "very random", "janky within the block"): no
  teleports, height inside a camera band except at section changes, phrases echo their call, slopes as moves, the player never
  sinks into a ledge, spider moves short, every pad on a block. autobeat.js `shape` (AUTO.md round 9).
- [ ] **Nothing the player should read above the view** (the user on GDLM 72, 2026-11-25: "the sign is offscreen"): for a
  cube on the ground the game shows y -93 .. ~227 (lib/camera.js), so text and set pieces stay under ~210. The signature's
  stage floated 90 units up and put its title at y 232; now 50 (title ~192). 21 of 30 GDLM levels carry the old one until
  rebuilt (`make.js <spec> --look`).

## Ratable (rating.md)

- [ ] **60 s or more** (30 s is the minimum; RobTop's tip). GDLM 41-44 were 12-31 s.
- [ ] **Runs well**: no lag from wasted objects (RobTop: lag can block a rating or lower its tier).
- [ ] **Gameplay first**: the top complaint about Legendaries is beautiful with weak gameplay (players_say.md).
- [ ] **User coins**, if any: a real optional challenge on a harder route, never free.

## Then

- [ ] Put the level in the viewer: `node tools/wip.js put <level> --session <name> --note "..."`.
- [ ] Read the user's marks (`node tools/marks.js`), and after their playtest copy their words into
  `knowledge/critiques.md`. A new lesson goes into the right doc and onto this list.
- [ ] **Not mostly cube, and some of it upside down** (Evgeni 2026-11-26 on Hellgate v6: "why is variety so biased to cube?
  and almost no reverse if at all"): cube's share by tier as the mains measure it along their routes (2026-11-26: 69-87% in
  the easy mains, ~24-50% in the harder ones; average 57% cube, 20% ship, 9% ball, 6% ufo, 4% wave, 1-2% robot / spider /
  swing), and ~15-25% of the time upside down (mains: 17%). No mirror portals for now (Evgeni).
  The cause was the library (52 cube pieces vs 2-12 per other mode at 1x), so the fix is more verified pieces per mode
  plus a mode-share target in the picker; to come as a score.js check.
- **Spikes close to the lane on both sides, deco with a rhythm** (Evgeni 2026-11-26, the icy part, DECOART.md round 6): rated levels keep ~45% of hazards guarding the lane (above and below), 2-3 per obstacle, and deco with quiet stretches and big moments (cv ~0.9); `node tools/hazards.js level <lvl>`, `node tools/decocomp.js <lvl>`.

- [ ] **Balanced pieces** (Evgeni on GDLM 44 v7: "some have like 2 cps without frame windows, and some seem mega hard ... pick
  balanced structures, with similar cps and frame windows"): every piece's tightest window and clicks a second inside the
  tier's band (Normal / Hard: window 120 ms+, 1.2-3 clicks/s; rated bricks: knowledge/brick_tiers.json), and close to each
  other within a section. brickpick.js pickSection `window`, `cpsBand`, `winSpread`.
- [ ] **Rests on purpose** (the same note: "some places just nothing for few seconds"): 1.5-2 s with nothing to press at
  quiet moments of the song (before a drop, inside a long section) -- the mains have ~11 breathers a minute (LEGO.md
  "Combining"). Not dead air by accident: a planned rest is listed in the builder's plan (hellgate_build.js `rest`).
- [ ] **A real upside-down stretch** ("almost no reverse"): ~15-25% of the time upside down; the ~ud variants flip back within
  1-2 s, so a section is built upside down as a whole (patterns.js `ud:<id>`, a ceiling, one portal in and one out).
- [ ] **Portals taken on the move** ("no proper transitions"): a jump into the portal out of the cube, a drop out of a flight
  (official 93% on the move, ours 46% walking in; LEGO.md "Combining").
- **Bricks: ours generated, judged by RobTop's** (Evgeni 2026-11-26: "all those [ours] are trash", "robtop structures are decent"): new pieces come from `tools/brickgen.js` (presses first, walls around the flown path, no secret way, the solver's fewest presses = the plan's), scored against the official family numbers; a hand-made library piece gives way when a generated one of its slot scores higher (BRICKGEN.md). A brick set must VARY (Evgeni on the first batch, "all to the garbage": "no height variance, no orbs, no pads, no gameplay in the middle, no small movements [...] 1 structure"): height range and net change, mechanics between presses, no two bricks the same idea; and irregular, not just up-down on 2 axes, in every mode (Evgeni 20:48: "if all the game play of all 20 structures is on 2 axes. then its almost the same"): spread over move types, silhouette, hazard layout, mechanics, rhythm, path shape. Checked in code: `tools/brickgen2.js` gates each brick on its movement (inside the official p10-p90 on all but 2 of tools/movestudy.js's 11 axes) and picks the set for distance; a set's variety (nearest, axes used) is compared with the official set's. Built clicks first (Evgeni 2026-11-27): the clicks and their wanted windows are planned, the path patch is built around them, hazards go where wrong presses land (tools/clickfirst.js).
- The Claude sign is on the last screen: nothing past its right edge (`signature.js` clipEnd; GD shows only ~229 units before the furthest object at the end).
- **Start up on blocks, not on the default ground** (Evgeni 2026-11-26: "by default not make levels starting on the default ground, but immediately on some height on top of blocks of the level design, and the structure starts from there"): a ramp of 3 slopes from column 1 (`tools/startramp.js`), the first section's floor 3 rows up; hellgate_build.js and planbuild.js do it by default (plan `"start": 0` = the old way). Check: judge.js "ground start" (report.js transitions -2).
- **Hazards read as designed pieces, not holes** (Evgeni 2026-11-27, hellgate: "ugly black circles, bad hazards", "a bit prettier spike, with more effects"): every saw and spike in a theme carries 3+ parts (glow, teeth / fan, inner layer, core): spikedesign `sawforge`, `ember`. Check: `node tools/spikedesign.js check <level>`.
- **No bland long bars** (Evgeni 2026-11-27: "bland rectangle, not much happening in the middle"): a thin structure 5+ blocks long gets plates, rivets and a lit vein (structdesign `bars`, on by default in dress()).
- **Big floating structures are held by brick pillars with fillets** (Evgeni 2026-11-27: "holders made of bricks on the sides (maybe some in the middle), a connector of 1 or 2 blocks to the top, with a slope smoothing"; "such blocks need holders from the top ... or from the bottom"): connect.js style `brick` (2 wide under an island 8+ wide, a middle one from 10 wide); hellgate's default.
- **3D faces drawn under the backdrop, never over it** (Evgeni 2026-11-28, Hellgate card: "some objects don't have the 3D", "missing 3D on the ground, looks like a hole"): the faces were there; our renderer drew back deco in file order, not by z-layer. Caught now by `node tests/zorder_deco.js`; any picture we show him comes from a renderer that passes it.
- **Holders tie into the structure** (Evgeni 2026-11-28, Hellgate card col 8: "the connection of the ropes to structures is not complete"): every rope / chain / rod end goes 3+ units into the block it holds (hidden under it), never stops on the edge. Caught by `connect.js looseEnds` (tests/connect.js; structdeco warns on a build).
- **The backdrop stays quiet behind the play** (Evgeni 2026-11-28, Hellgate card col 79: "background hides the gameplay"): a horizon glow rose 150 units right behind the structures and the violet jump marks sat on a violet sky. Hazards and jump marks are judged against the backdrop piece really behind them, not only the sky: `tools/roles.js` pairs hazardBack / markBack (score.js gate "roles"); the horizon glow is low (2.5 rows) and dimmer; auto mark colours keep 60+ degrees off the sky's hue (indstyles colourFor).
- **A flying exit changes mode in the middle, at the next section's way in** (Evgeni 2026-11-28, hellgate card col 461: "we could transition from anywhere, not only on the ground ... more around the middle if possible"): lib/scenejoin.js puts the gated portal at the next section's mouth (entryRow), or up to 4 rows over its floor when its entry is open; ground exits keep the floor portal. Caught by `node tools/joincheck.js` (DIP: down to the portal and up again 3+ rows each way; BAND: the way in outside the portal's band; `--solve` solves each pair).
- **Small tops hang soft; holders share the 3D** (Evgeni 2026-11-27, hellgate marks: "1 block tops, we would usually hold with rope or chain", "the holders are not 3d but the platform is, a bit annoying"): an island 2 wide or less gets a chain even in a brick-holder theme; a section whose structures have depth gives its pillars the same side face (tools/structdeco.js SMALL_TOP, connect.js draw `depth`).
- **Fire on the ground, sometimes** (Evgeni 2026-11-27): spike design `fire` (GD's looped fire 923 behind the spike, hitbox unchanged); a theme's `fire: N` burns every Nth standing spike (hellgate: 3). tools/spikedesign.js, structdeco.js.
- Spike parts capped to the block: no glow or burst wider than the spike's cell (tools/spikedesign.js check). Holder fillets carry the structure's design, sit only on full squares, never overlap another pillar or fillet; narrow islands get one middle pillar (tools/connect.js brickParts). Slopes shaded like their squares (structdesign shade).
- An effect's colours come from the level's palette (its light roles), never a fixed rainbow; lit shapes follow the block's real shape (slopes as triangles). (Evgeni 2026-11-27)
- Every item he sends from a page gets Claude's visible answer on that item (claudestatus: applied / read / question / passed + one line), never only a chat reply. (Evgeni 2026-11-27)
- Ball / spider / flying sections fit their mode's band above the portal (lib/physics.js BAND: ball 8 rows, spider 9, ship/ufo/wave/swing 10); the board draws it. Taller needs GD 2.2's portal 'free mode', not in the sim yet. (2026-11-27, his spider and ball-portal drawings)
- **Feel per section** (Evgeni 2026-11-27: "if there is a drop, it might be a bit faster ... or more beatful. not to have fully symmetrical visuals/gameplay ... not too far from the desired difficulty"): every section has a feel from tools/feel.js (speed, cps, hit weight, shape, look); its cost stays 0.75-1.2 of the target, windows never tighter than the tier's; two neighbours never share speed + shape + density within 10% (the mains: median 21% step). FEEL.md.
- **Variety between sections, the vibe kept** (Evgeni 2026-11-27: "i want veriaty between sections, in colors/pacing/effects. keeping the same vibe as the orchestrator asked"): next section differs in at least one of colour (sky / backdrop / look), pace (feel) and effect; looks stay 2-3 a level, effects calm (no pulses, no flashes). tools/typebuild.js does it; BUILDING.md section 0.
- **Height spread** (Evgeni 2026-11-27): gameplay uses the whole height in every mode (ground, ceiling, upside down, flying paths that touch the floor and the roof), not one narrow band. `node tools/heightspread.js <level>` (whole level, per mode; soft target cover >= 60%, even >= 0.6); per section in `tools/layoutcheck.js` ("height: N% of rows", NARROW). Scored: the judge report's Layout "height" sub-score (tools/report.js). And generated for, not only judged (Evgeni: "we will try to generate such as to distrubute it well ... not only judging"): every generator aims for the whole band and the extremes; flappy varies its pillar widths, not one pole repeated. Not forced (Evgeni 2026-11-27 23:35, on the ship corridor: "trying to spread in a too forced way. making the gameplay really long to create those patterns ... we should start from the middle ... it doesnt have to be good every generation"): generators start mid-band and reach the edges by chance; coverage is a soft score across many generations, never a target each piece must hit with long climbs.
- **Flying not stuck at the top** (Evgeni 2026-11-30 on Hellgate: "a lot of flying on the top, i dont want them to get stuck in some bad generation"): a flying stretch of 2 s+ spends at most half its time in the top quarter of its band, and the level's flying at most 40%. `node tools/tophug.js <level>` (HUG per stretch, TOP HEAVY for the level), rules.js "top hug"; typebuild scores every flying seed by it (`hugOfMap`) and keeps the best of its 6-9 seeds, so one roof-riding generation loses to the others. Short Hellgate v3: its ship drop 60% in the top quarter (flagged).
- **Every section plays the extremes** (Evgeni 2026-11-27): somewhere in each section the path is on the ground / bottom row and somewhere at the top of its room, even in fully closed ball / spider corridors. layoutcheck prints "never at the bottom / top".
- **"Max N" means a soft distribution, not a cap** (Evgeni 2026-11-27, on "max 3 jumps in a row in stairpath": "when i say max, i mean distribute so that anything more much lower chances. duno dont want to set hard limits on things"): a generator draws run lengths, chain sizes and repeats so values past N become much rarer (falling odds), never forbidden; a check warns on them, it doesn't fail.
- **Steps are a proper jump apart** (Evgeni 2026-11-27, GDLM 76's staircases: "their distance is too akward ... should be a proper jump otherwise its impossible to adjust or predict"): a cube step one row up is one jump long (3.85 cols at 1x, times the speed) or a landing of two jumps; widths in between put the press at an odd spot. Variety from rhythm (chain lengths, landings, pits), not odd distances. sectiongen staircase follows it (`JW`); the same family: platform gaps in opencube / stair path.
- **Generators are presses first, never shape first** (Evgeni 2026-11-27: "shape first is not great"): every generator (bricks, section types, autos) picks its clicks and their windows first, builds the path by the sim, the motif around it, hazards where wrong presses land; the planned presses clear it by construction, and the solver only hunts secret ways (skip, stray tap, fewer presses). A shape-first generator that needs a full solve to know if it is beatable is a TODO to convert.
- **A gravity / mode portal that starts a brick covers the whole height the player can arrive at** (2026-11-28, tools/brickjoin.js: every `~ud` variant's single row-1 gravity portal was flown over by a cube coming off a pillar): stacked portals or a gate of blocks; tests/brickjoin.js checks the variants, brickjoin.js sweeps joins.
- **No flying around a structure** (Evgeni 2026-11-28: "be careful for secret ways and skipping the structures (in wave for example)"): the route never goes over the roof or under the floor of a corridor (`tools/outside.js`, run by typebuild --run beside `tools/skips.js`; a section seed whose solve does it is scored down). And after a mode portal, 5 hazard-free columns (typebuild APRON): a section is checked entering at its own start, the portal may let the player out at another height.
- **A section is checked at its own speed** (GDLM 78, 2026-11-28): `tools/layoutcheck.js` takes `z.speedName` (typebuild sets it); a 2x swing checked at 1x solved there and the level's solve then flew over its saws. Only the roof of a corridor counts for over, only its floor for under: flying under a pipe that hangs over the ground (flappy) is the way.
- **No dead time, no 3-second sections** (Evgeni on GDLM 78, 2026-11-28: "some sections are way too short with almost no gameplay", "way too much dead time"): a section is 4.5 s or more (typebuild splits only past 9 s) and reaches its tier's presses a second (typebuild `CPS_FLOOR`, normal 1.2 / hard 1.5); the judge's pacing part and tools/density.js measure it.
- **Gravity set after a mode that can flip** (GDLM 78): after ball, spider, wave or upside-down cube, the next portal wall has a normal-gravity portal, so the next section starts the way it was generated. And no portal where the view doesn't change: same mode, same speed, normal gravity = no portal.
- **Jump marks on their platform, roof marks pointing up** (GDLM 78: "they point to wierd places. indicators on the roof should be reversed"): a mark at a ledge stays over the ledge, never half a block out over the pit (decorate.js jumpIndicators); an upside-down mark is the floor mark mirrored (tools/indstyles.js), not turned 180 (a two-stroke 'v' turned is still a 'v').
- **Sections cut at the drop** (Evgeni, Hellgate: "on the drops we didnt have a transition, it was the middle of a section"): tools/sections.js cuts finds drops as loudness jumps (two bars after vs two before, +0.2 to 0.4+) and keeps the strongest cuts first, so a weak entry a few seconds earlier never pushes the drop into a section's middle. `node tests/sections_drops.js`.
- **A strong beat at a transition makes something happen** (Evgeni 2026-11-28: "if its in a transition, something should happen"; "today those feel too simple or not special at all"): the orchestrator plans a moment there (tools/moments.js: a gate shutting, the skyline rising, slabs landing, the camera breathing), the judge flags a "flat transition". Not pulses, not flashes.
- **The song's biggest event changes the whole style ON the hit** (Evgeni 2026-11-29, Hellgate "~189 MEGA bang": "cannot be just the normal gameplay ... has to be some kind of change in the game and an effect on that boom"): the look change, the speed / pattern change and a moment land on the hit itself (a hush before it if the song goes silent), never 0.6 s later at the section grid; run `moments.js check` on auto parts and stitched levels too (it gave the auto part FLAT on both beats there).

- **A cube piece the held button clears is a bug** (Evgeni 2026-11-28, gencheck): every planned tap is needed; make() forces it with a spike / low block or drops the tap. Check: `node tools/gencheck.js <type> --seeds 8` (lazy, unforced = 0).
- **Ball / spider: not clicking must never carry you to the next click** (Evgeni 2026-11-28): every flip and flip-back pair needed; make() blocks the skip. Check: `node tools/gencheck.js ball my-mwz7nxue --seeds 8` (unforced).
- **Ball / spider: a floating ledge shows which face is played** (Evgeni 2026-11-29, full Hellgate's ball: "not sure if intended to play on the top or there supposed to be structures above it"): spikes hang under a ledge rolled on top, stand on a ledge rolled under. sectiongen rollers() puts them; gencheck `ambig` flags a played ledge without one (ball before the fix: 17% easy / 21% hard of pieces, after: 0).
- **No free ride to the next click in ball / spider** (Evgeni 2026-11-28, on the auto labs' ball orbs: "if you can just not click and it passes you to the next clicks then thats a skip needs to be blocked"): every planned press in a ball or spider stretch (a flip, an orb) must be needed -- leaving it out dies, or ends off the path before the next planned press. A press the run survives without, still on the path, is a skip: block it (a hazard where the unpressed run goes) or take the press out of the plan. Checked: `node tools/skippress.js <level>` (each press left out, and a flip pair left out; SKIP / SKIP2 = the level still clears) and score.js gate "skippress" (WARN). First sweep: clickfirst ball 1 + 4 pairs, clickfirst corridor 4 pairs, room mover 4 + 2, zoom out 1, theme hellgate 3, brickgen2 ball 0. The generators' own per-brick check (brickgen2 verify `skip`) misses skips that only appear once bricks are joined in a lab.
- **The portal on the big beat, a hair early; no long click gap at a change; no lazy slide** (Evgeni on GDLM 78 v9): `node tools/slides.js <level>` (hold / let go skips 3+ presses = a secret way), report.js "dead transition" / "late portal" / "lazy slide". A ship corridor's rides must each reach their side, so the other side can carry the spike a missed switch runs into (sectiongen groundsPlan; `node tools/genslides.js <type> --tier harder --cols 76 --solve`).
  Slides left in the whole level after the seed-level blocking: `node tools/slidefix.js <spec>` puts a blocking spike in the spec per slide (typebuild --run does it after make, then makes again; short Hellgate v4: 3 slides, 3 spikes, 0 left).
- Every spike stands on something (Evgeni 2026-11-30, ThroughHell at 74%: "a reversed spike" hanging in mid air, put there by typebuild's blockSlide): `node tools/spikebase.js [level]` (rules.js "spike base"); blockSlide and slidefix only place mounted spikes now, and typebuild --run gives any left a holder block (`spikebase.js --fix <spec>`). First sweep of levels/: 25 of 60 levels had such spikes (1-19 each), nearly all hanging ones from the old blockSlide.
- Blending deco shows in GD (GDLM 84 render lab, 2026-11-30: GD draws a layer's blending objects under ALL its plain ones, whatever their z order -- ThroughHell's cracks and lava cores vanished in the game, the viewer showed them): `node tools/blendlayer.js <level>` (rules.js "blend layer"); make.js lifts them a layer on every write. First sweep: 52 of 101 levels had such objects. Not caught by a tool yet: the saw mounds (channel 994) read dark in GD and bright in the viewer.
  Not caught in generation yet: a V notch (two slopes) in the join floor right before a ground-mode portal (lib/scenejoin.js ramp vs the next section's floor); fairness.js "floor" flags it after the build (short Hellgate v4, block 123, filled by hand in the spec).

- Living scenery (dragons, zombies) stays a dark silhouette behind the play, 35+ units off the route, never in the play blocks' colours, and only where it is in view (tools/livescene.js check: FAKE HAZARD, IN THE WAY, HIDDEN, CROWDING).
- Duals reuse our section types (Evgeni 2026-11-28): the same piece on both halves, then hazards off one side so the two differ; a dual-only gameplay is not it. Checked by `node tests/dualgen.js`; not caught by a tool yet on a built level (a dual that is a plain mirror).
- No hold through: in a cube piece a hold begun ANYWHERE (not only at the start or a tap), a jump on every landing, must not get past 3 planned taps; dual pieces are swept from every half column (sectiongen dualUnhold, tests/dualgen.js). Not caught by a tool yet for the single cube types. (the solver on a dual piece, 2026-11-28)
- Every animation is tied to the level, not the player (Evgeni 2026-11-28: "animations should somewhat be together with the gameplay objects"): walkers stand on real block tops, flyers fly fixed lines with the level, nothing copies the player's jumps or floats on air (tools/livescene.js check: FLOATING, LOCKED; not caught by a tool yet outside livescene: other animation builders).
- A main's route with a window under 17 ms or a double tap under 80 ms is a route bug, not difficulty: lib/difficulty.js routeBugsOf (not scored, listed on the board; re-plan it). (Evgeni 2026-11-28)

- [ ] **Auto that does not twitch** (Evgeni 2026-11-28 on Hellgate's auto: "a bit junky in the auto as it jumps"): small up-down hops and gravity flips a second low (`node tools/autojank.js <level>`; Hellgate calm: 0.26 hops/s, 0.23 flips/s). Autobeat `calm`. Not a gate yet: threshold waits on his compare.
- [ ] **Room after a portal, and no portal stacks** (2026-11-28, Hellgate v13: a wave came out of a wave-portal wall falling onto a block top 6 units under it and died in the game; v13's end had "morse code" walls of mixed portals): `node tools/portalroom.js <level>` -- NO ROOM = the player touches a block within 6 ticks of a mode / gravity change while it was in the air before (flying modes: likely death in GD), STACK = 3+ portal kinds within 90 units. Not a gate yet.
- A generated piece clears in the page too (no replay there): `node tools/gencheck.js --page --song <key>`; a press is never at its window's edge. Fly states move the ship over a row (no feathered straight lines); a piece's play is not sunk in its lowest third (gencheck `sunk`).
- [ ] **Creatures on the level, not on the player's strings** (Evgeni 2026-11-28: demons "jumping on air", dragons "jumping too ... should be like part of the level"; "animations should somewhat be together with the gameplay objects"): walkers stand on real block tops and jump / fall like a cube between them (never float, never upside down, never fly with the ship); flyers glide a smoothed terrain line, no hop per jump; no lock to the player's y on a creature. Tool: `tools/grounded.js` (runner, glide, moves); check: `node tools/grounded.js check <level>` and report.js note "floating creature". A big song moment (a drop) gets its own event, not just more of the same.
- [ ] **"In view" means the GAME's camera in the player's real mode** (Evgeni 2026-11-28, Hellgate auto in GD: "when the cube moves off screen it gets super junky"): in ship / ufo / ball / wave the camera holds the flying band, so anything planned against a cube-follow camera is off the real screen there (Hellgate's auto: up to 153 units off over two thirds of it). `grounded.view` uses `lib/camera.js` with the state's mode and band (path states must carry floorY / ceilY; autobeat's snap does); `node tests/grounded.js` checks a ship band. Not caught by a tool yet: our camera model against GD's own on a flying stretch with creatures.
- [ ] **Creatures inside a safe frame of the GAME's screen, not the camera's edge** (Evgeni's GD run of the Hellgate auto, 2026-11-28, frames every 0.25 s: demons on high structures cut by the top edge, the back demon half past the left edge, dragons along the top): plan against the view less ~55 at the top and 15 at the bottom, no walker more than ~175 behind the player (the left edge is ~195); where nothing fits they fade out (0.35 s) and come back. A creature cut by the edge in GD is not caught by a tool yet (our camera model vs the game's; the PC run's frames are the check).
- [ ] **A level's end marker never shows**: autobeat's end block sat on the ground with no channel and GD drew it as a white square by the cube; `node tools/channels.js` had flagged it ("white in game: 1") and nobody acted. Now in the sky on the sky's channel. Treat a channels FAIL as a bug, not noise.
- [ ] **Animations ride with the gameplay objects** (Evgeni 2026-11-28: "animations should somewhat be together with the gameplay objects", no awkward movement): runners keep their feet on the ground or block they run on (no lift or sink on a hit), and flyers fly a steady line with the level (no idle bobbing in air). Caught in part: `node tools/grounded.js check` flags creatures locked to the player's y (report.js "floating creature"); the chase kit's running bob now moves the body only (feet stay down), dragon drift is off by default. Not caught by a tool yet: a creature's own move triggers lifting its feet off the block under it.
- No free cliff jump: a jump off a platform's edge has a spike on the lip (gencheck `cliff`); no tap can be left out and still reach the next one, page pieces too (gencheck `unforced --page`).
- 3D faces and hazards placed cleanly (Evgeni 2026-11-28: "see issues in structures 3d", "a lot of structures have 3d or merging issues", "the blocks sometimes lose their texture"): no 3D side face running into another structure or a corner step (MERGE3D), no hazard wedged into an opposite-facing hazard (WEDGED) or with its tip in a block (INTO), no play block left without its design (BARE), no deco piece over 10 blocks wide (LONG: GD likely drops it once its centre is far off screen -- that was the lost texture). Check: `node tools/decogeom.js <level>` (report.js Deco line); the deco pass avoids MERGE3D and LONG by construction (structdesign.js `foreignFace`, scenekit `splitLong`). WEDGED / INTO come from the layout: the generators' to fix.
- **Cube press rate rises with the tier** (the tower thread, 2026-11-29: cube types sat at ~1 press/s at every tier): the gap counts from the landing (sectiongen `cubeAfter`), ~0.9 easy to ~1.6 extreme; gencheck `slowcube` flags a piece under `CUBE_CPS`. Not caught well yet: faster cube pieces are easier to hold through (heldride up in entrance / opencube). knowledge/section_types.md "Cube press rate by tier".
- No spike tip touches a block or another tip (gencheck `into`, tools/decogeom.js on a level). A hold begun anywhere riding 3+ cube taps is shown (gencheck `heldride`), not yet a rule.
- **No section far busier than the rest; the wave gets room** (Evgeni on GDLM 78 v10: "the wave is a bit too hard and too cps heavy compared to the rest ... the gravity portals even boost it further ... need much more space"): judge.js "busy section" (over 1.5x the typical section's clicks a second, a wave click weighs 1.3); typebuild eases the wave (a tier under, a 7-row tunnel, no gravity pair) and scores seeds down over 1.4x their tier's floor.
- **Not caught by a tool yet:** transitions where you can die (he died at some joins of GDLM 78 v10 in GD); needs his probe logs from the PC checked against the joins.
- A route never takes a tight jump where an easier way exists (Evgeni 2026-11-28, Can't Let Go 1:01: the route jumps through the gap on a 50 ms timing, dropping first and then jumping is easier; Electrodynamix 0:30 UFO: not clicking and clicking later merges into the same path. His read: the solver is biased to clicking and keeps going once it works; Theory of Everything 2 0:03: the route skips an orb for a jump on a 33 ms timing instead of the easier intended orb click -- an orb the route passes through without using is a sign, not a rule: in harder levels orbs are skipped on purpose, so the intended path is the one with the fewest / loosest timings, Evgeni). Not caught by a tool yet on the saved routes: lib/difficulty.js easierRoute swaps tight inputs for the score only, the route planner does not; the solver should search such alternatives ("a bit or a lot of solver"). Hand-kept list on the showcase: knowledge/mains/quirks.json.
- **Gameplay in GD's view; one portal per change** (Evgeni on GDLM 78 v10's wave entry, 19%: "the corridor is not in vision of the game ... i hit a structure off screen"): `node tools/inview.js <level>` (judge "off-screen gameplay"); typebuild walls: one portal in a 3-row gate (tools/portalwalls.js agrees).
- A cube staircase a hold takes is "fake cps": scored lower (DIFF_V2.HOLD) and flagged by tools/holds.js (score.js gate "holds", WARN); fine on Easy / Normal, on Hard+ block one with a forced release. Not caught by a tool yet: the section generators don't avoid it (gencheck). (Evgeni 2026-11-28)
- **A portal is added on top of the clicks, never instead of one** (Evgeni 2026-11-28, ball portals: "we shouldnt replace a click with a portal ... portals are fine but instead of clicks"; his pick "Keep all clicks, portal on top"): a portal piece keeps at least the plain piece's clicks at the same seed and length; `tools/gencheck.js` flags **portalclicks** and **portalgap**. Since 2026-11-29 a portal also has to sit between two clicks at most 1.25x the plain twin's median gap apart (portalgap vs z.plainGap). Ball portals now **click into a portal** (his pick, 2026-11-29): the click lifts the ball, a gravity portal in its flight turns it back onto the same side past a pit, so the portal is a move on top of the click (sectiongen `rollers({hops})`).
- **Ball and spider use the whole band now and then** (Evgeni 2026-11-28: "the spider patterns still dont do big jumps, max half screen"): some flips cross the band floor to ceiling; `tools/gencheck.js` flags **nobigflip** (5+ flips, none of 6 rows).
- **Held staircases by tier** (Evgeni 2026-11-28: holding through a staircase is "fine for easier levels", from hard up it is a skip): `holds` allow / block (default by tier), staircase walks each step under a low ceiling when blocked; `tools/gencheck.js` **heldride** flags hard up, `tools/holds.js` lists holdable taps in a level.
- **No thick triples up to hard** (Evgeni 2026-11-28: "these thicc triples are bit too hard ... a small spike instead of the 3rd one"; 2026-11-29 on GDLM 86, a hard tower: "no full triple spikes for me to play"): make() and towergen make the third smaller and ON THE FLOOR next to the others (2026-11-29 v3: "the 3d spike is in the air ... the bigger the 3rd spike the harder it is, but always on the ground and adjacent"; GD draws 39 / 103 centred, so they sit 8 / 5.5 below the cell centre): small 39 (map i / j) up to hard, medium 103 (m / n) up to harder, full from harder (sectiongen `third()`); `tools/gencheck.js` flags **triple**.
- **A pause shows where play resumes, and the camera is where you come out** (Evgeni 2026-11-29 on GDLM 86 v2: "no indicator where the gameplay will continue so i need to guess, but there is a timer"; "in the last level [the camera] didnt go fully to my vision"): a mark at the way in for the whole pause; a static camera that aims within 150 of the arrival. `tools/arrival.js` (view). Not caught by a tool yet: a touch trigger the game misses where the sim touches it (GD's touch box may be smaller than the sim's; towergen now makes room triggers room-tall).
- **No free clicks at insane** (Evgeni 2026-11-28: "the clicks cannot be too free ... not to allow too easy timing"): from insane up make() tightens taps a moved ~70 ms press still clears (a hazard or a shorter surface), never under ~21 ms a side; `tools/gencheck.js` flags **loose**.
- **A generated piece has gameplay to its end** (Evgeni 2026-11-28, orb gameplay stopping at col 114 of 200: "it should loop then"): a generator stuck mid-piece starts a new set instead of ending; `tools/gencheck.js` `empty`. And a tier past harder must not run a geometric knob past harder's (spider's teleport window at insane: every seed died); gencheck `dies` at `--tier insane --cols 200`.
- Hazards stand out from the blocks (Evgeni 2026-11-28: "our saws are really dim hazards ... much more energetic, and highlighter things"): a hazard (spike, saw) in its own hot hue, never the structure palette's line colour, its glow opaque enough to be the brightest thing near it. Not caught by a tool yet: roles.js checks hazards against the sky and path by value, but a saw dressed in the blocks' own hue passes. Looks to pick from: `node tools/glowlab.js --shots` (DECOART.md "Glow and light on blocks").
- 3D sides are solid and carry the design (Evgeni 2026-11-28, Two Moons 46 s: "the 3d looks hollow again, with the sides not having the pattern"): no corner wedge in the dark body colour (HOLLOW3D: a level dressed before the lit-wedge fix shows a notch at the top of each side face) and every lit side face has the front's inline as a groove (PLAIN3D). Check: `node tools/decogeom.js <level>`; structdesign.js depth() draws the groove. A level dressed with old deco code needs `make.js <spec> --look` again.
- Joints look right up close (Evgeni 2026-11-28): holders reach the block they hold, 3D faces and lit edges run to the corners, no outline on an inner edge, nothing floats with no hold. Checked by tools/joints.js crops + a Haiku review (report.js "Joints", warnings only).
- Dashes (and any held input) are forced and timed (Evgeni 2026-11-28): block the way around a dash orb with blocks (spikes leak: 6 x 12 box), and put a hazard where you land after the intended release, so the release is part of the timing. Caught by: tools/layoutcheck.js route (orbs it leaves out); not caught by a tool yet: an automatic "dash orb left out" count.
- Deco hidden until later (held items, effects): hide it by its colour channel's opacity 0 in the header + colour triggers, not only an alpha-0 trigger at the start -- GD showed the held-items sword at the start (2026-11-28). Not caught by a tool yet: a check that flags hideAtStart groups in view at t=0.
- [ ] **No spike pointing into a platform in open space** (Evgeni on Hellgate v13 at 15 s): a spike whose tip faces a block with at most one empty row between. typebuild `facingSpikes` takes them out where the section still solves; not caught in other builders yet.
- [ ] **One block body per section, on both sides** (Evgeni on v13 at 23 / 30 / 37 s: "a section or subsection or a part should have consistent blocks"; "this looks random"): tools/structdesign.js dress() plates thin structures and pillars like the big ones. Not caught by a tool yet: a picture check of body kinds per section.
- [ ] **The speed portal on the beat** (v13 at 40 s: "the beat happens before the speed portal, feels delayed"): typebuild aligns the speed portal itself, up to 3 passes. Not a gate yet: a portal-vs-beat check in the judge.
- [ ] **No 3 presses inside 0.4 s** (Evgeni on Hellgate's ufo at 176 s: "humans cant do such adjustant clicks"): typebuild scores a section's own human route down by its chains (`spamOf`), and tools/seedsolve.js `despam` drops a press of each chain where the run still clears (solveSeeded and tools/hellgate_full.js run it). Not a gate yet: chains the despam can't drop stay (the judge should flag them).
- A dual's height keeps moving (Evgeni 2026-11-28: "the height still doesnt change ... same after 20 columns"): GEN.dual keeps the candidate whose height line moves most (`dualRange`, `dualFlat`); the mirrored band caps a side at ~3 rows. Not caught by a tool yet on a built level (a long flat dual stretch).
- No step-up of 3 rows for a plain cube jump (Evgeni 2026-11-28, a closecube jump: "this jump seems bit too hard"): cap rises at ~2 rows or give the jump an orb / pad. Caught by `node tools/highsteps.js [type ...]` (real replay of the plan; it skips a rise with a gravity portal under it since 2026-11-28 -- closecube's "column ~21 in every seed" was its G flip onto the roof, not a jump -- and staircase's 3-row ones are chains of 1-row jumps: 0 real ones on 16 pieces; the jump he meant is still to find).
- Hidden at start = hidden BEFORE the start (Evgeni 2026-11-28, held items lab: "in the beginning i see the knife"): a deco group that should not show yet is hidden by a trigger at x < 0 (tools/effects.js prelude, x -15), never just after the start, or GD draws it on the first frames. Caught by `node tests/effects.js` for the effects toolkit; not caught by a tool yet on other builders' start-hides.
- Belt and braces for things that must stay unseen (held items lab v2): the item's colour channels also start at opacity 0 and fade in by colour triggers.
- No click without a reason, in the page too (Evgeni 2026-11-28, robot platforms 66425: "im asking if in the page i get these. because this is a no click skip"): the catalogue's 🎲 runs make()'s force-every-click passes with its real-physics replayer, and says "N no-click skips" with each ringed red. Caught by `tools/gencheck.js` ("unforced") and the page itself.
- A 1-wide pit is no hazard (Evgeni 2026-11-28: "this is a death in the simu? i dont think it is in the game" -- sim and game agree, a cube or robot walks over it): never ask a click for it; sectiongen `onePits` puts the spike on top of the filled gap, or fills it.
- A same-mode portal sets its band around itself (floor = its row - 4): a band-moving portal stands on the band's middle row, never over a clamped one (spider 89475: an invisible floor 2 rows up, the path ran in mid-air). Caught by gencheck "float".
- A climb also loses height (Evgeni 2026-11-28, staircase: "they should do some bigger falls at times"): walk-off drops of 2-4 rows now and then. Not caught by a tool yet: a type that only ever climbs.
- No tap bursts a person can't press (Evgeni 2026-11-28, GDLM 44's UFO at 18.2 s: "this 3 hit spam instantly is by human path? humans cant do such adjustant clicks"): two taps in a tap mode (UFO, cube, robot, ball, spider) under ~150 ms press to press only where nothing calmer flies it. The human route spaces them (lib/natural.js `spaceTaps`); caught by tools/judge.js "tap burst" (a level) and tools/gencheck.js `burst` (a generator's plan, by tier: easy 250 ms ... insane 100 ms); the flappy generator never plans two taps under 150 ms.
- Dual styles (Evgeni 2026-11-28): pick top and bottom modes apart; mirrored, two modes on the same clicks, holes on one side, intertwined. Checked by `node tests/dualgen.js` (styles 1, 2); intertwined paths score harder (lib/difficulty.js DUAL_CROSS_PEN). Not caught by a tool yet: a style 2 roof with too little to read (a bare corridor). Page code: `node tests/sectiongen_page.js` before a catalogue republish (node-only code on a page path). Dual paths drawn are the two-player replay. Hold vs tap duals (ship / wave with cube / ufo: one press is a hold for one and a tap for the other) are hard (Evgeni 2026-11-28: "any assymetircal 'hold' vs no hold is very hard"): "auto" tops keep the same kind below hard (tools/sectiongen.js), lib/difficulty.js DUAL_HOLDTAP_PEN. After a solo portal a flyer's band can jump (a cube portal player 2 took in the dual sets it: PHYSICS.md "Dual"): fill the next mode portal over the whole band.
- Hazards point away from what holds them, and no saw cuts into a block's side (Evgeni 2026-11-28, GDLM 78's flappy ~46 s: "reversed spike on the floor, and a saw merged into a structure"): make() flips a misoriented spike (same box) and turns an air saw beside a block into a spike on its support; typebuild's slide spikes are oriented too. Caught by `gencheck` "hazard" (sectiongen hazardFaults). Sweep: GDLM 78 had both (cols 517, 523); generators before the fix: ball 1/4, swing 1/4, spider 3/4 seeds with an air saw in a block's side.
- No portal a player can get past (Evgeni 2026-11-28, GDLM 78's wave: "wave portal skips. 2 ways, either the path is blocked, or make somehow the bound through the whole corridor, scaling or duplicating"): a gravity / mode / speed portal the route takes must span its corridor (or the way past it is blocked). Caught by tools/portalpass.js (the route's inputs moved / dropped / held near the portal miss it and live) and gencheck `pass`; the generators stack G / N over their column as they build (tools/sectiongen.js gateFill: wave pieces you could pass 50% -> 0%); `portalpass.js --fix` stretches a finished level's gates.
- The gravity is set at every join out of a both-ways stretch (Evgeni 2026-11-28: "that we put the correct gravity after things that can be both ways"): typebuild puts a normal-gravity portal in the wall after ball / spider / swing / wave / upside-down stretches; `tools/judge.js` notes "no gravity reset" where a mode change out of such a stretch has no gravity portal within 4 blocks. Not caught by gencheck: a single piece has no join.
- A fall into the sky is no portal skip: tools/portalpass.js drops tries that die in the sky after passing (the lattice's 4 of 6 "passes" were all upside-down falls up into the void, dead).
- Ball / spider portals stay one portal (Evgeni 2026-11-28: "in these dual gravity modes 'skipping' or trying to skip is common. we should block it, but forcing on the whole corridor is bit ugly"): sectiongen gateFill leaves ball / spider maps alone, portalGuard puts a spike on the floor / roof in the portal's column (kept if the plan clears), and portalpass --fix does the same in a finished level instead of stacking copies. Floor-to-roof gates stay for wave, ship, ufo, swing, cube, where the path is meant to go one way. Caught by gencheck "pass" / tools/portalpass.js.
- Red and black orbs are in the orb generator (Evgeni 2026-11-28: "common - red orbs, black orbs"): O red (yellow x 1.38), F black (a dive from row 5 up, the next orb on the dive). Black orb physics is from the decompile, unchecked in the game.
- The wave corridor is 7 rows easy to 5 harder (Evgeni 2026-11-28 on the 🎲 wave: "wave too tight"; was 6 to 4). gencheck wave, 8 seeds: no tight flags.
- A tall gate is ONE portal stretched (scale y, key 129), never a chain of copies (Evgeni 2026-11-28, on a stack of gravity portals: "will need to worry about visuals of such portal chain"): sectiongen gateFill fills the open run, sampleOf / planreplay turn a run of one gravity letter into one portal over it, portalpass --fix stretches in place. GD's box grows with the scale (lib/objects.js hitbox; for portals unchecked in the game). Two Moons' two wave gates: blocked with one stretched portal each, its route still clears.
- Blocks, hazards and backdrop share one theme family: purple blocks on a red hell sky clash (Evgeni 2026-11-29). Not caught by a tool yet: roles.js checks contrast only.
- Orbs and pads act by mode (Evgeni 2026-11-28: "some gamemodes dont interact ... with orbs (for example wave)"): the wave ignores yellow / pink / red / black orbs and jump pads (gravity orbs, dashes and blue pads still act). Generators ask tools/orbmatrix.js works(mode, thing) before placing one; knowledge/orb_modes.json, PHYSICS.md "Orbs and pads per mode". Not caught by a tool yet: an orb already sitting in a wave stretch of a finished level.
- Section cuts sit on the song's 4-bar phrase starts (RobTop's mains: tools/cutcompare.js, FEEL.md "Where the cuts fall"); a mode portal about a beat before the phrase -- not caught by a tool yet: the portal-before-phrase timing.
- Drops are not all equal: one main drop a level (the peak moment, a step faster), big ones, small ones kept at speed -- songplan `drop.rank`, FEEL.md "Drop sizes". Not caught by a tool yet: a level whose biggest gameplay moment is not its main drop.
- **A drop that rises over two bars is one drop, cut at its first bar** (Evgeni 2026-11-29, Stereo Madness 27.2 vs 25.5 s): tools/sections.js `drops` merges back-to-back drop bars; tests/cutcompare.js checks Stereo's 25 s cut.
- Drum fills get a small in-game event, not a section cut (RobTop's levels don't change on them: 41% near a change vs 47% chance); the phrase grid counts from the song's first bar (FEEL.md "Drum fills"; tools/sections.js fills, tools/moments.js).
- A cut goes where the music itself turns most (contrast across it: sound per band, loudness, hits), not only where the loudest hit is; risers and bass drop-outs count as fills (FEEL.md "Reading the sound"; RobTop / his marks are a loose check, not the truth).
- After a flip mode (ball, spider, wave, swing, upside-down cube), a join's wall gets a portal in EVERY open lane of its column, one of each kind per lane, stretched (key 129), never stacked: the player can leave the section in a lane its own route did not use (Hellgate rebuild, 2026-11-29, ball -> ufo at 13.1 s). tools/typebuild.js portal walls.
- Dual routes: the solver must weigh both players' wall slides; a player 2 slide is not free (Hexagon Force 443: kept a same-lane route). Caught by: lib/physics.js sweep rank (DUALHUG).
- Portals at a join FOLLOW THE PLAYER (Evgeni 2026-11-29: "making the portal follow the player so it can never miss it"): one portal of each kind, grouped, a move-to-player (y) + lock-to-player-Y pair a few columns before the wall (tools/followportal.js, typebuild default; brief `followPortals: false` = off). A 3-row gate is wider than a portal's box: the wave passed under one at 132 s. Wall blocks go into the map so the deco dresses them (the ball rolled on undressed, invisible-looking wall blocks). Caught by tools/portalpass.js (PASS); not caught by a tool yet: undressed blocks (a block with no design next to designed ones).
- No big saw cut into a platform or another saw (Evgeni 2026-11-29 on the full Hellgate: "saws inside platforms look bad, or inside themselves"): an `o` with a block, slope or saw in a cell beside, over or under it becomes a small saw (sectiongen make() `sawSpace`). Caught by: gencheck `sawcut` (the sweep before the fix: 275 such saws in 31 of 64 normal pieces, most in ball, spider, orbs and swing).
- Saw walls whole on both sides, no patch curtains (the same notes: "only on 1 side ... small patching and a spike in difficulty blocking it"): the swing tube keeps both chains inside the band everywhere, a cap only at its mouth. Not caught by a tool yet: a saw corridor with one chain missing for long.
- The wave's legs long enough for its tier (the same notes: "completely flat at some points ... should have bigger holds ... a big spike in needed cps"): legs >= mix(2.5, 1) columns, the quick middle only on hard up; normal now 2.3 inputs/s, holds 0.45 s (was 3.8 / 0.24). Caught by: gencheck `busy`, `node tools/gencps.js` (every type's inputs a second side by side).
- A person's song marks beat our cut detector: brief `marks` (song seconds) are cuts on their beat, music-read cuts kept only 4 s+ from them; brief `rests` ([[t0, t1]]) make a calm cube breath where the song goes silent (Evgeni's Hellgate marks, knowledge/song_notes/hellgate_marks.json: our grid cuts were 1-2.5 s off at 13.5, 40.5, 136, 162 s). Not caught by a tool yet: a cut off the song's real change (measure the detector against hand marks).
- A narrow flying corridor with a safe floor or roof plays as a ride, not as flying (Evgeni 2026-11-29: "when the corridor is narrow, but not full with spikes, we might want to just fly on ground/roofs as that will be easier"): its real difficulty is the ride's, under what its CPS says; to make it need flying, put hazards along the floor and roof of that stretch. Caught by: gencheck `slideable` / `slide` and tools/slides.js on whole rides; not caught by a tool yet: a partial ride (a few columns of floor riding inside a corridor) counted as easier in the difficulty.
- Deco looks are judged against his verdicts (Evgeni 2026-11-29: crisp, glow capped to the block, no rectangular or wide radiation, no red on purple, no visible light steps): `node tools/decotaste.js score <png>` gives 0-10 with the knob to move (knowledge/deco_taste/README.md). Not caught by a tool yet: glows ending square at corners (squareglow counts any straight glow), empty backgrounds.
- Flying duals reset both players on floor / roof before symmetric parts (Evgeni 2026-11-29). Caught by: sectiongen dualReset lane + tests/dualgen.js alignment check; solver keeps aligned states (physics.js alignErr).
- Block lights cover the whole outline, slope slants too (Evgeni 2026-11-29, on every round-1 light: "the slopes are not covered"): decoround `slantLight`. Not caught by a tool yet: a picture check for an unlit slant on a built level; a spike's glow that does not follow the spike's shape (a round disk at its root). Animated deco never goes all out, never pops lights in and out, never too soft (Evgeni 2026-11-29 on round-1 clips): decoanim motion score `empty` / `pop` / strength, tests/decoanim.js.
- Story hand-offs travel with the run, and reveals never flash (Evgeni 2026-11-29 on the story clips: "nicer if the kick is from behind", "flash of black screen which is a bit destroying it"): tools/storyfx.js; caught by tests/storyfx.js (drawing ahead of the player before the beat; dark cover step per frame over 12 %). Not caught by a tool yet: the flying camera's jump at a mode portal right after a transition.
- A themed level's background carries the theme's mood, darker or hotter with the song (Evgeni 2026-11-29 on Hellgate: "dark and fiery"): hellgate uses tools/hellsky.js. Not caught by a tool yet: a background that is "basic" for its theme (the deco taste judge scores lights, not skies).
- **No long hold with a precise release on the ground modes** (Evgeni 2026-11-29, Stereo Madness: "precise timing which is not natural to hold for so long"): a cube / ball / robot / spider hold of 300 ms+ whose release window is under 60 ms is a route quirk. Checked: `tools/mainquirks.js` `longhold` (mains). Not caught by a tool yet on our own levels (score.js).
- **Ships fly the few-click middle line** (Evgeni 2026-11-29: noob = floor then roof, him = "straight fly with not too many clicks somewhere in the vague middle", pro = "a lot of CPS"): a human route flies a ship at 2 presses a second or fewer; floor / roof resting fine on very easy. Checked: `tools/mainquirks.js` `busyship` (mains); not caught by a tool yet on our own levels (score.js).

- Demon ladder: a medium / hard demon route with a window under ~17 ms (4 ticks at 240 fps) is a suspect sim / route bug, not difficulty (frame-perfects are extreme-demon only). Checked by `tools/demonladder.js --windows`.
- Colours combine like GD (Evgeni 2026-11-29: "it's like PowerPoint"): one dominant hue family per section, at most one accent in a scheme, no hues 40-80 deg apart, ground darker in the sky's hue, few base families per level: `tools/palettecheck.js` (typebuild picks one level palette and a subset per section; report.js "Colour" line; not a score.js gate: numbers to be measured on rated levels first).
- A build-up between sections (1-2 quiet bars) is its own short calm section, cut at its start and at the hit after it, and that hit gets an in-game moment (songplan `bridge`, FEEL.md). Cuts and effects land on the hit or just after, never before (`tools/beatearly.js` EARLY). Not caught by a tool yet: an effect that a finished level fires before its hit.
- 3D-style gameplay reads like a GD run (Evgeni 2026-11-29, his table sketch; earlier "the path is not defined", "the angle is too steep, cant tell where i am"): a fixed iso view, the path drawn and marked, forward always right and gentle (<= 40 degrees), the cube in view, moving >= 45 u/s at a hazard, no turn near a hazard, a stand-in for every real object. Check: `tools/depth3d.js` check() (the scene stops on a FAIL); DEPTH3D.md.
- Camera-locked scenes start at 0.8 s or later (Evgeni 2026-11-29, depth lab: "the first attempt is offscreen"): GD parks the camera for ~0.65 s on the first attempt only, so a lock-to-camera fired earlier puts the scene ~193 units off. EFFECTS.md "Camera and player triggers". Not caught by a tool yet: a 141 / 142 move under 0.8 s.
- A 3D (depth) mode never shows the real gameplay (Evgeni 2026-11-29, depth lab v2: "i dont want to see anything from the original gameplay in such mode"): the cover is on from the first frame to the last of the mode, through the start (before the 0.8 s camera lock: a world-placed cover wide enough for both first-attempt camera paths) and through every scene change (the next cover in before the last one fades). Not caught by a tool yet: a time inside a depth section where no cover group is at full alpha on screen.
- The 3D avatar turns with its path (Evgeni 2026-11-29: "when the cube moves to the sides in diagonal, it doesnt turn, it stays the same plane"): where the drawn path changes direction the cube yaws to face it (pre-drawn views per heading, swapped at the bend), as the real cube faces its way. Not caught by a tool yet.
- 3D mode hides the 2D level completely and its drawing holds together in GD (Evgeni on depth lab v2, 2026-11-29: "i dont want to see anything from the original gameplay in such mode", "the table is wrapped in some cases", "it doesnt turn"): a cover from the first tick to the end with joined stations (rule 8, `coverGaps`), no drawn piece over 90 units (GD culls by centre), the cube turning to each leg's heading. Check: tools/scenes/depth.js stops on a cover gap; `node tests/depth3d.js`. Not caught by a tool yet: how a transition FEELS in GD (needs the probe's screenshots).
- A new place is shown before the player gets there (Evgeni 2026-11-29: "moving the camera early to that location, and marking where the gameplay will begin", "that small delay gives the adjusting for the new gameplay", "not only for towers"): any scene change, room or tower floor shows the next spot ~1 s ahead with its start marked, and nothing to press in the first second there. Check: depth3d rule 9 + the joined table's early slide-in and start gate (DEPTH3D.md "Transitions"). Teleports (towers and any level): `tools/arrival.js`, see the next line. typebuild's section joins (since 2026-11-29): a 0.25 s settle tail at every new arrival -- mode / speed / gravity change or a floor 3+ rows away --, a camera offset 1916 ~1 s before the portal when the way in is 3+ rows off, a start mark at the way in (group 7590); brief `settle`: false or seconds. Check: `tools/joinarrival.js` -> judge notes "rushed arrival" (a press or a hazard by the player in the first 0.2 s) and "unseen arrival" (the view moves 3+ rows after the change, no camera trigger ahead); test `node tests/joinarrival.js`. Section ends: typebuild `edgeGaps` scores seeds down for no input past 0.5 s at a section's end / start; the judge's "dead transition" (over 1.6 s with no click across a join) checks the result.
- Every arrival somewhere new has a lead-in (Evgeni 2026-11-29: "when there is a new place where we come out and its not clear, we should give some indication. usually its moving the camera early to that location, and marking where the gameplay will begin", "that small delay gives the adjusting", "not only for towers"): a teleport's way in gets the camera moved there BEFORE the player leaves, a mark (door / frame) where they come out, and >= 0.35 s calm (no press, no hazard) after it. Check: `tools/arrival.js` (towergen check gates on it; report.js note "arrival without a lead-in"). Not caught by a tool yet: a new place reached by a camera cut or a long fall with no teleport.
- Not caught by a tool yet: x-triggers at the same x in the same channel aimed at different targets (all fire on the first pass; GDLM 85's per-floor cameras, LABS.md). A level whose cube passes one x several times (teleports, 2900 turns) needs touch triggers or channels.
- Transitions are never "poof, next phase" (Evgeni 2026-11-29, depth lab: "so the transitions are not jumpy"; "if the table would approach its location slowly during the previous part"): the next scene is seen coming during the current one -- far off, drifting slowly into place over the last seconds -- then the old one leaves; never a swap in one frame, never both overlapping. Partly caught: tools/popin.js flags groups that appear at once (PORT / FLASH); not caught by a tool yet: a scene arriving in under ~1 s, or two scenes overlapping.
- A join with no way through (the next section's way in unreachable from where the player leaves): typebuild's join check solves the joined layout right after the align passes, and where it dies gives that section another seed and goes on from the route so far (`--no-joincheck` off); climbOf prevents the flying-way-in-at-another-height kind (Hellgate 2026-11-29). Before, make's seeded solve found it hours in.
- Lab levels he plays have no triple spikes (Evgeni 2026-11-29, GDLM 86 tower rooms lab, 4 deaths on its first triple spike: "please no full triple spikes for me to play"): a lab tests a mechanic or a look, not his timing -- singles and doubles only, nothing tight before the thing being tested. Not caught by a tool yet: three ground spikes in a row in a lab level (levels/lab/, tools/*lab.js).
- The player never sees a feature's machinery (Evgeni 2026-11-29, playing Hellgate with lives: "i see that trick portal in the start. if something is to implement a feature like tower/checkpoints/lives, we dont want to see the implementation"; "the lives are invisible ... on top of the deco on the corner"): teleports, exits, helper portals and flags that only make a feature work are hidden (key 135); what the player should see (a lives HUD) sits on the top layer, locked to the camera in a corner. Check: `tools/machinery.js` (visible 2902 / 2064, checkpoint flags in a classic level). Not caught by a tool yet: helper portals other than teleports (e.g. a mode portal that only sets a respawn's state) left visible, and a HUD under the deco or off view.
- Saws leave a flying player room (Evgeni 2026-11-29, Hellgate ship at 9%: "this hazard almost impossible for my ship" -- 8 units of room under a saw in a 3-row corridor): the free centre height past a saw (blocks, spikes and the saw's reach grown by half the player) at least easy 45 / normal 40 / hard 30 / harder 24 / insane 18 units. `tools/shiproom.js` (judge note "saw too tight" in report.js; typebuild's join check shrinks then removes such saws; `--fix` for a finished level). Rule values not yet measured on the mains: run it on them on the PC.
- The player never sees a feature's machinery (Evgeni 2026-11-29, playing Hellgate with lives: "i see that trick portal in the start. if something is to implement a feature like tower/checkpoints/lives, we dont want to see the implementation"; "the lives are invisible ... on top of the deco on the corner"): teleports, exits, helper portals and flags that only make a feature work are hidden (key 135); what the player should see (a lives HUD) sits on the top layer, locked to the camera in a corner. Check: `tools/machinery.js` (visible 2902 / 2064, checkpoint flags in a classic level), also in towergen check and report.js, and deco squares that are only a camera / move target's aim ("some white square here and there", GDLM 86 v3; channels.js skips hidden ones); a feature's way in / out is drawn as something the player reads (doorways with "UP", not portals) ("visible machinery"); the tower hides its room and holding-lane teleports since GDLM 86 v3. Not caught by a tool yet: helper portals other than teleports (e.g. a mode portal that only sets a respawn's state) left visible, and a HUD under the deco or off view.
- Triples up to hard: two full spikes + a SMALL third spike ON THE FLOOR, touching the others; its size is the difficulty knob (easy 0.4, normal 0.5, hard 0.6 of a spike; sectiongen `smallSpike`). Built as spike 8 scaled by key 32, pushed down and against its neighbour (lib/planreplay.js smallGeom). Checked: gencheck `smallspike` (maps), `tools/floatspikes.js` FLOAT / LOOSE (built levels; report.js "floating spike"). Evgeni 2026-11-29.
- Spikes stand on something: `tools/floatspikes.js` (2026-11-29, after GDLM 86 v3's small spike 9 units in the air) flags a spike whose base is off the 30-unit grid with nothing under it (FLOAT) and a small / scaled last spike more than 30 from its neighbour (LOOSE); air spikes on the grid (fly sections) are left alone. In report.js ("floating spike"). Rated levels put 39 at the cell's bottom + 6 (1572 of 2300 in local/community). Sweep 2026-11-29: GDLM 85 (1), Hellgate easy (3), the icy parts v1-v3 + auto (15 each: hanging 39s 9 off the ceiling) -- their builders (icypart.js, the easy Hellgate build) not fixed yet.
- Key 135 alone does NOT hide an object in GD (GDLM 86 v3 had it on all 12 teleports and Evgeni saw them, 2026-11-29). Hide machinery with an alpha trigger at the start: every helper in one group (towergen MACH_G 9940, added to key 57) and a touch 1007 {51: group, 35: 0, 10: 0}; keep 135 for the viewer. Check: `tools/machinery.js` counts an object hidden only when such a fade covers its group. Not caught by a tool yet: whether a faded 2902 still teleports in GD (GDLM 86 v4 answers it).
- Lives: a respawn is a moment, not a cut (Evgeni 2026-11-29): slow-motion arrival with "-1 LIFE" + 3 2 1, the HUD always on screen, a checkpoint passes with a burst (lib/lives.js v6). The sim's run: `tools/hudcheck.js` (OFFSCREEN / DRIFT / CORNER / UNDER). Not caught by a tool yet: whether the HUD is on screen in GD after a respawn.
- No camera lock (901 141 / 142) before ~0.8 s of the level: GD parks the camera ~0.65 s on the first attempt, so the locked group sits off screen on that attempt (Hellgate lives v6 HUD; depth lab). `node tools/earlylock.js`; tools/effects.js lockCamera clamps it.
- A wave entry never kills a player who lets go (Evgeni 2026-11-29, Hellgate: "cant expect anybody to avoid the ground after wave in a calm transition"): D blocks on every floor top and roof bottom from 5 columns before a wave portal to as far as a let-go wave falls, raised floors too (typebuild waveArm), or room to fall. Check: `tools/waveentry.js` (the route let go at each wave entry; with no route each wave portal from its whole height; report.js "unfair wave entry"). Before: all 4 wave entries of a test build of GDLM 78 killed a let-go player; after: 0.
- One portal gate per change, its portals overlapping (Evgeni 2026-11-29 on the full Hellgate: "in the transition, there are sometimes 3 portals not sure why" / "the 2 portals can be even closer together"): mode, gravity and speed portal 12 units apart in the wall column; a gravity portal only after a section that can leave upside down (ball, spider, swing, cube-ud, a wave with gravity portals); scenejoin's own N tile left out in typebuild. `tools/portalwalls.js` SPREAD (score.js gate "portalwalls", WARN). Easy Hellgate test build: 24 spread gates -> 0, 9 stacks -> 1.
- No gravity portal that repeats the gravity the player already has (Evgeni 2026-11-30, Hellgate lives v8: "sometimes i have 2 portals of the same gravity in a row"): a "back to normal" portal only where the player CAN come out upside down -- after ball / spider / swing (a click flips), or after a section whose last gravity thing is a G portal or a blue / green orb or blue pad; a wave or upside-down cube that already ended on its own N gets none (typebuild `lastGrav`, scenejoin). `tools/gravrepeat.js` REPEAT (route) or by the layout; score.js gate "gravrepeat" (WARN), gencheck flag "gravrepeat", report.js "repeated gravity portal".
- A forward teleport (2902) fires every x trigger it jumps over in GD (lives lab, 2026-11-29): keep triggers that must not fire on a respawn behind the exit, touch / spawn fired, or in a group off at that moment. Not caught by a tool yet.
- A monster the player fights is deco: it never kills directly; a miss kills through the family (STORYFIGHT.md). A level with listeners gets its presses planned (tools/storyplan.js): a whole-level solve of GDLM 95 ran over 15 min, the seeded replay 1 s. Not caught by a tool yet: a monster that cannot be hit (check: tests/storyfight.js on the kit, storyplan.js on a level).

- Falling hazards land before the player needs them (GDLM 90, 2026-11-29): a hazard knocked onto the path (a shaken table, a falling cup) lands at least 1 s before the player reaches it and lands in view. Caught by depth3d rule 10 (fallers); not caught by a tool yet outside depth stations.
- A seeded route is a person's route (GDLM 90): planned taps go in as `seedPresses` so the saved route taps over each hazard instead of one press held across a whole table. Caught by tools/storyloop.js (route gate: holds over 1 s).
- A world-placed scene that waits ahead stays hidden until its cut (GDLM 90's room showed through the TV screen view): group it and show it under the cut's flash or dark. Not caught by a tool yet: deco of a later scene seen during an earlier one (storyloop's frames show it; no automatic check).
- A full screen shutdown is allowed for any awkward scene change (Evgeni 2026-11-29): storyfx `sceneCut`, with nothing to play while dark (sceneCutCheck).
- In a 3D (depth) scene nothing hides the path (Evgeni 2026-11-30, his ball / sofa sketch: "we play in front of it and not behind ... items in or outside dont block the intended path view"): the path runs in front of big props; a prop nearer the camera stays out of the strip the cube, its jump arc and the next ~2 s of path cover on screen. Not caught by a tool yet: a depth3d.js check that a nearer prop overlaps the path corridor on screen.
- 3D scenes have no big empty areas (Evgeni 2026-11-30: "in any place where we have too much empty space, lets think what small 3d/2d deco could be added. soft stuff"): low-contrast soft deco (rug, wall picture, plant, lamp glow, motes) fills empty parts of the view, off the path. Not caught by a tool yet: the empty share of the view over time in a scene.

- Group ids stay at 9999 or under (GD ignores higher ones, 2026-11-30): `node tools/machinery.js <level>` flags them.
- Deco reads as one place: one background range and hue through a level, sections shift only its colours a rung at a time; blocks clearly lighter than the ground; no blackout / dark ball mid-level unless asked (Evgeni 2026-11-30, deco chunk round 1). Caught by: tests/hellsky.js (channel clash) only; not caught by a tool yet: a section-to-section jump in background value or a block body as dark as the ground.
- Big things stand behind the path, never in front (Evgeni 2026-11-30, his sofa sketch: "we play infront of it and not behind ... items in or outsie dont block the intended path view (too much)"): in a 3D scene a prop nearer the camera than the path never covers the cube, its jump arc or the next 2 s of path on screen; edge overlap OK. Caught by depth3d rule 11 (`hidden(st)`: FAIL over a thing to jump or take, or 0.3 s+; WARN else); props other than closet / shelf / tv go in a station's `occluders`. Not caught by a tool yet: the side-on room part (tools/roomscene.js) until it becomes a depth station.
- One world from top to bottom: never GD's default ground under designed structures, never a background strip that ends mid-screen ("a cut in the middle ... half old half new", Evgeni 2026-11-30): `structures.floor` + a sky taller than the view. Checked by `tools/bgseam.js` (rules.js "background"): GROUND, SEAM (a sky layer's hard edge mid-view), END (the sky stopping in view).
- **A smooth sky: no straight cuts** (Evgeni 2026-11-30: "there are sometimes orthogonal cuts on the background ... if it was smooth it would be nice"): background shapes are peaks, round glows and wide fades -- no narrow glow rectangles, no flat mesa tops, no strip ending at a section edge, no overlapping see-through pieces (a bright seam line). Checked by `tools/bgseam.js` CUT (rules.js "background").
- **Structures: one even colour, and something moving inside** (Evgeni 2026-11-30 on the deco chunk round 4: "the structure is not consistent in colour / there is still no movement in the structure (no moving wave, beats, something fiery)"): a light drawn along edges lights small blocks through and leaves big walls dark -- tint every cell the same (decochunk scene `wave`: one blending square per column run) and give the structures a slow wave or pulse. A tint ON TOP of the design hides its pattern (round 6: "the patterns on the structures are too soft, i dont see them at all"): put it under the seams, and bake the even colour into the palette instead of a resting tint. Not caught by a tool yet: uneven tint between small and big structures; structures with no motion; seams too faint to see.
- **Patterns that read** (round 6: "i still dont see any clear patterns, its too soft"): thin seams on a flat panel are not a pattern at play speed; glowing cracks over the panels are (`tools/lavafall.js` cracks). Not caught by a tool yet.
- **Deco never lengthens a level**: every object counts for GD's end, triggers too, and structdeco's floor and sky run to the furthest object + 600, so a scene object past the gameplay pushes the end out. Background in the run-out is built just past the last gameplay and locked to the player (tools/bgfill.js `runout`). Not caught by a tool yet (compare the length before and after a deco change).
- **No empty views** (tightened 2026-11-30 to fill < 65% / a 5-block hole after "some places still bit empty"; Evgeni 2026-11-30, deco chunk round 5: "some very empty sections - as a rule we need to check for such, and think how to add more deco or structures"): no second-plus stretch where the view holds a 6x6 block hole of bare sky. `tools/emptyview.js` (rules.js "empty views"); fill with background structures (`tools/bgfill.js`: dark towers on B2 with lit outlines and windows, placed on the route's camera), hanging deco or set pieces.
- **The background runs to the end wall** (round 5: "in some places the background is just squares idk what happens in the end"): floor, mountains, glow and fog reach past the level's end in wide pieces centred inside it (GD ends a level 90 after its last centre); a layer that stops before the end leaves flat squares in the end screen. Not caught by a tool yet past the end wall (bgseam checks the run only).
- **One background colour through a chunk** (round 5: "still there are different colors on the sections"): the sky's rung changing section by section read as different colours; keep one rung through a short piece and show energy with pulses instead.
- **Pulses on strong beats, not every beat** (Evgeni 2026-11-30, round 4: "its a bit too flashy, maybe every strong beat or just somehow slower"): background and block pulses on a bar's first beat by default, every 2 beats at the most energetic; checked by `tools/softrules.js` flash: colour triggers raising one channel within 0.2 s, WARN over 80 a minute (round 4: 126, round 5: 31).
- A transition with no gameplay (a dialogue stop, a mode hand-over, a closing corridor) is safe pressed or not: no death, no skip, portals over the whole reachable height, play resumes 0.5 s+ after (Evgeni 2026-11-30). Caught by `tools/storysafe.js` on story fight levels; not caught by a tool yet on other levels.
- A button held from the first frame changes nothing (Evgeni 2026-11-30 on HouseAdventure: "if i hold before the level starts im somewhere else"): GD takes a button held while the level loads as a first-tick jump; holding 0.2-1.5 s must not kill, must not leave the player off the route, and must not leave a lock to player y (901 key 59) off its place -- that lock moves by the player's y CHANGES from when it fires, so it fires where the height is certain (tools/depth3d.js: the level start when the plan is on the ground until the station). Check: `node tools/holdstart.js <level>` (hold FAIL, a stray tap 0.12 s before each player-y lock WARN; rules.js "hold start").
- 3D scenes draw the nearer thing on top where the ball's drawn path crosses a prop (Evgeni 2026-11-30 on HouseAdventure: 'some items "merge" with the ball path looks like it scratches them'): a prop the ball rolls behind is drawn over it. Check: tools/ballroom.js build notes `merge:` (FAIL on a wrong order). A creature that runs faces the way it runs (the cat ran backwards): **not caught by a tool yet**.
- The ending's focal thing (the computer) is centred BEFORE a zoom in: a zoom keeps camera-locked deco's world offset from the view's centre, so off-centre grows by the zoom (HouseAdventure: 0.60 -> 0.506 of the width). **Not caught by a tool yet** beyond tools/camzoom.js's "off the view".
- **Not caught by a tool yet:** deco that flashes in GD while nothing moves it (HouseAdventure's wall clock, 2026-11-30: two 497 disks over 693 pieces on T2, all in GJ_GameSheet, so not a sheet split); dense GD frames of its first 6 s are staged in the auto run to find the cause.
- Grace at every transition, every level (Evgeni 2026-11-30, GDLM 90's ship entry, died twice 0.2 s in: "cant die in like 0.5 seconds of transition ... ideally should jump into the next transition"; "in transitions where no gameplay is done i shouldnt be able to die or skip anything. people put corridors or some other effects"; "in any transition that should be an idea"): at each mode change the player lives 0.5 s pressing or not, and enters with a jump into open space. Check: `node tools/transitions.js <level>` (every mode / size / dual change: no input AND held; gravity / speed portals on the ground: no input; with no saved route each portal from its way in; tools/rules.js "transitions", score.js gate "transitions", Evgeni 2026-11-30: "doesnt die instantly after some portal if on the ground normally"), `tools/waveentry.js --all` (report.js note "no grace"), storyloop gate "grace". Not caught by a tool yet: skips inside a no-gameplay transition (a press that changes the route there).
- A respawn gives time to react (Evgeni 2026-11-30, Hellgate lives: "after checkpoint i dont have much time to click"): after the countdown at least 0.5 s with no press and nothing in the way; `node tools/lives.js spots|add` prints each checkpoint's grace (`--grace s`, default 0.5). Dense 2x stretches have no such spot (Hellgate 40-80 s: 0.29-0.35 s used there).

- Every creature the level shows is seen: in GD's window most of its time, not covered by objects in front, contrast 1.6+ on the sky, and never cut away (triggers moving a group with no objects). `tools/actorview.js`, report.js "hidden creature" / "missing creature" (Evgeni 2026-11-30: the chase demons were hidden -- a stitch had cut them away; the dragons read at contrast 1.3).
- Text in a level is a designed sign, never loose text: `tools/levelsigns.js`, knowledge/text_design.md (Evgeni 2026-11-30, the AUTO sign).
- A long join holds a press: out of a cube / robot, a spike right before the change so the player jumps into the next part (typebuild joinJump; the short Hellgate's joins had 2-3 s with no click).
- In a drawn (3D / screen) scene the player sees how they died (Evgeni 2026-11-30: "some animation of when I'm dead. sometimes i cant understand what kills me"): a death burst at the drawn avatar's spot and the drawn killer flashing. Checked in part: `tools/deathvis.js` NODEATH (a hidden player with play and no on-death 1812 burst); the burst's spot and the killer's flash are not caught by a tool yet.
- Gameplay inside a drawn screen / hole is all inside it (Evgeni 2026-11-30, GDLM 90's TV: "the ship is still on the bottom somewhere i think the screen not showing properly the whole gameplay"): the hole shows the whole playable band -- floor and roof included, with the player's full drawn size at both -- plus a margin of ~half a block; nothing the route meets sits under the bezel. Measured on his run: the hole showed level y 17-332, the floor ship (y 15) showed 3 px, the floor cloud columns' bases were hidden. Caught since 2026-11-30 by tools/tvscene.js and tools/monitorscene.js (FAIL: a bezel piece in the band's rows + 15, or a hole that does not hold the band); not yet for a hole another builder draws.
- No black-screen ending: the last scene continues to the end (Evgeni 2026-11-30: "not to blackscreen completely ... the last scene would conitnue ( pretty much always )"): the last place stays lit and moving under the signature, no fade to black, no void (BUILDING.md section 5). Checked: `tools/endscene.js` BLACK / EMPTY / STILL (rules.js "ending"; first sweep 2026-11-30: Hellgate's gate ending, Hellgate lives / full and TowerOfSkill end BLACK).
- In a drawn 3D view a press reads as going forward (Evgeni 2026-11-30, GDLM 90's ball room: "we dont move forward enough on a click so it feels like almost spidder from that view"): the on-screen move of each press is mostly along the run's direction, a gravity flip a short crossing; the play band near the view's centre, not low on one side. Not caught by a tool yet: per press, the drawn avatar's screen move forward vs sideways.
- Deco that covers part of the play moves slowly (Evgeni 2026-11-30: the cat's paw over the TV, "not instant movements"): reach in, hold, pull back over 0.5 s+ each, never over the player or the next obstacle. Partly caught: tools/popin.js (PORT / FLASH).
- Going into a screen is one continuous shot (Evgeni 2026-11-30, GDLM 90's ending: "i dont want it flashing back a new computer ... it goes sllooooooooooowly bigger until its full screen"): the screen the player enters is the same object in the same scene; the camera moves into it (a slow zoom), never a cut to a new copy of it. Not caught by a tool yet: a scene swapped for a look-alike at a hand-over.
- No black-screen ending: the last scene continues to the end (Evgeni 2026-11-30: "not to blackscreen completely ... the last scene would conitnue ( pretty much always )"): the last place stays lit and moving under the signature, no fade to black, no void (BUILDING.md section 5). Not caught by a tool yet: brightness of the last 5 s vs the level.
- The scene is bright enough to read the deco (Evgeni 2026-11-30, GDLM 95 v1: "everything is too dark, the deco is hard to see"): `node tools/brightness.js <level>` renders 8 frames, DARK = mean luma under 55 or 60% near-black, FLAT = p90-p10 spread under 25.
- A monster in a story level kills a player who ignores it, by a plain moving hazard, not by a collision-trigger chain (GDLM 95 v1: the family-block collision never fired in GD); `node tests/storyfight.js` (idle -> death) and `tools/storysafe.js` "wait" rows (no stop over 4.5 s, no 3.5 s of play without a press).
- A checkpoint is marked by deco in the level's own look, softer (alpha ~0.5), plain shapes only, above / behind the route (Evgeni 2026-11-30): `node tools/lives.js check <level>` -> "markers: ... 0 gameplay-like, 0 on the route".
- Every sign stays long enough to read (Evgeni 2026-11-30, GDLM 93: "the note ... doesnt stay for enough time to read"): fully in view for ~0.3 s a word + 1 s (a 5-word sign: ~2.5-3 s), eased in and out outside that time. Built into tools/levelsigns.js (readHold, GDLM 93 v3); not checked on signs other builders place.
- Effects build over a level (Evgeni 2026-11-30, GDLM 93: "effects to go more and more extreme into the level"): each section a step up in effect strength and rate, the peak in the last stretch (no flashes). Not caught by a tool yet: effect intensity per section rising.
- [ ] **No way out of the rooms, with any presses** (Evgeni 2026-11-30 on tower v5: "in the end of the floor1 i just flew out with the ball", "in these towers need to block flying off really hard"): a room is closed all round (ceiling over every column), a gate the player must take is backed by normal-size portals over its height (a stretched portal's box in GD is unchecked), a teleport column reaches the ceiling. Caught by `tools/escape.js <level> --unscaled` (hold / let go / fast / slow taps from every 0.5 s; out = 6+ rows off the route's band and not boxed in); towerlab seals and checks it.
- [ ] **The first frame is the level's look** (Evgeni 2026-11-30 on tower v5: "it flickered on the first 0.2 seconds from some layout"): instant colour / alpha / zoom setup triggers at the level's start fire before anything is seen (tools/lives.js moves them into its start lane and puts the colours in the header). Not caught by a tool yet: a check that frame 0 shows the same colours as frame 0.5 s.
- A no-gameplay story moment is slowed down so it reads (slow motion or a held camera), never rushed past (Evgeni 2026-11-30, a general rule beside the lives respawn's slow motion). Not caught by a tool yet.
- Energy (glow, pulses, big effects) only where he asked for it (Hellgate, the tower); elsewhere one calm effect per section, no flashes (Evgeni 2026-11-30). Not caught by a tool yet.
- A camera trigger spans the full reachable height, so the player cannot jump over it (2026-11-30). Not caught by a tool yet.
- One character, one drawing (Evgeni 2026-11-30, GDLM 90: "the cat is ugly in the second, can we reuse the exact same one"): a creature that comes back in a level is the same model each time (shapes, colours, proportions), only posed or scaled; one projection per level unless a part is a screen inside it ("the view we had on the table, but somehow extending it to floor"). Not caught by a tool yet: two different drawings of one named character.
- A character's part moves, it never fades out on its own (Evgeni 2026-11-30, GDLM 90's TV cat: "when the cat rises the leg it kinda just dissapears and not merges"): a limb that goes away slides back into the body (tools/tvscene.js: the arm in segments behind the body, each slid up its own distance). Not caught by a tool yet: a part of a drawn character faded to 0 while the rest stays.
- A round thing on a 3D floor is a shaded sphere, not a flat icon (Evgeni 2026-11-30, GDLM 90's room ball: "looks somewhat wrapped"): no spokes turning in the screen's plane on an iso floor; light from one side, its shadow along the floor's slope (tools/ballroom.js). Not caught by a tool yet.
- Every orb is needed (Evgeni 2026-11-30, GDLM 90: "we have an orb still in the level i dont need to take. i want some orb used"): the route takes it and cannot clear without it. tools/rules.js "orbs used" (skips.js missedOrbs + skippress.js on orb presses).
- The player's stand-in is in the frame of the REAL camera (Evgeni 2026-11-30, GDLM 90: "the ball still doesnt work, i dont see it"; "the cat jumping after us ... out of the frame"): a drawn player / creature placed against a view box is checked against the camera's own framing at that zoom (tools/ballroom.js `frameAt`), never a box measured once; a group locked to the camera or player keeps its lock in the viewer even with a scale trigger (`node tests/vfx_lockscale.js`). Not caught by a general tool yet: a drawn player stand-in out of the rendered frame (only ballroom's rule 3).
- A scene change is never a jump cut (Evgeni 2026-11-30, GDLM 90: "the insta jumps into the next scenes ... the next section is not just jumpy"): one object carries the eye (the screen being entered), the old scene clears around it, the camera moves slowly to the next view, the next scene builds in around it; ~1-1.5 s, the player slowed if needed. Partly caught: tools/popin.js (PORT / FLASH); not caught by a tool yet: a whole-scene swap in one frame.

Every rule above in one short index, each with its check: DESIGN_RULES.md (with the release-level playbook).
- **A UFO under a saw needs a whole hop of room** (Evgeni 2026-11-30, TowerOfSkill v5.1: "that saw in the ufo its too hard", both UFO deaths on one saw with 38 units of room): tools/shiproom.js adds 30 units to the tier's rule for a UFO (a tap from rest rises ~43); rules.js "saw room" runs it on every level, typebuild shrinks such saws, towerlab checks each floor at its gameplay tier. Why it was missed: the ship's rule was used for the UFO, and the check never ran on the tower (rules.js lacked it).
- **A camera-locked HUD is locked again after every teleport to another height** (TowerOfSkill v5.1: "the lives dissapeared at some point"; his recording: gone from floor 2's door on): GD's lock does not carry it through; lib/lives.js `hudRelock`, tools/hudcheck.js TELEPORT (static, the sim's lock follows the camera). Why it was missed: hudcheck runs the sim, where the lock does follow.
- **Reset portals nobody plays are hidden** (TowerOfSkill v5.1: "the portal near the end is realyl ugly, lets just hide it"): a portal stretched over a room, or in the level's last 6%, not faded is machinery (tools/machinery.js "stretched portal" / "finale portal"; towergen's run-out gates now fade with MACH_G).
- **The first attempt opens without a jump** (TowerOfSkill v5.1: 'there is still a "jump" in the tower in the first attempt ... fade in'): GD parks the camera ~0.65 s on a first attempt, so a level that changes the camera (zoom / static / offset) or teleports in its first 0.9 s starts under a black cover fading out (tools/startfade.js cover; rules.js "start fade").
- **A death gets a small countdown** (TowerOfSkill v5.1: "no slowdown when you die, you almost instantly reset, we wanted some small countdown"): lives levels keep the slow-motion "-1 LIFE 3 2 1" (tools/lives.js `--respawn-pause S`, the tower 1.5 s); rules.js "respawn" flags a lives level without it.
- The play ends, then the scene stops (Evgeni 2026-11-30, GDLM 95 v2: "the ending takes a bit too long and we are still moving"): after the last press the world scrolls 1 s at most before the last scene is locked or the level ends. Checked: `tools/endscene.js` WALK (rules.js "ending").
- Mark where an air threat comes from (Evgeni 2026-11-30, GDLM 95 v2's wraiths: "mark where the ghost is coming from, so we can aim properly"): a sign at the screen edge at its height 0.8 s+ before it comes in. Checked: `tools/entrymark.js` (rules.js "entry marks").
- Followers walk the level, not the player's jumps (Evgeni 2026-11-30, GDLM 95 v2: "the family is on air when we jump on a platform ... not jump when we jump"): small followers too (the 18-object family). Checked: `tools/grounded.js check` from 12 objects (rules.js "grounded"); build them with grounded.js runner.
- [ ] **A moving background piece has a layer of its own** (Evgeni 2026-11-30 on GDLM 95 v3: "the moon is also a bit glitchy with the deco there, sometimes its hidden sometimes it hides"): two objects on one z layer keep their order (key 25) in GD only inside one sprite-sheet / blending batch, so a moon locked to the view, a creature or a set piece that slides over static deco of ITS OWN layer flips in front / behind. Give the mover its own layer (FamilyGuard v4: sky bands B5, moon alone on B4, dead trees B3, the family B1). Check: `node tools/depthflip.js <level>` (rules.js "depth flip"; groups of 8+ objects on B5-B2). First sweep: 17 of 59 levels, most of them Hellgate's chase demons / dragons (B2 / B3 over fire props) and the deco chunks' block lights.
- **A wave's exit gets D tiles too** (Evgeni on TowerOfSkill v6, 2026-11-30: "i cant slide with my wave into the swing, need d blocks in the entrance"): the 6 columns of floor / roof before the mode portal after a wave are D-armed, as its entry is. `tools/wavearm.js` (entries and exits), rules.js "wave D"; towerlab arms every build.
- **Signs sit in GD's safe area** (TowerOfSkill v6: "the level is cut off", FLOOR 4 under the progress bar): rules.js "text" SHORT counts only time inside the view less its top 18% / bottom 8% / 5% each side. Not caught by a tool yet: GD's real camera in the tower showed the sign higher than the sim's view did; v7: the tower's door signs sit in the hearts' row, 260 units ahead of the player, camera-locked.
- **Signs never sit on the player's path** (TowerOfSkill v6.1: "the floor is in my icon"): rules.js "text" ON PATH (loosetext: the player inside a shown sign's box 0.4 s+).
- **Colour channels only 1-999 and 1000-1014** (past that GD draws white): every builder that writes its own file runs tools/chanfix.js remap (towerlab does since v7).
- Camera-locked deco (move 141) through a zoom: GD's camera pivots at the player's 0.36 of the view, so the deco slides by 0.36 * 569 * (1/z0 - 1/z1) unless cancelled (`tools/camzoom.js hold()`); check: `node tools/camzoom.js <level>` (HouseAdventure r8's computer went off screen in GD).
- **Signs sit in GD's safe area** (TowerOfSkill v6: "the level is cut off", FLOOR 4 under the progress bar): rules.js "text" SHORT counts only time inside the view less its top 18% / bottom 8% / 5% each side. Not caught by a tool yet: GD's real camera in the tower showed the sign higher than the sim's view did; the tower's door signs now sit at the landing lane + 105 (just over the player), not over the room's ceiling.
- Camera-locked deco (move 141 / 142) through a zoom: GD keeps it at a fixed world offset from the view's centre, so it zooms about the screen centre (GDLM 96 lab, measured): put what the zoom is aimed at near the middle before it, never hold it against the zoom; check: `node tools/camzoom.js <level>`, the viewer model `node tests/zoomlock.js` (HouseAdventure r8's computer went off screen in GD).
- Not caught by a tool yet: a press with no room to press EARLY (players lean early; HouseAdventure's ball room, Evgeni 2026-11-30: 0-300 ms before each of his flips, 450-600+ after, deaths = an early flip into the last ceiling sock, now moved 57.7 -> 57.4 s). lib/windows.js's player window re-plans later inputs, so it hides it; the strict window stops at the previous input on a solver route. Needs the window from a human route (one flip per hazard) or his probe logs (the PC's local/tmp/ballwin.js).
- **Gameplay from the first second; no dull cube** (Evgeni 2026-11-30 on ThroughHell v5: "the initial cube is way too dull in general ... that entrance is too long too bad, straight decent gameplay from the start"): `node tools/rules.js <level>` "start" -- LATE START (first press after 1.5 s, under 3 presses in the first 4 s), DULL CUBE (a 4 s+ cube stretch under 1 press a second, or the same jump again and again: even gaps, 2 or fewer heights). typebuild no longer opens a level with the "entrance" walk (brief `"entrance": true` = the old way).
- **Every colour channel is one GD has** (2026-11-30, ThroughHell v5 white in GD): 1-999 and the named 1000-1014 only; anything past 1014 is drawn WHITE in the game while the viewer shows its colour. `node tools/chanfix.js <level> [--fix]`; make.js moves them under 1000 on every write; tools/channels.js (score.js gate "channels") fails on them.
- Ball / spider moves are a MIX of short and long (Evgeni 2026-11-30: "is length of motion rewarded too much ... we dont almost get small movements?"): moves near the officials' (ball median 2.3 rows, spider 4.1), not mostly 5-row flips. Check: `tools/flipsizes.js gen | <level>`, gencheck flag `flipmix` (under 15% short or median 5+).
- **Reverse play outside ball / spider / swing** (Evgeni 2026-11-30: "im missing some more reverse play though"; the mains ~17% upside down): 8%+ of a 30 s+ level's play upside down in cube / ship / wave / ufo / robot. Check: `node tools/reverseplay.js <level>`, rules.js "reverse play". Built by: songplan gives every 2nd flying section `ud` (ship / wave: sectiongen `opts.ud`, the piece mirrored behind a gravity gate; ufo: flappy's reverse). Sweep 2026-11-30: ThroughHell, TowerOfSkill, HouseAdventure, FamilyGuard 0% (LOW), BoringAuto 26%.
- **Every spike and saw carries its theme's design** (Evgeni 2026-11-30 on the tower: "some of the tower floors dont have deco ( some spikes ive seen )"): the toxic / void / temple themes gave a spike one part; now 3. Check: `node tools/spikedesign.js check <level>` prints "plain (under 3 parts)" per 40 blocks. Sweep: tower 60 / 118 plain (floors 1, 2, 4; fixed on rebuild), ThroughHell short 0 / 152, House 27 / 48, FamilyGuard 296 / 298 (its own spooky style, kept).
- **Robot gets used** (Evgeni: "robot i dont think ive seen"): songplan picks the low-band mode as the least used of ball / robot / spider; typebuild TYPES has robot (my-mwzejbmf) and spider.
- **A good generation, one score** (Evgeni 2026-11-30: balanced spider / ball moves "some short some long some middle", "not too much on the ground", "balanced across all heights", reverse portals / orbs / dashes "+points for interesting", "too low cps in some parts = bad", "too long without gameplay = bad"): `tools/genscore.js` (terms mix, heights, flat, ground, interest, lowcps, dead; calibrated on the mains' routes and move_study -> knowledge/genscore_ref.json); typebuild's seed score, towergen's floor pick and autobeat's playScore add it and log its terms. `node tools/genscore.js gen <type>` / `<level>`.
- **Transitions are short** (Evgeni 2026-11-30: "many transitions still feel long"): no more than 1.4 s with no input around a mode / size / dual change (the mains: 97% of input gaps under 1.37 s). Check: rules.js "transition length", report.js "dead transition" (1.6 -> 1.4 s); typebuild JOIN_GAP_S 1.4 -> 1.2. Sweep 2026-11-30: ThroughHell v5.2 0.
- **A missed jump upside down dies as soon as one on the floor** (Evgeni 2026-11-30: "i just die to the top flying a lot of time ... we need to die sooner if we fall"): a cube / robot press left out kills within 0.8 s. Check: `tools/falltime.js`, rules.js "fall time". Built by: sectiongen `udCeiling` (hanging spikes under a ceiling over a piece's upside-down columns). Sweep: ThroughHell v5.2 2 spots (1.36 s, 1.46 s; its other presses 0.3 s), TowerOfSkill 0.
- **Stairpath starts easy and is built a tier lower** (Evgeni 2026-11-30: "pretty hard to start instantly, and the first click there is hard ... a bit underated in difficulty"): a 6-column entry platform, first hop +1 (first press ~0.4 s in, was ~0.2 s); typebuild TYPE_EASE builds it a tier under its section. Not caught by a tool yet: the difficulty model does not count landings on 1-wide blocks.

- No band edge does the work of a block (Evgeni 2026-11-30 on HouseAdventure's ball room: "im sliding on the top with the ball and the things dont kill me"): GD's ball roof there was at y 320, the sim's band at 240 (autorun probe log), so every thing hung on the roof missed. Where hazards hang on a band roof (or a raised band floor) the route rides, put solid blocks on that row. Check: `node tools/bandroof.js <level>` (HUNG with hazards hung on it, a warning until the band lab runs; rules.js "band roof").
- No top / bottom cheese (same note): a ball or spider that stops flipping rides one edge; `node tools/slides.js <level>` now tries that ("edge") beside the flyers' hold / let go, and flags 3+ skipped presses. Its first run also found HouseAdventure's TV desert: a ship let go sat under every plane for 14 s (planes moved to rows 0 and 1).
- Not caught by a tool yet: GD drew HouseAdventure's wall clock face (a white 497 disk, channel 622, scale 0.8 over a 497 rim) dimming to grey ~0.1 s after it came into view, with no trigger on its channel or group (autorun frames 2026-11-30; he saw a flash). Clocks are off in that level (depthprops dress `clock: false`); the cause is open.
- **Sections start and end in a small corridor** (Evgeni 2026-11-30): sectiongen `make(type, {corridor: true})` forces a 4-column lane at the start and keeps seeds that end in one (flying types: one added at the exit height, re-checked). Check: `node tests/corridor.js`, `z.corridors`. Not caught by a tool yet on finished levels: joins that are not lane to lane.
- **Blockers against spam and hold** (Evgeni 2026-11-30: "people put a "blocker" to a jump, to avoid just somebody clicking too much. or holding"): a hazard on purpose where a spammed tap or a held press would get through, the plan still clearing. sectiongen `opts.blockers` (share of press gaps), typebuild `BLOCK_SHARE` by tier (easy 0 .. extreme 0.7), genscore `blockers` (+2 each, max 8), difficulty prior `BLOCK_PEN` (opts.blocked), check `tools/blockers.js` (rules.js "blockers": under 25% of 8+ gaps kill a spammed tap). Ship spam taps barely move it, so ship gaps rarely take one.
- **Release windows** (Evgeni 2026-11-30: "its a "known" difficulty spike if you click and have to release not to jump again. for example from a blue orb. if the blue orb is close to the ground its sometimes really really hard"): how long a press may stay down before it jumps / flips again, `tools/releasewin.js` (rules.js "release window": under 120 ms). Short ones on purpose at hard+ only: sectiongen `quickFlip` (the orb piece: a blue / green flip lands a column later), typebuild QUICK_FLIP by tier, genscore `release` (+ at hard+, - at easy / normal), difficulty prior `RELEASE` (opts.release). Our levels and generated pieces had none under 167 ms before.
- No stretched portals (Evgeni 2026-11-30, ThroughHell v5.3: "the big stretched portals are ugly"): a portal scaled past 1.3 is flagged (rules.js "stretched portal"); a section's gravity portal over a whole column is now one plain portal that follows the player (typebuild). First sweep: 16 of 101 levels, 143 portals.
- Mode changes in a clear zone (Evgeni 2026-11-30, ThroughHell at 78%: "a block very near or inside the portals"): `node tools/portalroom.js <level>` CROWDED (rules.js "portal room"): no block, slope or hazard within 1.5 blocks of the player where a portal changes the mode; typebuild empties the gate's rows 2 columns either side of each join wall.
- No flat flight (Evgeni 2026-11-30, ThroughHell at ~90%: "a big dropdown ... where we do nothing"): `node tools/flatflight.js <level>` (rules.js "flat flight": 1.2 s of flying within 1.5 rows); typebuild scores level-flying seeds down, and seeds that solve 2+ tiers under the asked tier (the 2x ship asked hard solved Easy on every seed).
- Drawn lines join smoothly (Evgeni 2026-11-30 on the cracks in GD: "the connetions are unsmooth"): `node tools/glowjoints.js <level>` (rules.js "glow joints": turned bars meeting with no round joint, or folding back); lavafall.js cracks put a disc at each joint and never turn back. Not caught by a tool yet: whether the deco's pulses and flows read in GD at all (the motion lab, `tools/motionlab.js`, compares GD frames with the viewer's), and a fountain or glow too dim on its sky.
