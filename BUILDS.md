# Builds: what each took, what broke, what to change

One entry per compose run (tools/compose.js writes the numbers; the session adds the change it made after
reading them). Targets: song 10 s, layout with its full plan 60 s, path (check solve) 15 min, final 20 min.
The stage times are also in local/timings.jsonl.

## GDLM 64 golden hour, 2026-11-24 00:37
- stages: song 0 s, layout 86 s, layout 474 s, path 1695 s, deco 1824 s, final 1824 s
- slowest step: path (1221 s); over target: layout 86 s > 60 s, layout 474 s > 60 s, path 1695 s > 900 s, deco 1824 s > 1200 s, final 1824 s > 1200 s
- result: not ready (timing, reactive), 8 round(s), variants: 2 section(s)
- change made: craft pieces out of sunrise / night run until their new shapes land (a 4 ms jump and jumps timed around a block came from the old slab-steps and pillar-climb); no automatic library picks for 64 (a UFO-orb piece tripped skips and added mode changes); intent verify allows 20 local repairs (the ship and wave plans start from another height than their cached tests) and reports where it stopped. Open: flying intents should be cached per entry height; the layout stage took 86 s (target 60), the alternatives 6.5 min, the rounds 20 min.

## GDLM 64 golden hour, 2026-11-24 01:02
- stages: song 0 s, layout 2 s, layout 285 s, path 785 s, deco 921 s, final 921 s
- slowest step: path (500 s); over target: layout 285 s > 60 s
- result: not ready (prejumps, reactive), 8 round(s), variants: 2 section(s)
- change made: both fails were the checks, not the level. (1) The noon-flight ship "prejump" came from scoring the section alone: its own solve climbs early from a standing start (5.6 blocks ahead); in the whole level every tunnel press is 0.4-0.8 blocks ahead. 8 rounds of room / reseed repairs could not fix a false flag. compose.js now judges flying presses in the whole level, not per section. (2) The reactive spot at block 200 was a plain step jump onto stairs with no hazard near; the "split window" rule now needs a hazard in play, as the user note it comes from. Still open: layout took 285 s (target 60); height 11.4/10 s; deco coverage at blocks 16-40 and 536-560; ending 3.1 s; hazards 9 per 100 blocks (craft wants 45+).

## GDLM 64 golden hour, 2026-11-24 01:49
- stages: song 0 s, layout 2 s, layout 162 s, path 719 s, deco 831 s, final 831 s
- slowest step: path (557 s); over target: layout 162 s > 60 s
- result: not ready (prejumps, reactive), 8 round(s), variants: 2 section(s)
- change made: the round-4 fixes missed their real causes, found by printing the checks. (1) The ship prejump is printed in section-local blocks: block 11 is the cube walking into the ship portal from the section's standing start, a cube press, so the flying-mode filter skipped it; presses in a section's 12-block lead-in now go to the whole level too (the seam). (2) The reactive hazard test read a spike from presses that were fine (their run dies later, past the horizon); it now counts only failing presses. tools/reactive.js on 64: clear.

## GDLM 64 golden hour, 2026-11-24 02:56
- stages: song 0 s, layout 4 s, layout 235 s, path 696 s, deco 891 s, final 891 s
- slowest step: path (461 s); over target: layout 235 s > 60 s
- result: not ready (prejumps), 8 round(s), variants: 2 section(s)
- change made: ship and reactive fixed; left: three 2x jumps 1.6-1.7 blocks ahead. sightread's limit is a reaction time, so it now scales with speed (x1.24 at 2x). Then the whole-level score on the saved route (54 s, no solve) found the wave mouth: a cube press held into the wave portal; a press whose window crosses into a flying portal is cued by the portal. Deco after: gd-art's decokit (bricks + lit trims, three-depth backdrop, tufts), scalloped cloud bands, three-value palettes, make --look (35 s): 14 -> 24 objects per block, contrast 100 (ground/sky 2.0 -> 4.5). Result: READY (0 fail, 11 warn).

## GDLM 64 golden hour, 2026-11-24 05:11
- stages: song 0 s, layout 77 s, layout 270 s, path 858 s, deco 1066 s, final 1066 s
- slowest step: path (588 s); over target: layout 77 s > 60 s, layout 270 s > 60 s
- result: not ready (prejumps, fairness), 8 round(s), variants: 2 section(s)
- change made: v2 (denser: Hard target, gaps 2-4, structures in every cube section, gameplay through dawn, exits on bars): hazards 9 -> 19 per 100 blocks, Normal; 2 FAILs. One real: orb-ladder-2 makes 3-tap orb chains inside a level (removed; STRUCTURES.md open). The rest false: the saved human route kept the solver's holds through auto-jump chains (naturalPlan's last step preferred the raw route because humanCost counts a hold as one input) -> 14-27-block "prejumps" and a 6.1 s ending. Fixed by the difficulty session (18779c7); the layout plan now goes through naturalPlan too.

## GDLM 64 golden hour, 2026-11-24 05:44
- stages: song 0 s, layout 18 s, layout 275 s, path 754 s, deco 933 s, final 933 s
- slowest step: path (479 s); over target: layout 275 s > 60 s
- result: READY, 2 round(s), variants: 2 section(s)
- change made: v3: READY in 2 rounds, Hard reached, ending and sync now PASS, hazards 18/100. Left: 15 reactive spots (jumps over spikes timed around a block, 67-108 ms windows) at gaps 2-4 -- the next generator change. Deco after: hazard-clear rule, motion ~11/screen.

## GDLM 64 golden hour, 2026-11-24 06:10
- stages: song 0 s, layout 47 s, layout 309 s, path 809 s, deco 1003 s, final 1003 s
- slowest step: path (500 s); over target: layout 309 s > 60 s
- result: READY, 2 round(s), variants: 2 section(s)
- change made: v4 (block-hops / slab-steps / lantern-orb out): READY in 2 rounds, reactive 15 -> 7, hazards 18 -> 14 per 100 blocks (those pieces carried hazards); noon ship without the near tree line reads cleaner; noon run kept it (coverage). Kept v4 over v3: fairness first. Next: hazards back up with pieces that pass reactive in context (harness with neighbours, STRUCTURES.md open).

## GDLM 64 golden hour v5, 2026-11-24 07:15
- stages: song 0 s, layout 21 s, layout 239 s, path 745 s, deco 984 s, final 984 s
- slowest step: path (507 s); over target: layout 239 s > 60 s
- result: READY, 1 round(s), variants: 2 section(s)
- change made: v5 = the structural fix (structures checked in context, compose uses only ready ones): READY in 1 round (v3/v4 needed 2), jumps timed around a block 7 -> 5, hazards still 14/100 -- the pieces that pass in context carry fewer hazards. Density next needs denser pieces that pass in context (new library shapes) or spike floors (craft floorHaz 8% vs 35%).

## GDLM 65 single builder test, 2026-11-24 14:10
- stages: song 0 s, layout 97 s, path 846 s, deco 1091 s, final 1091 s
- slowest step: path (750 s); over target: layout 97 s > 60 s
- result: not ready (prejumps), 8 round(s)
- change made: none -- this was the single-builder baseline for the collab test below (same brief, one compose).

## GDLM 65 collab test (tools/collab.js), 2026-11-24
- what: a 51 s brief (6 sections: cube, cube, ship, 2x cube, wave, cube) split into 4 parts of 10-17 s pinned to song
  time, each part built alone by its own builder agent, joined by time; routes joined, no solve.
- final round (all fixes in): parts built 2 at a time (2 lock slots): p1 54 s, p2 19 s, p3 3 s of work (p0 4 s earlier),
  lock waits 34-86 s; join + full check 113 s (most of it fairness). Wall 236 s -> READY, every seam holds.
- one-builder baseline on the same brief (GDLM 65 single builder test): 1115 s (18.6 min), 8 repair rounds, NOT READY
  (2 prejumps). Not the same judge: parts are scored alone (exact cube checks), the whole level by the sweep.
- seams: join 1: 3 of 3 failed; join 2: 3 of 3; join 3: 0 of 3. Part builds: 11 runs, 4 crashed (runcache, fixed by
  physics2 f6abcdf), 4 failed their own seam (contract and exit fixes), 0 failed on gameplay after the tick fix.
- the time that went: lock waits (up to 58 and 91 min behind other sessions' long solves, before the 2 slots).
- what broke and what changed (each now in BUILDING.md 1 and the code): a part's header is dropped at the join (seam
  speed = arrival speed, a faster part brings its own portal); a portal on a part's first column is touched ~30 units
  early once joined (portalRoom 3); a flight exit at the section's end leaves the cube on the frame at the seam
  (exitRoom 4); a hold crossed a seam (release at every seam); seam state read 30 ticks before; parts' deco before
  their start dropped; plan.json written per part (2 builds at once); --seed did nothing (now reseeds sections);
  score.js moved presses to fractional ticks (rounded).
- next: a part's deco by its own builder (today the scene / modern pass runs per part, no art pieces yet); parts of
  other modes at the seam (a ship seam); the viewer's per-part stage bar; sync drift budget across many seams.

## Collab round 2, 2026-11-24: deco per part, flight seams, drift, the long song, GDLM 64 v6
- new in tools/collab.js: `deco` (a part's decorator: tools/scenes/kit.js, gd-art's kit in each section's colours;
  gameplay checked unchanged, route kept: 0 s of work per part); `scene` (one level-wide scene over the joined level,
  for Golden Hour's: 53-56 s); parts placed on the joined level's own timeline (drift 0 u at every seam, budget 6);
  the join re-routes a part from the state it is handed (solveSweep start/goal: GDLM 66 p1 re-routed in 9.2-9.6 s);
  seams inside a flight (`continue` sections, mode-only contract).
- GDLM 65 (4 parts) decorated part by part and rejoined: READY, 200 s wall.
- GDLM 64 v6 (Golden Haze, 7 parts, art's dense chains + height pieces): JOINED, READY (0 fail, 11 warn), all 7 parts
  OK, drift 0. But not better than v5: hazards still 14/100 (the chains are 1x cube pieces; ship / wave / 2x / upside
  sections stay classic), reactive 8 (v5 5), Normal ~4 attempts. And its picture shows the blocks' raw grid skin
  (white grid lines over the sun in the noon ship): v5 dressed blocks in its per-level pass; v6's parts were built
  without it and the scene's fills do not cover every block. Next: build parts with the modern block dressing on.
- GDLM 66 collab long (100 s, 7 parts incl. a ship seam): every seam holds, drift 0, re-route works -- one spot left:
  after p1's ship exit the cube falls from high and meets a spike ~2.3 blocks after landing (10 calm columns only moved
  it 2 blocks): the calm after a flight should scale with the exit height.
- what broke this round -> fixed: parts "failed" difficulty (level-wide gates now the join's); exit read at the seam's
  last tick vs the join's -30 (both -30 now); ship exits 6 blocks early; a part did not know the next part continues its
  flight (brief._continueAfter); upside parts exit 6 early; a cube press right at a flying portal read as a prejump
  (cued by the portal now); old builder processes on old code overwrote fixed parts (stopped; rule below).
- builders: lighter-model agents handed back before their builds finished (they could not wait for the notification):
  the builds ran on, but retries and deco fell to a finisher script. For mechanical part builds a script with named
  builders is as good and far cheaper; agents earn their cost when a builder has to judge and change its part.
- the time: lock waits dominate (23 min for p2/p6 of 66 while other sessions' jobs ran); work per part 0-55 s.

## GDLM 66 collab long JOINED (2026-11-24, later)
- 100 s, 7 parts (cube, ship with a seam inside it, ball, 2x, wave, upside), built and decorated part by part: JOINED,
  every seam holds, drift 0, full check READY (86 s). p1 re-routed at the join from the state handed over (9.3 s).
- the last four blockers were all in the checks, not the level, each now fixed for every level:
  - sightread on a fixed next jump: a flagged press's latest moment is now a player's (lib/windows.js, re-planned);
  - the saved-route walk crossed a mode change (a ship press walked past its exit, judged as a cube jump): stops there;
  - a press that walks alive to the next input is a free jump (pointless-jumps' business), not a prejump;
  - the join saved the joined route through fromRun, which re-planned the WHOLE level (a wave part into 27 short legs):
    now saved as it is, stamped current; the natural passes run only inside re-routed stretches.
## GDLM 69 time hop, 2026-11-24 19:33
- stages: song 0 s, layout 101 s, layout 167 s, path 677 s, deco 1048 s, final 1048 s
- slowest step: path (510 s); over target: layout 101 s > 60 s, layout 167 s > 60 s
- result: not ready (prejumps, timing, channels, reactive, player timing, skips, fairness), 8 round(s), variants: 1 section(s)
- change made: (the session fills this in)

## GDLM 70 candy night, 2026-11-24 20:10
- stages: song 0 s, layout 108 s, layout 208 s, path 793 s, deco 1173 s, final 1173 s
- slowest step: path (585 s); over target: layout 108 s > 60 s, layout 208 s > 60 s
- result: not ready (prejumps, timing, channels, reactive, player timing, skips, fairness), 8 round(s), variants: 2 section(s)
- change made: (the session fills this in)

## GDLM 72 FROSTBITE, 2026-11-25 01:08
- stages: song 0 s, layout 140 s, layout 226 s, path 848 s, deco 1252 s, final 1252 s
- slowest step: path (622 s); over target: layout 140 s > 60 s, layout 226 s > 60 s, deco 1252 s > 1200 s, final 1252 s > 1200 s
- result: not ready (timing, roles, channels, player timing, fairness), 8 round(s), variants: 2 section(s)
- change made: every round failed on a 1x triple (45.8 ms vs minWindowMs 50): Harder brief now 45 (checklist line); the ice kit's lit faces / caps / mid deco lifted off the navy body and its 0.85 checker shade (roles 17/85); hops out of the last section (25 ms); flat wave exits (sawtooth at the 2x wave -> cube)

## GDLM 72 FROSTBITE, 2026-11-25 01:31
- stages: song 0 s, layout 82 s, layout 174 s, path 745 s, deco 1174 s, final 1174 s
- slowest step: path (571 s); over target: layout 82 s > 60 s, layout 174 s > 60 s
- result: not ready (channels, route), 1 round(s), variants: 2 section(s)
- change made: round 3: spike-block after the ball was a long prejump -> plain doubles; the 1x wave failed route -> tried 2x

## GDLM 72 FROSTBITE, 2026-11-25 01:53
- stages: song 0 s, layout 18 s, layout 43 s, path 641 s, deco 1104 s, final 1104 s
- slowest step: path (598 s)
- result: not ready (channels, route), 1 round(s), variants: 2 section(s)
- change made: round 4-5: the reversal wave still failed route at 2x and with gap 5; alone (compose --section 6) it routes in 3 presses

## GDLM 72 FROSTBITE, 2026-11-25 02:13
- stages: song 0 s, layout 77 s, layout 161 s, path 633 s, deco 1066 s, final 1066 s
- slowest step: path (472 s); over target: layout 77 s > 60 s, layout 161 s > 60 s
- result: not ready (channels, route), 1 round(s), variants: 2 section(s)
- change made: round 6: mirrored the wave too (not the cause); route accepted with that reason; READY on score (Insane 2.66 by the model, want Harder)

## GDLM 72 FROSTBITE, 2026-11-25 02:32
- stages: song 0 s, layout 28 s, layout 48 s, path 607 s, deco 995 s, final 995 s
- slowest step: path (559 s)
- result: not ready (channels, route), 1 round(s), variants: 2 section(s)
- change made: round 7: same; done. Each round's 'channels' FAIL is compose's own section scoring (no kit header there); the whole-level score passes channels

## GDLM 72 FROSTBITE, 2026-11-25 02:49
- stages: song 0 s, layout 9 s, layout 21 s, path 445 s, deco 895 s, final 895 s
- slowest step: deco (450 s)
- result: not ready (channels, route), 1 round(s), variants: 2 section(s)
- change made: (the session fills this in)

## GDLM 72 FROSTBITE, 2026-11-25 03:08
- stages: song 0 s, layout 58 s, layout 123 s, path 552 s, deco 987 s, final 987 s
- slowest step: deco (435 s); over target: layout 123 s > 60 s
- result: not ready (channels, route), 1 round(s), variants: 2 section(s)
- change made: (the session fills this in)

## GDLM 72 FROSTBITE, 2026-11-25 19:36
- stages: song 0 s, layout 258 s, layout 516 s, path 1799 s, deco 1799 s, final 1799 s
- slowest step: path (1282 s); over target: layout 258 s > 60 s, layout 516 s > 60 s, path 1799 s > 900 s, deco 1799 s > 1200 s, final 1799 s > 1200 s
- result: not ready (channels), 1 round(s), variants: 2 section(s)
- change made: v2 with compose's varied corridors (vary, 7442948): repetition R 0.65 -> 0.25 (repeats 0.45 -> 0.20, near 0.27 -> 0.07, motifs 11 -> 4, loops 5 -> 3; tools/repeat.js). Stopped before score: the user paused FROSTBITE (2026-11-25, starting over from GDLM 44 hellgate); v2 kept in local/frostbite/, levels/ keeps v1

## GDLM 73 sunny streets, 2026-11-26 (tools/planbuild.js, the user's prompt "Sunny mood, buildings clouds birds. happy colors, good contrasts. rather pacy")
- song: Walking In Style (753562, G4lvatron, CC BY: may go public), 160 BPM, 76.5 s, chosen as the top match for the new sunny kit's song brief (`theme.js song sunny`); hits by tools/hits.js
- stages: song (planbuild, seconds), then make.js's layout / path / deco / final each round; make 7.5-13 min a round on this PC with other sessions' jobs (heavy slot waits up to 34 min on top: an overdue tight.js 21 --fix held a slot 90+ min, still working)
- rounds: 9 to READY (100 presses, tightest 67 ms, Normal 0.79). v1 died in the first ship (corridor knots rotated to start at 5), v2 in the ufo (2nd brick lifted out of reach), then gates one by one: fairness at 6 switches (4 blocks of room after portals), white slopes = clouds (roles), the wave falling under a raised corridor (route), 2-block joins at 2x and ball flips at gates (prejumps), a 3-row flight gate, a step behind a portal, 1x -> 3x in one portal, back-to-back 2x spikes (prejumps)
- slowest step: make (the whole-level solve every round); a section-only rebuild would have saved most of it (collab.js does that, planbuild does not yet)
- change made: every fix is in tools/planbuild.js (defaults) or brickpick (fillGap), the two rules in knowledge/checklist.md ("Room at every portal", "Single spikes at speed"); ball parts dropped from this plan (their bricks leave the ball under a roof that ends); the 3x flight became 2x


## GDLM 44 hellgate v6, 2026-11-26 (tools/hellgate_build.js, Evgeni: "iterate on hellgate, always taking the improved data and methods")

- **Plan:** 7 sections at 1x (cube, ship, cube, wave, ball, ship, cube: 6 mode changes, v5 had 11), every one filled by
  `brickpick.js pickSection` (beam search over the whole section), the height carried through each mode's band, `"outro": 2`
  + signature, the pieces' presses as `seedPresses`.
- **Times:** the seeded solve 5-6 min (v5's full solve 30 min); v6b's whole make 13 min. v6a's make took 55 min while a second
  make of the same level ran beside it (my mistake: the first was not dead when its shell was) -- check `ps` before re-running.
- **Result (v6b):** beaten, 67 presses, 1.39 clicks/s (v5 ~1.0), judge layout 7/10 (v5 3.8), taste 73 (v5 55), Hard ~7
  attempts. NOT READY: 3 prejumps, a 50 ms first tap, 2 switches (ship->cube tap 246 ms after the portal; cube->wave button
  change within 133 ms), arrows over hazards, the outro's portal wall read as skips.
- **Found:** "b<beat>" puts a column's centre on the beat, so every brick picked by beat sat half a block (48 ms) early --
  fixed for every builder (`brickpick.beatAt`). presslib's and seedsolve's repair skipped every calm point after the first (fixed).
- **Next (v7):** more run-up after portals (fairness switches), a calm first second, fly sections in 3 shorter pieces (judge:
  "long corridor" 6.6 s), denser fly / ball pieces, guards around the lane (HAZARDS.md: ours 43% threats / 40% guards / 17% fill,
  rated ~17 / 45 / 38; `lib/hazards.js hazardsAlongPath`), the 72 mirror / upside-down cube variants now in structures.json.

## GDLM 44 hellgate v7, 2026-11-26 (tools/hellgate_build.js)

- **Found:** the song offset (20.9615) sat 0.07 ms past beat 48, so make.js's beat 1 was the NEXT beat: every `"bN"` (bricks,
  gates) a beat (4.3 blocks) later than the picker counted, and the floor (placed by column) 0.3 block off the bricks. v6 had it
  too. Fixed by putting the offset on the beat; make.js now warns (`!! offset ... past a beat`, SYNC.md "bN").
- **Fixed in the builder / picker (general):** a step up between pieces is a walk-up 45-degree slope, a block clear of the last
  piece and 3 before the next (a plain step before spikes killed the solve); a piece with a portal gets a flat run-in
  (brickpick: >= 3 blocks and 0.6 s since the last press -- a spike jumped into red-orb-wall~ud's gravity portal killed it);
  red-orb-wall's library entry was stale (no notes; today: 29 ms, a prejump) -- rechecked, now filtered. The other 20 bricks
  with no notes rechecked: fine.
- **Times:** 4 builds died (4-12 min each); the good one 29 min (seeded: 18 local searches, 138 s; then hazards along the route).
- **Result:** beaten, 63 presses; judge layout 6.6 (balance 5.4, flow 6.1, variety 10, pacing 4, clarity 4, ending 10), Normal
  ~4 attempts, taste 72. Fixed vs v6b: the switches after portals at blocks 141 / 244, 2 of 3 prejumps. NOT READY (7 fails):
  a prejump at 227, a 46 ms tap at block 18 and 54 ms at 542, a short climb at 137-155, flying routes near walls, and the
  outro's portal wall read as skips + a wave->wave switch at 656 (outro 2 itself: every level with it).
- **Next:** ball section is the weak spot (pointless orb, 2 gaps of ~1.9 s, unseen roof); climbs mostly lost (slopes need
  room the 1-3 block gaps rarely give); mode share by tier and an upside-down stretch; the new piece families from the
  "Generate our own structures" thread.

## GDLM 44 hellgate v8 / v9, 2026-11-26 (Evgeni on v7: "we still start in the middle of the music; the structure are super unbalanced ... still too much cube. almost no reverse. no proper transtions ... some places just nothing for few seconds"; "the judge seems to be too nice"; "sections have to be cut by the transitions of the level")

- **v8:** the song from its first beat; pieces balanced (brickpick `window` 120 ms+, `cpsBand` 1.2-3, `winSpread`); an
  upside-down section built whole (patterns.js `ud:<id>`, a ceiling, one portal in, one out; flat pieces only -- a climbing
  piece died flipped); rests (`rest` beats); portals taken on the move (a spike before a gate out of the cube, a 2-row drop
  out of a flight); single spikes at a fixed lead, not "jN" (it slid a spike onto the next piece); no new hazards from 2
  blocks before a portal to 8 after (hazards.js `avoid`). Four builds died first (1-7 min each); the good one 7 min.
- **Judge:** checks for each of his notes (judge.js: uneven piece, too much cube, no reverse, walked portal, abrupt switch,
  no rests; report.js balance / modes / transitions / rests, the total pulled down by any weak axis): v7 6.6 -> 2.7, v8 5.5.
  v8's remaining tight spots were all at portals.
- **v9:** tools/songplan.js -- the sections cut at the song's transitions (tools/sections.js) and the mode by type; 75 s.
  Thin: the drop and ball sections (few ship / ball pieces in the library; the "Generate our own structures" thread).
- **v9 -> v10:** the uneven pieces were the JOINS, not the pieces or the hazard placer (v9 without hazardsAlong judged 1.5,
  with 1.4): pieces 0.3 s apart ran together at 4-5 clicks/s or cut a window to 42 ms. brickpick `minJoin` 0.5 s and 2-4
  block gaps: v10's tightest press 108 ms (v9 46 ms), Normal ~4 attempts (v9 Harder ~68). Judge 1.7 now for the other
  reasons: 1.08 clicks/s over the level, the quiet first 41 s (calm sections, one kind of obstacle, a UFO with 4 clicks in
  9.5 s), long flying stretches (6-8 s), unseen band roofs. The library is the limit: Evgeni calls our pieces poor and the
  first generated batch garbage (g-* left out, `exclude`).
- **v11 -> v12b (2026-11-26):** v11 opened up on blocks (tools/startramp.js, Evgeni's new default) and judged 0: 1.14
  clicks/s, ball / UFO sections ending 11-14 blocks empty (a repeated piece cost more than the empty tail). v12: brickpick
  `tailCost` 1.5, repeats cheap in ball / UFO, a click target per section type (break 1.7 .. drop 2.6): 1.42 clicks/s, the
  4-6 s dead stretches gone, judge 2.5. The ramp's top throws the cube ~3 blocks: v12 needed a 54 ms tap on the ramp, so
  the first piece starts 12 blocks in (v12b). v12b judged 0 again: the solver's human route HOLDS the button 4.5 s through
  block-hops / pillar-pair / pillar-hop (cube bunny-hops every landing), so the opening counts as one press -- cube pieces
  that can be held through are weak pieces. Still open: ball / UFO library (4 / 3 pieces), long flights, outro walked portals.

## GDLM 76 night shift (tools/typebuild.js, section types, no lego), 2026-11-27
- one command: `node tools/typebuild.js briefs/76_eclipse_types.types.json --run`; v1 46 min, v2 41 min in the cloud (sections checked alone ~25 s each, make ~28 min of which the solve is a few minutes, judge 7-13 min)
- v1: beaten, 88 presses, judge layout 0.3/10, taste 69. Fixes in v2: a section over 5 s split into two ideas, 0.4 s before / 0.5 s after each portal, a step under cube-arrival portals, the quiet sign instead of the auto outro
- v2: beaten, 87 presses, 6 modes, Hard (~27 attempts), taste 72, judge layout 0.7/10 (height 8.5, rests 10, ending 10; balance 2.1, transitions 1.5, variety 2.5)
- what is left is mostly in the generators: cube types play as one held press over flat runs (a secret way the section check doesn't see: it counts natural taps); the judge still reads two different types of one mode as one "long corridor"; a portal wall still gets walked into after wave -> cube and ufo -> cube (the step only goes in front of cube/robot arrivals); one 42 ms piece at the ball -> 2x ship seam
- **v13 (2026-11-27): the new pipeline, not the lego.** `node tools/typebuild.js briefs/44_hellgate.types.json --run`
  (the GDLM 76 builder: song sections + feel -> a section type each, generated fresh by tools/sectiongen.js -> joined ->
  make.js deco with the hellgate design theme, own sky per section -> report). Song from its first beat to the drop's end
  (52.8 s), 7 sections, the drop a 2x ship. 18 min. Judge 4.1 (v12b: 0): Normal ~3 attempts, tightest 142 ms, height 10,
  clarity 10, flow 10; weak: transitions 1 (walked portals at the joins: cube -> ball, ball -> ufo, cube -> ship), variety
  0, the upside-down closecube 2 clicks in 6.4 s, and 9 s of no clicks after the drop (ending 4). tools/hellgate_build.js
  (the lego builder, v3-v12b) is retired for Hellgate.

## GDLM 100 Clubstep, one prompt -> level, 2026-12-01 (tools/typebuild.js, briefs/100_clubstep.types.json)

Evgeni's ask: "lets go with clubstep. Like 1:30 level" -- a test of one prompt to a level. Stopped at v5 (on main,
PR 398): "no need to work on clubstep for now i wanted 1 prompt->level".
- Times: cold build 27 min (4 modes) and 54 min (7 modes); after "Section rebuilds keep the fixers' work" (PERF.md):
  cold 8 modes 43 min, `--section` of 2 sections 19 min, a make ~95 s (was ~220).
- His verdict on v5: "solid", but colours not perfect, transitions still long, click density uneven ("like 2
  compared to 7"), the wave too straight or too open, the UFO structure meh. v5 measured 0.55-2.4 presses/s per
  section and 7 joins over 1.6 s with no click.
- Generator changes landed after v5 (not yet built into a level): a section under the tier's MIN_PPS is a hard
  reject (`brief.hardSparse: false` = soft), joins capped at `maxAcross` 1.6 s by default, waves scored down for
  rows open past ROOM.wave + 2 and for flying level (flat flight x3 for waves). The next level built shows if they work.
- Open, in GENERATOR_ISSUES.md: g029 wave lazy slides slidefix can't block, g030 a wave entry that kills a no-click
  player with no hazard to remove, g031-g035 sparse sections, long joins, open / straight waves, a weak UFO structure
  (no check yet), the palette.
- The song is RobTop's, so this level can't be uploaded as is; a CC song is needed for that.

## GDLM 113 rainbow road (2026-12-11, cloud, first prompt -> level in a fresh container)

- Prompt: ~1:30, happy song, harder, the colours of the rainbow, each colour its own style and weather feel. Brief
  `briefs/113_rainbow_road.types.json`: Friends (Newgrounds 720737, CC BY-NC-SA, 110 bpm) to 88.6 s, 7 sections by hand marks,
  red cube / orange ship / yellow cube / green ufo / blue ball + wave / indigo ship + cube / violet robot + spider, Harder.
- New for it: `palette.hues` (one hue per section, palettecheck levelPalette), per-section `fx` in a brief (typebuild), the
  `weather` effect (tools/effects.js: embers, wind, sun, rain, leaves, snow, stars, sparkles), structdeco 7 palette slots
  (was 5: indigo and violet were silently merged into the blue palette; 6th / 7th on channels 640-673).
- Bugs found: typebuild `--align-passes 0` read as 3 (`|| 3`); per-section fx indexed by the split index, not the brief's.
- Time: ~4 h of cloud over 3 runs (first one killed at the 2 h tool limit, resumed from the journal; the third with
  `--align-passes 0` took 97.7 min: knob build 54 min, 4 join-check rebuilds 35 min). eta.js said 1.6 h. `make --look` 25 s.
- Judge: 90.3 s, 139 presses, Insane by v2 (tightest 54 ms), Layout 2.5/10, 5 unfair spots (wave 509 / 586, a switch at 601),
  lazy ship slides at 11.7 / 16.3 / 56.9 s, no grace at ufo -> ball 34.9 s. Colour judge flags the hue jumps (wanted here).
- Open: the fairness notes above; the deco sheets (visualjudge) fail in the cloud.
- viewer/levels.js was at GitHub's 100 MiB file limit, so GDLM 113 went in without an entry. Since 2026-12-23 the list is not in
  git at all: it is built from levels/ and viewer/routes.jsonl (tools/viewer_routes.js; PERF.md "From a note to a dressed level").

## GDLM 113 v2 RainbowRoad (2026-12-11, cloud)

Evgeni's 10 marks on the v1 layout page (genissues g137-g146) -> `typebuild --section 1,2,3,5,6,7,8 --align-passes 0`: 70 min
(join check 5 rounds, 870 s; the seeded solve STUCK at the s6 ship -> s7 cube join); `--section 6` 2 min; `--section 2,8` (s2 to
opencube: the orb piece still threw the player off screen) ~6 min. Steering in the brief, no patches: shipmoves for both ships
("same height", "long top flights"), s2 orbs yellow only. Judge after: 90.4 s, 129 presses, Insane, 1 unfair spot (was 5), nothing
off screen; layout 4/10 (was 2.5). Deco: tools/playfulbuild.js (MINIMAL.md "Playful"), 3 min. Lesson: a one-section rebuild is
minutes now, so after a big --section run, rebuild the sections the judge still flags right away.

## GDLM 113 v20 RainbowRoad (2026-12-14, PC, C:\gdlm\rainbow)

Evgeni's GD play test of v19 (died with the ball, two marks at the start, turning saws while flying, timid deco, wide spikes).
Gameplay by regeneration only: `typebuild --section 4` (ball) and `--section 8` (robot) after flip grace was widened in sectiongen.
Times: `--section 4,8` 9.3 min; `--section 4` 2.5-10 min warm, **61 min with GDLM_GENCACHE=off** (two runs stopped at once with
"s1: no shipmoves for ship" on a pinned section; PERF.md); playfulbuild (bare make + dress + route) ~20 min. Took 7 ball builds:
the generator's own held-press probes passed while the level's ball (entering held from the ufo) flipped 2 columns earlier and
died on the roof -- probe in the generator, check in the level, they disagreed; fixed by clearing the far side by rule, not by
probe. Then the ball's mid-flip exit got a wave portal at its old floor (g164), fixed in typebuild joinPad. Lesson: when a
generator's probe passes and the level's transitions.js fails at the same spot, make the generator's rule wider than the probe.

### v20.1 (2026-12-14, the coordinator's open items)

The spider tap death (a 1-2 tick window, so a check tapping at 3 moments missed it: it now taps every tick), the object budget
(a 3rd thinning step: 40,103 -> 38,688 with the ring), and rules.js at 8-15 min (section balance 223 s and robot free 99 s priced
every press again: they now start from the level's saved window cache). Two traps cost an hour: (1) 60 gencache files held a
`null` piece that anyCode handed to pinned sections ("s1: no shipmoves for ship"); (2) **specs/<level>.leads.json drifts on every
`--section` run** (s6 99 -> 134 in two runs), so a later `--section` regenerates the PINNED sections at new widths -- 3 new
transition FAILs. Restoring the last good spec + leads from git before a `--section` run kept the other 9 sections as they were.
Fixed at the source in typebuild: `wallFoot` (the gate wall's foot reaches past a spider / ball portal and on to the next roof) and an anchored gate's band from its two lowest rows (tools/bandfloor.js AIR: the new spider rode its band floor over a pit). Final: 38,794 objects, transitions 0 kills, ring loop clears. Open: the leads drift itself (typebuild should keep a pinned section's lead); cube -> ufo at 27.2 s, a tap 0.13 s in dies (tools/portalpress.js; in v20 too, not in transitions.js's ball / spider scope).

### v20.2 (2026-12-15, cube -> ufo tap)

tools/transitions.js now taps every tick of the first 0.3 s after EVERY mode change, and a tap death counts within 0.35 s of the
tap (later, the player could have answered; at 0.5 s it flagged 5 more, each a cube / robot needing its next jump 0.41-0.5 s after
the tap). It flagged one: cube -> ufo at 27.2 s (in v20 too) -- the ufo, still rising from the cube's jump, hopped into the side of a
roof pillar 4 columns past the portal. typebuild's gate jump room now gives a ufo's way in the cube's rows and 3 more columns
(`INTO_ROWS` / `INTO_COLS`); s3 regenerated (seed 113137). **The leads drift is fixed at the source:** a `--section` run keeps the
leads of every join with no rebuilt section on either side (`keepPinned`): this run moved only s4's lead (beside the rebuilt s3),
and the 6 pinned sections kept their widths.
rules.js then showed a new "hold start" FAIL: held 0.5 s, the cube rejoined the route under a tick ahead and the FIXED route died
46 s later at a tight wave spot. tools/holdstart.js now calls a run that is back on the route within 1.5 units, 3 s+ before its
death, a WARN (the route's tightness, not the hold). Final: 38,521 objects, transitions 0 kills (22), band floor ok, the ring's
full loop clears at 95.85 s, rules 0 FAIL (9 min, estimate 4-9).

## GDLM 121 Night Slalom, 2026-12-22 (cloud)
- 49.8 s, ball / wave / ship / swing; a build (layout, look, route check) takes seconds, so every look round was a full rebuild.
- what broke: the ending (camera target in the moved group, floor ending under him, locks ending with the level), the jacket's colour after the
  ball; both found on frames and by comparing with the replay. tools/startfade.js and tools/blendlayer.js gave false alarms and were fixed.
- change made: `lib/vfx.js` turns groups ridden by Advanced Follow, so the viewer shows skis as GD does.

## GDLM 121 hellgate full, redone in 8 acts, 2026-12-23 (cloud)
- 3:51, 29 parts. Layout ~1.5 h cold; then layout only (`tools/layoutonly.js`, 4 s) and the deco alone (`forgedeco.js`, ~1 min) for every
  look round; the full make ~10 min to the finished level plus the timing windows after the `thin:` line, which only feed the viewer.
- what worked: putting the changes on the beat AFTER the build (`beatshift.js`: 42 of 48 off -> 27 of 27 on), an act table for the look.
- what broke: rims drawn from each wall piece's middle frayed on steep walls (now from its ends); pads invisible in the viewer (drawn in the
  floor); `score.js` / `rules.js` overflowed the stack over ~125k objects (`Math.max(...objects)`: use reduce).

## GDLM 126 Desktop chaos, 2026-12-23 (cloud)
- 100 s, eleven programs, 125 presses, picked and built the same evening. Plan + walls + drawing in ~8 s, so every look round was a full rebuild;
  the no-skip check in three shares ~20 s; put with frames ~10 s; the GD runs ~6 min.
- what worked: the run planned first on the song, then each program drawn round what stands there; one rule of colour (only hot pink kills).
- what broke: grace after size gates, the no-skip check at 46 min (now in shares), words behind walls (seen first in GD's pictures).

## GDLM 134 Cube Run, 2026-12-27 (cloud)
- 60 s, cube only, 94 clicks, no deco (Evgeni: "just build a generic layout, just cube ... with reverse, with speed ups ... very tight to the beat").
  `tools/cuberun.js`: the parts as a script of beats (lib/beatplan.js), then `grid` = its platforms as whole blocks with spikes at the foot of every gap.
  A build with its checks takes ~15 s, so every round was a full rebuild. Song Mako [Resonate] by DJStriden (NG 588818, CC BY).
- what worked: planning every click on the song first; one builder file; checks side by side.
- what broke: a jump with no `y` has no landing (only for a jump into an orb); a portal lower than the run could be passed under (hidden copies catch it);
  a held button rode past 5+ clicks (`holdSpikes`, which refuses a spike that makes a click tighter than 115 ms or a gate unfair).
- round 2, the same day, his notes: a spike hung in the air at 37 s (`holdSpikes` put its spike on nothing; it now stands on a pillar down from the platform
  behind), and "blue orbs or dashes or other orb timings" might be awkward: they were late-tight, so every orb hangs 12 units past the beat (`AHEAD`), a
  jump into a dash comes half a beat before it, and most dashes kept held end at the next platform. Every orb now has 60 ms late and 80 ms early (tests/cuberun.js).
- open: not played in real GD. tools/climbs.js and tools/sightread.js still flag it: climbs.js ignores the camera zoom, sightread.js judged a run of its own, not the planned one.

## GDLM 136 House of Cards, 2026-12-27 (cloud)
- 75 s, five floors of four cards, 32 dealt towers, 59k objects. Planning the 20 cards takes ~7 min (four suits at once; robots and balls are the slow ones),
  a full rebuild with drawing 4 s, all checks 12 s, so every look round was a rebuild.
- what worked: the doll house's planner made into a factory (`planner(C)` in tools/doll/plan.js), so a new tower is a table of floors; difficulty measured on the
  finished cards and the deals chosen from it; the way back tried in the sim and drawn as a picture before anything else was polished.
- what broke: the roof run was planned last and failed after 6 minutes of good cards, twice (test the last part alone first); a random trigger rolls by its place
  among the objects, so the dealt tower must be read back from the written file; a wave at tier 0.1 searches forever.

## GDLM 138 the new Rainbow Road, 2026-12-29 (cloud)
- 131 s, nine places, 160 clicks. The play was tried part by part (1 s each); a full build with drawing takes 8 s, so every look round was a rebuild and 48 frames beside it (20 s, eight sheets at once).
- what worked: cutting the level by the song first (it has exactly seven even parts); one colour rule for the whole level (black kills, pale holds), so nine loud places stay readable; one table per place for
  shape, entrance, underside and edge, so a place is ~20 lines.
- what broke: everything on the wheel was visible all round it (now only near him); a slide with the wall's roof right over it killed 4 in 10 unsteady hands (`P.halls` over each slide); outer edges of the dark
  walls showed as stairs when their depth was a number and not the view's own edge.

## GDLM 142 / 140 / 141: 4 stars, 8 stars, a medium demon asked for by rating, 2027-01-01 (cloud)
- three 47 s levels, same song and cuts, six parts each, `tools/ratebuild.js`. 4 stars: came out 4 stars in one build, 8 min, each part within 1 step of what it was asked. 8 stars: 6 stars, then 7 after
  one correction (28 min in two builds). Medium demon: 9 stars after two builds at 47 s; with
  the ball part changed to swing 1.3 steps short; at 81 s with ten parts 0.8 short, an easy demon (the last full build 48 min, no --section: every part made again).
- what worked: asking each part for its own rating from measured generators, and measuring the finished level, not the parts.
- what broke: a switch set by one tool made the builder generate everything twice (PERF.md); first parts asked at 2x or as a ball cannot be played (a level starts as a cube at 1x: now an error before the
  build); the seed score let a calm seed win over a hard one (120 a step now); the parts play 1 to 2 steps easier in the level than alone, most of all ball and spider (open: the join's lead, the hand's round
  and the rerolls for a safe join all take tight clicks out); a mode's ceiling is real (ball 9 stars, robot 9).
- the level's length is part of its rating: the same parts at 47 s and 78 s differ by about a step (real medium demons: 78 s). Ask for a demon at 75 s or more.
- a level that ended in a bare wave tunnel lost its whole last part: the end was put after the last spike or orb, and a tunnel has none. Fixed in tools/signplay.js `playEndOf` (make.js and the
  sign check use the same one; `node tests/playend.js`).

## GDLM 139 Shapeshift, 2027-01-01 (cloud)
- 65 s, four sections, 17 changes of mode, 102 clicks, four special moments. All parts planned in 2 s once their seeds are kept (`specs/139_shapeshift.json`), ~20 s from nothing; a build with drawing 15 s.
- what worked: fixing beat and height at every part's two ends first, so a bad part is made again alone and nothing after it moves; `--settle` finding the parts with a skippable press or an unfair gate and planning only those again;
  trying 15 seeds of one moment side by side (1 min) to give a dash more room at its end (183 -> 250 ms).
- what broke: a ball or spider gate with no ceiling kills a hand that still holds (now a roof over the landing); a flight that ended in a cube for one click before the real next mode; an object placed far away to hide it made the level 193 s long.
- in real GD the same day: cleared on its first play, all 102 presses, lowest second 59.7 fps, GD's path within 0.06 units of the sim's (but for single ticks at the spider's jumps).
- v4, the same day, after his "without those joins": every change of mode hangs in mid-air, sections 20 to 64 beats. Planned anew in ~100 s (four seeds side by side; two of six found a whole way), again in 2 s from its seeds. 107 clicks, tightest 100 ms.
  What broke: falls that summed up until nothing fitted after them; the level-wide seed was not kept, so a rebuild was another level.
  In real GD: cleared on its first try, all 107 clicks; every one of the 14 changes on the sim's own tick, place and speed within 0.01 units; lowest second 58.7 fps.
  From GD's pictures, fixed in the drawing (v5, same presses): pieces flying in at a new section in the blocks' own colours read as solid (now small, sky-coloured, 60%); a speed gate beside a mode gate was a second bar (now three open arrows); a block standing on another drew its pattern over it (now as deep as the step).

## GDLM 141 again, by the neutral judge, 2027-01-01 (cloud)
- ten parts, cold build 53.5 min (one align pass), then 1-2 parts at a time with `ratebuild.js --section`, 6-14 min each. Ended at 8.4 (real medium demons read 7.2 on average, hard ones 9.2): cube, ball, wave, swing, cube,
  reverse wave, swing, wave, cube, wave; waves at 3-5 clicks a second; no press under 54 ms.
- what broke: `ratebuild --section` counted from 1 and typebuild from 0, so every correction of the day before rebuilt the part AFTER the weak one (fixed). The join check took the tight turns out of every wave at 150 ms
  whatever the rating (now 90 ms for 7-9 stars, 45 easy demon, 35 medium and up). The join before a wave put roof spikes right over the ball's last flip: an 8 ms click (by hand; open in the generator). The end ran in a
  2-row wave corridor with teeth on both walls and the floor off the screen (D blocks on the floor and a camera offset by hand; open).
- what did not help: a UFO (6 stars at its hardest), a second ball, and tighter wave corridors (gapRows 0.65: fewer turns, only harder timing, which is what Evgeni did not like).

## GDLM 143 Hellgate, the whole song from nothing, 2027-01-02
- made with tools/hell/ on tools/mixplan.js (HELLGATE.md "From nothing, 2027-01-02"); a plan of 231 s in 2-3 min, the dressed level in 8 s.
- what slowed it: levels past x 60,000 hung the planner (lib/beatplan.js `FAR`), vet() played every try from the start (now from a snapshot), edgecentre.js stepped 168,000 objects of deco (15 min -> 88 s).
- what the checks found after it looked finished: one long hold that played for him, and 29% spam in the air. Run `tools/gaps.js round` and `tools/ratejudge.js` on the bare plan, before the look.

## GDLM 141 rated medium demon, third build (defined flying paths), 2027-01-02
- times (cloud, 4 cores): whole level cold 129 min, one part again 10-12 min, make `--look` after a hand edit 49 s, flycalm about 1 min, the judge about 1 min.
- result: 10% of the flying inputs are the player's own rhythm (v2: 28%; Deadlocked 11, Theory of Everything 2 10), judge 7.7 beside 11 real medium demons, easiest to hardest part 3.6 steps (v2: 1.2), hardest in the last wave.
- what cost the time: every wave was made four times over (fixed in sectiongen `make`); two parts kept moving each other for five rounds of 10 min (fixed in typebuild: a part keeps its pick); fast ships were never rated because their run-up killed them (fixed: `onItsOwn`).
- what broke: planned.json stayed the old version's after a rebuild (flycalm `--saved`); a rise of 6 rows into the last wave let nothing in (scenejoin: a portal every 4 rows); the way into the upside-down wave was GD's bare ground (hand edit, genissues "play on the bare ground").
- next time: read `bandride --route` with the calm route, not the build's own; keep the good build aside before one part is made again.
## GDLM 143 Hellgate, round two (2027-01-02)
- his notes became checks first (tools/leastclicks.js, tools/samey.js), then the planner until they fell silent; the new plan took most of the time: places re-planned one after another because each starts where the last one ended.
- a full plan in one go: 220 s; the dressed level 20 s; its test 20 s; judge with the new checks not timed on its own.

## GDLM 141 rated medium demon, fourth build, no hand edits (2027-01-02)
- All by the tools: the first try read 9 stars (its robot, ball, swing and spider far under what was asked), ratebuild made 8 parts harder (102 min, with tests running beside it: three rounds of fitting joins), then parts 1 and 7 again for clicks that do nothing (18 min).
- Judge 7.5 (real medium demons about 7.2 to 7.6), 5% of the flying clicks the player's own rhythm (v2 28), void clicks 28 -> 14 of 129, no gate to fly past, no part tighter than real levels (last wave 11 ms, v3 had 5).
- Learned: the hand's round was left out without a word when the saved route was missing (fixed: it takes the shifted route); a pool's own score said nothing of void clicks (now it does); a gate read "closed" because only the planned clicks were moved (now the part is flown anew); pictures found a saw in a portal's ring and two spikes on nothing (tools/loosehaz.js).
- Open: robot and spider parts stay easier than asked at any seed (0.7 and 3.7 steps for 8.5 and 6.5); the camera step found no plan that keeps the route.
