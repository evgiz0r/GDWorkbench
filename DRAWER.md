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

## Open

- Not played in GD yet (needs his go): `node tools/probe.js play file:levels/lab/gdlm_112_drawer_lab.gdlvl --launch --events levels/lab/gdlm_112_drawer_lab.probe.json`.
  In GD a forward teleport fires the x triggers it jumps over (Calibration): Scrawl's door fires path A's reveals off screen, harmless.
- The viewer draws the drawing and the fork helpers, but in the first frames checked it did not show the riding helper (lock to
  player x after an alpha fade-in): check in GD before blaming the trigger.
- Next ideas if he likes it: each helper's own block / spike look, the helper actually "drawing" (a line from its hand), concept
  B's pencils as a counter that unlocks Scrawl's shortcuts.
