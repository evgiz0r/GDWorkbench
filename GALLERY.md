# GDLM 122 Canvas Run: a night in a gallery, one minute, eleven paintings

Evgeni, 2026-12-23: get results "more in the spirit of these modern levels, just with your visions, and across the levels"; "variety and speed
of changes"; "we can afford to zoom out a bit". A short original level beside Hellgate to prove it: easy to normal timing, a new look and a new
way to play every 5 seconds. Song: Nirmiti by Xtrullor (Newgrounds 730246, CC BY; 91 bpm, period 0.659362 s, first beat 0.4225 s).

**The idea.** He runs through a museum at night and jumps into the paintings. A painting is a whole place in one painter's hand: its ground,
its blocks, its edges, what moves in it. Between two paintings stands a gold frame, and the frame IS the gate: the mode always changes there,
exactly on the beat. In the last hall hangs his own portrait, with the name plate as the end sign.

| beats | place | plays as | what changes inside, on a strong beat |
|---|---|---|---|
| 0-16 | the night hall, laser alarm | cube | jump pads 4 and 11, gravity up 12.8, down 14.8 |
| 16-24 | colour blocks (primary colours) | cube, 2x | two blue orbs |
| 24-32 | a city of neon streets | ball | mini 29.25 |
| 32-40 | the great wave | wave | a double V, mini 36; one slide on a boat |
| 40-48 | the storm at sea | ship | 3x 44 |
| 48-56 | the red wedge | robot | up 52.6, down 54.3 |
| 56-64 | black squares | spider | 3x 59.8 |
| 64-72 | the starry night | swing | 1x 68 |
| 72-80 | sunrise in the harbour | ship | mini 76 |
| 80-92 | blocks, squares, wave again, repainted | cube, ball, wave | a new place every 4 beats |
| 92-96 | a drawing on paper | cube | the dash through the last frame |

## How it is built
- **`lib/beatplan.js`** -- the run is flown first in the real physics with every press on its beat, and each surface is put where that run
  lands, reaching past the press by the time a player needs. So plan, windows and structures cannot disagree and nothing is patched after.
  `P.ground` (cube, robot, ball, spider; orbs, dashes, pads, gravity / size / speed gates on the way), `P.gate`, `P.speed`, `P.wave`, `P.fly`
  (few inputs on the grid that follow a line of points), `edges` (two smooth lines outside the room he needs), `solids` (hidden saws along
  them, saws against a held button), `vet` (every press: can it be left out, how early / late). It is general: any song grid, any modes.
  Test `node tests/beatplan.js`.
- **`tools/gallery.js`** -- the script of the run (`layout()`), scenes and build. `--bare` = no look, `--vet`, `--dump f`, `--out f`. ~15 s dressed.
- **`tools/gallerypaint.js`** -- one painter per scene; **`tools/gallerylook.js`** -- brushes, frames, painted gates, landings, camera.
- Test `node tests/gallery.js`.

## Rules it keeps (each came from a note of his or from a check)
- One sign for danger in every painter's hand: RED with a pale rim kills, nothing else is red. On water and hills the pale rim is the edge.
- GD's own gates are hidden: the frame, or a painted ring in GD's colour (yellow up, blue down, pink mini, green big), half behind and half in
  front of him, with chevrons that fly on as he passes.
- Structures move by sliding into place BEFORE he needs them and answer when he lands (the top lights up, paint splashes). No growing or
  shrinking, no scattered dots, no frame round the screen, no light over the play.
- Half a second of grace past every gate: button up, held or tapped, he hits nothing (`P.room`, `roof()` for ball and spider).
- A GD pad is hidden too, so it gets a drawn one (a cushion on the plinth that throws a gold ring); a hidden gameplay thing with no drawing is a bug.
- The first press waits until the opening cover has faded (beat 2), and every place climbs or drops: no stretch on one level.
- Gates in flying parts stand five to seven portals high, so none can be flown past.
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

## Where it stands
See the bottom lines of this file's git log and knowledge/labs/gdlm122_runs.md for the GD runs.
