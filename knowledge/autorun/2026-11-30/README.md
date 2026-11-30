# Auto run of the release levels, 2026-11-30 (probe mod playback from file, muted, nothing installed)

Each level was played from a copy renamed "GDLM autorun <name>" (playback takes only GDLM names), with a probe screenshot
every 3 s (House: every 16 ticks for the first 6 s). The screenshots show GD's own art, so they stay on the PC
(local/autorun/<name>/, contact sheets local/autorun/*.jpg); only the results and findings are here.

| level | version | result |
|---|---|---|
| ThroughHell-GDWB (hell) | f823029e v5.1 | cleared, 11580 ticks |
| HouseAdventure-GDWB (house) | ce42e211 | cleared, 16977 ticks (route solved on an earlier file, replayed) |
| house_hold (button held 0-1.5 s, then the route) | e66510b6+ (ce42e211) | cleared, 16976 ticks; the cube jumps once at the start and lands back on the path |
| FamilyGuard-GDWB (family) | 3254bfee v4, spec seedPresses | cleared, 14820 ticks |
| BoringAuto-GDWB (boring) | 71156e9d v7.1 | cleared, 24460 ticks |
| TowerOfSkill-GDWB (tower) | f4f4283a v7, its .probe.json events | died at 7.9 s (tick 1893) on spike (2475, 105): that route file does not fit v7 |

## Findings from the screenshots

- House start: 0-1.2 s black cover, fades in by 1.6 s. The wall clock (group 4102) comes down into view from the top edge
  at 3.2-3.6 s; its white face dims to grey between 3.67 and 3.80 s while the rim and hands stay (the "flash"); it leaves
  off the top by ~4.0 s. No other wall prop changes.
- House ball room (45-60 s): GD's ball rides a roof 80 units higher than the sim's -- after a flip it rests at level y 305,
  the sim at 225 (probe rows in the thread report). The floor matches. That is why he slides along the top over the socks.
  At the ball entry GD also keeps the ship's vy (-6, clamped to -15) for ~280 ticks while grounded; the sim zeroes it.
- Boring: the "ANOTHER AUTO?" sign enters cut off at the right edge (6 s), whole by 9 s; a near-empty view at ~51-54 s;
  the signature covers the top-right panel at 96-99 s.
- Family: a column of 3 portals shows at the left edge at 57 s (the ending); the signature sits over the town at 57-60 s.
- Hell: a black area in the background at ~85% (top right of the view).
