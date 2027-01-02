// require("./smoothfly.js").make(o, X) -- GEN.smoothswing in tools/sectiongen.js: a SWING section between SMOOTH curved walls,
// with GATES (pinch points) that carry the section's planned gravity / speed portals.
//   node tools/smoothfly.js show [--seed 1] [--cols 60] [--tier hard] [--bpm 128]   -- the map, presses, gates (text)
//   node tools/smoothfly.js sweep [--seeds 1-8] [--cols 60] [--tiers easy,normal,hard,harder]  -- does each piece's plan clear
//
// Evgeni 2026-12-12 (his two sketches): "flying smooth structures, both corridors and 'gates' (where you can place reverse /
// speeds). these are not made of regular blocks, but the hitboxes should be decent and the view smooth. those will be used
// for swings (and maybe ufo / wave) as well". Sketch 1: a corridor whose ceiling and floor curve roughly together; sketch 2:
// gates, the ceiling bulging down and the floor up to a pinch, where the reverse / speed portal stands.
//
// THE PIECES: GD has two slope shapes with real triangle hitboxes, the 45-degree 1338 (one cell) and the 2:1 1339 (two cells,
// map letters a b / c d / e f / g h, lib/planreplay.js). A wall's surface is a chain of flat, 2:1 and 45-degree pieces whose
// slope changes one step at a time (flat -> 2:1 -> 45 -> 2:1 -> flat), so the hitbox is the drawn curve to within a few units
// and the look is a smooth bend, not a staircase. The solid under the surface is plain blocks (the deco pass dresses them).
//
// PRESSES FIRST, IN THE REAL PHYSICS: the swing is flown tick by tick in lib/physics.js on a map of only the entry floor and
// the gate portals (nothing else can touch it), each flip on a beat when there is one, as late as it can be while the swing's
// turn stays inside a meandering zone; no flip near a gate, and each gate's portal goes where the flight crosses the gate's
// column (the world is rebuilt with it, the flight replayed: the portal is ahead of the player, so the run up to there is
// the same). The walls are then fitted round the flown path (a dynamic program over the surface heights: as close to the
// path's envelope as the margin lets, with the fewest slope changes), pinched to the gate margin at each gate.
//   gates: one per ~24-34 columns; each a gravity flip (reverse) or a speed change by tier (o.gateKinds: ["grav","speed",
//   "none"] to force), the last one putting gravity and speed back so the piece leaves as it came in. The presses are TIME
//   in base-speed columns (as every z.presses: replayers turn a column into ticks at the base speed), so a speed portal
//   inside the piece is fine.
//   hazards: spikes on the walls' flat stretches only (never on a slope: DESIGN_RULES "no upright spikes on slopes"), where
//   the flown path clears them; a held or let-go swing that rides a wall meets them (sectiongen's make() closes what is left).
"use strict";
const fail = n => { if (process.env.SMOOTHDBG) console.error("smoothfly: fail", n); return null; };

const BAND = 10;

function make(o, X) {
  const { ctx, clamp, GD, SJ, PR, grid } = X; if (!GD || !SJ || !PR) return fail(1);
  const C = ctx(Object.assign({ cols: 60 }, o), BAND), { R, d, mix, W, style, onBeat, entry } = C;
  // A WIDER SWING (Evgeni 2026-12-23 on the full Hellgate: "the swing seems a bit too hard ... better to put a bit more swingy
  // routes, a bit more coverage over the screen"): o.zoom (0.75-1) zooms out before the swing portal, so GD's band is 10 / zoom
  // rows (as tools/smoothship.js); o.swingAmp = rows from the middle to a turn (default 2.7 easy .. 1.7 hard, since 2026-12-23); o.drift = how many
  // columns the corridor's own climbs and dives take (shorter = wavier route); o.airAdd = units of air more on each side;
  // o.snake (columns, 0.5-1.2, on by default, 0 = off): the corridor bends with every swing instead of running level round all of them, so the walls
  // themselves swing (his next note, the same day: "the swing is not swingy enough yet")
  // PHRASES (tools/flyphrases.js, 2026-12-23, by default; o.phrases: 0 = one swing width all along, as before): "sweep" = wide swings, the
  // corridor snaking with them; "hall" = the whole height, open, with structures standing under the tops and hanging over the bottoms
  // to swing round; "flutter" = a short quick stretch in a narrow tube that climbs or dives. The corridor is drawn as wide as an imperfect
  // hand needs for the tier (lib/flyhand.js), not a fixed air
  const phr = (o.phrases ?? 1) && o.smooth !== false && W >= 24;
  // (never so near that the air an easy piece keeps along its walls leaves under 3.2 rows to swing in: at 0.85 an easy or normal swing made
  // one-row ripples, 2026-12-23)
  const zm = o.zoom ? clamp(+o.zoom, 0.7, 1) : phr ? Math.max(0.75, Math.min(R.pick([0.75, 0.8, 0.8, 0.85]), Math.floor(20 * 300 / (192 + 2 * (Math.max(14, Math.round(mix(76, 30))) + 29))) / 20)) : 1;
  // (zoomed out, GD's band grows about its middle, so its floor goes DOWN too: a piece entered high up kept the unzoomed floor and lost
  // 1.7 rows of swing, 5.8 rows a second -> 4.1, in every real level but not in the bench, which asked for no entry; 2026-12-23)
  const e = entry(1, o.entry != null ? (zm < 1 ? 8 : 9) : 5), bandLo = Math.max(0, Math.floor((Math.floor(((e + 1) * 30 + 15 - 150) / 30) * 30 - (150 / zm - 150)) / 30)), H = zm < 1 ? bandLo + Math.ceil(BAND / zm) + 1 : bandLo + BAND;
  // THE AIR FOLLOWS THE TIER (g153, 2026-12-23): v2 prices a swing by the room round it, and the air was nearly the same at every tier,
  // so an easy swing read Harder: 30 units = 2.9, 45 = 1.2, 60 = 0.7, 75 = 0.6 (seed 537, the same flight, only the walls moved)
  const m = Math.max(14, Math.round(phr ? mix(76, 30) : mix(30, 14))) + (+o.airAdd || 0), gm = Math.round(mix(22, 9)) + (+o.airAdd || 0) / 2;   // units of air: along the corridor, at a gate
  const minGap = Math.round(mix(95, 55) / (style.pace ? style.pace(W / 2) : 1));   // ticks between flips at least
  // ---- the gates: columns and kinds
  // (Evgeni 2026-12-23: "no need to put gravity into the swing": gravity gates only when asked, o.gravGates or o.gateKinds)
  const gates = []; { const n = W < 20 ? 0 : W < 40 ? 1 : Math.max(2, Math.round((W - 12) / (R.int(22, 30)))), span = (W - 14) / Math.max(1, n);
    // (with phrases a gate is something asked for, or now and then a pair of speed gates from Hard up: the phrases make the variety)
    const ask = o.gravGates || o.gateKinds || o.speedGates, few = phr && !ask, nn = !few ? n : W >= 60 && R() < (W >= 90 ? 1 : mix(0, 0.45)) && o.speedGates !== false && o.speedGates !== 0 ? 2 : 0, sp2 = (W - 14) / Math.max(1, nn);
    for (let i = 0; i < nn; i++) gates.push({ c: Math.round(8 + (few ? sp2 : span) * (i + 0.5) + (R() - 0.5) * span * 0.3) }); }
  const base = o.speedName || "1x", SP = ["0.5x", "1x", "2x", "3x"], LET = { "0.5x": "0", "1x": "1", "2x": "2", "3x": "3", "4x": "4" };
  let grav = 1, spd = base;
  const reach = d >= 0.7 && !phr ? 2 : 1, bi = SP.indexOf(base) < 0 ? 1 : SP.indexOf(base);
  gates.forEach((g, i) => { const last = i === gates.length - 1, want = o.gateKinds ? o.gateKinds[i % o.gateKinds.length] : null;
    let k = want || (last ? "none" : R() < mix(0.3, 0.1) ? "none" : R() < (o.gravGates ? 0.55 : 0) ? "grav" : "speed");
    if (last && !want && grav === 1 && spd === base) k = "none";   // nothing to put back: a plain pinch
    if (!last && i === gates.length - 2 && !want && k === "none") k = R() < (o.gravGates ? 0.6 : 0) ? "grav" : "speed";   // at least one change in the piece

    if (k === "speed" && o.speedGates != null && !o.speedGates) k = "grav";   // one speed (tower floors: the floor's time is its song part)
    if (k === "grav") grav = -grav;
    else if (k === "speed") { const opts = SP.filter((sp, j) => sp !== spd && Math.abs(j - bi) <= reach); spd = phr && !o.speedGates && SP[bi + 1] && R() < 0.8 ? SP[bi + 1] : R.pick(opts); g.speed = spd;   // (a phrase swing's one change is mostly faster: a slow stretch is a wait)
      }
    if (last) { const fg = grav !== 1, fs = spd !== base;   // the way out as the way in
      if (fg && (k === "speed" || (fs && k !== "speed"))) k = "both"; else if (fg) k = "grav";
      if (fs) { g.speed = base; if (k === "none") k = "speed"; else if (k === "grav") k = "both"; }
      else if (k === "speed") k = fg ? "grav" : "none";
      if (k === "both" && !fs) k = "grav"; }
    g.k = k; });
  // ---- the flight
  const map0 = grid(W, H); map0.box(0, 1, 0, e - 1); map0.put(W - 1, H - 1, "1"); // a harmless object at the far end (runs end past it)
  const header = GD.DEFAULT_HEADER.replace(/(^|,)kA4,\d+/, "$1kA4," + ({ "0.5x": 1, "1x": 0, "2x": 2, "3x": 3, "4x": 4 }[base] || 0));
  const portals = [], orbs = [];   // [col, row, letter] put so far; the dash orbs
  let zoomX = null; const zoomObjs = () => zoomX == null || zm === 1 ? [] : [
    { id: 1913, x: zoomX, y: 15, rot: 0, props: { 371: String(zm), 10: "0.4", 30: "2" } }, { id: 1916, x: zoomX, y: 45, rot: 0, props: { 29: "0", 10: "0.4", 30: "2" } },
    { id: 1913, x: (W - 1) * 30, y: 15, rot: 0, props: { 371: "1", 10: "0.4", 30: "2" } }];
  const world = () => { const G0 = grid(W, H); G0.box(0, 1, 0, e - 1); G0.put(W - 1, H - 1, LET[base]);
    for (const [c, r, ch] of portals) { if (ch === "G" || ch === "N") { for (let q = r - 1; q <= r + 1; q++) if (q >= 0 && q < H) G0.put(c, q, ch); } else G0.put(c, r, ch); }
    const z = { map: G0.rows(), mode: "swing", presses: [], free: zoomObjs().concat(orbs) }; for (const kx of ["runFloor", "runMode", "runRoof", "runPost", "runShift"]) if (o[kx] != null) z[kx] = o[kx]; const L = PR.level(z, SJ); return { w: GD.makeWorld(L.objects, header), L, map: z.map }; };
  let Wd = world();
  if (zm < 1) { const s = GD.startState(Wd.w); s.used = []; let k = 0; while (!s.dead && s.mode !== "swing" && k++ < 4000) GD.step(Wd.w, s, { press: false, held: false });   // the zoom goes 1.5 columns before the swing portal
    if (s.mode !== "swing") return fail(21); zoomX = Math.round((s.x / 30 - Wd.L.x0 - 1.5) * 30); Wd = world(); }
  const s0 = GD.startState(Wd.w), s1 = GD.cloneState(s0); GD.step(Wd.w, s1, { press: false, held: false });
  const dx0 = s1.x - s0.x, T0 = Math.ceil((Wd.L.x0 * 30 - s0.x) / dx0 - 1e-9), colOf = s => s.x / 30 - Wd.L.x0;
  const taps = [], held = new Map();   // ticks; held: a tap that is a hold (a dash) -> how many ticks
  const run = (upTo) => { let s = GD.startState(Wd.w); s.used = (s.used || []).slice(); const set = new Set(taps); const P = []; let till = -1;
    while (!s.dead && !s.done && s.tick < upTo) { const t = s.tick; if (set.has(t)) till = Math.max(till, t + (held.get(t) || 1)); GD.step(Wd.w, s, { press: set.has(t), held: t < till }); P.push({ x: s.x, y: s.y, t: s.tick }); } return { s, P }; };
  const clone = s => GD.cloneState(s);
  // the zone the swing's turns stay in: a slow meander of the corridor's middle
  // (the band GD really gives, always read: a level's join may set the swing portal rows under the piece, 2026-12-23)
  const bnd = zm < 1 || phr ? run(T0).s : null; if (bnd && (bnd.mode !== "swing" || bnd.floorY == null)) return fail(22);
  const lo0 = bnd ? Math.max(bandLo * 30, bnd.floorY) + m + 29 : (bandLo + 1) * 30 + m + 15, hi0 = bnd ? Math.min(H * 30, bnd.ceilY) - m - 29 : (H - 1) * 30 - m - 15, mid0 = (lo0 + hi0) / 2, room = (hi0 - lo0) / 2;
  if (room < 30) return fail(23);
  const A = Math.min(room, (o.swingAmp ?? mix(2.7, 1.7)) * 30), mAmp = Math.max(0, room - A), P1 = o.drift ? o.drift * (0.85 + 0.3 * R()) : R.int(25, 36), ph = R() * 6.283;
  const DASHES = +(o.dashes ?? (d >= 0.5 ? 1.2 : 0));   // (a dash orb in the flight, held straight down a narrow shaft: tools/smoothship.js "dash")
  const PH = phr ? require("./flyphrases.js").cut(R, W, [{ k: "sweep", w: [18, 26], odds: 1.2 }, { k: "hall", w: [18, 26], odds: 1.2 }, { k: "flutter", w: [10, 14], odds: mix(0.4, 1.1), first: false }, ...(DASHES ? [{ k: "dash", w: [10, 13], odds: DASHES, first: false }] : [])], { again: o.repeat ?? (o.defined !== 0 ? 0.95 : 0.7) }) : null;
  { let side = R() < 0.5 ? 1 : -1; for (const p of PH || []) { p.A = Math.min(room, p.k === "sweep" ? (o.swingAmp ?? 3.3 + 0.9 * R()) * 30 : p.k === "hall" ? 1e9 : (o.defined !== 0 ? mix(2.2, 1.7) : mix(1.7, 1.2)) * 30); p.sd = side; if (p.k === "flutter") side = -side;
      if (p.same != null) { const q = PH[p.same]; p.A = q.A; p.sd = q.sd; p.off = q.a - p.a; }   // a phrase that comes back: as wide, on the same line
      p.win = p.k === "dash" ? 1 : p.k === "sweep" ? +(o.snake ?? 0.9) || 2 : p.k === "hall" ? 4 : o.defined !== 0 ? 1.1 : 2.2; } }
  // (its pair of speed gates stands where a phrase starts, 2.4 s apart at least: a phrase is flown at one speed, and can come back)
  if (PH && gates.length === 2 && !o.gravGates && !o.gateKinds && !o.speedGates) { const at = PH.slice(1).filter(p => p.k !== "dash").map(p => p.a).filter(c => c > 9 && c < W - 8), need = 2.4 * 311.58 / 30 * ({ "0.5x": 0.807, "2x": 1.243, "3x": 1.502 }[gates[0].speed] || 1), pairs = []; for (const a of at) for (const b of at) if (b - a >= need) pairs.push([a, b, Math.abs(b - a - W * 0.4)]);
    if (pairs.length) { pairs.sort((x, y) => x[2] - y[2]); const [a, b] = R.pick(pairs.slice(0, 3)); gates[0].c = a; gates[1].c = b; } }
  const mAt = (p, c) => { const k = Math.max(0, room - p.A), u = clamp((c - p.a) / (p.b - p.a), 0, 1); return p.k === "flutter" ? mid0 + p.sd * k * (2 * u - 1) * 0.95 : mid0 + k * Math.sin(6.283 * (c + (p.off || 0)) / P1 + ph); };
  // (a value of the phrases at a column, eased over the 4 columns round each change)
  const along = (f, c) => { let i = PH.findIndex(p => c < p.b); if (i < 0) i = PH.length - 1; const p = PH[i], q = c > p.b - 2 ? PH[i + 1] : c < p.a + 2 ? PH[i - 1] : null; if (!q) return f(p, c); const e = q === PH[i + 1] ? p.b - c : c - p.a, u = 0.5 + 0.5 * e / 2; return f(p, c) * u + f(q, c) * (1 - u); };
  const center = c => PH ? along(mAt, c) : mid0 + mAmp * Math.sin(6.283 * c / P1 + ph);
  const zone = c => { const a = PH ? along(p => p.A, c) : A; return [center(c) - a, center(c) + a]; };
  const nearDash = c => PH && PH.some(p => p.k === "dash" && !p.dz && c > p.a - 1.6 && c < p.a + 3);   // (no flip in the last 0.25 s before a dash orb: it was a tap in open air)
  const freeze = c => gates.some(g => !(g.k === "grav" || g.k === "both") && c > g.c - 2.2 && c < g.c + 1.6);   // no flip near a gate
  // the extreme height of the swing's next turn if it flips after `wait` ticks (pressing then), and whether it stays in its zone
  // the turn's far end if the swing flips after `wait` ticks: {y, up} (null: it dies first)
  const turnEnd = (s, wait) => { const q = clone(s); for (let k = 0; k < wait; k++) GD.step(Wd.w, q, { press: false, held: false });
    if (q.dead) return null; GD.step(Wd.w, q, { press: true, held: true }); GD.step(Wd.w, q, { press: false, held: false }); const g1 = q.grav, up = q.vy > 0;
    let ext = q.y; for (let k = 0; k < 240 && !q.dead; k++) { ext = up ? Math.max(ext, q.y) : Math.min(ext, q.y);
      if (q.vy * g1 < 0) break; GD.step(Wd.w, q, { press: false, held: false }); if (q.grav !== g1) break; }
    return q.dead ? null : { y: ext, up, c: colOf(q) }; };
  // does a flip after `wait` ticks keep the turn inside its zone (on the side it heads to)
  const turnOK = (s, wait) => { const t = turnEnd(s, wait); if (!t) return false; const [a, b] = zone(t.c);
    return t.up ? t.y <= Math.min(b, hi0) : t.y >= Math.max(a, lo0); };
  const DEF = PH && o.defined !== 0, quick = DEF ? Math.round(mix(90, 64)) : PH ? Math.round(mix(38, 20)) : 14;   // (since 2027-01-02, o.defined: 0 = before: 0.37 s at easy, 0.27 s at extreme. Quicker flips were the player's own rhythm, not the path's: 53% of GDLM 141's, tools/flyphrases.js ownShare)
  //   // no two clicks closer than this (ticks): 0.16 s at easy, 0.1 s at insane; a quicker pair is a stumble, not a flutter
  // (a quicker flip only where waiting one more tick takes the turn out of the band: easy seed 2 flew into its roof, tests/smoothfly.js)
  const leaves = s => { const t = turnEnd(s, 1); return !t || t.y > hi0 || t.y < lo0; };
  let { s } = run(T0); let last = -1e9; const gateDone = new Set(); let forced = -1, hold = -1;   // hold: no free flips till this column
  const AIM = 5, flipGate = g => g.k === "grav" || g.k === "both";   // columns before a gate: the flip that puts the swing's turn (its top or bottom) on the gate is chosen

  const endT = T0 + Math.ceil(W * 30 / dx0) + 400;
  // a phrase that comes back is flown as the first one was (tools/flyphrases.js echo), away from the gates
  const Y = []; let plan = null; const beatT = C.beats && C.beats.length ? C.beats.map(b => Math.round(b.c * 30 / dx0)) : Array.from({ length: 400 }, (_, i) => i * 24);
  const echo = (p, c) => { const src = PH[p.same], g = gates.find(q => !gateDone.has(q)); if (g && g.c - AIM < c + 1) return; p.tried = true; if (src.t0 == null || src.t1 == null) return; const to = Math.min(p.b - 0.5, W - 1, g ? g.c - AIM - 0.3 : 1e9); if (to - c < 0.45 * (p.b - p.a)) return;
    const mk = (q, t) => ({ t, s: clone(q), get y() { return this.s.y; }, get vy() { return this.s.vy; }, get grav() { return this.s.grav; } });
    const e = require("./flyphrases.js").echo({ st: mk(s, s.tick - T0), copy: q => mk(q.s, q.t), step: (q, sw) => { GD.step(Wd.w, q.s, { press: !!sw, held: !!sw }); q.t++; return !q.s.dead && q.s.y > lo0 - 6 && q.s.y < hi0 + 6; }, over: q => colOf(q.s) >= to, beats: beatT, Y, ta: src.t0, tb: src.t1, last: last - T0, gap: DEF ? Math.round(0.5 * quick) : quick });
    if (e && e.off < (DEF ? 1 : 1.2)) { plan = { set: new Set(e.ticks), end: e.end }; p.off = +e.off.toFixed(2); } };
  while (!s.dead && !s.done && s.tick < endT) {
    const c = colOf(s); if (c > W + 0.5) break;
    // a GRAVITY gate is a click the level makes for you (Evgeni 2026-12-09: a portal is a no-click path element): within 3
    // columns of its place it stands where the swing would have to flip anyway -- the last column a flip still keeps the turn in
    // its zone -- so the gravity portal turns the swing there, no press near it
    let pend = false;
    for (const g of gates) if (flipGate(g) && !gateDone.has(g) && c > g.c - 3) { pend = true;
      const k = Math.floor(c) + 2, wk = Math.max(0, Math.round(((k + 0.5) * 30 - 27 - c * 30) / dx0));
      if (k >= g.c + 3 || !turnOK(s, wk + 2)) { gateDone.add(g); g.c = k;
        const q = clone(s); while (!q.dead && colOf(q) < k) GD.step(Wd.w, q, { press: false, held: false }); if (q.dead) return fail(2);
        g.r = clamp(Math.floor(q.y / 30), bandLo + 1, H - 2); g.y = q.y;
        portals.push([k, g.r, q.grav > 0 ? "G" : "N"]); if (g.k === "both") portals.push([k + 1, g.r, LET[g.speed]]);
        Wd = world(); s = run(s.tick).s; hold = k + 1.2; pend = false; } }
    // a speed gate (or a plain pinch): one flip timed so the swing turns ON the gate (level there, so both walls pinch in round it)
    for (const g of gates) if (!flipGate(g) && !g.aimed && c > g.c - AIM) { g.aimed = true; let best = null;
      for (let wait = 0; wait * dx0 / 30 < AIM - 0.5; wait += 2) { const t = turnEnd(s, wait); if (!t || t.y < lo0 || t.y > hi0) continue;
        const sc = Math.abs(t.c - g.c) + (s.tick + wait - last < 14 ? 9 : 0); if (!best || sc < best.sc) best = { sc, wait }; }
      if (best && best.sc < 2) forced = s.tick + best.wait;
      else if (PH) return fail(23);   // no flip turns on this gate: the swing would drift to the band's roof and ride it to the gate (flybench 135 columns, seed 3, 2026-12-23)
      hold = g.c + 1.6; }
    for (const g of gates) if (!flipGate(g) && !gateDone.has(g) && c > g.c - 2.4) { gateDone.add(g);
      const q = clone(s); while (!q.dead && colOf(q) < g.c + 0.5) { const f = q.tick === forced; GD.step(Wd.w, q, { press: f, held: f }); } if (q.dead) return fail(2);
      g.r = clamp(Math.floor(q.y / 30), bandLo + 1, H - 2); g.y = q.y;
      const want = g.k === "grav" || g.k === "both" ? (q.grav > 0 ? "G" : "N") : null;
      if (want) portals.push([g.c, g.r, want]);
      if (g.k === "speed" || g.k === "both") portals.push([g.c + (want ? 1 : 0), g.r, LET[g.speed]]);
      if (want || g.k === "speed" || g.k === "both") { Wd = world(); s = run(s.tick).s; } }
    let press = s.tick === forced; const t9 = s.tick - T0; Y[t9] = s.y;
    if (PH && c >= 0) { const p = require("./flyphrases.js").at(PH, c); if (p.t0 == null && c >= p.a) { p.t0 = t9; const z = PH[PH.indexOf(p) - 1]; if (z) z.t1 = t9; } if (p.same != null && !p.tried && !plan && c >= hold && c > 1.6 && forced < s.tick) echo(p, c); if (plan && t9 >= plan.end) plan = null; }
    { const p = PH && c >= 1 ? require("./flyphrases.js").at(PH, c) : null;
      if (p && p.k === "dash" && !p.dz && c >= p.a + 0.8 && s.tick - last >= 30 && p.b < W - 1 && p.b - c > 6 && !gates.some(g => g.c > p.a - 5 && g.c < p.b + 4)) { p.dz = true; plan = null; forced = -1;
        const L = p.b - 1.5 - c, down = s.y - lo0 > hi0 - s.y, far = down ? lo0 + 20 + 20 * R() : hi0 - 20 - 20 * R(), deg = 5 * Math.round(Math.atan2(far - s.y, L * 30) * 180 / Math.PI / 5), rot = -Math.max(-40, Math.min(40, deg));
        orbs.push({ id: 1704, x: Math.round(c * 30 + 8), y: Math.round(s.y), rot, props: {} }); const was = s.tick; Wd = world(); s = run(was).s; let took = false;
        while (!s.dead && s.tick < endT && colOf(s) < p.b - 1.5 && s.y < hi0 + 10 && s.y > lo0 - 10) { GD.step(Wd.w, s, { press: s.tick === was, held: true }); Y[s.tick - T0] = s.y; if (s.dashing) took = true; else if (took || s.tick > was + 3) break; }
        if (s.dead || !took) return fail(3); taps.push(was); held.set(was, s.tick - was); last = s.tick - Math.round(quick / 2); GD.step(Wd.w, s, { press: false, held: false }); continue; } }
    if (plan) press = plan.set.has(t9);
    else if (press || pend || c < hold) { /* the gate's own turn: no other flip */ }
    else if (c > 1.6 && c < W - 0.3 && !freeze(c) && !(nearDash(c) && !leaves(s)) && (s.tick - last >= quick || DEF && s.tick - last >= 24 && leaves(s))) {
      // wait one more tick (or through a freeze) if the turn after it still stays in its zone; else flip now. With beats,
      // only flip on a beat unless waiting for the next beat would leave the zone.
      let wait = 1; while (freeze(c + wait * dx0 / 30) && wait < 400) wait++;
      const tc = (s.tick - T0) * dx0 / 30, hc = dx0 / 60, hasB = !!C.beats, nbB = hasB && C.beats.find(b => b.c >= tc - hc), nb = nbB ? nbB.c : 1e9, nxB = hasB && C.beats.find(b => b.c > tc + hc), nx = nxB ? nxB.c : tc + 99, wb = Math.max(1, Math.round((nx - tc) * 30 / dx0));
      const [za, zb] = zone(c), away0 = (s.y < za && s.grav > 0) || (s.y > zb && s.grav < 0);   // out of the zone with the pull still outward (a flip pending counts as done)
      const away = away0 && !s.swingPend, late = away || !turnOK(s, wait), onB = !hasB || nb <= tc + hc;
      if (hasB && onB && !away && !turnOK(s, wb) && turnOK(s, 0)) press = true;   // on a beat, and waiting for the next beat would leave the zone
      else if (late && turnOK(s, 0)) press = true;
      else if (late && s.vy * s.grav < 0) press = true;   // already late but falling with the pull: flip anyway (the walls fit what happens); mid-turn (against the pull): wait, the turn comes back by itself
      else if (s.tick - last >= minGap && onB && !turnOK(s, Math.max(wait, wb)) && turnOK(s, 0)) press = true; }
    if (press) { taps.push(s.tick); last = s.tick; }
    GD.step(Wd.w, s, { press, held: press }); }
  if (s.dead) return fail(3);
  // the flown path (every tick) from a clean replay of the final plan on the final portals
  const fin = run(endT); if (fin.s.dead) return fail(4);
  const path = fin.P.map(p => [p.x / 30 - Wd.L.x0, p.y]).filter(p => p[0] > -1 && p[0] < W + 1);
  // A SWING THAT SWINGS (Evgeni 2026-12-23: "the swing is not swingy enough yet"): rows up and down a second and the middle turn's height, asked
  // before the walls are made (they are the slow part); a lazy flight goes on to the next draw
  if (PH && o.minSweep) { let sw = 0, y0 = path[0][1], dir = 0; const turns = []; for (let i = 1; i < path.length; i++) { const dy = path[i][1] - path[i - 1][1], q = Math.sign(dy); sw += Math.abs(dy); if (q && q !== dir) { if (dir) turns.push(Math.abs(path[i - 1][1] - y0) / 30); y0 = path[i - 1][1]; dir = q; } }
    const mv = turns.filter(t => t > 0.25).sort((x, y) => x - y); if (sw / 30 / (path.length / GD.PHYS.TPS) < o.minSweep || mv.length && mv[mv.length >> 1] < 2.4) return fail(7); }
  const PILLARS = +(o.pillars ?? 0);   // (o.pillars: 90 = a hall whose walls stand back, pillars from both sides at the turns; off: between pillars half the flips are the player's own, 2027-01-02)
  if (o.smooth !== false) { const presses = taps.map(t => { const at = +((t - T0) * dx0 / 30).toFixed(4); return held.has(t) ? [at, +((t + held.get(t) - T0) * dx0 / 30).toFixed(4)] : at; }), seed0 = R.int(1, 1e6);
    // the way in's grace (as tools/smoothship.js): the walls also go round a swing that does nothing and one that holds for 0.5 s
    const grace = []; if (PH && o.entryGrace !== false) for (const hold of [false, true]) { const q = GD.startState(Wd.w); q.used = []; let n = 0; while (!q.dead && !q.done && n < 0.55 * GD.PHYS.TPS) { const on = q.mode === "swing"; GD.step(Wd.w, q, { press: on && hold && n === 1, held: on && hold && n >= 1 }); if (on) { n++; const cx = q.x / 30 - Wd.L.x0; if (cx > 0) grace.push([cx, q.y]); } } }
    const graceTo = grace.length ? Math.max(...grace.map(p => p[0])) : 0;
    const fast = fastRoom(gates, o.speedName || "1x"), walls = add => { const RS = X.rng ? X.rng(seed0) : R, cw = curvedWalls({ W, H, bandLo, e, path: path.concat(grace), gates, fast, m: m + add, gm: gm + add / 2, mix, clamp, grid, portals, GD, lo0, hi0, graceTo: graceTo && graceTo + 2, phases: PH && PH.map(p => ({ a: p.a, b: p.b, win: p.k === "hall" && PILLARS ? 7 : p.win, add: p.k === "dash" ? -0.25 * (m + add) : p.k === "flutter" ? -0.25 * (m + add) : p.k === "hall" && PILLARS ? PILLARS - (m + add) : 0 })),
        consistent: o.consistent !== false, centreWin: +(o.snake ?? mix(0.8, 1)) || mix(2.2, 1.2), exitFloor: o.exitFloor, exitRoof: o.exitRoof, exitEase: o.exitEase, ...(bnd ? { yLo: Math.max(bandLo * 30, bnd.floorY) + 8, yHi: Math.min(bnd.ceilY - 8, H * 30 - 8) } : {}) });
      if (!cw) return null; cw.free.push(...zoomObjs(), ...orbs.map(b => ({ ...b })));
      if (PH && (o.islands ?? 1) > 0) { const FP = require("./flyphrases.js"), G = cw.map.map(l => l.split("")), K = 6; let last = null; for (const p of PH) if (p.k === "hall") p.shape = last = p.same != null ? PH[p.same].shape : FP.shapeFor(RS, last);
        const spots = FP.spotsOf(RS, PH, FP.turnsOf(path, dx0), p => p.k === "hall" ? { shape: p.shape, both: RS() < (PILLARS ? 1 : 0.25) } : null);
        const wall = (v, f) => c => { let q = v[Math.round(c * K)]; for (let i = Math.round(c * K); i <= Math.min(v.length - 1, Math.round((c + 1) * K)); i++) q = f(q, v[i]); return q / 30; };
        cw.isles = FP.structures({ R: RS, G, W, H, floor: wall(cw.curves.floor, Math.max), roof: wall(cw.curves.roof, Math.min), env: path.concat(grace), air: (PILLARS ? 0.55 : 0.85) * (m + add) / 30, fast, from: Math.ceil(graceTo) + 1, to: W - 4, spots, gapC: 3, avoid: gates.map(g => g.c) });
        cw.map = G.map(l => l.join("")); }
      return cw; };
    // THE AIR A HAND NEEDS (lib/flyhand.js): wider till the share of imperfect players that die is the tier's; o.airAdd = a fixed start
    let cw = null; const want = mix(0.006, 0.05), FH = require("../lib/flyhand.js"); if (!PH || !(o.hand ?? 1)) cw = walls(0);
    else { const ev = []; for (const t of taps) ev.push({ tick: t, type: "press" }, { tick: t + (held.get(t) || 1), type: "release" }); const n = Math.ceil(W * 30 / dx0);
      cw = require("./flyphrases.js").priced({ GD, d, mode: "swing", ev, from: T0, taps, secs: n / GD.PHYS.TPS, to: T0 + n, byCost: o.byCost !== 0, want: { mean: want, worst: 0.12 + 2 * want, free: 0.2 }, opts: [...(DEF && d >= 0.55 ? [-14] : []), -6, 0, 6, 13, 21, 30, 40], walk: [0, 5, 10, 16, 23, 31, 40],
        make: add => { const q = walls(add); if (!q) return null; const zz = { map: q.map, mode: "swing", presses: [], free: q.free }; for (const kx of ["runFloor", "runMode", "runRoof", "runPost", "runShift"]) if (o[kx] != null) zz[kx] = o[kx];
          const w2 = GD.makeWorld(PR.level(zz, SJ).objects, header); return { q, air: m + add, w: w2, r: GD.run(w2, ev) }; },
        rate: u => FH.rate(GD, u.w, u.r, { mode: "swing", events: ev, a: T0, b: Math.min(u.r.path.length - 1, T0 + n), trials: 10, every: 60 }) }); }
    if (!cw) return null; if (PH) cw.phrases = PH.map(p => p.k + ":" + p.a + "-" + p.b + (p.off != null ? "=" + p.same + "~" + p.off : "")).join(" ");
    const pth = []; for (let i = 0; i < path.length; i += 8) pth.push([+path[i][0].toFixed(2), +(path[i][1] / 30 - 0.5).toFixed(2)]);
    return Object.assign(cw, { mode: "swing", dashOdds: DASHES, presses, path: pth, ...(zm < 1 ? { zoom: zm } : {}), gates: gates.map(g => ({ c: g.c, r: g.r, k: g.k, speed: g.speed })), clock: "base-speed" }); }
  // ---- the walls round the path (the grid way: o.smooth false)
  const yb = Array(W).fill(1e9), yt = Array(W).fill(-1e9);
  for (const [x, y] of path) for (let cc = Math.floor(x - 0.5 - 0.3); cc <= Math.floor(x + 0.5 + 0.3); cc++) if (cc >= 0 && cc < W) { yb[cc] = Math.min(yb[cc], y - 15); yt[cc] = Math.max(yt[cc], y + 15); }
  for (let cc = 0; cc < W; cc++) if (yb[cc] > yt[cc]) { yb[cc] = lo0 - 15; yt[cc] = hi0 + 15; }
  const gateAt = cc => gates.find(g => Math.abs(cc - g.c) <= 0);
  const nearGate = cc => gates.reduce((b, g) => Math.min(b, Math.abs(cc - g.c)), 99);
  // the limits per column in half rows: the floor surface stays under yb - margin, the ceiling over yt + margin; a wide
  // window away from gates (the corridor's walls go round the swing's whole swing, not each tick of it)
  const win = Math.round(mix(3, 2));
  const fLim = [], cLim = [], fHug = [], cHug = [];
  for (let cc = 0; cc < W; cc++) { const ng = nearGate(cc), mm = ng < 1 ? gm : ng < 3 ? (gm + m) / 2 : m, wr = ng < 3 ? 0 : win;
    let b = 1e9, t = -1e9; for (let k = cc - (ng < 1 ? 0 : 1); k <= cc + (ng < 1 ? 0 : 1); k++) if (k >= 0 && k < W) { b = Math.min(b, yb[k]); t = Math.max(t, yt[k]); }
    fLim.push(Math.floor((b - mm) / 15)); cLim.push(Math.ceil((t + mm) / 15));
    let bw = 1e9, tw = -1e9; for (let k = cc - wr; k <= cc + wr; k++) if (k >= 0 && k < W) { bw = Math.min(bw, yb[k]); tw = Math.max(tw, yt[k]); }
    fHug.push(ng < 1 ? 10 : ng < 3 ? 3 : 1); cHug.push(fHug[cc]);
    fLim[cc] = Math.min(fLim[cc], Math.floor((bw - mm) / 15)); cLim[cc] = Math.max(cLim[cc], Math.ceil((tw + mm) / 15)); }
  // the entry columns: the floor stands at the entry (cols 0-1 hold the join's floor)
  const fLo = 2 * bandLo + 2, fHi = 2 * (H - 3), cLo = 2, cHi = 2 * H - 2 * (bandLo + 3);
  const fl = surface(W, fLim.map((v, c) => c < 2 ? Math.max(v, 2 * e) : clamp(v, fLo, fHi)), fHug, fLo, fHi, { start: 2 * e });
  const cl = surface(W, cLim.map(v => clamp(2 * H - v, cLo, cHi)), cHug, cLo, cHi, {});
  if (!fl || !cl) return fail(5);
  const ceil = cl.map(v => 2 * H - v);
  if (process.env.SMOOTHDBG) for (const g of gates) console.error("gate", g.c, g.k, "yt", yt.slice(g.c - 3, g.c + 4).map(Math.round).join(","), "cLim", cLim.slice(g.c - 3, g.c + 4).join(","), "ceil", ceil.slice(g.c - 3, g.c + 4).join(","), "| yb", yb.slice(g.c - 3, g.c + 4).map(Math.round).join(","), "fLim", fLim.slice(g.c - 3, g.c + 4).join(","), "fl", fl.slice(g.c - 3, g.c + 4).join(","));   // ceiling underside at each column edge, half rows
  for (let k = 0; k <= W; k++) if (ceil[k] - fl[k] < 4) return fail(6);   // two rows at least everywhere
  const G = grid(W, H);
  drawWall(G, fl, W, H, bandLo, false); drawWall(G, ceil, W, H, bandLo, true);
  G.box(0, 1, 0, e - 1);
  if (bandLo > 0) for (let cc = 0; cc < W; cc++) if (G.rows()[H - bandLo][cc] === ".") G.put(cc, bandLo - 1, "#");
  // ---- spikes on flat stretches the path clears (hazard rows: the floor's top cell row, the ceiling's under-row)
  const rowsNow = () => G.rows(), at = (cc, r) => r < 0 ? "#" : r >= H ? "#" : rowsNow()[H - 1 - r][cc];
  const every = d < 0.35 ? 3 : 2;
  for (let cc = 3; cc < W - 3; cc++) { if (nearGate(cc) < 2) continue;
    if (fl[cc] === fl[cc + 1] && fl[cc] % 2 === 0 && (cc % every === 0)) { const r = fl[cc] / 2; if (r > bandLo && r < H && at(cc, r) === "." && Math.min(yb[cc - 1], yb[cc], yb[cc + 1]) - (r * 30 + 21) > m * 0.6 + 6) G.put(cc, r, "^"); }
    if (ceil[cc] === ceil[cc + 1] && ceil[cc] % 2 === 0 && (cc % every === 1)) { const r = ceil[cc] / 2 - 1; if (r >= 0 && r < H - 1 && at(cc, r) === "." && (r * 30 + 9) - Math.max(yt[cc - 1], yt[cc], yt[cc + 1]) > m * 0.6 + 6) G.put(cc, r, "v"); } }
  for (const [c, r, ch] of portals) { if (ch === "G" || ch === "N") { for (let q = r - 1; q <= r + 1; q++) if (q >= 0 && q < H && at(c, q) === ".") G.put(c, q, ch); } else if (at(c, r) === ".") G.put(c, r, ch); }
  const presses = taps.map(t => { const at = +((t - T0) * dx0 / 30).toFixed(4); return held.has(t) ? [at, +((t + held.get(t) - T0) * dx0 / 30).toFixed(4)] : at; });
  const pth = []; for (let i = 0; i < path.length; i += 8) pth.push([+path[i][0].toFixed(2), +(path[i][1] / 30 - 0.5).toFixed(2)]);
  return { map: G.rows(), mode: "swing", presses, path: pth, gates: gates.map(g => ({ c: g.c, r: g.r, k: g.k, speed: g.speed })), clock: "base-speed" };
}

// ROOM FOR A FASTER STRETCH (2026-12-24, no difficulty spikes inside a piece): between a speed gate and the gate back the same corridor goes by
// quicker, so a hand has less time to correct in it (lib/difficulty.js FLY_SPEED): one 2x stretch made a Normal ship 7 times as hard as it was
// asked, a Hard swing 5.6 times. fastRoom(gates, base speed name) -> x => how many times the free room a column gets, 1 outside such a
// stretch, eased in and out over 3 columns. FAST_ROOM = the power of the speed ratio (0 = off).
const FAST_ROOM = +(typeof process !== "undefined" && process.env && process.env.GDLM_FASTROOM || 2), RATIO = { "0.5x": 0.807, "1x": 1, "2x": 1.243, "3x": 1.502, "4x": 1.849 };
function fastRoom(gates, base) { const g = gates.filter(q => q.speed).sort((a, b) => a.c - b.c), b0 = RATIO[base] || 1, runs = [];
  g.forEach((q, i) => { const r = (RATIO[q.speed] || b0) / b0; if (r > 1.001) runs.push({ a: q.c, b: g[i + 1] ? g[i + 1].c : 1e9, f: Math.pow(r, FAST_ROOM) }); });
  return x => runs.reduce((m, q) => Math.max(m, 1 + (q.f - 1) * Math.max(0, Math.min(1, Math.min(x - q.a, q.b - x) / 3 + 1))), 1); }
function curvedWalls(P) {
  const { W, H, bandLo, e, path, gates, m, gm, mix, clamp, grid, portals, GD, lo0, hi0 } = P;
    const K = 6, N = W * K + 1, xs = i => i / K, NEAR = 0.62;   // samples every 5 units; the player's half width + a bit
    const bot = Array(N).fill(1e9), top = Array(N).fill(-1e9);
    for (const [x, y] of path) { const i0 = Math.max(0, Math.ceil((x - NEAR) * K)), i1 = Math.min(N - 1, Math.floor((x + NEAR) * K));
      for (let i = i0; i <= i1; i++) { bot[i] = Math.min(bot[i], y - 15); top[i] = Math.max(top[i], y + 15); } }
    for (let i = 0; i < N; i++) if (bot[i] > top[i]) { bot[i] = lo0 - 15; top[i] = hi0 + 15; }
    const ngOf = x => gates.reduce((b, g) => Math.min(b, Math.abs(x - g.c)), 99), fast = P.fast || (() => 1);
    const mmOf = x => { const ng = ngOf(x); return ng < 0.7 ? gm : ng < 3 ? gm + (m - gm) * (ng - 0.7) / 2.3 : m; };
    // the hard limit (path envelope minus the margin) and the wanted line (the envelope over a window: the walls go round the
    // swing's whole swing, pinching in only at the gates)
    const win = Math.round(mix(2.2, 1.2) * K), limF = [], limC = [], tF = [], tC = [];
    for (let i = 0; i < N; i++) { const mm = mmOf(xs(i)), wr = ngOf(xs(i)) < 2.5 ? 0 : win; let b = 1e9, t = -1e9;
      for (let k = i - wr; k <= i + wr; k++) if (k >= 0 && k < N) { b = Math.min(b, bot[k]); t = Math.max(t, top[k]); }
      limF.push(bot[i] - mm); limC.push(top[i] + mm); tF.push(b - mm); tC.push(t + mm); }
    // CONSISTENT CORRIDORS (Evgeni 2026-12-12 on the first smooth page: "we can make very consistent corridors with the same
    // heights or close"): the walls stand one fixed gap apart, round a centre line that is the path's middle smoothed over
    // P.centreWin columns; the gap is the widest the path needs anywhere off the gates (+ the margin). Gates still pinch in.
    // (P.phases = [{a, b, win, add}]: a corridor made of phrases, tools/flyphrases.js: each has its own centre window -- a snake or a
    // level hall -- and its own gap; both ease into the next one's)
    if (P.consistent) { const line = win => { const cw = Math.max(1, Math.round(win * K)); let c = bot.map((b, i) => (b + top[i]) / 2);
        for (let pass = 0; pass < 3; pass++) { const q = c.slice(); for (let i = 0; i < N; i++) { let sum = 0, n = 0; for (let k = i - cw; k <= i + cw; k++) if (k >= 0 && k < N) { sum += c[k]; n++; } q[i] = sum / n; } c = q; } return c; };
      const F = P.phases, wOf = F && F.map(p => xs2 => Math.max(0, Math.min(1, Math.min(xs2 - p.a, p.b - xs2) / 3 + 0.5))), wt = i => { const w = wOf.map((f, j) => (j === 0 && xs(i) < F[0].b - 1.5) || (j === F.length - 1 && xs(i) > F[j].a + 1.5) ? 1 : f(xs(i))), t = w.reduce((a, b) => a + b, 0) || 1; return w.map(v => v / t); };
      let c; if (F) { const L = new Map(); for (const p of F) if (!L.has(p.win)) L.set(p.win, line(p.win)); c = bot.map((_, i) => wt(i).reduce((v, w, j) => v + (w ? w * L.get(F[j].win)[i] : 0), 0)); } else c = line(P.centreWin);
      // the gap: what the path needs at 90% of the corridor (where it needs more -- a steep turn at a slow speed -- the hard
      // limit bulges the wall out there alone, so one spot doesn't widen the whole corridor)
      const need = []; for (let i = 0; i < N; i++) if (ngOf(xs(i)) > 2.5 && xs(i) > (P.graceTo || 0)) need.push(Math.max(top[i] - c[i], c[i] - bot[i])); need.sort((a, b) => a - b);
      let half = Math.max(P.minHalf || 0, need.length ? need[Math.floor(need.length * (P.gapQ ?? 0.9))] : 0) + (P.halfAdd || 0);   // (P.minHalf: the tier's open rows, g181; P.halfAdd: air past what the flight needs, g204)
      const halfs = F && F.map(p => { const v = []; for (let i = 0; i < N; i++) if (xs(i) >= p.a && xs(i) < p.b && ngOf(xs(i)) > 2.5 && xs(i) > (P.graceTo || 0)) v.push(Math.max(top[i] - c[i], c[i] - bot[i])); v.sort((a, b) => a - b); return Math.max(p.min ?? P.minHalf ?? 0, v.length > 6 ? v[Math.floor(v.length * (P.gapQ ?? 0.9))] : half) + (P.halfAdd || 0) + (p.add || 0); });
      for (let i = 0; i < N; i++) { if (F) half = wt(i).reduce((v, w, j) => v + w * halfs[j], 0); const ng = ngOf(xs(i)), h = ng < 2.5 ? Math.max(top[i] - c[i], c[i] - bot[i]) + (half - Math.max(top[i] - c[i], c[i] - bot[i])) * Math.max(0, (ng - 0.7) / 1.8) : half;
        const wf = (h + mmOf(xs(i)) - 15) * fast(xs(i)) + 15;   // (a faster stretch: the same time to correct, not the same room)
        tF[i] = Math.min(limF[i], c[i] - wf); tC[i] = Math.max(limC[i], c[i] + wf); } }
    // (P.bulge: points the walls also stay clear of, without widening the corridor's one gap -- a gate's wrong presses, tools/smoothship.js)
    let bulgeLo = null, bulgeHi = null; if (P.bulge && P.bulge.length) { const b = Array(N).fill(1e9), u = Array(N).fill(-1e9); for (const [x, y] of P.bulge) for (let i = Math.max(0, Math.ceil((x - NEAR) * K)); i <= Math.min(N - 1, Math.floor((x + NEAR) * K)); i++) { b[i] = Math.min(b[i], y - 15); u[i] = Math.max(u[i], y + 15); }
      for (let i = 0; i < N; i++) if (b[i] < u[i]) { limF[i] = Math.min(limF[i], b[i] - gm); limC[i] = Math.max(limC[i], u[i] + gm); tF[i] = Math.min(tF[i], limF[i]); tC[i] = Math.max(tC[i], limC[i]); } bulgeLo = b; bulgeHi = u; }
    const PULL = P.consistent ? 0.3 : 0.03;
    const yLo = P.yLo ?? bandLo * 30 + 8, yHi = P.yHi ?? H * 30 - 8, eY = e * 30;   // inside the band; the entry floor's top
    // (where a wrong press falls to the band's own floor -- P.bulge -- the wall goes under that floor, so the ship slides on GD's band there as
    // it does on the band's roof, and does not meet the wall's saws 8 units over it; it comes back up no steeper than the walls ever are)
    const yL = Array(N).fill(yLo); if (bulgeLo) { for (let i = 0; i < N; i++) if (bulgeLo[i] - gm < yLo) yL[i] = bulgeLo[i] - gm; const S = 0.75 * 30 / K; for (let i = 1; i < N; i++) yL[i] = Math.min(yL[i], yL[i - 1] + S); for (let i = N - 2; i >= 0; i--) yL[i] = Math.min(yL[i], yL[i + 1] + S); }
    const smooth = (lim, t, sgn) => { let f = t.map((v, i) => sgn * Math.min(sgn * v, sgn * lim[i]));
      for (let it = 0; it < 600; it++) { const g = f.slice();
        for (let i = 1; i < N - 1; i++) { const v = (1 - PULL) * (f[i - 1] + f[i + 1]) / 2 + PULL * t[i]; g[i] = sgn > 0 ? Math.min(lim[i], v) : Math.max(lim[i], v); }
        g[0] = sgn > 0 ? Math.min(lim[0], g[1]) : Math.max(lim[0], g[1]); g[N - 1] = sgn > 0 ? Math.min(lim[N - 1], g[N - 2]) : Math.max(lim[N - 1], g[N - 2]); f = g; }
      return f; };
    // the entry: the floor comes off the join's floor (top e*30 at columns 0-1) and the roof off the band's roof
    for (let i = 0; i <= 2 * K; i++) { limF[i] = Math.min(limF[i], i <= 2 * K ? eY + (limF[i] - eY) * Math.max(0, (i - K) / K) : limF[i]); }
    // (P.graceTo / graceTop, g177: over the way in's grace stretch the roof may stand above the band's top, so a held ship that
    // rises to it slides on GD's band roof instead of hitting the wall's hidden saws -- tools/smoothship.js)
    let fl = smooth(limF, tF, 1).map((v, i) => clamp(v, yL[i], yHi - 48)), cl = smooth(limC, tC, -1).map((v, i) => clamp(v, yLo + 48, P.graceTop && xs(i) <= (P.graceTo || 0) ? Math.max(yHi, P.graceTop) : yHi));
    for (let i = 0; i <= K * 2; i++) fl[i] = Math.min(fl[i], i <= K ? eY : fl[i]);
    // NO HOOKS IN A CURVE (2026-12-23): where the room asked for ends at once (the way in's grace stretch, a gate) the wall used to snap
    // back in a column. The walls only ever open here: no steeper than MAXS, then rounded, never past what the flight needs
    if (P.consistent) { const MAXS = 0.75 * 30 / K;
      for (let i = 1; i < N; i++) { cl[i] = Math.max(cl[i], cl[i - 1] - MAXS); fl[i] = Math.min(fl[i], fl[i - 1] + MAXS); }
      for (let i = N - 2; i >= 0; i--) { cl[i] = Math.max(cl[i], cl[i + 1] - MAXS); if (i > 2 * K) fl[i] = Math.min(Math.max(limF[i], yL[i]), Math.max(Math.min(fl[i], fl[i + 1] + MAXS), fl[2 * K] - MAXS * (i - 2 * K))); }
      // (rounded freely, then moved off by a smooth bump wherever that touched the limit, so a limit never leaves a corner)
      const round = (f, lim, sgn, a) => { let q = f.slice(); for (let it = 0; it < 40; it++) { const t = q.slice(); for (let i = a + 1; i < N - 1; i++) t[i] = (q[i - 1] + 2 * q[i] + q[i + 1]) / 4; q = t; }
        const w = 9, at = (v, i) => v[Math.max(0, Math.min(N - 1, i))], over = q.map((v, i) => Math.max(0, sgn * (v - lim[i])));
        const mx = over.map((_, i) => { let m = 0; for (let k = -w; k <= w; k++) m = Math.max(m, at(over, i + k)); return m; });
        let b = mx; for (let pass = 0; pass < 2; pass++) { const h = pass ? 4 : 5; b = b.map((_, i) => { let t = 0; for (let k = -h; k <= h; k++) t += at(b, i + k); return t / (2 * h + 1); }); }
        return q.map((v, i) => i <= a ? f[i] : v - sgn * b[i]); };
      const l1 = limF.map((v, i) => Math.max(v, yL[i])); fl = round(fl, l1, 1, 2 * K).map((v, i) => Math.max(yL[i], Math.min(v, l1[i])));
      cl = round(cl, limC, -1, 0).map((v, i) => Math.max(v, limC[i]));
      // THE ROOF STAYS UNDER THE BAND'S OWN EDGE (2026-12-24: rounded, it stood 12-15 units over GD's unseen band roof, so a held swing rode that
      // past 22 presses): past the way in's grace, and but for a gate's wrong presses (P.bulge), which need the band's roof to live on. It
      // bends into the edge over 20 units, no corner
      const yU = Array.from({ length: N }, (_, i) => P.graceTop && xs(i) <= (P.graceTo || 0) ? Math.max(yHi, P.graceTop) : bulgeHi && bulgeHi[i] + gm > yHi ? bulgeHi[i] + gm + 8 : yHi);
      for (let i = 1; i < N; i++) yU[i] = Math.max(yU[i], yU[i - 1] - MAXS); for (let i = N - 2; i >= 0; i--) yU[i] = Math.max(yU[i], yU[i + 1] - MAXS);
      const under = (v, i) => { const h = Math.max(0, 20 - Math.abs(v - yU[i])) / 20; return Math.min(v, yU[i]) - h * h * 5; }; cl = cl.map(under); for (let i = 0; i < N; i++) limC[i] = under(limC[i], i);
      // the entry floor rolls over into the corridor, no corner where it ends (each step 1.2 units steeper than the last, where the flight leaves room)
      for (let k = 1, y = fl[2 * K], st = 0; k < 2 * K; k++) { st = Math.min(st + 1.2, MAXS); y -= st; const i = 2 * K + k; if (fl[i] >= y) break; fl[i] = Math.min(y, l1[i]); } }
    // THE WAY OUT LANDS ON WHOLE BLOCK ROWS (Evgeni 2026-12-23, the full Hellgate: "there are like weird holes when the join /
    // restructuring happens ... we can do this connection between structures of ship and something better"): the curve used to stop
    // wherever the flight ended, and the join's blocks began up to a row and a half off it behind a one-wide pillar. Over the last
    // columns both walls ease onto a row's edge and stand level there, so the block structure carries the line on. P.exitFloor /
    // exitRoof = the rows the next structure has (tools/swapsection.js, typebuild); else the nearest ones the flight leaves room for
    { const flat = Math.round(1.5 * K), ease = Math.round((P.exitEase ?? 5) * K), end = N - 1, tail = a => a.slice(end - flat);
      // (the floor comes right up under the flight, to 16 units of it, off the tier's wider air: left where the open corridor had it, up to
      // 4 rows down, the join had to climb from there to the next piece's floor -- 6 columns, 1.6 s with no click ship -> swing, 2026-12-23;
      // the ship's corridors only: a swing climbing out of its last dip needs the air, tests/flybench.js: 94% of imperfect hands died there)
      const snug = !!P.exitSnug; if (P.exitFloor == null && snug) for (let i = Math.max(0, end - flat - ease); i <= end; i++) { const u = Math.min(1, (i - (end - flat - ease)) / ease), k = u * u * (3 - 2 * u); limF[i] += Math.max(0, bot[i] - 16 - limF[i]) * k; }
      const rf = P.exitFloor != null ? P.exitFloor * 30 : Math.max(snug ? bandLo * 30 : -1e9, Math.floor((Math.min(...(snug ? [] : [fl[end]]), ...tail(limF)) + 0.01) / 30) * 30), rc = P.exitRoof != null ? P.exitRoof * 30 : Math.ceil((Math.max(cl[end], ...tail(limC)) - 0.01) / 30) * 30;
      for (let i = Math.max(0, end - flat - ease); i <= end; i++) { const u = Math.min(1, (i - (end - flat - ease)) / ease), k = u * u * (3 - 2 * u);
        fl[i] = Math.min(limF[i], fl[i] + (rf - fl[i]) * k); cl[i] = Math.max(limC[i], cl[i] + (rc - cl[i]) * k); }
      // (where the flight held the wall off the row till late, the corner onto the row is rounded, on the open side only)
      for (let it = 0; it < 12; it++) { const f2 = fl.slice(), c2 = cl.slice(); for (let i = Math.max(1, end - flat - ease); i < end - 4; i++) { f2[i] = Math.min(fl[i], (fl[i - 1] + 2 * fl[i] + fl[i + 1]) / 4); c2[i] = Math.max(cl[i], (cl[i - 1] + 2 * cl[i] + cl[i + 1]) / 4); } fl = f2; cl = c2; } }
    for (let i = 0; i < N; i++) { if (fl[i] > limF[i] + 0.01 && fl[i] > yL[i] + 0.01) return fail(11); if (cl[i] < limC[i] - 0.01 && cl[i] < yHi - 0.01) return fail(12); if (cl[i] - fl[i] < 30 + 2 * gm - 1) return fail(13); }
    // the objects, x / y in units from the piece's corner
    const free = [], CH = { fill: 890, edge: 891, line: 892 }, SAW = 1705, SR = GD.objInfo(SAW).r || 32.3;
    const sq = (x, y, w, h, deg, ch, z) => free.push({ id: 211, x: +x.toFixed(2), y: +y.toFixed(2), rot: +deg.toFixed(2), props: { 21: String(ch), 128: (w / 30).toFixed(3), 129: (h / 30).toFixed(3), 24: String(z), 25: "0" } });
    const wall = (f, up) => {   // up: the open side is above (a floor)
      const S = 2;   // samples per deco strip (10 units)
      for (let i = 0; i + S < N; i += S) { const xa = xs(i) * 30, ya = f[i], xb = xs(i + S) * 30, yb2 = f[i + S], len = Math.hypot(xb - xa, yb2 - ya),
          ang = Math.atan2(yb2 - ya, xb - xa), deg = -ang * 180 / Math.PI, nx = -Math.sin(ang) * (up ? 1 : -1), ny = Math.cos(ang) * (up ? 1 : -1),
          mx = (xa + xb) / 2, my = (ya + yb2) / 2;
        // a skin turned to the curve right under it, and a plain upright column from the band's edge up under the skin
        sq(mx - nx * 12, my - ny * 12, len + 3, 24, deg, CH.fill, -1);
        const c0 = up ? bandLo * 30 : Math.max(ya, yb2) + 10, c1 = up ? Math.min(ya, yb2) - 10 : H * 30;
        if (c1 - c0 > 1) sq(mx, (c0 + c1) / 2, xb - xa + 1, c1 - c0, 0, CH.fill, -1);
        sq(mx - nx * 2.5, my - ny * 2.5, len + 1.5, 5, deg, CH.edge, 3);
        sq(mx - nx * 16, my - ny * 16, len + 1.5, 2.5, deg, CH.line, 1);
        // PANELS like the block structures' (Evgeni 2026-12-14 on Hellgate's smooth ship: "there is no deco, its just ugly"): a
        // second inline deeper in, and a rib across both every 60 units of curve, so the wall reads as built, in the structures'
        // palette (tools/structdeco.js recolours 890-892 by the section's look)
        sq(mx - nx * 44, my - ny * 44, len + 1.5, 2.5, deg, CH.line, 1);
        if (i % 12 === 0) sq(mx - nx * 30, my - ny * 30, 2.5, 28, deg, CH.line, 1); }
      // the hitbox: hidden saws, their top on the curve (along the normal), every 18 units of arc
      let acc = 18; for (let i = 0; i + 1 < N; i++) { const xa = xs(i) * 30, ya = f[i], xb = xs(i + 1) * 30, yb2 = f[i + 1], len = Math.hypot(xb - xa, yb2 - ya);
        acc += len; if (acc < 18) continue; acc = 0;
        const ang = Math.atan2(yb2 - ya, xb - xa), nx = -Math.sin(ang) * (up ? 1 : -1), ny = Math.cos(ang) * (up ? 1 : -1);
        free.push({ id: SAW, x: +(xa - nx * SR).toFixed(2), y: +(ya - ny * SR).toFixed(2), rot: 0, props: { 135: "1" } }); } };
    wall(fl, true); wall(cl, false);
    // the grid keeps the join's floor at the entry, the last column's floor / roof (the exit join reads them) and the portals
    const G = grid(W, H); G.box(0, 1, 0, e - 1);
    const lastF = Math.floor(fl[N - 1] / 30 + 0.001), lastC = Math.ceil(cl[N - 1] / 30 - 0.001);
    for (let r = bandLo; r < lastF; r++) G.put(W - 1, r, "#"); for (let r = lastC; r < H; r++) G.put(W - 1, r, "#");
    const at = (cc, r) => r < 0 || r >= H ? "#" : G.rows()[H - 1 - r][cc];
    for (const [c, r, ch] of portals) { if (ch === "G" || ch === "N") { for (let q = r - 1; q <= r + 1; q++) if (q >= 0 && q < H && at(c, q) === ".") G.put(c, q, ch); } else if (at(c, r) === ".") G.put(c, r, ch); }
    const gaps = cl.map((v, k) => v - fl[k]).filter((v, k) => ngOf(xs(k)) > 3 && xs(k) > Math.max(2, P.graceTo ? P.graceTo + 4 : 0) && xs(k) < W - 6.5);   // (not the way in's grace room, g177)
    return { map: G.rows(), free, colours: { 890: [38, 50, 118], 891: [140, 220, 255], 892: [70, 110, 190] }, curves: { floor: fl, roof: cl, step: 1 / K },
      gap: gaps.length ? { min: Math.round(Math.min(...gaps)), max: Math.round(Math.max(...gaps)) } : null }; }

// THE SURFACE: heights at the W + 1 column edges in half rows (a floor; a ceiling is passed upside down), each column one of
// flat, a 2:1 slope half (+-1; they come in pairs from a whole row), or a 45-degree slope (+-2 from a whole row). Hard limit:
// the surface over column c stays at or under lim[c] (both its edges). Cost: hug[c] x (lim - height) for being far under the
// path's envelope, + the change of slope squared (flat -> 2:1 -> 45 costs 2, flat -> 45 costs 4: the bend is spread). DP over
// (height, last step). o.start: the first edge's height (the entry floor), else free.
function surface(W, lim, hug, lo, hi, o) {
  const STEPS = [-2, -1, 0, 1, 2], NS = STEPS.length, NH = hi - lo + 1, INF = 1e18;
  if (NH <= 0) return fail(7);
  const idx = (h, si) => (h - lo) * NS + si;
  let cost = new Float64Array(NH * NS).fill(INF); const back = [];
  for (let h = lo; h <= hi; h++) if (h % 2 === 0 && (o.start == null || h === clamp2(o.start, lo, hi))) cost[idx(h, 2)] = 0;
  if (o.start != null && !cost.some(v => v < INF)) for (let h = lo; h <= hi; h++) if (h % 2 === 0) cost[idx(h, 2)] = Math.abs(h - o.start) * 50;
  for (let c = 0; c < W; c++) { const nx = new Float64Array(NH * NS).fill(INF), bk = new Int32Array(NH * NS).fill(-1);
    for (let h = lo; h <= hi; h++) for (let si = 0; si < NS; si++) { const v = cost[idx(h, si)]; if (v >= INF) continue; const sp = STEPS[si];
      for (let sj = 0; sj < NS; sj++) { const st = STEPS[sj], h2 = h + st; if (h2 < lo || h2 > hi) continue;
        if (h % 2 !== 0 && st !== sp) continue;                 // the second half of a 2:1 slope
        if (Math.abs(st) === 2 && h % 2 !== 0) continue;        // a 45 starts on a whole row
        if (c === 0 && st !== 0 && o.start != null) continue;   // the entry column is flat
        if (Math.max(h, h2) > lim[c]) continue;
        const nv = v + hug[c] * (lim[c] - Math.max(h, h2)) + 1.2 * (st - sp) * (st - sp) + (st ? 0.3 : 0);
        const j = idx(h2, sj); if (nv < nx[j]) { nx[j] = nv; bk[j] = idx(h, si); } } }
    cost = nx; back.push(bk); }
  let best = -1, bv = INF; for (let h = lo; h <= hi; h++) if (h % 2 === 0) for (let si = 0; si < NS; si++) if (cost[idx(h, si)] < bv) { bv = cost[idx(h, si)]; best = idx(h, si); }
  if (best < 0) return fail(8);
  const hs = Array(W + 1); let j = best;
  for (let c = W; c >= 1; c--) { hs[c] = Math.floor(j / NS) + lo; j = back[c - 1][j]; if (j < 0 && c > 1) return fail(9); }
  hs[0] = j >= 0 ? Math.floor(j / NS) + lo : hs[1];
  return hs; }
const clamp2 = (v, a, b) => Math.max(a, Math.min(b, v));

// a surface (half-row heights at column edges) -> map letters. Floor: blocks from the band's foot up to the surface's lower
// edge, a slope cell where it changes. Ceiling: the same upside down (7 r for 45s, e f / g h for 2:1).
function drawWall(G, hs, W, H, bandLo, ceil) {
  for (let c = 0; c < W; c++) { const a = hs[c], b = hs[c + 1];
    if (!ceil) { const lowRow = Math.floor(Math.min(a, b) / 2);   // the row the slope cell sits in (flat: none)
      for (let r = bandLo; r < lowRow; r++) G.put(c, r, "#");
      if (a === b) { if (a % 2) return fail(10); continue; }
      if (b - a === 2) G.put(c, a / 2, "/"); else if (a - b === 2) G.put(c, b / 2, "\\");
      else if (b - a === 1) G.put(c, Math.floor(a / 2), a % 2 === 0 ? "a" : "b");
      else if (a - b === 1) G.put(c, Math.floor(b / 2), a % 2 === 0 ? "d" : "c"); }
    else { const hiRow = Math.ceil(Math.max(a, b) / 2);   // the ceiling's solid starts at this row (slope cell just under it)
      for (let r = hiRow; r < H; r++) G.put(c, r, "#");
      if (a === b) continue;
      if (a - b === 2) G.put(c, b / 2, "7"); else if (b - a === 2) G.put(c, a / 2, "r");
      else if (a - b === 1) G.put(c, Math.floor(b / 2), a % 2 === 0 ? "e" : "f");   // falling: from a whole row a down half a row (anchor), then the tail
      else if (b - a === 1) G.put(c, Math.floor(a / 2), a % 2 === 1 ? "h" : "g"); } } }

module.exports = { make, surface, drawWall, curvedWalls, fastRoom };

if (require.main === module) {
  const a = process.argv.slice(2), arg = (k, d) => { const i = a.indexOf("--" + k); return i >= 0 ? a[i + 1] : d; };
  const SG = require("./sectiongen.js"), cmd = a[0] || "show";
  if (cmd === "show") { const z = SG.make("smoothswing", { seed: +arg("seed", 1), cols: +arg("cols", 60), tier: arg("tier", "hard"), bpm: arg("bpm") ? +arg("bpm") : undefined });
    if (!z) { console.log("no piece"); process.exit(1); }
    console.log(z.map.join("\n")); console.log("presses", JSON.stringify(z.presses)); console.log("gates", JSON.stringify(z.gates)); console.log("planOk", z.planOk, z.planDies ? JSON.stringify(z.planDies) : ""); }
  else if (cmd === "sweep") { const [s0, s1] = String(arg("seeds", "1-8")).split("-").map(Number), tiers = arg("tiers", "easy,normal,hard,harder").split(",");
    let ok = 0, n = 0; for (const tier of tiers) for (let sd = s0; sd <= (s1 || s0); sd++) { const t = Date.now(); const z = SG.make("smoothswing", { seed: sd, cols: +arg("cols", 60), tier });
      n++; const good = z && z.planOk !== false; if (good) ok++;
      console.log(`${tier} seed ${sd}: ${z ? (good ? "clears" : "DIES " + JSON.stringify(z.planDies)) : "no piece"}  presses ${z ? z.presses.length : 0}  gates ${z ? z.gates.map(g => g.k + (g.speed ? ":" + g.speed : "")).join(" ") : ""}  ${Date.now() - t} ms`); }
    console.log(`${ok}/${n} clear`); }
}
