# Design rules and the release-level playbook

Evgeni (2026-11-30): "all these rules of design and transition and slowdowns and stuff are in the repo right?" and "the
whole point for the next process to be repeatable easier". This page is the short index: every design rule he gave, one
line each, with the check that enforces it (or **no check yet**), and the playbook for making the next release level.
The long form of each rule, with his words and the sweeps, is in `knowledge/checklist.md`; topic docs are linked per row.

**Read this before building, judging or showing a level.** A new rule goes in here as one row AND in the checklist, in
the same commit; a row's "no check yet" is replaced as soon as a tool catches it (CLAUDE.md "why didn't the AI catch it?").

Counts (2026-11-30, after the "what the player sees" checks: tools/endscene.js, loosetext.js, beatearly.js, hudcheck.js, deathvis.js): 73 rules; 60 fully checked, **13 with no check yet or only a partial one** (marked ⚠ below).

First sweep of the new checks (2026-11-30, `node tools/rules.js all --fast`, 35 numbered levels): BLACK endings on Hellgate's gate
ending, Hellgate full / lives and TowerOfSkill (tower on a ghost run); STILL on FamilyGuard (GDLM 95) and the Hellgate chase;
EMPTY on BoringAuto (GDLM 93) and the autos; text with no plate on the tower's floor labels and Hellgate lives' "-1 LIFE" /
"CHECKPOINT"; FamilyGuard's six dialogue lines too short to read (2.1-2.8 s for 3-5 words); effects early on 12 levels (most
in Night Shift, 7); the tower's HUD off screen ~2.5 s at 34 s (ghost run: check on a solved route); no hidden-player death
without a burst in a numbered level (the depth lab has one).

## 1. Transitions and joins

| rule | check |
|---|---|
| Every section has clicks for its tier (no stretch of almost nothing to press) and its layout ends soon after its last landing: short connectors, no long no-click joins (Evgeni 2026-12-01) | `tools/clickdensity.js` (rules.js "click density"); typebuild MIN_PPS, brief maxEdge / maxAcross |
| No band edge does the work of a block: where the route rides a roof (or raised floor) of a ship / ufo / wave / swing / ball / spider band and hazards hang on it, solid blocks make that edge (GD put HouseAdventure's ball roof at 320, the sim at 240) | `tools/bandroof.js` (rules.js "band roof") |
| No top or bottom cheese: a ball / spider that stops flipping, or a flyer that holds / lets go for good, never lives through 3+ of the route's presses | `tools/slides.js` (input "edge" for ball / spider) |
| A button held from the first frame (0.2-1.5 s) or a stray tap before a lock to player y changes nothing: no death, the player back on the route, no locked deco left off its place | `tools/holdstart.js` (rules.js "hold start") |
| Every mode / size / dual change: a player who lets go and one who holds both live 0.5 s; gravity / speed portal on the ground: one who lets go lives | `tools/transitions.js` (score.js gate "transitions", FAIL; rules.js) |
| The player jumps into the next part: a long join out of cube / robot holds a press (a spike right before the change) | typebuild joinJump; `tools/judge.js` gap notes; no-click gap across a join <= 1.6 s |
| A transition with no gameplay (dialogue stop, hand-over, closing corridor) is safe pressed or not: no death, no skip, portals over the whole reachable height | `tools/storysafe.js` (story levels only) ⚠ no check on other levels |
| Joins: 0.25 s calm, room around each portal (0.2 s before, 0.4 s after) | typebuild joins; `tools/portalroom.js` (exit with no room, portal stacks) |
| One portal gate per change, its portals overlapping (12 units apart), normal size; no extra portals at a transition | `tools/portalwalls.js` (TALL / STACK / SPREAD, score.js gate) |
| Reverse play: 8%+ of the play upside down outside ball / spider / swing (mains ~17%); every 2nd flying section upside down | `tools/reverseplay.js` (rules.js "reverse play"); songplan `ud`, sectiongen `opts.ud` |
| Reverse play is harder (Evgeni 2026-12-02: "every reverse gameplay is slightly harder than normal"): an upside-down section (cube-ud, `ud` ship / wave / ufo) is generated one tier down so it plays at its tier; the model prices it (v2 `REV_K`) | typebuild `isReverse`; `tools/reverseplay.js --balance` (rules.js "reverse balance": reverse over 2x the rest a second); fit `tools/revfit.js` |
| A good generation: balanced flip moves, all heights, little ground, interest (gravity / orbs / dashes), no low-cps parts, no long dead time | `tools/genscore.js` (in every best-of-N: typebuild, towergen, autobeat) |
| Transitions short: under 1.4 s with no input around a mode change | rules.js "transition length", report.js "dead transition"; typebuild JOIN_GAP_S 1.2 |
| A missed press upside down dies within 0.8 s, as on the floor | `tools/falltime.js` (rules.js "fall time"); sectiongen udCeiling |
| Blockers on purpose: a spammed tap or a held press through a gap dies there, more of them at higher tiers | `tools/blockers.js` (rules.js "blockers"); sectiongen `opts.blockers`, typebuild BLOCK_SHARE |
| Short release windows (let go fast or jump again, a blue orb near a surface) on purpose at hard+, never on easy / normal | `tools/releasewin.js` (rules.js "release window"); sectiongen `quickFlip`, typebuild QUICK_FLIP |
| Presses right after a portal (a reaction, the stair path's flips) count in the difficulty | `tools/portalreact.js` (level / gen / mains fit); lib/difficulty.js v2 REACT term |
| A section entered at a portal is played as built: an early / late / dropped / extra input round the portal never leaves the player alive off the route or lets it coast to the section's end | tools/portalskip.js (rules.js "portal skip") |
| Each section's way in is framed: the portal off the view's edge, the section's first 2 s in view and round its middle (flying modes) | tools/portalframe.js (rules.js "portal frame") |
| The ball has real timing from normal up (median window near WINDOW_MS, not 300-500 ms; tight 0.35 at normal) | `tools/balltime.js`; sectiongen rollers `tight`, typebuild's timing knob |
| The last click of a section is as timed as the rest: the merge after a ball / spider is no free window (hazards on the far side of the join) | `tools/lastclick.js` (rules.js "last click"); typebuild joinBlock |
| A level is built to a rating he named (stars or demon), and does not play like our last ones (Evgeni 2027-01-01) | brief `"rating"` (tools/ratingplan.js), `tools/ratelevel.js --want` (rating, choke points, "plays most like") |
| Every click and hold is as timed as its tier: no window far wider than the tier's target (WINDOW_MS), no "fake timing" where a late press still lives; wave pieces carry long holds and releases too | `tools/freeclick.js` (rules.js "free clicks"); sectiongen tuneWindows on every edge (holds too) + `boundBy` spikes; wave `longs` |
| A level never outlasts its song: the song (from its start offset, and every Song trigger) still plays at the level's last object, GD never restarts it; a tower / long level picks a song long enough first | `tools/songend.js` (rules.js "song end"); typebuild refuses a brief past the song's end |
| No ground anywhere (Evgeni 2026-12-14: "i dont want those ground blocks anywhere"): GD's ground is hidden and the play stands on our own structures; the deco pass lays dressed floor rows by default (structdeco `floor` 4) | `tools/groundplay.js` (rules.js "ground play": GROUND = 0.25 s+ on GD's ground with nothing of ours under the foot, BARE = GD's ground showing in a dressed level) |
| Start at the play height, no trick (Evgeni 2026-12-14: "can we just start somewhere else ( on height for example ) instread of teleporting or blacking the screen"; the start ramp's slope launch read as "weird jumps"): GD's spawn group (header kA36 + a 38xx marker) puts the player on the first floor at tick 0; make.js `spawn` (row), typebuild sets it (`brief.startRamp: true` = the old ramp) | `tools/startcheck.js` (rules.js "start height": RAMP / TELEPORT / COVER) |
| The first picture is the finished picture (Evgeni 2026-12-29 on Rainbow Road: "a glitch where we see the original gameplay"): real blocks are hidden by themselves (key 135), never by a trigger on or after the start line | `tools/startcheck.js` PLAIN |
| No naked floor or roof play: the player never rests on the band's own edge (GD's ground, the flying band's floor / roof line); every surface is a structure, raised if needed; a flying player is never pinned to one surface for long (Evgeni 2026-12-02: "we are not good with floors and roof play. just always structure") | `tools/nakedsurf.js` (rules.js "naked floor"); the band floor for ball / spider set by the next floor (typebuild bandPortalY, PR 437) |
| Falls off the map are blocked where they start: a player who leaves the route dies there, not on a side way seconds later | `tools/deadend.js` (rules.js "dead end"); `--fix` in typebuild --run |
| One tier feels alike in every mode: spider, stair path, swing, ship, ufo eased toward the cube staircases | sectiongen `TYPE_EASE` (his ratings); `tools/secbalance.js --gen` |
| 2 blocks of flat ground before every portal entered on the ground | `tools/portalflat.js` (rules.js "portal flat"); `--fix` in typebuild --run |
| Portals by tier (Evgeni 2026-12-09, "Mix by tier", g095): into an Easy / Normal section a cube / robot walks onto the mode portal over 2 flat blocks; into a Hard+ section a SMALL spike stands 2 blocks before it (6 flat columns of run-up) and the planned press jumps over it into the portal. A portal may also stand in a fall as a no-click element (Evgeni 2026-12-09, not built yet) | one rule, `lib/scenejoin.js` `jumpsIn` (typebuild `joinJump`, the layout lab / layout stats joins, a planned tap in both); judge.js "walked portal" (Hard+ sections only); layoutstats "Mode changes between sections"; `node tests/jumpin.js` |
| Robot take-offs are timed (no jumping from anywhere back on the platform); a FULL hold is a jump, only its take-off timed; a hold cut short by blocks is timed in where and how long (Evgeni 2026-11-30) | tools/robotfree.js (rules.js "robot free"); sectiongen robotPlan roofs + caps |
| A drop off a ledge never reads like a jump: no short open gap with a near lower structure where jumping kills; extend the structure so it is a step down (Evgeni 2026-11-30) | tools/dropread.js (rules.js "confusing drop"); typebuild --run fixes |
| Generators pass on the first try: a rule that throws many seeds away moves into the generator (Evgeni 2026-12-01) | tools/genreject.js (per type, from typebuild's local/genreject/results.jsonl); sectiongen `facing`, `edgeFill` |
| Height changes at joins and transitions are slopes, not steps: they keep the run alive and block skips (Evgeni 2026-12-01) | lib/scenejoin.js builds them; tools/transitions.js catches deadly steps; a plain step: no check yet |
| No spike stands upright on a slope: turn it to the slope or use a flying hazard (Evgeni 2026-12-01) | tools/slopespike.js (rules.js "spike on slope"); sectiongen turns them into saws; fixers mount on blocks only |
| Regenerate, don't patch: nothing is bolted onto a built level. The fixers' finders run read-only (`tools/needs.js`): on every seed (its score loses 80 a finding, so the pick needs no patch) and once on the built level (reported as "would-be patches", per section). Gate seals and cliff spikes are part of the join, built before make. `--patch` = the old fixers; `--rerolls N` = reroll sections that still have findings (Evgeni 2026-12-01: "the fixing ... adds a lot of quirks and inconsistent") | typebuild --run, `tools/needs.js`, `tools/needstudy.js` (which generators make them) |
| Ship / wave corridors by tier: extreme = the old rows, +1 below it (was +2 up to harder: "a bit too easy"; the wave +1 up to harder, none from insane: Evgeni "the wave is a bit too easy"); wall hazards and slide blockers 1.5 rows (insane 0.75) off the flight below extreme, so brushing a wall near the flight lives (Evgeni 2026-12-01) | `tools/corridorroom.js` (rules.js "corridor room"), sectiongen `WIDEN` / `WALL_M`, typebuild `SLIDE_OFF`, slidefix `--tier` |
| No spike on a cliff edge or by a slope in a ship corridor, floor or roof (Evgeni 2026-12-01: "if you slide the slope you done instantly die") | `tools/corridorroom.js` EDGE (rules.js "corridor room"); sectiongen `shipEdgeCells` strips them, blockers skip edges |
| A ball / spider / flying band's floor is the level's floor: never an invisible band floor over ground spikes (Evgeni 2026-12-02 on GDLM 103: "bugs will ball and ground, it hits the spike") | `tools/bandfloor.js` (rules.js "band floor"); typebuild `bandPortalY` places the mode portal for the next section's band |
| Every ship / wave type takes the corridor rule, and a seed under its tier's room is never picked (2026-12-01, Hellgate v5.17's ship type had missed it) | typebuild `narrow corridor` hard reject (corridorroom `ofMap`) |
| A ship corridor is never empty: the route passes hazards near its flight (within 3.5 rows), at least 0.6 of the tier's fill (normal 1.5, hard 2, harder 2.2, insane / extreme 2.5 per 10 columns); the generator puts them back on safe spots -- flat walls, open air, the tier's wall margin from the flight, never a cliff edge (Evgeni 2026-12-01, tower v23: "the ship on the last floor is too empty again") | `tools/corridorroom.js` EMPTY (rules.js "corridor room"), typebuild "empty corridor" reject, sectiongen `hazFill` |
| The wave from hard up is as narrow as insane (hard 3, harder 2.5 rows open), with side saws where the corridor opens (Evgeni 2026-12-01: "the wave on floor is too easy, if we can close the gap a bit closer or make some hazard on the sides") | sectiongen WIDEN_WAVE, corridorroom ROOM.wave, `hazFill` |
| Fast flight is planned at its speed and gets more room: +1 row at 2x, +2 at 3x, wall margin x speed (ThumperJumper's 2x ship solved 2-3 tiers over its ask) | sectiongen `SPEED_W`, flyPlan / groundsPlan / flappy TPC at `o.speed` |
| Portals never move in cube corridors, staircases or stair paths: the path is the only way through (Evgeni 2026-11-30) | typebuild STATIC_PORTAL_TYPES; rules.js "moving portal" |
| Reverse (upside-down) wave only on Extreme (Evgeni 2026-11-30) | sectiongen make("wave") tier gate; rules.js "reverse wave" |
| Sections of one level are balanced in difficulty: a bit easier is fine, never a tier ladder apart (Evgeni 2026-11-30) | tools/secbalance.js (rules.js "section balance") |
| Portals normal size and static; a follower only out of a flying mode into open space (Evgeni 2026-11-30) | rules.js "moving portal", "stretched portal"; sectiongen gateFill, typebuild joins |
| Slides and landing decks are part of the wall, flown parts have posts, decks he must land on and ways that split (Evgeni 2026-12-24) | lib/beatplan.js `edges` decks, `P.fly` hall / lands, `P.fork`; `BP.ways` = both ways open (tests/beatplan.js) |
| No saw inside a structure: on top of the block, or scaled to fit (Evgeni 2026-11-30) | tools/sawblock.js (rules.js "saw in block"); designthemes sawsClear |
| No saw merged into a spike or another saw: lifted on top, or scaled to fit (Evgeni 2026-12-02) | tools/hazoverlap.js (rules.js "hazard overlap"); designthemes hazardsClear |
| No press far harder or freer than the rest of its section: a jump aimed INTO a tight spot gets a wider window (Evgeni 2026-12-05) | `tools/winspread.js` (generators); judge.js `tight press` / `free press`; sectiongen tuneWindows (whole window, player-checked) |
| No free timings: every click has a window near its tier; at Extreme, ground sections have none at all (Evgeni 2026-12-02/03) | tools/freeclicks.js (per generator); sectiongen tuneWindows (cube too, early press held) |
| No gravity portal that repeats the gravity the player already has | `tools/gravrepeat.js` (score.js gate, gencheck, report.js) |
| No portal a player can get past (jumped over, run under, a dropped / moved press, a hold); out of a cube / robot the portal stands on the step | `tools/portalpass.js` (rules.js "portal pass", gencheck `pass`) |
| Cube sections as busy as the other modes: no long idle lead-in or tail | `tools/gencps.js`, gencheck `slowcube` |
| Wave entries never kill a player who lets go (D blocks or room to fall) | `tools/waveentry.js` (report.js "unfair wave entry") |
| Mode changes sit where the play is (no dip to a ground portal and back, next way in inside the portal's band) | `tools/joincheck.js` |
| A new place is shown before the player gets there: camera early, entrance and exit marked, a small delay | `tools/joinarrival.js` (section changes), `tools/arrival.js` (teleports) |
| Strong beats at a section change get a moment; events land on the hit or just after, never before | `tools/moments.js check` ("flat transition"), `tools/beatearly.js` (EARLY: an effect lands 40-350 ms before a strong hit, nothing on it; rules.js "beat early") |
| ⚠ A big hit (strength 0.75+, `tools/moments.js` BOOM_S) gets a deco moment on the hit, anywhere in the song, the first seconds too; a section that starts on one has the gameplay already going when it lands -- its portal the settle plus half a beat early (Evgeni 2026-11-30: "time just slightly after gameplay starts, not before. ideally with some deco effect") | built by typebuild `boomLead` + moments.js "big booms anywhere"; partial check: `moments.js check` sees the moment, nothing checks yet that the first press comes before the hit |
| A section change never comes after the music's change: the mode / speed portal lands on the song's measured entry / drop or just before it, never 0.15 s+ after (Evgeni 2026-12-02: "the transition in the song happens before the portal i think 2 times"; his ear mark 16 s sat 1.2 s after the measured entry 14.76 s) | rules.js "music first" (`tools/musicfirst.js`); built by `tools/songplan.js` MARK_SNAP: a hand mark within 1.5 s of a strong measured hit moves onto it |
| Cuts follow the song: 4-bar phrases, in-mode changes and big instrument changes count as transitions | `tools/songplan.js`, `tools/cutcompare.js` (F1 vs the mains) |
| A camera trigger covers the full height (the player can't jump over it) | ⚠ no check yet |
| A full screen shutdown is fine for an awkward scene change, with nothing to play while dark | storyfx `sceneCutCheck` |

- The start ramp climbs to the floor the first section's route starts on, never over the section (Evgeni 2026-12-02: "we skip the gameplay"). Check: tools/clickdensity.js GAP at the start.
- A portal's box is clear of blocks: seal above / below its real (moved, scaled) box (Evgeni 2026-12-02: "portal hidden with half block"). Check: rules.js portal in block. When the band needs the portal low, its picture stands clear of the floor and the real one is not drawn (tools/portalseat.js, make.js).
- A transition out of a ship / ufo / wave / swing is a short corridor: a roof and a floor over the last 4 columns before the portal wall, never a lone portal in open sky (Evgeni 2026-12-12: "out transitions supposed to be corridort"). Built: typebuild JOIN_CORR (brief `joinCorridor: false` = off). Check: tools/opengate.js, rules.js open gate.

## 2. Slow-downs, story moments, respawns

| rule | check |
|---|---|
| A no-gameplay story moment is slowed down so it reads (slow-mo / held camera), never rushed past | ⚠ no check yet (lives respawn does it: lib/lives.js time warp) |
| A respawn is a moment: slow-motion arrival, "-1 LIFE" + 3 2 1, then 0.5 s+ with no press and nothing in the way | `tools/lives.js spots|add` (prints each checkpoint's grace) |
| Checkpoints only where there is 0.5 s+ before the first press | `tools/lives.js spots` |
| A checkpoint is a soft themed banner/marker (alpha ~0.5, plain shapes, off the route), never gameplay-like | `tools/lives.js check` ("markers") |
| Story hand-offs travel with the run (drawing meets the player at the portal), reveals never flash black | tests/storyfx.js |
| A falling hazard lands 1 s+ before the player needs it, in view | depth3d rule 10 ⚠ no check outside depth stations |

## 3. Endings and signature

| rule | check |
|---|---|
| The sign never appears over gameplay: it fades in 0.3 s after the last hazard / orb / pad / portal, at least 2.5 s on screen, the level running on with no play when needed (Evgeni 2026-11-30 on GDLM 99 v2: "the sign comes too early on 86%") | make.js overlay sign (prints "signature: N s after the last obstacle") ⚠ no rules.js check yet |
| The last scene keeps going to the end: never a still or empty floor ending | `tools/endscene.js` STILL / EMPTY (rules.js "ending"), `tools/autocheck.js` STILL ENDING (auto), `tools/judge.js` "flat ending" (route) |
| The player stands on something until GD ends the level: GD ends it 35 units past the last object, triggers and sky included (RGB dream with the real player, 2026-12-22) | `tools/endfall.js` FALL / LONG (rules.js "end fall"); `tools/islandkit.js` tuckEnd for scenery past it |
| What you see is what you play: never hide the player and draw one that replays the route (Evgeni 2026-12-22, RGB dream v52: "a lie on the screen") | no check yet |
| The play ends, then the scene stops: no long run-out with the world still scrolling after the last press (GDLM 95 v2: "the ending takes a bit too long and we are still moving") | `tools/endscene.js` WALK (1 s+ of scrolling after the last press; rules.js "ending") |
| Never a full black-screen ending: the last place stays lit and moving under the signature; a dark cover round one lit thing (a monitor, a sign) is black too -- a fade to dark round the focus fades back before the end (HouseAdventure round 20, 2026-12-03) | `tools/endscene.js` BLACK (the view's light in the last 5 s vs the level's, or 60%+ of the last view near black and 25 points over the level; rules.js "ending") |
| The signature: quiet overlay over the last 5 s, top right, no effects; "MADE BY EVGIZ0R" / "GDWorkbench" (no Claude / AI, 2026-12-04) on a dark framed plate (T3, words T4, over the play, every line 0.45+ on screen); a human with a Claude wand | `tools/signature.js` overlay + `plate()` (default in make.js, autobeat); `node tests/signature_text.js` (textcover same-layer / COVERED / SMALL, loosetext LOOSE, with blocks at the sign's height); tests/autobeat.js "quiet sign" |
| Description ends "Made by evgiz0r" + the GDWorkbench note, never Claude / AI (2026-12-04; tests/release_desc.js) | signature.js `describe()` |
| No link in a description: GD shows it as *** (Evgeni 2026-12-01); the welcome site as words "Site: evgiz0r github io GDWorkbench" | signature.js `linkish()`, tests/release_desc.js |
| The end scene holds still behind GD's level complete: every lock to the camera / player that carries it (the room, the win, the signature) lasts 20 s+ past the end, since GD keeps moving there (Evgeni 2026-11-30: "the youwin moves in the end screen") | `tools/endscene.js` DRIFT (rules.js "ending"); signature.js and ballroom.js hold 30 s |

- The run-on after the play keeps the surface the player is on, floor or roof, even with no saved route (Evgeni 2026-12-02: "falling up to the skies"). Check: tools/clickdensity.js FALL.

## 4. Text, HUD and hidden machinery

| rule | check |
|---|---|
| Every word in a level is a designed sign (mounted, plate + frame, one type scale, eases in, out of the play) | `tools/levelsigns.js` (builds them), `tools/loosetext.js` LOOSE (no plate behind the words; rules.js "text") |
| Two words never lie over each other in view, drawn lettering and GD text alike (2027-01-02) | `tools/wordclash.js` CLASH (rules.js "word clash") |
| A sign stays readable for 1.5 s + 0.55 s a word and rides with the camera | levelsigns.js `readHold`, `tools/loosetext.js` SHORT |
| Words sit above their plate's layer (GD sorts z only inside one sprite sheet: plate on B2, words on B1) | `tools/textcover.js` |
| No text under GD's "Attempt N" at the start | rules.js "attempt counter" |
| Hide the machinery: teleports, helper portals, flags never seen (key 135 alone does NOT hide in GD: an alpha-0 fade on their group); reset portals stretched over a room or in the last 6% too (the tower's end gate: "realyl ugly") | `tools/machinery.js` |
| The HUD (lives) sits on the top layer, fixed in a screen corner, always on screen | `tools/hudcheck.js` (OFFSCREEN / DRIFT / CORNER / UNDER on the sim's run; TELEPORT: locked again after every teleport to another height, GD drops it there -- static, the sim's lock follows; rules.js "hud") |
| Anything pinned to the screen (HUD, year sign, end sign) is whole on a 16:10 screen too: within 256 units of the middle at zoom 1; GD keeps the height and shows less at the sides (Evgeni 2026-12-27, laptop) | `tools/hudcheck.js` NARROW; place from `NARROW_HW` (lib/camera.js) |
| Words to read while playing stand by the player (chat boxes, off his coming way and off hazards), never at the top edge (Evgeni 2027-01-02, Claude Slop) | `tests/slop.js` for that level; no general check yet |
| No word in the top 20 units of the view between 140 left and 200 right of the middle (at zoom 0.76): GD's own progress bar and percentage stand there (real GD, Claude Slop, 2027-01-02) | no check yet; look at pictures from real GD |
| The picture holds on a 20:9 phone too: nothing pops up, vanishes or ends within 356 units of the middle at zoom 1; a sheet over the whole view is 1170+ wide (Evgeni 2026-12-27, phone) | `tools/phoneview.js` (rules.js "phone view"); look with `tools/wbshots.js --phone`; `PHONE_HW` in lib/camera.js |
| The way into a flying part forgives a clumsy hand: floor under the gate, walls far off for the first bars, no gravity change before he has settled (Evgeni 2026-12-27: "you still can save yourself") | `tools/gatehand.js` SPIKE over 25% (levels planned with lib/beatplan.js) |
| The HUD never leaves the screen, through doors, teleports and respawns (Evgeni 2026-11-30, tower v10: "never disspaear in this level on a constant place on the screen"; GD drops a camera lock at a teleport of 200+ units, so the HUD relocks at every landing with no fade, and once more just past the start on every attempt) | `tools/hudcheck.js` GAP (rules.js "hud"); lib/lives.js `hudRelock` (tools/lives.js `--hud-relock`) |
| The HUD is static by design: GD's UI trigger (3613) pins it to the screen; no camera locks, no camera pulses (Evgeni 2026-11-30: "yes i want solid static ui", "that we control properly"; GDLM 99 UI lab) | `tools/hudcheck.js` UIOFF / UICORNER / UIWIDE; `tools/deathroute.js` (a GD run that dies after every checkpoint) |
| The HUD is small and in the corner at the level's own zoom; its word and icon never overlap (Evgeni 2026-11-30, tower v8: "too centered ... the face covers the text") | `tools/hudcheck.js` WIDE + CORNER at a steady zoom; lib/lives.js `hudStack` / `hudZoom` |
| No zoom punches or busy camera under a camera-locked HUD (tower v8: "the camera went janky") | `tools/camjank.js` (rules.js "camera") |
| A death that returns to the start costs no life; only a checkpoint respawn does (tower v8: "otherwise the user can just restart") | `tests/lives.js` "start deaths keep every life" (lib/lives.js decL) |
| No camera lock before ~0.8 s (GD parks the camera ~0.65 s on the first attempt) | `tools/earlylock.js`; effects.js lockCamera clamps it |
| Under a start zoom z the park lasts until x 224.5 / z: a HUD locks at x 224.5 / z + 55 or later | `tools/earlylock.js` (zoom-aware), `tools/hudcheck.js` FIRSTCAM |
| After the play the scene settles: short run-out, no beat pulses once the finale lands, a slow breathe stays | no check yet (endscene.js WALK counts the scroll only) |
| Group ids stay at 9999 or under (GD ignores higher ones) | `tools/machinery.js` |
| The first attempt opens without a jump of the view: a black cover over the first 0.9 s when the camera changes or the player teleports then | `tools/startfade.js` (rules.js "start fade") |
| A respawn looks like a normal run at that spot: every lane trigger fires before the respawn teleport (lib/lives.js LANE_SAFE 80, teleports at TP_X 100), so picks, seeks and colours are set | `tools/respawnlook.js` (rules.js "respawn look": LANE RACE, RAW RESPAWN, START FADE) |
| A death with lives gets a small countdown (slow motion, "-1 LIFE 3 2 1"), never an instant reset | rules.js "respawn" (tools/lives.js `--respawn-pause`) |
| No real portal on screen while the player is hidden and a scene draws its own player (Evgeni 2026-11-30, GDLM 90: "i see the portal spam behind me") | `tools/machinery.js` (in rules.js) |
| A wave's entry and its exit have D tiles on the surfaces it can slide on | `tools/wavearm.js`, rules.js "wave D" |
| Signs and HUD stay in GD's safe area (clear of the progress bar and the edges) | rules.js "text" SHORT (safe area); ⚠ the sim's view and GD's camera can still differ |
| Signs never sit on the player's path | rules.js "text" ON PATH (0.4 s+ inside a sign's box) |
| A wave sliding the floor or roof into its exit lives | rules.js "wave slide" (tools/wavearm.js slides) |
| Every door / teleport entry animates as the player goes in | rules.js "door entry" (tools/doorfx.js) |
| The end of a climb / level is a reward to reach (a trophy, a treasure), with a closing line | no check yet (towerdeco trophyFinale) |
| A tower frames every floor the same (each door lands on its room's floor) | rules.js "tower framing" (tools/towercam.js) |
| After a teleport up (or down) a floor the play is framed from the first moment, not after GD's camera has climbed for ~2 s (Evgeni 2026-11-30, tower v10: "the gameplay on the upper and upper towers in the beggining is too hght on the screen") | rules.js "door camera" (`tools/doorcam.js check`: HIGH / LOW in the first 2 s); cure `doorcam.js add` (an offset that shrinks as the camera climbs), towerlab runs it; lives respawns at a door: lib/lives.js `camSnap` |
| A difficulty change shows its face (normal .. demon) beside its sign | no check yet (tools/diffface.js, levelsigns p.icon) |
| A forward teleport (2902) fires every x trigger it jumps over | ⚠ no check yet |
| A monster that takes several hits shows its HP as a bar over its head, never as a sign (Evgeni 2026-11-30, FamilyGuard) | storyfight.js `hits()` builds it; `node tests/storyfight.js` section 4 |

## 5. Layout and gameplay

| rule | check |
|---|---|
| Every click is needed, counted by the fewest that get through a part, not one at a time (Evgeni 2027-01-02, GDLM 143) | tools/leastclicks.js (judge "void clicks") |
| Tight and open in turn, big structures, parts of one mode that play differently, flights that go somewhere, portals that fill the passage (same day) | tools/samey.js (judge) |
| In a narrow flight the next click can put right one that came 45 ms early or late | lib/beatplan.js `saves` (judge "cannot be saved") |
| Every orb is needed, in every mode: no line of 0-2 plain taps gets past it (Evgeni 2026-12-21: two green ball orbs "redundant") | `tools/orbneed.js --all`, needs.js `orbskip`, stepgen `orbNeed`, and once more on the finished piece: `tools/closeways.js` (also closes side ways that kill late) |
| Reverse play and back inside every mode, a gravity portal pair in most sections, waves too (Evgeni 2026-12-21: "a bit more reverse portals and back during all game modes") | `tools/gravplay.js`; brief `design.counts.portal`, section `gen.reverseWave` / `gen.gateKinds` |
| At most ~3 of the same concept in a row inside a section (Evgeni 2026-12-17 on prison escape's ship: "I don't want to have nine of these in a row. Max three of the same concept"). A soft spread, not a hard cap: after ~3 repeats of one idea (a gate, a door column, a jump pattern) the section changes concept, or the part is split into sections that do different things | no check yet |
| The camera never moves a flying band: GD moves a ship / ufo / wave / swing / ball / spider band with the camera offset (1916) and makes it taller with a zoom out (band lab 2026-12-04, knowledge/camera_gd.md). Keep a flying section's offset at 0 or under, ease offsets in only after its portal, and put hidden blocks on the roof of a zoomed-out one | `tools/bandcam.js` (rules.js "band camera") |
| Deco that rides the player's height (a lock to player Y) lets go before the player's next mode change, and its duration counts the warped clock (a time warp slows a trigger's clock too: GDLM 82), never padded for slow motion (HouseAdventure 2026-12-04: the drawn ball fell with the cube at the PC) | `tools/lockfall.js` (rules.js "lock fall") |
| Every mechanic is planned on the way, in the generator's press plan: gravity, mode / speed portals, dash orbs, pads, orbs (Evgeni 2026-12-04: "no way, everything should be planned. just patching with portals/speeds/dashes/pads is practically imossible it has to be on the way. only blockers make sense in 'post' to balance clicks and block some stuff"). The only pass after a section is made is blockers | ⚠ broken today: sectiongen `gravPairs` adds gravity after the piece is made (ship / wave only) and drops it when it no longer clears (GENERATOR_ISSUES) |
| A layout shown to him (a section, a combo, a generated piece, an edit) goes out in THE workbench viewer (`tools/wip.js put`), never a new UI or a picture (Evgeni 2026-12-03: "we have layouts everywhere and we invent some new ui all the time"); WORKBENCH.md | `node tests/workbench_page.js` ⚠ no check that a new page draws no layout of its own |
| A republish or a refresh never wipes what he is working on in a page: a layout edit, the moment and view, marks, notes, the last combo; no page regenerates on load (Evgeni 2026-12-03, for every session: "we never refresh a working on layout forever and ever we will somehow avoid breaking the user working with the ui") | ⚠ no check yet |
| Structures are walls, not floating stacks: a platform the route only touches from one side grows into a wall down to the floor (or up to the roof) when the planned presses still clear (Evgeni 2026-12-12: wall structures "make much cleaner corridors and gameplay") | sectiongen `wallFill` (in make(); `walls: false` / GDLM_WALLS=0 = off) ⚠ no check on a built level |
| Modes vary between sections: never the same mode twice in a row, cube in at most half the sections (Evgeni 2026-11-30 on GDLM 99: "cant have all cube need different modes between sections"); `"sameModes": true` in a brief = off, with a reason | typebuild `varietyFix` (prints "variety:" lines), `node tests/modevariety.js` |
| The opening section is short: at most 6 s or 15% of the level, else cut with its second half in another mode (Evgeni 2026-11-30 on GDLM 99 v2: "the openning cube is a bit too long ( 25% of the level )") | typebuild OPEN_MAX_S / OPEN_SHARE (prints "opening:"), rules.js "start" (long opening) |
| The opening is short: first press within ~1.2 s, the start ramp climbs to the floor the route enters on (Evgeni 2026-11-30: "the start is a bit too long ... cut it by like half") | typebuild START_S + `rampRows`, rules.js "start" (late start past 1.5 s) |
| Presses first, blocks around them; the planned presses alone clear the layout | `tools/gencheck.js`, lib/planreplay.js |
| Generate a bunch, keep the best gameplay: every generator builds several candidates and keeps the highest gameplay score (typebuild 6-9 seeds a section + 3 align passes, towergen up to 8 pieces a floor, autobeat 3-8 seeds by `playScore`) | built in; the seed table prints per run |
| No skips: no press you can leave out, no lazy slide, no secret way around a structure, no holdable "fake cps" staircase | `tools/skippress.js`, `tools/slides.js`, `tools/outside.js`, `tools/holds.js`, `tools/secretways.js` |
| Triples up to hard: 2 full spikes + a small 3rd spike on the floor touching them (size = difficulty knob); few triples; none in labs he plays | gencheck `smallspike`, `tools/floatspikes.js`, `tools/triples.js` (score.js gate) |
| Spikes stand on something | `tools/floatspikes.js` (FLOAT / LOOSE) |
| Edge jumps off platforms get a lip spike; a 1-wide pit is no hazard | sectiongen; gencheck |
| Saws leave a flying player room (easy 45 / normal 40 / hard 30 / harder 24 / insane 18 / extreme 15 units; a UFO 30 more, a whole hop: Evgeni on the tower, 2026-11-30) | `tools/shiproom.js` (rules.js "saw room", judge note "saw too tight", typebuild's join fix, towerlab) |
| A hazard floor / ceiling is closed: no bare cells between its spikes / saws the player can land on and hop along under the gameplay (Evgeni 2026-11-30, tower v10: "not the whole floor/roof is covered in hazard and i could skip through the floor"; the stair path's pit had a saw every other column) | rules.js "spike bed" (`tools/spikebed.js`, beds the route can land on); sectiongen stair path fills its pit |
| Waves never touch a block face; generated as corridors | gencheck (openwave); PHYSICS.md "No slide on a block face" |
| Floating ledges get spikes on the unplayed side | gencheck |
| Use the whole y range in every mode; balanced CPS | `tools/heightspread.js` (judge "height"), `tools/gencps.js`, `tools/tempo.js` |
| Make clear whether the player plays on top of a structure or inside it; no unseen roof | `tools/judge.js` "unseen roof" |
| Gameplay never off GD's view | `tools/inview.js` (judge "off-screen gameplay") |
| The gameplay we generated is in GD's view top to bottom in every mode: the band's floor and roof, the path's own blocks and hazards, the band in the view's middle (Evgeni 2026-11-30: "as a rule we need to see the gameplay we generated top to bottom") | `tools/gdframe.js` HIDDEN / OFFCENTRE (rules.js "framing"), with GD's zoom about the view's bottom and our camera offsets |
| A zoom keeps the play centred: every zoom carries the camera offset -160 (1/z - 1) (GD zooms about the view's bottom); no camera offset held into a banded mode (GD centres the band itself) | `tools/zoomcentre.js` (make.js applies it on every write); typebuild's arrival slide skips banded modes |
| No route through a tight timing where an easier way exists; tier windows held | `tools/windows.js`, `tools/difficulty_route.js`, score.js "timing" |
| Sight-readable: no prejumps; no blind phrases | `tools/sightread.js` |
| Not sparse, not repeated | `tools/density.js`, `tools/repeat.js` (score.js gates) |
| Per-section feel (speed, density, beat-matching) inside a difficulty budget, no twin neighbours | `tools/feel.js` |
| Play changes inside a section, not only at its door: 1-2 gravity / size / speed changes per section on a strong beat (no gravity portals inside a swing), about 4 in 10 mode changes alone; ball / spider mostly short moves mid-screen; ship / wave never resting on a surface; a dash 0.4 s+ with 200 ms+ of room after its release; calm and busy parts that differ; zoomed out part of the time (Evgeni 2026-12-23 on the full Hellgate; 171 real levels in knowledge/levels/play_flow.md). Variety and speed of change from popular levels, not their difficulty | `tools/flowcheck.js` (rules.js "play flow") |
| A section leaves its home mode for other modes and comes back, short visits and longer ones, and holds one special moment (Evgeni 2027-01-01: "changing actual game modes more often, inside sections themselves"); every visit is played: 3+ clicks, entered and left in motion, same place to look at. Not every section the same way: some short with no change, some long with several (Evgeni 2027-01-01: "sections that are shorter and without changes or longer with changes") | `tools/mixplan.js` builds it, `tests/mixplan.js`; measure with `tools/guestmodes.js`; typebuild does not do it yet (GENERATOR_ISSUES.md) |
| A mode change needs no join: the gate hangs in mid-air, in a jump, a fall or a flight, and play goes straight on through it, as with an orb (Evgeni 2027-01-01: "we could literally transition into ships or whatever, mid-air and continue the gameplay. As if as without those joins"). No ledge to stand on before or after; fair to a button held or let go; a ball or spider falling out of it has a roof over its landing | `tools/mixplan.js`; `tests/mixplan.js` (every gate in the air, he does not stand before it); typebuild still makes joins (g278-2io) |
| A route a person would play (taps, not one press held across a table) | `tools/storyloop.js` route gate (holds over 1 s) |
| Every orb is needed: the route takes it and cannot clear without it (Evgeni 2026-11-30, GDLM 90) | `tools/rules.js` "orbs used" (skips.js + skippress.js: the route's own press); `tools/orbneed.js` (no other jump line of 1-3 taps past it); a hand-built scene spec with no planner (story3d) takes `"orbsNeeded": true`: make.js searches the blocking hazards once and keeps them in the spec's sidecar (2026-12-02) |
| **Orbs are planned as gameplay, never added after** (Evgeni 2026-12-02: "orbs are not placed after gameplay is decied, and then adjusted to the orb, it has to planned as part of the gameplay itself, its not a fix or a small patch"): the planner chooses an orb as one of its clicks, with that click's meaning in the mode, and builds the way round it shut as it builds | ⚠ planners: spider and ball first (sectiongen); PR 435's add-then-block `orbClicks` is the old way, to retire |
| Each orb has a meaning per mode: **spider** -- yellow = a jump (or it dies), blue = a ball-style flip; **ball** -- blue in the AIR changes direction and must be clicked to go on (on the ground it does what the ball's own click does: only at the end of a stretch), yellow like the spider's jump; **ufo** -- no plain yellow (it is the ufo's own jump): orbs that change the jump (red, blue, spider orb); **cube** -- orb chains | `knowledge/orb_modes.json` (orbmatrix.js); ⚠ no meaning check yet |
| No orb can be skipped: a skip check always runs (the solver with the orb taken out must fail), and the skip is blocked by the design (the plan's own walls / hazards), not by blockers bolted on afterwards | `tests/orbclicks.js`, rules.js "orbs used" |
| Orb chains (one orb's throw lands on the next), as in the cube orb gameplay (Evgeni 2026-12-02: "we might want to start chaining orbs") | ⚠ not built yet |
| Later: fake orbs that kill if taken, marked (an X) or not (Evgeni 2026-12-02) | ⚠ not built yet |
| Mode and speed changes sit on the beat of the song's own section change (Evgeni 2026-12-23; the full Hellgate had 42 of 48 off) | `tools/beatmarks.js`, brief `exactMarks` (no lead before a big hit, tools/beatshift.js on the finished layout, then the hand's round) |
| No gravity portals in a swing; its line is wide and covers the screen (Evgeni 2026-12-23) | `GEN.smoothswing` gravity off, `swingAmp`, `zoom` |
| Flying sections are made of phrases that differ, with more holds and releases; a wave slides only where a block forces it; one swing portal at a join; an imperfect hand survives every spot (Evgeni 2026-12-23) | `tools/flybench.js` WANT, `tests/flybench.js` |
| In the ship, wave and swing the path itself says when to click: no taps that only keep the player in the air; harder = tighter at the turn, not more clicks (Evgeni 2027-01-02, "fake CPS") | `tools/flybench.js` `own` (16% at most), typebuild seed score, `tools/ratejudge.js` SPAM |

- No stretch without play: a press gap over the tier's cap (normal 1.5 s), an empty section edge over 0.4 s (0.7 before 2026-12-05) or 1.2 s with no click across a join is a hard reject in typebuild; his "could start here" marks are where play is missing, not music cuts (Evgeni 2026-12-02). Check: tools/clickdensity.js GAP / JOIN.
- An upside-down stretch in a mode that does not flip by a click lasts 1.5 s+, or there are no gravity portals at all (Evgeni 2026-12-02: "no need to portal"). Check: rules.js short flip.
- Hazards off the path come in patterns (full, 1-2-3-3-2-1 groups, spike / saw groups in turns), never scatter (Evgeni 2026-12-02). Check: tools/hazpattern.js; built by sectiongen hazPattern.
- No 1-2 cell slits in a floor / ceiling with something behind them (Evgeni 2026-12-02: "wierd gap in structure"). Check: tools/holes.js; filled by typebuild fillSlits.
- The route presses inside its window, never on the late edge (Evgeni 2026-12-02: "solver clicking way too late"). Check: tools/latepress.js.
- Gravity play scales with the tier (Evgeni 2026-12-03: "For harder and higher we would want some kind of gravity play almost every section and as difficulty increases more changes of those until they are must in long insane+ sections; in normal very minimal gravity (portal, blue orb)"): gravity changes per 10 s (gravity portals, blue / green orbs, blue pads) normal 0-1 (an occasional one: GRAV_RATE normal 0.4, about 1 ship / wave piece in 8), hard 0.5-2, harder 1-3.5 (one up-and-back pair in a 6 s section is 3.25), insane 1.5-4, extreme 2-5. Check: tools/gravplay.js. Built for ship and wave pieces: sectiongen `gravPairs` (an upside-down stretch between a G and an N portal wall, the held state turned over there, kept when the replay clears; GRAV_RATE by tier). ⚠ not built for cube / ufo pieces yet: a blue orb alone sends a cube to the sky, so it must come as a pair (flip up onto a ceiling structure, or a flip-back portal) planned with the clicks (GENERATOR_ISSUES g075).
- A path he draws in a sketch is THE route, and floating play is sealed top and bottom by (hidden) kill spikes so GD's ground and the sky can't be played (Evgeni 2026-12-14). Built: lib/sketchfit.js `pathLine` + strict mode (never moves or removes his pieces) and `sealPlay`; SKETCHBOARD.md "Your path is the route". Check: tests/sketchfit.js; no check on built levels yet.
- No flying ride on a bare edge: a ship / wave / UFO slides along a floor or roof only where it is a structure, never GD's own ground or the band's invisible roof (Evgeni 2026-12-03, layout lab 1; g076). Built in every generator (sectiongen `coverRides`, after the plan: a bare ground ride raises the piece a row onto a block floor, a bare roof ride gets a block row over it, D tiles for the wave; kept when the plan still clears). A ride on a structure is fine (Evgeni: "if we gonna ride on the roof, or ground ... there is one"). Checked by `tools/rides.js` (BARE) and gencheck `bareride`. Open: the view shift to keep a new roof row in GD's view (gdframe on the built level).
- One big idea (a turning tower, a mirror turn) at most twice in a level, each time another way; the rest gets related ideas or plain play (Evgeni 2026-12-23). Check: tests/towers.js for the tower, none for other levels yet.
- No invisible hazard in reach of the way, in any part (Evgeni 2026-12-24: "a showstopper"). Check: tools/airhaz.js (rules.js "invisible hazards"; the viewer refuses such a level).

## 6. Deco and look

| rule | check |
|---|---|
| Structures move, solid and clearly visible: pieces travel a real distance on the beat inside the structure's own shape (belts, hammers, doors, pistons, pillars); a dim light breath is not motion (Evgeni 2026-12-21, Hellgate 1:34 v24: "i want solid movements on strcutures") | `tools/structmotion.js`; built by `"dress": "forge"` (tools/forgedeco.js) |
| No plain rectangles popping up between background and structures, and no frame riding the screen (Evgeni 2026-12-21, same level) | never picked: moments.js `PLAIN`, typebuild `FX_OF`; `tests/forgedeco.js` |
| The light changes inside a part, not only between parts: darker, another hue, glowing, back, about every 3-4 bars (Evgeni 2026-12-23: "I like the bit darkening ... could happen even more") | `tools/actdeco.js` `breath`; test `node tests/actdeco.js` |
| In a wave part a surface the wave can slide on and one that kills never look alike (Evgeni 2026-12-23: "not really clear where you can slide or not") | `tools/wavesurf.js`, on by default; test `node tests/actdeco.js` |
- A part of one mode lasts 7 s or more and may run on over a section change; mini or another speed lasts 2.8 s or more; no gravity portal there and back within 3 s (Evgeni 2026-12-23: "2 clicks and then switch"). Built by `tools/longparts.js`; check `tools/playnotes.js` SHORT PART, BACK FORTH.
- Where the song plays the same bars again, a phrase of the gameplay comes back (`tools/songrepeat.py`, longparts `{echo, of}`); no check yet.
- A run on GD's bare ground is not a part: give it its own floor with pits, else `mustplay.js` finds no block for a spike and takes the clicks out.
- What moves inside a structure stays inside its cut-away the whole way (`node tests/actdeco.js`).
| A long song is played in ACTS: each phase of the song has its own play, structure skin, sky and effects, and the level builds to its biggest hit (Evgeni 2026-12-23: "it has a lot of different phases and vibes. And these are not felt at all") | `tools/actdeco.js` acts, brief `dress.acts`; tools/seeplay.js SAME |
| The song's biggest beat gets the level's biggest moment: speed, mode, look and a burst all change on it (same note, 189 s) | brief `dress.bang`; `tools/beatmarks.js` (rules.js "on the music") |
| No growth pulses over the level: deco never scales up and back on the beat as a whole (big groups or many groups together); motion lives on small details, staggered, and light / colour carries the beat (Evgeni 2026-12-13, RGB dream: "no just those grothw pulses on the whole level its very crude and no pattern like"). GD's own music-pulsing objects count too: a scene drawn with them pulses by itself (which ids: DECOART.md, the bgart kit) | `tools/growpulse.js` (rules.js "grow pulse"; trigger trains; native ids once confirmed) |
| Every coin reads as a coin: shiny -- glow, sparkles, a highlight, a bob; a coin a scene hides is drawn by `tools/coinkit.js` (Evgeni 2026-11-30: "all coins should be shiny somehow so its clear") | `tools/coinshine.js` (rules.js "coins") |
| A caught coin reads as collected, never just gone: hop + flash + rays + sparks, a spin, a glint, dissolves upward (`tools/coinkit.js` collect `fx`; Evgeni 2026-11-30: "it just dissapears") | no check yet (coinshine counts drawn coins, not their catch) |
| A press at a portal (tap, hold, nothing, within 0.6 s) may move you, but one tap or release always brings the play back; a clickable-gravity mode (ball / spider / swing) leaving through a gravity column gets a second column past the mode portal (Evgeni 2026-11-30: "depends what i clicked in the portal") | `tools/portalpress.js` (rules.js "portal press") |
| A coin is a choice off the main route (skip a pad, catch things, a flip nobody needs); the main route takes none, one route takes them all | `tools/coinroute.js` |
| A coin is a choice you can see: the coin is in GD's view where its way leaves the main route, and the normal way misses it (Evgeni 2026-11-30: "its not sightreadable coin", "if you just go normal way you miss the coin") | `tools/coinview.js` (rules.js "coin view") |
| GD counts a level's coins: the record carries k64 = the user coin count (GD's editor writes it; we must too) | `tools/coincount.js` |
| One world top to bottom: never GD's default ground beside designed structures, no sky seam or sky ending mid-view | `tools/bgseam.js` (rules.js "background") |
| Structures read clearly from everything else: dark bodies, the light in the edges (a white-hot outline + nested inlines of the hue), strong inner patterns; spikes / saws in the same nested neon (Evgeni 2026-12-12, 4 reference pictures; MINIMAL.md "v4") | ⚠ no check yet (`tools/blockpattern.js` catches faint dressing only) |
| Every structure is cut out from the background: a dark rim just outside its outline and a soft drop shadow (down right), on every dressed level (Evgeni 2026-12-12, top-level references: "the outline + small shadows, or clearer edges") | structdeco `separation` (on by default; `false` = off) ⚠ no check that a dressed structure has its rim |
| Ship and UFO show their general path: faint chevrons along the route, behind the player, never in the wave (Evgeni 2026-12-12: "ship/ufo can show a general 'path' ... the wave is usually obvious") | `tools/patharrows.js` (rules.js "path arrows") |
| Glow and outlines never draw over the player: a bloom outside a structure goes on B1 (behind the player), anything on T1-T4 stays inside the structure (Evgeni 2026-12-12: "it hides the player") | `tools/overplayer.js` (rules.js "deco over player") |
| Something moves on the structures too, not only in the background (a shine sweep, beat flares, parts that build in / fall away) | `tools/alive.js` (rules.js "alive": skin, hazards, still, moves against 105 popular levels), `tools/structmotion.js` |
| The level answers the player in small ways (a landing dips the platform, an orb hit throws a flare, a thin soft streak), and hazards light up as the player comes; never a box of light behind the player (Evgeni 2026-12-23: "too crude"; knowledge/levels/popular_effects.md) | built by `tools/fxkit.js`; `tools/alive.js` player; ⚠ taste: no check yet |
| The next target is marked before a dash, a blind drop or a far platform (Evgeni 2026-12-23: "we don't see where we need to dash") | built by `tools/fxkit.js` pathMarks; ⚠ no check yet |
| The background is calm and of a piece with the rest: one family of shapes, few kinds, nothing that reads as gameplay or platforms (Evgeni 2026-12-12: "too random and messy ... not to mix too much stuff") | ⚠ no check yet |
| No GD default ground in a designed level: hide it (options 2899) and draw a floor in the level's style (Evgeni 2026-12-12: "this default thing is really meh") | `tools/bgseam.js` GROUND |
| Deco reads as one place: one background range and hue, sections shift colours a rung at a time; blocks lighter than the ground | tests/hellsky.js (channel clash) ⚠ no check for value jumps between sections |
| One palette per level (one hue family + one accent), sections take subsets | `tools/palettecheck.js built` (report.js "Colour") |
| No green / teal beside olive, mustard or brown ("mud"; dark ones are fine; soft, partly taste; Evgeni 2026-11-30) | `tools/palettecheck.js` rule `mud` (report.js "Colour"); levelPalette steps the accent off it |
| Clear contrast by role: blocks vs sky, hazards vs path, nothing drawn white by accident | `tools/roles.js`, `tools/contrast.js`, `tools/channels.js` (score.js gates) |
| Hazards stand out (own hot hue), dressed as designed pieces; glow capped to the block | `tools/spikedesign.js check`, `tools/decotaste.js score` |
| Structure deco geometry: no merges, wedges, bare blocks | `tools/decogeom.js`, `tools/joints.js` |
| Energy (glow, pulses) only where he asks for it (Hellgate, tower); elsewhere calm, one calm effect per section, no flashes | ⚠ no check yet (decotaste judges looks, not the brief) |
| Fill empty space with soft, small, low-contrast deco, off the path | `tools/density.js` (gameplay only) ⚠ no check for empty view in deco |
| Creatures move by the level's objects, never tied to the player's height (GDLM 95 v2's family hopped in the air with every jump) | `tools/grounded.js check` (12+ objects; report.js "floating creature", rules.js "grounded") |
| A threat in the air that comes in from off screen is marked at the edge first, so the player can aim (GDLM 95's wraiths) | `tools/entrymark.js` (rules.js "entry marks") |
| A jump mark points into a block, always from the same distance: centred on the block the jump goes off (the last block of a run), 30 units from its face, never into the air; no mark with no block (Evgeni 2026-11-30) | decorate.js targetIssues (rules.js "indicator target", `tools/indicators.js`) |
| A background piece that moves (locked to the view, moved by triggers) has a z layer of its own: never the layer of static deco it passes over, or GD flips their order (GDLM 95 v3's moon over the trees) | `tools/depthflip.js` (rules.js "depth flip") |
| Every creature is seen: in view, not covered, contrast 1.6+, never cut away | `tools/actorview.js` (report.js "hidden / missing creature") |
| No pop-ins: deco never flashes or jumps on screen | `tools/popin.js` |
| One board: the block light pattern runs over every block as if the whole view were bricks, floating blocks carry their cell of it, always running (off cells at 0.3, no dark gap between patterns) (Evgeni 2026-12-02) | `tools/islandmotion.js` BARE + DIM (under a quarter of the blocks in view lit, 2026-12-03) (rules.js "island motion"); decochunk.js texfx |
| 3D blocks get 3D spikes and saws (swept back by the block depth); 2D blocks nice 2D ones (Evgeni 2026-12-03) | `tools/hazard3d.js` FLAT (rules.js "hazard 3d"); spikedesign.js prism / disc via structdeco.js; sad 2D spikes: no check yet |
| Non-hazard deco weaker than the hazards: no bright spike-shaped deco beside a hazard; spikes lit as strongly as the structures; 3D spikes are pyramids with marked edges (Evgeni 2026-12-03) | `tools/hazdecoy.js` DECOY / WEAK (rules.js "hazard decoy") |
| Hazards in their own colours, never the structure palette: black bodies with a white-hot rim and a glow opposite the structures' hue (the default since Evgeni's pick 2026-12-11, `spec.contrast`); nothing else near-black or white-hot: no black towers, no white-hot fountains, sky ranges lifted; the background is one screen-wide board lit by the structures' pattern in sweeping bands every half beat (Evgeni 2026-12-11) | `tools/hazcontrast.js` BLEND / LOOKALIKE / HOT (rules.js "hazard contrast") |
| No edge light on an edge that rests on the ground: no lit line cut across structures (Evgeni 2026-12-03) | `tools/edgeglow.js` GROUND (rules.js "edge glow") |
| A prop (panel, game, set piece) comes in when it is needed and plays at once: nothing slid into view waits 2.5 s+ for its first move (GDLM 93's tetris) | `tools/idleprop.js` (rules.js "idle prop") |
| Every play block in a designed level is designed: no run of plain GD grid blocks (GDLM 93's cliff, the deco clipped off it) | `tools/bareblocks.js` (rules.js "bare blocks") |
| Moving light glides, never blinks; no straight stripes by default; no sweep at the level's first moment | `tools/fxsnap.js` (report) ⚠ no gate |
| An off-grid block (timing-knob nudge) is dressed whole, on its own grid | `tools/decogeom.js` HALF |
| A section's look never spills into the next section's blocks at a cut | structdeco seam filter; `tools/joints.js` sheet ⚠ no check for non-structure pieces |
| A spike on a structure sits behind its body (B1): only its outside shows | `tools/hazlayer.js` (rules.js "hazard layer") |
| The background never reads as a hole in the ground: no near-black ridge over the floor's lit line | `tools/floorpit.js` (rules.js "floor pit") |
| Portals, orbs and pads draw over every block and deco piece | `tools/playtop.js` (rules.js "play on top"; make.js lifts them) |
| ...except the machinery a scene hides: a real orb / pad / portal behind a 3D stand-in is never drawn (an alpha-0 group from the first tick), never lifted over the cover (Evgeni 2026-12-03, HouseAdventure: "some yellow pad not hidden just flashing") | `tools/playtop.js` throughCover (rules.js "machinery shows"); depth3d hides its real orbs / pads; playtop skips never-drawn objects |
| Looks change on the phrases (every 4 or 2 bars), each cut off the structures | typebuild brief `"sectionLook": {"change": "new", "every": 4}`; sectionlook.subsections ⚠ no check |
| Words are never cut: nothing drawn over a text, including the panel it rides in (GDLM 93's pong net through BORING) | `tools/textcover.js` COVERED (panel mates too), LETTERS |
| The backdrop stays quiet behind the play | `tools/visualjudge.js` (warnings) |
| A real level has the showcase's effects: every section of a section-look plan gets its world's bundle (light, world extras, block motion, a world sky) like the looks page, not one item and a fill (Evgeni 2026-12-01: "why the deco is so dim, no effects like i saw in the deco") | tools/sectionlook.js plan `worlds` (tests/sectionlook.js) ⚠ no check that compares a built frame with its look's showcase |
| Block dressing reads as dressed: a texture whose lightness spreads 6+ L* over a block; each material's texture colour 20+ L* off its body (Evgeni 2026-12-01, ThumperJumper v3: "many blocks with no deco") | `tools/blockpattern.js` (rules.js "block pattern"); tests/sectionlook.js materials |
| Grey ash / pale bone only in calm (dim) sections, warm materials elsewhere | sectionlook `offPalette` (rules.js "off palette") |
| A structure keeps one look end to end, or changes it under a designed pillar / trim built from both looks (shaft, rims, glowing core, studs, capital, base) (Evgeni 2026-12-01: "Pillar or trim", "something fittin the deco") | structdeco seam pillar; `tools/blockpattern.js --seams` (rules.js "raw seam": a seam = different channels on the two sides, there a second before and after; gradient strips 1293 read as fades) |
| Nothing is added after the deco pass: every fix-up step (lastfix, deadend, slide blockers, slope saws, roof patches, the timing knob's nudged blocks) runs before the dresser, or calls it on what it adds (Evgeni 2026-12-01: "its always related to groups and layers?") | rules.js "dark slot", "bare blocks", "bare hazards" ⚠ no check of the pass order itself |
| Every dressed spike / saw has a part IN FRONT of its body: GD draws a spike's body black and a saw's opaque, so a design all behind (glow, halo) shows a plain rim (Evgeni 2026-12-01 on ThroughHell v5.17: "still many naked spikes") | spikedesign.js `dress()` adds the inner spike / lit wheel when a design has none; `node tools/spikedesign.js check <level>` ("no front part"), tools/spiketop.js |
| Every level sets Obj (1004) and every other default colour channel its objects draw on, per section look -- never GD's default white (TowerOfSkill 2026-12-01: designed spikes drew white rims, Obj never set) | make.js `objColour` defaults to "auto" (structdeco turns it per section; "white" = keep GD's); `tools/basecolour.js` checks each object's default channel where it stands, colour triggers included (rules.js "base colour") |
| Play blocks stay on the 30-unit grid; a tool that tunes timing moves only spikes and saws (Hellgate 2026-12-01: the timing knob nudged 11 single blocks, which lost their design) | sectiongen `tuneWindows` (hazards only); `tools/offgrid.js` (rules.js "off grid") |
| Checks judge by GD's draw order (z layer, then z order, blending under plain, GD's own black block body at T1 order 0), not the viewer's; GD-verified lab facts win | `tools/blockpattern.js` (block pattern, dark slot, raw seam), playtop, hazlayer, blendlayer |
| No structure design hangs over air: fixer blocks wear their neighbour's design cut to their own cell (2026-12-20, GDLM 120) | tools/decoair.js, dressblock.js clips |
| Spikes sit fully on their structure: one over an edge is made smaller, flush with the border (Evgeni 2026-12-12) | tools/spikeedge.js, make.js fixes on write |
| A structure's outline and inlines are unbroken lines round the whole structure, through slopes, steps and corners; an inline too deep for a thin part is dropped round that whole structure, never cut (Evgeni 2026-12-12) | tools/outline.js, rules.js "outline joins" |
| Structures change per section beyond colour: a world (pattern + soft motion inside) per section (Evgeni 2026-12-12) | no check yet (minimal.js WORLDS builds it) |
| Background lights never read as orbs / saws: soft, dim, no white heart (Evgeni 2026-12-12) | no check yet |

- Saws clear blocks AND slopes (Evgeni 2026-12-02: "saw merged into the structure"). Check: tools/sawblock.js.
- No hazard right where a slope ends (its crest or its foot, 2 columns): the slope's launch throws the player into it, "you instant die whatever you do" (Evgeni 2026-12-12). Built: sectiongen's slope-trap pass, typebuild's jump-in spike needs 2 flat take-off columns. Check: tools/slopetrap.js (route: CREST / TRAP; `--maps` every built map), rules.js slope trap.
- Deco never switches off in view: a piece's build-in happens ahead of the view and its fall-away behind it, by its real width; strips wider than a chunk stay (Evgeni 2026-12-12: "a lot of the deco keeps turning off"). Check: tools/popin.js VANISH.
- No plain square wider or taller than 150 units (GD culls by the centre: prison v4's walls blinked out behind the player, Evgeni 2026-12-15 "the deco starts cutting behind me"). Check: rules.js "wide pieces"; the writer cuts them (tools/widesplit.js).
- Patterns inside structures are even (one 2-block lattice), a full block clear of the outline, big enough to read (Evgeni 2026-12-12: "not evenly spread, the hit the outline. their effect is small"). Check: tools/patcheck.js, rules.js pattern edge.
- No hazard sealed inside a structure: a hazard pocket closed in by blocks on every side is filled with block (Evgeni 2026-12-12: "weird spikes inside nowhere"). Check: tools/sealedhaz.js (maps); typebuild fills them.
- A structure's patterns sit centred in it: each structure's motif rows centred on its inner height, each row's motifs centred on their run (Evgeni 2026-12-12: "the + are uneven"). Check: tools/patcheck.js OFFCENTRE, rules.js pattern edge.
- A structure standing on the floor is one structure with it: the floor joins the outline union, so slope and step lines nest through the foot instead of crossing the floor's lines; and a structure's drawing moves as one (never the body without its lines) (Evgeni 2026-12-12: "the purple structures seem unconnected"). Check: tools/splitmove.js SPLIT, rules.js split move; tools/outline.js line ends.
- The structures move as much as the background deco: a visible change (colour 90+ apart, alpha 0.35+) across at least half their deco in every 3 s -- minimal.js's colour wave (a hue band through the main inline every 2 beats) (Evgeni 2026-12-12: "some color passing by ... feels much slower than the deco"). Check: tools/structmotion.js DULL, rules.js structure motion.
- Ground a wave may slide on (D blocks) is marked with a dashed line in the indicator colour (Evgeni 2026-12-02). No check yet.

- Spikes and saws move like the structures: glow in the hazard's own shape (no round disc), a turning heart flashing light / deep in the section's hue on the beats (Evgeni 2026-12-12). Check: no check yet.
- A slope boxed in by blocks is drawn as a block, never a triangle hole inside a structure (Evgeni 2026-12-12). Check: tools/outline.js boxedSlopes, applied by minimal.js.
- A drawn spike stands square on its surface, also on a slope: `thorn()` in tools/brush.js (Evgeni 2026-12-23). Check: tools/slopespike.js for GD's spikes, none for drawn ones yet.

## 7. 3D / drawn scenes

| rule | check |
|---|---|
| **A view of the gameplay is designed only with what GD can do, and is checked in GD early** (Evgeni 2026-12-04, Snow Games 3D: "when we start implementing views of the gameplay itself lets try to make stuff we know are doable and transferable to gd"; the editor's top view was smooth, its GD copy was not: a camera tilt GD can only start at ~0.8 s, the skier drawn high and GD's band camera, bare GD background past the drawn snow, skis turned in steps). Before drawing a view in the editor / viewer, list the GD pieces it needs (camera triggers and their first-attempt limits, locks, rotations, what GD draws past the deco) and draw only those; a view no GD piece can make is not offered | ⚠ no check yet (knowledge/camera_gd.md, EFFECTS.md for what GD's camera can do) |
| **One frame for every line of a gameplay view** (Evgeni 2026-12-04, Snow Games GD view: "the lines of the objects have to match the lines of the field, otherwise it looks janky", "the 3d all have to be aligned properly in this scheme"): the field's lines (stripes, lane edges, fences) and every object's (walls, sliders, gates, poles) run along the same two axes, height drawn the same way for all, each object drawn ON its hitbox (no lit top or rail hanging past it); borders are fences, see-through, not bands | ⚠ no check yet (lib/snow3d.js gdView, tools/snowgd.js) |
| **Heights straight up the screen, only the ground tilted** (Evgeni 2026-12-04, Snow Games: "the Z in the objects has to be parallel to the screen, only the x/y are somewhat tilted ... if all is tilted is like tilted 2d") | every upright piece (posts, poles, walls, gates, the skier) stands along the world vector h (-sin t, cos t) under a camera tilt t: lifted flat pieces move by it, upright ones are turned back by t about their base (lib/snow3d.js gdView `upr`/`rz`, tools/snowgd.js `UP`/`LIFT`). GD cannot shear the ground, so the across-lane lines tilt by the same t: at 6 deg a gate reads as a thin bar, at ~20 deg as a gate but too little is seen ahead; 10 deg is the pick (Evgeni 2026-12-04) | no check yet |
| **Nearer covers farther: depth by ground y** (Evgeni 2026-12-04, Snow Games: "the flag is behind them, cannot be on top. every item down hides the item below (or sees through)"; "it looks like it has no sides, and the front have no legs") | in a tilted 3D view every piece standing on the ground is drawn far to near by its ground y (lib/snow3d.js gdView sorts a draw list; tools/snowgd.js `DZ(y, k)` turns it into GD z orders), so a nearer wall shows the flag behind it through its see-through face, never under it; box walls stand on legs (posts to the snow, the face raised), the near side is a shaded face, walls and slide faces ~45% see-through | no check yet |
| Coherent views: path goes right on screen, under the angle limit, view follows the climb, stays on the table | `tools/depth3d.js check` rules 2, 3, 6 |
| Never hide gameplay: big props stand behind the path, never over the cube, its arc or the next 2 s | depth3d rule 11 |
| A drawn screen / hole shows the whole playable band plus a margin | ⚠ no check yet |
| Clear death visibility: a death burst at the drawn avatar's spot, the killer flashing | `tools/deathvis.js` NODEATH (hidden player with play and no on-death 1812 burst; rules.js "death") ⚠ partial: the burst's spot and the killer's flash are not checked |
| A later scene placed in the world stays hidden until its cut | ⚠ no check yet (storyloop frames only) |
| Tower rooms are sealed boxes: you can't fly off or see the next room early | `tools/towergen.js check` (+ arrival) |
| A drawn character's part moves away, never fades out alone (the TV cat's arm folds into the body) | no check yet |
| Where the drawn ball crosses a prop, the nearer one is drawn on top (a ball behind a floor thing is covered by it, never drawn across it) | tools/ballroom.js build `merge:` (FAIL) |
| A player drawn as hidden behind a prop is FULLY covered: no cap over its top (Evgeni 2026-12-02, HouseAdventure's sofa) | tools/ballroom.js sofa: back height from the lane's top ball + margin, `sofa:` FAIL note ⚠ only the sofa; other covers not checked |
| A drawn orb (any stand-in: a bubble ...) reads as jumpable: a halo in the orb's own colour (Evgeni 2026-12-02: "add some yellow glow ... so its clear those are jumpable") | ⚠ no check yet (depththeme kitchen orb has it) |
| Drawn user coins are silver, as GD shows verified user coins (gold = main levels' secret coins) | tools/coinkit.js default palette ⚠ no check |
| A creature that runs faces the way it runs | ⚠ no check yet |
| The ending's focal thing is centred before a zoom in (a zoom grows any off-centre) and the win shows inside it before GD's level complete | `tools/focuscentre.js <level> --group <g>` (OFFCENTRE past 8% of the half view; ballroom prints the group) ⚠ the win's timing: ballroom WARN only |
| A drawn helper (a hand, a person) is on screen only while it acts: it comes in just before, acts, and leaves (Evgeni 2026-12-04: the remote hand "stays there forever") | ⚠ no check yet (tools/idleprop.js only flags props that slid in) |
| A scene on screen never moves with a camera move it does not mean: across a cut the new scene rides the camera's glide (Evgeni 2026-12-04: the ball "teleporting between bottom to top" out of the TV) | ⚠ no check yet (ballroom yHold builds it) |
| Furniture is whole (a table has four legs) and a table is dressed as people use it (a family meal: settings in rows, shared dishes in the middle, bottles), walls carry varied things (medals, shelves with flowers) | depthprops `meal`, `wallKinds` ⚠ no check |
| A round thing on a 3D floor is a shaded sphere with its shadow along the floor, not a flat spinning icon | no check yet |
| Ball / spider moves mix short and long flips, near the officials (ball median ~2.3 rows, spider ~4.1) | gencheck `flipmix`, tools/flipsizes.js |

## 8. Playbook: making a release level

The loop each release level follows. Steps and tools are the ones that exist today; BUILDING.md has the detail.

1. **Brief.** Song (a Creative Commons one from `knowledge/free_songs.md` for a public level), the part of it, tier, the
   story / vibe, and which energy he asked for. Write `briefs/NN_name.types.json` (or a builder like story3d / towerlab).
   Add the level to `knowledge/release_levels.json` (the release page).
2. **Intake: the user steers first** (INTAKE.md; Evgeni 2026-11-30: "lets suggest the user to say where he thinks the
   transitions and events should happen ... asking what color palette, suggesting the design"). `node tools/intake.js new
   <key> --song <id> [--from s --to s]` + `preview <key>` + `page`, republish the intake page
   (`link:intake`) and ask him for: his song marks (transitions, releases, breaks,
   events), the palette, the look. Then `pull` (ArtifactData list `intake`) and `brief <key> --out briefs/NN.types.json`:
   his marks are the cuts (`marksOnly`), his events become moments, his palette and look go in. With no answers, our own
   cutter and palette are the fallback; say so.
   **2b. Say how long it takes** (Evgeni 2026-12-01: "whenever the user asks for a task or a level ... lets also say how long
   the process will take, after suggesting the music breakdowns, the gamemodes, difficulty, style"): with the proposal
   (cuts, modes, tier, look), give the time per stage -- layout, solve + deco, fix passes, checks + pictures, a picked look's
   dressing -- and the whole, from `node tools/eta.js intake <key>` (or `--secs S --sections N --modes a,b [--warm] [--look
   section|chunk]`), each with its basis; "not measured" where no build measured it, never a guess. Say it again when he
   changes a choice; the intake page's ④ shows it live. Every `typebuild --run` adds its own row to
   `knowledge/timings/builds.jsonl`, so the estimate sharpens with each build; when a build lands 2x off, say so and why.
3. **Song cuts.** `node tools/impacts.js` / `tools/sections.js <song>` -> `node tools/songplan.js <song>` (sections on
   4-bar phrases, a mode per section) -> `node tools/feel.js <song> --tier T` (speed, density per section).
   Check the cuts on the cuts page (`tools/cutcompare.js`) when unsure.
4. **Layout.** `node tools/typebuild.js briefs/NN.types.json --run --jobs 4` (sections generated presses first, checked
   alone, joined, seeded solve). It is playable the moment it exists: `wip.js put` + the stages show it in the viewer.
   **4b. Change one section, rebuild only it** (Evgeni: "any section swapped between fixed entry and exit points, rebuilding
   only that piece"): `node tools/typebuild.js briefs/NN.types.json --run --jobs 4 --section 3[,5] [--seed N]` -- the other
   sections keep the last build's seeds (byte-identical outside the named one), make re-solves from the change, the fixers
   and rerolls touch only the named sections. This is the default for any later change to a built level; a whole rebuild only
   when the brief's cuts or the list of sections change. ETA: `node tools/eta.js --secs S --section` (short Hellgate: 3.8 min).
5. **Gameplay checks.** `node tools/rules.js <level>`, `node tools/score.js <level>` (every gate), `node tools/report.js
   <level>` (the judge card). Fix by the generator, never a spot fix.
6. **Deco.** make.js's structure deco pass (palette, design per section, holders, block lights), the theme / scene,
   effects on the music, the signature. Then `tools/bgseam.js`, `tools/actorview.js`, `tools/popin.js`,
   `tools/decogeom.js`, `tools/textcover.js`, `tools/machinery.js`, `tools/visualjudge.js shots --sections`; what the player
   sees: `tools/endscene.js`, `tools/loosetext.js`, `tools/beatearly.js`, `tools/hudcheck.js`, `tools/deathvis.js` (all in
   `node tools/rules.js <level>`).
7. **Self-iterate off GD.** Render, judge, fix, repeat (viewer video / `tools/storyloop.js` sheets) until it holds up.
8. **Viewer first.** `node tools/wip.js put <level> --session <name> --note "..."` + the ArtifactData call; the level
   page; send him the link (`node tools/link.js <level> --zoom 0.5 --beats --md`) and name what to look at.
9. **GD.** Only on his "install": `node tools/install.js <level>` (latest from main). Labs for unsure mechanics:
   `probe.js play file:` (ask first), then `tools/labsummary.js`.
10. **Feedback -> check (AUTO-CATCH).** For each note: name the family, add one line to `knowledge/checklist.md` and a row
   here, add or tighten the check that should have caught it, sweep every level, fix the generator. Reply with the rule and
   what else the sweep found. A note no tool can catch yet gets "⚠ no check yet" here.
11. **Retro.** A line in BUILDS.md (what took time, what broke), measured times into CLAUDE.md's table, the release page
    updated.

- No dead time in a climb: gaps over 2.2 s in a floor, 2.8 s through a door, 1.6 s before a door regenerate the floor (tools/towergen.js); rules.js "transition length".
- Counters (floor N/M) live in the HUD panel, not as signs: lib/lives.js hudLabels / hudIcon; check: rules.js "text" (BAREPLATE, ON PATH).
- Deco changes between sections, inside the song's theme, with contrast kept (2026-11-30): tools/sectionlook.js (subtle / medium / bold / new); Materials (2026-11-30, "complete different texture on the blocks"): in "new" each section its own block material (forge, bone, obsidian, ash, magma: palette, design, 3D, light style, block effect), the floor and Obj (spikes, saws) colour change with it; the level stays mostly in its theme colours (hell: orange / red / yellow); calm sections dim (darker sky, a dark material: obsidian / ash; at most a third); only a SHORT playful section (groove / ride / entry, no longer than the median section) may leave the theme ("away" material, hell -> teal jade; Evgeni 2026-11-30: "in the small playful sections, we can do some nonhellish colors. but all the level is mostly orange/red/yellow, and dark at times"). no check yet for sections that look alike.
- A look is a whole world: blocks, spikes, saws, holders, props, effects, sky and the background scene together (tools/hellsky.js SCENES); two looks meeting on one structure get a forged joint (structdeco). No block floats: holders run behind hazards (tools/connect.js). Outlines go round the whole piece. Blending glow is scaled down over a bright sky. Checks: tests/connect.js; the rest no check yet.
- Each deco family keeps its layer (2026-11-30): knowledge/layers.md; check: tools/sheetorder.js, tools/blendlayer.js (rules.js).

- **Every level is built from swappable sections between fixed seams** (Evgeni 2026-11-30: "we always want to construct a level in a way so its easy to swap a section from fixed places. so we dont waste too much time on iterating everything"; joins "should be just free by design"): typebuild `brief.corridors: true` -- each piece starts and ends in a short closed lane, the next piece starts in a lane at the row the last one ends (a 45-degree step of up to 4 rows when they differ), the portal at the seam, no join columns, no align passes; each build writes `<spec>.seams.json` and the next build holds every section's way out to it, so a swapped section ends where the old one did and every piece after it comes from the cache. Deco and renders follow the same rule (only the changed piece is redone). Check: no check yet (typebuild logs "no lane join, the old join" where a seam falls back).
- **A tower floor is a layout between a fixed entrance and a fixed exit** (Evgeni 2026-11-30: "the whole point of the tower is to easily iterate and swap", "its just entrace and exit", "as a rule"): each floor enters on its room's floor and leaves by the door at the far end; its layout depends only on its own plan (modes, tier, pace, seed) and its slot's song part. `towerlab.js --side faces --reroll 2:7` (a new layout in floor 2) or `--layouts a+b+c,d+e+f` rebuilds that floor alone, the rest from the cache: measured 3.4 min for a whole 2-floor tower with one floor new (towergen tbFloor "THE DOOR CONTRACT"). No check: a test would rebuild a tower.

## Where we are weak (2026-12-23)

- After every build, `node tools/gaps.js round <level>`: every measure at once, a ranked list in GAPS.md, better or worse than the round before. Fix the top rows where they come from (generator, deco pass), not on the one level.
- A click must matter: leaving it out, holding or tapping wildly ends the run soon (tools/awkward.js `ignore`, `useless`, `free`; rules.js "awkward").
- Never a landing the player has to predict: no raised block behind a spike and a gap (tools/awkward.js `trap`), no hazard within 0.45 s of a slope's end (`rush`), no leap of 3+ rows down on to the first blocks of the next place (`drop`).
- Whatever moves, turns or teleports, the player sees beforehand where play goes on and whether to jump: the next floor in place and drawn before they leave the last one, no needed click within 0.7 s after a turn (tools/awkward.js `lost`).
- A flown part keeps its floor and its roof all the way, joins and grace included (tools/awkward.js `pit`), and no careless hand gets out over or under the picture (`out`).
- No structure without lines inside or motion on it for a whole part (tools/dull.js).
- The play is told from the picture at a glance (Evgeni 2026-12-23, Canvas Run): the background never in a structure's colour, few shapes in it, nothing round of an orb's size; tools/readplay.js (rules.js "read the play").
- One sign for "stand here", one for "kills", one for "jump here" through the whole level, and both walls of a flown part in one colour (same notes). ⚠ no check yet.
- A gate is a full-height line that is where its hitbox is and fills the passage; places turn into each other by a wipe, not through a drawn frame; tools/portalpass.js for the filling, ⚠ no check yet for the look.
- From the live play test of the turning tower (Evgeni 2026-12-27): jump marks off by default; a split's two ways equally hard and both in view; no roof begins over a gate where a flight ends; gates stand on the ledge; spikes, rails and ledges take the section's own shape. Details and checks: the last lines of `knowledge/checklist.md`.
- **What he lands on is drawn, and drawn before he jumps** (Evgeni 2026-12-27, Clean Slate at 54 s: two solid platforms were never drawn, and no check said so): tools/airfloor.js (rules.js "unseen floors"). Where he is thrown (a tower's next floor, a turn) the way is marked and the landing lit before he steps on what throws him.
- **A dash orb says click me, and hold** (same day): as big as he is, a ring that closes on it to the moment of the press, a HOLD key, arrows down the way it flies to a stop where it ends (tools/desktoplook.js `T.dash`). ⚠ no check yet.
- **One gag is not repeated the whole level** (same day, "let's not always close"): what happens to things behind him comes from a list (`T.close(p, s, g, kinds)`), and what lies behind the walls of flown parts goes too once he is past (`T.behind`); the edge that kills never moves with it (GD pictures, same day). ⚠ no check yet.
- **A gate's picture stands on the floor he runs on and ends under what hangs over it** (same day). ⚠ no check yet for drawn gates.
- **Nothing drawn or written twice in a level** (Evgeni 2026-12-27, Clean Slate): window contents, names, icons, comments and spikes from a book that hands each out once (tools/gdsketch.js; the build prints SAID TWICE). A throw or a pad that turns him shows what does it, with nothing in the killing colour on the way. ⚠ no check yet for the second half.
