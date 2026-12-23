# GDLM 122 Canvas Run: a night in a gallery, one minute, eleven paintings

Evgeni, 2026-12-23: get results "more in the spirit of these modern levels, just with your visions, and across the levels"; "variety and speed
of changes"; "we can afford to zoom out a bit". A short original level beside Hellgate to prove it: easy to normal timing, a new look and a new
way to play every 5 seconds. Song: Nirmiti by Xtrullor (Newgrounds 730246, CC BY; 91 bpm, period 0.659362 s, first beat 0.4225 s).

**The idea.** He runs through a museum at night and jumps into the paintings. A painting is a whole place in one painter's hand: its ground,
its blocks, its edges, what moves in it. The next painting brushes itself over the last one as he comes, and the mode changes on the line between
them, exactly on the beat. In the last hall hangs his own portrait, with the name plate as the end sign.

| beats | place | plays as | what changes inside, on a strong beat |
|---|---|---|---|
| 0-16 | the night hall, laser alarm | cube | jump pads 4 and 11, gravity up 12.8, down 14.8 |
| 16-28 | colour blocks | cube, 2x | two blue orbs, a pad; the light turns warm at 22 |
| 28-40 | the city at night | ball | mini 33.25 - 36.2; the sky turns violet at 34 |
| 40-48 | sunrise in the harbour | ship | mini 44 |
| 48-60 | the great wave (the drop of the song) | wave | mini 52.5 - 57 with two boats to slide on; the sky turns at 54 |
| 60-72 | the starry night | swing | 1x from 64 |
| 72-80 | the poster | robot | up 76.6, down 78.3 |
| 80-92 | planes in the dark (the second drop) | spider | 3x 83.8 - 87.3 |
| 92-104 | the evening sea | ship | 3x 96 - 100 |
| 104-112 | a drawing on paper (the song's break ends it) | cube | the dash out through the last page |

## How it is built
- **`lib/beatplan.js`** -- the run is flown first in the real physics with every press on its beat, and each surface is put where that run
  lands, reaching past the press by the time a player needs. So plan, windows and structures cannot disagree and nothing is patched after.
  `P.ground` (cube, robot, ball, spider; orbs, dashes, pads, gravity / size / speed gates on the way), `P.gate`, `P.speed`, `P.wave`, `P.fly`
  (few inputs on the grid that follow a line of points), `edges` (two smooth lines outside the room he needs), `solids` (hidden saws along
  them, saws against a held button), `vet` (every press: can it be left out, how early / late). It is general: any song grid, any modes.
  Test `node tests/beatplan.js`.
- **`tools/gallery.js`** -- the script of the run (`layout()`), scenes and build. `--bare` = no look, `--vet`, `--dump f`, `--out f`. ~15 s dressed.
- **`tools/gallerypaint.js`** -- one painter per scene; **`tools/gallerylook.js`** -- brushes, the wipe from picture to picture, gate lines, landings, marks, camera.
- `BP.thorns` (lib/beatplan.js) -- hazards standing off the walls of a flown part where the way leaves a pocket nobody needs.
- Test `node tests/gallery.js`.

## Rules it keeps (each came from a note of his or from a check)
- Three signs, the same in every painter's hand: a YELLOW cap = stand here, RED teeth / claws / stars = kills, a chevron in a structure's face =
  jump here (it lights up half a second before the press). Pale arrows show the way through ship and swing.
- What lies behind the play is hushed towards the picture's ground (`PAL.hush`), never red, never a round thing of an orb's size; both walls of a
  flown part are one colour, far from the colour between them. Measured by `tools/readplay.js`.
- GD's own gates are hidden: every gate is one line of light from floor to roof with its sign all the way up, and its portals fill the passage
  (five high on foot, nine in the air), so it cannot be passed by. A mode gate carries a small tag with the mode's sign, clear of his way.
- Structures move by sliding into place BEFORE he needs them and answer when he lands (the top lights up, paint splashes). No growing or
  shrinking, no scattered dots, no frame round the screen, no light over the play.
- Half a second of grace past every gate: button up, held or tapped, he hits nothing (`P.room`, `roof()` for ball and spider).
- A GD pad is hidden too, so it gets a drawn one (a cushion on the plinth that throws a gold ring); a hidden gameplay thing with no drawing is a bug.
- The first press waits until the opening cover has faded (beat 2), and every place climbs or drops: no stretch on one level.
- No gravity gate in the swing, never two swing gates in a row, no spike + gap + raised block before a gate.

## Making structures live (third version, 2026-12-23)
- A dressed structure still reads as dead when nothing on it moves. What helped, all inside the painters: parts that step on the beat
  (`hop()` in gallerypaint.js: colour blocks sliding along, stripes hopping), slow flow along an edge (swell lines, brush strokes rolling
  down the slopes), small things changing one after another (windows), light running along a beam. Never the whole structure at once.
- Measured before / after: tools/dull.js empty or still views 51% -> 48%, tools/alive.js skin 0.41 -> 0.49 (popular levels 0.78),
  hazards 0.13 -> 0.30 (popular 0.65). Then strokes over the whole hill (not only its edge), a face with stepping lamps on narrow blocks and
  lighter panels on the black pictures: 48% -> 35%, spider's empty cells 57% -> 35%. dull.js reads only cells with solids, so in the swing and
  wave pictures (whose walls are painted) its EMPTY / STILL lines mean little: look at the frames there.
- The player's own mark: each jump throws four short strokes of the painting's colours off the surface behind his feet, gone in half a second
  (gallerylook.js, after the paintings; one alpha + move + alpha per stroke, 2 objects each, on the route's presses).
- Button held through a gate: spikes in the ball's roof start 0.5 s after the gate (was 0.62), so holding on is not a way through.

## Corridors, waits and grace (fourth version, 2026-12-23)
- A corridor drawn too wide is as bad as one too tight: 10 open rows at ~200 ms a press meant even a rough hand hit nothing in the wave, ship
  and swing. `ROOM_MS` / `EDGE` in lib/beatplan.js now give 7-8 rows and 100-150 ms (84 ms, reach 70, slack 20 before; 50 ms gave 33 ms presses).
- Waits over 1.4 s across a change: a jump half a beat after each gate instead of a fall and a jump a whole beat later.
- The grace is measured with a stray tap at any moment of the first 0.3 s too (tools/transitions.js), and a held button into a spider needs a
  roof for 0.85 s: he teleports off a short one into the open.
- Half a second of grace after a size gate in the wave opened a pit 24 rows deep. `[36.5, "s", { gate: "mini" }]` puts the gate on a boat he
  slides along: letting go is safe, and he jumps off it on the beat.
- A steep edge needs its hidden saws closer together, and the end of a slide needs one right after it: a wave that just let go fell through
  there and flew under the whole picture. tests/gallery.js now tries five ways out of every flown part from every quarter second.

- GD draws the player between the B and the T layers: a cap that lights up, or a deck he sinks into, goes on B1 or stays inside its block. The
  fourth GD run showed a cap over half the cube that our viewer had drawn behind him; the viewer (lib/scene.js) and tools/overplayer.js now show it.

## Round two, on his notes (sixth version, 2026-12-23)
His words: "I overall like it", "it's a decent variety", but the 3D frame portals were bad, the background looked like the structures, some sections
were too short, the wave too open, too much white in the outlines, too little that appears or disappears, backgrounds too still. What it became:
- The gold frames with an oval hole are gone: ragged strokes of the next picture's ground slide in over the old one (0.95 s ahead, four groups).
- Sections of 12 beats (7.9 s) instead of 8, no 4-beat ones; the wave starts on the song's drop (beat 48), the spider on the second (80), the end
  on its break (112). `node -e` over the song's loudness per bar found them; look at that before cutting a level.
- `tools/readplay.js` on the version he saw: the background had a structure's colour in 42% of the moments, 10 orb-like discs; now 5% and none.
- Behind the play something jumps with the beat in each picture (`dancers`: planes, houses, fish, gulls, planes in the dark), and halfway through its light turns
  (`mood`, a thin sheet of colour fading in over the ground only). Some structures come in from the side and drop away behind him (`side`, `leave`).
- Two faults found on the way in lib/beatplan.js: `room` followed no early / late press of the first clicks after a gate from foot to flight (its
  snapshot lay before the gate, still on foot), so the walls there stood as near as 33 ms; and a wave could slide on along its boat through the foot
  of the wall that stands up over it (no saw there), out of the level.
- A wave that ends on "up" into a swing: a release a moment late is a click of the swing and throws him at the roof. End it on "down".

## Where it stands
See the bottom lines of this file's git log and knowledge/labs/gdlm122_runs.md for the GD runs.
