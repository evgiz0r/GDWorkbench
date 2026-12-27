# GDLM 136 House of Cards: six plays in the real game (home PC, 2026-12-28, 01:28-01:38)

Level built from origin/main 2b8fb44c with `node tools/cardtower.js --probe` (59,591 objects; "back on 3" 59,592), each copy played once by
`tools/playtest.js` with its planned presses. Nothing installed; save files unchanged (md5), GD closed after.
Pictures: `local/playtests/hand N_20261227-*` and `back on 3_20261227-*` (home PC only).

| copy | cards, floor 1 to 5 | points on the roof | result | 1% low, all frames | 1% low away from the pictures |
|---|---|---|---|---|---|
| hand 1 | 7 hearts, J clubs, 8 spades, Q hearts, 8 spades | 46 | cleared, 76.7 s | 20 | 59 |
| hand 2 | 2 diamonds, 9 spades, K clubs, 10 diamonds, 8 hearts | 42 | cleared, 76.7 s | 20 | 57 |
| hand 3 | Q clubs, 7 diamonds, 6 hearts, 10 spades, Q clubs | 47 | cleared, 76.7 s | 20 | 56 |
| hand 4 | 6 spades, 9 hearts, 5 diamonds, Q hearts, Q clubs | 44 | cleared, 76.7 s | 20 | 58 |
| hand 5 | 2 diamonds, J clubs, 6 hearts, 10 clubs, A diamonds | 43 | cleared, 76.7 s | 20 | 58 |
| back on 3 | as hand 1, from floor 3 | 46 | cleared, 46.3 s | 20 | 58 |

- **Frame rate:** median 60 in all six. Each picture costs GD 2-3 frames (worst 50-52 ms), which is the 20. "Away" leaves out 0.1 s either side of
  a picture: 1 to 7 frames a run over 20 ms there, the longest 29 ms (hand 3, 4.4 s).
- **Game and sim:** no death and no real parting (gap over 0.4 units) before the end. A spider's teleport shows one tick earlier in the log
  (26 single ticks in hand 1, 50 in hand 5), then both are the same again. The last stretch (from 75.66 s, 45.32 s in back on 3) is GD's own
  end animation: GD takes over at x 24596, y 1875, while he stands on the roof's deck.

## What the pictures show (every 1.5 s, every 0.2-0.3 s at the start: anything shorter between them is not seen)

As planned, in every run: the five cards are dealt over the start (0.9-1.5 s); each floor is the room of its card's suit, with nothing of another suit in it
(the six runs show all twenty cards); hearts 2 at the start, then 3, 4, 5, 6, one a floor; the panel is whole, top left; the roof has the board with
YOUR HAND, the right five cards and points, and the hopping cards. No white or missing pieces, no plain blocks or markers.
Floor 1's card is seen turning over at its door (2.1-2.7 s). On floors 2-5 the pictures show its back before the door and its face after, not the turn.

Back on 3: black at 0.1 s; at 0.3 s he stands on the light deck before floor 3 with the camera on him and the 8 of spades already face up.
No jump of the picture between 0.3 and 2.9 s. The third heart breaks off (3 to 2), then 3 on floor 4 and 4 on floor 5.

To look at (nothing was changed):
1. **"+1 LIFE" covers hazards.** Floor 4, diamonds (hand 2, 47.5 s): over about half of a saw right ahead of the UFO. Floor 5, spades (hand 1, 61.0 s; back on 3,
   31.0 s): over the lower half of a saw. Floor 3, hearts (hands 3 and 5, 34.0 s): over the end of the deck he runs under.
2. **A strip over the fire** at the end of floor 5 (70.0 s, all hands): a narrow upright piece of the room's paper is drawn in front of the fire and the beam.
   Clear on hearts and diamonds, faint on clubs and spades.
3. **A deck runs into a standing card** on spades: floor 5 (hand 1, 59.5 s; back on 3, 29.5 s) and floor 4 (hand 3, 46.0 s). Its end shows as loose stripes on the card.
4. **The hearts panel covers "MADE BY"** on the roof at 74.5 s; it is gone by 76.0 s. GD's progress bar lies over the panel's top right corner all the time.
5. **Coming back:** a thin green line runs from the left edge to him at 0.3 s (likely his trail, drawn across the teleport), and a flat orange disc stands behind him at 0.5 s.
6. **The deal is short:** the fifth card lands as the first leaves the view (1.5 s), so the five are never seen lying side by side.
