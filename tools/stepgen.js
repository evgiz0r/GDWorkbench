// CLICK-BY-CLICK SECTIONS (Evgeni 2026-12-08, his sketch: a cube on a platform jumps; at the next click "we have options what to
// choose to do our jump ... a yellow orb ... a blue orb ... or just another jump", and the rest of the section continues from there,
// shifted up or down or reversed; "and same way portals could be added along the way, even without a click"; the option odds are a
// balance knob besides the timings; aesthetics -- symmetry, repeats -- built into the patterns, not patched in after).
//
// The piece is built one click at a time on its base play (the cube walking a platform). At each click slot (on the beat, at the
// tier's pace) an ACTION is drawn from a weighted menu (MENU, by tier) and tried in the real physics (lib/planreplay.js on the
// piece so far, everything not yet built a spike pit): its geometry is placed where the replayed press really goes -- the landing
// platform under the real arc, the orb where the cube really is at the press -- and it is kept only if the planned press clears,
// the press moved by the tier's window still clears, and no press dies. Then the section continues from the new state (height,
// gravity). Nothing is added after but what sectiongen.make does to every piece (forcing blockers, the timing knob).
//
//   node tools/stepgen.js show [--tier hard] [--seed 1] [--cols 64] [--bpm 130] [--steps]   -- one piece, its actions, its map
//   node tools/stepgen.js sweep [--tiers normal,hard,insane] [--seeds 6]                     -- clears / actions per tier
//   require("./sectiongen.js").make("stepcube", {tier, seed, cols, bpm})                     -- as any section type
//
// Returns {map, mode: "cube", presses, path, actions: [{a, at, ...}], steps: [{map, presses, a, at}]} -- steps = the piece after
// each click, for tools/genstages.js. Map letters as sectiongen (# block, ^ v spikes, Y / B yellow / blue orb, G / N gravity).
"use strict";
const SG = require("./sectiongen.js");
const PR = require("../lib/planreplay.js");
let DEPS = null; const deps = () => DEPS || (DEPS = { GD: require("./io.js").GD, SJ: require("../lib/scenejoin.js") });

// THE MENU: action -> weight at tier 0 and at tier 1 (the odds are the balance knob, Evgeni: "how wacky it gets depends on the
// probabilities"). The tier also sets the window each press must keep (DELTA, columns each side) and the press pace.
const MENU = {
  spike:  [3.0, 2.0],   // the base play: a jump over 1-3 spikes on the platform
  up:     [1.4, 1.0],   // a jump onto a platform 1-2 rows up
  gap:    [0.0, 0.6],   // (OFF by default since 2026-12-10: measured, it made pieces easier -- opt in with design.menu.gap) NARROW (Evgeni 2026-12-10, his pick "both": speed + narrow actions): two spike groups with a 1-3 column
                        // gap between them -- a jump lands in the gap (early: on the first spikes, late: on the second), then a
                        // jump out: both sides of the first press bounded, as v2 prices a harder+ cube jump
  down:   [1.2, 1.0],   // a jump over a pit onto a platform 0-3 rows down
  orb:    [0.1, 0.35],  // walk off the edge, then a yellow orb while falling, land higher (rarer: Evgeni 2026-12-08 "yellow orbs
                        // should be placed mostly on the air. Them being on the ground doesn't add much")
  jorb:   [0.5, 1.6],   // a jump, then a yellow orb in the air (two clicks), land up to 4 rows higher
  flip:   [0.0, 0.35],  // walk off, then a blue orb while falling: gravity flips, the section goes on upside down on a ceiling
  jflip:  [0.0, 1.1],   // (blue "more likely on the air" too, Evgeni 2026-12-08)   // a jump, then a blue orb in the air
  jgreen: [0.0, 0.6],   // a jump, then a GREEN orb in the air: gravity flips and the cube jumps the new way (Evgeni 2026-12-08)
  dash:   [0.1, 0.8],   // a jump, then a DASH orb in the air held along its line (flat / 45 degrees), released, then a landing
  portal: [0.0, 0.7],  // a gravity portal on the way (no click of its own: the jump's arc goes through it)
  chain:  [0.0, 0.6],   // ORB CHAINS (Evgeni 2026-12-08: "3 orb clicks in a row without landing ... we could chain orbs and portals
                        // without resetting to the gameplay"): a jump, then 2-4 links in the air -- Y yellow orb, B blue orb, G a
                        // gravity portal on the way (no click), E a green orb -- and only then a landing. Spec "chain:YBY" asks one exactly
};
// THE BALL AND THE SPIDER, CLICK BY CLICK (Evgeni 2026-12-08: "lets do next modes ... a section of ball or spider with long swipes
// around the level or short swipes"): their base play is the SWIPE -- a click on a surface sends it to the other side, where a new
// surface is built under where it arrives, D rows away (design.swipe: [min, max] rows; default by tier) -- with the cube's walk-off
// orbs on the way (yellow, blue, green).
const MENUS = {
  ball:   { swipe: [3.0, 3.0], orb: [0.2, 0.5], flip: [0.0, 0.4], green: [0.0, 0.3], jorb: [0.3, 0.6], jflip: [0.0, 0.4], jgreen: [0.0, 0.3], portal: [0.0, 0.7] },
  spider: { swipe: [3.0, 3.0], orb: [0.2, 0.4], flip: [0.0, 0.4], green: [0.0, 0.3], portal: [0.0, 0.7] },
  // THE ROBOT (2026-12-09): the cube's jumps with a HOLD -- how long the button stays down sets how high and far it goes; each jump's
  // hold is drawn and kept only if it lands (its press and its release each keep the window) and a short tap there would not
  // THE UFO (2026-12-09): it clicks in the air -- `hops` = 1-4 clicks from the edge of a platform across a pit, each one needed (a missed
  // one falls in), landing up to 3 rows higher or lower; the cube's spikes and orbs on the way. Its map is its band (10 rows)
  ufo:    { spike: [2.0, 1.4], hops: [3.0, 3.0], orb: [0.1, 0.3], jorb: [0.3, 0.8], flip: [0.0, 0.3], jflip: [0.0, 0.6], portal: [0.0, 0.5] },
  robot:  { spike: [3.0, 2.0], gap: [0.0, 0.5], up: [1.6, 1.2], down: [1.2, 1.0], orb: [0.2, 0.4], flip: [0.0, 0.35], green: [0.0, 0.3], portal: [0.0, 0.6] },
};
// SPIKE RUN WINDOWS (2026-12-10): for a mode, speed and hold, the presses that clear N spikes on flat ground, as [first, last]
// columns relative to the run's first spike (measured once in the real physics, then cached), per pattern: N full spikes, then
// a medium (m) or small (i) one pushed against them -- the steps between N and N + 1. 3x cube: 1 spike 276 ms .. 3 147 ms,
// 4 83 ms, 5 16 ms -- the window a spike jump has comes from the run and the speed, so a tight click picks its run from this table
const SPIKE_T = {};
function spikeTable(mode, speedName, hd, mini) { const key = mode + "|" + speedName + "|" + hd + (mini ? "|mini" : ""); if (SPIKE_T[key]) return SPIKE_T[key];
  const P = deps(), H = 12, W = 60, k = 30, T = {}, RC = {};   // RC: every try starts where it first differs from an earlier one
  const PATS = []; for (let N = 1; N <= 6; N++) PATS.push("^".repeat(N), "^".repeat(N) + "m", "^".repeat(N) + "i");   // N full spikes, then a medium / small one pushed against them (the squished triple's letters)
  for (const pat of PATS) { const N = pat; const g = Array.from({ length: H }, () => Array(W).fill(".")); for (let c = 0; c < W; c++) g[H - 1][c] = "#"; for (let i = 0; i < pat.length; i++) g[H - 2][k + i] = pat[i]; if (mini) g[H - 3][5] = "I";
    const map = g.map(l => l.join("")), ok = p => PR.replay({ map, mode, presses: [hd ? [+p.toFixed(3), +(p + hd).toFixed(3)] : +p.toFixed(3)], speedName }, P, { every: 2, cache: RC }).ok;
    let a = null; for (let p = k - 9; p <= k + 1; p += 0.25) if (ok(p)) { a = p; break; } if (a == null) { T[N] = null; continue; }
    let lo = a - 0.25, hi = a; while (hi - lo > 0.02) { const m = (lo + hi) / 2; if (ok(m)) hi = m; else lo = m; } const first = hi;
    let b = a; while (b + 0.25 <= k + 2 && ok(b + 0.25)) b += 0.25; lo = b; hi = b + 0.25; while (hi - lo > 0.02) { const m = (lo + hi) / 2; if (ok(m)) lo = m; else hi = m; }
    T[N] = [+(first - k).toFixed(3), +(lo - k).toFixed(3)]; }
  return (SPIKE_T[key] = T); }
// press start / end: a press is a column (a tap) or [press, release] (a robot's hold)
const ps = q => Array.isArray(q) ? q[0] : q, pe = q => Array.isArray(q) ? q[1] : q;
const FALL = [0.25, 0.4];   // between two clicks the platform walks off a row or two down (no click), this often
// AESTHETICS IN THE PATTERN: an action repeats its last kind (same action, same sizes) with this chance -- runs of 2-3 alike read as
// a motif (Evgeni: "symmetry, consecutive things"); otherwise the one before is weighted down so the section varies
const SWELL = 1;   // how strongly calm and busy parts differ (swellAt)
const LEAN = 2;   // ball / spider: half beats a click leans early in the loudest part and late in the quietest, x 0.5
const REST = 1.8;  // ball / spider: a click waits at most this many columns after the last landing (design.rest: false = off)
const PADS = 0.8;   // ball / spider: a pad hop in the rest of a gap with room for it, this often (hop())
const REPEAT = 0.35, NO_REPEAT = 0.35;
// GRAVITY BY TIER (his rule: Normal minimal, Hard some, Harder+ most): the flip / portal weights times GRAV(d); a flip is never
// repeated as a motif (a repeat only flips back)
// platforms higher than SLAB + 1 rows float as slabs SLAB rows thick (RobTop's small pieces over a hazard floor, CRAFT.md), not
// towers from the ground
const SLAB = 3;
const AIR = 1.2, AIR_LAND = 0.6;   // off the floor it left 1.2+ rows; off the landing's standing row 0.6+   // an orb's cube row this far off the standing row of the floor before and after it (his mark 2026-12-08)
const GRAV_ACTS = new Set(["flip", "jflip", "jgreen", "green", "portal", "chain"]);
const NULS = {}, NUL = k => { NULS[k] = (NULS[k] || 0) + 1; return null; };   // why an orb action did not place (STEPDBG)
const ORB_ACTS = new Set(["orb", "jorb", "flip", "jflip", "jgreen", "green", "dash", "chain"]);   // actions with an orb click (the o.orbs quota)
const GRAV = d => d < 0.3 ? 0 : d < 0.6 ? 0.25 : d < 0.9 ? 0.7 : 1;

// THE SECTION DESIGNER'S KNOBS (Evgeni 2026-12-08: "we dont need to hit every beat of the plan exactly, that and the features of
// the layout should be somewhat controllable by the section designer"). o.design = {
//   grav: g             -- gravity on at ANY tier: the flip / portal actions weigh at least 0.6 of their top-tier weight (MENU's
//                            low-tier weight is 0, so grav alone did nothing at easy / normal; Hellgate s0 cube-ud, 2026-12-14)
//   menu: {action: x}   -- multiplies MENU's weight (0 = never), e.g. {jorb: 2, flip: 0}
//   beat: 0..1          -- share of clicks snapped to the song's beat grid (the rest land where the pace puts them; default 0.6)
//   repeat: 0..1        -- chance an action repeats the last one as a motif (default REPEAT)
//   fall: 0..1          -- chance of a walk-off between clicks (default by tier)
//   size: n             -- stretches as the mini player inside the piece (default 1 from hard up, a piece of 8 s+; 0 = none)
//   speedIn: n, speedTo -- stretches at another speed inside the piece (default 0; speedTo "2x": which, default the next one up)
//   pads: 0..1          -- ball / spider: chance that a pad throws the player on in a gap with room for it (default 0.8, less in
//                            loud parts), rest: false = no click pulled up to right after a landing
//   pace: x             -- clicks a second, times this (default 1; ball / spider 1.6)
//   swell: 0..1, energy: [0..1, ...] -- calm and busy parts: the pace follows the energy along the piece (the song's loudness), else
//                            each 8-beat phrase builds up and rests; swell = how strongly (default 1; 0 = one level pace)
//   grav: 0..1          -- gravity actions' weight, instead of GRAV(tier)
//   EXACT INPUTS (Evgeni 2026-12-08: "we want 3 blue orbs in a row ... or 8 reverse portals. or long patterns here short here"):
//   script: [action, ...] -- these actions in this order, tried first at each click (a click that can't take the next one gets
//                            a filler and it is tried again at the next); e.g. ["jflip", "jflip", "jflip"] = 3 blue orbs in a row
//   counts: {action: n}  -- exactly n of it in the segment: weighted up while short of n (more the less room is left), never
//                            after; e.g. {portal: 8}
//   motif: [min, max]    -- each action repeats as a run of min..max clicks (long patterns here, short there); default up to 3
// The result's `asked` says per segment what was asked and what was placed.
// }
// o.segments = [{to: 0..1 share of the piece, tier, design}] -- one continuous piece whose tier and design change along it (a
// longer layout from one designer plan: no joins). A segment's design is laid over o.design.
const TIERN = { easy: 0, normal: 0.35, hard: 0.7, harder: 1, insane: 1.2, extreme: 1.4 };
function stepcube(o) {
  const M = o.stepMode || "cube", MN = MENUS[M] || MENU, C = SG.ctx(o, M === "cube" || M === "robot" ? 12 : M === "ball" ? 8 : M === "spider" ? 9 : M === "ufo" ? 10 : 13), { R, W, H, style } = C, d0 = Math.max(0, Math.min(1.6, C.d));
  const SEGS = (o.segments || []).map(g => Object.assign({}, g, { d: g.tier == null ? d0 : Math.max(0, Math.min(1.6, typeof g.tier === "number" ? g.tier : TIERN[g.tier] != null ? TIERN[g.tier] : d0)),
    design: Object.assign({}, o.design || {}, g.design || {}, { menu: Object.assign({}, (o.design || {}).menu || {}, (g.design || {}).menu || {}) }) }));
  let d = d0, DS = o.design || {}, seg = -1; let ORBN = 0;
  const setAt = x => { if (!SEGS.length) return; let i = SEGS.findIndex(g => x < (g.to <= 1 ? g.to * W : g.to)); if (i < 0) i = SEGS.length - 1;
    if (i !== seg) { seg = i; d = SEGS[i].d; DS = SEGS[i].design; } };
  setAt(0);
  // exact inputs per segment: the script queue, the counts placed, the motif run wanted
  const ST = {}, stOf = () => ST[seg] || (ST[seg] = { q: (DS.script || []).slice(), n: {}, runWant: 0, mMiss: 0, dMiss: 0, end: seg >= 0 && SEGS[seg] ? (SEGS[seg].to <= 1 ? SEGS[seg].to * W : SEGS[seg].to) : W, missed: 0 });
  // a click on the beat DS.beat of the time (0.9 since 2026-12-23, was 0.6: it costs no clicks, and ball / spider were at chance level); otherwise where the pace wants it
  const onBeat = (want, min) => R.chance(DS.beat != null ? DS.beat : 0.9) ? beatCol(want, min) : Math.max(want, min == null ? -1e9 : min);
  const mixd = (a, b) => a + (b - a) * Math.min(1, d);
  // (a ball / spider clicks every 2-3 half beats, so rounding to the beat ate the song's quiet and loud: 1.3 x and 1.07 x the clicks in
  // the loud half, from 1.5 and 1.4. Loud leans to the half beat before, quiet to the one after)
  const loudLean = c => ROLLS && Array.isArray(DS.energy) && o.bpm ? (0.5 - energyAt(c)) * LEAN * 30 / o.bpm * CPS : 0;
  // SPEED (Evgeni 2026-12-10, his pick "both": faster speed from Harder up AND narrow actions): o.speed / o.speedName as the caller
  // gives it (typebuild's section feel); unset, cube / robot pieces from harder (d 1) run at 2x, from extreme (1.4) at 3x -- a jump's
  // window in ms shrinks with the speed, as the mains build their harder cube parts. Every replay and v2 price plays that speed.
  // design.speed: false = always 1x when unset
  // the tier AS ASKED (the knob: a tier by name before tier_calib moves it, or sectiongen's knobTier): gravity and the speed go by
  // it, as orbs and blockers do -- the calibrated d of an easy cube is 0.6, which let gravity into easy pieces (2026-12-10)
  const KD = () => SEGS.length ? d : o.knobD != null ? o.knobD : o.tier0 != null ? o.tier0 : d;
  // the harder+ rules (the v2-derived floor, two-sided spike jumps, the fitted spike weighted up) go by the tier AS ASKED, as the
  // speed does: tier_calib moves a "harder" step cube to d 0.89, and with the rules on d they switched off while it ran at 2x
  // (a cube / robot at EVERY tier since 2026-12-24, g277: with its windows from the tier's floor alone an Easy / Normal cube came out .3-.4 as
  // hard as asked, every click wide open, or one accidental 60 ms click made the whole piece; LOWMS keeps the low tiers' clicks fair)
  const HI = () => KD() >= (DS.hiFrom != null ? DS.hiFrom : M === "cube" || M === "robot" ? 0 : 1) - 1e-9;
  // the tightest a click is ever asked for: Easy 140 ms (two spikes at 1x), Normal 100 (two and a small one), from Hard up 45;
  // an Easy robot 185: v2's timing spread is 1.5 x as wide for it. RCALM = the Easy robot, whose spike runs are sized by the window its PLAYER has
  // (hold and moment both free); tried at Normal too and worse there (.54 of the target against .74): in a run of jumps v2 lets the player move
  // the jump before as well, so 183 ms on its own reads as 265 (2026-12-24)
  const RCALM = () => M === "robot" && KD() < 0.2;
  const LOWMS = () => { const k = KD(), [e, n] = [M === "robot" ? 185 : 140, 100]; return k >= 0.7 - 1e-9 ? 45 : k >= 0.35 ? n + (45 - n) * (k - 0.35) / 0.35 : e + (n - e) * Math.max(0, k) / 0.35; };
  const SPB = { "0.5x": 8.372, "1x": 10.386, "2x": 12.914, "3x": 15.6 };
  const SPN = o.speedName || (o.speed ? Object.keys(SPB).reduce((b, k) => Math.abs(SPB[k] / SPB["1x"] - o.speed) < Math.abs(SPB[b] / SPB["1x"] - o.speed) ? k : b, "1x")
    : (M === "cube" || M === "robot") && (o.design || {}).speed !== false ? (KD() >= 1.4 - 1e-9 ? "3x" : KD() >= 1 - 1e-9 ? "2x" : "1x") : "1x");
  const SPD = SPB[SPN] / SPB["1x"];
  // columns a second and the speed / size the player has where the piece is being built now (they change inside a piece, below)
  const CPS0 = (SG.COLS_PER_SEC || 311.58 / 30) * SPD; let CPS = CPS0, SPN_NOW = SPN, MINI = false;
  // SPEED CHANGES INSIDE A PIECE AND THE CLOCK (2026-12-23): replays, layout checks and the song's beats all count a press in columns
  // of the piece's START speed (c x 30 / dx ticks). Past a speed portal a column takes less or more time, so tau() turns a real column
  // into that clock and untau() back; presses are real columns in here and go out on the clock (z.clock "base-speed", as
  // tools/smoothfly.js does), so every caller converts them as before. SPANS: [real column, clock column, columns per clock column]
  const SPANS = [];
  const tau = c => { let q = null; for (const s of SPANS) if (c > s[0]) q = s; return q ? q[1] + (c - q[0]) / q[2] : c; };
  const untau = t => { let q = null; for (const s of SPANS) if (t > s[1]) q = s; return q ? q[0] + (t - q[1]) * q[2] : t; };
  const clockOf = pr => SPANS.length ? pr.map(q => Array.isArray(q) ? q.map(c => +tau(c).toFixed(4)) : +tau(q).toFixed(4)) : pr;
  const beatCol = (want, min = -1e9) => untau(C.onBeat(tau(want), tau(min)));
  // the window each press keeps, columns each side. Since 2026-12-09 (Evgeni: cap how hard one click can be, non-flying modes):
  // the tier's floor, 0.75 x its target window (sectiongen WINDOW_MS, the winspread outlier line), so no press of a piece is far
  // tighter than its tier -- the old 0.5 .. 0.25 columns (+-48 .. +-24 ms) let one press make a hard piece Demon
  const WMS = [[0, 300], [0.35, 250], [0.7, 200], [1, 160], [1.2, 125], [1.4, 100]];
  // FROM HARDER UP (Evgeni 2026-12-10, his pick "tighter clicks from Harder up"): cube / robot take the window v2 needs to reach the
  // tier's target at this pace -- slip + timing (-lg10 erf(w / 2 / (25 sqrt 2)) x MODE_K) = target a second x the mean gap -- when it
  // is tighter than the 0.75 x floor (~110 ms at harder, ~90 at extreme; never under 45 ms, so no route-bug windows)
  const needMs = () => { const r = tgtRate(); if (!r) return Infinity; const k = M === "robot" ? 1.5 : 1;
    // the mean gap: the pace's, but never under a cube jump's airtime + its landing (~0.5 s at any speed: measured 2026-12-10, a 3x
    // cube piece pressed every 0.5 s whatever the pace asked, so the old 0.23 s asked windows twice too loose)
    const gap = Math.max(0.5, mixd(0.85, 0.42) * (1 - 0.45 * Math.max(0, Math.min(0.6, d - 1)) / 0.6) / style.pace(0) / (DS.pace || 1));
    // (2026-12-23: as if every click carried its share; the eased dashes and the steps after them carry none, so while the piece is
    // behind its target the clicks that can be tight take up to CATCH x their share, by how far behind it is)
    const CATCH = DS.catchUp != null ? +DS.catchUp : 1.8, el = STRAIN.t0 == null || STRAIN_ON() !== true ? 0 : Math.max(1.5, (tau(xNow()) - STRAIN.t0 + PAD()) / CPS0), more = el ? Math.max(1, Math.min(CATCH, 2 - STRAIN.cost / el / r)) : 1;
    // (an Easy robot, 2026-12-24, g277: v2 widens its timing SPREAD 1.5 x, it does not multiply the cost: 217 ms costs .0033, 163 ms .013)
    const wide = RCALM(), sg = wide ? SIGMA * k : SIGMA;
    const c = wide ? r * more / STRAIN_K * gap - 0.0011 * k : (r * more / STRAIN_K * gap - 0.0011) / k; if (c <= 0) return Infinity; const e = Math.pow(10, -c);
    let lo = 1, hi = 600; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (erf(m / 2 / (sg * Math.SQRT2)) < e) lo = m; else hi = m; }
    return Math.max(LOWMS(), hi); };
  const winMs = () => (M === "cube" || M === "robot") && HI() && DS.need !== false ? Math.min(winMs0(), needMs()) : winMs0();
  const winMs0 = () => { if (d <= 0) return 300; for (let i = 1; i < WMS.length; i++) if (d <= WMS[i][0]) { const [a, x] = WMS[i - 1], [b, y] = WMS[i]; return x + (y - x) * (d - a) / (b - a); } return 100; };
  const delta = () => DS.delta != null ? DS.delta : 0.375 * winMs() / 1000 * CPS;
  // past harder (d 1 .. 1.6) the pace keeps rising (to 0.55 x at 1.6: difficulty as density x tightness, the way rhythm games
  // rate it -- osu strain -- once single clicks are capped by the tier's floor; 2026-12-09): insane / extreme were the same pieces as harder (2026-12-09 calibration)
  // CALM AND BUSY PARTS (2026-12-23, knowledge/levels/play_flow.md point 5: a real level's busiest tenth has 1.6-1.7 times the median's
  // clicks and its quietest 0.25-0.64, ours were level): the gap between clicks breathes. design.energy = [0..1, ...] evenly along the
  // piece (the song's loudness there: 0 calm, 1 full) stretches / shortens it; without it each phrase of 8 beats builds up, wide
  // gaps first and quick clicks at its end, then rests. design.swell = how strongly (0 = level, default SWELL)
  const swellK = () => DS.swell != null ? +DS.swell : SWELL, energyAt = c => { const E = DS.energy, f = Math.max(0, Math.min(1, c / W)); let e;
    if (Array.isArray(E) && E.length) { const u = f * (E.length - 1), i = Math.min(E.length - 1, Math.floor(u)), j = Math.min(E.length - 1, i + 1); e = +E[i] + (E[j] - E[i]) * (u - i); }
    else { const n = Math.max(1, Math.round(W / (8 * (o.bpm ? 60 / o.bpm : 0.46) * CPS0))); e = (f * n) % 1; }
    return e; }, swellAt = c => Math.exp(swellK() * (0.55 - 1.1 * energyAt(c)));
  // 0 calm .. 1 busy, times how strongly: in a busy part the next click may come right after the landing, walk-offs and long moves
  // (both take the time of a click) are rare
  const busyAt = c => Math.min(1, swellK()) * Math.max(0, Math.min(1, (energyAt(c) - 0.4) / 0.4));
  const gapS = () => mixd(0.85, 0.42) * (1 - 0.45 * Math.max(0, Math.min(0.6, d - 1)) / 0.6) * (0.85 + R() * 0.3) / style.pace(0) / (DS.pace || (ROLLS ? mixd2(KD()) : 1)) * swellAt(xNow ? xNow() : 0);   // seconds between clicks
  const ROLLS = M === "ball" || M === "spider";
  // a ball / spider clicks 1.6x as often from Hard up; under it less (each flip has a price of its own: at Normal 1.6 clicks a second cost twice the tier)
  const mixd2 = k => 1.1 + 0.5 * Math.max(0, Math.min(1, (k - 0.35) / 0.35));
  const HMAX = H - 7;                           // a platform's top row (local), so jumps and orbs have room
  // TIGHT (2026-12-09, tools/tiercalib.js): cube / robot pieces stopped getting harder past hard -- check() asks only that a press
  // keeps +-delta, so most windows stayed wide open. From hard up, a share of the actions must also be TIGHT: the new press moved
  // by +-tightL() has to fail on at least one side (window under 2 x tightL). design.tight = that share (0 = off).
  // from harder up (2026-12-10, the v2-derived floor) the tight bound follows the floor: the window under ~1.3 x winMs
  // (ground clicks only: an orb / dash keeps the older bound, as it keeps 0.6 x the floor)
  const tightL = air => !air && (M === "cube" || M === "robot") && HI() && DS.need !== false ? Math.max(1.3 * delta(), 0.65 * winMs() / 1000 * CPS)
    : Math.max(1.3 * delta(), 1.6 - 0.9 * Math.max(0, Math.min(0.9, d - 0.7)) / 0.9);   // columns: +-154 ms at hard .. +-67 ms at 1.6
  // the "no free click" shift: half the tier's target window (winMs is 0.75 x it), columns; under normal none. design.free: false = off
  // (not the spider yet: its swipes land wherever the next surface is, so no shift dies and from 1.3 up no piece placed at all;
  // its free clicks are still closed after the piece by sectiongen's pass)
  const FREE = air => DS.free === false || d < 0.35 - 1e-9 || M === "ufo" || M === "spider" ? 0 : (air ? winMs0() : winMs()) / 0.75 / 2000 * CPS;   // (an orb click by the tier's own window: by the steered one no yellow orb was left in a Hard cube)
  const tightShare = () => DS.tight != null ? DS.tight : (M === "cube" || M === "robot") && d >= 0.6 ? Math.min(1, 0.3 + 0.7 * (d - 0.6)) : 0;
  // DIFFICULTY BUILT IN FROM THE START (Evgeni 2026-12-09: "the difficulty should be accounted from the start", "we rather build
  // properly than adjust and resolve"): every placed click's window is measured as it is placed (the press moved early / late
  // until the run dies), priced the way v2 / nandl do (timing error ~ Normal(0, SIGMA): cost = -ln P(|X| <= w / 2)), and the
  // running cost a second steers the next action: under the tier's target -> the next click must be tight and comes sooner;
  // over it -> no tight demand and a longer gap. The target per d: the tier targets of knowledge/tier_calib.json (v2 cost a
  // second x 85) between the tiers' d (TIERN), x STRAIN_K (this cost is timing only, no slips). OFF by default (design.strain:
  // true = on): measured 2026-12-09 against v2 on 32 pieces, this cheap window (the press moved with the rest fixed, alive only)
  // and v2's (lib/windows.js, the human window) differ 0.1x .. 50x, so it steered the wrong way. Since the second try the price IS
  // v2 (measure() below; 0.8-1.4x of v2 on the finished piece, tools/stepsteer.js). ON by default since 2026-12-10 (round 3 in
  // knowledge/section_types.md): with speed, the fitted spike runs and the time base it reaches the target for cube up to insane.
  const SIGMA = 25, STRAIN_K = 1;
  const TGT = (() => { try { return require("../knowledge/tier_calib.json").target; } catch (e) { return null; } })();
  const tgtRate = () => { if (!TGT) return null; const T = Object.entries(TIERN).sort((p, q) => p[1] - q[1]); let lo = T[0], hi = T[T.length - 1];
    const dk = DS.targetBy === "d" ? d : KD();   // the target is the tier ASKED (2026-12-10: on the calibrated d it aimed a "harder" cube between hard and harder)
    for (let i = 1; i < T.length; i++) if (dk <= T[i][1]) { lo = T[i - 1]; hi = T[i]; break; }
    const f = hi[1] > lo[1] ? Math.max(0, Math.min(1, (dk - lo[1]) / (hi[1] - lo[1]))) : 0, a = Math.log(TGT[lo[0]]), b = Math.log(TGT[hi[0]]);
    return Math.exp(a + (b - a) * f) / 85 * STRAIN_K; };
  const erf = x => { const t = 1 / (1 + 0.3275911 * x); return 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x); };
  const costOf = ms => -Math.log(Math.max(1e-6, erf(ms / 2 / (SIGMA * Math.SQRT2))));
  const STRAIN = { cost: 0, t0: null, wins: [], ms: 0 };
  // the price's time base as v2 measures a piece in a level (tools/stepsteer.js v2Of, like layoutstats / tiercalib): the mode
  // stretch also holds the way in and out, ~16 columns more than the clicks (2026-12-10: with the base from the first click the
  // price read 1.37x v2 and the steering let off at ~0.6x target). design.strainPad = columns
  const PAD = () => DS.strainPad != null ? DS.strainPad : 16;
  const SPIKE_UP = () => DS.spikeUp !== false && (M === "cube" || M === "robot") && HI() && steer() > 0;
  // ON BY DEFAULT since 2026-12-10 (cube / robot / ball / spider; the UFO is shelved): the price is v2's, and with the spike runs
  // sized by spikeTable and the time base fixed the cube reaches its tiers (knowledge/section_types.md "Round 3"). design.strain:
  // false (or GDLM_STEPSTEER=0) = off, "measure" = price without steering
  const STRAIN_ON = () => DS.strain != null ? DS.strain : M !== "ufo" && !(typeof process !== "undefined" && process.env && process.env.GDLM_STEPSTEER === "0");
  const steer = () => { if (STRAIN_ON() !== true || STRAIN.t0 == null) return 0; const tg = tgtRate(); if (!tg) return 0;
    const el = Math.max(1.5, (tau(xNow()) - STRAIN.t0 + PAD()) / CPS0), r = STRAIN.cost / el; return r < 0.8 * tg ? 1 : r > 1.25 * tg ? -1 : 0; };
  let xNow = () => 0;
  // DASHES CARRY NO DIFFICULTY (2026-12-23): since dashes are easy on purpose (dashSecs / dashLate), a piece that drew 2-3 of them had
  // 2-3 clicks and ~2 s with no timing, and a cube asked for Hard came out a fifth of it. While a cube / robot from Hard up is under
  // its target the dash is drawn a third as often, never to fill the orb quota, and the spike jumps carry the tier (SPIKE_UP)
  const DASHDOWN = 0.35, dashy = a => a === "dash" && DS.dashMore !== true && SPIKE_UP();
  const P = deps();
  const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

  // the built piece: pillars {a, b (end, exclusive; null = open), h (local top row), ud}, items [c, r (actual), ch], per column
  // the side(s) a fall goes to ("n" floor, "u" ceiling, "b" both), presses, the actions
  const ONE_SIDE = !!o.oneSide, pillars = [], items = [], side = Array(W).fill("n"), presses = [], actions = [], steps = [];
  let ud = false, h = C.entry(0, Math.min(4, HMAX)), cur = { a: 0, b: null, h, ud: false }, land = 0;
  const act = (rl, u) => u ? H - 1 - rl : rl;                    // local row -> actual
  const loc = (y, u) => u ? H - 1 - y : y;                       // actual path row -> local
  const mir = (ch, u) => u ? ({ "^": "v", v: "^", i: "j", j: "i", m: "n", n: "m", J: "p", k: "l" }[ch] || ch) : ch;

  // the map: built pillars, `extra` pillars / items of a candidate, everything past `open` (not built yet) a pit to both sides
  function render(extra = {}, open = null, end = W) {
    const g = Array.from({ length: H }, () => Array(W).fill(".")), put = (c, r, ch) => { if (c >= 0 && c < W && r >= 0 && r < H) g[H - 1 - r][c] = ch; };
    const PL = pillars.concat(extra.pillars ? extra.pillars : [cur]), floor = Array(W).fill(false), ceil = Array(W).fill(false);
    for (const p of PL) for (let c = p.a; c < Math.min(end, p.b == null ? end : p.b); c++) { for (let r = p.h > SLAB + 1 ? p.h - SLAB + 1 : 0; r <= p.h; r++) put(c, act(r, p.ud), "#"); if (p.h <= SLAB + 1) (p.ud ? ceil : floor)[c] = true; }   // a floating slab keeps the hazard floor under it (a walk-off under it dies, no prejump)
    for (const [c, r, ch] of items.concat(extra.items || [])) put(c, r, ch);
    // hazards on BOTH sides wherever no platform of that side stands (a late or missed click falls into them and dies: no walk-off
    // survives to the other side's bare floor, which made prejumps -- 2026-12-08 speed study); o.oneSide = the old per-side pits
    for (let c = 0; c < end; c++) { const s = !ONE_SIDE ? "b" : open != null && c >= open ? "b" : (extra.side && extra.side[c]) || side[c];
      if (!floor[c] && (s === "n" || s === "b") && g[H - 1][c] === ".") put(c, 0, "^");
      if (!ceil[c] && (s === "u" || s === "b") && g[0][c] === ".") put(c, H - 1, "v"); }
    return g.map(l => l.join(""));
  }
  // replays resume from a kept run's state left of the first changed column (lib/planreplay.js resumeRun): a piece no longer costs
  // O(columns^2); o.resume === false = every replay from column 0
  const RC = o.resume === false || (typeof process !== "undefined" && process.env && process.env.GDLM_RESUME === "0") ? null : {};
  // THE SAME REPLAY ONCE (2026-12-12: a quarter of a stepcube piece's ~4300 replays asked a map + presses it had just run --
  // check() and the orb shaping re-test the same candidate): replay() is a pure function of them, so the last RUN_MEMO results
  // are kept (read only by the callers). GDLM_RUNMEMO=0 = off
  const MEMO = typeof process !== "undefined" && process.env && process.env.GDLM_RUNMEMO === "0" ? null : new Map(), RUN_MEMO = 400;
  const run0 = (map, pr) => PR.replay({ map, mode: M, presses: clockOf(pr), speedName: SPN }, P, { every: 2, cache: RC });
  const run = (map, pr) => { if (!MEMO) return run0(map, pr); const k = map.join("") + "#" + JSON.stringify(pr); let r = MEMO.get(k);
    if (r) { MEMO.delete(k); MEMO.set(k, r); return r; } r = run0(map, pr); MEMO.set(k, r); if (MEMO.size > RUN_MEMO) MEMO.delete(MEMO.keys().next().value); return r; };
  if (RC && process.env.RESDBG) process.on("exit", () => console.error("resume", JSON.stringify(RC, (k, v) => k === "runs" ? undefined : v)));
  // (a mini player's centre stands 9 units over the floor, a mini spider's 8.1, not 15)
  // after column x0: the first column the cube stands still on local row hl + 1 (frame u) for 1.5 columns, alive
  function landed(res, x0, hl, u) { const p = res.path; let st = null;
    for (const [c, y] of p) { if (c < x0) continue; const dy = loc(y, u) - (hl + 1); if (Math.abs(dy) < 0.06 || MINI && Math.abs(dy + (M === "spider" ? 0.23 : 0.2)) < 0.06) { if (st == null) st = c; if (c - st >= 1.5) return st; } else st = null; }
    return null; }
  const alive = (res, upto) => res.ok || (res.dieCol != null && res.dieCol > upto);
  // A HELD PRESS INTO A BALL / SPIDER LIVES (g177, 2026-12-15: Hellgate v13's cube -> ball and robot -> ball joins failed the join
  // check's grace rule -- tools/transitions.js: a press held on through the portal must live 0.75 s -- on every seed, 4 builds,
  // ~1 h of rerolls a round). Held, the ball / spider flips ONCE at the portal and rolls on along the far side (measured: it stays
  // there while held). So by design the piece opens with an ENTRY ROOF: a plain ceiling along the top row from column 0 to EW
  // (the portal + 0.85 s), no hanging spikes, and every early action is checked with that held run (no lower ceiling slab facing
  // it, nothing in the way): heldOk. design.entryRoof: false = off
  const ENTRY = (M === "ball" || M === "spider") && DS.entryRoof !== false && o.entryRoof !== false;
  let EW = -1e9; if (ENTRY) { const pc = run(render({ pillars: [Object.assign({}, cur, { b: 12 })] }, 12), []).portalCol; EW = (pc != null ? pc : -3) + 0.85 * CPS;
    if (EW > 0) pillars.push({ a: 0, b: Math.ceil(EW) + 1, h: 0, ud: true }); }
  // (held from a little before the portal too: a cube / robot press held on into the gate meets it mid-jump, and the level's join is
  // not this replay's -- one start let the ball rise under the first slab, another an inch earlier hit its face)
  const HELD_K = []; for (let k = -1.5; k <= 0.31; k += 0.125) HELD_K.push(+k.toFixed(3));
  const TAP_K = []; for (let k = 0; k <= 0.33; k += 0.03) TAP_K.push(k);
  // the geometry first (no knife edge on the moment the held run meets it): no ceiling lower than the entry roof starts before EW
  const roofOk = ex => !ENTRY || !(ex.pillars || []).some(q => q.ud && q.h > 0 && q.a < EW + 1);
  const heldOk = (map, p) => !ENTRY || p > EW + 3 || (pc => HELD_K.every(k => (q => alive(q, EW) || (q.dieCol != null && q.dieCol < 0.5))(run(map, [[+(pc + k).toFixed(3), +EW.toFixed(3)]]))) &&
    // (and a stray tap in the first 0.3 s lives 0.35 s on: tools/transitions.js; the entry sweep puts surfaces this early since 2026-12-23)
    TAP_K.every(k => (q => alive(q, pc + (k + 0.37) * CPS) || (q.dieCol != null && q.dieCol < 0.5))(run(map, [[+(pc + k * CPS).toFixed(3), +(pc + k * CPS + 0.3).toFixed(3)]]))))(run(map, []).portalCol ?? -3);
  // the cube's path after `from` in frame u (local rows)
  const after = (res, from, u) => res.path.filter(q => q[0] >= from).map(([c, y]) => [c, loc(y, u)]);

  // THE ORB'S TIMING, PLANNED (Evgeni 2026-12-08: "orbs are a bit more nuanced ... you have the previous jump as well to aim somewhere
  // in the orb ... if you can jump into the orb pretty much wherever and click pretty much wherever (or buffer) its pretty easy.
  // Anytime you cannot just buffer an orb its a difficulty spike"). Two knobs by tier (designer: design.noBuffer, design.aim):
  //   noBuffer -- the share of orbs where a click held from early (a buffer) dies: the orb wants its own timing
  //   aim      -- the jump INTO a two-click orb keeps about the tier's window (WINDOW_MS) and no more: a jump that far early / late,
  //               the orb buffered, dies
  // Both by a small saw ('s') on the way a buffered / off-aim run goes and the planned run (and its +-delta) does not; kept only
  // if the plan still passes check(). Returns {items, L, buffer, aimMs, blocks} or null (the candidate is thrown, another tried).
  const TMS = { easy: 300, normal: 250, hard: 200, harder: 160, insane: 125, extreme: 100 };
  const tierMs = () => { const ks = Object.keys(TIERN); for (let i = 1; i < ks.length; i++) if (d <= TIERN[ks[i]]) { const a = ks[i - 1], b = ks[i], t = (d - TIERN[a]) / (TIERN[b] - TIERN[a]); return TMS[a] + (TMS[b] - TMS[a]) * t; } return TMS.extreme; };
  function shapeOrb(ex, pr, upto, lx, hl, uN, two, ok0, check) {
    const n = pr.length, p2 = pr[n - 1], prev = n > 1 ? pe(pr[n - 2]) : null, items0 = ex.items.slice();
    const bufOf = (q, jp) => { q = q.slice(); const b = Math.max((jp != null ? jp : prev != null ? prev : -9) + 0.3, p2 - 1.0); q[n - 1] = [+b.toFixed(3), +(p2 + 0.2).toFixed(3)]; return q; };
    const lives = (map, q, tag) => { const r = run(map, q); const L = alive(r, upto) && landed(r, lx, hl, uN) != null;
      if (process.env.ORBDBG && tag) console.error(tag, JSON.stringify(q.slice(-2)), 'alive', alive(r, upto), 'die', r.dieCol, r.dieRow, r.why, 'landed', landed(r, lx, hl, uN), 'upto', upto, 'lx', lx, 'hl', hl); return L ? r : null; };
    const noBuf = DS.noBuffer != null ? DS.noBuffer : d < 0.3 ? 0 : d < 0.6 ? 0.15 : d < 0.9 ? 0.35 : d < 1.1 ? 0.55 : 0.7;
    const hw = (DS.aim != null ? DS.aim : tierMs()) / 2000 * CPS;   // half the aim window, columns
    const goals = [];   // runs that must die: [name, presses]
    const wantNoBuf = R.chance(noBuf); if (wantNoBuf) goals.push(["buffer", bufOf(pr)]);
    if (two && prev != null) for (const sg of [-1, 1]) for (const f of [1.15, 1.6, 2.2]) { const jp = +(prev + sg * hw * f).toFixed(3); const q = pr.slice(); q[n - 2] = jp; goals.push(["aim" + sg, bufOf(q, jp), f]); }
    // THE WAY ROUND A WALK-OFF ORB (Evgeni 2026-12-09 mark on the robot layout: "easily skippable with a jump. A robot is decent at
    // aiming so it will always prefer a jump over the orb ... Especially if the orb is low and you need no jump to get it"): a jump
    // from the platform instead of the orb click (the robot: a hold of any length) must not land where the plan does -- a saw
    // blocks it, else another landing
    if (!two && DS.jumpRound !== false) { const eb = ex.pillars[0].b; let i = 0;   // takeoffs on the platform, up to its edge
      for (const back of [0.3, 1, 1.8, 2.6]) { const jp = +(eb - back).toFixed(3); if (jp < 0.5 || (prev != null && jp <= prev + 0.3) || jp < (land || 0) + 0.3) continue;
        for (const hd of M === "robot" ? [0.15, 0.8, 1.6, 2.5] : [0]) { const q = pr.slice(); q[n - 1] = hd ? [jp, +(jp + hd).toFixed(3)] : jp; goals.push(["jump" + i++, q]); } } }
    let ex2 = Object.assign({}, ex, { items: items0.slice() }), res = ok0, blocks = 0;
    const planned = [pr].concat([-delta(), delta()].map(dl => { const q = pr.slice(); q[n - 1] = +(q[n - 1] + dl).toFixed(3); return q; }));
    const shut = new Set();
    for (const [name, q] of goals) { if (shut.has(name)) continue;
      let map = render(ex2, Math.ceil(upto) + 1); const v = lives(map, q, 'goal ' + name); if (!v) continue;   // already dies: nothing to do
      // a cell the variant passes through (its centre within 0.6 of the run) and every planned run stays 1.15+ from (the small saw
      // kills within ~0.9: half the cube + its radius)
      const pp = []; for (const pq of planned) for (const pt of run(map, pq).path) pp.push(pt);
      const cand = []; for (const [c, y] of v.path) { if (c < (prev != null && name !== "buffer" ? prev + 1 : p2 - 1.5) || c > upto) continue; const cc = Math.round(c), rr = Math.round(y);
        if (rr < 1 || rr > H - 2 || cand.some(z => z[0] === cc && z[1] === rr)) continue; if (map[H - 1 - rr][cc] !== ".") continue;
        if (Math.hypot(c - cc, y - rr) > 0.6) continue;
        let dmin = 1e9; for (const [a2, b2] of pp) { const dd = Math.hypot(a2 - cc, b2 - rr); if (dd < dmin) dmin = dd; } if (dmin < 0.85) continue;
        cand.push([cc, rr, dmin]); }
      cand.sort((a, b) => b[2] - a[2]);
      let done = false; if (process.env.ORBDBG) console.error("  cand", JSON.stringify(cand.slice(0, 8)));
      for (const [cc, rr] of cand.slice(0, 6)) { const tr = Object.assign({}, ex2, { items: ex2.items.concat([[cc, rr, "s"]]) });
        const m2 = render(tr, Math.ceil(upto) + 1); if (lives(m2, q)) { if (process.env.ORBDBG) console.error("   ", cc, rr, "still lives"); continue; }
        const ok = check(tr, pr, upto, lx, hl, uN); if (!ok) { if (process.env.ORBDBG) console.error("   ", cc, rr, "plan fails"); continue; }
        ex2 = tr; res = ok; blocks++; done = true; shut.add(name); break; }
      // a jump instead of the walk-off orb: hanging spikes over the end of the platform, one row over the cube (it walks off under
      // them; any jump meets them) -- the read is "walk off here"
      if (!done && name.startsWith("jump")) { const bp = ex.pillars[0];
        for (const k of [1, 2, 3, 4]) { const its = []; for (let c = bp.b - k; c < bp.b; c++) its.push([c, act(bp.h + 2, bp.ud), mir("v", bp.ud)]); if (bp.b - k < Math.ceil(land || 0) + 1) break;   // never over the landing before
          if (its.some(([c, r]) => r < 0 || r > H - 1 || map[H - 1 - r][c] !== ".")) continue;
          const tr = Object.assign({}, ex2, { items: ex2.items.concat(its) }); if (lives(render(tr, Math.ceil(upto) + 1), q)) continue;
          const ok = check(tr, pr, upto, lx, hl, uN); if (!ok) continue; ex2 = tr; res = ok; blocks += k; done = true; shut.add(name); break; } }
      if (!done && (name === "buffer" || name.startsWith("jump"))) { if (process.env.STEPWHY && name !== "buffer") console.error("orb: a jump instead lands", JSON.stringify(q.slice(-1))); return null; }   // a no-buffer orb was asked and nothing blocks the buffer: try another landing
    }
    // NO WAY WITHOUT THE ORB (g197, Evgeni 2026-12-21 on Hellgate v24's two green ball orbs: "can be skipped"): dropping the press
    // dies, but a ball / spider just taps a little earlier and again a little later and lands where the plan lands. With the orb
    // taken out, no line of 0-2 plain taps may land on the plan's landing: a saw on the line's way, else another landing.
    // design.orbNeed: false = off. The whole level's check: tools/orbneed.js --all
    if (DS.orbNeed !== false) { const isOrb = q => Math.floor(q[0]) === Math.floor(p2) && /[YBE]/.test(q[2]), pre = pr.slice(0, n - (two ? 2 : 1));
      const from = Math.max((pre.length ? pe(pre[pre.length - 1]) + 0.4 : 0), land || 0, p2 - 8), T = []; for (let t = from; t < upto - 1; t += 0.45) T.push(+t.toFixed(3));
      const way = ex3 => { const m = render(Object.assign({}, ex3, { items: ex3.items.filter(q => !isOrb(q)) }), Math.ceil(upto) + 1), tr = q => { const r = run(m, q); return { r, ok: alive(r, upto) && landed(r, lx, hl, uN) != null, to: r.dieCol ?? 1e9 }; };
        const r0 = tr(pre); if (r0.ok) return r0.r; for (const t of T) { if (t >= r0.to) break; const r1 = tr(pre.concat([t])); if (r1.ok) return r1.r;
          for (const t2 of T) { if (t2 < t + 0.9) continue; if (t2 >= r1.to) break; const r2 = tr(pre.concat([t, t2])); if (r2.ok) return r2.r; } }
        return null; };
      let v = way(ex2);
      for (let k = 0; v && k < 4; k++) { const map = render(ex2, Math.ceil(upto) + 1), pp = []; for (const pq of planned) for (const pt of run(map, pq).path) pp.push(pt);
        const cand = []; for (const [c, y] of v.path) { const cc = Math.round(c), rr = Math.round(y); if (c < from || c > upto - 0.5 || rr < 1 || rr > H - 2 || cand.some(z => z[0] === cc && z[1] === rr) || map[H - 1 - rr][cc] !== "." || Math.hypot(c - cc, y - rr) > 0.6) continue;
          let dm = 1e9; for (const [a2, b2] of pp) dm = Math.min(dm, Math.hypot(a2 - cc, b2 - rr)); if (dm >= 0.85) cand.push([cc, rr, dm]); }
        cand.sort((a, b) => b[2] - a[2]); let got = false;
        for (const [cc, rr] of cand.slice(0, 5)) { const tr = Object.assign({}, ex2, { items: ex2.items.concat([[cc, rr, "s"]]) }), ok = check(tr, pr, upto, lx, hl, uN); if (!ok) continue; ex2 = tr; res = ok; blocks++; got = true; break; }
        if (!got) break; v = way(ex2); }
      if (v) { if (process.env.STEPWHY) console.error("orb: a way without it lands"); return null; } }
    const map = render(ex2, Math.ceil(upto) + 1), buffer = !!lives(map, bufOf(pr), 'buffer');
    // the aim window now (the orb buffered where it can be, else clicked as planned), ms
    let aimMs = null; if (two && prev != null) { const tryJ = jp => { const q = pr.slice(); q[n - 2] = jp; return lives(map, buffer ? bufOf(q, jp) : q); };
      // the edge of the aim window on one side: coarse steps of 0.2 then halving (~8 replays a side, was up to 50)
      const okAt = s2 => { const jp = +(prev + sg0 * s2).toFixed(3); if (n > 2 && jp <= pe(pr[n - 3])) return false; return !!tryJ(jp); }; let sg0 = 1;
      const ed = sg => { sg0 = sg; let lo = 0, hi = null; for (let s2 = 0.2; s2 <= 2.01; s2 += 0.2) { if (okAt(s2)) lo = s2; else { hi = s2; break; } }
        if (hi == null) return lo; while (hi - lo > 0.04) { const m = (lo + hi) / 2; if (okAt(m)) lo = m; else hi = m; } return lo; };
      aimMs = Math.round((ed(-1) + ed(1)) / CPS * 1000); }
    if (!wantNoBuf && !buffer) return null;   // a bufferable orb was asked and it isn't (an accidental difficulty spike): another landing
    if (aimMs != null && d >= 0.6 && aimMs > (DS.aim != null ? DS.aim : tierMs()) * (DS.aimSlack || 1.6)) return null;   // the jump into it far freer than the tier: another landing
    return { items: ex2.items, L: res.L, buffer, aimMs, blocks };
  }

  // try one action at press column p; returns a plan {pillar, items, side, presses, newUd, land, a} or null
  let x0late = false;
  let EASED = false;   // a column where no tight action placed: tried again with the steering's pull off (see the action loop)
  // GRACE AFTER A SIZE CHANGE (tools/transitions.js: let go, held 0.5 s -- a ball / spider 0.75 s --, or tapped at any time in the
  // first 0.3 s the player lives): what is built after the portal must keep it, so every later action is checked against it too
  const GRACE = [];
  const graceOk = map => GRACE.every(g => map[0].length < g.a + 1 || g.tests.every(([q, til]) => alive(run(map, q), Math.min(til, map[0].length - 0.5))));
  const graceTests = (pc, cps, pr) => { const at = pc - 0.45, F = ROLLS ? 0.75 : 0.5, T = [[pr, at + 0.52 * cps], [pr.concat([[+at.toFixed(3), +(at + (F + 0.02) * cps).toFixed(3)]]), at + F * cps]];
    for (let k = 0.02; k <= 0.3; k += 0.055) T.push([pr.concat([[+(at + k * cps).toFixed(3), +(at + k * cps + 0.3).toFixed(3)]]), at + (k + 0.36) * cps]); return T; };
  function attempt(a, p, rep) {
    // an orb / dash click is hit in the air on something that passes by: its floor is 0.6 x the ground press's (a ball orb at
    // harder could not keep the full +-62 ms and orbs vanished from the ball, 2026-12-09)
    // (a DASH keeps more than a full ground press's room, and its release too: Evgeni 2026-12-23 on the full Hellgate, "the dash orbs
    // usually look a bit too hard. Let's nerf almost all of the dash usages. Because the jump into the dash orb plus the timing in
    // general, it's not that easy": three timings in one move. design.dashEase: 0 = the old tight dash; tools/dashease.js measures it)
    const DEASE = DS.dashEase != null ? +DS.dashEase : d >= 1.3 ? 0.7 : 1;
    const DL = (a === "dash" ? 0.6 + 0.55 * DEASE : /^j|orb/.test(a) ? 0.6 : RCALM() && a === "spike" ? 0.33 : 1) * delta();   // (an Easy robot's spike: moved WITH its hold, which a player would change too, so only a little; its fairness is SPIKELIM's, on the player's own window)
    const n0 = presses.slice(), u = ud, keep = (q) => q, ST0 = EASED ? 0 : steer(), TL = (st => a === "dash" && DEASE > 0 ? null : st > 0 ? tightL(/^j|orb|dash/.test(a)) : st < 0 ? null : R.chance(tightShare()) ? tightL(/^j|orb|dash/.test(a)) : null)(ST0);
    // TWO-SIDED when the piece is under its target (steer > 0) from harder up, cube / robot spike jumps: moved by +-TL it must die
    // BOTH ways (2026-12-10: "one side" let a jump with a 250 ms window through as tight -- the press near one edge, the other
    // side wide open -- and v2 prices it at 0.001). Spike runs sized by spikeTable are two-sided by construction; steps, drops
    // and orbs can't be (asked of them, the robot placed 3 clicks a piece). design.tight2: false = one side, tight2All = all actions
    const TL2 = ST0 > 0 && HI() && (M === "cube" || M === "robot") && (a === "spike" || DS.tight2All) && DS.tight2 !== false ? 2 : 1;
    const sideFor = (from, to, s) => { const S = {}; for (let c = Math.max(0, from); c < Math.min(W, to); c++) S[c] = s; return S; };
    // check: the plan clears to `upto`, lands; each new press moved by +-DELTA still lands; the run without the last press dies
    const check = (ex, pr, upto, lx, hl, uN) => {
      const why = m => { if (process.env.STEPWHY) console.error(a, "@", p.toFixed(1), m, JSON.stringify(ex.pillars || []), JSON.stringify(ex.items || [])); return null; };
      const map = render(ex, Math.ceil(upto) + 1), res = run(map, pr); if (!alive(res, upto)) return why("dies at " + res.dieCol + "," + res.dieRow + " " + res.why);
      const L = landed(res, lx, hl, uN); if (L == null) return why("no landing on " + hl + " path " + JSON.stringify(after(res, lx - 2, uN).filter((_, i) => i % 6 === 0).slice(0, 12)));
      if (!graceOk(map)) return why("no grace after the size change");
      if (!roofOk(ex) || !heldOk(map, ps(pr[pr.length - 1]))) return why("a press held into the " + M + " dies (g177)");
      const FW = i => pr.followers && pr.followers.has(i + 1) && i + 1 < pr.length;
      // a ball / spider orb click: the orb's touch window is short where the path crosses it steeply (no apex in a flip), so its click
      // keeps half the tier's window (real ball orbs are clicked on sight, g169: at the full window no ball / spider orb passed)
      const ORBF = i => (M === "ball" || M === "spider") && ORB_ACTS.has(a) && i === pr.length - 1;   // the next press follows this one (a jump out of its landing): moved with it
      // ... from hard up. Below it the click keeps ORBK of the window: at half, an orb in the middle of a sweep left 71 ms, the one
      // click that made an Easy ball 11x as hard as asked and a Normal one 5x (2026-12-24, g277)
      const ORBK = a === "jgreen" && d < 0.35 ? 1 : 0.5;
      const mv = (q0, dl, rel) => Array.isArray(q0) ? (rel ? [q0[0], +Math.max(q0[0] + 0.2, q0[1] + dl).toFixed(3)] : [+(q0[0] + dl).toFixed(3), +(q0[1] + dl).toFixed(3)]) : +(q0 + dl).toFixed(3);
      for (let i = n0.length; i < pr.length; i++) for (const [dl, rel] of [[-DL, 0], [DL, 0]].concat(Array.isArray(pr[i]) ? [[-DL * 0.6, 1], [DL * 0.6, 1]] : [])) { const q = pr.slice(); q[i] = mv(q[i], !rel && (FW(i) || ORBF(i)) ? dl * (ORBF(i) ? ORBK : 0.5) : dl, rel);   // a jump an orb click follows: half the window, the orb click where it was (x is time: the player meets the orb there; the aim into it is shapeOrb's aimMs; g169)
        if (i + 1 < q.length && pe(q[i]) >= ps(q[i + 1]) - 0.3) return null; const r2 = run(map, q); if (!alive(r2, upto) || landed(r2, lx, hl, uN) == null) return why((rel ? "release " : "window ") + dl + " i" + i + " " + JSON.stringify(q.slice(n0.length)) + " die " + r2.dieCol + "," + r2.dieRow + " " + r2.why); }
      // tight: the press moved by +-TL must fail on one side at least (the window is the tier's, not wide open)
      if (TL != null) for (let i = n0.length; i < pr.length; i++) { let fails = 0;
        for (const dl of [-TL, TL]) { const q = pr.slice(); q[i] = mv(q[i], dl, 0); const r5 = run(map, q); if (!alive(r5, upto) || landed(r5, lx, hl, uN) == null) fails++; }
        if (fails < TL2) return why("loose " + i); }
      // NO FREE CLICK (Evgeni 2026-12-02/03, g065 / g072 / g074: "free click", "free timing"), built in from the start (2026-12-09)
      // instead of sectiongen's tightening pass after the piece (which added up to 11 hazards to a ball piece the generator had
      // priced): from normal up, each new tap moved half the tier's target window either way must die (early = held from the
      // shifted tick, as GD plays an early press into a landing). Holds (robot) keep their own height check below.
      // One side at least (both sides only where the cube / robot geometry can't tell an early jump from a late one was too strict:
      // hard cube pieces stopped placing); the other side is free up to the tier's floor, which v2 prices and the strain steers.
      const FR = FREE(/^j|orb|^chain/.test(a)); if (FR > 0 && !(a === "dash" && DEASE > 0)) for (let i = n0.length; i < pr.length; i++) { if (Array.isArray(pr[i])) continue; let dies = 0;
        for (const dl of [-FR, FR]) { const q = pr.slice(); q[i] = dl < 0 ? [+(pr[i] + dl).toFixed(3), +(pr[i] + 0.01).toFixed(3)] : +(pr[i] + dl).toFixed(3);
          if (i > 0 && ps(q[i]) <= pe(q[i - 1]) + 0.05) { dies++; continue; } const r6 = run(map, q); if (!alive(r6, upto) || landed(r6, lx, hl, uN) == null) dies++; }
        if (!dies) return why("free " + i); }
      // a hold that a tap would do as well is no robot play: a tap there must not land where the plan does
      for (let i = n0.length; i < pr.length; i++) if (Array.isArray(pr[i]) && pr[i][1] - pr[i][0] >= 1) { const q = pr.slice(); q[i] = [pr[i][0], +(pr[i][0] + 0.15).toFixed(3)]; const r4 = run(map, q);
        if (alive(r4, upto) && landed(r4, lx, hl, uN) != null) return why("hold " + i + " not needed"); }
      for (let i = n0.length; i < pr.length; i++) { const r3 = run(map, pr.filter((_, k) => k !== i)); if (M === "ufo" ? r3.ok || (alive(r3, upto) && landed(r3, lx, hl, uN) != null) : alive(r3, upto)) return why("press " + i + " not needed"); }   // every new press needed (the UFO: it may fly on a while with a click left out -- needed while it never lands)
      return { res, L }; };
    const C0 = Math.ceil(p), HOLDS = M === "robot" ? (a => d >= 1 ? a.sort((x, y) => x - y + (R() - 0.5) * 0.8) : a)(shuffle([0.4, 1.1, 1.8, 2.5].filter(x => !DS.hold || (x >= DS.hold[0] && x <= DS.hold[1])))) : [0], P1 = hd => hd ? [+p.toFixed(3), +(p + hd).toFixed(3)] : +p.toFixed(3);
    // A TIGHT SPIKE JUMP SIZED BY THE JUMP (2026-12-10): at 2x / 3x a cube jump spans 6-9 columns, so 1-3 spikes leave it free
    // (its window in ms grows with speed: the airtime less the spikes' width over the speed) and "loose" threw nearly every spike
    // action at 3x (the few-clicks question). When the click must be tight (TL), the spike run is measured from this press's own
    // flat jump: the run whose window (measured once per speed, tools/stepgen.js spikeTable) is nearest the tier's, the
    // press at its middle, so the window comes out of the geometry, not 1-3 spikes drawn by chance. design.spikeFit: false = off
    const runsOf = hd => { if (rep && rep.pat) { const T = spikeTable(M, SPN_NOW, hd, MINI); if (T[rep.pat]) return [{ pat: rep.pat, n: rep.pat.length, m: -(T[rep.pat][0] + T[rep.pat][1]) / 2 }]; }   // a motif repeats the same run
      if (rep && rep.n) return [rep.n]; const N0 = 1 + R.int(0, d >= 0.6 ? 2 : 1); if (TL == null || DS.spikeFit === false) return [N0];
      const T = spikeTable(M, SPN_NOW, hd, MINI), want = Math.max(winMs() * (ST0 > 0 ? 0.85 : 1), RCALM() ? LOWMS() : 0) / 1000 * CPS, lo = 2 * DL;   // under target: the tighter run   // columns: the tier's window; the +-delta check's least
      // a robot's player picks the hold as well as the moment, so at Easy a run is weighed by the window that leaves (measured on flat
      // ground against v2, 24 of 24 within 10 ms: the late side with the best hold + the early side and 57 ms, 200 at most; 2026-12-24, g277)
      const mine = RCALM(), HT = mine ? [0.4, 1.1, 1.8, 2.5].map(h => spikeTable(M, SPN_NOW, h, MINI)) : null;
      const wide = n => { const w = T[n][1] - T[n][0]; if (!mine) return w; const m = (T[n][0] + T[n][1]) / 2, q = HT.map(t => t[n]).filter(Boolean);
        return Math.min(0.2 * CPS, m - Math.min(...q.map(t => t[0])) + 0.057 * CPS) + Math.max(...q.map(t => t[1])) - m; };
      const fit = Object.keys(T).filter(n => T[n] && T[n][1] - T[n][0] >= (mine ? Math.min(lo, 0.45) : lo)).sort((x, y) => Math.abs(wide(x) - want) - Math.abs(wide(y) - want));
      return fit.length ? fit.slice(0, 3).map(pat => ({ pat, n: pat.length, m: -(T[pat][0] + T[pat][1]) / 2, off: Math.abs(wide(pat) - want) })) : [N0]; };
    // (an Easy robot: the hold whose best run comes nearest the wanted window first, not any hold)
    const HOLDS1 = a === "spike" && RCALM() && TL != null && !rep ? HOLDS.map(h => [h, runsOf(h)[0].off]).sort((x, y) => (x[1] == null ? 99 : x[1]) - (y[1] == null ? 99 : y[1])).map(x => x[0]) : HOLDS;
    if (a === "spike") for (const hd of HOLDS1) for (const NN of runsOf(hd)) { const N = NN.n || NN;
      // a fitted run sits under the middle of the measured arc (its first spike round mid - N / 2), else 1-3 columns after the press
      // and the press moves by up to half a column, either way, so the run is centred under it (it only moved later, up to 96 ms off its beat, 2026-12-23) (cells are whole columns; at 3x one is 64 ms)
      const KS = NN.m != null ? [...new Set([Math.round(p + NN.m), Math.ceil(p + NN.m), Math.ceil(p + NN.m) + 1])] : shuffle([1, 2, 3]).map(x => C0 + x - (N > 2 ? 1 : 0));
      for (const k of KS) { const pk = NN.m != null ? +(k - NN.m).toFixed(3) : p; if (pk < Math.max(p - 0.52, land + 0.4) || k <= pk) continue;
        const it = []; for (let i = 0; i < N; i++) it.push([k + i, act(h + 1, u), mir(NN.pat ? NN.pat[i] : "^", u)]);
        const end = k + N + 4, ex = { items: it, pillars: [{ a: cur.a, b: end + 1, h, ud: u }] }, pr = n0.concat([hd ? [pk, +(pk + hd).toFixed(3)] : pk]);
        const ok = check(ex, pr, k + N + 1.5, k + N, h, u); if (ok) return { items: it, presses: pr, land: ok.L, h, newUd: u, edge: null, n: N, k: k - C0, pat: NN.pat }; } }
    if (a === "spike") return null;
    if (a === "gap") for (const hd of HOLDS) for (const G of d >= 1 ? [2, 3, 4] : [3, 4]) { const N2 = 1 + R.int(0, d >= 1 ? 2 : 1);   // the narrowest gap that keeps the floor
      // where this press lands on flat ground: the gap is put round that column, the first spikes fill the way up to it
      const flat = run(render({ pillars: [{ a: cur.a, b: Math.ceil(p) + 24, h, ud: u }] }, Math.ceil(p) + 24), n0.concat([P1(hd)]));
      const Lq = after(flat, pe(P1(hd)) + 1, u).find(q => Math.abs(q[1] - (h + 1)) < 0.06); if (!Lq) continue;
      for (const sh of [-1, 0, -2, 1, -3]) { const g0 = Math.round(Lq[0] - G / 2) + sh, k = C0 + 1, k2 = g0 + G; if (g0 - k < 1) continue;   // the landing in the middle of the gap cells [g0, g0 + G)
        const it = []; for (let c = k; c < g0; c++) it.push([c, act(h + 1, u), mir("^", u)]); for (let i = 0; i < N2; i++) it.push([k2 + i, act(h + 1, u), mir("^", u)]);
        const ex = { items: it, pillars: [{ a: cur.a, b: k2 + N2 + 5, h, ud: u }] };
        for (const f of [0.5, 0.35, 0.65]) { const p2 = +(Lq[0] + 0.15 + f * Math.max(0, k2 - 0.3 - Lq[0] - 0.15)).toFixed(3);
          const pr = n0.concat([P1(hd), p2]); pr.followers = new Set([pr.length - 1]); const ok = check(ex, pr, k2 + N2 + 1.5, k2 + N2, h, u);
          if (ok) return { items: it, presses: pr, land: ok.L, h, newUd: u, edge: null, n: it.length, k: 1, gapCols: G }; } } }
    if (a === "gap") return null;
    if (a === "up") { const K = rep && rep.k || R.pick(M === "robot" ? [1, 2, 2, 3] : [1, 1, 2]); if (h + K > HMAX) return null;
      for (const hd of HOLDS) for (const s of [C0 + 2, C0 + 3, C0 + 1, C0 + 4]) { const nw = { a: s, b: s + 6, h: h + K, ud: u };
        const ex = { pillars: [{ a: cur.a, b: s, h, ud: u }, nw] }, pr = n0.concat([P1(hd)]);
        const ok = check(ex, pr, s + 2, s - 1, h + K, u); if (ok) return { pillar: { a: s, h: h + K, ud: u }, edge: s, presses: pr, land: ok.L, h: h + K, newUd: u, k: K }; }
      return null; }
    // UFO HOPS: N clicks in the air over a pit (the gaps between them by the tier's pace), then a platform where the arc comes down
    if (a === "hops") { const N = rep && rep.n || R.int(d < 0.4 ? 1 : 2, d < 0.4 ? 2 : d < 0.9 ? 3 : 4), e = Math.ceil(p + 0.6), pr = n0.concat([+p.toFixed(3)]);
      for (let i = 1; i < N; i++) pr.push(+(onBeat(pr[pr.length - 1] + (d >= 1.1 ? 1.3 : 1.5) + R() * 0.9, pr[pr.length - 1] + 0.8)).toFixed(3));
      const base = { pillars: [{ a: cur.a, b: e, h, ud: u }] }, fly = run(render(base, e), pr), path = after(fly, pr[pr.length - 1], u); if (path.length < 4) return null;
      let top = -1e9, ti = 0; path.forEach((q, i) => { if (q[1] > top) { top = q[1]; ti = i; } });
      // the platform just under the arc's top (each click needed: one fewer and the arc meets its wall), then lower ones
      // each click needed by construction: the platform's top above every arc with one click left out (that arc meets its
      // face), under the planned arc's top
      let dropTop = -1e9; for (let i = n0.length; i < pr.length; i++) { const dr = run(render(base, e), pr.filter((_, k) => k !== i)); for (const q of after(dr, p - 1, u)) dropTop = Math.max(dropTop, q[1]); }
      const kHi = Math.floor(top - 1.15) - h, kLo = Math.ceil(dropTop + 0.15) - 1 - h; const Ks = rep && rep.k != null ? [rep.k] : [...new Set([kHi, kHi - 1, kHi - 2].filter(k => k >= -2 && k >= kLo).concat(shuffle([0, -1, -2])))];   // up: above every shorter arc; level / down: past where a shorter arc comes down (check() says)
      for (const K of Ks) { const hl = h + K; if (hl < 0 || hl > HMAX || hl + 1 > top - 0.3) continue;
        const down = path.slice(ti).find(q => q[1] <= hl + 1.6); if (!down) continue;
        for (const s2 of [Math.floor(down[0]) - 1, Math.floor(down[0]), Math.floor(down[0]) - 2]) { if (s2 < Math.max(e + 1, Math.ceil(pr[pr.length - 1]))) continue;
          const nw = { a: s2, b: s2 + 6, h: hl, ud: u }, ex = { pillars: base.pillars.concat([nw]), side: sideFor(e, s2, "b") };
          const ok = check(ex, pr, s2 + 2, s2 - 1, hl, u); if (ok) return { pillar: { a: s2, h: hl, ud: u }, edge: e, presses: pr, land: ok.L, h: hl, newUd: u, k: K, n: N, gap: [e, s2] }; } }
      return null; }
    // DASH (Evgeni 2026-12-09: "dashing has big skip potential just holding more ... a forced hold ... a click and release timing.
    // And similar to orbs, there is a preparation somewhere before. So in theory these have 3 separate timings"): the jump (the
    // preparation), the dash orb pressed in the air (1.2+ rows up) and HELD along its line, flat or turned 45 degrees by the tier,
    // the release, then a landing. Each of the three keeps its window (check()); a saw on the line past the release kills a hold
    // held on (the skip), the pit under the line kills no dash or a short one; a tap must not do it, and a release a column late or
    // early must not land either
    if (a === "dash") {
      // the run-up reaches past the latest press the window allows (it ended 0.6 columns on: a late jump ran off it); two gaps
      // from the jump to the orb are tried
      const g0 = R(), GAPS = DEASE > 0 ? [g0, (g0 + 0.5) % 1] : [g0];
      for (const gp of GAPS) {
      const p1 = +p.toFixed(3), e = Math.ceil(p + (DEASE > 0 ? Math.max(0.6, DL + 0.2) : 0.6)), p2 = +onBeat(p + 1.3 + gp * (DEASE > 0 ? Math.max(1, 0.12 * CPS) : 1), p + 1.2).toFixed(3);
      const base = { pillars: [{ a: cur.a, b: e, h, ud: u }] }, free = run(render(base, e), n0.concat([p1])), at = free.path.find(q => q[0] >= p2 - 0.02); if (!at) continue;
      if (Math.abs(loc(at[1], u) - (h + 1)) < AIR) continue;
      const oc = Math.floor(p2), orr = Math.round(at[1]); if (orr < 1 || orr > H - 2) continue;
      const ROTS = DS.dashRot || (d < 0.4 || DEASE >= 1 && d < 0.6 ? [0] : d < 0.9 ? [0, 0, -45, 45] : [0, -45, 45]),
        // A LONG DASH, LET GO WITH ROOM (2026-12-23, knowledge/levels/play_flow.md point 4: real dashes last ~0.6 s and holding on
        // 300 ms+ too long is safe in 9 of 11; ours lasted 0.24-0.38 s with 60-140 ms): design.dashSecs = [min, max] seconds held
        // (default 0.4 .. 0.7), design.dashLate = seconds a late release still lands and makes the next click (default 0.2).
        // Seconds, not columns: the same at every speed. dashEase under 1 scales both down, 0 = the old tight dash
        // An ANGLED dash climbs / dives a row a column, so the same seconds leave the rows a landing can be in (none was placed with
        // the flat numbers): 0.6 x the length and the late room unless the design names them
        lateOf = sl => DEASE > 0 ? (DS.dashLate != null ? +DS.dashLate : 0.2 * Math.min(1, DEASE) * (sl ? 0.6 : 1)) : 0, SEC = DS.dashSecs || [0.4, 0.7],
        lensOf = sl => DS.dashLen ? [DS.dashLen] : DEASE > 0 ? [0, 0.3, 0.6, 1].map(f => +((SEC[0] + (SEC[1] - SEC[0]) * f) * (DEASE < 1 ? 0.85 : 1) * (sl && !DS.dashSecs ? 0.6 : 1) * CPS).toFixed(2)) : d < 0.4 ? [2.4, 3.2, 4, 4.8] : [1.6, 2.4, 3.2, 4];
      // an eased dash: the release may be this many columns off (in seconds the same at every speed), the saw that ends an endless hold stands past it
      const RELC = 1.0 + DEASE * 0.9 * Math.max(1, CPS / 10.386);   // LATEMAX: held on this far past the release it must fail
      for (const rot of shuffle(ROTS.slice())) { const ch = rot === 0 ? "Q" : rot < 0 ? "↗" : "↘", sl = rot === 0 ? 0 : rot < 0 ? 1 : -1;
        const LATE = lateOf(sl), LATEC = LATE * CPS, LATEMAX = LATEC + Math.max(1.2, 0.16 * CPS), SAWC = LATE > 0 ? LATEC - 0.3 : DEASE * (RELC - 0.6);
        for (const L of shuffle(lensOf(sl).slice())) { const r = +(p2 + L).toFixed(3), pr = n0.concat([p1, [p2, r]]), orb = [oc, orr, ch];
          const fly = run(render({ pillars: base.pillars, items: [orb] }, e), pr), atR = fly.path.find(q => q[0] >= r - 0.02); if (!atR || !alive(fly, r)) continue;
          // the line goes on past the release: a saw on it 1.5-2.1 columns on (a hold held on meets it; the released cube falls under it)
          // (a line going the way the cube falls, 45 degrees: the released cube stays by the line, so no saw there; the landing alone
          // must refuse a late release)
          const toward = (u ? -sl : sl) < 0;
          for (const kd of toward ? [null] : (sl ? DEASE > 0 ? [1.1, 1.6, 2.1] : [1.1, 1.3] : DEASE > 0 ? [1.5, 2.1, 2.7] : [1.5, 1.8, 2.1]).map(v => v + SAWC)) {   /* a line rising away from the fall: the late holder leaves it slowly too, so the saw is closer */ const kc = kd == null ? -99 : Math.round(r + kd), kr = kd == null ? -99 : Math.round(atR[1] + sl * (kc + 0.5 - atR[0]));
            if (kd != null && (kr < 0 || kr > H - 1)) continue; const its = kd == null ? [orb] : [orb, [kc, kr, "s"]];
            const path = after(run(render({ pillars: base.pillars, items: its }, e), pr), r, u), lr = loc(atR[1], u);
            for (const K of sl && !toward && DEASE > 0 ? [2, 3, 4, 5, 6, 1] : [2, 3, 1, 4]) { const hl = Math.round(lr) - K; if (hl < 0 || hl > HMAX + (sl ? 2 : 0) || lr - (hl + 1) < AIR_LAND) continue;   // an angled dash may land up to 2 rows higher than a jump's platform
              const down = path.find(q => q[1] <= hl + 1.6); if (!down) continue;
              for (const s2 of [Math.floor(down[0]), Math.floor(down[0]) - 1, Math.floor(down[0]) + 1].concat(DEASE > 0 ? [Math.floor(down[0]) - 2, Math.floor(down[0]) - 3] : []).concat(toward ? [Math.floor(down[0]) + 2] : [])) {   /* a line toward the fall: the platform's face takes the late holder */ if (s2 < Math.max(e + 1, Math.ceil(r) - 1) || s2 <= kc - 1 && s2 + 6 > kc && kr <= hl + 1) continue;
                const nw = { a: s2, b: s2 + 6, h: hl, ud: u }, ex = { pillars: base.pillars.concat([nw]), items: its, side: sideFor(e, s2, "b") };
                const ok = check(ex, pr, s2 + 2, s2 - 1, hl, u); if (!ok) continue;
                // the forced hold: released a column late or early, it must not land
                const map = render(ex, s2 + 3); let loose = false;
                // the release alone 60 ms either way still lands (an eased dash)
                if (DEASE > 0 && [-1, 1].some(sg => { const q = pr.slice(); q[q.length - 1] = [p2, +(r + sg * 0.06 * DEASE * CPS).toFixed(3)]; const rr = run(map, q); return !alive(rr, s2 + 2) || landed(rr, s2 - 1, hl, u) == null; })) continue;
                // ... and later, up to LATE: every one lands; the next click waits for the latest landing
                let lateL = ok.L; if (LATE > 0) { let bad = false; for (const f of [0.35, 0.7, 1]) { const q = pr.slice(); q[q.length - 1] = [p2, +(r + f * LATEC).toFixed(3)]; const rr = run(map, q), l2 = alive(rr, s2 + 2) ? landed(rr, s2 - 1, hl, u) : null; if (l2 == null) { bad = true; break; } lateL = Math.max(lateL, l2); }
                  if (bad) { if (process.env.STEPWHY) console.error("dash @", p.toFixed(1), "late release dies"); continue; } }
                for (const dr of [LATE > 0 ? LATEMAX : RELC, -RELC]) { const q = pr.slice(); q[q.length - 1] = [p2, +Math.max(p2 + 0.2, r + dr).toFixed(3)]; const rr = run(map, q); if (alive(rr, s2 + 2) && landed(rr, s2 - 1, hl, u) != null) { loose = dr; break; } }
                if (loose) { if (process.env.STEPWHY) console.error("dash @", p.toFixed(1), "release " + (loose > 0 ? "late" : "early") + " lands"); continue; }
                return { pillar: { a: s2, h: hl, ud: u }, edge: e, items: its, presses: pr, land: LATE > 0 ? lateL : ok.L, h: hl, newUd: u, k: K, gap: [e, s2], dash: { rot, len: L, secs: +(L / CPS).toFixed(2), late: LATE } }; } } } } } }
      return null; }
    if (a === "down") { const K = rep && rep.k != null ? rep.k : R.pick([0, 1, 1, 2, 3]); if (h - K < 0) return null;
      const e = Math.ceil(p + 0.6);
      for (const hd of HOLDS) for (const s of shuffle(M === "robot" && hd > 1.5 ? [e + 3, e + 4, e + 5] : [e + 2, e + 3, e + 4])) { const nw = { a: s, b: s + 6, h: h - K, ud: u };
        const ex = { pillars: [{ a: cur.a, b: e, h, ud: u }, nw], side: sideFor(e, s, u ? "u" : "n") }, pr = n0.concat([P1(hd)]);
        const ok = check(ex, pr, s + 2, s - 1, h - K, u); if (ok) return { pillar: { a: s, h: h - K, ud: u }, edge: e, presses: pr, land: ok.L, h: h - K, newUd: u, k: K, gap: [e, s] }; }
      return null; }
    // orbs: the cube walks off the edge (orb, flip) or jumps from it (jorb, jflip); the orb goes where the replay puts the cube at
    // the press; the landing platform goes under the real arc after it
    if (a === "orb" || a === "flip" || a === "jorb" || a === "jflip" || a === "jgreen" || a === "green") {
      // a ball's first click flips it (jorb = a swipe, then the orb in the air on the way across): its frame turns with it
      const two = a[0] === "j", green = a === "jgreen" || a === "green", blue = a.endsWith("flip") || green, uN = (blue ? !u : u) !== (two && M === "ball"), ch = green ? "E" : blue ? "B" : "Y";
      let p1 = +p.toFixed(3), p2 = two ? onBeat(p + 1.6 + R() * 1.2, p + 1.4) : p1;
      // the orb click in the middle of its orb (the orb goes in the column the click falls in: a click near the column's end missed
      // the orb when late by the tier's window; g169)
      if (two) p2 = Math.floor(p2) + 0.5;
      // walk-off: the edge far enough before the press that the fall is 1.2+ rows by then (AIR; one column before it was never
      // enough, so no walk-off orb ever passed -- ball / spider placed none, 2026-12-09); the free run (no orb, nothing after the
      // edge) says where the cube is at the orb press
      let e = null, base = null, free = null, at = null;
      for (const e1 of two ? [Math.ceil(p + (M === "ball" ? 1 : 0.6))] : [1, 2, 3, 4, 5].map(k => Math.round(p) - k)) {
        if (!two && e1 < Math.max(cur.a + 2, Math.ceil(land || 0))) break;
        const b1 = { pillars: [{ a: cur.a, b: e1, h, ud: u }] }, f1 = run(render(b1, e1), two ? n0.concat([p1]) : n0), a1 = f1.path.find(q => q[0] >= p2 - 0.02);
        if (!a1) continue; e = e1; base = b1; free = f1; at = a1; if (two || (Math.abs(loc(a1[1], u) - (h + 1)) >= AIR && (M === "cube" || M === "robot" || p2 - e1 >= DL + 0.5))) break; }
      // (a ball / spider's walk-off orb: an early press still on the surface is a swipe, not the orb -- the edge DL + 0.5 columns
      // before the press at least, so the tier's early window stays in the air; Evgeni 2026-12-14 g169, ball / spider placed ~0
      // orbs: 12 of 13 walk-off orbs failed the window check on its early side)
      if (!at) return NUL("o1");
      // a walk-off that can't start earlier (the last landing was just before: ball / spider): the orb and its click later instead,
      // where the fall has made AIR, within 3 columns of the edge
      if (!two && Math.abs(loc(at[1], u) - (h + 1)) < AIR) { const q = free.path.find(q => q[0] > e && q[0] < e + 3 && Math.abs(loc(q[1], u) - (h + 1)) >= AIR);
        if (q) { const xc = Math.floor(q[0]) + 0.5, q2 = free.path.find(z => z[0] >= xc - 0.02) || q; at = q2; p1 = p2 = +Math.max(q[0], xc).toFixed(3); } }   // centred on its orb (g169)
      const oc = Math.floor(p2), orr = Math.round(at[1]); if (orr < 1 || orr > H - 2) return NUL("o2");
      // ORBS IN THE AIR (Evgeni 2026-12-08 mark: "not a fan of these somewhat on the floor ... better to fall at least a bit. not the
      // same height of the floor"): the cube 1.2+ rows off the floor it left (and, below, off the one it lands on)
      if (Math.abs(loc(at[1], u) - (h + 1)) < AIR) return NUL("o3");
      const it = [[oc, orr, ch]], pr = two ? n0.concat([p1, +p2.toFixed(3)]) : n0.concat([p1]);
      // the orb click follows the jump before it (a player clicks the orb when they reach it, wherever their jump put them): moved
      // with it in the window check (it was held fixed, so every jump-then-orb failed its window; g169)
      if (two) pr.followers = new Set([pr.length - 1]);
      // the arc after the orb with nothing to land on: the candidate heights and where the arc comes down to each
      const fly = run(render({ pillars: base.pillars, items: it }, e), pr), path = after(fly, p2, uN); if (path.length < 4) return NUL("o4");
      let top = -1e9, ti = 0; path.forEach((q, i) => { if (q[1] > top) { top = q[1]; ti = i; } });
      const lu = loc(at[1], uN);   // the cube's local row (new frame) at the orb
      const want = green ? [0, 1, -1, 2, 3] : blue ? [2, 3, 1, 4] : (rep && rep.k != null ? [rep.k] : two ? [3, 2, 4, 1] : [2, 1, 3, 0]);
      for (const K of want) { const hl = blue ? Math.round(lu) - K - 1 : h + K; if (hl < 0 || hl > HMAX || hl + 1 > top - 0.3 || Math.abs(lu - (hl + 1)) < AIR_LAND) continue;
        // the column where the falling arc (local) reaches hl + 1.6: the platform starts at or before it, after the arc rose past hl + 1.4
        const down = path.slice(ti).find(q => q[1] <= hl + 1.6), upAt = path.find(q => q[1] >= hl + 1.4); if (!down || !upAt) continue;
        for (const s of [Math.floor(down[0]) - 1, Math.floor(down[0]), Math.floor(down[0]) - 2, Math.floor(down[0]) + 1]) { if (s < Math.max(e + 1, Math.ceil(upAt[0]) + 1)) continue;
          const nw = { a: s, b: s + 6, h: hl, ud: uN }, ex = { pillars: base.pillars.concat([nw]), items: it, side: sideFor(e, s, blue ? "b" : u ? "u" : "n") };
          const ok = check(ex, pr, s + 2, s - 1, hl, uN); if (!ok) { NUL("chk"); continue; }
          const sh = shapeOrb(ex, pr, s + 2, s - 1, hl, uN, two, ok, check); if (!sh) { NUL("shape"); continue; }
          return { pillar: { a: s, h: hl, ud: uN }, edge: e, items: sh.items, presses: pr, land: sh.L, h: hl, newUd: uN, k: K, gap: [e, s], flipSide: blue, buffer: sh.buffer, aimMs: sh.aimMs, blocks: sh.blocks }; } }
      return NUL("o5"); }
    // THE SWIPE (ball / spider): a click on the surface, the new surface D rows away on the other side under where it arrives; the
    // old surface ends a little after the click (a missed click rolls off into the pit)
    if (a === "swipe") {
      // SHORT SWEEPS, MID-SCREEN (2026-12-23, Evgeni on the full Hellgate: spider / ball "short sweeps mid-screen, not always
      // full-screen"; knowledge/levels/play_flow.md point 2: real ball / spider moves are 2.3-2.5 blocks at the median, a full
      // crossing one move among several): 1-3 rows, a longer one now and then (design.swipeLong, the share), and of two draws the
      // one that lands nearer the middle of the room. design.swipe = [min, max] rows: exactly that range, as before
      const uN = !u, LONG = DS.swipeLong != null ? +DS.swipeLong : (d < 0.4 ? 0.1 : 0.18) * (1 - 0.8 * busyAt(xNow())), hAt = D => { const q = h + 1 + D; return u ? H - 1 - q : q; };
      const draw = () => R.chance(LONG) ? R.int(4, d < 0.9 ? 5 : 6) : R.pick([1, 1, 2, 2, 3]);
      const RK = rep && rep.k != null && (DS.swipe || rep.k <= 3 || rep.full) ? rep.k : null;   // (a long opening move is not a motif to repeat)
      const D0 = RK != null ? RK : DS.swipe ? R.int(DS.swipe[0], DS.swipe[1]) : (() => { const q = [draw(), draw()]; return q.sort((x, y) => Math.abs(hAt(x) - (H - 1) / 2) - Math.abs(hAt(y) - (H - 1) / 2))[0]; })();
      const p1 = +p.toFixed(3), pr = n0.concat([p1]);
      // (the drawn size first, then the other short ones; a surface may stand up to mid-room -- it ended 3 rows out, so a move off the
      // floor could not be short)
      for (const D of DS.swipe || RK != null && (DS.motif || rep.full) ? [D0] : [...new Set([D0, 2, 1, 3])]) for (const e of shuffle([Math.ceil(p + 1), Math.ceil(p + 2)]).concat([Math.ceil(p + 3)])) {
        // the old surface ends in a spike: no click (or a late one) dies on it
        const guard = [[e, act(h + 1, u), mir("^", u)]], base = { pillars: [{ a: cur.a, b: e + 1, h, ud: u }], items: guard }, fly = run(render(base, e + 1), pr), at = fly.path.find(q => q[0] >= p1 - 0.02); if (!at) return null;
        const pre = M === "spider" ? (fly.path.filter(q => q[0] < p1 - 0.05).pop() || at) : at;   // the spider teleports at the click: its row just before
        const lu = loc(pre[1], uN), hl = Math.round(lu) - D - 1; if (hl < 0 || hl > (ROLLS ? H - 4 : HMAX + 2)) continue;
        const path = after(fly, p1, uN), down = M === "spider" ? [p1 + 1] : path.find(q => q[1] <= hl + 1.6); if (!down) continue;
        // the spider's new surface is under it at the click (it snaps to it); the ball's where its arc comes down
        const S2 = M === "spider" ? [Math.floor(p1) - 1, Math.floor(p1) - 2, Math.floor(p1)] : [Math.floor(down[0]) - 1, Math.floor(down[0]) - 2, Math.floor(down[0]), Math.floor(down[0]) - 3];
        for (const s2 of S2) { if (s2 < (M === "spider" ? cur.a + 1 : Math.ceil(p1))) continue;
          const nw = { a: s2, b: s2 + 6, h: hl, ud: uN }, ex = { pillars: base.pillars.concat([nw]), items: guard, side: sideFor(e + 1, s2, "b") };
          const ok = check(ex, pr, Math.max(s2, e) + 2, s2 - 1, hl, uN); if (!ok) continue;
          return { pillar: { a: s2, h: hl, ud: uN }, edge: e + 1, items: guard, presses: pr, land: ok.L, h: hl, newUd: uN, k: D, gap: [e + 1, s2], flipSide: true }; } }
      return null; }
    // ORB CHAIN: a jump, then link after link in the air (each orb clicked where the run is when it gets there, each portal on the
    // way), then the landing under the last arc. Every click is checked as any other: needed, and its +-delta still lands
    if (a === "chain" || a.startsWith("chain:")) {
      let spec = a.includes(":") ? a.split(":")[1] : rep && rep.chain ? rep.chain : null;
      if (!spec) { const N = 2 + (d >= 0.6 ? R.int(0, 1) : 0) + (d >= 1.1 ? R.int(0, 1) : 0), g = Math.min(0.6, DS.grav != null ? DS.grav : GRAV(KD()));
        for (let t = 0; t < 12; t++) { spec = ""; for (let i = 0; i < N; i++) spec += R.chance(g * 0.6) ? R.pick(["B", "B", "E", "G"]) : "Y";
          const flips = [...spec].filter(c => c !== "Y").length % 2; if (spec[0] !== "G" && !(ud && x0late && !flips)) break; } }
      if (spec[0] === "G") return null;   // a chain opens with a click
      const e = Math.ceil(p + 0.6), base = { pillars: [{ a: cur.a, b: e, h, ud: u }] }, pr = n0.concat([+p.toFixed(3)]), it = [];
      let uC = u, tPrev = p; const orbYs = [];
      for (const L of spec) {
        const fr = run(render({ pillars: base.pillars, items: it }, e), pr), path = fr.path.filter(q => q[0] > tPrev + 1.1);
        if (!path.length) return null;
        const gap = (d >= 1.1 ? 1.15 : 1.3) + R() * (d >= 1.1 ? 0.6 : 0.9), at = path.find(q => q[0] >= tPrev + gap); if (!at) return null;
        const t = +at[0].toFixed(3), c = Math.floor(t + (L === "G" ? 0.5 : 0)), r = Math.round(at[1]); if (r < 2 || r > H - 3) return null;
        if (it.some(q => Math.abs(q[0] - c) < 2 && Math.abs(q[1] - r) < 2)) return null;
        if (L !== "G" && Math.abs(loc(at[1], u) - (h + 1)) < AIR) return null;   // an orb clearly in the air, not at the floor's height
        if (L !== "G") orbYs.push(at[1]);
        if (L === "G") { for (const dr of [-1, 0, 1]) it.push([c, r + dr, uC ? "N" : "G"]); uC = !uC; }
        else { it.push([c, r, L]); pr.push(t); if (L === "B" || L === "E") uC = !uC; }
        tPrev = t; }
      const fly = run(render({ pillars: base.pillars, items: it }, e), pr), path = after(fly, tPrev, uC); if (path.length < 4) return null;
      let top = -1e9, ti = 0; path.forEach((q, i) => { if (q[1] > top) { top = q[1]; ti = i; } });
      const flipped = uC !== u;
      for (const K of [2, 1, 3, 0, 4, -1, -2, -3]) { const hl = flipped ? Math.round(path[0][1]) - K - 1 : h + K - 1; if (hl < 0 || hl > HMAX || hl + 1 > top - 0.3 || orbYs.some(y => Math.abs(loc(y, uC) - (hl + 1)) < AIR_LAND)) continue;
        const down = path.slice(ti).find(q => q[1] <= hl + 1.6), upAt = path.find(q => q[1] >= hl + 1.4); if (!down || !upAt) continue;
        for (const s2 of [Math.floor(down[0]) - 1, Math.floor(down[0]), Math.floor(down[0]) - 2, Math.floor(down[0]) + 1]) { if (s2 < Math.max(e + 1, Math.ceil(upAt[0]) + 1, Math.ceil(tPrev) + 1)) continue;
          const nw = { a: s2, b: s2 + 6, h: hl, ud: uC }, ex = { pillars: base.pillars.concat([nw]), items: it, side: sideFor(e, s2, "b") };
          const ok = check(ex, pr, s2 + 2, s2 - 1, hl, uC); if (!ok) continue;
          return { pillar: { a: s2, h: hl, ud: uC }, edge: e, items: it, presses: pr, land: ok.L, h: hl, newUd: uC, k: K, gap: [e, s2], flipSide: true, chain: spec }; } }
      return null; }
    // a gravity portal on the way: the jump over a pit goes through it (G up, N back); no press of its own
    // GRAVITY PORTALS IN EVERY GROUND MODE (Evgeni 2026-12-21 on Hellgate v24: "a bit more reverse portals and back during all game
    // modes"; the ball, spider and robot had none): beside the cube's jump through one,
    //   back -- the ball's swipe turned back in the air: the click sends it up, the portal down again onto the next floor
    //   drop -- it rolls off the edge, falls through the portal and lands on the other side, no click (a no-click path element,
    //   added after a swipe, never in a click's place)
    // A PORTAL NEVER STANDS IN FOR A CLICK (g216, Evgeni 2026-12-22 on Hellgate 1:34 v25's spider at 47.6 s: "too many portals that
    // just replace a click. it doesnt have to replace the click"): a click's place in the rhythm only takes the ways that have a
    // click of their own (jump, back); the drop is ADDED to a swipe that is there anyway ("portalAdd" below: click over, a short
    // surface, roll off its end through the portal, and the next click comes after it), at most cnt.portal of them a piece
    if (a === "portalAdd") return gravPortal("drop");
    if (a === "portal") return M === "spider" ? null : gravPortal(M === "ball" ? "back" : "jump");
    function gravPortal(v) { const e = Math.ceil(p + (v === "drop" ? 0 : 0.6)), uN = v === "back" ? u : !u, ch = uN ? "G" : "N"; if (v === "drop" && e <= (land || 0) + 1.2) return null;
      const p1 = +p.toFixed(3), pr = v === "drop" ? n0 : n0.concat([p1]), base = { pillars: [{ a: cur.a, b: e, h, ud: u }] }, free = run(render(base, e), pr), fp = after(free, v === "drop" ? e : p1, u);
      // where the portal stands: the jump's apex; the swipe 2.4+ rows on its way; the fall 1.3 rows under the edge
      let ap = null; if (v === "jump") { ap = fp[0]; for (const q of fp) if (q[1] > ap[1]) ap = q; } else ap = fp.find(q => v === "back" ? q[1] >= h + 3.4 : q[1] <= h - 0.3);
      if (!ap) return null; const pc = Math.round(ap[0]), pr0 = Math.round(act(ap[1], u)), it = [-1, 0, 1].map(dr => [pc, pr0 + dr, ch]); if (pr0 < 2 || pr0 > H - 3) return null;
      const fly = run(render({ pillars: base.pillars, items: it }, e), pr), path = after(fly, pc, uN); if (path.length < 4) return null;
      const lu = loc(ap[1], uN);
      for (const K of [2, 3, 1, 4]) { const hl = Math.round(lu) - K - 1; if (hl < 0 || hl > HMAX) continue; let top = 0; path.forEach((q, i) => { if (q[1] > path[top][1]) top = i; });
        const down = path.slice(v === "jump" ? 0 : top).find(q => q[1] <= hl + 1.6); if (!down) continue;
        for (const s of [Math.floor(down[0]) - 1, Math.floor(down[0]), Math.floor(down[0]) + 1]) { if (s <= pc) continue;
          const nw = { a: s, b: s + 6, h: hl, ud: uN }, ex = { pillars: base.pillars.concat([nw]), items: it, side: sideFor(e, s, "b") };
          const ok = check(ex, pr, s + 2, s - 1, hl, uN); if (!ok) continue;
          // (a drop adds no press, so check() moved none: the swipe before it must keep its window through the portal too)
          if (v === "drop" && pr.length) { const map = render(ex, s + 3), i = pr.length - 1; if ([-DL, DL].some(dl => { const q = pr.slice(); q[i] = Array.isArray(q[i]) ? q[i].map(t => +(t + dl).toFixed(3)) : +(q[i] + dl).toFixed(3); const r = run(map, q); return !alive(r, s + 2) || landed(r, s - 1, hl, uN) == null; })) continue; }
          return Object.assign({ pillar: { a: s, h: hl, ud: uN }, edge: e, items: it, land: ok.L, h: hl, newUd: uN, k: K, gap: [e, s], flipSide: true, via: v }, v === "drop" ? {} : { presses: pr }); } }
      return null; }
    return null;
  }
  // a walk-off a row or two down between two clicks (no click)
  function fall(e) { let K = ROLLS ? R.pick([1, 2, 2]) : R.pick([1, 1, 2]); if (ROLLS) K = Math.min(K, h); if (K < 1 || h - K < 0) return null;
    for (const s of [e + 1, e + 2, e]) { const nw = { a: s, b: s + 6, h: h - K, ud: ud }, ex = { pillars: [{ a: cur.a, b: e, h, ud }, nw] };
      const map = render(ex, s + 6), res = run(map, presses); if (!alive(res, s + 2)) continue; const L = landed(res, e - 1, h - K, ud); if (L == null || !graceOk(map)) continue;
      return { pillar: { a: s, h: h - K, ud }, edge: e, land: L, h: h - K, gap: [e, s] }; }
    return null; }
  // A PAD HOP BETWEEN TWO CLICKS (2026-12-23, no click): a real ball / spider is in the air or on its way 65-80% of the time, ours
  // rolled level for half of it, and drops alone ran out of height to fall from. A pad on the platform's last cell throws the
  // player over a pit onto the next platform, a row or two higher, level or lower; higher makes room for the next drop. Yellow
  // (~6 columns of air) where the gap has room, else pink (~4). The last click moved by its window must still make it.
  // design.pads = the chance where there is room (default PADS), 0 = none
  function hop(till) { const n = presses.length; if (!n) return null;
    for (const [ch, need] of R.chance(0.6) ? [["J", 7.6], ["k", 5.6]] : [["k", 5.6], ["J", 7.6]]) {
      const pc = Math.ceil(land + 0.35 + delta()), e = pc + 1; if (pc + need > till) continue;
      const it = [[pc, act(h + 1, ud), mir(ch, ud)]], base = { pillars: [{ a: cur.a, b: e, h, ud }], items: it }, path = after(run(render(base, e), presses), pc, ud);
      let top = 0; path.forEach((q, i) => { if (q[1] > path[top][1]) top = i; }); if (!path.length || path[top][1] < h + 2) continue;
      for (const K of shuffle(h <= 1 ? [1, 1, 2, 0] : h >= HMAX - 1 ? [0, -1, -2] : [1, 0, -1, 2])) { const hl = h + K; if (hl < 0 || hl > HMAX || hl + 1 > path[top][1] - 0.4) continue;
        const down = path.slice(top).find(q => q[1] <= hl + 1.6); if (!down) continue;
        for (const s2 of [Math.floor(down[0]) - 1, Math.floor(down[0]), Math.floor(down[0]) - 2]) { if (s2 < e + 1) continue;
          const ex = { pillars: base.pillars.concat([{ a: s2, b: s2 + 7, h: hl, ud }]), items: it }, map = render(ex, s2 + 7);
          const lands = pr => { const r = run(map, pr); return alive(r, s2 + 4) ? landed(r, s2 - 1, hl, ud) : null; }, L = lands(presses);
          if (L == null || !graceOk(map)) continue;
          if ([-delta(), delta()].some(dl => { const q = presses.slice(), i = n - 1; q[i] = Array.isArray(q[i]) ? q[i].map(t => +(t + dl).toFixed(3)) : +(q[i] + dl).toFixed(3); return lands(q) == null; })) continue;
          return { pillar: { a: s2, h: hl, ud }, edge: e, items: it, land: L, h: hl, k: K, gap: [e, s2] }; } } }
    return null; }
  function commit(pl, a) {
    if (pl.edge != null) { pillars.push(Object.assign({}, cur, { b: pl.edge })); cur = Object.assign({ b: null }, pl.pillar); }
    if (pl.gap) for (let c = pl.gap[0]; c < Math.min(W, pl.gap[1]); c++) side[c] = pl.flipSide ? "b" : ud ? "u" : "n";
    if (pl.items) items.push(...pl.items);
    if (pl.presses) presses.splice(0, presses.length, ...pl.presses);
    if (pl.newUd != null && pl.newUd !== ud) { for (let c = Math.max(0, pl.gap ? pl.gap[1] : 0); c < W; c++) side[c] = pl.newUd ? "u" : "n"; }
    ud = pl.newUd ?? ud; h = pl.h; land = pl.land;
    actions.push(Object.assign({ a, at: +(pl.presses ? ps(pl.presses[pl.presses.length - 1]) : pl.land).toFixed(2), h, ud, seg }, pl.k != null ? { k: pl.k } : {}, pl.n ? { n: pl.n } : {}, pl.chain ? { chain: pl.chain } : {}, pl.dash ? { dash: pl.dash } : {}, pl.buffer != null ? { buffer: pl.buffer, aimMs: pl.aimMs, blocks: pl.blocks } : {}));
    steps.push({ a, at: actions[actions.length - 1].at, map: render({}, null, Math.min(W, Math.ceil(land) + 2)), presses: presses.slice() });
  }

  // V2 PRICE (2026-12-09, Evgeni: "the difficulty should be accounted from the start"): after each placed action the piece so far is
  // run in the real physics and the presses it can change are priced by lib/difficulty.js ITSELF -- the human window (lib/windows
  // definition: early taps held into the contact, a correction search after a shift, a tight press's neighbourhood, the press before
  // it free to move), then scoreV2's own per-press cost (slip, timing / MODE_K / REV_K / FLIP_DIST, gravity, settle, react, route
  // bugs under 17 ms). The earlier cheap window (the press moved, the rest fixed, alive only) read 0.1x .. 50x off v2 (an early
  // press that JUMPS instead of taking its orb lived, v2 calls it missed; no slips; ln not log10). Re-priced each time: the new
  // presses and every press whose look-ahead reaches the new geometry (REACH ticks), since a later saw can narrow an earlier window.
  const DF = (() => { try { return require("../lib/difficulty.js"); } catch (e) { return null; } })();
  const PRICE = [], WINS = [], REACH = DF ? DF.DIFF.MAX_SHIFT + 2 * DF.DIFF.HORIZON : 0;
  function measure(n0, from) { if (!STRAIN_ON() || !presses.length || !DF) return; const tM = Date.now();
    const map = render({}, Math.ceil(land) + 1), r = PR.replay({ map, mode: M, presses: clockOf(presses), speedName: SPN }, P, { raw: true, every: 8 });
    if (!r.world) return;
    const ev = []; for (const e of r.events) if (typeof e === "number") ev.push({ tick: e, type: "press" }, { tick: e + 1, type: "release" }); else ev.push(e);
    ev.sort((p, q) => p.tick - q.tick || (p.type === "release" ? -1 : 1));
    const pt = ev.filter(e => e.type === "press").map(e => e.tick); if (pt.length !== presses.length) return;
    const t0 = r.events.T0 != null ? r.events.T0 : pt[0], tFrom = from == null ? 0 : pt[0] + (from - ps(presses[0])) * 30 / (311.58 / 240) - REACH;
    const redo = pt.map((t, i) => i >= n0 || t >= tFrom || PRICE[i] == null);
    let d; try { d = DF.difficulty(r.world, { events: ev }, { route: false, ticks: pt.filter((t, i) => redo[i]).concat(ev.filter(e => e.type === "release").map(e => e.tick)) }); } catch (e) { STRAIN.err = String(e.message).slice(0, 80); return; }
    for (let i = 0; i < pt.length; i++) if (redo[i]) { PRICE[i] = 0; WINS[i] = null; }
    for (const a of d.actions) { if (a.v2 == null) continue; let i = pt.length - 1; while (i > 0 && pt[i] > a.tick) i--; if (redo[i]) { PRICE[i] += a.v2; if (a.type !== "release" ? pt[i] === a.tick : M === "robot") WINS[i] = Math.min(WINS[i] ?? Infinity, a.ms); } }
    if (process.env.STRAINDBG) console.error('M', n0, from && from.toFixed(2), 'land', land.toFixed(2), 'redo', redo.map(b=>b?1:0).join(''), PRICE.map(c=>(c||0).toFixed(3)).join(' '), '| wins', d.actions.map(a=>a.type[0]+Math.round(a.ms)).join(' '));
    STRAIN.cost = PRICE.reduce((s, c) => s + (c || 0), 0); STRAIN.wins = d.actions.map(a => Math.round(a.ms));
    // the time base from the piece's start (2026-12-10): from its first click the price read ~1.35x v2 (v2 prices the whole mode
    // stretch), so the steering let off at ~0.7x the target
    if (STRAIN.t0 == null) STRAIN.t0 = DS.strainFrom != null ? DS.strainFrom : 0;
    STRAIN.ms += Date.now() - tM; }
  // NO DIFFICULTY SPIKES (2026-12-23; Evgeni 10:29 "coherent ... no annoying difficulty spikes"): one 100 ms flip among 300 ms ones made
  // a Normal ball cost three times its tier. A click whose own or an earlier press's human window comes out under SPIKEW x the tier's
  // window is taken back and the next action tried there, up to 5 times a landing. design.spikeCap = the share (0 = off)
  const SPIKEW = DS.spikeCap != null ? +DS.spikeCap : 0.7;
  const snap = () => ({ p: pillars.slice(), i: items.slice(), s: side.slice(), pr: presses.slice(), a: actions.slice(), st: steps.slice(), c: PRICE.slice(), w: WINS.slice(), cur, ud, h, land, cost: STRAIN.cost, t0: STRAIN.t0 });
  const restore = q => { const set = (A, B) => { A.length = 0; for (const v of B) A.push(v); };
    set(pillars, q.p); set(items, q.i); set(side, q.s); set(presses, q.pr); set(actions, q.a); set(steps, q.st); set(PRICE, q.c); set(WINS, q.w);
    cur = q.cur; ud = q.ud; h = q.h; land = q.land; STRAIN.cost = q.cost; STRAIN.t0 = q.t0; };
  // (a robot's letting go is timed too: 67-96 ms releases made a Harder robot 1.7 x its tier; never under 85 ms below Insane)
  const SPIKELIM = () => M === "robot" ? Math.max(SPIKEW * winMs(), SPIKEW > 0 && KD() < 1.2 ? (KD() < 0.7 - 1e-9 ? Math.max(85, (RCALM() ? 0.75 : 0.9) * LOWMS()) : 85) : 0) : SPIKEW * winMs();
  // and under Hard no click costs more than half of what the whole piece may (2026-12-24, g277: a two-and-a-half spike jump is fair at
  // Normal, the same jump upside down or cut short by the drop after it was most of the piece)
  const dear = c0 => { const r = KD() < 0.7 - 1e-9 && (M === "cube" || M === "robot") ? tgtRate() : null; if (!r) return false; const cap = 0.5 * r * W / CPS0; return PRICE.some((c, i) => c > cap && !(c0[i] > cap)); };
  const spiky = (w0, c0) => { if (c0 && dear(c0)) return true; const lim = SPIKELIM(); return WINS.some((w, i) => w != null && w < lim && !(w0[i] != null && w0[i] < lim)); };
  // a move with no click (a drop, a pad hop) taken back when it narrows the click before it
  const commitSafe = (pl, a) => { if (!(SPIKEW > 0) || !STRAIN_ON()) { commit(pl, a); return true; } const b = snap(); commit(pl, a); measure(presses.length, b.land);
    if (!spiky(b.w, b.c)) return true; restore(b); return false; };
  let undoAt = null, undoN = 0;
  const TRIES = {}, GOT = {}; let udFrom = 0, runN = 0, last = null, lastPl = null, x = beatCol(4 + R() * 1.5, 3.2), flips = 0;
  const segAt = [];
  xNow = () => x;
  // PLAY UP TO THE PIECE'S EDGES (g217, Evgeni 2026-12-22 on Hellgate 1:34 v25: "too big breaks in these transitions"; a 2x spider had
  // 1.15-1.23 s with no click after its portal and 0.7-0.9 s before the next one, 2.4-2.7 s across a join). The end: a spider is
  // on its new surface at the click and a ball a moment later, so they are clicked up to ENDC columns from the way out (a jump needs
  // 9), and the last flip up leaves room for the one back. The start: at 2x no ceiling lower than the entry roof may face a held
  // press for 0.85 s, which left nothing to click -- so the first click IS the flip up to that entry roof, a spike under it
  const ENDC = M === "spider" ? 5 : M === "ball" ? 7 : 9, UPC = M === "spider" || M === "ball" ? Math.min(16, Math.ceil(ENDC + 2 + gapS() * CPS)) : 16;
  if (ENTRY && EW > (M === "spider" ? 3 : 6) && DS.entrySwipe !== false) { let pl = null; const L0 = landed(run(render({ pillars: [Object.assign({}, cur, { b: 14 })] }, 14), []), -2, h, false), pA = Math.max(2.5, L0 != null ? L0 + delta() + 0.15 : 99);
    const AT = [...new Set([beatCol(pA, pA), beatCol(beatCol(pA, pA) + 1, pA)])].filter(q => q < EW + 1); for (let p = pA; p < EW + 2; p += 0.5) AT.push(p);   // on a beat first
    for (const p of AT) { for (let k = 1; k <= HMAX + 8 && !pl; k++) { const q = attempt("swipe", p, { k, full: true }); if (q && q.h === 0) pl = q; } if (pl) break; }
    if (pl) { udFrom = pl.presses[0]; commit(pl, "swipe"); measure(0, 0); flips++; last = "swipe"; lastPl = pl; const S0 = stOf(); S0.n.swipe = (S0.n.swipe || 0) + 1; x = onBeat(Math.max(pe(presses[0]) + gapS() * CPS, land + 0.9), land + 0.7); } }
  // CHANGES INSIDE THE SECTION (2026-12-23, knowledge/levels/play_flow.md point 1: newer levels change gravity, size or speed ~3 times
  // in 10 s of one mode, the mains 1.4 times, ours only gravity): a stretch as the MINI player, a stretch at ANOTHER SPEED. Each
  // change is a no-click portal on the surface the player has just landed on, on a beat, and turns back before the piece ends (the
  // way out is the way in, as the joins expect). Built to the grace rule (tools/transitions.js): let go, held 0.5 s (a ball / spider
  // 0.75 s) or tapped in the first 0.3 s it lives, so the next click waits ~0.6 s; a ball / spider gets a plain slab facing the
  // portal, where a held press takes it. design.size / design.speedIn = how many such stretches (default: one mini stretch from Hard
  // up in a piece of 6 s+, no speed stretch); design.speedTo = the speed's name (default the next one up; at 3x, 2x)
  // LONG STRETCHES (Evgeni 2026-12-23 on the full Hellgate: "the switch up between speeds and mini games ... is too short ... there are
  // mini game sections with like one click. They could even continue between sections"; "2 clicks and then switch"): one change in a
  // piece by default, on for MINS seconds and MINC clicks at least (design.stretch = [s, clicks]), a piece with no room for that has
  // none. design.speedStay = the faster stretch runs to the piece's end and on into the next section (typebuild: which has that speed)
  const [MINS, MINC] = DS.stretch || [4.2, 5], STAY = !!DS.speedStay; let chClicks = 0; const STRETCH = [];
  let CH = [], chOn = null;
  { const span = (W - ENDC - 4) / CPS0, nV = M === "ufo" ? 0 : +(DS.speedIn || 0), nS = M === "ufo" ? 0 : DS.size != null ? +DS.size : KD() >= 0.6 && !nV && span >= MINS + 2.6 ? 1 : 0;
    let L = []; for (let i = 0; i < Math.max(nS, nV); i++) { if (i < nS) L.push("size"); if (i < nV) L.push("speed"); } if (L.length > 1 && R.chance(0.5)) L.reverse();
    L = L.slice(0, Math.max(L.length ? 1 : 0, Math.floor(span / (MINS + 1.6)))); const w = (W - ENDC - 4) / Math.max(1, L.length);
    if (o.noStretch) L = L.filter(k => !o.noStretch[k]);
    // k = the change, from = the column it is due at, len = the stretch's length (columns of the piece's own speed: MINS and up)
    L.forEach((k, i) => CH.push({ k, from: i ? 4 + w * (i + 0.08) : 4 + w * (0.08 + 0.17 * R()), len: Math.max((MINS + 0.5) * CPS0, w * (0.55 + 0.2 * R())) })); 
    // design.speedAt = where along the piece (0..1) the faster stretch starts: the loud part of its music (typebuild)
    // (the other stretch goes to the longer side of it, or out when neither has room: before, the mini one ate the music's place)
    if (DS.speedAt != null || STAY) { const q = CH.find(c => c.k === "speed"), z = CH.find(c => c.k === "size"), need = (MINS + 0.5) * CPS0; if (q) {
      q.from = Math.max(4, Math.min(DS.speedAt != null ? +DS.speedAt * W : W * 0.5, W - ENDC - (STAY ? 0 : 2.4 * CPS0) - need)); q.len = STAY ? W : Math.max(need, W - ENDC - q.from - 2.4 * CPS0);
      if (z) { z.from = 4; z.len = q.from - 4 - 1.2 * CPS0; if (z.len < need) CH = CH.filter(c => c !== z); }
      CH.sort((a, b) => a.from - b.from); } } }
  const UPSP = { "0.5x": "1x", "1x": "2x", "2x": "3x", "3x": "2x" }, SPL = { "0.5x": "0", "1x": "1", "2x": "2", "3x": "3" };
  function change(kind, back, force) { const n = presses.length, sp = back ? SPN : SPB[DS.speedTo] && DS.speedTo !== SPN ? DS.speedTo : UPSP[SPN], cps1 = kind === "speed" ? CPS0 * SPB[sp] / SPB[SPN] : CPS;
    const ch = kind === "size" ? (back ? "S" : "I") : SPL[sp], mini1 = kind === "size" ? !back : MINI, room = 0.62 * cps1;
    const seen = new Set(); for (const w of [0.7, 1.3, 2, 2.8, 3.6, 4.4]) { const pc = Math.round(beatCol(land + w, land + 0.5)); if (seen.has(pc) || pc < land + 0.45 || pc > land + 4.5) continue; seen.add(pc);
      if (!force && pc + room > W - ENDC + 2 || pc + 2 > W) continue;
      const end = Math.min(W, pc + Math.ceil(0.95 * cps1) + 1), slab = ROLLS ? [{ a: pc - 1, b: pc + Math.ceil(0.85 * cps1), h: 0, ud: !ud }] : [], it = [[pc, act(h + 2, ud), ch]];
      if (items.some(q => Math.abs(q[0] - pc) < 1.5 && Math.abs(q[1] - act(h + 2, ud)) < 4)) continue;
      const map = render({ pillars: [Object.assign({}, cur, { b: end })].concat(slab), items: it }, end), was = MINI, seg0 = SPANS.length;
      // the plan and its last press a window early / late are down before the portal, and it is taken
      MINI = was || mini1; const cL = pc - (kind === "speed" ? { "0": 17, "1": 16.5, "2": 25.5, "3": 32.5 }[ch] / 30 : 0) + (was ? 0.2 : 0), til = pc + room - 0.2;
      if (kind === "speed") SPANS.push([cL, tau(cL), SPB[sp] / SPB[SPN]]);
      const lives = q => { const r = run(map, q); return alive(r, Math.min(til, end - 0.5)); };
      let why = "plan"; let ok = lives(presses); const DL = delta(); if (ok) why = "early/late";
      if (ok && n) for (const dl of [-DL, DL]) { const q = presses.slice(); q[n - 1] = Array.isArray(q[n - 1]) ? q[n - 1].map(t => +(t + dl).toFixed(3)) : +(q[n - 1] + dl).toFixed(3); const r = run(map, q), l = landed(r, ps(presses[n - 1]) + 0.3, h, ud); if (!alive(r, Math.min(til, end - 0.5)) || l == null || l > cL - 0.1) { ok = !!force; break; } }
      if (ok && kind === "size") { why = "grace"; GRACE.push({ a: pc, tests: graceTests(pc, cps1, presses.slice()) }); ok = graceOk(map) || force === 2; if (!ok) GRACE.pop(); }
      if (!ok) { if (process.env.STEPDBG) console.error("no " + kind + (back ? " back" : ""), M, "at", pc, "land", land.toFixed(1), why); MINI = was; SPANS.length = seg0; continue; }
      pillars.push(...slab); MINI = mini1; if (kind === "speed") { CPS = cps1; SPN_NOW = sp; }
      commit({ items: it, land: pc + room - 0.7, h }, kind); actions[actions.length - 1].at = pc; actions[actions.length - 1].to = kind === "size" ? (mini1 ? "mini" : "normal") : sp; return true; }
    return false; }
  // after an action landed: the next change when its time has come (the first try fails -> after the next action)
  const chEnd = () => STRETCH.push({ k: chOn.k, secs: +((tau(land) - tau(chOn.at)) / CPS0).toFixed(1), clicks: presses.length - chClicks });
  const changeStep = () => { if (chOn) { if (land >= chOn.till - 0.5 * CPS && (presses.length - chClicks >= MINC || land > W - ENDC - (ROLLS ? 3.7 : 2.4) * CPS0) && change(chOn.k, true)) { chEnd(); chOn = null; last = null; lastPl = null; } return; }
    const c = CH[0], stay = STAY && c && c.k === "speed"; if (!c || land < c.from) return; const left = W - ENDC - land; 
    // (one that runs on into the next section may start late: 2 s of it here are enough. It was given up under 3.8 s left, so the same
    // piece asked a few columns wider came out with or without it, 1 s apart in time, and the join after it never settled)
    if (left < (stay ? MINS * 0.48 : MINS * 0.9 + (ROLLS ? 2.7 : 2.2)) * CPS0) { CH = []; return; }
    if (change(c.k, false)) { chOn = CH.shift(); chOn.stay = stay; chOn.at = land; chClicks = presses.length; chOn.till = stay ? Infinity : land + Math.max(MINS * CPS0, Math.min(chOn.len - 0.5 * CPS0, left - (ROLLS ? 3.7 : 2.8) * CPS0));   /* back early enough for a click after it: else 1.4 s of nothing before the join */ last = null; lastPl = null; } };
  const UDMIN = DS.udMin != null ? +DS.udMin : 4, UDGAP = 5; let udClicks = 0, udBack = -99, portAt = -99;
  const S0scripted = () => { const s = stOf(); return !!(s.q.length || DS.motif || DS.counts && Object.keys(DS.counts).some(k => GRAV_ACTS.has(k)) || DS.grav >= 1); };
  // A PATTERN THAT COMES BACK WITH ITS MUSIC (Evgeni 2026-12-23: "small repetitions ... similar gameplays reappears", an effect "repeating
  // in music also reappears in the gameplay"): design.phrases = [{from, to, id}], the bars of the piece's music in seconds, the same
  // id = the same bar again (tools/songrepeat.js). What was played in a bar -- each action, its shape, its place in the bar -- is kept;
  // when the bar comes back so does the play, on the same beats, a click that does not fit there drawn as usual. design.bank = {id: [...]}
  // the bars an earlier section of this mode played (z.motifs); design.phraseMax = the times a bar is played again in one piece (2)
  const PH = (DS.phrases || []).map(p => Object.assign({}, p, { a: p.from * CPS0, b: p.to * CPS0 })), BANK = Object.assign({}, DS.bank || {}), MINE = {}, PLAYED = {}, REPSHAPE = ["pat", "n", "k", "chain"]; let phNow = null, phQ = [], phHit = 0, phWant = 0;
  const fullBar = p => BANK[p.id].length >= Math.max(2, (p.to - p.from) * 1.15);   // (a bar of one or two clicks is not a pattern worth bringing back)
  const phraseAt = c => { const t = tau(c), p = PH.find(q => t >= q.a - 0.5 && t < q.b - 0.5) || null; if (p === phNow) return; phNow = p; phQ = [];
    if (p && BANK[p.id] && fullBar(p) && (PLAYED[p.id] || 0) < (DS.phraseMax ?? 2)) { PLAYED[p.id] = (PLAYED[p.id] || 0) + 1; phQ = BANK[p.id].map(e => Object.assign({}, e)); p.back = true; } };
  const phraseKeep = (a, at, pl) => { if (!phNow || phNow.back) return; const e = { a, at: +((tau(at) - phNow.a) / CPS0).toFixed(3) }; for (const k of REPSHAPE) if (pl[k] != null) e[k] = pl[k]; (MINE[phNow.id] = MINE[phNow.id] || []).push(e); if (!BANK[phNow.id] || !fullBar(phNow) || BANK[phNow.id] === MINE[phNow.id]) BANK[phNow.id] = MINE[phNow.id]; };
  // the next click of a bar that came back: where it was in the bar, when that is still ahead (at most 1.2 s off)
  const phraseX = x0 => { if (!PH.length) return x0; phraseAt(x0); while (phQ.length) { const c = untau(phNow.a + phQ[0].at * CPS0); if (c < land + 0.7 || c < x0 - 1.2 * CPS) { phQ.shift(); continue; } if (c > x0 + 1.2 * CPS || c >= W - ENDC) return x0; return beatCol(c, land + 0.7); } return x0; };
  let backX = null, endN = 0, backOff = 3.7;   // a spider piece's last click, planned up to its end (A SPIDER THAT CLICKS TO ITS END below)
  let restAt = null;   // the landing whose click was moved up already (a click that can't be placed there goes on a column at a time)
  while (x < W - (backX != null && ud ? backOff - 0.1 : ENDC) - (chOn && !chOn.stay ? 0.75 * CPS : 0)) {   // (changed: room for the way back)
    x = phraseX(x); setAt(x); segAt.push(seg);
    const grav = () => DS.grav != null ? DS.grav : GRAV(KD()), wOf = a => (DS.menu && DS.menu[a] != null ? DS.menu[a] : a === "gap" ? 0 : 1) * (a === "spike" && SPIKE_UP() ? 2.5 : 1) * (dashy(a) ? DASHDOWN : 1);
    // UNDER TARGET, THE FITTED SPIKE JUMP WEIGHS MORE (2026-12-10): from harder up a cube / robot piece below its v2 target draws the
    // spike jump 2.5x as often -- its run is sized to the tier's window (spikeTable); steps, orbs and dashes mostly come out free
    // under v2 at 2x / 3x (a step-up 254 ms, a buffered orb 213 ms). design.spikeUp: false = off
    // the way out is upright: upside down near the end, only flips back
    const late = ud && x > W - 22; x0late = late;
    // LESS FLAT ROLLING (2026-12-23): a real ball / spider is level 20-35% of the time with 2.7-3 moves a second for ~1.5 clicks, so
    // half its moves come with no click: it drops off ledges, on the roof as on the floor. A ball / spider here drops nearly every
    // time there is room, twice in a long gap, either way up (ours: level 60-80%). design.fall = the chance, all modes
    // (none before the first click: a drop there put a spider's first click a beat later, 0.76-1 s after its portal: "those joins ... cost
    // a lot of clicks", Evgeni 2026-12-23)
    // (a pad hop first where the gap has room for one: it lands higher, which gives the next drop its height; and the click comes
    // soon after the last landing instead of a roll up to its place)
    for (let k = 0; k < (!presses.length && DS.fall == null ? 0 : ROLLS ? 3 : 1); k++) { const calm = 1 - 0.75 * busyAt(x); let f = null, a = "fall";
      if (ROLLS && x - land > 6.2 && R.chance(DS.pads != null ? DS.pads : PADS * calm)) { f = hop(x - 0.6); a = "pad"; }
      if (!f) { a = "fall"; if (!((ROLLS || !late && !ud) && R.chance(DS.fall != null ? DS.fall : (ROLLS ? 0.95 : mixd(FALL[0], FALL[1])) * calm) && x - land > (ROLLS ? 2.6 : 4))) break;
        const e = Math.ceil(land + (ROLLS ? 0.4 + R() * 0.8 : 1.5 + R() * Math.max(0, x - land - 3.5))); if (e < x - (ROLLS ? 1.2 : 2)) f = fall(e); }
      if (!f || !commitSafe(f, a)) break; if (x - land < 1.2) x = onBeat(land + 1.2, land + 1); }
    if (ROLLS && DS.rest !== false && land !== restAt && x - land > REST) { restAt = land; const q = beatCol(land + 1, land + 0.8); x = Math.min(x, DS.beat == null || q - land <= REST ? q : land + 1 + R() * 0.6); }
    let names = Object.keys(MN).filter(a => !(late && !GRAV_ACTS.has(a) && a !== "swipe"));
    // NOT THERE AND BACK (Evgeni 2026-12-23: "moving back and forth, gravity portals are just really annoying"): a cube / robot turned
    // upside down stays so for UDMIN clicks at least and turns once in UDGAP seconds; a ball / spider meets a gravity portal once in
    // UDGAP seconds. A design that counts, scripts or asks for them (counts, script, motif, grav 1+) keeps its own say. design.udMin = 0: off
    if (UDMIN && !S0scripted()) { if (!ROLLS) { if (ud && presses.length - udClicks < UDMIN && x < W - 24) names = names.filter(a => !GRAV_ACTS.has(a) && a !== "swipe");
      if (!ud && (x < udBack + UDGAP * CPS || x > W - ENDC - (UDMIN * gapS() + 1.8) * CPS)) names = names.filter(a => !GRAV_ACTS.has(a)); }
      else if (x < portAt + UDGAP * CPS) names = names.filter(a => a !== "portal"); }
    if (!ud && x > W - 24) names = names.filter(a => !GRAV_ACTS.has(a) && !(a === "swipe" && x > W - (endN === 2 ? backOff + (M === "ball" ? 0.4 : 0.25) * CPS : UPC)));   // no flip with no room to come back
    if (endN && names.includes("swipe")) names = ["swipe"];   // a spider's last two clicks: there and back, on their places
    // the order to try them: a repeat of the last first (a motif), else drawn by weight (the last one weighted down)
    const S = stOf(), cnt = DS.counts || {}, mot = DS.motif, runMax = mot ? mot[1] : 3;
    let phRep = null;
    let repFirst = mot ? true : false; const order = [], roomN = Math.max(1, (Math.min(S.end, W - ENDC) - x) / Math.max(1.5, gapS() * CPS));
    // a count falling behind (what is left needs most of the clicks left) goes first, waiting a column when it can't be placed
    const due = Object.keys(cnt).find(k => names.includes(k) && cnt[k] - (S.n[k] || 0) > 0 && (cnt[k] - (S.n[k] || 0)) / roomN > 0.4);
    if (S.q.length && names.includes(S.q[0].split(":")[0])) order.push(S.q[0]);   // the script first
    else if (phQ.length && names.includes(phQ[0].a)) { order.push(phQ[0].a, phQ[0].a); phRep = phQ[0]; phWant++; }   // the bar's music is back: so is its play (its shape first, then the same action as it fits)
    else if (due) order.push(due);
    else if (M !== "cube" && last === "swipe" && R.chance(DS.repeat != null ? DS.repeat : REPEAT)) { order.push(last); repFirst = true; }
    else if (mot && last && names.includes(last) && runN < S.runWant && !(GRAV_ACTS.has(last) && cnt[last] == null)) order.push(last);   // the motif's run goes on
    else if (!mot && last && names.includes(last) && !GRAV_ACTS.has(last) && R.chance(DS.repeat != null ? DS.repeat : REPEAT)) order.push(last);
    // counts: short of n -> weighted up by how many are left for the room left; n reached -> never (a flip back while upside down stays)
    const room = Math.max(1, (Math.min(S.end, W - ENDC) - x) / Math.max(1.5, gapS() * CPS)), cw = a => { if (cnt[a] == null) return 1; const left = cnt[a] - (S.n[a] || 0);
      return left <= 0 ? 0 : Math.max(1, 12 * left / room); };
    // ORB PLAY AS A QUOTA (Evgeni 2026-12-14 on Hellgate v12, g169: "i want some more orb play in sections"; the step pieces placed
    // ~0.02 orb actions per 10 columns while typebuild asks 0.3-0.6 by tier, o.orbs): with o.orbs (orb actions per 10 columns),
    // the orb actions are weighted up while the piece is short of its share for the clicks left; past it they keep the menu's odds.
    // A seed's mix stays random -- only the odds move. o.orbs null = the menu alone (as before)
    const orbLeft = o.orbs != null ? +o.orbs * W / 10 - ORBN : 0, ow = a => orbLeft > 0 && ORB_ACTS.has(a) && !dashy(a) ? Math.max(1, 25 * orbLeft / room) : 1;
    // upside down, the way back (a flip) is weighted up the longer it lasts, so the reversed stretch is a stretch, not the rest
    const back = ud ? 1 + Math.max(0, x - udFrom - 12) / 8 : 1;
    const pool = names.filter(a => !order.includes(a)).map(a => ({ a, w: Math.max(cnt[a] != null && cw(a) > 0 ? 0.4 : 0.001, (DS.grav != null && GRAV_ACTS.has(a) ? Math.max(MN[a][0] + (MN[a][1] - MN[a][0]) * Math.min(1, d), MN[a][1] * 0.6) : MN[a][0] + (MN[a][1] - MN[a][0]) * Math.min(1, d)) * wOf(a)) * cw(a) * ow(a) * (a === last && !mot && a !== "swipe" ? NO_REPEAT : 1) * (GRAV_ACTS.has(a) ? (cnt[a] != null && cw(a) > 0 ? 1 : ud ? Math.max(0.3, grav()) * back : grav()) : 1) }))
      .filter(q => !(q.w <= 0.001 && !(ud && GRAV_ACTS.has(q.a) && M !== "ball" && M !== "spider")));   // (a ball / spider upside down is its normal play: a swipe turns it back)
    while (pool.length) { let t = R() * pool.reduce((s, q) => s + q.w, 0), i = 0; for (; i < pool.length - 1; i++) { t -= pool[i].w; if (t <= 0) break; } order.push(pool.splice(i, 1)[0].a); }
    let done = false, capped = null;
    const motifGo = mot && order.length && order[0] === last && !S.q.length, dueGo = due && order[0] === due && !S.q.length;
    // a motif run at its cap is tried again last when nothing else places (2026-12-10: a harder robot placed 3 spike jumps, then
    // no step / orb fit for the rest of the piece, so it ended with 4 presses)
    const ord2 = order.slice();
    // and when steering asks for tighter than any action can give here, the actions are tried once more without that pull
    // (2026-12-10: a spider at insane+ placed 2 clicks and gave up -- no spider action is two-sided tight)
    EASED = false;
    for (let oi = 0; ; oi++) { if (oi >= ord2.length) { if (capped && !ord2.uncap && !mot) { ord2.push(capped); ord2.uncap = true; }   // (a motif the design asks for stays exact)
        else if (!EASED && DS.easeRetry !== false && steer() > 0 && !S.q.length) { EASED = true; ord2.push(...order); } else break; }
      const a = ord2[oi], scripted = S.q.length && a === S.q[0] && order[0] === a;
      if (a === last && runN >= runMax && !scripted && !(a === "swipe" && !mot) && !ord2.uncap) { capped = a; continue; } const wasE = EASED; if (scripted) EASED = true;   // a scripted action is the designer's: placed as its tier's, not pulled tighter
      const pl = attempt(a, x, phRep && oi === 0 ? phRep : a === last && (repFirst || M === "cube") && order[0] === a ? lastPl : null); EASED = wasE; TRIES[a] = (TRIES[a] || 0) + 1;
      if (!pl) { if (scripted) { if (++S.missed > 8) { S.skipped = (S.skipped || []).concat([S.q.shift()]); S.missed = 0; } else break; } else if (dueGo && a === due) { if (++S.dMiss <= 3) break; S.dMiss = 0; } else if (motifGo && a === last && order[0] === a) { if (++S.mMiss <= 4) break; S.mMiss = 0; } continue; }   // scripted: wait a column, no filler (in a row) GOT[a] = (GOT[a] || 0) + 1;
      const ud0 = ud, nPrev = presses.length, from0 = land, back0 = SPIKEW > 0 && STRAIN_ON() && !scripted && !dueGo && !motifGo ? snap() : null, ab = a.split(":")[0];
      commit(pl, ab); measure(nPrev, Math.min(from0, ps(pl.presses ? pl.presses[nPrev] ?? pl.presses[pl.presses.length - 1] : from0)));
      if (back0 && spiky(back0.w, back0.c)) { if (undoAt !== from0) { undoAt = from0; undoN = 0; } if (undoN < 5) { undoN++; restore(back0); TRIES.spiky = (TRIES.spiky || 0) + 1; continue; } }
      if (phRep && a === phRep.a) phHit++; phraseKeep(ab, ps(pl.presses ? pl.presses[nPrev] ?? x : x), pl);
      if (scripted) { S.q.shift(); S.missed = 0; } S.mMiss = 0; S.dMiss = 0; S.n[ab] = (S.n[ab] || 0) + 1; if (ORB_ACTS.has(ab)) ORBN++;
      runN = ab === last ? runN + 1 : 1; if (runN === 1 && mot) S.runWant = mot[0] + Math.floor(R() * (mot[1] - mot[0] + 1));
      if (pl.newUd && !ud0) { udFrom = x; udClicks = presses.length; } if (ud0 && !ud) udBack = land; if (ab === "portal") portAt = land; if (pl.newUd !== undefined && pl.flipSide) flips++; last = ab; lastPl = pl; done = true;
      if (ab === "swipe" && x < W - 26 && (M === "spider" || M === "ball")) { const want = (cnt.portal != null ? cnt.portal : (DS.menu && DS.menu.portal === 0) || GRAV(KD()) <= 0.3 ? 0 : 1) - (S.n.portal || 0);
        if (want > 0 && !(S.n.portalLast && x - S.n.portalLast < 12) && !(UDMIN && x < portAt + UDGAP * CPS) && R.chance(Math.min(1, 1.6 * want / Math.max(1, roomN - 3)))) for (const w of [1.4, 2.4]) { const q = attempt("portalAdd", land + w, null); TRIES.portalAdd = (TRIES.portalAdd || 0) + 1;
          if (q) { commit(q, "portal"); S.n.portal = (S.n.portal || 0) + 1; S.n.portalLast = portAt = land; flips++; GOT.portalAdd = (GOT.portalAdd || 0) + 1; break; } } }
      break; }
    phQ.shift();   // played, or it does not fit here
    EASED = false; if (done) changeStep();
    const prev = presses.length ? pe(presses[presses.length - 1]) : x;
    x = done ? onBeat(Math.max(prev + gapS() * CPS * (ROLLS && DS.beat == null ? 0.85 : 1) * (st => st > 0 ? 0.8 : st < 0 ? 1.25 : 1)(S.q.length ? 0 : steer()) + loudLean(land), land + 0.9 - 0.5 * busyAt(land)), land + 0.7 - 0.4 * busyAt(land)) : onBeat(x + 1, x + 0.5);
    // a calm piece's next click fell past the last place for one, and it ended with 2-3 s of nothing (easy ball / spider, 2026-12-24): the
    // last click comes as late as it can instead, when that is still a pause after the one before
    const lastX = W - ENDC - 0.5 - (chOn && !chOn.stay ? 0.75 * CPS : 0); if (done && x > lastX && lastX - Math.max(prev, land) > 0.7 * CPS) { x = lastX;
      for (let k = 0; k <= 3; k += 0.5) { const b = beatCol(lastX - k); if (b <= lastX + 0.05 && b - Math.max(prev, land) > 0.6 * CPS) { x = b; break; } } }   // (on the half beat before it, when there is one)
    // A SPIDER THAT CLICKS TO ITS END (2026-12-24, g274: a spider rolled its last 0.6-1.5 s with nothing to click): it leaves
    // upright, so its last click is a flip BACK -- upside down there are 1, 3, 5 clicks left, upright 2, 4, 6 or none. Its last few
    // clicks are spread so that the way back falls at the last place for one, not wherever the pace put it. A ball the same (g277: 1.2-2.2 s of
    // nothing at the end of an Easy one, .5-.6 now), but its last place leaves room for its own flight across: the length of the
    // sweep before, .65 s at most. design.endPace: false = off
    if (done && ROLLS && DS.endPace !== false && !S.q.length) { backOff = M === "ball" ? 1 + Math.max(3.2, Math.min(0.65 * CPS, land - prev)) : 3.7; const lastB = W - backOff, R0 = lastB - prev, g = Math.max(1, x - prev); let n = 0; backX = null; endN = 0; const minG = M === "ball" ? Math.max(0.4 * CPS, 0.55 * g) : Math.min(0.4 * CPS, Math.max(0.27 * CPS, g));
      for (let k = ud ? 1 : 2; k <= 6; k += 2) if ((R0 / k >= minG || k === 1) && (!n || Math.abs(Math.log(R0 / k / g)) < Math.abs(Math.log(R0 / n / g)))) n = k;
      if (n && (R0 / g <= 4.5 || R0 < 1.6 * CPS)) { endN = n < 3 && R0 < 2.2 * CPS ? n : 0; if (endN) restAt = land; x = Math.max(prev + R0 / n, land + 0.7); if (n === 1) { backX = x; const b = beatCol(lastB - 1); if (b <= lastB + 0.05 && b > land + 0.7 && lastB - b < 2) x = b; } else { const b = beatCol(x - 1.3, land + 0.7); x = b <= x && b >= prev + minG - 0.3 ? b : onBeat(x, land + 0.7); } } }
  }
  // the way out of a ball / spider piece: drops with no click instead of a long level roll (4.5 columns level before the portal)
  if (ROLLS && (!chOn || chOn.stay) && !ud && DS.fall !== 0) for (let k = 0; k < 3 && land < W - 9; k++) { const f = fall(Math.ceil(land + 0.6 + R() * 0.8)); if (!f || f.land > W - 4.5 || !commitSafe(f, "fall")) break; }
  if (chOn) { chEnd(); const back = chOn.stay || (land + 1 < W - 2 && (change(chOn.k, true, 1) || change(chOn.k, true, 2)));
    // (no way back fits: the piece is made again without that stretch, else it left mini or at 2x into a join planned for the start state)
    if (!back && !(o.noStretch || {})[chOn.k]) return stepcube(Object.assign({}, o, { noStretch: Object.assign({}, o.noStretch, { [chOn.k]: 1 }) })); }   // still changed at the last platform: back on it
  // the rest of the piece: the platform goes on to the end; upside down still (no flip found) -> the piece fails its check
  // THE SKY SPIKES HANG FROM A ROOF (2026-12-12: the top row of hanging spikes over every pit stood on nothing -- 60-90 "spike on
  // nothing" findings a piece in tools/needs.js, which swamped typebuild's seed scores): a block row over each of them, as
  // sectiongen's udCeiling does; the play is the same (checked on stepcube / ball / robot / spider seeds). o.roof === false = off
  const map0 = render({ pillars: [Object.assign({}, cur, { b: W })] }, null);
  const map = o.roof === false || !map0[0].includes("v") ? map0 : [[...map0[0]].map(ch => ch === "v" ? "#" : ".").join("")].concat(map0), fin = run(map, presses);
  if (process.env.STEPDBG) console.error("wins", presses.map((q, i) => ps(q).toFixed(1) + ":" + (WINS[i] == null ? "-" : Math.round(WINS[i]))).join(" "), "lim", Math.round(SPIKELIM()));
  if (process.env.STEPDBG) console.error("tries", JSON.stringify(TRIES), "got", JSON.stringify(GOT), "orb misses", JSON.stringify(NULS));
  const asked = Object.keys(ST).map(k => { const g = SEGS[k] || { design: o.design || {} }, D = g.design || {}, q = ST[k];
    return { seg: +k, script: D.script, scriptLeft: q.q.concat(q.skipped || []), counts: D.counts, placed: q.n, motif: D.motif }; })
    .filter(r => r.script || r.counts || r.motif);
  const CLK = clockOf(presses);
  return { map, mode: M, presses: CLK, map0: map, ...(GRACE.length ? { changes: GRACE.map(g => g.a) } : {}), ...(PH.length ? { motifs: MINE, returned: [phHit, phWant] } : {}), ...(STRETCH.length ? { stretches: STRETCH } : {}), ...(chOn && chOn.stay ? { endSpeed: SPN_NOW } : {}), ...(SPANS.length ? { clock: "base-speed", timeOff: +((tau(W) - W) / CPS0).toFixed(3) } : {}), speedName: SPN, speed: +SPD.toFixed(3), path: fin.path, strain: { rate: STRAIN.t0 == null ? 0 : +(STRAIN.cost / Math.max(1.5, (tau(x) - STRAIN.t0 + PAD()) / CPS0)).toFixed(4), target: tgtRate() && +tgtRate().toFixed(4), wins: STRAIN.wins, ms: STRAIN.ms, price: PRICE.map(c => +(c || 0).toFixed(4)), err: STRAIN.err }, actions, steps, flips, ud, stepOk: !!fin.ok, asked, segments: SEGS.length ? SEGS.map((g, i) => ({ to: g.to, tier: g.tier, d: g.d, name: g.name, design: g.design })) : undefined };
}

// THE ROOM AFTER A SIZE CHANGE, KEPT (2026-12-23): sectiongen's passes after this generator (skip blockers, spikes that tighten a
// window, roof trims) know a ~0.55 s zone after a size portal, the rule is 0.75 s held for a ball / spider / robot, so a third of the
// pieces lost it again. Once the piece is finished each size change is tested (tools/gengrace.js); where it fails, the columns
// after that portal go back to what this generator built there (z.map0), a cell at a time as few as needed, while the plan
// still clears. z.graceKept = cells put back, z.graceLeft = changes still failing
function keepGrace(key, z) {
  if (typeof window !== "undefined" || !z || !z.map || !z.map0 || !z.planOk || z.dual) return z;
  const off = z.headCut || 0, H = z.map.length, W = z.map[0].length, m0 = z.map0.map(l => l.slice(off)); if (z.map0.length !== H || m0[0].length !== W) return z;
  const GC = require("./gengrace.js"), size = f => f ? f.filter(q => /mini|big|normal|size|->/i.test(q.change)).length : 99, test = map => { try { return size(GC.check(Object.assign({}, z, { map }))); } catch (e) { return 99; } };
  let bad = test(z.map), n = 0; if (!bad || bad === 99) return z;
  // (and the way in, 0: a filler spike 5 columns after a spider's portal killed a stray tap, 2026-12-23)
  for (const c0 of [off].concat(z.changes || [])) { if (!bad) break; const a = Math.max(0, c0 - off), diff = [];
    for (let c = a; c <= Math.min(W - 1, a + Math.ceil(1.1 * 10.4 * (z.speed || 1))); c++) for (let i = 0; i < H; i++) if (z.map[i][c] !== m0[i][c]) diff.push([c, i]);
    if (!diff.length) continue; const put = cells => { const g = z.map.map(l => [...l]); for (const [c, i] of cells) g[i][c] = m0[i][c]; return g.map(l => l.join("")); };
    const whole = test(put(diff)); if (whole >= bad) continue;
    let keep = diff; for (const cell of diff) { const less = keep.filter(q => q !== cell); if (test(put(less)) <= whole) keep = less; }
    z.map = put(keep); bad = whole; n += keep.length; }
  if (n) z.graceKept = n; if (bad) z.graceLeft = bad; return z; }
SG.keepGrace = keepGrace;
SG.GEN.stepcube = stepcube;
SG.GEN.stepball = o => stepcube(Object.assign({}, o, { stepMode: "ball" }));
SG.GEN.stepspider = o => stepcube(Object.assign({}, o, { stepMode: "spider" }));
SG.GEN.steprobot = o => stepcube(Object.assign({}, o, { stepMode: "robot" }));
SG.GEN.stepufo = o => stepcube(Object.assign({}, o, { stepMode: "ufo" }));
for (const k of ["stepball", "stepspider", "steprobot", "stepufo"]) if (!SG.KEYS.includes(k)) SG.KEYS.push(k);
if (SG.CONCEPT) { SG.CONCEPT.stepball = "click by click: the ball's swipes (short or long, design.swipe), walk-off orbs on the way"; SG.CONCEPT.stepspider = "click by click: the spider's swipes, walk-off orbs on the way"; SG.CONCEPT.stepufo = "click by click: the UFO's hops over pits (every click needed), spikes, orbs on the way"; SG.CONCEPT.steprobot = "click by click: the robot's jumps, each with its own hold (height), orbs on the way"; }
if (!SG.KEYS.includes("stepcube")) SG.KEYS.push("stepcube");
if (SG.CONCEPT) SG.CONCEPT.stepcube = "click by click: the cube's platform, each click a jump / orb / flip / portal drawn by tier, placed by the real physics";
// A DESIGNER PLAN for a longer layout (one piece, the tier and design changing along it): what a section designer would hand
// the generator. Names show on the page.
const PLANS = {
  long: [
    { name: "intro: plain jumps, on the beat", to: 0.2, tier: "normal", design: { menu: { orb: 0, jorb: 0.4 }, grav: 0, beat: 0.9, repeat: 0.5 } },
    { name: "orb run: jump + orb, loose beat", to: 0.45, tier: "hard", design: { menu: { jorb: 2.5, spike: 0.6 }, beat: 0.5 } },
    { name: "reversed: blue orbs, portals", to: 0.72, tier: "harder", design: { menu: { jflip: 2, flip: 1, portal: 1.2 }, grav: 1, beat: 0.4 } },
    { name: "drop: dense spikes and drops", to: 1, tier: "insane", design: { menu: { spike: 1.5, down: 1.5, jorb: 0.6 }, beat: 0.7, pace: 1.15, repeat: 0.55 } },
  ],
  // the ball / spider's swipes: short here, long there (his ask 2026-12-08), orbs on the way at the end
  swipes: [
    { name: "short swipes (1-2 rows)", to: 0.3, tier: "normal", design: { swipe: [1, 2], menu: { orb: 0, flip: 0, green: 0, jorb: 0, jflip: 0, jgreen: 0 } } },
    { name: "long swipes (4-6 rows)", to: 0.6, tier: "hard", design: { swipe: [4, 6], menu: { orb: 0, flip: 0, green: 0, jorb: 0, jflip: 0, jgreen: 0 } } },
    { name: "mixed, orbs on the way", to: 1, tier: "harder", design: { swipe: [1, 5], menu: { orb: 4, flip: 3, green: 3, jorb: 4, jflip: 3, jgreen: 2 } } },
  ],
  // the robot (2026-12-09): low hops, high jumps (long holds), then a mix with orbs
  robot: [
    { name: "low hops (short holds)", to: 0.33, tier: "normal", design: { hold: [0, 1.2], menu: { orb: 0, flip: 0, green: 0 } } },
    { name: "high jumps (long holds)", to: 0.66, tier: "hard", design: { hold: [1.6, 3], menu: { orb: 0, flip: 0, green: 0 } } },
    { name: "mixed, orbs on the way", to: 1, tier: "harder", design: { menu: { orb: 3, flip: 2, green: 2 } } },
  ],
  // the UFO (2026-12-09): hops over pits (each click needed), then orbs and blue orbs on the way
  ufo: [
    { name: "hops over pits", to: 0.4, tier: "normal", design: { menu: { hops: 4, orb: 0, jorb: 0, flip: 0, jflip: 0, portal: 0 } } },
    { name: "hops and spikes, faster", to: 0.7, tier: "harder", design: { menu: { jorb: 0, jflip: 0, flip: 0 } } },
    { name: "reversed: blue orbs, portals", to: 1, tier: "insane", design: { menu: { jorb: 2, jflip: 2, flip: 1, portal: 1 }, grav: 1 } },
  ],
  // dash orbs (2026-12-09): flat first, then up / down at 45 degrees, then mixed in with orbs and gravity
  dash: [
    { name: "flat dashes", to: 0.35, tier: "hard", design: { dashRot: [0], menu: { dash: 3, orb: 0, flip: 0, jflip: 0, jgreen: 0, chain: 0, portal: 0 } } },
    { name: "dashes up and down (45 degrees)", to: 0.7, tier: "harder", design: { dashRot: [-45, 45], menu: { dash: 3, orb: 0, flip: 0, jflip: 0, chain: 0 } } },
    { name: "mixed: dashes, orbs, gravity", to: 1, tier: "insane", design: { menu: { dash: 1.5 } } },
  ],
  // exact inputs (his asks 2026-12-08): 3 blue orbs in a row, 8 reverse portals, long patterns here, short there
  exact: [
    { name: "orb chains: 3 yellow, yellow-blue-portal, blue-yellow", to: 0.2, tier: "hard", design: { script: ["chain:YYY", "chain:YBG", "chain:BY"], menu: { flip: 0, portal: 0, chain: 0 } } },
    { name: "8 reverse portals", to: 0.5, tier: "harder", design: { counts: { portal: 8 }, menu: { flip: 0, jflip: 0, orb: 0.3, chain: 0 } } },
    { name: "drop: 3 chains, links drawn by the tier", to: 0.68, tier: "insane", design: { counts: { chain: 3 }, grav: 0.7 } },
    { name: "long patterns (runs of 4-6)", to: 0.82, tier: "hard", design: { motif: [4, 6], grav: 0, menu: { orb: 0 } } },
    { name: "short patterns (no repeats)", to: 1, tier: "hard", design: { motif: [1, 1], grav: 0 } },
  ],
};
// the speed a step cube / robot piece runs at for a tier asked by name (the rule SPN uses): callers that place the speed portal
// (typebuild, layoutstats, tiercalib) ask here so the piece and its level agree (2026-12-10: they passed 1x and switched it off)
const TIER_D = { easy: 0, normal: 0.35, hard: 0.7, harder: 1, insane: 1.2, extreme: 1.4 };   // sectiongen TIERS
function tierSpeed(mode, tier) { const k = typeof tier === "number" ? tier : TIER_D[String(tier).toLowerCase()];
  if (k == null || !/^(cube|robot)/.test(mode)) return null; return k >= 1.4 - 1e-9 ? "3x" : k >= 1 - 1e-9 ? "2x" : "1x"; }
module.exports = { stepcube, keepGrace, MENU, MENUS, PLANS, spikeTable, tierSpeed };

if (require.main === module) {
  const a = process.argv.slice(2), arg = (k, dflt) => { const i = a.indexOf("--" + k); return i < 0 ? dflt : a[i + 1]; };
  if (a[0] === "show") { const t0 = Date.now();
    const z = SG.make("stepcube", { tier: arg("tier", "hard"), seed: +arg("seed", 1), cols: +arg("cols", 64), bpm: arg("bpm") ? +arg("bpm") : undefined });
    console.log(`planOk ${z.planOk}  presses ${z.presses.length}  ${((Date.now() - t0) / 1000).toFixed(1)} s`);
    console.log("actions:", (z.actions || []).map(q => `${q.a}@${q.at}${q.k != null ? " k" + q.k : ""}${q.n ? " n" + q.n : ""}${q.ud ? " (ud)" : ""}`).join(", "));
    console.log(z.map.join("\n"));
    if (a.includes("--steps")) for (const s of z.steps || []) console.log(`\n-- ${s.a} @ ${s.at}\n` + s.map.join("\n"));
  } else if (a[0] === "sweep") { const tiers = arg("tiers", "normal,hard,insane").split(","), N = +arg("seeds", 6);
    for (const t of tiers) { let ok = 0, n = 0; const cnt = {}; let ms = 0;
      for (let s = 1; s <= N; s++) { const t0 = Date.now(); const z = SG.make("stepcube", { tier: t, seed: s, cols: 64 }); ms += Date.now() - t0; n++; if (z.planOk) ok++;
        for (const q of z.actions || []) cnt[q.a] = (cnt[q.a] || 0) + 1; }
      console.log(`${t}: ${ok}/${n} clear, ${(ms / n / 1000).toFixed(1)} s a piece, actions ${JSON.stringify(cnt)}`); }
  } else if (a[0] === "long") {
    const t0 = Date.now(), z = SG.make("stepcube", { tier: "hard", seed: +arg("seed", 1), cols: +arg("cols", 400), bpm: +arg("bpm", 130), segments: PLANS[arg("plan", "long")], orbs: 0 });
    const by = {}; for (const q of z.actions) { const k = q.seg; (by[k] = by[k] || {})[q.a] = (by[k][q.a] || 0) + 1; }
    console.log(`${z.map[0].length} cols, ${z.presses.length} clicks, plan ${z.planOk ? "clears" : "DIES"}, ${((Date.now() - t0) / 1000).toFixed(1)} s`);
    (z.segments || []).forEach((g, i) => console.log(`  ${g.name}: ${JSON.stringify(by[i] || {})}`));
    const runs = {}; let pa = null, rn = 0; for (const q of z.actions) { if (q.a === "fall") continue; rn = q.a === pa ? rn + 1 : 1; pa = q.a; (runs[q.seg] = runs[q.seg] || []).push(rn); }
    (z.asked || []).forEach(r => console.log(`  asked s${r.seg}: ${JSON.stringify({ script: r.script, counts: r.counts, motif: r.motif })} -> placed ${JSON.stringify(r.placed)}, script left ${JSON.stringify(r.scriptLeft)}, longest run ${Math.max(0, ...(runs[r.seg] || [0]))}`));
    console.log("  order:", z.actions.map(q => q.seg + ":" + q.a).join(" "));
  } else console.log("usage: node tools/stepgen.js show [--tier T] [--seed N] [--cols C] [--bpm B] [--steps] | sweep [--tiers ...] [--seeds N]");
}
