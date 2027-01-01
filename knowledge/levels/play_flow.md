# How newer levels play: changes, movement, pacing

Made 2026-12-23 after Evgeni's notes on the full Hellgate (GDLM 121): spider and ball cross the whole screen almost all the time,
waves slide, dashes are too hard, slow and dynamic sections are out of balance, the end has no play. His ask: "features or
concepts that you can generalize from levels", mainly new ones. His limit the same day: the showcases may be too hard, so take
their **variety and speed of changes, not their difficulty**. These numbers are a guide to general feel, not a pattern to copy.

- Measure: `node tools/playflow.js [level | c<id> | --new | --mains | --dir D --src NAME]` -> numbers in `play_flow.json`.
- Check a level of ours: `node tools/flowcheck.js <level>`; also the row "play flow" in `tools/rules.js`. Warnings, not gates.
- Compared: 59 newer rated levels, 7 later main levels, 105 popular ones (Mythic / Legendary / Epic and the levels of 15 recent
  showcases). The levels stay out of git; only numbers are here.

## His verdict wins (2026-12-23, after the Hellgate built on these numbers)

"The switch up between speeds and mini games and stuff like that is too short ... mini game sections with like one click ... we don't have to
make every gameplay like 2 clicks and then switch. We can have a bit longer sections ... robot and cube ... those joins just look like cost
a lot of clicks." "Moving back and forth, gravity portals are just really annoying." So the counts below are a **ceiling, not a target**:

- A change inside a section is a stretch that is PLAYED: 4 s and about 5 clicks, or it is left out. One per section, not three per 10 s.
- It may run on into the next section when that one has the same speed (the portal at the join then changes the mode alone).
- Gravity turned by a portal stays turned for 4+ clicks, one there-and-back per section.
- Sections 6.5 to 16 s; a short bridge keeps the mode of the part before it.
- What comes back is the play, not the portals: a bar of the song that returns brings its clicks (tools/songrepeat.js).
- Check: `flowcheck.js` SHORT and BACK. SAME now asks for a change every 7 s (median), not every 4.

## What holds, with our number beside it

| | newer rated | main levels | popular / showcases | full Hellgate (12-23) |
|---|---|---|---|---|
| gravity + speed + size changes per 10 s **inside** sections | 3.0 (p10 0.8) | 1.4 | 2.9 (p10 0.7) | **0.04** |
| mode changes that come alone (nothing else changes with them) | 40% | 33% | 26% | 21% |
| mode changes that also flip gravity / change speed | 18% / 29% | 21% / 40% | 29% / 25% | **55% / 59%** |
| section length, median | 5.8 s | 5.1 s | 3.0 s | 6.8 s |
| time between any two changes on the route, median | 1.1 s | 1.2 s | not solved | **6.6 s** |
| share of the time zoomed out (zoom under 0.95) | 46% | varies | 51% | 12% |
| levels with a static camera somewhere | 68% | 14% | 89% | no |
| busiest tenth of the level / median tenth (presses) | 1.7 | 1.6 | not solved | 1.16 |
| last press to the end | 3.0 s | 2.9 s | not solved | 5.2 s |

**1. A section changes inside, not only at its door.** This is the biggest gap. Real levels keep the mode and change something
small every 3-7 s (a gravity flip, mini, a speed step). Ours keep one state for the whole section and then change three things at
once at the join, which is both duller inside and harder at the door. So: a change or two inside each section on a strong beat,
planned in the route, and about 4 in 10 mode changes alone. (His own rule wins where it says otherwise: no gravity portals
inside a swing section; use size or speed there.)

**2. Ball and spider: short moves, mid-screen.** Median move 2.5 blocks (ball) and 2.3 (spider), 2.7-3.0 moves a second, level
20-36% of the time. Hellgate: 3.2 and 4.1 blocks, 1.9-2.0 a second, level 51-67%. A full crossing is one move among several.

**3. Ship and wave never rest on a surface.** Level time 2% (ship; 9 in 10 stretches under 3%) and 0% (wave; under 5%).
Hellgate's ship 11%, wave 17%.

**4. A dash is hard to miss at its end.** Press windows are alike (ours ~250 ms, theirs ~215 ms, few samples), so the press is
not the problem. The release is: holding on 367 ms+ too long is safe in 9 of 11 newer dashes, while 8 of 10 of Hellgate's must be
let go within 33-83 ms. Theirs are also longer (0.6 s against 0.24 s). So: 200 ms+ of room after the planned release, 0.4 s+ of
dash.

**5. Calm and busy parts differ.** Busiest tenth 1.6-1.7 times the median tenth, the quietest 0.25-0.64 of it.

**6. The camera helps.** Half of the time is zoomed out, usually to 0.8, and the zoom often changes at the mode change (29-43%).

## Modes inside a section (2027-01-01)

Evgeni (voice): "the sections ... are still pretty flat in their whole variety ... introducing changing actual game modes more often, inside sections themselves, maybe for small times and maybe for
bigger ones, as part of the fluid gameplay". `tools/guestmodes.js` over 89 newer popular levels (order of the portals, no route); a *visit* = a mode left for another and come back to within 5 s:

| | popular levels, p25 / median / p75 | our 7 levels | Shapeshift v3 (GDLM 139, with joins) |
|---|---|---|---|
| mode changes a minute | 6.8 / 10.2 / 14.7 | 5.3 | 15.4 |
| time in one mode | 1.4 / 3.1 / 6.6 s | 9.4 s | 3.5 s |
| visits a minute | 1.1 / 2.4 / 4.4 (80 of 89 have some) | only Breakout has any | 4.5 |
| length of a visit | 1.3 / 2 / 3.6 s | | 2.7-3.3 s |

Most often: cube to ship and back (83), ball (67), UFO (50), spider (43), wave (41), robot (37), swing (18); ship to cube (29).

How a visit is made so his verdict above still holds (3 clicks at least, no join that eats clicks; `tools/mixplan.js`):
- It is entered and left in motion: off a pad, out of a jump, off a ledge's end. A flight ends straight in the next part's ground mode, never in a mode that lasts one click.
- A ball or spider gate has a ceiling over the landing, so a button still held turns him onto it and does not throw him out.
- A gate a foot mode could walk into has a spike before it that he jumps, so the change is played.
- The section keeps its home mode, colours and kind of structure; only the shape of the structure changes with the part.
- The first input comes within about a second of the gate, except a flight that has to settle first (1.4 s in Shapeshift's ship and UFO: still a bit long).

His verdict on v3, the same day: how often "seems okay"; but sections need not be alike (short without changes, long with changes), and the joins must go: "we could literally transition into ships or whatever, mid-air and continue the
gameplay. As if as without those joins ... as if it's orb or just regular portals". v4 (14 changes, all in the air, sections of 20 to 64 beats with 0 to 6 changes inside) is planned another way, `tools/mixplan.js` now:
- A part no longer ends at a fixed beat AND height. It leaves through a gate anywhere on his way, and the next part starts from the height and speed he has there. So parts are picked left to right; each is checked (needed, windows, fair gate) before the next, and when nothing fits the part before takes another way.
- The gate is asked for at the throw: a jump, a pad or an orb 0.5-1.25 beats before it. In the fall after a flight the first thing is an orb, a dash or a landing he can see from the gate.
- Falls add up: a cube at 1x loses about 5 rows a beat once it falls, so a part that never lands (orbs only, dashes) wants a high start, and what comes after it a low one. Score the height a part ends at.
- A ship taken while falling needs its first turn lower than he is, not level; a wave's last leg before a gate goes down, so nobody has to let go inside the gate.
- A long spider run goes level between the same two rows unless the lane itself climbs and sinks (`sway` in tools/doll/plan.js).
- The heights come from the overall seed: keep it with the parts' seeds (rebuilt with another one, the same parts gave a 33 ms press).
Open: speed and size changes inside sections (none in v4 but the slow motion, real levels 2.8 per 10 s).

## Limits

- Routes come from our solver, so press timing and hold lengths only hint at how a person plays. Counts of portals, cameras and
  sizes come from the layout and do not depend on a route.
- 21 levels have a route that still plays on today's physics, 5-54 stretches per mode. Swing (5), robot (8), spider (9) and wave (10) are thin: read their numbers as a direction. The popular / showcase levels are not solved: layout numbers only.
- Section times use the speed portals met along x, so a level with teleports or turned gameplay reads roughly.
- Platformer levels are left out.

## flowcheck on what exists (2026-12-23)

Full Hellgate gives 33 notes. Of the 26 newer and 7 main levels with a route, SAME fires on 9, FLAT on 10, ZOOM on 10 (6 of them older mains), TAIL on 4, JOINS on 4, EVEN, SWEEPS and RELEASE on 1 each. So one note is not a fault; the same note over and over in a level is.

## Open

- Built into the ground-mode generators 2026-12-23 (tools/stepgen.js; knowledge/section_types.md "Changes, pace and dashes inside a
  piece"). Still open there: flat rolling in ball / spider, clicks a second. typebuild passes the song's loudness and plans the camera
  (tools/camplan.js in the hand round at the end of `--run`, `brief.camera: false` = off) since the same day.
- More solved spider, swing and wave stretches from 2.2 levels.
