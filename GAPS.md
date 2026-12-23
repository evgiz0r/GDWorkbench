# Where we are weak, and the loop that closes it

Evgeni, 2026-12-23: "close the loop of all the making a level, fixing a level much quicker, identifying where we're weak, in the deco, in the
gameplay, in understanding how to do stuff, and then iterate in a way also to close those gaps." And: "think about the methods that also will
catch those weird gameplay moments."

One table, made by the computer. Every row is something he said more than once, with a number we can measure on any level. Do not edit the
table by hand: `node tools/gaps.js` writes it from `knowledge/gaps/gaps.json` (the gaps) and `knowledge/gaps/rounds.jsonl` (the measurements).

<!-- ranked -->
Last round: gdlm_121_hellgate_full, 2026-12-23 11:16 UTC (8 acts, before the rebuild). 2 of 31 closed.

| # | area | where we are weak | now | round before | goal | state | what is being done |
|---|---|---|---|---|---|---|---|
| 1 | gameplay | single clicks that change nothing | 2.3 a minute |  | under 0.20 a minute | open | spots sent to the Hellgate rebuild |
| 2 | structures | lone blocks, notches and teeth | 9.8 a minute |  | under 1.0 a minute | open | nobody on it |
| 3 | gameplay | clicks far tighter than the ones around them | 3.4 a minute |  | under 1.0 a minute | open | nobody on it |
| 4 | gameplay | play that does not change: pacing, sweeps, no calm and busy parts | 6.5 a minute |  | under 2.0 a minute | open | rules from newer levels, in the generators |
| 5 | gameplay | gameplay the player can ignore (hold, let go or tap through it) | 2.1 a minute |  | under 0.50 a minute | open | spots sent to the Hellgate rebuild |
| 6 | structures | holes and cut-off structures at joins and the end | 1.8 a minute |  | under 0.00 a minute | open | sent to the Hellgate rebuild |
| 7 | gameplay | dash orbs with little room | 2.3 a minute |  | under 0.00 a minute | open | easier dashes in the generators |
| 8 | gameplay | spikes and saws in the air that no mistake reaches | 3.6 a minute |  | under 0.50 a minute | open | nobody on it |
| 9 | deco | half empty screen | 8.0 a minute |  | under 0.20 a minute | open | nobody on it |
| 10 | speed | minutes to build a level, per minute of play | 50.2 min |  | under 10 min | open | the solver thread |
| 11 | gameplay | wave sliding along a wall with nothing tight around it | 1.6 a minute |  | under 0.20 a minute | open | the wave thread |
| 12 | gameplay | mode changes and big hits off the music | 1.6 a minute |  | under 0.30 a minute | open | nobody on it |
| 13 | know-how | our checks do not see what he sees | 47% |  | over 80% | open | older complaints as test cases (node tools/gaps.js cases) |
| 14 | speed | minutes to fix one section of a built level | 7.7 min |  | under 3 min | open | the solver thread |
| 15 | deco | sections and joins that do not look like one level | not measured |  |  | **no measure yet** | nobody on it |
| 16 | deco | structures where nothing moves | 34% |  | under 20% | open | new structure looks in the deco threads |
| 17 | gameplay | long stretches with nothing to press | 1.0 a minute |  | under 0.30 a minute | open | nobody on it |
| 18 | deco | structures with nothing drawn inside | 8% |  | under 2% | open | new structure looks in the deco threads |
| 19 | gameplay | two clicks almost at once | 1.0 a minute |  | under 0.20 a minute | open | nobody on it |
| 20 | gameplay | the next landing or dash target is off the screen | 1.0 a minute |  | under 0.20 a minute | open | zooming out a bit in the rebuild |
| 21 | gameplay | spike, gap, raised block: an early jump lands short and dies | 0.78 a minute |  | under 0.00 a minute | open | to be blocked in the generators |
| 22 | gameplay | two mode or size portals back to back | 0.78 a minute |  | under 0.00 a minute | open | sent to the Hellgate rebuild |
| 23 | deco | light drawn over the play | 19% |  | under 5% | open | nobody on it |
| 24 | deco | one look for too long | 42% |  | under 35% | open | 25 background places, 8 acts |
| 25 | gameplay | portals that turn a ball, spider or swing for the player | 1.6 a minute |  | under 1.0 a minute | open | nobody on it |
| 26 | gameplay | waves of short even legs, no holds | 0.26 a minute |  | under 0.00 a minute | open | the wave thread |
| 27 | deco | the same set piece again and again | 1.0 a minute |  | under 0.50 a minute | open | nobody on it |
| 28 | gameplay | ship and swing with nothing around the player | 0.52 a minute |  | under 0.00 a minute | open | the ship, wave and swing thread |
| 29 | deco | trail and light behind the player in the real game | not measured |  |  | **no measure yet** | the effects thread |
|  | gameplay | a hole or dip before a portal | 0.00 a minute |  | under 0.00 a minute | closed | nobody on it |
|  | gameplay | a portal that changes nothing | 0.00 a minute |  | under 0.00 a minute | closed | nobody on it |
<!-- /ranked -->

## The loop, every build

1. **Measure**: `node tools/gaps.js round levels/<level>.gdlvl --note "what changed"` (one to two minutes, every measure at once).
2. **Take the top rows** and list their spots: `node tools/gaps.js spots <level> --only ignore,trap`.
3. **Look** at those moments in the viewer's own frames (`node tools/wbshots.js <level> --at t1,t2`), and throw out what is fine.
4. **Fix where it comes from**: the generator or the deco pass, so the next level is right too. By hand only for the level at hand.
5. **Measure again.** A row is closed when its number is under its goal, and the table shows if it got better or worse since the round before.
6. **When he says something new**, first ask why no measure saw it: add it to `knowledge/gaps/cases.json` (level version, second, his words)
   and run `node tools/gaps.js cases`. A missed case means a better measure, not a rule for that one spot.

## How the ranking works

Rank = square root of how often he said it, times how far the number is over its goal (at most 3 times). A gap with no measure counts as 2 times
over: not being able to see it is a weakness too. Spots are counted per minute of play so levels of any length compare.
The goals are first guesses of ours, not his numbers: move one when a level he likes sits over it.

## Playing badly on purpose (tools/awkward.js)

The solver only shows that a level CAN be beaten. This plays it like people do, from the saved route: late, early, one click left out, a held
button, wild taps. What happens then names the moment: he lives and nothing was missed (`ignore`, `useless`), he clears the spike and dies on
the block behind it (`trap`), one click has a tenth of the room of its neighbours (`spike`), the landing was off screen (`unseen`).

## Looking for dull structures (tools/dull.js)

`structmotion.js` and `blockpattern.js` both said "fine" about the full Hellgate he called almost empty and still. They ask whether a trigger or a
piece of deco exists; `dull.js` compares the drawn frames: how much line is in each block, and how much of it moves half a second later.
**A check that says fine where he complains is a gap of its own** (the `recall` row).
