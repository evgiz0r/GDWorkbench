// tools/storyfight.js -- the interaction kit: deco that the player fights (STORYFIGHT.md).
//   const SF = require("./storyfight.js"); const kit = SF.kit({ xOfT, ctx });   // ctx: tools/effects.js FX.context
//   kit.base({ sky, ground })            the whole-level machinery: player-relative locks, GD's ground hidden and our own
//                                        drawn in its place
//   kit.family({ colours, arrive: [t0, t1] })   three cubes behind the player that walk in, hop and follow
//   kit.skeleton({ tHit, hp, ... })      a big skeleton buried in the ground: wakes, rises, runs at the player; a jump into
//                                        its upper body hits it (flash, knockback, a bone chip, a slash); the last hit kills
//   kit.sword({ tGive, t1 }) / kit.laser({ t0, t1 })  what a press does: a sword swing / a laser beam ahead (event 69)
//   kit.wraith({ tMid, y, hp, ... })     a big soft demon in the air: a laser beam on it hits it, the last hit dissolves it
//   kit.say(t0, t1, text, dx, dy)        a speech line over the family, locked to the player
//   kit.objects()                         everything made, + the prelude
// How it works in GD (keys read from 48 rated 2.2 levels, STORYFIGHT.md "GD's interaction triggers"):
//   - a collision trigger 1815 (player 1, 138 = 1) meets a collision block 1816 on the monster -> it SPAWNS the hit group
//   - the kill is a plain hazard: a hidden column of spikes (opacity 0, the whole height) rides just behind each monster, so
//     a monster nobody cut down kills the player as it reaches the family (v2, 2026-11-30: in GD the v1 body-block-meets-
//     family-block collision never fired, an idle player lived). The last hit switches the column off with the body.
//   - only the laser's beam is a dynamic collision block (94); the monsters' stage blocks are not (GD checks a dynamic block
//     against the others: one dynamic side is enough either way)
//   - hit points = stages: block j is on; hit j switches it off, and 0.35 s later block j+1 on (a new collision start)
//   - an event trigger 3604 (430 = 69, the button goes down in any mode) spawns the sword swing / the laser
//   - the sim (lib/physics.js "listeners") and the viewer (lib/vfx.js, the run's spawn log) do the same.
// Coordinates: player-relative objects (locked to the player from the level start) are placed at dx (x) and 15 + dy (y),
// the player's place at the first tick.
"use strict";
const FX = require("./effects.js"), K = require("./scenekit.js"), SV = require("./svg2gd.js");
const T = FX.T, V = 311.58;
const D = (id, x, y, o) => K.obj(id, x, y, o);
const r3 = v => String(Math.round(v * 1000) / 1000);
// a trigger spawned by a group (62), that may fire again each time (87 multi)
const sp = (o, g) => { o.props["62"] = "1"; o.props["87"] = "1"; o.props["57"] = String(g); delete o.props["36"]; return o; };
const spawn = (g, delay) => K.trig(1268, 0, { 51: String(g), 63: r3(delay || 0) });
const stop = g => K.trig(1616, 0, { 51: String(g) });
const coll = (x, a, b, g, o = {}) => K.trig(1815, x, Object.assign(a === "P1" ? { 138: "1" } : { 80: String(a) }, { 95: String(b), 51: String(g), 56: "1" }, o.exit ? { 93: "1" } : {}));
const event = (x, evs, g) => K.trig(3604, x, { 430: evs.join("."), 51: String(g) });
const col = (ch, rgb, secs, op, blend) => { const t = K.colour(0, ch, rgb, secs, op); if (blend) t.props["17"] = "1"; return t; };
const cblock = (x, y, w, h, id, groups, dyn) => K.obj(1816, x, y, { sx: w / 30, sy: h / 30, groups, props: Object.assign({ 80: String(id) }, dyn ? { 94: "1" } : {}) });

function kit({ xOfT, ctx }) {
  const out = [], add = (...as) => { for (const a of as) for (const o of [].concat(a)) out.push(o); };
  let nextId = 50; const blockId = () => nextId++;
  const ids = { family: blockId(), body: blockId(), laser: blockId() };
  const G = { P: ctx.group(), PY: ctx.group() };         // locked to the player: x / x and y, the whole level
  const rect = (x, y, w, h, ch, z, zo, groups, o = {}) => D(211, x, y, Object.assign({ ch, z, zo, sx: w / 30, sy: h / 30, groups: [].concat(groups || []) }, o));
  const poly = (pts, ch, z, zo, groups) => { const r = []; for (let i = 1; i + 1 < pts.length; i++)
    for (const t of SV.triToRight([pts[0], pts[i], pts[i + 1]].map(([x, y]) => [x, -y]), null, 1, 0.6))
      r.push(D(693, t.x, -t.y, { ch, z, zo, sx: t.w / 30, sy: t.h / 30, rot: ((t.rot % 360) + 360) % 360, flipX: !!t.fx, groups: [].concat(groups || []) })); return r; };
  const disc = (x, y, r, ch, z, zo, groups, n = 8) => { const pts = []; for (let i = 0; i < n; i++) { const a = 2 * Math.PI * i / n; pts.push([x + r * Math.cos(a), y + r * Math.sin(a)]); } return poly(pts, ch, z, zo, groups); };
  const fade = (x, g, to, secs) => T.alpha(x, g, to, secs);
  const at = t => xOfT(t);
  const K_ = { kill: ctx.group(), famHit: ctx.group(), fam: ctx.group(), famY: ctx.group() };
  const api = { G, ids, rect, poly, disc, add, at, sp, spawn, stop, coll, event, cblock, groups: K_ };

  // ---- the whole level
  api.base = (o = {}) => {
    const end = o.end || 200;
    add(T.hideGameUI(-2), T.lockPlayer(-10, G.P, end + 10), T.lockPlayer(-10, G.PY, end + 10, { y: true }));
    if (o.zoom) add(T.zoomE(-5, o.zoom, 0));
    // the sky and the ground: bands even in x, locked to the player, so a stop looks still and GD's background never shows
    const sky = o.sky || [[10, 12, 26], [16, 18, 38], [24, 24, 52], [34, 30, 62]];
    const skyCh = [];
    sky.forEach((rgb, i) => { const ch = ctx.channel(rgb); skyCh.push(ch); add(rect(60, -200 + 1100 - i * 260, 2200, 1100 - i * 260 > 0 ? 1100 : 1100, ch, "B5", -10 + i, [G.P])); });   // B5: the farthest layer, nothing static on it (tools/depthflip.js)
    const gch = ctx.channel(o.ground || [18, 16, 24]), lch = ctx.channel(o.groundLine || [70, 60, 90]);
    add(rect(60, -160, 2200, 320, gch, "T3", 20, [G.P]), rect(60, -1.5, 2200, 3, lch, "T3", 21, [G.P]));
    // o.turn = {x, secs, sky, ground, groundLine}: the world's colours fade to these at x (v6: a darker skeleton part, the
    // ship's sky back to its own colours after it)
    for (const tu of [].concat(o.turn || [])) {
      (tu.sky || []).forEach((rgb, i) => skyCh[i] && add(K.colour(tu.x, skyCh[i], rgb, tu.secs || 1)));
      if (tu.ground) add(K.colour(tu.x, gch, tu.ground, tu.secs || 1)); if (tu.groundLine) add(K.colour(tu.x, lch, tu.groundLine, tu.secs || 1)); }
  };
  // ---- the kill: a hidden column of spikes over the whole height (y 0-300), at x, in groups (it rides with its monster)
  api.column = (x, dy, groups) => { const kch = api._kch || (api._kch = ctx.channel([255, 0, 0], { opacity: 0 }));
    for (const y of [30, 90, 150, 210, 270]) add(D(8, x, y + dy, { ch: kch, sx: 1, sy: 5.5, z: "B1", groups: [].concat(groups) })); };

  // ---- the family: three cubes with eyes, behind the player (relative x -55, -95, -135), walking in over `arrive`
  api.family = (o = {}) => {
    const cols = o.colours || [[255, 190, 70], [110, 200, 255], [255, 120, 170]];
    const [ta, tb] = o.arrive || [0.6, 3.2], walk = ctx.group(); K_.walk = walk;
    const eye = ctx.channel([20, 20, 30]), wh = ctx.channel([255, 255, 255]);
    K_.cubes = [];
    cols.forEach((rgb, i) => {
      const g = ctx.group(), dx = -55 - 40 * i, s = 24 - 2 * i, ch = ctx.channel(rgb), dk = ctx.channel(rgb.map(v => Math.round(v * 0.55)));
      const x = dx - (o.from || 380), y = s / 2;
      const gs = [G.P, K_.fam, K_.famY, walk, g];
      const Z = o.z || "T1", z0 = o.zo || 0;   // o.z "B2": a back lane, behind the play blocks (v2: no walking through walls)
      add(rect(x, y, s + 4, s + 4, dk, Z, z0 + 1, gs), rect(x, y, s, s, ch, Z, z0 + 2, gs),
          rect(x + s * 0.18, y + s * 0.12, s * 0.22, s * 0.3, wh, Z, z0 + 3, gs), rect(x + s * 0.38, y + s * 0.12, s * 0.22, s * 0.3, wh, Z, z0 + 3, gs),
          rect(x + s * 0.22, y + s * 0.08, s * 0.1, s * 0.16, eye, Z, z0 + 4, gs), rect(x + s * 0.42, y + s * 0.08, s * 0.1, s * 0.16, eye, Z, z0 + 4, gs));
      K_.cubes.push({ g, dx, s, rgb });
    });
    add(T.move(at(ta), walk, o.from || 380, 0, tb - ta, 13));
  };
  // small hops of the family cubes on x-fired triggers (each cube a bit apart), from t0 to t1 every `every` s
  api.hops = (t0, t1, every = 0.5, h = 10) => {
    for (const [i, c] of (K_.cubes || []).entries()) for (let t = t0 + i * 0.12; t < t1; t += every)
      add(T.move(at(t), c.g, 0, h, every * 0.4, 15), T.move(at(t + every * 0.4), c.g, 0, -h, every * 0.4, 14));
  };

  // ---- a speech line: over the family, locked to the player, fading in and out
  api.say = (t0, t1, text, o = {}) => {
    const g = ctx.hideAtStart(ctx.group()), ch = o.ch || (api._txt || (api._txt = ctx.channel([255, 248, 230])));
    const bch = api._bub || (api._bub = ctx.channel([8, 8, 16], { opacity: 0.7 }));
    const dx = o.dx ?? -40, y = o.y ?? 120, w = Math.max(80, text.length * 7.6 + 20), gs = [o.y != null && o.py ? G.PY : G.P, g];
    // the plate one layer behind the words: GD draws text under a plain block on its own layer (tools/textcover.js); plate and
    // frame on T3, words on T4, as tools/levelsigns.js. v4 (Evgeni 2026-11-30: "lets make the text surrounded in frame there
    // as well (as always)"): every line's plate gets the one frame style (lib/plateframe.js: bevel, inner line, notched corners)
    const fdk = api._frd || (api._frd = ctx.channel([70, 52, 96])), fl = api._frl || (api._frl = ctx.channel([214, 186, 255]));
    const frm = require("../lib/plateframe.js").frame({ x: dx, y, w, h: 32, light: fl, dark: fdk, line: fl, zo: 41,
      make: (id, fx, fy, q) => D(id, fx, fy, { ch: q.ch, z: "T3", zo: q.zo, sx: q.sx, sy: q.sy, rot: q.rot, groups: gs.slice() }) });
    add(K.text(dx, y, text, o.s || 0.45, { ch, z: "T4", zo: 50, groups: gs }), rect(dx, y, w, 32, bch, "T3", 40, gs), ...frm);
    add(fade(at(t0), g, 1, 0.25), fade(at(t1 - 0.3), g, 0, 0.3));
  };

  // ---- the sword: given by the first family cube (moves from it into the hand), swings on every press
  api.sword = (o) => {
    const g = ctx.hideAtStart(ctx.group()), hand = ctx.group(), swing = ctx.group(), back = ctx.group();
    const steel = ctx.channel([214, 224, 236]), edge = ctx.channel([255, 255, 255]), hilt = ctx.channel([96, 58, 30]), gold = ctx.channel([236, 186, 60]);
    const hx = 17, hy = 17, gs = [G.PY, g];
    const from = (K_.cubes && K_.cubes[0]) ? K_.cubes[0].dx : -55, ox = from - hx;   // drawn at the giver, moved into the hand
    add(rect(hx + ox, hy - 4, 4, 9, hilt, "T2", 1, gs.concat(hand)), rect(hx + ox, hy - 9.5, 6, 3, gold, "T2", 2, gs),
        rect(hx + ox, hy + 1.5, 14, 3, gold, "T2", 3, gs));
    add(poly([[hx + ox - 2.5, hy + 3], [hx + ox + 2.5, hy + 3], [hx + ox + 2.5, hy + 30], [hx + ox, hy + 36], [hx + ox - 2.5, hy + 30]], steel, "T2", 4, gs));
    add(rect(hx + ox + 0.8, hy + 16, 0.9, 24, edge, "T2", 5, gs));
    add(fade(at(o.tGive), g, 1, 0.3), T.move(at(o.tGive + 0.4), g, -ox, 0, 0.8, 13));
    // the swing: a quick cut forward and back, about the hand
    add(event(at(o.tGive + 1.3), [69], swing));
    add(sp(T.rotate(0, g, 100, 0.07, { centre: hand }), swing), sp(spawn(back, 0.09), swing), sp(T.rotate(0, g, -100, 0.16, { centre: hand }), back));
    if (o.t1) add(fade(at(o.t1), g, 0, 0.4));
    api._swordG = g; api._swordLis = swing;
    return g;
  };

  // ---- the hit stages shared by skeletons and wraiths.
  //   m: {g (whole), parts: [[group, dx, dy, deg]], ch (flash channel), rgb, hp, kb, blocks: [{x, y, w, h}], hitter: "P1" | laser id,
  //       wakeOn: t (blocks switched on), run: group of the run trigger, chip}
  function hits(m) {
    const n = Math.max(1, m.hp || 1), stages = [];
    for (let j = 0; j < n; j++) { const bg = ctx.offAtStart(ctx.group()), id = blockId(); stages.push({ bg, id });
      add(cblock(m.box.x, m.box.y, m.box.w, m.box.h, id, [m.g, bg])); }
    add(T.toggle(at(m.wakeOn), stages[0].bg, true));
    // v6 (Evgeni 2026-11-30: "lets remove the hit announcement, can we add like "hp bar" on top of them?"): anything that
    // takes more than one hit carries an HP bar over its head -- a framed row of n segments in the monster's group (it rides
    // and rises with it), shown from when it can be hit, one segment going out per hit, gone with the body
    const bar = [];
    if (n > 1 && m.bar !== false) {
      const sw = 13, gap = 3, W = n * sw + (n - 1) * gap, bx = m.box.x, by = m.barY ?? m.box.y + m.box.h / 2 + 24, bg = ctx.hideAtStart(ctx.group());
      const fr = api._barF || (api._barF = ctx.channel([236, 226, 246])), dk = api._barD || (api._barD = ctx.channel([22, 14, 28])),
        seg = api._barS || (api._barS = ctx.channel([240, 62, 78])), hi = api._barH || (api._barH = ctx.channel([255, 170, 170]));
      add(rect(bx, by, W + 9, 15, fr, "T2", 40, [m.g, bg]), rect(bx, by, W + 5, 11, dk, "T2", 41, [m.g, bg]));
      for (let j = 0; j < n; j++) { const sg = ctx.group(), x = bx - W / 2 + sw / 2 + j * (sw + gap);
        add(rect(x, by, sw, 7, seg, "T2", 42, [m.g, bg, sg]), rect(x, by + 2.2, sw, 1.6, hi, "T2", 43, [m.g, bg, sg])); bar.push(sg); }
      add(fade(at(m.wakeOn), bg, 1, 0.3));
    }
    const white = [255, 255, 255];
    stages.forEach((st, j) => {
      const hg = ctx.group(), back = ctx.group();
      add(coll(-15, m.hitter, st.id, hg));
      if (bar.length) add(sp(T.toggle(0, bar[n - 1 - j], false), hg));   // the HP bar loses its rightmost segment
      add(sp(T.toggle(0, st.bg, false), hg),
          sp(col(m.ch, white, 0, 1, m.blend), hg), sp(spawn(back, 0.07), hg), sp(col(m.ch, m.rgb, 0.25, m.op ?? 1, m.blend), back),   // flash
          sp(T.shake(0, j === n - 1 ? 2.5 : 1.5, 0.15), hg));
      // the slash: a bright streak over the body, then gone
      const sl = ctx.hideAtStart(ctx.group()), sch = api._sl || (api._sl = ctx.channel([255, 250, 220], { blend: true }));
      add(...poly([[m.box.x - 34, m.box.y - 30], [m.box.x - 26, m.box.y - 36], [m.box.x + 34, m.box.y + 30], [m.box.x + 26, m.box.y + 36]], sch, "T2", 30, [m.g, sl]));
      const slb = ctx.group();
      add(sp(fade(0, sl, 1, 0), hg), sp(spawn(slb, 0.08), hg), sp(fade(0, sl, 0, 0.2), slb));
      // a chip flying off up and back
      if (m.chip) { const cg = ctx.hideAtStart(ctx.group()), cb = ctx.group();
        add(rect(m.box.x - 8, m.box.y + 20, 10, 6, m.ch2 || m.ch, "T2", 31, [m.g, cg]));
        add(sp(fade(0, cg, 1, 0), hg), sp(T.move(0, cg, 50 + 10 * j, 60, 0.45, 12), hg), sp(T.rotate(0, cg, 300, 0.45), hg),
            sp(spawn(cb, 0.25), hg), sp(fade(0, cg, 0, 0.2), cb)); }
      if (j < n - 1) {   // knocked back ahead of the player, comes again; the next block 0.35 s later
        const nx = ctx.group(); add(sp(T.move(0, m.g, m.kb ?? 260, 0, 0.25, 12), hg), sp(spawn(nx, 0.35), hg), sp(T.toggle(0, stages[j + 1].bg, true), nx));
      } else {           // the last hit: it stops, breaks apart and fades; its body block goes so the family is safe
        add(sp(T.move(0, m.g, 40, 0, 0.15, 12), hg), sp(T.toggle(0, m.bodyG, false), hg));
        if (m.run) add(sp(stop(m.run), hg));
        for (const [pg, dx, dy, deg] of m.parts) add(sp(T.move(0, pg, dx, dy, 0.7, 12), hg), sp(T.rotate(0, pg, deg, 0.7), hg));
        const fd = ctx.group(); add(sp(spawn(fd, 0.25), hg), sp(fade(0, m.g, 0, 0.45), fd));
        if (m.onDeath) for (const o of m.onDeath) add(sp(o, hg));
      }
    });
    stages.bar = bar;
    return stages;
  }

  // ---- v5: a boss's death burst -- a soft white ring at (x, y) that swells and fades; returns the triggers to spawn on the
  //      last hit (hits() onDeath). Its objects ride with the boss's group so the ring is where the boss is.
  api.burst = (x, y, r, groups) => {
    const bg = ctx.hideAtStart(ctx.group()), bc = api._bst || (api._bst = ctx.channel([255, 250, 235], { blend: true })), done = ctx.group();
    add(...disc(x, y, r * 0.5, bc, "T2", 40, groups.concat([bg]), 12));
    add(sp(fade(0, bg, 0, 0.6), done));
    return [fade(0, bg, 1, 0), T.scale(0, bg, 2.6, 2.6, 0.6, { centre: bg }), spawn(done, 0.05)];
  };

  // ---- a skeleton buried upright by x0 (feet ~ -100), its skull just out of the ground; it wakes when the player is
  // dWake ahead, rises over `rise` s, then runs left at `speed`; placed so that it meets the player at tHit
  api.skeleton = (o) => {
    const u = o.speed || 170, rise = o.rise || 0.45, dW = o.dWake || 360, H = o.h || 110, bury = o.bury || (H - 14);
    const tRun = (dW - V * rise) / (V + u), tW = o.tHit - rise - tRun, x0 = at(o.tHit) + u * tRun;
    const g = ctx.group(), sk = ctx.group(), to = ctx.group(), lg = ctx.group(), body = ctx.offAtStart(ctx.group()), run = ctx.group();
    const rgb = o.rgb || [228, 222, 200], ch = ctx.channel(rgb), dk = ctx.channel([40, 34, 44]), sh = ctx.channel(rgb.map(v => Math.round(v * 0.7)));
    const y0 = -bury, s = H / 110;   // drawn facing left, feet at y0
    const P = (dx, dy, w, h, c, gp, zo) => rect(x0 + dx * s, y0 + dy * s, w * s, h * s, c, "T2", zo, [g, gp]);
    // legs, pelvis, spine, ribs, arms reaching forward, skull with sockets and a jaw
    add(P(-9, 18, 6, 36, sh, lg, 1), P(9, 18, 6, 36, ch, lg, 2), P(0, 40, 26, 8, ch, to, 3), P(0, 62, 6, 40, sh, to, 2));
    for (let k = 0; k < 3; k++) add(P(-2, 54 + k * 9, 30 - 4 * k, 4, ch, to, 4));
    add(P(-20, 74, 26, 4, ch, to, 5), P(-34, 72, 6, 4, ch, to, 5), P(-14, 66, 22, 4, sh, to, 1));
    add(P(-2, 94, 30, 26, ch, sk, 6), P(-12, 97, 7, 8, dk, sk, 7), P(2, 97, 7, 8, dk, sk, 7), P(-4, 81, 20, 6, sh, sk, 6), P(-9, 81, 2, 4, dk, sk, 7), P(-3, 81, 2, 4, dk, sk, 7));
    // v5 boss (Evgeni 2026-11-30: "for the 1st, bigger skeleton with 3 hits"): o.boss = horns, glowing red eyes and a burst
    // when it falls apart
    if (o.boss) { const eye = api._beye || (api._beye = ctx.channel([255, 60, 60], { blend: true })), hn = api._bhn || (api._bhn = ctx.channel([120, 30, 40]));
      add(P(-12, 97, 5, 5, eye, sk, 8), P(2, 97, 5, 5, eye, sk, 8));
      add(...poly([[x0 + -16 * s, y0 + 106 * s], [x0 + -8 * s, y0 + 106 * s], [x0 + -22 * s, y0 + 126 * s]], hn, "T2", 9, [g, sk]),
          ...poly([[x0 + 4 * s, y0 + 106 * s], [x0 + 12 * s, y0 + 106 * s], [x0 + 18 * s, y0 + 126 * s]], hn, "T2", 9, [g, sk])); }
    // a mound of dirt where it lies (stays when it rises)
    const mch = api._mound || (api._mound = ctx.channel([34, 28, 36]));
    add(...poly([[x0 - 34, 0], [x0 - 18, 9], [x0 + 18, 9], [x0 + 34, 0]], mch, "T3", 22, []));
    // the hit box: the upper body (only a jumping player reaches it); the kill column 55 behind it (it reaches the player as
    // the skeleton reaches the family)
    const box = { x: x0 - 4 * s, y: y0 + 80 * s, w: 64 * s, h: 64 * s };   // where it lies; it rises with the skeleton
    api.column(x0 + 55, -bury, [g, body]);
    add(T.toggle(at(tW), body, true));
    // wake: a shake of the skull, rise, run (the run trigger is in its own group, so the last hit can stop it)
    add(T.rotate(at(tW - 0.25), sk, 12, 0.12), T.rotate(at(tW - 0.12), sk, -12, 0.12));
    add(T.move(at(tW), g, 0, bury, rise, 18));
    const runT = T.move(at(tW + rise), g, -u * 8, 0, 8, 0); runT.props["57"] = String(run); add(runT);
    for (let t = tW + rise; t < tW + rise + 4; t += 0.24) add(T.rotate(at(t), lg, 14, 0.12), T.rotate(at(t + 0.12), lg, -14, 0.12));
    const st = hits({ g, parts: [[sk, 70, 110, 400], [to, 50, 30, -200], [lg, 20, -20, 120]], ch, ch2: sh, rgb, hp: o.hp, kb: o.kb,
      box, hitter: "P1", wakeOn: tW, run, chip: true, bodyG: body, onDeath: o.boss ? api.burst(box.x, box.y, 70 * s, [g]) : null });
    return { x0, tW, g, boss: !!o.boss, bar: st.bar };
  };

  // ---- the laser: a beam ahead of the player on every press for `beam` s, from t0 to t1
  api.laser = (o) => {
    const g = ctx.offAtStart(ctx.group()), on = ctx.group(), offG = ctx.group(), len = o.len || 330;
    const c1 = ctx.channel([255, 70, 90], { blend: true }), c2 = ctx.channel([255, 230, 230], { blend: true });
    const gs = [G.PY, g];
    add(rect(20 + len / 2, 15, len, 8, c1, "T2", 10, gs), rect(20 + len / 2, 15, len, 2.5, c2, "T2", 11, gs), ...disc(22, 15, 8, c2, "T2", 12, gs));
    add(cblock(20 + len / 2, 15, len, 10, ids.laser, gs, true));
    add(event(at(o.t0), [69], on));
    add(sp(T.toggle(0, g, true), on), sp(spawn(offG, o.beam || 0.12), on), sp(T.toggle(0, g, false), offG));
    // after t1 a press still spawns the beam (a listener stays on), but it is drawn at opacity 0 and nothing is left to hit
    if (o.t1) add(K.colour(at(o.t1), c1, [255, 70, 90], 0.3, 0), K.colour(at(o.t1), c2, [255, 230, 230], 0.3, 0));
    api._laserOn = on;
  };

  // ---- a wraith: a big soft demon at height y; wakes dWake ahead, drifts at the player, is 180 ahead at tMid
  api.wraith = (o) => {
    const u = o.speed || 110, dW = o.dWake || 420, sz = o.size || 100;
    const tW = o.tMid - (dW - 180) / (V + u), x0 = at(o.tMid) + 180 + u * (o.tMid - tW);
    const g = ctx.hideAtStart(ctx.group()), core = ctx.group(), run = ctx.group(), body = ctx.offAtStart(ctx.group()), wisp = ctx.group();
    const rgb = o.rgb || [150, 110, 230], ch = ctx.channel(rgb, { blend: true, opacity: 0.75 }), ch2 = ctx.channel(rgb.map(v => Math.round(v * 0.6 + 100)), { blend: true, opacity: 0.8 });
    const eye = ctx.channel([255, 240, 120], { blend: true }), y = o.y;
    // a soft hooded shape: a round head, a wide cloak tapering into a tail, two glowing eyes, reaching hands
    add(...disc(x0, y + sz * 0.22, sz * 0.32, ch, "B1", 5, [g, core], 10));
    add(...poly([[x0 - sz * 0.38, y + sz * 0.18], [x0 + sz * 0.38, y + sz * 0.18], [x0 + sz * 0.55, y - sz * 0.25], [x0 + sz * 0.15, y - sz * 0.55], [x0 - sz * 0.3, y - sz * 0.3]], ch, "B1", 4, [g, core]));
    add(...poly([[x0 + sz * 0.15, y - sz * 0.55], [x0 + sz * 0.55, y - sz * 0.25], [x0 + sz * 0.75, y - sz * 0.62]], ch2, "B1", 3, [g, wisp]));
    add(...disc(x0 - sz * 0.12, y + sz * 0.25, sz * 0.06, eye, "B1", 8, [g, core], 6), ...disc(x0 + sz * 0.06, y + sz * 0.25, sz * 0.06, eye, "B1", 8, [g, core], 6));
    add(rect(x0 - sz * 0.48, y + sz * 0.02, sz * 0.22, sz * 0.07, ch2, "B1", 6, [g, core], { rot: -15 }));
    // v7 (Evgeni 2026-11-30: "can we slightly improve the ghosts visually?"): a soft aura round the body, a dark void
    // under the hood the eyes glow out of, and a torn hem of three tatters that sway with the tail
    if (o.look !== "v6") {
      const aura = ctx.channel(rgb, { blend: true, opacity: 0.2 }), voidC = api._wvoid || (api._wvoid = ctx.channel([18, 10, 34])),
        eyeG = api._weyeg || (api._weyeg = ctx.channel([255, 230, 110], { blend: true, opacity: 0.4 }));
      add(...disc(x0 + sz * 0.05, y, sz * 0.62, aura, "B1", 1, [g, core], 14));
      add(...disc(x0 - sz * 0.03, y + sz * 0.22, sz * 0.21, voidC, "B1", 6, [g, core], 10));
      add(...disc(x0 - sz * 0.12, y + sz * 0.25, sz * 0.12, eyeG, "B1", 7, [g, core], 8), ...disc(x0 + sz * 0.06, y + sz * 0.25, sz * 0.12, eyeG, "B1", 7, [g, core], 8));
      for (let i = 0; i < 3; i++) { const f = 0.15 + i * 0.3, ax = -0.3 + 0.45 * f, ay = -0.3 - 0.25 * f, bx = ax + 0.14, by = ay - 0.08;
        add(...poly([[x0 + sz * ax, y + sz * ay], [x0 + sz * bx, y + sz * by], [x0 + sz * (ax + 0.02 * i), y + sz * (ay - 0.2 - 0.05 * (i % 2))]], ch2, "B1", 3, [g, wisp])); }
    }
    // v5 boss (Evgeni 2026-11-30: "one that you need 5 hits and its the boss"): o.boss = horns and a crown of glow
    if (o.boss) { const hn = api._whn || (api._whn = ctx.channel([60, 16, 30])), gl = api._wgl || (api._wgl = ctx.channel([255, 90, 110], { blend: true, opacity: 0.35 }));
      add(...disc(x0, y + sz * 0.1, sz * 0.42, gl, "B1", 1, [g, core], 12));
      add(...poly([[x0 - sz * 0.24, y + sz * 0.44], [x0 - sz * 0.1, y + sz * 0.5], [x0 - sz * 0.34, y + sz * 0.78]], hn, "B1", 9, [g, core]),
          ...poly([[x0 + sz * 0.1, y + sz * 0.5], [x0 + sz * 0.24, y + sz * 0.44], [x0 + sz * 0.3, y + sz * 0.8]], hn, "B1", 9, [g, core])); }
    api.column(x0 + 60, 0, [g, body]);
    add(fade(at(tW - 0.3), g, 1, 0.4), T.toggle(at(tW), body, true));
    const runT = T.move(at(tW), g, -u * 10, 0, 10, 0); runT.props["57"] = String(run); add(runT);
    for (let t = tW - 0.3; t < tW + 5; t += 0.8) add(T.move(at(t), g, 0, 12, 0.4, 13), T.move(at(t + 0.4), g, 0, -12, 0.4, 13));
    // v5: a boss can only be hit once it is well in view (250 ahead), and its small knockback keeps it there, so the whole
    // fight is seen (the first try was shot at the screen's edge and knocked off it)
    const hitOn = o.boss ? tW + Math.max(0, (x0 - at(tW) - 250) / (V + u)) : tW;
    const st = hits({ g, parts: [[core, 0, 40, 0], [wisp, 80, -40, 90]], ch, rgb, blend: true, op: 0.75, hp: o.hp, kb: o.kb ?? 220,
      box: { x: x0, y, w: sz * 0.7, h: sz * 0.8 }, hitter: ids.laser, wakeOn: hitOn, run, bodyG: body,
      onDeath: o.boss ? api.burst(x0, y, sz * 0.35, [g]) : [T.scale(0, g, 1.35, 1.35, 0.5, { centre: core })] });
    // v3 (Evgeni 2026-11-30: "in the flying, lets mark where the ghost is coming from, so we can aim properly"): o.mark = lead
    // seconds. A glowing chevron at the right edge of the view, at the wraith's height, pulsing from `lead` s before the wraith
    // comes into view until it is in; tools/entrymark.js checks every threat that comes in from off screen has one.
    if (o.mark) { const AHEAD = 360, tIn = tW + Math.max(0, (x0 - sz * 0.4 - at(tW) - AHEAD) / (V + u));
      const mg = ctx.hideAtStart(ctx.group()), mx = AHEAD - 26, gs = [G.P, mg];
      const glow = api._mglow || (api._mglow = ctx.channel(rgb, { blend: true, opacity: 0.55 })), mk = api._mk || (api._mk = ctx.channel([255, 236, 120], { blend: true }));
      add(...disc(mx, y + 4, 22, glow, "T1", 20, gs, 10));
      for (const [ox, L, th] of [[-10, 18, 4], [5, 13, 3]]) { const cx = mx + ox + L / 2 * 0.82, dy = L / 2 * 0.57;   // two "<" arrows, pointing the way it comes
        add(rect(cx, y + 4 + dy, L, th, mk, "T1", 21, gs, { rot: -35 }), rect(cx, y + 4 - dy, L, th, mk, "T1", 21, gs, { rot: 35 })); }
      const t0 = tIn - o.mark;
      add(fade(at(t0), mg, 1, 0.15));
      for (let t = t0 + 0.2, n = 0; t < tIn - 0.1; t += 0.2, n++) add(fade(at(t), mg, n % 2 ? 1 : 0.45, 0.15));
      add(fade(at(tIn + 0.15), mg, 0, 0.3));
      api.marks = (api.marks || []).concat([{ tIn: +tIn.toFixed(2), t0: +t0.toFixed(2), y }]); }
    return { x0, tW, g, bar: st.bar };
  };

  api.objects = () => out.concat(ctx.prelude());
  return api;
}
module.exports = { kit, V };
