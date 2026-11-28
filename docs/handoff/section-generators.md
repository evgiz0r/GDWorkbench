# Handoff: section generators, presses first (thread "Generate our own structures")

Written 2026-11-28 so a fresh thread can take over. This thread owns every generator in `tools/sectiongen.js`.

## The goal

Every section type works presses first: the clicks come first, the layout is built around them, then the solver hunts
for secret ways. Every note from Evgeni also gets a check (`tools/gencheck.js` or similar) that would have caught it.

## Where the notes come from

- Mostly relayed by the catalogue thread (cmsg_01UhHXBhA2632pZNgQvi9gon9uWj64wGcYYyLhmAL8GPMU), from the 🎲 generator
  on the catalogue's theme layout tab (https://claude.ai/artifact/HNZF2JRKi7XkQ8SawvF4Kr).
- When a fix lands:
  1. Push to main.
  2. Tell the catalogue thread, so it republishes.
  3. Write a row to the catalogue db `pagework` (tab "themes") or `themework` (fields: tab, title, about, state, owner,
     est_min only from a measured run, basis, done_at).
  4. Work cards can take a picture: `tools/pagework.js thumb`, upload it as an asset, then put its url in `pic`.

## Rules he gave (all in knowledge/section_types.md and knowledge/checklist.md)

- **Presses first:** skips are blocked by construction, and no free cliff jumps (a spike on the lip).
- **Portals and pads add to the clicks,** never replace one.
- **Tiers:** easy, normal, hard, harder and insane (`TIERS` in sectiongen). No "extreme" or "demon" for now: "later
  once we know how to control the timings".
- **Insane:** clicks must not be free. make() tightens taps that a ~70 ms shift still clears, for ball and cube only.
- **Beats:** matching the beat exactly is the orchestrator's job, not the generator's.
- **Holds:** fine on easy and normal, blocked from hard up.
- **Triples:** below hard the third spike becomes a small one (i / j).
- **Big flips:** ball and spider make one now and then.
- **Pieces run to their end:** gencheck `empty` flags one that stops early. Knobs stop at harder's value. Today the
  spider window does; check others with `gencheck --tier insane --cols 200`.
- **Dash sections** ("dash", my-mx0r2s2c) are explanation only (📖). Keep them out of the generators, typebuild and
  gencheck.

## Landed today (main, 08e0996)

- **Orb gameplay** (my-mwz2haf0): loops to the end with `resume()`. Seed 85572, 200 cols, insane: orbs up to col 176.
- **Spider corridors** (my-mwz7nxue): the window stops at 1.0 col (insane used to die on 8 of 8 seeds).
- **Robot platforms** (my-mwzejbmf): ground landings, plus upside-down stretches through G / N portals with a spiked
  roof. The page stand-in `robotStep` flips gravity. `o.reverse` sets the share of pieces that get one.
- **Entrance and dual spikes:** stored as `{c, row}`. cubeTry reads any hazard with an `r` field as a saw.
- **gencheck:** `--seed S --seeds 1 --from <s>` reproduces one piece the page showed.
- **Sweep:** 16 types at 200 cols, insane, Clubstep: no deaths, no empty pieces.
- **tests/sectiongen.js:** 199/199 pass. It takes about 20 min, so run it in the background to a file.

## Open

- **GDLM 78's ship slides** (asked by the "Generate a new 1-minute level" thread, v12 waits on it): flying on the grounds
  is now forced by construction (knowledge/section_types.md "No long ship slide"); slides roughly halved, not gone. Left:
  the solver's route there has ~3x the planned presses, so tools/slides.js on the level counts many skipped presses.
- **Dash sections:** explanation only for now (his words, 2026-11-28); no GEN.dash until he asks.

- **tests/dualgen.js** "normal: no hold gets past 3 taps" fails. It already failed on main before today; it fails on
  seeds 1 and 2 now. Holds are allowed at normal, so the test may be stale. Ask, or check with the dual thread
  ("Build a dual gameplay generator").
- **Free clicks at insane:** gencheck `loose` is 100% for most tap types at col 6.4, the first entry tap. The insane
  cube types are still at about 47%, mostly the walk before a jump (pagework row pw-insane-cube).
- **Unforced clicks** in fly, flappy, grounds (my-mwz1s7po, where every tap is unforced) and robot. Also the grounds
  slope-tunnel hold.
- **Other gencheck flags:** heldride and cliff on the cube types; opencube offmap 100%; portalgap and sunk on ball
  portals; the wave's long straight stretch.
- **Extras:** orbs, portals and dashes as generator extras, one at a time (pads done).
- **Robot:** cliff 88% and sunk 75% in gencheck.

## Key files

- `tools/sectiongen.js`: the generators.
  - `GEN[key]`: one generator per type.
  - `make()`: retries seeds through layoutcheck in node, or `opts.replayer` in the page, then runs the post-passes
    (unhold, insane tighten, squish triples, into fix).
- `tools/gencheck.js`: the critic. It runs as the page by default; `--verified` is node's way, `--song <key>` uses
  that song's hits.
- `lib/planreplay.js`: the real-physics replay used in the page and in gencheck's page mode.
- `tools/designs_tab.js`: the catalogue's 🎲 generator, which passes the replayer.
- `knowledge/section_types.md`: the types, his notes and every rule above.
- `knowledge/checklist.md`: one line per rule.

## Next steps

1. Pull main and read the bottom of `knowledge/section_types.md`.
2. Ask the catalogue thread for new generator notes.
3. Take the open list top down. Run `node tools/gencheck.js <type> --seeds 8` after each change, and
   `--tier insane --cols 200 --song official_Clubstep` before a push.
