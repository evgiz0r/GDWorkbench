// node tools/sectiongen.js show <key> [--cols 40] [--rows R] [--seed 1] [--tier easy|normal|hard|harder] [--bpm B]
// node tools/sectiongen.js check [key ...] [--cols 30,60,120] [--seeds 1,2] [--tiers easy,hard] [--bpm B] [--show]
//                                                         -- does every generated section solve (tools/layoutcheck.js),
//                                                            and does its difficulty follow the tier asked for
//
// SECTION TYPES AS GENERATORS (Evgeni, 2026-11-27: "each section we are adding is not just a collection of possible this
// specific layout strcutures, its a complete possible section of any length, adjustable. with a 'clearer' concept";
// "the template is not building one or two blocks right and left, but lets have a more abstrct concept that might create
// it in various difficulty and length"; "use one of such possible sections, as a template ( not copy this exactly ), and
// create somewhat approriate layout for the specific beat and difficulty needed"; "i need also reverse gravity portals").
// So nothing here starts from his drawing (knowledge/layout_sections.json): each type is its CONCEPT in code -- the idea,
// the motif, and the parameters the motif may change (knowledge/section_types.md, the table) -- built fresh:
//   entry -> body: the motif repeated, its parameters changed each repeat -> exit.
// Knobs, the same for every type:
//   cols, rows   any length; rows = the band height (each type has its own default)
//   seed         another layout of the same concept
//   tier         easy | normal | hard | harder (or 0..1): one number d that moves every parameter of the type toward
//                its hard end (shorter runs, narrower gaps, more hazards, faster motifs)
//   bpm / beatCols  motif lengths snap to half beats (columns per beat at 1x = 311.58 / 30 * 60 / bpm), so each motif --
//                and the press it asks for -- falls on the song's beat grid (loosely: the press inside a motif is not
//                placed on its beat yet)
// GEN[key](opts) -> { map: rows top first in the board's letters, mode }. Letters (tools/layoutsections.js):
//   # block, / \ floor slopes, 7 r ceiling slopes, ^ spike, v hanging spike, o saw, q / s small saws, G gravity upside
//   down (id 11), N gravity back (id 10), orbs Y yellow / O red / F black / B blue / E green. The board (tools/designs_tab.js, the board thread) calls these for its length
//   control; tools/layoutcheck.js solves whatever they return.
"use strict";
const ENV = (typeof process !== "undefined" && process.env) || {};
// knowledge/tier_calib.json (tools/tiercalib.js fit --write) in node; the page sets SectionGen CALIB itself or goes without
let CALIB = {}; try { if (typeof require === "function") CALIB = (require("../knowledge/tier_calib.json").types) || {}; } catch (e) { CALIB = {}; }   // debug / knob env vars; {} in the page (the layout lab runs this file)
// the numeric tier that puts `key` (":ud" row for an upside-down cube, if measured) in the middle of tier `name`'s band; null = not measured
function calibTier(key, name, ud) { if (ENV.GDLM_CALIB === "0") return null; const row = (ud && CALIB[key + ":ud"]) || CALIB[key];
  return row && row.tiers && row.tiers[name] != null ? row.tiers[name] : null; }
// the tier name nearest a numeric tier (the knobs that go with it: blockers, orbs, quick flips)
// the timing target in ms for a piece: its named tier's WINDOW_MS, else interpolated on the numeric tier (TIERS)
function targetMsOf(o, d) { if (o.windowMs) return o.windowMs; if (o.tierName && WINDOW_MS[o.tierName]) return WINDOW_MS[o.tierName];
  const ks = Object.keys(TIERS); for (let i = 1; i < ks.length; i++) if (d <= TIERS[ks[i]]) { const a = ks[i - 1], b = ks[i], t = (d - TIERS[a]) / (TIERS[b] - TIERS[a]); return WINDOW_MS[a] + (WINDOW_MS[b] - WINDOW_MS[a]) * Math.max(0, t); }
  return WINDOW_MS.extreme; }
function nearestTier(d) { return Object.keys(TIERS).reduce((b, n) => Math.abs(TIERS[n] - d) < Math.abs(TIERS[b] - d) ? n : b, "easy"); }
const LS = require("./layoutsections.js");

function rng(seed) { let s = ((seed >>> 0) * 2654435761) >>> 0 || 1; const f = () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
  f.int = (a, b) => a + Math.floor(f() * (b - a + 1)); f.pick = a => a[Math.floor(f() * a.length)]; f.chance = p => f() < p; return f; }
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
// extreme (Evgeni 2026-11-27: "lets increase the cps of harder ... or add 1 more level"; and "the wave seems a bit too hard
// for harder, too tight"): past harder only the pace grows (shorter runs, more presses a second); room -- corridor gaps,
// platform sizes -- stops at harder's, through room() below
const TIERS = { easy: 0, normal: 0.35, hard: 0.7, harder: 1, insane: 1.2, extreme: 1.4 };   // insane: the top the page offers for now (Evgeni 2026-11-28: "tone it down to insane ... later we will have demon and extreme")
// a triple's third spike by tier (Evgeni 2026-11-29: "the bigger the 3rd spike the harder it is, but always on the ground and
// adjacent to the other spikes"): small (39) up to hard, medium (103) between hard and harder, full from harder up
// CORRIDOR ROOM BY TIER (Evgeni 2026-12-01: "the ship wave corridors still too hard. can we do the easier like 2 gaps wider,
// then somewhere 1 gap wider. and the current is like extreme. a lot of time if i just slide on the wall i die and its really
// hard to fly. the ship on tower level1 is alrerdy demon difficuly"): today's ship / wave rows stay for extreme; up to harder
// the corridor is 2 rows wider, insane 1. WALL_M: how far (units, between the player's box and the hazard's) a hazard on a
// corridor wall keeps from the planned flight, so a player who brushes the wall near where he flies lives; the wall hazards
// stand where he should not be (a lazy slide still meets them). tools/corridorroom.js checks both on built levels and pieces.
// FAST FLIGHT GETS MORE ROOM (2026-12-01, ThumperJumper's 2x ship asked at easy-normal solved Harder / Insane on all 16 seeds,
// tightest window 13-67 ms): the corridor passes 1.24x / 1.5x as fast at 2x / 3x (o.speed = blocks a second over 1x's), so the
// same rows give less time; +1 row at 2x, +2 at 3x and up, and the wall margin scaled by the speed
const SPEED_W = sp => (+sp || 1) >= 1.4 ? 2 : (+sp || 1) >= 1.15 ? 1 : 0;
const WIDEN = d => d < TIERS.extreme - 1e-9 ? 1 : 0;   // +1 row below extreme (was +2 up to harder; Evgeni 2026-12-01 after it: the ship "a bit too easy" too)
// the wave half of it (Evgeni 2026-12-01 after +2 / +1: "the wave is a bit too easy"; the ship stays): +1 row up to harder, none from insane;
// then (tower v23, 03:46: "the wave on floor is too easy, if we can close the gap a bit"): +1 on easy / normal only
const WIDEN_WAVE = d => d < TIERS.hard - 1e-9 ? 1 : 0;
const WALL_M = d => d < TIERS.insane - 1e-9 ? 45 : d < TIERS.extreme - 1e-9 ? 22 : 8;
function third(d) { return d <= TIERS.hard ? "small" : d < TIERS.harder ? "medium" : "full"; }
const COLS_PER_SEC = 311.58 / 30;

// the shared context every generator gets: the random, d (0 easy .. 1 harder), mix(easy, hard) -> the value at this tier,
// len(lo, hi) -> a motif length snapped to half beats when a tempo is given, chance(easyP, hardP)
function ctx(o, defRows) {
  const R = rng(o.seed ?? 1), d = typeof o.tier === "number" ? clamp(o.tier, 0, 1.6) : (TIERS[o.tier] ?? 0.2);
  // UNDER TIER 0, THE EASY FLOOR (2026-12-05, GENERATOR_ISSUES "The easy end"): robot / spider / swing / ball / ufo pieces were
  // Hard+ at tier 0, so an easy ask could not be met. A numeric tier below 0 (to -1) keeps the tier-0 piece and adds room
  // (up to 2 rows: the swing went Harder -> Easy; never past H - 4, so 4 rows of the band stay wall -- a 10-row ship band with an
  // 8-row corridor flew flat, the same piece for every seed) and a calmer pace (up to 0.55x presses: the spider Harder -> Normal);
  // tools/tiercalib.js sweeps it like any other tier.
  const under = typeof o.tier === "number" && o.tier < 0 ? Math.min(1, -o.tier) : 0;
  const beatCols = o.beatCols || (o.bpm ? COLS_PER_SEC * 60 / o.bpm : 0);
  const mix = (a, b) => a + (b - a) * d, imix = (a, b) => Math.round(mix(a, b)), room = (a, b) => { const r0 = Math.round(a + (b - a) * Math.min(1, d)) + (o.roomAdd || 0); return r0 + Math.max(0, Math.min(Math.round(2 * under), H - 4 - r0)); };   // o.roomAdd: rows more room (TowerOfSkill v22, Evgeni: the ship / wave corridors too tight)
  const len = (lo, hi) => { let n = R.int(Math.min(lo, hi), Math.max(lo, hi)); if (beatCols) { const h = beatCols / 2; n = Math.max(2, Math.round(Math.round(n / h) * h)); } return n; };
  const W = o.cols || 32, H = o.rows || defRows;
  // THE GENERATION'S CLICK STYLE (Evgeni 2026-11-27: "the click pattern/holds/cps differs between generations. not
  // consistent across the whole section, some have bit more cps, some have bit less. some hold more some hold less"):
  // each generation draws its own density and hold length, and inside the section they only drift a little (a slow
  // wave, +-~10% over 25-45 columns), never jumping around. Drawn from its own stream, so R's draws stay as they were.
  // pace(c): press density at column c (x1 = the tier's own); hold(c): hold length factor. Press planners divide their
  // gaps by pace(c) and multiply holds by hold(c).
  const Rs = rng(((o.seed ?? 1) * 7919 + 13) >>> 0), dens = 0.82 + Rs() * 0.4, holdF = 0.7 + Rs() * 0.7;
  const amp = 0.06 + Rs() * 0.06, per = 25 + Rs() * 20, ph = Rs() * 6.283, drift = c => 1 + amp * Math.sin(6.283 * c / per + ph);
  // o.paceMul: a caller's own pace on top (the tower's floors: busier toward demon, tools/towergen.js), 1 = as the tier
  const pm = (o.paceMul > 0 ? o.paceMul : 1) * (1 - 0.45 * under);
  const style = { dens: +(dens * pm).toFixed(2), hold: +holdF.toFixed(2), pace: c => dens * pm * drift(c), holdAt: c => holdF * drift(c + per / 3) };
  // BEATS (Evgeni 2026-11-27: "i want to be able to generate according to a beat as well, so its not just random stats,
  // should be applicable in a level ... in the long run much more efficient than solving"): o.beats = the song's beats in
  // the section (seconds from its start: numbers, or {t, s} with s = strength 0..1, e.g. from tools/hits.js or
  // tools/impacts.js), or o.bpm / o.beatCols = a plain grid of half beats (a bar's first beat 1, the other beats 0.7, the
  // half beats 0.35). onBeat(want, min): the column for a press the style wants near `want`, no sooner than `min`: the
  // nearest beat, a strong one counted up to half a beat nearer; no beats -> want. The style's density decides how far
  // apart the wants are, so it decides the share of beats taken; holds end on beats too.
  let beats = null;
  if (Array.isArray(o.beats) && o.beats.length) beats = o.beats.map(b => typeof b === "number" ? { c: b * COLS_PER_SEC, s: 0.7 } : { c: b.t * COLS_PER_SEC, s: b.s ?? 0.7 });
  else if (beatCols) { beats = []; for (let i = 0; i * beatCols / 2 < W + beatCols; i++) beats.push({ c: i * beatCols / 2, s: i % 8 === 0 ? 1 : i % 2 === 0 ? 0.7 : 0.35 }); }
  if (beats) beats.sort((a, b) => a.c - b.c);
  // hb: the strength bonus's reach, at least 2 columns (~0.2 s): a song's notes can come ~10 a second, and with the mean
  // spacing as the reach the nearest weak note always won; now a strong one up to a column nearer wins
  const hb = Math.max(2, beats && beats.length > 1 ? (beats[beats.length - 1].c - beats[0].c) / (beats.length - 1) : 2);
  const onBeat = (want, min = -1e9) => { if (!beats) return Math.max(want, min);
    let best = null, bs = 1e9; for (const b of beats) { if (b.c < min - 1e-6) continue; if (b.c > want + 3 * hb) break;
      const sc = Math.abs(b.c - want) - b.s * hb * 0.5; if (sc < bs) { bs = sc; best = b.c; } }
    return best == null ? Math.max(want, min) : best; };
  // THE ENTRY HEIGHT (Evgeni 2026-11-28: "lets make the initial spot in the generation random, so that the entrance is not
  // always at the same place. could be at any height (for the non starting cube)"): entry(lo, hi) = the row the player
  // comes in at, drawn evenly in [lo, hi] from its own stream (R's draws stay as they were); o.entry sets it. Every type
  // but the entrance starts from it; the section's first column has its floor run up from the ground to there, so the
  // join before it (lib/scenejoin.js) ramps to it.
  const Re = rng(((o.seed ?? 1) * 104729 + 7) >>> 0), entry = (lo, hi) => o.entry != null ? clamp(Math.round(o.entry), lo, Math.max(lo, hi)) : lo + Math.floor(Re() * (Math.max(lo, hi) - lo + 1));
  return { R, d, mix, imix, room, len, chance: (a, b) => R.chance(Math.min(0.95, mix(a, b))), W, H, G: LS.grid(W, H), beatCols, style, onBeat, beats, entry };
}
// a gravity pair (G upside down, N back) in sections long enough to show it: G at ~1/3, N at ~2/3
const gravPair = (W, min = 24) => W >= min ? [Math.round(W * 0.3), Math.round(W * 0.7)] : null;
// a tunnel from one floor line e(x) (heights at column edges, steps of 0 or 1 a column), its ceiling the floor lifted
// `gap` rows; `thick` = wall thickness (0 = solid to the band's edge)
function tunnel(G, W, e, gap, top, thick = 0) {
  for (let c = 0; c < W; c++) { const a = e(c), b = e(c + 1), lo = Math.min(a, b), hi = Math.max(a, b);
    if (lo > 0) G.box(c, c, thick ? Math.max(0, lo - thick) : 0, lo - 1); if (b > a) G.put(c, a, "/"); if (b < a) G.put(c, b, "\\");
    G.box(c, c, hi + gap, thick ? Math.min(top, hi + gap + thick - 1) : top); if (b > a) G.put(c, a + gap, "r"); if (b < a) G.put(c, b + gap, "7"); } }
// a line of heights at column edges, built by a step(api, x) that adds runs (flat) and 45-degree legs -> e(x)
function line(W, h0, step) { const e = [h0]; let h = h0;
  const api = { h: () => h, run: n => { for (let k = 0; k < n; k++) e.push(h); }, leg: to => { while (h !== to) { h += Math.sign(to - h); e.push(h); } } };
  while (e.length <= W + 1) { const n = e.length; step(api, n); if (e.length === n) e.push(h); }
  return x => e[Math.min(Math.max(0, x), e.length - 1)]; }

// a height wander (Evgeni 2026-11-27: "can we try 100% spread or close in all generations if possible", then, on the ship
// corridor: "trying to spread in a too forced way. making the gameplay really long to create those patterns ... we should
// start from the middle, if we want to have chances to cover more ground. it doesnt have to be good every generation"):
// the path starts in the middle; each next target is a move of 2 to ~half the room either way (toward the far side more
// often), and only now and then (15%) the very edge. Coverage comes by chance, not by forced climbs.
const tour = (R, lo, hi) => h => { const m = (lo + hi) / 2, span = hi - lo;
  if (R.chance(0.15)) return h < m ? hi : lo;
  const dir = R.chance(h < m ? 0.7 : 0.3) ? 1 : -1, n = R.int(2, Math.max(2, Math.round(span / 2)));
  return clamp(h + dir * n, lo, hi); };
// CLIMB TARGETS for the band-bound jumping modes (ball, ball portals, spider) in maps taller than their band (Evgeni
// 2026-11-27: "make the height of the ball/spider ( or others with the same ) to be able and have increased height"). A
// hidden same-mode portal re-bands around the player (physics: the band is centred on the portal, so it can't be put
// anywhere else), and the floor / ceiling flips alternate up and down, so the band only random-walked: 5-9 of 20 rows
// used. Now the band has a target (drawn as tour() does: from the middle, moves of 2 to half the map, the edge now and
// then -- by chance, not forced); while the band's centre is 2+ rows off it, flips toward it step 3-4 rows and flips away
// 2, and a band portal is put only when it moves the band toward it. A new target when it is reached. Its own random
// stream, and only in tall maps, so default-height layouts stay as they were. climber(...).drift(O) = -1, 0 or +1;
// .step(side, base, drift, minAway) = the row step of a flip to `side` (-1 = up to a ceiling, 1 = down to a floor).
// a flip's row step in a band of BT rows: 3-6, 4-5 most often, never more than the band leaves (BT - 3)
// a flip's size in rows. A MIX OF SHORT AND LONG (Evgeni 2026-11-30: "is length of motion rewarded too much now in spider
// ball so we dont almost get small movements?"): the old pick [3, 4, 4, 5, 5, 5, 6] + big flips gave a median move of 5 rows
// with 10% short ones (ball) against the official levels' 2.3 (p10 1.2, p90 5; knowledge/move_study.json ampMed; spider 4.1).
// Now mostly 2-3 rows with a long one now and then; tools/flipsizes.js measures it, gencheck flag "flipmix".
function flipStep(R, BT, mode) { return Math.min(Math.max(2, BT - 3), R.pick(mode === "spider" ? [2, 3, 4, 4, 5, 5, 6] : [2, 3, 3, 3, 4, 4, 5])); }
function climber(seed, H, BT, tall) { if (!tall) return { drift: () => 0, step: (side, base) => base };
  const Rt = rng(((seed ?? 1) * 104729 + 71) >>> 0), lo = Math.floor(BT / 2), hi = H - 1 - BT + Math.floor(BT / 2), next = tour(Rt, lo, hi);
  let T = next(lo);
  return { drift: O => { const m = O + Math.floor(BT / 2); if (Math.abs(T - m) < 2) { T = next(m); if (Math.abs(T - m) < 2) return 0; } return Math.sign(T - m); },
    step: (side, base, dr, minAway = 2) => !dr ? base : (side < 0) === (dr > 0) ? Math.max(base, Rt.int(4, 6)) : Math.min(base, Math.max(minAway, 3)) }; }
// BAND MOVERS for a flying corridor taller than the mode's 10-row band (Evgeni 2026-11-27: "even if i make height x2 some
// of the modes stay on their height like hardcoded"; "swing/ship/ufo portals in the middle of the gameplay recenter the
// screen. people put invisible ones to move further in the screens"): a hidden portal of the mode (`ch`: H ship, U ufo,
// A wave) at the corridor's middle each time that middle has moved 3 rows from the band's centre; physics re-bands on it
// (lib/physics.js: floor = the portal's y - 150, down to 30 units). Soft blocks beside it (Evgeni: "should be softly blocked
// along both sides ... if there is no room in the corridor no need to block"): a spike on the floor and one hanging from
// the ceiling in its column when the corridor is 6 rows or more. mid(x) = the corridor's middle row, lo(x) / hi(x) its
// floor row and ceiling row (hi = H: no ceiling there).
function bandMovers(G, W, H, ch, mid, lo, hi) { if (H <= 10) return;
  let bc = 5;
  for (let x = 3; x < W - 3; x++) { const m = mid(x); if (Math.abs(m - bc) < 3) continue;
    const r = Math.round(m); G.put(x, r, ch); bc = Math.max(0, Math.floor((r * 30 + 15 - 150) / 30)) + 5;
    if (hi(x) - lo(x) >= 6) { G.put(x, lo(x), "^"); if (hi(x) < H) G.put(x, hi(x) - 1, "v"); } } }
// the join nearest c0 where one movement of the path ends and the next starts (the line changes direction, or a slope
// meets a flat); with `minLeg`, only joins between two movements at least that long ("exactly at the connecting point of
// longer sweeps", Evgeni 2026-11-27 on fly portals). A portal goes there, at the corridor's middle height.
function joinNear(e, W, c0, minLeg = 1) {
  const dir = c => Math.sign(e(c + 1) - e(c)), legLen = (c, step) => { let n = 0; const d = dir(step > 0 ? c : c - 1);
    for (let x = c; x > 0 && x < W - 1 && dir(step > 0 ? x : x - 1) === d && n < 40; x += step) n++; return n; };
  const isJoin = c => c > 2 && c < W - 3 && dir(c - 1) !== dir(c) && legLen(c, -1) >= minLeg && legLen(c, 1) >= minLeg;
  for (let d = 0; d < W; d++) for (const c of [c0 + d, c0 - d]) if (isJoin(c)) return c;
  return minLeg > 1 ? joinNear(e, W, c0, 1) : c0; }

const GEN = {}, CONCEPT = {};

// ENTRANCE (cube). Idea: up a ramp onto the level's blocks, then a first hazard. Motif: a flat run + one hazard (a spike,
// a pit, a step). Varies: run length, which hazard, the floor's height. Harder: shorter runs, wider pits, double spikes.
CONCEPT.entrance = "up a ramp onto blocks, then flat runs each with one hazard (spike, pit, step)";
// ENTRANCE, CLICKS FIRST (Evgeni 2026-11-28: "all generations should be somewhat based on clicks"): up the ramp, then the
// taps come first (0.3-0.55 s after the last landing by tier and the click style, on a beat when there is one, the first after the
// ramp's launch has settled), and each tap's obstacle is built from its arc: a spike (two at harder, now and then) under
// the arc's middle on a flat run, a pit as wide as the arc leaves room for, or a step up a row where it comes down. Every
// hop is run in the page's cube physics (cubeTry) and kept only with a window of `minWin` ticks each side; a run with no
// obstacle that fits stays flat (a rest). The shape-first entrance is entranceShape (o.shape).
function entrancePlan(o) { const { R, mix, chance, W, H, G, style, onBeat } = ctx(o, 7), T = Array(W + 12).fill(3), haz = [], taps = [], minWin = Math.round(mix(10, 4));
  for (let k = 0; k < 3; k++) { G.put(k, k, "/"); G.box(k + 1, k + 1, 0, k); T[k] = k; }
  let h = 3, land = 8, next = 9; const after = cubeAfter(R, mix(0, 1), style);
  while (true) { const want = next + Math.max(0.8, after(next)), p = onBeat(want, land + 0.8);   // CUBE PRESS RATE BY TIER
    if (p > W - 4) break;   // was W - 9: ~1 s with no press at every entrance end (Evgeni 2026-11-29: the pause between sections "a bit too long")
    const kinds = R.chance(0.08) ? ["rest"] : [R.pick(["spike", "spike", "pit", "step"]), "spike", "pit", "step"];
    let done = null;
    // NOT HELD THROUGH (gencheck 2026-11-28: 75% of entrances cleared holding the button all the way): an obstacle that a
    // held button (a jump on every landing from `land` on) also clears comes only when no other kind fits this tap
    for (const pass of [0, 1]) { if (done) break; for (const kind of kinds) { if (kind === "rest") break;
      const T2 = T.slice(), haz2 = haz.slice(), h2 = kind === "step" ? Math.min(H - 3, h + 1) : h; if (h2 === h && kind === "step") continue;
      const arc = cubeArc(p * 30, h * 30, h2); if (!arc) continue; const L = arc.land;
      // the spike goes where a held button would come down (its landings from `land` on), when one falls under this arc
      const hl = pass ? [] : heldLands(T, haz, land, L).filter(x => x > p + 1.2 && x < L - 1.2);
      if (kind === "spike") { const mid = hl.length ? Math.round(hl[0] - 0.5) : Math.floor((p + L) / 2 + 0.5), two = chance(0, 0.4) && L - p > 3.5;
        for (const c of two ? [mid - 1, mid] : [mid]) haz2.push(Object.assign(spikeBox(c, h), { c, row: h })); }
      else if (kind === "pit") { const a = Math.ceil(p + 0.7), b = Math.floor(L - 0.7); if (b < a) continue; for (let c = a; c <= b; c++) T2[c] = -9; }
      else { const s0 = Math.floor(L - 0.2); if (arc.up == null || arc.up + 0.55 > s0) continue; for (let c = s0; c < T2.length; c++) T2[c] = h2; }
      const r = cubeTry(T2, haz2, land, p, Math.min(W, L + 3)); if (!r.ok) continue;
      const w = cubeWin(T2, haz2, land, p, Math.min(W, L + 3), minWin); if (!w || w.e < minWin || w.l < minWin) continue;
      if (!pass && heldClears(T2, haz2, land, Math.min(W, L + 2))) continue;
      done = { T2, haz2, h2, land: r.land }; break; } }
    if (done) { T.splice(0, T.length, ...done.T2); haz.splice(0, haz.length, ...done.haz2); h = done.h2; land = done.land; taps.push(+p.toFixed(4)); next = land; }
    else next = p + 2; }
  // A PIT IS A SUNKEN SPIKE ROW, one row under the lip (the coordinator 2026-11-29, standing rule: "edge jumps off platforms
  // get a spike on the lip"): blocks to two rows under the floor and spikes on top, so the jump off the edge has a hazard
  // right at it (gencheck cliff) and the pit reads like Stereo Madness's; the sim's pit (T = -9) still kills the same way
  let lastH = 3;
  for (let c = 3; c < W; c++) if (T[c] > 0) { G.box(c, c, 0, T[c] - 1); lastH = T[c]; }
    else if (T[c] === -9) { if (lastH >= 2) G.box(c, c, 0, lastH - 2); G.put(c, Math.max(0, lastH - 1), "^"); }
  for (const z of haz) G.put(z.c, z.row, "^");
  return { map: G.rows(), mode: "cube", presses: taps }; }
GEN.entrance = o => o.shape ? entranceShape(o) : entrancePlan(o);
function entranceShape(o) { const { R, imix, len, chance, W, H, G } = ctx(o, 7); let h = 3;
  for (let k = 0; k < 3; k++) { G.put(k, k, "/"); G.box(k + 1, k + 1, 0, k); }
  let c = 3;
  while (c < W) { const run = len(imix(8, 5), imix(10, 6)), end = Math.min(W - 1, c + run - 1); G.box(c, end, 0, h - 1);
    if (end - c >= 4 && c > 3) { const kind = R.pick(["spike", "pit", "step", "spike"]), x = c + 2;
      if (kind === "spike") { G.put(x, h, "^"); if (chance(0, 0.6)) G.put(x + 1, h, "^"); }
      else if (kind === "pit") { const pw = imix(2, 3); G.box(x, x + pw - 1, 0, h - 1, "."); G.box(x, x + pw - 1, 0, 0, "^"); }
      else { h = clamp(h + R.pick([-1, 1]), 2, H - 3); G.box(x, end, 0, h - 1); } }
    c = end + 1; }
  return { map: G.rows(), mode: "cube" }; };

// STAIRCASE (cube). Idea: climb, a landing, step down. Motif: a step of one row. Varies: step width, hazards on some
// landings, a saw at a step's edge (hard), climb height. Harder: narrower steps, more hazards, two rows a step sometimes.
// (the shape-first staircase it replaced is in git history before 2026-11-27's presses-first commit)

// OPEN CUBE (cube). Idea: a floor with pits, nothing overhead, platforms floating in the middle. Motif: a floor run + a
// spike pit. Varies: pit width, run length, a platform after the pit at one of two heights, a spike on it.
CONCEPT.opencube = "a floor with spike pits and open sky; platforms float at two heights";
const opencubeShape = o => { const { R, imix, len, chance, W, H, G } = ctx(o, 8);
  // the whole sky (Evgeni 2026-11-27: "100% spread or close in all generations"): the floor is one row (the cube runs at
  // row 1), and after some pits a climb of floating platforms 2 rows apart (a cube jump's comfortable height) up to the
  // top of the section, then the drop back to the floor
  G.box(0, W - 1, 0, 0); let c = len(5, 7), k = 0;
  while (c < W - 6) {
    if ((k++ % 2 === 1 || chance(0.2, 0.4)) && c + 14 < W) {   // a climb: 2-3 platforms, each 2 rows over the last, spikes under
      let px = c, py = 2; const n = Math.min(R.int(2, Math.max(3, Math.floor((H - 2) / 2))), Math.floor((H - 2) / 2)); let end = px;   // taller maps: longer climbs
      for (let q = 0; q < n && px + 4 < W - 4; q++) { const pl = R.int(imix(4, 3), 4); G.box(px, px + pl - 1, py, py);
        if (q === n - 1 && pl >= 4 && chance(0.2, 0.6)) G.put(px + 1, py + 1, "^"); end = px + pl; px += pl + R.int(0, 1); py += 2; }
      G.box(c + 1, end + 1, 0, 0, "^");   // the floor under the climb is spikes: the way is over the top
      c = end + 2 + len(imix(6, 4), imix(8, 5)); continue; }
    const pw = imix(2, 4); G.box(c, c + pw - 1, 0, 0, "^");
    if (chance(0.3, 0.7)) G.put(c + pw + 3, 1, "^");
    c += pw + len(imix(9, 5), imix(10, 7)); }
  return { map: G.rows(), mode: "cube" }; };

// ---------------------------------------------------------------------------------------------------------------------
// PRESSES FIRST (Evgeni 2026-11-27: "our generating solves by design and we just patch the timings and search secret ways
// with the solver?", "shape first is not great"). A type picks its clicks and their windows first (rhythm by tier and the
// beat), a small copy of the game's cube physics (the same numbers as lib/physics.js at 1x: no sim needed, so it runs in
// the page too) plays them, and the shape is built around that path: the surface a click leaves ends a little after it
// (the late edge of the window), the one it lands on starts a little before the landing (the early edge). The planned
// presses clear the piece by construction; the solver then only looks for secret ways. Returned as `presses` (columns).
const CUBE = { X: 5.77000189 * 0.9 * 0.25, DTS: 0.225, g: 0.958199024, J: 11.1800318 };
// a cube jump from (x, y) in units: the first column (in cols, fractional) where it comes down to row `r` (its bottom at
// r * 30), the column where it first rises past r (null if never), and its highest row
function cubeArc(x0, y0, r) { let x = x0, y = y0, vy = CUBE.J, up = null, n = 0, top = y0;
  while (n++ < 2000) { vy -= CUBE.g * CUBE.DTS; if (vy < -15) vy = -15; x += CUBE.X; y += vy * CUBE.DTS; top = Math.max(top, y);
    if (up == null && vy > 0 && y >= r * 30) up = x / 30; if (vy < 0 && y <= r * 30) return { land: x / 30, up, top: top / 30 }; }
  return null; }
// a cube walking off an edge at x0: the column where it falls to row r
function cubeFall(x0, y0, r) { let x = x0, y = y0, vy = 0, n = 0;
  while (n++ < 2000) { vy -= CUBE.g * CUBE.DTS; if (vy < -15) vy = -15; x += CUBE.X; y += vy * CUBE.DTS; if (y <= r * 30) return x / 30; } return null; }

// a cube run through a stretch, in the page's own physics: floor tops T[c] (rows; -9 = a pit), hazard boxes haz (units:
// {x0, x1, y0, y1}); walks from column c0, presses at column p (null = never), stops at column c1. -> {ok, land} (land:
// the column where it is back on a floor after the jump)
// GD 2.2's jump snap (lib/physics.js applySnap; 1x: max 1, near 90, far 150, side 120): each grounded tick the cube
// takes the block it stands on as its reference (several: the lowest 100-unit section, then the leftmost); landing on a
// new block that sits a stair step from the reference (90 on and 2 up, 120 on and 1 up, 150 on and 1 down) moves x by up
// to 1 unit so the cube keeps its offset from the block. A stair path of 1-wide blocks snaps on most hops, so over a long
// section the cube runs a few ticks ahead of its time (the real sim, 2026-11-27: 0.3 columns after 25 hops, a press then
// came before the landing). With `sn` ({ref, d, off}: the reference block {c, top}, the offset, actual minus timed x)
// cubeTry follows it and p is the press's TIME as a column (as the plan's presses are played: tick = column * 30 / dx).
const SNAP1 = { max: 1, near: 90, far: 150, side: 120 };
function snapStep(sn, T, x, y) { const on = []; for (let c = Math.ceil((x - 45) / 30); c <= Math.floor((x + 15) / 30); c++) if (T[c] != null && T[c] > -9 && Math.abs(T[c] * 30 - y) < 1e-6) on.push(c);
  if (!on.length) return x; on.sort((a, b) => Math.floor((b * 30 + 15) / 100) - Math.floor((a * 30 + 15) / 100) || b - a);
  for (const c of on) { const cx = c * 30 + 15;
    if (sn.ref && sn.ref.c !== c) { const P = SNAP1, dx = cx - (sn.ref.c * 30 + 15), dy = (T[c] - sn.ref.top) * 30, mx = P.max;
      if ((Math.abs(dx - P.side) <= mx && Math.abs(dy - 30) <= mx) || (Math.abs(dx - P.far) <= mx && Math.abs(dy + 30) <= mx) || (Math.abs(dx - P.near) <= mx && Math.abs(dy - 60) <= mx)) {
        const tx = cx + sn.d, nx = Math.abs(tx - x) > mx ? x + Math.sign(tx - x) * mx : tx; sn.off += nx - x; x = nx; } }
    sn.ref = { c, top: T[c] }; sn.d = x - cx; }
  return x; }
// SAW_PAD: the planner's arc runs within ~1-2 units of the real sim's, so a press planned to graze a saw by under that dies in
// the real replay (GDLM 110 v9: the stair path's own plan died on its guard saw in 8 of 12 seeds at 132 columns, so no
// plan-based pass -- prejump closing, the timing knob -- ever ran on it). Circles keep this much room.
const SAW_PAD = +(typeof process !== "undefined" && process.env && process.env.GDLM_SAWPAD || 3);
function cubeTry(T, haz, c0, p, c1, sn0) { const sn = sn0 ? { ref: sn0.ref, d: sn0.d, off: sn0.off } : null, off0 = sn ? sn.off : 0;
  if (p != null && p * 30 + off0 < c0 * 30 - 1e-6) return { ok: false, why: "in the air" };   // c0: where it last landed
  let x = c0 * 30, y = 0, vy = 0, on = true, jumped = false, land = null, n = 0, snL = null;
  const sup = () => { let t = -99; for (let c = Math.floor((x - 15) / 30); c <= Math.floor((x + 14.9) / 30); c++) t = Math.max(t, T[c] ?? -99); return t; };
  y = sup() * 30;   // standing on whatever its box is over (a 1-wide block it has just landed on the edge of)
  while (x < c1 * 30 && n++ < 3000) {
    let jt = false;   // the jump's own tick moves x only (the real sim's arc, 2026-11-27: 2.4 units lower at the top otherwise)
    if (on && p != null && !jumped && x - (sn ? sn.off : 0) >= p * 30 - 1e-6) { vy = CUBE.J; on = false; jumped = true; jt = !!sn; }
    else if (!on) { vy -= CUBE.g * CUBE.DTS; if (vy < -15) vy = -15; }
    x += CUBE.X; y += on || jt ? 0 : vy * CUBE.DTS; const t = sup() * 30;
    if (on && t < y) on = false; if (y < t - 10) return { ok: false, why: "wall" };
    if (!on && vy <= 0 && y <= t) { y = t; on = true; vy = 0; }
    if (on && sn) x = snapStep(sn, T, x, y);
    if (on && jumped && land == null) { land = x / 30; if (sn) snL = { ref: sn.ref, d: sn.d, off: sn.off }; }
    if (y < -60) return { ok: false, why: "pit" };
    for (const h of haz) if (h.r ? (x - h.cx) ** 2 + (y + 15 - h.cy) ** 2 < (15 + h.r + SAW_PAD) ** 2 : x + 15 > h.x0 && x - 15 < h.x1 && y + 30 > h.y0 && y < h.y1) return { ok: false, why: "hazard" }; }
  if (p != null && !jumped) return { ok: false, why: "no jump" };
  return { ok: true, land, sn: snL, end: sn }; }
// does a held button (a jump the moment it lands, again and again, from c0) get past c1 alive?
function heldLands(T, haz, c0, c1) { const out = []; let x = c0;
  for (let k = 0; k < 30 && x < c1; k++) { const r = cubeTry(T, haz, x, x, x + 4.5); if (!r.ok || r.land == null || r.land <= x) break; x = r.land; out.push(x); }
  return out; }
function heldClears(T, haz, c0, c1) { let x = c0;
  for (let k = 0; k < 30 && x < c1; k++) { const r = cubeTry(T, haz, x, x, x + 4.5); if (!r.ok) return false; if (r.land == null || r.land <= x) return true; x = r.land; }
  return true; }
// the timing window of a press at p: the run of ticks around it that still clears [c0, c1] -> {e, l} ticks early / late
function cubeWin(T, haz, c0, p, c1, max = 60) { const t = CUBE.X / 30; if (!cubeTry(T, haz, c0, p, c1).ok) return null;
  let e = 0, l = 0; while (e < max && cubeTry(T, haz, c0, p - (e + 1) * t, c1).ok) e++; while (l < max && cubeTry(T, haz, c0, p + (l + 1) * t, c1).ok) l++;
  return { e, l }; }

// THE TIER'S RHYTHM (genstudy cycle 1, 2026-11-29: the cube types asked the same inputs a second at every tier --
// closecube 0.83 easy to extreme, staircase 1.25 -- so a harder tier was only tighter windows). A click gap scales with
// the tier, easy x1, harder x0.6, extreme x0.44, never under x0.3 (Evgeni: "requiered cps/timings for the difficulties
// (they differ gradually ... a path to add more difficulties)").
const tierGap = mix => Math.max(0.3, mix(1, 0.6));
// CUBE PRESS RATE BY TIER (the tower thread, 2026-11-29: "the cube section generators top out at about 1 press per second
// at any tier ... make press rate scale with tier, measured against the main levels' cube press rates"). The rhythm was a
// press-to-press gap the jump's own air time (~0.43 s) already swallowed from normal up, so every tier ran at the same
// pace. Now the gap is counted from the LANDING: easy walks ~0.4 s on each floor, harder ~0.08 s, extreme jumps almost the
// tick it lands -- ~1.2 presses/s at easy up to ~2 at extreme (the mains' cube pieces: 1.35-1.65, intense stretches 2.1-2.5
// with orbs). CLOSECUBE keeps its old rhythm (~0.8/s at every tier): its limit is the gravity pair -- no jump may cross a
// flip, ~1 s with no press around each portal -- and moving the portal to the last landing let a held button ride 100% of
// the pieces (gencheck heldride, hard up), so a faster close corridor needs another way past its portals (open). One gap per generation (its click style), +-15% a click, a rest (x1.6-2) one click in 8 at easy, 1 in 30 at
// extreme. tools/gencps.js measures it; gencheck "slowcube" flags a cube piece under its tier's rate (CUBE_CPS).
// NOT HELD THROUGH at that pace (gencheck heldride, hard up): a held button jumps the tick it lands, so a press closer to the
// landing than its window's early side is one a hold also makes. From hard up the press waits past the early side of the last jump's window (+5 ticks), and an obstacle a hold from the
// last landing also clears is the last choice among the candidates; easy / normal may be held.
const holdGapOf = d => { const on = d >= TIERS.hard - 1e-9, f = on ? w => w ? (w.e + 5) * CUBE.X / 30 : 0 : () => 0; f.on = on; return f; };
const cubeAfter = (R, d, style) => { const g0 = R.pick([0.7, 0.85, 1, 1.2]) * 0.4 * Math.exp(-1.6 * d), rest = 0.12 - 0.065 * Math.min(1.4, d);
  return c => Math.max(0.05, g0 * (0.85 + R() * 0.3) * (R.chance(rest) ? 1.6 + R() * 0.4 : 1) / style.pace(c)) * COLS_PER_SEC; };
// THE FIRST CLICK SOONER, THE LAST LATER (Evgeni 2026-11-30: "those cube sections are so bad with so little cps compared to
// some other modes"): a 5.8 s cube piece spent 1.3-3.2 s with no press -- the first click 4-6 columns in, the loop stopping
// 8-11 columns before the end -- ~30-55% of it idle, so its presses/s sat at 1.0-1.6 while the rate between its clicks was
// ~1.9-2.1. Now the first click comes 2-3 columns in (the join gives its own 0.25 s of calm) and opencube plays on to 5
// columns from its end. tools/gencps.js before / after in knowledge/section_types.md "Cube press rate".
const cubeLead = R => R.int(2, 3) + 0.5;
// a speed (o.speed: blocks a second over 1x's, as typebuild / the layout lab pass it) -> its name ("2x")
const SPEED_BPS = { "0.5x": 8.372, "1x": 10.386, "2x": 12.914, "3x": 15.6 };
function speedName(sp) { sp = +sp || 1; let best = "1x", bd = 9; for (const [k, v] of Object.entries(SPEED_BPS)) { const dd = Math.abs(v / SPEED_BPS["1x"] - sp); if (dd < bd) { bd = dd; best = k; } } return best; }
// WHERE THE JOIN SETS THE PLAYER DOWN (2026-12-03, Evgeni's layout lab: spider corridors at 2x "plan dies at col 5.9"): the
// join before a piece drops the player in from the air, and it lands further in the faster it goes -- measured with
// lib/planreplay.js on a flat floor, no press (ball / spider 1.4 / 3.3 / 6.2 / 9.4 columns at 0.5x / 1x / 2x / 3x; cube /
// robot 0.8 / 1.9 / 3.6 / 5.8). A first press before it is a press in the air: the way in must run past it.
function arriveCol(mode, sp) { const n = speedName(sp), roll = mode === "ball" || mode === "spider";
  return (roll ? { "0.5x": 1.4, "1x": 3.3, "2x": 6.2, "3x": 9.4 } : { "0.5x": 0.8, "1x": 1.9, "2x": 3.6, "3x": 5.8 })[n]; }
const CUBE_CPS = { easy: 0.7, normal: 0.9, hard: 1.05, harder: 1.2, insane: 1.25, extreme: 1.3 };   // gencheck "slowcube": the floor per tier (presses/s over the piece)
// TIGHT PITS (genstudy 2026-11-29: a jump over 1-3 spikes or a 2-3 pit has a window of 35 ticks at best, ~145 ms, so
// insane / extreme were as loose as harder -- gencheck "loose" on 13 of 17 types): from hard up a pit can carry a spike on
// its near lip (a late take-off hits it), on its far lip (an early landing does) or both; the candidates' score picks
// the one whose window is nearest the tier's
const TIGHTPITS = mix => mix(0, 1) >= 0.65 ? [["pitL", 2], ["pitR", 2], ["pitL", 3], ["pitR", 3], ["pitLR", 2], ["pitLR", 3]] : [];
// OPEN CUBE, presses first. The idea stays: open sky, platforms at changing heights over spike pits. Now: each click is a
// jump whose landing height is drawn first (up 1-2 rows, the same, down 1-3), the arc found, the platform put where it comes
// down. Same-height jumps with no gap get a spike to jump (so the click is needed); drops a walk-off would also reach get a
// spike where the walk-off lands. Rhythm: a gap of 0.45-1 s between clicks (shorter at harder), on half beats with a bpm.
// Window: the late and early edges, ~1.6 columns each at easy (~150 ms), ~0.6 at harder.
CONCEPT.opencube = "open sky: jumps from platform to platform at changing heights over spike pits, built from the clicks";
GEN.opencube = o => { const { R, mix, W, H, G, beatCols, style, onBeat, entry } = ctx(o, 8), half = 0;   // beats: onBeat picks each press
  const late = mix(1.6, 0.6), early = mix(1.6, 0.6), hiRow = H - 2;   // the player's row: 1 (on the ground) .. H - 2
  // one base gap per generation (its click style), each click +-15% around it, a rest (x1.6-2) one click in 8
  const after = cubeAfter(R, mix(0, 1), style);   // columns from a landing to the next press (CUBE PRESS RATE BY TIER)
  const surf = [{ r: entry(1, H - 3), c0: 0, c1: null }], presses = [];   // r: the row the player runs in (block under it at r - 1)
  let x = onBeat(cubeLead(R), 2.5), tgt = null;   // the first click's column; tgt: tall maps head for it
  while (x < W - 5) { const s = surf[surf.length - 1];
    // where it lands: a height step drawn first, toward the middle more often, the edges now and then
    // tall maps: head for a far target row (up in 1-2 row steps, down in drops), a new one once reached
    let dh = R.pick([2, 1, 1, 0, -1, -1, -2, -3]);
    if (H > 10) { if (tgt == null || Math.abs(tgt - s.r) < 2) tgt = s.r < H / 2 ? R.int(Math.ceil(H * 0.6), hiRow) : R.int(1, Math.floor(H * 0.35));
      if (R.chance(0.8)) dh = tgt > s.r ? R.pick([1, 2, 2]) : -R.pick([1, 2, 3]); } if (s.r + dh < 1 || s.r + dh > hiRow) dh = clamp(-dh, -3, 2); const r = clamp(s.r + dh, 1, hiRow);
    const arc = cubeArc(x * 30, (s.r) * 30, r); if (!arc || arc.land > W - 2) break;
    if (r > s.r && (arc.up == null || arc.top < r + 0.1)) { x += 1; continue; }   // out of a jump's reach: draw again
    let e = early; if (arc.up != null) e = Math.min(e, arc.land - arc.up - 0.6);   // an up-landing: the platform's side must be under the arc
    s.c1 = Math.floor(x + late); presses.push(+x.toFixed(2));
    const c0 = Math.ceil(arc.land - Math.max(0.3, e));
    if (r === s.r && c0 <= s.c1 + 1) {   // no gap: one floor, a spike to jump where the arc is high
      const sp = Math.round(x + 2); G.put(sp, r, "^"); s.c1 = null; }
    else { // A SPIKE ON THE LIP (Evgeni 2026-11-28: "a spike on that cliff will force us to a bit more specific path ...
      // happens in robot/cube sometimes"): the take-off platform's last column (or one more) carries a spike the jump
      // clears by 4 units, so it can't come late or walk off (85%; not where the next platform starts right after)
      for (const k of [Math.max(s.c1, Math.floor(x) + 1), Math.max(s.c1, Math.floor(x) + 1) + 1]) {
        if (k >= c0 - 1 || k > W - 4) break; let px = x * 30, py = s.r * 30, vy = CUBE.J, ok = true;
        for (let n = 0; n < 200 && px - 15 < (k + 1) * 30; n++) { vy = Math.max(-15, vy - CUBE.g * CUBE.DTS); px += CUBE.X; py += vy * CUBE.DTS;
          if (px + 15 > k * 30 + 8 && px - 15 < k * 30 + 22 && py < s.r * 30 + 25) { ok = false; break; } }
        if (ok) { s.c1 = k; G.put(k, s.r, "^"); s.lip = true; break; } }
      // no room for a spike on the lip itself (a jump up from the platform's last column): a SUNKEN spike in the gap right
      // past it, its tip under the lip (a block under it), so a late take-off walks off into it; never under a drop's arc
      if (!s.lip && r >= s.r && s.r >= 2 && s.c1 + 1 < c0 && s.c1 + 1 <= W - 4) { G.put(s.c1 + 1, s.r - 1, "^"); G.put(s.c1 + 1, s.r - 2, "#"); }
      surf.push({ r, c0: Math.max(c0, s.c1 + 1), c1: null });
      // a drop a walk-off would also make: a spike where the walk-off lands, if the jump lands further on
      if (r < s.r) { const f = cubeFall((s.c1 + 1) * 30, s.r * 30, r); if (f != null && f >= c0 && f < arc.land - 1.2) G.put(Math.floor(f), r, "^"); } }
    x = onBeat(arc.land + Math.max(1, after(arc.land)), arc.land + 1);   // the next click: the rhythm's gap after this one
  }
  surf[surf.length - 1].c1 = W - 1;
  // draw: the ground is blocks where the path runs on it, spikes in groups (a saw now and then) where it doesn't
  const onGround = Array(W).fill(false);
  surf.forEach((t, i) => { const c1 = t.c1 == null ? (surf[i + 1] ? surf[i + 1].c0 - 1 : W - 1) : t.c1;
    if (t.r <= 1) for (let c = t.c0; c <= c1; c++) onGround[c] = true;
    else if (t.r <= 3 || i === 0 || R.chance(0.4)) G.box(t.c0, c1, 0, t.r - 1); else G.box(t.c0, c1, t.r - 1, t.r - 1); });   // the entry stands on the ground
  for (let c = 0; c < W; c++) if (onGround[c]) G.put(c, 0, G.rows()[H - 1][c] === "." ? "#" : G.rows()[H - 1][c]);
  for (let c = 0; c < W; c++) if (!onGround[c] && G.rows()[H - 1][c] === ".") G.put(c, 0, R.chance(0.08) ? "o" : "^");
  return { map: G.rows(), mode: "cube", presses }; };

// CLOSER CUBE, presses first. The idea stays: a low corridor (the ceiling 5 rows over the floor), floor hazards to jump and
// hanging spikes out of step with them. Now the clicks come first: a press on the rhythm (or the beat), its jump played in
// the page's cube physics (cubeTry), and the hazard under it -- 1-3 spikes or a 2-3 wide pit -- picked and placed so the
// press's timing window is near the tier's size and about centred on it. Between jumps a hanging spike comes down a row
// (a block at f+4, the spike at f+3): walking passes under it, a jump there (a stray press, or a held button) hits it.
// Taller than 8 rows the corridor climbs and comes back: a press lands on a floor a row up, a walk-off takes it a row down
// (Evgeni: the whole height). A gravity pair flips play onto the ceiling for the middle third: the same plan, mirrored.
CONCEPT.closecube = "a low ceiling with hanging spikes out of step with floor hazards; a gravity pair flips play onto the ceiling";
const spikeBox = (c, r) => ({ x0: c * 30 + 12, x1: c * 30 + 18, y0: r * 30 + 9, y1: r * 30 + 21 });
GEN.closecube = o => { const { R, mix, W, H, G, style, onBeat, beats, entry } = ctx(o, 8), TPC = 30 / CUBE.X;
  // the gravity pair: the middle third; in tall maps a short one (12 columns) late, so the climb has the rest of the room
  // (the corridor can't step while upside down: the plan runs upright and is drawn mirrored)
  const gp = H > 10 ? (W >= 40 ? [Math.round(W * 0.62), Math.round(W * 0.62) + 12] : null) : gravPair(W);
  const fl = c => gp && c > gp[0] - 1 && c < gp[1] + 1;   // in the flipped span (planned as if upright, drawn mirrored)
  const target = mix(64, 24), hi = H - 6;   // the window to aim for (ticks, early + late); the floor's top row
  const f = Array(W + 12).fill(0), T = Array(W + 12).fill(1), haz = [], draw = [], presses = [], wins = [];
  const setF = (c, h) => { for (let x = c; x < f.length; x++) { f[x] = h; T[x] = h + 1; } };
  setF(0, entry(0, hi));   // the corridor comes in at a random height (its floor's top row)
  const gap0 = R.pick([0.4, 0.5, 0.6, 0.7].map(v => v * tierGap(mix)));
  const gapS = c => gap0 * (0.85 + R() * 0.3) * (R.chance(0.12) ? 1.3 + R() * 0.2 : 1) / style.pace(c);   // a rest 1.3-1.5x (was 1.6-2x: 1.6 s gaps)
  const portals = gp ? [gp[0], gp[1]] : [];
  const nearP = (a, b) => portals.some(g => b > g - 1.5 && a < g + 3.5);   // a jump or hazard across a portal's flip
  let x = onBeat(cubeLead(R), 2.5), tgt = null, lastStep = -9, settle = 0; const pulled = new Set();
  while (x < W - 7) {
    // NO EMPTY SPACE ROUND THE GRAVITY PAIR (Evgeni 2026-12-02: "we have too much space"; tools/edgetail.js: closecube's longest
    // gap 1.6 s, at its G and N): the jump before a portal may land up to a column before it (its arc, not a fixed 5 columns),
    // and the first press after it comes as soon as the flip has landed (~3.3 columns), not 4.6-6.1
    { const a0 = cubeArc(x * 30, 0, 0), land = a0 ? a0.land : x + 5;
      const g = portals.find(g => land + 1 > g - 1.5 && x - 1 < g + 3.5 && x < g + 3.2);   // a press 3.2+ past the portal is after its flip landed
      // before the portal: pull the press back so its jump lands by the portal's edge, when the last landing leaves room
      // (it did: 7-9 empty columns ran up to the G), else past the flip
      if (g != null && x < g && land <= g - 1) { }   // lands a column before it: a jump here is fine
      else if (g != null && x < g) { let x2 = x - (land - (g - 1)) - 0.1;
        // with a song the pulled press goes on the latest beat at or before that spot (at easy / calibrated low tiers the pull
        // fired and took the press off the beat: tests/sectiongen.js "beats closecube")
        if (beats) { const bb = beats.filter(b => b.c <= x2 + 1e-6 && b.c >= settle + 0.35 && b.c > x - 4); x2 = bb.length ? bb[bb.length - 1].c : -1e9; } if (!pulled.has(g) && x2 >= settle + 0.35 && x2 > x - 4) { pulled.add(g); x = x2; } else { x = onBeat(g + 3.3 + R() * 0.8, g + 3.21); continue; } }
      else if (g != null) { x = onBeat(g + 3.3 + R() * 0.8, g + 3.21); continue; } }
    const h = f[Math.floor(x)];
    // tall maps: head for a far target height; a jump up a row now and then, a walk-off a row down
    let up = false;
    // (over 12 rows the steps come quicker, so a minute-long corridor reaches the far rows: 2026-11-28, Evgeni "try to extend
    // the generators to use full height when possible"; at 20 rows the floor stayed in rows 2-13)
    const tallC = H > 12, stepGap = tallC ? 4 : 6, stepP = tallC ? 0.8 : 0.6;
    if (H > 8 && !fl(x) && x - lastStep > stepGap) { if (tgt == null || tgt === h) tgt = h < hi / 2 ? R.int(Math.ceil(hi / 2), hi) : R.int(0, Math.floor(hi / 2));
      if (tgt > h && R.chance(stepP)) up = true;
      else if (tgt < h && R.chance(stepP) && x - settle > 3.5) {   // a walk-off between two presses: the floor drops a row
        const m = Math.ceil(x - 2.2); if (m > settle + 1) { setF(m, h - 1); lastStep = m; const fc = cubeFall((m + 0.5) * 30, 30, 0);
          settle = fc ?? m + 2; x = onBeat(Math.max(x, settle + 1.2), settle + 1); continue; } } }
    // candidates: (kind, size, where), each scored by how far its window is from the target and how off-centre it is
    const base = { T: T.slice(), haz: haz.slice() }, cands = [];
    const arc = cubeArc(x * 30, 0, 0); if (!arc || arc.land > W - 3) break;
    const opts = up ? [["up", 1]] : [["sp", 1], ["sp", 2], ["sp", 3], ["pit", 2], ["pit", 3], ...TIGHTPITS(mix)], a1 = up ? cubeArc(x * 30, 0, 1) : null;
    for (const [k, n] of opts) for (let off = -1.5; off <= 1.5; off += 0.5) {
      const T2 = base.T.slice(), H2 = base.haz.slice(), mid = (x + arc.land) / 2 + off; let s = Math.round(mid - n / 2), keep;
      if (k === "sp") { for (let i = 0; i < n; i++) H2.push(spikeBox(s + i, h + 1)); keep = () => { for (let i = 0; i < n; i++) draw.push([s + i, h + 1, "^"]); }; }
      else if (k.startsWith("pit")) { const lips = (k.includes("L") ? [s - 1] : []).concat(k.includes("R") ? [s + n] : []);
        for (let i = 0; i < n; i++) { T2[s + i] = -9; H2.push(spikeBox(s + i, h)); } for (const q of lips) H2.push(spikeBox(q, h + 1));
        keep = () => { for (let i = 0; i < n; i++) { T[s + i] = -9; draw.push([s + i, h, "^"]); } for (const q of lips) draw.push([q, h + 1, "^"]); }; }
      else { // a floor a row up: it starts under the arc's way down (past where the arc rises over that row)
        if (!a1 || a1.up == null) continue; s = Math.ceil(a1.land - 1 + off * 0.4); if (s <= a1.up + 0.6 || s <= x + 1 || h + 1 > hi) continue; for (let c = s; c < T2.length; c++) T2[c] = h + 2; keep = () => { setF(s, h + 1); lastStep = s; }; }
      const L = cubeTry(T2, H2, x - 2, x, arc.land + 2.5); if (!L.ok) continue;
      const w = cubeWin(T2, H2, x - 2, x, Math.max(arc.land + 2.5, L.land + 1.5)); if (!w) continue;
      // each side of the window at least 6 ticks (25 ms): at insane (target 16 ticks) a press 2-3 ticks from its window's
      // edge died in the real physics upside down (gencheck --tier insane, 3 of 6 pieces at col 16-34)
      const tot = w.e + w.l, cen = Math.abs(w.e - w.l) / Math.max(1, tot); if (Math.min(w.e, w.l) < 6) continue;
      cands.push({ sc: Math.abs(tot - target) / target + cen * 0.8 + R() * 0.15, w, keep, k, n, s, land: L.land, T2, H2 }); }
    // (just before a portal: a finer step, so a jump that still lands before it is found)
    if (!cands.length) { x = portals.some(g => g > x && g - x < 8) ? x + 0.3 : onBeat(x + 1, x + 0.5); continue; }
    cands.sort((a, b) => a.sc - b.sc); const c = cands[0];
    c.keep(); haz.splice(0, haz.length, ...c.H2);
    presses.push(+x.toFixed(4)); wins.push(c.w); settle = c.land;
    x = onBeat(x + gapS(x) * COLS_PER_SEC, c.land + 0.6);
  }
  // hanging spikes come down between jumps (out of step with the floor's): a block at f+4, the spike at f+3. Kept only if
  // every planned press still clears and keeps most of its window
  const runs = presses.map((p, i) => [p, wins[i]]);
  for (let i = 0; i + 1 < presses.length; i++) { const a = presses[i], b = presses[i + 1];
    const la = cubeTry(T, haz, a - 2, a, b - 0.2).land; if (la == null || b - la < 3.2 || !R.chance(mix(0.6, 0.9))) continue;
    const g = Math.round((la + b) / 2 - 0.5); if (portals.some(q => Math.abs(q - g) < 4)) continue;
    const hh = f[g]; if (f[g - 1] !== hh || f[g + 1] !== hh || T[g] < 0) continue;
    const H2 = haz.concat([spikeBox(g, hh + 3), { x0: g * 30, x1: g * 30 + 30, y0: (hh + 4) * 30, y1: (hh + 5) * 30 }]);
    const okAll = [i, i + 1].every(j => { const p = presses[j], w0 = wins[j], w = cubeWin(T, H2, p - 2, p, (presses[j + 1] ?? W) - 0.3);
      return w && w.e + w.l >= 0.7 * (w0.e + w0.l); });
    if (okAll) { haz.push(...H2.slice(-2)); draw.push([g, hh + 3, "v"], [g, hh + 4, "#"]); } }
  // draw: the floor up to f, the ceiling from f+5; in the flipped span every row mirrors about the corridor's middle
  const mir = (c, r, ch) => fl(c) ? [2 * f[c] + 5 - r, ch === "^" ? "v" : ch === "v" ? "^" : ch] : [r, ch];
  for (let c = 0; c < W; c++) { if (fl(c)) { G.box(c, c, 0, f[c] + 0); if (T[c] >= 0) G.box(c, c, f[c] + 5, H - 1); else { G.box(c, c, f[c] + 6, H - 1); } }
    else { if (T[c] >= 0) G.box(c, c, 0, f[c]); else if (f[c] > 0) G.box(c, c, 0, f[c] - 1); G.box(c, c, f[c] + 5, H - 1); } }
  for (const [c, r, ch] of draw) { const [rr, cc] = mir(c, r, ch); G.put(c, rr, cc); }
  if (gp) { G.put(gp[0], f[gp[0]] + 2, "G"); G.put(gp[1], f[gp[1]] + 3, "N"); }
  return { map: G.rows(), mode: "cube", presses }; };

// STAIRCASE, PRESSES FIRST (2026-11-27). The idea stays: climb a row a jump to a top landing, a G portal drops the cube
// onto a bar along the top, it goes down a staircase hanging from the top (each step a row nearer the floor), an N at
// its last step drops it to the floor, and the climb starts again; with no room for that, it walks back down. Now the
// presses come first, on the rhythm or the beat: each one a jump onto a step a row up whose edge is placed where the
// press's measured window (cubeWin) is near the tier's and about centred -- an early press lands short and walks into
// the step, a late one hits its side -- or, now and then, a jump over a spike or a pit on a landing. The hanging part is
// planned the same way, upright, and drawn mirrored (a row up there is a row down in the map).
CONCEPT.staircase = "climb a step at a time to a landing, then a gravity portal: down the steps hanging from the top, upside down, and back; hazards on some landings";
GEN.staircase = o => { const { R, mix, W, H, G, style, onBeat, entry } = ctx(o, 9);
  // the window to aim for; the top level upright / hanging (the hanging stairs come down 4-6 rows: in tall maps the climb
  // covers the height, and the way down still fits the section)
  const target = mix(64, 24), topU = H - 4, topM = Math.min(H - 6, R.int(4, 6));
  const N = W + 12, f = Array(N).fill(0), T = Array(N).fill(1), mir = Array(N).fill(false), haz = [], draw = [], presses = [], wins = [], portals = [];
  const setF = (c, h) => { for (let x = c; x < N; x++) { f[x] = h; T[x] = h + 1; } };
  setF(0, entry(0, Math.max(0, topU - 3)));   // it comes in at a random height, with a climb still ahead
  const after = cubeAfter(R, mix(0, 1), style), holdGap = holdGapOf(mix(0, 1));   // columns from a landing to the next press (CUBE PRESS RATE BY TIER)
  let x = onBeat(R.int(4, 6) + 0.5, 3.5), dir = 1, flips = 0, settle = 0, lastStep = -9, hangFrom = null, chain = 0, chainN = 2, prevJ = null;
  const blockHold = (o.holds ?? (mix(0, 1) >= TIERS.hard - 1e-9 ? "block" : "allow")) === "block";
  // the walk that beats a held button: 1.7-2.5 columns at hard, down to 1.25-1.7 at extreme (CUBE PRESS RATE BY TIER: the
  // fixed walk held the climb at ~1.2 presses/s whatever the tier; the head-hit ceiling over it still catches a hold)
  const hw = Math.max(0, mix(0, 1) - TIERS.hard), holdWalk = () => 1.7 - hw * 0.65 + R() * (0.8 - hw * 0.5); holdWalk.min = 1.6 - hw * 0.5;
  while (x < W - 6) { const h = f[Math.floor(x)], m = mir[Math.floor(x)], top = m ? topM : topU;
    // the turn at the top: upright -> G and the hanging staircase (if there is room), hanging -> N back to the floor
    // (hanging near the section's end: back down now, whatever the level, so the section ends upright on the floor)
    if ((h >= top && dir > 0) || (m && x > W - 12)) {
      if (!m && (flips === 0 || R.chance(0.5)) && x + (topM + 1) * 5.5 + 10 < W) { const g = Math.ceil(Math.max(x - 1.5, settle + 1));
        flips++; portals.push([g, H - 3, "G"]); for (let c = g; c < N; c++) mir[c] = true; setF(g, 0); hangFrom = g;
        settle = (cubeFall(0, 30, 0) ?? 1.5) + g; dir = 1; x = onBeat(settle + 1.2, settle + 1); continue; }
      if (m) { const g = Math.ceil(Math.max(x - 1.5, settle + 1)); portals.push([g, H - 3 - h, "N"]);
        for (let c = g; c < N; c++) mir[c] = false; setF(g, 0); draw.push(["floor", hangFrom, g]);
        settle = (cubeFall(0, (H - 3 - h) * 30 - 30, 0) ?? 3) + g; dir = 1; x = onBeat(settle + 1.2, settle + 1); continue; }
      dir = -1; }
    if (dir < 0 && h <= 0) dir = 1;
    // going down (upright, no room to flip): a walk-off a row down between presses
    // (at a fast pace -- extreme, 178 bpm -- the next press always came under 3.5 columns after the landing, so the walk-off
    // never happened and the top went flat to the end with spike pairs: Evgeni 2026-11-28, seed 50004, 200 cols; now the
    // press waits for the walk-off most of the time)
    if (dir < 0 && x - settle <= 3.5 && R.chance(mix(0.7, 0.45))) x = onBeat(settle + 3.6, settle + 3.55);
    if (dir < 0 && x - settle > 3.5) { const c = Math.ceil(x - 2.2); if (c > settle + 1) { setF(c, h - 1); lastStep = c;
        settle = cubeFall((c + 0.5) * 30, 30, 0) ?? c + 2; x = onBeat(Math.max(x, settle + 1.2), settle + 1); continue; } }
    // BIG FALLS (Evgeni 2026-11-28 on the catalogue: "these straicases just go up, they should do some bigger falls at times
    // to 'lose' height"): now and then, climbing upright, the floor drops 2-4 rows -- a walk-off between two presses, no click
    if (dir > 0 && !m && h >= 3 && chain === 0 && R.chance(o.bigFall ?? 0.2)) { const c = Math.ceil(x - 2.2);
      if (c > settle + 1) { const k = R.int(2, Math.min(4, h)); setF(c, h - k); lastStep = c;
        settle = cubeFall((c + 0.5) * 30, 30 * k, 0) ?? c + 3; x = onBeat(Math.max(x, settle + 1.2), settle + 1); continue; } }
    const up = dir > 0 && h < top && (chain > 0 || R.chance(mix(0.85, 0.75))), arc = cubeArc(x * 30, 0, 0), a1 = cubeArc(x * 30, 0, 1);
    if (!arc || arc.land > W - 3) break;
    // SPIKES BEFORE A STEP (Evgeni 2026-11-28: "it is common to put 0,1,2 spikes just before the staircase jump. it sometimes
    // even helps as it makes the gameplay more clear"): an up-jump takes 0, 1 or 2 spikes on its floor right before the
    // step (soft: drawn 0.5 / 0.4 / 0.1 easy to 0.35 / 0.4 / 0.25 harder; measured on the steps, 60 draws: 0 / 1 / 2 = 32 / 32 / 36%, the landings' own spike pairs count too), a count that doesn't fit the arc falls back to fewer
    const nSp = up ? (u => u < mix(0.5, 0.35) ? 0 : u < mix(0.9, 0.75) ? 1 : 2)(R()) : 0;
    // (no 1-wide pit: a cube walks over a 30-unit gap in the game and the real sim, so its spike asked for a free click --
    // Evgeni 2026-11-28: "this is a death in the simu? i dont think it is in the game")
    const opts = up ? [...Array(nSp + 1).keys()].reverse().map(ns => ["up", 1, ns]) : [["sp", 1], ["sp", 2], ["pit", 2], ["pit", 3]], cands = [];
    for (const [k, n, ns = 0] of opts) for (let off = -1.5; off <= 1.5; off += 0.5) {
      const T2 = T.slice(), H2 = haz.slice(); let s = Math.round((x + arc.land) / 2 + off - n / 2), keep;
      if (k === "sp") { for (let i = 0; i < n; i++) H2.push(spikeBox(s + i, h + 1)); keep = () => { for (let i = 0; i < n; i++) draw.push([s + i, h + 1, "^"]); }; }
      else if (k === "pit") { if (h < 1 && !m) continue; for (let i = 0; i < n; i++) { T2[s + i] = -9; H2.push(spikeBox(s + i, h)); } keep = () => { for (let i = 0; i < n; i++) { T[s + i] = -9; draw.push([s + i, h, "^"]); } }; }
      else { if (!a1 || a1.up == null) continue; s = Math.ceil(a1.land - 1 + off * 0.4); if (s <= a1.up + 0.6 || s <= x + 1) continue;
        if (ns && s - ns < x + 1.2) continue;   // the spikes stand past the take-off
        for (let c = s; c < N; c++) T2[c] = h + 2; for (let i = 1; i <= ns; i++) H2.push(spikeBox(s - i, h + 1));
        keep = () => { setF(s, h + 1); lastStep = s; for (let i = 1; i <= ns; i++) draw.push([s - i, h + 1, "^"]); }; }
      const c0 = Math.max(x - 2, settle), L = cubeTry(T2, H2, c0, x, arc.land + 2.5); if (!L.ok) continue;
      // spikes before a step: the jump over them lands a full column onto the step, never on its lip (Evgeni 2026-11-28,
      // basic staircase 100 x 18 harder seed 12 x2: "the last jump here" seems "bit too hard" -- two spikes, then the step's edge)
      if (k === "up" && ns && L.land - s < 1.0) continue;
      // and the jump before still lands where it did: a step built in its arc's way made it a 2-row rise over a short step
      // (seed 1 easy: a 4-column step flown over onto the next one)
      if (prevJ) { const Lp = cubeTry(T2, H2, prevJ.c0, prevJ.x, prevJ.end); if (!Lp.ok || Math.abs(Lp.land - prevJ.land) > 0.3) continue; }
      const w = cubeWin(T2, H2, c0, x, Math.max(arc.land + 2.5, L.land + 1.5)); if (!w) continue;
      const tot = w.e + w.l, cen = Math.abs(w.e - w.l) / Math.max(1, tot);
      cands.push({ sc: Math.abs(tot - target) / target + cen * 0.8 + R() * 0.15 - (ns === nSp ? 0.6 : 0), w, keep, land: L.land, H2, up: k === "up" }); }
    // NO DEAD RUN (Evgeni 2026-12-02: "we have too much space"; tools/edgetail.js: seed 202 at harder walked 68 columns, 6.6 s, with
    // no press): the check that the jump before still lands where it did refused every candidate once that jump was behind --
    // its replay ran on to prevJ.end over the new floor. Past its landing it is dropped and the same spot tried again
    if (!cands.length && prevJ && x > prevJ.land + 0.5) { prevJ = null; continue; }
    if (!cands.length) { x = onBeat(x + 1, x + 0.5); continue; }
    cands.sort((a, b) => a.sc - b.sc); const c = cands[0]; c.keep(); haz.splice(0, haz.length, ...c.H2);
    presses.push(+x.toFixed(4)); wins.push(c.w); prevJ = { c0: Math.max(x - 2, settle), x, end: arc.land + 2.5, land: c.land }; settle = c.land;
    // up-jumps chain (1-3 in a row, a jump right off each landing), then a landing walked on the rhythm's gap
    // (holds blocked, from hard up: a walk of 1.7-2.5 columns on each step before the next jump, so a held button -- which jumps
    // the tick it lands -- takes off early)
    if (c.up && chain < chainN) { chain++; x = blockHold ? onBeat(c.land + holdWalk(), c.land + holdWalk.min) : onBeat(c.land + 0.25 + R() * 0.5, c.land + 0.2); }
    else { chain = 0; chainN = R.int(1, 3); x = onBeat(c.land + Math.max(0.6, after(c.land), holdGap(c.w)), c.land + 0.6); }
    // and (holds blocked) a low ceiling over the walk after an up-jump, two rows over the step (one open row: the walking
    // cube passes under it, a held one jumping the tick it lands hits it with its head), from the landing for up to 2
    // columns, ending before the planned jump
    if (blockHold && c.up) { const a = Math.ceil(c.land - 0.2), b = Math.min(a + 1, Math.floor(x - 0.9)), hs = f[Math.floor(c.land + 0.01)];
      if (b >= a && hs + 3 <= (m ? topM + 3 : H - 2)) for (let q = a; q <= b; q++) { draw.push([q, hs + 3, "#"]); haz.push({ x0: q * 30, x1: q * 30 + 30, y0: (hs + 3) * 30, y1: (hs + 4) * 30 }); } } }
  // draw: upright columns blocks from the ground to f (a pit: its spike row on the blocks under it); hanging columns the
  // same mirrored from the top, over a low floor with spikes where an early fall would land
  const wr = (c, r) => mir[c] ? H - 1 - r : r, wch = (c, ch) => mir[c] ? (ch === "^" ? "v" : ch === "v" ? "^" : ch) : ch;
  for (let c = 0; c < W; c++) { const lo = T[c] >= 0 ? f[c] : f[c] - 1; if (lo >= 0) { const a = wr(c, 0), b = wr(c, lo); G.box(c, c, Math.min(a, b), Math.max(a, b)); } }
  for (const d of draw) if (d[0] === "floor") { const [, a, b] = d; G.box(a, b + 6, 0, 0); for (let q = a + 2; q < b - 1; q += R.int(3, 5)) G.put(q, 1, "^"); }
  for (const d of draw) if (d[0] !== "floor") { const [c, r, ch] = d; G.put(c, wr(c, r), wch(c, ch)); }
  for (const [c, r, ch] of portals) G.put(c, r, ch);
  // hazards on the roof where the upright play is well below it (5 rows or more): a bar with spikes hanging in groups
  for (let c = 0; c < W; c++) if (!mir[c] && f[c] + 1 <= H - 6 && !portals.some(p => Math.abs(p[0] - c) < 3)) { G.put(c, H - 1, "#"); if (R.chance(0.35)) G.put(c, H - 2, "v"); }
  return { map: G.rows(), mode: "cube", presses }; };

// HANGING (cube), PRESSES FIRST (2026-11-29; the shape-first one made no plan at all: genstudy cycle 1, 36 of 36 "noplan").
// The idea stays: masses hang from the top over a floor with spike pits. Now the clicks come first, as in the closer cube:
// a press on the rhythm, its jump played in the page's cube physics (cubeTry), the floor hazard under it (1-2 spikes or a
// 2-3 wide pit) picked so the window is near the tier's size and centred. Then the masses: over each jump one hangs with its
// bottom a row over the arc's top (the jump passes just under it: a late or held second jump hits it), and in the walk
// between two jumps one comes down low, a spike under it a row over the cube's head (walking passes, a stray jump dies).
// Each mass is kept only while every planned press still clears and keeps most of its window. The floor climbs a row now
// and then in tall maps (a press onto a step), so play is not stuck at the bottom.
CONCEPT.hanging = "masses hang from the top over a floor with spike pits; jump just under the high ones, walk under the low ones";
GEN.hanging = o => { const { R, mix, W, H, G, style, onBeat, entry } = ctx(o, 12);
  const target = mix(64, 24), hi = Math.max(1, H - 7);   // the window to aim for (ticks); the floor's highest top row
  const f = Array(W + 12).fill(0), T = Array(W + 12).fill(1), haz = [], draw = [], presses = [], wins = [], lands = [];
  const setF = (c, h) => { for (let x = c; x < f.length; x++) { f[x] = h; T[x] = h + 1; } };
  setF(0, entry(0, hi));
  const after = cubeAfter(R, mix(0, 1), style), holdGap = holdGapOf(mix(0, 1));   // columns from a landing to the next press (CUBE PRESS RATE BY TIER)
  let x = onBeat(cubeLead(R), 2.5), lastStep = -9, settle = 0, tgt = null;
  while (x < W - 7) { const h = f[Math.floor(x)];
    // tall maps: head for a far floor height -- up a row a press, down a row a walk-off (gencheck "low": rows 5-8 of 12)
    let up = false;
    if (H > 9 && x - lastStep > 2.5) { if (tgt == null || tgt === h) tgt = h < hi / 2 ? R.int(Math.ceil(hi / 2), hi) : R.int(0, Math.floor(hi / 2));
      if (tgt > h && R.chance(0.7)) up = true;
      else if (tgt < h && R.chance(0.7) && x - settle > 3.5) { const m = Math.ceil(x - 2.2);
        if (m > settle + 1) { setF(m, Math.max(tgt, h - R.int(1, 2))); lastStep = m; const fc = cubeFall((m + 0.5) * 30, 30, 0); settle = fc ?? m + 2; x = onBeat(Math.max(x, settle + 1.2), settle + 1); continue; } } }
    const arc = cubeArc(x * 30, 0, 0); if (!arc || arc.land > W - 3) break;
    const opts = up ? [["up", 1], ...(tgt - h >= 2 && h + 2 <= hi ? [["up", 2]] : [])] : [["sp", 1], ["sp", 2], ["pit", 2], ["pit", 3], ...TIGHTPITS(mix)], cands = [];
    for (const [k, n] of opts) for (let off = -1.5; off <= 1.5; off += 0.5) {
      const T2 = T.slice(), H2 = haz.slice(), mid = (x + arc.land) / 2 + off; let s = Math.round(mid - n / 2), keep;
      if (k === "sp") { for (let i = 0; i < n; i++) H2.push(spikeBox(s + i, h + 1)); keep = () => { for (let i = 0; i < n; i++) draw.push([s + i, h + 1, "^"]); }; }
      else if (k.startsWith("pit")) { const lips = (k.includes("L") ? [s - 1] : []).concat(k.includes("R") ? [s + n] : []);
        for (let i = 0; i < n; i++) { T2[s + i] = -9; H2.push(spikeBox(s + i, h)); } for (const q of lips) H2.push(spikeBox(q, h + 1));
        keep = () => { for (let i = 0; i < n; i++) { T[s + i] = -9; draw.push([s + i, h, "^"]); } for (const q of lips) draw.push([q, h + 1, "^"]); }; }
      else { const a1 = cubeArc(x * 30, 0, n); if (!a1 || a1.up == null) continue; s = Math.ceil(a1.land - 1 + off * 0.4); if (s <= a1.up + 0.6 || s <= x + 1) continue; for (let c = s; c < T2.length; c++) T2[c] = h + 1 + n; keep = () => { setF(s, h + n); lastStep = s; }; }
      const L = cubeTry(T2, H2, x - 2, x, arc.land + 2.5); if (!L.ok) continue;
      const w = cubeWin(T2, H2, x - 2, x, Math.max(arc.land + 2.5, L.land + 1.5)); if (!w || Math.min(w.e, w.l) < 6) continue;
      const tot = w.e + w.l, cen = Math.abs(w.e - w.l) / Math.max(1, tot);
      cands.push({ sc: Math.abs(tot - target) / target + cen * 0.8 + R() * 0.15 + (holdGap.on && heldClears(T2, H2, Math.max(0, settle), arc.land + 2.5) ? 1 : 0),   // a hold clears it: last choice
        w, keep, H2, land: L.land }); }
    if (!cands.length) { x = onBeat(x + 0.5, x + 0.25); continue; }
    cands.sort((a, b) => a.sc - b.sc); const c = cands[0]; c.keep(); haz.splice(0, haz.length, ...c.H2);
    presses.push(+x.toFixed(4)); wins.push(c.w); lands.push(c.land); settle = c.land;
    x = onBeat(c.land + Math.max(0.6, after(c.land), holdGap(c.w)), c.land + 0.6); }
  // a mass (columns a..b, bottom row r, optionally a spike under it at column g): kept if every press still clears with
  // 70% of its window
  const massBox = (a, b, r) => ({ x0: a * 30, x1: (b + 1) * 30, y0: r * 30, y1: H * 30 });
  const tryMass = (extra) => { const H2 = haz.concat(extra);
    const ok = presses.every((p, j) => { const w = cubeWin(T, H2, p - 2, p, (presses[j + 1] ?? W) - 0.3); return w && w.e + w.l >= 0.7 * (wins[j].e + wins[j].l); });
    if (ok) haz.push(...extra); return ok; };
  const top = cubeArc(0, 0, 0).top;   // the jump's height in rows
  presses.forEach((p, i) => {
    // over the jump: the bottom a row over the arc's top, a few columns around its middle
    const mid = Math.round((p + lands[i]) / 2), h = Math.max(f[Math.floor(p)], f[Math.ceil(lands[i])]), r = Math.ceil(h + 1 + top + 1);
    if (r < H - 1 && R.chance(mix(0.75, 0.95))) { const a = mid - R.int(1, 2), b = mid + R.int(0, 2);
      if (tryMass([massBox(a, b, r)])) draw.push(["box", a, b, r]); }
    // in the walk to the next press: a low one, a spike under it a row over the cube's head
    const nx = presses[i + 1] ?? W - 2, la = lands[i]; if (nx - la < 3.4 || !R.chance(mix(0.5, 0.85))) return;
    const g = Math.round((la + nx) / 2 - 0.5), hh = f[g]; if (f[g - 1] !== hh || f[g + 1] !== hh || T[g] < 0 || hh + 4 >= H - 1) return;
    const a = g - R.int(0, 1), b = g + R.int(0, 1);
    if (tryMass([spikeBox(g, hh + 3), massBox(a, b, hh + 4)])) draw.push(["box", a, b, hh + 4], [g, hh + 3, "v"]); });
  for (let c = 0; c < W; c++) { if (T[c] >= 0) G.box(c, c, 0, f[c]); else if (f[c] > 0) G.box(c, c, 0, f[c] - 1); }
  for (const d of draw) if (d[0] === "box") G.box(d[1], d[2], d[3], H - 1); else G.put(d[0], d[1], d[2]);
  return { map: G.rows(), mode: "cube", presses }; };

// FLYING (ship). Idea: a floor and a ceiling that rise and fall together. Motif: a hill (leg up, flat, leg down). Varies:
// hill height and flat length, spikes in valleys and hanging at the crests, a saw in the open gap. Harder: a narrower gap,
// shorter flats, more hazards. A gravity pair: the held button now flies down.
CONCEPT.fly = "floor and ceiling rise and fall together in hills; spikes in valleys, saws in the gap; a gravity pair";
// FLY, PRESSES FIRST (Evgeni 2026-11-27: "our generating solves by design and we just patch the timings ... shape first
// is not great"): the plan is holds and releases (lengths from the tier and the generation's click style: style.holdAt /
// pace), steered loosely toward height targets that tour the room (tour()); shipPath() steps the ship tick by tick as
// lib/physics.js does; the corridor is fitted around that path: each column edge's floor height lies between the path's
// lowest bottom and highest top (a margin each side) over the two columns it touches, slopes of at most a row a column
// (a forward and a backward pass narrow each edge's range, then a greedy pick near the middle); the ground and the roof
// are kept where the path slides on them. Hazards on the sides only where the path passes them with room. Taller than the
// band (10 rows): a hidden ship portal re-bands where the path heads out of the band. Returns presses as [press, release]
// column pairs (layoutcheck planCheck plays them).
const SHIP = { X: CUBE.X, g: 0.958199, DTS: 0.225, UP: 8, DOWN: -6.4 };
// one tick of the ship (upright, released ship falling rule of the world frame: same thing upright)
// upside down (g < 0): the same step mirrored -- a hold dives, the fall clamp is the climb's (GD flips the ship's gravity)
function shipStepG(st, held, g) { if (g > 0) return shipStep(st, held); const m = { y: -st.y, vy: -st.vy }; shipStep(m, held); st.y = -m.y; st.vy = -m.vy; }
function shipStep(st, held) { const falling = st.vy <= 2 * SHIP.g, a = held ? -1 : (falling ? 0.8 : 1.2), bb = held ? (falling ? 0.5 : 0.4) : 0.4;
  st.vy = Math.round((st.vy - a * SHIP.g * SHIP.DTS * bb) * 1000) / 1000; st.vy = clamp(st.vy, SHIP.DOWN, SHIP.UP); st.y += st.vy * SHIP.DTS; }
// THE CORRIDOR FITTED AROUND A PLANNED PATH (fly, wave): ys = the player's centre per tick from the section's start,
// bands = the band's floor row per tick; returns the floor height at each column edge (rows, steps of at most 1), or null
// when no corridor of `gap` rows holds the path. Each edge's floor lies between the path's lowest bottom and highest top
// (half = the player's half size, m = margin) over the two columns it touches; a forward and a backward pass narrow each
// edge's range to slopes of a row a column, then a greedy pick near the middle. Where the path rests on the ground (or
// the map's roof) the floor is the ground (the ceiling the roof): rest = how far the centre sits above a surface.
function fitCorridor(ys, bands, W, H, gap, TPC, { m = 6, half = 15, rest = half, bandSafe = true, run = 1, g0 = null } = {}) { const top = H * 30;
  // g0: the entry's floor row (the player comes in on it): the first edges are a floor there, where the path rests on it
  const N = W + 1, lo = Array(N).fill(0), hi = Array(N).fill(H - gap), ground = Array(N).fill(null), roof = Array(N).fill(false);
  for (let t = 0; t < ys.length; t++) { const c = Math.floor(t / TPC), y = ys[t];
    for (const k of [c, c + 1]) { if (k >= N) continue;
      // the band's floor and roof are safe surfaces too (the ship slides on them), so the corridor never has to go past
      // them: a floor at or below the band's floor, a ceiling at or above its roof, is always far enough
      const bf = bandSafe ? bands[t] : 0, br = bandSafe ? Math.min(H, bf + 10) : H;
      if (g0 != null && k <= 1 && y - rest <= g0 * 30 + 0.5) ground[k] = g0;
      else if (y - rest <= bf * 30 + 0.5) ground[k] = Math.min(ground[k] ?? bf, bf); else hi[k] = Math.min(hi[k], Math.max(g0 != null && k <= 1 ? Math.max(bf, g0) : bf, Math.floor((y - half - m) / 30)));
      if (y + rest >= top - 0.5) roof[k] = true; else lo[k] = Math.max(lo[k], Math.min(br, Math.ceil((y + half + m) / 30)) - gap); } }
  for (let k = 0; k < N; k++) { if (ground[k] != null) hi[k] = Math.min(hi[k], ground[k]); if (roof[k]) lo[k] = H - gap; }
  for (let k = 1; k < N; k++) { lo[k] = Math.max(lo[k], lo[k - 1] - 1); hi[k] = Math.min(hi[k], hi[k - 1] + 1); }
  for (let k = N - 2; k >= 0; k--) { lo[k] = Math.max(lo[k], lo[k + 1] - 1); hi[k] = Math.min(hi[k], hi[k + 1] + 1); }
  // run > 1: gentler slopes, a row every `run` columns at most (Evgeni 2026-11-27 on fly: "a bit too wavy, flying should
  // have some kind of a smaller degree in the general flight"): the same passes over `run` columns
  if (run > 1) { for (let k = run; k < N; k++) { lo[k] = Math.max(lo[k], lo[k - run] - 1); hi[k] = Math.min(hi[k], hi[k - run] + 1); }
    for (let k = N - 1 - run; k >= 0; k--) { lo[k] = Math.max(lo[k], lo[k + run] - 1); hi[k] = Math.min(hi[k], hi[k + run] + 1); } }
  if (lo.some((v, k) => v > hi[k])) return null;   // too steep for the grid: the caller draws again
  // the pick follows the path: the floor half a gap under the path's mean height at that edge, so the tunnel zigzags
  // with the flight instead of running straight around it
  const sum = Array(N).fill(0), cnt = Array(N).fill(0);
  for (let t = 0; t < ys.length; t++) { const c = Math.floor(t / TPC); for (const k of [c, c + 1]) if (k < N) { sum[k] += ys[t]; cnt[k]++; } }
  const e = []; let last = -99;
  for (let k = 0; k < N; k++) { const want = cnt[k] ? Math.round(sum[k] / cnt[k] / 30 - gap / 2) : Math.round((lo[k] + hi[k]) / 2);
    if (!k) { e.push(clamp(g0 ?? 0, lo[0], hi[0])); continue; }
    const a = Math.max(lo[k], e[k - 1] - 1), b = Math.min(hi[k], e[k - 1] + 1); if (a > b) return null;
    // a step only `run` columns after the last one, unless the path forces it
    let v = k - last < run && e[k - 1] >= a && e[k - 1] <= b ? e[k - 1] : clamp(want, a, b);
    if (k === 1 && g0 != null && g0 >= a && g0 <= b) v = g0;   // the entry floor is flat for its first column (a wave sliding off its end dies)
    if (v !== e[k - 1]) last = k; e.push(v); }
  return e; }
// GRAVITY PAIRS PLANNED BEFORE A FLIGHT (fly, the bar-corridor ship, the ufo): o.gravRate = changes per 10 s (GRAV_RATE by
// tier), as pairs; each pair's span [g0, g1) in columns, chosen from the seed before the flight is stepped, so the flight
// is planned upside down inside it. lenMin / lenMax: a pair's length in columns. gravAt: -1 inside a span, where the 30-wide
// player meets the 25-wide portal at the cell's centre (0.42 columns before the cell).
function gravSpans(o, W, lenMin = 7, lenMax = 14) { const gravs = []; if (!(o.gravRate > 0)) return gravs;
  const RG = rng(((o.seed ?? 1) * 7919 + 13) >>> 0), _b = RG(), secs = W / COLS_PER_SEC / (+o.speed || 1), exp = o.gravRate * secs / 10 / 2;
  let want = Math.floor(exp) + (RG() < exp - Math.floor(exp) ? 1 : 0), from = Math.max(5, Math.round(W * 0.15));
  while (want-- > 0) { const room = W - 8 - from; if (room < lenMin + 1) break; const L = Math.min(room, lenMin + Math.floor(RG() * (lenMax - lenMin + 1))), g0 = from + Math.floor(RG() * Math.max(1, (room - L) * 0.5)), g1 = g0 + L;
    gravs.push({ g0, g1 }); from = g1 + 5; }
  return gravs; }
const gravAt = (gravs, c) => gravs.some(q => c >= q.g0 - 0.42 && c < q.g1 - 0.42) ? -1 : 1;
function flyPlan(o, W, H, R, mix, style, gap, cap = 3.2, onBeat = w => w, run = 2, b0 = 0) {
  // at the speed it is played at (o.speed: blocks a second over 1x's; 2026-12-01, a 2x ship planned at 1x flew a steeper path
  // than the game's, its plan died at 2x and the solver's route through it was Harder / Insane): ticks a column shrink, the
  // ship's vertical speed per tick does not
  const TPC = 30 / (SHIP.X * (+o.speed || 1)), T = Math.floor(W * TPC), m = 6, top = H * 30;
  // REAL HOLDS AND RELEASES (Evgeni 2026-11-28 on the 🎲 fly: "the flying has no holds or releases properly, the pattern is
  // too straight"): measured on 36 draws, a state lasted 1.6 columns and moved the ship 0.36 rows (3.2 presses a second,
  // a feathered straight line: the 3.2 climb cap cut every state short). Now longer states (easy 100 / 110 ticks to
  // harder 60 / 66) and a cap of 4.2 (easy) to 5.2 (harder): 3 columns and ~0.9 rows a state, ~1.6 presses a second
  const h0 = o.flyH0 ?? mix(100, 60), r0 = o.flyR0 ?? mix(110, 66);   // base hold and release, ticks (easy: long and slow; harder: quick)
  // b0: the entry, the floor's top row at column 0 (the ship comes in on it; the join's ship portal a row over it sets the
  // band 4 rows under it, lib/physics.js)
  const next = tour(R, 1, H - 2); let tgt = next(Math.round(H / 2)), band0 = clamp(b0 - 4, 0, Math.max(0, H - 10)), lastMover = -99;
  const st = { y: b0 * 30 + 15, vy: 0 }, ys = [], bands = [], ev = [], movers = []; let held = false, left = 0;
  // GRAVITY PLANNED IN THE FLIGHT (Evgeni 2026-12-04: "everything should be planned ... only blockers make sense in post"; it
  // was gravPairs, portals put into a finished corridor and kept only where the piece still cleared): o.gravRate = changes per
  // 10 s (GRAV_RATE by tier), as pairs. Each pair's span [g0, g1) is chosen before the flight; inside it the ship flies upside
  // down (a hold dives), its states and the corridor are planned that way, and GEN.fly stands the G / N walls where the path
  // crosses them. Contact: the 25-wide portal at the cell's centre meets the 30-wide ship 0.92 columns before it.
  const gravs = gravSpans(o, W), gAt = c => gravAt(gravs, c); let g = 1;
  for (let t = 0; t < T; t++) { const c = t / TPC, row = st.y / 30;
    const g2 = gAt(c); if (g2 !== g) { g = g2; st.vy *= 0.5; }
    if (left <= 0) { // the next hold or release: its length from the style, longer toward the target, shorter away
      const toward = (tgt > row + 0.7) === (!held === (g > 0));   // the coming state moves toward the target (pressed climbs, upside down it dives)
      held = !held; const base = (held ? h0 * style.holdAt(c) : r0) / style.pace(c);
      left = Math.round(base * (0.75 + R() * 0.5) * (toward ? 1.3 : 0.7));
      // on a beat: this state lasts until the beat nearest its wanted end (at least 8 ticks)
      left = Math.max(8, Math.round(onBeat(c + left / TPC, c + 8 / TPC) * TPC) - t); 
      // the cap ahead (gentle flight): the tick this state would pass the steepness cap, played forward; the state ends on
      // the last beat before it (a little past is fine), so the turns the cap makes fall on beats too
      { const q = { ...st }, up = held === (g > 0); let k = 0; while (k < left && !((up && q.vy > cap) || (!up && q.vy < -cap))) { shipStepG(q, held, g); k++; }
        if (k < left) { left = k; for (const back of [0, 15, 30, 45, 60]) { const b = Math.round(onBeat(c + (k - back) / TPC, c + 8 / TPC) * TPC) - t;
          if (b <= k + 14) { left = Math.max(8, b); break; } } } }
      ev.push([+c.toFixed(4), held ? "press" : "release"]);   // 4 places: planCheck turns it back into the exact tick
      if (Math.abs(tgt - row) < 1) tgt = next(Math.round(row));
      // o.exit (typebuild's MATCHED SEAMS, 2026-11-30: the ship left at rows 2-3 whatever came next): the last third heads for
      // the row the next section wants to come in at, inside the band
      if (o.exit != null && c > W * 0.66) tgt = clamp(Math.round(o.exit), 1, H - 2); }
    // steepness: the corridor's slopes are at most a row a column, so cap the climb and the dive (a forced turn)
    // (with beats: a forced turn waits for a beat if one comes within 6 ticks)
    if (left > 15 && (((held === (g > 0)) && st.vy > cap) || ((held !== (g > 0)) && st.vy < -cap))) left = Math.min(left, Math.max(0, Math.round(onBeat(c, c) * TPC) - t > 6 ? 0 : Math.round(onBeat(c, c) * TPC) - t));
    shipStepG(st, held, g); left--;
    // the floor and the roof of the band are surfaces: slide along them
    // (the entry floor b0 holds it for its first column and a half, as the corridor's first edges are drawn there, then
    // comes down as steeply as the corridor may, a row every `run` columns, so a ship that falls rides it)
    const vf = c < 1.5 ? b0 : b0 - 1 - Math.floor((c - 1.5) / Math.max(1, run));
    const lo = Math.max(band0, vf) * 30 + 15, hi = Math.min(top, band0 * 30 + 300) - 15;
    if (st.y < lo) { st.y = lo; st.vy = 0; } if (st.y > hi) { st.y = hi; st.vy = 0; }
    // taller than the band: a mover re-bands around the ship where it heads out (its column clear of the last one by 4)
    if (H > 10 && c - lastMover > 4 && c > 3 && c < W - 3) { const r = Math.floor(st.y / 30), nb = clamp(r - 5, 0, H - 10);
      if (nb !== band0 && ((st.vy > 0 && st.y > hi - 75) || (st.vy < 0 && st.y < lo + 75))) { movers.push([Math.floor(c), r]); band0 = nb; lastMover = c; } }
    ys.push(st.y); bands.push(band0); }
  // a tall map's plan that slides the map's top is drawn again: the roof slopes there caught a ship in a 4-row gap (2026-11-28)
  if (H > 10 && ys.some(y => y >= top - 16)) return null;
  const e = fitCorridor(ys, bands, W, H, gap, TPC, { m, half: 15, run, g0: b0 }); if (!e) return null;
  // presses as [press, release] column pairs
  const presses = []; for (let i = 0; i < ev.length; i++) if (ev[i][1] === "press") presses.push([ev[i][0], ev[i + 1] ? ev[i + 1][0] : W]);
  // a pair's walls must stand in a column the corridor holds whole (the path's row at g0 / g1 inside it)
  return { e, ys, TPC, presses, movers, gravs }; }
CONCEPT.fly = "a ship corridor fitted around a planned flight of holds and releases: it tours the room, slides the ground and the roof now and then, hazards on the sides";
// SHIP MOVES (Evgeni 2026-12-05, tools/flymoves.js): a ship section made of moves -- weave, window, room, tunnel, mini, flip --
// each flown first, then built round the flown path (tools/shipmoves.js)
GEN.shipmoves = o => { let LC = null; try { LC = require("./layoutcheck.js"); } catch (e) {} if (o.pageSim || (LC && typeof LC.planCheck !== "function")) LC = null;
  // the real-physics replay of a plan (the page's replayer, else layoutcheck): {ok, path [[col, row]] every tick} or null
  const replay = (map, presses) => { const z = { key: "shipmoves", map, mode: "ship", presses };
    if (!LC && typeof o.replayer === "function") { try { const c = o.replayer(z, { every: 1 }); if (c && !c.err) return c; } catch (er) {} return null; }
    if (!LC) return null; const log = console.log; console.log = () => {}; try { return LC.planCheck(z, { every: 1 }); } finally { console.log = log; } };
  return require("./shipmoves.js").make(o, { ctx, clamp, SHIP, replay, grid: LS.grid }); };
CONCEPT.shipmoves = "a ship section made of moves: weave between pillars, dive and pull up through a window, a room with one exit, a bending tunnel, a mini squeeze, a stretch upside down; flown first, built round the flight";
// SMOOTH SWING (Evgeni 2026-12-12, his two sketches): a swing corridor between curved walls of 45-degree and 2:1 slopes, with
// gates (pinch points) carrying the planned gravity / speed portals; flown first in the real physics (tools/smoothfly.js)
// (the real physics a smooth piece is flown in: node's own modules, or in a page the globals it loads, lib/physics.js GD, SceneJoin, PlanReplay)
function flyDeps() { const w = typeof window !== "undefined" ? window : null; if (w) return w.GD && w.GD.run && w.SceneJoin && w.PlanReplay ? { GD: w.GD, SJ: w.SceneJoin, PR: w.PlanReplay } : null;
  return { GD: require("./io.js").GD, SJ: require("../lib/scenejoin.js"), PR: require("../lib/planreplay.js") }; }
// A DASH ONLY WHERE THE PATH STILL SAYS WHEN TO CLICK (2027-01-02): a flight that hangs in the air to meet its dash orb (over 16% of its inputs the player's own rhythm, as tools/flybench.js
// counts it) is flown again without one, and the better defined of the two is kept; o.dashes set = as asked
function dashOr(o, fly) { const z = fly(o), bad = q => Math.max(0, (q.own ?? 0) - 0.16) + 2 * Math.max(0, ((q.hand || {}).mean ?? 0) - 0.05);   // (or one an imperfect hand dies in)
  if (!z || o.dashes != null || !(bad(z) > 0) || !z.dashOdds) return z; const q = fly(Object.assign({}, o, { dashes: 0 })); return q && bad(q) < bad(z) ? q : z; }
GEN.smoothswing = o => dashOr(o, swingOf);
const swingOf = o => { const Q = flyDeps(); if (!Q) return null; const { GD, SJ, PR } = Q;
  // a seed whose walls or flight don't fit goes on to the next (make() tries only one seed when it has no replayer)
  for (let k = 0; k < 26; k++) { const z = require("./smoothfly.js").make(Object.assign({ speedName: speedName(o.speed), minSweep: k < 12 ? 5.3 : k < 18 ? 4.8 : 0 }, o, { seed: (o.seed ?? 1) + 1000 * k }), { ctx, clamp, GD, SJ, PR, rng, grid: LS.grid }); if (z) { for (const kx of ["runFloor", "runMode", "runRoof", "runPost", "runShift"]) if (o[kx] != null) z[kx] = o[kx]; return z; } }
  return null; };
CONCEPT.smoothswing = "a swing corridor between smooth curved walls (45-degree and 2:1 slopes), pinching to gates where the reverse / speed portals stand; flown first, walls fitted round the flight";
// SMOOTH SHIP (Evgeni 2026-12-12: steady-height corridors, more up / down, longer holds and releases, a zoom-out for room):
// a ship flown along legs in the real physics, the curved corridor fitted round it (tools/smoothship.js)
GEN.smoothship = o => dashOr(o, shipOf);
const shipOf = o => { const Q = flyDeps(); if (!Q) return null; const { GD, SJ, PR } = Q;
  for (let k = 0; k < 12; k++) { const z = require("./smoothship.js").make(Object.assign({ speedName: speedName(o.speed), minSpan: k < 6 ? 3.8 : 0 }, o, { seed: (o.seed ?? 1) + 1000 * k }), { ctx, clamp, GD, SJ, PR, rng, grid: LS.grid }); if (z) { for (const kx of ["runFloor", "runMode", "runRoof", "runPost", "runShift"]) if (o[kx] != null) z[kx] = o[kx]; return z; } }
  return null; };
CONCEPT.motifwave = "a wave made of phrases on the half beats: open rooms with diamonds to fly round, clean zigzag tubes, mountains, teeth from the roof, slides (tools/wavemotif.js)";
GEN.motifwave = o => { const X = Object.assign({ ctx, clamp }, flyDeps()); if ((o.cols ?? 60) >= 30) for (let k = 0; k < 6; k++) { const z = require("./wavemotif.js").make(Object.assign({}, o, { seed: (o.seed ?? 1) + 1000 * k }), X); if (z) return z; } return GEN.wave(o); };
CONCEPT.smoothship = "a ship corridor of one steady height between smooth curved walls, following long climbs and dives (holds and releases), zoomed out a bit where it needs room; gates carry the reverse / speed portals";
GEN.fly = o => { const { R, room, chance, W, H, G, mix, style, onBeat, entry, d } = ctx(o, 10), gap = Math.max(o.gap ?? room(6, 4), Math.min(H - 2, (o.gap ?? room(6, 4)) + (o.noWiden ? 0 : WIDEN(o.tier0 ?? d) + SPEED_W(o.speed)))), wm = o.noWiden ? 8 : WALL_M(o.tier0 ?? d) * Math.max(1, +o.speed || 1);
  // it comes in at a random height (Evgeni 2026-11-28): the corridor's floor at column 0 (short maps up to row 4, so the
  // band stays at the ground); a draw whose corridor doesn't start there is drawn again
  const b0 = entry(0, H > 10 ? H - gap - 2 : Math.min(4, H - gap - 2));
  // a draw that doesn't fit the grid is drawn again, a little flatter each time (the hardest tier's quick holds need it)
  // the general flight is gentle (Evgeni 2026-11-27: "too wavy ... a smaller degree in the general flight"): climbs and
  // dives capped at vy 3.2 (was 4.6), the corridor stepping a row every 2 columns at most; the last draws fall back to the
  // old 1-a-column fit. Measured on 64 draws (60 cols, 10 / 20 rows): mean path angle 19-21 -> 15 degrees, steeper than 30
  // degrees 20-25% -> 0%, clicks the same, height used 90 -> 79% (10 rows), 70% (20 rows). Feathering at the cap (short
  // opposite states) kept the height but doubled the clicks: not taken.
  let P = null; for (let k = 0; k < 14 && !P; k++) { P = flyPlan(o, W, H, R, mix, style, gap, (k < 10 ? (o.flyCap ?? mix(4.2, 5.2)) : 5.4) - 0.15 * (k % 10), onBeat, k < 10 ? 2 : 1, b0); if (P && P.e[0] !== b0) P = null; }
  if (!P) return flyShape(o);
  const { e, ys, TPC } = P, E = x => e[clamp(x, 0, e.length - 1)];
  tunnel(G, W, E, gap, H - 1);
  // the path's lowest bottom and highest top in a column (units)
  const yb = Array(W).fill(1e9), yt = Array(W).fill(-1e9);
  for (let t = 0; t < ys.length; t++) { const c = Math.floor(t / TPC); if (c < W) { yb[c] = Math.min(yb[c], ys[t] - 15); yt[c] = Math.max(yt[c], ys[t] + 15); } }
  // a spike stands in its cell's lower half (hitbox 6 x 12 at the cell's centre): it clears the path when the path's
  // bottom is 8 above that box (and the mirror for a hanging one); checked on the column and both its neighbours
  // (by tier: WALL_M units, so a ship brushing the wall near its flight lives, Evgeni 2026-12-01; extreme 8 as before)
  const clearF = (c, r) => [c - 1, c, c + 1].every(x => x < 0 || x >= W || yb[x] > r * 30 + 21 + wm);
  const clearR = (c, r) => [c - 1, c, c + 1].every(x => x < 0 || x >= W || yt[x] < r * 30 + 9 - wm);
  let side = R.chance(0.5) ? 1 : -1;
  const nearG = c => (P.gravs || []).some(q => Math.abs(c - q.g0) < 2 || Math.abs(c - q.g1) < 2);
  for (let c = 3; c < W - 2; c++) { const a = E(c), b = E(c + 1), p = E(c - 1); if (a !== b || nearG(c)) continue;
    let n = 0; while (c + n + 1 < W - 2 && E(c + n + 1) === a && E(c + n + 2) === a) n++;
    if (n >= 2 && chance(0.5, 0.85)) { const rf = side < 0 && a + gap < H, rr = rf ? a + gap - 1 : a;
      for (let x = c + 1; x <= c + n - 1; x++) if (!nearG(x) && (rf ? clearR(x, rr) : clearF(x, rr))) G.put(x, rr, rf ? "v" : "^");
      if (R.chance(0.6)) side = -side; c += n; continue; }
    if (p > a && chance(0.5, 0.9) && clearF(c, a)) G.put(c, a, "^");
    else if (p < a && a + gap < H && chance(0.3, 0.8) && clearR(c, a + gap - 1)) G.put(c, a + gap - 1, "v"); }
  for (const [c, r] of P.movers) { for (let q = E(c); q < E(c) + gap && q < H; q++) if ("^vo".includes(G.rows()[H - 1 - q][c])) G.put(c, q, ".");
    G.put(c, r, "H"); }
  // the planned gravity pairs: a G wall at g0 and an N wall at g1 over the corridor's whole open column (no way round)
  for (const { g0, g1 } of P.gravs || []) for (const [c, t] of [[g0, "G"], [g1, "N"]]) for (let q = E(c); q < E(c) + gap && q < H; q++) { const ch = G.rows()[H - 1 - q][c]; if (ch !== "#") G.put(c, q, t); }
  // the planned path for the board (as layoutcheck's route: [col, row of the centre - 0.5] every 8 ticks)
  const path = []; for (let t = 0; t < ys.length; t += 8) path.push([+(t / TPC).toFixed(2), +(ys[t] / 30 - 0.5).toFixed(2)]);
  return { map: G.rows(), mode: "ship", presses: P.presses, path, ...(o.gravRate != null ? { gravPlanned: (P.gravs || []).length } : {}) }; };
// the shape-first fly (before 2026-11-27), kept as the fallback when no plan fits the grid
const flyShape = o => { const { R, imix, room, len, chance, W, H, G, d } = ctx(o, 10), gap = Math.max(room(6, 5), Math.min(H - 2, room(6, 5) + WIDEN(o.tier0 ?? d) + SPEED_W(o.speed))), hiMax = H - gap;   // taller than 10: band movers
  // the valleys go down to the ground now and then (Evgeni 2026-11-27: "the flying should also be able and hit the
  // ground/floor as part of the path. keeping more distribution over the heights"): the ship slides along it there
  // and the whole band (10 rows, the map's height): the corridor tours from the ground to the band's roof (hiMax = no
  // ceiling blocks there, the roof is the ceiling), a gap of 6 (5 harder) rows
  const next = tour(R, 0, hiMax);
  const e = line(W, Math.round(hiMax / 2), L => { L.run(len(imix(3, 1), imix(4, 2)) + (L.h() === 0 || L.h() === hiMax ? 2 : 0)); L.leg(next(L.h())); });
  tunnel(G, W, e, gap, H - 1);
  const gp = gravPair(W, 30);
  bandMovers(G, W, H, "H", x => e(x) + gap / 2, x => Math.max(e(x), e(x + 1)), x => Math.min(e(x), e(x + 1)) + gap);
  // hazards on the sides, never floating in the middle (Evgeni 2026-11-27 on 🎲 fly 53193: "the placing of the hazards is
  // too random and unbalanced/unmatched, they should not be so much in the middle, somewhat more to the sides. for ship we
  // need to cover some of the corridor in spikes otherwise i can just slide"): along each flat stretch, the floor or the
  // ceiling (taking turns, by chance) spiked for most of its length, so neither can be slid the whole way; a spike in
  // each valley's floor, one hanging at each crest
  let side = R.chance(0.5) ? 1 : -1;
  const near = c => gp && (Math.abs(c - gp[0]) < 3 || Math.abs(c - gp[1]) < 3);
  for (let c = 3; c < W - 2; c++) { const a = e(c), b = e(c + 1), p = e(c - 1); if (a !== b || near(c)) continue;
    let n = 0; while (c + n + 1 < W - 2 && e(c + n + 1) === a && e(c + n + 2) === a) n++;   // flat from c to c + n
    if (n >= 2 && chance(0.5, 0.85)) {   // a spiked stretch on one side, a column or two left clear at its ends
      const roof = side < 0 && a + gap < H, k0 = c + 1, k1 = c + n - 1;
      for (let x = k0; x <= k1; x++) if (!near(x)) G.put(x, roof ? a + gap - 1 : a, roof ? "v" : "^");
      if (R.chance(0.6)) side = -side; c += n; continue; }
    if (p > a && chance(0.5, 0.9)) G.put(c, a, "^");
    else if (p < a && a + gap < H && chance(0.3, 0.8)) G.put(c, a + gap - 1, "v"); }
  if (gp) { const a = joinNear(e, W, gp[0], 3); let b = joinNear(e, W, gp[1], 3); if (b <= a + 4) b = joinNear(e, W, a + 10, 3);
    for (const [c, t] of [[a, "G"], [b, "N"]]) { for (let r = e(c); r < e(c) + gap; r++) if ("^vo".includes(G.rows()[H - 1 - r][c])) G.put(c, r, ".");
      G.put(c, e(c) + Math.floor(gap / 2), t); } }
  return { map: G.rows(), mode: "ship" }; };

// WAVE. Idea: a 45-degree zigzag tunnel, its ceiling the floor lifted. Motif: one leg up + one down. Varies: leg length;
// slow legs, a quick zigzag in the middle (more clicks a second), slow again. Harder: a narrower tunnel, a longer quick
// part. A gravity pair in the quick part.
CONCEPT.wave = "a 45-degree zigzag tunnel; slow legs, a quick middle, slow again; a gravity pair";
// WAVE, PRESSES FIRST: the legs are planned (each a length from the tier and the click style, a quick middle, one ground
// slide, every turn on a beat when there is one), the wave's exact 45-degree path is stepped from them, and the tunnel is
// fitted around it (fitCorridor). The gravity pair makes two of the turns itself (Evgeni: "portals in waves should usually
// be on connecting points of clicks or holds"): the portal stands where the wave touches it at that turn. Taller than the
// band: a hidden A portal re-bands as in fly. Presses as [press, release] column pairs, plus the planned path.
// A WAVY WAVE (wavy, g215, Evgeni 2026-12-22 on Hellgate 1:34 v25 at 29.1 s: "a bit too tight, a bit too straight ... not wavy. too
// many clicks too little holds and releases ... the reverse is a bit hard"): the legs were 1.7-3 columns after the pace, so the
// corridor read as a flat tube with teeth. A leg is now one of three sizes, never the same small size twice running: LONG (most of
// the band's room in its direction, 5-8 columns: a real hold or release), MID (3-4.5) and, at most every ~5 columns, one or two
// QUICK counter legs (1.6-2.2) that make a stair out of a climb. No quick middle. The leg after a gravity portal is long, so the
// player has its whole length to read the flip. The walls stand WAVY_ROOM rows further off on each side than round the short legs:
// a long leg hugged at the old clearance is a thin slanted tube (3-4 rows open; 4 seeds measured: lowest player window 117-221 ms
// at 0, 229-279 at 0.8).
const WAVY_ROOM = 0.5;
const waveLeg = (R, st, room, c, hard) => { const can = room >= 1.6; if (!can) return null;
  let k = st.last === "quick" ? (st.pair ? "long" : R.chance(0.4) ? "quick" : "long") : R.chance(0.48) ? "long" : R.chance(0.6) && c - st.quickAt > 5 - 2 * hard ? "quick" : "mid";
  st.pair = k === "quick" && st.last === "quick";
  if (k === "mid" && st.last === "mid") k = "long"; st.last = k; if (k === "quick") st.quickAt = c;
  return Math.min(room, k === "long" ? Math.max(4, room * (0.8 + 0.2 * R())) : k === "mid" ? 3 + 1.5 * R() : 1.6 + 0.6 * R()); };
function wavePlan(W, H, R, mix, style, gap, onBeat, q0, q1, b0 = 0, waveSlide = false, noGrav = false, miniSpan = null, wavy = false) {   // b0: the entry floor's row (as flyPlan)
  // miniSpan [cA, cB, ...]: MINI STRETCHES (g093 / g139, Hellgate 1:30 v11: a 13 s wave was one zigzag idea all through; the mains'
  // 10-star waves fly half their time small, and none of ours ever went mini, g114): the first turn past cA meets a mini portal
  // (I) a column ahead, the wave flies twice as steep (lib/physics.js waveDy x 2), legs half as long in columns, and the first
  // turn past cB meets a normal-size portal (S). Both on a turn (Evgeni 2026-11-27: wave portals on the joins of inputs).
  const hiNear = y => y > Math.min(H * 30, band0 * 30 + 300) - 10 - 45 && Math.min(H * 30, band0 * 30 + 300) < H * 30;   // a portal turn there would overshoot the band
  const TPC = 30 / CUBE.X, T = Math.floor(W * TPC), DY = CUBE.X, top = H * 30, GR = 10, RF = 10;   // the wave rests 10 above the ground
  // NO PLANNED SLIDES (Evgeni 2026-11-28: "the wave corridors now stay a bit too much on the grounds. could basically slide
  // most the path there", and on GDLM 78 "the wave doesnt slide like this, it dies for us"): the ground slide is gone
  // (o.slide brings it back), every leg turns a row before any floor or roof, and the way out reaches the ground only in
  // the last column or two
  const gp = noGrav ? null : gravPair(W, 30), slideAt = W >= 30 && waveSlide ? R.int(Math.round(W * 0.3), Math.round(W * 0.6)) : -1;
  const next = tour(R, 1, H - 2); let tgt = next(Math.round(H / 2)), band0 = clamp(b0 - 4, 0, Math.max(0, H - 10)), lastMover = -99, slid = false, sliding = 0;
  let y = b0 * 30 + GR, held = false, grav = 1, left = 0, gpi = 0, longs = 0, sl = 1, pendM = null, mi = 0; const ys = [], bands = [], ev = [], movers = [], portals = [], st = { last: null, quickAt: -99 };
  for (let t = 0; t < T; t++) { const c = t / TPC, row = y / 30;
    // the way out: down to the ground and along it to the end, as it came in (a wave sliding off a floor block's end at
    // the exit dies: CLAUDE.md Calibration), with no portal still to come
    if (!pend && c >= W - ((y / 30 - band0) * (grav > 0 ? 1 : 0) + (band0 ? 99 : 0) + 1.5) && grav > 0 && band0 === 0) { if (held) { held = false; ev.push([+c.toFixed(4), "release"]); } left = 1e9; }
    if (left <= 0) {
      if (!slid && slideAt >= 0 && c >= slideAt && !sliding) { // the ground slide: down to the ground, along it a while
        if (held) { held = false; ev.push([+c.toFixed(4), "release"]); }
        sliding = 1; left = Math.round((row + R.int(4, 7)) * TPC); }
      else { if (sliding) { sliding = 0; slid = true; }
        const mid = c > W * q0 && c < W * q1;
        // legs by tier (Evgeni 2026-11-29 on the full Hellgate's wave: "should have bigger holds at least on the difficulty we
        // are playing ... a big spike in needed cps and control", and "completely flat at some points": 1-column legs inside a
        // 7-row tunnel fit as a flat corridor): easier tiers fly longer legs, never under mix(2.5, 1) columns, and only the
        // hard tiers have the quick middle. tools/gencps.js measures it against the other types.
        const quick = mid && mix(0, 1) >= 0.6;
        let amp = Math.max(mix(2.5, 1), (quick ? R.pick([1, 1, 2, 2, 3]) : R.pick([2, 3, 3, 4, 5, 6])) * mix(1.5, 1)) / style.pace(c) / sl;
        const up = (held ? 1 : -1) * grav < 0;   // after this turn the wave goes up
        if (Math.abs(tgt - row) < 1) tgt = next(Math.round(row));
        // tall: back down to the first band for the way out, starting when the columns left get short for the rows to come
        // down (gencheck 2026-11-28: 4 of 6 tall extreme pieces were still 8-15 rows up at the end, so no plan at all)
        const home = H > 13 && (c > W * 0.65 || W - c - 3 < row * 2.4); if (home) tgt = 1;
        if (up !== tgt > row && (home || R.chance(0.6))) amp *= home ? 0.3 : 0.5;   // legs away from the target are short
        else if (home && up === tgt > row) amp = Math.max(amp, Math.min(row - 1, 6));   // and coming home, the legs down are long
        // a gravity portal makes this turn when it is the first turn past its spot
        if (gp && gpi < 2 && c >= gp[gpi] && !(hiNear(y))) { const pc = Math.round((c * 30 + 17.5 - 15) / 30), xt = pc * 30 + 15 - 12.5 - 5;
          if (pc < W - 2 && xt >= c * 30) { const wait = Math.ceil((xt - c * 30) / DY); left = wait; pend = { tick: t + wait, pc }; gpi++; } }
        // the mini stretch's portals: this turn is pressed as usual, the size portal met a column ahead (not while a gravity turn waits)
        if (miniSpan && !pend && !pendM && mi < miniSpan.length && c >= miniSpan[mi]) { const pc = Math.floor(c) + 2, xt = pc * 30 + 15 - 12.5 - (sl > 1 ? 3 : 5);
          if (pc < W - 3) { pendM = { tick: t + Math.ceil((xt - c * 30) / DY), pc, on: mi % 2 === 0 }; mi++; } }
        if (!pend) { held = !held; ev.push([+c.toFixed(4), held ? "press" : "release"]);
          // a leg that would reach the band's edge is cut to the last beat before it (the edge turn below is off the beat:
          // tests/sectiongen.js "beats wave" 8/12 once the legs got longer, 2026-11-29)
          const dn = (held ? 1 : -1) * grav, lo0 = band0 * 30 + GR, hi0 = Math.min(top, band0 * 30 + 300) - RF;
          const roomC = (dn > 0 ? hi0 - 30 - y : y - lo0 - 30) / 30 / sl;
          // LONG HOLDS AND RELEASES (Evgeni 2026-12-02 on GDLM 101 at 23.45 s: "we need some longer holds releases in the wave";
          // GENERATOR_ISSUES g051): two legs a piece fly the band's whole room (6+ columns), one in each third past the entry
          if (!quick && !home && longs < 2 && c > W * (0.15 + 0.3 * longs) && c < W * 0.8 && roomC >= 6) { amp = roomC; longs++; }
          if (wavy && !home) amp = waveLeg(R, st, roomC, c, mix(0, 1)) ?? amp;
          let end = onBeat(c + amp, c + 4 / TPC);
          for (let a = Math.min(amp, roomC); end > c + roomC && a >= 4 / TPC; a -= 0.25) end = onBeat(c + a, c + 4 / TPC);
          left = Math.max(4, Math.round(end * TPC) - t); } } }
    if (pend && t === pend.tick) { grav = -grav; portals.push([pend.pc, Math.floor(y / 30), grav < 0 ? "G" : "N"]); pend = null;
      if (wavy) { const dn = (held ? 1 : -1) * grav, rm = (dn > 0 ? Math.min(top, band0 * 30 + 300) - RF - 30 - y : y - band0 * 30 - GR - 30) / 30; st.last = "long"; st.quickAt = c; if (rm < 3.5) return null;   // (a flip with no room for a long leg after it: draw again)
        left = Math.max(4, Math.round(onBeat(c + rm * (0.85 + 0.15 * R()), c + 3) * TPC) - t); }
      else left = Math.max(4, Math.round(onBeat(c + R.pick([1, 2, 2, 3]), c + 4 / TPC) * TPC) - t); }
    if (pendM && t === pendM.tick) { sl = pendM.on ? 2 : 1; portals.push([pendM.pc, Math.floor(y / 30), pendM.on ? "I" : "S"]); pendM = null; }
    y += (held ? 1 : -1) * grav * DY * sl; left--;
    const vf = c < 1.5 ? b0 : b0 - 1 - Math.floor(c - 1.5);   // the entry floor, then down at the corridor's slope
    const lo = Math.max(band0, vf) * 30 + GR, hi = Math.min(top, band0 * 30 + 300) - RF; if (y < lo) y = lo; if (y > hi) y = hi;
    // never ride an invisible band edge (it looks like flying straight in the open, and GD 2.2091 may hold no band for the
    // wave at all: PHYSICS.md): turn a row before it; the ground and the map's own roof are real surfaces
    const dirNow = (held ? 1 : -1) * grav; if (!pend && left > 1 && left < 1e8 && c > 2 && ((dirNow > 0 && y > hi - 30) || (dirNow < 0 && y < lo + 30))) left = 0;
    if (H > 13 && c - lastMover > 4 && c > 3 && c < W - 3 && !pend) { const r = Math.floor(y / 30), nb = clamp(r - 5, 0, H - 10);
      if (nb !== band0 && ((y > hi - 75) || (y < lo + 75))) { movers.push([Math.floor(c), r]); band0 = nb; lastMover = c; } }
    ys.push(y); bands.push(band0); }
  if (band0 !== 0 || ys[ys.length - 1] > GR + 0.5) return null;   // didn't get back down to the ground: draw again
  if (miniSpan && (mi < miniSpan.length || sl !== 1 || pendM)) return null;   // the mini stretch not closed: draw again
  const e = fitCorridor(ys, bands, W, H, gap, TPC, { m: 8, half: 5, rest: GR, bandSafe: false, g0: b0 }); if (!e) return null;
  if (e[0] !== b0 || e[1] !== b0) return null;   // (a slope at column 0 kills the wave as it comes in: "block edge")
  const presses = []; for (let i = 0; i < ev.length; i++) if (ev[i][1] === "press") presses.push([ev[i][0], ev[i + 1] ? ev[i + 1][0] : W]);
  return { e, ys, TPC, presses, movers, portals, bands }; }
let pend = null;
CONCEPT.wave = "a 45-degree zigzag tunnel fitted around a planned flight: legs of every size, a quick middle, a ground slide, two turns made by gravity portals";
// o.gap: the tunnel's rows (default by tier, 6 -> 4); o.grav === false: no gravity pair (Evgeni on GDLM 78 v10: "the wave is a bit
// too hard and too cps heavy compared to the rest ... the gravity portals even boost it further ... need much more space")
// the corridor 7 rows easy to 5 harder (Evgeni 2026-11-28 on the 🎲 wave: "wave too tight"; was 6 to 4; typebuild's levels
// already used 7 after GDLM 78 v10's wave "a bit too hard")
GEN.wave = o => { const { R, mix, room, W, H, G, style, onBeat, entry, d } = ctx(o, 13), gap = Math.max(o.gap ?? room(7, 5), Math.min(H - 3, (o.gap ?? room(7, 5)) + (o.noWiden ? 0 : WIDEN_WAVE(o.tier0 ?? d) + SPEED_W(o.speed)))), q0 = mix(0.35, 0.2), q1 = mix(0.65, 0.8);
  // it comes in at a random height (Evgeni 2026-11-28): the corridor's floor at column 0 (short maps up to row 4)
  const b0 = entry(0, H > 13 ? H - gap - 2 : Math.min(4, H - gap - 2));
  // a mini stretch in a long wave (g093 / g139): from normal up in a piece of 6 s or more (o.mini true / false forces it);
  // between the gravity pair's portals' ends when the piece has one, else its middle
  const secs = W / COLS_PER_SEC / (+o.speed || 1), wantMini = o.mini != null ? !!o.mini : (o.tier0 ?? d) >= 0.3 && secs >= 6 && W >= 40;
  // (two mini stretches past 10 s with no gravity pair, so no idea runs much over 4 s: the judge's long corridor)
  const mspan = !wantMini ? null : (o.grav === false || !gravPair(W, 30)) ? (secs >= 10 ? [0.28, 0.43, 0.6, 0.75] : [0.4, 0.62]).map(f => W * f) : [W * 0.76, W * 0.88];
  // the last mini stretch closes a grace room and a turn before the way out (g199, Hellgate 1:34 v25 at 32.9 s: the "big" portal
  // stood 4 columns before the end, so its 0.75 s of open room ran into the exit's low roof and a held wave died in it)
  if (mspan) { const over = Math.max(0, mspan[mspan.length - 1] - (W - waveRoom(o.speed) - 5)); if (over) for (let i = mspan.length - 2; i < mspan.length; i++) mspan[i] -= over; }
  const wavy = o.wavy ?? (o.tier0 ?? d) < TIERS.insane;
  let P = null; for (let k = 0; k < (wavy ? 48 : 12) && !P; k++) { pend = null; P = wavePlan(W, H, R, mix, style, gap, onBeat, q0, q1, b0, !!o.slide, o.grav === false, k < 9 ? mspan : null, wavy && k < 40); if (P) P.wavy = wavy && k < 40; }
  if (!P) return waveShape(o);
  const E = x => P.e[clamp(x, 0, P.e.length - 1)]; tunnel(G, W, E, gap, H - 1);
  for (const [c, r] of P.movers) G.put(c, r, "A");
  // THE PIECE SETS ITS OWN BAND (g185, Hellgate 1:34 v16 at 33.7 s): the plan flies the band its entry gives (band0 = entry
  // floor - 4), but a wave after a wave keeps the band of the wave before (no portal at a same-mode join), so the second piece
  // was flown one row under its roof on the old band's invisible ceiling -- held, it slid past 3 presses -- and its plan died
  // where the bands disagreed (a 1 s repair at block 387). A hidden wave portal (A) in its second column, at the band's middle
  // (lib/physics.js: floor = portal y - 150), re-sets the band to the plan's.
  if (H > 10 && P.bands[0] > 0) G.put(1, P.bands[0] + 5, "A");
  for (const [c, r, t] of P.portals) G.put(c, clamp(r, E(c), E(c) + gap - 1), t);
  const path = []; for (let t = 0; t < P.ys.length; t += 8) path.push([+(t / P.TPC).toFixed(2), +(P.ys[t] / 30 - 0.5).toFixed(2)]);
  const roomIn = o.entryRoom === false ? 0 : waveRoom(o.speed) + Math.max(0, Math.floor((P.presses.length ? P.presses[0][0] : 0) - HEAD_COLS * (+o.speed || 1)));
  let map = G.rows(); const offsets = {}; if (o.hug !== false && (typeof process === "undefined" || !process.env || process.env.GDLM_WAVEHUG !== "0")) map = hugWave(map, P.ys, P.TPC, ctx(o, 13).d, rng(((o.seed ?? 1) * 7919 + 11) >>> 0), Object.assign({}, o, { _offsets: offsets, _roomIn: roomIn, clearAdd: (+o.clearAdd || 0) + (P.wavy ? WAVY_ROOM : 0) }));
  map = waveBandRoof(map, P);
  return Object.assign({ map, mode: "wave", presses: P.presses, path }, roomIn ? { roomIn } : {}, Object.keys(offsets).length ? { offsets } : {}); };
// THE WAVE'S ROOF AT ITS BAND'S TOP (g185, Hellgate 1:34 v15 at 29.5-32 s): a 13-row wave piece flies inside one 10-row band
// (the plan never leaves it), but the tunnel's roof stood up to 3 rows over the band's invisible ceiling: GD frames the band
// (view top = band top + 10), so the roof drew above the screen, and the wave held flat on the invisible ceiling for 1.2 s
// (the solver's route; tools/slides.js: a held wave skipped 3 presses). Every open cell at or over the band's top (the
// highest band the plan uses in that column) is filled, so the roof is a real block you see and that kills a held wave.
// the wave's grace room in columns: 0.75 s at the speed (hugWave ROOM, graceZone)
function waveRoom(speed) { return Math.round(0.75 * COLS_PER_SEC * (+speed || 1)); }
function waveBandRoof(map, P) {
  if (!P.bands || !P.bands.length) return map;
  const H = map.length, W = map[0].length, top = new Array(W).fill(-1);
  for (let t = 0; t < P.bands.length; t++) { const c = Math.min(W - 1, Math.floor(t / P.TPC)); top[c] = Math.max(top[c], P.bands[t] + 10); }
  const g = map.map(r => r.split(""));
  for (let c = 0; c < W; c++) { const tr = top[c] < 0 ? (c ? top[c - 1] : -1) : top[c]; if (tr < 0) continue; top[c] = tr;
    for (let r = tr; r < H; r++) if (g[H - 1 - r][c] === ".") g[H - 1 - r][c] = "#"; }
  return g.map(r => r.join("")); }
// THE CORRIDOR HUGS THE FLIGHT (Evgeni 2026-11-29: "all wave sections suffer from major gameplay issues ... all very basic, no
// wave shapes almost just open space"; the 7-row tunnel around a zigzag left half its cells empty -- tools/wavestudy.js: open
// 22-51%, spike-lined 1-5%; official wave pieces are 2.8-4 rows, 100-200 hazards per 100 columns, knowledge/lego.json). From
// column 3 to W-3 the floor is the highest 45-degree line under the planned flight minus a clearance, the roof the lowest one
// over it (so the corridor zigzags WITH the wave), the clearance by tier (easy 1.3 rows, harder 0.52, insane 0.26, extreme 0 and no wobble: g082, Evgeni 2026-12-03 "too easy"
// at extreme, 69% of the extreme wave's clicks were free at 0.4 rows, 31% at 0) and wobbling a little
// per leg; then spikes on the flats the flight passes clear of (easy 35% of them, harder 85%). The plan is replayed by make().
function hugWave(map, ys, TPC, d, R, o = {}) {
  const H = map.length, W = map[0].length, keep = new Map(), clr = (o.clear ?? (d <= 0.35 ? 1.3 - d : d <= 0.7 ? 0.95 - (d - 0.35) * 0.7 : d <= 1 ? 0.7 - (d - 0.7) * 0.6 : Math.max(0, 0.52 - (d - 1) * 1.3)) + WIDEN_WAVE(o.tier0 ?? d) / 2 + (+o.clearAdd || 0)) * 30, wx = WALL_M(o.tier0 ?? d) - 8;   // + a row a side up to harder, half insane (WIDEN)
  for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) { const ch = map[H - 1 - r][c]; if ("GNADIS".includes(ch)) keep.set(c + "," + r, ch); }
  // rebuilt edge to edge (a kept strip at the ends left steps at the seam, "#\\.\\"); the ends only open up to the original
  // floor / roof there, so the way in and out stays as the join expects
  const C0 = 0, C1 = W; if (W < 12) return map;
  const flo = c => { let r = 0; while (r < H && "#/\\".includes(map[H - 1 - r][c])) r++; return r; }, roo = c => { let r = H; while (r > 0 && "#7r".includes(map[H - r][c])) r--; return r; };
  // per column edge x: the flight's lowest / highest y over the half columns either side
  // THE ENTRY ROOM (g158, 2026-12-13, RainbowRoad v15 s5): the first ~0.6 s hug the flight a row looser and carry no spikes,
  // so a wave that comes in a row off its plan (a ball or a ramp in front, not the run-up it was checked from) can steer back:
  // hugged edge to edge at harder (a fraction of a row), every arrival a row off died in the first legs
  const KIN = o.entryRoom === false ? 0 : Math.max(4, Math.round(0.6 * COLS_PER_SEC * (+o.speed || 1)));
  const lo = [], hi = [];
  for (let x = 0; x <= W; x++) { let mn = Infinity, mx = -Infinity; for (let t = Math.max(0, Math.floor((x - 0.6) * TPC)); t <= Math.min(ys.length - 1, Math.ceil((x + 0.6) * TPC)); t++) { mn = Math.min(mn, ys[t]); mx = Math.max(mx, ys[t]); }
    if (!Number.isFinite(mn)) { mn = ys[ys.length - 1]; mx = mn; }
    const wp = 0.3 * Math.max(0, 1 - Math.max(0, d - 1) / 0.4), wob = R() < wp ? 15 : 0;   // no wobble at extreme (g082)
    const ex = x < KIN ? 36 : 0;   // (the entry room, below)
    // THE EXIT ROOM (2026-12-14, RainbowRoad v18 wave -> ship at 53.4 s, transitions.js "held dies": the ship came out of the
    // portal under the wave's hugged roof, a row over its head): the last ~4 columns' roof 2 rows higher, so whatever mode comes
    // next has room to hold for 0.5 s
    const exU = x > W - 5 && o.exitRoom !== false ? 60 : 0;
    lo.push(Math.floor((mn - 5 - clr - wob - ex) / 30)); hi.push(Math.ceil((mx + 5 + clr + ex + exU + (R() < wp ? 15 : 0)) / 30)); }
  lo[0] = flo(0); lo[W] = Math.min(lo[W], flo(W - 1)); hi[0] = Math.max(hi[0], roo(0)); hi[W] = Math.max(hi[W], roo(W - 1));   // the player starts resting on column 0's floor
  // A ROOM AFTER EACH SIZE PORTAL (2026-12-14, RainbowRoad v17 47.8 / 49.8 s, tools/transitions.js FAIL "no input dies, held
  // dies": a mini / big portal is a transition, and a player who lets go or holds there dove into the hugged zigzag's pits):
  // from the portal ~0.6 s on, the floor is the lowest and the roof the highest the flight's envelope reaches in that stretch --
  // one open room with flat edges (typebuild's waveArm puts D tiles on them), and no spikes in it
  // THE ROOM IS 0.75 s LONG, AND THE WAY IN HAS ONE TOO (g196, Hellgate 1:34 v24 at 26.84 s: a one-block dip and then a rising
  // slope 3 columns past the ball -> wave portal; a wave that let go rode the dip into the slope's face. tools/gengrace.js wave:
  // 5 of 8 normal pieces failed at the way in, 6 of 8 at a size portal, all on a slope met 0.55-0.61 s after the change by a
  // stray tap, which has to live 0.35 s past a tap in the first 0.3 s): over the first ROOM columns the floor never rises and
  // the roof never comes down, so whatever the player does there he only meets flat, D-armed surfaces or slopes he flies along
  // (the way in's room is longer by what trimHead will cut off the piece's head, so 0.75 s of it is left)
  const ROOM = KIN && Math.max(KIN, waveRoom(o.speed)), ROOM_IN = ROOM && (o._roomIn || ROOM);
  const sizeAt = [...keep].filter(([, ch]) => ch === "I" || ch === "S").map(([k]) => +k.split(",")[0]), inRoom = x => sizeAt.some(pc => x >= pc - 1 && x <= pc + ROOM);
  for (let x = 1; x <= Math.min(ROOM_IN, W); x++) { lo[x] = Math.min(lo[x], lo[x - 1]); hi[x] = Math.max(hi[x], hi[x - 1]); }
  // (left to right, g199: where two rooms overlap the later one starts from the earlier one's floor and roof, never under them)
  for (const pc of [...new Set(sizeAt)].sort((a, b) => a - b)) { const a = Math.max(1, pc - 1), b = Math.min(W - 1, pc + ROOM); if (b <= a) continue;
    const mn = Math.min(...lo.slice(a, b + 1)), mx = Math.max(...hi.slice(a, b + 1)); for (let x = a; x <= b; x++) { lo[x] = mn; hi[x] = mx; } }
  // 45-degree envelopes: the floor never steeper than one row a column and never above its limit; the roof the same, from above
  const L = lo.map((_, x) => Math.max(0, Math.min(...lo.map((v, k) => v + Math.abs(k - x))))), U = hi.map((_, x) => Math.min(H, Math.max(...hi.map((v, k) => v - Math.abs(k - x)))));
  const g = map.map(l => [...l]), set = (c, r, ch) => { if (r >= 0 && r < H) g[H - 1 - r][c] = ch; };
  for (let c = C0; c < C1; c++) { const a = L[c], b = L[c + 1], A = U[c], B = U[c + 1];
    for (let r = 0; r < H; r++) set(c, r, ".");
    for (let r = 0; r < Math.min(a, b); r++) set(c, r, "#"); if (b > a) set(c, a, "/"); if (b < a) set(c, b, "\\");
    for (let r = Math.max(A, B); r < H; r++) set(c, r, "#"); if (B > A) set(c, A, "r"); if (B < A) set(c, B, "7"); }
  // the seams with the untouched ends: a column whose floor or roof jumps is blended with a slope if it can be, else left
  for (const [k, ch] of keep) { const [c, r] = k.split(",").map(Number); set(c, r, ch); }
  // spikes on the flats the flight passes clear of (a floor spike's tip 24 over the floor, the wave 5 + a margin)
  const pk = 0.45 + 0.45 * Math.min(1, d), ss = d <= 0.35 ? 0.4 : d <= 0.7 ? 0.5 : 0.6, small = [], at = (c, r) => r < 0 ? "#" : r >= H ? "." : g[H - 1 - r][c];
  for (let c = C0 + 1; c < C1 - 1; c++) { if (R() > pk || c <= ROOM_IN || inRoom(c) || inRoom(c + 1)) continue;
    let mn = Infinity, mx = -Infinity; for (let t = Math.floor((c - 0.5) * TPC); t <= Math.ceil((c + 1.5) * TPC) && t < ys.length; t++) if (t >= 0) { mn = Math.min(mn, ys[t]); mx = Math.max(mx, ys[t]); }
    const f = L[c] === L[c + 1] ? L[c] : null, u = U[c] === U[c + 1] ? U[c] : null;
    // a full spike where the flight passes 18+ over its tip, else a small one (the tier's size, z.offsets) where it passes
    // 14+ over a half-height tip; floor first, else the roof
    const roomUp = f != null ? mn - (f * 30) : -1, roomDn = u != null ? u * 30 - mx : -1;
    if (f != null && at(c, f) === "." && at(c, f - 1) === "#" && (u == null || u - f > 2) && roomUp >= 42 + wx) set(c, f, "^");
    else if (f != null && at(c, f) === "." && at(c, f - 1) === "#" && (u == null || u - f > 2) && roomUp >= 14 + 30 * ss + 5 + wx) { set(c, f, "i"); small.push(c + "," + f); }
    else if (u != null && at(c, u - 1) === "." && at(c, u) === "#" && (f == null || u - f > 2) && roomDn >= 42 + wx) set(c, u - 1, "v");
    else if (u != null && at(c, u - 1) === "." && at(c, u) === "#" && (f == null || u - f > 2) && roomDn >= 14 + 30 * ss + 5 + wx) { set(c, u - 1, "j"); small.push(c + "," + (u - 1)); } }
  if (small.length && o._offsets) for (const k of small) o._offsets[k] = [0, 0, ss];
  return g.map(l => l.join(""));
}
// the shape-first wave (before 2026-11-27), the fallback
const waveShape = o => { const { R, mix, imix, room, W, H, G } = ctx(o, 13), gap = room(6, 5), q0 = mix(0.35, 0.2), q1 = mix(0.65, 0.8);
  // more variety on one screen, legs of every size, short flats between some, and one ground slide (Evgeni 2026-11-27: "wave
  // corridors should have a bit more veriaty on the screen, again a bit more split. and we can add 1 ground slide (where
  // the corridor passes through the ground/floor)"): the floor drops to the ground and the wave slides along it a while
  const top = H - gap - 1, slideAt = W >= 30 ? R.int(Math.round(W * 0.3), Math.round(W * 0.6)) : -1; let slid = false, k = 0, dir = -1;
  const e = line(W, 1, (L, x) => { const mid = x > W * q0 && x < W * q1;
    if (!slid && slideAt >= 0 && x >= slideAt) { slid = true; L.leg(0); L.run(R.int(4, 7)); return; }
    if (k++ % 2 === 0 && R.chance(0.25)) { L.run(R.int(1, 3)); return; }
    const amp = mid ? R.pick([1, 1, 2, 2, 3]) : R.pick([1, 2, 3, 3, 4, 5]);
    dir = -dir; let to = clamp(L.h() + dir * amp, 1, top); if (to === L.h()) { dir = -dir; to = clamp(L.h() + dir * amp, 1, top); }
    L.leg(to); });
  tunnel(G, W, e, gap, H - 1);
  // taller than 13 rows the corridor leaves the 10-row band, so there the wave gets hidden A portals after all (only then:
  // inside one band they did nothing but shift the screen, his note below)
  if (H > 13) bandMovers(G, W, H, "A", x => e(x) + gap / 2, x => Math.max(e(x), e(x + 1)), x => Math.min(e(x), e(x + 1)) + gap);
  // no hidden band movers inside a wave (Evgeni 2026-11-27: "no need portals inside the wave sections if they reach, it will
  // make the screen go bad"; his room-mover lab run showed GD 2.2091 holding no band at all, PHYSICS.md)
  const gp = o.grav === false ? null : gravPair(W, 30);
  // portals on a TURN (the join of two inputs), never mid-leg (Evgeni 2026-11-27 on a generated wave: "portals in waves
  // should usually be on connecting points of clicks or holds, putting them in the middle of a corridor is big difficulty
  // spike"): the nearest column where the line changes direction, at the corridor's middle height there
  if (gp) { const a = joinNear(e, W, gp[0]), b = joinNear(e, W, gp[1]); G.put(a, e(a) + Math.floor(gap / 2), "G"); if (b !== a) G.put(b, e(b) + Math.floor(gap / 2), "N"); }
  return { map: G.rows(), mode: "wave" }; };

// FLAPPY (ufo). Idea: pipes from the floor and the ceiling with a gap at changing heights. Motif: one pipe pair. Varies:
// the gap's height (walks up and down), the spacing, spike tips. Harder: a narrower gap, closer pipes, bigger jumps.
CONCEPT.flappy = "pipe pairs from floor and ceiling; the gap's height walks up and down";
// Evgeni 2026-11-27: "flappy bird generates too much of the same poles there should be some variation in width of
// structures in the gameplays as well, and here as well we want to try and use the extremes": poles 1 to 4 wide, and the
// gap tours the whole 10-row band (the ufo's), from just over the ground (no lower pole) to the band's roof (no upper one)
// FLAPPY, PRESSES FIRST (2026-11-27): the taps come first, on the style's rhythm (on a beat when there is one), skipped
// while the ufo is above its height target (tour(): the target walks over the band); the ufo is stepped as lib/physics.js
// does (a tap sets 7 up, gravity 0.4 x 0.958 falling or slow, 0.6 rising fast, fall capped at 6.4); then the poles: 1-4
// wide at changing spacing, each pair's gap fitted around the path over the pole's columns (a margin of 8; the gap at
// least the tier's room), the lower pole left out when the gap reaches the ground, the upper when it reaches the roof.
// Up to the band's 10 rows; taller maps use the shape-first version (its hidden U portals).
function ufoStepG(st, tap, g) { if (g > 0) return ufoStep(st, tap); const m = { y: -st.y, vy: -st.vy }; ufoStep(m, tap); st.y = -m.y; st.vy = -m.vy; }
function ufoStep(st, tap) { if (tap && st.vy < 7) st.vy = 7; const falling = st.vy <= 2 * SHIP.g;
  st.vy = Math.round((st.vy - (falling ? 0.4 : 0.6) * SHIP.g * SHIP.DTS) * 1000) / 1000; st.vy = clamp(st.vy, SHIP.DOWN, SHIP.UP); st.y += st.vy * SHIP.DTS; }
// REVERSE (Evgeni 2026-11-28, on the catalogue: "need revesre in flappy"): o.reverse true / false, else 40% of seeds. The
// piece is made 6 columns shorter and turned upside down (rows mirrored, ^ <-> v), a ceiling row over it, and in front of
// it a gravity portal on the ground the ufo flies through, so it plays the mirrored plan hanging from the roof; make()'s
// replay keeps only seeds whose plan clears that way.
// (not asked: 40% of seeds from hard up, never below: GRAVITY BY TIER, Evgeni 2026-12-03 "normal minimal"; the reversed piece's
// 11-column lead-in was also a 1.3 s no-click stretch at every easy / normal join into it, layout stats 2026-12-04)
GEN.flappy = o => { const W0 = o.cols ?? 48, dA = o.tier0 ?? (typeof o.tier === "number" ? o.tier : TIERS[o.tier] ?? 0.2), rev = o.reverse != null ? !!o.reverse : dA >= TIERS.hard - 1e-9 && rng(((o.seed ?? 1) * 6151 + 3) >>> 0)() < 0.4;
  // THE LEAD-IN CLIMBS (2026-12-05, layout stats: the reversed piece's 11 columns of falling up were a 1.9-2.2 s no-click join
  // after every robot at harder): two planned taps at columns 1 and 3 lift the ufo to the roof, the gravity gate (a full G
  // column) at column 6 turns it there, and the body starts 9 columns in -- as many seeds clear as with the old drift
  // (16 vs 17 of 24, harder), and the plan has clicks from its first column
  const PF = 9, PG = 6, LEAD = [1, 3]; if (!rev || W0 < 20 || (o.rows ?? 10) > 10) return flappyUp(o);
  // its planned gravity pairs mirror with it: the body plays upside down, so a pair's G / N walls swap (N flips it upright, G back)
  const z = flappyUp(Object.assign({}, o, { cols: W0 - PF, entry: 0 }, o.exit != null ? { exit: (o.rows ?? 10) - 1 - o.exit } : {})), H = z.map.length, sw = { "^": "v", "v": "^", G: "N", N: "G" };
  const body = z.map.slice().reverse().map(l => [...l].map(ch => sw[ch] || ch).join(""));
  const map = ["#".repeat(W0)].concat(body.map((l, i) => (i === H - 1 ? "#".repeat(PF) : ".".repeat(PG) + (i >= 1 ? "G" : ".") + ".".repeat(PF - PG - 1)) + l));
  return { map, mode: "ufo", presses: LEAD.concat(z.presses.map(c => +(c + PF).toFixed(4))), reverse: true, ...(z.gravPlanned != null ? { gravPlanned: z.gravPlanned } : {}),
    path: (z.path || []).map(([c, r]) => [+(c + PF).toFixed(2), +(H - 1 - r).toFixed(2)]) }; };
function flappyUp(o) { const { R, imix, room, len, chance, W, H, G, mix, style, onBeat, entry } = ctx(o, 10), gh = room(5, 3);
  // taller than the band (Evgeni 2026-11-28: "try to extend the generators to use full height when possible"): GD keeps a
  // ufo in a 10-row band, so where the planned path comes within 2 rows of the band's edge a U (a ufo portal in a ufo: the
  // band set again around it, lib/physics.js) goes on the path itself, in the gap the poles are fitted around
  if (H > 10 && o.shape) return flappyShape(o);
  const movers = []; let bandLo = 0;
  // it comes in at a random height (Evgeni 2026-11-28): on a pillar b0 rows high over the first 3 columns (up to row 4,
  // so the ufo's band stays at the ground)
  const b0 = entry(0, Math.min(4, H - 6)); if (b0 > 0) G.box(0, 2, 0, b0 - 1);
  const TPC = 30 / (SHIP.X * (+o.speed || 1)), T = Math.floor(W * TPC), top = H * 30, m = 8, next = tour(R, 1, H - 2);   // at its speed, as flyPlan
  // FEWER TAPS (Evgeni 2026-11-28 on the 🎲 flappy: "this is way too much cps and clicks for intended path"): measured 2.0 /
  // 2.2 / 2.6 taps a second (easy / normal / harder, 30 draws at 50 columns); now longer gaps (0.85 s easy to 0.55 s
  // harder; a climb taps at 0.45 of it, as the ufo needs to rise): the ufo falls further between taps, a flappier path
  const gap0 = (o.flapGap ?? (H > 10 ? mix(0.55, 0.32) : mix(0.85, 0.55))) * COLS_PER_SEC;   // a tall map (bands): as before (its band movers want the quicker taps)   // columns between taps: easy slow, harder quick
  let tgt = next(Math.round(H / 2)), nextTap = onBeat(R.int(2, 3), 1.5), rest = 0, rests = 0; const st = { y: b0 * 30 + 15, vy: 0 }, ys = [], taps = [];
  // GRAVITY PLANNED IN THE FLIGHT (Evgeni 2026-12-04: "everything should be planned"; the ufo had none, only the whole-piece
  // reverse): pairs by tier as GEN.fly's (gravSpans), each span flown upside down (a tap pushes down, it falls up), its
  // targets kept 3 rows under the band's roof (no ride on the bare roof), no rests on the floor in it; the poles are fitted
  // round that path and the G / N walls stand in open columns at g0 / g1 (a whole column, no way round)
  const gravs = H <= 10 ? gravSpans(o, W) : [], gAt = c => gravAt(gravs, c); let g = 1;
  const tgtG = v => g > 0 ? v : Math.min(v, H - 3);
  for (let t = 0; t < T; t++) { const c = t / TPC; let tap = false;
    { const g2 = gAt(c); if (g2 !== g) { g = g2; st.vy *= 0.5; tgt = tgtG(tgt); } }
    if (c >= nextTap - 1e-6) { const row = st.y / 30;
      // A REST ON THE FLOOR now and then (the same note: fewer clicks): from a low point the ufo comes down and sits on the
      // ground for 0.6-1.2 of a gap (no tap), then climbs again; 2 rests a piece at most; a tall map (bands) keeps flying.
      // rest: 0 = none, > 0 = resting until that column, -1 = rested, until the ufo is up again (row > 3)
      if (H <= 10 && g > 0 && gAt(c + gap0 * 1.5) > 0 && rest === 0 && rests < 2 && Math.abs(tgt - row) < 1 && row < 2.5 && R.chance(mix(0.45, 0.25)) && c > 4 && c < W - 10) { rest = c + gap0 * (0.6 + R() * 0.6); rests++; }
      if (rest > 0 && c >= rest) { rest = -1; tgt = tgtG(Math.max(4, next(Math.round(row)))); }
      if (rest === -1 && (row > 3 || g < 0)) rest = 0;
      if (Math.abs(tgt - row) < 1 && rest === 0) tgt = tgtG(next(Math.round(row)));
      // o.exit (2026-12-13, strict doors: the ufo left at row 1 whatever came next, and the ball after it climbed 4 rows in the join):
      // the last 55% heads for the row the next section comes in at, as the ship (GEN.fly) does; no rests there
      if (o.exit != null && c > W * 0.45) { tgt = tgtG(clamp(Math.round(o.exit), 1, H - 2)); if (rest > 0) rest = -1; }
      if (rest <= 0) { if (g > 0 ? row < tgt + 0.6 && st.y < top - 75 : row > tgt - 0.6 && st.y > 75) { tap = true; taps.push(+c.toFixed(4)); } }   // above the target: let it fall a beat (upside down: below it, let it rise)
      // climbing to a higher target takes quicker taps (one every 0.55 s can't hold a ufo up)
      // (no tap this time: look again a third of a gap on, so a falling ufo taps once it is down to its target, not a gap late)
      nextTap = onBeat(c + gap0 * (!tap && H <= 10 ? 0.35 : (g > 0 ? row < tgt - 0.5 : row > tgt + 0.5) ? (H > 10 ? 0.55 : 0.45) : 1) * (0.8 + R() * 0.4) / style.pace(c), c + 0.15 * COLS_PER_SEC); }   // never two taps under 150 ms apart (gencheck burst: "humans cant do such adjustant clicks")
    if (H > 10) { const row = st.y / 30 - 0.5, lastM = movers.length ? movers[movers.length - 1].c : -9;
      if (c > 3 && c < W - 3 && c - lastM >= 3 && ((row > bandLo + 8 && bandLo + 10 < H) || (row < bandLo + 2 && bandLo > 0))) {
        const r = Math.round(st.y / 30 - 0.5), cc = Math.round(c); movers.push({ c: cc, r }); bandLo = Math.max(0, Math.floor((r * 30 + 15 - 150) / 30)); } }
    ufoStepG(st, tap, g); if (g < 0 && st.y > top - 15) { st.y = top - 15; st.vy = 0; } if (H > 10 && st.y > (bandLo + 10) * 30 - 15) { st.y = (bandLo + 10) * 30 - 15; st.vy = 0; } if (H > 10 && bandLo > 0 && st.y < bandLo * 30 + 15) { st.y = bandLo * 30 + 15; st.vy = 0; } const fl = (c + 0.5 < 3 ? b0 : 0) * 30 + 15; if (st.y < fl) { st.y = fl; st.vy = 0; }   // (on the pillar while over it) if (st.y > top - 15) { st.y = top - 15; st.vy = 0; }
    ys.push(st.y); }
  const yb = Array(W).fill(1e9), yt = Array(W).fill(-1e9);
  for (let t = 0; t < ys.length; t++) { const c = Math.floor(t / TPC); if (c < W) { yb[c] = Math.min(yb[c], ys[t] - 15); yt[c] = Math.max(yt[c], ys[t] + 15); } }
  const wallCols = gravs.flatMap(q => [q.g0, q.g1]);
  for (let c = 3; c < W - 2;) { let pw = Math.min(W - 2 - c, R.pick([1, 2, 2, 3, 4]));
    { const w = wallCols.find(x => x >= c - 1 && x <= c + pw); if (w != null) { if (w - 1 - c >= 1) pw = w - 1 - c; else { c = w + 2; continue; } } }
    let lo = 1e9, hi = -1e9; for (let x = c - 1; x <= c + pw; x++) { lo = Math.min(lo, yb[x]); hi = Math.max(hi, yt[x]); }
    let g0 = Math.floor((lo - m) / 30), g1 = Math.ceil((hi + m) / 30);   // the gap's rows [g0, g1)
    while (g1 - g0 < gh) { if (R.chance(0.5) && g0 > 0) g0--; else if (g1 < H) g1++; else g0--; }
    g0 = Math.max(0, g0); g1 = Math.min(H, g1);
    if (g0 > 0) { G.box(c, c + pw - 1, 0, g0 - 1); if (g0 > 1 && yb[c] > (g0 - 1) * 30 + 30 + 8 && chance(0.4, 0.7)) { /* the pole's top is the hazard's place: a spike tip */ G.put(c, g0 - 1, "^"); } }
    if (g1 < H) G.box(c, c + pw - 1, g1, H - 1);
    c += pw + len(room(5, 3), room(7, 4)); }
  for (const v of movers) G.put(v.c, v.r, "U");
  for (const { g0, g1 } of gravs) for (const [c, ch] of [[g0, "G"], [g1, "N"]]) for (let r = 0; r < H; r++) if (G.rows()[H - 1 - r][c] === ".") G.put(c, r, ch);
  // NO SKIPPED TAP (Evgeni 2026-11-28 on the 🎲 flappy: "in some places where i am on the ground, i dont need to jump. need
  // to apply those (if i dont click im getting to the next point test - making it a 'skip to intended')"): each tap left
  // out, the ufo stepped as the plan was (ufoRun: blocks are landed on from above, hit from the side or below = death,
  // spikes by GD's 6 x 12 box); if it still lives a column past the next tap, a spike goes on the floor where it sits
  // and the plan doesn't pass, kept when the plan still clears and the skip now dies. In the page too (no replay needed).
  if (H <= 10) { const map0 = () => G.rows();
    const ufoRun = (mp, tp, until) => { const ticks = new Set(tp.map(c => Math.round(c * TPC))), st = { y: b0 * 30 + 15, vy: 0 };
      const cell = (c, r) => c < 0 || c >= W || r < 0 || r >= H ? "." : mp[H - 1 - r][c];
      let gg = 1; for (let t = 0; t < T; t++) { const c = t / TPC; if (c > until) return true; const y0 = st.y; { const g2 = gAt(c); if (g2 !== gg) { gg = g2; st.vy *= 0.5; } } ufoStepG(st, ticks.has(t), gg);
        const fl = (c + 0.5 < 3 ? b0 : 0) * 30 + 15; if (st.y < fl) { st.y = fl; st.vy = 0; } if (st.y > top - 15) { st.y = top - 15; st.vy = 0; }
        const x = c * 30; for (let cc = Math.floor(c - 0.6); cc <= Math.floor(c + 0.6); cc++) for (let r = Math.floor(st.y / 30) - 1; r <= Math.floor(st.y / 30) + 1; r++) { const ch = cell(cc, r);
          if (ch === "#" && x + 15 > cc * 30 + 2 && x - 15 < cc * 30 + 28 && st.y + 15 > r * 30 && st.y - 15 < r * 30 + 30) {
            if (gg > 0 && y0 - 15 >= r * 30 + 30 - 1 && st.vy <= 0) { st.y = r * 30 + 45; st.vy = 0; } else if (gg < 0 && y0 + 15 <= r * 30 + 1 && st.vy >= 0) { st.y = r * 30 - 15; st.vy = 0; } else return false; }
          if ((ch === "^" || ch === "v") && x + 15 > cc * 30 + 12 && x - 15 < cc * 30 + 18 && st.y + 15 > r * 30 + 9 && st.y - 15 < r * 30 + 21) return false; } }
      return true; };
    const altY = (tp, until) => { const ticks = new Set(tp.map(c => Math.round(c * TPC))), st = { y: b0 * 30 + 15, vy: 0 }, out = [];
      let gg = 1; for (let t = 0; t < T && t / TPC <= until; t++) { { const g2 = gAt(t / TPC); if (g2 !== gg) { gg = g2; st.vy *= 0.5; } } ufoStepG(st, ticks.has(t), gg); if (st.y > top - 15) { st.y = top - 15; st.vy = 0; } const c = t / TPC, fl = (c + 0.5 < 3 ? b0 : 0) * 30 + 15; if (st.y < fl) { st.y = fl; st.vy = 0; } out.push([c, st.y]); } return out; };
    if (ufoRun(map0(), taps, W)) for (let i = 0; i < taps.length; i++) { const until = Math.min(W - 1, (taps[i + 1] ?? W - 2) + 1), alt = taps.filter((_, j) => j !== i);
      if (!ufoRun(map0(), alt, until)) continue;
      const AY = altY(alt, until), cands = AY.filter(([c, y]) => c > taps[i] + 0.5 && c < W - 3 && y < 15 + 30 * 0.6).map(([c]) => Math.floor(c));
      let done = false;
      for (const cc of [...new Set(cands)]) { if (map0()[H - 1][cc] !== "." || !(yb[cc] > 21 + 8 && (yb[cc - 1] ?? 1e9) > 21 + 8 && (yb[cc + 1] ?? 1e9) > 21 + 8)) continue;
        G.put(cc, 0, "^"); if (ufoRun(map0(), taps, W) && !ufoRun(map0(), alt, until)) { done = true; break; } G.put(cc, 0, "."); }
      if (done) continue;
      // in the air: a pole pair of one column where the skipped run is over a row off the plan, its gap fitted to the plan
      // (margin m) and widened to gh away from the skipped run, so the skip hits a pole
      const ay = altY(alt, until), aAt = cc => { const q = ay.filter(([c]) => Math.floor(c) === cc); return q.length ? [Math.min(...q.map(v => v[1])), Math.max(...q.map(v => v[1]))] : null; };
      for (let cc = Math.ceil(taps[i] + 1); cc <= Math.min(until, W - 3) && !done; cc++) { const mp = map0(); if ([cc - 1, cc, cc + 1].some(x => x >= 0 && x < W && mp.some(l => l[x] === "#"))) continue;
        const a = aAt(cc); if (!a) continue; const lo = Math.min(yb[cc], yb[cc - 1] ?? 1e9, yb[cc + 1] ?? 1e9), hi = Math.max(yt[cc], yt[cc - 1] ?? -1e9, yt[cc + 1] ?? -1e9);
        let g0 = Math.floor((lo - m) / 30), g1 = Math.ceil((hi + m) / 30); const below = a[0] - 15 < lo - 30;
        while (g1 - g0 < gh) { if (below ? g1 < H : g0 <= 0) g1++; else g0--; }
        g0 = Math.max(0, g0); g1 = Math.min(H, g1); if (g0 <= 0 && g1 >= H) continue;
        const sv = mp.map(l => l); if (g0 > 0) G.box(cc, cc, 0, g0 - 1); if (g1 < H) G.box(cc, cc, g1, H - 1);
        if (ufoRun(map0(), taps, W) && !ufoRun(map0(), alt, until)) done = true;
        else for (let r = 0; r < H; r++) G.put(cc, r, sv[H - 1 - r][cc]); } } }
  // a spike tip replaces the pole's top block, so the gap stays as fitted (the block under it carries it)
  return { map: G.rows(), mode: "ufo", presses: taps, ...(o.gravRate != null ? { gravPlanned: gravs.length } : {}), path: (() => { const p = []; for (let t = 0; t < ys.length; t += 8) p.push([+(t / TPC).toFixed(2), +(ys[t] / 30 - 0.5).toFixed(2)]); return p; })() }; }
// the shape-first flappy (taller than the band: its hidden U portals)
const flappyShape = o => { const { R, imix, room, len, chance, W, H, G } = ctx(o, 10), gh = room(5, 3), next = tour(R, 1, H - gh); let g = R.int(2, 4);
  G.box(0, W - 1, 0, 0);
  let bc = 5;   // the band's centre row (taller than 10 rows: hidden ufo portals in the pole gaps move it, bandMovers)
  for (let c = 3; c < W - 2;) { const pw = Math.min(W - 2 - c, R.pick([1, 2, 2, 3, 4]));
    if (g > 1) { G.box(c, c + pw - 1, 0, g - 1); G.put(c, g - 1, "^"); }
    if (g + gh < H) { G.box(c, c + pw - 1, g + gh, H - 1); G.put(c + pw - 1, g + gh, "v"); }
    if (c + pw + 2 < W - 2 && g > 2 && chance(0.3, 0.6)) G.put(c + pw + 2, 1, "^");
    // the next gap: toward the other half of the band, but a ufo climbs only so fast, so far gaps get more room between
    let g2 = next(g); if (H > 10) g2 = clamp(g2, g - 5, g + 5);
    // a band mover in this gap (the ufo can't go round it: the poles hold it) set between this gap and the next
    if (H > 10) { const t = (g + gh / 2 + g2 + gh / 2) / 2; if (Math.abs(t - bc) >= 2) { const r = clamp(Math.round(t), g, g + gh - 1);
      G.put(c + Math.floor((pw - 1) / 2), r, "U"); bc = Math.max(0, Math.floor((r * 30 + 15 - 150) / 30)) + 5; } }
    const far = Math.abs(g2 - g);
    c += pw + len(room(6, 4), room(7, 5)) + Math.max(0, far - imix(3, 4)); g = g2; }
  return { map: G.rows(), mode: "ufo" }; };

// BALL (v2, rebuilt 2026-11-27 after Evgeni: "the generator is bad, i compare the cps, the variaty, height changes, blocks
// in the middle"; measured against his drawing by tools/sectionstats.js). How his ball corridor works: the ball rolls on a
// SURFACE, flips, flies across to the next surface on the other side, and so on; every surface is either a mass (a floor
// mass up from the ground, a ceiling mass down from the top) or a PIECE FLOATING IN THE MIDDLE, landed on from above or from
// below; spike pits under everything, hanging spikes and spikes at surface ends. Built by construction, not by the solver:
// each surface starts where a flip in the last `win` columns of the one before lands (the ball's travel time across the
// height difference), so the flip window is the overlap; early flips fly into open space, late ones roll off into a pit.
// Varies: surface width, kind (mass / middle piece), height step (big and small), a hazard at a surface's end.
CONCEPT.ball = "flip from surface to surface on the other side: floor and ceiling masses and pieces floating in the middle, at big and small height steps, over saw pits";
const BALL_G = 1670;   // ball gravity, units/s^2 (Clutterfunk recording: 0.464 units/frame^2 at 60 fps)
// columns the ball flies to cross `rows` after a tap, stepped tick by tick as lib/physics.js does: the tap sets 3.354
// towards the new side (jump speed, halved by the flip, x 0.6), then 0.6 x 0.958 gravity, fall capped at 15
// (the old closed form sqrt(2h/g) left out the 3.354 and was ~30% long on a 3-row cross)
const ballTravel = (rows, v0 = 3.354) => { let y = 0, vy = v0, n = 0; const h = Math.max(0.5, rows) * 30;
  while (y < h && n < 2000) { vy = Math.min(15, vy + 0.958199 * 0.6 * 0.225); y += vy * 0.225; n++; } return n * CUBE.X / 30; };
GEN.ball = o => rollers(o, { mode: "ball", band: 8, travel: ballTravel });
// the ball's body, shared with the spider (a 9-row band, and it crosses instantly: the spider teleports to the other side)
// and with "ball portals" (some flips made by a gravity portal at the surface's end instead of a click)
function rollers(o, { mode, band, travel, portals = 0, hops = 0, overlap = null }) { const { R, d, mix, imix, chance, W, H, G, style, onBeat, entry } = ctx(o, 10), BT = Math.min(H, band);   // the band: rows 0..band-1
  // A TIMED BALL (Evgeni 2026-11-30 on ThroughHell: "the ball is too free, like no timings almost at all"; its presses had
  // 300-500 ms windows at hard): from easy up to harder `tight` grows 0 -> 1 (normal 0.35: Evgeni 2026-11-30, the ball at normal "completely free") (o.ballTight overrides): every surface ends
  // in a spike, and ends right after its latest press, so a late flip rolls into it instead of off the edge; the flip
  // window itself (win) narrows a little more. 0 = the old ball.
  const tight = travel === ballTravel ? clamp(o.ballTight ?? (d - TIERS.easy) / (TIERS.harder - TIERS.easy), 0, 1) : 0;
  const rollFast = 1 + 0.6 * tight + (tight ? 0.5 * Math.max(0, d - TIERS.harder) : 0);   // the roll between flips, / this (see below)
  const rollBase = R.pick([R.int(2, 3), R.int(imix(4, 3), imix(6, 5)), R.int(imix(4, 3), imix(6, 5))]);   // the ball's roll between presses for this generation
  const win = mix(2.6, 1.4) * (1 - 0.25 * tight), late = win / 2, early = win / 2;   // flip window, columns: half of it after the planned press, half before
  // THE ENTRY (Evgeni 2026-11-28, random): the row it comes in at (a mass from the ground), and the band the mode portal
  // in the join's last column sets from there (lib/physics.js: floor = the portal's y - half the band, so 3 rows under the
  // entry for the ball and the spider): taller maps any height, short ones 2-3 (the band stays at the ground)
  const tall = H > BT + 2, aE = entry(2, tall ? H - BT + 2 : 3), O0 = clamp(aE - 3, 0, Math.max(0, H - 1 - BT));
  const S = [{ side: 1, kind: "mass", y: aE - O0, c0: 0, c1: R.int(5, 7) + Math.ceil(Math.max(0, arriveCol(mode, o.speed) - 3.3)), O: O0 }];   /* c1: past the join's landing (arriveCol) */ if (travel === ballTravel) { S[0].press = onBeat(S[0].c1 - late, Math.max(3, arriveCol(mode, o.speed) + 0.6)); S[0].c1 = Math.max(S[0].c1, Math.ceil(S[0].press + late)); } else S[0].press = S[0].c1 - late;   // y: the surface's row (floor side: the row the ball rolls on; ceiling side: the row it hangs in), in its band (O = the band's floor row)
  // TALLER THAN THE BAND (Evgeni 2026-11-27: "spider and ball still dont generate more than the original height regardless
  // if i am in height x100"): a hidden portal of the mode on a surface (L ball, P spider: the roller runs through it, so it
  // can't be skipped) re-bands around it (lib/physics.js: floor = its y - band/2), so the band wanders up and down the map;
  // the next surfaces are built in the new band. The ground spikes and the ceiling bar follow the band.
  const moverCh = mode === "spider" ? "P" : "L", CL = climber(o.seed, H, BT, tall); let O = O0, dr = 0, prevPortal = false, sinceBig = 0;
  // PLANNED TO THE EXIT (2026-12-02, tools/genfirst.js: 72% of ball seeds ended with over 0.5 s and no input, the last surface's
  // press being dropped as the piece's end): the ball keeps planning surfaces past the edge while the last kept press leaves
  // more than ~0.45 s; its flip may land in the join after (the next part), and planCheck has the last word, as the cube edge fill
  const tailC = 0.45 * COLS_PER_SEC * (+o.speed || 1), lastKept = () => { let m = -1; for (let i = 0; i < S.length - 1; i++) { const t = S[i]; if (t.press != null && !t.portal && t.press < W - 1) m = Math.max(m, t.press); } return m; };
  const orbH0 = travel === ballTravel ? (o.orbHops ?? (d >= TIERS.hard - 1e-9 ? 0.22 : d >= TIERS.normal - 1e-9 ? 0.12 : 0)) : 0;   // AN ORB HOP (below)
  // ORB CLICKS AS A QUOTA, NOT A CHANCE (Evgeni 2026-12-03 on the layout lab's ball corridors at extreme, orbs on: "none fit
  // here ... the generation should place the orbs on its own not just adjust"): with o.orbs (orb clicks per 10 columns, the
  // tier's rate typebuild and the lab pass) the plan aims at round(orbs x W / 10) orb hops, the chance on each surface the
  // share still owed over the surfaces left (~7 columns a surface); o.orbs 0 = none planned, no o.orbs = the old chance
  const orbWant = travel === ballTravel && o.orbs != null ? Math.round(+o.orbs * W / 10) : null; let orbGot = 0;
  while (S[S.length - 1].c1 < W || (travel === ballTravel && o.planToExit !== false && S.length < 400 && S[S.length - 1].press != null && S[S.length - 1].press < W - 1.5 && W - lastKept() > tailC)) {
    { const p = S[S.length - 1];
      if (tall && S.length > 1 && p.c1 - p.c0 >= 4 && p.c1 < W - 4 && (R.chance(0.6) || dr)) {
        const abs = p.y + O, O2 = clamp(abs - Math.floor(BT / 2), 0, H - 1 - BT), rel = abs - O2;
        const ok = p.side > 0 ? rel >= 0 && rel <= BT - 4 : rel >= 3 && rel <= BT - 1;
        if (ok && O2 !== O && (!dr || Math.sign(O2 - O) === dr)) { p.mover = { c: Math.min(p.c1 - 1, p.c0 + Math.ceil(win) + 1), O: O2 }; p.y = rel; O = O2; } } }
    dr = CL.drift(O);
    // CLICK INTO A PORTAL (Evgeni 2026-11-29, his pick on ball portals: "Click into a portal"): the click lifts the ball off a
    // surface that ends in a spike, a gravity portal in its flight turns it back, and it lands on the SAME side past a pit.
    // The portal adds a move; the click stays (it is the hop's own press). Its arc is the sim's numbers (ballTravel's
    // steps, a flip halving vy): up `rise` rows to the portal, then back down to the surface's row.
    { const p = S[S.length - 1];
      // AN ORB HOP, PLANNED (Evgeni 2026-12-02: "for balls, the blue are usually useless, unless they are in the end ... but in the
      // air they can act as something you actually much click to change directions and continue"; "orbs are not placed after
      // gameplay is decied ... it has to planned as part of the gameplay itself"): the same hop with a BLUE ORB in its flight
      // instead of the portal: the click lifts the ball off a surface that ends in a spike, a second click on the orb throws it
      // back (the sim's blue orb on a ball: vy 11.18 x 0.8 toward the surface, x 0.7) onto the same side past the pit. Left
      // out, the ball flies on across the band onto the edge's spikes: the orb's click is the only way on.
      const orbH = orbWant == null ? orbH0 : orbGot >= orbWant ? 0 : Math.min(0.95, (orbWant - orbGot) / Math.max(1, (W - 12 - p.c1) / 7));
      if ((hops || orbH) && travel === ballTravel && p.hopOk !== false && !p.portalNext && !p.bigNext && !p.mover && S.length > 1 && p.press != null && p.c1 < W - 12 && R.chance(hops + orbH - hops * orbH)) {
        const byOrb = R() * (hops + orbH) < orbH;
        const rise = byOrb ? R.pick([2, 3]) : R.pick([1.5, 2, 2.5]), room = p.side > 0 ? BT - 1 - p.y : p.y;
        if (room >= rise + 1.5) {
          const CX = CUBE.X / 30, g6 = CUBE.g * 0.6 * CUBE.DTS; let y = 0, vy = 3.354, n = 0;
          while (y < rise * 30 && n < 2000) { vy = Math.min(15, vy + g6); y += vy * CUBE.DTS; n++; } const up = n * CX;
          if (byOrb) { vy = -CUBE.J * 0.8 * 0.7; while (y > 0 && n < 4000) { vy = Math.max(-15, vy - g6); y += vy * CUBE.DTS; n++; } }
          else { vy /= 2; while (y > 0 && n < 4000) { vy -= g6; y += vy * CUBE.DTS; n++; } } const tot = n * CX;
          const pr = p.press, pc = Math.round(pr + up), prow = p.y + p.side * Math.round(rise);
          if (pc > p.c1 && pc < W - 4) {
            if (!p.end) { p.end = true; p.c1 = Math.max(p.c1, Math.ceil(pr + late)) + 1; }
            p.hop = { c: pc, row: prow, orb: byOrb, press: byOrb ? +(pr + up).toFixed(2) : undefined }; if (byOrb) orbGot++;
            // NO WAY ROUND THE ORB (Evgeni 2026-12-02: "need to always check you cant skip the intended orbs"): the ball that
            // leaves the orb out flies on across the band and lands on the far edge here (the hop's press anywhere in its
            // window): that stretch of the far edge is kept hazard (drawn below, after the edges are cleared)
            if (byOrb) { const far = travel(room); p.hop.skip = [Math.floor(pr - early + far) - 1, Math.ceil(pr + late + far) + 2]; }
            const c0 = Math.max(pc + 1, Math.floor(pr - early + tot));
            let roll = travel === ballTravel ? Math.max(2, Math.round((rollBase + R.int(-1, 1)) / style.pace(c0))) : 3;
            let nextPress = onBeat(pr + tot + roll, pr + tot + 2);
            const w = Math.max(Math.ceil(nextPress + late) - c0, Math.ceil(pr + late + tot) + 1 - c0, 2);
            const nw = { O, side: p.side, kind: p.kind, y: p.y, c0, c1: c0 + w, thick: p.kind === "mid" ? (p.thick || 1) : 0, end: chance(0.25, 0.5), hopOk: false };
            nw.press = +nextPress.toFixed(2); if (nw.end) nw.c1++;
            S.push(nw); continue; } } } }
    // moves of 2-4 rows, under half the band on average (Evgeni 2026-11-27: "in the jumping modes, that the average length
    // of movement is below the half of the full length, just to have less updown from ground to floor"), and the play
    // height wandering over the whole band both ways ("the height of the gameplay is too similar ... more balanced across
    // the y axis, in both directions"): pieces in the middle, a floor or ceiling mass only at the band's edges
    // LONGER FLIPS (Evgeni 2026-11-28: "some of the jumps are short distances ... while we could extend them in theory
    // more ... not some, like all"): 3-6 rows, 4-5 most often (a distribution, not a cap; the band's edges still clamp it)
    const p = S[S.length - 1], side = -p.side, step = CL.step(side, o.maxStep ? R.int(2, o.maxStep) : flipStep(R, BT, mode), dr, 3);
    // a floor-side surface sits low enough to flip up from (row <= BT - 4), a ceiling-side one high enough to drop from
    // and now and then the very edges (Evgeni 2026-11-27: "all our sections should involve the ground/floor at some of the
    // play. even those fully blocked (ball / spider...)"): a stretch rolled on the ground itself (row 0, its spikes taken
    // away there) or under the ceiling bar (row BT - 1)
    const edge = R.chance(0.3) || (dr && (side < 0) === (dr > 0));   // climbing: the flip toward the target may reach the band's edge, so the next band portal moves it 3 rows
    // a portal flip is a short one, 2 rows (its travel ~2 columns), so the clicks either side of it stay about a roll apart
    const pst = p.portalNext ? 2 : step;
    // BIG FLIPS (Evgeni 2026-11-28: "we can allow bigger spider patterns along the y ... the spider patterns still dont do
    // big jumps, max half screen im seeing. same for ball"): now and then (more on a tall map) a flip goes to the band's very
    // edge and the next one crosses the whole band, floor to ceiling (BT - 1 rows: 7 for the ball, 8 for the spider)
    // (a timed ball flips more often, so after 3 flips with no big one the next two make one: gencheck nobigflip)
    const bigNow = !!p.bigNext && !p.portalNext, bigNext = !bigNow && !p.portalNext && !p.bigNext && (R.chance(o.bigFlip ?? (H > BT ? 0.15 : 0.08)) || (tight > 0 && sinceBig >= 2));
    sinceBig = bigNow ? 0 : sinceBig + 1;
    let y = side < 0 ? clamp(p.y + pst, Math.max(3, p.y + 2), edge ? BT - 1 : BT - 2) : clamp(p.y - pst, edge ? 0 : 1, Math.min(BT - 4, p.y - 2));
    if (bigNow || bigNext) y = side < 0 ? BT - 1 : 0;
    const kind = side < 0 ? (y >= BT - 2 ? "mass" : "mid") : (y <= 1 ? "mass" : "mid");
    // a portal flip happens exactly at the surface's end (no window to leave); travel 0 = the spider's instant crossing
    // A PORTAL NEVER STANDS IN FOR A CLICK (Evgeni 2026-11-28 on ball portals: "we shouldnt replace a click with a portal, it
    // feels like we skip clicks. portals are fine but instead of clicks"): never two portal flips running, and the surface
    // flip is a short one (2 rows), so the clicks either side of it stay close (gencheck portalgap)
    // (decided a surface ahead, p.portalNext, so the surface that ends in the portal is short too)
    const byPortal = !!p.portalNext && p.c1 + 2 < W, afterPortal = prevPortal; prevPortal = byPortal;
    const portalNext = !!portals && !byPortal && R.chance(portals);
    // the portal stands where the click it replaces would have been (the surface ends there), not a roll later
    if (byPortal && p.press != null) p.c1 = Math.max(p.c0 + 1, Math.round(p.press));
    // PRESSES FIRST (Evgeni 2026-11-27: "our generating solves by design and we just patch the timings"): every surface
    // carries its planned press (p.press, a column); the next surface starts where a press `early` columns before it lands
    // (the sim's arc, ballTravel) and runs past where the latest press lands; the next press comes after a roll on it, its
    // gap to this press snapped to the song's half beats when there is a beat
    let d = Math.abs(p.y - y), flip = p.c1 - (p.end ? 1 : 0), roll = R.pick([R.int(2, 3), R.int(imix(4, 3), imix(6, 5)), R.int(imix(4, 3), imix(6, 5)), R.int(imix(9, 7), imix(12, 9))]);   // short, medium, long: his rests vary a lot (CV ~1)
    // the ball (presses first): the generation's own roll, +-1 column, a long rest one surface in 7 (Evgeni: one click style per generation)
    if (travel === ballTravel) roll = R.chance(0.14) ? R.int(imix(9, 7), imix(12, 9)) : rollBase + R.int(-1, 1);
    // and a timed ball rolls less between flips (Evgeni 2026-11-30, "too free"; the official ball moves 3.3 legs a second,
    // ours 1.65, its dwell 0.26 against our 0.6: knowledge/move_study.json): 1.6x the pace at harder, 1.7x insane, 1.8x extreme
    if (travel === ballTravel) roll = Math.max(2, Math.round(roll / style.pace(p.c1) / rollFast));   // the generation's click style
    // around a portal both rolls are short (the portal a column after its surface's landing, the click 2 after the portal's):
    // the two flips then take about one click's gap, so the clicks keep their rate
    if (portalNext) roll = 1; else if (byPortal) roll = 2;
    else if (o.rollScale) roll = Math.max(2, Math.round(roll * o.rollScale));
    const tv = travel === ballTravel && byPortal ? ballTravel(d, 0) : travel(d), pr = p.press ?? flip - win / 2;   // a portal flips the ball from rest
    let c0 = travel === ballTravel && !byPortal ? Math.floor(pr - early + tv) : Math.round(flip + tv - (byPortal ? 0 : tv ? win : -1));
    c0 = Math.max(p.c0 + 2, c0);
    let nextPress = (byPortal ? p.c1 + 1 : pr) + tv + roll;
    if (travel === ballTravel) nextPress = onBeat(nextPress, (byPortal ? p.c1 + 1 : pr) + tv + 2);   // on a beat, after the landing and a roll of 2
    // (planned to the exit: a roll that would carry the next press past the edge with an empty end behind it is cut short, the
    // press ~0.25 s before the edge, when the landing and a roll of 2 still fit)
    if (travel === ballTravel && o.planToExit !== false && !byPortal && nextPress >= W - 1.5 && W - pr > tailC && pr + tv + 2 <= W - 2.5) nextPress = W - 2.5;
    const w = travel !== ballTravel ? roll : Math.max(Math.ceil(nextPress + late) - c0, Math.ceil((byPortal ? p.c1 + 1 : flip) + tv) + 1 - c0, 2);   // the spider: its overlap is the window, width as drawn
    // a portal is the way past an obstacle (Evgeni: "a portals just flip you arround instead of being a way to pass an
    // obsicle like in the layout i drew"): the surface goes on 4 columns past it with spikes on it, so a player who doesn't
    // flip there runs into them; the flip is the portal's, and the clicks stay on the other transitions
    if (byPortal) { p.end = false; p.portal = p.c1 + 1; p.c1 += 4; }
    // the spider: the next piece overlaps this one by `overlap` columns, and that overlap is the click's window
    const c0b = overlap && !byPortal ? Math.max(p.c0 + 2, flip + 1 - overlap()) : c0;
    const nw = { O, side, kind, y, c0: c0b, c1: c0b + w, thick: kind === "mid" ? (R.chance(0.7) ? 1 : 2) : 0, end: chance(0.25, 0.5) || (tight > 0 && R.chance(tight)) };
    if (travel === ballTravel) { nw.press = +nextPress.toFixed(2); if (nw.end) nw.c1++; }   // the end spike sits past the latest press
    nw.portalNext = portalNext; nw.bigNext = bigNext;
    S.push(nw);
  }
  // THE LAST CLICK IS TIMED TOO (Evgeni 2026-11-30: "in some sections, the last click is very free and not blocked (spider
  // ball), it just uses the merge as a huge free timing"; tools/lastclick.js): the surface the section's last planned press
  // leaves ends in a spike right after that press, so a late flip rolls into it instead of carrying on into the merge
  if (travel === ballTravel && S.length >= 2) { const q = S[S.length - 2]; if (q.press != null && !q.portal && !q.hop) { q.end = true; q.c1 = Math.min(q.c1, Math.ceil(q.press + late) + 1); } }
  // draw: ground spikes and a row of hanging spikes along the top (the ball band's ceiling holds the ball otherwise, so
  // an early flip must die there, not ride the band edge), then each surface
  // no walls of spikes and no floating spikes (Evgeni 2026-11-27 on 🎲 ball: "just blocking like that with a wall of spike
  // is rough, lets place proper hazards, spikes not on the ground is bad"): saws along the pits and under the band's
  // ceiling, a saw every 2 columns (their round edge covers the gap), short spike groups only on blocks
  // and then (Evgeni, on 🎲 ball seed 52432: "still the blockers of spikes not on correct height, either spikes are on the
  // ground (or top), or there are hazards (on both sides)"): spikes stand on the ground, and hang from a ceiling bar laid at
  // the band's top (row BT), in groups of 2-3 with a column between (a ball that lands in the gap rolls into the next
  // group), a saw now and then in place of a group
  // the band's floor row per column (it moves at each mover)
  const Oc = Array(W).fill(0); { let o = S[0].O, i = 0; const ms = S.filter(t => t.mover).map(t => t.mover);
    for (let c = 0; c < W; c++) { while (i < ms.length && ms[i].c <= c) o = ms[i++].O; Oc[c] = o; } }
  // tall: the map outside the band is solid (2026-11-27: a player who skipped a band portal stayed in the old band and
  // rolled the open ground under the raised one, 2 presses for a 17-press plan); default height: the bar and one row
  for (let c = 0; c < W; c++) { if (Oc[c] + BT < H) G.box(c, c, Oc[c] + BT, tall ? H - 1 : Oc[c] + BT); if (Oc[c] > 0) G.box(c, c, tall ? 0 : Oc[c] - 1, Oc[c] - 1); }
  for (const [d, t] of [[0, "^"], [BT - 1, "v"]]) for (let c = 0; c < W;) {
    if (R.chance(0.2)) { G.put(c, Oc[c] + d, "o"); c += 2; continue; }
    // the column between two groups holds a half-buried saw (2026-11-28, tools/secretways.js: a spider landed in that
    // gap on the bare ground and tapped up from it, 5 presses for a 9-press plan; a ball can flip off it the same way)
    const n = R.int(2, 3); for (let k = 0; k < n && c + k < W; k++) G.put(c + k, Oc[c + k] + d, t);
    if (c + n < W) G.put(c + n, Oc[c + n] + d, "o"); c += n + 1; }
  for (const s of S) { const c1 = Math.min(W - 1, s.c1), y = s.y + (s.mover ? s.mover.O : s.O);   // its row on the map
    // a surface on the band's edge rolls where the edge hazards are: clear them under it, by its row on the map against
    // each column's band (a surface with a mover spans two bands; its s.y is in the new one)
    for (let c = s.c0; c <= c1; c++) { if (s.side > 0 && y === Oc[c]) G.put(c, Oc[c], "."); if (s.side < 0 && y === Oc[c] + BT - 1) G.put(c, Oc[c] + BT - 1, "."); }
    // a saw in the two columns before a surface at the edges reaches the ball flying onto its first column: cleared
    // (a timed ball: spikes there instead, on the side it lands -- a flip too early lands on them, not on bare edge)
    if (s.side > 0 ? y - Oc[Math.max(0, s.c0 - 1)] <= 1 : y - Oc[Math.max(0, s.c0 - 1)] >= BT - 2) for (let c = Math.max(0, s.c0 - 2); c < s.c0; c++) for (const d of [0, BT - 1])
      if (G.rows()[H - 1 - (Oc[c] + d)][c] === "o" || (tight && (d === 0) === (s.side > 0) && G.rows()[H - 1 - (Oc[c] + d)][c] === ".")) G.put(c, Oc[c] + d, tight && (d === 0) === (s.side > 0) ? (d === 0 ? "^" : "v") : ".");
    // and the two columns past a surface at the edges stay clear: a saw there reaches the player rolling off its end
    if (s.side > 0 ? y - Oc[c1] <= 1 : y - Oc[c1] >= BT - 2) for (let c = c1 + 1; c <= Math.min(W - 1, c1 + 2); c++) for (const d of [0, BT - 1])
      G.put(c, Oc[c] + d, ".");
    s.y = y;
    // WHICH SIDE IS PLAYED (Evgeni 2026-11-29 on the full Hellgate's ball: "not sure if intended to play on the top or there
    // supposed to be structures above it"): a thin ledge floating in the middle always shows a hazard on the face that is
    // NOT played -- spikes hang under a ledge rolled on top, stand on a ledge rolled under -- so it reads as floor or as
    // ceiling at a glance (gencheck "ambig" flags a floating ledge with no hazard on either face)
    const cue = (r, ch) => { if (r < 0 || r >= H) return; for (const c of c1 - s.c0 >= 6 ? [s.c0 + 1, c1 - 1] : [s.c0 + Math.floor((c1 - s.c0) / 2)]) if (G.rows()[H - 1 - r][c] === ".") G.put(c, r, ch); };
    if (s.side > 0) { if (s.kind === "mass") G.box(s.c0, c1, 0, s.y - 1); else { G.box(s.c0, c1, s.y - s.thick, s.y - 1); cue(s.y - s.thick - 1, "v"); }
      if (s.end && s.c1 < W) G.put(c1, s.y, "^"); }
    else { if (s.kind === "mass") G.box(s.c0, c1, s.y + 1, H - 1); else { G.box(s.c0, c1, s.y + 1, s.y + s.thick); cue(s.y + s.thick + 1, "^"); }
      if (s.end && s.c1 < W) G.put(c1, s.y, "v"); }
    // the portal stands one column past the surface's end at the player's height: G sends a floor roller up, N brings a
    // ceiling roller down (the hazards under / over it cleared so the player meets the portal, not a spike)
    if (s.mover) { for (let r = s.y - 1; r <= s.y + 1; r++) if (r >= 0 && r < H && G.rows()[H - 1 - r][s.mover.c] !== "#") G.put(s.mover.c, r, "."); G.put(s.mover.c, s.y, moverCh); }
    if (s.hop && s.hop.c < W) { const c = s.hop.c, row = s.hop.row + s.O;   // (hop.row is in the band, as s.y was)
      for (let r = Math.max(0, row - 1); r <= Math.min(H - 1, row + 1); r++) if (G.rows()[H - 1 - r][c] !== "#") G.put(c, r, ".");
      G.put(c, row, s.hop.orb ? "B" : s.side > 0 ? "N" : "G"); }   // the click flipped gravity away from this side; the portal (or the orb's click) gives it back
    if (s.portal && s.portal < W) { const c = s.portal, row = s.y; for (let r = Math.max(0, row - 1); r <= Math.min(H - 1, row + 1); r++) if (G.rows()[H - 1 - r][c] !== "#") G.put(c, r, ".");
      G.put(c, row, s.side > 0 ? "G" : "N");
      // two columns on, not one: the portal flips the ball from rest, and a spike right after it still reaches the ball
      // that took the portal (planCheck, 2026-11-27: 6 of 6 plans died there)
      for (const x of [c + 2, c + 3]) if (x < W) G.put(x, row, s.side > 0 ? "^" : "v"); } }
  // the far edge under an orb hop's skip (above): spikes there, whatever the edge clearing did (a surface rolled there would be a
  // way round: the hop is only planned where none is)
  for (const s of S) if (s.hop && s.hop.skip) for (let c = Math.max(0, s.hop.skip[0]); c <= Math.min(W - 1, s.hop.skip[1]); c++) {
    const r = s.side > 0 ? Oc[c] + BT - 1 : Oc[c]; if (G.rows()[H - 1 - r][c] === ".") G.put(c, r, s.side > 0 ? "v" : "^"); }
  // the planned presses (ball only): each surface's own, but not where a gravity portal makes the flip
  const presses = travel === ballTravel ? S.filter((t, i) => i < S.length - 1 && t.press != null && !t.portal && t.press < W - 1).flatMap(t => t.hop && t.hop.orb && t.hop.c < W ? [t.press, t.hop.press] : [t.press]).sort((a, b) => a - b) : undefined;
  // the planned orb hops are orb clicks like any other (the lab's chip and typebuild count r.orbClicks)
  const planned = S.filter(t => t.hop && t.hop.orb && t.hop.c < W).map(t => ({ c: t.hop.c, row: t.hop.row, kind: "B", planned: true }));
  return presses ? Object.assign({ map: G.rows(), mode, presses }, planned.length ? { orbClicks: planned } : {}) : { map: G.rows(), mode }; }

// STAIR PATH (cube, his "strairpath", my-mwz1637w). Idea: a lattice of single blocks a column every 3; many ways in theory,
// every wrong one closed by a hazard. Motif: the next column's way block a hop up. His drawing and notes: a reverse and a
// normal portal ("still no reverse portals on generation"), a bit taller, saws instead of spikes in the middle, no long
// runs at one height ("sometimes we have too many in a row of the same height"). So the way CLIMBS (a hop of +1, +2 at
// the hard end) to near the top, a G there flips the player onto the blocks' undersides, the way climbs again (mirrored:
// towards the ground), an N near the bottom flips back; repeat. A cube can't step DOWN a lattice (a jump hits the block
// above, a walk-off falls short of the next column), which is why the flat runs came: the flips are the way down.
// Harder: lower turn points (more flips per length), more +2 hops, saws everywhere.
CONCEPT["my-mwz1637w"] = "a lattice of single blocks 3 apart; the way climbs, a gravity portal flips play onto the undersides and it climbs back down, then flips back; wrong blocks carry hazards";
// The turn (Evgeni: "still no reverse portals on generation" -- the pair is part of the stair path): the top step is a
// 2-wide block, the gravity portal stands right after it at the player's height, and the next step hangs 3 rows up so the
// flipped cube meets its underside a block later; the way back down mirrors it with the normal portal.
function stairPath(o) { const { R, mix, imix, chance, W, H, G, onBeat, entry } = ctx(o, 13), SP0 = o.sp0 ?? 5, ways = [{ c: 0, e: SP0, h: 1, up: false }], DU = o.du ?? 5, top = H - 2 - DU, low = DU + 1;
  // THE FIRST JUMP IS FROM THE PLATFORM (Evgeni 2026-11-28, GDLM 78: "in the stairpath first jump, there is an akward
  // whole, the first jump should be from the platform"): the entry platform is 4 wide (cols 0-3, no 1-column hole after
  // it that the cube rolled over onto a first block at its own height), and the first way column is a real hop from its end
  // AN EASY START (Evgeni 2026-11-30: "the stairpath is pretty hard to start instantly, and the first click there is hard"):
  // the entry platform is SP0 + 1 columns (6, ~0.55 s at 1x, was 4) so the section starts calm, and the first hop is +1
  // (SP0 = o.sp0 ?? 5, above)
  // the pit floor: a saw in EVERY column (Evgeni 2026-11-30, TowerOfSkill v10: "not the whole floor/roof is covered in hazard
  // and i could skip through the floor" -- a saw every other column left 36 units of bare floor between them, a landing spot to
  // hop along under the stairs; tools/spikebed.js HOLE)
  G.box(0, SP0, 0, 1); for (let c = SP0 + 2; c < W - 3; c++) G.put(c, 0, "o");   // saws in the pit, not a spike wall
  let h = 1, up = false, k = 0, run = 0, turn = false, turnHi = R.int(Math.max(2, top - imix(0, 2)), top), turnLo = R.int(low, low + imix(0, 2));
  const lastC = SP0 + 1 + 3 * Math.floor((W - 4 - SP0 - 1) / 3);   // W - 4 (was W - 7, 2026-12-01 tools/edgetail.js: 1.0 s with no press at every stair path end)
  // a tall map in a short section: turn lower, so at least one flip and back fits (about half the columns for the climb)
  turnHi = Math.max(2, Math.min(turnHi, 1 + Math.round((lastC - 4) / 3 * 0.5)));
  // it comes in at a random height, below the first turn so a climb still comes first
  { const h0 = entry(1, Math.max(1, turnHi - 2)); h = h0; ways[0].h = h0; G.box(0, SP0, 0, h0); }
  // runs of jumps: about 3 at most, softly (Evgeni 2026-11-27: "stairpath has still like 9 jumps in a row sometimes. max 3
  // jumps in a row", "when i say max, i mean distribute so that anything more much lower chances ... dont want to set hard
  // limits"): after n hops a REST comes with chance 0 / 0 / 0.25 / 0.6 / 0.85 (n = 0..4+): the way block is 3 wide and
  // the next column comes 5 on, not 3 (a run, then the same jump), so the rhythm breaks
  let hops = 0, step = 3, lastWay = lastC;
  // where the cube lands on each way block (ell: its centre's column from the block's own, -0.5 .. 1.5 is on it) and the
  // spacing that hop needs: a 1-wide block 3 on is in reach only if the press can come early enough (Evgeni chose to keep
  // the lattice 3 apart: a column goes 1-2 further only where the cube can't land on it otherwise, e.g. after a +2 or on a
  // -1). Air time of a hop by its height change (columns, GD's arc at 1x, +0.2 for the landing tick):
  const AIR = { "-2": 5.32, "-1": 4.93, "0": 4.46, "1": 3.85, "2": 2.81 }; let prevC = SP0, prevW = 2;
  // PD: the press comes at least this long after the landing (columns; 0.25 = 6 ticks; by tier, 0.4 easy to 0.2 harder), so every hop has a window to press
  // in and the plan has room for the real game's landing tick (the page lands within ~2 ticks of the sim)
  const PD = o.pd ?? mix(0.4, 0.2);   // easy waits longer: a wider window
  const BOUND = o.bound ?? true, D = typeof o.tier === "number" ? o.tier : (TIERS[o.tier] ?? 0.2),
    GX = o.gx ?? 1.0, D0 = o.tier0 ?? D, WAYW = () => o.wayW ?? (!BOUND ? 1 : D0 < 0.5 ? 4 : D0 < 1.1 ? 3 : D0 < 1.3 ? (R.chance(0.5) ? 2 : 3) : 2);   // by the tier as asked (the ease scales the rest)
  let ell = -PD;   // on the platform the cube can press anywhere: the plan presses at its last column
  for (let c = SP0 + 3; c <= lastC + 2; c += step, k++) { step = 3; const afterTurn = turn;   // a way the cube falls onto from a flip (guard())
    {
      if (turn) { turn = false; h = up ? Math.min(H - 2, h + DU) : Math.max(1, h - DU); ell = (ways[ways.length - 1].e - prevC) + (o.gOff ?? 1) - 0.41 + 2.9 - (c - prevC); }
      else { // a hop toward the turn: +1 at most 3 times running (measured: a 4th +1 from a 1-wide block lands past the
        // next one), +2 or a step back -1 between, never a flat run
        let hop = k === 0 ? 1 : run >= 3 || chance(0.15, 0.4) ? (R.chance(0.6) ? 2 : -1) : 1;   // the first hop always +1
        if (hop === -1 && (up ? h + 1 > H - 2 : h - 1 < 1)) hop = 2;
        run = hop === 1 ? run + 1 : 0;
        const h0 = h; h = up ? Math.max(turnLo, h - hop) : Math.min(turnHi, h + hop);
        const L = (AIR[String(clamp(Math.abs(h - h0) * Math.sign(up ? h0 - h : h - h0), -2, 2))] ?? 4.46) + 0.2;
        if (BOUND) { // NO FREE JUMP (Evgeni 2026-12-02/03, layout labs 2 / 4 / 10: "too free jump", "some clicks have timings some
          // completely free"): GD jumps on landing while the button is held, so a hop a jump AT the landing still makes is
          // open on its early side. Each way block gets a guard, a small saw over its first column (h + 3; guard() below): a
          // jump at the landing rises into it, so the press comes once the cube has walked past it (GX columns in) and the window
          // runs from there to the block's edge -- its width set by the block's width by tier (WAYW: 3 columns easy / normal,
          // 2 hard / harder, 1-2 insane, 1 extreme; measured with tools/freeclicks.js). The next column is spaced for that press.
          // SPACED FROM THE EDGE (2026-12-07, GDLM 110 v9's opening prejumps): the next column is placed for a press at the far edge of
          // this block (STAIR_EDGE 1; 0 = the old spacing, from the earliest press GX in). Spaced from the early press, a jump
          // made late on a wide block rose into the next block's guard saw, so the window ended ~2.7 blocks before the next
          // block -- a prejump on most hops (tools/genprejump.js, 132 cols, 6 seeds x normal / hard x ud / not: 82 presses -> 6;
          // free clicks 10-16% -> 2-4%; windows after the knob: normal median 204 -> 163 ms, hard 204 -> 138 ms).
          const xp0 = Math.max(ell + PD, GX), Aw = ways.length ? ways[ways.length - 1].e - prevC + 1 : 1, xp = Math.max(xp0, xp0 + STAIR_EDGE * (Aw - 0.3 - xp0));
          while (xp + L - (c - prevC) > 1.3) c++; ell = Math.max(-0.3, xp + L - (c - prevC)); }
        else { while (ell + PD + L - (c - prevC) > 1.3) c++;   // out of reach 3 on: the column goes on until a press PD after the landing lands on it
          ell = Math.max(-0.3, ell + PD + L - (c - prevC)); } } }
    if (c > lastC + 2) break;
    lastWay = c;
    const mid = c > W / 4 && c < 3 * W / 4, way = { c, e: c, h, up }; ways.push(way); prevC = c; prevW = 0;
    { const wB = WAYW() + (afterTurn && BOUND ? 1 : 0); for (let j = 1; j < wB; j++) G.put(c + j, h, "#"); way.e = c + wB - 1; step = Math.max(step, wB + 2); }
    const guard = () => { if (!BOUND) return; const gr = up ? h - 2 : h + 3, ch = up ? "s" : "q";   // a small saw over the block's first column, clear of a cube on it (Fix Radius: 27 units)
      // a way the cube falls onto from a flip: the saw a column on (it comes up past the first) and the block a column wider
      const gc = afterTurn ? c + 1 : c; if (gr > 0 && gr < H - 1 && gc < W && G.rows()[H - 1 - gr][gc] === ".") G.put(gc, gr, ch); };
    // the lattice; the block right over the way block is left out (head room: a jump from a 1-wide block hits it), the
    // others carry a hazard on the face the player would land on
    for (let r = (h % 3) || 3; r < H - 1; r += 3) { if (r === (up ? h - 3 : h + 3)) continue; G.put(c, r, "#"); if (r === h || o.clean) continue;
      const face = up ? r - 1 : r + 1; if (face <= 0 || face >= H - 1) continue;
      G.put(c, face, mid || chance(0.3, 0.7) ? (R.chance(0.6) ? "s" : "q") : (up ? "v" : "^")); }
    // the last chance to turn back to normal gravity is forced, so the run ends on its feet
    let turned = false;
    if ((up && (h <= turnLo || c >= lastC - 5)) || (!up && h >= turnHi && c <= lastC - 6)) { turned = true; hops = 0; way.turn = true;
      // the cube must be on its feet on the block when it meets the portal: if it lands there late (ell), the block is 2
      // wide and the portal and the next column come a column later
      const wideT = o.wide || ell > 0.4; if (wideT) { way.e = Math.max(way.e, c + 1); G.put(c + 1, h, "#"); if (!o.wide) step = Math.max(step, 4); }
      G.put(way.e + (o.gOff ?? 1), up ? h - 1 : h + 1, up ? "N" : "G"); turn = true; up = !up; run = o.turnRun ?? 2;
      if (up) turnLo = R.int(low, Math.min(h + DU - 1, low + imix(0, 2))); else turnHi = R.int(Math.max(h - DU + 1, top - imix(0, 2)), top); }
    if (!turned && !turn && k > 0 && c + 5 <= lastC - 6 && R.chance([0, 0, 0.25, 0.6, 0.85][Math.min(4, hops)])) {
      G.put(c + 1, h, "#"); G.put(c + 2, h, "#"); way.e = Math.max(way.e, c + 2); step = Math.max(step, 5); hops = 0; prevW = 2; }
    else if (!turned) hops++;
    if (!turned) guard(); }
  G.box(Math.min(W - 3, lastWay + 5), W - 1, 0, 1);   // the end platform, 5 on from the last way column (rests shift it)
  ways.push({ c: Math.min(W - 3, lastWay + 5), e: W + 6, h: 1, up: false });
  return { map: G.rows(), mode: "cube", presses: latticePresses(G.rows(), ways, W, H, onBeat, o.gOff ?? 1) }; }
// a lattice whose presses can't all be planned (rare: 1 in ~12 at 200 columns) is drawn again with a shorter wait, then
// with the next seeds
GEN["my-mwz1637w"] = o => { let z; for (let k = 0; k < 6; k++) { const pd = o.pd ?? (k === 1 ? 0.2 : undefined);
    z = stairPath(Object.assign({}, o, { pd, seed: (o.seed ?? 1) + (k < 2 ? 0 : 1000 * k) })); if (z.presses) return z; }
  return z; };
// THE STAIR PATH'S PRESSES (Evgeni 2026-11-27, on how its jumps should follow the beat: "B, but if possible somewhere close
// to the beats"): the lattice stays 3 apart and its presses are planned from it, one hop at a time in the page's cube run
// (cubeTry): the cube is on way block A from where the last hop landed, the run from there to the next way block B with
// every other block and hazard near them as a hazard box (upside down: the stretch mirrored); the press's window is every
// tick that lands it on B, and the press goes on the beat in there (a sixth of a column in from either end), else its
// middle. A gravity portal turn needs no press: it flips the cube onto the next block's underside (its landing found by
// cubeFall over the rows between).
function latticePresses(map, ways, W, H, onBeat, gOff) { const cell = (c, r) => c < 0 || c >= W || r < 0 || r >= H ? "." : map[H - 1 - r][c];
  const dt = CUBE.X / 30, N = W + 12;
  // each hop's stretch, once: floor tops of A and B (local rows), the other blocks and hazards near them as boxes
  const hop = ways.slice(0, -1).map((A, i) => { const B = ways[i + 1]; if (A.turn) return { A, B };
    const lr = r => A.up ? H - 1 - r : r, T = Array(N).fill(-9), haz = [], c0 = Math.max(0, A.c - 1), c1 = Math.min(W - 1, B.e + 1);
    for (let c = A.c; c <= Math.min(A.e, N - 1); c++) T[c] = lr(A.h) + 1; for (let c = B.c; c <= Math.min(B.e, N - 1); c++) T[c] = lr(B.h) + 1;
    for (let c = c0; c <= c1; c++) for (let r = 0; r < H; r++) { const ch = cell(c, r), q = lr(r);
      if (ch === "#" && !((c >= A.c && c <= A.e && r === A.h) || (c >= B.c && c <= B.e && r === B.h) || (B.e > W && r <= 1))) haz.push({ x0: c * 30, x1: c * 30 + 30, y0: q * 30, y1: q * 30 + 30 });
      else if ("^v".includes(ch)) haz.push(spikeBox(c, q)); else if ("sqo".includes(ch)) { const dy = ch === "s" ? -8 : -15;   // as tools/designthemes.js sampleOf: o 1706 r 21.6, q / s 1707 r 12
        haz.push({ cx: c * 30 + 15, cy: q * 30 + 15 + (A.up ? -dy : dy), r: ch === "o" ? 21.6 : 12 }); } }
    return { A, B, T, haz, same: lr(B.h) === lr(A.h), end: Math.min(B.e + 1.45, W - 0.5) }; });
  // a search over the hops: at each, the presses that land on B, the beat in the window first (a sixth of a column in
  // from its ends), then from its middle outwards; a landing that leaves the next hop no press is undone (a 1-wide
  // block leaves little time, so where the cube lands decides the next window)
  const seen = new Set(); let budget = 4000 + 200 * ways.length;
  // sn: GD's jump snap state (cubeTry): the cube's x runs ahead of the press times by sn.off units, so a press is a time
  const at = (B, l, T) => { const c = Math.max(B.c, Math.min(B.e, Math.floor(l))); return { c, top: T ? T[c] : 0 }; };
  const go = (i, land, sn) => { if (i >= hop.length) return []; if (budget-- <= 0) return null;
    const key = i + ":" + Math.round(land * 20) + ":" + Math.round(sn.off * 2); if (seen.has(key)) return null; seen.add(key);
    const { A, B, T, haz, same, end } = hop[i];
    if (A.turn) { const g = A.e + gOff; if (land > g - 0.95) return null;   // it must be on its feet on A when it meets the portal
      // (the real sim, 2026-11-27: the flip at the portal's column - 0.41, the landing ~0.12 columns after the page's fall)
      const f0 = cubeFall((g - 0.41) * 30, (Math.abs(B.h - A.h) - 2) * 30, 0), f = f0 == null ? null : f0 + 0.12;
      return f != null && f >= B.c - 0.5 && f <= B.e + 1.4 ? go(i + 1, f, { ref: at(B, f), d: 0, off: sn.off }) : null; }
    const s0 = { ref: sn.ref && sn.ref.c >= A.c && sn.ref.c <= A.e ? { c: sn.ref.c, top: T[sn.ref.c] } : at(A, land, T), d: sn.d, off: sn.off }, o30 = sn.off / 30;
    // a gap of one column at the same height is walked over (the cube's box touches B before it falls): no press
    if (same && B.c - A.e <= 2 && cubeTry(T, haz, land, null, Math.min(B.c + 0.6, W - 0.5), s0).ok) { const r = go(i + 1, B.c - 0.45, { ref: at(B, B.c), d: 0, off: sn.off }); if (r) return r; }
    // the end platform (B runs past the section): the jump, or a walk off A, may come down past the section's last column
    if (B.e > W) { const wk = cubeTry(T, haz, land, null, B.c + 8, s0); if (wk.ok) return [];
      for (let x = land - o30 + 0.1; x < A.e + 1.5 - o30; x += dt) { const r = cubeTry(T, haz, land, x, B.c + 8, s0); if (r.ok && r.land != null && r.land >= B.c - 0.6) return [+x.toFixed(4)]; } return null; }
    const ok = []; for (let x = land - o30 + 0.1; x < A.e + 1.2 - o30; x += dt) { const r = cubeTry(T, haz, land, x, end, s0); if (r.ok && r.land != null && r.land >= B.c - 0.4 && r.land <= B.e + 1.3) ok.push([x, r.land, r.sn]); }
    if (!ok.length) return null;
    // the order tried: the beat in the window (a sixth of a column in from its ends), then the earliest landings first (a
    // chain of 1-wide blocks runs out of room when it lands late), the window's middle as the last resort
    const x0 = ok[0][0], x1 = ok[ok.length - 1][0], mid = (x0 + x1) / 2, bc = onBeat(mid, x0 + 0.16), hasB = bc >= x0 + 0.16 && bc <= x1 - 0.16;
    const near = w => ok.reduce((a, b) => Math.abs(b[0] - w) < Math.abs(a[0] - w) ? b : a);
    // near the beat even when it is outside the window (Evgeni: "if possible somewhere close to the beats"): the press
    // nearest the beat comes first, then the earliest landings
    // ... but never at the window's very edge (Evgeni 2026-11-28, "some failed generations" with a song's hits: a beat
    // outside the window pulled the press onto its last tick, where the page's cube run and the real one part): kept a
    // sixth of a column inside when the window has room
    const bn = onBeat(mid, x0 - 1), inW = x1 - x0 > 0.4 ? clamp(bn, x0 + 0.16, x1 - 0.16) : mid, byB = near(hasB ? bc : inW);
    const order = [byB, ...ok.slice().sort((a, b) => a[1] - b[1]), near(mid)], tried = [];
    for (const [x, l, s1] of order) { if (tried.some(t => Math.abs(t - l) < 0.08)) continue; tried.push(l); if (tried.length > 6) break;
      const r = go(i + 1, l, s1); if (r) return [+x.toFixed(4), ...r]; }
    return null; };
  return go(0, 0.5, { ref: null, d: 0, off: 0 }) || undefined; }

// SWING (his, my-mwz1890c). Idea: round movement, a big up-and-down corridor whose sides are curves of saws, not blocks.
// Motif: one wave of the path. Varies: amplitude, period, the corridor's width. Harder: tighter waves, a narrower corridor.
CONCEPT["my-mwz1890c"] = "a sine-shaped corridor between two block walls with 45-degree slopes, their faces lined with spikes (small saws on the slopes, a big saw now and then); amplitude, period and width change wave to wave";
// Evgeni 2026-11-27 on a generated one: "swing should swing more, like double the height possible", and on his drawing
// "exntend the pattern a bit longer", then "swing still not high enough". GD bounds a swing to a 10-block band (lib/physics.js
// BAND: 300 units, set by the portal), so the height comes from filling the band: the corridor's middle swings from one band
// edge to the other (the edge is the far wall at a peak), saw chains on the open side only, longer waves.
// SWING, CLICKS FIRST (Evgeni 2026-11-28 on GDLM 78: "the swing is way too hard, too tight, way much higher cps needed",
// "many wierd dual portals, that dont do much besides confusing", and "all generations should be somewhat based on
// clicks"). The flips come first: a flip at most every `gMax` and at least every `gMin` (by tier: easy 0.46-0.92 s apart,
// harder 0.29-0.58 s; the generation's click style stretches them), steered loosely toward height targets that tour the
// band (tour()), each one on a beat when there is one; the swing is stepped tick by tick as lib/physics.js does (a press
// flips gravity the tick after, keeping 80% of the speed; gravity 0.4 x 0.958; |vy| <= 8). One band, no movers: the map is
// the 10 rows the entry portal's band gives. Then the corridor is drawn around that path: a saw every column, under the
// path's lowest point near the column and over its highest by the saw's reach plus a margin, at least `gap` rows apart,
// smoothed to a row a column (only ever widened); a curtain every 8 columns closes the room under and over the corridor.
const SWING = { g: 0.958199 * 0.4, DTS: 0.225, MAX: 8 };
function swingPlan(o, C) { const { R, mix, room, W, G, style, onBeat, entry } = C, TPC = 30 / CUBE.X, T = Math.floor(W * TPC);
  // UP OFF THE GROUND (Evgeni 2026-11-28 on a generated one: "better, still bit too low on the screen maybe"): a taller
  // piece (rows over 12, the page's height x1.5) lifts the band to the middle of its rows, the entry coming in up there
  const lift = o.rows > 12 ? Math.floor((o.rows - 10) / 2) : 0;
  const e = C.e0 ?? (lift ? entry(lift + 2, lift + 6) : entry(0, 3)), bandLo = Math.max(0, Math.floor(((e + 1) * 30 + 15 - 150) / 30)), H = bandLo + 10;
  const gMin = mix(110, 70), gMax = mix(220, 140), gap = o.gap ?? Math.min(5, room(5, 4)), m = 7, RK = 15 + 21.6;   // (was 6-5: inside the 10-row band with both chains in, a 6-row tube had no room left to swing; so the easy floor's extra room stops at 5 here -- with 6 every plan failed and the shape-first fallback came out, the same piece for two seeds)
  const next = tour(R, bandLo + 2, H - 3); let tgt = Math.max(next(e + 3), bandLo + 5);   // the first climb goes past the band's middle
  const st = { y: e * 30 + 15, vy: 0, grav: 1, pend: false }, ys = [], taps = []; let last = -1e9, want = null;
  // BOTH CHAINS EVERYWHERE (Evgeni 2026-11-29 on the full Hellgate: "the saws deco is unevenly distributed in the section.
  // its only on 1 side. feels like small patching and a spike in difficulty blocking it"): the path keeps a saw row of room
  // under and over it at the band's edges (it used to ride the edge, where one chain left the map and saw curtains every
  // 8 columns kept the player in), so the tube is two whole chains and its only caps are at its two ends
  const lo = bandLo * 30 + 15 + 30, hi = H * 30 - 15 - 30; let inTube = false;
  for (let t = 0; t < T; t++) { const c = t / TPC, row = (st.y - 15) / 30, since = t - last, k = 1 / style.pace(c);
    if (want == null && c > 1.5 && c < W - 3) { const up = st.grav === -1;
      // near the band's edge, flip now (a swing at full speed runs ~55 units on past its flip, and a saw is at the edge)
      const edge = since >= gMin * k * 0.5 && (st.grav === 1 ? st.y < lo + 75 + Math.max(0, -st.vy) * 4 : st.y > hi - 75 - Math.max(0, st.vy) * 4) && (st.grav === 1 ? st.vy < 0 : st.vy > 0);
      // ... and a beat before it gets there, on that beat (the edge flip itself is off the beat: tests/sectiongen.js "beats
      // my-mwz1890c" 3/10 once the chains moved in, 2026-11-29): the swing's height at the next beat, if it is in the edge
      // zone then and still clear of the saws, flips on that beat
      const nb = onBeat(c, c), n = Math.max(0, Math.round((nb - c) * TPC)), ga = -SWING.g * SWING.DTS * st.grav;
      const yp = st.y + (st.vy * n + ga * n * (n + 1) / 2) * SWING.DTS;
      const zone = y => st.grav === 1 ? y < lo + 75 + Math.max(0, -st.vy) * 4 : y > hi - 75 - Math.max(0, st.vy) * 4;
      const soon = since + n >= gMin * k * 0.5 && (st.grav === 1 ? st.vy < 0 : st.vy > 0) && zone(yp) && (st.grav === 1 ? yp > lo + 20 : yp < hi - 20);
      const safe = st.grav === 1 ? yp > lo + 20 : yp < hi - 20;
      if (soon && !edge) want = Math.round(nb * TPC);
      else if (edge) want = safe ? Math.round(nb * TPC) : t;
      else if ((since >= gMin * k && (up ? row > tgt : row < tgt)) || since >= gMax * k) {
        want = Math.round(onBeat(c, c) * TPC); } }   // the next beat (no beats: now)
    let press = false; if (want != null && t >= want) { press = true; want = null; last = t; taps.push(+c.toFixed(4)); if (Math.abs(tgt - row) < 1.5 || R.chance(0.3)) tgt = next(Math.round(row)); }
    if (st.pend) { st.pend = false; st.grav = -st.grav; st.vy *= 0.8; } if (press) st.pend = true;
    st.vy = clamp(Math.round((st.vy - SWING.g * SWING.DTS * st.grav) * 1000) / 1000, -SWING.MAX, SWING.MAX); st.y += st.vy * SWING.DTS;
    const fl = c < 2.5 ? e * 30 + 15 : lo; /* on the entry pillar (cols 0-1) until its box (half a column) is off it */ if (st.y >= lo) inTube = true;
    if (c < 2.5 && st.y < fl) { st.y = fl; st.vy = 0; } else if ((inTube && st.y < lo) || st.y > hi) return null;   // touching the band's edge: a saw is there now
    ys.push(st.y); }
  // the corridor around the path: per column, the lowest and highest centre within the saw's reach of its centre
  const loR = [], hiR = []; for (let c = 0; c < W; c++) { let a = 1e9, b = -1e9; const cx = c * 30 + 15;
    for (let t = Math.max(0, Math.floor((cx - RK - 15) / 30 * TPC)); t < Math.min(T, Math.ceil((cx + RK + 15) / 30 * TPC)); t++) { a = Math.min(a, ys[t]); b = Math.max(b, ys[t]); }
    if (a > b) { a = b = ys[Math.min(T - 1, Math.round(c * TPC))]; }
    let l = Math.floor((a - RK - m) / 30), h = Math.ceil((b + RK + m) / 30); while (h - l - 1 < gap && (l > bandLo || h < H - 1)) { if (l > bandLo) l--; if (h - l - 1 < gap && h < H - 1) h++; }
    loR.push(Math.max(l, bandLo)); hiR.push(Math.min(h, H - 1)); }
  for (let it = 0; it < 3; it++) for (let c = 1; c < W; c++) { loR[c] = Math.min(loR[c], loR[c - 1] + 1); loR[c - 1] = Math.min(loR[c - 1], loR[c] + 1); hiR[c] = Math.max(hiR[c], hiR[c - 1] - 1); hiR[c - 1] = Math.max(hiR[c - 1], hiR[c] - 1); }
  // the tube's way out flares a row a column over its last 3 (gencheck "end": the route's last columns ran within a block of
  // the chains, an exit into saws)
  for (let c = Math.max(0, W - 3); c < W; c++) { const k = c - (W - 4); loR[c] = Math.min(loR[c], loR[W - 4] - k); hiR[c] = Math.max(hiR[c], hiR[W - 4] + k); }
  for (let c = 0; c < W; c++) { loR[c] = Math.max(loR[c], bandLo); hiR[c] = Math.min(hiR[c], H - 1); }
  G.box(0, 1, 0, e - 1);   // the entry floor (the join ramps to it)
  // a lifted band is closed under (Evgeni 2026-11-28, swing on a taller piece: "the paths are not close on bigger heights"):
  // a floor at the band's foot, so the corridor reads closed as it does on the ground
  if (bandLo > 0) G.box(2, W - 1, bandLo - 1, bandLo - 1);
  // BLOCK WALLS (Evgeni 2026-12-02 on Clubstep GDWB's swing: "too ugly deco and structurling, we need to find something
  // nice for ship/swing corridors which is not just saws like this"): the same tube, drawn as two solid walls that follow
  // it -- blocks from the band's edge up to a row under the old saw line, a 45-degree slope wherever the line steps a row,
  // and the wall's face lined in the saw row: a spike on every flat column (lower than a saw's reach, so the tube's room is
  // the same), a small saw where the wall slopes, a big saw as an accent every `acc` columns. The deco pass dresses blocks
  // and slopes as structures; saw chains it could not. `o.wall: "saws"` = the old chains.
  if (o.wall !== "saws") { const acc = R.int(7, 11), step = (a, c) => c > 0 && c < W && a[c] !== a[c - 1];
    for (let c = 0; c < W; c++) { const l = loR[c], h = hiR[c];
      if (c >= 2) { G.box(c, c, bandLo, l - 1);
        if (c > 2 && l === loR[c - 1] + 1) G.put(c, l - 1, "/"); if (c < W - 1 && loR[c + 1] === l - 1) G.put(c, l - 1, "\\"); }
      G.box(c, c, h + 1, H - 1);
      if (c > 0 && h === hiR[c - 1] + 1) G.put(c - 1, hiR[c - 1] + 1, "r"); if (c > 0 && h === hiR[c - 1] - 1) G.put(c, h + 1, "7");
      const fl = !step(loR, c) && !step(loR, c + 1), fh = !step(hiR, c) && !step(hiR, c + 1), ac = c % acc === Math.floor(acc / 2);
      if (c >= 2 && l >= bandLo) G.put(c, l, fl ? (ac ? "o" : "^") : "q");
      if (h <= H - 1) G.put(c, h, fh ? (ac && !fl ? "o" : "v") : "q"); }
    return { map: G.rows(), mode: "swing", presses: taps, path: ys.filter((_, t) => t % 8 === 0).map((y, i) => [+(i * 8 / TPC).toFixed(2), +(y / 30 - 0.5).toFixed(2)]) }; }
  // a big saw every second column, nothing between (Evgeni 2026-11-29: "saws inside ... themselves": o and q side by side
  // overlap); still sealed (half way between two big saws is 30 from each, inside their 36.6 reach), and where the chain
  // steps 2 rows over the pair a small saw fills the step
  for (let c = 0; c < W; c++) { const l = loR[c], h = hiR[c];
    if (c % 2 === 0) { if (c >= 2) G.put(c, l, "o"); G.put(c, h, "o"); }
    else { const n = Math.min(c + 1, W - 1);
      if (c >= 3 && Math.abs(loR[c - 1] - loR[n]) >= 2) G.put(c, l, "q");
      if (Math.abs(hiR[c - 1] - hiR[n]) >= 2 || c === W - 1) G.put(c, h, "q"); if (c === W - 1 && c >= 3) G.put(c, l, "q"); }
    if (c === 2) { for (let r = l - 1; r >= bandLo; r--) G.put(c, r, "q"); for (let r = h + 1; r < H; r++) G.put(c, r, "q"); } }   // the tube's cap at its mouth (sealed after it: a saw every column)
  return { map: G.rows(), mode: "swing", presses: taps, path: ys.filter((_, t) => t % 8 === 0).map((y, i) => [+(i * 8 / TPC).toFixed(2), +(y / 30 - 0.5).toFixed(2)]) }; }
GEN["my-mwz1890c"] = o => { if (o.shape) return swingShape(o);
  for (let k = 0; k < 6; k++) {
    const pre = ctx(Object.assign({ cols: 48 }, o, { seed: (o.seed ?? 1) + 1000 * k }), 10), lift = o.rows > 12 ? Math.floor((o.rows - 10) / 2) : 0, e = lift ? pre.entry(lift + 2, lift + 6) : pre.entry(0, 3), H = Math.max(0, Math.floor(((e + 1) * 30 + 15 - 150) / 30)) + 10;
    const z = swingPlan(o, Object.assign({}, pre, { G: LS.grid(pre.W, H), e0: e }));   /* e0: the same entry (a second entry() draws another) */ if (z && (!o.verify || o.verify(z))) return z; }
  return swingShape(o); };
// the shape-first swing (before 2026-11-28), kept for o.shape and as the last fallback
function swingShape(o) { const { R, imix, room, len, W, H: HH, G } = ctx(Object.assign({ cols: 48 }, o), 20);
  // the tall swell from 24 columns on (was 40: GDLM 78's 36-47 column hard swing fell to the plain sine below, which died on
  // its first descent at 1x and 2x every seed; the swell solves there)
  if (HH >= 16 && W >= 24) return swingTall(o, { R, imix, room, len, W, H: HH, G });
  const H = Math.min(10, HH); let c = 0;
  while (c < W) { const gap = R.int(room(5, 4), room(6, 5)), A = (H - 2) / 2 * (o.amp ?? R.pick([0.8, 1, 1])), mid = H / 2,   // the path's middle reaches the ground and the roof (the walls leave the map there)
      P = len(room(26, 20), room(34, 26));
    for (let x = 0; x < P && c + x < W; x++) { const y = mid + A * Math.sin(2 * Math.PI * x / P), lo = Math.round(y - gap / 2) - 1, hi = Math.round(y + gap / 2), ch = (c + x) % 2 ? "q" : "o";
      if (lo >= 0) G.put(c + x, lo, ch); if (hi < H) G.put(c + x, hi, ch); }
    c += P; }
  return { map: G.rows(), mode: "swing" }; };
// The tall swing (Evgeni: "even taller swing structures, swing can go even higher than screen", then "swing/ship/ufo
// portals in the middle of the gameplay recenter the screen. people put invisible ones to move further in the screens"):
// the corridor rides a slow swell from the bottom of the map to its top and back, the quick swing waves on top of it, and
// an R pair (ship + swing portal, invisible) sets the 10-block band again around the player each time the swell has moved
// 3 rows from the band's middle. In the sim (lib/physics.js) a climb over 20 rows through three pairs solves; in the game
// UNCHECKED (the ship tick between the two portals, and that the pair re-bands like a mode change).
function swingTall(o, { R, imix, room, len, W, H, G }) {
  // INSIDE THE BAND, NO BAND MOVERS (Evgeni on GDLM 78, 2026-11-28: the R pairs show in GD as a pink + yellow portal pair --
  // "many wierd dual portals, that dont do much besides confusing and making the game too hard", "many portals where we dont
  // really need to change the view"; and "the swing is way too hard, too tight, way much higher cps needed"): the corridor
  // stays in the 10-row band the swing portal sets (rows 0-9), 6-7 rows wide, on long gentle waves; both saw chains inside
  // the band, saw curtains every 8 columns from the 16th so it can't be flown under or over (GDLM 78's swing rode the
  // ground under its lower chain); it starts and ends low (whole waves), where the player comes in.
  const BAND = 10, gap = R.int(6, 7), P = len(room(40, 34), room(52, 42)), mid = BAND / 2,
    A = Math.max(0.8, (BAND - gap - 1) / 2), n = Math.max(1, Math.round(W / P)), Pw = W / n,
    Y = x => mid - A * Math.cos(2 * Math.PI * x / Pw);   // starts at its lowest, ends there too
  for (let x = 0; x < W; x++) { const y = Y(x), lo = Math.round(y - gap / 2) - 1, hi = Math.round(y + gap / 2), ch = x % 2 ? "q" : "o";
    if (lo >= 0) G.put(x, lo, ch); if (hi < BAND) G.put(x, hi, ch);
    if (x >= 16 && x < W - 2 && x % 8 === 0) { for (let r = lo - 1; r >= 0; r--) G.put(x, r, "q"); for (let r = hi + 1; r < BAND; r++) G.put(x, r, "q"); } }
  return { map: G.rows(), mode: "swing" }; }

// FLYING ON THE GROUNDS (ship, his my-mwz1s7po). Idea: a narrow corridor between two thin bars: "you need to either fully
// hold or release on the obsicles, and the corridor may change height". Motif: a flat run with obstacle runs on the floor
// (hold: ride the ceiling) or the ceiling (release: ride the floor), then a 45-degree climb or drop of both bars. Varies:
// run length, which side, the height step. Closed above and below (bars), so the ship can't go round it.
CONCEPT["my-mwz1s7po"] = "a narrow corridor of two thin bars; obstacle runs on the floor (hold) or the ceiling (release); the bars climb and drop together";
// PRESSES FIRST (2026-11-27): the corridor is the room; the gameplay is the side ridden, so the plan is the side switches
// (a hold rides the roof, a release the floor; each ride's length from the tier and the click style, each switch on a
// beat when there is one); the ship is stepped through the corridor (its floor and roof are surfaces it slides on, slopes
// included), and the spikes go on the side NOT ridden, only where the planned path clears them by 8: so riding the wrong
// side, or switching late, runs into them. Taller than the band: hidden H portals as before (bandMovers).
// NOT REGISTERED YET (2026-11-27): the plan doesn't clear every piece. After riding a sloped roof the real ship stays
// pinned up there ~50 ticks past the release (cmp: plan 120 vs real 124 three columns on, then 20-30 units apart), which
// this stepper doesn't copy, so spikes it thinks are clear are not (4-6 of 6 plans clear). Needs lib/physics.js's ship
// slope contact in shipStep; until then GEN["my-mwz1s7po"] is the shape-first version below, checked by the solver.
const groundsPlan = o => { const C = ctx(Object.assign({ cols: 56 }, o), 10), { R, imix, room, len, W, H, G, mix, style, onBeat, beats, entry, d } = C, gap = Math.min(H - 2, room(5, 3) + 1 + WIDEN(o.tier0 ?? d) + SPEED_W(o.speed));   // the corridor rule too (2026-12-01: Hellgate v5.17's harder ship was this type at 3.3 rows, it had missed WIDEN)
  // the corridor starts at the entry height (any row its gap fits; the join before it ramps there)
  const next = tour(R, 0, H - gap);
  // in node (real replays) the slopes are short (GDLM 78 v11, 2026-11-28): the real ship slides a slope whichever way it is
  // pressed and a spike never stands on one, so a long climb or drop is a stretch nothing can force; legs of 3 rows at most,
  // with a flat run (where the spikes go) between, keep every ~8 columns forcing both a hold and a release
  const realMode0 = !o.longRides && (() => { try { return typeof require("./layoutcheck.js").planCheck === "function"; } catch (e) { return false; } })();
  const e = line(W, entry(0, H - gap), L => { L.run(len(imix(10, 6), imix(12, 8))); const t = next(L.h()); L.leg(realMode0 ? clamp(t, L.h() - 3, L.h() + 3) : t); });
  const fl = x => { const c = Math.floor(x), f = x - c; return (e(c) + (e(c + 1) - e(c)) * f) * 30; };   // the floor's height at column x
  const TPC = 30 / (SHIP.X * (+o.speed || 1)), T = Math.floor(W * TPC), st = { y: e(0) * 30 + 15, vy: 0 }, ys = [], ev = [], tr = []; let trusted = true;
  // GRAVITY PLANNED IN THE FLIGHT (as GEN.fly, Evgeni 2026-12-04): pairs by tier (gravSpans), each wall moved to the nearest
  // flat column of the corridor (a wall on a slope leaves the slope cell's open half without a portal); inside a span the
  // ship flies upside down (a hold dives), its rides and the spikes against the replayed path planned that way
  const flatAt = c => c > 1 && c < W - 2 && e(c - 1) === e(c) && e(c) === e(c + 1);
  const snapFlat = c => { for (let k = 0; k < 6; k++) for (const x of [c + k, c - k]) if (flatAt(x)) return x; return -1; };
  const gravs = []; for (const q of gravSpans(o, W)) { const g0 = snapFlat(q.g0), g1 = snapFlat(q.g1);
    if (g0 > 2 && g1 > g0 + 4 && g1 < W - 3 && (!gravs.length || g0 > gravs[gravs.length - 1].g1 + 3)) gravs.push({ g0, g1 }); }
  const gAt = c => gravAt(gravs, c); let g = 1;
  // the climbs and drops: riding the floor into a rising slope (or the roof into a falling one) is a crash, so from ~3.5
  // columns before each climb to its end the ship rides the roof (held), and the floor (released) for a drop
  // in node the plan is replayed for real (below) and the real ship slides its slopes, so there the climbs need nothing and
  // the rides are short (Evgeni 2026-11-28: long rides let the whole piece be slid)
  let LCr = null; try { LCr = require("./layoutcheck.js"); } catch (e) {} const realMode = !!(LCr && typeof LCr.planCheck === "function") && !o.longRides;
  const need = Array(W + 6).fill(0);
  if (!realMode) for (let c = 0; c < W; c++) { const d = Math.sign(e(c + 1) - e(c)); if (!d) continue;
    for (let x = Math.max(0, c - 4); x <= c + 1; x++) if (!need[x]) need[x] = d; }
  let held = false, left = Math.round(onBeat(R.int(2, 4), 1.5) * TPC), waited = 0;
  for (let t = 0; t < T; t++) { const c = t / TPC, nd = need[Math.floor(c + 0.5)];
    { const g2 = gAt(c); if (g2 !== g) { g = g2; st.vy *= 0.5; } }
    const up = held === (g > 0);   // the ship goes up now (held upright, let go upside down)
    if (nd && (nd > 0) !== up) left = 0;   // a climb or a drop ahead wants the other side now
    else if (nd && left <= 0) left = 1;      // and holds the side it needs until it is past
    else if (!nd && left > 1) { // a need coming: switch on the last beat before it (its window has ~2 columns to spare)
      let ns = -1; for (let x = Math.floor(c + 1); x < Math.min(W, c + left / TPC + 1); x++) if (need[x] && (need[x] > 0) !== (held === (gAt(x) > 0))) { ns = x; break; }
      if (ns >= 0) { const b = onBeat(ns - 0.3, c + 1 / TPC); left = Math.min(left, Math.max(1, Math.round((b <= ns + 1.2 ? b : ns - 0.3) * TPC) - t)); } }
    if (left <= 0) { held = !held; waited = 0; ev.push([+c.toFixed(4), held ? "press" : "release"]);
      const ride = (realMode ? mix(2, 1.1) : mix(3.5, 1.5)) * (held ? style.holdAt(c) : 1) / style.pace(c) * (0.7 + R() * 0.6);
      left = Math.max(30, Math.round(onBeat(c + ride + 2, c + 30 / TPC) * TPC) - t); }   // + the ~2 columns the crossing takes
    shipStepG(st, held, g);
    const f = fl(c + 1 / TPC) + 15, r = fl(c + 1 / TPC) + gap * 30 - 15, cc = Math.floor(c + 1 / TPC), flat = e(cc) === e(cc + 1) && e(cc - 1) === e(cc);
    let touch = false; if (st.y < f || st.y > r) { touch = true; st.y = clamp(st.y, f, r); st.vy = 0; trusted = flat; }   // touching: on a flat stretch the real ship is here too
    // EVERY RIDE REACHES ITS SIDE (GDLM 78 v11, 2026-11-28: rides of ~1 column plus the crossing kept the ship mid-corridor,
    // so it never rode a side, no spike could go on the other one, and holding or letting go for good slid the piece --
    // 7 and 13 presses in the level): on a flat stretch a ride's clock starts only once the ship touches the side it rides
    // (up to ~3 columns' wait); then the spikes below go on the side it is not on, where a missed switch runs into them
    if (realMode && flat && !touch && waited < 3 * TPC && !((held === (g > 0)) ? st.y >= r - 1 : st.y <= f + 1)) waited++; else left--;
    if (touch) waited = 0;
    ys.push(st.y); tr.push(trusted); }
  // a column is trusted when, at every tick in it, the ship's last surface contact was on a flat stretch (after it rides
  // a slope the real ship is off the stepper's until it next rests on a flat floor or roof)
  const yb = Array(W).fill(1e9), yt = Array(W).fill(-1e9), ok = Array(W).fill(true);
  for (let t = 0; t < ys.length; t++) { const c = Math.floor(t / TPC); if (c < W) { yb[c] = Math.min(yb[c], ys[t] - 15); yt[c] = Math.max(yt[c], ys[t] + 15); if (!tr[t]) ok[c] = false; } }
  tunnel(G, W, e, gap, H - 1, 2); if (e(0) > 0) G.box(0, 0, 0, e(0) - 1);   // the first column's floor from the ground (the join ramps to it)
  bandMovers(G, W, H, "H", x => e(x) + gap / 2, x => Math.max(e(x), e(x + 1)), x => Math.min(e(x), e(x + 1)) + gap);
  // the planned pairs: a G wall at g0 and an N wall at g1 over the corridor's whole open column (no way round)
  for (const { g0, g1 } of gravs) for (const [c, ch] of [[g0, "G"], [g1, "N"]]) for (let q = e(c); q < e(c) + gap && q < H; q++) { if (G.rows()[H - 1 - q][c] !== ".") return null; G.put(c, q, ch); }
  const nearG = c => gravs.some(q => Math.abs(c - q.g0) < 2 || Math.abs(c - q.g1) < 2);
  const presses = []; for (let i = 0; i < ev.length; i++) if (ev[i][1] === "press") presses.push([ev[i][0], ev[i + 1] ? ev[i + 1][0] : W]);
  // THE REAL PATH (2026-11-28): the stepper drifts off the real ship after a sloped floor or roof, so in node the planned
  // holds are replayed in lib/physics.js through the bare corridor (layoutcheck planCheck, every tick) and the spikes go
  // against that path; the browser (no layoutcheck) keeps the stepper's path with its trust marks
  let LC = null; try { LC = require("./layoutcheck.js"); } catch (e) {} const real = !!(LC && typeof LC.planCheck === "function");
  const pc = (m, every) => { const log = console.log; console.log = () => {}; try { return LC.planCheck({ key: "my-mwz1s7po", map: m, mode: "ship", presses }, { every }); } finally { console.log = log; } };
  let margin = 12;
  // with a beat, every switch moves to its nearest half beat (each after the last): the replay below says if it still flies
  if (real && beats) { let prev = -1e9; for (const q of presses) for (let i = 0; i < 2; i++) { if (q[i] >= W - 0.5) continue; q[i] = prev = +onBeat(q[i], prev + 0.6).toFixed(4); } }
  let c0path = null;
  if (real) { const c0 = pc(G.rows(), 1); if (!c0.ok) return null; margin = 6; c0path = c0.path; yb.fill(1e9); yt.fill(-1e9); ok.fill(true);
    for (const [cc, r] of c0.path) { const c = Math.floor(cc), y = (r + 0.5) * 30; if (c >= 0 && c < W) { yb[c] = Math.min(yb[c], y - 15); yt[c] = Math.max(yt[c], y + 15); } } }
  // spikes on the side not ridden, in runs, a column clear now and then (flat columns only: a spike never on a slope)
  // the stepper doesn't copy the ship riding a sloped floor or roof (it drifts up to 25 units off the real one there), so
  // no spike from a climb's or drop's start to 4 columns past its end, and a 12-unit margin elsewhere
  const nearSlope = c => { if (real) return false; for (let x = c - 4; x <= c; x++) if (x >= 0 && e(x) !== e(x + 1)) return true; return false; };
  const placed = [], put = (c, r, ch) => { G.put(c, r, ch); placed.push([c, r]); };
  // the real path's way through column c: +1 climbing, -1 falling, 0 riding level (a row a column or less)
  const rp = real ? c0path : null, dirAt = c => { if (!rp) return 0; const ys = rp.filter(([x]) => x >= c - 0.5 && x <= c + 1.5).map(q => q[1]);
    if (ys.length < 2) return 0; const d = ys[ys.length - 1] - ys[0]; return Math.abs(d) < 0.35 ? 0 : Math.sign(d); };
  for (let c = 3; c < W - 4; c++) { const b = e(c); if (e(c - 1) !== b || e(c + 1) !== b || nearSlope(c) || nearG(c) || !ok[c - 1] || !ok[c] || !ok[c + 1]) continue;
    const okF = [c - 1, c, c + 1].every(x => yb[x] > b * 30 + 21 + margin), okR = [c - 1, c, c + 1].every(x => yt[x] < (b + gap - 1) * 30 + 9 - margin);
    if (R.chance(real ? 0.08 : 0.15)) continue;
    // crossing the corridor (both sides clear): the spike goes where the WRONG input would take the ship (GDLM 78 v11: in a
    // 3-row corridor the plan rides mostly mid-corridor, so a random side forced nothing and the piece could be held, or let
    // go, from block 54 through 7 presses): climbing (held) -> on the floor, a release lands there; falling (let go) -> under
    // the roof, a hold runs into it. Every such column gets one, so holding or letting go for good dies within a ride
    const dir = real ? dirAt(c) : 0;
    if (okF && !okR) put(c, b, "^"); else if (okR && !okF) put(c, b + gap - 1, "v");
    else if (okF && okR && dir) put(c, dir > 0 ? b : b + gap - 1, dir > 0 ? "^" : "v");
    else if (okF && okR && R.chance(0.5)) put(c, R.chance(0.5) ? b : b + gap - 1, R.chance(0.5) ? "^" : "v"); }
  // the plan must still clear with the spikes in: one it touches comes out (a few rounds), else this seed is no good
  let realPath = null;
  if (real) for (let k = 0; ; k++) { const c1 = pc(G.rows(), 8); if (c1.ok) { realPath = c1.path; break; } if (k >= 6) return null;
    const near = placed.filter(q => q && Math.abs(q[0] + 0.5 - c1.dieCol) <= 1.6); if (!near.length) return null;
    for (const q of near) { G.put(q[0], q[1], "."); placed[placed.indexOf(q)] = null; } }
  const path = realPath || []; if (!realPath) for (let t = 0; t < ys.length; t += 8) path.push([+(t / TPC).toFixed(2), +(ys[t] / 30 - 0.5).toFixed(2)]);
  return { map: G.rows(), mode: "ship", presses, path, pathFrom: realPath ? "replay" : undefined, ...(o.gravRate != null ? { gravPlanned: gravs.length } : {}) }; };
// presses first in node (the plan replayed for real, a few seeds), the shape-first version in the browser or as the fallback
GEN["my-mwz1s7po"] = o => { if (!o.shape) for (let k = 0; k < 6; k++) { const z = groundsPlan(Object.assign({}, o, { seed: (o.seed ?? 1) + 1000 * k })); if (z && (!o.verify || o.verify(z))) return z; }
  return groundsShape(o); };
const groundsShape = o => { const { R, imix, room, len, chance, W, H, G, d } = ctx(Object.assign({ cols: 56 }, o), 10), gap = Math.min(H - 2, room(5, 3) + 1 + WIDEN(o.tier0 ?? d) + SPEED_W(o.speed));
  // the ship's band is 10 rows: the corridor tours all of it, down to the ground (no lower bar there) and up to the roof
  const next = tour(R, 0, H - gap);
  const e = line(W, Math.round((H - gap) / 2), L => { L.run(len(imix(10, 6), imix(12, 8))); L.leg(next(L.h())); });
  tunnel(G, W, e, gap, H - 1, 2);
  bandMovers(G, W, H, "H", x => e(x) + gap / 2, x => Math.max(e(x), e(x + 1)), x => Math.min(e(x), e(x + 1)) + gap);
  let side = R.chance(0.5) ? 1 : -1;
  for (let c = 4; c < W - 2; c++) { const b = e(c); if (!(e(c - 1) === b && e(c + 1) === b && e(c + 2) === b)) continue;
    if (chance(0.3, 0.55)) { const n = R.int(1, imix(2, 4)); let k = 0;
      for (; k < n && e(c + k + 1) === b && c + k < W - 2; k++) G.put(c + k, side > 0 ? b : b + gap - 1, side > 0 ? "^" : "v");
      c += k + 1; if (R.chance(0.4)) side = -side; } }
  return { map: G.rows(), mode: "ship" }; };

// SPIDER CORRIDORS (his my-mwz7nxue). Idea: the ball's surfaces, but the spider teleports across at once, so the next
// surface may start right where the last one ends; a 9-row band (270 units).
CONCEPT["my-mwz7nxue"] = "floor and ceiling pieces the spider teleports between; the next one starts right where the last ends, at changing heights";
// Evgeni 2026-11-27: "in spider we need alignment of top and bottom, that alignment decides the difficulty in a way as a
// timing and cps", then "the platforms you jump still dont overlap in possible gameplay": each piece starts before the
// last one ends, the overlap (3 columns easy, 1 at harder, now and then one more or less) is the window to teleport in
// SPIDER, PRESSES FIRST (2026-11-27). The taps come first: one on the rhythm (or the beat), the window `win` columns around
// it (2.4 easy -> 1.0 harder), and each tap's two surfaces built from it: the one the spider leaves ends where a late tap
// would walk it off (its box past the last block), the one it teleports to starts where an early tap would find nothing
// above it and flip into the band's spikes. A surface runs from one tap to the next, on the other side each time, 2-4
// rows from the last (under half the band on average), now and then on the band's very floor or roof (their hazards
// cleared there). Taller than the band: a hidden spider portal (P) on a long surface re-bands around it, as in rollers.
GEN["my-mwz7nxue"] = o => { const { R, d, mix, W, H, G, style, onBeat, beats, entry } = ctx(o, 10), BT = Math.min(H, 9), tall = H > BT + 2, CL = climber(o.seed, H, BT, tall); let dr = 0;
  // the window stops at harder's 1.0 column (2026-11-28, seed 94272 insane 200 cols: at insane mix() ran it on to 0.72
  // and 8 seeds of 8 died, the surfaces' ends rounded to whole columns leave no room for a narrower one; 1.0: 8 of 8 clear)
  const win = Math.max(1.0, mix(2.4, 1.0)), e = win / 2, l = win / 2;
  // ORBS PLANNED AS GAMEPLAY (Evgeni 2026-12-02: "the yellow orb is spider acts like a 'jump' otherwise it would die / a blue
  // orb acts like a 'ball' movement / you have to block the ability to skip those"): now and then a tap is an orb's, by
  // design (below); the rate by tier (o.orbTaps to set it, 0 = none)
  // (d is already eased here: TYPE_EASE spider 0.55, so normal ~0.19, hard ~0.39)
  const orbRate = o.orbTaps ?? (d >= 0.38 ? 0.18 : d >= 0.18 ? 0.1 : 0);
  // as a quota with o.orbs (orb clicks per 10 columns: the tier's rate from typebuild / the layout lab; Evgeni 2026-12-03: "the
  // generation should place the orbs on its own"): the chance each tap is the share still owed over the taps left (~5 columns a tap)
  const orbWant = o.orbTaps == null && o.orbs != null ? Math.round(+o.orbs * W / 10) : null; let orbGot = 0;
  const orbChance = p => orbWant == null ? orbRate : orbGot >= orbWant ? 0 : Math.min(0.9, (orbWant - orbGot) / Math.max(1, (W - 12 - p) / 5));
  const gap0 = R.pick([0.35, 0.45, 0.55, 0.7].map(v => v - mix(0, 0.1)));
  const gapS = c => Math.max(win + 1.6, gap0 * (0.85 + R() * 0.3) * (R.chance(0.12) ? 1.6 + R() * 0.4 : 1) / style.pace(c) * COLS_PER_SEC);
  // a surface: side 1 = floor (y: the row the spider runs in, blocks under it), -1 = ceiling (y: the row it hangs in,
  // blocks over it); rows in its band (O = the band's floor row); [a, b] its columns
  // it comes in on a mass of random height from the ground (taller maps any height, short ones 2-3), in the band the
  // join's spider portal sets from there (3 rows under it: lib/physics.js)
  const aE = entry(2, tall ? H - BT + 2 : 3); let O = clamp(aE - 3, 0, Math.max(0, H - 1 - BT));
  const S = [{ side: 1, y: aE - O, O, a: 0, b: null, mass: true, first: true }], presses = [];
  // (g119, Evgeni 2026-12-05 on GDLM 110's spider at 46.32 s: "some clicks are clearly harder than the previous ones ... the
  // previous ones are free": the section's FIRST tap sat 0.4 column past where the spider lands from the join, its ceiling
  // starting before that landing, so a press held from anywhere in the fall flipped the moment it landed and lived -- 304-404
  // ms of window beside a 163 ms median. The first tap now comes a window's half and 0.6 column past the landing (0.4: 92 ms on 3 of 6 seeds, its floor walked off too soon), so the
  // ceiling starts after it: a press held through the landing flips into the band's spikes)
  let p = onBeat(cubeLead(R) + Math.max(0, arriveCol("spider", o.speed) - 3.3), arriveCol("spider", o.speed) + e + 0.6);
  while (p < W - 3) { const q = S[S.length - 1];
    q.b = Math.ceil(p + l - 1.5);
    // tall: a portal on a long surface re-bands around the spider (between its landing window and its leaving one)
    if (tall && S.length > 1 && q.b - q.a >= 5 && (R.chance(0.6) || dr)) { const abs = q.y + q.O, O2 = clamp(abs - Math.floor(BT / 2), 0, H - 1 - BT), rel = abs - O2;
      // the portal sets the band ITSELF (lib/physics.js: floor = its row - 4), so it stands on the band's middle row: at the
      // spider's row, or a row under it when the band is clamped at the map's top (2026-11-28, his seed 89475 harder x2: the
      // portal on the spider's row 2 rows over the clamped band's middle set an invisible floor 2 rows up, the path ran
      // on it in mid-air); a spider further off the middle (or a floor one a row over it) gets no portal
      const pr = rel > Math.floor(BT / 2) ? O2 + Math.floor(BT / 2) : abs;
      if (O2 !== O && (!dr || Math.sign(O2 - O) === dr) && (q.side > 0 ? rel <= Math.floor(BT / 2) : rel >= 3 && abs - pr <= 1)) { q.mover = { c: q.a + Math.ceil(e) + 1, O: O2, rel, pr }; O = O2; } }
    dr = CL.drift(O);
    const qy = q.mover ? q.mover.rel : q.y, side = -q.side, step = CL.step(side, flipStep(R, BT, "spider"), dr, 3), edge = R.chance(0.3) || (dr && (side < 0) === (dr > 0));
    let y = side < 0 ? clamp(qy + step, Math.max(3, qy + 1), edge ? BT - 1 : BT - 2) : clamp(qy - step, edge ? 0 : 1, Math.min(BT - 4, qy - 1));
    // BIG FLIPS (Evgeni 2026-11-28, "the spider patterns still dont do big jumps, max half screen"): as rollers() -- now
    // and then a flip to the band's edge, then one across the whole band (8 rows)
    const bigNow = !!q.bigNext && !q.mover, bigNext = !bigNow && !q.bigNext && R.chance(o.bigFlip ?? (tall ? 0.15 : 0.08));
    if (bigNow || bigNext) y = side < 0 ? BT - 1 : 0;
    // ... but never across nearly all of it (Evgeni 2026-11-29: "spider shouldnt go way too long as thats big difficulty
    // spike"; gencheck "longflip": over 80% of the height): a teleport is at most 3/4 of the band
    { const maxD = Math.max(3, Math.floor(0.75 * BT)); if (Math.abs(y - qy) > maxD) y = side < 0 ? qy + maxD : qy - maxD; }
    // EVERY TAP FORCED (Evgeni 2026-11-28: "the spides does some clicks that are not needed. no hazards are there force
    // this gameplay"): a spider that skips the tap walks off its surface and falls; if the fall still meets the next
    // surface on the same side (no higher floor / no lower ceiling, close enough) it lives and the tap was free (seed 1:
    // a 2-column gap between two roof masses was crossed hanging, 2 taps saved). So that surface goes a row past the last
    // one on its side (up for a floor, down for a ceiling) when the fall would reach it, where the band allows
    { const p2 = S.length >= 2 ? S[S.length - 2] : null, a = Math.floor(p - e + 0.5);
      const reach = yy => { if (!p2 || p2.side !== side || p2.b == null || p2.O !== O) return false; const d = (side > 0 ? p2.y - yy : yy - p2.y) * 30;
        let D = 0, vy = 0, x = (p2.b + 1) * 30 + 13.5, n = 0; while (x < a * 30 - 13.5 && n++ < 999) { vy -= SHIP.g * 0.6 * CUBE.DTS; D -= vy * CUBE.DTS; x += CUBE.X; }
        return D <= d + 12; };
      if (reach(y)) { const y2 = p2.y + side; if (side > 0 ? y2 <= Math.min(BT - 4, qy - 1) && y2 >= 0 : y2 >= Math.max(3, qy + 1) && y2 <= BT - 1) y = y2; } }
    // a YELLOW ORB tap: the spider jumps (the sim's orb: ~1.7 rows up, ~5 columns of air) over a pit onto the next surface on
    // its OWN side a row further on (so a walk-off fall never reaches it); a plain tap there teleports onto the far edge's
    // hazards (kept, below). A BLUE ORB: the spider walks off the surface's end, the orb a row past its edge flips it in the
    // fall (like a ball) onto the far side; a plain tap at the end teleports onto the far edge's hazards, no tap falls into
    // the pit. Both only off a still surface well inside the piece.
    const oc = orbChance(p), ok0 = oc > 0 && S.length > 1 && !q.mover && !q.first && p < W - 12 && R.chance(oc), qy0 = q.y, y2 = qy0 + q.side;
    if (ok0 && R.chance(0.5) && (q.side > 0 ? y2 <= Math.min(BT - 4, BT - 2) && y2 >= 1 : y2 >= 3 && y2 <= BT - 2)) {
      q.orb = { c: Math.round(p), row: qy0, ch: "Y", far: [Math.floor(p - e) - 1, Math.ceil(p + l) + 1] }; orbGot++;
      S.push({ side: q.side, y: y2, O, a: Math.floor(p - e + 3.6), b: null, mass: false, thick: 1, bigNext: false, orbLand: true });
      presses.push(+p.toFixed(4)); p = onBeat(p + Math.max(gapS(p), 6.5), p + 6.5); continue; }
    if (ok0 && (q.side > 0 ? qy0 >= 2 : qy0 <= BT - 3)) {
      // (the surface it walks off is a mass down to the band's edge: a thin one let a spider that dropped into the gap before it
      // hang under it and fall up onto the far surface past the orb, seed 12 insane)
      // (the tap stays on its beat p: the surface ends ~1.3 columns before it, the orb in the column past its end)
      q.b = Math.round(p - 1.3); q.mass = true; const pc = q.b + 1, pt = +p.toFixed(4);
      q.orb = { c: pc, row: qy0 - q.side, ch: "B", far: [q.b - Math.ceil(win) - 1, q.b + 3], pit: [q.b + 1, q.b + 3] }; orbGot++;
      S.push({ side, y, O, a: q.b + 3, b: null, mass: side > 0 ? y <= 1 : y >= BT - 2, thick: R.chance(0.7) ? 1 : 2, bigNext, orbLand: true });   // (q.b + 2: a plain tap off the edge reached its first block)
      presses.push(pt); p = onBeat(pt + gapS(pt), pt + win + 2.6); continue; }
    S.push({ side, y, O, a: Math.floor(p - e + 0.5), b: null, mass: side > 0 ? y <= 1 : y >= BT - 2, thick: R.chance(0.7) ? 1 : 2, bigNext });
    presses.push(+p.toFixed(4));
    p = onBeat(p + gapS(p), p + win + 1.6);
    // PLANNED TO THE EXIT (2026-12-02, tools/genfirst.js: 56% of spider seeds ended with over 0.5 s and no tap): a gap that would
    // carry the next tap past the end, leaving more than ~0.45 s empty behind the last one, is cut to a tap ~0.3 s before the edge
    // (its surface runs to the edge), when the window and the teleport still fit
    { const lp = presses[presses.length - 1]; if (o.planToExit !== false && p >= W - 3 && W - lp > 0.45 * COLS_PER_SEC * (+o.speed || 1) && lp + win + 1.6 <= W - 3.2) { const pb = onBeat(W - 3.2, lp + win + 1.6), bb = beats ? beats.filter(b => b.c >= lp + win + 1.6 && b.c <= W - 2.6) : [];
      p = pb <= W - 2.6 ? pb : bb.length ? bb[bb.length - 1].c : W - 3.2; } } }   // (on a beat near the edge when there is one, else the latest beat that fits)
  S[S.length - 1].b = W - 1;
  // the band's floor per column (it moves at each portal); its bar on top, the ground under it; saws and spike groups
  // along its floor and roof
  const Oc = Array(W).fill(0); { let o = S[0].O, i = 0; const ms = S.filter(t => t.mover).map(t => t.mover);
    for (let c = 0; c < W; c++) { while (i < ms.length && ms[i].c <= c) o = ms[i++].O; Oc[c] = o; } }
  // tall: the map outside the band is solid (2026-11-27: a player who skipped a band portal stayed in the old band and
  // rolled the open ground under the raised one, 2 presses for a 17-press plan); default height: the bar and one row
  for (let c = 0; c < W; c++) { if (Oc[c] + BT < H) G.box(c, c, Oc[c] + BT, tall ? H - 1 : Oc[c] + BT); if (Oc[c] > 0) G.box(c, c, tall ? 0 : Oc[c] - 1, Oc[c] - 1); }
  for (const [d, t] of [[0, "^"], [BT - 1, "v"]]) for (let c = 0; c < W;) {
    if (R.chance(0.2)) { G.put(c, Oc[c] + d, "o"); c += 1; continue; }   // (was c += 2: the bare cell after it was a pad a skipped tap landed on)
    // the column between two groups holds a half-buried saw (2026-11-28, tools/secretways.js: a spider landed in that
    // gap on the bare ground and tapped up from it, 5 presses for a 9-press plan; a ball can flip off it the same way)
    const n = R.int(2, 3); for (let k = 0; k < n && c + k < W; k++) G.put(c + k, Oc[c + k] + d, t);
    if (c + n < W) G.put(c + n, Oc[c + n] + d, "o"); c += n + 1; }
  for (const t of S) { const b = Math.min(W - 1, t.b);
    for (let c = t.a; c <= b; c++) { const y = (t.mover && c >= t.mover.c ? t.mover.rel + t.mover.O : t.y + t.O);
      // its blocks, and the band's hazard where it runs on the band's edge (and the two columns past an edge's end)
      if (t.side > 0) { if (t.mass || y - Oc[c] <= 1) G.box(c, c, t.first ? 0 : Math.min(y - 1, Oc[c]), y - 1); else G.box(c, c, y - t.thick, y - 1); if (y === Oc[c]) G.put(c, y, "."); }
      else { if (t.mass || Oc[c] + BT - 1 - y <= 1) G.box(c, c, y + 1, Math.max(y + 1, Oc[c] + BT)); else G.box(c, c, y + 1, y + t.thick); if (y === Oc[c] + BT - 1) G.put(c, y, "."); } }
    const y1 = t.mover ? t.mover.rel + t.mover.O : t.y + t.O, y0 = t.y + t.O;
    // and the column before one: a saw there reaches the spider teleported onto the surface's first column
    if (t.a > 0 && (t.side > 0 ? y0 - Oc[t.a] <= 1 : Oc[t.a] + BT - 1 - y0 <= 1)) { const c = t.a - 1; for (const d of [0, BT - 1]) if (G.rows()[H - 1 - (Oc[c] + d)][c] === "o") G.put(c, Oc[c] + d, d ? "v" : "^"); }   // a spike, not a hole: a bare cell of the band's edge was a pad a skipped tap landed on and teleported from (2026-11-28)
    // (not past the surface the last tap leaves: there the band's hazard closes the tap's late side, Evgeni 2026-11-30 "the last
    // click is very free"; tools/lastclick.js)
    if (t !== S[S.length - 2] && (t.side > 0 ? y1 - Oc[b] <= 1 : Oc[b] + BT - 1 - y1 <= 1)) for (let c = b + 1; c <= Math.min(W - 1, b + 2); c++) for (const d of [0, BT - 1]) if (G.rows()[H - 1 - (Oc[c] + d)][c] !== "#") G.put(c, Oc[c] + d, ".");
    if (t.mover) { const c = t.mover.c, r = t.mover.pr; for (let rr = r - 1; rr <= r + 1; rr++) if (rr >= 0 && rr < H && G.rows()[H - 1 - rr][c] !== "#") G.put(c, rr, "."); G.put(c, r, "P"); } }
  // ... and where that raise could not be made, a saw in the fall's way a column before the next surface on that side (the
  // walk-off dies there; the plan has teleported away, and the saw stays out of reach of the earliest teleport onto it)
  { const run = new Set(); for (const t of S) for (let c = t.a; c <= Math.min(W - 1, t.b ?? W - 1); c++) run.add(c + "," + (t.y + t.O));
    for (let i = 0; i + 2 < S.length; i++) { const t = S[i], u = S[i + 2]; if (u.side !== t.side || t.mover || u.O !== t.O || t.b == null) continue;
      const d = (t.side > 0 ? t.y - u.y : u.y - t.y) * 30, cs = Math.floor(presses[i + 1] - e - 1.8); if (cs <= t.b + 2 || cs >= W) continue;   // clear of the earliest teleport onto u (its box + the saw's reach)
      let D = 0, vy = 0, x = (t.b + 1) * 30 + 13.5, n = 0; while (x < cs * 30 + 15 && n++ < 999) { vy -= SHIP.g * 0.6 * CUBE.DTS; D -= vy * CUBE.DTS; x += CUBE.X; }
      if (D > d + 12) continue;   // already below the next one's top there: it hits its side
      const yc = (t.y + t.O) * 30 + 15 - t.side * D, r = Math.round(yc / 30); if (r < 0 || r >= H || run.has(cs + "," + r) || G.rows()[H - 1 - r][cs] !== ".") continue;
      G.put(cs, r, "o"); } }
  // the planned orbs, and their ways round closed: the far edge under a plain tap's teleport kept hazard, the pit under a
  // blue orb's fall too (whatever the edge clearing above did)
  for (const t of S) if (t.orb) { const { c, row, ch, far, pit } = t.orb, r = row + t.O;
    for (let cc = Math.max(0, far[0]); cc <= Math.min(W - 1, far[1]); cc++) { const rr = t.side > 0 ? Oc[cc] + BT - 1 : Oc[cc]; if (G.rows()[H - 1 - rr][cc] === ".") G.put(cc, rr, t.side > 0 ? "v" : "^"); }
    if (pit) for (let cc = pit[0]; cc <= Math.min(W - 1, pit[1]); cc++) { const rr = t.side > 0 ? Oc[cc] : Oc[cc] + BT - 1; if (G.rows()[H - 1 - rr][cc] === ".") G.put(cc, rr, t.side > 0 ? "^" : "v"); }
    if (c < W && r >= 0 && r < H) G.put(c, r, ch); }
  const planned = S.filter(t => t.orb && t.orb.c < W).map(t => ({ c: t.orb.c, row: t.orb.row + t.O, kind: t.orb.ch, planned: true }));   // counted as orb clicks (the lab's chip, typebuild)
  return Object.assign({ map: G.rows(), mode: "spider", presses }, planned.length ? { orbClicks: planned } : {}); };

// BALL PORTALS (his my-mwz8kaem). Idea: the ball corridor, but some flips are made for the player by a gravity portal
// standing at a surface's end (G up, N down), between the clicked ones.
CONCEPT["my-mwz8kaem"] = "ball surfaces on both sides; some clicks hop into a gravity portal that turns the ball back onto the same side past a pit";
// EVERY CLICK KEPT, THE PORTAL ON TOP (Evgeni 2026-11-28, his pick on "we shouldnt replace a click with a portal ... portals
// are fine but instead of clicks": keep all clicks, portal on top): a piece has at least the clicks the plain ball has at
// the same seed, length and tier, and its portals come between them: drawn again (the next seeds, the rolls a little
// shorter each time) until it does; the one with the most clicks otherwise
// AND THE PORTAL TAKES NO CLICK'S TIME (Evgeni 2026-11-29, on "almost any ball portal generation": "is that intended portal
// instead of a click? or its that bug where portals replace clicks"): counting clicks was not enough -- a piece with a long
// roll had as few clicks as its plain twin and a portal flip sat in the click's place. Now every portal stands between two
// clicks no further apart than PORTAL_GAP x the plain piece's median click gap (the portal is squeezed in between the clicks
// the player would make anyway), as well as the click count; gencheck portalgap measures the same against z.plainGap.
const PORTAL_GAP = 1.25;
const clickGaps = z => { const ps = (z.presses || []).map(p => [].concat(p)[0]).sort((a, b) => a - b), H = z.map.length, W = z.map[0].length, pc = [];
  for (let c = 0; c < W; c++) for (let r = 0; r < H; r++) if ("GN".includes(z.map[H - 1 - r][c])) pc.push(c);
  const g = []; for (let i = 0; i + 1 < ps.length; i++) g.push({ g: ps[i + 1] - ps[i], p: pc.some(c => c > ps[i] && c < ps[i + 1]) });
  return { gaps: g, portals: pc.length, unbracketed: pc.filter(c => !(ps.length && c > ps[0] && c < ps[ps.length - 1])).length }; };
const medOf = a => { const s = a.slice().sort((x, y) => x - y); return s.length ? s[s.length >> 1] : 0; };
GEN["my-mwz8kaem"] = o => { const P = rollers(o, { mode: "ball", band: 8, travel: ballTravel }), plain = (P.presses || []).length;
  const pg = medOf(clickGaps(P).gaps.map(x => x.g)); let best = null, bestScore = -1e9;
  for (let k = 0; k < 40; k++) { const z = rollers(Object.assign({}, o, { seed: (o.seed ?? 1) + 1000 * k, rollScale: 1 - 0.05 * (k % 10) }), { mode: "ball", band: 8, travel: ballTravel, hops: 0.35 });
    const n = (z.presses || []).length, cg = clickGaps(z); z.plainClicks = plain; z.plainGap = pg;
    if (!cg.portals) continue;
    const worst = Math.max(0, ...cg.gaps.filter(x => x.p).map(x => x.g)), ok = n >= plain && !cg.unbracketed && (!pg || worst <= PORTAL_GAP * pg);
    if (ok) return z;
    const score = (n - plain) * 10 - (pg ? worst / pg : 0) - cg.unbracketed * 5; if (score > bestScore) { bestScore = score; best = z; } }
  /* no try kept every click with its portals squeezed in: the plain ball (no portals) rather than a piece where a portal
     stands in for a click (Evgeni: portals on top, never instead) */
  P.plainClicks = plain; P.plainGap = pg; return P; };

// ORB GAMEPLAY (cube, his my-mwz2haf0). Idea: over a spike floor, the cube goes from orb to orb; sets of one kind (yellow:
// up, blue: flip and fly the other way, green: flip and launch forward) and mixes. The page can't run the sim, so the
// orbs go on the cube's own arc, computed here with GD's numbers (lib/physics.js: 1x speed 5.193 u a tick at 240 Hz, the
// 0.9 slow factor on vertical motion, g 0.958, jump 11.18, blue x0.8 then a flip, a flip halves vy): each orb at least
// ~3.5 columns after the last press, in the middle rows, so the route takes every one (tools/orbfit.js is the sim's own
// placer for his drawn one). A ceiling bar with hanging spikes catches a missed blue / green.
CONCEPT["my-mwz2haf0"] = "over a spike floor the cube flies from orb to orb, each on the arc of the last: sets of yellow, of blue (zigzag), of green (forward, reversed), and mixes";
GEN["my-mwz2haf0"] = o => { const { R, imix, room, chance, W, H, G, beats, onBeat, entry } = ctx(o, 14);
  const X = 5.77000189 * 0.9 * 0.25, DTS = 0.225, g = 0.958199024, J = 11.1800318, top = H - 2;
  // the cube jumping off the start platform's end (hP high, a random height, was 4; to column 6, or to the beat near there)
  const hP = entry(2, Math.max(2, H - 8));
  const b0 = beats ? Math.min(onBeat(6.5, 5.6), 12.5) : 6.5, e0 = Math.ceil(b0) - 1, st = { x: b0 * 30, y: hP * 30 + 15, vy: J, grav: 1 };
  for (let c = 0; c < W; c++) G.put(c, 0, "^"); G.box(0, e0, 0, hP - 1);
  G.box(0, W - 1, H - 1, H - 1); for (let c = 0; c < W; c += 1) if (R.chance(0.85)) G.put(c, H - 2, "v");
  const step = q => { q.vy -= g * DTS * q.grav; if (q.vy * q.grav < -15) q.vy = -15 * q.grav; q.x += X; q.y += q.vy * DTS; };
  const row = q => (q.y - 15) / 30, col = q => (q.x - 15) / 30;
  // A SPIKE ON THE LIP (Evgeni 2026-11-28: "we should make the jumps off the plantform to be more determined with a spike.
  // those free jumps off the cliff are too hard to predit, and a spike on that cliff will force us to a bit more specific
  // path"): the platform runs a column or two past the take-off and that last column carries a spike (hanging, reversed),
  // so the jump can't come late or walk off; kept only where the planned arc clears the spike's box by 4 units (85%)
  const lip = (q0, cEnd, rr, up) => { if (!R.chance(0.85)) return;
    for (const k of [cEnd + 1, cEnd + 2]) { if (k > W - 10) return; let q = { ...q0 }, ok = true;
      const sx0 = k * 30 + 12 - 4, sx1 = k * 30 + 18 + 4, sy0 = up ? rr * 30 + 9 - 4 : rr * 30 + 9 - 4, sy1 = up ? rr * 30 + 21 + 4 : rr * 30 + 21 + 4;
      for (let n = 0; n < 200 && q.x - 15 < (k + 1) * 30; n++) { step(q); if (q.x + 15 > sx0 && q.x - 15 < sx1 && q.y + 15 > sy0 && q.y - 15 < sy1) { ok = false; break; }
        // nor the extension's block (the arc must be above / below it as it passes)
        if (q.x + 15 > (cEnd + 1) * 30 && q.x - 15 < (k + 1) * 30 && (up ? q.y + 15 > (rr + 1) * 30 : q.y - 15 < rr * 30)) { ok = false; break; } }
      if (!ok) continue;
      G.box(cEnd + 1, k, up ? rr + 1 : rr - 1, up ? rr + 1 : rr - 1); G.put(k, rr, up ? "v" : "^"); return k; } };
  // the spots on the arc from q where an orb of `kind` can go: past the gap (shorter right after a flip: a flipped cube
  // crosses the band in ~3 columns), in the middle rows, not in the last 8 columns; a flip orb on the side it flips away
  // from (normal -> reversed in the lower part, reversed -> normal in the upper part), so the flipped arc has room
  const candsOf = (q0, kind, lastC) => { const flips = "BE".includes(kind), gapC = q0.flipped ? 1.5 : room(3.5, 3), out = []; let q = { ...q0 }, n = 0;
    while (col(q) < W - 9 && n++ < 2000) { step(q); const r = row(q), c = col(q);
      if (r < 1.2 || r > top - 0.5) break;
      const side = kind === "F" ? (q.grav > 0 ? r >= 5 : r <= top - 5) : !flips || (q.grav > 0 ? r <= H / 2 - 2 : r >= H / 2 + 1);   // a dive from the upper half
      if ((beats || n % 6 === 0) && c - lastC >= gapC && r >= 3 && r <= top - 3 && side) out.push({ ...q }); if (out.length > (beats ? 240 : 40)) break; }
    return out; };
  // the orb's effect, pressed as the cube is at its centre
  // (no snap to the orb's centre: the plan flies on from where the cube really is, the orb in the nearest cell touches it)
  const apply = (sp, kind) => { const q = { ...sp };
    if (kind === "Y") q.vy = q.grav * J;
    else if (kind === "O") q.vy = q.grav * J * 1.38;   // red orb: a yellow's jump x 1.38 (lib/objects.js, checked on a recording)
    else if (kind === "F") q.vy = -q.grav * 15;   // black orb: straight down at the fall cap (lib/physics.js; unchecked in the game)
    else if (kind === "B") { q.vy = q.grav * J * 0.8; q.grav = -q.grav; q.vy *= 0.5; }
    else { q.grav = -q.grav; q.vy = q.grav * J; }
    q.flipped = "BEF".includes(kind); return q; };   // (a black orb's dive, like a flip, crosses the band fast: the next orb comes sooner)
  // the kinds: sets of 2-4 of one kind; blue and green only past easy; the gravity at the end must be normal
  // RED AND BLACK ORBS (Evgeni 2026-11-28: "some objects we didnt do much and are common - red orbs, black orbs. they dont add
  // that much to the orb collection but a bit"): O red (a higher yellow), F black (a dive), a little of each; red on easy too
  const pool = o.tier === "easy" || ctx(o, 14).d < 0.2 ? ["Y", "Y", "Y", "O"] : ["Y", "Y", "Y", "B", "E", "O", "F"];
  // a run of orbs is 2-4 long, 5 now and then, never more (Evgeni 2026-11-27: "some sequences seem too long (8 orbs i see),
  // i think lets max it to 5 (very rare)"): then a landing, or the chain ends
  const runLen = () => R.chance(0.08) ? 5 : R.int(2, 4);
  let set = R.pick(pool), left = runLen(), lastC = e0 - 1, cur = { ...st }, guard = 0, since = 0;
  // PRESSES FIRST: the plan is the presses the arcs were built from: the jump off the start platform, a tap at each orb
  // as the cube passes its centre, the jump off each landing's end (columns of the player's centre)
  const presses = [st.x / 30];
  { const k = lip(st, e0, hP, false); if (k != null) lastC = Math.max(lastC, k - 2); }
  // the landing goes anywhere in the height (Evgeni: "100% spread or close"): on the ground itself (blocks in place of
  // the spike floor), low or middle, and with the gravity reversed on a ceiling platform up to the top bar; the cube
  // runs along it and jumps off its end. want: the row to come down to (or up to, reversed)
  const landAt = (want, gap0 = 2) => { const up = cur.grav < 0; let q = { ...cur }, n = 0, at = null; const hist = [{ ...cur }];
    while (n++ < 1500 && col(q) < W - 16) { step(q); const rq = row(q); if (rq > top + 0.5 || rq < 0.5) break;
      hist.push({ ...q });
      if (col(q) - lastC >= gap0 && (up ? q.vy > 0 && rq >= want - 0.5 : q.vy < 0 && rq <= want + 0.5)) {
        // the platform's side must not catch the cube: where its front edge reaches the platform's first column, its foot
        // is clear of the platform's top by 5 (a rising arc coming in from the side can't land there)
        const c0 = Math.floor(col(q)), rr = up ? Math.min(top, Math.ceil(rq)) : Math.max(1, Math.floor(rq)), side = hist.filter(h => h.x <= c0 * 30 - 15).pop();
        if (!side || (up ? side.y + 15 <= (rr + 1) * 30 - 5 : side.y - 15 >= rr * 30 + 5)) { at = q; break; } } }
    if (!at) return false;
    const rr = up ? Math.min(top, Math.ceil(row(at))) : Math.max(1, Math.floor(row(at))), c0 = Math.floor(col(at)); let len = R.int(room(5, 3), room(7, 4)), bx = null;
    // with beats the jump off its end goes on a beat: the platform runs to the column that beat is in
    // (not past W - 12: the jump off it must still come down before the end platform; sparse hits fall back to `len`)
    if (beats) { bx = onBeat(c0 + len + 0.5, c0 + room(4, 2.5) + 0.5); if (bx > W - 12 || bx - c0 > 14) bx = null; else len = Math.ceil(bx) - 1 - c0; }
    // reversed: the jump off its end must reach a flip orb, or the cube rides the ceiling into the spikes (Evgeni
    // 2026-11-28: "some of the orb generations end on the floor death")
    if (up) { const nx = { x: bx != null ? bx * 30 : (c0 + len) * 30 + 15, y: rr * 30 + 15, vy: -J, grav: -1, flipped: false };
      if (!candsOf(nx, "B", c0 + len - 1).some(sp => candsOf(apply(sp, "B"), "Y", Math.round(col(sp))).length)) return false; }
    G.box(c0, c0 + len, up ? rr + 1 : rr - 1, up ? rr + 1 : rr - 1); for (let x = c0; x <= c0 + len; x++) G.put(x, rr, ".");
    cur = { x: bx != null ? bx * 30 : (c0 + len) * 30 + 15, y: rr * 30 + 15, vy: up ? -J : J, grav: up ? -1 : 1, flipped: false }; lastC = c0 + len - 1; since = 0;
    presses.push(cur.x / 30);
    { const k = lip(cur, c0 + len, rr, up); if (k != null) lastC = Math.max(lastC, k - 2); }
    // a ceiling landing: the hanging spikes just past its end sit where the jump off it still passes (the cube leaves at
    // the top row and drops ~0.3 of a row in its first column), so the spikes under that first stretch of the arc go
    if (up) { let q = { ...cur }; for (let k = 0; k < 400 && row(q) > top - 1.6; k++) { step(q); const cc = Math.floor(col(q) + 0.5); for (let x = cc - 1; x <= cc + 1; x++) if (x > c0 + len && x < W) G.put(x, H - 2, "."); } }
    return true; };
  const wantRow = () => cur.grav < 0 ? top - R.pick([0, 1, 3, 5]) : R.pick([1, 1, 3, 5, 6]);
  const orbs = []; let quickN = 0;
  // LOOP, DON'T END (Evgeni 2026-11-28 on a 200-column insane piece that stopped at column 125: "it should loop then or
  // something"): wherever the chain gets stuck before the last 16 columns (no spot for an orb, an orb on top of an
  // earlier one, a landing that didn't fit), land somewhere in the height and start a new set
  const resume = () => { if (lastC >= W - 24) return false;
    // high first: a landing on the ground row gives a jump too low for any orb (it would only land again and again)
    const rows = cur.grav < 0 ? [top - 3, top - 1, top - 5, top] : [5, 3, 6, 4, 2, 1];
    for (const w of rows) if (landAt(w)) { set = R.pick(pool); left = runLen(); return true; }
    return false; };
  while (guard++ < 200) {
    // fly on until a good spot: past the gap (shorter right after a flip: a flipped cube crosses the band in ~3 columns),
    // in the middle rows, not in the last 8 columns. A flip orb goes on the side it flips away from (normal -> reversed in
    // the lower half, reversed -> normal in the upper half), so the flipped arc has the whole band to cross
    let kind = set; if (cur.grav < 0 && lastC > W - 24 && kind === "Y") kind = R.pick(["B", "E"]);
    // (a black orb always needs the next orb on its dive: it throws the cube at the spike floor)
    const cands = candsOf(cur, kind, lastC).filter(sp => (kind === "Y" || kind === "O") && sp.grav > 0 || candsOf(apply(sp, kind), "BE".includes(kind) ? "B" : "Y", Math.round(col(sp))).length);
    if (!cands.length) { if (since && landAt(cur.grav < 0 ? top - 1 : 1)) continue;   // nowhere for an orb: land first
      if (kind !== "Y" && cur.grav > 0) { set = "Y"; continue; }
      if ((kind === "O" || kind === "F") && cur.grav < 0) { set = R.pick(["B", "E"]); continue; } if (resume()) continue; break; }
    // which spot on the arc: drawn among the first few; with beats the one nearest a beat among the first few more
    let spot = cands[R.int(0, Math.min(cands.length - 1, imix(6, 3)))];
    // (every tick is a candidate then: the press goes on the beat itself, the tick nearest it; the orb's cell touches it)
    let pressAt = null;
    if (beats) { let bs = 1e9; const near = (imix(6, 3) + 4) * 6;
      cands.forEach((sp, i) => { if (i >= near && bs <= 0.05) return; const bc = onBeat(sp.x / 30), d = Math.abs(bc - sp.x / 30); if (d < bs) { bs = d; spot = sp; pressAt = bc; } });
      // none on a beat: the orb goes where the arc is (an orb rides its arc: a beat is taken only where the arc can carry
      // one; a cube orb jump lasts ~0.43 s, two half beats at 140 bpm, so 140 fits best)
      if (bs > 0.05) pressAt = null; }
    const c = Math.round(col(spot)), r = Math.round(row(spot));
    if (orbs.some(b => Math.abs(b.c - c) < 3 && Math.abs(b.r - r) < 2)) { if (resume()) continue; break; }
   
    orbs.push({ c, r, kind }); cur = apply(spot, kind); since++; presses.push(pressAt ?? spot.x / 30);
    // QUICK FLIP (o.quickFlip = chance per blue / green orb; Evgeni 2026-11-30: "you click and have to release not to jump again
    // ... from a blue orb. if the blue orb is close to the ground its sometimes really really hard"): the flipped cube lands on
    // a platform a row or two away, a column after the orb, so the press must be let go at once (a short release window)
    if ("BE".includes(kind) && o.quickFlip > 0 && R.chance(o.quickFlip)) { lastC = c; const rq = row(cur);
      if (landAt(cur.grav < 0 ? Math.min(top, Math.ceil(rq) + 1) : Math.max(1, Math.floor(rq) - 1), 1)) { quickN++; set = R.pick(pool); left = runLen(); continue; } }
    lastC = c; if (--left <= 0 || since >= 5) { set = R.pick(pool); left = runLen();
      // a landing after every set (Evgeni 2026-11-27: "the orb gameplay has only orbs, we want it to land at some parts,
      // every 2-4 orbs"): a platform where the arc comes down through rows 3-6, the cube runs along it and jumps off its end
      if (!landAt(wantRow()) && since >= 5 && !resume()) { break; } }
  }
  // back to normal gravity at the end: a blue orb on the arc if the last one left it reversed
  if (cur.grav < 0) { const cs = candsOf(cur, "B", lastC); if (cs.length) { const sp = cs[0], c = Math.round(col(sp)), r = Math.round(row(sp));
    orbs.push({ c, r, kind: "B" }); cur = apply(sp, "B"); lastC = c; presses.push(sp.x / 30); } }
  for (const b of orbs) G.put(b.c, b.r, b.kind);
  // land: the end platform from where the last arc comes down to a row it can stand on, to the map's end
  let q = { ...cur }, n = 0, land = W - 4, lr = 2;
  const hist = [{ ...q }];
  while (n++ < 3000) { step(q); hist.push({ ...q }); if (q.vy < 0 && row(q) <= 3.6) { const l0 = Math.max(lastC + 2, Math.floor(col(q))), r0 = Math.max(1, Math.min(3, Math.round(row(q) - 0.5)));
      const side = hist.filter(h => h.x <= l0 * 30 - 15).pop(); if (side && side.y - 15 < r0 * 30 + 5) continue;   // its side would catch the cube
      land = l0; lr = r0; break; } if (col(q) > W) break; }
  land = Math.min(land, W - 3); G.box(land, W - 1, 0, lr - 1); for (let c = land; c < W; c++) G.put(c, lr, ".");
  return { map: G.rows(), mode: "cube", presses: presses.map(v => +v.toFixed(4)).sort((a, b) => a - b), quickFlips: quickN }; };

// ROBOT PLATFORMS (his my-mwzejbmf, 2026-11-28). Idea: floating platforms over a spike floor, the robot's hold length is
// the gameplay. Evgeni (2026-11-27, on the board): "we want some full jumps in some of the platforms". PRESSES FIRST, by
// real replays (node only): each take-off near a platform's end with a hold (a full one -- held past the robot's whole
// boost -- 35% easy to 50% harder, else a short or a middle one), the jump replayed in lib/physics.js over the map so far,
// the next platform put where the arc comes down through a row 4 rows or less from the last (a gap of 1+ columns), kept
// when the replay lands on it. The browser has no replay: no generator there (the board's drawn section).
CONCEPT["my-mwzejbmf"] = "floating platforms over a spike floor; the robot's hold decides how high and far, some full jumps";
// THE ROBOT IN THE PAGE (Evgeni 2026-11-28 on the catalogue's 🎲: "some failed generations"; the page has no layoutcheck,
// so robot platforms fell back to a plain floor there): the robot stepped as lib/physics.js does it -- a press on the
// ground jumps at half the cube's speed, then while held it hovers (no gravity) for up to 67 ticks, a release ends the
// hover; gravity 0.9 x the cube's; it lands on a block's top. Its path as layoutcheck's ([column, bottom row], every tick).
// Node replays the real sim instead; this is the page's stand-in, about a tick off it.
function robotStep(map, presses, e) { const H = map.length, W = map[0].length, TPC = 30 / CUBE.X, solid = (c, r) => c >= 0 && c < W && r >= 0 && r < H && map[H - 1 - r][c] === "#";
  // y = the robot's bottom; gv = gravity (+1 normal, -1 upside down after a yellow gravity portal G, back at a blue one N;
  // the flip halves vy as in the game); upside down it "lands" with its top on a block's underside
  const ev = presses.map(q => [Math.round(q[0] * TPC), Math.round(q[1] * TPC)]); let x = 0, y = e * 30, vy = 0, gr = true, hover = 99, gv = 1, path = [];
  const portals = []; map.forEach((l, i) => [...l].forEach((ch, c) => { if (ch === "G" || ch === "N") portals.push({ c, r: H - 1 - i, g: ch === "G" ? -1 : 1 }); }));
  for (let t = 0; t < (W + 2) * TPC; t++) { const held = ev.some(([a, b]) => t >= a && t < b), press = ev.some(([a]) => t === a);
    let noG = false; if (press && gr) { vy = gv * CUBE.J * 0.5; gr = false; hover = 0; } else if (held && hover < 67 && !gr) { hover++; noG = true; }
    if (!held) hover = 99;
    if (!noG && !gr) { vy -= gv * CUBE.g * 0.9 * CUBE.DTS; vy = clamp(vy, -15, 15); }
    const y0 = y; x += CUBE.X; y += vy * CUBE.DTS; const cx = x / 30, cs = [Math.floor(cx - 0.45), Math.floor(cx + 0.45)];
    for (const P of portals) if (P.g !== gv && x + 15 > P.c * 30 + 2.5 && x - 15 < P.c * 30 + 27.5 && y + 30 > P.r * 30 - 22.5 && y < P.r * 30 + 52.5) { gv = P.g; vy *= 0.5; gr = false; }
    // on the ground: walk off an edge -> fall
    if (gr && !cs.some(c => gv > 0 ? solid(c, Math.round(y / 30) - 1) : solid(c, Math.round(y / 30) + 1))) gr = false;
    if (!gr && gv > 0 && vy <= 0) { const r = Math.floor(y0 / 30 + 1e-6); if (y <= r * 30 && cs.some(c => solid(c, r - 1))) { y = r * 30; vy = 0; gr = true; } }
    if (!gr && gv < 0 && vy >= 0) { const r = Math.ceil(y0 / 30 - 1e-6); if (y >= r * 30 && cs.some(c => solid(c, r + 1))) { y = r * 30; vy = 0; gr = true; } }
    if (cs.some(c => solid(c, Math.floor(y / 30 + 0.05)) || solid(c, Math.floor((y + 29) / 30)))) return { ok: false, path };
    // spikes: GD's 6 x 12 box at the cell's centre against the robot's 30 x 30 (the spike floor at row 0 is y < 0 anyway)
    for (let c = Math.floor(cx - 1); c <= Math.floor(cx + 1); c++) for (let r = Math.max(1, Math.floor(y / 30) - 1); r <= Math.floor(y / 30) + 1; r++)
      if (c >= 0 && c < W && r < H && "^v".includes(map[H - 1 - r][c]) && x + 15 > c * 30 + 12 && x - 15 < c * 30 + 18 && y + 30 > r * 30 + 9 && y < r * 30 + 21) return { ok: false, path };
    if (y < 0 || y > H * 30) return { ok: false, path };
    path.push([+(cx).toFixed(2), +(y / 30).toFixed(2)]); if (cx > W) return { ok: true, path }; }
  return { ok: true, path }; }
function robotPlan(o) { let LC = null; try { LC = require("./layoutcheck.js"); } catch (e) {} if (o.pageSim || (LC && typeof LC.planCheck !== "function")) LC = null;   // o.pageSim: as the page (tests)
  const { R, d, mix, imix, W, H, G, onBeat, entry } = ctx(Object.assign({ cols: 48 }, o), 14), key = "my-mwzejbmf";
  // the page's real-physics replayer when it has one (2026-11-28: robotStep's stand-in missed seed 66425's walk-off skip)
  // HOPS ON A PLATFORM (below) are kept apart from the take-offs (presses[i] is always the take-off from plats[i]); every check
  // replays both
  const hops = [], withHops = ps => hops.length ? ps.concat(hops.filter(h => !ps.some(x => x[0] === h[0]))).sort((u, v) => u[0] - v[0]) : ps;
  const q = (m, ps0) => { const ps = withHops(ps0); if (!LC && typeof o.replayer === "function") { try { const c = o.replayer({ key, map: m, mode: "robot", presses: ps }, { every: 1 }); if (c && !c.err) return c; } catch (er) {} }
    if (!LC) return robotStep(m, ps, e); const log = console.log; console.log = () => {}; try { return LC.planCheck({ key, map: m, mode: "robot", presses: ps }, { every: 1 }); } finally { console.log = log; } };
  // an asked-for way in reaches H-5 (matched seams: with H-7 a robot after a high exit came in 3+ rows off); random ones as before
  const e = entry(2, Math.max(2, H - (o.entry != null ? 5 : 7))); G.box(0, 0, 0, e - 1); G.box(1, 4, e - 1, e - 1);
  // a platform: s 1 = stands on it (h = the robot's row, the block under it), s -1 = hangs under it upside down (the block
  // over it); h 1 standing = the ground itself (blocks in place of the spike floor)
  const presses = [], plats = [{ a: 0, b: 4, h: e, s: 1 }]; let land = 0.5, gv = 1, rev = false;
  const blk = P => P.s > 0 ? P.h - 1 : P.h + 1;
  // UPSIDE DOWN (Evgeni 2026-11-28 on the 🎲: "never jumps on the ground, no reverse play"): now and then a jump flies
  // through a yellow gravity portal and the robot goes on along platforms hanging from above, until a blue portal on a
  // later jump brings it back; the piece gets a roof with hanging spikes so a missed upside-down landing dies
  // (in about half the pieces, more at harder tiers; o.reverse = that share, 0 = never)
  const pRev = H >= 10 && R.chance(o.reverse ?? mix(0.4, 0.6)) ? 0.4 : 0;
  const withSpikes = () => { const m = G.rows().map(l => [...l]); for (let c = 2; c < W; c++) if (m[H - 1][c] === ".") m[H - 1][c] = "^";
    if (rev) for (let c = 0; c < W; c++) { m[0][c] = "#"; if (m[1][c] === ".") m[1][c] = "v"; } return m.map(l => l.join("")); };
  // (a platform that finds no next one gets up to 4 tries -- another hold, another row -- before the piece stops: Evgeni
  // 2026-11-28, extreme seed 79081, 67 cols: after three platforms the last ran flat to the end)
  for (let k = 0, tries = 0; k < 60; k++) { const cur = plats[plats.length - 1];
    const p = onBeat(cur.b - 0.2, land + (plats.length > 1 && cur.s > 0 && o.robotRoof !== false ? (o.robotWalk ?? 2.1 + mix(0.9, 0.4)) : 0.6));   // room for the low roof between the landing and the take-off (below) if (p > cur.b + 0.6 || p > W - 6) break;
    const fail = () => ++tries < 4;
    // the release on a beat too (a full hold only needs to outlast the boost: ~3 columns)
    const full = R() < (o.robotFull ?? mix(0.3, 0.1)), hold = full ? 4 : R.pick([0.3, 0.9, 1.6]), rel = onBeat(p + hold, p + (full ? 3 : 0.25)), ps = presses.concat([[+p.toFixed(4), +rel.toFixed(4)]]);
    // a gravity portal on this jump: into upside down from the 2nd platform on (not in the last 24 columns), back again
    // after 2+ hanging ones, and always back before the end (the join after is the right way up)
    const hanging = plats.filter(P => P.s < 0).length, nHang = (() => { let n = 0; for (let i = plats.length - 1; i >= 0 && plats[i].s < 0; i--) n++; return n; })();
    // an upside-down stretch is worth its two portals only when it LASTS (Evgeni 2026-12-02 on GDLM 101's robot: "no need to
    // [gravity] portal", twice -- a flip and back over one hanging platform, ~1 s): in only with 40+ columns left, back after 3+
    // hanging platforms (GENERATOR_ISSUES g043; tools/reverseplay.js shortFlips, rules.js "short flip")
    const flip = gv > 0 ? plats.length >= 2 && !hanging && p < W - 40 && R.chance(pRev) : nHang >= 3 && (R.chance(0.5) || p > W - 24) || nHang >= 1 && p > W - 18;
    let portal = null, path0 = q(withSpikes(), ps).path.filter(pt => pt[0] > p);
    // the walker (this press skipped) must not reach the portal (Evgeni 2026-12-02 on GDLM 101 at 30.07 s: "too easy, should at
    // least jump here into the portal above some hazard": upside down, a robot that walked off its hanging platform fell up into
    // the way-back portal with no press; GENERATOR_ISSUES g049)
    const walk0 = flip ? (q(withSpikes(), presses).path || []).filter(pt => pt[0] > cur.b - 1) : [];
    if (flip) { const wasRev = rev; rev = true;
      // the portal where the arc is ~1.5-2.5 columns after the take-off, kept clear of blocks
      for (const dc of [1.6, 2.2, 1.2, 2.8]) { const pt = path0.find(pt => pt[0] >= p + dc); if (!pt) continue; const c = Math.floor(pt[0]), r = Math.round(pt[1]);
        if (r < 1 || r > H - 3 || [-1, 0, 1].some(d => "#^v".includes(withSpikes()[H - 1 - (r + d)]?.[c] ?? "#"))) continue;
        // out of reach of a robot that skips the tap and walks on (Evgeni 2026-11-28, seed 66425: "this is a no click skip" --
        // the portal a row over the low platform took the walker too): 2+ rows off its row
        if (gv > 0 ? r < cur.h + 2 : r > cur.h - 2) continue;
        if (walk0.some(([x, y]) => Math.abs(x - (c + 0.5)) < 1.5 && Math.abs(y - r) < 2)) continue;
        portal = { c, r }; break; }
      if (!portal) rev = wasRev; else G.put(portal.c, portal.r, gv > 0 ? "G" : "N"); }
    const g2 = portal ? -gv : gv;
    const c = q(withSpikes(), ps), path = c.path.filter(pt => pt[0] > (portal ? portal.c + 0.5 : p));
    // the arc's top (upside down: its bottom), then where it comes down (up) through each row
    let top = 0; for (let i = 0; i < path.length; i++) if (g2 > 0 ? path[i][1] > path[top][1] : path[i][1] < path[top][1]) top = i;
    const rows = [], lo = g2 > 0 ? 1 : 3, hi = g2 > 0 ? H - 4 : H - 4, h0 = portal ? Math.round((path[top] || [0, cur.h])[1]) : cur.h;
    for (let h = Math.max(lo, h0 - 4); h <= Math.min(hi, h0 + 4); h++) { for (let i = top; i + 1 < path.length; i++) if (g2 > 0 ? path[i][1] >= h && path[i + 1][1] < h : path[i][1] <= h && path[i + 1][1] > h) { const x = path[i][0]; if (x > cur.b + 2 && x < W - 3) rows.push({ h, x }); break; } }
    const undo = () => { if (portal) { G.put(portal.c, portal.r, "."); if (gv > 0) rev = plats.some(P => P.s < 0); } };
    if (!rows.length) { undo(); if (fail()) continue; break; }
    // JUMPS ON THE GROUND (the same note): the ground itself is a landing now and then, when the arc reaches it
    const ground = g2 > 0 && rows.find(t => t.h === 1);
    const t = ground && R.chance(0.35) ? ground : R.pick(rows), len = R.int(imix(4, 3), imix(6, 3)) + (o.robotRoof !== false && g2 > 0 ? 1 : 0), a = Math.floor(t.x - 0.4), b = Math.min(W - 1, a + len - 1);
    const P = { a, b, h: t.h, s: g2 }; G.box(a, b, blk(P), blk(P));
    const c2 = q(withSpikes(), ps), on = c2.path.find(pt => pt[0] >= a && pt[0] <= b + 1 && Math.abs(pt[1] - t.h) < 0.06 && pt[0] > p + 1);
    if (!on) { G.box(a, b, blk(P), blk(P), t.h === 1 && g2 > 0 ? "." : "."); undo(); if (fail()) continue; break; }
    // NO WALK-OFF ONTO IT (Evgeni 2026-11-28, robot 66425: "this is a no click skip"): with no press there the robot walks off
    // the last platform and falls; if that fall lands on this one (a little lower, or hanging a little higher) the jump is
    // free and no spike can tell the two apart (they land within a column): another platform instead
    if (!portal) { const wk = q(withSpikes(), ps.slice(0, -1)).path || []; if (wk.some(pt => pt[0] >= a && pt[0] <= b + 1 && Math.abs(pt[1] - t.h) < 0.06 && pt[0] > p + 1)) {
      G.box(a, b, blk(P), blk(P), "."); undo(); if (fail()) continue; break; } }
    presses.push(ps[ps.length - 1]); plats.push(P); land = on[0]; tries = 0; gv = g2;
    // A HOP ON THE PLATFORM (Evgeni via GDLM 110 v5's judge, 2026-12-06: "robot gaps of 1.2-1.3 s with nothing to press ... 11 s
    // with one kind of obstacle"; one press per platform left ~1.2 s between presses at every tier): the platform runs on a few
    // columns with a spike on its top, and a short tap hops it before the take-off. The tap is planned: the robot's own arc
    // (replayed) picks the spike's column under it and the landing back on the platform; a walker dies on the spike. Kept only
    // when the hop lands with room to walk to the take-off. o.robotHops: the chance per standing platform (false = none).
    if (g2 > 0 && o.robotHops !== false && P.b < W - 14 && R.chance(o.robotHops ?? mix(0.55, 0.8))) {
      // the tap's window is the tier's (g126, Hellgate v7's 25 ms robot press: a tap 0.7 columns after the landing, aimed between
      // the landing and the spike, had no room on its early side): the tap comes HD columns after the landing (half the tier's
      // window at 1x, 10.386 columns a second), and the hop is kept only when the tap moved HD earlier or later still clears
      const HD = targetMsOf(o, d) / 2000 * 10.386 * 0.8;
      const ext = Math.min(W - 9, P.b + R.int(4, 5) + Math.ceil(HD)), walk = 2.1;
      if (ext > P.b + 2) { G.box(P.b + 1, ext, blk(P), blk(P)); let kept = false;
        for (const hl of [0.35, 0.6, 0.9]) {
          const tp = +(on[0] + HD + R.pick([0.15, 0.4, 0.7])).toFixed(4), tap = [tp, +(tp + hl).toFixed(4)];
          const air = (q(withSpikes(), presses.concat([tap])).path || []).filter(pt => pt[0] > tp);
          let top = -1; for (let i = 0; i < air.length && air[i][0] < ext + 1; i++) if (top < 0 || air[i][1] > air[top][1]) top = i;
          if (top < 0 || air[top][1] < t.h + 0.9) continue;
          const dn = air.findIndex((pt, i) => i > top && Math.abs(pt[1] - t.h) < 0.06); if (dn < 0 || air[dn][0] + walk > ext) continue;
          const sc = Math.floor(air[top][0]); if (sc <= Math.floor(tp) || sc >= Math.floor(air[dn][0]) || G.rows()[H - 1 - t.h][sc] !== ".") continue;
          G.put(sc, t.h, "^");
          const after = q(withSpikes(), presses.concat([tap])).path || [], walker = q(withSpikes(), presses).path || [];
          const endOf = dt => { const pp = q(withSpikes(), presses.concat([[+(tp + dt).toFixed(4), +(tp + dt + hl).toFixed(4)]])).path || []; return pp.length ? pp[pp.length - 1][0] : -1; };
          const fullEnd = after.length ? after[after.length - 1][0] : -1, wide = () => endOf(-HD) >= fullEnd - 0.5 && endOf(HD) >= fullEnd - 0.5;
          if (after.length && fullEnd >= air[dn][0] + 0.5 && !walker.some(pt => pt[0] > sc + 1 && Math.abs(pt[1] - t.h) < 0.06) && wide()) {
            hops.push(tap); P.b = ext; land = air[dn][0]; kept = true; break; }
          G.put(sc, t.h, "."); }
        if (!kept) G.box(P.b + 1, ext, blk(P), blk(P), "."); } } }
  const last = plats[plats.length - 1]; if (plats.length < 3 || gv < 0) return null;
  // the last platform would run flat over a third of the piece: try another seed (and on a long piece over 14 columns, ~1.3 s:
  // Evgeni 2026-12-02 "we have too much space"; tools/edgetail.js: 128-column pieces ended in up to 38 flat columns, 3.6 s)
  if (W - last.a > (W < 40 ? Math.max(12, W * 0.3) : 14)) return null;
  G.box(last.a, W - 1, last.h - 1, last.h - 1);   // the last one runs out to the end (the join after starts there)
  // A SPIKE ON THE LIP (Evgeni 2026-11-28: "we should make the jumps off the plantform to be more determined with a spike
  // ... happens in robot/cube sometimes"): each platform left by a jump runs a column on and carries a spike there (85%),
  // kept where the plan still clears; the take-off can't come late or walk off (hanging: a spike under its block)
  // ... and always where the robot could skip that jump and walk off onto the next platform (Evgeni 2026-11-28, seed 66425:
  // "this is a no click skip": a tap off a low platform to a lower one; walking off landed there too)
  for (let i = 0; i + 1 < plats.length; i++) { const P = plats[i], nx = plats[i + 1], roll = R.chance(0.85);
    const skip = () => i < presses.length && q(withSpikes(), presses.filter((_, k) => k !== i)).ok;
    if (P.b + 1 >= nx.a - 1 || !roll && !skip()) continue;
    const sp = P.s > 0 ? P.h : P.h; G.box(P.b + 1, P.b + 1, blk(P), blk(P)); G.put(P.b + 1, sp, P.s > 0 ? "^" : "v");
    if (!q(withSpikes(), presses).ok) { G.put(P.b + 1, sp, "."); G.put(P.b + 1, blk(P), "."); }
    // no lip spike the plan clears, and the jump still skippable: a spike on the next platform where the walker lands and
    // the plan is still in the air
    if (skip()) { const alt = q(withSpikes(), presses.filter((_, k) => k !== i)).path || [], plan = q(withSpikes(), presses).path || [];
      const land0 = alt.find(([x, y]) => x >= nx.a && x <= nx.b + 1 && Math.abs(y - nx.h) < 0.06); let done = false;
      for (let c = land0 ? Math.floor(land0[0]) : nx.b + 1; c <= Math.min(nx.b, (land0 ? Math.floor(land0[0]) : 0) + 2) && !done; c++) {
        const near = plan.filter(([x]) => Math.abs(x - (c + 0.5)) < 0.9); if (!near.length || near.some(([, y]) => Math.abs(y - nx.h) < 0.6)) continue;
        if (G.rows()[H - 1 - nx.h][c] !== ".") continue; G.put(c, nx.h, nx.s > 0 ? "^" : "v");
        if (q(withSpikes(), presses).ok && !skip()) done = true; else G.put(c, nx.h, "."); } } }
  // A CAP OVER EVERY HELD JUMP (Evgeni 2026-11-30: "the robot platforms are too easy basically free ... at both where you
  // jump from and how far"): a robot that jumps early and holds longer, or holds past the plan, rose higher and still landed
  // on the long platform -- press windows ~235 ms and release windows open (404 ms) at every tier (tools/balltime.js
  // --type my-mwzejbmf --modes robot). A hanging spike (on a block) where a hold `robotCap` ms longer than the plan flies
  // and the plan never comes within a row (110 ms on easy down to 45 on the top tier), kept where the plan still clears and
  // that longer hold now dies. Platforms are shorter up the tiers too (fewer columns to take off from early). Full holds (the boost spent, so the release is free by nature) are rarer up the tiers (robotFull).
  // (2026-12-05, Evgeni on GDLM 110's robot at 84.33 s: "this looks impossibe lol, i guess robot timtings somehow not calculated
  // well"; g117): the cap and the roof below were fixed numbers (110 -> 45 ms, 0.9 -> 0.4 columns), tighter than half the
  // tier's timing target, so they bounded take-offs to 30-80 ms player windows. Both now leave the early side `ROBOT_SIDE` of the
  // tier's target (sectiongen WINDOW_MS): normal 250 ms -> 125 ms early.
  const ROBOT_SIDE = 0.5, sideMs = ROBOT_SIDE * targetMsOf(o, d);
  if (o.robotCap !== false) { const TPC = 30 / CUBE.X, dc = (o.robotCap ?? sideMs) / 1000 * 240 / TPC;   // ms a longer hold may take, in columns
    const rowsAt = (c, r) => (G.rows()[H - 1 - r] || "")[c];
    for (let i = 0; i < presses.length; i++) { const P = plats[i]; if (!P || P.s < 0 || !plats[i + 1]) continue;
      const longer = presses.map((x, k) => k === i ? [x[0], x[1] + dc] : x);
      if (!q(withSpikes(), longer).ok === true) continue;   // a longer hold already dies
      const plan = q(withSpikes(), presses).path || [], lp = (q(withSpikes(), longer).path || []).filter(pt => pt[0] > presses[i][1] && pt[0] < plats[i + 1].b + 1);
      // cells the longer hold flies through and the plan never comes within a row of; a hanging spike there (on a block)
      const cells = [], seen = new Set();
      for (const [x, y] of lp) { const c = Math.floor(x), r = Math.floor(y + 0.5); if (seen.has(c + "," + r)) continue; seen.add(c + "," + r);
        if (plan.some(([px, py]) => Math.abs(px - (c + 0.5)) < 1.1 && Math.abs(py - r) < 1.05)) continue;
        if (c < 1 || c >= W - 1 || r < 2 || r > H - 3 || rowsAt(c, r) !== "." || rowsAt(c, r + 1) !== "." || rowsAt(c, r - 1) !== ".") continue;
        cells.push({ c, r }); }
      for (const { c, r } of cells) { G.put(c, r + 1, "#"); G.put(c, r, "v");
        if (q(withSpikes(), presses).ok && !q(withSpikes(), longer).ok) break;
        G.put(c, r + 1, "."); G.put(c, r, "."); } } }
  // A LOW ROOF BEFORE EACH TAKE-OFF (the same note: "where you jump from"): a robot that takes off early and holds longer lands
  // in the same place, so hanging spikes (on blocks) right over the robot's head on the platform up to `robotRoof` columns before the planned
  // take-off: an early jump rises into them. Kept where the plan clears.
  if (o.robotRoof !== false) { const m0 = o.robotRoof ?? sideMs / 1000 * 240 / (30 / CUBE.X);
    for (let i = 1; i < presses.length; i++) { const P = plats[i]; if (!P || P.s < 0) continue; const r = P.h + (o.roofGap ?? 1);   // not the way in (the first press right after the join)
      if (r + 1 > H - 3) continue;
      for (let c = Math.floor(presses[i][0] - 0.5 - m0) - 1; c >= Math.max(P.a, Math.floor(presses[i][0]) - 5); c--) {   // the roof ends m0 columns behind the robot's back at take-off
        const at = (cc, rr) => (G.rows()[H - 1 - rr] || "")[cc];
        if (at(c, r - 1) !== ".") break; if (at(c, r) !== "." || at(c, r + 1) !== ".") continue;
        const k = o.roofKind ?? "#"; G.put(c, r + 1, "#"); G.put(c, r, k);
        if (!q(withSpikes(), presses).ok) { G.put(c, r + 1, "."); G.put(c, r, "."); break; } } } }
  const map = withSpikes(), c = q(map, presses); if (!c.ok) return null;
  return { map, mode: "robot", presses: withHops(presses), hops: hops.length || undefined, path: c.path.filter((_, i) => i % 8 === 0), pathFrom: LC ? "replay" : undefined, reversed: plats.some(P => P.s < 0) || undefined }; }
GEN["my-mwzejbmf"] = o => { for (let k = 0; k < 8; k++) { const z = robotPlan(Object.assign({}, o, { seed: (o.seed ?? 1) + 1000 * k })); if (z) return z; }
  // a song's hits that leave no room for three platforms: the same piece off the beat (a plain floor is a failed generation)
  // (beatCols too: typebuild passes the beat in columns, and at 2x no seed fitted it -- ThroughHell v5.16's robot section came
  // out a plain floor with 0 presses for 12 s, 2026-12-01)
  if (o.beats || o.bpm || o.beatCols) for (let k = 0; k < 4; k++) { const z = robotPlan(Object.assign({}, o, { beats: undefined, bpm: undefined, beatCols: undefined, seed: (o.seed ?? 1) + 1000 * k })); if (z) return z; }
  const { W, H, G } = ctx(Object.assign({ cols: 48 }, o), 14); G.box(0, W - 1, 0, 1); return { map: G.rows(), mode: "robot", failed: true }; };
// DUAL CUBE, presses first (Evgeni 2026-11-27: "generate two sections, top and bottom, from the same clicks ... then make
// it a real asymmetric dual by removing some hazards on one side, so the path is forced by both gameplays together";
// 2026-11-28: "i wanted to start thinking about duals, that should be 'easy'"). Two cubes, one button (lib/dual.js): a dual
// portal X at the way in spawns player 2 on the roof (the dual band, 10 rows, its floor at the ground), a solo portal Z at
// the way out keeps the floor player. Both players get every press.
// ROUND 2 (Evgeni 2026-11-28 on the catalogue: "too dim, no height changes on sides. just jumps. no different obsicles.
// making their path together might be a harder task (we should aim there). but making them for now more distant. giving
// room for some variad but inconnected"): each side is its OWN cube section -- its own terrain (steps up, bumps, drops,
// pits) and its own obstacle kinds (spike, two spikes, spike pit, step up, bump, jump down over a spike) -- played by the same taps. The roof side is planned in its mirrored frame (its
// terrain hangs from the band's top: Tt[c] rows), so the page's one cube physics serves both. Per tap one side needs it,
// or both (`split`), each needing side draws its own kind (spike, two spikes, spike pit, step up, bump); a side that
// does not need the tap may drop a row on its own walk before it. The two terrains together never fill more than 5 of
// the 10 rows (`fb + ft <= 5`), so 5+ rows stay open between the players: a jump never reaches the other side.
// Knobs: split (0..1, share of one-sided taps), pits (0..1, how often a spike-like obstacle is a pit), same (0..1, a
// two-sided tap with the same kind on both sides), steps (0..1, how often a side's obstacle is a height change).
// (round 2 kept as `dualCubes`, demoted 2026-11-28: Evgeni "the whole point of duals is to reuse the other sections
// (until we start mixing), dual cubes sounds like not it"; GEN.dual below is the dual of ANY section type, o.base "cubes" = this)
// THE BAND: 300 units around the dual portal (lib/dual.js), its floor clamped at the ground; the portal sits on the floor
// player's path (rows 1-3), so the band is always rows 0-10. Always 10 rows.
// a cube run with several presses through one side's frame, for the drawn path: [[col, row], ...] (row = the cube's feet)
function cubeTrace(T, haz, presses, c0, c1) { let x = c0 * 30, y = 0, vy = 0, on = true, k = 0, n = 0; const out = [];
  const sup = () => { let t = -99; for (let c = Math.floor((x - 15) / 30); c <= Math.floor((x + 14.9) / 30); c++) t = Math.max(t, T[c] ?? -99); return t; };
  y = sup() * 30; while (x < c1 * 30 && n++ < 6000) {
    if (on && k < presses.length && x >= presses[k] * 30 - 1e-6) { vy = CUBE.J; on = false; k++; }
    else if (!on) { vy -= CUBE.g * CUBE.DTS; if (vy < -15) vy = -15; }
    x += CUBE.X; y += on ? 0 : vy * CUBE.DTS; const t = sup() * 30; if (on && t < y) on = false;
    if (!on && vy <= 0 && y <= t) { y = t; on = true; vy = 0; } if (y < -60) break;
    if (n % 4 === 0) out.push([+(x / 30).toFixed(2), +(y / 30).toFixed(2)]); }
  return out; }
const dualCubes = o => { const { R, mix, chance, W, G, style, onBeat, entry } = ctx(Object.assign({}, o, { rows: 10 }), 10), H = 10, ROOM = 5, minWin = Math.round(mix(10, 4));
  const split = o.split != null ? clamp(+o.split, 0, 1) : mix(0.45, 0.8), pitP = o.pits != null ? clamp(+o.pits, 0, 1) : mix(0.2, 0.3);
  const sameP = o.same != null ? clamp(+o.same, 0, 1) : mix(0.3, 0.15), stepP = o.steps != null ? clamp(+o.steps, 0, 1) : mix(0.5, 0.55), dropP = 0.3;
  const h0 = entry(1, 3), S = { bot: { T: Array(W + 12).fill(h0), haz: [], land: 1, spikes: [], kinds: [] }, top: { T: Array(W + 12).fill(1), haz: [], land: 1, spikes: [], kinds: [] } };
  const other = sd => sd === "bot" ? "top" : "bot", ht = v => v > -9 ? v : 0;
  const room = (sd, T2, a) => { const o2 = S[other(sd)].T; for (let c = a; c < W + 12; c++) if (ht(T2[c]) + ht(o2[c]) > ROOM) return false; return true; };
  const rowOf = (T, c) => { let v = T[c]; for (let d = 1; v <= -9 && d < 6; d++) v = T[c - d] > -9 ? T[c - d] : v; return v; };
  // one side's obstacle for a tap at p: -> {T, haz, spikes, kind, L} or null
  // a drop of a row on the side's walk before the tap (a height change that needs no press), where it has the room
  const dropOf = (sd, p) => { const s = S[sd], T2 = s.T.slice(), cur = rowOf(s.T, Math.floor(p)), lo = Math.ceil(s.land + 0.6), hi = Math.floor(p - 2.2), d = lo + Math.floor(R() * Math.max(1, hi - lo + 1));
    if (cur > 1 && d <= hi && T2[d] === cur) { for (let c = d; c < W + 12 && T2[c] === cur; c++) T2[c] = cur - 1; return T2; } return null; };
  const build = (sd, kind, p, hl, T0) => { const s = S[sd], T2 = (T0 || s.T).slice(), haz2 = s.haz.slice(), sp = [], cur = rowOf(T2, Math.floor(p));
    if (kind === "up" || kind === "bump") { if (cur + 1 > 4) return null; const arc = cubeArc(p * 30, cur * 30, cur + 1); if (!arc || arc.up == null) return null;
      // the step's face in the middle of where it can be: past the rise (up + 0.5) and before the landing (land + 0.5),
      // so an early and a late press both make it
      const a = Math.round((arc.up + arc.land + 1) / 2); if (a <= arc.up + 0.6 || a >= arc.land + 0.4) return null; const w = kind === "bump" ? R.int(1, 2) : 99;
      for (let c = a; c < Math.min(W + 12, a + w); c++) T2[c] = cur + 1; if (!room(sd, T2, a)) return null;
      return { T: T2, haz: haz2, spikes: sp, kind, L: arc.land }; }
    // a jump down: the ledge ends past the press, a spike waits where walking off would land, the jump lands beyond it
    if (kind === "down") { if (cur < 2) return null; const arc = cubeArc(p * 30, cur * 30, cur - 1); if (!arc) return null;
      const a = Math.round(p + 0.9), f = cubeFall(a * 30 + 15, cur * 30, cur - 1); if (f == null) return null; const sc = Math.round(f - 0.5);
      if (sc < a || sc > arc.land - 1.1) return null; for (let c = a; c < W + 12 && T2[c] === cur; c++) T2[c] = cur - 1;
      haz2.push(Object.assign(spikeBox(sc, cur - 1), { c: sc, row: cur - 1 })); sp.push(sc); return { T: T2, haz: haz2, spikes: sp, kind, L: arc.land }; }
    const arc = cubeArc(p * 30, cur * 30, cur); if (!arc) return null; const L = arc.land;
    if (kind === "pit") { const a = Math.ceil(p + 0.7), b = Math.floor(L - 0.7); if (b < a) return null; for (let c = a; c <= b; c++) T2[c] = -9; return { T: T2, haz: haz2, spikes: sp, kind, L, pit: [a, b] }; }
    const h1 = hl.filter(x => x > p + 1.2 && x < L - 1.2), mid = h1.length ? Math.round(h1[0] - 0.5) : Math.floor((p + L) / 2 + 0.5), two = kind === "spike2" && L - p > 3.5;
    if (kind === "spike2" && !two) return null;
    for (const c of two ? [mid - 1, mid] : [mid]) { if (T2[c] !== cur) return null; haz2.push(Object.assign(spikeBox(c, cur), { c, row: cur })); sp.push(c); }
    return { T: T2, haz: haz2, spikes: sp, kind, L }; };
  const kindsFor = sd => { const s = S[sd], cur = rowOf(s.T, Math.floor(s.land)), ks = [];
    if (R.chance(stepP)) ks.push(cur > 1 && R.chance(0.2 + 0.12 * cur) ? "down" : cur < 4 && R.chance(0.75 - 0.15 * cur) ? "up" : "bump");
    ks.push(R.chance(pitP) ? "pit" : chance(0, 0.5) ? "spike2" : "spike"); ks.push(...["spike", "pit", "bump", "up", "down", "spike2"].filter(k => !ks.includes(k))); return ks; };
  const taps = []; let next = 8, fails = 0;
  while (true) { const landMax = Math.max(S.bot.land, S.top.land), want = next + mix(0.32, 0.1) * (0.85 + R() * 0.3) / style.pace(next) * COLS_PER_SEC, p = onBeat(want, landMax + 0.8);
    if (p > W - 4) break;
    const one = R.chance(split), need = one ? [R.chance(0.5) ? "bot" : "top"] : ["bot", "top"];
    const kinds = { bot: kindsFor("bot"), top: kindsFor("top") };
    if (need.length === 2 && R.chance(sameP)) kinds.top = kinds.bot.slice();
    let done = null;
    // the kinds in their drawn order (variety first), each tried as planned (pass 0: the spike where a held button comes
    // down, no hold through), then plainly (pass 1), then without the drops (pass 2)
    const drops0 = {}; for (const sd of ["bot", "top"]) drops0[sd] = R.chance(dropP * (rowOf(S[sd].T, Math.floor(p)) - 1)) ? dropOf(sd, p) : null;   // the higher, the likelier
    for (let ia = 0; ia < 3 && !done; ia++) for (let ib = 0; ib < 3 && !done; ib++) for (const pass of [0, 1, 2]) { if (done) break;
      const drops = pass < 2 ? drops0 : { bot: null, top: null }; {
        const pick = {}; let okb = true;
        for (const sd of ["bot", "top"]) { const s = S[sd];
          const dT = drops[sd];
          if (!need.includes(sd)) { pick[sd] = dT ? { T: dT, haz: s.haz, spikes: [], kind: "drop" } : { T: s.T, haz: s.haz, spikes: [], kind: null }; continue; }
          const k = kinds[sd][sd === "bot" ? ia : ib]; if (!k) { okb = false; break; }
          const z = build(sd, k, p, pass === 1 ? [] : heldLands(dT || s.T, s.haz, s.land, p + 6), dT); if (!z) { okb = false; break; } if (dT) z.kind = "drop+" + z.kind; pick[sd] = z; }
        if (!okb) continue;
        // both sides play the tap; at least one needs it; the timing window is the two sides' together
        let good = true, e = 99, l = 99, lands = {};
        for (const sd of ["bot", "top"]) { const s = S[sd], z = pick[sd], end = Math.min(W, (z.L || p + 4) + 3);
          const r = cubeTry(z.T, z.haz, s.land, p, end); if (!r.ok || r.land == null) { good = false; break; } lands[sd] = r.land;
          const w = cubeWin(z.T, z.haz, s.land, p, end, minWin); if (!w) { good = false; break; } e = Math.min(e, w.e); l = Math.min(l, w.l); }
        if (!good || e < minWin || l < minWin) continue;
        if (!need.some(sd => !cubeTry(pick[sd].T, pick[sd].haz, S[sd].land, null, Math.min(W, pick[sd].L + 3)).ok)) continue;
        if (pass !== 1 && ["bot", "top"].every(sd => heldClears(pick[sd].T, pick[sd].haz, S[sd].land, Math.min(W, (pick[sd].L || p + 4) + 2)))) continue;
        done = { pick, lands }; } }
    if (done) { for (const sd of ["bot", "top"]) { const s = S[sd], z = done.pick[sd]; s.T = z.T; s.haz = z.haz; s.spikes.push(...z.spikes); if (z.kind) s.kinds.push(z.kind); s.land = done.lands[sd]; }
      taps.push(+p.toFixed(4)); next = Math.max(S.bot.land, S.top.land); }
    else { fails++; next = p + 2; } }
  // the way out flat on both sides (the solo portal on the floor player's path)
  for (const sd of ["bot", "top"]) { const T = S[sd].T; for (let c = W - 5; c < W + 12; c++) if (T[c] <= -9) T[c] = rowOf(T, c); }
  for (let c = 0; c < W; c++) { const b = S.bot.T[c], t = S.top.T[c];
    if (b <= -9) G.put(c, 0, "^"); else if (b > 0) G.box(c, c, 0, b - 1);
    if (t <= -9) G.put(c, H - 1, "v"); else if (t > 0) G.box(c, c, H - t, H - 1); }
  for (const c of S.bot.spikes) G.put(c, S.bot.T[c], "^"); for (const c of S.top.spikes) G.put(c, H - 1 - S.top.T[c], "v");
  G.put(1, S.bot.T[1], "X"); G.put(W - 3, S.bot.T[W - 3], "Z");
  const pb = cubeTrace(S.bot.T, [], taps, 0, W), pt = cubeTrace(S.top.T, [], taps, 0, W);
  return { map: G.rows(), mode: "cube", dual: true, presses: taps, path: pb, path2: pt.map(([c, y]) => [c, +(H - 1 - y).toFixed(2)]), dualKinds: { bot: S.bot.kinds, top: S.top.kinds }, dualFails: fails }; };
// DUAL OF ANY SECTION TYPE (Evgeni 2026-11-28: "the whole point of duals is to reuse the other sections (until we start
// mixing)"; 2026-11-27: "generate two sections, top and bottom, from the same clicks ... then make it a real asymmetric
// dual by removing some hazards on one side, so the path is forced by both gameplays together"). One of our section types
// (o.base, else drawn from DUAL_BASES) is generated at half the dual band's height with its own planned presses; the
// band's other half is the same piece turned upside down (the roof player, gravity flipped, plays it with the same
// presses). The way in: a dual portal X over a short floor-and-roof lane, where the floor player sits on the floor and
// player 2 (spawned on it, gravity flipped) rises to the roof, so the two start mirror images of each other; the way out:
// solo portals Z on the floor half's rows. make() then replays it with two real players and takes hazards off one side
// where the other side alone still forces every press (`dualThin`), so the halves differ.
// The band (lib/dual.js): 300 units for cube / ship / wave / ufo / swing, 240 ball, 270 spider, its floor at the ground.
const DUAL_BAND = { ball: 8, spider: 9 };
const DUAL_FLIP = { "^": "v", "v": "^", "/": "7", "7": "/", "\\": "r", "r": "\\", G: "N", N: "G", a: "e", e: "a", b: "f", f: "b", c: "g", g: "c", d: "h", h: "d" };
const DUAL_OK = /^[.#^v\/7\\rGNoYBEOF]*$/;   // letters that turn upside down cleanly (pads, room movers: not yet)
// ball / spider not yet: they flip between the band's floor and roof, so in a dual the two players swap halves (a
// mirrored half can't hold them; the piece must be the whole band, the same upside down); fly: no piece 4 rows high;
// my-mwz2haf0: its hanging spikes need its own roof
const DUAL_BASES = ["entrance", "opencube", "staircase", "fly", "wave", "flappy"];   // ship: "fly" (its corridor fits a half; the bar corridor my-mwz1s7po needs ~7 rows and plans for a full band)
CONCEPT.dual = "a dual of one of our sections: the piece on the floor, the same piece upside down on the roof, played by the same clicks; some hazards come off one side";
GEN.dual = o => { if (o.base === "cubes") return dualCubes(o);
  if (o.swap && !o._inner) return dualSwap(o);
  if (!o._inner && o.reset !== false && (o.cols || 48) >= DUAL_RESET_MIN && (!o.top || o.top === "same") && dualFlyBase(o)) { const z = dualReset(o); if (z) return z; }
  const R = rng(((o.seed ?? 1) * 104729 + 7) >>> 0), W = o.cols || 48;
  const pool = o.base ? [o.base] : DUAL_BASES.filter(k => GEN[k] && k !== "entrance");   // the entrance climbs once and stays up: only on request
  const cands = [];
  const first = pool[Math.floor(R() * pool.length)] || pool[0];   // "any": one type drawn, the others only if it keeps failing
  for (let k = 0; k < 12; k++) { const base = k < 8 ? first : pool[Math.floor(R() * pool.length)] || pool[0];
    const probe = GEN[base]({ cols: 8, rows: 5, seed: 1, tier: o.tier }), mode = probe.mode || "cube";
    // THE TOP PLAYER IN ANOTHER MODE (Evgeni 2026-11-28: "i can select dual only of 1 mode"; his styles 2 and 4: "different
    // mode fully synced gameplay"): o.top = a mode, or "auto" = one of the others; the roof gets a piece of that mode built
    // around the same presses (dualWrap), entered by its mode portal in the way in
    // HOLD vs TAP is the hard pair (Evgeni 2026-11-28, after GDLM 79: "any assymetircal 'hold' vs no hold is very hard";
    // "ship cube where you need to predict how many clicks and what to hold"): "auto" draws a top of the SAME kind (hold:
    // ship / wave; tap: cube / ufo) below hard, and a hold-vs-tap pair only at hard / harder; a picked top is kept
    const KIND = m => (m === "ship" || m === "wave" ? "hold" : "tap"), hardTier = /^hard/.test(String(o.tier || "")) || +o.tier >= 0.6;
    const tops0 = DUAL_TOPS.filter(m => m !== mode), same = tops0.filter(m => KIND(m) === KIND(mode));
    const tops = hardTier || !same.length ? tops0 : same, modeB = !o.top || o.top === "same" || o.top === mode ? null : o.top === "auto" ? tops[Math.floor(R() * tops.length)] : DUAL_TOPS.includes(o.top) ? o.top : null;
    if (modeB && !o._check) break;   // no physics to build the top piece in: dual cubes below
    const H = Math.min(DUAL_BAND[mode] || 10, modeB ? DUAL_BAND[modeB] || 10 : 99), div = ["ship", "swing"].includes(mode), half = Math.floor(H / 2) - (div ? 1 : 0);
    const L = modeB ? 10 : mode === "cube" || mode === "robot" ? 6 : 10;   // the way in: player 2 rises to the roof (a flipped ship floats up slower)
    // beats: the piece sits L columns in, so it gets the song's beats (or the bpm's half beats) moved L columns back;
    // its presses land on them once shifted behind the lane
    const bc = o.beatCols || (o.bpm ? COLS_PER_SEC * 60 / o.bpm : 0), dt = L / COLS_PER_SEC;
    let bb = o.beats;
    if (Array.isArray(o.beats)) bb = o.beats.map(b => typeof b === "number" ? { t: b - dt, s: 0.7 } : Object.assign({}, b, { t: b.t - dt })).filter(b => b.t >= 0);
    else if (bc) { bb = []; for (let i = 0; i * bc / 2 < W + bc; i++) { const t = i * bc / 2 / COLS_PER_SEC - dt; if (t >= 0) bb.push({ t, s: i % 8 === 0 ? 1 : i % 2 === 0 ? 0.7 : 0.35 }); } }
    let z = null; try { z = GEN[base](Object.assign({}, o, { beats: bb, bpm: undefined, beatCols: undefined, cols: W - L - 2, rows: half, entry: 1, seed: (o.seed ?? 1) + 31 * k }, base === "fly" ? { gap: k % 2 ? 3 : 4, noWiden: true } : base === "wave" ? { gap: Math.max(3, half - 1 - (k % 2)), hug: false, noWiden: true } : {})); } catch (e) { z = null; }   // a type that can't be this low; the wave's corridor (7-5 rows since 2026-11-28) is cut to the half band
    if (!z || !z.map || !z.presses || !z.presses.length || z.map.length !== half || !z.map.every(l => DUAL_OK.test(l))) continue;
    // portal gates (gateFill) inside the half only: over the whole band a stack would reach the other player too
    if (o.gates !== false) z = Object.assign({}, z, { map: gateFill(z.map) });
    if (div && z.path && z.path.some(p => p[1] > half - 0.95)) continue;   // a flight drawn above the piece's top (the planner's band is taller): it would hit the divider
    let topB = null, zp = z.presses;
    const halfB = modeB && div ? H - half - 1 : half;   // a flying floor piece under a roof of another mode: a one-row divider
    if (modeB) { const w = dualWrap(z, mode, modeB, halfB, R, o._check, H); if (!w) continue; topB = w.map.slice().reverse(); zp = w.presses; z = Object.assign({}, z, { pathB: w.path }); }
    const bot = z.map.slice().reverse();   // bot[r] = row r from the bottom
    const rows = Array.from({ length: H }, () => Array(W).fill("."));
    // the lane in: a floor as high as the piece's first column's (and its mirror on the roof)
    // (none for the wave: it dies on a block's face, the band's floor holds it); a flying piece's own ceiling is a divider
    // through the middle (ship, swing: their planners fly up to the piece's top, and the band goes on above it)
    let f0 = 0; while (f0 < half - 1 && bot[f0][0] === "#") f0++; f0 = mode === "wave" ? 0 : Math.max(1, f0);
    let f1 = f0; if (topB) { f1 = 0; while (f1 < halfB - 1 && topB[f1][0] === "#") f1++; f1 = modeB === "wave" ? 0 : Math.max(1, f1); }
    for (let c = 0; c < L; c++) { for (let r = 0; r < f0; r++) rows[r][c] = "#"; for (let r = 0; r < f1; r++) rows[H - 1 - r][c] = "#"; }
    if (div) for (let c = L; c < W; c++) for (let r = half; r < H - halfB; r++) rows[r][c] = "#";   // not over the way in (the join reads its height there)
    for (let r = 0; r < half; r++) for (let c = 0; c < bot[r].length; c++) { const ch = bot[r][c]; if (ch === ".") continue;
      rows[r][L + c] = ch; if (!topB) rows[H - 1 - r][L + c] = DUAL_FLIP[ch] || ch; }
    if (topB) { for (let r = 0; r < halfB; r++) for (let c = 0; c < topB[r].length; c++) { const ch = topB[r][c]; if (ch !== ".") rows[H - 1 - r][L + c] = DUAL_FLIP[ch] || ch; }
      rows[H - 1 - f1][L - 3] = DUAL_PORTAL[modeB]; }   // the roof player's mode portal, once it has risen to the roof
    rows[f0][1] = "X"; for (let r = 0; r < half; r++) if (rows[r][W - 1] === ".") rows[r][W - 1] = "Z";
    const sh = v => Array.isArray(v) ? v.map(q => +(q + L).toFixed(4)) : +(v + L).toFixed(4);
    const map = rows.map(l => l.join("")).reverse();
    const out = { map, mode, dual: true, dualBase: base, presses: zp.map(sh) };
    if (modeB) out.dualTop = modeB;
    if (z.path) { out.path = z.path.map(([c, y]) => [c + L, y]); out.path2 = (z.pathB || z.path).map(([c, y]) => [c + L, +(H - 1 - y).toFixed(2)]); }
    // HEIGHT THAT KEEPS MOVING (Evgeni 2026-11-28: "the height still doesnt change almost at all. they start far but then its
    // the same after 20 columns"): of up to 6 pieces the one whose height line moves most -- the widest range and the
    // shortest flat stretch (dualFlat, columns), not the first that fits (the entrance climbed once and parked on its top)
    const fl = dualFlat(z, half); out.dualFlat = fl.flat; out.dualRange = fl.range; cands.push([fl.range * 3 - fl.flat / 4, out]);
    if (cands.length >= (o.dualFirst ? 1 : 6)) break; }   // dualFirst: the old way (the first that fits), for measuring
  if (cands.length) return cands.sort((a, b) => b[0] - a[0])[0][1];
  // the top mode asked for could not be built over this piece (a wave's long holds lift a ship out of its half): the same
  // mode on both sides, saying so
  if (o.top && o.top !== "same" && o._check) { const z = GEN.dual(Object.assign({}, o, { top: "same" })); if (z) z.dualTopFailed = o.top; return z; }
  return dualCubes(o); };
// a dual piece's height line (the planner's path, else the floor under each column) -> {range in rows, flat: the longest
// run of columns it stays within half a row}
function dualFlat(z, half) { const W = z.map[0].length, bot = z.map.slice().reverse(), h = [];
  if (z.path && z.path.length) { for (const [c, y] of z.path) { const k = Math.floor(c); if (k >= 0 && k < W) h[k] = Math.min(h[k] ?? 99, y); } }
  else for (let c = 0; c < W; c++) { let f = 0; while (f < half && "#/\\".includes(bot[f][c])) f++; h[c] = f; }
  const v = h.map((x, i) => x ?? h[i - 1] ?? 0); let flat = 0, run = 0, a = v[0];
  for (const x of v) { if (Math.abs(x - a) <= 0.5) run++; else { a = x; run = 1; } flat = Math.max(flat, run); }
  return { range: Math.max(...v) - Math.min(...v), flat }; }
// DUAL STYLE 5, INTERTWINED (Evgeni 2026-11-28: "same mode, gameplay interwined ( might swap top and bottom initial
// players )"; "if paths intertwine in a dual its a 'bonus' effect, and an increase in diffiulty"): two mirrored pieces with
// a gravity portal pair between them. GD flips the other player the opposite way (lib/dual.js), so the floor player flies
// up to the roof and the roof player falls to the floor: their paths cross, and each plays the other's half after it.
function dualSwap(o) { const W = o.cols || 48, W1 = Math.max(16, Math.floor(W * 0.45));
  const a = GEN.dual(Object.assign({}, o, { _inner: true, cols: W1, top: "same" }));
  // no swap (a ship's divider has no way across, or the halves don't fit): the whole-width piece, unswapped, saying so
  const whole = () => { const z = GEN.dual(Object.assign({}, o, { _inner: true, swap: 0, top: "same" })); if (z) z.dualSwapFailed = 1; return z; };
  if (!a || !a.dualBase || ["ship", "swing"].includes(a.mode)) return whole();
  const b = GEN.dual(Object.assign({}, o, { _inner: true, cols: W - W1, top: "same", base: a.dualBase, seed: (o.seed ?? 1) + 977 }));
  if (!b || !b.dualBase) return whole();
  const H = a.map.length; if (b.map.length !== H) return whole();
  const A = a.map.map(l => l.slice(0, -1)), B = b.map.map(l => l.replace("X", "."));
  // the swap column: the floor under the floor player's last step, a G portal on it, and its mirror (N) on the roof
  let f = 0; while (f < H / 2 - 1 && A[H - 1 - f][A[0].length - 1] === "#") f++;
  const col = Array.from({ length: H }, (_, i) => { const r = H - 1 - i; return r < f || r > H - 1 - f ? "#" : r === f ? "G" : r === H - 1 - f ? "N" : "."; });
  const map = A.map((l, i) => l + col[i] + B[i]), dx = A[0].length + 1;
  const sh = v => Array.isArray(v) ? v.map(q => +(q + dx).toFixed(4)) : +(v + dx).toFixed(4), shp = p => (p || []).map(([c, y]) => [c + dx, y]);
  return { map, mode: a.mode, dual: true, dualBase: a.dualBase, dualSwap: 1, presses: a.presses.concat(b.presses.map(sh)),
    path: (a.path || []).concat(shp(b.path2)), path2: (a.path2 || []).concat(shp(b.path)) }; }
// RESET SPOTS (Evgeni 2026-11-29: "the point of some duals (anything that flies) is that usually we need to reset both sides on
// ground/roof, to create the full symmetry. otherwise if they are not aligned sometimes its just impossible"): a long flying
// dual (ship / wave / ufo, DUAL_RESET_MIN+ columns) is two pieces with a press-free lane between them, where both players
// settle on the band's floor and roof, so the second half starts mirrored again whatever the first left. The lane is the
// second piece's own way in (its dual portal taken out). o.reset === false = one piece.
const DUAL_RESET_MIN = 40, DUAL_FLYM = { ship: 1, wave: 1, ufo: 1 };
function dualFlyBase(o) { const bs = o.base ? [o.base] : null; if (!bs) return true;
  try { const p = GEN[bs[0]]({ cols: 8, rows: 5, seed: 1, tier: o.tier }); return !!(p && DUAL_FLYM[p.mode]); } catch (e) { return false; } }
function dualReset(o) { const W = o.cols || 48, W1 = Math.floor(W / 2);
  const a = GEN.dual(Object.assign({}, o, { _inner: true, cols: W1 + 1, top: "same" }));   // +1: its last column (the solo portal) is cut
  if (!a || !a.dualBase || !DUAL_FLYM[a.mode] || a.dualTop) return null;
  // the second half's presses were planned from its own start: where the joined replay dies (a tick of phase can tip a tight
  // ship leg), another seed for it, up to 4; none clears -> null (the caller makes one whole piece)
  for (let k = 0; k < 4; k++) {
    const b = GEN.dual(Object.assign({}, o, { _inner: true, cols: W - W1, top: "same", base: a.dualBase, seed: (o.seed ?? 1) + 613 + 97 * k }));
    if (!b || b.mode !== a.mode || b.map.length !== a.map.length) continue;
    const A = a.map.map(l => l.slice(0, -1)), B = b.map.map(l => l.replace("X", "."));
    const map = A.map((l, i) => l + B[i]), dx = A[0].length;
    const sh = v => Array.isArray(v) ? v.map(q => +(q + dx).toFixed(4)) : +(v + dx).toFixed(4), shp = p => (p || []).map(([c, y]) => [c + dx, y]);
    const z = { map, mode: a.mode, dual: true, dualBase: a.dualBase, dualReset: [dx, dx + 10], presses: a.presses.concat(b.presses.map(sh)),
      path: (a.path || []).concat(shp(b.path)), path2: (a.path2 || []).concat(shp(b.path2)) };
    if (!o._check) return z;
    let r = null; try { r = o._check(Object.assign({ key: "dual" }, z)); } catch (e) { r = null; }
    if (r && r.ok) return z; }
  return null; }
// The roof piece in another mode, built around the floor piece's presses (dual styles 2 and 4). chk(z) = the real physics
// (layoutcheck planCheck in node, the page's replayer): {ok, path, dieCol, dieRow}.
//  - a cube's taps become holds while it is in the air (the same jump for the cube; a flyer on the roof gets real legs);
//  - the roof mode plays those presses over an open half -> its path; a flyer gets a corridor of blocks around it, a cube
//    spikes on the floor under its jumps; whatever its replay dies on is taken out again (up to 24 times).
// tools/orbmatrix.js works(mode, thing), where it loads (node); the catalogue page has no orbmatrix.js: there an orb or pad
// counts as working (the only caller asks about the cube, where every one works) -- tests/sectiongen_page.js
const orbWorks = (mode, thing) => { try { return require("./orbmatrix.js").works(mode, thing); } catch (e) { return true; } };
const DUAL_TOPS = ["cube", "ship", "wave", "ufo"], DUAL_PORTAL = { cube: "C", ship: "H", wave: "A", ufo: "U" };
function dualWrap(z, modeA, modeB, half, R, chk, H) { const W = z.map[0].length, fly = modeB !== "cube";
  const run = q => { try { return chk(q) || { ok: false }; } catch (e) { return { ok: false }; } };
  const g = Array.from({ length: half }, () => Array(W).fill("."));   // g[r] = row r from the bottom
  if (modeB !== "wave") for (let c = 0; c < W; c++) g[0][c] = "#";
  let presses = z.presses.slice();
  const zb = () => ({ key: "wrap", mode: modeB, map: g.map(l => l.join("")).reverse(), presses });
  const low = q => q.path && q.path.length && !q.path.some(([, y]) => y > half - 1.15);   // stays in its half
  // a cube's longest holds (released before it lands) -> scaled down until the roof flyer stays in its half
  let lens = null; const a = run(Object.assign({ key: "wrap" }, z)), PA = a.path || [];
  // the floor player's top per column: the roof piece keeps out of it (row r of the roof piece is band row H-1-r)
  const topA = []; for (const [c, y] of PA) for (const k of [Math.floor(c - 0.5), Math.floor(c), Math.floor(c + 0.5)]) if (k >= 0 && k < W) topA[k] = Math.max(topA[k] ?? 0, y + 1);
  const freeOfA = (r, c) => !((topA[c] ?? 0) > H - 1 - r - 0.3);
  if (modeA === "cube" && fly) { const P = PA;
    if (a.ok && P.length > 4) lens = presses.map((p, i) => { if (Array.isArray(p)) return 0;
        const nx = i + 1 < presses.length ? [].concat(presses[i + 1])[0] : W; let e = nx;
        for (let j = 1; j + 2 < P.length; j++) if (P[j][0] > p + 0.4 && Math.abs(P[j + 1][1] - P[j][1]) < 0.01 && Math.abs(P[j + 2][1] - P[j][1]) < 0.01) { e = P[j][0]; break; }
        return Math.max(0, Math.min(e, nx) - p - 0.35) * (0.5 + 0.5 * R()); }); }
  let open = null;
  for (const k of lens ? [1, 0.6, 0.35, 0.2, 0] : [0]) { const ps = lens ? z.presses.map((p, i) => lens[i] * k > 0.25 ? [p, +(p + lens[i] * k).toFixed(3)] : p) : z.presses.slice();
    presses = ps; const q = run(zb()); if (!low(q)) continue;
    if (lens && k && !run(Object.assign({ key: "wrap" }, z, { presses: ps })).ok) continue;
    open = q; break; }
  if (!open) { if (typeof process !== "undefined" && process.env && process.env.DW) console.log("dualWrap: no presses keep", modeB, "in its half"); return null; }
  const P = open.path;
  const lo = [], hi = []; for (const [c, y] of P) for (const k of [Math.floor(c - 0.5), Math.floor(c), Math.floor(c + 0.5)]) if (k >= 0 && k < W) { lo[k] = Math.min(lo[k] ?? 99, y); hi[k] = Math.max(hi[k] ?? -99, y + 1); }
  const f = modeB === "wave" ? 0 : 1;
  if (fly) { for (let c = 2; c < W; c++) { if (lo[c] == null) continue;
      for (let r = f; r < half; r++) if ((r + 1 < lo[c] - 1 || r > hi[c] + 1) && freeOfA(r, c)) g[r][c] = "#"; }
    // spikes on the corridor's walls where the path passes close: something to read on the roof (the replay below takes
    // out any it hits)
    for (let c = 3; c < W - 1; c++) { if (lo[c] == null || R() > 0.45) continue;
      for (let r = f; r < half; r++) if (g[r][c] === "." && freeOfA(r, c)) {
        const below = r === 0 ? modeB === "wave" : g[r - 1][c] === "#", above = r + 1 < half && g[r + 1][c] === "#";
        if (below && r + 0.8 < lo[c] && lo[c] - r < 1.6 && g[r][c - 1] !== "^") { g[r][c] = "^"; break; }
        if (above && r + 0.2 > hi[c] && r - hi[c] < 0.6 && g[r][c - 1] !== "v") { g[r][c] = "v"; break; } } } }
  else { let runN = 0; for (let c = 2; c < W - 1; c++) { const air = [c - 1, c, c + 1].every(k => (lo[k] ?? 0) >= 1.25) && (lo[c] ?? 0) >= 1.5;
      if (air && runN < 2 && R() < 0.85 && freeOfA(1, c)) { g[1][c] = "^"; runN++; } else runN = 0; } }
  let c0 = null;
  for (let t = 0; t < 24; t++) { c0 = run(zb()); if (c0.ok) break; if (c0.dieCol == null) return null;
    let best = null; for (let r = f; r < half; r++) for (let c = Math.max(0, Math.floor(c0.dieCol) - 2); c <= Math.min(W - 1, Math.floor(c0.dieCol) + 2); c++)
      if (g[r][c] !== ".") { const d = Math.abs(c + 0.5 - c0.dieCol) + Math.abs(r + 0.5 - (c0.dieRow ?? r)) * 0.7; if (!best || d < best[0]) best = [d, r, c]; }
    if (!best) return null; g[best[1]][best[2]] = "."; }
  if (!c0 || !c0.ok) return null;
  return { map: g.map(l => l.join("")).reverse(), presses, path: c0.path || P }; }
const KEYS = Object.keys(GEN);
// THE PLANNED PATH FOR THE TAP TYPES (the board thread, 2026-11-27, on Evgeni's "can we draw the path? now we dont need to
// solve it right?"): fly, wave and flappy return `path` from their own planner; the cube, ball and spider types return
// only presses, so their path is traced here from the map and the presses in the page's physics: [column of the
// player's centre, its bottom row] every 8 ticks, as the others sample it. Blocks (# and the slope tiles as blocks), the
// gravity portals G / N, the orbs Y / B / E; hazards are not looked at (the plan misses them by construction) and the
// band movers L / P change nothing the path shows. The trace stops where the player would hit a block's side or fall
// out. Not the solver: a check against the real sim is in tests/sectiongen.js ("path").
function tracePath(z) { const map = z.map, H = map.length, W = map[0].length, mode = z.mode;
  // the ball's and the spider's band: its floor and roof hold them like blocks (lib/physics.js BAND: 8 / 9 rows; the join's
  // portal sets it 3 rows under the entry, a mover L / P 4 rows under itself)
  const BR = { ball: 8, spider: 9 }[mode]; let bLo = null;
  const cell = (c, r) => c < 0 || c >= W || r < 0 || r >= H ? "." : map[H - 1 - r][c];
  const solid = (c, r) => r < 0 || ("#:/\\7r".includes(cell(c, r)) && cell(c, r) !== ".") || (bLo != null && (r === bLo - 1 || r === bLo + BR));   // r < 0: the ground
  const orbs = [], portals = []; for (let c = 0; c < W; c++) for (let r = 0; r < H; r++) { const ch = cell(c, r);
    if ("YBEOF".includes(ch)) orbs.push({ c, r, ch, used: false }); else if (ch === "G" || ch === "N" || (BR && (ch === "L" || ch === "P"))) portals.push({ c, r, ch, done: false }); }
  const TPC = 30 / CUBE.X, taps = new Set((z.presses || []).map(q => Math.round((Array.isArray(q) ? q[0] : q) * TPC)));
  const gAcc = mode === "cube" ? CUBE.g : 0.958199 * 0.6;
  let x = 0, g = 1, vy = 0, on = true, y = 15; { let r = 0; while (r < H && !solid(0, r)) r++; if (r >= H) r = 0; while (r < H && solid(0, r)) r++; y = r * 30 + 15; if (BR) bLo = Math.max(0, r - 3); }   // on the lowest block at the start
  const span = () => [Math.floor((x - 14.9) / 30), Math.floor((x + 14.9) / 30)];
  const out = []; let ref = null;
  for (let t = 0; t < W * TPC + 2; t++) { let still = false;
    if (taps.has(t)) { const orb = orbs.find(o => !o.used && Math.abs(o.c * 30 + 15 - x) < 33 && Math.abs(o.r * 30 + 15 - y) < 33);
      if (orb) { orb.used = true; on = false;
        // (the ball and the spider take an orb's launch x 0.7: lib/physics.js "ball and spider take a ring's launch x 0.7")
        const k7 = BR ? 0.7 : 1;
        if (orb.ch === "Y") vy = g * CUBE.J * k7; else if (orb.ch === "O") vy = g * CUBE.J * 1.38 * k7; else if (orb.ch === "F") vy = -g * 15; else if (orb.ch === "B") { vy = g * CUBE.J * 0.8; g = -g; vy *= BR ? 0.35 : 0.5; /* rolls: the flip halves it, then x 0.7 */ } else { g = -g; vy = g * CUBE.J; } }
      else if (on && mode === "cube") { vy = g * CUBE.J; on = false; still = true; }
      else if (on && mode === "ball") { g = -g; vy = -g * 3.354; on = false; }   // towards the new side
      else if (on && mode === "spider") { const [a, b] = span(); let r = Math.floor((y - 15) / 30) + (g > 0 ? 1 : -1), hit = null;   // to the first surface the other way
        for (; r >= -1 && r < H; r += g > 0 ? 1 : -1) { /* r -1: the ground itself, a teleport down onto bare ground */ let s = false; for (let c = a; c <= b; c++) if (solid(c, r)) s = true; if (s) { hit = r; break; } }
        if (hit != null) { g = -g; y = g > 0 ? (hit + 1) * 30 + 15 : hit * 30 - 15; vy = 0; } } }
    if (!on) { vy -= g * gAcc * CUBE.DTS; if (Math.abs(vy) > 15) vy = 15 * Math.sign(vy); }
    x += CUBE.X; if (!still && !on) y += vy * CUBE.DTS;
    // (only while the player is in the portal's column: a stacked gate's copies further up or down are not touched later on)
    for (const p of portals) if (!p.done && x / 30 >= p.c - 0.41 && x / 30 <= p.c + 1.4 && Math.abs(p.r * 30 + 15 - y) < 60) { p.done = true;
      if (p.ch === "L" || p.ch === "P") { bLo = Math.max(0, p.r - 4); continue; }
      const ng = p.ch === "G" ? -1 : 1; if (ng !== g) { g = ng; vy *= 0.5; on = false; } }
    // support under the feet (over the head upside down): land on it falling, walk off it when it ends
    const [a, b] = span(); let sup = null; const feet = y - g * 15;
    for (let c = a; c <= b; c++) for (let r = g > 0 ? -1 : 0; r < H; r++) if (solid(c, r)) { const top = g > 0 ? (r + 1) * 30 : r * 30;   // r -1: the ground
      if (g > 0 ? top <= feet + 10 && top >= feet - 0.01 : top >= feet - 10 && top <= feet + 0.01) sup = sup == null ? top : g > 0 ? Math.max(sup, top) : Math.min(sup, top); }
    // (rising into a block's top corner with the feet under 10 below its top lands on it too, as in the real sim)
    if (sup != null && (on || vy * g <= 0 || (sup - feet) * g > 0.01)) { y = sup + g * 15; vy = 0; on = true;
      // GD's jump snap (cubeTry's snapStep, here on the map): a block a stair step from the last one moves x by up to 1
      if (mode === "cube") { const f = y - g * 15, rr = g > 0 ? f / 30 - 1 : f / 30, on2 = [];
        for (let c = Math.ceil((x - 45) / 30); c <= Math.floor((x + 15) / 30); c++) if (Number.isInteger(Math.round(rr)) && solid(c, Math.round(rr))) on2.push(c);
        on2.sort((p, q) => Math.floor((q * 30 + 15) / 100) - Math.floor((p * 30 + 15) / 100) || q - p);
        for (const c of on2) { const cx = c * 30 + 15, r0 = Math.round(rr);
          if (ref && (ref.c !== c || ref.r !== r0)) { const P = SNAP1, ddx = cx - (ref.c * 30 + 15), ddy = (r0 - ref.r) * 30 * g, mx = P.max;
            if ((Math.abs(ddx - P.side) <= mx && Math.abs(ddy - 30) <= mx) || (Math.abs(ddx - P.far) <= mx && Math.abs(ddy + 30) <= mx) || (Math.abs(ddx - P.near) <= mx && Math.abs(ddy - 60) <= mx)) {
              const tx = cx + ref.d; x = Math.abs(tx - x) > mx ? x + Math.sign(tx - x) * mx : tx; } }
          ref = { c, r: r0, d: x - cx }; } } }
    else if (on) on = false;
    // a block's side or a head hit: the run ends there
    let bump = false; for (let c = a; c <= b; c++) for (let r = Math.floor((y - 14) / 30); r <= Math.floor((y + 14) / 30); r++) if (solid(c, r)) bump = true;
    if (t % 8 === 0) out.push([+(x / 30).toFixed(2), +(y / 30 - 0.5).toFixed(2)]);
    if (bump || y < -60 || y > H * 30 + 60) break; }
  return out; }
// NOT HELD THROUGH (gencheck 2026-11-28: entrance 75%, closecube 88%, opencube 50%, staircase 38% of pieces cleared with the
// button held all the way): when holding clears a cube piece, a spike goes where the held cube comes down (a low point of
// its replay on a surface) under a planned jump (the plan's replay is a row or more above there), the first such spot
// that keeps the plan clearing; one is enough, holding dies there. r.forced = [[col, row, char, what it stops]].
// The same for a planned tap that can be left out (gencheck "unforced"): the run without it gets the spike or the low block.
// PADS: a planned jump made by a yellow pad (J) where the cube takes off instead of a tap; up to `amount` of the taps
// (0..1, each tried once, kept only when the whole plan still clears and the pad is needed: without it the run dies)
// THE TIMING KNOB (see make(): "EVERY CLICK'S WINDOW TO ITS TARGET"). Target windows in ms by tier, gradual (genstudy
// cycle 2's medians were 250-400 easy, 140-300 harder and the same at insane): the knob is the same for every type.
const WINDOW_MS = { easy: 300, normal: 250, hard: 200, harder: 160, insane: 125, extreme: 100 };
// THE KNOB CHECKED AS A PLAYER PLAYS IT (2026-12-05, g112): the knob measures a side with the other presses fixed, a player
// re-plans the presses after a late or early one (lib/difficulty.js, tools/winspread.js). On opencube seed 5 a nudge that
// widened a press's fixed-presses side cut its player window 217 -> 63 ms. So after tuning, every press's player window is
// measured again (node only); a press that came out worse AND under 0.6 x the piece's median and 0.75 x the target is left untuned (with its
// neighbours, whose nudges may be what hurt it) and the piece tuned again, at most 3 rounds.
// ONE PIECE MEASURED AGAIN AND AGAIN (2026-12-22: 70% of a hard wave's generation): the passes measure the same piece with one
// hazard more or moved, so the windows measured before are carried over wherever the change cannot reach them (lib/incsolve.js
// influence + carryWindows: the same numbers, tests/piecewindows.js); the last few worlds are kept. Flying modes only: a ground piece is measured faster than it is compared. GDLM_PIECEWIN=0 = off
const PIECE_WORLDS = [];
function pieceActions(key, z) {
  const { GD } = require("./io.js"); Object.assign(GD, require("../lib/difficulty.js")); const L = require("./balltime.js").asLevel(key, z);
  if (ENV.GDLM_PIECEWIN !== "0" && /^(wave|ship|swing|ufo)$/.test(z.mode || "")) { const INC = require("../lib/incsolve.js").incsolve; let best = null;
    for (const W of PIECE_WORLDS) { if (W.key !== key || Math.abs(W.w.objects.length - L.w.objects.length) > 12) continue; const d = INC.diffObjects(W.w.objects, L.w.objects), n = d.removed.length + d.added.length;
      if (!best || n < best.n) best = { W, d, n }; if (!n) break; }
    if (best && best.n <= 24) INC.carryWindows(best.W.w, L.w, best.n ? INC.influence(best.W.w, L.w, best.d, best.W.h, L.h) : { none: true }, best.d);
    PIECE_WORLDS.unshift({ key, w: L.w, h: L.h }); if (PIECE_WORLDS.length > 6) PIECE_WORLDS.pop(); }
  return GD.difficulty(L.w, { events: L.ev }, { raw: true, route: false }).actions; }
// (a robot's letting go is timed as its press is, and v2 prices it so: without it a saw put in "beside the path" took a Normal robot's
// release from 400 to 83 ms, 40% of a whole level's difficulty in one spot, and no pass saw it; 2026-12-24, g277)
// (under Hard only: from Hard up tight releases are the tier's; pressesOnly = one number a press, for a pass that counts them against z.presses)
const timed = (z, pressesOnly) => a => (a.type !== "release" || (z.mode === "robot" && !pressesOnly && z.asKnob < 0.7 - 1e-9)) && a.mode === z.mode;
function playerWins(key, z, pressesOnly) { if (typeof window !== "undefined" || typeof require !== "function") return null;
  try { return pieceActions(key, z).filter(timed(z, pressesOnly)).map(a => Math.round(a.ms)); } catch (e) { return null; } }
// the player's side of each tap in ticks (early = press - first tick that works, late = last tick - press; later presses
// re-planned, lib/difficulty.js), in press order; null in the page or when it fails
// does the piece z2 take one of its presses' player windows (pw0 = them before) under its own and TIGHT_TIER x the tier's target?
function cutsWindow(key, z2, pw0, targetMs) { if (!pw0 || !(targetMs > 0)) return false;
  const pw = playerWins(key, z2); return !!pw && pw.length === pw0.length && pw.some((ms, j) => ms < Math.min(pw0[j], TIGHT_TIER * targetMs) - 8); }
function playerSides(key, z) { if (typeof window !== "undefined" || typeof require !== "function") return null;
  try { return pieceActions(key, z).filter(a => a.type !== "release" && a.mode === z.mode).map(a => ({ e: a.tick - a.lo, l: a.hi - a.tick, ms: Math.round(a.ms), open: !!a.open })); } catch (e) { return null; } }
function tuneWindows(key, r, LC, targetMs, speed = 1) {
  if (!r.presses || !r.presses.length || !/^(cube|ball|robot|spider)$/.test(r.mode || "") || r.dual) return;
  tuneRounds(key, r, LC, targetMs, speed);
  try { loosePass(key, r, LC, targetMs, speed); } catch (e) { if (ENV.KNOBDBG) console.error("loose pass", e.message); }
  try { tightPass(key, r, LC, targetMs, speed); } catch (e) { if (ENV.KNOBDBG) console.error("tight pass", e.message); } }
// FREE PRESSES THE KNOB DID NOT SEE (Evgeni 2026-12-05 on GDLM 110: "some ball cliks are very hard some are free, and spider i
// think most are free", "idk if the solver just jumps very late"; g111 / g103 / g107): the knob measures a side with the other
// presses FIXED, so a ball flip pressed late looked bounded (the next fixed press then came at the wrong place and died) while a
// player, who just presses the next one later too, had 200 ms of free room there (tools/winspread.js: ball harder 10 of 28
// presses over 1.6 x the target). Here each tap's PLAYER window (playerSides) over LOOSE x the target gets a hazard on the side
// that is open: candidate cells along the run pressed that much off (on the surface it rolls or lands on, as boundBy), each
// kept only when the plan still clears, that press's player window comes into 0.6-1.3 x the target and no other press's player
// window drops under its own or 0.75 x the target. ~50 ms a measure, a few dozen a piece.
const LOOSE_KNOB = 1.5, LOOSE_REL = 1.5;
// TIGHT PRESSES THE KNOB LEFT (2026-12-05, g117: Evgeni on GDLM 110's robot at 84.33 s, "this looks impossibe lol"; tools/winspread.js
// robot normal: one press in every piece at 40-100 ms against a 220 ms median): a press whose PLAYER window is an outlier
// (under TIGHT_REL x the piece's median and TIGHT_TIER x the target, tools/winspread.js's rule) is pressed just past each edge
// (presses after it fixed) and the hazard that kills there is moved away from that run (offsets) or taken out, the first try
// that keeps the plan clearing, widens that press's player window and leaves every press still needed (no skip) and no other
// press tighter. The generator's own hazards stay where they do their job; only the one boxing that press in moves.
// NO LONG STRETCH WITHOUT A HAZARD NEAR (2026-12-05, Evgeni on GDLM 110 v3 at 64.17 s and 74.40 s, the ends of the ufo and the
// ship: "too long without hazards in the end of the section"; g118, tools/hazgap.js): along the planned path, a stretch over
// HG_EDGE s at the piece's start or end, or over HG_GAP s inside, with no spike / saw within 2.5 blocks of the player gets one:
// a spike on a floor / roof the path passes 1.5-2.5 rows off, else a small saw in the air 1.5-2 rows off, every ~0.5 s of the
// stretch, each kept only when the plan still clears. A threat beside the path, never on it: the plan is unchanged.
// NOR A WINDOW CUT (2026-12-09, the click-by-click difficulty study: a small saw "beside" a walk-off orb took its press 213 -> 50 ms,
// the one press v2 priced at 4x the rest of the piece): a hazard is kept only when no press's player window drops under its own and
// TIGHT_TIER x the tier's target (node; the page keeps the old way).
const HG_EDGE = 0.6, HG_GAP = 1.2;
// THE GRACE ZONE (g177, 2026-12-15): every transition gives 0.5 s of grace (tools/transitions.js: a player who lets go, holds or
// taps right after a mode / size change lives 0.5 s). The passes that add hazards after the plan (unhold's slide blockers,
// hazFill, hazGaps) put them exactly where a held or let-go run goes, so they skip the piece's first ~0.55 s (the way in from the
// join) and the ~0.55 s after each size portal (I / S) inside it. true = column c is in such a zone.
function graceZone(r, speed) {
  const W = r.map[0].length, H = r.map.length, sp = +speed || +r.speed || 1, G = r.mode === "wave" ? waveRoom(sp) : Math.ceil(0.55 * COLS_PER_SEC * sp) + 1, at = [0];
  for (let c = 0; c < W; c++) for (let i = 0; i < H; i++) if (r.map[i][c] === "I" || r.map[i][c] === "S") { at.push(c); break; }
  return c => at.some(pc => c >= pc - 1 && c <= pc + (pc === 0 && r.mode === "wave" && r.roomIn || G)); }
function hazGaps(key, r, LC2, speed = 1, targetMs = null) {
  const HG = require("./hazgap.js"), q = z => { const log = console.log; console.log = () => {}; try { return LC2.planCheck(Object.assign({ key }, z), { every: 1 }); } finally { console.log = log; } };
  const cps = COLS_PER_SEC * speed, H = r.map.length, W = r.map[0].length; let c0 = q(r); if (!c0.ok || !c0.path) return;
  const at = (m, c, y) => c < 0 || c >= W || y < 0 || y >= H ? "#" : m[H - 1 - y][c], sol = ch => "#/\\7".includes(ch);
  const GZ = graceZone(r, speed); let added = 0; const pw0 = targetMs ? playerWins(key, r) : null, cuts = z => cutsWindow(key, z, pw0, targetMs);
  for (let round = 0; round < 8; round++) { const pth = c0.path.filter(p => p[0] >= 0 && p[0] <= W), g = HG.gaps(r.map, pth, { cps }); if (!g) break;
    // the stretches to fill, as column spans
    const spans = []; if (g.head > HG_EDGE) spans.push([1.5, g.head * cps - 1]); if (g.tail > HG_EDGE) spans.push([W - g.tail * cps + 1, W - 1.5]);
    if (g.longest > HG_GAP) spans.push([g.at + 2, g.at + g.longest * cps - 2]); if (!spans.length) break;
    let placed = false;
    for (const [a, b] of spans) { const mid = (a + b) / 2, xs = pth.filter(p => p[0] >= a && p[0] <= b).sort((p1, p2) => Math.abs(p1[0] - mid) - Math.abs(p2[0] - mid));
      for (const [x, y] of xs.filter((_, i) => i % 6 === 0).slice(0, 12)) { const c = Math.floor(x), cands = []; if (GZ(c)) continue;
        for (const dy of [-2, 2, -3, 3]) { const yy = Math.round(y + dy - 0.5); if (at(r.map, c, yy) !== ".") continue;
          if (pth.some(([px, py]) => Math.abs(px - (c + 0.5)) < 1.2 && Math.abs(py - (yy + 0.5)) < 1.4)) continue;   // clear of the path
          if (sol(at(r.map, c, yy - 1))) cands.push([yy, "^"]); else if (sol(at(r.map, c, yy + 1))) cands.push([yy, "v"]);
          else if (![-1, 0, 1].some(dc => [-1, 0, 1].some(dr => at(r.map, c + dc, yy + dr) !== "."))) cands.push([yy, "q"]); }
        for (const [yy, ch] of cands) { const m = r.map.slice(), li = H - 1 - yy; m[li] = m[li].slice(0, c) + ch + m[li].slice(c + 1);
          if ((r.mode === "ship" || r.mode === "wave") && ch !== "q" && shipEdgeCells(m).some(([a, b]) => a === c && b === yy)) continue;   // never on a ship's cliff edge (g122)
          const c2 = q(Object.assign({}, r, { map: m })); if (!c2.ok) continue;
          if (cuts(Object.assign({}, r, { map: m }))) continue;
          r.map = m; c0 = c2; added++; placed = true; break; }
        if (placed) break; }
      if (placed) break; }
    if (!placed) break; }
  if (added) { r.hazGaps = added; if (c0.path) r.path = c0.path; } }
const STAIR_EDGE = +(ENV.GDLM_STAIREDGE ?? 1);
const TIGHT_REL = 0.6, TIGHT_TIER = 0.75, MOUNTED = "^vijmn";   // hazards that stand on / hang under a block
const MOUNTED_ON = +(ENV.GDLM_MOUNTED ?? 1) !== 0;   // GDLM_MOUNTED=0: mounted spikes may move up / down again (before PR 607)
// the solid cells joined to (c, y), or null past `max` cells (a platform, not a blocker)
function blob(map, c, y, max = 4) { const H = map.length, W = map[0].length, out = [], seen = new Set([c + "," + y]), st = [[c, y]];
  while (st.length) { const [x, yy] = st.pop(); out.push([x, yy]); if (out.length > max) return null;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = yy + dy, k = nx + "," + ny;
      if (nx < 0 || nx >= W || ny < 0 || ny >= H || seen.has(k) || map[H - 1 - ny][nx] !== "#") continue; seen.add(k); st.push([nx, ny]); } }
  return out; }
function tightPass(key, r, LC, targetMs, speed = 1) {
  let S = playerSides(key, r); if (!S || S.length !== r.presses.length) return;
  const q = (z, o) => { const log = console.log; console.log = () => {}; try { return LC.planCheck(Object.assign({ key }, z), o || {}); } finally { console.log = log; } };
  const tick = CUBE.X * speed / 30, H = r.map.length, W = r.map[0].length, HZ = "^vijmnqsoj";
  const med = () => { const a = S.map(x => x.ms).sort((x, y) => x - y); return a[a.length >> 1]; };
  const st = p => Array.isArray(p) ? p[0] : p, shift = (p, dx) => Array.isArray(p) ? [p[0] + dx, p[1]] : p + dx;
  const skips = (z, i) => [i - 1, i, i + 1].some(k => k >= 0 && k < z.presses.length && q(Object.assign({}, z, { presses: z.presses.filter((_, j) => j !== k) })).ok);
  const tuned = r.tuned ? r.tuned.slice() : []; let fixed = 0;
  for (let round = 0; round < 6; round++) { const m = med();
    const i = S.map((x, k) => k).filter(k => !S[k].open && S[k].ms < TIGHT_REL * m && S[k].ms < TIGHT_TIER * targetMs).sort((a, b) => S[a].ms - S[b].ms)[0];
    if (i == null) break; const s = S[i], skip0 = skips(r, i); let best = null; const plan = q(r, { every: 1 }).path || [];
    for (const sg of s.e <= s.l ? [-1, 1] : [1, -1]) { const n = sg < 0 ? s.e : s.l;
      const run = q(Object.assign({}, r, { presses: r.presses.map((p, k) => k === i ? shift(p, sg * (n + 2) * tick) : p) }), { every: 1 });
      if (run.ok || !run.path || !run.path.length) continue; const [dx0, dy0] = run.path[run.path.length - 1];
      const cand = []; for (let c = Math.floor(dx0) - 1; c <= Math.floor(dx0) + 2; c++) for (let y = Math.floor(dy0) - 2; y <= Math.floor(dy0) + 2; y++) {
        if (c < 1 || c >= W - 1 || y < 0 || y >= H) continue; const ch = r.map[H - 1 - y][c];
        if (HZ.includes(ch)) cand.push({ c, y, ch, d: Math.hypot(c + 0.5 - dx0, y + 0.5 - dy0) });
        else if (ch === "#") { const cells = blob(r.map, c, y); if (cells && !cells.some(([bc, by]) => plan.some(([px, py]) => px > bc - 0.45 && px < bc + 1.45 && py > by - 0.55 && py < by + 1.55)))
          cand.push({ c, y, ch, cells, d: Math.hypot(c + 0.5 - dx0, y + 0.5 - dy0) }); } }   // a small free block (a blocker, a roof) the plan never touches: out, never off the grid
      cand.sort((a, b) => a.d - b.d); const seenB = new Set();
      for (const { c, y, ch, cells } of cand.slice(0, 4)) { const k0 = c + "," + y, o0 = (r.offsets || {})[k0] || [0, 0];
        if (cells) { const kb = cells.map(x => x.join(",")).sort().join(";"); if (seenB.has(kb)) continue; seenB.add(kb); }
        // a spike standing on a block or hanging under one keeps its base: no move up / down (two +8 rounds once pushed a hanging
        // spike 16 into its block, GDLM 110 v9 block 852.7 "floating spike") and at most 12 sideways in all, so it stays over its cell
        const mounted = MOUNTED_ON && MOUNTED.includes(ch), tries = (cells ? [null] : [[-sg * 6, 0], [-sg * 12, 0], [0, (dy0 > y + 0.5 ? -1 : 1) * 8], [-sg * 12, (dy0 > y + 0.5 ? -1 : 1) * 8], null])
          .filter(t => !t || !mounted || (t[1] === 0 && Math.abs(o0[0] + t[0]) <= 12));
        for (const t of tries) { let map = r.map, o = r.offsets || {};
          if (t) o = Object.assign({}, o, { [k0]: [o0[0] + t[0], o0[1] + t[1]] });
          else { map = map.slice(); o = Object.assign({}, o); for (const [cc, yy] of cells || [[c, y]]) { const li = H - 1 - yy; map[li] = map[li].slice(0, cc) + "." + map[li].slice(cc + 1); delete o[cc + "," + yy];
            if (!cells) continue; const hz = [[cc, yy - 1], [cc, yy + 1]];   // a spike the block held goes with it
            for (const [hc, hy] of hz) if (hy >= 0 && hy < H && HZ.includes(map[H - 1 - hy][hc])) { const l2 = H - 1 - hy; map[l2] = map[l2].slice(0, hc) + "." + map[l2].slice(hc + 1); } } }
          const z2 = Object.assign({}, r, { map, offsets: o }); if (!q(z2).ok) { if (ENV.KNOBDBG > 1) console.error("  t", k0, t, "plan dies"); continue; } if (!skip0 && skips(z2, i)) { if (ENV.KNOBDBG > 1) console.error("  t", k0, t, "skip"); continue; }
          const S2 = playerSides(key, z2); if (ENV.KNOBDBG > 1) console.error("  t", k0, t, S2 && S2[i].ms); if (!S2 || S2.length !== S.length || S2[i].ms < s.ms + 25) continue;
          if (S2.some((x, j) => j !== i && x.ms < Math.min(S[j].ms, TIGHT_TIER * targetMs) - 8)) continue;
          if (!best || S2[i].ms > best.S2[i].ms) best = { map, o, S2, k: k0 + (t ? " moved " + t.join(",") : " out") };
          break; }
        if (best && best.S2[i].ms >= TIGHT_TIER * targetMs) break; }
      if (best && best.S2[i].ms >= TIGHT_TIER * targetMs) break; }
    if (ENV.KNOBDBG) console.error("tight", i, s.ms, "->", best && best.S2[i].ms, best && best.k);
    if (!best) { S[i] = Object.assign({}, S[i], { open: true }); continue; }   // (nothing helps: leave it, try the next)
    r.map = best.map; r.offsets = best.o; S = best.S2; fixed++; tuned.push([+st(r.presses[i]).toFixed(2), "tight", best.k, 0, s.ms, S[i].ms]); }
  if (fixed) { r.tuned = tuned; const c = q(r); if (c.path) r.path = c.path; } }
function loosePass(key, r, LC, targetMs, speed = 1) {
  if (!r.presses || !r.presses.every(p => !Array.isArray(p))) return;
  let S = playerSides(key, r); if (!S || S.length !== r.presses.length) return;
  const q = (z, o) => { const log = console.log; console.log = () => {}; try { return LC.planCheck(Object.assign({ key }, z), o || {}); } finally { console.log = log; } };
  const msT = 1000 / 240, TT = Math.round(targetMs / msT), half = TT >> 1, tick = CUBE.X * speed / 30, H = r.map.length, W = r.map[0].length;
  const at = (map, c, y) => c < 0 || c >= W || y < 0 || y >= H ? "#" : map[H - 1 - y][c];
  const tuned = r.tuned ? r.tuned.slice() : [];
  // (2026-12-05, g119, Evgeni on GDLM 110's spider at 46.32 s: "some clicks are clearly harder than the previous ones ... the
  // previous ones are free": a 304 ms press beside a 163 ms median was under 1.5 x the 200 ms target, so it was left. A press is
  // loose over LOOSE_KNOB x the target OR over LOOSE_REL x its piece's median, never under the target itself)
  const medMs = (() => { const a = S.map(x => x.ms).sort((x, y) => x - y); return a[a.length >> 1]; })(), looseAt = Math.max(targetMs, Math.min(LOOSE_KNOB * targetMs, LOOSE_REL * medMs));
  for (let i = 0; i < r.presses.length; i++) { const s0 = S[i]; if ((s0.e + s0.l) * msT <= looseAt) continue;
    for (const sg of s0.l >= s0.e ? [1, -1] : [-1, 1]) { const s = S[i], n = sg > 0 ? s.l : s.e, oth = sg > 0 ? s.e : s.l;
      if ((s.e + s.l) * msT <= looseAt || n <= half + 2) continue;
      const ps = r.presses.slice(); ps[i] = r.presses[i] + sg * Math.max(half + 2, n - 2) * tick;   // as far off as the player can press
      // (g119: the piece's FIRST press pressed early happens in the join before it, its LAST press pressed late in the one after:
      // off the piece's own map, so the run never saw it and nothing bounded it -- his 46.32 s spider press was the section's
      // first. Pressed at the piece's very edge instead, and hazards may go in its edge columns)
      const edge = (i === 0 && sg < 0) || (i === r.presses.length - 1 && sg > 0);
      if (i === 0 && sg < 0) ps[i] = Math.max(ps[i], 0.15); if (i === r.presses.length - 1 && sg > 0) ps[i] = Math.min(ps[i], W - 1.2);
      // (g119: pressed early, a player HOLDS to the press's own moment, as lib/difficulty.js measures it: a ball / spider held
      // through a landing flips the moment it lands, so the early side of a flip planned just after a landing is free, and
      // a tap off path -- a press in the air that does nothing -- never showed where that held flip goes)
      if (sg < 0 && /^(cube|ball|spider)$/.test(r.mode || "")) ps[i] = [ps[i], r.presses[i] + tick];
      const plan = q(r, { every: 1 }).path || [], off = q(Object.assign({}, r, { presses: ps }), { every: 1 }).path || [];
      const near = (x, y) => plan.some(([px, py]) => Math.abs(px - x) < 0.35 && Math.abs(py - y) < 0.35);
      const nx = r.presses[i + 1] != null ? r.presses[i + 1] : W - 2, from = Math.min(r.presses[i], [].concat(ps[i])[0]) - 0.5;
      const seen = new Set(); let best = null;
      for (const [x, y] of off) { if (x < from || x > nx + 1 || near(x, y)) continue;
        const c = Math.floor(x), row = Math.floor(y); if (c < (edge ? 0 : 2) || c > W - (edge ? 1 : 3)) continue;
        // in the air (a ball that rolls off an edge late and is caught by the next flip): a small saw on that fall, clear of the
        // plan's own path by a row and of every solid around it
        const air = !plan.some(([px, py]) => Math.abs(px - x) < 1.1 && Math.abs(py - y) < 1.1) && ![-1, 0, 1].some(dc => [-1, 0, 1].some(dr => /[#\/7r\\^v]/.test(at(r.map, c + dc, row + dr)))) ? "q" : null;
        for (const [cr, ch] of [[row, at(r.map, c, row - 1) === "#" ? "^" : at(r.map, c, row + 1) === "#" ? "v" : air], [row - 1, at(r.map, c, row - 2) === "#" ? "^" : null], [row + 1, at(r.map, c, row + 2) === "#" ? "v" : null]]) {
          if (!ch || at(r.map, c, cr) !== "." || seen.has(c + "," + cr)) continue; seen.add(c + "," + cr);
          const map = r.map.slice(), li = H - 1 - cr; map[li] = map[li].slice(0, c) + ch + map[li].slice(c + 1);
          for (const dx of [0, -6, 6, -12, 12, -15, 15]) { const o = dx ? Object.assign({}, r.offsets || {}, { [c + "," + cr]: [dx, 0] }) : (r.offsets || {});
            const z2 = Object.assign({}, r, { map, offsets: o }); if (!q(z2).ok) { if (ENV.KNOBDBG > 1) console.error("  cand", c, cr, ch, dx, "plan dies"); continue; }
            const S2 = playerSides(key, z2); if (!S2 || S2.length !== S.length) continue;
            if (ENV.KNOBDBG > 1) console.error("  cand", c, cr, ch, dx, "player", S2[i].e, S2[i].l, S2.map(x => x.ms).join(" "));
            // (the side closed keeps at least 0.6 of half the target: a 5-tick late side is a press you may never be late on)
            const t2 = S2[i].e + S2[i].l, n2 = sg > 0 ? S2[i].l : S2[i].e, o2 = sg > 0 ? S2[i].e : S2[i].l;
            if (t2 < 0.7 * TT || n2 >= n || n2 < 0.6 * half || o2 < Math.min(oth, 0.6 * half)) continue;
            if (S2.some((x2, j) => j !== i && x2.ms < Math.min(S[j].ms, 0.75 * targetMs) - 8)) continue;
            const sc = Math.abs(t2 - TT); if (!best || sc < best.sc) best = { sc, map, o, k: c + "," + cr + ch + (dx ? (dx > 0 ? "+" : "") + dx : ""), S2, t2 };
            if (sc <= 0.15 * TT) break; }
          if ((best && best.sc <= 0.15 * TT) || seen.size > 20) break; }
        if ((best && best.sc <= 0.15 * TT) || seen.size > 20) break; }
      if (ENV.KNOBDBG) console.error("loose", i, sg, "player", s.e, s.l, "->", best && best.S2[i].e, best && best.S2[i].l, best && best.k);
      if (best) { r.map = best.map; r.offsets = best.o; S = best.S2; tuned.push([+r.presses[i].toFixed(2), sg < 0 ? "early" : "late", "loose " + best.k, 0, n, sg > 0 ? S[i].l : S[i].e]); } } }
  if (tuned.length !== (r.tuned || []).length) { r.tuned = tuned; const c = q(r); if (c.path) r.path = c.path; } }
function tuneRounds(key, r, LC, targetMs, speed = 1) {
  const map0 = r.map, off0 = r.offsets, path0 = r.path, pw = playerWins(key, r, true), skip = new Set();
  for (let round = 0; round < 3; round++) {
    tuneOnce(key, r, LC, targetMs, speed, skip);
    if (!pw || !r.tuned || pw.length !== r.presses.length) return;
    const pw2 = playerWins(key, r, true); if (!pw2 || pw2.length !== pw.length) return;
    const srt = pw2.slice().sort((a, b) => a - b), m = srt[srt.length >> 1];
    const bad = pw2.map((ms, i) => i).filter(i => pw2[i] < pw[i] - 8 && pw2[i] < 0.6 * m && pw2[i] < 0.75 * targetMs && !skip.has(i));   // (tools/winspread.js's outlier rule: a press tightened TO the tier's target in a loose piece is the knob's job, not a regression)
    if (ENV.KNOBDBG) console.error("player", pw.join(" "), "->", pw2.join(" "), "bad", bad.join(","));
    if (!bad.length) return;
    for (const i of bad) for (const j of [i - 1, i, i + 1]) skip.add(j);
    r.map = map0; r.offsets = off0; r.path = path0; delete r.tuned; delete r.knobMin; } }
function tuneOnce(key, r, LC, targetMs, speed = 1, skip = new Set()) {
  if (!r.presses || !r.presses.length || !/^(cube|ball|robot|spider)$/.test(r.mode || "") || r.dual) return;
  const q = z => { const log = console.log; console.log = () => {}; try { return LC.planCheck(Object.assign({ key }, z), {}); } finally { console.log = log; } };
  const TPC = 30 / (CUBE.X * speed), tick = 1 / TPC, msT = 1000 / 240, half = Math.max(6, Math.round(targetMs / msT / 2)), floor = Math.max(5, Math.round(half * 0.6));
  const H = r.map.length, W = r.map[0].length, at = (c, y) => c < 0 || c >= W || y < 0 || y >= H ? "#" : r.map[H - 1 - y][c];
  const offs = Object.assign({}, r.offsets || {}), tuned = [];
  const clears = (ps, o) => !!ps && !!q(Object.assign({}, r, { presses: ps, offsets: o })).ok;
  // EDGES: a tap is one edge; a robot / spider hold [press, release] is two, each tuned on its own (Evgeni 2026-12-02 on GDLM
  // 101's robot at 30.07 s: "bit too easy to just hold, need to block some timings": holds were never tuned at all)
  const E = []; r.presses.forEach((p, i) => { if (Array.isArray(p)) E.push({ i, j: 0 }, { i, j: 1 }); else E.push({ i, j: -1 }); });
  const val = e => e.j < 0 ? r.presses[e.i] : r.presses[e.i][e.j];
  // a cube tap moved early is HELD to its own release, as a player does (and as lib/difficulty.js measures a window): held
  // through a landing it jumps there anyway, so a staircase tap could read "tight" here and be free in play (Evgeni
  // 2026-12-02 on layout lab 10's strairpath: "some clicks have timings some completely free"; GENERATOR_ISSUES g065)
  const shifted = (e, d) => { const ps = r.presses.slice(); if (e.j < 0) { ps[e.i] = d < 0 && r.mode === "cube" ? [r.presses[e.i] + d * tick, r.presses[e.i] + tick] : r.presses[e.i] + d * tick; return ps; }
    const h = r.presses[e.i].slice(); h[e.j] += d * tick; if (h[1] - h[0] < tick) return null;
    const pv = r.presses[e.i - 1], nx = r.presses[e.i + 1], end = p => Array.isArray(p) ? p[1] : p, st = p => Array.isArray(p) ? p[0] : p;
    if ((pv != null && h[0] <= end(pv) + tick) || (nx != null && h[1] >= st(nx) - tick)) return null; ps[e.i] = h; return ps; };
  // ticks a side stays clear (sign -1 early, +1 late), up to cap
  const side = (i, sg, o, cap) => { let lo = 0, hi = cap + 1; if (clears(shifted(i, sg * hi), o)) return hi;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (clears(shifted(i, sg * m), o)) lo = m; else hi = m; } return lo; };
  // what bounds a side: the cells near where the run shifted one tick past that side dies
  const bounders = (i, sg, n) => { const c = q(Object.assign({}, r, { presses: shifted(i, sg * (n + 1)), offsets: offs }));
    if (c.ok || c.dieCol == null) return []; const out = [];
    for (let x = Math.floor(c.dieCol) - 1; x <= Math.ceil(c.dieCol) + 1; x++) for (let y = Math.floor(c.dieRow) - 1; y <= Math.ceil(c.dieRow) + 1; y++)
      if (/[\^vijmnoqs]/.test(at(x, y)) && x > 1 && x < W - 2) out.push([x, y, Math.hypot(x + 0.5 - c.dieCol, y + 0.5 - c.dieRow)]);
    return out.sort((a, b) => a[2] - b[2]).slice(0, 3); };
  // a spike stays on what holds it: the cells under (or over, hanging) the span it covers once moved
  const holds = (x, y, dx) => { const ch = at(x, y); if (!"^vijmn".includes(ch)) return true; const dy = "^im".includes(ch) ? -1 : 1, k = dx > 0 ? x + 1 : x - 1;
    return Math.abs(dx) <= 6 || at(k, y + dy) === "#"; };
  // THE WHOLE WINDOW, NOT ONE SIDE AT A TIME (Evgeni 2026-12-05 on GDLM 110 / 105: "those cube jumps into tight corridors
  // with saw are a bit too hard compared to other timings ... very hard to aim a timing 'into' something ... its common in
  // ball"; GENERATOR_ISSUES g112): a jump that has to land INTO a tight spot is bounded on both sides by where it lands, so
  // each side alone looked near its floor and the press as a whole came out far under the rest of its piece (tools/winspread.js:
  // up to 21% of a type's presses under 0.6 x their piece's median). Now each side's range follows the other side: the whole
  // window must reach minTot (60% of the piece's median window, at least 60% of the tier's target, at most the target), so a
  // side under that is widened first, and a loose side is tightened only down to what the other side leaves (the knob used
  // to tighten a loose late side to 12 ticks beside a 5-tick early side: a 71 ms press in a 158 ms piece).
  const TT = 2 * half, tot = E.map(e => side(e, -1, offs, half * 3) + side(e, 1, offs, half * 3)).sort((p, q) => p - q), M = tot[tot.length >> 1] || TT;
  const minTot = Math.round(Math.min(TT, Math.max(0.6 * TT, 0.6 * M)));
  r.knobMin = minTot;
  for (const i of E) for (const sg of [-1, 1]) { if (skip.has(i.i)) continue;
    const o = side(i, -sg, offs, half * 3), n = side(i, sg, offs, half * 3);
    // this side's range: enough for the whole window to reach minTot (a side alone at most 1.4 x half), and no looser than
    // the tier's target leaves beside the other side
    // (the other side counted at most half + 1: looser than that, it is tightened in its turn. A side tightened aims at 0.8 -
    // 1.3 x what the whole window leaves it, never under the old per-side floor less 2 ticks)
    const oE = Math.min(o, half + 1), want0 = Math.max(5, Math.min(Math.round(half * 1.4), minTot - oE)), hiT = Math.max(half + 1, Math.round(1.3 * (TT - oE)));
    const tight0 = n > hiS0(), hiS = tight0 ? hiT : Math.max(half + 1, TT - oE), want = tight0 ? Math.max(floor - 2, Math.round(0.8 * (minTot - oE))) : want0;
    function hiS0() { return Math.max(half + 1, Math.round(1.3 * (TT - Math.min(o, half + 1)))); }
    if (ENV.KNOBDBG) console.error("side", val(i), sg, n, "other", o, "want", want, "hi", hiS);
    if (n >= want && n <= hiS) continue;
    const tighten = n > hiS, cand = bounders(i, sg, Math.min(n, half * 3)); let best = null;
    for (const [x, y] of cand) { if (best && best.m >= want && best.m <= hiS) break;
      // saws (o, q, s: nothing holds them) may also move up or down, a spike only along what holds it
      const saw = /[oqs]/.test(at(x, y)), moves = [];
      for (const dir of [-1, 1]) moves.push([3, 6, 9, 12, 15].map(mag => [dir * mag, 0]));
      if (saw && !tighten) for (const dir of [-1, 1]) moves.push([3, 6, 9, 12].map(mag => [0, dir * mag]));
      for (const line of moves) for (const [dx, dy] of line) { const k = x + "," + y, o0 = offs[k] || [0, 0], nx = o0[0] + dx, ny = (o0[1] || 0) + dy;
        if (Math.abs(nx) > 15 || Math.abs(ny) > 12 || !holds(x, y, nx)) break;
        const oo = Object.assign({}, offs, { [k]: [nx, ny] }); if (!clears(r.presses, oo)) break;   // further this way only gets worse
        const m = side(i, sg, oo, half * 3), good = tighten ? m <= n - 1 && m >= want : m > n; if (!good) { if (tighten && m < want) break; continue; }
        if (side(i, -sg, oo, o) < o) break;   // the other side keeps what it had
        const mid = Math.max(want, Math.min(hiS, half)), sc = Math.abs(m - mid) + (Math.abs(dx) + Math.abs(dy)) * 0.05; if (!best || sc < best.sc) best = { sc, o: oo, k, dx: nx, dy: ny, m };
        if (m >= want && m <= hiS) break; } }
    if (best) { Object.assign(offs, best.o); tuned.push([+val(i).toFixed(2), sg < 0 ? "early" : "late", best.k, best.dy ? [best.dx, best.dy] : best.dx, n, best.m]); if (best.m >= want && best.m <= hiS) continue; }
    // NOTHING BOUNDS IT (Evgeni 2026-12-02 on GDLM 101's ball at 14.78-21.73 s: "click too free, fake timing as it jumps so
    // late"; GENERATOR_ISSUES g053): the run pressed past the target lands or rolls where the planned run never goes, with no
    // hazard to move. A spike goes there (on the surface it meets), the nearest such cell to where the two runs part first,
    // kept when the plan still clears and that side's window comes down to the target (never under what the whole window needs)
    if (tighten) { const add = boundBy(i, sg, hiS, want, o, floor); if (ENV.KNOBDBG) console.error("bound", val(i), sg, n, best && best.m, add); if (add) tuned.push([+val(i).toFixed(2), sg < 0 ? "early" : "late", "add " + add.k, 0, n, add.m]); } }
  function boundBy(i, sg, half, floor, oth = floor, floor0 = floor) {
    const plan = (q(Object.assign({}, r, { offsets: offs }), { every: 1 }).path || []), off = q(Object.assign({}, r, { presses: shifted(i, sg * (half + 2)), offsets: offs }), { every: 1 });
    if (ENV.KNOBDBG) console.error(" off", off.ok, off.dieCol, (off.path || []).length, "plan", plan.length, "from", val(i));
    if (!off.path) return null; const near = (x, y, d = 0.35) => plan.some(([px, py]) => Math.abs(px - x) < d && Math.abs(py - y) < d);
    const seen = new Set();
    for (const [x, y] of off.path) { if (x < val(i) - 0.5 || near(x, y)) continue;
      const c = Math.floor(x), row = Math.floor(y); if (c < 2 || c > W - 3) continue;
      // a cube's early run that is never on a surface away from the plan (a held jump from the step before, landing where the
      // planned one does): a small saw in the air on its arc, a cell clear of the plan's own path
      const air = r.mode === "cube" && !near(x, y, 1.1) && ![-1, 0, 1].some(dc => [-1, 0, 1].some(dr => /[#\/7r\\]/.test(at(c + dc, row + dr)))) ? "q" : null;
      for (const [cr, ch] of [[row, at(c, row - 1) === "#" ? "^" : at(c, row + 1) === "#" ? "v" : air], [row - 1, at(c, row - 2) === "#" ? "^" : null], [row + 1, at(c, row + 2) === "#" ? "v" : null]]) {
        if (!ch || at(c, cr) !== "." || seen.has(c + "," + cr)) continue; seen.add(c + "," + cr);
        const map = r.map.slice(), li = H - 1 - cr; map[li] = map[li].slice(0, c) + ch + map[li].slice(c + 1);
        // off the grid by up to half a block, as the knob nudges hazards (a whole cell is ~23 ticks: too coarse alone)
        for (const dx of [0, -6, 6, -12, 12, -15, 15]) { const o = dx ? Object.assign({}, offs, { [c + "," + cr]: [dx, 0] }) : offs;
          const z2 = Object.assign({}, r, { map, offsets: o }), ok = ps => !!q(Object.assign({}, z2, { presses: ps })).ok;
          if (!ok(r.presses)) continue;
          let lo = 0, hi = half * 3 + 1; if (!ok(shifted(i, sg * hi))) { while (hi - lo > 1) { const m = (lo + hi) >> 1; if (ok(shifted(i, sg * m))) lo = m; else hi = m; } } else lo = hi;
          if (ENV.KNOBDBG) console.error("  try", c, cr, ch, dx, "side", lo);
          if (lo > half + 1) break;   // nudging it more only frees the plan (half: this side's upper bound here)
          // (the other side keeps what the whole window needs beside this one: a spike added for a loose late side once left the
          // early side 5 ticks, a 71 ms press in a 158 ms piece)
          if (lo >= Math.max(5, floor) && ok(shifted(i, -sg * Math.min(oth, Math.max(minTot - lo, floor0 - 2))))) { r.map = map; if (dx) Object.assign(offs, { [c + "," + cr]: [dx, 0] }); return { k: c + "," + cr + ch + (dx ? (dx > 0 ? "+" : "") + dx : ""), m: lo }; } }
        if (seen.size > 24) return null; } }
    return null; }
  if (tuned.length) { r.offsets = offs; r.tuned = tuned; const c = q(r); if (c.path) r.path = c.path; } }
function withPads(key, r, LC, amount, seed) { const Rp = rng(((seed) * 7907 + 13) >>> 0), H = r.map.length, W = r.map[0].length;
  const q = (z, o) => { const log = console.log; console.log = () => {}; try { return LC.planCheck(Object.assign({ key }, z), o); } finally { console.log = log; } };
  let path = q(r, { every: 2 }).path, n = 0;
  for (let i = 0; i < r.presses.length; i++) { const c = r.presses[i]; if (Array.isArray(c) || c < 3 || c > W - 6 || Rp() > amount * 0.6) continue;
    const pt = path.find(p => p[0] >= c); if (!pt || Math.abs(pt[1] - Math.round(pt[1])) > 0.1) continue;
    const row = Math.round(pt[1]), cell = Math.floor(c + 0.2), li = H - 1 - row; if (li < 0 || r.map[li][cell] !== ".") continue;
    const m = r.map.slice(); m[li] = m[li].slice(0, cell) + "J" + m[li].slice(cell + 1);
    const ps = r.presses.filter((_, k) => k !== i), z = Object.assign({}, r, { map: m, presses: ps });
    const zc = q(z, { every: 2 }); if (!zc.ok || q(Object.assign({}, r, { presses: ps }), {}).ok) continue;
    // the pad's launch stays inside the map (genstudy cycle 3, pads 0.5: 35 of 72 cube pieces flew over the map's top: gencheck "offmap")
    if (zc.path && zc.path.some(([, y]) => y > H - 0.4)) continue;
    r.map = m; r.presses = ps; i--; n++; path = zc.path || q(r, { every: 2 }).path; }
  if (n) { const c = q(r, {}); if (c.path) r.path = c.path; r.pads = n; } }
// ORBS (extras, Evgeni 2026-11-29: "too fast is good ... more features or constraints"): a yellow orb just past the top of
// a planned jump, its tap added there. Kept only when the plan still clears (the next ground jump may then go: the orb
// carries over what it was for), the run stays on the map, the orb sits in the open (no block beside it) and leaving its
// tap out dies (a needed orb, not a free one)
function withOrbs(key, r, LC, amount, seed) { const Rp = rng(((seed) * 6271 + 29) >>> 0), H = r.map.length, W = r.map[0].length;
  const q = (z, o) => { const log = console.log; console.log = () => {}; try { return LC.planCheck(Object.assign({ key }, z), o); } finally { console.log = log; } };
  const at = (m, c, row) => row < 0 || row >= H || c < 0 || c >= W ? "#" : m[H - 1 - row][c], dbg = ENV.ORBDBG;
  let path = q(r, { every: 1 }).path, n = 0, lastOrb = -99;
  for (let i = 0; i < r.presses.length; i++) { const c0 = r.presses[i]; if (Array.isArray(c0) || c0 < 2 || c0 > W - 8 || c0 - lastOrb < 5 || Rp() > amount * 0.6) continue;
    const nx = r.presses.slice(i + 1).find(p => !Array.isArray(p)); if (nx == null) continue;
    // the orb's jump carries over the next ground jump: it is dropped, and the orb sits where its arc lands the run back on
    // the old route (presses first: every later press stays where it was). Tried along the arc, after its top first
    const arc = (path || []).filter(p => p[0] > c0 + 0.5 && p[0] < nx); if (arc.length < 3) continue;
    let pk = 0; for (let k = 1; k < arc.length; k++) if (arc[k][1] > arc[pk][1]) pk = k;
    const tries = arc.slice(pk).concat(arc.slice(0, pk).reverse()).filter(p => p[1] >= 1 && p[1] <= H - 4);
    const rest = r.presses.slice(i + 1), j = rest.indexOf(nx), seen = new Set(); let won = null, why = "";
    for (const pt of tries) { const cell = Math.floor(pt[0]), row = Math.round(pt[1]), key2 = cell + "," + row; if (seen.has(key2) || cell > W - 6) continue; seen.add(key2);
      // in the open: the cell and its sides empty, no hazard touching it (a block under or over it is fine)
      let open = [-1, 0, 1].every(dc => at(r.map, cell + dc, row) === ".");
      for (let dc = -1; dc <= 1; dc++) for (const dr of [-1, 1]) if (/[\^vio]/.test(at(r.map, cell + dc, row + dr))) open = false;
      if (!open) { why = "closed"; continue; }
      const m = r.map.slice(); m[H - 1 - row] = m[H - 1 - row].slice(0, cell) + "Y" + m[H - 1 - row].slice(cell + 1);
      const tap = +(cell + 0.5).toFixed(2), after = rest.filter((_, k) => k !== j), ps = r.presses.slice(0, i + 1).concat([tap], after);
      const z = Object.assign({}, r, { map: m, presses: ps }), zc = q(z, { every: 1 });
      if (!zc.ok) { why = "dies " + zc.dieCol; continue; } if (zc.path && zc.path.some(([, y]) => y > H - 0.4)) { why = "offmap"; continue; }
      if (q(Object.assign({}, z, { presses: ps.filter(p => p !== tap) }), {}).ok) { why = "free"; continue; }   // the orb's tap is needed
      won = { ps, m, zc, tap }; break; }
    if (!won) { if (dbg) console.error("orb after", c0, "none:", why); continue; }
    r.map = won.m; r.presses = won.ps; path = won.zc.path || q(r, { every: 1 }).path; n++; lastOrb = won.tap; i++; }
  if (n) { const c = q(r, {}); if (c.path) r.path = c.path; r.orbs = n; } }
// ORB CLICKS (Evgeni 2026-12-02: "the no orb play is really felt"; "any click could be orb, or a click in the air for some
// kind of orb"; "we can start with yellow and then blue"). Every generator, after its plan clears: some of its clicks become
// orb clicks. Two moves, each kept only when the plan still clears, the run stays on the map, the orb sits in the open, and
// the orb is NEEDED:
//   swap  -- an orb where the player is at a planned press (the press stays): needed = the same presses with no orb die;
//   air   -- an orb on the path between two presses and a tap there (a hold is split round it): needed = leaving that tap
//            out dies. The next tap may go (the orb carries what it was for), the later presses stay where they were.
// opts.orbs = how many orb clicks per 10 columns (typebuild sets it by tier); kinds by mode from tools/orbmatrix.js.
const ORB_KINDS = { Y: "yellow orb", O: "red orb", B: "blue orb" };
// orbs per mode (Evgeni 2026-12-02 on the orb lab's ufo: "this orb does nothing. in the ufo orbs work in order to - not do the
// full ufo jump, maybe red or spider orb, or blue that reverses. ... yellow orbs just in the way dont do much as thats the ufo
// jump away pretty much"): an orb must change the move, not repeat the mode's own tap. In the ufo a yellow orb IS a ufo tap,
// so it becomes a red one (a bigger throw); blue (gravity) stays. A spider orb has no map letter yet.
const ORB_MENU = { ufo: k => k === "Y" ? "O" : k };
// GRAVITY PAIRS IN HOLD MODES (Evgeni 2026-12-03: "For harder and higher we would want some kind of gravity play almost every
// section and as difficulty increases more changes of those until they are must in long insane+ sections; in normal very
// minimal gravity"; g075, tools/gravplay.js TARGET): a ship's stretch flown upside down between a gravity portal wall (G) and
// a normal one (N). The plan is kept by turning the held state over between them (upside down a hold dives, so the old
// releases become the holds there), then replayed in the real physics; a pair is kept when the plan still clears, stays in
// the map and leaves the piece as it did. A blue orb alone can't do this (it threw the cube into the sky: a flip needs a way
// back), so the pair is planned as one move. want = changes per 10 s / 2 pairs. r.gravPairs = [{g0, g1}].
const GRAV_PLANNED = new Set(["fly", "shipmoves", "wave", "flappy", "my-mwz1s7po", "smoothswing", "smoothship"]);   // generators that plan their gravity pairs in the flight, gravPairs skipped for them (the wave: its own pair in wavePlan, at extreme only -- "reverse wave only for extreme")
const GRAV_RATE = { easy: 0, normal: 0.4, hard: 0.8, harder: 2.6, insane: 3.4, extreme: 4.4 };   // a pair is 2 changes; the part of a pair left over is a chance (a 6 s piece: normal 12%, hard 25%, harder 80%, insane 1 + 5%, extreme 1 + 36%)
function gravPairs(key, r, LC, rate, seed) { const H = r.map.length, W = r.map[0].length; if (ENV.GRAVDBG) console.error("grav in", key, rate, r.mode, r.presses && r.presses.every(Array.isArray));
  if (!rate || !r.presses || !r.presses.length || !r.presses.every(Array.isArray) || (r.mode !== "ship" && r.mode !== "wave")) return 0;   // hold modes: ship, wave (upside down a hold goes down in both)
  if (r.map.some(l => /[GN]/.test(l))) return 0;   // the piece flips by itself already
  const Rp = rng(((seed) * 7919 + 13) >>> 0), secs = W / COLS_PER_SEC / (+r.speed || 1), exp = rate * secs / 10 / 2, want = Math.floor(exp) + (Rp() < exp - Math.floor(exp) ? 1 : 0);
  const q = z => { const log = console.log; console.log = () => {}; try { return LC.planCheck(Object.assign({ key }, z), { every: 2 }); } catch (e) { return { ok: false }; } finally { console.log = log; } };
  let cur = q(r); if (ENV.GRAVDBG) console.error("grav start", key, want, cur.ok); if (!cur.ok || !cur.path) return 0;
  const tail = p => p.filter(x => x[0] > W - 2 && x[0] <= W), tail0 = tail(cur.path), sameExit = p => { const t = tail(p);
    return t.length >= tail0.length - 1 && tail0.every(a => { const b = t.find(x => Math.abs(x[0] - a[0]) < 0.3); return b && Math.abs(b[1] - a[1]) < 0.5; }); };
  // the held state as runs, turned over in [a, b): holds outside kept, inside the gaps between holds become holds
  const flip = (ps, a, b) => { const out = []; let t = a;
    for (const [s0, s1] of ps) { if (s1 <= a || s0 >= b) { out.push([s0, s1]); continue; }
      if (s0 < a) out.push([s0, a]); if (Math.max(s0, a) > t) out.push([t, Math.max(s0, a)]); t = Math.min(s1, b); if (s1 > b) out.push([b, s1]); }
    if (t < b) out.push([t, b]); return out.filter(([x, y]) => y - x > 0.05).map(([x, y]) => [+x.toFixed(2), +y.toFixed(2)]).sort((u, v) => u[0] - v[0]); };
  // a portal wall over the open run of the column the path crosses (so no way round it)
  const wall = (m, c, ch, y) => { const row = Math.round(y); if (row < 0 || row >= H || m[H - 1 - row][c] !== ".") return null; let lo = row, hi = row;
    while (lo > 0 && m[H - lo][c] === ".") lo--; while (hi < H - 1 && m[H - 2 - hi][c] === ".") hi++;
    for (let rr = lo; rr <= hi; rr++) for (const dc of [-1, 1]) if (/[GNYBEOKQMJFkpl]/.test(m[H - 1 - rr][c + dc] || "")) return null;
    const n = m.slice(); for (let rr = lo; rr <= hi; rr++) n[H - 1 - rr] = n[H - 1 - rr].slice(0, c) + ch + n[H - 1 - rr].slice(c + 1); return n; };
  const yAt = (p, c) => { let b = null; for (const x of p) if (!b || Math.abs(x[0] - c) < Math.abs(b[0] - c)) b = x; return b ? b[1] : -1; };
  let n = 0, tries = 0, from = 4; const t0 = Date.now();
  while (n < want && tries < 40 && Date.now() - t0 < 4000) { tries++;
    const g0 = from + Math.floor(Rp() * Math.max(1, (W - 10 - from) / Math.max(1, want - n) * 0.6)), L = 6 + Math.floor(Rp() * 10), g1 = Math.min(W - 6, g0 + L);
    if (g1 - g0 < 5 || g0 >= W - 11) break;
    let m = wall(r.map, g0, "G", yAt(cur.path, g0)); if (!m) continue; m = wall(m, g1, "N", yAt(cur.path, g1)); if (!m) continue;
    for (const d of [0, 0.3, -0.3, 0.6]) { const ps = flip(r.presses, g0 + 0.5 + d, g1 + 0.5 + d), z = q(Object.assign({}, r, { map: m, presses: ps }));
      if (ENV.GRAVDBG) console.error("grav try", g0, g1, d, z.ok, z.dieCol, z.why, z.ok && sameExit(z.path));
      if (z.ok && z.path && !z.path.some(([, y]) => y > H - 0.4 || y < -0.6) && sameExit(z.path)) { r.map = m; r.presses = ps; r.path = z.path; cur = z; n++; from = g1 + 4;
        (r.gravPairs = r.gravPairs || []).push({ g0, g1 }); break; } } }
  return n; }
// HOW FAR A TAP MAY MOVE (ms), the next tap free to move with it, up to `upTo` ms. NO CLICK FAR TIGHTER THAN THE TIER'S (2026-12-23,
// Evgeni: "no annoying difficulty spikes"): the passes after the plan (an orb in a flip's place, blocks on a bare ride, a click in an
// empty end) left 46-104 ms taps in Hard / Normal balls of 200-400 ms ones, and one such tap cost more than all the others together.
// roomFloor() = the room they must leave: half the tier's window
const roomFloor = opts => opts.tapRoom != null ? +opts.tapRoom : 0.5 * (WINDOW_MS[opts.knobTier] || WINDOW_MS[opts.tier] || 0);
// (rel: the letting go alone moves, as in a robot's hold)
function tapRoom(key, r, LC, i, upTo, rel = false) { const st = x => Array.isArray(x) ? x[0] : x, step = 0.25, per = step / (COLS_PER_SEC * (+r.speed || 1)) * 1000, ps = r.presses;
  const mv = (a, j, e) => a.map((x, k) => k === j ? (Array.isArray(x) ? [x[0] + (rel ? 0 : e), x[1] + e] : x + e) : x), log = console.log; let room = 0; console.log = () => {};
  try { const ok = v => v.every((x, k) => (!k || st(x) > st(v[k - 1])) && (!rel || k !== i || x[1] > x[0] + 0.05)) && (LC.planCheck(Object.assign({}, r, { key, presses: v }), { every: 8 }) || {}).ok;
    const alive = d => { const a = mv(ps, i, d); return ok(a) || !rel && i + 1 < ps.length && (ok(mv(a, i + 1, d)) || ok(mv(a, i + 1, d / 2))); };
    for (const s of [-1, 1]) for (let k = 1; k <= 12 && room < upTo; k++) { if (!alive(s * k * step)) break; room += per; } } finally { console.log = log; }
  return room; }
// does the map m2 take clicks `is` of r (a robot's releases too) under `floor` ms when they had it before?
function tightens(key, r, m2, presses2, LC, is, floor) { if (!(floor > 0)) return false;
  const robot = r.mode === "robot", z = Object.assign({}, r, { map: m2, presses: presses2 }), old = new Set(r.presses.map(x => JSON.stringify(x)));
  const f = floor;
  return is.some(i => presses2[i] != null && [false, true].some(rel => (!rel || robot && Array.isArray(presses2[i])) && tapRoom(key, z, LC, i, f, rel) < f
    && !(old.has(JSON.stringify(presses2[i])) && tapRoom(key, r, LC, r.presses.findIndex(x => JSON.stringify(x) === JSON.stringify(presses2[i])), f, rel) < f))); }
function orbClicks(key, r, LC, amount, seed, kinds = ["Y"], winFloor = 0) { const Rp = rng(((seed) * 5167 + 41) >>> 0), H = r.map.length, W = r.map[0].length;
  const q = (z, o) => { const log = console.log; console.log = () => {}; try { return LC.planCheck(Object.assign({ key }, z), o); } finally { console.log = log; } };
  const at = (m, c, row) => row < 0 || row >= H || c < 0 || c >= W ? "#" : m[H - 1 - row][c], st = (p) => Array.isArray(p) ? p[0] : p;
  const menu = ORB_MENU[r.mode] || (k => k), ks = [...new Set(kinds.map(menu))].filter(k => ORB_KINDS[k] && orbWorks(r.mode || "cube", ORB_KINDS[k])); if (!ks.length) return 0;
  const have = (r.orbClicks || []).length, want = Math.max(have ? 0 : 1, Math.round(amount * W / 10) - have), put = (m, c, row, k) => { const n = m.slice(); n[H - 1 - row] = n[H - 1 - row].slice(0, c) + k + n[H - 1 - row].slice(c + 1); return n; };
  const open = (m, c, row) => { if (row < 1 || row > H - 2 || c < 2 || c > W - 9) return false; if (![-1, 0, 1].every(dc => at(m, c + dc, row) === ".")) return false;
    for (let dc = -1; dc <= 1; dc++) for (const dr of [-1, 1]) if (/[\^vioqsYBEOFQMJKGNkpl]/.test(at(m, c + dc, row + dr))) return false; return true; };
  // a tap at column t into the plan: taps stay numbers; in a hold mode a hold over t is split (let go a little before, pressed
  // again at the orb), else a short hold
  const holdMode = r.presses.some(Array.isArray), addTap = (ps, t) => { if (!holdMode) return ps.concat([t]).sort((a, b) => st(a) - st(b));
    const out = []; let done = false; for (const p of ps) { if (Array.isArray(p) && p[0] < t - 0.3 && p[1] > t + 0.05) { out.push([p[0], +(t - 0.15).toFixed(2)], [t, p[1]]); done = true; } else out.push(p); }
    if (!done) out.push([t, +(t + 0.25).toFixed(2)]); return out.sort((a, b) => st(a) - st(b)); };
  let cur = q(r, { every: 2 }), n = 0, lastOrb = -99, tries = 0; if (!cur.ok || !cur.path) return 0;
  // the piece leaves as it did (its exit is the next join's contract): the path over the last 2 columns within half a row
  const tail = p => p.filter(x => x[0] > W - 2 && x[0] <= W), tail0 = tail(cur.path), sameExit = p => { const t = tail(p);
    return t.length >= tail0.length - 1 && tail0.every(a => { const b = t.find(x => Math.abs(x[0] - a[0]) < 0.3); return b && Math.abs(b[1] - a[1]) < 0.5; }); };
  // EVERY WAY must need the orb, not only the plan's presses (Evgeni 2026-12-02 on the orb lab: "you could just skip that orb,
  // need to check that cant skip an orb and path is blocked. seems like it generated the path below and then the orb so both
  // paths are left"; the ball: "i could skip it and just reverse myself a bit later. need to block a later click here"; the
  // ship: "if you could fly there anyway and skip the yellow orb ... the normal flying path has to be somewhat blocked"; "this
  // is ok, i must hit it, and some timing"): the solver let loose on the piece without the orb; while it clears, a hazard goes
  // where its route leaves the orb's path near the orb (a spike on a surface, a saw in the air), kept only while the orb plan
  // still clears and leaves the same way. Up to 5 blockers an orb; none found = no orb there. (Every one of the first lab's
  // orbs was skippable this way, 17 of 17.) GDLM_ORB_LOOSE=1 = the old plan-only check.
  // IN THE PAGE there is no solver (LC is the real-physics replayer, planCheck only), so LC.check threw and every orb counted as
  // needed: the layout lab's orbs were skippable (Evgeni 2026-12-03 on lab 1's robot: "Skippable orb", twice; g077). There the
  // ways a player takes past an orb are tried by replay instead: the plan as it was before the orb (the obvious skip), and that
  // plan with one press near the orb moved half a column or a column either way, or left out. The first that clears is the way
  // round, and mustHit blocks it as it does the solver's.
  const solveNo = typeof LC.check === "function" ? null : (m, oc) => { const base = r.presses, near = base.map((p, i) => i).filter(i => st(base[i]) >= oc - 6 && st(base[i]) <= oc + 10);
    const shift = (p, d) => Array.isArray(p) ? [+(p[0] + d).toFixed(2), +(p[1] + d).toFixed(2)] : +(p + d).toFixed(2), tries = [base];
    const endAt = (p, d) => Array.isArray(p) ? [p[0], +Math.max(p[0] + 0.1, p[1] + d).toFixed(2)] : p;
    for (const i of near) { for (const d of [-0.5, 0.5, -1, 1, -2, 2]) tries.push(base.map((p, j) => j === i ? shift(p, d) : p));
      if (Array.isArray(base[i])) for (const d of [-1, -0.5, 0.5, 1, 2]) tries.push(base.map((p, j) => j === i ? endAt(p, d) : p));   // a robot / ship hold let go sooner or later
      tries.push(base.filter((p, j) => j !== i));
      const nx = near.find(j => j > i); if (nx != null && Array.isArray(base[i]) && Array.isArray(base[nx])) tries.push(base.filter((p, j) => j !== nx).map((p, j) => j === i ? [p[0], base[nx][1]] : p)); }   // two holds as one
    for (const ps of tries) { const z = q(Object.assign({}, r, { map: m, presses: ps }), { every: 2 }); if (z && z.ok) return { ok: true, route: z.path }; }
    // then the solver itself, when the page gave one (lib/planreplay.js solve: the coarse sweep, as layoutcheck runs it); the
    // variants above only find the near ways, the solver found other ways past 5 of 7 page-made robot orbs
    if (typeof LC.solve === "function") { const log = console.log; console.log = () => {}; try { const t0 = Date.now(), s = LC.solve(Object.assign({}, r, { key, map: m }), { ms: 3000 }); if (ENV.ORBDBG) console.error("orb solve", oc, s && s.ok, s && s.timeout ? "timeout" : "", Date.now() - t0, "ms");
      if (s && s.ok) return { ok: true, route: s.route };
      if (s && s.timeout) return { ok: true, route: [] };   // no answer in time: not proven needed, so no orb there (mustHit finds no blocker spot)
    } catch (e) {} finally { console.log = log; } }
    return { ok: false }; };
  // node's skip test: the solver on the piece without the orb, ORB_SOLVE_MS at most (2026-12-04, PERF: a robot piece took 54 s
  // median, 75% of it in these solves, some 25 s each); no answer in time = not proven needed, so no orb there (the page's rule)
  const ORB_SOLVE_MS = +(ENV.GDLM_ORB_SOLVE_MS || 2500); let orbEnd = 0;   // the piece's orb budget's end (set below): no solve runs past it
  const solveNo0 = m => { const log = console.log; console.log = () => {}; try { const s = LC.check(Object.assign({}, r, { key, map: m, presses: null, ticks: null, planRoute: false, noNatural: true, routeOnly: true, baseEvents: null, deadline: Math.min(Date.now() + ORB_SOLVE_MS, orbEnd || Infinity) }));
      return s && s.timeout ? { ok: true, route: [] } : s; } catch (e) { return { ok: false }; } finally { console.log = log; } };
  const mustHit = (ok, oc, orow) => { let m = ok.m, zc = ok.zc, nBlk = 0; const banned = new Set();
    for (let round = 0; round < 8; round++) { if (orbEnd && Date.now() > orbEnd) return null; const s = (solveNo || solveNo0)(put(m, oc, orow, "."), oc); if (!s.ok) return { m, zc, nBlk }; if (round === 7 || nBlk >= 8) return null;   // 8 hazards at most an orb (a spike floor under its throw)
      const near = (x, y) => zc.path.some(p => Math.abs(p[0] - x) < 0.7 && Math.abs(p[1] - y) < 1.2);
      const pts = (s.route || []).filter(([x, y]) => x >= oc - 6 && x <= Math.min(W - 3, oc + 10) && !near(x, y)).sort((a, b) => Math.abs(a[0] - oc) - Math.abs(b[0] - oc));
      let placed = false; if (ENV.ORBDBG) console.error("mustHit", oc, orow, "round", round, "pts", pts.length, "route", JSON.stringify((s.route || []).filter(([x]) => x >= oc - 6 && x <= oc + 10).map(([x, y]) => [Math.round(x), Math.round(y)])), "orb path", JSON.stringify(zc.path.filter(([x]) => x >= oc - 6 && x <= oc + 10).map(([x, y]) => [Math.round(x), Math.round(y)])));
      for (const [x, y] of pts) for (const rr of [Math.round(y), Math.floor(y)]) { const cc = Math.floor(x), kk = cc + "," + rr; if (banned.has(kk)) continue; banned.add(kk);
        if (rr < 0 || rr > H - 1 || cc < 1 || cc > W - 3 || Math.abs(cc - oc) <= 1 && Math.abs(rr - orow) <= 1 || at(m, cc, rr) !== ".") continue;
        if ([-1, 0, 1].some(dc => [-1, 0, 1].some(dr => /[YBEOFQMJKGNkpl]/.test(at(m, cc + dc, rr + dr))))) continue;
        const ch = /[#\/]/.test(at(m, cc, rr - 1)) ? "^" : /[#7r]/.test(at(m, cc, rr + 1)) ? "v" : "q";
        // a single hazard; in the air also a short wall of saws (a flying player goes round one cell: the ship / ufo
        // found a new way past every single saw)
        const shapes = [[0]]; if (ch === "q") shapes.push([0, 1], [-1, 0], [-1, 0, 1]);
        for (const sh of shapes) { if (sh.some(d => rr + d < 0 || rr + d > H - 1 || at(m, cc, rr + d) !== "." || Math.abs(cc - oc) <= 1 && Math.abs(rr + d - orow) <= 1 || near(cc + 0.5, rr + d))) continue;
          let m2 = m; for (const d of sh) m2 = put(m2, cc, rr + d, ch);
          const z2 = q(Object.assign({}, r, { map: m2, presses: ok.ps }), { every: 2 });
          if (z2.ok && !z2.path.some(([, yy]) => yy > H - 0.4) && sameExit(z2.path)) { m = m2; zc = z2; placed = true; nBlk += sh.length; break; } }
        if (placed) break; }
      if (!placed) return null; }
    return null; };
  const roomy = (ok, ms) => { const z = Object.assign({}, r, { map: ok.m, presses: ok.ps }), i0 = ok.ps.findIndex(x => st(x) >= ok.at - 1e-6); return i0 < 0 || tapRoom(key, z, LC, i0, ms) >= ms && (i0 + 1 >= ok.ps.length || tapRoom(key, z, LC, i0 + 1, ms) >= ms); };
  const order = r.presses.map((p, i) => i).sort(() => Rp() - 0.5);
  const t0 = Date.now(), budget = +(ENV.GDLM_ORB_MS || 6000); orbEnd = t0 + budget;   // the skip solves cost 0.3-25 s each (a robot's the most): 6 s a piece at most
  for (const i of order) { if (n >= want || tries > 40 || Date.now() - t0 > budget) break; const p = r.presses[i]; if (!p && p !== 0) continue; const c0 = st(p);
    if (c0 < 2 || c0 > W - 8 || Math.abs(c0 - lastOrb) < 4 || r.map.some(l => /[YBEOF]/.test(l.slice(Math.max(0, Math.floor(c0) - 3), Math.floor(c0) + 4)))) continue;
    const path = cur.path, kOrder = ks.slice().sort(() => Rp() - 0.5), cand = [];
    // air: on the path between this press and the next, past its top first
    const nx = r.presses.map(st).filter(x => x > c0 + 0.5).sort((a, b) => a - b)[0] ?? W - 6, arc = path.filter(x => x[0] > c0 + 1 && x[0] < nx - 0.5);
    if (arc.length > 2) { let pk = 0; for (let j = 1; j < arc.length; j++) if (Math.abs(arc[j][1] - arc[0][1]) > Math.abs(arc[pk][1] - arc[0][1])) pk = j;
      // the top of the arc (a cube / robot jump: an orb there throws it on over what the next ground jump was for), the
      // furthest point from where it took off (a flip mode's far side), the middle
      let hi = 0; for (let j = 1; j < arc.length; j++) if (arc[j][1] > arc[hi][1]) hi = j;
      for (const x of [arc[hi], arc[Math.min(arc.length - 1, hi + 2)], arc[pk], arc[Math.floor(arc.length / 2)], arc[Math.min(arc.length - 1, pk + 2)]]) cand.push({ c: Math.floor(x[0]), row: Math.round(x[1]), t: +(Math.floor(x[0]) + 0.5).toFixed(2) }); }
    const seen = new Set();
    cands: for (const cd0 of cand) for (const k of kOrder) { const cd = cd0, kk = cd.c + "," + cd.row + k; if (seen.has(kk) || !open(r.map, cd.c, cd.row)) continue;
      // NO BLUE ORB BEFORE A GRAVITY PORTAL of the piece (Evgeni 2026-12-12 on RainbowRoad v9's closecube: "the reverse portal still
      // comes when im already reversed" -- the orb turned him, the piece's own yellow portal then did nothing; tools/gravrepeat.js)
      if (k === "B" && r.map.some(line => /[GN]/.test(line.slice(cd.c + 1)))) continue;
      seen.add(kk); tries++;
      const m = put(r.map, cd.c, cd.row, k); let ok = null;
      { const base = addTap(r.presses, cd.t), nxi = base.findIndex(x => st(x) > cd.t + 0.3 && !Array.isArray(x));
        // the later presses as they were; the next tap left out (the orb carries it); or the next press re-timed (an orb's
        // throw differs from the move it sits in -- ball, spider, robot, ship: the next landing comes earlier or later)
        const nxa = base.findIndex(x => st(x) > cd.t + 0.3), vars = [base, nxi >= 0 ? base.filter((_, j) => j !== nxi) : null];
        if (nxa >= 0) for (const d of [-0.25, 0.25, -0.5, 0.5, -0.75, 0.75, -1, 1, -1.5, 1.5]) { const x = base[nxa], v = base.slice();
          v[nxa] = Array.isArray(x) ? [+(x[0] + d).toFixed(2), Math.max(+(x[0] + d + 0.1).toFixed(2), x[1])] : +(x + d).toFixed(2);
          if (st(v[nxa]) > cd.t + 0.2 && (nxa + 1 >= v.length || st(v[nxa]) < st(v[nxa + 1]) - 0.2)) vars.push(v); }
        for (const ps of vars) { if (!ps) continue;
          const zc = q(Object.assign({}, r, { map: m, presses: ps }), { every: 2 }); if (!zc.ok || zc.path.some(([, y]) => y > H - 0.4) || !sameExit(zc.path)) { if (ENV.ORBDBG) console.error("orb", k, cd.c, cd.row, zc.ok ? "offmap" : "dies " + zc.dieCol + " " + zc.why); continue; }
          // ignoring the orb = not pressing at it: a tap left out, a split hold held through (an orb takes a fresh press only)
          let without = ps.filter(x => x !== cd.t); if (holdMode) { without = []; for (const x of ps) { const l = without[without.length - 1];
            if (Array.isArray(x) && Math.abs(x[0] - cd.t) < 0.01) { if (l && Array.isArray(l) && Math.abs(l[1] - (cd.t - 0.15)) < 0.02) without[without.length - 1] = [l[0], x[1]]; } else without.push(x); } }
          if (q(Object.assign({}, r, { map: m, presses: without }), {}).ok) continue;   // the orb tap is needed
          if (q(Object.assign({}, r, { presses: ps }), {}).ok) continue;   // and the orb itself (the same presses with no orb die)
          ok = { m, ps, zc, at: cd.t }; break; } }
      if (ok && !ENV.GDLM_ORB_LOOSE) { const b = mustHit(ok, cd.c, cd.row); if (!b) { if (ENV.ORBDBG) console.error("orb", k, cd.c, cd.row, "skippable, no block found"); continue; } ok.m = b.m; ok.zc = b.zc; ok.blk = b.nBlk; }
      // NO CLICK FAR TIGHTER THAN THE TIER'S (2026-12-23): the orb put in the place of a flip had a 46 ms tap in a Hard ball of 200-400 ms
      // clicks, and that one click cost more than all the others. The orb's tap and the next one keep half the tier's window
      if (ok && winFloor && !holdMode && !roomy(ok, winFloor)) { if (ENV.ORBDBG) console.error("orb", k, cd.c, cd.row, "too tight for the tier"); continue; }
      if (ok) { r.map = ok.m; r.presses = ok.ps; cur = ok.zc; n++; lastOrb = ok.at; (r.orbClicks = r.orbClicks || []).push({ c: cd.c, row: cd.row, kind: k, blockers: ok.blk || 0 }); break cands; } } }
  if (n) { const c = q(r, {}); if (c.path) r.path = c.path; } return n; }
function onePits(key, r, LC) { const q = z => { const log = console.log; console.log = () => {}; try { return LC.planCheck(Object.assign({ key }, z), {}); } finally { console.log = log; } };
  const H = r.map.length, W = r.map[0].length, at = (c, y) => c < 0 || c >= W || y < 0 ? "#" : y >= H ? "." : r.map[H - 1 - y][c];
  const set = (m, c, y, ch) => { const li = H - 1 - y; m[li] = m[li].slice(0, c) + ch + m[li].slice(c + 1); };
  let n = 0;
  for (let c = 1; c + 1 < W; c++) for (let y = 0; y + 1 < H; y++) {
    // a walkable surface on both sides (block, air over it) and a gap between, open down to a hazard or the bottom
    if (at(c - 1, y) !== "#" || at(c + 1, y) !== "#" || at(c - 1, y + 1) === "#" || at(c + 1, y + 1) === "#" || at(c, y + 1) !== ".") continue;
    if (at(c, y) === "#") continue; let haz = false, k = y; for (; k >= 0 && at(c, k) !== "#"; k--) if (/[\^ivjos]/.test(at(c, k))) haz = true;
    if (!haz) continue;
    for (const mode of ["top", "fill"]) { const m = r.map.slice(); for (let kk = y; kk > k; kk--) set(m, c, kk, "#"); if (mode === "top") set(m, c, y + 1, "^");
      if (q(Object.assign({}, r, { map: m })).ok) { r.map = m; n++; (r.pits = r.pits || []).push([c, y, mode]); break; } } }
  return n; }
// BLOCKERS ON PURPOSE (Evgeni 2026-11-30: "in many cases people put a "blocker" to a jump, to avoid just somebody clicking
// too much. or holding in some cases. thats an "increase" in difficulty in many places, we are not doing almost any of those
// ( they are there but by accident usually )"): opts.blockers = the share of gaps between presses (0..1) that get one. Per
// gap, two wrong ways are played in the real physics: SPAM (an extra tap halfway between the two presses) and HOLD (the
// first press held to the second). Where a wrong way clears, a hazard goes on its own path where it runs 1.2+ rows off the
// plan's (on a floor a spike, under a roof a hanging one, in the open a small saw), kept only when the plan still clears
// and that wrong way now dies. r.blockers = [{gap, kind: spam | hold, cell}]. tools/blockers.js counts them on a level.
function blockers(key, r, LC, share, seed = 1, floor = 0) { const q = z => { const log = console.log; console.log = () => {}; try { return LC.planCheck(Object.assign({ key }, z), { every: 1 }); } finally { console.log = log; } };
  const P = r.presses || [], W = r.map[0].length, H = r.map.length, out = [];
  const t0 = p => [].concat(p)[0], t1 = p => Array.isArray(p) ? p[1] : t0(p);
  const gaps = []; for (let i = 0; i + 1 < P.length; i++) if (t0(P[i + 1]) - t1(P[i]) >= 2.5) gaps.push(i);
  const want = Math.round(share * gaps.length); if (!want) return out;
  const GZb = r.mode === "wave" ? graceZone(r) : null;   // (no blocker in a wave's grace rooms: g196)
  const R = rng(((seed ?? 1) * 7349 + 11) >>> 0); for (let i = gaps.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [gaps[i], gaps[j]] = [gaps[j], gaps[i]]; }
  const at = (m, c, row) => row < 0 ? "#" : row >= m.length ? "." : (m[m.length - 1 - row] || "")[c] || ".";
  const put = (m, c, row, ch) => m.map((l, i) => i === m.length - 1 - row ? l.slice(0, c) + ch + l.slice(c + 1) : l);
  // a wrong way only counts where it changes the run: a tap while the cube is in the air does nothing, so SPAM is the first of
  // three extra taps (a quarter, half, three quarters into the gap) that takes the player off the plan's path
  const yAt = (path, c) => { let best = null; for (const p of path) if (best == null || Math.abs(p[0] - c) < Math.abs(best[0] - c)) best = p; return best ? best[1] : null; };
  const differs = (wc, plan, a, b) => wc.path.some(p => p[0] >= a && p[0] <= b + 2 && Math.abs(p[1] - yAt(plan.path, p[0])) > 0.4);
  let pw0 = null;
  for (const i of gaps) { if (out.length >= want) break;
    for (let round = 0; round < 1; round++) { const plan = q(r); if (!plan.ok) break;
    const a = t1(P[i]), b = t0(P[i + 1]);
    const spams = [0.25, 0.5, 0.75].map(f => P.slice(0, i + 1).concat([+(a + (b - a) * f).toFixed(2)], P.slice(i + 1)));
    const wrong = spams.map(ps => ["spam", ps]).concat([["hold", P.map((p, k) => k === i ? [t0(p), b - 0.3] : p)]]);
    for (const [kind, ps] of wrong) { if (out.some(o => o.gap === i)) break;
      const wz = Object.assign({}, r, { presses: ps.slice().sort((x, y) => t0(x) - t0(y)) }), wc = q(wz), inGap = c => !c.ok && c.dieCol != null && c.dieCol <= b + 1;
      if (inGap(wc)) continue;   // already blocked (a later death is the next press landing in the air, not a blocker)
      if (!differs(wc, plan, a, b)) continue;   // changes nothing (a tap in the air)
      const cand = [];
      for (const [c, y] of wc.path) { if (c < a || c > b + 2 || c < 3 || c > W - 4) continue; const cell = Math.round(c - 0.5), row = Math.round(y);
        if (row < 0 || row >= H || at(r.map, cell, row) !== ".") continue;
        if (GZb && GZb(cell)) continue;
        const near = plan.path.filter(p => Math.abs(p[0] - (cell + 0.5)) < 1.2); if (!near.length || near.some(p => Math.abs(p[1] - row) < 1.2)) continue;
        const ch = "#/\\".includes(at(r.map, cell, row - 1)) ? "^" : "#".includes(at(r.map, cell, row + 1)) ? "v" : "s";
        if (ch === "s" && (at(r.map, cell - 1, row) === "#" || at(r.map, cell + 1, row) === "#")) continue;
        if (!cand.some(k => k.cell === cell && k.row === row)) cand.push({ cell, row, ch }); }
      for (const k of cand.slice(0, 8)) { const m2 = put(r.map, k.cell, k.row, k.ch), z2 = Object.assign({}, r, { map: m2 });
        if (!q(z2).ok) continue; if (!inGap(q(Object.assign({}, wz, { map: m2 })))) continue;
        // (and measured as a player has it: a saw set before a robot's next take-off left 75-104 ms of 240-270, one such click
        // costing as much as the rest of the piece, 2026-12-24)
        if (!FLYING_MODES.has(r.mode) && (tightens(key, r, m2, P, LC, [i, i + 1], floor) || cutsWindow(key, z2, pw0 = pw0 || playerWins(key, r), 2 * floor))) continue;
        pw0 = null; r.map = m2; out.push({ gap: i, kind, cell: [k.cell, k.row], ch: k.ch }); break; } } } }
  if (out.length) { const c = q(r); if (c.ok) r.path = c.path; }
  return out; }
// RELEASE WINDOWS: for each press of a cube / robot / ball / spider piece, the longest it may stay down with the plan still
// clearing (a held press through a landing jumps or flips again), by halving between its release and the next press (or
// MAX columns): [{col, ms, open}] -- open = no limit before the next press. tools/releasewin.js does the same on a level.
const REL_MODES = new Set(["cube", "robot", "ball", "spider"]);
function releaseWins(key, r, LC, speed = 1) { if (!REL_MODES.has(r.mode || "cube")) return [];
  const q = z => { const log = console.log; console.log = () => {}; try { return LC.planCheck(Object.assign({ key }, z), {}); } finally { console.log = log; } };
  const P = r.presses, t0 = p => [].concat(p)[0], t1 = p => Array.isArray(p) ? p[1] : t0(p) + 0.05, cps = COLS_PER_SEC * speed, out = [];
  for (let i = 0; i < P.length; i++) { const lo0 = t1(P[i]), hi0 = Math.min(i + 1 < P.length ? t0(P[i + 1]) - 0.1 : r.map[0].length, t0(P[i]) + 6);
    const held = h => q(Object.assign({}, r, { presses: P.map((p, k) => k === i ? [t0(p), h] : p) })).ok;
    if (hi0 <= lo0 || held(hi0)) { out.push({ col: t0(P[i]), ms: Math.round((hi0 - t0(P[i])) / cps * 1000), open: true }); continue; }
    let lo = lo0, hi = hi0; while (hi - lo > 0.25) { const m = (lo + hi) / 2; if (held(m)) lo = m; else hi = m; }
    out.push({ col: t0(P[i]), ms: Math.round((lo - t0(P[i])) / cps * 1000), open: false }); }
  return out; }
// the plan's points within d columns of x, in order (as plan.filter(|p[0] - x| < d) gives them): a binary search when the
// columns only grow (every piece but a reversed one), else the filter (2026-11-30: the filter was half of a ship piece's make)
const nearIn = plan => { let mono = true; for (let i = 1; i < plan.length; i++) if (plan[i][0] < plan[i - 1][0]) { mono = false; break; }
  if (!mono) return (x, d) => plan.filter(p => Math.abs(p[0] - x) < d);
  const lb = v => { let lo = 0, hi = plan.length; while (lo < hi) { const m = (lo + hi) >> 1; if (plan[m][0] <= v) lo = m + 1; else hi = m; } return lo; };
  return (x, d) => { const out = []; for (let i = lb(x - d); i < plan.length && plan[i][0] < x + d; i++) if (Math.abs(plan[i][0] - x) < d) out.push(plan[i]); return out; }; };
function unhold(key, r, LC, drop = -1, drop2 = -1) { const q = (z, o) => { const log = console.log; console.log = () => {}; try { return LC.planCheck(Object.assign({ key }, z), o); } finally { console.log = log; } };
  // drop {from: a, hold}: the plan up to column a, then the button held (or let go) to the end: a slide from there
  const SL = 8, slideOf = z => { const a = drop.from, ps = [];
    for (const p of z.presses) { const [p0, p1] = [].concat(p); if (p0 >= a) continue; ps.push(Array.isArray(p) ? [p0, drop.hold ? (p1 >= a ? z.map[0].length + 2 : p1) : Math.min(p1, a)] : p); }
    if (drop.hold && !(ps.length && Array.isArray(ps[ps.length - 1]) && ps[ps.length - 1][1] > a)) ps.push([a, z.map[0].length + 2]);
    return [Object.assign({}, z, { presses: ps }), {}]; };
  const alt = z => typeof drop === "object" ? slideOf(z) : drop === -2 ? [Object.assign({}, z, { presses: [] }), {}] : drop < 0 ? [z, { hold: true }] : [Object.assign({}, z, { presses: z.presses.filter((_, i) => i !== drop && i !== drop2) }), {}];
  // held or no press: dying past 45% of the piece still counts as getting through (gencheck "slideable": sliding the floor
  // most of the way), so the hazard has to come before that
  const far = c => typeof drop === "object" ? c.dieCol != null && c.dieCol > drop.from + SL : drop < 0 && c.dieCol != null && c.dieCol > r.map[0].length * 0.45, gets = c => c.ok || far(c);
  const [az, ao] = alt(r), held = q(az, Object.assign({ every: 1 }, ao)); if (!gets(held)) return "needed";
  const plan = q(r, { every: 1 }).path, near = nearIn(plan), H = r.map.length, W = r.map[0].length, at = (c, row) => row < 0 ? "#" : (r.map[H - 1 - row] || "")[c] || ".";
  const hp = held.path, cand = [], GZu = graceZone(r);
  // flying modes: a hazard in the other run's way where it is over a row and a half off the plan's path (on a floor a spike,
  // under a roof a hanging one, in the open a saw)
  // NARROW CORRIDORS (GDLM 78 v11, 2026-11-28: the first ship, flying on the grounds at harder, a 3-row corridor, could be held
  // from block 54 through 7 presses and from 76 through 13): the held ship rides the roof one row over the plan riding the
  // floor, so no cell was 1.1 rows off the plan and nothing was put in its way. A second pass takes surface spikes (on a
  // floor, or hanging from a roof; never a saw) a row off the plan, "c" = close: kept only if the plan's presses near it,
  // moved ~21 ms either way, still clear (no window made sub-frame tight)
  // the robot walks like the cube (2026-11-28, robot platforms 66425: a tap left out walked the low platform off into the
  // gravity portal; the flying search found no cell 1.1 rows off): spikes on the surfaces the other run walks, as the cube's
  // WALL SLIDES SAFE NEAR THE FLIGHT (Evgeni 2026-12-01: "a lot of time if i just slide on the wall i die"): below extreme the
  // blocker keeps the tier's WALL_M from the plan's box (r._wallM, set by make(): 45 units up to harder = 2.2 rows centre to
  // cell, insane 22 = 1.45), and the close pass is extreme's only
  const wcl = r._wallM != null ? Math.max(1.1, r._wallM / 30 + 0.7) : 1.1, clrs = r._wallM != null && r._wallM > 8 ? [wcl] : [1.1, 0.8];
  if (r.mode !== "cube" && r.mode !== "robot") { for (const clr of clrs) { const n0 = cand.length;
    for (let i = 0; i < hp.length; i += 2) { const [c, y] = hp[i], cell = Math.round(c - 0.5), r0 = Math.round(y);
      if (cell < 3 || cell > W - 3 || GZu(cell)) continue;   // (and not in a transition's grace zone, g177) not in the last 2 columns (was 4: the last inputs could never be forced, so the free-click pass dropped them and the piece ended ~1 s early -- tools/edgetail.js, 2026-12-01); the hazard is 1.5+ rows off the path, gencheck "end" wants a block
      // riding a sloped floor or roof its centre rounds onto the slope's cell: the open cell next to it then
      for (const row of [r0, r0 - 1, r0 + 1]) { if (row < 0 || row >= H || at(cell, row) !== "." || Math.abs(row - y) > 1.05) continue;
        const nr = near(cell + 0.5, 0.7); if (!nr.length || nr.some(p => Math.abs(p[1] - row) < clr)) continue;
        const ch = "#".includes(at(cell, row - 1)) ? "^" : "#".includes(at(cell, row + 1)) ? "v" : "o";
        if (clr < 1.1 && ch === "o") continue;
        if (ch === "o" && (at(cell - 1, row) === "#" || at(cell + 1, row) === "#")) continue;   // a saw beside a block cuts into it (GDLM 78 flappy, 2026-11-28)
        if (r._noEdge && ch !== "o") { const t = r.map.map(l => [...l]); t[H - 1 - row][cell] = ch; if (shipEdgeCells(t.map(l => l.join(""))).some(([a, b]) => a === cell && b === row)) continue; }   // ship: no edge spike (Evgeni 2026-12-01)
        const k = cell + "," + row + "," + ch + (clr < 1.1 ? ",c" : "");
        if (!cand.some(x => x.startsWith(cell + "," + row + ","))) cand.push(k); break; } }
    if (cand.length - n0 > 20) cand.splice(n0 + 20); } }
  else for (let i = 1; i + 1 < hp.length; i++) { const [c, y] = hp[i]; if (!(y <= hp[i - 1][1] + 1e-6 && y <= hp[i + 1][1] + 1e-6)) continue;   // on a surface (a landing, or walking)
    const row = Math.round(y), cell = Math.round(c - 0.5); if (Math.abs(y - row) > 0.15 || cell < 3 || cell > W - 3) continue;
    if (at(cell, row) !== "." || !"#/\\".includes(at(cell, row - 1)) && row > 0) continue;
    const above = near(cell + 0.5, 0.9); if (!above.length || Math.min(...above.map(p => p[1])) < row + 0.6) continue;
    if (!cand.includes(cell + "," + row)) cand.push(cell + "," + row); }
  if (r.mode === "cube")
  // else a low block where the held cube is at the top of a hop while the plan walks the floor under it (two rows up: the
  // walking cube passes, the held one hits it with its head)
  for (let i = 1; i + 1 < hp.length; i++) { const [c, y] = hp[i]; if (!(y >= hp[i - 1][1] && y > hp[i + 1][1])) continue;
    const nr = near(c, 1.3); if (!nr.length) continue; const surf = nr[0][1];
    if (nr.some(p => Math.abs(p[1] - surf) > 0.08) || Math.abs(surf - Math.round(surf)) > 0.1 || y - surf < 1.9) continue;
    const row = Math.round(surf) + 2, cell = Math.round(c - 0.5); if (cell < 3 || cell > W - 3 || at(cell, row) !== "." || at(cell, row - 1) !== ".") continue;
    cand.push(cell + "," + row + ",#"); }
  const nudged = (z, cell) => { const D = 0.22;   // the plan's inputs in the 8 columns before cell, each moved D either way
    for (let i = 0; i < z.presses.length; i++) for (let e = 0; e < 2; e++) { const p = z.presses[i], v = Array.isArray(p) ? p[e] : e ? null : p;
      if (v == null || v >= W - 0.5 || v < cell - 8 || v > cell + 1) continue;
      for (const d of [-D, D]) { const ps = z.presses.slice(); ps[i] = Array.isArray(p) ? (e ? [p[0], v + d] : [v + d, p[1]]) : v + d;
        if (!q(Object.assign({}, z, { presses: ps }), {}).ok) return false; } }
    return true; };
  for (const k of cand.slice(0, r.mode !== "cube" ? 40 : 20)) { const [cell, row] = k.split(",").map(Number), ch = k.split(",")[2] || "^", m = r.map.slice(), li = H - 1 - row;
    if (li < 0) continue; m[li] = m[li].slice(0, cell) + ch + m[li].slice(cell + 1); const z = Object.assign({}, r, { map: m });
    if (!q(z, {}).ok) continue; { const [bz, bo] = alt(z); if (gets(q(bz, bo))) continue; }
    if (k.endsWith(",c") && !nudged(z, cell)) continue;
    r.map = m; (r.forced = r.forced || []).push([cell, row, ch, drop < 0 ? "held" : "tap " + drop]); return true; }
  return false; }
// DUAL: NO HOLD THROUGH (the solver, 2026-11-28, on a harder dual piece: one press at column 8 held to 29 rode four
// taps' obstacles, its landings out of phase with the plan's; the cube types' checks hold from the start or a tap only).
// From every half column, the plan up to there and then the button held: a run that gets past 3+ planned taps is a skip.
// It is blocked where that run comes down and the plan is in the air: a spike on the floor there, or a hanging one on the
// roof (the roof player lands on its mirror image), whichever the plan still clears, the roof first half the time --
// so the hazards that stop the lazy hold make the two sides differ too; where the plan walks, a low block over one of
// the two walkers instead. Up to 12 fixes; r.holdFix = how many, and
// r.holdLeft = the starts still left (none on 24 pieces, 2026-11-28).
function dualUnhold(key, r, LC) { const q = (z, o) => { const log = console.log; console.log = () => {}; try { return LC.planCheck(Object.assign({ key }, z), o); } finally { console.log = log; } };
  const W = r.map[0].length, H = r.map.length, Rr = rng(((r.presses.length * 7 + W) * 2654435761) >>> 0);
  const holdFrom = (z, a) => { const ps = z.presses.filter(p => p < a); ps.push([a, W + 2]); return Object.assign({}, z, { presses: ps }); };
  const covers = (z, a, c) => z.presses.filter(p => p >= a - 0.3 && p < (c.ok ? W + 1 : c.dieCol) - 1).length;
  let fixes = 0, left = [];
  for (let a = 2; a < W - 8 && fixes < 12; a += 0.5) {
    let c = q(holdFrom(r, a), { every: 1 }); if (covers(r, a, c) < 3) continue;
    const plan = q(r, { every: 1 }).path;
    // each side's height at a column (round 2: the two terrains step on their own): the floor's top fb, the roof's depth ft
    const fbAt = c => { let f = 0; while (f < H && r.map[H - 1 - f][c] === "#") f++; return f; }, ftAt = c => { let f = 0; while (f < H && r.map[f][c] === "#") f++; return f; };
    let fixed = false;
    // the held run's touch-downs past a, where the plan is a row or more up
    for (let i = 1; i + 1 < c.path.length && !fixed; i++) { const [x, y] = c.path[i]; if (x < a + 1 || x > W - 3) continue;
      const cell = Math.round(x - 0.5), f0 = fbAt(cell), t0 = ftAt(cell);
      if (!(y <= c.path[i - 1][1] + 1e-6 && y <= c.path[i + 1][1] + 1e-6) || Math.abs(y - f0) > 0.15 || !f0 || !t0) continue;
      const near = plan.filter(p => Math.abs(p[0] - (cell + 0.5)) < 1.2);
      if (!near.length) continue;
      // the plan in the air there: a spike where the hold lands; the plan walking there (a hop where the plan walks): a
      // low block over the walker, two rows over the floor or two under the roof (as the cube types' unhold), which
      // only a hop hits
      const walk = near.some(p => p[1] < f0 + 0.9), up = Rr() < 0.5;
      const lowT = [t0 + 2, "#"], lowB = [H - 1 - (f0 + 2), "#"], spT = [t0, "v"], spB = [H - 1 - f0, "^"];
      const sides = walk ? (up ? [lowT, lowB] : [lowB, lowT]) : up ? [spT, spB] : [spB, spT];
      for (const [li, ch] of sides) { if (r.map[li][cell] !== ".") continue;
        const m = r.map.slice(); m[li] = m[li].slice(0, cell) + ch + m[li].slice(cell + 1); const z = Object.assign({}, r, { map: m });
        if (!q(z).ok) continue; const c2 = q(holdFrom(z, a)); if (covers(z, a, c2) >= covers(r, a, c)) continue;
        r.map = m; fixes++; fixed = true; a -= 0.5; break; } }
    if (!fixed) left.push(a); }
  if (fixes) { r.holdFix = fixes; const c = q(r); if (c.path) r.path = c.path; r.planOk = !!c.ok; }
  if (left.length) r.holdLeft = left; }
// DUAL: THIN ONE SIDE (Evgeni 2026-11-27: "make it a real asymmetric dual by removing some hazards on one side, so the
// path is forced by both gameplays together"). The dual of a section starts as a plain mirror; each hazard run (spikes,
// saws side by side in a row) is taken off one side -- the floor's or its mirror on the roof, drawn at random, never
// both -- when the plan still clears and every press is still needed (left out, the run dies on one side or the other).
// Up to a share `thin` (default 0.4) of the runs; r.thinned = how many went.
// DUAL: THIN ONE SIDE (Evgeni 2026-11-27: "make it a real asymmetric dual by removing some hazards on one side, so the
// path is forced by both gameplays together"). The dual of a section starts as a plain mirror; each hazard run (spikes,
// saws side by side in a row) is taken off one side -- the floor's or its mirror on the roof, drawn at random, never
// both -- when the plan still clears and every press is still needed (left out, the run dies on one side or the other).
// Up to a share `thin` (default 0.4) of the runs; r.thinned = how many went.
function dualThin(key, r, LC, share = 0.4) { const q = z => { const log = console.log; console.log = () => {}; try { return LC.planCheck(Object.assign({ key }, z)); } finally { console.log = log; } };
  const H = r.map.length, W = r.map[0].length, Rr = rng(((r.presses.length * 13 + W) * 2654435761) >>> 0), runs = [];
  const asym = !!r.dualTop;   // two modes: every run on either side, as it is (no mirror)
  for (let li = 0; li < H; li++) { const row = H - 1 - li; if (row >= H / 2 && !asym) continue;   // runs in the floor half; the roof's mirror is li' = H-1-li
    for (let c = 0; c < W; c++) if ("^vo".includes(r.map[li][c])) { let e = c; while (e + 1 < W && r.map[li][e + 1] === r.map[li][c]) e++; runs.push([li, c, e]); c = e; } }
  for (let i = runs.length - 1; i > 0; i--) { const j = Math.floor(Rr() * (i + 1)); [runs[i], runs[j]] = [runs[j], runs[i]]; }
  let n = 0; const goal = Math.round(runs.length * share);
  for (const [li0, a, b] of runs) { if (n >= goal) break; const li = asym ? li0 : Rr() < 0.5 ? li0 : H - 1 - li0;
    const m = r.map.slice(); m[li] = m[li].slice(0, a) + ".".repeat(b - a + 1) + m[li].slice(b + 1); const z = Object.assign({}, r, { map: m });
    if (!q(z).ok) continue;
    if (r.presses.some((_, k) => q(Object.assign({}, z, { presses: z.presses.filter((_, j) => j !== k) })).ok)) continue;
    r.map = m; n++; }
  if (n) { r.thinned = n; const c = q(r); if (c.path) r.path = c.path; r.planOk = !!c.ok; } }
// a spike's point away from what holds it: "v" on a floor (row 0 or a block under it) with no block over it -> "^", "^"
// under a block with nothing under it (and not on row 0) -> "v". Hitbox-neutral (GD's spike box is centred). -> {map, n}
function portalGuard(key, r, LC2) { const H = r.map.length, W = r.map[0].length; let n = 0;
  const at = (c, q) => q < 0 || q >= H || c < 0 || c >= W ? "#" : r.map[H - 1 - q][c];
  const put = (c, q, ch) => { const m = r.map.slice(); m[H - 1 - q] = m[H - 1 - q].slice(0, c) + ch + m[H - 1 - q].slice(c + 1); return m; };
  const clears = m => { const log = console.log; console.log = () => {}; try { return LC2.planCheck(Object.assign({ key }, r, { map: m })).ok; } catch (e) { return false; } finally { console.log = log; } };
  for (let q = 0; q < H; q++) for (let c = 2; c < W - 2; c++) { if (!"GN".includes(at(c, q))) continue;
    let f = q - 1; while (f >= 0 && at(c, f) === ".") f--;   // the floor surface under it (f = the solid row; -1 = the ground)
    let u = q + 1; while (u < H && at(c, u) === ".") u++;
    for (const [row, ch, sup] of [[f + 1, "^", f], [u - 1, "v", u]]) { if (row === q || row < 0 || row >= H || at(c, row) !== ".") continue;
      if (sup >= 0 && sup < H && !"#".includes(at(c, sup))) continue;   // only on a block (or the ground / the map's roof)
      if (ch === "v" && u >= H) continue;   // nothing to hang from
      const m = put(c, row, ch); if (clears(m)) { r.map = m; n++; } } }
  if (n) r.portalGuards = n; }
function orientHazards(map) { const H = map.length, m = map.map(l => [...l]), at = (c, q) => q < 0 || q >= H ? "." : m[H - 1 - q][c]; let n = 0;
  for (let q = 0; q < H; q++) for (let c = 0; c < m[0].length; c++) { const ch = at(c, q), dn = q === 0 || "#/\\".includes(at(c, q - 1)), up = "#7r".includes(at(c, q + 1)) && at(c, q + 1) !== ".";
    if (ch === "v" && dn && !up) { m[H - 1 - q][c] = "^"; n++; } else if (ch === "^" && up && !dn) { m[H - 1 - q][c] = "v"; n++; } }
  return { map: n ? m.map(l => l.join("")) : map, n }; }
// hazards that sit wrong: a misoriented spike (as orientHazards) or a saw with a block beside it (its round edge cut into
// the block, "a saw merged into a structure"; a saw sunk in a floor or roof, or by a pit's wall, is GD's usual look: not counted).
// -> [{c, r, ch, why}]
// a big saw that cuts into what is next to it: a block, slope or another saw in one of the four cells around it (the
// ground under row 0 counts)
const sawCut = (at, c, q) => [[c - 1, q], [c + 1, q], [c, q - 1], [c, q + 1]].some(([x, y]) => (y < 0) || "#/\\7roqs".includes(at(x, y)) && at(x, y) !== ".");
function hazardFaults(map) { const H = map.length, W = map[0].length, at = (c, q) => q < 0 || q >= H || c < 0 || c >= W ? "." : map[H - 1 - q][c], out = [];
  for (let q = 0; q < H; q++) for (let c = 0; c < W; c++) { const ch = at(c, q), dn = q === 0 || "#/\\".includes(at(c, q - 1)), up = "#7r".includes(at(c, q + 1)) && at(c, q + 1) !== ".";
    if (ch === "v" && dn && !up) out.push({ c, r: q, ch, why: "hanging spike on a floor" });
    else if (ch === "^" && up && !dn) out.push({ c, r: q, ch, why: "floor spike under a roof" });
    else if (ch === "o" && q > 0 && q < H - 1 && at(c, q - 1) !== "#" && at(c, q + 1) !== "#" && (at(c - 1, q) === "#" || at(c + 1, q) === "#")) out.push({ c, r: q, ch, why: "saw in a block's side" }); }
  return out; }
// PORTAL GATES OVER THE CORRIDOR (Evgeni 2026-11-28 on GDLM 78's wave: "wave portal skips. 2 ways, either the path is
// blocked, or make somehow the bound through the whole corridor, scaling or duplicating"): a gravity portal (G / N) the
// generator puts at the player's row is one 2.5-row box in a taller corridor, so a wave (or ship, ufo) could fly past it
// above or below and skip the flip. Each one is stacked over the open cells of its column, up and down to the first
// block, hazard or the map's edge, a copy every 2 rows (the way RobTop's tall gates are built); taking any copy is
// taking it. tools/portalpass.js finds the ones left in a finished level. make() does it for every type (opts.gates false = off).
// (ball and spider keep one portal: Evgeni 2026-11-28, "in these dual gravity modes 'skipping' or trying to skip is common. we
// should block it, but forcing on the whole corridor is bit ugly" -- their skips are blocked by hazards instead, portalGuard)
// UPSIDE DOWN, A SHIP OR WAVE PIECE (Evgeni 2026-11-30: "im missing some more reverse play though"; the mains fly ~17% of their
// time upside down, knowledge/levels/variety.md "Mode share"): opts.ud = as the reversed flappy does it -- the piece made
// UD_LEAD columns shorter coming in on the ground, turned upside down (rows mirrored; spikes, slopes, small spikes and gravity
// portals swapped for their mirror), and in front of it a lead-in with a gravity portal over its whole 2nd column: the ship
// takes it, rises to the roof and flies the mirrored plan hanging from it (held = DOWN). A normal portal over the piece's last
// but one column turns it back. make()'s replay keeps only seeds whose plan clears that way. Pieces with pads (J K T) are not
// mirrored (a pad does not turn over). The wave also keeps its own gravity pair (GEN.wave; typebuild turns it off, o.grav); the ufo has
// GEN.flappy's reverse, the robot its own (o.reverse); the cube its "cube-ud" types.
const UD_SW = { "^": "v", "v": "^", "/": "7", "7": "/", "\\": "r", "r": "\\", "i": "j", "j": "i", "m": "n", "n": "m", "G": "N", "N": "G", a: "e", e: "a", b: "f", f: "b", c: "g", g: "c", d: "h", h: "d" };
const UD_LEAD = 12, UD_MODES = new Set(["ship", "wave"]);
// CORRIDOR ENDS (Evgeni 2026-11-30: "the point of the generation that we start and end in a small corridor of any height (we
// can force the start at least), and even the ending if we just spam generations"): opts.corridor = true | {len, gap} on
// make(). THE START is forced: `len` columns (4, ~0.4 s at 1x) of a lane `gap` rows tall (cube / robot 4, the rest 3) at the
// piece's own start height, floor under it and a roof over it, prepended to the map (presses shifted). THE END is found:
// seeds are made until one's last `len` columns are such a lane with the replayed route level in it (corridorEnd); its roof
// is added there. z.corridors = {start: {row, gap, len}, end: {...} | null}. The join between two pieces is then two lanes
// side by side (typebuild, the ThroughHell thread). Test: node tests/corridorroom.js.
const SOLID = "#/\\7rabcdefgh", HAZ = "^vijmnoqs";
const GROUND = new Set(["cube", "robot", "ball", "spider"]);
const corGap = (mode, o) => (o && o.gap) || (mode === "cube" || mode === "robot" ? 4 : 3);
function corridorStart(q, o = {}) { const m = q.map, H = m.length, W = m[0].length, K = o.len ?? 4, wave = q.mode === "wave", gap = corGap(q.mode, o) + (wave ? 2 : 0), wall = wave ? "D" : "#", at = (c, r) => m[H - 1 - r][c];
  let lo;
  if (GROUND.has(q.mode)) { lo = 0; while (lo < H && SOLID.includes(at(0, lo))) lo++; }
  else { const p0 = q.path && q.path.length ? Math.round(q.path[0][1]) : null; let best = null;
    for (let r = 0; r < H;) { if (SOLID.includes(at(0, r)) || HAZ.includes(at(0, r))) { r++; continue; } let e = r; while (e < H && !SOLID.includes(at(0, e)) && !HAZ.includes(at(0, e))) e++;
      const run = [r, e - 1], hit = p0 != null && p0 >= r && p0 < e; if (!best || hit || (!best.hit && e - r > best.n)) best = { run, n: e - r, hit }; if (hit) break; r = e; }
    if (!best) return q; lo = clamp((p0 != null && best.hit ? p0 : Math.round((best.run[0] + best.run[1]) / 2)) - Math.floor(gap / 2), 1, H - gap - 1); }
  if (lo + gap >= H) { const add = lo + gap - H + 1; return corridorStart(Object.assign({}, q, { map: Array(add).fill(".".repeat(W)).concat(m) }), o); }   // room for the roof: the map grows up
  const rows = m.map((line, i) => { const r = H - 1 - i; let ch = ".";
    if (r < lo) ch = GROUND.has(q.mode) ? "#" : r === lo - 1 ? wall : "."; else if (r === lo + gap) ch = wall; return ch.repeat(K) + line; });
  const shift = v => Array.isArray(v) ? v.map(x => x + K) : v + K;
  const out = Object.assign({}, q, { map: rows, corridors: { start: { row: lo, gap, len: K }, end: null } });
  if (q.presses) out.presses = q.presses.map(shift); if (q.path) out.path = q.path.map(p => [p[0] + K, p[1]]);
  return out; }
// the end: the last K columns a clear lane over one floor (ground modes: the route on it; flying: the route level in it)
function corridorEnd(q, path, o = {}) { const m = q.map, H = m.length, W = m[0].length, K = o.len ?? 4, gap = corGap(q.mode, o), at = (c, r) => r < 0 ? "#" : r >= H ? "." : m[H - 1 - r][c];
  const tail = (path || []).filter(p => p[0] >= W - K - 0.5 && p[0] <= W + 0.5); if (tail.length < 2) return null;
  const ys = tail.map(p => p[1]), y0 = Math.min(...ys), y1 = Math.max(...ys); if (y1 - y0 > 0.6) return null;
  let lo;
  if (GROUND.has(q.mode)) { lo = Math.round(y0); for (let c = W - K; c < W; c++) if (!SOLID.includes(at(c, lo - 1)) && lo > 0) return null; }
  else lo = clamp(Math.round((y0 + y1) / 2) - Math.floor(gap / 2), 1, H - gap - 1);
  if (lo + gap >= H) { if (!GROUND.has(q.mode)) return null; const add = lo + gap - H + 1; return corridorEnd(Object.assign({}, q, { map: Array(add).fill(".".repeat(W)).concat(m) }), path, o); }
  for (let c = W - K; c < W; c++) for (let r = lo; r < lo + gap; r++) if (SOLID.includes(at(c, r)) || HAZ.includes(at(c, r))) return null;
  const rows = m.map(l => [...l]);
  for (let c = W - K; c < W; c++) { if (rows[H - 1 - lo - gap][c] === ".") rows[H - 1 - lo - gap][c] = "#"; if (!GROUND.has(q.mode) && lo > 0 && rows[H - lo][c] === ".") rows[H - lo][c] = "#"; }
  return { map: rows.map(l => l.join("")), end: { row: lo, gap, len: K } }; }
// no seed ended in a lane (the flying modes: a wave never flies level, a ship seldom): one is added after the piece at the
// height the route leaves it, its floor and roof D blocks for the wave (it slides only on those), then checked again
function corridorAppend(q, path, o = {}) { const m = q.map, H = m.length, W = m[0].length, K = o.len ?? 4, wave = q.mode === "wave", gap = corGap(q.mode, o) + (wave ? 2 : 0);
  const tail = (path || []).filter(p => p[0] <= W + 0.5); if (!tail.length) return null; const y = tail[tail.length - 1][1];
  const lo = GROUND.has(q.mode) ? Math.max(0, Math.round(y)) : clamp(Math.round(y) - Math.floor(gap / 2), 1, H - gap - 1);
  const grow = Math.max(0, lo + gap - H + 1), Hn = H + grow, base = Array(grow).fill(".".repeat(W)).concat(m), wall = wave ? "D" : "#";
  const rows = base.map((line, i) => { const r = Hn - 1 - i; let ch = ".";
    if (r < lo) ch = GROUND.has(q.mode) ? "#" : r === lo - 1 ? wall : "."; else if (r === lo + gap) ch = wall; return line + ch.repeat(K); });
  return Object.assign({}, q, { map: rows, corridors: Object.assign({}, q.corridors, { end: { row: lo, gap, len: K, added: true } }) }); }
// A REVERSE CUBE DIES AS SOON AS ONE ON ITS FEET (Evgeni 2026-11-30 on ThroughHell v5.2: "if i die in the reverse mode in the
// cube for example i just die to the top flying a lot of time and its annoying, we need to die sooner if we fall. same as we
// would on the bottom"): where a cube / robot piece plays upside down (from a G portal to the next N), its top row gets a row
// of hanging spikes under a ceiling, the mirror of the pit at its floor, so a missed jump up dies a row past the play.
// tools/falltime.js measures it on a finished level (rules.js "fall time").
function udCeiling(map) { const H = map.length, W = map[0].length, up = new Array(W).fill(false); let u = false;
  for (let c = 0; c < W; c++) { for (let r = 0; r < H; r++) { const ch = map[r][c]; if (ch === "G") u = true; else if (ch === "N") u = false; } up[c] = u; }
  if (!up.some(Boolean)) return map;
  const top = [...map[0]], roof = new Array(W).fill(".");
  for (let c = 0; c < W; c++) if (up[c] || up[Math.max(0, c - 1)]) { if (top[c] === ".") top[c] = "v"; roof[c] = "#"; }
  return [roof.join(""), top.join("")].concat(map.slice(1)); }
function udMake(g, ok) { const W0 = ok.cols ?? 48, wave = g === GEN.wave, LEAD = wave ? (ok.rows ?? 13) + 4 : UD_LEAD;   // the wave climbs at 45 degrees: a column a row
  if (W0 < LEAD + 16) return null;
  const q = g(Object.assign({}, ok, { cols: W0 - LEAD, entry: 0 }));
  if (!q || !q.map || !UD_MODES.has(q.mode) || q.dual || q.map.some(l => /[JKTpkl]/.test(l))) return null;
  const H = q.map.length, W = q.map[0].length, body = q.map.slice().reverse().map(l => [...l].map(ch => UD_SW[ch] || ch));
  for (let i = 0; i < H; i++) if (body[i][W - 2] === ".") body[i][W - 2] = "N";   // back to normal before the way out
  // (the wave comes in on GD's own ground: it dies sliding on a block; the gate covers the lowest 6 rows only: a portal
  // stretched over 12 rows did not fire for a player at its foot in the sim -- objects are found by their centre's place)
  const lead = i => i === 0 || (i === H - 1 && q.mode !== "wave") ? "#".repeat(LEAD) : "." + (H - 1 - i <= 5 ? "G" : ".") + ".".repeat(LEAD - 2);
  // the wave rises to the roof and slides along it (the mirror of its rest on the ground): a wave dies sliding on a block face
  // without a D block (CLAUDE.md Calibration), so D cells line the roof over the lead-in and the open cells under the body's
  // roof up to its first press
  const rows = body.map((l, i) => lead(i) + l.join(""));
  // a tall wave map is flown in a 10-row band set by its portal: the climb takes a wave portal (A, a band mover) on its 45-degree
  // line (row H - 5), so the band is set around the mirrored entry and reaches the roof, not the ground's
  if (q.mode === "wave" && H > 10) { const c = Math.min(LEAD - 4, H - 4), i = H - 1 - (c - 1); if (i > 0 && rows[i][c] === ".") rows[i] = rows[i].slice(0, c) + "A" + rows[i].slice(c + 1); }
  if (q.mode === "wave") { const p0 = Math.ceil([].concat((q.presses || [])[0] ?? 4)[0]) + LEAD, put = (i, c) => { if (rows[i][c] === ".") rows[i] = rows[i].slice(0, c) + "D" + rows[i].slice(c + 1); };
    for (let c = 2; c < Math.min(p0, rows[0].length - 2); c++) { let i = 0; while (i < H - 1 && rows[i][c] !== ".") i++; if (i < H - 1) put(i, c); } }
  return Object.assign({}, q, { map: rows, ud: true,
    presses: (q.presses || []).map(p => Array.isArray(p) ? p.map(x => +(x + LEAD).toFixed(4)) : +(p + LEAD).toFixed(4)),
    path: (q.path || []).map(([c, r]) => [+(c + LEAD).toFixed(2), +(H - 1 - r).toFixed(2)]) }); }
const OPEN_FLY = new Set(["ship", "wave", "ufo", "swing", "robot"]);
// HAZARDS IN PATTERNS, NOT SCATTER (Evgeni 2026-12-02 on GDLM 101's ball, 21.5 s: "prertty ugle structuring. we want some
// patterns instead of randomness. 1 pike 1 saw, 2 spikes 2 saws , 1-2-3-3-2-1 ... this looks very bad especially in a pattern we
// dont play"): every run of 4+ cells along a roof's underside or a floor's top that holds hazards and lies 2+ rows off the
// planned path (so it is dressing, not play) is drawn again as a pattern with about the same density -- full, groups
// 1-2-3-3-2-1 with one gap between them, or every other cell -- centred in the run; a run with saws or small spikes alternates
// spike / saw groups (^ / o under a floor top is a spike, a small saw "s" on it). The piece is checked after it (make()).
// GENERATOR_ISSUES g046; tools/hazpattern.js finds scatter on a finished level.
// WALLS, NOT FLOATING STACKS (Evgeni 2026-12-12, on top levels' shots: "those wall structures, which are just more interesting
// than the block + slopes. can make much cleaner corridors and gameplay"): in each column, everything past the first solid
// above the planned path is grown up to the piece's top row, and everything past the first solid under it down to row 0 --
// a roof becomes a pillar hanging from the top, a floor a wall standing on the bottom, islands become columns. Only cells
// the path never comes near change (the player's own rows, within 1.5 columns of the path), so the plan's corridor is the
// same; the piece is replayed after as always. A side that holds anything but blocks, slopes, hazards or air (portal, orb,
// pad, gravity gate) is left alone. Hazards inside the grown wall become wall. opts.walls === false or GDLM_WALLS=0 = off.
// Unreachable insides are hollowed later (tools/thin.js) and dressed as one fill (tools/structdeco.js).
const WALL_MARGIN = 0.15, WALL_KEEP = new Set([..."#/\\7r^vijmnoqs.D:"]);
function wallFill(map, path) {
  if (!map || !path || path.length < 2) return map;
  const H = map.length, W = map[0].length, g = map.map(l => [...l]), at = (c, r) => g[H - 1 - r][c];
  const lo = new Array(W).fill(Infinity), hi = new Array(W).fill(-Infinity);
  for (const [pc, pr] of path) for (let c = Math.max(0, Math.floor(pc - 1.5)); c <= Math.min(W - 1, Math.ceil(pc + 1.5)); c++) { if (pr < lo[c]) lo[c] = pr; if (pr > hi[c]) hi[c] = pr; }
  let grown = 0;
  for (let c = 1; c < W - 1; c++) { if (!isFinite(lo[c])) continue;
    const r0 = Math.ceil(hi[c] + 1 - WALL_MARGIN), r1 = Math.floor(lo[c] - 1 + WALL_MARGIN);   // path y = the player's bottom row (layoutcheck), the player one row tall
    // up: the first solid at or over r0, then everything over it
    let top = -1; for (let r = Math.max(0, r0); r < H; r++) if (SOLID.includes(at(c, r))) { top = r; break; }
    if (top >= 0) { let ok = true; for (let r = top; r < H; r++) if (!WALL_KEEP.has(at(c, r))) { ok = false; break; }
      if (ok) for (let r = top + 1; r < H; r++) { const ch = at(c, r); if (ch === "." || HAZ.includes(ch)) { g[H - 1 - r][c] = "#"; grown++; } } }
    let bot = -1; for (let r = Math.min(H - 1, r1); r >= 0; r--) if (SOLID.includes(at(c, r))) { bot = r; break; }
    if (bot >= 0) { let ok = true; for (let r = bot; r >= 0; r--) if (!WALL_KEEP.has(at(c, r))) { ok = false; break; }
      if (ok) for (let r = bot - 1; r >= 0; r--) { const ch = at(c, r); if (ch === "." || HAZ.includes(ch)) { g[H - 1 - r][c] = "#"; grown++; } } } }
  if (!grown) return map;
  const out = g.map(l => l.join("")); Object.defineProperty(out, "wallGrown", { value: grown, enumerable: false }); return out;
}
function hazPattern(map, path, zone = null) {   // zone(c): a column that takes no hazard (a wave's grace rooms, g196)
  const H = map.length, W = map[0].length, g = map.map(l => [...l]), at = (c, r) => r < 0 ? "#" : r >= H || c < 0 || c >= W ? "." : g[H - 1 - r][c];
  const near = new Set(); for (const p of path || []) { const c0 = Math.floor(p[0]); for (let c = c0 - 1; c <= c0 + 2; c++) for (let d = -1; d <= 1; d++) near.add(c + "," + Math.round(p[1] + d)); }
  if (!path || !path.length) return map;
  let changed = 0;
  for (const [hz, back] of [["^", -1], ["v", 1]]) for (let r = 0; r < H; r++) { let c = 0;
    while (c < W) { const ok = q => !(zone && zone(q)) && at(q, r + back) === "#" && ".^vqs".includes(at(q, r)) && !near.has(q + "," + r);
      if (!ok(c)) { c++; continue; } let e = c; while (e + 1 < W && ok(e + 1)) e++;
      const L = e - c + 1, n = [...Array(L)].filter((_, i) => at(c + i, r) !== ".").length;
      const saws = [...Array(L)].map((_, i) => at(c + i, r)).filter(ch => ch === "q" || ch === "s"), saw = saws.length ? (saws.filter(x => x === "q").length >= saws.length / 2 ? "q" : "s") : null;
      if (L >= 4 && n >= 1) { const d = n / L; let pat;
        if (d >= 0.7) pat = Array(L).fill(1);
        else { // symmetric group sequences (1-2-3-3-2-1, 1-2-3-2-1, 2-2, ...) with gaps of 1 (2 when sparse), whole ones only, the
          // one closest to the run's density, centred
          let best = null;
          for (const G of [[1, 2, 3, 3, 2, 1], [1, 2, 3, 2, 1], [1, 2, 2, 1], [1, 3, 1], [2, 3, 2], [2, 2], [3, 3], [1, 1], [1], [2], [3]]) for (const gap of [1, 2, 3]) for (let rep = 1; rep <= 8; rep++) {
            const seq = []; for (let k = 0; k < rep; k++) for (const gsz of G) { if (seq.length) for (let i = 0; i < gap; i++) seq.push(0); for (let i = 0; i < gsz; i++) seq.push(1); }
            if (seq.length > L) break; const dd = seq.filter(Boolean).length / L, sc = Math.abs(dd - d) + 0.02 * (L - seq.length) / L;
            if (!best || sc < best.sc) best = { sc, seq }; }
          const pad = L - best.seq.length; pat = Array(Math.floor(pad / 2)).fill(0).concat(best.seq, Array(Math.ceil(pad / 2)).fill(0)); }
        // with saws in the run: spike groups and saw groups take turns (1 spike 1 saw, 2 spikes 2 saws ...)
        let grp = 0; for (let i = 0; i < L; i++) { if (i && pat[i] && !pat[i - 1]) grp++;
          const want = !pat[i] ? "." : saw && grp % 2 ? saw : hz; if (g[H - 1 - r][c + i] !== want) { g[H - 1 - r][c + i] = want; changed++; } } }
      c = e + 1; } }
  return changed ? g.map(l => l.join("")) : map;
}
// the air runs in a gravity / size portal's column that do not touch the portal: walled (see make(): SEALED GATES)
function sealGates(map) {
  const H = map.length, rows = map.map(l => l.split("")), at = (c, r) => rows[H - 1 - r][c], P = new Set(["G", "N", "I", "S"]); let n = 0;
  for (let c = 0; c < rows[0].length; c++) { let has = false; for (let r = 0; r < H; r++) if (P.has(at(c, r))) has = true; if (!has) continue;
    // runs of air ('.') in the column; a run touching a portal letter is the gate's own, the rest are ways round it
    for (let r = 0; r < H;) { if (at(c, r) !== ".") { r++; continue; } let e = r; while (e + 1 < H && at(c, e + 1) === ".") e++;
      const touch = (r > 0 && P.has(at(c, r - 1))) || (e + 1 < H && P.has(at(c, e + 1)));
      if (!touch) for (let y = r; y <= e; y++) { rows[H - 1 - y][c] = "#"; n++; }
      r = e + 1; } }
  return { map: n ? rows.map(l => l.join("")) : map, n };
}
function gateFill(map, mode) {
  if (mode === "ball" || mode === "spider") return map;
  if (mode === "dual") return map;   // a dual's G / N pairs are per half: a stack would cross into the other half (dual staircase died)
  const H = map.length, rows = map.map(l => l.split("")), at = (c, r) => r < 0 || r >= H ? null : rows[H - 1 - r][c];
  for (let r = 0; r < H; r++) for (let c = 0; c < rows[0].length; c++) { const ch = at(c, r); if (ch !== "G" && ch !== "N" && ch !== "I" && ch !== "S") continue;   // size portals too (the wave's mini stretch)
    if (at(c, r - 1) === ch || at(c, r + 1) === ch || at(c, r - 2) === ch || at(c, r + 2) === ch) continue;   // already a gate
    // ONE NORMAL PORTAL, STATIC (Evgeni 2026-11-30: "in the cube stairpath, lets make the portals normal size and not moving";
    // the whole open run used to be stretched, then typebuild made the stretched ones follow the player): the gate is the
    // portal's own 3 rows round the cell the generator put on its path (sampleOf: a run of 3 = scale 1). opts.tall = the old run.
    // ... but in a flying mode's big open space a moving portal is fine (Evgeni 2026-11-30: "in the flying or wave, ufo (and even
    // robot), its fine to do something in big open space", "and swing yeah"): there the run stays whole (6+ rows), stretched,
    // and typebuild makes it one portal that follows the player
    let lo = r, hi = r; { let a = r, b = r; while (at(c, a - 1) === ".") a--; while (at(c, b + 1) === ".") b++; if (b - a + 1 <= 5 || OPEN_FLY.has(mode) && b - a + 1 >= 6) { lo = a; hi = b; } }   // a corridor of 5 rows or less: the whole run (x1.67 at most), so no held jump passes it (gencheck pass)
    if (gateFill.tall) { while (at(c, lo - 1) === ".") lo--; while (at(c, hi + 1) === ".") hi++; } else { if (at(c, lo - 1) === ".") lo--; if (at(c, hi + 1) === ".") hi++; }
    // the whole open run in its column (Evgeni 2026-11-28 on a stack of copies: "will need to worry about visuals of such
    // portal chain"): sampleOf turns a run of one portal letter into ONE portal stretched over it (scale y), not copies
    for (let y = lo; y <= hi; y++) rows[H - 1 - y][c] = ch; }
  return rows.map(l => l.join(""));
}
// per type: his ratings at one tier, very hard 0.55, hard 0.75, a bit too hard 0.9 (cube = 1)
const TYPE_EASE = { "my-mwz7nxue": 0.55, "my-mwz1637w": 0.55, "my-mwz1890c": 0.55, fly: 0.75, "my-mwz1s7po": 0.75, flappy: 0.75, ball: 0.9, "my-mwz8kaem": 0.9 };
// FORCED INPUTS (2026-12-02, Evgeni 2026-12-01: "generating something good ... without just generating tons and throwing"):
// an input is added to a plan that clears, then a hazard goes where LEAVING IT OUT takes the player -- on the old plan's
// path, 1.4+ rows off the new one -- so the new click is forced (gencheck's unforced test fails it out), never fake cps.
// The click first, the hazard where the wrong press lands: presses-first, as every generator. Mounted spikes only (a block
// under or over the cell); a small saw in the air only for flying modes. Kept when the new plan clears and the old one dies.
// Returns { map, presses, path, at: [col, row] } or null. Used for the empty ends of non-cube types (TAIL FILL below).
const FLYING_MODES = new Set(["ship", "wave", "ufo", "swing"]);
// lazy rides are closed in these (ball and spider since 2026-12-22, g211: GDLM 110 v25's spider flipped up and down over bare
// floor at 47.5 s and its ball at 21 s, 3 taps each a player could leave out; only the flying modes were closed)
const SLIDE_MODES = new Set([...FLYING_MODES, "ball", "spider"]), EDGE_MODES = new Set(["ball", "spider"]);
const FORCE_ALL = new Set(["ship", "wave", "ufo", "spider", "robot"]);   // the modes genfirst found unforced presses in (cube and ball had none)
function forceInput(key, r, LC2, presses2, p0, o2 = {}) {
  const H = r.map.length, W = r.map[0].length, quietPC = (presses, map) => { const log = console.log; console.log = () => {}; try { return LC2.planCheck(Object.assign({ key }, r, { map, presses }), { every: 2 }); } finally { console.log = log; } };
  const cw = quietPC(presses2, r.map); if (!cw || !cw.ok || !cw.path || !cw.path.length) return null;
  const rowAt = (path, c) => { let b = null, d = 1e9; for (const q of path) { const e = Math.abs(q[0] - c); if (e < d) { d = e; b = q; } } return b && d < 0.6 ? b[1] : null; };
  // the wrong plans that must die: leaving the new input(s) out (the old plan), and o2.alts (a dip with only its first half ...)
  let m = r.map; const at = (c, q) => q < 0 || q >= H || c < 0 || c >= W ? "#" : m[H - 1 - q][c], placed = [];
  for (const wrong of [r.presses, ...(o2.alts || [])]) {
    const co = quietPC(wrong, m); if (!co || !co.path || !co.path.length) return null; if (!co.ok) continue;   // already dies
    const cands = [], GZ = graceZone(Object.assign({}, r, { map: m }));   // (never in a transition's grace zone, g177: Hellgate v13's smooth ship)
    for (let c = Math.ceil(p0) + 1; c <= W - 1; c++) { if (GZ(c)) continue; const rw = rowAt(cw.path, c + 0.5), ro = rowAt(co.path, c + 0.5); if (rw == null || ro == null || Math.abs(rw - ro) < (o2.minDev || 1.4)) continue;
      const q = Math.round(ro); if (q < 0 || q >= H || at(c, q) !== ".") continue;
      const ch = at(c, q - 1) === "#" ? "^" : at(c, q + 1) === "#" ? "v" : (o2.air ?? FLYING_MODES.has(r.mode)) ? "q" : null; if (!ch) continue;
      if (cw.path.some(([x, y]) => Math.abs(x - (c + 0.5)) <= 1.2 && Math.abs(y - q) < 1.15)) continue;
      cands.push({ c, q, ch }); }
    cands.sort((a, b) => Math.abs(a.c - (p0 + 2)) - Math.abs(b.c - (p0 + 2)));
    if (!cands.length && o2.why) o2.why.push("nocand");
    let ok = false;
    for (const { c, q, ch } of cands.slice(0, o2.tries || 4)) { const m2 = m.slice(); m2[H - 1 - q] = m2[H - 1 - q].slice(0, c) + ch + m2[H - 1 - q].slice(c + 1);
      const n = quietPC(presses2, m2); if (!n || !n.ok) continue; const old = quietPC(wrong, m2); if (old && old.ok) continue;
      m = m2; placed.push([c, q]); ok = true; break; }
    if (!ok) { if (cands.length && o2.why) o2.why.push("nofit"); return null; } }
  const n = quietPC(presses2, m); if (!n || !n.ok) return null;
  return { map: m, presses: presses2, path: n.path, at: placed }; }
// a hold plan ([press, release] pairs) with the button's state turned over at column p for the rest of the piece
function toggleFrom(presses, p, W) { const q = presses.map(x => x.slice()), on = q.find(x => x[0] <= p && p < x[1]);
  if (on) { if (p - on[0] < 0.6) return null; on[1] = p; return q.filter(x => x[0] < p); }
  return q.filter(x => x[1] <= p).concat([[p, W + 3]]); }
// a hold plan with a dip at column p: the button's state turned over at p and back at p + d (a side switch and back); null when
// it comes within 0.6 columns of another input
function dipAt(presses, p, d) { const q = presses.map(x => x.slice()).sort((a, b) => a[0] - b[0]), on = q.find(x => x[0] <= p && p < x[1]), near = v => q.some(x => Math.abs(x[0] - v) < 0.6 || Math.abs(x[1] - v) < 0.6);
  if (near(p) || near(p + d)) return null;
  if (on) { if (p + d >= on[1] - 0.6) return null; const i = q.indexOf(on); q.splice(i, 1, [on[0], p], [p + d, on[1]]); return q; }
  if (q.some(x => x[0] > p && x[0] < p + d + 0.6)) return null; q.push([p, p + d]); return q.sort((a, b) => a[0] - b[0]); }
// SHIP CLICKS, EACH FORCED (2026-12-02; GENERATOR_ISSUES.md "data notes": 96% of the bar corridor's seeds came in under the
// tier's presses a second, typebuild's most common throw for it; waiting less before each switch gave the presses but 83% of
// them unforced): while a ship piece's plan is under its tier's pace (SHIP_PPS, a goal; the limit a build scores by is tools/partpace.js), the longest
// stretch with no input gets a side switch and back (dipAt), forced by a spike where riding on takes the ship (forceInput).
// Each kept only if the plan clears with it and dies without it. r.busyFill = how many were added
const SHIP_PPS = { easy: 0.65, normal: 0.9, hard: 1.17, harder: 1.37, insane: 1.56, extreme: 1.82 };
function shipBusy(key, r, LC2, tier, sp, exit) {
  const W = r.map[0].length, secs = W / (COLS_PER_SEC * sp), name = Object.keys(TIERS).reduce((a, k) => TIERS[k] <= tier + 1e-9 ? k : a, "easy"), want = SHIP_PPS[name] * secs;
  let added = 0; const tried = new Set();
  for (let it = 0; it < 12 && r.presses.length < want; it++) {
    const ev = [0, ...r.presses.flat().filter(x => x <= W), W].sort((a, b) => a - b), gaps = [];
    for (let i = 0; i + 1 < ev.length; i++) if (ev[i + 1] - ev[i] >= 5 * sp && !tried.has(ev[i].toFixed(2))) gaps.push([ev[i], ev[i + 1]]);
    if (!gaps.length) break; gaps.sort((a, b) => (b[1] - b[0]) - (a[1] - a[0])); const [g0, g1] = gaps[0]; tried.add(g0.toFixed(2));
    let done = false;
    for (const f of [0.35, 0.5, 0.25, 0.65]) { const p = +(g0 + f * (g1 - g0)).toFixed(2); if (p < 3 || p > W - 3) continue;
      for (const d of [2.5, 3.5, 1.8].map(x => x * sp)) { if (exit != null && p + d > W - 9) continue;   // a door out asked: no dip in the last 9 columns (one there threw the ship 6 rows off its door, 2026-12-13)
        const pr2 = dipAt(r.presses, p, +d.toFixed(2)); if (!pr2) continue;
        // held there: the dip's second half (pressed again at p + d) must be forced too -- released at p and never pressed again dies
        const held = r.presses.some(x => x[0] <= p && p < x[1]), half = held ? pr2.filter(x => !(x[0] > p && x[0] <= p + d + 1e-6)) : null;
        const fz = forceInput(key, r, LC2, pr2, p, { tries: 3, alts: half ? [half] : [] });
        if (fz) { r.map = fz.map; r.presses = fz.presses; if (fz.path && fz.path.length) r.path = fz.path; added++; done = true; break; } }
      if (done) break; } }
  if (added) r.busyFill = added; return added; }
// EVERY PLANNED CLICK FORCED (2026-12-02, tools/genfirst.js over 6 seeds x 3 tiers: 16 of 18 fly pieces and 9 of 18 bar-corridor
// ships had planned holds a player can leave out and still clear, gencheck "unforced", up to 71% of a piece's presses: fake cps
// and a free piece): each planned input that can be dropped gets a hazard where the plan without it goes (forceInput), kept only
// when the plan still clears; r.forced = how many were made forced, r.unforcedLeft = how many could not be
function forceAll(key, r, LC2) {
  const quietOk = presses => { const log = console.log; console.log = () => {}; try { const c = LC2.planCheck(Object.assign({ key }, r, { presses }), { every: 8 }); return !!(c && c.ok); } finally { console.log = log; } };
  let n = 0, left = 0, gone = 0;
  for (let i = 0; i < r.presses.length; i++) { const drop = r.presses.filter((x, j) => j !== i); if (!drop.length || !quietOk(drop)) continue;
    const p = Array.isArray(r.presses[i]) ? r.presses[i][0] : r.presses[i];
    // a spike where leaving it out goes 1.4+ rows off the plan; else one where it goes 1+ row off (a smaller move, still a real one)
    let why = [], f = forceInput(key, Object.assign({}, r, { presses: drop }), LC2, r.presses, Math.max(0, p - 0.5), { tries: 4, why });
    if (!f) f = forceInput(key, Object.assign({}, r, { presses: drop }), LC2, r.presses, Math.max(0, p - 0.5), { tries: 4, minDev: 1.0 });
    if (f) { r.map = f.map; if (f.path && f.path.length) r.path = f.path; n++; continue; }
    // A CLICK THAT CHANGES NOTHING IS TAKEN OUT (2026-12-04, tools/unforced.js on 48 layoutstats runs: 25 of the 26 presses left
    // skippable had no spot for a blocker -- leaving them out moved the run under 1 row in the piece, 18 of them in its last 5
    // columns, a press the next piece absorbs): the plan without it clears (quietOk above), so it goes, never a fake click.
    // Taken out only when the replay without it still clears in full (every: 2), the path replayed again.
    const c = (() => { const log = console.log; console.log = () => {}; try { return LC2.planCheck(Object.assign({ key }, r, { presses: drop }), { every: 2 }); } finally { console.log = log; } })();
    // ... and only when the piece still LEAVES as it did (the last 1.5 columns of the path within half a row, the same side up):
    // a spider / ufo whose last flip goes came out on the other surface and the next piece's join died (layoutstats 2026-12-04)
    const W = r.map[0].length, tail = pp => (pp || []).filter(q => q[0] > W - 1.5 && q[0] <= W), t0 = tail(r.path), t1 = tail(c && c.path);
    const same = t0.length > 0 && t1.length > 0 && t0.every(a => { const b = t1.reduce((u, v) => Math.abs(v[0] - a[0]) < Math.abs(u[0] - a[0]) ? v : u); return Math.abs(b[0] - a[0]) < 0.4 && Math.abs(b[1] - a[1]) < 0.5; });
    if (c && c.ok && c.path && c.path.length && same) { r.presses = drop; r.path = c.path; gone++; i--; continue; }
    left++; (r.unforcedWhy = r.unforcedWhy || []).push(p + ":" + (why[0] || "check")); }
  if (n) r.forced = n; if (gone) r.unforcedDropped = gone; if (left) r.unforcedLeft = left; return n; }
// LAZY SLIDES CLOSED IN THE GENERATOR (2026-12-05, g094: the Hellgate 1:30 build's "flying on the grounds" ship let a held or
// let-go button skip 3-4 presses four times; typebuild's seed polish blocked slides only where a full solve of the seed found
// them, and the layout lab / layoutstats never did): a flying piece's own plan is replayed (lib/planreplay.js, raw), tools/slides.js
// holds / lets go from each input, and a slide that lives through 3+ planned presses gets a spike where it runs off the route
// (blockSlide: on a block, by tier SLIDE_OFF from the route, never on a ship's cliff edge), kept while the plan clears and
// the slides skip fewer presses; up to 4 rounds. r.slidesClosed = spikes kept, r.slidesLeft = presses still skippable that way.
// node only (the page has no slides.js); typebuild's polish still runs after it on the solved seed.
const SLIDE_OFF = { easy: 75, normal: 75, hard: 75, harder: 75, insane: 52, extreme: 40 };
function blockSlide(map, q, minOff = 40, noEdge = false) { return blockSlides(map, q, minOff, noEdge, 1)[0] || null; }
// every blocker that could close slide q, best first (2026-12-12, g135: closeSlides tried only the first and gave up when it broke
// the plan, so 4 of 8 my-mwz1s7po pieces at insane / extreme kept slides with 34-131 cells of room off the route)
function blockSlides(map, q, minOff = 40, noEdge = false, max = 6, noAir = false) {
  const H = map.length, cells = (q.cells || []).filter(([c, r, off]) => r >= 0 && r < H && map[H - 1 - r][c] === "." && (off == null || off >= minOff));
  if (!cells.length) return [];
  // a spike stands on something (Evgeni 2026-11-30, ThroughHell at 74%: "a reversed spike" -- this put a hanging spike in mid
  // air): a cell with a block over it (hanging) or under it / the floor (standing) first, the middle one of those; with none,
  // the middle cell gets a one-block holder on its base side. tools/spikebase.js checks every level for the rest.
  const at = (c, r) => r < 0 ? "#" : r >= H ? "." : map[H - 1 - r][c], sol = ch => "#/\\7".includes(ch);
  const mount = ([c, r]) => at(c, r + 1) === "#" ? "v" : at(c, r - 1) === "#" ? "^" : null;   // a block, never a slope (Evgeni 2026-12-01: "a spike cannot be on a slope like this")
  const mid = cells[Math.floor(cells.length / 2)], held = cells.filter(m => mount(m)).sort((a, b) => Math.abs(a[0] - mid[0]) - Math.abs(b[0] - mid[0]));
  const out = [], seen = new Set(), add = (c, r, ch, hold) => { const k = c + "," + r; if (seen.has(k) || out.length >= max) return; seen.add(k);
    const g = map.map(l => [...l]); g[H - 1 - r][c] = ch; if (hold) { const rb = ch === "v" ? r + 1 : r - 1; if (rb >= 0 && rb < H && at(c, rb) === ".") g[H - 1 - rb][c] = "#"; }
    // pointing away from what holds it (GDLM 78's flappy had a hanging spike standing on the floor): same box, flipped
    out.push(orientHazards(g.map(l => l.join(""))).map); };
  // ship: never on a cliff edge or by a slope (Evgeni 2026-12-01: "in ship corridors, we dont have spikdes on the edge of a
  // cliff"; sectiongen shipEdgeCells), and never a free spike with a holder (that holder is a new edge)
  if (noEdge) { const ok = m => { const t = map.map(l => [...l]); t[H - 1 - m[1]][m[0]] = mount(m); return !shipEdgeCells(t.map(l => l.join(""))).some(([c, r]) => c === m[0] && r === m[1]); };
    for (const m of held.filter(ok)) add(m[0], m[1], mount(m));
    if (noAir) return out;   // (a piece with structures of its own: crownMaps, never a saw in the air)
    // (2026-12-05, g094: a ship's roof-riding slide often has no block cell to hang a spike from that is not a cliff edge or
    // by a slope; a small saw floating in the slide's way, the cells beside, over and under it empty, blocks it the way the mains' air saws do)
    const free = ([c, r]) => [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].every(([dc, dr]) => c + dc >= 0 && c + dc < map[0].length && at(c + dc, r + dr) === ".");
    const air = cells.filter(free).sort((a, b) => (b[2] || 0) - (a[2] || 0) || Math.abs(a[0] - mid[0]) - Math.abs(b[0] - mid[0]));
    // (spread along the slide: the farthest-off cell of each column first, so a saw that clips the route is followed by one further on)
    const byCol = new Map(); for (const m of air) if (!byCol.has(m[0])) byCol.set(m[0], m);
    const cols = [...byCol.values()].sort((a, b) => (b[2] || 0) - (a[2] || 0));
    for (const m of cols) add(m[0], m[1], "q");
    return out; }
  for (const m of held) add(m[0], m[1], mount(m));
  if (!noAir) add(mid[0], mid[1], q.input === "hold" ? "v" : "^", true);
  return out;
}
// THE STRUCTURES CLOSE THEIR OWN SLIDES (Evgeni 2026-12-23: "random saws", "a lot of spikes on the air"): a smooth flying piece's walls
// kill, so what a held button lives on is the top of a structure (r.isles). Its tip row turns to spikes standing on it; no loose block
// or saw is put in the air for it. -> maps, the structure nearest the slide's cells first
function crownMaps(map, isles, q) { const H = map.length, cs = (q.cells || []).map(c => c[0]), out = [], lo = Math.min(...cs), hi = Math.max(...cs);
  const near = p => { const m = p.c + p.w / 2; return !cs.length ? 0 : m >= lo - 3 && m <= hi + 3 ? Math.min(...cs.map(c => Math.abs(c - m))) : 99; };
  for (const p of isles.slice().sort((u, v) => near(u) - near(v)).slice(0, 4)) { const g = map.map(l => [...l]), up = p.up, dy = up ? -1 : 1; let row = -1, k = up ? H - 1 : 0; const solid = y => { let n = 0; for (let c = p.c; c < p.c + p.w; c++) if (g[y] && /[#\/\\7r]/.test(g[y][c] || "")) n++; return n; };
    for (; k >= 0 && k < H && solid(k); k += dy) row = k; if (row < 0 || row === (up ? H - 1 : 0)) continue; let any = false;
    for (let c = p.c; c < p.c + p.w; c++) if (/[#\/\\7r]/.test(g[row][c] || "") && g[row - dy][c] === "#") { g[row][c] = up ? "^" : "v"; any = true; }
    if (any) out.push(g.map(l => l.join(""))); }
  return out; }
// THE WAVE'S OWN TEETH (2026-12-24, wave insane: a held button rode the flat roof past 7-16 presses, and no spike was allowed there: a flat
// stretch of a wave's roof is short, so every spot is by a slope or a cliff's end): one more tooth of the kind its floors are made of, two
// slopes hanging from the roof (standing on the floor when the button is let go), where the ride is. A wave dies flying into a slope, so
// the ride ends there, and the flight goes round it as round the others. -> maps, the middle of the slide first
function toothMaps(map, q, minOff, max = 4) { const H = map.length, at = (c, r) => (map[H - 1 - r] || "")[c], up = q.input === "hold" ? 1 : -1, off = new Map((q.cells || []).map(([c, r, o]) => [c + "," + r, o]));
  const all = (q.cells || []).filter(([c, r, o]) => o >= minOff && off.has((c + 1) + "," + r) && [c, c + 1].every(x => at(x, r) === "." && at(x, r + up) === "#")), mid = (q.cells || [])[(q.cells || []).length >> 1];
  return all.sort((a, b) => Math.abs(a[0] - mid[0]) - Math.abs(b[0] - mid[0])).slice(0, max).map(([c, r]) => { const g = map.map(l => [...l]); [g[H - 1 - r][c], g[H - 1 - r][c + 1]] = up > 0 ? ["7", "r"] : ["/", "\\"]; return g.map(l => l.join("")); }); }
// a slide is looked for from every 0.1 s of the plan, not only its own presses (tools/slides.js o.every; GDLM 110 v3: the level's route
// pressed elsewhere and found 4 ship / ufo slides the pieces never showed)
// (a ball / spider that skips 2 presses rode straight past a flip and its flip back: already lazy; the flying modes keep 3)
const SLIDE_EVERY = 24, SLIDE_ROUNDS = 8;
function slidesOfPlan(r) { let PR, SL, GD, SJ;
  try { PR = require("../lib/planreplay.js"); SL = require("./slides.js"); GD = require("./io.js").GD; SJ = require("../lib/scenejoin.js"); } catch (e) { return null; }
  // the way out as the level's join makes it (planreplay o.exitGate): the wall's gate round the row the plan leaves at, 2 rows either
  // side out of a ship / ufo (typebuild's grace gate, g121), 1 out of the rest, open past it (g122)
  const W0 = r.map[0].length, H0 = r.map.length, last = (r.path || []).filter(q => q[0] <= W0).slice(-1)[0];
  const fr = last ? Math.round(last[1]) : null, sp = /^(ship|ufo)$/.test(r.mode) ? 2 : 1;
  const exitGate = fr != null && r.mode !== "cube" ? { a: Math.max(0, fr - sp), b: Math.min(H0 + 2, Math.max(fr + sp, sp > 1 ? fr + 1 : fr)) } : null;
  const log = console.log; console.log = () => {}; let rp; try { rp = PR.replay(r, { GD, SJ }, { raw: true, every: 1, exitGate }); if (exitGate && (!rp || !rp.ok)) rp = PR.replay(r, { GD, SJ }, { raw: true, every: 1 }); } catch (e) { rp = null; } finally { console.log = log; }
  if (!rp || !rp.ok || !rp.world) return null;
  const ev = []; for (const e of rp.events) if (typeof e === "number") ev.push({ tick: e, type: "press" }, { tick: e + 1, type: "release" }); else ev.push(e);
  ev.sort((a, b) => a.tick - b.tick);
  const run = GD.run(rp.world, ev), p0 = run.path, x0 = Math.round(rp.path.length ? 0 : 0), W = r.map[0].length, H = r.map.length;
  // the piece's column 0 in world units: where the replay's path says column 0 is
  const L = PR.level(r, SJ), X0 = L.x0;
  let out; try { out = SL.slides(GD, rp.world, ev, p0, { paths: true, every: SLIDE_EVERY, min: EDGE_MODES.has(r.mode) ? 2 : 3 }); } catch (e) { return null; }
  for (const q of out) { q.cells = (q.pts || []).filter(([x, y, ry]) => ry != null && Math.abs(y - ry) >= 40).map(([x, y, ry]) => [Math.floor(x / 30 - X0), Math.floor(y / 30), Math.round(Math.abs(y - ry))])
    .filter(([c, rr]) => c >= 2 && c < W - 2 && rr >= 0 && rr < H); delete q.pts; }
  return out.filter(q => q.x0 - X0 >= 0 && q.x0 - X0 < W); }
// o.from: no blocker before that column; o.ok(z): one more condition on a map with a blocker (the ball / spider's windows)
function closeSlides(key, r, LC2, tierName, o = {}) {
  // (a long slide counts for more than two half as long: a blocker in the middle of a wave's roof ride only cut it in two, which left as many
  // presses skippable, so eight rounds gained nothing and all were dropped again: wave insane, 16 of its presses, 2026-12-24)
  const weigh = l => l.reduce((a, q) => a + q.skipped * q.skipped, 0);
  let sl = slidesOfPlan(r); if (!sl) return 0; let lazy = weigh(sl), n = 0;
  // a blocker often moves a slide a moment later instead of ending it (GDLM 110 v3's ufo: blocked from 2.4 s, the hold from
  // 2.6 s rode past it), so a round that leaves as many presses skippable is kept too and the next round blocks the moved
  // slide; the best state seen wins, so blockers that ended nothing are dropped again
  let best = { map: r.map, path: r.path, lazy, sl, n: 0 }, cur = { map: r.map, path: r.path };
  for (let round = 0; lazy && round < SLIDE_ROUNDS; round++) {
    // each slide (most presses first) and each blocker for it (best first) until one keeps the plan and leaves no more skippable;
    // one that lowers it wins at once, an equal one is kept only when nothing lowers it (2026-12-12, g135)
    let got = null;
    const GZc = graceZone(Object.assign({}, r, { map: cur.map }));   // (no blocker in a transition's grace zone, g177)
    for (const q0 of sl.slice().sort((a, b) => b.skipped - a.skipped).slice(0, 2)) { const q = Object.assign({}, q0, { cells: (q0.cells || []).filter(([c]) => !GZc(c) && !(c < o.from)) }); const own = Array.isArray(r.isles), off = SLIDE_OFF[tierName] ?? 40, noEdge = r.mode === "ship" || r.mode === "wave";
      let blk = blockSlides(cur.map, q, off, noEdge, 4, own); if (!blk.length && off > 40) blk = blockSlides(cur.map, q, Math.max(40, off * 0.7), noEdge, 4, own);   // (a slide that keeps near the route: a third closer)
      for (const m2 of (own ? crownMaps(cur.map, r.isles, q) : r.mode === "wave" ? toothMaps(cur.map, q, 40) : []).concat(blk)) {
      const log = console.log; console.log = () => {}; let c; try { c = LC2.planCheck(Object.assign({ key }, r, { map: m2 }), { every: 2 }); } finally { console.log = log; }
      if (!c || !c.ok) continue;
      const sl2 = slidesOfPlan(Object.assign({}, r, { map: m2 })); if (!sl2) continue; const l2 = weigh(sl2);
      if (l2 > lazy) continue;
      if (o.ok && !o.ok(Object.assign({}, r, { map: m2 }))) continue;
      if (!got || l2 < got.l2) got = { m2, c, sl2, l2 }; if (l2 < lazy) break; }
      if (got && got.l2 < lazy) break; }
    if (!got) break;
    const { m2, c, sl2, l2 } = got;
    cur = { map: m2, path: c.path && c.path.length ? c.path : cur.path }; sl = sl2; lazy = l2; n++;
    if (lazy < best.lazy) best = { map: cur.map, path: cur.path, lazy, sl, n }; }
  r.map = best.map; r.path = best.path; n = best.n; lazy = best.sl.reduce((a, q) => a + q.skipped, 0);
  if (n) r.slidesClosed = n; if (lazy) r.slidesLeft = lazy; return n; }
// WRONG LANDINGS CLOSED IN THE GENERATOR (2026-12-02; GENERATOR_ISSUES.md: the stair path's "unplanned landings" on 28 of 65 seeds,
// a jump timed earlier or later landing on a lattice block or the end platform the plan never stands on, and running on from
// there -- typebuild's landskip fixer patched them after the build, which Evgeni asked to stop): the piece's own plan is checked
// by tools/landskip.js (each press moved up to 0.2 s), and each block top it finds gets a spike (on the face the wrong jump lands
// on), kept when the plan still clears. "Wrong blocks carry hazards" is the stair path's own idea, made exact. r.landsClosed
const LAND_CLOSE = new Set(["my-mwz1637w", "staircase", "opencube", "my-mwz2haf0", "entrance"]);   // the types tools/landskip.js found them in (8 seeds at hard: stair path 3, staircase 4, entrance 4, opencube 3, 2haf0 1; none in closecube, robot, ball, spider)
// NO PREJUMP IN A PIECE (2026-12-07, GDLM 110 v7: make.js found two prejumps in the built level -- the cube-ud stair path at
// block 105.5 and the ball at 169.7 -- and no generator check looked for them; tools/genprejump.js: 4 of 12 ball pieces, 4 of
// 12 my-mwz8kaem, 1 of 12 staircase at normal / hard). Each ground-mode press of the piece's own plan is judged by
// tools/sightread.js (the thing that ends its window within 1.5 blocks of the player at its latest moment). A flagged one is
// closed by a blocker, the one kind of pass allowed after the plan: (a) the hazard that kills the press made a little LATE
// goes (it ended the window too far ahead: a saw over the ball's spike, a spike on the step after a step-up), or (b) a spike
// where the run WITHOUT the press first lands after walking off (a lower step that is a trap), so the walk-off dies in its
// fall and the ledge is the cue. Each kept when the plan still clears and the piece has fewer prejumps; up to 4 rounds.
// r.prejumpsClosed = blockers kept, r.prejumpsLeft = flagged presses left. node only.
const PREJUMP_MODES = new Set(["cube", "robot", "ball", "spider"]);
function closePrejumps(key, r, LC2) {
  let GP; try { GP = require("./genprejump.js"); } catch (e) { return 0; }
  let pj = GP.prejumpsOf(r); if (!pj || !pj.length) return 0;
  let n = 0;
  const ok = map => { const log = console.log; console.log = () => {}; try { const c = LC2.planCheck(Object.assign({ key }, r, { map }), { every: 2 }); return c && c.ok ? c : null; } finally { console.log = log; } };
  // the blockers the tier asked for stay: a removal that opens a gap to spam or a hold (tools/blockers.js) is not kept (the
  // stair path's head-height saws over each next step are its hold blockers AND what ended its jumps 2.7 blocks early)
  const blocked = map => { try { const PR = require("../lib/planreplay.js"), SJ = require("../lib/scenejoin.js"), { GD } = require("./io.js"), BK = require("./blockers.js");
      const log = console.log; console.log = () => {}; let rp; try { rp = PR.replay(Object.assign({}, r, { map }), { GD, SJ }, { raw: true, every: 1 }); } finally { console.log = log; }
      if (!rp || !rp.ok) return -1; const ev = []; for (const e of rp.events) if (typeof e === "number") ev.push({ tick: e, type: "press" }, { tick: e + 1, type: "release" }); else ev.push(e);
      ev.sort((a, b) => a.tick - b.tick); const b = BK.blockersOf(GD, rp.world, ev); return b.rows.filter(q => q.spam || q.hold).length; } catch (e) { return -1; } };
  const b0 = blocked(r.map);
  for (let round = 0; round < 8 && pj.length; round++) {
    const H = r.map.length, W = r.map[0].length, at = (c, q) => q < 0 ? "#" : q >= H || c < 0 || c >= W ? "." : r.map[H - 1 - q][c];
    const set = (map, c, q, ch) => { const m = map.slice(); m[H - 1 - q] = m[H - 1 - q].slice(0, c) + ch + m[H - 1 - q].slice(c + 1); return m; };
    const tries = [];
    // a spike whose tip points into a block 1-2 rows on (typebuild's polish takes those out as "pointing into a platform")
    const facing = (c, q, hang) => { const d = hang ? -1 : 1, so = ch => "#/\\7".includes(ch); return so(at(c, q + d)) || (at(c, q + d) === "." && so(at(c, q + 2 * d))); };
    for (const p of pj) {
      const HZ = "^vqsojnmij", k = p.lateKiller; if (k && k.col >= 0 && k.col < W && k.row >= 0 && k.row < H && HZ.includes(at(k.col, k.row))) { tries.push(set(r.map, k.col, k.row, "."));
        // (a row of 2-3 such hazards: the late press meets the next one of the row, so the row goes together)
        let a = k.col, b = k.col; while (a - 1 >= 0 && HZ.includes(at(a - 1, k.row)) && b - a < 2) a--; while (b + 1 < W && HZ.includes(at(b + 1, k.row)) && b - a < 2) b++;
        if (b > a) { let m = r.map; for (let c = a; c <= b; c++) m = set(m, c, k.row, "."); tries.push(m); }
        // (or moved on along its row / a row up: a hold blocker over the next step still stops the held re-jump there, and
        // the late take-off passes under it -- the stair path's head-height saws)
        const ch = at(k.col, k.row); for (const [dc, dr] of [[1, 0], [2, 0], [1, 1], [2, 1], [3, 0]]) { const c2 = k.col + dc, q2 = k.row + dr;
          if (c2 < W - 1 && q2 < H && at(c2, q2) === "." && at(c2, q2 - 1) !== "#" ) tries.push(set(set(r.map, k.col, k.row, "."), c2, q2, ch)); } }
      const L = p.land; if (L) for (const c of [L.col - 1, L.col, L.col + 1]) { const q = L.row, base = L.hang ? at(c, q + 1) : at(c, q - 1);
        if (c >= 1 && c < W - 1 && q >= 0 && q < H && at(c, q) === "." && base === "#" && !facing(c, q, L.hang)) { tries.push(set(r.map, c, q, L.hang ? "v" : "^")); break; } }
      // THE WALK-OFF LANDS BY A GUARD (g132, GDLM 110 v10: the stair path spaced from the block edge): a late press walks off
      // and lands on a block whose first cell holds a free saw (the guard), and dies on it ~1.7 blocks past the window's end.
      // That saw becomes a spike mounted on the block at the landing (still a hold blocker in the same cell), so the walk-off
      // dies where it lands
      if (L) for (const c of [L.col, L.col + 1, L.col + 2]) { const q = L.row, base = L.hang ? at(c, q + 1) : at(c, q - 1);
        if (c >= 1 && c < W - 1 && q >= 0 && q < H && "qso".includes(at(c, q)) && base === "#" && !facing(c, q, L.hang)) tries.push(set(r.map, c, q, L.hang ? "v" : "^")); }
      // or that block is a WRONG lattice block (a small blob the plan never stands on): it goes, with the hazards on its play
      // side, so the walk-off falls on into the pit (or the roof's spikes upside down) and dies in the fall -- a ledge cue
      if (L) for (const c of [L.col, L.col + 1]) { const q = L.row, bq = L.hang ? q + 1 : q - 1; if (bq < 0 || bq >= H || at(c, bq) !== "#") continue;
        const cells = blob(r.map, c, bq, 3); if (!cells) continue; let m = r.map;
        for (const [bc, by] of cells) { m = set(m, bc, by, "."); const hq = L.hang ? by - 1 : by + 1; if (hq >= 0 && hq < H && "qso^vijmn".includes(at(bc, hq))) m = set(m, bc, hq, "."); }
        tries.push(m); break; } }
    let kept = false; const DBG = ENV.PJDBG ? (...x) => process.stderr.write(x.join(" ") + "\n") : () => {};
    DBG("round", round, "pj", JSON.stringify(pj), "tries", tries.length);
    if (ENV.PJDBG) { const p0 = pj[0]; if (p0 && p0.land) for (let q = H - 1; q >= 0; q--) DBG(String(q).padStart(2), r.map[H - 1 - q].slice(Math.max(0, p0.land.col - 6), p0.land.col + 6)); }
    for (const m of tries) { const c = ok(m); if (!c) { DBG(" try: plan dies"); continue; }
      const r2 = Object.assign({}, r, { map: m, path: c.path && c.path.length ? c.path : r.path }), pj2 = GP.prejumpsOf(r2);
      if (!pj2 || pj2.length >= pj.length) { DBG(" try: prejumps", pj2 && pj2.length); continue; }
      if (b0 > 0 && blocked(m) < b0) { DBG(" try: blockers lost"); continue; }
      r.map = m; if (c.path && c.path.length) r.path = c.path; pj = pj2; n++; kept = true; break; }
    if (!kept) break; }
  if (n) r.prejumpsClosed = n; if (pj && pj.length) r.prejumpsLeft = pj.length; return n; }
function closeLandings(key, r, LC) {
  const log = console.log; console.log = () => {}; let c; try { c = LC.check(Object.assign({ key, noNatural: true }, r)); } finally { console.log = log; }
  if (!c || !c.ok || !c.levelStr || !c.events) return 0;
  const { GD } = require("./io.js"), LSK = require("./landskip.js"), H = r.map.length, W = r.map[0].length;
  let found; try { found = LSK.landings(GD.parseLevel(c.levelStr), c.events, { x0: (c.x0 + 0.5) * 30, x1: (c.x0 + W - 0.5) * 30 }).list; } catch (e) { return 0; }
  const ok = map => { const l = console.log; console.log = () => {}; try { return !!LC.planCheck(Object.assign({ key }, r, { map })).ok; } finally { console.log = l; } };
  let n = 0;
  for (const q of found.slice(0, 6)) { const col = Math.round(q.x / 30 - 0.5) - c.x0, row = q.row; if (col < 0 || col >= W) continue;
    const at = (cc, rr) => rr < 0 || rr >= H ? "#" : r.map[H - 1 - rr][cc];
    for (const [rr, ch] of [[row + 1, "^"], [row - 1, "v"]]) { if (rr < 0 || rr >= H || at(col, rr) !== "." || at(col, row) !== "#") continue;
      const m = r.map.slice(); m[H - 1 - rr] = m[H - 1 - rr].slice(0, col) + ch + m[H - 1 - rr].slice(col + 1);
      if (ok(m)) { r.map = m; n++; break; } } }
  if (n) r.landsClosed = n; return n; }
// THE DOOR OUT, CLOSED LOOP (Evgeni 2026-12-13: "just fix those joins before anything ... no patches. any generator bug we
// regenerate"): a flying piece asked for an exit row is checked where its finished path really leaves (after every pass that
// adds clicks or hazards), and made again aimed off by the miss (same seed, 0.7 of the miss, up to 3 more times); the closest
// one is kept and carries exitMiss (rows). GDLM 113 v15: the ufo left at row 1 asked for 4, the ship at 0 asked for 5.
const DOOR_TYPES = new Set(["fly", "shipmoves", "smoothship", "flappy", "wave", "my-mwz1s7po"]);
// the types whose flight does not read the exit asked: asking again makes the same piece again (2026-12-23: a 143-column smooth
// ship came out at row 4.03 for asks 5, 5.7 and 6.4, 13-22 s each time)
const EXIT_AS_FLOWN = new Set(["smoothship"]);
// NO WAVE INPUT UNDER THE FAIRNESS FLOOR (g193, Hellgate 1:34 v23 s5 at 33-35 s: tools/fairness.js flagged a wave tap at 146 ms
// and a release at 117 ms as unfair; tools/winspread.js: 3 of 4 hard wave pieces had a press under 150 ms, median tightest
// 142): in node, a wave piece's player windows (presses AND releases, lib/difficulty.js) are measured once it is made; one
// under WAVE_FLOOR_MS (= fairness.js TH.WAVE_MS) makes the same piece again with the hugged corridor a fifth of a row looser
// (hugWave clearAdd), up to 3 times, and the loosest-floored one is kept. opts.waveFloor: false = off
const WAVE_FLOOR_MS = 150;
function waveWins(key, z) { if (typeof window !== "undefined" || typeof require !== "function") return null;
  try { return pieceActions(key, z).filter(a => a.mode === "wave").map(a => Math.round(a.ms)); } catch (e) { return null; } }
function make(key, opts = {}) {
  let z = make0(key, opts);
  if (z && (z.changes || /^step(ball|spider|cube|robot)$/.test(key)) && module.exports.keepGrace) z = module.exports.keepGrace(key, z);   // (a size change inside a click-by-click piece: tools/stepgen.js)
  // (an orb a later pass left a way round, a side way that kills late: tools/closeways.js closes them on the finished piece)
  if (z && opts.closeWays !== false && !opts.draft && typeof window === "undefined" && typeof require === "function") z = require("./closeways.js").closeWays(key, z);
  if (key === "motifwave") return z;   // (it does not read clearAdd: three more makes gave the same piece each time, 3/4 of a wave pool's time; 2027-01-02)
  if (!z || z.mode !== "wave" || z.dual || opts.waveFloor === false || opts._waveFloor || !z.planOk || typeof window !== "undefined") return z;
  let ms = waveWins(key, z), min = ms && ms.length ? Math.min(...ms) : null; if (min == null || min >= WAVE_FLOOR_MS) return z;
  for (let k = 1; k <= 3; k++) { const add = (+opts.clearAdd || 0) + 0.2 * k, q = make0(key, Object.assign({}, opts, { clearAdd: add, _waveFloor: true }));
    if (!q || !q.planOk) continue; const m2 = waveWins(key, q), mn = m2 && m2.length ? Math.min(...m2) : null;
    if (mn != null && mn > min) { z = q; min = mn; z.waveFloor = { clearAdd: add, minMs: mn }; } if (min >= WAVE_FLOOR_MS) break; }
  return z; }
function make0(key, opts = {}) {
  if (opts.exit != null && !opts._doorLoop && DOOR_TYPES.has(key)) { let best = null, ask = +opts.exit;
    for (let k = 0; k < 4; k++) { const z = make(key, Object.assign({}, opts, { exit: ask, _doorLoop: true })); if (!z) { if (!best) return z; break; }
      const W = z.map && z.map[0] ? z.map[0].length : 0, end = (z.path || []).filter(q => q[0] <= W).pop(), miss = end ? end[1] - opts.exit : null;
      if (miss == null) return best || z;
      if (!best || Math.abs(miss) < Math.abs(best.exitMiss)) { best = z; best.exitMiss = +miss.toFixed(2); }
      if (Math.abs(miss) <= 0.75 || EXIT_AS_FLOWN.has(key)) break; ask = ask - 0.7 * miss; }
    return best; }
  const g = GEN[key]; if (!g) throw new Error("no generator for " + key + " (have " + KEYS.join(", ") + ")");
  const o = {}; /* opts.replayer: see THE PAGE VERIFIES TOO */ for (const k of ["cols", "rows", "seed", "bpm", "beatCols", "speed", "speedGates", "entry", "exit", "runFloor", "runMode", "runRoof", "runPost", "runShift", "paceMul", "roomAdd", "air", "gap", "flyCap", "flyH0", "flyR0", "split", "pits", "same", "steps", "quickFlip", "ballTight", "orbHops", "orbs", "orbTaps", "clear", "clearAdd", "zoom", "swingAmp", "drift", "airAdd", "snake", "dashes", "exitFloor", "exitRoof", "exitEase", "islands", "legs", "gravGates", "phrases", "hand", "slack"]) if (opts[k] != null) o[k] = k === "runMode" ? String(opts[k]) : +opts[k];   // ("exit" was missing until 2026-12-13: every o.exit aim, the ship's too, never reached a generator)
  if (Array.isArray(opts.motifs)) o.motifs = opts.motifs.slice(); if (opts.gapRows != null) o.gapRows = +opts.gapRows;   // motifwave (tools/wavemotif.js)
  if (Array.isArray(opts.gateKinds)) o.gateKinds = opts.gateKinds.slice();   // a list of names: +list was NaN, so the brief's gate order never reached smoothship / smoothswing and no piece could be cached (g200, 2026-12-21)
  if (typeof opts.base === "string") o.base = opts.base;   // dual: the section type it is a dual of
  if (opts.design && typeof opts.design === "object") o.design = opts.design;   // the section designer's knobs (tools/stepgen.js)
  if (Array.isArray(opts.segments)) o.segments = opts.segments;   // a designer plan along one piece (tools/stepgen.js)
  if (opts.gates === false) o.gates = false;
  if (opts.smooth === false) o.smooth = false;   // smoothswing: the grid walls (tools/smoothfly.js)
  // DUAL STYLES (Evgeni 2026-11-28, "for starters"): 1 same mode, symmetrical; 2 different modes, the same clicks; 3 same
  // mode, some hazards missing on one side; 4 different modes, some missing; (5, 6 intertwined: not yet)
  const DS = +opts.dualStyle || 0; if (typeof opts.top === "string") o.top = opts.top;
  // a top mode picked by hand wins over the style (Evgeni 2026-11-28: "even if i pick different mode in the duals sometimes
  // its the same"): 1 -> 2, 3 -> 4 (5, the swap, is same-mode only: it says so)
  const pick = o.top && o.top !== "same";
  if (pick && (DS === 1 || DS === 3)) { /* keep the picked top */ } else if (DS === 1 || DS === 3) o.top = "same"; else if ((DS === 2 || DS === 4) && (!o.top || o.top === "same")) o.top = "auto";
  if (DS === 1 || DS === 2) opts = Object.assign({}, opts, { thin: 0 });
  if (DS === 5) { o.swap = 1; o.top = "same"; }
  if (opts.reset === false || opts.reset === "false" || opts.reset === 0 || opts.reset === "0") o.reset = false;   // dual: no reset lane in a long flying dual
  if (Array.isArray(opts.beats)) o.beats = opts.beats;   // a song's beats in the section (seconds, or {t, s})
  if (opts.holds != null) o.holds = String(opts.holds);   // "allow" | "block": a held button riding the taps (default by tier)
  if (opts.reverse != null) o.reverse = opts.reverse === true || opts.reverse === "true" || opts.reverse === 1;   // upside down (flappy so far)
  if (opts.tier != null) o.tier = isNaN(+opts.tier) ? opts.tier : +opts.tier;
  // EASE BY TYPE (Evgeni 2026-11-30, playing the tower: spider / stair path / swing "very hard", ship corridor / ufo "hard",
  // ball "a bit too hard early", cube staircases "all ok"): one tier must feel alike in every mode, so a type's numeric tier
  // is scaled by TYPE_EASE before it builds; `ease: false` = the raw tier. tools/secbalance.js --gen shows the spread.
  // REVERSE WAVE ONLY AT EXTREME (Evgeni 2026-11-30 after Thumper v2: "reverse wave bit too hard, lets keep it only for extreme
  // for now"): below extreme a wave is never mirrored upside down (opts.ud) and carries no gravity pair of its own (o.grav)
  // opts.knobTier: the tier ASKED by name when the caller passes a calibrated number (layoutstats / typebuild): gravity and the
  // reverse wave go by it, as orbs and blockers do (a calibrated ship at harder is numeric tier 0: it had no gravity at all)
  const knob = typeof opts.knobTier === "string" && TIERS[opts.knobTier] != null ? TIERS[opts.knobTier] : null;
  if (key === "wave") { const d0 = knob != null ? knob : o.tier == null ? 0.2 : typeof o.tier === "number" ? o.tier : TIERS[o.tier] ?? 0.2;
    if (d0 < TIERS.extreme && !opts.reverseWave) { o.grav = false; opts = Object.assign({}, opts, { ud: false, grav: false }); } }
  // the tier as asked, before the ease: the corridor's room and wall margin go by the label (WIDEN, WALL_M)
  if (o.tier != null) o.tier0 = typeof o.tier === "number" ? o.tier : TIERS[o.tier] ?? 0.2;
  if (knob != null) o.knobD = knob;   // the click-by-click types (tools/stepgen.js) gate gravity and speed by it
  // MEASURED TIERS (tools/tiercalib.js, Evgeni 2026-12-04 "for all modes"): a tier given by NAME becomes the numeric tier that
  // makes this type's sections score in the middle of that tier's difficulty v2 band (knowledge/tier_calib.json); the ease below
  // is then skipped. A number, `calib: false` or a type with no row keep the old way.
  const calD = typeof o.tier === "string" && opts.calib !== false ? calibTier(key, o.tier, opts.ud) : null;
  if (typeof o.tier === "string" && opts.tierName == null) opts = Object.assign({}, opts, { tierName: o.tier });   // the named tier's timing target stays known (robot cap / roof)
  if (calD != null) { o.tier = calD; o.calibrated = true; opts = Object.assign({}, opts, { tier: o.tier, ease: false }); }
  if (o.tier != null && opts.ease !== false && !(typeof process !== "undefined" && process.env && process.env.GDLM_EASE === "0") && TYPE_EASE[key] != null) { const d0 = typeof o.tier === "number" ? o.tier : TIERS[o.tier] ?? 0.2;
    o.tier = +(d0 * TYPE_EASE[key]).toFixed(3); opts = Object.assign({}, opts, { tier: o.tier }); }
  if (typeof opts.replayer === "function") o.replayer = opts.replayer;   // the real-physics replay, for generators that sim inside (robot)
  if (opts.pageSim) o.pageSim = true;   // as the page runs it: no layoutcheck inside the generators (tests, gencheck --page)
  // NEVER A DYING PIECE (Evgeni 2026-11-28: "any failing generation of physics is obviously a bug"): in node every
  // presses-first piece is replayed in lib/physics.js (layoutcheck planCheck, inside its joins, ~0.3-1 s) and, if its plan
  // dies, made again from the next seeds (up to 8); the replay becomes the drawn path. opts.verify === false skips it
  // (the browser has no layoutcheck and keeps the first piece, the planner's path). A piece whose 8 tries all die comes
  // back with planOk false and planDies {col, row, why}.
  let LC = null; if (opts.verify !== false) try { LC = require("./layoutcheck.js"); if (typeof LC.planCheck !== "function") LC = null; } catch (e) { LC = null; }
  // CHECKED AT ITS SPEED IN NODE TOO (2026-12-03, Evgeni's layout lab: spider corridors at 2x failed 11 of 12 seeds in the page,
  // 0 of 20 in node -- layoutcheck plays z.speedName and node never set it, so every node check of a 2x / 3x piece ran at 1x)
  const SPN = opts.speedName || speedName(opts.speed);
  if (LC && SPN !== "1x") { const L0 = LC; LC = Object.assign({}, L0, { planCheck: (z, oo) => L0.planCheck(Object.assign({ speedName: SPN }, z), oo) }); }
  // THE PAGE VERIFIES TOO (Evgeni 2026-11-28, deaths near the start on a song's hits: stairpath seed 73794 at col 6.9): with
  // no layoutcheck (the browser, or node's page mode) a `replayer` (lib/planreplay.js replay in the real physics, given by
  // the caller) plays the role of planCheck: a piece whose plan dies is made again from the next seeds, as in node
  const RP = !LC && typeof opts.replayer === "function" ? opts.replayer : null;
  // gravity by tier (g075) for the generators that plan it in their flight (GEN.fly so far): changes per 10 s
  const gravRate = opts.gravity === false ? 0 : opts.gravity ?? (() => { const d = knob ?? o.tier0 ?? (typeof opts.tier === "number" ? opts.tier : TIERS[opts.tier] ?? 0.2); let best = 0; for (const k of Object.keys(GRAV_RATE)) if (TIERS[k] != null && TIERS[k] <= d + 1e-9) best = GRAV_RATE[k]; return best; })();
  if (GRAV_PLANNED.has(key)) o.gravRate = gravRate; if (ENV.GRAVDBG) console.error("gravRate", key, gravRate, o.tier0, opts.tier);
  let r = null;
  if (LC || RP) o._check = z => { if (LC) { const log = console.log; console.log = () => {}; try { return LC.planCheck(z); } finally { console.log = log; } } return RP(z); };
  const CO = opts.corridor ? (typeof opts.corridor === "object" ? opts.corridor : {}) : null; let firstOk = null;
  for (let k = 0; k < (LC || RP ? (CO ? CO.tries ?? 16 : 8) : 1); k++) { const ok = Object.assign({}, o); if (k) ok.seed = (o.seed ?? 1) + 7919 * k;
    let q = (opts.ud && udMake(g, ok)) || g(ok); if (q && q.map && !q.free && opts.gates !== false && !(typeof process !== "undefined" && process.env && process.env.GDLM_GATES === "0")) q.map = gateFill(q.map, q.dual ? "dual" : q.mode);
    if (q && q.map && !q.dual && !q.top && !q.steps && (q.mode === "cube" || q.mode === "robot")) q.map = udCeiling(q.map);
    if (q && q.map && !q.free && !q.dual && !q.steps && opts.hazPattern !== false && !(typeof process !== "undefined" && process.env && process.env.GDLM_HAZPAT === "0")) q.map = hazPattern(q.map, q.path, q.mode === "wave" ? graceZone(q, o.speed) : null);
    if (opts.corridor && q && q.map && !q.dual) q = corridorStart(q, typeof opts.corridor === "object" ? opts.corridor : {});
    if (!LC && !RP) { r = q; break; }
    // a seed with no plan after one that has one goes on to the next seed (it once threw away a planned piece whose replay died)
    if (!q || !q.presses) { if (!r) r = q; continue; }
    let c; if (LC) { const log = console.log; console.log = () => {}; try { c = LC.planCheck(Object.assign({ key }, q)); } finally { console.log = log; } }
    else { try { c = RP(Object.assign({ key }, q)); } catch (e) { c = null; } if (!c || c.err) { r = q; break; } }   // a replayer that can't run: keep the piece as made
    if (c.ok || !r || !r.presses) { r = q; if (c.path && c.path.length) { const own = q.path || [], last = c.path[c.path.length - 1][0];
        // a replay that ends with the level a little before the piece's end (nothing after the last pole) goes on with the
        // planner's own path there, so the drawn path reaches the end (the page reads a short path as a failed generation)
        r.path = c.ok ? c.path.concat(own.filter(p => p[0] > last + 0.1)) : c.path; r.pathFrom = "replay"; } r.planOk = !!c.ok; if (k) r.seedUsed = ok.seed;
      if (!c.ok) r.planDies = { col: c.dieCol, row: c.dieRow, why: c.why }; else delete r.planDies; }
    // the end corridor: keep making seeds until one ends in a lane (CO.tries, 16); none -> the first piece that clears
    if (c.ok && CO && r.corridors) { const e = corridorEnd(r, c.path, CO); if (e) { r.map = e.map; r.corridors = Object.assign({}, r.corridors, { end: e.end }); break; }
      if (!firstOk) firstOk = r; r = null; continue; }
    if (c.ok) break; }
  if (CO && (!r || !r.planOk) && firstOk) r = firstOk;
  if (CO && r && r.corridors && !r.corridors.end && r.planOk && o._check && r.path) { const a = corridorAppend(r, r.path, CO);
    if (a) { let c2 = null; try { c2 = o._check(Object.assign({ key }, a)); } catch (e) {} if (c2 && c2.ok) { r = Object.assign(a, { path: c2.path, planOk: true }); } } }
  // walls (wallFill): grown around the REPLAYED route, then the piece replayed again; kept only when the plan still clears
  if (r && r.map && r.planOk && r.path && r.path.length > 1 && !r.dual && !r.steps && o._check && opts.walls !== false && !(typeof process !== "undefined" && process.env && process.env.GDLM_WALLS === "0")) {
    const m2 = wallFill(r.map, r.path);
    if (m2 !== r.map) { let c2 = null; try { c2 = o._check(Object.assign({ key }, r, { map: m2 })); } catch (e) { c2 = null; }
      if (c2 && c2.ok) { r.wallGrown = m2.wallGrown; r.map = m2.slice(); if (c2.path && c2.path.length) r.path = c2.path; } else r.wallFailed = true; } }
  // flying and the rest: held all the way, no press, then each input; one that nothing forces stays (it shapes the path)
  // the forced-press passes below in the page too (Evgeni 2026-11-28, robot platforms 66425: "im asking if in the page i get
  // these. because this is a no click skip"): with no layoutcheck the real-physics replayer stands in for planCheck, so the
  // catalogue's 🎲 pieces get the same hazards that force each click as node's
  const LC2 = LC || (RP ? { planCheck: (z, oo) => { try { const c = RP(z, oo || {}); return c && !c.err ? c : { ok: false, path: [] }; } catch (e) { return { ok: false, path: [] }; } },
    solve: typeof opts.solver === "function" ? opts.solver : undefined } : null);   // opts.solver: the page's solver (lib/planreplay.js solve), for the orb skip test
  // DEAD TIME IS PLANNED, NOT LEFT OVER (Evgeni 2026-12-01: "i dont get it we are not generating to clicks plan?"; tower v23's floors
  // 2-3 failed the 1.6 s end gap on 21 of 22 tries): the passes below that take out a click nothing forces never open a gap past
  // the limits -- inside the piece opts.maxGapS (1.2 s) between presses, opts.maxTailS (0.5 s) from the last press to the exit --
  // first a closer blocker is tried for that click (the extreme pass, a row off the plan), then the click stays and is counted
  // (r.keptForTime); typebuild's dead-time limits pass it on (brief maxGap / maxTail)
  const SPD = +opts.speed || 1, GAPC = (opts.maxGapS ?? 1.2) * COLS_PER_SEC * SPD, TAILC = (opts.maxTailS ?? 0.5) * COLS_PER_SEC * SPD;
  const deadOK = (P, i) => { const st = q => [].concat(q)[0], en = q => [].concat(q).slice(-1)[0], W0 = r && r.map ? r.map[0].length : 0;
    const before = i > 0 ? en(P[i - 1]) : 0, after = i + 1 < P.length ? st(P[i + 1]) : W0;
    return i + 1 < P.length ? after - before <= GAPC : W0 - before <= TAILC; };
  // a click the drop would leave a gap for: one more try to force it with a closer blocker (no wall margin for that one spot)
  const forceHard = (rr, i) => { const wm = Object.getOwnPropertyDescriptor(rr, "_wallM"); if (!wm) return false; delete rr._wallM;
    try { return unhold(key, rr, LC2, i) !== false; } finally { Object.defineProperty(rr, "_wallM", wm); } };
  // ONE-COLUMN PITS ARE NO HAZARD (Evgeni 2026-11-28, a spike down a 1-wide gap in the floor with the plan jumping it: "this
  // is a death in the simu? i dont think it is in the game"): a cube or robot walks over a 30-unit gap (sim and game agree),
  // so the spike in it asked for a free click. The spike goes on top of the gap (block under it) where the plan clears,
  // else the gap is filled
  if (LC2 && !r) return null;   // (every try came out empty: no piece -- the passes below read r; was a TypeError in typebuild)
  if (LC2 && r.presses && r.planOk && ["cube", "robot"].includes(r.mode) && !r.dual && opts.force !== false) onePits(key, r, LC2);
  // NO SPIKE ON A CLIFF EDGE IN A SHIP CORRIDOR (Evgeni 2026-12-01: "there is like a mega impossible ship corridor. lets do
  // so that in ship corridors, we dont have spikdes on the edge of a cliff ( if you slide the slope you done instantly die )
  // ... when we generate ship just without those on the edge of the cliff spikes ( in both directions )"): every floor or roof
  // spike within 2 columns of a slope or of the end of what holds it is taken out (taking a hazard out never breaks the plan),
  // BEFORE the blockers below, which then place theirs off the edges only (unhold: r._noEdge)
  if (r && r.map && r.mode === "ship" && !r.dual) { const e = shipEdgeCells(r.map); if (e.length) { const g = r.map.map(l => [...l]), H = r.map.length;
    for (const [c, row] of e) g[H - 1 - row][c] = "."; r.map = g.map(l => l.join("")); r.edgeSpikes = e.length; } }
  if (r && (r.mode === "ship" || r.mode === "wave") && !r.dual) { const d0 = o.tier0 ?? 0.2; Object.defineProperty(r, "_wallM", { value: WALL_M(d0), enumerable: false, configurable: true }); if (r.mode === "ship") Object.defineProperty(r, "_noEdge", { value: true, enumerable: false, configurable: true }); }
  if (LC2 && r.presses && r.planOk && r.mode !== "cube" && opts.force !== false) { unhold(key, r, LC2); unhold(key, r, LC2, -2);
    // ship: NO LONG SLIDE (Evgeni 2026-11-28: "the ship has a lot of places it could slide, as these are slopes, need to
    // block full sliding from being possible (like holding or releasing completely skipping a lot of gameplay)"): from every
    // 6th column, the plan then the button held (or let go) to the end must die within 8 columns
    if (r.mode === "ship") for (let a = 2; a < r.map[0].length - 10; a += 6) for (const hold of [true, false]) unhold(key, r, LC2, { from: a, hold });
    for (let i = 0; i < r.presses.length; i++) { const u = unhold(key, r, LC2, i), pc = [].concat(r.presses[i])[0];
      // the last tap at the way out that nothing can force (the join after takes the player either way): left out
      // unless the route then ends within a block of a hazard (gencheck "end")
      if (u === false && i === r.presses.length - 1 && i > 0 && pc > r.map[0].length - 5 && !Array.isArray(r.presses[i])) {
        const W = r.map[0].length, H = r.map.length, z2 = Object.assign({}, r, { presses: r.presses.slice(0, -1) });
        const log = console.log; console.log = () => {}; let c; try { c = LC2.planCheck(Object.assign({ key }, z2)); } finally { console.log = log; }
        const nearHaz = (c.path || []).some(([pc2, pr]) => pc2 >= W - 3 && pc2 <= W && [-1, 0, 1].some(dc => [-1, 0, 1].some(dr => /[\^vosq]/.test((r.map[H - 1 - Math.round(pr + dr)] || "")[Math.round(pc2 - 0.5 + dc)] || ""))));
        if (c.ok && !nearHaz && !deadOK(r.presses, i) && forceHard(r, i)) { r.forcedForTime = (r.forcedForTime || 0) + 1; continue; }
        if (c.ok && !nearHaz && !deadOK(r.presses, i)) { r.keptForTime = (r.keptForTime || 0) + 1; continue; }
        if (c.ok && !nearHaz) { r.presses = z2.presses; r.path = c.path; r.dropped = (r.dropped || 0) + 1; if (r.plainClicks != null) r.plainClicks--; } } }   // (the plain twin's exit tap would go the same way)
    // NO FREE CLICK LEFT (Evgeni 2026-11-28, a ship dual whose late click the catalogue rang red, "whats the circle surrounded
    // with red": a no-click skip): an input nothing above could force is left out when the piece still clears without it and
    // no gap of more than 12 columns opens (a longer one would be a slide); the page rings only what is left
    if (["ship", "wave", "ufo", "swing"].includes(r.mode)) for (let pass = 0; pass < 3; pass++) { let any = false;
      for (let i = r.presses.length - 1; i >= 0 && r.presses.length > 2; i--) {
        const P = r.presses, st = q => [].concat(q)[0], en = q => [].concat(q).slice(-1)[0];
        const gap = (i + 1 < P.length ? st(P[i + 1]) : r.map[0].length) - (i > 0 ? en(P[i - 1]) : 0); if (gap > 12) continue;
        if (!deadOK(P, i)) { if (forceHard(r, i)) r.forcedForTime = (r.forcedForTime || 0) + 1; else r.keptForTime = (r.keptForTime || 0) + 1; continue; }   // the dead-time limits: see deadOK
        const z2 = Object.assign({}, r, { presses: P.filter((_, k) => k !== i) });
        const log = console.log; console.log = () => {}; let c; try { c = LC2.planCheck(Object.assign({ key }, z2)); } finally { console.log = log; }
        if (c && c.ok) { r.presses = z2.presses; if (c.path && c.path.length) r.path = c.path; r.dropped = (r.dropped || 0) + 1; any = true; } }
      if (!any) break; }
    // ball / spider (Evgeni 2026-11-28, played in GD: "if you can just not click and it passes you to the next clicks then
    // thats a skip"): a flip and its flip back left out together must die too
    if (["ball", "spider"].includes(r.mode)) for (let i = 0; i + 1 < r.presses.length; i++) unhold(key, r, LC2, i, i + 1); }
  if (LC2 && r.presses && r.planOk && !r.dual && (r.mode === "ship" || r.mode === "wave") && opts.hazFill !== false && !r.isles)   // (a smooth ship flies round structures of its own, not saws strewn between them: Evgeni 2026-12-23, "these random saws in the ship also look meh")
    hazFill(key, r, LC2, o.tier0 ?? (typeof opts.tier === "number" ? opts.tier : TIERS[opts.tier] ?? 0.2));
  if (r.mode === "robot" && o.knobD != null) r.asKnob = o.knobD;   // the tier as asked, for the passes below (timed(): a robot's releases)
  if (LC2 && r.presses && r.planOk && !r.dual && opts.blockers > 0) r.blockers = blockers(key, r, LC2, Math.min(1, +opts.blockers), o.seed, roomFloor(opts));
  // release windows (opts.releaseWin; Evgeni 2026-11-30: "you click and have to release not to jump again ... from a blue orb
  // close to the ground its sometimes really really hard"): how long each press may stay down, for typebuild's seed score
  if (LC2 && r.presses && r.planOk && !r.dual && opts.releaseWin) r.release = releaseWins(key, r, LC2, opts.speed || 1);
  // (the page has no layoutcheck: its real-physics replayer checks the thinning there, LC2)
  if (LC2 && r.presses && r.planOk && r.dualBase && opts.thin !== 0) dualThin(key, r, LC2, opts.thin != null ? +opts.thin : 0.4);
  // EXTRAS (Evgeni 2026-11-28: "with pads, with orbs, with portals, with dashes ... control how much ... not all at once"):
  // opts.extras = {pads: 0..1, ...}; pads first, in the cube types. Before an orb / pad goes into a mode, ask
  // tools/orbmatrix.js works(mode, thing): the wave ignores jump orbs and jump pads (knowledge/orb_modes.json)
  if (LC2 && r.presses && r.planOk && r.mode === "cube" && orbWorks(r.mode, "yellow pad") && opts.extras && opts.extras.pads > 0) withPads(key, r, LC2, +opts.extras.pads, o.seed ?? 1);
  if (LC2 && r.presses && r.planOk && r.mode === "cube" && orbWorks(r.mode, "yellow orb") && opts.extras && opts.extras.orbs > 0) withOrbs(key, r, LC2, +opts.extras.orbs, o.seed ?? 1);
  // click-by-click ball / spider pieces place few orbs of their own (their jump-orb actions rarely keep the tier's window:
  // g169, Evgeni 2026-12-14 "i want some more orb play in sections"): orbClicks tops them up on their existing clicks
  const stepOrbs = r && r.steps && (r.mode === "ball" || r.mode === "spider") && (r.orbClicks || []).length < Math.round(+opts.orbs * (r.map[0] || "").length / 10);
  // (not in a smooth ship round its structures: its open air always leaves a way past an orb, so the pass took a third of the
  // piece's time and placed none, 0 in 24 pieces over 4 tiers, 2026-12-23)
  if (LC2 && r.presses && r.planOk && !r.dual && !(r.isles && r.mode === "ship") && (!r.steps || stepOrbs) && opts.orbs > 0 && !opts.draft) orbClicks(key, r, LC2, +opts.orbs, o.seed ?? 1, opts.orbKinds || ["Y"], roomFloor(opts));
  // the post-pass (portals put into a finished piece) only on request now (opts.gravPost): Evgeni 2026-12-04, "everything should
  // be planned ... only blockers make sense in post". Types not in GRAV_PLANNED carry no gravity pairs until they plan them.
  if (LC2 && r.presses && r.planOk && !r.dual && opts.gravity !== false && opts.gravPost && !GRAV_PLANNED.has(key)) gravPairs(key, r, LC2, gravRate, o.seed ?? 1);   // gravity by tier (g075); opts.gravity: changes per 10 s, false = off
  if (LC2 && r.presses && r.planOk && r.mode === "cube" && opts.force !== false) { unhold(key, r, LC2);
    // dual: NOT HELD THROUGH from any tap either (a hold from one tap on, a jump on every landing, must die within 8
    // columns): with the two players jumping as one, the obstacles' rhythm is the held button's more often than alone
    // (from every column, not only the taps: the solver found a hold begun 2 columns before the first tap that rode a
    // whole harder piece in 2 presses, its landings out of phase with the plan's)
    if (r.dual && !r.dualBase) dualUnhold(key, r, LC2);
    // HOLDS BY TIER (Evgeni 2026-11-28: "in some staircases in early levels you can just hold and thats the intended human
    // way ... fine for easier levels. if you just hold on a click and it skips a click, then we could make it 'proper'
    // gameplay and block it, forcing a release"): from hard up (or opts.holds "block"), a hold begun at any planned tap
    // that rides on past 8 columns gets a hazard where its landing differs from the plan's (unhold's cube rules); easy /
    // normal keep the held rhythm (opts.holds "allow"), scored easier by lib/difficulty.js holdableOf. r.holdFix = fixes
    else if ((opts.holds ?? ((typeof opts.tier === "number" ? opts.tier : TIERS[opts.tier] ?? 0.2) >= TIERS.hard ? "block" : "allow")) === "block" && r.presses.every(p => !Array.isArray(p))) {
      const starts = [...new Set([...r.presses.map(p => p - 0.05), ...Array.from({ length: Math.floor((r.map[0].length - 10) / 2) }, (_, k) => 2 + 2 * k)])].sort((x, y) => x - y);
      let fx = 0; for (const a of starts) for (let k = 0; k < 3 && fx < 12; k++) { if (unhold(key, r, LC2, { from: a, hold: true }) !== true) break; fx++; }
      if (fx) r.holdFix = fx; }
    // every planned tap needed (one replay a tap, ~0.3 s each)
    // a tap nothing can force (the run without it falls off a ledge's end to where the jump went) comes out of the plan:
    // that stretch is a fall now (Evgeni 2026-11-28 wants falls in cube gameplay anyway), and the path is replayed again
    let dropped = 0;
    if (r.presses.every(p => !Array.isArray(p))) for (let i = 0; i < r.presses.length; i++) { const u = unhold(key, r, LC2, i);
      if (u === false && r.presses.length > 1 && !deadOK(r.presses, i)) { r.keptForTime = (r.keptForTime || 0) + 1; continue; }
      if (u === false && r.presses.length > 1) { r.presses = r.presses.filter((_, k) => k !== i); i--; dropped++; } }
    if (dropped) { const log = console.log; console.log = () => {}; try { const c = LC2.planCheck(Object.assign({ key }, r)); if (c.ok && c.path) r.path = c.path; else r.planOk = !!c.ok; } finally { console.log = log; } r.dropped = dropped; } }
  // NO FREE CLICKS FROM INSANE UP (Evgeni 2026-11-28: "if we are in extreme, the clicks cannot be too free (the first 2 and
  // some more after) need something not to allow too easy timing"): the ball's real windows were 250-400 ms at insane (a
  // surface ran on past the latest press, the next began before the earliest landing, and the band's bare edges caught a
  // late or early flip). After the plan clears, each flip is tried 0.75 columns (~70 ms) late and early in the real physics;
  // where that still clears, a hazard goes in the ball's own row just past the press (late: a spike on its surface, a
  // hanging one under a roof) or just before where the flip lands (early), the first spot that kills the shifted run and
  // keeps the plan clearing. r.tightened = hazards added. The click-by-click types but the spider (tools/stepgen.js) skip it: they build the same
  // rule into each click as they place it (2026-12-09, difficulty from the start), so the piece they priced is the piece kept.
  { const RPc = LC ? z => { const log = console.log; console.log = () => {}; try { return LC.planCheck(Object.assign({ key }, z), { every: 1 }); } finally { console.log = log; } } : RP;
    // EVERY TIER (Evgeni 2026-12-02/03, layout labs 2 / 4 / 10: "free click", "free timing", "fake timing"; "in extreme ... no free
    // clicks in the non flying sections"; GENERATOR_ISSUES g065 / g072 / g074): from normal up, ball, spider and cube, a flip
    // shifted HALF THE TIER'S TARGET (WINDOW_MS, by the tier as asked) either way must die -- early as a hold from the shifted
    // tick to the press (GD flips / jumps on landing while the button is down, so that is how an early press plays) -- and one
    // shifted a quarter of it must still clear (never too tight). tools/freeclicks.js measures it.
    const dT = o.tier0 ?? (typeof opts.tier === "number" ? opts.tier : TIERS[opts.tier] ?? 0.2), lab = Object.keys(TIERS).reduce((a, k) => TIERS[k] <= dT + 1e-9 ? k : a, "easy");
    const D = (WINDOW_MS[lab] || 250) / 2000 * 10.386, Q = Math.max(0.22, D / 2);
    if (RPc && !opts.draft && r.presses && r.planOk && (r.mode === "ball" || r.mode === "spider" || r.mode === "cube" && !r.dual) && r.presses.every(p => !Array.isArray(p)) && (opts.free ?? (/^step(cube|ball|robot)$/.test(key) ? "allow" : dT >= TIERS.normal - 1e-9 ? "tight" : "allow")) === "tight") {
      const H = r.map.length, W = r.map[0].length, at = (m, c, q) => q < 0 ? "#" : q >= H || c < 0 || c >= W ? "#" : m[H - 1 - q][c];
      const put = (m, c, q, ch) => { const n = m.slice(); n[H - 1 - q] = n[H - 1 - q].slice(0, c) + ch + n[H - 1 - q].slice(c + 1); return n; };
      const run = (map, ps) => { try { return RPc(Object.assign({}, r, { map, presses: ps })) || {}; } catch (e) { return {}; } };
      let cut = 0, base = run(r.map, r.presses);
      // never too tight: the tap moved Q columns (a quarter of the target, >= ~21 ms) either way must still clear on the new map
      const roomy = (m, i) => [-Q, Q].every(d => { const ps = r.presses.slice(), t = [].concat(ps[i])[0]; ps[i] = d < 0 ? [t + d, t + 0.01] : t + d; return !!run(m, ps).ok; });
      // the row the ball is in at column c (its path), and the hazard that fits there (a spike on a floor, a hanging one under a roof)
      const rowAt = (path, c) => { const q = path.reduce((a, b) => Math.abs(b[0] - c) < Math.abs(a[0] - c) ? b : a, path[0]); return Math.round(q[1]); };
      const hz = (m, c, y) => at(m, c, y) !== "." ? null : "#/\\".includes(at(m, c, y - 1)) ? "^" : "#7r".includes(at(m, c, y + 1)) ? "v" : null;
      for (let round = 0; round < 2; round++) for (let i = 0; i < r.presses.length - 1 && base.ok; i++) for (const sgn of [1, -1]) {
        const shifted = () => { const ps = r.presses.slice(), t = [].concat(ps[i])[0]; ps[i] = sgn < 0 ? [t - D, t + 0.01] : t + D; return ps; };
        // alive = clears, or dies only past the next press (a player re-plans that one: tools/freeclicks.js counts it free)
        const nx = r.presses[i + 1] != null ? [].concat(r.presses[i + 1])[0] : Infinity, alive = q => !!q.ok || (q.dieCol != null && q.dieCol > nx + 0.3);
        if (!alive(run(r.map, shifted()))) continue;
        const path = base.path || [], pc = [].concat(r.presses[i])[0], spots = [];
        if (sgn > 0) { const y = rowAt(path, pc - 0.2); for (const c of [Math.ceil(pc + 0.6), Math.ceil(pc + 0.6) + 1, Math.ceil(pc + 0.6) + 2]) spots.push([c, y]); }
        else { // where the plan's flip lands: the first column after the press where the path is level again, rows away
          const y0 = rowAt(path, pc - 0.2), after = path.filter(q => q[0] > pc + 0.3); let L = null;
          for (let k = 1; k < after.length; k++) if (Math.abs(after[k][1] - after[k - 1][1]) < 0.02 && Math.abs(after[k][1] - y0) > 1.5) { L = after[k]; break; }
          if (!L) continue; const y = Math.round(L[1]); for (const c of [Math.floor(L[0] - 0.9), Math.floor(L[0] - 1.9), Math.floor(L[0] - 2.9)]) spots.push([c, y]); }
        // ... or the surface itself made shorter: its block at the near end (early) or the far end (late) taken away, where
        // it is a thin surface (not a mass's inside), when no hazard fits
        const sup = (m, c, y) => "#".includes(at(m, c, y + 1)) && at(m, c, y + 1) === "#" && c >= 0 && c < W ? y + 1 : at(m, c, y - 1) === "#" && y - 1 >= 0 ? y - 1 : null;
        const trims = []; { const [c0, y] = spots[0] || [], row = c0 == null ? null : sup(r.map, c0 + (sgn > 0 ? -1 : 1), y);
          if (row != null && row < H) { let c = c0 + (sgn > 0 ? -1 : 1); if (sgn > 0) { while (c + 1 < W && at(r.map, c + 1, row) === "#") c++; } else { while (c - 1 >= 0 && at(r.map, c - 1, row) === "#") c--; }
            for (let k = 0; k < 2; k++) { const cc = c - sgn * k; if (at(r.map, cc, row) === "#" && !(at(r.map, cc, row - 1) === "#" && at(r.map, cc, row + 1) === "#")) trims.push([cc, row]); } } }
        let done = false;
        for (const [c, y] of spots) { const ch = hz(r.map, c, y); if (!ch || c < 2 || c > W - 3) continue; const m = put(r.map, c, y, ch);
          const b2 = run(m, r.presses); if (!b2.ok) continue; const ps = shifted(); if (alive(run(m, ps)) || !roomy(m, i)) continue;
          r.map = m; base = b2; cut++; done = true; break; }
        if (!done) { let m = r.map; for (const [c, row] of trims) { if (c < 2 || c > W - 3) break; m = put(m, c, row, "."); const b2 = run(m, r.presses); if (!b2.ok) break;
            if (!alive(run(m, shifted()))) { if (!roomy(m, i)) break; r.map = m; base = b2; cut++; break; } } } }
      if (cut) { r.tightened = cut; if (base.path && base.path.length) r.path = base.path; } } }
  // EVERY CLICK'S WINDOW TO ITS TARGET (Evgeni 2026-11-29: "for every obstacle ... and every click there is a timing, and the
  // timing comes from something, and there should be a way to change it ... to make the timing as tight or as big as we
  // want"; "We cannot change structures for timings ... extending the spikes or removing spikes or extending the block"):
  // after the structure is built, each tap's real window (lib physics, the other taps kept) is measured early and late; on
  // a side wider than the target the run shifted just past the target is replayed, the object that should stop it is the
  // one where it now dies a little later (the edge that bounds that side), and that object is nudged off the grid
  // (z.offsets, units) until the side is at its target; a side under the floor is widened the same way. The structure,
  // the plan and every cell stay; only sub-block positions change. opts.window: the target in ms for the whole window
  // (true = by tier, WINDOW_MS), or false / unset = off; r.tuned = [[press, side, cell, dx, ticks before, after]]. Costs
  // ~5-15 s a 50-column piece (600-2000 replays).
  // OPT-IN since 2026-11-29 (the perf thread's genprof: the knob made every node make() ~3x slower, 600-2000 plan checks a
  // cube / ball piece): only with opts.window set (true = the tier's target); typebuild tunes its chosen seed itself
  if (opts.window != null && opts.window !== false && LC2 && r.presses && r.planOk !== false && opts.window !== false && r.presses.length && r.presses.every(p => !Array.isArray(p)) && /^(cube|ball|robot|spider)$/.test(r.mode || "") && !r.dual)
    tuneWindows(key, r, LC2, typeof opts.window === "number" ? opts.window : WINDOW_MS[opts.tier] ?? WINDOW_MS.normal, +opts.speed || 1);
  // SQUISHED TRIPLES up to hard (2026-11-29, GDLM 86: "no full triple spikes for me to play"; full from harder up)
  // (Evgeni 2026-11-28: "these thicc triples are bit too hard, can we squish triples a bit, like half a
  // block or something like stereo. usually by making a small spike ... instead of the 3rd one"): below hard (or
  // opts.triples "squish"), three floor spikes in a row on a surface in a cube / robot piece become two spikes and a small
  // one (map letter i, GD's 39), the last of the three in the run's direction; "full" keeps them. In node the plan is
  // replayed after (a smaller spike only takes room away from a hazard, so it should still clear); r.squished = how many
  if (r.map && ["cube", "robot"].includes(r.mode) && (opts.triples ?? (third(typeof opts.tier === "number" ? opts.tier : TIERS[opts.tier] ?? 0.2) === "full" ? "full" : "squish")) === "squish") {
    const H = r.map.length, W = r.map[0].length, m = r.map.map(l => [...l]), at = (c, q) => q < 0 ? "#" : q >= H || c < 0 || c >= W ? "." : m[H - 1 - q][c]; let n = 0; const sq = [];
    // (a dual's roof too: hanging triples under the roof, v over a block, become two and a small hanging one, j)
    const mid = third(typeof opts.tier === "number" ? opts.tier : TIERS[opts.tier] ?? 0.2) === "medium";
    for (const [t, sm, d] of [["^", mid ? "m" : "i", -1], ["v", mid ? "n" : "j", 1]]) for (let q = 0; q < H; q++) for (let c = 0; c + 2 < W; c++) {
      if (at(c, q) !== t || at(c + 1, q) !== t || at(c + 2, q) !== t || at(c - 1, q) === t || at(c + 3, q) === t) continue;
      if (at(c - 1, q) === "#" || at(c + 3, q) === "#") continue;   // a pit's spike floor between walls: not a jumped triple
      if (![0, 1, 2].every(k => (d < 0 ? "#/\\" : "#7r").includes(d > 0 && q + 1 >= H ? "#" : at(c + k, q + d)))) continue;   // on a surface (the ground / the map's roof count)
      m[H - 1 - q][c + 2] = sm; sq.push((c + 2) + "," + q); n++; c += 2; }
    if (n) { const old = r.map; r.map = m.map(l => l.join(""));
      // ITS SIZE IS THE KNOB (Evgeni 2026-11-29: "the bigger the 3rd spike the harder it is, but always on the ground and
      // adjustent to the other spikes"): opts.smallSpike, else by tier (SMALL_BY_TIER); the converters put it on the floor
      // against its neighbour (lib/planreplay.js smallSpike), z.offsets carries the size as a third number
      const td = typeof opts.tier === "number" ? opts.tier : TIERS[opts.tier] ?? 0.2, ss = +opts.smallSpike || (mid ? 0.75 : td <= TIERS.easy ? 0.4 : td <= TIERS.normal ? 0.5 : 0.6);
      const old2 = r.offsets; r.offsets = Object.assign({}, r.offsets || {}); for (const k of sq) { const d = r.offsets[k] || [0, 0]; r.offsets[k] = [d[0] || 0, d[1] || 0, ss]; }
      if (LC && r.presses && r.planOk) { const log = console.log; console.log = () => {}; try { if (!LC.planCheck(Object.assign({ key }, r)).ok) { r.map = old; r.offsets = old2; } else r.squished = n; } finally { console.log = log; } }
      else r.squished = n; } }
  // NO SPIKE TIP INTO A BLOCK (the decogeom thread, 2026-11-28: tools/decogeom.js flags INTO / WEDGED on built levels, from
  // the layouts): a spike whose tip touches a block (a floor spike under a platform, a hanging one over a floor, one in a
  // 1-cell slot) becomes part of the block; one tip to tip with a hanging spike goes. In node the plan is replayed after;
  // if it no longer clears, the old map stays
  if (r.map) { const H = r.map.length, W = r.map[0].length, m = r.map.map(l => [...l]), cell = (c, q) => q < 0 || q >= H ? "." : m[H - 1 - q][c]; let n = 0;
    for (let c = 0; c < W; c++) for (let q = 0; q < H; q++) { const ch = cell(c, q);
      if (ch === "^" && cell(c, q + 1) === "#") { m[H - 1 - q][c] = "#"; n++; } else if (ch === "^" && cell(c, q + 1) === "v") { m[H - 1 - q][c] = "."; n++; }
      else if (ch === "v" && q > 0 && cell(c, q - 1) === "#") { m[H - 1 - q][c] = "#"; n++; } }
    if (n) { const old = r.map; r.map = m.map(l => l.join(""));
      if (LC && r.presses && r.planOk) { const log = console.log; console.log = () => {}; try { if (!LC.planCheck(Object.assign({ key }, r)).ok) r.map = old; else r.intoFixed = n; } finally { console.log = log; } }
      else r.intoFixed = n; } }
  // NO SPIKE POINTING INTO A PLATFORM ACROSS A GAP (2026-12-01, tools/genreject.js on 322 typebuild seeds: typebuild's
  // polishSeed took these out of 17% of seeds -- 100% of the stair path's, 74% of my-mwz7nxue's -- with one more full solve
  // a seed): a floor spike under a block or slope one empty row up (or touching a slope), a hanging one over the same,
  // points at nothing a player can reach. They go here, the plan replayed once; typebuild's own pass then finds none.
  if (r.map && opts.facing !== false) { const H = r.map.length, W = r.map[0].length, m = r.map.map(l => [...l]), cell = (c, q) => q < 0 || q >= H ? "." : m[H - 1 - q][c], sol = ch => "#/\\7".includes(ch); let n = 0;
    for (let c = 0; c < W; c++) for (let q = 0; q < H; q++) { const ch = cell(c, q), d = ch === "^" && q > 0 ? 1 : ch === "v" ? -1 : 0; if (!d) continue;
      if (sol(cell(c, q + d)) || (cell(c, q + d) === "." && sol(cell(c, q + 2 * d)))) { m[H - 1 - q][c] = "."; n++; } }
    if (n) { const old = r.map; r.map = m.map(l => l.join(""));
      if (LC2 && r.presses && r.planOk) { const log = console.log; console.log = () => {}; try { const c2 = LC2.planCheck(Object.assign({ key }, r)); if (!c2.ok) r.map = old; else { r.facingFixed = n; if (c2.path && c2.path.length) r.path = c2.path; } } finally { console.log = log; } }
      else r.facingFixed = n; } }
  // NO SPIKE STANDING ON A SLOPE (Evgeni 2026-12-01, on the jumper: "a spike cannot be on a slope like this. either rotated to
  // the ground, or a flying hazard"): a floor spike over a slope cell (/ or \\), a hanging one under a ceiling slope (r or 7),
  // becomes a small saw (q, a flying hazard in its cell), kept when the plan still clears, else it goes. tools/slopespike.js
  // checks built levels (rules.js "spike on slope")
  if (r.map && opts.slopeSpike !== false) { const H = r.map.length, W = r.map[0].length, m = r.map.map(l => [...l]), cell = (c, q) => q < 0 || q >= H ? "." : m[H - 1 - q][c], hits = [];
    for (let c = 0; c < W; c++) for (let q = 0; q < H; q++) { const ch = cell(c, q); if ((ch === "^" && "/\\".includes(cell(c, q - 1)) && q > 0) || (ch === "v" && "r7".includes(cell(c, q + 1)) && q < H - 1)) hits.push([c, q]); }
    if (hits.length) { const old = r.map; for (const [c, q] of hits) m[H - 1 - q][c] = "q"; r.map = m.map(l => l.join(""));
      let ok = true; if (LC2 && r.presses && r.planOk) { const log = console.log; console.log = () => {}; try { ok = !!LC2.planCheck(Object.assign({ key }, r)).ok; } finally { console.log = log; } }
      if (!ok) { for (const [c, q] of hits) m[H - 1 - q][c] = "."; r.map = m.map(l => l.join(""));
        if (LC2 && r.presses && r.planOk) { const log = console.log; console.log = () => {}; try { if (!LC2.planCheck(Object.assign({ key }, r)).ok) r.map = old; } finally { console.log = log; } } }
      if (r.map !== old) r.slopeSpikes = hits.length; } }
  // NO SPIKE RIGHT AFTER A SLOPE (Evgeni 2026-12-12 on RainbowRoad v11's robot: "there are still spikes after slopes ... if there
  // is a slope and you instant die whatever you do, just dont"): a floor spike (^, small i, mounted m) within 2 columns past a rising slope's crest
  // (/ one row down) or a falling slope's foot (\ on its row) -- the slope's launch throws the player into it -- goes, the plan
  // replayed once (kept only when it still clears). tools/slopetrap.js checks built levels (rules.js "slope trap").
  if (r.map && opts.slopeTrap !== false) { const H = r.map.length, W = r.map[0].length, m = r.map.map(l => [...l]), cell = (c, q) => q < 0 || q >= H || c < 0 ? "." : m[H - 1 - q][c], hits = [];
    for (let c = 0; c < W; c++) for (let q = 1; q < H; q++) { if (!"^im".includes(cell(c, q))) continue;
      if ([1, 2].some(k => cell(c - k, q - 1) === "/" || cell(c - k, q) === "\\")) hits.push([c, q]); }
    if (hits.length) { const old = r.map; for (const [c, q] of hits) m[H - 1 - q][c] = "."; r.map = m.map(l => l.join(""));
      if (LC2 && r.presses && r.planOk) { const log = console.log; console.log = () => {}; try { if (!LC2.planCheck(Object.assign({ key }, r)).ok) r.map = old; } finally { console.log = log; } }
      if (r.map !== old) r.slopeTraps = hits.length; } }
  // GAMEPLAY TO THE EDGE (2026-12-01, tools/genreject.js: 68% of typebuild's seeds were scored down for empty ends; the cube
  // types -- closecube, staircase, the stair path, robot, entrance -- end ~1 s before their edge, typebuild's EDGE_S is 0.5 s):
  // a cube / robot piece whose last press leaves more than 0.55 s gets one more jump near its end: a spike on the flat floor
  // the replayed path walks (the jump may land in the join after: the player jumps into the next part), the press before it, kept when the plan still clears. r.tailFill = the press added
  if (r.map && LC2 && r.presses && r.presses.length && r.planOk && r.path && ["cube", "robot"].includes(r.mode) && !r.dual && opts.edgeFill !== false) {
    const H = r.map.length, W = r.map[0].length, sp = o.speed || 1, last = Math.max(...r.presses.map(q => [].concat(q)).flat());
    if (W - last > 0.55 * COLS_PER_SEC * sp) { const at = (c, q) => q < 0 ? "#" : q >= H ? (r.mode === "cube" && !/^#+$/.test(r.map[0]) ? "." : "#") : r.map[H - 1 - q][c] || ".", sol = ch => "#/\\7".includes(ch);   // over a piece with an open top the sky (planCheck has the last word)
      const rowAt = c => { let b = null; for (const q of r.path) if (q[0] <= c) b = q; return b; };
      const ps = []; for (let p = +(W - 1 - 1.6 * sp).toFixed(1); p >= Math.max(last + 2.4 * sp, W - 7.5 * sp); p = +(p - 0.3).toFixed(1)) ps.push(p);
      ps.sort((x, y) => Math.abs(x - (W - 4.2 * sp)) - Math.abs(y - (W - 4.2 * sp)));   // ~0.4 s before the edge first, the spike off the last column
      const held = r.presses.some(q => Array.isArray(q));   // robot: [press, release] (a short hold, as its own short jumps)
      for (const p of ps) {
        const q = rowAt(p); if (!q || Math.abs(q[1] - Math.round(q[1])) > 0.05) continue; const row = Math.round(q[1]);
        const up = sol(at(Math.floor(p), row - 1)) ? 1 : sol(at(Math.floor(p), row + 1)) ? -1 : 0; if (!up) continue;
        const sc = Math.round(p + 1.6 * sp), c0 = Math.floor(p), c1 = Math.min(W - 1, sc + 1); if (sc > W - 1) continue;   // up to the last column (2026-12-01, tools/edgetail.js: with two flat columns after it the window was empty in 9 of 10 pieces, the last jump landing ~W - 4): typebuild's join copies the last column as flat lead before its portal wall, so portalflat's 2 flat cells are there; its landing may be in the join after (planCheck plays the piece in one)
        let flat = true; for (let c = c0; c <= c1 && flat; c++) flat = at(c, row) === "." && sol(at(c, row - up)) && at(c, row + up) === "." && at(c, row + 2 * up) === "." && Math.abs((rowAt(c + 0.5) || [0, -9])[1] - row) < 0.05;
        if (!flat) continue;
        let room = true; for (let c = c0; c <= Math.min(W - 1, Math.floor(p + 4.6 * sp)) && room; c++) for (let k = 1; k <= 3; k++) if (at(c, row + k * up) !== ".") room = false;   // the jump's headroom
        if (!room) continue;
        const old = { map: r.map, presses: r.presses }, m = r.map.map(l => [...l]); m[H - 1 - row][sc] = up > 0 ? "^" : "v";
        r.map = m.map(l => l.join("")); r.presses = r.presses.concat([held ? [+p.toFixed(2), +(p + 0.9 * sp).toFixed(2)] : +p.toFixed(2)]);
        const log = console.log; console.log = () => {}; let c2; try { c2 = LC2.planCheck(Object.assign({ key }, r)); } finally { console.log = log; }
        if (c2 && c2.ok) { if (c2.path && c2.path.length) r.path = c2.path; r.tailFill = +p.toFixed(2); break; }
        r.map = old.map; r.presses = old.presses; } } }
  // TAIL FILL FOR THE OTHER MODES (2026-12-02, tools/genfirst.js: an empty end over 0.5 s on 56-83% of wave, ball, spider and
  // swing seeds, the term typebuild threw most seeds for): when the last input leaves more than 0.5 s, one more input ~0.3 s
  // before the edge -- a tap (ball, spider, ufo, swing) or the button turned over for the rest (ship, wave) -- made forced by a
  // hazard where leaving it out goes (forceInput); kept only when the plan still clears. A cube / robot uses the edge fill above.
  // (a cube / robot the edge fill above could not fill -- the stair path's lattice has no flat floor to put its spike on, 83% of its
  // seeds ended empty -- gets this one too: a tap, a robot a short hold)
  if (r.map && LC2 && r.presses && r.presses.length && r.planOk && (!["cube", "robot"].includes(r.mode) || r.tailFill == null) && !r.dual && opts.edgeFill !== false) {
    const W = r.map[0].length, sp = o.speed || 1, flat = r.presses.flat(), last = Math.max(...flat.filter(x => x <= W + 0.5)), hold = Array.isArray(r.presses[0]) && FLYING_MODES.has(r.mode), robot = r.mode === "robot" && Array.isArray(r.presses[0]);
    const lastIn = hold ? Math.max(...r.presses.flatMap(x => x[1] > W ? [x[0]] : x)) : robot ? Math.max(...r.presses.map(x => x[0])) : last;
    if (W - lastIn > 0.5 * COLS_PER_SEC * sp) for (const back of [3, 3.8, 2.4, 4.6]) { const p = +(W - back * sp).toFixed(2); if (p - lastIn < 2.2 * sp) continue;
      const pr2 = hold ? toggleFrom(r.presses, p, W) : r.presses.concat([robot ? [p, +(p + 0.9 * sp).toFixed(2)] : p]); if (!pr2) continue;
      // (the stair path's lattice holds saws in the air already: one more there reads as its own)
      const f = forceInput(key, r, LC2, pr2, p, { air: FLYING_MODES.has(r.mode) || key === "my-mwz1637w" });
      // a door out asked (typebuild's strict doors): the fill may not take the piece off it (a ship's last toggle 3 columns from
      // the edge left it up to 6 rows off its door, 2026-12-13); kept only when it ends no further from the door than before
      if (f && o.exit != null && FLYING_MODES.has(r.mode)) { const er = pp => { const q = (pp || []).filter(z => z[0] <= W).pop(); return q ? Math.abs(q[1] - o.exit) : 99; };
        if (er(f.path) > Math.max(0.75, er(r.path) + 0.25)) continue; }
      if (f && !hold && tightens(key, r, f.map, f.presses, LC2, [f.presses.length - 2, f.presses.length - 1], roomFloor(opts))) continue;
      if (f) { r.map = f.map; r.presses = f.presses; if (f.path && f.path.length) r.path = f.path; r.tailFill = p; break; } } }
  if (r.map && LC && r.presses && r.presses.length && r.planOk && LAND_CLOSE.has(key) && !r.dual && opts.closeLandings !== false) closeLandings(key, r, LC);
  if (r.map && LC2 && r.presses && r.presses.length && r.planOk && FORCE_ALL.has(r.mode) && !r.isles && !r.dual && opts.forceAll !== false) forceAll(key, r, LC2);
  if (r.map && LC2 && r.presses && r.presses.length && r.planOk && r.mode === "ship" && !r.dual && Array.isArray(r.presses[0]) && !r.phrases && opts.busyFill !== false)
    shipBusy(key, r, LC2, o.tier0 ?? TIERS.normal, +o.speed || 1, o.exit);
  // (after the busy fill: its extra presses open slides of their own)
  if (r.map && LC2 && r.presses && r.presses.length && r.planOk && SLIDE_MODES.has(r.mode) && !r.dual && opts.closeSlides !== false && !opts.draft)
    closeSlides(key, r, LC2, typeof opts.tier === "string" ? opts.tier : null);
  // SPIKES POINT AWAY FROM WHAT HOLDS THEM (Evgeni on GDLM 78's flappy, 2026-11-28: "reversed spike on the floor"): a
  // hanging spike on a floor with nothing over it becomes a floor spike, a floor spike hanging under a roof with nothing
  // under it a hanging one. Same 6 x 12 box either way, so the plan is untouched (orientHazards, typebuild uses it too)
  if (r.map) { const f = orientHazards(r.map); if (f.n) { r.map = f.map; r.oriented = f.n; } }
  // BALL / SPIDER PORTAL GUARDS (the same note): a gravity portal stays one portal; the surfaces in its column, above and
  // below it, get a spike (on the floor top, hanging from the roof), so a ball or spider that flips early or late and rolls
  // past without it dies there. Each kept only if the plan still clears
  if (r.map && LC2 && r.presses && r.planOk && (r.mode === "ball" || r.mode === "spider") && opts.gates !== false) portalGuard(key, r, LC2);
  // NO SAW INSIDE A PLATFORM OR ANOTHER SAW (Evgeni 2026-11-29 on the full Hellgate: "saws inside platforms look bad, or
  // inside themselves"): a big saw (o, reach 21.6, drawn wider) with a block, slope or saw in a cell beside, over or under
  // it becomes a small one (q, fits its cell): smaller, so the plan still clears. gencheck "sawcut" counts what is left.
  if (r.map && opts.sawSpace !== false) { const M = r.map.map(l => [...l]), H = M.length, W = M[0].length, at = (c, q) => q < 0 || q >= H || c < 0 || c >= W ? "." : M[H - 1 - q][c];
    let n = 0; for (let q = 0; q < H; q++) for (let c = 0; c < W; c++) if (at(c, q) === "o" && sawCut(at, c, q)) { M[H - 1 - q][c] = "q"; n++; }
    if (n) { r.map = M.map(l => l.join("")); r.sawsSmall = n; } }
  // NO SAW CUT INTO A BLOCK'S SIDE (the same note: "a saw merged into a structure"): an air saw beside a block becomes a
  // spike on what holds it (or goes, when nothing does); kept when the plan still clears (no replay: as it is)
  if (r.map && opts.sawFix !== false) for (const h of hazardFaults(r.map).filter(h => h.ch === "o")) { const H = r.map.length, rowI = H - 1 - h.r, at = q => q < 0 || q >= H ? "." : r.map[H - 1 - q][h.c];
    for (const ch of ["#/\\".includes(at(h.r - 1)) ? "^" : "#7r".includes(at(h.r + 1)) && at(h.r + 1) !== "." ? "v" : null, "."].filter(Boolean)) {
      const old = r.map, m = r.map.slice(); m[rowI] = m[rowI].slice(0, h.c) + ch + m[rowI].slice(h.c + 1); r.map = m;
      if (!(LC2 && r.presses && r.planOk)) { r.sawsFixed = (r.sawsFixed || 0) + 1; break; }
      const log = console.log; console.log = () => {}; let ok = false; try { ok = LC2.planCheck(Object.assign({ key }, r)).ok; } finally { console.log = log; }
      if (ok) { r.sawsFixed = (r.sawsFixed || 0) + 1; break; } r.map = old; } }
  // NO RIDE ON A BARE FLOOR OR ROOF (Evgeni 2026-12-03 on layout lab 1: "if we gonna ride on the roof, or ground ... shift the
  // view, so we see the structure below, and there is one ... we can just increase height and have more room for the ground";
  // GENERATOR_ISSUES g076): a flying piece whose planned path slides along GD's own ground or the band's invisible roof gets
  // a structure there -- the piece raised a row onto a block floor, a block roof over the ride -- kept when the plan still
  // clears; opts.cover === false = off. tools/rides.js measures it; r.rideCover = what was added, r.bareRides = rides left
  if (LC2 && r.map && opts.cover !== false) coverRides(key, r, LC2, roomFloor(opts));
  // GAMEPLAY FROM THE FIRST COLUMNS (2026-12-04, tools/layoutstats.js: 22 of 68 joins left over 1.4 s with no click; the first
  // press came 6-7 columns in on staircase / my-mwz2haf0, 12-14 on flappy, so a join's no-click time was the tail before it, the
  // join and that head): columns in front of the first press past HEAD_COLS are cut off the piece -- map, presses, path, offsets
  // shifted -- kept when the plan still clears from the new edge (planCheck plays it in a join, as every piece is checked);
  // else a smaller cut, else none. opts.trimHead === false = off. r.headCut = columns cut.
  if (LC2 && r.map && r.presses && r.presses.length && r.planOk !== false && !r.dual && opts.trimHead !== false && !/^(entrance|hanging)$/.test(key)) trimHead(key, r, LC2, +o.speed || 1, o.entry != null);
  // EVERY TAP OFF ITS WINDOW'S EDGE (2026-12-04, layout stats harder run 2: a ball's last flip planned a tick from the late
  // edge of its window cleared alone and died in the joined run, which meets the same column a tick or two apart -- and a
  // player pressing "on time" would die there too): each planned tap with under CENTRE_MIN ticks on a side is moved toward
  // the middle of its window (the other taps kept, the plan replayed), so the plan itself stands a little off. Timing is
  // still set by the structure (the knob); only where the plan presses inside its window moves. opts.centre === false = off;
  // r.centred = taps moved
  if (LC2 && r.map && r.presses && r.presses.length && r.planOk !== false && !r.dual && opts.centre !== false) centrePresses(key, r, LC2, +o.speed || 1);
  // (not for the wave made of phrases, 2026-12-23: every wall kills a wave, so a stretch with walls close by is no empty stretch, and the
  // small saws it adds hang loose in the air -- his 12-23 "random saws ... look meh"; it also took minutes a seed, a window measure per try)
  if (r.map && !r.free && !/^motifwave$/.test(key) && LC2 && r.presses && r.presses.length && r.planOk && !r.dual && opts.hazGaps !== false && !opts.draft) try { hazGaps(key, r, LC2, +r.speed || +o.speed || 1, typeof opts.window === "number" ? opts.window : WINDOW_MS[typeof opts.tier === "number" ? nearestTier(opts.tier) : opts.tier] ?? WINDOW_MS.normal); } catch (e) { if (ENV.KNOBDBG) console.error("hazGaps", e.message); }
  // (after hazGaps and the trims: the hazards they add can end a window too far ahead)
  if (r.map && LC2 && r.presses && r.presses.length && r.planOk && PREJUMP_MODES.has(r.mode) && !r.dual && opts.closePrejumps !== false && !opts.draft) try { closePrejumps(key, r, LC2); } catch (e) { if (ENV.KNOBDBG) console.error("closePrejumps", e.message); }
  // SLIDES AGAIN, LAST (2026-12-05, GDLM 110 v3: 5 slides in the built level, none in the pieces as checked): the passes after
  // closeSlides (saws made small or swapped for spikes, the ride cover, the head trim) can open a slide it had closed, so the
  // finished piece is looked at once more and what is open is closed the same way
  // NO EDGE SPIKE IN A SHIP, LAST TOO (g122, 2026-12-06: GDLM 110's ship slid on every build, the piece alone never): the passes
  // after the first edge strip (hazGaps, the trims, slide blockers' orientation) can leave a spike on a cliff edge / by a slope,
  // which typebuild's joins (tools/cliffspikes.js) take out of the level AFTER this piece's slides were closed with it in
  // place. So they go here, before the last slide closing, and the piece checked is the piece the level holds
  // (the wave too: tools/cliffspikes.js takes them out of ship AND wave stretches; GDLM 110 v6 lost 7 wave spikes that way)
  if (r && r.map && (r.mode === "ship" || r.mode === "wave") && !r.dual) { const e = shipEdgeCells(r.map); if (e.length) { const g = r.map.map(l => [...l]), H = r.map.length;
    for (const [c, row] of e) g[H - 1 - row][c] = "."; r.map = g.map(l => l.join("")); r.edgeSpikes = (r.edgeSpikes || 0) + e.length; } }
  if (r.map && LC2 && r.presses && r.presses.length && r.planOk && SLIDE_MODES.has(r.mode) && !r.dual && opts.closeSlides !== false && !opts.draft) {
    const n0 = r.slidesClosed || 0; delete r.slidesLeft; closeSlides(key, r, LC2, typeof opts.tier === "string" ? opts.tier : null); if (r.slidesClosed) r.slidesClosed += n0; else if (n0) r.slidesClosed = n0; }
  // NO STRAY SAWS IN A SMOOTH SHIP (Evgeni 2026-12-23: "these random saws in the ship also look meh"): it has structures of its own to
  // fly round, so a loose saw the passes above put in the air stays only when taking it out opens a lazy slide. r.strayOut = taken out
  if (r.isles && r.map && r.planOk && r.presses && !opts.draft) { const lazyOf = m => { const q = slidesOfPlan(Object.assign({}, r, { map: m })); return q ? q.reduce((n, x) => n + x.skipped, 0) : Infinity; };
    let base = lazyOf(r.map), out = 0; if (base < Infinity) for (let y = 0; y < r.map.length; y++) for (let x = 0; x < r.map[y].length; x++) if (/[oqs]/.test(r.map[y][x])) {
      const m2 = r.map.map((l, i) => i === y ? l.slice(0, x) + "." + l.slice(x + 1) : l), n = lazyOf(m2); if (n <= base) { r.map = m2; base = n; out++; } }
    // (and the small thing in the air a slide closer makes: a block with a spike on it, up to 3 cells touching nothing)
    if (base < Infinity) { const H = r.map.length, at = (x, y) => (r.map[y] || "")[x], seen = new Set(), solid = c => c && /[#^v\/\\7ra-hoqs]/.test(c);
      for (let y = 0; y < H; y++) for (let x = 1; x < r.map[0].length - 1; x++) { if (seen.has(x + "," + y) || !solid(at(x, y))) continue; const comp = [[x, y]]; seen.add(x + "," + y);
        for (let i = 0; i < comp.length; i++) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const a = comp[i][0] + dx, b = comp[i][1] + dy, k = a + "," + b; if (!seen.has(k) && solid(at(a, b))) { seen.add(k); comp.push([a, b]); } }
        if (comp.length > 3 || comp.some(c => c[1] === 0 || c[1] === H - 1)) continue; const g = r.map.map(l => [...l]); for (const [a, b] of comp) g[b][a] = "."; const m2 = g.map(l => l.join("")), n = lazyOf(m2); if (n <= base) { r.map = m2; base = n; out++; continue; }
        r.strayLeft = (r.strayLeft || 0) + 1; } }
    if (out) r.strayOut = out; }
  const z = (LS.SECTIONS || []).find(s => s.key === key);
  // a section taller than 12 rows asks the builder to zoom out (Evgeni 2026-11-27: "maybe we need to zoom out a bit to allow
  // bigger gameplay"): camera zoom trigger 1913 at 0.85 over it, back to 1 after
  if (r.map.length > 12 && r.zoom == null) r.zoom = 0.85;
  // the drawn path: opts.replay (the catalogue) = the REAL replay of the planned presses in lib/physics.js
  // (layoutcheck planCheck: the type in a level's join, ~1 s), else the planner's own (fast, up to ~1 row off the real one
  // in ball / spider / flappy). The entrance always replays: its ramp launch is not in tracePath.
  if (r.presses && !r.pathFrom && (opts.replay || key === "entrance")) { const LC = require("./layoutcheck.js"), log = console.log; console.log = () => {};
    // in the browser (the catalogue's 🎲) require gives {}: no replay there, keep the traced path
    if (LC && typeof LC.planCheck === "function") try { const c = LC.planCheck(Object.assign({ key }, r)); if (c.path && c.path.length) { r.path = c.path; r.pathFrom = "replay"; r.planOk = c.ok; } } finally { console.log = log; }
    console.log = log; }
  if (!r.path && r.presses && ["cube", "ball", "spider"].includes(r.mode)) r.path = tracePath(r);
  // DUAL: BOTH CUBES' PATHS (the duals thread, 2026-11-28): r.paths = [floor cube, roof cube]; the roof cube's is the floor
  // one's turned about the band's middle (the floor's top f0 <-> the roof's underside), as the board draws it
  // DUAL PATHS AS PLAYED (Evgeni 2026-11-28: "seems bugged, did we run any of those in real physics"): both players' paths
  // from one last two-player replay of the finished piece (layoutcheck / the page's replayer), not the planner's lines
  if (r.dual && LC2 && r.presses && r.map) { const log = console.log; console.log = () => {}; let c = null;
    try { c = LC2.planCheck(Object.assign({ key }, r)); } catch (e) { c = null; } finally { console.log = log; }
    if (c && c.path && c.path.length) { r.planOk = !!c.ok; r.path = c.path; r.pathFrom = "replay"; if (c.path2 && c.path2.length) r.path2 = c.path2;
      if (!c.ok) r.planDies = { col: c.dieCol, row: c.dieRow, why: c.why }; else delete r.planDies; } }
  if (r.dual && r.path2 && (!r.dualBase || r.pathFrom === "replay")) r.paths = [r.path, r.path2];   // dual cubes: the roof cube has its own terrain
  else if (r.dual && r.path && r.map) { const Hm = r.map.length; let f0 = 0; while (f0 < Hm && "#^i".includes(r.map[Hm - 1 - f0][0])) f0++;
    let roof = Hm; while (roof > 0 && "#vj".includes(r.map[Hm - roof][0])) roof--;
    r.paths = [r.path, r.path.map(([c, y, ...rest]) => [c, +(f0 + roof - 1 - y).toFixed(3), ...rest])]; }
  if (pick && DS === 5 && r && !r.dualTopFailed) r.dualTopFailed = String(opts.top);   // the swap is same-mode only (style 6 not yet)
  // SEALED GATES (g158, 2026-12-13, RainbowRoad v15): a gravity / size portal's column with air in it OUTSIDE the portal's run is
  // a way round the portal -- s1's ship flew over its normal-size portal (one cell, the wall over it open 5 rows higher) and
  // stayed mini to the end of the level. After every pass, each such air run in a flying piece is walled ('#'), kept when the
  // plan still clears; else the piece is marked (r.gateOpen) and layoutcheck's skip test throws it out
  // ENTRY GRACE (2026-12-14, RainbowRoad v18 wave -> ship at 53.4 s, tools/transitions.js "held dies": a saw 4 columns into
  // the ship piece): a flying piece has no hazard in its first ~0.4 s -- with the join's portal in front, that is the 0.5 s a
  // player who holds or lets go at the mode change gets; kept when the plan still clears. Not in a smooth piece (r.curves): its
  // generator gives its own way in that grace, and a slope in place of its first floor block put the start on a hidden saw
  if (r && r.map && !r.dual && !r.curves && opts.entryGrace !== false && ["ship", "ufo", "swing"].includes(r.mode)) {
    const GE = Math.round(0.4 * COLS_PER_SEC * (+opts.speed || 1)), HZ = "^vijmnoqs", Hm = r.map.length; let n = 0;
    const m2 = r.map.map(l => l.split("")); for (let rr = 0; rr < Hm; rr++) for (let c = 0; c < Math.min(GE, m2[0].length); c++) if (HZ.includes(m2[rr][c])) { m2[rr][c] = "."; n++; }
    // (and no wall in the 3 rows over the way in there: a held ship rises ~2.5 rows in 0.5 s -- the v18 ship hit a pillar's foot
    // 2 columns in, a row over its head)
    { const p0 = (r.path || []).find(q => q[0] >= 0), er = p0 ? Math.floor(p0[1]) : null;
      if (er != null) for (let c = 1; c < Math.min(GE, m2[0].length); c++) for (let rr = er + 1; rr <= er + 3 && rr < Hm; rr++) { const k = Hm - 1 - rr; if ("#7r".includes(m2[k][c])) { m2[k][c] = "."; n++; } } }
    // (and a floor that steps up a row there is a slope, not a face: a ship let go at the portal settles on the floor in front
    // -- the ground, under a join -- and slid into the step's face, v18 53.4 s "no input dies")
    { const fl = c => { let k = 0; while (k < Hm && "#/\\".includes(m2[Hm - 1 - k][c])) k++; return k; };
      for (let c = 0; c < Math.min(GE + 4, m2[0].length); c++) { const f0 = c ? fl(c - 1) : 0, f1 = fl(c); if (f1 === f0 + 1 && m2[Hm - f1][c] === "#") { m2[Hm - f1][c] = "/"; n++; } } }
    if (n) { const mm = m2.map(l => l.join("")); let ok = true; if (LC2 && r.presses) { const log = console.log; console.log = () => {}; let c = null;
        try { c = LC2.planCheck(Object.assign({ key }, r, { map: mm })); } catch (e) { c = null; } finally { console.log = log; } ok = !!(c && c.ok); }
      if (ok) { r.map = mm; r.entryGrace = n; } } }
  // FLIP GRACE (2026-12-14, RainbowRoad v19, Evgeni: "i died with the ball ... looks something like a bug"): four roof spikes
  // 4-7 columns into the ball piece -- a tap (or a press held on from the ufo) in the ball's first 0.38 s flipped it into them
  // ~0.45 s later; transitions.js's 0.5 s window just missed it (died at 0.52 s). A flipping / jumping mode's way in is probed
  // in the real physics: a tap at the piece's first column (ball, spider: one flip), a hold over its first 0.75 s (robot: the
  // biggest jump). Where that dies within 0.75 s, the hazards (and, for a block death, the block) round the death spot go,
  // up to 5 rounds, each kept only while the plan still clears. r.flipGrace = cells cleared; r.flipGraceLeft = still dies
  // (typebuild's join check -- tools/transitions.js, 0.75 s for these modes -- then throws the seed out)
  if (r && r.map && !r.dual && opts.flipGrace !== false && LC2 && r.presses && r.presses.length && r.planOk !== false && ["ball", "spider", "robot"].includes(r.mode)) {
    const GF = 0.75 * COLS_PER_SEC * (+opts.speed || 1), HZ = "^vijmnoqs", Hm = r.map.length, quiet = f => { const log = console.log; console.log = () => {}; try { return f(); } catch (e) { return null; } finally { console.log = log; } };
    // the probes: a hold over the first 0.4 s (a ball / spider in the air keeps the press to its landing) and taps on its first
    // 4 columns; a robot held 0.75 s. A death counts when it comes before GF and before the no-press run's own (a piece whose
    // floor needs its first press dies there anyway: that is its gameplay, not a trap at the way in)
    // (a ball / spider in the air ignores a tap: the taps go on the first columns after it lands, as the no-press run shows)
    const probe = map => { const b = quiet(() => LC2.planCheck(Object.assign({ key }, r, { map, presses: [] }))), lim = GF * 2.2;   // (the piece's own run-up flips later than a ball arriving held from the mode before: v20's in-level death came at 0.61 s, the probe's at 1.23 s)
      // (v20: a piece whose no-press run dies early -- its first press is its gameplay -- was let off the hold probe entirely, so
      // RainbowRoad's ball kept its roof spikes; now only a death AT the no-press death's spot is the piece's own)
      const own = q => b && !b.ok && b.dieCol != null && Math.abs(q.dieCol - b.dieCol) < 1.5 && Math.abs((q.dieRow ?? -9) - (b.dieRow ?? -9)) < 1.5;
      const bp = (b && b.path) || []; let land = 0; for (let i = 0; i + 1 < bp.length; i++) if (bp[i][0] >= 0 && Math.abs(bp[i + 1][1] - bp[i][1]) < 0.01) { land = Math.max(0, Math.ceil(bp[i][0])); break; }
      const P = r.mode === "robot" ? [[[0, GF]]] : [[[0, GF * 2.2]], [land], [land + 1], [land + 2], [land + 3]];
      for (const presses of P) { const q = quiet(() => LC2.planCheck(Object.assign({ key }, r, { map, presses }))); if (q && !q.ok && q.dieCol != null && q.dieCol < lim && !own(q)) return Object.assign({}, q, { lim }); }
      return { ok: true }; };
    let map = r.map, n = 0, c = probe(map);
    for (let round = 0; round < 5 && c && !c.ok; round++) {
      const m2 = map.map(l => l.split("")), dc = Math.floor(c.dieCol), dr = Math.floor(c.dieRow), block = c.why === "block"; let k = 0;
      for (let cc = dc - (block ? 1 : 4); cc <= dc + 2; cc++) for (let rr = dr - 1; rr <= dr + 1; rr++) { if (cc < 0 || cc >= m2[0].length || rr < 0 || rr >= Hm) continue;
        const ch = m2[Hm - 1 - rr][cc]; if (HZ.includes(ch) || (block && "#7r".includes(ch) && rr > 0)) { m2[Hm - 1 - rr][cc] = "."; k++; } }
      if (!k) break;
      const mm = m2.map(l => l.join("")), pc = quiet(() => LC2.planCheck(Object.assign({ key }, r, { map: mm })));
      if (!pc || !pc.ok) break;
      map = mm; n += k; c = probe(map); }
    // THE FAR SIDE, BY RULE (v20 again: in the level the ball comes in from the mode before -- held from the ufo it flips on
    // its first tick, 2 columns before the piece's own run-up would -- so the probes above passed while the level's held
    // player still died on the roof spikes 4-7 columns in): no hazard on the side away from the way in over the first
    // GF * 1.3 columns, each kept only if the plan needs it (the plan stops clearing without it)
    if (r.mode !== "robot") { const m2 = map.map(l => l.split("")), up = !r.ud, mid = Hm / 2, todo = [];
      for (let cc = 0; cc <= Math.min(m2[0].length - 1, Math.ceil(GF * 1.3)); cc++) for (let rr = 0; rr < Hm; rr++) {
        if (up ? rr < mid : rr >= mid) continue; if (HZ.includes(m2[Hm - 1 - rr][cc])) todo.push([cc, rr]); }
      const tryMap = cells => { const t = map.map(l => l.split("")); for (const [cc, rr] of cells) t[Hm - 1 - rr][cc] = "."; const mm = t.map(l => l.join("")); const pc = quiet(() => LC2.planCheck(Object.assign({ key }, r, { map: mm }))); return pc && pc.ok ? mm : null; };
      let mm = todo.length ? tryMap(todo) : null;
      if (mm) { map = mm; n += todo.length; } else for (const cell of todo) { const m1 = tryMap([cell]); if (m1) { map = m1; n++; } } }
    if (n) { r.map = map; r.flipGrace = n; }
    if (c && !c.ok) r.flipGraceLeft = +c.dieCol.toFixed(1); }
  if (r && r.map && !r.dual && ["ship", "wave", "ufo", "swing"].includes(r.mode)) { const sealed = sealGates(r.map);
    if (sealed.n) { let ok = true; if (LC2 && r.presses) { const log = console.log; console.log = () => {}; let c = null;
        try { c = LC2.planCheck(Object.assign({ key }, r, { map: sealed.map })); } catch (e) { c = null; } finally { console.log = log; } ok = !!(c && c.ok); }
      if (ok) { r.map = sealed.map; r.gateSealed = sealed.n; } else r.gateOpen = sealed.n; } }
  // THE BALL AND SPIDER'S EDGE RIDES, LAST OF ALL (g211, 2026-12-22): the flip grace above takes blockers out again, so the ride is
  // closed on the finished piece: past the way in's grace (the first GF * 1.3 columns), and never at the cost of a press's window
  // (none under its own and TIGHT_TIER x the tier's target)
  if (r && r.map && !r.dual && LC2 && r.presses && r.presses.length && r.planOk && EDGE_MODES.has(r.mode) && opts.closeSlides !== false && !opts.draft) {
    const tn = typeof opts.tier === "string" ? opts.tier : null, floor = TIGHT_TIER * (WINDOW_MS[tn] || WINDOW_MS.normal), pw0 = playerWins(key, r), n0 = r.slidesClosed || 0; delete r.slidesLeft;
    closeSlides(key, r, LC2, tn, { from: Math.ceil(0.75 * COLS_PER_SEC * (+opts.speed || 1) * 1.3) + 1,
      ok: z => { if (!pw0) return true; const pw = playerWins(key, z); return !pw || pw.length !== pw0.length || !pw.some((ms, j) => ms < Math.min(pw0[j], floor) - 8); } });
    r.slidesClosed = (r.slidesClosed === n0 ? 0 : r.slidesClosed || 0) + n0; if (!r.slidesClosed) delete r.slidesClosed; }
  return Object.assign({ key, name: (z && z.name) || key, concept: CONCEPT[key], opts: o }, r); }

const CENTRE_MIN = 3, CENTRE_CAP = 16, CENTRE_HOLD = 2;   // ticks (240 a second): 12.5 ms a side at least for a tap (8 for a hold's edge); windows looked at up to 67 ms a side
// HOLD EDGES TOO (2026-12-05, layout stats extreme run 4: a ship plan cleared alone, but in the combo each press lands up to
// half a tick off (its own rounding of columns to ticks), and the open-loop holds drifted 0.3 rows by col 55 into a saw):
// every press and release edge of a flying hold is centred the same way as a tap, so the plan clears with any edge
// CENTRE_HOLD ticks either way. Edges keep their order (a release never passes the next press).
function centrePresses(key, r, LC, speed) {
  if (!r.presses.length) return;
  const tick = CUBE.X * speed / 30, W = r.map[0].length;
  // the plan as a flat list of edges: a tap is one, a hold two ([i, 0] press, [i, 1] release)
  const edges = []; r.presses.forEach((p, i) => { if (Array.isArray(p)) edges.push([i, 0, true], [i, 1, true]); else edges.push([i, null, false]); });
  const get = (ps, e) => e[1] == null ? ps[e[0]] : ps[e[0]][e[1]];
  const ok = ps => { const log = console.log; console.log = () => {}; try { return !!LC.planCheck(Object.assign({ key }, r, { presses: ps })).ok; } catch (e) { return false; } finally { console.log = log; } };
  const at = (ps, k, d) => { const e = edges[k], v = +(get(ps, e) + d * tick).toFixed(4);
    if (v < 0 || v > W) return null;
    if (k && v <= get(ps, edges[k - 1]) + (edges[k - 1][0] === e[0] ? tick : 0)) return null;
    if (k + 1 < edges.length && v >= get(ps, edges[k + 1]) - (edges[k + 1][0] === e[0] ? tick : 0)) return null;
    const p2 = ps.slice(); if (e[1] == null) p2[e[0]] = v; else { p2[e[0]] = ps[e[0]].slice(); p2[e[0]][e[1]] = v; } return p2; };
  const side = (ps, k, sg) => { let lo = 0, hi = CENTRE_CAP + 1; const t = d => { const p2 = at(ps, k, sg * d); return !!p2 && ok(p2); };
    if (t(hi)) return hi; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (t(m)) lo = m; else hi = m; } return lo; };
  let ps = r.presses.map(p => Array.isArray(p) ? p.slice() : p), n = 0;
  for (let k = 0; k < edges.length; k++) { const m = edges[k][2] ? CENTRE_HOLD : CENTRE_MIN, a = at(ps, k, -m), b = at(ps, k, m);
    if (a && b && ok(a) && ok(b)) continue;
    const e = side(ps, k, -1), l = side(ps, k, 1), d = Math.round((l - e) / 2); if (!d) continue;
    const p2 = at(ps, k, d); if (p2 && ok(p2)) { ps = p2; n++; } }
  if (n) { r.presses = ps; r.centred = n; const log = console.log; console.log = () => {}; try { const c = LC.planCheck(Object.assign({ key }, r)); if (c.path && c.path.length) r.path = c.path; } catch (e) {} finally { console.log = log; } } }
const HEAD_COLS = 3.5;   // the first press at most this many columns (~0.34 s at 1x) from a piece's left edge
// THE DOOR KEPT (2026-12-13, RainbowRoad with strict doors: every flappy came in at row 1 whatever entry it was asked -- the cut
// took off the 3-column pillar it comes in on, and the plan, replayed from the new edge, fell to the floor): with an entry asked,
// a cut is kept only when the plan still comes in at the same row (within half a row at column 1)
// A HELD PRESS INTO A BALL / SPIDER / ROBOT LIVES (g177, 2026-12-15): the level's join check (tools/transitions.js) holds the
// button on from the mode portal and wants 0.75 s alive. tools/stepgen.js builds its ball / spider pieces with an entry roof for
// it; a pass that moves the piece's head (trimHead) must keep it. heldEntry(r) -> true when the held run lives (or the mode has no
// such rule / the replay can't run here), held from 1.5 columns before the portal to just after it (the level's join meets the
// gate at another moment than this replay)
const HELD_MODES = new Set(["ball", "spider", "robot"]);
function heldEntry(r, sp) {
  if (!r || !r.map || !HELD_MODES.has(r.mode) || r.dual) return true;
  let PR, GD, SJ; try { PR = require("../lib/planreplay.js"); GD = require("./io.js").GD; SJ = require("../lib/scenejoin.js"); } catch (e) { return true; }
  const z = { map: r.map, mode: r.mode, presses: [], speedName: r.speedName, offsets: r.offsets }, P = { GD, SJ };
  const pc = PR.replay(z, P, { every: 8 }).portalCol; if (pc == null) return true;
  const ew = pc + 0.85 * COLS_PER_SEC * (+r.speed || sp || 1);
  const K = []; for (let k = -1.5; k <= 0.31; k += 0.125) K.push(k);
  return K.every(k => { const q = PR.replay(Object.assign({}, z, { presses: [[+(pc + k).toFixed(3), +ew.toFixed(3)]] }), P, { every: 4 }); return q.ok || (q.dieCol != null && (q.dieCol > ew || q.dieCol < 0.5)); });   // (a death in the join in front, before the piece, is the join's)
}
// hazards in a piece's way-in grace zone (graceZone's first span), counted
function graceHaz(r, sp) { const H = r.map.length, G = r.mode === "wave" ? waveRoom(sp) : Math.ceil(0.55 * COLS_PER_SEC * (+sp || 1)) + 1; let n = 0;
  for (let i = 0; i < H; i++) for (let c = 0; c <= Math.min(G, r.map[i].length - 1); c++) if ("^vijmnoqs".includes(r.map[i][c])) n++; return n; }
// is a wave piece's way in clear (g196): over its grace room the floor under the path never rises and the roof over it never
// comes down, so a player who lets go, holds or taps there meets no slope's face and no step
function waveHead(r, path, sp) {
  const H = r.map.length, at = (c, q) => q < 0 || q >= H ? "#" : r.map[H - 1 - q][c], SOL = "#/\\7r"; let pf = null, pr = null;
  for (let c = 0; c <= waveRoom(sp); c++) { const y = (path || []).find(q => q[0] >= c + 0.5); if (!y) return true;
    let q = Math.round(y[1]); while (q < H && SOL.includes(at(c, q))) q++; let f = q, u = q; while (!SOL.includes(at(c, f - 1))) f--; while (!SOL.includes(at(c, u))) u++;
    if (at(c, f - 1) === "/" || at(c, u) === "7" || (pf != null && f > pf) || (pr != null && u < pr)) return false; pf = f; pr = u; }
  return true; }
function trimHead(key, r, LC2, sp, door) {
  const held0 = HELD_MODES.has(r.mode) && heldEntry(r, sp);
  const rowAt1 = P => { const q = (P || []).find(q => q[0] >= 1); return q ? q[1] : null; }, door0 = door ? rowAt1(r.path) : null;
  const st = p => Array.isArray(p) ? p[0] : p, W = r.map[0].length, first = Math.min(...r.presses.map(st)), want = Math.floor(first - HEAD_COLS * sp);
  if (!(want >= 1) || W - want < 24) return 0;
  const sh = (p, k) => Array.isArray(p) ? p.map(x => +(x - k).toFixed(4)) : +(p - k).toFixed(4);
  for (const k of [want, Math.ceil(want * 0.66), Math.ceil(want * 0.33)].filter((x, i, a) => x >= 1 && a.indexOf(x) === i)) {
    const z = Object.assign({}, r, { map: r.map.map(l => l.slice(k)), presses: r.presses.map(p => sh(p, k)) }); if (r.roomIn) z.roomIn = Math.max(waveRoom(sp), r.roomIn - k);
    if (r.offsets) { z.offsets = {}; for (const [kk, v] of Object.entries(r.offsets)) { const [c, q] = kk.split(",").map(Number); if (c >= k) z.offsets[(c - k) + "," + q] = v; } }
    const log = console.log; console.log = () => {}; let c; try { c = LC2.planCheck(Object.assign({ key }, z)); } catch (e) { c = null; } finally { console.log = log; }
    if (!c || !c.ok) continue;
    if (door0 != null) { const d1 = rowAt1(c.path); if (d1 == null || Math.abs(d1 - door0) > 0.5) continue; }
    if (held0 && !heldEntry(z, sp)) continue;   // (the cut took the held press's room: g177)
    if (z.mode === "wave" && !waveHead(z, c.path, sp)) continue;   // (the cut moved a slope into the way in: g196, Hellgate 1:34 v24)
    if (graceHaz(z, sp) > graceHaz(r, sp)) continue;   // (the cut brought a hazard into the way-in's grace zone: g177, Hellgate v13's smooth ship)
    r.map = z.map; r.presses = z.presses; if (z.offsets) r.offsets = z.offsets; if (z.roomIn) r.roomIn = z.roomIn;
    r.path = c.path && c.path.length ? c.path : (r.path || []).map(q => [+(q[0] - k).toFixed(2), ...q.slice(1)]);
    if (r.orbClicks) r.orbClicks = r.orbClicks.map(q => Array.isArray(q) ? [q[0] - k, ...q.slice(1)] : q && typeof q === "object" && q.c != null ? Object.assign({}, q, { c: q.c - k }) : q);
    r.headCut = k; return k; }
  return 0; }
// how often a level builder should pick a type (1 = as often as any): Evgeni 2026-11-27 on hanging: "low priority on using
// such ... considering removing as others contain these feates"
// spikes at a ship corridor's edges: [c, r] of floor spikes (^ i m) and roof spikes (v j n) with a slope beside them (same row
// or the row of what holds them) or a column with nothing holding them, within `m` columns either side; tools/corridorroom.js
// counts them on built levels (EDGE)
// HAZARDS BACK ON SAFE SPOTS (Evgeni 2026-12-01: "the ship on the last floor is too empty again, need to add spikes";
// "the wave on floor is too easy ... make some hazard on the sides here and there"): the cliff-edge ban and the wider
// corridors left ship / wave pieces with few hazards near the flight. Until the piece reaches the tier's THREAT_MIN
// (tools/corridorroom.js: hazards the route passes within NEAR rows, per 10 columns), spikes go on flat walls (no cliff
// edge: shipEdgeCells) and saws in open air, each at least the tier's WALL_M from the planned flight, spread out, kept
// only while the plan still clears. r.hazFill = how many went in.
function hazFill(key, r, LC2, d0) {
  const CR = require("./corridorroom.js"), tier = CR.tierOf(d0), min = ((CR.THREAT_FILL[r.mode] || {})[tier]) || 0; if (!min) return 0;
  const H = r.map.length, W = r.map[0].length, half = r.mode === "wave" ? 5 : 15, wm = CR.WALL_M(tier, r.mode) + 6, near = CR.NEAR[r.mode] || 3;
  const at = (m, c, q) => q < 0 ? "#" : q >= H || c < 0 || c >= W ? "#" : m[H - 1 - q][c];
  const put = (m, c, q, ch) => { const n = m.slice(); n[H - 1 - q] = n[H - 1 - q].slice(0, c) + ch + n[H - 1 - q].slice(c + 1); return n; };
  const check = z => { const log = console.log; console.log = () => {}; try { return LC2.planCheck(Object.assign({ key }, z)); } catch (e) { return null; } finally { console.log = log; } };
  let base = check(r); if (!base || !base.ok || !base.path || !base.path.length) return 0;
  let th = CR.threatOfMap(r.map, base.path, r.mode), added = 0; if (th >= min) return 0;
  const HZ = "^vijmnoqs", GZf = graceZone(r);
  for (let round = 0; round < 14 && th < min; round++) {
    const P = base.path, cands = [];
    for (let c = 3; c < W - 3; c++) { const pr = P.filter(q => Math.abs(q[0] - c) <= 1.5).map(q => q[1]); if (!pr.length || GZf(c)) continue;
      const lo = Math.min(...pr), hi = Math.max(...pr), crowd = q => { for (let dc = -2; dc <= 2; dc++) for (let dq = -2; dq <= 2; dq++) if (HZ.includes(at(r.map, c + dc, q + dq))) return true; return false; };
      for (let q = 0; q < H; q++) { if (at(r.map, c, q) !== ".") continue;
        let ch = null, gap = 0, dist = 0;
        if (at(r.map, c, q - 1) === "#" && q + 0.7 <= lo) { ch = "^"; gap = (lo + 0.5) * 30 - half - (q * 30 + 21); dist = lo - q; }
        else if (at(r.map, c, q + 1) === "#" && q - 0.7 >= hi) { ch = "v"; gap = q * 30 + 9 - ((hi + 0.5) * 30 + half); dist = q - hi; }
        else if ((q > hi || q < lo) && [-1, 1].every(dc => "./\\7r".includes(at(r.map, c + dc, q))) && at(r.map, c, q > hi ? q - 1 : q + 1) === "." && [-1, 1].every(dc => at(r.map, c + dc, q > hi ? q - 1 : q + 1) !== "#")) { ch = "o";   // a saw on the wall's side of the flight: open toward the route, the wall behind it may hold it
          gap = q > hi ? q * 30 - 7 - ((hi + 0.5) * 30 + half) : q < lo ? (lo + 0.5) * 30 - half - (q * 30 + 23) : -1; dist = q > hi ? q - hi : lo - q; }
        if (!ch || gap < wm || dist > near || crowd(q)) continue;
        const m = put(r.map, c, q, ch); if (ch !== "o" && shipEdgeCells(m).some(([a, b]) => a === c && b === q)) continue;
        cands.push({ c, q, ch, m, score: (ch === "o" ? 0.5 : 0) + Math.min(...r.map.flatMap((l, i) => [...l].map((x, cc) => HZ.includes(x) ? Math.abs(cc - c) : 99))) / 10 - Math.abs(gap - wm) / 200 }); } }
    if (!cands.length) break; cands.sort((a, b) => b.score - a.score);
    let ok = false;
    for (const k of cands.slice(0, 4)) { const z = check(Object.assign({}, r, { map: k.m })); if (!z || !z.ok) continue;
      r.map = k.m; if (z.path && z.path.length) { base = z; r.path = z.path; } added++; ok = true; break; }
    if (!ok) break; th = CR.threatOfMap(r.map, base.path, r.mode); }
  if (added) r.hazFill = added; r.threat = +th.toFixed(2); return added;
}
function shipEdgeCells(map, m = 2) { const H = map.length, W = map[0].length, at = (c, r) => c < 0 || c >= W ? "#" : r < 0 ? "#" : r >= H ? "#" : map[H - 1 - r][c], out = [];
  const SL = "/\\7r", HOLD = "#";
  for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) { const ch = at(c, r), up = "^im".includes(ch), dn = "vjn".includes(ch); if (!up && !dn) continue;
    const b = up ? r - 1 : r + 1; let edge = (up ? b >= 0 : b < H) && !HOLD.includes(at(c, b));   // on a slope, or on nothing
    for (let k = 1; k <= m && !edge; k++) for (const x of [c - k, c + k]) { if (x < 0 || x >= W) continue;
      if (SL.includes(at(x, r)) || SL.includes(at(x, b)) || (up ? b >= 0 : b < H) && !HOLD.includes(at(x, b))) edge = true;
      // the surface steps up beside it (a block in the spike's own row next to it): tools/cliffspikes.js's "edge" too, which the
      // joins run on the level (g122, 2026-12-06: a spike the piece kept here was taken out of the level after its slides were
      // closed, so the level's piece slid where the checked one did not)
      if (k === 1 && HOLD.includes(at(x, r)) && x >= 0 && x < W) edge = true; }
    if (edge) out.push([c, r]); }
  return out; }
const PRIORITY = { hanging: 0.2 };
// RIDES (tools/rides.js, here so the page has it too): per column of the path the side the player touches; a run of columns
// on one side is a ride. BARE = GD's own ground under the map (y ~ 0) or the band's invisible roof over it (y ~ H - 1), with
// no structure: 2+ columns of that is a bare ride; a ride on a block / slope longer than o.max (3) columns is a plain ride
const RIDE_FLY = new Set(["ship", "wave", "swing", "ufo"]), BAND_ROLL = new Set(["ball", "spider"]), RIDE_SOLID = "#:", RIDE_SLOPE = "/\\7r";
function ridesOf(map, pth, o = {}) {
  // a wave slides a slope at its own 45 degrees: that is its flight, not a ride (only flat block faces count for it)
  const SL = o.mode === "wave" ? "" : RIDE_SLOPE;
  const H = map.length, W = map[0].length, at = (c, r) => (r < 0 || r >= H || c < 0 || c >= W) ? "" : map[H - 1 - r][c];
  const EPS = o.eps ?? 0.12, from = o.from ?? 2, to = W - (o.tail ?? 2), max = o.max ?? 3;   // the first 2 columns (the run-up) and the last 2 (the way out: the join takes the player on) left out
  // (a ball / spider ROLLS there only where the path is level: the top of an orb's throw is slow, not a roof. Read as one it got two
  // blocks hung over it, and the tap into the orb went from 279 to 100 ms: easy balls three times too hard, 2026-12-24)
  const P = pth || [], level = i => [i - 1, i + 1].every(k => !P[k] || Math.abs(P[k][1] - P[i][1]) < 0.005);
  const side = new Map();
  for (let i = 0; i < P.length; i++) { const [x, y] = P[i], c = Math.round(x); if (c < from || c >= to) continue;
    const r = Math.round(y), fr = y - r; let s = "";
    const below = at(c, r - 1), above = at(c, r + 1), here = at(c, r);
    if (y < EPS) s = BAND_ROLL.has(o.mode) ? "" : "bare floor"; else if (y > H - 1 - EPS) s = BAND_ROLL.has(o.mode) && !level(i) ? "" : "bare roof";   // (a ball on GD's ground: real ground, raised with its box)
    // a ball / spider rolls on its BAND's floor / roof (the portal sets it, lib/physics.js BAND: 8-9 rows), which can lie inside
    // the map: flat on a whole row with no block on either side of it = an invisible surface (layout stats extreme run 5: a ball
    // planned on its band's roof rode it a row lower once its box was raised under the same portal band and died on a spike)
    else if (BAND_ROLL.has(o.mode) && Math.abs(fr) < EPS && level(i) && here === "." && below === "." && above === "." && r >= 1) s = r * 2 >= H ? "bare roof" : "bare floor";
    else if ((RIDE_SOLID.includes(below) && below && fr < EPS && fr > -EPS) || (SL && SL.includes(here) && here) || (SL && SL.includes(below) && below && fr < 0.5)) s = "floor";
    else if ((RIDE_SOLID.includes(above) && above && fr > -EPS && fr < EPS) || (SL && SL.includes(above) && above && fr > -0.5)) s = "roof";
    const k = side.get(c) || {}; k[s || "free"] = (k[s || "free"] || 0) + 1; if (s) k.row = r; side.set(c, k); }
  const cols = [...side.keys()].sort((a, b) => a - b), lab = c => { const k = side.get(c); let best = "", n = k.free || 0; for (const q of ["bare floor", "bare roof", "floor", "roof"]) if ((k[q] || 0) > n) { best = q; n = k[q]; } return best; };
  const rides = []; let cur = null, on = 0;
  for (const c of cols) { const s = lab(c); if (s) on++;
    if (s && cur && cur.side === s && c - cur.c1 <= 1 && cur.row === side.get(c).row) cur.c1 = c; else { if (cur) rides.push(cur); cur = s ? { c0: c, c1: c, side: s, row: side.get(c).row } : null; } }
  if (cur) rides.push(cur);
  const long = rides.filter(q => q.c1 - q.c0 + 1 > (q.side.startsWith("bare") ? (o.maxBare ?? 1) : max));
  return { rides: long, bare: long.filter(q => q.side.startsWith("bare")).length, longest: rides.reduce((a, q) => Math.max(a, q.c1 - q.c0 + 1), 0), share: cols.length ? +(on / cols.length).toFixed(2) : 0 };
}
// the cover: a bare floor ride -> the whole piece a row up on a block floor (the path, presses unchanged: columns); a bare roof
// ride -> a block row over the map above the ride (+-2 columns); both tried, then each alone; kept when the plan still clears
function coverRides(key, r, LC2, winFloor = 0) {
  if (!r.map || !r.path || !r.presses || !r.planOk || r.dual || !(RIDE_FLY.has(r.mode) || BAND_ROLL.has(r.mode))) return;
  const q = ridesOf(r.map, r.path, { mode: r.mode }); if (!q.bare) return;
  const W = r.map[0].length, roofs = q.rides.filter(x => x.side === "bare roof"), floors = q.rides.filter(x => x.side === "bare floor");
  const build = (roof, floor, mg = 2) => { let m = r.map.slice(), path = r.path;
    // a ball / spider on its band inside the map: the surface it rolls on becomes blocks in that row (row over / under the ride)
    if (BAND_ROLL.has(r.mode)) { const H = m.length, g = m.map(l => [...l]);
      for (const x of (roof ? roofs : []).concat(floor ? floors : [])) { const q = x.side === "bare roof" ? x.row + 1 : x.row - 1;
        if (q < 0 || q >= H) continue; for (let c = Math.max(0, x.c0 - mg); c <= Math.min(W - 1, x.c1 + mg); c++) if (g[H - 1 - q][c] === ".") g[H - 1 - q][c] = "#"; }
      return { m: g.map(l => l.join("")), path }; }
    if (roof && roofs.length) { const top = Array(W).fill("."); for (const x of roofs) for (let c = Math.max(0, x.c0 - 2); c <= Math.min(W - 1, x.c1 + 2); c++) top[c] = "#"; m = [top.join("")].concat(m); }
    if (floor && floors.length) { m = m.concat(["#".repeat(W)]); path = path.map(([c, y, ...rest]) => [c, +(y + 1).toFixed(2), ...rest]); }
    // a wave dies sliding on a block face without GD's D block (CLAUDE.md Calibration): D tiles in the cells it slides through
    if (r.mode === "wave") { const H = m.length, g = m.map(l => [...l]), put = (c, q) => { if (c >= 0 && c < W && q >= 0 && q < H && g[H - 1 - q][c] === ".") g[H - 1 - q][c] = "D"; };
      for (const x of (roof ? roofs : []).concat(floor ? floors : [])) for (let c = x.c0 - 1; c <= x.c1 + 1; c++) put(c, x.side === "bare roof" ? H - 2 : 1);
      // ... and wherever else the path slides on the new floor (the way out on the ground, a dip)
      for (const [lowS, row] of [[floor && floors.length, 1], [roof && roofs.length, H - 2]]) { if (!lowS) continue;
        const cs = path.filter(([, y]) => row === 1 ? y < 1.3 : y > H - 2.3).map(([c]) => c).sort((a, b) => a - b);
        for (let i = 0; i < cs.length; i++) { const a = Math.floor(cs[i]), b = i + 1 < cs.length && cs[i + 1] - cs[i] < 1.2 ? Math.ceil(cs[i + 1]) : Math.ceil(cs[i]); for (let c = a; c <= b; c++) put(c, row); } }
      m = g.map(l => l.join("")); }
    return { m, path }; };
  const roll = BAND_ROLL.has(r.mode), st0 = r.presses.map(x => Array.isArray(x) ? x[0] : x), had = {};
  // (a ball / spider: blocks no wider than the ride when the wider ones would tighten a click)
  const tries = [[true, true], [true, false], [false, true]].filter(([a, b]) => (a && roofs.length) || (b && floors.length)).flatMap(t => roll ? [[...t, 2], [...t, 0]] : [t]);
  const tight = (m, roof, floor) => roll && winFloor > 0 && (roof ? roofs : []).concat(floor ? floors : []).some(x => st0.some((c, i) => c > x.c0 - 8 && c < x.c1 + 8
    && tapRoom(key, Object.assign({}, r, { map: m }), LC2, i, winFloor) < winFloor && (had[i] = had[i] ?? tapRoom(key, r, LC2, i, winFloor)) >= winFloor));
  for (const [roof, floor, mg] of tries) { const t = build(roof, floor, mg); if (t.m === r.map) continue;
    const log = console.log; console.log = () => {}; let c = null; try { c = LC2.planCheck(Object.assign({}, r, { key, map: t.m, path: t.path })); } catch (e) { c = null; } finally { console.log = log; }
    if (!c || !c.ok) continue;
    const path = c.path && c.path.length ? c.path : t.path, left = ridesOf(t.m, path, { mode: r.mode });
    if (left.bare >= q.bare) continue;
    if (tight(t.m, roof, floor)) continue;
    r.map = t.m; r.path = path; r.rideCover = { roof: roof ? roofs.length : 0, floor: floor ? floors.length : 0 }; if (left.bare) r.bareRides = left.bare; else delete r.bareRides; return; }
  r.bareRides = q.bare; }
module.exports = { waveWins, playerWins, waveRoom, heldEntry, HELD_MODES, wallFill, closePrejumps, blockSlide, blockSlides, closeSlides, slidesOfPlan, SLIDE_OFF, calibTier, nearestTier, CALIB, ridesOf, coverRides, hazPattern, hazFill, shipEdgeCells, TYPE_EASE, releaseWins, third, tuneWindows, WINDOW_MS, orientHazards, hazardFaults, sawCut, gateFill, unhold, PRIORITY, GEN, CONCEPT, KEYS, TIERS, CUBE_CPS, make, rng, tunnel, flyPlan, shipStep, ctx };
// click-by-click section types (tools/stepgen.js) register themselves in GEN; node only (the page bundle does not carry them yet)
if (typeof require === "function" && typeof module !== "undefined" && module.exports && !(typeof window !== "undefined")) { try { require("./stepgen.js"); } catch (e) { if (process.env.STEPDBG) console.error(e); } }

if (require.main === module) {
  const a = process.argv.slice(2), arg = k => { const i = a.indexOf("--" + k); return i >= 0 ? a[i + 1] : null; }, cmd = a[0];
  const pos = []; for (let i = 1; i < a.length; i++) { if (a[i].startsWith("--")) { if (a[i] !== "--show") i++; continue; } pos.push(a[i]); }
  // --song <key> --from <s>: the section follows that song's real hits from that second on (tools/sectionbeats.js)
  const songB = cols => arg("song") ? require("./sectionbeats.js").songBeats(arg("song"), +(arg("from") || 0), +(arg("from") || 0) + (+cols || 32) / COLS_PER_SEC + 1) : undefined;
  if (cmd === "show") { const z = make(pos[0], { cols: arg("cols"), rows: arg("rows"), seed: arg("seed"), tier: arg("tier"), bpm: arg("bpm"), beats: songB(arg("cols")) });
    console.log(z.key + " (" + z.mode + ", " + z.map[0].length + " x " + z.map.length + "): " + z.concept + "\n" + z.map.join("\n")); }
  else if (cmd === "check") {
    require("./heavy.js").claim();
    const LC = require("./layoutcheck.js"), cols = (arg("cols") || "30,60,120").split(",").map(Number), seeds = (arg("seeds") || "1,2").split(",").map(Number), tiers = (arg("tiers") || "normal").split(",");
    let ok = 0, n = 0;
    for (const key of pos.length ? pos : KEYS) for (const tier of tiers) for (const W of cols) for (const seed of seeds) {
      const z = make(key, { cols: W, seed, tier, bpm: arg("bpm"), beats: songB(W) }); n++;
      const c = LC.check(z); if (c.ok) ok++;
      console.log(`${key.padEnd(13)} ${tier.padEnd(6)} ${String(W).padStart(4)} cols seed ${seed}: ` + (c.ok ? `solves, ${c.presses} presses, ${c.label} (~${c.attempts})${c.tight[0] ? ", tightest " + c.tight[0].ms + " ms" : ""}` : `NO: dies at col ${c.dieCol} row ${c.dieRow}: ${c.why}`) + `  [${(c.ms / 1000).toFixed(0)} s]`);
      if (!c.ok && a.includes("--show")) console.log(z.map.map(l => "   " + l).join("\n"));
    }
    console.log(`${ok} of ${n} solve`);
  } else console.log("usage: node tools/sectiongen.js show <key> [--cols N] [--tier easy|normal|hard|harder] [--bpm B | --song <key> --from <s>] | check [key ...] [--cols 30,60,120] [--seeds 1,2] [--tiers easy,hard]\nkeys: " + KEYS.join(", "));
}
