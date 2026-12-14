// node tools/towergen.js show  [--floors 5] [--cols 18] [--seed 1] [--tier easy|normal|hard|harder] [--climb pad|orb|mix]
// node tools/towergen.js check [--seeds 1-20] [--floors 3,5,7] [--tiers easy,normal,hard] [--cols 16,18,20]
// node tools/towergen.js lab   [--out levels/lab/gdlm_83_tower_lab.gdlvl] [--camera static|none]
//
// THE TOWER CLIMB, a section type (Evgeni 2026-11-29: "a gameplay (like in the end of dash), where you just play on the same
// static (or rising) screen. back and forth or always same side, each time 1 level higher. obviously this is just a template
// for many things"). knowledge/section_types.md "Tower climb".
//
// The concept: one screen-wide room, floors stacked F high (F odd, so the top floor runs right and leaves on the right). The
// cube runs a floor, a climb at the floor's far end lifts it through a shaft to the next floor, and a rotate-gameplay
// trigger (2900, the reverse Dash uses; lib/physics.js "rotated gameplay") turns its travel round while it is above the
// next floor, so it runs that floor the other way: back and forth, one floor higher each time. The outer walls stand at both
// ends, so a missed turn or a missed climb runs into a wall.
//
// PRESSES FIRST (knowledge/checklist.md, project rule): floor by floor, the climb at the floor's end is placed and the turn
// tuned on the sim's own arc (turn when the feet clear the next floor), then the floor's jumps are planned (pace by the
// tier), the sim flies them, and spikes go where the planned arc is high and the floor run would meet them -- so every
// planned press is needed (dropped, the cube meets that spike) and the plan clears by construction. check() replays it:
// plan clears, no press dies, each press dropped dies, the solver's fewest presses is no lower than the plan's (no secret
// way), every floor is landed on, and the whole room fits one screen across.
//
// Channels (GD's trigger queue, PHYSICS.md "Rotated gameplay"): turn k sits in channel ch(k) and switches to ch(k+1); the
// last turn switches back to channel 0, so the rest of the level's triggers (channel 0) carry on after the tower. Channels
// B+1 .. B+F-2 are the tower's (B = o.chanBase, default 40); two towers in one level need different bases.
//
// Units: section columns c (0 = the room's left wall) and rows r (0 = the ground row). Floor k's top is k * P rows up
// (P = pitch, 5: a 1-row slab and 4 rows of air -- a cube jump's head reaches 3.1 rows, so 3 rows of air would bonk).
// gen(o) -> { key, mode, cols, rows, floors, pitch, map (rows top first, the board's letters + T red pad, < > turns),
//            objects ([id, col, row, extra] like the board's samples, extra.x / extra.y = exact units), ticks (the planned
//            presses, ticks after the player's centre crosses the section's x 0), exitRow, info }
// level(z, {runup, after, camera}) -> {objects (GD objects), header, x0, ticks (absolute)}: the section alone as a level.
"use strict";
const GS = require("./genscore.js");
const path = require("path"), fs = require("fs");
const { GD } = require("./io.js");
const SG = require("./sectiongen.js");
const MK = require("./make.js");

const LANE_G = 9900, CD_G = 9800, MK_G = 9850, TP_G = 9950, TIERS = SG.TIERS, PITCH = 5, RUNUP = 10, AFTER = 10, CHAN_BASE = 40;
const PAD = { pad: 1332 }, ORB = 36;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// the GD object for a [id, col, row, extra] cell (as lib/planreplay.js obj)
function obj(id, x, y, ex = {}) { return { id, x: +x.toFixed(3), y: +y.toFixed(3), rot: ex.rot || 0, flipX: !!ex.flipX, flipY: !!ex.flipY, props: ex.props || {} }; }

// the turn after floor k: onto floor k+1, travel left when k is even
function turnObj(k, F, x, y, base) {
  const ch = j => j === 0 ? 0 : base + j, left = k % 2 === 0, next = k + 1 === F - 1 ? 0 : ch(k + 1);
  return obj(2900, x, y, { flipX: left, props: { "166": "2", "167": left ? "3" : "4", "170": String(ch(k)), "171": "1", "173": String(next) } });
}

// the room's static parts for F floors: outer walls (open at the entrance and the exit), the slabs with their shafts, a roof
function shell(W, F, S, P, same, gr) {
  const cells = [];   // [col, row] of blocks
  const top = F * P;  // the roof's row
  if (gr) {   // ROOMS: each floor its own sealed box (floor slab, ceiling, two walls), an empty row between boxes
    for (let k = 0; k < F; k++) { const b = k * P, ceil = b + P - 1 - gr;
      if (k > 0) for (let c = 0; c < W; c++) cells.push([c, b - 1]);
      for (let c = 0; c < W; c++) cells.push([c, ceil]);
      for (let r = b; r < ceil; r++) { if (k > 0) cells.push([0, r]); if (k < F - 1) cells.push([W - 1, r]); } }
    return cells; }
  if (same) {   // same side: full slabs (no shafts), the walls open only at the entrance (floor 0, left) and the exit (top floor, right)
    for (let r = 0; r <= top; r++) { if (r >= P - 1) cells.push([0, r]); if (!(r >= (F - 1) * P && r < F * P - 1)) cells.push([W - 1, r]); }
    for (let k = 1; k < F; k++) for (let c = 1; c < W - 1; c++) cells.push([c, k * P - 1]);
    for (let c = 1; c < W - 1; c++) cells.push([c, top]);
    return cells; }
  for (let r = 0; r <= top; r++) {
    const entr = r >= 0 && r < P - 1, exit = r >= (F - 1) * P && r < F * P - 1;
    if (!entr) cells.push([0, r]);
    if (!exit) cells.push([W - 1, r]);
  }
  for (let k = 1; k < F; k++) { const r = k * P - 1, shaftRight = (k - 1) % 2 === 0;   // the slab under floor k; its shaft is where floor k-1 ends
    for (let c = 1; c < W - 1; c++) { const inShaft = shaftRight ? c >= W - 1 - S : c <= S; if (!inShaft) cells.push([c, r]); } }
  for (let c = 1; c < W - 1; c++) cells.push([c, top]);
  return cells;
}

function gen(o = {}) {
  const seed = o.seed ?? 1, R = SG.rng(seed), tierD = t => typeof t === "number" ? t : (TIERS[t] ?? 0.2);
  // A TIER PER FLOOR (Evgeni 2026-11-29, the tower design: "each level we increase the difficulty", normal -> demon): o.tiers
  // = one tier per floor (names or numbers); else o.tier for every floor. dOf(k) is floor k's; d (the tower's) its hardest.
  const dOf = k => tierD(o.tiers ? o.tiers[Math.min(k, o.tiers.length - 1)] : o.tier), d = o.tiers ? Math.max(...o.tiers.map(tierD)) : tierD(o.tier);
  // SAME SIDE (o.side "same", round 2): every floor runs right; at its right end a teleport portal (2.2's 2902, key 51 = its
  // exit 2064's group) puts the cube back at the left wall one floor up -- no climb, no turn, any F. UNCHECKED in GD (the
  // sim's 2902: to the target's x and y, speed kept; knowledge/teleport_keys.md): GDLM 85 lab asks it.
  // ROOMS (o.side "rooms", Evgeni 2026-11-29: "you teleport to the next, not jumping into it. isolated parts", "the camera
  // is static, goes 1 level at a time up", "small delay between the levels, and an entrance / exit marked"): the same-side
  // tower with each floor a sealed box and an empty row between boxes; a calm run-in after each arrival; door panels behind
  // every way in and out; a touch-triggered static camera at each arrival (an x trigger would fire on floor 0 already).
  const ROOMS = o.side === "rooms", SAME = o.side === "same" || ROOMS, GR = ROOMS ? 2 : 0;
  // FLOORS FROM OUR SECTION GENERATORS (Evgeni 2026-11-29, the tower design: "using our generators"): o.floorGen (rooms only)
  // = each floor's run is a cube piece of tools/sectiongen.js (entrance, opencube, closecube, staircase, hanging), made at the
  // floor's own tier, GEN_ROWS rows tall (the room's air), its planned presses turned into ticks on the floor's arrival;
  // flat run-ins before and after it at its entry / exit heights, the arrival and the teleport at those heights.
  const GENF = ROOMS && !!o.floorGen, GEN_ROWS = o.genRows ?? 8, SONG = o.song && (o.song.parts || o.song.starts) ? o.song : null;
  // NO SONG TWICE (Evgeni 2026-12-02, tools/songend.js usedSongs): the tower checks its own song once here; its floors are parts of
  // it, so their typebuild briefs carry reuseSong. o.reuseSong (towerlab --reuse-song): a regen of a level already on that song
  if (SONG && SONG.id && o.floorBuild && !o.reuseSong) { const u = require("./songend.js").usedSongs().get(String(SONG.id)); if (u) throw new Error(`tower: song ${SONG.id} is already used by ${u} (towerlab --reuse-song for a regen of that level)`); }
  // LONG FLOORS ON ONE UNBROKEN SONG (v4, Evgeni 2026-11-30: "lets make somethjing not only 1 screen length. the camera is
  // stuck on our level, but lets make it longer. and it gets harder each level ... now the song is cut off on each level its
  // not smooth. if i just 1 attempt it i should not hear any jumps"): o.long = {bars, cd} with o.song.starts (the song second
  // each floor's gameplay starts on, a bar line): every floor lasts exactly `bars` bars of the song -- a one-bar run-in with
  // a 3-2-1 on its beats (cd columns from the door), a generated piece several screens long, a short run-out to the teleport --
  // and the teleport straight to the next room's door (no holding lane, no Song trigger: the song is never touched, a death
  // restarts it with the level). Each teleport's x is tuned on the sim so the next floor's piece starts on its bar to the
  // tick. No static camera: GD's own camera follows the cube along the floor (zoomed out a bit).
  const LONG = GENF && SONG && SONG.starts && o.long ? o.long : null, V1 = 1.2982501983642578 * 240;
  const BAR = SONG ? 240 / SONG.bpm : 0, LCD = LONG ? (LONG.cd ?? 16) : 0;
  // the room: wide enough that the teleport (one floor's time after the door, ~45 + bars * bar * V) stands a few columns
  // before the far wall; the piece fills it but a short run-out
  const LW = LONG ? Math.ceil((45 + LONG.bars * BAR * V1 + 90) / 30) : 0, LL = LONG ? LW - LCD - (LONG.out ?? 6) : 0;   // v8: run-out 6 (was 8), Evgeni: "no too much dead time in the tower"
  let F = o.floors ?? (o.tiers ? o.tiers.length : 5); if (F % 2 === 0 && !SAME) F++;   // odd: the top floor runs right, out of the room's right side
  // PITCH: 5 rows (a 1-row slab + 4 of air) by default; on hard+ tiers half the towers get 6 (5 of air), which leaves room
  // for a mid-floor orb's hop under the slab above. A pitch-6 tower climbs by red pads only: the yellow pad + orb climb
  // leaves its turn a 4-8 tick window there (fragile), the red pad 14-20; pitch 5 gives 32-50.
  const tall = o.pitch ? o.pitch >= 6 : (d >= 0.5 && o.climb !== "orb" && R.chance(0.5));
  const W = LONG ? LW : o.cols ?? 22, P = GENF ? GEN_ROWS + 1 + GR : (o.pitch ?? (tall ? 6 : PITCH)) + GR, climbKind = P - GR >= 6 ? "pad" : (o.climb || "mix");
  const S = o.shaft ?? (climbKind === "pad" ? 3 : 4), base = o.chanBase ?? CHAN_BASE;
  const blocks = shell(W, F, S, P, SAME, GR), parts = [], ticks = [], floors = [];
  // a press's own hold (ticks) where it is not a tap: the mixed-mode floors (o.floorBuild) hold the ship / ufo / wave
  const holds = new Map(), evOf = (tk, T0) => tk.map(t => holds.has(t) ? [{ tick: t + T0, type: "press" }, { tick: t + T0 + holds.get(t), type: "release" }] : [t + T0]).flat();
  const fy = k => k * P * 30;   // floor k's top, units
  // THE PAUSE (rooms, Evgeni 2026-11-29: "a delay in the gameplay, and a marker, and then the gameplay continues. lets say
  // 3 2 1 countdown per level before the gameplay resumes"): a GD cube can't stand still, so each teleport sends it to a
  // HOLDING LANE far above the tower (off the static camera's view), hidden (1612), for PAUSE s; meanwhile the next room is
  // shown with a big 3 / 2 / 1 (text 914, toggled by touch triggers in the lane, one a second); at the lane's end the cube is
  // shown (1613) and a second teleport puts it at the room's door. Every trigger the lane might cross is touch-triggered
  // (an x trigger would fire again from the lane). PAUSE <= 3.3 s keeps the lane inside the level's x range.
  const PAUSE = LONG ? 0 : Math.min(3.3, o.pause ?? (ROOMS ? 3 : 0)), lane = [];
  const room = { W, F, P, S, chanBase: base, gr: GR, side: o.side || "back", lane, pause: PAUSE, theme: o.theme ? themeOf(o.tiers || [o.tier], F) : null, long: LONG ? Object.assign({}, LONG, { cd: LCD, span: LL }) : null };
  // world sim of what is built so far, the player starting RUNUP columns before the room
  const sim = (extra, tk) => { const L = assemble({ W, F, P, blocks, parts: parts.concat(extra || []), lane, long: LONG }, { runup: RUNUP, after: AFTER });
    const w = GD.makeWorld(L.objects, L.header), T0 = L.T0;
    const r = GD.run(w, evOf(tk || ticks, T0));
    return { r, T0, w, L, wp: r.path.map(s => { const [X, Y] = GD.worldXY(s); return { X: X - L.x0 - (LONG ? floorShift({ W, F, P }, Y) : 0), Y, t: s.tick, g: s.grounded, hd: s.hd || 0, dead: s.dead, vy: s.vy }; }) }; };
  // one generated floor: tries up to 8 pieces (types never the floor below's, seeds on), each placed, its presses timed on the
  // sim's own arrival, kept when the run gets from the arrival to the teleport (or the room's exit) alive
  const GEN_TYPES = o.genTypes || ["opencube", "closecube", "staircase", "hanging", "entrance"];
  function genFloor(k, top, start, dk) {
    if (o.floorBuild) return tbFloor(k, top, start, dk);
    const dc = LONG ? LCD : k === 0 ? 3 : 5, L = LONG ? LL : W - 2 - dc - 3, r0 = top / 30, last = k === F - 1;
    const heights = map => { const h = map.length, col = c => { let n = 0; while (n < h && "#:".includes(map[h - 1 - n][c])) n++; return n; };
      return [col(0), col(map[0].length - 1)]; };
    // CANDIDATES (the tower's ramp: "each level we increase the difficulty"): up to NC pieces that clear, kept on the side;
    // the one whose presses a second come nearest the floor's target (busier toward demon) wins, a press that can be left
    // out (the floor still cleared without it: a skip) costing it half a press a second
    let lastQ = null; const cands = [], NC = o.genCands ?? 10, target = 0.9 + 0.35 * dk, secs = L / 10.386;
    // the tier's window (tools/sectiongen.js WINDOW_MS), between the named tiers by the tier number
    const WT = Object.entries(SG.TIERS).map(([n, v]) => [v, SG.WINDOW_MS[n]]).filter(x => x[1]).sort((a, b) => a[0] - b[0]);
    const wantMs = (() => { if (dk <= WT[0][0]) return WT[0][1]; for (let i = 1; i < WT.length; i++) if (dk <= WT[i][0]) { const [a, wa] = WT[i - 1], [b, wb] = WT[i]; return wa + (wb - wa) * (dk - a) / (b - a); } return WT[WT.length - 1][1]; })();
    // never easier than the floor below (its median window)
    const prevMed = k > 0 && floors[k - 1] ? floors[k - 1].wMed : 0;
    const throughOf = q => last ? q.r.done && !q.r.dead : q.wp.some(p => p.t >= (start.t == null ? 0 : start.t + q.T0) && p.Y > top + (P - 1 - GR) * 30);
    for (let att = 0; att < 24 && cands.length < NC; att++) {
      const types = GEN_TYPES.filter(t => t !== (floors[k - 1] || {}).type), type = types[(R.int(0, 99) + att) % types.length];
      const seedK = seed * 1009 + k * 97 + att * 13;
      if (process.env.TG_DEBUG) console.error('floor', k, 'try', type, att);
      // ON THE SONG (o.song: {id, parts: song second each floor starts at, bpm, t0}): the piece's column 0 comes at song second
      // part_k + its run from the door; the song's beats from there are the generator's beats (presses near them)
      let beats; if (SONG) { const V = 311.58, s0 = LONG ? SONG.starts[k] : SONG.parts[k] + ((dc * 30) - (k === 0 ? 0 : start.X)) / V, per = 60 / SONG.bpm; beats = [];
        for (let i = Math.ceil((s0 - SONG.t0) / per); SONG.t0 + i * per < s0 + L / 10.386 + 1; i++) beats.push({ t: SONG.t0 + i * per - s0, s: i % 4 === 0 ? 1 : 0.7 }); }
      let z; try { z = SG.GEN[type]({ cols: L, rows: GEN_ROWS, seed: seedK, tier: dk, entry: k === 0 ? 0 : undefined, beats, paceMul: o.genPace ? o.genPace(dk) : 1 }); } catch (e) { continue; }
      if (!z || !z.map || !Array.isArray(z.presses) || z.presses.some(q => Array.isArray(q)) || z.mode !== "cube") continue;
      if (z.map.length !== GEN_ROWS || z.map[0].length !== L) continue;
      // THE TIMING KNOB on the top floors (sectiongen tuneWindows: edges nudged until each press's window is near the tier's
      // ms): from insane up, where the cube pieces' own windows stay at a plain jump's ~140 ms
      if (dk >= 1 && o.genTune !== false) try { SG.tuneWindows(type, z, require("./layoutcheck.js"), wantMs); } catch (e) { /* keep it untuned */ }
      const [hIn, hOut] = heights(z.map); if (process.env.TG_DEBUG) console.error('  h', hIn, hOut, z.map.length, z.map[0].length, L); if (k === 0 && hIn > 2) continue; if (hIn > GEN_ROWS - 4 || hOut > GEN_ROWS - 4) continue;
      const np = parts.length, nt = ticks.length, nl = lane.length;
      for (const q of require("./designthemes.js").withOffsets(require("./designthemes.js").sampleOf(z.map), z.offsets)) {
        const go = MK.toObj([q[0], q[1] + dc, q[2] + r0, q[3]], "towergen"); delete go.props["155"]; parts.push({ k, part: "gen", o: obj(go.id, go.x, go.y, { rot: go.rot, flipX: go.flipX, flipY: go.flipY, props: go.props }) }); }
      // the run-in at the entry's height; on floor 0 (the cube comes in on the ground) a 45-degree ramp up to it
      for (let c = 1; c < dc; c++) for (let r = 0; r < hIn; r++) { const ramp = k === 0 && c - (dc - hIn) === r;
        if (k === 0 && c - (dc - hIn) < r) continue;
        parts.push({ k, part: "genfill", o: ramp ? obj(MK.TYPES.slope, c * 30 + 15, top + r * 30 + 15) : obj(1, c * 30 + 15, top + r * 30 + 15) }); }
      for (let c = dc + L; c < W - 1; c++) for (let r = 0; r < hOut; r++) parts.push({ k, part: "genfill", o: obj(1, c * 30 + 15, top + r * 30 + 15) });
      // the presses: column c of the piece = the tick the player's centre passes (dc + c) * 30 on this floor
      if (k > 0) { const pe = parts.find(p => p.part === "tpexit" && p.k === k - 1); if (pe) pe.o.y = top + hIn * 30 + 15; floors[k - 1].nextEntry = hIn; }
      // one press at a time (the run without the later presses dies at their obstacle), each on the sim's path as it is
      let q0 = sim(); const t0 = start.t == null ? 0 : start.t + q0.T0, tks = []; let okT = true, run = [];
      for (const c of z.presses) { const X = (dc + c) * 30; run = q0.wp.filter(p => p.t >= t0 && p.Y >= top - 30 && p.Y < top + GEN_ROWS * 30);
        const p = run.find(w => w.X >= X); if (!p) { okT = false; break; } tks.push(p.t - q0.T0); q0 = sim(null, ticks.concat(tks).sort((a, b) => a - b)); }
      if (!okT) { if (process.env.TG_DEBUG) { const e = q0.wp[q0.wp.length - 1]; console.error('floor', k, type, 'presses off the run', run.length, z.presses, 'end', e && Math.round(e.X), e && ((e.Y - top) / 30).toFixed(1), 'start', JSON.stringify(start)); } parts.length = np; continue; }
      ticks.push(...tks); ticks.sort((a, b) => a - b);
      const rec = { k, right: true, start, type, seed: seedK, tier: dk, jumps: tks.map(t => ({ tick: t, kind: "gen", spikes: [] })), hIn, hOut };
      if (!last) {   // the teleport at the exit's height, its way out at the next floor's door (moved once that floor is made)
        rec.padX = LONG ? 45 + LONG.bars * BAR * V1 - 20 : (W - 3) * 30 + 15; rec.kind = "tp"; const G = TP_G + k;
        parts.push({ k, part: "tp", o: obj(2902, rec.padX, top + hOut * 30 + 45, { props: { "51": String(PAUSE ? LANE_G + k : G), "11": "1", "36": "1", "350": "1", "135": "1" } }) });
        // A TRANSITION YOU CAN'T DIE IN OR SKIP (Evgeni 2026-11-30: "in transitions where no gameplay is done i shouldnt be
        // able to die or skip anything"): the long floor's teleport stacked to the ceiling, so a jump in the run-out still
        // takes it (one alone, a jump over it ran into the far wall)
        if (LONG) for (let y = top + hOut * 30 + 135; y < top + (P - 1 - GR) * 30 - 30; y += 90) parts.push({ k, part: "tpstack", o: obj(2902, rec.padX, y, { props: { "51": String(G), "11": "1", "36": "1", "350": "1", "135": "1" } }) });
        parts.push({ k, part: "tpexit", o: obj(2064, 45, fy(k + 1) + 15, { props: { "57": String(G), "135": "1" } }) });
        if (PAUSE) lane.push(...laneOf(k, rec.padX, top + hOut * 30, F * P * 30, fy(k + 1), W, PAUSE, (P - 1 - GR) * 30, room.theme, SONG)); }
      const q1 = sim(), after = q1.wp.filter(p => p.t >= t0);
      const through = last ? q1.r.done && !q1.r.dead : after.some(p => p.Y > top + (P - 1 - GR) * 30);
      if (!through) { if (process.env.TG_DEBUG) { const e = q1.wp[q1.wp.length - 1]; console.error('floor', k, type, 'not through: died at', e && Math.round(e.X / 30), e && ((e.Y - top) / 30).toFixed(1), q1.r.why); }
        lastQ = q1; parts.length = np; ticks.length = nt; lane.length = nl; continue; }
      const all = ticks.slice(); let skips = 0; for (const t of tks) if (throughOf(sim(null, all.filter(x => x !== t)))) skips++;
      // each press's window (ms): moved 2 ticks at a time either way while the floor still clears
      const win = tks.map(t => { let a = 0, b = 0; const at = dt => throughOf(sim(null, all.map(x => x === t ? x + dt : x).sort((p, q) => p - q)));
        while (a < 80 && at(-(a + 2))) a += 2; while (b < 80 && at(b + 2)) b += 2; return Math.round((a + b + 1) / 240 * 1000); });
      const wMed = win.slice().sort((p, q) => p - q)[Math.floor(win.length / 2)] || 400;
      rec.pps = +(tks.length / secs).toFixed(2); rec.skips = skips; rec.windows = win;
      // A GOOD GENERATION (tools/genscore.js, the score every best-of-N shares; Evgeni 2026-11-30): heights used, ground time,
      // low-cps parts, time with no input; higher is better there, so a tenth of it comes off this lower-is-better score
      const gs = GS.score(GS.fromRun(after.filter(p => p.Y >= top - 30 && p.Y < top + GEN_ROWS * 30), tks.map(t => t + q1.T0), { t0, top, rows: GEN_ROWS, secs, mode: "cube" }));
      rec.genscore = gs.score; if (process.env.TG_DEBUG || o.verbose) console.error(`floor ${k} ${type}: genscore ${GS.report(gs)}`);
      cands.push({ rec, add: parts.slice(np), tks, lan: lane.slice(nl), hIn, score: Math.abs(tks.length / secs - target) + 0.5 * skips + 1.5 * Math.abs(Math.log(wMed / wantMs)) + (prevMed && wMed > prevMed ? 2 : 0) - gs.score / 10 });
      rec.wMed = wMed;
      parts.length = np; ticks.length = nt; lane.length = nl;
    }
    if (!cands.length) return { fail: "no generated piece clears floor " + k, q: lastQ };
    const best = cands.reduce((a, b) => b.score < a.score ? b : a);
    parts.push(...best.add); ticks.push(...best.tks); ticks.sort((a, b) => a - b); lane.push(...best.lan);
    if (k > 0) { const pe = parts.find(p => p.part === "tpexit" && p.k === k - 1); if (pe) pe.o.y = top + best.hIn * 30 + 15; floors[k - 1].nextEntry = best.hIn; }
    best.rec.cands = cands.length; best.rec.target = +target.toFixed(2); best.rec.wantMs = Math.round(wantMs);
    return { rec: best.rec };
  }
  // MIXED-MODE FLOORS (v5, Evgeni 2026-11-30 after playing v4: "the gameplay is very bland, all cube. i want good variance, more
  // gameplay per section", "much more gameplay difference"): o.floorBuild[k] = the floor's modes ([{mode, type?}], the first a
  // cube: the door is a cube run) -- the floor is built by tools/typebuild.js as a little level of its own (a section per mode,
  // cut on the song's bars, joined with its portal walls, follow portals, wave arms; each section's seed checked by the
  // solver), its map put in the room after the run-in, and its checked presses (holds too) timed on the sim's arrival; where
  // the stitched presses die (a join), tools/seedsolve.js repairs only there. Out of a flying or flipped last section, one
  // stretched cube + gravity portal in the run-out, so every door is a cube on its feet.
  function tbFloor(k, top, start, dk) {
    const TB = require("./typebuild.js"), SS = require("./seedsolve.js"), dc = LCD, L = LL, r0 = top / 30, last = k === F - 1;
    const plan = o.floorBuild[k] || o.floorBuild[o.floorBuild.length - 1], tierName = o.genTiers ? o.genTiers[Math.min(k, o.genTiers.length - 1)] : Object.entries(SG.TIERS).reduce((a, b) => Math.abs(b[1] - dk) < Math.abs(a[1] - dk) ? b : a)[0];   // o.genTiers: the generator's tier per floor apart from the face (v6)
    // THE DOOR CONTRACT (Evgeni 2026-11-30: "the whole point of the tower is to easily iterate and swap", "its just entrace and
    // exit", "swapping the layout"): a floor's layout depends only on its own plan (modes, tier, pace, plan.seed) and its slot's
    // song part -- it enters on the room's floor (nextEntry 0) and leaves by the door at the far end, so a new layout in one
    // slot (towerlab --layouts / --reroll) regenerates that floor alone; the rest come from the cache (typebuild, gencache)
    const s0 = plan.from ?? SONG.starts[k], nS = plan.modes.length; let secs = (L - 4) / 10.386;   // the joins add columns: shorter on each retry that came out too wide
    let tMin = 0; const inner = (P - 1 - GR) * 30, through = res => { if (last) return !!res.done && !res.dead;
      for (let i = tMin; i < res.path.length; i++) if (GD.worldXY(res.path[i])[1] > top + inner) return true; return false; };
    const tk0 = ticks.slice(), h0 = new Map(holds), restore = () => { ticks.length = 0; ticks.push(...tk0); holds.clear(); for (const [a, b] of h0) holds.set(a, b); };
    let lastQ = null;
    // v11: a floor that clears but runs over the dead-time limits is remembered (the least over), and if no try meets them it is
    // built again and kept (v10 accepted whatever the LAST try was; when that one died the tower had no floor at all)
    // the floor record (o.floorStore): this floor's saved brief and typebuild result, used only for --keep / --section on a plan
    // that has not changed since (sig: the plan, the room and its song part)
    const sig = JSON.stringify({ plan, L, GEN_ROWS, s0, tierName, top }), saved = STORE && STORE.floors[k], KEEPk = o.keep ? o.keep.has(k) : !!(o.redo && !o.redo[k]),   /* --section alone keeps every other floor from the record */ redoAvoid = new Set();
    const useSv = saved && saved.sig === sig && (KEEPk || (o.redo && o.redo[k])) ? saved : null;
    if ((KEEPk || (o.redo && o.redo[k])) && !useSv) console.log(`  floor ${k + 1}: ${saved ? "its plan changed since the floor record" : "no floor record"}: built fresh`);
    const NT = o.floorTries ?? 12, tbMemo = new Map(), briefMemo = new Map(); let bestAtt = null, bestOver = Infinity;   // briefMemo: the brief each try was built from (the forced pass's own brief has a later pace)
    // NO TRIES IN VAIN (2026-11-30, speed: v12's floors 3 and 4 built all 12 tries, none under the dead-time limits, then kept their
    // best: ~22 of the tower's 37 floor builds, ~10 min, changed nothing): once the slack is on and the best try is within it, or
    // 4 tries in a row have not beaten the best, the best is kept now (o.floorPatience)
    // ... and (2026-12-01, cold generation "why 9 minutes, its so short"): typebuild now gets the limits (brief.maxGap / maxTail) and
    // picks seeds within them, and a best try within the 15% slack is kept after 2 tries, not 6 (a 2.24 s gap against 2.2 had
    // cost 4 more full floor builds, then the first was kept anyway)
    const PAT = o.floorPatience ?? 4;
    let sparseBump = 0;   // tries thrown for too few clicks raise the next try's pace (o.minPps below)
    // FAIL FAST (Evgeni 2026-12-01, v22's floor 2 ran 12 full tries in 24 min, then failed: "why we dont stop when its expected to
    // take 5"): a floor has o.floorBudgetMin minutes (10: 2x the ~5 min a floor takes); past it the best try is kept, or with none
    // the floor fails at once, naming why its tries were thrown (fails{}) -- never 12 more full builds
    const fT0 = Date.now(), BUDGET = (o.floorBudgetMin ?? 10) * 60e3, fails = {};
    const why = r => { fails[r] = (fails[r] || 0) + 1; };
    // ... and (2026-12-13, the 5-floor timing run: floors 3 and 5 each built a 2nd full try, 10-14 min, for a door gap 4-10% over
    // 2.8 s; floor 3 then kept its 1st try anyway): a try whose dead time is within the 15% slack is kept at once
    // (a sparse try is still built again: the busier pace did fix floor 4). o.floorSlackFirst: false = the old 2 tries
    let slackFirst = false;
    for (let ai = 0; ai <= NT; ai++) { if (ai < NT && bestAtt != null && (ai - bestAtt > PAT || (ai >= 2 || slackFirst && o.floorSlackFirst !== false) && bestOver <= 1.15)) ai = NT;
      if (ai < NT && Date.now() - fT0 > BUDGET) { console.log(`  floor ${k + 1}: over its ${BUDGET / 60e3} min budget after ${ai} tries (${JSON.stringify(fails)})`); if (bestAtt == null) break; ai = NT; }
      if (useSv && KEEPk && ai > 0) break;   // a kept floor has one try
      const forced = ai === NT || !!(useSv && KEEPk), att = ai === NT ? bestAtt : ai; if (att == null) break;   // v9: 12 tries (v8: 8) (genscore and the dead-time limits reject more)
      // SECTION WEIGHTS (Evgeni 2026-12-01 on TowerOfSkill v19: "we want ship to be at least twice as long as this"): the floor's
      // time is cut by weight, a ship (o.shipWeight, 2) twice any other section; plan.modes[i].weight overrides
      const wts = plan.modes.map(m => m.weight ?? (m.mode === "ship" ? (o.shipWeight ?? 2) : 1)), wSum = wts.reduce((a, b) => a + b, 0);
      const marks = plan.marks ? plan.marks.map(b => s0 + b * BAR) : wts.slice(0, -1).map((_, i) => s0 + wts.slice(0, i + 1).reduce((a, b) => a + b, 0) / wSum * secs * 0.95);   // typebuild drops a cut under 3 s before the end
      const brief = { name: "tower floor " + (k + 1), song: SONG.id, reuseSong: true, from: s0, to: s0 + secs, marks, marksOnly: true, exactEnd: true, maxRows: GEN_ROWS, stepSpeed: false, speedGates: false /* stepSpeed: a click-by-click piece's tier speed (2x from harder) ran floor 2 into its wall 2.9 s early;  one speed a floor: the door is timed on the song part (2026-12-13: a smooth ship's 3x gate ran floor 1 into its wall 4 s early) */, maxGap: 0.9 * (o.maxGap ?? 2.2), maxTail: last ? undefined : o.maxTail ?? 0.35, maxEdge: o.maxEdge ?? 0.7, maxAcross: o.maxAcross ?? 1.4, hardDead: o.hardDead !== false, flyRoom: o.flyRoom, split: 99, palette: false, moments: false, signature: false, camSlide: false,   // camSlide: no 1916 slide at the joins: GD's own camera follows the cube in a floor (v8 in GD: "the camera went janky")
       
        seed: ((plan.seed ?? seed) * 1009 + k * 97 + att * 13) % 9973 + 1, pace: +((plan.pace ?? o.floorPace ?? 1) * (1 + 0.2 * sparseBump)).toFixed(2), sections: plan.modes.map(m => Object.assign({ tier: m.tier || tierName, speed: "1x" }, m)) };
      if (useSv) Object.assign(brief, useSv.brief);   // the floor as it was built (its secs, pace and seed came from its try)
      const log = console.log, lines = []; console.log = (...a) => lines.push(a.join(" "));
      // the forced last pass rebuilds the best try: its typebuild result kept from the first time (2026-11-30, speed: floors 3 and 4
      // of v12 each built their best try twice, ~30-60 s)
      let r = tbMemo.get(att); if (r === undefined) try { const bo = { seeds: o.floorSeeds ?? 6, minSeeds: o.floorMinSeeds ?? 3, jobs: o.jobs || 1, window: true, parts: false };
        // ONE SECTION OF ONE FLOOR (towerlab --section 2:wave, 2026-12-01: Evgeni, "regenerate only floor 2's wave", everything else
        // kept) and WHOLE FLOORS KEPT (--keep 1,3): from the floor record the last build saved (o.floorStore, <level>.floors.json:
        // each kept floor's brief and its typebuild result). --keep takes the result as it is (no generation, one forced try);
        // --section builds the floor ONCE from the saved brief with every other section pinned to its saved pick (typebuild
        // o.pins, bit-for-bit even after the generator changed) and the named sections on new seeds (each try avoids the seeds
        // tried before). No record for the floor (or its plan changed): the floor is built as before, twice for --section.
        const redo = o.redo && o.redo[k];
        if (useSv && KEEPk) { r = useSv.r; lines.push(`floor ${k + 1}: kept from the floor record`); }
        else { const base = useSv ? useSv.r : (redo && redo.length ? TB.build(brief, bo) : null);
          if (!redo || !redo.length || !base) r = base || TB.build(brief, bo);
          else { const info = base.spec.sectionsInfo || [], pins = {}, hit = [];
            info.forEach((q, si) => { if (redo.some(w => w === String(si + 1) || w === q.mode || w === q.type)) { redoAvoid.add(q.seed); hit.push("s" + (si + 1) + " " + q.mode + " (seed " + q.seed + ")"); }
              else pins[si] = { seed: q.seed, kk: q.kk ?? 0, tier: q.tier || null, ...(q.gen ? { gen: q.gen } : {}) }; });
            lines.push(`floor ${k + 1}: rebuilding ${hit.join(", ") || "nothing (no section matches " + redo.join(",") + ")"}, ${Object.keys(pins).length} section(s) kept${useSv ? " (from the floor record)" : ""}`);
            if (!hit.length) r = base;
            else { const any = process.env.GDLM_GENCACHE_ANY; delete process.env.GDLM_GENCACHE_ANY;
              try { r = TB.build(brief, Object.assign({}, bo, { pins, avoid: new Set(redoAvoid) }));
                for (const q of (r && r.spec && r.spec.sectionsInfo) || []) if (!pins[(r.spec.sectionsInfo || []).indexOf(q)]) redoAvoid.add(q.seed); }
              finally { if (any != null) process.env.GDLM_GENCACHE_ANY = any; } } } }
      } catch (e) { lines.push("!! " + e.message); r = null; } finally { console.log = log; tbMemo.set(att, r); briefMemo.set(att, JSON.parse(JSON.stringify(brief))); }
      console.log = log;
      if (o.floorLog) o.floorLog(k, att, lines);
      if (!r || !r.map) continue;
      let map = r.map.slice(); const H0 = map.length, Wm = map[0].length;
      if (Wm > L) secs -= (Wm - L + 3) / 10.386;
      if (H0 > GEN_ROWS || Wm > L) { why("too big for the room"); if (process.env.TG_DEBUG) { console.error("floor", k, "map", H0, "x", Wm, "too big for", GEN_ROWS, "x", L);   /* which section is tall: its highest used row (from the ground) */
          const top = (c0, c1) => { for (let rr = 0; rr < H0; rr++) for (let c = Math.max(0, c0); c <= Math.min(Wm - 1, c1); c++) if (map[rr][c] !== ".") return H0 - rr; return 0; };
          for (const q of (r.spec && r.spec.sectionsInfo) || []) console.error("   s" + q.i, q.type || q.mode, "cols", q.from + "-" + q.to, "top row", top(q.from, q.to)); } continue; }
      // pad: walls (a solid top row) up to the room's ceiling; the last column on to the run-out
      while (map.length < GEN_ROWS) map.unshift([...map[0]].map(ch => ch === "#" ? "#" : ".").join(""));
      map = map.map(l => l + l[l.length - 1].replace(/[^#]/, ".").repeat(L - Wm));
      const heights = m => { const h = m.length, col = c => { let n = 0; while (n < h && "#:".includes(m[h - 1 - n][c])) n++; return n; }; return [col(0), col(m[0].length - 1)]; };
      const [hIn, hOut] = heights(map); if (hIn > 5) { if (process.env.TG_DEBUG) console.error("floor", k, "att", att, "starts", hIn, "rows up"); continue; }
      const np = parts.length, nt = ticks.length, nl = lane.length, G0 = 7600 + 120 * (k + 1);
      const push = (part, go) => { delete go.props["155"]; for (const key of ["51", "57"]) if (go.props[key]) go.props[key] = String(go.props[key]).split(".").map(g => +g >= 7600 && +g < 7720 ? String(+g - 7600 + G0) : g).join(".");
        parts.push({ k, part, o: obj(go.id, go.x, go.y, { rot: go.rot, flipX: go.flipX, flipY: go.flipY, props: go.props }) }); };
      // the tower owns the camera (its zoom and static cameras per room): a piece's own zoom / offset pair (smoothship's zoom-out,
      // made for a zoom-1 level) is dropped -- at the tower's zoom it zoomed IN and its reset to 1 left the rest of the tower
      // unzoomed (2026-12-13: floor 1 died 1.3 k units before its door on the first 5-floor rebuild with smooth ships)
      const CAM_IDS = new Set([1913, 1916]);
      for (const q of r.spec.objects) if (Array.isArray(q) && !(LONG && CAM_IDS.has(+q[0]))) push("gen", MK.toObj([q[0], q[1] + dc, q[2] + r0, q[3]], "towergen"));
      // the padded cells (walls up to the ceiling, the floor carried on)
      for (let rr = 0; rr < GEN_ROWS; rr++) for (let c = 0; c < L; c++) { const ch = map[GEN_ROWS - 1 - rr][c];
        if (ch === "#" && (rr >= H0 || c >= Wm)) parts.push({ k, part: "genpad", o: obj(1, (c + dc) * 30 + 15, top + rr * 30 + 15) }); }
      // every floor's door lands on the room's floor (row 0) and a slope climbs to the piece's start (v8, Evgeni 2026-11-30: "in
      // the towers, at all levels the screen should be consistent. we shouldnt be higher or lower per floor": a door at the piece's
      // own start height put the player 0-5 rows up, so GD's camera framed each floor differently; towercam.js checks it)
      for (let c = 1; c < dc; c++) for (let rr = 0; rr < hIn; rr++) { const ramp = c - (dc - hIn) === rr; if (c - (dc - hIn) < rr) continue;
        parts.push({ k, part: "genfill", o: ramp ? obj(MK.TYPES.slope, c * 30 + 15, top + rr * 30 + 15) : obj(1, c * 30 + 15, top + rr * 30 + 15) }); }
      for (let c = dc + L; c < W - 1; c++) for (let rr = 0; rr < hOut; rr++) parts.push({ k, part: "genfill", o: obj(1, c * 30 + 15, top + rr * 30 + 15) });
      // THE DOOR JUMP (2026-12-01, Evgeni on v20's door walks: no more than 1.4 s with no click across a join, doors included):
      // a floor after the first gets one spike on its run-in, 0.4 s+ after the door's landing (the transition's grace) and clear of
      // the ramp, so the walk from the last floor's last press to this floor's first is cut in two. OFF since v22 (o.doorJump: true =
      // on): the door's checkpoint respawned the player straight into it (Evgeni: "i respawn into a spike"; "between levels need that
      // grace of few moments. that would be OK"): a door keeps 1.5 s of run-in, exempt from the dead-time limits (tools/respawnrun.js)
      // back to a cube the right way up before the door (one portal of each, stretched over the run-out's air)
      const lastMode = plan.modes[nS - 1].mode, flips = map.some(l => /G/.test(l)) || plan.modes.some(m => ["ball", "spider", "swing", "wave"].includes(m.mode));   // v8: any of them (a spider whose ship was cut left the top floor upside down past the room: escape.js)
      if (lastMode !== "cube" || flips) { const gx = (dc + L) * 30 + 15, h = inner - hOut * 30, cy = top + hOut * 30 + h / 2, sc = String(+(h / 90).toFixed(3));
        // hidden (Evgeni on v5.1's top floor, 2026-11-30: "the portal near the end is realyl ugly, lets just hide it"): a reset,
        // not a change the player plays, so it is machinery (MACH_G, faded at the start)
        if (lastMode !== "cube") parts.push({ k, part: "exitgate", o: obj(12, gx, cy, { props: { "129": sc, "135": "1" } }) });
        if (flips) parts.push({ k, part: "exitgate", o: obj(10, gx - 10, cy, { props: { "129": sc, "135": "1" } }) }); }
      if (k > 0) { const pe = parts.find(p => p.part === "tpexit" && p.k === k - 1); if (pe) pe.o.y = top + 15; floors[k - 1].nextEntry = 0; }
      const rec = { k, right: true, start, type: plan.modes.map(m => m.mode).join("+"), seed: brief.seed, tier: dk, hIn, hOut, modes: (r.spec.sectionsInfo || []).map(x => x.mode + ":" + x.type) };
      if (!last) { rec.padX = 45 + LONG.bars * BAR * V1 - 20; rec.kind = "tp"; const Gt = TP_G + k;
        parts.push({ k, part: "tp", o: obj(2902, rec.padX, top + hOut * 30 + 45, { props: { "51": String(Gt), "11": "1", "36": "1", "350": "1", "135": "1" } }) });
        for (let y = top + hOut * 30 + 135; y < top + inner - 30; y += 90) parts.push({ k, part: "tpstack", o: obj(2902, rec.padX, y, { props: { "51": String(Gt), "11": "1", "36": "1", "350": "1", "135": "1" } }) });
        parts.push({ k, part: "tpexit", o: obj(2064, 45, fy(k + 1) + 15, { props: { "57": String(Gt), "135": "1" } }) }); }
      // the presses: the floor's checked route by place (x from the map's column 0), timed from where the sim crosses it
      let q = sim(); const tA = start.t == null ? 0 : start.t + q.T0, pc = dc * 30;
      tMin = tA;
      const p0 = q.wp.find(p => p.t >= tA && p.Y >= top - 30 && p.Y < top + inner && p.X >= pc);
      if (!p0) { if (process.env.TG_DEBUG) console.error("floor", k, "att", att, "never reaches the room"); parts.length = np; restore(); continue; }
      // (added once the arrival is known: the sim reaches the room without it; the stitched route dies on it and seedsolve below
      // puts the jump in)
      if (k > 0 && o.doorJump === true) { const sc = Math.min(5, dc - hIn - 2); if (sc >= 4) parts.push({ k, part: "doorjump", o: obj(8, sc * 30 + 15, top + 15) }); }
      const tickOf = x => p0.t - q.T0 + Math.round((x - (p0.X - pc)) / V1 * 240), mine = [];
      for (const sp of r.spec.seedPresses || []) { const t = tickOf(sp.x), h = Math.max(2, Math.round((sp.x1 - sp.x) / V1 * 240)); if (ticks.includes(t)) continue; mine.push(t); ticks.push(t); holds.set(t, h); }
      ticks.sort((a, b) => a - b); q = sim();
      let ok = through(q.r), rep = 0;
      if (!ok) {   // the joins: seedsolve from the stitched presses, a goal at the floor's end
        const seeds = ticks.map(t => ({ t: (t + q.T0) / 240, hold: (holds.get(t) || 2) / 240 }));
        const sv = SS.solveSeeded(q.w, seeds, { through, maxRepairs: 30, repairMs: o.repairMs ?? 90000 }); rep = sv.repairs;
        if (sv.ok) { ticks.length = 0; holds.clear(); const ev = sv.events.slice().sort((a, b) => a.tick - b.tick);
          for (let i = 0; i < ev.length; i++) if (ev[i].type === "press") { const rl = ev.slice(i + 1).find(e => e.type === "release"), t = ev[i].tick - q.T0;
            ticks.push(t); if (rl && rl.tick - ev[i].tick > 1) holds.set(t, rl.tick - ev[i].tick); }
          q = sim(); ok = through(q.r); } }
      if (!ok) why("dies at a join"); if (!ok) { if (process.env.TG_DEBUG) { const e = q.wp[q.wp.length - 1]; console.error("floor", k, "att", att, "dies", e && Math.round(e.X / 30), e && ((e.Y - top) / 30).toFixed(1), q.r.why, e && parts.filter(p => p.k === k && Math.abs(p.o.x - e.X) < 45 && Math.abs(p.o.y - e.Y) < 45).map(p => p.part + ":" + p.o.id + "@" + Math.round(p.o.x / 30) + "," + ((p.o.y - top) / 30).toFixed(1)).join(" "), "modes", (r.spec.sectionsInfo || []).map(x => x.mode + "/" + x.type + "@" + x.x0).join(" ")); }
        lastQ = q; parts.length = np; restore(); continue; }
      const tks = ticks.filter(t => t >= tA - q.T0);
      // v8: a floor whose repaired route needs far fewer presses than its checked pieces planned was flown lazily (the top floor's
      // upside-down ship slid through 11 s on 3 presses): try again
      // v22 (Evgeni 2026-12-01: floor 2's robot "intended way is unreachable"): the floor's route takes every mode / gravity portal of
      // the floor (tools/portaltaken.js); one it rides past means the piece's idea is skipped: try again, never shrink the portal
      { const PT = require("./portaltaken.js"), miss = PT.onPath(q.L.objects, q.r.path, GD);
        if (miss.length && !forced) { why("rides past a portal"); if (process.env.TG_DEBUG) console.error("floor", k, "att", att, "rides past", miss.map(m => m.name + "@" + Math.round(m.x / 30)).join(" ")); parts.length = np; restore(); continue; } }
      if (mine.length >= 6 && tks.length < 0.6 * mine.length) { if (process.env.TG_DEBUG) console.error("floor", k, "att", att, "lazy:", tks.length, "of", mine.length, "presses"); parts.length = np; restore(); continue; }
      // v8 (Evgeni 2026-11-30: "no too much dead time in the tower, besides maybe few moments after the respawns (and start of
      // level)"): no gap over o.maxGap s (2.2) between this floor's presses, nor from its door landing to its first press
      // ... and across the door: from the floor below's last press (o.maxDoorGap, 2.8 s: its run-out, the teleport, this run-in)
      // the limits ease by 15% on the second half of the tries (v9: main's grace at mode changes made floor 2 run 2.3-2.5 s gaps on
      // all 8 tries, and its last try died: no floor at all)
      const slack = att >= NT / 2 ? 1.15 : 1;
      { const pts = (k > 0 ? [tA - q.T0] : []).concat(tks), gap = Math.max(0, ...pts.slice(1).map((t, i) => (t - pts[i]) / 240));
        const prev = tk0.filter(t => t < tA - q.T0), door = k > 0 && prev.length && tks.length ? (tks[0] - Math.max(...prev)) / 240 : 0;
        rec.doorGap = +door.toFixed(2);
        // ... and from the last press to this floor's door (the next floor cannot make up for a floor that ends idle)
        const pDoor = last ? null : q.wp.find(p => p.t >= tA && p.X >= (rec.padX || 1e9) - 30), tail = pDoor && tks.length ? (pDoor.t - q.T0 - tks[tks.length - 1]) / 240 : 0;
        rec.endGap = +tail.toFixed(2);
        if ((gap > (o.maxGap ?? 2.2) * slack || door > (o.maxDoorGap ?? 2.8) * slack || tail > (o.maxEndGap ?? 1.6) * slack) && !forced) { const over = Math.max(gap / (o.maxGap ?? 2.2), door / (o.maxDoorGap ?? 2.8), tail / (o.maxEndGap ?? 1.6)); if (over < bestOver) { bestOver = over; bestAtt = att; } if (over <= 1.15) slackFirst = true; if (process.env.TG_DEBUG) console.error("floor", k, "att", att, "dead time", gap.toFixed(2), "s, across the door", door.toFixed(2), "s, to its door", tail.toFixed(2), "s"); parts.length = np; restore(); continue; }
        rec.maxGap = +gap.toFixed(2); }
      // CLICK DENSITY PER SECTION (Evgeni 2026-12-01 on v19: "some sections have almost no clicks"): each section's presses a second
      // (its checked presses by place over its columns) against typebuild's MIN_PPS for its tier; a floor with a sparse section is
      // tried again at a 20% busier pace (sparseBump), the least sparse kept if no try meets it (tools/clickdensity.js checks levels)
      { const TBm = require("./typebuild.js"), info = r.spec.sectionsInfo || [], sp = r.spec.seedPresses || [], dens = [];
        for (const si of info) { const n = sp.filter(p => p.x >= si.from * 30 && p.x < si.to * 30).length, secsI = (si.to - si.from) / 10.386, mt = (plan.modes.find(m => m.mode === si.mode) || {}).tier || tierName;
          if (secsI > 1) dens.push({ mode: si.mode, pps: n / secsI, min: TBm.MIN_PPS[mt] ?? 0.8 }); }
        rec.pps_sections = dens.map(d => d.mode + " " + d.pps.toFixed(2));
        const worst = dens.reduce((a, d) => Math.max(a, d.min / Math.max(0.05, d.pps)), 0);
        if (worst > 1 && !forced && o.minPps !== false) { if (worst < bestOver) { bestOver = worst; bestAtt = att; } sparseBump = Math.min(3, sparseBump + 1);
          console.log(`  floor ${k + 1} try ${att + 1}: too few clicks (${rec.pps_sections.join(", ")} presses/s), next try at a busier pace`); parts.length = np; restore(); continue; } }
      rec.jumps = tks.map(t => ({ tick: t, kind: "gen", spikes: [] })); rec.repairs = rep; rec.pps = +(tks.length / ((L) / 10.386)).toFixed(2); rec.cands = att + 1;
      rec.windows = []; rec.wMed = null; rec.skips = null;
      // the parts library (tools/parts.js, PARTS.md): this floor, the moment it is kept, playable alone in GD's one preview slot of
      // the tower and in the viewer, while the floors above still build (its checked presses by place, as a route)
      if (o.partsLevel) try { require("./parts.js").put(o.partsLevel, "floor" + (k + 1), { spec: r.spec, presses: tks.map(t => { const xs = u => +((u - (p0.t - q.T0)) * V1 / 240 + (p0.X - pc)).toFixed(1); return { x: xs(t), x1: xs(t + (holds.get(t) || 2)) }; }), label: `floor ${k + 1}: ${rec.type}`, songFrom: s0, quiet: true }); } catch (e) {}
      if (STORE) try { STORE.floors[k] = { sig, brief: briefMemo.get(att) || brief, at: new Date().toISOString(), r: { spec: r.spec, map: r.map } };
        const tmp = o.floorStore + ".tmp"; fs.writeFileSync(tmp, JSON.stringify(STORE)); fs.renameSync(tmp, o.floorStore); } catch (e) { console.log("  floor record not saved: " + e.message); }
      return { rec };
    }
    return { fail: "no mixed-mode floor " + k + " clears (" + Math.round((Date.now() - fT0) / 1000) + " s; thrown: " + JSON.stringify(fails) + ")", q: lastQ };
  }
  // the floor records (towerlab: <level>.floors.json beside the level): read once, each kept floor written back as it lands
  const STORE = o.floorStore && o.floorBuild ? (() => { try { const v = JSON.parse(fs.readFileSync(o.floorStore, "utf8")); if (v && v.floors) return v; } catch (e) {} return { v: 1, floors: {} }; })() : null;
  if (o.partsLevel && GENF && o.floorBuild) try { require("./parts.js").begin(o.partsLevel, { name: o.partsName || o.partsLevel, ids: Array.from({ length: F }, (_, k) => "floor" + (k + 1)), song: SONG ? { id: SONG.id } : undefined }); } catch (e) {}
  for (let k = 0; k < F; k++) {
    const right = SAME || k % 2 === 0, dir = right ? 1 : -1, top = fy(k), d = dOf(k);   // this floor's tier
    // where floor k's run starts: the entrance (floor 0) or where the climb from below landed
    let start;
    if (k === 0) start = { X: 0, t: null };
    else { const q = sim(), hE = GENF ? (floors[k - 1].nextEntry || 0) * 30 : 0; const land = q.wp.find(p => p.t > floors[k - 1].climbT && p.g && Math.abs(p.Y - (top + hE + 15)) < 1);
      if (!land) return fail("no landing on floor " + k, q);
      start = { X: land.X, t: land.t - q.T0 }; }
    // the climb at the far end (not on the top floor): a red pad (auto) or a jump to an orb, in the shaft
    let padX = null;
    if (GENF) { const g = genFloor(k, top, start, d); if (g.fail) return fail(g.fail, g.q); floors[k] = g.rec; padX = g.rec.padX;
      if (LONG) { const pc = LCD * 30, cross = (q, kk, from) => { const t1 = fy(kk); const p = q.wp.find(w => w.t >= from && w.Y > t1 && w.Y < t1 + GEN_ROWS * 30 && w.X >= pc); return p ? p.t : null; };
        let q = sim(); const tS = cross(q, k, start.t == null ? 0 : start.t + q.T0); floors[k].pieceT = tS;
        if (k < F - 1) { const tp = parts.find(p => p.part === "tp" && p.k === k), want = tS + Math.round(LONG.bars * BAR * 240);
          for (let it = 0; it < 6; it++) { q = sim(); const tN = cross(q, k + 1, tS + 240); if (tN == null) return fail("long floor " + k + ": no arrival on floor " + (k + 1) + " (tp x " + tp.o.x + ", " + (q.r.why || "") + (q.wp.length ? ", died at x " + Math.round(q.wp[q.wp.length - 1].X) + " y " + Math.round(q.wp[q.wp.length - 1].Y) + " t " + ((q.wp[q.wp.length - 1].t - q.T0) / 240).toFixed(2) + " s" : "") + ")", q);
            if (process.env.TG_DEBUG) console.error("long tp", k, "it", it, "x", tp.o.x, "tN", tN, "want", want);
            if (tN === want) break; const nx = +(tp.o.x + (want - tN) / 240 * V1).toFixed(3); for (const p of parts) if (p.k === k && (p.part === "tp" || p.part === "tpstack")) p.o.x = nx; }
          floors[k].padX = padX = tp.o.x; }
        lane.push(...longRunIn(k, fy(k), LCD, 60 / SONG.bpm, (P - 1 - GR) * 30, room.theme, F, !!o.doorSigns)); } }
    else if (k < F - 1 && SAME) {   // the teleport at the right end, its exit at the left wall one floor up
      padX = (W - 3) * 30 + 15; const G = TP_G + k;
      parts.push({ k, part: "tp", o: obj(2902, padX, top + 45, { props: { "51": String(PAUSE ? LANE_G + k : G), "11": "1", "36": "1", "350": "1", "135": "1" } }) });
      if (PAUSE) lane.push(...laneOf(k, padX, top, F * P * 30, fy(k + 1), W, PAUSE, (P - 1 - GR) * 30, room.theme));
      parts.push({ k, part: "tpexit", o: obj(2064, 45, fy(k + 1) + 15, { props: { "57": String(G), "135": "1" } }) });
      floors[k] = { k, right, start, padX, kind: "tp" };
    } else if (k < F - 1) {
      const e = right ? W - 2 - S : S + 1;   // the next slab's last column on this side
      const cPad = right ? e + 2 : e - 2; padX = cPad * 30 + 15;
      // the climb: "pad" = a red pad, no press (it alone clears the next floor); "orb" = a yellow pad (short of the next
      // floor by ~1 row) and a yellow orb at its arc's top: one press, needed (without it the cube falls back into the shaft
      // and runs into the wall); "mix" = either, by the tier (more orbs on harder tiers)
      const kind = climbKind === "mix" ? (R.chance(0.3 + 0.4 * Math.min(1, d)) ? "orb" : "pad") : climbKind;
      parts.push({ k, part: "pad", o: obj(kind === "orb" ? 35 : PAD.pad, padX, top + 2) });
      floors[k] = { k, right, start, padX, kind };
    } else floors[k] = { k, right, start, padX: null };
    // NO TWIN FLOORS (the user: variety, "not the same structure again"): a floor whose jumps (take-off columns from its
    // start, spike counts) repeat an earlier floor's is drawn again, up to 6 times
    if (!GENF) {
    for (let att = 0; ; att++) { const np = parts.length, nt = ticks.length; floors[k].jumps = [];
      // FLOOR k's JUMPS, presses first: the run from the start to the pad (or to the exit wall on the top floor).
      // Each jump has a KIND (Evgeni 2026-11-29, round 2: richer floors): "spike" (a jump over 1-3 spikes), "step" (a jump
      // onto a 1-row block 2-4 long, walked off: without the press the cube runs into its face) or "orb" (a jump, then a
      // yellow orb at its top carries it over a longer spike run: without the orb press it lands in the spikes). The kinds
      // by the tier (o.kinds = a fixed list for tests); a floor never repeats one kind three times.
      const u0 = right ? start.X : -start.X, uEnd = k < F - 1 ? (right ? padX : -padX) - 45 : (right ? (W - 1) * 30 : 0);
      const AIRK = { spike: 132, step: 150, orb: 235 }, GAP0 = 1.3 * 30 * (1.6 - 0.9 * Math.min(1.4, d)) + 20;   // a cube jump covers ~132 units; rest between jumps shrinks with the tier
      const avail = uEnd - u0 - 40 - (SAME && k > 0 ? 120 : 0);
      const kindOf = () => { const w = o.kinds ? null : [["spike", 1], ["step", 0.6 + 0.2 * d], ["orb", P - GR >= 6 ? 0.15 + 0.6 * Math.min(1, d) : 0]];
        if (o.kinds) return o.kinds[(floors[k].jumps.length + k) % o.kinds.length];
        let t = R() * w.reduce((a, x) => a + x[1], 0); for (const [n, q] of w) if ((t -= q) <= 0) return n; return "spike"; };
      const kinds = []; { let used = 0; const want = clamp(Math.round(1.5 + d * 1.4 + Math.max(0, d - 1) * 4 + (R() - 0.5) * 1.6), 1, 5);   // insane / demon floors packed tighter
        for (let j = 0; j < want; j++) { let kd = kindOf(); if (kinds.length >= 2 && kinds[kinds.length - 1] === kd && kinds[kinds.length - 2] === kd) kd = "spike";
          const need = AIRK[kd] + (kinds.length ? GAP0 : 0); if (used + need > avail) { if (kd !== "spike" && used + AIRK.spike + (kinds.length ? GAP0 : 0) <= avail) kd = "spike"; else break; }
          kinds.push(kd); used += AIRK[kd] + (kinds.length > 1 ? GAP0 : 0); } }
      const want = kinds.length;
      // spread the jumps over the run: their take-off distances (frame units after u0)
      const slack = avail - kinds.reduce((a, kd) => a + AIRK[kd], 0) - Math.max(0, want - 1) * GAP0, takeoffs = [];
      let u = u0 + 25 + (SAME && k > 0 ? 120 : 0) + R() * Math.max(0, slack) * (want > 1 ? 0.5 : 1);
      for (let j = 0; j < want; j++) { takeoffs.push(u); u += AIRK[kinds[j]] + GAP0 + (j < want - 1 ? R() * Math.max(0, slack) * 0.5 / want : 0); }
      // the board's map holds ONE thing per cell: a new part never shares a cell with another (an orb low over a spike did)
      const cellFree = (x, y) => { const c = Math.floor(x / 30), r = Math.floor(y / 30); return !parts.some(p => Math.floor(p.o.x / 30) === c && Math.floor(p.o.y / 30) === r) && !blocks.some(b => b[0] === c && b[1] === r); };
      const colU = c => right ? [c * 30, c * 30 + 30] : [-(c * 30 + 30), -c * 30];   // column c's span in u
      const uOf = p => right ? p.X : -p.X;
      const nSp = () => d < 0.3 ? R.pick([1, 1, 2]) : d < 0.8 ? R.pick([1, 2, 2, 3]) : d < 1.1 ? R.pick([2, 3, 3]) : 3;
      // one jump at a time, each placed on the sim's path as it is now (a step or an orb moves everything after it)
      for (let j = 0; j < want; j++) {
        const kd = kinds[j], tu = takeoffs[j];
        const q0 = sim(), runPath = q0.wp.filter(p => p.t >= (start.t == null ? 0 : start.t + q0.T0));
        const p0 = runPath.find(p => uOf(p) >= tu && p.hd === (right ? 0 : 1) && p.g);
        if (!p0) break;   // the run ran out (an earlier step carried it on): fewer jumps
        const jt = p0.t - q0.T0; ticks.push(jt); ticks.sort((a, b) => a - b);
        const q1 = sim(), padHit = q1.wp.some(p => (p.vy > 10 || (SAME && p.Y > top + (P - 1 - GR) * 30)) && p.t > (start.t == null ? 0 : start.t + q1.T0));   // the climb has no turn yet: a death after the pad is the wall, not the plan
        if (q1.r.dead && !(k < F - 1 && padHit)) return fail("plan dies on floor " + k + " (" + kd + ")", q1);
        const arcAll = q1.wp.filter(p => p.t > jt + q1.T0 && p.t < jt + q1.T0 + 140);
        const landI = arcAll.findIndex((p, i) => i > 5 && p.g); const air = landI > 0 ? arcAll.slice(0, landI) : arcAll;
        const rec = { tick: jt, kind: kd, u: tu, spikes: [] };
        if (kd === "step") {
          // the step's first column: the first whose near edge the feet pass more than 1 row + 4 up
          let c1 = null; for (let c = 1; c < W - 1; c++) { const [a0] = colU(c), p = air.find(p => uOf(p) + 15 >= a0); if (p && p.Y - 15 > top + 34 && uOf(p) < a0 + 2) { c1 = c; break; } }
          // in travel order: right -> rising c, left -> falling c; c1 is the lowest/highest matching column in travel order
          const order = right ? [...Array(W - 2).keys()].map(i => i + 1) : [...Array(W - 2).keys()].map(i => W - 2 - i);
          c1 = null; for (const c of order) { const [a0] = colU(c); if (a0 < tu + 20) continue; const p = air.find(p => uOf(p) + 15 >= a0); if (p && p.Y - 15 > top + 34) { c1 = c; break; } }
          const len = 2 + Math.floor(R() * 3), cols = []; if (c1 != null) for (let i = 0; i < len; i++) { const c = c1 + (right ? i : -i); if (c < 1 || c > W - 2 || Math.abs(c * 30 + 15 - (padX ?? -1e9)) < 75 || !cellFree(c * 30 + 15, top + 15)) break; cols.push(c); }
          if (cols.length < 2) { ticks.splice(ticks.indexOf(jt), 1); continue; }
          for (const c of cols) parts.push({ k, part: "step", o: obj(1, c * 30 + 15, top + 15) });
          rec.step = cols;
          const q2 = sim(); if (q2.r.dead && !(k < F - 1 && q2.wp.some(p => p.vy > 10 && p.t > jt + q2.T0))) { parts.splice(parts.length - cols.length); ticks.splice(ticks.indexOf(jt), 1); continue; }
        } else if (kd === "orb") {
          // the orb a little before the jump's top, where the cube is on that tick; the press there
          // on the way DOWN, low enough that the orb's hop (a fresh jump: centre +78.8, top edge +93.8) stays under the
          // slab above: centre y0 < top + (P-1)*30 - 97 (pitch 5 leaves no room: orbs need pitch 6+, see kindOf)
          let ai = 0; while (ai + 1 < air.length && air[ai + 1].Y >= air[ai].Y) ai++;
          const yMax = top + (P - 1 - GR) * 30 - 100, at = air.slice(ai).find(p => p.Y <= yMax);
          if (!at || at.Y < top + 28 || !cellFree(at.X, at.Y) || Math.abs(at.X - (padX ?? -1e9)) < 90) { kinds[j] = "spike"; }
          else { parts.push({ k, part: "orb", o: obj(ORB, at.X, at.Y) }); const ot = at.t - q1.T0; ticks.push(ot); ticks.sort((a, b) => a - b); rec.orbTick = ot; rec.orbX = at.X; }
        }
        if (kd === "spike" || (kd === "orb" && rec.orbTick != null)) {
          const q3 = sim(); if (q3.r.dead && !(k < F - 1 && q3.wp.some(p => p.vy > 10 && p.t > jt + q3.T0))) return fail("plan dies on floor " + k + " (" + kd + " placed)", q3);
          const arc3 = q3.wp.filter(p => p.t > jt + q3.T0 && p.t < jt + q3.T0 + (kd === "orb" ? 260 : 140));
          const li = arc3.findIndex((p, i) => i > 5 && p.g); const air3 = li > 0 ? arc3.slice(0, li) : arc3;
          const clearCols = [];
          for (let c = 1; c < W - 1; c++) { const cx = c * 30 + 15, over = air3.filter(p => Math.abs(p.X - cx) < 15 + 3 + 1);
            if (over.length && over.every(p => p.Y - 15 > top + 21 + 5) && Math.abs(cx - (padX ?? -1e9)) > 45 && cellFree(cx, top + 15)) clearCols.push(c); }
          if (!clearCols.length) { if (kd === "spike") return fail("no room under jump on floor " + k, q3); continue; }
          // a spike jump: spikes centred on the apex; an orb jump: on where the plain jump would have landed (~132 on)
          let ac; if (kd === "orb") { const uL = uOf(q3.wp.find(p => p.t === rec.orbTick + q3.T0) || { X: right ? tu + 110 : -(tu + 110) }) + 10; ac = Math.floor((right ? uL : -uL) / 30); }
          else { const apex = air3.reduce((a, b) => b.Y > a.Y ? b : a, air3[0]); ac = Math.floor(apex.X / 30); }
          const n = Math.min(kd === "orb" ? 2 + Math.floor(R() * 3) : nSp(), clearCols.length);
          const run = clearCols.filter(c => Math.abs(c - ac) <= 3).sort((a, b) => Math.abs(a - ac) - Math.abs(b - ac)).slice(0, n).sort((a, b) => a - b);
          if (!run.length) { if (kd === "spike") return fail("no room under jump on floor " + k, q3); continue; }
          const cols = [run[0]]; for (const c of run.slice(1)) if (c === cols[cols.length - 1] + 1) cols.push(c);
          // a triple's last spike smaller, ON THE FLOOR next to the others (Evgeni 2026-11-29 on GDLM 86: "no full triple
          // spikes for me to play"; v3: "the 3d spike is in the air ... the bigger the 3rd spike the harder it is, but always
          // on the ground and adjacent"): sectiongen third() -- small 39 up to hard, medium 103 to harder, full after
          const th = SG.third(d);
          cols.forEach((c, i) => { const last = cols.length === 3 && th !== "full" && i === (right ? 2 : 0);
            parts.push({ k, part: "spike", o: last ? obj(th === "small" ? 39 : 103, c * 30 + 15, top + 15 - (th === "small" ? 8 : 5.5)) : obj(8, c * 30 + 15, top + 15) }); });
          rec.spikes = cols;
        }
        floors[k].jumps.push(rec);
      }
      // every press of this floor needed (each dropped dies), or the floor is drawn again
      { const mine = ticks.slice(nt), base0 = ticks.slice(); let skip = false;
        for (const t of mine) { const qq = sim(null, base0.filter(x => x !== t)); const ok = qq.r.done && !qq.r.dead;
          const throughFloor = !qq.r.dead || (() => { const last = qq.wp[qq.wp.length - 1]; return last && last.Y > top + (P - 1 - GR) * 30; })();
          if (ok || (k < F - 1 && throughFloor)) { skip = true; break; } }
        // and every press has room: moved 3 ticks early or late (12 ms) the run still gets through the floor -- a plan
        // that dies on a 1-tick drift (the board's own run-up put a jump 1 tick off and it died) is no plan for a person
        if (!skip) for (const t of mine) for (const dt of [-3, 3]) { const qq = sim(null, base0.map(x => x === t ? x + dt : x).sort((a, b) => a - b));
          const last = qq.wp[qq.wp.length - 1], through = (qq.r.done && !qq.r.dead) || (k < F - 1 && last && last.Y > top + (P - 1 - GR) * 30);
          if (!through) { skip = true; break; } }
        if (skip && att < 7) { parts.length = np; ticks.length = nt; continue; } }
      const sig = (floors[k].jumps || []).map(j => Math.round((j.u - (right ? start.X : -start.X)) / 30) + ":" + j.kind[0] + j.spikes.length).join(",");
      if (att >= 5 || !floors.slice(0, k).some(f => f.sig === sig)) { floors[k].sig = sig; floors[k].rerolls = att; break; }
      parts.length = np; ticks.length = nt; }
    // LOW CEILINGS, so a wrong press dies (the hazards where wrong presses land): over stretches the plan runs on the
    // floor, the ceiling comes down to 2 rows of air (a block, or a hanging spike under one) -- a stray jump there meets
    // it. Only where every planned point over the column (and the next) stays within 5 units of the floor, the climb's
    // landing arc from below included, and not by the pad. Count and length by the tier.
    { const ql = sim(), band = ql.wp.filter(p => p.Y > top && p.Y < top + (P - 1 - GR) * 30 && !(p.t < (start.t == null ? 0 : start.t + ql.T0) - 400));
      const lowOK = c => { const x0 = c * 30 - 15, x1 = c * 30 + 45, over = band.filter(p => p.X > x0 && p.X < x1);
        return over.length > 0 && over.every(p => p.Y <= top + 20) && (padX == null || Math.abs(c * 30 + 15 - padX) > 75) && !(SAME && k > 0 && c <= 4); };   // not over the teleport's arrival
      const okCols = []; for (let c = 1; c < W - 1; c++) if (lowOK(c)) okCols.push(c);
      const runs = []; for (const c of okCols) { const L = runs[runs.length - 1]; if (L && c === L[L.length - 1] + 1) L.push(c); else runs.push([c]); }
      const nLow = R.chance(0.25 + 0.5 * Math.min(1, d)) ? (d > 0.6 && R.chance(0.5) ? 2 : 1) : 0;
      const usable = runs.filter(r => r.length >= 2).sort(() => R() - 0.5).slice(0, nLow);
      for (const r of usable) { const len = Math.min(r.length, 2 + Math.floor(R() * 3)), c0 = r[Math.floor(R() * (r.length - len + 1))], spike = R.chance(0.4);
        for (let c = c0; c < c0 + len; c++) { parts.push({ k, part: "low", o: obj(1, c * 30 + 15, top + 3 * 30 + 15) });
          parts.push(spike ? { k, part: "lowspike", o: obj(8, c * 30 + 15, top + 2 * 30 + 15, { rot: 180 }) } : { k, part: "low", o: obj(1, c * 30 + 15, top + 2 * 30 + 15) }); }
        floors[k].low = (floors[k].low || 0) + 1; } }
    }
    if (k < F - 1 && SAME) {   // where the teleport put it: the next floor's start is read from there
      const qt = sim(), at = qt.wp.find(p => p.t > (start.t == null ? 0 : start.t + qt.T0) && p.Y > top + (P - 1 - GR) * 30);
      if (!at) return fail("the teleport on floor " + k + " is not taken", qt);
      floors[k].climbT = at.t; }
    // the turn: tuned on the climb's real arc -- the first tick the feet are 6 above the next floor's top
    else if (k < F - 1) {
      let q2 = sim(); let padT = q2.wp.findIndex(p => p.t > (start.t == null ? 0 : start.t + q2.T0) && p.vy > 10 && p.hd === (right ? 0 : 1) && Math.abs(p.X - padX) < 30 && p.Y < top + 40);
      if (padT < 0) return fail("pad not reached on floor " + k, q2);
      if (floors[k].kind === "orb") {   // the orb a little under the yellow pad's apex, where the cube is on that tick; the press there
        const rise = q2.wp.slice(padT); let ai = 0; while (ai + 1 < rise.length && rise[ai + 1].Y >= rise[ai].Y) ai++;
        const at = rise.find(p => p.Y >= Math.min(rise[ai].Y - 12, top + 128)) || rise[ai];   // early enough that the turn comes before the wall
        parts.push({ k, part: "orb", o: obj(ORB, at.X, at.Y) });
        ticks.push(at.t - q2.T0); ticks.sort((a, b) => a - b); floors[k].orbTick = at.t - q2.T0;
        q2 = sim(); padT = q2.wp.findIndex(p => p.t > (start.t == null ? 0 : start.t + q2.T0) && p.vy > 10 && p.hd === (right ? 0 : 1) && Math.abs(p.X - padX) < 30 && p.Y < top + 40); }
      // the turn's x: every 2 ticks of the climb's arc tried (the turn fires when the centre passes it); the ones whose
      // reversed run lands on floor k+1 heading back form a window, and the turn goes in its middle (a missed edge of the
      // window: the cube meets the next slab's end face, or falls back into the shaft)
      const top1 = fy(k + 1), good = [];
      for (let i = padT; i < q2.wp.length && q2.wp[i].hd === (right ? 0 : 1); i += 2) { const p = q2.wp[i];
        if (p.Y - 15 < top1 - 60) continue;
        const tr = { k, part: "turn", o: turnObj(k, F, p.X - dir * 0.5, top1 + 45, base) }, qt = sim([tr]);
        const land = qt.wp.find(w => w.t > p.t && w.g);
        if (land && Math.abs(land.Y - (top1 + 15)) < 1 && land.hd === (right ? 1 : 0)) good.push({ p, land });
        else if (good.length) break; }
      if (!good.length) return fail("the climb does not reach floor " + (k + 1), q2);
      if (good.length * 2 < 12) return fail("turn window only " + good.length * 2 + " ticks on floor " + k, q2);   // fragile: a tick of float drift misses it
      const pick = good[Math.floor(good.length / 2)];
      parts.push({ k, part: "turn", o: turnObj(k, F, pick.p.X - dir * 0.5, top1 + 45, base) });
      floors[k].climbT = pick.p.t;   // absolute tick on this build (the next floor reads its landing after it)
      floors[k].turnX = pick.p.X; floors[k].turnWindow = good.length * 2;   // ticks of turn positions that work
    }
  }
  let q = sim();
  // THE SEEK PASS (o.song): each lane's seek starts at the song second that puts floor k + 1's part on the tick the cube comes
  // out of the lane (the sim's ticks: lane trigger touched -> arrival), and the level's start offset (kA13) puts floor 0's
  // part on the tick the cube passes the room's left wall. Errors only from the 1 ms grid.
  const sync = []; if (SONG) {
    const wp = q.wp, V = 311.58;
    const t0 = (wp.find(p => p.X >= 0) || wp[0]).t; room.songOffset = LONG ? +(SONG.starts[0] - floors[0].pieceT / 240).toFixed(3) : +(SONG.parts[0] - t0 / 240).toFixed(3);
    if (LONG) for (let k = 0; k < F; k++) { const tP = (q.wp.find(w => w.t >= floors[k].pieceT - 1 && w.Y > fy(k) && w.Y < fy(k) + GEN_ROWS * 30 && w.X >= LCD * 30) || {}).t;
      sync.push({ floor: k, songAt: tP == null ? null : +(room.songOffset + tP / 240).toFixed(3), want: SONG.starts[k] }); }
    for (const so of lane.filter(o => o.seekFloor != null)) { const k1 = so.seekFloor, tT = (wp.find(p => p.Y > so.y - 40 && p.Y < so.y + 40 && p.X >= so.x - 20) || {}).t,
        fl = floors[k1] || {}, tA = fl.start && fl.start.t != null ? fl.start.t + q.T0 : null;
      if (tT == null || tA == null) { sync.push({ floor: k1, ok: false }); continue; }
      const ms = Math.round((SONG.parts[k1] - (tA - tT) / 240) * 1000); so.props["408"] = String(Math.max(0, ms)); sync.push({ floor: k1, seekMs: ms, laneS: +((tA - tT) / 240).toFixed(3) }); } }
  // ON THE BEAT, as the song will play it: each press's song second (floor k's part at its arrival, then the run) against
  // the song's beat grid -> ms to the nearest beat, per floor
  if (SONG) { const per = 60 / SONG.bpm, wp = q.wp, tX0 = (wp.find(p => p.X >= 0) || wp[0]).t;
    room.beatMs = floors.map((f, k) => { const tA = k === 0 ? tX0 : f.start && f.start.t != null ? f.start.t + q.T0 : null; if (tA == null) return null;
      return (f.jumps || []).map(j => { const st = LONG ? room.songOffset + (j.tick + q.T0) / 240 : SONG.parts[k] + (j.tick + q.T0 - tA) / 240, ph = ((st - SONG.t0) / per) % 1; return Math.round(Math.min(ph, 1 - ph) * per * 1000); }); }); }
  const z = { key: "tower", song: SONG, sync, beatMs: room.beatMs, side: ROOMS ? "rooms" : SAME ? "same" : "back", mode: "cube", cols: W, rows: F * P + 1, floors: F, pitch: P, shaft: S, room, blocks, parts, ticks: ticks.slice(), holds: Object.fromEntries(holds),
    exitRow: (F - 1) * P, tier: o.tier, tiers: o.tiers || null, seed, info: floors.map(f => ({ k: f.k, turnWindow: f.turnWindow, dir: f.right ? "right" : "left", jumps: (f.jumps || []).length, spikes: (f.jumps || []).map(j => j.spikes.length), kinds: (f.jumps || []).map(j => j.kind), type: f.type, pps: f.pps, maxGap: f.maxGap, doorGap: f.doorGap, skips: f.skips, target: f.target, cands: f.cands, windows: f.windows, wantMs: f.wantMs })) };
  z.ok = !!q.r.done && !q.r.dead; if (!z.ok) z.why = q.r.why || "not done";
  z.deco = room.deco = SAME ? doorsOf(z) : [];
  z.map = mapOf(z);
  z.objects = cellsOf(z);
  z.offsets = offsetsOf(z);
  // presses as the room's columns where each is pressed (world x): labels for tools that name presses by column
  // (gencheck); the ticks are what is played -- the travel reverses, so columns can't place a press
  z.presses = z.ticks.map(t => { const p = q.wp.find(w => w.t === t + q.T0); return p ? +(p.X / 30).toFixed(2) : 0; });   // exact turn / orb places for the board's map (tools/designthemes.js withOffsets)
  return z;
  function fail(why, q) { if (q && q.L && o.failDump) try { const IO = require("./io.js"); IO.writeGdlvl(o.failDump, IO.GD.newRecord("tower fail"), { header: q.L.header, objects: q.L.objects }); console.error("tower: failed layout dumped to " + o.failDump); } catch (e) {} return { key: "tower", ok: false, why, floors: F, cols: W, seed, tier: o.tier, dieAt: q && q.wp.length ? q.wp[q.wp.length - 1] : null }; }
}

// THE HOLDING LANE of floor k's teleport (see PAUSE in gen): a flat strip high above the tower, its exit 2064 (group LANE_G + k)
// where floor k's 2902 sends the cube, PAUSE s of run, then a 2902 to the room's own door (TP_G + k); hide the player by
// touch at floor k's teleport, show it 0.25 s before the lane's end; the countdown text in room k + 1, toggled by touch.
// GDLM 86 v2 in GD (Evgeni 2026-11-29): "no indicator where the gameplay will continue so i need to guess, but there is a
// timer" -> a MARK where the cube will come out (a player-sized square + ">>", group MK_G + k) shown for the whole pause;
// "the last level didnt go fully to my vision" -> the room's camera is fired AGAIN from the lane (flat, no press: it can't
// be missed), and every touch trigger in a room is as tall as the room (key 129), so a jump can't pass over it.
function laneOf(k, padX, top, towerTop, nextTop, W, PAUSE, inner, theme, song) {
  const V = 1.2982501983642578 * 240, yL = towerTop + 240 + k * 120, x0 = -RUNUP * 30 + 45, xe = x0 + 30 + PAUSE * V, out = [];
  const touch = (id, x, y, props) => obj(id, x, y, { props: Object.assign({ "11": "1" }, props || {}) });
  for (let x = x0 - 15; x <= xe + 75; x += 30) out.push(obj(1, x, yL - 15));
  out.push(obj(2064, x0 + 30, yL + 15, { props: { "57": String(LANE_G + k), "135": "1" } }));
  out.push(obj(2902, xe, yL + 45, { props: { "51": String(TP_G + k), "11": "1", "36": "1", "350": "1", "135": "1" } }));
  out.push(touch(1612, padX - 30, top + inner / 2, { "129": String(inner / 30) }));
  // the view rises to the next room over 1.2 s, eased (v5: a glide up the tower, not a cut; was 0.5 s)
  out.push(touch(1914, x0 + 40, yL + 15, { "71": String(CAM_G + k + 1), "10": "1.2", "30": "1", "85": "2" }));
  // the mark at the way in: on as the pause starts, off as the cube comes out
  out.push(obj(211, 45, nextTop + 15, { props: { "57": String(MK_G + k), "21": "1005" } }));
  out.push(obj(914, 90, nextTop + 15, { props: { "31": Buffer.from(">>").toString("base64"), "57": String(MK_G + k), "32": "0.8" } }));
  out.push(touch(1049, x0 + 45, yL + 15, { "51": String(MK_G + k), "56": "1" }));
  out.push(touch(1049, xe - 25, yL + 15, { "51": String(MK_G + k), "56": "0" }));
  out.push(touch(1049, -RUNUP * 30 + 100, 15, { "51": String(MK_G + k), "56": "0" }));
  out.push(touch(1613, xe - 0.25 * V, yL + 15));
  // THEMED: the next floor's colours fade in over the countdown (the transition is the change of place, not a cut)
  if (theme) for (const [ch, rgb] of theme.fade(k + 1)) out.push(touch(899, x0 + 55, yL + 15, { "23": String(ch), "7": String(rgb[0]), "8": String(rgb[1]), "9": String(rgb[2]), "10": "1.5" }));
  // THE SONG'S NEXT PART (o.song): a Song trigger (1934, the main song's own id = a seek) as the lane starts, so the music
  // runs into floor k + 1's part over the 3-2-1 and is on its first second as the cube comes out (408 set after the build,
  // from the sim's own ticks: gen's SEEK pass); a short fade in hides the cut
  if (song) out.push(Object.assign(touch(1934, x0 + 40, yL + 15, { "392": String(song.id), "406": "1", "409": "250", "10": "0.5", "421": "1", "422": "0.5", "408": "0" }), { seekFloor: k + 1 }));
  const g = i => CD_G + k * 3 + i, b64 = t => Buffer.from(t).toString("base64").replace(/\+/g, "-").replace(/\//g, "_");
  ["3", "2", "1"].forEach((t, i) => { out.push(obj(914, W * 15, nextTop + 75, { props: { "31": b64(t), "57": String(g(i)), "32": "2.5" } }));
    const x = x0 + 50 + i * V; out.push(touch(1049, x, yL + 15, { "51": String(g(i)), "56": "1" }));
    if (i) out.push(touch(1049, x + 8, yL + 15, { "51": String(g(i - 1)), "56": "0" })); });
  out.push(touch(1049, xe - 20, yL + 15, { "51": String(g(2)), "56": "0" }));
  // the countdown starts hidden: toggled off as the run starts (on the run-up, by touch at the player's height)
  for (let i = 0; i < 3; i++) out.push(touch(1049, -RUNUP * 30 + 75 + i * 8, 15, { "51": String(g(i)), "56": "0" }));
  return out;
}

// THE RUN-IN OF A LONG FLOOR (v4): the bar before the floor's piece. On its beats 2, 3, 4 a big 3 / 2 / 1 high in the room
// ahead of the cube (shown and hidden by touch toggles as tall as the room: the x range repeats on every floor, so x
// triggers would all fire on floor 0), gone as the piece starts on the next downbeat; the room's colours fade in over that
// bar (from the door); the floor's number and tier name by the door. The cube is never stopped: the song never waits.
function longRunIn(k, top, cd, beat, inner, theme, F, doorSigns) {
  const V = 1.2982501983642578 * 240, out = [], b64 = t => Buffer.from(t).toString("base64").replace(/\+/g, "-").replace(/\//g, "_");
  const touch = (id, x, props) => obj(id, x, top + inner / 2, { props: Object.assign({ "11": "1", "129": String(inner / 30) }, props || {}) });
  const xb = i => cd * 30 - (4 - i) * beat * V, g = i => CD_G + k * 3 + i;
  ["3", "2", "1"].forEach((t, i) => { const x = xb(i + 1);
    out.push(obj(914, x + 150, top + inner - 55, { props: Object.assign({ "31": b64(t), "57": String(g(i)), "32": "1.6", "25": "-2" }, theme ? { "21": String(TH_LIGHT + k) } : {}) }));
    out.push(touch(1049, x, { "51": String(g(i)), "56": "1" }));
    out.push(touch(1049, i < 2 ? xb(i + 2) - 4 : cd * 30, { "51": String(g(i)), "56": "0" })); });
  // hidden from the start (touch at the run-up's height, before the room)
  for (let i = 0; i < 3; i++) out.push(obj(1049, -RUNUP * 30 + 75 + i * 8 + k * 24, 15, { props: { "11": "1", "51": String(g(i)), "56": "0" } }));
  if (theme) { if (k > 0) for (const [ch, rgb] of theme.fade(k)) out.push(touch(899, 60, { "23": String(ch), "7": String(rgb[0]), "8": String(rgb[1]), "9": String(rgb[2]), "10": String(+(4 * beat).toFixed(3)) }));
    if (!doorSigns) { out.push(...plateLabel(105, top + inner - 36, "FLOOR " + (k + 1) + " / " + F, 0.6, k));
      out.push(...plateLabel(105, top + inner - 68, theme.name(k), 0.7, k)); } }   // doorSigns: towerdeco hangs a levelsigns sign there instead
  return out;
}

// DOORS (rooms / same side): a panel behind each way in (the teleport's exit, the entrance) in the player's colour 1 and
// each way out (the teleport, the top exit) in colour 2, so the player sees where they come out and where to go. Deco
// (211, 3 rows tall, behind: z -5), drawn by the game only; the channels 1005 / 1006 always exist.
// v4 (Evgeni 2026-11-29: "the visuals of the portals has to be clear. can be even a door or something, or stairs that you go
// up"; the teleports themselves are hidden): an open doorway -- two posts and a lintel in the colour, a knob -- and over each
// way out a small "UP".
// v5 (Evgeni 2026-11-30 on TowerOfSkill v4: "the doors should be nicer visually"): in a themed long tower every door is an
// ARCH in its floor's colours -- a lit outline (the floor's light) round a dark doorway filled with the floor's soft glow, stone
// jambs with light capitals, a keystone, a threshold step; the way out carries a chevron up. Deco only, behind the player.
function archDoor(out, x, y, k, up) {
  const R = (cx, cy, w, h, ch, zo, rot) => out.push(obj(211, cx, cy, { rot: rot || 0, props: { "21": String(ch), "128": String(+(w / 30).toFixed(3)), "129": String(+(h / 30).toFixed(3)), "25": String(zo) } }));
  const D = (cx, cy, d, ch, zo) => out.push(obj(497, cx, cy, { props: { "21": String(ch), "32": String(+(d / 50).toFixed(3)), "25": String(zo) } }));
  const BL = TH_BLOCK + k, LI = TH_LIGHT + k, GL = TH_GLOW + k, w = 50, h = 82, r = w / 2;
  R(x, y + h / 2, w + 8, h, LI, -9); D(x, y + h, w + 8, LI, -9);            // the outline
  R(x, y + h / 2, w, h, BL, -8); D(x, y + h, w, BL, -8);                      // the dark doorway
  R(x, y + h / 2, w - 6, h, GL, -7); D(x, y + h, w - 6, GL, -7);              // its glow
  R(x, y + 10, w - 6, 20, GL, -7);                                            // brighter at the floor
  for (const sx of [-1, 1]) { const jx = x + sx * (r + 12);
    R(jx, y + 52, 13, 104, BL, -6); R(jx, y + 106, 19, 6, LI, -5); R(jx, y + 4, 19, 8, BL, -6); R(jx + sx * -5, y + 52, 2, 92, LI, -5); }
  R(x, y + h + r + 6, 12, 12, LI, -5, 45);                                    // the keystone
  R(x, y + 2, w + 46, 5, BL, -5); R(x, y + 5, w + 46, 1.5, LI, -4);           // the threshold
  if (up) for (const sx of [-1, 1]) R(x + sx * 5, y + h + r + 28, 16, 3, LI, -5, sx * 45);   // a chevron: the way up
}
function doorsOf(z) { const out = [], sq = (x, y, sx, sy, ch) => obj(211, x, y, { props: { "21": String(ch), "128": String(sx), "129": String(sy), "25": "-5" } });
  const door = (x, y, ch, up) => { out.push(sq(x - 19, y + 48, 0.2, 3.2, ch), sq(x + 19, y + 48, 0.2, 3.2, ch), sq(x, y + 96, 1.5, 0.2, ch), sq(x + 12, y + 42, 0.15, 0.15, ch));
    if (up) out.push(obj(914, x, y + 114, { props: { "31": "VVA=", "32": "0.6", "25": "-5" } })); };
  if (z.room && z.room.theme && z.room.long) { const P = z.pitch * 30;
    archDoor(out, 15 + 30, 0, 0, false);
    for (const p of z.parts) if (p.part === "tpexit") archDoor(out, p.o.x + 10, p.o.y - 15, p.k + 1, false); else if (p.part === "tp") archDoor(out, p.o.x, p.o.y - 45, p.k, true);
    archDoor(out, (z.cols - 2) * 30, z.exitRow * 30, z.floors - 1, true); return out; }
  door(15, 0, 1005, false);
  for (const p of z.parts) if (p.part === "tpexit") door(p.o.x, p.o.y - 15, 1005, false); else if (p.part === "tp") door(p.o.x, p.o.y - 45, 1006, true);
  door((z.cols - 1) * 30 + 15, z.exitRow * 30, 1006, true);
  return out; }
// the board-style map: rows top first; T red pad, J yellow pad, Y yellow orb, < > turns (travel left / right), ^ spike, i small spike
function mapOf(z) {
  const H = z.rows, Wd = z.cols, g = Array.from({ length: H }, () => Array(Wd).fill("."));
  const put = (c, r, ch) => { if (r >= 0 && r < H && c >= 0 && c < Wd) g[H - 1 - r][c] = ch; };
  for (const [c, r] of z.blocks) put(c, r, "#");
  for (const p of z.parts) { const c = Math.floor(p.o.x / 30), r = Math.floor(p.o.y / 30);
    if (p.part === "gen" || p.part === "genfill") { const i = p.o.id; put(c, r, i === 1 ? "#" : i === 8 ? (p.o.rot === 180 ? "v" : "^") : i === 39 ? "i" : i === 103 ? "m" : i === 1706 || i === 1707 ? "o" : i === 11 ? "G" : i === 10 ? "N" : i === 1755 ? "D" : String(MK.TYPES.slope) === String(i) ? (p.o.flipY ? (p.o.flipX ? "r" : "7") : (p.o.flipX ? "\\" : "/")) : "?"); continue; }
    put(c, r, p.part === "pad" ? (p.o.id === 35 ? "J" : "T") : p.part === "orb" ? "Y" : p.part === "turn" ? (p.o.props["167"] === "3" ? "<" : ">") : p.part === "tp" ? "@" : p.part === "tpexit" ? "%" : p.part === "low" || p.part === "step" ? "#" : p.part === "lowspike" ? "v" : p.o.id === 39 ? "i" : p.o.id === 103 ? "m" : "^"); }
  return g.map(l => l.join(""));
}
// the sub-cell places a map cell can't hold: {"col,row": [dx, dy]} from the cell's centre (pads, spikes and blocks sit on
// their cells; a turn's x and an orb's spot are tuned on the sim's arc)
function offsetsOf(z) { const o = {};
  for (const p of z.parts) if (p.part === "turn" || p.part === "orb") { const c = Math.floor(p.o.x / 30), r = Math.floor(p.o.y / 30);
    o[c + "," + r] = [+(p.o.x - (c * 30 + 15)).toFixed(3), +(p.o.y - (r * 30 + 15)).toFixed(3)]; }
  return o; }
function cellsOf(z) { return z.blocks.map(([c, r]) => [1, c, r]).concat(z.parts.map(p => [p.o.id, Math.floor(p.o.x / 30), Math.floor(p.o.y / 30), { x: p.o.x, y: p.o.y, flipX: p.o.flipX, props: p.o.props }])); }

// a standalone level: RUNUP columns of floor before the room, the room at x 0 .. W*30, an exit run at the top floor's height
function assemble(room, o = {}) {
  const runup = o.runup ?? RUNUP, after = o.after ?? AFTER, dx = runup * 30, { W, F, P } = room, objs = [];
  for (let c = -runup; c < 0; c++) objs.push(obj(1, c * 30 + 15 + dx, -15));
  for (let c = 0; c < W; c++) objs.push(obj(1, c * 30 + 15 + dx, -15));
  for (const [c, r] of room.blocks) objs.push(obj(1, c * 30 + 15 + dx, r * 30 + 15));
  // a generated floor's objects keep THEIR floor's shift below, whatever their height (g138, GDLM 111 v2: a follow portal's
  // lock trigger sat a row over the floor's map top, so its y put it in the next floor's band and the long tower shifted it a
  // whole room to the right; the portal glided to the player's row but never rode with it, and the run passed under it)
  const flOf = new Map();
  for (const p of room.parts) { const m = Object.assign({}, p.o, { x: p.o.x + dx }); objs.push(m); if (p.k != null && /^gen/.test(p.part)) flOf.set(m, p.k); }
  for (const d of room.deco || []) objs.push(Object.assign({}, d, { x: d.x + dx }));
  for (const d of room.lane || []) objs.push(Object.assign({}, d, { x: d.x + dx }));
  const exitY = (F - 1) * P * 30;   // the top floor's top: a run out at that height, then the end
  for (let c = W; c < W + after; c++) objs.push(obj(1, c * 30 + 15 + dx, exitY - 15));
  if (o.camera && o.camera !== "none" && !room.long) objs.push(...cameraObjs(room, dx, o.camera, room.chanBase));
  // LONG floors: GD's own camera follows the cube; zoomed out a bit (one zoom trigger on the run-up, fired once)
  if (room.long) objs.push(obj(1913, -runup * 30 + dx + 50, 15, { props: { "371": String(room.long.zoom ?? 0.8), "10": "0", "30": "1", "85": "2" } }));
  // hide the machinery in GD too: key 135 alone did not hide the teleports there (GDLM 86 v3, 2026-11-29),
  // so every teleport and camera aim also joins MACH_G and an alpha trigger at the run start sets it to 0
  for (const m of objs) {
    if (!m.props || m.props["135"] !== "1" || ![2902, 2064, 211, 12, 10, 11].includes(m.id)) continue;
    const g = m.props["57"]; if (g && String(g).split(".").includes(String(MACH_G))) continue;   // assemble runs on every sim: once only
    m.props = Object.assign({}, m.props, { "57": g ? g + "." + MACH_G : String(MACH_G) });
  }
  if (room.theme) objs.push(...themeObjs(room, objs, dx, runup));
  objs.push(obj(1007, -runup * 30 + dx + 30, 15, { props: { "51": String(MACH_G), "35": "0", "10": "0", "11": "1" } }));
  let header = GD.DEFAULT_HEADER;
  if (room.songOffset != null) header = /(^|,)kA13,/.test(header) ? header.replace(/(^|,)kA13,[-0-9.]+/, "$1kA13," + room.songOffset) : header + ",kA13," + room.songOffset;
  // LONG floors: each room one room further right than the one below (a staircase of rooms), so level x and time only ever
  // go forward -- every x trigger fires on its own floor (effects, colours, block lights, the deco pass by x), and each
  // teleport is a lift straight up into the next room's door, just ahead
  if (room.long) for (const m of objs) m.x = +(m.x + (flOf.has(m) ? Math.max(0, Math.min(F - 1, flOf.get(m))) * W * 30 : floorShift(room, m.y))).toFixed(3);
  // T0: the tick the player's centre crosses the room's x 0 (it starts at x 0 of the level, on the flat run-up)
  const T0 = Math.ceil(dx / 1.2982501983642578 - 1e-9);
  return { objects: objs, header, T0, x0: dx, after, end: (W + after) * 30 + dx + (room.long ? (F - 1) * W * 30 : 0) };
}

// a long tower's x shift for something at height y: the floor it sits in (its band runs from a row under the floor's top to
// a row under the next floor's), times the room's width
function floorShift(room, y) { const k = Math.max(0, Math.min(room.F - 1, Math.floor((y + 30) / (room.P * 30)))); return k * room.W * 30; }

// THE CAMERA (keys from EFFECTS.md "Camera and player triggers"): a static camera trigger (1914, key 71 = the centre group)
// a few columns before the room, aimed at a centre object (a deco square 211 the sim never touches) a screen's middle above
// floor 0. The room is taller than a screen (F * 150 units against ~320), so each climb gets its OWN static camera trigger,
// aimed at its own centre object a floor higher, just before that floor's pad, in that floor's channel (channel 0 on floor
// 0; GD only walks the active channel).
// GDLM 84 lab, 2026-11-29 (LABS.md): moving ONE centre object up with move triggers does NOT move the view -- GD's static
// camera reads its target once and stays (the object moved, the view held the bottom room). Hence one trigger per floor:
// run 2 (v2) rose 150 a climb, eased 0.5 s, each rise done before the landing, the cube in view on every floor.
// How a static camera is let go again after the exit is not known yet. Viewer and sim ignore all of it: view only.
// THE THEMED TOWER (Evgeni 2026-11-29: "something simple in deco, different color theme each level, we zoom out a bit. the
// color is the face difficulty (normal -> demon) ... slightly crisp design, maybe the ones with the glow and some effects, not
// too flashy ... some interesting notation around that tower"): each floor in its difficulty face's colours -- dark blocks of
// its hue, a crisp light line on the floor and under the ceiling with a soft blended glow behind it, the tier's name over the
// room -- and outside the walls a measuring rail with a tick and a number per floor, lit in that floor's colour. The sky and
// ground fade to the next floor's colours over the 3-2-1 (laneOf). The rooms are wider (30 columns: room for the jumps a harder floor needs) and the view zooms out to 0.92 of the room fit (~0.57), leaving the rails in view.
const FACES = {   // [sky, block, light] per difficulty face (GD's own face colours, darkened for the sky and the blocks)
  easy: [[6, 22, 44], [18, 52, 96], [90, 200, 255]], normal: [[6, 34, 14], [18, 72, 34], [100, 255, 130]],
  hard: [[40, 26, 4], [92, 60, 10], [255, 196, 50]], harder: [[42, 12, 4], [100, 32, 12], [255, 104, 44]],
  insane: [[34, 6, 36], [84, 20, 88], [255, 96, 236]], extreme: [[22, 0, 4], [64, 6, 14], [255, 36, 56]] };
const FACE_NAME = { easy: "EASY", normal: "NORMAL", hard: "HARD", harder: "HARDER", insane: "INSANE", extreme: "DEMON" };
const TH_BLOCK = 600, TH_LIGHT = 620, TH_GLOW = 640;
function faceOf(t) { if (typeof t === "string") return FACES[t] ? t : "normal";
  return Object.entries(TIERS).reduce((a, [n, v]) => Math.abs(v - t) < Math.abs(TIERS[a] - t) ? n : a, "normal"); }
// A LABEL ON A PLATE (DESIGN_RULES.md "Text", knowledge/text_design.md; rules.js "text" flagged v5's floor names as loose words):
// a dark plate in the floor's block colour with a thin frame in its light, on T3, the words on T4 over it (GD draws a text
// under a plain block of its own layer, so the words sit a layer up). Static wall labels: no arrival, they are part of the room.
function plateLabel(x, y, text, s, k, props) {
  const b64 = t => Buffer.from(t).toString("base64").replace(/\+/g, "-").replace(/\//g, "_"), extra = props || {};
  const w = String(text).length * 25 * s + 24, h = 30 * s + 12, sq = (ww, hh, ch, zo) => obj(211, x, y, { props: Object.assign({}, extra,
    { "21": String(ch), "128": String(+(ww / 30).toFixed(3)), "129": String(+(hh / 30).toFixed(3)), "24": "9", "25": String(zo) }) });
  const fr = require("../lib/plateframe.js").frame({ x, y, w, h, light: TH_LIGHT + k, dark: TH_BLOCK + k, line: TH_LIGHT + k, layer: 9, zo: 3,
    make: (id, fx, fy, op) => { const q = obj(id, fx, fy, { rot: op.rot || 0, props: Object.assign({}, extra, { "21": String(op.ch), "24": String(op.layer), "25": String(op.zo) },
      op.sx != null ? { "128": String(+op.sx.toFixed(3)) } : {}, op.sy != null ? { "129": String(+op.sy.toFixed(3)) } : {}) }); return q; } });
  return [sq(w, h, TH_BLOCK + k, 2), ...fr,   // the shared frame (lib/plateframe.js; rules.js "text" BAREPLATE)
    obj(914, x, y, { props: Object.assign({}, extra, { "31": b64(text), "32": String(s), "21": String(TH_LIGHT + k), "24": "11", "25": "3" }) })];
}
function themeOf(tiers, F) {
  const face = k => faceOf(tiers[Math.min(k, tiers.length - 1)]), col = k => FACES[face(k)];
  const ground = k => col(k)[1].map(v => Math.round(v * 0.55));
  return { zoom: 0.92, face, col, name: k => FACE_NAME[face(k)],
    // the middleground hills (1013 / 1014) a shade off the sky: left undefined the game draws them lilac (v3 GD run)
    fade: k => [[1000, col(k)[0]], [1001, ground(k)], [1013, col(k)[0].map(v => Math.round(v * 1.4 + 4))], [1014, ground(k)]],
    start: () => { const out = [[1000, col(0)[0]], [1001, ground(0)], [1013, col(0)[0].map(v => Math.round(v * 1.4 + 4))], [1014, ground(0)]];
      for (let k = 0; k < F; k++) out.push([TH_BLOCK + k, col(k)[1]], [TH_LIGHT + k, col(k)[2], { blend: true }], [TH_GLOW + k, col(k)[2], { blend: true, opacity: 0.3 }]);
      return out; } };
}
function themeObjs(room, objs, dx, runup) {
  const { W, F, P } = room, th = room.theme, GR = room.gr || 0, out = [], b64 = t => Buffer.from(t).toString("base64").replace(/\+/g, "-").replace(/\//g, "_");
  const floorOf = y => Math.max(0, Math.min(F - 1, Math.floor((Math.floor(y / 30) + 1) / P)));
  const towerTop = F * P * 30;
  // the blocks of the tower (not the holding lanes high above) in their floor's block colour
  for (const o of objs) if (o.id === 1 && o.y < towerTop + 30) o.props = Object.assign({}, o.props, { "21": String(TH_BLOCK + floorOf(o.y)) });
  // the holding lanes' floors are machinery too: faded out with the teleports (solid still; the cube runs them hidden)
    else if (o.id === 1) o.props = Object.assign({}, o.props, { "57": String(MACH_G) });
  // the doorways in their floor's light, not the player's colours (the ">>" mark keeps the player's colour)
  for (const o of objs) if (o.id === 211 && o.props && o.props["128"] && (o.props["21"] === "1005" || o.props["21"] === "1006"))
    o.props["21"] = String(TH_LIGHT + floorOf(o.y - 45));
  const sq = (x, y, sx, sy, ch, z) => obj(211, x, y, { props: { "21": String(ch), "128": String(+sx.toFixed(3)), "129": String(+sy.toFixed(3)), "25": String(z ?? -3) } });
  const cx = dx + W * 15;
  for (let k = 0; k < F; k++) {
    const top = k * P * 30, ceil = top + (P - 1 - GR) * 30;
    // crisp lines: the floor's top edge and the ceiling's under side, a soft glow band behind each
    out.push(sq(cx, top + 1, W, 0.07, TH_LIGHT + k, -2), sq(cx, top + 4, W, 0.3, TH_GLOW + k, -4));
    out.push(sq(cx, ceil - 1, W, 0.07, TH_LIGHT + k, -2), sq(cx, ceil - 4, W, 0.3, TH_GLOW + k, -4));
    // the tier's name over the room, in the gap above its ceiling
    out.push(...plateLabel(cx, ceil + 30 + (GR > 1 ? 15 : 0), th.name(k), 0.7, k));
    // the rail outside both walls: a thin line the room's height, a tick at its floor, the floor's number on the left
    for (const side of [-1, 1]) { const x = side < 0 ? dx - 24 : dx + W * 30 + 24;
      out.push(sq(x, (top + ceil) / 2, 0.06, (ceil - top) / 30, TH_LIGHT + k, -2), sq(x - side * 6, top + 1, 0.4, 0.07, TH_LIGHT + k, -2));
      if (side < 0) out.push(obj(914, x - 22, top + 20, { props: { "31": b64(String(k + 1)), "32": "0.6", "21": String(TH_LIGHT + k), "24": "11", "25": "-2" } })); }
    // THE CLIMB SO FAR (the notation round the tower, Evgeni 2026-11-29: "some interesting notation around that tower"): a
    // strip of F squares beside the right rail, bottom to top, one per floor in that floor's face colour -- lit up to this
    // floor, the floors still to come dark in their own block colour: where you are on the way to demon, at a glance
    const sh = Math.min(0.55, (ceil - top) / 30 / (F * 1.35)), gap = sh * 30 * 1.35, y0 = (top + ceil) / 2 - gap * (F - 1) / 2;
    for (let j = 0; j < F; j++) out.push(sq(dx + W * 30 + 46, y0 + j * gap, sh, sh, j <= k ? TH_LIGHT + j : TH_BLOCK + j, j === k ? -1 : -2));
    out.push(sq(dx + W * 30 + 46, y0 + k * gap, sh * 1.7, sh * 1.7, TH_GLOW + k, -4));
  }
  // the colours, set at the run start (touch: the holding lanes cross this x), duration 0
  for (const [ch, rgb, ex] of th.start()) out.push(obj(899, -runup * 30 + dx + 40, 15, { props: Object.assign({ "11": "1", "23": String(ch), "7": String(rgb[0]), "8": String(rgb[1]), "9": String(rgb[2]), "10": "0" },
    ex && ex.blend ? { "17": "1" } : {}, ex && ex.opacity ? { "35": String(ex.opacity) } : {}) }));
  return out;
}
const MACH_G = 9940;   // every hidden helper (teleports, camera aims): faded to 0 at the start
const CAM_G = 9970, CAM_Y = 110; // centre 110 above the floor: run 2 at 150 put the floor on the screen's bottom edge
const zoomOf = (W, mul = 1) => Math.min(1, +(560 * mul / (W * 30)).toFixed(3));
function cameraObjs(room, dx, how, base = CHAN_BASE) {
  const { W, F, P } = room, cx = W * 15 + dx, out = [], ch = k => k === 0 ? 0 : base + k;
  const cam = (x, y, k, chan) => obj(1914, x, y, { props: Object.assign({ "71": String(CAM_G + k), "10": "0.5", "30": "1", "85": "2" }, chan ? { "170": String(chan) } : {}) });
  for (let k = 0; k < F; k++) out.push(obj(211, cx, CAM_Y + k * P * 30, { props: { "57": String(CAM_G + k), "135": "1" } }));   // the camera's aim: hidden (machinery)
  const T = room.lane && room.lane.length;   // a holding lane crosses these x: touch-trigger them (at the player's height)
  out.push(T ? obj(1914, dx - 4 * 30, 15, { props: { "71": String(CAM_G), "10": "0.5", "30": "1", "85": "2", "11": "1" } }) : cam(dx - 4 * 30, 90, 0, 0));
  // A ROOM WIDER THAN A SCREEN (round 2: more floor to play on): a zoom trigger (1913, key 371) with the first static camera
  // shows the whole width (zoom = 560 / room width, never above 1), and a second puts it back to 1 after the exit.
  // UNCHECKED in GD (EFFECTS.md keys read off rated levels): the GDLM 84 lab v3 asks it.
  const z = zoomOf(W, room.theme ? room.theme.zoom : 1), tch = T ? { "11": "1" } : {};
  if (z < 1) { out.push(obj(1913, dx - 4 * 30 + (T ? 10 : 0), T ? 15 : 120, { props: Object.assign({ "371": String(z), "10": "0.5", "30": "1", "85": "2" }, tch) }));
    out.push(obj(1913, dx + (W + 2) * 30, (F - 1) * P * 30 + (T ? 15 : 90), { props: Object.assign({ "371": "1", "10": "0.5", "30": "1", "85": "2" }, tch) })); }
  // SAME SIDE / ROOMS: one TOUCH-triggered camera (key 11) per floor, ~0.35 s BEFORE its teleport (Evgeni 2026-11-29: move the
  // camera early to where you come out; tools/arrival.js checks it) -- every floor's x is the same, so x triggers in channel 0
  // all fired on floor 0 (GDLM 85 run 1, LABS.md)
  const tps = room.parts.filter(p => p.part === "tp");
  const inner = (P - 1 - (room.gr || 0)) * 30;   // touch triggers as tall as the room: a jump can't pass over them
  if (tps.length) { tps.forEach(p => out.push(obj(1914, p.o.x - 105 + dx, p.k * P * 30 + inner / 2, { props: { "71": String(CAM_G + p.k + 1), "10": "0.5", "30": "1", "85": "2", "11": "1", "129": String(inner / 30) } })));
    for (let k = 0; k < F; k++) out[k] = obj(211, cx, CAM_Y + k * P * 30 - (room.gr ? 30 : 0), { props: { "57": String(CAM_G + k), "135": "1" } });
    return out; }
  const pads = room.parts.filter(p => p.part === "pad"), same = false;
  for (const p of pads) { const k = p.k, right = same || k % 2 === 0, x = p.o.x - (right ? 1 : -1) * 45;
    if (k + 1 < F) out.push(cam(x + dx, k * P * 30 + 75, k + 1, same ? 0 : ch(k))); }
  return out;
}

// the section alone as a level with its planned presses at absolute ticks
function level(z, o = {}) { const L = assemble(z.room ? Object.assign({}, z.room, { blocks: z.blocks, parts: z.parts, deco: z.deco, lane: z.room.lane }) : z, o);
  // events(tap): the route as press / release events, each press held its own ticks (z.holds) or `tap` ticks
  const H = z.holds || {}, events = (tap = 18) => z.ticks.flatMap(t => [{ tick: t + L.T0, type: "press" }, { tick: t + L.T0 + (H[t] || tap), type: "release" }]);
  return Object.assign(L, { ticks: z.ticks.map(t => t + L.T0), events }); }

// THE CHECKS (the generators' critic, as tools/gencheck.js does for the map types):
//   plan     the planned presses clear it
//   lazy     no press at all dies (else the tower is free)
//   needed   each press dropped dies (no planned press is a skip)
//   floors   every floor is landed on, in order, heading the floor's way
//   fewest   the solver's fewest presses (GD.solveAny) is not below the plan's (no secret way round a floor), --solve only
//   screen   the room fits one 16:9 screen across at zoom >= 0.7 (W * 30 <= 569 / 0.7; wider than 569 the camera zooms out)
//   tall     how many screens tall it is (the static camera must rise when > 1)
function check(z, o = {}) {
  if (!z.ok && !z.objects) return { ok: false, why: z.why };
  const L = level(z), w = GD.makeWorld(L.objects, L.header), out = { ok: true, flags: [] };
  const plan = GD.run(w, L.ticks); out.plan = !!plan.done && !plan.dead; if (!out.plan) { out.ok = false; out.flags.push("plan dies: " + plan.why); }
  const lazy = GD.run(w, []); if (lazy.done && !lazy.dead) { out.ok = false; out.flags.push("lazy: clears with no press"); }
  out.skips = []; L.ticks.forEach((t, i) => { const r = GD.run(w, L.ticks.filter((_, j) => j !== i)); if (r.done && !r.dead) out.skips.push(i); });
  if (out.skips.length) { out.ok = false; out.flags.push("press " + out.skips.join(", ") + " can be left out"); }
  // floors reached in order
  const seen = []; for (const s of plan.path) { if (!s.grounded) continue; const [, Y] = GD.worldXY(s); if (Y > z.floors * z.pitch * 30) continue; const k = Math.round((Y - 15) / (z.pitch * 30)); if (Math.abs(Y - 15 - k * z.pitch * 30) < 1 && seen[seen.length - 1] !== k) seen.push(k); }
  out.floorsSeen = seen; if (seen.join() !== [...Array(z.floors).keys()].join()) { out.ok = false; out.flags.push("floors landed: " + seen.join(",")); }
  // stray taps: one extra tap on the floor (every 12 ticks, away from the plan's own presses): the share that still clears
  // (a measure, not a gate: not every spot of a GD level punishes a stray jump)
  { let n = 0, live = 0; const x0 = L.x0, x1 = L.x0 + z.cols * 30;
    for (let t = 0; t < plan.path.length; t += 12) { const s = plan.path[t], [X] = GD.worldXY(s); if (!s.grounded || X < x0 || X > x1 || L.ticks.some(q => Math.abs(q - t) < 40)) continue;
      n++; const r = GD.run(w, L.ticks.concat([t]).sort((a, b) => a - b)); if (r.done && !r.dead) live++; }
    out.stray = n ? +(live / n).toFixed(2) : null; }
  out.zoom = zoomOf(z.cols, z.room && z.room.theme ? z.room.theme.zoom : 1); out.screen = out.zoom >= (z.room && z.room.theme ? 0.5 : 0.7); if (!out.screen) out.flags.push("too wide even zoomed out (" + z.cols + " cols, zoom " + out.zoom + ")");
  out.tall = +((z.floors * z.pitch + 1) * 30 / 320).toFixed(1);
  out.presses = L.ticks.length;
  // ARRIVALS (tools/arrival.js): every teleport's way in has its calm run-in, a door and the camera moved early
  if (z.side !== "back") { const Lc = level(z, { camera: "static" }), wc = GD.makeWorld(Lc.objects, Lc.header), pc = GD.run(wc, Lc.ticks).path;
    out.arrivals = require("./arrival.js").arrivals(GD, Lc.objects, pc, Lc.ticks);
    const bad = out.arrivals.filter(q => !q.ok); if (bad.length) { out.ok = false; out.flags.push(bad.length + " arrival(s) without a lead-in (" + bad.map(q => [q.calm ? "" : "calm", q.mark ? "" : "mark", q.camera === "late" ? "camera" : ""].filter(Boolean).join("+")).join(", ") + ")"); } }
  // the feature's machinery never shows (Evgeni 2026-11-29: "we dont want to see the implementation"): tools/machinery.js
  { const L0 = level(z), m = require("./machinery.js").check({ header: L0.header || "", objects: L0.objects }), n = Object.values(m).reduce((a, b) => a + b, 0);
    if (n) { out.ok = false; out.flags.push("visible machinery: " + Object.entries(m).map(([k, v]) => v + " x " + k).join(", ")); } }
  if (o.solve) { const r = GD.solveAny(w); out.fewest = r.ok ? r.events.filter(e => e.type === "press").length : null;
    if (r.ok && out.fewest < out.presses) { out.ok = false; out.flags.push("solver clears with " + out.fewest + " presses < plan " + out.presses); }
    if (r.ok) try { const DF = require("../lib/difficulty.js"); const dd = DF.difficulty(w, { ok: true, events: plan.path && L.ticks.flatMap(t => [{ tick: t, type: "press" }, { tick: t + 1, type: "release" }]) }, { raw: true, route: false });
      out.difficulty = dd ? { log: +dd.logAttempts.toFixed(2), label: DF.difficultyLabel(dd.logAttempts) } : null; } catch (e) { out.difficultyErr = e.message; } }
  return out;
}

function show(z) {
  if (!z.map) { console.log("FAIL", z.why, z.dieAt ? `(world ${z.dieAt.X.toFixed(0)}, ${z.dieAt.Y.toFixed(0)})` : ""); return; }
  console.log(z.map.join("\n"));
  console.log(`tower: ${z.floors} floors x ${z.cols} cols, ${z.ticks.length} presses (${z.info.map(f => f.dir[0] + f.jumps).join(" ")}), ${z.ok ? "clears" : "DIES: " + z.why}`);
}

// a picture of a tower: the room, its parts and the planned run (world x / y from the sim, reversed floors in another
// colour), as SVG. node tools/towergen.js svg [--seed ..] > out.svg
function svg(z, o = {}) {
  const L = level(z), w = GD.makeWorld(L.objects, L.header), r = GD.run(w, L.ticks), S = o.scale || 16, Wd = z.cols + 6, H = z.rows + 1;
  const X = x => ((x - L.x0) / 30 + 3) * S, Y = y => (H - 1 - y / 30) * S, out = [];
  out.push(`<svg xmlns="http://www.w3.org/2000/svg" width="${Wd * S}" height="${H * S}" viewBox="0 0 ${Wd * S} ${H * S}"><rect width="100%" height="100%" fill="#14121c"/>`);
  for (const ob of L.objects) { const x = X(ob.x), y = Y(ob.y), h = S / 2;
    if (ob.id === 1) out.push(`<rect x="${x - h}" y="${y - h}" width="${S}" height="${S}" fill="#3b3550" stroke="#5d5578" stroke-width="1"/>`);
    else if (ob.id === 39 || ob.id === 103) { const f = ob.rot === 180 ? -1 : 1, hh = (ob.id === 39 ? 7 : 9.5) / 30 * S; out.push(`<path d="M${x - h} ${y + hh * f} L${x} ${y - hh * f} L${x + h} ${y + hh * f} Z" fill="#e24b4b"/>`); }
    else if (ob.id === 8) { const f = ob.rot === 180 ? -1 : 1, t = ob.id === 39 ? 0.45 : 1; out.push(`<path d="M${x - h} ${y + h * f} L${x} ${y + h * f - S * t * f} L${x + h} ${y + h * f}Z" fill="#e8e8f0"/>`); }
    else if (ob.id === 1332 || ob.id === 35) out.push(`<rect x="${x - h}" y="${y + h - 4}" width="${S}" height="4" fill="${ob.id === 35 ? "#ffd400" : "#ff3b3b"}"/>`);
    else if (ob.id === 36) out.push(`<circle cx="${x}" cy="${y}" r="${h * 0.8}" fill="none" stroke="#ffd400" stroke-width="3"/>`);
    else if (ob.id === 211 && ob.props["129"]) { const sx = +(ob.props["128"] || 1) * S, sy = +ob.props["129"] * S; out.push(`<rect x="${x - sx / 2}" y="${y - sy / 2}" width="${sx}" height="${sy}" fill="${ob.props["21"] === "1005" ? "#3fae78" : "#d0703a"}"/>`); }
    else if (ob.id === 2902 || ob.id === 2064) out.push(`<rect x="${x - h * 0.5}" y="${y - S * 1.5}" width="${S}" height="${S * 3}" rx="4" fill="none" stroke="${ob.id === 2902 ? "#38c8ff" : "#ff9f43"}" stroke-width="3"/>`);
    else if (ob.id === 2900) out.push(`<text x="${x}" y="${y + 5}" font-size="${S}" fill="#7fe0ff" text-anchor="middle" font-family="sans-serif">${ob.props["167"] === "3" ? "\u2190" : "\u2192"}</text>`); }
  let d = "", hd = -1, px = null; const segs = [];
  for (let i = 0; i < r.path.length; i += 3) { const s = r.path[i], [x, y] = GD.worldXY(s), jump = px !== null && Math.abs(x - px) > 90; px = x; if ((s.hd || 0) !== hd || jump) { if (d) segs.push([hd, d]); hd = s.hd || 0; d = "M"; } else d += " L"; d += X(x).toFixed(1) + " " + Y(y).toFixed(1); }
  if (d) segs.push([hd, d]);
  for (const [h, dd] of segs) out.push(`<path d="${dd}" fill="none" stroke="${h ? "#ff9f43" : "#5ef08a"}" stroke-width="2" stroke-dasharray="${h ? "5 3" : ""}"/>`);
  for (const t of L.ticks) { const [x, y] = GD.worldXY(r.path[Math.min(t, r.path.length - 1)]); out.push(`<circle cx="${X(x)}" cy="${Y(y)}" r="3.5" fill="#fff"/>`); }
  out.push("</svg>"); return out.join("\n");
}

module.exports = { gen, check, level, assemble, mapOf, cameraObjs, svg, plateLabel, PITCH, CAM_G, CD_G, LANE_G, MK_G, TP_G };

if (require.main === module) {
  const a = process.argv.slice(2), cmd = a[0] || "show", arg = (k, d) => { const i = a.indexOf("--" + k); return i >= 0 ? a[i + 1] : d; };
  const list = (s, f = Number) => String(s).split(",").flatMap(x => /^\d+-\d+$/.test(x) ? (([p, q]) => Array.from({ length: q - p + 1 }, (_, i) => p + i))(x.split("-").map(Number)) : [f(x)]);
  if (cmd === "show") { const z = gen({ floors: +arg("floors", 5), cols: +arg("cols", 18), seed: +arg("seed", 1), tier: arg("tier", "normal"), climb: arg("climb", "mix"), side: arg("side", "back") });
    show(z); if (z.map) console.log(JSON.stringify(check(z, { solve: a.includes("--solve") }))); }
  else if (cmd === "check") { let n = 0, bad = 0; const t0 = Date.now(), byFlag = {};
    for (const tier of list(arg("tiers", "easy,normal,hard"), String)) for (const F of list(arg("floors", "3,5"))) for (const W of list(arg("cols", "18"))) for (const seed of list(arg("seeds", "1-10"))) {
      const z = gen({ floors: F, cols: W, seed, tier, climb: arg("climb", "mix") }); n++;
      const c = z.map ? check(z, { solve: a.includes("--solve") }) : { ok: false, flags: ["gen: " + z.why] };
      if (!c.ok) { bad++; for (const f of c.flags) { const k = f.replace(/[\d.,-]+/g, "N"); byFlag[k] = (byFlag[k] || 0) + 1; } console.log(`BAD ${tier} F${F} W${W} s${seed}: ${c.flags.join("; ")}`); } }
    console.log(`${n - bad}/${n} towers pass (${((Date.now() - t0) / 1000).toFixed(0)} s)`, JSON.stringify(byFlag)); }
  else if (cmd === "svg") process.stdout.write(svg(gen({ floors: +arg("floors", 5), cols: +arg("cols", 18), seed: +arg("seed", 1), tier: arg("tier", "normal"), climb: arg("climb", "mix"), side: arg("side", "back") })));
  else if (cmd === "lab") require("./towerlab.js").main(a);
}
