# Difficulty: what it means here and how it is measured

`lib/difficulty.js` scores a level from a solution (its inputs). `tools/difficulty.js` prints the
score for your own `.gdlvl` files, or for the official levels next to their in-game ratings and
the player's own attempts. `tools/runs.js` reads the player's real deaths from a screen recording.

```
node tools/difficulty.js levels/gdlm_05_x.gdlvl      # one level: score, then every input's window
node tools/difficulty_solve.js 7                      # cache a solution of official level 7 (ONE at a time, ~800 MB)
node tools/difficulty_solve.js 7 --resume             # after a physics change: keep the saved run up to a bit before
                                                      # where the change matters, solve only the rest (minutes, not 15)
# a stopped solve carries on from its 30 s checkpoint (local/difficulty/NN.part.json); --fresh starts over
node tools/difficulty.js                              # all cached official levels vs ratings and your attempts
node tools/save_stats.js                              # your lifetime attempts per official level (save, read-only)
node tools/save_stats.js --demons                     # every level in your save (main + online): tier, done, attempts, best %; --done, --diff Insane, --list
node tools/runs.js <rec.mkv> [...] --join --level 7 --device mouse   # your deaths in a recording
```

## Ratings: stars and demons, and building to one (2027-01-01) -- start here

Evgeni: "do we know do the difficulty? Can we in a way extract the stars, the position, somewhat by ourselves and thinking what actually makes this level
hard for humans, choke points? ... So if I say 4 star or 8 star or a medium demon, then you would be able to create a gameplay that is somewhat like that."

```
node tools/ratelevel.js levels/x.gdlvl [--want "8 stars"]    # what players would rate it, where it kills and why, what is off for the rating wanted
node tools/ratelevel.js levels/a.gdlvl levels/b.gdlvl ...    # several: a table, easiest first
node tools/ratingplan.js briefs/x.types.json                 # a brief with "rating": "medium demon": what each part will be asked for
node tools/ratebuild.js briefs/x.types.json                  # build it, measure it, correct the parts that are off, until it is there
```

**The ground truth.** RobTop gives the stars, players vote the kind of demon; no death counts are public. A public table of levels (Hugging Face
`yusp48/geometry-dash-levels`, 384,000 rated levels with their data) gives both: `tools/ratedlevels.js` draws 30 + 30 levels of each of 13 steps (2 to 9 stars,
easy to extreme demon) plus the ladder levels we have our own routes for (ids and ratings: knowledge/levels/rated_set.json; the levels themselves
stay in local/). A STEP is one rating up: 0 = 2 stars .. 7 = 9 stars, 8 = easy demon .. 12 = extreme demon.

**The measure** (`tools/ratedscore.js`, lib/rating.js). A level is played on a clearing route made human (lib/natural.js), every click gets its window, every
flown second its room. Then the question is turned round: not "how many tries at a hand that is 25 ms off" but **how steady must a hand be to get through once
in 100 tries**. That one number, the STEADINESS, says most about the rating; it falls from about 65 ms at 2 stars to 25 at a medium demon and 11 at an insane one.

<!-- ratings tables: tools/ratingdoc.js -->
How good it is: on levels it never saw (208 measured so far, ten folds) it is **1.5 steps off** on average, rank 0.848; the difficulty v2 score alone 1.51 steps, rank 0.83. What carries the rating (weights, steps a spread): clicks a second 1.33; how long it is 0.60; share upside down (but ball, spider, swing, whose play is flipping) 0.52; changes of mode, speed, gravity, size a minute 0.40; how steady the hand must be for a clear in a hundred tries 0.39; its tightest tenth of clicks and flying 0.38; clicks a second in the busiest 3 seconds 0.15; how narrow the flying is 0.14; how often a stray click kills 0.10; clicks forced right after a change 0.10; pauses a minute -0.09; share with two players 0.08.

What a level of each rating is like (the middle one; measured = levels of it with a full reading):

| rating | measured | steadiness | tightest tenth | clicks a second | busiest 3 s | speed (1x = 1) | changes a minute | pauses a minute |
|---|---|---|---|---|---|---|---|---|
| 2 stars | 22 | 63 ms | 191 ms | 0.8 | 1.9 | 1.00 | 24 | 6.6 |
| 3 stars | 24 | 62 ms | 178 ms | 0.8 | 2.0 | 1.00 | 26 | 6.9 |
| 4 stars | 15 | 59 ms | 176 ms | 0.9 | 2.0 | 0.99 | 35 | 6.9 |
| 5 stars | 27 | 52 ms | 150 ms | 1.0 | 2.3 | 1.05 | 57 | 6.4 |
| 6 stars | 29 | 45 ms | 146 ms | 1.2 | 2.6 | 1.09 | 70 | 4.9 |
| 7 stars | 15 | 41 ms | 140 ms | 1.3 | 2.7 | 1.12 | 70 | 4.4 |
| 8 stars | 6 | 38 ms | 115 ms | 1.3 | 3.1 | 1.08 | 57 | 4.2 |
| 9 stars | 5 | 31 ms | 96 ms | 1.5 | 3.2 | 1.02 | 68 | 4.0 |
| easy demon | 32 | 30 ms | 96 ms | 1.5 | 3.3 | 1.00 | 67 | 4.0 |
| medium demon | 12 | 26 ms | 87 ms | 1.5 | 3.3 | 1.09 | 67 | 3.8 |
| hard demon | 6 | 19 ms | 76 ms | 1.7 | 4.0 | 1.14 | 67 | 2.7 |
| insane demon | 4 | 11 ms | 50 ms | 2.2 | 4.7 | 1.09 | 95 | 1.7 |
| extreme demon | 11 | 7 ms | 27 ms | 2.5 | 5.5 | 1.16 | 125 | 1.7 |

How each of our section generators plays, easiest and hardest way measured, and how many ways there are between (all of them: `node tools/ratesections.js table`):

| generator | easiest | hardest | ways |
|---|---|---|---|
| motifwave | 4 stars (easy, 1x) | hard demon (extreme, 3x, pace x1.6) | 18 |
| smoothship | 6 stars (easy, 1x) | easy demon (extreme, 3x) | 16 |
| stepball | 4 stars (easy, 1x) | medium demon (extreme, 1x) | 20 |
| stepspider | 2 stars (easy, 1x) | 8 stars (extreme, 3x, pace x1.6) | 20 |
| smoothswing | 4 stars (easy, 1x) | easy demon (insane, 1x) | 16 |
| stepcube | 8 stars (easy, 1x) | hard demon (extreme, 3x, pace x1.6) | 12 |
| steprobot | 3 stars (easy, 1x, pace x1.6) | easy demon (insane, 2x) | 12 |
| stepufo | 4 stars (normal, 1x) | easy demon (insane, 1x, pace x2.2) | 15 |

Our own levels on their planned routes: 121 hellgate full 8 stars, 123 turning tower 7 stars, 138 rainbow road 6 stars, 140 claude slop 6 stars, 133 friends 5 stars, 132 castle 5 stars, 89 tower of faces 5 stars, 122 canvas run 5 stars, 131 flow lab 5 stars, 137 breakout 5 stars, 139 shapeshift 5 stars, 134 cube run 5 stars, 126 desktop chaos 5 stars, rainbow road 5 stars, 136 house of cards 4 stars, snow games 4 stars, 121 night slalom 3 stars, 90 cat and tv 2 stars.
<!-- /ratings tables -->

### The blind test (2027-01-02): 480 fresh starred levels, guesses saved first
Evgeni: "how are we with predicting difficulty ... a lot of bunch starred levels ... without knowing their difficulty beforehand". `tools/blindtest.js`, set b1: 60 levels of each rating 2-9 stars, no main levels, none the
judge learned from, guesses committed before the ratings were looked up. Numbers in knowledge/ladder/blind_b1.json.
- **227 judged: 0.94 stars off, within one 61 %, within two 90 %, rank 0.81**; always saying the middle = 1.74 off. First 121: 0.91, the other 106: 0.97.
- **253 of 480 dropped out**: no play within the solver's 20 s. Judged of 60, 2 to 9 stars: 39, 38, 44, 30, 32, 17, 12, 15. So the numbers for 7-9 stars rest on few levels, probably the easier ones to solve.
- Average guess for 2 to 9 stars: 2.9, 3.3, 4.4, 5.0, 5.9, 6.3, 7.8, 8.8. Older levels (id under 60M) read 0.4 to 0.5 too hard, newer ones level.
- Misses, read from our plays: Palermo (2 stars, guessed 6.2: 24 clicks, two ship parts at the top of the scale); WILL OF THE WISP, alesda (few clicks, 460-800 triggers that move or hide things, guessed 3 stars too easy).
- **Three repairs tried on it the same evening, none helps** (`tools/judgelab.js`, held out ten ways, two to four shuffles):
  - one hard part must not decide a level: without the hardest part 0.955 against 0.963 on the blind set, and the demons get worse (1.47 against 1.44). Palermo is one level, not a pattern;
  - count what moves or hides: 0.957 against 0.963 on the blind set; the demons gain 0.06, but a level's id alone (its age) gains them 0.25 and hiding adds nothing on top: it tells old from new, not hard from easy;
  - learn from the 227: the blind set itself comes out no nearer (0.96 against 0.94) and the demons worse (1.44 against 1.29). So **b1 stays OUT of the learning, a fixed yardstick** for later changes (after many tries on it, draw a new one).
- **The solver's way is not the main error**: 76 of the levels solved again with the exact search (`GDLM_COARSE=0 GDLM_SCOREDIR=<dir>`), 20 cleared; the two guesses lie 0.28 apart, both about 0.9 off. (Both are our solver's ways; a player's may still differ.)
- **Reading, measured the same evening** (`tools/readscore.js`, then `tools/judgelab.js --reading`; 497 levels, mean of 4 shuffles, steps off: all / 2-9 stars / demons / blind set; without it 1.077 / 0.992 / 1.444 / 0.962):
  - blocks and hazards on screen ahead + hazards that move close by within 0.75 s: 1.064 / 0.975 / 1.451 / 0.933. A small gain on the starred levels, none on demons;
  - **orbs within reach that must be left alone**, a minute: 2-4 stars 0.7, 5-9 stars 2.9, easy and medium demons 8.2, hard and up 13.1. 1.050 / 0.987 / 1.321 / 0.954, and it still adds on top of a level's age (demons 1.180 -> 1.125);
  - the three together 1.054 / 0.989 / 1.336 / 0.952. Decoration on screen, hazards switched on close by, the player's up and down, jumps of the view, invisible pieces, mirror portals: nothing that holds on the blind set.
  - Not put in the judge: 1 % nearer on the blind set is too little for measuring every level (and every seed of ours) a second way. Worth it for demons once there are more rated ones.
- Every addition leaves the starred levels at 0.93 to 1.0 off. Perhaps much of that is chance in the ratings themselves; a way to measure that is open (e.g. near-copies and remakes of one level with their own ratings).

### How tight the tightest part of a rated level is (2027-01-02)
`node tools/ratejudge.js tightest` -> knowledge/levels/rated_tightest.json: per level the smallest ms of its 6 s parts (as the judge prints "hand steady to N ms"), 508 community levels (blind set included) + the 22 mains, by rating.
**Build to the quarter and middle columns, not to 5 % or 10 %**: most of these plays are our solver's, and the 3-4 ms at the low end of 6-star levels are more likely a tight way it took than what the level asks (not checked level by level).
A press that takes a dash orb in flight counts as told by the orb since the same day (`told` in lib/rating.js, mark a[14]; `tools/ratedscore.js dash` marked the older measurements: 20 of 360 dash-orb presses are in flight, the fit does not move).
The 22 mains were measured before the mark: their next measuring on the PC adds it.

### The neutral judge (2027-01-01) -- the last word on how hard a level is

Evgeni: "I want you to be able to judge properly ... a judge would be neutral and see according to other ratings ... maybe not all sections everywhere are exactly
the same, and some may be unbalanced, but that's also part of the difficulty assessments. And we have the main levels ... and many other levels that we played."

```
node tools/ratejudge.js levels/x.gdlvl     # the rating, the real levels it is most like, every part beside real parts, balance, clicking
node tools/ratejudge.js fit --write        # learn it again after new levels are measured (tools/ratedlevels.js ours; fetch; ratedscore.js)
```

- **Neutral:** it is given the play of a level and nothing else (no brief, no spec, no rating wanted: `node tests/ratejudge.js` checks the source). The builder is corrected by it, never the other way.
- **What it compares with:** 303 rated levels (2027-01-02) cut into parts of 6 s (knowledge/judge_ref.json): the drawn ones, about 130 we cleared, and RobTop's 22 (`ratedscore.js mains`, on the
  PC; their steps are the faces the game gives them, MAIN_STEP). A part's hardness is learned from the parts of levels of every rating; its name ("plays like a part of 8 stars") comes from lining
  up all parts and all ratings from easiest to hardest. The level is the SHAPE of its parts (10, 30, 50, 70, 90 % and the hardest, and its length), so unevenness counts; its rating is that of the 12 levels
  nearest in shape, averaged with a straight-line fit.
- **How good:** on levels it never saw 1.15 steps off, rank 0.89 (the whole-level model above: 1.47 and 0.78 on its own 164). It calls Stereo Madness 3 stars, Jumper 6, Theory of Everything 2 9 stars, Clubstep an easy demon. It
  pulls to the middle: easy and medium demons come out a step low on average, 2 stars a step high.
- **Read its number beside what real levels read**, not beside the scale: on levels it never saw, real easy demons read 6.9 on average, medium 7.1, hard 8.7, insane 9.5, extreme 12.0
  (judge_ref.json `test.at`; easy demon = 8, medium = 9). So a build for a medium demon is there at about 8.4, and pushing it to 9 makes a hard one.
- **It measures the route a level was built on** (`tools/planned.js builtRoute`: the plan, else the spec's seedPresses). GDLM 141 on a solver's own route read 9.0 and on its real one 8.2: the solver wobbles 9.7
  clicks/s through a wave its plan flies at 4.2, and counted one 8 ms click at a join as skill.
- **Spam is not difficulty (2027-01-02).** Evgeni on GDLM 141 v2: "a lot of spam ... fake CPS and not real difficulty ... The path is much more defined" in Deadlocked and Theory of Everything. Measured: how much of the time between
  the inputs before and after it a click may move (`told` in lib/rating.js). Over about 60% free = the player's own rhythm, tapped to stay in the air: 53% of our swing's inputs and 23% of our waves', against 2% of Deadlocked's wave, 0% of Theory of
  Everything 2's, 9-23% of the mains' ships; a whole level: 28% against 5 to 16%. Fast tapping also made its own "tight" windows, since a click cannot pass its neighbours. Now: a flying click is priced by how far the level decides it;
  clicks a second in ship / wave / swing no longer count in the judge; nor does the share upside down (a plain row of blocks on its head read as a demon). Held-out levels come out as near as before (1.28 steps against 1.25, 230 levels);
  141 fell from 8.4 to 7.7. `ratejudge.js` prints the share and flags `SPAM` over 18%. Solver routes wobble in the air, so only routes that cleared in GD (the mains) are the yardstick for that share.
- **Still wrong, known:** 141 (7.7) reads above Deadlocked (7.3 unseen), which Evgeni does not believe. Not seen by it: surprises, moving blocks, memory; and it pays an even level (141's parts span 1.2 steps, real ones near it 4.7). Easy
  and medium demons read almost alike (6.9 and 7.1): say "easy or medium demon", and read the printed "real levels that read so".
- **Defined paths in the generators (done 2027-01-02).** Own rhythm = the share of a piece's flying inputs that are the player's own. `tools/flyphrases.js` `ownShare` measures it on the full windows (planOnly windows read far too tight), the
  phrase choice pays for it, `tools/flybench.js` fails a piece over 16%, and typebuild marks down a seed over 8%. Before / after, by tier: swing easy 41 -> 0%, hard 8 -> 0, extreme 13 -> 0; wave 19 / 15 / 8 -> 8 / 5 / 4; ship 23 / 24 / 37 ->
  3 / 13 / 5. What did it: fewer inputs (a swing flip every 64-90 ticks, a ship switch every 36-60, but for what keeps it in the band), tighter walls right where the input is, and a wave's corner close to the line it turns from
  (knowledge/section_types.md "The path says when to click"). The recipes are measured again and `felt` no longer pays clicks a second in the air.
- **What the cleared levels teach (2027-01-02).** Evgeni: "not just solving, but the point is to understand ... where the difficulty comes from ... the loop with the judge". `node tools/levelscheme.js <id | all --write>` = the
  scheme of a cleared level (sections, hardest places, clicks that decide it, DETOUR? where our route looks harder than the level's own way). Over the cleared rated levels:
  - What goes with the public rating (rank): the steadiness a hand needs 0.85-0.88, clicks a second 0.82, the tightest tenth of the clicks 0.80, the busiest 3 s 0.75, room in the air 0.70, upside down 0.67; length only 0.35.
    The tightest tenth: about 200 ms at 2-5 stars, 155 at 6-9 stars, 135 in easy demons, 85 from medium up. How long the solver searched or how often GD killed our route: about 0. Hard for the solver is not hard for a person.
  - **A click you can buffer asks for no timing.** Evgeni beat Claude Slop twice; its hard part is "a spike in difficulty, that blue orb timings that you cannot buffer". Measured (tools/ratedscore.js `buffers`: how early each press may come and be
    held): 23 of its clicks cannot be buffered, 13 of them from 60 to 80 s, 3 in the 40 s before. On 130 rated levels the tightest tenth of the bufferable clicks says nothing about the rating (rank 0.04), of the others 0.66.
    Such clicks no longer count as tight (lib/rating.js FREE_EARLY, 150 ms); held out 1.19 steps off instead of 1.23. To BUILD a spike on purpose: orbs whose early press kills; to take one away: let the orb be met first.
  - **Clicks within half a second of a change** (mode, speed, gravity, size) go with the rating (rank 0.63) beyond what the judge had: their share is now part of a level's shape (lib/judge.js afterChange), 0.02 to 0.04 steps nearer in each of four
    ways to split the levels. Small, but it is the first bit of "reading" the judge sees.
  - **Ratings have an age.** Demons from 2013 (id under a million) play 1.5 steps easier than their demon says today; main levels' demons 1.1 too. Levels of 2016-17 play 0.4 harder than their stars.
    Known, but leaving the 2013 levels out of the reference, or counting their demons 0.5 to 1.5 steps lower, brings newer levels no nearer as a whole (1.10-1.13 either way; demons and stars trade), so they stay in.
  - **The shape of a real level** (149 cleared or measured, knowledge/ladder/schemes.json): its hardest 6 s play about 3 steps over its middle part and 6 to 7 over its easiest; from hard demons up it is more even (1.5 over the middle).
    The hardest place is as often in the first third as in the last: a real level does not save it for the end. For their share of the time, balls hold the hardest place most often (1.4 to 1.9 times), and in easy and medium demons the ship hardly ever (0.2).
  - One brutal spot in a calm level was NOT the reason for the misses: whole-level measures of it added to the judge made unseen levels no nearer.
  - **Evgeni's own deaths** (124 full tries, counted on his PC by tools/mydeaths.js, the numbers stay there; corrected twice on 2027-01-02, 82 % was a count of fewer builds): the judge's points are where he died 75 % of the time
    (chance 50), clicks alone 67 %; main levels 87 % (14 deaths), online 91 % (11), our own 72 % and there no better than clicks alone (70 %); practice tries are chance. What it misses: inputs in quick succession (Two Moons Rising's wave), clicks
    with plenty of time that came late or never (reading, rhythm), and a second way through a level (HouseAdventure: tries that flew another way than the measured route are left out).
    Tried for the first: inputs that come before the last one's own room is over, whole level and the busiest 5 s, all modes and flight alone. It says nothing about what the judge gets wrong on 160 rated levels (rank with the misses 0.01 to 0.07), so it is not in:
    clicks a second already carries it there, and a solver's route wobbles in the air, which hides it. Worth trying again on routes flown in GD.
    Tried for the second (302 levels): how much the gap between ground clicks changes, how often it repeats, long pauses, how many different gaps: all 0.00 to 0.09 with the misses, so clicks alone do not show reading or rhythm. It needs what is SEEN (how long
    before the click its orb, spike or landing is on screen) and the song, not the timing of the clicks.
  - A reading far above the rating can be our own mistake: GhostTown (5 stars) read as an extreme demon because one-way blocks and pieces that had moved away were measured as walls (fixed: GDLM_ROOMDYN). Look at the play before blaming the level.
- **Against Evgeni's word:** GDLM 141 v1, asked as a medium demon: he says insane, only the wave near medium. The judge: easy demon, its waves medium to hard demon, 8 of the other parts 7 stars to easy demon,
  and 4 of 13 parts hanging on ONE tight click ("it's only timings"). So the builder (not the judge) counts a part that clicks slower than such levels do, or hangs on one click, as easier (`felt`, tools/ratesections.js).
- **A cube does not get past about 2 clicks a second** (orb chains, gravity and pace 2.2 tried, 1.8-2.2), in real demons neither (1.5-2.3): a demon's speed comes from waves, balls, swings and spiders.
- **The 2024 table's demon flag is false on every level**: 7,400 demons, and 45 we had cleared, were left out until that was seen. Stars = 10 is the demon.

**Choke points.** A try ends where the steadiness a level asks runs out. `chokes()` shares the deaths out over the level at exactly that steadiness and names
the worst 4 s with the reasons a player would give: narrow flying, one tight click among easy ones, several in a row, fast clicking, a click forced right
after a portal, upside down, mini, faster, far harder than all before it, late in the run, any extra click kills. In one 5 s place a level of 2 to 5 stars
has about a third of all its deaths.

**What neither knows.** No human deaths went into it, only ratings. A level our solver does not clear in 25 s gives no reading, and that is nearly half of
them and most of the demons, so the top of the scale rests on few levels (the table's "measured"). Looks that hide the way, memory, and a song that does not
fit are not in it. Parts that move or hide are counted but carry no weight. A rating is a vote: two levels of one rating may be three steps apart to one player.

**Building to a rating.** A brief with `"rating"` (tools/ratingplan.js): each part gets a step of its own (drops over the rest, breaks under, the last
drop the hard spot, and the parts' mean 1.2 over the rating asked: in 69 real levels the 8 s parts play like the whole on average and the hardest of them 2 to 4
steps over it; our first 8-star test, even parts asked a little under 8, came out at 6), and
the way to make it -- tier, clicking pace, speed, a wave's gap -- from what every generator was MEASURED to play like (knowledge/rating_recipes.json), a
neighbour's speed and pace left out. typebuild then rates every seed it checks and takes 120 points a step off one that misses. `tools/ratebuild.js` measures the
built level, shares the miss its parts do not explain between all of them, adds each part's own, and builds those parts again. Found on the way: a generator's tier name says little across modes (an "extreme" spider at 1x
played like 6 to 7 stars, an "extreme" cube like a medium demon), and our waves clicked 1.2 times a second at every tier, so waves got legs of a quarter beat (pace 1.5 and up).

**The coarse search first.** For a level nobody has a route for, `GD.solveSweep(w, {coarse: true})` cleared 4 of the first 5 levels in 1 to 6 s that the exact
sweep had given up on after 40 s: try it first, always.

**The three test levels:** GDLM 142 asked 4 stars, measures 4; 140 asked 8, measured 7 to 8 by the first fit (69 levels) and 6 by the one on 164, where length counts for more (it is 48 s; rated 8 stars average 80 s); 141 asked a medium demon, came out as an easy demon, about a step under what was asked (47 s long it was 9 stars: a ball tops out at 9 stars and short levels play easier; 81 s with ten parts). A level's parts play 1 to 2 steps easier in place than
alone (BUILDS.md), so a demon needs the second round.

**A first word from a person:** Evgeni on Claude Slop, 2027-01-01, "the insane is not really insane": the measure says about 6 stars for the whole level. So they agree. Write every such word of his down here: it is the
only human check there is.

**To carry on:** `node tools/ratedscore.js --cap 25` measures what is missing (resumable, one of each step at a time), then `node tools/ratedfit.js --write`,
`node tools/ratesections.js table --write` and `node tools/ratingdoc.js`. Open: more demons with a route (the ladder thread's clears come in by themselves);
Evgeni's own word on the three test levels (GDLM 142, 140, 141) is the first human check of the builder.


### Tighter than real levels (2027-01-02)
The tightest six seconds of each main level, as the spread of a hand that still gets through: Stereo Madness 33 ms, Cycles 25, Clubstep 21, Deadlocked 20. GDLM 141, asked medium demon,
ended on a wave of 5. `tightest(step)` in tools/ratesections.js is the line no part of ours may go under: the 25% column of 508 rated community levels
(knowledge/levels/rated_tightest.json, `node tools/ratejudge.js tightest`): 30 ms at 4 stars, 21 at 6, 13 at 8, 12 at easy demon, 7 at medium demon; the lower columns are likely a tight way
our solver took. Seeds under it lose 60 points and up; ratebuild names such a part and builds it again. The wave had got in because all its seeds failed the check's own run-up and none was judged (tools/typebuild.js "DEAD BEFORE IT BEGINS").

## The measure

A level is hard when you must get many inputs right in one go and some leave little room.

1. **The route a person plays.** The solver finds the fewest presses, which often means holding
   through a whole staircase (the cube jumps again on each landing). `humanize()` turns every
   cube-mode hold into one tap per jump or orb it caused. A tap keeps the button down about
   100 ms (assumed), so a press a little before landing still jumps. Each change is kept only if
   a replay gets as far. Ship and dash-orb holds stay. The viewer shows this route.
2. **Window per input.** How much earlier or later the input can come and the run still lives.
   It is measured by shifting the input and replaying. After a mistimed input the player holds
   it at least 67 ms. A short look-ahead then tries any inputs at 60 fps frame boundaries, and
   the shift is inside the window if some continuation lives 0.5 s past the next input. The
   search goes up to 200 ms each way. On cube-only levels this matches the exact solver's
   windows, or is narrower.
3. **Chance per input** = (1 - LAPSE) · erf(w/2 / (SIGMA·√2)). SIGMA is the spread of the
   player's timing error. LAPSE is the chance of fluffing an input whatever its window: a
   misread, a slip, a late reaction.
4. **The route a player picks** (`easierRoute()`, the user: "when there is a hard timing, we
   avoid it ... if the timing is easier (the orb), it should usually be the path"). Around every
   tight input (under 60 ms; cube, ball, UFO, robot, spider -- not the steering modes) it tries
   about 2300 other routes over 1.5 s before to 1.2 s after:
   - drop the input, or move it up to 600 ms;
   - add one tap anywhere (an orb the solver skipped);
   - drop it and tap once or twice in its place (a jump and an orb onto a platform).
   A route counts only if every new tap does something (a jump or an orb) and the run lands back
   on the original path within 2 s. One candidate per distinct sequence of jumps and orbs is then
   judged by its **joint chance**: every input on the stretch gets its own timing error at once
   (normal, SIGMA), none is re-planned, 200 seeded samples, the same draws for every route. It
   must beat the original by 0.02 in log10 attempts, and so must the usual windows. The joint
   chance is what stops fake routes. An early jump, then a held press that jumps again on landing,
   has a wide window for each input alone, but the landing spot hangs on the first jump, so
   together they are as tight as the jump they replace. `tests/route_choice.js` has that case, a
   real orb route over a triple spike (0.039 -> 0.007) and a lone spike that keeps its jump.
   `node tools/difficulty_route.js <n | file | community id>` shows a level with and without it.
   The report writes the chosen route into `local/official_NN.json`, so the viewer replays it.
5. **Settling after a portal.** An input whose window closes less than SETTLE = 300 ms after a
   portal switch gets its chance scaled by (ms from the switch to the window's end) / 300, at least
   0.02. A player's own orb flip does not count; only portals do.
   - **The evidence.** The user's attempts in the physics session's `local/real_stats.jsonl`
     (`node tools/real_stats.js`), 2026-11-23:
     - GDLM 44 v5's wave entrance: the cube lands on a block, takes the wave portal at its end and
       must hold within ~13 ticks or slide off. The window is 92 ms and closes ~54 ms after the
       portal. It passed 1 of the 5 times it was reached.
     - GDLM 46's jump after the wave exit: a 129 ms window opening ~42 ms after the switch. It
       passed 1 of 2.
     The windows alone give ~100% for both. Maximum likelihood for the ramp is 315 ms (an
     exponential, τ 245 ms, fits as well).
   - **Effect.** GDLM 44 v5 goes from 1.1 to 3.0 expected attempts (the user: 7, not beaten).
     GDLM 46 goes from 1.2 to 2.1 (beaten on attempt 7).
   - **Caveat.** My window measure flags slightly different inputs than the physics session's
     careful `tools/press_window.js`. On 44 its window closes 113 ms after the portal. On 46 it
     flags the wave entry and gives the post-wave jump a wider window, because the look-ahead
     re-plans. Seven tries on two levels; refit as real_stats grows. `opts.settle = false` turns
     it off.
6. **Score** = log10 of the expected attempts to beat the level in one go, -Σ log10 p
   (1.0 ≈ 10 attempts). `/min` is the same per minute of the part the sim covers.
   `practiceDeaths` = Σ (1/p - 1).

Reported beside the score:
- inputs and inputs/s;
- tight inputs (under 60 ms) and the longest streak of them;
- ship gap (free height around the ship's path);
- hiding triggers (move, alpha, toggle and spawn triggers the sim ignores: memory parts);
- `quickRecoveries`: presses whose window closes under 150 ms after a landing.
- `forcedAfterSwitch`: inputs whose window closes under SETTLE (300 ms) after a portal switch
  (mode, speed, gravity portal, size). These are IN the score (item 5). `afterSwitchMs` per input.
- `chainExtra`, `worstChain`: how much more the level costs if quick chains (jumping-mode inputs
  under CHAIN_GAP = 300 ms apart, assumed) are not corrected; only with `chains: true` (tools/balance.js), 200 replays a chain. Joint chance of the chain versus the
  product of its windows; not in the score. See Open 3.
- `room`: free height per flying mode, counting blocks AND hazards, min and median in units
  (30 = a row). The user found GDLM 44's wave "slightly too difficult" with the same windows as the
  rest. It had 2 rows of room where the ship had 5.
- `touchesPerMin` (orbs, pads, portals the path touches), `switchesPerMin` (mode, gravity or
  speed changes) and `restsPerMin` (gaps of 1.5 s or more with no input). The knowledge session's
  91 community levels (knowledge/levels/low_tier_stats.md) say Hard differs from Normal mostly by
  this kind of density, not by tighter timing.

Apart from `forcedAfterSwitch`, none of the extras are in the score yet; each rests on a level or two.

## Calibration on the player's own runs

`tools/runs.js` reads GD's progress bar from a recording. It finds every normal-mode attempt and
the % where it ended, tells levels apart by how fast the % rises, and ignores other windows. It
takes about 6 s for 3 minutes of video. Runs from 2026-11-22:

| level | device | attempts | ended at |
|---|---|---|---|
| cube timings (examples/) | keyboard | 5 | ~57, 15, 45, 12 blocks; beaten |
| Base After Base | keyboard | 5 | 21.4, 19.1, 67.4, 2.9 %; beaten |
| Stereo Madness | mouse | 1 | beaten |
| Time Machine | mouse | 1 | beaten |
| Electroman Adventures | mouse | 1 | beaten |
| Jumper | mouse | 2 | 58.8 %; beaten |
| Hexagon Force | mouse | 2 | 44.6, 89.6 % |
| Blast Processing | mouse | 1 | 79.4 % |
| Geometrical Dominator | mouse | 1 | 72.0 % |
| GDLM 42 (style session) | mouse | 8 | all 7-14 %, not beaten |

`node tools/difficulty_fit.js` fits both numbers by maximum likelihood on every recorded attempt
(19 attempts on 9 levels; an attempt that died at x% passed every input before x% and failed the
next). It gives **SIGMA = 13 ms, LAPSE = 0.75 %**, which predicts cube timings 5.6 attempts
(real 5), Jumper 2.8 (2), Base After Base 2.6 (5), Stereo Madness 2.5 (1) and Time Machine 2.9 (1).

Tight inputs get the widest working moment, not the solver's. The sweep's route can be needlessly
tight: at Jumper's 76% it lands on a slab corner past a spike, an 8 ms window, while the usual
route has about 117 ms (found by the physics session). An input under 60 ms is rescanned over
±200 ms. A moment counts only if the press there jumps or uses an orb, since a press that does
nothing plus a re-press is not a route. The widest stretch that lives becomes the window.
Jumper went from 25 expected attempts to 2.4. Earlier, with no lapse term, Base After Base came out at
1 attempt: all four deaths there were where the windows are 108-400 ms. They were lapses, not
timing misses.

`tools/save_stats.js` reads the player's lifetime attempts per official level from the save
(read-only, kept in `local/`). All 22 are beaten; Clubstep took 1886 attempts, ToE 2 3258 and
Deadlocked 3951. The others took 39-560. The game writes the save only now and then, so a
session's attempts show up there late.

The same tool also writes `local/difficulty/user_stats_online.json`: every level in the save (the 22 main ones and every
online level he played, GLM_03), its tier from stars / demon type, done (normal 100 or `c_<id>` in GS_completed), attempts,
jumps, best normal and practice %, and the save's totals (GS_value 5 = demons beaten). His beaten demons with attempt
counts are calibration data for the model: `tools/fetch_level.js <id>` pulls one for measuring. Unconfirmed: that the
save's k76 demon type uses the server's numbers (3 easy, 4 medium, 0 hard, 5 insane, 6 extreme) -- check a known demon.

## Against the official levels (the player's route, SIGMA 13, LAPSE 0.75 %, SETTLE 300 ms)

**Current status of every official level: `node tools/measures.js official` (knowledge/measurements.jsonl).** It
shows solved / difficulty / taste per level with STALE where the physics, route or model changed since. As of
2026-11-24 night every row below is stale: no official level has been re-solved since 46672ee (no landing buffer),
see PHYSICS.md "Handoff: the solver session". `difficulty_solve.js` and `difficulty.js` record there by themselves.

Report7, 2026-11-23, with route choice and the settle factor. Solved into the shared `local/` and
tagged with their physics commit (`tools/difficulty_solve.js`). Rows 7, 17, 19 and 20 were re-solved
by the physics session (7, 17 on 7924db0-61f17d3; 19, 20, 22 on 119344c: wave edge rules, the
intended route, outline pieces solid, quarter-turned teleports). The rest are
on 1503b03 and may take a different route on today's sweep, which prefers routes that take every
portal and orb and keep off walls. Their `physics` stamp shows which are stale. 17 of 22 are beaten
in the sim; Fingerdash stops at 6% at a black orb where gdsolver's real-game plan stops too.

| # | level | rating | covers | inputs | tight | min ms | score | /min | your attempts |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Stereo Madness | Easy 1 | 100% | 119 | 0 | 63 | 0.40 | 0.29 | 353 |
| 2 | Back On Track | Easy 2 | 100% | 111 | 0 | 100 | 0.36 | 0.27 | 39 |
| 3 | Polargeist | Normal 3 | 100% | 142 | 0 | 100 | 0.46 | 0.31 | 47 |
| 4 | Dry Out | Normal 4 | 100% | 127 | 0 | 100 | 0.72 | 0.54 | 64 |
| 5 | Base After Base | Hard 5 | 100% | 126 | 0 | 67 | 0.42 | 0.30 | 58 |
| 6 | Cant Let Go | Hard 6 | 100% | 127 | 0 | 71 | 0.42 | 0.32 | 150 |
| 7 | Jumper | Harder 7 | 100% | 160 | 1 | 58 | 0.80 | 0.56 | 173 |
| 8 | Time Machine | Harder 8 | 100% | 136 | 1 | 54 | 0.61 | 0.39 | 204 |
| 9 | Cycles | Harder 9 | 100% | 108 | 0 | 63 | 0.63 | 0.48 | 127 |
| 10 | xStep | Insane 10 | 100% | 115 | 6 | 17 | 1.21 | 0.90 | 114 |
| 11 | Clutterfunk | Insane 11 | 100% | 159 | 1 | 42 | 0.81 | 0.52 | 456 |
| 12 | Theory of Everything | Insane 12 | 100% | 112 | 3 | 58 | 2.89 | 2.11 | 170 |
| 13 | Electroman Adventures | Insane 10 | route skips the UFO portal at block 528: no number | | | | | | 285 |
| 14 | Clubstep | Demon 14 | 100% | 161 | 5 | 33 | 2.42 | 1.70 | 1886 |
| 15 | Electrodynamix | Insane 12 | route skips 3x (664), ball (839), cube + size (898): no number | | | | | | 560 |
| 16 | Hexagon Force | Insane 12 | 100% (saved route now stops at block 563: re-solve) | 136 | 0 | 63 | 0.79 | 0.55 | 249 |
| 17 | Blast Processing | Harder 10 | 78% | 125 | 1 | 58 | 0.84 | 0.66 | 203 |
| 18 | Theory of Everything 2 | Demon 14 | route skips the 2x portal at block 501: no number | | | | | | 3258 |
| 19 | Geometrical Dominator | Harder 10 | 100% | 206 | 0 | 67 | 1.43 | 0.89 | 191 |
| 20 | Deadlocked | Demon 15 | 58% | 141 | 7 | 17 | 3.69 | 3.84 | 3951 |
| 21 | Fingerdash | Insane 12 | 5% | - | - | - | - | - | 296 |
| 22 | Dash | Harder 10 | 100% (beaten in the sim 2026-12-01: 178 inputs, 93.5 s; PHYSICS.md "Dash's 3x ship at block 780") | | | | | | 477 |

Fingerdash is left out: a sim bug stops it at block 55, being fixed by the physics session.

**No secret ways (the user, 2026-11-23: "if the solver skips something, its 99% wrong").** A route that
skips a portal gets no number: on an official level it is a physics bug at that portal (listed with the
physics session). `node tools/skips.js [n]` checks every saved route: a portal counts as taken only when the
sim fired it (a box overlap is not enough: Electrodynamix's mini ship clipped a cube portal's corner by 6 units
and stayed a ship -- the user saw it in the viewer at 71 s). Not a skip: a portal that would change nothing
there, a twin with the same effect in the same column that fired, or one more than 2 blocks off the route
(decoration; physics' rule: Theory of Everything's six end portals hang 26 blocks above a floor route). Four
skip: Electroman (UFO 528), Electrodynamix (3x 664, ball 839, cube + size 898), Theory of Everything 2 (2x 501),
Dash (cube + 1x 91); physics re-solves them under the rule now in lib/physics.js. Their old rows were 0.72 /
2.26 / 1.55 / 1.80. Hexagon Force's saved route no longer finishes on today's physics (its numbers are from the
older route, kept until the re-solve).

**Rank agreement over the other 17** (`node tools/difficulty.js --cached`, from the report's cache):

| | per minute vs stars | score vs stars | per minute vs your attempts |
|---|---|---|---|
| route choice, no settle factor | 0.64 | 0.55 | 0.46 |
| **with settling after portals (in use)** | **0.85** | **0.88** | 0.47 |

(Over 21, skipping routes counted, it was 0.67 / 0.64 / 0.64 and 0.82 / 0.88 / 0.60.)

Stars vs your attempts is 0.73. Before route choice and the physics updates it was 0.66 / 0.61 /
0.66 (report6), and 0.59 before that.

Route choice (`easierRoute`, report6) changed two levels. Electroman's 8 ms UFO tap became an
extra flap 0.9 s later, which makes up for an off-time first one (1.08 -> 0.48 then). Clutterfunk's
50 ms cube jump became two taps. Every other tight input is ship, wave or swing steering, or had no
easier route.

The settle factor is what lifts the upper levels: Insane and Demon levels have many inputs right
after portals (ToE 2.89, Clubstep 2.42, Electrodynamix 2.26, Deadlocked's first 58% 3.69).

What it gets right:
- **The Insane and Demon levels score highest:** ToE 2.89, Clubstep 2.42, Electrodynamix 2.26,
  xStep 1.21, ToE 2 1.55 (52%). Most of it is tight inputs (2-7 per level against 0-1 up to
  Harder) and inputs right after portals.
- **It fits the player's attempts** on the levels they played (calibration above).

What it gets wrong:
- **Easy to Harder are still close,** 0.27-0.56 per minute. Dry Out (Normal) and Jumper (Harder)
  rise with the settle factor, the rest stay ~0.3. The layout model above separates them into two
  bands; timing does not.
- **Hexagon Force, Electroman and Clutterfunk (Insane) score like Harder** (0.5 per minute).
  Route choice found easy routes in Electroman; their difficulty may be in parts the sim plays more
  easily than people do (dual, reading the UFO), or in density (Open 1).
- **Dash (26%) and Deadlocked (58%) per minute** rest on partly covered levels.

### What windows and CPS explain (2026-11-23)

The user: "these frame windows (timings), and cps, somewhat determine the difficulty of levels". They do,
roughly. Rank agreement (Spearman) with the stars over the 17 official levels the sim covers without a skip, each measure
alone (`node tools/difficulty_parts.js`):

| measure | vs stars | vs your attempts |
|---|---|---|
| clicks per second | 0.40 | 0.50 |
| tightest window | 0.73 | 0.69 |
| share of inputs under 60 ms | 0.68 | 0.46 |
| windows alone (summed miss chance) | 0.55 | 0.49 |
| windows per minute (windows + CPS) | 0.64 | 0.46 |
| full model (+ settling after portals, route choice) | **0.88** | 0.51 |

So windows plus CPS get about two thirds of the ranking (0.64); CPS alone is weak (a busy level is
not necessarily a hard one); the tightest single window alone does better (0.73). The time to settle after a
portal adds the rest of what is measured (0.64 -> 0.88). Not in any number yet, and likely the rest: reading and memory (blind or fake
routes, first-try sight-reading), visibility (deco, camera, speed), and consistency over length (one
hard spot at 90% costs more attempts than at 10%). The user's own attempts follow the stars at 0.73.

Which windows: measureWindows in lib/difficulty.js (lenient: a moved input counts as hit when the rest of
the run can still be re-planned around it, as a player corrects). Since main 05abaf7 it is THE window for
every tool: lib/windows.js inputWindows calls it (viewer, tools/windows.js, score.js); the strict variant
(every other input fixed) is opt-in. A tap moved earlier is held until its own release (2026-11-24): a
player holds through a landing or into an orb, which fires on contact -- GDLM 50's land-and-jump taps went
from 25 ms (no early side) to 221 ms; buffered orb takes read wide. Open, from physics: a re-planned window can come out narrower than the strict
one (GDLM 60's dash-orb release, tick 3052): it should contain it.

### Human cost: which valid route a person plays (2026-11-23)

**Known flaw (2026-11-24): a cube hold through an auto-jump chain is ONE input** to humanCost, where the same
jumps tapped are one input each. So the solver's raw holds look cheaper. naturalPlan's last step ("keep the
solver's route when its cost is lower") saved GDLM 64 v2's 14 holds, up to 6.5 s each, as its "human" route.
score.js then read them as 14-27 block prejumps and a 6 s ending. Guard in lib/natural.js: the raw route can't win
with more cube holds over 0.6 s. With the guard, 64's route has 0 holds and still finishes (153 presses, 56 s
re-plan). Still open: humanCost itself should count each jump a hold rides, e.g. the landing-buffer window per
re-jump. Then the guard can go.

The user: the natural route is "the valid route with the lowest human cost". `humanCost(w, events, opts)` in
lib/difficulty.js returns `{ cost, terms, actions, complete }`, lower is better, in log10-attempts units:
`windows` (the difficulty score of exactly this route: lenient windows, settling after portals; no humanize, no
route choice -- the caller's candidates are the choice), `presses` 0.01 each, `centre` 0.02 x how far each input
sits from its window's middle (0..1), `marks` 0.05 per jump mark (its pieces within 45 units are one) with no
jump within 60 units (a jump, flap or orb firing: a held button jumps again on landing), `beat`
(opts.beats, off by default) 0.005 x seconds off the nearest beat per press. Wall clearance and mid-corridor
flying: `clearance` 0.1 per second a flying mode (ship, UFO, wave, swing) spends nearer a wall, hazard or the
band's floor/roof than the corridor forces (closer than min(12, room / 4) units, room = the free height there, so
a tight corridor is not punished for being tight); presses in a flying mode cost 0.002 (hover taps are how a
person flies). Stereo Madness's first ship (the user: "it's unnatural to wait so late and fly up"): the solver's
floor-rider costs 1.4 in clearance; the natural plan now takes the centred line in both ship parts (close to a
surface 62% -> 2%, 43% -> 0%). `pointless` 0.05 per cube jump over nothing (lib/natural.js pointlessJumps: from the
ground, lands no higher, nothing under or near the arc; the user: dropping down a staircase is the intended way). The late climb at block 399.5 has a 213 ms window, so the window term does not
see that "fake timing"; riding the floor up to the wall is what makes it, and clearance charges for that.
Physics calls it from lib/natural.js to pick among candidate routes.
Speed: measureWindows keeps an exact cache per world (an input's window depends only on the state where its
search starts, the button over the span it can see, the input and where the run ends), so a candidate that
differs in a few inputs re-measures only those. GDLM 44 (17 s, a ship part): 32 s cold, 0.15 s again, 1.9 s with
one input moved (57 s without the cache; same cost to the last digit). `opts.fast` skips the tight-input scan
(~10% cheaper here, and a needlessly tight solver timing then reads tight).
After an edit: `GD.carryWindowCache(wOld, wNew, ranges, aToB)` copies every cached window whose look-ahead span
misses the edited x ranges into the new level's cache, renaming the object / trigger indices its state holds
(aToB from the incremental solver's diffObjects). GDLM 45: a moved spike or an inserted decoration re-measures in
0.1 s instead of 38 s, every window equal to a fresh measuring (`node tests/carry_windows.js`, heavy).
Across processes: `GD.exportWindowCache(w)` -> JSON (whole keys, ~1 KB per input: GDLM 43 29 KB) and
`GD.importWindowCache(w, data)`; the incremental solver keeps the export beside a saved route (local/, not committed).
Test: `node tests/human_cost.js`. Open: the weights are set by hand; fit `centre` on where the user really
presses in a window (physics brings those from the recordings).

### Where the sim stops (2026-11-23, physics 119344c)

The three unbeaten official levels each stop on a physics gap, not on a bad route: the route up to
each stop follows the level (it takes every portal). `node tools/stop.js <level>` prints the spot, the
killing object and what the sim thinks it is; `node tools/levelmap.js <level>` draws it (red X).

| level | stop | killed by | cause | owner |
|---|---|---|---|---|
| Deadlocked | beaten since 2026-11-25 | (was: sideways spike 421 behind a teleport exit) | the teleport portal's box sits 12 right of the object (the user's hitbox-on video); fixed in lib/objects.js | - |
| Dash | 9.5%, block 75 (2026-11-25; rotated gameplay is in the sim since the same day: the solver gets through the first turned stretch to x ~3890, block 130, where a red-pad jump meets a ceiling: fixed the same day, it was GD's flip-on-head-hit modifier 2866, PHYSICS.md "Gameplay modifiers"; the real-game plan now goes on to a swing stretch at block 179. Our solver's resume after it (2.0 h, the trap retry included) passes the ceiling, the slow-motion stretch and the swing, and stops 30 ticks into the SECOND turned stretch: x 6746, a swing turned to travel up at x 6735, block 225 -- next) | the id-392 spike row under the spider's down-tap | Dash turns its gameplay 90 degrees there (rotate gameplay, id 2900): GD takes the tap in the turned frame, sideways; the sim has no turned frames, and GD's own search kills an unturned tap on that row (gdsolver, lv22 t=1,737/1,745). Before the teleport was made GD's it reached 28% by a wrong landing | physics: rotated gameplay (PHYSICS.md) |
| Fingerdash | 6%, block 55 | id 1813, nothing visible there | 1755 / 1813 / 1829 / 1859 are GD's lettered helper blocks (OpenGD type 40), imported as 30x30 hazards by the "hitbox = hazard" fallback; Fingerdash has 36, Dash 22 | physics (lib/objects.js) |

With the helper blocks left out, Fingerdash's old clicks get to 6.7% (a saw: those clicks were planned
for the old death); it needs a re-solve once physics settles what the blocks do.

## Balance: how the score is built (tools/balance.js, 2026-11-25)

The user: "i want to see how the difficulty is decided". `node tools/balance.js <level | "GDLM NN" | official:N> [...]
[--html out.html]` splits a score into its presses: each press costs -log10 p, and that cost is three parts that add up:
**slips** (-log10(1 - LAPSE), the same 0.0033 for every press), **timing** (-log10 erf(...), a narrow window) and
**after-portal** (-log10 of the SETTLE factor). It prints the costliest presses and the cost per mode stretch; `--html`
fills `viewer/balance.html` (a page per level given, tabs between them, the main levels' scores as a ladder). GDLM levels
use the saved route in viewer/routes.jsonl (FROSTBITE: 88 s in the cloud); official levels the cached
local/difficulty/scored_NN.json (seconds). The score it adds up equals lib/difficulty.js's (it warns when not).

What it showed first (FROSTBITE 2.66 vs Electrodynamix 2.65, same model):
- **The after-portal rule decides both.** FROSTBITE = slips 0.51 + timing 0.05 + after-portal 2.11; Electrodynamix =
  0.48 + 0.04 + 2.13. Without it both are ~0.55 (Polargeist level). FROSTBITE's "spike" at 69 s (block 760) is a ship
  press with a 275 ms window: wide, but it closes 71 ms after the ship portal, so its chance is cut to 23%.
- **Part of it is a measuring artifact.** A window's late end is searched up to MAX_SHIFT (200 ms). A press whose window
  is still open there gets `afterSwitchMs` = the search limit, and the rule calls it forced. 6 of FROSTBITE's 9
  after-portal presses are 404 ms windows "closing" exactly 200 ms after the portal: 1.06 of its 2.66. Exempting
  late-open windows (`settleOf(a, settle, true)`, `D.SETTLE_LATE_OPEN`) gives FROSTBITE ~1.6, Electrodynamix 2.35, and on
  the 21 main levels Spearman vs stars 0.82 -> 0.84 but vs the user's attempts 0.87 -> 0.80. **Open, off by default**:
  the rule was fitted (SETTLE 300 ms) with the artifact in; exempting needs a refit of SETTLE on real_stats first.
- **The user's verdict (2026-11-25), and the v2 model it led to.** "The ship is very open, usually the timings there
  are almost fake. You could straight fly by tighter clicking ... the more it is open, the easier it is." "If all
  clicks are 200 ms, then its never a 7 star." "And even then, it can't spike the difficulty that much here. So some
  math is wrong." So `tools/balance.js` scores a second model, **v2**, beside the current one:
  - flying presses (ship, ufo, wave, swing) cost only the slip; the flight is scored by how open it is: per second,
    p = erf(slack / 2 / (FLY_SPREAD * sqrt2)), slack = free height around the player minus its size
    (`lib/difficulty.js flyRoom`; FLY_SIZE ship/ufo/swing 30, wave 10, mini x0.6; FLY_SPREAD 12 units then, 28 now: "The flight room, measured again");
  - the after-portal cut only on a jumping press whose window opens after the portal and really closes;
  - gravity play (the user: "gravity play should be counted as increased difficulty slightly somehow"): a jumping press
    made upside down or within 1 s of a gravity flip has its chance x 0.99 (GRAV_PEN, ASSUMED; FROSTBITE: 20 presses,
    +0.09);
  - dual (the user: "some people think hexagon force is harder than the demons because the two hard duals"): a press
    made while two players are on screen has its chance x 0.95 (DUAL_PEN, ASSUMED), flying presses too; "assymetric duals
    = even more" (the two in different modes: x 0.90, DUAL_ASYM_PEN); "reverse screen = bit more difficult (not very but
    it does add as its a bit unnatural)": a press after a mirror portal (45, until 46) x 0.98 (MIRROR_PEN). All assumed,
    ordered as he said; fitted with the rest.
  FROSTBITE: v1 2.66 -> v2 0.72 (presses 0.65 incl. gravity 0.09 + flight 0.07 over 38 s of 60-unit-slack ship). On the mains, v2's
  presses alone (no flight: RobTop's levels are only on the PC) rank worse (Spearman vs stars 0.57, v1 0.83):
  Clubstep's and ToE 2's difficulty is in their corridors, so the flight part is needed before v2 replaces v1.
  Mains measured on the PC 2026-11-25 (commit 0b7d53d): `knowledge/balance_mains_v2.json` (per level v1, v2, gravity and
  dual counts, flight room per second = `flyRaw`; numbers only). Fitted below. Since 2026-11-28 v2 is the score everywhere (section "v2 is the score").
- **The v2 fit (2026-11-25, `node tools/difficulty_fit_v2.js`, ~0.2 s, cached numbers)**: a grid over SIGMA, FLY_SPREAD,
  GRAV_PEN, DUAL_PEN (asymmetric = 2x) on 21 mains (Fingerdash not measured), objective = Spearman with the user's rank
  (x2), stars and his attempts. Results (rank / stars / attempts -> objective):
  v1 today 0.88 / 0.83 / 0.87 -> 0.86; v2 at the assumed weights 0.76 / 0.83 / 0.63 -> 0.75;
  **v2 fitted 0.92 / 0.94 / 0.80 -> 0.90**. Plateau within 0.01 of the best: SIGMA 25-30 ms, FLY_SPREAD 16-20, GRAV 0-0.01,
  DUAL 0-0.01. Picked SIGMA 28, FLY_SPREAD 16, GRAV 0.01, DUAL 0.01 (asym 0.02) inside it, on the side of his notes;
  tools/balance.js `V2`. What each feature earns (dropped from the best set): flight room -0.18, window width -0.10,
  gravity -0.01, duals 0.00. So **the data say duals add ~nothing** beyond their windows (Hexagon Force stays high on its
  timing alone), and gravity a little; the flight room and the timing carry the ranking.
  Two lessons: (1) the timing spread that ranks LEVELS is ~28 ms, twice the 13 ms fitted on the user's own runs -- a level's
  hard spots are judged by everyone who plays it, and 13 ms made every window over ~70 ms free (the Dry Out vs Time
  Machine problem); v1 keeps 13 until the runs are refitted with it. (2) The flight room's per-second min slack glitches
  (ToE 2 second 34 read 0 in a corridor the route flies: cost 9.6 alone); a 3-second median within one mode stretch
  (`cleanFly`) fixes it. Still off at the fit (his rank vs ours): ToE 3.09 (his 11th, ours 17th: its UFO seconds at 30
  units of slack), xStep 0.85 (his 13th, ours 7th), Jumper (7th vs 11th). 21 points and 4 weights: treat it as "around",
  his words; add community tier lists and his real deaths before trusting the third decimal.
  The balance page (`tools/balance.js ... --html`) shows the fitted v2 as the score, flight seconds as bars of their own,
  v1 in brackets; a main level measured only on the PC gets its flight and gravity / dual lump from balance_mains_v2.json.
  NEXT: readability features (below), the survival horizon (1-2 s) for windows. (v2 into score.js / the board: done 2026-11-28.)
- **Stats first, rules only name the features** (the user, 2026-11-25: "i dont want it to be too rule based, but rather
  more based on stats. but as humans play it the feeling of difficulty does make some difference, besides the timing
  themselves"). The v2 terms (flight room, gravity, dual, asymmetric dual, mirror, after-portal) are features, not
  verdicts: their weights get FITTED, never hand-set for good. Data, in order of weight: the user's real deaths
  (real_stats, recordings), the rated community levels with stars (the taste corpus, ~330; the 91 low-tier ones), the
  mains' stars and community tier lists, his own ranking. A feature whose fitted weight is ~0 is dropped.
- **Readability is a feature too** (the user, 2026-11-25: "we didnt even get to the visuals ... robtop levels which are
  like amazing for (besides geometrical) is the visible play"): how clearly the path and its hazards can be read adds to
  difficulty beside timing (Geometrical Dominator is the main level that hides it). Feature candidates, from tools we
  have: hiding triggers on the path (`hiddenTriggers` in lib/difficulty.js), prejumps (tools/sightread.js), hazard vs
  background contrast (tools/roles.js), deco clutter in the play lane (tools/lane.js), look-ahead seconds at speed
  (`lookAhead`). NEXT: compute them per main level and fit with the rest; not in v2 yet.
- **The user's own ranking of the mains** (2026-11-25): `knowledge/difficulty_rank_user.json`, easiest first (Back On
  Track ... Dash, then Hexagon Force = Electrodynamix, then Clubstep / ToE 2 / Deadlocked, Deadlocked hardest). A rough
  target, not an exact one (the user: "its not about fitting exactly, its just around. some are debatable in the
  community. there are many such tierlists in the net"): fit to tiers (a level within ~2 places is fine), and average it
  with community tier lists when we gather some. Spearman with it -- in-game stars 0.95, his attempts 0.80, v1 0.88, v2 presses only 0.58, v2 fitted (with flight) 0.92.
- **The timing curve is too steep for ordinary jumps** (2026-11-25, Dry Out 4* vs Time Machine 8*): with SIGMA 13 ms a
  window over ~70 ms is a near-certain hit, so Time Machine's eight 83 ms jumps cost 0.004 each, like a 300 ms one, and
  the two levels differ only by press count (v2 presses 0.48 vs 0.50). Refit SIGMA (or a spread that grows with
  speed / density) together with FLY_SPREAD on the mains' stars and the user's attempts.
- **Lone spike (fairness, not score)**: a jumping press under 60 ms among neighbours (±5 s) of 150 ms median or more
  is printed as SPIKE (knowledge/checklist.md "Fair"). FROSTBITE 8.2 s (the triple spike, 46 ms among ~296 ms).
  Sweep of the 29 GDLM levels with a saved route (2026-11-25): 9 spikes in 6 levels -- GDLM 43 (24.4, 25.6 s), 45 (3.9 s),
  69 (28.7 s), 70 (1.8 s; robot 28.3 and 61.6 s, 58 ms), 72 (8.2 s). Seven of them are 46 ms cube jumps: the triple spike at
  1x (45.8 ms whatever the run-up, tools/collab.js) dropped into a calm stretch. So the family is "a 1x triple in an easy
  part"; compose / collab should not place one there. v2 on the same sweep: every GDLM level 0.0-0.9 except GDLM 62
  (1.18: its hit-timed ship corridor, flight 0.98 over 13 s).
- Also open: a press whose window starts well before the portal (the 69 s one opens ~200 ms before it) can be pressed
  before the switch; the rule still counts it as forced.
  Hold vs tap (Evgeni 2026-11-28, after playing GDLM 79: "any assymetircal 'hold' vs no hold is very hard", "ship cube where you
  need to predict how many clicks and what to hold"; the other asymmetric pairs "are not so bad"): a press in a dual of a hold
  mode (ship, wave) and a tap mode pays DUAL_HOLDTAP_PEN 0.04 on top of DUAL_ASYM_PEN -- his words, not fitted.

## v2 is the score (2026-11-28)

Evgeni: "can you explain our scoring, stereo madness 0.9 bigger than cant let go" and "we want to have the difficulty score
somewhat decent". The board showed v1, which summed a slip and an after-portal cut on EVERY press: Stereo Madness's ship
was flown with 90 presses, and each first ship press after a portal (a 404 ms window) lost ~0.18 to the after-portal rule.
So a long easy level read harder than a short hard one. Now:

- **lib/difficulty.js `scoreV2` is THE score**: `GD.difficulty(...).logAttempts` = v2 (`logAttemptsV1` keeps the old one,
  `opts.v1` returns it), plus `stars` (about how many stars, on the mains' scale) and `v2.parts` (slips, timing, settle,
  grav, dual, flight). `difficultyLabel(score)` uses the v2 cuts (`label(x, true)` for a v1 number). The weights live in
  `DIFF_V2`; tools/balance.js, tools/board_mains.js (the boards) and tools/difficulty_fit_v2.js read them from there.
- **What changed in the model**, all fitted (`node tools/difficulty_fit_v2.js`, ~2 s on the cached numbers):
  - flying presses pay no slip; each flown second pays FLY_SLIPS (3) slips instead: a route's press count in a flight is
    the route's choice, not the level's;
  - a lower slip per jumping press (LAPSE 0.0025, was 0.0075), so length adds less;
  - the wave's press windows count at half their timing cost (WAVE_TIMING 0.5): the wave turns on the press, there is no
    float to correct with (his Deadlocked note below);
  - gravity 0.02 a press (0.01 fits as well; picked on his "reverse gameplay, which is inherently more difficult").
- **Fit** (21 mains, Fingerdash not measured): Spearman vs his ranking 0.94, stars 0.95, his attempts 0.77 (objective
  0.901; v1 0.866). His step-ups hold: Stereo Madness 0.30 < Dry Out 0.44 < Cant Let Go 0.56 < Clutterfunk 1.83 <
  Clubstep 3.62 (the fit tool prints this check). The ladder, easiest first: Back On Track 0.18, Polargeist 0.19, Stereo
  Madness 0.30, Dry Out 0.44, Base After Base 0.51, Cant Let Go 0.56, Blast Processing 0.81, xStep 0.90, Jumper 1.05, Time
  Machine 1.18, Geometrical Dominator 1.31, Cycles 1.35, Electroman 1.40, Dash 1.41 (scored on 17 s only), Electrodynamix
  1.54, Clutterfunk 1.83, ToE 3.06, Hexagon Force 3.24, ToE 2 3.46, Clubstep 3.62, Deadlocked 4.60.
- **Label cuts** (v2, since 2026-12-24): Easy < 0.25 < Normal < 0.47 < Hard < 0.7 < Harder < 1.25 < Insane < 1.95 < Demon (before:
  1.45 and 3.4, when the flight room read every ToE-like level double). Stars = 9.26 + 9.17 log10(score), least squares on the mains
  (a reading aid only). Our levels' labels move with this: a brief's
  `difficulty.label` target is now read on the v2 scale (score.js gate "difficulty").
- **Still off**: ToE reads too hard (his 11th, ours 17th: its UFO seconds at ~30 units of slack); xStep too easy for him
  (13th vs 8th); Polargeist just under Stereo Madness (his 3rd vs 2nd).

### The flight room, measured again (2026-12-24)

Evgeni: "that the difficulty makes sense. And anywhere where we are not great, we will use some reasoning and go deeper". The
levels furthest from his ranking were ranked by the wrong seconds of flight: Theory of Everything's hardest second was its first
ship, under a bare ceiling it can lean on, and Blast Processing's a ufo in a bare tube where nothing kills. Three things were wrong
in `flyRoom` (lib/difficulty.js), tests in tests/mains_quirks.js:
- **A wall he can lean on is not a danger.** A ship / ufo / swing slides along a flat or sloped wall; only a hazard, or the front
  of a block where the wall steps in, kills. A wall with neither in the next 0.3 s is safe (`safeWalls`), and only the deadly side
  counts. A wave dies on every wall, so nothing changes for it.
- **Slopes are walls.** The room used to be measured through them.
- **A second is all its ticks, not its narrowest one.** One spike passed in a wide hall read as a whole second between walls.
  `slack` is now the constant room that would cost the same as the second did; `minSlack` keeps the narrowest tick.
FLY_SPREAD stays 20 (the refit's plateau is 14-24 with every other weight where it was). Fit on the 22 mains with today's routes and
physics (Spearman, `node tools/mainhard.js` for the scores): **his ranking 0.94, stars 0.91, his attempts 0.78**; on the same routes the
old flight room gives 0.84 / 0.90 / 0.68. His step-ups hold (Stereo Madness < Dry Out < Can't Let Go < Clutterfunk < Clubstep).

| label | mains, easiest first (2026-12-25, on the routes mended against real GD) |
|---|---|
| Easy | Back On Track 0.13, Polargeist 0.15 |
| Normal | Stereo Madness 0.26, Dry Out 0.27, Base After Base 0.33 |
| Hard | Can't Let Go 0.54, Jumper 0.56 |
| Harder | Blast Processing 0.70, Fingerdash 0.77, xStep 0.82, Dash 0.97, Geometrical Dominator 1.01, Clutterfunk 1.04, Time Machine 1.09, Theory of Everything 1.11, Electroman 1.17 |
| Insane | Cycles 1.32, Hexagon Force 1.44, Theory of Everything 2 1.85 |
| Demon | Clubstep 1.98, Electrodynamix 2.83, Deadlocked 3.13 |

The weights were tried again on these routes (a grid over FLY_SPEED, FLY_SPREAD, GRAV_PEN and SIGMA, all 22 mains each time): today's
values sit on the top of the plateau, so nothing was refitted. Calmer flights are why the upper half came down since 12-24.

**The two that are still off**, looked at press by press (no weight was bent for them):
- **Cycles reads too hard** (his 9th from the easiest, ours 17th). It turns gravity over 47 of its 112 presses, and each pays the same
  fixed price for reading upside down. Its balls flip in an even rhythm he can feel; the score does not hear rhythm.
- **Electrodynamix reads harder than Clubstep and ToE 2** (his ranking has it just under them). Its fast ship corridors really are
  that narrow in the seconds measured, but they are short, and a ship at 2x / 3x is flown by feel once learned.
What no window can say either: Fingerdash and Dash are hard the first time because every mechanic is new. Read a score as "once you know it".

**The generators' targets did not move with this.** What "Hard" asks of a section is `target` in knowledge/tier_calib.json (his pick of
12-04, fitted 12-10); tools/layoutstats.js `blendTargets` used to work it out again from the mains on every run, so a better reading of the
mains asked Easy sections to be a third easier overnight. It now reads the stored target; `tools/tiercalib.js fit --retarget` sets new
ones on purpose, and tests/tierfit.js checks that the flying walls (tools/flyphrases.js `COST`) are priced on the same ones.

### Route bugs are not difficulty (2026-11-28)

Evgeni, of the board's 8 ms tightest windows: "those are 'bugs' in the human way. those 8ms timings too obviously". A
window of 2 ticks is under one 60 fps frame; no main asks that of a player. Our route put a press in a bad spot (Hexagon
Force's 56.98 s ball press, Deadlocked's 48.57 s cube tap and 86.65 s ball tap) or clicked twice (Deadlocked 48.57 /
48.60 s, 33 ms apart; ToE 2, Dash, Clubstep, Electrodynamix: taps 63-67 ms after a tap). `routeBugsOf(acts)` in
lib/difficulty.js marks them: a jumping press under BUG_MS 17 ms (8 ms for a top demon: "How tight a click can be" below) keeps its slip but no timing cost; a jumping tap under
DOUBLE_MS 80 ms after the press before it is no press at all. scoreV2, the fit and the board use it (the board's tightest /
tight now count jumping presses only, the bugs listed apart). Effect at the same weights: Deadlocked 4.60 -> 2.61,
Hexagon 3.24 -> 2.36; the fit drops 0.901 -> 0.880, because those bugs were standing in for what the score cannot see yet
(Deadlocked's 3x waves: the flight-room re-measure above). His step-ups still hold. Still to do on the PC: re-plan the
routes at those spots (`difficulty_solve.js N --replan`), and check why Stereo Madness, Base After Base and Cant Let Go
all have the same 70.8 ms (17-tick) tightest jump -- likely a measuring quirk (later presses kept fixed), not the levels.

### How tight a click can be (2026-11-29)

Evgeni's calibration of real windows at 240 fps (1 tick = 4.17 ms): the top 1-2 levels in the game ask a FEW clicks of 2-3
ticks (8-12 ms), some at 120 fps; even a 3-tick click there is "ridiculously hard". The hardest human level has some clicks
of 4-5 ticks (17-21 ms, about one 60 fps frame) -- "not every click", only some. So the route-bug cut goes by tier:
`routeBugsOf(acts, opts)` treats a jumping press under 17 ms (BUG_MS) as our route's bug for every main level and every tier
below the top demons, and under 8 ms (BUG_MS_TOP, 2 ticks) for a top demon (`opts.top`, or any cut with `opts.bugMs`);
scoreV2 passes its opts through. A top-demon route scored without `top` loses its real 8-17 ms clicks as bugs, so
demonladder / difficulty_community runs on top demons must pass it. A level with MANY clicks under 17 ms is still suspect
at any tier: he says only some clicks are that tight.

### The earlier press is free to move too (2026-11-29)

A player's window was measured with every EARLIER input fixed at the route's tick (only later inputs re-planned). A person times
a jump knowing where the jump before it left them, so a tight input read tighter than it is: the showcase thread found Jumper's
71 ms at 0:34 is 79 with the earlier jump free, Can't Let Go 50 -> 88, ToE2 33 -> 75 (Evgeni: "this timing is fake as well").
Now `measureWindows` (lib/difficulty.js `prevFree`) gives every tight input (under D.TIGHT) the best window over shifts of the
input before it (D.PREV_SHIFT 24 ticks each way, every D.PREV_STEP 2, only when it is within D.PREV_REACH 1 s), each replayed
to the end of the look-ahead. The fixed-earlier window stays as `fixedMs`, the shift used as `prevShift`; `opts.prevFree: false`
= the old rule. It is the one window definition (lib/windows.js), so score.js gates, tools/tight.js, mainquirks.js, the viewer
strip and the v2 score all get it. `node tests/prev_free.js`: a made-up spike-floor stretch, 46 -> 221 ms. Open: re-check the
v2 fit (difficulty_fit_v2.js) on the mains once their windows are re-measured.

### Holdable staircases are easier (2026-11-28)

Evgeni: "in some staircases in early levels you can just hold and thats the intended human way. pros just click but its
like fake cps ... the difficulty of a staircase is surely smaller due to the hold". `holdableOf(w, events, acts)` in
lib/difficulty.js: greedy from each cube tap, merge it with the next taps (under 1.5 s apart) into one hold from the first
press to the last release while the whole route, the rest unchanged, still clears; the taps after the first are marked
`held`. scoreV2 charges a held press its full slip (a click is a click, below) and DIFF_V2.HOLD of its timing -- 1 (no change) until the mains are re-measured:
`tools/balance.js --write-mains` writes each main's `heldTicks`, and `tools/difficulty_fit_v2.js` prints the fit at HOLD
1 / 0.5 / 0.25 / 0. As a level check it is `tools/holds.js` (score.js gate "holds", WARN): his other half of the note -- "if
you just hold on a click and it skips a click, then we could make it 'proper' gameplay and block it, forcing a release.
usually its better but need to be careful" -- fine on Easy / Normal. First sweep: GDLM 44 hellgate 11 of 22 cube taps,
GDLM 76 10 of 18, GDLM 73 4 of 37. Not yet: the section generators do not block holds on Hard+ (gencheck has no hold test).

### Every click costs something: the per-click base (2026-11-28)

Evgeni: "do we count some jumps as completely free? ... polargeist x100 times is not that easy, even with 'free' timings as
its not just the timing its the clicking itself". No click is free: each jump press pays the slip LAPSE 0.0025 (log10
0.0011) whatever its window, held presses too (they used to scale with HOLD), and each flown second pays FLY_SLIPS slips.
Route bugs (a double tap under 80 ms) are the only presses with no cost, being no press a person makes. Tried on the 21
mains against his rank / stars / attempts (scratch sweep, 2026-11-28): LAPSE 0.004 / 0.005 / 0.0075 / 0.01 -> objective
0.868 / 0.868 / 0.859 / 0.843 (0.880 now); an extra slip on jump clicks only (not flight) 0.0025 / 0.005 / 0.0075 -> 0.868 /
0.863 / 0.853, the last the only one that puts Polargeist over Stereo Madness; an extra cost per press for local density
above 1 or 2 clicks a second -> 0.877, no order change. His ladder holds in all of them. So a bigger click base lifts every
easy level about evenly and his data does not ask for it; Polargeist's place under Stereo Madness comes from Stereo's two
tight triples (71 / 88 ms; the 71 ms is the same on Base After Base and Cant Let Go: being checked as a measuring quirk), not
from its 168 clicks being free. Open: a stamina term over long dense runs needs runs the mains have little of (Clubstep,
ToE2) and is not fitted.

### Modes are not equal: per-mode press costs (2026-11-28)

Evgeni's notes per mode (in short): ball -- "hard to time, the more distant we need to get", its launch accelerates a little;
spider -- instant, "hard to see where exactly you will land", "the further it is the harder"; robot -- "its hold is hard to
master exactly"; swing -- "you cant tell which direction you are, if there are a lot of cps its disaster", mini "crazy
fast"; wave -- clear visuals, hard at quick speeds, "reverse might be very awkward"; ship -- easy to control, so levels push
it furthest (tight corridors, straight flying, holds, orbs: the flight room already scores that); ufo -- fine in open places,
"one of the most impossible" when several clicks must be planned, touchy next to gravity. In lib/difficulty.js DIFF_V2:
- `MODE_K` {ball 1.5, robot 1.5, spider 1.5}: that mode's press window reads k times narrower, its slip k times likelier.
  Ball / robot are fitted (the fit is flat from 1 to 1.5; 1.5 lifts xStep, which was too easy); spider is a prior.
- `FLIP_DIST` {ball 0, spider 0.5} past `FLIP_FREE` 3 blocks (`flipBlocks`: height from the press to standing again):
  k x (1 + d x blocks past 3 / 3). Ball is 0 until the PC's re-measure carries the mains' flip heights.
- swing: a slip per press x (1 + `SWING_CPS_K` 0.5 x clicks a second past `SWING_CPS0` 2) x `SWING_MINI` 1.5. Priors (no
  main has swing).
- wave: its timing x `WAVE_REV` upside down, x `WAVE_FAST` at 3x+. Both 1 (off) until the PC re-measure has the mains'
  wave speed and gravity.
- ufo: a press in a chain of `UFO_CHAIN0` 3+ presses each under `UFO_GAP_MS` 450 apart pays a slip x (1 + `UFO_CHAIN_K` 0.5
  x presses past 2), x `UFO_GRAV` 2 within 250 ms of a gravity flip. Open ufo costs what it did. Priors; the mains' longest
  chains are ToE 7, ToE 2 6.
Mains before -> after (fit 0.880 -> 0.883, his ladder holds; `node tests/difficulty_modes.js`): xStep 0.90 -> 1.03,
Cycles 1.35 -> 1.62, Electroman 1.40 -> 1.64, Geometrical Dominator 1.31 -> 1.96, Dash 1.41 -> 2.18, Hexagon Force 2.36 ->
2.57, Deadlocked 2.61 -> 3.48 (he ranks it hardest), ToE 3.05 -> 3.12, Clubstep 3.61 -> 3.65; the cube-and-ship levels do
not move. Open: ball flip distance, wave reverse / speed and ufo near gravity are measured on the PC (balance.js
--write-mains), then fitted.

### Why each main level is hard: Evgeni's reasons (2026-11-28)

The features a score must see; each line says whether v2 sees it.
- **Stereo Madness vs Back On Track**: "3 triples which are not so easy (not full triples but some timing)"; Back On Track
  has no such timings. SEEN: Stereo's 71 ms and 88 ms jumps are its costliest presses; Back On Track's tightest is 138 ms.
- **Dry Out**: "reverse gameplay, which is inherently more difficult, and there is that very awkward staircase in the
  reverse you need to hold or close to it (you jump although the platform is lower)". SEEN in part: gravity (25 presses).
  NOT SEEN: an awkward held staircase (a hold that looks wrong) -- a readability feature.
- **Cant Let Go**: "main difficulty of the ending, its again the reverse, but the timings are much harder than anything
  before in that dark section". SEEN: 71-96 ms jumps at 76-78 s, gravity. NOT SEEN: "harder than anything before" -- the
  step from what the level taught (see "first time" below); the dark section (visibility).
- **Clutterfunk**: overall not easy; "big spikes of difficulty come in the mini flying, which requires much more control
  and clicks than before. the flying in general is much more tight. and the ending ... as its closer to the endings things
  are more difficult by human design. and the mini cube is not easy". SEEN: flight 0.82 (mini ship at 35 units of slack
  at 58-60 s is its worst). NOT SEEN: mini cube as its own cost; "more clicks than before".
- **Clubstep**: "requires just the next level of flying. with a lot of reverse gameplay and rather specific tight places
  you need to fly, compared to more free flying before". SEEN: flight 2.47, the largest of all (ship at 28 units, UFO at
  29), gravity 62 presses.
- **Deadlocked**: "hard due to the x3 wave sections, they are much tighter than anything before. the level is mega
  unbalanced where the first wave is like impossible at first, and the ending is pretty brutal with the flying into hard
  wave spam into tight wave into hard flying, after the flying its somewhat easy in the end". PARTLY SEEN: the wave press
  windows (71-200 ms) now count half. NOT SEEN: **the flight room misses the waves** -- Deadlocked's last waves read 290
  units of slack (open) and its first wave 60-240: `corridor()` measures only the vertical gap in the player's own
  column, blind to speed (3x leaves a third of the time) and to diagonal corridors and spike walls ahead. **Being fixed
  (2026-11-28):** `flyRoom` now also keeps, per flown second, the speed index `sp` and `clearSlack` (2 x the distance to
  the nearest hazard in any direction within 150 units, saws by their circle, minus the player's size: what a wave
  threads between, not only what is above and below it). `flySlack(f, W)` turns them into the score's slack:
  min(column slack, FLY_CLEAR x clearSlack) x (1x speed / this speed)^FLY_SPEED. Both are 0 (off) in DIFF_V2 until the
  mains are re-measured on the PC (`node tools/balance.js --write-mains` -> knowledge/balance_mains_v2.json, flyRaw gains
  [.., sp, clearSlack]) and `tools/difficulty_fit_v2.js` picks them (it prints a CLEAR x SPEED x FLY x wave table once
  the data has them). Still not seen after that: moving objects (the world's start positions are measured).
- **Theory of Everything 2**: "somewhat more balanced, nothing being too brutal besides the 80% ship. all sections are
  somewhat decently difficult, the first cube is bit easier, but it has timings and its not that free". A balanced level:
  a peak measure would rank it below the unbalanced Deadlocked, as he does.
- **Hexagon Force**: "2 duals which are mega spike in difficulty as the player needs to watch an additional icon. and the
  asymmetrical duals are pretty brutal for the first time, the more you need to switch vision between the players the
  harder it is, with the second dual ball being very hard. the symmetrical duals are bit harder just because they have
  slightly different physics than the single player". The fit gives duals ~0 beyond their windows (Hexagon is high on
  timing alone); its dual cost should grow with how different the two players are (modes, how far apart, vision
  switches), not a flat count -- needs per-press dual data from the PC.
- **Forgiveness** (all): "some levels are less and less forgiving for additional clicks and timings. as more difficult it
  can gets you cant just start randomly clicking in places". NOT SEEN: a level where a stray press kills (spam-proof
  layouts) is harder than one that lets you click anywhere. Feature: the share of free ticks where an extra press dies
  (tools/skippress.js / the stray-press check already replay these).
- **First time** (Hexagon's duals, Clutterfunk's mini flying, Cant Let Go's dark section, Deadlocked's 3x wave): a thing
  "much harder than anything before" is a spike for a new player. Feature: a section's cost against the hardest the level
  (and the mains before it) showed so far.

## Fairness: deaths that are not the player's fault

The user, after GDLM 46 v2: "I mostly died deaths not really my fault". The physics session
labelled the 11 deaths of that run (`local/real_stats.jsonl` field `fair`): 7 unfair, 3 borderline,
1 fair. `node tools/fairness.js <level.gdlvl>` flags the spots such deaths come from.
`tools/score.js` runs it as the gate **fairness**: FAIL blocks the hand-over, so compose, polish
and sketch all get it. It is judged on the route a person plays (`lib/natural.js`).

| family | flags | from | threshold |
|---|---|---|---|
| switch, into a jumping mode | the first input that starts after the portal has a strict window (that input moved, every other kept) closing under 250 ms after it | 46 v2 wave exit: 158 ms window closing 163 ms after, 2 deaths | SWITCH_MS 250 |
| switch, into wave/swing | the player must change the button within 300 ms of the portal or die (the latest first change, with free steering after it, that lives) | 44 v5 wave entry: 267 ms, 4 of 5 died; 44 v8: 350 ms, passed | WAVE_DEADLINE 300 |
| (ship/UFO entries) | exempt: a player holds into them from the jump that gets there; nobody died there | 44, 46: deadlines 67-467 ms, all passed | |
| mark | a jump mark (group 990) with no jump of the natural route within 60 units; FAIL if jumping at it kills, else WARN | 46 v2 mark at 825, death at 950 (WARN: the sim's perfect follow-up survives it); 44 v8 x 3000 (WARN, beaten first try) | MARK_DIST 60 |
| floor | a sawtooth: 2+ separate slopes within 5 blocks of a portal into a ground mode | 46 v2 wave exit, death at 3150; one slope down to it is fine (44 v8, 45) | FLOOR_RUNS 2, FLOOR_RANGE 150 |
| chain | 3+ orb taps in a row, each under 500 ms after the last | 46 v2 end chain (windows 300/304/113 ms), 3 deaths | CHAIN_LEN 3, CHAIN_MS 500 |
| blind (WARN) | a jump with a window under 100 ms, no mark, straight into an orb within 600 ms | 46 v2 first orb, 3 borderline deaths | BLIND_MS 100 |
| wave | a wave input with a real window under 150 ms, not part of a portal switch | the user's checklist; no death of its own yet | WAVE_MS 150 |

`node tools/fairness.js fit` checks it against every labelled death; `tests/fairness_fit.js` keeps
it so. A flag explains a death when it sits at most 11 blocks before it. Over GDLM 44 v5, 46 v2 and
44 v8 (beaten first try, so every flag on it is a false alarm):
- **unfair deaths flagged 12/12, 11 of them by a FAIL.** The 46 v2 mark death is caught only as a
  WARN. 5 of the 12 on 44 are inferred: rows the physics session called forced before the `fair`
  field existed;
- **borderline flagged 3/3** (WARN);
- **the fair death not flagged 1/1**;
- **false alarms: 2.** 46 v2's wave entry (a 167 ms deadline, passed 7 of 7) and 44 v8's stray
  mark (WARN).

On the levels now in `levels/` and `local/wip/` (2026-11-23, `local/difficulty/fairness_survey.txt`):
- **fair:** 01, 02, 41-44, 46 catalogue, 50, cube timings polished, and the wip 44 and 45;
- **levels/ GDLM 45 fails:** two cube -> wave entries with a 267 ms deadline, the same as 44 v5's
  deadly one;
- **46 sketch v2 fails** as above;
- **44 polished gets two WARNs** for stray marks.

This is in-sample: the rules were shaped on these same deaths. What is weak:
- **The wave deadline cut is thin:** 267 ms killed, 350 passed, and 46's 167 passed 7 of 7. The
  deadline does not capture what made 44 v5 deadly: the cube sat on a block that ends right after
  the portal.
- **Several measures were tried and dropped**, each failing one of the cases:
  - the lenient window (look-ahead re-plans): 329 ms on the deadly 46 exit;
  - survival with no new input: 171 ms on the safe 46 entry, 483 on the deadly exit;
  - the strict window alone: v8's wave entry closes sooner than v5's;
  - wave-turn gaps from the natural plan's controller: 33 ms taps on v8, which was beaten.
- **A stray mark is only a WARN** unless a jump at it kills outright. Whether a person can follow
  up as well as the sim can is not modelled.
- **Not measured yet:** orbs that carry the cube to the screen's top edge (46 v2 end chain).

Refit whenever `local/real_stats.jsonl` gets new labelled deaths (the physics session adds every
analysed recording): add the played version to `PLAYED` in `tools/fairness_fit.js` and run
`node tools/fairness.js fit`.

## Tier ladder (targets for making levels)

From the official levels the sim covers fully (1-8) or in good part (10, 16, 18), on the human
route. The player cannot yet playtest above Harder, so make levels low first. Each row is what
that tier's official levels look like, per minute of play, at 1x:

| tier | official | inputs/s | windows < 150 ms per min | windows < 100 ms per min | tightest window | tight (< 60 ms) | score per min |
|---|---|---|---|---|---|---|---|
| Easy | 1, 2 | 1.4 | ~19-20 | 0-2 | 63-100 ms | 0 | ~0.28 |
| Normal | 3, 4 | 1.6 | ~21-29 | 0 | 100 ms | 0 | ~0.31 |
| Hard | 5, 6 | 1.5-1.6 | ~25-32 | 2-3 | 67-71 ms | 0 | ~0.31 |
| Harder | 7, 8 | 1.4-1.5 | ~23-28 | 2-5 | 54-58 ms | 1 | ~0.30 |
| Insane | 10, 11, 13, 15 | 1.4-1.7 | - | - | 17-54 ms | 1-6 | 0.34-0.66 |
| Demon | 14, 18, 20 | 1.6-1.9 | - | - | 13-33 ms | 3-7 | 0.55-1.3 |

Read it as rough guide rails, not a classifier:
- **Easy:** no window under ~60 ms, almost none under 100 ms.
- **Harder:** a few under 60 ms is fine.
- **Insane and up:** windows of 15-40 ms, several per minute, and a score of about 0.6+ per
  minute.

On the player's mouse runs: up to Harder they clear first try or in 2-5 attempts, and Insane
gets 70-90% on the first try.

## Telling Easy, Normal, Hard and Harder apart: layout

The timing score puts every tier up to Harder at about 0.3 per minute, so the tiers are told apart
by layout: `layout(w)` and `tierFromLayout()` in lib/difficulty.js. They read the level's objects
only, with no solving, so they are cheap.

`node tools/difficulty_tiers.js` measures 113 levels into `local/difficulty/layout.json`:
- official 1-22;
- the 91 rated community levels (`tools/community.js`, `local/community/`).

It then fits a linear model of the tier on 81 of them: official 1-8 and the community levels from
before 2.2. 2.2 levels move their gameplay with triggers, so their static layout is not what a
player meets.

Leave-one-out over those 81:
- Spearman **0.55**;
- exact tier **37 %**;
- **within one tier 89 %**.

Per tier, the medians:

| tier | n | lead-in after a portal (blocks) | columns with a hazard | hazards /10 blocks | orbs+pads /min | rests /min | s per section | portals /min |
|---|---|---|---|---|---|---|---|---|
| Easy | 20 | 9.6 | 49% | 9.4 | 25 | 8.7 | 6.4 | 17.3 |
| Normal | 20 | 8.7 | 46% | 7.3 | 25 | 14.4 | 9.2 | 8.6 |
| Hard | 21 | 2.3 | 79% | 21.3 | 39 | 5.0 | 5.1 | 18.4 |
| Harder | 16 | 2.8 | 78% | 18.0 | 66 | 5.0 | 4.1 | 25.4 |

**What it shows:**
- **There are two bands, not four.** Easy/Normal have room after portals (~9 blocks), hazards in
  under half the columns, and long sections. Hard/Harder start hazards at the portal (~2-3
  blocks), fill ~80% of the columns, and have twice the hazards. That is the step the model sees
  clearly.
- **Within a band the layout barely differs.** The predicted medians are Easy 2.14 vs Normal 2.31,
  and Hard 2.84 vs Harder 2.90. Harder adds orbs and pads (66 vs 39 per minute) and portals, and
  shortens sections.
- **Normal has more rests than Easy** (14 vs 9 per minute). Stars between Easy and Normal seem to
  follow length, song and taste as much as layout.
- **Not in the fit:** official 9-22 (Insane/Demon) all predict ~3. Layout alone does not see the
  upper tiers; the timing score does (xStep, Clubstep, ToE 2, Hexagon Force at 0.6-1.0 per minute).

Per section rather than per level: `node tools/tiercheck.js` (knowledge session) calls each
section, or ~40-block window, Easy/Normal-like or Hard/Harder-like per mode against deciles in
`knowledge/levels/tier_ref.json`. It prints `tierFromLayout()` beside it. In-sample Spearman
0.46 against this model's 0.72 on the same 63 levels; it is for finding which part of a level
sits in the wrong band.

**So for making levels:**
- Use the layout rows above to land in a band.
- Use the timing ladder below (windows under 100/150 ms per minute, the tightest window) to place
  the level within it.
- For Insane and up, use the timing score.

## Check on community levels

`node tools/difficulty_community.js <id>:<tier> ...` scores levels fetched by
`tools/fetch_level.js` into `local/community/` (never committed). Four classic-era ones, cube/ship
at 1x:

| level | rated | windows < 150 ms /min | < 100 ms /min | tightest | score /min |
|---|---|---|---|---|---|
| Level Easy (11940) | Normal 3 | 26.3 | 2.1 | 50 ms | 0.30 |
| Back on Track RM (1244147) | Normal 3 | 26.9 | 3.0 | 67 ms | 0.29 |
| End Of Line (215705) | Normal 3 | 13.8 | 0 | 100 ms | 0.30 |
| Dreamland (150245) | Hard 4 | 22.3 | 0 | 100 ms | 0.21 |

The Normals sit in the ladder's Normal row. Dreamland, rated Hard, is no tighter than they are,
which fits "Hard = density, not tightness".

On the first pass Dreamland's tightest input came out at 4 ms: a ship release that the
widest-moment scan skipped. Flying presses and releases are now scanned too.

## Community demons (2026-11-25)

Four rated Easy Demons and one Extreme Demon, fetched into `local/community/` (never committed; IDs checked on the server:
name, creator, rating). Solved with `node tools/difficulty_solve.js c<id>`, scored with `node tools/difficulty.js c<id>` (the
mains' basis: the human route, natural plan + humanCost, tap length for 10 stars), physics 21a4b06. Numbers also in
`knowledge/measurements.jsonl` (`node tools/measures.js latest community`). Modes from `node tools/portals.js`.

| level (ID, creator) | modes / specials | solved | solve | score (log10 att.) | /min | tightest | taste | rep. R |
|---|---|---|---|---|---|---|---|---|
| The Nightmare (13519, Jax) | cube ball ship, mirror, 2x | yes | 50 s | 2.47 | 1.66 | 67 ms | 43 | 0.05 |
| Demon Park (10109, M2coL) | cube ship ball, mirror | yes | 16 s | 0.83 | 0.52 | 46 ms | 40 | 0.00 |
| THE LIGHTNING ROAD (55520, timeless real) | ship cube ball, 69 mirror | yes | 62 s | 1.54 (route check open) | 1.15 | 79 ms | 44 | 0.06 |
| Problematic (7116121, Dhafin) | ship cube wave, dual, mini, 0.5-3x, toggles | yes | 5 min | 4.86 (suspect) | 5.43 | 13 ms | 55 | 0.02 |
| Bloodbath (10565740, Riot) | all but robot/spider/swing, dual, mini, 0.5-3x | no: 1.4% | - | - | - | - | 49 | 0.01 |

Mains for scale: Clubstep 3.51, Electrodynamix 2.65, ToE 2 2.35, Hexagon Force 2.09 (Deadlocked's 10.69 is an outlier).
- **The model does not see "demon" in Easy Demons.** Demon Park scores like a Hard main (0.83), Lightning Road like
  Geometrical Dominator. Only The Nightmare sits near the main demons. Easy Demons from 1.7-1.9 were made for 1.x
  players: density (Nightmare 160 inputs in 89 s) and long runs, not tight windows (median 240-310 ms). Same finding as
  "Hard = density, not tightness" above: the score needs density / length / no-rest terms before it can rank demons.
- **Problematic's 4.86 rests on three wave taps at 50% (block 321-323: 13, 17, 33 ms)**, under a 60 fps frame. An Easy
  Demon does not ask that; the score is not trusted until that spot is checked (mini wave at speed: a sim gap or a route
  the solver chose badly; `tools/press_window.js` there).
- **Lightning Road "skips" 47 portals**: stacks of 4 portals on one spot, off the route. tools/skips.js now calls a
  stack of portals of the same kind with different effects (ship + cube, normal + upside-down gravity) scenery (31 of
  them); 16 remain (4-stacks of one kind, 100-190 units off the route's y) and still block a trusted number.
- **Bloodbath blockers, in order** (a map, not a full solve):
  1. *Unsimulated feature, FIXED 2026-11-25*: the level header's start mode. Bloodbath starts as a ship (`kA2,1`); the
     sim read only `kA4` (speed), so it ran as a cube and died at block 18. Now in (PHYSICS.md "Start settings"); with it
     the plain level reaches block 85.5 like the copy below. Platinum Adventure and Blue Hell start as a ship too.
  2. With a ship portal put at the start (a copy, `local/tmp/demons/`): dies at block 85.5 (6.6%), a mini ship into a
     22-degree slope turned 90 degrees (id 311), next to a blue pad turned 119 degrees. Every state dies there (the solve
     ends in 4 s), so physics, not the search: turned slopes and the ship on slopes were unchecked then (spike slopes and
     ships on slopes are modelled since 2026-12-24: worth another try). 314 slopes and 123 gameplay objects turned off the
     grid in this level.
  No move / toggle / spawn triggers (only colour, pulse, alpha). So what blocks the extreme demons we have looked at
  is object geometry (turned slopes and pads, thin lines) and the header, not triggers.
- **Problematic's wave spot: a sim gap.** In the dual wave at 2x, player 2 (upside down) slides on the dual band's floor,
  meets a floor slope at block 325.9 and is seated on the slope's underside at y -5, below the ground (PHYSICS.md "Not in
  the sim yet", OPEN). The 13/17/33 ms taps at 321-323 thread into that line. Not fixed: what GD does there is unknown.

### Calibration on the user's own beaten demons (2026-11-26)

**THE RULE (Evgeni, 2026-11-26): his attempt counts are a loose bound, not a target.** "i wouldnt correlate attempts
directly to difficulty. could fluke somewhere. and depends on my skill, how much i tried ect. there is some correlation,
that if i 1 attempt it its not that difficult, or the opposite if i barely passing in practice, it cant be that easy."
So: no fitting the score to his attempts. Use them only as bounds -- very few attempts => the level is not hard; very
many, or barely passing in practice => not easy -- and flag a level whose score breaks a bound.
`node tools/difficulty_density.js` (default) does that check: <= 5 attempts with a score in the top quarter, or 500+
attempts with a score in the bottom quarter, over the mains and community levels he beat (routes that skip a portal left
out). 2026-11-26, 40 levels, quartiles 0.84 / 2.09: one outlier, **demon park** (570 attempts, score 0.83: scored too
easy). Nothing at <= 5 attempts in this set. ("Barely passing in practice" is not in the save data yet.)
The fits below (`--fit`) are kept as a record only.

His save lists 60 beaten demons with lifetime attempts (`local/difficulty/user_stats_online.json`, tools/save_stats.js
--demons). 20 old ones (1.x-2.0, cube / ship / ball / UFO, few specials; screened with tools/portals.js) were fetched,
solved and scored as above: all 20 beaten in the sim (16 s - 57 min a solve; Platinum Adventure took 57 min), 3 routes
skip a portal (demon mixed, Super Cycles, Blue Hell: left out). `node tools/difficulty_density.js` fits his attempts
(log10) with leave-one-out:

| data | score only: rmse / Spearman | + inputs/min + minutes | inputs/min + minutes alone |
|---|---|---|---|
| 19 mains + 19 community demons | 0.39 / 0.36 | 0.40 / 0.26 | 0.41 / 0.14 |
| 19 community demons only | 0.31 / -0.14 | 0.29 / 0.24 | 0.30 / 0.11 |

- **Density and length do not fix it.** Every one of these is 1.0-1.6 min long and 83-150 inputs a minute; neither
  varies enough to explain 83 vs 1111 attempts. Within the community demons the score does not rank his attempts at all
  (Spearman -0.14): Electroman Adven v2 1111 attempts at score 1.87, Lights And Thunder 100 at 3.43, invisible clubstep
  539 at 4.02. So the missing part is not a density term.
- What it may be instead (open, in order of what to test): (1) **when he played it**: lifetime attempts mix skill growth
  in -- a demon played early in his GD life costs more (the save has no dates; the order he beat them, if a save field
  has it, would show it); (2) **long-run consistency**: with windows of 200-300 ms the per-press chance is ~1, so the
  model gives ~0 cost to the long easy stretches that still kill a real player now and then (the lapse term, fitted on
  short official levels, may be too small for 150-200 presses); (3) **reading**: these old levels have hidden / fake
  paths and bad visibility (invisible clubstep), which the timing model cannot see.
- Scores per level: local/difficulty/community.jsonl and knowledge/measurements.jsonl (`node tools/measures.js latest community`).

## Open (hand-off)

0. **Route choice: done for the jumping modes** (The measure, item 4). Open:
   - Steering modes (ship, wave, swing) are skipped: they never land back on the same state. Their
     window search already re-plans the steering, but that lets later inputs rescue for free.
   - A route counts only if it rejoins within 2 s. A different path that stays apart longer (an
     upper and a lower path through a whole section) is not compared yet.
   - The joint chance uses no reaction at all; within 1-2 s a player does correct a bit.
   - "Buffer slightly" (the user) is in through the 100 ms taps; where in the window a player
     aims is not modelled.

1. **Separate Easy to Harder.** They all score about 0.3 per minute. Next: put density
   (`touchesPerMin`, `switchesPerMin`, `restsPerMin`), `room` and surprise (an input that
   breaks the rhythm before it) into the score, and fit them on the player's runs and the
   community tiers.
2. **More real runs, on levels the sim covers fully.** Polargeist, Dry Out, Cant Let Go and
   Back On Track are the best. Keep mouse and keyboard apart (`--device`).
   - Loop: record → `node tools/runs.js <files> --join --level N --device mouse` →
     `node tools/difficulty_fit.js` → update SIGMA and LAPSE.
   - 2026-11-24, recording 02:33:44, 9 attempts on official levels (`node tools/real_stats.js`).
     Base After Base and xStep were cleared first try. Fingerdash was cleared on attempt 2.
     Deaths: Electroman 33.2% and 10.3%, Hexagon Force 40.4%, Geometrical Dominator 12.3% and
     13.3%, Fingerdash 53.0%. The death %s are solid (from the progress bar). No attempt replays in
     the sim yet, so don't fit SIGMA on them (physics, PHYSICS.md "Fidelity"). Use them for
     predicted vs real places only: does the model's hardest stretch sit where the user died?
     Electroman, Hexagon Force and Dash wait on re-solved routes (skips and a stale route).
3. **Surprise.** Inputs forced right after a portal are in the score (The measure, item 5); refit
   SETTLE on `local/real_stats.jsonl` as it grows (the physics session adds every analysed
   recording) and with `node tools/difficulty.js --cached --settle MS` (seconds, from the
   report's cache). **Unexpected land-and-jump chains** are reported only (`quickRecoveries`).
   **Chains with no time to correct** (`chainExtra`), from GDLM 46 v2 (real_stats, 03-50-48.mkv):
   12 attempts and 11 deaths, the user: "I mostly died deaths not really my fault".
   - The deaths: 3 at the first orb (x 345), 2 at the forced jump after the wave exit (158 ms
     window), 3 in the end orb chain ("can't adjust", windows 100-217 ms), and 3 others (a
     misleading mark, a sawtooth floor, the first spike).
   - The model says 0.33 (~2 attempts). The usual windows assume every next input re-plans
     perfectly. The joint chance with no correcting at all says 0.63 over the first 8 inputs
     alone, against the user's 4 deaths in 12 there (~0.18).
   - So correction happens, but only with time to react. The gap that still links two inputs
     decides it: 300 ms adds 0.06, 400 ms gives 0.62 over the first chain. worstChain at 300 ms
     points at the end orb chain, the right spot.
   - Next: fit CHAIN_GAP (or a correction that grows with the gap) on real_stats deaths by place,
     then put it in the score. Also from that run: orbs that carry the cube to the screen's top
     edge (not measured). These were all 8 of the player's GDLM 42 deaths, but
   rhythmic chains are fine (every early official level has 60-90). Needs a rhythm or surprise
   measure to tell them apart.
4. **Coverage.** 6 official levels are under 10% in the sim (`local/difficulty/NN.json` says
   where each stops). Each physics fix: re-run `node tools/difficulty_solve.js N --resume`, one at a time (a full solve without
   --resume now and then: a resume keeps the old route before the change).
5. **One copy of the window code.** `lib/sync.js` has its own (stricter) press windows; merge them.
6. **Ratings are from memory** (tools/difficulty.js RATED). Check them against the game.

Data: everything is in the shared `local/`:
- `difficulty/NN.json`: cached official solutions;
- `difficulty/report*.txt`: reports;
- `difficulty/user_stats.json`: save stats;
- `runs/*.json`: the player's attempts;
- `difficulty/community.jsonl`: community scores.

## Viewer

The input shows under the ground like morse code: a lit bar while the button is held, a tick at
each press, a blue band for each click's window, and a HOLD/up light with how long. The player's
real deaths (from `tools/runs.js --level N`) are red ✖ marks with their %. The camera follows a
flying player inside its corridor.

## Mode order: a feature's tier is where the official levels bring it in (2026-11-24)

The user: "the difficulty of modes is usually correlated to their appearance in gd main levels". GD's main levels add
one new thing at a time as their rating climbs, so the rating of the FIRST official level (1-22) that uses a mode,
speed, size, gravity flip, dual, orb or pad is its tier. `node tools/modeorder.js` builds the table
(knowledge/mode_order.json) from the levels on this PC; `node tools/modeorder.js <level>` gives a level's tier floor.

| feature | first in | tier | in |
|---|---|---|---|
| mode:ship | 1 Stereo Madness | Easy | 22 of 22 |
| mode:cube | 1 Stereo Madness | Easy | 22 of 22 |
| pad:yellow | 2 Back On Track | Easy | 21 of 22 |
| pad:blue | 2 Back On Track | Easy | 14 of 22 |
| orb:yellow | 3 Polargeist | Normal | 20 of 22 |
| gravity flip | 4 Dry Out | Normal | 18 of 22 |
| pad:pink | 6 Can't Let Go | Hard | 12 of 22 |
| orb:pink | 8 Time Machine | Harder | 11 of 22 |
| mode:ball | 9 Cycles | Harder | 13 of 22 |
| orb:blue | 10 xStep | Insane | 13 of 22 |
| mini | 11 Clutterfunk | Insane | 11 of 22 |
| mode:ufo | 12 Theory of Everything | Harder | 10 of 22 |
| speed:2x | 15 Electrodynamix | Insane | 7 of 22 |
| speed:3x | 15 Electrodynamix | Insane | 3 of 22 |
| dual | 16 Hexagon Force | Insane | 3 of 22 |
| speed:0.5x | 16 Hexagon Force | Insane | 5 of 22 |
| mode:wave | 17 Blast Processing | Harder | 6 of 22 |
| mode:robot | 19 Geometrical Dominator | Harder | 4 of 22 |
| orb:green | 20 Deadlocked | Demon | 3 of 22 |
| orb:black | 21 Fingerdash | Insane | 1 of 22 |
| orb:green dash | 21 Fingerdash | Insane | 2 of 22 |
| pad:red | 21 Fingerdash | Insane | 2 of 22 |
| orb:pink dash | 21 Fingerdash | Insane | 2 of 22 |
| mode:spider | 21 Fingerdash | Insane | 2 of 22 |
| orb:red | 21 Fingerdash | Insane | 2 of 22 |
| mode:swing | 22 Dash | Insane | 1 of 22 |
| orb:spider | 22 Dash | Insane | 1 of 22 |

Used in:
- **the difficulty check** (tools/score.js gate "mode tier"): a feature more than one tier above the level's target is a
  WARN -- the level reads harder than its timing windows say (a newer mode is unfamiliar). Soft: a brief may accept it
  with a reason. One tier above is common (a Normal level with a ball part).
- **compose** (tools/compose.js): a NOTE when a brief puts a section mode or speed more than a tier above its difficulty.
  An Easy level keeps to cube, ship, yellow / blue pads; gravity flips and yellow orbs come at Normal, pink pads at Hard,
  ball and pink / blue orbs at Harder, mini, UFO, wave, robot, dual, 2x / 3x / 0.5x and the other orbs at Insane+.
- Not in lib/difficulty.js's fitted attempts model (it is fitted on the user's runs, no mode term yet): the tier is a
  floor next to it. Open: fit a per-mode familiarity term once the user's runs cover more modes.
Our levels by tier floor (2026-11-24): 41/43 Normal; 45, 46 sketch, 62 Harder (ball, wave); 47, 61, 63-66 Insane (2x,
0.5x, dual, blue orb); 44, 50, 51, 52, 60, 67 Demon (a green orb).

## Too tight for the level (2026-11-25)

The user: "in the main levels, wherever a timing is too hard for the level, its probably not the path". A press whose player
window is under the level's tier floor -- 100 ms Easy / Normal, 90 Hard, 80 Harder, 60 Insane, 30 Demon (raised
2026-11-28 from the board's first cut 40/30/20 after Evgeni's notes: Jumper's 71 ms jump "clearly wrong, the path should have
been falling down", Electroman's 83 ms) -- marks a
spot where the route is probably not the intended one. `node tools/tight.js [n ...] [--fix] [--coins]` lists them per
main level; --fix re-searches each (lib/difficulty.js easierRoute with `below: floor`: drop / move / add taps nearby that
rejoin the route, judged by windows and joint chance) and saves the route when it is easier and still takes every portal.
What stays under the floor is a physics lead or a branch further back than the local search reaches. Flagged first
(board, 2026-11-25): xStep 25 ms, Electroman Adventures 8, Hexagon Force 8, Deadlocked 17, Dash 8. tools/mains.js runs
--fix after every job. Results: local/mains/tight.json.
Also from his notes on the showcase pictures (2026-11-28): orbs taken at the edge of their reach (Electroman's blue orbs 28-34
units past the centre -- humanCost's `orbOff` term now prefers the centre) and ship stretches flown too busy (ToE 11 inputs in
3 s, Jumper 8: "too pro" -- the ship controller tries 96 / 64 tick dwells first). `node tools/orbskip.js [n]` lists orbs
passed untaken, orbs fired over 24 units off centre and flying stretches over the tier's presses a second.

### Where it stands (handoff, 2026-11-28 evening)
- Running: `mains.js replan` over all 21 on today's rules (orbOff, long ship holds, tight re-search under 100 ms); log
  local/mains/replan.txt, routes pushed by its export at the end. A stale raw solve is resumed first.
- Electrodynamix's 83 ms UFO click at block 371.5: tight --fix of 18:14 UTC re-routed it ("two taps -33 and 100 ms", then
  "add tap 817 ms"); Insane's floor is 60, so it no longer counts as under. The lenient rule (tight.js) also needs the
  tightest press to open up by 8 ms, so it no longer adds taps for nothing.
- **The loose ("same corridor") rejoin** (2026-11-28, for Evgeni's "don't click, click later"): in mid-air modes (UFO, ball,
  robot) a different click almost never meets the route's EXACT state again (Electrodynamix: 5 of 1580 tries). With
  `opts.loose` (on with `lenient`, so tools/tight.js uses it; score() does not) a candidate that comes back to the same x,
  mode, gravity, speed and grounded with y within `REPAIR.LOOSE_Y` (12 units) is kept, and the rest is re-planned from there
  by a narrow sweep (`LOOSE_CAP` 100 states a tick) until it meets the old route exactly, at most 2 s on; at most
  `LOOSE_MAX` (8) such re-plans per tight press, measured after the exact ones. Check: `node tools/loosejoin.js [type ...]
  [--seeds N] [--below ms]` (generated UFO / ball pieces, loose off vs on): flappy seed 1 at --below 400 -- exact 0 fixes,
  loose 2 (tightest 233 -> 292 ms); ~1.5 min a flappy piece, ~8 s a ball piece. Next on the mains: Can't Let Go x 19144
  (drop then jump) and ToE 2 0:03 (take the orb) with `tight.js --fix` after the replan.
- Failing after resumes (physics leads): Hexagon Force 48%; Geometrical Dominator 48% (robot into thin line 468 turned 90 at
  ground level, x 15419); Deadlocked's route skips the 0.5x portal at x 27399 (mains runner on it). Dash owned by its thread.
- 2026-11-30 (physics ab953e4f, the dash orb line + teleport options): xStep and Deadlocked beaten again by `mains.js run`
  (resumes 24 / 48 min); Geometrical Dominator still 47.9%; Dash 34% -> 65.7% (PHYSICS.md "Dash's rotation maze").
- Coin routes: 18 of 21 got 3/3 on the physics of 2026-11-26; most broke with that night's physics and get redone by the
  coin pass after the plain routes.

### The cards' numbers: the most forgiving route (2026-12-02)
Evgeni on the showcase's main-level cards: Theory of Everything's "tightest jump 67 ms at 0:55" -- "this is wrong, there are
better timings there to do"; Hexagon Force's ship "67 presses" in 5 s (solver jitter); Theory of Everything 2's busy picture
framed on a lime background blob; long busy stretches cut off; 16 and 19-22 without pictures. What changed:
- **tools/tight.js --fix re-searches the 8 tightest jumps of every level** (`WIDEN`, up to `WIDEN_MS` 250 ms), not only those
  under the tier floor: ToE is Demon (floor 30, search 60), so its 67 ms was never searched. easierRoute keeps a change only
  where the tightest press there opens up by 8 ms+ (lenient) and the route still takes every portal.
- **Ship legs under 100 ms are merged like the wave's** (lib/natural.js mergeLegs on ship + wave stretches; routeCheck's
  `shipShort`, kept apart from the wave's `shortLegs` that score.js fails on; the level's merge budget 15 -> 60 s).
- **The card pictures are framed in the page on the page's own path** (tools/shoot.js `--frames`: a stretch of ticks -> its
  box, 16:9, at least 12 x 6.75 blocks; the level's zoom / rotate / static cameras ignored), the busy stretch whole with every
  press a numbered dot (the dots had never drawn: the page read `L.solution`, which does not exist). The page reports where
  the player and the trail landed; tools/mainshots.js refuses a picture with the player out of the middle 84%, under 95% of
  the trail in view, or on the ghost camera, and deletes the stale one (knowledge/mains/frames.json).
- **tools/cardcheck.js** checks the committed cards (WIDE, BUSYFLY ship > 4 / wave > 6 presses a second, NOPIC, FRAME,
  NOFRAME); `node tests/cardcheck.js`. **tools/maincards.js** runs the whole chain on the PC (tight --fix, export, moments,
  hard, shots, page, check) with before / after per level -> knowledge/mains/cards_history.jsonl.
- Open: the WIDE rule only sees what moving the press before the jump opens; a forgiving route further back is only found
  by tight.js's re-search. Results of the first PC run go below.
**PC run 2026-12-03 (PR 454; knowledge/mains/cards_history.jsonl):** tight --fix took 233 min for levels 13-22 (Deadlocked,
Fingerdash, Dash ~1 h each; needs `GDLM_HEAVY_CAP=240`, the 30 min watchdog stops it after 1-12), moments 62 min, hard 67 min,
shots 28 min. Widened: Dominator 63 -> 113 ms, Deadlocked 29 -> 38, Blast Processing 88 -> 92, Dry Out 125 -> 129. NOT fixed:
ToE 0:55 stays 67 ms (re-routed elsewhere, not there); Hexagon Force's ship keeps 52 presses in 2.9 s (mergeLegs took 21 of 166
short legs; blocks 943-1035 do not clear merged). ToE 2 got tighter (88 -> 71): open. Root cause (the solver-quirks thread):
difficulty_solve.js toViewer's naturalPlan runs out of its 10 min budget silently and keeps the raw solver route (Deadlocked,
Hexagon Force, Fingerdash); that thread fixes the planner and re-plans all 22 -- then `node tools/maincards.js --skip-fix`.
Open: Fingerdash's picture render times out (10 min, no frame); Dash's picture page replays a ghost (its jump snap picks the
moving group-39 block at tick 382 when deco is stripped); Stereo Madness's official_01.json is ok:false on "missed coin 3"
only, so it gets no new card. mainshots needs Pillow: it calls `PYTHON` or `python`.


## Main levels kept current (tools/mains.js)

**The finish check: a GD play (2026-12-12).** A main's saved route counts as current only after GD has played it, with the
probe mod (`probe.js play official:N`, practice mode, hands-off, muted), on the physics it was solved on, and the run ended
where the sim says. Until then it is "sim only". Why: every route had been judged by the sim alone since the 2026-11-26 batch.
When the sim had a rule wrong, the solver used it: the one-tick landing grace and the plain jump off a slope (PHYSICS.md "Two
landing facts from the visual-match runs"). The slope-lab fix then broke 11 of the 22 saved routes, and each of those would
have died in GD at that spot. After each re-solve round, play the 22 in batches (no heavy jobs while GD is open), compare tick
by tick (`tools/visualmatch.js`, `tools/probeagree.js`), and report per level: cleared, or died where and which sim rule was
at fault. Each spot where they part becomes the next lab. Log each batch's time.

**Three ways to fly a ship (Evgeni 2026-11-29, Stereo Madness):** "one is, in a way, like a noob. You just sit on the floor
and then you hold to the roof, and then you fly really a bit. Or someone, like me, would just straight fly with not too many
clicks somewhere in the vague middle. Or somebody really pro who just say, okay, whatever, I will straight fly with a lot of
CPS." The human route is the middle one: as few clicks as possible, roughly mid-corridor (lib/natural.js already tries the
long dwells 96 / 64 first and keeps a line with a quarter fewer presses). Resting on the floor / roof is fine on very easy
levels and in narrow, not-spiky corridors (RIDE). `tools/mainquirks.js`: `busyship` = a 1 s+ ship stretch over 2 presses a
second (the pro style); RIDE now counts only a narrow corridor flown mid-air AND busy (over 1.5 a second), since a calm
few-click line is just as human.

**LONGHOLD quirk (Evgeni 2026-11-29, Stereo Madness):** "it used to hold a lot wierdly. like a precise timing which is not
natural to hold for so long". `tools/mainquirks.js` now counts a ground-mode hold (cube, ball, robot, spider) of 300 ms or
more whose release has a player window under 60 ms. A person taps there, or holds loosely. Usually the solver rode a held
jump through landings on one exact release tick. The coarse sweep grain (PR 76) and the sweep's front cap are suspects:
compare `sweepgrain.js official:1 --every coarse,4` routes with it.

**What `tight.js N --fix` does to a route (2026-12-24, Evgeni: "all the human paths make sense, we don't have quirks anymore").**
In this order, each step kept only when the level still clears with no portal skipped:
1. tight presses searched again (`easierRoute`), and every orb the route goes past (orbskip.js TOUCHED / NEAR) tried as a way:
   an orb that makes the spot easier is taken, one that does not is kept as the level's bait (`solution.decoyOrbs`, tied to
   exactly this route), so mainquirks.js does not count it. A changed route can pass other orbs, so new ones are tried again
   (6 rounds at most). A tight press searched to the end with no easier way is **the level's own timing** (`solution.ownTight`,
   tied to the route too): Stereo Madness's triple spike at 561 leaves 71 ms from flat ground whoever plays it. mainquirks.js
   lists those apart and does not count them.
2. every flying stretch flown again by **lib/calmfly.js**: the whole stretch searched at once on the real physics, a button choice
   per 60 fps frame, for the flight that costs least: presses, legs under 150 ms (under 100 ms far more), time near a wall (a safe
   ride or slide is free). An end that does not carry on is mended by seedsolve. Kept only when a hand that is a little late and a
   little off (lib/flyhand.js) dies in it no more often. Hexagon Force's last ship went from 45 presses and 61 twitches to 11 and 0,
   Deadlocked's last wave from 17 and 16 to 7 and 0. The old merger (natural.js mergeLegs) only gets what is left.
3. two taps closer than a hand makes them (under 80 ms) move apart, even where the full spacing does not fit; jumps that do nothing
   go. "Nothing" is measured from the floor the cube stands on: upside down, a jump onto a lower step of the roof climbs (Can't
   Let Go at 634 was called an empty jump, and dies without it).
4. taps a hold takes become the hold (`holdRoute`); `difficulty_solve.js --replan` folds them too since 2026-12-24.

**Hard for nothing: `tools/roomy.js <n ...> [--fix]` (2026-12-27).** Evgeni watched our routes for Deadlocked and Can't Let Go in the
workbench viewer (`node tools/mains_view.js [n ...]` puts them there): orbs passed with a hard timing instead of taken, a jump where a
fall goes, "the flying in the corridor is way too tight. It's better to click there more times". mainquirks.js said 0 quirks for both,
because (1) it counted a press as fine when no SMALL change round it was easier (`easierRoute` moves one press, so a line with three easy
presses for one hard one was never seen), (2) an orb left out on purpose went on the level's list of bait orbs, (3) nothing measured how
near the walls a wave flies, and the calmest flight (fewest presses) was preferred to the roomiest.
- **On the ground** (cube, ball, robot, spider): each press's room = the ticks it can come earlier / later with the rest of the route fixed.
  Under 7 on one side, the stretch round it is played again by **lib/roomyline.js**: short taps, only where he stands or is in reach of an
  orb (moved orbs too), every line that is back on the old route where that stands, priced by the room of its presses.
- **In the air** (wave, ship): `calmfly.js ease`: when the unsteady hand (lib/flyhand.js) dies in over 6% of the spots, the stretch is flown
  with several weights for the walls and the flight the hand survives best is taken, more presses or not.
- After it the route needs `node tools/mains.js export`, and it has only cleared in the simulation until it is played in GD again.
- **Then the taps: `tools/tapcentre.js <n ...> [--fix]`** (2026-12-27, after the first plays of these routes in GD: 17 of 18 cleared, Hexagon Force died at 48.1 s on a
  mini UFO flap that lived on 2 ticks). roomOf moves the press alone, so a tap let go on the very tick of its landing looked roomy; this moves press and release together, as a
  finger does, lists what has under 3 ticks on a side and moves it to the middle of its room, or holds it a bit longer or shorter. Run it last, before the export.
  State 2026-12-27: centred in git for the levels GD had not cleared by then: Hexagon Force 15 -> 2, Geometrical Dominator 6 -> 1, Deadlocked 19 -> 5, Fingerdash 8 -> 4 (Dash was
  stopped after 45 min, not centred). The 17 GD cleared (`knowledge/mains/gdplays.jsonl`) keep the exact presses they cleared with, and the five centred ones
  (16, 19-22) cleared the same evening, each on the first play of its new presses: **all 22 of these routes have now cleared in real GD**, so `node tools/mainsplay.js` has nothing left to play until a route changes.
Results are in the "Hard for nothing" table below; tests `node tests/roomyline.js`, `node tests/calmfly.js`.

<!-- roomy table -->
| main level | tight presses | made easy | hardness before -> after |
|---|---|---|---|
| Stereo Madness | 6 | 3 | 96 -> 79 |
| Back On Track | 9 | 6 | 104 -> 61 |
| Polargeist | 12 | 9 | 141 -> 107 |
| Dry Out | 12 | 7 | 143 -> 84 |
| Base After Base | 12 | 7 | 163 -> 136 |
| Can't Let Go | 4 | 4 | 98 -> 88 |
| Jumper | 25 | 7 | 358 -> 308 |
| Time Machine | 10 | 3 | 201 -> 197 |
| Cycles | 11 | 6 | 177 -> 141 |
| xStep | 8 | 5 | 213 -> 210 |
| Clutterfunk | 31 | 20 | 386 -> 340 |
| Theory of Everything | 20 | 10 | 477 -> 404 |
| Electroman Adventures | 20 | 11 | 484 -> 359 |
| Clubstep | 37 | 21 | 730 -> 566 |
| Electrodynamix | 22 | 9 | 423 -> 344 |
| Hexagon Force | 24 | 8 | 490 -> 353 |
| Blast Processing | 13 | 10 | 351 -> 254 |
| Theory of Everything 2 | 32 | 18 | 672 -> 505 |
| Geometrical Dominator | 14 | 13 | 393 -> 293 |
| Deadlocked | 62 | 33 | 1064 -> 647 |
| Fingerdash | 60 | 47 | 774 -> 282 |
| Dash | 36 | 11 | 490 -> 378 |

Made easy = lines and flights replaced (one can hold several presses). Hardness = the sum of lib/roomyline.js `hardOf` over the ground presses. Deadlocked (three waves, the first 13 s) and Can't Let Go (opening,
58 s, 61.4 s) had been done by hand first, so their rows start from there. The full run took 1-22 min a level in the cloud (2 at a time); with `--mins` it stops at 10.

Standing rule (the user, 2026-11-24): RobTop's 22 main levels always have a current, human-like solve, and a main level
whose route fails is the **highest priority** heavy job ("If we have it failed then its highest priority").
- `node tools/mains.js status` (~10 s, no solving): each level's raw solve and human route replayed on today's sim, and
  the cheapest job that makes it current: `ok` (the human route clears, every portal taken), `mend` (it dies, but its own
  presses are mended where they die, then the route goes back to its old presses wherever the level still clears with them -- `comeBack`,
  2026-12-24: one broken ball spot in Theory of Everything 2 had become 32 repairs and five quirks --: tools/seedsolve.js, seconds; tests/mains_mend.js), `replan` (the raw solve
  still clears: `difficulty_solve.js N --replan`, seconds to ~11 min -- Hexagon Force's is the long one), `resume`
  (the raw solve dies: `--resume` from a bit before the trouble, checkpointed every 30 s).
- `node tools/mains.js run [n ...]`: does them one after another, replans first, at heavy priority `urgent` (above
  high, tools/heavy.js); one runner at a time; log and history in `local/mains/`.
- **In git** (2026-11-25, the user: "why dont we put the solutions on git?"): `knowledge/mains/routes.json` holds every main
  level's human route, raw solve and coin route as press timings only (no level data; a hash of the level text and the
  physics commit per route). `mains.js export [--push]` writes it; run and replan export and push it at their end; a new
  PC replays them on its own game (tools/mains_routes.js import, SETUP.md) instead of hours of solving.
- Automatic: `tools/serve.js`'s self-update starts `mains.js run` when a pull changes the physics or route code
  (mains.js ROUTE_CODE). A session that changes physics need not do anything else.
- 2026-11-25, after the no-landing-buffer change (46672ee): 1 ok (Blast Processing), 8 replans, 13 resumes; most raw
  solves now died in the first 2-11% (they leaned on the old buffer). Measured (local/mains/history.jsonl): replans
  5-97 s (Fingerdash 42 min), resumes 29-95 s (Hexagon Force 21 min, Deadlocked 5 min): the whole batch took 84 min.
  Result: 20/22 clear with a human route (21/22 since the 747 box fix the same night: Deadlocked beaten); Deadlocked (59%) and Dash (15%) still died at their open physics leads
  (PHYSICS.md handoff), which `run` reports and leaves until physics changes. `humanroute.js` still flags 33 ms UFO
  gaps (13, 15, 18) and holds through jumps (16, 21): spots where only an inhuman way was found.
- **When a resume keeps stopping at the same spot, look for the level's way before blaming an object** (2026-11-29,
  Geometrical Dominator): the resumed sweep stopped at block 514 (48%) on the vertical thin lines (468 turned 90) at x
  15419, after the robot had run 54 blocks along the floor UNDER the structures. Removing those lines let it go on, but the
  floor run was the sim's secret way, not the level's: `textmap.js official:19 --from 400 --to 520 --rows 26` shows the
  blue orb at block 433.8 the route passed by (`orbskip.js 19`: NEAR), a ceiling to ride upside down with hanging-spike
  gaps, and the row-10 platform past 514; the vertical lines are the wall that stops floor runners. So 468 stays solid
  (no real-game log reaches there: probe and Evgeni's runs end by 13%, gdsolver's plan drifts at block 92). The sweep
  from 418.5 never kept the orb branch; `tools/greedyroute.js 19 --from-tick 9790 --seed 9840:3` (the orb press, then
  one best press a round) got to block 565 in 14 rounds, and `difficulty_solve.js 19 --resume --from 16200 --no-traps`
  beat the level from there (348 s solve, 21 min with windows and lego). Open: why the sweep loses that branch.
- **Deadlocked's "skips 0.5x speed at x 27399" was the skip check, not the route** (2026-11-29): three slanted 0.5x portals at
  x 27399 / 27421 / 27429 form one stack, but stacks were grouped pairwise (< 30 apart) and 27399-27429 is exactly 30, so a
  route that took 27429 "skipped" 27399. lib/physics.js `stackGroups` now groups stacks transitively (skipCheck and both
  sweeps); Deadlocked's routes clear with no skip.
- A `--from` resume no longer replaces the saved route with one that dies sooner (2026-11-29: Hexagon Force's resume from
  block 940 stopped at 961 and overwrote the saved route that reached 978; restored from knowledge/mains/routes.json).
  `greedyroute.js` (one press per round) does not help in ship / dual ship: it got 978 -> 992 and stuck.
- Scoring them (`node tools/difficulty.js`, all 22): levels 1-20 took ~16 min (scored_NN.json 01:28-01:44 local), then
  Fingerdash's new route ran 60+ min without finishing and was killed (it held a heavy slot others waited on). Open:
  why scoring Fingerdash hangs (its replays fire 256 triggers; the 42 min replan points the same way). Until then score
  21 and 22 alone at low priority. The heavy lock's estimate for a full run came from one GDLM level (50 s): wrong.

## Demon ladder (2026-11-29)

Medium, then hard demons from Evgeni's save (B, HeLL, CastleMania, Still Life, Electrodynamix v2, Nine Circles XII, Toomas, ShatteR; Clubstep EX, Deadly ClubStep, ToE II v2, Jawbreaker, Nine Circles, DeCodeX, Future Funk), fetched to local/community/. `node tools/demonladder.js [--tier medium|hard] [--cap 30]` solves each (difficulty_solve c<id>, heavy slot, 30 min cap, checkpoint kept) and streams one line per level to local/demons/ladder.jsonl + local/demons/summary.md. Every failure is classed as Evgeni put it: **physics?** (the sweep ends early, every state dies at one spot: stop.js, then a lab) or **search?** (capped or a long sweep: resume --fine, greedyroute, the stuck helper). Results below as they land.


**The Top 1 ladder (2026-12-02)** (the coordinator for Evgeni: stress-test the solver on real hard levels in rising difficulty, older demons first, then the historical Top 1s in order from Demon Park until it hits a wall). `node tools/demonladder.js --list top1 [--from <id>] [--wall 3]`: the 44 Top 1s still on the servers (knowledge/levels/demonlist_top1.json's main table, oldest first: demon park 2013 ... GRIEF 2026), one solve each in the heavy queue (30 min watchdog), waits while GD is open, stops after 3 non-clears in a row. Peek: local/demons/top1_summary.md (and summary.md for the medium / hard ladder, re-run first on today's physics). A capped run's checkpoint gives the % and block; every result also lands in knowledge/measurements.jsonl ("solved", community:<id>). Results and each wall's root cause: the table below, filled as they land.

| level | year | result | block | cause |
|---|---|---|---|---|
| demon park | 2013 | CLEAR (21 s) | - | - |
| To the Grave | 2013 | CLEAR (30 s) | - | - |
| Extreme Park | 2013 | CLEAR (30 s) | - | - |
| FINAL DESTINATION | 2013 | first pass: stuck 98.3% | 985.6 | the ending is a FORK: one wall with a ship portal in its low gap and a cube portal in its high one; taking one "skipped" the other. Fix: lib/physics.js forkGroups -- portals at one x with a solid across the column between their centres are one requirement. CLEARS after it (321 s; trap: a ship portal lying on its side at 10145, jumped over) |
| demon world | 2013 | first pass: dies 16.2%; CLEARS after the fix (115 s) | 162.4 | a DECOY gravity portal (4725): the way goes under it, orb to orb just over the floor spikes (`tools/envelope.js c72540` found it). The trap fallback already allows decoys, but it gave up at the first LATER portal the strict search never reached (it had died first: reach Infinity read as "never touched, stuck there"). Fix: lib/physics.js solveSweep trap rounds -- mark the decoys found, run the strict search again past them; traps 4725, 8085 |
| demons time machine | 2013 | first pass: dies 26%; CLEARS after the fix (885 s) | 252.6 | the same: a decoy normal-gravity portal at 7395 (stay upside down, bounce off the caged orbs); traps 7395 and a ball portal at 8685 |
| Bicycle, The Hell zone, The Hell World | 2013-14 | CLEAR (104 / 68 / 14 s) | - | - |
| Heaven And Hell | 2014 | CLEAR 2026-12-03 (resume from block 810, 10 s) | - | GD dies on the same tick as the sim on the old route (probe run), so the physics was right; the way out is a one-block hole at y 285 near the top of the end wall (Evgeni: "there is a gap ... where you need to know where to fly"). The sweep's cap at 6000 states kept only the ranked (low, calm) states; `tools/envelope.js` (all heights) flew through. Fix: lib/physics.js `CAP_SPREAD` -- a capped flying front keeps 70% by rank and gives the rest round-robin to each 10-unit height; `tools/sweepheights.js` shows the front's heights per column. Solver bench: 24 of 24 ok, times 0.89-1.10x |
| The Hell origin (original) | 2014 | stuck 10.4% | 87.9 | (1) FIXED: a press used up by a ball tap was still a hold in the sim (PHYSICS.md "A dead hold"; probe run 1642). (2) OPEN: four small spikes (39) then a yellow pad: the sim lets one tick through (1934), 1932 grazes the last spike by 0.3 unit, 1936 the first; a 1-tick window in a 2014 level points at the small spike's hitbox (6 x 5.6, sure:false). (3) right after, a yellow and a blue gravity portal stacked at one spot. CHECKED 2026-12-03 (probe run, 3 jump ticks): GD dies exactly where the sim does for all three, so (2) and (3) are right in the sim; the wall is the search (another route) or the level does not play in 2.2 |
| Stereo Demoness (unnerfed) | 2014 | stuck 67.7% | 608.7 | a ship stretch by a saw: not studied yet |
| (overnight 2026-12-03, --wall 0, physics 9dbb317b) | 2014-26 | 4 more CLEAR: ICE Carbon Diablo X (334 s), Future demoness (234 s), Sakupen Hell (136 s), Sonic Wave (505 s) -> 13 of 44 | | the rest: local/demons/top1_summary.md. From 2018 on most die in the first 5% within seconds (physics?, not the search): Avernus at tick 0 inside two blocks 94 at the start (ship start, kA2 1; keys 61 / 64 / 67 / 96 on them), Society at x 64 by 747 teleports, Acheron / Sakupen Circles / Crimson Planet on small saws (1736 / 1708 / 1703), Firework / Slaughterhouse / Amethyst on spikes 144 / 216 / 103. Next: group them by killer id and check each id's kind and hitbox against GD (a probe lab), not level by level |
| Sakupen Egg (medium ladder) | | CLEAR (700 s) on the 12-03 physics (was capped at 64%) | | - |
| (re-run 2026-12-03 evening, --wall 0, the 30 not clearing; physics with TP_FIRST / CAP_BOOST / ORB_WINS / CAP_SPREAD) | 2014-26 | 2 more CLEAR: Stereo Demoness (559 s), Sakupen Circles (343 s) -> **16 of 44** | | moved on: Acheron 4.2 -> 39.7%, Abyss of Darkness 1.5 -> 6.6%, Avernus 0 -> 1.9%, Thinking Space II 7.5 -> 13.1%. Every wall named by `tools/wallwhy.js` (the killer, moving or static, unmodelled triggers before it): only Society (3620 / 2899 / 3006 / 3016 / 3032 ... at x 0), Stalemate Redux, Acheron and GRIEF (1812 on death) and Crimson Planet (1611 count) have unmodelled gameplay triggers before their wall; the rest die on static hazards: search or hitbox walls. Firework and Avernus die next to a TOGGLE ORB (1594, not in the sim then; modelled 2026-12-03 from the decompile, PHYSICS.md "Toggle orb"): Firework's orb moves a blue orb into place (group 10); a fresh solve with it still stops at block 37.9 (open: the search, or the moved orb's place). Avernus with the toggle orb and the cap window (fresh, 2 x 30 min): its sweep reached block 1022.5 of 1026, but that route skips the 3x speed portal at x 7705, so the resume threw it away and solved again from the start: block 213.9 (21%, was 1.9%) when the watchdog stopped it; checkpoint kept (`difficulty_solve c89496627` carries on). Open: is the 7705 skip a real way past the portal (GD lets it) or a sim hole. Full table: local/demons/top1_summary.md |

**The rated ladder (2026-12-08, cloud)** (Evgeni: "solve some more levels on the cloud, just slowly increasing the difficulty or covering more stuff"). 57 rated non-demon community levels his PC had fetched, Normal 3 -> Insane 9 (knowledge/levels/rated_ladder.json: id, name, creator, tier, length; the level files stay in local/community/, staged from the PC because boomlings is blocked in the cloud). `node tools/demonladder.js --list rated --jobs 2 --cap 15 --wall 0`: two solves at once, 15 min watchdog each, peek local/demons/rated_summary.md (+ rated.jsonl, rated_run.log). `node tools/mechanics.js --list rated` counts the unmodelled gameplay triggers over the set (which physics to add next, by how many levels need it). Walls found and fixed as general sim changes:
- Dreams (Hard 5) died at 2.3% at once: its start teleports with a 3022 teleport TRIGGER (not 2902), which the sim did not have. lib/physics.js now fires 3022 (x / touch / spawn): the player goes to its target group's object, with 2902's keys 354 / 345 / 346 (`GDLM_TP3022=0` = off). UNCHECKED in GD (LABS.md wants a station). A spawned 3022 with a delay jumps at once (open).
- 35 of 57 have an end trigger (3600): GD ends the level where it fires, with deco or a cut-scene past it, so "the last object's x + 90" was not the end. lib/physics.js now counts a fired 3600 as a clear (`GDLM_END3600=0` = off; UNCHECKED in GD).
- Honeycrisp (Hard 4) 28.9%: the only route found skips a portal in a ship stretch. Solved 2026-12-25: the portal is walled in, nobody can take it (`GDLM_FENCED`, "Third round" below).
- The next physics gap by count (`tools/mechanics.js --list rated`): the area triggers, area move 3006 in 45 of 57 levels. Mostly deco, but Celebration Station (3.9%) moves its blocks with it: a 901 drops group 12 by 60 at x 15, then a 3006 (key 218 -60, 222 length 600, 538 -1) brings them in near the player; the sim applies only the 901, so the blocks stay low and kill. The maths (strength from the distance to the centre over Length, deadzone, mod front / back, MoveDist 10 units a block, angle 0 = down) is in uhdanke.github.io/gd_docs "Area mechanics" / "Area triggers"; the key numbers are not, so map them from levels (`tools/teleportkeys.js`-style census) and check in a GD lab before trusting it. abyssal shrine (Harder 6) dies on tick 2 inside a plain block 1 at (15, 15), no group, no trigger on it: the player spawns inside it. Avernus (Top 1 ladder) and ALL THE MARBLES (ship start, blocks at x -15 and 15, nothing moves or hides them) die the same way at tick 0-2, and Remember (a hidden spike 8 at (15, 15), key 135, moved off later by a 901 at x 75) and Golden Haze too: 5 levels. The keys on them (116 = no effects, 96 = no glow, 507 = no particles, by gdlib's key table) do not explain it. GD plays both, so it does something at spawn the sim does not (push up? no collision for the first ticks?): a GD lab station to settle, not a guess. Blissful Anguish (0.1%) dies because a 3620 item compare at x 3 spawns the toggle that turns its first spikes off (4 levels use 3620).
Results (57/57, physics 4fc067a + 3022/3600, 15 min cap, 2 jobs, ~4.7 h in the cloud):
- **Cleared 18**: The Journey (N3), 500 Cigarettes (H4), ColorBlast, WORLDWIDE, PASSING BY, Cougar Ambush (Hr6), The Other Side, Astro III, Vibrant Level, BIRTHDAY, Imagine a place (Hr7), Cosmic Harmony, Discolite, Like That, Finestra (I8), Yellow Belly, Pristine, EXECUTION (I9). Clears do not fall with tier: 3 of 9 Insane 9s clear.
- **Capped 16 (search, still alive at 15 min)**: Dreams 31.8% (was 2.3% before 3022), TurnOmori 73.1, BIZARRO 33.9, Project Muse 19.7, Astro 23.7, Artificial level 27.4, CHAOTIC 57.1, Buzz Wave 37.8, Vertical Collab 2 90.1, Cycles 2k26 9.3, Just Stuff Happening 71.5, Swaggy 53.8, Spectral Mansion 61.4, keep it moving 68.7, oSiriS 44.7, Monday October 26th 78.5. A longer cap (`--cap 45`) is the cheap next try.
- **Search walls 8** (died past the start, no unmodelled trigger before it): Honeycrisp 28.9 (portal skip), sky highway 59.3, Leisure 87, purple guy 35.2, Mirage 67, LiniX Land 76.4 (portal skip), Nullspace 43.8 (Honeycrisp, Mirage and Nullspace clear since 2026-12-25, "Third round"), Happy Land 56.9.
- **Physics walls 15**: at 0-0.3% (the player spawned inside / on deco the sim calls solid or killing): abyssal shrine, ALL THE MARBLES, Remember, Golden Haze, snow, Blissful Anguish (3620 compare gates a toggle); Celebration Station 3.9 (3006 area move); Clubslide 7.9, Rever Au Fond 7.7, apokalipszis 18.1, SAMMAN 17.9 (sky), Not water 25.7 and lost in a dream 21.6 (portal skip), all night 26.6, Crystal drops 40.9 -- each wants `node tools/wallwhy.js c<id>` next.
- **GD run of the starts (2026-12-08, LABS.md "rated ladder starts")**: GD kills none at spawn; 4 of them start the player at another height on tick 1 (the sim keeps y 15) and snow starts as a thrown ball -- the spawn rule is header kA36 (the level's spawn group: its 38xx marker gives the start y; lib/physics.js `spawnY`, `GDLM_SPAWNGROUP=0` = off, 20 of the 57 use it), and 3610 / 3611 (GD's damage square / circle, invisible killers in 30 of 57) are hazards now. With both the sim dies where GD does on 5 of the 6 starts (LABS.md).
- **Old numbers of kA36 levels were played at the wrong height** (run 2): WORLDWIDE's earlier clear and TurnOmori's 73.1% were the ground floor under a level that spawns at y 3015 / 1515; from the real spawn they fall to 28.6% (WORLDWIDE: a 3610 scaled 30x, its only damage squares with key 18, meaning unknown) and 11.3% capped. GD uses only the marker's y: abyssal shrine's marker sits at x 105 and GD still starts at x ~0.
- **Run 2 (2026-12-08/09, the 38 levels with kA36 or damage squares, 15 min cap)**: 12 clear -- The Journey, 500 Cigarettes, ColorBlast, Cosmic Harmony, BIRTHDAY, Vibrant Level, EXECUTION, Finestra, Pristine, Yellow Belly, and new: all night, apokalipszis. Lost against run 1: WORLDWIDE (wrong height before), Imagine a place (9.8%, a 3610 wall turned -90 on the ground), Cougar Ambush (56.4%, a spike area-moved by 3006), Crystal drops (4%, new spawn height). New early deaths to check in GD: keep it moving spawns inside a slope (0%: its marker y 645 meets slopes that move triggers shift at the start), oSiriS dies on a 3610 floor strip at 5.5%. Open GD questions: do 3610s ever NOT kill (Imagine a place, oSiriS, WORLDWIDE's key 18), and does GD place the spawn after the first move triggers (keep it moving). `GDLM_DAMAGESQ=0` = squares off, for test routes. GD run 2026-12-09 (LABS.md "rated ladder damage squares"): Imagine a place's 3610 kills in GD (but GD's player is on a ledge at y ~806 the sim falls through, and 3% faster); oSiriS's ground strips do NOT kill -- the player rides through them. Not every 3610 kills; the rule is open (2899 key 532 is only "hide attempts", so not that).
- **Next physics work, by levels it unlocks**: (1) the start-of-level spawn (6 levels at ~0%: likely objects GD does not collide at spawn, or start-pos / 3022 at x 0) -- a LABS.md row asks GD; (2) area move 3006 (45 of 57 levels use it, 1 known wall); (3) item compare 3620. Then re-run the capped ones at a longer cap.

**Frame-perfect = extreme only** (Evgeni 2026-11-29): windows of ~4 ticks at 240 fps (~17 ms) show up only in extreme demons (the top ones have a few one-tick clicks); medium and hard demons "usually don't have really bad clicks". So a medium / hard clear whose route needs a window under 17 ms is tagged **physics? (too tight)**, likely a sim or route bug: `node tools/demonladder.js --windows`.


### The 38 "physics?" walls on 2026-12-13's rules (gauntlets + rated)

Re-run of every gauntlet / rated level classed physics? (23 + 15) on main 3f028554 (wave slope fix, mini wave portal,
mirror-first experiment flag off): **0 of 38 moved** -- each dies on the same tick as on 2026-12-12. `tools/wallwhy.js` on all
38 (logs local/logs/gauntlets_physics_20261213.log, rated_physics_20261213.log):
- **25 have a trigger the sim does not model before the wall.** Counts (levels): options 2899 14, area fade 3009 12, on death
  1812 11, advanced follow 3016 9, persistent item 3641 8, area tint 3010 7, sequence 3608 5, keyframe 3032 / anim 3033 5,
  gravity trigger 2066 5, follow player y 1814 5, area stop 3024 3, area scale 3008 3, item compare 3620 2, item edit 3619 2,
  advanced random 2068 2, touch 1595 2. Options / tint are visual or settings; the ones that move hitboxes or switch groups
  (advanced follow, keyframes, follow player y, item compare / edit + persistent items, area fade / scale on solids) are the
  next physics work, in that order by levels unblocked.
- **13 die on a static killer with nothing unmodelled before it**: hitbox or search walls (Lava #3, Demon #4, Magic #1,
  Monster #3, Forest #4, Water #4, Halloween #5, Inferno #1, Portal #1, Fantasy #1, Honeycrisp, Mirage, Rever Au Fond).
- **Seven die in the first 1%** -- a start the sim reads wrong, cheap to look at one by one: Blissful Anguish (a 3620 item
  compare at x 3 switches off the spike group 73 the sim keeps), Forest #4, Water #4, Fantasy #1 and keep it moving
  (a slope at tick 2-24), Buzz Wave, Acid #4.
  One by one (2026-12-13): **Blissful Anguish CLEARS** with item compare 3620 in the sim (it kills attempt 1 on purpose; the
  sim plays attempt 2, `GDLM_ATTEMPT`). **Forest #4**: the player starts on the ground over a 747 whose box ends at y 0 exactly;
  with `GDLM_PORTALEDGE=1` (edge contact counts, as cocos2d's intersectsRect) it teleports up as meant -- checked against every
  probe attempt before it is a default. **Water #4** and **Acid #4**: a hidden killer locked to the player's x (901 key 58; a
  spike 15 units behind, a 4x damage square 15 ahead) -- a trap for the ground, so the floor or the player must be elsewhere:
  Acid #4 has a follow player y 1814 on group 57 from x 15 (not modelled; GJBaseGameLayer::processPlayerFollowActions: each
  object of the group moves toward the player's y `delay` s ago + offset, by speed x 60 dt, capped by max speed), Water #4 a
  1-tick lock order to check in GD. **keep it moving**: spawns (kA36 marker 3802) at y 645 inside a flipped 22-degree slope 1744
  (hidden) and dies at tick 2. **Fantasy #1**: a ball dies on a 22-degree slope turned 270 degrees at tick 24. Both slope
  starts and Water #4 need a GD look (a lab), not a guess. Buzz Wave: advanced follow 3016 + area triggers, with the
  hitbox triggers. Item edit 3619 is in the sim too now (item targets only).

## Solver struggle vs difficulty (2026-11-29)

Evgeni: "maybe some how the solver data can help as it really struggles in more difficult levels". Measured with
`node tools/solvestruggle.js` (seconds; the newest coarse solve of each main in knowledge/measurements.jsonl, CPU per
second of level): Spearman with his ranking 0.67, stars 0.63, our v2 0.61 -- against v2's 0.94 / 0.95. Blended into v2 at
a tenth of its weight (z-scores of the logs) it moves his-rank agreement 0.94 -> 0.95 (one level's place), and worse
from a fifth up. So the solver's effort is shown (showcase cards, release page) but NOT scored: it measures the search
(how many player states stay apart -- Hexagon Force's 352 s, Deadlocked's 52 min), which follows the layout's openness more
than a person's difficulty. Where it may still help: per SECTION (tools/sweepgrain.js, tools/frontwhy.js -- which part of a
level keeps the most states apart) as a hint for the hardest stretches; not tried yet.

**The two hardest sections of a main** (`tools/mainhard.js <levels.local.js>`, PC, after `difficulty_solve N --replan`):
the two non-overlapping 5 s stretches whose presses and flown seconds cost the most in the v2 score, with their modes,
presses, tightest window, the room in flight and their share of the score -> knowledge/mains/hard.json (numbers only,
stamped) -> tools/showcase_mains.js (showcase cards) and tools/release_data.js (release page, "Main levels: our solver").

## Reverse play is harder (2026-12-02)

Evgeni: "every reverse gameplay is slightly harder than normal. for example in dry out or cant let go, those are the hardest
section for players ... in cant let go its the first time we have decent timings and its in reverse". Reverse = upside down in
a mode that does not flip by a click (cube, robot; ball / spider / swing flip on every press, so theirs is not reverse).

- **The score:** lib/difficulty.js `DIFF_V2.REV_K = 1.25`: a reverse jump press reads 1.25x narrower and slips 1.25x likelier,
  on top of MODE_K and GRAV_PEN. Fitted by `tools/revfit.js` (a grid of REV_K x GRAV_PEN on the 21 mains, streamed per level;
  `--write` -> knowledge/mains/reverse.json): objective (his ranking x2, stars, attempts) 0.893 without -> 0.899 with REV_K
  1.25 / GRAV 0.02; the step-up ladder SM < Dry Out < CLG < Clutterfunk < Clubstep still holds (tests/difficulty_modes.js).
- **The anchors:** the hardest 5 s stretch of Dry Out is 92% reverse (it was already, GRAV_PEN), Can't Let Go's moves from its
  74-79 s cube (0% reverse) to 60.5-65.5 s, 100% reverse. Dry Out's score moves little: its reverse windows are wide (200 ms+).
- **Before -> after** (v2): Dry Out 0.486 -> 0.494, Base After Base 0.689 -> 0.705, Can't Let Go 0.648 -> 0.738, Time Machine
  1.66 -> 1.77, Clutterfunk 2.75 -> 2.85, Hexagon Force 4.68 -> 4.80, Clubstep 5.95 -> 6.37, Deadlocked 6.91 -> 7.23; levels
  with little reverse play barely move.
- **Our levels:** typebuild builds a reverse section (`cube-ud`, or `ud` outside the click-flip modes) a tier down
  (`isReverse`, like fast flying modes); `node tools/reverseplay.js <level> --balance` = reverse play's v2 cost a second vs the
  rest, HARD over 2x (rules.js "reverse balance"). Test `node tests/revplay.js`.
- Open: wave / ship upside down are not priced by REV_K (flying presses pay through flight room; reverse wave stays Extreme
  only, rules.js "reverse wave"). Not checked against his own attempts per section.

### Evgeni's own pre-GDWorkbench levels (2026-12-09)

His 18 server uploads are in `examples/own/` (fetched on the PC: account evgiz0r, player 207159149; his, so in git). The 12
older ones solved with `node tools/demonladder.js --list own --jobs 1 --cap 15 --wall 0`: 9 clear (Machine Time, swingus,
my first rated level, yet another triple, orb adventure, quick skill check, ship chal only pros, cube timings, bit spammy).
Open: flying effects capped at 27.9% (uses area scale 3008 / area fade 3009, not in the sim); puzzle room dies at a saw just
past a 2902 teleport portal (the 2902 -> 2064 target is still a guess: a GD run there would settle it); RandomStep dies at
8.3% on spikes moved by 901s fired at random by an advanced random trigger (2068, not in the sim; wallwhy / mechanics list it since 2026-12-09: also EXECUTION and keep it moving use it).
`node tools/mechanics.js <ids>`: 9 of the 12 use no gameplay trigger the sim lacks; area rotate 3007 in 2.
Rated run 5 (12 capped / walled levels on the area + sections code, cap 20): Cosmic Harmony and apokalipszis clear.
Evgeni on the 3 open ones (2026-12-09): puzzle room needs reasoning (probably out of reach of brute search); flying effects
has random moves / scale / hue and other warping; RandomStep is a fully random staircase (a new one each attempt), so it has
no one route: the sim would need 2068 and a solver that checks every roll. All 3 parked; not physics bugs.

### Run 6 and where this thread stopped (2026-12-09)

Run 6 (11 levels the collision-sections change touches, cap 20): Discolite clears again. Just Stuff Happening capped at 83.5%,
BIZARRO 52.5%, ALL THE MARBLES 32.2%, Astro 26.7%, Remember 9.5%. Early walls: CHAOTIC 2.7% (was 57% before the kA36 spawn
change: it spawns high and hits a scaled block (128/129) moved by group 6; check the spawn height and moved scaled blocks),
Rever Au Fond 7.7% and Clubslide 7.9% (block), oSiriS 5.5% and lost in a dream 21.6% (portal skipped). The early walls go first
(`node tools/wallwhy.js c<id>`). Then the per-tick pose cache (PHYSICS.md "Area move (3006) and GD's collision sections"),
which should help every capped level, then re-run the capped ones with --cap 45.

### Run 7: touch triggers in the solver's keys, the pose cache, the early walls (2026-12-09)

- **Touch triggers split states** (`TOUCHKEY` in lib/physics.js, next to `COINKEY`; `GDLM_TOUCHKEY=0` = off): a touch trigger
  (key 11) fires only when the player's box meets it, so two states at one place can differ by a block a touch moved. The
  solvers' merge keys did not see it and kept the twin that walked under the touch. Now the live touch triggers fired within
  30 blocks behind the player go in the keys. CHAOTIC's 2.7% wall was this (two touch 901s at x 960 / 1050 raise group 6 over
  the way; a long held jump fires them): it gets to 5.2%. Its next stop is a search one: the route arrives upside down at the
  spider pad 3005 at x 2205 and is sent onto the spike floor. The old 57% came from spawning on the ground under the level.
- **Pose cache** (`poseCache` / `PoseCache` in lib/physics.js; `GDLM_POSECACHE=0` = off): moving objects' offsets and poses
  are shared by every search state with the same tick and trigger fields (s.fired, stopped, paused, psum, wseg, tgt, fol,
  lockAt, nfire), up to 6 contexts per s.fired; values that depend on the player (a lock-to-player still running, area moves
  on P1 / camera) stay per call (`PDEP`). Routes are the same with it on and off (5 of our levels, hashes equal). The speed
  on the capped community levels is not measured yet.
- **Rever Au Fond** (7.7%): the player spawns at x 0 inside an invisible steep ramp (four 1744 slopes, rot 90 + flip Y, group 2
  at alpha 0) that climbs to a floor at y 210; the sim walks under it on GD's ground into a funnel. Open: does GD carry a
  player that starts inside a slope up it (a spawn / slope question, not a search one). Since 2026-12-25 `GDLM_STARTRAMP` puts him on it: 66.8%.
- **Clubslide** (7.9%): the ball dies on a vertical thin line (468 rot 90, 1.5 x 30) at x 1919 beside moving 919 hazards;
  open whether GD's thin line kills from the side and the 919 hitbox (already open).
- Not looked at this round: oSiriS 5.5% and lost in a dream 21.6% (skipped portal), Remember 9.5%.

### Run 8: the "skipped a portal" walls, the pose cache measured, the capped levels at 45 min (2026-12-09)

- **Getting the files with no folder tools**: `tools/stagecomm.js pack` on the PC (a Remote Control session can run it)
  writes the ladder's .gdlvl files as base64 text parts under `local/xfer/ladder/`; OneDrive syncs them and the cloud reads
  each part with the Microsoft 365 connector (`.txt` with `?as=file`; `.gdlvl` is refused), then `stagecomm.js unpack`
  checks the sha256 and fills local/community/. 57 files, 11 MB, a few minutes.
- **A "skipped a portal" stop now says which portal and where the search was**: difficulty_solve saves `skipped`, `dieY`,
  `dieMode` (and prints them), tools/wallwhy.js lists the portals round the stop with what moves them, tools/stuck.js takes
  `c<id>`. Before, wallwhy replayed the (often empty) saved events and named an unrelated death.
- **lost in a dream** (21.6%): the whole course is 25-40 blocks up (solids and portals at y 750-1200 from x 0), but the sim
  starts on GD's ground at y 15 and walks under it to the ship portal at x 4575 (y 150), which no input reaches from there
  (stuck.js: 826 sequences pass, none takes it). Its kA36 spawn group (170) holds only an alpha trigger, no 38xx marker, so
  `spawnY` stays unset. Open: where GD starts this player (a hands-off start run like LABS.md "rated ladder starts" settles
  it). Group 181 does hold 291 3802 objects near the start, at y ~850: if GD takes ANY 38xx marker, or a marker of another
  group, the rule in lib/physics.js `spawnY` is too narrow.
- **oSiriS** (5.5%): a ground-level start; the gravity portal at x 1879 (y 218-293, two scaled yellow pads turned 90 / 270
  beside it) is taken by no input from block 42.7 (stuck.js, 240 sequences): the yellow pad at x 1725 on a slab does not lift
  the cube into it in the sim: launched at x 1704, the arc peaks at x 1797 (y 221) and is at y 111 by the portal, which wants
  y 203+. The slabs under the pads are moved by touch spawn triggers with a REMAP (1268 key 442: the spawned move triggers on
  group 356 act on 358 / 359 / 360), which the sim does not do (it moves 356); tools/mechanics.js now counts it ("1268r": only
  oSiriS of the 57). Those moves are a half-block dip and back, so likely not the whole wall. Open: a physics lead (the pad's
  launch, the turned side pads acting in GD, or the remap).
- **Pose cache measured** (`GDLM_POSECACHE=0` vs on, same level at once, 4 min each, steps per CPU second): Dreams 9633 vs
  8571 (-11%), Just Stuff Happening 18064 vs 20026 (+11%), Remember 17677 vs 21171 (+20%); at 8 min Dreams reached the same
  block both ways and Just Stuff Happening 12 blocks further with it. So 0-20%, not the large gain the profile suggested:
  the posing cost is mostly in contexts the cache cannot share (player-dependent locks and area moves, many s.fired sets).
- **Remember**: 2.7% after 20 min (run 6: 9.5%). With 4 min it reaches block 36-46. Not re-run (stopped before its turn).
- **Cap 45 re-run** (`GDLM_HEAVY_CAP=50`, two at once, physics aef6e84): Dreams 34.7% (was 31.8), BIZARRO 56.1 (52.5),
  Astro 33.6 (26.7; stopped by the watchdog at 50 min, read from its checkpoint), TurnOmori 10.0 (11.3), ALL THE MARBLES
  29.3 (32.2), Project Muse 7.9 (19.7). Three times longer buys a few % at most: these walls are search walls the sweep does
  not get past by time. Stopped after Astro and CHAOTIC (the other 11 capped levels would take ~4 h for the same small gains).
- **Project Muse runs out of memory** (8 GB heap at ~23 min, `--max-states 300000`): a dual UFO, so the search's states
  are big. The same 6 min run with the pose cache on and off grows alike (5.5 and 5.6 GB, same block 41.2, same 0.32M steps,
  ~700 steps per CPU s), so it is the search, not the cache. Next: `--max-states 100000` for duals, or a lighter dual state.

### Run 9: the teleport orb, Project Muse without the OOM, the early walls again (2026-12-10)

- **Getting the files**: this thread had folder tools, so `device_stage_files` copied the 57 `.gdlvl` files straight from
  the PC's `local/community/` into the container (a few seconds). Use that when a thread has folder access; tools/stagecomm.js
  (run 8) is only for threads without it.
- **The teleport orb 3027** (GD 2.2): a press while touching it moves the player to the object of its group 51 target, as the
  3022 trigger does (keys 354 / 345 / 346 by teleportOptions). Modelled in lib/physics.js useOrb (`act: "tport"`, lib/objects.js;
  UNCHECKED in GD; `GDLM_TPORB=0` = an orb that does nothing). It is in 3 of the 57: oSiriS, BIRTHDAY, Clubslide (no target).
- **oSiriS 5.5% -> 27.1%** (block 314.9, 77 s): run 8's "pad does not lift into the gravity portal at x 1879" was wrong: the
  way in is a teleport orb at (1875, 105) whose target (group 382) is a second orb at (1875, 255) inside the portal. New stop
  x 9446 in a spider part reached through group 152 (toggled at x 12615; black orbs, scaled yellow pads, a toggle gravity
  portal 2926, a static camera 1914): the spider dies into a block at (9465, 855). Unmodelled before it: 3016 advanced follow,
  3641, area fade / tint / scale, 2899. Open (search or the toggled group's place).
- **BIRTHDAY** still clears with the orb (129 s).
- **Project Muse** with `demonladder --max-states 100000`: no OOM (6.6 GB peak at 12 min, was 8 GB at 23 min), but capped at
  7.9% (block 45.4) after 25 min, the same as run 8. A dual-UFO search wall, not memory. `--max-states` is a demonladder option now.
- **10 min re-runs**: CHAOTIC 10.5% (a 5 min fresh run once got 15.9%, past the spider pad at x 2205, dying upside down into a
  static block at (6675, 645)), Remember 9.6% (run 8: 2.7%), Clubslide 7.9% and Rever Au Fond 7.7% (1 s: the spawn wall).
- **Clubslide**: the ball dies at x 1915.6 into a wall of three thin lines 468 turned 90 at x 1919.25 (y 165 / 195 / 225,
  ground level), with 919 sludge just past it. 468 is solid in GD 2.2's own list (objects_gd22 has it as non-deco; 30 x 1.5).
  Open: does GD let the ball through a 1.5-wide line side-on, or is the way over it (search)?
- tools/dyn_near.js fixed (`readGdlvl().levelStr`; it crashed on every level).

### Run 10: today's triggers, mirror-first, the open-air merge; hand-off (2026-12-12 / 13, PC thread)

Where it stands (local/demons/*.jsonl, the newest row per level): before the re-run **gauntlets 225 levels: 48 cleared,
154 search?, 23 physics?; rated 57: 12 cleared, 31 search?, 14 physics?**. **The whole re-run on ced718a7 (started 09:34Z,
stopped 15:05Z, partial): gauntlets 97 / 225 -- 46 cleared, 23 physics?, 28 search? (most of them the 15 min cap); rated not
started.** New clears in it: Fire #1, Fire #5, Poison #2, Shadow #2, Chaos #1; Poison #5 59.4 -> 79.8%, Ice #2 26.1 -> 77.5%
(now physics?), Spooky #2 2.9 -> 33.7%; drops: Fire #4 (item 6), Lava #5 88.2 -> 38.4% (a saw, not looked at), Chaos #2
cleared -> 14.1% and Chaos #3 18.1% -- Chaos #2's drop was the thorn box, fixed after (below). ced718a7 lacks the later fixes
of the day (portal edge, spawn group, slope push-out, thorn box, wave over a peak, the upside-down cube on a ceiling slope),
so the run was **restarted on main 7bafc486 at 15:05Z** (gauntlets, then rated, low priority, streaming into the same
files: `local/demons/gauntlets_summary.md` / `rated_summary.md`, log local/logs/fullladder_20261213b.log).

- **Later fixes of 2026-12-13** (PHYSICS.md, each with a switch; probeagree on the 705 real attempts from the start 195 ->
  198, none lost; routecheck the same 10 BROKEN): the ladder starts lab in GD (Evgeni's go) settled a 747's edge contact
  (`GDLM_PORTALEDGE`, on), the spawn group with no 38xx marker (`GDLM_SPAWNANY`) and Blissful's attempt 2; GD's slope
  push-out (`GDLM_SLOPEPUSH`: Fantasy #1 now dies where GD does); thorn 458 / 459 back to OpenGD's box (`GDLM_THORN=big` =
  the 5.2 x 9.6 one: tas 21 54 -> 487.6, Chaos #2 clears again); the wave's floor-slope head-on test not past the slope's
  peak (`GDLM_WAVEPAST`: tas 17 200 -> 311.9); the upside-down cube on a ceiling slope (`GDLM_UDSLOPE`, `GDLM_UDLAUNCH`:
  Fingerdash's seventh replay matches GD to its death).
- **Triggers modelled today** (lib/physics.js, each from the 2.2081 decompile, each with a switch, routecheck the same 10
  BROKEN after each; PHYSICS.md "Triggers modelled from the 2.2081 decompile"): item compare 3620 / item edit 3619
  (`GDLM_ICMP`, attempts as `GDLM_ATTEMPT` = 2) -> **Blissful Anguish CLEARS** (353 s: attempt 1 dies on purpose, attempt 2's
  compare spawns the toggle that takes the spikes away); follow player y 1814 (`GDLM_PFOLLOW`; its 5 ladder levels die where
  they did: Force #3 3.5%, Acid #3 7.6%, Acid #4 1%, NCS I #1 12.6%, Spooky #2 see the summary); area scale 3008
  (`GDLM_ASCALE`); advanced follow 3016 snap form (`GDLM_AFOLLOW`; follow lab worst miss 2414.7 -> 44.7 and 189.5 -> 0.25).
  Counted on the ladder: 3009 is area FADE (no hitbox), keyframes 3032 / 3033 target no gameplay object (WRONG: 16 ladder levels, Run 11), 3016 moves only a
  few gameplay objects (Spider #3 7, Buzz Wave 6, Spider #1 3, NCS I #1 2), 3008 is the big one (Spider #2: 224).
- **Solver speed**: the mirror-first dual front (`GDLM_DUALMIRROR`, default 500) and the open-air flyer merge
  (`GDLM_FLYMERGE`, default 15: Deadlocked coarse 259 -> 135 s, fine 819 -> 257 s; six levels all faster, all clear). PERF.md.
- **The first-1% levels** one by one: section "The 38 physics? walls" (Forest #4 a teleport portal's edge, `GDLM_PORTALEDGE`
  opt-in: probeagree's 442 real attempts unchanged either way; Water #4 / Acid #4 a killer locked to player x; keep it moving
  and Fantasy #1 slope starts).

**Open, for the next thread:**
1. **The ladder starts lab**: RUN 2026-12-13 (LABS.md); Water #4 SOLVED in Run 11 below.
   Fingerdash's practice playback dying at 1255 on a thorn (no thorn size fits it and gdsolver's plan): a thorn lab, only on
   Evgeni's go.
2. **Fingerdash's flipped slope**: FIXED (the upside-down cube on a ceiling slope, above).
3. **Deadlocked's mini portal tick**: the mini wave meets the 53-degree turned portal with a half 2.95-5.35 box; which tick
   GD takes it on is fitted, not read from the decompile.
4. **Advanced follow beyond the snap form** (DONE in Run 11 below): delay 292, max speed 298, range 308, easing > 1 and modes 1 / 2 (accelerate,
   steer with friction / near distance) are left out (the trigger is skipped); GD's code is in
   GJBaseGameLayer::processAdvancedFollowAction, with random variances (fast_rand) that a sim must fix.
5. The re-run's new walls: read them with `node tools/wallwhy.js c<id>` (killer, moving neighbours, unmodelled triggers).
6. **Fire #4 (28225110) 90.7% -> 24.3%, not a regression of today's triggers**: bisected over the physics commits since its
   12-12 run (a coarse sweep per commit in a scratch worktree): it dies from 1e55f930 (GD replay 4) on, and only
   `GDLM_COYOTE_AWAY=old` brings the clear back (36 s). The old route took a yellow pad off the ceiling as an upside-down
   mini cube and then JUMPED in mid-air 11 ticks later on the coyote flag the pad launch should have cleared -- a jump GD
   does not give. So its 90.7% stood on a sim bug; the wall at x 4290 (a slope) is the real search / physics question now.

### Run 11: Water #4, advanced follow in full, keyframes on gameplay (2026-12-13, solve6 thread)

Branch claude/solve6; every change behind a switch, on by default (PHYSICS.md "Run 11" has the rules and the guesses).

- **Water #4 (80044470) agrees with GD**: three rules, read off its first ticks against the decompile. (1) A blue pad turned
  266 at the start teleport's exit faces down (`GDLM_PADSIDE`; the sim had it facing neither way), (2) GD tests objects after
  the 747 in its section walk with the teleported player the same tick (`GDLM_TPORDER`), (3) a follow 1347 follows a leader
  that 1346 rotates about a centre (`GDLM_FOLROT`). Sim dies at step 225 on the block GD dies on at tick 225 (was tick 70 on
  the locked spike), both attempts.
- **Advanced follow 3016 in full** (`GDLM_AFFULL`): modes 0 / 1 / 2, easing, max speed, range, delay, x / y only,
  acceleration, friction, steering; random variances as their mean. Follow keyframe lab unchanged (its stations use the snap
  form). Only TurnOmori (151247337) has a non-snap 3016 on a gameplay group.
- **Keyframes DO move gameplay** -- Run 10's count was wrong: 3033 animates groups with hitbox objects in 16 ladder levels
  (Forest #5, Cyborg #5, NCS I #2 / #3, NCS II #1 / #3 / #4 / #5, Gauntlet 54 #1 / #4, Gauntlet 53 #5, Treasure #3,
  Spider #1, Astro III, lost in a dream, abyssal shrine). Modelled (`GDLM_KFANIM`): position keys, linear or spline,
  easing, X / Y / time mods. Follow keyframe lab station 3 (keyframe animation over 3 points): worst miss 240 -> 0 units.
- **Checks on all of it**: routecheck 184 levels, 37 clear, the same 10 BROKEN (local/routecheck/run11c.jsonl); probeagree
  **198 -> 200 of 705** real attempts end where the game did, 0 lost (the 2 = Water #4's; local/probeagree/run11_all.jsonl).
- `tools/demonladder.js --out <dir>`: a re-solve of a few levels beside a running full ladder writes its own summary.

Re-solved (`demonladder.js --only ... --cap 10 --out local/demons/run11`, low priority; before = the newest row of 12-12 / 13):

| level | why re-solved | before | after |
|---|---|---|---|
| Water #4 (80044470) | the fixed start | dies 0.2% (spike) | dies 1.4% (slope) |
| Forest #5 (106517747) | keyframes | capped 1.9% | capped 2.6% |
| Cyborg #5 (108627188) | keyframes | dies 4.3% (spike) | dies 4.3% (spike) |
| NCS I #2 (110774313) | keyframes | capped 9.6% | capped 23.1% |
| Treasure #3 (116662608) | keyframes | dies 22.7% (spike) | dies 22.7% (spike) |
| Spider #1 (131860273) | keyframes | dies 15.8% (block) | dies 15.8% (block) |
| abyssal shrine (152879694) | keyframes | dies 3.8% (skipped a portal) | dies 15.8% (skipped a portal) |
| lost in a dream (146197533) | keyframes | dies 21.6% (skipped a portal) | dies 49.6% (block) |
| TurnOmori (151247337) | advanced follow | capped 13.2% (12-12) | dies 11.3% (block) |

TurnOmori's drop is NOT Run 11: solved again with all five switches off it stops at the same block 96.9 (its 12-12 checkpoint
no longer replays on today's main physics; its only non-snap 3016 targets group 16, which holds no object). The eight
NCS / Gauntlet 53 / 54 / Astro III levels with keyframes that were capped with no % were not re-run (a 10 min cap shows
nothing there); the running full ladder reaches the gauntlet ones on its own code.

- **Time #5 (35165900) lost its clear in the 12-13 15:02Z full ladder (89.9%, capped) -- a search miss, not physics**: the
  level clears with NO press on today's sim and on the ladder's own commit 7bafc486 (its 10:42 clear was `events: []`), but
  the search took a pressing branch (226 presses) that sticks at x 26848 and ran into the 15 min cap. Fix in
  `tools/difficulty_solve.js` (`oldRouteClears`): before any search, the level's saved clearing route, then no presses at
  all, replayed on today's physics; a clear is kept at once (Time #5: 6 s, was 15 min capped). A ladder re-run so keeps every
  clear that still stands and spends its time on the walls. `GDLM_REPLAYOLD=0` = off; never with `--sweep` (a measurement of
  the search), `--fresh` or `--coins`. Open: why the search drops the no-press branch at all (the cheapest one).

- **The full ladder re-run, gauntlets (main 7bafc486, started 2026-12-13 15:02Z, 225 levels done 2026-12-14 08:33Z)**:
  **64 cleared, 45 physics?, 116 search?** (78 capped at 15 min, 83 ended by themselves); before it (Run 10's newest rows)
  55 / 37 / 133. 13 new clears (Ice #2, Poison #5, Bonus #1, Chaos #2, Demon #1, Death #2, Spooky #5, Haunted #1, Acid #2,
  Portal #2, Fantasy #1, Mystery #1, Cursed #3), 4 lost (Time #5 and Portal #3: search misses, their old clears still clear
  today -- the replay before a search keeps them now, so 66; Gem #4: the spawn rule, below; Mystery #4: not explained). 39
  levels up 10+ points, 13 down 10+. Speed: median 5.5 min a level, 1645 solve-minutes, 17.5 h wall (2 at a time): 12.8
  levels an hour.
- **The rated list (57, 2026-12-14 08:33-10:28Z)**: **21 cleared, 20 physics?, 16 search?** (7 capped, 29 ended); before 12 /
  14 / 31. 10 new clears (Celebration Station, WORLDWIDE, ALL THE MARBLES, Cougar Ambush, Astro III, Vibrant Level, all
  night, Vertical Collab 2, Spectral Mansion, EXECUTION), 1 lost (Blissful Anguish, 22.6%: the item compare on attempts --
  not looked at yet). Up 10+: lost in a dream 21.6 -> 49.6, keep it moving 0 -> 21.7, BIZARRO 31.9 -> 42.3. Down 10+:
  Leisure 87 -> 9.3, sky highway 59.3 -> 8.1, Monday October 26th 76.4 -> 18.5, Astro 67.8 -> 26.7, Artificial level 42.5 ->
  14.4, Remember 17.1 -> 1.8, Swaggy 52.6 -> 42.1 (`node tools/dropswitch.js <id>` on each is the next step). Median 1.4 min a
  level, 1.9 h wall, ~30 levels an hour.
- **All the ladders now (newest row per level, 342 levels): 108 cleared (32%)** -- gauntlets 64 / 225 (66 with Time #5 and
  Portal #3 kept by the replay), rated 21 / 57, Top 1 15 / 44, demon ladder 8 / 16; stuck: 140 search?, 81 physics?.
- **The 12-13 full ladder's lost clears and big drops (read while it ran, 2026-12-14)**: the old routes were gone (each run
  overwrites local/difficulty/c<id>.json), so `tools/dropswitch.js` replays the NEW route with each switch added since 12-12
  off, one at a time. Portal #3: its old clear (the one file left) still clears today = a search miss. **Gem #4 (115528545)
  is the spawn rule**: its route clears the whole level with `GDLM_SPAWNANY=0`, dies 20.5% with it -- its spawn group is one
  hidden pixel deco 2089 at y 585, the old clear started on the ground (does GD spawn on a deco? LABS.md, waiting on
  Evgeni's go). Grave #2 goes a little further with `GDLM_PADSIDE=0` (6.8 -> 8.4%). Mystery #4, Death #3, Power #5,
  Mystery #5, World #3, Galaxy #4 / #5, Doom #4, Power #2, Gem #2 / #3, Christmas #2: no single switch lets the route
  further -- search misses, or a mix of rules (a rule that blocked only the OLD way does not show this way).
  Since then difficulty_solve keeps every clear as `c<id>.clear.json` (145 saved at once) and replays it before searching.

**Open, for the next thread:** keyframe rotation / scale keys (522 / 523 / 546), close loop 376 and spawn on a key are not
modelled; the time mod 520 is read as a duration factor (a guess); mode 2's steer sign is a guess (decompile lost it). A lab
for a mode 1 / 2 advanced follow and a rotating keyframe path would settle them (only on Evgeni's go).

### Run 12: the drops read, the replay checks skips, the gravity trigger (2026-12-14, solve7 thread)

Branch claude/solve7. Evgeni (2026-12-14): "if things are stuck, we obviously need to somehow resolve them".

- **The Run 11 drops are search misses, not physics.** `tools/dropswitch.js` (now also replays a kept old clear,
  c<id>.clear.json) on the five that fell: Blissful Anguish's old clear still clears on today's sim (a search miss; the replay
  before search keeps it from now on); Leisure 87 -> 10% and Monday October 26th 76 -> 18.5%: no switch turned off brings
  the route back; sky highway 59 -> 8% and Gem #4 come from `GDLM_SPAWNANY`, which is GD's own rule
  (GJBaseGameLayer::resetPlayer: the start is `tryGetObject(spawn group)` = the group's main object, else ANY of its objects,
  x set to 0): sky highway's spawn group is one text object at y 1035, Gem #4's a hidden deco at y 585, so their old progress
  stood on the old (wrong) ground start. Mystery #4: no old route left to test.
- **Time #5's "clear" was a secret way.** Its no-press run passes UNDER the ship portal at x 285; the strict search refuses
  routes that skip a portal, so it was right to drop that branch. The replay before search (Run 11) took it as a clear; it now
  runs the same skip check (`clearsLean`: no path kept, only the states where the run first passes each portal plus the union of
  what it used, which is all `skipCheck` reads). Time #5 rejected, Blissful Anguish and Portal #3 kept: the gauntlets are 65
  cleared in effect, not 66. A demon that clears with no press is a sim bug further on, not a solve.
- **The 85 capped search? levels vs the run before**: 40 further, 19 at the same wall both times (capped twice, within 3
  points: where the search really sticks, the search work list), 15 shorter, 10 no % to compare. The 19: Monster #1 25.3%, Doom #2 25.7%,
  Forest #5 3.5%, Spooky #3 14.1%, Spooky #2 35.6%, Power #3 22.6%, Treasure #4 7%, Treasure #2 24.8%, Gem #1 65%, Inferno #5
  12.4%, Christmas #5 18.8%, Castle #5 49.7%, Universe #4 22.5%, Universe #5 11.2%, Discord #2 31.6%, Split #1 60.3%, Split #4
  6.1%, Dreams 34.7%, Golden Haze 48.1%.
- **The physics gaps list was stale.** `tools/ladderstuck.js --rank` listed triggers modelled since Run 10 / 11 (area scale,
  advanced follow, keyframes, follow player y, item compare / edit) at the top; and options 2899 (18 stops) is no gap:
  GJBaseGameLayer::processOptionsTrigger's one player-1 physics setting is "disable controls" (165, measured 2026-12-12), the
  rest hide / show things, sounds, respawn time, dual gravity link and boost slide (none in the stuck levels' census).
  Persistent item 3641 and on death 1812 act only across attempts (the solver plays one). `tools/wallwhy.js` MODELLED has them.
- **The gravity trigger 2066 in the sim** (`GDLM_GRAVTRIG`, on): GJBaseGameLayer::triggerGravityChange sets the player's
  m_gravityMod to key 148; PlayerObject::updateJump multiplies the mode's gravity by it (every mode but the wave). 138 / 200 =
  player 1 / 2 only, 201 = the player who fired it; player 1 only in the sim. Census: 1266 triggers in 131 downloaded levels,
  148 on all of them (0.25-14.3). UNCHECKED in GD. probeagree 200/705 (no attempt changed), routecheck the same 10 BROKEN plus
  gdlm_119_prison_lab (new since the baseline, no 2066 in it: its planned route dies 11.7% on a spike, for its owner).
- **The touch trigger 1595 in the sim** (`GDLM_TOUCHTRIG`, on): the gauntlets' top gap (25 stops). Once fired, every press
  of the button toggles group 51 (82: absent = flip, 1 = on, 2 = off); in hold mode (81) the release does the opposite;
  198 = 2 (player 2's button) left out. From GJEffectManager::playerButton (its non-hold toggle branch reads garbled: a flip
  assumed). 464 triggers in 136 downloaded levels. UNCHECKED in GD. Next on the gauntlets' list: count 1611 (10 stops),
  sequence 3608 (9), advanced random 2068 (7), area rotate 3007 (6). Top 1: 26 of its 29 stops have a static killer (search).
- **GLUNGUS ADVENTURES (138615726, 82 202 objects; Evgeni 2026-12-14: "it surely has milion features we didnt try").**
  Not modelled in it: area rotate 3007 x66, advanced random 2068 x25 (now modelled: `GDLM_ARANDOM`, a weighted pick of key
  152 seeded like random 1912, RandTriggerGameObject::getRandomGroupID; UNCHECKED), count 1611 x2, area fade / tint 3009 /
  3010 x3 (no hitbox). Its 18 touch triggers and gravity triggers are in since this run. The solve (`demonladder --list ids
  --only 138615726 --out local/demons/glungus`, 49 s) stops at 3.4% (block 61), every state dead: the first ball stretch,
  entered by jumping up through a ball portal turned flat (47 at 1683,50, -90), lands on a 219 piece at 1830,90 (group 8) and
  hits a wall of plain 207 blocks (no group, nothing moves them) at x 1845, y 30-120. `tools/envelope.js c138615726 --from 1600
  --to 1900`: no input gets past, highest y 119. Only an area fade is unmodelled before it; no switch turned off changes it.
  Ruled out from the decompile: cube -> ball keeps vy (switchToRollMode / toggleRollMode change no velocity); the area move on
  group 8 (3006 at x 1545) has no 218 / 241 move, only 219 = 3 and 232 = 383, which the census (2002 area moves, 183 levels)
  puts beside 218 / 231 as their +- variation keys: a jitter of a few units. Open: why GD gets through (a lane under the wall,
  y 0-30, is blocked by 220 at 1822,22.5 in the sim). **GD run (Evgeni's go, 2026-12-14 21:40Z, probe attempt 2655, file:
  play, no install):** the sim's route dies in GD too, on the same step (1745, x 1825.1 vs 1826.2), x identical all the way.
  So the wall is real and the sim is right there; the way past is a different path earlier (`envelope.js` from x 1100 finds
  none in the sim either: the next look is before x 1100, or a branch the search merged away). One small mismatch: GD's vy
  after the ball portal rises +0.141 a tick for 3 ticks before gravity (PHYSICS.md); with the game's values the ball still
  dies at the wall.
  **The way past: a force block (2069) on the portal** (Evgeni's showcase link, yFQW_yfZ7oI, ~6.8 s: the cube rolls along the
  floor into the flat portal and the ball is shot up over the wall). 54 in the level, none modelled; the +0.141 bump above
  was it. Now `GDLM_FORCEBLOCK` (PHYSICS.md); the re-solve (`--out local/demons/glungus2`, 262 s, capped by states) gets to
  6.8% (block 120, was 3.4%), search?: under a moving roof of spikes (group 550, three 901 moves), area fade the only
  unmodelled trigger before it. With `--max-states 900000` (`--out local/demons/glungus3`, 598 s) it gets to **16%** (block
  282, a ship stretch at y ~4460 after the 3022 teleport, a thorn 458), search? again; still only the area fade unmodelled
  before it.
- **What is left unmodelled before the rated ladder's stops** is small: area rotate 3007 (5 stops, all search?), sequence
  3608, player control 1932, area stop 3024 (1 each). Most physics? stops have a MOVING killer: our modelled movers are off
  somewhere, not missing (the next physics work: one moving-killer stop at a time against the decompile).

- **Re-solves, batch 1** (`demonladder --out local/demons/run12`, cap 15 min, 2026-12-14; 22 gauntlets with gravity
  triggers or a drop, then the 8 rated drops): 4 new clears (Christmas #3, Blissful Anguish, BIRTHDAY, Monday October 26th),
  Leisure 9.3 -> 78.5%. Batch 2 (22 gauntlets with touch triggers, `local/demons/run12b`) runs after it; its rows go below.

| level | id | before | Run 12 | stop |
|---|---|---|---|---|
| Spooky #4 | 126600303 | 43% | 21.1% | search? (capped) |
| Treasure #2 | 113352688 | 24.8% | 24.2% | search? (capped) |
| Treasure #3 | 116662608 | 22.7% | 22.7% | search? |
| Spider #3 | 133405788 | 10.4% | 10.4% | physics? |
| Spider #4 | 144576348 | 40.3% | 40.2% | search? (capped) |
| Gem #2 | 112290936 | 22.3% | 23.8% | search? (capped) |
| Christmas #3 | 113410989 | 46.1% | **clear** |  |
| Mystery #4 | 56026863 | 38.5% | 38.5% | physics? |
| Cyborg #5 | 108627188 | 4.3% | 8.3% | search? (capped) |
| Universe #4 | 83256789 | 22.5% | 37.4% | search? (capped) |
| NCS I #2 | 110774313 | 30.9% | 29.5% | search? (capped) |
| NCS I #4 | 110610038 | 0.7% | 1.9% | physics? |
| NCS II #2 | 110774310 | 4.2% | 3.1% | physics? |
| NCS II #3 | 110638716 | 9.2% | 9.2% | search? |
| NCS II #4 | 110473393 | 43% | 43% | search? |
| NCS II #5 | 110774330 | 16% | 15% | search? (capped) |
| Gauntlet 53 #1 | 116270632 | 48.8% | 48.8% | search? (capped) |
| Gauntlet 53 #2 | 115688378 | 6.4% | 8% | search? (capped) |
| Gauntlet 53 #3 | 116203102 | 1% | 1.1% | physics? |
| Gauntlet 53 #5 | 116285912 | 13.5% | 13.4% | search? (capped) |
| Gauntlet 54 #4 | 116284799 | 0.5% | 37.1% | search? (capped) |
| Gauntlet 54 #5 | 116285948 | 59% | 9.8% | search? (capped) |
| sky highway | 150404577 | 8.1% | 8.1% | search? |
| Leisure | 149517742 | 9.3% | 78.5% | search? (capped) |
| Blissful Anguish | 150410719 | 22.6% | **clear** |  |
| Happy Land | 151163186 | 19.8% | 19.8% | physics? |
| BIRTHDAY | 152554545 | 7.1% | **clear** |  |
| Imagine a place | 143563955 | 9.8% | 9.8% | physics? |
| apokalipszis | 143490003 | 88.8% | 88.8% | search? |
| Monday October 26th | 151297066 | 18.5% | **clear** |  |

Batch 2 (`local/demons/run12b`, 22 gauntlets with touch triggers, cap 15 min; 18 rows, 4 had nothing new to solve): 1 clear.

| level | id | Run 12 | stop |
|---|---|---|---|
| Magic #4 | 39853981 | **clear** |  |
| Monster #1 | 43908596 | 34% | search? (capped) |
| Spooky #2 | 64856159 | 37.7% | search? (capped) |
| Water #3 | 81764520 | 28.4% | search? (spike) |
| Acid #4 | 105524765 | 26.2% | physics? (block) |
| Power #1 | 91791295 | 60.8% | search? (capped) |
| Halloween #4 | 97472588 | 11.2% | physics? (skipped a portal) |
| Inferno #5 | 49941534 | 31.6% | search? (capped) |
| Strange #2 | 41092171 | 16.2% | search? (spike) |
| Christmas #1 | 41429267 | 47.9% | search? (capped) |
| Christmas #2 | 66057230 | 54.1% | search? (capped) |
| Christmas #4 | 58968008 | 29% | search? (capped) |
| Cyborg #1 | 82261821 | 5.7% | search? (capped) |
| Castle #3 | 64302902 | 9.4% | search? (capped) |
| Universe #2 | 83025300 | 74.2% | search? (skipped a portal) |
| Discord #1 | 89521875 | 65.9% | search? (capped) |
| Split #1 | 90459731 | 80.1% | search? (capped) |
| Split #5 | 90475473 | 23.2% | search? (capped) |

- **What the cleared levels say about difficulty** (Evgeni 2027-01-02: "not just solving, but the point is to understand"; `knowledge/levels/rated_cleared.json.gz`, the first 50 cleared levels with a known rating, on the routes real GD cleared; rank correlation
  with the rating, `tools/ratedcompare.js`): the window that the tightest 10 % of the presses fall under 0.86 (medians: 2-5 stars 204 ms, 6-9 stars 154, easy demon 133, medium demon and up 83), the hardest 5 s (each press counted (40 ms / window)^2, at most 1) 0.79, score v2 0.72,
  the median window 0.70, presses under 50 ms a second 0.57, the narrow end of the flying room 0.57, presses a second 0.42. **Logged search minutes and GD plays: about 0** -- hard for the solver is not hard for a person, so never use them as difficulty.
  A small, uneven sample (20 easy demons, 10 above). The search's own count per second (ways alive and dead, `knowledge/ladder/ways/<id>.json`, tools/floodroute.js) is new and not compared yet.
- **Look before you search longer** (Evgeni 2027-01-02: "there are showcases ... look at YouTube ... some kind of a reasoning process guides it more. So we are not stuck days upon days on small parts"). The rule: a level
  that stops at the same place twice is looked at in a showcase before any longer search. `tools/showcase.js`:
  1. Find a video of this very level and creator, best one with clicks (`python -m yt_dlp "ytsearch5:<name> w/ clicks"`); `node tools/showcase.js <url> --over` shows the whole of it. One from 2022 or before is GD 2.1: check a physics question on a newer one.
  2. Line it up: `--route <id> <route.json>` prints our mode, size and two-player changes with their times; find two of them in the video.
  3. `--at <s> --for 2 --fps 20..30` from 2 s before the stop: write down in plain words where he is, which way up, which orb, pad or portal he takes, which he passes by, when he jumps. Then the same seconds of our OWN GD play
     (the raw log has both players): is it the same movement? That tells search from physics at once.
  4. Search: the way read off the video as a seed or as `--gate`, `--must`, `--grav`, `--avoid` for `tools/floodroute.js`. If every way dies where he lives, measure him there against an orb or block of known height (1080p: about 3.2 pixels a unit,
     `--wide` at full size): the thing he stands on, or does not, is the physics that is wrong.
  First use, Plasma Pulse Finale 38655495 (35 minutes, after days of searching): I had ruled out the way the video takes (player 2 becomes a cube), because I thought he had to land behind a small spike; he jumps later and passes behind it. And the
  cube stood under a roof at 270 where the simulation had 300 (`GDLM_ROBOT270`). Zodiac 52374843: the video showed a wide zigzag where we stopped; today's rules pass it, the stop was an old search's.
  The next three (5-10 minutes each) were all search, not physics: Imagine a place 143563955 (its star line is a sloping ceiling: low first, then up between it and the mountain), TurnOmori 151247337 and Amethyst 119550490 (our way is the video's
  up to the stop). **The same name is no proof**: a video of 86417522 was taken for 143563955; give `--id <level id>`, and the tool refuses a video whose description names another.
- **GLUNGUS from its video** (Evgeni 2026-12-15: "once you have a video or showcase, you can know how to play the level ...
  rather than keeping a solver for 1 million years stuck at some wall"). The method: download the showcase (yt-dlp, into
  local/video/community/, never committed), read the flying stretch's holds off it (`tools/vidholds.py`: the icon's screen y
  per frame, the sign of its acceleration = the button), replay them in the sim, and play both the solver's route and the
  video's presses in GD with the probe (`probe.js play file:<lvl> --events <runs file>`, one run per attempt), then compare
  tick by tick. The video read the ship after the 3022 teleport (video 26.7-31.5 s; the video's time is the level's, the
  ball portal at 6.8 s in both): with its 6 holds the sim's ship flew ~300 units above the video's band from the first hold.
  The GD run (Evgeni's go, 2026-12-15 23:12Z, 2 attempts) found the first wrong thing much earlier: both died at tick 3528
  (14.7 s, robot) on a spike the sim had 22 units to the right -- **lock to camera X with a mod** (901 + 141, 143 = -0.05,
  duration -1: a parallax layer of spikes, group 1058), which the sim did not read. Now modelled (`GDLM_CAMLOCK`,
  PHYSICS.md): the sim dies on GD's tick on the same object. probeagree --all: 201 -> 203 of 708 (the 2 = these runs),
  0 lost. 168 of 788 downloaded levels use a camera-X lock (5081 triggers, 5405 locks with a mod, 2142 locked for good).
  Re-solve (`local/demons/glungus6`, 1M states, 13 min): **14.9%** (block 264), past the parallax spikes for real (the old
  17% went through them). GD run 2 (2026-12-16 07:40Z, that route): both attempts died at tick 5564 on the robot stairs
  (x 6406) where the sim lived -- two force blocks touched at once, neither with a force ID (530), add up in GD (-0.04 a
  tick), the sim had counted all ID-0 blocks once (PHYSICS.md "Force ID 0 is no ID"); fixed, the sim dies on GD's tick,
  probeagree +2, 0 lost. Re-solve after it: from the start it ran out of memory at 7.3% (block 128); seeded with the
  route GD confirmed to tick 5380 (`local/demons/glungus8`, 6 min): 14.9% again, now stopping at block 263.6 in the ship
  just after the 3022 teleport, the stretch the video says the sim flies wrong. Next: GD run 3 there (route + the video's
  holds, `local/demons/glungus_video/runs3.events.json`).
  GD run 3 (2026-12-16 10:00Z): both died ~27.5 s in that ship. Two more sim bugs, fixed: the 3022 there keeps the player's x
  (352 ignore X), and the force block's direction is its rotation X (131); probeagree +1, 0 lost. Re-solve from the route GD
  confirmed to tick 6370 (`local/demons/glungus9`): 14.8%, stops at once on a saw past the steep slope the ship slides down
  at x 7470-7500, the open slope mismatch in PHYSICS.md (GD falls slower there). Next: fix that from run 3's log.
  Fixed from run 3's log (it was a ceiling slope: PHYSICS.md "A released ship under a ceiling slope"); the sim then matches
  run 3 tick for tick to its death. Re-solve from GD's route to tick 6560 (`local/demons/glungus10`, 5 min): **15.5%**
  (block 274, spike, classed search?). Next: GD run 4 there (`runs4.events.json`: the new route + the video's holds).
  GD run 4 (2026-12-16 20:36Z): both died ~27.8 s; the launch off that slope SETS vy (-7.891) whatever it was; with it both
  attempts die on GD's tick in the sim. Re-solve from run 4's route (`glungus11` 25 min capped at block 316, `glungus12`
  4 min): **18.7%** (block 330, spike, search?). Next: GD run 5 on the new route (`runs5.events.json`).
  GD run 5 (2026-12-16 21:22Z): the sim follows the game tick for tick (no parting after 6376) but GD dies at tick 7003
  (29.2 s) on a moving saw 1707 (group 89.83, turned by rotate triggers about group 83) that the sim passes at 32.1 from its
  centre (fix radius on: kills under 15 + 12 = 27). GD's death log puts the saw 33.6 from the player, so either its radius
  here is bigger or GD collides with a "real position" off the logged one. The room-mover lab passed a 1707 at 29.2, so the
  radius 12 holds there. Next: a GD run with the probe watching that saw's group, to see where GD has it.
  Run 6 (watching): GD turns the ring about group 83's parent (key 274); fixed, the sim dies on GD's tick 7003.
  Re-solve from run 5's route to tick 6900 (`glungus13`, 25 min cap): **19.2%**, capped while still searching.
  **Hand-off (2026-12-16, thread closed by the one-day rule).** State: 19.2%, checkpoint in
  `local/difficulty/c138615726.part.json` (the PC's shared local/), route `c138615726.json`. GD runs 1-6 found 7 sim fixes
  (camera-X lock, force ID 0, teleport ignore X, force rotation X, ceiling-slope fall + ship force + over-cap pull, slope
  launch sets vy, group parent centre), all in PR 797, probeagree +9 overall, 0 lost. Method that worked: play the solver's
  route in GD from file (`probe.js play file:local/community/138615726.gdlvl --events <runs.json>`, his go each time), diff
  the probe log against the sim per tick (first tick they part), read the decompile there; add a probe `watch` block for
  moving objects. Seed the checkpoint with the GD-confirmed route before re-solving (the from-scratch solve runs out of
  memory at 7%). Next: `demonladder.js --list ids --only 138615726 --max-states 700000 --cap 25` (resumes), then a GD run
  at the next wall. Then the other open item: wall-stuck levels of batch 2 (Treasure #4 first).
  Resume 2026-12-17 (main merged in, `local/demons/glungus14`, 16 min, not capped): **25.9%** (progress block 458.1, tick
  9611 = 40.0 s), spike, classed search?. The wall: mini UFO, spike 216 at world (19725, 3763) rot 180 in groups 412 / 413,
  moved by an area move 3006 on 413 at world x 19635 (modelled, GDLM_AREA), beside a rotate-gameplay 2900 (same x); its
  neighbours move too. Nothing unmodelled affects play there (3010 area tint, 3009 fade, 1611 count, 2068 advanced random
  before it). `wallwhy.js` gave block 657 "37.1%" for it: it took the world x, which in a level with 38 teleports and a
  2900 is not progress; now it prints progress block / % (G.progressX) and the world x apart. Next: GD run 7 on the new
  route, watching groups 412 / 413 / 341 (`local/demons/glungus_video/runs7.events.json`, 2 attempts, 194 events to
  tick 9424): `node tools/probe.js play file:local/community/138615726.gdlvl --events local/demons/glungus_video/runs7.events.json`
  (his go first), then diff the probe log against the sim at the area move.
  GD run 7 (his go, 2026-12-17 15:50Z, 2 attempts): both died at tick 7728 (32.2 s, ship) on a turning 1705 (group 105),
  long before the wall. The presses GD played are the route's exactly, and the player matches the sim to 0.015 units, but
  GD's saw reaches ~0.5-1 unit further: the sim kills 2 ticks later (7730), so probeagree counts it as agreement, and the
  route's release at 7728 lets the sim's ship through. Not the radius alone (PHYSICS.md "Fix Radius Collision", open item).
  Run 7's logs were 928 MB an attempt (the watch block); probe.js now reads logs in chunks. Next: GD run 8 watching group
  105 (`runs8.events.json`, 1 attempt to tick 7800): `node tools/probe.js play file:local/community/138615726.gdlvl
  --events local/demons/glungus_video/runs8.events.json --launch`.
  GD run 8 (his go, 16:20Z, watching groups 105 / 35): the same death; GD collides with moving objects at their place on
  the frame's first tick, the 918 mover runs 2 ticks late in the sim, and the 1705 / 918 radii look off by ~0.4-0.5
  (PHYSICS.md "Fix Radius Collision", run 8). Not in the sim yet: each piece alone breaks another attempt; the three
  together need a broader probeagree pass before the re-solve.
  Fitted (2026-12-17): the 918's lag is a move on a group a rotate also turns starting with the rotate's 2-tick lag (an exact
  match on the 918), but the same rule breaks run 6's group 83, so it stays a switch (`GDLM_MOVEROTLAG`, off); the
  frame-held collision place (`GDLM_DYNFRAME`) alone breaks tick 4485, off. **1705's radius is 32.7** (on by default, since 2026-12-25 for scaled ones only: a normal-size one is 32.52 at most;
  probeagree --all: 719 attempts, 0 lost, 1 more exact), and probeagree now flags a death 2 steps off as "near"
  (`--strict` counts it out). Re-solve: the ladder's resume got stuck behind the saw at its 300 / 900 / 2700 backs and fell
  back to a solve from scratch (out of memory at 6.8%, writing a bad checkpoint: both moved to
  `local/difficulty/aside_20261217/`); `difficulty_solve.js c138615726 --resume --from 9800` (16 min) got past it:
  **25.9%** again (block 458.1, tick 9611, the area-moved spike of the morning), past the 1705 at 62.67 (GD kills under
  ~62.3). Next: GD run 9 on that route, watching groups 105 (the saw) and 412 / 413 (the wall):
  `node tools/probe.js play file:local/community/138615726.gdlvl --events local/demons/glungus_video/runs9.events.json --launch`.
  GD run 9 (his go, 21:15Z): **past the 1705 in GD** (the 32.7 radius holds), then died at tick 9074 (37.8 s, UFO) on a
  3610 damage square, before the sim's wall. The sim parts from GD at tick 8664: both land at feet y 4402.7, then GD
  stays grounded and sinks ~0.2 a tick (riding a block down) while the sim's UFO lifts off and falls. The block that sinks
  at that rate is a 467 of group 382 (four plain 901 moves, the last -150 over 1.5 s, ease 2; no rotate, so not the
  move-lag rule), but in the sim its top is ~6 above the player's feet: GD has it elsewhere, or carries the player down
  with it. probeagree marks the run as a mismatch (sim dies 9172). Next: GD run 10 watching groups 382 / 84 to tick 9100
  (`runs10.events.json`): `node tools/probe.js play file:local/community/138615726.gdlvl --events
  local/demons/glungus_video/runs10.events.json --launch`.
  GD run 10 (his go, 22:16Z, watching 382 / 84): the same death; the 467 is where the sim has it (within ~0.2), and GD
  **carries the grounded UFO down with the sinking block** (vy 0, the block's 0.2 a tick) where the sim let it fall. Now
  modelled (`GDLM_CARRY`, on: a player grounded on a moving solid that moves away below it moves with it; the sim then
  matches GD to 0.001 there and runs 9 / 10 die 1 tick from GD; probeagree --all 721 attempts, 0 lost, +2). Re-solve
  (`--resume --from 11600`, out of memory after 9 min with a checkpoint at 25.4%; `--resume --max-states 500000`, 38 s):
  **25.9%** (block 458.1, tick 9611), the area-moved spike in mini UFO again, now on GD-checked physics up to there.
  Next: GD run 11 on that route watching groups 412 / 413 (`runs11.events.json`): `node tools/probe.js play
  file:local/community/138615726.gdlvl --events local/demons/glungus_video/runs11.events.json --launch`.
  **Hand-off (2026-12-18, thread closed by the one-day rule).** State: **25.9%** (block 458.1, tick 9611), route in
  `local/difficulty/c138615726.json` on the PC's shared local/ (no part.json; older checkpoints in
  `local/difficulty/aside_20261217/`), physics 7c780c80+. The wall: mini UFO, spike 216 of groups 412 / 413 moved by an
  area move 3006 at world x 19635 (beside a 2900); GD has not played it yet. Today's GD runs 7-10 gave: 1705 r 32.7 (on),
  carried down by a sinking block (on), probe.js reads watch logs of any size, probeagree flags deaths 2 steps off
  ("near", `--strict`), wallwhy.js reports progress (teleport / 2900 levels). Switches left off, each breaking another
  attempt alone: `GDLM_MOVEROTLAG` (a move on a group a rotate turns starts 2 ticks late: exact on the 918 of group 35,
  wrong on run 6's group 83), `GDLM_DYNFRAME` (collide at the frame-start place), `GDLM_SAWPAD` / `GDLM_SAWRK`; and the
  918's radius (GD: under 23.35, table 24). Next: GD run 11 (`runs11.events.json`, his typed go, GD closed, no other
  thread using GD), diff with probe_frames.js steps, fix where they part, then `difficulty_solve.js c138615726 --resume
  --from <x a few blocks back>` (the ladder's resume falls back to a scratch solve that runs out of memory at ~7%; with
  an out-of-memory crash, resume from its checkpoint with `--max-states 500000`). PR 797 holds all of it.
  **GD run 11 (2026-12-18, his standing go): the 25.9% wall is not a wall in GD -- the level has a random minigame hub
  there.** GD and the sim agree to tick 9549 (39.8 s). At x 13665 an advanced random trigger (2068, 257 / 258 / 259 at 10
  each) picks one of three teleports into minigame rooms far above the run (target groups 185 / 163 / 205; 280 is a 4th
  room). Run 11 drew 259 -> room 205 (16995, 6404), as the sim's seed did. GD then went 205 -> 220 (a wave spot, 4 ticks)
  -> back to 205, and held the player still at x 16995 (cube, grounded, no press left in the route) for 670 ticks until a
  spike (8) at its spot killed it at tick 10227 -- the minigame's "lose" with no input. The sim instead runs the room's
  whole spawn chain (touch spawn 1268 at 16995 6389, group 213, `441` = spawn ordered) in that one tick: teleports 220,
  163, 185, 280, then the room-280 exit to group 338 at (19635, 3795) -- the "25.9% wall" is that wrong place. Tried (off,
  `GDLM_SPAWNORD=1`): spawn-ordered firing by x and toggles acting at once inside a chain: the sim then ping-pongs between
  rooms every tick; still not GD. Debug knobs kept: `GDLM_TPTRACE=1` (each teleport), `GDLM_FIRETRACE=a,b` (every trigger
  fired in ticks a..b). **What it means:** past 39.8 s GLUNGUS is a set of minigames picked at random per attempt, each a
  scripted room (spawn loops with delays, collision triggers 1815, item counters, a held player). No fixed press list beats
  it every attempt, and the sim models none of the room machinery (repeated spawns with delays, the hold). Going on needs
  either a study of each room in GD (watch runs that log groups 213 / 1235 and take inputs in the room) and a model of its
  machinery, or stopping GLUNGUS at 39.8 s (25.9% of the level's length, sim and GD agreeing). probeagree marks run 11 as
  a mismatch (sim 9610 vs GD 10227), as it should.
  **Study plan for the minigame rooms (Evgeni 2026-12-18 chose "Study the minigame rooms"; for the next thread).**
  The hub (entered at tick 9550, x 13665): advanced random 2068 at (13665, 3795), key 152 "257.10.258.10.259.10" ->
  3022s at x 13665 (y 3765 / 3735 / 3705) -> rooms by target group: **185** at (14835, 6465), **163** at (15900, 6391),
  **205** at (16995, 6404); a 4th, **280** at (18150, 6472), is reached from inside the rooms (3022s at x 15525 / 16605 /
  17835 / 16785 / 15423, y 5700-10200, spawn-triggered, grouped per room: 261-264 / 137, 265-269 / 165, 270-274 / 213,
  335-337, 1097 / 1180 / 1283 / 1500). Leaving: room 280's touch spawn 1268 at (18159, 6467) -> group 282 -> 3022 at
  (19500, 5985) -> group 338 at (19635, 3795), the run again (2900 rotated gameplay beside it). Done rooms are switched off
  by 1049 toggles (no 56 = off) on 272 / 273 / 274 / 336 (at x 16035 / 15045, y 5775-5805; 17775 / 16725), so each
  attempt plays the rooms in a random order, each once. Rough census per room band (y 6000-8000): 185: 57 collision
  triggers 1815 + 63 collision blocks 1816, 53 toggles, 15 stops, 1 item compare 3620; 163: 17 spawns, 10 teleports, 10
  1815, 6 pickups 1817, 2 2068 + 3 1912; 205: 11 teleports, 12 1816, 5 item compares 3620, 34 toggles; 280: 38 collision
  blocks, 1 random. Each room has a static camera 1914 and an options 2899 on arrival.
  What the sim lacks (from run 11's trace, `GDLM_FIRETRACE=9548,9551`): (1) spawn chains with delays as GD runs them --
  the sim runs a teleport / random / pickup the moment it is spawned even when its spawn has a delay, and a toggle only
  after the whole tick, so triggers a toggle switches off earlier in the same chain still fire; (2) "spawn ordered" (441,
  on the room's touch spawn): GD's order inside a spawned group (x order is a guess, `GDLM_SPAWNORD`); (3) the held player:
  GD kept the cube at x 16995 for 670 ticks -- find what holds it (a teleport loop on a repeated spawn? the 3022 keys 345 /
  350, unknown; options 2899 / player control); (4) collision triggers 1815 / 1816 driving the minigame (the sim has them
  as listeners, STORYFIGHT.md, unchecked here); (5) item compares 3620 on the room's counters.
  GD runs needed (each on Evgeni's go or a standing go, GD closed, no other thread on GD; probe mod watch logs are ~1 GB,
  probe.js reads them): **force a room** with a fixed-roll copy -- a local copy of the level (local/community/, never
  committed) with the 2068's 152 cut to one group ("257.10", "258.10" or "259.10"); a small `tools/fixroll.js <lvl>
  <trigger x,y> <group>` that writes it is the first tool to make (also for any random level); same for the 1912s
  inside a room when the next room must be fixed. Per room: (a) a hands-off run (the GLUNGUS route to tick 9528, then
  nothing) watching the room's groups (205: 213, 1235, 220, 157; 163: 270-274, 137; 185: 261-264; 280: 282, 336) with
  `every: 1` -- what moves, what holds the player, what kills; (b) runs that press in the room (a tap every 0.25 s, a
  hold, taps on what (a) shows) to learn what the minigame wants; (c) after the model, a replay of a press list that clears
  the room, checked with probe_frames.js steps (frame ticks only: `grep "\*"`).
  Order of work: 1 `tools/fixroll.js` + fixed copies for 257 / 258 / 259; 2 room 205 first (run 11 already shows its start:
  205 -> 220 for 4 ticks -> 205, held, spike at 10227), run (a), model the hold and its chain, probeagree --all 0 lost;
  3 rooms 163, 185, 280 the same way; 4 the hand-over between rooms (toggles 272-274 / 336 and the 1912s picking the
  next) and the exit to 338; 5 the solver: a route per room order is a branch (the sim's `rseed` picks it,
  tools/randbranch.js runs a route under several seeds), so the solve goes room by room with `--resume --from`, and
  "beaten" means a route that clears every room order (or a report per order); 6 one full GD run on a fixed-roll copy,
  then on the real level. Keep the per-room findings in PHYSICS.md (a "GLUNGUS minigame rooms" section) and this hand-off.
  **Rooms studied (2026-12-18, knowledge/levels/glungus_rooms.md: each trick with how it works, GD's evidence, the sim's
  status).** Tools: `tools/roommap.js` (a box's triggers, `--chain G`, `--who G`), `tools/fixroll.js` (a copy with a random
  fixed or a twin target taken out), `tools/roomsim.js` (a run in the sim beside a probe log). 18 + 18 GD runs on forced
  copies (`local/demons/glungus_rooms/`). What GD showed: every room ends on its own ordered-spawn timeline (441: trigger
  x / 311.58 s, decompile) and losing switches on a hidden spike under the player (fishing +600 ticks, duel +406, hockey
  ~+674); each room's teleport target group has a twin (a 2-player variant) and GD lands in either at random; fishing,
  hockey and rhythm read P1's and P2's buttons separately through touch triggers (198 = 1 / 2) in this 1-player level;
  hockey's goalie is a dual P2 mini wave left alone in a corridor (hold = down); fishing is P1 taps raising a marker, then one P2 press in the green zone; the duel is catching the cat's bullet with your body (jump into it when it hops)
  ; hockey's and the duel's result depends on GD's random picks. In the sim (`GDLM_ROOMS=1`, off by default):
  ordered-spawn delays, delayed instant triggers, toggles at once. In GD (batch 3): one
  attempt won fishing (P1 taps + P2 at tick 9805, a ~10-tick window), the duel and hockey's 2-player twin, and died 644 ticks
  into the rhythm room (it can be lost); hockey won once with a 60-tick hold. Evgeni chose (2026-12-18): "Model the rooms in the sim".
  **The rooms in the sim (2026-12-18 evening, `GDLM_ROOMS=1`).** Modelled from the decompile and checked on the GD runs:
  player 2's button (`{tick, type, p2: true}`), touch triggers that keep listening until a stop trigger (oldest first),
  spawn on activate (touch / collision 56 / count 1611), spawning an off group does nothing, a delayed trigger checks its
  groups when it fires, reverse 1917, a P1 teleported out of the dual band leaving P2 its band and controls, the sequence
  trigger 3607. probeagree --all on 722 real attempts: the same 217 agree with the switch off and on (before 3607 went in).
  Against GD: fishing loses on the game's tick and leaves on the game's tick after a catch, hockey's arrival matches tick
  for tick, 5 of 6 duel runs end the same way. **`tools/roomsolve.js`** plays each room as a person would from the route's
  arrival (fishing: tap the marker every 30 ticks, P2 the tick the catch listener appears; duel: hold; hockey: nothing on
  the sim's roll; rhythm: each column's button when its hit listener appears) and comes out at Chapter 2 (x 20008, ~54 s:
  past the 39.8 s stop). Random rolls: the sim's come from the level's seed, so a route answers one set of rolls
  (`--seed N` another); what carries to GD is the play per room, not the ticks. The saved route before the rooms is in
  local/difficulty/aside_20261218/. **Then:** `GDLM_ROOMS=1 difficulty_solve.js c138615726 --resume --from 17100` (--from is in progress units, GD.progressX, not x: the rooms run back and teleport, so the rhythm exit at x 19635 is progress ~17020; its
  replay now carries P2's presses).
  **The solve on from Chapter 2 (2026-12-18 21:00Z):** it starts (block 570, past the rhythm exit) but the sweep moved 10
  progress units in 11 min and then ran out of its 4 GB: Chapter 2 opens with a rotated-gameplay trigger (2900, 166 = 2),
  a static camera, an area move and options triggers on one spot, and each sweep state carries the rooms' trigger state
  (listeners, off groups, sequences) on an 82k-object level. The route still dies at x 20008 (spike), ~54 s.
  **Later the same night (2026-12-18 22:00-22:30Z):** the 722-attempt check with 3607 in: the same 217 agree (0 lost).
  The memory was the solver, not Chapter 2 (PERF.md "Sweep memory on a trigger-heavy level"): fixed without changing any
  route. Chapter 2 opens with a touch rotate-gameplay (2900) that sets the player going right again after the rooms' reverse
  walls (glungus_rooms.md #17, in the sim under `GDLM_ROOMS=1`). **GD checked the rhythm room:** a copy sent straight there
  with its note rolls fixed: no input, GD and the sim both die on tick 10197; the sim's presses 8-10 ticks into each note
  win it in GD too and both die on Chapter 2's first spike on tick 10981. The solve then went on past that spike: progress
  18 330 at 16 min (out of 4 GB), then 19 120 by 22:30Z with a 7 GB heap (checkpoints in local/difficulty/, every 30 s).
  **Next:** (1) let the solve run on (`GDLM_ROOMS=1 NODE_OPTIONS=--max-old-space-size=7000 node tools/difficulty_solve.js
  c138615726 --resume`; its watchdog stops it at 30 min, a rerun carries on from the checkpoint while lib/physics.js is
  unchanged); (2) the snaps' memory (a full front every 480 ticks) so 4 GB is enough; (3) twin targets (#2); (4) probeagree
  reading the logs' P2 presses; (5) difficulty: price each room by the reaction it asks (the catch window ~10 ticks, a note
  ~22 ticks, the duel's jump after the draw), not by the memorised ticks.

### Run 13: the ladder on the main levels' rules, its routes played in GD (2026-12-25, PC)

After PR 919 (some 40 GD rules from the main levels) the old community clears were replayed, mended, and for the first time played in
real GD. State and scripts on the PC: `local/demons/run13_state.md`, `run13_before/`, `run13_mend/`, `run13_gd/`.

- **Old clears on the new physics**: 149 replayed, 14 still counted, 130 died; `tools/routefix.js`-style mending brought 86 of the 130 back.
- **The 76 levels stopped by a "physics?" wall**: 6 new clears (HeLL / Demon #5 25706351, Cataclysm 3979721, Chaos #3, #4, #5, Doom #1). Big moves
  up: Happy Land 19.8 -> 63.6%, Lava #3 31.3 -> 75.6, Force #3 3.5 -> 46, Erebus 47.9 -> 89, Mystery #4 38.5 -> 72.1, Universe #3 1.6 -> 34.5,
  Fexty 28 -> 60.7, Spider #2 33.6 -> 59.3. One drop: Acid #5 45.7 -> 23.7. 50 still "physics?", 20 now "search?".
- **Totals at that point** (stricter than Run 11's: an old clear counts only when its route clears today): gauntlets 53 of 225, rated 10 of 57 (up to
  8 more have a clear on record but no saved route), demon ladder 7 of 16, top 1s 6 of 44.
- **A sim clear of a community level is not yet a GD clear.** Nine mended rated routes that clear in the sim: 1 cleared in GD (The Journey), 7
  died, 1 needs two attempts (Blissful Anguish's first spikes only go from attempt 2). So a new clear is worth one GD play before it is told.
- **Rules fixed from those plays** (PR 920, PHYSICS.md rule table): the ship's box turns slowly, a held wave passes orbs, area-moved blocks do
  not lift flyers, the spider's red orb is 1.34, a mini cube's slope jump gets the slope's share.
- **Recorded plays**: `knowledge/ladder/gdruns/` (path rows only, no level data), portal touches in `portals.json`.
- **Fixed after PR 920**: the 0.5x portal is 35 wide (Ice #3 now dies on GD's tick 1719); a toggle orb with another orb on it takes both, except
  on a fresh press in a level with kA40 off (Cosmic Harmony now matches GD to its death at 1426).
- **Tried and dropped: the wave at an unturned portal with the cube's box** (Fire #3 27732740, ticks 10080 and 10711 suggest it). Ten unturned wave
  crossings in the main levels' GD runs fit the wave's own small box (half 5, mini 3), and with the big box two cleared routes die (level 20 at
  tick 831, level 21 at 19093). Look there for a mode change or teleport just before.
- **Slopes, fixed from 52 more plays**: a ship carried up a slope keeps its own speed; the lone tip of a slope; upside-down cubes (full size and
  mini) at ceiling slopes; a ship over the dip between two ceiling slopes (PHYSICS.md rule table, `GDLM_SHIPRIDE`, `GDLM_TIP2`). Seven of our own
  older routes leaned on the old ship rule and were mended with `tools/routefix.js` (GDLM 44 long, 76, 78, 80 twice, 89, design themes).
- **More gaps, each with its tick**: a ball falling on a slope's tip with a level block behind it is held a tick and thrown at 2.222 as off a lone
  tip (Grave #1); a red orb press by a ship missed (Golden Haze 151575889, 5969); a moving block's height a tick off (Cosmic Harmony 2964, Fire #5
  27448202); a blue pad's throw (Nine Circles XII 13703326, 1194); a black orb and a toggle orb on one spot, kA40 off, GD takes the black one (Spooky
  #1 75191065, 8121); GD dies and the simulation lives (Cursed #5 8660411, 2003); a swinging cube made mini on a slope (Dash 5190).
- **A false clear found and closed**: Spectral Mansion 151331147 flew over the level because its static camera's target, moved by a trigger, was
  read where it was built (PHYSICS.md "A target that a trigger moves", `GDLM_STATICTGT`). A clear that passes a portal by is worth a look: of 24
  such clears, 5 pass one that is off the play and 19 skip one a player would meet.
- **52 more levels solved from nothing**: 16 clean clears, 24 pass a portal by, 12 not clear. Clean clears on the lists: rated 19 of 57, gauntlets 58
  of 225, demon ladder 7 of 16, top 1s 6 of 44.
- **25 of 151 community routes broke on the slope rules**: 15 mended, 10 not (Death #5, Golden Haze, Cougar Ambush, Deadly ClubStep, Cursed #3,
  Stereo Demoness, Doom #1, Cataclysm, Nine Circles, ICE Carbon). Nine of those ten solve again on the new rules; Spectral Mansion 151331147 stops at 56.6%.
- **The clean clears played in GD** (34 so far): **five clear in the real game: The Diablo 110679874, ALL THE MARBLES 152689181, 27483789, 25706351
  and 12194579** (19 community levels in all with the earlier ones); nearly every other death named a
  rule the simulation had wrong: area-moved blocks, a jump off a moving block, a ship thrown past its cap, a rolling ball at a turned portal, an
  upside-down cube on a climbing slope (`tests/area_lab.js`, `tests/gd_rules_ladder.js`), how fast a ship and a wave turn (PHYSICS.md table).
  On these rules six full routes now die where the game kills them (All the Marbles 8265, Celebration Station 705, Vibrant Level 2160, Astro III 751,
  Sidestep 6862, Magic #2 8614); eleven others still clear in the simulation only: WORLDWIDE 760 (an orb under area triggers), Vertical Collab 2 5435
  (a mini cube's launch off a slope), BIRTHDAY 1414, Mechanical Showdown 7128 (a spike 205), Half Past Twelve 8037, Sakupen Hell 2352, Impulse
  13306 (a hazard 135), 8660411 2003 (spiked slopes), 32614529 13009, EXECUTION 11, Submerged 5640. 150410719 (21) and EXECUTION (11) die at the
  very start on a spike the simulation takes as switched off. Replay a level with its WHOLE route for this: a GD log holds no press after the
  death, so a route from the log dies a little later in any simulation.
- **An orb takes a press one tick before the player's box reaches it**: 74 of 75 cases in the logs agree; WORLDWIDE 709 does not, and its orb stands
  under area triggers. Not a rule to change.
- **Gaps still open, with the tick that shows each**: a gravity-toggle portal 2926 a tick early for a UFO (Finestra 152765343, 816); a rolling
  ball at portals turned 45 degrees (Fire #1 27732941) has a rule now, to be replayed; robot jump
  off a rising slope 6.593 (Bonus #2 27929950, 6400); mini cube landing nudged 1 unit in x (Golden Haze 1600); solids on a moved group
  (BIRTHDAY 530, 1376); UFO leaving a 2:1 slope and a spider pad 2 ticks late (The Journey); a spider crossing in Crystal #3 (the simulation dies
  at 12824, GD lived to 18061); main level 20 runs 0.88 behind GD in x near tick 20476 (where that starts is not looked at).

**Where Run 13 stands (hand-off, 2026-12-25).** 100 community plays recorded in real GD and compared tick by tick (`node tools/gdruns.js --ladder`,
~1 min; runs and levels only in `local/`): the simulation ends the same way as the game, within 2 ticks, on **58 of 100**, and 34 never part at all.
**21 community levels clear in real GD**, among them The Diablo 110679874, ALL THE MARBLES 152689181, Submerged 152765343 and Finestra 57871639.
Some 41 rules came out of these plays, each with a switch and a test (`tests/gd_rules_ladder.js`, PHYSICS.md rule table). The list counts above
(rated 19 / 57, gauntlets 58 / 225, demon ladder 7 / 16, top 1s 6 / 44) are older than the last ~20 rules: replay them before quoting them.

First ticks where the rest still part (cube unless named; size in units):
- slopes: 39853981 t357, 152895958 t4506 (moving), 32614529 t2083 (2:1), 28794068 t1169; 57871639 t4184 upside-down ball on a moving 2:1 slope
- pads: 151331147 t2466 (6), 68048356 t3264 (blue, turned), 13703326 t1196 (blue)
- flying: 18025697 t6113 ufo 1.34 (gravity portal and pad order), 150599400 t3874 ufo, 3013070 t12189 wave 3.9, 113410989 t4433 ship 7.8, 75214901 t3 ship 1.2,
  152685340 t9153 swing .48
- 37187779 t8369 spider 62.8 (solids with key 61 = 4), 151071450 t4648 spider 10, 27929950 t6409 robot, 27732941 t6447 and 27786218 t5954 ball, 145352194 t710 ball 2.9
- 75191065 t1540 (7.6), 9229228 t595 (4.3), 143564993 t814, 144922805 t4802, 152554545 t530, 62995779 t4660, 152755949 t2964, 27483789 t2926, 25969464 t4051
- deaths only one side has: 27448202 t2940 (GD kills a ship on a hazard 919 lying on a rising block, the simulation lifts it on), 27786218 t7128, 29416734
  t8614, 19862531 (the simulation dies t4393). 150410719 and 151071450 start with groups as an earlier attempt left them: not comparable
- 152430888: its teleports at t8389 and t15037 make the next mode / speed portal wait a tick though the walk says at once (68048356, main level 20 and
  34194741 go at once); 25969464 t10294 a wave portal 3 ticks early; the flying band under a camera that slides to a static target (Spectral Mansion, ~t9914)

**Slopes and pads, 2026-12-25 evening.** 59 of the 100 plays compared again in the cloud (the ones that could be copied there): six more rules (the last six
rows of PHYSICS.md's table), same ending 36 -> 37, never parting 21 -> 23, nothing worse. While a slope is ridden GD logs vy 0 where the
simulation holds the slope's speed: x and y are what counts. Looked at and NOT coded, simulation against GD (each seen once, so no rule yet):
- portals one tick apart, both ways: 3013070 t12187 (upside-down wave, gravity portal turned 359, GD later), 7485599 t5687 (mini UFO, gravity portal turned
  12, GD earlier), 36301959 t6942 (cube portal, scale .82, GD later), 37187779 t6578 (1x portal turned 24, GD's speed earlier), 152765343 t3444 (GD later)
- 3325797 t11488: a rising wave that becomes a cube over a block is put on the block on the entry tick; the simulation falls and lands a tick later
- 27483789 t2925: upside-down mini cube off a ceiling slope: launched at -6.357 in GD, -8.921 here (GD's speed decays along the ride)
- 7485599 t14756: at the end of a dual GD goes on with the other player, 4 ticks earlier; 137706235 t5735: a mini ship goes 0.6 past the band's floor
- 113410989 t3230 held ship pulled one tick earlier; 62995779 t4659 a turning platform left 2 ticks earlier; 13081515 t873 an upside-down cube takes a teleport a tick earlier

Second round, the same evening: ten more rules (PHYSICS.md's table, `GDLM_GROWSTAND` to `GDLM_UDROBOT`, and `GDLM_UFOTOGGLE`). The same 59 plays:
same ending 37, never parting 23, both as before; the rules move the first parting later (28794068 from tick 4435 to 6494) but no whole play over
the line. Still open, first tick each, looked at and not coded:
- 28794068 t6493: an upside-down robot on a ceiling slope takes a normal gravity portal, GD's vy goes to -2.000 a tick later
- the end of a 22 degree floor slope: a cube follows its line on past the end (114044570 t8583, 39853981 t490); GD launches at 1.989 (25969464 t4050)
- 13703326 t1194: upside-down cube off a blue pad at -15.000; 25886024 t1990: cube 0.50 off for a while
- 152803582 t7750, t9498: the simulation falls off a lost strip one tick late (`near` looks with the x of before the move)
- not looked at: 152554545 t76, 151575889 t3021, 9229228 t968, 75191065 t3951, 113410989 t4433, 152343286 t8513
Our own levels: two older Hellgate routes (gdlm_44_hellgate_full, _lives) leaned on the ball sinking into a block under a falling ceiling slope (`GDLM_BALLDOWN=0` brings it back); both mended with tools/routefix.js, no other saved route changed its ending.

Next: the pads and the 2.2 slopes above (most levels each), then `difficulty_solve` on the levels whose route now dies where GD's does, then new levels.
On the PC: worktrees `gdlm-probeparts` and `gdlm-ladder13`, `local/mains_probe`, `local/xfer/run13` can go once nobody needs the raw logs.

**Third round, 2026-12-25 night (cloud): seven rated levels stuck on what the simulation had wrong, not on the search.** Clears in the
simulation only, none of these rules has been seen in GD yet; the first GD play of Mirage and Buzz Wave decides them.
- **Honeycrisp** (152275089, was 28.9%): the skip check wanted a portal that stands behind solid blocks on every side. A portal nobody can
  reach is no longer asked for (`GDLM_FENCED=0` = old).
- **Mirage** (151267978, was 67%), **Not water** (142831332): a spider orb (3004) teleports the way its arrow points, not always to the other
  side (`GDLM_SPIDERARROW=0` = old).
- **Nullspace** (146888885, was 43.8%): four objects the import had made killers are not: 1911 is a block, 1587 / 1589 / 1598 are the
  collectible heart, potion and skull (lib/objects.js). Other levels that use them and may go further now: 25969464, 28179535, 29094196,
  31912642, 36301959, 37187779, 39853981, 75191065.
- **Area triggers centred on an edge or corner of the screen** (key 538 at -4 to -11) measure from that point, not from its middle
  (`GDLM_AREAEDGE=0` = old; Buzz Wave 152894176 is built on it).
- a solid marked Passable (key 134) can be stood on from the side the player falls to (`GDLM_PASSLAND=0` = old): **Dreams** 141079854
  clears (was capped at 41.1%), so does **apokalipszis** 143490003 (was 65.3%), and **SAMMAN** 152688999 (was 17.9%).
- A platform a trigger raised keeps its rider when another trigger starts to scale it (`GDLM_SCALERIDE=0` = old; Leisure 149517742).
- A teleport's force goes the way its exit faces, the flip counted (`GDLM_TPEXIT=0` = old). Crystal drops 152750722's 4.8% was the ball thrown
  down into the spikes instead of up onto the platform. The other level with a 747 that has a force is CHAOTIC 151677971 (past its stop).
- Levels made with "dynamic level height" (kA37, most of the 2.2 ones) are cut into cells 100 high too (`GDLM_YSEC=0` = off), and a wave asks a
  turned portal with its plain box first (`GDLM_WAVEPBOX=0`). A spider teleports on the press's
  own tick in GD, one before the sim: replays of recordings now do too (`GDLM_SPIDERNOW`; 152430888 follows GD to its death at 17554).
- Three levels whose repaired route still died in GD on the same tick, each with its cause: **Fire #5** 27448202 (a ship was lifted onto a block that
  was sinking, `GDLM_RISEUP`), **Nine Circles XII** 13703326 (a fast block throws the player, `GDLM_BLOCKTHROW`), **Grave #1** 75214901 (a ball is thrown
  off a slope's top, `GDLM_BALLTIP`). The sim now dies there within a tick of GD; all three need a new route.
- **Leisure** 149517742: 71.5% (was 26.5), capped at 15 min at block 542. **Crystal drops** 152750722: 45.1% (was 4.8), block 402.9. Both "search?".
- To confirm on the PC (cloud has no main levels): `node tests/dash_teleport.js` (`GDLM_TPEXIT`) and Fingerdash tick 18160, `node tools/gdruns.js 21` (`GDLM_RISEUP`).
- A saved clear is replayed with the portals the search excused (`excused` in the result file). The replay used to be stricter than the search and
  threw away lost in a dream's own clear for a ship portal no route comes near.

The rated list the same day, 4 min cap, on main before this round: 19 of 57 clear in one pass (23 search?, 15 physics?): The Journey, 500 Cigarettes,
Blissful Anguish, ColorBlast, abyssal shrine, PASSING BY, The Other Side, Vibrant Level, Discolite, Cosmic Harmony, lost in a dream, Vertical Collab 2,
Golden Haze, Like That, Finestra, Pristine, Yellow Belly, EXECUTION, Monday October 26th. With this round's rules Honeycrisp, Mirage, Not water and
Nullspace, Dreams, apokalipszis and SAMMAN clear too: 26.
To play in GD next, in this order (they decide the new rules): Mirage 151267978, SAMMAN 152688999, Dreams 141079854, apokalipszis 143490003, Not water
142831332, Honeycrisp 152275089, Nullspace 146888885, lost in a dream 146197533.
Stops looked at and left open: LiniX Land 89.2% (was 77.5, dies on a block, search?); Leisure 26.5%: a
ball meets a wall of blocks (x 6045, y 300-330) in groups that area scale triggers (3008) move, no line gets through (physics?); Clubslide 45.7%: ends as a mini cube at x ~10170 after the spider part,
not looked into; Cougar Ambush 56.4%: 919 hazards moved by area triggers,
it cleared on 12-08; Rever Au Fond 7.7%.

### Run 14: every saved clear replayed, mended and played in GD (2026-12-25, PC)

Everything is streamed to `local/ladder/run14/` on the PC (local only). The way, each a tool:
1. `tools/ladderreplay.js` replays every saved clear on today's physics and counts per list (clean = it finishes and takes every portal);
   routes solved in the cloud travel in git as `knowledge/ladder/routes/c<id>.clear.json` (presses only); `c<id>.part.json` = how far an unsolved
   level gets (`ladderreplay.js --partial`, then `ladderplay.js` plays them, to see if the game really stops where the simulation does);
2. `tools/laddermend.js` mends the dead ones, 15 min a level; 3. `tools/ladderplay.js` plays each clean clear once in GD;
   (`tools/partinglook.js <id.route> --at <tick> [--p2]`: one parting, both sides and the objects round it as posed there.)
4. `tools/ladderbatch.sh` does solve, replay and GD play group by group for levels never solved; `tools/gdruns_cmp.js` compares two `gdruns.js --ladder`
outputs after a physics change.

- **Run 15 (2026-12-26)**: 16 of the 45 cloud clears no longer cleared on that day's rules (they had been solved on older ones). Five cleared again with
  `tools/beamroute.js --back 600`; ten stop where no press gets past (75214901 96.6 %, 143490003 82.9 %, 152343286 82.4 %, 152895958 72.6 %, 146197533
  49.5 %, 152430888 37.1 %, 151297066 27.2 %, 150410719 26.3 %, 13703326 25.0 %, 151575889 19.6 %): their `.part.json` are in the GD play list. So after
  every physics round replay the saved clears before quoting a count.
  **All saved clears replayed on the PC the same day**: of 184 levels 106 clear cleanly, 16 finish but skip a portal, 62 die. Clean: rated 25 of 57,
  gauntlets 46 of 225, demon ladder 4 of 16, top 1s 6 of 44, on no list 26. Cloud routes: 32 of 34 clean (145226559 misses its spider portal, 152275089
  its ball portal). Clear in real GD, any recorded play: 8, 32, 4, 5.
  **All 22 main levels clear in both**, but four part more often than before round 4 (`node tests/gdruns.js`): 19 and 20 = `GDLM_WAVELAND` (held a wave
  turned ship or UFO to the wave's small box), 21 = `GDLM_SPIDERDROP` (the uncapped tick with the button already up): both narrowed, to confirm on the
  PC; 22 = `GDLM_TURNTOUCH`, open: compare `GDLM_TURNTOUCH=flat` and `=skew` there.
  **38 clean clears played once each in real GD** (`run15`, table: knowledge/ladder/run15.md): 7 clear, 31 die (clear: Mirage, LiniX Land, Remember, Fire #5,
  Chaos #5, Crystal #3, Bonus #2), so 56 community levels clear in real GD, 36 of the 225 gauntlet levels. Nine more rules from the deaths (PHYSICS.md
  table: `GDLM_ORBSPIN` ... `GDLM_UFODEEP`, `GDLM_UFODROP`, `GDLM_FLIP_SOFT`): snow, Celebration Station, Demon #3, Demon #1 and Nullspace now die in the simulation within a tick of GD.
  Next partings, by play and tick: Golden Haze 3851 (spider, 1.7 low), snow 1930 (a ball takes a pad 3005 a tick early), Poison #2 15157 (a dash orb at
  -16 degrees taken by 1 unit), Lava #2 6707 (GD tilts a robot ~7 degrees after a slope, our upright box takes a turned 2x portal otherwise), Magic #2
  11789 (stair snap from a landing we did not remember), Time #2 12718 (the top of a 22 degree slope beside a thin line 468), Celebration Station 2136,
  Demon #1 6114 (ufo), SAMMAN 5713, Not water 3881 and WORLDWIDE 709 (which orb a held press goes to), Yellow Belly 9432 and Cosmic Harmony 5714 (spider),
  PASSING BY 13401, Vibrant Level 2892, Dreams 3057, Mirage 9152 (robot), LiniX 8183 (ball: the simulation dies at 11772, GD clears), Chaos #5 4488,
  Lava #4 8483, Spike #3 10624, Acid #3 2344. EXECUTION starts at random, so its one death says nothing.
  The last eight (31-38) died on the tick they died on in run 14; first partings: 75243812 t6590 (ship, 0.8 low), 214523 t10594 (UFO), 17250385 t7064
  (ship), 151475804 t4820 (cube 1.5 ahead), 57066554 t4370 (slow drift), 199761 t3048 (cube 0.6 behind), 72282 t3641; 149027 = `GDLM_FLIP_SOFT`.
  **Unfinished routes in real GD** (`part15`: 33 routes that stop part way; does the game stop there too?). First 11: none gets further than the
  simulation, so those walls are not our invention; The Other Side (82.4 %) matches to its last tick, ten die earlier. First partings:
  apokalipszis t1060 (a press by a spider orb on a floor beside a pink pad: GD teleports a tick earlier than ours), Clubslide t371 (yellow pad, y 0.33) and
  t2063 (an upside-down ball sliding a scaled 1339 ceiling slope goes through a normal gravity portal: GD glides on, ours lands on a thin 468), Grave #1
  t203 (a cube on a rising slope as the speed drops: GD stays on it, ours is thrown off), BIZARRO t7968 (a spider walking down a slope: GD lets go near
  its foot, ours rides on), Rever Au Fond t2233 (a ball through an upside-down portal: its first step after it is 1 longer in GD), Swaggy t1460 (cube x
  +1), Happy Land t1692 (spider pad onto a floor with the button held since a green orb: GD does not jump, ours does), Vertical Collab 2 t2109 (a spike
  met on the mini portal's own tick: GD tests it at full size), Project Muse t877 (spike 8 of groups 29 / 420 near x 105, moved onto the player), sky
  highway t1 (starts inside four gravity portals, two of each kind: GD stays upright).
  Plays 12-22: again none gets further. Three end on the simulation's tick (all night 53.8 %, Pristine 37.1, keep it moving 30.1), eight earlier: Astro
  t2097 (cube x +2.00), Monday October 26th t5532 (y +1.48), Crystal drops t4955 (y -30.6), Leisure t451 (y -4.68), oSiriS t986 (x +0.59), purple guy
  (no parting in the path; saw 1705 of group 47 is 71 units further right in GD), Spectral Mansion (no parting; its swing dies at y 1679, where we have
  no object), lost in a dream (dies on tick 1 at its start height, so the route is untested).
  The last eleven: none gets further again (TurnOmori 236 ticks later is the simulation's own error); Astro III, Cycles 2k26 and Imagine a place
  end where ours do. Table: knowledge/ladder/run15.md; what each play shows: knowledge/ladder/run15_notes.md.
  Three rules from Swaggy and Happy Land (`GDLM_HGROUND`, `GDLM_GROUNDSNAP`, `GDLM_SPPADHOLD`): both plays now match GD to its last tick, no other play
  of the ladder changed.
- **Run 16 (2026-12-26 evening)**: the 22 main levels were played against the rules of rounds 4-15 on the PC: 19 matched as before, 20, 21 and 22 parted more
  often. Causes, all narrowed: 21 = `GDLM_SPIDERDROP` (only a spider rising faster than 1.916 passes the cap, the button has nothing to do with it), 22 =
  `GDLM_TURNTOUCH` (a trigger's box was swapped twice in turned gameplay) and `GDLM_FLIPROBOT` (not on a teleport's own tick). Now all 22 pass (20: 33
  partings, was 39; 21: none; 22: 82; table: knowledge/ladder/run16_mains.md). Also new: `GDLM_TPROWS`, `GDLM_ORBFIRST` (PHYSICS.md table). Of the 69 plays in the cloud 41 end on
  GD's tick, as many never part.
  **Every recorded community play is in git now** (knowledge/ladder/gdruns/, positions only): copy them to `local/ladder/gdruns/`; the level files still
  come from the PC.
  **Gauntlet levels 31-40** (knowledge/ladder/run16.md): two clears in the simulation, Power #1 and Power #2, both die in GD, so still 36 of 225 clear in real GD. Look at
  Power #1 t5817 (it is a dual: the SECOND player parts there; GD dies at 7832), Power #2 t1695 (cube, 6.64 lower in ours), Acid #3 t2344.
  **Second round** (same evening): `GDLM_FORCEFLY`, `GDLM_SPIDERRISE`, `GDLM_SLOPERISE`, `GDLM_PADONSLOPE`, `GDLM_CUBEDOWN`, `GDLM_CARRYMAX`, `GDLM_PLANKSLACK`, spider pad 28.5 wide
  (PHYSICS.md table). 101 plays with a level file in the cloud: 65 end on GD's tick, 64 never part, none worse. Open, read but not solved:
  - 104679338.part15 t2063: an upside-down ball on a 2:1 ceiling slope meets a normal-gravity portal: GD keeps pushing it down the slope, ours puts it on a thin
    line behind the slope. 151677971.part15 t3219: a falling cube lands a tick later in ours
  - carried by moving things: 150410719.try2 t4000 (a ball under a sinking block), 152688999.run14 t5713 (a ball carried 4.8 a tick by a slope), 151247337.part15
    t1422, 152826956.run15 t7717, 114044570.mended t8583 (off a 22 degree slope GD goes on 0.25 down a tick at vy 0)
  - 152894176.part15 t436 (a yellow orb an area trigger moves is taken a tick later in GD), 152430888.mended2 t15329 (a ship portal turned 45 degrees, a tick sooner),
    139882519.part15 t2097 (a stair snap of -2 for a mini cube), 152895958.run14 t4505, 150404577.part15 t1 (starts between two gravity portals: normal in GD),
    151071450 before t7089 (a mini ship in GD, a mini UFO in ours)
  - from the PC: Power #1 (91791295) t5817: a mini wave that grows beside a turned slope is set 24.2 up; Power #2 (63521554) t1694: a red pad in a moved group acts a
    tick sooner in GD; Acid #3 (124602136) t2260: a moved 0.5x portal we take and GD does not
  **Third round** (same evening): `GDLM_SHRINKCUBE`, `GDLM_LIFTMIN`, `GDLM_SINKSNAP`, `GDLM_MODOBB`: 67 of the 101 end on GD's tick, 66 never part, none worse.
  `node tools/switchsweep.js <id.kind>` says which rule a play hangs on. A listed parting is a jump of the gap; the gap often starts earlier. Real starts found, open:
  152499624.run14 t4450 (a cube: speed 0.4 apart, off a slope), 152765343.c t3427 (a cube leaves a slope at 1.612, ours 2.015), 149517742.part15 t507 (stands two ticks on a
  slope's top, then 1.599; ours 3.832 at once), 151919974.part15 t847 (leaves a very flat slope sooner), 151267978.run15 t9182 (a robot falls past a block ours lands it on),
  151575889.part15 t1982 (a normal-gravity portal taken a tick later), 152755949.run14 t9052 (ours snaps x by 1.5 on a landing, GD does not), 151872047.run15 t8183 (a ball put
  10 up), 108855943.part15 t2234 (a ball and a portal turned 104 degrees), 152602754.part15 t8029 (a spider teleport with no ceiling goes 2987 up in GD)
  **Fourth round (night):** gauntlets 41-50 gave no clear; five of them were played in GD up to their stop, and every one parted from the simulation long
  before it. Eight partings traced from those and three older plays (seven rules, switches in PHYSICS.md's rule table; the eighth is our own random draw,
  `GDLM_RANDSURE`): free-mode duals, a static camera's start, pad or slope first, a UFO on a tip, the exponential easing's end, a mini cube at a slope's foot,
  a wave along a slope. 22 of 22 main levels and 161 of the PC's 278 plays agree to the end (157 before), none worse. On thin evidence: `GDLM_MINIFOOT` and
  `GDLM_UFOTIP` (one sample each). Open next: Power #1 7041 (its second
  player, a UFO sliding on a slope into a block's side; no second case found, so no rule yet).
  **Fifth round (late night):** five more rules (`GDLM_SLOPETURN`, `GDLM_PADRISE`, `GDLM_SLOPEOVER`, `GDLM_TOGGLEROBOT`, `GDLM_PORTALSLOPE`; the last rests on
  one play). Treasure #4, Power #5 and Power #2 now die in the simulation on GD's tick; 22 of 22 main levels, 200 of the PC's 278 plays end as in GD (194
  before), none worse. `GDLM_SLOPEOVER` also killed GDLM 80's saved route; played in GD, that route dies on the same tick (1568, every
  position within 0.0001), so the rule stands and both GDLM 80 routes were mended. Solved again: Treasure #3 5.6 -> 32.3 %, Treasure #2 23.1 -> 24.9 %. Gauntlets 51-60: six stopped at the 15 minute cap (Spider #5 14.4 %, Gem #1 40.7, Gem #2 13.2, Gem #3 37.5, Gem #5 71.9, Inferno #2
  21.7). `tools/demonladder.js` counted the wait for a solver slot in the cap: stops of Inferno #3, Power #4, Acid #3, Haunted #2 and Treasure #5 from that
  night were cut short and are run again.
  **Sixth round:** six stuck routes played once in GD (`stop16d`). GD and the simulation die on the same tick or one apart in Power #4 (7523), Power #2
  (13725), Treasure #4 (1992) and Treasure #2 (7152 / 7151); Power #5 died at 1695 (7.4 %) and Treasure #3 at 3734 (10.1 %), earlier than the simulation.
  Three rules from them: `GDLM_SPAWNDELAY`, `GDLM_PEAKTOP`, `GDLM_SPINPORTAL` (22 of 22 main levels, none of the 278 plays worse). A fourth, `GDLM_TIPNEAR`,
  is on by default since 2026-12-28 (22 main levels and 284 plays: nothing worse).
  FIXED 2026-12-28 (`GDLM_LOCKSTOP`): Treasure #3 tick 3595, a stop trigger ends the board's lock to the player in GD; the play agrees to GD's death at 3734.
  The PC was in use from about 22:05, so eight solves gave no result yet: Power #4, Acid #3,
  Haunted #2, Inferno #5, Inferno #3, Portal #4, Portal #5, Treasure #5. An empty id list ran `demonladder` on all levels and overwrote the PC's saved routes of
  24 gauntlets (23 still clear in the simulation, Lava #3 stops at 75.6 % as before): restore those GD had cleared from their GD recordings. Both scripts refuse an empty list now.
- **Evgeni's page "Hardest levels we solved"** (`link:hardest`, a Claude Doc, 2026-12-30): 12 hardest clears, where we are stuck, the strategy. Keep it short (he asked for no full list). When a number 1 demon clears
  or a level in its stuck table moves, change that row there (Claude Docs `update`): GD tries come from `local/ladder/plays.jsonl` on Home.
- **Where Run 17 stands: start here** (2026-12-28, home PC): `knowledge/ladder/run17.md`, line by line -- each stuck level's first parting from GD, the rule for it, then solved and played again. The rules marked unchecked in Run 16's
  notes were checked there (TOGGLEONCE, FORCEUFO, SOLOTURN have tests; TIPNEAR and LOCKSTOP are on by default). New rules: PHYSICS.md's table, last rows. Next: play each new route once, then the deaths with no parting, then gauntlets 61-128.
  - **Newest: knowledge/ladder/run17.md "Hand-off 2027-01-02"** (the end of the file: open levels in order, best routes and commands on the PC, open physics).
  - **The flood** (`tools/floodroute.js`, 2026-12-29): try it FIRST on a level the solver calls stuck. It keeps every way on alive at once instead of one best route: one step costs a clone and 4 sim ticks,
    so 1500 states run ~200 ticks a second. Sonic Wave: 56.5 -> 81.6 % in 35 s; the solver had thrown the GD-confirmed route away for a gravity portal it passes by. It allows portals passed by (named at the end),
    so its routes count only once GD has played them. Where a flood dies as well, everywhere, at one object with a fine grain, look at the physics there.
    "All dead" in a two-player part from before 2026-12-30 evening counts for nothing: the flood merged player 2's ways (`FLOOD_P2FINE`, run17.md). The same death counts with more states = ways are merged away, not too few states.
  - **A rhythm level with a button for each player** (`tools/rhythmroute.js c<id> --route <r> --from-tick N --out <r2>`, 2026-12-30): taps and holds of both players every 8 ticks, 60 states, most life (`--item`) first. Project Muse: 7400 ticks
    to the end in 10 min, where the flood stood still at a dual's 3460 steps a second. Test: `node tests/rhythmroute.js`.
  - Clear in real GD now: 204 different levels on the lists (gauntlets 101 of 225, Top 1s 43 of 47, rated 51 of 57, demon ladder 10 of 16; 238 in all; 2027-01-02; `node tools/laddertally.js` counts them).
    On none of the lists, cleared too: 213862, 341613, 75379535, 76000416, 72282, 214523, 17250385; every community level with a GD clear: 164.
    Some levels kill the first attempt on purpose (a compare on the attempt count): `tools/ladderplay.js --second` plays the route as attempt 2.
  - **Next, in order** (2027-01-01; % = the furthest real GD play, by x; details, route files and commands in that hand-off; `node tools/ladderopen.js` prints the list from the PC's logs):
    1. Levels stuck beside a small saw, searched again: `GDLM_SAWCORNER`, 2027-01-02 (a saw reaches less from the side). 2. (Digital Descent 37456092 is cleared, 2027-01-02. Tidal Wave 86407629, Firework 75206202, Water #3 81764520, Rever Au Fond 108855943, Haunted #2 110398067, Spider #3 133405788 and Society 127323087 are cleared, 2027-01-01.) 3. Astro 139882519 (70.7 %; every way dies in one room at 12168, the pink pad is not the way out, so the way in must differ before 11690).
    4. (World #1 83313115 is cleared, 2027-01-01.) Plasma Pulse Finale (14.4 %). 5. Spider #1 and the other free-mode duals. 6. The rest of `ladderopen.js`. 7. The longer flood over 159 levels (22 done), then gauntlets 61-128.
  - **Open physics questions**: which of two moved blocks GD meets first (Power #4 112995381, 10686: its route was made with that pair swapped by hand); a mini UFO off a ceiling slope is 13.42 lower in GD (Power #1 91791295, 7042);
    Cursed #3, 10926 (GD turns the ball on its landing tick, just grown by a portal; ours a tick later). Many rules rest on ONE play (PHYSICS.md's table says which); `GDLM_SWINGDOWN` first if a swing goes wrong. `GDLM_FOOTMID` and `GDLM_SWINGFREE` are off and open.
  - **How the work runs**: a Remote Control session on Home plays, writes rules and pushes to its thread's branch (`claude/project-thread-70miq0` on 2026-12-31), with the clears and the count above in its own commits (don't
    edit those lines on main too: it conflicts). The cloud thread merges that branch, reads the diff for level data, runs `node tests/saved_routes.js` beside main (13 of 114 fail on both; the PC session runs it before every push too) and
    the physics tests, then merges to main. One session plays GD at a time, video work goes first, and it stops when somebody uses the PC.
- **Where Run 16 stands** (hand-off, 2026-12-28 midday).
  - Clear in real GD then: 79 (gauntlets 40 of 225, Top 1s 24 of 44, rated 11 of 57, demon ladder 4 of 16). The Top 1 race to GRIEF with each level's stop and cause:
    `knowledge/ladder/top1.md`; every round's plays and open spots by tick: `knowledge/ladder/run16.md`, sections 12 to 18.
  - Main finding: play a half-way route once in GD before searching further. 14 of the 19 uncleared Top 1s played that way leave the simulation's path before the
    route ends, mostly long before it, so the search was following a way GD does not allow. Mend the first parting, solve again, play again.
  - Evgeni's go (2026-12-28): use the PC, keep solving, work out why a level is stuck instead of longer caps. Video work goes first, and stop when somebody uses the PC.
  - Merged after this hand-off, eight rules (`knowledge/ladder/run16.md` section 19): SHIPTOGGLE, TOGGLEONCE, ROLLSPEED, ROLLSIZE, FORCEUFO, ROBOTUD, SHRINKTIME, SOLOTURN. On the PC none of
    390 recorded plays got worse and all 44 plays of the main levels go as in GD; `node tests/saved_routes.js` lists the same levels as before them. Still without a small test then:
    TOGGLEONCE, FORCEUFO, SOLOTURN. Run 17's results: `knowledge/ladder/run17.md` (once it is there).
  - Next: the first partings in run16.md section 18, one by one (The Golden 3424 / 3904, Bloodlust 11383, Avernus again: these three reach the end in the simulation),
    then the others in that table; Acid #3 again (its cause is mended, HEADSTAND); Power #1 tick 7041; then points 3 to 6 of "Where Run 15 stands" below.
  - After a merge that changes physics: `node tests/saved_routes.js` against main; a level of ours that newly dies is mended with `tools/routefix.js`.
- **Where Run 15 stands** (hand-off, 2026-12-26 evening; everything merged, PR 946). In order:
  1. Done in Run 16 (all 22 main levels pass); after new rules again, on the PC: `node tests/gdruns.js`. A new rule that makes a main level part more often is wrong or too wide: narrow it.
  2. The partings listed above, read with `node tools/gdruns.js <id.kind> --at a-b`; best evidence for the work: the plays the simulation clears and GD does
     not. Still open besides those: 150599400 t6908 (a ship portal beside a yellow pad), 151575889.run15 t3851 (spider), 145352194 t709 (a held ball does
     not take a yellow orb), 152685340 t9154 (the edge of a swing portal), 152755949 t5714 (a spider teleport into a gravity portal), deaths with no
     parting: knowledge/ladder/run15_notes.md.
  3. `tools/gdruns.js` plays with `asGame: true`: on Pristine (152430888.part15) that makes a spider press come a tick early and the run dies at 10111
     where GD and the plain run die at 10479. Find out which presses it should hold for.
  4. Labs wanted in GD: mini spider on a yellow pad (12 units short), what touches a bumped block, collectables.
  5. New levels: 128 gauntlet levels, from number 51 (41-50: none clear, stops by tick in knowledge/ladder/run16.md; Power #4, Treasure #2, #3 and #4 are
     stopped by the physics, so GD plays up to those ticks come first; Power #5's "99.3 %" slides along the bottom floor from 10 to 90 %: play it in GD before believing it); Death #3 needs a new route. Play a new clear once in GD before counting it.
  6. EXECUTION, Blissful Anguish and lost in a dream are not tested in GD: `tools/ladderplay.js` plays the first attempt only, and at least Blissful
     Anguish's first spikes go away from attempt 2 on. It needs a first attempt with no presses, then the route (knowledge/ladder/run15_notes.md).
  7. One sighting each, paths matching up to the death: PASSING BY (a hazard turned by under a degree seems to use the player's upright box), Vertical
     Collab 2 (spikes checked before a mini portal shrinks the player?), The Hell World (an upside-down cube dies on the ground at low speed too).
     Real GD clears: gauntlets 36 of 225, rated 11 of 57 (Mirage, LiniX Land, Remember new), demon ladder 4 of 16, top 1s 5 of 44 = 56.
- **Replay, before main's ten rules of the same day**: 163 levels with a route; 59 died, 32 of them mended. Clean in the simulation then: gauntlets 58 of 225,
  rated 20 of 57, demon ladder 7 of 16, top 1s 7 of 44.
- **GD, 82 clears played once: 45 clear, 37 die.** Clear in GD altogether: gauntlets 31, rated 7, demon ladder 4, top 1s 3.
- **Three rules from those plays** (PHYSICS.md table: `GDLM_BALLKEEP`, `GDLM_ROBOTSLOPE`, `GDLM_GROWSHIP`), on 182 plays: same ending 104 -> 110, never
  parting 63 -> 68, none worse. Never parting still counts slow drifts: `gdruns.js` now says "drifts from tick T" for those.
- **Open, with the tick to look at** (game, not search; one or two sightings each, not coded):
  - turned portals (3013070, a wave, is solved by `GDLM_WAVEPBOX`): most were the player's own spin (fixed the same evening, `GDLM_SPINKEEP`, `GDLM_LEVEL0`: 182 plays, same ending 110 -> 112).
    Left: the UFO tilts up to ~9 degrees in GD and is upright in ours (57066554 t4361, 7485599 t5687; no formula found, the log has every tick), and a
    ball's spin off by a constant in 4259126 (t7627)
  - a blue pad's throw: 68048356 t3263 (13703326 t1194 was a block that throws, solved: `GDLM_BLOCKTHROW`)
  - a held jump right after a yellow pad: 72282 t3641 (we jump, GD does not)
  - (27448202 t2940, a ship lifted by a sinking block in ours, is solved: `GDLM_RISEUP`); a ship launched at 6.33, GD 5.467: 29416734 t8433
  - a landing on something ours misses: 93878047 t1711 (y 525), 214523 t10594 (UFO on 105); a ship stopped at y 75: 17250385 t7064
  - main's third round's six GD plays all died. Mirage (dual roof), Not water, SAMMAN (area moves), Nullspace (pad before landing: one sighting, `GDLM_PADFIRST`, on since 2026-12-26) and Dreams (robot
    to cube, held) are explained and in the table (`GDLM_DUAL270` ... `GDLM_ROBOTCUBE`): 182 plays, same ending 112 -> 116. Next in them: Dreams
    t5937 (a slope or moving floor going down: GD stays on it, we leave it), Not water t3881 (we take a pink orb with the ball, GD does not),
    SAMMAN t4023 (GD turned the cube's gravity at x 5746 a tick before our yellow pad), Nullspace t13019 (solved: `GDLM_MINIINNER`), apokalipszis t9769 (a force block's push on a ship is about half)
  - since then, 187 plays: same ending 120, never parting 74. Demon #3 27786218 (dual, both players) and Death #3 43537990 now end on GD's own tick
    (`GDLM_PADOG`, `GDLM_PADEDGE`, `GDLM_UDSTICK`, `GDLM_UDEXT`; a ball's dual band is 270 at the floor too)
  - first 20 of the gauntlet batch: 6 clear in the simulation, Forest #1 105693414 clears in GD (gauntlets 32 of 225); Lava #5 died at 11.6 %, Spike
    #3 at 64.3 %, Death #3 at 27 %. Open: Lava #5 28677296 t2055 (an upside-down cube lifted by a rising block, held: GD jumps the next tick at
    full speed, we do not; 75191065 t1540 looks the same and GD did NOT jump), Spike #3 34851342 t10624 (a cube on moving ground, 0.37 off)
  - Death #3 t553: GD is 1.0 further in x after a landing (jump snap)
  - looked at, one sighting each: 68048356 t3262 (blue pads turned 178 degrees, group 29: GD flips one tick later than ours); 23262780 t3252 (a blue pad
    just under a cube that took a mini portal the tick before: GD flips it at the BIG cube's 6.4, ours is already small and misses the pad); 145352194
    t709 (a ball held, a yellow orb it is just leaving: ours takes it, GD does not); 152895958 t4504 (a mini cube rising at 0.4 past a 45-degree slope's
    top corner: ours sits on it and jumps, GD flies on); 34851342 t10624 (a pink pad on moving ground: GD keeps the ground's whole step, 13 other
    pads on moving ground do not)
  - 143564993 t776 and t813: GD passes a tile (467 at 915, 315; group 12, an area move) as if it were not there; we are lifted onto it
  - a ship on the ground with the button held into a robot portal: main 19 t21706 jumps on the portal's own tick, we two later (one sighting)
  - player 2: a grounded cube at a dual portal starts a gravity tick ahead in 25969464 and 8660411, not in main 16; 28255647 t11476, 75243812 t6675
  - growing on a surface, ball and robot: GD lifts them the same tick in some plays and a tick later in others (28179535 t14163, 213862 t9997 late)
- **Fourth lot, evening** (`GDLM_SWINGORB`, `CTLBACK`, `ROBOTRISE`, `HOVERFLIP`, `CUBETIPFLAT`, the swing portal's width; PHYSICS.md table): 152685340 now
  goes with GD to its death without a parting; 25969464's first one moved from t4051 to t5709. Next to look at: 25969464 t5709 (cube, 0.57 off in x),
  113410989 t8087 (an upside-down UFO on a slope 1744 pair turned 90: GD holds it at y 600). (27483789 t2918, a cube sliding down the side of
  a slope turned 90, is solved: `GDLM_JUMPPIN`.)
- **Fifth lot, night** (`GDLM_JUMPPIN`, `SLOPEGROUND`, `UDSTICK`, `WAVELAND`, `HALFJUMP`, `TWOSLOPES`, `SNAPOFF`; PHYSICS.md table): 3325797's second route now clears
  in the simulation as it did in GD; 27483789 and 9229228 never part. Next to look at: 25886024's second route t13395 (an upside-down robot sliding off
  a ceiling slope is set by ours on a thin line block at the slope's end, GD rides the slope on), 3325797 t17247 (a cube turned ship on a slope, button
  down), 62995779 t4659, 28179535 t12292 and 27399722 t3806 (ball), 37187779 t8460 (spider), 75191065 t3951 (UFO), 28794068 t6494 (robot).
- **Discolite's second route followed to its last part** (`GDLM_ROBOTDOWN`, `SECAFTER`, `SLOPEHIDES`, and `BEHINDSLOPE` for the robot; PHYSICS.md table):
  152803582 matches GD but for 0.4 in one wave stretch (t9494) and four ticks at 12000; 25886024's second route never parts; 28794068 parts first at 6707
  (a speed portal turned -27, one tick later in GD).
- **Two more routes followed to the end** (`GDLM_LOWLAND`, `NAJEDGE`, `TURNTOUCH`, `SINKSLOPE`; PHYSICS.md table): 151575889's first route never parts and dies on
  GD's tick, 152803582's second never parts. 35 of the recorded plays kept in the cloud now have no parting at all.
- `GDLM_UFORIDE`: the UFO's speed on a floor slope is the ship's (75191065).
- `GDLM_HEADPUSH`: a ball flying up past a floor slope's foot is lifted out of it (28179535 now matches GD from start to end).
- **Open, read off 137706235 (ticks 5633-5757)**: GD's floor of a flying band is not there at once, it slides in. The floor starts about 22 under its
  place when the cube becomes a ship and eases in over 0.5 s (what is left goes as (1 - u)^2; the ship lies on it with its fall speed still
  growing); the start is about the bottom of the view then. So a flyer that reaches the band's floor or roof in the first half second is up to a
  block further out than in the sim. Needs GD's camera height at the portal; 0.6 units and no other death here, so not built.
- **Open, 62995779 tick 4659**: the cube comes off a turning platform (467, two of them) while 2.4 units of it are still over the block; the sim holds it
  2 ticks longer.
- `GDLM_UDSTEEP`: an upside-down cube sliding from one ceiling slope into a steeper one takes the lower of the two lines (PHYSICS.md table).
- `GDLM_SPAWNCARRY`, `GDLM_LIFTJUMP`: 152554545's looping platforms keep GD's time, and a cube they lift near the top of its jump can jump off them; the recorded play now runs like GD to its death on tick 1414 (was parted from 529).
- `GDLM_SKYGD`, `GDLM_SHIPFRESH`, `GDLM_SPIDERDROP`: how high a recorded play may go (Time #2 now dies within a tick of GD), a fresh ship's box at turned portals and a spider on a black orb (37187779's shorter play now dies on GD's tick; its longer one: `GDLM_CENTREONE` below). Seen, not in: a spider teleported onto a pad falls one tick before the pad throws it (8493, 0.254 lower in GD).
- `GDLM_FIRSTHOLD`: a cube held from the very first tick does not jump on it (75214901, tick 1). Next in that play, not built (one
  sample, no effect on the ending): a slope climbed into a slower speed portal (tick 204): the game lets go of the slope for one tick with
  0.4 of the launch, vy 2.962, and is back on it the next; the sim flies off it.
- `GDLM_CENTREONE`: turning about a parentless group of several objects has no centre (37187779's longer play now dies within 2 ticks of GD; 56 of the
  59 recorded plays do). Open: the viewer (lib/vfx.js `groupObj`) still turns such deco about the group's first object, parents left out. Our levels that do it:
  the towers (102, 105, 111, 89: pairs 10 units apart), Rainbow Road 113 (60 groups of 3, up to 415 apart), FamilyGuard 95 (8 groups), sunny streets 73 (one).
  If a lab in GD agrees, give those groups a parent (274) and the viewer the rule.
- `GDLM_UFOTOGGLE` for robots and `GDLM_SHIPKEEP`: a robot's press on a toggle orb also takes the orb on the same spot, and a ship held under a falling ceiling slope keeps its fall. With both, 75191065's second route dies on GD's tick (8399); 55 of the 59 plays in the cloud now end within 2 ticks of GD.
- **Open, 75191065's second route, ticks 3958 / 3995**: a UFO climbing a floor slope past a 0.85 sized ceiling slope (673 turned 180) inside the ramp is lifted
  onto that one's flat back the first tick it reaches it (3.0 and 3.3 units up), then thrown off as from the slope's top (vy 2.762 = 0.4 of the full launch,
  then 6.906 = full). At tick 3976 the same shape does not lift it (3.9 under the top; the next one stands in another 100-unit section than the slope ridden),
  and a cube (9229228, tick 480) is never lifted. Tried as a rule on 2026-12-25: the launches come out exact at 3958, but nothing measured says why 3976 is let through, so not built.
- **Rated levels in the cloud, late evening** (`GDLM_MULTIACT`, `STARTRAMP`, `WAVELIFT`, `TPBAND`, `CAMMODE`, `CTL2`; read off the levels' own design, none played in GD):
  19 levels again. Clear in the simulation: Not water, Honeycrisp, Mirage, Nullspace, Cougar Ambush, Remember, snow, SAMMAN and, new, Just Stuff
  Happening (20.1% before). Further than before: Rever Au Fond 7.7 -> 66.8% (a ball falling up into a moved saw, block 487), keep it moving 1.7 -> 21.7%
  (as before the cloud's later rules: its line there passes the gravity portal at x 7755 in the air; let run on with no press it lives to 66%). Stops: LiniX Land 89.2, Spectral Mansion 56.7, Crystal drops 45, Clubslide 43.7
  (upside-down mini cube against static 1220 blocks at 10623, 374), Buzz Wave 43.1, Imagine a place 28.5 (damage circle at 9238, 2106), oSiriS 27.1, CHAOTIC 13.2.
- **Which of those stops are the search's** (first look; the numbers and STUCK verdicts below are corrected in "night" further down) (`tools/beamroute.js c<id>`: the saved route carried on by a beam of routes, 45 s each): past the stop, so the
  way was there and the search lost it: LiniX Land 89.2 -> 91.4%, Clubslide 43.7 -> 63.0%, keep it moving 21.7 -> 30.1%, Crystal drops 45.0 -> 51.0% (player 2's
  button stayed off for good, `GDLM_CTL2`). STUCK, look at the physics there first: CHAOTIC 13.2 (cube on the floor at y 435, spike at block 184.4), Spectral
  Mansion 56.7 (ship, spike at block 721.1, y 1268), oSiriS 27.1 (spider falling after a black orb and a teleport, block 314), Rever Au Fond 66.6 (upside-down
  ball, block 487). Crystal drops at 51.0% (x 13380-13640): one of its two mini cubes has to ride the green dash orb at (13515, 585) and the other one live
  meanwhile; with a tap at tick 9010 player 2 takes the orb, but player 1 then runs into the block at x 13580.
  Four levels whose solves had hit their time limit, 45 s of beam each: Swaggy 51.0 -> 62.0%, sky highway 25.5 -> 31.7%, Astro 31.8 -> 33.7%, Happy Land's
  kept part 20.7 -> 50.4% (an older solve had 71.1%). So for a capped level try the beam before a longer cap.
- **The rated levels in the cloud, night** (`GDLM_TPEDGE`, `BUMPTOUCH`, `COLLECT`; none of it played in GD). `tools/beamroute.js` tried presses only in the last
  stretch before a death and threw away every run that later missed a portal, so its older STUCK verdicts said too much; it now looks back to the last hold
  and cuts a run at the missed portal instead. Use `--back 600` or more: 400 missed presses that 600 found. New clears in the simulation, checked from
  nothing with no portal skipped: Celebration Station (143564993), WORLDWIDE (145352194), LiniX Land (151872047), which makes 12 of the 19.
  Further: Project Muse 10 -> 63%, sky highway 74 -> 81, Swaggy 68 -> 75, Clubslide 68 -> 73, Leisure 62, Spectral Mansion 57 -> 59, all night 48 -> 55, CHAOTIC 13 -> 26.
  STUCK with this search, the place to look at: Happy Land 74.4 (151163186), Rever Au Fond 66.6 (ball rising into saw 1735, group 269, moved from x 13635), BIZARRO 63.6
  (152602754), Crystal drops 51 (player 2 can take the dash orb at 13515, 585, player 1 dies on a block at 13575, 708), Astro 38, keep it moving 30.1 (ball into a saw at
  10805, 1616), oSiriS 27.1 (spider falling into the block at 9465, 855), purple guy 26.5, Buzz Wave 22.1, Astro III 11.7, TurnOmori 10.1.
- **Seven more ids in the cloud, 12-26** (5 min cap, no portal skipped, today's rules, not played in GD on these routes): all clear. Pureland 34194741 (29 s, the
  first with collectables), Sanctuary of Light 37187779 (274 s), Crystal fusion 35280911 (437 s with 47k objects), Sidestep 18025697, dark drop 19862531,
  Mechanical Showdown 27786218, Submerged 57871639. The cloud's clearing routes (inputs only) are kept in the project files, `solves/community-routes/c<id>.json`:
  copy them to `local/difficulty/` on the PC before playing them with the probe mod. What is left unsolved in the cloud is the STUCK list above.
- **For a GD lab: a mini spider on a yellow pad.** Artificial (139168426, 21.7%) wants the pad at (4650, 122) to throw him to the small green dash orb at (4725, 210); the
  simulation's throw (7.68, 0.8 of the full size's) peaks about 12 units short.
- **GD clears since the first lot**: Like That (rated), FINAL DESTINATION and To the Grave (top 1). Clear in GD altogether: gauntlets 31, rated 8, demon ladder 4,
  top 1s 5 = 48. Six rated levels that cleared only in the simulation died there (the Dreams .. SAMMAN line above).
- **Re-solved after the day's rules, clear in the simulation, not yet played in GD**: Fire #5 (27448202), Grave #1 (75214901), Nine Circles XII
  (13703326), Magic #2 (Aquarius).
- **A portal stretched tall only works near its middle** (`GDLM_YSEC`): GDLM 113's old RainbowRoad build has a size portal 2.8 times as tall as normal
  (block 568.5), and its wave rolls along the floor two height cells under the portal's centre, so by GD's rule it stays small and dies at block 583. Of our
  108 levels only that one (and its bare twin) loses its route. Stack portals instead of stretching them. Not checked in GD on this level.

## Outside: NaN GD's precision number (nandl.pages.dev), 2026-12-09

Evgeni pointed to NaN GD's "CBF Window Counter" videos (e.g. GRIEF, youtu.be/ckMGJJhR3a8). The method (nandl.pages.dev):
each input's frame window w_i (1-10 frames at 240 Hz, clicks AND releases, measured with LeTim's / viwigd's frame counters
and DoggieDasher's click pattern tool); timing error ~ Normal(0, sigma); pass chance p_i = P(|X| <= w_i L / 2); a run clears
with prod p_i; expected time per attempt counts where you die (t_i r_i q_i), so late inputs cost more; precision L (sigma/s)
is solved so the expected time to clear is 24 h. Optional "nerve" inflation e^{-k t_i} (later inputs harder, calibrated so
Flamewall sits between Thinking Space II and Amethyst), fatigue and CPS terms marked WIP. GRIEF: 242.6 sigma/s (282.8 with
nerve).
Against ours: v2 is the same core (Gaussian per press, SIGMA 25 ms, log attempts = sum of -log p_i). What it has that v2
lacks: releases as their own windows, expected TIME (a death at 90% costs more than at 10%, so length and position count),
nerve, and solving for the player's skill instead of a fixed sigma. Candidate for the generator's per-tier target: "expected
time to clear for a player of the tier's skill".


Steering generation on v2 (2026-12-09): the click-by-click generator prices each click with v2 as it places it. The per-click floor (0.75 x WINDOW_MS) keeps cube / robot under v2's harder+ targets; see knowledge/section_types.md "Difficulty steered on v2's own price".

## Coins: hidden ways in, and coin routes may skip (2026-12-12)

Evgeni (2026-12-12): "sometimes coins are hidden, in stereo madness you have to fly in the last ship into the roof ... some coins
are really cheeky"; going back from a coin must not assume its mode; and "taking a coin often needs a skip or a secret way".

**Status on 1dc0bb0a physics** (`node tools/coins.js status`): 11 of 22 mains have a human coin route that clears with 3/3
(2, 3, 4, 5, 6, 7, 8, 13, 14, 17, 18); Stereo Madness 2/3; 9, 10, 11, 12, 15, 16, 19, 20, 21 broken by the physics changes since
11-26 (the same ones that broke their plain routes); Dash none.

**Stereo Madness's 3rd coin is a search miss, not physics.** gdsolver's real all-coins plan clears 3/3 in our sim
(`coins.js plans 1`). The way in: in the last ship, fly up to the band's roof at x ~24000 and touch a second ship portal hidden in
deco blocks (id 13 at x 24045, y 315, turned 90) -- it moves the band 0-300 -> 150-450 -- then fly the upper lane ~2,300 units to
the coin (26325, 375). The coin solve kills a state only past the coin (x > 26355), 8 s after the fork, so the states that went
up were merged away long before.

**Seeding at the coin** (`tools/coinseed.js <n | all> [--write]`): states seeded AT each coin for every mode the level has before
it (start mode + mode portals), each band such a portal sets, gravity both ways, a few vy, and five input policies; a seed lives
when it takes the coin and is alive 600 units past it. The living seeds name the coin's mode and band; when the normal route's
mode / band there matches none, the portal that sets a living band, nearest before the coin, is its WAY IN. Hints of a cheeky
coin: a portal drawn inside deco, deco blocks (id 5) laid like walls, passable / no-touch keys, alpha-0 groups.
-> knowledge/mains/coins.json (numbers only). Stereo Madness: coin 3 = ship band 150-450, way in = that hidden portal.

**Coin gates**: `difficulty_solve.js <n> --coins` reads coins.json and sets `w.coinGates` -- passing a coin's way-in portal in
another mode / band before taking the coin is a dead end AT THE PORTAL (lib/physics.js "missed coin gate"), so the search keeps
the states that go the coin's way. `GDLM_COINGATES=0` = off. Normal solves never see it.

**A coin route may skip.** With `--coins` the solver runs with `allowSkips` and none of the no-skip refusals apply. The rules a
normal route has and a coin route now does not:
1. the sweep's strict no-skip pruning (lib/physics.js `strict`: a state that passes a portal untaken is dropped) and its trap
   rounds (solveSweep re-runs with skips allowed to find decoy portals);
2. difficulty_solve resume: "a finishing old route that skips is redone from before the skip";
3. difficulty_solve resume: "the kept prefix skips a portal: solve from the start";
4. the viewer route: "a natural / humanize plan that skips a portal the raw route takes is refused";
5. `--replan`: "the saved run skips a portal: a secret way".
Kept for coin routes too: the sky limit (300 above the highest object -- a real GD death), the merge keys (they already split
states by coins under needCoins), the natural planner itself (it only re-times presses). Not in the solver at all (judges, not
pruning): outside.js / slides.js / skippress.js / holds.js -- they flag a coin route's skips; read them as expected there.
A coin route is judged by: every coin taken + it clears.
