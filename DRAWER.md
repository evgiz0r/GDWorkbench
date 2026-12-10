# The drawer level: a helper runs ahead and draws the level for you

Evgeni 2026-12-08: "some character ... runs in front of you and draws the level for you ... pick one of two people that might
help me and they draw in some different ways. Or I might collect pencils". Three concepts were offered (A pick one of two
helpers, B pencil power, C sketch-then-ink with a random redraw per run); he picked **A** (2026-12-09).

## How it works in GD (all from triggers we have used before)

- **The drawing**: every object of a path sits in a 2-column chunk group, switched off and invisible from the start
  (toggle 1049 + alpha 1007 at x 30). A trigger LEAD seconds of running before each chunk switches it on and draws it in.
  Opacity 0 still collides, so the toggle is what keeps an undrawn chunk out of play; the alpha only shows it.
- **Two styles**: PIP (blue, neat) fades each chunk in over 0.35 s, 1.4 s ahead. SCRAWL (orange, messy) snaps each chunk back
  from a scribbled offset (a move with ease 6, bounce out), 1.3 s ahead, with a little timing jitter.
- **The helper**: a small figure (211 / 693) in its own group, locked to the player's x (901 key 58) at LEAD ahead, its height
  following the route's coming height (tools/grounded.js `moves`), never a lock to the player's y.
- **The choice**: a fork at the start with both helpers at two doors (2902 -> 2064). No press = Pip's low door. A jump and a
  tap on the red orb = Scrawl's door on a ledge. One 90-tall portal per door, apart (stacked portals overlap the next lane).
  The player lands LAND (14) columns before the path, so the helper is already drawing when the path starts.
- **The paths** are generated (sectiongen pieces joined by lib/combo.js, as in the layout lab) with their planned presses:
  Pip cube + ball at normal, Scrawl spider + wave at hard.

## The lab: GDLM 112 drawer lab

`node tools/drawerlab.js [--check] [--seed N]` -> `levels/lab/gdlm_112_drawer_lab.gdlvl` + `.planned.json` (Pip's plan,
`alt.scrawl` Scrawl's) + `.probe.json` (both runs). Builds in ~15 s. Checks in the sim (`node tests/drawerlab.js`):

- both plans clear (v1: Pip 16 presses 19.7 s, Scrawl 27 presses 19.8 s);
- each run stays out of the other path;
- every chunk with gameplay is drawn at least 1 s before the player reaches it (v1: Pip 1.35 s, Scrawl 1.00 s);
- any single tap at the fork (65 ticks tried) goes to Pip's door alive: only the jump + orb picks Scrawl.

## GD run 1 (2026-12-09)

Played in GD by the probe mod (`probe.js play file:... --launch`, each run alone: the mod ends a batch on a clear, so a
2-run file only plays the first), read by `node tools/drawervs.js <probe.json> <log>`; numbers in
`knowledge/labs/gdlm_112_drawer_lab_20261209-1943.json`.

- Both runs clear in GD (Pip 4940 ticks, Scrawl 4956). Each takes its door: Pip lands at x 1099 (path A), Scrawl at x 6019
  (path B). The path agrees with the sim to 1.85 units (Pip) / 2.74 units (Scrawl) on average; the teleports come one tick
  apart. The end: GD stops at x 11228, the sim's done at 11280.
- The helper DOES ride in GD (lock to player x + the moves): 1.42 s (Pip) / 1.32 s (Scrawl) ahead, following the route's
  height. **But it is off screen the whole ride**: screen x ~616-648, and GD's view is ~569 units wide.
- Every chunk is first drawn at screen x ~560, the view's right edge, 1.02-1.11 s before the player gets there: that is
  GD's own edge fade-in. The reveal (Pip's alpha fade, Scrawl's snap from the scribble) happens 1.3-1.4 s ahead, so
  **off screen**. The player sees a normal level, not one being drawn.
- Why the sim checks passed: they check the least lead (>= 1 s, so it is fair), not the most (so it is seen).
  `drawerlab.js --check` now warns when a helper or a chunk is more than 0.95 s ahead (`SEEN_LEAD`).
- Fix for v2: lead ~0.6-0.8 s (the helper at screen x ~400-480) with a slow fade (Pip ~0.3 s), and the paths at an easier
  tier where a 0.6 s reveal is still fair; or zoom the camera out on the paths.
- In the Scrawl run, Pip's helper locks to the player too (Scrawl's door teleport fires path A's x triggers it jumps over).
  It stays off screen, so no harm.

## v2 (2026-12-09): the drawing on screen

Evgeni's pick: "v2: lead 0.7 s, easier paths". Pip rides 0.7 s ahead with a slower 0.5 s fade, Scrawl 0.75 s (+-0.1 s
jitter, the snap kept). Both paths are a tier easier for the shorter warning: Pip easy (was normal), Scrawl normal (was
hard). `MIN_LEAD` is now 0.55 s (the fair floor), and `SEEN_LEAD` 0.95 s is a check, no longer only a warning. Sim: both
clear (15 / 27 presses), least lead 0.65 / 0.60 s, 0 chunks past 0.95 s. Not played in GD yet: run 2 needs his go.

## GD run 2 (2026-12-10): v2, the drawing is seen

v2 (main 16a3e7bc) played by the probe mod, each run alone; `node tools/drawervs.js`; numbers in
`knowledge/labs/gdlm_112_drawer_lab_20261210-0828.json`; frames in local/labs/gdlm_112_run2/ (GD art, local only).

- Both clear (Pip 4916 ticks, Scrawl 4980), right doors (Pip x 1099, Scrawl x 5989). Path vs sim: mean 1.83 / 2.57 units.
- **The helper is on screen**: Pip 0.72 s ahead at screen x ~432 of ~569, Scrawl 0.77 s at ~445 (the view's right third).
- **The chunks are drawn on screen**, at screen x ~420-500, 0.65-0.83 s before the player gets there. Pip's fade is
  seen: opacity 0 -> 255 over 0.47-0.50 s (the planned 0.5 s). Scrawl's snap is seen: 0.10-0.13 s, the piece sliding
  from its scribble offset (up to ~19 units) into place.
- In the frames the drawn level ends at the helper and the sky is empty past it: it reads as being drawn.
- Seen in the frames, not checked by a tool yet: Scrawl's helper can overlap a play block as it rides (scrawl_t2800, in
  front of a slope structure). It is deco, but it hides the block it sits on. Next: ride a block higher, or behind (B layer).
## Open

- GD run 1 (2026-12-09): the reveal and the helper were off screen. v2 shortened the lead; GD run 2 (2026-12-10, above) shows the helper and the drawing on screen.
  In GD a forward teleport fires the x triggers it jumps over (Calibration): Scrawl's door fires path A's reveals off screen, harmless.
- The viewer draws the drawing and the fork helpers, but in the first frames checked it did not show the riding helper (lock to
  player x after an alpha fade-in): check in GD before blaming the trigger.
- Next ideas if he likes it: each helper's own block / spike look, the helper actually "drawing" (a line from its hand), concept
  B's pencils as a counter that unlocks Scrawl's shortcuts.
