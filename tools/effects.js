// tools/effects.js -- music-synced visual effects written straight into a level (EFFECTS.md).
//   const FX = require("./effects.js");
//   const ctx = FX.context({ path, grid, notes });       // path: a zero-press GD.run path; grid {t0, period}; notes [{t, strength}]
//   objects.push(...FX.ring(ctx, { t0: 20, t1: 27 }));   // every effect: (ctx, {t0, t1, ...params}) -> GD objects
//   objects.push(...ctx.prelude());                      // once, at the end: hides the effects' groups at the level start
//   header = ctx.header(header);                         // once: the effects' colour channels in the header (kS38)
// `node tools/effects.js` lists the effects with their parameters.
//
// Evgeni (2026-11-26): "i want to gain the controls, my imagination is not strong enough yet. from dancing blocks on the
// screen, to small glows along the path with clouds around us to a dancing circle around us pulsing to the song". Mainly for
// AUTO levels (no click: the path is known in advance, so an effect can be timed to the player's exact position on a note).
//
// Rules every effect keeps:
// - Deco only: every object is decoration (no hitbox) or a trigger; groups are only ever on effect objects, so a move /
//   toggle never touches gameplay. tests/effects.js checks the zero-press run is the same with and without the effects.
// - Triggers fire when the player's x passes theirs; "at time t" means at the x the player has at t (ctx.xAt, from the run),
//   so speed portals and pads are taken into account.
// - Trusted triggers first: alpha 1007, move 901 (incl. lock to player / camera), rotate 1346, scale 2067, toggle 1049,
//   colour 899. Pulse 1006 only in `pulseFlash`, labelled untested (Evgeni does not trust pulse yet).
// - Trigger keys checked against 8 rated 2.2 community levels (EFFECTS.md "Trigger keys").
// - Groups 2001-3999 and colour channels 800-849 are this toolkit's (signature 960+ / 976-996, decofx 1201+ / 950-957,
//   blockart 900-911, decoart 700-799, groups 1101-1111).
"use strict";
const K = require("./scenekit.js");
const TPS = 240;
const r3 = v => String(Math.round(v * 1000) / 1000);

// ------------------------------------------------------------------ triggers (keys: EFFECTS.md "Trigger keys")
const LOCK_MIN_X = 250;
const T = {
  alpha: (x, g, to, secs) => K.trig(1007, x, { 51: String(g), 35: r3(to), 10: r3(secs) }),
  // move by (dx, dy) units over secs; easing 0 none, 1 in-out, 2 in, 3 out, ... 13 sine in-out, 14 sine in, 15 sine out
  move: (x, g, dx, dy, secs, ease = 0) => K.trig(901, x, { 51: String(g), 28: r3(dx), 29: r3(dy), 10: r3(secs), 30: String(ease), 85: "2" }),
  // follow the player's x / y (58 / 59) for secs; mod 1 = moves with the player, 0.5 = half as much (143 / 144)
  lockPlayer: (x, g, secs, o = {}) => K.trig(901, x, Object.assign({ 51: String(g), 28: "0", 29: "0", 10: r3(secs), 85: "2" },
    o.x !== false ? { 58: "1", 143: r3(o.modX ?? 1) } : {}, o.y ? { 59: "1", 144: r3(o.modY ?? 1) } : {})),
  // follow the camera's x / y (141 / 142): the group keeps its place on the screen (mod < 1: a slow far layer)
  // Never before ~0.8 s of the level (x 250 at 1x): GD parks the camera ~0.65 s on the FIRST attempt and a lock fired then
  // keeps the wrong offset, its group off screen on that attempt (EFFECTS.md "parked"; Hellgate lives v6, GDLM 87 run 2;
  // tools/earlylock.js finds them). An earlier lock is moved to LOCK_MIN_X and shortened by the time it lost.
  lockCamera: (x, g, secs, o = {}) => { const x2 = Math.max(x, LOCK_MIN_X), s2 = Math.max(0.1, secs - (x2 - x) / 311.6);
    return K.trig(901, x2, Object.assign({ 51: String(g), 28: "0", 29: "0", 10: r3(s2), 85: "2" },
    o.x !== false ? { 141: "1", 143: r3(o.modX ?? 1) } : {}, o.y !== false ? { 142: "1", 144: r3(o.modY ?? 1) } : {})); },
  // slow motion (GD time warp 1935, key 120 = the time scale): from x on, everything runs at `scale` (player, move triggers),
  // until another warp. Evgeni 2026-11-30: in a no-gameplay visual moment (a hit, a hand-over) slow down so the details read.
  // GD keeps the song at full speed, so the music runs ahead by secs x (1/scale - 1) after it: sync what follows to that.
  // on death (GD 2.2's 1812): when the player dies, toggle group g on (o.off: off). Never in the sim or the viewer (they show no death).
  onDeath: (x, g, o = {}) => K.trig(1812, x, { 51: String(g), 56: o.off ? "0" : "1" }),
  timeWarp: (x, scale) => K.trig(1935, x, { 120: r3(scale) }),
  // turn by deg over secs about the centre group (71) or each object's own centre
  rotate: (x, g, deg, secs, o = {}) => K.rotate(x, g, deg, secs, o),
  // scale by (sx, sy) over secs about the centre group (71); o.div: divide instead (undo an earlier scale exactly)
  scale: (x, g, sx, sy, secs, o = {}) => K.trig(2067, x, Object.assign({ 51: String(g), 150: r3(sx), 151: r3(sy), 10: r3(secs), 30: String(o.ease || 0), 85: "2" },
    o.centre ? { 71: String(o.centre) } : {}, o.div ? { 153: "1", 154: "1" } : {})),
  toggle: (x, g, on) => K.toggle(x, g, on),
  colour: (x, ch, rgb, secs, opacity = 1) => K.colour(x, ch, rgb, secs, opacity),
  pulse: (x, target, rgb, fin, hold, fout, o = {}) => K.pulse(x, target, rgb, fin, hold, fout, o),
  zoom: (x, to, secs) => K.zoom(x, to, secs),
  // ---- the camera and the player (keys read from 583 rated 2.2 levels, EFFECTS.md "Camera and player triggers"; seen
  // in GD only -- our viewer does not draw them yet). Every camera trigger: 10 seconds, 30 easing, 85 rate (2).
  zoomE: (x, to, secs, ease = 0) => K.trig(1913, x, { 371: r3(to), 10: r3(secs), 30: String(ease), 85: "2" }),
  // camera rotate 2015: to deg (or BY deg with o.add, key 70); a continuous spin = add 360 re-fired every secs
  camRotate: (x, deg, secs, o = {}) => K.trig(2015, x, Object.assign({ 68: r3(deg), 10: r3(secs), 30: String(o.ease || 0), 85: "2" }, o.add ? { 70: "1" } : {})),
  // camera offset 1916: shift the view by (dx, dy) units (0, 0 = back to normal)
  // options 2899 at x < 0 (fires at load): hide GD's ground (161), its middle ground (195) and the "Attempt N" text (532);
  // keys matched from the 2.2081 decompile's field order against 3,104 options triggers in community levels (Rage Quit puts
  // 532:1 at x -2), 1 = on, -1 = off -- unconfirmed in our game until a probe run (DEPTH3D.md)
  hideGameUI: (x = -2, o = {}) => K.trig(2899, x, Object.assign({ 161: "1", 195: "1", 532: "1" }, o)),
  camOffset: (x, dx, dy, secs, ease = 0) => K.trig(1916, x, { 28: r3(dx), 29: r3(dy), 10: r3(secs), 30: String(ease), 85: "2" }),
  // shake 1520: strength 75 (1-5 in rated levels), for secs
  shake: (x, strength, secs) => K.trig(1520, x, { 75: r3(strength), 10: r3(secs) }),
  hidePlayer: x => K.trig(1612, x, {}),
  showPlayer: x => K.trig(1613, x, {}),
  trailOn: x => K.trig(32, x, {}),       // the ghost trail on / off (no keys)
  trailOff: x => K.trig(33, x, {}),
};

// Easing as rated 2.2 levels use it (EFFECTS.md "How rated levels move", 8 levels, 16k moves): exponential out (12) for
// hits, sine in-out (13) for drifts and settling, back out (18, a small overshoot) for accents. Plain ease in / out (2, 3)
// are rare there; ours used them in v1 and looked mechanical.
const E = { none: 0, hit: 12, settle: 13, pop: 18, sineOut: 15 };
// one hue -> the effect colours (never pure white: a near-white tinted by the hue, so effects sit in the level's palette)
function hsv(h, s, v) { const c = v * s, x = c * (1 - Math.abs((h / 60) % 2 - 1)), m = v - c; const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x]; return [r, g, b].map(q => Math.round((q + m) * 255)); }
function palette(hue = 265) {
  return { accent: hsv(hue % 360, 0.65, 1), warm: hsv((hue + 40) % 360, 0.55, 1), cool: hsv((hue + 320) % 360, 0.55, 1),
    light: hsv(hue % 360, 0.12, 1), soft: hsv(hue % 360, 0.35, 0.85), deep: hsv(hue % 360, 0.7, 0.35), bg: hsv(hue % 360, 0.75, 0.16) };
}

// ------------------------------------------------------------------ the context: time <-> x, notes, groups, channels
function context(o) {
  const p = o.path, g = o.grid || { t0: 0, period: 0.5 }, notes = (o.notes || []).slice().sort((a, b) => a.t - b.t);
  const last = p[p.length - 1], v = 311.58;
  const at = t => { const i = Math.round(t * TPS); return i < 0 ? p[0] : i < p.length ? p[i] : null; };
  const xAt = t => { const s = at(t); return s ? s.x : last.x + (t * TPS - p.length + 1) * v / TPS; };
  const yAt = t => { const s = at(t); return s ? s.y : last.y; };
  let nextGroup = o.group0 || 2001, nextCh = o.ch0 || 800; const ch0 = nextCh, shareCh = o.share ? new Map() : null;
  const chans = {}, hidden = new Set(), off = new Set();
  const ctx = {
    path: p, grid: g, xAt, yAt, v, pal: palette(o.hue), setHue(h) { this.pal = palette(h); },
    tAt: x => { let lo = 0, hi = p.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (p[m].x >= x) hi = m; else lo = m + 1; } return lo / TPS; },
    // beats (level times) in [t0, t1): every `every` beats, starting `phase` beats after the grid
    beats(t0, t1, every = 1, phase = 0) { const out = []; for (let k = Math.ceil((t0 - g.t0) / g.period / every - 1e-9) * every + phase; g.t0 + k * g.period < t1 - 1e-6; k += every) if (g.t0 + k * g.period >= t0 - 1e-6) out.push(g.t0 + k * g.period); return out; },
    // the song's notes in [t0, t1) at or above strength s, never two closer than gap
    notes(t0, t1, s = 0.5, gap = 0.12) { const out = []; for (const n of notes) if (n.t >= t0 && n.t < t1 && n.strength >= s && (!out.length || n.t - out[out.length - 1].t >= gap)) out.push(n); return out; },
    // where the player touched something: take-offs and landings (from the run's grounded flag)
    contacts(t0, t1) { const out = []; for (let i = Math.max(1, Math.round(t0 * TPS)); i < Math.min(p.length, t1 * TPS); i++) { const a = p[i - 1].grounded, b = p[i].grounded; if (a !== b) out.push({ t: i / TPS, x: p[i].x, y: p[i].y, kind: b ? "land" : "off" }); } return out; },
    group: () => nextGroup++,
    // a colour channel of the effects', defined in the header; blend = additive (glows)
    // v6 FamilyGuard: its scene ran from 860 into the signature's 973-989 and the ship's clouds came out in the sign's
    // colours; a context that runs into them says so loudly
    // a context made with share: true hands out ONE channel per colour (rgb + blend + opacity): HouseAdventure's tables, TV and
    // room ran out of GD's 999 channels with one per call (2026-12-04, the family-meal tables); never share a channel a colour
    // trigger will change -- pass o.own for those
    channel(rgb, o = {}) { const key = shareCh && !o.own ? `${(rgb || []).join(",")}|${!!o.blend}|${o.opacity ?? 1}` : null;
      if (key && shareCh.has(key)) return shareCh.get(key);
      const ch = nextCh++; if (key) shareCh.set(key, ch); if (ch === 973) console.warn(`!!! effects context: colour channels ran into the signature's 973-989 (from ch0 ${ch0}): start lower`); chans[ch] = { rgb, blend: !!o.blend, opacity: o.opacity ?? 1 }; return ch; },
    hideAtStart: gr => { hidden.add(gr); return gr; },     // alpha 0 from the first tick
    offAtStart: gr => { off.add(gr); return gr; },         // toggled off from the first tick
    // behind the start, so it acts on load: at x + 3 GD drew the group on the first frames (Evgeni 2026-11-28, held items
    // lab: "in the beginning i see the knife"); rated levels keep their start setup at x < 0 too (Rage Quit)
    prelude() { const x = (p[0].x || 0) - 15, out = []; for (const gr of hidden) out.push(T.alpha(x, gr, 0, 0)); for (const gr of off) out.push(T.toggle(x, gr, false)); return out; },
    header: h => K.channels(h, chans),
  };
  return ctx;
}
const D = (id, x, y, o = {}) => K.obj(id, x, y, o);    // one deco object (scenekit's obj: ch, z, zo, s, sx, sy, rot, groups, hsv)

// ------------------------------------------------------------------ the effects
const FX = {};
const doc = {};

doc.label = "text locked to the screen for the section, fading in and out: {text, sub, y}. The visible screen is about 7.5 blocks over the ground and 6.5 behind / 12 ahead of the player at 1x";
FX.label = (c, o) => {
  const g = c.hideAtStart(c.group()), x0 = c.xAt(o.t0), dur = o.t1 - o.t0, ch = o.ch || c.channel(c.pal.light, { opacity: 0.9 });
  const out = [D(914, x0 + 150, o.y ?? 205, { s: 0.6, ch, z: "T3", groups: [g], props: { 31: b64(o.text) } })];
  if (o.sub) out.push(D(914, x0 + 150, (o.y ?? 205) - 20, { s: 0.35, ch, z: "T3", groups: [g], props: { 31: b64(o.sub) } }));
  out.push(T.lockCamera(x0, g, dur), T.alpha(x0, g, 1, 0.3), T.alpha(c.xAt(o.t1 - 0.4), g, 0, 0.35));
  return out;
};
const b64 = s => Buffer.from(s).toString("base64").replace(/\+/g, "-").replace(/\//g, "_");

doc.fadeBlocks = "ALPHA: a checkerboard of squares on the screen, the two halves trading places on every beat: {cols, rows, every, lo, fade, rgb}";
FX.fadeBlocks = (c, o) => {
  const A = c.hideAtStart(c.group()), B = c.hideAtStart(c.group()), all = c.group(), x0 = c.xAt(o.t0);
  const cols = o.cols ?? 8, rows = o.rows ?? 2, sz = 20, ch = c.channel(o.rgb || c.pal.accent, { blend: true }), out = [];
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++)
    out.push(D(211, x0 - 20 + i * 40, 130 + j * 40, { ch, z: "B2", s: sz / 30, groups: [(i + j) % 2 ? A : B, all] }));
  out.push(T.lockCamera(x0, all, o.t1 - o.t0));
  const lo = o.lo ?? 0.05, hi = o.hi ?? 0.75, f = o.fade ?? 0.35;   // rated levels: alpha in ~0.04 s, out over 0.3-0.5 s
  c.beats(o.t0, o.t1, o.every ?? 1).forEach((t, k) => { const x = c.xAt(t); out.push(T.alpha(x, k % 2 ? A : B, hi, 0), T.alpha(x, k % 2 ? B : A, lo, f)); });
  const xe = c.xAt(o.t1 - 0.3); out.push(T.alpha(xe, A, 0, 0.3), T.alpha(xe, B, 0, 0.3));
  return out;
};

doc.chase = "TOGGLE: a row of lights, one of n groups on at a time, moving along on every half beat: {n, count, every, rgb}";
FX.chase = (c, o) => {
  const n = o.n ?? 4, gs = Array.from({ length: n }, () => c.offAtStart(c.group())), all = c.group(), x0 = c.xAt(o.t0), out = [];
  const ch = c.channel(o.rgb || c.pal.warm, { blend: true });
  for (let i = 0; i < (o.count ?? 16); i++) {
    out.push(D(1764, x0 - 60 + i * 24, 175, { ch, z: "T2", s: 1.3, groups: [gs[i % n], all] }));
    out.push(D(1764, x0 - 60 + i * 24, 80, { ch, z: "T2", s: 1.3, groups: [gs[(n - 1 - (i % n))], all] }));
  }
  out.push(T.lockCamera(x0, all, o.t1 - o.t0));
  c.beats(o.t0, o.t1, o.every ?? 0.5).forEach((t, k) => { const x = c.xAt(t); out.push(T.toggle(x, gs[k % n], true), T.toggle(x, gs[(k + n - 1) % n], false)); });
  const xe = c.xAt(o.t1 - 0.05); for (const g of gs) out.push(T.toggle(xe, g, false));
  return out;
};

doc.dancers = "MOVE: n blocks on the screen hopping on every beat, one after the other (a wave): {n, dy, stagger (beats), up, down, rgb}";
FX.dancers = (c, o) => {
  const n = o.n ?? 6, all = c.hideAtStart(c.group()), x0 = c.xAt(o.t0), out = [], P = c.grid.period;
  const ch = c.channel(o.rgb || c.pal.accent), chE = c.channel(c.pal.light, { blend: true });
  const gs = [];
  for (let i = 0; i < n; i++) {
    const g = c.group(); gs.push(g);
    const x = x0 - 40 + i * 42, y = 150;
    out.push(D(211, x, y, { ch, z: "T2", s: 0.6, groups: [g, all] }), D(1293, x, y + 14, { ch: chE, z: "T2", zo: 2, sx: 1.2, sy: 0.4, groups: [g, all] }));
  }
  out.push(T.lockCamera(x0, all, o.t1 - o.t0), T.alpha(x0, all, 1, 0.2));
  const dy = o.dy ?? 15, up = o.up ?? 0.12, down = o.down ?? 0.3, st = (o.stagger ?? 0.125) * P;
  for (const t of c.beats(o.t0, o.t1 - 0.4, 1)) gs.forEach((g, i) => {
    const ti = t + i * st, big = (Math.round((t - c.grid.t0) / P) % 4 === 0) ? 1.6 : 1;
    out.push(T.move(c.xAt(ti), g, 0, dy * big, up, big > 1 ? E.pop : E.hit), T.move(c.xAt(ti + up), g, 0, -dy * big, down, E.settle));
    if (big > 1) out.push(T.rotate(c.xAt(ti), g, i % 2 ? 12 : -12, up, { ease: E.pop }), T.rotate(c.xAt(ti + up), g, i % 2 ? -12 : 12, down, { ease: E.settle }));
  });
  out.push(T.alpha(c.xAt(o.t1 - 0.35), all, 0, 0.3));
  return out;
};

doc.screenFrame = "MOVE lock to camera: a static structure (corner brackets, bars) riding with the screen, plus a far layer at half speed: {rgb}";
FX.screenFrame = (c, o) => {
  const fr = c.hideAtStart(c.group()), far = c.hideAtStart(c.group()), x0 = c.xAt(o.t0), dur = o.t1 - o.t0, out = [];
  const ch = c.channel(o.rgb || c.pal.soft, { opacity: 0.85 }), chF = c.channel(c.pal.deep);
  const L = x0 - 140, R = x0 + 290, B = 40, Tp = 215;
  for (const [x, y, sx, sy] of [[L, Tp, 4, 0.25], [L - 54, Tp - 54, 0.25, 4], [R, Tp, 4, 0.25], [R + 54, Tp - 54, 0.25, 4], [L, B, 4, 0.25], [L - 54, B + 54, 0.25, 4], [R, B, 4, 0.25], [R + 54, B + 54, 0.25, 4]])
    out.push(D(211, x, y, { ch, z: "T3", sx, sy, groups: [fr] }));
  for (let i = 0; i < 9; i++) out.push(D(211, L + 60 + i * 40, Tp - 12, { ch, z: "T3", sx: 0.8, sy: 0.12, groups: [fr] }));
  // the far layer: tall pillars, locked at half the camera's speed (they drift back slowly: depth)
  for (let i = 0; i < 10; i++) out.push(D(211, x0 - 100 + i * 90, 60 + (i % 3) * 25, { ch: chF, z: "B4", sx: 0.9, sy: 3 + (i % 3), groups: [far] }));
  out.push(T.lockCamera(x0, fr, dur), T.lockCamera(x0, far, dur, { modX: 0.5, y: false }), T.alpha(x0, fr, 1, 0.3), T.alpha(x0, far, 1, 0.6));
  out.push(T.alpha(c.xAt(o.t1 - 0.35), fr, 0, 0.3), T.alpha(c.xAt(o.t1 - 0.35), far, 0, 0.3));
  return out;
};

doc.contactFlash = "ALPHA + SCALE: a ring and a glow at every take-off and landing (pads, ledges), growing and fading: {rgb, size, secs, gap (s between rings), glow (false = ring only)}";
FX.contactFlash = (c, o) => {
  const out = [], ch = c.channel(o.rgb || c.pal.warm, { blend: true }), secs = o.secs ?? 0.4, s0 = o.size ?? 0.4;
  // o.gap (s): no ring within gap of the last one; o.glow false = the ring alone (an object budget: tools/towerdeco.js)
  let last = -1e9;
  for (const k of c.contacts(o.t0, o.t1)) {
    if (o.gap && k.t - last < o.gap) continue; last = k.t;
    const g = c.hideAtStart(c.group()), fy = k.y - 15;
    out.push(D(236, k.x, fy, { ch, z: "T2", s: s0, groups: [g] })); if (o.glow !== false) out.push(D(1293, k.x, fy + 10, { ch, z: "T2", sx: 2, sy: 0.6, groups: [g] }));
    const x = k.x;  // the player is here at the contact: the trigger fires on that tick
    out.push(T.alpha(x - 1, g, 0.85, 0), T.scale(x, g, 2.5, 2.5, secs, { ease: E.hit, centre: g }), T.alpha(c.xAt(k.t + 0.04), g, 0, secs));
  }
  return out;
};

doc.hitLines = "ALPHA + MOVE: a line flashes in on every strong note, slides and fades: {minS, rgb, len}";
FX.hitLines = (c, o) => {
  const out = [], ch = c.channel(o.rgb || c.pal.light, { blend: true, opacity: 0.8 }), R = K.rng(o.seed || 7);
  for (const n of c.notes(o.t0, o.t1, o.minS ?? 0.6, 0.1)) {
    const g = c.hideAtStart(c.group()), x = c.xAt(n.t), rot = [0, 45, 90, -45, 20, -20][Math.floor(R() * 6)];
    const px = x + 40 + R() * 260, py = 60 + R() * 140, len = (o.len ?? 5) * (0.6 + n.strength * 0.8);
    out.push(D(1753, px, py, { ch, z: "B1", sx: len, sy: 1.5, rot, groups: [g] }));
    const a = rot * Math.PI / 180, d = 25;
    out.push(T.alpha(x, g, 1, 0), T.move(x, g, d * Math.cos(a), -d * Math.sin(a), 0.4, E.hit), T.alpha(c.xAt(n.t + 0.05), g, 0, 0.3));
  }
  return out;
};

doc.pathGlow = "ALPHA: soft glow dots along the path the player takes, lit as the player passes and fading behind: {every (units), rgb, linger}";
FX.pathGlow = (c, o) => {
  const out = [], ch = c.channel(o.rgb || c.pal.cool, { blend: true, opacity: 0.8 }), every = o.every ?? 22, linger = o.linger ?? 0.8;
  const R = K.rng(o.seed || 3);
  let g = null, gx = -1e9;
  for (let x = c.xAt(o.t0); x < c.xAt(o.t1); x += every) {
    const t = c.tAt(x), y = c.yAt(t);
    if (x - gx >= 60) { g = c.hideAtStart(c.group()); gx = x; out.push(T.alpha(x, g, 1, 0.08), T.alpha(c.xAt(t + 0.25), g, 0, linger)); }
    out.push(D(1764, x, y + (R() - 0.5) * 12, { ch, z: "B1", s: 0.6 + R() * 0.9, groups: [g] }));
  }
  return out;
};

// CLOUDS IN THE BACKGROUND (Evgeni 2026-11-28: "when we have something like "clouds" they should probably stay on the
// background and not attached to the player"): a far layer of soft clouds high in the sky, locked to the camera at a
// fraction of its speed (parallax: they slide by slowly, never with the player), drifting and swaying gently on the beats
doc.clouds = "MOVE lock to camera (parallax): soft clouds in the far background, sliding past slower than the level and swaying on the beats; never attached to the player: {n, rgb, opacity, par (0..1, share of the camera's motion they follow)}";
FX.clouds = (c, o) => {
  const all = c.hideAtStart(c.group()), x0 = c.xAt(o.t0), dur = o.t1 - o.t0, out = [];
  const ch = c.channel(o.rgb || c.pal.soft, { opacity: o.opacity ?? 0.3 }), n = o.n ?? 7, ids = [224, 223, 129, 131];
  const gs = [];
  for (let i = 0; i < n; i++) { const g = c.group(); gs.push(g);
    out.push(D(ids[i % ids.length], x0 - 260 + i * 120 + (i % 2) * 40, 190 + ((i * 37) % 70), { ch, z: "B4", s: 1 + (i % 3) * 0.4, groups: [g, all] })); }
  out.push(T.lockCamera(x0, all, dur, { modX: o.par ?? 0.75, y: false }), T.alpha(x0, all, 1, 0.8));
  c.beats(o.t0, o.t1 - 0.5, 2).forEach((t, k) => gs.forEach((g, i) => out.push(T.move(c.xAt(t), g, (k + i) % 2 ? -4 : 4, (k + i) % 2 ? -3 : 3, c.grid.period * 1.9, E.settle))));
  out.push(T.alpha(c.xAt(o.t1 - 0.8), all, 0, 0.75));
  return out;
};

doc.ring = "LOCK + ROTATE + SCALE: a circle around the player with orbiting dots, turning, swelling on every beat, bigger on the strong notes: {r, dots, swell, spin (deg per beat), rgb}";
FX.ring = (c, o) => {
  const x0 = c.xAt(o.t0), y0 = c.yAt(o.t0), dur = o.t1 - o.t0, P = c.grid.period, out = [];
  const all = c.hideAtStart(c.group()), centre = c.group(), orbit = c.group();
  const ch = c.channel(o.rgb || c.pal.accent, { blend: true, opacity: 0.8 }), chD = c.channel(c.pal.light, { blend: true });
  const r = o.r ?? 45, n = o.dots ?? 8;
  out.push(D(236, x0, y0, { ch, z: "T2", s: 2 * r / 50, groups: [all, centre] }));
  for (let i = 0; i < n; i++) { const a = i * 2 * Math.PI / n; out.push(D(1764, x0 + (r + 10) * Math.cos(a), y0 + (r + 10) * Math.sin(a), { ch: chD, z: "T2", s: i % 2 ? 0.7 : 1.1, groups: [all, orbit] })); }
  out.push(T.lockPlayer(x0, all, dur, { y: true }), T.alpha(x0, all, 1, 0.3));
  out.push(T.rotate(x0, orbit, (o.spin ?? 45) * dur / P, dur, { centre }));
  const strong = c.notes(o.t0, o.t1, 0.8, 0.2).map(n => n.t);
  for (const t of c.beats(o.t0, o.t1 - 0.4, 1)) {
    const big = strong.some(s => Math.abs(s - t) < 0.06), k = big ? (o.swell ?? 1.15) * 1.15 : (o.swell ?? 1.15);   // rated levels: scale by ~1.25 at most, over ~0.25 s
    out.push(T.scale(c.xAt(t), all, k, k, 0.05, { ease: E.hit, centre }), T.scale(c.xAt(t + 0.06), all, k, k, P * 0.7, { ease: E.settle, centre, div: true }));
  }
  out.push(T.alpha(c.xAt(o.t1 - 0.35), all, 0, 0.3));
  return out;
};

doc.fall = "MOVE + ROTATE + ALPHA: shapes drop from the top of the screen on the beats, land with a small bounce on the ground and fade: {every, minS (use notes instead of beats), rgb, size, spin}";
FX.fall = (c, o) => {
  const out = [], R = K.rng(o.seed || 11), P = c.grid.period, ch = c.channel(o.rgb || c.pal.accent, { opacity: 0.9 });
  const times = o.minS != null ? c.notes(o.t0, o.t1 - 0.6, o.minS, 0.15).map(n => n.t) : c.beats(o.t0, o.t1 - 0.6, o.every ?? 1);
  const ids = [211, 1764, 236];
  for (const t of times) {
    const g = c.hideAtStart(c.group()), x = c.xAt(t), top = 240, floor = (o.floor ?? 0) + 10, drop = top - floor;
    const px = x + 120 + R() * 220, id = ids[Math.floor(R() * ids.length)], s = (o.size ?? 0.5) * (id === 1764 ? 3 : 1) * (0.7 + R() * 0.6);
    const fallT = Math.min(0.45, P * 0.9);   // it lands ON the next beat: starts a fall time early
    const xs = c.xAt(Math.max(o.t0, t - fallT));
    out.push(D(id, px, top, { ch, z: "B1", s, groups: [g] }));
    out.push(T.alpha(xs, g, 1, 0.05), T.move(xs, g, 0, -drop, fallT, 11), T.rotate(xs, g, (o.spin ?? 90) * (R() < 0.5 ? -1 : 1), fallT, { ease: 11 }));
    out.push(T.move(x, g, 0, 10, 0.12, E.hit), T.move(c.xAt(t + 0.12), g, 0, -10, 0.18, 14), T.alpha(c.xAt(t + 0.3), g, 0, 0.4));
  }
  return out;
};

// NOT FLASHY (Evgeni 2026-11-28 on beatFlash / pulseFlash / pulse: "too flashy", "maybe for a moment these are ok"): a soft
// swell, not a flash -- every 2 beats by default, a third of the way to the colour, eased in over a quarter beat and back
// over most of the 2 beats; for a strong moment pass {every: 1, amount: 1}
const toward = (a, b, k) => a.map((v, i) => Math.round(v + ((b[i] ?? v) - v) * k));
doc.beatFlash = "COLOUR 899: the background swells softly towards a colour every 2 beats and eases back (not a flash): {every (2), amount (0.35 of the way), rgb, back, ch (default 1000 = background)}";
FX.beatFlash = (c, o) => {
  const out = [], ch = o.ch ?? 1000, back = o.back || c.pal.bg, hit = toward(back, o.rgb || c.pal.deep, o.amount ?? 0.35), P = c.grid.period, ev = o.every ?? 2;
  for (const t of c.beats(o.t0, o.t1, ev)) { out.push(T.colour(c.xAt(t), ch, hit, P * 0.25), T.colour(c.xAt(t + P * 0.25), ch, back, P * ev * 0.7)); }
  return out;
};

doc.pulseFlash = "PULSE 1006 (UNTESTED in the game): the same soft swell with one pulse trigger every 2 beats: {every (2), amount, rgb, ch}";
FX.pulseFlash = (c, o) => { const P = c.grid.period, ev = o.every ?? 2;
  return c.beats(o.t0, o.t1, ev).map(t => T.pulse(c.xAt(t), o.ch ?? 1000, toward(c.pal.bg, o.rgb || c.pal.deep, o.amount ?? 0.35), P * 0.25, 0.05, P * ev * 0.7)); };

// ---------------------------------------------------------------- SCENES IN THE BLOCKS
// (Evgeni 2026-11-28: "how detailed can we go inside the blocks ... a pong game, stick fight in the blocks, small ants
// walking in different directions"). Tiny animated drawings on the T1 layer over a strip of blocks (the host: top y
// `top`, `rows` rows deep), built from lines (1753), dots (1764) and rings (236) and moved by move / rotate triggers --
// the arms and legs turn about hinge dots (centre groups). A block is ~100 px on a 1080p screen, so pieces down to ~2
// units read. Keep them calm and off the play line: they sit inside the blocks, never on a hazard.
const host = (c, o) => { const top = o.top ?? 0, rows = o.rows ?? 5; return { top, rows, bot: top - rows * 30, mid: top - rows * 15 }; };
const ln = (x1, y1, x2, y2, o) => { const L = Math.hypot(x2 - x1, y2 - y1), a = Math.atan2(y2 - y1, x2 - x1) * 180 / Math.PI;
  return D(1753, (x1 + x2) / 2, (y1 + y2) / 2, Object.assign({ sx: L / 30, rot: -a, z: "T1" }, o)); };
// a scene that rides along: every drawn piece also joins group g (key 57), and g is locked to the camera's x from x0
const ride = (out, g, x0, o) => { for (const q of out) if (q.id !== 901 && q.id !== 1346 && q.props) q.props[57] = q.props[57] ? q.props[57] + "." + g : String(g);
  out.push(T.lockCamera(x0, g, o.t1 - o.t0, { y: false })); return out; };
const spots = (c, o, n) => Array.from({ length: n }, (_, i) => o.t0 + (o.t1 - o.t0) * (i + 0.5) / n);   // where the camera is, spread over the run

doc.pong = "IN THE BLOCKS: a game of pong drawn inside a strip of blocks -- two paddles and a ball bouncing across on every beat, the paddles sliding to meet it: {top, rows (the host strip), n (fields), rgb}";
FX.pong = (c, o) => {
  const out = [], H = host(c, o), P = c.grid.period, ch = c.channel(o.rgb || c.pal.light, { opacity: 0.85 }), chD = c.channel(o.rgb || c.pal.light, { opacity: 0.3 });
  const h = H.rows * 30 - 24, w = 220;
  // ONE FIELD THAT RIDES ALONG (Evgeni 2026-11-28: "when i mean pong or stick i mean the whole scene moves with the
  // player"): every piece also sits in `all`, locked to the camera's x, so the game stays under the player while the blocks
  // scroll past; the ball and paddles still move inside it
  const all = c.group(), x0 = c.xAt(o.t0);
  for (const ts of [o.t0]) {
    const xc = x0 + (o.dx ?? 140), gB = c.group(), gL = c.group(), gR = c.group(), pl = 34;
    for (let k = -2; k <= 2; k++) out.push(D(1753, xc, H.mid + k * h / 5, { ch: chD, z: "T1", sx: 0.25, rot: 90 }));   // the dashed net
    out.push(D(1753, xc - w / 2, H.mid, { ch, z: "T1", sx: pl / 30, sy: 2.5, rot: 90, groups: [gL] }), D(1753, xc + w / 2, H.mid, { ch, z: "T1", sx: pl / 30, sy: 2.5, rot: 90, groups: [gR] }));
    out.push(D(1764, xc - w / 2 + 6, H.mid, { ch, z: "T1", s: 0.9, groups: [gB] }));
    let side = -1, by = H.mid, padY = { [-1]: H.mid, 1: H.mid }, k = 0;
    for (const t of c.beats(o.t0, o.t1, 1)) {
      const ny = H.mid + (((k * 7919) % 97) / 97 - 0.5) * (h - 10), to = -side, dx = to * (w - 12), x = c.xAt(t);
      // the ball crosses in one beat (bouncing off the top or bottom on the way when the line would leave the field)
      out.push(T.move(x, gB, dx, ny - by, P * 0.98, E.none));
      const g = to > 0 ? gR : gL; out.push(T.move(x, g, 0, ny - padY[to], P * 0.8, E.settle)); padY[to] = ny;
      by = ny; side = to; k++;
    }
  }
  return ride(out, all, x0, o);
};

doc.stickFight = "IN THE BLOCKS: two stick figures fighting inside the blocks -- punches on the beats, a kick on every 4th, the one hit leaning back; arms and legs turn on hinge dots: {top, rows, n (fights), rgb, rgb2}";
FX.stickFight = (c, o) => {
  const out = [], H = host(c, o), P = c.grid.period;
  const chs = [c.channel(o.rgb || c.pal.light, { opacity: 0.95 }), c.channel(o.rgb2 || c.pal.accent, { opacity: 0.95 })];
  const fighter = (fx, f, ch) => {   // f = +1 faces right, -1 left; returns its groups
    const gy = H.bot + 6, G = { all: c.group(), arm: c.group(), leg: c.group(), sh: c.group(), hp: c.group(), body: c.group() };
    const Hx = fx, Hy = gy + 20, Sy = gy + 40, oo = (gs) => ({ ch, z: "T1", sy: 2.2, groups: gs });
    out.push(D(1764, fx, Sy, { ch, z: "T1", s: 0.15, groups: [G.all, G.body, G.sh] }), D(1764, Hx, Hy, { ch, z: "T1", s: 0.15, groups: [G.all, G.hp] }));
    out.push(ln(Hx, Hy, fx, Sy, oo([G.all, G.body])));                                              // torso
    out.push(D(236, fx, Sy + 9, { ch, z: "T1", s: 0.26, groups: [G.all, G.body] }));               // head
    out.push(ln(fx, Sy, fx + f * 12, Sy - 9, oo([G.all, G.body, G.arm])));                           // front arm (punches)
    out.push(ln(fx, Sy, fx - f * 9, Sy - 12, oo([G.all, G.body])));                                  // back arm
    out.push(ln(Hx, Hy, Hx + f * 9, gy, oo([G.all, G.leg])));                                        // front leg (kicks)
    out.push(ln(Hx, Hy, Hx - f * 8, gy, oo([G.all])));                                               // back leg
    return G;
  };
  const all = c.group(), x0 = c.xAt(o.t0);   // one fight that rides along with the player (as pong)
  for (const ts of [o.t0]) {
    const xc = x0 + (o.dx ?? 140), A = fighter(xc - 24, 1, chs[0]), B = fighter(xc + 24, -1, chs[1]);
    let k = 0;
    for (const t of c.beats(o.t0, o.t1, 1)) {
      const x = c.xAt(t), att = k % 2 ? B : A, def = k % 2 ? A : B, f = k % 2 ? -1 : 1, kick = k % 4 === 3;
      out.push(T.move(x, att.all, f * 6, 0, P * 0.2, E.hit), T.move(c.xAt(t + P * 0.5), att.all, -f * 6, 0, P * 0.4, E.settle));
      if (kick) out.push(T.rotate(x, att.leg, -f * 55, P * 0.18, { centre: att.hp, ease: E.hit }), T.rotate(c.xAt(t + P * 0.45), att.leg, f * 55, P * 0.4, { centre: att.hp, ease: E.settle }));
      else out.push(T.rotate(x, att.arm, -f * 40, P * 0.15, { centre: att.sh, ease: E.hit }), T.rotate(c.xAt(t + P * 0.4), att.arm, f * 40, P * 0.45, { centre: att.sh, ease: E.settle }));
      const hit = c.xAt(t + P * 0.15);   // the other one is hit: leans back about the hips, steps back a little, comes back
      out.push(T.rotate(hit, def.body, -f * 18, P * 0.15, { centre: def.hp, ease: E.hit }), T.rotate(c.xAt(t + P * 0.45), def.body, f * 18, P * 0.45, { centre: def.hp, ease: E.settle }));
      out.push(T.move(hit, def.all, f * 4, 0, P * 0.15, E.hit), T.move(c.xAt(t + P * 0.45), def.all, -f * 4, 0, P * 0.45, E.settle));
      k++;
    }
  }
  return ride(out, all, x0, o);
};

doc.ants = "IN THE BLOCKS: small ants walking along the seams between the blocks, each its own way, turning at the corners, one block every half beat or so: {top, rows, n (ants), rgb}";
FX.ants = (c, o) => {
  const out = [], H = host(c, o), P = c.grid.period, ch = c.channel(o.rgb || [20, 14, 10], { opacity: 0.95 }), n = o.n ?? 16;
  const xA = c.xAt(o.t0), xB = c.xAt(o.t1) + 300; let seed = 12345; const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  for (let i = 0; i < n; i++) {
    const g = c.group(); let x = Math.round((xA + (xB - xA) * (i + R()) / n) / 30) * 30, row = 1 + Math.floor(R() * (H.rows - 1)), y = H.top - row * 30;
    let d = Math.floor(R() * 4);
    // the ant: a body, a head and a tail, 2 units each, along its heading (it turns with a rotate on its own centre)
    out.push(D(1764, x, y, { ch, z: "T1", s: 0.42, groups: [g] }), D(1764, x + 3.4, y, { ch, z: "T1", s: 0.3, groups: [g] }), D(1764, x - 3.6, y, { ch, z: "T1", s: 0.46, groups: [g] }));
    let head = 0, t = o.t0 + R() * P;
    const speed = P * (0.45 + R() * 0.4);
    while (t < o.t1) {
      // pick a way along the seams: mostly straight on, sometimes a turn, never out of the host strip or straight back
      const opts = DIRS.map((v, j) => j).filter(j => { const ny = y + DIRS[j][1] * 30; return !(DIRS[j][0] === -DIRS[d][0] && DIRS[j][1] === -DIRS[d][1]) && ny <= H.top - 1 && ny >= H.bot + 1; });
      if (!opts.includes(d) || R() < 0.3) d = opts[Math.floor(R() * opts.length)] ?? d;
      const ang = Math.atan2(DIRS[d][1], DIRS[d][0]) * 180 / Math.PI, turn = ((-ang - head + 540) % 360) - 180;
      if (Math.abs(turn) > 1) out.push(T.rotate(c.xAt(t), g, turn, speed * 0.2, { ease: E.settle }));
      head += turn;
      out.push(T.move(c.xAt(t + speed * 0.15), g, DIRS[d][0] * 30, DIRS[d][1] * 30, speed * 0.85, E.none));
      x += DIRS[d][0] * 30; y += DIRS[d][1] * 30; t += speed;
    }
  }
  return out;
};
FX.inBlocks = { pong: 1, stickFight: 1, ants: 1 };

doc.zoomPunch = "ZOOM 1913: the camera zooms in a little on the strongest notes and eases back: {to, minS}";
FX.zoomPunch = (c, o) => {
  const out = [];
  for (const n of c.notes(o.t0, o.t1, o.minS ?? 0.9, 1)) out.push(T.zoom(c.xAt(n.t), o.to ?? 1.08, 0.05), T.zoom(c.xAt(n.t + 0.08), 1, 0.4));
  return out;
};

// ------------------------------------------------------------------ moments: one event on one strong beat at a transition
// Evgeni (2026-11-28): "we have many moments in the game with really strong beat. if its in a transition, something should
// happen ... today those feel too simple or not special at all". A moment is planned by the orchestrator (tools/typebuild.js
// `moments`, tools/moments.js) at the beat's time t; each is deco only (move / alpha / zoom / camera offset, no pulse, no
// flash) and has knobs: {t, y (player's height there), hue, size (0.5-1.5), dir ("down" | "up")}.
const ease = (x, g, dx, dy, secs, e) => K.trig(901, x, { 51: String(g), 28: r3(dx), 29: r3(dy), 10: r3(secs), 30: String(e), 85: "2" });
doc.gateShut = "MOMENT, MOVE: a heavy gate slams shut just behind the player on the beat (bars drop from the sky, a sill rises), the old part is closed off: {t, y, size}";
FX.gateShut = (c, o) => {
  const g = c.group(), sill = c.group(), x = c.xAt(o.t) - 95, y = o.y ?? c.yAt(o.t), k = o.size ?? 1, out = [];
  const ch = c.channel(c.pal.deep), chE = c.channel(c.pal.light, { opacity: 0.8 }), drop = 420 * k, H = 300 * k;
  for (let i = 0; i < 3; i++) {   // three bars and their bright edges, from above the screen down to the player's height
    const bx = x - 50 * k + i * 50 * k;
    out.push(D(211, bx, y + H / 2 + drop - 10, { ch, z: "T1", sx: 0.9 * k, sy: H / 30, groups: [g] }),
      D(211, bx + 13 * k, y + H / 2 + drop - 10, { ch: chE, z: "T1", sx: 0.12 * k, sy: H / 30, groups: [g] }));
  }
  out.push(D(211, x, y - 60 - 120 * k, { ch, z: "T1", sx: 6 * k, sy: 2 * k, groups: [sill] }));
  const x0 = c.xAt(o.t);
  out.push(ease(x0, g, 0, -drop, 0.18, 2), ease(c.xAt(o.t + 0.2), g, 0, 14 * k, 0.08, 0), ease(c.xAt(o.t + 0.3), g, 0, -14 * k, 0.12, 0),
    ease(x0, sill, 0, 120 * k, 0.25, 3));
  return out;
};
doc.riseReveal = "MOMENT, MOVE + ALPHA: the next part's skyline rises out of the ground ahead on the beat, tallest in the middle, one after another: {t, y, size, hue}";
FX.riseReveal = (c, o) => {
  // drawn as LIGHT (soft, see-through, no lit top): a dark skyline with a lit top reads as platforms to land on (Evgeni
  // 2026-12-11 on GDLM 113: "the background stuff look like hazards"; the green section's rising pillars, knowledge/checklist.md)
  const x = c.xAt(o.t), k = o.size ?? 1, n = 7, out = [], ch = c.channel(c.pal.soft, { opacity: 0.35 }), chL = c.channel(c.pal.soft, { opacity: 0.55 });
  for (let i = 0; i < n; i++) {
    const g = c.hideAtStart(c.group()), h = (110 + 90 * Math.sin(Math.PI * (i + 0.5) / n)) * k, bx = x + 150 + i * 75 * k, lift = 260 * k;
    out.push(D(211, bx, h / 2 - lift, { ch, z: "B3", sx: 1.9 * k, sy: h / 30, groups: [g] }),
      D(211, bx, h - lift - 4, { ch: chL, z: "B3", sx: 1.9 * k, sy: 0.6, groups: [g] }));
    const t = o.t + i * 0.045;
    out.push(T.alpha(c.xAt(t), g, 1, 0.1), ease(c.xAt(t), g, 0, lift, 0.5, 3));
  }
  return out;
};
doc.cameraBreath = "MOMENT, ZOOM + CAMERA OFFSET: on the beat the camera pulls back and lifts, then settles over two seconds (a breath, not a punch): {t, size, dir}";
FX.cameraBreath = (c, o) => {
  // GD zooms about the view's BOTTOM, so a pull-back already lifts the view; the offset keeps the zoom about the middle
  // (tools/zoomcentre.js) plus a small lift. It was +45, on top of the zoom's own lift: ThroughHell's UFO band left the
  // view's middle (Evgeni 2026-11-30; tools/gdframe.js).
  const k = o.size ?? 1, x = c.xAt(o.t), z = 1 - 0.16 * k, up = -160 * (1 / z - 1) + (o.dir === "down" ? -1 : 1) * 10 * k;
  return [T.zoom(x, z, 0.35), T.zoom(c.xAt(o.t + 0.5), 1, 1.8),
    K.trig(1916, x, { 28: "0", 29: r3(up), 10: "0.35", 30: "3" }), K.trig(1916, c.xAt(o.t + 0.5), { 28: "0", 29: "0", 10: "1.8", 30: "1" })];
};
doc.slabsFall = "MOMENT, MOVE + ROTATE: heavy slabs fall from the top of the screen ahead and land on the ground together on the beat, tilted, with a small bounce: {t, size}";
FX.slabsFall = (c, o) => {
  // see-through, as riseReveal: solid slabs with a lit top read as platforms
  const x = c.xAt(o.t), k = o.size ?? 1, out = [], ch = c.channel(c.pal.soft, { opacity: 0.4 }), chE = c.channel(c.pal.soft, { opacity: 0.6 }), n = 5;
  for (let i = 0; i < n; i++) {
    const g = c.hideAtStart(c.group()), bx = x + 200 + i * 70 * k, h = (40 + (i * 37) % 50) * k, fall = 420, land = h / 2 - 20, rot = ((i * 53) % 30) - 15;
    out.push(D(211, bx, land + fall, { ch, z: "B2", sx: 1.6 * k, sy: h / 30, groups: [g] }), D(211, bx, land + fall + h / 2 - 3, { ch: chE, z: "B2", sx: 1.6 * k, sy: 0.12, groups: [g] }));
    const t0 = o.t - 0.32;   // they fall for 0.32 s and land on the beat
    out.push(T.alpha(c.xAt(t0), g, 1, 0.05), ease(c.xAt(t0), g, 0, -fall, 0.32, 2), T.rotate(c.xAt(o.t), g, rot, 0.15),
      ease(c.xAt(o.t), g, 0, 10, 0.07, 0), ease(c.xAt(o.t + 0.08), g, 0, -10, 0.1, 0));
  }
  return out;
};
doc.surge = "MOMENT, MOVE: a wave of lava (or water: the colours are yours) breaks up behind the play on the beat, curls over and runs on ahead of the player, then sinks: {t, size, ch, crest, z, zo, dx (where it starts from the player, units), base (the lake's level)}";
const SURGE_TOP = [[0, -90], [0, 0], [80, 14], [160, 37], [235, 71], [300, 100], [356, 109], [398, 95], [420, 71], [424, 51]],
  SURGE_FRONT = [[404, 68], [380, 75], [354, 68], [338, 49], [336, 24], [350, 0], [372, -20], [372, -90]], SURGE_CUTS = [[[150, 14], [250, 53], [246, 44]], [[190, -8], [300, 51], [294, 41]], [[250, -10], [326, 34], [318, 22]]];
FX.surge = (c, o) => {
  // a shape that belongs to the place, in place of the slabs, bars and pillars that used to stand up behind the structures
  // (Evgeni 2026-12-21 on Hellgate 1:34 v24: "i dont like that rectangular deco that pops up between background and strcutures")
  const SV = require("./svg2gd.js"), g = c.group(), k = o.size ?? 1, P = c.grid ? c.grid.period : 0.4, x = c.xAt(o.t), out = [], z = o.z || "B2", zo = o.zo ?? 6, base = o.base ?? 0, H = 190 * Math.max(0.6, k);
  const ch = o.ch ?? c.channel(c.pal.deep), cr = o.crest ?? c.channel(c.pal.soft), at = ([a, b]) => [x + (o.dx ?? -520) + a * k, base - H + b * k];
  const tri = (t, col, zz) => { for (const q of SV.triToRight(t.map(([a, b]) => [a, -b]), null, 1, 0.5)) out.push(D(693, q.x, -q.y, { ch: col, z, zo: zz, sx: +(q.w / 30).toFixed(3), sy: +(q.h / 30).toFixed(3), rot: ((q.rot % 360) + 360) % 360, flipX: !!q.fx, groups: [g] })); };
  const pts = SURGE_TOP.concat(SURGE_FRONT).map(at), cross = (a, b, d) => (b[0] - a[0]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[0] - a[0]);   // ears cut off one by one (points run clockwise)
  for (let guard = 0; pts.length > 2 && guard < 200; guard++) for (let i = 0; i < pts.length; i++) { const a = pts[(i + pts.length - 1) % pts.length], b = pts[i], d = pts[(i + 1) % pts.length];
    if (cross(a, b, d) >= 0 || pts.some(p => p !== a && p !== b && p !== d && cross(a, b, p) < 0 && cross(b, d, p) < 0 && cross(d, a, p) < 0)) continue; tri([a, b, d], ch, zo); pts.splice(i, 1); break; }
  const inn = q => [q[0] * 0.965 + 8, q[1] - 11 - q[1] * 0.05];
  for (let i = 2; i < 9; i++) { const a = SURGE_TOP[i], b = SURGE_TOP[i + 1]; tri([at(a), at(b), at(inn(b))], cr, zo + 1); tri([at(a), at(inn(b)), at(inn(a))], cr, zo + 1); }
  if (o.cuts !== false) for (const t of SURGE_CUTS) tri(t.map(at), cr, zo + 1);
  const t0 = o.t - P * 0.5, run = P * 4.5, go = c.xAt(t0 + run) - c.xAt(t0) + 620;   // up before the beat, over it on the beat, faster than the player
  out.push(ease(c.xAt(t0), g, 0, H + (o.lift || 0), P * 0.9, 18), ease(c.xAt(t0) + 1, g, go, 0, run, 0), ease(c.xAt(t0 + run - P * 1.4), g, 0, -H - 70, P * 1.4, 14));
  return out;
};
doc.skyTurn = "MOMENT, COLOUR: the sky and the ground turn to the next part's colours exactly on the beat (one change, it does not come back): {t, bg, ground}";
FX.skyTurn = (c, o) => { const x = c.xAt(o.t); return [o.bg && T.colour(x, 1000, o.bg, 0.08), o.ground && T.colour(x, 1001, o.ground, 0.08)].filter(Boolean); };

doc.fakeDeath = "TROLL, HIDE PLAYER + ALPHA + MOVE + SCALE: the player runs into a spike and dies -- the burst, the shake, gone -- and a moment later it is there again and carries on (the spike was deco): {t (the touch), back (s, 0.8), spike (true), flip (on a ceiling), rgb (outline), dark}";
FX.fakeDeath = (c, o) => {
  // the burst as GD draws a death (EFFECTS.md "fake death": shards + a ring in the player's colour, channel 1005), on a deco
  // spike drawn like the real one (white rim, dark inside, no hitbox) right where the player's front meets it at o.t
  const SV = require("./svg2gd.js"), out = [], t = o.t, x = c.xAt(t), y = c.yAt(t), back = o.back ?? 0.8;
  const poly = (pts, ch, z, zo, groups) => { for (const q of SV.triToRight(pts.map(([a, b]) => [a, -b]), null, 1, 0.6))
    out.push(D(693, q.x, -q.y, { ch, z, zo, sx: q.w / 30, sy: q.h / 30, rot: ((q.rot % 360) + 360) % 360, flipX: !!q.fx, groups })); };
  // o.flip (upside down: the player runs on a ceiling): the spike hangs from it, its tip down
  const f = o.flip ? -1 : 1, sx = x + 14, base = y - 15 * f;
  if (o.spike !== false) {
    const rim = c.channel(o.rgb || [255, 255, 255]), dark = c.channel(o.dark || [0, 0, 0]), gS = c.group();
    poly([[sx - 15, base], [sx + 15, base], [sx, base + 30 * f]], rim, "B1", 30, [gS]);
    poly([[sx - 11, base + 2 * f], [sx + 11, base + 2 * f], [sx, base + 24 * f]], dark, "B1", 31, [gS]);
  }
  const gB = c.hideAtStart(c.group()), gRing = c.hideAtStart(c.group()), sh = [];
  for (let i = 0; i < 12; i++) { const gi = c.group(); sh.push(gi); out.push(D(211, x, y, { ch: 1005, z: "T1", zo: 20, s: 0.22 + (i % 3) * 0.08, rot: i * 30, groups: [gB, gi] })); }
  out.push(D(497, x, y, { ch: 1005, z: "T1", zo: 19, s: 0.4, groups: [gRing] }));
  out.push(T.hidePlayer(x), T.trailOff(x), T.shake(x, 3, 0.35));
  out.push(T.alpha(x, gB, 1, 0), T.alpha(x, gRing, 0.9, 0), T.scale(x, gRing, 5, 5, 0.4, { ease: E.hit }), T.alpha(x + 6, gRing, 0, 0.4), T.alpha(c.xAt(t + 0.3), gB, 0, 0.45));
  sh.forEach((gi, i) => { const a = i * Math.PI * 2 / 12 + 0.2; out.push(T.move(x, gi, Math.cos(a) * 95, Math.max(-10, Math.sin(a) * 95), 0.6, E.hit), T.rotate(x, gi, 200 + i * 15, 0.6)); });
  // ... back: a pop where the player is now, shown again with a short ghost trail
  const xs = c.xAt(t + back), gPop = c.hideAtStart(c.group());
  out.push(D(497, xs, c.yAt(t + back), { ch: 1005, z: "T1", zo: 19, s: 0.3, groups: [gPop] }));
  out.push(T.showPlayer(xs), T.trailOn(xs), T.alpha(xs, gPop, 0.8, 0), T.scale(xs, gPop, 3, 3, 0.3, { ease: E.hit }), T.alpha(xs + 4, gPop, 0, 0.3), T.trailOff(c.xAt(t + back + 1.2)));
  return out;
};

doc.pump = "LOCK + SCALE + ALPHA: the pumping circle of electronic visualizer videos -- a thick neon ring round the player that punches out on every beat and eases back, harder on each bar, and a ghost ring flying out and fading on every bar: {r (units), k (beat punch), kBar, rgb, rgb2}";
FX.pump = (c, o) => {
  // (Evgeni 2026-11-30, GDLM 93: 'some "pumping circle" on our icon like in those electronic videos')
  // 497 is a FILLED disk, so a ring = a neon disk with a disk in the sky's own colour (channel 1000) inside it, both on B4
  // behind the play: blocks, hazards and the player draw over it, and nothing reads as a white flash (v4's first try, two
  // blended disks on T2, drew a white plate over the cube).
  const x0 = c.xAt(o.t0), y0 = c.yAt(o.t0), dur = o.t1 - o.t0, P = c.grid.period, out = [], r = o.r ?? 40, s = 2 * r / 50;
  const ch = c.channel(o.rgb || [255, 90, 230], { blend: true }), ch2 = c.channel(o.rgb2 || [120, 230, 255], { blend: true, opacity: 0.8 });
  const sky = o.sky ?? 1000, z = o.z || "B4", th = o.thick ?? 0.82;
  const all = c.hideAtStart(c.group()), ring = c.group();
  out.push(D(497, x0, y0, { ch, z, zo: 1, s, groups: [all, ring] }), D(497, x0, y0, { ch: ch2, z, zo: 2, s: s * (th + 0.06), groups: [all, ring] }),
    D(497, x0, y0, { ch: sky, z, zo: 3, s: s * th, groups: [all, ring] }));
  out.push(T.lockPlayer(x0, all, dur, { y: true }), T.alpha(x0, all, 1, 0.3));
  const beats = c.beats(o.t0, o.t1 - 0.3, 1);
  beats.forEach((t, i) => { const bar = i % 4 === 0, k = bar ? (o.kBar ?? 1.45) : (o.k ?? 1.25);
    out.push(T.scale(c.xAt(t), ring, k, k, 0.04, { ease: E.hit, centre: ring }), T.scale(c.xAt(t + 0.05), ring, k, k, P * 0.8, { ease: E.settle, centre: ring, div: true })); });
  // the ghost ring on every bar: a thin ring from the ring's size out to 3x, fading
  beats.filter((_, i) => i % 4 === 0).forEach(t => { const g = c.hideAtStart(c.group()), x = c.xAt(t), y = c.yAt(t);
    out.push(D(497, x, y, { ch: ch2, z, zo: -2, s, groups: [g] }), D(497, x, y, { ch: sky, z, zo: -1, s: s * 0.92, groups: [g] }),
      T.lockPlayer(x, g, P * 2, { y: true }), T.alpha(x, g, 0.9, 0),
      T.scale(x, g, 3, 3, P * 1.6, { ease: E.hit, centre: g }), T.alpha(c.xAt(t + 0.05), g, 0, P * 1.5)); });
  out.push(T.alpha(c.xAt(o.t1 - 0.3), all, 0, 0.3));
  return out;
};

// WEATHER (Evgeni 2026-12-11, the rainbow level: "vibrant effects, can give some vibes according to that color feeling
// (sunny snowy windy ...)"): a field of small particles over the section, spawned in batches on the beat grid ahead of the
// camera around the section's running height, each batch one group that drifts, turns and fades. `par` = the share of the
// camera's motion a batch keeps (parallax: it slides by slowly instead of rushing past). Kinds:
//   snow     slow dots drifting down and sideways, a soft sway
//   rain     thin slanted streaks falling fast
//   leaves   small diamonds tumbling across on the wind
//   wind     long horizontal streaks whooshing back, a few leaves in them
//   embers   warm dots rising and fading (heat)
//   sparkles twinkling dots and diamonds that pop in on the beat and fade (magic)
//   sun      wide soft light shafts slanting from the top, swelling on every bar (camera-locked), with floating motes
//   stars    dots that light up one by one high in the sky and stay twinkling
// Options: {kind, every (beats between batches), n (particles a batch), rgb, rgb2, par, size, life (s)}
const WX = {
  snow: { every: 0.5, n: 3, life: 2.6, par: 0.75, ids: [1764], size: [0.8, 1.6], dy: [-260, -200], dx: [-50, 40], spin: 0, op: 0.95, blend: false, sway: 18 },
  rain: { every: 0.25, n: 4, life: 0.7, par: 0.85, ids: [1753], size: [0.7, 1.2], dy: [-330, -290], dx: [-110, -90], spin: 0, op: 0.7, blend: true, rot: -70, sx: 0.7, sy: 2.2 },
  leaves: { every: 0.5, n: 2, life: 2.2, par: 0.55, ids: [211], size: [0.22, 0.34], dy: [-140, -60], dx: [-260, -180], spin: 540, op: 0.95, blend: false, sway: 26, rot: 45 },
  wind: { every: 0.5, n: 2, life: 0.8, par: 0.3, ids: [1753], size: [3, 6], dy: [-10, 10], dx: [-330, -260], spin: 0, op: 0.75, blend: true, rot: 0, sy: 1.2, extra: "leaves" },
  embers: { every: 0.5, n: 3, life: 1.8, par: 0.8, ids: [1764], size: [0.6, 1.3], dy: [150, 230], dx: [-30, 30], spin: 0, op: 1, blend: true, sway: 14, from: "low" },
  sparkles: { every: 0.5, n: 3, life: 0.9, par: 0.9, ids: [1764], size: [0.5, 1.1], dy: [10, 30], dx: [-10, 10], spin: 180, op: 1, blend: true, rot: 45, pop: true },
  stars: { every: 1, n: 2, life: 0, par: 0.97, ids: [1764], size: [0.6, 1.4], dy: [0, 0], dx: [0, 0], spin: 0, op: 1, blend: true, stay: true },
};
doc.weather = "MOVE + ROTATE + ALPHA (+ LOCK camera for sun): weather over the section -- snow, rain, leaves, wind, embers, sparkles, sun, stars; particles in batches on the beats, in parallax: {kind, every, n, rgb, rgb2, par, size, life}";
FX.weather = (c, o) => {
  const kind = o.kind || "snow", out = [], R = K.rng(o.seed || (kind.length * 131 + 7)), P = c.grid.period;
  if (kind === "sun") {   // light shafts: wide soft gradient bars, slanted, locked to the camera, swelling on every bar
    const x0 = c.xAt(o.t0), y0 = c.yAt(o.t0), dur = o.t1 - o.t0, all = c.hideAtStart(c.group()), n = o.n ?? 5;
    const ch = c.channel(o.rgb || c.pal.warm, { blend: true, opacity: 0.45 }), gs = [];
    for (let i = 0; i < n; i++) { const g = c.group(); gs.push(g);
      out.push(D(1011, x0 - 60 + i * 95 + R() * 30, y0 + 170, { ch, z: "B4", sx: 1.6 + R() * 1.2, sy: 14, rot: -28 + R() * 8, groups: [all, g] })); }
    out.push(T.lockCamera(x0, all, dur, { modX: 1, y: false }), T.alpha(x0, all, 0.7, 1.2));
    c.beats(o.t0, o.t1 - 0.8, 4).forEach((t, k) => gs.forEach((g, i) => { if ((k + i) % 2) return;
      out.push(T.alpha(c.xAt(t), g, 1, P * 0.5), T.alpha(c.xAt(t + P), g, 0.55, P * 2.5)); }));
    out.push(T.alpha(c.xAt(o.t1 - 0.9), all, 0, 0.8));
    return out.concat(FX.weather(c, Object.assign({}, o, { kind: "embers", rgb: o.rgb2 || c.pal.light, every: 1, n: 2, seed: 77 })));
  }
  const W = Object.assign({}, WX[kind] || WX.snow); if (o.every != null) W.every = o.every; if (o.n != null) W.n = o.n; if (o.life != null) W.life = o.life; if (o.par != null) W.par = o.par;
  const k = o.size ?? 1, ch = c.channel(o.rgb || (W.blend ? c.pal.light : c.pal.soft), { blend: W.blend, opacity: W.op }), ch2 = o.rgb2 ? c.channel(o.rgb2, { blend: W.blend, opacity: W.op }) : ch;
  const lerp = (a, R) => a[0] + (a[1] - a[0]) * R();
  for (const t of c.beats(o.t0, o.t1 - Math.max(0.3, W.life * 0.6), W.every)) {
    const g = c.hideAtStart(c.group()), x = c.xAt(t), y = c.yAt(t), life = W.life || (o.t1 - t);
    const carry = W.par * (c.xAt(Math.min(o.t1, t + life)) - x);   // keep up with the camera by this much
    for (let i = 0; i < W.n; i++) {
      const id = W.ids[Math.floor(R() * W.ids.length)], s = lerp(W.size, R) * k;
      const px = x - 120 + R() * 520, py = W.from === "low" ? y - 40 + R() * 60 : W.stay ? y + 150 + R() * 110 : y + 120 + R() * 140;
      out.push(D(id, px, py, { ch: i % 2 ? ch2 : ch, z: W.stay ? "B4" : "B1", rot: W.rot ?? 0,
        ...(W.sx || W.sy ? { sx: (W.sx || 1) * s, sy: (W.sy || 1) * (id === 1753 ? 1 : s) } : { s }), groups: [g] }));
    }
    if (W.stay) { out.push(T.alpha(x, g, 1, 0.6), T.lockCamera(x, g, o.t1 - t, { modX: W.par, y: false }));
      c.beats(t + P, o.t1 - 0.6, 2).forEach((tb, j) => out.push(T.alpha(c.xAt(tb), g, j % 2 ? 1 : 0.45, P * 0.8)));
      out.push(T.alpha(c.xAt(o.t1 - 0.6), g, 0, 0.5)); continue; }
    const dx = carry + lerp(W.dx, R), dy = lerp(W.dy, R);
    out.push(T.alpha(x, g, 1, W.pop ? 0.05 : 0.2), T.move(x, g, dx, dy, life, W.pop ? E.hit : 0));
    if (W.sway) { const n = Math.max(1, Math.round(life / (P * 2))); for (let j = 0; j < n; j++) out.push(T.move(c.xAt(t + j * P * 2), g, j % 2 ? -W.sway : W.sway, 0, P * 2, E.settle)); }
    if (W.spin) out.push(T.rotate(x, g, (R() < 0.5 ? -1 : 1) * W.spin * life / 2, life, {}));
    if (W.pop) out.push(T.scale(x, g, 1.6, 1.6, 0.08, { ease: E.hit, centre: g }), T.scale(c.xAt(t + 0.1), g, 1.6, 1.6, life * 0.8, { ease: E.settle, centre: g, div: true }));
    out.push(T.alpha(c.xAt(t + life * (W.pop ? 0.35 : 0.7)), g, 0, life * (W.pop ? 0.6 : 0.3)));
  }
  if (W.extra && !o.noExtra) out.push(...FX.weather(c, Object.assign({}, o, { kind: W.extra, every: 1, n: 1, noExtra: true, seed: 91, rgb: o.rgb2 || o.rgb })));
  return out;
};

module.exports = Object.assign({ context, T, E, palette, doc }, FX);

if (require.main === module) for (const [k, v] of Object.entries(doc)) console.log(`${k.padEnd(13)} ${v}`);
