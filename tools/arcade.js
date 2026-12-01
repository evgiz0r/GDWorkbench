// node tools/arcade.js [--seeds 1,2,3] [--out levels/gdlm_93_highscore_auto.gdlvl] [--session arcade] [--stage gameplay|all]
//   -> GDLM 93, the release catalogue's AUTO level (Evgeni 2026-11-29, ARCADE.md): an auto on Highscore (657019, song 43-142 s)
//      that plays normally, then moves to the TOP half of the screen while a pong game rises in the bottom half ("BORING"),
//      pong closes, then the auto drops to the BOTTOM half while a tetris game comes down in the top half ("THIS AUTO IS STILL
//      GOING?"), tetris clears, and the auto ends. Built from three autobeat pieces (tools/autobeat.js) joined with
//      tools/splice.js: a ramp up to a raised lane for the pong part, a fall back to the ground on the 96.4 s drop.
// Library: build(o) -> {level, report}. The parts' seams sit on the song's cuts (tools/sections.js 657019).
"use strict";
if (require.main === module) require("./heavy.js").claim();
const fs = require("fs"), path = require("path");
const { GD, readGdlvl, writeGdlvl } = require("./io.js");
const AB = require("./autobeat.js"), SP = require("./splice.js");
const ROOT = path.join(__dirname, "..");
const TPS = GD.PHYS.TPS, B = 30;
const SONG = "657019", OFFSET = 43.0;
const G = { t0: 0.419, P: 0.545434 };            // the song's beat grid (viewer/song_grids.js): beat b at t0 + b * P song s
const tb = b => G.t0 + b * G.P;                  // song second of beat b
const lt = b => tb(b) - OFFSET;                  // level second of beat b
// the story on the song's cuts (beats; tools/sections.js 657019: 44.1 drop-in, 62.6, 70.2, 87.7 groove, 96.4 drop, 124.8 break,
// 131.3 drop, 142.2)
const PLAN = {
  aFrom: 80, aTo: 107,          // part A: the normal auto, 44.1-60 s
  rampAt: 111, seam1: 113.6,    // the ramp up to the lane (beat 111-113), part B from beat 114
  bFrom: 114, bTo: 170,         // part B on the top half (pong 62.6-96 s)
  land: 176, seam2: 176.6,      // the fall onto the ground lands on the 96.4 s drop
  cFrom: 177, cTo: 259,         // part C on the bottom half (tetris 96.4-124.8 s), the auto plays on to the end (142.2 s)
  pongIn: 114, pongPlay: 128, pongOut: 160, pongGone: 166,
  tetIn: 176, tetPlay: 196, tetBang: 228, tetDone: 230, tetGone: 234,
  zoomBack: 240, end: 260,
  doneSign: 231.5, finale: 240, troll: 254.5,   // v3: the "ok ok i am done soon" sign in the break, the last drop at full tilt, the fake death ~97%
};
const LANE = 10 * B;            // the raised lane's top (part B), 10 rows over the ground

function piece(o) {
  const b = AB.buildInSong(Object.assign({ song: SONG, quiet: true, calm: 0.3 }, o));
  const tmp = path.join(ROOT, "local", "tmp", "arcade"); fs.mkdirSync(tmp, { recursive: true });
  const f = path.join(tmp, `part_${o.tag}_${o.seed}.gdlvl`);
  AB.write(f, b, "GDLM 93 part " + o.tag);
  const r = readGdlvl(f);
  return { b, file: f, level: r.level, levelStr: r.levelStr, rec: r.rec };
}
function zeroRun(level) { const w = GD.makeWorld(level.objects, level.header); return GD.run(w, []); }
const block = (x, y, id = 1) => ({ id, x, y, rot: 0, props: {} });

// the ramp: 45-degree slopes (1338) from the ground up to the lane, filled below; x0 = the slope's foot
function ramp(x0, rows) {
  const out = [];
  for (let i = 0; i < rows; i++) {
    out.push({ id: 1338, x: x0 + 15 + i * B, y: 15 + i * B, rot: 0, props: {} });
    for (let j = 0; j < i; j++) out.push(block(x0 + 15 + i * B, 15 + j * B));
  }
  return out;
}

function build(o = {}) {
  const seeds = o.seeds || [1, 2, 3];   // C seed 3 since v3 (seed 1 rode a ceiling 6 s in the last drop: autocheck FLAT)
  const A = piece({ tag: "a", seed: seeds[0], offset: OFFSET, from: PLAN.aFrom, beats: PLAN.aTo - PLAN.aFrom, rate: 2.2, ending: false, maxY: 330, mirror: true, tailBeats: 2, runout: 30 });   // A and B run on past their seam (splice cuts there)
  const offB = tb(PLAN.bFrom - 1), offC = tb(PLAN.cFrom - 1);
  const Bp = piece({ tag: "b", seed: seeds[1], offset: offB, from: PLAN.bFrom, beats: PLAN.bTo - PLAN.bFrom, rate: 2.4, ending: false, maxY: 255, modes: ["cube", "robot"], tailBeats: 2, runout: 30 });
  const C = piece({ tag: "c", seed: seeds[2], offset: offC, from: PLAN.cFrom, beats: PLAN.cTo - PLAN.cFrom, rate: 2.0, ending: false, tailBeats: 0.5, runout: 2, maxY: 225, modes: ["cube", "robot"], mirror: true });
  // C's own quiet signature (signature.js overlay, group 965) comes off: a new one is placed for the held view (stageFx)
  if (!o.keepSign) { const SG = "965", inG = q => q.props && q.props[57] && String(q.props[57]).split(".").includes(SG);
    C.level.objects = C.level.objects.filter(q => !inG(q) && !(GD.objInfo(q.id).kind === "trigger" && q.props && String(q.props[51]) === SG)); }
  const report = { parts: {} };
  // "not too aggressive with many consecutive" (Evgeni): the longest run of triggers less than a beat apart
  const streak = pl => { const ts = pl.filter(t => t.kind !== "none").map(t => t.beat).sort((a, b) => a - b); let best = 1, cur = 1;
    for (let i = 1; i < ts.length; i++) { cur = ts[i] - ts[i - 1] < 0.6 ? cur + 1 : 1; best = Math.max(best, cur); } return best; };
  for (const [k, p] of Object.entries({ A, B: Bp, C })) report.parts[k] = Object.assign({ seed: p.b.seed, longestRun: streak(p.b.placed) }, (({ triggers, onBeat, clears, modesSeen, riseBlocks, perSec }) => ({ triggers, onBeat, clears, modesSeen, riseBlocks, perSec }))(p.b.measures));
  // A's own run: where the ramp goes
  const pA = zeroRun(A.level).path, xAt = (p, songT, start) => p[Math.min(p.length - 1, Math.round((songT - start) * TPS))].x;
  // the ramp's foot: at beat rampAt, or later once A's run has settled (cube, 1x, on the ground for 0.3 s after its home wall)
  const rows = LANE / B, settled = (() => { for (let t = Math.round(lt(PLAN.aTo) * TPS); t < pA.length; t++) {
      let ok = true; for (let u = t; u < t + 0.3 * TPS && ok; u++) { const q = pA[Math.min(u, pA.length - 1)]; ok = q.mode === "cube" && q.sp === 1 && q.y < 16; }
      if (ok) return pA[t].x + 0.3 * 311; } return Infinity; })();
  const rampX = Math.ceil(Math.max(xAt(pA, tb(PLAN.rampAt), OFFSET), settled) / B) * B;
  report.ramp = { x: rampX, beat: +((OFFSET + pA.findIndex(q => q.x >= rampX) / TPS - G.t0) / G.P).toFixed(2) };
  // A keeps nothing on the ramp's ground (its run there is plain ground after the home wall)
  const rampObjs = ramp(rampX, rows);
  // seam 1: B (made on the ground) raised onto the lane
  const s1 = SP.splice({ level: A.level, levelStr: A.levelStr }, { level: Bp.level, levelStr: Bp.levelStr }, { at: tb(PLAN.seam1), dy: LANE, pathA: pA });
  report.seam1 = s1.report;
  let L1 = s1.level;
  L1.objects = L1.objects.filter(q => !(q.x > rampX - 15 && q.x < rampX + rows * B + 15 && q.y < LANE + 15 && GD.objInfo(q.id).kind !== "trigger")).concat(rampObjs);
  // the lane under all of B, ending where the fall lands on the drop's beat
  const laneFrom = rampX + rows * B, laneY = LANE - 15;
  // a far deco square keeps the run going past B's end while the drop is searched (splice drops it: it lies past seam 2)
  const far = { id: 211, x: 60000, y: 600, rot: 0, props: {} };
  const withLane = (xEnd, keep) => { const lane = []; for (let x = laneFrom + 15; x < xEnd; x += B) lane.push(block(x, laneY)); return { header: L1.header, objects: L1.objects.concat(lane, keep ? [far] : []) }; };
  const landTick = Math.round(lt(PLAN.land) * TPS);
  // find the lane's end: the first landing on the ground after it at the drop's tick
  let lo = laneFrom + 30 * 20, hi = xAt(zeroRun(withLane(1e6, true)).path, tb(PLAN.land), OFFSET), best = null;
  for (let it = 0; it < 30; it++) {
    const mid = Math.round((lo + hi) / 2 / B) * B, p = zeroRun(withLane(mid, true)).path;
    let land = -1, t = 1; while (t < p.length && p[t].x < mid) t++;
    for (; t < p.length; t++) if (p[t].y < 20 && p[t - 1].y >= 20) { land = t; break; }
    if (land < 0 || land > landTick) hi = mid; else lo = mid;
    if (!best || Math.abs(land - landTick) < Math.abs(best.land - landTick)) best = { x: mid, land };
    if (hi - lo <= B) break;
  }
  report.drop = { laneEnd: best.x, landErrMs: Math.round((best.land - landTick) / TPS * 1000) };
  L1 = withLane(best.x, true);
  const p1 = zeroRun(L1).path;
  report.l1 = { dead: !!p1[p1.length - 1].dead, why: p1[p1.length - 1].why || null, secs: +(p1.length / TPS).toFixed(1) };
  if (process.env.ARCADE_DEBUG) console.error(JSON.stringify(report));
  // seam 2: C on the ground after the landing
  const s2 = SP.splice({ level: L1, levelStr: GD.serializeLevel(L1) }, { level: C.level, levelStr: C.levelStr }, { at: tb(PLAN.seam2), pathA: p1 });
  report.seam2 = s2.report;
  const level = s2.level;
  // a held button gets its 0.5 s of grace after every mode change (tools/transitions.js grace: the spike it dies on goes,
  // if the auto still clears; DESIGN_RULES "transitions")
  report.grace = require("./transitions.js").grace(GD, level, []);
  const pf = zeroRun(level).path, last = pf[pf.length - 1];
  report.final = { dead: !!last.dead, why: last.why || null, secs: +(pf.length / TPS).toFixed(1), maxRows: +(Math.max(...pf.map(s => s.y)) / B).toFixed(1) };
  if (o.stage === "gameplay") return { level, report, rec: C.rec, path: pf };
  const staged = stageFx(level, pf, report, o);
  return { level: staged, report, rec: C.rec, path: pf };
}

// ---- the show: zoom, the held view, the two games, the signature ----
const CH = { glass: 700, frame: 701, glow: 702, ink: 703, word: 704, dim: 705, glass2: 706, frame2: 707, glow2: 708, word2: 709, dim2: 710,
  inkL: 728, inkR: 729, ball: 730 };
const PONG_L = [255, 70, 190], PONG_R = [90, 255, 120];   // the paddles' own colours (the ball takes the hitter's)
const PIECE = { I: 711, O: 712, T: 713, L: 714, J: 715, S: 716, Z: 717 }, PIECE_HI = { I: 721, O: 722, T: 723, L: 724, J: 725, S: 726, Z: 727 };
const COLS = {
  [CH.glass]: [8, 10, 22], [CH.frame]: [80, 230, 255], [CH.glow]: [40, 160, 255, true, 0.35], [CH.ink]: [235, 250, 255], [CH.word]: [255, 220, 90], [CH.dim]: [40, 70, 110],
  [CH.inkL]: PONG_L, [CH.inkR]: PONG_R, [CH.ball]: [255, 230, 80],
  [CH.glass2]: [14, 8, 22], [CH.frame2]: [255, 90, 200], [CH.glow2]: [255, 60, 170, true, 0.35], [CH.word2]: [255, 235, 120], [CH.dim2]: [40, 26, 54],
  [PIECE.I]: [40, 210, 240], [PIECE.O]: [245, 210, 40], [PIECE.T]: [170, 80, 230], [PIECE.L]: [245, 140, 30], [PIECE.J]: [50, 100, 240], [PIECE.S]: [70, 210, 90], [PIECE.Z]: [235, 60, 70],
};
for (const k of Object.keys(PIECE)) COLS[PIECE_HI[k]] = COLS[PIECE[k]].map(v => Math.round(v + (255 - v) * 0.35));
const ZOOM = 0.5, VIEW_W = 30 * 19 / ZOOM, CAM_Y = 300, AHEAD = Math.round(VIEW_W * 0.14);   // the view centre 14% of its width ahead of the player
function stageFx(level, path, report, opt = {}) {
  const K = require("./scenekit.js"), FX = require("./arcadefx.js");
  const xAt = t => { const i = Math.max(0, Math.min(path.length - 1, Math.round(t * TPS))); return path[i].x; };
  const out = []; let extraHeader = h => h, SKY = { 1000: { rgb: [12, 8, 30] } };
  let g = Math.max(100, ...SP.usage(level.objects).G) + 1;
  const take = n => { const a = g; g += n; return a; };
  // the parts' own sky colours (splice turned B's and C's headers into colour triggers at the seams): off, one arcade sky
  const SKYCH = new Set(["1000", "1001", "1002", "1009", "1013", "1014"]);
  let objects = level.objects.filter(q => !(q.id === 899 && q.props && SKYCH.has(String(q.props[23]))));
  // 1. zoom out as the lift starts, and the view held at CAM_Y: a chain of static cameras (1914) on hidden aims, one a second,
  //    each easing linearly to where the view centre should be a second later (the first one eases in with the zoom)
  const MACH = take(1), tLift = lt(PLAN.rampAt - 1), tEnd = path.length / TPS;
  out.push(K.alpha(-200, MACH, 0, 0));
  out.push(K.zoom(xAt(tLift), ZOOM, 2.2)); out[out.length - 1].props[30] = "1";
  const aimG0 = take(Math.ceil(tEnd - tLift) + 4);
  let n = 0;
  for (let t = tLift; t < tEnd; t += n ? 1 : 2.2, n++) {
    const dur = n ? 1 : 2.2, ag = aimG0 + n;
    out.push(K.obj(211, xAt(t + dur) + AHEAD, CAM_Y, { groups: [MACH, ag], props: { 135: "1" } }));
    out.push(K.trig(1914, xAt(t), { 71: String(ag), 10: String(dur), 30: n ? "0" : "1", 85: "2" }));
  }
  report.cameras = n;
  // machinery: autobeat's reset walls (portal columns: more than 3 portals in one column) faded out with the aims
  // (clusters: portals within 60 units of the next one in x; a cluster of more than 3 is a wall, not gameplay)
  const ports = objects.filter(q => ["mode", "speed", "gravity", "size", "dual"].includes(GD.objInfo(q.id).kind)).sort((a, b) => a.x - b.x);
  const clusters = []; for (const q of ports) { const c = clusters[clusters.length - 1]; if (c && q.x - c[c.length - 1].x <= 60) c.push(q); else clusters.push([q]); }
  let hid = 0; for (const list of clusters) if (list.length > 3) for (const q of list) { q.props = Object.assign({}, q.props, { 57: [q.props && q.props[57], MACH].filter(Boolean).join(".") }); hid++; }
  report.hiddenPortals = hid;
  // 2. the ground hidden while part B plays up on its lane (the pong screen rises where it was), back for part C
  //    (v6: never back: the structure pass lays our own floor over the whole level, bgseam GROUND)
  out.push(K.trig(2899, xAt(lt(PLAN.pongIn - 2)), { 161: "1" }));
  // 3. pong under the lane, tetris over the ground lane
  const beat = b => lt(b);
  const pg = FX.pong({ xAt, beat, cx: AHEAD, cy: (LANE - 30) / 2 - 10, w: 30 * 26, h: LANE - 70, from: PLAN.pongIn, play: PLAN.pongPlay, out: PLAN.pongOut, gone: PLAN.pongGone,
    word: "BORING", names: ["MESSI", "RONALDO"], G0: take(60),   // v8 (Evgeni 2026-11-30: "i want to trigger people lol") seed: 5, rgb: { L: PONG_L, R: PONG_R },
    ch: { glass: CH.glass, frame: CH.frame, glow: CH.glow, ink: CH.ink, word: CH.word, dim: CH.dim, inkL: CH.inkL, inkR: CH.inkR, ball: CH.ball } });
  out.push(...pg.objects);
  // the pong glass drifts through dark arcade tints, one every 8 beats (navy, violet, teal, wine)
  const TINTS = [[8, 10, 22], [22, 8, 34], [4, 24, 30], [30, 6, 20]];
  for (let b = PLAN.pongIn + 8, i = 1; b < PLAN.pongOut; b += 8, i++) out.push(K.colour(xAt(lt(b)), CH.glass, TINTS[i % TINTS.length], G.P * 4));
  // the auto's own moves (take-offs, gravity flips, mode changes) for the tetris score's +200 each (Evgeni 2026-11-30, v9)
  const jumps = []; for (let i = 1; i < path.length; i++) { const a = path[i - 1], q = path[i];
    if (q.vy - a.vy > 3 || a.grav !== q.grav || a.mode !== q.mode) { const t = i / TPS; if (!jumps.length || t - jumps[jumps.length - 1] > 0.12) jumps.push(t); } }
  const tt = FX.tetris({ xAt, beat, cx: AHEAD + 160, cy: CAM_Y + 165, from: PLAN.tetIn, play: PLAN.tetIn + 4, done: PLAN.tetDone, gone: PLAN.tetGone, G0: take(800), seed: 3, perfect: 2, bangAt: PLAN.tetBang,   // ends on a 4-line clear, the well empty, on the song's entry at beat 228 (Evgeni 2026-11-30)
   
    cols: 10, rows: 8, text: ["THIS AUTO IS", "STILL GOING?"], textAt: PLAN.tetPlay, textX: -30 * 5 - 190, textScale: 0.9,
    score: { to: 9999999, x: -30 * 5 - 190, y: -60, jumps, per: 200 },   // v8: a score that runs up and up as the board goes (Evgeni 2026-11-30)
    ch: { glass: CH.glass2, frame: CH.frame2, glow: CH.glow2, word: CH.word2, dim: CH.dim2, piece: PIECE, pieceHi: PIECE_HI } });
  out.push(...tt.objects);
  report.tetris = { pieces: tt.placed, lines: tt.plan.moves.filter(m => m.clear.length).length, bang: tt.bang && +tt.bang.toFixed(2), empty: tt.empty, down: +tt.down.toFixed(2), first: +tt.first.toFixed(2), slow: +tt.slow.toFixed(2) };
  // 3b. the words at the start (Evgeni 2026-11-30: "there is still no auto sign in the start", then 'A text in the start after
  //     the auto sign when the gameplay starts a bit "Another auto? This has to be good..."'): two designed signs
  //     (tools/levelsigns.js), hung over the lane in the arcade's neon -- AUTO as the auto begins, the doubt a bar later
  const SGN = require("./levelsigns.js"), FXE = require("./effects.js");
  const sk = SGN.kit({ g0: take(12), ch0: 740, palette: { plate: [10, 6, 26], frame: [90, 230, 255], text: [255, 225, 90], glow: [60, 160, 255], chain: [60, 50, 90] } });
  const sctx = FXE.context({ path });
  // where a sign of w x h fits in the view (zoom 1 here: the view's top ~ 290 over the ground): the earliest beat from `b`
  // with open air at a y between 150 and 250 over the sign's whole stay (from 1.5 s before to `hold` after)
  const solid = objects.filter(q => ["solid", "hazard", "slope"].includes((GD.objInfo(q.id) || {}).kind));
  const fits = (b, w, h, hold, yLo = 150, yHi = 250) => {
    const xa = xAt(lt(b) - 1.5) - w / 2 - 30, xb = xAt(lt(b) + hold) + w / 2 + 30, x = xAt(lt(b));
    for (let y = yLo + h / 2; y <= yHi; y += 10) {
      if (solid.some(q => Math.abs(q.x - x) < w / 2 + 40 && Math.abs(q.y - y) < h / 2 + 35)) continue;
      // the player stays well under it while it shows
      let ok = true; for (let t = lt(b) - 1.5; t < lt(b) + hold && ok; t += 0.05) { const i = Math.max(0, Math.round(t * TPS)); if (i < path.length && Math.abs(path[i].x - x) < w / 2 + 60 && path[i].y > y - h / 2 - 50) ok = false; }
      if (ok) return y;
    }
    return null; };
  const place = (b0, b1, w, h, hold, yLo, yHi) => { for (let b = b0; b <= b1; b += 0.5) { const y = fits(b, w, h, hold, yLo, yHi); if (y != null) return { b, y }; } return { b: b0, y: null }; };
  const RH = (t, u) => sk.readHold(t, u);   // a sign stays long enough to read (levelsigns.js readHold), riding with the camera
  const BX = (t, u, z) => { const q = sk.signBox(t, u, { zoom: z }); return [q.w, q.h]; };
  const SUBA = "stick till the end ;)";   // Evgeni 2026-11-30 (v7.2): 'in the auto sign "stick till end the end <winky face>"'
  const sA = place(PLAN.aFrom + 1, PLAN.aFrom + 8, ...BX("AUTO", SUBA), RH("AUTO", SUBA));
  const sB = place(Math.max(PLAN.aFrom + 10, sA.b + 6), PLAN.aFrom + 22, ...BX("ANOTHER AUTO?", "this has to be good..."), RH("ANOTHER AUTO?", "this has to be good..."), 140, 270);
  out.push(...sk.sign(sctx, { t: lt(sA.b), y: sA.y ?? undefined, text: "AUTO", sub: SUBA, style: "hang", objects }));
  out.push(...sk.sign(sctx, { t: lt(sB.b), y: sB.y ?? undefined, text: "ANOTHER AUTO?", sub: "this has to be good...", style: "hang", objects }));
  // (Evgeni 2026-11-30, v2 in GD: 'before the last part, lets do another sign "ok ok i am done soon"'): in the break before
  // the last drop, down on the ground lane under the tetris well (zoom 0.5: the view's top ~ 600 over the ground)
  const sC = place(PLAN.doneSign, PLAN.doneSign + 4, ...BX("OK OK", "i am done soon", ZOOM), RH("OK OK", "i am done soon"), 150, 460);
  out.push(...sk.sign(sctx, { t: lt(sC.b), y: sC.y ?? undefined, text: "OK OK", sub: "i am done soon", zoom: ZOOM, style: "hang", objects }));
  report.signs = { auto: sA, another: sB, done: sC };
  // 3c. the blocks with the song, getting wilder (Evgeni 2026-11-30: v1 "i want some effects on the blocks with the song,
  //     something more dynamic"; v2 "some more color changes through the level, on the blocks. i want effects to go more and
  //     more extreme into the level (as if we are trying not to make this boring)" -- "do max intense on that stretch with
  //     the effects we have (no flashes)"). One intensity I per stretch of the song (0.2 at the start .. 1 on the last drop)
  //     sets everything: the rims pulse on every beat (I >= 0.5 on the half beats too), the glow on every bar .. every beat,
  //     the block body changes colour every 16 beats .. every beat, small shakes, zoom punches and camera sways from I 0.7.
  //     White flashes only on the song's cuts before the last stretch; the last stretch has no flash at all (colours only).
  const ROLE = r => ["base", "deep", "inner", "line", "inline", "glow", "hi", "shadow", "detail", "core"].indexOf(r);
  const PAL0 = [912, 922];   // structdeco's palette channels: look 0 + 2 (void, shared), look 1 (ice)
  const parts = [{ b0: PLAN.aFrom, b1: PLAN.rampAt, ch0: PAL0[0], acc: [255, 150, 255] }, { b0: PLAN.bFrom, b1: PLAN.land, ch0: PAL0[1], acc: [150, 255, 255] },
    { b0: PLAN.land, b1: PLAN.end, ch0: PAL0[0], acc: [255, 210, 120] }];
  const CUTS = [114, 128, 160, 176, 196, 228];   // the song's cuts in beats (tools/sections.js 657019) and the story's
  const STEPS = [[PLAN.aFrom, 0.2], [PLAN.bFrom, 0.35], [128, 0.5], [160, 0.6], [PLAN.land, 0.65], [196, 0.75], [228, 0.6], [PLAN.finale, 1]];
  const I = b => { let v = 0; for (const [b0, i] of STEPS) if (b >= b0) v = i; return v; };
  // block body colours: dark tints in the arcade's neon hues, darker while calm, deeper and more saturated as I grows
  const HUES = [275, 200, 320, 165, 250, 20, 300, 185];
  const body = (k, i) => FXE.palette ? hsvC(HUES[k % HUES.length], 0.55 + 0.4 * i, 0.16 + 0.22 * i) : null;
  function hsvC(h, s0, v) { const c = v * s0, x = c * (1 - Math.abs((h / 60) % 2 - 1)), m = v - c; const [r, g2, b2] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x]; return [r, g2, b2].map(q => Math.round((q + m) * 255)); }
  const accOf = (k, i) => hsvC(HUES[(k + 3) % HUES.length], 0.35 + 0.4 * i, 1);
  let pulses = 0, recolours = 0, camFx = 0, k = 0, sway = 1;
  for (const pt of parts) for (let b = pt.b0; b < pt.b1; b++) {
    const x = xAt(lt(b)), i = I(b), bar = (b - PLAN.aFrom) % 4 === 0, cut = CUTS.includes(b), fin = b >= PLAN.finale;
    const every = i >= 1 ? 1 : i >= 0.75 ? 2 : i >= 0.6 ? 4 : i >= 0.35 ? 8 : 16;
    if ((b - pt.b0) % every === 0) { k++; const tc = G.P * Math.min(every, 4) * 0.5;
      out.push(K.colour(x, pt.ch0 + ROLE("base"), body(k, i), tc), K.colour(x, pt.ch0 + ROLE("deep"), body(k, i).map(v => Math.round(v * 0.6)), tc)); recolours++; }
    const acc = i >= 0.5 ? accOf(k, i) : pt.acc;
    if (cut && !fin) { for (const r of ["line", "glow", "inner", "core", "hi"]) out.push(K.pulse(x, pt.ch0 + ROLE(r), [255, 255, 255], 0, 0.08, 0.9)); pulses++; continue; }
    out.push(K.pulse(x, pt.ch0 + ROLE("line"), acc, 0, 0.04, G.P * 0.6)); pulses++;
    if (i >= 0.5) { out.push(K.pulse(xAt(lt(b + 0.5)), pt.ch0 + ROLE("inline"), acc, 0, 0.03, G.P * 0.4)); pulses++; }
    const gEvery = i >= 0.9 ? 1 : i >= 0.6 ? 2 : 4;
    if ((b - PLAN.aFrom) % gEvery === 0) { out.push(K.pulse(x, pt.ch0 + ROLE("glow"), acc, fin ? 0.06 : 0, 0.06, G.P * Math.min(gEvery, 3) * 0.6)); pulses++; }
    if (fin) { out.push(K.pulse(x, pt.ch0 + ROLE("inner"), accOf(k + 2, i), 0.05, 0.05, G.P * 0.7)); pulses++; }
    // the camera joins in (after the zoom-out; GD only: the viewer draws no shake / rotate)
    if (lt(b) > tLift + 2.5 && i >= 0.7) {
      if (bar || (fin && b % 2 === 0)) { out.push(FXE.T.shake(x, fin ? 1.5 : 1, 0.15)); camFx++; }
      if (bar && i >= 0.75) { out.push(FXE.T.zoomE(x, ZOOM * (fin ? 1.08 : 1.05), 0.06, 0), FXE.T.zoomE(xAt(lt(b) + 0.08), ZOOM, G.P * 1.6, 13)); camFx += 2; }
      if (fin && bar) { sway = -sway; out.push(FXE.T.camRotate(x, 3 * sway, G.P * 4, { ease: 13 })); camFx++; }
    }
  }
  if (camFx) out.push(FXE.T.camRotate(xAt(lt(PLAN.end)), 0, 0.6, { ease: 13 }));
  report.recolours = recolours; report.camFx = camFx;
  // 3d. the troll (Evgeni 2026-11-30, after dying at 97% of v2 in GD: "can we do something like actually? looks like we die
  //     into a spike? but we dont? with the death effet"): near 97% the player runs into a spike, the death burst, gone ...
  //     and it is back 0.8 s later and plays on (effects.js fakeDeath; the spike is deco). On a tick where it runs on the ground.
  const fctx = FXE.context({ path, group0: take(40), ch0: 760 });
  let tf = null; for (let d = 0; d < 3 * TPS && tf == null; d += 1) for (const sgn of [1, -1]) { const t = lt(PLAN.troll) + sgn * d / TPS, i0 = Math.round(t * TPS);
    const pq = path[i0]; if (!pq || !pq.grounded) continue;
    // running on a surface (floor, or a ceiling upside down) for 0.1 s before and after, and nothing solid where the spike stands
    let ok = true; for (let j = i0 - 24; j <= i0 + 24 && ok; j++) if (!path[j] || !path[j].grounded || path[j].grav !== pq.grav) ok = false;
    if (ok && !solid.some(q => Math.abs(q.x - (pq.x + 14)) < 30 && Math.abs(q.y - pq.y) < 25)) { tf = t; break; } }
  if (tf != null) { out.push(...FXE.fakeDeath(fctx, { t: tf, back: 0.8, flip: path[Math.round(tf * TPS)].grav < 0 }), ...fctx.prelude()); report.troll = { t: +tf.toFixed(2), pct: +(100 * tf / (path.length / TPS)).toFixed(1) }; }
  else report.troll = null;
  report.blockPulses = pulses;
  extraHeader = fctx.header;
  // 3e. the last drop lit up (Evgeni 2026-11-30, v3 in GD: "its still a bit dim in the end i wonder what could do to lively it
  //     up in our tools"; tools/endbright.py measured the last 15% at 76% of the level's light and half its bright pixels).
  //     Options, each tried in render (opt.finale = a list; default the pick, see AUTO.md "v4"):
  //       sky    the background and ground climb to vivid hues, a new one every bar, swelling on every beat (colour, no flash)
  //       blocks the block bodies and their light roles held bright for the drop
  //       ring   a light ring round the player, swelling on the beats
  //       trail  glow dots along the path, lit as the player passes
  //       lines  light streaks on the beats around the player
  const FIN = opt.finale || ["sky", "blocks", "pump", "ground", "trail"];
  if (FIN.length) {
    const t0 = lt(PLAN.finale), t1 = lt(PLAN.end) - 0.2, zf = 1 / ZOOM;
    const ectx = FXE.context({ path, group0: take(400), ch0: 780, grid: { t0: lt(0), period: G.P }, hue: 285 });
    const BH = [285, 200, 330, 170, 255, 15];
    if (FIN.includes("sky")) {
      let k = 0;
      for (let b = PLAN.finale; b < PLAN.end; b += 4, k++) { const h = BH[k % BH.length], x = xAt(lt(b));
        out.push(K.colour(x, 1000, hsvC(h, 0.75, 0.42), G.P * 0.5), K.colour(x, 1001, hsvC((h + 30) % 360, 0.8, 0.3), G.P * 0.5),
          K.colour(x, 1013, hsvC(h, 0.7, 0.5), G.P * 0.5), K.colour(x, 1014, hsvC(h, 0.7, 0.3), G.P * 0.5));
        for (let j = 1; j < 4; j++) { const xb = xAt(lt(b + j)); out.push(K.colour(xb, 1000, hsvC(h, 0.6, 0.6), G.P * 0.12), K.colour(xAt(lt(b + j) + G.P * 0.15), 1000, hsvC(h, 0.75, 0.42), G.P * 0.7)); } }
    }
    if (FIN.includes("blocks")) { const x = xAt(t0);
      for (const [r, v] of [["line", 1], ["glow", 1], ["hi", 1], ["inner", 0.85], ["core", 0.85]]) out.push(K.colour(x, PAL0[0] + ROLE(r), hsvC(BH[1], 0.35, v), G.P)); }
    // the pumping circle from the tetris on (Evgeni 2026-11-30: 'some "pumping circle" on our icon like in those electronic
    // videos. when the tetris starts maybe'); sized for zoom 0.5, punching harder in the last drop
    if (FIN.includes("pump")) { const tp = lt(PLAN.tetIn);
      out.push(...FXE.pump(ectx, { t0: tp, t1: t0, r: 26 * zf, k: 1.2, kBar: 1.35 }), ...FXE.pump(ectx, { t0, t1, r: 26 * zf, k: 1.3, kBar: 1.55, rgb: [255, 150, 60] })); }
    if (FIN.includes("ring")) out.push(...FXE.ring(ectx, { t0, t1, r: 45 * zf, swell: 1.2, spin: 60, rgb: [255, 140, 255] }));
    // the ground on the beat (v3: "the ground effects are also very minor, cant tell if its because color or actually nothing
    // happens there"): the ground, its second colour and the line pulse toward the drop's hue on every beat from the tetris on,
    // harder as the intensity grows, and the floor's block bodies thump with them
    if (FIN.includes("ground")) for (let b = PLAN.tetIn; b < PLAN.end; b++) { const x = xAt(lt(b)), i = I(b), hue = BH[Math.floor((b - PLAN.tetIn) / 4) % BH.length];
      // v4 measured: 0.35-0.7 value moved the floor's light only ~60 -> 100 ("cant tell if ... anything happens there"), so the
      // floor now flashes to a bright tint of the hue on every beat and nearly white on each bar
      const bar = (b - PLAN.tetIn) % 4 === 0, a = 0.35 + 0.5 * i, ln = hsvC(hue, bar ? 0.15 : 0.4, 1), gr = hsvC(hue, bar ? 0.35 : 0.7, bar ? 1 : 0.65 + 0.3 * i);
      out.push(K.pulse(x, 1001, gr, 0, 0.05, G.P * 0.75), K.pulse(x, 1009, gr, 0, 0.05, G.P * 0.75), K.pulse(x, 1002, ln, 0, 0.06, G.P * 0.8));
      out.push(K.pulse(x, PAL0[0] + ROLE("base"), hsvC(hue, 0.7, a), 0, 0.04, G.P * 0.6)); }
    if (FIN.includes("trail")) out.push(...FXE.pathGlow(ectx, { t0, t1, every: 16, rgb: [120, 230, 255], linger: 1.2 }));
    if (FIN.includes("lines")) out.push(...FXE.hitLines(ectx, { t0, t1, minS: 0, len: 9 }));
    out.push(...ectx.prelude()); const eh = extraHeader; extraHeader = h => ectx.header(eh(h));
    report.finale = FIN;
  }
  // 3f. computed panels (tools/gridfx.js; Evgeni 2026-11-30: "game of life is crazy i like it", "Live equalizer - at some
  //     parts", "Waveform - at some parts", "Snake that plays itself and eats dots on the beat"). Where there is room: part A's
  //     sky becomes a dim Game of Life behind the play (zoom 1, the auto climbs to y 255, so it lives BEHIND, not in a screen);
  //     the finale gets the snake on the left and the stems' equalizer on the right where the tetris was (the auto stays under
  //     y 285 there), and the song's waveform along the floor behind the player.
  const GF = opt.grid || ["life", "snake", "eq", "wave"], GX = require("./gridfx.js"), gnotes = require("../knowledge/song_notes/custom_657019.json");
  const gdefs = {}; let gch = 850;   // 850-909: under the structure palettes (912+), over the effects context (780+)
  const gadd = (name, r) => { out.push(...r.objects); Object.assign(gdefs, r.defs); report.grid = Object.assign(report.grid || {}, { [name]: r.info }); };
  const impactsB = gnotes.impacts.map(i => i[1]);
  if (GF.includes("life")) { const g0 = take(400); gadd("life", GX.life({ xAt, beat, G0: g0, ch0: gch, cx: 90, cy: 190, cols: 22, rows: 12, cell: 30, gap: 8,
    inB: PLAN.aFrom + 10, outB: PLAN.rampAt - 4, pokes: impactsB, bare: true, enter: "fade", z: "B4", bright: 0.22, ember: 0.35, seed: 2, hue: 265 })); gch += 20; }   // dim and small: it must never read as blocks
  // the last bars: the Game of Life sky comes back behind the finale and plays on past the end (rules.js "ending" flagged the
  // last 2 s nearly empty once the panels had left)
  if (GF.includes("life")) { const g0 = take(720); gadd("lifeEnd", GX.life({ xAt, beat, G0: g0, ch0: gch, cx: AHEAD, cy: CAM_Y + 20, cols: 34, rows: 20, cell: 36, gap: 6, density: 0.5,
    inB: PLAN.end - 14, enterB: 6, outB: PLAN.end + 8, pokes: impactsB, bare: true, enter: "fade", z: "B4", bright: 0.3, ember: 0.35, board: 0.14, stay: true, seed: 7, hue: 170 })); gch += 20; }
  if (GF.includes("snake")) { const g0 = take(260); gadd("snake", GX.snake({ xAt, beat, G0: g0, ch0: gch, cx: AHEAD - 250, cy: CAM_Y + 175, cols: 14, rows: 8, cell: 26,
    inB: PLAN.tetGone + 2, outB: PLAN.end + 3, stay: true, seed: 3, hue: 95 })); gch += 20; }   // stays to the end: the last scene keeps going (rules.js "ending")
  if (GF.includes("eq")) { const g0 = take(260); gadd("eq", GX.equalizer({ xAt, beat, G0: g0, ch0: gch, cx: AHEAD + 230, cy: CAM_Y + 170, cell: 20, segs: 10,
    inB: PLAN.tetGone + 2, outB: PLAN.end - 12, notes: gnotes, offset: OFFSET, hue: 320 })); gch += 20; }   // gone before the signature takes the top right
  if (GF.includes("wave")) { const g0 = take(2);
    const wv = GX.waveform({ xAt, G0: g0, ch0: gch, t0: lt(PLAN.finale), t1: path.length / TPS - 0.3, cy: 80, h: 90, dx: 14, notes: gnotes, offset: OFFSET, rgb: [60, 140, 200] });
    gadd("wave", wv); for (let b = PLAN.finale; b < PLAN.end; b++) out.push(K.pulse(xAt(lt(b)), gch, [255, 255, 255], 0, 0.04, G.P * 0.6)); gch += 4; }
  // 4. the quiet signature, in the held view's top right, riding with the camera's x
  const sg = require("./signature.js");
  const endX = Math.max(...objects.filter(q => GD.objInfo(q.id).kind !== "trigger").map(q => q.x));
  const tOfX = x => { let i = path.findIndex(s => s.x >= x); if (i < 0) i = path.length - 1; return i / TPS; };
  const so = sg.overlay({ endX, xOfT: xAt, tOfX, secs: 5, cam: CAM_Y + 320 - 227, dx: AHEAD + VIEW_W / 2 - 300, scale: 1.8, group0: take(10) });
  for (const q of so) if (q.id === 901) { delete q.props[142]; delete q.props[144]; }
  out.push(...so);
  // 5. the deco: the structure pass (tools/structdeco.js) with one look per part -- violet neon for the normal auto, the pong
  //    screen's cyan up on the lane, the tetris well's magenta-violet down on the ground -- and a dark arcade sky
  const SDC = require("./structdeco.js"), col = t => Math.floor(xAt(t) / B);
  const looks = [{ from: 0, design: "corner brackets", pal: "void", effects: ["bevel"] },
    { from: col(lt(PLAN.rampAt - 2)), design: "nested frames", pal: "ice", effects: ["bevel"] },
    { from: col(lt(PLAN.land - 1)), design: "corner brackets", pal: "void", effects: ["bevel"] }];
  const dressed = SDC.pass({ header: level.header, objects }, [], { sections: looks, holders: "rope", interior: true, floor: true }, {});   // floor: our own floor over GD's ground (bgseam GROUND)
  report.deco = dressed.notes.slice(0, 3);
  // the games' halves stay clear: no holder or deco reaching down into the pong screen or up into the tetris well
  const xB0 = Math.max(xAt(lt(PLAN.pongIn - 2)), report.ramp.x + LANE + 15),   // past the ramp: its fill is dressed like every block (Evgeni 2026-11-30: "the blocks dont have texture" on the cliff)
    xB1 = xAt(lt(PLAN.land - 2)), xC0 = xAt(lt(PLAN.land - 1));
  const clear = dressed.objects.filter(q => GD.objInfo(q.id).kind === "trigger" || !((q.x > xB0 && q.x < xB1 && q.y < LANE - 35) || (q.x > xC0 && q.y > CAM_Y - 10)));
  report.decoClipped = dressed.objects.length - clear.length;
  out.push(...clear);
  SKY = { 1000: { rgb: [12, 8, 30] }, 1001: { rgb: [8, 6, 20] }, 1002: { rgb: [170, 120, 255] }, 1009: { rgb: [4, 2, 12] }, 1013: { rgb: [18, 12, 40] }, 1014: { rgb: [10, 6, 24] } };
  // colours
  const defs = {}; for (const [ch, c] of Object.entries(COLS)) defs[ch] = { rgb: c.slice(0, 3), blend: !!c[3], opacity: c[4] ?? 1 };
  Object.assign(defs, gdefs);
  const header = extraHeader(sk.header(K.channels(K.channels(sg.header(dressed.header, {}), SKY), defs)));
  return { header, objects: objects.concat(out) };
}

if (require.main === module) {
  const a = process.argv.slice(2), opt = k => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : null; };
  const t0 = Date.now();
  const r = build({ stage: opt("--stage") || "all", finale: opt("--finale") != null ? opt("--finale").split(",").filter(Boolean) : undefined, grid: opt("--grid") != null ? opt("--grid").split(",").filter(Boolean) : undefined, seeds: opt("--seeds") ? opt("--seeds").split(",").map(Number) : undefined });
  const out = path.resolve(opt("--out") || path.join(ROOT, "levels", "gdlm_93_highscore_auto.gdlvl"));
  const rec = r.rec; GD.setField(rec, "k2", "s", "BoringAuto GDWB");   // the upload name (release catalogue, 2026-11-29)
  // GD's Obj (1004) is white unless set: plain blocks / spike rims showed white through the neon look (basecolour.js, 2026-12-01);
  // arcade.js writes without make.js, so it sets Obj itself
  const bc = require("./basecolour.js").fix(r.level, { obj: "auto" }); if (bc.obj) console.log("Obj ->", bc.obj.join(","));
  writeGdlvl(out, rec, r.level);
  console.log(JSON.stringify(r.report, null, 1));
  console.log(`${r.report.final.dead ? "DIES: " + r.report.final.why : "CLEARS with no press"} -> ${path.relative(ROOT, out)} (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
}
module.exports = { build, PLAN, tb, lt, LANE, OFFSET };
