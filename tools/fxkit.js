// tools/fxkit.js -- effects learned from 105 popular (mostly new, 2.2) levels, built our own way, one function per effect.
//   const KIT = require("./fxkit.js"), FX = require("./effects.js");
//   const c = FX.context({ path, grid, hue, group0: 5200, ch0: 700 });   // the route's path; any free group / channel range
//   objects.push(...KIT.panel(c, { x0, x1, top, bottom }), ...KIT.streak(c, { t0: 0, t1: 90 }), ...c.prelude());
//   header = c.header(header);
// `node tools/fxkit.js` lists them. Every effect is (c, {...}) -> NEW objects, all deco or triggers: play never changes
// (tests/fxkit.js). The study and its numbers: knowledge/levels/popular_effects.md; a small level with all of them:
// tools/fxkitlab.js.
//
// Reactions (`react`, `panel`, `flare`): GD's event trigger (3604) fires on what the PLAYER does -- a landing, a jump, an orb --
// not at a planned x, so it is right for whoever plays. One listener per level and event; a structure answers only while its
// window is on (a trigger spawned into a group that is toggled off does nothing in GD). The solid blocks never move: only deco
// drawn on or under them does, so what you stand on is always where it looks. The viewer reads the same events off the route
// (lib/vfx.js playEvents). Checked in GD 2026-12-23 (tools/fxmodeslab.js): every listener fires again each time, in every mode.
"use strict";
const FX = require("./effects.js"), K = require("./scenekit.js"), SV = require("./svg2gd.js"), TRAIL = require("./skitrail.js");
const T = FX.T, D = (id, x, y, o) => K.obj(id, x, y, o), r3 = v => String(Math.round(v * 1000) / 1000);
const EV = { land: [1, 2, 3, 4, 5], jump: [12, 13], flap: [15], tap: [19], swing: [20], spider: [18], orb: [8], pad: [9], ship: [16], shipoff: [17], wave: [21, 22], gravity: [10, 11], press: [69], release: [70] };
const doc = {}, KIT = {};

// ---- pieces ----
const rect = (x0, y0, x1, y1, ch, zo, groups, o = {}) => D(211, (x0 + x1) / 2, (y0 + y1) / 2, Object.assign({ ch, z: "T1", zo, sx: Math.abs(x1 - x0) / 30, sy: Math.abs(y1 - y0) / 30, groups: [].concat(groups || []) }, o));
const bar = (ax, ay, bx, by, w, ch, zo, groups, o = {}) => D(211, (ax + bx) / 2, (ay + by) / 2, Object.assign({ ch, z: "T1", zo, sx: Math.hypot(bx - ax, by - ay) / 30, sy: w / 30, rot: -Math.atan2(by - ay, bx - ax) * 180 / Math.PI, groups: [].concat(groups || []) }, o));
function poly(pts, ch, zo, groups, o = {}) { const out = [];
  for (let i = 1; i + 1 < pts.length; i++) for (const t of SV.triToRight([pts[0], pts[i], pts[i + 1]].map(([x, y]) => [x, -y]), null, 1, 0.6))
    out.push(D(693, t.x, -t.y, Object.assign({ ch, z: "T1", zo, sx: t.w / 30, sy: t.h / 30, rot: ((t.rot % 360) + 360) % 360, flipX: !!t.fx, groups: [].concat(groups || []) }, o)));
  return out; }
const spawned = (t, ...gs) => { t.props[62] = "1"; t.props[87] = "1"; t.props[57] = gs.join("."); return t; };
const mix = (a, b, k) => a.map((v, i) => Math.round(v + (b[i] - v) * k));
// the kit's colours on one hue: near-black body, thin bright rim, two mid tones, one accent
function tones(c, o) { const p = c.pal, key = JSON.stringify(o.colours || p.light); c.fxkitTones = c.fxkitTones || {};
  if (c.fxkitTones[key]) return c.fxkitTones[key];
  const q = Object.assign({ body: mix(p.bg, [0, 0, 0], 0.55), low: mix(p.bg, p.deep, 0.75), mid: mix(p.deep, p.soft, 0.45), rim: p.light, accent: p.accent }, o.colours || {});
  return c.fxkitTones[key] = { q, body: c.channel(q.body), low: c.channel(q.low), mid: c.channel(q.mid), rim: c.channel(q.rim), accent: c.channel(q.accent), glow: c.channel(q.accent, { blend: true, opacity: 0.9 }) }; }

// ---- reactions ----
// the level's one listener for an event kind: its group is spawned each time the player does it
function listener(c, kind, out) { c.fxkitEv = c.fxkitEv || {}; if (c.fxkitEv[kind]) return c.fxkitEv[kind];
  const g = c.group(), x = (c.path[0].x || 0) + 1; out.push(K.trig(3604, x, { 430: EV[kind].join("."), 51: String(g) })); return c.fxkitEv[kind] = g; }
// a group that is on only while the route is in x0..x1
function windowOf(c, x0, x1, out) { const w = c.offAtStart(c.group()); out.push(T.toggle(Math.max(x0, c.path[0].x + 2), w, true), T.toggle(x1, w, false)); return w; }
doc.react = "deco answers the player: {on: 'land' | 'jump' | 'orb' | ..., x0, x1, group, dy, dx, out, back, flash: {group, from}}: the group goes dx, dy in `out` s and comes back in `back` s; flash = that group lights to 1 and settles to `from`";
KIT.react = (c, o) => { const out = [], g = listener(c, o.on || "land", out), w = o.window || windowOf(c, o.x0, o.x1, out), x = o.x0, a = o.out ?? 0.1, b = o.back ?? 0.3, dx = o.dx || 0, dy = o.dy ?? 0;
  if (o.group && (dx || dy)) { const ret = c.group();
    out.push(spawned(T.move(x, o.group, dx, dy, a, 15), g, w), spawned(K.trig(1268, x, { 51: String(ret), 63: r3(a) }), g, w), spawned(T.move(x, o.group, -dx, -dy, b, 13), ret)); }
  if (o.flash) { const ret = c.group();
    out.push(spawned(T.alpha(x, o.flash.group, 1, 0), g, w), spawned(K.trig(1268, x, { 51: String(ret), 63: "0.05" }), g, w), spawned(T.alpha(x, o.flash.group, o.flash.from ?? 0.3, o.flash.secs ?? 0.35), ret)); }
  return out; };

doc.panel = "one platform dressed and alive: {x0, x1, top, bottom, motif: 'facets' | 'strata' | 'plates', hang: 0..1 how much hangs under it, dip, seed, colours}: dark body, a hair-thin lit edge, an uneven motif inside; a landing dips the underside and lights the edge, a jump kicks it up, the motif drifts all the time";
KIT.panel = (c, o) => { const out = [], t = tones(c, o), R = K.rng(o.seed || Math.round(o.x0 * 7 + o.top) || 1), { x0, x1, top, bottom } = o, w = x1 - x0, h = top - bottom, m = 3;
  const gm = c.group(), gh = c.group(), gl = c.group();
  out.push(rect(x0, bottom, x1, top, t.body, 1));
  if (o.motif === "strata") {        // slanted bands of two tones, wide and narrow, cut at the body's edges
    let x = x0 + 8; while (x < x1 - 14) { const b = 7 + R() * 20, s = Math.min(h - 2 * m - 6, 26); if (x + b + s < x1 - 10) out.push(...poly([[x, bottom + m + 3], [x + b, bottom + m + 3], [x + b + s, top - m - 7], [x + s, top - m - 7]], R() < 0.3 ? t.mid : t.low, 2, gm)); x += b + 6 + R() * 12; }
  } else if (o.motif === "plates") { // bolted plates of uneven widths, each with a lit top edge
    let x = x0 + 8; while (x < x1 - 16) { const b = Math.min(x1 - 8 - x, 18 + R() * 40), y1 = top - m - 7, y0 = bottom + m + 3 + (h > 40 ? R() * h * 0.3 : 0); out.push(rect(x, y0, x + b - 3, y1, t.low, 2, gm), rect(x + 2, y1 - 3, x + b - 5, y1 - 1.5, t.mid, 3, gm)); x += b + 2; }
  } else {                           // cut stone: a ragged line of facets, light from the upper left
    const yb = bottom + m + 3, yt = top - m - 8; let x = x0 + 8, l = yb + (yt - yb) * 0.7;
    while (x < x1 - 14) { const w1 = Math.min(x1 - 8 - x, 20 + R() * 34), r = yb + (yt - yb) * (0.5 + R() * 0.5), px = x + w1 * (0.3 + R() * 0.4), py = yb + (Math.min(l, r) - yb) * (0.2 + R() * 0.5), x2 = x + w1 - 2;
      out.push(...poly([[x, yb], [px, py], [x, l]], t.low, 2, gm), ...poly([[x, l], [px, py], [x2, r]], t.mid, 2, gm), ...poly([[x2, r], [px, py], [x2, yb]], R() < 0.4 ? t.mid : t.low, 2, gm)); x += w1 + 2; l = yb + (yt - yb) * (0.5 + R() * 0.5); } }
  // the underside: broken blunt stone, never points (a point reads as a spike), some with a lit face; they reach up behind the
  // body, so a dip opens no gap under it
  const hang = o.hang ?? 0.6, dip = o.dip ?? 9, root = Math.min(h - 3 - dip * 0.7, dip + 5); if (hang > 0) { let x = x0 + 2; while (x < x1 - 16) { const b = Math.min(x1 - 2 - x, 20 + R() * 46), l = (8 + R() * R() * 34) * hang + 3, i = Math.min(b * 0.3, l * (0.3 + R() * 0.5)), j = Math.min(b * 0.3, l * (0.2 + R() * 0.4)), l2 = l * (0.7 + R() * 0.3);
    out.push(...poly([[x, bottom + root], [x + b, bottom + root], [x + b - j, bottom - l2], [x + i, bottom - l]], t.low, -1, gh)); if (l > 9) out.push(...poly([[x + 3, bottom + root], [x + b * 0.45, bottom + root], [x + i + 2, bottom - l + 2]], t.mid, 0, gh)); x += b * (1 + R() * 0.5); } }
  const e = o.edge ?? 1.8; out.push(rect(x0, top - e, x1, top, t.rim, 6), rect(x0, bottom, x0 + e * 0.7, top, t.mid, 5), rect(x1 - e * 0.7, bottom, x1, top, t.mid, 5), rect(x0, bottom, x1, bottom + e * 0.7, t.mid, 5));
  // the light under the top edge: at rest faint, full on a landing (GD's soft gradient, solid side up).
  // On T2: GD draws a layer's blending pieces UNDER its plain ones, so on T1 the body hid it (first GD run, 2026-12-23)
  for (let x = x0; x < x1 - 1; x += 120) { const b = Math.min(120, x1 - x); out.push(D(1293, x + b / 2, top - 8, { ch: t.glow, z: "T2", zo: -4, sx: b / 15, sy: 16 / 30, flipY: true, groups: [gl] })); }
  out.push(T.alpha(c.path[0].x - 14, gl, 0.3, 0));
  const win = windowOf(c, x0 - 45, x1 + 45, out);
  if (o.react !== false) { out.push(...KIT.react(c, { on: "land", window: win, x0, group: gh, dy: -dip, out: 0.08, back: 0.35, flash: { group: gl, from: 0.3, secs: 0.45 } }));
    out.push(...KIT.react(c, { on: "jump", window: win, x0, group: gh, dy: dip * 0.7, out: 0.06, back: 0.3 })); }
  // the drift: the motif slides a little and back while the platform is on screen (1 every ~1.6 s, sine)
  const ta = c.tAt(x0) - 1.6, tb = c.tAt(x1) + 0.8, sh = o.drift ?? 5; let k = 0; for (let q = Math.max(0.1, ta); sh && q < tb; q += 0.8, k++) out.push(T.move(c.xAt(q), gm, k % 2 ? -sh : sh, 0, 0.8, 13));
  return out; };

doc.flare = "an orb answers when it is hit: {x, y, rays, size, colour}: thin uneven streaks fly out of it and fade, a small light flash; nothing before the hit";
KIT.flare = (c, o) => { const out = [], ch = c.channel(o.colour || [255, 214, 120], { blend: true, opacity: 1 }), soft = c.channel(o.colour || [255, 200, 90], { blend: true, opacity: 0.26 }), R = K.rng(Math.round(o.x + o.y) || 1), n = o.rays || 7, S = o.size || 1, g = listener(c, "orb", out), w = windowOf(c, o.x - 60, o.x + 60, out), fade = c.hideAtStart(c.group()), later = c.group(), turn = R() * 6.28;
  for (let i = 0; i < n; i++) { const a = turn + (i % 3 ? 0.35 + (i / n) * 1.5 : 3.6 + i * 0.22) + R() * 0.5, l = (9 + R() * R() * 34) * S, r0 = (17 + R() * 5) * S, ray = c.group(), ca = Math.cos(a), sa = Math.sin(a);
    out.push(bar(o.x + ca * r0, o.y + sa * r0, o.x + ca * (r0 + l), o.y + sa * (r0 + l), 1.4 + R() * 1.4, ch, 2, [ray, fade], { z: "B1" })); out.push(spawned(T.move(o.x, ray, ca * 34 * S, sa * 34 * S, 0.4, 12), g, w)); }
  // the flash: small still disks stacked, so it fades outward (one big disk is a flat plate in GD; 50 / 497 pulse with the music). Rays
  // and flash lie behind the player (B1).
  for (const d of [8, 12, 16, 21, 26, 31, 37, 43, 50, 57, 65, 74]) out.push(D(1764, o.x, o.y, { ch: soft, z: "B1", zo: 1, s: d / 8 * S, groups: [fade] }));
  out.push(spawned(T.alpha(o.x, fade, 1, 0), g, w), spawned(K.trig(1268, o.x, { 51: String(later), 63: "0.06" }), g, w), spawned(T.alpha(o.x, fade, 0, 0.36), later)); return out; };

doc.lean = "background deco answers the button: {t0, t1, group, dx, dy, deg, centre, secs}: moves / turns while the button is down, goes back on release (ship, wave, robot parts)";
KIT.lean = (c, o) => { const out = [], x = c.xAt(o.t0), w = windowOf(c, x, c.xAt(o.t1), out), s = o.secs || 1.2;
  for (const [ev, k] of [["press", 1], ["release", -1]]) { const g = listener(c, ev, out);
    if (o.dx || o.dy) out.push(spawned(T.move(x, o.group, k * (o.dx || 0), k * (o.dy || 0), s, 15), g, w)); if (o.deg) out.push(spawned(T.rotate(x, o.group, k * o.deg, s, { ease: 15, centre: o.centre }), g, w)); }
  return out; };

// ---- on the player ----
doc.streak = "a small soft trail that stays where the player was: {t0, t1, colour, size, life, a}: one particle emitter riding the player by advanced follow (so it is right in every mode and through spider teleports), no light, no square";
// GD lets the particles out once a frame (5+ units apart, more in a jump): only wide, very faint, overlapping ones read as one soft
// band; small ones are a row of dots, spread ones puffs (six settings in GD: tools/fxtraillab.js, LABS.md)
KIT.streak = (c, o) => { const g = c.group(), x = c.xAt(o.t0), rgb = (o.colour || c.pal.light).map(v => +(v / 255).toFixed(3)), dim = rgb.map(v => +(v * 0.55).toFixed(3)), size = o.size ?? 14, life = o.life ?? 0.38;
  const e = D(2065, x - 6, c.yAt(o.t0), { z: "B1", zo: 1, groups: [g] });
  e.props[145] = TRAIL.settings(Object.assign({ max: Math.ceil(life * 260) + 20, life, lifeV: 0.05, rate: 240, angle: 180, angleV: 0, speed: 0, speedV: 0, spreadX: 3, spreadY: o.spread ?? 3, size, sizeV: 1, endSize: o.endSize ?? 4, rgb, endRgb: dim, a: o.a ?? 0.15, endA: 0, pos: 1, tex: 25 }, o.settings));
  const out = [e, K.trig(3016, x, { 51: String(g), 138: "1", 298: "50000", 316: "1000", 64: "1", 67: "1", 96: "1", 116: "1", 507: "1" })];
  if (o.t1 != null) out.push(T.toggle(c.xAt(o.t1), g, false)); return out; };

doc.pathMarks = "where to go next: {t0, t1, step, colour, clear: [{x, y, r}]}: (none inside `clear`: an orb, a portal) short thin strokes lying along the coming path that light up ~0.7 s ahead of the player and go out as they pass; for a dash, a blind drop or a far platform, not for everything";
KIT.pathMarks = (c, o) => { const out = [], ch = o.ch || c.channel(o.colour || c.pal.light, { opacity: 0.85 }), step = o.step || 0.09, lead = o.lead ?? 0.7; let i = 0; const n = Math.max(1, Math.round((o.t1 - o.t0) / step));
  for (let k = 0; k < n; k++, i++) { const t = o.t0 + (k + 0.5) * step, a = [c.xAt(t - step * 0.28), c.yAt(t - step * 0.28)], b = [c.xAt(t + step * 0.28), c.yAt(t + step * 0.28)]; if ((o.clear || []).some(q => Math.hypot(c.xAt(t) - q.x, c.yAt(t) - q.y) < (q.r || 30))) continue; const g = c.hideAtStart(c.group());
    out.push(bar(a[0], a[1], b[0], b[1], 2.4, ch, 0, g, { z: "B1" }), T.alpha(c.xAt(Math.max(0.1, t - lead)), g, 0.85, 0.2), T.alpha(c.xAt(t - 0.13), g, 0, 0.09)); }
  return out; };

// ---- structures and hazards as you pass ----
doc.arrive = "pieces come to their place just ahead of the player: {objects, x, dx, dy, lead, secs, ease, group}: built dx, dy away, moved home so they land `lead` s before the player is at x (popular levels: 0.5-1 block, 0.4-1 s, home 0.6 s ahead). Deco only";
KIT.arrive = (c, o) => { const g = o.group || c.group(), dx = o.dx || 0, dy = o.dy ?? -30, secs = o.secs ?? 0.6, t = Math.max(0.05, c.tAt(o.x) - (o.lead ?? 0.6) - secs);
  return o.objects.map(q => { const p = Object.assign({}, q.props); p[57] = [p[57], g].filter(v => v != null && v !== "").join("."); return Object.assign({}, q, { x: q.x + dx, y: q.y + dy, props: p }); }).concat(T.move(c.xAt(t), g, -dx, -dy, secs, o.ease ?? 15)); };

doc.shed = "the platform you leave breaks up behind you: {x0, x1, y, n, seed, colours}: 3-6 stones from its underside fall, turn and fade once the player is past; the platform itself stays";
KIT.shed = (c, o) => { const out = [], t = tones(c, o), R = K.rng(o.seed || Math.round(o.x0) || 3), n = o.n || 5; for (let i = 0; i < n; i++) { const x = o.x0 + (o.x1 - o.x0) * (i + 0.2 + R() * 0.6) / n, s = 7 + R() * 9, y = o.y - s * 0.6, g = c.group(), mid = c.group(), pts = []; const k = 5;
    for (let j = 0; j < k; j++) { const a = (j + R() * 0.6) / k * 2 * Math.PI; pts.push([x + Math.cos(a) * s, y + Math.sin(a) * s * 0.8]); }
    out.push(...poly(pts, t.low, -1, [g]), ...poly([pts[0], pts[1], pts[2], [x, y]], t.mid, 0, [g]), D(211, x, y, { ch: t.body, z: "T1", zo: 0, s: 0.05, groups: [g, mid] }));
    const q = c.tAt(x) + 0.12 + R() * 0.15, d = 1 + R() * 0.5; out.push(T.move(c.xAt(q), g, (R() - 0.5) * 30, -(70 + R() * 80), d, 14), T.rotate(c.xAt(q), g, (R() < 0.5 ? -1 : 1) * (20 + R() * 50), d, { centre: mid, ease: 14 }), T.alpha(c.xAt(q + d * 0.6), g, 0, d * 0.4)); }
  return out; };

doc.wake = "hazards light up as you come: {hazards: [{x, y, rot, s}], lead, colours}: a lit facet and a thin bright edge inside each spike, dim from afar, full ~0.5 s before the player reaches it, dim again behind. The spike's shape and hitbox stay";
KIT.wake = (c, o) => { const out = [], t = tones(c, o), lead = o.lead ?? 0.5; const by = new Map(); for (const h of o.hazards) { const k = Math.round(h.x / 60); if (!by.has(k)) by.set(k, []); by.get(k).push(h); }
  for (const list of by.values()) { const g = c.group(), at = c.tAt(Math.min(...list.map(h => h.x)));
    for (const h of list) { const s = h.s || 1, a = -(h.rot || 0) * Math.PI / 180, P = pts => pts.map(([x, y]) => [h.x + (x * Math.cos(a) - y * Math.sin(a)) * s, h.y + (x * Math.sin(a) + y * Math.cos(a)) * s]);
      const O = { z: "T2" }; out.push(...poly(P([[-13.5, -14], [13.5, -14], [0, 13.5]]), t.body, 1, [], O)); const [A, B, C] = P([[-14, -14.5], [0, 14], [14, -14.5]]); out.push(bar(A[0], A[1], B[0], B[1], 1.8, t.rim, 4, [], O), bar(B[0], B[1], C[0], C[1], 1.8, t.rim, 4, [], O));
      out.push(...poly(P([[-9.5, -13], [1.5, -13], [0, 7]]), t.accent, 2, g, O), ...poly(P([[1.5, -13], [8.5, -13], [0, 7]]), t.mid, 2, g, O)); }
    out.push(T.alpha(c.path[0].x - 14, g, 0.35, 0), T.alpha(c.xAt(Math.max(0.05, at - lead - 0.2)), g, 1, 0.2), T.alpha(c.xAt(at + 0.35), g, 0.35, 0.4)); }
  return out; };

doc.bolt = "thin bright lightning: {x0, y0, x1, y1, times, forks, seed, colour}: a hair-thin white line with a soft light round it, another shape each time, two flickers, gone in 0.25 s";
// a soft light on both sides of a line: GD's gradient (1293: solid at the bottom, nothing at the top), its solid side on the line
const halo = (ax, ay, bx, by, r, ch, g, z) => { const L = Math.hypot(bx - ax, by - ay), nx = -(by - ay) / L, ny = (bx - ax) / L, a = -Math.atan2(by - ay, bx - ax) * 180 / Math.PI;
  return [1, -1].map(s => D(1293, (ax + bx) / 2 + s * nx * r / 2, (ay + by) / 2 + s * ny * r / 2, { ch, z, zo: 5, sx: L / 15, sy: r / 30, rot: a + (s < 0 ? 180 : 0), groups: [g] })); };
KIT.bolt = (c, o) => { const out = [], white = c.channel([255, 255, 255]), gl = c.channel(o.colour || c.pal.accent, { blend: true, opacity: 0.5 }), R = K.rng(o.seed || Math.round(o.x0 + o.y1) || 5), shapes = Math.min(3, o.times.length), gs = [], z = o.z || "B1";
  const line = (ax, ay, bx, by, jit, n, w, g) => { const pts = [[ax, ay]], L = Math.hypot(bx - ax, by - ay), nx = -(by - ay) / L, ny = (bx - ax) / L; for (let i = 1; i < n; i++) { const k = (i + (R() - 0.5) * 0.5) / n, j = (R() - 0.5) * 2 * jit; pts.push([ax + (bx - ax) * k + nx * j, ay + (by - ay) * k + ny * j]); } pts.push([bx, by]);
    for (let i = 1; i < pts.length; i++) { out.push(...halo(...pts[i - 1], ...pts[i], w * 7, gl, g, z), bar(...pts[i - 1], ...pts[i], w, white, 6, g, { z })); } return pts; };
  for (let s = 0; s < shapes; s++) { const g = c.hideAtStart(c.group()), L = Math.hypot(o.x1 - o.x0, o.y1 - o.y0), pts = line(o.x0, o.y0, o.x1, o.y1, L * 0.09, Math.max(4, Math.round(L / 28)), 1.6, g); gs.push(g);
    for (let f = 0; f < (o.forks ?? 2); f++) { const p = pts[1 + Math.floor(R() * (pts.length - 2))], a = Math.atan2(o.y1 - o.y0, o.x1 - o.x0) + (R() < 0.5 ? -1 : 1) * (0.5 + R() * 0.5), l = L * (0.15 + R() * 0.15); line(p[0], p[1], p[0] + Math.cos(a) * l, p[1] + Math.sin(a) * l, l * 0.12, 3, 1, g); } }
  o.times.forEach((t, i) => { const g = gs[i % shapes]; out.push(T.alpha(c.xAt(t), g, 1, 0), T.alpha(c.xAt(t + 0.05), g, 0.4, 0), T.alpha(c.xAt(t + 0.09), g, 1, 0), T.alpha(c.xAt(t + 0.13), g, 0, 0.14)); }); return out; };

doc.gate = "a portal's door opens as you come: {x, y, h, open, lead, colours}: two heavy leaves with lit inner edges, 4 blocks apart 0.45 s before the player is there (back-out), never closed on the player";
KIT.gate = (c, o) => { const out = [], t = tones(c, o), h = o.h || 60, w = o.w || 40; for (const s of [1, -1]) { const g = c.group(), y0 = o.y, y1 = o.y + s * h, k = 0.45, Z = { z: "B1" };
    out.push(...poly([[o.x - w / 2, y0], [o.x + w / 2, y0], [o.x + w * 0.8, y0 + s * h * 0.35], [o.x + w * 0.5, y1], [o.x - w * 0.5, y1], [o.x - w * 0.8, y0 + s * h * 0.35]], t.low, 2, g, Z), ...poly([[o.x - w * 0.36, y0 + s * 7], [o.x + w * 0.05, y0 + s * 7], [o.x + w * 0.12, y0 + s * h * 0.45], [o.x - w * 0.3, y0 + s * h * 0.8]], t.mid, 3, g, Z), rect(o.x - w / 2, y0, o.x + w / 2, y0 + s * 2.2, t.rim, 4, g, Z));
    out.push(T.move(c.xAt(Math.max(0.05, c.tAt(o.x) - (o.lead ?? 0.45) - k)), g, 0, s * (o.open ?? 60), k, 18)); } return out; };

// ---- the whole picture ----
doc.impact = "a cut between two places: {t, colours: {channel: [r,g,b]}, dark, hold, secs}: every named channel drops to near-black (or `dark`) for `hold` s, then opens in its new colour in `secs` s. Colours only: no cover over the screen";
KIT.impact = (c, o) => { const out = [], h = o.hold ?? 0.12; for (const [ch, rgb] of Object.entries(o.colours)) { const op = o.opacity && o.opacity[ch] != null ? o.opacity[ch] : 1, dk = o.dark || [6, 6, 10], a = T.colour(c.xAt(o.t), +ch, dk, 0, op), b = T.colour(c.xAt(o.t + h), +ch, rgb, o.secs ?? 0.35, op); if ((o.blend || []).includes(+ch)) { a.props[17] = "1"; b.props[17] = "1"; } out.push(a, b); } return out; };
doc.hit = "a short local flash on a strong note: {times, group, rgb, fade}: that group only, on at once, gone in 0.2 s (popular levels: 0 / 0 / 0.2 s, 4-5 a second in the loud parts). Never a level-wide group";
KIT.hit = (c, o) => o.times.map(t => T.pulse(c.xAt(t), o.group, o.rgb || c.pal.light, 0, 0, o.fade ?? 0.2, { group: true }));
doc.zooms = "the camera breathes with the parts: {plan: [{t, z, secs}]}: zoom 0.75-1, most of the level a bit out (popular levels: under 1 for half the time, 27 changes a minute, ours had 2). Eased in-out; a small knock on a hit = {t, z, knock: 0.03}. make.js adds the centring offset; a tool that writes a finished level runs tools/zoomcentre.js";
KIT.zooms = (c, o) => o.plan.flatMap(p => { const z = (x, to, s, e) => { const t = T.zoom(x, to, s); t.props[30] = String(e); t.props[85] = "2"; return t; }; return p.knock ? [z(c.xAt(p.t), p.z + p.knock, 0.05, 3), z(c.xAt(p.t + 0.05), p.z, 0.25, 13)] : [z(c.xAt(p.t), p.z, p.secs ?? 0.8, 13)]; });

// GD fades every object in and out at the screen's sides by its own centre, so a platform made of small pieces went grey and
// patchy there (seen in Canvas Run, 2026-12-23): 64 = don't fade, 67 = don't enter, on every drawn piece of the kit
const DRAWN = new Set([211, 693, 1293, 1764]);
for (const k of Object.keys(doc)) { const f = KIT[k]; KIT[k] = (c, o) => { const out = f(c, o); for (const q of out) if (DRAWN.has(q.id)) { q.props[64] = "1"; q.props[67] = "1"; } return out; }; }

module.exports = Object.assign(KIT, { doc, EV, tones, poly, bar, rect, listener, windowOf });
if (require.main === module) for (const k of Object.keys(doc)) console.log(`${k}\n    ${doc[k]}`);
