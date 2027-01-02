# Where we are weak, and the loop that closes it

Evgeni, 2026-12-23: "close the loop of all the making a level, fixing a level much quicker, identifying where we're weak, in the deco, in the
gameplay, in understanding how to do stuff, and then iterate in a way also to close those gaps." And: "think about the methods that also will
catch those weird gameplay moments."

One table, made by the computer. Every row is something he said more than once, with a number we can measure on any level. Do not edit the
table by hand: `node tools/gaps.js` writes it from `knowledge/gaps/gaps.json` (the gaps) and `knowledge/gaps/rounds.jsonl` (the measurements).

<!-- ranked -->
Last round: gdlm_140_claude_slop, 2027-01-02 08:54 UTC. 20 of 41 closed.

| # | area | where we are weak | now | round before | goal | state | what is being done |
|---|---|---|---|---|---|---|---|
| 1 | gameplay | a change of mode the player waits through | 1.7 a minute | 2.5 a minute | under 0.30 a minute | open, better | nobody on it |
| 2 | gameplay | gameplay the player can ignore (hold, let go or tap through it) | 4.4 a minute | 3.8 a minute | under 0.50 a minute | open, WORSE | spots sent to the Hellgate rebuild |
| 3 | gameplay | play that does not change: pacing, sweeps, no calm and busy parts | 4.8 a minute | 6.3 a minute | under 2.0 a minute | open, better | rules from newer levels, in the generators |
| 4 | gameplay | long stretches with nothing to press | 7.5 a minute | 6.3 a minute | under 0.30 a minute | open, WORSE | nobody on it |
| 5 | gameplay | stretches of clicks with no timing in them | 1.7 a minute | 2.1 a minute | under 0.50 a minute | open, better | nobody on it |
| 6 | deco | half empty screen | 6.5 a minute | 9.2 a minute | under 0.20 a minute | open, better | nobody on it |
| 7 | deco | the same set piece again and again | 2.7 a minute | 2.9 a minute | under 0.50 a minute | open, better | nobody on it |
| 8 | speed | minutes to build a level, per minute of play | 40.8 min | 8.2 min | under 10 min | open, WORSE | the solver thread |
| 9 | gameplay | a long part with no turn of gravity | 2.4 a minute | 2.9 a minute | under 0.30 a minute | open, better | nobody on it |
| 10 | gameplay | wave sliding along a wall with nothing tight around it | 1.4 a minute | 1.7 a minute | under 0.20 a minute | open, better | the wave thread |
| 11 | know-how | our checks do not see what he sees | 49% | 49% | over 80% | open, no change | older complaints as test cases (node tools/gaps.js cases) |
| 12 | speed | minutes to fix one section of a built level | 7.4 min | 5.1 min | under 3 min | open, WORSE | the solver thread |
| 13 | deco | sections and joins that do not look like one level | not measured |  |  | **no measure yet** | nobody on it |
| 14 | structures | holes and cut-off structures at joins and the end | 0.68 a minute | 0.84 a minute | under 0.00 a minute | open, better | sent to the Hellgate rebuild |
| 15 | gameplay | ship and swing with nothing around the player | 0.68 a minute | 0.84 a minute | under 0.00 a minute | open, better | the ship, wave and swing thread |
| 16 | gameplay | waves of short even legs, no holds | 0.34 a minute | 0.84 a minute | under 0.00 a minute | open, better | the wave thread |
| 17 | deco | structures with nothing drawn inside | 3% | 5% | under 2% | open, better | new structure looks in the deco threads |
| 18 | gameplay | the next landing or dash target is off the screen | 0.68 a minute | 0.42 a minute | under 0.20 a minute | open, WORSE | zooming out a bit in the rebuild |
| 19 | deco | trail and light behind the player in the real game | not measured |  |  | **no measure yet** | the effects thread |
| 20 | gameplay | a hole or dip before a portal | 0.34 a minute | 0.42 a minute | under 0.00 a minute | open, better | nobody on it |
| 21 | gameplay | a part over before it begins | 0.34 a minute | 0.42 a minute | under 0.00 a minute | open, better | nobody on it |
|  | gameplay | single clicks that change nothing | 0.00 a minute | 0.00 a minute | under 0.20 a minute | closed | spots sent to the Hellgate rebuild |
|  | structures | lone blocks, notches and teeth | 0.34 a minute | 0.42 a minute | under 1.0 a minute | closed | nobody on it |
|  | deco | structures where nothing moves | 2% | 8% | under 20% | closed | new structure looks in the deco threads |
|  | gameplay | a part that flies or plays at one height, the same shape over and over | 0.00 a minute | 0.42 a minute | under 0.20 a minute | closed | nobody on it |
|  | gameplay | rolling or flying on a ground or roof where no block is drawn | 0.00 a minute | 0.00 a minute | under 0.00 a minute | closed | nobody on it |
|  | gameplay | clicks far tighter than the ones around them | 0.34 a minute | 0.00 a minute | under 1.0 a minute | closed | nobody on it |
|  | gameplay | mode changes and big hits off the music | 0.00 a minute | 0.00 a minute | under 0.30 a minute | closed | nobody on it |
|  | deco | one look for too long | 9% | 6% | under 35% | closed | 25 background places, 8 acts |
|  | gameplay | a hazard right after a slope ends | 0.00 a minute | 0.00 a minute | under 0.00 a minute | closed | nobody on it |
|  | gameplay | something moves or turns and nobody can see in time where play goes on | 0.00 a minute | 0.00 a minute | under 0.00 a minute | closed | spots sent to both tower threads |
|  | gameplay | spike, gap, raised block: an early jump lands short and dies | 0.00 a minute | 0.00 a minute | under 0.00 a minute | closed | to be blocked in the generators |
|  | gameplay | two mode or size portals back to back | 0.00 a minute | 0.00 a minute | under 0.00 a minute | closed | sent to the Hellgate rebuild |
|  | gameplay | two clicks almost at once | 0.00 a minute | 0.00 a minute | under 0.20 a minute | closed | nobody on it |
|  | gameplay | dash orbs with little room | 0.00 a minute | 0.00 a minute | under 0.00 a minute | closed | easier dashes in the generators |
|  | gameplay | spikes and saws in the air that no mistake reaches | 0.00 a minute | 0.00 a minute | under 0.50 a minute | closed | nobody on it |
|  | gameplay | portals that turn a ball, spider or swing for the player | 0.00 a minute | 0.00 a minute | under 1.0 a minute | closed | nobody on it |
|  | deco | light drawn over the play | 0% | 0% | under 5% | closed | nobody on it |
|  | structures | a flown part whose floor or roof goes away for a moment | 0.00 a minute | 0.00 a minute | under 0.00 a minute | closed | spots sent to the Hellgate rebuild |
|  | gameplay | a portal that changes nothing | 0.00 a minute | 0.00 a minute | under 0.00 a minute | closed | nobody on it |
|  | gameplay | a careless player gets out under or over the whole picture | 0.00 a minute | 0.00 a minute | under 0.00 a minute | closed | nobody on it |
<!-- /ranked -->

## The loop, every build

1. **Measure**: `node tools/gaps.js round levels/<level>.gdlvl --note "what changed"` (~20 s for a one-minute level, ~1.5 min for a four-minute one; every measure at once).
2. **Fix the worst moments first**: a round ends with the ten worst (`node tools/gaps.js spots <level>` alone gives them; `--only ignore,trap --all` lists
   every spot of a row). A moment is worse the further its spot is over its line and the more kinds of check agree on it.
3. **Look** at those moments in the viewer's own frames (`node tools/wbshots.js <level> --at t1,t2`), and throw out what is fine.
4. **Fix where it comes from**: the generator or the deco pass, so the next level is right too. By hand only for the level at hand.
5. **Measure again.** A row is closed when its number is under its goal, and the table shows if it got better or worse since the round before.
6. **When he says something new**, first ask why no measure saw it: add it to `knowledge/gaps/cases.json` (level version, second, his words)
   and run `node tools/gaps.js cases`. A missed case means a better measure, not a rule for that one spot.
   Mark about half of the new ones `"aside": true` by a coin toss BEFORE measuring, or keep a whole level aside.

## The honest score (kept-aside complaints)

Half of `cases.json` is marked `"aside": true`. `cases` prints only their total, never which ones were found: no check may be written or tuned
for them, so their share says how well we see complaints we have not studied. The share found by luck (how much of the level such spots cover)
stands beside it: a check that flags everything raises both. Never look at a kept-aside spot to fix a miss; when one must be studied, take its
mark off and set another aside.

| when | kept aside, found | by luck | worked on, found |
|---|---|---|---|
| 2026-12-23, first checks | 17 of 50 (34%) | 20% | 32 of 48 (67%) |
| 2026-12-23, eight more kinds (free, same, noflip, short, wait, drop, rush, bare) | 27 of 50 (54%) | 34% | 43 of 48 (90%) |
| 2026-12-23, fewer false spots (a lone hazard or one loose click no longer counts) | 27 of 50 (54%) | 34% | 43 of 48 (90%) |
| 2026-12-23, `free` in flown parts asks for timing too; `pit` and `out` new | 27 of 50 (54%) | 32% | 41 of 48 (85%) |

So the new kinds help on complaints they never saw, but a good part of the rise is that more of a level is flagged. The gap between the last
column and the first is what we only know because we looked.

**Is a worst moment what he complains about?** Hardly better than luck yet (`cases --moments`, one moment per 10 s of level, within 2 s): kept aside
19 of 50 against 16.7 by luck, worked on 25 of 48 against 17.8. So read the list as "several checks agree here, look at it", not as his order.
Weighting the kinds by how often they were right, or not weighting them at all, did no better (each level scored with weights from the others:
24 to 27 of 48), so there is no point in tuning the numbers in `BAD` (tools/awkward.js) on so few cases: more of his marks, or a measure that
sees something new, will move this; other weights will not. Marks cluster on versions with other faults too: a moment he did not name may still be bad.
The gap `idle` was wrongly named on 10 cases ("too long without clicks" is `wait` and `long-join`); taken off all of them, kept aside ones too, by the
words alone.

## Fresh eyes: a reviewer that did not build the level (tried 2026-12-23, not a gate)

`node tools/fresheyes.js strips <level>` draws the whole level as the player meets it (every column as it is when the player is there, the route,
the clicks, the seconds) with a brief that asks for the worst moments in a player's words, worst first; a helper that knows nothing about the
level reads the sheets; `put` keeps its answer. The trial: ten reviewers, two on each of five older levels (48 of the 50 kept-aside complaints), scored
as the number checks are (one moment per 10 s of level, within 2 s). The brief was written once, before any answer, and not changed after.

| who names the moments | kept aside, found | by luck | worked on, found | by luck |
|---|---|---|---|---|
| reviewer 1 of each level | 27 of 48 | 18.8 | 6 of 18 | 6.7 |
| reviewer 2 of each level | 21 of 48 | 18.4 | 5 of 18 | 6.7 |
| the number checks, same levels | 19 of 48 | 15.9 | 6 of 18 | 6.6 |

So: maybe a little better than the number checks, **not clearly**, and on the other 18 no better than luck. It is not the last gate before he sees a
level. The two reviewers of a level named the same moments 52 times out of 60, so they are steady: they see the same things as each other, just not
the things he picked. What they are good for is saying WHY in plain words, and pictures no number has ("a black box and cut-off spikes under the platform",
"the ball rolls on thin air"): a second opinion when a round is unclear, about half a minute and 270k-300k tokens a reviewer.
Neither way of asking "which moments are worst" matches him yet, and two methods missing alike says the complaints are few and come from versions with many
faults at once. Before a third method: more of his marks on ONE version, with "this part is fine" marks too, or no order can be scored fairly.
A rerun on the same kept-aside ones after changing the brief would be tuning on them: use new marks for that. Answers: `knowledge/fresheyes/trial_20261223/`
(`node tools/fresheyes.js score <dir>` prints totals only).

## How the ranking works

Rank = square root of how often he said it, times how far the number is over its goal (at most 3 times). A gap with no measure counts as 2 times
over: not being able to see it is a weakness too. Spots are counted per minute of play so levels of any length compare.
The goals are first guesses of ours, not his numbers: move one when a level he likes sits over it.

## Playing badly on purpose (tools/awkward.js)

The solver only shows that a level CAN be beaten. This plays it like people do, from the saved route: late, early, one click left out, a held
button, wild taps. What happens then names the moment: he lives and nothing was missed (`ignore`, `useless`), he clears the spike and dies on
the block behind it (`trap`), one click has a tenth of the room of its neighbours (`spike`), the landing was off screen (`unseen`).

It also names moments with no bad play in them, from his older notes: clicks with 300 ms and more to press in (`free`), the same two heights over and
over (`same`), 7 s of a cube / ship / wave with no turn of gravity (`noflip`), a part over in under 4 s and 3 clicks (`short`), a change of mode the
player waits through (`wait`), a leap far down on to the first blocks of the next place (`drop`), a hazard right after a slope (`rush`), and
rolling where no block is drawn (`bare`).

Three more from building Canvas Run (GDLM 122), 2026-12-23: a flown part is `free` only when a rough hand lives there AND every input 100 ms late, or early,
lives too (walls that can be touched keep any steering hand alive, so the hand alone flagged 7-row corridors with 100 ms presses: 5 spots before, 1
after, and the part built too open is still named); `pit` = the floor or roof of a flown part goes away for a moment (a 24-row hole dug for half a second of grace;
9 on the full Hellgate, at its joins, 0 on the random tower, the RGB level and the prison); `out` = holding, letting go or tapping gets a player over or
under the whole picture, where nothing holds them (tried every quarter second; first real ones: 4 on the full Hellgate of 14:22, where holding
through a gap in the roof of a ball or spider part rides on top for up to 6 s, past 10 clicks).
`lost` (2026-12-23, his note on the tower floors, the dream levels and "all of whatever we have"): something moves, turns or teleports and nobody can see in time where
play goes on. At every landing: how long the solid under the feet and what is drawn there have stood still and been visible (at least 0.5 s, and longer than the jump
over, up to 0.8 s). After a run turned back, a mirror portal or a teleport: a needed click within 0.7 s. A turn in the air with nothing drawn ahead to turn at. A hidden player
landing on floors that are not drawn there (a copy is on screen). First run: all 15 floor changes of the doll house tower (floor in place 0.10-0.20 s before the
landing), 2 in the turning tower, the old RGB dream from start to end (85 landings), 2 in the desktop level, the new RGB dream clean; of 144 levels with a route
only those built on moves and turns are named. A quarter turn along a ring is not asked, nor is the background sliding by.
A dressed level has its thick walls hollowed (tools/thin.js), so any check that reads blocks as cells asks `holes.js insides()` first: without it the
full Hellgate had 33 "lone blocks" (none was one) and 123 "holes" (41 left).

## Looking for dull structures (tools/dull.js)

`structmotion.js` and `blockpattern.js` both said "fine" about the full Hellgate he called almost empty and still. They ask whether a trigger or a
piece of deco exists; `dull.js` compares the drawn frames: how much line is in each block, and how much of it moves half a second later.
**A check that says fine where he complains is a gap of its own** (the `recall` row).
