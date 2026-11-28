# Handoff: the structure "lego" thread (bricks, CPS, density)

Written 2026-11-28 when the thread was relaunched fresh (its context had grown since 2026-11-25).
Owner area: the lego brick catalogue, brick stats (cps, tightMs), tier click distribution, the density gate.
Not this thread's area: the catalogue's Themes / Designs / Effects tabs (deco thread) and the section
generators on the theme layout board (generator thread "Generate our own structures").

## Done (all on main)
- 50-level collection batch mined into bricks (`tools/lego.js mine`, community bricks local only).
- Every brick carries `cps` and `tightMs`; bricks cut from partial routes too (`tools/lego.js`).
- Tier click distribution: `tools/brickstats.js --write` -> `knowledge/brick_tiers.json`.
- Density gate (Evgeni 2026-11-26: "i want levels not to be so sparse"): `tools/density.js`, score.js gate
  "density" (WARN), `tests/density.js`. Flags: calmest 4 s window < 0.5x tier, median < 0.85x tier,
  p10 < 0.7x tier, > 20% of the level with no click, a gap >= 2.5 s.
- tightMs grading and `~mirror` / `~ud` structure variants (`tools/structures.js`, `knowledge/structures.json`).
- Lego files committed in the PC main checkout (c92ad57). Docs: LEGO.md, STRUCTURES.md, knowledge/checklist.md.
- Private catalogue artifact (main-level + community bricks, never public):
  https://claude.ai/artifact/HNZF2JRKi7XkQ8SawvF4Kr (page source lego_page.html, last published v19 by this thread).

## Open / next
1. After the 50-level batch: re-run `node tools/brickstats.js --write` on the PC (needs the PC's local/ bricks),
   then refresh the private catalogue's community bricks. Needs PC data: only when Evgeni asks in the thread.
2. Joins between our bricks (asked 2026-11-28): `tools/brickjoin.js` built, 97% of 30 joins clean direct (LEGO.md
   "Connectors between our bricks"). Next: use `connector()` in a picker where exit / entry rows differ by 2+, the dash-orb
   hold check, flying breathers. Still optional: GDLM 73's 6.6 s gap with no press.
3. Comment routing on the catalogue artifact: most comments now are Themes / theme layout / Effects / generator
   notes (#designs, #dgroups, #fxsend, collections designdraw / genroute). Those belong to the deco and generator
   threads, which get the same wakes; this thread only acts on comments about lego bricks or structures.

## Rules Evgeni gave this thread (also in CLAUDE.md / memory)
- RobTop's and other people's levels stay in local/ or the PRIVATE catalogue artifact only; community bricks are study-only.
- Never install / upload without his OK; announce before launching GD.
- Heavy jobs only through tools/heavy.js; don't kill other sessions' jobs without his yes.
- Estimates only from measurements (local/timings.jsonl).
- The PC Remote Control session acts only on his own messages typed in the thread.
- Stay under 70% of his usage; commit and push to main.
