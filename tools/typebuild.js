// node tools/typebuild.js <briefs/NN_name.types.json> [--run] [--align-passes N (0 = keep the first build, portals as they land)] [--dry] [--seeds 9] [--min-seeds 6] [--jobs N: check a section's seeds N at a time] [--map]  -- a level built from SECTION TYPES, not the lego
//   --run = the whole flow, one command: plan -> sections -> layout -> make (solve + deco) -> judge report
//   --fresh = ignore the journal of a stopped run (local/typebuild_resume/; the same command again resumes from its accepted sections)
//   --section 3[,5] [--seed N] = rebuild ONLY those sections (the report's sN), every other one pinned to the last build's seed;
//     the default way to change a built level (short Hellgate, one section: 3.8 min against 16.7 for the whole; PERF.md)
//
// Evgeni (2026-11-27): "lets generate a new level, 1 minute, using all our generation knowlege. lets use the generation of
// sections for now, not the lego itself we strip levels. using the latest deco, which changes across levels. no pulses or
// too flashy effects". So every section is generated fresh from its type's concept (tools/sectiongen.js,
// knowledge/section_types.md) at the song section's length, speed and tier; nothing comes from a mined brick.
// The pipeline (BUILDING.md section 0b):
//   song -> sections cut at its transitions and typed (tools/songplan.js, tools/sections.js)
//        -> feel per section: speed, density, shape (tools/feel.js)
//        -> a section type per section (its mode + the song section's kind, never the same type twice in a row; the brief
//           may name one) -> generated at that length (cols = seconds x blocks a second at its speed, motifs on the beat)
//           and tier (break easy, entry/groove normal, build/drop hard), several seeds each, the first one that solves
//           alone (tools/layoutcheck.js) and has the most presses wins
//        -> joined (lib/scenejoin.js: floors and ceilings ramp to each other), a portal WALL where the mode or speed
//           changes (portals stacked across the whole gap, so no path goes around them), up on blocks from the start
//           (the entrance type's ramp), the auto outro + the signature after the end
//        -> the deco: one design theme per look (tools/designthemes.js via the structure deco pass, tools/structdeco.js),
//           2-3 looks a level that change with the song's vibe, one indicator style for the level; no pulses (spec
//           "modern" off, no pulseZones)
//        -> specs/NN_name.json -> node tools/make.js (solve, deco, indicators, outro, signature).
// Brief (briefs/76_*.types.json):
// { "name": "GDLM 76 ...", "desc": "...", "out": "specs/76_x.json", "song": 1086693, "to": 61, "tier": "Normal", "seed": 7,
//   "looks": {"calm": "void", "drop": "hellgate", "break": "frost"},     // look name -> design theme (or an inline theme)
//   "sections": [{"type": "entrance", "look": "calm", "mode": "cube"}, ...]   // optional per section (by order); any left
//   "indicator": "spark" }                                                     // out comes from the rules below
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..");
const GR = require("./genrating.js"), OU = require("./outside.js"), SG = require("./sectiongen.js"), LS = require("./layoutsections.js"), SJ = require("../lib/scenejoin.js");
const APRON = 3, HAZ = new Set(["^", "v", "o", "q", "s", "i", "j", "m", "n"]);   // i j m n: small / mounted spikes (2026-12-01: the apron missed them -- a spike where the robot came in, TowerOfSkill v23 floor 2)
//   // hazard letters of the section maps (tools/layoutsections.js)
// RAW_PLAN: the modes whose seed candidates are checked as candidates (z.noNatural: the planned presses as the route when they
// clear, windows on the route's own later inputs; the chosen seed in full). null = every mode (2026-11-30: ~0.5 s a ship /
// wave candidate, was 35 / 18 s; tools/planroute.js)
const EXIT_AIM = new Set(["fly"]), RAW_PLAN = null;
// TALL CANDIDATES (Evgeni 2026-11-30, the seams): the pool's seeds past the first 10 are generated TALL_ROWS high for the types
// that stay sound there (planned way in and out measured: staircase / opencube / ball / spider reach rows 7-12 at 14, 1-5 at
// their default), so a section can meet a previous one that leaves high; the ship's planner dies at 14 rows (7 of 8), the wave
// always leaves on the ground, so neither is made taller
// brief.sections[i].rows / rowsB: the generated piece's rows for that half (Evgeni 2026-12-12 on GDLM 113's wave: "no longer holds,
// no longer releases, no change of heights" -- at the default rows the wave zigzags in one band; 16+ rows let wavePlan move its band
// and fly long legs)
const rowsOf = s => { const bs = (BRIEF_SECS || [])[s.i] || {}; return s.sub ? bs.rowsB : bs.rows; };
let BRIEF_SECS = null;
const TALL_OK = new Set(["staircase", "opencube", "ball", "my-mwz7nxue"]), TALL_ROWS = 14;   // modes whose seed candidates are checked without the natural plan (see THE WINNER IN FULL)
const BPS = { "0.5x": 8.372, "1x": 10.386, "2x": 12.914, "3x": 15.6, "4x": 19.2 };   // blocks a second (planbuild.js)
const PORTAL = { cube: "cube portal", ship: "ship portal", wave: "wave portal", ufo: "ufo portal", ball: "ball portal", swing: "swing portal", robot: "robot portal", spider: "spider portal" };
const SPEEDN = { "0.5x": "0.5x speed", "1x": "1x speed", "2x": "2x speed", "3x": "3x speed", "4x": "4x speed" };
const FLY = new Set(["ship", "wave", "swing", "ufo"]);
// which types a mode can take, by the song section's kind (first = preferred); cube-ud = a cube type with its gravity pair
const TYPES = {
  cube: { break: ["staircase", "opencube", "my-mwz1637w"], build: ["my-mwz1637w", "staircase", "closecube"], groove: ["closecube", "opencube", "staircase"],
    entry: ["opencube", "my-mwz2haf0", "closecube"], drop: ["closecube", "my-mwz1637w", "my-mwz2haf0"] },
  "cube-ud": { any: ["closecube", "my-mwz1637w"] },
  // smooth corridors first (Evgeni 2026-12-12: "lets do the flying smooth thingy"; tools/smoothship.js / smoothfly.js, curved
  // deco walls with hidden saws as their hitbox); brief / env "smooth": false or GDLM_SMOOTH=0 = the block corridors as before
  ship: { drop: ["smoothship", "fly", "my-mwz1s7po"], any: ["smoothship", "my-mwz1s7po", "fly"] }, wave: { any: ["wave"] }, ufo: { any: ["flappy"] }, ball: { any: ["ball", "my-mwz8kaem"] }, spider: { any: ["my-mwz7nxue"] }, robot: { any: ["my-mwzejbmf"] },
  swing: { any: ["smoothswing", "my-mwz1890c"] },
};
// CLICK BY CLICK IS THE DEFAULT for the ground modes (Evgeni 2026-12-12: "yes lets try the new generators, they were better a
// bit"): a cube / ball / robot / spider section the brief gives no type is built one click at a time (tools/stepgen.js), every
// orb, gravity flip and portal placed on the route as it goes. Flying modes keep their corridors and gravity gates (his 12-09
// verdict on the click-by-click UFO), and an upside-down cube (cube-ud) keeps its old types. A type named in the brief wins.
// brief.clickByClick: false = the old plan-then-fit types (TYPES above) for every mode.
const STEP_TYPES = { cube: "stepcube", ball: "stepball", robot: "steprobot", spider: "stepspider" };
// cube-ud (Evgeni 2026-12-14 on Hellgate 1:30: "the cube bit too hard again with those jumps into 1 gap timings" -- its old board
// type my-mwz1637w stands 1-wide pillars in the pits): the click-by-click cube with its gravity play turned up (design.grav 0.5:
// blue / green orbs and portals placed on the route), so upside down comes from the route, not from a pillar maze
const stepTypeOf = (brief, mode, ud) => brief.clickByClick === false || ud ? null : mode === "cube-ud" ? "stepcube" : STEP_TYPES[mode] || null;
const SMOOTH_TYPES = new Set(["smoothship", "smoothswing"]);
// THE SEED POOL FOR CLICK-BY-CLICK TYPES (2026-12-13, the 5-floor tower timing run: floor 2's pools took 779 s of its 1151 s):
// a stepgen piece costs 10-18 s (its clicks placed by the real physics; no cheap draft), and it is built to its tier and its
// entry as it goes, so 6 seeds rank the seams as well as 16 did. brief.seedPool / GDLM_STEPPOOL override
const ALIGN_TOL_ENV = process.env.GDLM_ALIGNTOL;
const STEP_POOL = +(process.env.GDLM_STEPPOOL || 6);
// the generators' presses a second run under the ~2 cps the levels need (Evgeni: "not so sparse"; the first GDLM 76 pass at
// easy/normal/hard gave 0.9-1.4 cps, every section Easy), so each kind asks a step more of its type's pace
// deliberate blockers (sectiongen opts.blockers): the share of a piece's press gaps that get a hazard against a spammed tap or
// a held press, rising with the tier (Evgeni 2026-11-30); brief / section key `blockers` overrides
const BLOCK_SHARE = { easy: 0, normal: 0.15, hard: 0.3, harder: 0.45, insane: 0.6, extreme: 0.7 };
// quick flips (sectiongen opts.quickFlip, the orb piece): a blue / green orb's flip lands a column later, so the press must be
// let go at once (Evgeni 2026-11-30: a short release window is a known difficulty spike); hard+ only, rising with the tier
const QUICK_FLIP = { hard: 0.25, harder: 0.45, insane: 0.6, extreme: 0.75 };
// ORB CLICKS (Evgeni 2026-12-02: "the no orb play is really felt"; "any click could be orb, or a click in the air for some kind
// of orb"; "start with yellow and then blue"): sectiongen opts.orbs = orb clicks asked per 10 columns, opts.orbKinds the kinds.
// Rated 2.0-2.1 levels have 25 / 28 / 54 / 69 orbs + pads a minute at Easy / Normal / Hard / Harder (knowledge/levels/variety.md);
// our levels had 0. These ask about half of that as orbs; a piece takes what clears with every orb needed. brief / section `orbs`
const ORB_RATE = { easy: 0.2, normal: 0.3, hard: 0.45, harder: 0.55, insane: 0.6, extreme: 0.6 }, ORB_KINDS_T = t => t === "easy" ? ["Y"] : ["Y", "B"];
const TIER_OF = { bridge: "normal", break: "normal", entry: "hard", groove: "hard", build: "harder", drop: "harder" };
// calm effects only (Evgeni: "no pulses or too flashy effects"), a different one each section by its kind, so sections differ
// in effects as well as colour and pace ("i want veriaty between sections, in colors/pacing/effects. keeping the same vibe")
// no "chase" (Evgeni on Hellgate v13 at 46 s: "blocks are breaking, by design?" -- its rows of lights at block height toggling on
// the half beats read as the play blocks breaking)
// no "screenFrame" (Evgeni 2026-12-21 on Hellgate 1:34 v24: "same for the \"camera\" deco"): a frame riding the screen is never picked
const FX_OF = { break: ["clouds", "none"], entry: ["clouds", "none"], groove: ["clouds", "none"], build: ["clouds", "none"], drop: ["none"] };
const LOOK_OF = { bridge: "break", break: "break", drop: "drop", build: "drop" };   // else the level's first look ("calm")

const tilesOf = map => LS.tiles({ map });
// a ship / wave corridor floating over open ground is flown UNDER along the ground (GDLM 78 at 6.5 s: the ship rode the
// ground under the "flying on the grounds" corridor, its own check took 0 presses; Evgeni: "the wrong path"): every column
// whose lowest cell is a corridor floor (an open run of 2+ rows over it, something over that) is filled down to the ground
const SOLIDC = /[#^vosqij\/\\7r]/;
// lazy slides blocked by construction (Evgeni on GDLM 78 v9/v10: the ship "could slide ... holding or releasing completely
// skipping a lot of gameplay"; every ship seed of v10 slid): a slide's path runs 1.3+ rows off the route somewhere; a spike
// there (hanging for a held slide that rides the roof, standing for a let-go one) kills the slide and not the route. Put in the
// middle of the slide's off-route stretch, in an empty cell; kept only if the section still solves with fewer skipped presses.
// SPIKES INTO A PLATFORM (Evgeni on Hellgate v13 at 15.2 s: "spikes poining directly into another platform. they do block
// something but such strucuring is slightly akwward in open spaces"): a spike whose tip faces a block with at most one empty
// row between them. Cells [c, r] (r up from the ground) of the map's ^ / v that do.
const SPAM_S = 0.4;
const STOP_GOOD = 0, GOOD_SCORE = 60;   // the early stop, off by default: on the short Hellgate (2026-12-01) --stop-good 3 checked 163 seeds vs 171 (the pool already stops at 6-9 a section), so it saves ~5%; brief.stopGood / --stop-good N turn it on
// EDGE_S 0.3 (was 0.5) and maxEdge 0.4 (was 0.7) below (Evgeni 2026-12-05 on GDLM 110, g110: "each section somewhat ends in a jump
// or close"; tails of 0.3-1.2 s before joins, heads up to 0.8 s after)
// END_TAIL_S: the LAST section's empty end (2026-12-13, Hellgate v11: 2.8 s with no press at the level's end -- only a brief's
// maxTail capped it, so the last section's seed was never scored on its tail): the default cap, ranked like dead time; the
// ending (end sign, outro) comes after it. brief.maxTail wins; brief.endTail: false = no cap
const END_TAIL_S = 1.0;
const EDGE_S = 0.3, JOIN_GAP_S = 1.2;   // 1.2 (was 1.4, 2026-11-30 "transitions still feel long"): the mains' p97 input gap is 1.37 s
const GS = require("./genscore.js"), GC = require("./gencache.js");
// WOULD-BE PATCHES ARE A SEED'S FAULT, NOT A FIX'S JOB (Evgeni 2026-12-01: "the fixing ... adds a lot of quirks and inconsistent",
// "generating something good ... without just generating tons and throwing"): the post-build fixers' finders (dead ends,
// unplanned landings, spikes on nothing, confusing drops, no flat ground before an inner portal: tools/needs.js) run on each
// solved seed alone (~0.1-0.3 s, kept with its check), NEED_PEN a finding, so the seed picked needs no patch. brief.needs: false = off.
const NEED_PEN = 80;
// LEGO DOORS, STRICT (Evgeni 2026-12-12 on RainbowRoad v14: "just fix those joins before anything if its doesnt lego just fix
// the generators. no patches. any generator bug we regenerate"): every seed is generated to come in at the exact row the
// section before leaves at (no random third, no +-1 jitter), a ground piece that comes in lower is raised whole onto a solid
// base to meet it (lib/combo.js raise, up to DOOR_RAISE rows), a flying piece is aimed out at the next section's way in on
// every seed, a seed that still misses its door by more than DOOR_MISS rows is THROWN (score -1000, never ramped), and the
// join check no longer takes pieces out round a death point (that section is regenerated instead). brief.doors: false = the
// old matched seams.
const DOOR_RAISE = 6, DOOR_MISS = 1, GROUND_DOOR = /^(cube|cube-ud|robot|ball|spider)$/;
const PRE_ROUNDS = 16;   // the parallel pre-pass asks again until no seed needs a new piece; this only stops a runaway
const RUN_PLAN = new Set(["smoothship", "smoothswing"]);   // pieces whose flight is planned from the run-up in front (runUp, g184)
let RUNX = null;   // that run-up while such a piece is made again
const N_ = require("./needs.js");
// the mode name at each section gate (brief "gateSigns": true | {first: true, speed: false}): one sign where the mode (or its
// gravity) changes, t = the section's start in level seconds; tools/scenes/typefx.js hangs them with tools/levelsigns.js
const MODE_NAME = { cube: "Cube", ship: "Ship", ball: "Ball", ufo: "UFO", wave: "Wave", robot: "Robot", spider: "Spider", swing: "Swing" };
function gateSignsOf(parts, P, o) {
  o = o === true ? {} : o || {}; const out = []; let last = null;
  for (const p of parts) {
    const m = String(p.mode || "cube").replace(/-ud$/, ""), ud = !!p.ud || /-ud$/.test(String(p.mode || "")), key = m + (ud ? "-ud" : "") + "@" + parseFloat(p.speed || 1);
    if (key === last) continue; const first = last == null; last = key;
    if (first && o.first !== true) continue;   // the first section has no gate (o.first: true = a sign at the start too)
    const sub = [ud ? "upside down" : "", o.speed !== false && p.speed && parseFloat(p.speed) !== 1 ? parseFloat(p.speed) + "x speed" : ""].filter(Boolean).join(", ");
    out.push({ t: +Math.max(0.5, (p.b0 - 1) * P).toFixed(2), text: MODE_NAME[m] || m, ...(sub ? { sub } : {}), y: (p.floor + 1.5) * 30 });
  }
  return out;
}

function edgeGaps(inputs, w, bps) {   // seconds with no input from the section's start to its first press, from its last input to its end
  const cs = (inputs || []).flat(); if (!cs.length) return { head: w / bps, tail: w / bps };
  return { head: Math.max(0, Math.min(...cs)) / bps, tail: Math.max(0, w - Math.max(...cs)) / bps };
}
function spamOf(inputs, bps) {   // chains of 3 presses within SPAM_S s in a section's route ([press col, release col] pairs)
  const t = (inputs || []).map(q => q[0] / bps).sort((a, b) => a - b); let n = 0;
  for (let i = 0; i + 2 < t.length; i++) if (t[i + 2] - t[i] < SPAM_S) { n++; i += 2; }
  return n;
}
function facingSpikes(map) {
  const H = map.length, at = (c, r) => r < 0 || r >= H ? "." : map[H - 1 - r][c], solid = ch => "#/\\7".includes(ch), out = [];
  for (let r = 0; r < H; r++) for (let c = 0; c < map[0].length; c++) { const ch = at(c, r), d = ch === "^" && r > 0 ? 1 : ch === "v" ? -1 : 0; if (!d) continue;   // a floor spike under a low ceiling is a tunnel, not open space
    if (solid(at(c, r + d)) || (at(c, r + d) === "." && solid(at(c, r + 2 * d)))) out.push([c, r]); }
  return out;
}
// minOff: how far off the route (units, cell centre) the blocker sits -- by tier (Evgeni 2026-12-01: "if i just slide on the
// wall i die"): a player brushing the wall near his flight lives (sectiongen WALL_M + 30); cells carry their distance (layoutcheck)
const SLIDE_OFF = { easy: 75, normal: 75, hard: 75, harder: 75, insane: 52, extreme: 40 };
// (moved to tools/sectiongen.js 2026-12-05: the generator blocks its own slides, closeSlides)
const blockSlide = (...a) => require("./sectiongen.js").blockSlide(...a);
function closeBelow(map) {
  const H = map.length, W = map[0].length, g = map.map(l => [...l]), at = (c, r) => SOLIDC.test(g[H - 1 - r][c]);
  for (let c = 0; c < W; c++) { let r0 = -1; for (let r = 0; r < H; r++) if (at(c, r)) { r0 = r; break; }
    if (r0 <= 0) continue; let r1 = -1; for (let r = r0 + 1; r < H; r++) if (at(c, r)) { r1 = r; break; }
    // the floor's run of cells, then the open run over it
    let top = r0; while (top + 1 < H && at(c, top + 1)) top++;
    let nxt = -1; for (let r = top + 1; r < H; r++) if (at(c, r)) { nxt = r; break; }
    if (r1 < 0 || nxt < 0 || nxt - top - 1 < 2) continue;
    for (let r = 0; r < r0; r++) if (g[H - 1 - r][c] === ".") g[H - 1 - r][c] = "#"; }
  return g.map(l => l.join("")); }
// a join with room around its portal (the judge's "abrupt switch": the mains keep ~0.37 s quiet before a mode change and
// ~0.48 s after): lib/scenejoin.js's ramp with its first column held LEAD more columns and its last one TAIL more
const STEP = { easy: "normal", normal: "hard", hard: "harder", harder: "insane", insane: "extreme", extreme: "extreme" };   // insane added 2026-12-01 (it stepped to undefined)
// TYPES THAT PLAY HARDER THAN THEIR TIER (Evgeni 2026-11-30: "stairpath is a bit underated in difficulty"): its hops land on
// 1-wide blocks, which the difficulty model does not count yet, so it is built a tier under the section's
// cube types too thin for the upper tiers (Evgeni 2026-11-30 on TowerOfSkill: "we should limit what we generate as we go higher,
// some cube generators are way too easy"; tools/gencps.js, 6 seeds: closecube 0.9 and staircase 1.1-1.2 inputs/s at hard,
// insane and extreme alike, against opencube 1.4-1.6 and my-mwz1637w / my-mwz2haf0 1.5-1.7): not picked above this tier
const TYPE_MAX_TIER = { closecube: "hard", staircase: "hard" };
const DOWN = { easy: "easy", normal: "easy", hard: "normal", harder: "hard", extreme: "harder", insane: "harder", demon: "insane" }, TYPE_EASE = { "my-mwz1637w": 1 };
// brief.maxTier ("normal"): no section above it, no step past it (Evgeni 2026-11-29: "an easy/normal layout full hellgate")
const TRANK = { easy: 0, normal: 1, hard: 2, harder: 3, insane: 4, extreme: 5 }; let TIER_CAP = null;
const capT = t => TIER_CAP && TRANK[t] > TRANK[TIER_CAP] ? TIER_CAP : t;
// the presses a second a section should reach at its tier (rated levels: about 2 a second; the user: "not so sparse")
// and a ceiling (Evgeni on GDLM 78 v10: the wave "too cps heavy compared to the rest ... the balance is wierd"): a seed over
// CPS_CEIL x its tier's floor (a wave click weighing 1.3, a swing click 1.15, as the judge's "busy section") is scored down
const CPS_CEIL = 1.4, CPS_W = { wave: 1.3, swing: 1.15 };
const { MIN_PPS, WAVE_TIER, floorOf } = require("./partpace.js"), WAVE_GAP = 7;   // presses a second a part needs, by tier and mode
// SHIP_TIER (Evgeni 2026-12-01 on TowerOfSkill v20: "the last ship in the tower is too hard"; tools/secbalance.js had it at 5x the
// level's median cost a second, the hardest section of the level): a ship asked at extreme is generated at insane, like the fast
// flying modes one tier down
const SHIP_TIER = { extreme: "insane" };
// a section played upside down outside the click-flip modes (ball / spider / swing flip on every press): built one tier down
const isReverse = s => !!(s && (s.mode === "cube-ud" || (s.ud && !CLICKFLIP.has(s.mode))));
// MIN_PPS (tools/partpace.js; Evgeni 2026-12-01 on TowerOfSkill v19: "some sections have almost no clicks" -- 2 presses in 2.8-3.6 s, 0.55-0.72 a
// second, at hard to insane): the fewest presses a second a section's solve may need for its tier; under it a seed is scored down
// hard ("sparse"), and towergen tries a floor again at a busier pace. tools/clickdensity.js checks finished levels.
const DEAD_GAP = { easy: 1.9, normal: 1.5, hard: 1.35, harder: 1.25, insane: 1.15, extreme: 1.05 };   // the longest press-to-press gap inside a section, s
const GATE_DX = 12, JOIN_CORR = 4;   // JOIN_CORR: columns of roof + floor before a gate out of a flying mode   // units between the overlapping portals of one gate (speed, gravity, mode)
// section types whose portals never move (the path is the only way through: Evgeni 2026-11-30)
const STATIC_PORTAL_TYPES = new Set(["closecube", "staircase", "my-mwz1637w"]);
// robot sections keep their portals where they are, in the section and at its exit (Evgeni 2026-12-05 on GDLM 110 v3 at 78 s:
// "lets put the portals in their normal location without swinging in the robot"): STATIC_PORTAL_MODES, by the section's mode
const STATIC_PORTAL_MODES = new Set(["robot"]);
const FGROUP0 = 7600, FLEAD = 5, SPIX = { "0.5x": 0, "1x": 1, "2x": 2, "3x": 3, "4x": 4 };   // follow portals: groups from 7600, triggers FLEAD columns before the wall
const FLIPS = new Set(["ball", "spider", "wave", "swing", "cube-ud"]), LEAD = 1, FLEX = 5, TRIM = 8, TAIL0 = 2, PRE = 6, SPLIT_S = 9, SPLIT_STEP = 16, BANDED = new Set(["ship", "ufo", "wave", "swing"]);
// A NEW PLACE IS SHOWN BEFORE THE PLAYER GETS THERE (Evgeni 2026-11-29: "when there is a new place where we come out and its
// not clear, we should give some indication. usually its moving the camera early to that location, and marking where the
// gameplay will begin"; "that small delay gives the adjusting for the new gameplay"; "not only for towers"). An arrival is
// new at a mode / speed / gravity change, or where the floor or the player's row moves 3+ rows. Then: the join's flat tail
// after the portal runs SETTLE_S seconds (nothing to press, no hazard: a flat floor or the corridor carried on), the camera
// slides toward the new row ~1 s before the portal (camera offset 1916, back to 0 as the section starts), and a start mark
// (group ARRIVE_G) shows where the gameplay begins. brief.settle: seconds, or false = off. Judged by tools/joinarrival.js.
// SHORT JOINS (Evgeni 2026-12-05 on GDLM 110, g110: "i dont understand why its not just a simple corridor connecting two sections,
// like 4 blocks length"; its 11 joins ran 10-19 columns, 1-1.9 s, around a scenejoin core of 3-8): the join is its core (the
// door-to-door ramp, lib/scenejoin.js) with ONE column of the section before (LEAD 1, was 3), 2 after (TAIL0 2, was 3), a 1-column
// settle on a new arrival (SETTLE_S 0.1, was 0.25: 2-3 columns), and PRE 6 (was 13) = the portal's expected column in such a
// join, learned per build from the joins made (preLearn), so the flat lead FLEX adds for a portal that would come early stays small
// on average. FLEX stays 5: at 2 a 40 s build re-made its sections 7 times and still ended 3.2 columns off the beat (24 min, was
// 6). JOIN_V marks leads files of the old joins.
const SETTLE_S = 0.1, ARRIVE_G = 7590, JOIN_V = 2;
// D tiles on every floor top / roof bottom around wave portals (see "NO INPUT NEVER KILLS AT A WAVE ENTRY"); g = rows top first
function fillSlits(g, H, W) {
  const at = (c, r) => r < 0 ? "#" : r >= H || c < 0 || c >= W ? "." : g[H - 1 - r][c], SOL = "#", BACK = "#^v/\\7r";
  let n = 0;
  for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) { if (at(c, r) !== SOL) continue;
    for (let w = 1; w <= 2; w++) { if (at(c + w + 1, r) !== SOL) continue; let empty = true;
      for (let i = 1; i <= w; i++) if (at(c + i, r) !== ".") empty = false; if (!empty) break;
      let floor = true, ceil = true; for (let i = 1; i <= w; i++) { if (!BACK.includes(at(c + i, r - 1))) floor = false; if (!BACK.includes(at(c + i, r + 1))) ceil = false; }
      // a ceiling slit over open air is fine for nothing either, but only a floor / ceiling with something behind is a structure
      if (floor || ceil) { for (let i = 1; i <= w; i++) g[H - 1 - r][c + i] = "#"; n += w; }
      break; } }
  return n;
}
// size: a SIZE portal inside a wave arms only its grace room (8 columns, sectiongen hugWave ROOM; was 6 until g196): Hellgate 1:34 v15's mini -> normal at 29-32 s
// got a D roof 16 columns long and a held wave slid it past 3 planned presses (tools/slides.js, 2026-12-20, g186)
// FLAT SURFACES ONLY (g187, Hellgate 1:34 v17 in GD, probe 2026-12-20): an upside-down wave armed by a D tile rose into a
// ceiling slope at its way in; the sim rode it down at once, GD held it flat ~8 ticks 5 units higher, and the wave died 13 units
// off the sim's path 0.75 s later. What GD does with a D tile on a slope is not measured (tools/waveslidewho.js: a D tile does
// not save a head-on hit), so slopes are never armed: the plan and the join check keep clear of them, as unarmed walls kill
// alike in GD and the sim. GDLM_WAVEARM_SLOPES=1 = arm slopes too (the old way)
function waveArm(g, H, W, cols, size = new Set()) {
  const slopes = process.env.GDLM_WAVEARM_SLOPES === "1", open = ch => ch === "." || ch === "D" || ch === "I" || ch === "S";
  // (a size gate fills its column with its letter: the floor under it and the roof over it were never armed, and a wave let go
  // at the gate died on the bare block under it, 0.1 s after the portal: g196. The gate's end cell becomes the D tile when 3+ stay)
  const at = (c, r) => r < 0 ? "#" : r >= H ? "." : g[H - 1 - r][c], FL = slopes ? "#/\\" : "#", CE = slopes ? "#7r" : "#"; let n = 0;
  for (const pc of cols) { const c0 = Math.max(0, Math.floor(pc) - 5); let reach = 0;
    for (let c = c0; c < W; c++) { let r = 0;
      while (r < H) { while (r < H && !open(at(c, r))) r++; const a = r; while (r < H && open(at(c, r))) r++; const b = r - 1, free = ch => ch === "." || ((ch === "I" || ch === "S") && b - a >= 4);
        if (a > b || a >= H) break; if (c <= pc) reach = Math.max(reach, b - a + 4);
        if (FL.includes(at(c, a - 1)) && free(at(c, a))) { g[H - 1 - a][c] = "D"; n++; }
        if (b + 1 < H && CE.includes(at(c, b + 1)) && b > a && free(at(c, b))) { g[H - 1 - b][c] = "D"; n++; } }
      if (c > pc && c - pc >= Math.min(size.has(pc) ? 8 : 14, reach)) break; } }
  return n;
}
// the last gravity portal of a section map in column order ("G" upside down, "N" normal, null none); a blue / green orb or a blue pad (B, E, K)
// after it can flip the player too, so it counts as "G"
const CLICKFLIP = new Set(["ball", "spider", "swing"]);
function lastGrav(map) {
  const H = map.length, W = map[0].length;
  for (let c = W - 1; c >= 0; c--) { let g = null; for (let i = 0; i < H; i++) { const ch = map[i][c]; if (ch === "G" || ch === "B" || ch === "E" || ch === "K") return "G"; if (ch === "N") g = "N"; } if (g) return g; }
  return null;
}
// WHERE THE SECTION BEFORE REALLY LEAVES (one rule for joinPad and the piece's own check, runOn): scenejoin reads a floor as
// the solid run from the ground up, so a cube / robot leaving on a FLOATING floor over a spike pit (every level since "no
// ground", Evgeni 2026-12-14) read "floor 0": Hellgate 1:34 v14's 2x cube left on a row-8 platform, the join built a "low exit"
// from the pit's ground into the smooth ship, the cube fell 8 rows into its wall and no ship seed got through (the join check
// ran out of rounds, 2 h). Now the floor under the route's last row in the last column is the exit floor (exit.floor).
// Ball / spider: hanging under its roof (g149) or leaving mid-flip (g164), as before.
const FLYM = /^(ship|swing|wave|ufo)$/;
function joinPrev(a, exitRow) {
  const base = { ...a, lowRise: true }; if (exitRow == null || !a) return base;
  if (FLYM.test(a.mode || "")) return { ...base, flyRow: exitRow };   // (a flyer into a flyer needs no slope to the next floor: scenejoin flyFly)
  const last = (a.T || []).filter(q => q.c === a.w - 1);
  if (/^(ball|spider)$/.test(a.mode || "")) {
    if (last.some(q => q.r === exitRow + 1 && q.t === "#")) return { ...base, exit: { row: exitRow, hang: true } };
    const under = last.filter(q => q.t === "#" && q.r < exitRow).map(q => q.r), fl = under.length ? Math.max(...under) + 1 : 0;
    return exitRow >= fl + 2 ? { ...base, exit: { air: exitRow, stood: fl } } : base; }
  if (/^(cube|robot)$/.test(a.mode || "")) {
    const under = last.filter(q => /[#\/\\]/.test(q.t) && q.r < exitRow).map(q => q.r);
    if (under.length) { const f = Math.max(...under) + 1; if (f > SJ.floorEdge(a.T, a.w - 1, "R")) return { ...base, exit: { floor: f } }; } }
  return base; }
function joinPad(a, b, settle = 0, climb = null, flex = 0, exitRow = null, tier = null) {
  // a ball / spider that ends hanging under its roof: scenejoin leaves the floor far under it as a step, no ramp (g149)
  const hang = exitRow != null && a && /^(ball|spider)$/.test(a.mode || "") && (a.T || []).some(q => q.c === a.w - 1 && q.r === exitRow + 1 && q.t === "#");
  // a ball / spider that leaves MID-FLIP, 2+ rows over the floor under its last column (g164, RainbowRoad v20: a 2x ball left at
  // row 5 over its row-1 floor into a wave join built for a roll-in -- dead at the join for every seed): scenejoin is told its
  // exit row (exit.air over exit.stood), so the portal stands where it flies, not on the floor it left
  let fl = null; if (!hang && exitRow != null && a && /^(ball|spider)$/.test(a.mode || "")) { const under = (a.T || []).filter(q => q.c === a.w - 1 && q.t === "#" && q.r < exitRow).map(q => q.r); fl = under.length ? Math.max(...under) + 1 : 0; }
  const midFlip = fl != null && exitRow >= fl + 2;
  const j = SJ.join(joinPrev(a, exitRow), b), first = j.tiles.filter(q => q.c === 0), last = j.tiles.filter(q => q.c === j.n - 1), out = [];
  // a core that ends on a slope (its ramp up to the next floor) gets one more flat tail column, so the portal 2 columns into
  // the tail has 2 flat blocks before it (g125, Hellgate v7's ball portal right at the top of its ramp: "a step before it")
  const ramp = last.some(q => q.t !== "#" && /[\/\\]/.test(q.t)) ? 1 : 0;
  // a LOW EXIT under a flying entry (lib/scenejoin.js fromLow, 2026-12-13): the core already rises in the air, so no climb in the
  // tail, and the portal wall stands at the core's own portal column, on the walking player's floor (not in the tail, a floor
  // the walking player cannot get up to)
  if (j.low) climb = null;
  // (and no tail: the core ends on the next floor already, and the flyer's rise must meet the piece where its own check met it --
  // tail columns after the rise put a held wave 3 rows off)
  const TAIL = j.low ? 0 : Math.max(TAIL0 + settle + (climb ? climb.cols : 0), ramp ? 3 : 0);
  const L = LEAD + flex;
  for (let k = 0; k < L; k++) for (const q of first) if (q.t === "#") out.push({ t: "#", c: k, r: q.r });
  // scenejoin's own normal-gravity portal at every mode change is left out: typebuild's portal wall decides gravity (only after
  // a section that can leave upside down) and puts it in the gate; with both, a join showed 3 portals (Evgeni 2026-11-29: "in
  // the transition, there are sometimes 3 portals not sure why")
  for (const q of j.tiles) if (q.t !== "N") out.push({ t: q.t, c: q.c + L, r: q.r });
  // a CLIMB (see climbOf): the tail's copies of the next section's first column are left open between the rows the player
  // comes out at and the rows it must go in at, so the new flying mode has room to get there after the wall
  for (let k = 0; k < TAIL; k++) for (const q of last) if (q.t === "#" && !(climb && q.r >= climb.lo && q.r <= climb.hi && k < TAIL - 1)) out.push({ t: "#", c: L + j.n + k, r: q.r });
  // the portal wall 2 columns into the flat tail, not on the join's last column: a join that steps the floor down right
  // before the wall left the cube no room to drop into the wall's opening, so it had to jump 4 blocks early (GDLM 78
  // block 61: a prejump and an "abrupt switch")
  // INTO A FLYING MODE THE PORTAL IS THE TAIL'S LAST COLUMN (g158, 2026-12-13): the piece's own check (lib/planreplay.js level)
  // meets the portal one column before the piece; 2 columns into a 3-column tail put the flyer a column further in the level,
  // a row off its plan for a wave already in the air (RainbowRoad v15 s5: every wave seed died 1 block past its join)
  const toFly = b && /^(wave|ufo)$/.test(b.mode || "") && a && a.mode !== b.mode;   // (not the ship / swing: their band is placed off the wall's column, and a pinned ship moved a column died 40 blocks in)
  const n = L + j.n + TAIL, portalAt = j.low && j.portal ? L + j.portal.c : toFly && !ramp && TAIL > 0 ? L + j.n + TAIL - 1 : ramp ? L + j.n + 2 : L + j.n - 1 + Math.max(0, Math.min(2, TAIL - 1));
  // A BALL / SPIDER LEAVING ON THE ROOF KEEPS ITS ROOF TO THE WALL (Evgeni 2026-12-05 on GDLM 110 at 22.6 s: "this roof without
  // structure path is really annoying"; g104 / g097): the section ends hanging under its roof, the join's core lets that roof
  // climb away, and the player rolled on GD's invisible band roof up to the portal (tools/bandfloor.js AIR, 23.2 s). The roof
  // rows over the exit row are carried on to the column before the wall
  if (exitRow != null && a && /^(ball|spider)$/.test(a.mode || "")) { const lc = (a.T || []).filter(q => q.c === a.w - 1 && q.t === "#").map(q => q.r);
    if (lc.includes(exitRow + 1)) { const rows = []; for (let rr = exitRow + 1; lc.includes(rr); rr++) rows.push(rr);
      const has = new Set(out.map(q => q.c + "," + q.r));
      // ... and climbs with the floor where the join's floor comes up under it (g163, Hellgate v12 at block 587: a 2x spider left
      // hanging at row 4 into a ufo on floor 5; the carried roof stayed at row 5 while the floor ramped up to it, 1 row of room, a
      // dead join, and joinBlock's hazards kept the spider off the floor): each column's carried rows start ROOM rows over that
      // column's floor top at least -- for the upside-down player a roof that steps up is a floor that steps down
      const FLT = new Set(["#", "/", "\\"]), ROOM = 3, ftop = c => { let r = 0; while (has.has(c + "," + r) && out.some(q => q.c === c && q.r === r && FLT.has(q.t))) r++; return r; };
      for (let c = 0; c < portalAt; c++) { const up = Math.max(0, ftop(c) + ROOM - rows[0]);
        for (const rr of rows) if (!has.has(c + "," + (rr + up))) out.push({ t: "#", c, r: rr + up }); } } }
  return { n, core: j.n, why: j.why, lead: L, tail: TAIL, tiles: out, floor: j.floor, portalAt, pressAt: joinJump(a, out, n, portalAt, tier, b), jumpIn: out.some(q => q.jumpIn), blocked: joinBlock(a, out, n, portalAt, exitRow, !!j.low, j.portal && j.portal.r) };
}
// A PRESS IN EVERY LONG JOIN (Evgeni 2026-11-29 on the short Hellgate: "strong transitions between sections", "energetic a bit
// more"; its judge found 2.0-3.4 s with no click across every join, the join's ramps and tapers alone ~1-1.8 s): out of a jumping
// mode (cube, robot) a join of 10+ columns gets one spike on a flat stretch of its floor with open air above, so the player jumps
// in the middle of the change instead of riding it out. Returns the spike's column (null: none fits, the join stays as drawn).
function joinJump(a, out, n, portalAt, tier = null, b = null) {
  if (!a || !/^(cube|robot)$/.test(a.mode || "") || n < 5) return null;
  const at = new Map(); for (const q of out) { if (!at.has(q.c)) at.set(q.c, new Map()); at.get(q.c).set(q.r, q.t); }
  // left of the join is the section before, whose last column the LEAD columns copy: same floor
  const floor = c => { const m = at.get(Math.max(0, c)); if (!m) return 0; let r = 0; while (m.get(r) === "#") r++; return r; };
  const clear = (c, r) => { const m = at.get(Math.max(0, c)); for (let k = r; k < r + 4; k++) if (m && m.has(k)) return false; return true; };
  // JUMP INTO THE PORTAL (Evgeni 2026-12-06, his pick on the walked-portal card, g095: "jump in (spike before portal)"; the mains
  // take 93% of their portals on the move): a spike 2 columns before the portal, on the portal's own flat floor, so the jump
  // over it carries the player into the change in the air; the column before the portal stays flat and the take-off column
  // before the spike is that floor or a row under it (the end of the join's ramp)
  // (tools/portalflat.js reads that shape as a jump-in, not a hazard on the flat). Any join of 5+ columns
  // BY TIER (Evgeni 2026-12-09, "Mix by tier"): only into a section of Hard and up (tools/portalflat.js jumpsIn), and the
  // hazard is a SMALL spike (39, "i"): Easy / Normal keep 2 flat blocks and walk onto the portal. The press over it is
  // planned (joinPlan below: a seed press at its take-off), not left to the join check's search
  if (SJ.jumpsIn(tier)) { const c = portalAt - 2, f = floor(portalAt); const low = (k, r, hh = 3) => { const m = at.get(Math.max(0, k)); for (let h = r; h < r + hh; h++) if (m && m.has(h) && m.get(h) !== "D") return false; return true; };
    // (the gate's roof over the portal's mouth, 3 rows up, may hang over the arc: the cube's head under it is no death, the
    // join check's solve proves the jump; the wave's D tiles are no obstacle)
    // NOT RIGHT AFTER A SLOPE (Evgeni 2026-12-12 on RainbowRoad v11: "there are still spikes after slopes ... if there is a slope
    // and you instant die whatever you do, just dont"; both of v11's were this spike at the top of the join's ramp): the two
    // take-off columns before it are the portal's own flat floor with no slope cell, else no jump-in (walk onto the portal).
    // tools/slopetrap.js checks built levels (rules.js "slope trap")
    const slopeAt = k => [...((at.get(Math.max(0, k)) || new Map()).values())].some(t => /[\/\\r7]/.test(t));
    if (c >= 2 && [c - 2, c - 1, c, c + 1, portalAt].every(k => floor(k) === f) && ![c - 2, c - 1].some(slopeAt) && low(c - 1, f) && low(c, f) && low(c + 1, f)) {
      for (let k = out.length - 1; k >= 0; k--) if (out[k].c === c && out[k].r === f && out[k].t === "D") out.splice(k, 1);
      out.push({ t: "i", c, r: f, jumpIn: true }); return c; } }
  if (n < 10) return null;
  const ok = [];
  // right after the section (c 1) only when its last 3 columns hold no hazard: no spike 2 blocks after its own
  const tailHaz = (a.T || []).some(q => q.c >= a.w - 3 && /[\^vojnim]/.test(q.t));
  // INTO A SHIP / UFO / SWING THE JUMP LANDS FIRST (g184, Hellgate v15 2026-12-20): a jump that carried the cube into a ship
  // portal gave the ship the jump's vy, which the piece's planned flight (planned from a walk-in) never had: the plan died
  // 0.6 s in and the join check patched 4 s of ship with 0-tick taps. A cube jump spans ~4 columns at 1x, ~5 at 2x, ~6.5 at
  // 3x: the spike stands 9 columns before the portal, so the player lands and walks in (the wave keeps no vy: unchanged)
  const lastC = b && /^(ship|ufo|swing)$/.test(b.mode || "") ? portalAt - 9 : portalAt - 4;
  // (and it LANDS ON THE FLAT (g184, v15 --section 10: the spike 9 columns before the portal stood right before the join's ramp,
  // the cube came down on the slope, was launched off its top and met the portal in the air anyway): into a ship / ufo / swing
  // the 8 columns after the spike are its own floor, no slope cell -- the landing and a step of walk before any ramp)
  const slopeC = k => [...((at.get(Math.max(0, k)) || new Map()).values())].some(t => /[\/\\r7]/.test(t));
  const landOk = (c, f) => !(b && /^(ship|ufo|swing)$/.test(b.mode || "")) || Array.from({ length: 8 }, (_, i) => c + 1 + i).every(k => k >= portalAt || (floor(k) === f && !slopeC(k)));
  for (let c = tailHaz ? 2 : 1; c <= lastC; c++) { const f = floor(c); if (!f) continue;
    if ([c - 2, c - 1, c + 1].every(k => floor(k) === f && clear(k, f)) && clear(c, f) && landOk(c, f)) ok.push(c); }
  if (!ok.length) return null;
  // the LAST spot that fits: the jump carries the player into the change (Evgeni 2026-11-30: a transition is safe, and play
  // resumes "ideally with the player jumping into the next part"); an early one left 2 s of riding after it (short Hellgate v2)
  const c = ok[ok.length - 1]; out.push({ t: "^", c, r: floor(c) }); return c;
}
// THE MERGE IS NO FREE TIMING (Evgeni 2026-11-30: "in some sections, the last click is very free and not blocked (spider
// ball) -- it just uses the merge as a huge free timing"): out of a ball or spider the join is a corridor where any flip
// lived, so the section's last flip (and a stray one at the portal) had an open window (tools/lastclick.js: 8 of 14 mode
// stretches on Hellgate and the tower). The side the player is NOT on gets hazards over the join -- 2 spikes then a saw,
// as the rollers' band edges -- so a flip there dies; the 2 columns before the portal stay clear. Returns the count.
// (a ROLL-IN join -- lib/scenejoin.js rollIn, g158: the ball / spider meets a flying mode's portal rolling on its own floor, as
// the next piece's check has it -- the hazards go on the ROOF side whichever side the section left on: a ball that left under
// its roof flips down once in the join and rolls in; with the floor spiked it met RainbowRoad v15's wave portal mid-flip)
function joinBlock(a, out, n, portalAt, exitRow, rollIn = false, portalRow = null) {
  if (!a || !/^(ball|spider)$/.test(a.mode || "") || exitRow == null) return 0;
  const at = new Map(); for (const q of out) { if (!at.has(q.c)) at.set(q.c, new Map()); at.get(q.c).set(q.r, q.t); }
  const solid = (c, r) => { const m = at.get(c); return r < 0 || (m && /[#\/]/.test(m.get(r) || "")); };
  // the band edge the section ends with (its own hazard line, drawn up to its last column): the far side's row when the
  // join has no roof or floor of its own there -- the ball / spider band carries on past the section's end
  const edge = (a.T || []).filter(q => q.c >= a.w - 4 && /[\^vo]/.test(q.t));
  const above = edge.filter(q => q.r > exitRow + 1).map(q => q.r), below = edge.filter(q => q.r < exitRow - 1).map(q => q.r);
  // which side the player leaves on: a block over its row at the section's end = hanging under it (the far side is below)
  const tAt = (c, r) => (a.T || []).some(q => q.c === c && q.r === r && q.t === "#");
  const side = tAt(a.w - 1, exitRow + 1) ? -1 : exitRow === 0 || tAt(a.w - 1, exitRow - 1) ? 1 : 0;
  let k = 0, put = 0;
  for (let c = 0; c <= portalAt - 3; c++) {
    if (solid(c, exitRow)) { k = 0; continue; }
    let f = exitRow; while (f > 0 && !solid(c, f - 1)) f--;
    let t = exitRow; while (t < exitRow + 40 && !solid(c, t + 1)) t++;
    const onFloor = rollIn || (side ? side > 0 : exitRow - f <= (t >= exitRow + 40 ? 99 : t - exitRow));
    const row = onFloor ? (t < exitRow + 40 ? t : above.length ? Math.min(...above) : null) : f;
    if (row == null || Math.abs(row - exitRow) < 3 || solid(c, row)) { k = 0; continue; }
    // never on the side the next mode's portal is (RainbowRoad v20, g164: a 2x ball left high, the wave portal stood 1 row over
    // the floor, and the far-side spike went onto that floor 4 columns before it -- the ball had to cross there: every ball seed
    // died at the join and the join check ran out of rounds)
    if (portalRow != null && Math.abs(row - portalRow) <= 2) { k = 0; continue; }
    const m = at.get(c) || new Map(); if (m.has(row)) continue;
    // a spike needs what holds it (a hanging one a block over it, a floor one a block under it); over an open join the band
    // edge is carried with nothing there, so it is a saw (a flying hazard) -- tools/spikebase.js had bolted a holder block
    // onto each (short Hellgate copy, 2026-12-01: 6 patched blocks at every seed of the next section)
    const held = onFloor ? solid(c, row + 1) : solid(c, row - 1);
    out.push({ t: k % 3 === 2 || !held ? "o" : onFloor ? "v" : "^", c, r: row }); k++; put++;
  }
  return put;
}
// INTO A FLYING MODE AT ANOTHER HEIGHT (Hellgate 2026-11-29: two dead joins in one build, ball -> ship at block 1652 and
// ball -> ufo at 1926: the ball left under its corridor's roof at row 1-7, the ship's way in was 10 rows up behind a block
// column, the wall's gate in the ball's run opened onto the next section's first column copied 3 times -- no way through, and
// the seeded solve spent 10+ min proving it). When the next section flies and enters 3+ rows from where the player leaves,
// the join's tail gets 2 columns per row of difference (the ship climbs ~half a row a column) with those rows left open.
function climbOf(mode, exitRow, entry) {
  if (!BANDED.has(mode) || exitRow == null || entry == null) return null;
  const d = Math.abs(entry - exitRow); if (d < 3) return null;
  return { cols: Math.min(24, 2 * d + 2), lo: Math.min(entry, exitRow) - 1, hi: Math.max(entry, exitRow) + 2 };
}
// the empty run of a column (rows from the ground) the player passes through: bounded by something on both sides first
// (hazOpen: hazards count as open, the band's own question -- GDLM 110 v3's ball, 2026-12-05: the ground spikes in row 0 made
// the run start at row 1, so the ball's band floor went a block over them and the ball rode the spikes' tips the whole section)
// A WALL FOOT THE SPIDER / BALL CAN'T SLIDE OFF INTO (2026-12-14, RainbowRoad v20.1: a tap 0.15 s after robot -> spider sent the
// spider up while its box still overlapped the gate wall's column; it ended under the wall's foot, slid off its edge and hit the
// wall's side -- dead, a 1-2 tick window; tools/transitions.js tapIt). The foot of the wall over a spider / ball portal reaches
// one column past the portal, so a box still overlapping the wall comes up under a roof it covers. On the written objects (the
// wall's foot is placed by later passes than the gate's). One block was enough in the sim; the route and every transition held.
function wallFoot(spec) {
  const O = spec.objects, B = new Set(O.filter(o => Array.isArray(o) && o[0] === "block").map(o => Math.round(o[1]) + "," + Math.round(o[2]))), any = new Set(O.filter(o => Array.isArray(o) && typeof o[1] === "number").map(o => Math.round(o[1]) + "," + Math.round(o[2])));
  let n = 0;
  for (const e of O.slice()) { if (!Array.isArray(e) || (e[0] !== "spider portal" && e[0] !== "ball portal")) continue; const c = Math.round(e[1]), pr = Math.round(e[2]);
    let rw = null; for (let r = pr + 2; r <= pr + 8; r++) if (B.has(c + "," + r)) { rw = r; break; } if (rw == null) continue;
    if (any.has((c + 1) + "," + rw)) continue; let clear = true; for (let r = pr; r < rw; r++) if (any.has((c + 1) + "," + r)) clear = false; if (!clear) continue;
    O.push(["block", c + 1, rw]); B.add((c + 1) + "," + rw); any.add((c + 1) + "," + rw); n++;
    // and on to the next block of that row within 8 columns: a held spider flips up under the foot and runs along it, and a face
    // a few columns on (the next section's roof, its band roof now at that row) killed it (v20.1, the anchored band one row lower)
    let k = 2; while (k <= 9 && !any.has((c + k) + "," + rw)) k++;
    if (k <= 9 && B.has((c + k) + "," + rw)) { let ok = true; for (let j = 2; j < k; j++) for (let r = pr; r < rw; r++) if (any.has((c + j) + "," + r)) ok = false;
      if (ok) for (let j = 2; j < k; j++) { O.push(["block", c + j, rw]); B.add((c + j) + "," + rw); any.add((c + j) + "," + rw); n++; } } }
  if (n) console.log(`   wall foot: ${n} block(s) under spider / ball gate walls: the foot one column wider, on to the next roof (a tap or a hold comes up under one roof)`);
  return n;
}
function runsOf(map, c, hazOpen) {
  const H = map.length, runs = []; let a = null;
  for (let r = 0; r <= H; r++) { const ch = r < H ? map[H - 1 - r][c] : "#", empty = ch === "." || "GND".includes(ch) || (hazOpen && "^vqsojnm".includes(ch));
    if (empty && a == null) a = r; if (!empty && a != null) { runs.push({ a, b: r - 1, closed: a > 0 && r < H }); a = null; } }
  return runs;
}
// with `row` (where the route of the section before leaves it): the run holding that row, else the nearest one
// the mode portal's dy (and scale) so the band GD sets from its y (lib/physics.js: floor = max(0, floor((y - B / 2) / 30) * 30))
// has its floor on the next section's floor: the open run at the next section's first column holding the gate. Kept inside
// the gate (its box still covers the gate's middle row), else left as it was. -> {dy, scale, moved, floor} | null
function bandPortalY(map, p, gate, at, dy0, sc0, end, anchor) {
  const B = { ship: 300, ufo: 300, wave: 300, swing: 300, ball: 240, spider: 270 }[p.mode]; if (!B) return null;
  const nc = Math.floor(p.next != null ? p.next : p.c + 2); let mid = (gate.a + gate.b) / 2; const run = gapOf(map, Math.min(map[0].length - 1, nc), Math.round(mid), true);
  if (!run) return null;
  // the gate's rows that open into the run (GDLM 110 v4's ball, 2026-12-06: the wall's gate ran a row over the ball room's roof,
  // so "keep the gate inside the band" lifted the floor a block over the ground spikes again -- the ball rode their tips and
  // skipped 13 + 4 flips; the rows over the run's roof are blocked by the next section anyway)
  const ga = Math.max(gate.a, run.a), gb = Math.min(gate.b, run.b); if (ga <= gb) { gate = { a: ga, b: gb }; mid = (ga + gb) / 2; }
  // the run's floor; a run taller than the band keeps the gate inside the band (its rows a block clear of the floor and roof)
  // and the lowest floor the section's room comes down to further on (GDLM T4 / 110 v4's ball, 2026-12-06: the ball piece came
  // in on a raised step, rows 1-2, and then ran along the ground: the band set on the step's floor rode a block over the
  // ground spikes all through the section). The run is followed column by column (the one holding the row it came from) up
  // to the next portal, the band's floor taken as low as the room goes while the gate stays inside the band.
  let lowA = run.a; { let row = Math.round(mid); const c1 = Math.min(map[0].length - 1, Math.floor(end != null ? end : nc + 120));
    for (let c = nc + 1; c <= c1; c++) { const r = gapOf(map, c, row, true); if (!r || r.b < gate.a) break; lowA = Math.min(lowA, r.a); row = Math.max(r.a, Math.min(r.b, row)); }
    // (and the columns between the portal and the next section: a low exit's flyer rises from the floor it came in on -- lib/
    // scenejoin.js fromLow, g158 -- and a band set on the next section's higher floor killed RainbowRoad v15's wave on the spot)
    for (let c = Math.floor(p.c) + 1; c < nc && c < map[0].length; c++) { const r = gapOf(map, c, Math.round(mid), true); if (r && r.b >= gate.a) lowA = Math.min(lowA, r.a); } }
  // AN ANCHORED GATE (out of a cube / robot on its step) is that tall only for jump room: the player comes in at its foot, so only
  // its two lowest rows need the band (2026-12-14, RainbowRoad v20.1: robot -> spider's 6-row gate held the band's floor a row
  // over the section's spike pit, the spider rode the band floor over it -- tools/bandfloor.js AIR -- where the piece was made
  // on the ground)
  const gTop = anchor ? Math.min(gate.b, gate.a + 1) : gate.b;
  const F = Math.max(0, Math.ceil(Math.max(30 * (gTop + 1) - B, Math.min(30 * gate.a, 30 * lowA)) / 30) * 30);
  const yNow = 30 * at + 15 + dy0, bandNow = Math.max(0, Math.floor((yNow - B / 2) / 30) * 30);
  // only when the band cuts into the run: its floor over the run's floor, or its roof under a closed run's roof (a band floor
  // hidden under real blocks, or a roof over them, is harmless and the portal stays where the gate put it)
  const top = run.b + 1 < map.length ? 30 * (run.b + 1) : Infinity;
  if (bandNow <= 30 * lowA && (bandNow + B >= top || 30 * lowA + B < top)) return null;
  if (bandNow === F) return null;
  const lo = F === 0 ? -Infinity : F + B / 2, hi = F + B / 2 + 29, gy = 30 * mid + 15;
  for (const sc of [sc0, 1.15, 1.3].filter(x => x >= sc0)) {
    const reach = 45 * sc - 12;   // the portal's box still over the gate's middle row
    const y = Math.max(lo, Math.min(hi, Math.max(gy - reach, Math.min(gy + reach, yNow))));
    if (y >= lo && y <= hi && Math.abs(y - gy) <= reach) return { dy: +(y - 30 * at - 15).toFixed(1), scale: +sc.toFixed(2), moved: +(y - yNow).toFixed(1), floor: F };
  }
  return null;
}
// does the section before leave standing on its floor (a block right under its exit row, none right over it)? (g218)
function standsOut(prev) { const xr = prev.exitRow; if (xr == null) return false; const lc = new Set((prev.cur.T || []).filter(q => q.c === prev.cur.w - 1 && q.t === "#").map(q => q.r)); return lc.has(xr - 1) && !lc.has(xr + 1); }
function gapOf(map, c, row, hazOpen) {
  const H = map.length, runs = runsOf(map, c, hazOpen);
  if (row != null && runs.length) return runs.slice().sort((x, y) => dist(x, row) - dist(y, row))[0];
  const closed = runs.filter(x => x.closed && x.b - x.a >= 2);
  const pool = closed.length ? closed : runs;
  return pool.sort((x, y) => (y.b - y.a) - (x.b - x.a))[0] || { a: 0, b: H - 1 };
}
const dist = (x, r) => r < x.a ? x.a - r : r > x.b ? r - x.b : 0;

// A LANE STEP (lane joins, brief.corridors): the lane before ends at row a, the next starts at row b. Same row: nothing (n 0).
// Else |b - a| columns of 45-degree floor between them (up "/" or down "\\") under a roof as high as the higher lane's, then
// the next lane: a ground mode walks / rolls it, a flying one slides it. The wave (dies head-on into a slope) and steps over 4
// rows keep the old join (null).
const LANE_STEP_MAX = 4;
function laneStep(A, B, modeA, modeB) {
  if (!A || !B) return null; const d = B.row - A.row; if (!d) return { n: 0, tiles: [] };
  if (Math.abs(d) > LANE_STEP_MAX || modeA === "wave" || modeB === "wave") return null;
  const n = Math.abs(d) + 2, roof = Math.max(A.row + A.gap, B.row + B.gap), fill = GROUND_M.has(modeA) || GROUND_M.has(modeB), out = [];
  for (let k = 0; k < n; k++) { const i = Math.min(Math.abs(d), Math.max(0, k - 1)), slope = k >= 1 && k <= Math.abs(d);
    const top = d > 0 ? A.row + i : A.row - i;   // the floor's top row at this column's left edge
    const sr = d > 0 ? top : top - 1, solidTop = slope ? sr - 1 : top - 1;
    for (let r = fill ? 0 : Math.max(0, solidTop); r <= solidTop; r++) out.push({ t: "#", c: k, r });
    if (slope) out.push({ t: d > 0 ? "/" : "\\", c: k, r: sr });
    out.push({ t: "#", c: k, r: roof }); }
  return { n, tiles: out };
}
const GROUND_M = new Set(["cube", "robot", "ball", "spider"]);
function plan(brief, o = {}) {
  // the level fits in its song: no brief plays past the song's end (Evgeni 2026-12-02: "if some song ends, and restarts its really
  // bad. we need to fit the levels in the song time"; tools/songend.js checks a built level)
  { const len = require("./songend.js").songLength(brief.song); if (len != null && brief.to != null && brief.to > len - 1) throw new Error(`brief.to ${brief.to} s runs past the song's end (${len} s): GD would restart the song`); }
  { const used = require("./songend.js").usedSongs().get(String(brief.song)); if (used && !brief.reuseSong) throw new Error(`song ${brief.song} is already used by ${used} (Evgeni 2026-12-02: "lets not reuse songs we did already for now"; brief "reuseSong": true to allow)`); }
  const SP = require("./songplan.js").plan(String(brief.song), { to: brief.to, from: brief.from, marks: brief.marks, rests: brief.rests, marksOnly: brief.marksOnly, exactEnd: brief.exactEnd, markSnap: brief.markSnap, builds: brief.builds });
  const FE = require("./feel.js").feel(SP.sections, { song: String(brief.song), tier: brief.tier || "Normal", speed: brief.speed || "1x", seed: brief.seed || 7 });
  // (the brief's sections go by place: a build-up cut the marks do not name moves every one after it -- a demo's 13 s wave came out 3 s
  // with a ball behind it, 2026-12-23)
  if (brief.marksOnly && Array.isArray(brief.sections) && brief.sections.length && brief.sections.length !== FE.sections.length) console.log(`!!! brief.sections has ${brief.sections.length} entries, the song plan ${FE.sections.length} sections (${FE.sections.map(q => q.t0.toFixed(1)).join(", ")} s): sections are matched by place; "builds": false keeps to the marks`);
  const P = SP.period, secs = FE.sections.map((s, i) => {
    const over = (brief.sections || [])[i] || {}, mode = over.mode || s.mode, speed = over.speed || s.feel.speed;
    return { i, b0: s.b0, b1: s.b1, t0: s.t0, t1: s.t1, kind: s.type, drop: s.drop, bridge: s.bridge, mode, speed, ud: over.ud != null ? !!over.ud : !!s.ud && /^(ship|wave|ufo)$/.test(mode), feel: s.feel, secs: (s.b1 - s.b0) * P,
      // a quiet song part is a calm "entrance" breath -- but never the level's OPENING (Evgeni 2026-11-30 on ThroughHell v5: "the
      // initial cube is way too dull ... that entrance is too long too bad, straight decent gameplay from the start"): the
      // first section is a real cube type at the level's tier, gameplay within ~1 s (rules.js "start")
      type: over.type || (s.silence && i > 0 ? "entrance" : undefined), pace: over.pace, gen: over.gen, reverse: over.reverse, noSplit: s.silence && i > 0, seed: over.seed, seedB: over.seedB, moment: over.moment, tier: over.tier || (s.silence && i > 0 ? "easy" : TIER_OF[s.type]) || "normal", look: over.look || LOOK_OF[s.type] || "calm" };
  });
  // brief.maxTier caps every section's tier; brief.noModes (["wave"]) swaps a mode out (Evgeni 2026-11-29: "I think the wave is
  // not there so without it"): a wave becomes a ship, or a ufo when a ship is next to it
  TIER_CAP = brief.maxTier ? String(brief.maxTier).toLowerCase() : null;
  for (const s of secs) s.tier = capT(s.tier);
  if (brief.noModes) { const NO = new Set(brief.noModes), ALT = ["ship", "ufo", "ball", "cube"];
    secs.forEach((s, i) => { if (!NO.has(s.mode)) return; const nb = [secs[i - 1], secs[i + 1]].filter(Boolean).map(x => x.mode);
      s.mode = ALT.find(m => !NO.has(m) && !nb.includes(m)) || "cube"; s.swapped = true; }); }
  // brief.rating ("4 stars", "8 stars", "medium demon"): each section's tier, pace and speed from what was measured to play like it (tools/ratingplan.js)
  if (brief.rating) { require("./ratingplan.js").apply(brief, secs); for (const s of secs) s.tier = capT(s.tier); }
  // (the level's start is a cube at 1x; a first section in another mode or speed is never playable from it: said before the build, not after 29 min)
  if (secs[0] && (!/^cube/.test(secs[0].mode) || secs[0].speed !== "1x")) throw new Error(`the first section must be a cube at 1x (it is a ${secs[0].mode} at ${secs[0].speed}): the level starts as one`);
  // BIG BOOMS: GAMEPLAY ALREADY GOING (Evgeni 2026-11-30: "when we have a big boom, we want to time just slightly after gameplay
  // starts, not before. ideally with some deco effect"): a section that starts on one of the song's big hits (tools/moments.js
  // boomAt: an impact or drop of strength BOOM_S+ within 0.6 s) gets its portal earlier by boomLead seconds -- the join's settle
  // plus half a beat -- so its first presses run when the hit lands; tools/moments.js puts the deco moment on the hit itself.
  // brief.boomLead: false = off (the portal on the beat, as before).
  // (and never with brief.exactMarks: there the portal itself lands on the mark; GDLM 131 had its ball portal 0.9 s before the drop, 2026-12-23)
  if (brief.boomLead !== false && brief.exactMarks !== true) { const MO = require("./moments.js"), music = require("./sections.js").load(String(brief.song)).music;
    for (const s of secs) { if (!s.i) continue; const b = MO.boomAt(music, s.t0, { big: brief.boomS });
      if (b) { s.boom = +b.t.toFixed(2); s.boomLead = +Math.max(0, s.t0 - b.t + SETTLE_S + P / 2).toFixed(3); } } }
  if (brief.maxSections) secs.length = Math.min(secs.length, brief.maxSections);
  // types: the brief's, else by mode + kind: one not used yet in the level, else never the type just used
  let last = null; const usedT = new Set();
  for (const s of secs) {
    if (!s.type && stepTypeOf(brief, s.mode, s.ud)) s.type = stepTypeOf(brief, s.mode, s.ud);
    if (s.type === "stepcube" && s.mode === "cube-ud") s.design = Object.assign({ grav: 0.5 }, s.design || {});
    if (!s.type) { const T = TYPES[s.mode] || TYPES.cube, list = (T[s.kind] || T.any || Object.values(T)[0]).slice();
      // the opening is real gameplay, not the entrance walk (Evgeni 2026-11-30: "that entrance is too long too bad, straight
      // decent gameplay from the start"): the start up on blocks comes from tools/startramp.js; brief.entrance: true = the old way
      if (s.i === 0 && s.mode === "cube" && brief.entrance === true && GR.scoreOf("entrance") > 0) { s.type = "entrance"; last = s.type; usedT.add(s.type); continue; }
      // weighted by Evgeni's rating of each generator (tools/genrating.js: a low one is picked rarely), a fresh type first
      { const tr = SG.TIERS[s.tier || brief.tier] ?? null, ok = list.filter(t => !TYPE_MAX_TIER[t] || tr == null || tr <= SG.TIERS[TYPE_MAX_TIER[t]]);
        if (ok.length) list.splice(0, list.length, ...ok); }
      const smoothOn = brief.smooth !== false && process.env.GDLM_SMOOTH !== "0";
      if (!smoothOn) list.splice(0, list.length, ...list.filter(t => !SMOOTH_TYPES.has(t)));
      const sm = smoothOn && list.find(t => SMOOTH_TYPES.has(t));   // the smooth corridor whenever the mode has one
      s.type = sm || GR.pick(list, SG.rng((brief.seed || 7) * 131 + s.i), { avoid: usedT, last }); }
    last = s.type; usedT.add(s.type);
  }
  // (SPLIT_S was 5 until GDLM 78: its 6 s song sections came out as 3 s halves with 0-3 presses each; Evgeni: "some
  // sections are way too short with almost no gameplay". Now a half is 4.5 s or more.)
  // a section over SPLIT_S seconds is two ideas, not one corridor (the judge on GDLM 76 v1: "long corridor: 6.3 s of one
  // corridor (want 4 s or less per idea)", "no variety: 7.2 s with one kind of obstacle"): cut at its middle bar, the second
  // half another type of the same mode, or the same type a tier harder (its peak) when the mode has one type
  const out = [], usedB = new Set(secs.map(s => s.type));
  for (const s of secs) {
    // (a click-by-click part draws every click anew and has its own changes inside, so it is not one long corridor: it stays whole up to
    // SPLIT_STEP s, unless the brief gives its second half something of its own. Evgeni 2026-12-23: "we can have a bit longer sections ... robot and cube")
    const own2 = (brief.sections || [])[s.i] || {}, whole = /^step/.test(s.type) && !(own2.modeB || own2.speedB || own2.typeB || own2.tierB || own2.genB || own2.seedB) ? SPLIT_STEP : SPLIT_S;
    if (s.secs <= (brief.split ?? whole) || s.noSplit) { out.push(s); continue; }
    // modeB (Evgeni 2026-12-01, ThroughHell: "we have too much cube, i want 1 mode per level on this one"): the brief may give
    // the second half its own mode (brief.sections[i].modeB), so a split section is two modes, not two cube ideas
    const modeB = (brief.sections || [])[s.i]?.modeB;
    // speedB (Evgeni 2026-12-19, Hellgate: "more gravity portals and speed portals"): the second half its own speed, so a split
    // section carries a speed portal in its middle (the join between the halves plans it as any speed change)
    const mid = s.b0 + Math.max(4, Math.round((s.b1 - s.b0) / 2 / 4) * 4), T = TYPES[modeB || s.mode] || TYPES.cube;
    const alts = [...new Set([...(T[s.kind] || []), ...(T.any || []), ...Object.values(T).flat()])].filter(k => k !== s.type && k !== "entrance" && !(SG.PRIORITY[k] < 1));
    const b = Object.assign({}, s, { b0: mid, secs: (s.b1 - mid) * P, sub: 1, boom: undefined, boomLead: 0, seed: s.seedB, mode: modeB || s.mode, speed: (brief.sections || [])[s.i]?.speedB || s.speed, tier: (brief.sections || [])[s.i]?.tierB || s.tier, gen: (brief.sections || [])[s.i]?.genB ?? (modeB ? undefined : s.gen), ud: modeB ? false : s.ud, reverse: modeB ? (brief.sections || [])[s.i]?.reverseB : s.reverse, type: (brief.sections || [])[s.i]?.typeB || (alts.length ? GR.pick(alts, SG.rng((brief.seed || 7) * 977 + s.i), { avoid: usedB }) : s.type) });
    // the second half of a click-by-click section is click by click too, the same tier: a new seed is a new piece (each click
    // drawn again), so it needs no other type and no tier step for variety
    if (!(brief.sections || [])[s.i]?.typeB && stepTypeOf(brief, b.mode, b.ud) && (/^step/.test(s.type) || !(brief.sections || [])[s.i]?.type)) b.type = stepTypeOf(brief, b.mode, b.ud);
    usedB.add(b.type);
    if (b.type === s.type && !/^step/.test(b.type)) b.tier = capT(STEP[s.tier] || s.tier);
    out.push(Object.assign({}, s, { b1: mid, secs: (mid - s.b0) * P, sub: 0 }), b);
  }
  out.forEach((s, k) => { s.si = s.i; s.i = k; });
  return { SP, FE, P, secs: out };
}

// where the sections stage spends its time (PERF.md "Where a section pass goes"): buckets of wall time, printed per pass
const PROF = { t: {}, n: {}, add(k, ms, n = 1) { this.t[k] = (this.t[k] || 0) + ms; this.n[k] = (this.n[k] || 0) + n; },
  time(k, f) { const t = Date.now(); try { return f(); } finally { this.add(k, Date.now() - t); } },
  line() { const ks = Object.keys(this.t).sort((a, b) => this.t[b] - this.t[a]); return ks.map(k => `${k} ${(this.t[k] / 1000).toFixed(1)} s (${this.n[k]})`).join(", "); },
  reset() { this.t = {}; this.n = {}; } };
// a section map's check, kept for the run: the second (portals on the beat) pass mostly makes the same maps again
// ... and on disk (local/typebuild_checks/<physics commit>/), so a rebuild after one section's change re-checks only that
// section's maps (the Hellgate full build: 55 min of section checks for 30 sections)
const MEMO = (() => { const m = new Map(), crypto = require("crypto"); let dir = null;
  if (process.env.GDLM_TYPEBUILD_CACHE !== "off") try { dir = path.join(ROOT, "local", "typebuild_checks", String(require("./solutions.js").physicsCommit() || "nocommit")); fs.mkdirSync(dir, { recursive: true }); } catch (e) { dir = null; }
  const f = k => path.join(dir, crypto.createHash("sha1").update(k).digest("hex") + ".json");
  // a cached check from before checks kept the route's inputs (the seed plan, the click-spam score) counts as missing
  const fresh = v => !(v && v.ok && !v.inputs);
  return { has: k => { if (m.has(k)) return fresh(m.get(k)); if (!dir || !fs.existsSync(f(k))) return false; try { const t0 = Date.now(), v = JSON.parse(fs.readFileSync(f(k), "utf8")); PROF.add("cache load", Date.now() - t0); m.set(k, v); return fresh(v); } catch (e) { return false; } }, get: k => { if (!m.has(k) && dir) try { m.set(k, JSON.parse(fs.readFileSync(f(k), "utf8"))); } catch (e) {} return m.get(k); },
    set: (k, v) => { m.set(k, v); if (dir && v && v.why !== "check crashed") try { fs.writeFileSync(f(k), JSON.stringify(v)); } catch (e) {} } }; })(), memoKey = z => PROF.time("cache key", () => memoKey0(z)), memoKey0 = z => z.key + "|" + z.speedName + "|" + z.map.length + "x" + z.map[0].length + "|" + require("./layoutcheck.js").hashMap(z.map) + "|" + offKey(z.offsets) + (z.noNatural ? "|cand" : "") + (z.presses || z.ticks ? "|plan1" : "") + "|sk1" + (z.runFloor ? "|rf2." + z.runFloor : "") + (z.runMode ? "|rm" + z.runMode : "") + (z.runRoof != null ? "|rr" + z.runRoof : "") + ((z.free || []).some(o => o.id === 1704) ? "|ds" + z.free.filter(o => o.id === 1704).map(o => o.x + "," + o.y + "," + o.rot).join(";") : "");
// the timing knob's nudges in full (was their JSON's length: two different nudges of the same length shared a check); none = 2 as before
const offKey = o => { const j = JSON.stringify(o || {}); return j === "{}" ? 2 : j; };
// many section checks at once in child processes (tools/lc_batch.js)
function checkMany(zs, jobs) {
  if (!zs.length) return [];
  const t0 = Date.now(); try { return checkMany0(zs, jobs); } finally { PROF.add("checks (solver, new maps)", Date.now() - t0, zs.length); }
}
function checkMany0(zs, jobs) {
  const os = require("os"), dir = fs.mkdtempSync(path.join(os.tmpdir(), "lcb-")), fin = path.join(dir, "in.json"), fout = path.join(dir, "out.json");
  fs.writeFileSync(fin, JSON.stringify(zs));
  const r = require("child_process").spawnSync(process.execPath, [path.join(__dirname, "lc_batch.js"), fin, fout, "--jobs", String(jobs)], { stdio: ["ignore", "inherit", "inherit"], windowsHide: true });
  let out = null; try { out = JSON.parse(fs.readFileSync(fout, "utf8")); } catch (e) { /* fall back below */ }
  fs.rmSync(dir, { recursive: true, force: true });
  return out || zs.map(z => require("./layoutcheck.js").check(z));
}

// A seed's check made fair before it is scored (the same steps one at a time or in a batch, so the choice is the same):
// lazy slides blocked with a spike while that helps (Evgeni on GDLM 78 v9: the ship could hold / let go and slide past the
// gameplay; up to 4 rounds), then spikes facing a platform taken out when the section still solves as well without them.
// polishSteps is a generator: it yields each map it needs checked and gets its check back, so polishSeed runs it with one
// check at a time and polishMany runs many seeds' steps side by side, a round of checks in parallel (tools/lc_batch.js).
function* polishSteps(z, sI, seed) {
  let c = yield z;
  // DEAD BEFORE IT BEGINS: a piece that comes in higher than the section before leaves is raised to by the join (portals on the way up, lib/scenejoin.js); on the check's bare
  // run-up it hits the piece's own first step. All 8 seeds of GDLM 141's last wave read "no" that way, none was judged, and a wave of 5 ms stood in a medium demon (2027-01-02).
  // Such a seed is checked from its own floor; the join check solves the way in
  const RX = ["runFloor", "runMode", "runRoof", "runPost", "runShift"];
  if (!c.ok && c.dieCol != null && c.dieCol <= 0 && RX.some(k => z[k] != null)) { const own = Object.assign({}, z); for (const k of RX) delete own[k]; const c1 = yield own; if (c1.ok) { z = own; c = c1; console.log(`   s${sI} seed ${seed}: checked from its own floor (the join raises the player to it)`); } }
  let around = c.ok ? OU.outsideMap(z.map, c.route) : 0;
  let lazy = c.ok ? (c.slides || []).reduce((a, q) => a + q.skipped, 0) : 0;
  for (let round = 0; lazy && round < 4; round++) {
    const q = c.slides.slice().sort((a, b) => b.skipped - a.skipped)[0], m2 = blockSlide(z.map, q, SLIDE_OFF[z.tier] ?? 40, z.mode === "ship"); if (!m2) break;
    const z2 = Object.assign({}, z, { map: m2, baseEvents: c.events }), c2 = yield z2, l2 = c2.ok ? (c2.slides || []).reduce((a, q) => a + q.skipped, 0) : Infinity;
    console.log(`   s${sI} seed ${seed}: spike on the ${q.input} slide -> ${c2.ok ? "skips " + l2 : "no longer solves"}`);
    if (!(c2.ok && l2 < lazy && OU.outsideMap(m2, c2.route) <= 0.05)) break;
    z = z2; c = c2; lazy = l2; around = OU.outsideMap(z.map, c.route);
  }
  if (c.ok) { const fs_ = facingSpikes(z.map);
    if (fs_.length) { const H = z.map.length, g = z.map.map(l => [...l]); for (const [cc, rr] of fs_) g[H - 1 - rr][cc] = ".";
      const z2 = Object.assign({}, z, { map: g.map(l => l.join("")), baseEvents: c.events }), c2 = yield z2;
      const l2 = c2.ok ? (c2.slides || []).reduce((a, q) => a + q.skipped, 0) : Infinity, a2 = c2.ok ? OU.outsideMap(z2.map, c2.route) : 1;
      // (and not where a spike closed a prejump: sectiongen closePrejumps puts a spike where a late press's walk-off lands, which
      // can stand under the next block; taking it out gave GDLM 110 v10's stair path its prejumps back, g132)
      let pjUp = false; if (c2.ok && l2 <= lazy && a2 <= around + 0.01) try { const GP = require("./genprejump.js"), p0 = GP.prejumpsOf(z), p1 = GP.prejumpsOf(z2); pjUp = !!(p0 && p1 && p1.length > p0.length); } catch (e) {}
      const out = c2.ok && l2 <= lazy && a2 <= around + 0.01 && !pjUp;
      console.log(`   s${sI} seed ${seed}: ${fs_.length} spike(s) pointing into a platform -> ${out ? "taken out" : pjUp ? "kept (they close prejumps)" : "kept (the section needs them)"}`);
      if (out) { z = z2; c = c2; } } }
  if (z.baseEvents) { z = Object.assign({}, z); delete z.baseEvents; }   // the parent's route was only for the checks above
  return { z, c, lazy, around };
}
function polishSeed(z, check, sI, seed) {
  const g = polishSteps(z, sI, seed); let st = g.next();
  while (!st.done) st = g.next(check(st.value));
  return st.value;
}
// many seeds' polishSteps side by side: each round checks every seed's next map at once (cached ones from MEMO), so a
// batch costs its longest chain of rounds, not the sum. The log lines of each seed are held and printed in seed order.
function polishMany(items, sI, jobs, many = checkMany) {
  const log = console.log, lines = items.map(() => []);
  const gens = items.map((it, i) => { console.log = (...x) => lines[i].push(x.join(" ")); try { const g = polishSteps(it.z, sI, it.seed); return { g, st: g.next() }; } finally { console.log = log; } });
  for (;;) {
    const live = gens.map((q, i) => i).filter(i => !gens[i].st.done); if (!live.length) break;
    const need = [...new Set(live.map(i => memoKey(gens[i].st.value)).filter(m => !MEMO.has(m)))];
    const zs = need.map(m => gens[live.find(i => memoKey(gens[i].st.value) === m)].st.value), res = many(zs, jobs);
    need.forEach((m, j) => MEMO.set(m, res[j]));
    for (const i of live) { console.log = (...x) => lines[i].push(x.join(" ")); try { gens[i].st = gens[i].g.next(MEMO.get(memoKey(gens[i].st.value))); } finally { console.log = log; } }
  }
  // the lines go out when the seed is read in order below (polished entries carry them)
  return items.map((it, i) => ({ kk: it.kk, out: Object.assign({}, gens[i].st.value, { lines: lines[i] }) }));
}

let build = function build(brief, o = {}) { BRIEF_SECS = brief.sections || BRIEF_SECS;
  PROF.reset(); const tBuild = Date.now(); const ALIGN_TOL = +(ALIGN_TOL_ENV ?? brief.alignTol ?? 1.5);
  // EXACT MARKS (Evgeni 2026-12-23 on the full Hellgate: "not that many transitions don't hit exactly on the beats"):
  // brief.exactMarks: true -- every section's portal lands on its own mark, never on the half beat before it; a portal more than
  // 2.5 columns early makes the section before again a little longer instead of standing on flat floor (tools/beatmarks.js checks)
  const EXACT = brief.exactMarks === true;
  // LANE JOINS (Evgeni 2026-11-30: "if they finish on a corridor where they are, whats the stich? ... the joining should be just
  // free by design"): brief.corridors: true -- every piece starts and ends in a short closed lane (sectiongen opts.corridor:
  // z.corridors), the next piece is made to start in a lane at the row the last one ends in, and the join is nothing: the two
  // lanes side by side with the portal at the seam. No join columns, no ramp, no climb; each piece is generated to its exact
  // width, so the portal is on the beat with no align pass. A pair whose rows still differ falls back to the old join.
  const CORR = brief.corridors === true;
  // FIXED SEAMS (Evgeni 2026-11-30: "we always want to construct a level in a way so its easy to swap a section from fixed
  // places"): a lane build writes its seams (<out>.seams.json: each section's way out, its lane row and column) and the next
  // build of the same brief holds every section to them -- a piece is ranked on coming out at its seam's row, exactly -- so a
  // section swapped for another seed or type ends where the old one did and every piece after it is reused as it was (same
  // way in, same width: a cache hit). --free-seams: forget them.
  const seamsFile = brief.out ? path.join(ROOT, brief.out.replace(/\.json$/, ".seams.json")) : null;
  let SEAMS = null; if (CORR && seamsFile && !o.dry && !process.argv.includes("--free-seams")) try { const J = JSON.parse(fs.readFileSync(seamsFile, "utf8")); if (J && Array.isArray(J.out)) SEAMS = J; } catch (e) {}
  const seamOut = []; 
  // the level's description is checked by make.js at the very end (GD's limit ~180): fail now, not after the sections (2026-11-29:
  // a 30 s chunk failed there after 38 min of section building)
  if (brief.desc && brief.desc.length > 180) throw new Error(`brief "desc" is ${brief.desc.length} characters (GD's limit is about 180): one or two short sentences for players; notes go in "notes"`);
  const { SP, P, secs } = plan(brief, o);
  // STEP SPEED (2026-12-10): a click-by-click cube / robot runs faster from harder up (tools/stepgen.js tierSpeed); the section takes
  // that speed (never slower than the feel's), so its portal and its columns match the piece. brief.stepSpeed === false = off
  if (brief.stepSpeed !== false) { const SO = ["0.5x", "1x", "2x", "3x"], ST = require("./stepgen.js").tierSpeed;
    for (const s of secs) if (/^step/.test(s.type || "")) { const v = ST(s.mode, s.tier); if (v && SO.indexOf(v) > SO.indexOf(s.speed)) s.speed = v; } }
  // the level's page (tools/progress.js): each stage as it lands, each section playable the moment it is checked
  const PB = o.dry ? null : require("./make.js").slug(brief.name), PGs = (fn, ...x) => { if (PB) try { require("./progress.js")[fn](PB, ...x); } catch (e) {} };
  if (PB && (!o.pre || o.first)) PGs("start", { name: brief.name, brief: o.briefFile || null, song: { id: +brief.song, from: SP.from || 0 } });
  // the parts library (tools/parts.js, PARTS.md): each section, the moment it is checked, playable in GD through ONE preview
  // slot per level ("GDLM P <name>") and in the viewer, while the rest builds. o.parts === false: none (tower floors: towergen
  // hands over whole floors)
  const PTs = PB && o.parts !== false ? (fn, ...x) => { try { require("./parts.js")[fn](PB, ...x); } catch (e) {} } : () => {};
  if (!o.pre || o.first) PTs("begin", { name: brief.title || brief.name, ids: secs.map((_, i) => "s" + (i + 1)), song: { id: +brief.song } });
  PGs("step", "plan", "done", { note: `${secs.length} sections from the song${o.pre ? " (second pass: portals on the beat)" : ""}`, now: "generating sections", next: "join the layout" });
  PGs("step", "sections", "doing");
  for (const [si, s] of secs.entries()) PGs("section", si, { kind: s.kind, mode: s.mode, speed: s.speed, type: s.type, b0: s.b0, b1: s.b1, t0: +((s.b0 - 1) * P).toFixed(2), t1: +((s.b1 - 1) * P).toFixed(2), state: "todo", level: null, solution: null });
  const LC = require("./layoutcheck.js"), nSeeds = o.seeds || 9, minSeeds = Math.min(nSeeds, o.minSeeds ?? 6), seed0 = brief.seed || 7;
  // columns: each section ends where its song section ends (joins come out of the section's own length)
  let col = 0, prev = null, prevSpeed = "1x";
  // and the rows each type can come in at (probed once a type and speed: its planned way in asked at the bottom and the top),
  // so a section is also scored on leaving where the NEXT one can come in (both sides of a seam aim at it)
  const ENTRY_RANGE = new Map(), motifBpm = type => /^motif/.test(type) ? { bpm: 140 } : {};
  // (as drafts: only the row the plan comes in at is read, and it is the same row without the passes after the plan -- every type
  // at its speeds, 33 of 33 the same, in a third of the time; 44 s of a section swap were these pieces, 2026-12-23)
  // several asks, not only the two ends: a type can clamp an out-of-range ask to a row in its middle (flappy: 99 -> 1)
  const entryAsks = (type, speed) => [[0], [2], [4], [6], [8], [99]].concat(TALL_OK.has(type) ? [[8, TALL_ROWS], [99, TALL_ROWS]] : [])
    .map(([entry, rows]) => GC.make(SG, type, Object.assign({ cols: 40, seed: 1, tier: "normal", speed: BPS[speed] / BPS["1x"], window: false, entry, draft: true }, motifBpm(type), rows ? { rows } : {})));
  const pinnedAt = i => !!(o.pins && o.pins[i]), aimsOut = s => EXIT_AIM.has(s.type) || (brief.doors !== false && BANDED.has(s.mode));
  const entryRange = (type, speed) => { const k = type + "|" + speed; if (ENTRY_RANGE.has(k)) return ENTRY_RANGE.get(k);
    let v = null; try { const PR = require("../lib/planreplay.js"), { GD } = require("./io.js");
      // the trial pieces of every type this build will ask about made side by side at the first ask: one type after another they
      // were 50 s of a section swap's 5 min, each type's 6-8 pieces waiting on its slowest one (2026-12-23)
      if ((o.jobs || 1) > 1 && process.env.GDLM_GENPAR !== "0") { const ask = [[type, speed]];
        if (!ENTRY_RANGE.size) for (let i = 1; i < secs.length; i++) if (secs[i].type && secs[i].type !== "entrance" && (!pinnedAt(i - 1) || aimsOut(secs[i - 1]))) ask.push([secs[i].type, secs[i].speed]);
        GC.prefetch(GC.record(() => { for (const [t, sp] of ask) try { entryAsks(t, sp); } catch (e) {} }), o.jobs); }
      const got = entryAsks(type, speed).filter(Boolean).map(z => { const p = PR.replay(Object.assign({}, z, { speedName: speed }), { GD, SJ }).path, q = p && p.find(q => q[0] >= 1); return q ? Math.round(q[1]) : null; }).filter(x => x != null);
      if (got.length) v = { lo: Math.min(...got), hi: Math.max(...got) }; } catch (e) {}
    ENTRY_RANGE.set(k, v); return v; };
  const ENTRY_OFF = new Map();   // per type: the planned way-in row minus the entry asked (see MATCHED SEAMS), learned as seeds come
  let nBad = 0, spawnRow = 0; const secTimes = [], chosen = [], parts = [], tiles = [], portals = [], report = [], offsets = {}, extra = [], arrivals = [], freeChannels = {};
  // the portal on the beat (Evgeni on GDLM 78 v9: "on 40.49 there is a big beat, but we still didnt enter the portal ... it needs to
  // match the speed (even entering the speed very slightly before the song)"): the next section's join and portal wall used to
  // start AT the song's section change, so its portal came LEAD + join + 1 columns late (13 columns, 1.2 s, at 40.5 s). Now each
  // section ends PRE columns before the change when a portal follows, so the wall lands on the beat; the timeline is kept
  // absolute (tcol), so no drift builds up.
  // ... and a section with its own speed portals inside (a click-by-click piece's fast stretch, a swing's or wave's speed gate) runs
  // through its columns in less time than its own speed says: the columns that saves go onto the time line, so what comes after
  // still lands on the music (2026-12-23; before, every section after such a piece came early by up to ~0.5 s each)
  let tcol = 0;
  const sped = (map, speed) => { const V = { "0": "0.5x", "1": "1x", "2": "2x", "3": "3x", "4": "4x" }, HALF = { "0": 17, "1": 16.5, "2": 25.5, "3": 32.5, "4": 34 }, at = []; let v = speed, c0 = 0, d = 0;
    for (let c = 0; c < map[0].length; c++) for (const l of map) if (V[l[c]]) { at.push([c + 0.5 - (HALF[l[c]] + 15) / 30, V[l[c]]]); break; }
    for (const [c, n] of at.concat([[map[0].length, null]])) { d += Math.max(0, c - c0) * (1 - BPS[speed] / BPS[v]); c0 = c; if (n && BPS[n]) v = n; } return d; };
  const portalNext = (a, b) => b && (a.mode !== b.mode || a.speed !== b.speed || FLIPS.has(a.mode));
  // o.pre[si]: this section's own lead, from a first pass (the join's length is known only once the next section exists)
  // LOCAL ALIGN (2026-11-30, "regenerate full hellgate in like 5 minutes"): a join that would put its portal 1+ columns late
  // re-makes only the section before it, with its lead moved by the miss (localPre), and goes on from there -- two sections
  // made again, not a whole pass over every section after it. Each join gets up to 2 such redos; brief.localAlign: false = off
  // A section of 16 columns is at its shortest (genRaw00): a late portal after it cannot be pulled in by making it again
  // (Hellgate 3:51's 3.7 s glide, 2026-12-22: 12 columns late three times over, the pool after it searched each time)
  const motifBank = {}, motifFrom = {};   // the patterns played so far: step type -> bar id -> its clicks (tools/stepgen.js design.bank)
  const localPre = {}, redos = {}, early = {}, EARLY_M = 2, snaps = [];   // (EARLY_M: how far past the tolerance the guessed join must miss)
  // REDO THE PICK, NOT THE POOL (2026-12-13, the 5-floor tower timing run: each redo made the whole seed pool of the section
  // before again -- 4-9 pools a floor, ~55 s each): a redo re-makes the seed that section picked (picked[si]) at its new lead;
  // only when that seed no longer solves at the new width is the pool searched again. brief.redoPool: true = the old way
  const picked = {}, redoPin = {}, restoreTo = q => { col = q.col; tcol = q.tcol; tPrev = q.tPrev; prev = q.prev; prevSpeed = q.prevSpeed;
    [tiles, portals, report, extra, arrivals, aligned, chosen, parts].forEach((arr, i) => { arr.length = q.n[i]; });
    for (const k of Object.keys(offsets)) if (!q.off.has(k)) delete offsets[k]; };
  const preSeen = [], preLearn = () => { if (!preSeen.length) return PRE; const v = preSeen.slice().sort((a, b) => a - b); return v[v.length >> 1]; };
  const preOf = si => CORR ? 0 : (localPre[si] != null ? localPre[si] : o.pre && o.pre[si] != null ? o.pre[si] : preLearn()), aligned = [];
  let tPrev = 0;
  sections: for (let si = 0; si < secs.length; si++) { const s = secs[si];
    snaps[si] = { col, tcol, tPrev, prev, prevSpeed, type: s.type, n: [tiles.length, portals.length, report.length, extra.length, arrivals.length, aligned.length, chosen.length, parts.length, secTimes.length], off: new Set(Object.keys(offsets)) };
    tPrev = tcol; tcol += s.secs * BPS[s.speed];
    const pin = redoPin[si] ? redoPin[si] : o.pins && o.pins[si] && !(o.avoid && o.avoid.has(o.pins[si].seed)) ? o.pins[si] : null;
    // THE SECTION HEARS ITS SONG (2026-12-23, knowledge/levels/play_flow.md; Evgeni: "the speed of changes", "slow and dynamic sections
    // not balanced", "small repetitions ... repeating in music also reappears in the gameplay"): a click-by-click piece gets the song's
    // loudness along its own bars (tools/songenergy.js), so calm bars get fewer clicks and loud ones more; the bars that come back
    // (tools/songrepeat.js) with the patterns earlier parts of the same mode played on them, so the play comes back too; and one faster
    // stretch: into the next section when that one has the next speed up (it runs on, no portal back and no speed portal at the join),
    // else from Hard up at the loudest part (never in two sections running). What was given is kept in the pin (`music`), so a pinned
    // section comes out as it was. brief.sectionMusic: false, or a section's own design.energy / speedIn / phrases = other choices
    s.music = brief.sectionMusic === false || (pin && !pin.music) ? false : pin && typeof pin.music === "object" ? pin.music : {}; let extraCols = 0;
    if (s.music && /^step/.test(s.type)) { const own = s.design0 || (s.design0 = s.design || {}), D = Object.assign({}, brief.design || {}, own), t0 = (SP.from || 0) + (s.b0 - 1) * P, SE = require("./songenergy.js"), add = {}, next = secs[si + 1];
      if (pin && Object.keys(s.music).length) Object.assign(add, s.music);
      else { const key = [`custom_${brief.song}`, String(brief.song)].find(k => SE.curve(k)), E = key && SE.of(key, t0, t0 + s.secs, Math.max(4, Math.round(s.secs / 0.8)));
        if (E && D.energy == null) add.energy = E;
        if (D.phrases == null) { const RP = require("./songrepeat.js"), K = [`custom_${brief.song}`, String(brief.song)].find(k => RP.bars(k)), off = (col - tPrev) / BPS[s.speed], ph = K && RP.of(K, t0, t0 + s.secs);
          const F = (ph || []).map(p => ({ from: +Math.max(0, p.from - off).toFixed(3), to: +(p.to - off).toFixed(3), id: p.id })).filter(p => p.to > p.from + 0.5);
          if (F.length) { add.phrases = F; const B = motifBank[s.type]; if (B && F.some(p => B[p.id])) add.bank = Object.fromEntries(F.filter(p => B[p.id]).map(p => [p.id, B[p.id]])); } }
        if (D.speedIn == null && s.secs >= 6) { const runOn = next && next.speed === { "0.5x": "1x", "1x": "2x", "2x": "3x" }[s.speed] && !/^(ship|ufo|wave|swing)$/.test(next.mode);
          if (runOn) { add.speedIn = 1; add.speedStay = true; add.speedAt = +Math.max(0.1, Math.min(0.6, 1 - 4.8 / s.secs)).toFixed(2); }
          else if (E && Math.max(...E) - Math.min(...E) >= 0.2 && /^(hard|harder|insane|extreme)$/i.test(s.tier) && !(secs[si - 1] && secs[si - 1].design && secs[si - 1].design.speedIn) && (s.speed === "1x" || s.speed === "2x" && /^(insane|extreme)$/i.test(s.tier))) {
            const m = [0, 1, 2].map(k => { const p = E.slice(Math.floor(E.length * k / 3), Math.ceil(E.length * (k + 1) / 3)); return p.reduce((x, y) => x + y, 0) / p.length; }), k = m.indexOf(Math.max(...m));
            add.speedIn = 1; add.speedAt = [0.1, 0.32, 0.5][k]; } } }
      s.music = add; if (Object.keys(add).length) { s.design = Object.assign({}, own, add);
        console.log(`   s${s.i}: ${add.energy ? "loudness " + add.energy.join(" ") : "no loudness"}${add.speedIn ? `, a faster stretch from ${Math.round(add.speedAt * 100)}%${add.speedStay ? " on into the next section" : ""}` : ""}${add.phrases ? `, bars ${add.phrases.map(p => p.id + (add.bank && add.bank[p.id] ? "*" : "")).join(" ")}` : ""}`); }
      // (the faster stretch eats columns: the piece is made that much longer, so its end stays on the music)
      if (s.design && s.design.speedIn) { const up = { "0.5x": "1x", "1x": "2x", "2x": "3x", "3x": "2x" }[s.speed]; extraCols = (BPS[up] - BPS[s.speed]) * (s.design.speedStay ? Math.max(4.7, (1 - (s.design.speedAt || 0.5)) * s.secs) : 4.7); } }
    const nb = portalNext(s, secs[si + 1]) ? (secs[si + 1].boomLead || 0) * BPS[s.speed] : 0;   // a big boom next: the portal earlier (BIG BOOMS)
    const endCol = Math.max(col + 16, tcol + extraCols - (portalNext(s, secs[si + 1]) ? preOf(si) + nb : 0));
    const beatCols = P * BPS[s.speed];
    // ULTRA SYNC (brief.hits: true | {min}; Evgeni 2026-11-29: "some ultra synced hellgate easy layout just to play"): the
    // generators press on the song's real hits (tools/sectionbeats.js, knowledge/song_notes), not a plain beat grid; the
    // hits are put where the section's map starts (col), which may sit a little off its time column (tPrev)
    const hitsOpt = brief.hits ? (() => { const H = brief.hits === true ? {} : brief.hits, key = H.key || "custom_" + brief.song;
      const from = SP.t0 + (s.b0 - 1) * P, d = col - tPrev, k = BPS[s.speed] / BPS["1x"];
      const bs = require("./sectionbeats.js").songBeats(key, from, from + s.secs + 1, { min: H.min ?? 0.5 });
      return { beats: bs.map(b => ({ t: +((b.t * BPS[s.speed] - d) / (311.58 / 30) ).toFixed(4), s: b.s })).filter(b => b.t >= 0) }; })() : {};
    // ONE SECTION AT A TIME (`pin`, above; --section, 2026-12-01: "any section swapped between fixed entry and exit points, rebuilding only
    // that piece"): a pinned section (o.pins[si] = {seed, kk, tier}, the last build's pick) is made from that one seed, as it
    // was picked, so it comes out as before and every check of it is a cache hit; a pin whose seed the join check or a reroll
    // has since left out is dropped (the section searches as usual)
    let best = null, tier = pin && pin.tier ? pin.tier : s.tier; const secT0 = Date.now(), secP0 = Object.assign({}, PROF.t);
    PGs("section", si, { state: "doing" }); PGs("now", `section ${si + 1} of ${secs.length}: ${s.type} (${s.mode})`);
    // MORE CLICKS ASKED, MORE CLICKS PICKED (g203, Evgeni 2026-12-21 on Hellgate 1:34 v24: "i would prefer slightly more cps in general"):
    // a pace over 1 (brief.pace, a section's pace, design.pace) made the generators click faster, but the pick between seeds valued a
    // press at ~3 points beside 80 for a patch, so the calmer seeds won and v25 had v24's clicks: with a pace asked each press a second
    // short of it costs PACE_W
    const paceAsk = (s.pace || brief.pace || 1) * ((s.design && s.design.pace) || 1), PACE_W = 400;
    const floor = floorOf(s.mode, s.tier, s.type), cpsOf = c => c.ok ? c.presses / Math.max(1, s.secs) : 0;
    const preZ = new Map(), polished = new Map(), gz = new Map(); let rank = null, jnGuess = null, DRAFT = false; const EO0 = new Map(ENTRY_OFF);
    const rankSeeds = (genBoth, genBoth0, runTwice) => { const pool = Math.max(nSeeds, brief.seedPool ?? (/^step/.test(s.type) ? STEP_POOL : RUN_PLAN.has(s.type) ? 8 : 16)), ids = [...Array(pool).keys()];
      if (pin || s.seed != null || o.dry || brief.match === false || (!prev && !secs[si + 1])) return ids;
      // DRAFTS FOR THE POOL (2026-12-06: spider / ufo / robot pools took 600-710 s): the pool is ranked on where each seed's
      // planned presses come in and go out, which sectiongen's finishing passes (orb clicks, free-click tightening, slide
      // closing, hazard gaps) keep as they are, so the pool is made as drafts (2-6x faster) and only the seeds that get
      // checked are made in full. brief.draftPool false / GDLM_DRAFT=0 = off.
      // (not for click-by-click types: a stepgen draft costs as much as the piece -- its clicks are placed by the real physics
      // either way -- so a draft pool made every checked seed twice, 2026-12-12)
      DRAFT = brief.draftPool !== false && process.env.GDLM_DRAFT !== "0" && !/^(step|smooth|motif)/.test(s.type);   // (nor for the smooth flyers and the motif wave: 2-6 s either way, 2026-12-23)
      try {
      const nx = secs[si + 1], held = SEAMS && SEAMS.out.length === secs.length && nx && SEAMS.out[si] != null ? SEAMS.out[si] : null, nr = nx && nx.type !== "entrance" ? (held != null ? { lo: held + 1, hi: held - 1 } : entryRange(nx.type, nx.speed)) : null, miss = {};
      // the pool generated in parallel first (--jobs): a recording pass finds each seed's generator calls that are not on disk
      // yet, tools/gen_batch.js makes them in child processes, and the loop below then reads them from the cache; round after round,
      // as a hit lets a seed get to its next call (re-aimed entry, the join's own width, the faster stretch's columns), until no
      // seed asks for anything new (it stopped after 3 rounds until 2026-12-24: a spider with a faster stretch needs 5 or more,
      // and the rest of its pool was made one seed after another in the parent, about a minute of a 7 min build). What the loop learns on the way
      // (the entry offset, the join guess) is put back after each recording, so the choice is the one a serial run makes.
      if (o.jobs > 1 && genBoth0 && GC.prefetch && process.env.GDLM_GENPAR !== "0") PROF.time("seed pool: parallel generation", () => { for (let round = 0; round < PRE_ROUNDS; round++) {
        const eo = new Map(ENTRY_OFF), jg = jnGuess, todo = GC.record(() => { for (const kk of ids) try { runTwice(rank0(kk), kk); } catch (e) { if (process.env.GENPAR_DEBUG) console.log("   prefetch record: " + e.stack.split("\n").slice(0, 3).join(" | ")); } });
        ENTRY_OFF.clear(); for (const [a, b] of eo) ENTRY_OFF.set(a, b); jnGuess = jg;
        if (!todo.length) break; GC.prefetch(todo, o.jobs); PROF.add("seed pool: generated in parallel", 0, todo.length); } });
      const g0 = PROF.t.generation || 0; PROF.time("seed pool (incl. its generation)", () => { for (const kk of ids) { const z = genBoth(rank0(kk), kk), e = plannedEnds(z);
        miss[kk] = !e ? 99 : CORR && prev && prev.lane ? (e.in == null ? 99 : Math.abs(e.in - prev.lane.row) > LANE_STEP_MAX ? 20 : Math.abs(e.in - prev.lane.row)) + (nr && e.out != null ? Math.max(0, nr.lo - e.out - 1, e.out - nr.hi - 1) : 0) : (prev && prev.exitRow != null && e.in != null ? Math.max(0, Math.abs(e.in - prev.exitRow) - 1) : 0) + (nr && e.out != null ? Math.max(0, nr.lo - e.out - 1, e.out - nr.hi - 1) : 0); } }); PROF.add("seed pool: its generation", (PROF.t.generation || 0) - g0, 0);
      const order = ids.slice().sort((a, b) => miss[a] - miss[b] || a - b), good = ids.filter(kk => miss[kk] === 0).length;
      console.log(`   s${s.i}: ${pool} seeds generated, ${good} meet both seams within a row${prev && prev.exitRow != null ? ` (in at ${prev.exitRow}` : " ("}${nr ? `${prev && prev.exitRow != null ? ", " : ""}${held != null ? `out at ${held}, its fixed seam` : `out at ${nr.lo}-${nr.hi}`} for the ${nx.type})` : ")"}`);
      return order; } finally { DRAFT = false; } }, rank0 = kk => s.seed != null ? s.seed + kk : seed0 * 100 + s.i * 10 + (kk < 10 ? kk : 50000 + kk);
    // MATCHED SEAMS: the row this section is asked to come in at (null = a free entry) and where a piece's planned presses
    // really come in (the first route point past column 1, as layoutcheck's route and the climb below read it)
    // (2026-12-05, GDLM 110 v3: the flying sections' joins ran 11-13 columns, 1.1-1.25 s: the ship's seed was one of the random-
    // entry third, so the join climbed 2 x rows + 2 columns to reach it. A flying section's way in is always aimed at the exit
    // door now -- its variety comes from the exit rows; a cube / robot / ball takes a step in the join's ramp for a column or two)
    const DOORS = brief.doors !== false && brief.match !== false;
    const entryTarget = (seed, kk) => CORR && prev && prev.lane ? prev.lane.row : !prev || prev.exitRow == null || s.type === "entrance" || brief.match === false || (!DOORS && kk % 3 === 2 && !BANDED.has(s.mode)) ? null
      : Math.max(0, prev.exitRow + (DOORS ? 0 : [0, 1, -1, 0][((seed * 2654435761) >>> 0) % 4]));
    const plannedEnds = z => { if (!z) return null; if (CORR && z.corridors) return { in: z.corridors.start ? z.corridors.start.row : null, out: z.corridors.end ? z.corridors.end.row : null }; try { const p = require("../lib/planreplay.js").replay(Object.assign({}, z, { speedName: s.speed }), { GD: require("./io.js").GD, SJ });
      // a plan that dies on the way (common in the flying types: the solver finds a way the plan did not) still tells where it
      // comes in; its way out is then the generator's own planned path (z.path, the route's units)
      if (!p) return null; const W = z.map[0].length, a = p.path.find(q => q[0] >= 1), b = p.ok ? p.path.filter(q => q[0] <= W).pop() : Array.isArray(z.path) && z.path.length ? z.path.filter(q => q[0] <= W).pop() : null;
      return { in: a ? Math.round(a[1]) : null, out: b ? Math.round(b[1]) : null }; } catch (e) { return null; } };
    const plannedEntry = z => { if (!z) return null; if (CORR && z.corridors && z.corridors.start) return z.corridors.start.row; try { const p = require("../lib/planreplay.js").replay(Object.assign({}, z, { speedName: s.speed }), { GD: require("./io.js").GD, SJ }).path, q = p && p.find(q => q[0] >= 1); return q ? Math.round(q[1]) : null; } catch (e) { return null; } };
    // is this section's arrival new (see joinPad)? then the extra tail columns after the portal
    const isNew = cur => !!prev && ((s.mode === "cube-ud" ? "cube" : s.mode) !== prev.mode || s.speed !== prevSpeed || FLIPS.has(prev.raw) ||
      Math.abs(SJ.floorEdge(cur.T, 0, "L") - SJ.floorEdge(prev.cur.T, prev.cur.w - 1, "R")) >= 3);
    const settleOf = cur => brief.settle === false || !isNew(cur) ? 0 : Math.max(0, Math.round((typeof brief.settle === "number" ? brief.settle : SETTLE_S) * BPS[s.speed]) - (TAIL0 - 2));
    // THE JOIN'S LENGTH GUESSED BEFORE THE FIRST SEED (2026-12-24): all seeds of a section leave the same join (7 to 14 columns), but each
    // was first made for a join of 4, so a third of every pool was made at a width nobody wanted. The type's small trial pieces
    // (entryRange) already show it: the one that comes in nearest the section before, put behind it.
    const joinGuess = () => { if (!prev || CORR || pin || o.dry || brief.match === false || s.type === "entrance") return null;
      try { const tgt = entryTarget(0, 0); let at = null, z = null; entryRange(s.type, s.speed);
        for (const q of entryAsks(s.type, s.speed)) { const e = q && q.map ? plannedEntry(q) : null; if (e != null && (at == null || Math.abs(e - (tgt ?? e)) < Math.abs(at - (tgt ?? at)))) { at = e; z = q; } }
        if (!z) return null; if (DOORS && tgt != null && at < tgt && GROUND_DOOR.test(s.mode)) z = require("../lib/combo.js").raise(z, Math.min(DOOR_RAISE, tgt - at));
        const cur = { T: tilesOf(z.map), w: z.map[0].length, h: z.map.length, mode: s.mode };
        return joinPad(prev.cur, cur, settleOf(cur), null, 0, FLYM.test(prev.mode) ? prev.exitRow : null); } catch (e) { return null; } }, joinFirst = () => (JG === undefined ? JG = joinGuess() : JG) ? JG.n : 4;
    let JG;
    // THE SECTION BEFORE FIRST, THEN THIS ONE'S SEEDS (2026-12-24, PERF.md "Pools searched for nothing"): when a section's portal missed its beat the
    // section before was made again (one seed, ~4 s), but only after this section's whole pool had been made, checked and thrown away (~26 s; 5
    // times in GDLM 131's build, 149 of its 513 s). Its trial pieces give the join's length to a few columns, so a clear miss is
    // known before the first seed. What is left is still judged on the real join below. GDLM_EARLYJOIN=0 = off
    // (never after the real join has spoken: GDLM 141's guess said 13 columns early, the real join 12 late, and the two sent the section before back and forth, each time
    // with a whole pool made again, ~10 min; 2027-01-02)
    { const mode1 = s.mode === "cube-ud" ? "cube" : s.mode;
      if (process.env.GDLM_EARLYJOIN !== "0" && prev && !pin && s.seed == null && !o.dry && !CORR && brief.localAlign !== false && brief.redoPool !== true && (mode1 !== prev.mode || s.speed !== prevSpeed)
        && !(o.pins && o.pins[si - 1]) && picked[si - 1] && !redos[si - 1] && (early[si - 1] || 0) < 3) { joinFirst();
        const late = JG ? col + JG.portalAt - (s.speed !== prevSpeed ? 0.8 : 0) - tPrev : 0;
        if ((late > ALIGN_TOL + EARLY_M || late < -(EXACT ? 2.5 : FLEX) - 0.5 - EARLY_M) && !(late > 0 && prev.map[0].length <= 16)) { early[si - 1] = (early[si - 1] || 0) + 1;
          localPre[si - 1] = Math.max(EXACT ? -16 : 0, preOf(si - 1) + late + 0.5);
          console.log(`   join before s${s.i}: portal about ${Math.abs(late).toFixed(1)} columns ${late > 0 ? "late" : "early"}: s${secs[si - 1].i} made again with its lead ${localPre[si - 1].toFixed(1)} before s${s.i}'s seeds`);
          redoPin[si - 1] = picked[si - 1]; secs[si - 1].type = redoPin[si - 1].type; s.type = snaps[si].type; restoreTo(snaps[si - 1]); si -= 2; continue sections; } } }
    let JN0 = null;
    let goodN = 0; const stopGood = o.stopGood ?? brief.stopGood ?? STOP_GOOD;
    for (let k = pin ? pin.kk : 0; k < (pin ? pin.kk + 1 : nSeeds); k++) {
      // dead time (Evgeni, GDLM 78: "way too much dead time"): after 3 seeds under the tier's clicks a second, a tier harder
      if (!pin && k === 3 && best && best.c.ok && cpsOf(best.c) < floor * 0.7 && capT(STEP[tier]) !== tier) { console.log(`   s${s.i}: ${cpsOf(best.c).toFixed(1)} presses/s, under ${floor}: trying ${STEP[tier]}`); tier = STEP[tier]; }
      const baseSeed = kk => pin ? pin.seed : s.seed != null ? s.seed + kk : seed0 * 100 + s.i * 10 + (kk < 10 ? kk : 50000 + kk), seedOf = kk => baseSeed(rank ? rank[kk] : kk);
      let seed = seedOf(k);
      // and the way OUT aimed at the next section's way in (the generators that take o.exit: the ship), two seeds of three
      const exitAim = kk => { if (!(EXIT_AIM.has(s.type) || (DOORS && BANDED.has(s.mode))) || brief.match === false || (!DOORS && kk % 3 === 2)) return null; const nx = secs[si + 1];
        const nr = nx && nx.type !== "entrance" ? entryRange(nx.type, nx.speed) : null; return nr ? Math.round((nr.lo + nr.hi) / 2) + (!DOORS && kk % 3 ? 1 : 0) : null; };
      // the wave eased (Evgeni on GDLM 78 v10: "the wave is a bit too hard and too cps heavy compared to the rest imo. the gravity
      // portals even boost it further making it unbalanced ... need much more space if possible, later we might tighter it"):
      // a tier under the section's (hard at most), a 7-row tunnel, no gravity pair inside
      const wave = (s.type === "wave" || s.type === "motifwave"), gt0 = wave ? (WAVE_TIER[tier] || tier) : TYPE_EASE[s.type] ? (DOWN[tier] || tier) : s.mode === "ship" ? (SHIP_TIER[tier] || tier) : tier;
      // REVERSE PLAY one tier down (Evgeni 2026-12-02: "every reverse gameplay is slightly harder than normal"; the model's REV_K,
      // lib/difficulty.js, fitted by tools/revfit.js): an upside-down section (s.ud, cube-ud) is generated a tier easier so it
      // plays at its section's tier, like the fast flying modes; tools/reverseplay.js balance checks the result
      const gt1 = isReverse(s) ? (DOWN[gt0] || gt0) : gt0;
      // MEASURED TIERS (tools/tiercalib.js, Evgeni 2026-12-04 "for all modes"): a type with a row in knowledge/tier_calib.json gets
      // the numeric tier that puts it in the middle of the tier asked (reverse play still one tier down), the knobs stay
      // the tier's; the per-type downshifts above stay for types with no row
      const calD = SG.calibTier ? SG.calibTier(s.type, isReverse(s) ? (DOWN[tier] || tier) : tier, s.mode === "cube-ud") : null;
      const gt = gt1, gTier = calD != null ? calD : gt;   // knobs (orbs, blockers, quick flips) by the tier: orbs / gravity by tier are rules of their own
      // brief.pace / a section's pace: the generators' press density on top of the tier (sectiongen paceMul; the tower's floors, v5)
      const gen = (W, seed, kk = k) => PROF.time("generation", () => { let z = gen0(W, seed, kk);
        // (extraCols counts on a faster stretch of about 4.7 s; a piece that came out without one, or with a longer one, is made again
        // at the width its own stretch asks, else its way out sat 10 columns off the music and the redo swung from late to early)
        for (let n = 0; n < 2 && z && z.map && extraCols; n++) { const off = extraCols - sped(z.map, s.speed); if (Math.abs(off) <= 1.5) break; const z2 = gen0(W - off, seed, kk); if (!z2 || !z2.map) break;
          const o2 = Math.abs(z2.map[0].length - W + extraCols - sped(z2.map, s.speed)), o1 = Math.abs(z.map[0].length - W + extraCols - sped(z.map, s.speed)); if (o2 >= o1) break; z = z2; if (o2 <= 1.5) break; }
        return z; }), gen0 = (W, seed, kk = k) => {
        // MATCHED SEAMS (Evgeni 2026-11-30: "if we are so hard stuck on joining then we need to aim for them to match"): two of
        // every three seeds are generated to come in where the previous section leaves (its exit row, a +-1 row jitter by seed;
        // gravity, speed and mode are set by the wall), measured on the piece's own planned presses (lib/planreplay.js, ms) and
        // regenerated once or twice with the entry moved by the miss; the third seed keeps a random entry for variety, and the
        // seed score below takes 15 a row off an entry 3+ rows from the exit (one that needs a climb); a flying section (BANDED) aims every seed
        const tgt = entryTarget(seed, kk); if (tgt == null) return genRaw(W, seed, kk);
        let e = tgt - (ENTRY_OFF.get(s.type) || 0), z = genRaw(W, seed, kk, e), ep = plannedEntry(z);
        for (let t = 0; t < (CORR ? 3 : 2) && z && ep != null && Math.abs(tgt - ep) > (CORR ? 0 : 1); t++) { ENTRY_OFF.set(s.type, ep - e);
          const e2 = e + tgt - ep, z2 = genRaw(W, seed, kk, e2), ep2 = plannedEntry(z2);
          if (!z2 || ep2 == null || Math.abs(tgt - ep2) >= Math.abs(tgt - ep)) break; z = z2; e = e2; ep = ep2; }
        // the box raised to the door (lib/combo.js raise): a ground piece that can't come in as high gets solid rows under it
        if (DOORS && z && z.map && ep != null && ep < tgt && GROUND_DOOR.test(s.mode)) { const dy = Math.min(DOOR_RAISE, tgt - ep);
          const z2 = require("../lib/combo.js").raise(z, dy); for (const kx of ["genArgs", "tier"]) { const dsc = Object.getOwnPropertyDescriptor(z, kx); if (dsc) Object.defineProperty(z2, kx, dsc); }
          if (z.genArgs) z2.genArgs = Object.assign({}, z.genArgs, { raise: dy }); z = z2; }
        return z; },
      genRaw = (W, seed, kk = k, ent = null) => { if (CORR) { let z = genRaw0(W - 4, seed, kk, ent); const d = z && z.map ? Math.round(W) - z.map[0].length : 0;
          if (z && d) { const z2 = genRaw0(W - 4 + d, seed, kk, ent); if (z2 && z2.map && Math.abs(Math.round(W) - z2.map[0].length) < Math.abs(d)) z = z2; } return z; }
        return genRaw0(W, seed, kk, ent); },
      // FLY ROOM (Evgeni 2026-12-01 on TowerOfSkill v21: "the ship wave corridors still too hard ... 2 gaps wider, then somewhere 1 gap
      // wider. and the current is like extreme. a lot of time if i just slide on the wall i die"): brief.flyRoom = {tier: rows} more
      // room in ship / wave corridors (sectiongen o.roomAdd, the wave's gap). TowerOfSkill v22 was built with it; since then sectiongen
      // widens every ship / wave by tier itself (WIDEN), so towerlab no longer sets it (it would double)
      flyRoom = brief.flyRoom && (s.mode === "ship" || s.mode === "wave") ? (brief.flyRoom[s.tier] ?? brief.flyRoom[tier] ?? 0) : 0,
      // a piece remembers the width and entry it was generated at (z.genArgs, not enumerable: never part of a check's key), so
      // a pinned section (--section, towerlab --section) is generated again from exactly those, not from this build's guesses
      // (the join-length guess and the learned entry offset depend on the seeds tried before it: pinned pieces came out a
      // column wider or narrower, 2026-12-01)
      genRaw0 = (W, seed, kk = k, ent = null) => { const z = genRaw00(W, seed, kk, ent);
        if (z && typeof z === "object") Object.defineProperty(z, "genArgs", { value: { W: Math.round(W), ent, kk }, enumerable: false, configurable: true, writable: true }); return z; },
      genRaw00 = (W, seed, kk = k, ent = null) => { const gopts = Object.assign({ ...(RUNX || {}), ...(DRAFT ? { draft: true } : {}), cols: Math.max(16, Math.round(W)), ...(CORR ? { corridor: true } : {}), seed, tier: gTier, ...(calD != null ? { ease: false, calib: false } : {}), ...(ent != null ? { entry: ent } : {}), ...(exitAim(kk) != null ? { exit: exitAim(kk) } : {}), ...(rowsOf(s) ? { rows: rowsOf(s) } : kk >= 10 && TALL_OK.has(s.type) ? { rows: TALL_ROWS } : {}), ud: !!s.ud, ...(s.ud && s.mode === "ufo" ? { reverse: true } : {}), ...(s.reverse != null ? { reverse: s.reverse } : {}), beatCols, speed: BPS[s.speed] / BPS["1x"], window: false, blockers: s.blockers ?? brief.blockers ?? BLOCK_SHARE[gt] ?? 0, quickFlip: s.quickFlip ?? brief.quickFlip ?? QUICK_FLIP[gt] ?? 0, orbs: s.orbs ?? brief.orbs ?? ORB_RATE[gt] ?? 0.3, orbKinds: s.orbKinds || brief.orbKinds || ORB_KINDS_T(gt), releaseWin: true, knobTier: gt, ...((s.design || brief.design) ? { design: Object.assign({}, brief.design || {}, s.design || {}) } : {}), ...((s.speedGates ?? brief.speedGates) === false ? { speedGates: false } : {}) }, (s.pace || brief.pace) ? { paceMul: s.pace || brief.pace } : {}, hitsOpt, wave ? { gap: WAVE_GAP + flyRoom, grav: false } : {}, flyRoom && !wave ? { roomAdd: flyRoom } : {}, s.gen || {}); const z = GC.make(SG, s.type, gopts, { anyCode: !!pin }); if (!z) return z;
        if (z && typeof z === "object" && z.tier == null) Object.defineProperty(z, "tier", { value: gt, enumerable: false, configurable: true, writable: true });   // blockSlide's wall margin by tier
        if (s.mode === "cube-ud" && !z.map.some(l => (/^step/.test(s.type) ? /[GBE]/ : /G/).test(l))) {   // a click-by-click cube flips by blue / green orbs too   // upside down needs a G portal inside: another flipping type
          // a click-by-click cube with no flip at this width: the same type again, gravity acts weighted up, a few seeds -- never
          // the old stair path (Evgeni 2026-12-14: its 1-wide pillars = "jumps into 1 gap timings"; the beat pass made Hellgate v13's
          // s0 again at another width and fell back to it)
          if (/^step/.test(s.type) && brief.clickByClick !== false) {
            for (let j = 1; j <= 4; j++) { const z2 = GC.make(SG, s.type, Object.assign({}, gopts, { seed: seed + 1000 * j, design: Object.assign({}, gopts.design || {}, { grav: 1 }) }), { anyCode: !!pin });
              if (z2 && z2.map && z2.map.some(l => /[GBE]/.test(l))) return z2; }
            return kk > 1 ? z : null; }
          for (const k2 of ["my-mwz1637w", "staircase", "closecube"]) { if (k2 === s.type) continue;
            const z2 = GC.make(SG, k2, Object.assign({ cols: Math.max(16, Math.round(W)), ...(CORR ? { corridor: true } : {}), seed, tier, beatCols, speed: BPS[s.speed] / BPS["1x"], window: false }, hitsOpt), { anyCode: !!pin });
            if (z2.map.some(l => /G/.test(l))) { s.type = k2; return z2; } }
          return kk > 1 ? z : null; }   // none flips at this length: the plain cube after a few tries
        if (z && (s.mode === "ship" || s.mode === "wave")) z.map = closeBelow(z.map);
        return z; };
      // THE CHECK RUNS UP FROM THE REAL EXIT FLOOR (g158, 2026-12-13): a low ground exit under a flying piece (lib/scenejoin.js
      // fromLow: the walking floor kept to the portal, the flyer rises in the air) is checked -- and its route, the level's
      // seedPresses, found -- with the run-up on the floor the section before really leaves on (z.runFloor, planreplay / layoutcheck),
      // not on the ground: checked from the ground, every RainbowRoad v15 wave seed arrived a row off in the level and died
      const runOn = z => { if (!z || !z.map) return z; let f = null;
        // (and in the mode it leaves in: a ball -> wave join is not a cube walking a ramp; RainbowRoad v15 s5: four wave seeds
        // checked from a cube died 1 column past their join in the level, where a ball rolled in)
        let m = null, rr = null, post = 0, shift = 0;
        if (prev && prev.cur && prev.mode !== s.mode && /^(ship|wave|ufo|swing)$/.test(s.mode) && /^(cube|robot|ball|spider)$/.test(prev.mode || "")) try {
          const T = tilesOf(z.map), xr = prev.mode ? prev.exitRow : null;   // (as joinPad: the same join, joinPrev)
          const nx = { T, w: z.map[0].length, h: z.map.length, mode: s.mode }, jj = SJ.join(joinPrev(prev.cur, xr), nx); f = jj.exitFloor; m = prev.mode; rr = SJ.ceilEdge(prev.cur.T, prev.cur.w - 1, prev.cur.h, "R");
          // (and with the level's tail: joinPad puts flat columns after scenejoin's core and moves the portal into them -- g184 round
          // 3, Hellgate v15 s10: the level's ramp stood 6 columns before the ship portal, the check's 4, so the level's cube walked in
          // at rest and the check's flew in off the ramp's top, 0.6 row and vy -2.8 apart, and the plan died 20 blocks in)
          const jp = joinPad(prev.cur, nx, settleOf(nx), null, 0, xr, s.tier), pc0 = jj.portal ? jj.portal.c : jj.n - 1;
          post = Math.max(0, jp.n - jp.lead - jj.n); shift = jp.portalAt - jp.lead - pc0; } catch (e) {}
        if (post) z.runPost = post; else delete z.runPost; if (shift) z.runShift = shift; else delete z.runShift;
        if (f) z.runFloor = f; else delete z.runFloor; if (m && m !== "cube") z.runMode = m; else delete z.runMode; if (rr != null) z.runRoof = rr; else delete z.runRoof; return z; };
      // (each seed, of every type since 2026-12-24, starts from the guesses the section began with, never from what the seed before it learned:
      // the seeds then do not depend on each other, so the parallel pre-pass finds every one of their calls)
      const runTwice = (sd, kk = k) => { ENTRY_OFF.clear(); for (const [q, b] of EO0) ENTRY_OFF.set(q, b); jnGuess = null; return runUp(runOn(genBoth0(sd, kk)), sd, kk); },
        genBoth = (sd, kk = k) => { const gk = sd + "|" + gt + (DRAFT ? "|d" : ""); if (gz.has(gk)) return runOn(gz.get(gk)); const z = runTwice(sd, kk); gz.set(gk, z); return z; },
        // A FLIGHT PLANNED FROM THE REAL RUN-UP (g184, Hellgate v15 2026-12-20): a piece that flies its own plan (smoothship) is
        // made again with the run-up runOn found (the floor / mode / roof the section before leaves on), so its presses are the
        // flight the level really has; planned from the ground run-up, v15's ship came in off a jump from 5 rows up, its plan died
        // in the level and the join check patched 4 s of it with 0-tick taps
        runUp = (z, sd, kk) => { if (!z || !z.map || !RUN_PLAN.has(s.type) || !(z.runFloor || z.runMode || z.runRoof != null || z.runPost || z.runShift)) return z;
          RUNX = { runFloor: z.runFloor, runMode: z.runMode, runRoof: z.runRoof, runPost: z.runPost, runShift: z.runShift }; let z2 = null; try { z2 = runOn(genBoth0(sd, kk)); } catch (e) { z2 = null; } finally { RUNX = null; }
          return z2 && z2.map ? z2 : z; },
        // the piece's width is the room left after the join, and the join's length depends on the piece's first columns:
        // generated once at the width the last seed's join left (JN_GUESS; the first seed: joinFirst), again only when its own join
        // comes out another length (2026-11-30: every seed was generated twice, half of all generation)
        genBoth0 = (sd, kk = k) => { if (pin && pin.gen) { let z = genRaw0(pin.gen.W, sd, pin.gen.kk ?? kk, pin.gen.ent); if (z && pin.gen.raise) { const ga = z.genArgs; z = require("../lib/combo.js").raise(z, pin.gen.raise); Object.defineProperty(z, "genArgs", { value: Object.assign({}, ga, { raise: pin.gen.raise }), enumerable: false, configurable: true, writable: true }); }
          if (z) { z.speedName = s.speed; if ((!RAW_PLAN || RAW_PLAN.has(s.mode)) && !o.dry && brief.rawCandidates !== false) z.noNatural = true; } return z; }
          const g = prev && !CORR ? (jnGuess ?? (JN0 ??= joinFirst())) : 0; let z = gen(endCol - col - g, sd, kk); if (!z) return null;
        const cur = { T: tilesOf(z.map), w: z.map[0].length, h: z.map.length, mode: s.mode };
        const st = CORR && prev && prev.lane && z.corridors ? laneStep(prev.lane, z.corridors.start, prev.mode, s.mode === "cube-ud" ? "cube" : s.mode) : null;
        const jn = prev && !CORR ? joinPad(prev.cur, cur, settleOf(cur), null, 0, FLYM.test(prev.mode) ? prev.exitRow : null).n : st ? st.n : 0; if (prev && !CORR) jnGuess = jn;
        if (jn !== g) z = gen(endCol - col - jn, sd, kk);
        // lane joins: the level's start ramp (below) takes columns off the first piece, so it is made that much shorter
        if (CORR && !prev && z && s.type !== "entrance" && (s.mode === "cube" || s.mode === "cube-ud")) { const T0 = tilesOf(z.map), fl = Math.max(0, ...T0.filter(q => q.c <= 1 && "#/\\".includes(q.t)).map(q => q.r + 1));
          if (fl > 0) { const z2 = gen(endCol - col - fl - 1, sd, kk); if (z2) z = z2; } } if (z) { z.speedName = s.speed; if ((!RAW_PLAN || RAW_PLAN.has(s.mode)) && !o.dry && brief.rawCandidates !== false) z.noNatural = true; } return z; };
      // SPAM AND FILTER (Evgeni 2026-11-30: "just spam until we hit a proper generation if its fast"): a pool of seeds is
      // generated first (0.1-1 s each, no solve) and ordered by how far their planned presses come in from where the previous
      // section leaves and go out from the rows the next one can come in at (a row of slack each); the checks then go
      // through them in that order, so the seeds solved are the ones that meet both seams. A brief's pinned seed keeps its order.
      if (!rank) { rank = rankSeeds(genBoth, genBoth0, runTwice); seed = seedOf(k); }
      if (o.avoid && o.avoid.has(seed)) { console.log(`   s${s.i} seed ${seed}: left out (rerolled: the join check found no way through it, or the fixers patched it)`); continue; }
      // --jobs N: the seeds of a batch (0-2, then 3-5 after the tier step) generated in order, as one at a time would, and
      // checked in parallel (tools/lc_batch.js); the choice below reads them in order, so the result is the same
      if (o.jobs > 1 && !o.dry && (pin || k % 3 === 0)) {
        const ks = []; for (let kk = k; kk < (pin ? k + 1 : Math.min(nSeeds, k + 3)); kk++) ks.push(kk);
        // (the batch in full, in parallel first, as the pool's drafts: a 13 s smooth ship is ~10 s a seed, one after another
        // 80% of its section; 2026-12-23)
        if (GC.prefetch && process.env.GDLM_GENPAR !== "0") PROF.time("batch: parallel generation", () => { for (let round = 0; round < PRE_ROUNDS; round++) {
          const eo = new Map(ENTRY_OFF), jg = jnGuess, todo = GC.record(() => { for (const kk of ks) if (!gz.has(seedOf(kk) + "|" + gt)) try { runTwice(seedOf(kk), kk); } catch (e) {} });
          ENTRY_OFF.clear(); for (const [q, b] of eo) ENTRY_OFF.set(q, b); jnGuess = jg; if (!todo.length) break; GC.prefetch(todo, o.jobs); } });
        const zs = ks.map(kk => genBoth(seedOf(kk), kk)); ks.forEach((kk, i) => preZ.set(kk, zs[i]));
        const live = ks.filter((kk, i) => zs[i] && !MEMO.has(memoKey(zs[i]))), res = checkMany(live.map(kk => preZ.get(kk)), o.jobs);
        live.forEach((kk, i) => MEMO.set(memoKey(preZ.get(kk)), res[i]));
        // the slide blockers and facing spikes of the whole batch, one round of checks at a time in parallel (PERF.md
        // 2026-11-30: a ship seed's 3 serial slide rounds were ~40 s each, 10 min of the short Hellgate's 14 min section pass)
        const ok = ks.filter((kk, i) => zs[i]);
        ((ck0 = PROF.t["checks (solver, new maps)"] || 0, v = PROF.time("slide/spike polish (incl. its checks)", () => polishMany(ok.map(kk => ({ kk, z: preZ.get(kk), seed: seedOf(kk) })), s.i, o.jobs))) => (PROF.add("polish: its checks", (PROF.t["checks (solver, new maps)"] || 0) - ck0, 0), v))().forEach(q => polished.set(q.kk, q.out));
      }
      let z = preZ.has(k) ? preZ.get(k) : genBoth(seed); if (!z) continue; const gArgs = z.genArgs;
      // a generator's plain-floor stand-in (z.failed) is a failed generation, never a section (ThroughHell v5.16, 2026-12-01:
      // the 2x robot came out a flat floor on every seed, 0 presses for 12 s, and won by being the only one that solved)
      if (z.failed && k < nSeeds - 1) { console.log(`   s${s.i} seed ${seed}: the generator gave up (a plain floor): next seed`); continue; }
      if (o.dry) { best = { z, c: { ok: null, presses: 0 }, seed }; break; }
      // the seed's check, its lazy-slide blockers and its facing spikes (polishSeed): every check through MEMO, and with --jobs
      // the seeds of a batch went through it together above (polishMany: one round of their checks at a time, in parallel)
      const pz = polished.has(k) ? polished.get(k) : polishSeed(z, chk => { const m = memoKey(chk); if (!MEMO.has(m)) MEMO.set(m, PROF.time("checks (solver, new maps)", () => LC.check(chk))); return MEMO.get(m); }, s.i, seed);
      if (pz.lines) pz.lines.forEach(l => console.log(l));
      z = pz.z; let c = pz.c, lazy = pz.lazy, around = pz.around;
      if (lazy) console.log(`   s${s.i} seed ${seed}: ${c.slides.map(q => q.input + " skips " + q.skipped).join(", ")}`);
      // CLICK SPAM (Evgeni on v13's ufo under the tower: "3 clicks too fast in a row", "humans cant do such adjustant clicks"):
      // the section's human route with 3 presses inside SPAM_S seconds is scored down hard (40 each), so a seed that needs
      // them loses to one that does not; logged
      const spam = c.ok ? spamOf(c.inputs, BPS[s.speed]) : 0;
      if (spam) console.log(`   s${s.i} seed ${seed}: ${spam} chain(s) of 3 presses inside ${SPAM_S} s`);
      // EMPTY ENDS (Evgeni 2026-11-29: the pause between sections "a bit too long"): the seconds with no input at the
      // section's end (and its start, after a join) count against it past EDGE_S, so a seed with gameplay up to its edges wins
      // and the no-click gap across the join (end + join + start) stays near the judge's 1.6 s (report.js DEAD_GAP)
      const edges = c.ok ? edgeGaps(c.inputs, z.map[0].length, BPS[s.speed]) : { head: 0, tail: 0 };
      // across the join just before it: the previous section's empty end + the join's columns + this one's empty start, past
      // JOIN_GAP_S (a hair under the judge's 1.6 s), scored down twice as hard
      const zc = prev && c.ok ? { T: tilesOf(z.map), w: z.map[0].length, h: z.map.length, mode: s.mode } : null;
      const jp = zc ? joinPad(prev.cur, zc, settleOf(zc), null, 0, /^(ball|spider|ship|swing|wave|ufo)$/.test(prev.mode) ? prev.exitRow : null, s.tier) : null, B = BPS[s.speed];
      // with a press in the join (joinJump) the no-click stretch is the longer of its two sides
      const across = !jp ? 0 : jp.pressAt == null ? (prev.tail || 0) + jp.n / B + edges.head : Math.max((prev.tail || 0) + jp.pressAt / B, (jp.n - jp.pressAt) / B + edges.head);
      const empty = Math.max(0, edges.tail - EDGE_S) * (si < secs.length - 1 ? 1 : 0) + Math.max(0, edges.head - EDGE_S) * (prev ? 1 : 0) + 2 * Math.max(0, across - JOIN_GAP_S);
      // DEAD-TIME LIMITS FROM THE CALLER (brief.maxGap / brief.maxTail, s; towergen's floors, 2026-12-01: a floor whose inner gap
      // ran 2.24 s over its 2.2 s limit was thrown away WHOLE after its full build, 4 times in a row, ~100 s of a 4 min cold tower):
      // a seed with a press-to-press gap past maxGap (or, as the last section, an empty end past maxTail) is scored under every seed
      // that keeps them, so the floor comes out within its limits on the first try
      const pr = c.ok ? (c.inputs || []).map(q => q[0]).sort((a, b) => a - b) : [], innerGap = pr.length > 1 ? Math.max(...pr.slice(1).map((x, i) => x - pr[i])) / BPS[s.speed] : 0;
      // DEFAULTS (Evgeni 2026-12-02 on GDLM 101, 8 marks of "too long without clicks / play", "could start even here": gaps of
      // 1.5-2.8 s across joins and at section edges, and a 2x cube with 2 presses in 3.3 s): every brief now has a press-to-press cap
      // (DEAD_GAP by tier), a 0.7 s empty edge cap and a 1.2 s cap across a join, and over them ranks a seed below every seed
      // inside them (hardDead on unless the brief says false); GENERATOR_ISSUES g042; tools/clickdensity.js GAP / EDGE / JOIN
      const maxGap = brief.maxGap ?? DEAD_GAP[String(gt || tier || "").toLowerCase()] ?? 1.5, maxEdge = brief.maxEdge ?? 0.4;
      const overGap = maxGap ? Math.max(0, innerGap - maxGap) : 0, maxTail = brief.maxTail ?? (brief.endTail === false ? null : typeof brief.endTail === "number" ? brief.endTail : END_TAIL_S), overTail = maxTail && si === secs.length - 1 ? Math.max(0, edges.tail - maxTail) : 0;
      // SHORT CONNECTORS (Evgeni 2026-12-01 on TowerOfSkill v19: "connectors still bit too big. maybe we finish the layout way after
      // the last jump lands"): brief.maxEdge caps every inner section's empty end and empty start after a join, brief.maxAcross the
      // no-click stretch across a join (end + join + start); past them a seed is scored like dead time, so a seed with play up to
      // its edges wins (tools/clickdensity.js reports the gaps across joins on a finished level)
      const overEdge = maxEdge ? Math.max(0, (si < secs.length - 1 ? edges.tail : 0) - maxEdge) + Math.max(0, (prev ? edges.head : 0) - maxEdge) : 0;
      // default 1.6 s (the judge's limit) when the brief gives none (Clubstep v5, 2026-12-01: 7 joins over it, "the transitions are still long")
      const overAcross = prev ? Math.max(0, across - (brief.maxAcross ?? JOIN_GAP_S)) : 0;
      // brief.hardDead (the jumper thread's rule, 2026-12-01: "more than 1.4 s with no click across a join, or more than 0.7 s empty at
      // a section's end"): over a limit ranks a seed below EVERY seed inside them (1000+), not just a step down
      const dead = overGap + overTail + overEdge + overAcross > 0 ? (brief.hardDead !== false ? 1000 : 150) + Math.round(100 * (overGap + overTail + overEdge + overAcross)) : 0;
      if (dead) console.log(`   s${s.i} seed ${seed}: dead time over the limit (gap ${innerGap.toFixed(2)} s / ${maxGap}${overTail ? `, end ${edges.tail.toFixed(2)} s / ${maxTail}` : ""}${overEdge ? `, edges ${edges.head.toFixed(2)} / ${edges.tail.toFixed(2)} s over ${maxEdge}` : ""}${overAcross ? `, ${across.toFixed(2)} s across the join / ${brief.maxAcross ?? JOIN_GAP_S}` : ""}) (-${dead})`);
      // TOO NARROW A CORRIDOR IS NEVER PICKED (2026-12-01: Hellgate v5.17's harder ship came out at 3.3 rows open, its type had
      // missed the corridor rule): a ship / wave seed whose route has less open room than tools/corridorroom.js's ROOM for its tier
      // ranks below every seed that has it (1000+), the same hard reject as dead time
      const cr = c.ok && /^(ship|wave)$/.test(s.mode) && !z.dual ? (() => { try { return require("./corridorroom.js").ofMap(z.map, c.route, s.mode, gt || tier); } catch (e) { return null; } })() : null;
      const narrow = cr && /TIGHT/.test(cr.why) ? 1000 + Math.round(100 * Math.max(0, require("./corridorroom.js").ROOM[s.mode][require("./corridorroom.js").tierOf(gt || tier)] - cr.room)) : 0;
      if (narrow) console.log(`   s${s.i} seed ${seed}: corridor too narrow, ${cr.why} (-${narrow})`);
      // AN EMPTY CORRIDOR IS NEVER PICKED EITHER (Evgeni 2026-12-01 on tower v23: "the ship on the last floor is too empty again,
      // need to add spikes"): a ship seed whose route passes fewer hazards than 0.6 of its tier's fill target
      // (corridorroom.js THREAT_MIN; sectiongen hazFill fills to THREAT_FILL on safe spots) ranks below every seed that has them
      const sawWalls = (z.free || []).some(f => f.props && f.props["135"] === "1");   // (a smooth corridor: its walls are hidden saws off the grid all the way, which the map does not hold -- every seed read 0.00 hazards)
      const thr = cr && s.mode === "ship" && !sawWalls ? require("./corridorroom.js").threatOfMap(z.map, c.route, s.mode) : null, thrMin = thr == null ? 0 : (require("./corridorroom.js").THREAT_MIN.ship[require("./corridorroom.js").tierOf(gt || tier)] || 0);
      const emptyC = thr != null && thr < thrMin ? 1000 + Math.round(100 * (thrMin - thr)) : 0;
      // A WAVE TOO OPEN OR TOO STRAIGHT (Evgeni 2026-12-01 on Clubstep v5: "the wave is meh, its either too straightfly, or the
      // space is too big"): a wave seed whose median room is 2+ rows over its tier's ROOM is scored down 60 a row past that, and
      // its level flight counts three times the other modes' (below)
      const openW = cr && s.mode === "wave" ? Math.max(0, cr.room - (require("./corridorroom.js").ROOM.wave[require("./corridorroom.js").tierOf(gt || tier)] + 2)) : 0, open = openW > 0 ? 1000 + Math.round(60 * openW) : 0;   // a hard reject since Evgeni 2026-12-02 on GDLM 101's wave: "too open" (g044)
      if (open) console.log(`   s${s.i} seed ${seed}: wave too open, ${cr.room} rows (-${open})`);
      if (emptyC) console.log(`   s${s.i} seed ${seed}: corridor too empty, ${thr.toFixed(2)} hazards near the flight per 10 columns (${tier} wants ${thrMin}+) (-${emptyC})`);
      // SPARSE IS A HARD REJECT (Evgeni 2026-12-01, the second time, on Clubstep v5: "some sections have waaaay less clicks than
      // others (like 2 compared to 7)": its ball at 0.55 presses/s next to a swing at 2.4 was picked though scored down): a seed
      // under its tier's MIN_PPS ranks below every seed over it (1000+); brief.hardSparse: false = the old soft score
      const minP = MIN_PPS[gt || tier] ?? 0.8, sparse = c.ok && cpsOf(c) < minP ? (brief.hardSparse === false ? 0 : 1000) + Math.round(120 * (minP - cpsOf(c)) / minP) : 0;
      if (sparse) console.log(`   s${s.i} seed ${seed}: sparse, ${cpsOf(c).toFixed(2)} presses/s under ${minP} for ${gt || tier} (-${sparse})`);
      if (empty > 0.2) console.log(`   s${s.i} seed ${seed}: empty ${edges.head.toFixed(2)} s at its start, ${edges.tail.toFixed(2)} s at its end${prev ? `, ${across.toFixed(2)} s with no click across the join` : ""}`);
      // TOP HUG (Evgeni 2026-11-30 on Hellgate: "a lot of flying on the top, i dont want them to get stuck in some bad
      // generation"): a flying seed whose route rides its roof (top quarter over 35% of the way) or keeps to a few heights is
      // scored down (tools/tophug.js hugOfMap), so one of the other seeds that uses the section's height wins
      const hug = c.ok ? PROF.time("seed scores", () => require("./tophug.js").hugOfMap(z.map, c.route, s.mode)) : { penalty: 0 };
      if (hug.penalty) console.log(`   s${s.i} seed ${seed}: flies the top quarter ${Math.round(hug.top * 100)}% of the way, ${Math.round(hug.used * 8)}/8 heights (-${hug.penalty})`);
      // NO FLOOR OR ROOF PLAY (Evgeni 2026-12-02 on GDLM 103: "way too much room on the ground for a ship, it could just slide all
      // the way ... we are not good with floors and roof play. just always structure"; g061): a flying seed whose route rests on one
      // surface (the ground, the map's roof, a block) for over 0.4 s is scored down, over 0.6 s below every seed that doesn't
      const ride = c.ok ? require("./nakedsurf.js").ridesOfMap(z.map, c.route, s.mode) : { longest: 0 };
      const rideP = ride.longest > 0.6 ? 1000 + Math.round(200 * ride.longest) : ride.longest > 0.4 ? Math.round(300 * (ride.longest - 0.4)) : 0;
      if (rideP) console.log(`   s${s.i} seed ${seed}: rides a floor / roof ${ride.longest} s (-${rideP})`);
      // A GOOD GENERATION (Evgeni 2026-11-30: balanced spider / ball moves, not much on the ground, all heights, reverse
      // portals / orbs / dashes for interest, no low-cps parts, no long stretch without gameplay): tools/genscore.js, the one
      // score every best-of-N adds; its terms are logged so a pick can be read
      // FLAT FLIGHT and TOO EASY FOR ITS TIER (Evgeni 2026-11-30 on ThroughHell v5.3: "a big dropdown ... where we do nothing";
      // the 2x ship drop, asked hard, solved as Easy with 7-11 presses on every seed and flew ~1.2 s level): a seed whose route
      // flies level (tools/flatflight.js) or whose solve is 2+ tiers under the one asked is scored down
      const ff = c.ok && FLY.has(s.mode) ? require("./flatflight.js").flatOfRoute(c.route, B) : { share: 0 };
      // (measured a second, as the generators are set: layoutstats.js tierOff; "under" past half the tier's difficulty, "over" past
      // twice it, more the further off, so of two good seeds the one nearer its tier wins; nothing is too easy for easy)
      // ... OVER it the same (g181, Hellgate 1:34 v14 2026-12-19: every smooth ship asked Normal solved Insane, and only "under" was
      // scored, so the build kept the Insane seeds without a word), and three times as dear (a ship asked easy won as Harder, 2026-12-22)
      const toff = c.ok ? require("./layoutstats.js").tierOff(c, gt || tier, s.secs) : null, lg = toff ? Math.log2(toff.x) : 0;
      const under = lg < -1 && (gt || tier) !== "easy" ? Math.min(60, Math.round(20 * (-lg - 1))) : 0, over = lg > 1 ? Math.round(60 * (lg - 1)) : 0;
      if (ff.share > 0.1 || under || over) console.log(`   s${s.i} seed ${seed}:${ff.share > 0.1 ? ` flies level ${Math.round(ff.share * 100)}% of the way (-${Math.round(60 * ff.share)})` : ""}${under ? ` plays ${toff.label}, ${toff.x.toFixed(2)}x of ${gt || tier}, too easy (-${under})` : ""}${over ? ` plays ${toff.label}, ${toff.x.toFixed(2)}x of ${gt || tier}, too hard (-${over})` : ""}`);
      const gs = c.ok ? PROF.time("seed scores", () => GS.score(GS.fromSection(z.map, c, s.mode, B, z), { tier: gt })) : null;
      const nd = c.ok && brief.needs !== false ? PROF.time("seed scores", () => { const nk = "needs1|" + memoKey(z); if (MEMO.has(nk)) return MEMO.get(nk);
        let v = null; try { const r = N_.ofCheck(c, z); v = r ? { n: r.n, total: r.total, list: r.list.filter(q => !q.error).map(q => ({ kind: q.kind, col: q.x == null ? null : +(q.x / 30 - c.x0).toFixed(1) })) } : null; } catch (e) { v = null; }
        if (v) MEMO.set(nk, v); return v; }) : null, needPen = nd ? NEED_PEN * nd.total : 0;
      // (a piece that comes in higher than the section before leaves is raised to by the join; on the bare run-up floor it runs into its own first step, so it
      // was neither rated nor judged as flying: every 2x ship of GDLM 141, 2027-01-02. Then it is played from its own floor)
      const onItsOwn = (z, f, ok) => { const r = f(z); if (ok(r) || !(z.runFloor || z.runMode || z.runRoof != null || z.runPost || z.runShift)) return r; const q = Object.assign({}, z); for (const k of ["runFloor", "runMode", "runRoof", "runPost", "runShift"]) delete q[k]; return f(q); };
      // AS HARD AS THE RATING ASKED (brief.rating, tools/ratingplan.js): the seed rated as players would rate a level of it, 120 a step past the first
      // half one; the tier's own "too easy / too hard" and its click ceiling are then left out (a wave at 3 clicks a second is what 9 stars plays like)
      const read = c.ok && s.ratingAsk != null ? PROF.time("seed scores", () => { const nk = "rate4|" + memoKey(z); if (MEMO.has(nk)) return MEMO.get(nk); let v = null; try { v = onItsOwn(z, q => require("./ratesections.js").readOf(q, s.type), r => r != null); } catch (e) { v = null; } if (v != null) MEMO.set(nk, v); return v; }) : null;
      const rat = read && read.felt, want = s.ratingAsk, tightPen = read ? require("./ratesections.js").tightPen(read.ms, ((q) => q >= 0 ? Math.min(want, q) : want)(require("../lib/rating.js").stepOf(brief.rating))) : 0;   // (tighter than any part of a real level of the rating: 60 and up)
      const ratePen = rat == null ? 0 : tightPen + Math.round(120 * Math.max(0, Math.abs(rat - want) - 0.5));   // (120: over a patch, 80, or a click short; at 40 the calm seed won, 2027-01-01)
      if (rat != null) console.log(`   s${s.i} seed ${seed}: plays like ${require("../lib/rating.js").stepName(rat)} (${rat.toFixed(1)}), asked ${s.ratingAsk}${tightPen ? `, TIGHTER than real levels of the rating: ${read.ms.toFixed(0)} ms` : ""} (-${ratePen})`);
      // CLICKS THAT DO NOTHING (Evgeni 2027-01-02: "some void clicks that you don't need to do ... we need to see how we miss those, as we have a judge"): the fewest clicks that get through this piece
      // (tools/leastclicks.js); a seed with more to spare than a part may have loses to one that asks for its clicks
      const idle = c.ok && !z.dual && brief.voidClicks !== false ? PROF.time("seed scores", () => { const nk = "void1|" + memoKey(z); if (MEMO.has(nk)) return MEMO.get(nk); let v = null; try { v = onItsOwn(z, q => require("./leastclicks.js").ofPiece(q, s.type), r => r != null); } catch (e) { v = null; } if (v) MEMO.set(nk, v); return v; }) : null, voidPen = idle ? idle.pen : 0;
      if (voidPen) console.log(`   s${s.i} seed ${seed}: ${idle.void} of its ${idle.clicks} clicks do nothing (-${voidPen})`);
      if (needPen) console.log(`   s${s.i} seed ${seed}: would need ${nd.total} patch(es): ${Object.entries(nd.n).map(([k, v]) => k + " " + v).join(", ")} (-${needPen})`);
      if (gs) console.log(`   s${s.i} seed ${seed}: genscore ${GS.report(gs)}`);
      // IS IT FUN TO FLY (tools/flybench.js WANT; 2026-12-23, GDLM 130: a swing of 19 one-row ripples won with genscore +9.7, whose
      // "short moves" are a ball's): the piece judged as the bench judges it, soft, 15 a fault
      // (a ship / swing that only follows its walls: Evgeni 2027-01-02 on the new Hellgate, "you basically just fly in the middle and click a bit": from Hard up one with a dash or three structures to fly round goes first)
      const plainFly = /^smooth(swing|ship)$/.test(s.type) && z.map[0].length >= 50 && /^(hard|harder|insane|extreme)$/.test(s.tier || "") && !(z.free || []).some(q => q.id === 1704) && (z.isles || []).length < 3;
      const fun = c.ok && /^(smooth(swing|ship)|motifwave)$/.test(s.type) ? PROF.time("seed scores", () => { const nk = "fun3|" + memoKey(z); if (MEMO.has(nk)) return MEMO.get(nk); let v = null; try { const FB = require("./flybench.js"), q = onItsOwn(z, FB.judge, r => r.ok); v = { l: FB.faults(s.mode, q), own: q.own || 0 }; } catch (e) { v = null; } if (v) MEMO.set(nk, v); return v; }) : null, funPen = fun ? 15 * fun.l.length + Math.round(300 * Math.max(0, fun.own - 0.08)) + (plainFly ? 160 : 0) : 0;   // (300: a path that does not say when to click costs 3 a hundredth past 8%: a seed at 30% loses to one a step off its rating)
      if (funPen) console.log(`   s${s.i} seed ${seed}: flying: ${fun.l.join(", ")}${fun.own > 0.08 ? `, ${Math.round(100 * fun.own)}% of its inputs are the player's own rhythm` : ""}${plainFly ? ", nothing to fly round and no dash" : ""} (-${funPen})`);
      // MATCHED SEAMS: a way in 3+ rows from where the previous section leaves needs a climb in the join, 15 a row past 2
      const way = c.ok && prev && prev.exitRow != null ? (() => { const q = c.route && c.route.find(q => q[0] >= 1); return q ? Math.abs(Math.round(q[1]) - prev.exitRow) : 0; })() : 0;
      const seam = DOORS && prev && prev.exitRow != null && s.type !== "entrance" && way > DOOR_MISS ? 1000 + 15 * way : 15 * Math.max(0, way - 2);
      if (seam) console.log(`   s${s.i} seed ${seed}: comes in ${way} rows from where s${secs[si - 1] ? secs[si - 1].i : "?"} leaves (-${seam})`);
      // ... and the way out: an exit 2+ rows outside the rows the next section's type can come in at, 10 a row (not for a pinned
      // section: it has no other seed to win against)
      const nx = secs[si + 1], nr = c.ok && !pin && nx && nx.type !== "entrance" && brief.match !== false ? entryRange(nx.type, nx.speed) : null, xq = c.ok && c.route && c.route.length ? Math.round(c.route[c.route.length - 1][1]) : null;
      const outBy = nr && xq != null ? Math.max(0, nr.lo - xq, xq - nr.hi) : 0, seamOut = 10 * Math.max(0, outBy - 1);
      if (seamOut) console.log(`   s${s.i} seed ${seed}: leaves at row ${xq}, ${outBy} rows from where a ${nx.type} can come in (${nr.lo}-${nr.hi}) (-${seamOut})`);
      // A HAIR-THIN WAY IS NO WAY (Hellgate 1:34 v26, 2026-12-22): a spider whose tightest click was 8 ms won on a shorter join
      // than its rivals (50 off for a tight click against ~1000 for a long gap), and the joined level had no way through it
      // (the join shifts the player by a tick or two): under 25 ms it loses to every seed that has a real window
      const hair = c.ok && c.tight && c.tight[0] && c.tight[0].ms < 25 ? 2500 : 0;
      if (hair) console.log(`   s${s.i} seed ${seed}: a click only ${c.tight[0].ms} ms wide (-${hair})`);
      const score = c.ok ? -voidPen - funPen - seam - seamOut + 100 + Math.round(gs.score) - hug.penalty - rideP - Math.round((s.mode === "wave" ? 180 : 60) * ff.share) - open - (rat != null ? ratePen : under + over) + c.presses - Math.round(30 * empty) - dead - narrow - emptyC - sparse - 8 * lazy - 40 * spam - Math.round(Math.max(0, floor * Math.max(1, paceAsk) - cpsOf(c)) * (paceAsk > 1 ? PACE_W : 20)) - Math.round(Math.max(0, cpsOf(c) * (CPS_W[s.mode] || 1) - floor * CPS_CEIL) * (rat != null ? 0 : 30)) - (rat == null && c.tight && c.tight[0] && c.tight[0].ms < 60 ? 50 : 0) - hair - Math.round(around * 300) - needPen : -1;
      if (around > 0.05) console.log(`   s${s.i} seed ${seed}: the solve flies around the structure for ${Math.round(around * 100)}% of the way`);
      console.log(`   s${s.i} ${s.type} seed ${seed}: ` + (c.ok ? `solves, ${c.presses} presses, ${c.label}${c.tight[0] ? ", tightest " + c.tight[0].ms + " ms" : ""}` : `no (${c.why} at col ${c.dieCol})`));
      // WHY SEEDS ARE THROWN (Evgeni 2026-12-01: "if the generation is bad and we keep thowing it will not converge if we dont
      // improve the generator"): each seed's terms, one line as it goes, to local/genreject/results.jsonl; tools/genreject.js
      // ranks them per type so the worst moves into sectiongen
      try { const terms = [], add = (name, v) => { if (v) terms.push({ name, v: typeof v === "number" ? +v.toFixed(2) : v }); };
        if (!c.ok) add("fail", String(c.why || "?")); add("empty ends", empty > 0.2 && empty); add("too easy", under); add("too hard", over); add("narrow corridor", narrow); add("empty corridor", emptyC); add("lazy slide", lazy);
        add("facing spikes", (pz.lines || []).some(l => /pointing into a platform -> taken out/.test(l)) && 1); add("slide blocked", (pz.lines || []).filter(l => /spike on the (release|hold) slide/.test(l)).length);
        add("top hug", hug.penalty); add("floor ride", rideP); add("flat flight", ff.share > 0.1 && ff.share); add("seam in", seam); add("seam out", seamOut); add("spam", spam); add("flies around", around > 0.05 && around);
        add("low cps", c.ok && cpsOf(c) < floor && floor - cpsOf(c)); add("sparse", sparse); add("wave too open", open); add("tight", c.ok && c.tight && c.tight[0] && c.tight[0].ms < 60 && c.tight[0].ms); if (nd) for (const [k, v] of Object.entries(nd.n)) add("needs " + k, v);
        require("./genreject.js").record({ level: brief.name || null, sec: s.i, type: s.type, mode: s.mode, tier: gt || tier, seed, k, ok: !!c.ok, score, terms }); } catch (e) {}
      if (!best || score > best.score) best = { z, c, seed, score, tier, kk: k, gen: gArgs };
      // MORE CANDIDATES (Evgeni 2026-11-29: "too fast is good, more generations more looping more testing"): at least
      // minSeeds seeds (6, was 3) before a good one stops the search, up to nSeeds (9, was 6); --seeds / --min-seeds
      if (c.ok && (s.seed != null || k + 1 >= minSeeds) && best.score >= 100 && cpsOf(best.c) >= floor * (paceAsk > 1 ? 1 : 0.7)) break;
      // STOP ONCE K GOOD SEEDS ARE IN (the coordinator, 2026-12-01: "stop early when K seeds pass every hard limit ... instead of
      // always running the full pool"): a good seed solves, breaks no hard limit (dead time, a narrow corridor: 1000+) and scores
      // GOOD_SCORE or more; after STOP_GOOD of them (brief.stopGood / --stop-good, 0 = off) the best so far is taken.
      // tools/genstats.js and the TIME TABLE show what it saves; quality vs time measured in GENERATOR_ISSUES.md "Early stop"
      if (c.ok && !(dead >= 1000 || narrow || emptyC) && score >= GOOD_SCORE) goodN++;
      if (stopGood > 0 && goodN >= stopGood && !pin && s.seed == null) { console.log(`   s${s.i}: ${goodN} good seeds of ${k + 1}: stop (best ${best.seed}, ${best.score})`); break; }
    }
    if (redoPin[si] && (!best || !best.c.ok || redoPin[si].from != null && best.score < redoPin[si].from - 150)) { console.log(`   s${s.i}: its pick (seed ${redoPin[si].seed}) ${best && best.c.ok ? `scores ${best.score}, was ${redoPin[si].from}` : "does not solve"} at the new lead: the pool again`);
      delete redoPin[si]; secs[si].type = snaps[si].type; restoreTo(snaps[si]); si -= 1; continue sections; }
    // GDLM_TYPEBUILD_JCDUMP=<dir>: the picked piece as made (its run-up fields too), to measure it alone (tools/genedge.js measure)
    if (process.env.GDLM_TYPEBUILD_JCDUMP && best) try { fs.mkdirSync(process.env.GDLM_TYPEBUILD_JCDUMP, { recursive: true }); fs.writeFileSync(path.join(process.env.GDLM_TYPEBUILD_JCDUMP, `s${s.i}.piece.json`), JSON.stringify({ z: best.z, route: best.c.route, gen: best.gen })); } catch (e) {}
    if (!best) { PGs("section", si, { state: "failed", note: "no seed generated" }); throw new Error(`s${s.i}: no ${s.type} for ${s.mode}`); }
    // THE TIMING KNOB on the chosen seed only (sectiongen tuneWindows: each tap's window to the tier's target, the edge
    // that bounds it nudged off the grid; ~5-25 s a piece, so not on every seed tried), checked again; kept if it still solves
    // not on click-by-click pieces (2026-12-13, the 5-floor tower timing run: 253 s of floor 2's 1151): stepgen places every
    // click with the tier's window already (its tight / free-click checks), so the knob only re-did it; brief.stepKnob: true = on
    if (best.c.ok && o.window !== false && !o.dry && !(/^step/.test(s.type) && brief.stepKnob !== true)) { const z2 = JSON.parse(JSON.stringify(best.z)), log = console.log, tgt = typeof o.window === "number" ? o.window : SG.WINDOW_MS[best.tier || tier] ?? 250;
      // the knob's result kept like a check (MEMO: in the run and on disk), so an align pass or a rebuild that ends on the
      // same seed does not tune it again (~20-50 s a section, PERF.md 2026-11-30)
      // knob2: results kept on disk from before the knob moved only hazards (PR 374) still carried block nudges -- 6 off-grid blocks came back from the cache
      // knob3: the whole-window knob (2026-12-05, g112): results of the side-by-side knob are not reused; knob4: + the loose pass (g111)
      const kk = "knob4|" + tgt + "|" + memoKey(best.z), kv = MEMO.get(kk);
      if (kv && kv.knob) { if (kv.tuned) { z2.offsets = kv.offsets; z2.tuned = kv.tuned; if (kv.path) z2.path = kv.path; } }
      else { console.log = () => {}; try { PROF.time("timing knob", () => SG.tuneWindows(s.type, z2, LC, tgt, BPS[s.speed] / BPS["1x"])); } catch (e) {} finally { console.log = log; }
        MEMO.set(kk, { knob: true, ok: true, inputs: [], tuned: z2.tuned || null, offsets: z2.offsets || null, path: z2.path || null }); }
      if (z2.tuned && z2.tuned.length) { const mk2 = memoKey(z2); if (!MEMO.has(mk2)) MEMO.set(mk2, PROF.time("checks (solver, new maps)", () => LC.check(z2))); const c2 = MEMO.get(mk2);
        console.log(`   s${s.i} timing knob: ${z2.tuned.length} side(s) set to ${tgt} ms -> ${c2.ok ? "solves" : "no longer solves, kept as built"}`);
        if (c2.ok) { best.z = z2; best.c = c2; } } }
    // THE WINNER IN FULL (Evgeni 2026-11-30, "1,2"; then "35 s a ship candidate"): seeds are checked as candidates (the planned
    // presses as the route when they clear, windows on the route's own later inputs: layoutcheck z.noNatural); the chosen one
    // is checked again in full (the player's windows), for its inputs, route and windows
    // (not in the align passes, o.window === false: they only need where each section starts and ends, which the candidate's
    // route already gives; the full check -- 20-40 s for a ship -- is made once, in the knob build that follows them)
    if (best.z.noNatural && o.window !== false) { const zf = Object.assign({}, best.z); delete zf.noNatural; const mk = memoKey(zf);
      if (!MEMO.has(mk)) MEMO.set(mk, PROF.time("checks (solver, new maps)", () => LC.check(zf))); const cf = MEMO.get(mk);
      if (cf.ok || !best.c.ok) { best.z = zf; best.c = cf; } else console.log(`   s${s.i}: the full check of seed ${best.seed} failed (${cf.why}): kept its candidate check`); }
    if (!best.c.ok) nBad++;
    { const c = best.c; PGs("section", si, { state: c.ok ? "done" : c.ok === null ? "done" : "failed", type: s.type, seed: best.seed, tier: best.tier || s.tier, presses: c.presses || 0, label: c.label || "",
      tight_ms: c.tight && c.tight[0] ? c.tight[0].ms : null, why: c.ok === false ? `${c.why} at col ${c.dieCol}` : null, cols: best.z.map[0].length,
      level: c.levelStr || null, solution: c.events ? { ok: !!c.ok, events: c.events } : null, lead: c.x0 != null ? +(c.x0 / BPS[s.speed]).toFixed(2) : null });
      if (c.ok && c.levelStr) PTs("put", "s" + (si + 1), { levelStr: c.levelStr, events: c.events, label: `s${si + 1} ${s.type} (${s.mode})`, quiet: true,
        songFrom: +((SP.from || 0) + (s.b0 - 1) * P - (c.x0 != null ? c.x0 / BPS[s.speed] : 0)).toFixed(3) }); }
    const z = best.z, cur = { T: tilesOf(z.map), w: z.map[0].length, h: z.map.length, mode: s.mode };
    const mode = s.mode === "cube-ud" ? "cube" : s.mode, mode0 = mode;
    let jn = 0, j = null;
    const climb = prev ? (() => { const rt = best.c && best.c.route, ep = rt && rt.find(q => q[0] >= 1); return climbOf(mode0, prev.exitRow, ep ? Math.round(ep[1]) : null); })() : null;
    if (climb) console.log(`   s${s.i}: way in ${climb.hi - 2 - (climb.lo + 1)} rows from where ${prev.raw} leaves: a ${climb.cols}-column climb after the wall (rows ${climb.lo}-${climb.hi} open)`);
    // THE JOIN TAKES UP THE SLACK (Evgeni 2026-11-30: one-section changes still spent ~14 of 20 min in align passes): a portal
    // that would land more than a column early on its beat gets the join's flat lead stretched by up to FLEX columns, so the
    // wall lands on the beat in this build; only a late portal (a join longer than the room left) needs an align pass, which
    // moves the lead and so re-makes the section before at another width. brief.flex: false = off (the passes do it all)
    // NO GRAVITY PORTAL THAT DOES NOTHING (g218, Evgeni 2026-12-22 on Hellgate 1:34 v25 at 20.3 s, a ball section after a ball
    // section, same speed: "what is this portal?"): where the mode and the speed stay, a lone portal back to normal reads as a
    // gameplay thing, and the player came in rolling on the floor. It stands there only when the section before really leaves hanging
    const changes = prev && (mode !== prev.mode || s.speed !== prevSpeed);
    const fixGrav = prev && (prev.endsFlipped || (CLICKFLIP.has(prev.raw) && (changes || !standsOut(prev))));
    if (prev && !changes && !fixGrav && CLICKFLIP.has(prev.raw)) console.log(`   join before s${s.i}: ${prev.raw} into ${mode} at the same speed, out on the floor: no gravity portal`);
    const portalHere = prev && (changes || fixGrav);
    const xr = prev ? prev.exitRow : null;   // (cube / robot: a floating exit floor, joinPrev)
    const laneIn = CORR && z.corridors ? z.corridors.start : null, laneOut = prev && prev.lane, step = prev && laneIn && laneOut ? laneStep(laneOut, laneIn, prev.mode, mode) : null, laneJoin = !!step;
    if (CORR && prev && !laneJoin) console.log(`   join before s${s.i}: lanes at rows ${laneOut ? laneOut.row : "-"} -> ${laneIn ? laneIn.row : "-"}: no lane join, the old join`);
    if (laneJoin) {   // the lane before carried on by the columns the portal would be early (never late: the piece is cut to its width)
      const late0 = col - (s.speed !== prevSpeed ? 0.8 : 0) - tPrev, e = portalHere && late0 < -1 ? Math.min(FLEX + 3, Math.round(-late0)) : 0, lastC = prev.cur.T.filter(q => q.c === prev.cur.w - 1);
      j = { n: e + step.n, tiles: [], portalAt: e + step.n, pressAt: null, blocked: 0, lane: true };
      for (let k2 = 0; k2 < e; k2++) for (const q of lastC) if (!HAZ.has(q.t)) j.tiles.push({ t: q.t, c: k2, r: q.r });
      for (const q of step.tiles) j.tiles.push({ t: q.t, c: q.c + e, r: q.r });
      jn = e; for (const q of j.tiles) tiles.push({ t: q.t, c: q.c + col, r: q.r });
      console.log(`   join before s${s.i}: lane to lane at row ${laneIn.row}${step.n ? ` (a ${laneIn.row - laneOut.row > 0 ? "rise" : "drop"} of ${Math.abs(laneIn.row - laneOut.row)} from row ${laneOut.row}, ${step.n} columns)` : ""}${e ? `, ${e} column(s) of lane added (the portal on the beat)` : ""}${Math.abs(late0) > 1 && !e ? ` (portal ${late0.toFixed(1)} columns off its beat)` : ""}`); }
    else if (prev) { j = joinPad(prev.cur, cur, settleOf(cur), climb, 0, xr, s.tier);
      // AND A LATE ONE TRIMS THE SECTION BEFORE (2026-11-30, the align passes were 6.5 of a cold build's 15.5 min): a portal that
      // would land 1+ columns late takes columns off the end of the section before when that end is plain (its last columns
      // all alike, no hazard, past its last press by 2+ columns): the same piece a little shorter, no pass re-making it.
      // Up to TRIM columns; brief.flex: false = off
      { const late = col + j.portalAt - (s.speed !== prevSpeed ? 0.8 : 0) - tPrev, k = Math.ceil(late + 0.5), m = prev.map, W = m[0].length;
        const colAt = c => m.map(l => l[c]).join(""), last = colAt(W - 1);
        let ok = !CORR && portalHere && brief.flex !== false && late > 1 && k <= TRIM && W - k >= 16 && prev.tail * prev.bps >= k + 2;
        for (let c = W - 1 - k; ok && c < W; c++) { const cs = colAt(c); if (cs !== last || [...cs].some(ch => HAZ.has(ch))) ok = false; }
        if (!ok && portalHere && late > 1 && process.env.GDLM_TRIM_DEBUG) console.log(`   trim? s${prev.si} late ${late.toFixed(1)} k ${k} W ${W} tail ${(prev.tail * prev.bps).toFixed(1)} cols: ${[...Array(Math.min(W, k + 1)).keys()].map(i => colAt(W - 1 - i)).join(" ")}`);
        if (ok) { const cut = col - k; for (let i = tiles.length - 1; i >= 0; i--) if (tiles[i].c >= cut && tiles[i].c < col) tiles.splice(i, 1);
          col = cut; prev.cur = Object.assign({}, prev.cur, { T: prev.cur.T.filter(q => q.c < prev.cur.w - k), w: prev.cur.w - k }); prev.map = m.map(l => l.slice(0, W - k));
          const pp = parts[parts.length - 1]; if (pp) pp.c1 -= k;
          j = joinPad(prev.cur, cur, settleOf(cur), climb, 0, xr, s.tier); console.log(`   join before s${s.i}: s${prev.si} ends ${k} column(s) sooner (a plain end), the portal on the beat`); } }
      { const late = col + j.portalAt - (s.speed !== prevSpeed ? 0.8 : 0) - tPrev;
        // ALIGN_TOL (2026-12-13, tower timing run: 2 of a floor's 4 redos were 0.5-1.2 columns late, each one a whole seed pool
        // made again, ~55 s): a portal within ALIGN_TOL columns of its beat (~0.1 s) stays; brief.alignTol / GDLM_ALIGNTOL
        if (portalHere && (late > ALIGN_TOL || late < -(EXACT ? 2.5 : FLEX) - 0.5) && !o.dry && brief.localAlign !== false && !CORR && !(o.pins && o.pins[si - 1] && o.pins[si - 1].gen) && (redos[si - 1] || 0) < 2 && !(late > 0 && prev.map[0].length <= 16)) { redos[si - 1] = (redos[si - 1] || 0) + 1;
          localPre[si - 1] = Math.max(EXACT ? -16 : 0, preOf(si - 1) + late + 0.5);   // (exact marks: a piece may be made longer than its time; one with a faster stretch to its end is short even at lead 0)
          const q = snaps[si - 1];
          console.log(`   join before s${s.i}: portal ${Math.abs(late).toFixed(1)} columns ${late > 0 ? "late" : "early"}: s${secs[si - 1].i} made again with its lead ${localPre[si - 1].toFixed(1)}`);
          if (brief.redoPool !== true && picked[si - 1] && !(o.pins && o.pins[si - 1])) redoPin[si - 1] = picked[si - 1];
          // THIS ONE KEEPS ITS PICK TOO (2027-01-02, GDLM 141's upside-down wave): its pool, ~10 min of waves, was made again after every move, and the new winner came in at
          // another height, so its join was 12 columns longer or shorter and the portal missed again the other way. The same seed is made at the moved place;
          // the pool only when it no longer solves or scores far worse. brief.redoPool: true = the pool, as before
          if (brief.redoPool !== true && best && best.c.ok && !pin && s.seed == null) redoPin[si] = { seed: best.seed, kk: best.kk, tier: best.tier || null, type: s.type, from: best.score, ...(s.music !== false ? { music: s.music } : {}) };
          secs[si - 1].type = redoPin[si - 1] ? redoPin[si - 1].type : q.type; s.type = snaps[si].type; restoreTo(q);
          si -= 2; continue sections; } }
      if (portalHere) preSeen.push(j.portalAt);   // what a join here takes (preLearn)
      const late0 = col + j.portalAt - (s.speed !== prevSpeed ? 0.8 : 0) - tPrev; let hb = s.boom || EXACT ? Infinity : BPS[prevSpeed] * P / 2; while (hb < Infinity && hb > 0.27 * BPS[prevSpeed]) hb /= 2;   // (a slow song's half beat is 4 columns: its quarter then)
      // ONTO THE NEAREST HALF BEAT, NOT THE BAR (g217, Evgeni 2026-12-22 on Hellgate 1:34 v25: "too big breaks in these transitions"):
      // up to 5 flat columns were put before the wall only to reach the section's own downbeat, 0.2-0.5 s with nothing to do. A
      // half beat is on the music too (the pinned section after it keeps its clicks on beats); only a boom keeps its exact hit
      let want = -late0 - 0.5; while (want > hb + 0.5) want -= hb;
      const flex = portalHere && brief.flex !== false ? Math.min(FLEX, Math.round(want)) : 0;
      if (flex > 0 && late0 < -1) { j = joinPad(prev.cur, cur, settleOf(cur), climb, flex, xr, s.tier); console.log(`   join before s${s.i}: ${flex} column(s) of flat lead added, the portal on the beat`); }
      jn = j.n; console.log(`   join before s${s.i}: ${j.n} columns${j.core != null ? ` (lead ${j.lead}, core ${j.core}${j.why ? ": " + j.why : ""}, tail ${j.tail})` : ""}${climb ? ` (a climb of ${climb.cols} for the way in ${Math.abs(climb.hi - climb.lo - 3)} rows off the exit)` : ""}`); if (j.pressAt != null) console.log(`   join before s${s.i}: a spike to jump at col ${Math.round(col + j.pressAt)} (a press in the change)`); if (j.blocked) console.log(`   join before s${s.i}: ${j.blocked} hazard(s) on the far side of the ${prev.mode}'s way out (no free flip in the merge)`); for (const q of j.tiles) tiles.push({ t: q.t, c: q.c + col, r: q.r, ...(q.jumpIn ? { jumpIn: true, speed: prevSpeed } : {}) }); }
    // the portal wall: the last column of the join, across the gap the player can be in there
    // after a section the player can leave upside down (ball, spider, wave, an upside-down cube) a gravity portal back to
    // normal stands in the wall (Evgeni on GDLM 78: "after things that can be in both gravities ( ball spider wave ), we need
    // to put an extra portal for the gravity we want"): the next section was checked starting the right way up. No portal of
    // the same mode only to set the band again (he: "many portals where we dont really need to change the view").
    // (a wave never flips by itself: only when its section has gravity portals; Evgeni 2026-11-29: "in the transition, there are
    // sometimes 3 portals not sure why")
    // and only when the player CAN come out upside down (Evgeni 2026-11-30, Hellgate lives v8: "sometimes i have 2 portals of
    // the same gravity in a row"): a wave or an upside-down cube flips only by its own gravity portals, which the route takes
    // (gateFill), so when the last of them is a normal one the wall's N repeats it; ball, spider and swing flip by a click and
    // keep theirs (tools/gravrepeat.js: REPEAT vs SAFETY)
    // and ANY section whose last gravity thing leaves it upside down gets one, a FLIPS mode or not (the full Hellgate's flappy
    // UFO flies mirrored from the roof to its end: the cube after it came in upside down, and its own G then did nothing)
    if (prev && (mode !== prev.mode || s.speed !== prevSpeed || fixGrav)) aligned.push({ si: si - 1, late: +(col + (j ? j.portalAt : 0) - (s.speed !== prevSpeed ? 0.8 : 0) - tPrev + (s.boomLead || 0) * BPS[prevSpeed]).toFixed(2), pre: preOf(si - 1), pad: j && !j.lane && j.lead != null ? j.lead - LEAD : 0, ...(s.boom ? { boom: s.boom } : {}) });   // a speed change: its portal (2 columns before the wall's mode portal) on the beat -- Evgeni on Hellgate v13 at 40 s: "the beat happens before the speed portal, feels delayed"
    if (prev && (mode !== prev.mode || s.speed !== prevSpeed || fixGrav)) portals.push({ to: s.type, c: col + (j ? j.portalAt : 0), row: j && j.lane ? laneIn.row : prev.exitRow, speedIn: prevSpeed, mode: mode !== prev.mode ? mode : null, grav: fixGrav, speed: s.speed !== prevSpeed ? s.speed : null, from: prev.mode, next: col + (j ? j.n : 0) + 1, lane: !!(j && j.lane), j0: j ? col : null });
    // the level's OPENING without the entrance type (Evgeni 2026-11-30: "straight decent gameplay from the start"): GD spawns the
    // cube on the ground, the first section's floor stands rows up -- a start ramp (tools/startramp.js's 45-degree slopes on
    // block columns, walked up with no press) from column 1 to the section's floor at its first columns, then the section
    if (!prev && s.type !== "entrance" && mode === "cube") {
      // the ramp climbs to the floor the section's own route STARTS on, never over it: an upside-down cube's first columns
      // also hold its roof, and the highest block there put the ramp on top of the roof (GDLM 101 regen, Evgeni 2026-12-02:
      // "really bad bug, we skip the gameplay"; GENERATOR_ISSUES g038; tools/startskip.js catches it)
      const rt0 = best.c && best.c.route, ep0 = rt0 && rt0.find(q => q[0] >= 0), under = ep0 ? ep0[1] + 0.5 : Infinity;
      const fl = Math.max(0, ...cur.T.filter(q => q.c <= 1 && "#/\\".includes(q.t) && q.r < under).map(q => q.r + 1));
      // NO RAMP (Evgeni 2026-12-14: "can we just start somewhere else ( on height for example ) instead of teleporting or
      // blacking the screen"; the ramp's slope launch read as "weird jumps"): the player is BORN on the floor -- make.js
      // spec.spawn (GD's spawn group kA36 + a 38xx marker) -- on a pedestal of the level's own blocks from column 0 to the
      // section; brief.startRamp: true = the old ramp. tools/startcheck.js
      if (fl > 0 && brief.startRamp === true) { for (let k = 0; k < fl; k++) { for (let r = 0; r < k; r++) tiles.push({ t: "#", c: col + 1 + k, r }); tiles.push({ t: "/", c: col + 1 + k, r: k }); }
        jn = fl + 1; console.log(`   s0: a ${fl}-row start ramp up to the first section's floor (columns 1-${fl})`); }
      else if (fl > 0) { for (let k = 0; k <= 1; k++) for (let r = 0; r < fl; r++) tiles.push({ t: "#", c: col + k, r });
        jn = 2; spawnRow = fl; console.log(`   s0: born on the first section's floor (row ${fl}, spawn group), no ramp`); } }
    const c0 = col + jn;
    // an apron after a mode portal: no hazard in the new section's first APRON columns (a section is generated and
    // checked entering at its own start, but the portal can leave the player at another row: GDLM 76 v3's swing put a saw
    // right where the cube came out of the wall, block 592; and no input is forced right after a mode change, fairness.js)
    const apron = prev && mode !== prev.mode ? APRON : 0;
    for (const q of cur.T) if (!(q.c < apron && HAZ.has(q.t))) tiles.push({ t: q.t, c: q.c + c0, r: q.r });
    // the section's sub-block offsets (z.offsets {"c,r": [dx, dy]} units), moved to the level's columns
    if (z.offsets) for (const k in z.offsets) { const [c, r] = k.split(",").map(Number); offsets[(Math.floor(c0) + c) + "," + r] = z.offsets[k]; }
    // the camera ahead and the start mark (see joinPad): where the player comes out, from the section's own checked route
    { const rt0 = best.c && best.c.route, ep = rt0 && rt0.find(q => q[0] >= 1), entry = ep ? Math.round(ep[1]) : null;
      if (prev && entry != null && brief.settle !== false && (isNew(cur) || (prev.exitRow != null && Math.abs(entry - prev.exitRow) >= 3))) {
        const d = prev.exitRow != null ? entry - prev.exitRow : 0, pc = col + (j ? j.portalAt : 0), ahead = Math.ceil(1.0 * BPS[prevSpeed]);
        // no slide into a banded mode: GD centres the camera on the new band by itself, and an offset held into it pushes the
        // band's floor or roof out of the view (TowerOfSkill floor 1, 2026-11-30: +84 into a ship, 3 deaths of 3; tools/gdframe.js)
        // ... nor OUT of one: the slide starts `ahead` before the portal, while the player is still in the band, and GD moves the
        // band with the offset -- RainbowRoad v10 at 18% (Evgeni 2026-12-12: "the portal on the top is still bugged"): a -105
        // slide under the orange ship's climb to a cube portal at the band's top put the portal over GD's view and the roof
        // under it (tools/portalframe.js CUT, tools/gdframe.js HIDDEN, tools/bandcam.js)
        const bandOf = m => BANDED.has(m) || m === "ball" || m === "spider";
        if (Math.abs(d) >= 3 && brief.camSlide !== false && !bandOf(mode) && !bandOf(prev.mode)) { const dy = Math.max(-150, Math.min(150, Math.round(d * 30 * 0.7)));
          extra.push([1916, pc - ahead, (z.map.length + 4), { props: { 28: "0", 29: String(dy), 10: "0.8", 30: "2", 85: "2" } }]);
          extra.push([1916, c0 + 1, (z.map.length + 4), { props: { 28: "0", 29: "0", 10: "0.6", 30: "2", 85: "2" } }]); }
        // the start mark: a soft dot over the spot the gameplay starts at, a small caret under it pointing down at the way in
        // ... only where the player lands on a way in: a flying mode has none, and a caret over open air reads as a jump mark with
        // nothing to jump (Evgeni 2026-12-01, TowerOfSkill v22 floor 3's ship, a screenshot)
        // OFF since Evgeni 2026-12-02 on GDLM 103 283.4: "dont know what this marker is" (g065): a mark that reads as nothing is
        // clutter; the settle and the camera ahead show the new place. brief.startMark: true = back on
        if (!BANDED.has(mode) && brief.startMark === true) {
        extra.push([1764, c0, entry + 1, { group: ARRIVE_G, ch: 1011, dy: 8, props: { 32: "0.8" } }]);
        extra.push([460, c0, entry + 1, { group: ARRIVE_G, ch: 1011, rot: 90, dy: -6, props: { 32: "0.5" } }]); }
        arrivals.push({ i: s.i, c: c0, entry, camera: Math.abs(d) >= 3 ? d : 0 }); } }
    chosen.push({ z, c0, c: best.c });
    // FREE OBJECTS (smooth corridors: curved wall deco + the hidden saws that are its hitbox, the ship's zoom pair) into the spec,
    // with their colour channels; triggers the piece put before its column 0 (the zoom must be on before the mode portal sets
    // the band, tools/smoothship.js) go before the join's portal instead
    if (z.free && z.free.length) { const pp = portals.length && portals[portals.length - 1].to === s.type ? portals[portals.length - 1].c : null,
        pre = pp != null ? Math.min(0, (pp - c0) * 30 - 45) : 0;
      for (const f of z.free) { const g = f.x < 0 ? Object.assign({}, f, { x: Math.min(f.x, pre) }) : f; extra.push(...require("../lib/planreplay.js").freeCells([g], c0)); }
      Object.assign(freeChannels, z.colours || {}); }
    { const d = s.music !== false && brief.innerSpeed !== false ? sped(z.map, s.speed) : 0; if (Math.abs(d) > 0.05) { tcol += d; console.log(`   s${s.i}: speed portals inside, ${(d / BPS[s.speed]).toFixed(2)} s quicker than its length: the next section's time moved along`); } }
    if (z.motifs) { for (const t of Object.keys(motifFrom)) for (const id of Object.keys(motifFrom[t])) if (motifFrom[t][id] >= si) { delete motifFrom[t][id]; delete motifBank[t][id]; }   // (a redo went back past it)
      const B = motifBank[s.type] = motifBank[s.type] || {}, F = motifFrom[s.type] = motifFrom[s.type] || {}; for (const [id, m] of Object.entries(z.motifs)) if (!B[id] && m.length) { B[id] = m; F[id] = si; }
      if (z.returned && z.returned[1]) console.log(`   s${s.i}: ${z.returned[0]} of ${z.returned[1]} clicks came back with their bar`); }
    picked[si] = { seed: best.seed, kk: best.kk, tier: best.tier || null, type: s.type, ...(s.music !== false ? { music: s.music } : {}) };
    if (o.journal) o.journal(si, { seed: best.seed, kk: best.kk, tier: best.tier || null, ...(s.music !== false ? { music: s.music } : {}), ...(best.gen ? { gen: best.gen } : {}) });
    parts.push({ i: s.i, sub: s.sub, seed: best.seed, kk: best.kk, tier: best.tier, gen: best.gen, music: s.music !== false ? s.music : undefined, type: s.type, mode, c0: col, c1: c0 + cur.w, look: s.look, b0: s.b0, b1: s.b1, kind: s.kind, drop: s.drop, bridge: s.bridge, speed: s.speed, ud: !!s.ud, t0: s.t0, t1: s.t1, floor: SJ.floorEdge(cur.T, 0, "L") });
    report.push(`s${s.i} b${s.b0}-${s.b1} ${s.kind.padEnd(6)} ${s.mode.padEnd(7)} ${s.speed} ${s.type} (${z.name}, ${best.tier || s.tier}) cols ${col.toFixed(0)}-${(c0 + cur.w).toFixed(0)} seed ${best.seed}: ` +
      (best.c.ok ? `${best.c.presses} presses, ${best.c.label}` : best.c.ok === null ? "not checked" : "DOES NOT SOLVE ALONE"));
    // (a ship's raw candidate check keeps no route: its door is then the plan's own path end -- 2026-12-13, every ship -> cube door was lost and the join ramped)
    const rt = best.c && best.c.route; col = c0 + cur.w; prev = { cur, map: z.map, bps: BPS[s.speed], si, mode, raw: s.mode, flips: z.map.some(l => /[GN]/.test(l)), endsFlipped: lastGrav(z.map) === "G", tail: best.c && best.c.ok ? edgeGaps(best.c.inputs, z.map[0].length, BPS[s.speed]).tail : 0, exitRow: rt && rt.length ? Math.round(rt[rt.length - 1][1]) : (() => { const W0 = z.map[0].length, pp = Array.isArray(z.path) ? z.path.filter(q => q[0] <= W0) : []; return pp.length ? Math.round(pp[pp.length - 1][1]) : null; })(), lane: CORR && z.corridors ? z.corridors.end : null }; if (/^(ship|wave|ufo|swing)$/.test(mode) && prev.exitRow != null) cur.flyRow = prev.exitRow;   // (lib/scenejoin.js: the join's mouth stays in this flyer's band)
    prevSpeed = z.endSpeed || s.speed; if (z.endSpeed) prev.bps = BPS[z.endSpeed]; seamOut[si] = CORR && z.corridors && z.corridors.end ? z.corridors.end.row : null;
    // TIME PER SECTION (Evgeni 2026-11-30: "did we explain what we do there 30 min, per section"): this section's wall time and
    // its share of each PROF bucket, summed over the whole run by the main block (secTable)
    secTimes.push({ i: s.i, type: s.type, mode: s.mode, ms: Date.now() - secT0, b: Object.fromEntries(Object.keys(PROF.t).map(k => [k, PROF.t[k] - (secP0[k] || 0)]).filter(([k, v]) => v > 0)) });
  }
  if (arrivals.length) console.log(`   arrivals shown: ${arrivals.map(q => `s${q.i} at col ${Math.round(q.c)}${q.camera ? " (camera " + (q.camera > 0 ? "+" : "") + q.camera + " rows)" : ""}`).join(", ")}`);
  // the seed plan (spec.seedPresses): each chosen section's own route, stitched by place -- the level replays it and the
  // solver searches only where it dies (the joins). A check from the cache made before routes were kept is redone here.
  const seedPresses = [];
  if (!o.dry) {
    const redo = chosen.filter(q => q.c && q.c.ok && !q.c.inputs);
    if (redo.length) { console.log(`   seed plan: ${redo.length} section routes to redo (cached without their inputs)`);
      const res = o.jobs > 1 ? checkMany(redo.map(q => q.z), o.jobs) : redo.map(q => LC.check(q.z)); redo.forEach((q, i) => { q.c = res[i]; MEMO.set(memoKey(q.z), res[i]); }); }
    for (const q of chosen) { const c = q.c; if (!c || !c.ok || !c.inputs) continue;
      for (const [a, b] of c.inputs) seedPresses.push({ x: +((q.c0 + a) * 30).toFixed(1), x1: +((q.c0 + b) * 30).toFixed(1) }); }
    // the JUMP INTO THE PORTAL is planned too (g095, Hard and up): one tap SJ.jumpLead units before the join's small spike
    // (lib/scenejoin.js JUMPIN_LEAD, measured in the sim); the join check only repairs it
    for (const q of tiles) if (q.jumpIn) { const x = (Math.floor(q.c) + 0.5) * 30 - SJ.jumpLead(q.speed || "1x");
      if (!seedPresses.some(e => Math.abs(e.x - x) < 45)) seedPresses.push({ x: +x.toFixed(1), x1: +(x + 8).toFixed(1), jumpIn: true }); }
    seedPresses.sort((a, b) => a.x - b.x);
    console.log(`   seed plan: ${seedPresses.length} presses from ${chosen.filter(q => q.c && q.c.inputs).length} of ${chosen.length} sections`);
  }
  { const tot = Date.now() - tBuild, known = Object.keys(PROF.t).filter(k => !/incl\.|cache key|: its /.test(k)).reduce((a, k) => a + PROF.t[k], 0);   // nested buckets not summed twice
    console.log(`   time: sections ${(tot / 1000).toFixed(1)} s -- ${PROF.line()}, the rest ${((tot - known) / 1000).toFixed(1)} s`); }
  PGs("step", "sections", "done", { note: parts.length + " sections, each checked alone" }); PGs("step", "layout", "doing", { now: "joining the layout" });
  // the joined map -> objects
  const H = Math.max(...tiles.map(q => q.r)) + 1, W = Math.ceil(col), g = Array.from({ length: H }, () => Array(W).fill("."));
  for (const q of tiles) if (q.r < H && q.c < W) g[H - 1 - q.r][Math.floor(q.c)] = q.t;
  // ROOM TO JUMP THROUGH THE GATE (Evgeni 2026-11-30: "doesnt die instantly after some portal if on the ground normally";
  // tools/transitions.js: a cube that holds jumps at the gate and, in its new mode, rose into the next section's roof right
  // after the portal -- full Hellgate cube -> ball, 4 of 4 ball entries). Arriving on the ground in a jumping mode, the join's
  // columns around the wall and the next section's first APRON columns get no roof, solid or hazard, lower than a full jump
  // over the floor (cube 4 rows over the step, robot 6): a player who holds lives through the change; the gate below is as tall
  const JUMP_ROWS = { cube: 4, robot: 6 }, open = ch => ch === "." || ch === "D", CLR = "#/\\7r^vojimnqs";
  // (and arriving INTO a jumping mode from anywhere: the cube / robot after the portal jumps at once when held)
  // INTO A UFO, ITS FIRST HOP TOO (2026-12-14, RainbowRoad v20.1: a tap 0.13 s after cube -> ufo hopped the ufo, still rising
  // from the cube's jump, into the side of a roof pillar 4 columns past the portal; tools/transitions.js tapIt, every mode change):
  // the ufo's hop gets the cube's rows and 3 columns more of apron
  const INTO_ROWS = { ufo: 4 }, INTO_COLS = { ufo: 3 };
  for (const p of portals) { const J = Math.max(JUMP_ROWS[p.from] || 0, JUMP_ROWS[p.mode] || 0, INTO_ROWS[p.mode] || 0); if (!J || p.lane) continue;   // a lane is its own room (cube / robot lanes are 4 rows)
    const c = Math.floor(p.c); let f = p.row != null ? Math.max(0, Math.min(H - 1, p.row)) : 0;   // no route (a --dry build): from the bottom
    if (p.row == null) while (f < H - 1 && !open(g[H - 1 - f][c])) f++;
    // (a flyer's exit row can lie inside the wall over the join's own gate: the open run under it first, else over it. Hellgate 1:34 v25,
    // ship out at row 7 over a gate at rows 3-5: "the floor" was row 7, so the cut left the gate's roof standing as a rock point, g208)
    // (only a flyer: a spider / ball that leaves hanging keeps the join's own low gate -- a taller one lifted its portal off the floor
    // and the seal under it stood as a nub in the way of a spider running below, v25 at 53.3 s)
    if (/^(ship|ufo|swing)$/.test(p.from || "") && !open(g[H - 1 - f][c])) { let k = f; while (k > 0 && !open(g[H - 1 - k][c])) k--; if (!open(g[H - 1 - k][c])) { k = f; while (k < H - 1 && !open(g[H - 1 - k][c])) k++; } if (open(g[H - 1 - k][c])) f = k; }
    while (f > 0 && open(g[H - 1 - (f - 1)][c] || ".")) f--;   // the floor's top row at the wall
    const c1 = Math.min(W - 1, Math.floor(p.next != null ? p.next : c + 4) + APRON - 1 + (INTO_COLS[p.mode] || 0));
    // OUT OF A SHIP / UFO / SWING THE WHOLE JOIN GETS THAT ROOM (g208, Hellgate 1:34 v25 at 75.3 s, ship -> robot): the cut started 3
    // columns before the portal, so what the join's roof had come down to before them stayed as a rock point hanging into the ship's
    // way, open air behind it. Cut from the join's first column on, the roof runs level from the section's end to the portal
    const from0 = /^(ship|ufo|swing)$/.test(p.from || "") && p.j0 != null ? Math.min(c - 3, p.j0) : c - 3;
    for (let cc = Math.max(0, from0); cc <= c1; cc++) { let seen = false;   // only what hangs over open air (a roof), never the floor
      for (let r = f; r <= Math.min(H - 1, f + J); r++) { const ch = g[H - 1 - r][cc]; if (open(ch)) { seen = true; continue; } if (seen && CLR.includes(ch)) g[H - 1 - r][cc] = "."; } } }
  const map = g.map(l => l.join(""));
  // portal walls: portals stacked over the open run the player is in there (the section before's route leaves it at
  // exitRow; every 3 rows), and
  const wallCells = [], slopeCells = [], clearCells = [], fillCells = [];
  // the wall: every other cell of the column is a block, up to above the band, so no path goes around it
  for (const p of portals) {
    if (p.row == null && (p.from === "cube" || p.from === "robot")) { let f = 0; const ci = Math.floor(p.c); while (f < H - 1 && !".D".includes(map[H - 1 - f][ci])) f++; p.row = f; }   // no route (a --dry build): the floor
    const c = p.c; let run0 = gapOf(map, c, p.row);
    // arriving in a flying mode, the wall opens only onto the next section's way in (its first column's run): an open stretch before
    // the wall left the whole height open, and GDLM 78's ship came through high and flew over the next corridor's roof
    if (p.next != null && BANDED.has(p.from)) { const nr = gapOf(map, Math.floor(p.next), p.row), a = Math.max(run0.a, nr.a), b = Math.min(run0.b, nr.b);
      // no overlap: the gate stays on the player's own run (the easy Hellgate, 21.4 s: the UFO left low under its roof, the
      // fallback put the gate 7 rows up on the ship's way in and the wall killed it; the portals follow the player anyway)
      const fb = { a: Math.max(run0.a, nr.a - 1), b: Math.min(run0.b, Math.max(nr.b, nr.a + 2)) };
      run0 = b - a >= 2 ? { a, b } : fb.b - fb.a >= 2 && (p.row == null || (p.row >= fb.a - 1 && p.row <= fb.b + 1)) ? fb : run0; }
    // A ROOM'S ROOF CAPS THE WALL (2026-12-11, GDLM 111 rebuild: the tower's floor 2 was thrown twice "too big for the room",
    // 19-20 rows against the room's 18, though every section was 10-15 rows: a portal opening onto open air above has run0.b at
    // the map's top, so the wall stood H + 5 rows): brief.maxRows = the room's height (towergen's GEN_ROWS) -- the room's own
    // roof closes the column above it, so the wall needs to go no higher
    const top = Math.min(brief.maxRows ? brief.maxRows - 1 : Infinity, Math.max(H, run0.b + 4) + 2);
    // arriving on the ground in a jumping mode (cube, robot; a ball cannot climb it): a one-block step under the portals, so it is taken in the air on
    // a jump, not walked into (the judge's "walked portal": official portals 93% taken on the move; Hellgate thread's run)
    // (3 rows open over the step are enough for a cube: the short Hellgate's cube -> ball wall had a ceiling 4 rows up and was walked into)
    // NOT INTO A SHIP / UFO / SWING (g190, Hellgate 1:34 v23 2026-12-21): the step (and the slope onto it, which launches) sent the
    // cube into the ship portal rising at vy 8.8, while the piece's own plan and its check (lib/planreplay.js level) walk in at
    // rest on the join's flat (g184: into these modes the jump lands first and the cube walks in). The level's route there
    // was re-solved round the jump-in: 12 inputs with 0-tick windows, and a player holding into the portal died 0.24 s in
    const ground = !p.lane && (p.from === "cube" || p.from === "robot") && !/^(ship|ufo|swing)$/.test(p.mode || "") && run0.b - run0.a >= 3, run = ground ? { a: run0.a + 1, b: run0.b } : run0;
    // with a slope up onto it (Evgeni 2026-11-30: "doesnt die instantly after some portal if on the ground normally"): a cube
    // that does not press walks up the slope into the portal instead of into the step's side (tools/transitions.js)
    // NO HOLE BEFORE THE STEP (g219, Evgeni 2026-12-22 on Hellgate 1:34 v25 at 6.4 s: "dont like this hole before transition"): the
    // section's floor ended at the step's own height, the join sank a row for 2 columns and the step stood up again -- a notch to
    // hop over right at the portal. Floor as high as the step within STEP_BACK columns before it is carried on to the step
    // instead; else the slope stands before the WHOLE wall (with a speed or gravity portal the wall is 2 columns wide, and the
    // slope was drawn inside its first one: a bare block face to walk into)
    if (ground) { wallCells.push([c, run0.a]); const c1 = p.grav || p.speed ? c - 1 : c, FL = "#/", STEP_BACK = 6, at = (cc, r) => (map[H - 1 - r] || "")[Math.floor(cc)] || ".";
      let back = null; for (let cc = c1 - 1; cc >= c1 - STEP_BACK && cc >= 0; cc--) { if (at(cc, run0.a) === "#" && !FL.includes(at(cc, run0.a + 1))) { back = cc; break; } if (at(cc, run0.a) === "/" || HAZ.has(at(cc, run0.a))) break; }
      if (back != null) { for (let cc = back + 1; cc < c1; cc++) { wallCells.push([cc, run0.a]); fillCells.push([cc, run0.a]); } if (c1 - back > 1) console.log(`   portal ${p.mode || "speed"} at col ${Math.round(c)}: the ${c1 - back - 1}-column dip before its step filled`); }
      else slopeCells.push([c1 - 1, run0.a]); }
    // ONE portal of each kind, in a 3-row gate the player comes through at its exit row (Evgeni on GDLM 78 v10: "the corridor is
    // not in vision of the game, its not centered. and i hit a structure off screen"; tools/portalwalls.js: official levels change
    // mode with one portal). A stack of portals every 3 rows set the flying band by whichever one the player touched, so GD's
    // camera framed another band than the next corridor's; one portal at the row the player arrives at sets one band, and the
    // portal's 90-unit box covers the whole gate. The speed and gravity columns before it are gated the same way, so none is missed.
    // Out of a mode that flips (ball, spider, swing, the wave's gravity): the section's own route says where it left, but in the
    // joined level the player can come out on the other side (Hellgate's rebuild, 13.3 s: the ball rolled out on the roof, the
    // 3-row gate sat on the floor and the wall killed it). Then the gate is the whole open run, with ONE portal of each kind
    // stretched over it (scale y, key 129; Evgeni: a tall gate is one portal stretched, never a stack of copies).
    // And a flip mode can leave in ANY open run of the column (Hellgate's rebuild, 13.1 s: the ball came out under a slope on
    // the floor while its own route had left on the roof, and the gate sat in the roof run): then every open run of the column
    // gets its gate, one portal of each kind per run, so whichever way it leaves it changes mode.
    const runsHere = FLIPS.has(p.from) ? runsOf(map, c).filter(x => x.closed && x.b >= x.a && x.a <= top) : [run];
    if (FLIPS.has(p.from) && !runsHere.some(x => x.a <= run.b && x.b >= run.a)) runsHere.push(run);
    // and the portals FOLLOW THE PLAYER (Evgeni 2026-11-29: "another option people do is making the portal follow the player so
    // it can never miss it"; a 3-row gate was wider than a portal's box, so the wave passed under it at 132 s): ONE portal of
    // each kind, in a group two move triggers carry onto the player's row a few columns before the wall (tools/followportal.js:
    // move to target = the player, y only, then lock to player Y until past it). The wall keeps an opening in every run the
    // player can come through, but the portals sit only in the first one; they slide to wherever the player is.
    // STATIC NOW (Evgeni 2026-11-30: "in the corridors, put a static portal. those moving ones are soso, especially if you pass
    // through the same place exactly"): brief.followPortals: true brings the followers back
    // but out of a flying mode (ship, wave, ufo, swing, robot) into a big open space (a run of 6+ rows) a portal that follows is
    // fine (Evgeni 2026-11-30: "its fine to do something in big open space")
    // never into a cube corridor, staircase or stair path (Evgeni 2026-11-30: "in the cube corridos/staircase/stairpath also lets
    // not move the portals. no real skips there besides the path"): STATIC_PORTAL_TYPES
    const FOLLOW = brief.followPortals === true || brief.followPortals !== false && !STATIC_PORTAL_TYPES.has(p.to) && /^(ship|wave|ufo|swing)$/.test(p.from || "") && !STATIC_PORTAL_MODES.has(p.mode) && runsHere.some(x => x.b - x.a + 1 >= 6);
    const gates = (FOLLOW ? runsHere.slice().sort((x, y) => (x.a <= run.b && x.b >= run.a ? -1 : 0) - (y.a <= run.b && y.b >= run.a ? -1 : 0)) : runsHere).map((rn, gi) => {
      // (a swing flies: into a static portal its gate is the row it leaves at, as a ship's, not the whole opening -- one 3-row
      // portal in a 7-row gate was flown over, Hellgate's full song at 1:17, 2026-12-22)
      const tall = FLIPS.has(p.from) && !(p.from === "swing" && !FOLLOW && p.row != null) && rn.b - rn.a + 1 > 3;
      const rp = rn.b - rn.a < 2 ? Math.round((rn.a + rn.b) / 2) : Math.max(rn.a + 1, Math.min(rn.b - 1, p.row != null ? p.row : Math.round((rn.a + rn.b) / 2)));
      // GRACE ROOM THROUGH A FLYING GATE (GDLM 110 v4, 2026-12-06, ufo -> ship at 65.68 s: the ufo left at row 5.7, the 3-row gate
      // was clamped to rows 3-5 inside its run, so the wall's cell at row 6 stood a few units over the player and a held ship flew
      // into its face 8 ticks after the portal -- tools/transitions.js "held dies"): out of a ship / ufo the gate is the player's row
      // and 2 rows either side (5 rows, the one portal stretched to 1.3 covers the player's row); the wall's cells start 2 rows off
      // (GDLM 110 v5, 65.67 s: the ufo came out at row 4.75 under a run whose roof at the wall's column was row 5, so the gate was
      // still cut to rows 2-4 and a held ship hit the wall's face: the gate now reaches at least a row over the player's row,
      // past the run's roof -- the clear zone opens those cells 2 columns either side, and the roof after it is the next piece's)
      const fr = !tall && !(ground && ({ cube: 4, robot: 6 })[p.from]) && /^(ship|ufo|swing)$/.test(p.from || "") && p.row != null ? Math.max(rn.a, Math.min(top - 1, Math.round(p.row))) : null;
      const jr = { cube: 4, robot: 6 }[p.from], gate = tall || rn.b - rn.a < 2 ? { a: rn.a, b: Math.min(rn.b, top) } : ground && jr ? { a: rn.a, b: Math.min(rn.b, rn.a + jr - 1) } : fr != null ? { a: Math.max(rn.a, fr - 2), b: Math.max(Math.min(rn.b, fr + 2), Math.min(top, fr + 1)) } : { a: Math.max(rn.a, rp - 1), b: Math.min(rn.b, rp + 1) };
      // ON THE GROUND, ANCHORED (Evgeni 2026-11-30 on Tower v9 in GD: "we miss some portals sometimes ( they are not always fully
      // on the ground ), and sometimes we skip them"): a follower glides to the row the player is on WHEN its trigger fires -- a
      // cube or robot mid-jump then leaves it in the air and lands under it. Out of a ground mode the portal stands on the step,
      // one portal, fixed, its foot on the step and scaled up to 1.3 (rules.js "stretched portal": no more; Evgeni: "the big
      // stretched portals are ugly"), so a run can't pass under it and a jump from the step can't clear it
      // (tools/portalpass.js: extra taps and held jumps before each portal)
      const anchor = !!(ground && jr && !FLIPS.has(p.from)), F = FOLLOW && !anchor, AS = Math.min(1.3, (gate.b - gate.a + 1) / 3);
      const mid = (gate.a + gate.b) / 2, at = anchor ? gate.a : tall ? (FOLLOW ? Math.floor(mid) : Math.max(gate.a + 1, Math.min(gate.b - 1, rp))) : fr != null ? Math.floor(mid) : rp;   // static: a tall gate's one portal (x1.3 at most) on the route's row
      // OUT OF A SHIP / UFO the one portal sits in the gate's MIDDLE, stretched over the gate (Evgeni 2026-12-12 on RainbowRoad's
      // ship -> cube: "its not in the corridor its bugged up"): the gate is clamped into its run, so a portal on the section's
      // own exit row sat at the gate's top, in a notch under the roof, and the joined level's ship (which flies the stretch
      // another way) took it by its box's edge (tools/portalroom.js OFFPATH)
      const ex = fr != null && !anchor && !tall ? { dy: (mid - Math.floor(mid)) * 30, props: gate.b - gate.a >= 2 ? { 129: String(+Math.min(1.3, (gate.b - gate.a + 1) / 3).toFixed(3)) } : {} } : anchor ? { dy: 45 * AS - 15, props: AS > 1.01 ? { 129: String(+AS.toFixed(3)) } : {} } : tall ? (FOLLOW ? { dy: (mid - Math.floor(mid)) * 30, props: { 129: String(+((gate.b - gate.a + 1) / 3).toFixed(3)) } } : { props: { 129: String(+Math.min(1.3, (gate.b - gate.a + 1) / 3).toFixed(3)) } }) : undefined;
      if (F && gi > 0) return gate;   // an opening only: the one set of portals follows the player here too
      const fx = F ? { group: FGROUP0 + portals.indexOf(p) } : ex;   // a follower is one plain portal: it goes where the player is
      // ONE GATE, the portals overlapping (Evgeni 2026-11-29 on the full Hellgate: "the 2 portals can be even closer together, dont
      // need to waste spot for the double portal"): speed, gravity and mode portal a few units apart in the wall's column, not
      // a column each (tools/portalwalls.js SPREAD)
      // THE BAND WHERE THE NEXT SECTION WANTS IT (Evgeni 2026-12-02 on GDLM 103: "bugs will ball and ground, it hits the spike"):
      // GD sets a ball / spider / flying band from the mode portal's height alone (floor = y - band / 2, snapped down to the
      // grid), so an anchored portal on a cube's step put the ball's floor a block over the ground spikes it rolls past. The
      // portal is moved (and stretched up to 1.3) inside its gate until the band's floor is the next section's floor
      // (tools/bandfloor.js HAZ / AIR, rules.js "band floor")
      // (NOT for a piece that flies its own planned band (RUN_PLAN: smoothship, g191, Hellgate 1:34 v23 2026-12-21): its walls are
      // free objects with hidden saws, so the map reads open down to the ground and the portal was moved 46 down to a band on
      // y 0, 60 under the band the piece's plan and check flew in; the route there came out with 0-tick windows)
      const bandY = !F && p.mode && !p.lane && !RUN_PLAN.has(p.to) ? bandPortalY(map, p, gate, at, (fx && fx.dy) || 0, +(((fx && fx.props) || {})[129] || 1), (portals[portals.indexOf(p) + 1] || {}).c, anchor) : null;
      const fxB = bandY ? Object.assign({}, fx || {}, { dy: bandY.dy, props: Object.assign({}, (fx && fx.props) || {}, bandY.scale > 1.01 ? { 129: String(bandY.scale) } : {}) }) : fx;
      if (bandY && bandY.moved) console.log(`   portal ${p.mode} at col ${Math.round(c)}: moved ${bandY.moved > 0 ? "up" : "down"} ${Math.abs(bandY.moved)} so its band's floor is the next section's (y ${bandY.floor})`);
      const dxS = p.grav ? -GATE_DX * 2 : -GATE_DX, add = (id, dx) => extra.push([id, c, at, Object.assign({}, (id === PORTAL[p.mode] ? fxB : fx) || {}, { dx: ((fx && fx.dx) || 0) + dx })]);
      if (p.mode) add(PORTAL[p.mode], 0); if (p.speed) add(SPEEDN[p.speed], p.mode ? dxS : 0); if (p.grav) add(10, p.mode ? -GATE_DX : 0);
      if (F) { const ups = 60 * require("./io.js").GD.SPEEDS[SPIX[p.speedIn] ?? 1].x, tc = c - 2 - FLEAD, hold = +(((FLEAD + 4) * 30) / ups + 0.3).toFixed(2), G = String(FGROUP0 + portals.indexOf(p));
        extra.push([901, tc, top + 2, { props: { 51: G, 100: "1", 138: "1", 101: "2", 10: "0.25", 30: "2", 85: "2" } }]);   // to the player's row
        extra.push([901, tc, top + 3, { props: { 51: G, 59: "1", 10: String(hold) } }]); }                                 // then ride with it
      // A CLEAR ZONE round the gate (Evgeni 2026-11-30 on ThroughHell v5.3 at 78%: "in one transition there is a block very near
      // or inside the portals ... they should be easy to transition"): the gate's rows (and a row above and below it between two
      // flying modes) kept open 2 columns either side of the wall, so no block, slope or spike of either section sits in the
      // portals (tools/portalroom.js CROWDED, rules.js "portal room")
      if (!p.lane) { const GRD = new Set(["cube", "robot", "ball", "spider"]), pad = GRD.has(p.from) || GRD.has(p.mode) ? 0 : 1;
        for (let cc = c - 2; cc <= c + 2; cc++) for (let r = gate.a - pad; r <= gate.b + pad; r++) if (r >= 0 && r <= top) clearCells.push([cc, r]);
        // A CORRIDOR INTO THE GATE out of a flying mode (Evgeni 2026-12-12 on RainbowRoad v11's ship -> cube: "out transitions
        // supposed to be corridor, dunno what this is"; the ship flew open sky to a lone portal): a roof and a floor just outside
        // the gate's clear rows, JOIN_CORR columns before the wall, so the way in is a short lane the portal fills. Only open
        // cells; the join check and make still have to clear it. brief.joinCorridor: false = off. tools/opengate.js checks it.
        if (BANDED.has(p.from) && !tall && !F && brief.joinCorridor !== false) for (let cc = c - JOIN_CORR; cc < c; cc++)
          for (const [r, d] of [[gate.a - 1 - pad, -1], [gate.b + 1 + pad, 1]]) { const at = q => (map[H - 1 - q] || "")[Math.floor(cc)] || ".", open = q => map[H - 1 - q] === undefined || ".D".includes(at(q));
            if (!(r >= 0 && r <= top && open(r))) continue; wallCells.push([cc, r]);
            // CONNECTED, never a thin floating bar (Evgeni 2026-12-12 on v12's ship exit: "bad transition structure looks wierd"):
            // the roof grows up / the floor down to the structure or the band edge within 4 rows, so the lane is cut into mass
            let q = r + d; while (q >= 0 && q <= top && Math.abs(q - r) <= 4 && open(q)) q += d;
            if (q < 0 || q > top || !open(q)) for (let k = r + d; k !== q; k += d) if (k >= 0 && k <= top) wallCells.push([cc, k]); } }
      return gate;
    });
    const inGate = r => gates.some(g => r >= g.a && r <= g.b);
    for (const cc of [c, p.grav || p.speed ? c - 1 : null]) if (cc != null)
      for (let r = 0; r <= top; r++) if (!inGate(r) && (map[H - 1 - r] === undefined || ".D".includes(map[H - 1 - r][cc]))) wallCells.push([cc, r]);
  }
  // the walls go into the map as blocks, so the deco pass dresses them like any structure (Evgeni on the full Hellgate: the
  // ball "goes on invisible structures" -- the wall blocks were plain extra objects the structure designs never saw)
  const Hw = Math.max(H, ...wallCells.map(([, r]) => r + 1)), gw = Array.from({ length: Hw - H }, () => Array(W).fill(".")).concat(g);
  for (const [cc, r] of wallCells) { const ci = Math.floor(cc); if (ci >= 0 && ci < W && ".D".includes(gw[Hw - 1 - r][ci])) gw[Hw - 1 - r][ci] = "#"; }
  for (const [cc, r] of fillCells) { const ci = Math.floor(cc); if (/[\\/.D]/.test(gw[Hw - 1 - r][ci])) gw[Hw - 1 - r][ci] = "#"; }   // (the dip's own slope down too)
  for (const [cc, r] of slopeCells) { const ci = Math.floor(cc); if (ci >= 0 && ci < W && ".D".includes(gw[Hw - 1 - r][ci]) && (r === 0 || gw[Hw - r][ci] === "#")) gw[Hw - 1 - r][ci] = "/"; }
  // (a join's JUMP-IN spike, see joinJump, stays: it is there to send the player into the portal in the air)
  { const wset = new Set(wallCells.map(([cc, r]) => Math.floor(cc) + "," + r)); let nc = 0;
    for (const q of tiles) if (q.jumpIn) { wset.add(Math.floor(q.c) + "," + q.r); wset.add(Math.floor(q.c) + "," + (q.r - 1)); }
    for (const [cc, r] of clearCells) { const ci = Math.floor(cc); if (ci < 0 || ci >= W || wset.has(ci + "," + r) || r >= Hw) continue; const ch = gw[Hw - 1 - r][ci];
      if (ch !== "." && ch !== "D" && !/[A-Z]/.test(ch)) { gw[Hw - 1 - r][ci] = "."; nc++;
        // a spike the cleared cell held goes with it (hanging under it, standing on it): left behind it stood on nothing and
        // tools/spikebase.js bolted a holder block back (short Hellgate copy, 2026-12-01: 6 patched blocks at every seed)
        if (r > 0 && gw[Hw - r][ci] === "v") { gw[Hw - r][ci] = "."; nc++; }
        if (r + 1 < Hw && gw[Hw - 2 - r][ci] === "^") { gw[Hw - 2 - r][ci] = "."; nc++; } } }
    if (nc) console.log(`   portal clear zones: ${nc} cell(s) emptied round the gates`); }
  // NO INPUT NEVER KILLS AT A WAVE ENTRY (Evgeni 2026-11-29, Hellgate: "in the wave transitions, sometimes there are no D blocks
  // on the floors so if i dont click i just die ... cant expect anybody to avoid the ground after wave in a calm transition"):
  // scenejoin's D tiles missed the portal's own cell, joinPad's lead / tail columns and raised floors (a bar with air under it).
  // On the joined map, from 5 columns before each wave portal to as far as a wave let go from the top of its run falls
  // (45 degrees: the run's height + 3 columns), every floor top and roof bottom of every open run gets a D tile (1755).
  // Check: tools/waveentry.js (report.js; the route let go at each wave entry, or each portal from its whole height)
  // (and after each SIZE portal inside a wave: a wave changed to mini or back is a transition too -- tools/transitions.js FAILed
  // RainbowRoad v17's two at 47.8 / 49.8 s, "no input dies, held dies", 2026-12-14)
  const modeAt = c => { let m = null, mc = -1; for (const p of portals) if (p.mode && p.c <= c && p.c > mc) { mc = p.c; m = p.mode; } return m; }, sizeCols = [];
  for (let c = 0; c < W; c++) for (let r = 0; r < Hw; r++) { const ch = gw[Hw - 1 - r][c]; if ((ch === "I" || ch === "S") && modeAt(c) === "wave") { sizeCols.push(c); break; } }
  const armed = process.env.GDLM_WAVEARM === "0" ? 0 : waveArm(gw, Hw, W, portals.filter(p => p.mode === "wave").map(p => p.c).concat(sizeCols), new Set(sizeCols));
  if (armed) console.log(`   wave entries: ${armed} D tiles so a player who lets go lives`);
  // NO SLITS (Evgeni 2026-12-02 on GDLM 101: "wierd gap in structure, cant fall through. better fill such"): a cell (or two) left
  // empty between solids of one row, with a solid or a hazard right behind it (under a floor, over a ceiling), is filled -- the
  // player cannot get into it, so it only reads as a broken structure (sections and joins both made them); tools/holes.js
  const slits = fillSlits(gw, Hw, W); if (slits) console.log(`   slits: ${slits} one / two-cell gap(s) in a floor or ceiling filled`);
  // NO HAZARD SEALED IN A STRUCTURE (Evgeni 2026-12-12 on RainbowRoad v11: "weird spikes inside nowhere", saws boxed in by
  // blocks): a hazard pocket closed in by blocks on every side is filled with block -- no route reaches it; tools/sealedhaz.js
  const sealedN = process.env.GDLM_SEALED === "0" ? 0 : require("./sealedhaz.js").fill(gw, Hw, W); if (sealedN) console.log(`   sealed: ${sealedN} hazard(s) boxed in by blocks filled`);
  const mapW = gw.map(l => l.join(""));
  const objects = ["// built by tools/typebuild.js from section types (tools/sectiongen.js)"];
  for (const e of require("./designthemes.js").withOffsets(require("./designthemes.js").sampleOf(mapW), offsets)) objects.push(e);
  objects.push(...extra);
  // NO STRETCHED PORTALS (Evgeni 2026-11-30 on ThroughHell v5.3 in GD: "the big stretched portals are ugly"): a section's gravity
  // portal over a whole column (a run of G / N cells, which sampleOf stretched with key 129 so no route could miss it) becomes
  // one plain portal that follows the player, as the joins' portals do (tools/followportal.js; rules.js "stretched portal")
  if (brief.followPortals !== false) { let fk = 0, fs2 = 0;   // only flying modes' open runs stay stretched now (sectiongen gateFill)
    // numbered left to right (was: in the map's row order, so a new portal high up in a later section renumbered every one
    // before it, and a one-section rebuild changed groups -- and the incremental solve's reach -- all over the level)
    const order = []; for (let i = 1; i < objects.length; i++) { const e = objects[i];
      if (Array.isArray(e) && [10, 11].includes(e[0]) && e[3] && e[3].props && +e[3].props["129"] > 1.3) order.push(i); }
    order.sort((a, b) => objects[a][1] - objects[b][1] || objects[a][2] - objects[b][2] || a - b);
    for (const i of order) { const e = objects[i];
      const sec = parts.find(q => e[1] >= q.c0 && e[1] < q.c1);
      if (sec && (STATIC_PORTAL_TYPES.has(sec.type) || STATIC_PORTAL_MODES.has(sec.mode))) {   // static: scale 1.3 at most, its foot where the run's foot was
        const s2 = Math.min(1.3, +e[3].props["129"]), props = Object.assign({}, e[3].props); if (s2 > 1) props["129"] = String(s2); else delete props["129"];
        // AT THE ROW THE PLAN CROSSES (g133, GDLM 110 v10: a robot hanging upside down crossed its N column 5 rows up, the static
        // portal sat on the column's foot, the run missed it and fell into the roof; the section alone solved because its check,
        // lib/planreplay.js, already puts a long run's portal where the planned path crosses it). On the column's foot only
        // where no planned path crosses it; always inside the column
        const k = Math.max(1, Math.round(+e[3].props["129"] * 85 / 30)), hp = 85 * s2 / 30, ch = chosen.find(q => q.z && q.z.map && e[1] >= q.c0 && e[1] < q.c0 + q.z.map[0].length);
        let dy = +(85 * s2 / 2 - 15).toFixed(1), row = e[2];
        const pth = ch && Array.isArray(ch.z.path) && ch.z.path.length ? ch.z.path : null, cs = ch ? e[1] - ch.c0 : 0;
        if (pth && process.env.GDLM_STATICFOOT !== "1") { const near = pth.reduce((b, p) => Math.abs(p[0] - cs - 0.5) < Math.abs(b[0] - cs - 0.5) ? p : b, pth[0]);
          if (Math.abs(near[0] - cs - 0.5) < 2) { const yc = Math.max(e[2] + hp / 2, Math.min(e[2] + k - hp / 2, near[1] + 0.5));   // the portal's centre, blocks
            row = Math.floor(yc); dy = +((yc - row - 0.5) * 30).toFixed(1); } }
        objects[i] = [e[0], e[1], row, Object.assign({}, e[3], { props, dy })]; fs2++; continue; }
      const G = String(FGROUP0 + 80 + fk++), tc = e[1] - 2 - FLEAD, ups = 60 * require("./io.js").GD.SPEEDS[1].x, hold = +(((FLEAD + 4) * 30) / ups + 0.3).toFixed(2);
      const props = Object.assign({}, e[3].props); delete props["129"];
      objects[i] = [e[0], e[1], e[2], Object.assign({}, e[3], { props, group: +G })];
      objects.push([901, tc, Hw + 2, { props: { 51: G, 100: "1", 138: "1", 101: "2", 10: "0.25", 30: "2", 85: "2" } }], [901, tc, Hw + 3, { props: { 51: G, 59: "1", 10: String(hold) } }]); }
    if (fk) console.log(`   ${fk} stretched gravity portal(s) -> plain portals that follow the player`);
    if (fs2) console.log(`   ${fs2} stretched gravity portal(s) in corridors / staircases / stair paths -> static portals on the run's foot`); }
  // looks: one design theme per look, a look per section, changed only where the look changes
  const looks = brief.looks || { calm: "void", drop: "hellgate", break: "frost" };
  // and inside one look every section gets its own sky and backdrop option (variety between sections, the look's vibe kept)
  // colour is the orchestrator's decision (Evgeni 2026-11-29: "color should be decisions ... by the orchestrator providing a
  // palette ... and maybe for the section to do whatever it needs with that subset"): ONE level palette (a base hue, one
  // accent), each section a subset of it (a small hue walk and a value step by its kind); a section keeps its look's
  // design and recolours its blocks into its subset (tools/palettecheck.js levelPalette / sectionTheme; DECOART.md
  // "Colour combinations"). brief.palette: {hue, accent, walk} | false (the old per-look skies)
  const PC = require("./palettecheck.js"), DT = require("./designthemes.js"), main = parts.filter(p => !p.sub);
  const palOn = brief.palette !== false, palO = typeof brief.palette === "object" && brief.palette ? brief.palette : {};
  const baseLook = looks.drop || looks.calm || Object.values(looks)[0], baseTh = DT.resolve(baseLook), B0 = typeof baseTh.pal === "string" ? require("./blockdesigns.js").PAL[baseTh.pal] : baseTh.pal;
  const LP = palOn ? PC.levelPalette({ hue: palO.hue ?? PC.hsv(B0.base)[0], accent: palO.accent, walk: palO.walk, hues: palO.hues, kinds: main.map(p => p.kind) }) : null;
  if (LP) console.log(`   palette: base hue ${LP.hue}, accent ${LP.accent}; sections ${LP.sections.map(x => x.hue).join(" ")}`);
  const lsecs = [], nLook = {};
  main.forEach((p, i) => { const th = looks[p.look] || looks.calm || Object.values(looks)[0], k = nLook[p.look] = (nLook[p.look] ?? -1) + 1;
    const ent = LP ? PC.sectionTheme(th, LP.sections[i], palO.hues ? LP.sections[i].hue : LP.hue) : Object.assign(typeof th === "string" ? { theme: th } : Object.assign({}, th), { sky: k % 3 });
    lsecs.push(Object.assign({ from: Math.max(0, Math.round(p.c0) - 2) }, ent, { backdrop: p.kind === "drop" ? ["b", "c"][k % 2] : ["a", "c", "b"][k % 3],
      rung: require("./hellsky.js").rungOf(p.kind, p.drop && p.drop.rank, p.noSplit), ...(LP ? { hue: LP.sections[i].hue } : {}) })); });   // the hell ladder's rung and hue (themes with ladder "hell")
  const hueOf = p => { if (LP) { const i = main.indexOf(p.sub ? main.filter(q => q.c0 <= p.c0).pop() : p); if (i >= 0) return LP.sections[i].hue; } return null; };
  // one calm effect per section, never the same as the section before
  const fx = []; let lastFx = null;
  // brief.sections[k] counts the song plan's sections before the split (the report's sN / p.i count after it): k = the
  // part's place among the main parts, a sub-part takes its main part's
  const secOf = p => main.indexOf(p.sub ? main.filter(q => q.c0 <= p.c0).pop() : p);
  for (const p of parts) { if (p.sub && lastFx === "own") { for (const f of fx) if (f.own && f.sec === secOf(p)) { f.t1 = +((p.b1 - 1) * P - 0.2).toFixed(2); f.c1 = Math.round(p.c1); } continue; }
    if (p.sub) { const f = fx[fx.length - 1]; if (f && lastFx !== "none") { f.t1 = +((p.b1 - 1) * P - 0.2).toFixed(2); f.c1 = Math.round(p.c1); } continue; }
    // a section's own effects (brief.sections[i].fx: a name, {effect, ...options} or a list of them; the options go to the
    // effect, e.g. {effect: "weather", kind: "snow"}), else one calm effect by the section's kind
    const own = (brief.sections || [])[secOf(p)]?.fx;
    if (own) {
      for (const f of [].concat(own)) { const { effect, ...opts } = typeof f === "string" ? { effect: f } : f;
        fx.push({ effect, opts, own: true, sec: secOf(p), t0: +((p.b0 - 1) * P + 0.3).toFixed(2), t1: +((p.b1 - 1) * P - 0.2).toFixed(2), hue: hueOf(p) ?? 265, y: (p.floor + 1.5) * 30, c0: Math.round(p.c0), c1: Math.round(p.c1) }); }
      lastFx = "own"; continue; }
    const list = FX_OF[p.kind] || ["none"], e = list.find(x => x !== lastFx) || "none"; lastFx = e;
    if (e !== "none") fx.push({ effect: e, t0: +((p.b0 - 1) * P + 0.3).toFixed(2), t1: +((p.b1 - 1) * P - 0.2).toFixed(2), hue: hueOf(p) ?? { void: 270, hellgate: 15, frost: 195, toxic: 110, temple: 45 }[looks[p.look]] ?? 265, y: (p.floor + 1.5) * 30, c0: Math.round(p.c0), c1: Math.round(p.c1) }); }
  // transition moments (Evgeni 2026-11-28: a strong beat at a transition must make something happen, "today those feel too
  // simple or not special at all"): the orchestrator plans them here, tools/scenes/typefx.js realises them, the judge checks
  const HUE = { void: 270, hellgate: 15, frost: 195, toxic: 110, temple: 45 };
  const moments = brief.moments === false ? [] : require("./moments.js").plan({ music: require("./sections.js").load(brief.song).music, from: SP.from || 0, P,
    parts: parts.map(p => Object.assign({}, p, { hue: hueOf(p) ?? HUE[looks[p.look]] ?? 265 })), opts: brief.moments || {} });
  if (moments.length) console.log(`   moments: ${moments.map(m => `${m.effects.join("+")} @${m.t} s (${m.why})`).join("; ")}`);
  const firstTheme = require("./designthemes.js").resolve(typeof (looks[parts[0].look]) === "string" ? looks[parts[0].look] : looks[parts[0].look]);
  const spec = {
    name: brief.name, ...(brief.title ? { title: brief.title } : {}), desc: brief.desc || "Made by Claude.",
    notes: `built by tools/typebuild.js from ${o.briefFile || "a brief"}: ${parts.length} sections from section types (${parts.map(p => p.type).join(", ")}), cut at the song's transitions, feel per section; no lego bricks`,
    song: /^\d+$/.test(String(brief.song)) ? { custom: +brief.song } : { official: String(brief.song) }, offset: SP.from,   // an official (RobTop) song by name, e.g. "Clubstep" (GDLM 100)
    grid: { bpm: 60 / P, t0: SP.t0 },
    colours: LP ? { bg: LP.sections[0].sky.bg, ground: LP.sections[0].sky.ground } : { bg: firstTheme.skies[0].bg, ground: firstTheme.skies[0].ground },
    palette: LP || undefined,
    ...(spawnRow ? { spawn: spawnRow } : {}),
    structures: Object.assign({ sections: lsecs }, brief.bgart ? { bgart: brief.bgart } : {}), indicators: brief.indicators === false ? false : { style: brief.indicator || "spark", colour: "auto" },   // brief "indicators": false = none (Evgeni 2026-12-01, ThroughHell v5.18: "lets remove the indicators for hte next build")
    // gate signs (Evgeni 2026-12-05: "lets add "Ball, Wave, Ship" in the section gates"): brief "gateSigns": true = a designed
    // sign (tools/levelsigns.js, hung over the lane) naming the mode at every section's way in where the mode changes
    ...(brief.gateSigns ? { gateSigns: gateSignsOf(parts, P, brief.gateSigns) } : {}),
    ...(brief.areafx ? { areafx: brief.areafx } : {}),
    ...(brief.dress ? { dress: brief.dress } : {}),   // "forge" = the living forge (tools/forgedeco.js) instead of the structure pass + scene
    ...(brief.contrast != null ? { contrast: brief.contrast } : {}),   // the hazard / board look (tools/structdeco.js contrastOf): {hazards: black | hue | ember, board}   // area effects (tools/areafx.js), opt-in per level: brief "areafx": true | {styles, max}
    modern: false, scene: "tools/scenes/typefx.js", fx, moments, outro: brief.outro ?? false,   // the quiet sign over the last 5 s is the ending since 0ce685b; an outro only when the brief asks
    signature: brief.signature ?? true, session: brief.session || "typebuild",
    sectionsInfo: parts.map(p => ({ seed: p.seed, kk: p.kk, tier: p.tier, ...(p.gen ? { gen: p.gen } : {}), ...(p.music ? { music: p.music } : {}), i: p.i, sub: p.sub, type: p.type, mode: p.mode, speed: p.speed, kind: p.kind, ...(p.drop ? { drop: p.drop.rank } : {}), look: p.look, from: Math.round(p.c0), to: Math.round(p.c1), beat: p.b0 })),
    seedPresses: seedPresses.length ? seedPresses : undefined,
    ...(Object.keys(freeChannels).length ? { channels: freeChannels } : {}),
    objects,
  };
  // SECTION LOOKS (Evgeni 2026-11-30: "background deco color changes, and general deco changes between the sections. all in the
  // theme of the song, keeping proper contrasts"): brief "sectionLook": {change: subtle | medium | bold | new, seed, vary, lock,
  // shared, sections} -> tools/sectionlook.js plans each section's look, items and sky from the song's energy, and the
  // chunk extras (scenes/decochunk.js, which runs typefx first) are switched on per section. brief "decochunk" = base extras.
  if (brief.sectionLook) {
    const SL = require("./sectionlook.js"), L = brief.sectionLook === true ? {} : brief.sectionLook;
    // "every": N -> a look per N-bar sub-section (sectionlook.subsections; Evgeni 2026-12-01: "even more changes every smaller section")
    const sub = L.every ? SL.subsections(spec, +L.every) : null;
    const Pl = SL.plan(Object.assign({ theme: (lsecs[0] || {}).theme || "hellgate", kinds: sub ? sub.kinds : parts.map(p => p.kind), lens: sub ? sub.lens : parts.map(p => Math.round(p.c1 - p.c0)), energy: SL.energyOf(+brief.song, sub ? sub.ranges : SL.rangesOf(spec)) }, L));
    const ap = SL.apply(spec, Pl); for (const n of [...SL.describe(Pl), ...ap.notes, ...Pl.notes]) console.log("   look: " + n);
    if (L.change === "new") lsecs.forEach((q, i) => { if (q.rung != null) q.rung = Math.max(0, Math.min(4, Math.round(Pl.sections[i].energy * 4))); });
    spec.scene = "tools/scenes/decochunk.js";
    spec.decochunk = Object.assign({ route: "auto" }, brief.decochunk || {}, { sections: spec.decochunk.sections });
    spec.objColour = spec.objColour || "auto";
  } else if (brief.decochunk) { spec.scene = "tools/scenes/decochunk.js"; spec.decochunk = Object.assign({ route: "auto" }, brief.decochunk); }
  // PURE (Evgeni 2026-12-05: "lets do pure without deco"): brief "pure": true = the layout alone -- no structure deco, scene,
  // effects, moments, indicators or signature; make.js then only solves, and the checks skip the deco / joint sheets
  if (brief.pure) { spec.structures = false; delete spec.scene; delete spec.decochunk; spec.fx = []; spec.moments = []; spec.indicators = false; spec.signature = false; delete spec.palette; spec.pure = true; }
  PGs("step", "layout", "done", { note: `${Math.ceil(col)} columns, ${portals.length} portal walls`, now: "", next: "solve + deco (make.js)" });
  if (CORR && seamsFile && !o.dry) try { fs.writeFileSync(seamsFile, JSON.stringify({ brief: o.briefFile || null, out: seamOut.map(v => v ?? null) }) + "\n"); } catch (e) {}
  return { spec, report, map: mapW, parts, aligned, secTimes, bad: nBad, ms: Date.now() - tBuild };
}
// the run's time table: per section (summed over every build of the run) its wall time and where it went, then each build
// and each --run step. Buckets: generation (+ the seed pool), checks of new maps (the solver), slide/spike polish (its own
// checks inside), the timing knob, seed scores; "other" = cache loads, joins, the rest of the section's loop
// --section KEEPS THE FIXERS' WORK IN THE PINNED SECTIONS (GDLM 100, 2026-12-01: a 5-section rebuild took 51 min, the sections
// 129 s of it; the spec is written fresh, so slidefix / lastfix / deadend / ... found and re-placed every spike of the pinned
// sections again, each round followed by a whole-level make). The old spec's fixer objects (after a "// tools/<fixer>" line)
// that lie in a pinned section go back in, moved by how far that section moved, when the section's own generated objects are
// the same there (same shape, same rows); the fix passes after make then only find what is new in the rebuilt sections.
// THE JOINS BUILT WHOLE, BEFORE ANY SOLVE (Evgeni 2026-12-01: "i want the joining at least to be almost instant"): a mode portal
// sealed over and under in its own column (tools/gateseal.js: no flying past it) and no spike on a cliff edge / slope end in
// ship and wave (tools/cliffspikes.js) are properties of how sections are put together, so they are made here on the layout,
// in the spec, before make solves it -- not found on the built level and patched after with a whole-level re-make.
function joinBuilt(spec) {
  const g = require("./gateseal.js").fix(spec), k = require("./cliffspikes.js").fix(spec);
  if (g.length || k.length) console.log(`joins: ${g.length} mode portal(s) sealed, ${k.length} cliff-edge spike(s) left out (before the solve)`);
  return { sealed: g.length, cliffs: k.length };
}
// THE LATE BLOCKS KEEP THE ROUTE (2026-12-22, Hellgate 3:51: the join check cleared, then the gate sealing put a block in the
// corner a climbing wave cuts right after its portal, and make.js searched for 20+ min for a way that was gone): blocks written
// after the join check (from index n0 on) are tried with its route; the one nearest a death that the bare layout does not have goes
function keepRoute(spec, n0, file) {
  const S = spec.seedPresses || [], added = () => spec.objects.slice(n0).filter(Array.isArray); if (!added().length || !S.length || S.some(q => q.t == null)) return 0;
  const { GD } = require("./io.js"), MK = require("./make.js"), HP = require("./handpolish.js"), T = GD.PHYS.TPS, ev = HP.evOf(S.map(q => ({ a: Math.round(q.t * T), b: Math.round((q.t + q.hold) * T) }))), out = [];
  const run = objects => { const log = console.log; let l; console.log = () => {}; try { l = MK.build({ ...spec, objects }, file || "spec").level; } finally { console.log = log; } return GD.run(GD.makeWorld(l.objects, l.header), ev); };
  if (!run(spec.objects.slice(0, n0)).done) { console.log("   late blocks: the route does not clear without them either, left as they are"); return 0; }
  for (let k = 0; k < 40; k++) {
    const r = run(spec.objects); if (r.done) break;
    const e = r.path[r.path.length - 1], q = added().map(o => ({ o, d: Math.hypot(o[1] * 30 + 15 - e.x, o[2] * 30 + 15 - e.y) })).sort((a, b) => a.d - b.d)[0]; if (!q) break;
    spec.objects.splice(spec.objects.lastIndexOf(q.o), 1); out.push(`${q.o[1]}:${q.o[2]}`); }
  if (out.length) console.log(`   late blocks: ${out.length} taken out again, in the route's way (${out.join(", ")})`);
  return out.length;
}
function lateBlocks(spec, file) { const n0 = spec.objects.length; joinBuilt(spec); wallFoot(spec); return keepRoute(spec, n0, file); }
function carryFixes(oldSpec, spec, only) {
  const oi = oldSpec.sectionsInfo || [], ni = spec.sectionsInfo || [];
  const gen = sp => { const g = []; let fix = false; for (const x of sp.objects || []) { if (typeof x === "string") { fix = /^\/\/ tools\/(?!typebuild)/.test(x); continue; } if (!fix && Array.isArray(x)) g.push(x); } return g; };
  const key = (x, dx) => JSON.stringify([x[0], +(x[1] + dx).toFixed(3), x[2], ...x.slice(3)]);
  const og = gen(oldSpec), ng = new Set(gen(spec).map(x => key(x, 0))), same = new Map();
  oi.forEach((q, si) => { const n = ni[si]; if (only.has(si) || !n || n.seed !== q.seed || n.type !== q.type) return;
    const dx = n.from - q.from, mine = og.filter(x => x[1] >= q.from && x[1] < q.to);
    if (mine.length && mine.every(x => ng.has(key(x, dx)))) same.set(si, { from: q.from, to: q.to, dx }); });
  let tag = null, kept = 0; const add = [];
  for (const x of oldSpec.objects || []) { if (typeof x === "string") { tag = /^\/\/ tools\/(?!typebuild)/.test(x) ? x : null; continue; }
    if (!tag || !Array.isArray(x)) continue;
    const sec = [...same.values()].find(q => x[1] >= q.from && x[1] < q.to); if (!sec) continue;
    if (!add.includes(tag)) add.push(tag); add.push([x[0], +(x[1] + sec.dx).toFixed(3), ...x.slice(2)]); kept++; }
  if (kept) { spec.objects.push("// tools/carried by typebuild --section: the fixers' spikes / blocks of the pinned sections, kept from the last build"); spec.objects.push(...add.filter(x => typeof x !== "string")); }
  console.log(`--section: ${kept} fixer object(s) kept in ${same.size} pinned section(s) that came out the same` + (oi.length - only.size - same.size > 0 ? ` (${oi.length - only.size - same.size} pinned section(s) moved or changed: theirs found again)` : ""));
  // a pin is a seed, not a map: once the generators have changed, or a hand has been over the level, every other section comes out
  // new as well (Hellgate 1:34, 2026-12-23: section 8 asked, all 13 changed). swapsection.js leaves the rest of the spec as it is
  if (oi.length - only.size - same.size > 0) console.log("   !! these are not the built level's sections any more: to change one section and nothing else, node tools/swapsection.js <spec> --sec N --type T --write, then make.js (BUILDING.md)");
}

function secTable(runs, steps, total) {
  const S = new Map(), f = ms => (ms / 1000).toFixed(0).padStart(5), out = [`TIME TABLE (whole run ${(total / 60000).toFixed(1)} min)`];
  const col = { gen: /^generation/, pool: /^seed pool/, check: /^checks/, polish: /^slide\/spike polish/, knob: /^timing knob/, score: /^seed scores/ };
  for (const { r } of runs) for (const q of r.secTimes || []) { const e = S.get(q.i) || S.set(q.i, { i: q.i, type: q.type, mode: q.mode, ms: 0, n: 0, b: {} }).get(q.i);
    e.ms += q.ms; e.n++; e.b.polish = (e.b.polish || 0) - (q.b["polish: its checks"] || 0); e.b.pool = (e.b.pool || 0) - (q.b["seed pool: its generation"] || 0);
    for (const [k, v] of Object.entries(q.b)) { if (/: its /.test(k)) continue; const c = Object.keys(col).find(c => col[c].test(k)) || "other"; if (/incl\.|cache key/.test(k) && c === "other") continue; e.b[c] = (e.b[c] || 0) + v; } }
  out.push("section          mode       builds  total    gen   pool  check polish   knob  score  other  (seconds; pool = its plan replays)");
  let secAll = 0;
  for (const e of [...S.values()].sort((a, b) => a.i - b.i)) { secAll += e.ms; const inner = ["gen", "pool", "check", "polish", "knob", "score"].reduce((x, c) => x + (e.b[c] || 0), 0);
    // "check" = every solver check of a new map (the polish's too); "polish" = the polish without its checks: the columns add up
    out.push(`s${e.i} ${String(e.type).padEnd(14).slice(0, 14)} ${String(e.mode).padEnd(10).slice(0, 10)} ${String(e.n).padStart(4)} ${f(e.ms)} ${["gen", "pool", "check", "polish", "knob", "score"].map(c => f(e.b[c] || 0)).join(" ")} ${f(Math.max(0, e.ms - inner))}`); }
  const builds = {}; for (const { label, r } of runs) { const b = builds[label] || (builds[label] = { n: 0, ms: 0, sec: 0 }); b.n++; b.ms += r.ms || 0; b.sec += (r.secTimes || []).reduce((x, q) => x + q.ms, 0); }
  out.push(`sections, all builds: ${f(secAll).trim()} s; joining + layout outside the sections: ${f(runs.reduce((x, q) => x + (q.r.ms || 0), 0) - secAll).trim()} s`);
  for (const [k, b] of Object.entries(builds)) out.push(`  ${k} x${b.n}: ${f(b.ms).trim()} s (sections ${f(b.sec).trim()} s)`);
  for (const st of steps) out.push(`  ${st.label}: ${f(st.ms).trim()} s`);
  return out;
}
function joinCheck(brief, r, bo, rounds = 4) {
  const { GD } = require("./io.js"), SS = require("./seedsolve.js"), MK = require("./make.js"), avoid = bo.avoid || new Set();
  let known = [], fromX = 0; const fails = {};
  for (let round = 0; round <= rounds; round++) {
    const t0 = Date.now(), spec = r.spec, info = spec.sectionsInfo || [];
    if (!spec.seedPresses || !spec.seedPresses.length) { console.log("   join check: no section routes to start from, left to make.js"); return r; }
    let level; const log = console.log; console.log = () => {}; try { level = MK.build(spec, bo.briefFile || "spec").level; } finally { console.log = log; }
    // GDLM_TYPEBUILD_JCDUMP=<dir> (TYPEBUILD_: gencache leaves it out of the code key): each round's joined level as <dir>/round<N>.level.txt (GD.serializeLevel) (to look at what the join check failed on)
    if (process.env.GDLM_TYPEBUILD_JCDUMP) try { fs.mkdirSync(process.env.GDLM_TYPEBUILD_JCDUMP, { recursive: true }); fs.writeFileSync(path.join(process.env.GDLM_TYPEBUILD_JCDUMP, "round" + (round + 1) + ".level.txt"), GD.serializeLevel(level)); } catch (e) { console.log("   join check: dump failed " + e.message); }
    let w = GD.makeWorld(level.objects, level.header);
    const seeds = known.concat(spec.seedPresses.filter(q => q.x == null || q.x >= fromX));
    if (process.env.GDLM_TYPEBUILD_JCDUMP) try { fs.writeFileSync(path.join(process.env.GDLM_TYPEBUILD_JCDUMP, "round" + (round + 1) + ".seeds.json"), JSON.stringify(seeds)); } catch (e) {}   // node tools/seedsolve.js solves them alone
    console.log(`   join check${round ? " (round " + (round + 1) + ")" : ""}: solving the joined layout from ${seeds.length} known presses${known.length ? " (" + known.length + " kept from the last round)" : ""}`);
    const sd = SS.solveSeeded(w, seeds, { verbose: true });
    if (sd.ok) {
      // SAWS WITH ROOM (Evgeni 2026-11-29, Hellgate's ship at 9%: "this hazard almost impossible for my ship"): on the clearing
      // route, a saw that leaves a flying player less than the tier's room (tools/shiproom.js) becomes a small saw at the same
      // centre, then goes; fewer hazards never kill the route, so it stays as solved
      for (let k = 0; k < 2; k++) {
        const SR = require("./shiproom.js"), path = GD.run(w, sd.events).path, bad = SR.tight(SR.shipRoom(GD, w, path), bo.tier || brief.tier || "normal");
        if (!bad.length) break; let n = 0;
        for (const q of bad) { const it = spec.objects.findIndex(o => Array.isArray(o) && (o[0] === 1706 || o[0] === 1707) && Math.abs(o[1] * 30 + 15 - q.cx) < 2 && Math.abs(o[2] * 30 + 15 + ((o[3] || {}).dy || 0) - q.cy) < 2);
          if (it < 0) continue; n++; if (spec.objects[it][0] === 1706) spec.objects[it] = [1707].concat(spec.objects[it].slice(1)); else spec.objects.splice(it, 1); }
        console.log(`   join check: ${bad.length} saws too tight for a flying player (${bad.map(q => "block " + q.x + " room " + q.room).join(", ")}): ${n} made small or taken out`);
        if (!n) break;
        const log = console.log; console.log = () => {}; try { level = MK.build(spec, bo.briefFile || "spec").level; } finally { console.log = log; }
        w = GD.makeWorld(level.objects, level.header);
      }
      // NO ROLLING ON NOTHING (2026-12-21, Hellgate 1:34 v25: the ball rolled 1 s over open air into the wave gate, held up by the
      // invisible band floor; his rule "we should just die ... all the blocks are like single paths"): where the clearing route
      // rides a bare band edge, blocks go under (over) it, a stretch kept only while the route still clears (tools/bandride.js)
      if (brief.edgeFill !== false) {
        const BR = require("./bandride.js"), P0 = GD.run(w, sd.events).path, rs = BR.rides(w, P0); let put = 0, bare = 0;
        for (const s of rs) { let cs = BR.cells(s, P0); const keep = spec.objects;
          for (let tr = 0; cs.length && tr < 4; tr++, cs = cs.slice(0, -1)) {
            const k = new Set(cs.map(c => c.join())), had = new Set(keep.filter(o => Array.isArray(o) && (o[0] === "block" || o[0] === "slope")).map(o => o[1] + "," + o[2]));
            spec.objects = keep.filter(o => !(Array.isArray(o) && ["spike", 1706, 1707].includes(o[0]) && k.has(o[1] + "," + o[2]))).concat(cs.filter(c => !had.has(c.join())).map(c => ["block", c[0], c[1]]));
            const log = console.log; let l2; console.log = () => {}; try { l2 = MK.build(spec, bo.briefFile || "spec").level; } finally { console.log = log; }
            const w2 = GD.makeWorld(l2.objects, l2.header);
            if (GD.run(w2, sd.events).done) { level = l2; w = w2; put += cs.length; break; }
            spec.objects = keep; }
          if (spec.objects === keep) bare++; }
        if (rs.length) console.log(`   join check: ${rs.length} stretch(es) on a bare band edge: ${put} block(s) put under the route${bare ? `, ${bare} left (nothing fits there)` : ""}`);
      }
      // NO NOTCH AT A FLYING WAY OUT (2026-12-22, Hellgate 1:34 v25 at 39.8 s; his "fixing the bad structures all over the place"):
      // the wave's roof still going up where the join's lower roof starts left a narrow notch and a lone tooth; filled flush, with
      // D tiles on the filled face, each only while the route still clears (tools/roofpocket.js, rules.js "notches")
      if (brief.notchFill !== false) {
        const RP = require("./roofpocket.js"), P0 = GD.run(w, sd.events).path, at = RP.span(GD, P0); let nf = 0, left = 0;
        for (const cx of RP.exits(GD, P0)) for (let tr = 0, skip = 0; tr < 4; tr++) {
          const cellsOf = k => new Set(spec.objects.filter(o => Array.isArray(o) && o[0] === k).map(o => o[1] + "," + o[2]));
          const q = RP.notches(cellsOf("block"), cellsOf("slope"), at, cx)[skip]; if (!q) break; const keep = spec.objects;
          const fill = new Set(q.cells.map(c => c.join()));
          if (keep.some(o => Array.isArray(o) && fill.has(o[1] + "," + o[2]) && !["block", "slope", 1755].includes(o[0]))) { skip++; continue; }   // a pit with spikes in it is meant
          const tooth = new Set(q.tooth.map(c => c.join())), dn = q.side === "roof" ? -1 : 1, face = []; for (let c = q.c; c <= q.e; c++) face.push(c);
          const free = new Set(keep.filter(o => Array.isArray(o)).map(o => o[1] + "," + o[2]));
          spec.objects = keep.filter(o => !(Array.isArray(o) && (fill.has(o[1] + "," + o[2]) || (o[0] === "slope" && tooth.has(o[1] + "," + o[2]))))).concat(q.cells.map(c => ["block", c[0], c[1]]))
            .concat(face.filter(c => tooth.has(c + "," + (q.r + dn)) || !free.has(c + "," + (q.r + dn))).map(c => [1755, c, q.r + dn, { props: { 129: "3" } }]));
          const log = console.log; let l2; console.log = () => {}; try { l2 = MK.build(spec, bo.briefFile || "spec").level; } finally { console.log = log; }
          const w2 = GD.makeWorld(l2.objects, l2.header);
          if (GD.run(w2, sd.events).done) { level = l2; w = w2; nf++; } else { spec.objects = keep; skip++; left++; } }
        if (nf || left) console.log(`   join check: ${nf} notch(es) at a flying way out filled${left ? `, ${left} left (the route needs them)` : ""}`);
      }
      // NO STRUCTURES THAT TOUCH BY A CORNER ONLY (2026-12-23, the full Hellgate in GD at 19 s and 43 s: crossed outlines and a scrap of trim
      // over the first spike at 67 ceiling steps): filled behind the corner, away from the play, while the route clears (tools/cornerpinch.js)
      if (brief.pinchCorners !== false) {
        const keep = spec.objects, P = require("./cornerpinch.js").ofLevel(GD, w, GD.run(w, sd.events).path);
        if (P.length) { spec.objects = [...keep, ...P.flatMap(p => p.cells.map(([c, r]) => ["block", c, r]))];
          const log = console.log; let l2; console.log = () => {}; try { l2 = MK.build(spec, bo.briefFile || "spec").level; } finally { console.log = log; }
          const w2 = GD.makeWorld(l2.objects, l2.header), ok = GD.run(w2, sd.events).done; if (ok) { level = l2; w = w2; } else spec.objects = keep;
          console.log(`   join check: ${P.length} corner(s) where structures only touched ${ok ? "filled" : "left (the route needs them)"}`); } }
      // CURVED WALLS END ON A STRUCTURE (2026-12-23, the full Hellgate at 54, 67, 93 and 94 s; his "do this connection between structures of
      // ship and something better"): a wall that stops a few columns short gets a pillar, a stub of its line goes out (tools/curvejoin.js)
      if (brief.curveJoin !== false) {
        const CJ = require("./curvejoin.js"), at = CJ.routeAt(GD, GD.run(w, sd.events).path); let L2 = level, W2 = w;
        const clears = () => { const log = console.log; console.log = () => {}; try { L2 = MK.build(spec, bo.briefFile || "spec").level; } finally { console.log = log; } W2 = GD.makeWorld(L2.objects, L2.header); if (!GD.run(W2, sd.events).done) return false; level = L2; w = W2; return true; };
        const q = CJ.repair(spec, clears, () => CJ.solidOfWorld(GD, w), at);
        if (q.stubs || q.gaps || q.left) console.log(`   join check: curved walls: ${q.gaps} gap(s) closed, ${q.stubs} stub(s) out${q.left ? `, ${q.left} left (the route needs them)` : ""}`);
      }
      // NO LONE BLOCK IN THE SKY (2026-12-22, Hellgate 1:34 v25; his "fixing the bad structures all over the place"): a blocker of
      // one or two blocks touching nothing was dressed as a small empty box; it becomes saws, which close the same way and read
      // as a hazard, each only while the route still clears (tools/loneblock.js, rules.js "lone blocks")
      if (brief.loneFill !== false) {
        const LB = require("./loneblock.js"), cellsOf = k => new Set(spec.objects.filter(o => Array.isArray(o) && o[0] === k).map(o => o[1] + "," + o[2])); let nl = 0, left = 0;
        for (const comp of LB.lone(cellsOf("block"), cellsOf("slope"))) { const keep = spec.objects, to = LB.toSaws(keep, comp); if (!to) { left++; continue; }
          spec.objects = to; const log = console.log; let l2; console.log = () => {}; try { l2 = MK.build(spec, bo.briefFile || "spec").level; } finally { console.log = log; }
          const w2 = GD.makeWorld(l2.objects, l2.header);
          if (GD.run(w2, sd.events).done) { level = l2; w = w2; nl++; } else { spec.objects = keep; left++; } }
        if (nl || left) console.log(`   join check: ${nl} lone block(s) in the air made saws${left ? `, ${left} left (the route or a hazard needs them)` : ""}`);
      }
      // NO CRACK BETWEEN A FILLED BLOCK AND A SLOPE (2026-12-22, the full Hellgate at 123.8 s; his "weird glitches on the floors"): a
      // fill set against a slope's low side leaves a wedge of air drawn as a horn; the slope becomes a block, all at once or one by
      // one, only while the route still clears (tools/holes.js cracks, rules.js "holes")
      if (brief.crackFill !== false) {
        const all = require("./holes.js").cracks(level).map(q => [q.block, q.row]); let nc = 0;
        const flat = cs => { const keep = spec.objects, k = new Set(cs.map(c => c.join())); spec.objects = keep.map(o => Array.isArray(o) && o[0] === "slope" && k.has(o[1] + "," + o[2]) ? ["block", o[1], o[2]] : o);
          const log = console.log; let l2; console.log = () => {}; try { l2 = MK.build(spec, bo.briefFile || "spec").level; } finally { console.log = log; }
          const w2 = GD.makeWorld(l2.objects, l2.header); if (!GD.run(w2, sd.events).done) { spec.objects = keep; return; } level = l2; w = w2; nc += cs.length; };
        if (all.length) { flat(all); if (!nc && all.length > 1) all.forEach(c => flat([c])); console.log(`   join check: ${nc} of ${all.length} crack(s) between a block and a slope closed`); }
      }
      // NO MODE PORTAL THAT CHANGES NOTHING (2026-12-23, the full Hellgate: three smooth ships had the piece's own ship portal seven
      // columns behind the join's; his "that ball portal which was weird after a ball"): out while the route still clears
      // (tools/playnotes.js doubled, SAME MODE)
      if (brief.doubledPortals !== true) {
        const dup = require("./playnotes.js").doubled(level, sd.events); let nd = 0;
        for (const q of dup) { const keep = spec.objects; spec.objects = keep.filter(o => !(Array.isArray(o) && (o[0] === q.id || o[0] === PORTAL[q.mode]) && o[1] === q.block && o[2] === q.row)); if (spec.objects.length === keep.length) continue;
          const log = console.log; let l2; console.log = () => {}; try { l2 = MK.build(spec, bo.briefFile || "spec").level; } finally { console.log = log; }
          const w2 = GD.makeWorld(l2.objects, l2.header); if (GD.run(w2, sd.events).done) { level = l2; w = w2; nd++; } else spec.objects = keep; }
        if (dup.length) console.log(`   join check: ${nd} of ${dup.length} mode portal(s) that change nothing taken out`);
      }
      // EVERY TRANSITION'S GRACE, BY ADDING STRUCTURE (2026-12-22, Hellgate 1:34 v25): a hold, a tap or no press right after a mode /
      // size change that dies on a block gets a D tile (wave) or the roof carried back to the portal (ball / spider), each only
      // while the route still clears and the transition passes (tools/graceroom.js; rules.js "transitions")
      if (brief.graceFill !== false) {
        const build = s => { const log = console.log; console.log = () => {}; try { return MK.build(s, bo.briefFile || "spec").level; } finally { console.log = log; } };
        const g = require("./graceroom.js").fix(GD, spec, sd.events, build);
        if (g.done.length) { level = g.level; w = g.w; }
        if (g.done.length || g.left.length) console.log(`   join check: ${g.done.length} transition fix(es) by structure (${g.done.map(q => q.t + " s " + q.how).join(", ")})${g.left.length ? `, ${g.left.length} left (${g.left.map(q => q.t + " s " + q.why).join(", ")})` : ""}`);
      }
      // ... AND WHAT IS STILL SHUT GETS A REPAIR BUILT IN (2026-12-23, GDLM 130: a tap right after the ship -> swing gate and a wave let go
      // at its gate died; two rounds of new seeds did not open them, a cut-back roof block and two floor blocks did): tools/gateopen.js
      // tries a ramp, a level roof, a filled step, a slide tile there, keeping only what leaves the route as it is
      if (brief.gateFill !== false) {
        const objs = require("./handpolish.js").playOf(level), w3 = GD.makeWorld(objs, level.header), keep = spec.objects, g = require("./gateopen.js").fix(spec, { objs, header: level.header, w: w3, ev: sd.events, run: GD.run(w3, sd.events) });
        if (g.done.length && g.clears) { const log = console.log; let l2; console.log = () => {}; try { l2 = MK.build(spec, bo.briefFile || "spec").level; } finally { console.log = log; }
          const w2 = GD.makeWorld(l2.objects, l2.header); if (GD.run(w2, sd.events).done) { level = l2; w = w2; } else { spec.objects = keep; g.lines.push("(taken back: the built level's route died)"); } }
        for (const l of g.lines) console.log(`   join check: gate ${l}`);
      }
      // THE WAVE'S NARROW SPOTS (2026-12-22, Hellgate 1:34 v25, 35.3 s): a floor peak / roof dip that leaves the clicks round it under
      // 150 ms (fairness.js "wave") comes off its wall, only while the route still clears (tools/wavepinch.js)
      if (brief.pinchFill !== false && spec.objects.some(o => Array.isArray(o) && o[0] === "wave portal")) {
        const build = s => { const log = console.log; console.log = () => {}; try { return MK.build(s, bo.briefFile || "spec").level; } finally { console.log = log; } };
        // (a level asked to be hard keeps its tight turns: taken off at 150 ms everywhere, every demon's waves came out as loose as a 7 star's, GDLM 141, 2027-01-01)
        const step = brief.rating ? require("../lib/rating.js").stepOf(brief.rating) : 0, ms = step >= 9 ? 35 : step >= 8 ? 45 : step >= 5 ? 90 : 150;
        const g = require("./wavepinch.js").fix(GD, spec, sd.events, build, { ms });
        if (g.done.length) { level = g.level; w = g.w; }
        if (g.done.length || g.left.length) console.log(`   join check: ${g.done.length} wave tooth pair(s) taken off (${g.done.map(q => q.t + " s " + q.was + " -> " + q.now + " ms").join(", ")})${g.left.length ? `, left tight: ${g.left.map(q => q.t + " s " + q.ms + " ms").join(", ")}` : ""}`);
      }
      // NO FLOOR SKIP (Evgeni 2026-11-30, ThroughHell's first 5 s: "the "intended" way is a skip on the floor", "need those
      // floors unskillpable"): a floor of hazards with one free cell between them (h . h . h) is a floor a cube hops along
      // under the planned route; where the route stays 2+ rows above it, each free cell gets the same hazard. tools/floorskip.js
      // checks finished levels. brief.floorFill === false = off.
      if (brief.floorFill !== false) {
        const path = GD.run(w, sd.events).path, low = new Map();
        for (const st of path) { const c = Math.floor(GD.progressX(st) / 30), y = GD.worldXY(st)[1]; low.set(c, Math.min(low.has(c) ? low.get(c) : 1e9, y)); }
        const isFH = o => Array.isArray(o) && (o[0] === 1707 || o[0] === 1706 || o[0] === "spike") && o[2] === 0;
        const at = new Map(); for (const o of spec.objects) if (isFH(o)) at.set(o[1], o);
        const solid0 = new Set(spec.objects.filter(o => Array.isArray(o) && (o[0] === "block" || o[0] === "slope") && o[2] === 0).map(o => o[1]));
        let n = 0;
        for (const [c, o] of [...at]) { const g = c + 1;
          if (at.has(g) || !at.has(c + 2) || solid0.has(g)) continue;
          if ([g - 1, g, g + 1].some(cc => (low.has(cc) ? low.get(cc) : 1e9) < 75)) continue;   // the route comes near the floor here
          const f = JSON.parse(JSON.stringify(o)); f[1] = g; spec.objects.push(f); n++; }
        if (n) { console.log(`   join check: ${n} free cell(s) in hazard floors under the route filled (no floor skip)`);
          const log = console.log; console.log = () => {}; try { level = MK.build(spec, bo.briefFile || "spec").level; } finally { console.log = log; }
          w = GD.makeWorld(level.objects, level.header);
          if (GD.run(w, sd.events).path.some(st => st.dead)) console.log("   join check: !! the route dies after the floor fill (make.js solves again)"); }
      }
      // GRACE AT EVERY MODE CHANGE (Evgeni 2026-11-30 on ThroughHell v5.3 at 78%: "there is a block very near or inside the
      // portals ... they should be easy to transition"; the rule: no death within ~0.5 s of a transition, held or let go --
      // tools/waveentry.js --all, rules.js "transitions"): on the clearing route, each mode change where holding or letting go
      // for 0.5 s dies has the pieces round that death point (blocks, slopes, spikes, saws; never within a row of the route)
      // taken out, up to 6 rounds; fewer pieces never kill the route, which make.js replays
      if (brief.grace !== false && (brief.doors === false || brief.match === false || brief.grace === "patch")) for (let k = 0; k < 6; k++) {
        const WE = require("./waveentry.js"), path = GD.run(w, sd.events).path, TPS = GD.PHYS.TPS;
        const bad = WE.entries(GD, w, sd.events, path, { all: true, secs: 0.5 }).filter(q => q.noinput.dies || q.held.dies);
        if (!bad.length) break;
        const routeY = new Map(); for (const s of path) { const c = Math.floor(GD.progressX(s) / 30), xy = GD.worldXY(s); if (!routeY.has(c)) routeY.set(c, []); routeY.get(c).push(xy[1]); }
        let n = 0; const what = [];
        for (const q of bad) for (const hold of [false, true]) { if (!(hold ? q.held : q.noinput).dies) continue;
          const t = Math.round(q.t * TPS), pre = sd.events.filter(e => e.tick < t), down = pre.length && pre[pre.length - 1].type === "press", ev = pre.slice();
          if (down && !hold) ev.push({ tick: t, type: "release" }); if (!down && hold) ev.push({ tick: t, type: "press" });
          const P = GD.run(w, ev).path, d = P.find(s => s.dead); if (!d) continue;
          const [dx, dy] = GD.worldXY(d);
          // never cut a HOLE (Evgeni 2026-11-30 on v5.6 at 80%: "there is a hole after the tranistion ( like some merge bug
          // that feels the corridor is a hole ) and i insta die there on the floor with the ship"): a block or slope with
          // solid on both sides in its row (or above and below) stays -- only end pieces and hazards go; tools/holes.js checks
          const cell = new Set(spec.objects.filter(o => Array.isArray(o) && (o[0] === "block" || o[0] === "slope")).map(o => o[1] + "," + o[2]));
          const inside = o => (cell.has((o[1] - 1) + "," + o[2]) && cell.has((o[1] + 1) + "," + o[2])) || (cell.has(o[1] + "," + (o[2] - 1)) && cell.has(o[1] + "," + (o[2] + 1)));
          for (let i = spec.objects.length - 1; i >= 0; i--) { const o = spec.objects[i];
            if (!Array.isArray(o) || !["block", "slope", "spike", 1707, 1706].includes(o[0])) continue;
            if ((o[0] === "block" || o[0] === "slope") && inside(o)) continue;
            const cx = o[1] * 30 + 15, cy = o[2] * 30 + 15 + (((o[3] || {}).dy) || 0);
            if (Math.hypot(cx - dx, cy - dy) > 40) continue;
            const ys = routeY.get(o[1]) || []; if (ys.some(y => Math.abs(y - cy) < 40)) continue;
            spec.objects.splice(i, 1); cell.delete(o[1] + "," + o[2]); n++; }
          what.push(`${q.from} -> ${q.to} at ${q.t} s ${hold ? "held" : "let go"}`); }
        console.log(`   join check: no grace at ${what.join(", ")}: ${n} piece(s) round the death point taken out`);
        if (!n) break;
        const log = console.log; console.log = () => {}; try { level = MK.build(spec, bo.briefFile || "spec").level; } finally { console.log = log; }
        w = GD.makeWorld(level.objects, level.header);
      }
      // NO GRACE LEFT -> A NEW SEED, NOT A PATCH (g123, GDLM 110 rebuild 41.17 s: a spider coming in from the wave in the air fell
      // into the face of a 4-row pillar 0.45 s after its portal; the pass above keeps a pillar -- cutting it makes a hole): a mode
      // change where holding or letting go still dies gets the section after it built again with another seed, as a join that
      // has no way through; brief.graceReroll: false = off
      let noGrace = null;
      // (tools/transitions.js routeChecks, the one definition: mode, size and dual changes, a gravity / speed portal on the
      // ground; waveentry.entries saw only mode changes, so a wave's mini / big portal never counted -- RainbowRoad v17: 4 FAILs
      // in transitions.js on a build whose join check said "clears"; and on the last round it still says so, not a silent clear)
      if (brief.grace !== false && brief.graceReroll !== false) {
        const TR = require("./transitions.js"), path = GD.run(w, sd.events).path, TPS = GD.PHYS.TPS;
        const left = TR.routeChecks(GD, w, sd.events, path, { secs: 0.5 }).filter(q => q.fail).map(q => Object.assign({}, q, { to: q.change || "" }));
        if (left.length && round >= rounds) { console.log(`   !! join check: no grace at ${left.map(q => q.t + " s " + (q.change || q.from)).join(", ")} -- out of rounds, left for tools/transitions.js`); left.length = 0; }
        if (left.length) { const q = left[0], tapOnly = !q.noinput.dies && !q.held.dies && q.tap && q.tap.dies, hold = !q.noinput.dies, t = Math.round(q.t * TPS), pre = sd.events.filter(e => e.tick < t), down = pre.length && pre[pre.length - 1].type === "press";
          if (tapOnly) { if (down) pre.push({ tick: t, type: "release" }); pre.push({ tick: q.tap.tick, type: "press" }, { tick: q.tap.tick + 12, type: "release" }); }   // (a stray tap into a ball / spider: tools/transitions.js tapIt)
          else { if (down && !hold) pre.push({ tick: t, type: "release" }); if (!down && hold) pre.push({ tick: t, type: "press" }); }
          const P = GD.run(w, pre).path, st = P.find(z => z.dead) || path[Math.min(path.length - 1, t)];   // where the let-go / held player dies: that section gets the new seed
          noGrace = { x: GD.progressX ? GD.progressX(st) : st.x, what: `${q.from} -> ${q.to} at ${q.t} s ${q.noinput.dies ? "let go" : tapOnly ? "a tap " + q.tap.off + " s in" : "held"}` }; } }
      if (!noGrace) {
      spec.seedPresses = toTimed(sd.events);
      console.log(`   join check: clears (${sd.repairs} local searches, ${((Date.now() - t0) / 1000).toFixed(0)} s); make.js replays this route`);
      return r; }
      sd.dieX = noGrace.x; sd.noGrace = noGrace.what;
    }
    const col = sd.dieX / 30, k = info.findIndex(q => col < q.to + 0.5);
    // dies at the way into section k, or inside it: k's seed is the one to change -- until k has failed twice near its start
    // (Short Hellgate with a new s2 seed, 2026-11-30: every seed of s3 stuck at the same block 8 columns in, five rounds,
    // ~25 min; the way in is made by the section before it, so after two such failures that one gets a new seed)
    fails[k] = (fails[k] || 0) + (k >= 0 && info[k] && col - info[k].from < 15 ? 1 : 0);
    let near = k > 0 && col - info[k].from < 15 && fails[k] > 2 ? k - 1 : k;
    // --section (o.pins): a pinned section cleared in the build that picked it, so it keeps its seed -- the named section next
    // to it takes the new seed (its way out / in is what changed); with none next to it, make.js solves it as it is
    const pinned = i => !!(bo.pins && bo.pins[i] && !avoid.has(bo.pins[i].seed));
    if (pinned(near)) { const alt = [near - 1, near + 1, k].find(i => i >= 0 && info[i] && !pinned(i));
      if (alt == null) { console.log(`   join check: ${sd.stuck ? "stuck" : "no way"} at block ${col.toFixed(1)} in pinned section ${near} (--section keeps it): left to make.js`); return r; }
      near = alt; }
    const sec = info[near];
    if (!sec || round === rounds) { console.log(`   join check: no way at block ${col.toFixed(1)} and ${round === rounds ? "no rounds left" : "no section there"}: left to make.js`); return r; }
    avoid.add(sec.seed);
    try { require("./genreject.js").record({ kind: "reroll", level: brief.name || null, sec: near, type: sec.type, mode: sec.mode, seed: sec.seed, terms: [sd.noGrace ? "no grace" : sd.stuck ? "join stuck" : "no way through"] }); } catch (e) {}
    console.log(`   join check: ${sd.noGrace ? "no grace at " + sd.noGrace : sd.stuck ? "stuck (a repair over its time limit)" : "no way"} at block ${col.toFixed(1)} (section ${near}, ${sec.type} seed ${sec.seed}, cols ${sec.from}-${sec.to}): building it again with another seed`);
    // the route so far, up to a calm stretch before the section before this one, is kept: those columns do not move
    fromX = (info[Math.max(0, near - 1)].from) * 30;
    const p = GD.run(w, sd.events).path, tCut = p.findIndex(q => (GD.progressX ? GD.progressX(q) : q.x) >= fromX);
    known = toTimed(sd.events.filter(e => tCut > 0 && e.tick < tCut));
    if (known.length && known[known.length - 1].open) known.pop();
    // THE OTHER SECTIONS STAY (2026-12-22, Hellgate's full song: one wave of 29 sections stuck at its way in, and the rebuild searched
    // all 29 again, ~4 min each): every section but the one with the new seed is pinned to this build's pick, as the knob build
    // does, so only that one is searched. GDLM_TYPEBUILD_JCPIN=0 = the old full search
    const keep = process.env.GDLM_TYPEBUILD_JCPIN === "0" ? {} : Object.assign({}, ...info.map((q, si) => si !== near && q && q.seed != null && !avoid.has(q.seed)
      ? { [si]: { seed: q.seed, kk: q.kk != null && q.kk >= 0 ? q.kk : 0, tier: q.tier || null, ...(q.gen ? { gen: q.gen } : {}), ...(q.music ? { music: q.music } : {}) } } : {}));
    r = build(brief, Object.assign({}, bo, { dry: false, pre: Object.assign({}, bo.pre), avoid, pins: Object.assign(keep, bo.pins || {}), label: "join-check rebuild" }));
  }
  return r;
}
// events -> seeds with exact times ({t, hold}), as tools/seedsolve.js seedEvents reads them back
function toTimed(events) {
  const TPS = require("./io.js").GD.PHYS.TPS, out = [];
  for (let i = 0; i < events.length; i++) { const e = events[i]; if (e.type !== "press") continue;
    const rel = events.slice(i + 1).find(q => q.type === "release");
    out.push(rel ? { t: +(e.tick / TPS).toFixed(6), hold: +((rel.tick - e.tick) / TPS).toFixed(6) } : { t: +(e.tick / TPS).toFixed(6), hold: 0.02, open: true }); }
  return out;
}
module.exports = { MIN_PPS, polishSteps, polishSeed, polishMany, memoKey, waveArm, plan, build, TYPES, gapOf, bandPortalY, blockSlide, closeBelow, joinCheck, keepRoute, toTimed, joinPad, joinPrev, JOIN: { LEAD, TAIL0, FLEX, PRE, SETTLE_S } };

// THE CHECKS AFTER MAKE (judge, secret ways, view, deco and joint sheets, deco geometry -> <level>.report.txt). A --section run
// starts them in the background (Evgeni 2026-12-01: "i want the joining at least to be almost instant"): the swapped level is
// ready after make, the report lands ~35 s later (48 s level; log in local/logs/typebuild_checks/); --checks waits for them;
// `typebuild <brief> --checks-only` runs them alone on the built level.
// Two lanes side by side (tools/lanes.js): the judge alone, the small checks behind each other: 61 -> 35 s on GDLM 130 (PERF.md "The judge").
function runChecks(brief, note, PB, PG, pg, lv) {
  const small = [["skipped portals", "tools/skips.js", lv], ["flown around", "tools/outside.js", lv], ["in GD's view", "tools/inview.js", lv]]
    .concat(brief.pure ? [] : [["deco sheet", "tools/visualjudge.js", "shots", lv, "--sections"], ["3D joints", "tools/joints.js", lv, "--3d"], ["deco geometry", "tools/decogeom.js", lv]]);
  const res = require("./lanes.js").lanes([[["judge", "tools/report.js", lv]], small].map(l => l.map(([label, ...args]) => ({ label, args }))), { cwd: ROOT });
  const run = (args, label) => { const r = res[label]; console.log(`\n== ${label}: node ${args.join(" ")}`); process.stderr.write(r.stderr); process.stdout.write(r.stdout);
    console.log(`   (${label}: ${(r.ms / 1000).toFixed(0)} s, exit ${r.status})`); note({ label, ms: r.ms }); return r; };
  const rep = run(["tools/report.js", lv], "judge");
  // secret ways (Evgeni 2026-11-28: "be careful for secret ways and skipping the structures ( in wave for example )"):
  // a portal the route never takes (tools/skips.js), a stretch flown over or under a corridor (tools/outside.js)
  const sk = run(["tools/skips.js", lv], "skipped portals"), ou = run(["tools/outside.js", lv], "flown around"), iv = run(["tools/inview.js", lv], "in GD's view");
  // the deco sheet (Evgeni 2026-11-28: "do we do screenshots of deco on passes" -> "lets do 2 per section"): two frames
  // per song section after the deco pass, no route drawn, with the deco prompt for the visual judge (tools/visualjudge.js)
  const ds = brief.pure ? { stdout: "", status: 0 } : run(["tools/visualjudge.js", "shots", lv, "--sections"], "deco sheet"), sheets = (ds.stdout || "").split(/\r?\n/).filter(l => /sheet_\d+\.jpg$/.test(l.trim()));
  // the 3D joint sheet beside it (Evgeni: "the issues were with the 3d usually"): zoomed crops of seams, corners, edges
  const jt = brief.pure ? { stdout: "" } : run(["tools/joints.js", lv, "--3d"], "3D joints"), jsheets = (jt.stdout || "").split(/\r?\n/).filter(l => /sheet_\d+\.jpg$/.test(l.trim()));
  const geo = brief.pure ? { stdout: "" } : run(["tools/decogeom.js", lv], "deco geometry");
  fs.writeFileSync(path.join(ROOT, lv.replace(/\.gdlvl$/, ".report.txt")), (rep.stdout || "") + "Deco geometry: " + ((geo.stdout || "").split(/\r?\n/)[0] || "").replace(/^.*-> /, "") +
    "\n3D joint sheets: " + (jsheets.length ? jsheets.map(x => path.relative(ROOT, x.trim()).replace(/\\/g, "/")).join(", ") + "  -- judge: the prompt beside them, then visualjudge.js put " + lv + " <answer> --focus joints" : "none") + "\nSecret ways: " + (sk.stdout || "").trim() + "; " + (ou.stdout || "").trim() + "\nView: " + (iv.stdout || "").trim() +
    "\nDeco sheets (2 frames a section): " + (sheets.length ? sheets.map(x => path.relative(ROOT, x.trim()).replace(/\\/g, "/")).join(", ") + "  -- judge: node tools/visualjudge.js review " + lv + " --sections" : "none (" + (ds.status ? "failed" : "no sections") + ")") + "\n");
  try { PG.judge(PB, fs.readFileSync(path.join(ROOT, lv.replace(/\.gdlvl$/, ".report.txt")), "utf8")); PG.fromLevel(lv, { spec: brief.out, base: PB }); } catch (e) {}
  pg("judge", "done"); pg("sheets", sheets.length ? "done" : "failed", { note: sheets.length + " sheet(s)" }); pg("review", "waiting", { now: "", next: "your look: play it, mark it" });
  console.log("\n-> " + lv + " + " + lv.replace(/\.gdlvl$/, ".report.txt"));
}
if (require.main === module) {
  require("./heavy.js").claim();
  const a = process.argv.slice(2), opt = k => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : null; };
  if (!a[0]) { console.log(fs.readFileSync(__filename, "utf8").split("\n").filter(l => l.startsWith("//")).join("\n")); process.exit(1); }
  const brief = JSON.parse(fs.readFileSync(a[0], "utf8")); BRIEF_SECS = brief.sections || [];
  // FAIL FAST (2026-12-02: GDLM 101's first run died in make after a 5 min layout on a description 18 characters too long):
  // the description with the signature line is checked before anything is built
  if (brief.desc != null && brief.signature !== false) require("./make.js").checkDesc(require("./signature.js").describe(brief.desc), brief.name);
  if (a.includes("--checks-only")) {   // the checks alone on the built level (a --section run starts this in the background)
    const PB = require("./make.js").slug(brief.name), PG = require("./progress.js"), pg = (...x) => { try { PG.step(PB, ...x); } catch (e) {} }, lv = "levels/" + PB + ".gdlvl";
    if (!fs.existsSync(path.join(ROOT, lv))) { console.log("!! no built level " + lv); process.exit(1); }
    const t0 = Date.now(); runChecks(brief, () => {}, PB, PG, pg, lv); console.log(`checks: ${((Date.now() - t0) / 1000).toFixed(0)} s`); process.exit(0); }
  // THE LAST BUILD'S LEADS (Evgeni 2026-11-30, "yes, all three"): the align passes below cost most of a one-section change
  // (3 passes x every section after it re-checked: ~26 of 31 min). Each build writes the leads it ended on beside its spec
  // (<out>.leads.json) and the next build starts from them, so a rebuild with nothing changed lands on its last result in
  // one pass and a changed section needs only the passes its own joins ask for. The leads only move where the sections end,
  // so stale ones (another brief, other sections) cost at most an extra pass, never a wrong level. --fresh-leads: start from
  // the default lead, as before.
  // THE RUN'S TIME TABLE (Evgeni 2026-11-30: "did we explain what we do there 30 min, per section"): every build of the run
  // (first, align passes, knob, join-check rebuilds) and every --run step, printed as one table at the end (secTable)
  const tRun = Date.now(), runs = [], steps = [], build0 = build; let patchRow = null;
  // --section 3,5 [--seed N]: REBUILD ONLY THOSE SECTIONS (the coordinator, 2026-12-01, Evgeni's rule "any section swapped
  // between fixed entry and exit points, rebuilding only that piece"). Every other section is pinned to the seed (and its place
  // in the seed loop, and its tier) the last build picked, read from the spec's sectionsInfo, so it comes out the same and all
  // its checks are cache hits; the named ones leave their old seed out (or take --seed N) and search as usual. Ids are the
  // report's sN (sections after the split). make.js then re-solves incrementally from the first change, the fix passes and
  // rerolls touch only the named sections. Without kk in an older spec, kk is worked out from the seed formula.
  const ONLY = opt("--section") != null ? new Set(String(opt("--section")).split(",").map(Number)) : null; let PINS = null; let OLDSPEC = null;
  if (ONLY) { let old = null; try { OLDSPEC = JSON.parse(fs.readFileSync(path.join(ROOT, brief.out), "utf8")); old = OLDSPEC.sectionsInfo; } catch (e) {}
    if (!old || !old.length) { console.log("!! --section needs a last build: no sectionsInfo in " + brief.out); process.exit(1); }
    PINS = {}; const seed0 = brief.seed || 7, avoidOld = new Set();
    old.forEach((q, si) => { if (ONLY.has(si)) { avoidOld.add(q.seed); return; }
      let kk = q.kk; if (kk == null && q.i != null) { const d = q.seed - seed0 * 100 - q.i * 10; kk = d >= 50000 ? d - 50000 : d; }
      PINS[si] = { seed: q.seed, kk: kk != null && kk >= 0 ? kk : 0, tier: q.tier || null, ...(q.gen ? { gen: q.gen } : {}), ...(q.music ? { music: q.music } : {}) }; });
    module.exports._onlyAvoid = avoidOld;
    const seedOf = si => { const v = opt("--seed"); if (v == null) return null; if (!v.includes(":")) return +v; const m = v.split(",").map(q => q.split(":")).find(q => +q[0] === +si); return m ? +m[1] : null; };
    for (const si of ONLY) if (seedOf(si) != null) PINS[si] = { seed: seedOf(si), kk: 0, tier: null, music: {} };   // --seed N: the named section(s) from that seed; --seed 3:10435,12:10527: each from its own
    console.log(`--section: rebuilding s${[...ONLY].join(", s")}; ${Object.keys(PINS).length} section(s) pinned to the last build's seeds (${old.length} in all)`); }
  // RESUME AFTER A RESTART (the coordinator, 2026-12-03: two cloud restarts each lost a long layout run, "a machine restart
  // costs only the section in progress"): every section a build call accepts is journalled the moment it is picked
  // (local/typebuild_resume/<key>.jsonl: the call's number, the section, its pin -- seed, place in the seed loop, tier, the
  // width / entry it was generated at), with the leads the run started from. The same command again (same brief, same
  // arguments) replays the journal: each build call pins the sections that call had accepted, so they come out as before from
  // one seed (their checks cache hits, generated with any generator code), and searches only from the section in progress.
  // A run that ends cleanly deletes its journal; --fresh ignores and replaces it.
  const RES = (() => { if (a.includes("--dry")) return null;
    const dir = path.join(ROOT, "local", "typebuild_resume"), key = require("crypto").createHash("sha1").update(fs.readFileSync(a[0], "utf8") + "\0" + a.filter(x => x !== "--fresh").join(" ")).digest("hex").slice(0, 16);
    const file = path.join(dir, key + ".jsonl"), calls = {}; let head = null;
    if (!a.includes("--fresh")) try { for (const l of fs.readFileSync(file, "utf8").split("\n")) { if (!l) continue; const j = JSON.parse(l);
      if (j.head) head = j; else (calls[j.call] = calls[j.call] || {})[j.si] = j.pin; } } catch (e) { /* none */ }
    const n = Object.values(calls).reduce((x, c) => x + Object.keys(c).length, 0);
    // (a journal from OTHER generator code is not resumed, 2026-12-15: its pins are taken "with any generator code" -- gencache
    // anyCode -- so five Hellgate v13 restarts in a row rebuilt the 12:38 run's pieces, and the smooth ship fix in between never
    // reached the level: the build's ship had the old closed roof, the check failed the same spot every time)
    const code = require("./gencache.js").codeKey();
    if (head && n && head.code && head.code !== code) { console.log(`resume: the run that stopped (${path.relative(ROOT, file)}) ran on other generator code: starting fresh`); head = null; }
    else if (head && n && !head.code) { console.log(`resume: the run that stopped (${path.relative(ROOT, file)}) has no generator code stamp: starting fresh`); head = null; }
    if (!head) for (const k of Object.keys(calls)) delete calls[k];
    if (head && n) console.log(`resume: ${n} section(s) of ${Object.keys(calls).length} build call(s) from the run that stopped (${path.relative(ROOT, file)}, started ${head.at})`);
    else { head = null; try { fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(file, ""); } catch (e) {} }
    return { file, calls, head, n: 0, put: o => { try { fs.appendFileSync(file, JSON.stringify(o) + "\n"); } catch (e) {} } }; })();
  process.on("exit", code => { if (RES && code === 0) try { fs.unlinkSync(RES.file); } catch (e) {} });
  build = (b, o) => { o = Object.assign({ pins: PINS }, o);
    if (RES) { const call = RES.n++, got = RES.calls[call];
      if (got) o.pins = Object.assign({}, got, o.pins || {});
      o.journal = (si, pin) => RES.put({ call, si, pin }); }
    if (ONLY) { const av = new Set(o.avoid || []); for (const x of module.exports._onlyAvoid) av.add(x); o.avoid = av; }
    const t0 = Date.now(), r = build0(b, o); runs.push({ t0, label: o.first ? "first build" : o.window === false ? "align pass" : o.label || "knob build", r }); return r; };
  const leadsFile = path.join(ROOT, brief.out.replace(/\.json$/, ".leads.json"));
  let saved = null, savedLate = {};
  if (!a.includes("--fresh-leads") && !a.includes("--no-align") && !a.includes("--dry")) try { const L = JSON.parse(fs.readFileSync(leadsFile, "utf8")); if (L && L.pre && Object.keys(L.pre).length && L.joinV === JOIN_V) { saved = L.pre; savedLate = L.late || {}; } } catch (e) {}
  if (RES && RES.head) { saved = RES.head.pre || null; savedLate = RES.head.late || {}; }
  else if (RES) RES.put({ head: true, at: new Date().toISOString(), code: require("./gencache.js").codeKey(), pre: saved, late: savedLate });
  if (saved) console.log(`align: starting from the last build's leads (${path.relative(ROOT, leadsFile)}: ${Object.entries(saved).map(([k, v]) => "s" + k + " " + v).join(", ")})`);
  // THE TIMING KNOB ONCE (Evgeni 2026-11-30, "1,2"): the align passes build with it off, then one build on the kept leads
  // tunes the chosen seeds (every check of that build is cached from the passes but the knob's)
  const alignOn = !a.includes("--dry") && !a.includes("--no-align") && brief.corridors !== true;   // lane joins: each piece at its exact width, no pass
  let r = build(brief, { dry: a.includes("--dry"), seeds: +(opt("--seeds") || 9), minSeeds: opt("--min-seeds") != null ? +opt("--min-seeds") : undefined, stopGood: opt("--stop-good") != null ? +opt("--stop-good") : undefined, jobs: +(opt("--jobs") || 1), briefFile: a[0], pre: saved ? Object.assign({}, saved) : undefined, first: true, window: alignOn ? false : undefined });
  // the portals on the beat: a second pass with each section's lead set from the first pass's joins (a hair early: 0.5 column)
  // repeated (up to --align-passes, default 3) while a portal is over a column off: a pass changes the sections after a moved
  // one, so one pass left Hellgate's full gameplay up to 4 columns (0.3 s at 2x) off; the pass with the smallest worst miss wins
  // A PADDED JOIN COUNTS AS EARLY (2026-12-06, GDLM 110's judge: every join 1.0-1.6 s with no click, 10-19 columns): the flat lead
  // a join gets to put an early portal on the beat (up to FLEX columns) hid the miss from the passes, so a lead that once grew
  // (a late join) never came back down and every later build padded its joins. A join's miss is its portal's place WITHOUT that
  // pad: the passes move the section before's end by it, so the section before runs on to the beat (gameplay), not the join
  const lateOf = q => q.late - ((q.pad || 0) >= 3 ? q.pad : 0);   // (a pad of 1-2 columns, ~0.2 s, is left: a pass costs minutes)
  const worst = r => Math.max(0, ...(r.aligned || []).map(q => Math.abs(lateOf(q) + 0.5)));
  const pre = Object.assign({}, saved || {});
  // the leads the first build ended on (its local align moved some): the knob build and any pass start from them
  for (const q of (r.aligned || [])) pre[q.si] = q.pre;
  // A --section RUN KEEPS THE PINNED SECTIONS' LEADS (2026-12-14, RainbowRoad v20.1: the leads drifted on every --section run --
  // s6's 99 -> 134 in two runs -- so the next --section rebuilt the PINNED sections at new widths and brought back 3 transition
  // FAILs): a join with no rebuilt section on either side keeps the lead the last build kept
  const keepPinned = () => { if (!ONLY || !saved) return []; const k0 = []; for (const k of Object.keys(saved)) if (!ONLY.has(+k) && !ONLY.has(+k - 1) && pre[k] !== saved[k]) { pre[k] = saved[k]; k0.push("s" + k); } return k0; };
  { const k0 = keepPinned(); if (k0.length) console.log(`   (--section: ${k0.join(", ")} keep the last build's lead)`); }
  let bestPre = Object.assign({}, pre); const tried = new Set([JSON.stringify(Object.entries(pre).sort())]);
  // A TIME BUDGET FOR THE PASSES (g138-b85, 2026-12-13: Hellgate v11's cold build ran 1.9 h and was cut by the 2 h cap in its last
  // pass, each pass ~25-30 min of fresh generation for a portal 1-2 columns off the beat): a pass starts only while the passes so
  // far plus the longest one fit in GDLM_ALIGN_MIN minutes (default 30); past it the best pass stands (a portal ~0.1-0.2 s off)
  const alignBudget = (process.env.GDLM_ALIGN_MIN != null ? +process.env.GDLM_ALIGN_MIN : 30) * 60e3; let alignMs = 0, passMax = 0;
  if (alignOn) for (let pass = 0, best = r; pass < (opt("--align-passes") != null ? +opt("--align-passes") : 3); pass++) {
    // (exact marks: tools/beatshift.js takes the last two columns off the finished layout in seconds; a pass costs minutes, GDLM 131: 8 for 1.3 columns)
    const off = (r.aligned || []).filter(q => Math.abs(lateOf(q) + 0.5) > (brief.exactMarks === true && (brief.marks || []).length ? 2 : 1));
    if (!off.length) break;
    if (pass > 0 && alignMs + passMax > alignBudget) { console.log(`   align passes: ${(alignMs / 60e3).toFixed(1)} min so far, the next would pass the ${(alignBudget / 60e3).toFixed(0)} min budget (GDLM_ALIGN_MIN): the best pass stands`); break; }
    console.log(`portals off the beat by ${off.map(q => q.pad ? `${q.late} (+${q.pad} pad)` : q.late).join(", ")} columns: pass ${pass + 2} with the leads set`);
    // a join that lands where it landed in the last build, on the same lead, keeps its lead: the last build's passes already
    // tried moving it and kept this (on the one-section change, moving the untouched first join rebuilt every section after it)
    const frozen = [];
    for (const q of r.aligned) { if (saved && saved[q.si] != null && savedLate[q.si] != null && Math.abs(savedLate[q.si] - q.late) < 0.01 && Math.abs(saved[q.si] - q.pre) < 0.01 && (q.pad || 0) < 2) { frozen.push("s" + q.si); continue; }
      pre[q.si] = Math.max(brief.exactMarks === true ? -16 : 0, q.pre + lateOf(q) + 0.5); }
    if (frozen.length) console.log(`   (${frozen.join(", ")}: as in the last build, lead kept)`);
    keepPinned();
    // leads tried already give the same build again (the passes go back to the best one): nothing new to try
    const pk = JSON.stringify(Object.entries(pre).sort()); if (tried.has(pk)) { console.log("   (those leads were tried already: the best pass stands)"); break; } tried.add(pk);
    const tP = Date.now(); r = build(brief, { dry: false, seeds: +(opt("--seeds") || 9), minSeeds: opt("--min-seeds") != null ? +opt("--min-seeds") : undefined, stopGood: opt("--stop-good") != null ? +opt("--stop-good") : undefined, jobs: +(opt("--jobs") || 1), briefFile: a[0], pre: Object.assign({}, pre), window: false });
    alignMs += Date.now() - tP; passMax = Math.max(passMax, Date.now() - tP);
    console.log(`after: ${r.aligned.map(q => q.late).join(", ")} columns from the beat (worst ${worst(r).toFixed(1)})`);
    // a pass no better than the best so far ends the passes (PERF.md "GDLM 110's hour": pass 2 came out worse and pass 3 still
    // ran, ~25 min for nothing): the next one would start from the same best build's leads
    if (worst(r) < worst(best)) { best = r; bestPre = Object.assign({}, pre); }
    else { r = best; console.log("   not better than the best pass: the passes stop"); break; }
    r = best; }
  const bestLate = {}; for (const q of (r.aligned || [])) bestLate[q.si] = q.late;
  // the leads the kept build was made with (not the last pass's, when an earlier pass was better)
  if (!a.includes("--dry") && !a.includes("--no-align")) { Object.keys(pre).forEach(k => delete pre[k]); Object.assign(pre, bestPre);
    try { fs.writeFileSync(leadsFile, JSON.stringify({ note: "typebuild's align leads (columns before each section change) and where each join landed with them (late); the next build starts from them", joinV: JOIN_V, pre, late: bestLate }, null, 1) + "\n"); } catch (e) {} }
  if (alignOn) { console.log("timing knob: the chosen seeds tuned, on the kept leads");
    // THE KNOB BUILD KEEPS THE PICKS (2026-12-12: the knob build ranked every section's 16-seed pool again, 721 of a 1796 s build
    // with click-by-click sections, ~25 s a robot seed): each section is pinned to the seed the kept build chose (as --section
    // pins the untouched ones), so it makes that one seed on the kept leads and tunes it. GDLM_KNOBPIN=0 = the old full search
    const knobPins = process.env.GDLM_KNOBPIN === "0" ? null : Object.assign({}, ...((r.spec && r.spec.sectionsInfo) || []).map((q, si) => q && q.seed != null ? { [si]: { seed: q.seed, kk: q.kk != null && q.kk >= 0 ? q.kk : 0, tier: q.tier || null, ...(q.gen ? { gen: q.gen } : {}), ...(q.music ? { music: q.music } : {}) } } : {}));
    const rKept = r; r = build(brief, { ...(knobPins ? { pins: Object.assign(knobPins, PINS || {}) } : {}), dry: false, seeds: +(opt("--seeds") || 9), minSeeds: opt("--min-seeds") != null ? +opt("--min-seeds") : undefined, stopGood: opt("--stop-good") != null ? +opt("--stop-good") : undefined, jobs: +(opt("--jobs") || 1), briefFile: a[0], pre: Object.assign({}, pre) });
    // a pinned seed that no longer clears on the kept leads: the knob build searches as before
    if (knobPins && r.bad > (rKept.bad || 0)) { console.log(`   ${r.bad} pinned section(s) no longer clear on these leads: the knob build again with the full search`);
      r = build(brief, { dry: false, seeds: +(opt("--seeds") || 9), minSeeds: opt("--min-seeds") != null ? +opt("--min-seeds") : undefined, stopGood: opt("--stop-good") != null ? +opt("--stop-good") : undefined, jobs: +(opt("--jobs") || 1), briefFile: a[0], pre: Object.assign({}, pre) }); }
    console.log(`after the knob: ${r.aligned.map(q => q.late).join(", ")} columns from the beat (worst ${worst(r).toFixed(1)})`); }
  // THE JOIN CHECK (Evgeni 2026-11-29, "what takes so long today": a dead join at 159 s was found only by make's solve, an hour
  // and a half into the build, and a person had to restart it): the joined layout is solved here, from the sections' own
  // routes (tools/seedsolve.js, the same seeded solve make.js runs). Where it finds no way, the section it dies in (or enters
  // just after) gets another seed and the layout is built again -- every other section from the check cache, so a rebuild
  // costs seconds -- and the solve goes on from the route it already has before that section. The route that clears goes to
  // make.js as the spec's seedPresses (exact times), so make replays it instead of solving again. --no-joincheck: off.
  const avoidAll = new Set();
  const tJc = Date.now(); if (!a.includes("--dry") && !a.includes("--no-joincheck") && brief.joinCheck !== false) r = joinCheck(brief, r, { pins: PINS, avoid: avoidAll, seeds: +(opt("--seeds") || 9), minSeeds: opt("--min-seeds") != null ? +opt("--min-seeds") : undefined, stopGood: opt("--stop-good") != null ? +opt("--stop-good") : undefined, jobs: +(opt("--jobs") || 1), briefFile: a[0], pre });
  steps.push({ label: "join check (its rebuilds in the builds above)", ms: Date.now() - tJc - runs.filter(q => q.t0 >= tJc).reduce((x, q) => x + (q.r.ms || 0), 0) });
  r.report.forEach(l => console.log(l));
  if (a.includes("--map")) console.log(r.map.join("\n"));
  const out = path.join(ROOT, brief.out);
  if (ONLY && OLDSPEC && !a.includes("--dry")) carryFixes(OLDSPEC, r.spec, ONLY);
  if (!a.includes("--dry")) lateBlocks(r.spec, a[0]);
  require("./specjson.js").write(out, r.spec);
  fs.writeFileSync(out.replace(/\.json$/, ".map.txt"), r.map.join("\n") + "\n");   // the joined layout as text (columns = blocks)
  console.log("-> " + brief.out + (a.includes("--run") ? "" : "  (then: node tools/make.js " + brief.out + ", or --run for the whole flow)"));
  // --run: the whole flow in one command (Evgeni 2026-11-27: "when i mean to generate i mean the whole process, orchistator
  // -> sections -> layout -> deco -> judge"): make.js (solve, deco pass, indicators, outro, signature, stages, saved route),
  // then the judge report (tools/report.js), written beside the level as <level>.report.txt
  if (a.includes("--run")) {
    const { spawnSync } = require("child_process"), run = (args, label) => { console.log(`\n== ${label}: node ${args.join(" ")}`);
      const t = Date.now(), r = spawnSync(process.execPath, args, { cwd: ROOT, stdio: ["ignore", "pipe", "inherit"], encoding: "utf8", windowsHide: true, env: Object.assign({}, process.env, { GDLM_MAKE_BEATS: "0" }), maxBuffer: 1 << 28 });
      process.stdout.write(r.stdout || ""); console.log(`   (${label}: ${((Date.now() - t) / 1000).toFixed(0)} s, exit ${r.status})`); steps.push({ label, ms: Date.now() - t }); return r; };
    const PB = require("./make.js").slug(brief.name), PG = require("./progress.js"), pg = (...x) => { try { PG.step(PB, ...x); } catch (e) {} };
    let est = null; try { est = require("./jobtime.js").estimate("node tools/make.js " + brief.out); } catch (e) {}
    pg("solve", "doing", { now: "make.js: solve + deco", next: "judge report", basis: est ? est.basis : "not measured", est_min: est ? Math.round(est.secs / 60) : null });
    const m = run(["tools/make.js", brief.out], "layout + solve + deco");
    const lv = "levels/" + PB + ".gdlvl";
    if (m.status !== 0 || !fs.existsSync(path.join(ROOT, lv))) pg("solve", "failed", { note: "make did not finish", now: "" });
    else { pg("solve", "done"); pg("deco", "done"); pg("judge", "doing", { now: "judge report + secret ways + view + deco sheets" }); }
    if (m.status !== 0 || !fs.existsSync(path.join(ROOT, lv))) { console.log("!! make did not finish: no judge report"); process.exit(1); }
    // lazy slides left in the WHOLE level (the seed-level blockSlide sees one section at a time; the short Hellgate v4 still
    // had 3, 2026-11-30): tools/slidefix.js puts a blocking spike in the spec for each and make.js runs again (incremental)
    // THE FIX PASSES, TWO REMAKES AT MOST (2026-11-30, speed: each pass that added a spike ran make.js again, ~25 s a time, up to
    // 5 times). Slides, last clicks and dead ends all read the built level and add spikes far apart (each kept only where the
    // saved route still clears), so they run on the same level and make runs once after them; spikes on nothing and flat ground
    // before portals look at those new spikes, so they come after that make, with one more make. A make that fails with the
    // batch goes back to one pass at a time (brief.fixBatch: false = always one at a time).
    const remake = label => { const m2 = run(["tools/make.js", brief.out], label); if (m2.status !== 0) { console.log("!! " + label + " did not finish"); process.exit(1); } };
    const added = (r, re) => re.test(r.stdout || "");
    // THE FIXERS ARE THE LAST RESORT (Evgeni 2026-12-01: "these blocks patching something are really out of place, is it from
    // patching? we need to just regenerate more instead of patching"): every pass's additions are counted per section
    // (tools/patches.js); a section the fixers had to patch with blocks gets another seed below (the reroll) and the build
    // with fewer patched blocks is kept. The count goes in the run's builds.jsonl row; aim ~0.
    const PT = require("./patches.js");
    const fixAndCount = () => {
    const specTxt0 = fs.readFileSync(path.join(ROOT, brief.out), "utf8"), batch = brief.fixBatch !== false;
    const passA = [["tools/slidefix.js", brief.out, "--level", lv, ...(brief.tier ? ["--tier", String(brief.tier).toLowerCase()] : []), "lazy slides of the whole level", true],
      ["tools/lastfix.js", brief.out, "--level", lv, "loose last clicks", brief.lastfix !== false],
      ["tools/deadend.js", "--fix", brief.out, "--level", lv, "dead ends off the route", brief.deadend !== false],
      // a jump timed otherwise lands on a block top the route never uses and runs on (Evgeni 2026-12-01, ThroughHell v5.17 at
      // 11%: "need a spike on the right one otherwise we can skip"): tools/landskip.js puts a spike there
      ["tools/landskip.js", "--fix", brief.out, "--level", lv, "unplanned landings", brief.landskip !== false]].filter(q => q[q.length - 1]);
    const RE_ADD = /[1-9]\d* spike\(s\) added/, RE_FIX = /fixed [1-9]/;
    if (batch) { let any = false; for (const q of passA) any = added(run(q.slice(0, -2), q[q.length - 2]), RE_ADD) || any;
      if (any) { const m2 = run(["tools/make.js", brief.out], "make again with the slide / last-click / dead-end spikes");
        if (m2.status !== 0) { console.log("   the batched spikes did not make: one pass at a time");
          fs.writeFileSync(path.join(ROOT, brief.out), specTxt0); remake("make back without them");
          for (const q of passA) if (added(run(q.slice(0, -2), q[q.length - 2]), RE_ADD)) remake("make again (" + q[q.length - 2] + ")"); } } }
    else for (const q of passA) if (added(run(q.slice(0, -2), q[q.length - 2]), RE_ADD)) remake("make again (" + q[q.length - 2] + ")");
    const passB = [["tools/spikebase.js", "--fix", brief.out, "--level", lv, "spikes on nothing", true],
      ["tools/portalflat.js", "--fix", brief.out, "--level", lv, "flat ground before portals", brief.portalflat !== false],
      // drops that read like jumps (Evgeni 2026-11-30: "if we have a gap that we fall ( and its pretty close ), then its not
      // obvious we cant jump ... extend the structure a bit"): tools/dropread.js extends the landing back
      ["tools/dropread.js", "--fix", brief.out, "--level", lv, "confusing drops", brief.dropread !== false],
      // no spike on a cliff edge / slope end in ship or wave (Evgeni 2026-12-01: "if you slide the slope you done instantly die"),
      // and mode portals sealed so the last mode cannot fly past them (2026-12-01: "you can skip the robot with the wave")
      ["tools/cliffspikes.js", brief.out, "--fix", "cliff-edge spikes", true],
      ["tools/gateseal.js", brief.out, "--fix", "mode portals flown past", true]].filter(q => q[q.length - 1]);
    if (batch) { let any = false; for (const q of passB) any = added(run(q.slice(0, -2), q[q.length - 2]), RE_FIX) || any;
      if (any) remake("make again with the held spikes / flat ground / extended drops"); }
    else for (const q of passB) if (added(run(q.slice(0, -2), q[q.length - 2]), RE_FIX)) remake("make again (" + q[q.length - 2] + ")");
    const pt = PT.summary(JSON.parse(specTxt0), JSON.parse(fs.readFileSync(path.join(ROOT, brief.out), "utf8")));
    console.log("\n" + PT.line(pt));
    for (const q of pt.bySection) if (q.blocks || q.hazards) try { const info = (JSON.parse(specTxt0).sectionsInfo || [])[q.i] || {};
      require("./genreject.js").record({ kind: "patch", level: brief.name || null, sec: q.i, type: q.type, mode: info.mode, seed: q.seed, terms: [q.blocks && { name: "patched blocks", v: q.blocks }, q.hazards && { name: "patched hazards", v: q.hazards }].filter(Boolean) }); } catch (e) {}
    return pt; };
    // NO PATCHING BY DEFAULT (Evgeni 2026-12-01: "the fixing ... adds a lot of quirks and inconsistent"): the fixers' finders
    // run once on the built level, read-only (tools/needs.js), each finding put in its section; a section with findings gets
    // another seed (the reroll below, as patched blocks did), nothing is bolted on and the level is not re-made for a fix.
    // Findings left (at the joins, or no better seed) go to the report. brief.fixers: "patch" / --patch = the old fix passes.
    const PATCH = a.includes("--patch") || brief.fixers === "patch";
    const findAndCount = () => { const jf = path.join(require("os").tmpdir(), "needs-" + process.pid + ".json");
      const nr = run(["tools/needs.js", lv, "--spec", brief.out, "--json", jf].concat(ONLY ? ["--sections", [...ONLY].join(",")] : []), "would-be patches (found, not patched)" + (ONLY ? ", swapped sections only" : "")); let r0 = null;
      try { r0 = JSON.parse(fs.readFileSync(jf, "utf8")); fs.rmSync(jf, { force: true }); } catch (e) {}
      if (!r0 || !r0.ok) { console.log("   (no findings: " + (r0 ? r0.why || "route does not clear" : "needs.js failed, exit " + nr.status) + ")"); return { blocks: 0, hazards: 0, removed: 0, bySection: [], found: 0 }; }
      for (const q of r0.bySection) if (q.total) try { const info = (JSON.parse(fs.readFileSync(path.join(ROOT, brief.out), "utf8")).sectionsInfo || [])[q.i] || {};
        require("./genreject.js").record({ kind: "need", level: brief.name || null, sec: q.i, type: q.type, mode: info.mode, seed: q.seed, terms: Object.entries(q.n).map(([k, v]) => ({ name: "needs " + k, v })) }); } catch (e) {}
      // "blocks" = findings inside a section: what the reroll below works down (the same loop the patched blocks drove)
      return { blocks: r0.bySection.reduce((x, q) => x + q.total, 0), hazards: 0, removed: 0, joins: r0.joins, found: r0.total, bySection: r0.bySection.map(q => ({ i: q.i, type: q.type, seed: q.seed, blocks: q.total, hazards: 0 })) }; };
    const countOf = () => PATCH ? fixAndCount() : findAndCount();
    let patch = countOf();
    // rerolls after the build only on ask without --patch (--rerolls N / brief.rerolls): each one is a whole layout pass + a make
    // (+ a make back when not kept), ~2-3 min on short Hellgate, and the seeds were already scored on these findings, so a
    // reroll mostly traded one finding for another (2026-12-01: 12 -> 12). The build reports what is left instead.
    const ri = a.indexOf("--rerolls"), rerolls = a.includes("--no-reroll") ? 0 : ri >= 0 ? +a[ri + 1] : brief.rerolls != null ? brief.rerolls : PATCH ? 2 : 0;
    for (let rr = 0; rr < rerolls && patch.blocks > 0; rr++) {
      // one section a round, the one with the most patched blocks: rerolling every patched section at once changed too much
      // and its join check found no way (short Hellgate copy, 2026-12-01, two runs)
      const secs = patch.bySection.filter(q => q.blocks > 0 && (!ONLY || ONLY.has(q.i))).sort((x, y) => y.blocks - x.blocks).slice(0, 1); if (!secs.length) break; secs.forEach(q => avoidAll.add(q.seed));
      try { require("./genreject.js").record({ kind: "reroll", level: brief.name || null, sec: secs[0].i, type: secs[0].type, seed: secs[0].seed, terms: [{ name: PATCH ? "patched blocks" : "would-be patches", v: secs[0].blocks }] }); } catch (e) {}
      console.log(`\n== reroll ${rr + 1}: ${secs.map(q => "s" + q.i + " " + q.type + " seed " + q.seed).join(", ")} ${PATCH ? "needed patched blocks" : "would need patches"}: built again with other seeds`);
      const keepTxt = fs.readFileSync(out, "utf8"), keepMap = r.map, tR = Date.now();
      let r2 = build(brief, { dry: false, seeds: +(opt("--seeds") || 9), minSeeds: opt("--min-seeds") != null ? +opt("--min-seeds") : undefined, stopGood: opt("--stop-good") != null ? +opt("--stop-good") : undefined, jobs: +(opt("--jobs") || 1), briefFile: a[0], pre: Object.assign({}, pre), avoid: avoidAll, label: "reroll build" });
      if (!a.includes("--no-joincheck") && brief.joinCheck !== false) r2 = joinCheck(brief, r2, { pins: PINS, avoid: avoidAll, seeds: +(opt("--seeds") || 9), minSeeds: opt("--min-seeds") != null ? +opt("--min-seeds") : undefined, stopGood: opt("--stop-good") != null ? +opt("--stop-good") : undefined, jobs: +(opt("--jobs") || 1), briefFile: a[0], pre });
      steps.push({ label: "reroll layout", ms: Date.now() - tR - runs.filter(q => q.t0 >= tR).reduce((x, q) => x + (q.r.ms || 0), 0) });
      lateBlocks(r2.spec, a[0]); fs.writeFileSync(out, JSON.stringify(r2.spec, null, 1) + "\n"); fs.writeFileSync(out.replace(/\.json$/, ".map.txt"), r2.map.join("\n") + "\n");
      // a rerolled layout that make cannot clear (its join check ran out of rounds) is never kept, however few patches it has:
      // the fixers stop on a broken route and would count 0 (short Hellgate copy, 2026-12-01)
      const mr = run(["tools/make.js", brief.out], "make again (rerolled)"), clears = mr.status === 0 && !/NOT BEATABLE/.test(mr.stdout || "");
      const p2 = clears ? countOf() : null;
      if (!clears) console.log("   the rerolled layout does not clear");
      if (p2 && p2.blocks < patch.blocks) { console.log(`   reroll kept: ${PATCH ? "patched blocks" : "would-be patches"} ${patch.blocks} -> ${p2.blocks}`); r = r2; patch = p2; }
      else { console.log(`   reroll not kept (${p2 ? p2.blocks + (PATCH ? " patched blocks" : " would-be patches") + " against " + patch.blocks : "it does not clear"}): the first build back`);
        fs.writeFileSync(out, keepTxt); fs.writeFileSync(out.replace(/\.json$/, ".map.txt"), keepMap.join("\n") + "\n"); remake("make back (reroll not kept)"); avoidAll.delete(secs[0].seed); patch.bySection[secs[0].i].blocks = 0; } }
    patchRow = PATCH ? { blocks: patch.blocks, hazards: patch.hazards, removed: patch.removed } : { blocks: 0, hazards: 0, removed: 0, needs: patch.found || 0, needsInSections: patch.blocks };
    // EXACTLY ON THE MARKS (brief.exactMarks; Evgeni 2026-12-23: "making sure we still have all the timings and the transition as we want"):
    // the joins come in whole columns, so the finished layout is put on its marks by tools/beatshift.js (columns, then portals, only
    // while the route clears), before the hand's round: that one opens the gates again and plans the camera on the places as they end up
    const shiftRoute = path.join(ROOT, "local", "tmp", PB + ".beatshift.json"); let shifted = false;
    if (brief.exactMarks === true && (brief.marks || []).length) try {
      fs.mkdirSync(path.dirname(shiftRoute), { recursive: true }); if (fs.existsSync(shiftRoute)) fs.unlinkSync(shiftRoute);
      const bs = run(["--stack-size=30000", "tools/beatshift.js", brief.out, "--brief", a[0], "--route-out", shiftRoute], "exactly on the marks"); shifted = fs.existsSync(shiftRoute);
      if (!shifted) console.log("   not put on the marks: " + ((bs.stdout || "").trim().split("\n").pop() || "no route").slice(0, 160)); } catch (e) { console.log("   exactly on the marks failed: " + e.message.slice(0, 160)); }
    // THE HAND'S ROUND (Evgeni 2026-12-23: "i want everything that we are doing again to be for everyone for later"): the tools the full
    // Hellgate was gone over with, on every new level -- holes at joins, fair ways in, no part to sit out, corners, curved walls, a camera
    // that shows the next target (tools/handround.js; each step kept only while the route clears). brief.handRound: false = off, or
    // {"skip": ["camera"]}; a --section rebuild runs it too, on the whole level (~40 s for 94 s of level)
    if (brief.handRound !== false) try {
      const L0 = require("./io.js").readGdlvl(path.join(ROOT, lv)), sv = require("./solutions.js").get(L0.levelStr);
      if (shifted || sv && sv.events) { const rf = path.join(ROOT, "local", "tmp", PB + ".handround.json");   // (shifted: its route is at hand, saved or not; GDLM 141 went without the whole round on a missing saved one, 2027-01-02)
        fs.mkdirSync(path.dirname(rf), { recursive: true }); fs.writeFileSync(rf, shifted ? fs.readFileSync(shiftRoute, "utf8") : JSON.stringify({ events: sv.events }));
        const skip = ((brief.handRound || {}).skip || []).concat(brief.camera === false ? ["camera"] : []), hr = run(["--stack-size=30000", "tools/handround.js", brief.out, "--route", rf, "--write", ...(skip.length ? ["--skip", skip.join(",")] : [])], "the hand's round");
        if (hr.status === 0 && /^[1-9]\d* step\(s\) kept/m.test(hr.stdout || "")) { remake("make again after the hand's round"); shifted = false; } }
      else console.log("!! the hand's round: no saved route, left out: run tools/handround.js yourself"); } catch (e) { console.log("   the hand's round failed: " + e.message.slice(0, 160)); }
    if (shifted) remake("make again on the marks");
    // THE LEVEL FIRST, THE JUDGE AFTER (Evgeni 2026-12-02, "what takes so long": the checks were ~8 of a 93 min build, run before
    // anyone could see the level): it goes into the viewer (wip put, the live folder) the moment make is done, every build, and
    // the checks run in the background (--checks waits for them, as before)
    if (brief.session !== false) try { const wp = require("child_process").spawnSync(process.execPath, [path.join(ROOT, "tools", "wip.js"), "put", lv, "--session", brief.session || "typebuild", "--note", `built ${new Date().toISOString().slice(0, 16)} UTC${ONLY ? ", sections " + [...ONLY].join(",") : ""}; judge in the background`], { cwd: ROOT, encoding: "utf8", windowsHide: true });
      console.log((wp.stdout || "").split("\n").filter(l => /^(wip|live):/.test(l)).join("\n") || ("wip put: " + (wp.stderr || "").slice(0, 200))); } catch (e) { console.log("wip put failed: " + e.message); }
    if (!a.includes("--checks")) {   // the level is ready now, its report comes after
      const logDir = path.join(ROOT, "local", "logs", "typebuild_checks"); fs.mkdirSync(logDir, { recursive: true });
      const lf = path.join(logDir, PB + ".log"), fd = fs.openSync(lf, "w");
      require("child_process").spawn(process.execPath, [path.join(ROOT, "tools", "typebuild.js"), a[0], "--checks-only"], { cwd: ROOT, detached: true, stdio: ["ignore", fd, fd], windowsHide: true }).unref();
      console.log(`\n== checks (judge, secret ways, view, sheets): in the background, ~35 s -> ${lv.replace(/\.gdlvl$/, ".report.txt")} (log ${path.relative(ROOT, lf)}; --checks waits)`);
      console.log("\n-> " + lv); }
    else runChecks(brief, x => steps.push(x), PB, PG, pg, lv);
  }
  if (!a.includes("--dry")) console.log("\n" + secTable(runs, steps, Date.now() - tRun).join("\n"));
  // THE BUILD'S ROW for tools/eta.js (Evgeni 2026-12-01: say how long a level takes before it is built): every --run's stage
  // times, length, sections with their modes, cold (no saved leads) or warm -> knowledge/timings/builds.jsonl (committed)
  if (a.includes("--run") && !a.includes("--dry")) try {
    const sumOf = re => steps.filter(q => re.test(q.label)).reduce((x, q) => x + q.ms, 0) / 1000, per = new Map();
    for (const { r: rr } of runs) for (const q of rr.secTimes || []) { const e = per.get(q.i) || per.set(q.i, { mode: q.mode, ms: 0 }).get(q.i); e.ms += q.ms; }
    const row = { at: new Date().toISOString(), source: "typebuild --run", label: brief.name, brief: path.relative(ROOT, a[0]).replace(/\\/g, "/"),
      levelSecs: +((brief.to || 0) - (brief.from || 0)).toFixed(1) || null, sections: ((r.spec || {}).sectionsInfo || []).length, cold: !saved, jobs: +(opt("--jobs") || 1),
      stages: { layout: +(runs.reduce((x, q) => x + (q.r.ms || 0), 0) / 1000 + sumOf(/^join check/)).toFixed(1), make: +sumOf(/^layout \+ solve \+ deco$/).toFixed(1),
        fixes: +sumOf(/would-be patches|lazy slides|last clicks|dead ends|spikes on nothing|flat ground|confusing drops|^make (again|back)|^reroll/).toFixed(1),
        checks: +sumOf(/^(judge|skipped portals|flown around|in GD's view|deco sheet|3D joints|deco geometry)$/).toFixed(1) },
      secs: +((Date.now() - tRun) / 1000).toFixed(1), only: ONLY ? [...ONLY] : undefined, patched: patchRow, secTimes: [...per.values()].map(q => ({ mode: q.mode, ms: q.ms })) };
    fs.appendFileSync(path.join(ROOT, "knowledge", "timings", "builds.jsonl"), JSON.stringify(row) + "\n");
    console.log(`build time -> knowledge/timings/builds.jsonl (${(row.secs / 60).toFixed(1)} min; tools/eta.js estimates from it)`);
  } catch (e) { console.log("build time row not written: " + e.message); }
}
