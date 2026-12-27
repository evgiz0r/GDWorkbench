// lib/lives.js -- lives and checkpoints in a CLASSIC level, built from GD 2.2 triggers, and a session of attempts in the sim.
// Evgeni 2026-11-29: "do we have controls over deaths, for example 5 lives, where we have checkpoints in a level". LIVES.md.
//
// NOTHING OF THE MACHINERY SHOWS (Evgeni 2026-11-29: "if something is to implement a feature like tower/checkpoints/lives,
// we dont want to see the implementation"): every portal / teleport / exit it adds is hidden (key 135), no checkpoint flag
// unless flags: true; only the lives HUD is meant to be seen.
// GD restarts a classic level from the start on every death; only PERSISTENT items (3641, key 491) outlive the restart
// (CONFIRMED in GD, GDLM 87 run 1). So the logic runs at the start of each attempt, in a short START LANE before the level,
// all x-fired triggers D = 6 units apart (more than a frame at 1x), the whole chain over in ~0.2 s:
//   x  -2  hide the player (1612; x < 0 fires at load) and the "Attempt N" text (2899 532), so a respawn is never seen
//          running from the start: the player appears at its checkpoint (Evgeni 2026-11-29: "look like it spawns from the
//          checkpoint")
//   x   3  persistent items L (lives left), C (checkpoint reached), S (started), G (game overs)       3641: 80 item, 491 = 1
//   x   9  toggle OFF every conditional group (init, dec, over, the reset groups, each checkpoint's teleport)
//   x  15  S == 0 -> init ON (first attempt of a session);  S == 1 -> dec ON                         1811: 80 item, 77, 88 0 =
//   x  17  dec: C > 0 -> decL ON (a death before the first checkpoint costs no life)
//   x  21  init: L += N, S += 1;   decL: L -= 1                                                         1817: 80 item, 77 count
//   x  27  L == 0 -> over ON (game over: from the start with all N lives again)
//   x  33  over: L += N, G += 1, and C == k -> reset_k ON     x 39  reset_k: C -= k
//   x  45  C == k -> tp_k ON                                    x 100 tp_k: a 2902 teleport to checkpoint k's exit 2064
//   (TP_X 100 since 2026-12-05: the player touches a 2902 ~16 units before its x, so at 63 a respawn teleported at x 47 and
//   every lane trigger past it -- GDLM 105's room pick at x 58, the song seeks at 60, the shake spans at 61 -- never fired on a
//   respawn: Evgeni saw the raw layout and floor 2 without its deco. Lane triggers that must fire on a respawn sit at x <=
//   LANE_SAFE; tools/respawnlook.js checks it, LANE RACE)
//          tp_k also seeks the song to checkpoint k (1934, o.song + checkpoint songMs)
//   x  75  show the player (1613) -- a run from the start;  checkpoint x + 3: show it (a respawn)
// Checkpoint k at x_k in the level: x_k - 60  C == k-1 -> cp_k ON;  x_k - 45  cp_k: C += 1 (so a run that arrives at k
// by teleport, C already k, changes nothing whether or not GD fires the x triggers it jumped over); its exit 2064 sits
// on the floor at x_k (EXIT_DY = 15: the cube's centre, as tools/towergen.js's rooms, matched in GD), so the respawned cube
// is standing on the floor at once; a run past it does nothing (CONFIRMED, run 1).
// End of the level (x_end - 90): L, C, S back to 0 (instant count == j -> a reset group with -j), so the next play starts fresh.
// A counter label 1615 (80 = L) shows the lives, locked to the player's x.
// Every key here is from 2.1's format or the census of 50 rated 2.2 levels (tools/itemkeys.js) and UNCHECKED in GD until
// the lives lab runs (LABS.md "GDLM 87 lives lab"). The sim models pickup / instant count (lib/physics.js) and 2902.
//
//   LV.build({lives, checkpoints: [{x, floor, y, mode, sp, grav, songMs}], startSpeed, endX, song, items, groups}) -> {objects, lane, items, groups}
//   LV.session(GD, objects, header, {attempts, events: (k, items) => events, maxAttempts}) -> [{k, items0, startX, deathX, done, lives}]
//   LV.persistentItems(objects) -> [item ids]
(function (root) {
  "use strict";
  const PF = typeof module !== "undefined" && module.exports ? require("./plateframe.js") : root.PlateFrame;
  const UI_T = [-600, 3000];  // the HUD's UI target (o.hudUI): a speck out of every view
  const LANE = 150;          // the start lane's length (units): the level is shifted right by it (the chain ends at x 75)
  const TP_X = 100;          // the respawn teleports (2902) at TP_X + 2 (k - 1); a respawn touches the first ~16 units before it
  const LANE_SAFE = 80;      // lane triggers that must fire on a respawn too sit at x <= LANE_SAFE (tools/respawnlook.js LANE RACE)
  const EXIT_DY = 15;        // the checkpoint exit's centre above the floor (the cube stands there)
  const ITEMS = { L: 10, C: 11, S: 12, G: 13 };
  const G0 = 9700;           // first group used by the logic (groups G0 .. G0 + 3 + 2K + N)
  const ID = { persist: 3641, icount: 1811, pickup: 1817, toggle: 1049, counter: 1615, tpIn: 2902, tpOut: 2064, text: 914, hide: 1612, show: 1613, options: 2899 };
  const MODE_PORTAL = { ship: 13, ball: 47, ufo: 111, wave: 660, robot: 745, spider: 1331, swing: 1933 }, SPEED_PORTAL = [200, 201, 202, 203, 1334];
  const ROW = 300;           // trigger rows (y) above the lane, out of the way
  const b64 = s => (typeof Buffer !== "undefined" ? Buffer.from(s, "utf8").toString("base64") : btoa(s));

  // the default checkpoint marker: an iron torch standing just behind the spot on the floor (a ground mode), or a hanging
  // lantern flame above the route (a flying one); behind the player (layer B1), the flame on the warm blending channel.
  // THE THEMED BANNER (Evgeni 2026-11-30: "1 checkpoint ... something clear in the level in the themeing of the level and the
  // other blocks/spikes (but its deco so much softer and bit different) ... on places we dont instantly need to hit"): a thin
  // pole with a cloth banner and a cap, in the level's OWN colour channels near the spot (c.body = the blocks' channel, c.accent
  // = the hazards'; tools/lives.js reads them), faded to ~0.5 by an alpha trigger (ctx.soft), built only from plain squares
  // and balls (nothing that reads as a spike, saw or block edge), hung ABOVE the route there (c.markY = the route's top near the
  // spot + a margin; mirrored under it upside down), behind the spot. The light (lit_k) is a glow in the accent channel.
  function banner(c, k, ctx) {
    const body = c.body || ctx.ch[1], acc = c.accent || ctx.ch[0], up = c.grav !== -1, s = up ? 1 : -1, L2 = "7";
    const y0 = c.markY != null ? c.markY : (c.floor || 0) + (up ? 110 : -110), bx = c.x - 45;
    const sq = (x, y, w, h, ch, zo) => ({ id: 211, x, y, props: { 21: String(ch), 24: L2, 25: String(zo), 128: String(+(w / 30).toFixed(3)), 129: String(+(h / 30).toFixed(3)) } });
    const ball = (x, y, sc, ch, zo) => ({ id: 1764, x, y, props: { 21: String(ch), 24: L2, 25: String(zo), 32: String(sc) } });
    // v16 (Evgeni 2026-11-30 after the tower's death run: "the checkpoint is completely invislbe"): 1.5x as big, the cloth in the
    // hazards' (accent) colour with a white rim, a wide glow behind it, at full alpha (o.markAlpha default 1)
    // v18 (Evgeni on TowerOfSkill v15: "there is nothing where the checkpoint is in the middle. there should be some VERY
    // visible. that highlights up or something"): the mid-floor banners hung into the room's roof, on B1 under the blocks (T1),
    // so GD drew the structure over them (tools/markvis.js COVERED 48-52%). Now 2x, on T2 (over the blocks and their dressing;
    // tools/lives.js also hangs it clear of them), and the light flares when passed (burst, below)
    const S = 2;
    // v17 (Evgeni on v12: still "not visible checkpoint"): in the tower's dark rooms the stand in the blocks' channel and the
    // cloth in the hazards' were dark on dark, and the only glow (lit_k) is off until the player passes it -- an unpassed
    // checkpoint drew nothing bright. Now the pole is white, the cloth in the marker's own warm flame channel (ctx.ch[0], bright,
    // blending) with the hazards' colour as an inner stripe, and a soft warm glow behind it is always on (the stand).
    const flame = ctx.ch[0], cloth = ctx.ch[2] || flame;   // cloth: plain (GD draws blending under plain on one layer: tools/blendlayer.js)
    const stand = [ball(bx + 13 * S, y0 + s * 50 * S, 2.4 * S, flame, 1), sq(bx, y0 + s * 35 * S, 5, 70 * S, 1011, 4), sq(bx + 13 * S, y0 + s * 52 * S, 24 * S, 32 * S, 1011, 5), sq(bx + 13 * S, y0 + s * 52 * S, 20 * S, 28 * S, cloth, 6),
      sq(bx + 13 * S, y0 + s * 52 * S, 20 * S, 6, acc, 7), ball(bx, y0 + s * 72 * S, 1.6, 1011, 6)];
    const light = [ball(bx + 13 * S, y0 + s * 52 * S, 4 * S, acc, 2), ball(bx, y0 + s * 72 * S, 1.8 * S, acc, 7)];
    return { stand, light };
  }
  function torch(c, k, ctx) {
    const sq = (x, y, w, h, ch, zo) => ({ id: 211, x, y, props: { 21: String(ch), 24: "3", 25: String(zo), 128: String(w / 30), 129: String(h / 30) } });
    const fly = c.mode === "ship" || c.mode === "ufo", tx = c.x - 24, base = fly ? c.y + 60 : (c.floor != null ? c.floor : 0);
    const stand = fly ? [sq(tx, base + 14, 3, 28, ctx.ch[1], 4), sq(tx, base, 14, 4, ctx.ch[1], 5)]
      : [sq(tx, base + 24, 4, 48, ctx.ch[1], 4), sq(tx, base + 50, 16, 5, ctx.ch[1], 5), sq(tx, base + 2, 12, 4, ctx.ch[1], 5)];
    const fy = fly ? base - 12 : base + 64;
    const light = [{ id: 920, x: tx, y: fy, props: { 21: String(ctx.ch[0]), 24: "3", 25: "6", 32: "1.1" } },
      { id: 1764, x: tx, y: fy - 4, props: { 21: String(ctx.ch[0]), 24: "3", 25: "3", 32: "3" } }];
    return { stand, light };
  }
  // GD 2.2 GROUP IDS STOP AT 9999 (Hellgate lives v7, 2026-11-30: with 17 checkpoints the logic's groups ran to 10171 and
  // every group past 9999 did nothing in GD -- the hearts never locked to the camera nor toggled, so they sat in the level and
  // scrolled away; the probe mod's getGroup(10150) returned an unrelated object). So the groups are sized first and placed
  // where they fit: o.groups if given, else the highest free block that ends at 9999, never below o.minGroup (the level's own
  // groups end there).
  const MAX_GROUP = 9999;
  const maxGroupOf = objs => { let mx = 0; for (const q of objs) for (const k of ["57", "51", "71"]) { const v = q.props && q.props[k]; if (v) for (const g of String(v).split(".")) mx = Math.max(mx, +g || 0); } return mx; };
  function build(o) {
    if (!o._sized) {
      const span = maxGroupOf(build0(Object.assign({}, o, { groups: 1 })).objects) - 1;
      let g0 = o.groups || Math.min(G0, MAX_GROUP - span);
      // o.usedGroups (the level's own group ids): take the highest free run of span + 1 ids under 10000 (Hellgate v10's chase
      // keeps its groups up to 9757, so the logic goes in a gap below them)
      if (!o.groups && o.usedGroups) {
        const used = o.usedGroups; let run = 0, best = null;
        for (let g = MAX_GROUP; g >= 1; g--) { run = used.has(g) ? 0 : run + 1; if (run > span) { best = g; break; } }
        if (best == null) throw new Error(`lives: no free run of ${span + 1} group ids under ${MAX_GROUP + 1}`);
        g0 = best;
      }
      if (g0 + span > MAX_GROUP) throw new Error(`lives: groups ${g0}..${g0 + span} pass GD's limit ${MAX_GROUP}`);
      if (o.minGroup && !o.usedGroups && g0 < o.minGroup) throw new Error(`lives: no room for ${span + 1} groups between the level's (to ${o.minGroup - 1}) and ${MAX_GROUP}`);
      return build0(Object.assign({}, o, { groups: g0 }));
    }
    return build0(o);
  }
  function build0(o) {
    const N = o.lives || 5, cps = (o.checkpoints || []).slice().sort((a, b) => a.x - b.x), K = cps.length;
    const it = Object.assign({}, ITEMS, o.items || {}), g0 = o.groups || G0, M = Math.max(N, K, 1);
    // the most hearts a run can hold: N + the lives the checkpoints give (c.gain 0 = none: the tower's mid-floor ones), 10 at most
    // (TowerOfSkill v9: 8 checkpoints of which 4 give a life drew 10 slots for 7 hearts, a panel reaching the view's middle)
    const GAINS = cps.reduce((a, c) => a + (c.gain != null ? c.gain : (o.gain || 0)), 0), NMAX = Math.min(N + GAINS, 10);
    const grp = { init: g0, dec: g0 + 1, over: g0 + 2, label: g0 + 3, endS: g0 + 4, tp: k => g0 + 4 + k, reset: k => g0 + 4 + K + k,
      cp: k => g0 + 4 + 2 * K + k, exit: k => g0 + 4 + 3 * K + k, endL: j => g0 + 4 + 4 * K + j, endC: j => g0 + 4 + 4 * K + M + j, seek: g0 + 5 + 4 * K + 2 * M,
      seekK: k => g0 + 5 + 4 * K + 2 * M + k, lit: k => g0 + 6 + 5 * K + 2 * M + k,
      hud: k => g0 + 7 + 6 * K + 2 * M + k, burst: k => g0 + 8 + 7 * K + 2 * M + k, cd: (k, i) => g0 + 9 + 8 * K + 2 * M + 3 * k + i,
      ray: (k, i) => g0 + 12 + 11 * K + 2 * M + 12 * k + i, hide: g0 + 24 + 23 * K + 2 * M, heart: j => g0 + 26 + 23 * K + 2 * M + j,
      mark: g0 + 26 + 23 * K + 2 * M + 6 * Math.max(NMAX, 1) };
    grp.gain = k => grp.mark + k; grp.gainF = k => grp.mark + K + k;   // the "+1 LIFE" pop and its fade (o.gain)
    grp.decL = grp.mark + 2 * K + 1;   // dec AND a checkpoint reached (C > 0): the life is taken only then (see the start chain)
    const out = [];
    const obj = (id, x, y, props) => { const q = { id, x, y, props: {} }; for (const [k, v] of Object.entries(props || {})) q.props[k] = String(v); out.push(q); return q; };
    const inG = (q, g) => { q.props["57"] = q.props["57"] ? q.props["57"] + "." + g : String(g); return q; };
    const toggle = (x, y, g, on) => obj(ID.toggle, x, y, { 51: g, 56: on ? 1 : 0 });
    const icount = (x, y, item, count, g, cmp) => obj(ID.icount, x, y, { 80: item, 77: count, 51: g, 56: 1, 88: cmp || 0 });
    const pickup = (x, y, item, count) => obj(ID.pickup, x, y, { 80: item, 77: count });
    const X = i => 3 + 6 * i;   // the chain's steps: x 3, 9, 15, ...
    if (o.hide !== false) { obj(ID.hide, -2, ROW - 60, {}); obj(ID.options, -2, ROW - 90, { 532: 1 }); }
    // x 3: persistence; x 9: everything conditional off
    let y = ROW;
    for (const k of ["L", "C", "S", "G"].concat(o.extraItems || [])) obj(ID.persist, X(0), (y += 30), { 80: it[k] || k, 491: 1 });
    const offs = [grp.init, grp.dec, grp.decL, grp.over, grp.endS];
    for (let k = 1; k <= K; k++) offs.push(grp.tp(k), grp.reset(k), grp.cp(k));
    if (o.gain) for (let k = 1; k <= K; k++) offs.push(grp.gain(k));
    if (o.endX) for (let j = 1; j <= M; j++) offs.push(grp.endL(j), grp.endC(j));
    if (o.startSeek) offs.push(grp.seek);
    const mark = o.marker === false ? null : (typeof o.marker === "function" ? o.marker : o.marker === "torch" ? torch : banner);
    if (mark) for (let k = 1; k <= K; k++) offs.push(grp.lit(k));
    const BURST = mark && o.burst !== false, RS = o.respawn === false ? null : Object.assign({ pause: 2.4, warp: 0.1 }, o.respawn || {});
    if (BURST) for (let k = 1; k <= K; k++) offs.push(grp.burst(k));
    if (RS) for (let k = 1; k <= K; k++) offs.push(grp.cd(k, 0), grp.cd(k, 1), grp.cd(k, 2));
    y = ROW; for (const g of offs) toggle(X(1), (y += 30), g, false);
    // x 15 .. 45: the start chain
    icount(X(2), ROW + 30, it.S, 0, grp.init); icount(X(2), ROW + 60, it.S, 1, grp.dec);
    inG(pickup(X(3), ROW + 30, it.L, N), grp.init); inG(pickup(X(3), ROW + 60, it.S, 1), grp.init); inG(pickup(X(3), ROW + 90, it.L, -1), grp.decL);
    // A DEATH BEFORE THE FIRST CHECKPOINT COSTS NO LIFE (Evgeni 2026-11-30 on the tower: "if i die on the first level of the tower,
    // (or in any place, return to the starting pos), i dont lose a life ... otherwise the user can just restart no point
    // continueing"): dec takes the life only with C > 0 (a respawn at a checkpoint); a run from the start keeps L
    inG(icount(X(2) + 2, ROW + 90, it.C, 0, grp.decL, 1), grp.dec);
    icount(X(4), ROW + 30, it.L, 0, grp.over);
    inG(pickup(X(5), ROW + 30, it.L, N), grp.over); inG(pickup(X(5), ROW + 60, it.G, 1), grp.over);
    for (let k = 1; k <= K; k++) { inG(icount(X(5), ROW + 60 + 30 * k, it.C, k, grp.reset(k)), grp.over); inG(pickup(X(6), ROW + 30 * k, it.C, -k), grp.reset(k)); }
    for (let k = 1; k <= K; k++) icount(X(7), ROW + 30 * k, it.C, k, grp.tp(k));
    // a respawn at j: the markers of checkpoints 1..j are lit already (instant count C == j -> lit_k on, k <= j)
    if (mark) for (let j = 1; j <= K; j++) for (let k = 1; k <= j; k++) icount(X(7) + 1, ROW + 600 + 30 * (j * K + k), it.C, j, grp.lit(k));
    // the markers' colours, set at load: a warm flame (blending) and a dark iron stand (channels o.markCh, default 990 / 991)
    const MC = o.markCh || [990, 991, 989];
    // a sign's plate behind each word the lives show (Evgeni's rules, tools/rules.js "text": LOOSE = words with no plate): a dark
    // plate (channel o.plateCh, default 996, set at load) and a thin frame in the word's colour, on T3; the words on T4
    const PC = o.plateCh || 996, words = { 24: 11, 25: 62 };
    obj(899, -2, ROW - 690, { 23: PC, 7: 14, 8: 10, 9: 18, 10: 0, 35: 0.8 });
    // the frame (Evgeni 2026-11-30: "a nicer frame for the lives sign, it seems like a rectangle"): lib/plateframe.js -- a bevel
    // (light = the word's colour, dark = channel o.frameDarkCh 997), a thin inner line, notched corners
    const PD = o.frameDarkCh || 997;
    obj(899, -2, ROW - 720, { 23: PD, 7: 4, 8: 3, 9: 6, 10: 0, 35: 1 });
    const fmake = (id, x, y, op) => { const p = { 21: op.ch, 24: op.layer, 25: op.zo }; if (op.sx != null) p[128] = +op.sx.toFixed(3); if (op.sy != null) p[129] = +op.sy.toFixed(3);
      if (op.sc != null) p[32] = op.sc; const q = obj(id, x, y, p); if (op.rot) q.rot = op.rot; return q; };
    const framed = (x, y, w, h, lightCh, plateCh, zo) => [obj(211, x, y, { 21: plateCh, 24: 9, 25: zo - 1, 128: +(w / 30).toFixed(3), 129: +(h / 30).toFixed(3) })]
      .concat(PF.frame({ x, y, w, h, light: lightCh, dark: PD, line: lightCh, layer: 9, zo, make: fmake }));
    const plate = (x, y, text, sc, frameCh) => framed(x, y, String(text).length * 17 * sc + 18, 34 * sc + 14, frameCh, PC, 56);
    // the marker is deco, softer than the play: its group at o.markAlpha (default 1 since v16: at 0.5 it was invisible in GD) from x 3 (an x < 0 trigger did not always
    // fire on the first attempt, Hellgate run hgl_run2)
    if (mark) obj(1007, X(0), ROW - 660, { 51: grp.mark, 35: o.markAlpha != null ? o.markAlpha : 1, 10: 0 });
    if (mark) { obj(899, -2, ROW - 180, { 23: MC[0], 7: 255, 8: 150, 9: 50, 10: 0, 35: 1, 17: 1 }); obj(899, -2, ROW - 210, { 23: MC[1], 7: 45, 8: 35, 9: 35, 10: 0, 35: 1 }); if (MC[2]) obj(899, -2, ROW - 240, { 23: MC[2], 7: 255, 8: 200, 9: 60, 10: 0, 35: 1 }); }
    if (RS) obj(899, -2, ROW - 240, { 23: o.lostCh || 992, 7: 255, 8: 60, 9: 60, 10: 0, 35: 1 });
    // the teleports: one 2902 per checkpoint in the lane, off unless that checkpoint is the one; 2902's keys as tools/towergen.js
    for (let k = 1; k <= K; k++) inG(inG(obj(ID.tpIn, TP_X + 2 * (k - 1), 45, { 51: grp.exit(k), 11: 1, 36: 1, 350: 1, 135: 1 }), grp.tp(k)), grp.hide);
    // key 135 alone does NOT hide a teleport in GD (the tower thread, GDLM 86 v3: Evgeni saw all 12; and on Hellgate lives v5:
    // "i still see the animation of the port"): every helper is also in group hide, faded to 0 at once as the run starts
    // the song at the checkpoint: a Song trigger (1934) on channel 0 with the main song's own id and a start point = a seek
    // (MUSIC.md; keys as lib/music.js objects()), in tp_k's group, so only a respawn at k seeks. Needs a custom song (o.song).
    // Spawn-fired (a 1268 spawn in tp_k -> the 1934 with 62 = 1 in its own group): lib/music.js skips spawned Song triggers,
    // so the viewer's music on a run from the start is not seeked to the last checkpoint by the lane's (toggled-off) seeks.
    if (o.song) cps.forEach((c, i) => { if (c.songMs == null) return;
      inG(obj(1268, TP_X - 19 + 2 * i, ROW - 120 - 30 * i, { 51: grp.seekK(i + 1) }), grp.tp(i + 1));
      inG(obj(1934, TP_X - 19 + 2 * i, ROW - 135 - 30 * i, { 392: o.song, 406: 1, 10: 0.5, 13: 1, 36: 1, 421: 1, 422: 0.5, 62: 1, 408: Math.max(0, Math.round(c.songMs - (RS ? (RS.pause - RS.pause * RS.warp) * 1000 : 0))) }), grp.seekK(i + 1)); });
    if (o.hide !== false) obj(ID.show, 75, ROW - 60, {});
    // a run from the start (C == 0) seeks the song to its own start at the lane's end, so the lane does not push it late
    // (used only when the level's song start kA13 is under the lane's run time; else the header moves instead)
    if (o.startSeek) { icount(X(7), ROW + 30 * (K + 1), it.C, 0, grp.seek);
      inG(obj(1934, LANE - 3, ROW - 150, { 392: o.startSeek.song, 406: 1, 10: 0.5, 13: 1, 36: 1, 421: 1, 422: 0.5, 408: o.startSeek.ms }), grp.seek); }
    // the checkpoints in the level: a 2063 checkpoint object as the mark (decoration in classic: ASSUMED)
    const hy = o.labelY || 200, hx = o.labelX != null ? o.labelX : -175, top = { 24: 9, 25: 60 };
    obj(1007, X(0), ROW - 630, { 51: grp.hide, 35: 0, 10: 0 }); obj(1007, X(0), 15, { 51: grp.hide, 35: 0, 10: 0, 11: 1, 129: 20 });
    const marks = [];
    cps.forEach((c, i) => {
      const k = i + 1, fl = c.floor || 0;
      icount(c.x - 60, ROW, it.C, k - 1, grp.cp(k));
      inG(pickup(c.x - 45, ROW, it.C, 1), grp.cp(k));
      // A LIFE GAINED AT EACH CHECKPOINT (o.gain; Evgeni 2026-11-30 on the tower: "start with 3, gain 1 as you go level 1 up"): in
      // cp_k, so only the first arrival on foot adds it (a respawn there has C == k already); the hearts are counted again
      // just after (L > j - 1 -> heart j on), so the new heart appears as the player passes
      const gainK = c.gain != null ? c.gain : o.gain;   // c.gain 0: a checkpoint that gives no life (the tower's mid-floor ones)
      if (gainK) { inG(pickup(c.x - 44, ROW + 30, it.L, gainK), grp.cp(k));
        for (let j = 1; j <= NMAX; j++) icount(c.x - 40, ROW + 2100 + 30 * j, it.L, j - 1, grp.heart(j), 1); }
      const ey = c.y != null ? c.y : fl + EXIT_DY;
      inG(obj(ID.tpOut, c.x, ey, { 57: grp.exit(k), 135: 1 }), grp.hide);
      // the respawn's state: portals right at the exit, in tp_k's group (so only a respawn at k meets them): the mode, the
      // speed and the gravity the route has there (a normal run there is already in that state)
      const P = (id) => inG(inG(obj(id, c.x + 9, ey, { 135: 1 }), grp.tp(k)), grp.hide);
      if (c.mode && c.mode !== "cube") P(MODE_PORTAL[c.mode]);
      if (c.sp != null && c.sp !== (o.startSpeed != null ? o.startSpeed : 1)) P(SPEED_PORTAL[c.sp]);
      if (c.grav === -1) P(11);
      // GD FIRES THE X TRIGGERS A FORWARD TELEPORT JUMPS OVER (GDLM 87 run 2, 2026-11-29: the burst at c.x - 66 played on every
      // respawn at c.x, and the lane's "show player" at x 75 showed the cube at once, so play seemed to go on under the
      // countdown). So the player is hidden again AT the exit (in tp_k) and shown when the pause ends.
      if (o.hide !== false) { inG(obj(ID.hide, c.x + 2, ROW - 60, {}), grp.tp(k));
        if (!RS) inG(obj(ID.show, c.x + 3, ROW - 90, {}), grp.tp(k)); }
      if (o.flags === true) obj(2063, c.x, fl + 15, {});   // off by default: the player never sees the machinery
      // the checkpoint as part of the level (Evgeni 2026-11-29: "for checkpoints in a level we must have some visual
      // indication", "feel part of the level"): a marker beside the spot, its light (group lit_k) off until the player
      // passes it (x trigger just before the spot) or respawns there or later. Default: an iron torch; o.marker(c, k, ctx)
      // -> {stand: [objects], light: [objects]} lets a theme bring its own.
      if (mark) {
        const m = mark(Object.assign({ y: ey }, c), k, { ch: MC });
        for (const q of m.stand || []) out.push(inG(Object.assign(q, { props: q.props || {} }), grp.mark));
        for (const q of m.light || []) out.push(inG(inG(Object.assign(q, { props: q.props || {} }), grp.lit(k)), grp.mark));
        toggle(c.x - 60, ROW - 240, grp.lit(k), true);
      }
      // THE VIEW AT ONCE ON A RESPAWN (Evgeni 2026-11-30 on TowerOfSkill v10: "appear faster after we spawn", "something buggy
      // around all these movements transitions respawns screen moves"): GD's camera climbs from the lane (cam y 0) to the
      // checkpoint at its own pace, so for ~2 s the view sat below the play and the HUD's re-lock waited for it. o.camSnap: a
      // camera offset (1916) of +c.camL at once (c.camL = the view's bottom there minus the lane's 0), then back to 0 over
      // 10 ln 2 / 3 s with expo out, which shrinks as the follow camera climbs (tools/doorcam.js, the same cure for the doors).
      // In tp_k at c.x + 6 / + 8: after the door pulses a forward teleport fires and after doorcam's own at the exit + 2.
      if (o.camSnap && c.camL > 30) { inG(obj(1916, c.x + 6, ROW - 1000, { 28: 0, 29: Math.round(c.camL), 10: 0, 36: 1 }), grp.tp(k));
        inG(obj(1916, c.x + 8, ROW - 1030, { 28: 0, 29: 0, 10: +(10 * Math.LN2 / 3).toFixed(2), 30: 12, 36: 1 }), grp.tp(k)); }
      // the camera's ground row at this checkpoint (lib/camera.js want(), passed by tools/lives.js as c.cam; else the cube rule)
      const cam = c.cam != null ? c.cam : Math.max(0, ey - 205 + 90);
      // THE LIVES HUD AFTER A RESPAWN (Evgeni on v5: "i still dont see the lives, they just flash when i die"): the lane's HUD
      // shows for the lane's 0.2 s, then the teleport takes the camera away and the HUD stays behind. So each checkpoint has its
      // own copy, placed where the view will be at its exit, shown and locked to the camera only on a respawn there (an x
      // trigger at the exit, in tp_k: no lock started before a teleport has to survive it).
      // (v6's per-checkpoint HUD copies are gone: GDLM 87 run 2 showed the lane's camera-locked HUD follows the camera
      // through the teleport, at the same spot; two copies only doubled it.)
      // A LIFE LOST, WITH TIME TO REACT (Evgeni on v5: "i would prefer to have time to react, like in the tower levels", "some
      // transition that shows my life is down, not instantly continueing"): the respawn comes in slow motion -- a time warp
      // (1935, CONFIRMED in GD: GDLM 82 + Dash) of RS.warp for RS.pause real seconds from the exit, so the cube is seen
      // crawling out at the torch -- with "-1 LIFE" and a 3 / 2 / 1 over it; then the warp goes back to 1. All in tp_k, so
      // only a respawn at k meets it; the song seeks RS.pause * (1 - warp) s earlier so it is in time when play resumes.
      if (RS) {
        const V = c.v || [251.2, 311.6, 387.4, 468, 576][c.sp != null ? c.sp : (o.startSpeed != null ? o.startSpeed : 1)] || 311.6;
        const D = RS.pause * RS.warp * V, LC = o.lostCh || 992;
        inG(obj(1935, c.x + 1, ROW - 330, { 120: RS.warp }), grp.tp(k));
        inG(obj(1935, c.x + 1 + D, ROW - 330, { 120: 1 }), grp.tp(k));
        // Evgeni (2026-11-29, watching run 2): "the countdown started when the gameplay was already on" -- the cube stays hidden
        // through the 3-2-1 (it crawls D units hidden) and comes out where the mark is, as the slow motion ends
        if (o.hide !== false) inG(obj(ID.show, c.x + 1 + D, ROW - 90, {}), grp.tp(k));
        // o.hudUI (v16; Evgeni after the death run: "it was janky", "the respawn comes from the skies"): no countdown in the
        // world -- a black screen made UI (the same UI trigger as the hearts, so it covers the whole view wherever GD's camera
        // still is) with "-1 LIFE" on it, shown at once on the respawn and faded out as the slow motion ends: the camera's climb
        // to the floor happens behind it. Shared by every checkpoint (groups cd(1, 0..1)), shown from tp_k.
        if (o.hudUI) {
          inG(obj(1007, c.x + 1, ROW - 360, { 51: grp.cd(1, 0), 35: 1, 10: 0 }), grp.tp(k));
          inG(obj(1007, c.x + 1 + D, ROW - 390, { 51: grp.cd(1, 0), 35: 0, 10: 0.5 }), grp.tp(k));
        }
        for (let i = 0; i < (o.hudUI ? 0 : 3); i++) {
          // behind the player, under the hearts (Evgeni 2026-11-30 on v8: "something blocking the levels on the start on the ball";
          // GDLM 44 run hgl_cp1: the big 3 / 2 / 1 sat on the ceiling saws ahead) -- nothing to react to there
          const g = grp.cd(k, i), tx = c.x - 115, ty = cam + 120;
          // as signs (tools/rules.js LOOSE, knowledge/text_design.md): a dark plate + a thin frame on T3 behind the words on T4
          for (const q of plate(tx, ty - 50, "-1 LIFE", 0.7, LC)) inG(q, g);
          for (const q of plate(tx, ty - 5, String(3 - i), 1.5, LC)) inG(q, g);
          inG(obj(ID.text, tx, ty - 50, Object.assign({ 31: b64("-1 LIFE"), 32: 0.7, 21: LC }, words)), g);   // under the digit: above it, it ran into the hearts (run hgl_cp1b)
          inG(obj(ID.text, tx, ty - 5, Object.assign({ 31: b64(String(3 - i)), 32: 1.5, 21: LC }, words)), g);
          inG(toggle(c.x + 1 + D * i / 3, ROW - 360 - 30 * i, g, true), grp.tp(k));
          inG(toggle(c.x + 1 + D * (i + 1) / 3 - 0.5, ROW - 450 - 30 * i, g, false), grp.tp(k));
        }
        // the arrival mark for the pause (as the tower's door mark): a glow on the floor where the cube will come out
        if (!o.hudUI) for (let i = 0; i < 3; i++) inG(obj(1764, c.x + D, ey - EXIT_DY + 4, { 21: MC[0], 24: 3, 25: 2, 32: 0.5 + 0.15 * i }), grp.cd(k, i));
      }
      // THE CHECKPOINT BURST (Evgeni on v5: "the checkpoint is very very very dim, it has to be much more energetic and
      // explosive in its effect. its big part of this level concept"): passing it, 12 rays and a big glow fly out of the
      // torch's flame and fade, "CHECKPOINT" pops up over it; the torch then burns with a big glow (light, below). Group
      // burst_k is off unless the player passes the torch (a respawn never crosses these x triggers: no burst there).
      if (BURST) {
        const fly = c.mode === "ship" || c.mode === "ufo", xs = c.x - 66;
        // from the banner's cloth when there is one (v18: the flare comes out of what the player looks at), else the torch's flame
        const BN = mark === banner && c.markY != null, fx = BN ? c.x - 19 : c.x - 24, fy = BN ? c.markY + (c.grav === -1 ? -104 : 104) : fly ? (c.y != null ? c.y : ey) + 48 : fl + 64;
        // only on foot (C == k - 1 there; a respawn at k has C == k): a forward teleport fires these x triggers too
        icount(xs, ROW - 480, it.C, k - 1, grp.burst(k), 0);
        for (let i = 0; i < 12; i++) {
          const a = i * 30, g = grp.ray(k, i), r = a * Math.PI / 180;
          inG(inG(obj(211, fx, fy, { 21: MC[0], 24: 7, 25: 20, 6: -a, 128: 1.6, 129: 0.14 }), grp.burst(k)), g);
          obj(901, xs + 1, ROW - 510 - 4 * i, { 51: g, 28: Math.round((BN ? 190 : 110) * Math.cos(r)), 29: Math.round((BN ? 190 : 110) * Math.sin(r)), 10: BN ? 0.6 : 0.45, 30: 18, 85: 2 });
        }
        inG(obj(1764, fx, fy, { 21: MC[0], 24: 7, 25: 19, 32: BN ? 9 : 5 }), grp.burst(k));
        const tx = BN ? fx - 150 : fx, ty = BN ? fy : fy + 70;   // beside the banner on the side already passed (over it ran out of the view; ahead of it met the door's floor sign: signclear OVERLAP)
        for (const q of plate(tx, ty, "CHECKPOINT", 0.8, MC[0])) inG(q, grp.burst(k));
        inG(obj(ID.text, tx, ty, Object.assign({ 31: b64("CHECKPOINT"), 32: 0.8, 21: MC[0] }, words)), grp.burst(k));
        obj(1007, xs + 1, ROW - 570, { 51: grp.burst(k), 35: 0, 10: BN ? 1.2 : 0.7 });
        toggle(xs + (BN ? 600 : 260), ROW - 600, grp.burst(k), false);
      }
      // THE "+1 LIFE" POP (Evgeni 2026-11-30 on the tower: "maybe a +1 life animation as we go into the level door"): passing the
      // checkpoint on foot (C == k - 1, as the burst), a framed "+1 LIFE" with a heart pops up over the player, rides with it
      // (move, lock to player X) for 2.8 s -- long enough to read (rules.js "text") -- and fades; a respawn never shows it
      if (gainK && o.gainPop !== false) {   // (gainPop: false = the level shows the new life itself)
        const xs = c.x - 66, gy = (c.y != null ? c.y : ey - EXIT_DY) + (c.mode === "ship" || c.mode === "ufo" ? 75 : 120), gx = c.x + 40, HC = (o.hudCh || [993])[0], txt = "+" + gainK + " LIFE";
        icount(xs, ROW - 800, it.C, k - 1, grp.gain(k), 0);
        for (const q of plate(gx + 14, gy, txt, 0.7, HC)) inG(q, grp.gain(k));
        inG(obj(ID.text, gx + 14, gy, Object.assign({ 31: b64(txt), 32: 0.7, 21: HC }, words)), grp.gain(k));
        const hx0 = gx + 14 - (txt.length * 17 * 0.7 + 18) / 2 - 22;   // a heart left of the plate: two balls + a turned square
        for (const [dx, dy, id, sc, rot] of [[-5, 4, 1764, 1.6, 0], [5, 4, 1764, 1.6, 0], [0, -3, 211, 0.5, 45]]) {
          const q = inG(obj(id, hx0 + dx, gy + dy, { 21: HC, 24: 9, 25: 58, 32: sc }), grp.gain(k)); if (rot) q.rot = rot; }
        obj(901, xs + 1, ROW - 830, { 51: grp.gain(k), 28: 0, 29: 40, 10: 2.8, 30: 2, 85: 2, 58: 1, 143: 1 });
        // the fade: spawned 2.8 s on (a delayed spawn, not an x trigger: it lands at the same moment at any speed)
        obj(1268, xs + 2, ROW - 860, { 51: grp.gainF(k), 63: 2.8 });
        inG(obj(1007, xs + 3, ROW - 890, { 51: grp.gain(k), 35: 0, 10: 0.5, 62: 1 }), grp.gainF(k));
      }
      marks.push({ k, x: c.x, floor: fl });
    });
    // the end: L, C, S back to 0 (counts 0 .. M: instant count == j -> a group with -j), so the next play starts fresh
    if (o.endX) {
      const xe = o.endX - 90;
      for (let j = 1; j <= M; j++) {
        icount(xe, ROW + 60 * j, it.L, j, grp.endL(j)); inG(pickup(xe + 30, ROW + 60 * j, it.L, -j), grp.endL(j));
        icount(xe, ROW + 60 * j + 30, it.C, j, grp.endC(j)); inG(pickup(xe + 30, ROW + 60 * j + 30, it.C, -j), grp.endC(j));
      }
      icount(xe, ROW, it.S, 1, grp.endS); inG(pickup(xe + 30, ROW, it.S, -1), grp.endS);
      // the HUD goes before the reset zeroes L (run 2, Evgeni: "it jumped from 3 to 0" -- the counter showed the reset)
      if (o.hud !== false) { const H0 = g0 + 25 + 23 * K + 2 * M, NH = NMAX; for (const g of [H0, H0 + 1].concat((o.hudRelock || []).map((_, i) => H0 + 2 + 4 * NH + i))) obj(1007, o.hudOffX != null ? o.hudOffX : xe - 60, ROW - 30 * (g - H0), { 51: g, 35: 0, 10: 0.3 }); }
    }
    // the lives HUD (Evgeni 2026-11-29 after playing: "the lives are invisible", "on top of the deco on the corner",
    // "not moving"): a heart + the counter of L in the view's top left, on the top layer (24 = 9: T3, z order 60) so no
    // deco covers it, locked to the camera's x AND y (move 141 / 142, as the end signature rides the camera) from the load.
    // The view: its top ~227 above the camera's ground row (tools/signature.js), the player ~36% across (~205 from the left).
    if (o.hud !== false) hearts();
    // THE HEARTS HUD (Evgeni 2026-11-29: "make a nice UI for lives, like with hearts on top of the real game in the corner. like
    // doom"): a dark panel in the view's top left with one heart per life, on the top layer, locked to the camera; heart j shows
    // while L > j - 1 (instant count, 88 = 1 '>'); a life just lost breaks its heart in two (slow, under the respawn's slow
    // motion). TWO COPIES, because GD's camera-lock is unreliable on the first attempt after entering a level (GDLM 87 run 2,
    // 2026-11-29: the HUD locked at x 3 never moved on attempt 1 -- the camera is parked there for ~0.65 s, EFFECTS.md -- and
    // worked on every later one): copy A for a first attempt of a session (init, S == 0) locks at x xt (~0.9 s in, the camera
    // moving), copy B for every later attempt (dec, S == 1) locks at x 21 and rides the camera through a respawn's teleport.
    // Each starts at alpha 0 and fades in as it locks. Screen spots from the probe logs: a moving camera's x = player x - 209.5,
    // its row y = the camera's ground row (0 for a cube on the ground); the view's top is ~227 above that row.
    function hearts() {
      const H0 = g0 + 25 + 23 * K + 2 * M, NH = NMAX, gA = H0, gB = H0 + 1, gH = grp.heart, gK = j => H0 + 1 + NH + j,
        gKL = j => H0 + 1 + 2 * NH + j, gKR = j => H0 + 1 + 3 * NH + j;
      const HC = o.hudCh || [993, 994, 995];   // heart red, heart edge, panel
      obj(899, -2, ROW - 270, { 23: HC[0], 7: 235, 8: 30, 9: 60, 10: 0, 35: 1 });
      obj(899, -2, ROW - 300, { 23: HC[1], 7: 70, 8: 0, 9: 15, 10: 0, 35: 1 });
      obj(899, -2, ROW - 330, { 23: HC[2], 7: 10, 8: 8, 9: 14, 10: 0, 35: o.hudUI ? 1 : 0.55 });   // hudUI: solid
      const HK = o.hudScale || 1, HS = 26 * HK, n = NMAX, sx0 = 22 * HK, sy0 = o.hudY || 205;
      // o.hudLabels = {start, at: [one per checkpoint]}: a word beside the hearts in the same panel (TowerOfSkill v8, Evgeni
      // 2026-11-30: "static UI of the floor instead of the signs at the start could be nice": "FLOOR 3/5"); copies A / B show
      // start, relock copy i (o.hudRelock[i], one per checkpoint) shows at[i]
      const LABS = o.hudScale ? Math.max(0.47, 0.55 * HK) : 0.55, hudLabel = i => { const L = o.hudLabels; if (!L) return null; return i < 0 ? L.start : (L.at || [])[i] ?? null; },
        labW = t => t ? String(t).length * 17 * LABS + 14 + (o.hudIcon ? 26 : 0) : 0,
        // o.hudIcon(i, cx, cy) -> objects: a small picture after the word (the floor's difficulty face), in the copy's group
        icon = (i, cx, cy, g, r) => { if (!o.hudIcon) return; for (const q of o.hudIcon(i, cx, cy, r)) { const p = Object.assign({}, q.props || {}), r = obj(q.id, q.x, q.y, p); if (q.rot) r.rot = q.rot; if (q.flipX) r.flipX = true; if (q.flipY) r.flipY = true; inG(r, g); } };   // heart spacing; first heart's centre on screen
      const z = (q, zo) => Object.assign(q, { 24: 9, 25: zo });
      // one heart: two small balls (1764, 8.1 across at scale 1) + a square turned 45 deg (211), an edge drawn 1.25x behind
      const heart = (cx, cy, groups, sc) => {
        const put = (id, x, y, p) => { const q = obj(id, x, y, p); for (const g of groups) inG(q, g); return q; };
        const half = [];
        for (const [e, ch, zo] of [[1.25, HC[1], 61], [1, HC[0], 62]]) {
          const k = sc * e;
          half.push(["L", put(1764, cx - 4.6 * sc, cy + 3 * sc, z({ 21: ch, 32: 1.4 * k }, zo))]);
          half.push(["R", put(1764, cx + 4.6 * sc, cy + 3 * sc, z({ 21: ch, 32: 1.4 * k }, zo))]);
          const dm = put(211, cx, cy - 2.2 * sc, z({ 21: ch, 32: 0.4 * k }, zo)); dm.rot = 45;   // rotation is the object's rot (key 6 from it)
          half.push(["L", dm]);
        }
        return half;
      };
      // ONE LAYOUT for every copy (A, B, the relocks). o.hudStack (TowerOfSkill v8 in GD, Evgeni 2026-11-30: "the lives menu too
      // centered it should be more in the corner ... the face covers the text of the floor"): the word on a row of its own with the
      // face before it, the hearts on the row under it, so the panel is as wide as the hearts and nothing overlaps. o.hudDx moves
      // the whole HUD sideways: camera-locked deco keeps its world offset from the view's centre (DEPTH3D.md "Round 8.3"), so at a
      // zoom under 1 a HUD placed for zoom 1 sits inward; the level passes the measured offset (towerlab: zoom 0.7).
      // the stacked word row: the face (drawn r 7: ~+-16 units with its ring, tools/diffface.js) in its own 34-unit cell, then the
      // word (GD's font ~17.5 units a character at scale 1, measured on the v8 screenshot: "FLOOR 1/5" 87 units at 0.55)
      const zHud = o.hudZoom || 1, DX = o.hudDx != null ? o.hudDx : 204.84 * (1 - 1 / zHud), ICW = o.hudIcon ? 34 * HK : 0, textW = t => String(t).length * 17.5 * LABS;
      // DX: the view's left edge is 0.36 * 569 / z behind the player (tools/camzoom.js, GDLM 96 lab), so the HUD moves -88 at 0.7
      const panel = (g, X0, Y0, lab, i, hg, framedAlways) => {
        const left = X0 + sx0 - HS / 2 - 5 * HK, hy = lab && o.hudStack ? Y0 - 15 * HK : Y0;
        if (lab && o.hudStack) {
          const pw = Math.max(n * HS + 10 * HK, 6 * HK + ICW + 5 + textW(lab) + 10 * HK), ph = 64 * HK;
          for (const q of framed(left + pw / 2, Y0, pw, ph, HC[0], HC[2], 52)) inG(q, g);
          icon(i, left + 6 * HK + ICW / 2, Y0 + 15 * HK, g, 7 * HK);
          inG(obj(ID.text, left + 6 * HK + ICW + 5 + textW(lab) / 2, Y0 + 15 * HK, Object.assign({ 31: b64(lab), 32: LABS, 21: 1011 }, words)), g);
        } else {
          const pw = n * HS + 10 + labW(lab);
          for (const q of (lab || framedAlways ? framed(left + pw / 2, Y0, pw, 30, HC[0], HC[2], 52) : [obj(211, left + pw / 2, Y0, z({ 21: HC[2], 128: pw / 30, 129: 1 }, 60))])) inG(q, g);   // v8: framed when it carries a word (rules.js text BAREPLATE)
          if (lab) { inG(obj(ID.text, left + 5 + n * HS + 5 + (labW(lab) - ICW) / 2, Y0, Object.assign({ 31: b64(lab), 32: LABS, 21: 1011 }, words)), g);
            icon(i, left + 5 + n * HS + 5 + labW(lab) - 16, Y0, g); }
        }
        for (let j = 1; j <= n; j++) {
          const cx = X0 + sx0 + (j - 1) * HS;
          heart(cx, hy, [g, gH(j)], HK);
          // its broken copy, two halves, only in copy B (a life is lost only on a later attempt)
          if (hg) for (const [side, q] of heart(cx, hy, [g, gK(j)], HK)) inG(q, side === "L" ? gKL(j) : gKR(j));
        }
      };
      // copy A locks once GD's first-attempt camera park is over: x 224.5 / zoom + 55 (tools/earlylock.js lockX; 280 at zoom 1)
      const camF = y => o.hudCamOff ? Math.max(y, -o.hudCamOff) : y;
      const lockA = o.hudLockX || Math.round(224.5 / zHud + 55);
      // o.hudUI (LIVES.md v16; Evgeni 2026-11-30: "yes i want solid static ui", "that we control properly", "if we just shift
      // infinitle on triggers and calculate the universe it sounds rough"): NO camera locks at all. Every copy is built at one
      // spot of the start screen (where copy B was) and handed to GD's UI trigger (3613: 51 = the group, 71 = the UI target,
      // 385 / 386 ref X / Y, 387 / 388 relative; keys from the census of 141 levels, meanings from GDLM 99 UI lab) at x 3,
      // which the start lane runs on EVERY attempt, so the screen spot never depends on the camera, a zoom, a teleport or a
      // respawn. Which copy shows is ours: x-fired alpha swaps (a forward teleport fires the x triggers it jumps, GDLM 87), fully
      // opaque (the panel too), no fades.
      const UI = o.hudUI || null;   // (dx: so far in from the left edge: 16:10 screens show 28 units less a side)
      // GDLM 99 UI lab, run 1 (2026-11-30, in GD): the UI group stays at ONE screen spot through a zoom (it does not shrink), a
      // camera offset, a teleport up and a restart; with its target at its own centre every panel was drawn near the screen's
      // middle. So the target is the reference point (ref 2 / 6 = the screen's centre, the census' common setting) and the
      // group keeps its offset from it in UNZOOMED screen units (569 x 320): the panels are built around one target speck at
      // their wanted offset from the view's centre (top left: -284 + 12, +160 - 12).
      let uiAt = null;
      if (UI) {
        const gT = H0 + 2 + 4 * NH + (o.hudRelock || []).length;
        if (gT >= grp.mark) throw new Error(`lives: the UI target group ${gT} runs into the marker groups (${grp.mark})`);
        const TX = UI_T[0], TY = UI_T[1];                                                           // out of every view
        uiAt = { x: TX - 284.5 + 8 + (UI.dx || 0), y: TY + 160 - 12 - (o.hudStack ? 32 : 15) * HK };
        obj(211, TX, TY, { 21: HC[2], 57: gT, 24: 9, 25: 1, 32: 0.1, 121: 1 });                 // the UI target
        panel(gB, uiAt.x, uiAt.y, hudLabel(-1), -1, true, true);
        const uiKeys = g => Object.assign({ 51: g, 71: gT, 36: 1, 385: UI.refX || 2, 386: UI.refY || 6 }, UI.relX ? { 387: 1 } : {}, UI.relY ? { 388: 1 } : {});
        obj(3613, 3, ROW - 1200, uiKeys(gB));
        (o.hudRelock || []).forEach((q, i) => obj(3613, 3, ROW - 1230 - 30 * i, uiKeys(H0 + 2 + 4 * NH + i)));
        if (RS) {   // the respawn cover (see the respawn above): black over the whole unzoomed screen, "-1 LIFE" in the middle
          const gC = grp.cd(1, 0), LC = o.lostCh || 992;
          inG(obj(211, TX, TY, { 21: 1010, 24: 9, 25: 40, 128: 22, 129: 13, 121: 1 }), gC);
          for (const q of plate(TX, TY + 20, "-1 LIFE", 1.1, LC)) inG(q, gC);
          inG(obj(ID.text, TX, TY + 20, Object.assign({ 31: b64("-1 LIFE"), 32: 1.1, 21: LC }, words)), gC);
          obj(1007, -2, ROW - 1500, { 51: gC, 35: 0, 10: 0 });
          obj(3613, 3, ROW - 1530, uiKeys(gC));
        }
        obj(1007, -2, ROW - 360, { 51: gA, 35: 0, 10: 0 });                                      // copy A unused: hidden
        obj(1007, -2, ROW - 390, { 51: gB, 35: 1, 10: 0 });
      }
      for (const [g, xt, camL, camY, path] of UI ? [] : [[gA, lockA, lockA - 209.5, o.hudCamY || 0, grp.init],
                                                [gB, 21, 21 - 209.5, 0, grp.dec]]) {
        // o.hudCamOff: the level's camera offset there (zoom centring, -68.6 at 0.7); GD never takes the camera under cam y 0
        // (GDLM 98 lab), so on the ground floor the offset is eaten: the copy sits where the clamped camera puts the view
        panel(g, camL + DX, camF(camY) + sy0, hudLabel(-1), -1, g === gB, true);
        obj(1007, -2, ROW - 360 - (g - gA) * 30, { 51: g, 35: 0, 10: 0 });                       // hidden at load
        inG(obj(1007, xt, ROW - 420, { 51: g, 35: 1, 10: 0.25 }), path);                         // fades in as it locks
        inG(obj(901, xt, ROW - 450, { 51: g, 28: 0, 29: 0, 10: 9999, 85: 2, 141: 1, 143: 1, 142: 1, 144: 1 }), path);
      }
      // RE-LOCKED COPIES after a teleport up (TowerOfSkill v5.1 in GD, 2026-11-30, Evgeni: "the lives dissapeared at some
      // point"; the recording: copy A shown through floor 1, gone from floor 2's door on, before any death): GD's camera lock
      // does not carry the HUD through a teleport to another height. o.hudRelock = [{x, camY}]: one more copy per spot, placed
      // where the camera is there and locked at x (just past the floor's door, where a respawn lands too); the copies before it
      // fade out there. The hearts in it share heart j's group, so they show the lives as the others do.
      const RL = o.hudRelock || [], gR = i => H0 + 2 + 4 * NH + i;
      if (RL.length && gR(RL.length - 1) >= grp.mark) throw new Error(`lives: ${RL.length} HUD copies run into the marker groups (${gR(RL.length - 1)} >= ${grp.mark})`);
      // o.hudOffX: the HUD fades out there (the level's play is over: TowerOfSkill's summit, where the trophy and the last sign
      // take the top of the view)
      if (o.hudOffX != null) [gA, gB].concat(RL.map((_, i) => gR(i))).forEach((g, k) => obj(1007, o.hudOffX, ROW - 900 - 30 * k, { 51: g, 35: 0, 10: 0.6 }));
      // q.li: the label / icon index of a copy (-1 = the start's; tools/lives.js puts a start copy first: GD showed no hearts at
      // all on floor 1 at times -- Evgeni 2026-11-30, 7% -- with copy A / B the only ones there, B locked at x 21; a fresh copy
      // locked at x lockA on every attempt puts them back whatever A or B did)
      RL.forEach((q, i) => {
        const g = gR(i), li = q.li != null ? q.li : i;
        if (UI) panel(g, uiAt.x, uiAt.y, hudLabel(li), li, false, false);
        else panel(g, q.x - 209.5 + DX, camF(q.camY || 0) + sy0, hudLabel(li), li, false, false);
        obj(1007, -2, ROW - 360 - (2 + i) * 30, { 51: g, 35: 0, 10: 0 });
        for (const h of [gA, gB].concat(RL.map((_, k) => gR(k)).filter(x => x !== g))) obj(1007, q.x, ROW - 480 - 30 * (h - gA), { 51: h, 35: 0, 10: 0 });
        obj(1007, q.x, ROW - 420, { 51: g, 35: 1, 10: UI ? 0 : o.hudFade != null ? o.hudFade : 0.25 });   // tools/lives.js --hud-relock: 0, the copies swap in one tick
        if (!UI) obj(901, q.x, ROW - 450, { 51: g, 28: 0, 29: 0, 10: 9999, 85: 2, 141: 1, 143: 1, 142: 1, 144: 1 });
      });
      // which hearts show: all off at x 9, then L > j - 1 -> heart j on (x 51, after L is final at x 33)
      for (let j = 1; j <= n; j++) { toggle(X(1), ROW + 1200 + 30 * j, gH(j), false); toggle(X(1), ROW + 1500 + 30 * j, gK(j), false);
        icount(X(8), ROW + 1200 + 30 * j, it.L, j - 1, gH(j), 1);
        // a life just lost (a later attempt with L == j - 1 after the -1): heart j breaks -- its halves fall apart and fade
        inG(icount(X(8), ROW + 1500 + 30 * j, it.L, j - 1, gK(j), 0), grp.decL);   // only a life really lost breaks a heart
        inG(obj(901, X(9), ROW + 1500 + 30 * j, { 51: gKL(j), 28: -14, 29: -26, 10: 0.7, 30: 2 }), gK(j));
        inG(obj(901, X(9), ROW + 1530 + 30 * j, { 51: gKR(j), 28: 14, 29: -26, 10: 0.7, 30: 2 }), gK(j));
        inG(obj(1007, X(9), ROW + 1560 + 30 * j, { 51: gK(j), 35: 0, 10: 0.7 }), gK(j)); }
    }
    return { objects: out, lane: LANE, items: it, groups: grp, marks, exitDy: EXIT_DY };
  }

  const persistentItems = objects => [...new Set(objects.filter(q => q.id === ID.persist && (q.props || {})["491"] === "1").map(q => +q.props["80"]))];

  // a session: attempt after attempt, the persistent items carried from one to the next as GD does (ASSUMED until the lab:
  // persistent items keep their value over a classic restart; nothing else does). events(k, items) gives attempt k's inputs.
  function session(GD, objects, header, o) {
    o = o || {};
    const keep = persistentItems(objects), worlds = new Map(), out = [];
    let carry = {};
    const n = o.attempts || 5;
    for (let k = 1; k <= n; k++) {
      // o.rseed(k): attempt k's random seed (GD's random triggers draw afresh on every attempt; lib/layoutpick.js)
      const seed = o.rseed ? o.rseed(k) : undefined, key = JSON.stringify(carry) + "|" + seed;
      if (!worlds.has(key)) { const w = { ...GD.makeWorld(objects, header), itemStart: { ...carry } }; if (seed !== undefined) w.rseed = seed; worlds.set(key, w); }
      const w = worlds.get(key), ev = o.events ? o.events(k, carry) : [];
      const r = GD.run(w, ev), end = r.end, p = r.path;
      // where the attempt really starts: after a teleport in the lane, the first state with tpd set
      const tp = p.find(s => s.tpd), startX = tp ? Math.round(tp.x) : 0;
      const items = Object.assign({}, end.it || {}), next = {};
      for (const i of keep) if (items[i]) next[i] = items[i];
      out.push({ k, items0: carry, startX, startTick: tp ? tp.tick : 0, deathX: r.dead ? Math.round(end.x) : null, done: !!r.done, why: r.dead ? r.why : "", items, ticks: p.length });
      carry = next;
      if (r.done && o.stopOnClear) break;
    }
    return out;
  }

  const LV = { build, session, persistentItems, LANE, EXIT_DY, ITEMS, TP_X, LANE_SAFE };
  if (typeof module !== "undefined" && module.exports) module.exports = LV; else root.Lives = LV;
})(typeof window !== "undefined" ? window : this);
