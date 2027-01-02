// require("./smoothship.js").make(o, X) -- GEN.smoothship in tools/sectiongen.js: a SHIP section in a smooth curved corridor
// of one steady height that follows the flight up and down, with gates (pinches) carrying the planned gravity / speed portals.
//   node tools/smoothship.js sweep [--seeds 1-4] [--cols 60] [--tiers easy,normal,hard,insane,extreme]
//
// Evgeni 2026-12-12, on the smooth swing page: "very consistent corridors with the same heights or close ... some more up
// down play in the ship ... some more releases and more holds in the ship sometimes, if the space is limited then we can
// zoom out a bit and give more manouvering".
//
// THE FLIGHT, FIRST, IN THE REAL PHYSICS: a target line of LEGS -- climbs and dives of 1.5-6 rows at a tier's slope (a long
// hold or a long release each), and now and then a level leg (short taps) -- the ship flown tick by tick along it: hold while
// the line ahead is above, let go while it is below, never switching sooner than a dwell (so a climb is one hold, a dive one
// release). Each gate stands on a level leg; its portal goes where the flight crosses the gate's column (the world rebuilt
// with it and the flight replayed up to there). Gravity portals swap what a hold does; the target line doesn't care.
// ZOOM: when the legs want more rows than the 10-row ship band holds, the piece zooms out (1913, 0.75-0.95) a column and a
// half before its ship portal, with a camera offset of 0 at the same x (tools/zoomcentre.js leaves a hand-made pair alone),
// so GD's band -- set at the portal, at the zoom's target -- is 10 / z rows tall, grown about its centre (2026-12-21 probe run) (lib/physics.js offsetBand; knowledge/camera_gd.md); back to 1
// at the piece's end, by a zoom with NO offset beside it: an offset takes the band again at 10 rows, which threw a ship flying high in the
// taller band 1.5 rows down in one tick, one piece in twelve (2026-12-24; a zoom alone leaves the band as it is).
// THE WALLS: tools/smoothfly.js curvedWalls, consistent: a centre line (the path's middle smoothed over ~0.8 column, so the
// corridor follows each leg) with the walls one fixed gap apart; drawn as flat deco, hidden saws as the hitbox.
"use strict";
const fail = n => { if (process.env.SMOOTHDBG) console.error("smoothship: fail", n); return null; };
const BAND = 10;
// THE CORRIDOR IS AS WIDE AS THE TIER (g181, Hellgate 1:34 v14 2026-12-19: every smooth ship asked Normal solved Insane, its
// corridor ~3.5 rows where tools/corridorroom.js ROOM wants 5 at normal): the walls stand at least the tier's open rows apart,
// read off ROOM.ship at the tier's d (sectiongen TIERS), so the piece is built to its tier, not rerolled into it
// AIR PAST WHAT THE FLIGHT NEEDS (g204, Evgeni 2026-12-21 on Hellgate 1:34 v24: "maybe the ship is slightly hard"): the walls fit the
// planned flight with its slack, so the tier's rows alone changed nothing (the fit was already as wide): easy gets one row more
// than the flight needs, normal half a row, hard and up none (o.air = rows, to choose)
const airRows = d => { const T = require("./sectiongen.js").TIERS, u = (T.hard - d) / Math.max(1e-6, T.hard - T.easy); return Math.max(0, Math.min(1, u)); };
const roomRows = d => { const T = require("./sectiongen.js").TIERS, R = require("./corridorroom.js").ROOM.ship, k = Object.keys(T).sort((a, b) => T[a] - T[b]);
  if (d <= T[k[0]]) return R[k[0]]; for (let i = 1; i < k.length; i++) if (d <= T[k[i]]) { const u = (d - T[k[i - 1]]) / (T[k[i]] - T[k[i - 1]]); return R[k[i - 1]] + (R[k[i]] - R[k[i - 1]]) * u; }
  return R[k[k.length - 1]]; };

function make(o, X) {
  const { ctx, clamp, GD, SJ, PR, grid } = X; if (!GD || !SJ || !PR) return fail(1);
  const C = ctx(Object.assign({ cols: 60 }, o), BAND), { R, d, mix, W, entry } = C;
  const m = Math.round(mix(26, 12)), gm = Math.round(mix(20, 9));
  // how much up and down: the legs' span in rows, and the zoom that makes room for it
  // PHRASES (tools/flyphrases.js, 2026-12-23; o.phrases: 0 = one kind of flight all along, as before; Evgeni: "the ship looks a bit too open at
  // many times ... lacking some variety", "more holds/releases in ship/wave"): "roll" = long climbs and dives, the corridor snaking
  // tight round them; "spires" = a quick zigzag in a wide corridor, over and under a structure at every turn; "windows" = level runs at
  // changing heights, each through a gap between a structure below and one above; "tunnel" = short taps in a narrow, near level tube
  const phr = (o.phrases ?? 1) && W >= 24;
  const span = (phr ? Math.max(5, mix(4.5, 6.5)) : mix(3.5, 6.5)) + R() * 1.5, gapR = (30 + 2 * m) / 30 + 0.6;
  const z = o.zoom ?? clamp(Math.floor(20 * BAND / Math.max(BAND, span + gapR + 2.2)) / 20, 0.75, 1);
  // the entry floor: an asked entry up to row 10 (Hellgate v13 g177: clamped to 2-4, the ship came in under its roof when the
  // cube before it left at rows 6-10, and a held press died 0.17 s in); unasked, 0-4 as before
  const e = entry(1, o.entry != null ? 10 : 4), bandLo = Math.max(0, Math.floor(((e + 1) * 30 + 15 - 150) / 30)), H = bandLo + Math.ceil(BAND / z) + 1;
  // ---- the gates (as tools/smoothfly.js): kinds by tier, the last one putting gravity / speed back
  const DASHES = +(o.dashes ?? (d >= 0.5 ? 1.2 : 0)), FP = require("./flyphrases.js"), PH = phr ? FP.cut(R, W, [{ k: "roll", w: [16, 24], odds: 1.1 }, { k: "spires", w: [16, 24], odds: 1.4 }, { k: "windows", w: [15, 23], odds: 1.1, first: false }, { k: "tunnel", w: [9, 13], odds: 0.9, first: false }, ...(DASHES ? [{ k: "dash", w: [10, 13], odds: DASHES, first: false }] : [])], { again: o.repeat ?? 0.7 }) : null;
  // "dash" (2027-01-02, Evgeni on the new Hellgate: "you basically just fly in the middle and click a bit"; "I like those transitioning orbs ... dashes, inside the flying,
  // jumping into them"): a dash orb hangs on the flight, the button held on it carries the ship straight, mostly aslant to the other side of the band, down a narrow straight shaft
  const orbs = [];
  const gates = []; if (PH && !o.gateKinds) { const at = PH.slice(1).filter(p => p.k !== "dash").map(p => p.a).filter(c => c > 12 && c < W - 9), u = R();
    // A CHANGE THAT LASTS (Evgeni 2026-12-23 on the full Hellgate: "moving back and forth, gravity portals are just really annoying. The
    // switch up between speeds and mini ... is too short ... we don't have to make every gameplay like 2 clicks and then switch"): small
    // or fast from one phrase's start to another's end, 2.4 s at least, usually over two or three phrases, one such stretch per ~65 columns
    // with at least a phrase of the plain ship between two; upside down only when asked for (o.gravGates, o.gateKinds). A slower
    // stretch is a wait, so the speed goes up. (Before: a pair of gates round every other phrase, 1.5-2 s each, a third of them gravity)
    const cps = 1 / 30 * 311.58, S4 = ["0.5x", "1x", "2x", "3x"], RATE = { "0.5x": 0.807, "1x": 1, "2x": 1.243, "3x": 1.502 }, j0 = Math.max(0, S4.indexOf(o.speedName || "1x")), fast = S4[j0 + 1], KIND = ["mini"].concat(fast && o.speedGates !== 0 && o.speedGates !== false ? ["speed"] : [], o.gravGates ? ["grav"] : []);
    const most = Math.max(1, Math.round(W / 65)); let i = 0, last = null, done = 0;
    while (done < most && i < at.length - 1 && (done || W >= 100 || u < 0.85)) { const list = KIND.filter(k => k !== last || KIND.length === 1), k = R.pick(list), need = 2.4 * cps * RATE[k === "speed" ? fast : S4[j0]];
      if (done === 0 && at.length > 3 && R() < 0.5) i++;
      let j = i + 1; while (j < at.length && at[j] - at[i] < need) j++; if (j >= at.length) break;   // (nothing long enough left: the ship stays as it is)
      if (k === "grav") gates.push({ c: at[i], k, fixed: 1 }, { c: at[j], k, fixed: 1 });
      else gates.push({ c: at[i], k: "speed", speed: k === "speed" ? fast : null, ch: k === "mini" ? "I" : null, fixed: 1 }, { c: at[j], k: "speed", speed: k === "speed" ? S4[j0] : null, ch: k === "mini" ? "S" : null, fixed: 1 });
      last = k; done++; i = j + 1; } }
  else { const n = W < 20 ? 0 : W < 40 ? 1 : Math.max(2, Math.round((W - 12) / R.int(22, 30))), sp = (W - 14) / Math.max(1, n);
    for (let i = 0; i < n; i++) gates.push({ c: Math.round(8 + sp * (i + 0.5) + (R() - 0.5) * sp * 0.3) }); }
  const base = o.speedName || "1x", SP = ["0.5x", "1x", "2x", "3x"], LET = { "0.5x": "0", "1x": "1", "2x": "2", "3x": "3", "4x": "4" };
  let grav = 1, spd = base; const reach = d >= 0.7 && !phr ? 2 : 1, bi = SP.indexOf(base) < 0 ? 1 : SP.indexOf(base);
  gates.forEach((g, i) => { if (g.fixed) return; const last = i === gates.length - 1, want = o.gateKinds ? o.gateKinds[i % o.gateKinds.length] : g.want || null;
    let k = want || (last ? "none" : R() < mix(0.3, 0.1) ? "none" : R() < 0.55 ? "grav" : "speed");
    if (!last && i === gates.length - 2 && !want && k === "none") k = R() < 0.6 ? "grav" : "speed";
    if (k === "speed" && o.speedGates != null && !o.speedGates) k = "grav";   // one speed (tower floors: the floor's time is its song part)
    if (k === "grav") grav = -grav;
    else if (k === "speed") { spd = R.pick(SP.filter((s, j) => s !== spd && Math.abs(j - bi) <= reach)); g.speed = spd; }
    if (last) { const fg = grav !== 1, fs = spd !== base;
      if (fs) { g.speed = base; k = fg ? "both" : "speed"; } else k = fg ? "grav" : "none"; }
    g.k = k; if (g.ch) { g.k = "speed"; g.speed = null; } });
  const isl0 = o.islands ?? 1;   // with structures to fly round (below) the walls run calm and wide, and a gate that carries no portal is no pinch
  if (isl0 > 0) for (let i = gates.length - 1; i >= 0; i--) if (gates[i].k === "none") gates.splice(i, 1);
  // ---- the world: the entry floor, the gate portals so far, the zoom pair; o.runFloor / runMode / runRoof = the run-up the
  // level really has in front (typebuild runOn, g184: Hellgate v15's ship was planned from the ground run-up, came in off a
  // jump-in from a floor 5 rows up, and the level's solver patched 4 s of it with 0-tick taps)
  const header = GD.DEFAULT_HEADER.replace(/(^|,)kA4,\d+/, "$1kA4," + ({ "0.5x": 1, "1x": 0, "2x": 2, "3x": 3, "4x": 4 }[base] || 0));
  const portals = []; let zoomX = null;
  const zoomObjs = () => zoomX == null || z === 1 ? [] : [
    { id: 1913, x: zoomX, y: 15, rot: 0, props: { 371: String(z), 10: "0.4", 30: "2" } }, { id: 1916, x: zoomX, y: 45, rot: 0, props: { 29: "0", 10: "0.4", 30: "2" } },
    { id: 1913, x: (W - 1) * 30, y: 15, rot: 0, props: { 371: "1", 10: "0.4", 30: "2" } }];
  const world = (dr = 0) => { const G0 = grid(W, H); G0.box(0, 1, 0, e - 1 + dr); G0.put(W - 1, H - 1, LET[base]);
    for (const [c, r, ch] of portals) { if (ch === "G" || ch === "N") { for (let q = r - 1; q <= r + 1; q++) if (q >= 0 && q < H) G0.put(c, q, ch); } else G0.put(c, r, ch); }
    const zz = { map: G0.rows(), mode: "ship", presses: [], free: zoomObjs().concat(orbs) }; for (const kx of ["runFloor", "runMode", "runRoof", "runPost", "runShift"]) if (o[kx] != null) zz[kx] = o[kx]; const L = PR.level(zz, SJ); return { w: GD.makeWorld(L.objects, header), L }; };
  let Wd = world();
  // where the ship portal is (the zoom goes 1.5 columns before it)
  { const s = GD.startState(Wd.w); s.used = []; let k = 0; while (!s.dead && s.mode !== "ship" && k++ < 4000) GD.step(Wd.w, s, { press: false, held: false });
    if (s.mode !== "ship") return fail(2); zoomX = Math.round((s.x / 30 - Wd.L.x0 - 1.5) * 30); Wd = world(); }
  const s0 = GD.startState(Wd.w), s1 = GD.cloneState(s0); GD.step(Wd.w, s1, { press: false, held: false });
  const dx0 = s1.x - s0.x, T0 = Math.ceil((Wd.L.x0 * 30 - s0.x) / dx0 - 1e-9), colOf = s => s.x / 30 - Wd.L.x0;
  const held = [];   // per tick from T0
  const run = upTo => { let s = GD.startState(Wd.w); s.used = []; const P = [];
    while (!s.dead && !s.done && s.tick < upTo) { const t = s.tick - T0, h = t >= 0 && !!held[t], ph = t >= 1 && !!held[t - 1];
      GD.step(Wd.w, s, { press: h && !ph, held: h }); P.push({ x: s.x, y: s.y }); } return { s, P }; };
  let { s } = run(T0);
  if (s.mode !== "ship" || s.floorY == null) return fail(3);
  const bLo = s.floorY, bHi = s.ceilY, half = 15 + m + 8;   // the band GD gives (its zoom), the room the walls need round the path
  const yMin = bLo + half + 6, yMax = bHi - half - 6; if (yMax - yMin < 60) return fail(4);
  // ---- the target line: legs
  // o.legs: how steep, so how short, a leg is -- more holds and releases for the same height (Evgeni 2026-12-23: "more
  // holds/releases in ship/wave as we said"; 1 = before)
  // BY TIER (2026-12-24): the flight was the same at every tier, 1.0-1.5 presses a second from Easy to Insane, where the ships of newer popular
  // levels take 1.56 (knowledge/levels/play_flow.json). Shorter climbs and dives from Normal up, Easy as before
  // (tools/flybench.js on the beat, Hard: 1.04 -> 1.43 presses a second over 4.9 rows; real ships 4.5 rows. A steeper 1.3 halved the climbs.)
  const legsOf = o.legs ?? Math.min(2.8, 1.35 + 0.9 * Math.max(0, d));
  const pts = [[0, clamp(s.y, yMin, yMax)], [2, clamp(s.y, yMin, yMax)]];
  const gateNear = c => gates.some(g => c > g.c - 2.2 && c < g.c + 2.2);
  let c = 2, y = pts[1][1], dir = R() < 0.5 ? 1 : -1; const levels = [];   // levels: the middles of the windows' level runs
  if (PH) { let last = null; for (const p of PH) { p.shape = last = p.same != null ? PH[p.same].shape : FP.shapeFor(R, last, p.k === "windows" ? ["tower", "cap", "steps"] : null); p.win = { roll: +(o.snake ?? 0.7) || 1, spires: 6, windows: 3.2, tunnel: 1.6, dash: 1 }[p.k]; } }
  else while (c < W - 1) {
    if (gateNear(c + 0.5)) { const g = gates.find(q => c + 0.5 > q.c - 2.2 && c + 0.5 < q.c + 2.2); c = g.c + 2.2; pts.push([c, y]); continue; }
    if (R() < mix(0.25, 0.12)) { c += R.int(2, 4); pts.push([c, y]); continue; }   // a level leg: taps
    const lo = Math.max(yMin, y - span * 30), hi = Math.min(yMax, y + span * 30);
    const want = Math.max(1.5, R() * span) * 30 * dir; let ny = clamp(y + want, lo, hi);
    if (Math.abs(ny - y) < 45) { dir = -dir; ny = clamp(y + Math.max(1.5, R() * span) * 30 * dir, lo, hi); }
    const slope = Math.min(1.15, mix(0.45, 0.85) * legsOf * (0.75 + R() * 0.5)), len = Math.abs(ny - y) / 30 / slope;
    let nc = c + len; const g = gates.find(q => q.c - 2.2 > c && q.c - 2.2 < nc); if (g) { nc = g.c - 2.2; ny = y + (ny - y) * (nc - c) / len; }
    c = nc; y = ny; pts.push([c, y]); dir = -dir; }
  const target = cc => { if (cc <= pts[0][0]) return pts[0][1]; for (let i = 1; i < pts.length; i++) if (cc <= pts[i][0]) { const [a, ya] = pts[i - 1], [b, yb] = pts[i]; return ya + (yb - ya) * (cc - a) / Math.max(1e-6, b - a); } return pts[pts.length - 1][1]; };
  // ---- fly it
  // THE PHRASES ARE FLOWN TURN BY TURN (2026-12-23): a list of heights the ship turns at, always pushing one way or the other, and each
  // switch of the button is made on the tick after which the ship just reaches the next height. So a leg is as quick as the ship can
  // fly it (2 rows in half a second) and the number of holds and releases is set by how high the legs are. A gravity gate stands
  // where the next switch is due and turns the ship with no press; a speed gate stands on a turn.
  const flyTurns = () => { const clone = q => GD.cloneState(q), quick = 1 / Math.max(0.6, legsOf / 1.35);
    // (no switch sooner than GAP after the last but to stay in the band: quicker ones are taps in the air, not the path's; tools/flyphrases.js ownShare)
    const GAP = o.defined !== 0 ? Math.round(mix(60, 36)) : 6;
    let up = true, on = false, yT = null, phN = null, mid = 0, drift = 1, n = 0, lastT = -99; const lim = y => clamp(y, yMin, yMax);
    // the height the ship turns at if the push turns round after `wait` ticks, and where
    const ext = (q0, wait) => { const q = clone(q0); let pr = on; const st = h => { GD.step(Wd.w, q, { press: h && !pr, held: h }); pr = h; }; for (let k = 0; k < wait && !q.dead; k++) st(up === q.grav > 0); let y = q.y;
      for (let k = 0; k < 260 && !q.dead; k++) { y = up ? Math.max(y, q.y) : Math.min(y, q.y); if (up ? q.vy * 1 < 0 && q.y < y : q.y > y) break; st(!up === q.grav > 0); } return { y, c: colOf(q) }; };
    const next = (cc, from) => { const p = FP.at(PH, cc + 2), K = p.k; if (p !== phN) { phN = p; n = 0; mid = lim(clamp(from, yMin + 50, yMax - 50)); drift = from > (yMin + yMax) / 2 ? -1 : 1; } n++;
      const dir = up ? 1 : -1, roomTo = (up ? yMax - from : from - yMin) / 30;
      let rows = K === "roll" ? 2.4 + R() * (Math.min(span, 5) - 2.4) : K === "spires" ? mix(2.9, 2.5) + R() * 1.1 : K === "windows" ? 1.4 + R() * 2.2 : (0.9 + R() * 0.4) + (drift === dir ? 0.5 : 0); rows *= K === "tunnel" && o.defined !== 0 ? 1.35 : quick;
      if (K === "spires") return lim(mid + dir * rows * 15); return lim(from + dir * Math.min(rows, Math.max(0.7, roomTo)) * 30); };
    // a phrase that comes back is flown as the first one was (FP.echo): from the first gate-free column of it to its end or the next gate
    const Y = []; let plan = null; const beatT = C.beats && C.beats.length ? C.beats.map(b => Math.round(b.c * 30 / dx0)) : Array.from({ length: 400 }, (_, i) => i * 24);
    const echo = (p, cc, t) => { const src = PH[p.same], g = gates.find(q => !gateDone.has(q)); if (g && g.c < cc + 4) return; p.tried = true; if (src.t0 == null || src.t1 == null) return; const to = Math.min(p.b - 0.7, g ? g.c - 3.2 : 1e9); if (to - cc < 0.5 * (p.b - p.a)) return;
      const mk = q => ({ t: 0, s: clone(q), up, on, get y() { return this.s.y; }, get vy() { return this.s.vy; }, get grav() { return this.s.grav; } }), st = mk(s); st.t = t;
      const e = FP.echo({ st, copy: q => { const z = mk(q.s); z.t = q.t; z.up = q.up; z.on = q.on; return z; }, step: (q, sw) => { if (sw) q.up = !q.up; const h = q.up === q.s.grav > 0; GD.step(Wd.w, q.s, { press: h && !q.on, held: h }); q.on = h; q.t++; return !q.s.dead && q.s.y < yMax + 14 && q.s.y > yMin - 14; }, over: q => colOf(q.s) >= to, beats: beatT, Y, ta: src.t0, tb: src.t1, last: lastT, gap: Math.max(12, Math.round(0.65 * GAP)) });
      if (e && e.off < 1.1) { plan = { set: new Set(e.ticks), end: e.end }; p.off = +e.off.toFixed(2); } };
    { const [a, b] = [yMax - s.y, s.y - yMin]; up = a > b ? true : false; if (s.y - bLo < 90) up = true; } yT = next(0, s.y); let hold0 = 1;
    while (!s.dead && !s.done && s.tick < endT) { const cc = colOf(s), t = s.tick - T0; if (cc > W + 0.3) break;
      const hAt = q => up === q.grav > 0; let sw = false; Y[t] = s.y;
      { const p = cc >= 1 ? FP.at(PH, cc) : null; if (p && p.k === "dash" && !p.dz && cc >= p.a + 0.8 && p.b < W - 1 && !gates.some(g => g.c > p.a - 3 && g.c < p.b + 3)) { p.dz = true; plan = null;
          for (let k = 0; k < 10 && !s.dead; k++) { held[s.tick - T0] = false; Y[s.tick - T0] = s.y; GD.step(Wd.w, s, { press: false, held: false }); } if (s.dead) return false;
          const c0 = colOf(s), L = p.b - 1.5 - c0, down = s.y - yMin > yMax - s.y, far = lim(down ? yMin + 20 * R() : yMax - 20 * R()), deg = 5 * Math.round(Math.atan2(far - s.y, L * 30) * 180 / Math.PI / 5 * (R() < 0.25 ? 0 : 1)), rot = -Math.max(-40, Math.min(40, deg));
          const was = s.tick; orbs.push({ id: 1704, x: Math.round(c0 * 30 + 8), y: Math.round(s.y), rot, props: {} }); Wd = world(); s = run(was).s; on = false; let took = false;
          while (!s.dead && s.tick < endT && colOf(s) < p.b - 1.5 && s.y < yMax + 10 && s.y > yMin - 10) { held[s.tick - T0] = true; Y[s.tick - T0] = s.y; GD.step(Wd.w, s, { press: !on, held: true }); on = true; if (s.dashing) took = true; else if (took || s.tick > was + 3) break; }
          if (s.dead || !took) return false; held[s.tick - T0] = false; GD.step(Wd.w, s, { press: false, held: false }); on = false; up = s.grav < 0; lastT = s.tick - T0; hold0 = Math.max(hold0, colOf(s)); yT = next(colOf(s), s.y); continue; } }
      if (cc >= 0) { const p = FP.at(PH, cc); if (p.t0 == null && cc >= p.a) { p.t0 = t; const z = PH[PH.indexOf(p) - 1]; if (z) z.t1 = t; } if (p.same != null && !p.tried && !plan && cc >= hold0) echo(p, cc, t); }
      if (plan && t >= plan.end) { plan = null; yT = next(cc, ext(s, 0).y); }
      if (plan) { if (plan.set.has(t)) { up = !up; lastT = t; } } else
      if (cc >= hold0 && t - lastT >= 6 && (t - lastT >= GAP || (up ? ext(s, 1).y > yMax + 6 : ext(s, 1).y < yMin - 6))) { const past = y => up ? y >= yT : y <= yT, out = y => up ? y > yMax + 12 : y < yMin - 12;
        const g = gates.find(q => !gateDone.has(q)), flip = g && (g.k === "grav" || g.k === "both");
        if (flip && cc > g.c - 3) { const k = Math.floor(cc) + 2, wk = Math.max(0, Math.round(((k + 0.5) * 30 - 27 - cc * 30) / (s.vx || dx0)));
          if (past(ext(s, wk + 2).y) || out(ext(s, wk + 6).y) || k > g.c + 6) { gateDone.add(g); g.c = k; const q = clone(s); let pr = on; while (!q.dead && colOf(q) < k + 0.1) { const h = hAt(q); GD.step(Wd.w, q, { press: h && !pr, held: h }); held[q.tick - 1 - T0] = h; pr = h; } if (q.dead) return false;
            g.r = clamp(Math.floor(q.y / 30), Math.ceil(bLo / 30) + 1, Math.floor(bHi / 30) - 2); g.y = q.y; portals.push([k, g.r, q.grav > 0 ? "G" : "N"]); if (g.k === "both") portals.push([k + 1, g.r, LET[g.speed]]);
            // the button stays as it is till past the portal: the push has turned round by itself
            const u = held.length - 1, h = !!held[u], was = s.tick, g0 = s.grav; Wd = world(); s = run(was).s; on = !!held[was - 1 - T0]; let kk = 0; while (!s.dead && s.grav === g0 && kk++ < 60) { const h2 = h; held[s.tick - T0] = h2; GD.step(Wd.w, s, { press: h2 && !on, held: h2 }); on = h2; } if (s.grav === g0) return false;
            up = !up; const e2 = s.y; yT = next(colOf(s), e2); lastT = s.tick - T0; continue; } }
        const e1 = ext(s, 0), beat = C.beats && C.beats.length, nx = beat && C.beats.find(b => b.c > t * dx0 / 30 + dx0 / 60);
        if (!(flip && cc > g.c - 3)) { if (!beat) sw = past(e1.y); else { const isB = C.beats.some(b => Math.abs(b.c - t * dx0 / 30) <= dx0 / 60), wn = nx ? Math.max(1, Math.round((nx.c - t * dx0 / 30) * 30 / dx0)) : 1, e2 = ext(s, wn).y;
          sw = isB ? past(e2) && (out(e2) || Math.abs(e1.y - yT) <= Math.abs(e2 - yT)) : out(e2) && past(e1.y); } }
        if (sw && g && !flip && e1.c > g.c - 3) { gateDone.add(g); g.c = clamp(Math.round(e1.c - 0.5), 4, W - 6); g.r = clamp(Math.floor(e1.y / 30), Math.ceil(bLo / 30) + 1, Math.floor(bHi / 30) - 2); g.y = e1.y; if (g.speed || g.ch) { portals.push([g.c, g.r, g.ch || LET[g.speed]]); Wd = world(); const k = s.tick; s = run(k).s; } }
        if (sw) { up = !up; yT = next(cc, e1.y); lastT = t; } }
      let h = hAt(s); if (cc < 0.4 || cc > W - 0.6) h = false; held[t] = h; GD.step(Wd.w, s, { press: h && !on, held: h }); on = h; }
    return !s.dead; };
  const dwell = Math.round(mix(14, 7)), tol = mix(10, 6), lead = 0.7;
  const gateDone = new Set(); let cur = false, lastSw = -1e9;
  const endT = T0 + Math.ceil((W + 0.5) * 30 / dx0 * 2.2) + 40;   // room for a 0.5x stretch
  if (PH && !flyTurns()) return fail(5);
  while (!PH && !s.dead && !s.done && s.tick < endT) {
    const cc = colOf(s); if (cc > W + 0.3) break;
    for (const g of gates) if (!gateDone.has(g) && cc > g.c - 0.8) { gateDone.add(g);
      const q = GD.cloneState(s); while (!q.dead && colOf(q) < g.c + 0.5) GD.step(Wd.w, q, { press: false, held: cur });
      g.r = clamp(Math.floor(q.y / 30), Math.ceil(yMin / 30), Math.floor(yMax / 30)); g.y = q.y;
      const gw = g.k === "grav" || g.k === "both" ? (q.grav > 0 ? "G" : "N") : null;
      if (gw) portals.push([g.c, g.r, gw]); if (g.k === "speed" || g.k === "both") portals.push([g.c + (gw ? 1 : 0), g.r, LET[g.speed]]);
      if (gw || g.speed) { Wd = world(); s = run(s.tick).s; } }
    const t = s.tick - T0, dxs = s.vx || dx0, ahead = target(cc + lead), pred = s.y + (s.vy || 0) * 6;
    const up = ahead - pred > tol ? true : pred - ahead > tol ? false : null, gup = s.grav > 0;
    // with beats (o.bpm / o.beats), a hold starts and ends on one (SYNC: the official ship rides the song loosely) unless the
    // line ahead is far off
    const tc = t * dx0 / 30, hc = dx0 / 60, onB = !C.beats || C.beats.some(b => Math.abs(b.c - tc) <= hc), far = Math.abs(ahead - pred) > 5 * tol;
    let h = cur; if (up !== null && t - lastSw >= dwell && (onB || far)) { const want = up === gup; if (want !== cur) { h = want; lastSw = t; } }
    if (cc < 1 || cc > W - 0.6) h = false;
    held[t] = h; GD.step(Wd.w, s, { press: h && !cur, held: h }); cur = h; }
  if (s.dead) return fail(5);
  const fin = run(endT); if (fin.s.dead) return fail(6);
  const path = fin.P.map(p => [p.x / 30 - Wd.L.x0, p.y]).filter(p => p[0] > -1 && p[0] < W + 1);
  if (PH && o.minSpan && Math.max(...path.map(p => p[1])) - Math.min(...path.map(p => p[1])) < o.minSpan * 30) return fail(6);   // (a flight that keeps to one height is drawn again)
  // ---- the walls
  const lo0 = yMin - 15, hi0 = yMax + 15;
  // THE WAY IN HAS GRACE (g177, Hellgate v13 at 65.75 s: a press held through the cube -> ship portal flew into the roof's
  // hidden saws 0.2 s in, on every seed; tools/transitions.js wants a player who holds, lets go or taps right after a mode
  // change to live 0.5 s): the walls also go round where a held and a let-go ship fly in the first ~0.6 s after the portal
  // (+ a row up for a jump into the portal), so neither touches them; design.entryGrace: false = off
  // (a jump into the portal too: the join puts a spike before a ground portal from Hard up, so the ship comes in mid-air,
  // rising; Hellgate v13 seed 60461 died held 3 blocks in that way)
  const graceP = []; if (o.entryGrace !== false) { const NG = Math.ceil(0.6 * GD.PHYS.TPS);
    // (and from a run-up up to 2 rows higher than the piece's own entry floor: typebuild's matched seams take a seed that comes
    // in 2 rows off the section before's exit, and the join then walks the cube in on the higher floor -- seed 10451 / 60461)
    for (const dr of [0, 1, 2]) { const Wg = dr ? world(dr) : Wd;
    let kp = 0; { const s = GD.startState(Wg.w); s.used = []; while (!s.dead && s.mode !== "ship" && kp++ < 4000) GD.step(Wg.w, s, { press: false, held: false }); }
    for (const J of [0, 6, 12, 18, 24, 30, 36, 42, 48]) for (const hold of [true, false]) {
      const q = GD.startState(Wg.w); q.used = []; let k = 0, n = 0;
      while (!q.dead && !q.done && k < 4000 && n < NG) { const pre = q.mode !== "ship", t = pre ? k - (kp - J) : n;
        const down = J ? (pre ? t >= 0 : hold) : (!pre && hold), press = down && (J ? (pre && t === 0) : n === 0);
        GD.step(Wg.w, q, { press, held: down }); k++; if (q.mode === "ship") { n++;
          const cx = q.x / 30 - Wg.L.x0; if (cx > -1 && cx < W) graceP.push([cx, hold ? Math.min(H * 30 - 15, q.y + 30) : Math.max(bLo + 15, q.y - 15)]); } } }
    // (and a stray tap: tools/transitions.js taps 12 ticks at any tick of the first 0.3 s and wants 0.35 s past it -- seed 10451
    // died on a tap 0.275 s in, the ship falling late into the floor's rise)
    for (let T0 = 2; T0 <= Math.round(0.3 * GD.PHYS.TPS); T0 += 6) { const q = GD.startState(Wg.w); q.used = []; let k = 0, n = 0;
      while (!q.dead && !q.done && k < 4000 && n < T0 + Math.round(0.4 * GD.PHYS.TPS)) { const pre = q.mode !== "ship", down = !pre && n >= T0 && n < T0 + 12;
        GD.step(Wg.w, q, { press: down && n === T0, held: down }); k++; if (!pre) { n++;
          const cx = q.x / 30 - Wg.L.x0; if (cx > -1 && cx < W) graceP.push([cx, clamp(q.y, bLo + 15, bHi - 15)]); } } } } }
  // THE SIZE GATES INSIDE HAVE GRACE TOO (2026-12-23, GDLM 130's rebuild: "3 left, mini, big" in typebuild's join check; tools/gengrace.js
  // --cols 135: 6 of 6 long ships killed a hand that held on or let go right after a mini portal, 0.2 s in): from each size gate on the route the
  // flights of a held, a let-go and a tapped ship for the time tools/transitions.js asks; the walls bulge round them there and only there
  const gateP = []; if (o.entryGrace !== false) { const TPS = GD.PHYS.TPS, NG = Math.ceil(0.54 * TPS); let q = GD.startState(Wd.w), ship = 0; q.used = [];
    const fly = (from, down, n, f) => { const z = { ...from }; z.used = from.used.slice(); let was = down; for (let k = 0; k < n && !z.dead && !z.done; k++) { const h = f(k); GD.step(Wd.w, z, { press: h && !was, held: h }); was = h; if (z.mode !== from.mode) break;
      const cx = z.x / 30 - Wd.L.x0; if (cx > -1 && cx < W) gateP.push([cx, clamp(z.y, bLo + 15, bHi - 15)]); } };
    while (!q.dead && !q.done && q.tick < endT) { const t = q.tick - T0, h = t >= 0 && !!held[t], ph = t >= 1 && !!held[t - 1], mini = !!q.mini; GD.step(Wd.w, q, { press: h && !ph, held: h }); if (q.mode === "ship") ship++;
      if (ship < 2 || !!q.mini === mini) continue;
      fly(q, h, NG, () => true); fly(q, h, NG, () => false); for (let a = 1; a <= Math.round(0.3 * TPS); a += 5) fly(q, h, a + Math.round(0.38 * TPS), k => k >= a && k < a + 12); } }
  // EVERY INPUT HAS SLACK (g182, Hellgate 1:34 v14 s10 at 66.5-72.2 s: 9 inputs with 0-1 tick strict windows, and GD runs a
  // tick or two off the sim inside a window): the walls also go round the flights with each switch of the hold moved
  // +-design.slack ticks (default 2) with every other input where it is, so a press or a release a few ticks off still clears
  // (tools/genedge.js measures it: strict window >= 2 x 3 ticks); design.slack: 0 = off
  const SLK = +(o.slack ?? process.env.GDLM_SMOOTHSLACK ?? Math.max(2, Math.round(mix(5, 2)))), slackOf = (SLK, tail) => { const slackP = []; if (SLK > 0) { const sw = []; for (let t = 0; t < held.length; t++) if (!!held[t] !== !!held[t - 1]) sw.push(t);
    const keep = held.slice();
    for (const t of sw) for (const dt of tail && SLK > 1 ? [-SLK, SLK, -1, 1] : [-SLK, SLK]) { const t2 = t + dt; if (t2 < 0) continue; held.length = 0; keep.forEach((v, i) => held[i] = v);
      const v = !!keep[t]; if (dt < 0) for (let i = t2; i < t; i++) held[i] = v; else for (let i = t; i < t2; i++) held[i] = !v;
      const r = run(tail && Math.abs(dt) > 1 ? Math.min(endT, T0 + t + tail) : endT); for (const p of r.P) { const cx = p.x / 30 - Wd.L.x0; if (cx > -1 && cx < W + 1) slackP.push([cx, clamp(p.y, bLo + 15, bHi - 15)]); } }
    held.length = 0; keep.forEach((v, i) => held[i] = v); if (process.env.SMOOTHDBG) console.error("smoothship: slack paths", SLK, sw.length, slackP.length); } return slackP; };
  // the slack follows the tier (5 ticks each way at easy, 2 from hard up; Evgeni 2026-12-21 on Hellgate 1:34 v24, whose ship was
  // asked Normal: "maybe the ship is slightly hard" -- an easy ship had the same 2-tick slack as an insane one and solved Hard);
  // o.roomAdd: that many more open rows
  // a corridor of ONE height wins over FULL slack (tests/smoothship.js: within 1.5 rows): slack 1 where the full one spreads
  // it, but never 0 (g192, Hellgate 1:34 v23 s10 seed 60514 at 67-68 s: the 0-slack fallback left 3 inputs with 1-tick strict
  // windows, 8 of 18 under 2 ticks): a fair ship wins over an even one, so the slack-1 corridor stays even when it is uneven
  const airAdd = ((o.air ?? airRows(d)) + (isl0 > 0 ? mix(1.6, 2.4) : 0)) * 15; if (process.env.SMOOTHDBG) console.error("smoothship: d", d, "air", airAdd / 15);
  const graceTo = graceP.length ? Math.max(...graceP.map(q => q[0])) + 4 : 0, exits = { exitFloor: o.exitFloor, exitRoof: o.exitRoof, exitEase: o.exitEase };
  const fast = require("./smoothfly.js").fastRoom(gates, o.speedName || "1x");   // a faster stretch gets more room
  let cw = null;
  // the phrases' corridor, drawn wider till an imperfect hand flies it often enough for the tier (lib/flyhand.js), as the swing's
  if (PH) { const slackP = slackOf(SLK > 0 ? 3 : 1, SLK > 0 ? Math.round(1.2 * GD.PHYS.TPS) : 0), seed0 = R.int(1, 1e6), row = (o.air ?? 0) * 15, half0 = roomRows(d) * 30 / 2 - m, want = mix(0.04, 0.16), FH = require("../lib/flyhand.js");   // (3 ticks of slack at every tier, tools/genedge.js: the moved input's flight is never corrected, a hand's is)
    const walls = (add, both) => { const RS = X.rng ? X.rng(seed0) : R, q = require("./smoothfly.js").curvedWalls({ W, H, bandLo, e, path: path.concat(graceP, slackP), bulge: gateP, graceTo, graceTop: H * 30, gates, fast, m, gm, mix, clamp, grid, portals, GD, lo0, hi0, consistent: true, exitSnug: true, ...exits, centreWin: 1, minHalf: 0, halfAdd: row + add + mix(13, 10) + (o.roomAdd || 0) * 15, yLo: bLo + 8, yHi: Math.min(bHi - 8, H * 30 - 8),
        phases: PH.map(p => ({ a: p.a, b: p.b, win: p.win, min: p.k === "tunnel" || p.k === "dash" ? half0 * 0.75 : half0, add: { roll: 4, spires: mix(84, 70), windows: mix(44, 34), tunnel: 0, dash: 0 }[p.k] })) }); if (!q) return null; q.free.push(...zoomObjs(), ...orbs.map(b => ({ ...b })));
      const G = q.map.map(l => l.split("")), K = 6, env = path.concat(graceP, slackP, gateP), wall = (v, f) => c => { let u = v[Math.max(0, Math.min(v.length - 1, Math.round(c * K)))]; for (let i = Math.max(0, Math.round(c * K)); i <= Math.min(v.length - 1, Math.round((c + 1) * K)); i++) u = f(u, v[i]); return u / 30; };
      const spots = FP.spotsOf(RS, PH, FP.turnsOf(path, dx0), p => p.k === "spires" || p.k === "windows" || (p.k === "roll" && RS() < 0.85) ? { shape: p.k === "roll" ? "tower" : p.shape, both: p.k === "windows" || (p.k === "spires" ? RS() < Math.max(0.45, both) : both > 0 && RS() < both) } : null);
      spots.sort((u, v) => u.c - v.c); q.isles = (o.islands ?? 1) > 0 ? FP.structures({ R: RS, G, W, H, floor: wall(q.curves.floor, Math.max), roof: wall(q.curves.roof, Math.min), env, air: Math.max(8, mix(18, 12) + add * 0.8) / 30, fast, from: Math.ceil(graceTo) - 2, to: W - 4, spots, gapC: 3, fill: 14, avoid: gates.map(g => g.c) }) : [];
      q.map = G.map(l => l.join("")); return q; };
    const ev = []; for (let t = 0; t < held.length; t++) if (!!held[t] !== !!held[t - 1]) ev.push({ tick: T0 + t, type: held[t] ? "press" : "release" });
    // the corridor as hard as it was asked (tools/flyphrases.js `priced`). Each option: [air, share of the structures that stand from both sides]. A wide one
    // must be worth it: past -14 it is an empty hall (tools/flybench.js `open`)
    const cw2 = FP.priced({ GD, d, mode: "ship", ev, from: T0, d0: o.hand != null && !+o.hand, secs: held.length / GD.PHYS.TPS, to: T0 + held.length, byCost: o.byCost !== 0, want: { mean: want, worst: 0.3 + want, free: 0.45 },
      opts: [[-100, 1], [-80, 1], [-62, 1], [-46, 1], [-36, 0.8], [-28, 0.4], [-22, 0], [-14, 0], [-6, 0], [4, 0], [15, 0], [32, 0], [50, 0]], walk: [-22, -16, -10, -4, 2, 8, 15, 23, 32].map(a => [a, 0]),
      make: ([add, both]) => { const q = walls(add, both); if (!q) return null; const zz = { map: q.map, mode: "ship", presses: [], free: q.free }; for (const kx of ["runFloor", "runMode", "runRoof", "runPost", "runShift"]) if (o[kx] != null) zz[kx] = o[kx];
        const w2 = GD.makeWorld(PR.level(zz, SJ).objects, header); return { q, air: add, pen: Math.max(0, add + 14) / 30 + (q.gap ? Math.max(0, q.gap.max / 30 - 10.9) : 0), w: w2, r: GD.run(w2, ev) }; },
      rate: u => FH.rate(GD, u.w, u.r, { mode: "ship", events: ev, a: T0, b: Math.min(u.r.path.length - 1, T0 + held.length), trials: 10 }) });
    if (!cw2) return fail(7); cw = cw2; cw.phrases = PH.map(p => p.k + ":" + p.a + "-" + p.b + (p.off != null ? "=" + p.same + "~" + p.off : "")).join(" "); cw.env = slackP; }
  else for (const k of [...new Set([SLK, Math.min(SLK, 3), Math.min(SLK, 2), Math.min(SLK, 1)])].filter(k => k > 0 || SLK === 0)) { const slackP = slackOf(k);
  const cwk = require("./smoothfly.js").curvedWalls({ W, H, bandLo, e, path: path.concat(graceP, slackP), bulge: gateP, graceTo: graceP.length ? Math.max(...graceP.map(q => q[0])) + 4 : 0, graceTop: H * 30, gates, fast, m, gm, mix, clamp, grid, portals, GD, lo0, hi0,
    consistent: true, exitSnug: true, exitFloor: o.exitFloor, exitRoof: o.exitRoof, exitEase: o.exitEase, centreWin: o.snake ? +o.snake : isl0 > 0 ? mix(3.2, 2) : mix(0.9, 0.6), minHalf: Math.max(0, (roomRows(d) + (o.roomAdd || 0)) * 30 / 2 - m), halfAdd: airAdd, yLo: bLo + 8, yHi: Math.min(bHi - 8, H * 30 - 8) });
  if (cwk) { cw = cwk; cw.env = slackP; } if (cw && cw.gap && cw.gap.max - cw.gap.min <= 45) break; }
  if (!cw) return fail(7);
  if (!PH) cw.free.push(...zoomObjs());
  // SOMETHING TO FLY ROUND (Evgeni 2026-12-23 on the full Hellgate: "the ship looks a bit too open at many times. It's not bad, but it's
  // lacking some variety", "these random saws in the ship also look meh"): a wide smooth corridor alone asks nothing of the ship. At
  // the turns of the flight a structure grows out of the wall it turns away from: a spire standing under each climb's top, one hanging
  // over each dive's bottom, now and then both at one column (a window). They stay clear of every flight the walls stay clear of (the
  // slack, the way in's grace) by the tier's air. o.islands: 0 = none, 1 = at every turn that has room (default 1)
  const isl = o.islands ?? 1, isles = PH ? cw.isles : [];
  if (isl > 0 && !PH) { const K = 6, fl = cw.curves.floor, cl = cw.curves.roof, G = cw.map.map(l => l.split("")), env = path.concat(graceP, cw.env, gateP), airR = mix(1.15, 0.6), gr = graceP.length ? Math.max(...graceP.map(q => q[0])) + 1 : 6;
    const at = (cc, r) => r < 0 || r >= H || cc < 0 || cc >= W ? "#" : G[H - 1 - r][cc], put = (cc, r, t) => { if (r >= 0 && r < H && cc >= 0 && cc < W && at(cc, r) === ".") G[H - 1 - r][cc] = t; };
    const span2 = (a, b) => { let lo = 1e9, hi = -1e9; for (const [x, y] of env) if (x > a - 0.6 && x < b + 0.6) { lo = Math.min(lo, y - 15); hi = Math.max(hi, y + 15); } return [lo / 30, hi / 30]; };
    // the flight's turns: a top (up: the ship goes over a spire) or a bottom
    const turns = []; { const st = Math.max(1, Math.round(0.25 * 30 / dx0)), wn = Math.round(1.6 * 30 / dx0); for (let i = wn; i < path.length - wn; i += st) { const y = path[i][1]; let top = true, bot = true; for (let k = i - wn; k <= i + wn; k += st) { if (path[k][1] > y + 0.01) top = false; if (path[k][1] < y - 0.01) bot = false; }
      if (top !== bot) turns.push({ c: path[i][0], up: top }); } }
    let lastC = -99; for (const t of turns) { const w = R.int(2, 4), a = Math.round(t.c - w / 2), b = a + w; if (a < gr || b > W - 6 || a - lastC < 4.5 || gates.some(g => Math.abs(g.c - t.c) < 4) || R() > isl) continue;
      const [lo, hi] = span2(a, b), kind = (up) => { // one spire: rows from the wall to the flight less the air
        const i0 = Math.round(a * K), i1 = Math.round(b * K); let n = 0;
        if (up) { const f = Math.min(...fl.slice(i0, i1 + 1)) / 30, fm = Math.max(...fl.slice(i0, i1 + 1)) / 30, tp = Math.floor(lo - airR); if (tp - fm < 1.4) return 0;
          for (let cc = a; cc < b; cc++) for (let r = Math.max(0, Math.floor(f) - 1); r < tp; r++) { const edge = r === tp - 1; if (edge && cc === a) put(cc, r, "/"); else if (edge && cc === b - 1) put(cc, r, "\\"); else put(cc, r, "#"); } n = tp - fm; }
        else { const f = Math.max(...cl.slice(i0, i1 + 1)) / 30, fm = Math.min(...cl.slice(i0, i1 + 1)) / 30, bt = Math.ceil(hi + airR); if (fm - bt < 1.4) return 0;
          for (let cc = a; cc < b; cc++) for (let r = bt; r <= Math.min(H - 1, Math.ceil(f)); r++) { const edge = r === bt; if (edge && cc === a) put(cc, r, "7"); else if (edge && cc === b - 1) put(cc, r, "r"); else put(cc, r, "#"); } n = fm - bt; }
        return n; };
      const n = kind(t.up); let n2 = 0; if (R() < 0.3) n2 = kind(!t.up); if (n || n2) { lastC = b; isles.push({ c: a, w, up: t.up, rows: +n.toFixed(1), other: +n2.toFixed(1) }); } }
    cw.map = G.map(l => l.join("")); }
  delete cw.env;
  // presses: [start, end] columns of each hold (base-speed time)
  const presses = []; for (let t = 0; t < held.length; t++) if (held[t] && !held[t - 1]) { let u = t; while (held[u + 1]) u++;
    presses.push([+(t * dx0 / 30).toFixed(4), +((u + 1) * dx0 / 30).toFixed(4)]); t = u; }
  const pth = []; for (let i = 0; i < path.length; i += 8) pth.push([+path[i][0].toFixed(2), +(path[i][1] / 30 - 0.5).toFixed(2)]);
  const holdC = presses.map(p => p[1] - p[0]);
  return Object.assign(cw, { mode: "ship", dashOdds: DASHES, presses, path: pth, isles, zoom: z, gates: gates.map(g => ({ c: g.c, r: g.r, k: g.k, speed: g.speed })), clock: "base-speed",
    flight: { holds: presses.length, longest: holdC.length ? +Math.max(...holdC).toFixed(2) : 0, span: +((Math.max(...path.map(p => p[1])) - Math.min(...path.map(p => p[1]))) / 30).toFixed(1) } });
}
module.exports = { make };

if (require.main === module) {
  const a = process.argv.slice(2), arg = (k, dv) => { const i = a.indexOf("--" + k); return i >= 0 ? a[i + 1] : dv; };
  const SG = require("./sectiongen.js");
  const [s0, s1] = String(arg("seeds", "1-4")).split("-").map(Number); let ok = 0, n = 0;
  for (const tier of arg("tiers", "easy,normal,hard,insane,extreme").split(",")) for (let sd = s0; sd <= (s1 || s0); sd++) { const t = Date.now();
    const z = SG.make("smoothship", { seed: sd, cols: +arg("cols", 60), tier }); n++; const good = z && z.planOk !== false; if (good) ok++;
    console.log(`${tier} seed ${sd}: ${z ? (good ? "clears" : "DIES " + JSON.stringify(z.planDies)) : "no piece"}  holds ${z ? z.presses.length : 0}  zoom ${z ? z.zoom : ""}  ${z ? JSON.stringify(z.flight) + " gap " + JSON.stringify(z.gap) : ""}  gates ${z ? z.gates.map(g => g.k + (g.speed ? ":" + g.speed : "")).join(" ") : ""}  ${Date.now() - t} ms`); }
  console.log(`${ok}/${n} clear`);
}
