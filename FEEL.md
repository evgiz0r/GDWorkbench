# FEEL: speed, density and beat per section

Evgeni, 2026-11-27: "lets add to the orchestration of the level ability to decide on speed/feels of the level. if there
is a drop, it might be a bit faster for example, or more beatful. not to have fully symmetrical visuals/gameplay. the song
might have breaks or big speedups, which will play according gameplay (but not too far from the desired difficulty)".

So every level built from a song gets a **feel step** between the section plan and the gameplay. It is a general
pipeline rule, not one level's tweak (BUILDING.md section 0; knowledge/checklist.md "Feel per section").

```
song -> tools/sections.js (cuts, types) -> tools/songplan.js (mode per section) -> tools/feel.js (speed, density, beat,
shape, look per section, inside a difficulty budget) -> tools/planbuild.js (bricks, corridors, portals) -> make.js
```

## What the feel decides, per section

| field | what | from |
|---|---|---|
| `speed` | the speed portal: one step up for a heavy drop, a big jump in heaviness, or where the song's own speed plan (tools/impacts.js `speedPlan`) speeds up; one step down for one long calm break a level; at most ~35% of the level off its base speed going faster | song heaviness, impacts.js |
| `density`, `cps` | clicks a second against the tier's (Easy 1.6 ... Insane 2.3): break 0.82, groove 0.97, entry 1.0, build 1.06, drop 1.18, nudged by heaviness | GDLM 44 v12's vibes Evgeni okayed |
| `hitWeight`, `onHitTarget` | how hard the presses chase the song's hits: drop 1.6 ("more beatful"), build 1.25, break 0.6 (free) | his note |
| `shape` | the inside of the section: drop `front` (the punch first), build `rise`, break `dip`, others flat unless the one before was | the mains: sections are rarely flat |
| `look` | `intense` / `normal` / `calm` -> a theme kit variant by its energy, rotated so two sections with one feel do not share a look; intense sections become pulse zones | "not fully symmetrical visuals" |
| `windowMin` | the tier's tightest window (Easy 100 ms, Normal 90, Hard 70, Harder 55): the feel never tightens it | DIFFICULTY.md ladder |
| `cost` | density x the speed's cost; held in **0.75-1.2** of the level's target | the difficulty budget |

Not symmetrical: two sections in a row with the same speed and a density within 10% are pushed apart (the mains: a
median 21% step between neighbours, only 25% within 10%), the way the song says (a denser type goes up, a calmer one
down); when the budget blocks that way, only the shape changes. A drop never turns calmer to be different, a break never
denser.

Only where there is gameplay at that speed: our verified bricks are mostly 1x (2026-11-27: cube 66 at 1x / 11 at 2x;
ball 4, ufo 3, robot 3, spider 2 at 1x and none at 2x), so a ball / ufo / robot / spider section stays at the base speed;
ship / wave / swing are fly-path corridors at any speed (a denser flight gets shorter legs between its knots).

## Commands

- `node tools/feel.js <song> [--tier Normal] [--speed 1x] [--to s]` -- the table: per section its type, mode, speed, cps,
  hit weight, shape, look, cost and why.
- `node tools/feel.js <song> --to 75 --plan briefs/NN_x.plan.json --name "GDLM NN x" --out specs/NN_x.json --theme sunny`
  -- a whole tools/planbuild.js plan (with the outro; hits from the committed song notes when local/hits has none).
- `node tools/planbuild.js briefs/NN_x.plan.json` reads `section.feel`: bricks' floor of presses = 75% of the cps target,
  `hitWeight` into brickpick, the shape as two halves (rise 0.8 / 1.2, front 1.2 / 0.85, dip 1 / 0.8), fly-path legs.
- `node tools/feelstudy.js [--rows] [--write]` -- the mains measured (-> knowledge/feel_ref.json).
- Test: `node tests/feel.js`.
- Other builders: call `require("./feel.js").feel(sections, {song, tier, speed})` and read `s.feel`; brickpick's `pick` /
  `pickSection` take `hitWeight`; `pickSection` takes `targetCps` (= feel.cps).

## What the main levels do (tools/feelstudy.js, 21 mains, 180 song sections, 2026-11-27)

Each number is relative to the level's own mean, so tiers pool:

| section type | n | clicks/s (p25 / median / p75) | faster than the level | slower | on-beat share vs level |
|---|---|---|---|---|---|
| drop | 19 | 0.94 / 1.04 / 1.16 | 11% | 11% | -0.02 |
| build | 15 | 0.84 / 1.02 / 1.12 | 7% | 13% | +0.05 |
| entry | 97 | 0.88 / 1.00 / 1.11 | 12% | 2% | 0 |
| groove | 15 | 0.76 / 0.87 / 1.00 | 0% | 7% | -0.08 |
| break | 34 | 0.85 / 1.00 / 1.10 | 0% | 15% | +0.02 |

- **Speed follows the music** where a main uses speed changes at all: heaviness vs speed r = 0.50 in the six mains with
  speed portals through the level (Electrodynamix, Hexagon Force, ToE 2, Geometrical Dominator, Deadlocked, Fingerdash);
  0.26 over all. The heaviest quarter of sections is faster in 11%, the calmest slower in 13%.
- **Density barely follows the section type** in RobTop's levels (heaviness vs clicks r = 0.16), but **neighbours always
  differ**: a median 21% step in clicks a second. RobTop's levels are not flat, they just do not tie density to the music.
- **On the beat does not rise in drops** in the mains (r = 0.05): the mains sync loosely (SYNC.md). "More beatful drops" is
  Evgeni's taste on top of RobTop's habit, so it is a soft rule here, not a measured one.
- sections.js types most main sections "entry" (97 of 180): its typing is coarse; a better typer would sharpen this.

## Where the cuts fall: our split against the mains (tools/cutcompare.js, 2026-11-28)

Evgeni (2026-11-28): "lets take the main levels, just cutting. how would the orchestrators split the levels to sections vibe
and where exactly". `node tools/cutcompare.js [n ...] [--rows] [--page out.html]` runs songplan (sections.js cuts +
character) on each main's song and puts it beside where the real level changes: the game mode, speed, size, dual and
gravity (through a gravity portal only) the saved human route takes, and background colour changes that hold 2 s+. Streams
one line per level to local/cutcompare/results.jsonl (+ summary.txt); private page: https://claude.ai/artifact/QB6au2QuUhhywuTq8NfTCy.
19 mains (Hexagon Force, Geometrical Dominator, Dash have no clean saved route), cuts within 1 s:

| cutter | F1 | note |
|---|---|---|
| our free cuts (before) | 0.37 | no better than the same number of cuts evenly spaced (0.35) |
| a cut every 16 beats from the song's first beat | 0.44 | a dumb grid, the reference |
| **ours on the phrase grid (now)** | **0.43** | recall 0.41, precision 0.57 |

- **RobTop changes his level on 4-bar phrase starts**, counted from the song's first beat (j.t0): 39% of his mode / colour
  changes sit on beat 0 of an 8-beat phrase, and our cuts on 16-beat starts land on a real change 64% of the time, on
  other bars 38%, on 8-beat (half-phrase) starts 28%. So sections.js `cuts(music, end, {grid})` snaps every cut to the
  nearest 16-beat start, except a drop more than a bar from one (a song with a pickup: Hellgate's 12 s drop), which keeps
  its bar; songplan splits long sections on phrase starts too. `grid: false` = the old free cuts.
- Reading the phrase phase from the music (which of beats 0/4/8/12 the impacts favour) did worse than the song's first
  beat (0.38 vs 0.44); an oracle phase would give 0.52, so the phase is the next thing to read better.
- His portals sit about a beat early: real changes one beat before a phrase start outnumber one beat after it 37 to 10
  (the player is in the new mode as the phrase starts). A builder rule, not checked by a tool yet.
- **A big instrument change is a transition** (Evgeni 2026-11-29: "instrumental change, and a big one should usually be a
  transition in the level, between sections or subsections at some level"; Blast Processing 14 s, where the synths swell in
  and he goes to the wave). tools/sections.js `layers()` now gives each change its arrival `ta` (the first beat within 2 dB
  of the level the stem holds after it: BP's synths 13.9 s, where the old point sat mid-swell at 12.8 s), and in `cuts()` a
  layer change of 20+ dB is a cut candidate at `ta` that may sit 3.5 s from another cut (others keep 6 s). Knobs:
  `GDLM_LAYMIN` (20), `GDLM_LAYGAP` (3.5), `GDLM_LAYARR=0` = the old point. On the 21 mains: F1 0.45 either way (25 dB:
  0.44, 4.5 s: 0.44), Blast Processing 0.31 -> 0.39; it is a rule from the music, not fitted to him. Smaller layer changes
  stay in-section events (moments.js, now at `ta` too, so never before the music).
- **Gameplay changes in the same mode count too** (Evgeni 2026-11-29: "robtop doesnt always change modes, but something
  special happens (intense gameplay) introduction for something in the level, even with the same game mode"):
  realChanges also reads `new` (the route meets an orb / pad kind, saws, dash orbs or a teleport for the first time) and
  `play` (inputs + hazards passed per second over the next 4 s against the 4 s before: 2x up or down, by 1.2+ a second,
  6 s apart). On the 21 mains that adds 91 intensity steps and 51 introductions (433 -> 581 changes); precision goes
  0.56 -> 0.64 (many of our "missed" cuts sit on one of these), recall 0.43 -> 0.36, F1 0.44 either way. We cut 27% of
  the intensity steps and 25% of the introductions. Orange marks on the page; `GDLM_PLAYCHG=0` = the old reference.
- He changes something every 5.7 s on average (later mains every 4-5 s, the first six every 12-15 s); we cut every 6.9 s.
- Vibe: the real level does what our type says 63% of the time; entries are the best read (a real change at their start
  two times in three); breaks the worst (50%: his breaks are as dense as the rest, 1.01x). Mode picks match his 26% (fly vs
  ground 55%, chance): our modes are our design (cube under half, a flight per drop), not his.

## Results

**GDLM 76 golden feel, first cut** (Golden Haze 557117, 75 s, Normal, sunny kit; `node tools/feel.js 557117 --to 75 --tier
Normal --plan briefs/76_golden_feel.plan.json --name "GDLM 76 golden feel" --out specs/76_golden_feel.json --theme sunny`,
then planbuild + make, in the cloud with hits from the song notes). The plan: 11 sections, 3 speed changes (the two heavy
drops and the song's speed-up into 2x wave / ship; a 2x ball was kept at 1x for lack of bricks), costs 0.76-1.2 (mean 1.02),
median neighbour step 0.16, looks park / breeze / morning / golden by energy. The build: beatable (73 presses on the
solver's fewest-press route), but **not shippable**: tightest window 0 ms (ship / ufo stretches), 7 prejumps, and the cube
sections came out at 0.2-0.35 presses a second on that route against 1.4-2.0 targets (the planbuild cube bricks let the
fewest-press route skip; the human route was not measured: make was stopped by the cloud's 30 min limit after the solve,
before saving the route). make: solve + checks > 28 min for this 75 s, 6-mode level in the cloud. Not pushed as a level.
What it shows: the feel step plans as asked; whether a build follows it needs the realized-vs-target check below and
denser bricks per mode.

## Open

- The speed cost (2x 1.12, 3x 1.24 against 1x) is a guess: calibrate it with tools/balance.js's per-press costs on the
  mains' fast stretches.
- Density needs bricks: ball / ufo / robot / spider have 2-4 verified pieces at 1x, so their sections fall short of the
  cps target; the "Generate our own structures" work (BRICKGEN.md, sectiongen.js) is where that gets fixed. Section types
  (tools/sectiongen.js) could take `feel.cps` / `feel.speed` as their target.
- hellgate_build.js has its own `VIBE` table (break 1.7 ... drop 2.6): it could read feel.js instead.
- The upside-down cube (`cube-ud`) is planned by songplan but planbuild builds it upright.
- A check in score.js / judge.js: the realized clicks a second and on-hit share per section (on the human route) against the
  feel's targets. GDLM 76's first cut is the case that needs it.

## Drop sizes: the orchestrator ranks each drop (2026-11-29)

Evgeni: "some drops should be bigger than others in a way, decided by the orchestrator". `tools/songplan.js` gives every drop
section a `drop: {w, rise, heavy, loud, hit, size, rank}`. The weight is `tools/sections.js dropWeight`: 0.35 for the loudness jump into
it (2 bars after vs 2 before), 0.2 for how heavy and 0.2 for how loud it is (percentiles in the song), 0.15 for the impact at its start
and 0.1 for how late it comes. Rank: `main` is the top one (one per level), `big` is at least 0.75 of the main's weight, `small` is the rest.
`size` is the weight over the main's weight. A brief overrides it with `drops: {<section index>: "main" | "big" | "small"}`.

What follows from the rank:
- **feel.js:** only main and big drops step a speed faster. Density is 1 + 0.18 × (0.5 + size). hitWeight is 1.2 + 0.6 × size and onHit is 0.65 + 0.2 × size. Main and big drops look "intense"; small ones don't.
- **moments.js:** the main drop always gets the peak moment (size 1.3), a big drop gets the big set, and a small drop gets a normal moment.
- **typebuild:** carries `drop` into its parts.

Hellgate (557117, to 176 s): 5.2 s small (0.22), 34.3 s small (0.41), 68.6 s big (0.98), 96 s main, 137.2 s small (0.61).
Clubstep has one drop (main). 1086693 has 8 drops: the main is 147.9 s, the big one is 188.1 s. Test: `node tests/feel.js`.

## Build-ups between sections, and never early (2026-11-29)

Evgeni on Base After Base 27.3-31 s and Cycles 27.5 s: "transitions between sections ... the middle is some kind of noise or
trance of buildup", "those buildup sections are usually the transitions or some section", and "the hit doesnt have to hit the
portal itself, it could be an event in game".

- **What counts as a build-up:** `tools/sections.js bridges` finds them. A build-up is 1-2 bars much quieter than the bar before it (under 0.45x) and the bar after it (under 0.6x).
- **What RobTop does there:** in the mains, 21 of 24 build-ups have a real change from a bar before to 1 s after the start, and most of them land at the start.
- **What songplan does:** it cuts at the build-up's start and again at the hit that ends it. The stretch between becomes its own section of type `bridge`, which plays calm: density 0.75, look calm, the break rules for its mode. The section carries `bridge: [t0, t1]`.
- **The hit after it:** `tools/moments.js` gives the hit an in-game moment, whatever its strength.
- **Vibe check:** in tools/cutcompare.js a bridge agrees when there is a real change at its start or end. That holds for 0.88 of bridges, the best of any type.

**Never early.** Evgeni: "we usually want to have the effect after we visually see it ... even if happens slightly after the
event its much much better than before". `cuts` snaps a cut to a phrase start or a bar, but never to one more than 1 beat
(`o.early`) ahead of the music's change; it takes the next one at or after the change instead. F1 against RobTop goes
0.45 -> 0.43, because his portals often come about a beat early. His rule wins: it is about what feels right, not about
matching RobTop.

## One drop, not two (2026-11-29)

Evgeni on Stereo Madness: "ours is 1.7 sec wrong" -- our cut at 27.2 s, his change at 25.5 s. The loudness rises over two bars
(25.0 and 26.5 s); both read as drops, the later one is louder, so it won and the earlier was thrown out as too close. Now
two drop bars in a row are one drop at the FIRST bar (tools/sections.js `drops`): Stereo's cut is 25.7 s (0.2 s after his,
never early). All 21 mains: F1 0.42 -> 0.43 (Polargeist 0.11 -> 0.21, Time Machine 0.30 -> 0.35, Electrodynamix 0.54 ->
0.59; Clutterfunk 0.57 -> 0.50, Dominator 0.56 -> 0.52). Counting the phrase grid from the measured downbeat instead of the
first beat for every song hurts the odd ones; from the even ones only is kept (see "Drum fills, and the grid" below).

## His notes on the cut compare page (2026-11-29)

Each row of "our times vs his times" has a note box, and 📍 note here adds one at the song's current time. They save as typed
to the page's db collection `cutnotes` (doc `<level n>_<tenths of a second>`: {k, n, name, t, kind ours | his | at, note, at}),
and 📨 sends what is new since `cutsend/last`. Answer one with ArtifactData `update` on that doc: `reply`, `state: "seen"`,
`replyAt` (ISO); the page shows "Claude (seen): ..." under the note. Test: `node tests/cutcompare_notes.js <built page>`.

## Drum fills, and the grid from the first bar (2026-11-29)

Evgeni on Polargeist: "the drums on 78%, we dont get that info at all in the splitting? or the drums in 19 seconds?" --
"these high drum or something else must be accounted somehow".
- **The 78% drums (68.7 s)** were heard (a drop) but snapped half a bar late (69.4 s): the phrase grid counted from the
  song's first beat, and Polargeist's first bar starts 2 beats in. `sections.js barZero` now counts from the first bar when
  the measured downbeat is even (Stereo Madness, Polargeist, Clubstep); odd downbeats still look mis-read and stay on t0.
  And a run of drop bars is placed on the bar with the biggest one-bar step (a sharp step also lifts the bar before it).
  21 mains: F1 0.43 -> 0.45, Polargeist 0.21 -> 0.38.
- **Drum fills** (`sections.js fills(music, P)`): 3+ mid / high onsets in one beat, at least twice the rate of the 4 beats
  before plus one, merged under 2 beats apart. Polargeist: 17, incl. 18.9 s and 67.7 s. `songplan` returns them as `fills`.
- **RobTop does not change his level on a fill**: of 235 fills over the 21 mains, 41% sit within 1 s of a real change,
  chance 47% (`tools/cutcompare.js` fillNear / chanceNear; also with 5+ hits or a 4x burst). So fills are not cuts.
  `moments.plan` gives the first fill of each section a small in-game event (size 0.7, `fill: true`) where no other moment
  is within 1.5 s; brief `"moments": {fills: false}` turns it off, `fillSize` sizes it. The cut-compare page shows them as ♪.
- Open: whether a fill should change the gameplay itself (a quick burst of clicks) rather than only the deco.

## Reading the sound, not only the hits (2026-11-29)

Evgeni: Dry Out ~53 s "there is a transition but we dont mark it"; Base After Base 57 s "there are drums ... we have
nothing"; and on how to judge it: "neither robtop or me are perfect, but these are the general vibes" -- the rules come
from the music, RobTop's levels and his marks are a loose check, never the truth to fit.
- The song notes now carry `env` (tools/impacts.js `--env <dir>`, numbers only): the sound per band (low / mid / high /
  top) every 0.1 s, in dB over the song's own median. Onsets miss what smears: a roll or a riser, a bass drop-out.
- **Contrast** (`sections.js contrastOf`): how different the 3.3 s after a moment are from the 3.3 s before (loudness,
  heaviness, onset rate and sound per band), over the song's median. Every cut candidate's rank adds it, so a quiet turn into
  another texture beats a loud entry where nothing changes. Dry Out: 54.7 s (mids out, bass in) is 3x the median, the loud
  entry at 59.6 s 0.7x -- the cut moved 53.0 -> 54.7 s (his ship: 54.4 s).
- **Risers** (`fills`, kind "riser"): 0.3 s+ where high + top sit 4 dB over their last 4 beats while the low end sits 6 dB
  under its own. Base After Base 57.0-57.7 s (low -18 dB, top +8); 13 in all 22 mains, so it stays rare. They get the
  small in-game moment fills get.
- Loose check on the 21 mains: F1 0.45 -> 0.43 (Dry Out 0.32 -> 0.44); not tuned to move it.
- The custom songs (Hellgate 343707, 1086693, 1175526, 557117) got `env` on the PC (PR 125). A new song: `node tools/impacts.js --env local/songs/<id>.mp3 --key custom_<id>` (or `--commit` writes it with everything else).

## Bass steps, build-ups and the level's end (2026-11-29)

Evgeni: ToE2 "11 seconds big drop", Deadlocked "14s big drop" and 42.7 s (we cut 1.8 s late), Fingerdash 32-35 s "a buildup
for a drop ... faster and faster ... then releases the tension", xStep "7 seconds big transition", Dominator's plan ending
before the level does. Causes and the general fixes (all from `env`, the sound per band):
- **The bar loudness reads a drop a bar or two off the note.** ToE2's drop sat at 7.3 s, where the build starts; the bass
  lands at 9.8 s. Deadlocked's sat at 44.5 s; the bass dropped out at 42.7 s. `sections.js landings()`: where the low
  band's next bar is 8+ dB over its bar before (and at or over the song median), or 10+ dB under it from near the median.
  `drops()` moves a drop onto the nearest one from 2 bars before it to 3 s after (a drop-out only before); a landing with
  no drop near it is a drop of its own; a moved drop keeps its beat (no bar snap: it is note-accurate). 22 mains: 25 steps.
- **Build-ups** (`sections.js builds()`): the 2 bars before a strong drop that wind up -- onsets speed up 1.3x, a riser
  (top +4 dB), the bass pulled 8+ dB out while the top holds, both part way (bass dB / 8 + top dB / 4 >= 1: Time Machine
  80-82 s, "this speeding up effect with release into the drop"), or a bass landing after it. songplan makes each its own
  short `build` section ending on the drop (Fingerdash 30.0-34.3 s, Time Machine 78.5-82.3 s; 42 builds in the 22 mains).
- **A bridge never moves a cut another bridge placed** (xStep: the 7.4 s change was moved on to 11.1 s by the next one).
  xStep's alternating loud / quiet bars still make 1.8 s sections there: open.
- `songplan` `exactEnd` (cutcompare uses it): a fixed-length level's last section runs to its end, not to the nearest cut.
- Loose check, 21 mains: F1 0.43 -> 0.44. Open: Blast Processing 14 s (no step in any band or in a finer timbre /
  chroma novelty read; a change the reading can't see yet).

## Instrument layers (Demucs stems, 2026-11-29)

Evgeni: "do you have layers of instruments per music?" -- and Blast Processing 14 s ("music completely changes") showed in
no band. The PC thread split every song with Demucs (tools/stems.js, PR 149: drums / bass / vocals / other, numbers only).
- `sections.js layers()`: one stem's 2 bars after 12+ dB over or under its 2 bars before, the louder side audible; 2 bars so
  a bar-by-bar alternating bass (Hexagon Force) cancels out. It reads what the bands could not: Blast Processing 12.8 s (the
  synths swell in to full by 14 s), xStep 7.4 s (drums in), Deadlocked 15.1 / 42.3 s (vocals out), Fingerdash 34.2 s.
- They rank as cut candidates (like an entry); one that is not a cut becomes an in-section event (`songplan` `layers`,
  `moments.js` size 0.85, one a section), so a change 3 s after a drop is played, not lost to the 5-6 s gap. The cut
  compare page marks them ▲ / ▼.
- Loose F1 on the 21 mains unchanged (0.44): RobTop does not change his level on most layer changes either.

## Hand-off: the song splitter (2026-11-29, end of the "split songs at real transitions" thread)

Where it stands (all on main, PRs 149-163): cuts in tools/sections.js `cuts()` from drops, impacts, contrast, bass steps,
build-ups, drum fills (events, not cuts) and Demucs instrument layers; a 20+ dB layer change is a cut at its arrival `ta`
(may sit 3.5 s from another cut); cuts snap onto 4-bar phrases, never well before the music. The reference
(tools/cutcompare.js) counts RobTop's mode / speed / gravity / size / dual / background changes and, since PR 156, his
in-mode gameplay changes (orange on the page: intensity steps -- presses + 0.5 hazards a second, 2x over 4 s windows --
and first appearances of an orb / pad / saw kind; `GDLM_PLAYCHG=0` off). Numbers: 21 mains F1 0.45 (recall 0.37,
precision 0.63; a real change every 3.6 s, ours every 6.1 s; baselines even 0.41, every 4 bars 0.47). Page
https://claude.ai/artifact/QB6au2QuUhhywuTq8NfTCy (each song folds), rebuilt with
`node tools/cutcompare.js --page <out.html>` (~25 s in the cloud with GD_LEVELS set) then republished.
His rule throughout: the music decides; RobTop's levels and his marks are a loose check, never fitted to.

Open:
- **xStep's alternating short sections**: RobTop switches every few seconds there; our 6 s gap and phrase snap give one
  long section. Likely a "subsection" level (a cut inside a section that changes the gameplay, not the mode) -- the big
  layer rule above is the first step; xStep needs reading per bar (what alternates in its stems / bands).
- **In-mode change matching**: the orange changes are counted as real changes but our plan has no subsection output to
  match them with; songplan could mark subsections (layer arrivals, bass steps) and the builder change density / a new
  element there. Thresholds (2x, 1.2/s, 6 s apart) set by eye on a few mains, not checked against his notes.
- **Stems usage**: layers() reads only big 2-bar level changes per stem (12 dB, arrival within 2 dB). Not used yet: which
  instrument leads (for the section's look / mode), vocals-only stretches (Fingerdash alternates vocals every ~4 s: that
  should stay events, not cuts -- check the 20 dB rule there), and the stems for songs without notes (104 songs have them,
  PR 149). Weak arrows on the page (12-20 dB) are still drawn; he said some "dont feel like events": a next step is to
  rank them by contrastOf() and draw only the strong ones.
- **The user marks the cuts himself now** (INTAKE.md, 2026-11-30): every new level asks him first on the intake page; his marks win (`marksOnly`), ours stay a grey suggestion and the fallback.
- **Hellgate on the page** (Evgeni 2026-11-30): `cutcompare.js --page` puts Hellgate first, our split of his song against his
  marks by ear (knowledge/song_notes/hellgate_marks.json, `compareMarks()`): 11 marks, recall 0.55, precision 0.16 (38 cuts
  over 231 s; his marks are only the big turns, and none after 189 s). Missed: 13.5 s (our cut 16.0), 53 / 94 / 162 / 189 s
  sit 1.2-1.9 s off. No song player there yet: the mp3 is only on his PC (AppData), not in a connected folder.
- **His Hellgate marks v2** (Evgeni 2026-11-30, by ear, with kinds: event / transition / change / release / build / break /
  outro; knowledge/song_notes/hellgate_marks.json, v1 kept inside): our split hits 10 of his 13 cut-worthy marks within 1 s
  (F1 0.39, was 0.24 on v1). Missed: the break at 67 s (ours 69), 94 s (ours 95.4) and the "purer" change at 150 s. Precision is
  low (0.26) because we chop long stretches he hears as ONE part -- the 28-41 build-up into 4, the 67-88 break into 4, the outro
  into 6 -- open: split long sections as sub-sections of one part, not as new parts. Events (his 2 s boom) are moments, not cuts:
  `cutcompare.js marksAsChanges`. **Big hits**: moments.js `boomAt` / "big booms anywhere" + typebuild `boomLead`
  (DESIGN_RULES.md); the page draws them as ✸.
- **RobTop's colour changes as the tell** (Evgeni 2026-11-30: "a good tell in robtop, where he thinks are transition is the color
  changes"). The lasting background colour changes were already in the real changes (cutcompare realChanges, "bg colour"); now
  each row also scores them alone (`score.colour`, summary `colourF1`). Over the 19 mains' 155 colour changes: our cuts hit
  0.43 of them, 0.26 of our cuts sit on one (F1 0.33); a plain 4-bar phrase grid does as well (0.36), and none of the knobs
  move it (snap 4-16 beats, early 0-4, no grid, no landings, no layers: 0.315-0.333). Why: he changes colour about once a
  phrase (median gap 0.9 phrases, ~6 s), a third of them on a phrase start, half on a bar, 42% within 0.5 s of a strong hit
  (25% by chance) -- colour marks his sub-sections, more often than he changes mode (only 51 of 142 mode changes come with
  one). So for OUR levels: a colour change at every cut, sub-sections included, is what RobTop does.

