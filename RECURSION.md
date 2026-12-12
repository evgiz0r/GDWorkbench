# RECURSION.md -- a level where you see yourself recursively

Evgeni (2026-12-12), with a sketch of nested screens, each a smaller copy of the play in the top-right corner of the one
before: "we see ourselves recursively ... with many layers inside as much as possible"; "something between each screen
zooms slowly out, and replaces the previous"; "when you hit a reverse, the recursion moves down, and you play on the roof".
Then: zoom out a bit for vision, the play at the bottom (or top) with the screens moved to fit; "each time the previous
screen shuts down, and I enter the next smaller screen"; each screen a different colour or deco; a consistent story where
the recursion is thematic. Owner: the thread "Explore a recursive self-view level". Status: lab v1 built and judged in
renders, not played in GD yet.

## How GD can do it (no render-to-texture: every copy is real objects)

- **One similarity map.** Frame k = M^k(the view), M = scale s about a fixed point P near the top-right corner (a 2.5% / 3%
  margin round every frame falls out of P). A copy of a level object is the same id at M^k of where it is on screen,
  scaled by key 32 = s^k, with 121 (no touch).
- **Scrolling at s^k of the speed**: each layer's copies are one group, locked to the player's x with mod 1 - s^k (901
  keys 58 + 143). Then a copy stays exactly where M^k puts the real object, at any moment. The frames (plate, border,
  ground strip) lock x with mod 1, so they stay put on screen.
- **The mini players**: a deco square per layer, locked to the player's x (mod 1) and y (mod s^k, a second 901 with 59 +
  144). The real player is hidden (1612) and layer 0 uses the same square, so every layer looks alike and the dive's snap
  is seamless. No spin yet.
- **Clipping without clipping**: GD cannot clip, so each copied column fades in (0.08 s) when the real column's centre
  enters the view's right edge and out when it leaves the left edge -- the same moment in every layer, so one alpha group
  per column serves all layers: 3 triggers a column whatever the depth.
- **The dive** ("enter the next smaller screen"): zoom 1913 + camera offset 1916 in 16 linear steps along
  lambda = s^(i/16), with offset ((P.x - 0.36 W) (1 - lambda), P.y (1 - lambda)) so P stays fixed (GD's zoom keeps the
  player 0.36 of the view from the left and the bottom fixed: DEPTH3D.md "Round 8.3"). During it the outer screen dims
  ("shuts down"); at the end zoom and offset snap back while every layer's colour channels move one palette step on, so
  frame 1 has become the screen and the next screen has a new colour. The play goes on through the dive: frame 1 is an
  exact copy, so you play by it.
- **Keep the play out of the frames**: zoom 0.6 (more room ahead: ~20 blocks), nothing over 1 block high, the player at
  0.36 of the view -- left of frame 1's left edge (0.395 at s 0.58), so even a high jump never runs under a frame.

## Lab v1 (`node tools/recurselab.js`) -> `levels/lab/gdlm_recursion_lab.gdlvl`

28 s cube run, 7 layers at s 0.58, dives at 7, 14, 21 s, 5 palettes. 1076 objects: 61 play, 427 copies, 557 triggers
(budget: play x (1 + layers) + 3 triggers a column + ~60 a dive). Frame 7 is 42 px wide at 1080p; 8+ layers would be
specks. Renders (viewer shapes look): `/mnt/project-files/recursion/` (lab_v1_frames.png, dive_v1.gif). Route: 33 presses,
clears in the sim. Viewer fix on the way: blocks and spikes now draw at their key 32 / 128 / 129 size (they had drawn full
size, only their hitbox scaled).

## Open in GD (lab questions, ask before playing)
1. Does a 901 player-x lock honour mod 143 for deco groups (parallax does); two locks (x and y, different mods) on one group.
2. Are the stepped zoom + offset exact enough that the snap back is invisible; is the colour swap on the same frame.
3. B4 plates under the copies; 121 copies never kill; zoom 0.6 set at x 0 on the first attempt (camera parked?).
4. Hidden player: does GD still show the death burst (tools/deathvis.js wants one).

## Next
- **Reverse = recursion moves down, play on the roof**: a second copy set with P at the bottom-right, switched at the
  gravity portal by per-column alpha (set A columns cut at the switch, set B from it; no object in two alpha groups).
  Blocker: GD's cube camera follows an upside-down player at the roof, so the view moves in y; copies would then need a
  camera-y lock (142) with mod 1 - s^k, and camera locks keep their offset from the view's centre under a zoom, which
  breaks the copies during a dive. Options: no dive while on the roof, or a static camera (1914) for the roof part.
- **A thematic story** (his ask): e.g. CRT monitors (each dive = the outer CRT switching off), dreams within dreams (each
  layer a darker dream), or Russian dolls; each layer its own palette + deco family.
- The avatar's spin (rotate trigger on jumps from the route), a frame look per theme, a song.
