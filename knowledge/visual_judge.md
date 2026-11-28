# Visual judge: a vision model reviews contact sheets (trial 2026-11-28)

How: `node tools/shoot.js <level> --every 2 --trail --label --out <dir>` (route drawn on: 2 s behind solid yellow,
2 s ahead dashed, a pink dot per press; ~30 s for 30 frames in the cloud, look render, no GD art), then
`python3 tools/contactsheet.py <dir> <prefix>` (3x3 tiles, time stamped), then one model call with the 4 sheets
and a fixed prompt (categories: missing 3D, background hiding the path, broken joins, holes, clutter, plain
transitions, indicator direction, route skipping a structure, odd portals, short / repetitive sections).

## Trial on GDLM 78 two moons rising (the version Evgeni played), blind vs his notes

His notes a picture could show (7): the 6.5 s wrong path (ship under the corridor), dead time / short sections,
weird portal pairs, structures open top/bottom (secret ways), the stairpath's first-jump hole, indicators pointing
wrong, transitions not special.

| | Haiku 5.5 | Sonnet 5.5 |
|---|---|---|
| hits | 3 of 7: dead time (4-6, 54, 66 s), the stacked / paired portals (48, 62-64 s: his "weird dual portals"), plain transitions (16, 52-56 s) | 3 of 7: dead time (4-6, 16-18, 46-50, 54 s), unclear portals (14 s), plain / abrupt transitions (6, 24 s) |
| missed | the 6.5 s wrong path (visible in the 8 s tile), secret ways, stairpath hole, indicators | same; it looked at 6 s and called the portal pair fine |
| false or unusable | ~3 of 13: one time misread (28-30 s is the 48 s tile), ring clutter it itself says is a render artifact, the quiet ending | ~3 of 16: "nothing to do 0-4 s" (there are spike pits), "ending plain" (the quiet sign is by rule), some taste calls |
| extra, plausible | floating fragments (14, 18 s), flat block shading, low contrast on gold diamonds | rough stair join (8 s), flat top slab (10 s), backdrop competing with route (12-26 s) |
| cost per review (API) | ~7k in / ~1k out: ~$0.001 | ~$0.02-0.04 |

Neither caught any Hellgate-card kind of mark directly (no Hellgate run); both commented on 3D / shading in general.

## Verdict

Useful as a cheap WARN in tools/report.js (Haiku: dead stretches, stacked portals, plain transitions, clutter), never a gate:
it misses path bugs, indicator direction and holes -- small things at 640 px a tile. Those stay with the geometry checks
(outside.js, skippress.js, judge.js). To try next: full-res crops at each section seam and each portal (not every 2 s),
GD art renders on the PC, and asking for the path in the crop explicitly ("does the line pass inside the corridor?").
Not wired into report.js yet.

## Round 2: crops at each portal and section change (2026-11-28, Evgeni's yes)

`node tools/visualjudge.js shots <level>` -> one frame 0.25 s after each portal the route crosses (mode, gravity, speed,
size, dual; crossings within 1 s are one moment, at most 16), the route drawn on, 2x2 sheets at 960 px a tile (4x the
detail of the 3x3 trial), prompt.txt and manifest.json in local/visual_judge/<level>/. GD art where its sprite sheets are
(the PC), the look render in the cloud. `review` sends them to Haiku 5.5 when ANTHROPIC_API_KEY is set (raw HTTP, no
dependencies); without a key a session runs a Haiku helper on the sheets + prompt and stores its answer with `put`.
Stored in knowledge/visual_judge/<level>.json with the level's version; tools/report.js prints a "Visual" line and up to 5
"! visual: <category>" warnings, marked STALE once the level changes. They never change a score or a gate.

GDLM 78, cloud look render, 14 moments in 14 s of rendering: 8 notes. Plausible: flat pale bars with no 3D at 6 s, stacked
portal runs at 29 s and 60 s (Evgeni's "weird portals", found again), crowded ceiling at 37 s, a stray outline box at 42 s,
a broken-looking join at 47 s, low ground contrast at 56 s, the end sign covered by a ring at 60 s. Dead time and plain
transitions (found in round 1) are not seen at crop scale: the 3x3 overview and the crops find different things, so the
overview stays a later option. Still missed: the 6.53 s path bug, indicators. GD-art run on the PC: pending.

## Round 3: a 3D / structure sweep (2026-11-28, Evgeni: "shoot some levels and analyze and see issues in structures 3d")

`shots <level> --every 4 --max 12 --focus 3d` (a frame every 4 s, a prompt only about structure building and 3D dressing).
7 levels (Hellgate, its theme lab and auto part, GDLM 73, 76, 78, design themes), cloud look render, ~15 s each. Haiku
(one helper for all 21 sheets) flagged floating clusters, spike-on-box stacks, holders ending in mid-air, but said the 3D
faces are "too small to confirm" and missed the 5 faults seen by eye (bevels running into pillars, an up spike wedged into a
ceiling spike row, plain undesigned blocks, a spike in a ceiling notch, overlapping 3D faces). Findings + sheets went to the
deco thread (/mnt/project-files/visual_judge/3d_sweep/). Verdict: 3D faults need a geometry check on the objects we place;
the picture judge stays a second net. Not caught by a tool yet: 3D face overlapping another structure, hazard into hazard.

## The joint sheet (2026-11-28)

Evgeni: "maybe worth giving some connection/holding points without anything else to find the issues, some more zoomed
detailed bugs". Full frames hide small faults, so `node tools/joints.js <level> [--max 18] [--shapes]` finds the JOINTS from
the level's objects -- decogeom issues (a third of the crops at most), holders meeting a block's top or bottom edge, 1-2
block seams between structures, inner corners -- renders the level once (levelmap --clean), cuts an 8 x 5 block crop around
each with cyan brackets and a "col N · kind" label, and makes 3 x 3 sheets + prompt.txt in local/visual_judge/<level>_joints/.
Review with a Haiku helper, store with `visualjudge.js put <level> <answer.txt> --focus joints`; report.js shows a "Joints"
line and up to 5 notes by column (warnings, never a gate). Test `node tests/joints.js`.

First run, gdlm_holders (13 joints, ~24 s, 15 notes): lit top stripes that stop short of the block's corners (4 tiles),
white-outlined strips with a line on every inner edge (5 -- also decogeom BARE), a hollow rectangle and dark circles with no
hold, one small block with no holder. The full-frame review had found none of these. Open: crops in the level's own
render (GD art) on the PC; run it in typebuild --run beside the deco sheet; check whether "stripe short of the corner" is a
real fault or the design's highlight -- Evgeni: "this looks fine, the issues were with the 3d usually". So the prompt now says
the short lit stripe, dark round shapes and hollow background outlines are the look, not faults, and asks about the 3D faces
first; `--3d` keeps only the 3D kinds (3D issues, seams, inner corners, and `edge`: outer corners where the side and bottom
faces turn). gdlm_theme_hellgate --3d (17 crops, 34 s): 6 notes -- the side face of a big block meeting the next structure's
face with a step (cols 74, 76, 186: the same spots decogeom calls MERGE3D), a doubled depth strip in a 1-block gap (col 300),
a spike and a saw against a structure's 3D edge (cols 270, 286).

## The deco sheet (2026-11-28)

Evgeni: "do we do screenshots of deco on passes" -> "lets do 2 per section". `node tools/visualjudge.js shots <level> --sections`:
two frames per song section of a typebuild level (spec `sectionsInfo`), at 30% and 70% of it, no route drawn, one section per
sheet row, judged with the deco prompt (plain, same as the next section, contrast, mixed designs, floating, clash). The times
come from the speed portals, not the route, so a stale route still gets a sheet (shoot.js then runs a ghost camera: the
height framing is off). `typebuild.js --run` makes it after the deco pass and names the sheets in the report; `review
--sections` / `put ... --focus deco` stores the review as `knowledge/visual_judge/<level>_deco.json`; report.js shows it as
"Deco look" warnings, never a score. First run, GDLM 78 (6 sheets, cloud look render): Haiku flagged 36 s and 41 s backdrops
fighting the lane, 44 s plain, 29 s ceiling spikes hard to read. Its first try compared the two tiles of one section as "same":
the prompt now says a row is one section.

Open: **effects are not judged.** Stills can't show flow, sudden changes or pace (Evgeni: "those are hard to judge ... will
need to think how to express flow, sudden changes and pace ... slowly"). Ideas, not built: a short strip of frames per
transition, or measures from the trigger timeline (changes per bar, how sudden a colour / alpha change is, against the song's
energy).
