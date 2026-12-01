# The intake: the user steers a level before it is built

Evgeni (2026-11-30): "as we are not great at cutting music, lets suggest the user to say where he thinks the transitions and
events should happen, we can do it but its not great and will also give the user some instant control. asking what color
palette, suggesting the design (like a screenshot of set of videos that are going to be the level)".

So every new level starts with three questions, asked on one page, before typebuild runs:

1. **Where does the song change?** His marks by ear, with a kind each (transition, change, release, build, break, event,
   outro). Our own cuts (tools/songplan.js) and big hits (tools/moments.js strongBeats) are shown in grey and can be added
   with one click. **His marks win**: the brief cuts only at his marks (`marksOnly`); our cutter is the fallback when he
   gives none. Why: our cuts match his ear poorly (FEEL.md "Where the cuts fall": F1 0.39 on his Hellgate marks).
2. **Which colours?** Eight palette cards (one base hue, the accent as its split complement, a step per section kind:
   tools/palettecheck.js levelPalette) plus his own hue / accent sliders.
3. **How will it look?** The looks to pick from (the deco chunk variants, tools/decochunk.js: A-F dress one chunk alike; G-J
   are the section designer's looks, tools/sectionlook.js subtle / medium / bold / new world, every section its own blocks,
   spikes, saws, items and sky, shot at 8 / 30 / 52 / 76 % of the short Hellgate so each picture is another section; picking
   one puts `sectionLook` {change, seed} in the brief and typebuild dresses each section itself), each shown on the
   same 30 s reference stretch, and every palette shown on the picked look (the dressed level recoloured into the palette's
   hue). This is a reference stretch, not the new level: once the layout exists, the level's own per-section pictures come
   from typebuild's deco sheet (`visualjudge.js shots --sections`) on the level page (LEVELPAGE.md).

Hellgate is the model: his marks (knowledge/song_notes/hellgate_marks.json) are seeded into the `hellgate` intake.

## The page

Private artifact: **https://claude.ai/artifact/2U4eouzmw2kgVenU6hfdSt** (tools/intake_page.html, built by
`node tools/intake.js page --out <dir>`, published with the files `publish.json` lists and capabilities `db` + `comments`).

- The song lane: loudness every 0.25 s (from knowledge/song_notes, no audio in git), phrase lines every 16 beats, his marks
  as coloured triangles (spans as bands), ours dashed grey. Click to move the play head, drag a mark to move it, **M** drops a
  mark of the picked kind at the play head, space plays.
- The song itself: 🎵 load the mp3 from his PC once; the browser keeps it (IndexedDB) for next time. Or Claude uploads it as
  an audio-only mp4 asset (WORKBOOKS.md row 14) and puts its url in `local/intake/songs.json` {songKey: url} before `page`.
- Everything saves as he goes (db `intake`: a revision doc per change {id, lv, type: mark | pick | note, at, ...}, newest per
  id wins, `deleted: true` removes; WORKBOOKS.md row 4). 📨 sends what is new; 🔨 "build with these" asks Claude to build
  (db `intakesend` keeps the last send / ask per level). "＋ Start a new level" asks Claude to set one up.

## How long it takes (④ on the page)

Evgeni (2026-12-01): "whenever the user asks for a task or a level ... lets also say how long the process will take". The
page's ④ shows the build's time per stage from his choices -- the gameplay length (editable), the sections his cuts make,
the modes of our plan, the look (per section = inside make; one look = a decochunk dressing after), first build or rebuild --
recomputed on every change. The estimator is `tools/eta.js` (inlined into the page, the same code as node's
`node tools/eta.js intake <key>`); its data is `knowledge/timings/builds.jsonl`: rows taken from PERF.md (the short and the
full Hellgate, cold and warm) and one row per `typebuild --run`, written by typebuild itself (stages, length, sections with
their modes). Each stage takes the nearest measured builds by length, scaled by length; "not measured" otherwise. Modes count
once at least two measured sections of each mode exist (the per-section rows typebuild now writes). 📨 / 🔨 send the
estimate with the answers.

## The tool: `tools/intake.js`

| command | what |
|---|---|
| `new <key> --song <id> [--from s] [--to s] [--name] [--tier] [--marks f]` | knowledge/intake/<key>.json: loudness, our cuts and hits, palette cards, looks; `--marks` seeds his marks |
| `preview <key> [--looks a,f] [--palettes ice,..] [--look f] [--at 3,10,15,24] [--clips]` | the pictures (local/intake/<key>/img); 71 s for 6 looks + 8 palettes x 4 shots in the cloud (2026-11-30) |
| `page [--out dir]` | the page + `publish.json` (with tools/eta.js and the build rows inlined) |
| `pull <key> <dump.json>` | his answers (ArtifactData `list` of collection `intake`, saved to a file) -> the record's `answers` |
| `brief <key> [--out briefs/NN_x.types.json]` | the typebuild brief: `marks` + `marksOnly`, `moments.events`, `palette` {hue, accent}, `intake.look` and the decochunk command that dresses the built level in that look |

Hand events reach the build through moments.js `opts.events` (brief `"moments": {"events": [song s]}`): a big moment on the
strongest beat within 0.2 s of each mark.

Test: `node tests/intake.js`.

## Open

- The look choices are Hellgate's only (fire; look J has one teal jade section). A cold / forest / space look needs its own
  reference chunk (decochunk `--spec` on a level dressed in that theme); a new decochunk variant shows up here on the next
  `preview` (looks() finds its level by id and name).
- Recolouring turns every coloured channel by one angle (the sky onto the palette hue); a palette that should change
  value or saturation (a pale ice, a near-black night) is not shown faithfully yet.
- His marks' span ends (`t1`) cut too when no other mark sits there; check with him whether a build's end should be a cut.
